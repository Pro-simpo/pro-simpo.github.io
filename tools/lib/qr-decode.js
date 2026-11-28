/*
 * Lecture d'un QR code dans une image, sans bibliothèque.
 *
 * 1. binarize : l'image devient une grille de points sombres ou clairs
 *    (seuil calculé par zones, pour supporter les ombres et les reflets) ;
 * 2. locate : recherche des trois repères de coin (rapport 1:1:3:1:1) et du
 *    repère d'alignement, puis redressement de la perspective ;
 * 3. decodeMatrix : lecture du format, retrait du masque, correction des
 *    erreurs (Reed-Solomon) et décodage du texte.
 *
 * La méthode suit celle des lecteurs de référence (ZXing, jsQR). Le code est
 * écrit pour ce site.
 */
import {
  ECC_PER_BLOCK, NUM_BLOCKS, ALPHANUMERIC, rawDataModules, functionPatterns, formatBits,
  formatPositions, MASKS, dataModuleOrder, countBits, GF_EXP, GF_LOG, gfMul
} from './qr.js';

/* ------------------------------------------------------------ Reed-Solomon (correction) */

const gfInv = a => GF_EXP[255 - GF_LOG[a]];
const polyEval = (p, x) => { let r = 0; for (const c of p) r = gfMul(r, x) ^ c; return r; };   // p[0] = plus haut degré
const polyTrim = p => { let i = 0; while (i < p.length - 1 && p[i] === 0) i++; return p.slice(i); };
function polyAdd(a, b) {
  const n = Math.max(a.length, b.length), r = new Array(n).fill(0);
  for (let i = 0; i < a.length; i++) r[n - a.length + i] ^= a[i];
  for (let i = 0; i < b.length; i++) r[n - b.length + i] ^= b[i];
  return polyTrim(r);
}
function polyMul(a, b) {
  const r = new Array(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) r[i + j] ^= gfMul(a[i], b[j]);
  return polyTrim(r);
}
const polyScaleShift = (p, coef, shift) => polyTrim(p.map(c => gfMul(c, coef)).concat(new Array(shift).fill(0)));
const degree = p => p.length - 1;
const isZero = p => p.length === 1 && p[0] === 0;

/**
 * Corrige un bloc en place. @returns {number} nombre d'octets corrigés, ou -1 si le bloc est irrécupérable.
 */
export function rsCorrect(block, eccLen) {
  const syndromes = [];
  let clean = true;
  for (let i = 0; i < eccLen; i++) {
    const s = polyEval(block, GF_EXP[i]);
    syndromes[eccLen - 1 - i] = s;
    if (s) clean = false;
  }
  if (clean) return 0;
  /* Algorithme d'Euclide : polynôme localisateur (sigma) et évaluateur (omega). */
  let rLast = [1].concat(new Array(eccLen).fill(0)), r = polyTrim(syndromes);
  let tLast = [0], t = [1];
  if (degree(rLast) < degree(r)) [rLast, r] = [r, rLast];
  while (degree(r) >= eccLen / 2) {
    const rLastLast = rLast, tLastLast = tLast;
    rLast = r; tLast = t;
    if (isZero(rLast)) return -1;
    r = rLastLast;
    let q = [0];
    const dltInverse = gfInv(rLast[0]);
    while (degree(r) >= degree(rLast) && !isZero(r)) {
      const degDiff = degree(r) - degree(rLast), scale = gfMul(r[0], dltInverse);
      q = polyAdd(q, [scale].concat(new Array(degDiff).fill(0)));
      r = polyAdd(r, polyScaleShift(rLast, scale, degDiff));
    }
    t = polyAdd(polyMul(q, tLast), tLastLast);
    if (degree(r) >= degree(rLast)) return -1;
  }
  const sigmaTildeAtZero = t[t.length - 1];
  if (sigmaTildeAtZero === 0) return -1;
  const inv = gfInv(sigmaTildeAtZero);
  const sigma = t.map(c => gfMul(c, inv)), omega = r.map(c => gfMul(c, inv));
  /* Positions des erreurs (recherche de Chien) */
  const numErrors = degree(sigma);
  const locations = [];
  for (let i = 1; i < 256 && locations.length < numErrors; i++) if (polyEval(sigma, i) === 0) locations.push(gfInv(i));
  if (locations.length !== numErrors) return -1;
  /* Valeurs des erreurs (formule de Forney) */
  for (let i = 0; i < numErrors; i++) {
    const xiInverse = gfInv(locations[i]);
    let denominator = 1;
    for (let j = 0; j < numErrors; j++) if (i !== j) denominator = gfMul(denominator, 1 ^ gfMul(locations[j], xiInverse));
    const magnitude = gfMul(polyEval(omega, xiInverse), gfInv(denominator));
    const position = block.length - 1 - GF_LOG[locations[i]];
    if (position < 0) return -1;
    block[position] ^= magnitude;
  }
  return numErrors;
}

