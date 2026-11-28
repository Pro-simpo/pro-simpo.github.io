/* Outil : « Ce lien est-il sûr ? » : analyse d'une adresse sans l'ouvrir, puis (avec le serveur) sa destination réelle. */
import { analyzeUrl, extractUrls } from '../lib/url-check.js';
import { fn, hasServer, ApiError } from '../lib/api.js';
import { strings as qrStrings, urlFindings } from './qr.js';
import { t, tn, fmt, getLang } from '../lib/i18n.js';
import { h, icon, clear, copyText, debounce } from '../lib/dom.js';

export const strings = {
  en: {
    ...qrStrings.en,
    'lk.why': 'A link can look like a known site and lead elsewhere. Paste it here: the address is examined without being opened, and nothing is sent anywhere.',
    'lk.label': 'Link to check', 'lk.ph': 'https://... or paste the text of a message', 'lk.analyse': 'Check', 'lk.clear': 'Clear', 'lk.paste': 'Paste',
    'lk.invalid': 'This is not a web address. Check that it starts with a site name, like example.com.',
    'lk.found': 'Address found in the text', 'lk.foundMany': '{n} addresses found in the text. The first one is checked; click another to check it.',
    'lk.site': 'The real site is', 'lk.shownAs': 'Written as', 'lk.full': 'Full address', 'lk.parts': 'How to read it',
    'lk.part.scheme': 'Protocol', 'lk.part.host': 'Site name', 'lk.part.path': 'Page', 'lk.part.query': 'Parameters', 'lk.part.port': 'Port',
    'lk.partsHelp': 'The site name is what counts: read it from the right, just before the first "/". Everything after it is chosen by the site.',
    'lk.open': 'Open the link', 'lk.openAnyway': 'Open anyway', 'lk.copy': 'Copy',
    'lk.follow': 'Where does it really lead?', 'lk.followHelp': 'The server follows the link in your place, without running anything, and reports the pages it passes through and the final page.',
    'lk.followBtn': 'Follow the link without opening it', 'lk.following': 'Following the link...',
    'lk.noServer': 'This check needs the server, which is not connected yet. Meanwhile: on a computer, hover the link to see its address at the bottom of the window; on a phone, keep your finger on it to see the address before opening.',
    'lk.hops': 'Path taken', 'lk.hop.redirect': 'redirects to', 'lk.final': 'Final page', 'lk.finalSame': 'The link leads to the site it shows.',
    'lk.finalDiffers': 'The link ends on another site than the one shown: {site}.', 'lk.title': 'Page title', 'lk.type': 'Content', 'lk.type.html': 'Web page', 'lk.type.file': 'File to download ({type})',
    'lk.size': 'Size', 'lk.status': 'Response', 'lk.status.ok': 'page found', 'lk.status.notFound': 'page not found', 'lk.status.error': 'error {n}', 'lk.status.blocked': 'the site refuses automated visits',
    'lk.tooManyHops': 'More than {n} redirections: a frequent sign of a trap.', 'lk.err.timeout': 'The site did not answer in time.', 'lk.err.network': 'The server could not be reached.',
    'lk.err.quota': 'Too many checks in a short time. Try again in a few minutes.', 'lk.err.server': 'The check failed on the server side.', 'lk.err.private': 'This address points to a private network and cannot be followed.',
    'lk.hidden': 'Address hidden inside the link', 'lk.hiddenBtn': 'Check this hidden address',
    'lk.asksPassword': 'This page asks for a password. Before typing anything, make sure the site name above is exactly the one you expect, letter by letter.',
    'lk.asksPasswordBad': 'This page asks for a password, and the link shows warning signs. Do not type anything on it.',
    'lk.age': 'Site name registered', 'lk.age.pending': 'looking in the public registry...', 'lk.age.unknown': 'not published by the registry of this ending',
    'lk.age.value': '{date} ({ago})', 'lk.age.today': 'today', 'lk.age.day.one': '{n} day ago', 'lk.age.day.other': '{n} days ago', 'lk.age.month.one': '{n} month ago', 'lk.age.month.other': '{n} months ago',
    'lk.age.year.one': '{n} year ago', 'lk.age.year.other': '{n} years ago',
    'lk.age.fresh': 'This site name was registered less than a month ago. Fraud sites are almost always very recent: be very careful.',
    'lk.age.recent': 'This site name is less than six months old. Not proof of anything, but known companies have had theirs for years.',
    'lk.report': 'Report this link', 'lk.reportHelp': 'Reporting a trap protects the next people who receive it. Clicking sends the address to the service you choose.',
    'lk.report.google': 'To Google (blocks it in Chrome, Firefox and Safari)', 'lk.report.fr': 'In France: Phishing Initiative', 'lk.report.pharos': 'In France: the official reporting portal (Pharos)',
    'lk.report.sms': 'Received by SMS in France? Forward the message to 33700. By e-mail: use the "report phishing" button of your mailbox.',
    'lk.external': 'Check in public lists', 'lk.externalHelp': 'These services keep lists of dangerous sites. Clicking sends the address to them.',
    'lk.ext.google': 'Google Safe Browsing', 'lk.ext.vt': 'VirusTotal', 'lk.ext.urlscan': 'urlscan.io',
    'lk.how': 'How to read a link', 'lk.how1': 'The site is just before the first "/" after "https://". Read it from the right: in "paypal.com.secure-login.net", the site is "secure-login.net".',
    'lk.how2': 'A shortened link (bit.ly, t.co...) hides its destination. The "follow" button above reveals it.',
    'lk.how3': 'A link in a message can show one text and lead elsewhere. On a phone, keep your finger on it to see the real address.',
    'lk.how4': 'No bank, no administration asks you to confirm a password through a link. When in doubt, type the site address yourself.',
    'lk.how5': 'The check of the address is done in your browser and reads only its text. It does not replace an antivirus and cannot see the content of the page.'
  },
  fr: {
    ...qrStrings.fr,
    'lk.why': 'Un lien peut ressembler à un site connu et mener ailleurs. Collez-le ici : l’adresse est examinée sans être ouverte, et rien n’est envoyé nulle part.',
    'lk.label': 'Lien à vérifier', 'lk.ph': 'https://... ou collez le texte d’un message', 'lk.analyse': 'Vérifier', 'lk.clear': 'Effacer', 'lk.paste': 'Coller',
    'lk.invalid': 'Ce n’est pas une adresse web. Vérifiez qu’elle commence par un nom de site, comme exemple.com.',
    'lk.found': 'Adresse trouvée dans le texte', 'lk.foundMany': '{n} adresses trouvées dans le texte. La première est vérifiée ; cliquez sur une autre pour la vérifier.',
    'lk.site': 'Le vrai site est', 'lk.shownAs': 'Écrit comme', 'lk.full': 'Adresse complète', 'lk.parts': 'Comment la lire',
    'lk.part.scheme': 'Protocole', 'lk.part.host': 'Nom du site', 'lk.part.path': 'Page', 'lk.part.query': 'Paramètres', 'lk.part.port': 'Port',
    'lk.partsHelp': 'Le nom du site est ce qui compte : lisez-le en partant de la droite, juste avant le premier « / ». Tout ce qui suit est choisi par le site.',
    'lk.open': 'Ouvrir le lien', 'lk.openAnyway': 'Ouvrir quand même', 'lk.copy': 'Copier',
    'lk.follow': 'Où mène-t-il vraiment ?', 'lk.followHelp': 'Le serveur suit le lien à votre place, sans rien exécuter, et rapporte les pages traversées et la page finale.',
    'lk.followBtn': 'Suivre le lien sans l’ouvrir', 'lk.following': 'Suivi du lien en cours...',
    'lk.noServer': 'Cette vérification a besoin du serveur, pas encore branché. En attendant : sur ordinateur, survolez le lien pour voir son adresse en bas de la fenêtre ; sur téléphone, gardez le doigt appuyé dessus pour voir l’adresse avant d’ouvrir.',
    'lk.hops': 'Chemin parcouru', 'lk.hop.redirect': 'renvoie vers', 'lk.final': 'Page finale', 'lk.finalSame': 'Le lien mène bien au site qu’il affiche.',
    'lk.finalDiffers': 'Le lien finit sur un autre site que celui affiché : {site}.', 'lk.title': 'Titre de la page', 'lk.type': 'Contenu', 'lk.type.html': 'Page web', 'lk.type.file': 'Fichier à télécharger ({type})',
    'lk.size': 'Taille', 'lk.status': 'Réponse', 'lk.status.ok': 'page trouvée', 'lk.status.notFound': 'page introuvable', 'lk.status.error': 'erreur {n}', 'lk.status.blocked': 'le site refuse les visites automatiques',
    'lk.tooManyHops': 'Plus de {n} redirections : un signe fréquent de piège.', 'lk.err.timeout': 'Le site n’a pas répondu à temps.', 'lk.err.network': 'Le serveur n’a pas pu être joint.',
    'lk.err.quota': 'Trop de vérifications en peu de temps. Réessayez dans quelques minutes.', 'lk.err.server': 'La vérification a échoué côté serveur.', 'lk.err.private': 'Cette adresse désigne un réseau privé et ne peut pas être suivie.',
    'lk.hidden': 'Adresse cachée dans le lien', 'lk.hiddenBtn': 'Vérifier cette adresse cachée',
    'lk.asksPassword': 'Cette page demande un mot de passe. Avant de taper quoi que ce soit, vérifiez que le nom du site ci-dessus est exactement celui que vous attendez, lettre par lettre.',
    'lk.asksPasswordBad': 'Cette page demande un mot de passe, et le lien présente des signes d’alerte. N’y tapez rien.',
    'lk.age': 'Nom du site enregistré', 'lk.age.pending': 'recherche dans le registre public...', 'lk.age.unknown': 'non publié par le registre de cette terminaison',
    'lk.age.value': 'le {date} ({ago})', 'lk.age.today': 'aujourd’hui', 'lk.age.day.one': 'il y a {n} jour', 'lk.age.day.other': 'il y a {n} jours', 'lk.age.month.one': 'il y a {n} mois', 'lk.age.month.other': 'il y a {n} mois',
    'lk.age.year.one': 'il y a {n} an', 'lk.age.year.other': 'il y a {n} ans',
    'lk.age.fresh': 'Ce nom de site a été enregistré il y a moins d’un mois. Les sites de fraude sont presque toujours très récents : soyez très prudent.',
    'lk.age.recent': 'Ce nom de site a moins de six mois. Cela ne prouve rien, mais les entreprises connues ont le leur depuis des années.',
    'lk.report': 'Signaler ce lien', 'lk.reportHelp': 'Signaler un piège protège les prochaines personnes qui le recevront. Cliquer envoie l’adresse au service choisi.',
    'lk.report.google': 'À Google (le bloque dans Chrome, Firefox et Safari)', 'lk.report.fr': 'En France : Phishing Initiative', 'lk.report.pharos': 'En France : le portail officiel de signalement (Pharos)',
    'lk.report.sms': 'Reçu par SMS en France ? Transférez le message au 33700. Par e-mail : utilisez le bouton « signaler un hameçonnage » de votre messagerie.',
    'lk.external': 'Vérifier dans les listes publiques', 'lk.externalHelp': 'Ces services tiennent des listes de sites dangereux. Cliquer leur envoie l’adresse.',
    'lk.ext.google': 'Google Safe Browsing', 'lk.ext.vt': 'VirusTotal', 'lk.ext.urlscan': 'urlscan.io',
    'lk.how': 'Comment lire un lien', 'lk.how1': 'Le site se trouve juste avant le premier « / » après « https:// ». Lisez-le depuis la droite : dans « paypal.com.secure-login.net », le site est « secure-login.net ».',
    'lk.how2': 'Un lien raccourci (bit.ly, t.co...) cache sa destination. Le bouton « suivre » ci-dessus la révèle.',
    'lk.how3': 'Un lien dans un message peut afficher un texte et mener ailleurs. Sur téléphone, gardez le doigt appuyé dessus pour voir la vraie adresse.',
    'lk.how4': 'Aucune banque, aucune administration ne demande de confirmer un mot de passe par un lien. En cas de doute, tapez vous-même l’adresse du site.',
    'lk.how5': 'La vérification de l’adresse se fait dans votre navigateur et ne lit que son texte. Elle ne remplace pas un antivirus et ne voit pas le contenu de la page.'
  }
};

