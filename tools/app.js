/*
 * Boîte à outils : coquille de la page.
 * - liste des outils par famille, avec recherche ;
 * - un outil = une adresse (tools.html#password) et un module chargé à la demande ;
 * - barre des outils, fil d'Ariane et « outil suivant » pour circuler sans revenir à la liste ;
 * - langue et thème partagés avec le portfolio.
 */
import { addStrings, applyI18n, getLang, setLang, t, tn } from './lib/i18n.js';
import { h, icon, clear, copyText } from './lib/dom.js';

const GROUPS = ['everyone', 'sites', 'tech'];
const TOOLS = [
  { id: 'password', group: 'everyone', icon: 'shield', module: './ui/password.js', words: 'mot de passe mdp password robustesse solidite strength fuite leak pwned piratage hack' },
  { id: 'generator', group: 'everyone', icon: 'key', module: './ui/generator.js', words: 'mot de passe password phrase passphrase pin code aleatoire random creer generate' },
  { id: 'photo', group: 'everyone', icon: 'image', module: './ui/photo.js', words: 'photo image exif gps metadonnees metadata lieu localisation nettoyer clean vie privee privacy document pdf word excel powerpoint docx xlsx pptx odt auteur author commentaires revisions' },
  { id: 'link', group: 'everyone', icon: 'link', module: './ui/link.js', words: 'lien link url adresse arnaque phishing hameconnage raccourci redirection verifier safe sur site faux imitation' },
  { id: 'secret', group: 'everyone', icon: 'send', module: './ui/secret.js', words: 'secret envoyer send mot de passe code confidentiel message usage unique lien ephemere one time' },
  { id: 'encrypt', group: 'everyone', icon: 'lock', module: './ui/encrypt.js', words: 'chiffrer chiffrement crypter encrypt decrypt dechiffrer proteger fichier message mot de passe secret aes confidentiel envoyer' },
  { id: 'qr', group: 'everyone', icon: 'qr', module: './ui/qr.js', words: 'qr code qrcode wifi lien link url scanner scan lire read creer contact arnaque phishing' },
  { id: 'exposure', group: 'everyone', icon: 'user', module: './ui/exposure.js', words: 'vie privee privacy empreinte fingerprint navigateur browser ip adresse pistage tracking que sait ce site de moi appareil ecran fuseau permissions cookies' },
  { id: 'quiz', group: 'everyone', icon: 'quiz', module: './ui/quiz.js', words: 'questionnaire quiz bilan test securite security habitudes score conseils priorites checkup auto-evaluation' },
  { id: 'sitecheck', group: 'sites', icon: 'globe', module: './ui/sitecheck.js', words: 'site web website securite security https hsts csp cookies en-tetes headers bilan audit protection entreprise pme' },
  { id: 'spoof', group: 'sites', icon: 'shield', module: './ui/spoof.js', words: 'spf dkim dmarc domaine domain usurpation spoofing phishing email e-mail expediteur sender dns mx entreprise association' },
  { id: 'mailheaders', group: 'sites', icon: 'mail', module: './ui/mailheaders.js', words: 'email e-mail courriel en-tetes headers expediteur spf dkim dmarc hameconnage phishing usurpation spoofing provenance received' },
  { id: 'jwt', group: 'tech', icon: 'key', module: './ui/jwt.js', words: 'jwt jeton token json web token bearer signature hs256 rs256 claims exp decoder decode verifier verify api oauth' },
  { id: 'hash', group: 'tech', icon: 'fingerprint', module: './ui/hash.js', words: 'empreinte hash hachage sha256 sha1 sha512 md5 crc32 hmac checksum somme controle integrite verifier telechargement fichier' },
  { id: 'cvss', group: 'tech', icon: 'gauge', module: './ui/cvss.js', words: 'cvss score vulnerabilite vulnerability gravite severity vecteur vector cve nvd priorisation 3.1 4.0' },
  { id: 'subnet', group: 'tech', icon: 'grid', module: './ui/subnet.js', words: 'sous-reseau subnet cidr masque mask ip ipv4 ipv6 reseau network diffusion broadcast hotes hosts vlsm wildcard' },
  { id: 'modbus', group: 'tech', icon: 'plc', module: './ui/modbus.js', words: 'modbus trame frame automate plc scada ics ot industriel registre register bobine coil crc tcp rtu ascii decoder' },
  { id: 'workshop', group: 'tech', icon: 'tools', module: './ui/workshop.js', words: 'atelier testeur qa base64 url hex json regex expression reguliere diff comparer dates epoch timestamp uuid lorem donnees de test valeurs limites encoder decoder' }
];

