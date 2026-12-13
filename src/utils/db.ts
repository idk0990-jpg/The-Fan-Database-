import { SEED_NEWS, SEED_PROFILES } from '../data/seedData';
import {
  DEFAULT_NEWS_CATEGORIES,
  DeletedItem,
  NewsArticle,
  PersonProfile,
} from '../types';

const DB_NAME = 'TheFanDatabase_PermanentStorage_v1';
const DB_VERSION = 2;
const STORE_PROFILES = 'profiles';
const STORE_NEWS = 'news';
const STORE_META = 'meta';
const STORE_IMAGES = 'images';
const META_CATEGORIES_KEY = 'news_categories';
const META_DELETED_HISTORY_KEY = 'deleted_history';
const MAX_TRASH_ITEMS = 3;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PROFILES)) {
        db.createObjectStore(STORE_PROFILES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_NEWS)) {
        db.createObjectStore(STORE_NEWS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_IMAGES)) {
        db.createObjectStore(STORE_IMAGES, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

export async function requestPermanentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      const alreadyPersisted = await navigator.storage.persisted();
      if (alreadyPersisted) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // Graceful fallback on browsers that restrict storage.persist()
  }
  return false;
}

function readAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function getMetaValue(
  db: IDBDatabase,
  key: string
): Promise<{ key: string; value: unknown } | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeNameMeta(), 'readonly');
    const store = tx.objectStore(storeNameMeta());
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function storeNameMeta(): string {
  return STORE_META;
}

function normalizeDeletedHistory(raw: unknown): DeletedItem[] {
  if (!Array.isArray(raw)) return [];
  const valid = raw.filter((item): item is DeletedItem => {
    if (!item || typeof item !== 'object') return false;
    const candidate = item as Partial<DeletedItem>;
    return (
      typeof candidate.id === 'string' &&
      (candidate.type === 'profile' || candidate.type === 'news') &&
      typeof candidate.deletedAt === 'number' &&
      Boolean(candidate.data && typeof candidate.data === 'object')
    );
  });
  return [...valid]
    .sort((a, b) => b.deletedAt - a.deletedAt)
    .slice(0, MAX_TRASH_ITEMS);
}

