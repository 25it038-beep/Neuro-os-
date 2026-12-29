#!/usr/bin/env bash
# =====================================================================
# Neuro OS by HS AI Solutions — Complete Bootable USB-Only ISO Remaster Script
# =====================================================================
# Takes the verified Debian 13 + Liquid Glass live runtime (1.2.6),
# removes ALL visible upstream branding, locks USB-only live mode (optional),
# injects Neuro OS by HS AI Solutions identity, CLI aliases, boot menus, and
# selected app manifest, then repacks a hybrid BIOS+UEFI ISO ready for
# Rufus 4.16, Ventoy, and BalenaEtcher.
#
# Usage (Ubuntu / Debian / WSL2 / GitHub Actions):
#   sudo apt-get update && sudo apt-get install -y curl xorriso squashfs-tools python3
#   chmod +x rebrand-neuro-usb.sh
#   sudo ./rebrand-neuro-usb.sh
#
# Optional: pass a pre-downloaded base ISO with --input /path/to/base.iso
set -Eeuo pipefail
trap 'echo "ERROR: rebrand-neuro-usb.sh failed at line $LINENO: $BASH_COMMAND" >&2' ERR

VENDOR="HS AI Solutions"
OS_NAME="Neuro OS"
PRETTY_NAME="Neuro OS by HS AI Solutions"
OS_VERSION="1.2.4"
HOSTNAME="neuro-os"
LIVE_USER="neuro"
ISO_NAME="neuro-os-hs-ai-usb-amd64"
VOL_ID="NEURO_OS_HS_AI_USB_AMD64"
USB_ONLY="1"
SHELL_MODE="liquid-glass"
KERNEL_CMDLINE="quiet splash loglevel=3 preempt=full zswap.enabled=0 net.core.default_qdisc=fq"

BASE_URL="https://github.com/Spidermonkey1234/gleam-os/releases/download/v1.2.6/gleam-os-1.2.6-amd64.iso"
BASE_SHA256="c460309828baad6f2616adbce9c4546b9a17958c13bff39f215933ebb8a4583f"

INPUT_ISO=""
WORK_DIR="${WORK_DIR:-$PWD/neuro-usb-build}"
OUT_DIR="${OUT_DIR:-$PWD}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --input) INPUT_ISO="$2"; shift 2 ;;
    --work-dir) WORK_DIR="$2"; shift 2 ;;
    --out-dir) OUT_DIR="$2"; shift 2 ;;
    *) echo "Unknown flag: $1" >&2; exit 1 ;;
  esac
done

if [[ "$(id -u)" -ne 0 ]]; then
  echo "ERROR: Run with sudo so SquashFS preserves root/sudoers (0440) permissions." >&2
  exit 1
fi

for tool in curl xorriso unsquashfs mksquashfs sha256sum dd python3; do
  command -v "$tool" >/dev/null 2>&1 || { echo "Missing tool: $tool (install curl xorriso squashfs-tools python3)" >&2; exit 1; }
done

mkdir -p "$WORK_DIR" "$OUT_DIR"
SRC_ISO="$WORK_DIR/base-runtime.iso"
BINARY_DIR="$WORK_DIR/binary"
SQUASH_DIR="$WORK_DIR/squashfs-root"
ISOHDPFX="$WORK_DIR/isohdpfx.bin"
FINAL_ISO="$OUT_DIR/${ISO_NAME}.iso"

echo "=== [1/7] Obtaining & verifying base Debian 13 hybrid runtime ==="
if [[ -n "$INPUT_ISO" ]]; then
  cp -f "$INPUT_ISO" "$SRC_ISO"
elif [[ ! -f "$SRC_ISO" ]]; then
  curl -fL --retry 3 --progress-bar -o "$SRC_ISO" "$BASE_URL"
fi
echo "$BASE_SHA256  $SRC_ISO" | sha256sum -c -

echo "=== [2/7] Extracting hybrid MBR & ISO filesystem tree ==="
rm -rf "$BINARY_DIR" "$SQUASH_DIR" "$ISOHDPFX"
dd if="$SRC_ISO" bs=1 count=432 of="$ISOHDPFX" status=none
mkdir -p "$BINARY_DIR"
xorriso -osirrox on -indev "$SRC_ISO" -extract / "$BINARY_DIR" >/dev/null
chmod -R u+w "$BINARY_DIR"
rm -f "$SRC_ISO"

