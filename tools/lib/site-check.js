/* Bilan de sécurité d'un site : lecture de la réponse du serveur de la boîte à outils (route outils/site)
   et production de contrôles lisibles par un non-technicien. Moteur pur, testable avec Node.
   Chaque contrôle : { id, group, level: 'ok'|'warn'|'bad'|'info', value, weight, fix }.
   Les textes sont des clés i18n : `st.c.<id>` (ce qui est vérifié) et `fix` (comment corriger, `st.fix.<id>` par défaut,
   ou une variante propre à l'hébergeur quand la correction habituelle y est impossible). */

export const GROUPS = ['tls', 'headers', 'cookies', 'leaks', 'content', 'practices'];
/* groupes qui décrivent la page reçue : sans objet quand le site a refusé la visite ou répondu par une erreur */
const PAGE_GROUPS = ['headers', 'cookies', 'content'];

/** Directives d'une Content-Security-Policy : { 'script-src': ['...'], ... } (noms en minuscules). */
export function parseCsp(value) {
  const out = {};
  for (const part of String(value || '').split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    const name = tokens[0].toLowerCase();
    if (!(name in out)) out[name] = tokens.slice(1).map(v => v.replace(/^'|'$/g, '').toLowerCase());
  }
  return out;
}

/* Rôle d'un cookie d'après son nom. Un cookie sans date n'est pas pour autant un cookie de connexion :
   « lang=fr » vit aussi le temps de la visite. Seul le nom dit ce qu'il transporte. */
const SESSION_NAME = /sess|(^|[^a-z])sid([^a-z]|$)|auth|token|login|logged|jwt|remember|phpsessid|jsessionid|asp\.net|(^|[^a-z])user/i;
const CSRF_NAME = /csrf|xsrf/i;
/* cookies posés par un répartiteur de charge ou un pare-feu : le propriétaire du site ne règle pas leurs attributs */
const INFRA_NAME = /^(__cf_bm|_cfuvid|cf_clearance|__cflb|__cfruid|awsalb|awselb|visid_incap_|incap_ses_|nlbi_|ak_bmsc|bm_s[vz]|bm_mi|_abck|datadome|__ddg|bigipserver|arraffinity|sucuri_cloudproxy)/i;

/** Un en-tête Set-Cookie : { name, secure, httpOnly, sameSite, maxAge, expires, kind, session } ; kind : session | csrf | infra | other */
export function parseCookie(setCookie) {
  const parts = String(setCookie || '').split(';').map(s => s.trim());
  const [name] = (parts[0] || '').split('=');
  const attrs = {};
  for (const p of parts.slice(1)) { const [k, v] = p.split('='); attrs[(k || '').trim().toLowerCase()] = v === undefined ? true : v.trim(); }
  const bare = (name || '').replace(/^__(Host|Secure)-/i, '');
  const kind = INFRA_NAME.test(bare) ? 'infra' : CSRF_NAME.test(bare) ? 'csrf' : SESSION_NAME.test(bare) ? 'session' : 'other';
  return {
    name: name || '', secure: !!attrs.secure, httpOnly: !!attrs.httponly,
    sameSite: typeof attrs.samesite === 'string' ? attrs.samesite.toLowerCase() : null,
    maxAge: attrs['max-age'] !== undefined ? +attrs['max-age'] : null, expires: attrs.expires || null,
    kind, session: kind === 'session'
  };
}

/** Hébergement reconnu d'après les en-têtes : là où l'on ajoute (ou non) des en-têtes n'est pas le même partout. */
export function detectPlatform(headers) {
  const H = headers || {};
  const server = String(H.server || '').toLowerCase();
  if (/github\.com/.test(server) || H['x-github-request-id']) return 'github';
  if (H['x-vercel-id'] || server === 'vercel') return 'vercel';
  if (H['x-nf-request-id'] || /netlify/.test(server)) return 'netlify';
  if (/cloudflare/.test(server) || H['cf-ray']) return 'cloudflare';
  if (/apache|litespeed/.test(server)) return 'apache';
  if (/nginx|openresty/.test(server)) return 'nginx';
  if (/microsoft-iis/.test(server)) return 'iis';
  return null;
}

