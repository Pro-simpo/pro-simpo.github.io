/* Décodage de trames Modbus (TCP, RTU, ASCII) à partir d'octets saisis en hexadécimal.
   Aucune communication avec un équipement : on lit une capture (Wireshark, journal d'automate, analyseur série).
   Testable avec Node, sans DOM. Les textes sont des clés traduites par l'interface. */

export const FUNCTIONS = {
  1: { key: 'readCoils', kind: 'coil', base: 1, write: false },
  2: { key: 'readDiscrete', kind: 'discrete', base: 10001, write: false },
  3: { key: 'readHolding', kind: 'holding', base: 40001, write: false },
  4: { key: 'readInput', kind: 'input', base: 30001, write: false },
  5: { key: 'writeCoil', kind: 'coil', base: 1, write: true },
  6: { key: 'writeRegister', kind: 'holding', base: 40001, write: true },
  8: { key: 'diagnostics', kind: null, base: 0, write: false },
  15: { key: 'writeCoils', kind: 'coil', base: 1, write: true },
  16: { key: 'writeRegisters', kind: 'holding', base: 40001, write: true },
  17: { key: 'reportServerId', kind: null, base: 0, write: false },
  22: { key: 'maskWrite', kind: 'holding', base: 40001, write: true },
  23: { key: 'readWriteRegisters', kind: 'holding', base: 40001, write: true },
  43: { key: 'encapsulated', kind: null, base: 0, write: false }
};
/* Fonction 43, type 14 : identification de l'appareil. Objets normalisés et niveaux de lecture. */
const DEVID_OBJECT = { 0: 'vendorName', 1: 'productCode', 2: 'revision', 3: 'vendorUrl', 4: 'productName', 5: 'modelName', 6: 'appName' };
const DEVID_CODE = { 1: 'basic', 2: 'regular', 3: 'extended', 4: 'specific' };
/* octets → texte lisible (les octets non imprimables deviennent un point) */
const printable = bytes => Array.from(bytes, b => (b >= 0x20 && b < 0x7F ? String.fromCharCode(b) : '.')).join('');
const bin16 = n => n.toString(2).padStart(16, '0').replace(/(.{4})(?=.)/g, '$1 ');

/**
 * Paquet complet copié depuis Wireshark (« Copy as Hex Stream » sur la trame entière) : Ethernet, étiquette VLAN éventuelle,
 * IPv4, TCP, puis seulement Modbus. Rend les données Modbus et ce qui a été sauté, ou null si ce n'est pas un tel paquet.
 */
export function stripCapture(bytes) {
  const u16 = i => (bytes[i] << 8) | bytes[i + 1];
  let ip = -1;
  if (bytes.length >= 54 && u16(12) === 0x0800) ip = 14;
  else if (bytes.length >= 58 && u16(12) === 0x8100 && u16(16) === 0x0800) ip = 18;
  else if (bytes.length >= 40 && bytes[0] >> 4 === 4 && bytes[9] === 6 && u16(2) === bytes.length) ip = 0;   // paquet IP sans en-tête Ethernet
  if (ip < 0 || bytes[ip] >> 4 !== 4 || bytes[ip + 9] !== 6) return null;
  const ihl = (bytes[ip] & 15) * 4;
  const tcp = ip + ihl;
  if (ihl < 20 || tcp + 20 > bytes.length) return null;
  const offset = (bytes[tcp + 12] >> 4) * 4;
  if (offset < 20) return null;
  const start = tcp + offset, end = Math.min(bytes.length, ip + u16(ip + 2));   // la longueur IP écarte le bourrage Ethernet
  const addr = i => Array.from(bytes.subarray(i, i + 4)).join('.');
  return { skipped: start, src: addr(ip + 12) + ':' + u16(tcp), dst: addr(ip + 16) + ':' + u16(tcp + 2), payload: bytes.subarray(Math.min(start, end), end) };
}
export const EXCEPTIONS = { 1: 'illegalFunction', 2: 'illegalAddress', 3: 'illegalValue', 4: 'deviceFailure', 5: 'acknowledge', 6: 'busy', 8: 'memoryParity', 10: 'gatewayPath', 11: 'gatewayTarget' };
const DIAG_SUB = { 0: 'echo', 1: 'restart', 2: 'register', 4: 'listenOnly', 10: 'clearCounters', 11: 'busMessages', 12: 'busErrors', 13: 'exceptionErrors', 14: 'slaveMessages', 15: 'noResponse' };

