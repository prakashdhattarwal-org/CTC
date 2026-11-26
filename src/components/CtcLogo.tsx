import React from 'react';

interface CtcLogoProps {
  darkBg?: boolean;
  compact?: boolean;
}

export const CtcLogo: React.FC<CtcLogoProps> = ({ darkBg = false, compact = false }) => {
  return (
    <div className="flex items-center gap-3 shrink-0">
      <svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="8"
          fill={darkBg ? '#1E3A8A' : '#0F172A'}
        />
        <path
          d="M8 14.5C8 11.4624 10.4624 9 13.5 9H22.5C25.5376 9 28 11.4624 28 14.5V15.5H23.5V14.5C23.5 13.6716 22.8284 13 22 13H14C13.1716 13 12.5 13.6716 12.5 14.5V21.5C12.5 22.3284 13.1716 23 14 23H22C22.8284 23 23.5 22.3284 23.5 21.5V20.5H28V21.5C28 24.5376 25.5376 27 22.5 27H13.5C10.4624 27 8 24.5376 8 21.5V14.5Z"
          fill="#FFFFFF"
        />
        <rect x="16" y="16.5" width="12" height="3" rx="1.5" fill="#60A5FA" />
      </svg>
      {!compact && (
        <div className="min-w-0">
          <div
            className={`font-display text-base font-bold tracking-tight whitespace-nowrap leading-tight ${
              darkBg ? 'text-white' : 'text-slate-900'
            }`}
          >
            CTC Transport
          </div>
          <div
            className={`text-[11px] font-medium whitespace-nowrap leading-tight ${
              darkBg ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            Management System
          </div>
        </div>
      )}
    </div>
  );
};
