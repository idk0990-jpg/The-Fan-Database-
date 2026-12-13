import { NewsArticle, PersonProfile } from '../types';

export interface WikiSegment {
  type: 'text' | 'wikilink';
  content: string;
  targetId?: string;
}

export interface UnlinkedDuplicateToken {
  rawMatch: string;
  displayName: string;
  start: number;
  end: number;
  matches: PersonProfile[];
}

const WIKI_LINK_REGEX = /\[\[([^\]]+)\]\]/g;

export function parseWikiToken(rawInner: string): {
  displayName: string;
  targetId?: string;
} {
  const pipeIndex = rawInner.lastIndexOf('|');
  if (pipeIndex !== -1) {
    const displayName = rawInner.slice(0, pipeIndex).trim();
    const targetId = rawInner.slice(pipeIndex + 1).trim() || undefined;
    return { displayName, targetId };
  }
  return { displayName: rawInner.trim() };
}

export function parseWikiLinks(input: string): WikiSegment[] {
  if (!input) return [];
  const segments: WikiSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(WIKI_LINK_REGEX)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      segments.push({
        type: 'text',
        content: input.slice(lastIndex, matchIndex),
      });
    }

    const { displayName, targetId } = parseWikiToken(match[1]);
    if (displayName) {
      segments.push({
        type: 'wikilink',
        content: displayName,
        targetId,
      });
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: 'text',
      content: input.slice(lastIndex),
    });
  }

  return segments;
}

export function findProfilesByName(
  profiles: PersonProfile[],
  targetName: string
): PersonProfile[] {
  const normalized = targetName.trim().toLowerCase();
  if (!normalized) return [];
  return profiles.filter((p) => p.name.trim().toLowerCase() === normalized);
}

export function findProfileByName(
  profiles: PersonProfile[],
  targetName: string
): PersonProfile | undefined {
  return findProfilesByName(profiles, targetName)[0];
}

export type WikiLinkResolution =
  | { status: 'resolved'; profile: PersonProfile }
  | { status: 'ambiguous'; matches: PersonProfile[] }
  | { status: 'missing' };

export function resolveWikiLink(
  profiles: PersonProfile[],
  displayName: string,
  targetId?: string
): WikiLinkResolution {
  if (targetId) {
    const exactById = profiles.find((p) => p.id === targetId);
    if (exactById) {
      return { status: 'resolved', profile: exactById };
    }
  }

  const matches = findProfilesByName(profiles, displayName);
  if (matches.length === 1) {
    return { status: 'resolved', profile: matches[0] };
  }
  if (matches.length > 1) {
    return { status: 'ambiguous', matches };
  }
  return { status: 'missing' };
}

/**
 * Finds an unlinked [[Name]] token (no |id yet) near the user's cursor
 * when multiple profiles share that exact name.
 */
export function findUnlinkedDuplicateWikiToken(
  text: string,
  cursorPos: number | null,
  allProfiles: PersonProfile[]
): UnlinkedDuplicateToken | null {
  if (!text) return null;

  const candidates: UnlinkedDuplicateToken[] = [];
  for (const match of text.matchAll(WIKI_LINK_REGEX)) {
    const rawInner = match[1];
    if (rawInner.includes('|')) continue; // Already bound to an ID

    const displayName = rawInner.trim();
    if (!displayName) continue;

    const matches = findProfilesByName(allProfiles, displayName);
    if (matches.length <= 1) continue;

    const start = match.index ?? 0;
    const end = start + match[0].length;
    candidates.push({
      rawMatch: match[0],
      displayName,
      start,
      end,
      matches,
    });
  }

  if (candidates.length === 0) return null;

  if (cursorPos !== null) {
    const nearCursor = candidates.find(
      (c) => cursorPos >= c.start && cursorPos <= c.end + 1
    );
    if (nearCursor) return nearCursor;
    return null;
  }

  return candidates[candidates.length - 1];
}

export function extractMentionedProfileNames(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(WIKI_LINK_REGEX)) {
    const { displayName } = parseWikiToken(match[1]);
    if (displayName) names.add(displayName);
  }
  return Array.from(names);
}

export function doesArticleMentionProfile(
  article: NewsArticle,
  profile: PersonProfile
): boolean {
  const target = profile.name.trim().toLowerCase();
  if (!target) return false;

  const combinedText = `${article.title} ${article.body}`;
  let hasIdBoundMentionForSameName = false;

  for (const match of combinedText.matchAll(WIKI_LINK_REGEX)) {
    const { displayName, targetId } = parseWikiToken(match[1]);
    if (targetId) {
      if (targetId === profile.id) return true;
      if (displayName.toLowerCase() === target) {
        hasIdBoundMentionForSameName = true;
      }
    } else if (displayName.toLowerCase() === target) {
      return true;
    }
  }

  // Strip [[...]] tokens before checking plain-text full-name mentions so
  // ID-bound links to another person with the same name don't cross-contaminate.
  const plainText = hasIdBoundMentionForSameName
    ? combinedText.replace(WIKI_LINK_REGEX, ' ')
    : combinedText;

  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const nameRegex = new RegExp(`\\b${escaped}\\b`, 'i');
  return nameRegex.test(plainText);
}
