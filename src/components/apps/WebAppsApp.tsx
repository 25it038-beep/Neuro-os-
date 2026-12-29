import React, { useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { WEB_APP_PRESETS } from '../../data/catalog';
import type { WebAppEntry } from '../../types/os';
import { WebAppIconTile } from '../AppIcons';

interface WebAppsAppProps {
  webApps: WebAppEntry[];
  onAddWebApp: (app: WebAppEntry) => void;
  onRemoveWebApp: (id: string) => void;
  onLaunchWebApp: (app: WebAppEntry) => void;
}

export function WebAppsApp({
  webApps,
  onAddWebApp,
  onRemoveWebApp,
  onLaunchWebApp,
}: WebAppsAppProps) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedUrl = url.trim();
    if (!trimmedName) {
      setError('Enter an app name.');
      return;
    }
    if (!trimmedUrl) {
      setError('Enter a valid website URL.');
      return;
    }
    const normalizedUrl = /^https?:\/\//i.test(trimmedUrl)
      ? trimmedUrl
      : `https://${trimmedUrl}`;
    try {
      const parsed = new URL(normalizedUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Invalid protocol');
      }
      onAddWebApp({
        id: `web-${Date.now()}`,
        name: trimmedName,
        url: parsed.toString(),
        subtitle: parsed.hostname.replace(/^www\./, ''),
      });
      setName('');
      setUrl('');
      setError(null);
    } catch {
      setError('Please enter a valid web address (e.g. https://example.com).');
    }
  };

  return (
    <div className="h-full overflow-y-auto neuro-scroll p-5 space-y-6">
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-semibold tracking-tight">Create Standalone Web App</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pin any website to the Dock and Spotlight with zero idle background RAM.
          </p>
        </div>

        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2.5 items-start">
          <div>
            <label htmlFor="webapp-name" className="sr-only">
              App Name
            </label>
            <input
              id="webapp-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="App name (e.g. Linear)"
              className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-800/70 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
            />
          </div>
          <div>
            <label htmlFor="webapp-url" className="sr-only">
              Website URL
            </label>
            <input
              id="webapp-url"
              type="text"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError(null);
              }}
              placeholder="https://linear.app"
              className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-800/70 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--neuro-accent)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add App
          </button>
        </form>
        {error && (
          <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          One-Click Presets
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {WEB_APP_PRESETS.map((preset) => {
            const added = webApps.some((w) => w.id === preset.id || w.url === preset.url);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  if (added) {
                    const existing = webApps.find((w) => w.id === preset.id || w.url === preset.url);
                    if (existing) onLaunchWebApp(existing);
                  } else {
                    onAddWebApp(preset);
                  }
                }}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-3 text-left hover:border-[var(--neuro-accent)] transition-colors"
              >
                <WebAppIconTile id={preset.id} name={preset.name} sizePx={34} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{preset.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {added ? 'Pinned · Open' : preset.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          Pinned Web Apps · {webApps.length}
        </h4>
        {webApps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No web apps pinned yet. Select a preset or add a custom URL above.
          </div>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-white/8 rounded-xl border border-slate-200/80 dark:border-white/10 overflow-hidden">
            {webApps.map((app) => (
              <div
                key={app.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 bg-white/70 dark:bg-slate-800/35"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <WebAppIconTile id={app.id} name={app.name} sizePx={32} />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{app.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {app.url}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLaunchWebApp(app)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900/6 dark:bg-white/10 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-900/12 dark:hover:bg-white/15 transition-colors"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveWebApp(app.id)}
                    aria-label={`Remove ${app.name}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/12 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