/* ------------------------------------------------------------ lecture de la grille */

const FORMAT_TABLE = [];
for (let ecl = 0; ecl < 4; ecl++) for (let mask = 0; mask < 8; mask++) FORMAT_TABLE.push({ bits: formatBits(ecl, mask), ecl, mask });
const popcount = n => { let c = 0; while (n) { c += n & 1; n >>>= 1; } return c; };

function readFormat(get, size) {
  let best = null;
  for (const copy of formatPositions(size)) {
    let value = 0;
    copy.forEach(([x, y], k) => { if (get(x, y)) value |= 1 << k; });
    for (const f of FORMAT_TABLE) {
      const d = popcount(value ^ f.bits);
      if (!best || d < best.distance) best = { ...f, distance: d };
    }
  }
  return best && best.distance <= 3 ? best : null;
}

function decodeBytes(bytes, label) {
  if (label) { try { return new TextDecoder(label, { fatal: true }).decode(bytes); } catch (e) { /* on retombe sur la détection */ } }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { return new TextDecoder('iso-8859-1').decode(bytes); }
}
const ECI_LABELS = { 1: 'iso-8859-1', 3: 'iso-8859-1', 4: 'iso-8859-2', 5: 'iso-8859-3', 6: 'iso-8859-4', 7: 'iso-8859-5', 8: 'iso-8859-6', 9: 'iso-8859-7', 10: 'iso-8859-8', 11: 'iso-8859-9', 13: 'iso-8859-11', 15: 'iso-8859-13', 16: 'iso-8859-14', 17: 'iso-8859-15', 18: 'iso-8859-16', 20: 'shift_jis', 21: 'windows-1250', 22: 'windows-1251', 23: 'windows-1252', 24: 'windows-1256', 25: 'utf-16be', 26: 'utf-8', 27: 'us-ascii', 28: 'big5', 29: 'gb18030', 30: 'euc-kr' };

