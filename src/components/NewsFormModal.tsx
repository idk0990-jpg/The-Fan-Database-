import { Plus, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { NewsArticle, NewsCategory, PersonProfile } from '../types';
import { captureCurrentPublicationDate } from '../utils/dates';
import {
  formatProfileSubtitle,
  hasDuplicateProfileName,
} from '../utils/profileUtils';
import { PhotoUploader } from './PhotoUploader';
import { WikiLinkField } from './WikiLinkField';

const NEWS_DRAFT_STORAGE_KEY = 'tfd_news_draft_v1';

interface NewsFormDraft {
  title: string;
  category: NewsCategory;
  coverImages: string[];
  coverCaptions: string[];
  extraImages: string[];
  extraCaptions: string[];
  body: string;
  authorName: string;
}

function readNewsDraft(): NewsFormDraft | null {
  try {
    const raw = sessionStorage.getItem(NEWS_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as NewsFormDraft;
  } catch {
    return null;
  }
}

function writeNewsDraft(draft: NewsFormDraft): void {
  try {
    sessionStorage.setItem(NEWS_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    try {
      const textOnly: NewsFormDraft = {
        ...draft,
        coverImages: [],
        extraImages: [],
      };
      sessionStorage.setItem(NEWS_DRAFT_STORAGE_KEY, JSON.stringify(textOnly));
    } catch {
      // Ignore storage error
    }
  }
}

export function clearNewsDraft(): void {
  try {
    sessionStorage.removeItem(NEWS_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage error
  }
}

interface NewsFormModalProps {
  profiles: PersonProfile[];
  categories: string[];
  isAdmin: boolean;
  onAddCategory: (name: string) => void;
  onDeleteCategory: (name: string) => void;
  onClose: () => void;
  onPublish: (article: NewsArticle) => void;
}

export const NewsFormModal: React.FC<NewsFormModalProps> = ({
  profiles,
  categories,
  isAdmin,
  onAddCategory,
  onDeleteCategory,
  onClose,
  onPublish,
}) => {
  const savedDraft = useMemo(() => readNewsDraft(), []);

  const [title, setTitle] = useState(savedDraft?.title ?? '');
  const [category, setCategory] = useState<NewsCategory>(
    savedDraft?.category ?? categories[0] ?? 'General'
  );
  const [coverImages, setCoverImages] = useState<string[]>(
    savedDraft?.coverImages ?? []
  );
  const [coverCaptions, setCoverCaptions] = useState<string[]>(
    savedDraft?.coverCaptions ?? []
  );
  const [extraImages, setExtraImages] = useState<string[]>(
    savedDraft?.extraImages ?? []
  );
  const [extraCaptions, setExtraCaptions] = useState<string[]>(
    savedDraft?.extraCaptions ?? []
  );
  const [body, setBody] = useState(savedDraft?.body ?? '');
  const [authorName, setAuthorName] = useState(savedDraft?.authorName ?? '');
  const [error, setError] = useState<string | null>(null);

  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  useEffect(() => {
    if (categories.length > 0 && !categories.includes(category)) {
      setCategory(categories[0]);
    }
  }, [categories, category]);

  useEffect(() => {
    writeNewsDraft({
      title,
      category,
      coverImages,
      coverCaptions,
      extraImages,
      extraCaptions,
      body,
      authorName,
    });
  }, [
    title,
    category,
    coverImages,
    coverCaptions,
    extraImages,
    extraCaptions,
    body,
    authorName,
  ]);

  const insertProfileMention = (profile: PersonProfile) => {
    const isDuplicate = hasDuplicateProfileName(profile.name, profiles);
    const mention = isDuplicate
      ? `[[${profile.name}|${profile.id}]]`
      : `[[${profile.name}]]`;
    setBody((prev) => (prev ? `${prev} ${mention}` : mention));
  };

  const handleAddCustomCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    onAddCategory(trimmed);
    setCategory(trimmed);
    setNewCategoryName('');
    setShowNewCatInput(false);
  };

  const handleCancel = () => {
    clearNewsDraft();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setError('Headline is required.');
      return;
    }
    if (coverImages.length === 0) {
      setError('Please upload a cover image from your device.');
      return;
    }

    const { iso, label, timestamp } = captureCurrentPublicationDate();
    const trimmedCoverCaption = coverCaptions[0]?.trim() || undefined;
    const normalizedExtraCaptions = extraImages.map(
      (_, idx) => extraCaptions[idx]?.trim() || ''
    );

    const newArticle: NewsArticle = {
      id: `news-${timestamp}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      coverImage: coverImages[0],
      coverImageCaption: trimmedCoverCaption,
      extraImages,
      extraImageCaptions: normalizedExtraCaptions,
      category: category || categories[0] || 'General',
      body: body.trim(),
      authorName: authorName.trim() || undefined,
      createdAt: timestamp,
      publishedDateISO: iso,
      publishedDateLabel: label,
    };

    clearNewsDraft();
    onPublish(newArticle);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Publish News Story"
    >
      <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[#E8EAED] flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-[#202124]">
            Publish News Story
          </h2>
          <button
            type="button"
            onClick={handleCancel}
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
            aria-label="Close form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              (e.target as HTMLElement).tagName === 'INPUT'
            ) {
              e.preventDefault();
            }
          }}
          className="flex-1 overflow-y-auto p-5 space-y-5"
        >
          {error && (
            <div className="p-3 rounded-xl bg-[#FCE8E6] text-[#C5221F] text-sm font-medium">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="news-title" className="text-sm font-semibold text-[#202124]">
              Headline <span className="text-[#C5221F]">*</span>
            </label>
            <input
              id="news-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Write a compelling headline..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8F9FA] border border-[#E8EAED] text-[15px] text-[#202124] focus:outline-none focus:border-[#1A73E8]"
            />
          </div>

          <PhotoUploader
            label="Cover Image"
            helperText="Displayed on the Discover feed and at the top of the article."
            images={coverImages}
            onChange={setCoverImages}
            captions={coverCaptions}
            onChangeCaptions={setCoverCaptions}
            captionPlaceholder="Cover image caption (optional)"
            maxImages={1}
            required
          />

          <div className="space-y-2.5">
            <span className="text-sm font-semibold text-[#202124] block">
              Category
            </span>
            <div className="flex flex-wrap gap-2 items-center">
              {categories.map((cat) => {
                const active = category === cat;
                return (
                  <div
                    key={cat}
                    className={`inline-flex items-center rounded-full transition-colors ${
                      active
                        ? 'bg-[#E8F0FE] text-[#1967D2]'
                        : 'bg-[#F1F3F4] text-[#3C4043]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setCategory(cat)}
                      className="min-h-[40px] px-3.5 py-1.5 text-sm font-medium cursor-pointer"
                    >
                      {cat}
                    </button>
                    {isAdmin && categories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat)}
                        className="min-h-[40px] pr-2.5 pl-0.5 text-xs opacity-70 hover:opacity-100 hover:text-[#C5221F] cursor-pointer"
                        aria-label={`Delete category ${cat}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}

              {isAdmin && !showNewCatInput && (
                <button
                  type="button"
                  onClick={() => setShowNewCatInput(true)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-dashed border-[#1A73E8] text-[#1967D2] text-sm font-medium inline-flex items-center gap-1 hover:bg-[#E8F0FE] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Category</span>
                </button>
              )}
            </div>

            {isAdmin && showNewCatInput && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomCategory();
                    }
                  }}
                  placeholder="Custom category name..."
                  className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#F8F9FA] border border-[#E8EAED] text-sm text-[#202124] focus:outline-none focus:border-[#1A73E8]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomCategory}
                  className="min-h-[42px] px-4 rounded-full bg-[#1A73E8] text-white text-xs font-semibold hover:bg-[#1558D6] cursor-pointer"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewCatInput(false);
                    setNewCategoryName('');
                  }}
                  className="min-h-[42px] px-3 rounded-full bg-[#F1F3F4] text-[#5F6368] text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="news-body" className="text-sm font-semibold text-[#202124]">
              Article Body
            </label>
            <WikiLinkField
              id="news-body"
              multiline
              rows={5}
              value={body}
              onChange={setBody}
              allProfiles={profiles}
              placeholder="Write the full story. Mention profiles like [[Clara Beaumont]] so this article also appears in their News tab."
              className="w-full p-3.5 rounded-2xl bg-[#F8F9FA] border border-[#E8EAED] text-sm text-[#202124] focus:outline-none focus:border-[#1A73E8]"
            />

            {profiles.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#5F6368] block">
                  Tap to mention a profile in this story:
                </span>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {profiles.map((p) => {
                    const isDup = hasDuplicateProfileName(p.name, profiles);
                    const subtitle = isDup
                      ? formatProfileSubtitle(p, profiles)
                      : '';
                    const labelSuffix = subtitle ? ` (${subtitle})` : '';
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => insertProfileMention(p)}
                        className="min-h-[34px] px-3 py-1 rounded-full bg-[#F1F3F4] hover:bg-[#E8F0FE] text-xs font-medium text-[#1967D2] transition-colors cursor-pointer"
                      >
                        + {p.name}
                        {labelSuffix}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <PhotoUploader
            label="Extra Article Photos (optional)"
            helperText="Add up to 6 additional gallery images inside the article."
            images={extraImages}
            onChange={setExtraImages}
            captions={extraCaptions}
            onChangeCaptions={setExtraCaptions}
            maxImages={6}
          />

          <div className="space-y-1.5">
            <label htmlFor="news-author" className="text-sm font-semibold text-[#202124]">
              Author Name (optional)
            </label>
            <input
              id="news-author"
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="e.g. Community Contributor"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8F9FA] border border-[#E8EAED] text-sm text-[#202124] focus:outline-none focus:border-[#1A73E8]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleCancel}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#F1F3F4] text-[#3C4043] text-sm font-medium hover:bg-[#E8EAED] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#1A73E8] text-white text-sm font-semibold hover:bg-[#1558D6] transition-colors cursor-pointer"
            >
              Publish Story
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
