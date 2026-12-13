import { ArrowUpDown, Calendar } from 'lucide-react';
import React, { memo, useMemo } from 'react';
import { NewsArticle, NewsCategory, NewsSortOrder } from '../types';
import { getArticleDateInfo } from '../utils/dates';
import { ResilientImage } from './ResilientImage';

interface NewsFeedCardProps {
  article: NewsArticle;
  dateLabel: string;
  onOpenArticle: (article: NewsArticle) => void;
}

const NewsFeedCard = memo<NewsFeedCardProps>(
  ({ article, dateLabel, onOpenArticle }) => (
    <article className="group">
      <button
        type="button"
        onClick={() => onOpenArticle(article)}
        className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1A73E8] rounded-2xl cursor-pointer block"
      >
        <div className="w-full aspect-[16/10] rounded-2xl overflow-hidden bg-[#F1F3F4]">
          <ResilientImage
            src={article.coverImage}
            alt={article.title}
            fallbackLabel={article.title}
            className="w-full h-full object-cover"
          />
        </div>
        <h2 className="mt-3 text-lg sm:text-[19px] font-bold leading-snug text-[#202124] group-hover:text-[#1A73E8] transition-colors [text-wrap:balance]">
          {article.title}
        </h2>
        <p className="mt-1 text-xs text-[#5F6368] tabular-nums">
          {dateLabel}
        </p>
      </button>
    </article>
  )
);

NewsFeedCard.displayName = 'NewsFeedCard';

interface DiscoverFeedProps {
  news: NewsArticle[];
  categories: string[];
  selectedCategory: 'All' | NewsCategory;
  onSelectCategory: (cat: 'All' | NewsCategory) => void;
  sortOrder: NewsSortOrder;
  onChangeSortOrder: (order: NewsSortOrder) => void;
  selectedDateISO: string;
  onChangeDateISO: (dateISO: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onOpenCreateNews: () => void;
}

const DiscoverFeedBase: React.FC<DiscoverFeedProps> = ({
  news,
  categories,
  selectedCategory,
  onSelectCategory,
  sortOrder,
  onChangeSortOrder,
  selectedDateISO,
  onChangeDateISO,
  onOpenArticle,
  onOpenCreateNews,
}) => {
  const filterTabs: Array<'All' | NewsCategory> = useMemo(
    () => ['All', ...categories],
    [categories]
  );

  // Collect ONLY unique dates on which at least one news article actually exists
  const activeDates = useMemo(() => {
    const map = new Map<string, string>();
    for (const article of news) {
      const { iso, label } = getArticleDateInfo(article);
      if (!map.has(iso)) {
        map.set(iso, label);
      }
    }
    return Array.from(map.entries())
      .map(([iso, label]) => ({ iso, label }))
      .sort((a, b) => b.iso.localeCompare(a.iso));
  }, [news]);

  // Filter & sort ALL news articles permanently with zero limits or pruning
  const displayedNews = useMemo(() => {
    const filtered = news.filter((article) => {
      const matchesCategory =
        selectedCategory === 'All' || article.category === selectedCategory;
      const matchesDate =
        selectedDateISO === 'all' ||
        getArticleDateInfo(article).iso === selectedDateISO;
      return matchesCategory && matchesDate;
    });

    return [...filtered].sort((a, b) =>
      sortOrder === 'newest'
        ? b.createdAt - a.createdAt
        : a.createdAt - b.createdAt
    );
  }, [news, selectedCategory, selectedDateISO, sortOrder]);

  const hasActiveFilter =
    selectedCategory !== 'All' || selectedDateISO !== 'all';

  return (
    <section aria-label="Discover news feed" className="w-full space-y-4">
      {/* Category Tabs + Compact Sort & Active-Dates-Only Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
          role="tablist"
          aria-label="News categories"
        >
          {filterTabs.map((category) => {
            const isActive = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectCategory(category)}
                className={`min-h-[42px] px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#E8F0FE] text-[#1967D2]'
                    : 'bg-[#F1F3F4] text-[#3C4043] hover:bg-[#E8EAED]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Compact Sort & Date Filter Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Sort Toggle: Newest vs Oldest */}
          <div className="relative inline-flex items-center bg-[#F1F3F4] rounded-full p-1">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#5F6368] ml-2 mr-1 shrink-0" />
            <button
              type="button"
              onClick={() => onChangeSortOrder('newest')}
              className={`min-h-[34px] px-3 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                sortOrder === 'newest'
                  ? 'bg-white text-[#1967D2] shadow-xs'
                  : 'text-[#5F6368] hover:text-[#202124]'
              }`}
            >
              Newest
            </button>
            <button
              type="button"
              onClick={() => onChangeSortOrder('oldest')}
              className={`min-h-[34px] px-3 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                sortOrder === 'oldest'
                  ? 'bg-white text-[#1967D2] shadow-xs'
                  : 'text-[#5F6368] hover:text-[#202124]'
              }`}
            >
              Oldest
            </button>
          </div>

          {/* Active-Dates-Only Filter Dropdown */}
          <div className="relative inline-flex items-center">
            <Calendar className="w-3.5 h-3.5 text-[#5F6368] absolute left-3.5 pointer-events-none" />
            <select
              value={selectedDateISO}
              onChange={(e) => onChangeDateISO(e.target.value)}
              aria-label="Filter news by publication date"
              className={`min-h-[42px] pl-9 pr-7 rounded-full text-xs sm:text-sm font-medium appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1A73E8] transition-colors ${
                selectedDateISO !== 'all'
                  ? 'bg-[#E8F0FE] text-[#1967D2]'
                  : 'bg-[#F1F3F4] text-[#3C4043] hover:bg-[#E8EAED]'
              }`}
            >
              <option value="all">All Dates</option>
              {activeDates.map((d) => (
                <option key={d.iso} value={d.iso}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Discover Cards Feed (Unlimited Permanent Archive) */}
      {displayedNews.length === 0 ? (
        <div className="rounded-3xl bg-[#F8F9FA] p-8 text-center mt-2">
          <p className="text-base font-medium text-[#202124]">
            No matching stories found
          </p>
          <p className="text-sm text-[#5F6368] mt-1 mb-4">
            {hasActiveFilter
              ? 'Try clearing your category or date filter to view all stories.'
              : 'Be the first to share news or updates with the community.'}
          </p>
          {hasActiveFilter ? (
            <button
              type="button"
              onClick={() => {
                onSelectCategory('All');
                onChangeDateISO('all');
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#E8F0FE] text-[#1967D2] text-sm font-medium hover:bg-[#D2E3FC] transition-colors cursor-pointer"
            >
              Show All Stories
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCreateNews}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#1A73E8] text-white text-sm font-medium hover:bg-[#1558D6] transition-colors cursor-pointer"
            >
              Post a story
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-1">
          {displayedNews.map((article) => {
            const { label: dateLabel } = getArticleDateInfo(article);
            return (
              <NewsFeedCard
                key={article.id}
                article={article}
                dateLabel={dateLabel}
                onOpenArticle={onOpenArticle}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};

export const DiscoverFeed = memo(DiscoverFeedBase);
