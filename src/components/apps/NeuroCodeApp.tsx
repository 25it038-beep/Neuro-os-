import React, { useEffect, useMemo, useState } from 'react';
import { Copy, FileCode2, FilePlus2, Save, Sparkles } from 'lucide-react';
import type { VirtualFile } from '../../types/os';

interface NeuroCodeAppProps {
  files: VirtualFile[];
  initialFileId?: string;
  onSaveFile: (fileId: string, content: string) => void;
  onCreateFile: (name: string, content: string) => string;
  onAskAi: (prompt: string, doc: { name: string; content: string }) => void;
  onCopy: (text: string) => void;
}

export function NeuroCodeApp({
  files,
  initialFileId,
  onSaveFile,
  onCreateFile,
  onAskAi,
  onCopy,
}: NeuroCodeAppProps) {
  const editableFiles = useMemo(
    () => files.filter((f) => f.kind === 'note' || typeof f.content === 'string'),
    [files]
  );

  const [selectedId, setSelectedId] = useState<string>(
    initialFileId && editableFiles.some((f) => f.id === initialFileId)
      ? initialFileId
      : editableFiles[0]?.id ?? ''
  );
  const [draft, setDraft] = useState('');
  const [newFileName, setNewFileName] = useState('');
  const [creating, setCreating] = useState(false);

  const activeFile = editableFiles.find((f) => f.id === selectedId) ?? editableFiles[0] ?? null;

  useEffect(() => {
    if (initialFileId && editableFiles.some((f) => f.id === initialFileId)) {
      setSelectedId(initialFileId);
    }
  }, [initialFileId, editableFiles]);

  useEffect(() => {
    setDraft(activeFile?.content ?? '');
  }, [activeFile?.id, activeFile?.content]);

  const isDirty = activeFile ? draft !== (activeFile.content ?? '') : false;
  const lineCount = draft ? draft.split('\n').length : 1;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    const filename = /\.[a-z0-9]{1,10}$/i.test(trimmed) ? trimmed : `${trimmed}.md`;
    const createdId = onCreateFile(filename, `# ${filename}\n\n`);
    setSelectedId(createdId);
    setNewFileName('');
    setCreating(false);
  };

  return (
    <div className="flex h-full flex-col sm:flex-row bg-[#0b1020] text-slate-100">
      <aside className="flex sm:w-56 shrink-0 flex-col border-b sm:border-b-0 sm:border-r border-white/10 bg-[#080c18]">
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <FileCode2 className="h-3.5 w-3.5 text-[var(--neuro-accent)]" />
            Workspace
          </div>
          <button
            type="button"
            onClick={() => setCreating((prev) => !prev)}
            aria-label="New file"
            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {creating && (
          <form onSubmit={handleCreate} className="p-2 border-b border-white/10 flex gap-1.5">
            <input
              type="text"
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder="script.sh"
              autoFocus
              aria-label="New filename"
              className="min-w-0 flex-1 rounded-md border border-white/15 bg-slate-900 px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-[var(--neuro-accent)]"
            />
            <button
              type="submit"
              className="rounded-md bg-[var(--neuro-accent)] px-2 py-1 text-[11px] font-semibold text-white shrink-0"
            >
              Add
            </button>
          </form>
        )}

        <div className="flex sm:flex-col overflow-x-auto sm:overflow-y-auto neuro-scroll p-1.5 gap-1">
          {editableFiles.map((file) => {
            const active = activeFile?.id === file.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedId(file.id)}
                className={`flex flex-col items-start rounded-lg px-2.5 py-2 text-left transition-colors whitespace-nowrap sm:whitespace-normal shrink-0 ${
                  active
                    ? 'bg-[var(--neuro-accent)]/20 text-white border border-[var(--neuro-accent)]/40'
                    : 'text-slate-300 hover:bg-white/6 border border-transparent'
                }`}
              >
                <span className="text-xs font-medium truncate max-w-full">{file.name}</span>
                <span className="text-[10.5px] text-slate-400">
                  {file.folder} · {file.extension?.toUpperCase() ?? 'TXT'}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="flex flex-1 min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0d1426] px-4 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold truncate">
              {activeFile?.name ?? 'Untitled'}
            </span>
            {isDirty && (
              <span className="text-[10.5px] font-medium text-amber-300">Unsaved</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!activeFile}
              onClick={() => {
                if (!activeFile) return;
                onAskAi(`Review and explain ${activeFile.name}, and suggest any improvements.`, {
                  name: activeFile.name,
                  content: draft,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 transition-colors disabled:opacity-40"
            >
              <Sparkles className="h-3 w-3" />
              Ask NEURO AI
            </button>
            <button
              type="button"
              disabled={!draft}
              onClick={() => onCopy(draft)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/12 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/10 transition-colors disabled:opacity-40"
            >
              <Copy className="h-3 w-3" />
              Copy
            </button>
            <button
              type="button"
              disabled={!activeFile || !isDirty}
              onClick={() => {
                if (activeFile) onSaveFile(activeFile.id, draft);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--neuro-accent)] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              <Save className="h-3 w-3" />
              Save
            </button>
          </div>
        </div>

        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          aria-label="NEURO Code IDE editor"
          placeholder="Select or create a file to start editing..."
          className="flex-1 w-full resize-none bg-[#0b1020] p-4 font-mono-tabular text-[12.5px] leading-relaxed text-slate-100 focus:outline-none"
        />

        <div className="flex items-center justify-between border-t border-white/10 bg-[#080c18] px-4 py-1.5 text-[11px] text-slate-400 font-mono-tabular">
          <span>{activeFile ? `${activeFile.folder}/${activeFile.name}` : 'No file open'}</span>
          <span>
            {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {draft.length} chars · UTF-8
          </span>
        </div>
      </div>
    </div>
  );
}
