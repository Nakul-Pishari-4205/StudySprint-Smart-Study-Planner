import {
  HolidayEntry,
  OnlineBookReference,
  OnlineConceptSummary,
  OnlineDictionaryEntry,
} from '../types/study';

export const SUPPORTED_HOLIDAY_COUNTRIES: Array<{
  code: string;
  label: string;
}> = [
  { code: '', label: 'Off (No Holiday Overlay)' },
  { code: 'US', label: 'United States' },
  { code: 'IN', label: 'India' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'CA', label: 'Canada' },
  { code: 'AU', label: 'Australia' },
  { code: 'DE', label: 'Germany' },
  { code: 'FR', label: 'France' },
  { code: 'SG', label: 'Singapore' },
  { code: 'JP', label: 'Japan' },
  { code: 'NZ', label: 'New Zealand' },
];

const HOLIDAY_COUNTRY_KEY = 'studysprint_holiday_country_v1';
const HOLIDAY_CACHE_KEY = 'studysprint_holiday_cache_v1';

export function loadHolidayCountryFromStorage(): string {
  try {
    return localStorage.getItem(HOLIDAY_COUNTRY_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveHolidayCountryToStorage(code: string): void {
  try {
    localStorage.setItem(HOLIDAY_COUNTRY_KEY, code);
  } catch {
    // ignore storage quota errors
  }
}

export function loadCachedHolidaysFromStorage(
  countryCode: string,
  year: number
): HolidayEntry[] {
  if (!countryCode) return [];
  try {
    const raw = localStorage.getItem(HOLIDAY_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, HolidayEntry[]>;
    const list = parsed[`${year}-${countryCode}`];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveCachedHolidaysToStorage(
  countryCode: string,
  year: number,
  holidays: HolidayEntry[]
): void {
  try {
    const raw = localStorage.getItem(HOLIDAY_CACHE_KEY);
    const parsed: Record<string, HolidayEntry[]> = raw ? JSON.parse(raw) : {};
    parsed[`${year}-${countryCode}`] = holidays;
    localStorage.setItem(HOLIDAY_CACHE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore
  }
}

export async function fetchPublicHolidays(
  year: number,
  countryCode: string
): Promise<HolidayEntry[]> {
  if (!countryCode) return [];
  const res = await fetch(
    `https://date.nager.at/api/v3/PublicHolidays/${year}/${encodeURIComponent(
      countryCode
    )}`
  );
  if (!res.ok) {
    throw new Error(`Holiday service returned ${res.status}`);
  }
  const data = (await res.json()) as Array<{
    date?: string;
    localName?: string;
    name?: string;
    countryCode?: string;
  }>;
  if (!Array.isArray(data)) return [];
  const cleaned: HolidayEntry[] = data
    .filter((item) => typeof item.date === 'string' && typeof item.name === 'string')
    .map((item) => ({
      date: item.date!,
      localName: item.localName || item.name!,
      name: item.name!,
      countryCode: item.countryCode || countryCode,
    }));
  saveCachedHolidaysToStorage(countryCode, year, cleaned);
  return cleaned;
}

export async function fetchTopicConcept(
  query: string
): Promise<OnlineConceptSummary | null> {
  const clean = query.trim();
  if (!clean) return null;

  // Resolve canonical Wikipedia page title first via OpenSearch for better query matching
  let resolvedTitle = clean;
  try {
    const searchRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
        clean
      )}&limit=1&namespace=0&format=json&origin=*`
    );
    if (searchRes.ok) {
      const searchJson = (await searchRes.json()) as [string, string[]];
      if (Array.isArray(searchJson[1]) && searchJson[1][0]) {
        resolvedTitle = searchJson[1][0];
      }
    }
  } catch {
    // Fallback directly to the raw query title
  }

  const summaryRes = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      resolvedTitle.replace(/\s+/g, '_')
    )}`
  );
  if (!summaryRes.ok) {
    return null;
  }

  const data = (await summaryRes.json()) as {
    type?: string;
    title?: string;
    description?: string;
    extract?: string;
    thumbnail?: { source?: string };
    content_urls?: { desktop?: { page?: string } };
  };

  if (!data.extract || data.type === 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found') {
    return null;
  }

  return {
    title: data.title || resolvedTitle,
    description: data.description || 'Study Concept Overview',
    extract: data.extract,
    articleUrl:
      data.content_urls?.desktop?.page ||
      `https://en.wikipedia.org/wiki/${encodeURIComponent(
        (data.title || resolvedTitle).replace(/\s+/g, '_')
      )}`,
    thumbnailUrl: data.thumbnail?.source,
  };
}

export async function fetchDictionaryDefinition(
  term: string
): Promise<OnlineDictionaryEntry | null> {
  const clean = term.trim().split(/\s+/)[0] ?? '';
  if (!clean || !/^[a-zA-Z-]+$/.test(clean)) return null;

  const res = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(
      clean.toLowerCase()
    )}`
  );
  if (!res.ok) return null;

  const json = (await res.json()) as Array<{
    word?: string;
    phonetic?: string;
    phonetics?: Array<{ text?: string }>;
    meanings?: Array<{
      partOfSpeech?: string;
      definitions?: Array<{ definition?: string }>;
      synonyms?: string[];
    }>;
  }>;

  const first = json[0];
  if (!first || !Array.isArray(first.meanings)) return null;

  const phonetic =
    first.phonetic || first.phonetics?.find((p) => p.text)?.text || undefined;

  const meanings = first.meanings
    .slice(0, 3)
    .map((m) => ({
      partOfSpeech: m.partOfSpeech || 'term',
      definitions: (m.definitions || [])
        .slice(0, 2)
        .map((d) => d.definition || '')
        .filter(Boolean),
      synonyms: (m.synonyms || []).slice(0, 5),
    }))
    .filter((m) => m.definitions.length > 0);

  if (meanings.length === 0) return null;

  return {
    word: first.word || clean,
    phonetic,
    meanings,
  };
}

export async function fetchReferenceBooks(
  query: string
): Promise<OnlineBookReference[]> {
  const clean = query.trim();
  if (!clean) return [];

  const res = await fetch(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(
      clean
    )}&limit=6&fields=key,title,author_name,first_publish_year,number_of_pages_median`
  );
  if (!res.ok) return [];

  const data = (await res.json()) as {
    docs?: Array<{
      key?: string;
      title?: string;
      author_name?: string[];
      first_publish_year?: number;
      number_of_pages_median?: number;
    }>;
  };

  if (!Array.isArray(data.docs)) return [];

  return data.docs
    .filter((doc) => doc.key && doc.title)
    .slice(0, 5)
    .map((doc) => ({
      key: doc.key!,
      title: doc.title!,
      authors: Array.isArray(doc.author_name) ? doc.author_name.slice(0, 2) : [],
      firstPublishYear: doc.first_publish_year,
      medianPages: doc.number_of_pages_median,
      url: `https://openlibrary.org${doc.key}`,
    }));
}
