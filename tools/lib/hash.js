/* Empreintes (hachage) de fichiers et de textes, sans bibliothèque.
   - SHA-1, SHA-256, SHA-384, SHA-512 : WebCrypto pour un tampon en mémoire (rapide, natif).
   - Pour les GROS fichiers, WebCrypto ne sait pas hacher en flux (il faut tout le fichier en mémoire) : on a donc
     réécrit chaque algorithme à la main en version incrémentale (createHasher), ce qui permet de lire un fichier par
     tranches de 4 Mo sans limite de taille. Les essais vérifient que les deux voies donnent la même empreinte.
   - MD5 et CRC32 n'existent pas dans WebCrypto : écrits à la main. MD5 et SHA-1 ne protègent plus contre une
     falsification volontaire (collisions connues) ; ils restent utiles pour comparer avec une somme publiée.
   Tout est testable avec Node (globalThis.crypto). */

export const ALGOS = ['sha256', 'sha1', 'sha512', 'sha384', 'md5', 'crc32', 'sha3_256', 'sha3_512'];
/** Longueur en caractères hexadécimaux de chaque empreinte. */
export const HEX_LENGTH = { crc32: 8, md5: 32, sha1: 40, sha256: 64, sha384: 96, sha512: 128, sha3_256: 64, sha3_512: 128 };
/** Algorithmes à ne plus utiliser pour la sécurité (collisions connues). */
export const WEAK = new Set(['md5', 'sha1', 'crc32']);
export const CHUNK = 4 * 1024 * 1024;

const enc = new TextEncoder();
const toHex = bytes => { let s = ''; for (let i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16); return s; };
const fromHex = hex => { const out = new Uint8Array(hex.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16); return out; };
export { toHex, fromHex };

/* ---------------------------------------------------------------- CRC32 */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32Hasher() {
  let crc = 0xFFFFFFFF;
  return {
    update(bytes) { for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8); return this; },
    digest() { const v = (crc ^ 0xFFFFFFFF) >>> 0; return v.toString(16).padStart(8, '0'); }
  };
}

/* ------------------------------------------------- socle Merkle-Damgård (MD5, SHA-1, SHA-256, SHA-512) */
/** @param {number} blockSize 64 ou 128 ; @param {function} compress (state, block DataView, offset) ; @param {boolean} littleEndian longueur en petit-boutien (MD5) ; @param {number} lenBytes 8 ou 16 */
function mdHasher({ blockSize, init, compress, finish, littleEndian = false, lenBytes = 8 }) {
  const state = init();
  const buf = new Uint8Array(blockSize);
  let bufLen = 0, totalLo = 0, totalHi = 0;   // longueur totale en octets (jusqu'à 2^53)
  return {
    update(bytes) {
      let i = 0;
      const n = bytes.length;
      totalLo += n; if (totalLo >= 0x100000000) { totalHi += Math.floor(totalLo / 0x100000000); totalLo = totalLo % 0x100000000; }
      if (bufLen) {
        const take = Math.min(blockSize - bufLen, n);
        buf.set(bytes.subarray(0, take), bufLen); bufLen += take; i = take;
        if (bufLen === blockSize) { compress(state, new DataView(buf.buffer), 0); bufLen = 0; } else return this;
      }
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (; i + blockSize <= n; i += blockSize) compress(state, dv, i);
      if (i < n) { buf.set(bytes.subarray(i)); bufLen = n - i; }
      return this;
    },
    digest() {
      const bitsLo = (totalLo * 8) % 0x100000000, bitsHi = totalHi * 8 + Math.floor(totalLo * 8 / 0x100000000);
      const padLen = ((bufLen + 1 + lenBytes + blockSize - 1) & ~(blockSize - 1)) >>> 0;
      const pad = new Uint8Array(padLen === 0 ? blockSize : padLen);
      pad.set(buf.subarray(0, bufLen)); pad[bufLen] = 0x80;
      const dv = new DataView(pad.buffer);
      if (littleEndian) { dv.setUint32(pad.length - 8, bitsLo, true); dv.setUint32(pad.length - 4, bitsHi, true); }
      else { dv.setUint32(pad.length - 4, bitsLo, false); dv.setUint32(pad.length - 8, bitsHi, false); }   // les octets au-delà (SHA-512) restent à zéro
      for (let i = 0; i < pad.length; i += blockSize) compress(state, dv, i);
      return finish(state);
    }
  };
}

