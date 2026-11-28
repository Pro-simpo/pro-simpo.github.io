/* Outil : « Empreinte d'un fichier ou d'un texte » : SHA-256, SHA-1, SHA-512, SHA-384, MD5, CRC32, HMAC, comparaison. */
import { ALGOS, WEAK, hashFileStream, hashText, hmac, compareDigest, detectAlgo, formatDigest, normalizeDigest } from '../lib/hash.js';
import { t, fmt } from '../lib/i18n.js';
import { h, icon, clear, copyText, debounce } from '../lib/dom.js';

export const strings = {
  en: {
    'hs.why': 'A fingerprint (hash) is a short code computed from a file or a text: change one byte and the code changes. It lets you check that a download is intact, or prove that a document has not been altered. Nothing leaves your device.',
    'hs.tab.file': 'File', 'hs.tab.text': 'Text',
    'hs.drop': 'Choose a file, or drop it here', 'hs.dropSub': 'Any type, any size: it is read piece by piece and never uploaded.',
    'hs.file': 'File', 'hs.remove': 'Remove', 'hs.algos': 'Fingerprints to compute', 'hs.weak': 'not for security', 'hs.compute': 'Compute', 'hs.computing': 'Reading the file... {p} %',
    'hs.results': 'Fingerprints', 'hs.copy': 'Copy', 'hs.copied': 'Copied',
    'hs.expected': 'Expected fingerprint (optional)', 'hs.expectedPh': 'Paste the fingerprint published by the site, with or without "sha256:"',
    'hs.match': 'It matches the {algo} fingerprint: the file is exactly the one that was published.', 'hs.mismatch': 'No match with any computed fingerprint: the file is different, or the published value is for another algorithm. Do not use it if you expected it to match.',
    'hs.mismatchAlgo': 'The value you pasted looks like a {algo} fingerprint, which was not computed: tick it above and compute again.',
    'hs.text': 'Text', 'hs.textPh': 'Type or paste a text', 'hs.chars': '{n} characters, {b} bytes',
    'hs.hmac': 'HMAC (fingerprint with a secret key)', 'hs.hmacKey': 'Secret key', 'hs.hmacKeyPh': 'The key shared with the other party', 'hs.hmacHelp': 'With a key, only someone who knows it can produce the same code: that is how a signature of an API or a webhook is checked.',
    'hs.upper': 'Capital letters', 'hs.base64': 'Base64 instead of hexadecimal',
    'hs.uses': 'What it is for', 'hs.use1': 'Check a download: the site publishes the SHA-256 of the installer; if yours matches, the file was not swapped on the way.',
    'hs.use2': 'Prove that a document has not changed: note its fingerprint today, compare later.',
    'hs.use3': 'Compare two files without opening them: same fingerprint, same content.',
    'hs.how': 'How it works', 'hs.how1': 'A fingerprint is not encryption: it cannot be reversed to get the content back, and it cannot be "decrypted".',
    'hs.how2': 'MD5, SHA-1 and CRC32 no longer protect against a deliberate forgery: two different files can be built with the same MD5. Use them only to compare with a published sum. For anything serious, SHA-256 or better.',
    'hs.how3': 'For a password, a plain fingerprint is not enough: it must be slow and salted (bcrypt, scrypt, Argon2). The "Encrypt a file" tool uses such a derivation.',
    'hs.how4': 'Large files are read piece by piece (4 MB at a time) with implementations written for this site, and checked against the browser’s native ones.',
    'hs.algo.sha256': 'SHA-256', 'hs.algo.sha1': 'SHA-1', 'hs.algo.sha512': 'SHA-512', 'hs.algo.sha384': 'SHA-384', 'hs.algo.md5': 'MD5', 'hs.algo.crc32': 'CRC32',
    'hs.algo.sha3_256': 'SHA3-256', 'hs.algo.sha3_512': 'SHA3-512',
    'hs.compare': 'Compare with another file', 'hs.comparing': 'Reading the second file...', 'hs.same': 'The two files are identical, byte for byte: {a} and {b} ({size}).',
    'hs.different': 'The two files are different: {a} ({sizeA}) and {b} ({sizeB}).', 'hs.compareHelp': 'Useful to check a copy, a backup or a download against the original, without any published fingerprint.',
    'hs.sha3Note': 'SHA-3 is computed more slowly here than the others: allow a few seconds per megabyte on a large file.',
    'hs.needAlgo': 'Tick at least one fingerprint.', 'hs.readError': 'The file could not be read.'
  },
  fr: {
    'hs.why': 'Une empreinte (hash) est un code court calculé à partir d’un fichier ou d’un texte : changez un seul octet et le code change. Elle sert à vérifier qu’un téléchargement est intact, ou à prouver qu’un document n’a pas été modifié. Rien ne quitte votre appareil.',
    'hs.tab.file': 'Fichier', 'hs.tab.text': 'Texte',
    'hs.drop': 'Choisissez un fichier, ou déposez-le ici', 'hs.dropSub': 'Tout type, toute taille : il est lu morceau par morceau et jamais envoyé.',
    'hs.file': 'Fichier', 'hs.remove': 'Retirer', 'hs.algos': 'Empreintes à calculer', 'hs.weak': 'pas pour la sécurité', 'hs.compute': 'Calculer', 'hs.computing': 'Lecture du fichier... {p} %',
    'hs.results': 'Empreintes', 'hs.copy': 'Copier', 'hs.copied': 'Copié',
    'hs.expected': 'Empreinte attendue (facultatif)', 'hs.expectedPh': 'Collez l’empreinte publiée par le site, avec ou sans « sha256: »',
    'hs.match': 'Elle correspond à l’empreinte {algo} : le fichier est exactement celui qui a été publié.', 'hs.mismatch': 'Aucune correspondance avec les empreintes calculées : le fichier est différent, ou la valeur publiée vient d’un autre algorithme. Ne l’utilisez pas si vous attendiez une correspondance.',
    'hs.mismatchAlgo': 'La valeur collée ressemble à une empreinte {algo}, qui n’a pas été calculée : cochez-la ci-dessus et recalculez.',
    'hs.text': 'Texte', 'hs.textPh': 'Tapez ou collez un texte', 'hs.chars': '{n} caractères, {b} octets',
    'hs.hmac': 'HMAC (empreinte avec une clé secrète)', 'hs.hmacKey': 'Clé secrète', 'hs.hmacKeyPh': 'La clé partagée avec l’autre partie', 'hs.hmacHelp': 'Avec une clé, seul quelqu’un qui la connaît peut produire le même code : c’est ainsi qu’on vérifie la signature d’une API ou d’un webhook.',
    'hs.upper': 'Majuscules', 'hs.base64': 'Base64 au lieu d’hexadécimal',
    'hs.uses': 'À quoi ça sert', 'hs.use1': 'Vérifier un téléchargement : le site publie le SHA-256 de l’installateur ; si le vôtre correspond, le fichier n’a pas été remplacé en chemin.',
    'hs.use2': 'Prouver qu’un document n’a pas changé : notez son empreinte aujourd’hui, comparez plus tard.',
    'hs.use3': 'Comparer deux fichiers sans les ouvrir : même empreinte, même contenu.',
    'hs.how': 'Comment ça marche', 'hs.how1': 'Une empreinte n’est pas un chiffrement : on ne peut pas remonter au contenu, et il n’y a rien à « déchiffrer ».',
    'hs.how2': 'MD5, SHA-1 et CRC32 ne protègent plus contre une falsification volontaire : on sait fabriquer deux fichiers différents avec le même MD5. Gardez-les pour comparer avec une somme publiée. Pour tout ce qui compte, SHA-256 ou mieux.',
    'hs.how3': 'Pour un mot de passe, une empreinte simple ne suffit pas : il faut une fonction lente et salée (bcrypt, scrypt, Argon2). L’outil « Chiffrer un fichier » utilise ce genre de dérivation.',
    'hs.how4': 'Les gros fichiers sont lus morceau par morceau (4 Mo à la fois) avec des implémentations écrites pour ce site, contrôlées contre celles du navigateur.',
    'hs.algo.sha256': 'SHA-256', 'hs.algo.sha1': 'SHA-1', 'hs.algo.sha512': 'SHA-512', 'hs.algo.sha384': 'SHA-384', 'hs.algo.md5': 'MD5', 'hs.algo.crc32': 'CRC32',
    'hs.algo.sha3_256': 'SHA3-256', 'hs.algo.sha3_512': 'SHA3-512',
    'hs.compare': 'Comparer avec un autre fichier', 'hs.comparing': 'Lecture du second fichier...', 'hs.same': 'Les deux fichiers sont identiques, à l’octet près : {a} et {b} ({size}).',
    'hs.different': 'Les deux fichiers sont différents : {a} ({sizeA}) et {b} ({sizeB}).', 'hs.compareHelp': 'Utile pour vérifier une copie, une sauvegarde ou un téléchargement face à l’original, sans empreinte publiée.',
    'hs.sha3Note': 'SHA-3 est calculé plus lentement ici que les autres : comptez quelques secondes par mégaoctet sur un gros fichier.',
    'hs.needAlgo': 'Cochez au moins une empreinte.', 'hs.readError': 'Le fichier n’a pas pu être lu.'
  }
};

