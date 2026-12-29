import React, { useState } from 'react';
import type { AppId, OsSettings, WebAppEntry, WindowState } from '../types/os';
import { APP_META, AppIconTile, DOCK_APPS, WebAppIconTile } from './AppIcons';

interface DockProps {
  settings: OsSettings;
  windows: WindowState[];
  pinnedWebApps: WebAppEntry[];
  onLaunchApp: (appId: AppId) => void;
  onLaunchWebApp: (app: WebAppEntry) => void;
}

export function Dock({
  settings,
  windows,
  pinnedWebApps,
  onLaunchApp,
  onLaunchWebApp,
}: DockProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const surfaceClass =
    settings.glassEnabled && !settings.liteMode
      ? 'glass-surface bg-white/60 dark:bg-slate-900/60 border border-white/65 dark:border-white/14 shadow-[0_14px_40px_rgba(15,23,42,0.16)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)]'
      : 'lite-surface bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-lg';

  const getScale = (idx: number): number => {
    if (hoveredIdx === null || settings.liteMode || settings.dockMagnification <= 0) return 1;
    const distance = Math.abs(hoveredIdx - idx);
    if (distance === 0) return 1 + settings.dockMagnification / 100;
    if (distance === 1) return 1 + settings.dockMagnification / 220;
    return 1;
  };

  const baseSize = Math.min(54, Math.max(38, settings.dockIconSize));
  const bottomOffset = settings.floatingDock ? settings.dockMargin : 0;
  const dockRadius = settings.floatingDock
    ? settings.continuousCorners
      ? 22
      : 14
    : 0;

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-40 flex justify-center ${
        settings.floatingDock ? 'px-2' : ''
      }`}
      style={{ bottom: bottomOffset }}
    >
      <nav
        aria-label="Application Dock"
        onMouseLeave={() => setHoveredIdx(null)}
        className={`pointer-events-auto flex items-end gap-1.5 sm:gap-2 px-2.5 py-2 max-w-full overflow-x-auto neuro-scroll ${
          settings.floatingDock ? '' : 'w-full justify-center border-x-0 border-b-0'
        } ${surfaceClass}`}
        style={{ borderRadius: dockRadius }}
      >
        {DOCK_APPS.map((appId, idx) => {
          const meta = APP_META[appId];
          const isOpen = windows.some((w) => w.appId === appId);
          const scale = getScale(idx);

          return (
            <button
              key={appId}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              onClick={() => onLaunchApp(appId)}
              aria-label={`Open ${meta.label}`}
              title={meta.shortcut ? `${meta.label} (${meta.shortcut})` : meta.label}
              className="group relative flex flex-col items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] rounded-xl shrink-0"
            >
              <span
                style={{
                  transform: `translateY(${hoveredIdx === idx && !settings.liteMode ? -5 : 0}px) scale(${scale})`,
                  transformOrigin: 'bottom center',
                  transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                <AppIconTile
                  appId={appId}
                  sizePx={baseSize}
                  continuous={settings.continuousCorners}
                />
              </span>
              <span
                className={`mt-1.5 h-[3px] rounded-full transition-all duration-150 ${
                  isOpen
                    ? 'w-3.5 bg-[var(--neuro-accent)] opacity-100'
                    : 'w-1 opacity-0'
                }`}
                aria-hidden="true"
              />
              <span className="pointer-events-none absolute -top-9 rounded-md bg-slate-900/90 dark:bg-slate-100/95 px-2 py-1 text-[11px] font-medium text-white dark:text-slate-900 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-md">
                {meta.shortLabel}
              </span>
            </button>
          );
        })}

        {pinnedWebApps.length > 0 && (
          <div
            className="mx-1 self-center h-7 w-px bg-slate-900/12 dark:bg-white/15 shrink-0"
            aria-hidden="true"
          />
        )}

        {pinnedWebApps.slice(0, 5).map((webApp, wIdx) => {
          const idx = DOCK_APPS.length + wIdx;
          const isOpen = windows.some(
            (w) => w.appId === 'webapp-viewer' && w.payload?.webApp?.id === webApp.id
          );
          const scale = getScale(idx);

          return (
            <button
              key={webApp.id}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              onClick={() => onLaunchWebApp(webApp)}
              aria-label={`Open web app ${webApp.name}`}
              title={`${webApp.name} · Web App`}
              className="group relative flex flex-col items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] rounded-xl shrink-0"
            >
              <span
                style={{
                  transform: `translateY(${hoveredIdx === idx && !settings.liteMode ? -5 : 0}px) scale(${scale})`,
                  transformOrigin: 'bottom center',
                  transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                <WebAppIconTile
                  id={webApp.id}
                  name={webApp.name}
                  sizePx={baseSize}
                  continuous={settings.continuousCorners}
                />
              </span>
              <span
                className={`mt-1.5 h-[3px] rounded-full transition-all duration-150 ${
                  isOpen
                    ? 'w-3.5 bg-[var(--neuro-accent)] opacity-100'
                    : 'w-1 opacity-0'
                }`}
                aria-hidden="true"
              />
              <span className="pointer-events-none absolute -top-9 rounded-md bg-slate-900/90 dark:bg-slate-100/95 px-2 py-1 text-[11px] font-medium text-white dark:text-slate-900 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-md">
                {webApp.name}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
