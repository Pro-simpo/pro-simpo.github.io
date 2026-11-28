/* Lecture des en-têtes d'un e-mail : qui écrit vraiment, par où le message est passé, ce que disent SPF, DKIM et
   DMARC, et les signes d'hameçonnage. Tout se fait sur le texte collé ; rien n'est envoyé. Testable avec Node (pas de DOM).
   Chaque constat a un code stable (traduit par l'interface), un niveau ('bad' | 'warn' | 'info' | 'ok') et parfois une valeur. */
import { registrableDomain, analyzeUrl, extractUrls } from './url-check.js';

/* Services de courrier gratuits : une banque ou une administration n'écrit pas depuis là. */
const FREE_MAILERS = /^(gmail\.com|googlemail\.com|yahoo\.[a-z.]+|ymail\.com|hotmail\.[a-z.]+|outlook\.[a-z.]+|live\.[a-z.]+|msn\.com|aol\.com|icloud\.com|me\.com|protonmail\.com|proton\.me|gmx\.[a-z.]+|mail\.ru|yandex\.[a-z.]+|laposte\.net|free\.fr|mail\.com|zoho\.com)$/i;
/* Mots d'un nom affiché qui prétendent à une institution. */
const BRAND_WORDS = /\b(banque|bank|cr[ée]dit|caisse|imp[oô]ts|tr[ée]sor|douane|caf|ameli|cnss|cnops|amo|urssaf|s[ée]curit[ée] sociale|minist[eè]re|gouv|pr[ée]fecture|mairie|universit[ée]|service client|support|assistance|s[ée]curit[ée]|security|admin(istration)?|paypal|amazon|netflix|microsoft|apple|google|dhl|fedex|ups|chronopost|colissimo|laposte|la poste|orange|inwi|maroc telecom|cih|attijari|bmce|bank of africa|wafacash|cmi|moov|wave|orange money|ecobank|coris|western union|moneygram|binance|coinbase|facebook|instagram|whatsapp|linkedin)\b/i;
/* Listes de diffusion et services d'assistance : ils répondent normalement depuis une autre adresse que l'expéditeur. */
const RELAY_SERVICES = /(^|\.)(googlegroups\.com|groups\.io|zendesk\.com|freshdesk\.com|freshservice\.com|helpscout\.net|intercom-mail\.com|intercom\.io|hubspot\.com|hubspotemail\.net|salesforce\.com|zohodesk\.[a-z]+|frontapp\.com|crisp\.email|framalistes\.org)$/i;
const RELAY_HEADERS = /^(List-Id|List-Post|Mailing-List|X-Google-Group-Id|X-Zendesk-[A-Za-z-]+|X-Freshdesk-[A-Za-z-]+|X-HubSpot-[A-Za-z-]+|X-SFDC-[A-Za-z-]+)$/i;
/* Avant-propos de la page « Afficher l'original » de Gmail, collé avec les en-têtes. */
const GMAIL_PREAMBLE = /^(Original Message|Message original|Message d.origine|Message ID\b|ID du message|Created at|Cr[ée]{2} [àa]|Cr[ée]{2} le|Date de cr[ée]ation)/i;
const URGENCY = /\b(urgent|urgence|imm[ée]diat(ement)?|suspendu|suspension|bloqu[ée]|expire|expiration|dernier rappel|derni[eè]re chance|action requise|v[ée]rifiez|confirmez|r[ée]activ|mise [àa] jour requise|sous 24 ?h|dans les 24 ?heures|final notice|last warning|verify (your|now)|confirm (your|now)|suspended|locked|immediately|within 24 hours|action required|account (will be|has been)|unusual activity|activit[ée] inhabituelle)\b/i;
const PRIVATE_IP = /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fe80:|fc|fd)/i;
const HEADER_START = /^(Delivered-To|Return-Path|Received|X-Received|ARC-[A-Za-z-]+|Authentication-Results|DKIM-Signature|X-Google-[A-Za-z-]+|X-Originating-IP|X-MS-[A-Za-z-]+|X-Mailer|MIME-Version):/i;
const FIELD_LINE = /^[A-Za-z0-9][A-Za-z0-9-]*:/;

