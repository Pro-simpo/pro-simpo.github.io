/* Moteur de l'outil « Peut-on envoyer des e-mails au nom de mon domaine ? » : lit la réponse du serveur
   (enregistrements DNS déjà récupérés) et en tire des constats, un score et les enregistrements à publier.
   Pur : aucun accès réseau, testable avec Node. Les constats portent un code traduit par l'interface (dm.f.<code>). */

/* ---------- fournisseurs reconnus ---------- */
const MX_PROVIDERS = [
  ['google', /(aspmx\.l\.google\.com|googlemail\.com|smtp\.google\.com)$/i],
  ['microsoft', /mail\.protection\.outlook\.com$/i],
  ['ovh', /(mail\.ovh\.net|ovh\.net)$/i],
  ['zoho', /zoho(mail)?\.(com|eu|in)$/i],
  ['infomaniak', /infomaniak\.ch$/i],
  ['gandi', /mail\.gandi\.net$/i],
  ['ionos', /(ionos\.(com|fr|de)|kundenserver\.de|1and1\.(com|fr))$/i],
  ['hostinger', /hostinger\.com$/i],
  ['o2switch', /o2switch\.net$/i],
  ['proton', /protonmail\.ch$/i],
  ['icloud', /mail\.icloud\.com$/i],
  ['yahoo', /yahoodns\.net$/i],
  ['mimecast', /mimecast\.(com|co\.za)$/i],
  ['proofpoint', /pphosted\.com$/i],
  ['barracuda', /barracudanetworks\.com$/i],
  ['fastmail', /messagingengine\.com$/i],
  ['yandex', /mx\.yandex\.(net|ru)$/i],
  ['tuta', /(tutanota\.de|tuta\.com)$/i],
  ['godaddy', /secureserver\.net$/i],
  ['rackspace', /emailsrvr\.com$/i],
  ['namecheap', /(privateemail\.com|registrar-servers\.com)$/i],
  ['migadu', /migadu\.com$/i],
  ['cloudflare', /mx\.cloudflare\.net$/i],
  ['improvmx', /improvmx\.com$/i],
  ['forwardemail', /forwardemail\.net$/i],
  ['amazonworkmail', /inbound-smtp\.[a-z0-9-]+\.amazonaws\.com$/i],
  ['mailgun', /mailgun\.org$/i],
  ['titan', /titan\.email$/i]
];
const SPF_PROVIDERS = [
  ['google', /_spf\.google\.com$/i], ['microsoft', /spf\.protection\.outlook\.com$/i], ['ovh', /mx\.ovh\.com$/i],
  ['zoho', /(zoho|zohomail)\.(com|eu|in)$/i], ['mailchimp', /servers\.mcsv\.net$/i], ['brevo', /(spf\.brevo\.com|spf\.sendinblue\.com)$/i],
  ['sendgrid', /sendgrid\.net$/i], ['mailjet', /spf\.mailjet\.com$/i], ['amazonses', /amazonses\.com$/i], ['proton', /_spf\.protonmail\.ch$/i],
  ['infomaniak', /spf\.infomaniak\.ch$/i], ['gandi', /_mailcust\.gandi\.net$/i], ['ionos', /_spf(-eu|-us)?\.ionos\.com$/i],
  ['hostinger', /_spf\.mail\.hostinger\.com$/i], ['o2switch', /spf\.o2switch\.net$/i], ['mailgun', /mailgun\.org$/i],
  ['postmark', /spf\.mtasv\.net$/i], ['hubspot', /hubspot\.(com|net)$/i], ['salesforce', /_spf\.salesforce\.com$/i],
  ['mandrill', /spf\.mandrillapp\.com$/i], ['klaviyo', /klaviyo\.com$/i], ['icloud', /icloud\.com$/i], ['mimecast', /mimecast\.(com|co\.za)$/i]
];
/** Nom lisible d'un fournisseur (clé interne → libellé). */
export const PROVIDER_NAMES = {
  google: 'Google Workspace', microsoft: 'Microsoft 365', ovh: 'OVH', zoho: 'Zoho Mail', mailchimp: 'Mailchimp', brevo: 'Brevo',
  sendgrid: 'SendGrid', mailjet: 'Mailjet', amazonses: 'Amazon SES', proton: 'Proton Mail', infomaniak: 'Infomaniak', gandi: 'Gandi',
  ionos: 'IONOS', hostinger: 'Hostinger', o2switch: 'o2switch', mailgun: 'Mailgun', postmark: 'Postmark', hubspot: 'HubSpot',
  salesforce: 'Salesforce', mandrill: 'Mandrill', klaviyo: 'Klaviyo', icloud: 'iCloud Mail', yahoo: 'Yahoo', mimecast: 'Mimecast',
  proofpoint: 'Proofpoint', barracuda: 'Barracuda', fastmail: 'Fastmail', yandex: 'Yandex Mail', tuta: 'Tuta', godaddy: 'GoDaddy',
  rackspace: 'Rackspace Email', namecheap: 'Namecheap', migadu: 'Migadu', cloudflare: 'Cloudflare Email Routing', improvmx: 'ImprovMX',
  forwardemail: 'Forward Email', amazonworkmail: 'Amazon WorkMail', titan: 'Titan'
};
/* SPF conseillé par fournisseur de réception. */
const SPF_FOR_PROVIDER = {
  google: 'include:_spf.google.com', microsoft: 'include:spf.protection.outlook.com', ovh: 'include:mx.ovh.com', zoho: 'include:zoho.com',
  infomaniak: 'include:spf.infomaniak.ch', gandi: 'include:_mailcust.gandi.net', ionos: 'include:_spf-eu.ionos.com', hostinger: 'include:_spf.mail.hostinger.com',
  o2switch: 'include:spf.o2switch.net', proton: 'include:_spf.protonmail.ch', icloud: 'include:icloud.com', mimecast: 'include:eu._netblocks.mimecast.com'
};

