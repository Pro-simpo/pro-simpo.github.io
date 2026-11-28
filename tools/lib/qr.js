/*
 * Création de QR codes (norme ISO/IEC 18004), sans bibliothèque.
 *
 * Étapes : choix du mode (chiffres, alphanumérique, octets), choix de la plus
 * petite version qui contient le texte, ajout des codes correcteurs
 * Reed-Solomon, placement des modules, puis choix du masque qui donne le QR
 * code le plus lisible.
 *
 * Les tables de ce fichier servent aussi au lecteur (qr-decode.js).
 */

export const ECL = { L: 0, M: 1, Q: 2, H: 3 };
const ECL_FORMAT_BITS = [1, 0, 3, 2];        // valeur écrite dans le QR code pour L, M, Q, H

/* Octets de correction par bloc, puis nombre de blocs, par niveau (L, M, Q, H) et par version (1 à 40). */
export const ECC_PER_BLOCK = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
];
export const NUM_BLOCKS = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
];

export const ALPHANUMERIC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/** Nombre de modules disponibles pour les données et la correction (hors motifs fixes). */
export function rawDataModules(version) {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}
export function dataCodewords(version, ecl) {
  return Math.floor(rawDataModules(version) / 8) - ECC_PER_BLOCK[ecl][version] * NUM_BLOCKS[ecl][version];
}
export function alignmentPositions(version) {
  if (version === 1) return [];
  const numAlign = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let pos = version * 4 + 10; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
  return result;
}

/* ------------------------------------------------------------ corps de Galois GF(256) */

export const GF_EXP = new Uint8Array(512), GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}
export const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]);

function rsDivisor(degree) {
  const result = new Uint8Array(degree);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 2);
  }
  return result;
}
function rsRemainder(data, divisor) {
  const result = new Uint8Array(divisor.length);
  for (const b of data) {
    const factor = b ^ result[0];
    result.copyWithin(0, 1);
    result[result.length - 1] = 0;
    for (let i = 0; i < divisor.length; i++) result[i] ^= gfMul(divisor[i], factor);
  }
  return result;
}

/* ------------------------------------------------------------ motifs fixes */

/**
 * Dessine les motifs fixes d'une version donnée.
 * @returns {{size:number, modules:Uint8Array, isFunction:Uint8Array}}
 */
export function functionPatterns(version) {
  const size = version * 4 + 17;
  const modules = new Uint8Array(size * size), isFunction = new Uint8Array(size * size);
  const set = (x, y, dark) => { modules[y * size + x] = dark ? 1 : 0; isFunction[y * size + x] = 1; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }      // lignes de synchronisation
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
      if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, dist !== 2 && dist !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const pos = alignmentPositions(version), n = pos.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  /* zones réservées au format (remplies plus tard) et module toujours noir */
  for (let i = 0; i <= 8; i++) { if (i !== 6) { set(8, i, false); set(i, 8, false); } }
  for (let i = 0; i < 8; i++) { set(size - 1 - i, 8, false); set(8, size - 1 - i, false); }
  set(8, size - 8, true);
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = (bits >>> i) & 1, a = size - 11 + (i % 3), b = Math.floor(i / 3);
      set(a, b, bit); set(b, a, bit);
    }
  }
  return { size, modules, isFunction };
}

export function formatBits(ecl, mask) {
  const data = (ECL_FORMAT_BITS[ecl] << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}
/** Emplacements (x, y) des 15 bits de format : première et deuxième copie. */
export function formatPositions(size) {
  const a = [], b = [];
  for (let i = 0; i <= 5; i++) a.push([8, i]);
  a.push([8, 7], [8, 8], [7, 8]);
  for (let i = 9; i < 15; i++) a.push([14 - i, 8]);
  for (let i = 0; i < 8; i++) b.push([size - 1 - i, 8]);
  for (let i = 8; i < 15; i++) b.push([8, size - 15 + i]);
  return [a, b];
}

export const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x, y) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0,
  (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0
];

/** Parcours en zigzag des modules de données, du coin bas droit vers la gauche. */
export function* dataModuleOrder(size, isFunction) {
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunction[y * size + x]) yield y * size + x;
      }
    }
  }
}

/* ------------------------------------------------------------ pénalités des masques */

function penalty(modules, size) {
  let score = 0;
  const at = (x, y) => modules[y * size + x];
  for (let pass = 0; pass < 2; pass++) {
    const get = pass === 0 ? at : (x, y) => at(y, x);
    for (let y = 0; y < size; y++) {
      let run = 1;
      for (let x = 1; x <= size; x++) {
        if (x < size && get(x, y) === get(x - 1, y)) { run++; continue; }
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
      /* motif 1:1:3:1:1 entouré de 4 modules clairs : il imite un repère de coin */
      for (let x = 0; x + 10 < size; x++) {
        const p = k => get(x + k, y);
        const a = p(0) && !p(1) && p(2) && p(3) && p(4) && !p(5) && p(6) && !p(7) && !p(8) && !p(9) && !p(10);
        const b = !p(0) && !p(1) && !p(2) && !p(3) && p(4) && !p(5) && p(6) && p(7) && p(8) && !p(9) && p(10);
        if (a) score += 40;
        if (b) score += 40;
      }
    }
  }
  let dark = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = at(x, y);
    dark += c;
    if (x + 1 < size && y + 1 < size && c === at(x + 1, y) && c === at(x, y + 1) && c === at(x + 1, y + 1)) score += 3;
  }
  score += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
  return score;
}

/* ------------------------------------------------------------ données */

