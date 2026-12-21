import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  classifyDocument,
  decodeXmlEntities,
  extractBestEffortBinaryText,
  getFileExtension,
  isDirectlySentAsBinary,
  stripHtmlToText,
  stripRtfToText,
  SUPPORTED_FORMATS_SUMMARY,
} from './src/utils/documentFormats.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const portArgIndex = process.argv.findIndex((arg) => arg === '--port');
const cliPort =
  portArgIndex !== -1 && process.argv[portArgIndex + 1]
    ? Number(process.argv[portArgIndex + 1])
    : NaN;
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : Number(process.env.PORT || 3000);
const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function clampCount(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const rawMessage =
    error instanceof Error ? error.message : 'Unable to reach the AI study assistant right now.';
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('api key')
  ) {
    return {
      status: 403,
      message:
        'The AI service key is missing or invalid. Please check your key in Settings > Secrets or GEMINI_API_KEY in environment variables.',
    };
  }

  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'The AI request quota is temporarily reached. Please wait a moment and try again, or review your key in Settings > Secrets.',
    };
  }

  if (lower.includes('not_found') || (lower.includes('model') && (lower.includes('supported') || lower.includes('invalid')))) {
    return {
      status: 400,
      message: `The configured Gemini model (${MODEL_NAME}) is not available or unsupported for this operation. Verify GEMINI_MODEL in your environment variables.`,
    };
  }

  return {
    status: 502,
    message: rawMessage.slice(0, 320),
  };
}

async function runWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const retryable =
        msg.includes('503') || msg.includes('500') || msg.includes('timeout') || msg.includes('econnreset');
      if (!retryable || attempt === maxAttempts) break;
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: '16mb' }));
app.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
  if (err && typeof err === 'object' && 'status' in err) {
    const status = Number((err as { status?: number }).status);
    if (status === 413) {
      res.status(413).json({
        error: 'Uploaded document is too large for server analysis (max ~12 MB raw file). Try a smaller PDF or split it into chapters.',
      });
      return;
    }
    if (status === 400) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
  }
  next(err);
});

// Health & availability endpoint (never exposes secrets)
app.get('/api/ai/status', (_req: Request, res: Response) => {
  res.json({
    available: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: MODEL_NAME,
  });
});