const serverVersion = v => /\d+\.\d+/.test(String(v || ''));
const hstsMaxAge = v => { const m = /max-age\s*=\s*"?(\d+)/i.exec(String(v || '')); return m ? +m[1] : null; };
const BLOCKED_STATUS = [401, 403, 406, 429];

/** Bilan : { score, level ('bad'|'warn'|'ok'), checks, groups: {id: {checks, level, skipped}}, priorities, unreachable, partial, platform, cms, cspSource } */
export function analyzeSite(r) {
  const checks = [];
  const add = (group, id, level, value, weight, fix) => checks.push({ group, id, level, value: value === undefined || value === null ? '' : String(value), weight, fix: fix || 'st.fix.' + id });
  /* gardes de type : une réponse incomplète ou mal formée du serveur ne fait pas planter le bilan */
  r = r && typeof r === 'object' ? r : {};
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  r = { ...r, cookies: Array.isArray(r.cookies) ? r.cookies.filter(c => typeof c === 'string') : [], caa: Array.isArray(r.caa) ? r.caa : [], securityTxt: obj(r.securityTxt), robots: obj(r.robots) };
  const H = {}; for (const [k, v] of Object.entries(obj(r.headers))) H[String(k).toLowerCase()] = String(v);
  const https = obj(r.https), http = obj(r.http), html = { ...obj(r.html), forms: Array.isArray(obj(r.html).forms) ? obj(r.html).forms.filter(f => f && typeof f === 'object') : [], httpResources: +obj(r.html).httpResources || 0 };
  if (Array.isArray(http.hops)) http.hops = http.hops.filter(x => x && typeof x.url === 'string'); else delete http.hops;
  const status = +https.status || 0;

  /* Une réponse, même d'erreur, prouve que le https fonctionne. Mais un refus (403 d'un pare-feu anti-robot) ou une
     panne (5xx) ne montre pas la vraie page : on ne juge alors ni ses en-têtes, ni ses cookies, ni son contenu. */
  const httpsOk = status > 0 || !!https.ok;
  const partial = !httpsOk ? null
    : BLOCKED_STATUS.includes(status) || (status === 503 && (!!H['cf-mitigated'] || /cloudflare/i.test(H.server || ''))) ? 'blocked'
    : status >= 500 ? 'error' : null;
  const platform = detectPlatform(H);
  const cms = /wordpress/i.test(html.generator || '') || /wp-json/i.test(H.link || '') || H['x-pingback'] ? 'wordpress' : null;
  /* GitHub Pages ne laisse pas ajouter d'en-têtes : y conseiller « ajoutez l'en-tête X » ne sert à rien */
  const noHeaders = platform === 'github';
  const blockedFix = noHeaders ? 'st.fix.blocked.github' : undefined;

  /* 1. chiffrement */
  add('tls', 'https', httpsOk ? 'ok' : 'bad', httpsOk ? (https.finalUrl || r.url || '') : (https.error || https.status || ''), 12);
  const chain = (http.hops || []).map(x => x.url + (x.status ? ' (' + x.status + ')' : '')).join(' > ');
  if (http.ok === false && !http.status && httpsOk) add('tls', 'httpRedirect', 'ok', '', 6);
  else add('tls', 'httpRedirect', http.toHttps ? 'ok' : httpsOk ? 'bad' : 'info', chain || (http.toHttps ? (http.location || '') : (http.status ? String(http.status) : '')), 6);
  const hsts = H['strict-transport-security'];
  const age = hstsMaxAge(hsts);
  if (!httpsOk || partial) { /* pas jugé */ }
  else if (!hsts) add('tls', 'hsts', 'warn', '', 4, blockedFix);
  else if (age === null || age < 15552000) add('tls', 'hsts', 'warn', hsts, 4, blockedFix);
  else add('tls', 'hsts', 'ok', hsts, 4);
  if (hsts && !partial) {
    add('tls', 'hstsSub', /includesubdomains/i.test(hsts) ? 'ok' : 'info', hsts, 1, blockedFix);
    add('tls', 'hstsPreload', /preload/i.test(hsts) ? 'ok' : 'info', hsts, 0);
  }

  let cspSource = null;
  if (!partial) {
    /* 2. en-têtes de protection */
    const headerCsp = H['content-security-policy'];
    const metaCsp = html.metaCsp ? String(html.metaCsp) : '';
    const reportOnly = H['content-security-policy-report-only'];
    const cspRaw = headerCsp || metaCsp;
    cspSource = headerCsp ? 'header' : metaCsp ? 'meta' : null;
    const csp = cspRaw ? parseCsp(cspRaw) : null;
    if (!csp && reportOnly) add('headers', 'cspReportOnly', 'warn', reportOnly, 8);
    else if (!csp) add('headers', 'csp', 'warn', '', 8, noHeaders ? 'st.fix.csp.github' : undefined);
    else {
      add('headers', 'csp', 'ok', cspRaw, 5);
      /* déclarée dans la page : elle protège, mais frame-ancestors, sandbox et les rapports y sont ignorés */
      if (cspSource === 'meta') add('headers', 'cspMeta', 'info', '', 0);
      const script = csp['script-src'] || csp['default-src'];
      if (!script) add('headers', 'cspWildcard', 'warn', '', 3, 'st.fix.cspNoScript');
      else {
        const trusted = script.some(v => /^(nonce-|sha(256|384|512)-)/.test(v));   // jeton ou empreinte : le navigateur ignore alors unsafe-inline
        const open = trusted && script.includes('strict-dynamic') ? [] : script.filter(v => v === '*' || v === 'https:' || v === 'http:' || v === 'data:' || /^https?:\/\/\*$/.test(v));
        add('headers', 'cspWildcard', open.length ? 'warn' : 'ok', open.join(' '), 3);
        const inline = script.includes('unsafe-inline') && !trusted;
        add('headers', 'cspInline', inline ? 'warn' : 'ok', inline ? "'unsafe-inline'" : '', 3);
        const evals = script.includes('unsafe-eval');
        add('headers', 'cspEval', evals ? 'warn' : 'ok', evals ? "'unsafe-eval'" : '', 1);
      }
      const def = csp['default-src'];
      const closed = list => !!list && list.every(v => v === 'none' || v === 'self');
      add('headers', 'cspObject', closed(csp['object-src'] || def) ? 'ok' : 'info', csp['object-src'] ? 'object-src ' + csp['object-src'].join(' ') : '', 1);
      add('headers', 'cspBase', csp['base-uri'] ? 'ok' : 'info', csp['base-uri'] ? 'base-uri ' + csp['base-uri'].join(' ') : '', 1);
      if (!def) add('headers', 'cspDefault', 'info', '', 1);
    }
    const xfo = H['x-frame-options'];
    const xfoOk = /^\s*(deny|sameorigin)\s*$/i.test(xfo || '');
    const ancestors = headerCsp ? parseCsp(headerCsp)['frame-ancestors'] : null;   // sans effet dans une balise meta
    const ancestorsOk = !!ancestors && !ancestors.some(v => v === '*' || v === 'https:' || v === 'http:');
    add('headers', 'framing', xfoOk || ancestorsOk ? 'ok' : 'warn', xfo ? 'X-Frame-Options: ' + xfo : ancestors ? 'frame-ancestors ' + ancestors.join(' ') : '', 4, blockedFix);
    const xcto = H['x-content-type-options'];
    add('headers', 'nosniff', /nosniff/i.test(xcto || '') ? 'ok' : 'warn', xcto || '', 3, blockedFix);
    const ref = H['referrer-policy'] || (html.metaReferrer ? String(html.metaReferrer) : '');
    add('headers', 'referrer', !ref ? 'info' : /unsafe-url/i.test(ref) ? 'warn' : 'ok', ref, 1, noHeaders ? 'st.fix.referrer.github' : /unsafe-url/i.test(ref) ? 'st.fix.referrerUnsafe' : undefined);
    add('headers', 'permissions', H['permissions-policy'] ? 'ok' : 'info', H['permissions-policy'] || '', 1, blockedFix);
    add('headers', 'coop', H['cross-origin-opener-policy'] ? 'ok' : 'info', H['cross-origin-opener-policy'] || '', 1, blockedFix);
    add('headers', 'corp', H['cross-origin-resource-policy'] ? 'ok' : 'info', H['cross-origin-resource-policy'] || '', 0, blockedFix);
    /* en-tête d'un autre âge : activé, il a servi à des attaques ; les navigateurs actuels l'ignorent */
    const xxp = H['x-xss-protection'];
    if (xxp && !/^\s*0/.test(xxp)) add('headers', 'xssProtection', 'info', xxp, 0);
    const acao = H['access-control-allow-origin'];
    if (acao && acao.trim() === '*') add('headers', 'corsOpen', /true/i.test(H['access-control-allow-credentials'] || '') ? 'warn' : 'info', 'Access-Control-Allow-Origin: *', /true/i.test(H['access-control-allow-credentials'] || '') ? 2 : 0);

    /* 3. cookies */
    const cookies = (r.cookies || []).map(parseCookie).filter(c => c.name);
    if (!cookies.length) add('cookies', 'none', 'ok', '', 0);
    for (const c of cookies) {
      if (c.kind === 'infra') { add('cookies', 'cookieInfra', 'info', c.name, 0); continue; }
      const session = c.kind === 'session';
      /* seul un cookie de connexion volé donne accès à un compte : c'est le seul cas grave */
      const w = session ? 1 : c.kind === 'csrf' ? 0.4 : 0.2;
      add('cookies', 'secure', c.secure ? 'ok' : session ? 'bad' : 'warn', c.name, 10 * w, session ? undefined : 'st.fix.secureMinor');
      /* un jeton anti-CSRF doit souvent rester lisible par les scripts de la page : on ne le lui reproche pas */
      if (c.kind !== 'csrf') add('cookies', 'httpOnly', c.httpOnly ? 'ok' : session ? 'warn' : 'info', c.name, 5 * w, session ? undefined : 'st.fix.httpOnlyMinor');
      add('cookies', 'sameSite', c.sameSite ? 'ok' : 'info', c.name + (c.sameSite ? ' (' + c.sameSite + ')' : ''), 2 * w);
    }
  }

  /* 4. fuites d'information */
  const server = H.server;
  if (!partial) {
    add('leaks', 'server', server && serverVersion(server) ? 'warn' : 'ok', server || '', 3);
    add('leaks', 'poweredBy', H['x-powered-by'] ? 'warn' : 'ok', H['x-powered-by'] || '', 3);
    if (html.generator) add('leaks', 'generator', 'info', html.generator, 1);
  }
  /* fichiers de travail oubliés en ligne : le serveur dit seulement s'ils répondent, jamais leur contenu */
  if (r.exposed && typeof r.exposed === 'object') {
    const found = [r.exposed.git ? '/.git/HEAD' : '', r.exposed.env ? '/.env' : ''].filter(Boolean);
    add('leaks', 'exposedFiles', found.length ? 'bad' : 'ok', found.join(', '), 10);
  }

  /* 5. contenu */
  if (!partial) {
    const forms = html.forms || [];
    const badForms = forms.filter(f => f.secure === false || /^http:\/\//i.test(f.action || ''));
    if (forms.length) add('content', 'forms', badForms.length ? 'bad' : 'ok', badForms.length ? badForms.map(f => f.action).join(', ') : String(forms.length), 8);
    if (httpsOk) add('content', 'mixed', html.httpResources > 0 ? 'warn' : 'ok', html.httpResources > 0 ? String(html.httpResources) : '', 4);
    if (html.externalScripts > 0) add('content', 'sri', html.externalNoSri > 0 ? 'info' : 'ok', html.externalNoSri + ' / ' + html.externalScripts, 0);
    if (html.inlineScripts > 5) add('content', 'inline', 'info', String(html.inlineScripts), 0);
    if (html.hasViewport === false) add('content', 'viewport', 'info', '', 0);
  }

  /* 6. bonnes pratiques */
  add('practices', 'securityTxt', r.securityTxt && r.securityTxt.found ? 'ok' : 'info', r.securityTxt && r.securityTxt.found ? (r.securityTxt.text || '').split('\n').find(l => /^contact:/i.test(l)) || 'oui' : '', 1);
  add('practices', 'caa', r.caa && r.caa.length ? 'ok' : 'info', (r.caa || []).join(', '), 1);
  add('practices', 'robots', r.robots && r.robots.found ? 'ok' : 'info', '', 0);

  /* score : part des points pondérés obtenus ; bad = 0, warn = moitié, info/ok = plein */
  let got = 0, max = 0;
  for (const c of checks) { if (!c.weight) continue; max += c.weight; got += c.level === 'ok' || c.level === 'info' ? c.weight : c.level === 'warn' ? c.weight / 2 : 0; }
  let score = max ? Math.round(100 * got / max) : 0;
  if (!httpsOk) score = Math.min(score, 25);
  const level = checks.some(c => c.level === 'bad') ? 'bad' : score < 70 ? 'warn' : 'ok';
  const order = { bad: 0, warn: 1, info: 2, ok: 3 };
  const priorities = checks.filter(c => c.level === 'bad' || c.level === 'warn').sort((a, b) => order[a.level] - order[b.level] || b.weight - a.weight).slice(0, 3);
  const groups = {};
  for (const g of GROUPS) {
    const list = checks.filter(c => c.group === g);
    const worst = list.reduce((w, c) => (order[c.level] < order[w] ? c.level : w), 'ok');
    groups[g] = { checks: list, level: worst, skipped: !!partial && PAGE_GROUPS.includes(g) };
  }
  const unreachable = !httpsOk && !(http && http.ok);
  return { score, level, checks, groups, priorities, unreachable, unreachableWhy: unreachable ? (https.error === 'timeout' ? 'timeout' : 'refused') : null, partial, status, platform, cms, cspSource };
}

/** Texte brut d'un bilan (pour « Copier le bilan ») ; `label(key)` traduit. */
export function reportText(url, result, label) {
  const lines = [label('st.reportTitle') + ' ' + url, result.partial ? label('st.partial.' + result.partial) : label('st.score') + ' ' + result.score + '/100 (' + label('st.level.' + result.level) + ')', ''];
  for (const g of GROUPS) {
    if (result.groups[g].skipped) continue;
    lines.push('## ' + label('st.g.' + g));
    for (const c of result.groups[g].checks) lines.push('- [' + c.level + '] ' + label('st.c.' + c.id) + (c.value ? ' : ' + c.value : ''));
    lines.push('');
  }
  return lines.join('\n');
}
