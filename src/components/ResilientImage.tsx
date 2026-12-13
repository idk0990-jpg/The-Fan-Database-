import { Image as ImageIcon } from 'lucide-react';
import React, { memo, useEffect, useMemo, useState } from 'react';
import { getCachedImageSrc } from '../utils/imageUrlCache';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  onClick?: () => void;
}

const ResilientImageBase: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  onClick,
}) => {
  const [hasError, setHasError] = useState(false);

  const resolvedSrc = useMemo(() => getCachedImageSrc(src), [src]);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || hasError) {
    return (
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F1F3F4] to-[#E8EAED] text-[#5F6368] p-4 text-center select-none ${className}`}
      >
        <ImageIcon className="w-7 h-7 mb-1.5 opacity-60" strokeWidth={1.75} />
        {fallbackLabel && (
          <span className="text-xs font-medium line-clamp-2 max-w-[160px]">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      onClick={onClick}
      className={className}
      loading="lazy"
      decoding="async"
    />
  );
};

export const ResilientImage = memo(ResilientImageBase);
