import React, { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Layers,
  ShieldCheck,
  Terminal,
  Usb,
} from 'lucide-react';
import { KERNEL_PROFILES, STORE_CATALOG } from '../../data/catalog';
import type { IsoConfig, StoreCategory } from '../../types/os';
import {
  UPSTREAM_BASE_ISO_SHA256,
  UPSTREAM_BASE_ISO_URL,
  UPSTREAM_BASE_ISO_VERSION,
  buildIso9660Image,
  estimateIsoSize,
  generateIsoArtifacts,
} from '../../utils/iso9660';
import { buildZipArchive } from '../../utils/zip';
import { CatalogIconTile } from '../AppIcons';

interface IsoBuilderAppProps {
  version: string;
  config: IsoConfig;
  onUpdateConfig: (patch: Partial<IsoConfig>) => void;
  onNotify: (message: string) => void;
  onCopyText: (text: string) => void;
}

type PreviewTab = 'main' | 'cli' | 'cargo' | 'workflow' | 'grub' | 'kernel' | 'packages' | 'manifest';
type BuildMethod = 'cloud' | 'local';
type AppFilter = 'all' | Exclude<StoreCategory, 'featured'>;

const APP_FILTERS: { id: AppFilter; label: string }[] = [
  { id: 'all', label: 'All Apps' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'apps', label: 'Essentials' },
  { id: 'dev', label: 'Creative & Dev' },
  { id: 'ai', label: 'Web Apps' },
  { id: 'compat', label: 'Compat Layers' },
];

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function IsoBuilderApp({
  version,
  config,
  onUpdateConfig,
  onNotify,
  onCopyText,
}: IsoBuilderAppProps) {
  const [appFilter, setAppFilter] = useState<AppFilter>('all');
  const [buildMethod, setBuildMethod] = useState<BuildMethod>('cloud');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('main');
  const [copied, setCopied] = useState(false);
  const [shaCopied, setShaCopied] = useState(false);

  const vendor = (config.vendor || 'HS AI Solutions').trim() || 'HS AI Solutions';
  const usbOnly = config.usbOnly !== false;
  const safeIsoName = (config.isoName.trim() || 'neuro-os-hs-ai-usb-amd64').replace(
    /[^a-zA-Z0-9._-]/g,
    '-'
  );

  const kernel = useMemo(
    () => KERNEL_PROFILES.find((k) => k.id === config.kernelId) ?? KERNEL_PROFILES[0],
    [config.kernelId]
  );

  const selectedApps = useMemo(
    () => STORE_CATALOG.filter((item) => config.selectedAppIds.includes(item.id)),
    [config.selectedAppIds]
  );

  const filteredApps = useMemo(
    () =>
      appFilter === 'all'
        ? STORE_CATALOG
        : STORE_CATALOG.filter((item) => item.category === appFilter),
    [appFilter]
  );

  const estimate = useMemo(
    () => estimateIsoSize(config, kernel, selectedApps),
    [config, kernel, selectedApps]
  );

  const artifacts = useMemo(
    () => generateIsoArtifacts(config, kernel, selectedApps, version),
    [config, kernel, selectedApps, version]
  );

  const activePreview = useMemo(() => {
    switch (previewTab) {
      case 'main':
        return artifacts.builderRs;
      case 'cli':
        return artifacts.neuroCliRs;
      case 'cargo':
        return artifacts.cargoToml;
      case 'workflow':
        return artifacts.workflowYml;
      case 'grub':
        return artifacts.grubCfg;
      case 'kernel':
        return artifacts.kernelCfg;
      case 'packages':
        return artifacts.packagesTxt;
      case 'manifest':
        return artifacts.manifestJson;
    }
  }, [previewTab, artifacts]);

  const toggleApp = (id: string) => {
    const exists = config.selectedAppIds.includes(id);
    onUpdateConfig({
      selectedAppIds: exists
        ? config.selectedAppIds.filter((item) => item !== id)
        : [...config.selectedAppIds, id],
    });
  };

  const handleSelectAll = () => {
    onUpdateConfig({ selectedAppIds: STORE_CATALOG.map((item) => item.id) });
    onNotify(`Included all ${STORE_CATALOG.length} apps and layers`);
  };

  const handleClearApps = () => {
    onUpdateConfig({ selectedAppIds: [] });
  };

  const handleDownloadMainRs = () => {
    triggerDownload(
      new Blob([artifacts.builderRs], { type: 'text/rust' }),
      'main.rs'
    );
    onNotify('Downloaded Rust neuro-iso-builder (main.rs)');
  };

  const handleDownloadWorkflow = () => {
    triggerDownload(
      new Blob([artifacts.workflowYml], { type: 'text/yaml' }),
      'build-neuro-usb-iso.yml'
    );
    onNotify('Downloaded Rust GitHub Actions workflow (.yml)');
  };

  const handleDownloadRepoZip = () => {
    const readmeMd = [
      `# Neuro OS by ${vendor} — Rust USB-Only Live ISO Builder`,
      ``,
      `Builds \`${safeIsoName}.iso\` using a **zero-dependency pure Rust** crate (\`neuro-rs/\`):`,
      `- \`neuro-rs/src/main.rs\` — Pure Rust ISO builder (streaming SHA-256, PNG splash generator, branding stripper, ELF patcher, USB-Only Lock, xorriso packer)`,
      `- \`neuro-rs/src/bin/neuro.rs\` — Native Rust \`neuro\` CLI installed at \`/usr/local/bin/neuro\``,
      `- \`.github/workflows/build-neuro-usb-iso.yml\` — Compiles, tests, builds, and publishes the bootable ISO to GitHub Releases`,
      ``,
      `## Option A: Build on GitHub Actions (~5 min)`,
      `1. Extract this ZIP and upload its contents to a GitHub repo (keep \`.github/workflows/\` intact).`,
      `2. Open **Actions** → **Build Neuro OS USB-Only ISO (Rust)** → **Run workflow**.`,
      `3. Download \`${safeIsoName}.iso\` from **Releases**.`,
      ``,
      `## Option B: Build locally on WSL2 / Ubuntu / Debian`,
      `\`\`\`bash`,
      `sudo apt-get install -y curl xorriso squashfs-tools`,
      `cargo test --manifest-path neuro-rs/Cargo.toml`,
      `cargo build --release --manifest-path neuro-rs/Cargo.toml`,
      `sudo ./neuro-rs/target/release/neuro-iso-builder --neuro-cli ./neuro-rs/target/release/neuro`,
      `\`\`\``,
      ``,
      `## Flash to USB Only (Rufus 4.16)`,
      `1. Select your USB drive and \`${safeIsoName}.iso\`.`,
      `2. Click **START** using **ISO Image mode** (or copy onto a Ventoy USB).`,
      `3. Boot from USB and choose **Live USB (RAM / Read-Only)** or **Persistent**.`,
    ].join('\n');

    const zipBytes = buildZipArchive([
      { path: 'README.md', content: readmeMd },
      { path: 'neuro-rs/Cargo.toml', content: artifacts.cargoToml },
      { path: 'neuro-rs/src/main.rs', content: artifacts.builderRs },
      { path: 'neuro-rs/src/bin/neuro.rs', content: artifacts.neuroCliRs },
      { path: '.github/workflows/build-neuro-usb-iso.yml', content: artifacts.workflowYml },
      { path: 'grub.cfg', content: artifacts.grubCfg },
      { path: 'kernel.config', content: artifacts.kernelCfg },
      { path: 'packages.txt', content: artifacts.packagesTxt },
      { path: 'manifest.json', content: artifacts.manifestJson },
    ]);
    const buffer = zipBytes.buffer.slice(
      zipBytes.byteOffset,
      zipBytes.byteOffset + zipBytes.byteLength
    ) as ArrayBuffer;
    triggerDownload(
      new Blob([buffer], { type: 'application/zip' }),
      `${safeIsoName}-rust-builder.zip`
    );
    onNotify(`Downloaded ${safeIsoName}-rust-builder.zip (pure Rust crate + workflow)`);
  };

  const handleDownloadBuildKit = () => {
    const volumeLabel = safeIsoName.slice(0, 24).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    const isoBytes = buildIso9660Image(volumeLabel, artifacts.files);
    const buffer = isoBytes.buffer.slice(
      isoBytes.byteOffset,
      isoBytes.byteOffset + isoBytes.byteLength
    ) as ArrayBuffer;
    triggerDownload(
      new Blob([buffer], { type: 'application/x-iso9660-image' }),
      `${safeIsoName}-build-kit.iso`
    );
    onNotify(`Downloaded ${safeIsoName}-build-kit.iso (Rust source & config archive)`);
  };

  const handleCopyPreview = () => {
    onCopyText(activePreview);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleCopySha = () => {
    onCopyText(UPSTREAM_BASE_ISO_SHA256);
    setShaCopied(true);
    window.setTimeout(() => setShaCopied(false), 1600);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200/80 dark:border-white/10">
        <div>
          <h3 className="text-base font-semibold tracking-tight">
            Neuro OS by {vendor} · Rust USB-Only ISO Builder
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Pure Rust (0 crates) · {kernel.name} · {selectedApps.length}/{STORE_CATALOG.length} apps · ~{estimate.estimatedIsoGb} GB live image
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadWorkflow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/12 px-3 py-1.5 text-xs font-medium hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors whitespace-nowrap"
          >
            <Cloud className="h-3.5 w-3.5" />
            Workflow (.yml)
          </button>
          <button
            type="button"
            onClick={handleDownloadBuildKit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/12 px-3 py-1.5 text-xs font-medium hover:bg-slate-900/5 dark:hover:bg-white/6 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Build Kit
          </button>
          <button
            type="button"
            onClick={handleDownloadRepoZip}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--neuro-accent)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Rust Builder (.zip)
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto neuro-scroll p-5 space-y-6">
        {/* Rust Builder Hero Card */}
        <section className="rounded-2xl border border-[var(--neuro-accent)]/35 bg-[var(--neuro-accent-soft)] p-4 space-y-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--neuro-accent)]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              100% Pure Rust Builder &amp; Native CLI · Zero Python · Zero Bash Remastering
            </div>
            <h4 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
              {safeIsoName}.iso · USB-Only Hybrid UEFI + BIOS
            </h4>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 max-w-3xl">
              Zero-dependency Rust crate (<code>neuro-rs/</code>) with built-in streaming SHA-256,
              PNG splash writer, word-safe branding stripper, ELF string patcher, USB-Only installer
              lock, and a compiled native Rust <code>/usr/local/bin/neuro</code> CLI embedded inside
              the live USB image. Keeps all desktop &amp; compatibility features while replacing all
              visible upstream branding with <strong>Neuro OS by {vendor}</strong>.
            </p>
            <p className="text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300">
              Note: the underlying Linux kernel and desktop runtime remain Debian 13 (C/Wayland);
              the entire ISO builder, verifier, rebrander, and <code>neuro</code> CLI are pure Rust.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadRepoZip}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--neuro-accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity whitespace-nowrap shadow-sm"
            >
              <Download className="h-3.5 w-3.5" />
              Download Rust Builder (.zip)
            </button>
            <button
              type="button"
              onClick={handleDownloadMainRs}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300/80 dark:border-white/20 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-900 transition-colors whitespace-nowrap"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              src/main.rs
            </button>
            <button
              type="button"
              onClick={handleDownloadWorkflow}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300/80 dark:border-white/20 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-900 transition-colors whitespace-nowrap"
            >
              <Cloud className="h-3.5 w-3.5" />
              build-neuro-usb-iso.yml
            </button>
          </div>

          {/* Build Method Switcher */}
          <div className="space-y-2.5 pt-1">
            <div className="inline-flex rounded-lg bg-white/60 dark:bg-slate-900/50 p-1 border border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => setBuildMethod('cloud')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  buildMethod === 'cloud'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Cloud className="h-3.5 w-3.5" />
                Option A: Build on GitHub Actions (Rust)
              </button>
              <button
                type="button"
                onClick={() => setBuildMethod('local')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  buildMethod === 'local'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" />
                Option B: Local Cargo Build (WSL2 / Linux)
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {buildMethod === 'cloud' ? (
                <div className="rounded-xl bg-white/75 dark:bg-slate-900/65 p-3.5 text-xs space-y-1.5 border border-slate-200/70 dark:border-white/10">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    No Local Rust Needed (~5 min cloud build)
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                    <li>
                      Push this repo to GitHub (or upload <strong>Rust Builder .zip</strong>).
                    </li>
                    <li>
                      Open <strong>Actions</strong> &rarr;{' '}
                      <strong>Build Neuro OS USB-Only ISO (Rust)</strong> &rarr;{' '}
                      <strong>Run workflow</strong>.
                    </li>
                    <li>
                      Runs <code>cargo test</code>, builds release binaries, packs the ISO, and
                      uploads <strong>{safeIsoName}.iso</strong> to <strong>Releases</strong>.
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl bg-white/75 dark:bg-slate-900/65 p-3.5 text-xs space-y-2 border border-slate-200/70 dark:border-white/10">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Compile &amp; Run with Cargo (Ubuntu / Debian / WSL2)
                  </div>
                  <pre className="rounded-lg bg-[#0d1321] p-2.5 font-mono-tabular text-[10.5px] leading-relaxed text-slate-100 overflow-x-auto">
{`sudo apt-get install -y curl xorriso squashfs-tools
cargo test --manifest-path neuro-rs/Cargo.toml
cargo build --release --manifest-path neuro-rs/Cargo.toml
sudo ./neuro-rs/target/release/neuro-iso-builder \\
  --neuro-cli ./neuro-rs/target/release/neuro`}
                  </pre>
                </div>
              )}

              <div className="rounded-xl bg-white/75 dark:bg-slate-900/65 p-3.5 text-xs space-y-2 border border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <Usb className="h-3.5 w-3.5 text-[var(--neuro-accent)]" />
                  Flash to USB Only (Rufus 4.16)
                </div>
                <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                  <li>
                    Select your 64 GB USB drive and the built <strong>{safeIsoName}.iso</strong>.
                  </li>
                  <li>
                    Click <strong>START</strong> using <strong>ISO Image mode</strong> (or drop onto
                    a Ventoy USB).
                  </li>
                  <li>
                    Boot from USB and choose <strong>Live USB (RAM / Read-Only)</strong> or{' '}
                    <strong>Persistent</strong> (ext4 partition labeled <code>persistence</code>).
                  </li>
                </ol>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/60 dark:bg-slate-900/50 px-3.5 py-2 text-[11px] border border-slate-200/70 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Runtime base ({UPSTREAM_BASE_ISO_VERSION}) SHA-256:
                </span>
                <code className="font-mono-tabular text-slate-600 dark:text-slate-300 truncate max-w-[300px] sm:max-w-none">
                  {UPSTREAM_BASE_ISO_SHA256}
                </code>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleCopySha}
                  className="inline-flex items-center gap-1 font-medium text-[var(--neuro-accent)] hover:underline"
                >
                  {shaCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {shaCopied ? 'Copied' : 'Copy SHA-256'}
                </button>
                <a
                  href={UPSTREAM_BASE_ISO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300 hover:text-[var(--neuro-accent)]"
                >
                  <ExternalLink className="h-3 w-3" />
                  Base ISO source
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Linux Kernel Selection */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-sm font-semibold">1. Linux Kernel Profile</h4>
            <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {kernel.version}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {KERNEL_PROFILES.map((profile) => {
              const active = config.kernelId === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => onUpdateConfig({ kernelId: profile.id })}
                  aria-pressed={active}
                  className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[var(--neuro-accent)] bg-[var(--neuro-accent-soft)]'
                      : 'border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-white/25'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{profile.name}</span>
                      {active && (
                        <Check className="h-3.5 w-3.5 text-[var(--neuro-accent)] shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {profile.branchLabel}
                    </div>
                    <p className="text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300 pt-1">
                      {profile.summary}
                    </p>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/60 dark:border-white/8">
                    {profile.kernelMb} MB kernel · min {profile.minRamMb} MB RAM
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Image & Brand Settings */}
        <section className="space-y-3">
          <h4 className="text-sm font-semibold">2. Branding, USB Lock &amp; Bootloader Options</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">ISO Filename</span>
              <input
                type="text"
                value={config.isoName}
                onChange={(e) => onUpdateConfig({ isoName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-800/70 px-3 py-1.5 text-xs font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">Publisher</span>
              <input
                type="text"
                value={config.vendor ?? 'HS AI Solutions'}
                onChange={(e) => onUpdateConfig({ vendor: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-800/70 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">Hostname</span>
              <input
                type="text"
                value={config.hostname}
                onChange={(e) => onUpdateConfig({ hostname: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-800/70 px-3 py-1.5 text-xs font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">Desktop Mode</span>
              <select
                value={config.shellMode}
                onChange={(e) =>
                  onUpdateConfig({ shellMode: e.target.value as IsoConfig['shellMode'] })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-800/70 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
              >
                <option value="liquid-glass">Liquid Glass (Default)</option>
                <option value="lite-mode">Lite Mode (Legacy GPU)</option>
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">Bootloader</span>
              <select
                value={config.bootloader}
                onChange={(e) =>
                  onUpdateConfig({ bootloader: e.target.value as IsoConfig['bootloader'] })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-slate-800/70 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--neuro-accent)]"
              >
                <option value="uefi-bios-ventoy">UEFI + BIOS (Rufus/Ventoy)</option>
                <option value="uefi-only">UEFI Only</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={usbOnly}
                onChange={(e) => onUpdateConfig({ usbOnly: e.target.checked })}
                className="rounded accent-[var(--neuro-accent)]"
              />
              USB-Only Live Lock (hide disk installers, persistent/RAM boot)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.includeFirmwarePack}
                onChange={(e) => onUpdateConfig({ includeFirmwarePack: e.target.checked })}
                className="rounded accent-[var(--neuro-accent)]"
              />
              Wi-Fi, GPU &amp; CPU microcode firmware
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.includeCodecsAndPrint}
                onChange={(e) => onUpdateConfig({ includeCodecsAndPrint: e.target.checked })}
                className="rounded accent-[var(--neuro-accent)]"
              />
              CUPS printing, FFmpeg &amp; GStreamer codecs
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.includeSwapfile}
                onChange={(e) => onUpdateConfig({ includeSwapfile: e.target.checked })}
                className="rounded accent-[var(--neuro-accent)]"
              />
              Safety swapfile + zstd ZRAM ({config.zramPercent}%)
            </label>
          </div>
        </section>

        {/* Estimated Size Breakdown */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200/80 dark:border-white/10 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Est. Live ISO</div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold">
              {estimate.estimatedIsoGb} GB
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 dark:border-white/10 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Kernel + Initrd</div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold">
              {estimate.kernelAndInitrdMb} MB
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 dark:border-white/10 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">SquashFS Root</div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold">
              {estimate.squashfsMb} MB
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 dark:border-white/10 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Included Apps</div>
            <div className="mt-0.5 font-mono-tabular text-base font-semibold">
              {selectedApps.length} / {STORE_CATALOG.length}
            </div>
          </div>
        </section>

        {/* Bundle All Apps */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold inline-flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--neuro-accent)]" />
              3. App Manifest &amp; Compatibility Layers
            </h4>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-xs font-medium text-[var(--neuro-accent)] hover:underline whitespace-nowrap"
              >
                Select all ({STORE_CATALOG.length})
              </button>
              <span className="text-slate-400" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={handleClearApps}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {APP_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAppFilter(f.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  appFilter === f.id
                    ? 'bg-[var(--neuro-accent)] text-white'
                    : 'bg-slate-900/5 dark:bg-white/6 text-slate-700 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {filteredApps.map((item) => {
              const checked = config.selectedAppIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleApp(item.id)}
                  aria-pressed={checked}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                    checked
                      ? 'border-[var(--neuro-accent)]/60 bg-[var(--neuro-accent-soft)]'
                      : 'border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CatalogIconTile item={item} sizePx={30} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.sourceLabel} · {item.sizeLabel}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                      checked
                        ? 'border-[var(--neuro-accent)] bg-[var(--neuro-accent)] text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Generated Files Preview */}
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto">
              {(
                [
                  { id: 'main', label: 'neuro-rs/src/main.rs' },
                  { id: 'cli', label: 'src/bin/neuro.rs' },
                  { id: 'cargo', label: 'Cargo.toml' },
                  { id: 'workflow', label: 'build-neuro-usb-iso.yml' },
                  { id: 'grub', label: 'grub.cfg' },
                  { id: 'kernel', label: 'kernel.config' },
                  { id: 'packages', label: 'packages.txt' },
                  { id: 'manifest', label: 'manifest.json' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewTab(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    previewTab === tab.id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleCopyPreview}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[var(--neuro-accent)] whitespace-nowrap"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="max-h-64 overflow-auto neuro-scroll rounded-xl border border-slate-200/80 dark:border-white/10 bg-[#0d1321] p-4 font-mono-tabular text-[11.5px] leading-relaxed text-slate-100">
            {activePreview}
          </pre>
        </section>
      </div>
    </div>
  );
}
