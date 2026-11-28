/* Outil : « Que sait ce site de moi ? » : ce qu'un site apprend sur vous dès l'ouverture d'une page. */
import { collect, overallLevel, fingerprintInput, sha256Hex, FONT_CANDIDATES, SERVER_ENDPOINT } from '../lib/exposure.js';
import { fn, hasServer } from '../lib/api.js';
import { t, fmt, getLang } from '../lib/i18n.js';
import { h, icon, clear, copyText } from '../lib/dom.js';

export const strings = {
  en: {
    'ex.intro': 'Every site you open learns these things about you before you click anything. Nothing here is sent anywhere: your browser reads these values and shows them on this page.',
    'ex.copy': 'Copy this report', 'ex.reload': 'Read everything again', 'ex.reading': 'Reading your browser…',
    'ex.level.ok': 'This site learns little about you.', 'ex.level.warn': 'Some of this makes you recognisable from one visit to the next.', 'ex.level.bad': 'Some settings expose you more than necessary.',
    'ex.reveal': 'What it reveals', 'ex.advice': 'What you can do',
    'ex.s.device': 'Your device and browser', 'ex.s.locale': 'Language, time zone, time', 'ex.s.network': 'Your connection', 'ex.s.origin': 'Where you come from',
    'ex.s.privacy': 'Your privacy settings', 'ex.s.fingerprint': 'Your fingerprint', 'ex.s.ip': 'Your IP address and location',
    'ex.rev.device': 'The model of your device, its screen and its graphics card narrow down who you are, and show how expensive your equipment is.',
    'ex.rev.locale': 'Your language and time zone give away the country you are in, often more precisely than the IP address.',
    'ex.rev.network': 'The type of connection tells a site whether you are on mobile data or Wi-Fi, and how fast it can push content to you.',
    'ex.rev.origin': 'The site knows which page sent you here, and the tracking parameters in the address can link your visit to an advert or an e-mail you clicked.',
    'ex.rev.privacy': 'These settings say what the site may store or access. "Do Not Track" is only a wish that most sites ignore.',
    'ex.rev.fingerprint': 'Combined, these traits make an identifier that stays the same from one visit to the next, even without cookies and in private mode. The more traits, the more unique you are.',
    'ex.rev.ip': 'Every site you visit sees your IP address. It reveals your internet provider and your approximate city, and lets a site recognise you between visits.',
    'ex.adv.device': 'Not much to change here: a common browser on a common system blends into the crowd. Firefox and Brave give a less detailed graphics card name.',
    'ex.adv.locale': 'Normal and useful. Just know that a VPN does not hide it: the time zone of your browser still shows where you really are.',
    'ex.adv.network': 'Nothing to do. Only some browsers expose these values.',
    'ex.adv.origin': 'Remove "utm_" and "fbclid" parameters before sharing a link. Firefox and Brave strip some of them automatically.',
    'ex.adv.privacy': 'Turn on Global Privacy Control if your browser offers it, and revoke permissions you no longer use in the site settings (the padlock in the address bar).',
    'ex.adv.fingerprint': 'Firefox (strict mode), Brave and the Tor Browser blur or standardise these traits. Blocking third-party cookies does not stop fingerprinting.',
    'ex.adv.ip': 'A VPN or the Tor Browser replaces your IP address with theirs. Mobile data gives a different address from your home Wi-Fi.',
    'ex.i.browser': 'Browser', 'ex.i.os': 'System', 'ex.i.kind': 'Device', 'ex.i.screen': 'Screen', 'ex.i.window': 'Window', 'ex.i.touch': 'Touch screen',
    'ex.i.cores': 'Processor cores', 'ex.i.memory': 'Memory', 'ex.i.gpu': 'Graphics card', 'ex.i.battery': 'Battery',
    'ex.i.language': 'Language', 'ex.i.timezone': 'Time zone', 'ex.i.localTime': 'Local time', 'ex.i.dateFormat': 'Date format', 'ex.i.numberFormat': 'Number format',
    'ex.i.connType': 'Connection', 'ex.i.downlink': 'Estimated speed', 'ex.i.rtt': 'Latency', 'ex.i.saveData': 'Data saver', 'ex.i.online': 'Online',
    'ex.i.referrer': 'Previous page', 'ex.i.history': 'Tab history', 'ex.i.params': 'Address parameters', 'ex.i.tracking': 'Tracking parameters',
    'ex.i.dnt': 'Do Not Track', 'ex.i.gpc': 'Global Privacy Control', 'ex.i.cookies': 'Cookies allowed', 'ex.i.storage': 'Storage', 'ex.i.private': 'Private browsing',
    'ex.p.camera': 'Camera', 'ex.p.microphone': 'Microphone', 'ex.p.geolocation': 'Location', 'ex.p.notifications': 'Notifications', 'ex.p.clipboard-read': 'Read the clipboard',
    'ex.i.fingerprint': 'Fingerprint', 'ex.i.fonts': 'Fonts detected', 'ex.i.canvas': 'Drawing signature', 'ex.i.traits': 'Traits combined',
    'ex.i.ip': 'IP address', 'ex.i.isp': 'Provider', 'ex.i.place': 'Approximate location', 'ex.i.headers': 'Headers sent',
    'ex.i.inApp': 'Opened inside an app', 'ex.v.inApp': 'yes, in the built-in browser of {app}: the app can follow what you do on this page', 'ex.v.inAppUnknown': 'yes, in the built-in browser of an app: the app can follow what you do on this page',
    'ex.i.webglPrint': 'Graphics signature (WebGL)', 'ex.i.audioPrint': 'Sound signature',
    'ex.i.model': 'Exact model', 'ex.i.osExact': 'Exact system version', 'ex.i.arch': 'Processor type', 'ex.i.theme': 'Display theme', 'ex.i.access': 'Accessibility settings',
    'ex.i.media': 'Cameras and microphones', 'ex.i.voices': 'Speech voices installed', 'ex.i.webrtc': 'Local network address (WebRTC)', 'ex.i.range': 'Address block', 'ex.i.city': 'City',
    'ex.v.dark': 'dark', 'ex.v.light': 'light', 'ex.v.none': 'none detected', 'ex.v.reducedMotion': 'reduced animations', 'ex.v.moreContrast': 'increased contrast', 'ex.v.forcedColors': 'forced colours',
    'ex.v.media': '{cameras} camera(s), {mics} microphone(s), {speakers} speaker output(s), counted without asking for permission',
    'ex.v.webrtcOff': 'not available in this browser', 'ex.v.webrtcLeak': 'visible: {list}', 'ex.v.webrtcMasked': 'hidden by the browser behind a random name', 'ex.v.webrtcNone': 'nothing visible',
    'ex.v.ispAsk': 'not looked up yet (button below)', 'ex.v.ispUnknown': 'not found in the public registry',
    'ex.v.cityNote': 'not looked up here. Sites buy it from location databases, usually right to the nearest city',
    'ex.ipLookup': 'Find my provider', 'ex.ipLooking': 'Asking the registry...',
    'ex.ipLookupHelp': 'To find your provider, the toolbox server sends your IP address to the public registry of IP addresses (RDAP), like any site could do. Nothing is stored.',
    'ex.v.yes': 'yes', 'ex.v.no': 'no', 'ex.v.on': 'on', 'ex.v.off': 'off', 'ex.v.mobile': 'phone or tablet', 'ex.v.desktop': 'computer',
    'ex.v.screen': '{w} × {h} pixels, density {dpr}, {depth} bits', 'ex.v.touchPoints': 'yes ({n} touch points)', 'ex.v.gb': 'about {n} GB', 'ex.v.percent': '{n} %',
    'ex.v.charging': 'charging', 'ex.v.notCharging': 'on battery', 'ex.v.mbps': 'about {n} Mb/s', 'ex.v.ms': '{n} ms', 'ex.v.notExposed': 'not exposed by this browser',
    'ex.v.noReferrer': 'none (typed address, bookmark, or hidden by the previous site)', 'ex.v.pages': '{n} pages in this tab',
    'ex.v.storage': '{quota} MB available for this site, {usage} KB used', 'ex.v.privateUnknown': 'cannot be detected reliably by a site',
    'ex.v.perm.granted': 'granted', 'ex.v.perm.denied': 'denied', 'ex.v.perm.prompt': 'will be asked',
    'ex.v.fonts': '{n} of the {total} tested', 'ex.v.ipSoon': 'will be shown here soon (needs a small server function)', 'ex.v.ipError': 'could not be read',
    'ex.fp.help': 'The first characters of a signature computed from your device traits. It stays the same from one visit to the next; it changes if you change browser, screen or installed fonts.',
    'ex.report': 'What this site knows about me',
    'ex.how': 'How it works', 'ex.how1': 'The values come from the standard functions that any web page can call: navigator, screen, Intl, the permissions API, a canvas drawing and font measurements.',
    'ex.how2': 'No permission is ever requested: the tool only reads the state of permissions already given to this site.',
    'ex.how3': 'The fingerprint is a SHA-256 hash computed on your device. It is not stored and not sent.'
  },
  fr: {
    'ex.intro': 'Chaque site que vous ouvrez apprend ces choses sur vous avant le moindre clic. Rien de ce qui est affiché ne quitte votre appareil : ces valeurs sont lues par votre navigateur et affichées ici.',
    'ex.copy': 'Copier ce bilan', 'ex.reload': 'Tout relire', 'ex.reading': 'Lecture de votre navigateur…',
    'ex.level.ok': 'Ce site apprend peu de choses sur vous.', 'ex.level.warn': 'Certains de ces éléments vous rendent reconnaissable d’une visite à l’autre.', 'ex.level.bad': 'Certains réglages vous exposent plus que nécessaire.',
    'ex.reveal': 'Ce que ça révèle', 'ex.advice': 'Ce que vous pouvez faire',
    'ex.s.device': 'Votre appareil et votre navigateur', 'ex.s.locale': 'Langue, fuseau horaire, heure', 'ex.s.network': 'Votre connexion', 'ex.s.origin': 'D’où vous venez',
    'ex.s.privacy': 'Vos réglages de vie privée', 'ex.s.fingerprint': 'Votre empreinte', 'ex.s.ip': 'Votre adresse IP et votre position',
    'ex.rev.device': 'Le modèle de votre appareil, son écran et sa carte graphique réduisent le cercle des personnes possibles, et montrent le prix de votre équipement.',
    'ex.rev.locale': 'Votre langue et votre fuseau horaire trahissent le pays où vous êtes, souvent plus précisément que l’adresse IP.',
    'ex.rev.network': 'Le type de connexion dit au site si vous êtes en données mobiles ou en Wi-Fi, et à quelle vitesse il peut vous envoyer du contenu.',
    'ex.rev.origin': 'Le site sait quelle page vous a envoyé ici, et les paramètres de pistage de l’adresse relient votre visite à une publicité ou à un e-mail que vous avez cliqué.',
    'ex.rev.privacy': 'Ces réglages disent ce que le site peut stocker ou utiliser. « Do Not Track » n’est qu’un souhait que la plupart des sites ignorent.',
    'ex.rev.fingerprint': 'Combinés, ces traits forment un identifiant qui reste le même d’une visite à l’autre, même sans cookies et en navigation privée. Plus il y a de traits, plus vous êtes unique.',
    'ex.rev.ip': 'Chaque site visité voit votre adresse IP. Elle révèle votre opérateur et votre ville approximative, et permet de vous reconnaître d’une visite à l’autre.',
    'ex.adv.device': 'Peu de choses à changer : un navigateur courant sur un système courant se fond dans la masse. Firefox et Brave donnent un nom de carte graphique moins précis.',
    'ex.adv.locale': 'Normal et utile. Sachez seulement qu’un VPN ne le cache pas : le fuseau horaire de votre navigateur montre toujours où vous êtes vraiment.',
    'ex.adv.network': 'Rien à faire. Seuls certains navigateurs exposent ces valeurs.',
    'ex.adv.origin': 'Retirez les paramètres « utm_ » et « fbclid » avant de partager un lien. Firefox et Brave en suppriment certains automatiquement.',
    'ex.adv.privacy': 'Activez Global Privacy Control si votre navigateur le propose, et retirez les permissions que vous n’utilisez plus dans les réglages du site (le cadenas de la barre d’adresse).',
    'ex.adv.fingerprint': 'Firefox (mode strict), Brave et le navigateur Tor brouillent ou uniformisent ces traits. Bloquer les cookies tiers n’empêche pas l’empreinte.',
    'ex.adv.ip': 'Un VPN ou le navigateur Tor remplace votre adresse IP par la leur. Les données mobiles donnent une adresse différente de votre Wi-Fi.',
    'ex.i.browser': 'Navigateur', 'ex.i.os': 'Système', 'ex.i.kind': 'Appareil', 'ex.i.screen': 'Écran', 'ex.i.window': 'Fenêtre', 'ex.i.touch': 'Écran tactile',
    'ex.i.cores': 'Cœurs du processeur', 'ex.i.memory': 'Mémoire', 'ex.i.gpu': 'Carte graphique', 'ex.i.battery': 'Batterie',
    'ex.i.language': 'Langue', 'ex.i.timezone': 'Fuseau horaire', 'ex.i.localTime': 'Heure locale', 'ex.i.dateFormat': 'Format de date', 'ex.i.numberFormat': 'Format des nombres',
    'ex.i.connType': 'Connexion', 'ex.i.downlink': 'Débit estimé', 'ex.i.rtt': 'Latence', 'ex.i.saveData': 'Économie de données', 'ex.i.online': 'En ligne',
    'ex.i.referrer': 'Page précédente', 'ex.i.history': 'Historique de l’onglet', 'ex.i.params': 'Paramètres de l’adresse', 'ex.i.tracking': 'Paramètres de pistage',
    'ex.i.dnt': 'Do Not Track', 'ex.i.gpc': 'Global Privacy Control', 'ex.i.cookies': 'Cookies autorisés', 'ex.i.storage': 'Stockage', 'ex.i.private': 'Navigation privée',
    'ex.p.camera': 'Caméra', 'ex.p.microphone': 'Micro', 'ex.p.geolocation': 'Position', 'ex.p.notifications': 'Notifications', 'ex.p.clipboard-read': 'Lire le presse-papiers',
    'ex.i.fingerprint': 'Empreinte', 'ex.i.fonts': 'Polices détectées', 'ex.i.canvas': 'Signature du dessin', 'ex.i.traits': 'Traits combinés',
    'ex.i.ip': 'Adresse IP', 'ex.i.isp': 'Opérateur', 'ex.i.place': 'Position approximative', 'ex.i.headers': 'En-têtes envoyés',
    'ex.i.inApp': 'Ouvert dans une application', 'ex.v.inApp': 'oui, dans le navigateur intégré de {app} : l’application peut suivre ce que vous faites sur cette page', 'ex.v.inAppUnknown': 'oui, dans le navigateur intégré d’une application : elle peut suivre ce que vous faites sur cette page',
    'ex.i.webglPrint': 'Signature graphique (WebGL)', 'ex.i.audioPrint': 'Signature sonore',
    'ex.i.model': 'Modèle exact', 'ex.i.osExact': 'Version exacte du système', 'ex.i.arch': 'Type de processeur', 'ex.i.theme': 'Thème d’affichage', 'ex.i.access': 'Réglages d’accessibilité',
    'ex.i.media': 'Caméras et micros', 'ex.i.voices': 'Voix de synthèse installées', 'ex.i.webrtc': 'Adresse sur le réseau local (WebRTC)', 'ex.i.range': 'Bloc d’adresses', 'ex.i.city': 'Ville',
    'ex.v.dark': 'sombre', 'ex.v.light': 'clair', 'ex.v.none': 'aucun détecté', 'ex.v.reducedMotion': 'animations réduites', 'ex.v.moreContrast': 'contraste renforcé', 'ex.v.forcedColors': 'couleurs forcées',
    'ex.v.media': '{cameras} caméra(s), {mics} micro(s), {speakers} sortie(s) audio, comptés sans demander de permission',
    'ex.v.webrtcOff': 'indisponible dans ce navigateur', 'ex.v.webrtcLeak': 'visible : {list}', 'ex.v.webrtcMasked': 'cachée par le navigateur derrière un nom aléatoire', 'ex.v.webrtcNone': 'rien de visible',
    'ex.v.ispAsk': 'pas encore cherché (bouton ci-dessous)', 'ex.v.ispUnknown': 'introuvable dans le registre public',
    'ex.v.cityNote': 'non cherchée ici. Les sites l’achètent à des bases de localisation, en général justes à la ville près',
    'ex.ipLookup': 'Chercher mon opérateur', 'ex.ipLooking': 'Question posée au registre...',
    'ex.ipLookupHelp': 'Pour trouver votre opérateur, le serveur de la boîte à outils envoie votre adresse IP au registre public des adresses IP (RDAP), comme n’importe quel site pourrait le faire. Rien n’est gardé.',
    'ex.v.yes': 'oui', 'ex.v.no': 'non', 'ex.v.on': 'activé', 'ex.v.off': 'désactivé', 'ex.v.mobile': 'téléphone ou tablette', 'ex.v.desktop': 'ordinateur',
    'ex.v.screen': '{w} × {h} pixels, densité {dpr}, {depth} bits', 'ex.v.touchPoints': 'oui ({n} points de contact)', 'ex.v.gb': 'environ {n} Go', 'ex.v.percent': '{n} %',
    'ex.v.charging': 'en charge', 'ex.v.notCharging': 'sur batterie', 'ex.v.mbps': 'environ {n} Mb/s', 'ex.v.ms': '{n} ms', 'ex.v.notExposed': 'pas exposé par ce navigateur',
    'ex.v.noReferrer': 'aucune (adresse tapée, favori, ou masquée par le site précédent)', 'ex.v.pages': '{n} pages dans cet onglet',
    'ex.v.storage': '{quota} Mo disponibles pour ce site, {usage} Ko utilisés', 'ex.v.privateUnknown': 'un site ne peut pas la détecter de façon fiable',
    'ex.v.perm.granted': 'accordée', 'ex.v.perm.denied': 'refusée', 'ex.v.perm.prompt': 'sera demandée',
    'ex.v.fonts': '{n} sur les {total} testées', 'ex.v.ipSoon': 'sera affichée ici bientôt (il faut une petite fonction sur un serveur)', 'ex.v.ipError': 'n’a pas pu être lue',
    'ex.fp.help': 'Les premiers caractères d’une signature calculée à partir des traits de votre appareil. Elle reste la même d’une visite à l’autre ; elle change si vous changez de navigateur, d’écran ou de polices installées.',
    'ex.report': 'Ce que ce site sait de moi',
    'ex.how': 'Comment ça marche', 'ex.how1': 'Les valeurs viennent des fonctions standard que toute page web peut appeler : navigator, screen, Intl, l’API des permissions, un dessin sur canvas et des mesures de polices.',
    'ex.how2': 'Aucune permission n’est jamais demandée : l’outil lit seulement l’état des permissions déjà accordées à ce site.',
    'ex.how3': 'L’empreinte est un condensé SHA-256 calculé sur votre appareil. Elle n’est ni conservée ni envoyée.'
  }
};