const lower = s => String(s || '').trim().toLowerCase();
const stripQuotes = s => String(s || '').replace(/^"|"$/g, '').replace(/"\s*"/g, '');

/** Fournisseur de réception d'après les MX ([{pref, host}] ou [host]). */
export function mailProvider(mx) {
  const hosts = (mx || []).map(m => lower(typeof m === 'string' ? m : m.host)).filter(Boolean);
  for (const h of hosts) for (const [name, re] of MX_PROVIDERS) if (re.test(h.replace(/\.$/, ''))) return name;
  return hosts.length ? null : null;
}
export function spfProvider(include) {
  for (const [name, re] of SPF_PROVIDERS) if (re.test(include.replace(/\.$/, ''))) return name;
  return null;
}

/* ---------- SPF ---------- */
const SPF_MECHANISMS = ['all', 'include', 'a', 'mx', 'ptr', 'ip4', 'ip6', 'exists'];
/** Un terme SPF remis en texte (pour proposer l'enregistrement corrigé). */
export const spfTerm = m => (m.q === '+' ? '' : m.q) + m.type + (m.value ? (m.modifier ? '=' : ':') + m.value : '') + (m.cidr || '');

/**
 * `lookups` ne compte que le premier niveau : le total réel, qui suit les « include », vient du serveur (r.spfLookups).
 * @returns {{ valid, mechanisms:[{q,type,value,cidr,modifier}], all, lookups, includes:[string], redirect, providers:[string], raw }}
 */
export function parseSpf(txt) {
  const raw = stripQuotes(txt);
  const out = { valid: false, mechanisms: [], all: null, lookups: 0, includes: [], redirect: null, providers: [], raw };
  if (!/^v=spf1(\s|$)/i.test(raw.trim())) return out;
  out.valid = true;
  for (const tok of raw.trim().split(/\s+/).slice(1)) {
    /* nom, puis « :valeur » (mécanisme) ou « =valeur » (modificateur), ou une longueur de préfixe seule : a/24, mx/24//64 */
    const m = /^([+\-~?])?([a-z][a-z0-9_.-]*)(?:([:=])(\S+)|(\/\d{1,3}(?:\/\/\d{1,3})?|\/\/\d{1,3}))?$/i.exec(tok);
    const modifier = !!m && m[3] === '=';
    if (!m || (!modifier && !SPF_MECHANISMS.includes(m[2].toLowerCase()))) { out.unknown = (out.unknown || []).concat(tok); continue; }
    const q = m[1] || '+', type = m[2].toLowerCase(), value = m[4] || '';
    out.mechanisms.push({ q, type, value, cidr: m[5] || '', modifier });
    if (type === 'all') out.all = q;
    if (['include', 'a', 'mx', 'ptr', 'exists', 'redirect'].includes(type)) out.lookups++;
    if (type === 'include') { out.includes.push(value); const p = spfProvider(value); if (p && !out.providers.includes(p)) out.providers.push(p); }
    if (type === 'redirect') out.redirect = value;
  }
  return out;
}

