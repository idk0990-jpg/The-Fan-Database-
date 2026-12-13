import { Camera, Crop, Loader2, Plus, X } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { ProfilePhotoShape } from '../types';
import { compressMultipleImages } from '../utils/imageCompression';
import {
  DEFAULT_PHOTO_SHAPE,
  PHOTO_SHAPE_OPTIONS,
  getPhotoShapeOption,
} from '../utils/photoShapes';
import { ImageCropModal } from './ImageCropModal';
import { ResilientImage } from './ResilientImage';

interface PhotoUploaderProps {
  images: string[];
  onChange: (images: string[]) => void;
  maxImages: number;
  label: string;
  helperText?: string;
  required?: boolean;
  captions?: string[];
  onChangeCaptions?: (captions: string[]) => void;
  captionPlaceholder?: string;
  photoShapes?: ProfilePhotoShape[];
  onChangePhotoShapes?: (shapes: ProfilePhotoShape[]) => void;
  defaultShape?: ProfilePhotoShape;
}

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({
  images,
  onChange,
  maxImages,
  label,
  helperText,
  required = false,
  captions,
  onChangeCaptions,
  captionPlaceholder = 'Add an optional caption...',
  photoShapes,
  onChangePhotoShapes,
  defaultShape = DEFAULT_PHOTO_SHAPE,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const isMountedRef = useRef(true);
  const [isCompressing, setIsCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [croppingIndex, setCroppingIndex] = useState<number | null>(null);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const remaining = Math.max(0, maxImages - images.length);
  const supportsCaptions = Boolean(onChangeCaptions);
  const supportsShapes = Boolean(onChangePhotoShapes);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setError(null);
    setIsCompressing(true);

    try {
      const { images: compressed, failedCount } = await compressMultipleImages(
        files,
        remaining
      );
      if (!isMountedRef.current) return;

      if (compressed.length === 0) {
        setError('Please select valid image files.');
      } else {
        const nextImages = [...images, ...compressed].slice(0, maxImages);
        onChange(nextImages);
        if (onChangeCaptions) {
          const existingCaptions = captions ?? [];
          const padded = nextImages.map((_, idx) => existingCaptions[idx] ?? '');
          onChangeCaptions(padded);
        }
        if (onChangePhotoShapes) {
          const existingShapes = photoShapes ?? [];
          const paddedShapes = nextImages.map(
            (_, idx) => existingShapes[idx] ?? defaultShape
          );
          onChangePhotoShapes(paddedShapes);
        }
        if (failedCount > 0) {
          setError(
            `${failedCount} photo${failedCount > 1 ? 's' : ''} could not be processed and ${failedCount > 1 ? 'were' : 'was'} skipped.`
          );
        }
      }
    } catch {
      if (isMountedRef.current) {
        setError('Could not process one or more photos. Please try another image.');
      }
    } finally {
      if (isMountedRef.current) {
        setIsCompressing(false);
      }
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const removeImage = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
    if (onChangeCaptions && captions) {
      onChangeCaptions(captions.filter((_, i) => i !== index));
    }
    if (onChangePhotoShapes && photoShapes) {
      onChangePhotoShapes(photoShapes.filter((_, i) => i !== index));
    }
  };

  const updateCaption = (index: number, value: string) => {
    if (!onChangeCaptions) return;
    const next = images.map((_, idx) => (idx === index ? value : captions?.[idx] ?? ''));
    onChangeCaptions(next);
  };

  const updatePhotoShape = (index: number, shape: ProfilePhotoShape) => {
    if (!onChangePhotoShapes) return;
    const next = images.map((_, idx) =>
      idx === index ? shape : photoShapes?.[idx] ?? defaultShape
    );
    onChangePhotoShapes(next);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-sm font-semibold text-[#202124]">
          {label}
          {required && <span className="text-[#C5221F] ml-1">*</span>}
        </label>
        <span className="text-xs text-[#5F6368] tabular-nums">
          {images.length} / {maxImages}
        </span>
      </div>

      {helperText && (
        <p className="text-xs text-[#5F6368]">{helperText}</p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={maxImages > 1}
        onChange={handleFileChange}
        className="hidden"
      />

      {/* News Captions & Optional Crop Mode */}
      {images.length > 0 && supportsCaptions && (
        <div className="space-y-3">
          {images.map((img, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-[#F8F9FA] p-3 space-y-2.5"
            >
              <div className="relative w-full max-h-60 min-h-[140px] rounded-xl overflow-hidden bg-[#EAECEF] flex items-center justify-center">
                <ResilientImage
                  src={img}
                  alt={`Uploaded photo ${idx + 1}`}
                  className="max-h-60 w-auto max-w-full object-contain"
                />
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black transition-colors cursor-pointer"
                  aria-label={`Remove photo ${idx + 1}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setCroppingIndex(idx)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-white border border-[#E8EAED] text-xs font-semibold text-[#1967D2] hover:bg-[#E8F0FE] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>Crop Image</span>
                </button>
              </div>

              <input
                type="text"
                value={captions?.[idx] ?? ''}
                onChange={(e) => updateCaption(idx, e.target.value)}
                placeholder={
                  maxImages === 1
                    ? captionPlaceholder
                    : `Caption for photo ${idx + 1} (optional)`
                }
                aria-label={`Caption for photo ${idx + 1}`}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#E8EAED] text-sm text-[#202124] placeholder:text-[#70757A] focus:outline-none focus:border-[#1A73E8]"
              />
            </div>
          ))}

          {remaining > 0 && (
            <button
              type="button"
              disabled={isCompressing}
              onClick={() => inputRef.current?.click()}
              className="w-full min-h-[48px] rounded-2xl border-2 border-dashed border-[#DADCE0] bg-[#F8F9FA] hover:bg-[#F1F3F4] text-[#5F6368] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isCompressing ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#1A73E8]" />
              ) : (
                <>
                  <Plus className="w-5 h-5" />
                  <span className="text-sm font-medium">Add another photo</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Per-Photo Shape Mode (Profiles) */}
      {images.length > 0 && !supportsCaptions && supportsShapes && (
        <div className="space-y-3">
          {images.map((img, idx) => {
            const currentShape = photoShapes?.[idx] ?? defaultShape;
            const currentOpt = getPhotoShapeOption(currentShape);

            return (
              <div
                key={idx}
                className="rounded-2xl bg-[#F8F9FA] border border-[#E8EAED] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F1F3F4] shrink-0">
                      <ResilientImage
                        src={img}
                        alt={`Uploaded photo ${idx + 1}`}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#202124]">
                        Photo {idx + 1}
                        {idx === 0 ? ' (Cover)' : ''}
                      </div>
                      <div className="text-xs text-[#5F6368] mt-0.5">
                        Shape: {currentOpt.label}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    className="min-h-[40px] min-w-[40px] rounded-full bg-white border border-[#E8EAED] text-[#5F6368] hover:text-[#C5221F] hover:bg-[#FCE8E6] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    aria-label={`Remove photo ${idx + 1}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Per-Photo Drawn Shape Selector */}
                <div
                  className="flex gap-1.5 overflow-x-auto no-scrollbar pt-0.5"
                  role="radiogroup"
                  aria-label={`Shape for photo ${idx + 1}`}
                >
                  {PHOTO_SHAPE_OPTIONS.map((opt) => {
                    const selected = currentShape === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => updatePhotoShape(idx, opt.id)}
                        className={`min-w-[72px] shrink-0 px-2 py-2 rounded-xl border flex flex-col items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#E8F0FE] border-[#1A73E8] text-[#1967D2]'
                            : 'bg-white border-[#E8EAED] text-[#5F6368] hover:bg-[#F1F3F4]'
                        }`}
                      >
                        <div className="h-8 flex items-center justify-center">
                          <span
                            aria-hidden="true"
                            className={`block rounded-[3px] border-2 scale-[0.78] ${opt.iconWidthClass} ${opt.iconHeightClass} ${
                              opt.isDashed ? 'border-dashed' : 'border-solid'
                            } ${
                              selected
                                ? 'border-[#1967D2] bg-white/80'
                                : 'border-[#5F6368]/70 bg-white'
                            }`}
                          />
                        </div>
                        <span className="text-[11px] font-medium whitespace-nowrap">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {remaining > 0 && (
            <button
              type="button"
              disabled={isCompressing}
              onClick={() => inputRef.current?.click()}
              className="w-full min-h-[48px] rounded-2xl border-2 border-dashed border-[#DADCE0] bg-[#F8F9FA] hover:bg-[#F1F3F4] text-[#5F6368] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isCompressing ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#1A73E8]" />
              ) : (
                <>
                  <Plus className="w-5 h-5" />
                  <span className="text-sm font-medium">Add more photos</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Default Grid Mode */}
      {images.length > 0 && !supportsCaptions && !supportsShapes && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {images.map((img, idx) => (
            <div
              key={idx}
              className="relative aspect-square rounded-2xl overflow-hidden bg-[#F1F3F4]"
            >
              <ResilientImage
                src={img}
                alt={`Uploaded photo ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeImage(idx)}
                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black transition-colors cursor-pointer"
                aria-label={`Remove photo ${idx + 1}`}
              >
                <X className="w-4 h-4" />
              </button>
              {maxImages > 1 && idx === 0 && (
                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-medium">
                  Cover
                </span>
              )}
            </div>
          ))}

          {remaining > 0 && (
            <button
              type="button"
              disabled={isCompressing}
              onClick={() => inputRef.current?.click()}
              className="aspect-square rounded-2xl border-2 border-dashed border-[#DADCE0] bg-[#F8F9FA] hover:bg-[#F1F3F4] text-[#5F6368] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isCompressing ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#1A73E8]" />
              ) : (
                <>
                  <Plus className="w-5 h-5" />
                  <span className="text-xs font-medium">Add</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {images.length === 0 && (
        <button
          type="button"
          disabled={isCompressing}
          onClick={() => inputRef.current?.click()}
          className="w-full min-h-[108px] rounded-2xl border-2 border-dashed border-[#DADCE0] bg-[#F8F9FA] hover:bg-[#F1F3F4] px-4 py-5 flex flex-col items-center justify-center gap-2 text-[#5F6368] transition-colors cursor-pointer disabled:opacity-60"
        >
          {isCompressing ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin text-[#1A73E8]" />
              <span className="text-sm font-medium text-[#202124]">
                Optimizing photos for permanent storage...
              </span>
            </>
          ) : (
            <>
              <div className="w-10 h-10 rounded-full bg-[#E8F0FE] text-[#1967D2] flex items-center justify-center">
                <Camera className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-[#202124]">
                Upload {maxImages > 1 ? 'photos' : 'photo'} from device
              </span>
              <span className="text-xs text-[#5F6368]">
                Automatically resized &amp; saved permanently
              </span>
            </>
          )}
        </button>
      )}

      {error && (
        <p className="text-xs font-medium text-[#C5221F]">{error}</p>
      )}

      {croppingIndex !== null && images[croppingIndex] && (
        <ImageCropModal
          imageSrc={images[croppingIndex]}
          onApply={(croppedDataUrl) => {
            const next = images.map((item, idx) =>
              idx === croppingIndex ? croppedDataUrl : item
            );
            onChange(next);
            setCroppingIndex(null);
          }}
          onCancel={() => setCroppingIndex(null)}
        />
      )}
    </div>
  );
};
