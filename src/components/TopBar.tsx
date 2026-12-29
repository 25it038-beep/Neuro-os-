import React, { useEffect, useState } from 'react';
import { Lock, Moon, Search, Sliders, Sparkles, Sun } from 'lucide-react';
import type { OsSettings } from '../types/os';
import { NeuroLogoMark } from './AppIcons';

interface TopBarProps {
  activeWindowTitle: string | null;
  settings: OsSettings;
  controlOpen: boolean;
  onOpenSpotlight: () => void;
  onOpenAi: () => void;
  onToggleControlCenter: () => void;
  onToggleTheme: () => void;
  onOpenWelcome: () => void;
  onLock: () => void;
}

export function TopBar({
  activeWindowTitle,
  settings,
  controlOpen,
  onOpenSpotlight,
  onOpenAi,
  onToggleControlCenter,
  onToggleTheme,
  onOpenWelcome,
  onLock,
}: TopBarProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const surfaceClass =
    settings.glassEnabled && !settings.liteMode
      ? 'glass-surface bg-white/65 dark:bg-slate-950/60 border-b border-slate-900/8 dark:border-white/10'
      : 'lite-surface bg-white/95 dark:bg-slate-950/95 border-b border-slate-200 dark:border-slate-800';

  const dateStr = now.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const timeStr = now.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <header
      className={`relative z-40 flex h-9 w-full items-center justify-between px-4 text-xs font-medium text-slate-800 dark:text-slate-100 select-none ${surfaceClass}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenWelcome}
          className="inline-flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-slate-900/5 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] whitespace-nowrap shrink-0 transition-colors"
          aria-label="Open Welcome to Neuro OS"
        >
          <NeuroLogoMark className="h-4 w-4 text-[var(--neuro-accent)]" />
          <span className="font-semibold tracking-tight">NEURO OS</span>
        </button>
        {activeWindowTitle && (
          <>
            <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">
              /
            </span>
            <span className="truncate text-slate-600 dark:text-slate-300 max-w-[200px] sm:max-w-[300px]">
              {activeWindowTitle}
            </span>
          </>
        )}
      </div>

      <div className="hidden sm:flex items-center gap-2 tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
        <span>{dateStr}</span>
        <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">
          ·
        </span>
        <span className="font-semibold">{timeStr}</span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenAi}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-slate-900/6 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] whitespace-nowrap shrink-0 transition-colors"
          aria-label="Open NEURO AI Assistant"
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--neuro-accent)]" />
          <span className="hidden md:inline">NEURO AI</span>
        </button>
        <button
          type="button"
          onClick={onOpenSpotlight}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-slate-900/6 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] whitespace-nowrap shrink-0 transition-colors"
          aria-label="Open Spotlight search"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Search</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center justify-center rounded-md p-1.5 hover:bg-slate-900/6 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] shrink-0 transition-colors"
          aria-label={settings.isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {settings.isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={onLock}
          className="inline-flex items-center justify-center rounded-md p-1.5 hover:bg-slate-900/6 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] shrink-0 transition-colors"
          aria-label="Lock desktop"
          title="Lock desktop"
        >
          <Lock className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onToggleControlCenter}
          aria-expanded={controlOpen}
          className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] whitespace-nowrap shrink-0 transition-colors ${
            controlOpen
              ? 'bg-slate-900/10 dark:bg-white/15'
              : 'hover:bg-slate-900/6 dark:hover:bg-white/10'
          }`}
          aria-label="Toggle Control Center"
        >
          <Sliders className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Controls</span>
        </button>
      </div>
    </header>
  );
}
