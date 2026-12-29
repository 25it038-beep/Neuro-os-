import type { CatalogItem, IsoConfig, KernelProfile } from '../types/os';
import { generateRustBuilderArtifacts } from './rustBuilder';

export interface IsoFileEntry {
  isoName: string; // Uppercase 8.3 ISO-9660 identifier without ";1"
  displayName: string;
  content: string;
}

export interface IsoEstimate {
  rawAppsMb: number;
  squashfsMb: number;
  kernelAndInitrdMb: number;
  firmwareMb: number;
  baseSystemMb: number;
  estimatedIsoMb: number;
  estimatedIsoGb: string;
}

export const SECTOR_SIZE = 2048;

function writeUint16LE(buf: Uint8Array, offset: number, value: number) {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >>> 8) & 0xff;
}

function writeUint16BE(buf: Uint8Array, offset: number, value: number) {
  buf[offset] = (value >>> 8) & 0xff;
  buf[offset + 1] = value & 0xff;
}

function writeUint16Both(buf: Uint8Array, offset: number, value: number) {
  writeUint16LE(buf, offset, value);
  writeUint16BE(buf, offset + 2, value);
}

function writeUint32LE(buf: Uint8Array, offset: number, value: number) {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >>> 8) & 0xff;
  buf[offset + 2] = (value >>> 16) & 0xff;
  buf[offset + 3] = (value >>> 24) & 0xff;
}

function writeUint32BE(buf: Uint8Array, offset: number, value: number) {
  buf[offset] = (value >>> 24) & 0xff;
  buf[offset + 1] = (value >>> 16) & 0xff;
  buf[offset + 2] = (value >>> 8) & 0xff;
  buf[offset + 3] = value & 0xff;
}

function writeUint32Both(buf: Uint8Array, offset: number, value: number) {
  writeUint32LE(buf, offset, value);
  writeUint32BE(buf, offset + 4, value);
}

function writeAsciiPadded(buf: Uint8Array, offset: number, len: number, text: string) {
  buf.fill(0x20, offset, offset + len);
  const clean = text.toUpperCase().replace(/[^A-Z0-9_.-]/g, '_').slice(0, len);
  for (let i = 0; i < clean.length; i++) {
    buf[offset + i] = clean.charCodeAt(i);
  }
}

function writeRecordingDate(buf: Uint8Array, offset: number, date: Date) {
  buf[offset] = date.getUTCFullYear() - 1900;
  buf[offset + 1] = date.getUTCMonth() + 1;
  buf[offset + 2] = date.getUTCDate();
  buf[offset + 3] = date.getUTCHours();
  buf[offset + 4] = date.getUTCMinutes();
  buf[offset + 5] = date.getUTCSeconds();
  buf[offset + 6] = 0; // GMT offset
}

function writeDirectoryRecord(
  buf: Uint8Array,
  offset: number,
  lba: number,
  dataLen: number,
  flags: number,
  identifierBytes: Uint8Array,
  date: Date
): number {
  const idLen = identifierBytes.length;
  const pad = idLen % 2 === 0 ? 1 : 0;
  const recordLen = 33 + idLen + pad;

  buf[offset] = recordLen;
  buf[offset + 1] = 0; // extended attribute record length
  writeUint32Both(buf, offset + 2, lba);
  writeUint32Both(buf, offset + 10, dataLen);
  writeRecordingDate(buf, offset + 18, date);
  buf[offset + 25] = flags;
  buf[offset + 26] = 0; // file unit size
  buf[offset + 27] = 0; // interleave gap size
  writeUint16Both(buf, offset + 28, 1); // volume sequence number
  buf[offset + 32] = idLen;
  buf.set(identifierBytes, offset + 33);
  if (pad) {
    buf[offset + 33 + idLen] = 0;
  }
  return recordLen;
}

function formatPvdDate(date: Date): string {
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return (
    pad(date.getUTCFullYear(), 4) +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    '00'
  );
}

function writeAsciiString(buf: Uint8Array, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) {
    buf[offset + i] = text.charCodeAt(i);
  }
}

function sanitizeIsoFilename(name: string): string {
  const upper = name.toUpperCase().replace(/[^A-Z0-9_.]/g, '_');
  const dot = upper.lastIndexOf('.');
  if (dot === -1) return `${upper.slice(0, 8)};1`;
  const stem = upper.slice(0, dot).slice(0, 8) || 'FILE';
  const ext = upper.slice(dot + 1).slice(0, 3) || 'TXT';
  return `${stem}.${ext};1`;
}

/**
 * Generates a valid ECMA-119 / ISO-9660 `.iso` image containing the provided text files.
 * Mountable via Linux `mount -o loop`, macOS Finder, 7-Zip, or WinRAR.
 */
