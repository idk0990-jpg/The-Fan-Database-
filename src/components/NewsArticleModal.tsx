import { ArrowLeft, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import { NewsArticle, PersonProfile } from '../types';
import { getArticleDateInfo } from '../utils/dates';
import { Lightbox } from './Lightbox';
import { ResilientImage } from './ResilientImage';
import { WikiText } from './WikiText';

interface NewsArticleModalProps {
  article: NewsArticle;
  profiles: PersonProfile[];
  isAdmin: boolean;
  onClose: () => void;
  onNavigateProfile: (profile: PersonProfile) => void;
  onCreateMissingProfile: (name: string) => void;
  onDisambiguate?: (displayName: string, matches: PersonProfile[]) => void;
  onDeleteArticle: (article: NewsArticle) => void;
}

export const NewsArticleModal: React.FC<NewsArticleModalProps> = ({
  article,
  profiles,
  isAdmin,
  onClose,
  onNavigateProfile,
  onCreateMissingProfile,
  onDisambiguate,
  onDeleteArticle,
}) => {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const allImages = [article.coverImage, ...(article.extraImages || [])].filter(
    Boolean
  );
  const { label: publishedDateLabel } = getArticleDateInfo(article);

  React.useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && lightboxIndex === null) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, onClose]);

  return (
    <div
      className="fixed inset-0 z-40 bg-white overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={article.title}
    >
      <div className="sticky top-0 z-10 bg-white border-b border-[#E8EAED] px-4 h-14 flex items-center justify-between max-w-4xl mx-auto">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-2 -ml-2 rounded-full inline-flex items-center gap-1.5 text-sm font-medium text-[#3C4043] hover:bg-[#F1F3F4] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Feed</span>
        </button>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onDeleteArticle(article)}
              className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[#C5221F] hover:bg-[#FCE8E6] transition-colors cursor-pointer"
              aria-label="Delete article"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4] transition-colors cursor-pointer"
            aria-label="Close article"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-6 pb-20">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#5F6368] mb-3">
          <span className="font-medium text-[#1967D2]">{article.category}</span>
          <span aria-hidden="true">·</span>
          <span>{publishedDateLabel}</span>
          {article.authorName && (
            <>
              <span aria-hidden="true">·</span>
              <span>By {article.authorName}</span>
            </>
          )}
        </div>

        <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#202124] leading-tight mb-5 [text-wrap:balance]">
          {article.title}
        </h1>

        <figure className="mb-6">
          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            className="w-full aspect-[16/10] rounded-2xl overflow-hidden bg-[#F1F3F4] block cursor-pointer"
          >
            <ResilientImage
              src={article.coverImage}
              alt={article.coverImageCaption || article.title}
              fallbackLabel={article.title}
              className="w-full h-full object-cover"
            />
          </button>
          {article.coverImageCaption?.trim() && (
            <figcaption className="mt-2 text-xs sm:text-sm text-[#5F6368] leading-snug">
              {article.coverImageCaption}
            </figcaption>
          )}
        </figure>

        {article.body.trim() && (
          <div className="text-base sm:text-[17px] leading-relaxed text-[#3C4043] space-y-4">
            <WikiText
              text={article.body}
              profiles={profiles}
              isAdmin={isAdmin}
              onNavigateProfile={(p) => {
                onClose();
                onNavigateProfile(p);
              }}
              onCreateMissingProfile={(name) => {
                onClose();
                onCreateMissingProfile(name);
              }}
              onDisambiguate={onDisambiguate}
            />
          </div>
        )}

        {article.extraImages && article.extraImages.length > 0 && (
          <div className="mt-8 pt-6 border-t border-[#E8EAED]">
            <h2 className="text-base font-bold text-[#202124] mb-3">
              More Photos
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {article.extraImages.map((img, idx) => {
                const caption = article.extraImageCaptions?.[idx]?.trim();
                return (
                  <figure key={idx}>
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(idx + 1)}
                      className="w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#F1F3F4] block cursor-pointer"
                    >
                      <ResilientImage
                        src={img}
                        alt={caption || `${article.title} photo ${idx + 2}`}
                        className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                      />
                    </button>
                    {caption && (
                      <figcaption className="mt-1.5 text-xs sm:text-sm text-[#5F6368] leading-snug">
                        {caption}
                      </figcaption>
                    )}
                  </figure>
                );
              })}
            </div>
          </div>
        )}
      </article>

      {lightboxIndex !== null && (
        <Lightbox
          images={allImages}
          activeIndex={lightboxIndex}
          title={article.title}
          onClose={() => setLightboxIndex(null)}
          onChangeIndex={setLightboxIndex}
        />
      )}
    </div>
  );
};