/* ---------------------------------------------------------------- MD5 */
const MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const MD5_K = new Uint32Array(64); for (let i = 0; i < 64; i++) MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000);
function md5Hasher() {
  return mdHasher({
    blockSize: 64, littleEndian: true,
    init: () => new Uint32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]),
    compress(st, dv, off) {
      const M = new Uint32Array(16); for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
      let a = st[0], b = st[1], c = st[2], d = st[3];
      for (let i = 0; i < 64; i++) {
        let f, g;
        if (i < 16) { f = (b & c) | (~b & d); g = i; } else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; } else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; } else { f = c ^ (b | ~d); g = (7 * i) % 16; }
        const tmp = d; d = c; c = b;
        const x = (a + f + MD5_K[i] + M[g]) >>> 0;
        b = (b + ((x << MD5_S[i]) | (x >>> (32 - MD5_S[i])))) >>> 0;
        a = tmp;
      }
      st[0] = (st[0] + a) >>> 0; st[1] = (st[1] + b) >>> 0; st[2] = (st[2] + c) >>> 0; st[3] = (st[3] + d) >>> 0;
    },
    finish(st) { const out = new Uint8Array(16); const dv = new DataView(out.buffer); for (let i = 0; i < 4; i++) dv.setUint32(i * 4, st[i], true); return toHex(out); }
  });
}

/* ---------------------------------------------------------------- SHA-1 */
function sha1Hasher() {
  const W = new Uint32Array(80);
  return mdHasher({
    blockSize: 64,
    init: () => new Uint32Array([0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0]),
    compress(st, dv, off) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 80; i++) { const x = W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16]; W[i] = (x << 1) | (x >>> 31); }
      let a = st[0], b = st[1], c = st[2], d = st[3], e = st[4];
      for (let i = 0; i < 80; i++) {
        let f, k;
        if (i < 20) { f = (b & c) | (~b & d); k = 0x5A827999; } else if (i < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; } else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; } else { f = b ^ c ^ d; k = 0xCA62C1D6; }
        const t = (((a << 5) | (a >>> 27)) + f + e + k + W[i]) >>> 0;
        e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t;
      }
      st[0] = (st[0] + a) >>> 0; st[1] = (st[1] + b) >>> 0; st[2] = (st[2] + c) >>> 0; st[3] = (st[3] + d) >>> 0; st[4] = (st[4] + e) >>> 0;
    },
    finish(st) { const out = new Uint8Array(20); const dv = new DataView(out.buffer); for (let i = 0; i < 5; i++) dv.setUint32(i * 4, st[i], false); return toHex(out); }
  });
}

/* ---------------------------------------------------------------- SHA-256 */
const K256 = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
function sha256Hasher() {
  const W = new Uint32Array(64);
  return mdHasher({
    blockSize: 64,
    init: () => new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]),
    compress(st, dv, off) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const x = W[i - 15], y = W[i - 2];
        const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let a = st[0], b = st[1], c = st[2], d = st[3], e = st[4], f = st[5], g = st[6], hh = st[7];
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K256[i] + W[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      st[0] = (st[0] + a) >>> 0; st[1] = (st[1] + b) >>> 0; st[2] = (st[2] + c) >>> 0; st[3] = (st[3] + d) >>> 0;
      st[4] = (st[4] + e) >>> 0; st[5] = (st[5] + f) >>> 0; st[6] = (st[6] + g) >>> 0; st[7] = (st[7] + hh) >>> 0;
    },
    finish(st) { const out = new Uint8Array(32); const dv = new DataView(out.buffer); for (let i = 0; i < 8; i++) dv.setUint32(i * 4, st[i], false); return toHex(out); }
  });
}