/* --- texte MIME encodé dans les noms : =?UTF-8?B?...?= et =?UTF-8?Q?...?= --- */
function decodeMimeWords(s) {
  if (!s || !/=\?/.test(s)) return s;
  return s.replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=(\s+(?==\?))?/g, (m, charset, enc, text) => {
    try {
      let bytes;
      if (enc.toUpperCase() === 'B') bytes = Uint8Array.from(atob(text.replace(/\s/g, '')), c => c.charCodeAt(0));
      else { const q = text.replace(/_/g, ' ').replace(/=([0-9A-Fa-f]{2})/g, (x, h) => String.fromCharCode(parseInt(h, 16))); bytes = Uint8Array.from(q, c => c.charCodeAt(0)); }
      const cs = /^(utf-?8|us-ascii|iso-8859-1|latin1|windows-1252)$/i.test(charset) ? charset.replace(/^latin1$/i, 'iso-8859-1') : 'utf-8';
      return new TextDecoder(cs).decode(bytes);
    } catch (e) { return m; }
  });
}

/* --- adresse « Nom <boite@domaine> » --- */
export function parseAddress(raw) {
  const s = decodeMimeWords(String(raw || '')).replace(/\s+/g, ' ').trim();
  if (!s) return null;
  let name = '', address = '';
  const comments = [];
  /* les parenthèses hors guillemets sont des commentaires (RFC 5322) : on les met de côté */
  const bare = s.replace(/"(?:[^"\\]|\\.)*"|\(([^()]*)\)/g, (all, c) => { if (c === undefined) return all; comments.push(c.trim()); return ' '; }).replace(/\s+/g, ' ').trim();
  const m = /^(.*?)\s*<([^<>]+)>\s*$/.exec(bare);
  if (m) { name = m[1].trim(); address = m[2].trim(); }
  else { const a = /[^\s"'<>,;()]+@[^\s"'<>,;()]+/.exec(bare); address = a ? a[0] : ''; name = address ? bare.replace(a[0], '').trim() : bare; }
  if (!name && comments.length) name = comments.filter(Boolean).join(' ');
  name = name.replace(/^"(.*)"$/, '$1').replace(/\\"/g, '"').trim();
  address = address.replace(/^mailto:/i, '').toLowerCase();
  const domain = address.includes('@') ? address.split('@').pop() : '';
  return { name, address, domain, site: domain ? registrableDomain(domain) : '' };
}

/* --- isole le bloc d'en-têtes : saute l'avant-propos de Gmail « Afficher l'original », s'arrête à la première ligne vide --- */
function headerBlock(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  /* On part de la première ligne d'en-tête, quelle qu'elle soit : Outlook et Apple Mail commencent souvent par
     From, Subject ou Date. Seul l'avant-propos de Gmail, quand on le reconnaît, est sauté. */
  const firstKnown = lines.findIndex(l => HEADER_START.test(l));
  let start = lines.findIndex(l => FIELD_LINE.test(l));
  if (firstKnown > 0 && lines.slice(0, firstKnown).some(l => GMAIL_PREAMBLE.test(l.trim()))) start = firstKnown;
  if (start < 0) return [];
  const out = [];
  for (let i = start; i < lines.length; i++) {
    const l = lines[i];
    if (l.trim() === '') { if (out.length) break; else continue; }
    if (/^[ \t]/.test(l)) { if (out.length) out[out.length - 1] += ' ' + l.trim(); continue; }   // ligne repliée (RFC 5322)
    if (!FIELD_LINE.test(l)) { if (out.length) out[out.length - 1] += ' ' + l.trim(); continue; }  // collage abîmé : on recolle
    out.push(l);
  }
  return out.map(l => { const i = l.indexOf(':'); return { name: l.slice(0, i).trim(), value: l.slice(i + 1).trim() }; });
}
const get = (fields, name) => { const f = fields.find(x => x.name.toLowerCase() === name.toLowerCase()); return f ? f.value : ''; };
const all = (fields, name) => fields.filter(x => x.name.toLowerCase() === name.toLowerCase()).map(x => x.value);

function parseDate(s) {
  if (!s) return null;
  const clean = s.replace(/\([^)]*\)/g, '').trim();
  const d = new Date(clean);
  return isNaN(d) ? null : d;
}
/* --- un en-tête Received : from X (helo [ip]) by Y with Z id … ; date --- */
function parseReceived(v) {
  const semi = v.lastIndexOf(';');
  const date = semi >= 0 ? parseDate(v.slice(semi + 1)) : null;
  const body = (semi >= 0 ? v.slice(0, semi) : v).replace(/\s+/g, ' ');
  const take = re => { const m = re.exec(body); return m ? m[1].trim() : ''; };
  const from = take(/\bfrom\s+([^\s(]+)/i);
  const fromExtra = take(/\bfrom\s+[^\s(]+\s*\(([^)]*)\)/i);
  const by = take(/\bby\s+([^\s(;]+)/i);
  const withP = take(/\bwith\s+([A-Za-z0-9-]+)/i);
  const fromPart = body.split(/\bby\b/i)[0] || '';
  /* [203.0.113.9], [IPv6:2001:db8::1], ou, chez Outlook, (2603:10a6:...) entre parenthèses */
  const ipm = /\[(?:IPv6:)?([0-9a-f:.]+)\]/i.exec(fromPart) || /\(([0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,7})\)/i.exec(fromPart) || /\b(\d{1,3}(?:\.\d{1,3}){3})\b/.exec(fromExtra);
  return { from, fromExtra, by, with: withP, ip: ipm ? ipm[1] : '', date, raw: v };
}
/* --- Authentication-Results : spf=pass smtp.mailfrom=x ; dkim=pass header.d=y header.s=sel ; dmarc=pass (p=REJECT) header.from=z --- */
function parseAuthResults(values, fields) {
  const auth = { spf: null, dkim: null, dmarc: null, present: values.length > 0 };
  for (const v of values) {
    const spf = /\bspf=(\w+)(?:[^;]*?smtp\.mailfrom=([^\s;]+))?/i.exec(v);
    if (spf && !auth.spf) auth.spf = { result: spf[1].toLowerCase(), domain: (spf[2] || '').replace(/^.*@/, '').toLowerCase() };
    const dkim = /\bdkim=(\w+)(?:[^;]*?header\.(?:d|i)=@?([^\s;]+))?(?:[^;]*?header\.s=([^\s;]+))?/i.exec(v);
    if (dkim && !auth.dkim) auth.dkim = { result: dkim[1].toLowerCase(), domain: (dkim[2] || '').toLowerCase(), selector: dkim[3] || '' };
    const dmarc = /\bdmarc=(\w+)(?:\s*\(([^)]*)\))?(?:[^;]*?header\.from=([^\s;]+))?/i.exec(v);
    if (dmarc && !auth.dmarc) {
      const p = /\bp=(\w+)/i.exec(dmarc[2] || ''), action = /\bdmarc=\w+[^;]*?\baction=(\w+)/i.exec(v), comp = /\bcompauth=(\w+)/i.exec(v);
      auth.dmarc = { result: dmarc[1].toLowerCase(), policy: p ? p[1].toLowerCase() : '', domain: (dmarc[3] || '').toLowerCase(), action: action ? action[1].toLowerCase() : '', compauth: comp ? comp[1].toLowerCase() : '' };
    }
  }
  const rspf = get(fields, 'Received-SPF');
  if (!auth.spf && rspf) { const m = /^\s*(\w+)/.exec(rspf); const d = /(?:envelope-from|sender)[=\s]+<?([^\s>;]+)/i.exec(rspf); if (m) { auth.spf = { result: m[1].toLowerCase(), domain: d ? d[1].replace(/^.*@/, '').toLowerCase() : '' }; auth.present = true; } }
  const sig = get(fields, 'DKIM-Signature');
  if (sig) { const d = /\bd=([^;\s]+)/.exec(sig), s = /\bs=([^;\s]+)/.exec(sig); auth.dkimSignature = { domain: d ? d[1].toLowerCase() : '', selector: s ? s[1] : '' }; if (!auth.dkim && d) auth.dkim = { result: 'unknown', domain: d[1].toLowerCase(), selector: s ? s[1] : '' }; }
  return auth;
}

/** Le domaine imite-t-il une marque ? 'typo' = caractères remplacés ou domaine officiel en préfixe (délibéré),
    'mention' = le nom de la marque est seulement cité, 'near' = à une lettre près. */
function lookalike(domain) {
  if (!domain) return null;
  const a = analyzeUrl('https://' + domain + '/');
  if (!a.valid) return null;
  const pick = code => a.findings.find(x => x.code === code);
  const strong = pick('brandTypo') || pick('officialPrefix') || pick('mixedScripts');
  if (strong) return { kind: 'typo', brand: strong.value };
  if (pick('brandInHost')) return { kind: 'mention', brand: pick('brandInHost').value };
  if (pick('brandNear')) return { kind: 'near', brand: pick('brandNear').value };
  return null;
}

/** Analyse complète d'un bloc d'en-têtes collé. */
/* Adresses web du corps du message (ce qui suit la première ligne vide après les en-têtes), jugées comme dans l'outil lien. */
function bodyLinks(text) {
  const s = String(text || '').replace(/\r\n/g, '\n');
  const start = s.search(/^(Received|From|Return-Path|Delivered-To|Authentication-Results|DKIM-Signature|ARC-[A-Za-z-]+|Subject|Date):/mi);
  if (start < 0) return [];
  const gap = s.indexOf('\n\n', start);
  if (gap < 0) return [];
  let body = s.slice(gap + 2);
  if (/^content-transfer-encoding:\s*quoted-printable/mi.test(s)) body = body.replace(/=\n/g, '').replace(/=([0-9A-F]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
  const seen = new Set(), out = [];
  for (const u of extractUrls(body.replace(/&amp;/g, '&'))) {
    if (!/^(https?:\/\/|www\.)/i.test(u)) continue;   // dans un corps d'e-mail, seuls les vrais liens comptent
    const a = analyzeUrl(u);
    if (!a.valid || !a.site || seen.has(a.site + '|' + a.level)) continue;
    seen.add(a.site + '|' + a.level);
    out.push({ url: u.length > 200 ? u.slice(0, 200) + '…' : u, site: a.site, level: a.level, codes: a.findings.filter(f => f.level !== 'info').map(f => f.code) });
    if (out.length >= 15) break;
  }
  return out;
}

export function parseHeaders(text) {
  const fields = headerBlock(text);
  const r = { fields, from: null, replyTo: null, returnPath: null, to: null, subject: '', date: null, messageId: null, received: [], auth: null, mailer: '', listUnsubscribe: '', bulk: false, findings: [], level: 'ok', valid: fields.length > 0 };
  if (!r.valid) return r;
  r.from = parseAddress(get(fields, 'From'));
  r.replyTo = parseAddress(get(fields, 'Reply-To'));
  r.returnPath = parseAddress(get(fields, 'Return-Path'));
  r.to = parseAddress(get(fields, 'To'));
  r.subject = decodeMimeWords(get(fields, 'Subject'));
  r.date = parseDate(get(fields, 'Date'));
  const mid = /<?([^<>\s]+@([^<>\s]+))>?/.exec(get(fields, 'Message-ID') || get(fields, 'Message-Id'));
  if (mid) r.messageId = { id: mid[1], domain: mid[2].toLowerCase(), site: registrableDomain(mid[2].toLowerCase()) };
  r.received = all(fields, 'Received').map(parseReceived).reverse();   // en tête du message = le plus récent ; on remet ancien → récent
  for (let i = 0; i < r.received.length; i++) {
    const h = r.received[i], prev = r.received[i - 1];
    h.delaySeconds = prev && prev.date && h.date ? Math.round((h.date - prev.date) / 1000) : null;
  }
  r.auth = parseAuthResults(all(fields, 'Authentication-Results'), fields);
  /* ARC : quand un message passe par un relais (liste de diffusion, transfert automatique), SPF échoue presque toujours
     à l'arrivée. Le premier serveur de la chaîne (i=1) a noté ce qu'il avait vérifié avant le relais : on le lit. */
  const arcSeen = all(fields, 'ARC-Authentication-Results').map(v => ({ i: +((/\bi=(\d+)/.exec(v) || [0, 99])[1]), v: v.replace(/^\s*i=\d+\s*;/, '') })).sort((x, y) => x.i - y.i);
  const arc = arcSeen.length ? parseAuthResults([arcSeen[0].v], []) : null;
  r.arc = arc && (arc.spf || arc.dkim || arc.dmarc) ? arc : null;
  if (r.arc && !r.auth.present) r.auth = { ...r.arc, present: true, viaArc: true };
  const arcPass = k => !!r.arc && !!r.arc[k] && r.arc[k].result === 'pass';
  /* autres en-têtes parlants */
  const sender = parseAddress(get(fields, 'Sender'));
  r.sender = sender && sender.address ? sender : null;
  const origin = /\[?((?:\d{1,3}\.){3}\d{1,3}|[0-9a-f:]{6,})\]?/i.exec(get(fields, 'X-Originating-IP') || get(fields, 'X-Sender-IP') || '');
  r.originIp = origin ? origin[1] : '';
  r.dkimDomains = [...new Set(all(fields, 'DKIM-Signature').map(v => ((/\bd=([^;\s]+)/.exec(v) || [])[1] || '').toLowerCase()).filter(Boolean))];
  const scl = /\bSCL:(-?\d+)/i.exec(get(fields, 'X-Forefront-Antispam-Report') + ' ' + (get(fields, 'X-MS-Exchange-Organization-SCL') ? 'SCL:' + get(fields, 'X-MS-Exchange-Organization-SCL') : ''));
  const spamStatus = get(fields, 'X-Spam-Status'), spamFlag = get(fields, 'X-Spam-Flag');
  r.spam = { flagged: /^\s*yes/i.test(spamStatus) || /^\s*yes/i.test(spamFlag) || (!!scl && +scl[1] >= 5), score: (/\bscore=(-?[\d.]+)/i.exec(spamStatus) || [])[1] || get(fields, 'X-Spam-Score') || '', scl: scl ? +scl[1] : null };
  /* liens du corps du message, s'il a été collé avec les en-têtes : c'est sur eux que l'on clique */
  r.links = bodyLinks(text);
  r.mailer = get(fields, 'X-Mailer') || get(fields, 'User-Agent');
  r.listUnsubscribe = get(fields, 'List-Unsubscribe');
  r.bulk = /\b(bulk|list)\b/i.test(get(fields, 'Precedence')) || !!get(fields, 'List-Id') || !!get(fields, 'List-Unsubscribe') || /campaign|newsletter|mailchimp|sendinblue|brevo|sendgrid|mailjet/i.test(r.mailer + ' ' + get(fields, 'X-Campaign') + ' ' + get(fields, 'X-Mailer'));

  const add = (level, code, value) => r.findings.push({ level, code, value });
  const f = r.from;
  if (f && f.address) {
    if (r.returnPath && r.returnPath.address && r.returnPath.site !== f.site && !r.bulk) add('warn', 'returnPathMismatch', r.returnPath.address);
    if (FREE_MAILERS.test(f.domain) && BRAND_WORDS.test(f.name)) add('bad', 'freeMailerClaimingBrand', f.name);
    const nameAddr = /[^\s@<>]+@[^\s@<>]+/.exec(f.name || '');
    if (nameAddr && nameAddr[0].toLowerCase() !== f.address) add('bad', 'displayNameLooksLikeAddress', nameAddr[0]);
    /* Un domaine qui cite une marque peut être un prestataire d'envoi légitime : s'il est authentifié, simple
       avertissement. Des caractères remplacés (paypa1) restent graves, authentifiés ou non : c'est voulu. */
    const look = lookalike(f.domain);
    r.lookalike = look;
    if (r.messageId && r.messageId.site && f.site && r.messageId.site !== f.site && !FREE_MAILERS.test(f.domain)) add('info', 'messageIdMismatch', r.messageId.site);
  }
  const a = r.auth;
  if (!a.present) add('warn', 'noAuthResults');
  else {
    if (!a.spf || a.spf.result === 'none') add('warn', 'spfNone');
    else if (a.spf.result === 'fail') add(arcPass('spf') && !a.viaArc ? 'warn' : 'bad', arcPass('spf') && !a.viaArc ? 'spfFailRelay' : 'spfFail', a.spf.domain);
    else if (a.spf.result === 'softfail') add('warn', 'spfSoftfail', a.spf.domain);
    else if (['permerror', 'temperror', 'neutral'].includes(a.spf.result)) add('info', 'spfNeutral', a.spf.result);
    if (!a.dkim || a.dkim.result === 'none' || a.dkim.result === 'unknown') add('warn', 'dkimNone');
    else if (a.dkim.result === 'fail') add('bad', 'dkimFail', a.dkim.domain);
    else if (a.dkim.result === 'pass' && f && f.site && a.dkim.domain && registrableDomain(a.dkim.domain) !== f.site && !r.bulk) add('info', 'dkimOtherDomain', a.dkim.domain);
    if (!a.dmarc || a.dmarc.result === 'none') add('info', 'dmarcNone');
    else if (a.dmarc.result === 'fail') add('bad', a.dmarc.policy ? 'dmarcFail' : 'dmarcFailPlain', a.dmarc.policy);
    else if (a.dmarc.result === 'pass') add('ok', a.dmarc.policy ? 'dmarcPass' : 'dmarcPassPlain', a.dmarc.policy);
  }
  const dmarcPass = !!(a.dmarc && a.dmarc.result === 'pass');
  const allPass = dmarcPass && !!(a.spf && a.spf.result === 'pass') && !!(a.dkim && a.dkim.result === 'pass');
  if (f && f.address && r.lookalike) {
    const k = r.lookalike.kind;
    if (k === 'typo') add('bad', 'lookalikeDomain', f.domain);
    else if (k === 'mention') add(dmarcPass ? 'warn' : 'bad', dmarcPass ? 'lookalikeMention' : 'lookalikeDomain', f.domain);
    else add('warn', 'lookalikeNear', r.lookalike.brand);
  }
  /* Adresse de réponse différente : normale pour une liste ou un service d'assistance, grave seulement
     quand d'autres signes vont dans le même sens. */
  if (f && f.address && r.replyTo && r.replyTo.address && r.replyTo.site !== f.site) {
    const relay = RELAY_SERVICES.test(r.replyTo.domain) || RELAY_SERVICES.test(f.domain) || fields.some(x => RELAY_HEADERS.test(x.name)) || /\blist\b/i.test(get(fields, 'Precedence'));
    const otherBad = r.findings.some(x => x.level === 'bad');
    const freeReply = FREE_MAILERS.test(r.replyTo.domain) && !FREE_MAILERS.test(f.domain);
    if (relay && dmarcPass) r.findings.unshift({ level: 'info', code: 'replyToList', value: r.replyTo.address });
    else if (otherBad || (freeReply && !dmarcPass)) r.findings.unshift({ level: 'bad', code: 'replyToSuspect', value: r.replyTo.address });
    else r.findings.unshift({ level: 'warn', code: 'fromReplyToMismatch', value: r.replyTo.address });
  }
  if (r.received.length) {
    const first = r.received[0];
    if (first.ip && PRIVATE_IP.test(first.ip)) add('info', 'firstHopPrivate', first.ip);
    const slow = r.received.find(h => h.delaySeconds !== null && h.delaySeconds > 3600);
    if (slow) add('warn', 'longDelay', String(Math.round(slow.delaySeconds / 60)));
    /* un serveur daté avant celui qui le précède : une horloge n'est pas à l'heure, les délais affichés sont à lire avec recul */
    const back = r.received.find(h => h.delaySeconds !== null && h.delaySeconds < -90);
    if (back) add('info', 'clockSkew', String(Math.round(-back.delaySeconds / 60)));
    /* date écrite par l'expéditeur très éloignée de la première réception : horloge fausse, ou date choisie pour remonter en tête de la boîte */
    if (r.date && first.date) {
      const gap = (r.date - first.date) / 3600000;
      if (gap > 1) add('warn', 'dateFuture', String(Math.round(gap)));
      else if (gap < -48) add('info', 'dateOld', String(Math.round(-gap / 24)));
    }
    if (r.received.length <= 1) add('info', 'fewHops');
  } else add('info', 'fewHops');
  if (URGENCY.test(r.subject)) add(allPass ? 'info' : 'warn', allPass ? 'urgencyWordsOk' : 'urgencyWords', r.subject);
  if (r.arc) {
    const summary = ['spf', 'dkim', 'dmarc'].filter(k => r.arc[k]).map(k => k + '=' + r.arc[k].result).join(', ');
    if (a.viaArc) add('info', 'arcOnly', summary);
    else if ((arcPass('spf') && a.spf && a.spf.result !== 'pass') || (arcPass('dkim') && (!a.dkim || a.dkim.result !== 'pass')) || (arcPass('dmarc') && (!a.dmarc || a.dmarc.result !== 'pass'))) add('info', 'arcRelay', summary);
  }
  if (r.sender && f && f.address && r.sender.address !== f.address) add(r.sender.site === f.site || r.bulk ? 'info' : 'warn', 'senderDiffers', r.sender.address);
  if (r.spam.flagged) add('warn', 'spamFlagged', r.spam.scl !== null ? 'SCL ' + r.spam.scl : r.spam.score);
  const extraDkim = r.dkimDomains.filter(d => f && f.site && registrableDomain(d) !== f.site);
  if (r.dkimDomains.length > 1 && extraDkim.length) add('info', 'dkimSeveral', r.dkimDomains.join(', '));
  const riskyLinks = r.links.filter(l => l.level !== 'ok');
  if (riskyLinks.some(l => l.level === 'bad')) add('bad', 'linksBad', riskyLinks.filter(l => l.level === 'bad').map(l => l.site).join(', '));
  else if (riskyLinks.length) add('warn', 'linksWarn', riskyLinks.map(l => l.site).join(', '));
  const elsewhere = f && f.site ? [...new Set(r.links.filter(l => l.level === 'ok' && l.site !== f.site).map(l => l.site))] : [];
  if (elsewhere.length && !riskyLinks.length) add('info', 'linksElsewhere', elsewhere.slice(0, 6).join(', '));
  if (r.bulk && !r.listUnsubscribe) add('info', 'unsubscribeMissing');
  r.level = r.findings.some(x => x.level === 'bad') ? 'bad' : r.findings.some(x => x.level === 'warn') ? 'warn' : 'ok';
  return r;
}

/** Texte brut du bilan (pour « Copier »). */
export function reportText(r, labels) {
  const L = labels || {};
  const line = (k, v) => (v ? `${L[k] || k} : ${v}` : '');
  const out = [
    line('from', r.from ? `${r.from.name ? r.from.name + ' ' : ''}<${r.from.address}>` : ''),
    line('replyTo', r.replyTo ? r.replyTo.address : ''), line('returnPath', r.returnPath ? r.returnPath.address : ''),
    line('subject', r.subject), line('date', r.date ? r.date.toISOString() : ''),
    line('spf', r.auth && r.auth.spf ? r.auth.spf.result + (r.auth.spf.domain ? ' (' + r.auth.spf.domain + ')' : '') : ''),
    line('dkim', r.auth && r.auth.dkim ? r.auth.dkim.result + (r.auth.dkim.domain ? ' (' + r.auth.dkim.domain + ')' : '') : ''),
    line('dmarc', r.auth && r.auth.dmarc ? r.auth.dmarc.result + (r.auth.dmarc.policy ? ' (p=' + r.auth.dmarc.policy + ')' : '') : ''),
    r.received.length ? (L.path || 'path') + ' :' : '',
    ...r.received.map((h, i) => `  ${i + 1}. ${h.from || '?'}${h.ip ? ' [' + h.ip + ']' : ''} -> ${h.by || '?'}${h.date ? ' ' + h.date.toISOString() : ''}${h.delaySeconds ? ' (+' + h.delaySeconds + ' s)' : ''}`),
    r.findings.length ? (L.findings || 'findings') + ' :' : '',
    ...r.findings.map(x => `  [${x.level}] ${L['f.' + x.code] || x.code}${x.value ? ' : ' + x.value : ''}`)
  ].filter(Boolean);
  return out.join('\n');
}

/** Exemple d'hameçonnage (domaines .example, adresses fictives) pour le bouton « Voir un exemple ». */
export const EXAMPLE = `Delivered-To: fatima.z@gmail.com
Received: by 2002:a05:6214:1c0d:b0:6b2 with SMTP id k13csp1203201qtx;
        Tue, 18 Nov 2026 09:42:11 -0800 (PST)
Received: from mail-relay.cheapvps.example (mail-relay.cheapvps.example. [203.0.113.45])
        by mx.google.com with ESMTPS id q8si2201ljd.19.2026.11.18.09.42.10
        for <fatima.z@gmail.com>;
        Tue, 18 Nov 2026 09:42:10 -0800 (PST)
Received: from [192.168.1.23] (unknown [198.51.100.7])
        by mail-relay.cheapvps.example (Postfix) with ESMTPA id 4F2A1C3
        for <fatima.z@gmail.com>; Tue, 18 Nov 2026 08:12:03 -0800 (PST)
Authentication-Results: mx.google.com;
       spf=softfail (google.com: domain of transitioning service.client@gmail.com does not designate 203.0.113.45 as permitted sender) smtp.mailfrom=service.client@gmail.com;
       dkim=none;
       dmarc=fail (p=NONE sp=QUARANTINE dis=NONE) header.from=gmail.com
Return-Path: <bounce@cheapvps.example>
From: "Banque Populaire - Service Securite" <service.client@gmail.com>
Reply-To: securite-compte@bp-verification.example
To: fatima.z@gmail.com
Subject: =?UTF-8?Q?URGENT_:_votre_compte_sera_suspendu_sous_24h?=
Date: Tue, 18 Nov 2026 08:11:58 -0800
Message-ID: <20261118161158.9A1B2C@mail-relay.cheapvps.example>
X-Mailer: PHPMailer 6.9.1
MIME-Version: 1.0
Content-Type: text/html; charset=UTF-8

Bonjour, votre compte a ete suspendu. Cliquez ici pour le reactiver.`;
