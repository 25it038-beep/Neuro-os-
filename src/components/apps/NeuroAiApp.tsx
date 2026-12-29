import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  FileText,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { VirtualFile } from '../../types/os';
import {
  NEURO_BRAND,
  describeAiAction,
  type NeuroAiAction,
  type NeuroAiChatMessage,
  type NeuroAiDesktopContext,
  type NeuroAiResponsePayload,
} from '../../utils/neuroAi';

interface NeuroAiAppProps {
  context: NeuroAiDesktopContext;
  files: VirtualFile[];
  offlineMode: boolean;
  initialPrompt?: string;
  initialDocument?: { name: string; content: string };
  onExecuteAction: (action: NeuroAiAction) => void;
}

interface UiMessage extends NeuroAiChatMessage {
  id: number;
  actionSummary?: string | null;
  error?: boolean;
}

const QUICK_PROMPTS = [
  'Open Code IDE',
  'System specs & RAM savings',
  'Create USB test checklist',
  'Enable Game Boost',
];

export function NeuroAiApp({
  context,
  files,
  offlineMode,
  initialPrompt,
  initialDocument,
  onExecuteAction,
}: NeuroAiAppProps) {
  const [messages, setMessages] = useState<UiMessage[]>([
    {
      id: 1,
      role: 'assistant',
      text: `Ready inside ${NEURO_BRAND.productName} by ${NEURO_BRAND.company}. Ask me to open apps, change settings, run safe neuro CLI commands, create notes, or analyze files from your workspace.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [attachedDoc, setAttachedDoc] = useState<{ name: string; content: string } | null>(
    initialDocument ?? null
  );
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const nextId = useRef(2);
  const endRef = useRef<HTMLDivElement>(null);
  const handledInitialRef = useRef<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    let cancelled = false;
    if (offlineMode) {
      setServerConfigured(null);
      setStatusError(null);
      return;
    }
    fetch('/api/neuro-ai/status')
      .then(async (res) => {
        if (!res.ok) throw new Error(`Status check failed (${res.status})`);
        return res.json() as Promise<{ configured?: boolean }>;
      })
      .then((data) => {
        if (!cancelled) {
          setServerConfigured(Boolean(data.configured));
          setStatusError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setServerConfigured(null);
          setStatusError('Could not reach the NEURO AI backend endpoint.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [offlineMode]);

  useEffect(() => {
    if (initialDocument) {
      setAttachedDoc(initialDocument);
    }
  }, [initialDocument]);

  const sendPrompt = useCallback(
    async (rawPrompt: string, docOverride?: { name: string; content: string } | null) => {
      const prompt = rawPrompt.trim();
      if (!prompt || sending) return;

      const userMsg: UiMessage = {
        id: nextId.current++,
        role: 'user',
        text: prompt,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');

      if (offlineMode) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId.current++,
            role: 'assistant',
            error: true,
            text: 'Offline Mode is enabled in Settings > HS AI Ecosystem. Turn off Offline Mode to send prompts to NEURO AI.',
          },
        ]);
        return;
      }

      setSending(true);
      const docToSend = docOverride !== undefined ? docOverride : attachedDoc;

      const historyPayload: NeuroAiChatMessage[] = messages
        .filter((m) => !m.error)
        .slice(-8)
        .map((m) => ({ role: m.role, text: m.text }));

      try {
        const res = await fetch('/api/neuro-ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            history: historyPayload,
            context,
            document: docToSend ?? undefined,
          }),
        });

        const payload = (await res.json()) as Partial<NeuroAiResponsePayload> & { error?: string };
        if (!res.ok) {
          throw new Error(payload.error || `NEURO AI request failed (HTTP ${res.status}).`);
        }

        const replyText = typeof payload.reply === 'string' ? payload.reply : 'Done.';
        const action = payload.action ?? { type: 'none' as const };
        const actionSummary = describeAiAction(action);

        if (action.type !== 'none') {
          onExecuteAction(action);
        }

        setMessages((prev) => [
          ...prev,
          {
            id: nextId.current++,
            role: 'assistant',
            text: replyText,
            actionSummary,
          },
        ]);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to reach NEURO AI right now.';
        setMessages((prev) => [
          ...prev,
          {
            id: nextId.current++,
            role: 'assistant',
            error: true,
            text: message,
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [attachedDoc, context, messages, offlineMode, onExecuteAction, sending]
  );

  useEffect(() => {
    const key = initialPrompt ? `${initialPrompt}::${initialDocument?.name ?? ''}` : null;
    if (key && handledInitialRef.current !== key) {
      handledInitialRef.current = key;
      void sendPrompt(initialPrompt!, initialDocument ?? null);
    }
  }, [initialDocument, initialPrompt, sendPrompt]);

  const textFiles = files.filter((f) => typeof f.content === 'string' && f.content.trim().length > 0);

  return (
    <div className="flex h-full flex-col bg-white/40 dark:bg-slate-950/40">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-4 w-4 text-[var(--neuro-accent)] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">
              NEURO AI · {NEURO_BRAND.company}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {offlineMode
                ? 'Offline Mode active'
                : serverConfigured === false
                  ? 'Server waiting for GEMINI_API_KEY secret'
                  : 'Context-aware system assistant'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {textFiles.length > 0 && (
            <select
              aria-label="Attach workspace file for analysis"
              value={attachedDoc?.name ?? ''}
              onChange={(e) => {
                const match = textFiles.find((f) => f.name === e.target.value);
                setAttachedDoc(
                  match && match.content ? { name: match.name, content: match.content } : null
                );
              }}
              className="max-w-[180px] rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
            >
              <option value="">No file attached</option>
              {textFiles.map((file) => (
                <option key={file.id} value={file.name}>
                  {file.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => {
              setMessages([
                {
                  id: nextId.current++,
                  role: 'assistant',
                  text: `Conversation cleared. How can I help in ${NEURO_BRAND.productName}?`,
                },
              ]);
            }}
            aria-label="Clear conversation"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-white/12 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {(statusError || serverConfigured === false) && !offlineMode && (
        <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-800 dark:text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            {statusError ??
              'NEURO AI backend is running, but no Gemini API key is attached in Settings > Secrets yet.'}
          </span>
        </div>
      )}

      {attachedDoc && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-lg border border-[var(--neuro-accent)]/30 bg-[var(--neuro-accent-soft)] px-3 py-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 truncate font-medium">
            <FileText className="h-3.5 w-3.5 text-[var(--neuro-accent)] shrink-0" />
            Attached: {attachedDoc.name}
          </span>
          <button
            type="button"
            onClick={() => setAttachedDoc(null)}
            aria-label="Remove attached file"
            className="text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto neuro-scroll p-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-[var(--neuro-accent)] text-white'
                  : msg.error
                    ? 'border border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                    : 'border border-slate-200/80 dark:border-white/10 bg-white/85 dark:bg-slate-900/80 text-slate-800 dark:text-slate-100'
              }`}
            >
              <div>{msg.text}</div>
              {msg.actionSummary && (
                <div className="mt-2 border-t border-slate-200/70 dark:border-white/10 pt-1.5 text-[11px] font-medium text-[var(--neuro-accent)]">
                  Action: {msg.actionSummary}
                </div>
              )}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/85 dark:bg-slate-900/80 px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--neuro-accent)]" />
              Thinking…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-slate-200/80 dark:border-white/10 p-3 space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={sending}
              onClick={() => void sendPrompt(chip)}
              className="rounded-lg border border-slate-200 dark:border-white/12 bg-white/75 dark:bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[var(--neuro-accent)] whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask NEURO AI to open an app, explain a file, or adjust settings…"
            aria-label="NEURO AI prompt input"
            disabled={sending}
            className="flex-1 rounded-xl border border-slate-200 dark:border-white/14 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-xl bg-[var(--neuro-accent)] px-3.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-45 shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