/* ---------------------------------------------------------------- SHA-512 / SHA-384 (mots de 64 bits en paires de 32 bits) */
const K512 = [
  '428a2f98d728ae22', '7137449123ef65cd', 'b5c0fbcfec4d3b2f', 'e9b5dba58189dbbc', '3956c25bf348b538', '59f111f1b605d019', '923f82a4af194f9b', 'ab1c5ed5da6d8118', 'd807aa98a3030242', '12835b0145706fbe', '243185be4ee4b28c', '550c7dc3d5ffb4e2', '72be5d74f27b896f', '80deb1fe3b1696b1', '9bdc06a725c71235', 'c19bf174cf692694',
  'e49b69c19ef14ad2', 'efbe4786384f25e3', '0fc19dc68b8cd5b5', '240ca1cc77ac9c65', '2de92c6f592b0275', '4a7484aa6ea6e483', '5cb0a9dcbd41fbd4', '76f988da831153b5', '983e5152ee66dfab', 'a831c66d2db43210', 'b00327c898fb213f', 'bf597fc7beef0ee4', 'c6e00bf33da88fc2', 'd5a79147930aa725', '06ca6351e003826f', '142929670a0e6e70',
  '27b70a8546d22ffc', '2e1b21385c26c926', '4d2c6dfc5ac42aed', '53380d139d95b3df', '650a73548baf63de', '766a0abb3c77b2a8', '81c2c92e47edaee6', '92722c851482353b', 'a2bfe8a14cf10364', 'a81a664bbc423001', 'c24b8b70d0f89791', 'c76c51a30654be30', 'd192e819d6ef5218', 'd69906245565a910', 'f40e35855771202a', '106aa07032bbd1b8',
  '19a4c116b8d2d0c8', '1e376c085141ab53', '2748774cdf8eeb99', '34b0bcb5e19b48a8', '391c0cb3c5c95a63', '4ed8aa4ae3418acb', '5b9cca4f7763e373', '682e6ff3d6b2b8a3', '748f82ee5defb2fc', '78a5636f43172f60', '84c87814a1f0ab72', '8cc702081a6439ec', '90befffa23631e28', 'a4506cebde82bde9', 'bef9a3f7b2c67915', 'c67178f2e372532b',
  'ca273eceea26619c', 'd186b8c721c0c207', 'eada7dd6cde0eb1e', 'f57d4f7fee6ed178', '06f067aa72176fba', '0a637dc5a2c898a6', '113f9804bef90dae', '1b710b35131c471b', '28db77f523047d84', '32caab7b40c72493', '3c9ebe0a15c9bebc', '431d67c49c100d4c', '4cc5d4becb3e42b6', '597f299cfc657e2a', '5fcb6fab3ad6faec', '6c44198c4a475817'
];
const K512H = new Uint32Array(80), K512L = new Uint32Array(80);
K512.forEach((k, i) => { K512H[i] = parseInt(k.slice(0, 8), 16); K512L[i] = parseInt(k.slice(8), 16); });
const IV512 = ['6a09e667f3bcc908', 'bb67ae8584caa73b', '3c6ef372fe94f82b', 'a54ff53a5f1d36f1', '510e527fade682d1', '9b05688c2b3e6c1f', '1f83d9abfb41bd6b', '5be0cd19137e2179'];
const IV384 = ['cbbb9d5dc1059ed8', '629a292a367cd507', '9159015a3070dd17', '152fecd8f70e5939', '67332667ffc00b31', '8eb44a8768581511', 'db0c2e0d64f98fa7', '47b5481dbefa4fa4'];
function sha512Family(iv, outWords) {
  const WH = new Uint32Array(80), WL = new Uint32Array(80);
  return mdHasher({
    blockSize: 128, lenBytes: 16,
    init: () => { const st = new Uint32Array(16); iv.forEach((v, i) => { st[i * 2] = parseInt(v.slice(0, 8), 16); st[i * 2 + 1] = parseInt(v.slice(8), 16); }); return st; },
    compress(st, dv, off) {
      for (let i = 0; i < 16; i++) { WH[i] = dv.getUint32(off + i * 8, false); WL[i] = dv.getUint32(off + i * 8 + 4, false); }
      for (let i = 16; i < 80; i++) {
        // s0 = rotr1 ^ rotr8 ^ shr7 de W[i-15]
        let xh = WH[i - 15], xl = WL[i - 15];
        const s0h = ((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7);
        const s0l = ((xl >>> 1) | (xh << 31)) ^ ((xl >>> 8) | (xh << 24)) ^ ((xl >>> 7) | (xh << 25));
        // s1 = rotr19 ^ rotr61 ^ shr6 de W[i-2]
        xh = WH[i - 2]; xl = WL[i - 2];
        const s1h = ((xh >>> 19) | (xl << 13)) ^ ((xl >>> 29) | (xh << 3)) ^ (xh >>> 6);
        const s1l = ((xl >>> 19) | (xh << 13)) ^ ((xh >>> 29) | (xl << 3)) ^ ((xl >>> 6) | (xh << 26));
        const lo = (WL[i - 16] >>> 0) + (s0l >>> 0) + (WL[i - 7] >>> 0) + (s1l >>> 0);
        WL[i] = lo >>> 0;
        WH[i] = (WH[i - 16] + s0h + WH[i - 7] + s1h + Math.floor(lo / 0x100000000)) >>> 0;
      }
      let ah = st[0], al = st[1], bh = st[2], bl = st[3], ch = st[4], cl = st[5], dh = st[6], dl = st[7], eh = st[8], el = st[9], fh = st[10], fl = st[11], gh = st[12], gl = st[13], hh = st[14], hl = st[15];
      for (let i = 0; i < 80; i++) {
        // S1 = rotr14 ^ rotr18 ^ rotr41 de e
        const S1h = ((eh >>> 14) | (el << 18)) ^ ((eh >>> 18) | (el << 14)) ^ ((el >>> 9) | (eh << 23));
        const S1l = ((el >>> 14) | (eh << 18)) ^ ((el >>> 18) | (eh << 14)) ^ ((eh >>> 9) | (el << 23));
        const chh = (eh & fh) ^ (~eh & gh), chl = (el & fl) ^ (~el & gl);
        let lo = (hl >>> 0) + (S1l >>> 0) + (chl >>> 0) + K512L[i] + (WL[i] >>> 0);
        const t1l = lo >>> 0;
        const t1h = (hh + S1h + chh + K512H[i] + WH[i] + Math.floor(lo / 0x100000000)) >>> 0;
        // S0 = rotr28 ^ rotr34 ^ rotr39 de a
        const S0h = ((ah >>> 28) | (al << 4)) ^ ((al >>> 2) | (ah << 30)) ^ ((al >>> 7) | (ah << 25));
        const S0l = ((al >>> 28) | (ah << 4)) ^ ((ah >>> 2) | (al << 30)) ^ ((ah >>> 7) | (al << 25));
        const majh = (ah & bh) ^ (ah & ch) ^ (bh & ch), majl = (al & bl) ^ (al & cl) ^ (bl & cl);
        lo = (S0l >>> 0) + (majl >>> 0);
        const t2l = lo >>> 0, t2h = (S0h + majh + Math.floor(lo / 0x100000000)) >>> 0;
        hh = gh; hl = gl; gh = fh; gl = fl; fh = eh; fl = el;
        lo = (dl >>> 0) + t1l; el = lo >>> 0; eh = (dh + t1h + Math.floor(lo / 0x100000000)) >>> 0;
        dh = ch; dl = cl; ch = bh; cl = bl; bh = ah; bl = al;
        lo = t1l + t2l; al = lo >>> 0; ah = (t1h + t2h + Math.floor(lo / 0x100000000)) >>> 0;
      }
      const add = (i, h, l) => { const lo = (st[i + 1] >>> 0) + (l >>> 0); st[i + 1] = lo >>> 0; st[i] = (st[i] + h + Math.floor(lo / 0x100000000)) >>> 0; };
      add(0, ah, al); add(2, bh, bl); add(4, ch, cl); add(6, dh, dl); add(8, eh, el); add(10, fh, fl); add(12, gh, gl); add(14, hh, hl);
    },
    finish(st) { const out = new Uint8Array(outWords * 8); const dv = new DataView(out.buffer); for (let i = 0; i < outWords; i++) { dv.setUint32(i * 8, st[i * 2], false); dv.setUint32(i * 8 + 4, st[i * 2 + 1], false); } return toHex(out); }
  });
}

/** Hacheur incrémental : { update(Uint8Array), digest() → hex }. */
/* ---------------------------------------------------------------- SHA-3 (Keccak-f[1600], construction en éponge, FIPS 202)
   Les 25 mots de 64 bits de l'état sont des BigInt : simple et exact, mais plus lent que les autres algorithmes. */
const KECCAK_RC = [0x0000000000000001n, 0x0000000000008082n, 0x800000000000808An, 0x8000000080008000n, 0x000000000000808Bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008An, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000An, 0x000000008000808Bn, 0x800000000000008Bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800An, 0x800000008000000An, 0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n];
const KECCAK_ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14].map(BigInt);
const M64 = (1n << 64n) - 1n;
const rotl64 = (x, n) => (n === 0n ? x : ((x << n) | (x >> (64n - n))) & M64);
function keccakF(A) {
  const C = new Array(5), B = new Array(25);
  for (let round = 0; round < 24; round++) {
    for (let x = 0; x < 5; x++) C[x] = A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20];
    for (let x = 0; x < 5; x++) { const D = C[(x + 4) % 5] ^ rotl64(C[(x + 1) % 5], 1n); for (let y = 0; y < 25; y += 5) A[x + y] ^= D; }
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl64(A[x + 5 * y], KECCAK_ROT[x + 5 * y]);
    for (let y = 0; y < 25; y += 5) for (let x = 0; x < 5; x++) A[x + y] = B[x + y] ^ ((~B[(x + 1) % 5 + y] & M64) & B[(x + 2) % 5 + y]);
    A[0] ^= KECCAK_RC[round];
  }
}
function sha3Hasher(bits) {
  const rate = 200 - bits / 4;                       // octets absorbés par tour : 136 pour SHA3-256, 72 pour SHA3-512
  const A = new Array(25).fill(0n);
  const buf = new Uint8Array(rate);
  let used = 0;
  const absorb = () => {
    for (let i = 0; i < rate / 8; i++) { let lane = 0n; for (let b = 7; b >= 0; b--) lane = (lane << 8n) | BigInt(buf[i * 8 + b]); A[i] ^= lane; }
    keccakF(A); used = 0;
  };
  const api = {
    update(bytes) {
      let at = 0;
      while (at < bytes.length) { const n = Math.min(rate - used, bytes.length - at); buf.set(bytes.subarray(at, at + n), used); used += n; at += n; if (used === rate) absorb(); }
      return api;
    },
    digest() {
      buf.fill(0, used); buf[used] = 0x06; buf[rate - 1] |= 0x80; absorb();
      const out = new Uint8Array(bits / 8);
      for (let i = 0; i < out.length; i++) out[i] = Number((A[i >> 3] >> BigInt(8 * (i & 7))) & 0xFFn);
      return toHex(out);
    }
  };
  return api;
}

