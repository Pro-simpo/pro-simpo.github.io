/*
 * Analyse d'une adresse web : où mène-t-elle vraiment, et présente-t-elle des
 * signes d'arnaque ?
 *
 * L'analyse porte uniquement sur le texte de l'adresse. Rien n'est ouvert et
 * rien n'est envoyé sur le réseau. Elle ne remplace pas un antivirus : une
 * adresse sans signal d'alerte peut quand même mener à un site malveillant.
 *
 * Chaque constat a un code (traduit par l'interface), un niveau
 * ('bad' = dangereux, 'warn' = prudence, 'info') et parfois une valeur.
 */

/* Suffixes à plusieurs niveaux les plus courants : sert à isoler le nom du site (example.co.uk). */
const MULTI_SUFFIXES = new Set(`co.uk org.uk ac.uk gov.uk me.uk ltd.uk com.au net.au org.au edu.au gov.au co.nz org.nz
co.jp ne.jp or.jp ac.jp go.jp com.br net.br org.br gov.br com.mx org.mx gob.mx com.ar com.co com.pe com.ve com.ec
co.ma ac.ma gov.ma org.ma net.ma press.ma com.tn org.tn gov.tn com.dz gov.dz org.dz com.eg gov.eg com.sa gov.sa com.qa
com.tr gov.tr org.tr edu.tr co.za org.za gov.za ac.za com.ng gov.ng org.ng com.gh gov.gh co.ke or.ke go.ke ac.ke
gov.bf com.bf co.ci gouv.ci gouv.sn com.sn gouv.fr asso.fr com.fr tm.fr gov.ml gouv.bj gouv.tg gouv.ne gov.cm
co.in net.in org.in gov.in ac.in co.id or.id go.id ac.id com.cn net.cn org.cn gov.cn edu.cn com.hk org.hk com.tw
com.sg edu.sg gov.sg com.my gov.my com.ph gov.ph co.th go.th ac.th co.kr or.kr go.kr com.vn gov.vn com.pk gov.pk
com.ua gov.ua co.il org.il gov.il ac.il com.es org.es gob.es com.pt gov.pt com.pl org.pl gov.pl co.at or.at gv.at
com.gr gov.gr co.hu com.ro com.ru org.ru github.io gitlab.io pages.dev vercel.app netlify.app web.app firebaseapp.com
herokuapp.com azurewebsites.net cloudfront.net blogspot.com wordpress.com wixsite.com weebly.com appspot.com
workers.dev r2.dev onrender.com glitch.me repl.co`.split(/\s+/));

/* Sites d'hébergement gratuit : le nom du site ne dit rien sur son auteur. */
const FREE_HOSTING = new Set(`github.io gitlab.io pages.dev vercel.app netlify.app web.app firebaseapp.com herokuapp.com
azurewebsites.net blogspot.com wordpress.com wixsite.com weebly.com appspot.com workers.dev r2.dev onrender.com
glitch.me repl.co 000webhostapp.com sites.google.com forms.gle docs.google.com`.split(/\s+/));

const SHORTENERS = new Set(`bit.ly tinyurl.com t.co goo.gl ow.ly is.gd buff.ly rebrand.ly cutt.ly shorturl.at tiny.cc
lnkd.in qr.io t.ly rb.gy v.gd s.id bl.ink short.io urlz.fr lc.cx urls.fr petitlien.fr tiny.one shorte.st adf.ly
bit.do x.co soo.gd clck.ru qrco.de qr.link l.ead.me me-qr.com qrfy.io scnv.io kutt.it dub.sh surl.li`.split(/\s+/));

const RISKY_TLDS = new Set(`zip mov tk ml ga cf gq top xyz click country stream download loan work men gdn racing win
review party science kim cricket link rest bar cam quest sbs cfd cyou icu buzz monster hair beauty skin makeup`.split(/\s+/));