/* ---------- DMARC ---------- */
/** @returns {{ valid, p, sp, pct, rua:[string], ruf:[string], adkim, aspf, tags:{}, raw, error }} */
export function parseDmarc(txt) {
  const raw = stripQuotes(txt);
  const out = { valid: false, p: null, sp: null, pct: 100, rua: [], ruf: [], adkim: 'r', aspf: 'r', tags: {}, raw };
  if (!/^v=dmarc1\s*;/i.test(raw.trim()) && !/^v=dmarc1$/i.test(raw.trim())) { out.error = 'version'; return out; }
  for (const part of raw.split(';')) {
    const kv = /^\s*([a-z]+)\s*=\s*(.*?)\s*$/i.exec(part);
    if (!kv) { if (part.trim()) out.error = out.error || 'syntax'; continue; }
    out.tags[kv[1].toLowerCase()] = kv[2];
  }
  const t = out.tags;
  if (!t.p) { out.error = 'nopolicy'; return out; }
  const pol = lower(t.p);
  if (!['none', 'quarantine', 'reject'].includes(pol)) { out.error = 'badpolicy'; return out; }
  out.p = pol;
  out.sp = t.sp ? lower(t.sp) : null;
  if (t.pct !== undefined) { const n = parseInt(t.pct, 10); if (Number.isFinite(n) && n >= 0 && n <= 100) out.pct = n; else out.error = out.error || 'syntax'; }
  const mails = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean).map(s => s.replace(/^mailto:/i, '').replace(/!.*$/, ''));
  out.rua = mails(t.rua); out.ruf = mails(t.ruf);
  out.adkim = lower(t.adkim || 'r'); out.aspf = lower(t.aspf || 'r');
  out.valid = !out.error;
  return out;
}

/* ---------- DKIM ---------- */
/** @returns {{ valid, k, bits, revoked, testing, raw }} */
export function parseDkim(txt) {
  const raw = stripQuotes(txt).replace(/\s+/g, ' ');
  const out = { valid: false, k: 'rsa', bits: 0, revoked: false, testing: false, raw };
  const tags = {};
  for (const part of raw.split(';')) { const kv = /^\s*([a-z]+)\s*=\s*(.*?)\s*$/i.exec(part); if (kv) tags[kv[1].toLowerCase()] = kv[2]; }
  if (tags.v && !/^dkim1$/i.test(tags.v)) return out;
  if (tags.p === undefined) return out;
  out.valid = true;
  out.k = lower(tags.k || 'rsa');
  out.testing = /(^|:)y(:|$)/.test(lower(tags.t || ''));
  const key = tags.p.replace(/\s+/g, '');
  if (!key) { out.revoked = true; return out; }
  const bytes = Math.floor(key.length * 3 / 4);
  if (out.k === 'ed25519') out.bits = 256;
  else out.bits = bytes >= 500 ? 4096 : bytes >= 260 ? 2048 : bytes >= 200 ? 1536 : bytes >= 140 ? 1024 : bytes >= 80 ? 512 : 0;   // DER RSA : 512 ≈ 94 o, 1024 ≈ 162 o, 2048 ≈ 294 o, 4096 ≈ 550 o
  return out;
}

/* ---------- analyse complète ---------- */
const f = (level, code, vars) => ({ level, code, vars: vars || {} });
const WEIGHT = { none: 0, quarantine: 1, reject: 2 };

/**
 * @param {object} r réponse du serveur (voir le contrat dans ui/spoof.js)
 * @returns {{ domain, provider, providerName, score, level, receives, sections:{spf,dmarc,dkim,mx,advanced}, todo:[{key, host, record, vars}] }}
 */
