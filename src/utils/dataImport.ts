import {
  DEFAULT_NEWS_CATEGORIES,
  FlexibleDate,
  NewsArticle,
  PersonProfile,
  ProfilePhotoShape,
} from '../types';

export interface ImportedDatabaseData {
  profiles: PersonProfile[];
  news: NewsArticle[];
  categories: string[];
}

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

function extractBracketedJson(
  source: string,
  openChar: '[' | '{',
  closeChar: ']' | '}',
  startSearchIndex: number
): string | null {
  let idx = startSearchIndex;
  while (idx < source.length && /\s/.test(source[idx])) {
    idx++;
  }
  if (idx >= source.length || source[idx] !== openChar) {
    return null;
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = idx; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === openChar) {
      depth++;
    } else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return source.slice(idx, i + 1);
      }
    }
  }

  return null;
}

function extractDeclarationArray(
  source: string,
  varName: string
): unknown[] | null {
  const declarationRegex = new RegExp(
    `(?:^|\\r?\\n)\\s*(?:export\\s+)?(?:const|let|var)\\s+${varName}\\b[^=]*=`,
    'g'
  );

  let match: RegExpExecArray | null;
  while ((match = declarationRegex.exec(source)) !== null) {
    const afterEqualsIndex = match.index + match[0].length;
    const rawArray = extractBracketedJson(source, '[', ']', afterEqualsIndex);
    if (!rawArray) continue;

    const parsed: unknown = JSON.parse(rawArray);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  }

  return null;
}

function isValidFlexibleDate(value: unknown): value is FlexibleDate {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<FlexibleDate>;
  return (
    (candidate.precision === 'full' ||
      candidate.precision === 'month' ||
      candidate.precision === 'year') &&
    typeof candidate.year === 'number' &&
    Number.isFinite(candidate.year)
  );
}

function normalizeProfile(raw: unknown): PersonProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.id !== 'string' || !obj.id.trim()) return null;
  if (typeof obj.name !== 'string' || !obj.name.trim()) return null;

  const photos = Array.isArray(obj.photos)
    ? obj.photos.filter(
        (p): p is string => typeof p === 'string' && p.trim().length > 0
      )
    : [];

  const photoShape =
    typeof obj.photoShape === 'string' &&
    VALID_PHOTO_SHAPES.has(obj.photoShape as ProfilePhotoShape)
      ? (obj.photoShape as ProfilePhotoShape)
      : undefined;

  const photoShapes = Array.isArray(obj.photoShapes)
    ? obj.photoShapes.map((shape) =>
        typeof shape === 'string' &&
        VALID_PHOTO_SHAPES.has(shape as ProfilePhotoShape)
          ? (shape as ProfilePhotoShape)
          : 'square'
      )
    : undefined;

  const familyRelations =
    obj.familyRelations && typeof obj.familyRelations === 'object'
      ? {
          parents:
            typeof (obj.familyRelations as Record<string, unknown>).parents ===
            'string'
              ? ((obj.familyRelations as Record<string, unknown>)
                  .parents as string)
              : undefined,
          spouses:
            typeof (obj.familyRelations as Record<string, unknown>).spouses ===
            'string'
              ? ((obj.familyRelations as Record<string, unknown>)
                  .spouses as string)
              : undefined,
          children:
            typeof (obj.familyRelations as Record<string, unknown>).children ===
            'string'
              ? ((obj.familyRelations as Record<string, unknown>)
                  .children as string)
              : undefined,
          siblings:
            typeof (obj.familyRelations as Record<string, unknown>).siblings ===
            'string'
              ? ((obj.familyRelations as Record<string, unknown>)
                  .siblings as string)
              : undefined,
          otherRelatives:
            typeof (obj.familyRelations as Record<string, unknown>)
              .otherRelatives === 'string'
              ? ((obj.familyRelations as Record<string, unknown>)
                  .otherRelatives as string)
              : undefined,
        }
      : undefined;

  const now = Date.now();

  return {
    id: obj.id.trim(),
    name: obj.name.trim(),
    profession: typeof obj.profession === 'string' ? obj.profession : '',
    photos,
    ...(photoShape ? { photoShape } : {}),
    ...(photoShapes ? { photoShapes } : {}),
    status: obj.status === 'deceased' ? 'deceased' : 'alive',
    ...(isValidFlexibleDate(obj.birthDate) ? { birthDate: obj.birthDate } : {}),
    ...(typeof obj.birthPlace === 'string' && obj.birthPlace.trim()
      ? { birthPlace: obj.birthPlace }
      : {}),
    ...(isValidFlexibleDate(obj.deathDate) ? { deathDate: obj.deathDate } : {}),
    ...(typeof obj.deathPlace === 'string' && obj.deathPlace.trim()
      ? { deathPlace: obj.deathPlace }
      : {}),
    overview: typeof obj.overview === 'string' ? obj.overview : '',
    familyMembers:
      typeof obj.familyMembers === 'string' ? obj.familyMembers : '',
    ...(familyRelations ? { familyRelations } : {}),
    createdAt:
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : now,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : now,
  };
}

