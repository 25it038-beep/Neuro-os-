/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import {
  ACCENTS,
  BASE_INSTALLED_APP_IDS,
  DEFAULT_ISO_CONFIG,
  DEFAULT_SETTINGS,
  INITIAL_CLIPBOARD,
  INITIAL_VIRTUAL_FILES,
  KERNEL_PROFILES,
  STORE_CATALOG,
  WALLPAPERS,
  WEB_APP_PRESETS,
} from './data/catalog';
import type {
  AppId,
  CatalogItem,
  ClipboardItem,
  IsoConfig,
  NeuroWorkspaceProfile,
  OsSettings,
  StarterPack,
  UpdaterState,
  VirtualFile,
  WallpaperDef,
  WebAppEntry,
  WindowState,
} from './types/os';
import { computeBenchmarkMetrics, runTerminalCommand } from './utils/osEngine';
import type { TerminalCommandResult } from './utils/osEngine';
import { NEURO_BRAND, type NeuroAiAction, type NeuroAiDesktopContext } from './utils/neuroAi';
import { APP_META, AppIconTile } from './components/AppIcons';
import { TopBar } from './components/TopBar';
import { Dock } from './components/Dock';
import { WindowFrame } from './components/WindowFrame';
import { SpotlightOverlay } from './components/SpotlightOverlay';
import { ControlCenter } from './components/ControlCenter';
import { LockScreen } from './components/LockScreen';
import { NeuroAiApp } from './components/apps/NeuroAiApp';
import { NeuroCodeApp } from './components/apps/NeuroCodeApp';
import { StoreApp } from './components/apps/StoreApp';
import { SettingsApp } from './components/apps/SettingsApp';
import { WallpaperApp } from './components/apps/WallpaperApp';
import { WebAppsApp } from './components/apps/WebAppsApp';
import { BenchApp } from './components/apps/BenchApp';
import { UpdaterApp } from './components/apps/UpdaterApp';
import { ClipboardApp } from './components/apps/ClipboardApp';
import { TerminalApp } from './components/apps/TerminalApp';
import { FilesApp } from './components/apps/FilesApp';
import { IsoBuilderApp } from './components/apps/IsoBuilderApp';
import { WelcomeApp } from './components/apps/WelcomeApp';
import { WebAppViewer } from './components/apps/WebAppViewer';

const STORAGE_KEY = 'neuro-os-state-v1';
const FILES_STORAGE_KEY = 'neuro-files-v1';
const PROFILE_STORAGE_KEY = 'neuro-profile-v1';

const DEFAULT_PROFILE: NeuroWorkspaceProfile = {
  displayName: 'NEURO Operator',
  handle: 'neuro@hs-ai-solutions',
  offlineMode: false,
  lastExportAt: null,
};

interface PersistedState {
  settings: OsSettings;
  installedIds: string[];
  webApps: WebAppEntry[];
  clipboard: ClipboardItem[];
  updater: UpdaterState;
  isoConfig: IsoConfig;
}

const DEFAULT_UPDATER: UpdaterState = {
  currentVersion: '1.2.4',
  availableVersion: null,
  lastChecked: null,
  rollbackVersion: null,
  status: 'idle',
};

function loadPersisted(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        installedIds: Array.isArray(parsed.installedIds)
          ? parsed.installedIds
          : BASE_INSTALLED_APP_IDS,
        webApps: Array.isArray(parsed.webApps) ? parsed.webApps : WEB_APP_PRESETS.slice(0, 2),
        clipboard: Array.isArray(parsed.clipboard) ? parsed.clipboard : INITIAL_CLIPBOARD,
        updater: { ...DEFAULT_UPDATER, ...(parsed.updater ?? {}) },
        isoConfig: { ...DEFAULT_ISO_CONFIG, ...(parsed.isoConfig ?? {}) },
      };
    }
  } catch {
    // Ignore storage parse failures and fall back to defaults.
  }
  return {
    settings: DEFAULT_SETTINGS,
    installedIds: BASE_INSTALLED_APP_IDS,
    webApps: WEB_APP_PRESETS.slice(0, 2),
    clipboard: INITIAL_CLIPBOARD,
    updater: DEFAULT_UPDATER,
    isoConfig: DEFAULT_ISO_CONFIG,
  };
}

function loadStoredFiles(): VirtualFile[] {
  try {
    const raw = window.localStorage.getItem(FILES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as VirtualFile[];
      }
    }
  } catch {
    // Fall back to default workspace files.
  }
  return INITIAL_VIRTUAL_FILES;
}