function parsePayload(data, version) {
  let pos = 0;
  const total = data.length * 8;
  const read = n => {
    if (pos + n > total) throw new Error('fin des données');
    let v = 0;
    for (let i = 0; i < n; i++, pos++) v = (v << 1) | ((data[pos >>> 3] >>> (7 - (pos & 7))) & 1);
    return v >>> 0;
  };
  let text = '', eci = null;
  const segments = [];
  const allBytes = [];
  for (;;) {
    if (total - pos < 4) break;
    const mode = read(4);
    if (mode === 0) break;
    if (mode === 7) {                                  // changement d'encodage (ECI)
      let v = read(8);
      if ((v & 0x80) === 0) v &= 0x7F; else if ((v & 0xC0) === 0x80) v = ((v & 0x3F) << 8) | read(8); else v = ((v & 0x1F) << 16) | read(16);
      eci = ECI_LABELS[v] || null;
      continue;
    }
    if (mode === 3) { read(16); continue; }            // QR code en plusieurs morceaux
    if (mode === 5) continue;                          // FNC1, première position
    if (mode === 9) { read(8); continue; }             // FNC1, deuxième position
    if (mode === 1) {
      let n = read(countBits('numeric', version)), s = '';
      while (n >= 3) { s += String(read(10)).padStart(3, '0'); n -= 3; }
      if (n === 2) s += String(read(7)).padStart(2, '0'); else if (n === 1) s += String(read(4));
      text += s; segments.push({ mode: 'numeric', text: s });
    } else if (mode === 2) {
      let n = read(countBits('alphanumeric', version)), s = '';
      while (n >= 2) { const v = read(11); s += ALPHANUMERIC[Math.floor(v / 45)] + ALPHANUMERIC[v % 45]; n -= 2; }
      if (n === 1) s += ALPHANUMERIC[read(6)];
      text += s; segments.push({ mode: 'alphanumeric', text: s });
    } else if (mode === 4) {
      const n = read(countBits('byte', version));
      const bytes = new Uint8Array(n);
      for (let i = 0; i < n; i++) bytes[i] = read(8);
      for (const b of bytes) allBytes.push(b);
      const s = decodeBytes(bytes, eci);
      text += s; segments.push({ mode: 'byte', text: s });
    } else if (mode === 8) {                           // kanji (Shift-JIS)
      const n = read(version <= 9 ? 8 : version <= 26 ? 10 : 12);
      const bytes = new Uint8Array(n * 2);
      for (let i = 0; i < n; i++) {
        const v = read(13);
        let c = (Math.floor(v / 0xC0) << 8) | (v % 0xC0);
        c += c < 0x1F00 ? 0x8140 : 0xC140;
        bytes[i * 2] = c >> 8; bytes[i * 2 + 1] = c & 0xFF;
      }
      const s = decodeBytes(bytes, 'shift_jis');
      text += s; segments.push({ mode: 'kanji', text: s });
    } else throw new Error('mode inconnu');
  }
  return { text, segments, bytes: Uint8Array.from(allBytes) };
}

/**
 * Décode une grille de modules (1 = sombre).
 * @returns {{text:string, version:number, ecl:string, mask:number, corrected:number, segments:object[]}|null}
 */
export function decodeMatrix(modules, size) {
  if ((size - 17) % 4 !== 0 || size < 21 || size > 177) return null;
  const version = (size - 17) / 4;
  for (const mirrored of [false, true]) {
    const get = mirrored ? (x, y) => modules[x * size + y] : (x, y) => modules[y * size + x];
    const format = readFormat(get, size);
    if (!format) continue;
    const { isFunction } = functionPatterns(version);
    const raw = new Uint8Array(Math.floor(rawDataModules(version) / 8));
    let i = 0;
    for (const idx of dataModuleOrder(size, isFunction)) {
      if (i >= raw.length * 8) break;
      const x = idx % size, y = (idx - x) / size;
      const bit = (get(x, y) ? 1 : 0) ^ (MASKS[format.mask](x, y) ? 1 : 0);
      raw[i >>> 3] |= bit << (7 - (i & 7));
      i++;
    }
    /* Désentrelacement des blocs */
    const numBlocks = NUM_BLOCKS[format.ecl][version], eccLen = ECC_PER_BLOCK[format.ecl][version];
    const numShort = numBlocks - (raw.length % numBlocks), shortLen = Math.floor(raw.length / numBlocks);
    const blocks = [];
    for (let b = 0; b < numBlocks; b++) blocks.push({ dat: [], ecc: [] });
    let k = 0;
    for (let c = 0; c <= shortLen - eccLen; c++) for (let b = 0; b < numBlocks; b++) if (c < shortLen - eccLen + (b < numShort ? 0 : 1)) blocks[b].dat.push(raw[k++]);
    for (let c = 0; c < eccLen; c++) for (let b = 0; b < numBlocks; b++) blocks[b].ecc.push(raw[k++]);
    const data = [];
    let corrected = 0, failed = false;
    for (const blk of blocks) {
      const full = blk.dat.concat(blk.ecc);
      const n = rsCorrect(full, eccLen);
      if (n < 0) { failed = true; break; }
      corrected += n;
      for (let c = 0; c < blk.dat.length; c++) data.push(full[c]);
    }
    if (failed) continue;
    try {
      const payload = parsePayload(Uint8Array.from(data), version);
      return { ...payload, version, ecl: 'LMQH'[format.ecl], mask: format.mask, corrected, mirrored };
    } catch (e) { /* données illisibles : on essaie l'autre sens */ }
  }
  return null;
}

