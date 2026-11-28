/* « Que sait ce site de moi ? » : ce qu'un site apprend sur un visiteur dès l'ouverture d'une page.
   Moteur pur : il reçoit un objet `env` (valeurs déjà lues dans le navigateur, ou fictives pour les essais)
   et rend des constats. Aucune lecture du navigateur ici, aucun appel réseau.

   Un constat : { key, value, level } ; key : clé de texte de l'étiquette ; value : texte brut, ou
   { k, vars } (clé de texte à traduire), ou un tableau de ces deux formes ; level : 'info' | 'warn' | 'bad'.
   Une rubrique : { id, items, advice } (advice et « ce que ça révèle » sont des clés de texte ex.rev.<id> / ex.adv.<id>). */

/** Adresse de la fonction serveur qui renvoie l'adresse IP et la position approximative. null tant qu'elle n'existe pas. */
export const SERVER_ENDPOINT = null;

/** Polices courantes dont la présence est testée par mesure de largeur. */
export const FONT_CANDIDATES = ['Arial', 'Verdana', 'Times New Roman', 'Courier New', 'Georgia', 'Tahoma', 'Trebuchet MS', 'Comic Sans MS', 'Impact', 'Calibri', 'Cambria', 'Segoe UI', 'Helvetica', 'Ubuntu', 'Roboto'];

/** Paramètres d'adresse qui servent au pistage marketing. */
const TRACKING_PARAMS = /^(utm_\w+|fbclid|gclid|dclid|msclkid|mc_eid|mc_cid|yclid|igshid|ttclid|twclid|_hsenc|_hsmi|vero_id|oly_enc_id|oly_anon_id|wickedid|ref|referrer|s_kwcid)$/i;

const tv = (k, vars) => ({ k, vars });
const yesNo = b => tv(b ? 'ex.v.yes' : 'ex.v.no');
const has = v => v !== undefined && v !== null && v !== '';

