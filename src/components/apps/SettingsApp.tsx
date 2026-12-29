import React, { useRef } from 'react';
import { Download, Upload } from 'lucide-react';
import { ACCENTS } from '../../data/catalog';
import type { HardwareTier, NeuroWorkspaceProfile, OsSettings, WallpaperDef } from '../../types/os';
import { NEURO_BRAND } from '../../utils/neuroAi';
import { getTierMeta } from '../../utils/osEngine';

interface SettingsAppProps {
  settings: OsSettings;
  activeWallpaper: WallpaperDef;
  version: string;
  kernelVersion: string;
  profile: NeuroWorkspaceProfile;
  onUpdateSettings: (patch: Partial<OsSettings>) => void;
  onUpdateProfile: (patch: Partial<NeuroWorkspaceProfile>) => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (file: File) => void;
  onToggleTheme: () => void;
}

const TIERS: HardwareTier[] = ['ultra', 'balanced', 'legacy-gpu', 'feather'];

export function SettingsApp({
  settings,
  activeWallpaper,
  version,
  kernelVersion,
  profile,
  onUpdateSettings,
  onUpdateProfile,
  onExportWorkspace,
  onImportWorkspace,
  onToggleTheme,
}: SettingsAppProps) {
  const tierMeta = getTierMeta(settings.hardwareTier);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleRow = (
    id: string,
    title: string,
    subtitle: string,
    checked: boolean,
    onChange: (next: boolean) => void
  ) => (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-slate-200/70 dark:border-white/8 last:border-b-0">
      <div>
        <label htmlFor={id} className="block text-sm font-medium cursor-pointer">
          {title}
        </label>
        <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] ${
          checked ? 'bg-[var(--neuro-accent)]' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="h-full overflow-y-auto neuro-scroll p-5 space-y-6">
      {/* Live Desktop Preview */}
      <div className="relative h-36 w-full overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/10">
        {activeWallpaper.kind === 'gradient' ? (
          <div className="h-full w-full" style={{ background: activeWallpaper.gradientCss }} />
        ) : (
          <img
            src={activeWallpaper.src}
            alt="Active wallpaper preview"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        )}
        <div
          className={`absolute inset-x-4 top-3 flex h-6 items-center justify-between rounded-md px-3 text-[11px] font-medium ${
            settings.glassEnabled && !settings.liteMode
              ? 'glass-surface bg-white/65 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100'
              : 'bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100'
          }`}
        >
          <span>NEURO OS</span>
          <span className="tabular-nums">
            {settings.isDark ? 'Dark' : 'Light'} · {settings.accent}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-2 flex justify-center">
          <div
            className={`flex items-center gap-2 px-3 py-1.5 border ${
              settings.floatingDock ? '' : 'w-full justify-center rounded-none'
            } ${
              settings.glassEnabled && !settings.liteMode
                ? 'glass-surface bg-white/60 dark:bg-slate-900/60 border-white/50 dark:border-white/15'
                : 'bg-white/95 dark:bg-slate-900/95 border-slate-300 dark:border-slate-700'
            }`}
            style={{
              borderRadius: settings.floatingDock ? (settings.continuousCorners ? 14 : 8) : 0,
            }}
          >
            {['bg-blue-500', 'bg-emerald-500', 'bg-slate-700', 'bg-indigo-500'].map((c, idx) => (
              <span
                key={idx}
                className={`h-5 w-5 ${c}`}
                style={{ borderRadius: settings.continuousCorners ? 6 : 3 }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Accent Colors */}
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold">Accent Color</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Applied to active controls, focus rings, and running dock indicators.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {ACCENTS.map((accent) => {
            const selected = settings.accent === accent.name;
            return (
              <button
                key={accent.name}
                type="button"
                onClick={() => onUpdateSettings({ accent: accent.name })}
                aria-pressed={selected}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  selected
                    ? 'border-[var(--neuro-accent)] bg-[var(--neuro-accent-soft)] text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: accent.hex }}
                  aria-hidden="true"
                />
                {accent.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Surface & Theme Toggles */}
      <section className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.03] px-4 py-1">
        {toggleRow(
          'sw-dark-mode',
          'Dark Mode',
          'Switch desktop shell, windows, and wallpaper tone between Light and Dark.',
          settings.isDark,
          () => onToggleTheme()
        )}
        {toggleRow(
          'sw-liquid-glass',
          'Liquid Glass Blur',
          'Frosted translucency across the Top Bar, Dock, Spotlight, and windows.',
          settings.glassEnabled && !settings.liteMode,
          (next) => onUpdateSettings({ glassEnabled: next, liteMode: !next })
        )}
        {toggleRow(
          'sw-continuous-corners',
          'Continuous Corners',
          'Use smooth rounded squircle geometry on windows and Dock icons.',
          settings.continuousCorners,
          (next) => onUpdateSettings({ continuousCorners: next })
        )}
        {toggleRow(
          'sw-floating-dock',
          'Floating Dock',
          'Detach the application Dock from the bottom screen edge.',
          settings.floatingDock,
          (next) => onUpdateSettings({ floatingDock: next })
        )}
        {toggleRow(
          'sw-game-boost',
          'Game Boost',
          'Pause visual motion and reduce compositor overhead for peak frame pacing.',
          settings.gameBoost,
          (next) => onUpdateSettings({ gameBoost: next, liteMode: next ? true : settings.liteMode })
        )}
      </section>

      {/* Dock Sliders */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold">Dock Geometry</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium">Icon Size</span>
              <span className="font-mono-tabular text-slate-500">{settings.dockIconSize}px</span>
            </div>
            <input
              type="range"
              min={38}
              max={54}
              value={settings.dockIconSize}
              onChange={(e) => onUpdateSettings({ dockIconSize: Number(e.target.value) })}
              className="w-full accent-[var(--neuro-accent)]"
            />
          </label>
          <label className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium">Magnification</span>
              <span className="font-mono-tabular text-slate-500">{settings.dockMagnification}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={32}
              value={settings.dockMagnification}
              onChange={(e) => onUpdateSettings({ dockMagnification: Number(e.target.value) })}
              className="w-full accent-[var(--neuro-accent)]"
            />
          </label>
          <label className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium">Edge Margin</span>
              <span className="font-mono-tabular text-slate-500">{settings.dockMargin}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              disabled={!settings.floatingDock}
              value={settings.dockMargin}
              onChange={(e) => onUpdateSettings({ dockMargin: Number(e.target.value) })}
              className="w-full accent-[var(--neuro-accent)] disabled:opacity-40"
            />
          </label>
        </div>
      </section>

      {/* Hardware Profile */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Adaptive Hardware Tier</h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">{tierMeta.summary}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-lg bg-slate-900/5 dark:bg-white/5 p-1">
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
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                settings.hardwareTier === tier
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>
      </section>

      {/* HS AI Solutions Local Workspace & Offline-Safe Backup */}
      <section className="space-y-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.03] p-4">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold">HS AI Workspace &amp; Offline Mode</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Local-first profile stored in your browser. Export or restore a JSON snapshot anytime without a cloud account.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-200">Display Name</span>
            <input
              type="text"
              value={profile.displayName}
              onChange={(e) => onUpdateProfile({ displayName: e.target.value.slice(0, 48) })}
              className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-200">Workspace Handle</span>
            <input
              type="text"
              value={profile.handle}
              onChange={(e) => onUpdateProfile({ handle: e.target.value.slice(0, 48) })}
              className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
            />
          </label>
        </div>

        {toggleRow(
          'sw-offline-mode',
          'Offline-Safe Mode',
          'Keep desktop, Files, and Code IDE strictly local and pause NEURO AI network calls.',
          profile.offlineMode,
          (next) => onUpdateProfile({ offlineMode: next })
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {profile.lastExportAt
              ? `Last local backup: ${profile.lastExportAt}`
              : 'No local backup exported yet'}
          </span>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportWorkspace(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/14 px-3 py-1.5 text-xs font-medium hover:bg-slate-900/5 dark:hover:bg-white/8 transition-colors"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Backup
            </button>
            <button
              type="button"
              onClick={onExportWorkspace}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--neuro-accent)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
            >
              <Download className="h-3.5 w-3.5" />
              Export Backup
            </button>
          </div>
        </div>
      </section>

      {/* About NEURO OS */}
      <section className="space-y-2 rounded-xl border border-slate-200/80 dark:border-white/10 p-4 text-xs">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">About {NEURO_BRAND.productName}</h3>
          <span className="font-mono-tabular text-slate-500 dark:text-slate-400">v{version}</span>
        </div>
        <p className="font-medium text-[var(--neuro-accent)]">
          {NEURO_BRAND.company} · {NEURO_BRAND.tagline}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-slate-600 dark:text-slate-300">
          <div>Kernel profile: <span className="font-mono-tabular">{kernelVersion}</span></div>
          <div>Edition: USB-Only Live (Debian 13 base)</div>
        </div>
        <p className="pt-2 border-t border-slate-200/70 dark:border-white/8 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Underlying desktop compatibility runtime attribution: MIT License, Copyright (c) 2026 GleamOS Contributors. Rebranded and extended as {NEURO_BRAND.productName} by {NEURO_BRAND.company}.
        </p>
      </section>
    </div>
  );
}
