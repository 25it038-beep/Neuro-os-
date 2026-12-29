import React, { useState } from 'react';
import { Check, Copy, Wrench } from 'lucide-react';
import type { OsSettings } from '../../types/os';
import type { BenchmarkMetrics } from '../../utils/osEngine';

interface BenchAppProps {
  version: string;
  kernelVersion: string;
  settings: OsSettings;
  metrics: BenchmarkMetrics;
  openWindowCount: number;
  installedCount: number;
  onCopyStats: (text: string) => void;
  onRunAutoRepair: () => void;
  onOpenIsoBuilder: () => void;
}

export function BenchApp({
  version,
  kernelVersion,
  settings,
  metrics,
  openWindowCount,
  installedCount,
  onCopyStats,
  onRunAutoRepair,
  onOpenIsoBuilder,
}: BenchAppProps) {
  const [copied, setCopied] = useState(false);
  const [repairNote, setRepairNote] = useState<string | null>(null);

  const neuroBarPct = Math.max(8, Math.min(100, (metrics.osUsedMb / metrics.windowsBaselineMb) * 100));

  const handleCopy = () => {
    const summary = `Neuro OS ${version} | Kernel: ${kernelVersion} | RAM: ${metrics.osUsedMb} MB vs Windows 11 ${metrics.windowsBaselineMb} MB (${metrics.savedPercent}% lighter) | Tier: ${metrics.tierLabel} | ZRAM: ${metrics.zramMb} MB zstd`;
    onCopyStats(summary);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleRepair = () => {
    onRunAutoRepair();
    setRepairNote('Audio, ZRAM, Wi-Fi profile, and package cache verified cleanly.');
  };

  return (
    <div className="h-full overflow-y-auto neuro-scroll p-5 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">System Bench & Health</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Neuro OS {version} · Linux {kernelVersion} · {metrics.tierLabel} tier
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenIsoBuilder}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/12 px-3 py-1.5 text-xs font-medium hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors whitespace-nowrap"
          >
            Build ISO
          </button>
          <button
            type="button"
            onClick={handleRepair}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/12 px-3 py-1.5 text-xs font-medium hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors whitespace-nowrap"
          >
            <Wrench className="h-3.5 w-3.5" />
            Auto-Repair
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--neuro-accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Stats'}
          </button>
        </div>
      </div>

      {repairNote && (
        <div className="rounded-lg bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {repairNote}
        </div>
      )}

      {/* RAM Comparison */}
      <section className="space-y-4 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h4 className="text-sm font-semibold">Memory Footprint Comparison</h4>
          <span className="font-mono-tabular text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            {metrics.savedMb.toLocaleString()} MB saved ({metrics.savedPercent}%)
          </span>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium">
                Neuro OS ({openWindowCount} {openWindowCount === 1 ? 'window' : 'windows'} open)
              </span>
              <span className="font-mono-tabular font-semibold">{metrics.osUsedMb.toLocaleString()} MB</span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-[var(--neuro-accent)] transition-all duration-300"
                style={{ width: `${neuroBarPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">Windows 11 Idle Baseline</span>
              <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                {metrics.windowsBaselineMb.toLocaleString()} MB
              </span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div className="h-full w-full rounded-full bg-slate-400/70 dark:bg-slate-600" />
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200/80 dark:border-white/10 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Cold Boot</div>
          <div className="mt-1 font-mono-tabular text-lg font-semibold">{metrics.bootSeconds}s</div>
        </div>
        <div className="rounded-xl border border-slate-200/80 dark:border-white/10 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">ZRAM (zstd)</div>
          <div className="mt-1 font-mono-tabular text-lg font-semibold">
            {(metrics.zramMb / 1024).toFixed(1)} GB
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 dark:border-white/10 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Compat Idle</div>
          <div className="mt-1 font-mono-tabular text-lg font-semibold">0 MB</div>
        </div>
        <div className="rounded-xl border border-slate-200/80 dark:border-white/10 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Store Apps</div>
          <div className="mt-1 font-mono-tabular text-lg font-semibold">{installedCount}</div>
        </div>
      </section>

      {/* Compatibility Layers Overview */}
      <section className="space-y-2">
        <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          On-Demand Compatibility Subsystems
        </h4>
        <div className="divide-y divide-slate-200/70 dark:divide-white/8 rounded-xl border border-slate-200/80 dark:border-white/10">
          {[
            { name: 'Windows (.exe / .msi)', engine: 'Wine 10 WoW64 + DXVK', state: 'Sleeping · 0 MB' },
            { name: 'Android (.apk)', engine: 'Waydroid Multi-Window', state: 'Sleeping · 0 MB' },
            { name: 'macOS (.dmg Preview)', engine: 'Darling Darwin Runtime', state: 'Sleeping · 0 MB' },
            { name: 'Compositor Mode', engine: settings.liteMode ? 'Lite Mode (Zero Blur)' : 'Liquid Glass', state: settings.gameBoost ? 'Game Boost On' : 'Normal' },
          ].map((row) => (
            <div key={row.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
              <div>
                <div className="font-medium">{row.name}</div>
                <div className="text-slate-500 dark:text-slate-400">{row.engine}</div>
              </div>
              <span className="font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
                {row.state}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
