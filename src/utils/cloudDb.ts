import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_NEWS_CATEGORIES,
  DeletedItem,
  FlexibleDate,
  NewsArticle,
  PersonProfile,
  ProfilePhotoShape,
} from '../types';
import {
  getAllCachedImagesFromDB,
  putCachedImagesInDB,
  saveCategoriesToDB,
  saveNewsToDB,
  saveProfileToDB,
  syncCloudSnapshotToLocalDB,
} from './db';
import {
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { ensureFirestoreSafeDataUrl } from './imageCompression';

const FS_IMG_PREFIX = 'fs-img:';
const MAX_TRASH_ITEMS = 3;

const memoryImageCache = new Map<string, string>();
const uploadedImageIds = new Set<string>();
let localImageCacheLoaded = false;

const VALID_PHOTO_SHAPES = new Set<ProfilePhotoShape>([
  'cinematic',
  'landscape',
  'classic',
  'square',
  'portrait',
  'tall_poster',
  'full_story',
  'original',
]);

export function sanitizeDocId(rawId: string): string {
  const cleaned = rawId
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 120);
  return cleaned || `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function computeImageId(dataUrl: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < dataUrl.length; i++) {
    const c = dataUrl.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    if (i % 2 === 0) {
      h2 ^= c;
      h2 = Math.imul(h2, 0x01000193);
    }
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `img_${hex1}${hex2}_${dataUrl.length}`;
}

async function ensureLocalImageCache(): Promise<void> {
  if (localImageCacheLoaded) return;
  try {
    const cached = await getAllCachedImagesFromDB();
    for (const [id, dataUrl] of cached.entries()) {
      if (!memoryImageCache.has(id)) {
        memoryImageCache.set(id, dataUrl);
      }
    }
  } catch {
    // IndexedDB unavailable or empty; continue with memory cache
  }
  localImageCacheLoaded = true;
}

async function dehydrateImageValue(src: string): Promise<string> {
  if (!src) return '';
  if (src.startsWith(FS_IMG_PREFIX)) {
    return src;
  }
  if (!src.startsWith('data:image/')) {
    return src.slice(0, 300);
  }

  await ensureLocalImageCache();
  const safeDataUrl = await ensureFirestoreSafeDataUrl(src);
  const imageId = computeImageId(safeDataUrl);

  memoryImageCache.set(imageId, safeDataUrl);
  try {
    await putCachedImagesInDB([{ id: imageId, dataUrl: safeDataUrl }]);
  } catch {
    // Ignore local cache write error
  }

  if (!uploadedImageIds.has(imageId)) {
    const imgPath = `images/${imageId}`;
    const imgRef = doc(db, 'images', imageId);
    let alreadyExists = false;
    try {
      const existingSnap = await getDoc(imgRef);
      alreadyExists = existingSnap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, imgPath);
    }

    if (!alreadyExists) {
      try {
        await setDoc(imgRef, {
          id: imageId,
          dataUrl: safeDataUrl,
          isPublic: true,
          serverCreatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, imgPath);
      }
    }

    uploadedImageIds.add(imageId);
  }

  return `${FS_IMG_PREFIX}${imageId}`;
}

function collectMissingImageIds(
  profiles: PersonProfile[],
  news: NewsArticle[]
): string[] {
  const needed = new Set<string>();

  const checkStr = (val?: string) => {
    if (val && val.startsWith(FS_IMG_PREFIX)) {
      const id = val.slice(FS_IMG_PREFIX.length);
      if (id && !memoryImageCache.has(id)) {
        needed.add(id);
      }
    }
  };

  for (const p of profiles) {
    for (const photo of p.photos || []) {
      checkStr(photo);
    }
  }
  for (const n of news) {
    checkStr(n.coverImage);
    for (const extra of n.extraImages || []) {
      checkStr(extra);
    }
  }

  return Array.from(needed);
}

async function fetchMissingImagesFromCloud(ids: string[]): Promise<void> {
  if (ids.length === 0) return;

  const newEntries: Array<{ id: string; dataUrl: string }> = [];
  const BATCH_SIZE = 15;

  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const chunk = ids.slice(i, i + BATCH_SIZE);
    await Promise.all(
      chunk.map(async (id) => {
        const path = `images/${id}`;
        try {
          const snap = await getDoc(doc(db, 'images', id));
          if (snap.exists()) {
            const data = snap.data() as { dataUrl?: unknown };
            if (typeof data.dataUrl === 'string' && data.dataUrl) {
              memoryImageCache.set(id, data.dataUrl);
              uploadedImageIds.add(id);
              newEntries.push({ id, dataUrl: data.dataUrl });
            }
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, path);
        }
      })
    );
  }

  if (newEntries.length > 0) {
    try {
      await putCachedImagesInDB(newEntries);
    } catch {
      // Ignore IndexedDB cache error
    }
  }
}

function resolveImageValue(val: string): string {
  if (!val.startsWith(FS_IMG_PREFIX)) return val;
  const id = val.slice(FS_IMG_PREFIX.length);
  return memoryImageCache.get(id) ?? val;
}

export async function hydrateCloudRecords(
  profiles: PersonProfile[],
  news: NewsArticle[]
): Promise<{ profiles: PersonProfile[]; news: NewsArticle[] }> {
  await ensureLocalImageCache();
  const missingIds = collectMissingImageIds(profiles, news);
  if (missingIds.length > 0) {
    await fetchMissingImagesFromCloud(missingIds);
  }

  const hydratedProfiles = profiles.map((p) => ({
    ...p,
    photos: (p.photos || []).map(resolveImageValue),
  }));

  const hydratedNews = news.map((n) => ({
    ...n,
    coverImage: resolveImageValue(n.coverImage || ''),
    extraImages: (n.extraImages || []).map(resolveImageValue),
  }));

  return { profiles: hydratedProfiles, news: hydratedNews };
}

function cleanFlexibleDate(d?: FlexibleDate): FlexibleDate | undefined {
  if (!d || typeof d.year !== 'number' || !Number.isFinite(d.year)) {
    return undefined;
  }
  const clean: FlexibleDate = {
    precision:
      d.precision === 'full' || d.precision === 'month' || d.precision === 'year'
        ? d.precision
        : 'year',
    year: d.year,
  };
  if (typeof d.month === 'number' && Number.isFinite(d.month)) {
    clean.month = d.month;
  }
  if (typeof d.day === 'number' && Number.isFinite(d.day)) {
    clean.day = d.day;
  }
  return clean;
}

function buildProfilePayload(
  profile: PersonProfile,
  dehydratedPhotos: string[]
): Record<string, unknown> {
  const safeId = sanitizeDocId(profile.id);
  const payload: Record<string, unknown> = {
    id: safeId,
    name: profile.name.trim().slice(0, 200),
    profession: (profile.profession || '').slice(0, 300),
    photos: dehydratedPhotos.slice(0, 10),
    status: profile.status === 'deceased' ? 'deceased' : 'alive',
    overview: (profile.overview || '').slice(0, 50000),
    familyMembers: (profile.familyMembers || '').slice(0, 20000),
    createdAt:
      typeof profile.createdAt === 'number' && Number.isFinite(profile.createdAt)
        ? profile.createdAt
        : Date.now(),
    updatedAt:
      typeof profile.updatedAt === 'number' && Number.isFinite(profile.updatedAt)
        ? profile.updatedAt
        : Date.now(),
    isPublic: true,
    serverUpdatedAt: serverTimestamp(),
  };

  if (profile.photoShape && VALID_PHOTO_SHAPES.has(profile.photoShape)) {
    payload.photoShape = profile.photoShape;
  }

  if (Array.isArray(profile.photoShapes) && profile.photoShapes.length > 0) {
    payload.photoShapes = profile.photoShapes
      .slice(0, 10)
      .map((s) => (VALID_PHOTO_SHAPES.has(s) ? s : 'square'));
  }

  const birthDate = cleanFlexibleDate(profile.birthDate);
  if (birthDate) payload.birthDate = birthDate;

  if (profile.birthPlace && profile.birthPlace.trim()) {
    payload.birthPlace = profile.birthPlace.trim().slice(0, 300);
  }

  const deathDate = cleanFlexibleDate(profile.deathDate);
  if (deathDate) payload.deathDate = deathDate;

  if (profile.deathPlace && profile.deathPlace.trim()) {
    payload.deathPlace = profile.deathPlace.trim().slice(0, 300);
  }

  if (profile.familyRelations) {
    const cleanRel: Record<string, string> = {};
    const keys = [
      'parents',
      'spouses',
      'children',
      'siblings',
      'otherRelatives',
    ] as const;
    for (const k of keys) {
      const val = profile.familyRelations[k];
      if (typeof val === 'string' && val.trim()) {
        cleanRel[k] = val.slice(0, 5000);
      }
    }
    if (Object.keys(cleanRel).length > 0) {
      payload.familyRelations = cleanRel;
    }
  }

  return payload;
}

function buildNewsPayload(
  article: NewsArticle,
  dehydratedCover: string,
  dehydratedExtra: string[],
  existingServerCreatedAt?: unknown
): Record<string, unknown> {
  const safeId = sanitizeDocId(article.id);
  const payload: Record<string, unknown> = {
    id: safeId,
    title: article.title.trim().slice(0, 300),
    coverImage: dehydratedCover.slice(0, 300),
    extraImages: dehydratedExtra.slice(0, 10),
    category: (article.category || 'General').trim().slice(0, 100) || 'General',
    body: (article.body || '').slice(0, 100000),
    createdAt:
      typeof article.createdAt === 'number' && Number.isFinite(article.createdAt)
        ? article.createdAt
        : Date.now(),
    isPublic: true,
    serverCreatedAt: existingServerCreatedAt ?? serverTimestamp(),
  };

  if (article.coverImageCaption && article.coverImageCaption.trim()) {
    payload.coverImageCaption = article.coverImageCaption.trim().slice(0, 500);
  }

  if (
    Array.isArray(article.extraImageCaptions) &&
    article.extraImageCaptions.length > 0
  ) {
    payload.extraImageCaptions = article.extraImageCaptions
      .slice(0, 10)
      .map((c) => (typeof c === 'string' ? c.slice(0, 500) : ''));
  }

  if (article.authorName && article.authorName.trim()) {
    payload.authorName = article.authorName.trim().slice(0, 150);
  }

  if (article.publishedDateISO && article.publishedDateISO.trim()) {
    payload.publishedDateISO = article.publishedDateISO.trim().slice(0, 20);
  }

  if (article.publishedDateLabel && article.publishedDateLabel.trim()) {
    payload.publishedDateLabel = article.publishedDateLabel.trim().slice(0, 50);
  }

  return payload;
}

export async function saveProfileToCloud(
  profile: PersonProfile
): Promise<PersonProfile> {
  const safeId = sanitizeDocId(profile.id);
  const normalizedProfile: PersonProfile = { ...profile, id: safeId };

  const dehydratedPhotos: string[] = [];
  for (const photo of (normalizedProfile.photos || []).slice(0, 10)) {
    const ref = await dehydrateImageValue(photo);
    if (ref) dehydratedPhotos.push(ref);
  }

  const payload = buildProfilePayload(normalizedProfile, dehydratedPhotos);
  const path = `profiles/${safeId}`;
  const docRef = doc(db, 'profiles', safeId);

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as { createdAt?: number };
      if (typeof existingData.createdAt === 'number') {
        payload.createdAt = existingData.createdAt;
        normalizedProfile.createdAt = existingData.createdAt;
      }
      const updatePayload = { ...payload };
      delete updatePayload.id;
      delete updatePayload.createdAt;
      delete updatePayload.isPublic;
      await updateDoc(docRef, updatePayload);
    } else {
      await setDoc(docRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  await saveProfileToDB(normalizedProfile);
  return normalizedProfile;
}

export async function saveNewsToCloud(
  article: NewsArticle
): Promise<NewsArticle> {
  const safeId = sanitizeDocId(article.id);
  const normalizedArticle: NewsArticle = { ...article, id: safeId };

  const dehydratedCover = normalizedArticle.coverImage
    ? await dehydrateImageValue(normalizedArticle.coverImage)
    : '';

  const dehydratedExtra: string[] = [];
  for (const img of (normalizedArticle.extraImages || []).slice(0, 10)) {
    const ref = await dehydrateImageValue(img);
    if (ref) dehydratedExtra.push(ref);
  }

  const path = `news/${safeId}`;
  const docRef = doc(db, 'news', safeId);

  try {
    const payload = buildNewsPayload(
      normalizedArticle,
      dehydratedCover,
      dehydratedExtra
    );
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await saveNewsToDB(normalizedArticle);
  return normalizedArticle;
}

export async function saveCategoriesToCloud(
  categories: string[],
  seeded = true
): Promise<void> {
  const cleaned = categories
    .map((c) => c.trim())
    .filter((c) => c.length > 0)
    .slice(0, 50);
  const finalCategories =
    cleaned.length > 0 ? cleaned : [...DEFAULT_NEWS_CATEGORIES];

  const path = 'config/app';
  try {
    await setDoc(doc(db, 'config', 'app'), {
      categories: finalCategories,
      seeded,
      isPublic: true,
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  await saveCategoriesToDB(finalCategories);
}

export async function loadTrashFromCloud(): Promise<DeletedItem[]> {
  const path = 'trash';
  try {
    const snap = await getDocs(
      query(
        collection(db, path),
        where('type', 'in', ['profile', 'news']),
        limit(10)
      )
    );
    const items = snap.docs
      .map((d) => d.data() as DeletedItem)
      .filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          (item.type === 'profile' || item.type === 'news') &&
          typeof item.deletedAt === 'number' &&
          Boolean(item.data)
      )
      .sort((a, b) => b.deletedAt - a.deletedAt)
      .slice(0, MAX_TRASH_ITEMS);

    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function trimCloudTrash(nextHistory: DeletedItem[]): Promise<void> {
  const keepIds = new Set(nextHistory.map((item) => item.id));
  const path = 'trash';
  try {
    const snap = await getDocs(
      query(
        collection(db, path),
        where('type', 'in', ['profile', 'news']),
        limit(20)
      )
    );
    for (const d of snap.docs) {
      if (!keepIds.has(d.id)) {
        await deleteDoc(doc(db, 'trash', d.id));
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function moveProfileToTrashInCloud(
  profile: PersonProfile,
  currentHistory: DeletedItem[]
): Promise<DeletedItem[]> {
  const deletedAt = Date.now();
  const safeTrashId = sanitizeDocId(`trash_profile_${profile.id}_${deletedAt}`);

  const dehydratedPhotos: string[] = [];
  for (const photo of (profile.photos || []).slice(0, 10)) {
    const ref = await dehydrateImageValue(photo);
    if (ref) dehydratedPhotos.push(ref);
  }

  const storedProfile: PersonProfile = {
    ...profile,
    photos: dehydratedPhotos,
  };

  const entry: DeletedItem = {
    id: safeTrashId,
    type: 'profile',
    deletedAt,
    data: storedProfile,
  };

  const nextHistory = [entry, ...currentHistory]
    .sort((a, b) => b.deletedAt - a.deletedAt)
    .slice(0, MAX_TRASH_ITEMS);

  try {
    await deleteDoc(doc(db, 'profiles', sanitizeDocId(profile.id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `profiles/${profile.id}`);
  }

  try {
    await setDoc(doc(db, 'trash', safeTrashId), entry);
    await trimCloudTrash(nextHistory);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `trash/${safeTrashId}`);
  }

  return nextHistory;
}

export async function moveNewsToTrashInCloud(
  article: NewsArticle,
  currentHistory: DeletedItem[]
): Promise<DeletedItem[]> {
  const deletedAt = Date.now();
  const safeTrashId = sanitizeDocId(`trash_news_${article.id}_${deletedAt}`);

  const dehydratedCover = article.coverImage
    ? await dehydrateImageValue(article.coverImage)
    : '';
  const dehydratedExtra: string[] = [];
  for (const img of (article.extraImages || []).slice(0, 10)) {
    const ref = await dehydrateImageValue(img);
    if (ref) dehydratedExtra.push(ref);
  }

  const storedArticle: NewsArticle = {
    ...article,
    coverImage: dehydratedCover,
    extraImages: dehydratedExtra,
  };

  const entry: DeletedItem = {
    id: safeTrashId,
    type: 'news',
    deletedAt,
    data: storedArticle,
  };

  const nextHistory = [entry, ...currentHistory]
    .sort((a, b) => b.deletedAt - a.deletedAt)
    .slice(0, MAX_TRASH_ITEMS);

  try {
    await deleteDoc(doc(db, 'news', sanitizeDocId(article.id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `news/${article.id}`);
  }

  try {
    await setDoc(doc(db, 'trash', safeTrashId), entry);
    await trimCloudTrash(nextHistory);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `trash/${safeTrashId}`);
  }

  return nextHistory;
}

export async function restoreFromTrashInCloud(
  item: DeletedItem,
  currentHistory: DeletedItem[]
): Promise<DeletedItem[]> {
  if (item.type === 'profile') {
    await saveProfileToCloud(item.data);
  } else {
    await saveNewsToCloud(item.data);
  }

  try {
    await deleteDoc(doc(db, 'trash', sanitizeDocId(item.id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `trash/${item.id}`);
  }

  return currentHistory
    .filter((entry) => entry.id !== item.id)
    .slice(0, MAX_TRASH_ITEMS);
}

/**
 * Syncs local IndexedDB records up to Firestore without deleting existing
 * visitor-created cloud articles. Ideal for first-time migration of the
 * user's 20 profiles, 10 news stories, categories, and images.
 */
export async function syncLocalDatabaseToCloud(
  localData: {
    profiles: PersonProfile[];
    news: NewsArticle[];
    categories: string[];
  },
  onProgress?: (status: string) => void
): Promise<void> {
  onProgress?.('Syncing profiles and photos to global cloud...');
  for (let i = 0; i < localData.profiles.length; i++) {
    onProgress?.(
      `Syncing profile ${i + 1} of ${localData.profiles.length}...`
    );
    await saveProfileToCloud(localData.profiles[i]);
  }

  onProgress?.('Syncing news stories to global cloud...');
  for (let i = 0; i < localData.news.length; i++) {
    onProgress?.(
      `Syncing story ${i + 1} of ${localData.news.length}...`
    );
    await saveNewsToCloud(localData.news[i]);
  }

  onProgress?.('Syncing categories...');
  await saveCategoriesToCloud(localData.categories, true);
}

/**
 * Replaces the entire cloud database with data parsed from an uploaded data.txt
 * file and caches the result locally in IndexedDB.
 */
export async function replaceAllCloudData(
  data: {
    profiles: PersonProfile[];
    news: NewsArticle[];
    categories: string[];
  },
  onProgress?: (status: string) => void
): Promise<{
  profiles: PersonProfile[];
  news: NewsArticle[];
  categories: string[];
}> {
  onProgress?.('Reading existing cloud records...');
  const [existingProfilesSnap, existingNewsSnap, existingTrashSnap] =
    await Promise.all([
      getDocs(
        query(collection(db, 'profiles'), where('isPublic', '==', true), limit(500))
      ),
      getDocs(
        query(collection(db, 'news'), where('isPublic', '==', true), limit(500))
      ),
      getDocs(
        query(
          collection(db, 'trash'),
          where('type', 'in', ['profile', 'news']),
          limit(50)
        )
      ),
    ]);

  const nextProfileIds = new Set(data.profiles.map((p) => sanitizeDocId(p.id)));
  const nextNewsIds = new Set(data.news.map((n) => sanitizeDocId(n.id)));

  const batchDeletes: Array<ReturnType<typeof doc>> = [];
  for (const d of existingProfilesSnap.docs) {
    if (!nextProfileIds.has(d.id)) {
      batchDeletes.push(doc(db, 'profiles', d.id));
    }
  }
  for (const d of existingNewsSnap.docs) {
    if (!nextNewsIds.has(d.id)) {
      batchDeletes.push(doc(db, 'news', d.id));
    }
  }
  for (const d of existingTrashSnap.docs) {
    batchDeletes.push(doc(db, 'trash', d.id));
  }

  for (let i = 0; i < batchDeletes.length; i += 400) {
    const batch = writeBatch(db);
    for (const ref of batchDeletes.slice(i, i + 400)) {
      batch.delete(ref);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'batch');
    }
  }

  const savedProfiles: PersonProfile[] = [];
  for (let i = 0; i < data.profiles.length; i++) {
    onProgress?.(
      `Uploading profile ${i + 1} of ${data.profiles.length}...`
    );
    savedProfiles.push(await saveProfileToCloud(data.profiles[i]));
  }

  const savedNews: NewsArticle[] = [];
  for (let i = 0; i < data.news.length; i++) {
    onProgress?.(`Uploading story ${i + 1} of ${data.news.length}...`);
    savedNews.push(await saveNewsToCloud(data.news[i]));
  }

  const nextCategories =
    data.categories.length > 0 ? data.categories : [...DEFAULT_NEWS_CATEGORIES];
  await saveCategoriesToCloud(nextCategories, true);

  savedProfiles.sort((a, b) => a.name.localeCompare(b.name));
  savedNews.sort((a, b) => b.createdAt - a.createdAt);

  await syncCloudSnapshotToLocalDB({
    profiles: savedProfiles,
    news: savedNews,
    categories: nextCategories,
  });

  return {
    profiles: savedProfiles,
    news: savedNews,
    categories: nextCategories,
  };
}

export interface CloudSnapshotPayload {
  profiles: PersonProfile[];
  news: NewsArticle[];
  categories: string[] | null;
  cloudSeeded: boolean;
}

export function subscribeToCloudDatabase(
  onUpdate: (snapshot: CloudSnapshotPayload) => void,
  onError?: (err: Error) => void
): () => void {
  let latestProfiles: PersonProfile[] = [];
  let latestNews: NewsArticle[] = [];
  let latestCategories: string[] | null = null;
  let cloudSeeded = false;

  let profilesReady = false;
  let newsReady = false;
  let configReady = false;

  let emitCounter = 0;

  const emitIfReady = async () => {
    if (!profilesReady || !newsReady || !configReady) return;
    const currentTicket = ++emitCounter;

    try {
      const hydrated = await hydrateCloudRecords(latestProfiles, latestNews);
      if (currentTicket !== emitCounter) return;

      hydrated.profiles.sort((a, b) => a.name.localeCompare(b.name));
      hydrated.news.sort((a, b) => b.createdAt - a.createdAt);

      if (
        cloudSeeded ||
        hydrated.profiles.length > 0 ||
        hydrated.news.length > 0
      ) {
        await syncCloudSnapshotToLocalDB({
          profiles: hydrated.profiles,
          news: hydrated.news,
          categories: latestCategories ?? [...DEFAULT_NEWS_CATEGORIES],
        });
      }

      onUpdate({
        profiles: hydrated.profiles,
        news: hydrated.news,
        categories: latestCategories,
        cloudSeeded,
      });
    } catch (err) {
      if (onError) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  };

  const profilesQuery = query(
    collection(db, 'profiles'),
    where('isPublic', '==', true),
    limit(300)
  );
  const newsQuery = query(
    collection(db, 'news'),
    where('isPublic', '==', true),
    limit(300)
  );
  const configDocRef = doc(db, 'config', 'app');

  const unsubProfiles = onSnapshot(
    profilesQuery,
    (snap) => {
      latestProfiles = snap.docs.map((d) => {
        const raw = d.data() as PersonProfile;
        return {
          ...raw,
          id: raw.id || d.id,
          photos: Array.isArray(raw.photos) ? raw.photos : [],
        };
      });
      profilesReady = true;
      void emitIfReady();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'profiles');
    }
  );

  const unsubNews = onSnapshot(
    newsQuery,
    (snap) => {
      latestNews = snap.docs.map((d) => {
        const raw = d.data() as NewsArticle;
        return {
          ...raw,
          id: raw.id || d.id,
          extraImages: Array.isArray(raw.extraImages) ? raw.extraImages : [],
        };
      });
      newsReady = true;
      void emitIfReady();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'news');
    }
  );

  const unsubConfig = onSnapshot(
    configDocRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as {
          categories?: unknown;
          seeded?: unknown;
        };
        latestCategories = Array.isArray(data.categories)
          ? data.categories.filter(
              (c): c is string => typeof c === 'string' && c.trim().length > 0
            )
          : null;
        cloudSeeded = Boolean(data.seeded);
      } else {
        latestCategories = null;
        cloudSeeded = false;
      }
      configReady = true;
      void emitIfReady();
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'config/app');
    }
  );

  return () => {
    unsubProfiles();
    unsubNews();
    unsubConfig();
  };
}
