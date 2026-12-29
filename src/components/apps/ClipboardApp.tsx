import React, { useMemo, useState } from 'react';
import { Copy, Pin, Search, Trash2 } from 'lucide-react';
import type { ClipboardItem } from '../../types/os';
import { formatRelativeTime } from '../../utils/osEngine';

interface ClipboardAppProps {
  items: ClipboardItem[];
  onCopy: (text: string) => void;
  onTogglePin: (id: string) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onAddManual: (text: string) => void;
}

export function ClipboardApp({
  items,
  onCopy,
  onTogglePin,
  onDelete,
  onClearAll,
  onAddManual,
}: ClipboardAppProps) {
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...items]
      .filter((item) => !q || item.text.toLowerCase().includes(q) || item.source.toLowerCase().includes(q))
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt - a.createdAt);
  }, [items, query]);

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onAddManual(draft.trim());
    setDraft('');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 px-4 py-3.5 border-b border-slate-200/80 dark:border-white/10">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {items.length} saved entries
          </span>
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap"
            >
              Clear unpinned
            </button>
          )}
        </div>

        <label className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clipboard history"
            aria-label="Search clipboard history"
            className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-800/70 py-1.5 pl-8 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
          />
        </label>

        <form onSubmit={handleSaveNote} className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Save snippet to clipboard..."
            aria-label="New clipboard snippet"
            className="flex-1 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-800/70 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
          />
          <button
            type="submit"
            className="rounded-lg bg-[var(--neuro-accent)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            Save
          </button>
        </form>
      </div>

      <div className="flex-1 overflow-y-auto neuro-scroll p-3 space-y-2">
        {filtered.length === 0 ? (
          <div className="flex h-full min-h-[160px] items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400">
            {query.trim() ? 'No matching clipboard entries.' : 'Clipboard history is empty.'}
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="group rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-800/45 p-3 space-y-2 hover:border-slate-300 dark:hover:border-white/20 transition-colors"
            >
              <p className="text-xs font-mono-tabular leading-relaxed break-words text-slate-800 dark:text-slate-100">
                {item.text}
              </p>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {item.source} · {formatRelativeTime(item.createdAt)}
                  {item.pinned ? ' · Pinned' : ''}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onTogglePin(item.id)}
                    aria-label={item.pinned ? 'Unpin entry' : 'Pin entry'}
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors ${
                      item.pinned
                        ? 'text-[var(--neuro-accent)] bg-[var(--neuro-accent-soft)]'
                        : 'hover:bg-slate-900/6 dark:hover:bg-white/10'
                    }`}
                  >
                    <Pin className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopy(item.text)}
                    aria-label="Copy entry"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md hover:bg-slate-900/6 dark:hover:bg-white/10 transition-colors"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label="Delete entry"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md hover:bg-rose-500/12 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
