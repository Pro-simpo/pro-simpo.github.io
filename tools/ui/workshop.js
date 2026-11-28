/* Outil : « Atelier du testeur » : encodages, JSON, expressions régulières, comparaison de textes, dates, générateurs.
   Tout se passe dans le navigateur ; rien n'est envoyé nulle part. */
import * as W from '../lib/workshop.js';
import { createRegexRunner } from '../lib/regex-runner.js';
import { t, fmt, getLang } from '../lib/i18n.js';
import { h, icon, clear, copyText, debounce } from '../lib/dom.js';

export const strings = {
  en: {
    'wk.why': 'The everyday conversions and checks of a tester, in one place: encodings, JSON, regular expressions, text comparison, dates and test data. Nothing you paste leaves your browser.',
    'wk.tab.encode': 'Encode / decode', 'wk.tab.json': 'JSON', 'wk.tab.regex': 'Regular expressions', 'wk.tab.diff': 'Compare texts', 'wk.tab.dates': 'Dates', 'wk.tab.generate': 'Test data',
    'wk.copy': 'Copy', 'wk.clear': 'Clear', 'wk.swap': 'Use the result as input', 'wk.input': 'Input', 'wk.output': 'Result', 'wk.inputPh': 'Paste or type here',
    'wk.detected': 'This looks like {format}. Decode it?', 'wk.detected.base64': 'Base64', 'wk.detected.hex': 'hexadecimal', 'wk.detected.url': 'a URL-encoded text', 'wk.detected.html': 'text with HTML entities', 'wk.detected.json': 'JSON',
    'wk.op': 'Conversion', 'wk.direction': 'Direction', 'wk.encode': 'Encode', 'wk.decode': 'Decode',
    'wk.op.base64': 'Base64', 'wk.op.base64url': 'Base64 for URLs', 'wk.op.url': 'URL (one value)', 'wk.op.urlFull': 'URL (whole address)', 'wk.op.hex': 'Hexadecimal', 'wk.op.html': 'HTML entities', 'wk.op.htmlAll': 'HTML entities (every non-ASCII character too)', 'wk.op.unicode': 'Unicode code points', 'wk.op.utf8': 'UTF-8 bytes', 'wk.op.base32': 'Base32', 'wk.op.qp': 'Quoted-printable (e-mails)', 'wk.op.punycode': 'Punycode (accented domain names)', 'wk.op.rot13': 'ROT13',
    'wk.err.notBase32': 'This is not valid Base32 (letters A to Z and digits 2 to 7).', 'wk.err.notQp': 'This is not valid quoted-printable (an "=" not followed by two hexadecimal digits).', 'wk.err.notDomain': 'Type a domain name, like société.fr or xn--socit-esab.fr.',
    'wk.json.bigInt': 'Careful: this JSON contains whole numbers too large to be kept exactly ({list}). Formatting rounds them, as many programs do when they read this file. To keep them intact, they must be written as text, between quotes.',
    'wk.stats': '{units} UTF-16 units · {points} characters · {bytes} bytes · {lines} lines · {words} words',
    'wk.err.notBase64': 'This is not valid Base64.', 'wk.err.notHex': 'This is not valid hexadecimal (pairs of 0-9 a-f).', 'wk.err.notUrlEncoded': 'This is not a valid URL-encoded text (a lone %).', 'wk.err.notJsonString': 'This is not a JSON string.', 'wk.err.binary': 'The decoded bytes are not text ({n} bytes). Shown as hexadecimal.',
    'wk.json.format': 'Format', 'wk.json.compact': 'Compact', 'wk.json.sort': 'Sort keys', 'wk.json.escape': 'Escape as a JSON string', 'wk.json.unescape': 'Unescape a JSON string', 'wk.json.indent': 'Indentation', 'wk.json.tab': 'tab',
    'wk.json.ok': 'Valid JSON: {kind}, {size}.', 'wk.json.bad': 'Invalid JSON at line {line}, column {column}: {message}', 'wk.json.kind.object': 'object with {n} keys', 'wk.json.kind.array': 'array of {n} items', 'wk.json.kind.other': 'a single value',
    'wk.re.pattern': 'Pattern', 'wk.re.flags': 'Flags', 'wk.re.text': 'Test text', 'wk.re.replace': 'Replacement (optional, $1 or $<name>)', 'wk.re.matches.one': '{n} match', 'wk.re.matches.other': '{n} matches', 'wk.re.none': 'No match.', 'wk.re.working': 'Searching...',
    'wk.re.tooSlow': 'This pattern is too costly on this text: stopped after 2 seconds. Nested repetitions such as (a+)+ can take a time that explodes with the length of the text. This is also how one form field can freeze a server (an attack called ReDoS).', 'wk.re.error': 'Invalid expression: {message}',
    'wk.re.groups': 'Groups', 'wk.re.preview': 'Replacement preview', 'wk.re.replaced.one': '{n} replacement', 'wk.re.replaced.other': '{n} replacements', 'wk.re.truncated': 'Only the first 1,000 matches are listed.',
    'wk.re.cheat': 'Cheat sheet', 'wk.re.cheat1': '. any character · \\d digit · \\w letter, digit or _ · \\s space · \\b word boundary', 'wk.re.cheat2': '* zero or more · + one or more · ? optional · {n,m} between n and m · *? lazy',
    'wk.re.cheat3': '[abc] one of · [^abc] none of · (a|b) a or b · (?<name>…) named group · (?:…) group without capture', 'wk.re.cheat4': '^ start · $ end · flags: g all matches, i ignore case, m ^ and $ per line, s . matches newlines, u Unicode',
    'wk.re.f.g': 'all matches', 'wk.re.f.i': 'ignore case', 'wk.re.f.m': 'multiline', 'wk.re.f.s': 'dot matches newline', 'wk.re.f.u': 'Unicode',
    'wk.diff.a': 'Original text', 'wk.diff.b': 'New text', 'wk.diff.ignoreSpace': 'Ignore spaces', 'wk.diff.ignoreCase': 'Ignore case', 'wk.diff.view': 'View', 'wk.diff.unified': 'Unified', 'wk.diff.side': 'Side by side',
    'wk.diff.same': 'The two texts are identical.', 'wk.diff.summary': '{added} added, {removed} removed.', 'wk.diff.tooBig': 'Too many lines (over {n}). Compare smaller pieces.',
    'wk.date.input': 'Date, time or timestamp', 'wk.date.inputPh': '1700000000, 2026-11-25T10:00:00Z, 25/11/2026 10:00, now', 'wk.date.now': 'Now', 'wk.date.tz': 'Time zone', 'wk.date.invalid': 'Date not understood.', 'wk.date.localNote': 'No time zone in what you typed: it was read as the local time of this device.',
    'wk.date.iso': 'ISO 8601 (UTC)', 'wk.date.epochS': 'Seconds since 1970', 'wk.date.epochMs': 'Milliseconds since 1970', 'wk.date.zoned': 'In the chosen time zone', 'wk.date.utc': 'UTC', 'wk.date.relative': 'Relative', 'wk.date.weekday': 'Day of the week',
    'wk.date.diff': 'Difference between two dates', 'wk.date.from': 'From', 'wk.date.to': 'To', 'wk.date.diffResult': '{days} days, that is {hours} hours or {minutes} minutes ({iso}).', 'wk.date.duration': 'ISO 8601 duration', 'wk.date.durationPh': 'P1DT2H30M', 'wk.date.durationResult': '{seconds} seconds, {hours} hours, {days} days.', 'wk.date.durationBad': 'Duration not understood (example: P1DT2H30M).',
    'wk.gen.uuid': 'UUID v4', 'wk.gen.string': 'Random string', 'wk.gen.length': 'Length', 'wk.gen.sets': 'Characters', 'wk.gen.set.lower': 'lowercase', 'wk.gen.set.upper': 'uppercase', 'wk.gen.set.digits': 'digits', 'wk.gen.set.symbols': 'symbols', 'wk.gen.set.accents': 'accents', 'wk.gen.set.emoji': 'emoji',
    'wk.gen.number': 'Random number', 'wk.gen.min': 'Min', 'wk.gen.max': 'Max', 'wk.gen.lorem': 'Lorem ipsum', 'wk.gen.words': 'Words', 'wk.gen.generate': 'Generate', 'wk.gen.five': 'Five at once',
    'wk.gen.limit': 'Text of an exact length', 'wk.gen.limitHelp': 'To test field limits: 255, 256, 1000… Lengths are counted in characters; the UTF-16 and byte counts are shown because a database or an API may count differently.',
    'wk.gen.kind': 'Content', 'wk.gen.kind.ascii': 'letters and digits', 'wk.gen.kind.accents': 'accented letters', 'wk.gen.kind.emoji': 'emoji', 'wk.gen.kind.mix': 'mixed',
    'wk.gen.boundary': 'Classic boundary values', 'wk.gen.boundaryHelp': 'Values that often break a form or an API. Click one to copy it.', 'wk.gen.b.text': 'Text field', 'wk.gen.b.number': 'Number field', 'wk.gen.b.date': 'Date field',
    'wk.gen.b.empty': '(empty)', 'wk.gen.b.spaces': '({n} spaces)', 'wk.gen.b.long': '({n} characters)',
    'wk.how': 'What this tool does and does not do', 'wk.how1': 'Everything runs in your browser: nothing you paste is sent or stored.', 'wk.how2': 'Encodings are reversible transformations, not encryption: Base64 hides nothing. To protect a file, use the "Encrypt" tool.',
    'wk.how3': 'Regular expressions use the JavaScript engine of your browser: a few syntaxes differ in other languages (lookbehind, possessive quantifiers).'
  },
  fr: {
    'wk.why': 'Les conversions et les contrôles de tous les jours d’un testeur, au même endroit : encodages, JSON, expressions régulières, comparaison de textes, dates et données d’essai. Rien de ce que vous collez ne quitte votre navigateur.',
    'wk.tab.encode': 'Encoder / décoder', 'wk.tab.json': 'JSON', 'wk.tab.regex': 'Expressions régulières', 'wk.tab.diff': 'Comparer deux textes', 'wk.tab.dates': 'Dates', 'wk.tab.generate': 'Données d’essai',
    'wk.copy': 'Copier', 'wk.clear': 'Effacer', 'wk.swap': 'Reprendre le résultat en entrée', 'wk.input': 'Entrée', 'wk.output': 'Résultat', 'wk.inputPh': 'Collez ou tapez ici',
    'wk.detected': 'On dirait {format}. Le décoder ?', 'wk.detected.base64': 'du Base64', 'wk.detected.hex': 'de l’hexadécimal', 'wk.detected.url': 'un texte encodé pour une URL', 'wk.detected.html': 'du texte avec des entités HTML', 'wk.detected.json': 'du JSON',
    'wk.op': 'Conversion', 'wk.direction': 'Sens', 'wk.encode': 'Encoder', 'wk.decode': 'Décoder',
    'wk.op.base64': 'Base64', 'wk.op.base64url': 'Base64 pour URL', 'wk.op.url': 'URL (une valeur)', 'wk.op.urlFull': 'URL (adresse entière)', 'wk.op.hex': 'Hexadécimal', 'wk.op.html': 'Entités HTML', 'wk.op.htmlAll': 'Entités HTML (tout caractère non ASCII aussi)', 'wk.op.unicode': 'Points de code Unicode', 'wk.op.utf8': 'Octets UTF-8', 'wk.op.base32': 'Base32', 'wk.op.qp': 'Quoted-printable (e-mails)', 'wk.op.punycode': 'Punycode (noms de domaine accentués)', 'wk.op.rot13': 'ROT13',
    'wk.err.notBase32': 'Ce n’est pas du Base32 valide (lettres A à Z et chiffres 2 à 7).', 'wk.err.notQp': 'Ce n’est pas du quoted-printable valide (un « = » non suivi de deux chiffres hexadécimaux).', 'wk.err.notDomain': 'Tapez un nom de domaine, comme société.fr ou xn--socit-esab.fr.',
    'wk.json.bigInt': 'Attention : ce JSON contient des nombres entiers trop grands pour être gardés exactement ({list}). Le formatage les arrondit, comme le font beaucoup de programmes en lisant ce fichier. Pour les garder intacts, il faut les écrire comme du texte, entre guillemets.',
    'wk.stats': '{units} unités UTF-16 · {points} caractères · {bytes} octets · {lines} lignes · {words} mots',
    'wk.err.notBase64': 'Ce n’est pas du Base64 valide.', 'wk.err.notHex': 'Ce n’est pas de l’hexadécimal valide (paires de 0-9 a-f).', 'wk.err.notUrlEncoded': 'Ce n’est pas un texte encodé pour URL valide (un % isolé).', 'wk.err.notJsonString': 'Ce n’est pas une chaîne JSON.', 'wk.err.binary': 'Les octets décodés ne sont pas du texte ({n} octets). Affichés en hexadécimal.',
    'wk.json.format': 'Mettre en forme', 'wk.json.compact': 'Compacter', 'wk.json.sort': 'Trier les clés', 'wk.json.escape': 'Échapper en chaîne JSON', 'wk.json.unescape': 'Déséchapper une chaîne JSON', 'wk.json.indent': 'Indentation', 'wk.json.tab': 'tabulation',
    'wk.json.ok': 'JSON valide : {kind}, {size}.', 'wk.json.bad': 'JSON invalide ligne {line}, colonne {column} : {message}', 'wk.json.kind.object': 'objet de {n} clés', 'wk.json.kind.array': 'tableau de {n} éléments', 'wk.json.kind.other': 'une valeur seule',
    'wk.re.pattern': 'Motif', 'wk.re.flags': 'Drapeaux', 'wk.re.text': 'Texte d’essai', 'wk.re.replace': 'Remplacement (facultatif, $1 ou $<nom>)', 'wk.re.matches.one': '{n} correspondance', 'wk.re.matches.other': '{n} correspondances', 'wk.re.none': 'Aucune correspondance.', 'wk.re.working': 'Recherche en cours...',
    'wk.re.tooSlow': 'Ce motif est trop coûteux sur ce texte : arrêté après 2 secondes. Les répétitions imbriquées comme (a+)+ peuvent demander un temps qui explose avec la longueur du texte. C’est aussi ainsi qu’un simple champ de formulaire peut figer un serveur (une attaque appelée ReDoS).', 'wk.re.error': 'Expression invalide : {message}',
    'wk.re.groups': 'Groupes', 'wk.re.preview': 'Aperçu du remplacement', 'wk.re.replaced.one': '{n} remplacement', 'wk.re.replaced.other': '{n} remplacements', 'wk.re.truncated': 'Seules les 1 000 premières correspondances sont listées.',
    'wk.re.cheat': 'Aide-mémoire', 'wk.re.cheat1': '. n’importe quel caractère · \\d chiffre · \\w lettre, chiffre ou _ · \\s espace · \\b limite de mot', 'wk.re.cheat2': '* zéro ou plus · + un ou plus · ? facultatif · {n,m} entre n et m · *? le plus court possible',
    'wk.re.cheat3': '[abc] un parmi · [^abc] aucun parmi · (a|b) a ou b · (?<nom>…) groupe nommé · (?:…) groupe sans capture', 'wk.re.cheat4': '^ début · $ fin · drapeaux : g toutes, i sans casse, m ^ et $ par ligne, s le point inclut les sauts de ligne, u Unicode',
    'wk.re.f.g': 'toutes', 'wk.re.f.i': 'sans casse', 'wk.re.f.m': 'multiligne', 'wk.re.f.s': 'point = tout', 'wk.re.f.u': 'Unicode',
    'wk.diff.a': 'Texte d’origine', 'wk.diff.b': 'Nouveau texte', 'wk.diff.ignoreSpace': 'Ignorer les espaces', 'wk.diff.ignoreCase': 'Ignorer la casse', 'wk.diff.view': 'Affichage', 'wk.diff.unified': 'Unifié', 'wk.diff.side': 'Côte à côte',
    'wk.diff.same': 'Les deux textes sont identiques.', 'wk.diff.summary': '{added} ajoutées, {removed} retirées.', 'wk.diff.tooBig': 'Trop de lignes (plus de {n}). Comparez des morceaux plus petits.',
    'wk.date.input': 'Date, heure ou horodatage', 'wk.date.inputPh': '1700000000, 2026-11-25T10:00:00Z, 25/11/2026 10:00, maintenant', 'wk.date.now': 'Maintenant', 'wk.date.tz': 'Fuseau horaire', 'wk.date.invalid': 'Date non comprise.', 'wk.date.localNote': 'Pas de fuseau dans votre saisie : elle a été lue à l’heure locale de cet appareil.',
    'wk.date.iso': 'ISO 8601 (UTC)', 'wk.date.epochS': 'Secondes depuis 1970', 'wk.date.epochMs': 'Millisecondes depuis 1970', 'wk.date.zoned': 'Dans le fuseau choisi', 'wk.date.utc': 'UTC', 'wk.date.relative': 'Relatif', 'wk.date.weekday': 'Jour de la semaine',
    'wk.date.diff': 'Différence entre deux dates', 'wk.date.from': 'De', 'wk.date.to': 'À', 'wk.date.diffResult': '{days} jours, soit {hours} heures ou {minutes} minutes ({iso}).', 'wk.date.duration': 'Durée ISO 8601', 'wk.date.durationPh': 'P1DT2H30M', 'wk.date.durationResult': '{seconds} secondes, {hours} heures, {days} jours.', 'wk.date.durationBad': 'Durée non comprise (exemple : P1DT2H30M).',
    'wk.gen.uuid': 'UUID v4', 'wk.gen.string': 'Chaîne aléatoire', 'wk.gen.length': 'Longueur', 'wk.gen.sets': 'Caractères', 'wk.gen.set.lower': 'minuscules', 'wk.gen.set.upper': 'majuscules', 'wk.gen.set.digits': 'chiffres', 'wk.gen.set.symbols': 'symboles', 'wk.gen.set.accents': 'accents', 'wk.gen.set.emoji': 'emoji',
    'wk.gen.number': 'Nombre aléatoire', 'wk.gen.min': 'Min', 'wk.gen.max': 'Max', 'wk.gen.lorem': 'Lorem ipsum', 'wk.gen.words': 'Mots', 'wk.gen.generate': 'Générer', 'wk.gen.five': 'Cinq d’un coup',
    'wk.gen.limit': 'Texte d’une longueur exacte', 'wk.gen.limitHelp': 'Pour tester les limites des champs : 255, 256, 1000… La longueur est comptée en caractères ; les comptes UTF-16 et en octets sont affichés car une base de données ou une API peut compter autrement.',
    'wk.gen.kind': 'Contenu', 'wk.gen.kind.ascii': 'lettres et chiffres', 'wk.gen.kind.accents': 'lettres accentuées', 'wk.gen.kind.emoji': 'emoji', 'wk.gen.kind.mix': 'mélange',
    'wk.gen.boundary': 'Valeurs limites classiques', 'wk.gen.boundaryHelp': 'Des valeurs qui cassent souvent un formulaire ou une API. Cliquez sur l’une d’elles pour la copier.', 'wk.gen.b.text': 'Champ texte', 'wk.gen.b.number': 'Champ nombre', 'wk.gen.b.date': 'Champ date',
    'wk.gen.b.empty': '(vide)', 'wk.gen.b.spaces': '({n} espaces)', 'wk.gen.b.long': '({n} caractères)',
    'wk.how': 'Ce que fait cet outil, et ce qu’il ne fait pas', 'wk.how1': 'Tout tourne dans votre navigateur : rien de ce que vous collez n’est envoyé ni enregistré.', 'wk.how2': 'Les encodages sont des transformations réversibles, pas du chiffrement : le Base64 ne cache rien. Pour protéger un fichier, utilisez l’outil « Chiffrer ».',
    'wk.how3': 'Les expressions régulières utilisent le moteur JavaScript de votre navigateur : quelques syntaxes diffèrent dans d’autres langages (lookbehind, quantificateurs possessifs).'
  }
};