const sizeText = n => n < 1024 ? fmt(n) + ' o' : n < 1048576 ? fmt(Math.round(n / 102.4) / 10) + ' Ko' : n < 1073741824 ? fmt(Math.round(n / 104857.6) / 10) + ' Mo' : fmt(Math.round(n / 107374182.4) / 10) + ' Go';
const enc = new TextEncoder();

export async function mount(root) {
  const state = { tab: 'file', file: null, algos: new Set(['sha256']), results: null, progress: 0, busy: false, token: 0, expected: '', upper: false, base64: false, hmacOn: false, key: '', text: '', textResults: null, error: null };
  const tabs = h('div', { class: 'tb-tabs', role: 'tablist' });
  const panel = h('div', { class: 'tb-stack' });
  const fmtD = hex => formatDigest(hex, { upper: state.upper, base64: state.base64 });

  /* ----- onglet fichier ----- */
  const fileInput = h('input', { type: 'file', class: 'sr', tabindex: '-1' });
  const drop = h('div', { class: 'tb-drop', role: 'button', tabindex: '0' });
  clear(drop, icon('upload', 34), h('strong', { i18n: 'hs.drop' }), h('span', { class: 'tb-dim tb-small', i18n: 'hs.dropSub' }));
  drop.addEventListener('click', () => fileInput.click());
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); });
  for (const ev of ['dragleave', 'drop']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); });
  drop.addEventListener('drop', e => { const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) setFile(f); });
  fileInput.addEventListener('change', () => { if (fileInput.files[0]) setFile(fileInput.files[0]); fileInput.value = ''; });
  const expectedInput = h('input', { class: 'tb-input mono', type: 'text', id: 'hsExpected', autocomplete: 'off', spellcheck: 'false', i18nPh: 'hs.expectedPh' });
  expectedInput.addEventListener('input', () => { state.expected = expectedInput.value; paintVerdict(); });

  function setFile(f) { state.file = f; state.results = null; state.error = null; state.token++; state.busy = false; state.cmp = null; paintFile(); compute(); }
  /* second fichier : comparé au premier par son empreinte SHA-256, lue de la même façon (par tranches) */
  const cmpInput = h('input', { type: 'file', class: 'sr', tabindex: '-1' });
  cmpInput.addEventListener('change', async () => {
    const other = cmpInput.files[0]; cmpInput.value = '';
    if (!other || !state.file) return;
    const first = state.file, token = state.token;
    state.cmp = { busy: true }; paintFile();
    try {
      const same = other.size === first.size && (await hashFileStream(other, ['sha256'])).sha256 === (state.results && state.results.sha256 ? state.results.sha256 : (await hashFileStream(first, ['sha256'])).sha256);
      if (token !== state.token) return;
      state.cmp = { same, a: first.name, b: other.name, sizeA: sizeText(first.size), sizeB: sizeText(other.size) };
    } catch (e) { if (token !== state.token) return; state.cmp = null; state.error = 'hs.readError'; }
    paintFile();
  });
  async function compute() {
    if (!state.file) return;
    if (!state.algos.size) { state.error = 'hs.needAlgo'; paintFile(); return; }
    const token = ++state.token;
    state.busy = true; state.progress = 0; state.results = null; state.error = null; paintFile();
    try {
      const res = await hashFileStream(state.file, [...ALGOS].filter(a => state.algos.has(a)), p => { if (token !== state.token) throw new Error('annule'); state.progress = p; paintProgress(); });
      if (token !== state.token) return;
      state.results = res;
    } catch (e) { if (token !== state.token) return; state.error = 'hs.readError'; }
    state.busy = false; paintFile();
  }
  const fileBox = h('div', { class: 'tb-stack' });
  const progress = h('div', { class: 'hs-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('span'));
  const progressText = h('p', { class: 'tb-dim tb-small' });
  const verdict = h('div', { 'aria-live': 'polite' });
  function paintProgress() {
    const p = Math.round(state.progress * 100);
    progress.firstChild.style.width = p + '%'; progress.setAttribute('aria-valuenow', String(p));
    progressText.textContent = t('hs.computing', { p: fmt(p) });
  }
  function paintVerdict() {
    clear(verdict);
    if (!state.results || !state.expected.trim()) return;
    const hit = Object.keys(state.results).find(a => compareDigest(state.expected, state.results[a]));
    if (hit) { verdict.append(h('p', { class: 'tb-note ok', text: t('hs.match', { algo: t('hs.algo.' + hit) }) })); return; }
    const guess = detectAlgo(state.expected);
    if (guess && !state.results[guess]) verdict.append(h('p', { class: 'tb-note warn', text: t('hs.mismatchAlgo', { algo: t('hs.algo.' + guess) }) }));
    else verdict.append(h('p', { class: 'tb-note bad', role: 'alert', i18n: 'hs.mismatch' }));
  }
  const resultsTable = results => h('div', { class: 'tb-scroll' }, h('table', { class: 'tb-table hs-table' },
    h('thead', null, h('tr', null, h('th', { i18n: 'hs.results' }), h('th'))),
    h('tbody', null, Object.keys(results).map(a => h('tr', null,
      h('td', null, h('strong', { text: t('hs.algo.' + a) }), WEAK.has(a) ? h('span', { class: 'sub', i18n: 'hs.weak' }) : null),
      h('td', { class: 'hs-digest' }, h('code', { class: 'mono', text: fmtD(results[a]) }), h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => copyText(fmtD(results[a])) }, icon('copy', 14), h('span', { i18n: 'hs.copy' }))))))));
  const algoChecks = () => h('div', { class: 'tb-row hs-algos' }, ALGOS.map(a => h('label', { class: 'tb-check' },
    h('input', { type: 'checkbox', checked: state.algos.has(a), onchange: e => { if (e.target.checked) state.algos.add(a); else state.algos.delete(a); if (state.tab === 'file' && state.file) compute(); else paintText(); } }),
    h('span', null, t('hs.algo.' + a), WEAK.has(a) ? h('small', { class: 'tb-dim', text: ' (' + t('hs.weak') + ')' }) : null))));
  const formatChecks = () => h('div', { class: 'tb-row' },
    h('label', { class: 'tb-check' }, h('input', { type: 'checkbox', checked: state.upper, onchange: e => { state.upper = e.target.checked; repaint(); } }), h('span', { i18n: 'hs.upper' })),
    h('label', { class: 'tb-check' }, h('input', { type: 'checkbox', checked: state.base64, onchange: e => { state.base64 = e.target.checked; repaint(); } }), h('span', { i18n: 'hs.base64' })));
  function paintFile() {
    clear(fileBox,
      h('div', null, h('span', { class: 'tb-label', i18n: 'hs.algos' }), algoChecks()),
      state.file ? h('div', { class: 'hs-file' }, icon('doc', 22), h('div', null, h('strong', { class: 'hs-name', text: state.file.name }), h('span', { class: 'tb-dim tb-small', text: sizeText(state.file.size) })),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { state.file = null; state.results = null; state.token++; state.busy = false; paintFile(); } }, icon('trash', 14), h('span', { i18n: 'hs.remove' }))) : null,
      state.error ? h('p', { class: 'tb-note warn', role: 'alert', i18n: state.error }) : null,
      state.busy ? h('div', { class: 'tb-stack' }, progress, progressText) : null,
      state.results ? h('div', { class: 'tb-stack' }, resultsTable(state.results), formatChecks(),
        h('label', { class: 'tb-label', for: 'hsExpected', i18n: 'hs.expected' }), expectedInput, verdict,
        cmpInput, h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => cmpInput.click() }, icon('doc', 15), h('span', { i18n: 'hs.compare' }))),
        state.cmp && state.cmp.busy ? h('p', { class: 'tb-dim', i18n: 'hs.comparing' })
          : state.cmp ? h('p', { class: 'tb-note ' + (state.cmp.same ? 'ok' : 'bad'), role: state.cmp.same ? 'status' : 'alert', text: t(state.cmp.same ? 'hs.same' : 'hs.different', { a: state.cmp.a, b: state.cmp.b, size: state.cmp.sizeA, sizeA: state.cmp.sizeA, sizeB: state.cmp.sizeB }) })
          : h('p', { class: 'tb-hint', i18n: 'hs.compareHelp' }),
        state.algos.has('sha3_256') || state.algos.has('sha3_512') ? h('p', { class: 'tb-hint', i18n: 'hs.sha3Note' }) : null) : null);
    if (state.busy) paintProgress();
    paintVerdict();
  }

  /* ----- onglet texte ----- */
  const textarea = h('textarea', { class: 'tb-textarea', rows: '5', id: 'hsText', spellcheck: 'false', i18nPh: 'hs.textPh' });
  const keyInput = h('input', { class: 'tb-input mono', type: 'text', id: 'hsKey', autocomplete: 'off', spellcheck: 'false', i18nPh: 'hs.hmacKeyPh' });
  const textBox = h('div', { class: 'tb-stack' });
  const textOut = h('div', { class: 'tb-stack' });
  const computeText = debounce(async () => {
    state.text = textarea.value;
    const token = ++state.token;
    const algos = [...ALGOS].filter(a => state.algos.has(a));
    const res = {};
    if (state.hmacOn) { for (const a of ['sha256', 'sha1', 'sha512', 'sha384']) if (state.algos.has(a) || (!algos.length && a === 'sha256')) res['hmac-' + a] = await hmac(enc.encode(state.text), state.key, a); }
    else for (const a of algos) res[a] = await hashText(state.text, a);
    if (token !== state.token) return;
    state.textResults = res; paintTextOut();
  }, 150);
  textarea.addEventListener('input', computeText);
  keyInput.addEventListener('input', () => { state.key = keyInput.value; computeText(); });
  function paintTextOut() {
    const r = state.textResults || {};
    const bytes = enc.encode(textarea.value).length;
    clear(textOut, h('p', { class: 'tb-hint', text: t('hs.chars', { n: fmt(textarea.value.length), b: fmt(bytes) }) }),
      Object.keys(r).length ? h('div', { class: 'tb-scroll' }, h('table', { class: 'tb-table hs-table' }, h('tbody', null, Object.keys(r).map(a => h('tr', null,
        h('td', null, h('strong', { text: a.startsWith('hmac-') ? 'HMAC-' + t('hs.algo.' + a.slice(5)) : t('hs.algo.' + a) }), WEAK.has(a) ? h('span', { class: 'sub', i18n: 'hs.weak' }) : null),
        h('td', { class: 'hs-digest' }, h('code', { class: 'mono', text: fmtD(r[a]) }), h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => copyText(fmtD(r[a])) }, icon('copy', 14), h('span', { i18n: 'hs.copy' })))))))) : h('p', { class: 'tb-dim', i18n: 'hs.needAlgo', hidden: state.hmacOn || state.algos.size > 0 }));
  }
  function paintText() {
    clear(textBox,
      h('label', { class: 'tb-label', for: 'hsText', i18n: 'hs.text' }), textarea,
      h('div', null, h('span', { class: 'tb-label', i18n: 'hs.algos' }), algoChecks()),
      h('label', { class: 'tb-check' }, h('input', { type: 'checkbox', checked: state.hmacOn, onchange: e => { state.hmacOn = e.target.checked; paintText(); computeText(); } }), h('span', { i18n: 'hs.hmac' })),
      state.hmacOn ? h('div', { class: 'tb-stack hs-key' }, h('label', { class: 'tb-label', for: 'hsKey', i18n: 'hs.hmacKey' }), keyInput, h('p', { class: 'tb-hint', i18n: 'hs.hmacHelp' })) : null,
      formatChecks(), textOut);
    computeText();
  }

  function repaint() { if (state.tab === 'file') paintFile(); else { paintTextOut(); } }
  function paintTabs() {
    clear(tabs, ['file', 'text'].map(k => h('button', { class: 'tb-tab', type: 'button', role: 'tab', 'aria-selected': String(state.tab === k), i18n: 'hs.tab.' + k, onclick: () => { if (state.tab === k) return; state.tab = k; paintTabs(); paintPanel(); } })));
  }
  function paintPanel() {
    if (state.tab === 'file') { clear(panel, drop, fileInput, fileBox); paintFile(); }
    else { clear(panel, textBox); paintText(); }
  }
  root.append(
    h('p', { class: 'tb-dim', i18n: 'hs.why' }),
    h('section', { class: 'tb-panel tb-stack' }, tabs, panel),
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'hs.uses' }), h('div', null, h('ul', null, ['hs.use1', 'hs.use2', 'hs.use3'].map(k => h('li', { i18n: k }))))),
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'hs.how' }), h('div', null, h('ul', null, ['hs.how1', 'hs.how2', 'hs.how3', 'hs.how4'].map(k => h('li', { i18n: k }))))));
  paintTabs(); paintPanel();
  return { refresh() { paintTabs(); paintPanel(); }, destroy() { state.token++; } };
}
