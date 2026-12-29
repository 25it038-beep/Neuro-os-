import React, { useEffect, useRef, useState } from 'react';
import type { OsSettings, UpdaterState } from '../../types/os';
import type { BenchmarkMetrics, TerminalCommandResult } from '../../utils/osEngine';
import { runTerminalCommand } from '../../utils/osEngine';

interface TerminalAppProps {
  settings: OsSettings;
  updater: UpdaterState;
  installedCount: number;
  openWindowCount: number;
  metrics: BenchmarkMetrics;
  kernelVersion: string;
  onAction: (action: NonNullable<TerminalCommandResult['action']>) => void;
}

interface HistoryLine {
  id: number;
  kind: 'prompt' | 'output';
  text: string;
}

export function TerminalApp({
  settings,
  updater,
  installedCount,
  openWindowCount,
  metrics,
  kernelVersion,
  onAction,
}: TerminalAppProps) {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<HistoryLine[]>([
    {
      id: 1,
      kind: 'output',
      text: `Neuro OS ${updater.currentVersion} — Linux ${kernelVersion} · Wayland shell`,
    },
    {
      id: 2,
      kind: 'output',
      text: "Type 'help' for commands (try 'neuro kernel', 'neuro iso', 'neuro doctor --fix').",
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(3);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = input;
    setInput('');
    const promptLine: HistoryLine = {
      id: nextId.current++,
      kind: 'prompt',
      text: `neuro@desktop:~$ ${cmd}`,
    };
    const result = runTerminalCommand(cmd, {
      settings,
      updater,
      installedCount,
      openWindowCount,
      metrics,
      kernelVersion,
    });

    if (result.clear) {
      setHistory([]);
      return;
    }

    const outLines: HistoryLine[] = result.lines.map((line) => ({
      id: nextId.current++,
      kind: 'output',
      text: line,
    }));

    setHistory((prev) => [...prev, promptLine, ...outLines]);
    if (result.action) {
      onAction(result.action);
    }
  };

  return (
    <div
      className="flex h-full flex-col bg-[#0d1321] text-slate-100 font-mono-tabular text-[12.5px]"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex-1 overflow-y-auto neuro-scroll p-4 space-y-1.5 leading-relaxed">
        {history.map((line) => (
          <div
            key={line.id}
            className={
              line.kind === 'prompt'
                ? 'text-sky-300 font-medium whitespace-pre-wrap break-all'
                : 'text-slate-200/90 whitespace-pre-wrap break-all'
            }
          >
            {line.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-white/10 bg-[#0a0f1b] px-4 py-2.5"
      >
        <label htmlFor="terminal-input" className="text-emerald-400 shrink-0 select-none">
          neuro@desktop:~$
        </label>
        <input
          id="terminal-input"
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          aria-label="Terminal command input"
          className="flex-1 bg-transparent text-slate-100 focus:outline-none"
        />
      </form>
    </div>
  );
}
