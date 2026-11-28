/* Calcul de sous-réseaux IPv4 et IPv6, sans bibliothèque. Testable avec Node.
   IPv4 : entiers 32 bits (non signés via >>> 0). IPv6 : BigInt sur 128 bits. */

/* ---------- IPv4 ---------- */
const OCTET = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
/** Adresse IPv4 → entier non signé, ou null. */
export function parseIPv4(s) {
  const parts = String(s || '').trim().split('.');
  if (parts.length !== 4 || !parts.every(p => OCTET.test(p))) return null;
  return ((+parts[0] << 24) | (+parts[1] << 16) | (+parts[2] << 8) | +parts[3]) >>> 0;
}
export const ipv4ToString = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
export const maskFromPrefix = p => (p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0);
/** Masque décimal → préfixe (bits contigus seulement), sinon null. */
export function prefixFromMask(maskStr) {
  const m = parseIPv4(maskStr);
  if (m === null) return null;
  const bin = m.toString(2).padStart(32, '0');
  if (!/^1*0*$/.test(bin)) return null;
  return (bin.match(/1/g) || []).length;
}
/** Masque inversé (wildcard) → préfixe, sinon null. */
export function prefixFromWildcard(wStr) {
  const w = parseIPv4(wStr);
  if (w === null) return null;
  const bin = w.toString(2).padStart(32, '0');
  if (!/^0*1*$/.test(bin)) return null;
  return 32 - (bin.match(/1/g) || []).length;
}
const CLASSES = n => { const a = n >>> 24; return a < 128 ? 'A' : a < 192 ? 'B' : a < 224 ? 'C' : a < 240 ? 'D' : 'E'; };
const inBlock = (n, base, p) => ((n ^ base) >>> (32 - p)) === 0 || p === 0;
const IPV4_TYPES = [
  ['thisNetwork', '0.0.0.0', 8], ['loopback', '127.0.0.0', 8], ['linkLocal', '169.254.0.0', 16],
  ['private', '10.0.0.0', 8], ['private', '172.16.0.0', 12], ['private', '192.168.0.0', 16],
  ['cgnat', '100.64.0.0', 10], ['ietf', '192.0.0.0', 24], ['sixToFourRelay', '192.88.99.0', 24], ['documentation', '192.0.2.0', 24], ['documentation', '198.51.100.0', 24], ['documentation', '203.0.113.0', 24],
  ['benchmark', '198.18.0.0', 15], ['multicast', '224.0.0.0', 4], ['broadcast', '255.255.255.255', 32], ['reserved', '240.0.0.0', 4]
];
export function ipv4Type(n) {
  for (const [type, base, p] of IPV4_TYPES) if (inBlock(n, parseIPv4(base), p)) return type;
  return 'public';
}
/**
 * Lit « a.b.c.d/p », « a.b.c.d/255.255.255.0 », « a.b.c.d 255.255.255.0 », « a.b.c.d 0.0.0.63 » ou une adresse seule (/32 supposé).
 * @returns {object|null} description complète du réseau
 */
