import { Newspaper, Plus, User } from 'lucide-react';
import React from 'react';
import { NewsArticle, PersonProfile } from '../types';
import { getArticleDateInfo } from '../utils/dates';
import { formatProfileSubtitle } from '../utils/profileUtils';
import { ResilientImage } from './ResilientImage';

interface SearchResultsViewProps {
  query: string;
  profiles: PersonProfile[];
  news: NewsArticle[];
  isAdmin: boolean;
  onSelectProfile: (profile: PersonProfile) => void;
  onSelectNews: (article: NewsArticle) => void;
  onCreateProfileWithName: (name: string) => void;
}

export const SearchResultsView: React.FC<SearchResultsViewProps> = ({
  query,
  profiles,
  news,
  isAdmin,
  onSelectProfile,
  onSelectNews,
  onCreateProfileWithName,
}) => {
  const q = query.trim().toLowerCase();

  const matchingProfiles = q
    ? profiles.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.profession.toLowerCase().includes(q) ||
          p.overview.toLowerCase().includes(q)
      )
    : profiles;

  const matchingNews = q
    ? news.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q)
      )
    : news;

  return (
    <div className="space-y-8">
      {/* Profiles Section */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-[#202124]">
            {q ? `People & Characters (${matchingProfiles.length})` : `All Profiles (${matchingProfiles.length})`}
          </h2>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onCreateProfileWithName(query.trim())}
              className="min-h-[44px] px-4 py-2 rounded-full bg-[#E8F0FE] text-[#1967D2] text-sm font-medium inline-flex items-center gap-1.5 hover:bg-[#D2E3FC] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Profile</span>
            </button>
          )}
        </div>

        {matchingProfiles.length === 0 ? (
          <div className="rounded-2xl bg-[#F8F9FA] p-6 text-center">
            <p className="text-sm text-[#5F6368]">
              No matching profiles found{q ? ` for "${query.trim()}"` : ''}.
            </p>
            {isAdmin && q && (
              <button
                type="button"
                onClick={() => onCreateProfileWithName(query.trim())}
                className="mt-3 min-h-[44px] px-4 py-2 rounded-full bg-[#1A73E8] text-white text-sm font-medium cursor-pointer"
              >
                Create &ldquo;{query.trim()}&rdquo;
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {matchingProfiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => onSelectProfile(profile)}
                className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#F8F9FA] hover:bg-[#F1F3F4] transition-colors text-left cursor-pointer"
              >
                {profile.photos[0] ? (
                  <ResilientImage
                    src={profile.photos[0]}
                    alt={profile.name}
                    className="w-14 h-14 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#E8EAED] text-[#5F6368] flex items-center justify-center shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[#202124] truncate">
                    {profile.name}
                  </div>
                  <div className="text-xs text-[#5F6368] truncate mt-0.5">
                    {formatProfileSubtitle(profile, profiles)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* News Section */}
      <section>
        <h2 className="text-lg font-bold text-[#202124] mb-3">
          {q ? `News Stories (${matchingNews.length})` : `All News (${matchingNews.length})`}
        </h2>

        {matchingNews.length === 0 ? (
          <div className="rounded-2xl bg-[#F8F9FA] p-6 text-center">
            <p className="text-sm text-[#5F6368]">
              No matching news stories found.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {matchingNews.map((article) => (
              <button
                key={article.id}
                type="button"
                onClick={() => onSelectNews(article)}
                className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#F8F9FA] hover:bg-[#F1F3F4] transition-colors text-left cursor-pointer"
              >
                <div className="w-20 h-16 rounded-xl overflow-hidden bg-[#E8EAED] shrink-0 flex items-center justify-center text-[#5F6368]">
                  {article.coverImage ? (
                    <ResilientImage
                      src={article.coverImage}
                      alt={article.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Newspaper className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-[#5F6368] mb-0.5">
                    {article.category} · {getArticleDateInfo(article).label}
                  </div>
                  <div className="font-semibold text-sm text-[#202124] line-clamp-2 leading-snug">
                    {article.title}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