export function createHasher(algo) {
  switch (algo) {
    case 'sha3_256': return sha3Hasher(256);
    case 'sha3_512': return sha3Hasher(512);
    case 'md5': return md5Hasher();
    case 'sha1': return sha1Hasher();
    case 'sha256': return sha256Hasher();
    case 'sha384': return sha512Family(IV384, 6);
    case 'sha512': return sha512Family(IV512, 8);
    case 'crc32': return crc32Hasher();
    default: throw new Error('algo');
  }
}

const SUBTLE_NAMES = { sha1: 'SHA-1', sha256: 'SHA-256', sha384: 'SHA-384', sha512: 'SHA-512' };
const subtle = globalThis.crypto && globalThis.crypto.subtle;

/** Empreinte hex d'un tampon : WebCrypto quand il sait faire (SHA-*), sinon notre version. */
export async function hashBytes(bytes, algo) {
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
  if (SUBTLE_NAMES[algo] && subtle) {
    try { return toHex(new Uint8Array(await subtle.digest(SUBTLE_NAMES[algo], bytes))); } catch (e) { /* tampon trop grand pour l'implémentation native : version maison */ }
  }
  return createHasher(algo).update(bytes).digest();
}
export const hashText = (text, algo) => hashBytes(enc.encode(String(text)), algo);