echo "=== [3/7] Unpacking live filesystem.squashfs ==="
unsquashfs -no-progress -d "$SQUASH_DIR" "$BINARY_DIR/live/filesystem.squashfs"

echo "=== [4/7] Removing upstream branding & applying Neuro OS by $VENDOR ==="
mkdir -p "$SQUASH_DIR/usr/lib" "$SQUASH_DIR/etc"
rm -f "$SQUASH_DIR/etc/os-release" "$SQUASH_DIR/usr/lib/os-release"
cat > "$SQUASH_DIR/usr/lib/os-release" <<EOF
NAME="$OS_NAME"
PRETTY_NAME="$PRETTY_NAME"
VERSION_ID="$OS_VERSION"
VERSION="$OS_VERSION (USB-Only Live)"
VERSION_CODENAME=trixie
ID=neuro
ID_LIKE=debian
VENDOR="$VENDOR"
ANSI_COLOR="38;2;43;138;218"
EOF
ln -sf ../usr/lib/os-release "$SQUASH_DIR/etc/os-release"

rm -f "$SQUASH_DIR/etc/lsb-release"
cat > "$SQUASH_DIR/etc/lsb-release" <<EOF
DISTRIB_ID=NeuroOS
DISTRIB_RELEASE=$OS_VERSION
DISTRIB_CODENAME=trixie
DISTRIB_DESCRIPTION="$PRETTY_NAME"
EOF

printf '%s (USB-Only Live Edition) \n \l\n\n' "$PRETTY_NAME" > "$SQUASH_DIR/etc/issue"
printf '%s (USB-Only Live Edition)\n' "$PRETTY_NAME" > "$SQUASH_DIR/etc/issue.net"
printf '%s\n' "$HOSTNAME" > "$SQUASH_DIR/etc/hostname"
if [[ -f "$SQUASH_DIR/etc/hosts" ]]; then
  sed -i -E "s/\bgleam(-os)?\b/$HOSTNAME/gi" "$SQUASH_DIR/etc/hosts"
fi

mkdir -p "$SQUASH_DIR/etc/neuro-os" "$SQUASH_DIR/usr/share/doc/neuro-os"
cat > "$SQUASH_DIR/etc/neuro-os/release.json" <<EOF
{
  "name": "$OS_NAME",
  "vendor": "$VENDOR",
  "version": "$OS_VERSION",
  "edition": "USB-Only Live",
  "usbOnlyLock": $([[ "$USB_ONLY" == "1" ]] && echo true || echo false),
  "shellMode": "$SHELL_MODE",
  "hostname": "$HOSTNAME"
}
EOF

# Preserve required MIT license attribution without showing upstream branding in the UI
cat > "$SQUASH_DIR/usr/share/doc/neuro-os/UPSTREAM-LICENSE.txt" <<'EOF'
Portions of the underlying Debian 13 desktop compatibility runtime are MIT-licensed:
Copyright (c) 2026 GleamOS Contributors. Rebranded and distributed as Neuro OS by HS AI Solutions.
EOF

# Rebrand visible text in desktop launchers, shell/Python scripts, and Plymouth/SDDM themes
# while preserving internal binary filenames so every feature keeps working cleanly.
python3 - "$SQUASH_DIR" "$OS_NAME" "$VENDOR" <<'PYEOF'
import os, re, sys

root, os_name, vendor = sys.argv[1], sys.argv[2], sys.argv[3]
pretty = f"{os_name} by {vendor}"