const hex2 = n => n.toString(16).toUpperCase().padStart(2, '0');
const hex4 = n => n.toString(16).toUpperCase().padStart(4, '0');
export const toHex = (bytes, sep = ' ') => Array.from(bytes, hex2).join(sep);

/** Hexadécimal tolérant : espaces, deux-points, virgules, « 0x », retours à la ligne, préfixe « : » d'une trame ASCII.
    Rend { bytes, ascii } : ascii = true si le texte a la forme d'une trame Modbus ASCII (« : … CR LF »). */
export function parseHex(text) {
  let s = String(text || '').trim();
  if (!s) return { bytes: new Uint8Array(0), ascii: false, error: 'empty' };
  const ascii = /^:/.test(s);
  if (ascii) s = s.slice(1).replace(/\\r|\\n/g, '').replace(/[\r\n]+$/, '');
  s = s.replace(/0x/gi, ' ').replace(/[\s:,;|_-]+/g, '');
  if (!s) return { bytes: new Uint8Array(0), ascii, error: 'empty' };
  if (!/^[0-9a-f]+$/i.test(s)) return { bytes: new Uint8Array(0), ascii, error: 'notHex' };
  if (s.length % 2) return { bytes: new Uint8Array(0), ascii, error: 'oddLength' };
  const bytes = new Uint8Array(s.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return { bytes, ascii, error: null };
}

/** CRC-16 Modbus (polynôme 0xA001, valeur initiale 0xFFFF). Dans la trame, l'octet de poids faible vient en premier. */
export function crc16(bytes) {
  let crc = 0xFFFF;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xA001 : crc >>> 1;
  }
  return crc & 0xFFFF;
}
/** LRC Modbus ASCII : complément à deux de la somme des octets. */
export function lrc(bytes) {
  let sum = 0;
  for (const b of bytes) sum = (sum + b) & 0xFF;
  return (-sum) & 0xFF;
}

function detectMode(bytes, asciiHint) {
  if (asciiHint) return 'ascii';
  const n = bytes.length;
  if (n >= 8 && bytes[2] === 0 && bytes[3] === 0 && ((bytes[4] << 8) | bytes[5]) === n - 6) return 'tcp';
  if (n >= 4 && crc16(bytes.subarray(0, n - 2)) === (bytes[n - 2] | (bytes[n - 1] << 8))) return 'rtu';
  if (n >= 8 && bytes[2] === 0 && bytes[3] === 0) return 'tcp';
  return 'rtu';
}