/* ------------------------------------------------------------ image -> points sombres et clairs */

/**
 * @param {Uint8ClampedArray|Uint8Array} rgba pixels RGBA
 * @returns {{width:number, height:number, data:Uint8Array}} 1 = sombre
 */
export function binarize(rgba, width, height, invert = false) {
  const gray = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    const a = rgba[p + 3] / 255;
    /* la transparence est vue comme du blanc */
    gray[i] = Math.round((0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2]) * a + 255 * (1 - a));
  }
  const REGION = 8, MIN_DYNAMIC = 24;
  const cols = Math.ceil(width / REGION), rows = Math.ceil(height / REGION);
  const black = new Float32Array(cols * rows);
  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      let sum = 0, min = 255, max = 0, count = 0;
      for (let y = ry * REGION; y < Math.min(height, (ry + 1) * REGION); y++) {
        for (let x = rx * REGION; x < Math.min(width, (rx + 1) * REGION); x++) {
          const v = gray[y * width + x];
          sum += v; count++;
          if (v < min) min = v;
          if (v > max) max = v;
        }
      }
      let average = sum / count;
      if (max - min <= MIN_DYNAMIC) {
        /* zone uniforme : on la suppose claire, sauf si ses voisines déjà traitées disent le contraire */
        average = min / 2;
        if (ry > 0 && rx > 0) {
          const neighbours = (black[(ry - 1) * cols + rx] + 2 * black[ry * cols + rx - 1] + black[(ry - 1) * cols + rx - 1]) / 4;
          if (min < neighbours) average = neighbours;
        }
      }
      black[ry * cols + rx] = average;
    }
  }
  const data = new Uint8Array(width * height);
  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      const cx = Math.min(Math.max(rx, 2), Math.max(cols - 3, 0)), cy = Math.min(Math.max(ry, 2), Math.max(rows - 3, 0));
      let sum = 0, n = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const yy = cy + dy, xx = cx + dx;
        if (yy >= 0 && yy < rows && xx >= 0 && xx < cols) { sum += black[yy * cols + xx]; n++; }
      }
      const threshold = sum / n;
      for (let y = ry * REGION; y < Math.min(height, (ry + 1) * REGION); y++) {
        for (let x = rx * REGION; x < Math.min(width, (rx + 1) * REGION); x++) {
          const dark = gray[y * width + x] <= threshold;
          data[y * width + x] = dark !== invert ? 1 : 0;
        }
      }
    }
  }
  return { width, height, data };
}

/* ------------------------------------------------------------ recherche des repères */

