import React, { useMemo, useState } from 'react';
import {
  Archive,
  FileCode2,
  FileText,
  Folder,
  Image as ImageIcon,
  Package,
  Play,
  Sparkles,
} from 'lucide-react';
import type { VirtualFile } from '../../types/os';
import { resolveCompatLaunch } from '../../utils/osEngine';

interface FilesAppProps {
  files: VirtualFile[];
  onLaunchNotice: (title: string, message: string) => void;
  onEditInCode: (file: VirtualFile) => void;
  onAnalyzeWithAi: (file: VirtualFile) => void;
}

type FolderName = VirtualFile['folder'];
const FOLDERS: FolderName[] = ['Home', 'Desktop', 'Documents', 'Downloads', 'Pictures'];

function FileIcon({ kind }: { kind: VirtualFile['kind'] }) {
  switch (kind) {
    case 'installer':
      return <Package className="h-4 w-4 text-[var(--neuro-accent)] shrink-0" />;
    case 'archive':
      return <Archive className="h-4 w-4 text-amber-500 shrink-0" />;
    case 'image':
      return <ImageIcon className="h-4 w-4 text-emerald-500 shrink-0" />;
    default:
      return <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />;
  }
}

export function FilesApp({
  files,
  onLaunchNotice,
  onEditInCode,
  onAnalyzeWithAi,
}: FilesAppProps) {
  const [activeFolder, setActiveFolder] = useState<FolderName>('Downloads');
  const [selectedFileId, setSelectedFileId] = useState<string | null>(
    files.find((f) => f.folder === 'Downloads')?.id ?? null
  );
  const [launchedEngineNote, setLaunchedEngineNote] = useState<string | null>(null);

  const visibleFiles = useMemo(() => {
    if (activeFolder === 'Home') return files;
    return files.filter((f) => f.folder === activeFolder);
  }, [activeFolder, files]);

  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) ?? visibleFiles[0] ?? null,
    [files, selectedFileId, visibleFiles]
  );

  const compatInfo = selectedFile ? resolveCompatLaunch(selectedFile.name) : null;

  const handleOpenFile = (file: VirtualFile) => {
    const info = resolveCompatLaunch(file.name);
    setLaunchedEngineNote(`Launched ${file.name} via ${info.engine}. ${info.idleRamNote}`);
    onLaunchNotice(info.engine, `${file.name} opened in ${info.formatLabel} handler.`);
  };

  return (
    <div className="flex h-full flex-col sm:flex-row">
      <aside className="flex sm:w-44 shrink-0 sm:flex-col gap-1 overflow-x-auto border-b sm:border-b-0 sm:border-r border-slate-200/80 dark:border-white/10 p-3 bg-slate-50/70 dark:bg-slate-950/35">
        <div className="hidden sm:block px-2.5 pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          Locations
        </div>
        {FOLDERS.map((folder) => (
          <button
            key={folder}
            type="button"
            onClick={() => {
              setActiveFolder(folder);
              setLaunchedEngineNote(null);
              const first =
                folder === 'Home'
                  ? files[0]
                  : files.find((f) => f.folder === folder) ?? null;
              setSelectedFileId(first?.id ?? null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeFolder === folder
                ? 'bg-[var(--neuro-accent)] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/6'
            }`}
          >
            <Folder className="h-3.5 w-3.5 shrink-0" />
            {folder}
          </button>
        ))}
      </aside>

      <div className="flex flex-1 min-w-0 flex-col lg:flex-row">
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{activeFolder}</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {visibleFiles.length} items
            </span>
          </div>

          <div className="flex-1 overflow-y-auto neuro-scroll divide-y divide-slate-200/60 dark:divide-white/8">
            {visibleFiles.map((file) => {
              const selected = selectedFile?.id === file.id;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => {
                    setSelectedFileId(file.id);
                    setLaunchedEngineNote(null);
                  }}
                  onDoubleClick={() => handleOpenFile(file)}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                    selected
                      ? 'bg-[var(--neuro-accent-soft)]'
                      : 'hover:bg-slate-900/4 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileIcon kind={file.kind} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{file.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {file.folder} · {file.modified}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0">
                    {file.sizeLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <aside className="lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200/80 dark:border-white/10 p-4 bg-slate-50/50 dark:bg-slate-950/25 overflow-y-auto neuro-scroll">
          {!selectedFile || !compatInfo ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Select a file to inspect.</p>
          ) : (
            <div className="space-y-4">
              {selectedFile.previewSrc && (
                <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200/80 dark:border-white/10">
                  <img
                    src={selectedFile.previewSrc}
                    alt={selectedFile.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="space-y-1">
                <div className="text-sm font-semibold break-words">{selectedFile.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {compatInfo.formatLabel} · {selectedFile.sizeLabel} · {selectedFile.modified}
                </div>
              </div>

              {selectedFile.content ? (
                <pre className="whitespace-pre-wrap rounded-lg border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/60 p-3 text-[11.5px] leading-relaxed font-sans text-slate-700 dark:text-slate-200">
                  {selectedFile.content}
                </pre>
              ) : (
                <div className="space-y-2 rounded-lg border border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-slate-900/50 p-3 text-xs">
                  <div className="font-semibold">{compatInfo.engine}</div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {compatInfo.summary}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {compatInfo.idleRamNote}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleOpenFile(selectedFile)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--neuro-accent)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 transition-opacity"
              >
                <Play className="h-3.5 w-3.5" />
                {compatInfo.actionLabel}
              </button>

              {selectedFile.content && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onEditInCode(selectedFile)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/14 px-2.5 py-1.5 text-[11px] font-medium hover:bg-slate-900/5 dark:hover:bg-white/8 transition-colors"
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    Code IDE
                  </button>
                  <button
                    type="button"
                    onClick={() => onAnalyzeWithAi(selectedFile)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--neuro-accent)]/35 bg-[var(--neuro-accent-soft)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--neuro-accent)] hover:opacity-90 transition-opacity"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Analyze AI
                  </button>
                </div>
              )}

              {launchedEngineNote && (
                <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300 leading-relaxed">
                  {launchedEngineNote}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
