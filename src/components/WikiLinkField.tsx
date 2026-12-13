import { User, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { PersonProfile } from '../types';
import { formatProfileSubtitle } from '../utils/profileUtils';
import {
  findUnlinkedDuplicateWikiToken,
  UnlinkedDuplicateToken,
} from '../utils/wikiLinks';
import { ResilientImage } from './ResilientImage';

interface WikiLinkFieldProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  allProfiles: PersonProfile[];
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  className?: string;
}

export const WikiLinkField: React.FC<WikiLinkFieldProps> = ({
  id,
  value,
  onChange,
  allProfiles,
  multiline = false,
  rows = 4,
  placeholder,
  className = '',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [activeToken, setActiveToken] = useState<UnlinkedDuplicateToken | null>(
    null
  );
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  const checkTokenAtCursor = (
    nextText: string,
    cursorPos: number | null,
    currentDismissed: string | null
  ) => {
    const found = findUnlinkedDuplicateWikiToken(
      nextText,
      cursorPos,
      allProfiles
    );
    if (!found) {
      setActiveToken(null);
      return;
    }
    const key = `${found.start}:${found.displayName.toLowerCase()}`;
    if (currentDismissed === key) {
      setActiveToken(null);
      return;
    }
    setActiveToken(found);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setActiveToken(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleValueChange = (
    nextText: string,
    cursorPos: number | null
  ) => {
    setDismissedKey(null);
    onChange(nextText);
    checkTokenAtCursor(nextText, cursorPos, null);
  };

  const handleCursorMove = (target: HTMLInputElement | HTMLTextAreaElement) => {
    checkTokenAtCursor(
      target.value,
      target.selectionStart,
      dismissedKey
    );
  };

  const handleSelectProfile = (profile: PersonProfile) => {
    if (!activeToken) return;
    const replacement = `[[${activeToken.displayName}|${profile.id}]]`;
    const nextValue =
      value.slice(0, activeToken.start) +
      replacement +
      value.slice(activeToken.end);

    const nextCursorPos = activeToken.start + replacement.length;
    setActiveToken(null);
    setDismissedKey(null);
    onChange(nextValue);

    requestAnimationFrame(() => {
      const el = multiline ? textareaRef.current : inputRef.current;
      if (el) {
        el.focus();
        try {
          el.setSelectionRange(nextCursorPos, nextCursorPos);
        } catch {
          // Ignore selection range errors on unsupported platforms
        }
      }
    });
  };

  const handleDismiss = () => {
    if (activeToken) {
      setDismissedKey(
        `${activeToken.start}:${activeToken.displayName.toLowerCase()}`
      );
    }
    setActiveToken(null);
  };

  return (
    <div ref={containerRef} className="relative">
      {multiline ? (
        <textarea
          ref={textareaRef}
          id={id}
          rows={rows}
          value={value}
          onChange={(e) =>
            handleValueChange(e.target.value, e.target.selectionStart)
          }
          onClick={(e) => handleCursorMove(e.currentTarget)}
          onKeyUp={(e) => handleCursorMove(e.currentTarget)}
          placeholder={placeholder}
          className={className}
        />
      ) : (
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={value}
          onChange={(e) =>
            handleValueChange(e.target.value, e.target.selectionStart)
          }
          onClick={(e) => handleCursorMove(e.currentTarget)}
          onKeyUp={(e) => handleCursorMove(e.currentTarget)}
          placeholder={placeholder}
          className={className}
        />
      )}

      {activeToken && (
        <div
          role="listbox"
          aria-label={`Choose which ${activeToken.displayName} to link`}
          className="mt-2 rounded-2xl bg-white border border-[#D2E3FC] shadow-[0_8px_24px_rgba(32,33,36,0.14)] overflow-hidden z-20"
        >
          <div className="px-3.5 py-2 bg-[#E8F0FE]/70 flex items-center justify-between gap-2 border-b border-[#D2E3FC]/60">
            <span className="text-xs font-semibold text-[#1967D2] truncate">
              Multiple profiles named &ldquo;{activeToken.displayName}&rdquo; — choose one:
            </span>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleDismiss}
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-white/80 cursor-pointer shrink-0"
              aria-label="Dismiss profile picker"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto divide-y divide-[#F1F3F4]">
            {activeToken.matches.map((match) => (
              <button
                key={match.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelectProfile(match)}
                className="w-full min-h-[50px] px-3.5 py-2 flex items-center gap-3 text-left hover:bg-[#F8F9FA] transition-colors cursor-pointer"
              >
                {match.photos[0] ? (
                  <ResilientImage
                    src={match.photos[0]}
                    alt={match.name}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#F1F3F4] text-[#5F6368] flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[#202124] truncate">
                    {match.name}
                  </div>
                  <div className="text-xs text-[#5F6368] truncate">
                    {formatProfileSubtitle(match, allProfiles)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
