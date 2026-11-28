/* Accès au serveur (projet Supabase) pour les quelques outils qui en ont besoin : secret à usage unique,
   destination réelle d'un lien, adresse IP. Tout le reste de la boîte à outils tourne sans serveur.
   Tant que SERVER.url est vide, ces fonctions répondent « pas de serveur » et les outils l'expliquent. */

/* À renseigner quand le serveur est en place : adresse du projet et clé publique « anon » (elle est faite pour
   être dans une page web ; les droits sont tenus par les règles côté base). Ajouter l'adresse à connect-src dans tools.html. */
export const SERVER = { url: 'https://pdjbqdwurwgxzghehldr.supabase.co', key: 'sb_publishable_HdNHgnLV2qssIAZiE-_aZg_3uRGwrbl' };

/* En local (127.0.0.1), un serveur factice peut être branché sans toucher au code : localStorage.tb_server = '1'. */
try {
  if (typeof location !== 'undefined' && /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && localStorage.getItem('tb_server') === '1') {
    SERVER.url = location.origin; SERVER.key = 'local';
  }
} catch (e) { /* stockage indisponible */ }

export const hasServer = () => !!(SERVER.url && SERVER.key);

export class ApiError extends Error {
  constructor(code, status, detail) { super(code); this.code = code; this.status = status; this.detail = detail; }
}

async function call(path, body, timeoutMs) {
  if (!hasServer()) throw new ApiError('noServer', 0);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(SERVER.url + path, {
      method: 'POST', signal: ctl.signal, referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json', apikey: SERVER.key, Authorization: 'Bearer ' + SERVER.key },
      body: JSON.stringify(body || {})
    });
  } catch (e) {
    throw new ApiError(e.name === 'AbortError' ? 'timeout' : 'network', 0);
  } finally { clearTimeout(timer); }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!res.ok) {
    /* PostgREST renvoie { message, code, details, hint } ; nos fonctions lèvent des messages courts (quota, introuvable...) */
    const msg = data && typeof data === 'object' ? (data.message || data.error || '') : String(data || '');
    const code = /plein|complet|satur/i.test(msg) ? 'busy' : /quota/i.test(msg) ? 'quota' : /introuvable|not found/i.test(msg) ? 'notFound' : /trop (gros|long)|too (big|long)/i.test(msg) ? 'tooBig' : res.status === 429 ? 'quota' : 'server';
    throw new ApiError(code, res.status, msg);
  }
  return data;
}

/** Appel d'une fonction SQL exposée (PostgREST : /rest/v1/rpc/<nom>). */
export const rpc = (name, args, timeoutMs = 15000) => call('/rest/v1/rpc/' + name, args, timeoutMs);
/** Appel d'une fonction serveur (Edge Function : /functions/v1/<nom>). */
export const fn = (name, args, timeoutMs = 20000) => call('/functions/v1/' + name, args, timeoutMs);
