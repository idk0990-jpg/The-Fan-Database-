import { ExternalLink } from 'lucide-react';
import React from 'react';

interface WelcomeModalProps {
  onAccept: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ onAccept }) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-modal-title"
    >
      <div className="bg-white w-full max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="space-y-3">
          <h2
            id="welcome-modal-title"
            className="text-xl sm:text-2xl font-bold text-[#202124] tracking-tight"
          >
            Welcome to The Fan Database
          </h2>

          <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-[#3C4043]">
            <p>
              Please note that this is a 100% fan-made project. All people,
              characters, and news events featured here are completely fictional
              and created for entertainment purposes.
            </p>
            <p>
              This site is based on my Fandom wiki, The Fan Database:
            </p>
          </div>

          <a
            href="https://the-fan-database.fandom.com/wiki/The_Fan_Database_Wiki"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm sm:text-[15px] font-semibold text-[#1A73E8] hover:text-[#1558D6] hover:underline focus-visible:outline-2 focus-visible:outline-[#1A73E8] rounded-sm"
          >
            <span>The Fan Database Wiki</span>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </a>
        </div>

        <button
          type="button"
          onClick={onAccept}
          className="w-full min-h-[48px] px-6 py-3 rounded-full bg-[#1A73E8] text-white text-sm font-semibold hover:bg-[#1558D6] transition-colors cursor-pointer"
        >
          I Understand, Continue
        </button>
      </div>
    </div>
  );
};
