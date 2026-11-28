/* Outil : générateur de mots de passe, de phrases de passe et de codes. */
import { randomPassword, pronounceable, pin, passphrase, secondsToCrack } from '../lib/random.js';
import { humanDuration } from '../lib/strength.js';
import { available } from '../data/manifest.js';
import { strings as pwStrings, durationText } from './password.js';
import { t, fmt, getLang } from '../lib/i18n.js';
import { h, icon, clear, copyText } from '../lib/dom.js';

export const strings = {
  en: {
    ...pwStrings.en,
    'gen.tab.phrase': 'Passphrase', 'gen.tab.random': 'Random password', 'gen.tab.say': 'Pronounceable', 'gen.tab.pin': 'PIN code',
    'gen.copy': 'Copy', 'gen.new': 'New one', 'gen.result': 'Generated password',
    'gen.bits': '{n} bits', 'gen.bitsHelp': 'Each extra bit doubles the number of possibilities.',
    'gen.level.0': 'Too weak', 'gen.level.1': 'Weak', 'gen.level.2': 'Fair', 'gen.level.3': 'Strong', 'gen.level.4': 'Very strong',
    'gen.crackFast': 'After a data leak, passwords badly protected', 'gen.crackSlow': 'After a data leak, passwords well protected',
    'gen.crackOnline': 'On a website with no limit',
    'gen.options': 'Settings',
    'gen.length': 'Length', 'gen.words': 'Number of words', 'gen.syllables': 'Number of syllables', 'gen.digitsCount': 'Number of digits',
    'gen.lower': 'Lowercase letters (a-z)', 'gen.upper': 'Capital letters (A-Z)', 'gen.digits': 'Digits (0-9)', 'gen.symbols': 'Symbols (!@#...)',
    'gen.easySymbols': 'Only symbols accepted almost everywhere', 'gen.noAmbiguous': 'Avoid look-alike characters (l, I, 1, O, 0)',
    'gen.lang': 'Language of the words', 'gen.lang.fr': 'French', 'gen.lang.en': 'English',
    'gen.sep': 'Separator', 'gen.sep.dash': 'Dash', 'gen.sep.space': 'Space', 'gen.sep.dot': 'Dot', 'gen.sep.none': 'None',
    'gen.capitalize': 'Capital letter on each word', 'gen.number': 'Add a two-digit number', 'gen.noAccents': 'Without accents (easier on any keyboard)', 'gen.minFour': 'Only words of 4 letters or more (clearer when read aloud)',
    'gen.letterFirst': 'Start with a letter (some sites require it)', 'gen.plainEnds': 'No symbol at the start or the end (safer when copying and pasting)',
    'gen.capital': 'One capital letter', 'gen.twoDigits': 'Add two digits',
    'gen.needOne': 'Choose at least one type of character.',
    'gen.batch': 'Generate five', 'gen.batchTitle': 'Five to choose from',
    'gen.phraseHelp': 'Words drawn at random from a list of {n} words. Easy to type and to remember, very hard to guess.',
    'gen.randomHelp': 'The strongest for its length. Best kept in a password manager.',
    'gen.sayHelp': 'Made of simple syllables: easier to read aloud or to type on a phone.',
    'gen.pinHelp': 'For a phone, a card or a lock. Obvious codes (1234, 0000, years) are never proposed.',
    'gen.how': 'Is this generator safe?',
    'gen.how1': 'The password is created in your browser with the secure random source of your device (crypto.getRandomValues). It is never sent or saved.',
    'gen.how2': 'Every possible result has exactly the same chance of being drawn. The strength shown is exact: it is the number of possible results, written in bits.',
    'gen.how3': 'Use a different password for each account, and keep them in a password manager. Turn on two-step verification where it exists.',
    'gen.how4': 'Above 80 bits, a random password is out of reach of any known attack.',
    'gen.credits': 'Word lists for passphrases: EFF Long Wordlist (Electronic Frontier Foundation, CC BY) for English, diceware-fr-alt list (Arthur Pons, MIT) for French. These passphrases are passwords, not wallet recovery phrases.'
  },
  fr: {
    ...pwStrings.fr,
    'gen.tab.phrase': 'Phrase de passe', 'gen.tab.random': 'Mot de passe aléatoire', 'gen.tab.say': 'Prononçable', 'gen.tab.pin': 'Code PIN',
    'gen.copy': 'Copier', 'gen.new': 'Un autre', 'gen.result': 'Mot de passe généré',
    'gen.bits': '{n} bits', 'gen.bitsHelp': 'Chaque bit en plus double le nombre de possibilités.',
    'gen.level.0': 'Trop faible', 'gen.level.1': 'Faible', 'gen.level.2': 'Moyen', 'gen.level.3': 'Solide', 'gen.level.4': 'Très solide',
    'gen.crackFast': 'Après une fuite de données, mots de passe mal protégés', 'gen.crackSlow': 'Après une fuite de données, mots de passe bien protégés',
    'gen.crackOnline': 'Sur un site sans limite',
    'gen.options': 'Réglages',
    'gen.length': 'Longueur', 'gen.words': 'Nombre de mots', 'gen.syllables': 'Nombre de syllabes', 'gen.digitsCount': 'Nombre de chiffres',
    'gen.lower': 'Minuscules (a-z)', 'gen.upper': 'Majuscules (A-Z)', 'gen.digits': 'Chiffres (0-9)', 'gen.symbols': 'Symboles (!@#...)',
    'gen.easySymbols': 'Seulement les symboles acceptés presque partout', 'gen.noAmbiguous': 'Éviter les caractères qui se ressemblent (l, I, 1, O, 0)',
    'gen.lang': 'Langue des mots', 'gen.lang.fr': 'Français', 'gen.lang.en': 'Anglais',
    'gen.sep': 'Séparateur', 'gen.sep.dash': 'Tiret', 'gen.sep.space': 'Espace', 'gen.sep.dot': 'Point', 'gen.sep.none': 'Aucun',
    'gen.capitalize': 'Majuscule à chaque mot', 'gen.number': 'Ajouter un nombre à deux chiffres', 'gen.noAccents': 'Sans accents (plus simple sur tous les claviers)', 'gen.minFour': 'Seulement des mots de 4 lettres et plus (plus clairs à dicter)',
    'gen.letterFirst': 'Commencer par une lettre (certains sites l’exigent)', 'gen.plainEnds': 'Pas de symbole au début ni à la fin (plus sûr au copier-coller)',
    'gen.capital': 'Une majuscule', 'gen.twoDigits': 'Ajouter deux chiffres',
    'gen.needOne': 'Choisissez au moins un type de caractère.',
    'gen.batch': 'En générer cinq', 'gen.batchTitle': 'Cinq au choix',
    'gen.phraseHelp': 'Des mots tirés au hasard dans une liste de {n} mots. Facile à taper et à retenir, très difficile à deviner.',
    'gen.randomHelp': 'Le plus solide à longueur égale. À garder dans un gestionnaire de mots de passe.',
    'gen.sayHelp': 'Fait de syllabes simples : plus facile à lire à voix haute ou à taper sur un téléphone.',
    'gen.pinHelp': 'Pour un téléphone, une carte ou un cadenas. Les codes évidents (1234, 0000, années) ne sont jamais proposés.',
    'gen.how': 'Ce générateur est-il sûr ?',
    'gen.how1': 'Le mot de passe est créé dans votre navigateur avec la source de hasard sûre de votre appareil (crypto.getRandomValues). Il n’est jamais envoyé ni enregistré.',
    'gen.how2': 'Tous les résultats possibles ont exactement la même chance d’être tirés. La robustesse affichée est exacte : c’est le nombre de résultats possibles, écrit en bits.',
    'gen.how3': 'Utilisez un mot de passe différent pour chaque compte et gardez-les dans un gestionnaire de mots de passe. Activez la validation en deux étapes quand elle existe.',
    'gen.how4': 'Au-delà de 80 bits, un mot de passe aléatoire est hors de portée de toute attaque connue.',
    'gen.credits': 'Listes de mots des phrases de passe : EFF Long Wordlist (Electronic Frontier Foundation, CC BY) pour l’anglais, liste diceware-fr-alt (Arthur Pons, MIT) pour le français. Ces phrases sont des mots de passe, pas des phrases de récupération de portefeuille.'
  }
};