/* Marque -> noms de domaine qui lui appartiennent vraiment. */
const BRANDS = {
  paypal: ['paypal.com', 'paypal.me', 'paypal.fr'],
  google: ['google.com', 'google.fr', 'google.co.ma', 'goo.gl', 'youtube.com', 'gmail.com', 'googlemail.com', 'googleusercontent.com', 'googleapis.com', 'googlegroups.com', 'withgoogle.com', 'google.co.uk', 'google.de', 'google.es', 'google.it', 'google.be', 'google.ch', 'google.ca'],
  apple: ['apple.com', 'icloud.com'], icloud: ['icloud.com', 'apple.com'], microsoft: ['microsoft.com', 'live.com', 'office.com', 'microsoftonline.com', 'microsoft365.com', 'sharepoint.com', 'windows.com', 'azure.com', 'msn.com', 'outlook.com', 'hotmail.com'],
  outlook: ['outlook.com', 'live.com', 'office.com'], office365: ['office.com', 'microsoft.com'], amazon: ['amazon.com', 'amazon.fr', 'amazon.co.uk', 'amazon.de', 'amazon.es', 'amazon.it', 'amazon.ca', 'amazon.in', 'amazon.ae', 'amazon.sa', 'amazon.eg', 'amazon.com.br', 'amazon.co.jp', 'amazonaws.com', 'amazonses.com', 'primevideo.com'],
  facebook: ['facebook.com', 'fb.com', 'fb.me', 'facebookmail.com', 'messenger.com', 'meta.com'], instagram: ['instagram.com'], whatsapp: ['whatsapp.com', 'wa.me'],
  netflix: ['netflix.com', 'netflix.net'], linkedin: ['linkedin.com', 'lnkd.in'], twitter: ['twitter.com', 'x.com', 't.co'], telegram: ['telegram.org', 't.me'],
  tiktok: ['tiktok.com'], snapchat: ['snapchat.com'], dhl: ['dhl.com', 'dhl.fr', 'dhl.de'], fedex: ['fedex.com'], ups: ['ups.com'],
  laposte: ['laposte.fr', 'laposte.net'], colissimo: ['laposte.fr', 'colissimo.fr'], chronopost: ['chronopost.fr'],
  ameli: ['ameli.fr', 'assurance-maladie.fr'], impots: ['impots.gouv.fr', 'finances.gouv.fr'], caf: ['caf.fr'], franceconnect: ['franceconnect.gouv.fr'], antai: ['antai.gouv.fr'],
  orange: ['orange.fr', 'orange.com', 'orange.ma', 'orange.bf', 'orange.ci', 'orange.sn', 'orange.ml'], sfr: ['sfr.fr'], bouygues: ['bouyguestelecom.fr'],
  inwi: ['inwi.ma'], maroctelecom: ['iam.ma'], cih: ['cihbank.ma', 'cih.co.ma'], attijari: ['attijariwafabank.com', 'attijarinet.ma'],
  bmce: ['bankofafrica.ma'], wafacash: ['wafacash.com'], cmi: ['cmi.co.ma'],
  bnp: ['bnpparibas.com', 'bnpparibas.fr', 'mabanque.bnpparibas'], societegenerale: ['societegenerale.fr', 'societegenerale.com', 'sg.fr'],
  creditagricole: ['credit-agricole.fr', 'credit-agricole.com'], boursorama: ['boursorama.com', 'boursobank.com'], revolut: ['revolut.com'],
  binance: ['binance.com'], coinbase: ['coinbase.com'], metamask: ['metamask.io'], steam: ['steampowered.com', 'steamcommunity.com'],
  ecobank: ['ecobank.com'], coris: ['coris.bank', 'corisbank.com'], wave: ['wave.com'], moov: ['moov-africa.bf', 'moov-africa.ci', 'moov-africa.ml'],
  /* noms composés, tels qu'ils apparaissent dans les fausses adresses (cihbank-secure.com, orangemoney-bonus.net) */
  cihbank: ['cihbank.ma', 'cih.co.ma'], attijariwafabank: ['attijariwafabank.com', 'attijarinet.ma'], attijariwafa: ['attijariwafabank.com', 'attijarinet.ma'],
  bankofafrica: ['bankofafrica.ma'], bmcebank: ['bankofafrica.ma'], albaridbank: ['albaridbank.ma', 'poste.ma'], baridbank: ['albaridbank.ma', 'poste.ma'], baridcash: ['albaridbank.ma', 'poste.ma'],
  creditdumaroc: ['creditdumaroc.ma'], banquepopulaire: ['gbp.ma', 'banquepopulaire.fr'], chaabi: ['gbp.ma'], cashplus: ['cashplus.ma'],
  orangemoney: ['orange.fr', 'orange.com', 'orange.ma', 'orange.bf', 'orange.ci', 'orange.sn', 'orange.ml'], moovmoney: ['moov-africa.bf', 'moov-africa.ci', 'moov-africa.ml'],
  jumia: ['jumia.com', 'jumia.ma', 'jumia.ci', 'jumia.sn', 'jumia.com.ng'], avito: ['avito.ma'], glovo: ['glovoapp.com'], sonabel: ['sonabel.bf'],
  creditmutuel: ['creditmutuel.fr'], caissedepargne: ['caisse-epargne.fr'], labanquepostale: ['labanquepostale.fr'], leboncoin: ['leboncoin.fr'], vinted: ['vinted.fr', 'vinted.com'],
  doctolib: ['doctolib.fr'], spotify: ['spotify.com'], disneyplus: ['disneyplus.com'], aliexpress: ['aliexpress.com'], airbnb: ['airbnb.com', 'airbnb.fr'], booking: ['booking.com'],
  westernunion: ['westernunion.com'], moneygram: ['moneygram.com'], mastercard: ['mastercard.com'], coinbase: ['coinbase.com'],
  /* administrations et services du quotidien, souvent imités dans les SMS et les e-mails */
  urssaf: ['urssaf.fr'], francetravail: ['francetravail.fr'], poleemploi: ['francetravail.fr', 'pole-emploi.fr'], servicepublic: ['service-public.fr'],
  moncompteformation: ['moncompteformation.gouv.fr'], sncf: ['sncf.com', 'sncf-connect.com'], engie: ['engie.fr', 'engie.com'],
  cnss: ['cnss.ma'], damancom: ['damancom.ma', 'cnss.ma'], oncf: ['oncf.ma', 'oncf-voyages.ma'], lydec: ['lydec.ma'], onatel: ['onatel.bf']
};

