/*
 * Estimation de la robustesse d'un mot de passe.
 *
 * Principe : au lieu de compter les majuscules et les chiffres, on cherche ce
 * qu'un attaquant essaierait en premier (mots courants, prénoms, dates, suites
 * de touches voisines, répétitions, substitutions du type "@" pour "a"), puis on
 * calcule le nombre d'essais nécessaires pour tomber sur le mot de passe.
 *
 * La méthode suit celle décrite par Daniel Wheeler ("zxcvbn: Low-Budget Password
 * Strength Estimation", USENIX Security 2016). Le code est écrit pour ce site,
 * avec en plus le clavier AZERTY et la prise en compte des accents.
 *
 * Aucune donnée ne sort de cette fonction : tout le calcul est local.
 */

const REF_YEAR = new Date().getFullYear();
const MIN_YEAR = 1000;
const MAX_YEAR = 2050;
const MIN_YEAR_SPACE = 20;
const BRUTEFORCE_CARDINALITY = 10;
const MIN_GUESSES_BEFORE_GROWING_SEQUENCE = 10000;
const MIN_SUBMATCH_GUESSES_SINGLE_CHAR = 10;
const MIN_SUBMATCH_GUESSES_MULTI_CHAR = 50;
const MAX_ANALYZED_LENGTH = 100;

/* ------------------------------------------------------------------ outils */

const nCk = (n, k) => {
  if (k > n) return 0;
  if (k === 0) return 1;
  let r = 1;
  for (let d = 1; d <= k; d++) { r *= n; r /= d; n -= 1; }
  return r;
};
const factorial = n => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };
const sortMatches = m => m.sort((a, b) => (a.i - b.i) || (a.j - b.j));

/** Retire les accents caractère par caractère, sans changer la longueur. */
export function foldChar(c) {
  const d = c.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return d.length === 1 ? d : c;
}
const fold = s => Array.from(s, foldChar).join('');

/* ------------------------------------------------------------ dictionnaires */

/** Liste classée (rang = position), ou { rank, list } quand tous les mots ont le même rang. */
function buildRanked(source) {
  const m = new Map();
  const flat = !Array.isArray(source);
  const list = flat ? source.list : source;
  let rank = 1;
  for (const w of list) {
    const k = fold(String(w).toLowerCase());
    if (k && !m.has(k)) m.set(k, flat ? source.rank : rank);
    rank++;
  }
  return m;
}

/** Famille d'une liste : 'passwords', 'names', 'personal' ou 'words'. */
export function dictionaryFamily(name) {
  if (name.startsWith('passwords')) return 'passwords';
  if (name.startsWith('names') || name.startsWith('surnames')) return 'names';
  if (name === 'personal') return 'personal';
  return 'words';
}

function dictionaryMatch(password, dicts) {
  const matches = [];
  const chars = Array.from(password);
  const lower = chars.map(c => foldChar(c.toLowerCase()));
  const n = chars.length;
  for (const [name, dict] of dicts) {
    for (let i = 0; i < n; i++) {
      let word = '';
      for (let j = i; j < n; j++) {
        word += lower[j];
        const rank = dict.get(word);
        if (rank !== undefined) {
          matches.push({
            pattern: 'dictionary', i, j, token: chars.slice(i, j + 1).join(''),
            matchedWord: word, rank, dictionary: name, reversed: false, l33t: false
          });
        }
      }
    }
  }
  return matches;
}

function reverseDictionaryMatch(password, dicts) {
  const chars = Array.from(password);
  const reversed = chars.slice().reverse().join('');
  const n = chars.length;
  return dictionaryMatch(reversed, dicts).map(m => ({
    ...m,
    token: Array.from(m.token).reverse().join(''),
    reversed: true,
    i: n - 1 - m.j,
    j: n - 1 - m.i
  }));
}

/* Substitutions courantes : symbole tapé -> lettres possibles. */
const L33T = {
  '4': ['a'], '@': ['a'], '8': ['b'], '(': ['c'], '{': ['c'], '[': ['c'], '<': ['c'],
  '3': ['e'], '€': ['e'], '6': ['g'], '9': ['g'], '#': ['h'],
  '1': ['i', 'l'], '!': ['i'], '|': ['i', 'l'], '7': ['l', 't'], '0': ['o'],
  '$': ['s'], '5': ['s'], '+': ['t'], '%': ['x'], '2': ['z']
};

