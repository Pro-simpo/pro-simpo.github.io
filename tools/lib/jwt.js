/* Jetons JWT : lecture, constats, vérification de signature (WebCrypto), fabrication d'un jeton d'essai.
   Tout se passe localement ; rien n'est envoyé. Testable avec Node 24 (globalThis.crypto.subtle). */

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder(), dec = new TextDecoder();

/* ---------- base64url ---------- */
export function b64uDecode(s) {
  const clean = String(s || '').replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '');
  const pad = clean + '==='.slice((clean.length + 3) % 4);
  const bin = atob(pad);
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}
export function b64uEncode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const b64uText = s => dec.decode(b64uDecode(s));
const b64uFromText = s => b64uEncode(enc.encode(s));

/* ---------- lecture ---------- */
/** Découpe et lit un jeton. Tolère les espaces, le préfixe « Bearer », les guillemets. */
export function decodeJwt(input) {
  const out = { raw: '', parts: [], header: null, payload: null, signature: '', errors: [], kind: null };
  let token = String(input || '').trim().replace(/^["']|["']$/g, '').replace(/^bearer\s+/i, '').replace(/\s+/g, '');
  out.raw = token;
  if (!token) { out.errors.push('empty'); return out; }
  const rawParts = token.split('.');
  const parts = rawParts.map(p => p.replace(/=+$/, ''));
  if (parts.some((p, i) => p !== rawParts[i])) { out.padded = true; token = parts.join('.'); out.raw = token; }
  out.parts = parts;
  if (parts.length === 5) { out.kind = 'jwe'; out.errors.push('jwe'); return out; }
  if (parts.length !== 3 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(token)) { out.errors.push('notJwt'); return out; }
  out.kind = 'jws';
  try { out.header = JSON.parse(b64uText(parts[0])); } catch (e) { out.errors.push('badHeader'); }
  try { out.payload = JSON.parse(b64uText(parts[1])); } catch (e) { out.errors.push('badPayload'); }
  if (out.header && (typeof out.header !== 'object' || Array.isArray(out.header))) { out.header = null; out.errors.push('badHeader'); }
  if (out.payload && (typeof out.payload !== 'object' || Array.isArray(out.payload))) { out.payload = null; out.errors.push('badPayload'); }
  out.signature = parts[2];
  return out;
}

/* ---------- constats ---------- */
const SENSITIVE_WORDS = new Set(`email mail password passwd pwd pass secret phone tel telephone mobile address adresse card carte iban ssn cin cni passport passeport birth birthdate birthday dob
naissance salary salaire token apikey otp pin`.split(/\s+/));
const SENSITIVE_WHOLE = /^(e-mail|api[_-]?key|credit[_-]?card|date[_-]?of[_-]?birth|mot[_-]?de[_-]?passe)$/i;
/** Le nom du champ évoque-t-il une donnée sensible ? Découpé en mots : user_email, userEmail, cardNumber… */
export function isSensitiveClaim(name) {
  const s = String(name);
  if (SENSITIVE_WHOLE.test(s)) return true;
  return s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).some(w => SENSITIVE_WORDS.has(w.toLowerCase()));
}
const SENSITIVE = { test: isSensitiveClaim };
const ROLE = /^(role|roles|admin|is_admin|isAdmin|scope|scopes|permissions|groups)$/i;
const pick = (o, k) => (o && typeof o[k] === 'number' && Number.isFinite(o[k]) ? o[k] : null);
const human = s => { s = Math.abs(Math.round(s)); if (s < 60) return s + ' s'; if (s < 3600) return Math.round(s / 60) + ' min'; if (s < 86400) return Math.round(s / 3600 * 10) / 10 + ' h'; return Math.round(s / 86400 * 10) / 10 + ' j'; };

/** Constats sur un jeton lu. now = secondes Unix. */
export function inspectJwt(d, now = Math.floor(Date.now() / 1000)) {
  const f = [];
  const add = (level, code, vars) => f.push({ level, code, vars: vars || {} });
  if (!d || d.errors.length) {
    for (const e of (d ? d.errors : ['empty'])) add(e === 'jwe' ? 'info' : 'bad', e);
    return { findings: f, level: f.some(x => x.level === 'bad') ? 'bad' : 'info', sizeBytes: d ? d.raw.length : 0 };
  }
  const h = d.header || {}, p = d.payload || {};
  const alg = String(h.alg || '');
  if (!alg || /^none$/i.test(alg)) add('bad', 'algNone');
  else if (/^HS\d+$/i.test(alg)) add('info', 'algHmac', { alg });
  else if (/^(RS|PS)\d+$/i.test(alg)) add('info', 'algRsa', { alg });
  else if (/^ES\d+K?$/i.test(alg) || /^EdDSA$/i.test(alg)) add('info', 'algEc', { alg });
  else add('warn', 'algUnknown', { alg });
  if (!d.signature) add('bad', 'noSignature');
  if (d.padded) add('info', 'padding');
  /* l'en-tête dit au serveur où chercher la clé, ou la lui fournit : un serveur qui obéit accepte les jetons de n'importe qui */
  for (const k of ['jku', 'x5u']) if (h[k]) add('warn', 'keyUrl', { field: k, url: String(h[k]).slice(0, 120) });
  if (h.jwk && typeof h.jwk === 'object') add('warn', 'embeddedKey');
  if (h.kid) add('info', 'kid', { kid: String(h.kid).slice(0, 60) });
  if (h.typ && !/^jwt$/i.test(String(h.typ))) add('info', 'typ', { typ: String(h.typ).slice(0, 30) });

  const exp = pick(p, 'exp'), iat = pick(p, 'iat'), nbf = pick(p, 'nbf');
  if (exp === null && p.exp !== undefined) add('bad', 'expNotNumber', { value: JSON.stringify(p.exp).slice(0, 40) });
  else if (exp === null) add('warn', 'noExp');
  else if (exp > 1e11) add('warn', 'expMillis', { value: String(exp) });
  else if (exp < now) add('bad', 'expired', { since: human(now - exp) });
  else add('ok', 'expiresIn', { in: human(exp - now) });
  if (nbf !== null && nbf > now + 60) add('warn', 'nbfFuture', { in: human(nbf - now) });
  if (iat !== null && iat > now + 300) add('warn', 'iatFuture', { in: human(iat - now) });
  if (exp !== null && (iat !== null || nbf !== null)) {
    const start = iat !== null ? iat : nbf;
    const life = exp - start;
    if (life > 86400) add('warn', 'longLife', { life: human(life) });
    else if (life > 0) add('info', 'life', { life: human(life) });
  }
  if (p.jti === undefined) add('info', 'noJti');
  if (p.aud === undefined) add('info', 'noAud');
  if (p.iss === undefined) add('info', 'noIss');
  const sensitive = Object.keys(p).filter(k => SENSITIVE.test(k));
  const roles = Object.keys(p).filter(k => ROLE.test(k));
  if (sensitive.length) add('warn', 'sensitiveClaims', { keys: sensitive.join(', ') });
  if (roles.length) add('info', 'roleClaims', { keys: roles.join(', ') });
  const size = d.raw.length;
  if (size > 4000) add('warn', 'bigToken', { n: size });
  const level = f.some(x => x.level === 'bad') ? 'bad' : f.some(x => x.level === 'warn') ? 'warn' : 'ok';
  return { findings: f, level, sizeBytes: size, exp, iat, nbf };
}

/* ---------- clés ---------- */
const HASH = { 256: 'SHA-256', 384: 'SHA-384', 512: 'SHA-512' };
const CURVE = { ES256: 'P-256', ES384: 'P-384', ES512: 'P-521' };
function pemToDer(pem) {
  const m = /-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/.exec(pem);
  if (!m) throw new Error('badPem');
  if (!/PUBLIC KEY/.test(m[1])) throw new Error('notPublic');
  const b64 = m[2].replace(/\s+/g, '');
  const bin = atob(b64);
  return { der: Uint8Array.from(bin, c => c.charCodeAt(0)), kind: m[1] };
}
export function derToPem(der, label = 'PUBLIC KEY') {
  const b64 = btoa(String.fromCharCode(...new Uint8Array(der)));
  return '-----BEGIN ' + label + '-----\n' + b64.replace(/(.{64})/g, '$1\n').replace(/\n$/, '') + '\n-----END ' + label + '-----';
}
/* Clé collée en JSON : une clé JWK, ou un jeu « { "keys": [...] } » dans lequel on choisit celle que le jeton désigne (kid).
   Seule la partie publique est gardée : coller par erreur une clé privée ne la fait servir qu'à vérifier. */
const JWK_KTY = { RS: 'RSA', PS: 'RSA', ES: 'EC', HS: 'oct', ED: 'OKP' };
function pickJwk(keyText, family, kid) {
  let j;
  try { j = JSON.parse(keyText); } catch (e) { throw new Error('badJwk'); }
  const list = Array.isArray(j && j.keys) ? j.keys : [j];
  const usable = list.filter(k => k && k.kty === JWK_KTY[family]);
  const jwk = (kid !== undefined && usable.find(k => k.kid === kid)) || (usable.length === 1 || kid === undefined ? usable[0] : null);
  if (!jwk) throw new Error(usable.length ? 'jwkNoKid' : 'jwkWrongType');
  if (jwk.kty === 'RSA') return { kty: 'RSA', n: jwk.n, e: jwk.e };
  if (jwk.kty === 'EC') return { kty: 'EC', crv: jwk.crv, x: jwk.x, y: jwk.y };
  if (jwk.kty === 'OKP') return { kty: 'OKP', crv: jwk.crv, x: jwk.x };
  return { kty: 'oct', k: jwk.k };
}
async function importFor(alg, keyText, kid) {
  if (alg === 'EDDSA') {
    try {
      if (/^\s*\{/.test(keyText)) return { key: await subtle.importKey('jwk', pickJwk(keyText, 'ED', kid), { name: 'Ed25519' }, false, ['verify']), algo: { name: 'Ed25519' } };
      return { key: await subtle.importKey('spki', pemToDer(keyText).der, { name: 'Ed25519' }, false, ['verify']), algo: { name: 'Ed25519' } };
    } catch (e) {
      if (['badPem', 'notPublic', 'badJwk', 'jwkNoKid', 'jwkWrongType'].includes(e.message)) throw e;
      if (/not supported|unrecognized|unsupported/i.test(String(e.name) + ' ' + String(e.message))) return null;   // navigateur sans Ed25519
      throw new Error(/^\s*\{/.test(keyText) ? 'badJwk' : 'badPem');
    }
  }
  const m = /^(HS|RS|PS|ES)(256|384|512)$/.exec(alg);
  if (!m) return null;
  const bits = +m[2];
  if (/^\s*\{/.test(keyText)) {
    const jwk = pickJwk(keyText, m[1], kid);
    const params = m[1] === 'HS' ? { name: 'HMAC', hash: HASH[bits] } : m[1] === 'RS' ? { name: 'RSASSA-PKCS1-v1_5', hash: HASH[bits] } : m[1] === 'PS' ? { name: 'RSA-PSS', hash: HASH[bits] } : { name: 'ECDSA', namedCurve: CURVE[alg] };
    const algo = m[1] === 'HS' ? { name: 'HMAC' } : m[1] === 'RS' ? { name: 'RSASSA-PKCS1-v1_5' } : m[1] === 'PS' ? { name: 'RSA-PSS', saltLength: bits / 8 } : { name: 'ECDSA', hash: HASH[bits] };
    try { return { key: await subtle.importKey('jwk', jwk, params, false, ['verify']), algo, jwk: true }; } catch (e) { throw new Error('badJwk'); }
  }
  if (m[1] === 'HS') return { key: await subtle.importKey('raw', enc.encode(keyText), { name: 'HMAC', hash: HASH[bits] }, false, ['verify']), algo: { name: 'HMAC' } };
  const { der } = pemToDer(keyText);
  if (m[1] === 'RS') return { key: await subtle.importKey('spki', der, { name: 'RSASSA-PKCS1-v1_5', hash: HASH[bits] }, false, ['verify']), algo: { name: 'RSASSA-PKCS1-v1_5' } };
  if (m[1] === 'PS') return { key: await subtle.importKey('spki', der, { name: 'RSA-PSS', hash: HASH[bits] }, false, ['verify']), algo: { name: 'RSA-PSS', saltLength: bits / 8 } };
  return { key: await subtle.importKey('spki', der, { name: 'ECDSA', namedCurve: CURVE[alg] }, false, ['verify']), algo: { name: 'ECDSA', hash: HASH[bits] } };
}

/** Vérifie la signature : 'valid' | 'invalid' | 'unsupported' | 'badKey' | 'notJwt'. Le secret n'est ni gardé ni renvoyé. */
export async function verifyJwt(token, keyText) {
  const d = decodeJwt(token);
  if (d.errors.length || !d.header) return { result: 'notJwt' };
  const alg = String(d.header.alg || '');
  if (!alg || /^none$/i.test(alg)) return { result: 'invalid', reason: 'algNone' };
  let imp;
  try { imp = await importFor(alg.toUpperCase(), String(keyText || ''), typeof d.header.kid === 'string' ? d.header.kid : undefined); } catch (e) { return { result: 'badKey', reason: e.message }; }
  if (!imp) return { result: 'unsupported', alg };
  try {
    const ok = await subtle.verify(imp.algo, imp.key, b64uDecode(d.signature), enc.encode(d.parts[0] + '.' + d.parts[1]));
    return { result: ok ? 'valid' : 'invalid', alg };
  } catch (e) { return { result: 'invalid', alg, reason: e.message }; }
}

/** Fabrique un jeton HS256 (seulement pour des essais). */
export async function signJwt(header, payload, secret) {
  const h = { alg: 'HS256', typ: 'JWT', ...(header || {}) };
  if (h.alg !== 'HS256') throw new Error('onlyHs256');
  const data = b64uFromText(JSON.stringify(h)) + '.' + b64uFromText(JSON.stringify(payload || {}));
  const key = await subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await subtle.sign('HMAC', key, enc.encode(data)));
  return data + '.' + b64uEncode(sig);
}

/** Jeton d'essai pour découvrir l'outil (secret « essai », expire dans 1 h). */
export async function sampleJwt(now = Math.floor(Date.now() / 1000)) {
  return signJwt({}, { sub: 'u-1042', name: 'Awa Diallo', role: 'member', email: 'awa@exemple.test', iss: 'https://exemple.test', aud: 'boite-a-outils', iat: now, exp: now + 3600, jti: 'essai-' + now }, 'essai');
}
