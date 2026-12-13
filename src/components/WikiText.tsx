import React from 'react';
import { PersonProfile } from '../types';
import { parseWikiLinks, resolveWikiLink } from '../utils/wikiLinks';

interface WikiTextProps {
  text: string;
  profiles: PersonProfile[];
  isAdmin: boolean;
  onNavigateProfile: (profile: PersonProfile) => void;
  onCreateMissingProfile: (name: string) => void;
  onDisambiguate?: (displayName: string, matches: PersonProfile[]) => void;
}

export const WikiText: React.FC<WikiTextProps> = ({
  text,
  profiles,
  isAdmin,
  onNavigateProfile,
  onCreateMissingProfile,
  onDisambiguate,
}) => {
  if (!text) return null;

  const paragraphs = text.split(/\n{2,}/);

  const renderLine = (line: string) => {
    const segments = parseWikiLinks(line);

    return segments.map((segment, segIdx) => {
      if (segment.type === 'text') {
        return <React.Fragment key={segIdx}>{segment.content}</React.Fragment>;
      }

      const resolution = resolveWikiLink(
        profiles,
        segment.content,
        segment.targetId
      );

      if (resolution.status === 'resolved') {
        const targetProfile = resolution.profile;
        return (
          <span
            key={segIdx}
            role="button"
            tabIndex={0}
            onClick={() => onNavigateProfile(targetProfile)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onNavigateProfile(targetProfile);
              }
            }}
            className="inline text-[#1A73E8] hover:text-[#1558D6] hover:underline font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A73E8] rounded-sm"
          >
            {segment.content}
          </span>
        );
      }

      if (resolution.status === 'ambiguous') {
        const handleAmbiguousClick = () => {
          if (onDisambiguate) {
            onDisambiguate(segment.content, resolution.matches);
          } else {
            onNavigateProfile(resolution.matches[0]);
          }
        };
        return (
          <span
            key={segIdx}
            role="button"
            tabIndex={0}
            onClick={handleAmbiguousClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleAmbiguousClick();
              }
            }}
            className="inline text-[#1A73E8] hover:text-[#1558D6] hover:underline font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A73E8] rounded-sm"
          >
            {segment.content}
          </span>
        );
      }

      return (
        <span
          key={segIdx}
          role="button"
          tabIndex={0}
          onClick={() => onCreateMissingProfile(segment.content)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onCreateMissingProfile(segment.content);
            }
          }}
          title={
            isAdmin
              ? `Create profile for "${segment.content}"`
              : `"${segment.content}" does not have a profile yet`
          }
          className="inline text-[#C5221F] underline decoration-dotted underline-offset-4 hover:decoration-solid font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C5221F] rounded-sm"
        >
          {segment.content}
        </span>
      );
    });
  };

  return (
    <div className="space-y-3">
      {paragraphs.map((paragraph, pIdx) => {
        const lines = paragraph.split('\n');
        return (
          <p key={pIdx} className="leading-relaxed text-[#3C4043]">
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderLine(line)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
};
