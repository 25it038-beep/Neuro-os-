import React, { useEffect, useState } from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import type { WallpaperDef } from '../types/os';
import { NEURO_BRAND } from '../utils/neuroAi';
import { NeuroLogoMark } from './AppIcons';

interface LockScreenProps {
  locked: boolean;
  displayName: string;
  wallpaper: WallpaperDef;
  onUnlock: () => void;
}

export function LockScreen({ locked, displayName, wallpaper, onUnlock }: LockScreenProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!locked) return;
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, [locked]);

  useEffect(() => {
    if (!locked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onUnlock();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, onUnlock]);

  if (!locked) return null;

  const timeStr = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const dateStr = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      role="dialog"
      aria-label="NEURO OS Lock Screen"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-between overflow-hidden bg-slate-950 text-white px-6 py-14"
    >
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {wallpaper.kind === 'gradient' ? (
          <div className="h-full w-full" style={{ background: wallpaper.gradientCss }} />
        ) : (
          <img
            src={wallpaper.src}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover scale-105 blur-sm"
          />
        )}
        <div className="absolute inset-0 bg-slate-950/65" />
      </div>

      <div className="relative z-10 flex items-center gap-2.5 text-sm font-medium text-white/90">
        <NeuroLogoMark className="h-5 w-5 text-[var(--neuro-accent)]" />
        <span className="font-semibold tracking-tight">{NEURO_BRAND.productName}</span>
        <span className="text-white/40">·</span>
        <span className="text-white/75">{NEURO_BRAND.company}</span>
      </div>

      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="text-7xl sm:text-8xl font-semibold tracking-tight tabular-nums leading-none drop-shadow-lg">
          {timeStr}
        </div>
        <div className="mt-3 text-base font-medium text-white/80">{dateStr}</div>
        <p className="mt-4 text-xs font-medium tracking-wide text-sky-300/90">
          {NEURO_BRAND.tagline}
        </p>

        <div className="mt-10 flex flex-col items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10 backdrop-blur-md">
            <Lock className="h-5 w-5 text-white/90" />
          </div>
          <div className="text-sm font-semibold">{displayName}</div>
          <button
            type="button"
            onClick={onUnlock}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--neuro-accent)] px-6 py-2.5 text-xs font-semibold text-white shadow-lg hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Unlock Desktop
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="relative z-10 text-xs text-white/55">
        Press Enter or click Unlock Desktop to resume your session
      </div>
    </div>
  );
}