addStrings({
  en: {
    skip: 'Skip to content', backToSite: 'Portfolio', brand: 'Toolbox', eyebrow: 'Free tools',
    navProjects: 'Projects', navExperience: 'Experience', navContact: 'Contact',
    homeTitle: 'Toolbox',
    homeLead: 'Simple tools to protect your accounts, your photos and your data. No sign-up, no ads.',
    privacy: 'Everything runs in your browser. What you type or load here is not sent to any server. When a tool needs the network, it says so first and asks you.',
    allTools: 'All tools', open: 'Open', copied: 'Copied', searchPh: 'Search a tool', noResult: 'No tool matches this search.',
    'count.one': '{n} tool', 'count.other': '{n} tools',
    share: 'Copy the link of this tool', prevTool: 'Previous tool', nextTool: 'Next tool', backTools: 'Back to the toolbox',
    footMade: 'Built by Taobata Simporé.', footCode: 'The code of these tools was written for this site.',
    footPortfolio: 'Back to the portfolio', footSource: 'Read the source code', footContact: 'Contact',
    'group.everyone': 'Everyday life', 'group.sites': 'For websites and businesses', 'group.tech': 'For technical people',
    'tool.password.title': 'Is my password strong?', 'tool.password.short': 'Password',
    'tool.password.desc': 'See how long an attacker would need to guess it, and check it against known leaks.',
    'tool.generator.title': 'Password generator', 'tool.generator.short': 'Generator',
    'tool.generator.desc': 'Strong passwords and easy-to-remember passphrases, drawn with a secure random source.',
    'tool.photo.title': 'What does my photo or document reveal?', 'tool.photo.short': 'Photo & document',
    'tool.photo.desc': 'Show the hidden data in a photo or a document (place, author, deleted text, hidden sheets), read its content and get a clean copy.',
    'tool.qr.title': 'Safe QR code', 'tool.qr.short': 'QR code',
    'tool.qr.desc': 'Create a QR code, or read one and check its link before you open it.',
    'tool.link.title': 'Is this link safe?', 'tool.link.short': 'Safe link',
    'tool.link.desc': 'Paste a link or a message: see the real site it leads to and the signs of a scam, without opening it.',
    'tool.secret.title': 'Send a secret', 'tool.secret.short': 'Send a secret',
    'tool.secret.desc': 'A password or a note, encrypted in your browser, readable once through a link, then erased.',
    'tool.encrypt.title': 'Encrypt a file or a message', 'tool.encrypt.short': 'Encrypt',
    'tool.encrypt.desc': 'Protect a file or a message with a password before sending it. Only the password opens it.',
    'tool.exposure.title': 'What does this site know about me?', 'tool.exposure.short': 'What a site knows',
    'tool.exposure.desc': 'See what any website learns about you the moment you open a page, and how to show less.',
    'tool.quiz.title': 'Where do I stand on security?', 'tool.quiz.short': 'Check-up',
    'tool.quiz.desc': 'Twenty-one quick questions about your habits, a score, and your three priorities. Nothing leaves your browser.',
    'tool.sitecheck.title': 'Is my website well protected?', 'tool.sitecheck.short': 'Website check',
    'tool.sitecheck.desc': 'Enter the address of a site: encryption, protection headers, cookies and information leaks, explained in plain words with what to fix first.',
    'tool.spoof.title': 'Can someone send e-mails in my domain’s name?', 'tool.spoof.short': 'Domain spoofing',
    'tool.spoof.desc': 'Check the SPF, DKIM and DMARC records of your domain and get the exact records to publish.',
    'tool.mailheaders.title': 'Where does this e-mail really come from?', 'tool.mailheaders.short': 'E-mail headers',
    'tool.mailheaders.desc': 'Paste the headers of an e-mail: the real sender, the servers it went through, and whether the domain vouches for it.',
    'tool.jwt.title': 'What is inside this JWT token?', 'tool.jwt.short': 'JWT token',
    'tool.jwt.desc': 'Read a token, see its claims and expiry, spot weaknesses, and verify its signature with a secret or a public key. Nothing leaves your browser.',
    'tool.hash.title': 'Fingerprint of a file or a text', 'tool.hash.short': 'Fingerprints',
    'tool.hash.desc': 'SHA-256, SHA-1, MD5 and more: check that a download is intact or that a document has not changed.',
    'tool.cvss.title': 'Calculate a CVSS score', 'tool.cvss.short': 'CVSS score',
    'tool.cvss.desc': 'Pick the metrics of a vulnerability and get its CVSS v3.1 or v4.0 score and vector string, each metric explained.',
    'tool.subnet.title': 'Subnet calculator', 'tool.subnet.short': 'Subnets',
    'tool.subnet.desc': 'Network, broadcast, usable range and number of hosts for an IPv4 or IPv6 prefix, with splitting and a mask table.',
    'tool.modbus.title': 'Read a Modbus frame', 'tool.modbus.short': 'Modbus',
    'tool.modbus.desc': 'Paste the bytes of a captured frame (TCP, RTU or ASCII): every field named, the checksum verified, and what the master or the slave meant, in plain words.',
    'tool.workshop.title': 'Tester’s workshop', 'tool.workshop.short': 'Workshop',
    'tool.workshop.desc': 'Encode and decode, format JSON, test regular expressions, compare two texts, convert dates and generate test data, all in your browser.',
    themeLight: 'Switch to light theme', themeDark: 'Switch to dark theme', langSwitch: 'Passer en français',
    loadError: 'This tool could not be loaded. Check your connection and reload the page.',
    pageTitle: 'Toolbox | Taobata Simporé'
  },
  fr: {
    skip: 'Aller au contenu', backToSite: 'Portfolio', brand: 'Boîte à outils', eyebrow: 'Outils gratuits',
    navProjects: 'Projets', navExperience: 'Expérience', navContact: 'Contact',
    homeTitle: 'Boîte à outils',
    homeLead: 'Des outils simples pour protéger vos comptes, vos photos et vos données. Sans inscription, sans publicité.',
    privacy: 'Tout se passe dans votre navigateur. Ce que vous tapez ou chargez ici n’est envoyé à aucun serveur. Quand un outil a besoin du réseau, il le dit avant et vous demande votre accord.',
    allTools: 'Tous les outils', open: 'Ouvrir', copied: 'Copié', searchPh: 'Chercher un outil', noResult: 'Aucun outil ne correspond à cette recherche.',
    'count.one': '{n} outil', 'count.other': '{n} outils',
    share: 'Copier le lien de cet outil', prevTool: 'Outil précédent', nextTool: 'Outil suivant', backTools: 'Retour à la boîte à outils',
    footMade: 'Conçu par Taobata Simporé.', footCode: 'Le code de ces outils a été écrit pour ce site.',
    footPortfolio: 'Retour au portfolio', footSource: 'Lire le code source', footContact: 'Contact',
    'group.everyone': 'Au quotidien', 'group.sites': 'Pour les sites et les entreprises', 'group.tech': 'Pour les techniciens',
    'tool.password.title': 'Mon mot de passe est-il solide ?', 'tool.password.short': 'Mot de passe',
    'tool.password.desc': 'Voyez combien de temps il faudrait à un attaquant pour le deviner, et cherchez-le dans les fuites connues.',
    'tool.generator.title': 'Générateur de mots de passe', 'tool.generator.short': 'Générateur',
    'tool.generator.desc': 'Des mots de passe solides et des phrases de passe faciles à retenir, tirés avec un hasard sûr.',
    'tool.photo.title': 'Que révèle ma photo ou mon document ?', 'tool.photo.short': 'Photo & document',
    'tool.photo.desc': 'Affichez les données cachées d’une photo ou d’un document (lieu, auteur, texte supprimé, feuilles masquées), lisez son contenu et récupérez une copie nettoyée.',
    'tool.qr.title': 'QR code sûr', 'tool.qr.short': 'QR code',
    'tool.qr.desc': 'Créez un QR code, ou lisez-en un et vérifiez son lien avant de l’ouvrir.',
    'tool.link.title': 'Ce lien est-il sûr ?', 'tool.link.short': 'Lien sûr',
    'tool.link.desc': 'Collez un lien ou un message : voyez le vrai site où il mène et les signes d’arnaque, sans l’ouvrir.',
    'tool.secret.title': 'Envoyer un secret', 'tool.secret.short': 'Envoyer un secret',
    'tool.secret.desc': 'Un mot de passe ou une note, chiffrés dans votre navigateur, lisibles une fois par un lien, puis effacés.',
    'tool.encrypt.title': 'Chiffrer un fichier ou un message', 'tool.encrypt.short': 'Chiffrer',
    'tool.encrypt.desc': 'Protégez un fichier ou un message par un mot de passe avant de l’envoyer. Seul le mot de passe l’ouvre.',
    'tool.exposure.title': 'Que sait ce site de moi ?', 'tool.exposure.short': 'Ce qu’un site sait',
    'tool.exposure.desc': 'Voyez ce que n’importe quel site apprend sur vous dès l’ouverture d’une page, et comment en montrer moins.',
    'tool.quiz.title': 'Où en suis-je côté sécurité ?', 'tool.quiz.short': 'Bilan',
    'tool.quiz.desc': 'Vingt et une questions rapides sur vos habitudes, un score et vos trois priorités. Rien ne quitte votre navigateur.',
    'tool.sitecheck.title': 'Mon site est-il bien protégé ?', 'tool.sitecheck.short': 'Bilan du site',
    'tool.sitecheck.desc': 'Entrez l’adresse d’un site : chiffrement, en-têtes de protection, cookies et fuites d’information, expliqués simplement avec ce qu’il faut corriger d’abord.',
    'tool.spoof.title': 'Peut-on envoyer des e-mails au nom de mon domaine ?', 'tool.spoof.short': 'Usurpation de domaine',
    'tool.spoof.desc': 'Vérifiez les enregistrements SPF, DKIM et DMARC de votre domaine et obtenez les enregistrements exacts à publier.',
    'tool.mailheaders.title': 'D’où vient vraiment cet e-mail ?', 'tool.mailheaders.short': 'En-têtes d’e-mail',
    'tool.mailheaders.desc': 'Collez les en-têtes d’un e-mail : le vrai expéditeur, les serveurs traversés, et si le domaine s’en porte garant.',
    'tool.jwt.title': 'Que contient ce jeton JWT ?', 'tool.jwt.short': 'Jeton JWT',
    'tool.jwt.desc': 'Lisez un jeton, ses informations et son expiration, repérez les faiblesses et vérifiez sa signature avec un secret ou une clé publique. Rien ne quitte votre navigateur.',
    'tool.hash.title': 'Empreinte d’un fichier ou d’un texte', 'tool.hash.short': 'Empreintes',
    'tool.hash.desc': 'SHA-256, SHA-1, MD5 et plus : vérifiez qu’un téléchargement est intact ou qu’un document n’a pas changé.',
    'tool.cvss.title': 'Calculer un score CVSS', 'tool.cvss.short': 'Score CVSS',
    'tool.cvss.desc': 'Choisissez les métriques d’une vulnérabilité et obtenez son score et son vecteur CVSS v3.1 ou v4.0, chaque métrique expliquée.',
    'tool.subnet.title': 'Calculer un sous-réseau', 'tool.subnet.short': 'Sous-réseaux',
    'tool.subnet.desc': 'Réseau, diffusion, plage utilisable et nombre d’hôtes d’un préfixe IPv4 ou IPv6, avec découpage et table des masques.',
    'tool.modbus.title': 'Lire une trame Modbus', 'tool.modbus.short': 'Modbus',
    'tool.modbus.desc': 'Collez les octets d’une trame capturée (TCP, RTU ou ASCII) : chaque champ nommé, la somme de contrôle vérifiée, et ce que le maître ou l’esclave a voulu dire, en clair.',
    'tool.workshop.title': 'Atelier du testeur', 'tool.workshop.short': 'Atelier',
    'tool.workshop.desc': 'Encoder et décoder, mettre en forme du JSON, tester des expressions régulières, comparer deux textes, convertir des dates et générer des données d’essai, dans votre navigateur.',
    themeLight: 'Passer au thème clair', themeDark: 'Passer au thème sombre', langSwitch: 'Switch to English',
    loadError: 'Cet outil n’a pas pu être chargé. Vérifiez votre connexion et rechargez la page.',
    pageTitle: 'Boîte à outils | Taobata Simporé'
  }
});

