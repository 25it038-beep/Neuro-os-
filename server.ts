import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  ALLOWED_AI_APP_IDS,
  NEURO_BRAND,
  sanitizeAiAction,
  type NeuroAiChatMessage,
  type NeuroAiDesktopContext,
} from './src/utils/neuroAi.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_ID = 'gemini-helium';
const MAX_PROMPT_CHARS = 4000;
const MAX_DOC_CHARS = 24000;
const MAX_HISTORY_TURNS = 10;

const aiClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description:
        'Clear, concise plain-language answer tailored to NEURO OS by HS AI Solutions.',
    },
    action: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: [
            'none',
            'open-app',
            'set-theme',
            'set-lite-mode',
            'set-game-boost',
            'create-note',
            'run-terminal',
          ],
        },
        appId: {
          type: 'string',
          enum: [...ALLOWED_AI_APP_IDS],
        },
        isDark: { type: 'boolean' },
        enabled: { type: 'boolean' },
        filename: { type: 'string' },
        content: { type: 'string' },
        command: { type: 'string' },
      },
      required: ['type'],
    },
  },
  required: ['reply', 'action'],
};

function sanitizeContext(raw: unknown): NeuroAiDesktopContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const safeStr = (val: unknown, max = 80) => (typeof val === 'string' ? val.slice(0, max) : '');
  const safeArr = (val: unknown, max = 40) =>
    Array.isArray(val)
      ? val
          .filter((item): item is string => typeof item === 'string')
          .slice(0, max)
          .map((item) => item.slice(0, 80))
      : [];

  return {
    version: safeStr(obj.version, 24) || '1.2.4',
    kernelVersion: safeStr(obj.kernelVersion, 64) || '6.12.14-neuro-amd64',
    isDark: Boolean(obj.isDark),
    accent: safeStr(obj.accent, 24) || 'Sapphire',
    glassEnabled: Boolean(obj.glassEnabled),
    liteMode: Boolean(obj.liteMode),
    gameBoost: Boolean(obj.gameBoost),
    hardwareTier: safeStr(obj.hardwareTier, 24) || 'ultra',
    openApps: safeArr(obj.openApps, 20),
    installedCount: typeof obj.installedCount === 'number' && Number.isFinite(obj.installedCount)
      ? Math.max(0, Math.min(999, Math.round(obj.installedCount)))
      : 0,
    fileNames: safeArr(obj.fileNames, 40),
  };
}

function sanitizeHistory(raw: unknown): NeuroAiChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: NeuroAiChatMessage[] = [];
  for (const entry of raw.slice(-MAX_HISTORY_TURNS)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    if ((item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string') {
      const text = item.text.trim().slice(0, 2000);
      if (text) cleaned.push({ role: item.role, text });
    }
  }
  return cleaned;
}

function buildSystemInstruction(ctx: NeuroAiDesktopContext | null): string {
  const ctxSummary = ctx
    ? [
        `Active desktop state:`,
        `- Version: ${ctx.version} (Debian 13 Trixie / Wayland web workspace)`,
        `- Kernel profile: ${ctx.kernelVersion}`,
        `- Theme: ${ctx.isDark ? 'Dark' : 'Light'}, accent: ${ctx.accent}`,
        `- Compositor: ${ctx.liteMode ? 'Lite Mode' : ctx.glassEnabled ? 'Liquid Glass' : 'Solid'}`,
        `- Game Boost: ${ctx.gameBoost ? 'On' : 'Off'}`,
        `- Hardware tier: ${ctx.hardwareTier}`,
        `- Open windows: ${ctx.openApps.length ? ctx.openApps.join(', ') : 'none'}`,
        `- Installed Store packages: ${ctx.installedCount}`,
        `- Virtual files available: ${ctx.fileNames.length ? ctx.fileNames.join(', ') : 'none'}`,
      ].join('\n')
    : 'No live desktop state attached.';

  return [
    `You are NEURO AI, the native operating system assistant inside ${NEURO_BRAND.productName} by ${NEURO_BRAND.company}.`,
    `Tagline: "${NEURO_BRAND.tagline}"`,
    'Respond concisely, helpfully, and accurately in plain language (avoid excessive markdown).',
    'Never claim you ran real Linux kernel commands, flashed USB drives, or tested physical hardware inside the browser.',
    'When the user explicitly asks to open an app, change theme/mode, toggle Game Boost, create a note/file, or run a safe neuro CLI command, return the matching structured action.',
    `Allowed appId values for open-app: ${ALLOWED_AI_APP_IDS.join(', ')}.`,
    'Otherwise set action.type to "none".',
    'For document or code questions, explain, summarize, or suggest concrete edits based on the attached content.',
    ctxSummary,
  ].join('\n\n');
}

