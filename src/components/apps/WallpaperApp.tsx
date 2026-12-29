import React, { useRef } from 'react';
import { Check, Upload } from 'lucide-react';
import type { OsSettings, WallpaperDef } from '../../types/os';

interface WallpaperAppProps {
  wallpapers: WallpaperDef[];
  settings: OsSettings;
  onSelectWallpaper: (wallpaper: WallpaperDef) => void;
  onUpdateSettings: (patch: Partial<OsSettings>) => void;
  onUploadWallpaper: (file: File) => void;
}

export function WallpaperApp({
  wallpapers,
  settings,
  onSelectWallpaper,
  onUpdateSettings,
  onUploadWallpaper,
}: WallpaperAppProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const groups: WallpaperDef['group'][] = [
    'Signature',
    'Landscapes',
    'Liquid Silk',
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200/80 dark:border-white/10">
        <div>
          <h3 className="text-base font-semibold tracking-tight">Wallpaper Studio</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {wallpapers.length} curated backdrops · upload PNG, JPG, or WebP
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
            <input
              type="checkbox"
              checked={settings.autoSyncWallpaper}
              onChange={(e) => onUpdateSettings({ autoSyncWallpaper: e.target.checked })}
              className="rounded accent-[var(--neuro-accent)]"
            />
            Sync with Light / Dark
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadWallpaper(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--neuro-accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Image
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto neuro-scroll p-5 space-y-6">
        {groups.map((group) => {
          const items = wallpapers.filter((w) => w.group === group);
          if (items.length === 0) return null;
          const gridClass =
            group === 'Signature'
              ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5';
          return (
            <section key={group} className="space-y-3">
              <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">{group}</h4>
              <div className={gridClass}>
                {items.map((wp) => {
                  const selected = settings.wallpaperId === wp.id;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => onSelectWallpaper(wp)}
                      aria-pressed={selected}
                      className={`group relative overflow-hidden rounded-xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] ${
                        selected
                          ? 'border-[var(--neuro-accent)] ring-2 ring-[var(--neuro-accent)]/35'
                          : 'border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
                      }`}
                    >
                      <div className="relative aspect-video w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                        {wp.kind === 'gradient' ? (
                          <div
                            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                            style={{ background: wp.gradientCss }}
                          />
                        ) : (
                          <img
                            src={wp.src}
                            alt={wp.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        )}
                        {selected && (
                          <span className="absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--neuro-accent)] text-white shadow">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white/90 dark:bg-slate-900/90">
                        <span className="text-xs font-medium truncate">{wp.name}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                          {wp.tone}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
