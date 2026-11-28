/*
 * Tirages aléatoires sûrs et générateurs de mots de passe.
 *
 * Tout repose sur crypto.getRandomValues (le générateur du système), jamais sur
 * Math.random. Les tirages sont faits par rejet pour qu'aucune valeur ne soit
 * plus probable qu'une autre (pas de biais de modulo).
 *
 * Chaque générateur renvoie aussi le nombre exact de résultats possibles, en
 * bits : c'est la vraie mesure de la robustesse d'un secret tiré au hasard.
 */

/** Entier uniforme dans [0, n). */
export function randomInt(n) {
  if (!Number.isInteger(n) || n <= 0 || n > 0x100000000) throw new RangeError('borne invalide');
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % n;
  }
}
export const pick = list => list[randomInt(list.length)];
export function shuffle(list) {
  const a = Array.from(list);
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const CHARSETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/~',
  safeSymbols: '!@#$%*-_+=?'          // acceptés presque partout et faciles à trouver sur un clavier
};
export const AMBIGUOUS = 'Il1O0o|`\'"';

/** Nombre de chaînes de longueur L sur ces classes, avec au moins un caractère de chacune. */
function countWithAllClasses(sizes, length) {
  const total = sizes.reduce((a, b) => a + b, 0);
  let count = 0;
  for (let mask = 0; mask < (1 << sizes.length); mask++) {
    let removed = 0, bitsSet = 0;
    for (let i = 0; i < sizes.length; i++) if (mask & (1 << i)) { removed += sizes[i]; bitsSet++; }
    count += (bitsSet % 2 ? -1 : 1) * Math.pow(total - removed, length);
  }
  return count;
}

/**
 * Mot de passe aléatoire.
 * @param {{length:number, lower?:boolean, upper?:boolean, digits?:boolean, symbols?:boolean,
 *          easySymbols?:boolean, noAmbiguous?:boolean}} o
 */
export function randomPassword(o) {
  const classes = [];
  const strip = s => (o.noAmbiguous ? Array.from(s).filter(c => !AMBIGUOUS.includes(c)).join('') : s);
  if (o.lower) classes.push(strip(CHARSETS.lower));
  if (o.upper) classes.push(strip(CHARSETS.upper));
  if (o.digits) classes.push(strip(CHARSETS.digits));
  if (o.symbols) classes.push(strip(o.easySymbols ? CHARSETS.safeSymbols : CHARSETS.symbols));
  if (!classes.length) throw new Error('aucune classe de caractères');
  const length = Math.max(classes.length, Math.min(128, Math.floor(o.length)));
  const pool = classes.join('');
  /* Contraintes de début et de fin, demandées par certains sites ou utiles au copier-coller :
     letterFirst = commencer par une lettre ; plainEnds = ni symbole au début ni à la fin. */
  const letters = (o.lower ? strip(CHARSETS.lower) : '') + (o.upper ? strip(CHARSETS.upper) : '');
  const symbols = o.symbols ? strip(o.easySymbols ? CHARSETS.safeSymbols : CHARSETS.symbols) : '';
  const letterFirst = !!o.letterFirst && letters.length > 0;
  const plainEnds = !!o.plainEnds && symbols.length > 0 && symbols.length < pool.length && length >= 3;
  const fits = v => (!letterFirst || letters.includes(v[0])) && (!plainEnds || (!symbols.includes(v[0]) && !symbols.includes(v[v.length - 1])));
  let value;
  /* On retire jusqu'à obtenir au moins un caractère de chaque classe choisie (et le début et la fin voulus) :
     tous les mots de passe conformes restent également probables. */
  do {
    value = Array.from({ length }, () => pool[randomInt(pool.length)]).join('');
  } while (!classes.every(cl => Array.from(value).some(c => cl.includes(c))) || !fits(value));
  const count = countWithAllClasses(classes.map(c => c.length), length);
  /* Part des mots de passe gardés par ces contraintes (calcul direct sur le premier et le dernier caractère) : elle retire
     un ou deux bits, comptés ici pour que le chiffre affiché ne soit pas flatteur. */
  const plain = pool.length - symbols.length;
  const kept = (letterFirst ? letters.length / pool.length : plainEnds ? plain / pool.length : 1) * (plainEnds ? plain / pool.length : 1);
  return { value, bits: Math.log2(count) + Math.log2(kept), pool: pool.length, length };
}

const CONSONANTS = 'bcdfghjklmnprstvz';
const VOWELS = 'aeiou';

/** Mot de passe prononçable : syllabes consonne + voyelle, groupées par trois. */
export function pronounceable(o) {
  const syllables = Math.max(3, Math.min(24, Math.floor(o.syllables)));
  const parts = Array.from({ length: syllables }, () => pick(CONSONANTS) + pick(VOWELS));
  let bits = syllables * Math.log2(CONSONANTS.length * VOWELS.length);
  if (o.capital) {
    const k = randomInt(syllables);
    parts[k] = parts[k][0].toUpperCase() + parts[k].slice(1);
    bits += Math.log2(syllables);
  }
  const groups = [];
  for (let i = 0; i < parts.length; i += 3) groups.push(parts.slice(i, i + 3).join(''));
  let value = groups.join('-');
  if (o.digits) {
    value += '-' + randomInt(10) + randomInt(10);
    bits += Math.log2(100);
  }
  return { value, bits, length: value.length };
}

