/* Lecture et écriture d'archives ZIP (docx, xlsx, pptx, odt, ods, odp), sans bibliothèque.
   Lecture : répertoire central, puis décompression des entrées à la demande (deflate natif du navigateur).
   Écriture : les entrées inchangées sont recopiées telles quelles (toujours compressées), les entrées
   modifiées sont rangées sans compression. */
import { crc32 } from './metadata.js';

const SIG_LOCAL = 0x04034B50, SIG_CENTRAL = 0x02014B50, SIG_END = 0x06054B50;
const dec = new TextDecoder('utf-8'), enc = new TextEncoder();

export function isZip(b) { return b.length > 4 && b[0] === 0x50 && b[1] === 0x4B && b[2] === 3 && b[3] === 4; }

/** Liste les entrées : Map(nom → { name, method, crc, compSize, size, dataOffset, raw }). */
export function readZip(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (v.getUint32(i, true) === SIG_END) { end = i; break; }
  if (end < 0) throw new Error('zip: fin de répertoire introuvable');
  const count = v.getUint16(end + 10, true), cdOffset = v.getUint32(end + 16, true);
  if (cdOffset === 0xFFFFFFFF) throw new Error('zip64');
  const entries = new Map();
  let p = cdOffset;
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== SIG_CENTRAL) throw new Error('zip: répertoire central corrompu');
    const flags = v.getUint16(p + 8, true), method = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true);
    const compSize = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
    if (v.getUint32(local, true) !== SIG_LOCAL) throw new Error('zip: en-tête local corrompu');
    const dataOffset = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    entries.set(name, { name, method, crc, compSize, size, flags, dataOffset, raw: b.subarray(dataOffset, dataOffset + compSize) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/** Octets décompressés d'une entrée. */
export async function entryBytes(entry) {
  if (entry.method === 0) return entry.raw;
  if (entry.method !== 8) throw new Error('zip: compression non prise en charge (' + entry.method + ')');
  const ds = new DecompressionStream('deflate-raw');
  const buf = await new Response(new Blob([entry.raw]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(buf);
}
export async function entryText(entry) { return dec.decode(await entryBytes(entry)); }

/**
 * Écrit une archive. items : liste ordonnée de
 *   { name, bytes }            → nouvelle entrée, rangée sans compression
 *   { name, copy: entry }      → entrée recopiée telle quelle depuis readZip
 */
export function writeZip(items) {
  const local = [], central = [];
  let offset = 0;
  for (const it of items) {
    const name = enc.encode(it.name);
    let method, crc, size, compSize, data;
    if (it.copy) { ({ method, crc, size, compSize } = it.copy); data = it.copy.raw; }
    else { method = 0; data = it.bytes; crc = crc32(data); size = compSize = data.length; }
    const lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, SIG_LOCAL, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, method, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, compSize, true); lv.setUint32(22, size, true); lv.setUint16(26, name.length, true);
    lh.set(name, 30);
    const ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, SIG_CENTRAL, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, method, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, compSize, true); cv.setUint32(24, size, true); cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    ch.set(name, 46);
    local.push(lh, data); central.push(ch);
    offset += lh.length + data.length;
  }
  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, SIG_END, true); ev.setUint16(8, items.length, true); ev.setUint16(10, items.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
  const parts = [...local, ...central, end], total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
