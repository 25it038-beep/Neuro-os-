export type AppId =
  | 'neuro-ai'
  | 'neuro-code'
  | 'store'
  | 'settings'
  | 'wallpaper'
  | 'webapps'
  | 'bench'
  | 'updater'
  | 'clipboard'
  | 'terminal'
  | 'files'
  | 'iso'
  | 'welcome'
  | 'webapp-viewer';

export type AccentName =
  | 'Sapphire'
  | 'Emerald'
  | 'Violet'
  | 'Coral'
  | 'Amber'
  | 'Glacier'
  | 'Graphite';

export interface AccentDef {
  name: AccentName;
  hex: string;
  hoverHex: string;
  softRgba: string;
}

export type HardwareTier = 'ultra' | 'balanced' | 'legacy-gpu' | 'feather';

export type StoreCategory = 'featured' | 'gaming' | 'apps' | 'dev' | 'ai' | 'compat';

export type CatalogKind = 'flatpak' | 'webapp' | 'compat';

export interface CatalogItem {
  id: string;
  name: string;
  description: string;
  category: Exclude<StoreCategory, 'featured'>;
  sourceLabel: string;
  kind: CatalogKind;
  featured?: boolean;
  url?: string;
  layerKey?: CompatLayerKey;
  sizeLabel: string;
  ramMbWhenActive: number;
}

export type CompatLayerKey =
  | 'windows'
  | 'android-gapps'
  | 'android'
  | 'macos'
  | 'gpu'
  | 'vm-tools'
  | 'doctor'
  | 'boot'
  | 'osk';

export interface WallpaperDef {
  id: string;
  name: string;
  group: 'Signature' | 'Landscapes' | 'Liquid Silk';
  tone: 'light' | 'dark';
  kind: 'image' | 'gradient' | 'custom';
  src?: string;
  gradientCss?: string;
  liveMotion?: boolean;
}

export interface WebAppEntry {
  id: string;
  name: string;
  url: string;
  subtitle: string;
  isPreset?: boolean;
}

export interface ClipboardItem {
  id: string;
  text: string;
  createdAt: number;
  pinned?: boolean;
  source: string;
}

export interface WindowState {
  id: string;
  appId: AppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  payload?: {
    webApp?: WebAppEntry;
    initialPath?: string;
    storeTab?: StoreCategory;
    fileToOpen?: VirtualFile;
    aiPrompt?: string;
    aiDocument?: { name: string; content: string };
  };
}

export interface NeuroWorkspaceProfile {
  displayName: string;
  handle: string;
  offlineMode: boolean;
  lastExportAt: string | null;
}

export interface OsSettings {
  isDark: boolean;
  accent: AccentName;
  glassEnabled: boolean;
  liteMode: boolean;
  gameBoost: boolean;
  continuousCorners: boolean;
  floatingDock: boolean;
  dockIconSize: number;
  dockMagnification: number;
  dockMargin: number;
  autoSyncWallpaper: boolean;
  wallpaperId: string;
  lightWallpaperId: string;
  darkWallpaperId: string;
  hardwareTier: HardwareTier;
  includeSystemUpdates: boolean;
}

export interface UpdaterState {
  currentVersion: string;
  availableVersion: string | null;
  lastChecked: string | null;
  rollbackVersion: string | null;
  status: 'idle' | 'checking' | 'available' | 'up-to-date' | 'installing' | 'updated' | 'rolled-back';
}

export interface VirtualFile {
  id: string;
  name: string;
  folder: 'Home' | 'Desktop' | 'Documents' | 'Downloads' | 'Pictures';
  kind: 'file' | 'archive' | 'installer' | 'image' | 'note';
  sizeLabel: string;
  modified: string;
  extension?: string;
  content?: string;
  previewSrc?: string;
}

export interface StarterPack {
  id: string;
  name: string;
  summary: string;
  appIds: string[];
}

export type KernelProfileId = 'linux-6.12-lts' | 'linux-6.12-zen' | 'linux-6.6-legacy';

export interface KernelProfile {
  id: KernelProfileId;
  name: string;
  version: string;
  branchLabel: string;
  summary: string;
  cmdline: string;
  features: string[];
  kernelMb: number;
  firmwareMb: number;
  minRamMb: number;
}

export interface IsoConfig {
  isoName: string;
  hostname: string;
  vendor: string;
  usbOnly: boolean;
  kernelId: KernelProfileId;
  shellMode: 'liquid-glass' | 'lite-mode';
  bootloader: 'uefi-bios-ventoy' | 'uefi-only';
  zramPercent: number;
  includeSwapfile: boolean;
  includeFirmwarePack: boolean;
  includeCodecsAndPrint: boolean;
  selectedAppIds: string[];
}
