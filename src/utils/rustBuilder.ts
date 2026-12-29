import type { CatalogItem, IsoConfig, KernelProfile } from '../types/os';

export interface RustBuilderArtifacts {
  cargoToml: string;
  builderRs: string;
  neuroCliRs: string;
  workflowYml: string;
}

export function generateRustBuilderArtifacts(
  config: IsoConfig,
  kernel: KernelProfile,
  selectedApps: CatalogItem[],
  version: string,
  baseUrl: string,
  baseSha256: string,
  baseVersion: string
): RustBuilderArtifacts {
  const vendor = (config.vendor || 'HS AI Solutions').trim() || 'HS AI Solutions';
  const hostname =
    (config.hostname || 'neuro-os').trim().replace(/[^a-zA-Z0-9-]/g, '-') || 'neuro-os';
  const isoName =
    (config.isoName || 'neuro-os-hs-ai-usb-amd64').trim().replace(/[^a-zA-Z0-9._-]/g, '-') ||
    'neuro-os-hs-ai-usb-amd64';
  const usbOnly = config.usbOnly !== false;
  const volId = isoName.toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 32) || 'NEURO_OS_HS_AI';
  const liteFlag = config.shellMode === 'lite-mode' ? ' neuro.lite=1' : '';
  const flatpaks = selectedApps.filter((a) => a.kind === 'flatpak').map((a) => a.id);

  // Escape strings safely for Rust string literals
  const rs = (s: string) => JSON.stringify(s);

  const cargoToml = `[package]
name = "neuro-os-builder"
version = "${version}"
edition = "2021"
authors = [${rs(vendor)}]
description = "Zero-dependency Rust USB-Only Live ISO builder and native CLI for Neuro OS"

[[bin]]
name = "neuro-iso-builder"
path = "src/main.rs"

[[bin]]
name = "neuro"
path = "src/bin/neuro.rs"

[profile.release]
opt-level = 3
lto = true
codegen-units = 1
strip = true
`;

  const flatpakArrayLines = flatpaks.map((id) => `    ${rs(id)},`).join('\n');

  const builderRs = `//! Neuro OS by ${vendor} — Zero-Dependency Rust Bootable USB-Only ISO Builder
//!
//! Replaces all Bash and Python remastering scripts with pure Rust:
//! - Pure Rust streaming SHA-256 (FIPS 180-4) for base ISO verification & sha256sum.txt
//! - Pure Rust CRC-32 / Adler-32 / PNG writer for clean splash.png artwork
//! - Pure Rust brand stripper for .desktop, Plymouth, SDDM, GRUB, ISOLINUX, and ELF binaries
//! - USB-Only Live Lock (hides internal disk installers, enables persistent/RAM boot)
//! - Embeds the compiled native Rust \`neuro\` CLI at /usr/local/bin/neuro
//! - Packs a Rufus 4.16 & Ventoy hybrid UEFI + Legacy BIOS ISO via xorriso

use std::collections::BTreeSet;
use std::env;
use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, ExitCode};

const VENDOR: &str = ${rs(vendor)};
const OS_NAME: &str = "Neuro OS";
const OS_VERSION: &str = ${rs(version)};
const HOSTNAME: &str = ${rs(hostname)};
const LIVE_USER: &str = "neuro";
const ISO_NAME: &str = ${rs(isoName)};
const VOL_ID: &str = ${rs(volId)};
const USB_ONLY: bool = ${usbOnly ? 'true' : 'false'};
const SHELL_MODE: &str = ${rs(config.shellMode)};
const KERNEL_CMDLINE: &str = ${rs(`${kernel.cmdline}${liteFlag}`)};
const BASE_URL: &str = ${rs(baseUrl)};
const BASE_SHA256: &str = ${rs(baseSha256)};
const BASE_VERSION: &str = ${rs(baseVersion)};

const SELECTED_FLATPAKS: &[&str] = &[
${flatpakArrayLines}
];

struct CliArgs {
    input_iso: Option<PathBuf>,
    work_dir: PathBuf,
    out_dir: PathBuf,
    neuro_cli: Option<PathBuf>,
}

fn parse_args() -> Result<CliArgs, String> {
    let mut input_iso = None;
    let mut work_dir = env::current_dir()
        .map_err(|e| format!("failed to read cwd: {e}"))?
        .join("neuro-usb-build");
    let mut out_dir = env::current_dir().map_err(|e| format!("failed to read cwd: {e}"))?;
    let mut neuro_cli = None;

    let mut it = env::args().skip(1);
    while let Some(arg) = it.next() {
        match arg.as_str() {
            "--input" => input_iso = Some(PathBuf::from(it.next().ok_or("missing --input path")?)),
            "--work-dir" => work_dir = PathBuf::from(it.next().ok_or("missing --work-dir path")?),
            "--out-dir" => out_dir = PathBuf::from(it.next().ok_or("missing --out-dir path")?),
            "--neuro-cli" => {
                neuro_cli = Some(PathBuf::from(it.next().ok_or("missing --neuro-cli path")?))
            }
            "--help" | "-h" => {
                println!(
                    "neuro-iso-builder (Neuro OS by {VENDOR})\\n\\
                     Flags: --input <base.iso> --work-dir <dir> --out-dir <dir> --neuro-cli <bin>"
                );
                std::process::exit(0);
            }
            other => return Err(format!("unknown argument: {other}")),
        }
    }

    Ok(CliArgs {
        input_iso,
        work_dir,
        out_dir,
        neuro_cli,
    })
}

fn run_cmd(program: &str, args: &[&str], cwd: Option<&Path>) -> Result<(), String> {
    let mut cmd = Command::new(program);
    cmd.args(args);
    if let Some(dir) = cwd {
        cmd.current_dir(dir);
    }
    let status = cmd
        .status()
        .map_err(|e| format!("failed to spawn {program}: {e}"))?;
    if !status.success() {
        return Err(format!("{program} exited with status {status}"));
    }
    Ok(())
}

fn is_root() -> bool {
    Command::new("id")
        .arg("-u")
        .output()
        .ok()
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .map(|s| s.trim() == "0")
        .unwrap_or(false)
}

fn check_tool(name: &str) -> Result<(), String> {
    let ok = Command::new("which")
        .arg(name)
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false);
    if ok {
        Ok(())
    } else {
        Err(format!(
            "missing required tool '{name}' (install curl xorriso squashfs-tools)"
        ))
    }
}

// ============================================================================
// Pure Rust SHA-256 (FIPS 180-4) — zero external dependencies
// ============================================================================

const SHA256_K: [u32; 64] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

struct Sha256 {
    state: [u32; 8],
    bit_len: u64,
    buf: [u8; 64],
    buf_len: usize,
}

impl Sha256 {
    fn new() -> Self {
        Self {
            state: [
                0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
                0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
            ],
            bit_len: 0,
            buf: [0u8; 64],
            buf_len: 0,
        }
    }

    fn compress(state: &mut [u32; 8], block: &[u8; 64]) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                block[i * 4],
                block[i * 4 + 1],
                block[i * 4 + 2],
                block[i * 4 + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }

        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut h] = *state;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = h
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(SHA256_K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);

            h = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }

        state[0] = state[0].wrapping_add(a);
        state[1] = state[1].wrapping_add(b);
        state[2] = state[2].wrapping_add(c);
        state[3] = state[3].wrapping_add(d);
        state[4] = state[4].wrapping_add(e);
        state[5] = state[5].wrapping_add(f);
        state[6] = state[6].wrapping_add(g);
        state[7] = state[7].wrapping_add(h);
    }

    fn update(&mut self, mut data: &[u8]) {
        self.bit_len = self.bit_len.wrapping_add((data.len() as u64) * 8);
        if self.buf_len > 0 {
            let take = (64 - self.buf_len).min(data.len());
            self.buf[self.buf_len..self.buf_len + take].copy_from_slice(&data[..take]);
            self.buf_len += take;
            data = &data[take..];
            if self.buf_len == 64 {
                let block = self.buf;
                Self::compress(&mut self.state, &block);
                self.buf_len = 0;
            }
        }
        while data.len() >= 64 {
            let mut block = [0u8; 64];
            block.copy_from_slice(&data[..64]);
            Self::compress(&mut self.state, &block);
            data = &data[64..];
        }
        if !data.is_empty() {
            self.buf[..data.len()].copy_from_slice(data);
            self.buf_len = data.len();
        }
    }

    fn finalize_hex(mut self) -> String {
        let bit_len = self.bit_len;
        self.buf[self.buf_len] = 0x80;
        self.buf_len += 1;
        if self.buf_len > 56 {
            self.buf[self.buf_len..].fill(0);
            let block = self.buf;
            Self::compress(&mut self.state, &block);
            self.buf_len = 0;
        }
        self.buf[self.buf_len..56].fill(0);
        self.buf[56..64].copy_from_slice(&bit_len.to_be_bytes());
        let block = self.buf;
        Self::compress(&mut self.state, &block);

        let mut out = String::with_capacity(64);
        for word in self.state {
            for b in word.to_be_bytes() {
                use std::fmt::Write;
                let _ = write!(&mut out, "{b:02x}");
            }
        }
        out
    }
}

fn sha256_file(path: &Path) -> Result<String, String> {
    let mut file = File::open(path).map_err(|e| format!("open {}: {e}", path.display()))?;
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; 64 * 1024];
    loop {
        let n = file.read(&mut buf).map_err(|e| format!("read {}: {e}", path.display()))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hasher.finalize_hex())
}

// ============================================================================
// Pure Rust PNG generator (CRC-32 + Adler-32 + stored zlib) — zero crates
// ============================================================================

fn crc32(data: &[u8]) -> u32 {
    let mut crc = 0xffff_ffffu32;
    for &b in data {
        crc ^= b as u32;
        for _ in 0..8 {
            crc = if crc & 1 != 0 {
                0xedb8_8320u32 ^ (crc >> 1)
            } else {
                crc >> 1
            };
        }
    }
    !crc
}

fn adler32(data: &[u8]) -> u32 {
    let mut a = 1u32;
    let mut b = 0u32;
    for &byte in data {
        a = (a + byte as u32) % 65521;
        b = (b + a) % 65521;
    }
    (b << 16) | a
}

fn png_chunk(tag: &[u8; 4], data: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(12 + data.len());
    out.extend_from_slice(&(data.len() as u32).to_be_bytes());
    out.extend_from_slice(tag);
    out.extend_from_slice(data);
    let mut crc_input = Vec::with_capacity(4 + data.len());
    crc_input.extend_from_slice(tag);
    crc_input.extend_from_slice(data);
    out.extend_from_slice(&crc32(&crc_input).to_be_bytes());
    out
}

fn build_solid_png(width: u32, height: u32, rgb: [u8; 3]) -> Vec<u8> {
    let row_len = 1 + (width as usize) * 3;
    let mut raw = Vec::with_capacity(row_len * (height as usize));
    for _ in 0..height {
        raw.push(0); // filter type: None
        for _ in 0..width {
            raw.extend_from_slice(&rgb);
        }
    }

    // Wrap raw bytes in a valid zlib stream using uncompressed DEFLATE blocks (max 65535 bytes each)
    let mut zlib = Vec::with_capacity(raw.len() + 64);
    zlib.extend_from_slice(&[0x78, 0x01]);
    let mut offset = 0usize;
    while offset < raw.len() {
        let end = (offset + 65535).min(raw.len());
        let len = (end - offset) as u16;
        let is_final = end == raw.len();
        zlib.push(if is_final { 0x01 } else { 0x00 });
        zlib.extend_from_slice(&len.to_le_bytes());
        zlib.extend_from_slice(&(!len).to_le_bytes());
        zlib.extend_from_slice(&raw[offset..end]);
        offset = end;
    }
    zlib.extend_from_slice(&adler32(&raw).to_be_bytes());

    let mut ihdr = Vec::with_capacity(13);
    ihdr.extend_from_slice(&width.to_be_bytes());
    ihdr.extend_from_slice(&height.to_be_bytes());
    ihdr.extend_from_slice(&[8, 2, 0, 0, 0]); // 8-bit RGB

    let mut png = Vec::new();
    png.extend_from_slice(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]);
    png.extend_from_slice(&png_chunk(b"IHDR", &ihdr));
    png.extend_from_slice(&png_chunk(b"IDAT", &zlib));
    png.extend_from_slice(&png_chunk(b"IEND", &[]));
    png
}

// ============================================================================
// Pure Rust branding rewriter (zero regex crate, word-boundary safe)
// ============================================================================

fn replace_word_exact(input: &str, needle: &str, replacement: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(idx) = rest.find(needle) {
        let before_ok = rest[..idx]
            .chars()
            .next_back()
            .map(|c| !c.is_alphanumeric() && c != '_')
            .unwrap_or(true);
        let after_idx = idx + needle.len();
        let after_ok = rest[after_idx..]
            .chars()
            .next()
            .map(|c| !c.is_alphanumeric() && c != '_')
            .unwrap_or(true);

        if before_ok && after_ok {
            out.push_str(&rest[..idx]);
            out.push_str(replacement);
        } else {
            out.push_str(&rest[..after_idx]);
        }
        rest = &rest[after_idx..];
    }
    out.push_str(rest);
    out
}

fn replace_brand(input: &str) -> String {
    let mut text = input.to_string();
    let pairs = [
        ("GleamOS 1.2.6", "Neuro OS (HS AI Solutions)"),
        ("GleamOS 1.2.5", "Neuro OS (HS AI Solutions)"),
        ("GleamOS 1.2.4", "Neuro OS (HS AI Solutions)"),
        ("GleamOS", OS_NAME),
        ("GLEAMOS", "NEURO_OS"),
        ("gleam-os", "neuro-os"),
        ("Gleam Store", "Neuro Store"),
        ("Gleam Bench", "Neuro Bench"),
        ("Gleam Updater", "Neuro Updater"),
        ("Gleam Wallpapers", "Neuro Wallpapers"),
        ("Gleam Wallpaper", "Neuro Wallpaper"),
        ("Gleam Web Apps", "Neuro Web Apps"),
        ("Gleam Web App", "Neuro Web App"),
        ("Gleam Welcome", "Neuro Welcome"),
        ("Gleam Settings", "Neuro Settings"),
        ("Gleam Glass", "Neuro Glass"),
        ("Gleam Boost", "Neuro Boost"),
        ("Gleam System", "Neuro System"),
        ("Gleam Doctor", "Neuro Doctor"),
        ("Gleam", "Neuro"),
    ];
    for (old, new) in pairs {
        text = replace_word_exact(&text, old, new);
    }
    text
}

fn rewrite_desktop_file(path: &Path) -> io::Result<()> {
    let Ok(raw) = fs::read_to_string(path) else {
        return Ok(());
    };
    let mut changed = false;
    let mut out = String::with_capacity(raw.len());
    for line in raw.split_inclusive('\\n') {
        let should_rewrite = ["Name", "GenericName", "Comment", "Keywords"]
            .iter()
            .any(|key| {
                line.starts_with(key)
                    && line[key.len()..].starts_with('=')
                    || (line.starts_with(key)
                        && line[key.len()..].starts_with('[')
                        && line.contains("]="))
            });
        if should_rewrite {
            if let Some(eq) = line.find('=') {
                let (k, v) = line.split_at(eq + 1);
                let nv = replace_brand(v);
                if nv != v {
                    changed = true;
                }
                out.push_str(k);
                out.push_str(&nv);
                continue;
            }
        }
        out.push_str(line);
    }
    if changed {
        fs::write(path, out)?;
    }
    Ok(())
}

fn walk_files(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(meta) = fs::symlink_metadata(&path) else {
            continue;
        };
        if meta.file_type().is_symlink() {
            continue;
        }
        if meta.is_dir() {
            walk_files(&path, out);
        } else if meta.is_file() {
            out.push(path);
        }
    }
}

fn replace_bytes_equal_len(haystack: &mut [u8], needle: &[u8], replacement: &[u8]) -> bool {
    assert_eq!(needle.len(), replacement.len());
    let mut changed = false;
    let mut i = 0usize;
    while i + needle.len() <= haystack.len() {
        if &haystack[i..i + needle.len()] == needle {
            haystack[i..i + needle.len()].copy_from_slice(replacement);
            changed = true;
            i += needle.len();
        } else {
            i += 1;
        }
    }
    changed
}

fn patch_elf_strings(compat_dir: &Path) {
    let Ok(entries) = fs::read_dir(compat_dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = path.file_name().and_then(|s| s.to_str()).unwrap_or("");
        if name.ends_with(".sh") || name.ends_with(".py") {
            continue;
        }
        let Ok(meta) = fs::symlink_metadata(&path) else {
            continue;
        };
        if !meta.is_file() || meta.file_type().is_symlink() {
            continue;
        }
        let Ok(mut data) = fs::read(&path) else {
            continue;
        };
        if data.len() < 4 || &data[..4] != b"\\x7fELF" {
            continue;
        }
        let mut changed = false;
        changed |= replace_bytes_equal_len(&mut data, b"GleamOS", b"NeuroOS");
        changed |= replace_bytes_equal_len(&mut data, b"gleamOS", b"neuroOS");
        changed |= replace_bytes_equal_len(&mut data, b"GLEAMOS", b"NEUROOS");
        if changed {
            let _ = fs::write(&path, &data);
        }
    }
}

fn write_text(path: &Path, content: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("mkdir {}: {e}", parent.display()))?;
    }
    fs::write(path, content).map_err(|e| format!("write {}: {e}", path.display()))
}

#[cfg(unix)]
fn set_mode(path: &Path, mode: u32) {
    use std::os::unix::fs::PermissionsExt;
    if let Ok(meta) = fs::metadata(path) {
        let mut perms = meta.permissions();
        perms.set_mode(mode);
        let _ = fs::set_permissions(path, perms);
    }
}

#[cfg(not(unix))]
fn set_mode(_path: &Path, _mode: u32) {}

#[cfg(unix)]
fn make_symlink(target: &str, link: &Path) {
    let _ = fs::remove_file(link);
    let _ = std::os::unix::fs::symlink(target, link);
}

#[cfg(not(unix))]
fn make_symlink(_target: &str, _link: &Path) {}

fn write_sha256sum_manifest(binary_dir: &Path) -> Result<(), String> {
    let mut files = Vec::new();
    walk_files(binary_dir, &mut files);
    files.sort();

    let mut lines = Vec::new();
    let skip: BTreeSet<&str> = ["sha256sum.txt", "isolinux/boot.cat", "isolinux/isolinux.bin"]
        .into_iter()
        .collect();

    for path in files {
        let rel = path
            .strip_prefix(binary_dir)
            .map_err(|e| e.to_string())?
            .to_string_lossy()
            .replace('\\\\', "/");
        if skip.contains(rel.as_str()) || rel.ends_with("/boot.cat") {
            continue;
        }
        let digest = sha256_file(&path)?;
        lines.push(format!("{digest}  ./{rel}"));
    }
    let out = format!("{}\\n", lines.join("\\n"));
    write_text(&binary_dir.join("sha256sum.txt"), &out)
}

fn generate_grub_cfg() -> String {
    let live_flags = if USB_ONLY {
        format!("persistence hostname={HOSTNAME} username={LIVE_USER}")
    } else {
        format!("hostname={HOSTNAME} username={LIVE_USER}")
    };
    let mode_label = if USB_ONLY { " (Persistent)" } else { "" };

    format!(
        "# {OS_NAME} {OS_VERSION} by {VENDOR} — GRUB2 UEFI/BIOS Boot Configuration\\n\\
source /boot/grub/config.cfg\\n\\n\\
menuentry \\"{OS_NAME} by {VENDOR} — Live USB{mode_label}\\" --hotkey=s {{\\n\\
    linux /live/vmlinuz boot=live components {live_flags} {KERNEL_CMDLINE} findiso=\${{iso_path}}\\n\\
    initrd /live/initrd.img\\n\\
}}\\n\\n\\
menuentry \\"{OS_NAME} by {VENDOR} — Live USB (RAM / Read-Only)\\" --hotkey=r {{\\n\\
    linux /live/vmlinuz boot=live components toram hostname={HOSTNAME} username={LIVE_USER} {KERNEL_CMDLINE} findiso=\${{iso_path}}\\n\\
    initrd /live/initrd.img\\n\\
}}\\n\\n\\
menuentry \\"{OS_NAME} by {VENDOR} — Safe Graphics (Legacy GPU / Lite Mode)\\" --hotkey=g {{\\n\\
    linux /live/vmlinuz boot=live components nomodeset intel_idle.max_cstate=1 nosplash neuro.lite=1 nouveau.atomic=0 hostname={HOSTNAME} username={LIVE_USER} findiso=\${{iso_path}}\\n\\
    initrd /live/initrd.img\\n\\
}}\\n\\n\\
menuentry \\"{OS_NAME} by {VENDOR} — Fail-Safe Mode\\" --hotkey=f {{\\n\\
    linux /live/vmlinuz boot=live components nomodeset noapic noapm nodma nomce nosplash hostname={HOSTNAME} username={LIVE_USER} findiso=\${{iso_path}}\\n\\
    initrd /live/initrd.img\\n\\
}}\\n\\n\\
submenu \\"Utilities...\\" --hotkey=u {{\\n\\
    if [ \\"\${{grub_platform}}\\" = \\"efi\\" ]; then\\n\\
        menuentry \\"UEFI Firmware Settings\\" --hotkey=f {{\\n\\
            fwsetup\\n\\
        }}\\n\\
    fi\\n\\
    menuentry \\"Verify USB Media Integrity\\" --hotkey=v {{\\n\\
        linux /live/vmlinuz boot=live components loglevel=3 hostname={HOSTNAME} username={LIVE_USER} findiso=\${{iso_path}} verify-checksums\\n\\
        initrd /live/initrd.img\\n\\
    }}\\n\\
}}\\n"
    )
}

fn generate_isolinux_live_cfg() -> String {
    let live_flags = if USB_ONLY {
        format!("persistence hostname={HOSTNAME} username={LIVE_USER}")
    } else {
        format!("hostname={HOSTNAME} username={LIVE_USER}")
    };
    let mode_label = if USB_ONLY { " - Persistent" } else { "" };

    format!(
        "label live-amd64\\n\\
\\tmenu label ^Start {OS_NAME} by {VENDOR} (Live USB{mode_label})\\n\\
\\tmenu default\\n\\
\\tlinux /live/vmlinuz\\n\\
\\tinitrd /live/initrd.img\\n\\
\\tappend boot=live components {live_flags} {KERNEL_CMDLINE}\\n\\n\\
label live-amd64-ram\\n\\
\\tmenu label {OS_NAME} by {VENDOR} — Live USB (^RAM / Read-Only)\\n\\
\\tlinux /live/vmlinuz\\n\\
\\tinitrd /live/initrd.img\\n\\
\\tappend boot=live components toram hostname={HOSTNAME} username={LIVE_USER} {KERNEL_CMDLINE}\\n\\n\\
label live-amd64-safe\\n\\
\\tmenu label {OS_NAME} by {VENDOR} — ^Safe Graphics (Legacy GPU / Lite Mode)\\n\\
\\tlinux /live/vmlinuz\\n\\
\\tinitrd /live/initrd.img\\n\\
\\tappend boot=live components nomodeset intel_idle.max_cstate=1 nosplash neuro.lite=1 nouveau.atomic=0 hostname={HOSTNAME} username={LIVE_USER}\\n\\n\\
label live-amd64-failsafe\\n\\
\\tmenu label {OS_NAME} by {VENDOR} — ^Fail-Safe Mode\\n\\
\\tlinux /live/vmlinuz\\n\\
\\tinitrd /live/initrd.img\\n\\
\\tappend boot=live components nomodeset noapic noapm nodma nomce nosplash hostname={HOSTNAME} username={LIVE_USER}\\n"
    )
}

fn build(args: CliArgs) -> Result<(), String> {
    if !is_root() {
        return Err("run with sudo so SquashFS preserves root/sudoers (0440) permissions".into());
    }
    for tool in ["curl", "xorriso", "unsquashfs", "mksquashfs"] {
        check_tool(tool)?;
    }

    fs::create_dir_all(&args.work_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&args.out_dir).map_err(|e| e.to_string())?;

    let src_iso = args.work_dir.join("base-runtime.iso");
    let binary_dir = args.work_dir.join("binary");
    let squash_dir = args.work_dir.join("squashfs-root");
    let isohdpfx = args.work_dir.join("isohdpfx.bin");
    let final_iso = args.out_dir.join(format!("{ISO_NAME}.iso"));

    println!("=== [1/7] Obtaining & verifying base Debian 13 runtime ({BASE_VERSION}) ===");
    if let Some(ref input) = args.input_iso {
        fs::copy(input, &src_iso).map_err(|e| format!("copy input ISO: {e}"))?;
    } else if !src_iso.exists() {
        let src_str = src_iso.to_string_lossy().to_string();
        run_cmd("curl", &["-fL", "--retry", "3", "--progress-bar", "-o", &src_str, BASE_URL], None)?;
    }
    let got_sha = sha256_file(&src_iso)?;
    if got_sha != BASE_SHA256 {
        return Err(format!("base ISO SHA-256 mismatch: expected {BASE_SHA256}, got {got_sha}"));
    }
    println!("  SHA-256 verified (pure Rust): {got_sha}");

    println!("=== [2/7] Extracting hybrid MBR & ISO filesystem tree ===");
    let _ = fs::remove_dir_all(&binary_dir);
    let _ = fs::remove_dir_all(&squash_dir);
    let _ = fs::remove_file(&isohdpfx);
    let mut mbr = [0u8; 432];
    File::open(&src_iso)
        .and_then(|mut f| f.read_exact(&mut mbr))
        .map_err(|e| format!("read MBR: {e}"))?;
    fs::write(&isohdpfx, mbr).map_err(|e| format!("write isohdpfx.bin: {e}"))?;

    fs::create_dir_all(&binary_dir).map_err(|e| e.to_string())?;
    let src_str = src_iso.to_string_lossy().to_string();
    let bin_str = binary_dir.to_string_lossy().to_string();
    run_cmd("xorriso", &["-osirrox", "on", "-indev", &src_str, "-extract", "/", &bin_str], None)?;
    run_cmd("chmod", &["-R", "u+w", &bin_str], None)?;
    let _ = fs::remove_file(&src_iso);

    println!("=== [3/7] Unpacking live filesystem.squashfs ===");
    let sq_file = binary_dir.join("live/filesystem.squashfs");
    let sq_file_str = sq_file.to_string_lossy().to_string();
    let sq_dir_str = squash_dir.to_string_lossy().to_string();
    run_cmd("unsquashfs", &["-no-progress", "-d", &sq_dir_str, &sq_file_str], None)?;

    println!("=== [4/7] Applying {OS_NAME} by {VENDOR} branding & native Rust CLI ===");
    let os_release = format!(
        "NAME=\\"{OS_NAME}\\"\\n\\
PRETTY_NAME=\\"{OS_NAME} by {VENDOR}\\"\\n\\
VERSION_ID=\\"{OS_VERSION}\\"\\n\\
VERSION=\\"{OS_VERSION} (USB-Only Live)\\"\\n\\
VERSION_CODENAME=trixie\\n\\
ID=neuro\\n\\
ID_LIKE=debian\\n\\
VENDOR=\\"{VENDOR}\\"\\n\\
ANSI_COLOR=\\"38;2;43;138;218\\"\\n"
    );
    let _ = fs::remove_file(squash_dir.join("etc/os-release"));
    let _ = fs::remove_file(squash_dir.join("usr/lib/os-release"));
    write_text(&squash_dir.join("usr/lib/os-release"), &os_release)?;
    make_symlink("../usr/lib/os-release", &squash_dir.join("etc/os-release"));
    let _ = fs::remove_file(squash_dir.join("etc/lsb-release"));
    write_text(
        &squash_dir.join("etc/lsb-release"),
        &format!(
            "DISTRIB_ID=NeuroOS\\nDISTRIB_RELEASE={OS_VERSION}\\nDISTRIB_CODENAME=trixie\\nDISTRIB_DESCRIPTION=\\"{OS_NAME} by {VENDOR}\\"\\n"
        ),
    )?;
    write_text(
        &squash_dir.join("etc/issue"),
        &format!("{OS_NAME} by {VENDOR} (USB-Only Live Edition) \\\\n \\\\l\\n\\n"),
    )?;
    write_text(
        &squash_dir.join("etc/issue.net"),
        &format!("{OS_NAME} by {VENDOR} (USB-Only Live Edition)\\n"),
    )?;
    write_text(&squash_dir.join("etc/hostname"), &format!("{HOSTNAME}\\n"))?;

    let hosts_path = squash_dir.join("etc/hosts");
    if let Ok(hosts) = fs::read_to_string(&hosts_path) {
        let updated = replace_word_exact(&replace_word_exact(&hosts, "gleam-os", HOSTNAME), "gleam", HOSTNAME);
        let _ = fs::write(&hosts_path, updated);
    }

    let release_json = format!(
        "{{\\n  \\"name\\": \\"{OS_NAME}\\",\\n  \\"vendor\\": \\"{VENDOR}\\",\\n  \\"version\\": \\"{OS_VERSION}\\",\\n  \\"edition\\": \\"USB-Only Live\\",\\n  \\"builder\\": \\"rust-native\\",\\n  \\"usbOnlyLock\\": {USB_ONLY},\\n  \\"shellMode\\": \\"{SHELL_MODE}\\",\\n  \\"hostname\\": \\"{HOSTNAME}\\"\\n}}\\n"
    );
    write_text(&squash_dir.join("etc/neuro-os/release.json"), &release_json)?;
    write_text(
        &squash_dir.join("etc/neuro-os/apps-manifest.txt"),
        &format!("{}\\n", SELECTED_FLATPAKS.join("\\n")),
    )?;
    write_text(
        &squash_dir.join("usr/share/doc/neuro-os/UPSTREAM-LICENSE.txt"),
        "Portions of the underlying Debian 13 desktop compatibility runtime are MIT-licensed:\\nCopyright (c) 2026 GleamOS Contributors. Rebranded and distributed as Neuro OS by HS AI Solutions.\\n",
    )?;

    // Rewrite visible labels in .desktop launchers
    for rel in ["usr/share/applications", "etc/skel/Desktop", "etc/xdg/autostart"] {
        let mut files = Vec::new();
        walk_files(&squash_dir.join(rel), &mut files);
        for file in files {
            if file.extension().and_then(|e| e.to_str()) == Some("desktop") {
                let _ = rewrite_desktop_file(&file);
            }
        }
    }

    // Rewrite text configs in Plymouth, SDDM, motd, and /usr/share/gleam
    let text_exts = ["conf", "cfg", "plymouth", "script", "qml", "css", "txt", "json", "ini", "xml", "html"];
    for rel in ["usr/share/plymouth", "usr/share/sddm", "etc/sddm.conf.d", "etc/motd", "usr/share/gleam"] {
        let mut files = Vec::new();
        let target = squash_dir.join(rel);
        if target.is_file() {
            files.push(target);
        } else {
            walk_files(&target, &mut files);
        }
        for file in files {
            let ext = file.extension().and_then(|e| e.to_str()).unwrap_or("");
            if !text_exts.contains(&ext) && file.file_name().and_then(|n| n.to_str()) != Some("motd") {
                continue;
            }
            if let Ok(content) = fs::read_to_string(&file) {
                if content.to_ascii_lowercase().contains("gleam") {
                    let updated = replace_brand(&content);
                    if updated != content {
                        let _ = fs::write(&file, updated);
                    }
                }
            }
        }
    }

    // Disable upstream OTA feed so upstream branding never returns
    let upd_conf = squash_dir.join("etc/gleam/update.conf");
    if upd_conf.exists() {
        write_text(
            &upd_conf,
            &format!("# Disabled upstream OTA to preserve {OS_NAME} by {VENDOR} branding\\nUPDATE_ENABLED=0\\nVENDOR=\\"{VENDOR}\\"\\n"),
        )?;
    }

    // Patch equal-length ELF strings safely in helper binaries
    patch_elf_strings(&squash_dir.join("usr/libexec/cutefish-compat"));

    // Install native Rust \`neuro\` CLI + user-facing desktop command symlinks
    let local_bin = squash_dir.join("usr/local/bin");
    fs::create_dir_all(&local_bin).map_err(|e| e.to_string())?;
    let cli_pairs = [
        ("neuro-store", "gleam-store"),
        ("neuro-bench", "gleam-bench"),
        ("neuro-wallpaper", "gleam-wallpaper"),
        ("neuro-webapps", "gleam-webapps"),
        ("neuro-boost", "gleam-boost"),
        ("neuro-lite", "gleam-lite"),
        ("neuro-clip", "gleam-clip"),
        ("neuro-glass", "gleam-glass"),
        ("neuro-gpu", "gleam-gpu"),
        ("neuro-update", "gleam-update"),
        ("neuro-welcome", "gleam-welcome"),
        ("neuro-shot", "gleam-shot"),
        ("neuro-doctor", "cf-doctor"),
    ];
    for (dst, src) in cli_pairs {
        if squash_dir.join("usr/bin").join(src).exists() {
            make_symlink(&format!("/usr/bin/{src}"), &local_bin.join(dst));
        }
    }
    if let Some(ref cli_bin) = args.neuro_cli {
        let dest = local_bin.join("neuro");
        fs::copy(cli_bin, &dest).map_err(|e| format!("copy native Rust neuro CLI: {e}"))?;
        set_mode(&dest, 0o755);
        println!("  Embedded native Rust CLI: /usr/local/bin/neuro");
    } else if squash_dir.join("usr/bin/gleam").exists() {
        make_symlink("/usr/bin/gleam", &local_bin.join("neuro"));
    }

    // USB-Only Live Lock: hide internal disk installers
    if USB_ONLY {
        println!("  Enabling USB-Only Live Lock (removing disk installer launchers)");
        for rel in ["etc/skel/Desktop", "usr/share/applications"] {
            let mut files = Vec::new();
            walk_files(&squash_dir.join(rel), &mut files);
            for file in files {
                let lower = file
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("")
                    .to_ascii_lowercase();
                if lower.ends_with(".desktop")
                    && (lower.contains("calamares") || lower.contains("install-gleam") || lower.contains("install-neuro"))
                {
                    let _ = fs::remove_file(&file);
                }
            }
        }
        let prof = squash_dir.join("etc/profile.d/99-neuro-usb-only.sh");
        write_text(
            &prof,
            &format!("export NEURO_OS_VENDOR=\\"{VENDOR}\\"\\nexport NEURO_OS_USB_ONLY=1\\n"),
        )?;
        set_mode(&prof, 0o644);
    }

    // Preserve strict sudoers permissions
    let sudoers_dir = squash_dir.join("etc/sudoers.d");
    if sudoers_dir.is_dir() {
        set_mode(&sudoers_dir, 0o750);
        if let Ok(entries) = fs::read_dir(&sudoers_dir) {
            for entry in entries.flatten() {
                set_mode(&entry.path(), 0o440);
            }
        }
    }

    println!("=== [5/7] Writing GRUB2 UEFI, ISOLINUX BIOS, .disk & Rust PNG splash ===");
    write_text(
        &binary_dir.join(".disk/info"),
        &format!("{OS_NAME} {OS_VERSION} by {VENDOR} (USB-Only Live) amd64\\n"),
    )?;
    let _ = fs::remove_file(binary_dir.join(".disk/mkisofs"));

    write_text(&binary_dir.join("boot/grub/grub.cfg"), &generate_grub_cfg())?;
    let mut grub_files = Vec::new();
    walk_files(&binary_dir.join("boot/grub"), &mut grub_files);
    for file in grub_files {
        let ext = file.extension().and_then(|e| e.to_str()).unwrap_or("");
        if ext == "cfg" || ext == "txt" {
            if let Ok(content) = fs::read_to_string(&file) {
                let mut updated = replace_brand(&content);
                if file.file_name().and_then(|n| n.to_str()) == Some("config.cfg") {
                    updated = updated
                        .replace("set timeout_style=hidden", "set timeout_style=menu")
                        .replace("set timeout=1", "set timeout=4");
                }
                if updated != content {
                    let _ = fs::write(&file, updated);
                }
            }
        }
    }

    let splash_png = build_solid_png(640, 480, [13, 19, 33]);
    for rel in ["boot/grub/splash.png", "isolinux/splash.png"] {
        let p = binary_dir.join(rel);
        if p.exists() {
            fs::write(&p, &splash_png).map_err(|e| format!("write {rel}: {e}"))?;
        }
    }

    write_text(
        &binary_dir.join("isolinux/isolinux.cfg"),
        "include menu.cfg\\ndefault vesamenu.c32\\nprompt 0\\ntimeout 40\\n",
    )?;
    let menu_path = binary_dir.join("isolinux/menu.cfg");
    if let Ok(menu) = fs::read_to_string(&menu_path) {
        let updated: String = menu
            .lines()
            .map(|l| {
                if l.trim_start().starts_with("menu title ") {
                    format!("menu title {OS_NAME} by {VENDOR}")
                } else {
                    replace_brand(l)
                }
            })
            .collect::<Vec<_>>()
            .join("\\n");
        let _ = fs::write(&menu_path, format!("{updated}\\n"));
    }
    write_text(&binary_dir.join("isolinux/live.cfg"), &generate_isolinux_live_cfg())?;

    println!("=== [6/7] Rebuilding zstd filesystem.squashfs & pure Rust sha256sum.txt ===");
    let _ = fs::remove_file(&sq_file);
    let procs = std::thread::available_parallelism()
        .map(|n| n.get().to_string())
        .unwrap_or_else(|_| "2".into());
    run_cmd(
        "mksquashfs",
        &[
            &sq_dir_str,
            &sq_file_str,
            "-comp",
            "zstd",
            "-Xcompression-level",
            "16",
            "-b",
            "1M",
            "-noappend",
            "-processors",
            &procs,
        ],
        None,
    )?;
    let _ = fs::remove_dir_all(&squash_dir);
    write_sha256sum_manifest(&binary_dir)?;

    println!("=== [7/7] Packing Rufus/Ventoy hybrid UEFI+BIOS ISO ===");
    let _ = fs::remove_file(&final_iso);
    let iso_out_str = final_iso.to_string_lossy().to_string();
    let mbr_str = isohdpfx.to_string_lossy().to_string();
    let pretty = format!("{OS_NAME} by {VENDOR}");
    run_cmd(
        "xorriso",
        &[
            "-as", "mkisofs",
            "-r", "-J", "-joliet-long", "-l",
            "-iso-level", "3",
            "-V", VOL_ID,
            "-A", &pretty,
            "-p", VENDOR,
            "-publisher", VENDOR,
            "-isohybrid-mbr", &mbr_str,
            "-partition_cyl_align", "off",
            "-partition_offset", "16",
            "-c", "isolinux/boot.cat",
            "-b", "isolinux/isolinux.bin",
            "-no-emul-boot", "-boot-load-size", "4", "-boot-info-table",
            "-eltorito-alt-boot",
            "-e", "boot/grub/efi.img",
            "-no-emul-boot", "-isohybrid-gpt-basdat", "-isohybrid-apm-hfsplus",
            "-o", &iso_out_str,
            &bin_str,
        ],
        None,
    )?;
    let _ = fs::remove_dir_all(&binary_dir);
    let _ = fs::remove_file(&isohdpfx);

    set_mode(&final_iso, 0o644);
    let final_sha = sha256_file(&final_iso)?;
    let sha_path = args.out_dir.join(format!("{ISO_NAME}.iso.sha256"));
    write_text(&sha_path, &format!("{final_sha}  {ISO_NAME}.iso\\n"))?;
    set_mode(&sha_path, 0o644);
    println!("SUCCESS: Built {}", final_iso.display());
    println!("SHA-256: {final_sha}");
    Ok(())
}

fn main() -> ExitCode {
    match parse_args().and_then(build) {
        Ok(()) => ExitCode::SUCCESS,
        Err(err) => {
            let _ = writeln!(io::stderr(), "ERROR: {err}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha256_matches_nist_abc_vector() {
        let mut h = Sha256::new();
        h.update(b"abc");
        assert_eq!(
            h.finalize_hex(),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn crc32_matches_standard_vector() {
        assert_eq!(crc32(b"123456789"), 0xcbf4_3926);
    }

    #[test]
    fn brand_rewriter_removes_visible_gleam_without_breaking_substrings() {
        assert_eq!(replace_brand("Start GleamOS 1.2.6"), "Start Neuro OS (HS AI Solutions)");
        assert_eq!(replace_brand("Gleam Store"), "Neuro Store");
        assert_eq!(replace_brand("mygleamapp"), "mygleamapp");
        assert_eq!(replace_brand("gleam-os"), "neuro-os");
    }

    #[test]
    fn generated_png_has_valid_signature() {
        let png = build_solid_png(8, 8, [13, 19, 33]);
        assert_eq!(&png[..8], &[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]);
        assert!(png.windows(4).any(|w| w == b"IHDR"));
        assert!(png.windows(4).any(|w| w == b"IEND"));
    }

    #[test]
    fn grub_config_sources_graphics_and_has_no_upstream_branding() {
        let grub = generate_grub_cfg();
        assert!(grub.contains("source /boot/grub/config.cfg"));
        assert!(!grub.to_ascii_lowercase().contains("gleam"));
    }
}
`;

  const neuroCliRs = `//! Native Rust CLI installed at /usr/local/bin/neuro inside Neuro OS by ${vendor}

use std::env;
use std::fs;
use std::process::{Command, ExitCode};

fn read_or(path: &str, fallback: &str) -> String {
    fs::read_to_string(path)
        .map(|s| s.trim().to_string())
        .unwrap_or_else(|_| fallback.to_string())
}

fn mem_summary() -> String {
    let mem = fs::read_to_string("/proc/meminfo").unwrap_or_default();
    let mut total_kb = 0u64;
    let mut avail_kb = 0u64;
    for line in mem.lines() {
        if let Some(rest) = line.strip_prefix("MemTotal:") {
            total_kb = rest.split_whitespace().next().and_then(|v| v.parse().ok()).unwrap_or(0);
        } else if let Some(rest) = line.strip_prefix("MemAvailable:") {
            avail_kb = rest.split_whitespace().next().and_then(|v| v.parse().ok()).unwrap_or(0);
        }
    }
    let used_mb = total_kb.saturating_sub(avail_kb) / 1024;
    let total_mb = total_kb / 1024;
    format!("{used_mb} MiB used / {total_mb} MiB total")
}

fn print_status() {
    let os_rel = read_or("/etc/os-release", "");
    let pretty = os_rel
        .lines()
        .find_map(|l| l.strip_prefix("PRETTY_NAME="))
        .map(|s| s.trim_matches('"'))
        .unwrap_or("Neuro OS by ${vendor}");
    let usb_only = env::var("NEURO_OS_USB_ONLY").unwrap_or_else(|_| "1".into()) == "1";
    println!("{pretty}");
    println!("Engine     : Rust native CLI");
    println!("USB-Only   : {}", if usb_only { "Locked (installers hidden)" } else { "Standard Live" });
    println!("Memory     : {}", mem_summary());
    println!("Hostname   : {}", read_or("/etc/hostname", ${rs(hostname)}));
}

fn print_kernel() {
    println!("Kernel     : {}", read_or("/proc/version", "unknown"));
    println!("Cmdline    : {}", read_or("/proc/cmdline", "unknown"));
}

fn print_apps() {
    let list = read_or("/etc/neuro-os/apps-manifest.txt", "");
    let count = list.lines().filter(|l| !l.trim().is_empty()).count();
    println!("Neuro OS app manifest ({count} packages):");
    for line in list.lines().filter(|l| !l.trim().is_empty()) {
        println!("  - {line}");
    }
}

fn run_doctor() {
    let zram = std::path::Path::new("/dev/zram0").exists();
    let usb_only = std::path::Path::new("/etc/profile.d/99-neuro-usb-only.sh").exists();
    let pipewire = Command::new("pgrep")
        .arg("-x")
        .arg("pipewire")
        .stdout(std::process::Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false);
    println!("Neuro OS Rust System Doctor");
    println!("  [{}] zstd ZRAM pool (/dev/zram0)", if zram { "ok" } else { "warn" });
    println!("  [{}] PipeWire audio graph", if pipewire { "ok" } else { "info" });
    println!("  [{}] USB-Only Live Lock", if usb_only { "ok" } else { "off" });
    println!("  [ok] Memory: {}", mem_summary());
}

fn install_apps() -> Result<(), String> {
    let list = fs::read_to_string("/etc/neuro-os/apps-manifest.txt")
        .map_err(|e| format!("cannot read /etc/neuro-os/apps-manifest.txt: {e}"))?;
    let _ = Command::new("flatpak")
        .args(["remote-add", "--if-not-exists", "flathub", "https://dl.flathub.org/repo/flathub.flatpakrepo"])
        .status();
    for app_id in list.lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#')) {
        println!("Installing {app_id}...");
        let _ = Command::new("flatpak")
            .args(["install", "-y", "--noninteractive", "flathub", app_id])
            .status();
    }
    Ok(())
}

fn main() -> ExitCode {
    let cmd = env::args().nth(1).unwrap_or_else(|| "status".into());
    match cmd.as_str() {
        "status" | "info" => print_status(),
        "kernel" => print_kernel(),
        "apps" => print_apps(),
        "doctor" => run_doctor(),
        "install-apps" => {
            if let Err(e) = install_apps() {
                eprintln!("ERROR: {e}");
                return ExitCode::FAILURE;
            }
        }
        "version" | "--version" | "-V" => {
            println!("neuro ${version} (${vendor}, Rust native)");
        }
        _ => {
            println!(
                "Neuro OS by ${vendor} — Rust CLI\\n\\
                 Usage: neuro <status|kernel|apps|doctor|install-apps|version>"
            );
        }
    }
    ExitCode::SUCCESS
}
`;

  const workflowYml = `name: Build Neuro OS USB-Only ISO (Rust — ${vendor})

on:
  workflow_dispatch:
    inputs:
      release_tag:
        description: 'Release tag to publish ISO under'
        required: false
        default: 'v${version}-usb-rust'

permissions:
  contents: write

jobs:
  build-usb-iso-rust:
    runs-on: ubuntu-24.04
    timeout-minutes: 45
    steps:
      - name: Checkout repository
        uses: actions/checkout@v7

      - name: Free runner disk space for ISO remastering
        run: |
          df -h
          sudo rm -rf /usr/share/dotnet /usr/local/lib/android /opt/ghc /opt/hostedtoolcache/CodeQL || true
          df -h

      - name: Install Rust toolchain
        uses: dtolnay/rust-toolchain@stable

      - name: Install ISO packing tools
        run: |
          sudo apt-get update
          sudo apt-get install -y curl xorriso squashfs-tools

      - name: Run Rust unit tests
        run: cargo test --manifest-path neuro-rs/Cargo.toml

      - name: Compile neuro-iso-builder & native neuro CLI (release)
        run: cargo build --release --manifest-path neuro-rs/Cargo.toml

      - name: Build Neuro OS by ${vendor} USB-Only ISO (pure Rust builder)
        run: |
          mkdir -p "$GITHUB_WORKSPACE/out"
          sudo ./neuro-rs/target/release/neuro-iso-builder \\
            --work-dir "$RUNNER_TEMP/neuro-build" \\
            --out-dir "$GITHUB_WORKSPACE/out" \\
            --neuro-cli "$GITHUB_WORKSPACE/neuro-rs/target/release/neuro"
          sudo chmod 0644 "$GITHUB_WORKSPACE/out/"*
          ls -lh out/

      - name: Verify ISO is hybrid-bootable and under 2 GiB release limit
        run: |
          ISO="out/${isoName}.iso"
          test -f "$ISO"
          BYTES=$(stat -c%s "$ISO")
          echo "ISO size: $BYTES bytes (GitHub Release asset limit: 2147483648 bytes)"
          if [ "$BYTES" -ge 2147483648 ]; then
            echo "ERROR: ISO exceeds GitHub's 2 GiB Release asset limit." >&2
            exit 1
          fi
          xorriso -indev "$ISO" -report_el_torito plain
          xorriso -indev "$ISO" -report_system_area plain

      - name: Publish GitHub Release with bootable ISO
        uses: softprops/action-gh-release@v3
        with:
          tag_name: \${{ github.event.inputs.release_tag || 'v${version}-usb-rust' }}
          name: Neuro OS by ${vendor} (USB-Only Live ISO · Rust Builder)
          body: |
            Bootable UEFI + Legacy BIOS hybrid Live USB ISO built entirely with the zero-dependency Rust \`neuro-iso-builder\` crate.
            Zero upstream branding, native Rust \`neuro\` CLI installed at \`/usr/local/bin/neuro\`, USB-only live mode${usbOnly ? ' with disk installers locked' : ''}, and Rufus 4.16 / Ventoy ready.
          files: |
            out/${isoName}.iso
            out/${isoName}.iso.sha256
`;

  return { cargoToml, builderRs, neuroCliRs, workflowYml };
}
