import React, { useState } from 'react';
import { Check, Copy, Globe } from 'lucide-react';
import type { WebAppEntry } from '../../types/os';

interface WebAppViewerProps {
  webApp: WebAppEntry;
  onCopyUrl: (url: string) => void;
}

export function WebAppViewer({ webApp, onCopyUrl }: WebAppViewerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopyUrl(webApp.url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-slate-950/35 text-xs">
        <span className="truncate font-mono-tabular text-slate-600 dark:text-slate-300">
          {webApp.url}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-white/12 px-2.5 py-1 text-xs font-medium hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied URL' : 'Copy URL'}
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center space-y-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--neuro-accent-soft)] text-[var(--neuro-accent)]">
          <Globe className="h-7 w-7" />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h3 className="text-lg font-semibold tracking-tight">{webApp.name}</h3>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Standalone desktop launcher configured for <span className="font-mono-tabular">{webApp.url}</span>.
            On a native Neuro OS install, this opens as an isolated Chromium window with zero
            background RAM when closed.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="rounded-lg bg-[var(--neuro-accent)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 transition-opacity"
        >
          {copied ? 'Address Copied' : 'Copy Web App Address'}
        </button>
      </div>
    </div>
  );
}
