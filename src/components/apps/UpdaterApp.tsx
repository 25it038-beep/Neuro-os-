import React from 'react';
import { CheckCircle2, Download, History, RefreshCw } from 'lucide-react';
import type { UpdaterState } from '../../types/os';

interface UpdaterAppProps {
  updater: UpdaterState;
  includeSystemUpdates: boolean;
  onToggleSystemUpdates: (next: boolean) => void;
  onCheckUpdates: () => void;
  onInstallUpdate: () => void;
  onRollback: () => void;
}

export function UpdaterApp({
  updater,
  includeSystemUpdates,
  onToggleSystemUpdates,
  onCheckUpdates,
  onInstallUpdate,
  onRollback,
}: UpdaterAppProps) {
  const busy = updater.status === 'checking' || updater.status === 'installing';

  return (
    <div className="flex h-full flex-col justify-between p-6 overflow-y-auto neuro-scroll">
      <div className="space-y-6">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold tracking-tight">Neuro Updater</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Current version <span className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">{updater.currentVersion}</span>
            {updater.lastChecked ? ` · Checked ${updater.lastChecked}` : ''}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-5 space-y-3">
          {updater.status === 'checking' && (
            <div className="flex items-center gap-3 text-sm font-medium">
              <RefreshCw className="h-4 w-4 animate-spin text-[var(--neuro-accent)]" />
              Checking signed release manifest...
            </div>
          )}

          {updater.status === 'installing' && (
            <div className="flex items-center gap-3 text-sm font-medium">
              <Download className="h-4 w-4 animate-pulse text-[var(--neuro-accent)]" />
              Creating rollback snapshot and applying update...
            </div>
          )}

          {updater.status === 'available' && updater.availableVersion && (
            <>
              <div className="text-sm font-semibold">
                Neuro OS {updater.availableVersion} is ready to install
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Includes smoother Dock spring interpolation, updated Wayland compositor presets,
                and signed Ed25519 rollback snapshot protection.
              </p>
            </>
          )}

          {(updater.status === 'up-to-date' ||
            updater.status === 'updated' ||
            updater.status === 'idle' ||
            updater.status === 'rolled-back') && (
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-semibold">
                  {updater.status === 'updated'
                    ? `Updated to Neuro OS ${updater.currentVersion}`
                    : updater.status === 'rolled-back'
                      ? `Rolled back to Neuro OS ${updater.currentVersion}`
                      : 'System is up to date'}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {updater.rollbackVersion
                    ? `Rollback snapshot available for version ${updater.rollbackVersion}.`
                    : 'Run a check anytime to fetch the latest signed desktop release.'}
                </p>
              </div>
            </div>
          )}
        </div>

        <label className="flex items-start gap-2.5 text-xs cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeSystemUpdates}
            onChange={(e) => onToggleSystemUpdates(e.target.checked)}
            disabled={busy}
            className="mt-0.5 rounded accent-[var(--neuro-accent)]"
          />
          <span>
            <span className="font-medium block">Also update base system packages</span>
            <span className="text-slate-500 dark:text-slate-400">
              Off by default to keep desktop libraries stable across releases.
            </span>
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-200/80 dark:border-white/10">
        <button
          type="button"
          disabled={!updater.rollbackVersion || busy}
          onClick={onRollback}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/12 px-3.5 py-2 text-xs font-medium hover:bg-slate-900/5 dark:hover:bg-white/6 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <History className="h-3.5 w-3.5" />
          {updater.rollbackVersion ? `Rollback to ${updater.rollbackVersion}` : 'No Snapshot'}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCheckUpdates}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/12 px-3.5 py-2 text-xs font-medium hover:bg-slate-900/5 dark:hover:bg-white/6 disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Check for Updates
          </button>

          {updater.status === 'available' && (
            <button
              type="button"
              disabled={busy}
              onClick={onInstallUpdate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--neuro-accent)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Install Update
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
