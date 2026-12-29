import React from 'react';
import { Layers, Lock, Moon, Sun, Zap } from 'lucide-react';
import type { AppId, HardwareTier, OsSettings } from '../types/os';

interface ControlCenterProps {
  open: boolean;
  settings: OsSettings;
  ramUsedMb: number;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<OsSettings>) => void;
  onToggleTheme: () => void;
  onOpenApp: (appId: AppId) => void;
  onLock: () => void;
}

const TIERS: HardwareTier[] = ['ultra', 'balanced', 'legacy-gpu', 'feather'];

export function ControlCenter({
  open,
  settings,
  ramUsedMb,
  onClose,
  onUpdateSettings,
  onToggleTheme,
  onOpenApp,
  onLock,
}: ControlCenterProps) {
  if (!open) return null;

  const surfaceClass =
    settings.glassEnabled && !settings.liteMode
      ? 'glass-surface bg-white/84 dark:bg-slate-900/82 border border-slate-900/12 dark:border-white/14'
      : 'lite-surface bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700';

  return (
    <div
      className="fixed inset-0 z-50"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Control Center"
        className={`animate-overlay-fade absolute right-3 top-11 w-[312px] rounded-2xl p-4 shadow-[0_20px_56px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.55)] text-slate-900 dark:text-slate-100 ${surfaceClass}`}
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200/80 dark:border-white/10">
          <div>
            <div className="text-sm font-semibold">Control Center</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {ramUsedMb} MB active · 0 MB compat idle
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onOpenApp('settings');
              onClose();
            }}
            className="text-xs font-medium text-[var(--neuro-accent)] hover:underline whitespace-nowrap shrink-0"
          >
            Settings
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mb-4">
          <button
            type="button"
            onClick={onToggleTheme}
            className={`flex flex-col items-start gap-2 rounded-xl p-3 text-left transition-colors ${
              settings.isDark
                ? 'bg-[var(--neuro-accent)] text-white'
                : 'bg-slate-900/5 dark:bg-white/6 hover:bg-slate-900/10 dark:hover:bg-white/10'
            }`}
          >
            {settings.isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            <div>
              <div className="text-xs font-semibold">{settings.isDark ? 'Dark Mode' : 'Light Mode'}</div>
              <div className={`text-[11px] ${settings.isDark ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'}`}>
                Auto theme sync
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                glassEnabled: !settings.glassEnabled,
                liteMode: settings.glassEnabled ? true : false,
              })
            }
            className={`flex flex-col items-start gap-2 rounded-xl p-3 text-left transition-colors ${
              settings.glassEnabled && !settings.liteMode
                ? 'bg-[var(--neuro-accent)] text-white'
                : 'bg-slate-900/5 dark:bg-white/6 hover:bg-slate-900/10 dark:hover:bg-white/10'
            }`}
          >
            <Layers className="h-4 w-4" />
            <div>
              <div className="text-xs font-semibold">
                {settings.glassEnabled && !settings.liteMode ? 'Liquid Glass' : 'Lite Mode'}
              </div>
              <div
                className={`text-[11px] ${
                  settings.glassEnabled && !settings.liteMode
                    ? 'text-white/80'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {settings.glassEnabled && !settings.liteMode ? 'Blur active' : 'Zero GPU blur'}
              </div>
            </div>
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            onUpdateSettings({
              gameBoost: !settings.gameBoost,
              liteMode: !settings.gameBoost ? true : settings.liteMode,
            })
          }
          className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 mb-4 text-left transition-colors ${
            settings.gameBoost
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-900/5 dark:bg-white/6 hover:bg-slate-900/10 dark:hover:bg-white/10'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Zap className="h-4 w-4" />
            <div>
              <div className="text-xs font-semibold">Game Boost</div>
              <div className={`text-[11px] ${settings.gameBoost ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'}`}>
                {settings.gameBoost ? 'Max FPS profile active' : 'Pause motion & save RAM'}
              </div>
            </div>
          </div>
          <span className="text-xs font-medium">{settings.gameBoost ? 'On' : 'Off'}</span>
        </button>

        <div className="space-y-2">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Hardware Profile
          </div>
          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-900/5 dark:bg-white/5 p-1">
            {TIERS.map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    hardwareTier: tier,
                    liteMode: tier === 'legacy-gpu' || tier === 'feather',
                  })
                }
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  settings.hardwareTier === tier
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onLock();
          }}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 dark:border-white/10 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/8 transition-colors"
        >
          <Lock className="h-3.5 w-3.5" />
          Lock Desktop
        </button>
      </div>
    </div>
  );
}
