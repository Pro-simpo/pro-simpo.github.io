/* Calcul des scores CVSS v3.1 (base, temporel, environnemental) et v4.0 (base, menace, environnement).
   Formules de la spécification FIRST : v3.1 section 7, v4.0 section 8 (MacroVecteurs, table de référence, interpolation).
   Moteur pur, testable avec Node. Les textes d'explication sont dans l'interface. */

/* ============================== v3.1 ============================== */
export const V31_BASE = ['AV', 'AC', 'PR', 'UI', 'S', 'C', 'I', 'A'];
export const V31_TEMPORAL = ['E', 'RL', 'RC'];
export const V31_ENV = ['CR', 'IR', 'AR', 'MAV', 'MAC', 'MPR', 'MUI', 'MS', 'MC', 'MI', 'MA'];
export const V31_VALUES = {
  AV: ['N', 'A', 'L', 'P'], AC: ['L', 'H'], PR: ['N', 'L', 'H'], UI: ['N', 'R'], S: ['U', 'C'], C: ['H', 'L', 'N'], I: ['H', 'L', 'N'], A: ['H', 'L', 'N'],
  E: ['X', 'H', 'F', 'P', 'U'], RL: ['X', 'U', 'W', 'T', 'O'], RC: ['X', 'C', 'R', 'U'],
  CR: ['X', 'H', 'M', 'L'], IR: ['X', 'H', 'M', 'L'], AR: ['X', 'H', 'M', 'L'],
  MAV: ['X', 'N', 'A', 'L', 'P'], MAC: ['X', 'L', 'H'], MPR: ['X', 'N', 'L', 'H'], MUI: ['X', 'N', 'R'], MS: ['X', 'U', 'C'], MC: ['X', 'H', 'L', 'N'], MI: ['X', 'H', 'L', 'N'], MA: ['X', 'H', 'L', 'N']
};
const W31 = {
  AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 }, AC: { L: 0.77, H: 0.44 }, UI: { N: 0.85, R: 0.62 },
  CIA: { H: 0.56, L: 0.22, N: 0 },
  E: { X: 1, H: 1, F: 0.97, P: 0.94, U: 0.91 }, RL: { X: 1, U: 1, W: 0.97, T: 0.96, O: 0.95 }, RC: { X: 1, C: 1, R: 0.96, U: 0.92 },
  REQ: { X: 1, H: 1.5, M: 1, L: 0.5 }
};
const pr31 = (v, changed) => (v === 'N' ? 0.85 : v === 'L' ? (changed ? 0.68 : 0.62) : (changed ? 0.5 : 0.27));
/** Arrondi « Roundup » de la spécification 3.1 (au dixième supérieur, sans erreur de flottant). */
export function roundup(x) {
  const i = Math.round(x * 100000);
  return i % 10000 === 0 ? i / 100000 : (Math.floor(i / 10000) + 1) / 10;
}
export function severity(score) {
  if (score === 0) return 'none';
  if (score < 4) return 'low';
  if (score < 7) return 'medium';
  if (score < 9) return 'high';
  return 'critical';
}
export function defaultMetrics31() {
  const m = {};
  for (const k of V31_BASE) m[k] = V31_VALUES[k][0];
  for (const k of [...V31_TEMPORAL, ...V31_ENV]) m[k] = 'X';
  m.C = 'N'; m.I = 'N'; m.A = 'N';
  return m;
}
/** Scores v3.1 : { base, impact, exploitability, temporal, environmental, severity: {base, temporal, environmental} } */
export function score31(m) {
  const changed = m.S === 'C';
  const iss = 1 - (1 - W31.CIA[m.C]) * (1 - W31.CIA[m.I]) * (1 - W31.CIA[m.A]);
  const impact = changed ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15) : 6.42 * iss;
  const expl = 8.22 * W31.AV[m.AV] * W31.AC[m.AC] * pr31(m.PR, changed) * W31.UI[m.UI];
  const base = impact <= 0 ? 0 : changed ? roundup(Math.min(1.08 * (impact + expl), 10)) : roundup(Math.min(impact + expl, 10));
  const tf = W31.E[m.E || 'X'] * W31.RL[m.RL || 'X'] * W31.RC[m.RC || 'X'];
  const temporal = roundup(base * tf);
  /* environnemental : métriques modifiées (X = valeur de base) */
  const mod = k => (m['M' + k] && m['M' + k] !== 'X' ? m['M' + k] : m[k]);
  const ms = mod('S') === 'C';
  const miss = Math.min(1 - (1 - W31.REQ[m.CR || 'X'] * W31.CIA[mod('C')]) * (1 - W31.REQ[m.IR || 'X'] * W31.CIA[mod('I')]) * (1 - W31.REQ[m.AR || 'X'] * W31.CIA[mod('A')]), 0.915);
  const mImpact = ms ? 7.52 * (miss - 0.029) - 3.25 * Math.pow(miss * 0.9731 - 0.02, 13) : 6.42 * miss;
  const mExpl = 8.22 * W31.AV[mod('AV')] * W31.AC[mod('AC')] * pr31(mod('PR'), ms) * W31.UI[mod('UI')];
  const environmental = mImpact <= 0 ? 0 : ms ? roundup(roundup(Math.min(1.08 * (mImpact + mExpl), 10)) * tf) : roundup(roundup(Math.min(mImpact + mExpl, 10)) * tf);
  return { base, impact: Math.max(0, Math.round(impact * 10) / 10), exploitability: Math.round(expl * 10) / 10, temporal, environmental,
    severity: { base: severity(base), temporal: severity(temporal), environmental: severity(environmental) } };
}

