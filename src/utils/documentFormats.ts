export type DocumentCategory =
  | 'pdf'
  | 'image'
  | 'word'
  | 'spreadsheet'
  | 'presentation'
  | 'text'
  | 'unsupported';

export interface SupportedFormatSpec {
  ext: string;
  mimeTypes: string[];
  category: Exclude<DocumentCategory, 'unsupported'>;
  label: string;
}

export const SUPPORTED_DOCUMENT_FORMATS: SupportedFormatSpec[] = [
  // PDF
  { ext: '.pdf', mimeTypes: ['application/pdf'], category: 'pdf', label: 'PDF' },
  // Word / Docs / Rich Text
  {
    ext: '.docx',
    mimeTypes: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    category: 'word',
    label: 'Word',
  },
  {
    ext: '.doc',
    mimeTypes: ['application/msword'],
    category: 'word',
    label: 'Word (Legacy)',
  },
  {
    ext: '.odt',
    mimeTypes: ['application/vnd.oasis.opendocument.text'],
    category: 'word',
    label: 'OpenDocument Text',
  },
  {
    ext: '.rtf',
    mimeTypes: ['application/rtf', 'text/rtf'],
    category: 'word',
    label: 'RTF',
  },
  // Excel / Spreadsheets
  {
    ext: '.xlsx',
    mimeTypes: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
    category: 'spreadsheet',
    label: 'Excel',
  },
  {
    ext: '.xls',
    mimeTypes: ['application/vnd.ms-excel'],
    category: 'spreadsheet',
    label: 'Excel (Legacy)',
  },
  {
    ext: '.ods',
    mimeTypes: ['application/vnd.oasis.opendocument.spreadsheet'],
    category: 'spreadsheet',
    label: 'OpenDocument Sheet',
  },
  { ext: '.csv', mimeTypes: ['text/csv', 'application/csv'], category: 'spreadsheet', label: 'CSV' },
  { ext: '.tsv', mimeTypes: ['text/tab-separated-values'], category: 'spreadsheet', label: 'TSV' },
  // PowerPoint / Presentations
  {
    ext: '.pptx',
    mimeTypes: [
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
    category: 'presentation',
    label: 'PowerPoint',
  },
  {
    ext: '.ppt',
    mimeTypes: ['application/vnd.ms-powerpoint'],
    category: 'presentation',
    label: 'PowerPoint (Legacy)',
  },
  {
    ext: '.odp',
    mimeTypes: ['application/vnd.oasis.opendocument.presentation'],
    category: 'presentation',
    label: 'OpenDocument Slides',
  },
  // Plain text, notes, markup, subtitles, code & data
  { ext: '.txt', mimeTypes: ['text/plain'], category: 'text', label: 'TXT' },
  { ext: '.md', mimeTypes: ['text/markdown', 'text/x-markdown'], category: 'text', label: 'Markdown' },
  { ext: '.markdown', mimeTypes: ['text/markdown'], category: 'text', label: 'Markdown' },
  { ext: '.html', mimeTypes: ['text/html'], category: 'text', label: 'HTML' },
  { ext: '.htm', mimeTypes: ['text/html'], category: 'text', label: 'HTML' },
  { ext: '.json', mimeTypes: ['application/json'], category: 'text', label: 'JSON' },
  { ext: '.xml', mimeTypes: ['application/xml', 'text/xml'], category: 'text', label: 'XML' },
  { ext: '.yaml', mimeTypes: ['application/x-yaml', 'text/yaml'], category: 'text', label: 'YAML' },
  { ext: '.yml', mimeTypes: ['application/x-yaml', 'text/yaml'], category: 'text', label: 'YAML' },
  { ext: '.log', mimeTypes: ['text/plain'], category: 'text', label: 'Log' },
  { ext: '.tex', mimeTypes: ['application/x-tex', 'text/x-tex'], category: 'text', label: 'LaTeX' },
  { ext: '.srt', mimeTypes: ['application/x-subrip', 'text/plain'], category: 'text', label: 'Subtitles (SRT)' },
  { ext: '.vtt', mimeTypes: ['text/vtt'], category: 'text', label: 'Subtitles (VTT)' },
  { ext: '.epub', mimeTypes: ['application/epub+zip'], category: 'word', label: 'EPUB' },
  // Images
  { ext: '.png', mimeTypes: ['image/png'], category: 'image', label: 'PNG' },
  { ext: '.jpg', mimeTypes: ['image/jpeg'], category: 'image', label: 'JPEG' },
  { ext: '.jpeg', mimeTypes: ['image/jpeg'], category: 'image', label: 'JPEG' },
  { ext: '.webp', mimeTypes: ['image/webp'], category: 'image', label: 'WebP' },
  { ext: '.gif', mimeTypes: ['image/gif'], category: 'image', label: 'GIF' },
  { ext: '.bmp', mimeTypes: ['image/bmp'], category: 'image', label: 'BMP' },
  { ext: '.svg', mimeTypes: ['image/svg+xml'], category: 'image', label: 'SVG' },
];

export const DOCUMENT_ACCEPT_ATTR = Array.from(
  new Set([
    ...SUPPORTED_DOCUMENT_FORMATS.map((f) => f.ext),
    ...SUPPORTED_DOCUMENT_FORMATS.flatMap((f) => f.mimeTypes),
    'image/*',
  ])
).join(',');

export const SUPPORTED_FORMATS_SUMMARY =
  'PDF, Word, Excel, PowerPoint, TXT, Markdown, HTML, CSV, and images';

export function getFileExtension(fileName: string): string {
  const lower = fileName.toLowerCase().trim();
  const idx = lower.lastIndexOf('.');
  return idx >= 0 ? lower.slice(idx) : '';
}

export function classifyDocument(fileName: string, mimeType = ''): DocumentCategory {
  const ext = getFileExtension(fileName);
  const lowerMime = mimeType.toLowerCase().trim();

  if (ext === '.pdf' || lowerMime === 'application/pdf') {
    return 'pdf';
  }
  if (lowerMime.startsWith('image/') && lowerMime !== 'image/svg+xml') {
    return 'image';
  }
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg'].includes(ext) || lowerMime === 'image/svg+xml') {
    return 'image';
  }

  const matched = SUPPORTED_DOCUMENT_FORMATS.find(
    (spec) => spec.ext === ext || (lowerMime && spec.mimeTypes.includes(lowerMime))
  );
  if (matched) return matched.category;

  if (lowerMime.startsWith('text/')) {
    return 'text';
  }
  return 'unsupported';
}