def replace_brand(text: str) -> str:
    text = re.sub(r'GleamOS\s+1\.\d+\.\d+', f'{os_name} ({vendor})', text)
    text = re.sub(r'\bGleamOS\b', os_name, text)
    text = re.sub(r'\bGLEAMOS\b', 'NEURO_OS', text)
    text = re.sub(r'\bgleam-os\b', 'neuro-os', text)
    text = re.sub(r'\bGleam\s+Store\b', 'Neuro Store', text)
    text = re.sub(r'\bGleam\s+Bench\b', 'Neuro Bench', text)
    text = re.sub(r'\bGleam\s+Updater\b', 'Neuro Updater', text)
    text = re.sub(r'\bGleam\s+Wallpapers?\b', 'Neuro Wallpapers', text)
    text = re.sub(r'\bGleam\s+Web\s+Apps?\b', 'Neuro Web Apps', text)
    text = re.sub(r'\bGleam\s+Welcome\b', 'Neuro Welcome', text)
    text = re.sub(r'\bGleam\s+Settings\b', 'Neuro Settings', text)
    text = re.sub(r'\bGleam\s+Glass\b', 'Neuro Glass', text)
    text = re.sub(r'\bGleam\s+Boost\b', 'Neuro Boost', text)
    text = re.sub(r'\bGleam\s+System\b', 'Neuro System', text)
    text = re.sub(r'\bGleam\s+Doctor\b', 'Neuro Doctor', text)
    text = re.sub(r'\bGleam\b', 'Neuro', text)
    return text

# 1. Update visible keys in all .desktop files (keep Exec=/Icon= intact)
desktop_dirs = [
    os.path.join(root, 'usr/share/applications'),
    os.path.join(root, 'etc/skel/Desktop'),
    os.path.join(root, 'etc/xdg/autostart'),
]
for base in desktop_dirs:
    if not os.path.isdir(base):
        continue
    for dirpath, _, filenames in os.walk(base):
        for fn in filenames:
            if not fn.endswith('.desktop'):
                continue
            fp = os.path.join(dirpath, fn)
            try:
                with open(fp, 'r', encoding='utf-8', errors='ignore') as f:
                    lines = f.readlines()
                changed = False
                out = []
                for line in lines:
                    if re.match(r'^(Name|GenericName|Comment|Keywords)(\[[^\]]+\])?=', line):
                        k, v = line.split('=', 1)
                        nv = replace_brand(v)
                        if nv != v:
                            changed = True
                        out.append(f'{k}={nv}')
                    else:
                        out.append(line)
                if changed:
                    with open(fp, 'w', encoding='utf-8') as f:
                        f.writelines(out)
            except OSError:
                pass

# 2. Update text-based boot/login/release configs (Plymouth, SDDM, motd, update.conf)
config_targets = [
    'usr/share/plymouth',
    'usr/share/sddm',
    'etc/sddm.conf.d',
    'etc/gleam/update.conf',
    'etc/motd',
    'usr/share/gleam',
]
text_exts = ('.conf', '.cfg', '.plymouth', '.script', '.qml', '.css', '.txt', '.json', '.ini', '.desktop', '.xml', '.html')
for rel in config_targets:
    target = os.path.join(root, rel)
    if os.path.isfile(target):
        files = [target]
    elif os.path.isdir(target):
        files = []
        for dp, _, fns in os.walk(target):
            for fn in fns:
                if fn.endswith(text_exts):
                    files.append(os.path.join(dp, fn))
    else:
        continue
    for fp in files:
        try:
            with open(fp, 'r', encoding='utf-8') as f:
                data = f.read()
            if 'gleam' not in data.lower():
                continue
            updated = replace_brand(data)
            if updated != data:
                with open(fp, 'w', encoding='utf-8') as f:
                    f.write(updated)
        except (OSError, UnicodeDecodeError):
            pass

# 3. Neutralize upstream OTA URL so it never pulls upstream branding back
upd_conf = os.path.join(root, 'etc/gleam/update.conf')
if os.path.isfile(upd_conf):
    with open(upd_conf, 'w', encoding='utf-8') as f:
        f.write(f'# Disabled upstream OTA to preserve {pretty} branding\nUPDATE_ENABLED=0\nVENDOR="{vendor}"\n')
PYEOF

