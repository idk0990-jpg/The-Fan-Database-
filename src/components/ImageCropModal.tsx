import { Check, Loader2, RotateCcw, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getCachedImageSrc } from '../utils/imageUrlCache';

interface NormalizedCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

type DragMode =
  | 'move'
  | 'nw'
  | 'ne'
  | 'sw'
  | 'se'
  | 'n'
  | 's'
  | 'w'
  | 'e';

interface DragSession {
  mode: DragMode;
  startClientX: number;
  startClientY: number;
  startCrop: NormalizedCrop;
  stageWidth: number;
  stageHeight: number;
}

const DEFAULT_CROP: NormalizedCrop = {
  x: 0.06,
  y: 0.06,
  width: 0.88,
  height: 0.88,
};

const MIN_CROP_FRACTION = 0.12;
const MAX_OUTPUT_DIMENSION = 1000;
const OUTPUT_QUALITY = 0.82;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function cropImageToDataUrl(
  imageSrc: string,
  crop: NormalizedCrop
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const naturalWidth = img.naturalWidth || img.width;
        const naturalHeight = img.naturalHeight || img.height;
        if (!naturalWidth || !naturalHeight) {
          throw new Error('Invalid image dimensions.');
        }

        const sx = clamp(Math.round(crop.x * naturalWidth), 0, naturalWidth - 1);
        const sy = clamp(Math.round(crop.y * naturalHeight), 0, naturalHeight - 1);
        const sw = clamp(
          Math.round(crop.width * naturalWidth),
          1,
          naturalWidth - sx
        );
        const sh = clamp(
          Math.round(crop.height * naturalHeight),
          1,
          naturalHeight - sy
        );

        let outWidth = sw;
        let outHeight = sh;
        if (outWidth > MAX_OUTPUT_DIMENSION) {
          const ratio = MAX_OUTPUT_DIMENSION / outWidth;
          outWidth = MAX_OUTPUT_DIMENSION;
          outHeight = Math.max(1, Math.round(sh * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = outWidth;
        canvas.height = outHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas 2D context unavailable.');
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, outWidth, outHeight);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outWidth, outHeight);

        let result = canvas.toDataURL('image/webp', OUTPUT_QUALITY);
        if (!result.startsWith('data:image/webp')) {
          result = canvas.toDataURL('image/jpeg', OUTPUT_QUALITY);
        }

        canvas.width = 0;
        canvas.height = 0;
        resolve(result);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Crop failed.'));
      }
    };
    img.onerror = () => reject(new Error('Failed to load image for cropping.'));
    img.src = imageSrc;
  });
}

interface ImageCropModalProps {
  imageSrc: string;
  onApply: (croppedImage: string) => void;
  onCancel: () => void;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  imageSrc,
  onApply,
  onCancel,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragSession | null>(null);