function l33tMatch(password, dicts) {
  const chars = Array.from(password);
  const present = [...new Set(chars)].filter(c => L33T[c]);
  if (!present.length) return [];
  /* Toutes les lectures possibles des symboles ambigus (au plus quelques dizaines). */
  let tables = [{}];
  for (const sym of present) {
    const next = [];
    for (const t of tables) for (const letter of L33T[sym]) next.push({ ...t, [sym]: letter });
    tables = next.slice(0, 64);
  }
  const seen = new Set();
  const matches = [];
  for (const table of tables) {
    const translated = chars.map(c => table[c] || c).join('');
    for (const m of dictionaryMatch(translated, dicts)) {
      const token = chars.slice(m.i, m.j + 1).join('');
      if (fold(token.toLowerCase()) === m.matchedWord) continue;      // aucune substitution utilisée
      if (Array.from(token).length <= 1) continue;
      const sub = {};
      for (const c of Array.from(token)) if (table[c]) sub[c] = table[c];
      const key = m.i + ':' + m.j + ':' + m.matchedWord + ':' + m.dictionary;
      if (seen.has(key)) continue;
      seen.add(key);
      matches.push({ ...m, token, l33t: true, sub });
    }
  }
  return matches;
}

/* ------------------------------------------------------- claviers (voisinage) */

/* Chaque touche : caractère sans majuscule puis avec. Les rangées sont décalées
   comme sur un vrai clavier : une touche a six voisines. */
const QWERTY = {
  starts: [0, 1, 1, 1],
  rows: [
    ['`~', '1!', '2@', '3#', '4$', '5%', '6^', '7&', '8*', '9(', '0)', '-_', '=+'],
    ['qQ', 'wW', 'eE', 'rR', 'tT', 'yY', 'uU', 'iI', 'oO', 'pP', '[{', ']}', '\\|'],
    ['aA', 'sS', 'dD', 'fF', 'gG', 'hH', 'jJ', 'kK', 'lL', ';:', '\'"'],
    ['zZ', 'xX', 'cC', 'vV', 'bB', 'nN', 'mM', ',<', '.>', '/?']
  ]
};
const AZERTY = {
  starts: [0, 1, 1, 0],
  rows: [
    ['²', '&1', 'é2', '"3', '\'4', '(5', '-6', 'è7', '_8', 'ç9', 'à0', ')°', '=+'],
    ['aA', 'zZ', 'eE', 'rR', 'tT', 'yY', 'uU', 'iI', 'oO', 'pP', '^¨', '$£'],
    ['qQ', 'sS', 'dD', 'fF', 'gG', 'hH', 'jJ', 'kK', 'lL', 'mM', 'ù%', '*µ'],
    ['<>', 'wW', 'xX', 'cC', 'vV', 'bB', 'nN', ',?', ';.', ':/', '!§']
  ]
};
const KEYPAD = {
  aligned: true,
  starts: [0, 0, 0, 0, 0],
  rows: [
    [null, '/', '*', '-'],
    ['7', '8', '9', '+'],
    ['4', '5', '6', null],
    ['1', '2', '3', null],
    [null, '0', '.', null]
  ]
};

function buildGraph(layout) {
  const pos = new Map();
  layout.rows.forEach((row, y) => row.forEach((key, k) => {
    if (key) pos.set((k + layout.starts[y]) + ',' + y, key);
  }));
  const around = layout.aligned
    ? (x, y) => [[x - 1, y], [x - 1, y - 1], [x, y - 1], [x + 1, y - 1], [x + 1, y], [x + 1, y + 1], [x, y + 1], [x - 1, y + 1]]
    : (x, y) => [[x - 1, y], [x, y - 1], [x + 1, y - 1], [x + 1, y], [x, y + 1], [x - 1, y + 1]];
  const graph = new Map();
  for (const [p, key] of pos) {
    const [x, y] = p.split(',').map(Number);
    const neighbours = around(x, y).map(([a, b]) => pos.get(a + ',' + b) || null);
    for (const ch of Array.from(key)) graph.set(ch, neighbours);
  }
  let degree = 0;
  for (const nb of graph.values()) degree += nb.filter(Boolean).length;
  return { graph, startingPositions: graph.size, averageDegree: degree / graph.size };
}