export function getCanonicalMimeType(fileName: string, mimeType = ''): string {
  const cleanMime = mimeType.toLowerCase().trim();
  const ext = getFileExtension(fileName);
  const matched = SUPPORTED_DOCUMENT_FORMATS.find((s) => s.ext === ext);
  if (cleanMime && cleanMime !== 'application/octet-stream') {
    return cleanMime;
  }
  if (matched) return matched.mimeTypes[0];
  return 'application/octet-stream';
}

export function getFormatBadgeLabel(fileName: string, mimeType = ''): string {
  const ext = getFileExtension(fileName);
  const matched = SUPPORTED_DOCUMENT_FORMATS.find((s) => s.ext === ext);
  if (matched) return matched.label;
  const category = classifyDocument(fileName, mimeType);
  if (category === 'pdf') return 'PDF';
  if (category === 'image') return 'Image';
  if (category === 'word') return 'Word';
  if (category === 'spreadsheet') return 'Sheet';
  if (category === 'presentation') return 'Slides';
  if (category === 'text') return 'Text';
  return 'File';
}

export function isDirectlySentAsBinary(fileName: string, mimeType = ''): boolean {
  const ext = getFileExtension(fileName);
  const category = classifyDocument(fileName, mimeType);
  // Gemini Interactions API accepts PDF and raster images natively as binary; SVG is text-safe XML.
  if (category === 'pdf') return true;
  if (category === 'image' && ext !== '.svg' && mimeType.toLowerCase() !== 'image/svg+xml') {
    return true;
  }
  return false;
}

export function decodeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

export function stripHtmlToText(html: string): string {
  return decodeXmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6])\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function stripRtfToText(rtf: string): string {
  return rtf
    .replace(/\\par[d]?\b/g, '\n')
    .replace(/\\line\b/g, '\n')
    .replace(/\\tab\b/g, '\t')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\u(-?\d+)\??/g, (_, code) => {
      const n = Number(code);
      return String.fromCharCode(n < 0 ? n + 65536 : n);
    })
    .replace(/\{\\[^{}]*\}/g, ' ')
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function extractBestEffortBinaryText(bytes: Uint8Array): string {
  const asciiChunks: string[] = [];
  let current = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    if ((b >= 32 && b <= 126) || b === 9 || b === 10 || b === 13) {
      current += String.fromCharCode(b);
    } else {
      if (current.trim().length >= 16) {
        asciiChunks.push(current.trim());
      }
      current = '';
    }
  }
  if (current.trim().length >= 16) asciiChunks.push(current.trim());

  const noiseFilter = (chunk: string) =>
    /[a-zA-Z]{3,}/.test(chunk) &&
    !/^(Microsoft|Root Entry|WordDocument|SummaryInformation|DocumentSummaryInformation|CompObj|Times New Roman|Calibri|Normal|Heading)/i.test(
      chunk
    );

  return asciiChunks
    .filter(noiseFilter)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