export function analyzeDomain(r) {
  r = r && typeof r === 'object' ? r : {};
  const arr = v => (Array.isArray(v) ? v : []);
  r = { ...r, mx: arr(r.mx).filter(m => m && typeof m === 'object'), txt: arr(r.txt).filter(t => typeof t === 'string'), a: arr(r.a), aaaa: arr(r.aaaa), ns: arr(r.ns), caa: arr(r.caa),
    spf: typeof r.spf === 'string' ? r.spf : null, dmarc: typeof r.dmarc === 'string' ? r.dmarc : null, dkim: r.dkim && typeof r.dkim === 'object' ? r.dkim : {}, errors: r.errors && typeof r.errors === 'object' ? r.errors : {} };
  const domain = lower(r.domain || r.registrable);
  const errors = r.errors || {};
  /* « MX nul » (RFC 7505) : un seul serveur nommé « . », le domaine déclare qu'il ne reçoit pas d'e-mails */
  const nullMx = (r.mx || []).length === 1 && ['', '.'].includes(lower(r.mx[0].host));
  const mxList = nullMx ? [] : (r.mx || []).filter(m => m && lower(m.host) && lower(m.host) !== '.').sort((a, b) => (a.pref || 0) - (b.pref || 0));
  const receives = mxList.length > 0 || (!!(r.a || []).length && !errors.mx && errors.mx !== 'nxdomain' && mxList.length > 0);
  const provider = mailProvider(mxList);
  const todo = [];
  let score = 100;
  const spf = { status: 'ok', raw: r.spf || null, findings: [], data: null };
  const dmarc = { status: 'ok', raw: r.dmarc || null, findings: [], data: null };
  const dkim = { status: 'ok', raw: r.dkim || {}, findings: [], selectors: [], tested: Array.isArray(r.dkimTested) ? r.dkimTested : [] };
  const mx = { status: 'info', findings: [], list: mxList, provider, providerName: provider ? PROVIDER_NAMES[provider] : null };
  const advanced = { findings: [], mtaSts: r.mtaSts || null, mtaStsPolicy: r.mtaStsPolicy || null, tlsRpt: r.tlsRpt || null, bimi: r.bimi || null, caa: r.caa || [], ns: r.ns || [] };
  const pv = { provider: mx.providerName || '' };

  if (errors.domain === 'nxdomain' || (!(r.a || []).length && !(r.aaaa || []).length && !mxList.length && !(r.ns || []).length && !(r.txt || []).length)) {
    return { domain, provider, providerName: null, score: 0, level: 'bad', receives: false, unknownDomain: true, sections: { spf, dmarc, dkim, mx, advanced }, todo };
  }

  /* --- réception --- */
  if (!mxList.length) {
    mx.findings.push(f('info', nullMx ? 'mx.nullMx' : 'mx.none'));
  } else {
    const hosts = mxList.map(m => m.host).join(', ');
    const own = m => lower(m.host) === domain || lower(m.host).endsWith('.' + domain);
    /* un fournisseur n'est annoncé que s'il est reconnu par son nom ; un serveur « mail.<le domaine> » est d'abord le vôtre */
    if (provider) mx.findings.push(f('info', 'mx.provider', { provider: mx.providerName, hosts }));
    else if (mxList.every(own)) mx.findings.push(f('info', 'mx.self', { hosts }));
    else mx.findings.push(f('info', 'mx.foreign', { hosts }));
  }

  /* --- SPF --- */
  const spfRecords = (r.txt || []).map(stripQuotes).filter(t => /^v=spf1(\s|$)/i.test(t.trim()));
  if (r.spf && !spfRecords.length) spfRecords.push(stripQuotes(r.spf));
  if (spfRecords.length > 1) { spf.status = 'bad'; spf.findings.push(f('bad', 'spf.multiple', { n: spfRecords.length })); score -= 30; }
  if (!spfRecords.length) {
    spf.status = 'bad'; spf.findings.push(f('bad', 'spf.none')); score -= 40;
    todo.push(spfTodo(domain, provider, mxList.length > 0, null));
  } else {
    const p = parseSpf(spfRecords[0]); spf.data = p; spf.raw = spfRecords[0];
    if (p.providers.length) spf.findings.push(f('info', 'spf.providers', { list: p.providers.map(x => PROVIDER_NAMES[x]).join(', ') }));
    if (p.all === '+') { spf.status = 'bad'; spf.findings.push(f('bad', 'spf.plusAll')); score -= 40; todo.push(spfTodo(domain, provider, mxList.length > 0, p)); }
    else if (p.all === '?') { spf.status = 'warn'; spf.findings.push(f('warn', 'spf.neutralAll')); score -= 25; todo.push(spfTodo(domain, provider, mxList.length > 0, p)); }
    else if (p.all === '~') { spf.findings.push(f('ok', 'spf.softAll')); spf.softAll = true; }
    else if (p.all === '-') spf.findings.push(f('ok', 'spf.hardAll'));
    else if (p.redirect) spf.findings.push(f('info', 'spf.redirect', { target: p.redirect }));
    else { spf.status = spf.status === 'bad' ? 'bad' : 'warn'; spf.findings.push(f('warn', 'spf.noAll')); score -= 20; todo.push(spfTodo(domain, provider, mxList.length > 0, p)); }
    /* Consultations DNS : la limite de 10 compte aussi celles cachées dans chaque « include ». Le serveur les suit
       et donne le total réel ; sans lui, on ne connaît que le premier niveau et on le dit. */
    const rec = r.spfLookups && Number.isFinite(r.spfLookups.total) ? r.spfLookups : null;
    const n = rec ? rec.total : p.lookups;
    spf.lookups = { n, exact: !!rec && !rec.partial };
    const heavy = rec ? (rec.details || []).filter(d => d.n > 1).map(d => d.term + ' = ' + d.n).join(', ') : '';
    const exact = !!rec && !rec.partial;
    if (n > 10) { spf.status = spf.status === 'bad' ? 'bad' : 'warn'; spf.findings.push(f('warn', 'spf.tooManyLookups', { n })); score -= 15; }
    else if (n >= 8) spf.findings.push(f('info', exact ? 'spf.manyLookups' : 'spf.manyLookupsMin', { n }));
    else if (exact) spf.findings.push(f('info', 'spf.lookupsOk', { n }));
    else if (p.includes.length || p.redirect) spf.findings.push(f('info', 'spf.lookupsMin', { n }));
    if (heavy && n >= 8) spf.findings.push(f('info', 'spf.lookupDetail', { list: heavy }));
    const broken = rec ? (rec.details || []).filter(d => d.missing).map(d => d.term) : [];
    if (broken.length) { spf.status = spf.status === 'bad' ? 'bad' : 'warn'; spf.findings.push(f('warn', 'spf.brokenInclude', { list: broken.join(', ') })); score -= 15; }
    if (rec && rec.voids > 2) spf.findings.push(f('warn', 'spf.voidLookups', { n: rec.voids }));
    if (p.raw.length > 450) spf.findings.push(f('info', 'spf.long', { n: p.raw.length }));
    if (p.mechanisms.some(m => m.type === 'ptr')) spf.findings.push(f('warn', 'spf.ptr'));
    if (!mxList.length && p.mechanisms.length > 1) spf.findings.push(f('info', 'spf.sendsWithoutMx'));
    if (p.unknown && p.unknown.length) spf.findings.push(f('warn', 'spf.unknownTerms', { list: p.unknown.join(' ') }));
  }

  /* --- DMARC --- */
  /* Un sous-domaine sans politique propre hérite de celle du domaine parent (sa règle « sp », sinon « p »). */
  const parent = !r.dmarc && r.dmarcParent && r.dmarcParent.record ? r.dmarcParent : null;
  const dmarcRaw = r.dmarc || (parent && parent.record) || null;
  const dmarcHome = parent ? lower(parent.domain) : domain;
  dmarc.raw = dmarcRaw; dmarc.inheritedFrom = parent ? dmarcHome : null;
  if (!dmarcRaw) {
    dmarc.status = 'bad'; dmarc.findings.push(f('bad', 'dmarc.none')); score -= 35;
    todo.push(dmarcTodo(domain, mxList.length > 0, 'none'));
  } else {
    const d = parseDmarc(dmarcRaw); dmarc.data = d;
    if (parent) dmarc.findings.push(f('info', 'dmarc.inherited', { parent: dmarcHome }));
    if (!d.valid) { dmarc.status = 'bad'; dmarc.findings.push(f('bad', 'dmarc.invalid', { reason: d.error || 'syntax' })); score -= 30; todo.push(dmarcTodo(dmarcHome, mxList.length > 0, 'none')); }
    else {
      const pol = parent && d.sp && WEIGHT[d.sp] !== undefined ? d.sp : d.p;   // politique qui s'applique vraiment au nom vérifié
      dmarc.effective = pol;
      if (pol === 'none') { dmarc.status = 'warn'; dmarc.findings.push(f('warn', 'dmarc.pNone')); score -= 20; todo.push(dmarcTodo(dmarcHome, mxList.length > 0, 'none', d)); }
      else if (pol === 'quarantine') { dmarc.findings.push(f('ok', 'dmarc.pQuarantine')); score -= 5; todo.push(dmarcTodo(dmarcHome, mxList.length > 0, 'quarantine', d)); }
      else dmarc.findings.push(f('ok', 'dmarc.pReject'));
      if (d.pct < 100) { dmarc.status = dmarc.status === 'bad' ? 'bad' : 'warn'; dmarc.findings.push(f('warn', 'dmarc.pct', { pct: d.pct })); score -= 10; }
      if (!d.rua.length) { dmarc.findings.push(f('info', 'dmarc.noRua')); score -= 3; }
      else dmarc.findings.push(f('info', 'dmarc.rua', { list: d.rua.join(', ') }));
      if (!parent && d.sp && WEIGHT[d.sp] !== undefined && WEIGHT[d.sp] < WEIGHT[d.p]) { dmarc.status = dmarc.status === 'bad' ? 'bad' : 'warn'; dmarc.findings.push(f('warn', 'dmarc.spWeaker', { sp: d.sp, p: d.p })); score -= 5; }
      if (d.adkim === 's' || d.aspf === 's') dmarc.findings.push(f('info', 'dmarc.strict'));
    }
  }

  /* --- DKIM --- */
  const sels = Object.entries(r.dkim || {}).filter(([, v]) => v);
  /* un domaine dont le SPF dit « je n'envoie jamais rien » (v=spf1 -all) n'a rien à signer */
  const sendsNothing = !!spf.data && spf.data.all === '-' && spf.data.mechanisms.length === 1;
  if (!sels.length && sendsNothing) {
    dkim.status = 'info'; dkim.findings.push(f('info', 'dkim.notNeeded'));
  } else if (!sels.length) {
    /* les sélecteurs sont libres : ne pas trouver de clé ne prouve pas qu'il n'y en a pas, d'où un simple rappel */
    dkim.status = 'info'; dkim.findings.push(f('info', 'dkim.none')); score -= 5;
    todo.push({ key: 'dkim', vars: pv, provider });
  } else {
    let good = 0;
    for (const [sel, txt] of sels) {
      const k = parseDkim(txt);
      dkim.selectors.push({ selector: sel, ...k });
      if (!k.valid) dkim.findings.push(f('warn', 'dkim.invalid', { selector: sel }));
      else if (k.revoked) dkim.findings.push(f('info', 'dkim.revoked', { selector: sel }));
      else {
        if (k.bits && k.bits < 1024) { dkim.status = 'warn'; dkim.findings.push(f('warn', 'dkim.shortKey', { selector: sel, bits: k.bits })); score -= 10; }
        else { good++; dkim.findings.push(f('ok', 'dkim.found', { selector: sel, bits: k.bits ? String(k.bits) : '?', k: k.k })); }
        if (k.testing) dkim.findings.push(f('info', 'dkim.testing', { selector: sel }));
      }
    }
    if (!good) { dkim.status = 'warn'; if (!dkim.findings.some(x => x.level === 'warn')) { dkim.findings.push(f('warn', 'dkim.allRevoked')); score -= 10; } }
  }

  /* --- avancé --- */
  advanced.findings.push(f('info', advanced.mtaSts ? 'adv.mtaSts' : 'adv.noMtaSts'));
  if (advanced.mtaSts && !advanced.mtaStsPolicy) advanced.findings.push(f('warn', 'adv.mtaStsNoPolicy'));
  advanced.findings.push(f('info', advanced.tlsRpt ? 'adv.tlsRpt' : 'adv.noTlsRpt'));
  advanced.findings.push(f('info', advanced.bimi ? 'adv.bimi' : 'adv.noBimi'));
  advanced.findings.push(f('info', advanced.caa.length ? 'adv.caa' : 'adv.noCaa', { list: advanced.caa.join(' | ') }));
  if (typeof r.dnssec === 'boolean') advanced.findings.push(f('info', r.dnssec ? 'adv.dnssec' : 'adv.noDnssec'));
  if (advanced.ns.length) advanced.findings.push(f('info', 'adv.ns', { list: advanced.ns.join(', ') }));

  if (spf.softAll && !(dmarc.effective === 'quarantine' || dmarc.effective === 'reject')) score -= 5;
  /* domaine sans réception mais verrouillé : rien à redire */
  if (!mxList.length && spf.data && spf.data.all === '-' && spf.data.mechanisms.length === 1 && dmarc.data && dmarc.data.p === 'reject') { score = Math.max(score, 95); }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const level = score >= 80 ? 'ok' : score >= 50 ? 'warn' : 'bad';
  const order = { spf: 0, dmarc: 1, dkim: 2 };
  todo.sort((a, b) => (order[a.key] ?? 9) - (order[b.key] ?? 9));
  return { domain, provider, providerName: mx.providerName, score, level, receives: mxList.length > 0, sections: { spf, dmarc, dkim, mx, advanced }, todo };
}