function loadStoredProfile(): NeuroWorkspaceProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NeuroWorkspaceProfile>;
      return { ...DEFAULT_PROFILE, ...parsed };
    }
  } catch {
    // Fall back to default profile.
  }
  return DEFAULT_PROFILE;
}

const DESKTOP_SHORTCUTS: AppId[] = [
  'neuro-ai',
  'neuro-code',
  'files',
  'store',
  'iso',
  'wallpaper',
  'bench',
  'terminal',
];

export default function App() {
  const initial = useMemo(() => loadPersisted(), []);

  const [settings, setSettings] = useState<OsSettings>(initial.settings);
  const [installedIds, setInstalledIds] = useState<string[]>(initial.installedIds);
  const [webApps, setWebApps] = useState<WebAppEntry[]>(initial.webApps);
  const [clipboard, setClipboard] = useState<ClipboardItem[]>(initial.clipboard);
  const [updater, setUpdater] = useState<UpdaterState>(initial.updater);
  const [isoConfig, setIsoConfig] = useState<IsoConfig>(initial.isoConfig);
  const [files, setFiles] = useState<VirtualFile[]>(() => loadStoredFiles());
  const [profile, setProfile] = useState<NeuroWorkspaceProfile>(() => loadStoredProfile());
  const [customWallpapers, setCustomWallpapers] = useState<WallpaperDef[]>([]);

  const [windows, setWindows] = useState<WindowState[]>([]);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [controlOpen, setControlOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [clockNow, setClockNow] = useState(() => new Date());

  const zCounter = useRef(10);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Sync clock every 30s for the calm ambient desktop clock
  useEffect(() => {
    const id = window.setInterval(() => setClockNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Sync document.documentElement dark class & accent CSS variables
  useEffect(() => {
    const root = document.documentElement;
    if (settings.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const accent = ACCENTS.find((a) => a.name === settings.accent) ?? ACCENTS[0];
    root.style.setProperty('--neuro-accent', accent.hex);
    root.style.setProperty('--neuro-accent-hover', accent.hoverHex);
    root.style.setProperty('--neuro-accent-soft', accent.softRgba);
  }, [settings.isDark, settings.accent]);

  // Persist user state
  useEffect(() => {
    try {
      const payload: PersistedState = {
        settings,
        installedIds,
        webApps,
        clipboard,
        updater,
        isoConfig,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors cleanly.
    }
  }, [settings, installedIds, webApps, clipboard, updater, isoConfig]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FILES_STORAGE_KEY, JSON.stringify(files));
    } catch {
      // Ignore quota errors cleanly.
    }
  }, [files]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore quota errors cleanly.
    }
  }, [profile]);

  const activeKernel = useMemo(
    () => KERNEL_PROFILES.find((k) => k.id === isoConfig.kernelId) ?? KERNEL_PROFILES[0],
    [isoConfig.kernelId]
  );

  const allWallpapers = useMemo(
    () => [...customWallpapers, ...WALLPAPERS],
    [customWallpapers]
  );

  const activeWallpaper = useMemo(() => {
    return (
      allWallpapers.find((w) => w.id === settings.wallpaperId) ??
      (settings.isDark ? WALLPAPERS[1] : WALLPAPERS[0])
    );
  }, [allWallpapers, settings.wallpaperId, settings.isDark]);

  const openWindow = useCallback(
    (appId: AppId, payload?: WindowState['payload'], customTitle?: string) => {
      setControlOpen(false);
      setWindows((prev) => {
        const existing =
          appId === 'webapp-viewer'
            ? prev.find(
                (w) =>
                  w.appId === 'webapp-viewer' &&
                  w.payload?.webApp?.id === payload?.webApp?.id
              )
            : prev.find((w) => w.appId === appId);

        const nextZ = ++zCounter.current;
        if (existing) {
          return prev.map((w) =>
            w.id === existing.id
              ? { ...w, minimized: false, zIndex: nextZ, payload: payload ?? w.payload }
              : w
          );
        }

        const meta = APP_META[appId];
        const cascadeOffset = (prev.length % 5) * 28;
        const maxW = Math.max(340, window.innerWidth - 48);
        const maxH = Math.max(300, window.innerHeight - 138);
        const width = Math.min(meta.defaultSize.width, maxW);
        const height = Math.min(meta.defaultSize.height, maxH);
        const x = Math.max(16, Math.round((window.innerWidth - width) / 2) + cascadeOffset - 40);
        const y = Math.max(48, Math.round((window.innerHeight - height - 60) / 2) + cascadeOffset - 24);

        const newWindow: WindowState = {
          id: `${appId}-${Date.now()}`,
          appId,
          title: customTitle ?? meta.label,
          x,
          y,
          width,
          height,
          zIndex: nextZ,
          minimized: false,
          maximized: false,
          payload,
        };
        return [...prev, newWindow];
      });
    },
    []
  );

  // Allow ?welcome=1 to open the welcome screen directly
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('welcome') === '1') {
      openWindow('welcome');
    }
  }, [openWindow]);

  const updateSettings = useCallback((patch: Partial<OsSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleTheme = useCallback(() => {
    setSettings((prev) => {
      const nextDark = !prev.isDark;
      return {
        ...prev,
        isDark: nextDark,
        wallpaperId: prev.autoSyncWallpaper
          ? nextDark
            ? prev.darkWallpaperId
            : prev.lightWallpaperId
          : prev.wallpaperId,
      };
    });
  }, []);

  const setThemeExplicit = useCallback((isDark: boolean) => {
    setSettings((prev) => ({
      ...prev,
      isDark,
      wallpaperId: prev.autoSyncWallpaper
        ? isDark
          ? prev.darkWallpaperId
          : prev.lightWallpaperId
        : prev.wallpaperId,
    }));
  }, []);

  const focusWindow = useCallback((id: string) => {
    const nextZ = ++zCounter.current;
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, zIndex: nextZ } : w)));
  }, []);

  const closeWindow = useCallback((id: string) => {
    setWindows((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const minimizeWindow = useCallback((id: string) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: true } : w)));
  }, []);

  const toggleMaximizeWindow = useCallback((id: string) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, maximized: !w.maximized } : w)));
  }, []);

  const moveWindow = useCallback((id: string, x: number, y: number) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)));
  }, []);

  const copyToClipboard = useCallback(
    (text: string, source = 'Neuro OS') => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      setClipboard((prev) => [
        {
          id: `clip-${Date.now()}`,
          text,
          createdAt: Date.now(),
          source,
        },
        ...prev.filter((item) => item.text !== text).slice(0, 29),
      ]);
      showToast('Copied to clipboard history');
    },
    [showToast]
  );

  // Keyboard shortcuts (Alt+Space Spotlight, Escape dismiss overlays)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'Space') {
        e.preventDefault();
        setSpotlightOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSpotlightOpen(false);
        setControlOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openWebApp = useCallback(
    (app: WebAppEntry) => {
      openWindow('webapp-viewer', { webApp: app }, app.name);
    },
    [openWindow]
  );

  const handleInstallCatalogItem = useCallback(
    (item: CatalogItem) => {
      setInstalledIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
      if (item.kind === 'webapp' && item.url) {
        setWebApps((prev) => {
          if (prev.some((w) => w.id === item.id || w.url === item.url)) return prev;
          return [
            ...prev,
            {
              id: item.id,
              name: item.name,
              url: item.url!,
              subtitle: item.sourceLabel,
            },
          ];
        });
      }
      showToast(`Installed ${item.name}`);
    },
    [showToast]
  );

  const handleInstallAllApps = useCallback(() => {
    setInstalledIds(STORE_CATALOG.map((item) => item.id));
    setWebApps((prev) => {
      const additions = STORE_CATALOG.filter((item) => item.kind === 'webapp' && item.url)
        .filter((item) => !prev.some((w) => w.id === item.id || w.url === item.url))
        .map((item) => ({
          id: item.id,
          name: item.name,
          url: item.url!,
          subtitle: item.sourceLabel,
        }));
      return [...prev, ...additions];
    });
    showToast(`Installed all ${STORE_CATALOG.length} apps and layers`);
  }, [showToast]);

  const handleRemoveCatalogItem = useCallback(
    (id: string) => {
      setInstalledIds((prev) => prev.filter((item) => item !== id));
      showToast('Package removed');
    },
    [showToast]
  );

  const handleLaunchCatalogItem = useCallback(
    (item: CatalogItem) => {
      if (item.kind === 'webapp' && item.url) {
        openWebApp({
          id: item.id,
          name: item.name,
          url: item.url,
          subtitle: item.sourceLabel,
        });
      } else if (item.kind === 'compat') {
        openWindow('bench');
        showToast(`${item.name} ready · 0 MB idle`);
      } else {
        openWindow('files');
        showToast(`Opened ${item.name}`);
      }
    },
    [openWebApp, openWindow, showToast]
  );

  const handleSelectWallpaper = useCallback((wp: WallpaperDef) => {
    setSettings((prev) => ({
      ...prev,
      wallpaperId: wp.id,
      lightWallpaperId: wp.tone === 'light' ? wp.id : prev.lightWallpaperId,
      darkWallpaperId: wp.tone === 'dark' ? wp.id : prev.darkWallpaperId,
    }));
  }, []);

  const handleUploadWallpaper = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      const custom: WallpaperDef = {
        id: `custom-${Date.now()}`,
        name: file.name.replace(/\.[^.]+$/, ''),
        group: 'Signature',
        tone: settings.isDark ? 'dark' : 'light',
        kind: 'custom',
        src: url,
      };
      setCustomWallpapers((prev) => [custom, ...prev]);
      setSettings((prev) => ({ ...prev, wallpaperId: custom.id }));
      showToast(`Applied ${custom.name}`);
    },
    [settings.isDark, showToast]
  );

  const handleInstallStarterPack = useCallback(
    (pack: StarterPack) => {
      setInstalledIds((prev) => Array.from(new Set([...prev, ...pack.appIds])));
      showToast(`Installed ${pack.name}`);
    },
    [showToast]
  );

  const handleCheckUpdates = useCallback(() => {
    setUpdater((prev) => ({ ...prev, status: 'checking' }));
    window.setTimeout(() => {
      setUpdater((prev) => {
        const checkedAt = new Date().toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
        });
        if (prev.currentVersion === '1.2.4') {
          return {
            ...prev,
            status: 'available',
            availableVersion: '1.2.5',
            lastChecked: checkedAt,
          };
        }
        return {
          ...prev,
          status: 'up-to-date',
          availableVersion: null,
          lastChecked: checkedAt,
        };
      });
    }, 650);
  }, []);

  const handleInstallUpdate = useCallback(() => {
    setUpdater((prev) => ({ ...prev, status: 'installing' }));
    window.setTimeout(() => {
      setUpdater((prev) => ({
        ...prev,
        rollbackVersion: prev.currentVersion,
        currentVersion: prev.availableVersion ?? '1.2.5',
        availableVersion: null,
        status: 'updated',
      }));
      showToast('Neuro OS updated with rollback snapshot saved');
    }, 900);
  }, [showToast]);

  const handleRollback = useCallback(() => {
    setUpdater((prev) => {
      if (!prev.rollbackVersion) return prev;
      return {
        ...prev,
        currentVersion: prev.rollbackVersion,
        rollbackVersion: null,
        availableVersion: '1.2.5',
        status: 'rolled-back',
      };
    });
    showToast('Restored previous snapshot');
  }, [showToast]);

  const handleSaveFile = useCallback(
    (fileId: string, content: string) => {
      const kb = Math.max(1, Math.round(new Blob([content]).size / 1024));
      setFiles((prev) =>
        prev.map((f) =>
          f.id === fileId
            ? { ...f, content, sizeLabel: `${kb} KB`, modified: 'Just now' }
            : f
        )
      );
      showToast('Saved changes to workspace');
    },
    [showToast]
  );

  const handleCreateFile = useCallback(
    (name: string, content: string): string => {
      const id = `f-user-${Date.now()}`;
      const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : 'txt';
      const kb = Math.max(1, Math.round(new Blob([content]).size / 1024));
      const newFile: VirtualFile = {
        id,
        name,
        folder: 'Documents',
        kind: 'note',
        sizeLabel: `${kb} KB`,
        modified: 'Just now',
        extension: ext,
        content,
      };
      setFiles((prev) => [newFile, ...prev]);
      showToast(`Created ${name} in Documents`);
      return id;
    },
    [showToast]
  );

  const handleAskAi = useCallback(
    (prompt: string, document?: { name: string; content: string }) => {
      openWindow('neuro-ai', { aiPrompt: prompt, aiDocument: document });
    },
    [openWindow]
  );

  const handleExportWorkspace = useCallback(() => {
    const exportedAt = new Date().toLocaleString();
    const snapshot = {
      schema: 'neuro-os-workspace-v1',
      exportedAt,
      settings,
      installedIds,
      webApps,
      clipboard,
      isoConfig,
      files,
      profile: { ...profile, lastExportAt: exportedAt },
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'neuro-os-workspace-backup.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setProfile((prev) => ({ ...prev, lastExportAt: exportedAt }));
    showToast('Exported local workspace backup');
  }, [clipboard, files, installedIds, isoConfig, profile, settings, showToast, webApps]);

  const handleImportWorkspace = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as Record<string, unknown>;
          if (parsed.schema !== 'neuro-os-workspace-v1') {
            showToast('Invalid workspace backup file');
            return;
          }
          if (parsed.settings && typeof parsed.settings === 'object') {
            setSettings({ ...DEFAULT_SETTINGS, ...(parsed.settings as Partial<OsSettings>) });
          }
          if (Array.isArray(parsed.installedIds)) {
            setInstalledIds(parsed.installedIds as string[]);
          }
          if (Array.isArray(parsed.webApps)) {
            setWebApps(parsed.webApps as WebAppEntry[]);
          }
          if (Array.isArray(parsed.clipboard)) {
            setClipboard(parsed.clipboard as ClipboardItem[]);
          }
          if (parsed.isoConfig && typeof parsed.isoConfig === 'object') {
            setIsoConfig({ ...DEFAULT_ISO_CONFIG, ...(parsed.isoConfig as Partial<IsoConfig>) });
          }
          if (Array.isArray(parsed.files)) {
            setFiles(parsed.files as VirtualFile[]);
          }
          if (parsed.profile && typeof parsed.profile === 'object') {
            setProfile({ ...DEFAULT_PROFILE, ...(parsed.profile as Partial<NeuroWorkspaceProfile>) });
          }
          showToast('Restored workspace backup');
        } catch {
          showToast('Could not parse backup JSON');
        }
      };
      reader.readAsText(file);
    },
    [showToast]
  );

  const handleTerminalAction = useCallback(
    (action: NonNullable<TerminalCommandResult['action']>) => {
      if (action.type === 'open-app') {
        openWindow(action.appId);
      } else if (action.type === 'ask-ai') {
        handleAskAi(action.prompt);
      } else if (action.type === 'toggle-boost') {
        updateSettings({ gameBoost: action.value, liteMode: action.value ? true : settings.liteMode });
      } else if (action.type === 'toggle-lite') {
        updateSettings({ liteMode: action.value, glassEnabled: !action.value });
      } else if (action.type === 'doctor-fix') {
        showToast('System Doctor completed cleanly');
      }
    },
    [handleAskAi, openWindow, updateSettings, settings.liteMode, showToast]
  );

  const focusedWindow = useMemo(() => {
    const visible = windows.filter((w) => !w.minimized);
    if (visible.length === 0) return null;
    return visible.reduce((top, w) => (w.zIndex > top.zIndex ? w : top));
  }, [windows]);

  const activeCompatRamMb = 0; // Compatibility layers sleep at 0 MB idle
  const metrics = useMemo(
    () => computeBenchmarkMetrics(settings, windows.filter((w) => !w.minimized).length, activeCompatRamMb),
    [settings, windows]
  );

  const aiDesktopContext = useMemo<NeuroAiDesktopContext>(
    () => ({
      version: updater.currentVersion,
      kernelVersion: activeKernel.version,
      isDark: settings.isDark,
      accent: settings.accent,
      glassEnabled: settings.glassEnabled,
      liteMode: settings.liteMode,
      gameBoost: settings.gameBoost,
      hardwareTier: settings.hardwareTier,
      openApps: windows.filter((w) => !w.minimized).map((w) => w.title),
      installedCount: installedIds.length,
      fileNames: files.map((f) => f.name),
    }),
    [activeKernel.version, files, installedIds.length, settings, updater.currentVersion, windows]
  );

  const handleExecuteAiAction = useCallback(
    (action: NeuroAiAction) => {
      switch (action.type) {
        case 'open-app':
          openWindow(action.appId);
          break;
        case 'set-theme':
          setThemeExplicit(action.isDark);
          showToast(`NEURO AI switched to ${action.isDark ? 'Dark' : 'Light'} Mode`);
          break;
        case 'set-lite-mode':
          updateSettings({ liteMode: action.enabled, glassEnabled: !action.enabled });
          showToast(`NEURO AI ${action.enabled ? 'enabled' : 'disabled'} Lite Mode`);
          break;
        case 'set-game-boost':
          updateSettings({
            gameBoost: action.enabled,
            liteMode: action.enabled ? true : settings.liteMode,
          });
          showToast(`NEURO AI ${action.enabled ? 'enabled' : 'disabled'} Game Boost`);
          break;
        case 'create-note': {
          const id = handleCreateFile(action.filename, action.content);
          const created = {
            id,
            name: action.filename,
            folder: 'Documents' as const,
            kind: 'note' as const,
            sizeLabel: '1 KB',
            modified: 'Just now',
            content: action.content,
          };
          openWindow('neuro-code', { fileToOpen: created });
          break;
        }
        case 'run-terminal': {
          const res = runTerminalCommand(action.command, {
            settings,
            updater,
            installedCount: installedIds.length,
            openWindowCount: windows.filter((w) => !w.minimized).length,
            metrics,
            kernelVersion: activeKernel.version,
          });
          if (res.action && res.action.type !== 'ask-ai') {
            handleTerminalAction(res.action);
          } else {
            showToast(`NEURO AI ran: ${action.command}`);
          }
          break;
        }
        case 'none':
          break;
      }
    },
    [
      activeKernel.version,
      handleCreateFile,
      handleTerminalAction,
      installedIds.length,
      metrics,
      openWindow,
      setThemeExplicit,
      settings,
      showToast,
      updateSettings,
      updater,
      windows,
    ]
  );

  const renderWindowBody = (win: WindowState) => {
    switch (win.appId) {
      case 'neuro-ai':
        return (
          <NeuroAiApp
            context={aiDesktopContext}
            files={files}
            offlineMode={profile.offlineMode}
            initialPrompt={win.payload?.aiPrompt}
            initialDocument={win.payload?.aiDocument}
            onExecuteAction={handleExecuteAiAction}
          />
        );
      case 'neuro-code':
        return (
          <NeuroCodeApp
            files={files}
            initialFileId={win.payload?.fileToOpen?.id}
            onSaveFile={handleSaveFile}
            onCreateFile={handleCreateFile}
            onAskAi={handleAskAi}
            onCopy={(txt) => copyToClipboard(txt, 'NEURO Code IDE')}
          />
        );
      case 'store':
        return (
          <StoreApp
            installedIds={installedIds}
            initialTab={win.payload?.storeTab}
            onInstall={handleInstallCatalogItem}
            onInstallAll={handleInstallAllApps}
            onRemove={handleRemoveCatalogItem}
            onLaunchCatalogItem={handleLaunchCatalogItem}
          />
        );
      case 'iso':
        return (
          <IsoBuilderApp
            version={updater.currentVersion}
            config={isoConfig}
            onUpdateConfig={(patch) => setIsoConfig((prev) => ({ ...prev, ...patch }))}
            onNotify={showToast}
            onCopyText={(txt) => copyToClipboard(txt, 'ISO Builder')}
          />
        );
      case 'settings':
        return (
          <SettingsApp
            settings={settings}
            activeWallpaper={activeWallpaper}
            version={updater.currentVersion}
            kernelVersion={activeKernel.version}
            profile={profile}
            onUpdateSettings={updateSettings}
            onUpdateProfile={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
            onExportWorkspace={handleExportWorkspace}
            onImportWorkspace={handleImportWorkspace}
            onToggleTheme={toggleTheme}
          />
        );
      case 'wallpaper':
        return (
          <WallpaperApp
            wallpapers={allWallpapers}
            settings={settings}
            onSelectWallpaper={handleSelectWallpaper}
            onUpdateSettings={updateSettings}
            onUploadWallpaper={handleUploadWallpaper}
          />
        );
      case 'webapps':
        return (
          <WebAppsApp
            webApps={webApps}
            onAddWebApp={(app) => {
              setWebApps((prev) =>
                prev.some((w) => w.url === app.url) ? prev : [...prev, app]
              );
              showToast(`Pinned ${app.name} to Dock`);
            }}
            onRemoveWebApp={(id) => {
              setWebApps((prev) => prev.filter((w) => w.id !== id));
              showToast('Removed web app');
            }}
            onLaunchWebApp={openWebApp}
          />
        );
      case 'bench':
        return (
          <BenchApp
            version={updater.currentVersion}
            kernelVersion={activeKernel.version}
            settings={settings}
            metrics={metrics}
            openWindowCount={windows.filter((w) => !w.minimized).length}
            installedCount={installedIds.length}
            onCopyStats={(txt) => copyToClipboard(txt, 'Bench')}
            onRunAutoRepair={() => showToast('System Doctor verified audio, Wi-Fi & ZRAM')}
            onOpenIsoBuilder={() => openWindow('iso')}
          />
        );
      case 'updater':
        return (
          <UpdaterApp
            updater={updater}
            includeSystemUpdates={settings.includeSystemUpdates}
            onToggleSystemUpdates={(next) => updateSettings({ includeSystemUpdates: next })}
            onCheckUpdates={handleCheckUpdates}
            onInstallUpdate={handleInstallUpdate}
            onRollback={handleRollback}
          />
        );
      case 'clipboard':
        return (
          <ClipboardApp
            items={clipboard}
            onCopy={(txt) => copyToClipboard(txt, 'Clipboard')}
            onTogglePin={(id) =>
              setClipboard((prev) =>
                prev.map((item) => (item.id === id ? { ...item, pinned: !item.pinned } : item))
              )
            }
            onDelete={(id) => setClipboard((prev) => prev.filter((item) => item.id !== id))}
            onClearAll={() => setClipboard((prev) => prev.filter((item) => item.pinned))}
            onAddManual={(txt) => copyToClipboard(txt, 'Manual')}
          />
        );
      case 'terminal':
        return (
          <TerminalApp
            settings={settings}
            updater={updater}
            installedCount={installedIds.length}
            openWindowCount={windows.filter((w) => !w.minimized).length}
            metrics={metrics}
            kernelVersion={activeKernel.version}
            onAction={handleTerminalAction}
          />
        );
      case 'files':
        return (
          <FilesApp
            files={files}
            onLaunchNotice={(engine, message) => showToast(`${engine}: ${message}`)}
            onEditInCode={(file) => openWindow('neuro-code', { fileToOpen: file })}
            onAnalyzeWithAi={(file) =>
              handleAskAi(
                `Summarize and explain ${file.name}.`,
                file.content ? { name: file.name, content: file.content } : undefined
              )
            }
          />
        );
      case 'welcome':
        return (
          <WelcomeApp
            settings={settings}
            installedIds={installedIds}
            onSetTheme={setThemeExplicit}
            onInstallPack={handleInstallStarterPack}
            onOpenApp={(appId) => openWindow(appId)}
          />
        );
      case 'webapp-viewer':
        return win.payload?.webApp ? (
          <WebAppViewer
            webApp={win.payload.webApp}
            onCopyUrl={(u) => copyToClipboard(u, win.payload?.webApp?.name ?? 'Web App')}
          />
        ) : null;
    }
  };

  const heroTime = clockNow.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  const heroDate = clockNow.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const isDarkWallpaper = activeWallpaper.tone === 'dark';

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
      {/* Desktop Wallpaper Layer */}
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
        {activeWallpaper.kind === 'gradient' ? (
          <div className="h-full w-full" style={{ background: activeWallpaper.gradientCss }} />
        ) : (
          <img
            src={activeWallpaper.src}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        )}
        <div
          className={`absolute inset-0 transition-colors duration-300 ${
            isDarkWallpaper ? 'bg-slate-950/18' : 'bg-white/10'
          }`}
        />
      </div>

      {/* Top Menu Bar */}
      <TopBar
        activeWindowTitle={focusedWindow?.title ?? null}
        settings={settings}
        controlOpen={controlOpen}
        onOpenSpotlight={() => setSpotlightOpen(true)}
        onOpenAi={() => openWindow('neuro-ai')}
        onToggleControlCenter={() => setControlOpen((prev) => !prev)}
        onToggleTheme={toggleTheme}
        onOpenWelcome={() => openWindow('welcome')}
        onLock={() => setLocked(true)}
      />

      {/* Desktop Canvas */}
      <main
        className="relative z-10 flex-1 overflow-hidden"
        aria-label="NEURO OS Desktop"
      >
        {/* Ambient Desktop Clock & Quick Spotlight Entry */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-[14vh] flex flex-col items-center text-center px-4 transition-opacity duration-200 ${
            focusedWindow ? 'opacity-25' : 'opacity-100'
          }`}
        >
          <div
            className={`text-6xl sm:text-7xl font-semibold tracking-tight tabular-nums leading-none ${
              isDarkWallpaper
                ? 'text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.4)]'
                : 'text-slate-900 drop-shadow-[0_2px_14px_rgba(255,255,255,0.65)]'
            }`}
          >
            {heroTime}
          </div>
          <div
            className={`mt-2 text-sm sm:text-base font-medium ${
              isDarkWallpaper
                ? 'text-white/85 drop-shadow-[0_2px_10px_rgba(0,0,0,0.4)]'
                : 'text-slate-700 drop-shadow-[0_1px_10px_rgba(255,255,255,0.75)]'
            }`}
          >
            {heroDate}
          </div>
          <div
            className={`mt-1.5 text-xs font-medium tracking-wide ${
              isDarkWallpaper ? 'text-sky-200/85' : 'text-slate-600'
            }`}
          >
            {NEURO_BRAND.company} · {NEURO_BRAND.tagline}
          </div>

          <button
            type="button"
            onClick={() => setSpotlightOpen(true)}
            className={`pointer-events-auto mt-5 inline-flex items-center gap-2.5 rounded-full px-5 py-2.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] shadow-sm ${
              settings.glassEnabled && !settings.liteMode
                ? 'glass-surface bg-white/70 dark:bg-slate-900/65 text-slate-800 dark:text-slate-100 border border-white/60 dark:border-white/15 hover:bg-white/85 dark:hover:bg-slate-900/80'
                : 'lite-surface bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Search className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <span>Search NEURO OS</span>
            <span className="text-slate-400 dark:text-slate-500">· Alt+Space</span>
          </button>
        </div>

        {/* Left Desktop Shortcuts */}
        <div className="absolute left-4 top-4 hidden sm:flex flex-col flex-wrap content-start gap-x-2 gap-y-2 max-h-[calc(100vh-148px)]">
          {DESKTOP_SHORTCUTS.map((appId) => {
            const meta = APP_META[appId];
            return (
              <button
                key={appId}
                type="button"
                onClick={() => openWindow(appId)}
                className="group flex w-20 flex-col items-center gap-1.5 rounded-xl p-2 hover:bg-white/25 dark:hover:bg-slate-900/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neuro-accent)] transition-colors"
                aria-label={`Launch ${meta.label}`}
              >
                <AppIconTile
                  appId={appId}
                  sizePx={46}
                  continuous={settings.continuousCorners}
                />
                <span
                  className={`text-[11px] font-medium leading-tight text-center ${
                    isDarkWallpaper
                      ? 'text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]'
                      : 'text-slate-800 drop-shadow-[0_1px_6px_rgba(255,255,255,0.85)]'
                  }`}
                >
                  {meta.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Desktop Windows */}
        {windows.map((win) => (
          <WindowFrame
            key={win.id}
            win={win}
            isFocused={focusedWindow?.id === win.id}
            settings={settings}
            onFocus={focusWindow}
            onClose={closeWindow}
            onMinimize={minimizeWindow}
            onToggleMaximize={toggleMaximizeWindow}
            onMove={moveWindow}
          >
            {renderWindowBody(win)}
          </WindowFrame>
        ))}

        {/* Transient Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`animate-overlay-fade fixed left-1/2 top-12 z-[80] -translate-x-1/2 rounded-xl px-4 py-2 text-xs font-medium shadow-lg ${
              settings.glassEnabled && !settings.liteMode
                ? 'glass-surface bg-slate-900/85 dark:bg-white/92 text-white dark:text-slate-900'
                : 'lite-surface bg-slate-900 dark:bg-white text-white dark:text-slate-900'
            }`}
          >
            {toast}
          </div>
        )}
      </main>

      {/* Overlays */}
      <ControlCenter
        open={controlOpen}
        settings={settings}
        ramUsedMb={metrics.osUsedMb}
        onClose={() => setControlOpen(false)}
        onUpdateSettings={updateSettings}
        onToggleTheme={toggleTheme}
        onOpenApp={(appId) => openWindow(appId)}
        onLock={() => setLocked(true)}
      />

      <SpotlightOverlay
        open={spotlightOpen}
        settings={settings}
        webApps={webApps}
        onClose={() => setSpotlightOpen(false)}
        onLaunchApp={(appId) => openWindow(appId)}
        onLaunchWebApp={openWebApp}
        onAskAi={handleAskAi}
        onToggleBoost={() =>
          updateSettings({
            gameBoost: !settings.gameBoost,
            liteMode: !settings.gameBoost ? true : settings.liteMode,
          })
        }
        onToggleTheme={toggleTheme}
        onCopyText={copyToClipboard}
      />

      <LockScreen
        locked={locked}
        displayName={profile.displayName}
        wallpaper={activeWallpaper}
        onUnlock={() => setLocked(false)}
      />

      {/* Bottom Application Dock */}
      <Dock
        settings={settings}
        windows={windows}
        pinnedWebApps={webApps}
        onLaunchApp={(appId) => openWindow(appId)}
        onLaunchWebApp={openWebApp}
      />
    </div>
  );
}
