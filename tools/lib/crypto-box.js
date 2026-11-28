/* Chiffrement d'un fichier ou d'un message avec un mot de passe, dans le navigateur (WebCrypto).
   Rien ne quitte l'appareil. Le même code tourne sous Node (globalThis.crypto) pour les essais.

   Conteneur « TBX1 » (octets, grand-boutiste) :
     'TBX1' (4) | version (1) | itérations PBKDF2 (4) | sel (16) | nonce (12) | chiffré AES-256-GCM (…)
   Clair avant chiffrement :
     longueur des métadonnées (4) | métadonnées JSON { name, type, size } en UTF-8 | contenu
   Le nom du fichier est donc chiffré lui aussi. Le tag GCM (16 octets) authentifie tout le chiffré :
   un mot de passe faux ou un conteneur altéré sont rejetés sans rien produire.

   Forme texte (à copier-coller) : le même conteneur en base64, par lignes de 64 caractères, entre
   -----DEBUT MESSAGE CHIFFRE----- et -----FIN MESSAGE CHIFFRE-----. */

const MAGIC = new Uint8Array([0x54, 0x42, 0x58, 0x31]);   // 'TBX1'
export const VERSION = 1;
export const ITERATIONS = 600000;
/* Plafond à la lecture : un fichier forgé qui annonce des dizaines de millions de tours ferait calculer le navigateur
   pendant des minutes avant de dire « mot de passe faux ». Dix fois la valeur de l'outil laisse de la marge pour l'avenir. */
export const MAX_ITERATIONS = 6000000;
export const SALT_BYTES = 16, NONCE_BYTES = 12, HEADER_BYTES = 4 + 1 + 4 + SALT_BYTES + NONCE_BYTES;
export const MAX_BYTES = 200 * 1024 * 1024;
export const ARMOR_BEGIN = '-----DEBUT MESSAGE CHIFFRE-----';
export const ARMOR_END = '-----FIN MESSAGE CHIFFRE-----';
export const EXTENSION = '.tbx';

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });

/** Erreur avec un code stable pour l'interface : notContainer | badPassword | tooBig | version | emptyPassword | tooManyRounds */
export class BoxError extends Error { constructor(code, message) { super(message || code); this.code = code; } }

/** Le tampon commence-t-il par l'en-tête du conteneur ? */
export function isContainer(bytes) {
  if (!bytes || bytes.length < HEADER_BYTES) return false;
  for (let i = 0; i < 4; i++) if (bytes[i] !== MAGIC[i]) return false;
  return true;
}

/** Lit l'en-tête : { version, iterations, salt, nonce, cipher }. */
export function readHeader(bytes) {
  if (!isContainer(bytes)) throw new BoxError('notContainer');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = bytes[4];
  if (version !== VERSION) throw new BoxError('version');
  const iterations = dv.getUint32(5);
  if (iterations < 1000) throw new BoxError('notContainer');
  if (iterations > MAX_ITERATIONS) throw new BoxError('tooManyRounds');
  const salt = bytes.subarray(9, 9 + SALT_BYTES);
  const nonce = bytes.subarray(9 + SALT_BYTES, HEADER_BYTES);
  const cipher = bytes.subarray(HEADER_BYTES);
  if (cipher.length < 16 + 4) throw new BoxError('notContainer');
  return { version, iterations, salt, nonce, cipher };
}