const $ = id => document.getElementById(id);
const viewHome = $('viewHome'), viewTool = $('viewTool'), toolRoot = $('toolRoot'), rail = $('rail');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
let current = null;       // { tool, instance } une fois l'outil monté
let activeTool = null;    // outil affiché (même pendant son chargement)
let navToken = 0;

/* ---------- apparition des blocs à l'arrivée dans l'écran ---------- */
const revealer = 'IntersectionObserver' in window && !reduceMotion
  ? new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); }
  }, { rootMargin: '0px 0px -6% 0px' })
  : null;
function reveal(elements) {
  elements.forEach((el, i) => {
    if (!revealer) return;
    el.classList.add('tb-reveal');
    el.style.setProperty('--delay', Math.min(i, 6) * 0.06 + 's');
    revealer.observe(el);
  });
}

/* ---------- cartes : inclinaison douce (4°) et reflet qui suit le pointeur, comme sur le portfolio ---------- */
function tilt(card) {
  if (!canHover || reduceMotion) return;
  card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    card.style.transform = `rotateX(${((0.5 - y) * 8).toFixed(2)}deg) rotateY(${((x - 0.5) * 8).toFixed(2)}deg)`;
    card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
    card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
  });
  card.addEventListener('pointerleave', () => { card.style.transform = ''; });
}

