import React, { useRef } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import type { OsSettings, WindowState } from '../types/os';
import { AppGlyph } from './AppIcons';

interface WindowFrameProps {
  win: WindowState;
  isFocused: boolean;
  settings: OsSettings;
  onFocus: (id: string) => void;
  onClose: (id: string) => void;
  onMinimize: (id: string) => void;
  onToggleMaximize: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  children: React.ReactNode;
}

export function WindowFrame({
  win,
  isFocused,
  settings,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onMove,
  children,
}: WindowFrameProps) {
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  if (win.minimized) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.maximized) return;
    if ((e.target as HTMLElement).closest('button')) return;
    onFocus(win.id);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || win.maximized) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = Math.max(-win.width + 120, Math.min(window.innerWidth - 120, dragRef.current.origX + dx));
    const nextY = Math.max(38, Math.min(window.innerHeight - 110, dragRef.current.origY + dy));
    onMove(win.id, nextX, nextY);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const surfaceClass =
    settings.glassEnabled && !settings.liteMode
      ? 'glass-surface bg-white/88 dark:bg-slate-900/86 border border-slate-900/12 dark:border-white/14'
      : 'lite-surface bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700';

  const radiusClass = win.maximized
    ? 'rounded-none'
    : settings.continuousCorners
      ? 'rounded-2xl'
      : 'rounded-lg';

  const shadowClass = isFocused
    ? 'shadow-[0_24px_64px_rgba(15,23,42,0.22)] dark:shadow-[0_26px_72px_rgba(0,0,0,0.58)]'
    : 'shadow-[0_12px_32px_rgba(15,23,42,0.12)] dark:shadow-[0_14px_38px_rgba(0,0,0,0.38)]';

  const frameStyle: React.CSSProperties = win.maximized
    ? {
        left: 0,
        top: 36,
        width: '100vw',
        height: 'calc(100vh - 112px)',
        zIndex: win.zIndex,
      }
    : {
        left: win.x,
        top: win.y,
        width: `min(${win.width}px, calc(100vw - 24px))`,
        height: `min(${win.height}px, calc(100vh - 126px))`,
        zIndex: win.zIndex,
      };

  return (
    <section
      role="dialog"
      aria-label={win.title}
      data-window-id={win.appId}
      onMouseDown={() => onFocus(win.id)}
      style={frameStyle}
      className={`animate-window-enter fixed flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 ${surfaceClass} ${radiusClass} ${shadowClass}`}
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={() => onToggleMaximize(win.id)}
        className={`flex h-11 shrink-0 items-center justify-between px-4 border-b border-slate-200/80 dark:border-white/10 select-none ${
          win.maximized ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        } ${isFocused ? 'bg-slate-50/60 dark:bg-white/[0.03]' : 'bg-transparent'}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AppGlyph appId={win.appId} className="w-4 h-4 text-[var(--neuro-accent)] shrink-0" />
          <h2 className="text-[13px] font-semibold tracking-tight truncate">{win.title}</h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onMinimize(win.id)}
            aria-label={`Minimize ${win.title}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-900/8 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)]"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleMaximize(win.id)}
            aria-label={win.maximized ? `Restore ${win.title}` : `Maximize ${win.title}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-900/8 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)]"
          >
            {win.maximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onClose(win.id)}
            aria-label={`Close ${win.title}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-rose-500/15 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/20 dark:hover:text-rose-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">{children}</div>
    </section>
  );
}