/** Clé AES-256-GCM dérivée du mot de passe (PBKDF2-SHA-256). */
export async function deriveKey(password, salt, iterations = ITERATIONS) {
  const base = await subtle.importKey('raw', enc.encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

function concat(parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/**
 * Chiffre des octets avec un mot de passe.
 * @param {Uint8Array} data contenu en clair
 * @param {string} password
 * @param {{name?:string,type?:string}} [meta] nom et type du fichier d'origine (chiffrés avec le contenu)
 * @param {{iterations?:number}} [o]
 * @returns {Promise<Uint8Array>} le conteneur
 */
export async function encryptBytes(data, password, meta = {}, o = {}) {
  if (!password) throw new BoxError('emptyPassword');
  if (data.length > MAX_BYTES) throw new BoxError('tooBig');
  const iterations = o.iterations || ITERATIONS;
  if (!Number.isInteger(iterations) || iterations < 1000 || iterations > MAX_ITERATIONS) throw new BoxError('tooManyRounds');
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const nonce = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  const key = await deriveKey(password, salt, iterations);
  const metaBytes = enc.encode(JSON.stringify({ name: meta.name || '', type: meta.type || '', size: data.length }));
  const lenBytes = new Uint8Array(4);
  new DataView(lenBytes.buffer).setUint32(0, metaBytes.length);
  const plain = concat([lenBytes, metaBytes, data]);
  const cipher = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, key, plain));
  const header = new Uint8Array(HEADER_BYTES);
  header.set(MAGIC, 0);
  header[4] = VERSION;
  new DataView(header.buffer).setUint32(5, iterations);
  header.set(salt, 9);
  header.set(nonce, 9 + SALT_BYTES);
  return concat([header, cipher]);
}

/**
 * Déchiffre un conteneur. Rejette avec BoxError('badPassword') si le mot de passe est faux ou le conteneur altéré.
 * @returns {Promise<{ meta: {name:string,type:string,size:number}, data: Uint8Array }>}
 */
export async function decryptBytes(container, password) {
  if (!password) throw new BoxError('emptyPassword');
  const hd = readHeader(container);
  if (container.length > MAX_BYTES + HEADER_BYTES + 4096) throw new BoxError('tooBig');
  const key = await deriveKey(password, hd.salt, hd.iterations);
  let plain;
  try { plain = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: hd.nonce, tagLength: 128 }, key, hd.cipher)); } catch (e) { throw new BoxError('badPassword'); }
  if (plain.length < 4) throw new BoxError('badPassword');
  const metaLen = new DataView(plain.buffer, plain.byteOffset, 4).getUint32(0);
  if (metaLen > plain.length - 4) throw new BoxError('badPassword');
  let meta;
  try { meta = JSON.parse(dec.decode(plain.subarray(4, 4 + metaLen))); } catch (e) { throw new BoxError('badPassword'); }
  return { meta: { name: String(meta.name || ''), type: String(meta.type || ''), size: +meta.size || 0 }, data: plain.subarray(4 + metaLen) };
}

/* ---------- forme texte ---------- */
function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(s);
}
function fromBase64(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
/** Conteneur → bloc texte à coller dans un message. */
export function armor(bytes) {
  const b64 = toBase64(bytes).replace(/(.{64})/g, '$1\n').trim();
  return ARMOR_BEGIN + '\n' + b64 + '\n' + ARMOR_END;
}
/** Bloc texte (même entouré d'autre chose, même sans ses lignes de bord) → conteneur, ou null. */
export function dearmor(text) {
  if (!text) return null;
  let body = String(text);
  const a = body.indexOf(ARMOR_BEGIN), z = body.indexOf(ARMOR_END);
  if (a >= 0 && z > a) body = body.slice(a + ARMOR_BEGIN.length, z);
  body = body.replace(/[^A-Za-z0-9+/=]/g, '');
  if (body.length < 60) return null;
  try { const bytes = fromBase64(body); return isContainer(bytes) ? bytes : null; } catch (e) { return null; }
}

/** Message texte → bloc chiffré. */
export async function encryptText(text, password, o) {
  return armor(await encryptBytes(enc.encode(text), password, { name: '', type: 'text/plain' }, o));
}
/** Bloc chiffré (ou conteneur) → texte en clair. */
export async function decryptText(block, password) {
  const bytes = block instanceof Uint8Array ? block : dearmor(block);
  if (!bytes) throw new BoxError('notContainer');
  const r = await decryptBytes(bytes, password);
  try { return { ...r, text: dec.decode(r.data) }; } catch (e) { return { ...r, text: null }; }
}