/* ---------- accueil ---------- */
function renderHome() {
  const groups = $('groups');
  clear(groups);
  for (const g of GROUPS) {
    const tools = TOOLS.filter(x => x.group === g);
    if (!tools.length) continue;
    const cards = tools.map(tool => {
      const card = h('a', { class: 'tb-card', href: '#' + tool.id, 'data-tool': tool.id },
        h('span', { class: 'tb-glare' }),
        icon(tool.icon, 28),
        h('h3', { i18n: `tool.${tool.id}.title` }),
        h('p', { i18n: `tool.${tool.id}.desc` }),
        h('span', { class: 'tb-go' }, h('span', { i18n: 'open' }), icon('arrow', 14)));
      tilt(card);
      return card;
    });
    const section = h('section', { class: 'tb-group', 'data-group': g },
      h('h2', null, h('span', { i18n: 'group.' + g }), h('small', { 'data-count': tools.length, text: tn('count', tools.length) })),
      h('div', { class: 'tb-grid' }, cards));
    groups.append(section);
    reveal(cards);
  }
  clear($('heroArt'), TOOLS.slice(0, 4).map(tool => icon(tool.icon, 50, true)));
  $('heroArt').classList.add('grid4');
  filter();
}
function filter() {
  const q = plain($('search').value.trim());
  let shown = 0;
  for (const tool of TOOLS) {
    const card = document.querySelector(`.tb-card[data-tool="${tool.id}"]`);
    if (!card) continue;
    const hay = plain([tool.words, t(`tool.${tool.id}.title`), t(`tool.${tool.id}.desc`), tool.id].join(' '));
    const match = !q || q.split(/\s+/).every(word => hay.includes(word));
    card.hidden = !match;
    if (match) { shown++; if (q) card.classList.add('in'); }
  }
  document.querySelectorAll('.tb-group').forEach(g => { g.hidden = !g.querySelector('.tb-card:not([hidden])'); });
  $('noResult').hidden = shown > 0;
}
$('search').addEventListener('input', filter);
$('search').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const first = document.querySelector('.tb-card:not([hidden])');
  if (first) location.hash = first.getAttribute('href');
});
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
  if (e.key === '/' && !typing && !viewHome.hidden) { e.preventDefault(); $('search').focus(); }
});