const DISTINCTIVE_BRANDS = new Set(`paypal google icloud microsoft outlook office365 amazon facebook instagram whatsapp netflix linkedin
twitter telegram tiktok snapchat fedex laposte colissimo chronopost ameli franceconnect bouygues maroctelecom
attijari wafacash societegenerale creditagricole boursorama revolut binance coinbase metamask ecobank
cihbank attijariwafabank attijariwafa bankofafrica bmcebank albaridbank baridbank baridcash creditdumaroc banquepopulaire cashplus
orangemoney moovmoney jumia glovo sonabel creditmutuel caissedepargne labanquepostale leboncoin vinted doctolib spotify disneyplus
aliexpress airbnb westernunion moneygram mastercard urssaf francetravail poleemploi servicepublic moncompteformation damancom lydec onatel`.split(/\s+/));

/* Tous les domaines officiels connus, du plus long au plus court (le plus précis d'abord). */
const OFFICIAL_DOMAINS = [...new Set(Object.values(BRANDS).flat())].sort((a, b) => b.length - a.length);
const stripAccents = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const DANGEROUS_EXTENSIONS = /\.(exe|msi|scr|bat|cmd|com|pif|vbs|vbe|js|jse|wsf|ps1|jar|apk|dmg|pkg|iso|img|lnk|hta|reg|dll|appx|msix|deb|rpm)$/i;
const ARCHIVE_EXTENSIONS = /\.(zip|rar|7z|tar|gz|cab)$/i;
const BAIT_WORDS = /(login|log-in|signin|sign-in|verify|verification|secure|securite|security|account|compte|update|confirm|confirmation|password|motdepasse|wallet|recover|unlock|suspended|billing|facture|remboursement|refund|livraison|colis|amende|support|helpdesk|authenticate)/i;

/* --- adresses contenues dans un texte collé (message, e-mail) --- */
/* Sans « https:// » ni « www. », un mot avec un point n'est une adresse que s'il finit par une terminaison courante :
   « exemple.ma/page » oui, « rapport.pdf » ou « M.Dupont » non. */