/* Lecture d'une PDU (fonction + données) : rend les champs et les interprétations. */
function decodePdu(pdu, pduOffset, out) {
  const f = (name, offset, length, value, meaning) => out.fields.push({ name, offset: pduOffset + offset, length, bytes: toHex(pdu.subarray(offset, offset + length)), value, meaning });
  const u16 = i => (pdu[i] << 8) | pdu[i + 1];
  const func = pdu[0];
  if (pdu.length === 0) { out.warnings.push('truncated'); return; }
  if (func & 0x80) {
    const base = func & 0x7F;
    out.func = base; out.exception = { code: pdu[1], key: EXCEPTIONS[pdu[1]] || 'unknown' };
    out.direction = 'response';
    f('function', 0, 1, func, { k: 'mb.m.exceptionOf', vars: { f: base, name: fnKey(base) } });
    if (pdu.length < 2) { out.warnings.push('truncated'); return; }
    f('exceptionCode', 1, 1, pdu[1], { k: 'mb.exc.' + out.exception.key });
    if (pdu.length > 2) out.warnings.push('extraBytes');
    return;
  }
  out.func = func;
  const def = FUNCTIONS[func];
  f('function', 0, 1, func, def ? { k: 'mb.fn.' + def.key } : { k: 'mb.m.unknownFunction' });
  if (!def) { if (pdu.length > 1) f('data', 1, pdu.length - 1, null, { k: 'mb.m.rawData' }); out.direction = 'unknown'; return; }
  const body = pdu.length - 1;
  const need = (n) => { if (body < n) { out.warnings.push('truncated'); return false; } return true; };

  if (func >= 1 && func <= 4) {
    if (body === 4) {
      out.direction = 'request';
      const addr = u16(1), qty = u16(3);
      out.start = addr; out.qty = qty;
      f('address', 1, 2, addr, { k: 'mb.m.startAddress', vars: { addr, addr1: def.base + addr } });
      f('quantity', 3, 2, qty, { k: 'mb.m.quantity', vars: { n: qty } });
      const max = func <= 2 ? 2000 : 125;
      if (qty < 1 || qty > max) out.warnings.push('badQuantity');
    } else if (body >= 1 && pdu[1] === body - 1) {
      out.direction = 'response';
      const count = pdu[1];
      f('byteCount', 1, 1, count, { k: 'mb.m.byteCount', vars: { n: count } });
      if (func <= 2) readBits(pdu, 2, count, out, def, 0);
      else readRegisters(pdu, 2, count, out, def, 0);
    } else {
      out.direction = 'unknown'; out.warnings.push('lengthMismatch');
      if (body > 0) f('data', 1, body, null, { k: 'mb.m.rawData' });
    }
  } else if (func === 5 || func === 6) {
    if (!need(4)) return;
    out.direction = 'echo';
    const addr = u16(1), val = u16(3);
    out.start = addr; out.qty = 1;
    f('address', 1, 2, addr, { k: 'mb.m.startAddress', vars: { addr, addr1: def.base + addr } });
    if (func === 5) {
      const on = val === 0xFF00, off = val === 0x0000;
      f('value', 3, 2, val, on ? { k: 'mb.m.coilOn' } : off ? { k: 'mb.m.coilOff' } : { k: 'mb.m.coilInvalid' });
      if (!on && !off) out.warnings.push('badCoilValue');
      out.coils = [{ index: 0, address: addr, address1: def.base + addr, on }];
    } else {
      f('value', 3, 2, val, { k: 'mb.m.registerValue', vars: { dec: val, hex: hex4(val) } });
      out.registers = [regEntry(0, addr, def.base, val)];
    }
    if (body > 4) out.warnings.push('extraBytes');
  } else if (func === 8) {
    if (!need(4)) return;
    out.direction = 'unknown';
    const sub = u16(1), data = u16(3);
    f('subFunction', 1, 2, sub, DIAG_SUB[sub] ? { k: 'mb.diag.' + DIAG_SUB[sub] } : { k: 'mb.m.unknownSub' });
    f('data', 3, 2, data, { k: 'mb.m.diagData', vars: { hex: hex4(data) } });
  } else if (func === 15 || func === 16) {
    if (!need(4)) return;
    const addr = u16(1), qty = u16(3);
    out.start = addr; out.qty = qty;
    f('address', 1, 2, addr, { k: 'mb.m.startAddress', vars: { addr, addr1: def.base + addr } });
    f('quantity', 3, 2, qty, { k: 'mb.m.quantity', vars: { n: qty } });
    if (body === 4) { out.direction = 'response'; return; }
    out.direction = 'request';
    const count = pdu[5];
    f('byteCount', 5, 1, count, { k: 'mb.m.byteCount', vars: { n: count } });
    if (func === 15) { if (count !== Math.ceil(qty / 8)) out.warnings.push('lengthMismatch'); readBits(pdu, 6, count, out, def, addr, qty); }
    else { if (count !== qty * 2) out.warnings.push('lengthMismatch'); readRegisters(pdu, 6, count, out, def, addr); }
  } else if (func === 23) {
    if (body >= 9 && pdu[9] === body - 9) {
      out.direction = 'request';
      const ra = u16(1), rq = u16(3), wa = u16(5), wq = u16(7), count = pdu[9];
      out.start = ra; out.qty = rq;
      f('readAddress', 1, 2, ra, { k: 'mb.m.readAddress', vars: { addr: ra, addr1: def.base + ra } });
      f('readQuantity', 3, 2, rq, { k: 'mb.m.quantity', vars: { n: rq } });
      f('writeAddress', 5, 2, wa, { k: 'mb.m.writeAddress', vars: { addr: wa, addr1: def.base + wa } });
      f('writeQuantity', 7, 2, wq, { k: 'mb.m.quantity', vars: { n: wq } });
      f('byteCount', 9, 1, count, { k: 'mb.m.byteCount', vars: { n: count } });
      readRegisters(pdu, 10, count, out, def, wa);
    } else if (body >= 1 && pdu[1] === body - 1) {
      out.direction = 'response';
      f('byteCount', 1, 1, pdu[1], { k: 'mb.m.byteCount', vars: { n: pdu[1] } });
      readRegisters(pdu, 2, pdu[1], out, def, 0);
    } else { out.direction = 'unknown'; out.warnings.push('lengthMismatch'); }
  } else if (func === 17) {
    /* identifiant de l'esclave : la requête n'a aucune donnée, la réponse dépend du fabricant */
    if (body === 0) { out.direction = 'request'; return; }
    out.direction = 'response';
    const count = pdu[1];
    f('byteCount', 1, 1, count, { k: 'mb.m.byteCount', vars: { n: count } });
    if (body - 1 < count) out.warnings.push('truncated');
    const data = pdu.subarray(2, 2 + count);
    out.serverId = printable(data);
    if (data.length) f('serverId', 2, data.length, null, { k: 'mb.m.serverId', vars: { text: out.serverId } });
  } else if (func === 22) {
    /* écriture masquée : résultat = (valeur actuelle ET masque ET) OU (masque OU ET NON masque ET) */
    if (!need(6)) return;
    out.direction = 'echo';
    const addr = u16(1), and = u16(3), or = u16(5);
    out.start = addr; out.qty = 1; out.mask = { and, or };
    f('address', 1, 2, addr, { k: 'mb.m.startAddress', vars: { addr, addr1: def.base + addr } });
    f('andMask', 3, 2, and, { k: 'mb.m.andMask', vars: { hex: hex4(and), bin: bin16(and) } });
    f('orMask', 5, 2, or, { k: 'mb.m.orMask', vars: { hex: hex4(or), bin: bin16(or) } });
    if (body > 6) out.warnings.push('extraBytes');
  } else if (func === 43) {
    if (!need(1)) return;
    const mei = pdu[1];
    f('meiType', 1, 1, mei, { k: mei === 0x0E ? 'mb.m.meiDeviceId' : mei === 0x0D ? 'mb.m.meiCanopen' : 'mb.m.meiOther' });
    if (mei !== 0x0E) { if (body > 1) f('data', 2, body - 1, null, { k: 'mb.m.rawData' }); out.direction = 'unknown'; return; }
    out.deviceId = true;
    if (!need(3)) return;
    f('readCode', 2, 1, pdu[2], { k: 'mb.m.devIdCode.' + (DEVID_CODE[pdu[2]] || 'other') });
    if (body === 3) {
      out.direction = 'request';
      f('objectId', 3, 1, pdu[3], { k: 'mb.m.obj.' + (DEVID_OBJECT[pdu[3]] || 'other'), vars: { text: '', id: hex2(pdu[3]) } });
      return;
    }
    if (!need(6)) return;
    out.direction = 'response';
    f('conformity', 3, 1, pdu[3], { k: 'mb.m.conformity', vars: { hex: hex2(pdu[3]) } });
    f('moreFollows', 4, 1, pdu[4], { k: pdu[4] === 0xFF ? 'mb.m.moreYes' : 'mb.m.moreNo' });
    f('nextObject', 5, 1, pdu[5], { k: 'mb.m.nextObject', vars: { id: hex2(pdu[5]) } });
    const count = pdu[6];
    f('objectCount', 6, 1, count, { k: 'mb.m.objectCount', vars: { n: count } });
    out.identity = [];
    let at = 7;
    for (let i = 0; i < count; i++) {
      if (at + 2 > pdu.length || at + 2 + pdu[at + 1] > pdu.length) { out.warnings.push('truncated'); break; }
      const id = pdu[at], len = pdu[at + 1], text = printable(pdu.subarray(at + 2, at + 2 + len));
      const key = DEVID_OBJECT[id] || 'other';
      out.identity.push({ id, key, text });
      f('object', at, 2 + len, null, { k: 'mb.m.obj.' + key, vars: { text, id: hex2(id) } });
      at += 2 + len;
    }
    if (at < pdu.length && !out.warnings.includes('truncated')) out.warnings.push('extraBytes');
  }
}
const fnKey = n => (FUNCTIONS[n] ? 'mb.fn.' + FUNCTIONS[n].key : 'mb.m.unknownFunction');

