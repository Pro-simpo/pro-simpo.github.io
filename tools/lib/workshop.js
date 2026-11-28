/* Atelier du testeur : conversions et contrôles courants (encodages, JSON, expressions régulières, comparaison,
   dates, générateurs). Moteur pur, sans DOM, testable avec Node. Rien ne quitte le navigateur. */

import { hostToUnicode } from './url-check.js';

const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
const bytesOf = s => enc.encode(String(s));
const textOf = bytes => dec.decode(bytes);

/* ---------- Base64 ---------- */
export function base64Encode(text, url = false) {
  const b = bytesOf(text);
  let bin = '';
  for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
  const s = btoa(bin);
  return url ? s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : s;
}
/** Accepte la forme standard ou URL, avec ou sans « = », avec espaces et retours à la ligne. */
export function base64Decode(text) {
  const s = String(text).replace(/[\s]/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*=*$/.test(s)) throw new Error('notBase64');
  const padded = s + '==='.slice((s.length + 3) % 4);
  let bin;
  try { bin = atob(padded); } catch (e) { throw new Error('notBase64'); }
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  try { return textOf(bytes); } catch (e) { return { bytes }; }
}
export function looksLikeBase64(text) {
  const s = String(text).replace(/\s/g, '');
  return s.length >= 8 && s.length % 4 !== 1 && /^[A-Za-z0-9+/_-]+=*$/.test(s) && /[A-Za-z]/.test(s) && /[0-9+/=_-]|[A-Z].*[a-z]|[a-z].*[A-Z]/.test(s);
}

/* ---------- Base32 (RFC 4648) : codes des applications de double authentification, noms de fichiers sûrs ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(text) {
  const b = bytesOf(text);
  let bits = 0, value = 0, out = '';
  for (const byte of b) { value = (value << 8) | byte; bits += 8; while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits) out += B32[(value << (5 - bits)) & 31];
  return out + '='.repeat((8 - (out.length % 8)) % 8);
}
export function base32Decode(text) {
  const s = String(text).replace(/[\s-]/g, '').replace(/=+$/, '').toUpperCase();
  if (!s || /[^A-Z2-7]/.test(s) || [1, 3, 6].includes(s.length % 8)) throw new Error('notBase32');
  const bytes = new Uint8Array(Math.floor(s.length * 5 / 8));
  let bits = 0, value = 0, at = 0;
  for (const c of s) { value = (value << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { bytes[at++] = (value >>> (bits - 8)) & 255; bits -= 8; } }
  try { return textOf(bytes); } catch (e) { return { bytes }; }
}

/* ---------- ROT13 : décalage de 13 lettres, le même geste code et décode ---------- */
export function rot13(text) {
  return String(text).replace(/[a-z]/gi, c => { const base = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - base + 13) % 26 + base); });
}

/* ---------- quoted-printable (corps des e-mails : « =C3=A9 » pour « é ») ---------- */
export function qpEncode(text) {
  let out = '', line = 0;
  const put = s => { if (line + s.length > 75) { out += '=\r\n'; line = 0; } out += s; line += s.length; };
  const b = bytesOf(String(text).replace(/\r\n|\r|\n/g, '\n'));
  for (let i = 0; i < b.length; i++) {
    const c = b[i];
    if (c === 10) { out += '\r\n'; line = 0; continue; }
    const endOfLine = i + 1 === b.length || b[i + 1] === 10;
    if ((c >= 33 && c <= 126 && c !== 61) || ((c === 32 || c === 9) && !endOfLine)) put(String.fromCharCode(c));
    else put('=' + c.toString(16).toUpperCase().padStart(2, '0'));
  }
  return out;
}
export function qpDecode(text) {
  /* « = » en fin de ligne : la ligne continue ; une vraie fin de ligne (CRLF dans un e-mail) redevient un simple saut */
  const s = String(text).replace(/=[ \t]*\r?\n/g, '').replace(/\r\n/g, '\n');
  if (/=(?![0-9A-Fa-f]{2})/.test(s)) throw new Error('notQp');
  const bytes = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '=') { bytes.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
    else bytes.push(...bytesOf(s[i]));
  }
  try { return textOf(Uint8Array.from(bytes)); } catch (e) { return { bytes: Uint8Array.from(bytes) }; }
}