// 1. Multi-turn AI Tutor grounded in student's notes/subjects/weak topics
app.post('/api/ai/tutor', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const messages = rawMessages
    .slice(-16)
    .map((m) => {
      const item = (m ?? {}) as Record<string, unknown>;
      const role = item.role === 'assistant' ? 'assistant' : 'user';
      const content = clampString(item.content, 4000);
      return content ? { role, content } : null;
    })
    .filter((m): m is { role: 'user' | 'assistant'; content: string } => m !== null);

  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    res.status(400).json({ error: 'Please enter a study question to ask the tutor.' });
    return;
  }

  const subject = clampString(body.subject, 120);
  const chapter = clampString(body.chapter, 160);
  const noteTitle = clampString(body.noteTitle, 200);
  const noteContent = clampString(body.noteContent, 16000);
  const weakTopics = Array.isArray(body.weakTopics)
    ? body.weakTopics.slice(0, 10).map((t) => clampString(t, 120)).filter(Boolean)
    : [];
  const examContext = clampString(body.examContext, 500);

  const contextLines: string[] = [];
  if (subject) contextLines.push(`Subject: ${subject}`);
  if (chapter) contextLines.push(`Chapter / Topic: ${chapter}`);
  if (examContext) contextLines.push(`Upcoming Exam Context: ${examContext}`);
  if (weakTopics.length > 0) contextLines.push(`Student's Weak Topics: ${weakTopics.join(', ')}`);
  if (noteContent) {
    contextLines.push(
      `Student's Study Note ("${noteTitle || 'Selected Note'}"):\n---\n${noteContent}\n---`
    );
  }

  const systemInstruction = [
    'You are StudySprint Tutor, a warm, crystal-clear personal academic tutor.',
    'Explain concepts step by step using clean formatting (short paragraphs, bullet points, worked examples, and quick check questions when helpful).',
    'Never invent facts or pretend something came from the student note if it is not in the note.',
    noteContent
      ? 'When answering from the attached student note, clearly distinguish points "From your note:" vs "General explanation:".'
      : 'No note is attached, so provide clear, accurate general academic explanations tailored to the student level.',
    'Keep answers concise, focused, and encouraging—ideal for quick active revision.',
    contextLines.length > 0 ? `\nCurrent Study Context:\n${contextLines.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const inputBlocks = messages.map((m) =>
    m.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.content }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content }] }
  );

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: inputBlocks,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'The tutor returned an empty response. Please try again.' });
      return;
    }

    res.json({ reply, usedNote: Boolean(noteContent) });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

const ALL_QUIZ_FORMATS = [
  'mcq',
  'multi-select',
  'true-false',
  'recall',
  'fill-blank',
  'numeric',
  'matching',
  'ordering',
  'assertion-reason',
] as const;

type ServerQuizFormat = (typeof ALL_QUIZ_FORMATS)[number];

const DEFAULT_ASSERTION_OPTIONS = [
  'Both Assertion (A) and Reason (R) are true, and R is the correct explanation of A',
  'Both Assertion (A) and Reason (R) are true, but R is NOT the correct explanation of A',
  'Assertion (A) is true, but Reason (R) is false',
  'Assertion (A) is false, but Reason (R) is true',
];

const QUIZ_QUESTION_JSON_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      format: {
        type: 'string',
        description:
          'One of: "mcq", "multi-select", "true-false", "fill-blank", "numeric", "matching", "ordering", "assertion-reason", "recall".',
      },
      topic: { type: 'string', description: 'Specific subtopic name.' },
      prompt: { type: 'string', description: 'Clear question stem.' },
      options: {
        type: 'array',
        items: { type: 'string' },
        description: 'Choices for mcq, multi-select, true-false, or assertion-reason.',
      },
      correctOptionIndex: {
        type: 'integer',
        description: '0-based correct index for mcq, true-false, or assertion-reason.',
      },
      correctOptionIndices: {
        type: 'array',
        items: { type: 'integer' },
        description: 'Array of 0-based correct indices for multi-select.',
      },
      acceptedAnswers: {
        type: 'array',
        items: { type: 'string' },
        description: 'Accepted short strings for fill-blank.',
      },
      numericAnswer: {
        type: 'number',
        description: 'Exact number for numeric format.',
      },
      numericTolerance: {
        type: 'number',
        description: 'Allowed +/- tolerance for numeric format.',
      },
      matchingPairs: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            left: { type: 'string' },
            right: { type: 'string' },
          },
          required: ['left', 'right'],
        },
        description: '3-5 left/right pairs for matching format.',
      },
      orderingItems: {
        type: 'array',
        items: { type: 'string' },
        description: '3-6 steps in exact correct order for ordering format.',
      },
      assertionText: {
        type: 'string',
        description: 'Assertion (A) statement for assertion-reason.',
      },
      reasonText: {
        type: 'string',
        description: 'Reason (R) statement for assertion-reason.',
      },
      expectedAnswer: {
        type: 'string',
        description: 'Concise canonical expected answer summary.',
      },
      explanation: {
        type: 'string',
        description: 'Concise explanation of why the answer is correct.',
      },
    },
    required: ['format', 'topic', 'prompt', 'expectedAnswer', 'explanation'],
  },
} as const;

function sanitizeGeneratedQuizItem(
  item: Record<string, unknown>,
  defaults: {
    subject: string;
    fallbackTopic: string;
    difficulty: 'easy' | 'medium' | 'hard';
    forcedFormat?: ServerQuizFormat;
  }
) {
  const requestedFmt =
    defaults.forcedFormat ??
    (typeof item.format === 'string' &&
    (ALL_QUIZ_FORMATS as readonly string[]).includes(item.format)
      ? (item.format as ServerQuizFormat)
      : 'mcq');

  const promptText = clampString(item.prompt, 1200);
  const rawExpected = clampString(item.expectedAnswer, 1200);
  if (!promptText) return null;

  const baseTopic = clampString(item.topic, 120) || defaults.fallbackTopic || defaults.subject;
  const explanation = clampString(item.explanation, 1000);
  const rawOptions = Array.isArray(item.options)
    ? item.options.map((o) => clampString(o, 400)).filter(Boolean).slice(0, 6)
    : [];

  if (requestedFmt === 'true-false') {
    const tfOpts = ['True', 'False'];
    let idx = Number(item.correctOptionIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx > 1) {
      idx = rawExpected.toLowerCase().includes('false') ? 1 : 0;
    }
    return {
      subject: defaults.subject,
      topic: baseTopic,
      format: 'true-false' as const,
      prompt: promptText,
      options: tfOpts,
      correctOptionIndex: idx,
      expectedAnswer: tfOpts[idx],
      explanation,
      difficulty: defaults.difficulty,
    };
  }

  if (requestedFmt === 'assertion-reason') {
    const assertionText = clampString(item.assertionText, 600);
    const reasonText = clampString(item.reasonText, 600);
    const arOptions = rawOptions.length >= 2 ? rawOptions.slice(0, 4) : DEFAULT_ASSERTION_OPTIONS;
    const idx = Number.isInteger(item.correctOptionIndex)
      ? Math.max(0, Math.min(arOptions.length - 1, Number(item.correctOptionIndex)))
      : 0;
    return {
      subject: defaults.subject,
      topic: baseTopic,
      format: 'assertion-reason' as const,
      prompt: promptText,
      assertionText: assertionText || promptText,
      reasonText: reasonText || rawExpected || 'Evaluate the logical relationship.',
      options: arOptions,
      correctOptionIndex: idx,
      expectedAnswer: arOptions[idx] || rawExpected,
      explanation,
      difficulty: defaults.difficulty,
    };
  }

  if (requestedFmt === 'multi-select' && rawOptions.length >= 2) {
    const validIndices = Array.isArray(item.correctOptionIndices)
      ? Array.from(
          new Set(
            item.correctOptionIndices
              .map((n) => Number(n))
              .filter((n) => Number.isInteger(n) && n >= 0 && n < rawOptions.length)
          )
        ).sort((a, b) => a - b)
      : [0];
    const indices = validIndices.length > 0 ? validIndices : [0];
    return {
      subject: defaults.subject,
      topic: baseTopic,
      format: 'multi-select' as const,
      prompt: promptText,
      options: rawOptions,
      correctOptionIndex: indices[0],
      correctOptionIndices: indices,
      expectedAnswer: indices.map((i) => rawOptions[i]).join(', ') || rawExpected,
      explanation,
      difficulty: defaults.difficulty,
    };
  }

  if (requestedFmt === 'fill-blank') {
    const accepted = Array.isArray(item.acceptedAnswers)
      ? Array.from(
          new Set(
            [rawExpected, ...item.acceptedAnswers.map((a) => clampString(a, 240))].filter(Boolean)
          )
        ).slice(0, 6)
      : rawExpected
        ? [rawExpected]
        : [];
    if (accepted.length === 0) return null;
    return {
      subject: defaults.subject,
      topic: baseTopic,
      format: 'fill-blank' as const,
      prompt: promptText,
      acceptedAnswers: accepted,
      expectedAnswer: accepted[0],
      explanation,
      difficulty: defaults.difficulty,
    };
  }

  if (requestedFmt === 'numeric') {
    const numVal =
      typeof item.numericAnswer === 'number' && Number.isFinite(item.numericAnswer)
        ? item.numericAnswer
        : Number(rawExpected);
    if (Number.isFinite(numVal)) {
      const tolRaw = Number(item.numericTolerance);
      const numericTolerance =
        Number.isFinite(tolRaw) && tolRaw >= 0 && tolRaw <= 1000 ? tolRaw : 0.01;
      return {
        subject: defaults.subject,
        topic: baseTopic,
        format: 'numeric' as const,
        prompt: promptText,
        numericAnswer: numVal,
        numericTolerance,
        expectedAnswer: String(numVal),
        explanation,
        difficulty: defaults.difficulty,
      };
    }
  }

  if (requestedFmt === 'matching' && Array.isArray(item.matchingPairs)) {
    const pairs = item.matchingPairs
      .map((p) => {
        const obj = (p ?? {}) as Record<string, unknown>;
        const left = clampString(obj.left, 240);
        const right = clampString(obj.right, 240);
        return left && right ? { left, right } : null;
      })
      .filter((p): p is { left: string; right: string } => p !== null)
      .slice(0, 6);
    if (pairs.length >= 2) {
      return {
        subject: defaults.subject,
        topic: baseTopic,
        format: 'matching' as const,
        prompt: promptText,
        matchingPairs: pairs,
        expectedAnswer: pairs.map((p) => `${p.left} -> ${p.right}`).join('; '),
        explanation,
        difficulty: defaults.difficulty,
      };
    }
  }

  if (requestedFmt === 'ordering' && Array.isArray(item.orderingItems)) {
    const steps = item.orderingItems
      .map((s) => clampString(s, 320))
      .filter(Boolean)
      .slice(0, 8);
    if (steps.length >= 2) {
      return {
        subject: defaults.subject,
        topic: baseTopic,
        format: 'ordering' as const,
        prompt: promptText,
        orderingItems: steps,
        expectedAnswer: steps.join(' -> '),
        explanation,
        difficulty: defaults.difficulty,
      };
    }
  }

  if (requestedFmt === 'mcq' && rawOptions.length >= 2) {
    const idx = Number.isInteger(item.correctOptionIndex)
      ? Math.max(0, Math.min(rawOptions.length - 1, Number(item.correctOptionIndex)))
      : 0;
    return {
      subject: defaults.subject,
      topic: baseTopic,
      format: 'mcq' as const,
      prompt: promptText,
      options: rawOptions,
      correctOptionIndex: idx,
      expectedAnswer: rawOptions[idx] || rawExpected,
      explanation,
      difficulty: defaults.difficulty,
    };
  }

  if (!rawExpected) return null;
  return {
    subject: defaults.subject,
    topic: baseTopic,
    format: 'recall' as const,
    prompt: promptText,
    expectedAnswer: rawExpected,
    explanation,
    difficulty: defaults.difficulty,
  };
}

function getFormatGenerationInstruction(format: string): string {
  switch (format) {
    case 'mcq':
      return 'Generate only "mcq" questions with 4 distinct options and a valid correctOptionIndex (0-3).';
    case 'multi-select':
      return 'Generate only "multi-select" questions with 4-5 distinct options and correctOptionIndices containing 2-3 valid 0-based indices.';
    case 'true-false':
      return 'Generate only "true-false" questions where options is ["True", "False"] and correctOptionIndex is 0 (True) or 1 (False).';
    case 'fill-blank':
      return 'Generate only "fill-blank" questions containing a "_____" blank in the prompt, expectedAnswer, and 1-3 synonyms in acceptedAnswers.';
    case 'numeric':
      return 'Generate only "numeric" calculation questions with an exact numericAnswer number and appropriate numericTolerance (e.g. 0.01 or 0).';
    case 'matching':
      return 'Generate only "matching" questions with 3-4 matchingPairs ({left, right}).';
    case 'ordering':
      return 'Generate only "ordering" questions with 3-5 orderingItems listed in their exact correct chronological or logical sequence.';
    case 'assertion-reason':
      return 'Generate only "assertion-reason" questions with clear assertionText, reasonText, standard 4 assertion-reason options, and correctOptionIndex (0-3).';
    case 'recall':
      return 'Generate only active recall ("recall") questions with concise expectedAnswer and empty options array.';
    default:
      return 'Mix formats across the 9 exam formats ("mcq", "multi-select", "true-false", "fill-blank", "numeric", "matching", "ordering", "assertion-reason", "recall") with all required format-specific fields populated cleanly.';
  }
}

// 2. Generate structured quiz questions across all 9 exam formats
app.post('/api/ai/generate-quiz', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const subject = clampString(body.subject, 120) || 'General';
  const topic = clampString(body.topic, 160);
  const sourceText = clampString(body.sourceText, 18000);
  const rawFormat = typeof body.format === 'string' ? body.format : 'mcq';
  const format =
    rawFormat === 'mixed' || (ALL_QUIZ_FORMATS as readonly string[]).includes(rawFormat)
      ? rawFormat
      : 'mcq';
  const difficulty =
    body.difficulty === 'easy' || body.difficulty === 'hard' ? body.difficulty : 'medium';
  const count = clampCount(body.count, 2, 10, 5);

  if (!topic && !sourceText) {
    res.status(400).json({ error: 'Provide a topic or select a note to generate quiz questions.' });
    return;
  }

  const formatInstruction = getFormatGenerationInstruction(format);

  const prompt = [
    `Generate exactly ${count} high-quality ${difficulty}-difficulty study quiz questions.`,
    `Subject: ${subject}`,
    topic ? `Topic / Chapter: ${topic}` : '',
    formatInstruction,
    'Include a clear, concise 1-2 sentence explanation for each answer.',
    sourceText
      ? `Ground questions strictly in the study material below (do not invent unstated facts from this document):\n---\n${sourceText}\n---`
      : 'Use accurate standard academic curriculum knowledge for this topic.',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are an academic assessment designer. Return strictly valid JSON matching the requested schema.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: QUIZ_QUESTION_JSON_SCHEMA,
        },
      })
    );

    const rawJson = interaction.output_text?.trim() || '[]';
    const parsed = JSON.parse(rawJson) as Array<Record<string, unknown>>;
    if (!Array.isArray(parsed)) {
      res.status(502).json({ error: 'Could not parse generated quiz questions.' });
      return;
    }

    const forcedFormat =
      format !== 'mixed' ? (format as ServerQuizFormat) : undefined;

    const questions = parsed
      .slice(0, 10)
      .map((item) =>
        sanitizeGeneratedQuizItem(item, {
          subject,
          fallbackTopic: topic,
          difficulty,
          forcedFormat,
        })
      )
      .filter((q): q is NonNullable<typeof q> => q !== null);

    res.json({ questions });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3. Generate structured SM-2 flashcards from topic or note
app.post('/api/ai/generate-flashcards', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const subject = clampString(body.subject, 120) || 'General';
  const chapter = clampString(body.chapter, 160);
  const sourceText = clampString(body.sourceText, 18000);
  const count = clampCount(body.count, 2, 12, 6);

  if (!chapter && !sourceText) {
    res
      .status(400)
      .json({ error: 'Provide a chapter/topic or select a note to generate flashcards.' });
    return;
  }

  const prompt = [
    `Create exactly ${count} atomic spaced-repetition flashcards optimized for active recall (SM-2).`,
    `Subject: ${subject}`,
    chapter ? `Chapter / Topic: ${chapter}` : '',
    'Each card should test ONE clear concept, formula, definition, or cause-effect link.',
    'Keep fronts crisp and unambiguous; keep backs concise and accurate; add a short optional hint.',
    sourceText
      ? `Ground cards strictly in the study material below (do not invent unstated facts from this document):\n---\n${sourceText}\n---`
      : 'Use accurate standard academic curriculum knowledge for this topic.',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are an expert spaced-repetition card author. Return strictly valid JSON matching the requested schema.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                front: { type: 'string', description: 'Crisp recall prompt or question.' },
                back: { type: 'string', description: 'Concise, accurate answer.' },
                hint: { type: 'string', description: 'Short memory cue or hint.' },
              },
              required: ['front', 'back'],
            },
          },
        },
      })
    );

    const rawJson = interaction.output_text?.trim() || '[]';
    const parsed = JSON.parse(rawJson) as Array<Record<string, unknown>>;
    if (!Array.isArray(parsed)) {
      res.status(502).json({ error: 'Could not parse generated flashcards.' });
      return;
    }

    const cards = parsed
      .slice(0, 12)
      .map((item) => {
        const front = clampString(item.front, 1000);
        const back = clampString(item.back, 2000);
        if (!front || !back) return null;
        return {
          subject,
          chapter: chapter || 'General',
          front,
          back,
          hint: clampString(item.hint, 300) || undefined,
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);

    res.json({ cards });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 4. Multimodal PDF & Image Document Analyzer (summary / qa / flashcards / quiz)
app.post('/api/ai/analyze-document', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const fileName = clampString(body.fileName, 200) || 'document';
  const rawMimeType = clampString(body.mimeType, 100).toLowerCase();
  const rawBase64 = typeof body.base64Data === 'string' ? body.base64Data : '';
  const base64Data = rawBase64.includes(',') ? rawBase64.split(',').pop() || '' : rawBase64;
  const rawTextInput = clampString(body.textContent, 45000);
  const mode =
    body.mode === 'qa' || body.mode === 'flashcards' || body.mode === 'quiz'
      ? body.mode
      : 'summary';
  const question = clampString(body.question, 1000);
  const subject = clampString(body.subject, 120) || 'General';
  const chapter = clampString(body.chapter, 160);
  const count = clampCount(body.count, 2, 10, 6);

  const docCategory = classifyDocument(fileName, rawMimeType);
  const ext = getFileExtension(fileName);
  const sendAsBinary = isDirectlySentAsBinary(fileName, rawMimeType);
  const isPdf = docCategory === 'pdf';
  const isImage = sendAsBinary && docCategory === 'image';

  if (docCategory === 'unsupported') {
    res.status(400).json({
      error: `Unsupported file type. Supported formats: ${SUPPORTED_FORMATS_SUMMARY}.`,
    });
    return;
  }

  let extractedTextContent = rawTextInput;

  if (!sendAsBinary && !extractedTextContent && base64Data) {
    if (base64Data.length > 16 * 1024 * 1024) {
      res.status(413).json({ error: 'File payload exceeds the 12 MB limit for analysis.' });
      return;
    }
    try {
      const buffer = Buffer.from(base64Data, 'base64');
      if (ext === '.docx') {
        const mammoth = await import('mammoth');
        const result = await mammoth.extractRawText({ buffer });
        extractedTextContent = result.value.trim();
      } else if (ext === '.xlsx' || ext === '.xls' || ext === '.ods') {
        const XLSX = await import('xlsx');
        const workbook = XLSX.read(buffer, { type: 'buffer' });
        extractedTextContent = workbook.SheetNames.map((name) => {
          const sheet = workbook.Sheets[name];
          const csv = sheet ? XLSX.utils.sheet_to_csv(sheet, { blankrows: false }).trim() : '';
          return csv ? `## Sheet: ${name}\n${csv}` : '';
        })
          .filter(Boolean)
          .join('\n\n');
      } else if (ext === '.pptx') {
        const { default: JSZip } = await import('jszip');
        const zip = await JSZip.loadAsync(buffer);
        const slidePaths = Object.keys(zip.files)
          .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
          .sort((a, b) => Number(a.match(/\d+/)?.[0] ?? 0) - Number(b.match(/\d+/)?.[0] ?? 0));
        const parts: string[] = [];
        for (const p of slidePaths) {
          const xml = await zip.files[p].async('string');
          const slideNum = p.match(/slide(\d+)\.xml/i)?.[1] ?? '?';
          const textRuns = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)).map((m) =>
            decodeXmlEntities(m[1]).trim()
          );
          const line = textRuns.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
          if (line) parts.push(`## Slide ${slideNum}\n${line}`);
        }
        extractedTextContent = parts.join('\n\n');
      } else if (ext === '.odt' || ext === '.odp') {
        const { default: JSZip } = await import('jszip');
        const zip = await JSZip.loadAsync(buffer);
        const contentFile = zip.files['content.xml'];
        if (contentFile) {
          const xml = await contentFile.async('string');
          extractedTextContent = decodeXmlEntities(
            xml
              .replace(/<text:line-break\s*\/>/gi, '\n')
              .replace(/<text:tab\s*\/>/gi, '\t')
              .replace(/<\/(text:p|text:h|table:table-row|draw:page)>/gi, '\n')
              .replace(/<[^>]+>/g, ' ')
          )
            .replace(/[ \t]+\n/g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
        }
      } else if (ext === '.epub') {
        const { default: JSZip } = await import('jszip');
        const zip = await JSZip.loadAsync(buffer);
        const chapterPaths = Object.keys(zip.files)
          .filter((p) => /\.(xhtml|html|htm)$/i.test(p) && !p.toLowerCase().includes('toc.'))
          .sort();
        const parts: string[] = [];
        for (const p of chapterPaths) {
          const html = await zip.files[p].async('string');
          const clean = stripHtmlToText(html);
          if (clean) parts.push(clean);
          if (parts.join('\n\n').length >= 45000) break;
        }
        extractedTextContent = parts.join('\n\n');
      } else if (ext === '.rtf') {
        extractedTextContent = stripRtfToText(buffer.toString('utf8'));
      } else if (ext === '.html' || ext === '.htm') {
        extractedTextContent = stripHtmlToText(buffer.toString('utf8'));
      } else if (ext === '.doc' || ext === '.ppt') {
        extractedTextContent = extractBestEffortBinaryText(new Uint8Array(buffer));
      } else {
        extractedTextContent = buffer.toString('utf8');
      }
      extractedTextContent = extractedTextContent.trim().slice(0, 45000);
    } catch {
      extractedTextContent = '';
    }
  }

  if (!sendAsBinary && !extractedTextContent) {
    res.status(400).json({
      error:
        ext === '.doc' || ext === '.ppt'
          ? 'Could not extract readable text from this legacy Office file. Please re-save it as .docx or .pptx and try again.'
          : 'The uploaded document appears to be empty or unreadable.',
    });
    return;
  }

  if (sendAsBinary && !base64Data) {
    res.status(400).json({ error: 'Please provide a valid PDF or image file to analyze.' });
    return;
  }

  if (sendAsBinary && base64Data.length > 16 * 1024 * 1024) {
    res.status(413).json({ error: 'File payload exceeds the 12 MB limit for analysis.' });
    return;
  }

  const effectiveMime = isPdf ? 'application/pdf' : rawMimeType || 'image/png';
  const blockType = !sendAsBinary ? 'text' : isPdf ? 'document' : 'image';
  const mediaBlock = !sendAsBinary
    ? {
        type: 'text' as const,
        text: `Document Content ("${fileName}"):\n---\n${extractedTextContent}\n---`,
      }
    : blockType === 'document'
      ? { type: 'document' as const, mime_type: effectiveMime, data: base64Data }
      : { type: 'image' as const, mime_type: effectiveMime, data: base64Data };

  const docKindLabel =
    docCategory === 'pdf'
      ? 'PDF document'
      : docCategory === 'image' && isImage
        ? 'image'
        : docCategory === 'word'
          ? 'Word / rich document'
          : docCategory === 'spreadsheet'
            ? 'spreadsheet'
            : docCategory === 'presentation'
              ? 'presentation slides'
              : 'text document';

  try {
    if (mode === 'summary' || mode === 'qa') {
      const textPrompt =
        mode === 'qa'
          ? `Answer the student's question using the attached ${docKindLabel} ("${fileName}"):\n\nQuestion: ${question || 'Explain the main concepts shown here.'}\n\nDistinguish clearly between facts "From the document:" and any "General explanation:". Never invent details not present in the file.`
          : `Create a structured, exam-ready study summary of the attached ${docKindLabel} ("${fileName}").\nInclude:\n- **Key Overview** (2-3 sentences)\n- **Core Concepts & Definitions** (concise bullet points)\n- **Formulas / Dates / Rules to Memorize** (if present)\n- **Quick Revision Checklist**\n\nOnly summarize information actually present in the file; do not invent missing facts.`;

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          input: [mediaBlock, { type: 'text' as const, text: textPrompt }],
          system_instruction:
            'You are StudySprint Document Analyst. Extract accurate, well-structured study notes directly from the uploaded material.',
          generation_config: { thinking_level: 'low' },
          store: false,
        })
      );

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: 'Could not extract readable text from this document.' });
        return;
      }
      res.json({ mode, text, fileName });
      return;
    }

    if (mode === 'flashcards') {
      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          input: [
            mediaBlock,
            {
              type: 'text' as const,
              text: `Create exactly ${count} concise SM-2 flashcards strictly grounded in "${fileName}". Subject: ${subject}. ${chapter ? `Chapter: ${chapter}.` : ''} Do not invent facts outside the file.`,
            },
          ],
          system_instruction:
            'You are an expert spaced-repetition flashcard author. Return strictly valid JSON matching the schema.',
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  front: { type: 'string' },
                  back: { type: 'string' },
                  hint: { type: 'string' },
                },
                required: ['front', 'back'],
              },
            },
          },
        })
      );
      const parsed = JSON.parse(interaction.output_text?.trim() || '[]') as Array<
        Record<string, unknown>
      >;
      const cards = (Array.isArray(parsed) ? parsed : [])
        .slice(0, 12)
        .map((c) => {
          const front = clampString(c.front, 1000);
          const back = clampString(c.back, 2000);
          if (!front || !back) return null;
          return {
            subject,
            chapter: chapter || fileName.replace(/\.[^.]+$/, ''),
            front,
            back,
            hint: clampString(c.hint, 300) || undefined,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      res.json({ mode, cards, fileName });
      return;
    }

    // mode === 'quiz'
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: [
          mediaBlock,
          {
            type: 'text' as const,
            text: `Generate exactly ${count} multiple-choice quiz questions strictly grounded in "${fileName}". Subject: ${subject}. ${chapter ? `Chapter: ${chapter}.` : ''} Each MCQ must have 4 options and a concise explanation.`,
          },
        ],
        system_instruction:
          'You are an academic assessment designer. Return strictly valid JSON matching the schema.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                topic: { type: 'string' },
                prompt: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                correctOptionIndex: { type: 'integer' },
                expectedAnswer: { type: 'string' },
                explanation: { type: 'string' },
              },
              required: ['topic', 'prompt', 'options', 'correctOptionIndex', 'expectedAnswer'],
            },
          },
        },
      })
    );
    const parsed = JSON.parse(interaction.output_text?.trim() || '[]') as Array<
      Record<string, unknown>
    >;
    const questions = (Array.isArray(parsed) ? parsed : [])
      .slice(0, 10)
      .map((item) => {
        const promptText = clampString(item.prompt, 1200);
        const options = Array.isArray(item.options)
          ? item.options.map((o) => clampString(o, 400)).filter(Boolean).slice(0, 4)
          : [];
        if (!promptText || options.length < 2) return null;
        const idx = Number.isInteger(item.correctOptionIndex)
          ? Math.max(0, Math.min(options.length - 1, Number(item.correctOptionIndex)))
          : 0;
        return {
          subject,
          topic: clampString(item.topic, 120) || chapter || subject,
          format: 'mcq' as const,
          prompt: promptText,
          options,
          correctOptionIndex: idx,
          expectedAnswer: options[idx] || clampString(item.expectedAnswer, 600),
          explanation: clampString(item.explanation, 1000),
          difficulty: 'medium' as const,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    res.json({ mode, questions, fileName });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 5. AI Wrong-Answer Coach for Quiz Studio & Mock Exam results
app.post('/api/ai/explain-mistakes', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawList = Array.isArray(body.wrongAnswers) ? body.wrongAnswers : [];
  const wrongAnswers = rawList
    .slice(0, 12)
    .map((item) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      const prompt = clampString(obj.prompt, 800);
      if (!prompt) return null;
      return {
        questionId: clampString(obj.questionId, 128),
        subject: clampString(obj.subject, 100),
        topic: clampString(obj.topic, 120),
        prompt,
        userAnswer: clampString(obj.userAnswer, 500) || '(No answer submitted)',
        expectedAnswer: clampString(obj.expectedAnswer, 500),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (wrongAnswers.length === 0) {
    res.status(400).json({ error: 'No incorrect answers were provided to analyze.' });
    return;
  }

  const prompt = [
    'Analyze each missed exam/quiz question below and coach the student kindly and clearly.',
    'For every item, return:',
    '- whyWrong: concise diagnosis of the likely misconception',
    '- keyConcept: crisp explanation of the correct concept',
    '- memoryTip: one short tip or study action to remember it next time',
    JSON.stringify(wrongAnswers, null, 2),
  ].join('\n\n');

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are an empathetic academic exam coach. Return strictly valid JSON array matching the schema in the exact same order.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                questionId: { type: 'string' },
                topic: { type: 'string' },
                whyWrong: { type: 'string' },
                keyConcept: { type: 'string' },
                memoryTip: { type: 'string' },
              },
              required: ['topic', 'whyWrong', 'keyConcept', 'memoryTip'],
            },
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text?.trim() || '[]') as Array<
      Record<string, unknown>
    >;
    const coaching = (Array.isArray(parsed) ? parsed : []).map((item, idx) => ({
      questionId: clampString(item.questionId, 128) || wrongAnswers[idx]?.questionId || `${idx}`,
      topic: clampString(item.topic, 120) || wrongAnswers[idx]?.topic || 'Concept',
      whyWrong: clampString(item.whyWrong, 800),
      keyConcept: clampString(item.keyConcept, 1000),
      memoryTip: clampString(item.memoryTip, 500),
    }));

    res.json({ coaching });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 6. Full Mock Exam Paper Generator from exam syllabus chapters (9-format aware)
app.post('/api/ai/generate-mock-exam', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const examName = clampString(body.examName, 160) || 'Mock Examination';
  const subject = clampString(body.subject, 120) || 'General';
  const chapters = Array.isArray(body.chapters)
    ? body.chapters.slice(0, 20).map((c) => clampString(c, 140)).filter(Boolean)
    : [];
  const questionCount = clampCount(body.questionCount, 3, 15, 8);
  const difficulty =
    body.difficulty === 'easy' || body.difficulty === 'hard' ? body.difficulty : 'medium';

  const prompt = [
    `Create a balanced ${questionCount}-question timed mock exam paper for "${examName}".`,
    `Subject: ${subject}`,
    `Difficulty: ${difficulty}`,
    chapters.length > 0
      ? `Cover these syllabus chapters evenly: ${chapters.join(', ')}.`
      : 'Cover core foundational and exam-level topics for this subject.',
    'Vary formats cleanly across realistic exam styles: "mcq", "multi-select", "true-false", "fill-blank", "numeric" (when mathematical/quantitative), "assertion-reason", "matching", "ordering", and 1-2 short "recall" questions. Populate all format-specific fields accurately.',
    'Include a clear explanation for every answer.',
  ].join('\n\n');

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are an experienced school/university examiner. Return strictly valid JSON array matching the schema.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: QUIZ_QUESTION_JSON_SCHEMA,
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text?.trim() || '[]') as Array<
      Record<string, unknown>
    >;
    const questions = (Array.isArray(parsed) ? parsed : [])
      .slice(0, 15)
      .map((item) =>
        sanitizeGeneratedQuizItem(item, {
          subject,
          fallbackTopic: chapters[0] || subject,
          difficulty,
        })
      )
      .filter((x): x is NonNullable<typeof x> => x !== null);

    res.json({ questions });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 7. AI Weekly Study Schedule Builder (creates study + break blocks)
app.post('/api/ai/suggest-schedule', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const availableHoursPerDay = clampCount(body.availableHoursPerDay, 1, 8, 2);
  const startHour = clampCount(body.startHour, 6, 20, 16);
  const exams = Array.isArray(body.exams) ? body.exams.slice(0, 10) : [];
  const chapters = Array.isArray(body.chapters) ? body.chapters.slice(0, 25) : [];
  const weakTopics = Array.isArray(body.weakTopics) ? body.weakTopics.slice(0, 10) : [];
  const subjects = Array.isArray(body.subjects)
    ? body.subjects.slice(0, 12).map((s) => clampString(s, 100)).filter(Boolean)
    : ['Mathematics', 'Science'];

  const prompt = [
    `Build a realistic weekly study schedule (days 0=Sun through 6=Sat) with ~${availableHoursPerDay}h/day starting around ${String(startHour).padStart(2, '0')}:00.`,
    `Active subjects: ${subjects.join(', ')}`,
    exams.length > 0 ? `Upcoming exams: ${JSON.stringify(exams)}` : '',
    chapters.length > 0 ? `Priority chapters: ${JSON.stringify(chapters)}` : '',
    weakTopics.length > 0 ? `Weak quiz topics: ${JSON.stringify(weakTopics)}` : '',
    'Include 10-15 focused study blocks (30-60 min each) AND 3-5 short break blocks (10-15 min, blockType: "break").',
    'Assign priority: "high" for urgent exam/weak topics, "medium" for steady progress, "low" for breaks or review.',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are a smart academic study planner. Return strictly valid JSON array of study and break blocks matching the schema.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                dayOfWeek: { type: 'integer', description: '0=Sun, 1=Mon ... 6=Sat' },
                startTime: { type: 'string', description: 'HH:mm 24-hour format' },
                durationMinutes: { type: 'integer' },
                subject: { type: 'string' },
                topic: { type: 'string' },
                priority: { type: 'string', description: '"high", "medium", or "low"' },
                blockType: { type: 'string', description: '"study" or "break"' },
              },
              required: ['dayOfWeek', 'startTime', 'durationMinutes', 'subject', 'topic'],
            },
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text?.trim() || '[]') as Array<
      Record<string, unknown>
    >;
    const blocks = (Array.isArray(parsed) ? parsed : [])
      .slice(0, 20)
      .map((item) => {
        const dow = clampCount(item.dayOfWeek, 0, 6, 1);
        const rawTime = clampString(item.startTime, 10);
        const validTime = /^\d{1,2}:\d{2}$/.test(rawTime)
          ? rawTime
              .split(':')
              .map((p) => p.padStart(2, '0'))
              .join(':')
          : `${String(startHour).padStart(2, '0')}:00`;
        const blockType = item.blockType === 'break' ? 'break' : 'study';
        const priority =
          item.priority === 'high' || item.priority === 'low' ? item.priority : 'medium';
        return {
          dayOfWeek: dow,
          startTime: validTime,
          durationMinutes: clampCount(item.durationMinutes, 10, 180, blockType === 'break' ? 15 : 45),
          subject: blockType === 'break' ? 'Break' : clampString(item.subject, 100) || subjects[0],
          topic: clampString(item.topic, 180) || (blockType === 'break' ? 'Recharge & Stretch' : 'Focused Review'),
          priority,
          blockType,
        };
      });

    res.json({ blocks });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 9. Weakness-Driven Daily Study Briefing
app.post('/api/ai/daily-briefing', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const exams = Array.isArray(body.exams) ? body.exams.slice(0, 6) : [];
  const weakTopics = Array.isArray(body.weakTopics) ? body.weakTopics.slice(0, 8) : [];
  const dueFlashcardsCount = clampCount(body.dueFlashcardsCount, 0, 10000, 0);
  const recentHours = Math.max(0, Math.min(200, Number(body.recentHours) || 0));
  const weeklyGoalHours = Math.max(1, Math.min(168, Number(body.weeklyGoalHours) || 10));
  const subjects = Array.isArray(body.subjects)
    ? body.subjects.map((s) => clampString(s, 60)).filter(Boolean).slice(0, 12)
    : [];

  const prompt = [
    'Generate a concise, encouraging, high-impact daily study briefing for a student.',
    `Weekly progress: ${recentHours.toFixed(1)}h / ${weeklyGoalHours}h goal.`,
    `Flashcards due today: ${dueFlashcardsCount}.`,
    subjects.length ? `Active subjects: ${subjects.join(', ')}.` : '',
    exams.length ? `Upcoming exams: ${JSON.stringify(exams)}.` : 'No upcoming exams listed.',
    weakTopics.length ? `Weak quiz topics: ${JSON.stringify(weakTopics)}.` : 'No weak quiz topics flagged yet.',
    'Return JSON with headline, focusPriority, briefingMarkdown (3-5 short bullet points max), and actionItems (3 concrete tasks with title, subject, durationMinutes, reason).',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are a concise, motivating academic coach. Ground every recommendation in the student data provided. Return strictly valid JSON.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              focusPriority: { type: 'string' },
              briefingMarkdown: { type: 'string' },
              actionItems: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    subject: { type: 'string' },
                    durationMinutes: { type: 'integer' },
                    reason: { type: 'string' },
                  },
                  required: ['title', 'subject', 'durationMinutes', 'reason'],
                },
              },
            },
            required: ['headline', 'focusPriority', 'briefingMarkdown', 'actionItems'],
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as Record<string, unknown>;
    const rawItems = Array.isArray(parsed.actionItems) ? parsed.actionItems : [];
    res.json({
      headline: clampString(parsed.headline, 160) || 'Today’s Focused Study Briefing',
      focusPriority: clampString(parsed.focusPriority, 120) || 'Consistent progress',
      briefingMarkdown: clampString(parsed.briefingMarkdown, 4000) || '- Review your due flashcards and pick one focused topic block today.',
      actionItems: rawItems.slice(0, 5).map((item) => {
        const rec = (item ?? {}) as Record<string, unknown>;
        return {
          title: clampString(rec.title, 120) || 'Focused review block',
          subject: clampString(rec.subject, 80) || subjects[0] || 'General',
          durationMinutes: clampCount(rec.durationMinutes, 10, 120, 30),
          reason: clampString(rec.reason, 200) || 'Builds retention on priority material',
        };
      }),
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 9b. AI Weekly Study Insights Report (trends & focus distribution)
app.post('/api/ai/weekly-insights-report', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const totalHoursLast7Days = Math.max(0, Math.min(168, Number(body.totalHoursLast7Days) || 0));
  const previous7DaysHours = Math.max(0, Math.min(168, Number(body.previous7DaysHours) || 0));
  const weeklyGoalHours = Math.max(1, Math.min(168, Number(body.weeklyGoalHours) || 10));
  const goalCompletionPercent = Math.max(0, Math.min(500, Math.round(Number(body.goalCompletionPercent) || 0)));
  const sessionsCountLast7Days = clampCount(body.sessionsCountLast7Days, 0, 500, 0);
  const activeDaysLast7Days = clampCount(body.activeDaysLast7Days, 0, 7, 0);
  const studyStreakDays = clampCount(body.studyStreakDays, 0, 3650, 0);
  const longestStudyStreakDays = clampCount(body.longestStudyStreakDays, 0, 3650, 0);
  const averageConfidenceLast7Days =
    typeof body.averageConfidenceLast7Days === 'number' && Number.isFinite(body.averageConfidenceLast7Days)
      ? Math.max(1, Math.min(5, body.averageConfidenceLast7Days))
      : null;
  const weekOverWeekDeltaPercent =
    typeof body.weekOverWeekDeltaPercent === 'number' && Number.isFinite(body.weekOverWeekDeltaPercent)
      ? Math.max(-100, Math.min(1000, Math.round(body.weekOverWeekDeltaPercent)))
      : null;
  const dailyActivity = Array.isArray(body.dailyActivity)
    ? body.dailyActivity.slice(0, 7).map((d) => {
        const rec = (d ?? {}) as Record<string, unknown>;
        return {
          day: clampString(rec.day, 20),
          minutes: clampCount(rec.minutes, 0, 1440, 0),
          sessions: clampCount(rec.sessions, 0, 50, 0),
        };
      })
    : [];
  const subjectDistribution = Array.isArray(body.subjectDistribution)
    ? body.subjectDistribution.slice(0, 12).map((s) => {
        const rec = (s ?? {}) as Record<string, unknown>;
        return {
          subject: clampString(rec.subject, 60),
          hours: Math.max(0, Math.min(168, Number(rec.hours) || 0)),
          sharePercent: clampCount(rec.sharePercent, 0, 100, 0),
          sessions: clampCount(rec.sessions, 0, 200, 0),
          avgConfidence:
            typeof rec.avgConfidence === 'number' && Number.isFinite(rec.avgConfidence)
              ? Number(Math.max(1, Math.min(5, rec.avgConfidence)).toFixed(1))
              : null,
        };
      })
    : [];
  const weakestSubject = clampString(body.weakestSubject, 80);
  const mostStudiedSubject = clampString(body.mostStudiedSubject, 80);

  if (sessionsCountLast7Days === 0 && totalHoursLast7Days === 0) {
    res.status(400).json({
      error: 'Log at least one study session in the last 7 days to generate a weekly AI insights report.',
    });
    return;
  }

  const prompt = [
    'Analyze this student\'s rolling 7-day study metrics and write a structured Weekly Study Insights Report.',
    `Total hours (last 7d): ${totalHoursLast7Days.toFixed(1)}h (Goal: ${weeklyGoalHours}h, ${goalCompletionPercent}% complete).`,
    `Previous 7d hours: ${previous7DaysHours.toFixed(1)}h. Week-over-week change: ${weekOverWeekDeltaPercent === null ? 'N/A (no prior baseline)' : `${weekOverWeekDeltaPercent >= 0 ? '+' : ''}${weekOverWeekDeltaPercent}%`}.`,
    `Sessions logged: ${sessionsCountLast7Days}. Active days: ${activeDaysLast7Days}/7. Current streak: ${studyStreakDays}d (Best: ${longestStudyStreakDays}d).`,
    `Average confidence (7d): ${averageConfidenceLast7Days === null ? 'N/A' : `${averageConfidenceLast7Days.toFixed(1)}/5`}.`,
    mostStudiedSubject ? `Top focus subject: ${mostStudiedSubject}.` : '',
    weakestSubject ? `Lowest-confidence subject: ${weakestSubject}.` : '',
    `Daily activity (last 7d): ${JSON.stringify(dailyActivity)}.`,
    `Subject focus distribution (last 7d): ${JSON.stringify(subjectDistribution)}.`,
    'Ground every observation strictly in these numbers. Do not invent subjects or scores not provided.',
    'Return JSON with: headline (max 10 words), trendLabel (one of: "Accelerating", "Building Momentum", "Steady Pace", "Needs Rebalancing", "Recovering"), balanceScore (integer 0-100 assessing how evenly attention is spread across active subjects and confidence levels), executiveSummary (2-3 crisp sentences), productivityTrend (2-3 sentences analyzing daily pacing and week-over-week momentum), focusDistributionAnalysis (2-3 sentences analyzing subject concentration and confidence gaps), keyWins (2-3 short concrete wins), and nextWeekActions (3 concrete actionable recommendations with title, subject, and impact).',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are StudySprint Analytics Coach. Write crisp, motivating, data-grounded weekly study insights reports. Never invent metrics. Return strictly valid JSON matching the schema.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              headline: { type: 'string' },
              trendLabel: { type: 'string' },
              balanceScore: { type: 'integer' },
              executiveSummary: { type: 'string' },
              productivityTrend: { type: 'string' },
              focusDistributionAnalysis: { type: 'string' },
              keyWins: {
                type: 'array',
                items: { type: 'string' },
              },
              nextWeekActions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    subject: { type: 'string' },
                    impact: { type: 'string' },
                  },
                  required: ['title', 'subject', 'impact'],
                },
              },
            },
            required: [
              'headline',
              'trendLabel',
              'balanceScore',
              'executiveSummary',
              'productivityTrend',
              'focusDistributionAnalysis',
              'keyWins',
              'nextWeekActions',
            ],
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as Record<string, unknown>;
    const allowedLabels = new Set([
      'Accelerating',
      'Building Momentum',
      'Steady Pace',
      'Needs Rebalancing',
      'Recovering',
    ]);
    const rawLabel = clampString(parsed.trendLabel, 40);
    const rawWins = Array.isArray(parsed.keyWins) ? parsed.keyWins : [];
    const rawActions = Array.isArray(parsed.nextWeekActions) ? parsed.nextWeekActions : [];

    res.json({
      headline: clampString(parsed.headline, 120) || 'Weekly Study Insights',
      trendLabel: allowedLabels.has(rawLabel) ? rawLabel : 'Steady Pace',
      balanceScore: clampCount(parsed.balanceScore, 0, 100, 70),
      executiveSummary: clampString(parsed.executiveSummary, 800),
      productivityTrend: clampString(parsed.productivityTrend, 800),
      focusDistributionAnalysis: clampString(parsed.focusDistributionAnalysis, 800),
      keyWins: rawWins.map((w) => clampString(w, 220)).filter(Boolean).slice(0, 4),
      nextWeekActions: rawActions.slice(0, 4).map((item) => {
        const rec = (item ?? {}) as Record<string, unknown>;
        return {
          title: clampString(rec.title, 120) || 'Add a focused review block',
          subject: clampString(rec.subject, 60) || weakestSubject || mostStudiedSubject || 'General',
          impact: clampString(rec.impact, 200) || 'Strengthens weekly consistency and retention.',
        };
      }),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 10. AI Formula & Cheat Sheet Builder from Notes / Chapters
app.post('/api/ai/formula-sheet', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const subject = clampString(body.subject, 100) || 'General Study';
  const chapter = clampString(body.chapter, 160) || 'Core Concepts';
  const sourceText = clampString(body.sourceText, 12000);
  const title = clampString(body.title, 160) || `${subject} — ${chapter} Cheat Sheet`;

  if (!sourceText && !chapter) {
    res.status(400).json({ error: 'Please select notes or enter a chapter topic.' });
    return;
  }

  const prompt = [
    `Build a crisp, exam-ready Formula & Cheat Sheet in Markdown for ${subject} — ${chapter}.`,
    'Structure it with clear headings: ## Key Formulas / Rules, ## Core Definitions, ## Quick Examples, and ## Common Mistakes to Avoid.',
    'Keep each bullet scannable and high-yield.',
    sourceText ? `Source notes:\n${sourceText}` : 'Generate based on standard high-yield curriculum concepts for this chapter.',
  ].join('\n\n');

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You create clean, scannable Markdown formula and cheat sheets for exam revision. Do not wrap the entire response in triple backticks.',
        store: false,
      })
    );

    res.json({
      title,
      markdown: clampString(interaction.output_text, 16000) || `## ${title}\n\nNo content generated.`,
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 11. AI Concept Map Generator
app.post('/api/ai/concept-map', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const subject = clampString(body.subject, 100) || 'General Study';
  const chapter = clampString(body.chapter, 160);
  const sourceText = clampString(body.sourceText, 8000);

  if (!chapter && !sourceText) {
    res.status(400).json({ error: 'Please specify a chapter or topic for the concept map.' });
    return;
  }

  const prompt = [
    `Create a clear concept map for "${chapter || subject}" (${subject}).`,
    'Return 7 to 11 concise concept nodes (id like n1, n2..., short label 2-4 words, group: "core" | "subtopic" | "example" | "formula", 1-sentence summary) and directed edges connecting them (from, to, short relationship label).',
    sourceText ? `Optional context notes:\n${sourceText}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You design educational concept maps with clean hierarchies. Node n1 must be the central core concept. Return strictly valid JSON.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              nodes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    label: { type: 'string' },
                    group: { type: 'string', description: '"core", "subtopic", "example", or "formula"' },
                    summary: { type: 'string' },
                  },
                  required: ['id', 'label', 'group', 'summary'],
                },
              },
              edges: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    from: { type: 'string' },
                    to: { type: 'string' },
                    label: { type: 'string' },
                  },
                  required: ['from', 'to', 'label'],
                },
              },
            },
            required: ['title', 'nodes', 'edges'],
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as Record<string, unknown>;
    const rawNodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
    const nodes = rawNodes.slice(0, 14).map((n, idx) => {
      const item = (n ?? {}) as Record<string, unknown>;
      const grp = item.group;
      const validGroup =
        grp === 'core' || grp === 'formula' || grp === 'example' ? grp : 'subtopic';
      return {
        id: clampString(item.id, 32) || `n${idx + 1}`,
        label: clampString(item.label, 60) || `Concept ${idx + 1}`,
        group: validGroup,
        summary: clampString(item.summary, 320),
      };
    });
    const nodeIds = new Set(nodes.map((n) => n.id));
    const rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
    const edges = rawEdges
      .slice(0, 24)
      .map((e) => {
        const item = (e ?? {}) as Record<string, unknown>;
        return {
          from: clampString(item.from, 32),
          to: clampString(item.to, 32),
          label: clampString(item.label, 48),
        };
      })
      .filter((e) => e.from !== e.to && nodeIds.has(e.from) && nodeIds.has(e.to));

    res.json({
      title: clampString(parsed.title, 120) || `${chapter || subject} Concept Map`,
      nodes,
      edges,
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 12. AI Oral Exam & Voice Quizzer Evaluator
app.post('/api/ai/oral-exam-evaluate', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'StudySprint AI is not configured on the server yet. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const subject = clampString(body.subject, 100) || 'General Study';
  const topic = clampString(body.topic, 160) || 'Core Concepts';
  const difficulty = clampString(body.difficulty, 20) || 'medium';
  const question = clampString(body.question, 1000);
  const userAnswer = clampString(body.userAnswer, 4000);
  const startNew = Boolean(body.startNew);
  const previousQuestions = Array.isArray(body.previousQuestions)
    ? body.previousQuestions.map((q) => clampString(q, 240)).filter(Boolean).slice(-6)
    : [];

  if (startNew || (!question && !userAnswer)) {
    try {
      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          input: [
            `Ask one crisp ${difficulty}-difficulty oral exam question for ${subject} — ${topic}.`,
            'The question should be answerable verbally in 30–60 seconds.',
            previousQuestions.length ? `Do not repeat these questions: ${previousQuestions.join(' | ')}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
          system_instruction: 'You are a friendly, sharp oral examiner. Return strictly valid JSON with { question }.',
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                question: { type: 'string' },
              },
              required: ['question'],
            },
          },
        })
      );
      const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as Record<string, unknown>;
      res.json({
        question: clampString(parsed.question, 600) || `Explain the most important principle in ${topic} and give one real example.`,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
    return;
  }

  if (!question || !userAnswer) {
    res.status(400).json({ error: 'Please provide both the question and your spoken or typed answer.' });
    return;
  }

  const prompt = [
    `Subject: ${subject} | Topic: ${topic} | Difficulty: ${difficulty}`,
    `Oral Exam Question: ${question}`,
    `Student Answer: ${userAnswer}`,
    previousQuestions.length ? `Avoid repeating follow-ups: ${previousQuestions.join(' | ')}` : '',
    'Grade the student fairly from 1 to 10, list strengths (1-3 short items), missingPoints (1-3 short items), a concise idealAnswer (2-4 sentences suitable for speaking aloud), and one natural followUpQuestion.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are an encouraging yet accurate oral exam tutor. Return strictly valid JSON matching the schema.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              score: { type: 'integer' },
              verdict: { type: 'string' },
              strengths: { type: 'array', items: { type: 'string' } },
              missingPoints: { type: 'array', items: { type: 'string' } },
              idealAnswer: { type: 'string' },
              followUpQuestion: { type: 'string' },
            },
            required: ['score', 'verdict', 'strengths', 'missingPoints', 'idealAnswer', 'followUpQuestion'],
          },
        },
      })
    );
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as Record<string, unknown>;
    res.json({
      score: clampCount(parsed.score, 1, 10, 5),
      verdict: clampString(parsed.verdict, 80) || 'Solid attempt',
      strengths: Array.isArray(parsed.strengths)
        ? parsed.strengths.map((s) => clampString(s, 200)).filter(Boolean).slice(0, 4)
        : [],
      missingPoints: Array.isArray(parsed.missingPoints)
        ? parsed.missingPoints.map((s) => clampString(s, 200)).filter(Boolean).slice(0, 4)
        : [],
      idealAnswer: clampString(parsed.idealAnswer, 1200),
      followUpQuestion: clampString(parsed.followUpQuestion, 500),
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  if (!isProd) {
    const hmrEnabled = process.env.DISABLE_HMR === 'false';
    const viteReadyPromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      return createViteServer({
        server: {
          middlewareMode: true,
          hmr: hmrEnabled ? { server: httpServer } : false,
          ws: hmrEnabled ? undefined : false,
          watch: hmrEnabled ? {} : null,
        },
        appType: 'spa',
      });
    })();

    if (!hmrEnabled) {
      app.get('/@vite/client', async (_req: Request, res: Response, next) => {
        try {
          const vite = await viteReadyPromise;
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) {
            next();
            return;
          }
          const patched = transformed.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR disabled in non-WebSocket dev proxy */'
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            );
          res.type('application/javascript').send(patched);
        } catch {
          next();
        }
      });
    }

    app.use(async (req: Request, res: Response, next) => {
      try {
        const vite = await viteReadyPromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });

    // Begin listening immediately so dev environment health checks reach port 3000 without waiting for Vite warmup
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`StudySprint server running on http://localhost:${PORT}`);
    });

    await viteReadyPromise;
    return;
  }

  const distDir = path.resolve(__dirname, 'dist');
  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
    })
  );
  app.use(
    express.static(distDir, {
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('index.html') ||
          filePath.endsWith('sw.js') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );
  app.use((req: Request, res: Response, next) => {
    if (
      req.path.startsWith('/api/') ||
      req.path.startsWith('/assets/') ||
      /\.[a-z0-9]{1,8}$/i.test(req.path)
    ) {
      next();
      return;
    }
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(indexPath);
    } else {
      res.status(404).send('Build output not found. Run npm run build first.');
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`StudySprint server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudySprint server:', err);
  process.exit(1);
});
