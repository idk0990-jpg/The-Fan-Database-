import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'lg';
  onClick?: () => void;
}

const GOOGLE_COLORS = ['#4285F4', '#EA4335', '#FBBC05', '#4285F4', '#34A853', '#EA4335'];

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm', onClick }) => {
  const words = ['The', 'Fan', 'Database'];
  let colorIndex = 0;

  const sizeClass =
    size === 'lg'
      ? 'text-2xl sm:text-3xl tracking-tight'
      : 'text-lg sm:text-xl tracking-tight';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`font-display font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1A73E8] rounded-lg cursor-pointer ${sizeClass}`}
      aria-label="The Fan Database Home"
    >
      {words.map((word, wIdx) => (
        <span key={wIdx} className="inline-flex">
          {word.split('').map((char, cIdx) => {
            const color = GOOGLE_COLORS[colorIndex % GOOGLE_COLORS.length];
            colorIndex += 1;
            return (
              <span key={`${wIdx}-${cIdx}`} style={{ color }}>
                {char}
              </span>
            );
          })}
        </span>
      ))}
    </button>
  );
};