export function buildIso9660Image(
  volumeLabel: string,
  files: IsoFileEntry[],
  date = new Date('2026-12-29T12:00:00Z')
): Uint8Array {
  const encoder = new TextEncoder();
  const encodedFiles = files.map((file) => {
    const bytes = encoder.encode(file.content);
    const idStr = sanitizeIsoFilename(file.isoName);
    return {
      ...file,
      idBytes: encoder.encode(idStr),
      bytes,
      sectors: Math.max(1, Math.ceil(bytes.length / SECTOR_SIZE)),
    };
  });

  const pvdSector = 16;
  const termSector = 17;
  const pathTableLSector = 18;
  const pathTableMSector = 19;
  const rootDirSector = 20;

  let cursorSector = rootDirSector + 1;
  const layout = encodedFiles.map((file) => {
    const lba = cursorSector;
    cursorSector += file.sectors;
    return { ...file, lba };
  });

  const totalSectors = cursorSector;
  const iso = new Uint8Array(totalSectors * SECTOR_SIZE);

  // Path tables (root entry only)
  const ptLen = 10;
  const ptL = pathTableLSector * SECTOR_SIZE;
  iso[ptL] = 1; // length of directory identifier
  iso[ptL + 1] = 0;
  writeUint32LE(iso, ptL + 2, rootDirSector);
  writeUint16LE(iso, ptL + 6, 1); // parent directory number
  iso[ptL + 8] = 0; // root identifier
  iso[ptL + 9] = 0;

  const ptM = pathTableMSector * SECTOR_SIZE;
  iso[ptM] = 1;
  iso[ptM + 1] = 0;
  writeUint32BE(iso, ptM + 2, rootDirSector);
  writeUint16BE(iso, ptM + 6, 1);
  iso[ptM + 8] = 0;
  iso[ptM + 9] = 0;

  // Root directory records (. and .. plus files)
  let dirCursor = rootDirSector * SECTOR_SIZE;
  const rootDirStart = dirCursor;
  dirCursor += writeDirectoryRecord(
    iso,
    dirCursor,
    rootDirSector,
    SECTOR_SIZE,
    0x02,
    new Uint8Array([0x00]),
    date
  );
  dirCursor += writeDirectoryRecord(
    iso,
    dirCursor,
    rootDirSector,
    SECTOR_SIZE,
    0x02,
    new Uint8Array([0x01]),
    date
  );

  for (const item of layout) {
    const recordBytes = 33 + item.idBytes.length + (item.idBytes.length % 2 === 0 ? 1 : 0);
    if (dirCursor - rootDirStart + recordBytes > SECTOR_SIZE) break;
    dirCursor += writeDirectoryRecord(
      iso,
      dirCursor,
      item.lba,
      item.bytes.length,
      0x00,
      item.idBytes,
      date
    );
  }

  // Primary Volume Descriptor (sector 16)
  const pvd = pvdSector * SECTOR_SIZE;
  iso[pvd] = 0x01; // type code: primary
  writeAsciiString(iso, pvd + 1, 'CD001');
  iso[pvd + 6] = 0x01; // version
  writeAsciiPadded(iso, pvd + 8, 32, 'LINUX');
  writeAsciiPadded(iso, pvd + 40, 32, volumeLabel);
  writeUint32Both(iso, pvd + 80, totalSectors);
  writeUint16Both(iso, pvd + 120, 1); // volume set size
  writeUint16Both(iso, pvd + 124, 1); // volume sequence number
  writeUint16Both(iso, pvd + 128, SECTOR_SIZE);
  writeUint32Both(iso, pvd + 132, ptLen);
  writeUint32LE(iso, pvd + 140, pathTableLSector);
  writeUint32BE(iso, pvd + 148, pathTableMSector);

  // Embedded root directory record inside PVD (offset 156, 34 bytes)
  writeDirectoryRecord(iso, pvd + 156, rootDirSector, SECTOR_SIZE, 0x02, new Uint8Array([0x00]), date);

  writeAsciiPadded(iso, pvd + 190, 128, 'HS AI SOLUTIONS');
  writeAsciiPadded(iso, pvd + 318, 128, 'HS AI SOLUTIONS');
  writeAsciiPadded(iso, pvd + 574, 128, 'NEURO OS BY HS AI SOLUTIONS ISO BUILDER');

  const dateStamp = formatPvdDate(date);
  writeAsciiString(iso, pvd + 813, dateStamp);
  writeAsciiString(iso, pvd + 830, dateStamp);
  iso[pvd + 881] = 0x01; // file structure version

  // Volume Descriptor Set Terminator (sector 17)
  const term = termSector * SECTOR_SIZE;
  iso[term] = 0xff;
  writeAsciiString(iso, term + 1, 'CD001');
  iso[term + 6] = 0x01;

  // Write file payloads
  for (const item of layout) {
    iso.set(item.bytes, item.lba * SECTOR_SIZE);
  }

  return iso;
}

function parseSizeMb(label: string): number {
  const match = label.match(/([\d.]+)\s*(MB|GB)/i);
  if (!match) return 12;
  const val = Number(match[1]);
  return match[2].toUpperCase() === 'GB' ? val * 1024 : val;
}

export function estimateIsoSize(
  config: IsoConfig,
  kernel: KernelProfile,
  selectedApps: CatalogItem[]
): IsoEstimate {
  const rawAppsMb = Math.round(
    selectedApps.reduce((sum, app) => sum + parseSizeMb(app.sizeLabel), 0)
  );
  const baseSystemMb = config.shellMode === 'liquid-glass' ? 1120 : 940;
  const codecMb = config.includeCodecsAndPrint ? 135 : 0;
  const firmwareMb = config.includeFirmwarePack ? kernel.firmwareMb : 40;
  const squashfsMb = Math.round((rawAppsMb + baseSystemMb + codecMb) * 0.44);
  const estimatedIsoMb = squashfsMb + kernel.kernelMb + firmwareMb + 48; // bootloader + efi.img

  return {
    rawAppsMb,
    squashfsMb,
    kernelAndInitrdMb: kernel.kernelMb,
    firmwareMb,
    baseSystemMb,
    estimatedIsoMb,
    estimatedIsoGb: (estimatedIsoMb / 1024).toFixed(2),
  };
}

export const UPSTREAM_BASE_ISO_URL =
  'https://github.com/Spidermonkey1234/gleam-os/releases/download/v1.2.6/gleam-os-1.2.6-amd64.iso';
export const UPSTREAM_BASE_ISO_SHA256 =
  'c460309828baad6f2616adbce9c4546b9a17958c13bff39f215933ebb8a4583f';
export const UPSTREAM_BASE_ISO_VERSION = '1.2.6';

export interface IsoArtifacts {
  files: IsoFileEntry[];
  cargoToml: string;
  builderRs: string;
  neuroCliRs: string;
  rebrandScript: string;
  workflowYml: string;
  buildScript: string;
  grubCfg: string;
  kernelCfg: string;
  packagesTxt: string;
  manifestJson: string;
}

