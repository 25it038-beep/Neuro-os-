import type { AppId } from '../types/os';

export const NEURO_BRAND = {
  productName: 'NEURO OS',
  company: 'HS AI Solutions',
  tagline: 'Intelligence That Powers Possibility.',
} as const;

export const ALLOWED_AI_APP_IDS: readonly AppId[] = [
  'neuro-ai',
  'neuro-code',
  'files',
  'store',
  'iso',
  'wallpaper',
  'webapps',
  'bench',
  'clipboard',
  'terminal',
  'updater',
  'settings',
  'welcome',
];

export type NeuroAiAction =
  | { type: 'open-app'; appId: AppId }
  | { type: 'set-theme'; isDark: boolean }
  | { type: 'set-lite-mode'; enabled: boolean }
  | { type: 'set-game-boost'; enabled: boolean }
  | { type: 'create-note'; filename: string; content: string }
  | { type: 'run-terminal'; command: string }
  | { type: 'none' };

export interface NeuroAiChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface NeuroAiDesktopContext {
  version: string;
  kernelVersion: string;
  isDark: boolean;
  accent: string;
  glassEnabled: boolean;
  liteMode: boolean;
  gameBoost: boolean;
  hardwareTier: string;
  openApps: string[];
  installedCount: number;
  fileNames: string[];
}

export interface NeuroAiResponsePayload {
  reply: string;
  action: NeuroAiAction;
  model: string;
}

const SAFE_TERMINAL_PREFIXES = [
  'neuro status',
  'neuro kernel',
  'neuro doctor',
  'neuro boost',
  'neuro lite',
  'neuro bench',
  'neuro iso',
  'neuro store',
  'neuro wallpaper',
  'neuro webapps',
  'neuro clip',
  'neuro update',
  'neuro welcome',
  'neuro ai',
  'neuro code',
  'neofetch',
  'uname',
  'free',
  'ls',
  'help',
];

/**
 * Validates and sanitizes an action returned by the NEURO AI endpoint so only
 * allowlisted desktop operations can ever execute.
 */
export function sanitizeAiAction(raw: unknown): NeuroAiAction {
  if (!raw || typeof raw !== 'object') return { type: 'none' };
  const candidate = raw as Record<string, unknown>;
  const type = typeof candidate.type === 'string' ? candidate.type : 'none';

  switch (type) {
    case 'open-app': {
      const appId = typeof candidate.appId === 'string' ? candidate.appId : '';
      if ((ALLOWED_AI_APP_IDS as readonly string[]).includes(appId)) {
        return { type: 'open-app', appId: appId as AppId };
      }
      return { type: 'none' };
    }
    case 'set-theme': {
      if (typeof candidate.isDark === 'boolean') {
        return { type: 'set-theme', isDark: candidate.isDark };
      }
      return { type: 'none' };
    }
    case 'set-lite-mode': {
      if (typeof candidate.enabled === 'boolean') {
        return { type: 'set-lite-mode', enabled: candidate.enabled };
      }
      return { type: 'none' };
    }
    case 'set-game-boost': {
      if (typeof candidate.enabled === 'boolean') {
        return { type: 'set-game-boost', enabled: candidate.enabled };
      }
      return { type: 'none' };
    }
    case 'create-note': {
      const rawName = typeof candidate.filename === 'string' ? candidate.filename.trim() : '';
      const rawContent = typeof candidate.content === 'string' ? candidate.content : '';
      const cleanName = rawName
        .replace(/[/\\:*?"<>|]/g, '-')
        .replace(/\s+/g, ' ')
        .slice(0, 64);
      if (!cleanName || !rawContent.trim()) return { type: 'none' };
      const finalName = /\.[a-z0-9]{1,8}$/i.test(cleanName) ? cleanName : `${cleanName}.md`;
      return {
        type: 'create-note',
        filename: finalName,
        content: rawContent.slice(0, 16000),
      };
    }
    case 'run-terminal': {
      const cmd = typeof candidate.command === 'string' ? candidate.command.trim() : '';
      if (!cmd || cmd.length > 80) return { type: 'none' };
      const lower = cmd.toLowerCase();
      if (SAFE_TERMINAL_PREFIXES.some((prefix) => lower === prefix || lower.startsWith(`${prefix} `))) {
        return { type: 'run-terminal', command: cmd };
      }
      return { type: 'none' };
    }
    default:
      return { type: 'none' };
  }
}

/**
 * Formats a concise human-readable label for a validated AI action.
 */
export function describeAiAction(action: NeuroAiAction): string | null {
  switch (action.type) {
    case 'open-app':
      return `Opened ${action.appId}`;
    case 'set-theme':
      return `Switched to ${action.isDark ? 'Dark' : 'Light'} Mode`;
    case 'set-lite-mode':
      return `${action.enabled ? 'Enabled' : 'Disabled'} Lite Mode`;
    case 'set-game-boost':
      return `${action.enabled ? 'Enabled' : 'Disabled'} Game Boost`;
    case 'create-note':
      return `Created ${action.filename} in Documents`;
    case 'run-terminal':
      return `Ran command: ${action.command}`;
    case 'none':
      return null;
  }
}