export function parseCidr(input) {
  const s = String(input || '').trim().replace(/\s+/g, ' ').replace(/ ?\/ ?/, '/');
  const m = /^([\d.]+)(?:[\/ ]([\d.]+))?$/.exec(s);
  if (!m) return null;
  const ip = parseIPv4(m[1]);
  if (ip === null) return null;
  let prefix, assumed = false, maskKind = 'prefix';
  if (m[2] === undefined) { prefix = 32; assumed = true; }
  else if (/^\d{1,2}$/.test(m[2])) { prefix = +m[2]; if (prefix > 32) return null; }
  else {
    prefix = prefixFromMask(m[2]); maskKind = 'mask';
    if (prefix === null) { prefix = prefixFromWildcard(m[2]); maskKind = 'wildcard'; }
    if (prefix === null) return null;
  }
  return describeIPv4(ip, prefix, { input: s, assumed, maskKind });
}
export function describeIPv4(ip, prefix, extra = {}) {
  const mask = maskFromPrefix(prefix);
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const size = 2 ** (32 - prefix);
  const hosts = prefix >= 31 ? size : size - 2;
  const firstHost = prefix >= 31 ? network : (network + 1) >>> 0;
  const lastHost = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;
  const bits = ip.toString(2).padStart(32, '0').split('').map((b, i) => ({ bit: b, network: i < prefix }));
  return {
    version: 4, ...extra, ip: ipv4ToString(ip), ipInt: ip, prefix, cidr: ipv4ToString(network) + '/' + prefix,
    network: ipv4ToString(network), networkInt: network, broadcast: ipv4ToString(broadcast),
    firstHost: ipv4ToString(firstHost), lastHost: ipv4ToString(lastHost), hosts, size,
    mask: ipv4ToString(mask), wildcard: ipv4ToString(~mask >>> 0), classe: CLASSES(ip), type: ipv4Type(ip),
    binary: [0, 1, 2, 3].map(i => bits.slice(i * 8, i * 8 + 8)),
    maskBinary: mask.toString(2).padStart(32, '0').match(/.{8}/g).join('.'),
    hex: '0x' + ip.toString(16).padStart(8, '0').toUpperCase(),
    ptr: [ip & 255, (ip >>> 8) & 255, (ip >>> 16) & 255, ip >>> 24].join('.') + '.in-addr.arpa',
    nextNetwork: broadcast === 0xFFFFFFFF ? null : ipv4ToString((broadcast + 1) >>> 0)
  };
}
/** Découpe un réseau en sous-réseaux de préfixe newPrefix (256 au plus). */
export function splitCidr(cidr, newPrefix) {
  const r = typeof cidr === 'string' ? parseCidr(cidr) : cidr;
  if (!r || newPrefix < r.prefix || newPrefix > 32) return null;
  const count = 2 ** (newPrefix - r.prefix);
  if (count > 256) return { tooMany: true, count };
  const step = 2 ** (32 - newPrefix);
  const out = [];
  for (let i = 0; i < count; i++) out.push(describeIPv4((r.networkInt + i * step) >>> 0, newPrefix));
  return out;
}
/**
 * Répartition à masques variables (VLSM) : « dans 192.168.1.0/24, il me faut 50, 20 et 10 postes ».
 * Chaque besoin reçoit le plus petit sous-réseau qui le contient, du plus grand au plus petit, sans trou ni chevauchement.
 * @param {string|object} cidr réseau à découper
 * @param {(number|{name?:string,hosts:number})[]} needs nombres de postes voulus
 * @returns {{subnets:object[], used:number, free:number, freeFrom:string|null}|{error:string, needed?:number, available?:number}|null}
 */
export function vlsm(cidr, needs) {
  const r = typeof cidr === 'string' ? parseCidr(cidr) : cidr;
  if (!r || r.version !== 4) return null;
  const list = (needs || []).map((n, i) => (typeof n === 'number' ? { name: '', hosts: n, order: i } : { name: String(n.name || ''), hosts: +n.hosts, order: i }))
    .filter(n => Number.isFinite(n.hosts));
  if (!list.length) return { error: 'empty' };
  if (list.some(n => !Number.isInteger(n.hosts) || n.hosts < 1)) return { error: 'badNeed' };
  if (list.length > 64) return { error: 'tooMany' };
  /* taille du bloc : les postes, plus l'adresse du réseau et celle de diffusion ; deux postes = /30 (liaison entre routeurs) */
  for (const n of list) { let p = 30; while (p > 0 && 2 ** (32 - p) - 2 < n.hosts) p--; n.prefix = p; n.size = 2 ** (32 - p); }
  const needed = list.reduce((s, n) => s + n.size, 0);
  if (needed > r.size || list.some(n => n.prefix < r.prefix)) return { error: 'tooSmall', needed, available: r.size };
  list.sort((a, b) => b.size - a.size || a.order - b.order);   // du plus grand au plus petit : chaque bloc tombe sur une frontière valide
  let at = r.networkInt;
  const subnets = list.map(n => { const d = describeIPv4(at, n.prefix); at = (at + n.size) >>> 0; return { ...d, name: n.name, need: n.hosts, spare: d.hosts - n.hosts }; });
  const used = needed, free = r.size - used;
  return { subnets, used, free, freeFrom: free > 0 ? ipv4ToString(at) : null };
}
/** « 50, 20, 10 » ou « ventes: 50, compta 20 ; wifi=10 » → [{ name, hosts }] (les entrées illisibles donnent hosts NaN). */
export function parseNeeds(text) {
  return String(text || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).map(s => {
    const m = /^(?:(.*?)[\s:=]+)?(\d+)$/.exec(s);
    return m ? { name: (m[1] || '').trim(), hosts: +m[2] } : { name: s, hosts: NaN };
  });
}
/** Plus petit réseau qui contient tous les CIDR donnés. */
export function supernet(cidrs) {
  const rs = cidrs.map(c => (typeof c === 'string' ? parseCidr(c) : c)).filter(Boolean);
  if (!rs.length) return null;
  let prefix = Math.min(...rs.map(r => r.prefix));
  const first = rs[0].networkInt;
  while (prefix > 0 && !rs.every(r => inBlock(r.networkInt, first, prefix) && inBlock(r.networkInt + r.size - 1, first, prefix))) prefix--;
  return describeIPv4(first, prefix);
}
export function contains(cidr, ip) {
  const r = typeof cidr === 'string' ? parseCidr(cidr) : cidr;
  const n = typeof ip === 'string' ? parseIPv4(ip) : ip;
  if (!r || n === null) return null;
  return inBlock(n, r.networkInt, r.prefix);
}
/** Plage d'adresses → liste minimale de CIDR. */
export function ipv4Range(a, b) {
  let start = typeof a === 'string' ? parseIPv4(a) : a, end = typeof b === 'string' ? parseIPv4(b) : b;
  if (start === null || end === null) return null;
  if (start > end) [start, end] = [end, start];
  const out = [];
  while (start <= end) {
    let prefix = 32;
    while (prefix > 0) {
      const size = 2 ** (32 - (prefix - 1));
      if (start % size !== 0 || start + size - 1 > end) break;
      prefix--;
    }
    out.push(describeIPv4(start, prefix));
    start += 2 ** (32 - prefix);
    if (start > 0xFFFFFFFF) break;
  }
  return out;
}