function regEntry(index, address, base, value) {
  return { index, address, address1: base + address, value, hex: hex4(value), bin: value.toString(2).padStart(16, '0'), signed: value > 0x7FFF ? value - 0x10000 : value };
}
function readRegisters(pdu, from, count, out, def, startAddr) {
  const avail = Math.min(count, pdu.length - from);
  if (avail < count) out.warnings.push('truncated');
  const regs = [];
  for (let i = 0; i + 1 < avail; i += 2) regs.push(regEntry(regs.length, startAddr + regs.length, def.base, (pdu[from + i] << 8) | pdu[from + i + 1]));
  if (regs.length) out.fields.push({ name: 'registers', offset: out.pduOffset + from, length: avail, bytes: toHex(pdu.subarray(from, from + avail)), value: regs.length, meaning: { k: 'mb.m.registers', vars: { n: regs.length } } });
  out.registers = regs;
  out.pairs = pairInterpretations(regs);
  out.quads = quadInterpretations(regs);
  if (pdu.length - from > count) out.warnings.push('extraBytes');
}
function readBits(pdu, from, count, out, def, startAddr, qty) {
  const avail = Math.min(count, pdu.length - from);
  if (avail < count) out.warnings.push('truncated');
  const coils = [];
  const total = qty || avail * 8;
  for (let i = 0; i < avail && coils.length < total; i++) for (let b = 0; b < 8 && coils.length < total; b++) {
    const on = !!(pdu[from + i] & (1 << b));
    coils.push({ index: coils.length, address: startAddr + coils.length, address1: def.base + startAddr + coils.length, on });
  }
  if (avail) out.fields.push({ name: 'bits', offset: out.pduOffset + from, length: avail, bytes: toHex(pdu.subarray(from, from + avail)), value: coils.length, meaning: { k: 'mb.m.bits', vars: { n: coils.length } } });
  out.coils = coils;
  if (pdu.length - from > count) out.warnings.push('extraBytes');
}
/** Interprétations des paires de registres : 32 bits entier et flottant, mot de poids fort d'abord (normal) ou inversé. */
export function pairInterpretations(regs) {
  const pairs = [];
  const dv = new DataView(new ArrayBuffer(4));
  for (let i = 0; i + 1 < regs.length; i += 2) {
    const hi = regs[i].value, lo = regs[i + 1].value;
    dv.setUint16(0, hi); dv.setUint16(2, lo);
    const be = { u32: dv.getUint32(0), i32: dv.getInt32(0), f32: dv.getFloat32(0) };
    dv.setUint16(0, lo); dv.setUint16(2, hi);
    const swapped = { u32: dv.getUint32(0), i32: dv.getInt32(0), f32: dv.getFloat32(0) };
    /* les deux autres ordres rencontrés : octets inversés dans chaque mot (BADC), et tout inversé (DCBA) */
    const flip = w => ((w & 0xFF) << 8) | (w >> 8);
    dv.setUint16(0, flip(hi)); dv.setUint16(2, flip(lo));
    const byteSwapped = { u32: dv.getUint32(0), i32: dv.getInt32(0), f32: dv.getFloat32(0) };
    dv.setUint16(0, flip(lo)); dv.setUint16(2, flip(hi));
    const little = { u32: dv.getUint32(0), i32: dv.getInt32(0), f32: dv.getFloat32(0) };
    pairs.push({ address: regs[i].address, address1: regs[i].address1, hex: regs[i].hex + ' ' + regs[i + 1].hex, be, swapped, byteSwapped, little });
  }
  return pairs;
}
/** Quatre registres lus comme un nombre de 64 bits : mots dans l'ordre (be) ou inversés (swapped). Les entiers sont des textes. */
export function quadInterpretations(regs) {
  const quads = [];
  const dv = new DataView(new ArrayBuffer(8));
  const read = words => { words.forEach((w, k) => dv.setUint16(k * 2, w)); return { u64: dv.getBigUint64(0).toString(), i64: dv.getBigInt64(0).toString(), f64: dv.getFloat64(0) }; };
  for (let i = 0; i + 3 < regs.length; i += 4) {
    const w = regs.slice(i, i + 4).map(r => r.value);
    quads.push({ address: regs[i].address, address1: regs[i].address1, hex: regs.slice(i, i + 4).map(r => r.hex).join(' '), be: read(w), swapped: read(w.slice().reverse()) });
  }
  return quads;
}
/**
 * Plusieurs trames collées d'un coup : une par ligne, ou plusieurs trames TCP mises bout à bout (un flux copié tel quel).
 * @returns {string[]} le texte de chaque trame, dans l'ordre (un seul élément quand il n'y en a qu'une)
 */
