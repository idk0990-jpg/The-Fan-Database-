import { X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FlexibleDate,
  LifeStatus,
  PersonProfile,
  ProfilePhotoShape,
} from '../types';
import {
  DEFAULT_PHOTO_SHAPE,
  PHOTO_SHAPE_OPTIONS,
} from '../utils/photoShapes';
import { generateProfileId } from '../utils/profileUtils';
import { FlexibleDateInput } from './FlexibleDateInput';
import { PhotoUploader } from './PhotoUploader';
import { WikiLinkField } from './WikiLinkField';
import { WikiText } from './WikiText';

const PROFILE_DRAFT_STORAGE_KEY = 'tfd_profile_draft_v1';

interface ProfileFormDraft {
  targetKey: string;
  prefilledName: string;
  name: string;
  profession: string;
  photos: string[];
  photoShape: ProfilePhotoShape;
  photoShapes: ProfilePhotoShape[];
  status: LifeStatus;
  birthDate?: FlexibleDate;
  birthPlace: string;
  deathDate?: FlexibleDate;
  deathPlace: string;
  overview: string;
  parents: string;
  spouses: string;
  children: string;
  siblings: string;
  otherRelatives: string;
}

function readProfileDraft(
  targetKey: string,
  prefilledName: string
): ProfileFormDraft | null {
  try {
    const raw = sessionStorage.getItem(PROFILE_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProfileFormDraft;
    if (parsed.targetKey !== targetKey) return null;
    if (
      targetKey === 'new' &&
      (parsed.prefilledName ?? '') !== prefilledName
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeProfileDraft(draft: ProfileFormDraft): void {
  try {
    sessionStorage.setItem(PROFILE_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Fallback if images exceed sessionStorage quota: keep all text/date progress
    try {
      const textOnlyDraft: ProfileFormDraft = {
        ...draft,
        photos: [],
        photoShapes: [],
      };
      sessionStorage.setItem(
        PROFILE_DRAFT_STORAGE_KEY,
        JSON.stringify(textOnlyDraft)
      );
    } catch {
      // Ignore storage failure
    }
  }
}

export function clearProfileDraft(): void {
  try {
    sessionStorage.removeItem(PROFILE_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage error
  }
}

interface ProfileFormModalProps {
  initialProfile?: PersonProfile;
  prefilledName?: string;
  allProfiles: PersonProfile[];
  onClose: () => void;
  onSave: (profile: PersonProfile) => void;
}

export const ProfileFormModal: React.FC<ProfileFormModalProps> = ({
  initialProfile,
  prefilledName = '',
  allProfiles,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(initialProfile);
  const targetKey = initialProfile?.id ?? 'new';

  const savedDraft = useMemo(
    () => readProfileDraft(targetKey, prefilledName),
    // Only read once on mount for the initial target
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [name, setName] = useState(
    savedDraft?.name ?? initialProfile?.name ?? prefilledName
  );
  const [profession, setProfession] = useState(
    savedDraft?.profession ?? initialProfile?.profession ?? ''
  );
  const [photos, setPhotos] = useState<string[]>(
    savedDraft?.photos ?? initialProfile?.photos ?? []
  );
  const [photoShape, setPhotoShape] = useState<ProfilePhotoShape>(
    savedDraft?.photoShape ?? initialProfile?.photoShape ?? DEFAULT_PHOTO_SHAPE
  );
  const [photoShapes, setPhotoShapes] = useState<ProfilePhotoShape[]>(() => {
    if (savedDraft?.photoShapes) return savedDraft.photoShapes;
    const initialPhotos = initialProfile?.photos ?? [];
    const fallback = initialProfile?.photoShape ?? DEFAULT_PHOTO_SHAPE;
    return initialPhotos.map(
      (_, idx) => initialProfile?.photoShapes?.[idx] ?? fallback
    );
  });
  const [status, setStatus] = useState<LifeStatus>(
    savedDraft?.status ?? initialProfile?.status ?? 'alive'
  );
  const [birthDate, setBirthDate] = useState<FlexibleDate | undefined>(
    savedDraft ? savedDraft.birthDate : initialProfile?.birthDate
  );
  const [birthPlace, setBirthPlace] = useState(
    savedDraft?.birthPlace ?? initialProfile?.birthPlace ?? ''
  );
  const [deathDate, setDeathDate] = useState<FlexibleDate | undefined>(
    savedDraft ? savedDraft.deathDate : initialProfile?.deathDate
  );
  const [deathPlace, setDeathPlace] = useState(
    savedDraft?.deathPlace ?? initialProfile?.deathPlace ?? ''
  );
  const [overview, setOverview] = useState(
    savedDraft?.overview ?? initialProfile?.overview ?? ''
  );
  const [parents, setParents] = useState(
    savedDraft?.parents ?? initialProfile?.familyRelations?.parents ?? ''
  );
  const [spouses, setSpouses] = useState(
    savedDraft?.spouses ?? initialProfile?.familyRelations?.spouses ?? ''
  );
  const [children, setChildren] = useState(
    savedDraft?.children ?? initialProfile?.familyRelations?.children ?? ''
  );
  const [siblings, setSiblings] = useState(
    savedDraft?.siblings ?? initialProfile?.familyRelations?.siblings ?? ''
  );
  const [otherRelatives, setOtherRelatives] = useState(
    savedDraft?.otherRelatives ??
      initialProfile?.familyRelations?.otherRelatives ??
      (!initialProfile?.familyRelations && initialProfile?.familyMembers
        ? initialProfile.familyMembers
        : '')
  );
  const [error, setError] = useState<string | null>(null);

  // Persist active draft to sessionStorage so mobile app switching never loses form progress
  useEffect(() => {
    writeProfileDraft({
      targetKey,
      prefilledName,
      name,
      profession,
      photos,
      photoShape,
      photoShapes,
      status,
      birthDate,
      birthPlace,
      deathDate,
      deathPlace,
      overview,
      parents,
      spouses,
      children,
      siblings,
      otherRelatives,
    });
  }, [
    targetKey,
    prefilledName,
    name,
    profession,
    photos,
    photoShape,
    photoShapes,
    status,
    birthDate,
    birthPlace,
    deathDate,
    deathPlace,
    overview,
    parents,
    spouses,
    children,
    siblings,
    otherRelatives,
  ]);

  const handleCancel = () => {
    clearProfileDraft();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }
    if (!profession.trim()) {
      setError('Profession is required.');
      return;
    }

    const familyRelations = {
      parents: parents.trim() || undefined,
      spouses: spouses.trim() || undefined,
      children: children.trim() || undefined,
      siblings: siblings.trim() || undefined,
      otherRelatives: otherRelatives.trim() || undefined,
    };

    const combinedFamilyLines = [
      familyRelations.parents ? `Parents: ${familyRelations.parents}` : '',
      familyRelations.spouses
        ? `Spouses / Partners: ${familyRelations.spouses}`
        : '',
      familyRelations.children ? `Children: ${familyRelations.children}` : '',
      familyRelations.siblings ? `Siblings: ${familyRelations.siblings}` : '',
      familyRelations.otherRelatives
        ? `Other Relatives: ${familyRelations.otherRelatives}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const normalizedPhotos = photos.slice(0, 10);
    const normalizedShapes = normalizedPhotos.map(
      (_, idx) => photoShapes[idx] ?? photoShape
    );

    const now = Date.now();
    const profile: PersonProfile = {
      id: initialProfile?.id ?? generateProfileId(),
      name: name.trim(),
      profession: profession.trim(),
      photos: normalizedPhotos,
      photoShape,
      photoShapes: normalizedShapes,
      status,
      birthDate,
      birthPlace: birthPlace.trim() || undefined,
      deathDate: status === 'deceased' ? deathDate : undefined,
      deathPlace:
        status === 'deceased' ? deathPlace.trim() || undefined : undefined,
      overview: overview.trim(),
      familyMembers: combinedFamilyLines,
      familyRelations,
      createdAt: initialProfile?.createdAt ?? now,
      updatedAt: now,
    };

    clearProfileDraft();
    onSave(profile);
  };

  const previewItems = [
    { label: 'Parents', value: parents.trim() },
    { label: 'Spouses / Partners', value: spouses.trim() },
    { label: 'Children', value: children.trim() },
    { label: 'Siblings', value: siblings.trim() },
    { label: 'Other Relatives', value: otherRelatives.trim() },
  ].filter((item) => Boolean(item.value));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit Profile' : 'Create Profile'}
    >
      <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E8EAED] flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-[#202124]">
            {isEditing ? `Edit ${initialProfile?.name}` : 'Create New Profile'}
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

        {/* Scrollable Form Body */}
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
            <label htmlFor="profile-name" className="text-sm font-semibold text-[#202124]">
              Name <span className="text-[#C5221F]">*</span>
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Julian Vance"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8F9FA] border border-[#E8EAED] text-[15px] text-[#202124] focus:outline-none focus:border-[#1A73E8]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-profession" className="text-sm font-semibold text-[#202124]">
              Profession <span className="text-[#C5221F]">*</span>
            </label>
            <input
              id="profile-profession"
              type="text"
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
              placeholder="e.g. Actor and writer"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8F9FA] border border-[#E8EAED] text-[15px] text-[#202124] focus:outline-none focus:border-[#1A73E8]"
            />
          </div>

          {/* Global Photo Shape + Apply to All Photos */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#202124]">
                Default Photo Shape
              </span>
              {photos.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPhotoShapes(photos.map(() => photoShape))}
                  className="min-h-[34px] px-3.5 py-1 rounded-full bg-[#E8F0FE] text-[#1967D2] text-xs font-semibold hover:bg-[#D2E3FC] transition-colors cursor-pointer"
                >
                  Apply to All Photos
                </button>
              )}
            </div>
            <div
              className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1"
              role="radiogroup"
              aria-label="Global profile photo shape"
            >
              {PHOTO_SHAPE_OPTIONS.map((opt) => {
                const selected = photoShape === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPhotoShape(opt.id)}
                    className={`min-w-[84px] shrink-0 px-2.5 py-2.5 rounded-2xl border flex flex-col items-center justify-between gap-2 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#E8F0FE] border-[#1A73E8] text-[#1967D2]'
                        : 'bg-[#F8F9FA] border-[#E8EAED] text-[#5F6368] hover:bg-[#F1F3F4]'
                    }`}
                  >
                    <div className="h-10 flex items-center justify-center">
                      <span
                        aria-hidden="true"
                        className={`block rounded-[4px] border-2 ${opt.iconWidthClass} ${opt.iconHeightClass} ${
                          opt.isDashed ? 'border-dashed' : 'border-solid'
                        } ${
                          selected
                            ? 'border-[#1967D2] bg-white/70'
                            : 'border-[#5F6368]/70 bg-white'
                        }`}
                      />
                    </div>
                    <span className="text-xs font-medium whitespace-nowrap">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <PhotoUploader
            label="Profile Photos"
            helperText="Select 0 to 10 photos directly from your gallery or camera. Set a shape per photo or apply the default above."
            images={photos}
            onChange={setPhotos}
            photoShapes={photoShapes}
            onChangePhotoShapes={setPhotoShapes}
            defaultShape={photoShape}
            maxImages={10}
          />

          {/* Status Toggle */}
          <div className="space-y-1.5">
            <span className="text-sm font-semibold text-[#202124] block">
              Status
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F1F3F4]">
              {(['alive', 'deceased'] as LifeStatus[]).map((option) => {
                const active = status === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setStatus(option)}
                    className={`min-h-[44px] rounded-xl text-sm font-semibold capitalize transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#1967D2] shadow-xs'
                        : 'text-[#5F6368] hover:text-[#202124]'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Born (Date & Place) — Green Color-Coded Card */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-4">
            <FlexibleDateInput
              label="Born — Birth Date"
              value={birthDate}
              onChange={setBirthDate}
              accentTheme="emerald"
            />
            <div className="space-y-1.5">
              <label htmlFor="birth-place" className="text-sm font-bold text-emerald-800">
                Birth Place (optional)
              </label>
              <input
                id="birth-place"
                type="text"
                value={birthPlace}
                onChange={(e) => setBirthPlace(e.target.value)}
                placeholder="e.g. Chicago, Illinois"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-emerald-200 text-sm text-[#202124] focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Died (Date & Place) — Red Color-Coded Card (only if Deceased) */}
          {status === 'deceased' && (
            <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-4">
              <FlexibleDateInput
                label="Died — Death Date"
                value={deathDate}
                onChange={setDeathDate}
                accentTheme="rose"
              />
              <div className="space-y-1.5">
                <label htmlFor="death-place" className="text-sm font-bold text-rose-800">
                  Death Place (optional)
                </label>
                <input
                  id="death-place"
                  type="text"
                  value={deathPlace}
                  onChange={(e) => setDeathPlace(e.target.value)}
                  placeholder="e.g. Santa Monica, California"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-rose-200 text-sm text-[#202124] focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>
          )}

          {/* Overview / Bio with Smart Wiki-Link Picker */}
          <div className="space-y-1.5">
            <label htmlFor="profile-overview" className="text-sm font-semibold text-[#202124]">
              Overview &amp; Biography
            </label>
            <WikiLinkField
              id="profile-overview"
              multiline
              rows={4}
              value={overview}
              onChange={setOverview}
              allProfiles={allProfiles}
              placeholder="Write a biography. You can also reference other profiles using [[Name]]."
              className="w-full p-3.5 rounded-2xl bg-[#F8F9FA] border border-[#E8EAED] text-sm text-[#202124] focus:outline-none focus:border-[#1A73E8]"
            />
          </div>

          {/* Structured Family & Relationships Fields with Smart Wiki-Link Picker & Live Preview */}
          <div className="p-4 rounded-2xl bg-[#F8F9FA] space-y-3.5">
            <div>
              <h3 className="text-sm font-semibold text-[#202124]">
                Family &amp; Relationships (optional)
              </h3>
              <p className="text-xs text-[#5F6368] mt-0.5">
                Use [[Name]] syntax to link profiles. Empty fields stay hidden.
              </p>
            </div>

            <div className="space-y-1">
              <label htmlFor="family-parents" className="text-xs font-semibold text-[#3C4043]">
                Parents:
              </label>
              <WikiLinkField
                id="family-parents"
                value={parents}
                onChange={setParents}
                allProfiles={allProfiles}
                placeholder="e.g. [[Arthur Vance]], [[Clara Beaumont]]"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E8EAED] text-sm text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="family-spouses" className="text-xs font-semibold text-[#3C4043]">
                Spouses / Partners:
              </label>
              <WikiLinkField
                id="family-spouses"
                value={spouses}
                onChange={setSpouses}
                allProfiles={allProfiles}
                placeholder="e.g. [[Clara Beaumont]] (m. 1964–2008)"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E8EAED] text-sm text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="family-children" className="text-xs font-semibold text-[#3C4043]">
                Children:
              </label>
              <WikiLinkField
                id="family-children"
                value={children}
                onChange={setChildren}
                allProfiles={allProfiles}
                placeholder="e.g. [[Julian Vance]]"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E8EAED] text-sm text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="family-siblings" className="text-xs font-semibold text-[#3C4043]">
                Siblings:
              </label>
              <WikiLinkField
                id="family-siblings"
                value={siblings}
                onChange={setSiblings}
                allProfiles={allProfiles}
                placeholder="e.g. [[Thomas Vance]]"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E8EAED] text-sm text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="family-other" className="text-xs font-semibold text-[#3C4043]">
                Other Relatives:
              </label>
              <WikiLinkField
                id="family-other"
                value={otherRelatives}
                onChange={setOtherRelatives}
                allProfiles={allProfiles}
                placeholder="e.g. Granddaughter: [[Elena Vance]]"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E8EAED] text-sm text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              />
            </div>

            {previewItems.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-[#F1F3F4] space-y-2 mt-2">
                <div className="text-xs font-medium text-[#5F6368]">
                  Live Link Preview (Blue = exists, Red = needs profile)
                </div>
                <div className="space-y-1.5 text-sm">
                  {previewItems.map((item) => (
                    <div key={item.label} className="flex flex-wrap items-baseline gap-1.5">
                      <span className="font-semibold text-[#5F6368]">
                        {item.label}:
                      </span>
                      <WikiText
                        text={item.value}
                        profiles={allProfiles}
                        isAdmin={true}
                        onNavigateProfile={() => {}}
                        onCreateMissingProfile={() => {}}
                        onDisambiguate={() => {}}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Submit Footer */}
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
              {isEditing ? 'Save Changes' : 'Create Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
