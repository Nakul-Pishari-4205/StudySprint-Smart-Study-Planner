import type { CloudWorkspaceSnapshot } from '../services/cloudSync';

export const FALLBACK_DECKS_KEY = 'studysprint_flashcard_decks_v1';
export const FALLBACK_CARDS_KEY = 'studysprint_flashcards_v1';
export const FALLBACK_NOTES_KEY = 'studysprint_notes_v1';
export const FALLBACK_SUBJECTS_KEY = 'studysprint_subjects_v1';
export const FALLBACK_CHAPTERS_KEY = 'studysprint_chapters_v1';
export const FALLBACK_AI_CHATS_KEY = 'studysprint_ai_chats_v1';
const CLOUD_OFFLINE_CACHE_PREFIX = 'studysprint_cloud_cache_v1_';

export function readCloudOfflineSnapshot(
  uid: string
): Omit<CloudWorkspaceSnapshot, 'hasSettings'> | null {
  try {
    const raw = window.localStorage.getItem(`${CLOUD_OFFLINE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Omit<CloudWorkspaceSnapshot, 'hasSettings'>;
    if (!parsed || typeof parsed !== 'object' || !parsed.settings) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCloudOfflineSnapshot(
  uid: string,
  snap: Omit<CloudWorkspaceSnapshot, 'hasSettings'>
): void {
  try {
    window.localStorage.setItem(
      `${CLOUD_OFFLINE_CACHE_PREFIX}${uid}`,
      JSON.stringify(snap)
    );
  } catch {
    // Ignore quota errors gracefully
  }
}

export function readFallbackJson<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function writeFallbackJson<T>(key: string, items: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors in fallback mode
  }
}
