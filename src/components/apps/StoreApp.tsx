import React, { useMemo, useState } from 'react';
import { Check, Download, Search, Trash2 } from 'lucide-react';
import type { CatalogItem, StoreCategory } from '../../types/os';
import { STORE_CATALOG } from '../../data/catalog';
import { CatalogIconTile } from '../AppIcons';

interface StoreAppProps {
  installedIds: string[];
  initialTab?: StoreCategory;
  onInstall: (item: CatalogItem) => void;
  onInstallAll: () => void;
  onRemove: (id: string) => void;
  onLaunchCatalogItem: (item: CatalogItem) => void;
}

const CATEGORIES: { id: StoreCategory; label: string }[] = [
  { id: 'featured', label: 'Featured' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'apps', label: 'Essentials' },
  { id: 'dev', label: 'Creative & Dev' },
  { id: 'ai', label: 'Web Apps' },
  { id: 'compat', label: 'Compat Layers' },
];

export function StoreApp({
  installedIds,
  initialTab = 'featured',
  onInstall,
  onInstallAll,
  onRemove,
  onLaunchCatalogItem,
}: StoreAppProps) {
  const [activeTab, setActiveTab] = useState<StoreCategory>(initialTab);
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STORE_CATALOG.filter((item) => {
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.sourceLabel.toLowerCase().includes(q);
      if (!matchesQuery) return false;
      if (q) return true;
      if (activeTab === 'featured') return Boolean(item.featured);
      return item.category === activeTab;
    });
  }, [activeTab, query]);

  const activeLabel = CATEGORIES.find((c) => c.id === activeTab)?.label ?? 'Featured';
  const allInstalled = installedIds.length >= STORE_CATALOG.length;

  return (
    <div className="flex h-full flex-col sm:flex-row">
      <aside className="flex sm:w-52 shrink-0 sm:flex-col gap-1 overflow-x-auto sm:overflow-y-auto border-b sm:border-b-0 sm:border-r border-slate-200/80 dark:border-white/10 p-3 bg-slate-50/70 dark:bg-slate-950/35">
        <div className="hidden sm:block px-2.5 pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          Catalog · {installedIds.length}/{STORE_CATALOG.length} installed
        </div>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setActiveTab(cat.id);
              setQuery('');
            }}
            className={`rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === cat.id && !query.trim()
                ? 'bg-[var(--neuro-accent)] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/6'
            }`}
          >
            {cat.label}
          </button>
        ))}

        <div className="hidden sm:block mt-auto pt-3 border-t border-slate-200/80 dark:border-white/10">
          <button
            type="button"
            disabled={allInstalled}
            onClick={onInstallAll}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--neuro-accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--neuro-accent)] hover:opacity-85 disabled:opacity-50 disabled:cursor-default transition-opacity"
          >
            {allInstalled ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
            {allInstalled ? 'All Apps Installed' : 'Install All Apps'}
          </button>
        </div>
      </aside>

      <div className="flex flex-1 min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200/80 dark:border-white/10">
          <div>
            <h3 className="text-base font-semibold tracking-tight">
              {query.trim() ? `Results for "${query.trim()}"` : activeLabel}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {items.length} available · 0 MB idle background overhead
            </p>
          </div>
          <label className="relative flex items-center w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search packages"
              aria-label="Search store packages"
              className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-800/70 py-1.5 pl-8 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
            />
          </label>
        </div>

        <div className="flex-1 overflow-y-auto neuro-scroll p-5">
          {items.length === 0 ? (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No packages matched your search.
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-3 rounded-lg bg-slate-900/6 dark:bg-white/10 px-4 py-1.5 text-xs font-medium hover:bg-slate-900/12 dark:hover:bg-white/15 transition-colors"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {items.map((item) => {
                const isInstalled = installedIds.includes(item.id);
                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-slate-800/45 p-4 transition-colors hover:border-slate-300 dark:hover:border-white/20"
                  >
                    <div className="flex items-start gap-3">
                      <CatalogIconTile item={item} sizePx={42} />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-semibold tracking-tight truncate">{item.name}</h4>
                          <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                            {item.sizeLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.sourceLabel}
                          {item.ramMbWhenActive > 0 ? ` · ${item.ramMbWhenActive} MB active` : ''}
                        </p>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 pt-0.5">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/8">
                      {isInstalled ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            <Check className="h-3.5 w-3.5" />
                            Installed
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onLaunchCatalogItem(item)}
                              className="rounded-lg bg-[var(--neuro-accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
                            >
                              {item.kind === 'compat' ? 'Configure' : 'Open'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemove(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/12 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Ready to install
                          </span>
                          <button
                            type="button"
                            onClick={() => onInstall(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--neuro-accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Install
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
