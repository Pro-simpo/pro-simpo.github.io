/* Outil : « QR code sûr » : créer un QR code, ou en lire un et vérifier son lien avant de l'ouvrir. */
import { encodeQr, toSvg } from '../lib/qr.js';
import { decodeImage, decodeAll, cornersOf } from '../lib/qr-decode.js';
import { analyzeUrl, classifyPayload, buildWifi, buildVcard, buildMailto, buildSms, buildGeo } from '../lib/url-check.js';
import { t, fmt } from '../lib/i18n.js';
import { h, icon, clear, copyText, saveBlob, debounce } from '../lib/dom.js';

export const strings = {
  en: {
    'qr.tab.make': 'Create a QR code', 'qr.tab.read': 'Read a QR code',
    'qr.kind.link': 'Link', 'qr.kind.text': 'Text', 'qr.kind.wifi': 'Wi-Fi', 'qr.kind.contact': 'Contact', 'qr.kind.email': 'E-mail', 'qr.kind.sms': 'Phone or SMS', 'qr.kind.geo': 'Place',
    'qr.f.lat': 'Latitude', 'qr.f.lon': 'Longitude', 'qr.f.latPh': '35.5720', 'qr.f.lonPh': '-5.3684', 'qr.f.geoHelp': 'In decimal degrees, as shown by a map application: north and east are positive, south and west negative.',
    'qr.geoMap': 'See this place on OpenStreetMap', 'qr.geoNote': 'Opening the map sends these coordinates to the map service.', 'qr.geoBad': 'These coordinates do not exist on Earth.',
    'qr.emptyCode': 'A QR code was found, but it is empty: it contains no text and no link.',
    'qr.many': '{n} QR codes found in this image. Choose the one to read:', 'qr.codeN': 'Code {n}',
    'qr.snapAlt': 'The analysed image, with the outline of the code that was read', 'qr.snapHelp': 'In blue: the code that was read.',
    'qr.f.url': 'Web address', 'qr.f.urlPh': 'https://example.com', 'qr.f.text': 'Text', 'qr.f.ssid': 'Network name', 'qr.f.wifiPass': 'Wi-Fi password',
    'qr.f.security': 'Security', 'qr.sec.WPA': 'WPA / WPA2 / WPA3 (most common)', 'qr.sec.WEP': 'WEP (old)', 'qr.sec.none': 'No password',
    'qr.f.hidden': 'Hidden network', 'qr.f.first': 'First name', 'qr.f.last': 'Last name', 'qr.f.phone': 'Phone', 'qr.f.mail': 'E-mail address',
    'qr.f.org': 'Organisation', 'qr.f.site': 'Website', 'qr.f.subject': 'Subject', 'qr.f.body': 'Message', 'qr.f.number': 'Phone number',
    'qr.f.message': 'Message (optional)',
    'qr.opt': 'Appearance', 'qr.ecl': 'Resistance to damage', 'qr.ecl.L': 'Low: smallest code', 'qr.ecl.M': 'Medium: good default', 'qr.ecl.Q': 'High: for printing',
    'qr.ecl.H': 'Maximum: readable even if 30% is hidden', 'qr.dark': 'Dark colour', 'qr.light': 'Light colour',
    'qr.contrast': 'These two colours are too close: many phones will not read this code. Keep a dark colour on a light background.',
    'qr.inverted': 'Light on dark: some old readers do not accept it. Dark on light is safer.',
    'qr.png': 'Download image (PNG)', 'qr.svg': 'Download for printing (SVG)', 'qr.copyContent': 'Copy the content',
    'qr.emptyMake': 'Fill in the form: the QR code appears here.', 'qr.tooLong': 'This content is too long for a QR code (about 2,900 characters at most). Shorten it.',
    'qr.lowered': 'This content is long: to make it fit, the resistance to damage was lowered to "{ecl}". Print the code large and keep it clean.',
    'qr.contains': 'What this QR code contains', 'qr.info': '{modules} × {modules} modules · version {version} · correction level {ecl}',
    'qr.verified': 'Checked: this QR code was read back correctly.', 'qr.notVerified': 'This QR code could not be read back. Change the colours or shorten the content.',
    'qr.wifiWarn': 'Anyone who scans this code gets your Wi-Fi password. Show it only to people you trust.',
    'qr.linkWarn': 'About this link',
    'qr.drop': 'Choose an image of a QR code, or drop it here', 'qr.dropSub': 'A photo or a screenshot. You can also paste an image.',
    'qr.camera': 'Scan with the camera', 'qr.cameraStop': 'Stop the camera', 'qr.cameraHelp': 'Hold the QR code in front of the camera. The image stays on your device.',
    'qr.cameraError': 'The camera could not be started. Check the permission in your browser, or choose an image instead.',
    'qr.noCode': 'No QR code was found in this image. Try a sharper photo, taken from the front.', 'qr.readError': 'This file is not a readable image.',
    'qr.found': 'QR code read', 'qr.nothingOpened': 'Nothing was opened. Here is what it contains.',
    'qr.type.url': 'A link to a website', 'qr.type.wifi': 'A Wi-Fi network', 'qr.type.contact': 'A contact card', 'qr.type.email': 'An e-mail to send',
    'qr.type.sms': 'A text message to send', 'qr.type.phone': 'A phone number to call', 'qr.type.geo': 'A place on a map', 'qr.type.event': 'A calendar event',
    'qr.type.crypto': 'A cryptocurrency address', 'qr.type.otp': 'A two-step verification key', 'qr.type.text': 'Plain text', 'qr.type.scheme': 'A command for an app',
    'qr.goesTo': 'This link leads to the site', 'qr.fullLink': 'Full address', 'qr.open': 'Open the link', 'qr.openAnyway': 'Open anyway', 'qr.copy': 'Copy',
    'qr.v.ok': 'No warning sign found in this address.', 'qr.v.okNote': 'This does not prove the site is safe. Check that the name of the site is the one you expect.',
    'qr.v.warn': 'Be careful with this link.', 'qr.v.bad': 'This link looks dangerous. Do not open it.',
    'qr.wifi.open': 'This network has no password: everything you do on it can be watched.', 'qr.wifi.wep': 'WEP protection is obsolete and can be broken in minutes.',
    'qr.otpWarn': 'This code contains a secret key for two-step verification. Anyone who has it can generate your codes: never share it.',
    'qr.cryptoWarn': 'A payment sent to a cryptocurrency address cannot be cancelled. Check the address with the person, by another channel.',
    'qr.smsWarn': 'Check the number: some numbers are charged at a premium rate.',
    'qr.show': 'Show', 'qr.hide': 'Hide', 'qr.tech': 'Technical details',
    'qr.techText': 'Version {version} ({modules} × {modules} modules), correction level {ecl}, mask {mask}. Errors corrected while reading: {corrected}.',
    'qr.how': 'How does this tool work?',
    'qr.how1': 'The QR code is created and read on this page, with code written for this site. The image and its content are not sent anywhere.',
    'qr.how2': 'When reading, the link is never opened. Only the text of the address is analysed: site name, imitation of a known brand, shortened link, numeric address, program to download.',
    'qr.how3': 'Scammers stick fake QR codes on parking meters, menus and posters. Reading the address before opening it is the best protection.',
    'qr.how4': 'The analysis looks at the address only. It cannot know what the site does. If in doubt, do not open.',
    'url.hiddenChars': 'The address contains invisible characters, used to disguise it.', 'url.spaces': 'The address contains spaces.',
    'url.dangerousScheme': 'This is not a web address: it would run code or open a file ("{v}:").', 'url.appScheme': 'This opens an app on your device ("{v}:").',
    'url.noScheme': 'The address does not start with https://.', 'url.notEncrypted': 'The connection is not encrypted (http): what you type can be read on the way.',
    'url.ftp': 'This is a file transfer link, not a web page.', 'url.userInfo': 'The address uses a trick: the text before the "@" is not the site. The real site is the one shown above.',
    'url.ipAddress': 'The address is a number ({v}) instead of a site name: legitimate sites almost never do that.',
    'url.privateIp': 'The address points to a device on a local network ({v}).', 'url.port': 'The address uses an unusual port ({v}).',
    'url.mixedScripts': 'The name mixes letters from several alphabets to imitate another site: {v}', 'url.lookalikeScript': 'The name is written in an alphabet whose letters look like Latin letters: {v}',
    'url.internationalName': 'The name is written in a non-Latin alphabet: {v}', 'url.accentedName': 'The name contains accented letters, which is normal for many sites: {v}',
    'url.officialPrefix': 'The name starts like the official address "{v}" to look like it, but the real site is the one shown above.', 'url.shortener': 'This is a shortened link ({v}): the real destination is hidden.',
    'url.freeHosting': 'The site is hosted on a free service ({v}) where anyone can publish a page.', 'url.riskyTld': 'The ending "{v}" is often used by scam sites.',
    'url.manySubdomains': 'The name has many parts: read it from the right to find the real site.', 'url.manyHyphens': 'The name contains many hyphens, a frequent sign of imitation.',
    'url.longHost': 'The name of the site is unusually long.', 'url.brandInHost': 'The name mentions "{v}", but this is not the official site of that brand.',
    'url.brandTypo': 'The name imitates "{v}" with replaced characters.', 'url.brandNear': 'The name is one letter away from "{v}". Check it carefully.',
    'url.brandWord': 'The name contains the word "{v}", but this is not the official site of that brand.', 'url.brandInPath': 'The brand "{v}" appears in the address, but the site is another one.',
    'url.baitWords': 'The name uses words meant to reassure or to hurry you (login, secure, verify...).', 'url.programDownload': 'The link downloads a program ({v}). A program can take control of your device.',
    'url.archiveDownload': 'The link downloads an archive ({v}).', 'url.doubleExtension': 'The file pretends to be a document but is a program.',
    'url.redirect': 'The link immediately sends you to another site ({v}).', 'url.veryLong': 'The address is very long ({v} characters).',
    'url.heavilyEncoded': 'A large part of the address is encoded, which can hide its content.'
  },
  fr: {
    'qr.tab.make': 'Créer un QR code', 'qr.tab.read': 'Lire un QR code',
    'qr.kind.link': 'Lien', 'qr.kind.text': 'Texte', 'qr.kind.wifi': 'Wi-Fi', 'qr.kind.contact': 'Contact', 'qr.kind.email': 'E-mail', 'qr.kind.sms': 'Téléphone ou SMS', 'qr.kind.geo': 'Lieu',
    'qr.f.lat': 'Latitude', 'qr.f.lon': 'Longitude', 'qr.f.latPh': '35.5720', 'qr.f.lonPh': '-5.3684', 'qr.f.geoHelp': 'En degrés décimaux, tels que les affiche une application de cartes : nord et est positifs, sud et ouest négatifs.',
    'qr.geoMap': 'Voir ce lieu sur OpenStreetMap', 'qr.geoNote': 'Ouvrir la carte envoie ces coordonnées au service de cartes.', 'qr.geoBad': 'Ces coordonnées n’existent pas sur Terre.',
    'qr.emptyCode': 'Un QR code a été trouvé, mais il est vide : il ne contient ni texte ni lien.',
    'qr.many': '{n} QR codes trouvés dans cette image. Choisissez celui à lire :', 'qr.codeN': 'Code {n}',
    'qr.snapAlt': 'L’image analysée, avec le contour du code lu', 'qr.snapHelp': 'En bleu : le code qui a été lu.',
    'qr.f.url': 'Adresse web', 'qr.f.urlPh': 'https://exemple.com', 'qr.f.text': 'Texte', 'qr.f.ssid': 'Nom du réseau', 'qr.f.wifiPass': 'Mot de passe du Wi-Fi',
    'qr.f.security': 'Sécurité', 'qr.sec.WPA': 'WPA / WPA2 / WPA3 (le plus courant)', 'qr.sec.WEP': 'WEP (ancien)', 'qr.sec.none': 'Sans mot de passe',
    'qr.f.hidden': 'Réseau masqué', 'qr.f.first': 'Prénom', 'qr.f.last': 'Nom', 'qr.f.phone': 'Téléphone', 'qr.f.mail': 'Adresse e-mail',
    'qr.f.org': 'Organisation', 'qr.f.site': 'Site web', 'qr.f.subject': 'Objet', 'qr.f.body': 'Message', 'qr.f.number': 'Numéro de téléphone',
    'qr.f.message': 'Message (facultatif)',
    'qr.opt': 'Apparence', 'qr.ecl': 'Résistance aux dégâts', 'qr.ecl.L': 'Faible : code le plus petit', 'qr.ecl.M': 'Moyenne : bon réglage par défaut', 'qr.ecl.Q': 'Élevée : pour l’impression',
    'qr.ecl.H': 'Maximale : lisible même caché à 30 %', 'qr.dark': 'Couleur sombre', 'qr.light': 'Couleur claire',
    'qr.contrast': 'Ces deux couleurs sont trop proches : beaucoup de téléphones ne liront pas ce code. Gardez une couleur sombre sur un fond clair.',
    'qr.inverted': 'Clair sur sombre : certains anciens lecteurs ne l’acceptent pas. Sombre sur clair est plus sûr.',
    'qr.png': 'Télécharger l’image (PNG)', 'qr.svg': 'Télécharger pour l’impression (SVG)', 'qr.copyContent': 'Copier le contenu',
    'qr.emptyMake': 'Remplissez le formulaire : le QR code apparaît ici.', 'qr.tooLong': 'Ce contenu est trop long pour un QR code (environ 2 900 caractères au plus). Raccourcissez-le.',
    'qr.lowered': 'Ce contenu est long : pour qu’il tienne, la résistance aux dégâts a été abaissée à « {ecl} ». Imprimez le code en grand et gardez-le propre.',
    'qr.contains': 'Ce que contient ce QR code', 'qr.info': '{modules} × {modules} modules · version {version} · niveau de correction {ecl}',
    'qr.verified': 'Vérifié : ce QR code a été relu correctement.', 'qr.notVerified': 'Ce QR code n’a pas pu être relu. Changez les couleurs ou raccourcissez le contenu.',
    'qr.wifiWarn': 'Toute personne qui scanne ce code obtient le mot de passe de votre Wi-Fi. Ne le montrez qu’à des personnes de confiance.',
    'qr.linkWarn': 'À propos de ce lien',
    'qr.drop': 'Choisissez l’image d’un QR code, ou déposez-la ici', 'qr.dropSub': 'Une photo ou une capture d’écran. Vous pouvez aussi coller une image.',
    'qr.camera': 'Scanner avec la caméra', 'qr.cameraStop': 'Arrêter la caméra', 'qr.cameraHelp': 'Placez le QR code devant la caméra. L’image reste sur votre appareil.',
    'qr.cameraError': 'La caméra n’a pas pu démarrer. Vérifiez l’autorisation dans votre navigateur, ou choisissez une image.',
    'qr.noCode': 'Aucun QR code trouvé dans cette image. Essayez une photo plus nette, prise de face.', 'qr.readError': 'Ce fichier n’est pas une image lisible.',
    'qr.found': 'QR code lu', 'qr.nothingOpened': 'Rien n’a été ouvert. Voici ce qu’il contient.',
    'qr.type.url': 'Un lien vers un site web', 'qr.type.wifi': 'Un réseau Wi-Fi', 'qr.type.contact': 'Une fiche de contact', 'qr.type.email': 'Un e-mail à envoyer',
    'qr.type.sms': 'Un SMS à envoyer', 'qr.type.phone': 'Un numéro à appeler', 'qr.type.geo': 'Un lieu sur une carte', 'qr.type.event': 'Un événement d’agenda',
    'qr.type.crypto': 'Une adresse de cryptomonnaie', 'qr.type.otp': 'Une clé de validation en deux étapes', 'qr.type.text': 'Du texte simple', 'qr.type.scheme': 'Une commande pour une application',
    'qr.goesTo': 'Ce lien mène au site', 'qr.fullLink': 'Adresse complète', 'qr.open': 'Ouvrir le lien', 'qr.openAnyway': 'Ouvrir quand même', 'qr.copy': 'Copier',
    'qr.v.ok': 'Aucun signal d’alerte trouvé dans cette adresse.', 'qr.v.okNote': 'Cela ne prouve pas que le site est sûr. Vérifiez que le nom du site est bien celui que vous attendez.',
    'qr.v.warn': 'Prudence avec ce lien.', 'qr.v.bad': 'Ce lien paraît dangereux. Ne l’ouvrez pas.',
    'qr.wifi.open': 'Ce réseau n’a pas de mot de passe : tout ce que vous y faites peut être observé.', 'qr.wifi.wep': 'La protection WEP est dépassée et se casse en quelques minutes.',
    'qr.otpWarn': 'Ce code contient une clé secrète de validation en deux étapes. Celui qui l’a peut générer vos codes : ne la partagez jamais.',
    'qr.cryptoWarn': 'Un paiement envoyé à une adresse de cryptomonnaie ne peut pas être annulé. Vérifiez l’adresse avec la personne, par un autre moyen.',
    'qr.smsWarn': 'Vérifiez le numéro : certains numéros sont surtaxés.',
    'qr.show': 'Afficher', 'qr.hide': 'Masquer', 'qr.tech': 'Détails techniques',
    'qr.techText': 'Version {version} ({modules} × {modules} modules), niveau de correction {ecl}, masque {mask}. Erreurs corrigées à la lecture : {corrected}.',
    'qr.how': 'Comment fonctionne cet outil ?',
    'qr.how1': 'Le QR code est créé et lu dans cette page, avec du code écrit pour ce site. L’image et son contenu ne sont envoyés nulle part.',
    'qr.how2': 'À la lecture, le lien n’est jamais ouvert. Seul le texte de l’adresse est analysé : nom du site, imitation d’une marque connue, lien raccourci, adresse en chiffres, programme à télécharger.',
    'qr.how3': 'Des escrocs collent de faux QR codes sur des horodateurs, des menus ou des affiches. Lire l’adresse avant de l’ouvrir est la meilleure protection.',
    'qr.how4': 'L’analyse regarde seulement l’adresse. Elle ne peut pas savoir ce que fait le site. En cas de doute, n’ouvrez pas.',
    'url.hiddenChars': 'L’adresse contient des caractères invisibles, utilisés pour la maquiller.', 'url.spaces': 'L’adresse contient des espaces.',
    'url.dangerousScheme': 'Ce n’est pas une adresse web : elle lancerait du code ou ouvrirait un fichier (« {v}: »).', 'url.appScheme': 'Cela ouvre une application de votre appareil (« {v}: »).',
    'url.noScheme': 'L’adresse ne commence pas par https://.', 'url.notEncrypted': 'La connexion n’est pas chiffrée (http) : ce que vous tapez peut être lu en chemin.',
    'url.ftp': 'C’est un lien de transfert de fichiers, pas une page web.', 'url.userInfo': 'L’adresse utilise une ruse : le texte avant le « @ » n’est pas le site. Le vrai site est celui affiché ci-dessus.',
    'url.ipAddress': 'L’adresse est un nombre ({v}) au lieu d’un nom de site : les sites légitimes ne font presque jamais cela.',
    'url.privateIp': 'L’adresse désigne un appareil d’un réseau local ({v}).', 'url.port': 'L’adresse utilise un port inhabituel ({v}).',
    'url.mixedScripts': 'Le nom mélange des lettres de plusieurs alphabets pour imiter un autre site : {v}', 'url.lookalikeScript': 'Le nom est écrit dans un alphabet dont les lettres ressemblent aux nôtres : {v}',
    'url.internationalName': 'Le nom est écrit dans un alphabet non latin : {v}', 'url.accentedName': 'Le nom contient des lettres accentuées, ce qui est normal pour beaucoup de sites : {v}',
    'url.officialPrefix': 'Le nom commence comme l’adresse officielle « {v} » pour lui ressembler, mais le vrai site est celui affiché ci-dessus.', 'url.shortener': 'C’est un lien raccourci ({v}) : la vraie destination est cachée.',
    'url.freeHosting': 'Le site est hébergé sur un service gratuit ({v}) où n’importe qui peut publier une page.', 'url.riskyTld': 'La terminaison « {v} » est souvent utilisée par des sites d’arnaque.',
    'url.manySubdomains': 'Le nom a beaucoup de parties : lisez-le en partant de la droite pour trouver le vrai site.', 'url.manyHyphens': 'Le nom contient beaucoup de tirets, un signe fréquent d’imitation.',
    'url.longHost': 'Le nom du site est anormalement long.', 'url.brandInHost': 'Le nom cite « {v} », mais ce n’est pas le site officiel de cette marque.',
    'url.brandTypo': 'Le nom imite « {v} » avec des caractères remplacés.', 'url.brandNear': 'Le nom est à une lettre de « {v} ». Vérifiez-le bien.',
    'url.brandWord': 'Le nom contient le mot « {v} », mais ce n’est pas le site officiel de cette marque.', 'url.brandInPath': 'La marque « {v} » apparaît dans l’adresse, mais le site est un autre.',
    'url.baitWords': 'Le nom emploie des mots faits pour rassurer ou presser (login, secure, verify...).', 'url.programDownload': 'Le lien télécharge un programme ({v}). Un programme peut prendre le contrôle de votre appareil.',
    'url.archiveDownload': 'Le lien télécharge une archive ({v}).', 'url.doubleExtension': 'Le fichier se fait passer pour un document mais c’est un programme.',
    'url.redirect': 'Le lien vous renvoie aussitôt vers un autre site ({v}).', 'url.veryLong': 'L’adresse est très longue ({v} caractères).',
    'url.heavilyEncoded': 'Une grande partie de l’adresse est encodée, ce qui peut cacher son contenu.'
  }
};