const COMMON_TLDS = `com net org info biz fr ma bf ci sn ml ne tg bj gn cm ga cd mg dz tn eg ng gh ke za uk de es it be ch ca us eu nl pt lu ie at pl se no dk fi
ru cn jp in br mx tr ae sa qa io co me tv cc app dev page site online shop store club live tech pro link xyz top click gov edu int africa`.split(/\s+/);
const LINK_TAIL = `[^\\s<>"'«»]`;
const WITH_SCHEME = `(?:https?:\\/\\/|www\\.)${LINK_TAIL}+`;
function linkPattern() {
  try {
    /* noms accentués acceptés ; ce qui suit un « @ » est une adresse e-mail, pas un lien */
    return new RegExp(`\\b${WITH_SCHEME}|(?<![@\\p{L}\\p{N}._-])[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)*\\.(?:${COMMON_TLDS.join('|')})(?![\\p{L}\\p{N}-])(?:[/:?#]${LINK_TAIL}*)?`, 'giu');
  } catch (e) {
    return new RegExp(`\\b${WITH_SCHEME}|\\b[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.(?:${COMMON_TLDS.join('|')})\\b(?:[/:?#]${LINK_TAIL}*)?`, 'gi');   // navigateur sans « regard en arrière »
  }
}
const LINK_RE = linkPattern();
/** @returns {string[]} adresses trouvées, dans l'ordre, sans doublon */
export function extractUrls(text) {
  const out = [];
  for (const m of String(text || '').matchAll(LINK_RE)) {
    const v = m[0].replace(/[.,;:!?)\]»”"']+$/, '');
    if (v && !/^\d+(\.\d+)+$/.test(v) && !out.includes(v)) out.push(v);
  }
  return out;
}

/* --- décodage Punycode (RFC 3492) : affiche les vrais caractères d'un nom en « xn-- » --- */
export function punycodeDecode(input) {
  const base = 36, tMin = 1, tMax = 26, skew = 38, damp = 700;
  let n = 128, i = 0, bias = 72;
  const output = [];
  const basic = input.lastIndexOf('-');
  for (let j = 0; j < Math.max(basic, 0); j++) output.push(input.charCodeAt(j));
  let index = basic > 0 ? basic + 1 : 0;
  while (index < input.length) {
    const oldi = i;
    for (let w = 1, k = base; ; k += base) {
      if (index >= input.length) throw new Error('punycode invalide');
      const c = input.charCodeAt(index++);
      const digit = c - 48 < 10 ? c - 22 : c - 65 < 26 ? c - 65 : c - 97 < 26 ? c - 97 : base;
      if (digit >= base) throw new Error('punycode invalide');
      i += digit * w;
      const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
      if (digit < t) break;
      w *= base - t;
    }
    const out = output.length + 1;
    let delta = oldi === 0 ? Math.floor((i - oldi) / damp) : (i - oldi) >> 1;
    delta += Math.floor(delta / out);
    let k = 0;
    while (delta > ((base - tMin) * tMax) >> 1) { delta = Math.floor(delta / (base - tMin)); k += base; }
    bias = k + Math.floor(((base - tMin + 1) * delta) / (delta + skew));
    n += Math.floor(i / out);
    i %= out;
    output.splice(i++, 0, n);
  }
  return String.fromCodePoint(...output);
}
export function hostToUnicode(host) {
  return host.split('.').map(label => {
    if (!label.toLowerCase().startsWith('xn--')) return label;
    try { return punycodeDecode(label.slice(4)); } catch (e) { return label; }
  }).join('.');
}

function scriptsOf(text) {
  const scripts = new Set();
  for (const ch of text) {
    if (/\p{Script=Latin}/u.test(ch)) scripts.add('latin');
    else if (/\p{Script=Cyrillic}/u.test(ch)) scripts.add('cyrillic');
    else if (/\p{Script=Greek}/u.test(ch)) scripts.add('greek');
    else if (/\p{Script=Arabic}/u.test(ch)) scripts.add('arabic');
    else if (/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}/u.test(ch)) scripts.add('cjk');
    else if (/\p{L}/u.test(ch)) scripts.add('other');
  }
  return scripts;
}