const TABS = ['encode', 'json', 'regex', 'diff', 'dates', 'generate'];
const OPS = ['base64', 'base64url', 'base32', 'url', 'urlFull', 'hex', 'html', 'htmlAll', 'unicode', 'utf8', 'qp', 'punycode', 'rot13'];
const hexOfBytes = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join(' ');

export async function mount(root, params) {
  const state = { tab: TABS.includes(params) ? params : 'encode' };
  const tabs = h('div', { class: 'tb-tabs', role: 'tablist' });
  const panel = h('section', { class: 'tb-panel tb-stack' });
  /* chaque étiquette est reliée à son champ : un lecteur d'écran annonce « Motif, zone de saisie » et non « zone de saisie » */
  let fieldSeq = 0;
  const field = (label, el) => {
    const id = 'wkField' + (++fieldSeq);
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { if (!el.id) el.id = id; return h('div', null, h('label', { class: 'tb-label', for: el.id, i18n: label }), el); }
    if (!el.getAttribute('role')) el.setAttribute('role', 'group');
    el.setAttribute('aria-labelledby', id + 'Label');
    return h('div', null, h('span', { class: 'tb-label', id: id + 'Label', i18n: label }), el);
  };
  const regexRunner = createRegexRunner();
  const copyBtn = (get, key = 'wk.copy') => h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { const v = get(); if (v) copyText(v); } }, icon('copy', 15), h('span', { i18n: key }));
  const select = (opts, value, onchange, keyPrefix) => { const s = h('select', { class: 'tb-select', onchange: e => onchange(e.target.value) }, opts.map(o => h('option', { value: o, i18n: keyPrefix ? keyPrefix + o : undefined, text: keyPrefix ? undefined : o, selected: o === value }))); return s; };
  const check = (key, checked, onchange) => h('label', { class: 'tb-check' }, h('input', { type: 'checkbox', checked, onchange: e => onchange(e.target.checked) }), h('span', { i18n: key }));

  function paintTabs() {
    clear(tabs, TABS.map(k => h('button', { class: 'tb-tab', type: 'button', role: 'tab', 'aria-selected': String(state.tab === k), i18n: 'wk.tab.' + k, onclick: () => { if (state.tab === k) return; state.tab = k; paintTabs(); paintPanel(); } })));
  }
  function paintPanel() { regexRunner.stop(); clear(panel, PANELS[state.tab]()); }

  /* ---------- encoder / décoder ---------- */
  function encodePanel() {
    const st = { op: 'base64', decode: false };
    const input = h('textarea', { class: 'tb-textarea wk-area', rows: '6', spellcheck: 'false', i18nPh: 'wk.inputPh' });
    const output = h('pre', { class: 'tb-output wk-out', text: '' });
    const note = h('p', { class: 'tb-hint' }), hint = h('div', { 'aria-live': 'polite' });
    const stats = h('p', { class: 'tb-hint tb-small' });
    const run = () => {
      const v = input.value;
      clear(hint);
      const s = W.textStats(v); stats.textContent = v ? t('wk.stats', { units: fmt(s.units), points: fmt(s.points), bytes: fmt(s.bytes), lines: fmt(s.lines), words: fmt(s.words) }) : '';
      note.textContent = ''; output.className = 'tb-output wk-out';
      if (!v) { output.textContent = ''; return; }
      const d = W.detect(v);
      if (d && d !== 'json' && !st.decode) hint.append(h('p', { class: 'tb-note info' }, t('wk.detected', { format: t('wk.detected.' + d) }), ' ', h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { st.op = d === 'url' ? 'url' : d; st.decode = true; opSel.value = st.op; dirSel.value = 'decode'; run(); } }, h('span', { i18n: 'wk.decode' }))));
      try {
        let r;
        if (!st.decode) r = ({ base64: () => W.base64Encode(v), base64url: () => W.base64Encode(v, true), url: () => W.urlEncode(v), urlFull: () => W.urlEncode(v, true), hex: () => W.hexEncode(v), html: () => W.htmlEncode(v), htmlAll: () => W.htmlEncode(v, true), unicode: () => W.codePoints(v), utf8: () => W.utf8Bytes(v), base32: () => W.base32Encode(v), qp: () => W.qpEncode(v), punycode: () => W.punycodeEncode(v), rot13: () => W.rot13(v) })[st.op]();
        else r = ({ base64: () => W.base64Decode(v), base64url: () => W.base64Decode(v), url: () => W.urlDecode(v), urlFull: () => W.urlDecode(v, false), hex: () => W.hexDecode(v), html: () => W.htmlDecode(v), htmlAll: () => W.htmlDecode(v), unicode: () => W.fromCodePoints(v), utf8: () => W.hexDecode(v), base32: () => W.base32Decode(v), qp: () => W.qpDecode(v), punycode: () => W.punycodeDecode(v), rot13: () => W.rot13(v) })[st.op]();
        if (r && typeof r === 'object' && r.bytes) { output.textContent = hexOfBytes(r.bytes); note.textContent = t('wk.err.binary', { n: fmt(r.bytes.length) }); }
        else output.textContent = r;
      } catch (e) { output.textContent = ''; output.className = 'tb-output wk-out bad'; note.textContent = t('wk.err.' + (strings.en['wk.err.' + e.message] ? e.message : 'notBase64')); }
    };
    const opSel = select(OPS, st.op, v => { st.op = v; run(); }, 'wk.op.');
    const dirSel = select(['encode', 'decode'], 'encode', v => { st.decode = v === 'decode'; run(); }, 'wk.');
    input.addEventListener('input', debounce(run, 120));
    return [
      h('div', { class: 'tb-cols' }, field('wk.op', opSel), field('wk.direction', dirSel)),
      field('wk.input', input), stats, hint,
      field('wk.output', output), note,
      h('div', { class: 'tb-row' }, copyBtn(() => output.textContent),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { if (output.textContent) { input.value = output.textContent; st.decode = !st.decode; dirSel.value = st.decode ? 'decode' : 'encode'; run(); } } }, icon('refresh', 15), h('span', { i18n: 'wk.swap' })),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = ''; run(); input.focus(); } }, h('span', { i18n: 'wk.clear' })))
    ];
  }

  /* ---------- JSON ---------- */
  function jsonPanel() {
    const st = { indent: '2', sort: false };
    const input = h('textarea', { class: 'tb-textarea wk-area mono', rows: '10', spellcheck: 'false', i18nPh: 'wk.inputPh' });
    const status = h('div', { 'aria-live': 'polite' });
    const sizeText = n => n >= 1048576 ? fmt(Math.round(n / 104857.6) / 10) + ' Mo' : n >= 1024 ? fmt(Math.round(n / 102.4) / 10) + ' Ko' : fmt(n) + ' o';
    const show = r => {
      if (r.ok) {
        const v = W.jsonParse(r.out).value;
        const kind = Array.isArray(v) ? t('wk.json.kind.array', { n: fmt(v.length) }) : v && typeof v === 'object' ? t('wk.json.kind.object', { n: fmt(Object.keys(v).length) }) : t('wk.json.kind.other');
        input.value = r.out; clear(status, h('p', { class: 'tb-note ok', text: t('wk.json.ok', { kind, size: sizeText(new TextEncoder().encode(r.out).length) }) }));
      } else clear(status, h('p', { class: 'tb-note bad', role: 'alert', text: t('wk.json.bad', { line: fmt(r.line), column: fmt(r.column), message: r.message }) }));
    };
    const act = fn => () => { if (!input.value.trim()) return; try { const big = W.jsonBigInts(input.value); show(fn(input.value)); if (big.length) status.append(h('p', { class: 'tb-note warn', role: 'alert', text: t('wk.json.bigInt', { list: big.slice(0, 5).join(', ') }) })); } catch (e) { clear(status, h('p', { class: 'tb-note bad', role: 'alert', text: t('wk.err.' + (strings.en['wk.err.' + e.message] ? e.message : 'notJsonString')) })); } };
    return [
      field('wk.input', input),
      h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn', type: 'button', onclick: act(v => W.jsonFormat(v, st.indent, st.sort)) }, icon('text', 15), h('span', { i18n: 'wk.json.format' })),
        h('button', { class: 'tb-btn ghost', type: 'button', onclick: act(v => W.jsonCompact(v)) }, h('span', { i18n: 'wk.json.compact' })),
        h('span', { class: 'tb-row' }, h('span', { class: 'tb-small tb-dim', i18n: 'wk.json.indent' }), select(['2', '4', 'tab'], st.indent, v => { st.indent = v; }, null)),
        check('wk.json.sort', st.sort, v => { st.sort = v; })),
      h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: act(v => ({ ok: true, out: W.jsonEscape(v) })) }, h('span', { i18n: 'wk.json.escape' })),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: act(v => ({ ok: true, out: W.jsonUnescape(v) })) }, h('span', { i18n: 'wk.json.unescape' })),
        copyBtn(() => input.value),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = ''; clear(status); input.focus(); } }, h('span', { i18n: 'wk.clear' }))),
      status
    ];
  }

  /* ---------- expressions régulières ---------- */
  function regexPanel() {
    const st = { flags: new Set(['g']) };
    const pattern = h('input', { class: 'tb-input mono', type: 'text', spellcheck: 'false', autocomplete: 'off', placeholder: '(?<year>\\d{4})-(?<month>\\d{2})' });
    const text = h('textarea', { class: 'tb-textarea wk-area', rows: '6', spellcheck: 'false', i18nPh: 'wk.inputPh' });
    const repl = h('input', { class: 'tb-input mono', type: 'text', spellcheck: 'false', autocomplete: 'off', placeholder: '$<month>/$<year>' });
    const out = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
    const flagsRow = h('div', { class: 'tb-row' }, ['g', 'i', 'm', 's', 'u'].map(f => check('wk.re.f.' + f, st.flags.has(f), v => { if (v) st.flags.add(f); else st.flags.delete(f); run(); })));
    let slow = 0;
    const run = async () => {
      clearTimeout(slow);
      if (!pattern.value) { regexRunner.stop(); clear(out); return; }
      const flags = [...st.flags].join('');
      const source = text.value;
      /* le message d'attente n'apparaît que si le calcul traîne : pas de clignotement à chaque frappe */
      slow = setTimeout(() => clear(out, h('p', { class: 'tb-dim', i18n: 'wk.re.working' })), 300);
      const res = await regexRunner.run({ pattern: pattern.value, flags, text: source, replacement: repl.value });
      if (res.stale) return;   // une frappe plus récente a pris le relais
      clearTimeout(slow);
      clear(out);
      if (res.timeout) { out.append(h('p', { class: 'tb-note bad', role: 'alert', i18n: 'wk.re.tooSlow' })); return; }
      const r = res.test;
      if (!r.ok) { out.append(h('p', { class: 'tb-note bad', role: 'alert', text: t('wk.re.error', { message: r.error }) })); return; }
      if (!r.matches.length) { out.append(h('p', { class: 'tb-note warn', i18n: 'wk.re.none' })); return; }
      const pre = h('pre', { class: 'tb-output wk-out wk-marked' });
      let pos = 0;
      for (const m of r.matches) { pre.append(source.slice(pos, m.index), h('mark', { text: m.match || '∅' })); pos = m.end; }
      pre.append(source.slice(pos));
      out.append(h('p', { class: 'tb-note ok', text: (r.matches.length === 1 ? t('wk.re.matches.one', { n: '1' }) : t('wk.re.matches.other', { n: fmt(r.matches.length) })) + (r.truncated ? ' ' + t('wk.re.truncated') : '') }), pre);
      const withGroups = r.matches.filter(m => m.captures.length).slice(0, 50);
      if (withGroups.length) out.append(h('div', null, h('span', { class: 'tb-label', i18n: 'wk.re.groups' }), h('div', { class: 'tb-scroll' }, h('table', { class: 'tb-table wk-groups' },
        h('thead', null, h('tr', null, h('th', { text: '#' }), h('th', { text: 'match' }), ...withGroups[0].captures.map((_, i) => h('th', { text: Object.keys(withGroups[0].groups)[i] ? Object.keys(withGroups[0].groups)[i] : '$' + (i + 1) })))),
        h('tbody', null, withGroups.map((m, i) => h('tr', null, h('td', { class: 'mono', text: String(i + 1) }), h('td', { class: 'mono', text: m.match }), ...m.captures.map(c => h('td', { class: 'mono', text: c === undefined ? '' : c })))))))));
      const rr = res.replace;
      if (rr) { if (rr.ok) out.append(h('div', null, h('span', { class: 'tb-label', i18n: 'wk.re.preview' }), h('pre', { class: 'tb-output wk-out', text: rr.out }), h('p', { class: 'tb-hint', text: rr.count === 1 ? t('wk.re.replaced.one', { n: '1' }) : t('wk.re.replaced.other', { n: fmt(rr.count) }) }), h('div', { class: 'tb-row' }, copyBtn(() => rr.out)))); }
    };
    for (const el of [pattern, text, repl]) el.addEventListener('input', debounce(run, 150));
    return [
      field('wk.re.pattern', pattern), field('wk.re.flags', flagsRow), field('wk.re.text', text), field('wk.re.replace', repl),
      h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { pattern.value = ''; text.value = ''; repl.value = ''; clearTimeout(slow); regexRunner.stop(); clear(out); pattern.focus(); } }, h('span', { i18n: 'wk.clear' }))),
      out,
      h('details', { class: 'tb-more' }, h('summary', { i18n: 'wk.re.cheat' }), h('div', null, ['wk.re.cheat1', 'wk.re.cheat2', 'wk.re.cheat3', 'wk.re.cheat4'].map(k => h('p', { class: 'mono tb-small', i18n: k }))))
    ];
  }

  /* ---------- comparaison ---------- */
  function diffPanel() {
    const st = { ignoreSpace: false, ignoreCase: false, view: 'side' };
    const a = h('textarea', { class: 'tb-textarea wk-area mono', rows: '8', spellcheck: 'false', i18nPh: 'wk.inputPh' });
    const b = h('textarea', { class: 'tb-textarea wk-area mono', rows: '8', spellcheck: 'false', i18nPh: 'wk.inputPh' });
    const out = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
    const cell = (op, cls) => op && op.parts ? h('td', { class: 'wk-cell ' + cls }, op.parts.map(p => (p.changed ? h('mark', { class: 'wk-chg', text: p.text }) : p.text))) : h('td', { class: 'wk-cell ' + cls, text: op ? op.text : '' });
    const run = () => {
      clear(out);
      if (!a.value && !b.value) return;
      const r = W.diffLines(a.value, b.value, st);
      if (!r.ok) { out.append(h('p', { class: 'tb-note warn', text: t('wk.diff.tooBig', { n: fmt(r.max) }) })); return; }
      if (r.same) { out.append(h('p', { class: 'tb-note ok', i18n: 'wk.diff.same' })); return; }
      out.append(h('p', { class: 'tb-note info', text: t('wk.diff.summary', { added: fmt(r.added), removed: fmt(r.removed) }) }));
      if (st.view === 'unified') out.append(h('pre', { class: 'tb-output wk-out wk-diff' }, r.ops.map(o => h('span', { class: 'wk-' + o.type }, (o.type === 'add' ? '+ ' : o.type === 'del' ? '- ' : '  '), o.parts ? o.parts.map(p => (p.changed ? h('mark', { class: 'wk-chg', text: p.text }) : p.text)) : o.text, '\n'))));
      else {
        const rows = [];
        let i = 0;
        while (i < r.ops.length) {
          const o = r.ops[i];
          if (o.type === 'eq') { rows.push([o, o]); i++; continue; }
          const dels = [], adds = [];
          while (i < r.ops.length && r.ops[i].type !== 'eq') { (r.ops[i].type === 'del' ? dels : adds).push(r.ops[i]); i++; }
          for (let k = 0; k < Math.max(dels.length, adds.length); k++) rows.push([dels[k] || null, adds[k] || null]);
        }
        out.append(h('div', { class: 'tb-scroll' }, h('table', { class: 'wk-side' }, h('tbody', null, rows.map(([l, rgt]) => h('tr', null,
          h('td', { class: 'wk-n', text: l ? String(l.a) : '' }), cell(l, l ? (l.type === 'eq' ? '' : 'wk-del') : 'wk-empty'),
          h('td', { class: 'wk-n', text: rgt ? String(rgt.b) : '' }), cell(rgt, rgt ? (rgt.type === 'eq' ? '' : 'wk-add') : 'wk-empty')))))));
      }
      out.append(h('div', { class: 'tb-row' }, copyBtn(() => W.diffUnified(r.ops))));
    };
    for (const el of [a, b]) el.addEventListener('input', debounce(run, 200));
    return [
      h('div', { class: 'tb-cols' }, field('wk.diff.a', a), field('wk.diff.b', b)),
      h('div', { class: 'tb-row' }, check('wk.diff.ignoreSpace', false, v => { st.ignoreSpace = v; run(); }), check('wk.diff.ignoreCase', false, v => { st.ignoreCase = v; run(); }),
        h('span', { class: 'tb-row' }, h('span', { class: 'tb-small tb-dim', i18n: 'wk.diff.view' }), select(['side', 'unified'], st.view, v => { st.view = v; run(); }, 'wk.diff.')),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { a.value = ''; b.value = ''; clear(out); } }, h('span', { i18n: 'wk.clear' }))),
      out
    ];
  }

  /* ---------- dates ---------- */
  function datesPanel() {
    const zones = (() => { try { return Intl.supportedValuesOf('timeZone'); } catch (e) { return ['UTC', 'Africa/Casablanca', 'Africa/Ouagadougou', 'Europe/Paris', 'America/New_York', 'Asia/Tokyo']; } })();
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const st = { tz: zones.includes(local) ? local : 'UTC' };
    const input = h('input', { class: 'tb-input mono', type: 'text', spellcheck: 'false', autocomplete: 'off', i18nPh: 'wk.date.inputPh' });
    const tz = h('select', { class: 'tb-select', onchange: e => { st.tz = e.target.value; run(); } }, zones.map(z => h('option', { value: z, text: z, selected: z === st.tz })));
    const out = h('div', { 'aria-live': 'polite' });
    const run = () => {
      clear(out);
      if (!input.value.trim()) return;
      const d = W.describeDate(input.value, st.tz, getLang() === 'fr' ? 'fr' : 'en');
      if (!d) { out.append(h('p', { class: 'tb-note warn', i18n: 'wk.date.invalid' })); return; }
      const rows = [['wk.date.iso', d.iso], ['wk.date.epochS', String(d.epochS)], ['wk.date.epochMs', String(d.epochMs)], ['wk.date.zoned', d.zoned + (d.offset ? ' (' + d.offset + ')' : '')], ['wk.date.utc', d.utc], ['wk.date.weekday', d.weekday], ['wk.date.relative', d.relative]];
      out.append(h('dl', { class: 'tb-kv wk-kv' }, rows.map(([k, v]) => [h('dt', { i18n: k }), h('dd', null, h('span', { class: 'mono', text: v }), ' ', copyBtn(() => v))])));
      if (W.dateInputKind(input.value) === 'local') out.append(h('p', { class: 'tb-hint', i18n: 'wk.date.localNote' }));
    };
    input.addEventListener('input', debounce(run, 150));
    const from = h('input', { class: 'tb-input mono', type: 'text', spellcheck: 'false', autocomplete: 'off', i18nPh: 'wk.date.inputPh' });
    const to = h('input', { class: 'tb-input mono', type: 'text', spellcheck: 'false', autocomplete: 'off', i18nPh: 'wk.date.inputPh' });
    const diffOut = h('p', { class: 'tb-hint' });
    const runDiff = () => { const r = W.dateDiff(from.value, to.value); diffOut.textContent = r ? t('wk.date.diffResult', { days: fmt(Math.round(r.days * 100) / 100), hours: fmt(Math.round(r.hours * 10) / 10), minutes: fmt(Math.round(r.minutes)), iso: (r.sign < 0 ? '-' : '') + r.iso }) : ''; };
    for (const el of [from, to]) el.addEventListener('input', debounce(runDiff, 150));
    const dur = h('input', { class: 'tb-input mono', type: 'text', spellcheck: 'false', autocomplete: 'off', i18nPh: 'wk.date.durationPh' });
    const durOut = h('p', { class: 'tb-hint' });
    dur.addEventListener('input', debounce(() => { if (!dur.value.trim()) { durOut.textContent = ''; return; } const s = W.parseDuration(dur.value); durOut.textContent = s === null ? t('wk.date.durationBad') : t('wk.date.durationResult', { seconds: fmt(s), hours: fmt(Math.round(s / 36) / 100), days: fmt(Math.round(s / 864) / 100) }); }, 150));
    return [
      h('div', { class: 'tb-cols' }, field('wk.date.input', input), field('wk.date.tz', tz)),
      h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = String(Math.floor(Date.now() / 1000)); run(); } }, h('span', { i18n: 'wk.date.now' })), h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = ''; run(); } }, h('span', { i18n: 'wk.clear' }))),
      out,
      h('h3', { class: 'wk-h', i18n: 'wk.date.diff' }), h('div', { class: 'tb-cols' }, field('wk.date.from', from), field('wk.date.to', to)), diffOut,
      h('h3', { class: 'wk-h', i18n: 'wk.date.duration' }), dur, durOut
    ];
  }

  /* ---------- générateurs ---------- */
  function generatePanel() {
    const st = { len: 16, sets: new Set(['lower', 'upper', 'digits']), min: 1, max: 100, words: 50, limit: 255, kind: 'ascii' };
    const out = h('pre', { class: 'tb-output wk-out', 'aria-live': 'polite' });
    const meta = h('p', { class: 'tb-hint' });
    const show = (v, info) => { out.textContent = v; meta.textContent = info || ''; };
    const num = (label, value, onchange, min, max) => field(label, h('input', { class: 'tb-input', type: 'number', value: String(value), min: String(min), max: String(max), onchange: e => onchange(+e.target.value || 0) }));
    const limitInfo = v => { const s = W.textStats(v); return t('wk.stats', { units: fmt(s.units), points: fmt(s.points), bytes: fmt(s.bytes), lines: fmt(s.lines), words: fmt(s.words) }); };
    const bound = kind => h('div', { class: 'tb-chips' }, W.boundaryValues(kind).map(v => h('button', { class: 'tb-chip wk-chip', type: 'button', onclick: () => copyText(v) }, h('b', { text: v === '' ? t('wk.gen.b.empty') : /^\s+$/.test(v) ? t('wk.gen.b.spaces', { n: fmt(v.length) }) : v.length > 40 ? t('wk.gen.b.long', { n: fmt([...v].length) }) : v }))));
    return [
      h('div', { class: 'tb-cols' },
        h('div', { class: 'tb-stack' },
          h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn', type: 'button', onclick: () => show(W.uuid4()) }, icon('refresh', 15), h('span', { i18n: 'wk.gen.uuid' })), h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => show(Array.from({ length: 5 }, W.uuid4).join('\n')) }, h('span', { i18n: 'wk.gen.five' }))),
          h('h3', { class: 'wk-h', i18n: 'wk.gen.string' }),
          h('div', { class: 'tb-cols' }, num('wk.gen.length', st.len, v => { st.len = Math.min(Math.max(v, 1), 10000); }, 1, 10000)),
          h('div', { class: 'tb-row' }, ['lower', 'upper', 'digits', 'symbols', 'accents', 'emoji'].map(k => check('wk.gen.set.' + k, st.sets.has(k), v => { if (v) st.sets.add(k); else st.sets.delete(k); }))),
          h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => { const v = W.randomString(st.len, [...st.sets]); show(v, limitInfo(v)); } }, icon('refresh', 15), h('span', { i18n: 'wk.gen.generate' })), h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => show(Array.from({ length: 5 }, () => W.randomString(st.len, [...st.sets])).join('\n')) }, h('span', { i18n: 'wk.gen.five' }))),
          h('h3', { class: 'wk-h', i18n: 'wk.gen.number' }),
          h('div', { class: 'tb-cols' }, num('wk.gen.min', st.min, v => { st.min = v; }, -1e15, 1e15), num('wk.gen.max', st.max, v => { st.max = v; }, -1e15, 1e15)),
          h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => show(String(W.randomInt(st.min, st.max))) }, icon('refresh', 15), h('span', { i18n: 'wk.gen.generate' })), h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => show(Array.from({ length: 5 }, () => W.randomInt(st.min, st.max)).join('\n')) }, h('span', { i18n: 'wk.gen.five' }))),
          h('h3', { class: 'wk-h', i18n: 'wk.gen.lorem' }),
          h('div', { class: 'tb-cols' }, num('wk.gen.words', st.words, v => { st.words = Math.min(Math.max(v, 1), 2000); }, 1, 2000)),
          h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => { const v = W.lorem(st.words); show(v, limitInfo(v)); } }, icon('refresh', 15), h('span', { i18n: 'wk.gen.generate' })))),
        h('div', { class: 'tb-stack' },
          h('h3', { class: 'wk-h', i18n: 'wk.gen.limit' }), h('p', { class: 'tb-hint', i18n: 'wk.gen.limitHelp' }),
          h('div', { class: 'tb-cols' }, num('wk.gen.length', st.limit, v => { st.limit = Math.min(Math.max(v, 1), 100000); }, 1, 100000), field('wk.gen.kind', select(['ascii', 'accents', 'emoji', 'mix'], st.kind, v => { st.kind = v; }, 'wk.gen.kind.'))),
          h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => { const v = W.limitText(st.limit, st.kind); show(v, limitInfo(v)); } }, icon('refresh', 15), h('span', { i18n: 'wk.gen.generate' })), h('div', { class: 'tb-chips' }, [255, 256, 1000, 4000].map(n => h('button', { class: 'tb-chip wk-chip', type: 'button', onclick: () => { st.limit = n; const v = W.limitText(n, st.kind); show(v, limitInfo(v)); } }, h('b', { text: String(n) }))))),
          h('h3', { class: 'wk-h', i18n: 'wk.gen.boundary' }), h('p', { class: 'tb-hint', i18n: 'wk.gen.boundaryHelp' }),
          h('span', { class: 'tb-label', i18n: 'wk.gen.b.text' }), bound('text'),
          h('span', { class: 'tb-label', i18n: 'wk.gen.b.number' }), bound('number'),
          h('span', { class: 'tb-label', i18n: 'wk.gen.b.date' }), bound('date'))),
      field('wk.output', out), meta,
      h('div', { class: 'tb-row' }, copyBtn(() => out.textContent), h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => show('') }, h('span', { i18n: 'wk.clear' })))
    ];
  }

  const PANELS = { encode: encodePanel, json: jsonPanel, regex: regexPanel, diff: diffPanel, dates: datesPanel, generate: generatePanel };
  root.append(h('p', { class: 'tb-dim', i18n: 'wk.why' }), tabs, panel,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'wk.how' }), h('div', null, h('ul', null, ['wk.how1', 'wk.how2', 'wk.how3'].map(k => h('li', { i18n: k }))))));
  paintTabs(); paintPanel();
  return { refresh() { paintTabs(); paintPanel(); }, destroy() { regexRunner.stop(); } };
}