/** Empreintes d'un fichier (Blob) lu par tranches de 4 Mo, plusieurs algorithmes en une seule lecture.
    onProgress(fraction 0..1). Rend { algo: hex }. */
export async function hashFileStream(file, algos, onProgress) {
  const hashers = algos.map(a => [a, createHasher(a)]);
  const size = file.size;
  let read = 0;
  for (let off = 0; off < size; off += CHUNK) {
    const bytes = new Uint8Array(await file.slice(off, Math.min(off + CHUNK, size)).arrayBuffer());
    for (const [, hsh] of hashers) hsh.update(bytes);
    read += bytes.length;
    if (onProgress) await onProgress(size ? read / size : 1);
  }
  if (!size && onProgress) await onProgress(1);
  const out = {};
  for (const [a, hsh] of hashers) out[a] = hsh.digest();
  return out;
}

/** HMAC hex (sha1, sha256, sha384, sha512). La clé est un texte (utf-8) ou des octets. */
export async function hmac(bytes, key, algo = 'sha256') {
  if (!SUBTLE_NAMES[algo]) throw new Error('algo');
  const keyBytes = typeof key === 'string' ? enc.encode(key) : key;
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
  if (subtle) {
    const k = await subtle.importKey('raw', keyBytes.length ? keyBytes : new Uint8Array(1), { name: 'HMAC', hash: SUBTLE_NAMES[algo] }, false, ['sign']);
    if (keyBytes.length) return toHex(new Uint8Array(await subtle.sign('HMAC', k, bytes)));
  }
  /* clé vide (WebCrypto la refuse) ou pas de WebCrypto : HMAC classique avec notre hacheur */
  const block = algo === 'sha384' || algo === 'sha512' ? 128 : 64;
  let k = keyBytes;
  if (k.length > block) k = fromHex(createHasher(algo).update(k).digest());
  const kp = new Uint8Array(block); kp.set(k);
  const ipad = kp.map(b => b ^ 0x36), opad = kp.map(b => b ^ 0x5c);
  const inner = fromHex(createHasher(algo).update(ipad).update(bytes).digest());
  return createHasher(algo).update(opad).update(inner).digest();
}

