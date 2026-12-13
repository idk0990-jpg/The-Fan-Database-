import {
  CheckSquare,
  Download,
  LogOut,
  Newspaper,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { DeletedItem, NewsArticle, PersonProfile } from '../types';
import {
  ImportedDatabaseData,
  parseExportedDataText,
} from '../utils/dataImport';
import { getArticleDateInfo } from '../utils/dates';
import { exportAllDatabaseData } from '../utils/db';
import { formatProfileSubtitle } from '../utils/profileUtils';
import { ResilientImage } from './ResilientImage';

function formatDeletedTimestamp(timestamp: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

interface AdminDashboardViewProps {
  profiles: PersonProfile[];
  news: NewsArticle[];
  categories: string[];
  deletedHistory: DeletedItem[];
  isPersisted: boolean;
  onCreateProfile: () => void;
  onEditProfile: (profile: PersonProfile) => void;
  onSelectProfile: (profile: PersonProfile) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onAddCategory: (name: string) => void;
  onDeleteCategory: (name: string) => void;
  onRestoreDeleted: (item: DeletedItem) => void;
  onImportData: (
    data: ImportedDatabaseData,
    onProgress?: (status: string) => void
  ) => Promise<void>;
  onNotify: (message: string) => void;
  onLogout: () => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  profiles,
  news,
  categories,
  deletedHistory,
  isPersisted,
  onCreateProfile,
  onEditProfile,
  onSelectProfile,
  onOpenArticle,
  onAddCategory,
  onDeleteCategory,
  onRestoreDeleted,
  onImportData,
  onNotify,
  onLogout,
}) => {
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [exportText, setExportText] = useState('');
  const [isPreparingExport, setIsPreparingExport] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const exportTextareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    setIsPreparingExport(true);

    exportAllDatabaseData()
      .then((exported) => {
        if (cancelled) return;
        const tsOutput = [
          `import { NewsArticle, PersonProfile } from '../types';`,
          ``,
          `export const SEED_PROFILES: PersonProfile[] = ${JSON.stringify(exported.profiles, null, 2)};`,
          ``,
          `export const SEED_NEWS: NewsArticle[] = ${JSON.stringify(exported.news, null, 2)};`,
          ``,
          `export const CUSTOM_CATEGORIES: string[] = ${JSON.stringify(exported.categories, null, 2)};`,
          ``,
          `export const EXPORTED_FAN_DATABASE = {`,
          `  profiles: SEED_PROFILES,`,
          `  news: SEED_NEWS,`,
          `  categories: CUSTOM_CATEGORIES,`,
          `};`,
        ].join('\n');
        setExportText(tsOutput);
        setIsPreparingExport(false);
      })
      .catch(() => {
        if (cancelled) return;
        setExportText('');
        setIsPreparingExport(false);
      });

    return () => {
      cancelled = true;
    };
  }, [profiles, news, categories]);

  const handleSelectAllExport = () => {
    const textarea = exportTextareaRef.current;
    if (!textarea || !exportText) return;
    textarea.focus();
    textarea.select();
    try {
      textarea.setSelectionRange(0, exportText.length);
    } catch {
      // Ignore selection range errors on unsupported browsers
    }
    onNotify('All text selected! Tap Copy or press Ctrl+C / Cmd+C.');
  };

  const handleDownloadData = () => {
    if (!exportText) return;
    try {
      const blob = new Blob([exportText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'data.txt';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify('Downloading data.txt...');
    } catch {
      onNotify('Could not download data.txt.');
    }
  };

  const handleUploadButtonClick = () => {
    setUploadError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploading(true);
    setUploadStatus('Reading data.txt...');
    setUploadError(null);

    try {
      const text = await file.text();
      setUploadStatus('Parsing profiles, news, and images...');
      const parsed = parseExportedDataText(text);
      await onImportData(parsed, (msg) => setUploadStatus(msg));
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not import data.txt. Please make sure the file is valid.';
      setUploadError(message);
      onNotify(message);
    } finally {
      setIsUploading(false);
      setUploadStatus(null);
    }
  };

  const handleCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryInput.trim();
    if (!trimmed) return;
    onAddCategory(trimmed);
    setNewCategoryInput('');
  };

  return (
    <div className="space-y-8 pb-8">
      <div className="rounded-3xl bg-[#F1F3F4] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1967D2]">
            <ShieldCheck className="w-4 h-4" />
            <span>Administrator Workspace</span>
          </div>
          <h1 className="text-2xl font-bold text-[#202124]">
            Manage Fan Database
          </h1>
          <p className="text-sm text-[#5F6368]">
            {profiles.length} {profiles.length === 1 ? 'profile' : 'profiles'} · {news.length} {news.length === 1 ? 'story' : 'stories'} · Global cloud sync {isPersisted ? 'active' : 'enabled'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCreateProfile}
            className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#1A73E8] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#1558D6] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Create Profile</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-4 py-2.5 rounded-full bg-white text-[#3C4043] text-sm font-medium inline-flex items-center gap-2 hover:bg-[#E8EAED] transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out</span>
          </button>
        </div>
      </div>

      {/* Category Manager (Admin Only) */}
      <section className="rounded-3xl bg-[#F8F9FA] p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[#202124]">
            News Category Manager
          </h2>
          <p className="text-xs sm:text-sm text-[#5F6368] mt-0.5">
            Add or delete news categories. Deleting a category removes it from future selection while preserving existing articles.
          </p>
        </div>

        <form onSubmit={handleCategorySubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={newCategoryInput}
            onChange={(e) => setNewCategoryInput(e.target.value)}
            placeholder="New category name (e.g. Interviews)"
            aria-label="New category name"
            className="flex-1 min-h-[44px] px-4 rounded-full bg-white border border-[#E8EAED] text-sm text-[#202124] focus:outline-none focus:border-[#1A73E8]"
          />
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-full bg-[#1A73E8] text-white text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#1558D6] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Category</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <div
              key={cat}
              className="inline-flex items-center gap-1.5 pl-4 pr-2 py-1.5 rounded-full bg-white border border-[#E8EAED] text-sm font-medium text-[#202124]"
            >
              <span>{cat}</span>
              {categories.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteCategory(cat)}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#FCE8E6] hover:text-[#C5221F] transition-colors cursor-pointer"
                  aria-label={`Delete category ${cat}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Recently Deleted (Trash) — Last 3 Deleted Profiles or News Items */}
      <section className="rounded-3xl bg-[#F8F9FA] p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[#202124]">
            Recently Deleted (Trash)
          </h2>
          <p className="text-xs sm:text-sm text-[#5F6368] mt-0.5">
            Keeps your 3 most recently deleted profiles and news stories so you can restore them anytime.
          </p>
        </div>

        {deletedHistory.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E8EAED] p-5 text-center text-sm text-[#5F6368]">
            Trash is empty. Deleted profiles and news stories will appear here.
          </div>
        ) : (
          <div className="space-y-2.5">
            {deletedHistory.map((item) => {
              const isProfile = item.type === 'profile';
              const title = isProfile ? item.data.name : item.data.title;
              const thumb = isProfile
                ? item.data.photos[0]
                : item.data.coverImage;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white border border-[#E8EAED] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {thumb ? (
                      <ResilientImage
                        src={thumb}
                        alt={title}
                        className="w-12 h-12 rounded-xl object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[#F1F3F4] text-[#5F6368] flex items-center justify-center shrink-0">
                        {isProfile ? (
                          <User className="w-5 h-5" />
                        ) : (
                          <Newspaper className="w-5 h-5" />
                        )}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${
                            isProfile
                              ? 'bg-[#E8F0FE] text-[#1967D2]'
                              : 'bg-[#FEF7E0] text-[#B06000]'
                          }`}
                        >
                          {isProfile ? 'Profile' : 'News'}
                        </span>
                        <span className="text-[11px] text-[#5F6368] truncate tabular-nums">
                          Deleted {formatDeletedTimestamp(item.deletedAt)}
                        </span>
                      </div>
                      <div className="font-bold text-sm text-[#202124] truncate">
                        {title}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRestoreDeleted(item)}
                    className="min-h-[42px] px-4 rounded-full bg-[#E8F0FE] text-[#1967D2] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#D2E3FC] transition-colors shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Export & Upload Data */}
      <section className="rounded-3xl bg-[#F8F9FA] p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#202124]">
              Export All Saved Data
            </h2>
            <p className="text-xs sm:text-sm text-[#5F6368] mt-0.5">
              Download your saved profiles, news articles, categories, and images as data.txt, or upload a saved data.txt file to restore everything permanently.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSelectAllExport}
              disabled={isPreparingExport || !exportText || isUploading}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#1A73E8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#1558D6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <CheckSquare className="w-4 h-4" />
              <span>Select All</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadData}
              disabled={isPreparingExport || !exportText || isUploading}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-white border border-[#DADCE0] text-[#1967D2] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#E8F0FE] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>Download Data</span>
            </button>

            <button
              type="button"
              onClick={handleUploadButtonClick}
              disabled={isUploading}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#E8F0FE] text-[#1967D2] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#D2E3FC] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              <span>{isUploading ? 'Uploading...' : 'Upload Data'}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,text/plain,.json,.ts"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload data.txt file"
            />
          </div>
        </div>

        {uploadStatus && (
          <div
            role="status"
            className="rounded-2xl bg-[#E8F0FE] text-[#1967D2] px-4 py-3 text-xs sm:text-sm font-medium"
          >
            {uploadStatus}
          </div>
        )}

        {uploadError && (
          <div
            role="alert"
            className="rounded-2xl bg-[#FCE8E6] text-[#C5221F] px-4 py-3 text-xs sm:text-sm font-medium"
          >
            {uploadError}
          </div>
        )}

        <textarea
          ref={exportTextareaRef}
          readOnly
          value={isPreparingExport ? 'Loading saved data from IndexedDB...' : exportText}
          aria-label="Exported TypeScript data"
          rows={12}
          className="w-full h-72 p-4 rounded-2xl bg-white border border-[#E8EAED] font-mono text-xs leading-relaxed text-[#202124] focus:outline-none focus:border-[#1A73E8] resize-y"
        />
      </section>

      {/* Profiles List */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#202124]">
          All Person Profiles ({profiles.length})
        </h2>

        {profiles.length === 0 ? (
          <div className="rounded-2xl bg-[#F8F9FA] p-6 text-center text-sm text-[#5F6368]">
            No profiles created yet. Tap Create Profile to add your first entry.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {profiles.map((profile) => (
              <div
                key={profile.id}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#F8F9FA]"
              >
                <button
                  type="button"
                  onClick={() => onSelectProfile(profile)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  {profile.photos[0] ? (
                    <ResilientImage
                      src={profile.photos[0]}
                      alt={profile.name}
                      className="w-12 h-12 rounded-xl object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#E8EAED] text-[#5F6368] flex items-center justify-center shrink-0">
                      <User className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-[#202124] truncate">
                      {profile.name}
                    </div>
                    <div className="text-xs text-[#5F6368] truncate">
                      {formatProfileSubtitle(profile, profiles)} · {profile.status === 'alive' ? 'Alive' : 'Deceased'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onEditProfile(profile)}
                  className="min-h-[44px] px-3.5 rounded-full bg-[#E8F0FE] text-[#1967D2] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#D2E3FC] transition-colors shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Published News List */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#202124]">
          Published News Archive ({news.length})
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {news.map((article) => {
            const { label: dateLabel } = getArticleDateInfo(article);
            return (
              <button
                key={article.id}
                type="button"
                onClick={() => onOpenArticle(article)}
                className="flex items-center gap-3 p-3 rounded-2xl bg-[#F8F9FA] hover:bg-[#F1F3F4] transition-colors text-left cursor-pointer"
              >
                <ResilientImage
                  src={article.coverImage}
                  alt={article.title}
                  className="w-16 h-12 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-[#5F6368]">
                    {article.category} · {dateLabel}
                  </div>
                  <div className="text-sm font-semibold text-[#202124] truncate">
                    {article.title}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