function findFinders(img) {
  const { width, height, data } = img;
  const at = (x, y) => (x >= 0 && x < width && y >= 0 && y < height ? data[y * width + x] : 0);
  const candidates = [];
  const ratioOk = c => {
    const total = c[0] + c[1] + c[2] + c[3] + c[4];
    if (total < 7 || !c[0] || !c[1] || !c[2] || !c[3] || !c[4]) return false;
    const m = total / 7, maxVar = m / 1.5;
    return Math.abs(m - c[0]) < maxVar && Math.abs(m - c[1]) < maxVar && Math.abs(3 * m - c[2]) < 3 * maxVar && Math.abs(m - c[3]) < maxVar && Math.abs(m - c[4]) < maxVar;
  };
  /* Vérifie le motif le long d'une droite passant par (x, y) ; renvoie le centre affiné et la taille. */
  const crossCheck = (x, y, dx, dy, maxCount) => {
    const c = [0, 0, 0, 0, 0];
    let i = 0;
    while (at(x - i * dx, y - i * dy) && c[2] <= maxCount) { c[2]++; i++; }
    if (!c[2] || c[2] > maxCount) return null;
    while (!at(x - i * dx, y - i * dy) && c[1] <= maxCount && inside(x - i * dx, y - i * dy)) { c[1]++; i++; }
    if (!c[1] || c[1] > maxCount) return null;
    while (at(x - i * dx, y - i * dy) && c[0] <= maxCount) { c[0]++; i++; }
    if (!c[0] || c[0] > maxCount) return null;
    let j = 1;
    while (at(x + j * dx, y + j * dy) && c[2] <= maxCount) { c[2]++; j++; }
    if (c[2] > maxCount) return null;
    while (!at(x + j * dx, y + j * dy) && c[3] <= maxCount && inside(x + j * dx, y + j * dy)) { c[3]++; j++; }
    if (!c[3] || c[3] > maxCount) return null;
    while (at(x + j * dx, y + j * dy) && c[4] <= maxCount) { c[4]++; j++; }
    if (!c[4] || c[4] > maxCount) return null;
    if (!ratioOk(c)) return null;
    const total = c[0] + c[1] + c[2] + c[3] + c[4];
    const end = j;                                      // premier point après le motif
    return { center: (end - c[4] - c[3]) - c[2] / 2 - 0, offsetEnd: end, total };
  };
  const inside = (x, y) => x >= 0 && x < width && y >= 0 && y < height;

  for (let y = 0; y < height; y++) {
    const c = [0, 0, 0, 0, 0];
    let state = 0;
    for (let x = 0; x <= width; x++) {
      const dark = x < width ? data[y * width + x] : 0;
      if (dark) {
        if (state % 2 === 1) state++;
        c[state]++;
      } else if (state % 2 === 1) c[state]++;
      else if (state === 4) {
        if (ratioOk(c)) {
          const total = c[0] + c[1] + c[2] + c[3] + c[4];
          const cx = Math.floor(x - c[4] - c[3] - c[2] / 2);
          /* confirmation verticale, puis horizontale sur la ligne affinée */
          const v = crossCheck(cx, y, 0, 1, c[2] * 2);
          if (v) {
            const cy = y + v.center;
            const hcheck = crossCheck(cx, Math.round(cy), 1, 0, c[2] * 2);
            if (hcheck) {
              const fx = cx + hcheck.center, fy = cy, size = (total + v.total + hcheck.total) / 21;
              let merged = false;
              for (const k of candidates) {
                if (Math.abs(k.x - fx) <= k.size * 1.5 && Math.abs(k.y - fy) <= k.size * 1.5 && Math.abs(k.size - size) <= Math.max(1, k.size)) {
                  k.x = (k.x * k.count + fx) / (k.count + 1); k.y = (k.y * k.count + fy) / (k.count + 1);
                  k.size = (k.size * k.count + size) / (k.count + 1); k.count++; merged = true; break;
                }
              }
              if (!merged) candidates.push({ x: fx, y: fy, size, count: 1 });
            }
          }
        }
        c[0] = c[2]; c[1] = c[3]; c[2] = c[4]; c[3] = 1; c[4] = 0; state = 3;
      } else { state++; c[state]++; }
    }
  }
  return candidates;
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Classe les trios de repères du plus plausible au moins plausible. */
function rankTriples(candidates) {
  const list = candidates.filter(c => c.count >= 2).sort((a, b) => b.count - a.count).slice(0, 12);
  const pool = list.length >= 3 ? list : candidates.slice().sort((a, b) => b.count - a.count).slice(0, 12);
  const triples = [];
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) for (let k = j + 1; k < pool.length; k++) {
    const p = [pool[i], pool[j], pool[k]];
    const d = [dist(p[0], p[1]), dist(p[1], p[2]), dist(p[0], p[2])];
    /* le plus long côté est la diagonale : son sommet opposé est le coin haut gauche */
    let tl, a, b;
    if (d[0] >= d[1] && d[0] >= d[2]) { tl = p[2]; a = p[0]; b = p[1]; }
    else if (d[1] >= d[0] && d[1] >= d[2]) { tl = p[0]; a = p[1]; b = p[2]; }
    else { tl = p[1]; a = p[0]; b = p[2]; }
    const cross = (a.x - tl.x) * (b.y - tl.y) - (a.y - tl.y) * (b.x - tl.x);
    const tr = cross > 0 ? a : b, bl = cross > 0 ? b : a;
    const s1 = dist(tl, tr), s2 = dist(tl, bl), hyp = dist(tr, bl);
    const avg = (p[0].size + p[1].size + p[2].size) / 3;
    const sizeSpread = (Math.max(p[0].size, p[1].size, p[2].size) - Math.min(p[0].size, p[1].size, p[2].size)) / avg;
    const shape = Math.abs(s1 - s2) / Math.max(s1, s2) + Math.abs(hyp - Math.SQRT2 * (s1 + s2) / 2) / hyp;
    if (sizeSpread > 0.8 || shape > 0.6 || (s1 + s2) / 2 / avg < 8) continue;
    triples.push({ tl, tr, bl, moduleSize: avg, score: sizeSpread + shape * 2 });
  }
  return triples.sort((x, y) => x.score - y.score).slice(0, 6);
}

