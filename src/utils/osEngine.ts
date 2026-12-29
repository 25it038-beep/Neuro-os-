import type { HardwareTier, OsSettings, UpdaterState } from '../types/os';

export interface BenchmarkMetrics {
  osUsedMb: number;
  windowsBaselineMb: number;
  savedMb: number;
  savedPercent: number;
  totalRamMb: number;
  zramMb: number;
  bootSeconds: number;
  tierLabel: string;
  tierSummary: string;
  compatIdleMb: number;
}

export interface CompatLaunchInfo {
  engine: string;
  formatLabel: string;
  summary: string;
  idleRamNote: string;
  actionLabel: string;
}

export interface TerminalCommandResult {
  lines: string[];
  clear?: boolean;
  action?:
    | {
        type: 'open-app';
        appId:
          | 'neuro-ai'
          | 'neuro-code'
          | 'store'
          | 'wallpaper'
          | 'webapps'
          | 'bench'
          | 'updater'
          | 'clipboard'
          | 'settings'
          | 'files'
          | 'iso'
          | 'welcome';
      }
    | { type: 'ask-ai'; prompt: string }
    | { type: 'toggle-lite'; value: boolean }
    | { type: 'toggle-boost'; value: boolean }
    | { type: 'doctor-fix' };
}

/**
 * Safely evaluates basic arithmetic expressions for Spotlight without eval/Function.
 * Supports +, -, *, /, %, ^, parentheses, and decimals.
 */
export function evaluateSpotlightMath(raw: string): number | null {
  const input = raw.trim().replaceAll('×', '*').replaceAll('÷', '/').replace(/\s+/g, '');
  if (!input || input.length > 64) return null;
  if (!/^[0-9+\-*/().%^]+$/.test(input)) return null;
  // Must contain at least one operator so plain numbers don't echo redundantly.
  if (!/[+\-*/%^]/.test(input)) return null;

  let index = 0;

  const peek = () => input[index];
  const consume = () => input[index++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) return Number.NaN;
        left /= right;
      } else {
        if (right === 0) return Number.NaN;
        left %= right;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      const exponent = parsePower();
      base = Math.pow(base, exponent);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (peek() !== ')') return Number.NaN;
      consume();
      return val;
    }
    const start = index;
    let hasDot = false;
    while (index < input.length) {
      const ch = input[index];
      if (ch >= '0' && ch <= '9') {
        index++;
      } else if (ch === '.' && !hasDot) {
        hasDot = true;
        index++;
      } else {
        break;
      }
    }
    if (start === index) return Number.NaN;
    return Number(input.slice(start, index));
  };

  const result = parseExpression();
  if (index !== input.length || !Number.isFinite(result)) return null;
  return Math.round(result * 10000) / 10000;
}

export function getTierMeta(tier: HardwareTier): {
  label: string;
  totalRamMb: number;
  zramMultiplier: number;
  bootSeconds: number;
  summary: string;
} {
  switch (tier) {
    case 'ultra':
      return {
        label: 'ultra',
        totalRamMb: 16384,
        zramMultiplier: 0.75,
        bootSeconds: 6.4,
        summary: 'Modern GPU with 6+ GB RAM · Full Liquid Glass & live wallpapers',
      };
    case 'balanced':
      return {
        label: 'balanced',
        totalRamMb: 4096,
        zramMultiplier: 1.25,
        bootSeconds: 8.2,
        summary: 'Modern GPU with 2.5–6 GB RAM · Liquid Glass + 125% zstd ZRAM',
      };
    case 'legacy-gpu':
      return {
        label: 'legacy-gpu',
        totalRamMb: 4096,
        zramMultiplier: 1.0,
        bootSeconds: 10.6,
        summary: 'Pre-2013 GPU detected · Auto Lite Mode for smooth 60 FPS frames',
      };
    case 'feather':
      return {
        label: 'feather',
        totalRamMb: 1536,
        zramMultiplier: 1.5,
        bootSeconds: 13.8,
        summary: 'Antique PC (≤1.6 GB RAM) · Extra zstd ZRAM + safety swapfile',
      };
  }
}

