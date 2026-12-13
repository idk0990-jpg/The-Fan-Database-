import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import React, { useEffect } from 'react';
import { ResilientImage } from './ResilientImage';

interface LightboxProps {
  images: string[];
  activeIndex: number;
  title: string;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

export const Lightbox: React.FC<LightboxProps> = ({
  images,
  activeIndex,
  title,
  onClose,
  onChangeIndex,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && activeIndex < images.length - 1) {
        onChangeIndex(activeIndex + 1);
      }
      if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onChangeIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex, images.length, onChangeIndex, onClose]);

  const currentImage = images[activeIndex];
  if (!currentImage) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-between p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} image gallery`}
    >
      <div className="w-full max-w-5xl flex items-center justify-between text-white">
        <span className="text-sm font-medium text-white/80 tabular-nums">
          {activeIndex + 1} / {images.length} · {title}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Close image viewer"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="relative w-full max-w-5xl flex-1 flex items-center justify-center my-4 overflow-hidden">
        {activeIndex > 0 && (
          <button
            type="button"
            onClick={() => onChangeIndex(activeIndex - 1)}
            className="absolute left-2 z-10 min-h-[44px] min-w-[44px] rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors cursor-pointer"
            aria-label="Previous image"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <ResilientImage
          src={currentImage}
          alt={`${title} photo ${activeIndex + 1}`}
          className="max-h-[75vh] max-w-full object-contain rounded-xl"
        />

        {activeIndex < images.length - 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex(activeIndex + 1)}
            className="absolute right-2 z-10 min-h-[44px] min-w-[44px] rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors cursor-pointer"
            aria-label="Next image"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto max-w-full py-2 no-scrollbar">
          {images.map((img, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onChangeIndex(idx)}
              className={`w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                idx === activeIndex
                  ? 'border-white scale-105'
                  : 'border-transparent opacity-50 hover:opacity-80'
              }`}
              aria-label={`View image ${idx + 1}`}
            >
              <ResilientImage
                src={img}
                alt={`Thumbnail ${idx + 1}`}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