export function splitFrames(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length > 1 && lines.every(l => !parseHex(l).error)) return lines.slice(0, 50);
  const p = parseHex(text);
  if (p.error || p.ascii) return [String(text || '')];
  const b = p.bytes, parts = [];
  let at = 0;
  while (at + 8 <= b.length && b[at + 2] === 0 && b[at + 3] === 0) {
    const len = (b[at + 4] << 8) | b[at + 5];
    if (len < 2 || len > 254 || at + 6 + len > b.length) break;
    parts.push(toHex(b.subarray(at, at + 6 + len)));
    at += 6 + len;
  }
  return parts.length > 1 && at === b.length ? parts.slice(0, 50) : [String(text || '')];
}

/**
 * Décode une trame. mode : 'auto' | 'tcp' | 'rtu' | 'ascii'.
 * @param {Uint8Array} bytes octets de la trame (pour ASCII : les octets après décodage hexadécimal, LRC inclus)
 */
export function decodeFrame(bytes, { mode = 'auto', asciiHint = false } = {}) {
  const out = { mode, fields: [], warnings: [], func: null, exception: null, direction: 'unknown', unit: null, registers: [], coils: [], pairs: [], check: null, start: null, qty: null, pduOffset: 0, length: bytes.length };
  if (!bytes || !bytes.length) { out.error = 'empty'; return out; }
  /* paquet complet de Wireshark : on saute Ethernet, IP et TCP pour ne garder que Modbus */
  const capture = mode === 'auto' || mode === 'tcp' ? stripCapture(bytes) : null;
  if (capture) {
    out.capture = { skipped: capture.skipped, src: capture.src, dst: capture.dst };
    if (!capture.payload.length) { out.error = 'noPayload'; return out; }
    bytes = capture.payload; out.length = bytes.length; mode = 'tcp'; out.mode = 'tcp';
  }
  if (mode === 'auto') out.mode = detectMode(bytes, asciiHint);
  const f = (name, offset, length, value, meaning) => out.fields.push({ name, offset, length, bytes: toHex(bytes.subarray(offset, offset + length)), value, meaning });
  if (out.mode === 'tcp') {
    if (bytes.length < 8) { out.error = 'tooShort'; return out; }
    const tid = (bytes[0] << 8) | bytes[1], pid = (bytes[2] << 8) | bytes[3], len = (bytes[4] << 8) | bytes[5];
    f('transactionId', 0, 2, tid, { k: 'mb.m.transactionId' });
    f('protocolId', 2, 2, pid, pid === 0 ? { k: 'mb.m.protocolModbus' } : { k: 'mb.m.protocolOther' });
    if (pid !== 0) out.warnings.push('badProtocol');
    f('length', 4, 2, len, { k: 'mb.m.mbapLength', vars: { n: len } });
    if (len !== bytes.length - 6) out.warnings.push('mbapLength');
    out.unit = bytes[6];
    f('unitId', 6, 1, bytes[6], { k: 'mb.m.unitId', vars: { n: bytes[6] } });
    out.pduOffset = 7;
    decodePdu(bytes.subarray(7), 7, out);
  } else {
    if (bytes.length < (out.mode === 'ascii' ? 3 : 4)) { out.error = 'tooShort'; return out; }
    const checkLen = out.mode === 'ascii' ? 1 : 2;
    const payload = bytes.subarray(0, bytes.length - checkLen);
    out.unit = bytes[0];
    f('slave', 0, 1, bytes[0], bytes[0] === 0 ? { k: 'mb.m.broadcast' } : { k: 'mb.m.slaveAddress', vars: { n: bytes[0] } });
    out.pduOffset = 1;
    decodePdu(payload.subarray(1), 1, out);
    if (out.mode === 'ascii') {
      const found = bytes[bytes.length - 1], expected = lrc(payload);
      out.check = { type: 'lrc', found: hex2(found), expected: hex2(expected), ok: found === expected };
      f('lrc', bytes.length - 1, 1, found, { k: out.check.ok ? 'mb.m.lrcOk' : 'mb.m.lrcBad', vars: { expected: hex2(expected) } });
    } else {
      const found = bytes[bytes.length - 2] | (bytes[bytes.length - 1] << 8), expected = crc16(payload);
      out.check = { type: 'crc', found: hex4(found), expected: hex4(expected), ok: found === expected };
      f('crc', bytes.length - 2, 2, found, { k: out.check.ok ? 'mb.m.crcOk' : 'mb.m.crcBad', vars: { expected: hex2(expected & 0xFF) + ' ' + hex2(expected >> 8) } });
    }
    if (!out.check.ok) out.warnings.push('checkFailed');
  }
  out.explain = explain(out);
  return out;
}

