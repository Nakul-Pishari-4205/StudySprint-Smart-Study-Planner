import {
  classifyDocument,
  decodeXmlEntities,
  extractBestEffortBinaryText,
  getFileExtension,
  stripHtmlToText,
  stripRtfToText,
} from './documentFormats';

export interface ExtractedDocumentResult {
  text: string;
  previewNote?: string;
}

const MAX_EXTRACTED_CHARS = 45000;

function truncateCleanly(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= MAX_EXTRACTED_CHARS) return trimmed;
  return `${trimmed.slice(0, MAX_EXTRACTED_CHARS)}\n\n… (truncated for length)`;
}

function sortNumericPaths(paths: string[]): string[] {
  return [...paths].sort((a, b) => {
    const na = Number(a.match(/(\d+)/)?.[1] ?? 0);
    const nb = Number(b.match(/(\d+)/)?.[1] ?? 0);
    return na - nb || a.localeCompare(b);
  });
}

async function extractPptxText(arrayBuffer: ArrayBuffer): Promise<string> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(arrayBuffer);

  const slidePaths = sortNumericPaths(
    Object.keys(zip.files).filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
  );
  const notesPaths = sortNumericPaths(
    Object.keys(zip.files).filter((p) => /^ppt\/notesSlides\/notesSlide\d+\.xml$/i.test(p))
  );

  const parts: string[] = [];

  for (const slidePath of slidePaths) {
    const xml = await zip.files[slidePath].async('string');
    const slideNum = slidePath.match(/slide(\d+)\.xml/i)?.[1] ?? '?';
    const textRuns = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)).map((m) =>
      decodeXmlEntities(m[1]).trim()
    );
    const line = textRuns.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    if (line) {
      parts.push(`## Slide ${slideNum}\n${line}`);
    }
  }

  for (const notePath of notesPaths) {
    const xml = await zip.files[notePath].async('string');
    const noteNum = notePath.match(/notesSlide(\d+)\.xml/i)?.[1] ?? '?';
    const textRuns = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)).map((m) =>
      decodeXmlEntities(m[1]).trim()
    );
    const line = textRuns
      .filter((t) => Boolean(t) && t !== noteNum)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (line) {
      parts.push(`> Speaker Notes (Slide ${noteNum}): ${line}`);
    }
  }

  return parts.join('\n\n');
}

async function extractOpenDocumentText(arrayBuffer: ArrayBuffer): Promise<string> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(arrayBuffer);
  const contentFile = zip.files['content.xml'];
  if (!contentFile) return '';
  const xml = await contentFile.async('string');
  return decodeXmlEntities(
    xml
      .replace(/<text:line-break\s*\/>/gi, '\n')
      .replace(/<text:tab\s*\/>/gi, '\t')
      .replace(/<\/(text:p|text:h|table:table-row|draw:page)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

async function extractEpubText(arrayBuffer: ArrayBuffer): Promise<string> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(arrayBuffer);
  const chapterPaths = Object.keys(zip.files)
    .filter((p) => /\.(xhtml|html|htm)$/i.test(p) && !p.toLowerCase().includes('toc.'))
    .sort((a, b) => a.localeCompare(b));

  const sections: string[] = [];
  let runningLength = 0;

  for (const path of chapterPaths) {
    const html = await zip.files[path].async('string');
    const clean = stripHtmlToText(html);
    if (clean) {
      sections.push(clean);
      runningLength += clean.length;
      if (runningLength >= MAX_EXTRACTED_CHARS) break;
    }
  }
  return sections.join('\n\n');
}

async function extractSpreadsheetText(arrayBuffer: ArrayBuffer, ext: string): Promise<string> {
  if (ext === '.csv' || ext === '.tsv') {
    return new TextDecoder('utf-8', { fatal: false }).decode(arrayBuffer);
  }
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  const parts: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false }).trim();
    if (csv) {
      parts.push(`## Sheet: ${sheetName}\n${csv}`);
    }
  }
  return parts.join('\n\n');
}

async function extractDocxText(arrayBuffer: ArrayBuffer): Promise<string> {
  const mammoth = await import('mammoth');
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value.trim();
}

export async function extractDocumentTextFromBlob(
  blob: Blob,
  fileName: string,
  mimeType = ''
): Promise<ExtractedDocumentResult> {
  const ext = getFileExtension(fileName);
  const category = classifyDocument(fileName, mimeType);

  if (category === 'pdf') {
    return { text: '', previewNote: 'Rendered directly as PDF.' };
  }

  if (category === 'image' && ext !== '.svg' && mimeType.toLowerCase() !== 'image/svg+xml') {
    return { text: '', previewNote: 'Rendered directly as image.' };
  }

  try {
    if (ext === '.docx') {
      const text = await extractDocxText(await blob.arrayBuffer());
      return { text: truncateCleanly(text) };
    }

    if (ext === '.pptx') {
      const text = await extractPptxText(await blob.arrayBuffer());
      return { text: truncateCleanly(text) };
    }

    if (ext === '.xlsx' || ext === '.xls' || ext === '.ods' || ext === '.csv' || ext === '.tsv') {
      const text = await extractSpreadsheetText(await blob.arrayBuffer(), ext);
      return { text: truncateCleanly(text) };
    }

    if (ext === '.odt' || ext === '.odp') {
      const text = await extractOpenDocumentText(await blob.arrayBuffer());
      return { text: truncateCleanly(text) };
    }

    if (ext === '.epub') {
      const text = await extractEpubText(await blob.arrayBuffer());
      return { text: truncateCleanly(text) };
    }

    if (ext === '.rtf') {
      const raw = await blob.text();
      return { text: truncateCleanly(stripRtfToText(raw)) };
    }

    if (ext === '.html' || ext === '.htm') {
      const raw = await blob.text();
      return { text: truncateCleanly(stripHtmlToText(raw)) };
    }

    if (ext === '.doc' || ext === '.ppt') {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const extracted = extractBestEffortBinaryText(bytes);
      return {
        text: truncateCleanly(extracted),
        previewNote:
          'Legacy binary Office file (.doc/.ppt). Text extraction is best-effort — save as .docx/.pptx for full fidelity.',
      };
    }

    // Plain text, Markdown, JSON, XML, YAML, LaTeX, SRT/VTT, LOG, SVG
    const rawText = await blob.text();
    return { text: truncateCleanly(rawText) };
  } catch (err) {
    return {
      text: '',
      previewNote:
        err instanceof Error
          ? `Could not extract text automatically: ${err.message}`
          : 'Could not extract text from this file.',
    };
  }
}
