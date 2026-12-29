import React from 'react';
import type { AppId, CatalogItem } from '../types/os';

export interface AppMeta {
  id: AppId;
  label: string;
  shortLabel: string;
  shortcut?: string;
  defaultSize: { width: number; height: number };
}

export const APP_META: Record<AppId, AppMeta> = {
  'neuro-ai': {
    id: 'neuro-ai',
    label: 'NEURO AI Assistant',
    shortLabel: 'NEURO AI',
    shortcut: 'Win+A',
    defaultSize: { width: 760, height: 590 },
  },
  'neuro-code': {
    id: 'neuro-code',
    label: 'NEURO Code IDE',
    shortLabel: 'Code IDE',
    defaultSize: { width: 920, height: 610 },
  },
  files: {
    id: 'files',
    label: 'Files',
    shortLabel: 'Files',
    shortcut: 'Win+E',
    defaultSize: { width: 840, height: 530 },
  },
  store: {
    id: 'store',
    label: 'Neuro Store',
    shortLabel: 'Store',
    defaultSize: { width: 940, height: 610 },
  },
  iso: {
    id: 'iso',
    label: 'ISO Builder',
    shortLabel: 'ISO Builder',
    defaultSize: { width: 960, height: 640 },
  },
  wallpaper: {
    id: 'wallpaper',
    label: 'Wallpaper Studio',
    shortLabel: 'Wallpapers',
    defaultSize: { width: 840, height: 570 },
  },
  webapps: {
    id: 'webapps',
    label: 'Web Apps',
    shortLabel: 'Web Apps',
    defaultSize: { width: 800, height: 540 },
  },
  bench: {
    id: 'bench',
    label: 'Bench & Health',
    shortLabel: 'Bench',
    shortcut: 'Win+B',
    defaultSize: { width: 700, height: 625 },
  },
  clipboard: {
    id: 'clipboard',
    label: 'Clipboard History',
    shortLabel: 'Clipboard',
    shortcut: 'Win+V',
    defaultSize: { width: 520, height: 490 },
  },
  terminal: {
    id: 'terminal',
    label: 'Terminal',
    shortLabel: 'Terminal',
    shortcut: 'Win+X',
    defaultSize: { width: 740, height: 470 },
  },
  updater: {
    id: 'updater',
    label: 'Neuro Updater',
    shortLabel: 'Updater',
    defaultSize: { width: 580, height: 470 },
  },
  settings: {
    id: 'settings',
    label: 'Appearance & Glass',
    shortLabel: 'Settings',
    shortcut: 'Win+I',
    defaultSize: { width: 780, height: 580 },
  },
  welcome: {
    id: 'welcome',
    label: 'Welcome to Neuro OS',
    shortLabel: 'Welcome',
    defaultSize: { width: 760, height: 550 },
  },
  'webapp-viewer': {
    id: 'webapp-viewer',
    label: 'Web App',
    shortLabel: 'Web App',
    defaultSize: { width: 840, height: 560 },
  },
};

export const DOCK_APPS: AppId[] = [
  'neuro-ai',
  'neuro-code',
  'files',
  'store',
  'iso',
  'wallpaper',
  'webapps',
  'bench',
  'clipboard',
  'terminal',
  'updater',
  'settings',
];