export function computeBenchmarkMetrics(
  settings: OsSettings,
  openWindowCount: number,
  activeCompatRamMb: number
): BenchmarkMetrics {
  const tier = getTierMeta(settings.hardwareTier);
  const windowsBaselineMb = 4000;
  const baseIdleMb = settings.hardwareTier === 'feather' ? 285 : 350;
  const glassCostMb = settings.glassEnabled && !settings.liteMode ? 28 : 0;
  const gameBoostSavingsMb = settings.gameBoost ? 45 : 0;
  const windowRamMb = openWindowCount * 16;

  const osUsedMb = Math.max(
    240,
    baseIdleMb + glassCostMb + windowRamMb + activeCompatRamMb - gameBoostSavingsMb
  );
  const savedMb = Math.max(0, windowsBaselineMb - osUsedMb);
  const savedPercent = Math.round((savedMb / windowsBaselineMb) * 100);
  const zramMb = Math.round(tier.totalRamMb * tier.zramMultiplier);

  return {
    osUsedMb,
    windowsBaselineMb,
    savedMb,
    savedPercent,
    totalRamMb: tier.totalRamMb,
    zramMb,
    bootSeconds: tier.bootSeconds,
    tierLabel: tier.label,
    tierSummary: tier.summary,
    compatIdleMb: 0,
  };
}

export function resolveCompatLaunch(filename: string): CompatLaunchInfo {
  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : '';
  switch (ext) {
    case 'exe':
    case 'msi':
    case 'bat':
    case 'cmd':
      return {
        engine: 'Wine 10 WoW64 + auto-DXVK',
        formatLabel: `Windows .${ext.toUpperCase()}`,
        summary: 'Launches inside an isolated Windows sandbox with hardware-accelerated DirectX translation.',
        idleRamNote: 'Returns to 0 MB idle RAM when closed.',
        actionLabel: 'Launch in Wine Sandbox',
      };
    case 'apk':
    case 'xapk':
    case 'apkm':
      return {
        engine: 'Waydroid Multi-Window',
        formatLabel: `Android .${ext.toUpperCase()}`,
        summary: 'Installs and runs Android packages natively inside a lightweight container window.',
        idleRamNote: 'Container sleeps at 0 MB idle RAM when closed.',
        actionLabel: 'Open in Waydroid',
      };
    case 'dmg':
    case 'pkg':
    case 'app':
      return {
        engine: 'Darling Preview (Darwin)',
        formatLabel: `macOS .${ext.toUpperCase()}`,
        summary: 'Inspects and launches compatible macOS packages through the on-demand Darling runtime.',
        idleRamNote: 'Returns to 0 MB idle RAM when closed.',
        actionLabel: 'Run with Darling Preview',
      };
    case 'deb':
    case 'appimage':
    case 'flatpak':
    case 'flatpakref':
    case 'rpm':
      return {
        engine: ext === 'appimage' ? 'FUSE 2/3 Portable Runner' : 'APT / Flatpak Installer',
        formatLabel: `Linux .${ext}`,
        summary: 'Verified native Linux package ready for direct installation or portable execution.',
        idleRamNote: 'No background daemons added.',
        actionLabel: ext === 'appimage' ? 'Run AppImage' : 'Install Package',
      };
    case 'zip':
    case '7z':
    case 'rar':
    case 'tar':
    case 'gz':
      return {
        engine: 'bsdtar / 7zip / zstd',
        formatLabel: `Archive .${ext}`,
        summary: 'Ready to browse or extract quickly using multi-threaded archive extraction.',
        idleRamNote: '0 MB idle overhead.',
        actionLabel: 'Extract Archive',
      };
    default:
      return {
        engine: 'Neuro Document Viewer',
        formatLabel: ext ? `.${ext.toUpperCase()} file` : 'Document',
        summary: 'Opens directly in the lightweight built-in viewer.',
        idleRamNote: 'Minimal memory footprint.',
        actionLabel: 'Open File',
      };
  }
}