const SECTION_ICONS = { device: 'grid', locale: 'text', network: 'wifi', origin: 'link', privacy: 'shield', fingerprint: 'user', ip: 'pin' };

/* ---------- lecture du navigateur ---------- */
const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
function canvasSignature() {
  return safe(() => {
    const c = document.createElement('canvas'); c.width = 220; c.height = 40;
    const ctx = c.getContext('2d'); if (!ctx) return undefined;
    ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#f60'; ctx.fillRect(100, 1, 62, 20);
    ctx.fillStyle = '#069'; ctx.font = '16px Arial'; ctx.fillText('Boîte à outils, 2026 ✓', 2, 15);
    ctx.fillStyle = 'rgba(102, 204, 0, 0.7)'; ctx.font = 'italic 14px Georgia'; ctx.fillText('empreinte', 4, 34);
    const g = ctx.createLinearGradient(0, 0, 220, 0); g.addColorStop(0, '#4FC3F7'); g.addColorStop(1, '#0288d1'); ctx.fillStyle = g; ctx.fillRect(160, 25, 60, 12);
    return c.toDataURL();
  });
}
function detectFonts() {
  return safe(() => {
    const c = document.createElement('canvas'); const ctx = c.getContext('2d'); if (!ctx) return [];
    const text = 'mmmmmmmmmmlli10WQ', bases = ['monospace', 'sans-serif', 'serif'];
    const width = font => { ctx.font = '40px ' + font; return ctx.measureText(text).width; };
    const ref = bases.map(width);
    return FONT_CANDIDATES.filter(f => bases.some((b, i) => width('"' + f + '", ' + b) !== ref[i]));
  }) || [];
}
function gpuInfo() {
  return safe(() => {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl') || c.getContext('experimental-webgl'); if (!gl) return undefined;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? { vendor: gl.getParameter(ext.UNMASKED_VENDOR_WEBGL), renderer: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) } : { renderer: gl.getParameter(gl.RENDERER) };
  });
}
/* Adresse du réseau local vue par WebRTC, sans serveur extérieur : les navigateurs récents la cachent derrière un nom en « .local ». */
function webrtcProbe() {
  const RTC = typeof window !== 'undefined' && (window.RTCPeerConnection || window.webkitRTCPeerConnection);
  if (!RTC) return Promise.resolve({ supported: false });
  return new Promise(resolve => {
    const found = new Set(); let masked = false, pc = null, done = false;
    const finish = () => { if (done) return; done = true; try { pc && pc.close(); } catch (e) { /* déjà fermé */ } resolve({ supported: true, addresses: [...found], masked }); };
    try {
      pc = new RTC({ iceServers: [] });
      pc.createDataChannel('x');
      pc.onicecandidate = e => {
        if (!e.candidate) return finish();
        const addr = e.candidate.address || (/ (\d+\.\d+\.\d+\.\d+|[0-9a-f:]{6,}|[0-9a-f-]+\.local) \d+ typ /i.exec(e.candidate.candidate) || [])[1];
        if (!addr) return;
        if (/\.local$/i.test(addr)) masked = true; else found.add(addr);
      };
      pc.createOffer().then(o => pc.setLocalDescription(o)).catch(finish);
      setTimeout(finish, 1500);
    } catch (e) { resolve({ supported: false }); }
  });
}
async function mediaCount() {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return undefined;
    const list = await navigator.mediaDevices.enumerateDevices();
    const n = kind => list.filter(d => d.kind === kind).length;
    return { cameras: n('videoinput'), mics: n('audioinput'), speakers: n('audiooutput') };
  } catch (e) { return undefined; }
}
const media = q => safe(() => window.matchMedia(q).matches);
/* une lecture qui ne répond pas (navigateur bridé, onglet en arrière-plan) est abandonnée au bout d'un court délai */
const within = (promise, ms = 1500) => Promise.race([Promise.resolve(promise).catch(() => undefined), new Promise(resolve => setTimeout(() => resolve(undefined), ms))]);
/* Signature graphique : ce que la carte et son pilote déclarent savoir faire. Deux machines différentes donnent rarement la même. */
function webglSignature() {
  return safe(() => {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return undefined;
    const names = ['VERSION', 'SHADING_LANGUAGE_VERSION', 'MAX_TEXTURE_SIZE', 'MAX_RENDERBUFFER_SIZE', 'MAX_VERTEX_ATTRIBS', 'MAX_VARYING_VECTORS', 'MAX_VERTEX_UNIFORM_VECTORS', 'MAX_FRAGMENT_UNIFORM_VECTORS',
      'MAX_COMBINED_TEXTURE_IMAGE_UNITS', 'MAX_CUBE_MAP_TEXTURE_SIZE', 'ALIASED_LINE_WIDTH_RANGE', 'ALIASED_POINT_SIZE_RANGE', 'MAX_VIEWPORT_DIMS'];
    const values = names.map(n => { const v = gl.getParameter(gl[n]); return n + '=' + (v && v.length !== undefined && typeof v !== 'string' ? Array.from(v).join(',') : v); });
    return values.join(';') + '|' + (gl.getSupportedExtensions() || []).join(',');
  });
}
/* Signature sonore : un son calculé hors ligne (rien n'est joué ni enregistré) dont le résultat varie d'un appareil à l'autre. */
async function audioSignature() {
  try {
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Ctx) return undefined;
    const ctx = new Ctx(1, 5000, 44100);
    const osc = ctx.createOscillator(); osc.type = 'triangle'; osc.frequency.value = 10000;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -50; comp.knee.value = 40; comp.ratio.value = 12; comp.attack.value = 0; comp.release.value = 0.25;
    osc.connect(comp); comp.connect(ctx.destination); osc.start(0);
    const data = (await ctx.startRendering()).getChannelData(0);
    let sum = 0;
    for (let i = 4500; i < 5000; i++) sum += Math.abs(data[i]);
    return String(sum);
  } catch (e) { return undefined; }
}
async function permissionsState() {
  const out = {};
  if (!navigator.permissions || !navigator.permissions.query) return out;
  for (const name of ['camera', 'microphone', 'geolocation', 'notifications', 'clipboard-read']) {
    try { out[name] = (await navigator.permissions.query({ name })).state; } catch (e) { out[name] = 'unsupported'; }
  }
  return out;
}
/** Lit le vrai navigateur. Chaque lecture est protégée : une valeur absente n'empêche pas les autres. */
export async function readEnv() {
  const n = navigator, s = screen, lang = getLang() === 'fr' ? 'fr-FR' : 'en-US';
  const env = {
    ua: n.userAgent, platform: n.platform, uaData: n.userAgentData ? { brands: n.userAgentData.brands, platform: n.userAgentData.platform, mobile: n.userAgentData.mobile } : undefined,
    screen: { w: s.width, h: s.height, availW: s.availWidth, availH: s.availHeight, depth: s.colorDepth, dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100 },
    window: { w: window.innerWidth, h: window.innerHeight }, touch: n.maxTouchPoints, cores: n.hardwareConcurrency, memory: n.deviceMemory, gpu: gpuInfo(),
    language: n.language, languages: n.languages ? [...n.languages] : [], timezone: safe(() => Intl.DateTimeFormat().resolvedOptions().timeZone), tzOffset: new Date().getTimezoneOffset(),
    localTime: new Date().toLocaleString(lang), dateFormat: new Date(2026, 10, 25).toLocaleDateString(), numberFormat: (1234567.89).toLocaleString(),
    connection: n.connection ? { type: n.connection.type, effectiveType: n.connection.effectiveType, downlink: n.connection.downlink, rtt: n.connection.rtt, saveData: n.connection.saveData } : undefined,
    online: n.onLine, referrer: document.referrer, ownHost: location.host, historyLength: history.length,
    urlParams: Object.fromEntries(new URLSearchParams(location.search)), dnt: n.doNotTrack === '1' || window.doNotTrack === '1', gpc: n.globalPrivacyControl === true,
    cookies: n.cookieEnabled, fonts: detectFonts(), fontsTested: FONT_CANDIDATES.length
  };
  const canvas = canvasSignature();
  if (canvas) env.canvasHash = await sha256Hex(canvas);
  try { if (n.userAgentData && n.userAgentData.getHighEntropyValues) env.uaHigh = await within(n.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion', 'architecture', 'bitness'])); } catch (e) { /* refusé ou indisponible */ }
  env.prefs = { dark: media('(prefers-color-scheme: dark)'), reducedMotion: media('(prefers-reduced-motion: reduce)'), moreContrast: media('(prefers-contrast: more)'), forcedColors: media('(forced-colors: active)') };
  env.media = await within(mediaCount());
  env.voices = safe(() => window.speechSynthesis ? window.speechSynthesis.getVoices().length : undefined);
  env.webrtc = await within(webrtcProbe(), 2500);
  const webgl = webglSignature();
  if (webgl) env.webglHash = await sha256Hex(webgl);
  const audio = await within(audioSignature(), 2000);
  if (audio) env.audioHash = await sha256Hex(audio);
  try { if (n.storage && n.storage.estimate) env.storage = await n.storage.estimate(); } catch (e) { /* indisponible */ }
  try { if (n.getBattery) { const b = await n.getBattery(); env.battery = { level: b.level, charging: b.charging }; } } catch (e) { /* indisponible */ }
  env.permissions = await permissionsState();
  env.fingerprint = await sha256Hex(fingerprintInput(env));
  /* adresse IP : par la fonction serveur de la boîte à outils (api.js) ; SERVER_ENDPOINT reste une porte pour un autre service */
  if (hasServer()) {
    try { env.ip = await fn('outils/moi', {}); if (!env.ip) env.ipError = true; else nameCountry(env.ip); } catch (e) { env.ipError = true; }
  } else if (SERVER_ENDPOINT) {
    try { const r = await fetch(SERVER_ENDPOINT, { cache: 'no-store' }); env.ip = r.ok ? await r.json() : null; if (!env.ip) env.ipError = true; } catch (e) { env.ipError = true; }
  }
  return env;
}

/* « MA » → « Maroc » dans la langue de la page */
function nameCountry(ip) {
  if (ip && /^[A-Za-z]{2}$/.test(ip.country || '')) ip.countryName = safe(() => new Intl.DisplayNames([getLang() === 'fr' ? 'fr' : 'en'], { type: 'region' }).of(ip.country.toUpperCase())) || ip.country;
  return ip;
}

/* ---------- affichage ---------- */
const valueText = v => Array.isArray(v) ? v.map(valueText).join(', ') : v && typeof v === 'object' ? t(v.k, v.vars) : String(v);
function reportText(result) {
  const lines = [t('ex.report'), ''];
  for (const s of result.sections) {
    lines.push('## ' + t('ex.s.' + s.id));
    for (const i of s.items) lines.push('- ' + t(i.key) + ' : ' + valueText(i.value));
    lines.push('');
  }
  return lines.join('\n');
}

export function mount(root) {
  let env = null, result = null;
  const status = h('p', { class: 'tb-note info', 'aria-live': 'polite' });
  const grid = h('div', { class: 'ex-grid' });
  const copyBtn = h('button', { class: 'tb-btn', type: 'button', onclick: () => { if (result) copyText(reportText(result)); } }, icon('copy', 16), h('span', { i18n: 'ex.copy' }));
  const reloadBtn = h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => load() }, icon('refresh', 16), h('span', { i18n: 'ex.reload' }));

  function card(section) {
    const items = section.items.map(i => [
      h('dt', null, h('span', { class: 'ex-dot ' + i.level, 'aria-hidden': 'true' }), t(i.key)),
      h('dd', { class: i.key === 'ex.i.fingerprint' ? 'ex-fp' : '', text: valueText(i.value) })
    ]);
    return h('section', { class: 'tb-panel ex-card' },
      h('h3', { class: 'ex-title' }, icon(SECTION_ICONS[section.id] || 'grid', 20), h('span', { i18n: 'ex.s.' + section.id })),
      h('dl', { class: 'tb-kv ex-kv' }, items),
      section.id === 'fingerprint' ? h('p', { class: 'tb-hint', i18n: 'ex.fp.help' }) : null,
      section.id === 'ip' && env && env.ip && env.ip.ip && !env.ip.looked && hasServer() ? h('div', { class: 'tb-stack' },
        h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', disabled: looking, onclick: lookup }, icon('search', 15), h('span', { i18n: looking ? 'ex.ipLooking' : 'ex.ipLookup' }))),
        h('p', { class: 'tb-hint', i18n: 'ex.ipLookupHelp' })) : null,
      h('div', { class: 'ex-explain' },
        h('p', null, h('strong', { i18n: 'ex.reveal' }), ' ', h('span', { i18n: 'ex.rev.' + section.id })),
        h('p', null, h('strong', { i18n: 'ex.advice' }), ' ', h('span', { i18n: section.advice }))));
  }
  let looking = false;
  async function lookup() {
    if (looking || !env) return;
    looking = true; render();
    try { const r = await fn('outils/moi', { lookup: true }); if (r && r.ip) { r.looked = true; env.ip = nameCountry(r); } } catch (e) { /* on garde l'adresse déjà affichée */ }
    looking = false;
    if (env) { result = collect(env); render(); }
  }
  function render() {
    if (!result) return;
    const level = overallLevel(result);
    clear(status); status.className = 'tb-note ' + level; status.textContent = t('ex.level.' + level);
    clear(grid, result.sections.map(card));
  }
  async function load() {
    status.className = 'tb-note info'; status.textContent = t('ex.reading');
    copyBtn.disabled = true; reloadBtn.disabled = true;
    try { env = await readEnv(); result = collect(env); render(); }
    finally { copyBtn.disabled = false; reloadBtn.disabled = false; }
  }

  root.append(
    h('p', { class: 'tb-dim', i18n: 'ex.intro' }),
    h('div', { class: 'tb-row' }, copyBtn, reloadBtn),
    status, grid,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'ex.how' }), h('div', null, h('ul', null, ['ex.how1', 'ex.how2', 'ex.how3'].map(k => h('li', { i18n: k }))))));
  load();

  return {
    refresh() { if (env) { env.localTime = new Date().toLocaleString(getLang() === 'fr' ? 'fr-FR' : 'en-US'); result = collect(env); render(); } },
    destroy() { env = null; result = null; }
  };
}
