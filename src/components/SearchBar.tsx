import { Newspaper, Search, User, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NewsArticle, PersonProfile } from '../types';
import { formatProfileSubtitle } from '../utils/profileUtils';
import { ResilientImage } from './ResilientImage';

interface SearchBarProps {
  query: string;
  onChangeQuery: (val: string) => void;
  profiles: PersonProfile[];
  news: NewsArticle[];
  onSelectProfile: (profile: PersonProfile) => void;
  onSelectNews: (article: NewsArticle) => void;
  onSubmitSearch: (query: string) => void;
  autoFocus?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  query,
  onChangeQuery,
  profiles,
  news,
  onSelectProfile,
  onSelectNews,
  onSubmitSearch,
  autoFocus = false,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        profiles: profiles.slice(0, 4),
        news: news.slice(0, 3),
      };
    }

    return {
      profiles: profiles
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.profession.toLowerCase().includes(q)
        )
        .slice(0, 5),
      news: news
        .filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.category.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [query, profiles, news]);

  const showDropdown =
    isFocused && (suggestions.profiles.length > 0 || suggestions.news.length > 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsFocused(false);
    onSubmitSearch(query);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={handleSubmit}
        className={`flex items-center w-full h-12 sm:h-14 px-4 sm:px-5 rounded-full bg-white border transition-shadow ${
          isFocused
            ? 'border-[#D2E3FC] shadow-md'
            : 'border-[#E8EAED] shadow-sm hover:shadow-md'
        }`}
      >
        <Search className="w-5 h-5 text-[#5F6368] shrink-0 mr-3" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => {
            onChangeQuery(e.target.value);
            setIsFocused(true);
          }}
          onFocus={() => setIsFocused(true)}
          placeholder="Search The Fan Database..."
          aria-label="Search The Fan Database"
          className="w-full bg-transparent text-[15px] sm:text-base text-[#202124] placeholder:text-[#70757A] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              onChangeQuery('');
              inputRef.current?.focus();
            }}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-full text-[#5F6368] hover:bg-[#F1F3F4] transition-colors cursor-pointer"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </form>

      {showDropdown && (
        <div
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 bg-white rounded-3xl border border-[#E8EAED] shadow-lg overflow-hidden py-2"
          role="listbox"
          aria-label="Search suggestions"
        >
          {suggestions.profiles.length > 0 && (
            <div>
              <div className="px-5 py-1.5 text-xs font-medium text-[#5F6368]">
                {query.trim() ? 'Matching profiles' : 'Featured profiles'}
              </div>
              {suggestions.profiles.map((profile) => (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => {
                    setIsFocused(false);
                    onSelectProfile(profile);
                  }}
                  className="w-full min-h-[52px] px-5 py-2 flex items-center gap-3.5 text-left hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                >
                  {profile.photos[0] ? (
                    <ResilientImage
                      src={profile.photos[0]}
                      alt={profile.name}
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#F1F3F4] text-[#5F6368] flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#202124] truncate">
                      {profile.name}
                    </div>
                    <div className="text-xs text-[#5F6368] truncate">
                      {formatProfileSubtitle(profile, profiles)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {suggestions.news.length > 0 && (
            <div className={suggestions.profiles.length > 0 ? 'border-t border-[#F1F3F4] mt-1 pt-1' : ''}>
              <div className="px-5 py-1.5 text-xs font-medium text-[#5F6368]">
                {query.trim() ? 'Matching news' : 'Latest stories'}
              </div>
              {suggestions.news.map((article) => (
                <button
                  key={article.id}
                  type="button"
                  onClick={() => {
                    setIsFocused(false);
                    onSelectNews(article);
                  }}
                  className="w-full min-h-[52px] px-5 py-2 flex items-center gap-3.5 text-left hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-xl overflow-hidden bg-[#F1F3F4] shrink-0 flex items-center justify-center text-[#5F6368]">
                    {article.coverImage ? (
                      <ResilientImage
                        src={article.coverImage}
                        alt={article.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Newspaper className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#202124] truncate">
                      {article.title}
                    </div>
                    <div className="text-xs text-[#5F6368] truncate">
                      {article.category}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