/* Repère d'alignement : un point sombre entouré d'un anneau clair, cherché près de la position attendue. */
function findAlignment(img, ex, ey, moduleSize) {
  const { width, height, data } = img;
  const at = (x, y) => (x >= 0 && x < width && y >= 0 && y < height ? data[y * width + x] : -1);
  let best = null;
  for (const span of [5, 9, 15]) {
    const r = Math.ceil(span * moduleSize);
    const x0 = Math.max(0, Math.floor(ex - r)), x1 = Math.min(width - 1, Math.ceil(ex + r));
    const y0 = Math.max(0, Math.floor(ey - r)), y1 = Math.min(height - 1, Math.ceil(ey + r));
    for (let y = y0; y <= y1; y++) {
      let x = x0;
      while (x <= x1) {
        if (data[y * width + x] !== 1) { x++; continue; }
        let end = x;
        while (end <= x1 && data[y * width + end] === 1) end++;
        const run = end - x;
        if (run >= moduleSize * 0.5 && run <= moduleSize * 1.6) {
          const cx = x + run / 2;
          const measure = (dx, dy) => {
            let n = 0, k = 1, light = 0;
            const xi = Math.round(cx), yi = y;
            while (at(xi + k * dx, yi + k * dy) === 1 && n < moduleSize * 2) { n++; k++; }
            while (at(xi + k * dx, yi + k * dy) === 0 && light < moduleSize * 2) { light++; k++; }
            return { dark: n, light, closed: at(xi + k * dx, yi + k * dy) === 1 };
          };
          const up = measure(0, -1), down = measure(0, 1), left = measure(-1, 0), right = measure(1, 0);
          const vdark = up.dark + down.dark + 1;
          const okLight = m => m.light >= moduleSize * 0.5 && m.light <= moduleSize * 1.6 && m.closed;
          if (vdark >= moduleSize * 0.5 && vdark <= moduleSize * 1.6 && okLight(up) && okLight(down) && okLight(left) && okLight(right)) {
            const cy = y + (down.dark - up.dark) / 2;
            const d = Math.hypot(cx - ex, cy - ey);
            if (!best || d < best.d) best = { x: cx, y: cy + 0.5, d };
          }
        }
        x = end;
      }
    }
    if (best) return best;
  }
  return null;
}