/* Contraste entre deux couleurs (formule WCAG) : sert à prévenir quand le QR code sera illisible. */
function luminance(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** Liste des constats d'une analyse d'adresse, prête à afficher. */
export function urlFindings(analysis) {
  return analysis.findings.map(f => h('li', { class: 'qr-f-' + f.level, text: t('url.' + f.code, { v: f.value || '' }) }));
}

export async function mount(root) {
  const state = {
    tab: 'make', kind: 'link',
    link: { url: '' }, text: { text: '' }, wifi: { ssid: '', password: '', security: 'WPA', hidden: false },
    contact: { firstName: '', lastName: '', phone: '', email: '', org: '', url: '' },
    email: { to: '', subject: '', body: '' }, sms: { number: '', message: '' }, geo: { latitude: '', longitude: '' },
    reads: [], readIndex: 0, snapshot: null,
    ecl: 'M', dark: '#000000', light: '#ffffff',
    read: null, readError: null, showSecret: false
  };
  let current = null, stream = null, scanTimer = null;

  const tabs = h('div', { class: 'tb-tabs', role: 'tablist' });
  const body = h('div', { class: 'tb-stack' });
  const canvas = h('canvas', { class: 'qr-canvas', width: 660, height: 660, role: 'img' });
  const makeOut = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
  const readOut = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
  const fileInput = h('input', { type: 'file', class: 'sr', accept: 'image/*', tabindex: '-1' });
  const video = h('video', { class: 'qr-video', playsinline: true, muted: true });
  const work = document.createElement('canvas');

  /* ------------------------------ création ------------------------------ */
  function payload() {
    const k = state.kind, o = state[k];
    if (k === 'link') { const u = o.url.trim(); return u && !/^[a-z][a-z0-9+.-]*:/i.test(u) ? 'https://' + u : u; }
    if (k === 'text') return o.text;
    if (k === 'wifi') return o.ssid ? buildWifi(o) : '';
    if (k === 'contact') return o.firstName || o.lastName || o.phone || o.email ? buildVcard(o) : '';
    if (k === 'email') return o.to.trim() ? buildMailto(o) : '';
    if (k === 'geo') return buildGeo(o);
    return o.number.trim() ? buildSms(o) : '';
  }

  function draw(qr, target, pixels) {
    const margin = 4, n = qr.size + margin * 2, scale = Math.max(1, Math.floor(pixels / n));
    target.width = target.height = n * scale;
    const ctx = target.getContext('2d');
    ctx.fillStyle = state.light; ctx.fillRect(0, 0, target.width, target.height);
    ctx.fillStyle = state.dark;
    for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.modules[y * qr.size + x]) ctx.fillRect((x + margin) * scale, (y + margin) * scale, scale, scale);
    return ctx;
  }

  function renderMake() {
    const text = payload();
    current = null;
    if (!text) { canvas.hidden = true; clear(makeOut, h('p', { class: 'tb-note info', i18n: 'qr.emptyMake' })); return; }
    /* Un long texte peut ne pas tenir au niveau de résistance choisi : on essaie les niveaux plus bas avant de refuser,
       et on le dit. Le niveau « faible » accepte jusqu'à 2 953 octets. */
    let qr = null, lowered = false;
    const order = ['H', 'Q', 'M', 'L'];
    for (const ecl of order.slice(order.indexOf(state.ecl))) {
      try { qr = encodeQr(text, { ecl }); lowered = ecl !== state.ecl; break; } catch (e) { /* trop long à ce niveau */ }
    }
    if (!qr) { canvas.hidden = true; clear(makeOut, h('p', { class: 'tb-note warn', role: 'alert', i18n: 'qr.tooLong' })); return; }
    current = { qr, text };
    canvas.hidden = false;
    const ctx = draw(qr, canvas, 660);
    canvas.setAttribute('aria-label', t('qr.contains') + ' : ' + text.slice(0, 120));
    /* relecture de contrôle par notre propre lecteur */
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const back = decodeImage(img.data, img.width, img.height);
    const verified = !!back && back.text === text;
    const lumDark = luminance(state.dark), lumLight = luminance(state.light);
    const ratio = (Math.max(lumDark, lumLight) + 0.05) / (Math.min(lumDark, lumLight) + 0.05);
    const analysis = state.kind === 'link' ? analyzeUrl(text) : null;
    const base = 'qr-' + (state.kind === 'link' && analysis && analysis.site ? analysis.site.replace(/[^a-z0-9.-]/gi, '') : state.kind);
    clear(makeOut,
      lowered ? h('p', { class: 'tb-note info', text: t('qr.lowered', { ecl: t('qr.ecl.' + qr.ecl).split(/\s*:/)[0] }) }) : null,
      ratio < 3 ? h('p', { class: 'tb-note bad', role: 'alert', i18n: 'qr.contrast' }) : lumDark > lumLight ? h('p', { class: 'tb-note warn', i18n: 'qr.inverted' }) : null,
      h('p', { class: 'tb-note ' + (verified ? 'ok' : 'warn'), i18n: verified ? 'qr.verified' : 'qr.notVerified' }),
      state.kind === 'wifi' && state.wifi.security !== 'none' ? h('p', { class: 'tb-note warn', i18n: 'qr.wifiWarn' }) : null,
      analysis && analysis.valid && analysis.findings.some(f => f.level !== 'info') ? h('div', { class: 'tb-note warn' }, h('div', null, h('strong', { i18n: 'qr.linkWarn' }), h('ul', { class: 'tb-list qr-findings' }, urlFindings(analysis)))) : null,
      h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn', type: 'button', onclick: () => {
          const big = document.createElement('canvas');
          draw(qr, big, 1200);
          big.toBlob(blob => blob && saveBlob(blob, base + '.png'), 'image/png');
        } }, icon('download', 16), h('span', { i18n: 'qr.png' })),
        h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => saveBlob(new Blob([toSvg(qr, { dark: state.dark, light: state.light })], { type: 'image/svg+xml' }), base + '.svg') },
          icon('download', 16), h('span', { i18n: 'qr.svg' }))),
      h('div', null, h('span', { class: 'tb-label', i18n: 'qr.contains' }),
        h('pre', { class: 'qr-content', text }),
        h('p', { class: 'tb-hint', text: t('qr.info', { modules: qr.size, version: qr.version, ecl: qr.ecl }) })));
  }
  const renderMakeSoon = debounce(renderMake, 120);

  const field = (obj, key, label, opts = {}) => {
    const id = 'qr-' + state.kind + '-' + key;
    const common = { class: opts.area ? 'tb-textarea' : 'tb-input', id, value: obj[key], autocomplete: 'off', spellcheck: 'false', oninput: e => { obj[key] = e.target.value; renderMakeSoon(); } };
    if (opts.ph) common.i18nPh = opts.ph;
    return h('div', null, h('label', { class: 'tb-label', for: id, i18n: label }),
      opts.area ? h('textarea', { ...common, rows: 4, maxlength: '2000' }) : h('input', { ...common, type: opts.type || 'text', maxlength: opts.max || '500', inputmode: opts.inputmode }));
  };
  function form() {
    const k = state.kind, o = state[k];
    if (k === 'link') return [field(o, 'url', 'qr.f.url', { type: 'url', ph: 'qr.f.urlPh', inputmode: 'url', max: '2000' })];
    if (k === 'text') return [field(o, 'text', 'qr.f.text', { area: true })];
    if (k === 'wifi') return [field(o, 'ssid', 'qr.f.ssid', { max: '32' }),
      h('div', null, h('label', { class: 'tb-label', for: 'qr-sec', i18n: 'qr.f.security' }),
        h('select', { class: 'tb-select', id: 'qr-sec', onchange: e => { o.security = e.target.value; paintMake(); } },
          ['WPA', 'WEP', 'none'].map(v => h('option', { value: v, selected: o.security === v, i18n: 'qr.sec.' + v })))),
      o.security !== 'none' ? field(o, 'password', 'qr.f.wifiPass', { max: '63' }) : null,
      h('label', { class: 'tb-check' }, h('input', { type: 'checkbox', checked: o.hidden, onchange: e => { o.hidden = e.target.checked; renderMake(); } }), h('span', { i18n: 'qr.f.hidden' }))];
    if (k === 'contact') return [h('div', { class: 'tb-cols' }, field(o, 'firstName', 'qr.f.first'), field(o, 'lastName', 'qr.f.last')),
      h('div', { class: 'tb-cols' }, field(o, 'phone', 'qr.f.phone', { type: 'tel', inputmode: 'tel' }), field(o, 'email', 'qr.f.mail', { type: 'email', inputmode: 'email' })),
      h('div', { class: 'tb-cols' }, field(o, 'org', 'qr.f.org'), field(o, 'url', 'qr.f.site', { type: 'url', inputmode: 'url' }))];
    if (k === 'email') return [field(o, 'to', 'qr.f.mail', { type: 'email', inputmode: 'email' }), field(o, 'subject', 'qr.f.subject'), field(o, 'body', 'qr.f.body', { area: true })];
    if (k === 'geo') return [h('div', { class: 'tb-cols' }, field(o, 'latitude', 'qr.f.lat', { inputmode: 'decimal', ph: 'qr.f.latPh' }), field(o, 'longitude', 'qr.f.lon', { inputmode: 'decimal', ph: 'qr.f.lonPh' })), h('p', { class: 'tb-hint', i18n: 'qr.f.geoHelp' })];
    return [field(o, 'number', 'qr.f.number', { type: 'tel', inputmode: 'tel' }), field(o, 'message', 'qr.f.message', { area: true })];
  }
  function paintMake() {
    const kinds = ['link', 'text', 'wifi', 'contact', 'email', 'sms', 'geo'];
    const color = (key, label) => h('div', null, h('label', { class: 'tb-label', for: 'qr-' + key, i18n: label }),
      h('input', { class: 'qr-color', id: 'qr-' + key, type: 'color', value: state[key], oninput: e => { state[key] = e.target.value; renderMakeSoon(); } }));
    clear(body, h('div', { class: 'tb-cols' },
      h('section', { class: 'tb-panel tb-stack' },
        h('div', { class: 'tb-row', role: 'group' }, kinds.map(k => h('button', {
          class: 'tb-btn small ' + (state.kind === k ? '' : 'ghost'), type: 'button', 'aria-pressed': String(state.kind === k), i18n: 'qr.kind.' + k,
          onclick: () => { state.kind = k; paintMake(); }
        }))),
        form(),
        h('details', { class: 'tb-more' }, h('summary', { i18n: 'qr.opt' }), h('div', { class: 'tb-stack' },
          h('div', null, h('label', { class: 'tb-label', for: 'qr-ecl', i18n: 'qr.ecl' }),
            h('select', { class: 'tb-select', id: 'qr-ecl', onchange: e => { state.ecl = e.target.value; renderMake(); } },
              ['L', 'M', 'Q', 'H'].map(v => h('option', { value: v, selected: state.ecl === v, i18n: 'qr.ecl.' + v })))),
          h('div', { class: 'tb-row' }, color('dark', 'qr.dark'), color('light', 'qr.light'))))),
      h('section', { class: 'tb-panel tb-stack' }, canvas, makeOut)));
    renderMake();
  }

  /* ------------------------------ lecture ------------------------------ */
  function stopCamera() {
    clearInterval(scanTimer); scanTimer = null;
    if (stream) { stream.getTracks().forEach(tr => tr.stop()); stream = null; }
    video.srcObject = null;
  }
  function scanCanvas(source, w, h2) {
    for (const max of [1400, 800, 420]) {
      const k = Math.min(1, max / Math.max(w, h2));
      work.width = Math.max(1, Math.round(w * k)); work.height = Math.max(1, Math.round(h2 * k));
      const ctx = work.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(source, 0, 0, work.width, work.height);
      const img = ctx.getImageData(0, 0, work.width, work.height);
      const r = decodeImage(img.data, img.width, img.height);
      if (r) return r;
      if (k === 1) break;
    }
    return null;
  }
  function scanAll(source, w, h2) {
    for (const max of [1400, 800, 420]) {
      const k = Math.min(1, max / Math.max(w, h2));
      work.width = Math.max(1, Math.round(w * k)); work.height = Math.max(1, Math.round(h2 * k));
      const ctx = work.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(source, 0, 0, work.width, work.height);
      const img = ctx.getImageData(0, 0, work.width, work.height);
      const list = decodeAll(img.data, img.width, img.height);
      if (list.length) return list;
      if (k === 1) break;
    }
    return [];
  }
  /* Image de la zone analysée avec le contour du code lu : on voit ce que l'outil a vraiment regardé. */
  function outline(list, index) {
    const snap = document.createElement('canvas');
    const k = Math.min(1, 360 / Math.max(work.width, work.height));
    snap.width = Math.round(work.width * k); snap.height = Math.round(work.height * k);
    const ctx = snap.getContext('2d');
    ctx.drawImage(work, 0, 0, snap.width, snap.height);
    list.forEach((r, i) => {
      const c = cornersOf(r); if (!c) return;
      ctx.beginPath(); c.forEach((p, j) => (j ? ctx.lineTo(p.x * k, p.y * k) : ctx.moveTo(p.x * k, p.y * k))); ctx.closePath();
      ctx.lineWidth = i === index ? 4 : 2; ctx.strokeStyle = i === index ? '#0288d1' : '#8a8a8a'; ctx.stroke();
    });
    snap.className = 'qr-snap';
    snap.setAttribute('role', 'img'); snap.setAttribute('aria-label', t('qr.snapAlt'));
    return snap;
  }
  function accept(list) {
    /* un code qui se lit mais ne contient rien n'est pas un résultat */
    const full = list.filter(r => r.text !== '');
    state.reads = full; state.readIndex = 0; state.read = full[0] || null;
    state.readError = full.length ? null : list.length ? 'qr.emptyCode' : 'qr.noCode';
    state.snapshot = full.length ? outline(full, 0) : null;
  }
  async function readFile(file) {
    state.read = null; state.reads = []; state.snapshot = null; state.readError = null; state.showSecret = false;
    try {
      const bitmap = await createImageBitmap(file);
      accept(scanAll(bitmap, bitmap.width, bitmap.height));
      if (bitmap.close) bitmap.close();
    } catch (e) { state.readError = 'qr.readError'; }
    renderRead();
  }
  async function startCamera() {
    state.read = null; state.reads = []; state.snapshot = null; state.readError = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
      video.srcObject = stream;
      await video.play();
      scanTimer = setInterval(() => {
        if (!video.videoWidth) return;
        const r = scanCanvas(video, video.videoWidth, video.videoHeight);
        if (r && r.text !== '') {
          /* retour immédiat : courte vibration (téléphone), puis l'image figée avec le contour du code */
          try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* non pris en charge */ }
          accept([r]); stopCamera(); paintRead();
        }
      }, 220);
    } catch (e) { stopCamera(); state.readError = 'qr.cameraError'; }
    paintRead();
  }

  function secret(value) {
    const span = h('span', { class: 'mono', text: state.showSecret ? value : '•'.repeat(Math.min(value.length, 16)) });
    return h('span', { class: 'tb-row' }, span, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { state.showSecret = !state.showSecret; renderRead(); } }, t(state.showSecret ? 'qr.hide' : 'qr.show')));
  }
  function describe(r) {
    const p = classifyPayload(r.text);
    const kv = rows => h('dl', { class: 'tb-kv' }, rows.filter(x => x && x[1]).map(([k, v]) => [h('dt', { text: t(k) }), h('dd', null, v)]));
    const blocks = [];
    let type = p.type;
    if (p.type === 'url') {
      const a = p.analysis;
      if (a.kind === 'scheme') type = a.findings.some(f => f.level === 'bad') ? 'url' : 'scheme';
      blocks.push(h('p', { class: 'tb-note ' + (a.level === 'ok' ? 'ok' : a.level), role: a.level === 'bad' ? 'alert' : null, text: t('qr.v.' + a.level) }));
      if (a.site) blocks.push(h('div', null, h('span', { class: 'tb-label', i18n: 'qr.goesTo' }), h('div', { class: 'qr-site', text: a.site })));
      const shown = a.findings.filter(f => f.level !== 'info' || a.level === 'ok');
      if (shown.length) blocks.push(h('ul', { class: 'tb-list qr-findings' }, urlFindings({ findings: shown })));
      if (a.level === 'ok') blocks.push(h('p', { class: 'tb-hint', i18n: 'qr.v.okNote' }));
      blocks.push(h('div', null, h('span', { class: 'tb-label', i18n: 'qr.fullLink' }), h('pre', { class: 'qr-content', text: r.text })));
      const href = a.href && /^https?:/i.test(a.href) ? a.href : null;
      blocks.push(h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn' + (a.level === 'bad' ? '' : ' ghost'), type: 'button', onclick: () => copyText(r.text) }, icon('copy', 16), t('qr.copy')),
        href ? h('a', { class: 'tb-btn' + (a.level === 'ok' ? '' : ' ghost'), href, target: '_blank', rel: 'noopener noreferrer' }, icon('link', 16), t(a.level === 'ok' ? 'qr.open' : 'qr.openAnyway')) : null));
    } else {
      if (p.type === 'wifi') {
        blocks.push(kv([['qr.f.ssid', p.ssid], ['qr.f.security', p.security === 'NOPASS' || !p.security ? t('qr.sec.none') : p.security], ['qr.f.wifiPass', p.password ? secret(p.password) : '']]));
        if (p.security === 'NOPASS' || !p.security) blocks.push(h('p', { class: 'tb-note warn', i18n: 'qr.wifi.open' }));
        if (p.security === 'WEP') blocks.push(h('p', { class: 'tb-note warn', i18n: 'qr.wifi.wep' }));
      } else if (p.type === 'contact') blocks.push(kv([['qr.f.first', p.name], ['qr.f.phone', p.phone], ['qr.f.mail', p.email], ['qr.f.org', p.org], ['qr.f.site', p.url]]));
      else if (p.type === 'email') blocks.push(kv([['qr.f.mail', p.to], ['qr.f.subject', p.subject], ['qr.f.body', p.body]]));
      else if (p.type === 'sms') blocks.push(kv([['qr.f.number', p.number], ['qr.f.body', p.message]]), h('p', { class: 'tb-note warn', i18n: 'qr.smsWarn' }));
      else if (p.type === 'phone') blocks.push(kv([['qr.f.number', p.number]]), h('p', { class: 'tb-note warn', i18n: 'qr.smsWarn' }));
      else if (p.type === 'geo') blocks.push(kv([['qr.f.lat', String(p.latitude)], ['qr.f.lon', String(p.longitude)]]),
        Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180 ? h('div', { class: 'tb-row' }, h('a', { class: 'tb-btn ghost small', target: '_blank', rel: 'noopener noreferrer',
          href: 'https://www.openstreetmap.org/?mlat=' + p.latitude.toFixed(5) + '&mlon=' + p.longitude.toFixed(5) + '#map=16/' + p.latitude.toFixed(5) + '/' + p.longitude.toFixed(5) }, icon('pin', 15), h('span', { i18n: 'qr.geoMap' }))) : h('p', { class: 'tb-note warn', i18n: 'qr.geoBad' }),
        h('p', { class: 'tb-hint', i18n: 'qr.geoNote' }));
      else if (p.type === 'otp') blocks.push(h('p', { class: 'tb-note bad', role: 'alert', i18n: 'qr.otpWarn' }));
      else if (p.type === 'crypto') blocks.push(h('p', { class: 'tb-note warn', i18n: 'qr.cryptoWarn' }));
      if (p.type === 'contact' && p.url) { const a = analyzeUrl(p.url); if (a.valid && a.level !== 'ok') blocks.push(h('ul', { class: 'tb-list qr-findings' }, urlFindings(a))); }
      if (p.type !== 'otp') blocks.push(h('div', null, h('span', { class: 'tb-label', i18n: 'qr.contains' }), h('pre', { class: 'qr-content', text: r.text })));
      blocks.push(h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => copyText(r.text) }, icon('copy', 16), t('qr.copy'))));
    }
    return h('section', { class: 'tb-panel tb-stack' },
      h('h2', { i18n: 'qr.found' }),
      h('div', null, h('div', { class: 'tb-big', text: t('qr.type.' + type) }), h('p', { class: 'tb-hint', i18n: 'qr.nothingOpened' })),
      blocks,
      h('details', { class: 'tb-more' }, h('summary', { i18n: 'qr.tech' }),
        h('div', null, h('p', { text: t('qr.techText', { version: r.version, modules: r.version * 4 + 17, ecl: r.ecl, mask: r.mask, corrected: fmt(r.corrected) }) }))));
  }
  function renderRead() {
    const many = state.reads.length > 1;
    clear(readOut,
      state.readError ? h('p', { class: 'tb-note warn', role: 'alert', i18n: state.readError }) : null,
      many ? h('div', { class: 'tb-stack' }, h('p', { class: 'tb-hint', text: t('qr.many', { n: fmt(state.reads.length) }) }),
        h('div', { class: 'tb-chips' }, state.reads.map((r, i) => h('button', { type: 'button', class: 'tb-chip' + (i === state.readIndex ? ' on' : ''), 'aria-pressed': String(i === state.readIndex),
          onclick: () => { state.readIndex = i; state.read = state.reads[i]; state.showSecret = false; state.snapshot = outline(state.reads, i); renderRead(); } }, t('qr.codeN', { n: fmt(i + 1) }))))) : null,
      state.read && state.snapshot ? h('div', { class: 'qr-snapwrap' }, state.snapshot, h('p', { class: 'tb-hint', i18n: 'qr.snapHelp' })) : null,
      state.read ? describe(state.read) : null);
  }
  function paintRead() {
    const drop = h('div', { class: 'tb-drop', role: 'button', tabindex: '0' }, icon('qr', 34), h('strong', { i18n: 'qr.drop' }), h('span', { class: 'tb-dim tb-small', i18n: 'qr.dropSub' }));
    drop.addEventListener('click', () => fileInput.click());
    drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
    for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); });
    for (const ev of ['dragleave', 'drop']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); });
    drop.addEventListener('drop', e => { const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) { stopCamera(); readFile(f).then(paintRead); } });
    const canCamera = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    clear(body,
      h('section', { class: 'tb-panel tb-stack' }, drop, fileInput,
        canCamera ? h('div', { class: 'tb-row' },
          h('button', { class: 'tb-btn ' + (stream ? 'ghost' : ''), type: 'button', onclick: () => { if (stream) { stopCamera(); paintRead(); } else startCamera(); } },
            icon('search', 16), h('span', { i18n: stream ? 'qr.cameraStop' : 'qr.camera' })),
          stream ? h('span', { class: 'tb-hint', i18n: 'qr.cameraHelp' }) : null) : null,
        stream ? video : null),
      readOut);
    renderRead();
  }

  function paintTabs() {
    clear(tabs, ['make', 'read'].map(k => h('button', {
      class: 'tb-tab', type: 'button', role: 'tab', 'aria-selected': String(state.tab === k), i18n: 'qr.tab.' + k,
      onclick: () => { state.tab = k; stopCamera(); paint(); }
    })));
  }
  function paint() { paintTabs(); if (state.tab === 'make') paintMake(); else paintRead(); }

  fileInput.addEventListener('change', () => { const f = fileInput.files[0]; fileInput.value = ''; if (f) { stopCamera(); readFile(f).then(paintRead); } });
  const onPaste = e => {
    if (state.tab !== 'read') return;
    const f = e.clipboardData && Array.from(e.clipboardData.files || []).find(x => x.type.startsWith('image/'));
    if (f) { e.preventDefault(); stopCamera(); readFile(f).then(paintRead); }
  };
  document.addEventListener('paste', onPaste);

  root.append(tabs, body,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'qr.how' }),
      h('div', null, h('ul', null, ['qr.how1', 'qr.how2', 'qr.how3', 'qr.how4'].map(k => h('li', { i18n: k }))))));
  paint();

  return {
    refresh: paint,
    destroy() { stopCamera(); document.removeEventListener('paste', onPaste); state.read = null; }
  };
}