/** Phrase simple : { k, vars }. */
export function explain(d) {
  if (d.error) return { k: 'mb.ex.error' };
  const def = FUNCTIONS[d.func];
  const unit = d.unit;
  if (d.exception) return { k: 'mb.ex.exception', vars: { unit, f: d.func, name: def ? def.key : String(d.func), reason: d.exception.key } };
  if (!def) return { k: 'mb.ex.unknown', vars: { unit, f: d.func } };
  const kind = def.kind, n = d.qty, addr = d.start, addr1 = addr !== null && kind ? def.base + addr : null;
  if (d.func <= 4) {
    if (d.direction === 'request') return { k: 'mb.ex.readReq', vars: { unit, n, kind, addr, addr1 } };
    if (d.direction === 'response') return { k: 'mb.ex.readResp', vars: { unit, n: d.func <= 2 ? d.coils.length : d.registers.length, kind } };
    return { k: 'mb.ex.unclear', vars: { unit, f: d.func } };
  }
  if (d.func === 5) return { k: 'mb.ex.writeCoil', vars: { unit, addr, addr1, state: d.coils[0] && d.coils[0].on ? 'on' : 'off' } };
  if (d.func === 6) return { k: 'mb.ex.writeRegister', vars: { unit, addr, addr1, value: d.registers[0] ? d.registers[0].value : 0 } };
  if (d.func === 8) return { k: 'mb.ex.diagnostics', vars: { unit } };
  if (d.func === 15 || d.func === 16) return { k: d.direction === 'request' ? 'mb.ex.writeManyReq' : 'mb.ex.writeManyResp', vars: { unit, n, kind, addr, addr1 } };
  if (d.func === 23) return { k: d.direction === 'request' ? 'mb.ex.readWriteReq' : 'mb.ex.readWriteResp', vars: { unit, n: d.registers.length } };
  if (d.func === 17) return d.direction === 'request' ? { k: 'mb.ex.serverIdReq', vars: { unit } } : { k: 'mb.ex.serverIdResp', vars: { unit, text: d.serverId || '' } };
  if (d.func === 22) return { k: 'mb.ex.maskWrite', vars: { unit, addr, addr1, and: hex4(d.mask ? d.mask.and : 0), or: hex4(d.mask ? d.mask.or : 0) } };
  if (d.func === 43 && d.deviceId) {
    if (d.direction === 'request') return { k: 'mb.ex.devIdReq', vars: { unit } };
    if (d.direction === 'response') return { k: 'mb.ex.devIdResp', vars: { unit, n: (d.identity || []).length, text: (d.identity || []).map(o => o.text).filter(Boolean).join(' · ') } };
  }
  return { k: 'mb.ex.unclear', vars: { unit, f: d.func } };
}