/* Transformation de perspective : carré (en modules) -> quadrilatère (en pixels). */
function squareToQuad(p1, p2, p3, p4) {
  const dx3 = p1.x - p2.x + p3.x - p4.x, dy3 = p1.y - p2.y + p3.y - p4.y;
  if (dx3 === 0 && dy3 === 0) return [p2.x - p1.x, p2.y - p1.y, 0, p3.x - p2.x, p3.y - p2.y, 0, p1.x, p1.y, 1];
  const dx1 = p2.x - p3.x, dx2 = p4.x - p3.x, dy1 = p2.y - p3.y, dy2 = p4.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1;
  const a13 = (dx3 * dy2 - dx2 * dy3) / den, a23 = (dx1 * dy3 - dx3 * dy1) / den;
  return [p2.x - p1.x + a13 * p2.x, p2.y - p1.y + a13 * p2.y, a13, p4.x - p1.x + a23 * p4.x, p4.y - p1.y + a23 * p4.y, a23, p1.x, p1.y, 1];
}
function adjoint(m) {
  return [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
}
function multiply(a, b) {
  const r = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return r;
}

function extract(img, t, dimension, align, corner) {
  const { tl, tr, bl } = t;
  const far = dimension - 3.5;
  let br, brModule;
  if (align) { br = align; brModule = dimension - 6.5; }
  else { br = corner || { x: tr.x - tl.x + bl.x, y: tr.y - tl.y + bl.y }; brModule = far; }
  const src = squareToQuad({ x: 3.5, y: 3.5 }, { x: far, y: 3.5 }, { x: brModule, y: brModule }, { x: 3.5, y: far });
  const dst = squareToQuad(tl, tr, br, bl);
  const m = multiply(adjoint(src), dst);                 // (x, y, 1) * m
  const modules = new Uint8Array(dimension * dimension);
  for (let y = 0; y < dimension; y++) {
    for (let x = 0; x < dimension; x++) {
      const sx = x + 0.5, sy = y + 0.5;
      const den = m[2] * sx + m[5] * sy + m[8];
      const px = Math.floor((m[0] * sx + m[3] * sy + m[6]) / den), py = Math.floor((m[1] * sx + m[4] * sy + m[7]) / den);
      if (px >= 0 && px < img.width && py >= 0 && py < img.height) modules[y * dimension + x] = img.data[py * img.width + px];
    }
  }
  return modules;
}

/* Longueur, le long d'une droite, entre le centre d'un repère et son bord extérieur (3,5 modules). */
function runFromCenter(img, from, toward) {
  const d = Math.hypot(toward.x - from.x, toward.y - from.y);
  if (!d) return NaN;
  const ux = (toward.x - from.x) / d, uy = (toward.y - from.y) / d;
  const at = k => {
    const x = Math.round(from.x + ux * k), y = Math.round(from.y + uy * k);
    return x >= 0 && x < img.width && y >= 0 && y < img.height ? img.data[y * img.width + x] : 0;
  };
  let state = 0;                                     // 0 : centre sombre, 1 : anneau clair, 2 : anneau sombre
  for (let k = 0; k < d * 2; k += 0.5) {
    const dark = at(k);
    if (state === 0 && !dark) state = 1;
    else if (state === 1 && dark) state = 2;
    else if (state === 2 && !dark) return k;
  }
  return NaN;
}
/* Taille d'un module mesurée dans la direction des autres repères : juste même si l'image est tournée. */
function measureModuleSize(img, t) {
  const runs = [];
  for (const [a, b] of [[t.tl, t.tr], [t.tr, t.tl], [t.tl, t.bl], [t.bl, t.tl]]) {
    const forward = runFromCenter(img, a, b);
    const backward = runFromCenter(img, a, { x: 2 * a.x - b.x, y: 2 * a.y - b.y });
    if (forward > 0 && backward > 0) runs.push((forward + backward) / 7);
  }
  if (!runs.length) return t.moduleSize;
  runs.sort((x, y) => x - y);
  return runs[Math.floor(runs.length / 2)];
}

/* Décalages du quatrième coin à essayer, en modules, triés par distance (rayon de 4 modules, pas de 0,5). */
const CORNER_OFFSETS = [];
for (let dy = -4; dy <= 4; dy += 0.5) for (let dx = -4; dx <= 4; dx += 0.5) if (dx || dy) CORNER_OFFSETS.push([dx, dy]);
CORNER_OFFSETS.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));

