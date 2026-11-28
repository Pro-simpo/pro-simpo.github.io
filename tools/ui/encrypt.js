/* Outil : « Chiffrer un fichier ou un message » : AES-256-GCM avec un mot de passe, tout dans le navigateur. */
import { encryptBytes, decryptBytes, encryptText, decryptText, dearmor, isContainer, BoxError, MAX_BYTES, EXTENSION } from '../lib/crypto-box.js';
import { passphrase, randomPassword } from '../lib/random.js';
import { writeZip } from '../lib/zip.js';
import { createEstimator, humanDuration } from '../lib/strength.js';
import { passwords, names } from '../data/common.js';
import { available } from '../data/manifest.js';
import { t, tn, fmt, getLang } from '../lib/i18n.js';
import { h, icon, clear, copyText, saveBlob } from '../lib/dom.js';

export const strings = {
  en: {
    'cb.why': 'Protect a file or a message before sending it by e-mail, chat or USB stick: only someone with the password can open it. Everything happens in your browser, nothing is sent anywhere.',
    'cb.tab.encrypt': 'Encrypt', 'cb.tab.decrypt': 'Decrypt',
    'cb.drop': 'Choose a file to encrypt, or drop it here', 'cb.dropSub': 'Any type of file, or several at once, up to {n} MB in total. They stay on your device.',
    'cb.bundle': '{n} files, grouped into one archive before encryption', 'cb.bundleName': 'files.zip',
    'cb.dropDec': 'Choose an encrypted file (.tbx), or drop it here', 'cb.dropDecSub': 'The file produced by this tool. Up to {n} MB.',
    'cb.or': 'or', 'cb.message': 'Message to encrypt', 'cb.messagePh': 'Type or paste the text to protect',
    'cb.block': 'Encrypted block to decrypt', 'cb.blockPh': 'Paste the block that starts with -----DEBUT MESSAGE CHIFFRE-----',
    'cb.file': 'File', 'cb.remove': 'Remove', 'cb.size': '{size}',
    'cb.password': 'Password', 'cb.passwordPh': 'Choose a strong password', 'cb.passwordDecPh': 'The password used to encrypt',
    'cb.show': 'Show', 'cb.hide': 'Hide', 'cb.generate': 'Generate a strong password', 'cb.copyPw': 'Copy the password',
    'cb.channel': 'The password does not travel with the file. Send it another way: by phone, in person, or in a different app.',
    'cb.go.encrypt': 'Encrypt', 'cb.go.decrypt': 'Decrypt', 'cb.working': 'Working… deriving the key from the password takes a moment.',
    'cb.done.file': 'Encrypted file ready: {name} ({size}).', 'cb.download': 'Download {name}',
    'cb.done.text': 'Encrypted block ready. Copy it into your message.', 'cb.copy': 'Copy the block', 'cb.result': 'Encrypted block',
    'cb.dec.file': 'File decrypted: {name} ({size}).', 'cb.dec.text': 'Message decrypted.', 'cb.decrypted': 'Decrypted message', 'cb.copyText': 'Copy the text',
    'cb.dec.binary': 'The content is not text: download it as a file.',
    'cb.err.nothing': 'Choose a file or type a message first.', 'cb.err.nothingDec': 'Choose an encrypted file or paste an encrypted block first.',
    'cb.err.emptyPassword': 'Enter the password.', 'cb.err.tooBig': 'Too large: {size}, and the limit is {n} MB.',
    'cb.err.badPassword': 'Wrong password, or the file was altered. Nothing was produced.',
    'cb.err.notContainer': 'This is not a file or block produced by this tool.', 'cb.err.version': 'This file comes from a newer version of the tool.',
    'cb.err.read': 'The file could not be read.', 'cb.err.generic': 'Something went wrong. Try again.',
    'cb.err.mismatch': 'The two passwords are different. Type them again: with a typing mistake, nobody could ever open the file, not even you.',
    'cb.err.tooManyRounds': 'This file asks for an abnormally long calculation: it was not produced by this tool, or it was tampered with. Nothing was done.',
    'cb.confirm': 'Type the password again', 'cb.confirmPh': 'Same password, to rule out a typing mistake',
    'cb.weak': 'This password is weak: whoever gets the file can open it by guessing. Prefer 5 random words or 16 characters, and encrypt again.',
    'cb.gauge.weak': 'Weak for a file. Whoever gets it can try passwords at home, with no limit. Estimated time to guess this one: {time}.',
    'cb.gauge.fair': 'Fair. Estimated time to guess it: {time}. For a sensitive file, add one or two words.',
    'cb.gauge.strong': 'Strong. Estimated time to guess it: {time}.',
    'cb.gauge.basis': 'Estimate for someone who has the file and about ten graphics cards: around 100,000 tries per second, in spite of the 600,000 rounds.',
    'cb.d.instant': 'no time at all', 'cb.d.second.one': '{n} second', 'cb.d.second.other': '{n} seconds',
    'cb.d.minute.one': '{n} minute', 'cb.d.minute.other': '{n} minutes', 'cb.d.hour.one': '{n} hour', 'cb.d.hour.other': '{n} hours',
    'cb.d.day.one': '{n} day', 'cb.d.day.other': '{n} days', 'cb.d.month.one': '{n} month', 'cb.d.month.other': '{n} months',
    'cb.d.year.one': '{n} year', 'cb.d.year.other': '{n} years', 'cb.d.century.one': '{n} century', 'cb.d.century.other': '{n} centuries',
    'cb.d.years': '{n} years', 'cb.d.myears': '{n} million years', 'cb.d.gyears': 'billions of years',
    'cb.how': 'How does it work?',
    'cb.how1': 'The content is encrypted with AES-256-GCM, the standard used by banks and messaging apps. The key is derived from your password with PBKDF2-SHA-256 and 600,000 rounds, which slows down anyone trying passwords one by one.',
    'cb.how2': 'The file name is encrypted too. Each encryption uses a fresh random salt and nonce: encrypting the same file twice gives two different results.',
    'cb.how3': 'A wrong password or a modified file is detected: the tool refuses to produce anything rather than output garbage.',
    'cb.how4': 'The result is a .tbx file (or a text block) that only this tool can open. Keep the password safe: there is no way to recover it.',
    'cb.how5': 'Nothing is sent to any server, and nothing is stored: close the page and it is gone.'
  },
  fr: {
    'cb.why': 'Protégez un fichier ou un message avant de l’envoyer par e-mail, messagerie ou clé USB : seule une personne qui a le mot de passe peut l’ouvrir. Tout se passe dans votre navigateur, rien n’est envoyé nulle part.',
    'cb.tab.encrypt': 'Chiffrer', 'cb.tab.decrypt': 'Déchiffrer',
    'cb.drop': 'Choisissez un fichier à chiffrer, ou déposez-le ici', 'cb.dropSub': 'Tout type de fichier, ou plusieurs à la fois, jusqu’à {n} Mo au total. Ils restent sur votre appareil.',
    'cb.bundle': '{n} fichiers, regroupés dans une seule archive avant le chiffrement', 'cb.bundleName': 'fichiers.zip',
    'cb.dropDec': 'Choisissez un fichier chiffré (.tbx), ou déposez-le ici', 'cb.dropDecSub': 'Le fichier produit par cet outil. Jusqu’à {n} Mo.',
    'cb.or': 'ou', 'cb.message': 'Message à chiffrer', 'cb.messagePh': 'Tapez ou collez le texte à protéger',
    'cb.block': 'Bloc chiffré à déchiffrer', 'cb.blockPh': 'Collez le bloc qui commence par -----DEBUT MESSAGE CHIFFRE-----',
    'cb.file': 'Fichier', 'cb.remove': 'Retirer', 'cb.size': '{size}',
    'cb.password': 'Mot de passe', 'cb.passwordPh': 'Choisissez un mot de passe solide', 'cb.passwordDecPh': 'Le mot de passe utilisé pour chiffrer',
    'cb.show': 'Afficher', 'cb.hide': 'Masquer', 'cb.generate': 'Générer un mot de passe solide', 'cb.copyPw': 'Copier le mot de passe',
    'cb.channel': 'Le mot de passe ne voyage pas avec le fichier. Envoyez-le par un autre canal : téléphone, en personne, ou une autre application.',
    'cb.go.encrypt': 'Chiffrer', 'cb.go.decrypt': 'Déchiffrer', 'cb.working': 'En cours… dériver la clé à partir du mot de passe prend un instant.',
    'cb.done.file': 'Fichier chiffré prêt : {name} ({size}).', 'cb.download': 'Télécharger {name}',
    'cb.done.text': 'Bloc chiffré prêt. Copiez-le dans votre message.', 'cb.copy': 'Copier le bloc', 'cb.result': 'Bloc chiffré',
    'cb.dec.file': 'Fichier déchiffré : {name} ({size}).', 'cb.dec.text': 'Message déchiffré.', 'cb.decrypted': 'Message déchiffré', 'cb.copyText': 'Copier le texte',
    'cb.dec.binary': 'Le contenu n’est pas du texte : téléchargez-le comme fichier.',
    'cb.err.nothing': 'Choisissez d’abord un fichier ou tapez un message.', 'cb.err.nothingDec': 'Choisissez d’abord un fichier chiffré ou collez un bloc chiffré.',
    'cb.err.emptyPassword': 'Entrez le mot de passe.', 'cb.err.tooBig': 'Trop lourd : {size}, et la limite est de {n} Mo.',
    'cb.err.badPassword': 'Mot de passe faux, ou fichier altéré. Rien n’a été produit.',
    'cb.err.notContainer': 'Ce n’est pas un fichier ou un bloc produit par cet outil.', 'cb.err.version': 'Ce fichier vient d’une version plus récente de l’outil.',
    'cb.err.read': 'Le fichier n’a pas pu être lu.', 'cb.err.generic': 'Quelque chose s’est mal passé. Réessayez.',
    'cb.err.mismatch': 'Les deux mots de passe sont différents. Retapez-les : avec une faute de frappe, plus personne ne pourrait ouvrir le fichier, pas même vous.',
    'cb.err.tooManyRounds': 'Ce fichier demande un calcul anormalement long : il n’a pas été produit par cet outil, ou il a été trafiqué. Rien n’a été fait.',
    'cb.confirm': 'Retapez le mot de passe', 'cb.confirmPh': 'Le même mot de passe, pour écarter une faute de frappe',
    'cb.weak': 'Ce mot de passe est faible : celui qui récupère le fichier peut l’ouvrir en le devinant. Préférez 5 mots au hasard ou 16 caractères, et chiffrez de nouveau.',
    'cb.gauge.weak': 'Faible pour un fichier. Celui qui le récupère peut essayer des mots de passe chez lui, sans limite. Temps estimé pour deviner celui-ci : {time}.',
    'cb.gauge.fair': 'Moyen. Temps estimé pour le deviner : {time}. Pour un fichier sensible, ajoutez un ou deux mots.',
    'cb.gauge.strong': 'Solide. Temps estimé pour le deviner : {time}.',
    'cb.gauge.basis': 'Estimation pour quelqu’un qui a le fichier et une dizaine de cartes graphiques : environ 100 000 essais par seconde, malgré les 600 000 tours.',
    'cb.d.instant': 'un instant', 'cb.d.second.one': '{n} seconde', 'cb.d.second.other': '{n} secondes',
    'cb.d.minute.one': '{n} minute', 'cb.d.minute.other': '{n} minutes', 'cb.d.hour.one': '{n} heure', 'cb.d.hour.other': '{n} heures',
    'cb.d.day.one': '{n} jour', 'cb.d.day.other': '{n} jours', 'cb.d.month.one': '{n} mois', 'cb.d.month.other': '{n} mois',
    'cb.d.year.one': '{n} an', 'cb.d.year.other': '{n} ans', 'cb.d.century.one': '{n} siècle', 'cb.d.century.other': '{n} siècles',
    'cb.d.years': '{n} ans', 'cb.d.myears': '{n} millions d’années', 'cb.d.gyears': 'des milliards d’années',
    'cb.how': 'Comment ça marche ?',
    'cb.how1': 'Le contenu est chiffré en AES-256-GCM, la norme utilisée par les banques et les messageries. La clé est dérivée de votre mot de passe par PBKDF2-SHA-256 avec 600 000 tours, ce qui ralentit quiconque essaie des mots de passe un par un.',
    'cb.how2': 'Le nom du fichier est chiffré lui aussi. Chaque chiffrement tire un sel et un nonce aléatoires neufs : chiffrer deux fois le même fichier donne deux résultats différents.',
    'cb.how3': 'Un mot de passe faux ou un fichier modifié est détecté : l’outil refuse de produire quoi que ce soit plutôt que de sortir du charabia.',
    'cb.how4': 'Le résultat est un fichier .tbx (ou un bloc de texte) que seul cet outil sait ouvrir. Gardez bien le mot de passe : il n’existe aucun moyen de le retrouver.',
    'cb.how5': 'Rien n’est envoyé à un serveur, rien n’est enregistré : fermez la page et il ne reste rien.'
  }
};

