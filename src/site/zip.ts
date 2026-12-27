import type { SiteFile } from './compile';

// Writes an uncompressed ZIP. A site is a handful of small files, so storing them
// as they are saves a compression library.

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_OF_DIRECTORY = 0x06054b50;
const VERSION = 20;
const UTF8_NAMES = 0x0800;
// 1 January 1980, the earliest date the format allows, so equal sites give equal files.
const FIXED_DATE = 0x0021;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  return value;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0);
  return (crc ^ 0xffffffff) >>> 0;
}

// Field widths in bytes followed by their values, in the order the format lists them.
function record(...fields: [size: 2 | 4, value: number][]): Uint8Array<ArrayBuffer> {
  const view = new DataView(new ArrayBuffer(fields.reduce((total, [size]) => total + size, 0)));
  let at = 0;
  for (const [size, value] of fields) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(view.buffer);
}

export function zipFiles(files: readonly SiteFile[]): Blob {
  const encoder = new TextEncoder();
  const body: Uint8Array<ArrayBuffer>[] = [];
  const directory: Uint8Array<ArrayBuffer>[] = [];
  const sizeOf = (parts: Uint8Array[]) => parts.reduce((total, part) => total + part.length, 0);
  let offset = 0;
  for (const { path, content } of files) {
    const name = encoder.encode(path);
    const bytes = typeof content === 'string' ? encoder.encode(content) : content;
    const shared: [2 | 4, number][] = [[2, VERSION], [2, UTF8_NAMES], [2, 0], [2, 0], [2, FIXED_DATE], [4, crc32(bytes)], [4, bytes.length], [4, bytes.length], [2, name.length], [2, 0]];
    const local = [record([4, LOCAL_HEADER], ...shared), name, bytes];
    directory.push(record([4, CENTRAL_HEADER], [2, VERSION], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]), name);
    body.push(...local);
    offset += sizeOf(local);
  }
  const end = record([4, END_OF_DIRECTORY], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, sizeOf(directory)], [4, offset], [2, 0]);
  return new Blob([...body, ...directory, end], { type: 'application/zip' });
}