/* ---------- agent utilisateur ---------- */
/** Lit navigateur, version, système et type d'appareil dans la chaîne User-Agent. */
export function parseUserAgent(ua) {
  ua = String(ua || '');
  const r = { browser: '', version: '', os: '', osVersion: '', mobile: false, inApp: '' };
  const grab = re => { const m = re.exec(ua); return m ? m[1].replace(/_/g, '.') : ''; };
  // système
  if (/Windows NT 10\.0/.test(ua)) { r.os = 'Windows'; r.osVersion = '10/11'; }
  else if (/Windows NT 6\.3/.test(ua)) { r.os = 'Windows'; r.osVersion = '8.1'; }
  else if (/Windows NT 6\.2/.test(ua)) { r.os = 'Windows'; r.osVersion = '8'; }
  else if (/Windows NT 6\.1/.test(ua)) { r.os = 'Windows'; r.osVersion = '7'; }
  else if (/Windows/.test(ua)) { r.os = 'Windows'; }
  else if (/Android/.test(ua)) { r.os = 'Android'; r.osVersion = grab(/Android ([\d.]+)/); }
  else if (/iPhone|iPad|iPod/.test(ua)) { r.os = 'iOS'; r.osVersion = grab(/OS (\d+[_.]\d+(?:[_.]\d+)?)/); }
  else if (/CrOS/.test(ua)) { r.os = 'ChromeOS'; }
  else if (/Mac OS X/.test(ua)) { r.os = 'macOS'; r.osVersion = grab(/Mac OS X (\d+[_.]\d+(?:[_.]\d+)?)/); }
  else if (/Linux/.test(ua)) { r.os = 'Linux'; }
  // navigateur : l'ordre compte, les navigateurs dérivés de Chrome gardent « Chrome » dans la chaîne
  const tests = [
    ['Opera Mini', /Opera Mini\/([\d.]+)/], ['Opera', /OPT\/([\d.]+)/],
    ['Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/], ['Opera', /OPR\/([\d.]+)/], ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
    ['Brave', /Brave\/([\d.]+)/], ['Vivaldi', /Vivaldi\/([\d.]+)/], ['Yandex', /YaBrowser\/([\d.]+)/], ['UC Browser', /UCBrowser\/([\d.]+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/], ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/], ['Safari', /Version\/([\d.]+).*Safari/]
  ];
  for (const [name, re] of tests) { const m = re.exec(ua); if (m) { r.browser = name; r.version = m[1]; break; } }
  if (!r.browser && /Safari/.test(ua)) r.browser = 'Safari';
  /* Page ouverte dans le navigateur intégré d'une application (lien touché dans Facebook, Instagram…) : l'application
     peut suivre ce qui s'y passe. Android le signale par « ; wv) », les applications par leur nom dans la chaîne. */
  const apps = [['Facebook', /FBAN|FBAV|FB_IAB/], ['Instagram', /Instagram/], ['TikTok', /musical_ly|BytedanceWebview|TikTok/i], ['Snapchat', /Snapchat/], ['LinkedIn', /LinkedInApp/], ['Messenger', /MessengerForiOS|Orca-Android/], ['WeChat', /MicroMessenger/], ['Line', /\bLine\//]];
  const app = apps.find(([, re]) => re.test(ua));
  if (app) r.inApp = app[0];
  else if (/; wv\)/.test(ua) || (/iPhone|iPad|iPod/.test(ua) && /AppleWebKit/.test(ua) && !/Safari\//.test(ua))) r.inApp = 'app';
  r.mobile = /Mobi|Android|iPhone|iPad|iPod/.test(ua) && !/Windows NT/.test(ua);
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua))) r.mobile = true;
  return r;
}

/** Nom et version du navigateur d'après userAgentData (si présent) ou la chaîne User-Agent. */
function browserInfo(env) {
  const parsed = parseUserAgent(env.ua);
  const d = env.uaData;
  if (d && Array.isArray(d.brands) && d.brands.length) {
    const known = d.brands.filter(b => b && b.brand && !/Not.A.Brand|Chromium/i.test(b.brand));
    const b = known[0] || d.brands.find(b => b && /Chromium/i.test(b.brand));
    if (b) { parsed.browser = b.brand.replace('Microsoft ', '').replace('Google ', ''); parsed.version = b.version || parsed.version; }
    if (d.platform) parsed.os = d.platform;
    if (typeof d.mobile === 'boolean') parsed.mobile = d.mobile;
  }
  return parsed;
}

/* ---------- empreinte ---------- */
/** Chaîne stable d'une visite à l'autre (sans cookies) à partir des traits de l'appareil. */
export function fingerprintInput(env) {
  const s = env.screen || {}, g = env.gpu || {};
  return [
    env.ua || '', env.platform || '', s.w, s.h, s.depth, s.dpr, env.touch, env.cores, env.memory, env.language, (env.languages || []).join(','),
    env.timezone || '', g.vendor || '', g.renderer || '', (env.fonts || []).join(','), env.canvasHash || ''
  ].map(x => (x === undefined || x === null ? '' : String(x))).join('|');
}

/** SHA-256 hexadécimal (WebCrypto, présent dans le navigateur et dans Node). */
export async function sha256Hex(text) {
  const cr = globalThis.crypto;
  const buf = await cr.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- constats ---------- */
function deviceSection(env) {
  const items = [];
  const b = browserInfo(env);
  if (b.browser) items.push({ key: 'ex.i.browser', value: b.browser + (b.version ? ' ' + b.version : ''), level: 'info' });
  if (b.os) items.push({ key: 'ex.i.os', value: b.os + (b.osVersion ? ' ' + b.osVersion : ''), level: 'info' });
  if (has(env.ua)) items.push({ key: 'ex.i.kind', value: tv(b.mobile ? 'ex.v.mobile' : 'ex.v.desktop'), level: 'info' });
  if (b.inApp) items.push({ key: 'ex.i.inApp', value: b.inApp === 'app' ? tv('ex.v.inAppUnknown') : tv('ex.v.inApp', { app: b.inApp }), level: 'warn' });
  const hi = env.uaHigh || {};
  if (has(hi.model)) items.push({ key: 'ex.i.model', value: String(hi.model), level: 'warn' });
  if (has(hi.platformVersion)) items.push({ key: 'ex.i.osExact', value: [hi.platform || b.os, hi.platformVersion].filter(Boolean).join(' '), level: 'info' });
  if (has(hi.architecture)) items.push({ key: 'ex.i.arch', value: [hi.architecture, hi.bitness ? hi.bitness + ' bits' : ''].filter(Boolean).join(', '), level: 'info' });
  const s = env.screen;
  if (s && s.w) items.push({ key: 'ex.i.screen', value: tv('ex.v.screen', { w: s.w, h: s.h, dpr: s.dpr || 1, depth: s.depth || '' }), level: 'info' });
  const w = env.window;
  if (w && w.w) items.push({ key: 'ex.i.window', value: w.w + ' × ' + w.h, level: 'info' });
  if (has(env.touch)) items.push({ key: 'ex.i.touch', value: env.touch > 0 ? tv('ex.v.touchPoints', { n: env.touch }) : tv('ex.v.no'), level: 'info' });
  if (has(env.cores)) items.push({ key: 'ex.i.cores', value: String(env.cores), level: 'info' });
  if (has(env.memory)) items.push({ key: 'ex.i.memory', value: tv('ex.v.gb', { n: env.memory }), level: 'info' });
  else if (has(env.ua)) items.push({ key: 'ex.i.memory', value: tv('ex.v.notExposed'), level: 'info' });
  const g = env.gpu;
  if (g && (g.renderer || g.vendor)) items.push({ key: 'ex.i.gpu', value: [g.vendor, g.renderer].filter(Boolean).join(' · '), level: 'warn' });
  const p = env.prefs;
  if (p) {
    if (has(p.dark)) items.push({ key: 'ex.i.theme', value: tv(p.dark ? 'ex.v.dark' : 'ex.v.light'), level: 'info' });
    const access = [p.reducedMotion ? tv('ex.v.reducedMotion') : null, p.moreContrast ? tv('ex.v.moreContrast') : null, p.forcedColors ? tv('ex.v.forcedColors') : null].filter(Boolean);
    items.push({ key: 'ex.i.access', value: access.length ? access : tv('ex.v.none'), level: access.length ? 'warn' : 'info' });
  }
  const m = env.media;
  if (m && (has(m.cameras) || has(m.mics))) items.push({ key: 'ex.i.media', value: tv('ex.v.media', { cameras: m.cameras || 0, mics: m.mics || 0, speakers: m.speakers || 0 }), level: 'info' });
  if (has(env.voices) && env.voices > 0) items.push({ key: 'ex.i.voices', value: String(env.voices), level: 'info' });
  const bat = env.battery;
  if (bat && has(bat.level)) items.push({ key: 'ex.i.battery', value: [tv('ex.v.percent', { n: Math.round(bat.level * 100) }), tv(bat.charging ? 'ex.v.charging' : 'ex.v.notCharging')], level: 'warn' });
  else if (has(env.ua)) items.push({ key: 'ex.i.battery', value: tv('ex.v.notExposed'), level: 'info' });
  return { id: 'device', items, advice: 'ex.adv.device' };
}
function localeSection(env) {
  const items = [];
  if (has(env.language)) items.push({ key: 'ex.i.language', value: env.language + (env.languages && env.languages.length > 1 ? ' (' + env.languages.join(', ') + ')' : ''), level: 'info' });
  if (has(env.timezone)) items.push({ key: 'ex.i.timezone', value: env.timezone + (has(env.tzOffset) ? ' (UTC' + (env.tzOffset <= 0 ? '+' : '-') + Math.abs(env.tzOffset) / 60 + ')' : ''), level: 'info' });
  if (has(env.localTime)) items.push({ key: 'ex.i.localTime', value: env.localTime, level: 'info' });
  if (has(env.dateFormat)) items.push({ key: 'ex.i.dateFormat', value: env.dateFormat, level: 'info' });
  if (has(env.numberFormat)) items.push({ key: 'ex.i.numberFormat', value: env.numberFormat, level: 'info' });
  return { id: 'locale', items, advice: 'ex.adv.locale' };
}
function networkSection(env) {
  const items = [];
  const c = env.connection;
  if (c && (c.effectiveType || c.type)) items.push({ key: 'ex.i.connType', value: [c.type, c.effectiveType].filter(Boolean).join(' · '), level: 'info' });
  if (c && has(c.downlink)) items.push({ key: 'ex.i.downlink', value: tv('ex.v.mbps', { n: c.downlink }) , level: 'info' });
  if (c && has(c.rtt)) items.push({ key: 'ex.i.rtt', value: tv('ex.v.ms', { n: c.rtt }), level: 'info' });
  if (c && has(c.saveData)) items.push({ key: 'ex.i.saveData', value: yesNo(c.saveData), level: 'info' });
  if (has(env.online)) items.push({ key: 'ex.i.online', value: yesNo(env.online), level: 'info' });
  if (!items.length) items.push({ key: 'ex.i.connType', value: tv('ex.v.notExposed'), level: 'info' });
  const w = env.webrtc;
  if (w) {
    if (!w.supported) items.push({ key: 'ex.i.webrtc', value: tv('ex.v.webrtcOff'), level: 'info' });
    else if (w.addresses && w.addresses.length) items.push({ key: 'ex.i.webrtc', value: tv('ex.v.webrtcLeak', { list: w.addresses.join(', ') }), level: 'warn' });
    else if (w.masked) items.push({ key: 'ex.i.webrtc', value: tv('ex.v.webrtcMasked'), level: 'info' });
    else items.push({ key: 'ex.i.webrtc', value: tv('ex.v.webrtcNone'), level: 'info' });
  }
  return { id: 'network', items, advice: 'ex.adv.network' };
}
function originSection(env) {
  const items = [];
  const ref = env.referrer || '';
  if (ref) {
    let host = ref; try { host = new URL(ref).host; } catch (e) { /* texte brut */ }
    const same = env.ownHost && host === env.ownHost;
    items.push({ key: 'ex.i.referrer', value: ref, level: same ? 'info' : 'warn' });
  } else items.push({ key: 'ex.i.referrer', value: tv('ex.v.noReferrer'), level: 'info' });
  if (has(env.historyLength)) items.push({ key: 'ex.i.history', value: tv('ex.v.pages', { n: env.historyLength }), level: 'info' });
  const params = env.urlParams || {};
  const keys = Object.keys(params);
  if (keys.length) {
    const tracking = keys.filter(k => TRACKING_PARAMS.test(k));
    items.push({ key: 'ex.i.params', value: keys.map(k => k + '=' + params[k]).join(' · '), level: tracking.length ? 'warn' : 'info' });
    if (tracking.length) items.push({ key: 'ex.i.tracking', value: tracking.join(', '), level: 'warn' });
  }
  return { id: 'origin', items, advice: 'ex.adv.origin' };
}
function privacySection(env) {
  const items = [];
  items.push({ key: 'ex.i.dnt', value: tv(env.dnt ? 'ex.v.on' : 'ex.v.off'), level: 'info' });
  items.push({ key: 'ex.i.gpc', value: tv(env.gpc ? 'ex.v.on' : 'ex.v.off'), level: 'info' });
  if (has(env.cookies)) items.push({ key: 'ex.i.cookies', value: yesNo(env.cookies), level: 'info' });
  const st = env.storage;
  if (st && has(st.quota)) items.push({ key: 'ex.i.storage', value: tv('ex.v.storage', { quota: Math.round(st.quota / 1048576), usage: Math.round((st.usage || 0) / 1024) }), level: 'info' });
  else items.push({ key: 'ex.i.storage', value: tv('ex.v.notExposed'), level: 'info' });
  items.push({ key: 'ex.i.private', value: tv('ex.v.privateUnknown'), level: 'info' });
  const perms = env.permissions || {};
  for (const name of ['camera', 'microphone', 'geolocation', 'notifications', 'clipboard-read']) {
    const state = perms[name];
    if (!state || state === 'unsupported') continue;
    items.push({ key: 'ex.p.' + name, value: tv('ex.v.perm.' + state), level: state === 'granted' ? 'warn' : 'info' });
  }
  return { id: 'privacy', items, advice: 'ex.adv.privacy' };
}
function fingerprintSection(env) {
  const items = [];
  if (env.fingerprint) items.push({ key: 'ex.i.fingerprint', value: String(env.fingerprint).slice(0, 12), level: 'warn' });
  const fonts = env.fonts || [];
  if (env.fontsTested) items.push({ key: 'ex.i.fonts', value: tv('ex.v.fonts', { n: fonts.length, total: env.fontsTested }), level: 'info' });
  if (has(env.canvasHash)) items.push({ key: 'ex.i.canvas', value: String(env.canvasHash).slice(0, 12), level: 'info' });
  if (has(env.webglHash)) items.push({ key: 'ex.i.webglPrint', value: String(env.webglHash).slice(0, 12), level: 'info' });
  else if (env.fontsTested) items.push({ key: 'ex.i.webglPrint', value: tv('ex.v.notExposed'), level: 'info' });
  if (has(env.audioHash)) items.push({ key: 'ex.i.audioPrint', value: String(env.audioHash).slice(0, 12), level: 'info' });
  else if (env.fontsTested) items.push({ key: 'ex.i.audioPrint', value: tv('ex.v.notExposed'), level: 'info' });
  const traits = ['ua', 'timezone', 'language', 'cores', 'memory', 'fonts', 'canvasHash'].filter(k => has(env[k]) && !(Array.isArray(env[k]) && !env[k].length)).length + (env.screen && env.screen.w ? 1 : 0) + (env.gpu && env.gpu.renderer ? 1 : 0);
  items.push({ key: 'ex.i.traits', value: String(traits), level: traits >= 7 ? 'warn' : 'info' });
  return { id: 'fingerprint', items, advice: 'ex.adv.fingerprint' };
}
function ipSection(env) {
  const items = [];
  const ip = env.ip;
  if (ip && ip.ip) {
    items.push({ key: 'ex.i.ip', value: ip.ip, level: 'warn' });
    /* nom inscrit au registre, puis ce qui aide à le reconnaître : le domaine de l'opérateur (orange.ma) ou, à défaut, le nom du réseau */
    const extra = ip.domain && ip.domain !== ip.org ? ip.domain : ip.network && ip.network !== ip.org ? ip.network : '';
    if (ip.org) items.push({ key: 'ex.i.isp', value: ip.org + (extra ? ' (' + extra + ')' : ''), level: 'warn' });
    else items.push({ key: 'ex.i.isp', value: tv(ip.looked ? 'ex.v.ispUnknown' : 'ex.v.ispAsk'), level: 'info' });
    if (ip.range) items.push({ key: 'ex.i.range', value: ip.range, level: 'info' });
    const place = [ip.city, ip.countryName || ip.country].filter(Boolean).join(', ');
    if (place) items.push({ key: 'ex.i.place', value: place, level: 'warn' });
    if (!ip.city) items.push({ key: 'ex.i.city', value: tv('ex.v.cityNote'), level: 'info' });
    const hdr = ip.headers || {};
    const names = Object.keys(hdr);
    if (names.length) items.push({ key: 'ex.i.headers', value: names.map(n => n + ': ' + hdr[n]).join(' · '), level: 'info' });
  } else items.push({ key: 'ex.i.ip', value: tv(env.ipError ? 'ex.v.ipError' : 'ex.v.ipSoon'), level: 'info' });
  return { id: 'ip', items, advice: 'ex.adv.ip' };
}

/** Tous les constats, rubrique par rubrique. `env` peut être vide : rien ne plante. */
export function collect(env) {
  env = env || {};
  return { sections: [deviceSection(env), localeSection(env), networkSection(env), originSection(env), privacySection(env), fingerprintSection(env), ipSection(env)] };
}

/** Niveau global : 'bad' si un constat l'est, sinon 'warn' si un l'est, sinon 'ok'. */
export function overallLevel(result) {
  const levels = result.sections.flatMap(s => s.items.map(i => i.level));
  return levels.includes('bad') ? 'bad' : levels.includes('warn') ? 'warn' : 'ok';
}
