import React from 'react';
import { Check, Moon, Sun } from 'lucide-react';
import { STARTER_PACKS } from '../../data/catalog';
import type { AppId, OsSettings, StarterPack } from '../../types/os';

interface WelcomeAppProps {
  settings: OsSettings;
  installedIds: string[];
  onSetTheme: (isDark: boolean) => void;
  onInstallPack: (pack: StarterPack) => void;
  onOpenApp: (appId: AppId) => void;
}

export function WelcomeApp({
  settings,
  installedIds,
  onSetTheme,
  onInstallPack,
  onOpenApp,
}: WelcomeAppProps) {
  return (
    <div className="h-full overflow-y-auto neuro-scroll p-6 space-y-6">
      <div className="space-y-1.5">
        <h3 className="text-2xl font-semibold tracking-tight">Welcome to NEURO OS</h3>
        <p className="text-xs font-medium text-[var(--neuro-accent)]">
          HS AI Solutions · Intelligence That Powers Possibility.
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
          Choose your look, launch NEURO AI or NEURO Code IDE, and optionally install a curated
          starter pack. Every compatibility layer sleeps at 0 MB idle RAM until you launch an app.
        </p>
      </div>

      <section className="space-y-2.5">
        <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          Desktop Appearance
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onSetTheme(false)}
            className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
              !settings.isDark
                ? 'border-[var(--neuro-accent)] bg-[var(--neuro-accent-soft)]'
                : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
            }`}
          >
            <Sun className="h-5 w-5 text-amber-500 shrink-0" />
            <div>
              <div className="text-sm font-semibold">Light Mode</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Frosted pearl glass surfaces
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSetTheme(true)}
            className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
              settings.isDark
                ? 'border-[var(--neuro-accent)] bg-[var(--neuro-accent-soft)]'
                : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
            }`}
          >
            <Moon className="h-5 w-5 text-sky-400 shrink-0" />
            <div>
              <div className="text-sm font-semibold">Dark Mode</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Deep obsidian low-glare canvas
              </div>
            </div>
          </button>
        </div>
      </section>

      <section className="space-y-2.5">
        <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          Optional Starter Packs
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {STARTER_PACKS.map((pack) => {
            const allInstalled = pack.appIds.every((id) => installedIds.includes(id));
            return (
              <div
                key={pack.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-4"
              >
                <div className="space-y-1">
                  <div className="text-sm font-semibold">{pack.name}</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{pack.summary}</p>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {pack.appIds.length} apps
                  </span>
                  <button
                    type="button"
                    disabled={allInstalled}
                    onClick={() => onInstallPack(pack)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-opacity whitespace-nowrap ${
                      allInstalled
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 cursor-default'
                        : 'bg-[var(--neuro-accent)] text-white hover:opacity-90'
                    }`}
                  >
                    {allInstalled && <Check className="h-3.5 w-3.5" />}
                    {allInstalled ? 'Installed' : 'Install Pack'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200/80 dark:border-white/10">
        <button
          type="button"
          onClick={() => onOpenApp('neuro-ai')}
          className="rounded-lg border border-slate-200 dark:border-white/12 px-3.5 py-2 text-xs font-medium hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors"
        >
          Open NEURO AI
        </button>
        <button
          type="button"
          onClick={() => onOpenApp('wallpaper')}
          className="rounded-lg border border-slate-200 dark:border-white/12 px-3.5 py-2 text-xs font-medium hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors"
        >
          Browse Wallpapers
        </button>
        <button
          type="button"
          onClick={() => onOpenApp('store')}
          className="rounded-lg bg-[var(--neuro-accent)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 transition-opacity"
        >
          Open Store
        </button>
      </div>
    </div>
  );
}
