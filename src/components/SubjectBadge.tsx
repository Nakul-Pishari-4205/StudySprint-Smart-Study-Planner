import React from 'react';
import { SubjectPreferencesMap } from '../types/study';
import { resolveSubjectVisuals } from '../utils/subjectStyles';

interface SubjectBadgeProps {
  subject: string;
  preferences: SubjectPreferencesMap;
  size?: 'sm' | 'md';
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  active?: boolean;
  count?: number;
  title?: string;
  ariaLabel?: string;
}

export const SubjectBadge: React.FC<SubjectBadgeProps> = ({
  subject,
  preferences,
  size = 'sm',
  onClick,
  active = false,
  count,
  title,
  ariaLabel,
}) => {
  const { colorOption, iconOption } = resolveSubjectVisuals(
    subject,
    preferences
  );
  const Icon = iconOption.Icon;

  const baseClasses = `inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap ${colorOption.bgTintClass} ${colorOption.borderClass} ${colorOption.textClass} ${
    size === 'md' ? 'px-2.5 py-1 text-sm' : 'px-2 py-0.5 text-xs'
  }`;

  const content = (
    <>
      <Icon
        className={size === 'md' ? 'h-4 w-4 shrink-0' : 'h-3.5 w-3.5 shrink-0'}
        aria-hidden="true"
      />
      <span>{subject}</span>
      {count !== undefined && (
        <span
          className={`rounded px-1 text-[10px] font-mono-tabular leading-4 ${
            active
              ? 'bg-orange-500/20 text-orange-800 dark:bg-orange-400/25 dark:text-orange-100'
              : 'bg-black/5 text-current opacity-80 dark:bg-white/10'
          }`}
        >
          {count}
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        aria-label={ariaLabel}
        title={title}
        className={`${baseClasses} cursor-pointer transition-all duration-150 hover:-translate-y-px hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 active:translate-y-0 dark:hover:brightness-110 ${
          active
            ? 'ring-2 ring-orange-500/75 shadow-xs dark:ring-orange-400/75'
            : ''
        }`}
      >
        {content}
      </button>
    );
  }

  return (
    <span className={baseClasses} title={title}>
      {content}
    </span>
  );
};