/** Exemples chargeables dans l'interface. */
export const EXAMPLES = [
  { key: 'tcpReadReq', mode: 'tcp', hex: '00 01 00 00 00 06 01 03 00 00 00 0A' },
  { key: 'tcpReadResp', mode: 'tcp', hex: '00 01 00 00 00 17 01 03 14 00 64 00 C8 3F 80 00 00 41 20 00 00 FF FF 00 01 00 02 00 03' },
  { key: 'tcpException', mode: 'tcp', hex: '00 01 00 00 00 03 01 83 02' },
  { key: 'rtuOk', mode: 'rtu', hex: '01 03 00 00 00 0A C5 CD' },
  { key: 'rtuBadCrc', mode: 'rtu', hex: '01 03 00 00 00 0A C5 CE' },
  { key: 'rtuWriteMany', mode: 'rtu', hex: '11 10 00 01 00 02 04 00 0A 01 02 C6 F0' },
  { key: 'ascii', mode: 'ascii', hex: ':010300000001FB' },
  { key: 'tcpDeviceId', mode: 'tcp', hex: '00 02 00 00 00 21 01 2B 0E 01 01 00 00 03 00 09 4D 6F 64 62 75 73 4F 72 67 01 06 50 4C 43 2D 31 30 02 04 56 31 2E 32' },
  { key: 'capture', mode: 'auto', hex: '00 1D 9C C7 B0 70 00 0C 29 5A 8F 11 08 00 45 00 00 34 1A 2B 40 00 80 06 00 00 C0 A8 00 05 C0 A8 00 0A C0 01 01 F6 00 00 00 01 00 00 00 01 50 18 FA F0 00 00 00 00 00 01 00 00 00 06 01 03 00 00 00 0A' }
];