/** Nettoie une empreinte saisie : espaces, deux-points, tirets, casse, préfixe « sha256: » ou « SHA256 = », base64 → hex. */
export function normalizeDigest(input) {
  let s = String(input || '').trim();
  /* certutil -hashfile : selon la version de Windows, l'empreinte est écrite par paires séparées d'espaces, sur une ligne
     entourée de deux lignes de texte. On prend la ligne faite seulement de paires hexadécimales. */
  const pairs = s.split(/\r?\n/).map(l => l.trim()).find(l => /^[0-9a-f]{2}(?:[ :-][0-9a-f]{2}){3,}$/i.test(l));
  if (pairs) return pairs.replace(/[^0-9a-f]/gi, '').toLowerCase();
  /* sortie sur plusieurs lignes ou en colonnes (certutil récent, Get-FileHash) : le mot hexadécimal d'une longueur connue */
  if (/[\r\n]/.test(s) || /^(Algorithm|SHA\d+|MD5)\s+\S/i.test(s)) {
    const word = s.split(/[\s:=]+/).find(w => /^[0-9a-f]+$/i.test(w) && Object.values(HEX_LENGTH).includes(w.length));
    if (word) return word.toLowerCase();
  }
  s = s.replace(/^(?:crc32|md5|sha-?1|sha-?256|sha-?384|sha-?512)\s*[:=]\s*/i, '');
  s = s.replace(/^[a-z0-9-]+\s*\(.*?\)\s*=\s*/i, '');            // forme « SHA256 (fichier) = … »
  s = s.replace(/\s+.*$/, '');                                   // « empreinte  nomdufichier » (sortie de sha256sum)
  s = s.replace(/[\s:_-]/g, '');
  if (/^[0-9a-fA-F]+$/.test(s) && s.length % 2 === 0) return s.toLowerCase();
  if (/^[A-Za-z0-9+/]+=*$/.test(s) && s.length >= 6) {
    try { const b = atob(s); const bytes = Uint8Array.from(b, c => c.charCodeAt(0)); if (HEX_LENGTH && Object.values(HEX_LENGTH).includes(bytes.length * 2)) return toHex(bytes); } catch (e) { /* pas du base64 */ }
  }
  return s.toLowerCase();
}
/** Comparaison en temps constant de deux empreintes (après nettoyage). */
export function compareDigest(a, b) {
  const x = normalizeDigest(a), y = normalizeDigest(b);
  if (!x || !y) return false;
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x.charCodeAt(i % x.length) ^ y.charCodeAt(i % y.length));
  return diff === 0;
}
/** Algorithme probable d'après la longueur hex (null si inconnue). */
export function detectAlgo(digest) {
  const len = normalizeDigest(digest).length;
  return Object.keys(HEX_LENGTH).find(a => HEX_LENGTH[a] === len) || null;
}
/** Présentation : hex (minuscules), majuscules, base64, groupé par 8. */
export function formatDigest(hex, { base64 = false, upper = false, grouped = false } = {}) {
  if (base64) return btoa(String.fromCharCode(...fromHex(hex)));
  let s = upper ? hex.toUpperCase() : hex.toLowerCase();
  if (grouped) s = s.replace(/(.{8})(?=.)/g, '$1 ');
  return s;
}