/* ---------- barre des outils, fil d'Ariane, outil suivant ---------- */
function paintRail(tool) {
  clear(rail,
    h('a', { href: 'tools.html', 'data-home': '1' }, icon('grid', 16), h('span', { i18n: 'allTools' })),
    h('span', { class: 'tb-railsep', 'aria-hidden': 'true' }),
    TOOLS.map(x => h('a', { href: '#' + x.id, 'aria-current': x.id === tool.id ? 'page' : null }, icon(x.icon, 16), h('span', { i18n: `tool.${x.id}.short` }))));
  rail.setAttribute('aria-label', t('allTools'));
  const active = rail.querySelector('[aria-current="page"]');
  if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function paintPager(tool) {
  const i = TOOLS.indexOf(tool), prev = TOOLS[i - 1], next = TOOLS[i + 1];
  const link = (x, cls, label) => h('a', { href: '#' + x.id, class: cls }, h('small', { i18n: label }), h('strong', { i18n: `tool.${x.id}.title` }));
  clear($('pager'), prev ? link(prev, 'prev', 'prevTool') : null, next ? link(next, 'next', 'nextTool') : null,
    h('a', { href: 'tools.html', class: 'all', 'data-home': '1' }, h('small', { i18n: 'backTools' }), h('strong', { i18n: 'brand' })));
  const back = $('backBtn');
  if (back) clear(back, icon('arrowLeft', 15), h('span', { i18n: 'backTools' }));
}
function setToolHead(tool) {
  for (const [id, key] of [['toolTitle', 'title'], ['toolLead', 'desc'], ['crumbTool', 'short']]) {
    $(id).dataset.i18n = `tool.${tool.id}.${key}`;
    $(id).textContent = t(`tool.${tool.id}.${key}`);
  }
  clear($('toolArt'), icon(tool.icon, 104, true), h('span', { class: 'tb-artcap', text: '// ' + tool.id.toUpperCase() + '.TOOL' }));
  clear($('shareBtn'), icon('link', 15), h('span', { i18n: 'share' }));
  document.title = t(`tool.${tool.id}.title`) + ' | ' + t('brand');
}
/* lien de l'outil seul, sans ses paramètres (un lien de secret, par exemple, ne doit pas partir d'ici) */
$('shareBtn').addEventListener('click', () => copyText(location.href.replace(/#.*$/, '') + (activeTool ? '#' + activeTool.id : '')));

function progress(on) {
  const bar = $('progress');
  bar.classList.remove('on', 'done');
  if (on) { void bar.offsetWidth; bar.classList.add('on'); } else bar.classList.add('done');
}

/** Change de vue avec un fondu quand le navigateur le permet. */
function swap(update) {
  if (document.startViewTransition && !reduceMotion) return document.startViewTransition(update).updateCallbackDone.catch(() => {});
  update();
  return Promise.resolve();
}

/* ---------- navigation ---------- */
async function route() {
  /* #<outil> ou #<outil>/<paramètres> (ex. #secret/<id>/<clé>) : la suite est transmise à l'outil */
  const [id, ...rest] = decodeURIComponent(location.hash.replace(/^#/, '')).split('/');
  const params = rest.join('/');
  const tool = TOOLS.find(x => x.id === id) || null;
  const token = ++navToken;
  if (current && current.instance && current.instance.destroy) current.instance.destroy();
  current = null;
  activeTool = tool;
  await swap(() => {
    clear(toolRoot);
    document.body.dataset.view = tool ? tool.id : 'home';
    viewHome.hidden = !!tool; viewTool.hidden = !tool; rail.hidden = !tool;
    if (tool) { setToolHead(tool); paintRail(tool); paintPager(tool); } else document.title = t('pageTitle');
    window.scrollTo(0, 0);
  });
  if (!tool || token !== navToken) return;
  progress(true);
  try {
    const mod = await import(tool.module);
    if (token !== navToken) return;                 // l'utilisateur est déjà parti ailleurs
    if (mod.strings) addStrings(mod.strings);
    const instance = await mod.mount(toolRoot, params);
    if (token !== navToken) { if (instance && instance.destroy) instance.destroy(); return; }
    current = { tool, instance };
    reveal(Array.from(toolRoot.children));
    $('toolTitle').focus({ preventScroll: true });
  } catch (err) {
    console.error(err);
    if (token === navToken) clear(toolRoot, h('p', { class: 'tb-note bad', i18n: 'loadError' }));
  } finally {
    if (token === navToken) progress(false);
  }
}
function goHome(e) {
  e.preventDefault();
  if (!location.hash) return;
  history.pushState(null, '', location.pathname + location.search);
  route();
}
$('crumb').addEventListener('click', goHome);
$('brandLink').addEventListener('click', goHome);
rail.addEventListener('click', e => { if (e.target.closest('a[data-home]')) goHome(e); });
$('backBtn').addEventListener('click', goHome);
$('pager').addEventListener('click', e => { if (e.target.closest('a[data-home]')) goHome(e); });

/* ---------- thème et langue ---------- */
function paintTheme() {
  const dark = document.documentElement.getAttribute('data-theme') !== 'light';
  const btn = $('themeBtn');
  clear(btn, icon(dark ? 'sun' : 'moon', 17));
  btn.setAttribute('aria-label', t(dark ? 'themeLight' : 'themeDark'));
}
$('themeBtn').addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('theme', next); } catch (e) { /* stockage indisponible */ }
  paintTheme();
});
function paintLang() {
  const btn = $('langBtn');
  btn.textContent = getLang() === 'fr' ? 'EN' : 'FR';
  btn.setAttribute('aria-label', t('langSwitch'));
  document.title = activeTool ? t(`tool.${activeTool.id}.title`) + ' | ' + t('brand') : t('pageTitle');
  document.querySelectorAll('[data-count]').forEach(el => { el.textContent = tn('count', Number(el.dataset.count)); });
  rail.setAttribute('aria-label', t('allTools'));
  paintTheme();
  filter();
}
$('langBtn').addEventListener('click', () => {
  setLang(getLang() === 'fr' ? 'en' : 'fr');
  paintLang();
  if (current && current.instance && current.instance.refresh) current.instance.refresh();
});

/* ---------- pluie de caractères des bandeaux (même idée que l'accueil du portfolio, en plus discret) ---------- */
function startRain() {
  if (reduceMotion) return;
  const canvases = Array.from(document.querySelectorAll('.tb-rain'));
  const alphabet = 'アカサタナハマヤラワ0123456789ABCDEF<>/{}[]#$%&=+*';
  const font = 13, drops = new Map(), visible = new Set();
  const watcher = new IntersectionObserver(entries => { for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target); });
  canvases.forEach(c => watcher.observe(c));
  function fit(c) {
    const w = c.clientWidth, hgt = c.clientHeight;
    if (c.width === w && c.height === hgt && drops.has(c)) return;
    c.width = w; c.height = hgt;
    drops.set(c, Array.from({ length: Math.ceil(w / font) }, () => Math.floor(Math.random() * (hgt / font))));
  }
  function draw() {
    for (const c of canvases) {
      if (!visible.has(c) || !c.clientWidth) continue;
      fit(c);
      const ctx = c.getContext('2d'), list = drops.get(c);
      ctx.globalCompositeOperation = 'destination-out';      // efface peu à peu sans masquer l'image du bandeau
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(79, 195, 247, 0.16)';
      ctx.font = font + 'px monospace';
      for (let i = 0; i < list.length; i++) {
        ctx.fillText(alphabet.charAt(Math.floor(Math.random() * alphabet.length)), i * font, list[i] * font);
        if (list[i] * font > c.height && Math.random() > 0.972) list[i] = 0;
        list[i]++;
      }
    }
  }
  let timer = null;
  const start = () => { if (!timer && !document.hidden) timer = setInterval(draw, 260); };
  const stop = () => { clearInterval(timer); timer = null; };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
}

renderHome();
applyI18n(document);
paintLang();
window.addEventListener('hashchange', route);
route();
startRain();
