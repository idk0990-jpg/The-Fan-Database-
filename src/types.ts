export type DatePrecision = 'full' | 'month' | 'year';

export interface FlexibleDate {
  precision: DatePrecision;
  year: number;
  month?: number; // 1-12
  day?: number;   // 1-31
}

export type LifeStatus = 'alive' | 'deceased';

export interface FamilyRelations {
  parents?: string;
  spouses?: string;
  children?: string;
  siblings?: string;
  otherRelatives?: string;
}

export type ProfilePhotoShape =
  | 'cinematic'
  | 'landscape'
  | 'classic'
  | 'square'
  | 'portrait'
  | 'tall_poster'
  | 'full_story'
  | 'original';

export interface PersonProfile {
  id: string;
  name: string;
  profession: string;
  photos: string[]; // Base64 data URLs or local asset paths (0 to 10)
  photoShape?: ProfilePhotoShape;
  photoShapes?: ProfilePhotoShape[];
  status: LifeStatus;
  birthDate?: FlexibleDate;
  birthPlace?: string;
  deathDate?: FlexibleDate;
  deathPlace?: string;
  overview: string;
  familyMembers: string; // Legacy plain-text fallback
  familyRelations?: FamilyRelations; // Structured pre-labeled family categories
  createdAt: number;
  updatedAt: number;
}

export type NewsCategory = string;

export const DEFAULT_NEWS_CATEGORIES: string[] = [
  'Movie News',
  'Casting',
  'Deaths',
  'Rumors',
  'Retrospective',
  'General',
];

export type NewsSortOrder = 'newest' | 'oldest';

export interface NewsArticle {
  id: string;
  title: string;
  coverImage: string; // Base64 data URL or local asset path
  coverImageCaption?: string;
  extraImages: string[]; // Additional article gallery images
  extraImageCaptions?: string[];
  category: NewsCategory;
  body: string; // Supports [[Name]] wiki-link syntax
  authorName?: string;
  createdAt: number;
  publishedDateISO?: string;   // Local YYYY-MM-DD captured automatically at creation
  publishedDateLabel?: string; // Formatted e.g. "December 12, 2026"
}

export type ActiveTab = 'home' | 'search' | 'profile' | 'admin';

export type DeletedItem =
  | {
      id: string;
      type: 'profile';
      deletedAt: number;
      data: PersonProfile;
    }
  | {
      id: string;
      type: 'news';
      deletedAt: number;
      data: NewsArticle;
    };