export { extractUrls };

export async function mount(root, params) {
  const state = { text: '', urls: [], chosen: 0, analysis: null, follow: null, busy: false };
  const input = h('textarea', { class: 'tb-textarea lk-input', rows: '3', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', i18nPh: 'lk.ph', 'aria-label': t('lk.label') });
  const out = h('div', { class: 'tb-stack' });

  function analyse() {
    state.urls = extractUrls(input.value);
    if (state.chosen >= state.urls.length) state.chosen = 0;
    const target = state.urls[state.chosen] || input.value.trim();
    state.analysis = target ? analyzeUrl(target) : null;
    state.follow = null;
    paint();
  }
  const analyseSoon = debounce(analyse, 250);
  input.addEventListener('input', analyseSoon);

  async function follow() {
    const a = state.analysis;
    if (!a || !a.href || state.busy) return;
    state.busy = true; state.follow = { pending: true }; paint();
    try {
      const r = await fn('outils/lien', { url: a.href });
      state.follow = r;
    } catch (e) {
      state.follow = { error: e instanceof ApiError ? e.code : 'server' };
    }
    state.busy = false; paint();
    const mine = state.follow;
    if (mine && !mine.error && mine.final) {
      const fin = analyzeUrl(mine.final.url || a.href);
      if (fin.host && /\./.test(fin.host) && !/^[\d.]+$/.test(fin.host) && !fin.host.includes(':')) {   // un nom, pas une adresse IP
        mine.age = { pending: true }; paint();
        try { mine.age = await fn('outils/age', { domain: fin.host }, 12000); } catch (e) { mine.age = null; }   // serveur sans cette route : la ligne disparaît
        if (state.follow === mine) paint();
      }
    }
  }
  /* « le 12 mars 2019 (il y a 7 ans) », et le nombre de jours pour juger de la fraîcheur */
  function ageInfo(created) {
    const d = new Date(created);
    if (isNaN(d)) return null;
    const days = Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
    const ago = days < 1 ? t('lk.age.today') : days < 60 ? tn('lk.age.day', days) : days < 730 ? tn('lk.age.month', Math.floor(days / 30.4)) : tn('lk.age.year', Math.floor(days / 365.25));
    return { days, text: t('lk.age.value', { date: new Intl.DateTimeFormat(getLang() === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(d), ago }) };
  }

  function parts(a) {
    let u; try { u = new URL(a.href); } catch (e) { return null; }
    const rows = [['lk.part.scheme', u.protocol.replace(':', '')], ['lk.part.host', a.hostUnicode], u.port ? ['lk.part.port', u.port] : null, ['lk.part.path', u.pathname !== '/' ? decodeURIComponent(u.pathname) : ''], ['lk.part.query', u.search ? decodeURIComponent(u.search.slice(1)).replace(/&/g, '\n') : '']].filter(x => x && x[1]);
    return h('dl', { class: 'tb-kv lk-parts' }, rows.map(([k, v]) => [h('dt', { i18n: k }), h('dd', { class: k === 'lk.part.host' ? 'lk-host' : 'mono', text: v })]));
  }
  function statusText(s) {
    if (s === 200) return t('lk.status.ok');
    if (s === 404 || s === 410) return t('lk.status.notFound');
    if (s === 403 || s === 429 || s === 503) return t('lk.status.blocked');
    return t('lk.status.error', { n: fmt(s) });
  }
  function followView(a) {
    const f = state.follow;
    const box = h('section', { class: 'tb-panel tb-stack lk-follow' }, h('h3', { i18n: 'lk.follow' }), h('p', { class: 'tb-dim', i18n: 'lk.followHelp' }));
    if (!hasServer()) { box.append(h('p', { class: 'tb-note info', i18n: 'lk.noServer' })); return box; }
    if (!f) { box.append(h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn', type: 'button', onclick: follow }, icon('arrow', 16), h('span', { i18n: 'lk.followBtn' })))); return box; }
    if (f.pending) { box.append(h('p', { class: 'tb-dim', i18n: 'lk.following' })); return box; }
    if (f.error) { box.append(h('p', { class: 'tb-note warn', role: 'alert', text: t('lk.err.' + (['timeout', 'network', 'quota', 'private'].includes(f.error) ? f.error : 'server')) }), h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost', type: 'button', onclick: follow }, icon('refresh', 16), h('span', { i18n: 'lk.followBtn' })))); return box; }
    const hops = f.hops || [];
    const finalA = analyzeUrl(f.final && f.final.url ? f.final.url : a.href);
    const differs = finalA.site && a.site && finalA.site !== a.site;
    if (hops.length > 1) box.append(h('div', null, h('span', { class: 'tb-label', i18n: 'lk.hops' }), h('ol', { class: 'lk-hops' }, hops.map((hp, i) => {
      const an = analyzeUrl(hp.url);
      return h('li', { class: 'lk-hop lk-' + an.level }, h('span', { class: 'lk-hopsite', text: an.site || hp.url }), hp.status ? h('span', { class: 'tb-dim tb-small', text: ' ' + fmt(hp.status) }) : null, i < hops.length - 1 ? h('span', { class: 'tb-dim tb-small', text: ' ' + t('lk.hop.redirect') }) : null);
    }))));
    if (hops.length > 5) box.append(h('p', { class: 'tb-note warn', text: t('lk.tooManyHops', { n: fmt(5) }) }));
    const fin = f.final || {};
    box.append(h('p', { class: 'tb-note ' + (differs ? (finalA.level === 'ok' ? 'warn' : finalA.level) : finalA.level === 'ok' ? 'ok' : finalA.level), text: differs ? t('lk.finalDiffers', { site: finalA.site }) : t('lk.finalSame') }));
    const isHtml = /html/i.test(fin.contentType || '');
    const age = f.age && f.age.created ? ageInfo(f.age.created) : null;
    const rows = [['lk.final', finalA.hostUnicode || fin.url], fin.status ? ['lk.status', statusText(fin.status)] : null, fin.title ? ['lk.title', fin.title] : null,
      f.age ? ['lk.age', f.age.pending ? t('lk.age.pending') : age ? age.text : t('lk.age.unknown')] : null,
      fin.contentType ? ['lk.type', isHtml ? t('lk.type.html') : t('lk.type.file', { type: fin.contentType.split(';')[0] })] : null,
      fin.size ? ['lk.size', fmt(Math.round(fin.size / 1024)) + ' Ko'] : null].filter(x => x && x[1]);
    box.append(h('dl', { class: 'tb-kv' }, rows.map(([k, v]) => [h('dt', { i18n: k }), h('dd', { text: String(v) })])));
    if (age && age.days < 180) box.append(h('p', { class: 'tb-note ' + (age.days < 31 ? 'bad' : 'warn'), role: age.days < 31 ? 'alert' : null, i18n: age.days < 31 ? 'lk.age.fresh' : 'lk.age.recent' }));
    if (fin.passwordField) { const risky = finalA.level !== 'ok' || a.level === 'bad'; /* c'est la page d'arrivée qui compte : un lien raccourci vers le vrai site reste un cas ordinaire */ box.append(h('p', { class: 'tb-note ' + (risky ? 'bad' : 'warn'), role: risky ? 'alert' : null, i18n: risky ? 'lk.asksPasswordBad' : 'lk.asksPassword' })); }
    if (differs) { const shown = finalA.findings.filter(x => x.level !== 'info'); if (shown.length) box.append(h('ul', { class: 'tb-list qr-findings' }, urlFindings({ findings: shown }))); }
    return box;
  }

  function paint() {
    const a = state.analysis;
    clear(out);
    if (!input.value.trim()) return;
    if (state.urls.length > 1) out.append(h('div', { class: 'tb-stack' }, h('p', { class: 'tb-hint', text: t('lk.foundMany', { n: fmt(state.urls.length) }) }),
      h('div', { class: 'tb-chips' }, state.urls.map((u, i) => h('button', { type: 'button', class: 'tb-chip' + (i === state.chosen ? ' on' : ''), onclick: () => { state.chosen = i; analyse(); } }, u.length > 60 ? u.slice(0, 57) + '…' : u)))));
    if (!a || !a.valid) { out.append(h('p', { class: 'tb-note warn', i18n: 'lk.invalid' })); return; }
    const shown = a.findings.filter(f => f.level !== 'info' || a.level === 'ok');
    const href = a.href && /^https?:/i.test(a.href) ? a.href : null;
    out.append(h('section', { class: 'tb-panel tb-stack' },
      h('p', { class: 'tb-note ' + (a.level === 'ok' ? 'ok' : a.level), role: a.level === 'bad' ? 'alert' : null, text: t('qr.v.' + a.level) }),
      a.site ? h('div', null, h('span', { class: 'tb-label', i18n: 'lk.site' }), h('div', { class: 'qr-site', text: a.site }), a.hostUnicode !== a.host ? h('p', { class: 'tb-hint', text: t('lk.shownAs') + ' ' + a.host }) : null) : null,
      shown.length ? h('ul', { class: 'tb-list qr-findings' }, urlFindings({ findings: shown })) : null,
      a.level === 'ok' ? h('p', { class: 'tb-hint', i18n: 'qr.v.okNote' }) : null,
      a.embeddedUrl ? h('div', { class: 'tb-stack' }, h('span', { class: 'tb-label', i18n: 'lk.hidden' }), h('pre', { class: 'qr-content', text: a.embeddedUrl }),
        h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = a.embeddedUrl; state.chosen = 0; analyse(); input.focus(); } }, icon('search', 15), h('span', { i18n: 'lk.hiddenBtn' })))) : null,
      a.kind === 'url' ? h('details', { class: 'tb-more' }, h('summary', { i18n: 'lk.parts' }), h('div', { class: 'tb-stack' }, parts(a), h('p', { class: 'tb-hint', i18n: 'lk.partsHelp' }))) : null,
      h('div', null, h('span', { class: 'tb-label', i18n: 'lk.full' }), h('pre', { class: 'qr-content', text: a.href || a.raw })),
      h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => copyText(a.href || a.raw) }, icon('copy', 16), h('span', { i18n: 'lk.copy' })),
        href ? h('a', { class: 'tb-btn' + (a.level === 'ok' ? '' : ' ghost'), href, target: '_blank', rel: 'noopener noreferrer' }, icon('link', 16), h('span', { i18n: a.level === 'ok' ? 'lk.open' : 'lk.openAnyway' })) : null)));
    if (a.kind === 'url' && href) {
      out.append(followView(a));
      const enc = encodeURIComponent(href);
      out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'lk.external' }), h('p', { class: 'tb-dim', i18n: 'lk.externalHelp' }),
        h('div', { class: 'tb-row' },
          h('a', { class: 'tb-btn ghost small', href: 'https://transparencyreport.google.com/safe-browsing/search?url=' + enc, target: '_blank', rel: 'noopener noreferrer' }, icon('search', 15), h('span', { i18n: 'lk.ext.google' })),
          h('a', { class: 'tb-btn ghost small', href: 'https://www.virustotal.com/gui/search/' + enc, target: '_blank', rel: 'noopener noreferrer' }, icon('search', 15), h('span', { i18n: 'lk.ext.vt' })),
          h('a', { class: 'tb-btn ghost small', href: 'https://urlscan.io/search/#' + encodeURIComponent(a.site || ''), target: '_blank', rel: 'noopener noreferrer' }, icon('search', 15), h('span', { i18n: 'lk.ext.urlscan' })))));
      /* lien douteux : où le signaler */
      if (a.level !== 'ok') out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'lk.report' }), h('p', { class: 'tb-dim', i18n: 'lk.reportHelp' }),
        h('div', { class: 'tb-row' },
          h('a', { class: 'tb-btn ghost small', href: 'https://safebrowsing.google.com/safebrowsing/report_phish/?url=' + enc, target: '_blank', rel: 'noopener noreferrer' }, icon('alert', 15), h('span', { i18n: 'lk.report.google' })),
          h('a', { class: 'tb-btn ghost small', href: 'https://phishing-initiative.fr/contrib/', target: '_blank', rel: 'noopener noreferrer' }, icon('alert', 15), h('span', { i18n: 'lk.report.fr' })),
          h('a', { class: 'tb-btn ghost small', href: 'https://www.internet-signalement.gouv.fr/', target: '_blank', rel: 'noopener noreferrer' }, icon('alert', 15), h('span', { i18n: 'lk.report.pharos' }))),
        h('p', { class: 'tb-hint', i18n: 'lk.report.sms' })));
    }
  }

  const pasteBtn = h('button', { class: 'tb-btn ghost small', type: 'button', onclick: async () => { try { input.value = await navigator.clipboard.readText(); analyse(); } catch (e) { input.focus(); } } }, icon('copy', 15), h('span', { i18n: 'lk.paste' }));
  root.append(
    h('p', { class: 'tb-dim', i18n: 'lk.why' }),
    h('section', { class: 'tb-panel tb-stack' },
      h('label', { class: 'tb-label', for: 'lkInput', i18n: 'lk.label' }), input,
      h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn', type: 'button', onclick: analyse }, icon('search', 16), h('span', { i18n: 'lk.analyse' })),
        navigator.clipboard && navigator.clipboard.readText ? pasteBtn : null,
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = ''; analyse(); input.focus(); } }, h('span', { i18n: 'lk.clear' })))),
    out,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'lk.how' }), h('div', null, h('ul', null, ['lk.how1', 'lk.how2', 'lk.how3', 'lk.how4', 'lk.how5'].map(k => h('li', { i18n: k }))))));
  input.id = 'lkInput';
  if (params) { try { input.value = decodeURIComponent(params); } catch (e) { input.value = params; } analyse(); }
  return { refresh: paint, destroy() {} };
}