function extractUpstreamErrorStatus(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    const rawStatus =
      typeof rec.status === 'number'
        ? rec.status
        : typeof rec.code === 'number'
          ? rec.code
          : 502;
    const status = rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 502;
    const rawMessage = typeof rec.message === 'string' ? rec.message : 'Upstream AI request failed.';
    if (status === 401 || status === 403 || rawMessage.includes('API_KEY_INVALID')) {
      return {
        status,
        message: 'NEURO AI could not authenticate with the Gemini API. Check your key in Settings > Secrets.',
      };
    }
    if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
      return {
        status: 429,
        message: 'NEURO AI hit the API rate limit or quota. Please try again shortly or upgrade your key in Settings > Secrets.',
      };
    }
    return { status, message: rawMessage.slice(0, 280) };
  }
  return { status: 502, message: 'NEURO AI request failed unexpectedly.' };
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/neuro-ai/status', (_req: Request, res: Response) => {
    res.json({
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: MODEL_ID,
      brand: NEURO_BRAND.productName,
      company: NEURO_BRAND.company,
    });
  });

  app.post('/api/neuro-ai/chat', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';

    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }
    if (prompt.length > MAX_PROMPT_CHARS) {
      res.status(400).json({ error: `Prompt must be ${MAX_PROMPT_CHARS} characters or fewer.` });
      return;
    }

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error: 'NEURO AI is not configured on this server (missing GEMINI_API_KEY in Settings > Secrets).',
      });
      return;
    }

    const context = sanitizeContext(body?.context);
    const history = sanitizeHistory(body?.history);

    let documentBlock = '';
    if (body?.document && typeof body.document === 'object') {
      const doc = body.document as Record<string, unknown>;
      const docName = typeof doc.name === 'string' ? doc.name.trim().slice(0, 80) : 'Untitled';
      const docContent = typeof doc.content === 'string' ? doc.content.slice(0, MAX_DOC_CHARS) : '';
      if (docContent.trim()) {
        documentBlock = `\n\nAttached file (${docName}):\n\`\`\`\n${docContent}\n\`\`\``;
      }
    }

    const conversationPrefix = history.length
      ? `${history
          .map((turn) => `${turn.role === 'user' ? 'User' : 'NEURO AI'}: ${turn.text}`)
          .join('\n')}\n`
      : '';

    const inputText = `${conversationPrefix}User: ${prompt}${documentBlock}`;

    try {
      const interaction = await aiClient.interactions.create({
        model: MODEL_ID,
        input: inputText,
        system_instruction: buildSystemInstruction(context),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RESPONSE_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'NEURO AI returned an empty response.' });
        return;
      }

      let parsed: { reply?: unknown; action?: unknown } | null = null;
      try {
        parsed = JSON.parse(rawText) as { reply?: unknown; action?: unknown };
      } catch {
        res.json({
          reply: rawText,
          action: { type: 'none' },
          model: MODEL_ID,
        });
        return;
      }

      const reply =
        typeof parsed?.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : 'Done.';
      const action = sanitizeAiAction(parsed?.action);

      res.json({
        reply,
        action,
        model: MODEL_ID,
      });
    } catch (err) {
      const mapped = extractUpstreamErrorStatus(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req: Request, res: Response) => {
        if (req.method === 'GET' && !req.path.startsWith('/api/')) {
          res.sendFile(path.join(distDir, 'index.html'));
        } else {
          res.status(404).end();
        }
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`${NEURO_BRAND.productName} server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start NEURO OS server:', err);
  process.exit(1);
});