export function generateIsoArtifacts(
  config: IsoConfig,
  kernel: KernelProfile,
  selectedApps: CatalogItem[],
  version: string
): IsoArtifacts {
  const vendor = (config.vendor || 'HS AI Solutions').trim() || 'HS AI Solutions';
  const hostname = (config.hostname || 'neuro-os').trim().replace(/[^a-zA-Z0-9-]/g, '-') || 'neuro-os';
  const isoName = (config.isoName || 'neuro-os-hs-ai-usb-amd64').trim().replace(/[^a-zA-Z0-9._-]/g, '-') || 'neuro-os-hs-ai-usb-amd64';
  const usbOnly = config.usbOnly !== false;
  const volId = isoName.toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 32) || 'NEURO_OS_HS_AI';

  const rustArtifacts = generateRustBuilderArtifacts(
    config,
    kernel,
    selectedApps,
    version,
    UPSTREAM_BASE_ISO_URL,
    UPSTREAM_BASE_ISO_SHA256,
    UPSTREAM_BASE_ISO_VERSION
  );

  const flatpaks = selectedApps.filter((a) => a.kind === 'flatpak').map((a) => a.id);
  const webapps = selectedApps.filter((a) => a.kind === 'webapp');
  const layers = selectedApps.filter((a) => a.kind === 'compat').map((a) => a.id);
  const estimate = estimateIsoSize(config, kernel, selectedApps);
  const liveFlags = usbOnly ? `persistence hostname=${hostname} username=neuro` : `hostname=${hostname} username=neuro`;
  const liteFlag = config.shellMode === 'lite-mode' ? ' neuro.lite=1' : '';

  const grubCfg = [
    `# Neuro OS ${version} by ${vendor} — GRUB2 UEFI/BIOS Boot Configuration`,
    `source /boot/grub/config.cfg`,
    ``,
    `menuentry "Neuro OS by ${vendor} — Live USB${usbOnly ? ' (Persistent)' : ''}" --hotkey=s {`,
    `    linux /live/vmlinuz boot=live components ${liveFlags}${liteFlag} ${kernel.cmdline} findiso=\${iso_path}`,
    `    initrd /live/initrd.img`,
    `}`,
    ``,
    `menuentry "Neuro OS by ${vendor} — Live USB (RAM / Read-Only)" --hotkey=r {`,
    `    linux /live/vmlinuz boot=live components toram hostname=${hostname} username=neuro${liteFlag} ${kernel.cmdline} findiso=\${iso_path}`,
    `    initrd /live/initrd.img`,
    `}`,
    ``,
    `menuentry "Neuro OS by ${vendor} — Safe Graphics (Legacy GPU / Lite Mode)" --hotkey=g {`,
    `    linux /live/vmlinuz boot=live components nomodeset intel_idle.max_cstate=1 nosplash neuro.lite=1 nouveau.atomic=0 hostname=${hostname} username=neuro findiso=\${iso_path}`,
    `    initrd /live/initrd.img`,
    `}`,
    ``,
    `menuentry "Neuro OS by ${vendor} — Fail-Safe Mode" --hotkey=f {`,
    `    linux /live/vmlinuz boot=live components nomodeset noapic noapm nodma nomce nosplash hostname=${hostname} username=neuro findiso=\${iso_path}`,
    `    initrd /live/initrd.img`,
    `}`,
    ``,
    `submenu "Utilities..." --hotkey=u {`,
    `    if [ "\${grub_platform}" = "efi" ]; then`,
    `        menuentry "UEFI Firmware Settings" --hotkey=f {`,
    `            fwsetup`,
    `        }`,
    `    fi`,
    `    menuentry "Verify USB Media Integrity" --hotkey=v {`,
    `        linux /live/vmlinuz boot=live components loglevel=3 hostname=${hostname} username=neuro findiso=\${iso_path} verify-checksums`,
    `        initrd /live/initrd.img`,
    `    }`,
    `}`,
  ].join('\n');

  const kernelCfg = [
    `# Neuro OS by ${vendor} — Kernel Profile: ${kernel.name}`,
    `KERNEL_VERSION="${kernel.version}"`,
    `KERNEL_ID="${kernel.id}"`,
    `USB_ONLY_MODE="${usbOnly ? 'enabled' : 'disabled'}"`,
    `CONFIG_PREEMPT_DYNAMIC=y`,
    `CONFIG_LRU_GEN=y`,
    `CONFIG_LRU_GEN_ENABLED=y`,
    `CONFIG_ZRAM=m`,
    `CONFIG_ZRAM_DEF_COMP_ZSTD=y`,
    `CONFIG_TCP_CONG_BBR=y`,
    `CONFIG_DEFAULT_TCP_CONG="bbr"`,
    `CONFIG_DRM_SIMPLEDRM=y`,
    `CONFIG_SND_HDA_INTEL=m`,
    `CONFIG_NTFS3_FS=m`,
    `CMDLINE="${kernel.cmdline}"`,
    `ZRAM_PERCENT=${config.zramPercent}`,
    `SAFETY_SWAPFILE=${config.includeSwapfile ? 'enabled' : 'disabled'}`,
  ].join('\n');

  const packagesTxt = [
    `# Neuro OS ${version} by ${vendor} — Pre-Selected Application Manifest`,
    `# Base: Debian 13 (Trixie) · Arch: amd64 · Shell: ${config.shellMode} · USB-Only: ${usbOnly ? 'yes' : 'no'}`,
    `# Kernel: ${kernel.version}`,
    ``,
    `[BASE_PACKAGES]`,
    `linux-image-amd64`,
    `live-boot`,
    `live-config`,
    `wayland-protocols`,
    `pipewire`,
    `wireplumber`,
    `zram-tools`,
    `flatpak`,
    `fuse3`,
    `bsdtar`,
    `7zip`,
    ...(config.includeFirmwarePack
      ? [
          `intel-microcode`,
          `amd64-microcode`,
          `firmware-linux-free`,
          `firmware-iwlwifi`,
          `firmware-realtek`,
          `firmware-atheros`,
          `firmware-amd-graphics`,
        ]
      : []),
    ...(config.includeCodecsAndPrint
      ? [`cups`, `avahi-daemon`, `ipp-usb`, `ffmpeg`, `gstreamer1.0-plugins-good`, `fonts-liberation`]
      : []),
    ``,
    `[FLATPAK_APPS] (${flatpaks.length})`,
    ...flatpaks,
    ``,
    `[WEB_APPS] (${webapps.length})`,
    ...webapps.map((w) => `${w.name}=${w.url ?? ''}`),
    ``,
    `[COMPATIBILITY_LAYERS] (${layers.length})`,
    ...layers,
  ].join('\n');

  const rebrandScript = [
    `#!/usr/bin/env bash`,
    `# =====================================================================`,
    `# Neuro OS by ${vendor} — Complete Bootable USB-Only ISO Remaster Script`,
    `# =====================================================================`,
    `# Takes the verified Debian 13 + Liquid Glass live runtime (${UPSTREAM_BASE_ISO_VERSION}),`,
    `# removes ALL visible upstream branding, locks USB-only live mode (optional),`,
    `# injects Neuro OS by ${vendor} identity, CLI aliases, boot menus, and`,
    `# selected app manifest, then repacks a hybrid BIOS+UEFI ISO ready for`,
    `# Rufus 4.16, Ventoy, and BalenaEtcher.`,
    `#`,
    `# Usage (Ubuntu / Debian / WSL2 / GitHub Actions):`,
    `#   sudo apt-get update && sudo apt-get install -y curl xorriso squashfs-tools python3`,
    `#   chmod +x rebrand-neuro-usb.sh`,
    `#   sudo ./rebrand-neuro-usb.sh`,
    `#`,
    `# Optional: pass a pre-downloaded base ISO with --input /path/to/base.iso`,
    `set -Eeuo pipefail`,
    `trap 'echo "ERROR: rebrand-neuro-usb.sh failed at line $LINENO: $BASH_COMMAND" >&2' ERR`,
    ``,
    `VENDOR="${vendor}"`,
    `OS_NAME="Neuro OS"`,
    `PRETTY_NAME="Neuro OS by ${vendor}"`,
    `OS_VERSION="${version}"`,
    `HOSTNAME="${hostname}"`,
    `LIVE_USER="neuro"`,
    `ISO_NAME="${isoName}"`,
    `VOL_ID="${volId}"`,
    `USB_ONLY="${usbOnly ? '1' : '0'}"`,
    `SHELL_MODE="${config.shellMode}"`,
    `KERNEL_CMDLINE="${kernel.cmdline}${liteFlag}"`,
    ``,
    `BASE_URL="${UPSTREAM_BASE_ISO_URL}"`,
    `BASE_SHA256="${UPSTREAM_BASE_ISO_SHA256}"`,
    ``,
    `INPUT_ISO=""`,
    `WORK_DIR="\${WORK_DIR:-$PWD/neuro-usb-build}"`,
    `OUT_DIR="\${OUT_DIR:-$PWD}"`,
    ``,
    `while [[ $# -gt 0 ]]; do`,
    `  case "$1" in`,
    `    --input) INPUT_ISO="$2"; shift 2 ;;`,
    `    --work-dir) WORK_DIR="$2"; shift 2 ;;`,
    `    --out-dir) OUT_DIR="$2"; shift 2 ;;`,
    `    *) echo "Unknown flag: $1" >&2; exit 1 ;;`,
    `  esac`,
    `done`,
    ``,
    `if [[ "$(id -u)" -ne 0 ]]; then`,
    `  echo "ERROR: Run with sudo so SquashFS preserves root/sudoers (0440) permissions." >&2`,
    `  exit 1`,
    `fi`,
    ``,
    `for tool in curl xorriso unsquashfs mksquashfs sha256sum dd python3; do`,
    `  command -v "$tool" >/dev/null 2>&1 || { echo "Missing tool: $tool (install curl xorriso squashfs-tools python3)" >&2; exit 1; }`,
    `done`,
    ``,
    `mkdir -p "$WORK_DIR" "$OUT_DIR"`,
    `SRC_ISO="$WORK_DIR/base-runtime.iso"`,
    `BINARY_DIR="$WORK_DIR/binary"`,
    `SQUASH_DIR="$WORK_DIR/squashfs-root"`,
    `ISOHDPFX="$WORK_DIR/isohdpfx.bin"`,
    `FINAL_ISO="$OUT_DIR/\${ISO_NAME}.iso"`,
    ``,
    `echo "=== [1/7] Obtaining & verifying base Debian 13 hybrid runtime ==="`,
    `if [[ -n "$INPUT_ISO" ]]; then`,
    `  cp -f "$INPUT_ISO" "$SRC_ISO"`,
    `elif [[ ! -f "$SRC_ISO" ]]; then`,
    `  curl -fL --retry 3 --progress-bar -o "$SRC_ISO" "$BASE_URL"`,
    `fi`,
    `echo "$BASE_SHA256  $SRC_ISO" | sha256sum -c -`,
    ``,
    `echo "=== [2/7] Extracting hybrid MBR & ISO filesystem tree ==="`,
    `rm -rf "$BINARY_DIR" "$SQUASH_DIR" "$ISOHDPFX"`,
    `dd if="$SRC_ISO" bs=1 count=432 of="$ISOHDPFX" status=none`,
    `mkdir -p "$BINARY_DIR"`,
    `xorriso -osirrox on -indev "$SRC_ISO" -extract / "$BINARY_DIR" >/dev/null`,
    `chmod -R u+w "$BINARY_DIR"`,
    `rm -f "$SRC_ISO"`,
    ``,
    `echo "=== [3/7] Unpacking live filesystem.squashfs ==="`,
    `unsquashfs -no-progress -d "$SQUASH_DIR" "$BINARY_DIR/live/filesystem.squashfs"`,
    ``,
    `echo "=== [4/7] Removing upstream branding & applying Neuro OS by $VENDOR ==="`,
    `mkdir -p "$SQUASH_DIR/usr/lib" "$SQUASH_DIR/etc"`,
    `rm -f "$SQUASH_DIR/etc/os-release" "$SQUASH_DIR/usr/lib/os-release"`,
    `cat > "$SQUASH_DIR/usr/lib/os-release" <<EOF`,
    `NAME="$OS_NAME"`,
    `PRETTY_NAME="$PRETTY_NAME"`,
    `VERSION_ID="$OS_VERSION"`,
    `VERSION="$OS_VERSION (USB-Only Live)"`,
    `VERSION_CODENAME=trixie`,
    `ID=neuro`,
    `ID_LIKE=debian`,
    `VENDOR="$VENDOR"`,
    `ANSI_COLOR="38;2;43;138;218"`,
    `EOF`,
    `ln -sf ../usr/lib/os-release "$SQUASH_DIR/etc/os-release"`,
    ``,
    `rm -f "$SQUASH_DIR/etc/lsb-release"`,
    `cat > "$SQUASH_DIR/etc/lsb-release" <<EOF`,
    `DISTRIB_ID=NeuroOS`,
    `DISTRIB_RELEASE=$OS_VERSION`,
    `DISTRIB_CODENAME=trixie`,
    `DISTRIB_DESCRIPTION="$PRETTY_NAME"`,
    `EOF`,
    ``,
    `printf '%s (USB-Only Live Edition) \\n \\l\\n\\n' "$PRETTY_NAME" > "$SQUASH_DIR/etc/issue"`,
    `printf '%s (USB-Only Live Edition)\\n' "$PRETTY_NAME" > "$SQUASH_DIR/etc/issue.net"`,
    `printf '%s\\n' "$HOSTNAME" > "$SQUASH_DIR/etc/hostname"`,
    `if [[ -f "$SQUASH_DIR/etc/hosts" ]]; then`,
    `  sed -i -E "s/\\bgleam(-os)?\\b/$HOSTNAME/gi" "$SQUASH_DIR/etc/hosts"`,
    `fi`,
    ``,
    `mkdir -p "$SQUASH_DIR/etc/neuro-os" "$SQUASH_DIR/usr/share/doc/neuro-os"`,
    `cat > "$SQUASH_DIR/etc/neuro-os/release.json" <<EOF`,
    `{`,
    `  "name": "$OS_NAME",`,
    `  "vendor": "$VENDOR",`,
    `  "version": "$OS_VERSION",`,
    `  "edition": "USB-Only Live",`,
    `  "usbOnlyLock": $([[ "$USB_ONLY" == "1" ]] && echo true || echo false),`,
    `  "shellMode": "$SHELL_MODE",`,
    `  "hostname": "$HOSTNAME"`,
    `}`,
    `EOF`,
    ``,
    `# Preserve required MIT license attribution without showing upstream branding in the UI`,
    `cat > "$SQUASH_DIR/usr/share/doc/neuro-os/UPSTREAM-LICENSE.txt" <<'EOF'`,
    `Portions of the underlying Debian 13 desktop compatibility runtime are MIT-licensed:`,
    `Copyright (c) 2026 GleamOS Contributors. Rebranded and distributed as Neuro OS by HS AI Solutions.`,
    `EOF`,
    ``,
    `# Rebrand visible text in desktop launchers, shell/Python scripts, and Plymouth/SDDM themes`,
    `# while preserving internal binary filenames so every feature keeps working cleanly.`,
    `python3 - "$SQUASH_DIR" "$OS_NAME" "$VENDOR" <<'PYEOF'`,
    `import os, re, sys`,
    ``,
    `root, os_name, vendor = sys.argv[1], sys.argv[2], sys.argv[3]`,
    `pretty = f"{os_name} by {vendor}"`,
    ``,
    `def replace_brand(text: str) -> str:`,
    `    text = re.sub(r'GleamOS\\s+1\\.\\d+\\.\\d+', f'{os_name} ({vendor})', text)`,
    `    text = re.sub(r'\\bGleamOS\\b', os_name, text)`,
    `    text = re.sub(r'\\bGLEAMOS\\b', 'NEURO_OS', text)`,
    `    text = re.sub(r'\\bgleam-os\\b', 'neuro-os', text)`,
    `    text = re.sub(r'\\bGleam\\s+Store\\b', 'Neuro Store', text)`,
    `    text = re.sub(r'\\bGleam\\s+Bench\\b', 'Neuro Bench', text)`,
    `    text = re.sub(r'\\bGleam\\s+Updater\\b', 'Neuro Updater', text)`,
    `    text = re.sub(r'\\bGleam\\s+Wallpapers?\\b', 'Neuro Wallpapers', text)`,
    `    text = re.sub(r'\\bGleam\\s+Web\\s+Apps?\\b', 'Neuro Web Apps', text)`,
    `    text = re.sub(r'\\bGleam\\s+Welcome\\b', 'Neuro Welcome', text)`,
    `    text = re.sub(r'\\bGleam\\s+Settings\\b', 'Neuro Settings', text)`,
    `    text = re.sub(r'\\bGleam\\s+Glass\\b', 'Neuro Glass', text)`,
    `    text = re.sub(r'\\bGleam\\s+Boost\\b', 'Neuro Boost', text)`,
    `    text = re.sub(r'\\bGleam\\s+System\\b', 'Neuro System', text)`,
    `    text = re.sub(r'\\bGleam\\s+Doctor\\b', 'Neuro Doctor', text)`,
    `    text = re.sub(r'\\bGleam\\b', 'Neuro', text)`,
    `    return text`,
    ``,
    `# 1. Update visible keys in all .desktop files (keep Exec=/Icon= intact)`,
    `desktop_dirs = [`,
    `    os.path.join(root, 'usr/share/applications'),`,
    `    os.path.join(root, 'etc/skel/Desktop'),`,
    `    os.path.join(root, 'etc/xdg/autostart'),`,
    `]`,
    `for base in desktop_dirs:`,
    `    if not os.path.isdir(base):`,
    `        continue`,
    `    for dirpath, _, filenames in os.walk(base):`,
    `        for fn in filenames:`,
    `            if not fn.endswith('.desktop'):`,
    `                continue`,
    `            fp = os.path.join(dirpath, fn)`,
    `            try:`,
    `                with open(fp, 'r', encoding='utf-8', errors='ignore') as f:`,
    `                    lines = f.readlines()`,
    `                changed = False`,
    `                out = []`,
    `                for line in lines:`,
    `                    if re.match(r'^(Name|GenericName|Comment|Keywords)(\\[[^\\]]+\\])?=', line):`,
    `                        k, v = line.split('=', 1)`,
    `                        nv = replace_brand(v)`,
    `                        if nv != v:`,
    `                            changed = True`,
    `                        out.append(f'{k}={nv}')`,
    `                    else:`,
    `                        out.append(line)`,
    `                if changed:`,
    `                    with open(fp, 'w', encoding='utf-8') as f:`,
    `                        f.writelines(out)`,
    `            except OSError:`,
    `                pass`,
    ``,
    `# 2. Update text-based boot/login/release configs (Plymouth, SDDM, motd, update.conf)`,
    `config_targets = [`,
    `    'usr/share/plymouth',`,
    `    'usr/share/sddm',`,
    `    'etc/sddm.conf.d',`,
    `    'etc/gleam/update.conf',`,
    `    'etc/motd',`,
    `    'usr/share/gleam',`,
    `]`,
    `text_exts = ('.conf', '.cfg', '.plymouth', '.script', '.qml', '.css', '.txt', '.json', '.ini', '.desktop', '.xml', '.html')`,
    `for rel in config_targets:`,
    `    target = os.path.join(root, rel)`,
    `    if os.path.isfile(target):`,
    `        files = [target]`,
    `    elif os.path.isdir(target):`,
    `        files = []`,
    `        for dp, _, fns in os.walk(target):`,
    `            for fn in fns:`,
    `                if fn.endswith(text_exts):`,
    `                    files.append(os.path.join(dp, fn))`,
    `    else:`,
    `        continue`,
    `    for fp in files:`,
    `        try:`,
    `            with open(fp, 'r', encoding='utf-8') as f:`,
    `                data = f.read()`,
    `            if 'gleam' not in data.lower():`,
    `                continue`,
    `            updated = replace_brand(data)`,
    `            if updated != data:`,
    `                with open(fp, 'w', encoding='utf-8') as f:`,
    `                    f.write(updated)`,
    `        except (OSError, UnicodeDecodeError):`,
    `            pass`,
    ``,
    `# 3. Neutralize upstream OTA URL so it never pulls upstream branding back`,
    `upd_conf = os.path.join(root, 'etc/gleam/update.conf')`,
    `if os.path.isfile(upd_conf):`,
    `    with open(upd_conf, 'w', encoding='utf-8') as f:`,
    `        f.write(f'# Disabled upstream OTA to preserve {pretty} branding\\nUPDATE_ENABLED=0\\nVENDOR="{vendor}"\\n')`,
    `PYEOF`,
    ``,
    `# Create Neuro CLI symlinks pointing to real system binaries (keeps 100% feature compatibility)`,
    `mkdir -p "$SQUASH_DIR/usr/local/bin"`,
    `for pair in \\`,
    `  "neuro:gleam" "neuro-store:gleam-store" "neuro-bench:gleam-bench" \\`,
    `  "neuro-wallpaper:gleam-wallpaper" "neuro-webapps:gleam-webapps" \\`,
    `  "neuro-boost:gleam-boost" "neuro-lite:gleam-lite" "neuro-clip:gleam-clip" \\`,
    `  "neuro-glass:gleam-glass" "neuro-gpu:gleam-gpu" "neuro-update:gleam-update" \\`,
    `  "neuro-welcome:gleam-welcome" "neuro-shot:gleam-shot" "neuro-doctor:cf-doctor"; do`,
    `  dst="\${pair%%:*}"`,
    `  src="\${pair##*:}"`,
    `  if [[ -e "$SQUASH_DIR/usr/bin/$src" ]]; then`,
    `    ln -sf "/usr/bin/$src" "$SQUASH_DIR/usr/local/bin/$dst"`,
    `  fi`,
    `done`,
    ``,
    `# Patch visible branding strings in native GTK helper binaries where safe (equal-length UTF-8 swap)`,
    `python3 - "$SQUASH_DIR/usr/libexec/cutefish-compat" <<'PYEOF'`,
    `import os, sys`,
    `compat_dir = sys.argv[1]`,
    `if os.path.isdir(compat_dir):`,
    `    replacements = [`,
    `        (b'GleamOS', b'NeuroOS'),`,
    `        (b'gleamOS', b'neuroOS'),`,
    `        (b'GLEAMOS', b'NEUROOS'),`,
    `    ]`,
    `    for fn in os.listdir(compat_dir):`,
    `        fp = os.path.join(compat_dir, fn)`,
    `        if not os.path.isfile(fp) or os.path.islink(fp) or fn.endswith(('.sh', '.py')):`,
    `            continue`,
    `        with open(fp, 'rb') as f:`,
    `            data = f.read()`,
    `        if data[:4] != b'\\x7fELF':`,
    `            continue`,
    `        updated = data`,
    `        for old, new in replacements:`,
    `            updated = updated.replace(old, new)`,
    `        if updated != data:`,
    `            with open(fp, 'wb') as f:`,
    `                f.write(updated)`,
    `PYEOF`,
    ``,
    `# Store selected app manifest & optional one-command installer helper`,
    `cat > "$SQUASH_DIR/etc/neuro-os/apps-manifest.txt" <<'EOF'`,
    ...flatpaks,
    `EOF`,
    `cat > "$SQUASH_DIR/usr/local/bin/neuro-install-selected-apps" <<'EOF'`,
    `#!/usr/bin/env bash`,
    `set -euo pipefail`,
    `if ! command -v flatpak >/dev/null 2>&1; then`,
    `  echo "flatpak is not installed." >&2; exit 1`,
    `fi`,
    `flatpak remote-add --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo`,
    `while IFS= read -r app_id; do`,
    `  [[ -z "$app_id" || "$app_id" == \#* ]] && continue`,
    `  echo "Installing $app_id..."`,
    `  flatpak install -y --noninteractive flathub "$app_id" || echo "Skipped $app_id"`,
    `done < /etc/neuro-os/apps-manifest.txt`,
    `echo "All Neuro OS selected apps processed."`,
    `EOF`,
    `chmod 0755 "$SQUASH_DIR/usr/local/bin/neuro-install-selected-apps"`,
    ``,
    `# USB-Only Lock: prevent accidental hard-disk installation`,
    `if [[ "$USB_ONLY" == "1" ]]; then`,
    `  echo "  -> Enabling USB-Only Live Lock (hiding disk installer launchers)"`,
    `  rm -f "$SQUASH_DIR/etc/skel/Desktop/"*install*.desktop "$SQUASH_DIR/etc/skel/Desktop/"*calamares*.desktop 2>/dev/null || true`,
    `  rm -f "$SQUASH_DIR/usr/share/applications/"*calamares*.desktop "$SQUASH_DIR/usr/share/applications/"*install-gleam*.desktop 2>/dev/null || true`,
    `  cat > "$SQUASH_DIR/etc/profile.d/99-neuro-usb-only.sh" <<'EOF'`,
    `export NEURO_OS_VENDOR="${vendor}"`,
    `export NEURO_OS_USB_ONLY=1`,
    `EOF`,
    `  chmod 0644 "$SQUASH_DIR/etc/profile.d/99-neuro-usb-only.sh"`,
    `fi`,
    ``,
    `# Configure live user/sudoers cleanly without CRLF`,
    `if [[ -d "$SQUASH_DIR/etc/sudoers.d" ]]; then`,
    `  chmod 0750 "$SQUASH_DIR/etc/sudoers.d"`,
    `  chmod 0440 "$SQUASH_DIR/etc/sudoers.d/"* 2>/dev/null || true`,
    `fi`,
    ``,
    `echo "=== [5/7] Writing zero-Gleam GRUB2 UEFI, ISOLINUX BIOS, .disk & splash ==="`,
    `mkdir -p "$BINARY_DIR/.disk"`,
    `printf 'Neuro OS %s by %s (USB-Only Live) amd64 %s\\n' "$OS_VERSION" "$VENDOR" "$(date -u +%Y%m%d-%H:%M)" > "$BINARY_DIR/.disk/info"`,
    `rm -f "$BINARY_DIR/.disk/mkisofs"`,
    `cat > "$BINARY_DIR/boot/grub/grub.cfg" <<'EOF'`,
    grubCfg,
    `EOF`,
    `if [[ -f "$BINARY_DIR/boot/grub/config.cfg" ]]; then`,
    `  sed -i 's/^set timeout=.*/set timeout=4/' "$BINARY_DIR/boot/grub/config.cfg"`,
    `  sed -i 's/^set timeout_style=.*/set timeout_style=menu/' "$BINARY_DIR/boot/grub/config.cfg"`,
    `fi`,
    `# Sanitize any upstream text inside GRUB theme/live-theme/config files`,
    `find "$BINARY_DIR/boot/grub" -type f \\( -name '*.cfg' -o -name '*.txt' \\) -exec sed -i -E "s/GleamOS|Gleam/$OS_NAME/g" {} + 2>/dev/null || true`,
    `# Replace upstream splash.png artwork with a clean Neuro OS obsidian canvas (zero extra deps)`,
    `python3 - "$BINARY_DIR" <<'PYEOF'`,
    `import os, struct, sys, zlib`,
    `bdir = sys.argv[1]`,
    `def make_png(w, h, rgb):`,
    `    raw = b''.join(b'\\x00' + bytes(rgb) * w for _ in range(h))`,
    `    def chunk(tag, data):`,
    `        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)`,
    `    ihdr = struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)`,
    `    return b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b'')`,
    `png = make_png(640, 480, (13, 19, 33))`,
    `for rel in ('boot/grub/splash.png', 'isolinux/splash.png'):`,
    `    fp = os.path.join(bdir, rel)`,
    `    if os.path.isfile(fp):`,
    `        with open(fp, 'wb') as f:`,
    `            f.write(png)`,
    `PYEOF`,
    `cat > "$BINARY_DIR/isolinux/isolinux.cfg" <<'EOF'`,
    `include menu.cfg`,
    `default vesamenu.c32`,
    `prompt 0`,
    `timeout 40`,
    `EOF`,
    `if [[ -f "$BINARY_DIR/isolinux/menu.cfg" ]]; then`,
    `  sed -i -E "s/GleamOS|Gleam/$OS_NAME/g; s/^menu title .*/menu title Neuro OS by $VENDOR/" "$BINARY_DIR/isolinux/menu.cfg" || true`,
    `fi`,
    `cat > "$BINARY_DIR/isolinux/live.cfg" <<EOF`,
    `label live-amd64`,
    `	menu label ^Start Neuro OS by ${vendor} (Live USB${usbOnly ? ' - Persistent' : ''})`,
    `	menu default`,
    `	linux /live/vmlinuz`,
    `	initrd /live/initrd.img`,
    `	append boot=live components ${liveFlags}${liteFlag} ${kernel.cmdline}`,
    ``,
    `label live-amd64-ram`,
    `	menu label Neuro OS by ${vendor} — Live USB (^RAM / Read-Only)`,
    `	linux /live/vmlinuz`,
    `	initrd /live/initrd.img`,
    `	append boot=live components toram hostname=${hostname} username=neuro${liteFlag} ${kernel.cmdline}`,
    ``,
    `label live-amd64-safe`,
    `	menu label Neuro OS by ${vendor} — ^Safe Graphics (Legacy GPU / Lite Mode)`,
    `	linux /live/vmlinuz`,
    `	initrd /live/initrd.img`,
    `	append boot=live components nomodeset intel_idle.max_cstate=1 nosplash neuro.lite=1 nouveau.atomic=0 hostname=${hostname} username=neuro`,
    ``,
    `label live-amd64-failsafe`,
    `	menu label Neuro OS by ${vendor} — ^Fail-Safe Mode`,
    `	linux /live/vmlinuz`,
    `	initrd /live/initrd.img`,
    `	append boot=live components nomodeset noapic noapm nodma nomce nosplash hostname=${hostname} username=neuro`,
    `EOF`,
    ``,
    `echo "=== [6/7] Rebuilding zstd filesystem.squashfs ==="`,
    `rm -f "$BINARY_DIR/live/filesystem.squashfs"`,
    `mksquashfs "$SQUASH_DIR" "$BINARY_DIR/live/filesystem.squashfs" \\`,
    `  -comp zstd -Xcompression-level 16 -b 1M \\`,
    `  -noappend -processors "$(nproc)"`,
    `rm -rf "$SQUASH_DIR"`,
    `(cd "$BINARY_DIR" && find . -type f ! -name sha256sum.txt ! -name boot.cat ! -path './isolinux/isolinux.bin' -print0 | xargs -0 sha256sum > sha256sum.txt)`,
    ``,
    `echo "=== [7/7] Packing Rufus/Ventoy-bootable hybrid UEFI+BIOS ISO ==="`,
    `rm -f "$FINAL_ISO" "$FINAL_ISO.sha256"`,
    `xorriso -as mkisofs \\`,
    `  -r -J -joliet-long -l \\`,
    `  -iso-level 3 \\`,
    `  -V "$VOL_ID" \\`,
    `  -A "$PRETTY_NAME" \\`,
    `  -p "$VENDOR" \\`,
    `  -publisher "$VENDOR" \\`,
    `  -isohybrid-mbr "$ISOHDPFX" \\`,
    `  -partition_cyl_align off \\`,
    `  -partition_offset 16 \\`,
    `  -c isolinux/boot.cat \\`,
    `  -b isolinux/isolinux.bin \\`,
    `  -no-emul-boot -boot-load-size 4 -boot-info-table \\`,
    `  -eltorito-alt-boot \\`,
    `  -e boot/grub/efi.img \\`,
    `  -no-emul-boot -isohybrid-gpt-basdat -isohybrid-apm-hfsplus \\`,
    `  -o "$FINAL_ISO" \\`,
    `  "$BINARY_DIR"`,
    `rm -rf "$BINARY_DIR" "$ISOHDPFX"`,
    ``,
    `chmod 0644 "$FINAL_ISO"`,
    `sha256sum "$FINAL_ISO" | tee "$FINAL_ISO.sha256"`,
    `chmod 0644 "$FINAL_ISO.sha256"`,
    `ls -lh "$FINAL_ISO"`,
    `echo "SUCCESS: Bootable USB-Only ISO built at $FINAL_ISO"`,
    `echo "Flash directly with Rufus 4.16 (ISO Image mode) or Ventoy."`,
  ].join('\n');

  const workflowYml = [
    `name: Build Neuro OS USB-Only ISO (${vendor})`,
    ``,
    `on:`,
    `  workflow_dispatch:`,
    `    inputs:`,
    `      release_tag:`,
    `        description: 'Release tag to publish ISO under'`,
    `        required: false`,
    `        default: 'v${version}-usb'`,
    ``,
    `permissions:`,
    `  contents: write`,
    ``,
    `jobs:`,
    `  build-usb-iso:`,
    `    runs-on: ubuntu-24.04`,
    `    timeout-minutes: 45`,
    `    steps:`,
    `      - name: Checkout repository`,
    `        uses: actions/checkout@v7`,
    ``,
    `      - name: Free runner disk space for ISO remastering`,
    `        run: |`,
    `          df -h`,
    `          sudo rm -rf /usr/share/dotnet /usr/local/lib/android /opt/ghc /opt/hostedtoolcache/CodeQL || true`,
    `          df -h`,
    ``,
    `      - name: Install ISO remastering tools`,
    `        run: |`,
    `          sudo apt-get update`,
    `          sudo apt-get install -y curl xorriso squashfs-tools python3`,
    ``,
    `      - name: Build Neuro OS by ${vendor} USB-Only ISO`,
    `        run: |`,
    `          mkdir -p "$GITHUB_WORKSPACE/out"`,
    `          chmod +x rebrand-neuro-usb.sh`,
    `          sudo ./rebrand-neuro-usb.sh --work-dir "$RUNNER_TEMP/neuro-build" --out-dir "$GITHUB_WORKSPACE/out"`,
    `          sudo chmod 0644 "$GITHUB_WORKSPACE/out/"*`,
    `          ls -lh out/`,
    ``,
    `      - name: Verify ISO is hybrid-bootable and under 2 GiB release limit`,
    `        run: |`,
    `          ISO="out/${isoName}.iso"`,
    `          test -f "$ISO"`,
    `          BYTES=$(stat -c%s "$ISO")`,
    `          echo "ISO size: $BYTES bytes (GitHub Release asset limit: 2147483648 bytes)"`,
    `          if [ "$BYTES" -ge 2147483648 ]; then`,
    `            echo "ERROR: ISO exceeds GitHub's 2 GiB Release asset limit." >&2`,
    `            exit 1`,
    `          fi`,
    `          xorriso -indev "$ISO" -report_el_torito plain`,
    `          xorriso -indev "$ISO" -report_system_area plain`,
    ``,
    `      - name: Publish GitHub Release with direct ISO download`,
    `        uses: softprops/action-gh-release@v3`,
    `        with:`,
    `          tag_name: \${{ github.event.inputs.release_tag || 'v${version}-usb' }}`,
    `          name: Neuro OS by ${vendor} (USB-Only Live ISO)`,
    `          body: |`,
    `            Bootable UEFI + Legacy BIOS hybrid Live USB ISO for **Neuro OS by ${vendor}**.`,
    `            Zero upstream branding, USB-only live mode${usbOnly ? ' with installer launchers locked' : ''}, and Rufus 4.16 / Ventoy ready.`,
    `          files: |`,
    `            out/${isoName}.iso`,
    `            out/${isoName}.iso.sha256`,
  ].join('\n');

  const buildScript = [
    `#!/usr/bin/env bash`,
    `# Neuro OS ${version} by ${vendor} — From-Scratch Debian 13 live-build Script`,
    `# Kernel: ${kernel.version} | Boot: ${config.bootloader} | USB-Only: ${usbOnly ? 'yes' : 'no'}`,
    `set -euo pipefail`,
    ``,
    `ISO_NAME="${isoName}"`,
    `HOSTNAME="${hostname}"`,
    `VENDOR="${vendor}"`,
    `KERNEL_PROFILE="${kernel.id}"`,
    `SHELL_MODE="${config.shellMode}"`,
    `ZRAM_PERCENT="${config.zramPercent}"`,
    `WORK_DIR="\${WORK_DIR:-$PWD/neuro-build}"`,
    ``,
    `echo "=== [1/4] Preparing Debian 13 (Trixie) live-build workspace ==="`,
    `mkdir -p "$WORK_DIR/config/package-lists" "$WORK_DIR/config/bootloaders/grub-pc" "$WORK_DIR/config/includes.chroot/etc"`,
    `cd "$WORK_DIR"`,
    ``,
    `lb config \\`,
    `  --distribution trixie \\`,
    `  --architectures amd64 \\`,
    `  --archive-areas "main contrib non-free non-free-firmware" \\`,
    `  --linux-packages "linux-image linux-headers" \\`,
    `  --bootappend-live "boot=live components ${liveFlags}${liteFlag} ${kernel.cmdline}" \\`,
    `  --iso-application "Neuro OS by ${vendor}" \\`,
    `  --iso-publisher "${vendor}" \\`,
    `  --iso-volume "${volId}" \\`,
    `  --bootloader grub-efi \\`,
    `  --binary-images iso-hybrid`,
    ``,
    `echo "=== [2/4] Writing kernel, firmware, and app package list ==="`,
    `cat << 'EOF' > config/package-lists/neuro.list.chroot`,
    `linux-image-amd64 pipewire wireplumber zram-tools flatpak fuse3 bsdtar 7zip`,
    ...(config.includeFirmwarePack
      ? [`intel-microcode amd64-microcode firmware-linux-free firmware-iwlwifi firmware-realtek firmware-atheros firmware-amd-graphics`]
      : []),
    ...(config.includeCodecsAndPrint
      ? [`cups avahi-daemon ipp-usb ffmpeg gstreamer1.0-plugins-good fonts-liberation`]
      : []),
    ...(layers.includes('layer-windows') ? [`wine dxvk gamemode`] : []),
    `EOF`,
    ``,
    `echo "=== [3/4] Registering ${flatpaks.length} Flatpak apps & ${webapps.length} Web Apps ==="`,
    `cat << 'EOF' > config/includes.chroot/etc/neuro-apps.txt`,
    ...flatpaks,
    `EOF`,
    ``,
    `echo "=== [4/4] Building hybrid UEFI/BIOS bootable ISO ==="`,
    `lb build`,
    `mv live-image-amd64.hybrid.iso "../\${ISO_NAME}.iso"`,
    `sha256sum "../\${ISO_NAME}.iso" > "../\${ISO_NAME}.sha256"`,
    `echo "Done: ../\${ISO_NAME}.iso (ready for Rufus 4.16, Ventoy, or BalenaEtcher)"`,
  ].join('\n');

  const manifestObj = {
    name: 'Neuro OS',
    vendor,
    displayName: `Neuro OS by ${vendor}`,
    edition: usbOnly ? 'USB-Only Live' : 'Live + Installable',
    usbOnlyLock: usbOnly,
    version,
    isoName: `${isoName}.iso`,
    volumeLabel: volId,
    base: 'Debian 13 (Trixie)',
    architecture: 'amd64',
    hostname,
    liveUser: 'neuro',
    shellMode: config.shellMode,
    bootloader: config.bootloader,
    brandingPolicy: {
      upstreamVisibleBrandingRemoved: true,
      mitAttributionFile: '/usr/share/doc/neuro-os/UPSTREAM-LICENSE.txt',
      upstreamOtaDisabled: true,
    },
    kernel: {
      id: kernel.id,
      name: kernel.name,
      version: kernel.version,
      cmdline: kernel.cmdline,
      features: kernel.features,
    },
    memory: {
      zramPercent: config.zramPercent,
      compression: 'zstd',
      safetySwapfile: config.includeSwapfile,
      minRamMb: kernel.minRamMb,
    },
    firmwarePack: config.includeFirmwarePack,
    codecsAndPrinting: config.includeCodecsAndPrint,
    estimatedBootableIsoMb: estimate.estimatedIsoMb,
    selectedAppCount: selectedApps.length,
    apps: selectedApps.map((a) => ({ id: a.id, name: a.name, kind: a.kind, source: a.sourceLabel })),
    generatedAt: new Date().toISOString(),
  };

  const manifestJson = JSON.stringify(manifestObj, null, 2);

  const readmeTxt = [
    `NEURO OS ${version} BY ${vendor.toUpperCase()} — USB-ONLY LIVE ISO BUILD KIT`,
    `========================================================================`,
    `This kit produces a REAL, Rufus 4.16 & Ventoy bootable hybrid UEFI+BIOS ISO`,
    `named "${isoName}.iso" with ALL desktop features preserved and ALL visible`,
    `upstream branding replaced with "Neuro OS by ${vendor}".`,
    ``,
    `INCLUDED FILES:`,
    `  - REBRAND.SH    : Fast remaster script (~3 min) — builds the full bootable ISO`,
    `  - WORKFLOW.YML  : GitHub Actions cloud builder (no Linux PC needed!)`,
    `  - BUILD.SH      : From-scratch Debian 13 (Trixie) live-build script`,
    `  - KERNEL.CFG    : ${kernel.name} (${kernel.version}) parameters & zstd ZRAM tuning`,
    `  - GRUB.CFG      : Zero-upstream-brand UEFI/BIOS boot menu (${usbOnly ? 'USB-only persistent' : 'Live'})`,
    `  - PACKAGES.TXT  : ${selectedApps.length} selected apps, Web Apps & compatibility layers`,
    `  - MANIFEST.JSON : Structured release manifest`,
    ``,
    `OPTION A — CLOUD BUILD ON WINDOWS (NO LINUX REQUIRED):`,
    `  1. Create a GitHub repo and upload REBRAND.SH + WORKFLOW.YML (into .github/workflows/).`,
    `  2. Open Actions -> "Build Neuro OS USB-Only ISO" -> Run workflow.`,
    `  3. Download ${isoName}.iso from your repo's Releases tab.`,
    ``,
    `OPTION B — LOCAL BUILD ON WSL2 / UBUNTU / DEBIAN:`,
    `  1. sudo apt-get install -y curl xorriso squashfs-tools python3`,
    `  2. chmod +x REBRAND.SH && sudo ./REBRAND.SH`,
    `  3. Flash ${isoName}.iso to USB in Rufus 4.16 (ISO Image mode).`,
  ].join('\n');

  const files: IsoFileEntry[] = [
    { isoName: 'README.TXT', displayName: 'README.TXT', content: readmeTxt },
    { isoName: 'CARGO.TOM', displayName: 'neuro-rs/Cargo.toml', content: rustArtifacts.cargoToml },
    { isoName: 'MAIN.RS', displayName: 'neuro-rs/src/main.rs', content: rustArtifacts.builderRs },
    { isoName: 'NEURO.RS', displayName: 'neuro-rs/src/bin/neuro.rs', content: rustArtifacts.neuroCliRs },
    { isoName: 'WORKFLOW.YML', displayName: 'build-neuro-usb-iso.yml', content: rustArtifacts.workflowYml },
    { isoName: 'KERNEL.CFG', displayName: 'kernel.config', content: kernelCfg },
    { isoName: 'GRUB.CFG', displayName: 'grub.cfg', content: grubCfg },
    { isoName: 'PACKAGES.TXT', displayName: 'packages.txt', content: packagesTxt },
    { isoName: 'MANIFEST.JSO', displayName: 'manifest.json', content: manifestJson },
  ];

  return {
    files,
    cargoToml: rustArtifacts.cargoToml,
    builderRs: rustArtifacts.builderRs,
    neuroCliRs: rustArtifacts.neuroCliRs,
    rebrandScript,
    workflowYml: rustArtifacts.workflowYml,
    buildScript,
    grubCfg,
    kernelCfg,
    packagesTxt,
    manifestJson,
  };
}
