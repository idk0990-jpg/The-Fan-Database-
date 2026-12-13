import { ChevronRight, User, X } from 'lucide-react';
import React, { useEffect } from 'react';
import { PersonProfile } from '../types';
import { formatProfileSubtitle } from '../utils/profileUtils';
import { ResilientImage } from './ResilientImage';

interface DisambiguationModalProps {
  targetName: string;
  matches: PersonProfile[];
  allProfiles: PersonProfile[];
  onSelectProfile: (profile: PersonProfile) => void;
  onClose: () => void;
}

export const DisambiguationModal: React.FC<DisambiguationModalProps> = ({
  targetName,
  matches,
  allProfiles,
  onSelectProfile,
  onClose,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="disambiguation-title"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E8EAED] flex items-center justify-between gap-3">
          <h2
            id="disambiguation-title"
            className="text-base sm:text-lg font-bold text-[#202124] truncate"
          >
            Which {targetName} did you mean?
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] -mr-1 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer shrink-0"
            aria-label="Close disambiguation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 max-h-[65vh] overflow-y-auto space-y-1.5">
          {matches.map((profile) => (
            <button
              key={profile.id}
              type="button"
              onClick={() => onSelectProfile(profile)}
              className="w-full min-h-[58px] px-3.5 py-2.5 rounded-2xl bg-[#F8F9FA] hover:bg-[#E8F0FE] transition-colors flex items-center gap-3.5 text-left cursor-pointer group"
            >
              {profile.photos[0] ? (
                <ResilientImage
                  src={profile.photos[0]}
                  alt={profile.name}
                  className="w-11 h-11 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#E8EAED] text-[#5F6368] flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[#202124] group-hover:text-[#1967D2] truncate">
                  {profile.name}
                </div>
                <div className="text-xs text-[#5F6368] truncate mt-0.5">
                  {formatProfileSubtitle(profile, allProfiles)}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#5F6368] group-hover:text-[#1967D2] shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