export function NeuroLogoMark({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.2" y="2.2" width="19.6" height="19.6" rx="6" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M8.2 16.2V7.8L15.8 16.2V7.8"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Rich, layered modern desktop squircle icon artwork for every Neuro OS app.
 */
export function AppIconArtwork({ appId, className = 'w-full h-full' }: { appId: AppId; className?: string }) {
  const uid = `neuro-${appId}`;
  switch (appId) {
    case 'neuro-ai':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0B1120" />
              <stop offset="55%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#06B6D4" />
            </linearGradient>
            <linearGradient id={`${uid}-core`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#67E8F9" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <circle cx="32" cy="32" r="17" fill="none" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.8" />
          <circle cx="32" cy="32" r="11" fill="none" stroke="#67E8F9" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="5 4" />
          <path
            d="M32 14l3.6 14.4L50 32l-14.4 3.6L32 50l-3.6-14.4L14 32l14.4-3.6L32 14z"
            fill={`url(#${uid}-core)`}
          />
          <circle cx="32" cy="32" r="3.4" fill="#0B1120" />
        </svg>
      );
    case 'neuro-code':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <rect x="9" y="12" width="46" height="40" rx="8" fill="#020617" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1.5" />
          <path d="M24 25l-7 7 7 7M40 25l7 7-7 7" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M34.5 22l-5 20" stroke="#67E8F9" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'files':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60B8FF" />
              <stop offset="100%" stopColor="#1D6FEB" />
            </linearGradient>
            <linearGradient id={`${uid}-front`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A9DCFF" />
              <stop offset="100%" stopColor="#3B93F7" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <path d="M12 20.5c0-2.5 2-4.5 4.5-4.5h10.2c1.4 0 2.7.6 3.5 1.7l2.1 2.8H47.5c2.5 0 4.5 2 4.5 4.5V43c0 2.8-2.2 5-5 5H17c-2.8 0-5-2.2-5-5V20.5z" fill="#1C5EC9" fillOpacity="0.45" />
          <rect x="14" y="21" width="36" height="10" rx="3" fill="#F8FAFC" fillOpacity="0.92" />
          <path d="M12 27.5c0-2.2 1.8-4 4-4h32c2.2 0 4 1.8 4 4V43c0 2.8-2.2 5-5 5H17c-2.8 0-5-2.2-5-5V27.5z" fill={`url(#${uid}-front)`} />
          <rect x="12" y="23.5" width="40" height="2" rx="1" fill="#FFFFFF" fillOpacity="0.45" />
        </svg>
      );
    case 'store':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="52%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#4F46E5" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <path d="M23 24v-3.5C23 15.8 27 12 32 12s9 3.8 9 8.5V24" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" fill="none" />
          <rect x="14" y="22" width="36" height="28" rx="7" fill="#FFFFFF" fillOpacity="0.94" />
          <path d="M32 30l-8.5 11.5h17L32 30z" fill="#2563EB" fillOpacity="0.16" />
          <path d="M24.5 41.5L32 29l7.5 12.5" stroke="#2563EB" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="32" cy="40.5" r="2.2" fill="#38BDF8" />
        </svg>
      );
    case 'iso':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id={`${uid}-disc`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="45%" stopColor="#E0F2FE" />
              <stop offset="75%" stopColor="#5EEAD4" />
              <stop offset="100%" stopColor="#818CF8" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <circle cx="32" cy="32" r="20" fill={`url(#${uid}-disc)`} />
          <path d="M32 12a20 20 0 0 1 17.3 10L32 32V12z" fill="#FFFFFF" fillOpacity="0.38" />
          <path d="M32 52a20 20 0 0 1-17.3-10L32 32v20z" fill="#0F172A" fillOpacity="0.18" />
          <circle cx="32" cy="32" r="7.5" fill="#0F172A" fillOpacity="0.88" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="3.2" fill="#E2E8F0" />
        </svg>
      );
    case 'wallpaper':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="55%" stopColor="#14B8A6" />
              <stop offset="100%" stopColor="#0F766E" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <circle cx="43" cy="20" r="6" fill="#FDE68A" />
          <path d="M10 47l14-18 11 13 8-9 11 14v5c0 2.2-1.8 4-4 4H14c-2.2 0-4-1.8-4-4v-5z" fill="#064E3B" fillOpacity="0.72" />
          <path d="M10 50l14-15 11 11 9-8 10 12v2c0 2.2-1.8 4-4 4H14c-2.2 0-4-1.8-4-4v-2z" fill="#ECFDF5" fillOpacity="0.85" />
          <rect x="8" y="8" width="48" height="48" rx="11" fill="none" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1.5" />
        </svg>
      );
    case 'webapps':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#22D3EE" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <circle cx="32" cy="32" r="17" fill="#FFFFFF" fillOpacity="0.16" stroke="#FFFFFF" strokeWidth="2.8" />
          <ellipse cx="32" cy="32" rx="8.5" ry="17" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M15.5 26.5h33M15.5 37.5h33" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bench':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <rect x="12" y="16" width="40" height="32" rx="7" fill="#064E3B" fillOpacity="0.35" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.5" />
          <path d="M16 34h7l4.2-10 6.2 19 4.5-12 3.3 3H48" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );
    case 'clipboard':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#64748B" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <rect x="17" y="17" width="30" height="35" rx="5" fill="#F8FAFC" />
          <rect x="24" y="12" width="16" height="8" rx="3" fill="#CBD5E1" stroke="#475569" strokeWidth="1.2" />
          <rect x="22" y="27" width="20" height="3" rx="1.5" fill="#3B82F6" />
          <rect x="22" y="34" width="16" height="3" rx="1.5" fill="#94A3B8" />
          <rect x="22" y="41" width="19" height="3" rx="1.5" fill="#CBD5E1" />
        </svg>
      );
    case 'terminal':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#090D16" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <rect x="8" y="8" width="48" height="48" rx="11" fill="#0F172A" stroke="#64748B" strokeOpacity="0.4" strokeWidth="1.2" />
          <path d="M19 24l9 8-9 8" stroke="#34D399" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M32 40h13" stroke="#E2E8F0" strokeWidth="3.6" strokeLinecap="round" />
        </svg>
      );
    case 'updater':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <path d="M46 27a15 15 0 0 0-26-7l-2.5 3M18 37a15 15 0 0 0 26 7l2.5-3" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" fill="none" />
          <path d="M46.5 18v9h-9M17.5 46v-9h9" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );
    case 'settings':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <circle cx="32" cy="32" r="16" fill="none" stroke="#F8FAFC" strokeWidth="5.5" strokeDasharray="6 4.5" />
          <circle cx="32" cy="32" r="11" fill="#1E293B" />
          <circle cx="32" cy="32" r="5" fill="#E2E8F0" />
        </svg>
      );
    case 'welcome':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${uid}-bg)`} />
          <path d="M21 43V21l22 22V21" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );
    case 'webapp-viewer':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#334155" />
          <circle cx="32" cy="32" r="15" stroke="#38BDF8" strokeWidth="3" fill="none" />
          <circle cx="32" cy="32" r="5" fill="#E0F2FE" />
        </svg>
      );
  }
}

export function AppGlyph({ appId, className = 'w-5 h-5' }: { appId: AppId; className?: string }) {
  return <AppIconArtwork appId={appId} className={className} />;
}

export function AppIconTile({
  appId,
  sizePx = 44,
  continuous = true,
  className = '',
}: {
  appId: AppId;
  sizePx?: number;
  continuous?: boolean;
  className?: string;
}) {
  const radius = continuous ? Math.round(sizePx * 0.26) : Math.round(sizePx * 0.16);
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center overflow-hidden shadow-[0_6px_16px_rgba(15,23,42,0.18)] ring-1 ring-inset ring-white/25 select-none ${className}`}
      style={{ width: sizePx, height: sizePx, borderRadius: radius }}
    >
      <AppIconArtwork appId={appId} className="h-full w-full" />
      <span
        className="pointer-events-none absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-white/28 to-transparent"
        aria-hidden="true"
      />
    </span>
  );
}