export function chooseMode(text) {
  if (/^\d*$/.test(text)) return 'numeric';
  if (Array.from(text).every(c => ALPHANUMERIC.includes(c))) return 'alphanumeric';
  return 'byte';
}
const MODE_BITS = { numeric: 1, alphanumeric: 2, byte: 4 };
export function countBits(mode, version) {
  const k = version <= 9 ? 0 : version <= 26 ? 1 : 2;
  return { numeric: [10, 12, 14], alphanumeric: [9, 11, 13], byte: [8, 16, 16] }[mode][k];
}

function encodeSegment(text, mode) {
  const bits = [];
  const push = (value, len) => { for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  let count;
  if (mode === 'numeric') {
    count = text.length;
    for (let i = 0; i < text.length; i += 3) { const part = text.slice(i, i + 3); push(parseInt(part, 10), part.length * 3 + 1); }
  } else if (mode === 'alphanumeric') {
    count = text.length;
    for (let i = 0; i + 1 < text.length; i += 2) push(ALPHANUMERIC.indexOf(text[i]) * 45 + ALPHANUMERIC.indexOf(text[i + 1]), 11);
    if (text.length % 2) push(ALPHANUMERIC.indexOf(text[text.length - 1]), 6);
  } else {
    const bytes = new TextEncoder().encode(text);
    count = bytes.length;
    for (const b of bytes) push(b, 8);
  }
  return { bits, count };
}

/**
 * Crée un QR code.
 * @param {string} text
 * @param {{ecl?: 'L'|'M'|'Q'|'H', mask?: number, minVersion?: number, boost?: boolean}} [options]
 * @returns {{size:number, modules:Uint8Array, version:number, ecl:string, mask:number, mode:string}}
 * @throws {RangeError} si le texte est trop long pour un QR code
 */
export function encodeQr(text, options = {}) {
  let ecl = ECL[options.ecl || 'M'];
  const mode = chooseMode(text);
  const seg = encodeSegment(text, mode);
  let version = Math.max(1, options.minVersion || 1), used;
  for (;; version++) {
    if (version > 40) throw new RangeError('texte trop long pour un QR code');
    used = 4 + countBits(mode, version) + seg.bits.length;
    if (seg.count < (1 << countBits(mode, version)) && used <= dataCodewords(version, ecl) * 8) break;
  }
  /* Si la place le permet, on monte le niveau de correction sans changer de taille. */
  if (options.boost !== false) for (const next of [1, 2, 3]) if (next > ecl && used <= dataCodewords(version, next) * 8) ecl = next;

  const capacity = dataCodewords(version, ecl) * 8;
  const bits = [];
  const push = (value, len) => { for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  push(MODE_BITS[mode], 4);
  push(seg.count, countBits(mode, version));
  for (const b of seg.bits) bits.push(b);
  push(0, Math.min(4, capacity - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xEC; bits.length < capacity; pad ^= 0xEC ^ 0x11) push(pad, 8);
  const data = new Uint8Array(bits.length / 8);
  bits.forEach((b, i) => { data[i >>> 3] |= b << (7 - (i & 7)); });

  /* Découpage en blocs, correction Reed-Solomon, puis entrelacement. */
  const numBlocks = NUM_BLOCKS[ecl][version], eccLen = ECC_PER_BLOCK[ecl][version];
  const rawCodewords = Math.floor(rawDataModules(version) / 8);
  const numShort = numBlocks - (rawCodewords % numBlocks), shortLen = Math.floor(rawCodewords / numBlocks);
  const divisor = rsDivisor(eccLen);
  const blocks = [];
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const len = shortLen - eccLen + (i < numShort ? 0 : 1);
    const dat = data.subarray(k, k + len);
    k += len;
    blocks.push({ dat, ecc: rsRemainder(dat, divisor) });
  }
  const all = [];
  for (let i = 0; i <= shortLen - eccLen; i++) for (const b of blocks) if (i < b.dat.length) all.push(b.dat[i]);
  for (let i = 0; i < eccLen; i++) for (const b of blocks) all.push(b.ecc[i]);

  const { size, modules, isFunction } = functionPatterns(version);
  let i = 0;
  for (const idx of dataModuleOrder(size, isFunction)) {
    if (i < all.length * 8) modules[idx] = (all[i >>> 3] >>> (7 - (i & 7))) & 1;
    i++;
  }

  const apply = (grid, mask) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!isFunction[y * size + x] && MASKS[mask](x, y)) grid[y * size + x] ^= 1;
    const fb = formatBits(ecl, mask);
    for (const copy of formatPositions(size)) copy.forEach(([x, y], k) => { grid[y * size + x] = (fb >>> k) & 1; });
    grid[(size - 8) * size + 8] = 1;
  };
  let mask = options.mask, best = null;
  if (!(mask >= 0 && mask <= 7)) {
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const trial = modules.slice();
      apply(trial, m);
      const score = penalty(trial, size);
      if (score < bestScore) { bestScore = score; mask = m; best = trial; }
    }
  } else { best = modules.slice(); apply(best, mask); }
  return { size, modules: best, version, ecl: 'LMQH'[ecl], mask, mode };
}

/** Dessin vectoriel (SVG) : net à toutes les tailles. */
export function toSvg(qr, { margin = 4, dark = '#000000', light = '#ffffff' } = {}) {
  const n = qr.size + margin * 2;
  let path = '';
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (!qr.modules[y * qr.size + x]) continue;
      let w = 1;
      while (x + w < qr.size && qr.modules[y * qr.size + x + w]) w++;
      path += `M${x + margin},${y + margin}h${w}v1h-${w}z`;
      x += w - 1;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="${light}"/><path d="${path}" fill="${dark}"/></svg>`;
}
