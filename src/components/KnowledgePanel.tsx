import { ArrowLeft, ChevronDown, ChevronUp, Pencil, Trash2 } from 'lucide-react';
import React, { memo, useEffect, useMemo, useState } from 'react';
import { NewsArticle, PersonProfile } from '../types';
import {
  calculateAge,
  calculateAgeAtDeath,
  formatFlexibleDate,
  getArticleDateInfo,
} from '../utils/dates';
import { doesArticleMentionProfile } from '../utils/wikiLinks';
import { formatProfileSubtitle } from '../utils/profileUtils';
import { getPhotoShapeOption } from '../utils/photoShapes';
import { Lightbox } from './Lightbox';
import { ResilientImage } from './ResilientImage';
import { WikiText } from './WikiText';

type KnowledgeTab = 'all' | 'images' | 'news';

interface KnowledgePanelProps {
  profile: PersonProfile;
  allProfiles: PersonProfile[];
  allNews: NewsArticle[];
  isAdmin: boolean;
  onBack: () => void;
  onEdit: (profile: PersonProfile) => void;
  onDelete: (profile: PersonProfile) => void;
  onNavigateProfile: (profile: PersonProfile) => void;
  onCreateMissingProfile: (name: string) => void;
  onDisambiguate?: (displayName: string, matches: PersonProfile[]) => void;
  onOpenArticle: (article: NewsArticle) => void;
}