const GRAPHS = {
  qwerty: buildGraph(QWERTY),
  azerty: buildGraph(AZERTY),
  keypad: buildGraph(KEYPAD)
};
const SHIFTED = { qwerty: /[~!@#$%^&*()_+QWERTYUIOP{}|ASDFGHJKL:"ZXCVBNM<>?]/, azerty: /[1234567890°+AZERTYUIOP¨£QSDFGHJKLM%µ>WXCVBN?./§]/ };

function spatialMatch(password) {
  const chars = Array.from(password);
  const matches = [];
  for (const [name, g] of Object.entries(GRAPHS)) {
    let i = 0;
    while (i < chars.length - 1) {
      let j = i + 1, lastDirection = null, turns = 0;
      let shiftedCount = SHIFTED[name] && SHIFTED[name].test(chars[i]) ? 1 : 0;
      for (;;) {
        const prev = chars[j - 1];
        let found = false, foundDirection = -1, direction = -1;
        const adjacents = g.graph.get(prev) || [];
        if (j < chars.length) {
          const cur = chars[j];
          for (const adj of adjacents) {
            direction++;
            if (adj && adj.indexOf(cur) !== -1) {
              found = true; foundDirection = direction;
              if (adj.indexOf(cur) === 1) shiftedCount++;
              if (lastDirection !== foundDirection) { turns++; lastDirection = foundDirection; }
              break;
            }
          }
        }
        if (found) { j++; continue; }
        if (j - i > 2) {
          matches.push({
            pattern: 'spatial', i, j: j - 1, token: chars.slice(i, j).join(''),
            graph: name, turns, shiftedCount
          });
        }
        i = j;
        break;
      }
    }
  }
  return matches;
}

/* ------------------------------------------------------------- répétitions */

function repeatMatch(password, analyzeBase) {
  const matches = [];
  const greedy = /(.+)\1+/gu, lazy = /(.+?)\1+/gu, lazyAnchored = /^(.+?)\1+$/u;
  let lastIndex = 0;
  while (lastIndex < password.length) {
    greedy.lastIndex = lazy.lastIndex = lastIndex;
    const g = greedy.exec(password);
    const l = lazy.exec(password);
    if (!g) break;
    let match, base;
    if (g[0].length > l[0].length) { match = g; base = lazyAnchored.exec(g[0])[1]; }
    else { match = l; base = l[1]; }
    const before = Array.from(password.slice(0, match.index)).length;
    const len = Array.from(match[0]).length;
    const baseAnalysis = analyzeBase(base);
    matches.push({
      pattern: 'repeat', i: before, j: before + len - 1, token: match[0],
      baseToken: base, baseGuesses: baseAnalysis.guesses, baseSequence: baseAnalysis.sequence,
      repeatCount: match[0].length / base.length
    });
    lastIndex = match.index + match[0].length;
  }
  return matches;
}

/* ------------------------------------------------------------------ suites */

function sequenceMatch(password) {
  const chars = Array.from(password);
  const result = [];
  if (chars.length <= 1) return result;
  const MAX_DELTA = 5;
  const update = (i, j, delta) => {
    if (j - i > 1 || Math.abs(delta) === 1) {
      const abs = Math.abs(delta);
      if (abs > 0 && abs <= MAX_DELTA) {
        const token = chars.slice(i, j + 1).join('');
        let name, space;
        if (/^[a-z]+$/.test(token)) { name = 'lower'; space = 26; }
        else if (/^[A-Z]+$/.test(token)) { name = 'upper'; space = 26; }
        else if (/^\d+$/.test(token)) { name = 'digits'; space = 10; }
        else { name = 'unicode'; space = 26; }
        result.push({ pattern: 'sequence', i, j, token, sequenceName: name, sequenceSpace: space, ascending: delta > 0 });
      }
    }
  };
  let i = 0, lastDelta = null;
  for (let k = 1; k < chars.length; k++) {
    const delta = chars[k].codePointAt(0) - chars[k - 1].codePointAt(0);
    if (lastDelta === null) lastDelta = delta;
    if (delta === lastDelta) continue;
    const j = k - 1;
    update(i, j, lastDelta);
    i = j;
    lastDelta = delta;
  }
  update(i, chars.length - 1, lastDelta);
  return result;
}

/* ------------------------------------------------------------ années, dates */

function yearMatch(password) {
  const matches = [];
  const re = /(?:19|20)\d{2}/g;
  let m;
  while ((m = re.exec(password))) {
    const i = Array.from(password.slice(0, m.index)).length;
    matches.push({ pattern: 'year', i, j: i + 3, token: m[0], year: Number(m[0]) });
    re.lastIndex = m.index + 1;
  }
  return matches;
}

const DATE_SPLITS = {
  4: [[1, 2], [2, 3]],
  5: [[1, 3], [2, 3]],
  6: [[1, 2], [2, 4], [4, 5]],
  7: [[1, 3], [2, 3], [4, 5], [4, 6]],
  8: [[2, 4], [4, 6]]
};

function twoToFourDigitYear(y) {
  if (y > 99) return y;
  return y > 50 ? y + 1900 : y + 2000;
}
function mapIntsToDm(ints) {
  for (const [d, m] of [ints, ints.slice().reverse()]) {
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) return { day: d, month: m };
  }
  return null;
}
function mapIntsToDmy(ints) {
  if (ints[1] > 31 || ints[1] <= 0) return null;
  let over12 = 0, over31 = 0, under1 = 0;
  for (const n of ints) {
    if ((n > 99 && n < MIN_YEAR) || n > MAX_YEAR) return null;
    if (n > 31) over31++;
    if (n > 12) over12++;
    if (n <= 0) under1++;
  }
  if (over31 >= 2 || over12 === 3 || under1 >= 2) return null;
  const splits = [[ints[2], ints.slice(0, 2)], [ints[0], ints.slice(1, 3)]];
  for (const [y, rest] of splits) {
    if (y >= MIN_YEAR && y <= MAX_YEAR) {
      const dm = mapIntsToDm(rest);
      return dm ? { year: y, ...dm } : null;
    }
  }
  for (const [y, rest] of splits) {
    const dm = mapIntsToDm(rest);
    if (dm) return { year: twoToFourDigitYear(y), ...dm };
  }
  return null;
}

function dateMatch(password) {
  const chars = Array.from(password);
  if (chars.length !== password.length) return dateMatchOnAscii(chars);
  return dateMatchOnAscii(chars);
}
function dateMatchOnAscii(chars) {
  const matches = [];
  const n = chars.length;
  const maybeNoSep = /^\d{4,8}$/;
  const maybeSep = /^(\d{1,4})([\s/\\_.-])(\d{1,2})\2(\d{1,4})$/;
  for (let i = 0; i <= n - 4; i++) {
    for (let j = i + 3; j <= i + 7 && j < n; j++) {
      const token = chars.slice(i, j + 1).join('');
      if (!maybeNoSep.test(token)) continue;
      const candidates = [];
      for (const [k, l] of DATE_SPLITS[token.length]) {
        const dmy = mapIntsToDmy([Number(token.slice(0, k)), Number(token.slice(k, l)), Number(token.slice(l))]);
        if (dmy) candidates.push(dmy);
      }
      if (!candidates.length) continue;
      let best = candidates[0];
      const metric = c => Math.abs(c.year - REF_YEAR);
      for (const c of candidates.slice(1)) if (metric(c) < metric(best)) best = c;
      matches.push({ pattern: 'date', i, j, token, separator: '', ...best });
    }
  }
  for (let i = 0; i <= n - 6; i++) {
    for (let j = i + 5; j <= i + 9 && j < n; j++) {
      const token = chars.slice(i, j + 1).join('');
      const rx = maybeSep.exec(token);
      if (!rx) continue;
      const dmy = mapIntsToDmy([Number(rx[1]), Number(rx[3]), Number(rx[4])]);
      if (!dmy) continue;
      matches.push({ pattern: 'date', i, j, token, separator: rx[2], ...dmy });
    }
  }
  /* Une date contenue dans une date plus longue n'apporte rien. */
  return matches.filter(m => !matches.some(o => o !== m && o.i <= m.i && o.j >= m.j));
}

/* ------------------------------------------------------- nombre d'essais */

function uppercaseVariations(token) {
  if (/^[^\p{Lu}]+$/u.test(token) || token.toLowerCase() === token) return 1;
  const letters = Array.from(token);
  if (/^\p{Lu}[^\p{Lu}]+$/u.test(token) || /^[^\p{Lu}]+\p{Lu}$/u.test(token) || /^[^\p{Ll}]+$/u.test(token)) return 2;
  const U = letters.filter(c => /\p{Lu}/u.test(c)).length;
  const L = letters.filter(c => /\p{Ll}/u.test(c)).length;
  let v = 0;
  for (let i = 1; i <= Math.min(U, L); i++) v += nCk(U + L, i);
  return v;
}
function l33tVariations(match) {
  if (!match.l33t) return 1;
  let v = 1;
  const chars = Array.from(match.token.toLowerCase());
  for (const [subbed, unsubbed] of Object.entries(match.sub)) {
    const S = chars.filter(c => c === subbed).length;
    const U = chars.filter(c => c === unsubbed).length;
    if (S === 0 || U === 0) { v *= 2; continue; }
    let p = 0;
    for (let i = 1; i <= Math.min(U, S); i++) p += nCk(U + S, i);
    v *= p;
  }
  return v;
}

function estimateGuesses(match, passwordLength) {
  if (match.guesses !== undefined) return match.guesses;
  const len = Array.from(match.token).length;
  let min = 1;
  if (len < passwordLength) min = len === 1 ? MIN_SUBMATCH_GUESSES_SINGLE_CHAR : MIN_SUBMATCH_GUESSES_MULTI_CHAR;
  let g;
  switch (match.pattern) {
    case 'bruteforce': {
      g = Math.pow(BRUTEFORCE_CARDINALITY, len);
      if (!isFinite(g)) g = Number.MAX_VALUE;
      g = Math.max(g, len === 1 ? MIN_SUBMATCH_GUESSES_SINGLE_CHAR + 1 : MIN_SUBMATCH_GUESSES_MULTI_CHAR + 1);
      break;
    }
    case 'dictionary': {
      match.baseGuesses = match.rank;
      match.uppercaseVariations = uppercaseVariations(match.token);
      match.l33tVariations = l33tVariations(match);
      g = match.rank * match.uppercaseVariations * match.l33tVariations * (match.reversed ? 2 : 1);
      break;
    }
    case 'spatial': {
      const { startingPositions: s, averageDegree: d } = GRAPHS[match.graph];
      g = 0;
      for (let i = 2; i <= len; i++) {
        const possibleTurns = Math.min(match.turns, i - 1);
        for (let j = 1; j <= possibleTurns; j++) g += nCk(i - 1, j - 1) * s * Math.pow(d, j);
      }
      if (match.shiftedCount) {
        const S = match.shiftedCount, U = len - S;
        if (S === 0 || U === 0) g *= 2;
        else { let v = 0; for (let i = 1; i <= Math.min(S, U); i++) v += nCk(S + U, i); g *= v; }
      }
      break;
    }
    case 'repeat': g = match.baseGuesses * match.repeatCount; break;
    case 'sequence': {
      const first = Array.from(match.token)[0];
      let base;
      if (['a', 'A', 'z', 'Z', '0', '1', '9'].includes(first)) base = 4;
      else if (/\d/.test(first)) base = 10;
      else base = 26;
      if (!match.ascending) base *= 2;
      g = base * len;
      break;
    }
    case 'year': g = Math.max(Math.abs(match.year - REF_YEAR), MIN_YEAR_SPACE); break;
    case 'date': {
      g = Math.max(Math.abs(match.year - REF_YEAR), MIN_YEAR_SPACE) * 365;
      if (match.separator) g *= 4;
      break;
    }
    default: g = Math.pow(BRUTEFORCE_CARDINALITY, len);
  }
  match.guesses = Math.max(g, min);
  match.guessesLog10 = Math.log10(match.guesses);
  return match.guesses;
}

/* Découpage du mot de passe qui demande le moins d'essais (programmation dynamique). */
function mostGuessableSequence(chars, matches, excludeAdditive = false) {
  const n = chars.length;
  const byJ = Array.from({ length: n }, () => []);
  for (const m of matches) byJ[m.j].push(m);
  for (const list of byJ) list.sort((a, b) => a.i - b.i);
  const optimal = {
    m: Array.from({ length: n }, () => ({})),
    pi: Array.from({ length: n }, () => ({})),
    g: Array.from({ length: n }, () => ({}))
  };
  const update = (m, l) => {
    const k = m.j;
    let pi = estimateGuesses(m, n);
    if (l > 1) pi *= optimal.pi[m.i - 1][l - 1];
    let g = factorial(l) * pi;
    if (!excludeAdditive) g += Math.pow(MIN_GUESSES_BEFORE_GROWING_SEQUENCE, l - 1);
    for (const [cl, cg] of Object.entries(optimal.g[k])) {
      if (Number(cl) > l) continue;
      if (cg <= g) return;
    }
    optimal.g[k][l] = g; optimal.m[k][l] = m; optimal.pi[k][l] = pi;
  };
  const bruteforce = (i, j) => ({ pattern: 'bruteforce', token: chars.slice(i, j + 1).join(''), i, j });
  const bruteforceUpdate = k => {
    update(bruteforce(0, k), 1);
    for (let i = 1; i <= k; i++) {
      const m = bruteforce(i, k);
      for (const [l, last] of Object.entries(optimal.m[i - 1])) {
        if (last.pattern === 'bruteforce') continue;
        update(m, Number(l) + 1);
      }
    }
  };
  for (let k = 0; k < n; k++) {
    for (const m of byJ[k]) {
      if (m.i > 0) for (const l of Object.keys(optimal.m[m.i - 1])) update(m, Number(l) + 1);
      else update(m, 1);
    }
    bruteforceUpdate(k);
  }
  const sequence = [];
  if (n > 0) {
    let k = n - 1, l, g = Infinity;
    for (const [cl, cg] of Object.entries(optimal.g[k])) if (cg < g) { l = Number(cl); g = cg; }
    while (k >= 0) { const m = optimal.m[k][l]; sequence.unshift(m); k = m.i - 1; l--; }
  }
  const guesses = n === 0 ? 1 : optimal.g[n - 1][sequence.length];
  return { guesses, guessesLog10: Math.log10(guesses), sequence };
}

/* ------------------------------------------------------------------ temps */

export const ATTACK_SCENARIOS = [
  { id: 'online_throttled', perSecond: 100 / 3600 },   // site qui limite les essais
  { id: 'online_unthrottled', perSecond: 10 },          // site sans limite
  { id: 'offline_slow', perSecond: 1e4 },               // base volée, hachage lent (bcrypt, Argon2)
  { id: 'offline_fast', perSecond: 1e10 }               // base volée, hachage rapide (MD5, SHA-1)
];

/** Convertit des secondes en { unit, value } : l'interface en fait une phrase. */
export function humanDuration(seconds) {
  const minute = 60, hour = 3600, day = 86400, month = day * 31, year = month * 12, century = year * 100;
  if (seconds < 1) return { unit: 'instant', value: 0 };
  if (seconds < minute) return { unit: 'second', value: Math.round(seconds) };
  if (seconds < hour) return { unit: 'minute', value: Math.round(seconds / minute) };
  if (seconds < day) return { unit: 'hour', value: Math.round(seconds / hour) };
  if (seconds < month) return { unit: 'day', value: Math.round(seconds / day) };
  if (seconds < year) return { unit: 'month', value: Math.round(seconds / month) };
  if (seconds < century) return { unit: 'year', value: Math.round(seconds / year) };
  if (seconds < century * 10) return { unit: 'century', value: Math.round(seconds / century) };
  return { unit: 'forever', value: seconds / year };
}

function scoreFromGuesses(g) {
  const delta = 5;
  if (g < 1e3 + delta) return 0;
  if (g < 1e6 + delta) return 1;
  if (g < 1e8 + delta) return 2;
  if (g < 1e10 + delta) return 3;
  return 4;
}

/* ---------------------------------------------------------------- conseils */

/** Deux textes diffèrent-ils d'exactement une retouche (un caractère changé, ajouté ou retiré) ? */
function oneEditApart(a, b) {
  if (a === b) return false;
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  if (l.length - s.length > 1) return false;
  let i = 0;
  while (i < s.length && s[i] === l[i]) i++;
  return s.length === l.length ? s.slice(i + 1) === l.slice(i + 1) : s.slice(i) === l.slice(i + 1);
}
function buildFeedback(sequence, score, charCount) {
  const warnings = [], suggestions = [];
  const add = (arr, code) => { if (!arr.includes(code)) arr.push(code); };
  if (charCount === 0) return { warnings, suggestions };
  /* Plusieurs mots ordinaires à la suite : solide s'ils sont tirés au hasard, très faible si la phrase existe quelque part
     (chanson, proverbe, citation). L'outil ne peut pas le savoir : il le dit, même quand le score est bon. */
  const plainWords = sequence.filter(m => m.pattern === 'dictionary' && !['passwords', 'names', 'personal'].includes(dictionaryFamily(m.dictionary)) && Array.from(m.token).length >= 2).length;
  if (plainWords >= 3) add(suggestions, 'phrase');
  if (sequence.some(m => m.separated)) add(warnings, 'separated');
  if (sequence.some(m => m.typo)) { add(warnings, 'typoCommon'); return { warnings, suggestions }; }
  if (score >= 3 && charCount >= 12) return { warnings, suggestions };
  const sole = sequence.length === 1;
  const longest = sequence.slice().sort((a, b) => Array.from(b.token).length - Array.from(a.token).length)[0];
  for (const m of sequence) {
    const isMain = m === longest;
    switch (m.pattern) {
      case 'dictionary':
        if (dictionaryFamily(m.dictionary) === 'passwords') {
          if (sole && !m.l33t && !m.reversed) add(warnings, m.rank <= 10 ? 'top10' : m.rank <= 100 ? 'top100' : 'common');
          else if (isMain) add(warnings, 'similarCommon');
        } else if (dictionaryFamily(m.dictionary) === 'names') {
          if (isMain) add(warnings, sole ? 'nameAlone' : 'name');
        } else if (isMain) add(warnings, sole ? 'wordAlone' : 'word');
        if (/^\p{Lu}[^\p{Lu}]*$/u.test(m.token)) add(suggestions, 'capitalization');
        else if (/^[^\p{Ll}]+$/u.test(m.token) && /\p{Lu}/u.test(m.token)) add(suggestions, 'allUppercase');
        if (m.reversed && Array.from(m.token).length >= 4) add(suggestions, 'reversed');
        if (m.l33t) add(suggestions, 'l33t');
        break;
      case 'spatial':
        add(warnings, m.turns === 1 ? 'straightRow' : 'keyboardPattern');
        add(suggestions, 'longerKeyboard');
        break;
      case 'repeat':
        add(warnings, Array.from(m.baseToken).length === 1 ? 'repeatChar' : 'repeatBlock');
        add(suggestions, 'avoidRepeat');
        break;
      case 'sequence': add(warnings, 'sequence'); add(suggestions, 'avoidSequence'); break;
      case 'year': add(warnings, 'year'); add(suggestions, 'avoidYear'); break;
      case 'date': add(warnings, 'date'); add(suggestions, 'avoidDate'); break;
      default: break;
    }
  }
  if (charCount < 12) add(suggestions, 'longer');
  add(suggestions, 'passphrase');
  return { warnings, suggestions };
}

/* ----------------------------------------------------- indicateurs classiques */

function classicMetrics(chars) {
  const s = chars.join('');
  const classes = {
    lower: /\p{Ll}/u.test(s), upper: /\p{Lu}/u.test(s), digit: /\d/.test(s),
    symbol: /[^\p{L}\d\s]/u.test(s), space: /\s/.test(s)
  };
  let pool = 0;
  if (classes.lower) pool += 26;
  if (classes.upper) pool += 26;
  if (classes.digit) pool += 10;
  if (classes.symbol) pool += 33;
  if (classes.space) pool += 1;
  return { length: chars.length, classes, poolSize: pool, naiveBits: pool ? chars.length * Math.log2(pool) : 0, distinct: new Set(chars).size };
}

/* ------------------------------------------------------------------- point d'entrée */

/**
 * @param {Object<string, string[]|{rank:number, list:string[]}>} lists
 *        listes de mots : tableau classé du plus fréquent au plus rare, ou { rank, list } pour un rang unique.
 *        Le nom de la liste donne sa famille : "passwords...", "names..." ou "surnames...", sinon mots du dictionnaire.
 */
export function createEstimator(lists = {}) {
  const dicts = new Map();
  for (const [name, list] of Object.entries(lists)) if (list && (list.length || (list.list && list.list.length))) dicts.set(name, buildRanked(list));

  function analyzeInner(password, extra, depth) {
    const chars = Array.from(password);
    const all = new Map(dicts);
    if (extra && extra.size) all.set('personal', extra);
    let matches = [
      ...dictionaryMatch(password, all),
      ...reverseDictionaryMatch(password, all).filter(m => Array.from(m.token).length > 2),
      ...l33tMatch(password, all),
      ...spatialMatch(password),
      ...sequenceMatch(password),
      ...yearMatch(password),
      ...dateMatch(password)
    ];
    if (depth < 3) matches = matches.concat(repeatMatch(password, base => analyzeInner(base, extra, depth + 1)));
    return mostGuessableSequence(chars, sortMatches(matches));
  }

  /**
   * @param {string} password
   * @param {string[]} personal mots propres à la personne (nom, e-mail, nom du site) à pénaliser
   */
  function analyze(password, personal = []) {
    const started = Date.now();
    const full = String(password);
    const allChars = Array.from(full);
    const truncated = allChars.length > MAX_ANALYZED_LENGTH;
    const chars = truncated ? allChars.slice(0, MAX_ANALYZED_LENGTH) : allChars;
    const extra = buildRanked(personal.filter(Boolean).flatMap(p => String(p).split(/[\s@._-]+/)).filter(w => w.length >= 3));
    let result = analyzeInner(chars.join(''), extra, 0);
    const text = chars.join('');
    /* Deux lectures que les attaquants font et que le découpage en motifs ne voit pas. Elles ne servent qu'à abaisser
       l'estimation, jamais à la relever.
       1. Un séparateur glissé entre chaque caractère (p.a.s.s.w.o.r.d, 1-2-3-4-5-6) : le mot de dessous, à peine plus cher. */
    const sep = chars.length >= 7 ? /^[\p{L}\p{N}]([^\p{L}\p{N}])(?:[\p{L}\p{N}]\1)*[\p{L}\p{N}]?$/u.exec(text) : null;
    if (sep) {
      const inner = analyzeInner(text.split(sep[1]).join(''), extra, 0);
      const g = inner.guesses * 40;
      if (g < result.guesses) result = { guesses: g, guessesLog10: Math.log10(g), sequence: inner.sequence.map(m => ({ ...m, separated: true })) };
    }
    /* 2. Une faute de frappe d'écart avec un mot de passe très courant (pasword, passwordd, qwertx). */
    if (chars.length >= 6 && chars.length <= 24) {
      const folded = fold(text.toLowerCase());
      let best = null;
      for (const [name, map] of dicts) {
        if (dictionaryFamily(name) !== 'passwords') continue;
        for (const [word, rank] of map) {
          if (rank > 20000 || (best && rank >= best.rank) || Math.abs(word.length - folded.length) > 1 || word === folded) continue;
          if (oneEditApart(word, folded)) best = { name, word, rank };
        }
      }
      if (best) {
        const g = best.rank * chars.length * 100;   // un mot de la liste, puis une retouche parmi une centaine par position
        if (g < result.guesses) result = { guesses: g, guessesLog10: Math.log10(g), sequence: [{ pattern: 'dictionary', dictionary: best.name, token: text, i: 0, j: chars.length - 1, rank: best.rank, matchedWord: best.word, typo: true, guesses: g }] };
      }
    }
    const score = scoreFromGuesses(result.guesses);
    const crackTimes = {};
    for (const s of ATTACK_SCENARIOS) {
      const seconds = result.guesses / s.perSecond;
      crackTimes[s.id] = { seconds, ...humanDuration(seconds) };
    }
    return {
      guesses: result.guesses,
      guessesLog10: result.guessesLog10,
      bits: Math.log2(result.guesses),
      score,
      sequence: result.sequence,
      crackTimes,
      feedback: buildFeedback(result.sequence, score, chars.length),
      classic: classicMetrics(allChars),
      truncated,
      calcTime: Date.now() - started
    };
  }

  return { analyze, dictionaries: [...dicts.keys()], size: [...dicts.values()].reduce((a, d) => a + d.size, 0) };
}

export const _internals = { GRAPHS, nCk, mapIntsToDmy, uppercaseVariations };