const MB = MAX_BYTES / 1048576;
/* Attaque hors ligne : celui qui a le fichier essaie des mots de passe sans limite. Avec 600 000 tours de PBKDF2,
   une dizaine de cartes graphiques font de l'ordre de 100 000 essais par seconde. */
export const OFFLINE_TRIES_PER_SECOND = 1e5;
const YEAR = 86400 * 372;
let estimator = createEstimator({ passwords, names });
/* Les grandes listes (mots français et anglais, prénoms) sont chargées à la première ouverture de l'outil : sans elles,
   une phrase de mots courants passerait pour une suite de lettres au hasard et serait largement surestimée. */
let bigLists = null;
function loadBigLists() {
  if (!available.bigLists) return Promise.resolve(false);
  if (!bigLists) {
    bigLists = Promise.all([import('../data/lists-passwords.js'), import('../data/lists-words.js'), import('../data/lists-names.js')])
      .then(([p, w, n]) => { estimator = createEstimator({ passwordsBase: passwords, namesBase: names, ...p, ...w, ...n }); return true; })
      .catch(() => { bigLists = null; return false; });   // hors ligne : on garde les listes de base
  }
  return bigLists;
}
/** Solidité d'un mot de passe face à cette attaque : { seconds, level 0 à 4, grade weak|fair|strong } */
export function fileStrength(pw) {
  const seconds = estimator.analyze(pw).guesses / OFFLINE_TRIES_PER_SECOND;
  const level = seconds < 86400 ? 0 : seconds < YEAR ? 1 : seconds < 100 * YEAR ? 2 : seconds < 1e5 * YEAR ? 3 : 4;
  return { seconds, level, grade: level <= 1 ? 'weak' : level === 2 ? 'fair' : 'strong' };
}
function durationText(seconds) {
  const d = humanDuration(seconds);
  if (d.unit === 'instant') return t('cb.d.instant');
  if (d.unit === 'forever') return d.value < 1e6 ? t('cb.d.years', { n: fmt(Math.round(d.value / 100) * 100) }) : d.value < 1e9 ? t('cb.d.myears', { n: fmt(Math.round(d.value / 1e6)) }) : t('cb.d.gyears');
  return tn('cb.d.' + d.unit, d.value);
}
const sizeText = n => (n >= 1048576 ? fmt(Math.round(n / 104857.6) / 10) + ' Mo' : n >= 1024 ? fmt(Math.round(n / 102.4) / 10) + ' Ko' : fmt(n) + ' o');