/* ============================== v4.0 ============================== */
export const V40_BASE = ['AV', 'AC', 'AT', 'PR', 'UI', 'VC', 'VI', 'VA', 'SC', 'SI', 'SA'];
export const V40_THREAT = ['E'];
export const V40_ENV = ['CR', 'IR', 'AR', 'MAV', 'MAC', 'MAT', 'MPR', 'MUI', 'MVC', 'MVI', 'MVA', 'MSC', 'MSI', 'MSA'];
export const V40_VALUES = {
  AV: ['N', 'A', 'L', 'P'], AC: ['L', 'H'], AT: ['N', 'P'], PR: ['N', 'L', 'H'], UI: ['N', 'P', 'A'],
  VC: ['H', 'L', 'N'], VI: ['H', 'L', 'N'], VA: ['H', 'L', 'N'], SC: ['H', 'L', 'N'], SI: ['H', 'L', 'N'], SA: ['H', 'L', 'N'],
  E: ['X', 'A', 'P', 'U'], CR: ['X', 'H', 'M', 'L'], IR: ['X', 'H', 'M', 'L'], AR: ['X', 'H', 'M', 'L'],
  MAV: ['X', 'N', 'A', 'L', 'P'], MAC: ['X', 'L', 'H'], MAT: ['X', 'N', 'P'], MPR: ['X', 'N', 'L', 'H'], MUI: ['X', 'N', 'P', 'A'],
  MVC: ['X', 'H', 'L', 'N'], MVI: ['X', 'H', 'L', 'N'], MVA: ['X', 'H', 'L', 'N'], MSC: ['X', 'H', 'L', 'N'], MSI: ['X', 'S', 'H', 'L', 'N'], MSA: ['X', 'S', 'H', 'L', 'N']
};
/* Table de référence des MacroVecteurs (clé EQ1 EQ2 EQ3 EQ4 EQ5 EQ6), spécification 4.0. */
const LOOKUP40 = {
  '000000': 10, '000001': 9.9, '000010': 9.8, '000011': 9.5, '000020': 9.5, '000021': 9.2, '000100': 10, '000101': 9.6, '000110': 9.3, '000111': 8.7, '000120': 9.1, '000121': 8.1,
  '000200': 9.3, '000201': 9, '000210': 8.9, '000211': 8, '000220': 8.1, '000221': 6.8, '001000': 9.8, '001001': 9.5, '001010': 9.5, '001011': 9.2, '001020': 9, '001021': 8.4,
  '001100': 9.3, '001101': 9.2, '001110': 8.9, '001111': 8.1, '001120': 8.1, '001121': 6.5, '001200': 8.8, '001201': 8, '001210': 7.8, '001211': 7, '001220': 6.9, '001221': 4.8,
  '002001': 9.2, '002011': 8.2, '002021': 7.2, '002101': 7.9, '002111': 6.9, '002121': 5, '002201': 6.9, '002211': 5.5, '002221': 2.7,
  '010000': 9.9, '010001': 9.7, '010010': 9.5, '010011': 9.2, '010020': 9.2, '010021': 8.5, '010100': 9.5, '010101': 9.1, '010110': 9, '010111': 8.3, '010120': 8.4, '010121': 7.1,
  '010200': 9.2, '010201': 8.1, '010210': 8.2, '010211': 7.1, '010220': 7.2, '010221': 5.3, '011000': 9.5, '011001': 9.3, '011010': 9.2, '011011': 8.5, '011020': 8.5, '011021': 7.3,
  '011100': 9.2, '011101': 8.2, '011110': 8, '011111': 7.2, '011120': 7, '011121': 5.9, '011200': 8.4, '011201': 7, '011210': 7.1, '011211': 5.2, '011220': 5, '011221': 3,
  '012001': 8.6, '012011': 7.5, '012021': 5.2, '012101': 7.1, '012111': 5.2, '012121': 2.9, '012201': 6.3, '012211': 2.9, '012221': 1.7,
  '100000': 9.8, '100001': 9.5, '100010': 9.4, '100011': 8.7, '100020': 9.1, '100021': 8.1, '100100': 9.4, '100101': 8.9, '100110': 8.6, '100111': 7.4, '100120': 7.7, '100121': 6.4,
  '100200': 8.7, '100201': 7.5, '100210': 7.4, '100211': 6.3, '100220': 6.3, '100221': 4.9, '101000': 9.4, '101001': 8.9, '101010': 8.8, '101011': 7.7, '101020': 7.6, '101021': 6.7,
  '101100': 8.6, '101101': 7.6, '101110': 7.4, '101111': 5.8, '101120': 5.9, '101121': 5, '101200': 7.2, '101201': 5.7, '101210': 5.7, '101211': 5.2, '101220': 5.2, '101221': 2.5,
  '102001': 8.3, '102011': 7, '102021': 5.4, '102101': 6.5, '102111': 5.8, '102121': 2.6, '102201': 5.3, '102211': 2.1, '102221': 1.3,
  '110000': 9.5, '110001': 9, '110010': 8.8, '110011': 7.6, '110020': 7.6, '110021': 7, '110100': 9, '110101': 7.7, '110110': 7.5, '110111': 6.2, '110120': 6.1, '110121': 5.3,
  '110200': 7.7, '110201': 6.6, '110210': 6.8, '110211': 5.9, '110220': 5.2, '110221': 3, '111000': 8.9, '111001': 7.8, '111010': 7.6, '111011': 6.7, '111020': 6.2, '111021': 5.8,
  '111100': 7.4, '111101': 5.9, '111110': 5.7, '111111': 5.7, '111120': 4.7, '111121': 2.3, '111200': 6.1, '111201': 5.2, '111210': 5.7, '111211': 2.9, '111220': 2.4, '111221': 1.6,
  '112001': 7.1, '112011': 5.9, '112021': 3, '112101': 5.8, '112111': 2.6, '112121': 1.5, '112201': 2.3, '112211': 1.3, '112221': 0.6,
  '200000': 9.3, '200001': 8.7, '200010': 8.6, '200011': 7.2, '200020': 7.5, '200021': 5.8, '200100': 8.6, '200101': 7.4, '200110': 7.4, '200111': 6.1, '200120': 5.6, '200121': 3.4,
  '200200': 7, '200201': 5.4, '200210': 5.2, '200211': 4, '200220': 4, '200221': 2.2, '201000': 8.5, '201001': 7.5, '201010': 7.4, '201011': 5.5, '201020': 6.2, '201021': 5.1,
  '201100': 7.2, '201101': 5.7, '201110': 5.5, '201111': 4.1, '201120': 4.6, '201121': 1.9, '201200': 5.3, '201201': 3.6, '201210': 3.4, '201211': 1.9, '201220': 1.9, '201221': 0.8,
  '202001': 6.4, '202011': 5.1, '202021': 2, '202101': 4.7, '202111': 2.1, '202121': 1.1, '202201': 2.4, '202211': 0.9, '202221': 0.4,
  '210000': 8.8, '210001': 7.5, '210010': 7.3, '210011': 5.3, '210020': 6, '210021': 5, '210100': 7.3, '210101': 5.5, '210110': 5.9, '210111': 4, '210120': 4.1, '210121': 2,
  '210200': 5.4, '210201': 4.3, '210210': 4.5, '210211': 2.2, '210220': 2, '210221': 1.1, '211000': 7.5, '211001': 5.5, '211010': 5.8, '211011': 4.5, '211020': 4, '211021': 2.1,
  '211100': 6.1, '211101': 5.1, '211110': 4.8, '211111': 1.8, '211120': 2, '211121': 0.9, '211200': 4.6, '211201': 1.8, '211210': 1.7, '211211': 0.7, '211220': 0.8, '211221': 0.2,
  '212001': 5.3, '212011': 2.4, '212021': 1.4, '212101': 2.4, '212111': 1.2, '212121': 0.5, '212201': 1, '212211': 0.3, '212221': 0.1
};
/* Sous-vecteurs de sévérité maximale par niveau d'équivalence (spécification 4.0, section 8.2). */
const MAX_COMPOSED = {
  eq1: { 0: ['AV:N/PR:N/UI:N/'], 1: ['AV:A/PR:N/UI:N/', 'AV:N/PR:L/UI:N/', 'AV:N/PR:N/UI:P/'], 2: ['AV:P/PR:N/UI:N/', 'AV:A/PR:L/UI:P/'] },
  eq2: { 0: ['AC:L/AT:N/'], 1: ['AC:H/AT:N/', 'AC:L/AT:P/'] },
  eq3: {
    0: { 0: ['VC:H/VI:H/VA:H/CR:H/IR:H/AR:H/'], 1: ['VC:H/VI:H/VA:L/CR:M/IR:M/AR:H/', 'VC:H/VI:H/VA:H/CR:M/IR:M/AR:M/'] },
    1: { 0: ['VC:L/VI:H/VA:H/CR:H/IR:H/AR:H/', 'VC:H/VI:L/VA:H/CR:H/IR:H/AR:H/'], 1: ['VC:L/VI:H/VA:L/CR:H/IR:M/AR:H/', 'VC:L/VI:H/VA:H/CR:H/IR:M/AR:M/', 'VC:H/VI:L/VA:H/CR:M/IR:H/AR:M/', 'VC:H/VI:L/VA:L/CR:M/IR:H/AR:H/', 'VC:L/VI:L/VA:H/CR:H/IR:H/AR:M/'] },
    2: { 1: ['VC:L/VI:L/VA:L/CR:H/IR:H/AR:H/'] }
  },
  eq4: { 0: ['SC:H/SI:S/SA:S/'], 1: ['SC:H/SI:H/SA:H/'], 2: ['SC:L/SI:L/SA:L/'] },
  eq5: { 0: ['E:A/'], 1: ['E:P/'], 2: ['E:U/'] }
};
const MAX_SEVERITY = { eq1: { 0: 1, 1: 4, 2: 5 }, eq2: { 0: 1, 1: 2 }, eq3eq6: { 0: { 0: 7, 1: 6 }, 1: { 0: 8, 1: 8 }, 2: { 1: 10 } }, eq4: { 0: 6, 1: 5, 2: 4 }, eq5: { 0: 1, 1: 1, 2: 1 } };
const LEVELS40 = {
  AV: { N: 0, A: 0.1, L: 0.2, P: 0.3 }, PR: { N: 0, L: 0.1, H: 0.2 }, UI: { N: 0, P: 0.1, A: 0.2 }, AC: { L: 0, H: 0.1 }, AT: { N: 0, P: 0.1 },
  VC: { H: 0, L: 0.1, N: 0.2 }, VI: { H: 0, L: 0.1, N: 0.2 }, VA: { H: 0, L: 0.1, N: 0.2 },
  SC: { H: 0.1, L: 0.2, N: 0.3 }, SI: { S: 0, H: 0.1, L: 0.2, N: 0.3 }, SA: { S: 0, H: 0.1, L: 0.2, N: 0.3 },
  CR: { H: 0, M: 0.1, L: 0.2 }, IR: { H: 0, M: 0.1, L: 0.2 }, AR: { H: 0, M: 0.1, L: 0.2 }, E: { U: 0.2, P: 0.1, A: 0 }
};
export function defaultMetrics40() {
  const m = {};
  for (const k of V40_BASE) m[k] = V40_VALUES[k][0];
  for (const k of ['VC', 'VI', 'VA', 'SC', 'SI', 'SA']) m[k] = 'N';
  for (const k of [...V40_THREAT, ...V40_ENV]) m[k] = 'X';
  return m;
}
/** Valeurs « effectives » : métriques modifiées qui remplacent la base, X remplacé par le défaut de la spécification. */
function effective40(m) {
  const e = {};
  for (const k of V40_BASE) { const mv = m['M' + k]; e[k] = mv && mv !== 'X' ? mv : m[k]; }
  e.E = m.E && m.E !== 'X' ? m.E : 'A';
  for (const k of ['CR', 'IR', 'AR']) e[k] = m[k] && m[k] !== 'X' ? m[k] : 'H';
  return e;
}
function macro40(e) {
  const eq1 = (e.AV === 'N' && e.PR === 'N' && e.UI === 'N') ? 0 : ((e.AV === 'N' || e.PR === 'N' || e.UI === 'N') && e.AV !== 'P') ? 1 : 2;
  const eq2 = (e.AC === 'L' && e.AT === 'N') ? 0 : 1;
  const eq3 = (e.VC === 'H' && e.VI === 'H') ? 0 : (e.VC === 'H' || e.VI === 'H' || e.VA === 'H') ? 1 : 2;
  const eq4 = (e.SI === 'S' || e.SA === 'S') ? 0 : (e.SC === 'H' || e.SI === 'H' || e.SA === 'H') ? 1 : 2;
  const eq5 = e.E === 'A' ? 0 : e.E === 'P' ? 1 : 2;
  const eq6 = ((e.CR === 'H' && e.VC === 'H') || (e.IR === 'H' && e.VI === 'H') || (e.AR === 'H' && e.VA === 'H')) ? 0 : 1;
  return [eq1, eq2, eq3, eq4, eq5, eq6];
}
const lookup = (a) => { const v = LOOKUP40[a.join('')]; return v === undefined ? NaN : v; };
function parseMax(s) { const o = {}; for (const part of s.split('/')) { if (!part) continue; const [k, v] = part.split(':'); o[k] = v; } return o; }
/** Score v4.0 complet : { score, severity, macro } ; les métriques Menace et Environnement sont prises en compte si renseignées. */
export function score40(m) {
  const e = effective40(m);
  if (['VC', 'VI', 'VA', 'SC', 'SI', 'SA'].every(k => e[k] === 'N')) return { score: 0, severity: 'none', macro: macro40(e).join('') };
  const mv = macro40(e);
  const [eq1, eq2, eq3, eq4, eq5, eq6] = mv;
  const value = lookup(mv);
  if (Number.isNaN(value)) return { score: 0, severity: 'none', macro: mv.join('') };
  /* scores des MacroVecteurs voisins, un cran plus bas pour chaque EQ */
  const lowerEq1 = lookup([eq1 + 1, eq2, eq3, eq4, eq5, eq6]);
  const lowerEq2 = lookup([eq1, eq2 + 1, eq3, eq4, eq5, eq6]);
  let lowerEq3eq6;
  if (eq3 === 1 && eq6 === 1) lowerEq3eq6 = lookup([eq1, eq2, eq3 + 1, eq4, eq5, eq6]);
  else if (eq3 === 0 && eq6 === 1) lowerEq3eq6 = lookup([eq1, eq2, eq3 + 1, eq4, eq5, eq6]);
  else if (eq3 === 1 && eq6 === 0) lowerEq3eq6 = lookup([eq1, eq2, eq3, eq4, eq5, eq6 + 1]);
  else if (eq3 === 0 && eq6 === 0) { const l = lookup([eq1, eq2, eq3, eq4, eq5, eq6 + 1]), r = lookup([eq1, eq2, eq3 + 1, eq4, eq5, eq6]); lowerEq3eq6 = Math.max(Number.isNaN(l) ? -1 : l, Number.isNaN(r) ? -1 : r); if (lowerEq3eq6 < 0) lowerEq3eq6 = NaN; }
  else lowerEq3eq6 = lookup([eq1, eq2, eq3 + 1, eq4, eq5, eq6 + 1]);
  const lowerEq4 = lookup([eq1, eq2, eq3, eq4 + 1, eq5, eq6]);
  const lowerEq5 = lookup([eq1, eq2, eq3, eq4, eq5 + 1, eq6]);
  /* distance aux sous-vecteurs de sévérité maximale : première combinaison où aucune distance n'est négative */
  const keys = ['AV', 'PR', 'UI', 'AC', 'AT', 'VC', 'VI', 'VA', 'SC', 'SI', 'SA', 'CR', 'IR', 'AR'];
  let dist = null;
  for (const a of MAX_COMPOSED.eq1[eq1]) for (const b of MAX_COMPOSED.eq2[eq2]) for (const c of (MAX_COMPOSED.eq3[eq3] || {})[eq6] || []) for (const d of MAX_COMPOSED.eq4[eq4]) for (const f of MAX_COMPOSED.eq5[eq5]) {
    const mx = parseMax(a + b + c + d + f);
    const dd = {};
    let ok = true;
    for (const k of keys) { dd[k] = LEVELS40[k][e[k]] - LEVELS40[k][mx[k]]; if (dd[k] < 0) { ok = false; break; } }
    if (ok) { dist = dd; break; }
  }
  if (!dist) return { score: value, severity: severity(value), macro: mv.join('') };
  const step = 0.1;
  const cur = { eq1: dist.AV + dist.PR + dist.UI, eq2: dist.AC + dist.AT, eq3eq6: dist.VC + dist.VI + dist.VA + dist.CR + dist.IR + dist.AR, eq4: dist.SC + dist.SI + dist.SA, eq5: 0 };
  const avail = { eq1: value - lowerEq1, eq2: value - lowerEq2, eq3eq6: value - lowerEq3eq6, eq4: value - lowerEq4, eq5: value - lowerEq5 };
  const maxSev = { eq1: MAX_SEVERITY.eq1[eq1] * step, eq2: MAX_SEVERITY.eq2[eq2] * step, eq3eq6: MAX_SEVERITY.eq3eq6[eq3][eq6] * step, eq4: MAX_SEVERITY.eq4[eq4] * step, eq5: MAX_SEVERITY.eq5[eq5] * step };
  let n = 0, sum = 0;
  for (const k of ['eq1', 'eq2', 'eq3eq6', 'eq4', 'eq5']) {
    if (Number.isNaN(avail[k])) continue;
    n++;
    sum += avail[k] * (cur[k] / maxSev[k]);
  }
  let score = value - (n ? sum / n : 0);
  score = Math.max(0, Math.min(10, score));
  score = Math.round(score * 10) / 10;
  return { score, severity: severity(score), macro: mv.join('') };
}

