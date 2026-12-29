export interface ZipEntry {
  path: string;
  content: string | Uint8Array;
  executable?: boolean;
}

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeU16(view: DataView, offset: number, val: number) {
  view.setUint16(offset, val & 0xffff, true);
}

function writeU32(view: DataView, offset: number, val: number) {
  view.setUint32(offset, val >>> 0, true);
}

/**
 * Minimal zero-dependency ZIP writer (STORE method) supporting nested paths
 * and POSIX executable permissions (0755) for GitHub Actions + shell scripts.
 */
export function buildZipArchive(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const cleanPath = entry.path.replace(/^\/+/, '');
    const nameBytes = encoder.encode(cleanPath);
    const dataBytes =
      typeof entry.content === 'string' ? encoder.encode(entry.content) : entry.content;
    const sum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    writeU32(lv, 0, 0x04034b50); // signature
    writeU16(lv, 4, 20); // version needed
    writeU16(lv, 6, 0x0800); // UTF-8 flag
    writeU16(lv, 8, 0); // STORE
    writeU16(lv, 10, 0); // time
    writeU16(lv, 12, 0x5d9d); // date (2026-12-29)
    writeU32(lv, 14, sum);
    writeU32(lv, 18, size);
    writeU32(lv, 22, size);
    writeU16(lv, 26, nameBytes.length);
    writeU16(lv, 28, 0); // extra length
    lh.set(nameBytes, 30);

    localParts.push(lh, dataBytes);

    // Central directory header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    writeU32(cv, 0, 0x02014b50);
    writeU16(cv, 4, 0x0314); // made by: Unix + PKZIP 2.0
    writeU16(cv, 6, 20); // version needed
    writeU16(cv, 8, 0x0800); // UTF-8
    writeU16(cv, 10, 0); // STORE
    writeU16(cv, 12, 0);
    writeU16(cv, 14, 0x5d9d);
    writeU32(cv, 16, sum);
    writeU32(cv, 20, size);
    writeU32(cv, 24, size);
    writeU16(cv, 28, nameBytes.length);
    writeU16(cv, 30, 0); // extra length
    writeU16(cv, 32, 0); // comment length
    writeU16(cv, 34, 0); // disk number
    writeU16(cv, 36, 0); // internal attrs
    // external attrs: regular file mode 0755 or 0644 shifted left 16 bits
    const mode = entry.executable ? 0o100755 : 0o100644;
    writeU32(cv, 38, (mode << 16) >>> 0);
    writeU32(cv, 42, localOffset);
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    localOffset += lh.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  writeU32(ev, 0, 0x06054b50);
  writeU16(ev, 4, 0);
  writeU16(ev, 6, 0);
  writeU16(ev, 8, entries.length);
  writeU16(ev, 10, entries.length);
  writeU32(ev, 12, centralSize);
  writeU32(ev, 16, localOffset);
  writeU16(ev, 20, 0);

  const totalSize = localOffset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}