export async function saveCategoriesToDB(categories: string[]): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({
      key: META_CATEGORIES_KEY,
      value: categories,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function initializeAndLoadDatabase(): Promise<{
  profiles: PersonProfile[];
  news: NewsArticle[];
  categories: string[];
  deletedHistory: DeletedItem[];
  isPersisted: boolean;
}> {
  const isPersisted = await requestPermanentStorage();
  const db = await openDatabase();

  let profiles = await readAllFromStore<PersonProfile>(db, STORE_PROFILES);
  let news = await readAllFromStore<NewsArticle>(db, STORE_NEWS);
  const seededMeta = await getMetaValue(db, 'initial_seed_completed');
  const categoriesMeta = await getMetaValue(db, META_CATEGORIES_KEY);
  const deletedMeta = await getMetaValue(db, META_DELETED_HISTORY_KEY);

  // Strictly seed ONLY when the database is completely empty on very first visit
  if (!seededMeta && profiles.length === 0 && news.length === 0) {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        [STORE_PROFILES, STORE_NEWS, STORE_META],
        'readwrite'
      );
      const profileStore = tx.objectStore(STORE_PROFILES);
      const newsStore = tx.objectStore(STORE_NEWS);
      const metaStore = tx.objectStore(STORE_META);

      for (const p of SEED_PROFILES) {
        profileStore.put(p);
      }
      for (const n of SEED_NEWS) {
        newsStore.put(n);
      }
      metaStore.put({ key: 'initial_seed_completed', value: true });

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    profiles = [...SEED_PROFILES];
    news = [...SEED_NEWS];
  } else if (!seededMeta && (profiles.length > 0 || news.length > 0)) {
    // Mark as seeded without touching existing user records
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({
        key: 'initial_seed_completed',
        value: true,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  let categories: string[];
  if (categoriesMeta && Array.isArray(categoriesMeta.value)) {
    categories = categoriesMeta.value.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0
    );
  } else {
    categories = [...DEFAULT_NEWS_CATEGORIES];
    await saveCategoriesToDB(categories);
  }

  const deletedHistory = normalizeDeletedHistory(deletedMeta?.value);

  profiles.sort((a, b) => a.name.localeCompare(b.name));
  news.sort((a, b) => b.createdAt - a.createdAt);

  return { profiles, news, categories, deletedHistory, isPersisted };
}

export async function saveProfileToDB(profile: PersonProfile): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PROFILES, 'readwrite');
    tx.objectStore(STORE_PROFILES).put(profile);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteProfileFromDB(id: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PROFILES, 'readwrite');
    tx.objectStore(STORE_PROFILES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveNewsToDB(article: NewsArticle): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NEWS, 'readwrite');
    tx.objectStore(STORE_NEWS).put(article);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteNewsFromDB(id: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NEWS, 'readwrite');
    tx.objectStore(STORE_NEWS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function moveProfileToTrashInDB(
  profile: PersonProfile,
  currentHistory: DeletedItem[]
): Promise<DeletedItem[]> {
  const deletedAt = Date.now();
  const entry: DeletedItem = {
    id: `trash-profile-${profile.id}-${deletedAt}`,
    type: 'profile',
    deletedAt,
    data: profile,
  };
  const nextHistory = [entry, ...currentHistory]
    .sort((a, b) => b.deletedAt - a.deletedAt)
    .slice(0, MAX_TRASH_ITEMS);

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_PROFILES, STORE_META], 'readwrite');
    tx.objectStore(STORE_PROFILES).delete(profile.id);
    tx.objectStore(STORE_META).put({
      key: META_DELETED_HISTORY_KEY,
      value: nextHistory,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return nextHistory;
}

export async function moveNewsToTrashInDB(
  article: NewsArticle,
  currentHistory: DeletedItem[]
): Promise<DeletedItem[]> {
  const deletedAt = Date.now();
  const entry: DeletedItem = {
    id: `trash-news-${article.id}-${deletedAt}`,
    type: 'news',
    deletedAt,
    data: article,
  };
  const nextHistory = [entry, ...currentHistory]
    .sort((a, b) => b.deletedAt - a.deletedAt)
    .slice(0, MAX_TRASH_ITEMS);

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_NEWS, STORE_META], 'readwrite');
    tx.objectStore(STORE_NEWS).delete(article.id);
    tx.objectStore(STORE_META).put({
      key: META_DELETED_HISTORY_KEY,
      value: nextHistory,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return nextHistory;
}

export async function restoreFromTrashInDB(
  item: DeletedItem,
  currentHistory: DeletedItem[]
): Promise<DeletedItem[]> {
  const nextHistory = currentHistory
    .filter((entry) => entry.id !== item.id)
    .slice(0, MAX_TRASH_ITEMS);

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const targetStore =
      item.type === 'profile' ? STORE_PROFILES : STORE_NEWS;
    const tx = db.transaction([targetStore, STORE_META], 'readwrite');
    tx.objectStore(targetStore).put(item.data);
    tx.objectStore(STORE_META).put({
      key: META_DELETED_HISTORY_KEY,
      value: nextHistory,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return nextHistory;
}

export async function exportAllDatabaseData(): Promise<{
  profiles: PersonProfile[];
  news: NewsArticle[];
  categories: string[];
}> {
  const db = await openDatabase();
  const [profiles, news, categoriesMeta] = await Promise.all([
    readAllFromStore<PersonProfile>(db, STORE_PROFILES),
    readAllFromStore<NewsArticle>(db, STORE_NEWS),
    getMetaValue(db, META_CATEGORIES_KEY),
  ]);

  const categories =
    categoriesMeta && Array.isArray(categoriesMeta.value)
      ? categoriesMeta.value.filter(
          (item): item is string =>
            typeof item === 'string' && item.trim().length > 0
        )
      : [...DEFAULT_NEWS_CATEGORIES];

  profiles.sort((a, b) => a.name.localeCompare(b.name));
  news.sort((a, b) => b.createdAt - a.createdAt);

  return { profiles, news, categories };
}

export async function replaceAllDatabaseData(data: {
  profiles: PersonProfile[];
  news: NewsArticle[];
  categories: string[];
}): Promise<{
  profiles: PersonProfile[];
  news: NewsArticle[];
  categories: string[];
  isPersisted: boolean;
}> {
  const isPersisted = await requestPermanentStorage();
  const db = await openDatabase();

  const sortedProfiles = [...data.profiles].sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const sortedNews = [...data.news].sort((a, b) => b.createdAt - a.createdAt);
  const nextCategories =
    data.categories.length > 0 ? [...data.categories] : [...DEFAULT_NEWS_CATEGORIES];

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORE_PROFILES, STORE_NEWS, STORE_META],
      'readwrite'
    );
    const profileStore = tx.objectStore(STORE_PROFILES);
    const newsStore = tx.objectStore(STORE_NEWS);
    const metaStore = tx.objectStore(STORE_META);

    profileStore.clear();
    newsStore.clear();

    for (const profile of sortedProfiles) {
      profileStore.put(profile);
    }
    for (const article of sortedNews) {
      newsStore.put(article);
    }

    metaStore.put({ key: 'initial_seed_completed', value: true });
    metaStore.put({ key: META_CATEGORIES_KEY, value: nextCategories });
    metaStore.put({ key: META_DELETED_HISTORY_KEY, value: [] });

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return {
    profiles: sortedProfiles,
    news: sortedNews,
    categories: nextCategories,
    isPersisted,
  };
}

export async function readLocalDatabaseRaw(): Promise<{
  profiles: PersonProfile[];
  news: NewsArticle[];
  categories: string[] | null;
  hasAnyLocalData: boolean;
}> {
  const db = await openDatabase();
  const [profiles, news, categoriesMeta] = await Promise.all([
    readAllFromStore<PersonProfile>(db, STORE_PROFILES),
    readAllFromStore<NewsArticle>(db, STORE_NEWS),
    getMetaValue(db, META_CATEGORIES_KEY),
  ]);

  const categories =
    categoriesMeta && Array.isArray(categoriesMeta.value)
      ? categoriesMeta.value.filter(
          (item): item is string =>
            typeof item === 'string' && item.trim().length > 0
        )
      : null;

  profiles.sort((a, b) => a.name.localeCompare(b.name));
  news.sort((a, b) => b.createdAt - a.createdAt);

  return {
    profiles,
    news,
    categories,
    hasAnyLocalData: profiles.length > 0 || news.length > 0,
  };
}

export async function getAllCachedImagesFromDB(): Promise<Map<string, string>> {
  const db = await openDatabase();
  const rows = await readAllFromStore<{ id: string; dataUrl: string }>(
    db,
    STORE_IMAGES
  );
  const map = new Map<string, string>();
  for (const row of rows) {
    if (row && typeof row.id === 'string' && typeof row.dataUrl === 'string') {
      map.set(row.id, row.dataUrl);
    }
  }
  return map;
}

export async function putCachedImagesInDB(
  entries: Array<{ id: string; dataUrl: string }>
): Promise<void> {
  if (entries.length === 0) return;
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_IMAGES, 'readwrite');
    const store = tx.objectStore(STORE_IMAGES);
    for (const entry of entries) {
      store.put(entry);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function syncCloudSnapshotToLocalDB(data: {
  profiles: PersonProfile[];
  news: NewsArticle[];
  categories: string[];
}): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORE_PROFILES, STORE_NEWS, STORE_META],
      'readwrite'
    );
    const profileStore = tx.objectStore(STORE_PROFILES);
    const newsStore = tx.objectStore(STORE_NEWS);
    const metaStore = tx.objectStore(STORE_META);

    profileStore.clear();
    newsStore.clear();

    for (const p of data.profiles) {
      profileStore.put(p);
    }
    for (const n of data.news) {
      newsStore.put(n);
    }
    metaStore.put({ key: 'initial_seed_completed', value: true });
    metaStore.put({ key: META_CATEGORIES_KEY, value: data.categories });

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