const KnowledgePanelBase: React.FC<KnowledgePanelProps> = ({
  profile,
  allProfiles,
  allNews,
  isAdmin,
  onBack,
  onEdit,
  onDelete,
  onNavigateProfile,
  onCreateMissingProfile,
  onDisambiguate,
  onOpenArticle,
}) => {
  const [activeTab, setActiveTab] = useState<KnowledgeTab>('all');
  const [bioExpanded, setBioExpanded] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    setActiveTab('all');
    setBioExpanded(false);
    setLightboxIndex(null);
  }, [profile.id]);

  const photos = useMemo(
    () => (profile.photos || []).slice(0, 10),
    [profile.photos]
  );

  const mentionedNews = useMemo(
    () => allNews.filter((article) => doesArticleMentionProfile(article, profile)),
    [allNews, profile]
  );

  const age = useMemo(
    () =>
      profile.status === 'alive' ? calculateAge(profile.birthDate) : null,
    [profile.status, profile.birthDate]
  );

  const ageAtDeath = useMemo(
    () =>
      profile.status === 'deceased'
        ? calculateAgeAtDeath(profile.birthDate, profile.deathDate)
        : null,
    [profile.status, profile.birthDate, profile.deathDate]
  );

  const formattedBirth = formatFlexibleDate(profile.birthDate);
  const formattedDeath = formatFlexibleDate(profile.deathDate);
  const isLongBio = profile.overview.length > 260;

  return (
    <div className="w-full max-w-4xl mx-auto pb-8">
      {/* Top Action Row */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 -ml-2 rounded-full inline-flex items-center gap-1.5 text-sm font-medium text-[#3C4043] hover:bg-[#F1F3F4] transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(profile)}
              className="min-h-[44px] px-4 py-2 rounded-full bg-[#E8F0FE] text-[#1967D2] text-sm font-medium inline-flex items-center gap-1.5 hover:bg-[#D2E3FC] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-4 h-4" />
              <span>Edit Profile</span>
            </button>

            <button
              type="button"
              onClick={() => onDelete(profile)}
              className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-full bg-[#FCE8E6] text-[#C5221F] text-sm font-medium inline-flex items-center justify-center hover:bg-[#FAD2CF] transition-colors cursor-pointer"
              aria-label="Delete profile"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Knowledge Panel Header */}
      <header className="mb-4">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#202124] [text-wrap:balance]">
          {profile.name}
        </h1>
        <p className="text-base text-[#5F6368] mt-1">
          {formatProfileSubtitle(profile, allProfiles)}
        </p>
      </header>

      {/* Google Search Knowledge Panel Tabs: All, Images, News */}
      <div
        className="flex items-center gap-2 mb-6 overflow-x-auto no-scrollbar"
        role="tablist"
        aria-label="Profile sections"
      >
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'images', label: `Images${photos.length > 0 ? ` (${photos.length})` : ''}` },
            { id: 'news', label: `News${mentionedNews.length > 0 ? ` (${mentionedNews.length})` : ''}` },
          ] as Array<{ id: KnowledgeTab; label: string }>
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#E8F0FE] text-[#1967D2] border border-[#D2E3FC]'
                  : 'bg-[#F1F3F4] text-[#3C4043] border border-transparent hover:bg-[#E8EAED]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB: ALL */}
      {activeTab === 'all' && (
        <div className="space-y-4">
          {/* Google Mobile Image Carousel (hidden cleanly if 0 images) */}
          {photos.length > 0 && (
            <div
              className="flex items-start gap-2.5 overflow-x-auto snap-x snap-proximity no-scrollbar pb-1"
              aria-label={`${profile.name} photo gallery`}
            >
              {photos.map((photo, idx) => {
                const perPhotoShape =
                  profile.photoShapes?.[idx] ?? profile.photoShape;
                const shapeOpt = getPhotoShapeOption(perPhotoShape);
                const isOriginal = shapeOpt.id === 'original';
                const isOnly = photos.length === 1;

                if (isOnly) {
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className={`${shapeOpt.singleWidthClass} shrink-0 snap-start ${shapeOpt.aspectClass} overflow-hidden rounded-2xl bg-[#F1F3F4] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A73E8]`}
                      aria-label={`Open ${profile.name} photo ${idx + 1}`}
                    >
                      <ResilientImage
                        src={photo}
                        alt={`${profile.name} portrait ${idx + 1}`}
                        fallbackLabel={profile.name}
                        className={
                          isOriginal
                            ? 'w-full h-auto block'
                            : 'w-full h-full object-cover object-top'
                        }
                      />
                    </button>
                  );
                }

                // Multi-photo carousel: consistent height across mixed shapes for clean alignment
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className={`h-[220px] sm:h-[260px] shrink-0 snap-start ${
                      isOriginal ? 'w-fit' : `w-auto ${shapeOpt.aspectClass}`
                    } overflow-hidden rounded-2xl bg-[#F1F3F4] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A73E8]`}
                    aria-label={`Open ${profile.name} photo ${idx + 1}`}
                  >
                    <ResilientImage
                      src={photo}
                      alt={`${profile.name} portrait ${idx + 1}`}
                      fallbackLabel={profile.name}
                      className={
                        isOriginal
                          ? 'h-full w-auto block'
                          : 'w-full h-full object-cover object-top'
                      }
                    />
                  </button>
                );
              })}
            </div>
          )}

          {/* Bento Info Cards */}
          {profile.status === 'alive' && (age !== null || formattedBirth || profile.birthPlace) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F1F3F4] p-4 sm:p-5">
                <div className="text-sm font-medium text-[#5F6368]">Age</div>
                {age !== null ? (
                  <div className="text-2xl sm:text-[26px] font-bold text-[#202124] mt-1 tabular-nums">
                    {age} {age === 1 ? 'year' : 'years'}
                  </div>
                ) : (
                  <div className="text-xl font-bold text-[#202124] mt-1">
                    Alive
                  </div>
                )}
                {(formattedBirth || profile.birthPlace) && (
                  <div className="text-sm text-[#3C4043] mt-1.5 space-y-0.5">
                    {formattedBirth && <div>{formattedBirth}</div>}
                    {profile.birthPlace && (
                      <div className="text-[#5F6368]">{profile.birthPlace}</div>
                    )}
                  </div>
                )}
              </div>

              {profile.birthPlace && (
                <div className="rounded-2xl bg-[#F1F3F4] p-4 sm:p-5">
                  <div className="text-sm font-medium text-[#5F6368]">Birthplace</div>
                  <div className="text-lg font-bold text-[#202124] mt-1.5 leading-snug">
                    {profile.birthPlace}
                  </div>
                </div>
              )}
            </div>
          )}

          {profile.status === 'deceased' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F1F3F4] p-3.5 sm:p-5">
                <div className="text-sm font-medium text-[#5F6368]">Born</div>
                <div className="text-[13px] sm:text-base font-bold text-[#202124] mt-1 leading-snug whitespace-nowrap tracking-tight">
                  {formattedBirth || 'Unknown'}
                </div>
                {profile.birthPlace && (
                  <div className="text-xs sm:text-sm text-[#5F6368] mt-1.5 leading-snug">
                    {profile.birthPlace}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#F1F3F4] p-3.5 sm:p-5">
                <div className="text-sm font-medium text-[#5F6368]">Died</div>
                <div className="text-[13px] sm:text-base font-bold text-[#202124] mt-1 leading-snug whitespace-nowrap tracking-tight">
                  {formattedDeath || 'Deceased'}
                </div>
                {ageAtDeath !== null && (
                  <div className="text-xs font-medium text-[#5F6368] mt-0.5 tabular-nums">
                    Aged {ageAtDeath}
                  </div>
                )}
                {profile.deathPlace && (
                  <div className="text-xs sm:text-sm text-[#5F6368] mt-1.5 leading-snug">
                    {profile.deathPlace}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Overview & Biography Card */}
          {profile.overview.trim() && (
            <div className="rounded-2xl bg-[#F8F9FA] p-5">
              <h2 className="text-base font-bold text-[#202124] mb-2.5">
                Overview
              </h2>
              <div
                className={
                  !bioExpanded && isLongBio
                    ? 'line-clamp-4 overflow-hidden'
                    : ''
                }
              >
                <WikiText
                  text={profile.overview}
                  profiles={allProfiles}
                  isAdmin={isAdmin}
                  onNavigateProfile={onNavigateProfile}
                  onCreateMissingProfile={onCreateMissingProfile}
                  onDisambiguate={onDisambiguate}
                />
              </div>
              {isLongBio && (
                <button
                  type="button"
                  onClick={() => setBioExpanded((prev) => !prev)}
                  className="mt-3 min-h-[44px] inline-flex items-center gap-1 text-sm font-medium text-[#1A73E8] hover:underline cursor-pointer"
                >
                  <span>{bioExpanded ? 'Show less' : 'Read more'}</span>
                  {bioExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
          )}

          {/* Family & Relationships (Structured Categories + Legacy Fallback) */}
          {(() => {
            const rel = profile.familyRelations;
            const structuredEntries = rel
              ? ([
                  { label: 'Parents', value: rel.parents?.trim() },
                  { label: 'Spouses / Partners', value: rel.spouses?.trim() },
                  { label: 'Children', value: rel.children?.trim() },
                  { label: 'Siblings', value: rel.siblings?.trim() },
                  { label: 'Other Relatives', value: rel.otherRelatives?.trim() },
                ].filter((entry) => Boolean(entry.value)) as Array<{
                  label: string;
                  value: string;
                }>)
              : [];

            const hasStructured = structuredEntries.length > 0;
            const hasLegacy = !rel && Boolean(profile.familyMembers?.trim());

            if (!hasStructured && !hasLegacy) return null;

            return (
              <div className="rounded-2xl bg-[#F1F3F4] p-5">
                <h2 className="text-base font-bold text-[#202124] mb-3">
                  Family &amp; Relationships
                </h2>

                {hasStructured ? (
                  <dl className="space-y-2.5">
                    {structuredEntries.map((entry) => (
                      <div
                        key={entry.label}
                        className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2 text-sm"
                      >
                        <dt className="font-semibold text-[#5F6368] shrink-0">
                          {entry.label}:
                        </dt>
                        <dd className="text-[#202124]">
                          <WikiText
                            text={entry.value}
                            profiles={allProfiles}
                            isAdmin={isAdmin}
                            onNavigateProfile={onNavigateProfile}
                            onCreateMissingProfile={onCreateMissingProfile}
                            onDisambiguate={onDisambiguate}
                          />
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <WikiText
                    text={profile.familyMembers}
                    profiles={allProfiles}
                    isAdmin={isAdmin}
                    onNavigateProfile={onNavigateProfile}
                    onCreateMissingProfile={onCreateMissingProfile}
                    onDisambiguate={onDisambiguate}
                  />
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB: IMAGES */}
      {activeTab === 'images' && (
        <div>
          {photos.length === 0 ? (
            <div className="rounded-2xl bg-[#F8F9FA] p-8 text-center">
              <p className="text-base font-medium text-[#202124]">
                No photos uploaded yet
              </p>
              <p className="text-sm text-[#5F6368] mt-1">
                {isAdmin
                  ? 'Tap Edit Profile to add up to 10 photos from your device.'
                  : 'An administrator has not added photos to this profile yet.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {photos.map((photo, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="aspect-square rounded-2xl overflow-hidden bg-[#F1F3F4] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A73E8]"
                >
                  <ResilientImage
                    src={photo}
                    alt={`${profile.name} image ${idx + 1}`}
                    fallbackLabel={profile.name}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: NEWS */}
      {activeTab === 'news' && (
        <div>
          {mentionedNews.length === 0 ? (
            <div className="rounded-2xl bg-[#F8F9FA] p-8 text-center">
              <p className="text-base font-medium text-[#202124]">
                No news mentions yet
              </p>
              <p className="text-sm text-[#5F6368] mt-1">
                News stories mentioning {profile.name} or [[{profile.name}]] will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {mentionedNews.map((article) => (
                <button
                  key={article.id}
                  type="button"
                  onClick={() => onOpenArticle(article)}
                  className="text-left group rounded-2xl bg-[#F8F9FA] overflow-hidden hover:bg-[#F1F3F4] transition-colors cursor-pointer"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#E8EAED]">
                    <ResilientImage
                      src={article.coverImage}
                      alt={article.title}
                      fallbackLabel={article.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-center gap-2 text-xs text-[#5F6368] mb-1.5">
                      <span>{article.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{getArticleDateInfo(article).label}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#202124] leading-snug group-hover:text-[#1A73E8] transition-colors">
                      {article.title}
                    </h3>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxIndex !== null && (
        <Lightbox
          images={photos}
          activeIndex={lightboxIndex}
          title={profile.name}
          onClose={() => setLightboxIndex(null)}
          onChangeIndex={setLightboxIndex}
        />
      )}
    </div>
  );
};

export const KnowledgePanel = memo(KnowledgePanelBase);