# Create Neuro CLI symlinks pointing to real system binaries (keeps 100% feature compatibility)
mkdir -p "$SQUASH_DIR/usr/local/bin"
for pair in \
  "neuro:gleam" "neuro-store:gleam-store" "neuro-bench:gleam-bench" \
  "neuro-wallpaper:gleam-wallpaper" "neuro-webapps:gleam-webapps" \
  "neuro-boost:gleam-boost" "neuro-lite:gleam-lite" "neuro-clip:gleam-clip" \
  "neuro-glass:gleam-glass" "neuro-gpu:gleam-gpu" "neuro-update:gleam-update" \
  "neuro-welcome:gleam-welcome" "neuro-shot:gleam-shot" "neuro-doctor:cf-doctor"; do
  dst="${pair%%:*}"
  src="${pair##*:}"
  if [[ -e "$SQUASH_DIR/usr/bin/$src" ]]; then
    ln -sf "/usr/bin/$src" "$SQUASH_DIR/usr/local/bin/$dst"
  fi
done

# Patch visible branding strings in native GTK helper binaries where safe (equal-length UTF-8 swap)
python3 - "$SQUASH_DIR/usr/libexec/cutefish-compat" <<'PYEOF'
import os, sys
compat_dir = sys.argv[1]
if os.path.isdir(compat_dir):
    replacements = [
        (b'GleamOS', b'NeuroOS'),
        (b'gleamOS', b'neuroOS'),
        (b'GLEAMOS', b'NEUROOS'),
    ]
    for fn in os.listdir(compat_dir):
        fp = os.path.join(compat_dir, fn)
        if not os.path.isfile(fp) or os.path.islink(fp) or fn.endswith(('.sh', '.py')):
            continue
        with open(fp, 'rb') as f:
            data = f.read()
        if data[:4] != b'\x7fELF':
            continue
        updated = data
        for old, new in replacements:
            updated = updated.replace(old, new)
        if updated != data:
            with open(fp, 'wb') as f:
                f.write(updated)
PYEOF

# Store selected app manifest & optional one-command installer helper
cat > "$SQUASH_DIR/etc/neuro-os/apps-manifest.txt" <<'EOF'
org.vinegarhq.Sober
com.valvesoftware.Steam
com.usebottles.bottles
com.heroicgameslauncher.hgl
org.prismlauncher.PrismLauncher
net.lutris.Lutris
net.davidotek.pupgui2
org.libretro.RetroArch
com.discordapp.Discord
dev.vencord.Vesktop
com.spotify.Client
org.videolan.VLC
org.onlyoffice.desktopeditors
org.libreoffice.LibreOffice
com.brave.Browser
org.mozilla.firefox
org.telegram.desktop
md.obsidian.Obsidian
com.bitwarden.desktop
com.visualstudio.code
com.obsproject.Studio
org.blender.Blender
org.gimp.GIMP
org.kde.kdenlive
org.audacityteam.Audacity
org.inkscape.Inkscape
EOF
cat > "$SQUASH_DIR/usr/local/bin/neuro-install-selected-apps" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
if ! command -v flatpak >/dev/null 2>&1; then
  echo "flatpak is not installed." >&2; exit 1