export function runTerminalCommand(
  rawCommand: string,
  context: {
    settings: OsSettings;
    updater: UpdaterState;
    installedCount: number;
    openWindowCount: number;
    metrics: BenchmarkMetrics;
    kernelVersion?: string;
  }
): TerminalCommandResult {
  const kernelVer = context.kernelVersion ?? '6.12.14-neuro-amd64';
  const trimmed = rawCommand.trim();
  if (!trimmed) return { lines: [] };

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const sub = parts[1]?.toLowerCase();
  const arg = parts[2]?.toLowerCase();

  if (cmd === 'clear') {
    return { lines: [], clear: true };
  }

  if (cmd === 'help') {
    return {
      lines: [
        'Neuro OS CLI — available commands:',
        '  neuro ai <prompt>       Ask NEURO AI assistant (server-side Gemini)',
        '  neuro code              Open NEURO Code IDE',
        '  neuro status            Show active layers, kernel & RAM usage',
        '  neuro kernel            Show active Linux kernel branch & tuning',
        '  neuro iso               Open ISO Builder (Linux kernel + all apps)',
        '  neuro bench             Open Bench & Health Card (Win+B)',
        '  neuro store             Open Neuro Store',
        '  neuro wallpaper         Open Wallpaper Studio',
        '  neuro webapps           Open Web Apps Studio',
        '  neuro clip              Open Clipboard History (Win+V)',
        '  neuro update            Open OTA Updater',
        '  neuro boost [on|off]    Toggle Game Boost (Win+G)',
        '  neuro lite [on|off]     Toggle Lite efficiency mode',
        '  neuro doctor --fix      Run self-healing system diagnostics',
        '  free -h | uname -a | ls | neofetch | clear',
      ],
    };
  }

  if (cmd === 'uname') {
    return {
      lines: [`Linux neuro-os ${kernelVer} #1 SMP PREEMPT_DYNAMIC x86_64 Debian 13 (Trixie)`],
    };
  }

  if (cmd === 'free') {
    const used = (context.metrics.osUsedMb / 1024).toFixed(2);
    const total = (context.metrics.totalRamMb / 1024).toFixed(1);
    const avail = ((context.metrics.totalRamMb - context.metrics.osUsedMb) / 1024).toFixed(2);
    const zram = (context.metrics.zramMb / 1024).toFixed(1);
    return {
      lines: [
        '               total        used        free   available',
        `Mem:         ${total.padStart(6)}G     ${used.padStart(5)}G     ${avail.padStart(5)}G     ${avail.padStart(5)}G`,
        `Swap(zram):  ${zram.padStart(6)}G      0.00G     ${zram.padStart(5)}G`,
      ],
    };
  }

  if (cmd === 'ls') {
    return {
      lines: ['Desktop   Documents   Downloads   Pictures   Applications   .config'],
    };
  }

  if (cmd === 'neofetch') {
    return {
      lines: [
        `Neuro OS ${context.updater.currentVersion} by HS AI Solutions (Debian 13 Trixie / Wayland)`,
        `Tagline       : Intelligence That Powers Possibility.`,
        `Edition       : USB-Only Live (Persistent-ready)`,
        `Hardware Tier : ${context.metrics.tierLabel}`,
        `Appearance    : ${context.settings.isDark ? 'Dark' : 'Light'} (${context.settings.accent})`,
        `Compositor    : ${context.settings.liteMode ? 'Lite Mode (0 blur)' : 'Liquid Glass'}`,
        `Memory        : ${context.metrics.osUsedMb} MiB / ${context.metrics.totalRamMb} MiB`,
        `ZRAM Pool     : ${context.metrics.zramMb} MiB (zstd)`,
        `Installed     : ${context.installedCount} packages · ${context.openWindowCount} windows open`,
      ],
    };
  }

  if (cmd === 'neuro') {
    switch (sub) {
      case 'ai': {
        const prompt = parts.slice(2).join(' ').trim();
        if (!prompt) {
          return {
            lines: ['Opening NEURO AI Assistant...'],
            action: { type: 'open-app', appId: 'neuro-ai' },
          };
        }
        return {
          lines: [`Sending to NEURO AI: "${prompt}"`],
          action: { type: 'ask-ai', prompt },
        };
      }
      case 'code':
        return {
          lines: ['Opening NEURO Code IDE...'],
          action: { type: 'open-app', appId: 'neuro-code' },
        };
      case 'status':
        return {
          lines: [
            `Neuro OS ${context.updater.currentVersion} by HS AI Solutions · Tier: ${context.metrics.tierLabel}`,
            `Tagline: Intelligence That Powers Possibility.`,
            `RAM: ${context.metrics.osUsedMb} MB used (${context.metrics.savedPercent}% less than Windows 11 baseline)`,
            `Liquid Glass: ${context.settings.glassEnabled && !context.settings.liteMode ? 'Enabled' : 'Paused (Lite Mode)'}`,
            `Game Boost: ${context.settings.gameBoost ? 'Active' : 'Off'}`,
            'Compat layers (Wine, Waydroid, Darling): sleeping at 0 MB idle RAM',
          ],
        };
      case 'kernel':
        return {
          lines: [
            `Active Kernel : ${kernelVer}`,
            `Features      : MGLRU reclaim · zstd ZRAM · TCP BBR · Wayland DRM atomic`,
            `Base System   : Debian 13 (Trixie) amd64`,
          ],
        };
      case 'iso':
        return {
          lines: ['Opening Neuro OS ISO Builder...'],
          action: { type: 'open-app', appId: 'iso' },
        };
      case 'bench':
        return {
          lines: ['Opening Neuro Bench & Health Card...'],
          action: { type: 'open-app', appId: 'bench' },
        };
      case 'store':
        return {
          lines: ['Opening Neuro Store...'],
          action: { type: 'open-app', appId: 'store' },
        };
      case 'wallpaper':
        return {
          lines: ['Opening Wallpaper Studio...'],
          action: { type: 'open-app', appId: 'wallpaper' },
        };
      case 'webapps':
        return {
          lines: ['Opening Web Apps Studio...'],
          action: { type: 'open-app', appId: 'webapps' },
        };
      case 'clip':
        return {
          lines: ['Opening Clipboard History...'],
          action: { type: 'open-app', appId: 'clipboard' },
        };
      case 'update':
        return {
          lines: ['Opening Neuro Updater...'],
          action: { type: 'open-app', appId: 'updater' },
        };
      case 'welcome':
        return {
          lines: ['Opening First-Boot Welcome...'],
          action: { type: 'open-app', appId: 'welcome' },
        };
      case 'boost': {
        const next = arg === 'off' ? false : arg === 'on' ? true : !context.settings.gameBoost;
        return {
          lines: [
            next
              ? 'Game Boost enabled: paused live motion & lowered compositor overhead.'
              : 'Game Boost disabled: restored standard Liquid Glass responsiveness.',
          ],
          action: { type: 'toggle-boost', value: next },
        };
      }
      case 'lite': {
        const next = arg === 'off' ? false : arg === 'on' ? true : !context.settings.liteMode;
        return {
          lines: [
            next
              ? 'Lite Mode enabled: frosted blur disabled for peak frame pacing.'
              : 'Lite Mode disabled: Liquid Glass blur restored.',
          ],
          action: { type: 'toggle-lite', value: next },
        };
      }
      case 'doctor':
        return {
          lines: [
            'Running Neuro System Doctor...',
            '[ok] PipeWire audio graph nominal',
            '[ok] Wi-Fi firmware & BBR congestion control verified',
            '[ok] zstd ZRAM pool balanced',
            '[ok] Flatpak & APT package metadata clean',
          ],
          action: { type: 'doctor-fix' },
        };
      default:
        return {
          lines: [`Unknown neuro subcommand '${sub ?? ''}'. Try 'help'.`],
        };
    }
  }

  return {
    lines: [`Command not found: ${cmd}. Type 'help' for available commands.`],
  };
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}