function normalizeNewsArticle(raw: unknown): NewsArticle | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.id !== 'string' || !obj.id.trim()) return null;
  if (typeof obj.title !== 'string' || !obj.title.trim()) return null;

  const extraImages = Array.isArray(obj.extraImages)
    ? obj.extraImages.filter(
        (img): img is string => typeof img === 'string' && img.trim().length > 0
      )
    : [];

  const extraImageCaptions = Array.isArray(obj.extraImageCaptions)
    ? obj.extraImageCaptions.map((c) => (typeof c === 'string' ? c : ''))
    : undefined;

  const now = Date.now();

  return {
    id: obj.id.trim(),
    title: obj.title.trim(),
    coverImage: typeof obj.coverImage === 'string' ? obj.coverImage : '',
    ...(typeof obj.coverImageCaption === 'string' && obj.coverImageCaption
      ? { coverImageCaption: obj.coverImageCaption }
      : {}),
    extraImages,
    ...(extraImageCaptions ? { extraImageCaptions } : {}),
    category:
      typeof obj.category === 'string' && obj.category.trim()
        ? obj.category.trim()
        : 'General',
    body: typeof obj.body === 'string' ? obj.body : '',
    ...(typeof obj.authorName === 'string' && obj.authorName.trim()
      ? { authorName: obj.authorName.trim() }
      : {}),
    createdAt:
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : now,
    ...(typeof obj.publishedDateISO === 'string' && obj.publishedDateISO
      ? { publishedDateISO: obj.publishedDateISO }
      : {}),
    ...(typeof obj.publishedDateLabel === 'string' && obj.publishedDateLabel
      ? { publishedDateLabel: obj.publishedDateLabel }
      : {}),
  };
}

function normalizeCategories(raw: unknown[] | null): string[] {
  if (!raw) return [...DEFAULT_NEWS_CATEGORIES];

  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
  }

  return cleaned.length > 0 ? cleaned : [...DEFAULT_NEWS_CATEGORIES];
}

function deduplicateById<T extends { id: string }>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

export function parseExportedDataText(rawText: string): ImportedDatabaseData {
  const cleanedText = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleanedText) {
    throw new Error('The selected file is empty.');
  }

  let rawProfiles: unknown[] | null = null;
  let rawNews: unknown[] | null = null;
  let rawCategories: unknown[] | null = null;

  if (cleanedText.startsWith('{')) {
    const parsedJson = JSON.parse(cleanedText) as Record<string, unknown>;
    if (Array.isArray(parsedJson.profiles)) {
      rawProfiles = parsedJson.profiles;
    }
    if (Array.isArray(parsedJson.news)) {
      rawNews = parsedJson.news;
    }
    if (Array.isArray(parsedJson.categories)) {
      rawCategories = parsedJson.categories;
    }
  } else {
    rawProfiles = extractDeclarationArray(cleanedText, 'SEED_PROFILES');
    rawNews = extractDeclarationArray(cleanedText, 'SEED_NEWS');
    rawCategories = extractDeclarationArray(cleanedText, 'CUSTOM_CATEGORIES');
  }

  if (!rawProfiles && !rawNews) {
    throw new Error(
      'Could not find SEED_PROFILES or SEED_NEWS in this file. Please choose a valid data.txt exported from Admin.'
    );
  }

  const profiles = deduplicateById(
    (rawProfiles ?? [])
      .map(normalizeProfile)
      .filter((p): p is PersonProfile => p !== null)
  );

  const news = deduplicateById(
    (rawNews ?? [])
      .map(normalizeNewsArticle)
      .filter((n): n is NewsArticle => n !== null)
  );

  const categories = normalizeCategories(rawCategories);

  return { profiles, news, categories };
}