/* ---------- IPv6 ---------- */
const MAX128 = (1n << 128n) - 1n;
/** Adresse IPv6 (avec éventuelle IPv4 embarquée) → BigInt, ou null. */
export function parseIPv6(s) {
  let str = String(s || '').trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  if (!str || !/^[0-9a-f:.]+$/.test(str)) return null;
  /* IPv4 embarquée en fin : ::ffff:192.0.2.1 */
  const v4 = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(str);
  if (v4) { const n = parseIPv4(v4[2]); if (n === null) return null; str = v4[1] + (n >>> 16).toString(16) + ':' + (n & 0xFFFF).toString(16); }
  const dbl = str.split('::');
  if (dbl.length > 2) return null;
  const head = dbl[0] ? dbl[0].split(':') : [], tail = dbl.length === 2 && dbl[1] ? dbl[1].split(':') : [];
  if (dbl.length === 1 && head.length !== 8) return null;
  if (head.length + tail.length > (dbl.length === 2 ? 7 : 8)) return null;
  const groups = dbl.length === 2 ? [...head, ...Array(8 - head.length - tail.length).fill('0'), ...tail] : head;
  if (groups.length !== 8 || !groups.every(g => /^[0-9a-f]{1,4}$/.test(g))) return null;
  let n = 0n;
  for (const g of groups) n = (n << 16n) | BigInt(parseInt(g, 16));
  return n;
}
export function ipv6Groups(n) { const g = []; for (let i = 7; i >= 0; i--) g.push(Number((n >> BigInt(i * 16)) & 0xFFFFn)); return g; }
export const expand6 = n => ipv6Groups(n).map(g => g.toString(16).padStart(4, '0')).join(':');
/** Forme compressée (RFC 5952 : plus longue suite de zéros, la première en cas d'égalité, jamais une suite de 1). */
export function compress6(n) {
  const g = ipv6Groups(n).map(x => x.toString(16));
  let best = -1, bestLen = 0;
  for (let i = 0; i < 8; i++) {
    if (g[i] !== '0') continue;
    let j = i; while (j < 8 && g[j] === '0') j++;
    if (j - i > bestLen) { best = i; bestLen = j - i; }
    i = j;
  }
  if (bestLen < 2) return g.join(':');
  const left = g.slice(0, best).join(':'), right = g.slice(best + bestLen).join(':');
  return left + '::' + right;
}
const IPV6_TYPES = [
  ['unspecified', '::', 128], ['loopback', '::1', 128], ['ipv4Mapped', '::ffff:0:0', 96], ['nat64', '64:ff9b::', 96], ['discard', '100::', 64], ['documentation', '2001:db8::', 32],
  ['teredo', '2001::', 32], ['sixToFour', '2002::', 16], ['linkLocal', 'fe80::', 10], ['ula', 'fc00::', 7], ['multicast', 'ff00::', 8], ['global', '2000::', 3]
];
const inBlock6 = (n, base, p) => p === 0 || ((n ^ base) >> BigInt(128 - p)) === 0n;
export function ipv6Type(n) {
  for (const [type, base, p] of IPV6_TYPES) if (inBlock6(n, parseIPv6(base), p)) return type;
  return 'reserved';
}
export function parseCidr6(input) {
  const s = String(input || '').trim().replace(/\s*\/\s*/, '/');
  const m = /^([^\/\s]+)(?:\/(\d{1,3}))?$/.exec(s);
  if (!m) return null;
  const ip = parseIPv6(m[1]);
  if (ip === null) return null;
  const prefix = m[2] === undefined ? 128 : +m[2];
  if (prefix > 128) return null;
  return describeIPv6(ip, prefix, { input: s, assumed: m[2] === undefined });
}
export function describeIPv6(ip, prefix, extra = {}) {
  const hostBits = BigInt(128 - prefix);
  const mask = prefix === 0 ? 0n : (MAX128 << hostBits) & MAX128;
  const network = ip & mask;
  const last = network | (MAX128 >> BigInt(prefix));
  const count = 1n << hostBits;
  const bits = ip.toString(2).padStart(128, '0').split('').map((b, i) => ({ bit: b, network: i < prefix }));
  const v4 = ipv6Type(ip) === 'ipv4Mapped' ? ipv4ToString(Number(ip & 0xFFFFFFFFn)) : null;
  return {
    version: 6, ...extra, ip: compress6(ip), ipBig: ip, expanded: expand6(ip), prefix, cidr: compress6(network) + '/' + prefix,
    network: compress6(network), networkExpanded: expand6(network), networkBig: network, lastAddress: compress6(last),
    firstHost: compress6(network), lastHost: compress6(last), count, countPow: 128 - prefix, type: ipv6Type(ip), mappedIPv4: v4,
    mask: compress6(mask), ptr: ip.toString(16).padStart(32, '0').split('').reverse().join('.') + '.ip6.arpa',
    binary: Array.from({ length: 8 }, (_, i) => bits.slice(i * 16, i * 16 + 16)),
    subnetsOf64: prefix <= 64 ? 1n << BigInt(64 - prefix) : 0n
  };
}
export function splitCidr6(cidr, newPrefix) {
  const r = typeof cidr === 'string' ? parseCidr6(cidr) : cidr;
  if (!r || newPrefix < r.prefix || newPrefix > 128) return null;
  const count = 2 ** (newPrefix - r.prefix);
  if (count > 256) return { tooMany: true, count };
  const step = 1n << BigInt(128 - newPrefix);
  const out = [];
  for (let i = 0; i < count; i++) out.push(describeIPv6(r.networkBig + BigInt(i) * step, newPrefix));
  return out;
}
export function contains6(cidr, ip) {
  const r = typeof cidr === 'string' ? parseCidr6(cidr) : cidr;
  const n = typeof ip === 'string' ? parseIPv6(ip) : ip;
  if (!r || n === null) return null;
  return inBlock6(n, r.networkBig, r.prefix);
}

/** Lit n'importe quelle entrée : IPv6 si elle contient « : », sinon IPv4. */
export function parseAny(input) {
  const s = String(input || '').trim();
  return s.includes(':') ? parseCidr6(s) : parseCidr(s);
}
/** Grand nombre lisible (BigInt) avec séparateurs de milliers. */
export function bigToText(n, sep = ' ') {
  const s = n.toString();
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}
/** Table de référence /0 à /32. */
export function maskTable() {
  return Array.from({ length: 33 }, (_, p) => ({ prefix: p, mask: ipv4ToString(maskFromPrefix(p)), wildcard: ipv4ToString(~maskFromPrefix(p) >>> 0), size: 2 ** (32 - p), hosts: p >= 31 ? 2 ** (32 - p) : 2 ** (32 - p) - 2 }));
}
