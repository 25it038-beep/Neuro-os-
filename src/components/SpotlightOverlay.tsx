import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, Copy, Search, Sparkles, Zap } from 'lucide-react';
import type { AppId, CatalogItem, OsSettings, WebAppEntry } from '../types/os';
import { STORE_CATALOG } from '../data/catalog';
import { evaluateSpotlightMath } from '../utils/osEngine';
import { APP_META, AppGlyph, DOCK_APPS } from './AppIcons';

interface SpotlightOverlayProps {
  open: boolean;
  settings: OsSettings;
  webApps: WebAppEntry[];
  onClose: () => void;
  onLaunchApp: (appId: AppId) => void;
  onLaunchWebApp: (app: WebAppEntry) => void;
  onAskAi: (prompt: string) => void;
  onToggleBoost: () => void;
  onToggleTheme: () => void;
  onCopyText: (text: string, source: string) => void;
}

interface SearchResult {
  key: string;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  run: () => void;
}

export function SpotlightOverlay({
  open,
  settings,
  webApps,
  onClose,
  onLaunchApp,
  onLaunchWebApp,
  onAskAi,
  onToggleBoost,
  onToggleTheme,
  onCopyText,
}: SpotlightOverlayProps) {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const mathResult = useMemo(() => evaluateSpotlightMath(query), [query]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchResult[] = [];

    if (mathResult !== null) {
      list.push({
        key: 'math-result',
        label: String(mathResult),
        subtitle: `Calculator result for ${query.trim()} · press Enter to copy`,
        icon: <Calculator className="h-4 w-4 text-[var(--neuro-accent)]" />,
        run: () => {
          onCopyText(String(mathResult), 'Spotlight');
          onClose();
        },
      });
    }

    const appEntries: SearchResult[] = [...DOCK_APPS, 'welcome' as AppId].map((id) => {
      const meta = APP_META[id];
      return {
        key: `app-${id}`,
        label: meta.label,
        subtitle: meta.shortcut ? `App · ${meta.shortcut}` : 'Neuro OS App',
        icon: <AppGlyph appId={id} className="h-4 w-4 text-[var(--neuro-accent)]" />,
        run: () => {
          onLaunchApp(id);
          onClose();
        },
      };
    });

    const quickCommands: SearchResult[] = [
      {
        key: 'cmd-theme',
        label: settings.isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Command · Appearance',
        icon: <Zap className="h-4 w-4 text-amber-500" />,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        key: 'cmd-boost',
        label: settings.gameBoost ? 'Disable Game Boost' : 'Enable Game Boost',
        subtitle: 'Command · Win+G',
        icon: <Zap className="h-4 w-4 text-emerald-500" />,
        run: () => {
          onToggleBoost();
          onClose();
        },
      },
    ];

    const webEntries: SearchResult[] = webApps.map((w) => ({
      key: `web-${w.id}`,
      label: w.name,
      subtitle: `Web App · ${w.subtitle}`,
      icon: <AppGlyph appId="webapps" className="h-4 w-4 text-sky-500" />,
      run: () => {
        onLaunchWebApp(w);
        onClose();
      },
    }));

    const storeMatches: SearchResult[] = q
      ? STORE_CATALOG.filter(
          (item: CatalogItem) =>
            item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
        )
          .slice(0, 4)
          .map((item) => ({
            key: `store-${item.id}`,
            label: item.name,
            subtitle: `Store · ${item.sourceLabel}`,
            icon: <AppGlyph appId="store" className="h-4 w-4 text-indigo-500" />,
            run: () => {
              onLaunchApp('store');
              onClose();
            },
          }))
      : [];

    const aiEntry: SearchResult[] =
      q && mathResult === null
        ? [
            {
              key: 'ask-neuro-ai',
              label: `Ask NEURO AI: "${query.trim()}"`,
              subtitle: 'NEURO AI Assistant · HS AI Solutions',
              icon: <Sparkles className="h-4 w-4 text-[var(--neuro-accent)]" />,
              run: () => {
                onAskAi(query.trim());
                onClose();
              },
            },
          ]
        : [];

    const combined = [...appEntries, ...webEntries, ...quickCommands];
    const filtered = q
      ? combined.filter(
          (item) =>
            item.label.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
        )
      : combined.slice(0, 8);

    return [...list, ...filtered, ...storeMatches, ...aiEntry].slice(0, 10);
  }, [
    query,
    mathResult,
    settings.isDark,
    settings.gameBoost,
    webApps,
    onAskAi,
    onClose,
    onCopyText,
    onLaunchApp,
    onLaunchWebApp,
    onToggleBoost,
    onToggleTheme,
  ]);

  if (!open) return null;

  const surfaceClass =
    settings.glassEnabled && !settings.liteMode
      ? 'glass-surface bg-white/88 dark:bg-slate-900/86 border border-slate-900/12 dark:border-white/14'
      : 'lite-surface bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700';

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && results[selectedIdx]) {
      e.preventDefault();
      results[selectedIdx].run();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center bg-slate-950/25 dark:bg-black/45 pt-[14vh] px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Neuro Spotlight"
        className={`animate-overlay-fade w-full max-w-[580px] overflow-hidden rounded-2xl shadow-[0_28px_80px_rgba(15,23,42,0.28)] dark:shadow-[0_32px_90px_rgba(0,0,0,0.6)] text-slate-900 dark:text-slate-100 ${surfaceClass}`}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200/80 dark:border-white/10">
          <Search className="h-5 w-5 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search apps, files, store, or type math like 24 * 12"
            aria-label="Spotlight search query"
            className="w-full bg-transparent text-[15px] placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 px-1.5 py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] whitespace-nowrap shrink-0"
          >
            Esc
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto neuro-scroll p-2">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching apps or commands for "{query}".
            </div>
          ) : (
            results.map((item, idx) => (
              <button
                key={item.key}
                type="button"
                onClick={item.run}
                onMouseEnter={() => setSelectedIdx(idx)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  idx === selectedIdx
                    ? 'bg-[var(--neuro-accent-soft)] text-slate-900 dark:text-white'
                    : 'hover:bg-slate-900/4 dark:hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900/5 dark:bg-white/8 shrink-0">
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium truncate ${
                        item.key === 'math-result' ? 'font-mono-tabular text-base font-semibold' : ''
                      }`}
                    >
                      {item.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                {item.key === 'math-result' && (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500 shrink-0">
                    <Copy className="h-3 w-3" />
                    Copy
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