const SEPARATORS = { dash: '-', space: ' ', dot: '.', none: '' };
const levelFromBits = b => (b < 28 ? 0 : b < 45 ? 1 : b < 64 ? 2 : b < 80 ? 3 : 4);

export async function mount(root) {
  const modes = [];
  if (available.wordsFr || available.wordsEn) modes.push('phrase');
  modes.push('random', 'say', 'pin');
  const state = {
    mode: modes[0],
    phrase: { count: 6, sep: 'dash', capitalize: false, number: false, noAccents: true, minFour: false, lang: available.wordsFr && getLang() === 'fr' ? 'fr' : (available.wordsEn ? 'en' : 'fr') },
    random: { length: 20, lower: true, upper: true, digits: true, symbols: true, easySymbols: true, noAmbiguous: false, letterFirst: false, plainEnds: false },
    say: { syllables: 9, capital: true, digits: true },
    pin: { length: 6 }
  };
  const wordLists = {};
  let current = null, batch = null, error = null;

  const tabs = h('div', { class: 'tb-tabs', role: 'tablist' });
  const out = h('section', { class: 'tb-panel tb-stack', 'aria-live': 'polite' });
  const opts = h('section', { class: 'tb-panel tb-stack' });
  const batchBox = h('div');

  async function words(lang) {
    if (!wordLists[lang]) wordLists[lang] = (await import(`../data/words-${lang}.js`)).words;
    return wordLists[lang];
  }

  async function make() {
    const o = state[state.mode];
    if (state.mode === 'random') return randomPassword(o);
    if (state.mode === 'say') return pronounceable(o);
    if (state.mode === 'pin') return pin(o);
    const list = await words(o.lang);
    /* Retirer les accents ne fait perdre aucune robustesse : aucun mot de la liste ne devient identique à un autre. */
    const plain = o.lang === 'fr' && o.noAccents
      ? (wordLists.frPlain || (wordLists.frPlain = list.map(w => w.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))))
      : list;
    const key = o.lang + 'Four';
    const used = o.minFour ? (wordLists[key] || (wordLists[key] = plain.filter(w => w.length >= 4))) : plain;
    return { ...passphrase(used, { count: o.count, separator: SEPARATORS[o.sep], capitalize: o.capitalize || o.sep === 'none', number: o.number }), listSize: used.length };
  }

  async function generate() {
    error = null; batch = null;
    try { current = await make(); } catch (e) { current = null; error = 'gen.needOne'; }
    paintOut();
  }

  function colored(value) {
    return Array.from(value).map(c => /\d/.test(c) ? h('span', { class: 'd', text: c }) : /[^\p{L}\s]/u.test(c) ? h('span', { class: 's', text: c }) : c);
  }

  function paintOut() {
    if (error || !current) { clear(out, h('p', { class: 'tb-note warn', i18n: error || 'gen.needOne' })); clear(batchBox); return; }
    const bits = current.bits, level = levelFromBits(bits);
    const row = (label, perSecond) => h('tr', null, h('td', { i18n: label }),
      h('td', { class: 'num', text: durationText(humanDuration(secondsToCrack(bits, perSecond))) }));
    const copyBtn = h('button', { class: 'tb-btn', type: 'button', onclick: () => copyText(current.value) }, icon('copy', 16), h('span', { i18n: 'gen.copy' }));
    const newBtn = h('button', { class: 'tb-btn ghost', type: 'button', onclick: generate }, icon('refresh', 16), h('span', { i18n: 'gen.new' }));
    clear(out,
      h('div', { class: 'tb-output' }, h('div', { class: 'value', 'aria-label': t('gen.result') }, colored(current.value)), h('div', { class: 'tb-row' }, copyBtn, newBtn)),
      h('div', null,
        h('div', { class: 'tb-verdict', 'data-level': level }, h('strong', { text: t('gen.level.' + level) }),
          h('span', { class: 'tb-dim tb-small mono', title: t('gen.bitsHelp'), text: t('gen.bits', { n: fmt(Math.round(bits)) }) })),
        h('div', { class: 'tb-meter', 'data-level': level, role: 'img', 'aria-label': t('gen.level.' + level) }, [0, 1, 2, 3, 4].map(() => h('span')))),
      h('div', { class: 'tb-scroll' }, h('table', { class: 'tb-table' }, h('thead', null, h('tr', null, h('th', { i18n: 'pw.col.case' }), h('th', { i18n: 'pw.col.time' }))),
        h('tbody', null, state.mode === 'pin' ? row('gen.crackOnline', 10) : [row('gen.crackSlow', 1e4), row('gen.crackFast', 1e10)]))),
      h('p', { class: 'tb-hint', text: t(`gen.${state.mode}Help`, { n: fmt(current.listSize || 0) }) })
    );
    paintBatch();
  }

  function paintBatch() {
    if (!batch) { clear(batchBox); return; }
    clear(batchBox, h('section', { class: 'tb-panel tb-stack' }, h('h2', { i18n: 'gen.batchTitle' }),
      batch.map(b => h('div', { class: 'tb-output' }, h('div', { class: 'value', text: b.value }),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => copyText(b.value) }, icon('copy', 15), h('span', { i18n: 'gen.copy' }))))));
  }

  /* ----- réglages ----- */
  const check = (obj, key, label, disabled) => h('label', { class: 'tb-check' },
    h('input', { type: 'checkbox', checked: obj[key], disabled, onchange: e => { obj[key] = e.target.checked; paintOpts(); generate(); } }),
    h('span', { i18n: label }));
  function range(obj, key, label, min, max) {
    const output = h('output', { text: obj[key] });
    const id = 'gen-' + key;
    return h('div', null,
      h('div', { class: 'tb-rangehead' }, h('label', { class: 'tb-label', for: id, i18n: label }), output),
      h('input', { class: 'tb-range', id, type: 'range', min, max, step: 1, value: obj[key], oninput: e => { obj[key] = Number(e.target.value); output.textContent = obj[key]; generate(); } }));
  }
  function select(obj, key, label, options) {
    const id = 'gen-' + key;
    return h('div', null, h('label', { class: 'tb-label', for: id, i18n: label }),
      h('select', { class: 'tb-select', id, onchange: e => { obj[key] = e.target.value; paintOpts(); generate(); } },
        options.map(([value, text]) => h('option', { value, selected: obj[key] === value, i18n: text }))));
  }

  function paintOpts() {
    const o = state[state.mode];
    let body;
    if (state.mode === 'phrase') {
      const langs = [];
      if (available.wordsFr) langs.push(['fr', 'gen.lang.fr']);
      if (available.wordsEn) langs.push(['en', 'gen.lang.en']);
      body = [range(o, 'count', 'gen.words', 3, 10),
        h('div', { class: 'tb-cols' }, langs.length > 1 ? select(o, 'lang', 'gen.lang', langs) : null,
          select(o, 'sep', 'gen.sep', [['dash', 'gen.sep.dash'], ['space', 'gen.sep.space'], ['dot', 'gen.sep.dot'], ['none', 'gen.sep.none']])),
        check(o, 'capitalize', 'gen.capitalize'), check(o, 'number', 'gen.number'), check(o, 'minFour', 'gen.minFour')];
    } else if (state.mode === 'random') {
      body = [range(o, 'length', 'gen.length', 8, 128),
        check(o, 'lower', 'gen.lower'), check(o, 'upper', 'gen.upper'), check(o, 'digits', 'gen.digits'), check(o, 'symbols', 'gen.symbols'),
        check(o, 'easySymbols', 'gen.easySymbols', !o.symbols), check(o, 'noAmbiguous', 'gen.noAmbiguous'),
        check(o, 'letterFirst', 'gen.letterFirst', !o.lower && !o.upper), check(o, 'plainEnds', 'gen.plainEnds', !o.symbols)];
    } else if (state.mode === 'say') {
      body = [range(o, 'syllables', 'gen.syllables', 4, 18), check(o, 'capital', 'gen.capital'), check(o, 'digits', 'gen.twoDigits')];
    } else body = [range(o, 'length', 'gen.digitsCount', 4, 12)];
    const batchBtn = h('button', { class: 'tb-btn ghost', type: 'button', onclick: async () => {
      try { batch = []; for (let i = 0; i < 5; i++) batch.push(await make()); } catch (e) { batch = null; }
      paintBatch();
    } }, icon('copy', 16), h('span', { i18n: 'gen.batch' }));
    clear(opts, h('h2', { i18n: 'gen.options' }), body, h('div', null, batchBtn));
  }

  function paintTabs() {
    clear(tabs, modes.map(m => h('button', {
      class: 'tb-tab', type: 'button', role: 'tab', 'aria-selected': String(state.mode === m), i18n: 'gen.tab.' + m,
      onclick: () => { state.mode = m; paintTabs(); paintOpts(); generate(); }
    })));
  }

  root.append(tabs, h('div', { class: 'tb-cols' }, out, opts), batchBox,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'gen.how' }),
      h('div', null, h('ul', null, ['gen.how1', 'gen.how2', 'gen.how3', 'gen.how4', 'gen.credits'].map(k => h('li', { i18n: k }))))));
  paintTabs(); paintOpts();
  await generate();

  return {
    refresh() { paintTabs(); paintOpts(); paintOut(); },
    destroy() { current = null; batch = null; }
  };
}