fi
flatpak remote-add --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo
while IFS= read -r app_id; do
  [[ -z "$app_id" || "$app_id" == #* ]] && continue
  echo "Installing $app_id..."
  flatpak install -y --noninteractive flathub "$app_id" || echo "Skipped $app_id"
done < /etc/neuro-os/apps-manifest.txt
echo "All Neuro OS selected apps processed."
EOF
chmod 0755 "$SQUASH_DIR/usr/local/bin/neuro-install-selected-apps"

# USB-Only Lock: prevent accidental hard-disk installation
if [[ "$USB_ONLY" == "1" ]]; then
  echo "  -> Enabling USB-Only Live Lock (hiding disk installer launchers)"
  rm -f "$SQUASH_DIR/etc/skel/Desktop/"*install*.desktop "$SQUASH_DIR/etc/skel/Desktop/"*calamares*.desktop 2>/dev/null || true
  rm -f "$SQUASH_DIR/usr/share/applications/"*calamares*.desktop "$SQUASH_DIR/usr/share/applications/"*install-gleam*.desktop 2>/dev/null || true
  cat > "$SQUASH_DIR/etc/profile.d/99-neuro-usb-only.sh" <<'EOF'
export NEURO_OS_VENDOR="HS AI Solutions"
export NEURO_OS_USB_ONLY=1
EOF
  chmod 0644 "$SQUASH_DIR/etc/profile.d/99-neuro-usb-only.sh"
fi

# Configure live user/sudoers cleanly without CRLF
if [[ -d "$SQUASH_DIR/etc/sudoers.d" ]]; then
  chmod 0750 "$SQUASH_DIR/etc/sudoers.d"
  chmod 0440 "$SQUASH_DIR/etc/sudoers.d/"* 2>/dev/null || true
fi

echo "=== [5/7] Writing zero-Gleam GRUB2 UEFI, ISOLINUX BIOS, .disk & splash ==="
mkdir -p "$BINARY_DIR/.disk"
printf 'Neuro OS %s by %s (USB-Only Live) amd64 %s\n' "$OS_VERSION" "$VENDOR" "$(date -u +%Y%m%d-%H:%M)" > "$BINARY_DIR/.disk/info"
rm -f "$BINARY_DIR/.disk/mkisofs"
cat > "$BINARY_DIR/boot/grub/grub.cfg" <<'EOF'
# Neuro OS 1.2.4 by HS AI Solutions — GRUB2 UEFI/BIOS Boot Configuration
source /boot/grub/config.cfg

menuentry "Neuro OS by HS AI Solutions — Live USB (Persistent)" --hotkey=s {
    linux /live/vmlinuz boot=live components persistence hostname=neuro-os username=neuro quiet splash loglevel=3 preempt=full zswap.enabled=0 net.core.default_qdisc=fq findiso=${iso_path}
    initrd /live/initrd.img
}

menuentry "Neuro OS by HS AI Solutions — Live USB (RAM / Read-Only)" --hotkey=r {
    linux /live/vmlinuz boot=live components toram hostname=neuro-os username=neuro quiet splash loglevel=3 preempt=full zswap.enabled=0 net.core.default_qdisc=fq findiso=${iso_path}
    initrd /live/initrd.img
}

menuentry "Neuro OS by HS AI Solutions — Safe Graphics (Legacy GPU / Lite Mode)" --hotkey=g {
    linux /live/vmlinuz boot=live components nomodeset intel_idle.max_cstate=1 nosplash neuro.lite=1 nouveau.atomic=0 hostname=neuro-os username=neuro findiso=${iso_path}
    initrd /live/initrd.img
}

menuentry "Neuro OS by HS AI Solutions — Fail-Safe Mode" --hotkey=f {
    linux /live/vmlinuz boot=live components nomodeset noapic noapm nodma nomce nosplash hostname=neuro-os username=neuro findiso=${iso_path}
    initrd /live/initrd.img
}

submenu "Utilities..." --hotkey=u {
    if [ "${grub_platform}" = "efi" ]; then
        menuentry "UEFI Firmware Settings" --hotkey=f {
            fwsetup
        }
    fi
    menuentry "Verify USB Media Integrity" --hotkey=v {
        linux /live/vmlinuz boot=live components loglevel=3 hostname=neuro-os username=neuro findiso=${iso_path} verify-checksums
        initrd /live/initrd.img
    }
}
EOF
if [[ -f "$BINARY_DIR/boot/grub/config.cfg" ]]; then
  sed -i 's/^set timeout=.*/set timeout=4/' "$BINARY_DIR/boot/grub/config.cfg"
  sed -i 's/^set timeout_style=.*/set timeout_style=menu/' "$BINARY_DIR/boot/grub/config.cfg"
fi
# Sanitize any upstream text inside GRUB theme/live-theme/config files
find "$BINARY_DIR/boot/grub" -type f \( -name '*.cfg' -o -name '*.txt' \) -exec sed -i -E "s/GleamOS|Gleam/$OS_NAME/g" {} + 2>/dev/null || true
# Replace upstream splash.png artwork with a clean Neuro OS obsidian canvas (zero extra deps)
python3 - "$BINARY_DIR" <<'PYEOF'
import os, struct, sys, zlib
bdir = sys.argv[1]
def make_png(w, h, rgb):
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    ihdr = struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b'')
png = make_png(640, 480, (13, 19, 33))
for rel in ('boot/grub/splash.png', 'isolinux/splash.png'):
    fp = os.path.join(bdir, rel)
    if os.path.isfile(fp):
        with open(fp, 'wb') as f:
            f.write(png)
PYEOF
cat > "$BINARY_DIR/isolinux/isolinux.cfg" <<'EOF'
include menu.cfg
default vesamenu.c32
prompt 0
timeout 40
EOF
if [[ -f "$BINARY_DIR/isolinux/menu.cfg" ]]; then
  sed -i -E "s/GleamOS|Gleam/$OS_NAME/g; s/^menu title .*/menu title Neuro OS by $VENDOR/" "$BINARY_DIR/isolinux/menu.cfg" || true
fi
cat > "$BINARY_DIR/isolinux/live.cfg" <<EOF
label live-amd64
	menu label ^Start Neuro OS by HS AI Solutions (Live USB - Persistent)
	menu default
	linux /live/vmlinuz
	initrd /live/initrd.img
	append boot=live components persistence hostname=neuro-os username=neuro quiet splash loglevel=3 preempt=full zswap.enabled=0 net.core.default_qdisc=fq

label live-amd64-ram
	menu label Neuro OS by HS AI Solutions — Live USB (^RAM / Read-Only)
	linux /live/vmlinuz
	initrd /live/initrd.img
	append boot=live components toram hostname=neuro-os username=neuro quiet splash loglevel=3 preempt=full zswap.enabled=0 net.core.default_qdisc=fq

label live-amd64-safe
	menu label Neuro OS by HS AI Solutions — ^Safe Graphics (Legacy GPU / Lite Mode)
	linux /live/vmlinuz
	initrd /live/initrd.img
	append boot=live components nomodeset intel_idle.max_cstate=1 nosplash neuro.lite=1 nouveau.atomic=0 hostname=neuro-os username=neuro

label live-amd64-failsafe
	menu label Neuro OS by HS AI Solutions — ^Fail-Safe Mode
	linux /live/vmlinuz
	initrd /live/initrd.img
	append boot=live components nomodeset noapic noapm nodma nomce nosplash hostname=neuro-os username=neuro
EOF

echo "=== [6/7] Rebuilding zstd filesystem.squashfs ==="
rm -f "$BINARY_DIR/live/filesystem.squashfs"
mksquashfs "$SQUASH_DIR" "$BINARY_DIR/live/filesystem.squashfs" \
  -comp zstd -Xcompression-level 16 -b 1M \
  -noappend -processors "$(nproc)"
rm -rf "$SQUASH_DIR"
(cd "$BINARY_DIR" && find . -type f ! -name sha256sum.txt ! -name boot.cat ! -path './isolinux/isolinux.bin' -print0 | xargs -0 sha256sum > sha256sum.txt)

echo "=== [7/7] Packing Rufus/Ventoy-bootable hybrid UEFI+BIOS ISO ==="
rm -f "$FINAL_ISO" "$FINAL_ISO.sha256"
xorriso -as mkisofs \
  -r -J -joliet-long -l \
  -iso-level 3 \
  -V "$VOL_ID" \
  -A "$PRETTY_NAME" \
  -p "$VENDOR" \
  -publisher "$VENDOR" \
  -isohybrid-mbr "$ISOHDPFX" \
  -partition_cyl_align off \
  -partition_offset 16 \
  -c isolinux/boot.cat \
  -b isolinux/isolinux.bin \
  -no-emul-boot -boot-load-size 4 -boot-info-table \
  -eltorito-alt-boot \
  -e boot/grub/efi.img \
  -no-emul-boot -isohybrid-gpt-basdat -isohybrid-apm-hfsplus \
  -o "$FINAL_ISO" \
  "$BINARY_DIR"
rm -rf "$BINARY_DIR" "$ISOHDPFX"

chmod 0644 "$FINAL_ISO"
sha256sum "$FINAL_ISO" | tee "$FINAL_ISO.sha256"
chmod 0644 "$FINAL_ISO.sha256"
ls -lh "$FINAL_ISO"
echo "SUCCESS: Bootable USB-Only ISO built at $FINAL_ISO"
echo "Flash directly with Rufus 4.16 (ISO Image mode) or Ventoy."