/** Nom du site (domaine enregistrable) : « mail.example.co.uk » -> « example.co.uk ». */
export function registrableDomain(host) {
  const labels = host.toLowerCase().split('.').filter(Boolean);
  if (labels.length <= 2) return labels.join('.');
  for (const n of [3, 2]) {
    const suffix = labels.slice(-n).join('.');
    if (n === 3 && MULTI_SUFFIXES.has(suffix) && labels.length > 3) return labels.slice(-4).join('.');
    if (n === 2 && MULTI_SUFFIXES.has(suffix)) return labels.slice(-3).join('.');
  }
  return labels.slice(-2).join('.');
}

const isIPv4 = host => /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
const looksNumericHost = host => /^(0x[0-9a-f]+|\d+)$/i.test(host);
function isPrivateIPv4(host) {
  const p = host.split('.').map(Number);
  return p[0] === 10 || p[0] === 127 || (p[0] === 192 && p[1] === 168) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 169 && p[1] === 254);
}

/* Distance d'édition bornée : repère les noms à une lettre près d'une marque (paypa1, rnicrosoft). */
function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}
const deLeet = s => s.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't').replace(/rn/g, 'm').replace(/vv/g, 'w');

/**
 * @param {string} input adresse à analyser
 * @returns {{valid:boolean, kind:string, href?:string, scheme?:string, host?:string, hostUnicode?:string,
 *            site?:string, path?:string, level:'ok'|'warn'|'bad', findings:{code:string, level:string, value?:string}[]}}
 */