function tryTriple(img, t0) {
  const t = { ...t0, moduleSize: measureModuleSize(img, t0) };
  const top = dist(t.tl, t.tr) / t.moduleSize, left = dist(t.tl, t.bl) / t.moduleSize;
  const estimate = Math.round((top + left) / 2) + 7;
  const base = estimate - ((estimate - 17) % 4 + 4) % 4;      // dimension valide juste en dessous
  const tried = new Set();
  for (const dimension of [Math.round((estimate - 17) / 4) * 4 + 17, base, base + 4, base - 4]) {
    if (dimension < 21 || dimension > 177 || tried.has(dimension)) continue;
    tried.add(dimension);
    const options = [null];
    if (dimension > 21) {
      const brx = t.tr.x - t.tl.x + t.bl.x, bry = t.tr.y - t.tl.y + t.bl.y;
      const k = 1 - 3 / (dimension - 7);
      const a = findAlignment(img, t.tl.x + k * (brx - t.tl.x), t.tl.y + k * (bry - t.tl.y), t.moduleSize);
      if (a) options.unshift(a);
    }
    const estimate = { x: t.tr.x - t.tl.x + t.bl.x, y: t.tr.y - t.tl.y + t.bl.y };
    const located = (result, br) => ({ ...result, location: { topLeft: t.tl, topRight: t.tr, bottomLeft: t.bl, bottomRightHint: br, moduleSize: t.moduleSize } });
    for (const align of options) {
      const result = decodeMatrix(extract(img, t, dimension, align), dimension);
      if (result) return located(result, align || estimate);
    }
    /* Vue en biais sans repère d'alignement utilisable : le quatrième coin n'est pas là où trois points le
       prédisent. On l'essaie autour de sa position estimée, du plus proche au plus lointain. Les codes
       correcteurs garantissent qu'une mauvaise position ne donne pas un faux texte. */
    if (dimension <= 45) {
      for (const [dx, dy] of CORNER_OFFSETS) {
        const corner = { x: estimate.x + dx * t.moduleSize, y: estimate.y + dy * t.moduleSize };
        const result = decodeMatrix(extract(img, t, dimension, null, corner), dimension);
        if (result) return located(result, corner);
      }
    }
  }
  return null;
}

/** Les quatre coins d'un code lu (le quatrième est estimé), en pixels de l'image analysée. */
export function cornersOf(result) {
  const l = result && result.location;
  if (!l) return null;
  const br = { x: l.topRight.x - l.topLeft.x + l.bottomLeft.x, y: l.topRight.y - l.topLeft.y + l.bottomLeft.y };
  return [l.topLeft, l.topRight, br, l.bottomLeft];
}
/**
 * Tous les QR codes d'une image (une affiche, une page de billets) : après chaque lecture, la zone du code trouvé est
 * recouverte de blanc et l'on cherche de nouveau.
 * @returns {object[]} codes lus, dans l'ordre de découverte (tableau vide si aucun)
 */
export function decodeAll(rgba, width, height, max = 6) {
  const work = new Uint8ClampedArray(rgba);
  const found = [];
  for (let n = 0; n < max; n++) {
    const r = decodeImage(work, width, height);
    if (!r) break;
    found.push(r);
    const c = cornersOf(r);
    if (!c) break;
    const pad = (r.location.moduleSize || 4) * 6;
    const x0 = Math.max(0, Math.floor(Math.min(...c.map(p => p.x)) - pad)), x1 = Math.min(width - 1, Math.ceil(Math.max(...c.map(p => p.x)) + pad));
    const y0 = Math.max(0, Math.floor(Math.min(...c.map(p => p.y)) - pad)), y1 = Math.min(height - 1, Math.ceil(Math.max(...c.map(p => p.y)) + pad));
    const fill = r.inverted ? 0 : 255;   // code clair sur fond sombre : on recouvre de sombre
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * width + x) * 4; work[i] = work[i + 1] = work[i + 2] = fill; work[i + 3] = 255; }
  }
  return found;
}

/**
 * Cherche et lit un QR code dans une image.
 * @param {Uint8ClampedArray|Uint8Array} rgba pixels RGBA
 * @returns {object|null} texte lu et détails, ou null
 */
export function decodeImage(rgba, width, height) {
  for (const invert of [false, true]) {
    const img = binarize(rgba, width, height, invert);
    const triples = rankTriples(findFinders(img));
    for (const t of triples) {
      const result = tryTriple(img, t);
      if (result) return { ...result, inverted: invert };
    }
  }
  return null;
}