/* ---------- punycode : la forme technique des noms de domaine accentués (société.fr = xn--socit-esab.fr) ---------- */
export function punycodeEncode(text) {
  const s = String(text).trim();
  if (!s || /[\s/]/.test(s)) throw new Error('notDomain');
  try { const h = new URL('http://' + s).hostname; if (!h) throw new Error('vide'); return h; } catch (e) { throw new Error('notDomain'); }
}
export function punycodeDecode(text) {
  const s = String(text).trim().toLowerCase();
  if (!s || /[\s/]/.test(s)) throw new Error('notDomain');
  return hostToUnicode(s);
}

/* ---------- hexadécimal ---------- */
export function hexEncode(text, sep = '') { return [...bytesOf(text)].map(b => b.toString(16).padStart(2, '0')).join(sep); }
export function hexDecode(text) {
  const s = String(text).replace(/0x/gi, '').replace(/[^0-9a-f]/gi, '');
  if (!s.length || s.length % 2) throw new Error('notHex');
  const bytes = new Uint8Array(s.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  try { return textOf(bytes); } catch (e) { return { bytes }; }
}

/* ---------- URL ---------- */
export function urlEncode(text, full = false) { return full ? encodeURI(String(text)) : encodeURIComponent(String(text)); }
export function urlDecode(text, plusAsSpace = true) {
  const s = plusAsSpace ? String(text).replace(/\+/g, ' ') : String(text);
  try { return decodeURIComponent(s); } catch (e) { throw new Error('notUrlEncoded'); }
}

/* ---------- entités HTML ---------- */
const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const HTML_NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ecirc: 'ê', ugrave: 'ù', euro: '€', laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
const LATIN1_NAMES = `nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest
Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig
agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml`.split(/\s+/);
LATIN1_NAMES.forEach((name, i) => { HTML_NAMED[name] = String.fromCharCode(160 + i); });
Object.assign(HTML_NAMED, { OElig: 'Œ', oelig: 'œ', Scaron: 'Š', scaron: 'š', Yuml: 'Ÿ', bull: '•', trade: '™', lsaquo: '‹', rsaquo: '›', sbquo: '‚', bdquo: '„', dagger: '†', Dagger: '‡', permil: '‰',
  larr: '←', rarr: '→', uarr: '↑', darr: '↓', harr: '↔', le: '≤', ge: '≥', ne: '≠', asymp: '≈', infin: '∞', minus: '−', prime: '′', Prime: '″', thinsp: '\u2009', ensp: '\u2002', emsp: '\u2003', zwnj: '\u200c', zwj: '\u200d' });
export function htmlEncode(text, all = false) {
  let s = String(text).replace(/[&<>"']/g, c => HTML_ESC[c]);
  if (all) s = s.replace(/[^\x00-\x7F]/g, c => '&#' + c.codePointAt(0) + ';');
  return s;
}
export function htmlDecode(text) {
  return String(text).replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e) => {
    if (e[0] === '#') { const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n <= 0x10FFFF ? String.fromCodePoint(n) : m; }
    const v = Object.prototype.hasOwnProperty.call(HTML_NAMED, e) ? HTML_NAMED[e] : HTML_NAMED[e.toLowerCase()]; return v !== undefined ? v : m;
  });
}

/* ---------- Unicode ---------- */
export function codePoints(text) { return [...String(text)].map(c => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' '); }
export function fromCodePoints(text) {
  /* formes acceptées : U+00E9, \u00e9, \u{1F600}, 0xE9, E9, &#xE9; et, en décimal, &#233; */
  const parts = String(text).match(/&#x[0-9a-f]{1,6};|&#\d{1,7};|(?:U\+|\\u\{?|0x)?[0-9a-f]{2,6}\}?/gi) || [];
  return parts.map(p => {
    const n = /^&#\d/.test(p) ? parseInt(p.slice(2), 10) : parseInt(p.replace(/^(&#x|U\+|\\u\{?|0x)/i, '').replace(/[};]$/, ''), 16);
    return Number.isFinite(n) && n <= 0x10FFFF && !(n >= 0xD800 && n <= 0xDFFF) ? String.fromCodePoint(n) : '';
  }).join('');
}
export function utf8Bytes(text) { return hexEncode(text, ' '); }
export function textStats(text) {
  const s = String(text);
  return { units: s.length, points: [...s].length, bytes: bytesOf(s).length, lines: s ? s.split(/\r\n|\r|\n/).length : 0, words: (s.match(/\S+/g) || []).length };
}

/** Devine le format d'un texte collé : base64 | hex | url | html | json | null. */
export function detect(text) {
  const s = String(text).trim();
  if (!s) return null;
  if (/^[\[{]/.test(s) && /[\]}]$/.test(s)) { try { JSON.parse(s); return 'json'; } catch (e) { /* pas du JSON */ } }
  if (/&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(s)) return 'html';
  if (/%[0-9a-f]{2}/i.test(s)) return 'url';
  if (/^(0x)?[0-9a-f]{2}([\s:-]?[0-9a-f]{2})+$/i.test(s) && s.replace(/[^0-9a-f]/gi, '').length % 2 === 0) return 'hex';
  if (looksLikeBase64(s)) return 'base64';
  return null;
}

/* ---------- JSON ---------- */
function positionOf(text, message) {
  let m = /position (\d+)/i.exec(message);
  let pos = m ? +m[1] : null;
  const lc = /line (\d+) column (\d+)/i.exec(message);
  if (lc) return { line: +lc[1], column: +lc[2] };
  if (pos === null) pos = text.length;
  const before = text.slice(0, pos);
  const line = before.split('\n').length;
  const column = pos - before.lastIndexOf('\n');
  return { line, column };
}
export function jsonParse(text) {
  try { return { ok: true, value: JSON.parse(text) }; }
  catch (e) { return { ok: false, message: e.message, ...positionOf(String(text), e.message) }; }
}
/** Entiers écrits dans le JSON que le formatage arrondirait (plus de 15 chiffres significatifs, hors des chaînes). */
export function jsonBigInts(text) {
  const found = [];
  const re = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  let m;
  while ((m = re.exec(String(text)))) {
    const v = m[0];
    if (v[0] === '"' || !/^-?\d+$/.test(v)) continue;
    if (!Number.isSafeInteger(Number(v)) && !found.includes(v)) found.push(v);
    if (found.length >= 20) break;
  }
  return found;
}
export function jsonFormat(text, indent = 2, sortKeys = false) {
  const r = jsonParse(text);
  if (!r.ok) return r;
  const value = sortKeys ? sortDeep(r.value) : r.value;
  return { ok: true, out: JSON.stringify(value, null, indent === 'tab' ? '\t' : +indent) };
}
export function jsonCompact(text) { const r = jsonParse(text); return r.ok ? { ok: true, out: JSON.stringify(r.value) } : r; }
export function sortDeep(v) {
  if (Array.isArray(v)) return v.map(sortDeep);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, sortDeep(v[k])]));
  return v;
}
export const jsonEscape = text => JSON.stringify(String(text));
export function jsonUnescape(text) {
  const s = String(text).trim();
  const r = jsonParse(/^"/.test(s) ? s : '"' + s + '"');
  if (!r.ok || typeof r.value !== 'string') throw new Error('notJsonString');
  return r.value;
}

/* ---------- expressions régulières ---------- */
export function regexTest(pattern, flags, text, limit = 1000) {
  let re;
  try { re = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g'); } catch (e) { return { ok: false, error: e.message }; }
  const matches = [];
  let m;
  const once = !flags.includes('g');
  while ((m = re.exec(text)) && matches.length < limit) {
    matches.push({ index: m.index, end: m.index + m[0].length, match: m[0], captures: m.slice(1), groups: m.groups ? { ...m.groups } : {} });
    if (m[0] === '') re.lastIndex++;
    if (once) break;
  }
  return { ok: true, matches, truncated: matches.length >= limit };
}
export function regexReplace(pattern, flags, text, replacement) {
  let re;
  try { re = new RegExp(pattern, flags); } catch (e) { return { ok: false, error: e.message }; }
  let count = 0;
  const out = String(text).replace(re, (...a) => { count++; const groups = typeof a[a.length - 1] === 'object' ? a.pop() : null; const offset = a.pop(); a.pop(); return replacement.replace(/\$(\$|&|\d+|<([^>]+)>)/g, (s, k, name) => k === '$' ? '$' : k === '&' ? a[0] : name ? (groups && groups[name] !== undefined ? groups[name] : '') : (a[+k] !== undefined ? a[+k] : '')); });
  return { ok: true, out, count };
}

/* ---------- comparaison de textes (plus longue sous-séquence commune) ---------- */
export function diffLines(a, b, opts = {}) {
  const norm = l => { let s = l; if (opts.ignoreSpace) s = s.replace(/\s+/g, ' ').trim(); if (opts.ignoreCase) s = s.toLowerCase(); return s; };
  const A = String(a).split(/\r\n|\r|\n/), B = String(b).split(/\r\n|\r|\n/);
  if (A.length === 1 && A[0] === '') A.length = 0;
  if (B.length === 1 && B[0] === '') B.length = 0;
  const MAX = 2000;
  if (A.length > MAX || B.length > MAX) return { ok: false, error: 'tooBig', max: MAX };
  const na = A.map(norm), nb = B.map(norm);
  const n = A.length, m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = na[i] === nb[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ops = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (na[i] === nb[j]) { ops.push({ type: 'eq', a: i + 1, b: j + 1, text: A[i] }); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) { ops.push({ type: 'del', a: i + 1, text: A[i] }); i++; }
    else { ops.push({ type: 'add', b: j + 1, text: B[j] }); j++; }
  }
  while (i < n) { ops.push({ type: 'del', a: i + 1, text: A[i] }); i++; }
  while (j < m) { ops.push({ type: 'add', b: j + 1, text: B[j] }); j++; }
  /* lignes modifiées : dans chaque bloc « retirées puis ajoutées », la k-ième retirée est rapprochée de la k-ième ajoutée
     et l'on marque ce qui change à l'intérieur (mot par mot) */
  for (let k = 0; k < ops.length;) {
    if (ops[k].type === 'eq') { k++; continue; }
    const dels = [], adds = [];
    while (k < ops.length && ops[k].type !== 'eq') { (ops[k].type === 'del' ? dels : adds).push(ops[k]); k++; }
    for (let p = 0; p < Math.min(dels.length, adds.length); p++) {
      const parts = inlineDiff(dels[p].text, adds[p].text);
      if (parts) { dels[p].parts = parts.a; adds[p].parts = parts.b; }
    }
  }
  const added = ops.filter(o => o.type === 'add').length, removed = ops.filter(o => o.type === 'del').length;
  return { ok: true, ops, added, removed, same: added === 0 && removed === 0 };
}
/**
 * Ce qui change entre deux lignes, mot par mot : { a: [{ text, changed }], b: [...] }.
 * null quand les lignes n'ont presque rien en commun (tout surligner n'apprendrait rien).
 */
export function inlineDiff(a, b) {
  const tok = s => String(s).match(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu) || [];
  const A = tok(a), B = tok(b);
  if (!A.length || !B.length || A.length * B.length > 250000) return null;
  const n = A.length, m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const common = A.filter(x => /\S/.test(x)).length && B.filter(x => /\S/.test(x)).length ? L[0][0] : 0;
  if (common < Math.min(n, m) * 0.3) return null;
  const outA = [], outB = [];
  const push = (list, text, changed) => { const last = list[list.length - 1]; if (last && last.changed === changed) last.text += text; else list.push({ text, changed }); };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { push(outA, A[i], false); push(outB, B[j], false); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) push(outA, A[i++], true);
    else push(outB, B[j++], true);
  }
  while (i < n) push(outA, A[i++], true);
  while (j < m) push(outB, B[j++], true);
  return { a: outA, b: outB };
}
/** Vue unifiée (lignes préfixées par « + », « - », espace). */
export function diffUnified(ops) { return ops.map(o => (o.type === 'add' ? '+' : o.type === 'del' ? '-' : ' ') + o.text).join('\n'); }

/* ---------- dates ---------- */
export function parseDateInput(text) {
  const s = String(text).trim();
  if (!s) return null;
  if (/^now$|^maintenant$/i.test(s)) return new Date();
  if (/^-?\d{1,11}$/.test(s)) return new Date(+s * 1000);          // secondes depuis 1970
  if (/^-?\d{12,14}$/.test(s)) return new Date(+s);                // millisecondes
  if (/^-?\d{15,17}$/.test(s)) return new Date(Math.round(+s / 1000)); // microsecondes
  /* « 2026-11-25 » seul : JavaScript le lirait en UTC, alors que « 25/11/2026 » et « 2026-11-25 10:00 » sont lus à l'heure
     locale. On lit les trois de la même façon : minuit, heure locale. */
  const local = (y, mo, da, h = 0, mi = 0, se = 0) => { const d = new Date(y, mo - 1, da, h, mi, se); return d.getFullYear() === y && d.getMonth() === mo - 1 && d.getDate() === da ? d : null; };
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso) return local(+iso[1], +iso[2], +iso[3]);
  const fr = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (fr) return local(+fr[3], +fr[2], +fr[1], +(fr[4] || 0), +(fr[5] || 0), +(fr[6] || 0));
  const d = new Date(s);
  if (!isNaN(d)) return d;
  return null;
}
/** Comment la saisie a été comprise : 'epoch' (nombre), 'zoned' (fuseau écrit dans la date) ou 'local' (aucun fuseau : heure de l'appareil). */
export function dateInputKind(text) {
  const s = String(text).trim();
  if (/^-?\d{1,17}$/.test(s) || /^now$|^maintenant$/i.test(s)) return 'epoch';
  return /(Z|[+-]\d{2}:?\d{2}|GMT|UTC)\s*$/i.test(s) ? 'zoned' : 'local';
}
export function describeDate(date, timeZone, locale) {
  const d = date instanceof Date ? date : parseDateInput(date);
  if (!d || isNaN(d)) return null;
  let tz = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch (e) { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; }
  let zoned = '', offset = '';
  try {
    zoned = new Intl.DateTimeFormat(locale, { timeZone: tz, dateStyle: 'full', timeStyle: 'long' }).format(d);
    const parts = new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(d);
    offset = (parts.find(p => p.type === 'timeZoneName') || {}).value || '';
  } catch (e) { zoned = d.toString(); }
  return { date: d, iso: d.toISOString(), epochS: Math.floor(d.getTime() / 1000), epochMs: d.getTime(), utc: d.toUTCString(), zoned, timeZone: tz, offset, weekday: new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: tz }).format(d), relative: relativeText(d, locale) };
}
export function relativeText(d, locale) {
  const diff = (d.getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
  const [unit, size] = units.find(([, s]) => abs >= s) || units[units.length - 1];
  try { return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.round(diff / size), unit); } catch (e) { return ''; }
}
export function dateDiff(a, b) {
  const d1 = parseDateInput(a), d2 = parseDateInput(b);
  if (!d1 || !d2) return null;
  const ms = d2.getTime() - d1.getTime();
  const s = Math.abs(ms) / 1000;
  return { ms, seconds: s, minutes: s / 60, hours: s / 3600, days: s / 86400, weeks: s / 604800, iso: formatDuration(s), sign: Math.sign(ms) };
}
/** Durée ISO 8601 (PnDTnHnMnS, aussi PnW / PnM / PnY approximés) → secondes. */
export function parseDuration(text) {
  const m = /^P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(String(text).trim());
  if (!m || /^PT?$/i.test(m[0]) || /T$/i.test(m[0])) return null;
  const [, y, mo, w, d, h, mi, s] = m.map(v => (v === undefined ? 0 : +v));
  return y * 31536000 + mo * 2592000 + w * 604800 + d * 86400 + h * 3600 + mi * 60 + s;
}
export function formatDuration(seconds) {
  let s = Math.round(Math.abs(seconds));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  let out = 'P' + (d ? d + 'D' : '');
  if (h || m || s || !d) out += 'T' + (h ? h + 'H' : '') + (m ? m + 'M' : '') + (s || (!h && !m) ? s + 'S' : '');
  return out;
}

