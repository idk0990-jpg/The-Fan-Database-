import { ProfilePhotoShape } from '../types';

export interface PhotoShapeOption {
  id: ProfilePhotoShape;
  label: string;
  /** Exact Tailwind aspect class applied to carousel items (empty for original) */
  aspectClass: string;
  /** Responsive width classes for carousel cards so each shape feels balanced */
  multiWidthClass: string;
  singleWidthClass: string;
  /** Exact geometric outline size for the drawn selector icon (no numbers in UI) */
  iconWidthClass: string;
  iconHeightClass: string;
  isDashed?: boolean;
}

export const DEFAULT_PHOTO_SHAPE: ProfilePhotoShape = 'portrait';

export const PHOTO_SHAPE_OPTIONS: PhotoShapeOption[] = [
  {
    id: 'cinematic',
    label: 'Cinematic',
    aspectClass: 'aspect-[21/9]',
    multiWidthClass: 'w-[86%] sm:w-[460px]',
    singleWidthClass: 'w-full sm:w-[560px]',
    iconWidthClass: 'w-11',
    iconHeightClass: 'h-[18px]',
  },
  {
    id: 'landscape',
    label: 'Landscape',
    aspectClass: 'aspect-[16/10]',
    multiWidthClass: 'w-[84%] sm:w-[400px]',
    singleWidthClass: 'w-full sm:w-[480px]',
    iconWidthClass: 'w-10',
    iconHeightClass: 'h-[24px]',
  },
  {
    id: 'classic',
    label: 'Classic',
    aspectClass: 'aspect-[4/3]',
    multiWidthClass: 'w-[80%] sm:w-[360px]',
    singleWidthClass: 'w-full sm:w-[420px]',
    iconWidthClass: 'w-9',
    iconHeightClass: 'h-[27px]',
  },
  {
    id: 'square',
    label: 'Square',
    aspectClass: 'aspect-square',
    multiWidthClass: 'w-[74%] sm:w-[300px]',
    singleWidthClass: 'w-full sm:w-[360px]',
    iconWidthClass: 'w-7',
    iconHeightClass: 'h-7',
  },
  {
    id: 'portrait',
    label: 'Portrait',
    aspectClass: 'aspect-[3/4]',
    multiWidthClass: 'w-[68%] sm:w-[270px]',
    singleWidthClass: 'w-[82%] sm:w-[320px]',
    iconWidthClass: 'w-[24px]',
    iconHeightClass: 'h-[32px]',
  },
  {
    id: 'tall_poster',
    label: 'Tall Poster',
    aspectClass: 'aspect-[2/3]',
    multiWidthClass: 'w-[64%] sm:w-[250px]',
    singleWidthClass: 'w-[78%] sm:w-[290px]',
    iconWidthClass: 'w-[22px]',
    iconHeightClass: 'h-[35px]',
  },
  {
    id: 'full_story',
    label: 'Full Story',
    aspectClass: 'aspect-[9/16]',
    multiWidthClass: 'w-[56%] sm:w-[220px]',
    singleWidthClass: 'w-[68%] sm:w-[260px]',
    iconWidthClass: 'w-[19px]',
    iconHeightClass: 'h-[38px]',
  },
  {
    id: 'original',
    label: 'Original',
    aspectClass: 'h-auto',
    multiWidthClass: 'w-[74%] sm:w-[320px]',
    singleWidthClass: 'w-full sm:w-[380px]',
    iconWidthClass: 'w-8',
    iconHeightClass: 'h-7',
    isDashed: true,
  },
];

export function getPhotoShapeOption(
  shape?: ProfilePhotoShape
): PhotoShapeOption {
  return (
    PHOTO_SHAPE_OPTIONS.find((opt) => opt.id === shape) ??
    PHOTO_SHAPE_OPTIONS.find((opt) => opt.id === DEFAULT_PHOTO_SHAPE)!
  );
}
