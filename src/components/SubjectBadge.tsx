import React from 'react';
import { SubjectPreferencesMap } from '../types/study';
import { resolveSubjectVisuals } from '../utils/subjectStyles';

interface SubjectBadgeProps {
  subject: string;
  preferences: SubjectPreferencesMap;
  size?: 'sm' | 'md';
}

export const SubjectBadge: React.FC<SubjectBadgeProps> = ({
  subject,
  preferences,
  size = 'sm',
}) => {
  const { colorOption, iconOption } = resolveSubjectVisuals(
    subject,
    preferences
  );
  const Icon = iconOption.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap ${colorOption.bgTintClass} ${colorOption.borderClass} ${colorOption.textClass} ${
        size === 'md' ? 'px-2.5 py-1 text-sm' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <Icon
        className={size === 'md' ? 'h-4 w-4 shrink-0' : 'h-3.5 w-3.5 shrink-0'}
        aria-hidden="true"
      />
      <span>{subject}</span>
    </span>
  );
};