/* ---------- générateurs ---------- */
const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
export function uuid4() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
}
export const CHARSETS = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{};:,.<>/?', accents: 'àâäéèêëîïôöùûüçñÀÉÈÊÇ', emoji: '😀🚀✅🔥🎉💡📦🧪' };
export function randomString(length, sets = ['lower', 'upper', 'digits']) {
  const alphabet = [...new Set(sets.flatMap(k => [...(CHARSETS[k] || k)]))];
  if (!alphabet.length || length <= 0) return '';
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[rnd(alphabet.length)];
  return out;
}
export function randomInt(min, max) { min = Math.ceil(min); max = Math.floor(max); if (max < min) [min, max] = [max, min]; return min + rnd(max - min + 1); }
const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
export function lorem(words = 50) {
  const out = [];
  for (let i = 0; i < words; i++) out.push(i === 0 || out[i - 1].endsWith('.') ? cap(LOREM[i % LOREM.length]) : LOREM[(i * 7) % LOREM.length]);
  const text = out.join(' ').replace(/(\S+(?:\s\S+){9})\s/g, '$1. ');
  return text.endsWith('.') ? text : text + '.';
}
const cap = w => w[0].toUpperCase() + w.slice(1);
/** Texte d'exactement n caractères (points de code) : ascii | accents | emoji | mix. Utile pour tester les limites de champs. */
export function limitText(n, kind = 'ascii') {
  const pools = { ascii: 'abcdefghijklmnopqrstuvwxyz0123456789 ', accents: 'éèàçùêëîïôö ', emoji: '😀🚀✅🔥', mix: 'aé😀Z9 ' };
  const pool = [...(pools[kind] || pools.ascii)];
  let out = '';
  for (let i = 0; i < n; i++) out += pool[i % pool.length];
  return out;
}
export function boundaryValues(kind) {
  if (kind === 'number') return ['0', '-1', '1', '-0', '0.1', '1e3', '2147483647', '2147483648', '-2147483648', '9007199254740991', '9007199254740993', 'NaN', 'Infinity', '00', '1,5', '1.5', ' 42 ', '+42', '0x1A', ''];
  if (kind === 'date') return ['2024-02-29', '2023-02-29', '2000-01-01', '1970-01-01', '1969-12-31', '9999-12-31', '0000-01-01', '31/12/2026', '12/31/2026', '2026-13-01', '2026-00-10', '2026-02-30', '2026-03-29T02:30:00', '2038-01-19T03:14:08Z', 'now', ''];
  return ['', ' ', '   ', 'a', limitText(255), limitText(256), limitText(1000), 'é à ç ñ ü', '😀🚀', 'مرحبا', '日本語', 'O\'Brien', 'Dupont-Martin', '<b>gras</b>', '"guillemets"', 'ligne1\nligne2', 'tab\tici', 'null', 'undefined', 'true', '0', 'SELECT 1', '{{x}}', '%s %d', 'a'.repeat(5000)];
}