/* ============================== vecteurs ============================== */
const ALL31 = [...V31_BASE, ...V31_TEMPORAL, ...V31_ENV];
const ALL40 = [...V40_BASE, ...V40_THREAT, ...V40_ENV];
/* Métriques supplémentaires de la v4.0 : elles décrivent le contexte (automatisable, rétablissement, urgence…) et ne
   changent pas le score. Acceptées à la lecture et gardées dans le vecteur. */
export const V40_SUPPLEMENTAL = { S: ['X', 'N', 'P'], AU: ['X', 'N', 'Y'], R: ['X', 'A', 'U', 'I'], V: ['X', 'D', 'C'], RE: ['X', 'L', 'M', 'H'], U: ['X', 'CLEAR', 'GREEN', 'AMBER', 'RED'] };
const U_WRITTEN = { CLEAR: 'Clear', GREEN: 'Green', AMBER: 'Amber', RED: 'Red', X: 'X' };

/* --- CVSS v2 (retiré, mais encore partout dans les anciens rapports) : score de base seulement --- */
const V2 = { AV: { L: 0.395, A: 0.646, N: 1 }, AC: { H: 0.35, M: 0.61, L: 0.71 }, AU: { M: 0.45, S: 0.56, N: 0.704 }, C: { N: 0, P: 0.275, C: 0.66 }, I: { N: 0, P: 0.275, C: 0.66 }, A: { N: 0, P: 0.275, C: 0.66 } };
/** Score de base d'un vecteur v2 « AV:N/AC:L/Au:N/C:P/I:P/A:P » : { base, severity } ou null s'il est incomplet. */
export function scoreV2(text) {
  const m = {};
  for (const part of String(text).replace(/^\(|\)$/g, '').replace(/^CVSS:2\.0\//i, '').split('/')) { const [k, v] = part.split(':'); if (k) m[k.toUpperCase()] = (v || '').toUpperCase(); }
  if (!['AV', 'AC', 'AU', 'C', 'I', 'A'].every(k => V2[k][m[k]] !== undefined)) return null;
  const impact = 10.41 * (1 - (1 - V2.C[m.C]) * (1 - V2.I[m.I]) * (1 - V2.A[m.A]));
  const exploit = 20 * V2.AV[m.AV] * V2.AC[m.AC] * V2.AU[m.AU];
  const base = Math.round(((0.6 * impact) + (0.4 * exploit) - 1.5) * (impact === 0 ? 0 : 1.176) * 10) / 10;
  return { base, severity: base >= 7 ? 'high' : base >= 4 ? 'medium' : 'low' };
}
/** Lit un vecteur « CVSS:3.1/… » ou « CVSS:4.0/… ». Rend { version, metrics } ou { error }. */
export function parseVector(text) {
  const raw = String(text || '').trim();
  /* le vecteur est souvent copié dans une phrase ou entre parenthèses : on prend le premier « CVSS:x.y/… » trouvé */
  const found = /CVSS:\d\.\d\/[A-Za-z]{1,3}:[A-Za-z]+(?:\/[A-Za-z]{1,3}:[A-Za-z]+)*/i.exec(raw);
  const s = found ? found[0] : raw;
  /* ancien format v2, reconnu à sa métrique « Au » : on le dit et on donne son score de base */
  const v2 = /(?:CVSS:2\.0\/)?\(?AV:[LAN]\/AC:[HML]\/Au:[MSN]\/C:[NPC]\/I:[NPC]\/A:[NPC]/i.exec(raw);
  if (v2 || /^CVSS:2\./i.test(s)) { const sc = v2 ? scoreV2(v2[0]) : null; return { error: 'v2', value: sc ? String(sc.base) : '', v2: sc }; }
  const m = /^CVSS:(3\.[01]|4\.0)\/(.+)$/i.exec(s);
  if (!m) return { error: 'prefix' };
  const version = m[1].startsWith('3') ? '3.1' : '4.0';
  const values = version === '3.1' ? V31_VALUES : V40_VALUES;
  const all = version === '3.1' ? ALL31 : ALL40;
  const base = version === '3.1' ? V31_BASE : V40_BASE;
  const metrics = version === '3.1' ? defaultMetrics31() : defaultMetrics40();
  const seen = new Set();
  for (const part of m[2].split('/')) {
    const [k, v] = part.split(':');
    const key = (k || '').toUpperCase(), val = (v || '').toUpperCase();
    if (version === '4.0' && V40_SUPPLEMENTAL[key]) {
      if (!V40_SUPPLEMENTAL[key].includes(val)) return { error: 'value', value: key + ':' + (v || '') };
      if (seen.has(key)) return { error: 'duplicate', value: key };
      seen.add(key);
      metrics[key] = key === 'U' ? U_WRITTEN[val] : val;
      continue;
    }
    if (!all.includes(key)) return { error: 'metric', value: key };
    if (!values[key].includes(val)) return { error: 'value', value: key + ':' + val };
    if (seen.has(key)) return { error: 'duplicate', value: key };
    seen.add(key);
    metrics[key] = val;
  }
  for (const k of base) if (!seen.has(k)) return { error: 'missing', value: k };
  return { version, metrics };
}
/** Écrit le vecteur : base toujours, puis les métriques renseignées (≠ X). */
export function toVector(version, m) {
  const base = version === '3.1' ? V31_BASE : V40_BASE;
  const rest = version === '3.1' ? [...V31_TEMPORAL, ...V31_ENV] : [...V40_THREAT, ...V40_ENV];
  const parts = base.map(k => k + ':' + m[k]);
  for (const k of rest) if (m[k] && m[k] !== 'X') parts.push(k + ':' + m[k]);
  if (version === '4.0') for (const k of Object.keys(V40_SUPPLEMENTAL)) if (m[k] && m[k] !== 'X') parts.push(k + ':' + m[k]);
  return 'CVSS:' + version + '/' + parts.join('/');
}
/** Calcule tout d'un coup à partir d'un vecteur. */
export function scoreVector(text) {
  const p = parseVector(text);
  if (p.error) return p;
  return p.version === '3.1' ? { version: '3.1', metrics: p.metrics, ...score31(p.metrics) } : { version: '4.0', metrics: p.metrics, ...score40(p.metrics) };
}