/* Enregistrement SPF à publier. */
function spfTodo(domain, provider, receives, current) {
  const inc = provider && SPF_FOR_PROVIDER[provider];
  let record;
  if (!receives && (!current || current.mechanisms.length <= 1)) record = 'v=spf1 -all';
  else if (current && current.mechanisms.some(m => m.type !== 'all')) record = 'v=spf1 ' + current.mechanisms.filter(m => m.type !== 'all').map(spfTerm).join(' ') + ' -all';
  else if (inc) record = 'v=spf1 ' + inc + ' -all';
  else record = 'v=spf1 mx -all';
  return { key: 'spf', host: domain, record, vars: { provider: provider ? PROVIDER_NAMES[provider] : '' }, generic: !inc && !(current && current.mechanisms.some(m => m.type !== 'all')) && receives, parked: !receives && record === 'v=spf1 -all' };
}
/* Enregistrement DMARC à publier : marche progressive none → quarantine → reject. */
function dmarcTodo(domain, receives, currentPolicy, d) {
  const rua = d && d.rua.length ? d.rua.map(m => 'mailto:' + m).join(',') : 'mailto:dmarc@' + domain;
  if (!receives && currentPolicy === 'none' && !d) return { key: 'dmarc', host: '_dmarc.' + domain, record: 'v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s', vars: {}, step: 'parked' };
  const next = currentPolicy === 'none' ? 'quarantine' : 'reject';
  /* mailbox : l'adresse de rapport proposée est une boîte à créer, sinon les rapports se perdent */
  return { key: 'dmarc', host: '_dmarc.' + domain, record: 'v=DMARC1; p=' + next + '; rua=' + rua + '; pct=100', vars: { next, mailbox: d && d.rua.length ? '' : 'dmarc@' + domain }, step: currentPolicy === 'none' ? (d ? 'toQuarantine' : 'fromScratch') : 'toReject' };
}

/** Extrait un domaine d'une adresse e-mail, d'une adresse web ou d'un nom tapé. Un nom accentué (société.fr) est rendu
    sous sa forme technique (xn--socit-esab.fr), la seule que le DNS connaît. */
export function extractDomain(input) {
  let s = String(input || '').trim().toLowerCase();
  if (!s) return '';
  if (s.includes('@')) s = s.split('@').pop();
  s = s.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].replace(/:\d+$/, '').replace(/^www\./, '').replace(/\.$/, '');
  if (/[^\x00-\x7f]/.test(s)) { try { s = new URL('http://' + s).hostname; } catch { return ''; } }
  return s.length <= 253 && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) ? s : '';
}