/** Un code est jugé trop évident s'il est répété, en suite, ou s'il ressemble à une année. */
/* Codes à 4 chiffres parmi les plus choisis dans les fuites connues, et que les règles ci-dessous ne voient pas :
   colonnes, diagonales et tours du pavé numérique, couples répétés, « 2000 », « 1004 »… */
const COMMON_PINS = new Set(`2580 0852 1470 0741 3690 0963 1590 9510 3570 7530 1379 9731 7913 3179 2468 8642 1357 7531 9753 3579 0246 2460
1122 1133 1144 1155 1166 1177 1188 1199 2233 3344 4455 5566 6677 7788 8899 9900 0011 1313 1414 1515 1616 1717 1818 2424 2525 6969 4321 1004 1010 2000 2020
0007 0070 0069 1123 1233 1230 0123 4567 5678 6789 7890 9876 8765 7654 6543 5432 3210 2222 1112 1211 1221 1001 2112 2002 5005 5683 4711 1984 2001 4200 0420 1337`.split(/\s+/));
const KEYPAD = { 1: [0, 0], 2: [0, 1], 3: [0, 2], 4: [1, 0], 5: [1, 1], 6: [1, 2], 7: [2, 0], 8: [2, 1], 9: [2, 2], 0: [3, 1] };
/* ligne droite sur le pavé (colonne, rangée ou diagonale) : 2580, 147, 159, 963… quelle que soit la longueur */
function keypadLine(pin) {
  if (pin.length < 3) return false;
  const p = Array.from(pin, d => KEYPAD[d]);
  const dr = p[1][0] - p[0][0], dc = p[1][1] - p[0][1];
  if ((dr === 0 && dc === 0) || Math.abs(dr) > 1 || Math.abs(dc) > 1) return false;
  return p.every((q, i) => i === 0 || (q[0] - p[i - 1][0] === dr && q[1] - p[i - 1][1] === dc));
}
export function isWeakPin(pin) {
  if (COMMON_PINS.has(pin) || keypadLine(pin)) return true;
  /* à 6 chiffres : une date (jjmmaa, aammjj) ou un code à 4 chiffres courant complété (252580, 258000) */
  if (pin.length === 6 && (/^(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])\d\d$/.test(pin) || /^\d\d(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/.test(pin))) return true;
  if (/^(\d)\1+$/.test(pin)) return true;
  const d = Array.from(pin, Number);
  const step = d[1] - d[0];
  if ((step === 1 || step === -1) && d.every((x, i) => i === 0 || x - d[i - 1] === step)) return true;
  if (pin.length % 2 === 0 && /^(\d\d)\1+$/.test(pin)) return true;
  if (pin.length === 4 && /^(19|20)\d\d$/.test(pin)) return true;
  if (pin.length % 2 === 0 && pin.slice(0, pin.length / 2) === pin.slice(pin.length / 2)) return true;
  if (pin === Array.from(pin).reverse().join('') && pin.length <= 6) return true;
  return false;
}
const pinSpace = new Map();
function strongPinCount(length) {
  if (pinSpace.has(length)) return pinSpace.get(length);
  let count;
  if (length <= 6) {
    count = 0;
    const max = Math.pow(10, length);
    for (let i = 0; i < max; i++) if (!isWeakPin(String(i).padStart(length, '0'))) count++;
  } else count = Math.pow(10, length);     // la part des codes écartés devient négligeable
  pinSpace.set(length, count);
  return count;
}
export function pin(o) {
  const length = Math.max(4, Math.min(12, Math.floor(o.length)));
  let value;
  do { value = Array.from({ length }, () => randomInt(10)).join(''); } while (isWeakPin(value));
  return { value, bits: Math.log2(strongPinCount(length)), length };
}

/**
 * Phrase de passe : mots tirés au hasard dans une liste.
 * @param {string[]} words
 * @param {{count:number, separator?:string, capitalize?:boolean, number?:boolean}} o
 */
export function passphrase(words, o) {
  const count = Math.max(3, Math.min(12, Math.floor(o.count)));
  const chosen = Array.from({ length: count }, () => pick(words));
  let bits = count * Math.log2(words.length);
  let parts = o.capitalize ? chosen.map(w => w[0].toUpperCase() + w.slice(1)) : chosen.slice();
  if (o.number) {
    const k = randomInt(count);
    parts[k] += String(randomInt(10)) + randomInt(10);
    bits += Math.log2(count) + Math.log2(100);
  }
  const value = parts.join(o.separator === undefined ? '-' : o.separator);
  return { value, bits, length: value.length, words: chosen };
}

/** Temps moyen pour trouver un secret de n bits, à un rythme donné (essais par seconde). */
export function secondsToCrack(bits, perSecond) {
  return Math.pow(2, bits - 1) / perSecond;
}