export async function mount(root) {
  const state = { tab: 'encrypt', file: null, bytes: null, visible: false, busy: false, result: null };
  const urls = new Set();
  const makeUrl = (bytes, type) => { const u = URL.createObjectURL(new Blob([bytes], { type })); urls.add(u); return u; };

  const tabs = h('div', { class: 'tb-tabs', role: 'tablist' });
  const panel = h('section', { class: 'tb-panel tb-stack' });
  const status = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
  const output = h('div', { class: 'tb-stack' });

  /* éléments conservés entre deux rendus (le texte tapé ne doit pas disparaître) */
  const fileInput = h('input', { type: 'file', class: 'sr', tabindex: '-1' });
  const textarea = h('textarea', { class: 'tb-textarea', id: 'cbText', rows: '5', spellcheck: 'false' });
  const password = h('input', { class: 'tb-input mono', id: 'cbPassword', type: 'password', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: '512' });
  /* second champ : une faute de frappe dans un mot de passe masqué rendrait le fichier irrécupérable */
  const confirm = h('input', { class: 'tb-input mono', id: 'cbConfirm', type: 'password', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: '512' });
  const confirmBox = h('div', { class: 'tb-stack' }, h('label', { class: 'tb-label', for: 'cbConfirm', i18n: 'cb.confirm' }), confirm);
  const gauge = h('div', { class: 'tb-stack cb-gauge' });
  const showBtn = h('button', { class: 'tb-btn ghost small', type: 'button', 'aria-pressed': 'false' });
  const drop = h('div', { class: 'tb-drop', role: 'button', tabindex: '0' });
  const fileChip = h('div', { class: 'cb-file', hidden: true });

  function paintShow() {
    password.type = state.visible ? 'text' : 'password';
    clear(showBtn, icon(state.visible ? 'eyeOff' : 'eye', 16), t(state.visible ? 'cb.hide' : 'cb.show'));
    showBtn.setAttribute('aria-pressed', String(state.visible));
    /* mot de passe affiché : on le relit à l'écran, la seconde saisie n'apporte rien */
    confirmBox.hidden = state.tab !== 'encrypt' || state.visible;
    confirm.placeholder = t('cb.confirmPh');
  }
  function paintGauge() {
    clear(gauge);
    if (state.tab !== 'encrypt' || !password.value) return;
    const s = fileStrength(password.value);
    const meter = h('div', { class: 'tb-meter', 'data-level': String(s.level), 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map(() => h('span')));
    gauge.append(meter, h('p', { class: 'tb-hint', text: t('cb.gauge.' + s.grade, { time: durationText(s.seconds) }) }));
  }
  showBtn.addEventListener('click', () => { state.visible = !state.visible; paintShow(); password.focus(); });

  const wordLists = {};
  async function strongPassword() {
    const lang = available.wordsFr && getLang() === 'fr' ? 'fr' : available.wordsEn ? 'en' : null;
    if (lang) {
      try {
        if (!wordLists[lang]) wordLists[lang] = (await import(`../data/words-${lang}.js`)).words;
        const list = lang === 'fr' ? wordLists[lang].map(w => w.normalize('NFD').replace(/[̀-ͯ]/g, '')) : wordLists[lang];
        return passphrase(list, { count: 5, separator: '-', capitalize: false, number: true }).value;
      } catch (e) { /* liste absente : mot de passe aléatoire */ }
    }
    return randomPassword({ length: 20, lower: true, upper: true, digits: true, symbols: true, easySymbols: true, noAmbiguous: true }).value;
  }

  function bundle(files) {
    const parts = Array.from(files);
    const seen = new Map();
    const unique = name => { const n = seen.get(name) || 0; seen.set(name, n + 1); return n ? name.replace(/(\.[^.]*)?$/, ' (' + (n + 1) + ')$1') : name; };
    return {
      name: t('cb.bundleName'), type: 'application/zip', size: parts.reduce((sum, f) => sum + f.size, 0), count: parts.length,
      async arrayBuffer() { const items = []; for (const f of parts) items.push({ name: unique(f.name), bytes: new Uint8Array(await f.arrayBuffer()) }); return writeZip(items).buffer; }
    };
  }
  /* reçoit un fichier, ou la liste choisie ou déposée (plusieurs fichiers seulement pour chiffrer) */
  const pick = files => { const list = Array.from(files || []); if (!list.length) return; setFile(list.length > 1 && state.tab === 'encrypt' ? bundle(list) : list[0]); };
  function setFile(file) {
    state.file = file; state.bytes = null; state.result = null;
    clear(status); clear(output);
    paintFile();
  }
  function paintFile() {
    fileChip.hidden = !state.file;
    drop.hidden = !!state.file;
    if (!state.file) return;
    clear(fileChip,
      icon(state.tab === 'encrypt' ? 'doc' : 'key', 20),
      h('div', null, h('strong', { class: 'cb-name', text: state.file.name }), h('span', { class: 'tb-dim tb-small', text: sizeText(state.file.size) + (state.file.count ? ' · ' + t('cb.bundle', { n: fmt(state.file.count) }) : '') })),
      h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => setFile(null) }, icon('trash', 15), h('span', { i18n: 'cb.remove' })));
  }

  const note = (cls, key, vars) => h('p', { class: 'tb-note ' + cls, role: cls === 'bad' ? 'alert' : undefined, text: t(key, vars) });
  function showError(code, vars) {
    const known = ['emptyPassword', 'tooBig', 'badPassword', 'notContainer', 'version', 'read', 'nothing', 'nothingDec', 'mismatch', 'tooManyRounds'];
    clear(status, note('bad', 'cb.err.' + (known.includes(code) ? code : 'generic'), vars || { n: fmt(MB), size: state.file ? sizeText(state.file.size) : '' }));
  }

  async function readFile() {
    if (state.bytes) return state.bytes;
    if (state.file.size > MAX_BYTES) throw new BoxError('tooBig');
    try { state.bytes = new Uint8Array(await state.file.arrayBuffer()); } catch (e) { throw new BoxError('read'); }
    return state.bytes;
  }

  async function run() {
    if (state.busy) return;
    const pw = password.value;
    const text = textarea.value;
    clear(status); clear(output);
    if (!state.file && !text.trim()) return showError(state.tab === 'encrypt' ? 'nothing' : 'nothingDec');
    if (!pw) return showError('emptyPassword');
    if (state.tab === 'encrypt' && !state.visible && confirm.value !== pw) { confirm.focus(); return showError('mismatch'); }
    state.busy = true;
    goBtn.disabled = true;
    clear(status, h('p', { class: 'tb-note info cb-working' }, h('span', { class: 'cb-spin', 'aria-hidden': 'true' }), h('span', { i18n: 'cb.working' })));
    try {
      await new Promise(r => setTimeout(r, 30)); // laisse l'indicateur s'afficher avant le calcul
      if (state.tab === 'encrypt') await doEncrypt(pw, text); else await doDecrypt(pw, text);
    } catch (e) {
      showError(e instanceof BoxError ? e.code : 'generic');
    } finally { state.busy = false; goBtn.disabled = false; }
  }

  async function doEncrypt(pw, text) {
    const weak = fileStrength(pw).grade === 'weak' ? note('warn', 'cb.weak') : null;
    if (state.file) {
      const bytes = await readFile();
      const box = await encryptBytes(bytes, pw, { name: state.file.name, type: state.file.type });
      const name = state.file.name + EXTENSION;
      const url = makeUrl(box, 'application/octet-stream');
      clear(status, note('ok', 'cb.done.file', { name, size: sizeText(box.length) }), weak, note('info', 'cb.channel'));
      clear(output, h('div', { class: 'tb-row' }, h('a', { class: 'tb-btn', href: url, download: name }, icon('download', 16), h('span', { text: t('cb.download', { name }) }))));
    } else {
      const block = await encryptText(text, pw);
      clear(status, note('ok', 'cb.done.text'), weak, note('info', 'cb.channel'));
      const out = h('textarea', { class: 'tb-textarea mono cb-block', readonly: true, rows: '8', 'aria-label': t('cb.result') });
      out.value = block;
      clear(output, h('label', { class: 'tb-label', i18n: 'cb.result' }), out, h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn', type: 'button', onclick: () => copyText(block) }, icon('copy', 16), h('span', { i18n: 'cb.copy' }))));
    }
  }

  async function doDecrypt(pw, text) {
    let container;
    if (state.file) {
      const bytes = await readFile();
      container = isContainer(bytes) ? bytes : dearmor(new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.length, 4 * 1024 * 1024))));
      if (!container) throw new BoxError('notContainer');
    } else {
      container = dearmor(text);
      if (!container) throw new BoxError('notContainer');
    }
    const r = await decryptBytes(container, pw);
    const name = r.meta.name || (state.file ? state.file.name.replace(/\.tbx$/i, '') || 'fichier' : 'message.txt');
    const asText = r.meta.type === 'text/plain' || (!r.meta.name && !state.file);
    let decoded = null;
    if (asText || !r.meta.name) { try { decoded = new TextDecoder('utf-8', { fatal: true }).decode(r.data); } catch (e) { decoded = null; } }
    if (decoded !== null && (asText || /\.(txt|md|csv|json|xml|html?|ini|log)$/i.test(name))) {
      clear(status, note('ok', r.meta.name ? 'cb.dec.file' : 'cb.dec.text', { name, size: sizeText(r.data.length) }));
      const out = h('textarea', { class: 'tb-textarea cb-block', readonly: true, rows: '8', 'aria-label': t('cb.decrypted') });
      out.value = decoded;
      const url = makeUrl(r.data, r.meta.type || 'text/plain');
      clear(output, h('label', { class: 'tb-label', i18n: 'cb.decrypted' }), out,
        h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn', type: 'button', onclick: () => copyText(decoded) }, icon('copy', 16), h('span', { i18n: 'cb.copyText' })),
          r.meta.name ? h('a', { class: 'tb-btn ghost', href: url, download: name }, icon('download', 16), h('span', { text: t('cb.download', { name }) })) : null));
    } else {
      const url = makeUrl(r.data, r.meta.type || 'application/octet-stream');
      clear(status, note('ok', 'cb.dec.file', { name, size: sizeText(r.data.length) }), decoded === null && !r.meta.name ? note('info', 'cb.dec.binary') : null);
      clear(output, h('div', { class: 'tb-row' }, h('a', { class: 'tb-btn', href: url, download: name }, icon('download', 16), h('span', { text: t('cb.download', { name }) }))));
    }
  }

  const goBtn = h('button', { class: 'tb-btn', type: 'button', onclick: run });
  const genBtn = h('button', { class: 'tb-btn ghost small', type: 'button', onclick: async () => { password.value = await strongPassword(); confirm.value = ''; state.visible = true; paintShow(); paintGauge(); password.focus(); } }, icon('refresh', 15), h('span', { i18n: 'cb.generate' }));
  const copyPwBtn = h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { if (password.value) copyText(password.value); } }, icon('copy', 15), h('span', { i18n: 'cb.copyPw' }));

  function paintTabs() {
    clear(tabs, ['encrypt', 'decrypt'].map(k => h('button', {
      class: 'tb-tab', type: 'button', role: 'tab', 'aria-selected': String(state.tab === k), i18n: 'cb.tab.' + k,
      onclick: () => { if (state.tab === k) return; state.tab = k; setFile(null); textarea.value = ''; confirm.value = ''; paintTabs(); paintPanel(); }
    })));
  }
  function paintPanel() {
    const enc = state.tab === 'encrypt';
    clear(drop, icon(enc ? 'upload' : 'key', 34), h('strong', { i18n: enc ? 'cb.drop' : 'cb.dropDec' }), h('span', { class: 'tb-dim tb-small', text: t(enc ? 'cb.dropSub' : 'cb.dropDecSub', { n: fmt(MB) }) }));
    textarea.placeholder = t(enc ? 'cb.messagePh' : 'cb.blockPh');
    textarea.className = 'tb-textarea' + (enc ? '' : ' mono');
    password.placeholder = t(enc ? 'cb.passwordPh' : 'cb.passwordDecPh');
    clear(goBtn, icon(enc ? 'shield' : 'key', 16), h('span', { i18n: 'cb.go.' + state.tab }));
    fileInput.multiple = enc;
    paintFile(); paintShow(); paintGauge();
    clear(panel,
      drop, fileChip, fileInput,
      h('p', { class: 'cb-or tb-dim', i18n: 'cb.or' }),
      h('label', { class: 'tb-label', for: 'cbText', i18n: enc ? 'cb.message' : 'cb.block' }), textarea,
      h('label', { class: 'tb-label', for: 'cbPassword', i18n: 'cb.password' }),
      h('div', { class: 'tb-inputwrap' }, password, h('div', { class: 'tb-inside' }, showBtn)),
      enc ? gauge : null,
      enc ? confirmBox : null,
      enc ? h('div', { class: 'tb-row' }, genBtn, copyPwBtn) : null,
      enc ? h('p', { class: 'tb-hint', i18n: 'cb.channel' }) : null,
      h('div', { class: 'tb-row' }, goBtn));
    clear(status); clear(output);
  }

  drop.addEventListener('click', () => fileInput.click());
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  fileInput.addEventListener('change', () => { pick(fileInput.files); fileInput.value = ''; });
  for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); });
  for (const ev of ['dragleave', 'drop']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); });
  drop.addEventListener('drop', e => pick(e.dataTransfer.files));
  password.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  confirm.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  /* la jauge suit la frappe avec un léger délai : le calcul reste hors du chemin des touches */
  let gaugeTimer = 0;
  password.addEventListener('input', () => { clearTimeout(gaugeTimer); gaugeTimer = setTimeout(paintGauge, 150); });

  root.append(
    h('p', { class: 'tb-dim', i18n: 'cb.why' }),
    tabs, panel, status, output,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'cb.how' }),
      h('div', null, h('ul', null, ['cb.how1', 'cb.gauge.basis', 'cb.how2', 'cb.how3', 'cb.how4', 'cb.how5'].map(k => h('li', { i18n: k }))))));
  paintTabs(); paintPanel();
  let alive = true;
  loadBigLists().then(done => { if (done && alive) paintGauge(); });

  return {
    refresh() { paintTabs(); paintPanel(); },
    destroy() { alive = false; clearTimeout(gaugeTimer); urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); password.value = ''; confirm.value = ''; textarea.value = ''; state.bytes = null; state.file = null; },
    _state: state, _run: run, _els: { password, confirm, textarea, setFile }   // pour les essais automatiques
  };
}
