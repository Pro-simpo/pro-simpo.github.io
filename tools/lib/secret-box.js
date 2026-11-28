/* Chiffrement d'un secret à usage unique : clé aléatoire gardée dans le lien (après le #), jamais envoyée au serveur.
   AES-256-GCM via WebCrypto. Le serveur ne voit qu'un bloc base64 illisible. Testable avec Node (globalThis.crypto). */

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder(), dec = new TextDecoder();

const b64u = {
  enc: bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); }
};
export const toBase64Url = b64u.enc;
export const fromBase64Url = b64u.dec;

/** Clé aléatoire de 256 bits, sous forme de 43 caractères sûrs pour une adresse. */
export function generateKey() { return b64u.enc(crypto.getRandomValues(new Uint8Array(32))); }

async function importKey(keyText) {
  let raw;
  try { raw = b64u.dec(String(keyText || '')); } catch (e) { throw new Error('badKey'); }
  if (raw.length !== 32) throw new Error('badKey');
  return subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Chiffre un texte : rend nonce + chiffré en base64 (format « v1. » + base64url). */
export async function encryptSecret(text, keyText) {
  const key = await importKey(keyText);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, enc.encode(text)));
  const out = new Uint8Array(nonce.length + ct.length); out.set(nonce); out.set(ct, nonce.length);
  return 'v1.' + b64u.enc(out);
}

/** Déchiffre un bloc produit par encryptSecret. Erreur 'badKey' / 'badData' sinon. */
export async function decryptSecret(blob, keyText) {
  if (!/^v1\./.test(blob || '')) throw new Error('badData');
  const key = await importKey(keyText);
  const bytes = b64u.dec(blob.slice(3));
  if (bytes.length < 13) throw new Error('badData');
  try {
    const pt = await subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
    return dec.decode(pt);
  } catch (e) { throw new Error('badKey'); }
}

/* ---------- mot de passe facultatif, en plus du lien ----------
   Le message est d'abord chiffré avec une clé tirée du mot de passe (PBKDF2-SHA-256), puis le tout est chiffré comme
   d'habitude avec la clé du lien. Qui intercepte le lien obtient donc encore un bloc illisible sans le mot de passe.
   Le serveur ne voit aucune différence. Enveloppe : marqueur | base64url( sel 16 | tours 4 | nonce 12 | chiffré ). */
const PW_MARK = '\u0000tbpw1\u0000';
export const PASSWORD_ROUNDS = 600000, MAX_PASSWORD_ROUNDS = 6000000;

async function passwordKey(password, salt, rounds) {
  const base = await subtle.importKey('raw', enc.encode(String(password).normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** Enveloppe un texte avec un mot de passe ; le résultat se passe ensuite à encryptSecret. */
export async function wrapWithPassword(text, password, rounds = PASSWORD_ROUNDS) {
  if (!password) throw new Error('emptyPassword');
  const salt = crypto.getRandomValues(new Uint8Array(16)), nonce = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await passwordKey(password, salt, rounds), enc.encode(text)));
  const out = new Uint8Array(32 + ct.length);
  out.set(salt); new DataView(out.buffer).setUint32(16, rounds); out.set(nonce, 20); out.set(ct, 32);
  return PW_MARK + b64u.enc(out);
}
/** Le texte sorti de decryptSecret est-il une enveloppe à mot de passe ? */
export const needsPassword = plain => typeof plain === 'string' && plain.startsWith(PW_MARK);
/** Ouvre une enveloppe. Erreur 'badPassword' si le mot de passe est faux, 'badData' si l'enveloppe est abîmée. */
export async function unwrapWithPassword(plain, password) {
  if (!needsPassword(plain)) throw new Error('badData');
  let bytes;
  try { bytes = b64u.dec(plain.slice(PW_MARK.length)); } catch (e) { throw new Error('badData'); }
  if (bytes.length < 32 + 16) throw new Error('badData');
  const rounds = new DataView(bytes.buffer, bytes.byteOffset).getUint32(16);
  if (rounds < 1000 || rounds > MAX_PASSWORD_ROUNDS) throw new Error('badData');
  try {
    const pt = await subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(20, 32) }, await passwordKey(password, bytes.slice(0, 16), rounds), bytes.slice(32));
    return dec.decode(pt);
  } catch (e) { throw new Error('badPassword'); }
}

/* ---------- petite pièce jointe ----------
   Le fichier voyage dans le message lui-même, donc chiffré avec lui : marqueur | JSON { text, file: { name, type, data } }.
   La taille est limitée par ce que le serveur accepte pour un secret (65 536 caractères une fois tout encodé). */
const FILE_MARK = '\u0000tbfile1\u0000';
export const MAX_ATTACHMENT = 24 * 1024;
/** Message + fichier → texte à chiffrer. file : { name, type, bytes: Uint8Array } */
export function packAttachment(text, file) {
  if (!file || !file.bytes) return String(text || '');
  if (file.bytes.length > MAX_ATTACHMENT) throw new Error('tooBig');
  let bin = '';
  for (let i = 0; i < file.bytes.length; i += 8192) bin += String.fromCharCode(...file.bytes.subarray(i, i + 8192));
  return FILE_MARK + JSON.stringify({ text: String(text || ''), file: { name: String(file.name || 'fichier').slice(0, 120), type: String(file.type || 'application/octet-stream').slice(0, 80), data: btoa(bin) } });
}
/** Texte déchiffré → { text, file } ; file vaut null pour un message ordinaire. Un contenu abîmé est rendu comme du texte. */
export function unpackAttachment(plain) {
  const s = String(plain === undefined || plain === null ? '' : plain);
  if (!s.startsWith(FILE_MARK)) return { text: s, file: null };
  try {
    const j = JSON.parse(s.slice(FILE_MARK.length));
    const bin = atob(String(j.file.data));
    /* le nom vient de l'expéditeur : on en retire tout ce qui ressemble à un chemin avant de le proposer au téléchargement */
    const name = String(j.file.name || 'fichier').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '_').slice(0, 120) || 'fichier';
    return { text: String(j.text || ''), file: { name, type: String(j.file.type || 'application/octet-stream'), bytes: Uint8Array.from(bin, c => c.charCodeAt(0)) } };
  } catch (e) { return { text: s.slice(FILE_MARK.length), file: null }; }
}

/** Lien de lecture : <page>#secret/<id>/<clé>. L'identifiant va au serveur, la clé reste dans le fragment. */
export function buildLink(pageUrl, id, keyText) { return pageUrl.replace(/#.*$/, '') + '#secret/' + id + '/' + keyText; }
export function parseLink(hashOrUrl) {
  /* accepte le lien complet, le fragment « #secret/<id>/<clé> » ou seulement « <id>/<clé> » (ce que la page transmet à l'outil) */
  const m = /(?:^|#|\/)(?:secret\/)?([0-9a-f-]{36})\/([A-Za-z0-9_-]{43})$/.exec(String(hashOrUrl || '').trim());
  return m ? { id: m[1], key: m[2] } : null;
}