export function analyzeUrl(input) {
  const raw = String(input || '').trim();
  const findings = [];
  const add = (level, code, value) => findings.push({ level, code, value });
  const result = { valid: false, kind: 'url', raw, level: 'ok', findings };
  if (!raw) return result;
  if (/[​-‏‪-‮⁦-⁩﻿]/.test(raw)) add('bad', 'hiddenChars');
  if (/\s/.test(raw)) add('warn', 'spaces');

  const schemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(raw);
  let scheme = schemeMatch ? schemeMatch[1].toLowerCase() : null;
  if (scheme && !['http', 'https', 'ftp'].includes(scheme)) {
    /* « exemple.com:8080/chemin » n'a pas de schéma : ce qui suit les deux-points est un port */
    if (/^[a-z0-9.-]+\.[a-z]{2,}:\d{1,5}(\/|$)/i.test(raw)) scheme = null;
  }
  if (scheme && !['http', 'https', 'ftp'].includes(scheme)) {
    result.scheme = scheme;
    result.kind = 'scheme';
    result.valid = true;
    if (['javascript', 'data', 'vbscript', 'file', 'blob'].includes(scheme)) add('bad', 'dangerousScheme', scheme);
    else add('info', 'appScheme', scheme);
    result.level = findings.some(f => f.level === 'bad') ? 'bad' : 'warn';
    return result;
  }
  let url;
  try { url = new URL(scheme ? raw : 'https://' + raw); } catch (e) { return result; }
  if (!scheme) { add('info', 'noScheme'); scheme = 'https'; }
  const host = url.hostname.replace(/\.$/, '').toLowerCase();
  if (!host || (!host.includes('.') && !host.includes(':') && host !== 'localhost')) return result;

  result.valid = true;
  result.scheme = scheme;
  result.href = url.href;
  result.host = host;
  result.hostUnicode = hostToUnicode(host);
  result.path = url.pathname + url.search;
  const ip = isIPv4(host) || host.startsWith('[') || looksNumericHost(host);
  const site = ip ? host : registrableDomain(host);
  result.site = hostToUnicode(site);
  result.isIp = ip;
  const labels = host.split('.');
  const tld = labels[labels.length - 1];

  if (scheme === 'http') add('warn', 'notEncrypted');
  if (scheme === 'ftp') add('warn', 'ftp');
  if (url.username || url.password || /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*@/i.test(raw)) add('bad', 'userInfo', url.username);
  if (ip) add(isIPv4(host) && isPrivateIPv4(host) ? 'warn' : 'bad', isIPv4(host) && isPrivateIPv4(host) ? 'privateIp' : 'ipAddress', host);
  if (url.port && !['80', '443'].includes(url.port)) add('warn', 'port', url.port);

  if (!ip) {
    if (host !== result.hostUnicode || /[^\x00-\x7F]/.test(raw.split(/[/?#]/)[2] || '')) {
      const scripts = scriptsOf(result.hostUnicode.replace(/\.[^.]+$/, ''));
      /* Le vrai danger est le mélange de lettres latines avec des lettres cyrilliques ou grecques qui leur
         ressemblent (« pаypal » avec un а cyrillique). Un nom latin accentué (société.fr, müller.de) est normal. */
      const mixed = scripts.has('latin') && (scripts.has('cyrillic') || scripts.has('greek'));
      const lookalike = !mixed && (scripts.has('cyrillic') || scripts.has('greek')) && /^[\p{Script=Cyrillic}\p{Script=Greek}\d.-]+$/u.test(result.hostUnicode.replace(/\.[^.]+$/, ''));
      const latinOnly = scripts.size === 1 && scripts.has('latin');
      if (mixed) add('bad', 'mixedScripts', result.hostUnicode);
      else if (lookalike) add('warn', 'lookalikeScript', result.hostUnicode);
      else if (latinOnly) add('info', 'accentedName', result.hostUnicode);
      else add('warn', 'internationalName', result.hostUnicode);
    }
    if (SHORTENERS.has(site) || SHORTENERS.has(host)) add('warn', 'shortener', site);
    if (FREE_HOSTING.has(site.split('.').slice(1).join('.')) || FREE_HOSTING.has(host)) add('info', 'freeHosting', site.split('.').slice(1).join('.'));
    if (RISKY_TLDS.has(tld)) add('warn', 'riskyTld', '.' + tld);
    const sub = labels.length - site.split('.').length;
    if (sub >= 3) add('warn', 'manySubdomains', String(sub));
    /* Tout ce qui suit se juge sur le nom tel qu'il se lit, pas sur sa forme technique « xn--… ». */
    const readableHost = stripAccents(result.hostUnicode.toLowerCase());
    const readableSite = stripAccents(result.site.toLowerCase());
    if ((readableSite.match(/-/g) || []).length >= 3) add('warn', 'manyHyphens');
    if (result.hostUnicode.length > 60) add('warn', 'longHost');

    /* n° 3 : un domaine officiel placé au début du nom, suivi d'un tiret ou d'un point (wa.me-invite.cc). */
    for (const d of OFFICIAL_DOMAINS) {
      if (site === d || host === d || host.endsWith('.' + d)) continue;
      const at = host.indexOf(d);
      if (at < 0) continue;
      const before = at === 0 || host[at - 1] === '.' || host[at - 1] === '-';
      const after = host[at + d.length];
      if (before && (after === '-' || after === '.')) { add('bad', 'officialPrefix', d); break; }
    }

    /* Imitation de marque : le nom d'une marque apparaît, mais pas dans le vrai nom du site.
       Les marques au nom distinctif sont cherchées partout dans le nom ; celles qui sont aussi des mots
       courants (orange, apple, wave) seulement comme mot entier, et avec un niveau d'alerte plus bas. */
    const flatHost = readableHost.replace(/[^a-z0-9.]/g, '');
    const tokens = readableHost.split(/[.-]/);
    const cleanedName = readableSite.split('.')[0].replace(/-/g, '');
    for (const [brand, domains] of Object.entries(BRANDS)) {
      const official = domains.some(d => site === d || host === d || host.endsWith('.' + d));
      if (official) continue;
      const distinctive = DISTINCTIVE_BRANDS.has(brand);
      if (findings.some(f => f.code === 'officialPrefix')) break;
      if (distinctive && flatHost.includes(brand)) { add('bad', 'brandInHost', brand); break; }
      if (!distinctive && tokens.includes(brand)) { add('warn', 'brandWord', brand); break; }
      if (distinctive && cleanedName !== brand && deLeet(cleanedName).includes(brand)) { add('bad', 'brandTypo', brand); break; }
      if (distinctive && brand.length >= 6 && editDistance(cleanedName, brand) === 1) { add('warn', 'brandNear', brand); break; }
      if (distinctive && new RegExp('(^|[^a-z])' + brand + '([^a-z]|$)', 'i').test(url.pathname)) { add('warn', 'brandInPath', brand); break; }
    }
    if (BAIT_WORDS.test(readableHost) && (readableHost.includes('-') || labels.length > 3) && !findings.some(f => f.code.startsWith('brand') || f.code === 'officialPrefix')) add('warn', 'baitWords');
  }

  const file = decodeURIComponentSafe(url.pathname.split('/').pop() || '');
  if (DANGEROUS_EXTENSIONS.test(file)) add('bad', 'programDownload', file);
  else if (ARCHIVE_EXTENSIONS.test(file)) add('warn', 'archiveDownload', file);
  if (/\.(pdf|docx?|xlsx?|jpe?g|png|txt)\.[a-z0-9]{2,4}$/i.test(file) && DANGEROUS_EXTENSIONS.test(file)) add('bad', 'doubleExtension', file);
  /* Adresse complète glissée dans un paramètre (google.com/url?q=https://…, …?next=//autre.site) : le lien affiche un site
     connu et peut mener ailleurs. Signalé quel que soit le nom du paramètre, dès que la cible est un autre site. */
  for (const [key, value] of url.searchParams) {
    if (!/^(https?:)?\/\/[^/\s]/i.test(value)) continue;
    let inner;
    try { inner = new URL(value, url.href); } catch (e) { continue; }
    if (registrableDomain(inner.hostname) === site) continue;   // renvoi vers le même site (page de connexion, par exemple)
    add('warn', 'redirect', inner.hostname);
    result.embeddedUrl = inner.href;
    break;
  }
  if (raw.length > 200) add('info', 'veryLong', String(raw.length));
  if ((raw.match(/%[0-9a-f]{2}/gi) || []).length > 12) add('warn', 'heavilyEncoded');

  result.level = findings.some(f => f.level === 'bad') ? 'bad' : findings.some(f => f.level === 'warn') ? 'warn' : 'ok';
  return result;
}
function decodeURIComponentSafe(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

/* ------------------------------------------------------------ contenus de QR codes */

const unescapeWifi = s => s.replace(/\\([\\;,:"])/g, '$1');
function parseWifi(text) {
  const out = { ssid: '', password: '', security: '', hidden: false };
  const body = text.slice(5);
  const fields = body.match(/(?:[^;\\]|\\.)*;/g) || [];
  for (const f of fields) {
    const m = /^([A-Za-z]):((?:[^\\]|\\.)*);$/s.exec(f);
    if (!m) continue;
    const v = unescapeWifi(m[2]);
    if (m[1] === 'S') out.ssid = v; else if (m[1] === 'P') out.password = v;
    else if (m[1] === 'T') out.security = v.toUpperCase(); else if (m[1] === 'H') out.hidden = /^true$/i.test(v);
  }
  return out;
}
function parseVcard(text) {
  const get = re => { const m = re.exec(text); return m ? m[1].trim() : ''; };
  const n = get(/^N[^:\n]*:(.*)$/mi).split(';');
  return {
    name: get(/^FN[^:\n]*:(.*)$/mi) || [n[1], n[0]].filter(Boolean).join(' '),
    phone: get(/^TEL[^:\n]*:(.*)$/mi), email: get(/^EMAIL[^:\n]*:(.*)$/mi),
    org: get(/^ORG[^:\n]*:(.*)$/mi).replace(/;+$/, ''), url: get(/^URL[^:\n]*:(.*)$/mi)
  };
}

/**
 * Reconnaît ce que contient un QR code.
 * @returns {{type:string, [key:string]:any}}
 */
export function classifyPayload(text) {
  const t = String(text || '').trim();
  if (/^WIFI:/i.test(t)) return { type: 'wifi', ...parseWifi(t) };
  if (/^BEGIN:VCARD/i.test(t)) return { type: 'contact', ...parseVcard(t) };
  if (/^MECARD:/i.test(t)) {
    const get = k => { const m = new RegExp('(?:^|;|:)' + k + ':([^;]*)', 'i').exec(t); return m ? m[1] : ''; };
    return { type: 'contact', name: get('N').split(',').reverse().join(' ').trim(), phone: get('TEL'), email: get('EMAIL'), org: get('ORG'), url: get('URL') };
  }
  if (/^mailto:/i.test(t)) {
    const m = /^mailto:([^?]*)(?:\?(.*))?$/i.exec(t);
    const p = new URLSearchParams(m[2] || '');
    return { type: 'email', to: decodeURIComponentSafe(m[1]), subject: p.get('subject') || '', body: p.get('body') || '' };
  }
  if (/^(smsto|sms|mmsto):/i.test(t)) {
    const m = /^(?:smsto|sms|mmsto):([^:?]*)(?::|\?body=)?(.*)$/is.exec(t);
    return { type: 'sms', number: m[1], message: decodeURIComponentSafe(m[2] || '') };
  }
  if (/^tel:/i.test(t)) return { type: 'phone', number: t.slice(4) };
  if (/^geo:/i.test(t)) { const m = /^geo:(-?[\d.]+),(-?[\d.]+)/i.exec(t); if (m) return { type: 'geo', latitude: Number(m[1]), longitude: Number(m[2]) }; }
  if (/^BEGIN:VEVENT/im.test(t) || /^BEGIN:VCALENDAR/i.test(t)) return { type: 'event', summary: (/^SUMMARY[^:\n]*:(.*)$/mi.exec(t) || [])[1] || '' };
  if (/^(bitcoin|ethereum|litecoin|monero):/i.test(t)) return { type: 'crypto', address: t.replace(/^[a-z]+:/i, '').split('?')[0], currency: t.split(':')[0].toLowerCase() };
  if (/^otpauth:/i.test(t)) return { type: 'otp' };
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/\s/.test(t)) return { type: 'url', analysis: analyzeUrl(t) };
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t)) return { type: 'url', analysis: analyzeUrl(t) };
  return { type: 'text' };
}

/* ------------------------------------------------------------ fabrication de contenus */

const escapeWifi = s => String(s).replace(/([\\;,:"])/g, '\\$1');
export function buildWifi({ ssid, password, security, hidden }) {
  const type = security === 'none' ? 'nopass' : security;
  return `WIFI:T:${type};S:${escapeWifi(ssid)};${type === 'nopass' ? '' : 'P:' + escapeWifi(password) + ';'}${hidden ? 'H:true;' : ''};`;
}
const escapeVcard = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
export function buildVcard({ firstName, lastName, phone, email, org, url }) {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${escapeVcard(lastName || '')};${escapeVcard(firstName || '')};;;`, `FN:${escapeVcard([firstName, lastName].filter(Boolean).join(' '))}`];
  if (org) lines.push('ORG:' + escapeVcard(org));
  if (phone) lines.push('TEL;TYPE=CELL:' + phone.replace(/[^\d+]/g, ''));
  if (email) lines.push('EMAIL:' + email.trim());
  if (url) lines.push('URL:' + url.trim());
  lines.push('END:VCARD');
  return lines.join('\n');
}
export function buildMailto({ to, subject, body }) {
  const p = [];
  if (subject) p.push('subject=' + encodeURIComponent(subject));
  if (body) p.push('body=' + encodeURIComponent(body));
  return 'mailto:' + String(to || '').trim() + (p.length ? '?' + p.join('&') : '');
}
/** Position sur une carte : « geo:latitude,longitude » (cinq décimales, environ un mètre). Chaîne vide si les nombres sont hors limites. */
export function buildGeo({ latitude, longitude }) {
  const lat = Number(String(latitude).replace(',', '.')), lon = Number(String(longitude).replace(',', '.'));
  if (String(latitude).trim() === '' || String(longitude).trim() === '' || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return '';
  return 'geo:' + (Math.round(lat * 1e5) / 1e5) + ',' + (Math.round(lon * 1e5) / 1e5);
}
export function buildSms({ number, message }) {
  const n = String(number || '').replace(/[^\d+]/g, '');
  return message ? `SMSTO:${n}:${message}` : `tel:${n}`;
}
