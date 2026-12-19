import React from 'react';
import {
  Atom,
  BookMarked,
  BookOpen,
  Calculator,
  Code2,
  Compass,
  Cpu,
  FlaskConical,
  Globe,
  Languages,
  Music,
  PenTool,
} from 'lucide-react';
import {
  SubjectColorKey,
  SubjectIconKey,
  SubjectPreference,
  SubjectPreferencesMap,
} from '../types/study';

export interface SubjectColorOption {
  key: SubjectColorKey;
  label: string;
  hex: string;
  textClass: string;
  bgTintClass: string;
  borderClass: string;
  swatchClass: string;
}

export const SUBJECT_COLORS: SubjectColorOption[] = [
  {
    key: 'orange',
    label: 'Orange',
    hex: '#f97316',
    textClass: 'text-orange-700 dark:text-orange-300',
    bgTintClass: 'bg-orange-500/12 dark:bg-orange-500/15',
    borderClass: 'border-orange-500/35',
    swatchClass: 'bg-orange-500',
  },
  {
    key: 'red',
    label: 'Red',
    hex: '#ef4444',
    textClass: 'text-red-700 dark:text-red-300',
    bgTintClass: 'bg-red-500/12 dark:bg-red-500/15',
    borderClass: 'border-red-500/35',
    swatchClass: 'bg-red-500',
  },
  {
    key: 'amber',
    label: 'Amber',
    hex: '#f59e0b',
    textClass: 'text-amber-700 dark:text-amber-300',
    bgTintClass: 'bg-amber-500/12 dark:bg-amber-500/15',
    borderClass: 'border-amber-500/35',
    swatchClass: 'bg-amber-500',
  },
  {
    key: 'emerald',
    label: 'Emerald',
    hex: '#10b981',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    bgTintClass: 'bg-emerald-500/12 dark:bg-emerald-500/15',
    borderClass: 'border-emerald-500/35',
    swatchClass: 'bg-emerald-500',
  },
  {
    key: 'teal',
    label: 'Teal',
    hex: '#14b8a6',
    textClass: 'text-teal-700 dark:text-teal-300',
    bgTintClass: 'bg-teal-500/12 dark:bg-teal-500/15',
    borderClass: 'border-teal-500/35',
    swatchClass: 'bg-teal-500',
  },
  {
    key: 'sky',
    label: 'Sky Blue',
    hex: '#0ea5e9',
    textClass: 'text-sky-700 dark:text-sky-300',
    bgTintClass: 'bg-sky-500/12 dark:bg-sky-500/15',
    borderClass: 'border-sky-500/35',
    swatchClass: 'bg-sky-500',
  },
  {
    key: 'indigo',
    label: 'Indigo',
    hex: '#6366f1',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    bgTintClass: 'bg-indigo-500/12 dark:bg-indigo-500/15',
    borderClass: 'border-indigo-500/35',
    swatchClass: 'bg-indigo-500',
  },
  {
    key: 'violet',
    label: 'Violet',
    hex: '#8b5cf6',
    textClass: 'text-violet-700 dark:text-violet-300',
    bgTintClass: 'bg-violet-500/12 dark:bg-violet-500/15',
    borderClass: 'border-violet-500/35',
    swatchClass: 'bg-violet-500',
  },
  {
    key: 'rose',
    label: 'Rose',
    hex: '#f43f5e',
    textClass: 'text-rose-700 dark:text-rose-300',
    bgTintClass: 'bg-rose-500/12 dark:bg-rose-500/15',
    borderClass: 'border-rose-500/35',
    swatchClass: 'bg-rose-500',
  },
];

export interface SubjectIconOption {
  key: SubjectIconKey;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}

export const SUBJECT_ICONS: SubjectIconOption[] = [
  { key: 'calculator', label: 'Calculator', Icon: Calculator },
  { key: 'flask', label: 'Science Flask', Icon: FlaskConical },
  { key: 'book-open', label: 'Open Book', Icon: BookOpen },
  { key: 'globe', label: 'Globe', Icon: Globe },
  { key: 'code', label: 'Code', Icon: Code2 },
  { key: 'languages', label: 'Languages', Icon: Languages },
  { key: 'book-marked', label: 'Bookmark', Icon: BookMarked },
  { key: 'atom', label: 'Atom', Icon: Atom },
  { key: 'pen-tool', label: 'Writing', Icon: PenTool },
  { key: 'cpu', label: 'Hardware', Icon: Cpu },
  { key: 'compass', label: 'Geometry', Icon: Compass },
  { key: 'music', label: 'Arts & Music', Icon: Music },
];

const DEFAULT_SUBJECT_MAP: Record<string, SubjectPreference> = {
  Mathematics: { color: 'orange', icon: 'calculator' },
  Science: { color: 'emerald', icon: 'flask' },
  English: { color: 'sky', icon: 'book-open' },
  'Social Science': { color: 'amber', icon: 'globe' },
  'Computer Science': { color: 'indigo', icon: 'code' },
  Hindi: { color: 'rose', icon: 'languages' },
  Telugu: { color: 'teal', icon: 'languages' },
  Sanskrit: { color: 'violet', icon: 'book-marked' },
};

const COLOR_MAP = new Map<SubjectColorKey, SubjectColorOption>(
  SUBJECT_COLORS.map((c) => [c.key, c])
);

const ICON_MAP = new Map<SubjectIconKey, SubjectIconOption>(
  SUBJECT_ICONS.map((i) => [i.key, i])
);

export function isValidSubjectColor(val: unknown): val is SubjectColorKey {
  return typeof val === 'string' && COLOR_MAP.has(val as SubjectColorKey);
}

export function isValidSubjectIcon(val: unknown): val is SubjectIconKey {
  return typeof val === 'string' && ICON_MAP.has(val as SubjectIconKey);
}

function getFallbackPreference(subject: string): SubjectPreference {
  if (DEFAULT_SUBJECT_MAP[subject]) {
    return DEFAULT_SUBJECT_MAP[subject];
  }
  let hash = 0;
  for (let i = 0; i < subject.length; i++) {
    hash = (hash * 31 + subject.charCodeAt(i)) | 0;
  }
  const colorIdx = Math.abs(hash) % SUBJECT_COLORS.length;
  return {
    color: SUBJECT_COLORS[colorIdx].key,
    icon: 'book-marked',
  };
}

export function resolveSubjectPreference(
  subject: string,
  preferences: SubjectPreferencesMap
): SubjectPreference {
  const trimmed = subject.trim();
  const custom = preferences[trimmed];
  if (
    custom &&
    isValidSubjectColor(custom.color) &&
    isValidSubjectIcon(custom.icon)
  ) {
    return custom;
  }
  return getFallbackPreference(trimmed);
}

export function resolveSubjectVisuals(
  subject: string,
  preferences: SubjectPreferencesMap
): {
  preference: SubjectPreference;
  colorOption: SubjectColorOption;
  iconOption: SubjectIconOption;
} {
  const preference = resolveSubjectPreference(subject, preferences);
  const colorOption =
    COLOR_MAP.get(preference.color) ?? SUBJECT_COLORS[0];
  const iconOption =
    ICON_MAP.get(preference.icon) ?? SUBJECT_ICONS[6];
  return { preference, colorOption, iconOption };
}