  const [crop, setCrop] = useState<NormalizedCrop>(DEFAULT_CROP);
  const [isApplying, setIsApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resolvedPreviewSrc = useMemo(
    () => getCachedImageSrc(imageSrc) ?? imageSrc,
    [imageSrc]
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isApplying) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isApplying, onCancel]);

  const startDrag = (
    e: React.PointerEvent<HTMLElement>,
    mode: DragMode
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const stage = stageRef.current;
    if (!stage) return;

    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }

    dragRef.current = {
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCrop: { ...crop },
      stageWidth: rect.width,
      stageHeight: rect.height,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const session = dragRef.current;
    if (!session) return;

    const dx = (e.clientX - session.startClientX) / session.stageWidth;
    const dy = (e.clientY - session.startClientY) / session.stageHeight;
    const s = session.startCrop;

    if (session.mode === 'move') {
      const nextX = clamp(s.x + dx, 0, 1 - s.width);
      const nextY = clamp(s.y + dy, 0, 1 - s.height);
      setCrop({
        x: nextX,
        y: nextY,
        width: s.width,
        height: s.height,
      });
      return;
    }

    let left = s.x;
    let top = s.y;
    let right = s.x + s.width;
    let bottom = s.y + s.height;

    if (session.mode.includes('w')) {
      left = clamp(s.x + dx, 0, right - MIN_CROP_FRACTION);
    }
    if (session.mode.includes('e')) {
      right = clamp(s.x + s.width + dx, left + MIN_CROP_FRACTION, 1);
    }
    if (session.mode.includes('n')) {
      top = clamp(s.y + dy, 0, bottom - MIN_CROP_FRACTION);
    }
    if (session.mode.includes('s')) {
      bottom = clamp(s.y + s.height + dy, top + MIN_CROP_FRACTION, 1);
    }

    setCrop({
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const handleApply = async () => {
    setError(null);
    setIsApplying(true);
    try {
      const cropped = await cropImageToDataUrl(imageSrc, crop);
      onApply(cropped);
    } catch {
      setError('Could not crop this image. Please try again.');
      setIsApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Crop Image"
    >
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#E8EAED] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#202124]">
              Crop Image
            </h2>
            <p className="text-xs text-[#5F6368]">
              Drag inside to move, or drag corners and edges to resize.
            </p>
          </div>
          <button
            type="button"
            disabled={isApplying}
            onClick={onCancel}
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer shrink-0"
            aria-label="Close crop tool"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Crop Stage */}
        <div className="p-4 bg-[#18191B] flex items-center justify-center overflow-hidden select-none">
          <div
            ref={stageRef}
            className="relative inline-block max-w-full max-h-[58vh] overflow-hidden touch-none select-none"
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            <img
              src={resolvedPreviewSrc}
              alt="Crop preview"
              draggable={false}
              decoding="async"
              className="block max-w-full max-h-[58vh] w-auto h-auto pointer-events-none select-none"
            />

            {/* Draggable Selection Box with Outer Scrim */}
            <div
              onPointerDown={(e) => startDrag(e, 'move')}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.width * 100}%`,
                height: `${crop.height * 100}%`,
                boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.58)',
              }}
              className="absolute border-2 border-white cursor-move touch-none"
            >
              {/* Rule-of-thirds guides */}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/30" />
                <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/30" />
                <div className="absolute top-1/3 left-0 right-0 h-px bg-white/30" />
                <div className="absolute top-2/3 left-0 right-0 h-px bg-white/30" />
              </div>

              {/* Edge Resize Hit Zones */}
              <div
                onPointerDown={(e) => startDrag(e, 'n')}
                className="absolute -top-2.5 left-4 right-4 h-5 cursor-ns-resize touch-none"
              />
              <div
                onPointerDown={(e) => startDrag(e, 's')}
                className="absolute -bottom-2.5 left-4 right-4 h-5 cursor-ns-resize touch-none"
              />
              <div
                onPointerDown={(e) => startDrag(e, 'w')}
                className="absolute -left-2.5 top-4 bottom-4 w-5 cursor-ew-resize touch-none"
              />
              <div
                onPointerDown={(e) => startDrag(e, 'e')}
                className="absolute -right-2.5 top-4 bottom-4 w-5 cursor-ew-resize touch-none"
              />

              {/* Corner Resize Handles (large touch targets) */}
              <button
                type="button"
                aria-label="Resize top-left corner"
                onPointerDown={(e) => startDrag(e, 'nw')}
                className="absolute -top-4 -left-4 w-9 h-9 flex items-center justify-center cursor-nwse-resize touch-none"
              >
                <span className="w-4 h-4 border-t-[3px] border-l-[3px] border-white rounded-tl-[2px] shadow-sm" />
              </button>

              <button
                type="button"
                aria-label="Resize top-right corner"
                onPointerDown={(e) => startDrag(e, 'ne')}
                className="absolute -top-4 -right-4 w-9 h-9 flex items-center justify-center cursor-nesw-resize touch-none"
              >
                <span className="w-4 h-4 border-t-[3px] border-r-[3px] border-white rounded-tr-[2px] shadow-sm" />
              </button>

              <button
                type="button"
                aria-label="Resize bottom-left corner"
                onPointerDown={(e) => startDrag(e, 'sw')}
                className="absolute -bottom-4 -left-4 w-9 h-9 flex items-center justify-center cursor-nesw-resize touch-none"
              >
                <span className="w-4 h-4 border-b-[3px] border-l-[3px] border-white rounded-bl-[2px] shadow-sm" />
              </button>

              <button
                type="button"
                aria-label="Resize bottom-right corner"
                onPointerDown={(e) => startDrag(e, 'se')}
                className="absolute -bottom-4 -right-4 w-9 h-9 flex items-center justify-center cursor-nwse-resize touch-none"
              >
                <span className="w-4 h-4 border-b-[3px] border-r-[3px] border-white rounded-br-[2px] shadow-sm" />
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="px-5 pt-3 text-xs font-medium text-[#C5221F]">
            {error}
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#E8EAED] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={isApplying}
            onClick={() => setCrop({ x: 0, y: 0, width: 1, height: 1 })}
            className="min-h-[44px] px-3.5 rounded-full text-xs sm:text-sm font-medium text-[#5F6368] hover:bg-[#F1F3F4] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isApplying}
              onClick={onCancel}
              className="min-h-[44px] px-5 py-2 rounded-full bg-[#F1F3F4] text-[#3C4043] text-sm font-medium hover:bg-[#E8EAED] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isApplying}
              onClick={handleApply}
              className="min-h-[44px] px-5 py-2 rounded-full bg-[#1A73E8] text-white text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#1558D6] transition-colors cursor-pointer disabled:opacity-70"
            >
              {isApplying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>Apply Crop</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
