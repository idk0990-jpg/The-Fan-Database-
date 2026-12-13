import { PersonProfile } from '../types';

export function generateProfileId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `profile-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getProfilesMatchingName(
  name: string,
  allProfiles: PersonProfile[]
): PersonProfile[] {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return [];
  return allProfiles.filter(
    (p) => p.name.trim().toLowerCase() === normalized
  );
}

export function hasDuplicateProfileName(
  name: string,
  allProfiles: PersonProfile[]
): boolean {
  return getProfilesMatchingName(name, allProfiles).length > 1;
}

export function hasDuplicateNameAndProfession(
  profile: PersonProfile,
  allProfiles: PersonProfile[]
): boolean {
  const normalizedName = profile.name.trim().toLowerCase();
  const normalizedProfession = profile.profession.trim().toLowerCase();
  if (!normalizedName) return false;

  return (
    allProfiles.filter(
      (p) =>
        p.name.trim().toLowerCase() === normalizedName &&
        p.profession.trim().toLowerCase() === normalizedProfession
    ).length > 1
  );
}

export function formatProfileSubtitle(
  profile: PersonProfile,
  allProfiles: PersonProfile[]
): string {
  const baseProfession = profile.profession.trim();
  if (!hasDuplicateNameAndProfession(profile, allProfiles)) {
    return baseProfession;
  }
  const birthSuffix = profile.birthDate?.year
    ? `(born ${profile.birthDate.year})`
    : '(born unknown)';
  return baseProfession ? `${baseProfession} ${birthSuffix}` : birthSuffix;
}