/**
 * Distinct, authentic brand-inspired squircle icons for Store packages & Web Apps.
 */
export function WebAppIconTile({
  id,
  name,
  sizePx = 44,
  continuous = true,
}: {
  id: string;
  name: string;
  sizePx?: number;
  continuous?: boolean;
}) {
  const key = id.toLowerCase();
  const radius = continuous ? Math.round(sizePx * 0.26) : Math.round(sizePx * 0.16);

  const renderInner = () => {
    if (key.includes('youtube')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#DC2626" />
          <rect x="12" y="19" width="40" height="26" rx="7" fill="#FFFFFF" />
          <path d="M28 26l11 6-11 6V26z" fill="#DC2626" />
        </svg>
      );
    }
    if (key.includes('spotify')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#16A34A" />
          <circle cx="32" cy="32" r="19" fill="#0F172A" />
          <path d="M22 25.5c7.5-2.2 15.8-1.6 22 1.8M23.5 32.5c6-1.7 13-1.2 18.2 1.5M25 39c4.6-1.2 10-.9 14.3 1.2" stroke="#22C55E" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    }
    if (key.includes('discord') || key.includes('vesktop')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#5865F2" />
          <rect x="14" y="20" width="36" height="24" rx="10" fill="#FFFFFF" />
          <circle cx="25" cy="32" r="4" fill="#5865F2" />
          <circle cx="39" cy="32" r="4" fill="#5865F2" />
        </svg>
      );
    }
    if (key.includes('chatgpt')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#0F172A" />
          <circle cx="32" cy="32" r="14" fill="none" stroke="#10B981" strokeWidth="3.4" strokeDasharray="10 5" />
          <path d="M32 18l11 7v14l-11 7-11-7V25l11-7z" fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinejoin="round" />
        </svg>
      );
    }
    if (key.includes('claude')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#D97757" />
          <path d="M32 16v32M16 32h32M21 21l22 22M43 21L21 43" stroke="#FFFBEB" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    }
    if (key.includes('netflix')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#09090B" />
          <path d="M22 48V16h7l13 32V16h-7v18L22 16" fill="#E50914" />
        </svg>
      );
    }
    if (key.includes('whatsapp')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#22C55E" />
          <path d="M32 16a16 16 0 0 0-13.8 24l-2 8 8.3-2A16 16 0 1 0 32 16z" fill="#FFFFFF" />
          <path d="M26 26c1 6 6 11 12 12l3-3-4-2-2 2c-3-1-5-3-6-6l2-2-2-4-3 3z" fill="#16A34A" />
        </svg>
      );
    }
    if (key.includes('google-docs')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#2563EB" />
          <rect x="18" y="13" width="28" height="38" rx="4" fill="#FFFFFF" />
          <path d="M24 25h16M24 32h16M24 39h11" stroke="#2563EB" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    }
    if (key.includes('xbox')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#15803D" />
          <circle cx="32" cy="32" r="18" fill="#FFFFFF" />
          <path d="M20 21c6 5 11 12 12 22m12-22c-6 5-11 12-12 22" stroke="#15803D" strokeWidth="4" strokeLinecap="round" fill="none" />
        </svg>
      );
    }
    if (key.includes('steam')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="steam-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E3A5F" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#steam-bg)" />
          <circle cx="40" cy="24" r="9" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
          <circle cx="40" cy="24" r="4" fill="#FFFFFF" />
          <path d="M16 38l14 6 8-13" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="24" cy="41" r="6" fill="#FFFFFF" />
        </svg>
      );
    }
    if (key.includes('vlc')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#FFF7ED" />
          <path d="M28 15h8l10 30H18L28 15z" fill="#EA580C" />
          <path d="M24 27h16M21 36h22" stroke="#FFFFFF" strokeWidth="4" />
          <rect x="14" y="44" width="36" height="6" rx="3" fill="#C2410C" />
        </svg>
      );
    }
    if (key.includes('code')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#0F172A" />
          <path d="M18 24l18 16 10-5V19l-10-5-18 16z" fill="#0EA5E9" fillOpacity="0.9" />
          <path d="M18 40l18-16 10 5v16l-10 5-18-16z" fill="#38BDF8" />
        </svg>
      );
    }
    if (key.includes('obs')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#18181B" />
          <circle cx="32" cy="32" r="18" fill="none" stroke="#E4E4E7" strokeWidth="3.5" />
          <circle cx="32" cy="24" r="6" fill="#E4E4E7" />
          <circle cx="25" cy="36" r="6" fill="#E4E4E7" />
          <circle cx="39" cy="36" r="6" fill="#E4E4E7" />
        </svg>
      );
    }
    if (key.includes('blender')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#EA580C" />
          <circle cx="34" cy="36" r="12" fill="#FFFFFF" />
          <circle cx="34" cy="36" r="5" fill="#0284C7" />
          <path d="M18 28h16M25 20l13 10" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    }
    if (key.includes('layer-windows') || key.includes('bottles')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#0284C7" />
          <path d="M16 17h14v14H16zM34 17h14v14H34zM16 35h14v14H16zM34 35h14v14H34z" fill="#FFFFFF" fillOpacity="0.92" />
        </svg>
      );
    }
    if (key.includes('layer-android')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#16A34A" />
          <path d="M18 39c0-8 6.3-14 14-14s14 6 14 14H18z" fill="#FFFFFF" />
          <path d="M24 27l-4-7M40 27l4-7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <circle cx="26.5" cy="33" r="2.2" fill="#16A34A" />
          <circle cx="37.5" cy="33" r="2.2" fill="#16A34A" />
        </svg>
      );
    }
    if (key.includes('layer-macos')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#1E293B" />
          <rect x="15" y="18" width="34" height="24" rx="4" fill="#E2E8F0" />
          <rect x="26" y="42" width="12" height="5" fill="#94A3B8" />
          <rect x="20" y="46" width="24" height="3" rx="1.5" fill="#CBD5E1" />
        </svg>
      );
    }
    if (key.includes('layer-gpu') || key.includes('layer-doctor')) {
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <rect width="64" height="64" fill="#0F766E" />
          <rect x="16" y="16" width="32" height="32" rx="7" fill="none" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M32 24v16M24 32h16" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    }

    // Crisp fallback monogram with deterministic hue
    const palette = ['#2563EB', '#0891B2', '#0D9488', '#4F46E5', '#334155', '#E11D48'];
    const bg = palette[(name.charCodeAt(0) || 0) % palette.length];
    return (
      <div
        className="flex h-full w-full items-center justify-center font-semibold text-white"
        style={{ backgroundColor: bg, fontSize: Math.round(sizePx * 0.42) }}
      >
        {name.slice(0, 1).toUpperCase()}
      </div>
    );
  };

  return (
    <span
      aria-hidden="true"
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden shadow-[0_6px_14px_rgba(15,23,42,0.16)] ring-1 ring-inset ring-white/25"
      style={{ width: sizePx, height: sizePx, borderRadius: radius }}
    >
      {renderInner()}
      <span className="pointer-events-none absolute inset-x-0 top-0 h-[40%] bg-gradient-to-b from-white/22 to-transparent" />
    </span>
  );
}

export function CatalogIconTile({
  item,
  sizePx = 42,
}: {
  item: CatalogItem;
  sizePx?: number;
}) {
  return <WebAppIconTile id={item.id} name={item.name} sizePx={sizePx} />;
}
