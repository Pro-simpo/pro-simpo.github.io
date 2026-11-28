/* Outil : « Calculer un score CVSS » (v3.1 et v4.0). Tout se calcule dans le navigateur. */
import { V31_BASE, V31_TEMPORAL, V31_ENV, V31_VALUES, V40_BASE, V40_THREAT, V40_ENV, V40_VALUES, defaultMetrics31, defaultMetrics40, score31, score40, parseVector, toVector } from '../lib/cvss.js';
import { t, fmt } from '../lib/i18n.js';
import { h, icon, clear, copyText } from '../lib/dom.js';

export const strings = {
  en: {
    'cv.why': 'CVSS gives a vulnerability a score from 0 to 10 from its characteristics. Pick each metric, the score and the vector string update as you go.',
    'cv.v31': 'CVSS v3.1', 'cv.v40': 'CVSS v4.0',
    'cv.score': 'Score', 'cv.base': 'Base', 'cv.temporal': 'Temporal', 'cv.environmental': 'Environmental', 'cv.overall': 'Score',
    'cv.sub': 'Impact {i} · Exploitability {e}', 'cv.withExtra': 'Threat and environment metrics included when they are set.',
    'cv.sev.none': 'None', 'cv.sev.low': 'Low', 'cv.sev.medium': 'Medium', 'cv.sev.high': 'High', 'cv.sev.critical': 'Critical',
    'cv.vector': 'Vector string', 'cv.copyVector': 'Copy the vector', 'cv.copyLink': 'Copy a link to this score', 'cv.reset': 'Reset',
    'cv.paste': 'Paste a vector', 'cv.pastePh': 'CVSS:3.1/AV:N/AC:L/... or CVSS:4.0/AV:N/...', 'cv.load': 'Load',
    'cv.err.prefix': 'The vector must start with CVSS:3.1/ or CVSS:4.0/.',
    'cv.err.v2': 'This is a CVSS version 2 vector, an old format withdrawn in 2022. Its base score is {v}. It cannot be converted automatically: the questions are not the same. Rate the flaw again below, in 3.1 or 4.0.', 'cv.err.metric': 'Unknown metric: {v}.', 'cv.err.value': 'Unknown value: {v}.', 'cv.err.missing': 'Missing base metric: {v}.', 'cv.err.duplicate': 'Metric given twice: {v}.',
    'cv.g.base': 'Base metrics', 'cv.g.expl': 'How it can be exploited', 'cv.g.impact': 'What the attacker gets', 'cv.g.impactSub': 'On other systems (subsequent)',
    'cv.g.temporal': 'Temporal metrics (optional)', 'cv.g.threat': 'Threat metrics (optional)', 'cv.g.env': 'Environmental metrics (optional)', 'cv.g.envHelp': 'Adjust the score to your own context: how much you value confidentiality, integrity and availability, and what changes in your deployment.',
    'cv.g.mod': 'Modified base metrics', 'cv.modPrefix': 'Modified: {name}', 'cv.notSet': 'Not defined',
    'cv.m.AV': 'Attack vector', 'cv.h.AV': 'From where can the attack start?', 'cv.v.AV.N': 'Network', 'cv.v.AV.A': 'Adjacent network', 'cv.v.AV.L': 'Local', 'cv.v.AV.P': 'Physical',
    'cv.m.AC': 'Attack complexity', 'cv.h.AC': 'Are there conditions outside the attacker’s control to get right?', 'cv.v.AC.L': 'Low', 'cv.v.AC.H': 'High',
    'cv.m.AT': 'Attack requirements', 'cv.h.AT': 'Does the target need to be in a particular state (race condition, specific configuration)?', 'cv.v.AT.N': 'None', 'cv.v.AT.P': 'Present',
    'cv.m.PR': 'Privileges required', 'cv.h.PR': 'What account does the attacker need before attacking?', 'cv.v.PR.N': 'None', 'cv.v.PR.L': 'Low (user)', 'cv.v.PR.H': 'High (admin)',
    'cv.m.UI': 'User interaction', 'cv.h.UI': 'Does a victim have to do something (click, open a file)?', 'cv.v.UI.N': 'None', 'cv.v.UI.R': 'Required', 'cv.v.UI.P': 'Passive', 'cv.v.UI.A': 'Active',
    'cv.m.S': 'Scope', 'cv.h.S': 'Can the attack reach beyond the vulnerable component (another application, the host)?', 'cv.v.S.U': 'Unchanged', 'cv.v.S.C': 'Changed',
    'cv.m.C': 'Confidentiality', 'cv.h.C': 'How much data can be read?', 'cv.m.I': 'Integrity', 'cv.h.I': 'How much data can be modified?', 'cv.m.A': 'Availability', 'cv.h.A': 'Can the service be stopped or slowed?',
    'cv.v.C.H': 'High', 'cv.v.C.L': 'Low', 'cv.v.C.N': 'None', 'cv.v.I.H': 'High', 'cv.v.I.L': 'Low', 'cv.v.I.N': 'None', 'cv.v.A.H': 'High', 'cv.v.A.L': 'Low', 'cv.v.A.N': 'None',
    'cv.m.VC': 'Confidentiality (vulnerable system)', 'cv.h.VC': 'Data that can be read on the attacked system.', 'cv.m.VI': 'Integrity (vulnerable system)', 'cv.h.VI': 'Data that can be modified on the attacked system.', 'cv.m.VA': 'Availability (vulnerable system)', 'cv.h.VA': 'Can the attacked system be stopped or slowed?',
    'cv.m.SC': 'Confidentiality (subsequent)', 'cv.h.SC': 'Data readable on other systems reached through the attack.', 'cv.m.SI': 'Integrity (subsequent)', 'cv.h.SI': 'Data modifiable on other systems.', 'cv.m.SA': 'Availability (subsequent)', 'cv.h.SA': 'Other systems that can be stopped.',
    'cv.v.VC.H': 'High', 'cv.v.VC.L': 'Low', 'cv.v.VC.N': 'None', 'cv.v.VI.H': 'High', 'cv.v.VI.L': 'Low', 'cv.v.VI.N': 'None', 'cv.v.VA.H': 'High', 'cv.v.VA.L': 'Low', 'cv.v.VA.N': 'None',
    'cv.v.SC.H': 'High', 'cv.v.SC.L': 'Low', 'cv.v.SC.N': 'None', 'cv.v.SI.H': 'High', 'cv.v.SI.L': 'Low', 'cv.v.SI.N': 'None', 'cv.v.SI.S': 'Safety', 'cv.v.SA.H': 'High', 'cv.v.SA.L': 'Low', 'cv.v.SA.N': 'None', 'cv.v.SA.S': 'Safety',
    'cv.m.E': 'Exploit code maturity', 'cv.h.E': 'Is there a working exploit out there?', 'cv.v.E.X': 'Not defined', 'cv.v.E.H': 'High (reliable, automated)', 'cv.v.E.F': 'Functional', 'cv.v.E.P': 'Proof of concept', 'cv.v.E.U': 'Unproven',
    'cv.v.E4.X': 'Not defined', 'cv.v.E4.A': 'Attacked (exploited in the wild)', 'cv.v.E4.P': 'Proof of concept', 'cv.v.E4.U': 'Unreported',
    'cv.m.RL': 'Remediation level', 'cv.h.RL': 'Is there a fix?', 'cv.v.RL.X': 'Not defined', 'cv.v.RL.U': 'Unavailable', 'cv.v.RL.W': 'Workaround', 'cv.v.RL.T': 'Temporary fix', 'cv.v.RL.O': 'Official fix',
    'cv.m.RC': 'Report confidence', 'cv.h.RC': 'How sure are we the vulnerability is real?', 'cv.v.RC.X': 'Not defined', 'cv.v.RC.C': 'Confirmed', 'cv.v.RC.R': 'Reasonable', 'cv.v.RC.U': 'Unknown',
    'cv.m.CR': 'Confidentiality requirement', 'cv.h.CR': 'How much does confidentiality matter for this asset?', 'cv.m.IR': 'Integrity requirement', 'cv.h.IR': 'How much does integrity matter for this asset?', 'cv.m.AR': 'Availability requirement', 'cv.h.AR': 'How much does availability matter for this asset?',
    'cv.v.CR.X': 'Not defined', 'cv.v.CR.H': 'High', 'cv.v.CR.M': 'Medium', 'cv.v.CR.L': 'Low', 'cv.v.IR.X': 'Not defined', 'cv.v.IR.H': 'High', 'cv.v.IR.M': 'Medium', 'cv.v.IR.L': 'Low', 'cv.v.AR.X': 'Not defined', 'cv.v.AR.H': 'High', 'cv.v.AR.M': 'Medium', 'cv.v.AR.L': 'Low',
    'cv.spec31': 'CVSS 3.1 specification (FIRST)', 'cv.spec40': 'CVSS 4.0 specification (FIRST)',
    'cv.how': 'What it is for', 'cv.how1': 'CVSS describes how serious a vulnerability is in itself. It helps to rank what to fix first, not to say how likely an attack is in your situation.',
    'cv.how2': 'The base score is what vendors and databases (NVD, CVE) publish. Temporal or threat metrics say whether an exploit exists today; environmental metrics adapt the score to your own systems.',
    'cv.how3': 'Two vulnerabilities with the same score can deserve very different urgency: an exposed public service weighs more than an isolated tool. Use the environmental metrics for that.',
    'cv.how4': 'Formulas are the official ones from FIRST (v3.1 section 7, v4.0 section 8). Everything is computed on your device.'
  },
  fr: {
    'cv.why': 'CVSS donne à une vulnérabilité une note de 0 à 10 à partir de ses caractéristiques. Choisissez chaque métrique : le score et le vecteur se mettent à jour au fur et à mesure.',
    'cv.v31': 'CVSS v3.1', 'cv.v40': 'CVSS v4.0',
    'cv.score': 'Score', 'cv.base': 'Base', 'cv.temporal': 'Temporel', 'cv.environmental': 'Environnemental', 'cv.overall': 'Score',
    'cv.sub': 'Impact {i} · Exploitabilité {e}', 'cv.withExtra': 'Les métriques de menace et d’environnement comptent dès qu’elles sont renseignées.',
    'cv.sev.none': 'Nulle', 'cv.sev.low': 'Faible', 'cv.sev.medium': 'Moyenne', 'cv.sev.high': 'Élevée', 'cv.sev.critical': 'Critique',
    'cv.vector': 'Vecteur', 'cv.copyVector': 'Copier le vecteur', 'cv.copyLink': 'Copier un lien vers ce score', 'cv.reset': 'Réinitialiser',
    'cv.paste': 'Coller un vecteur', 'cv.pastePh': 'CVSS:3.1/AV:N/AC:L/... ou CVSS:4.0/AV:N/...', 'cv.load': 'Charger',
    'cv.err.prefix': 'Le vecteur doit commencer par CVSS:3.1/ ou CVSS:4.0/.',
    'cv.err.v2': 'C’est un vecteur CVSS version 2, un ancien format retiré en 2022. Son score de base est {v}. Il ne se convertit pas automatiquement : les questions ne sont pas les mêmes. Notez de nouveau la faille ci-dessous, en 3.1 ou en 4.0.', 'cv.err.metric': 'Métrique inconnue : {v}.', 'cv.err.value': 'Valeur inconnue : {v}.', 'cv.err.missing': 'Métrique de base manquante : {v}.', 'cv.err.duplicate': 'Métrique donnée deux fois : {v}.',
    'cv.g.base': 'Métriques de base', 'cv.g.expl': 'Comment on peut l’exploiter', 'cv.g.impact': 'Ce que l’attaquant obtient', 'cv.g.impactSub': 'Sur les autres systèmes (subséquents)',
    'cv.g.temporal': 'Métriques temporelles (facultatif)', 'cv.g.threat': 'Métriques de menace (facultatif)', 'cv.g.env': 'Métriques environnementales (facultatif)', 'cv.g.envHelp': 'Ajustez le score à votre contexte : l’importance que vous donnez à la confidentialité, à l’intégrité et à la disponibilité, et ce qui change dans votre installation.',
    'cv.g.mod': 'Métriques de base modifiées', 'cv.modPrefix': 'Modifiée : {name}', 'cv.notSet': 'Non définie',
    'cv.m.AV': 'Vecteur d’attaque', 'cv.h.AV': 'D’où l’attaque peut-elle partir ?', 'cv.v.AV.N': 'Réseau', 'cv.v.AV.A': 'Réseau adjacent', 'cv.v.AV.L': 'Local', 'cv.v.AV.P': 'Physique',
    'cv.m.AC': 'Complexité de l’attaque', 'cv.h.AC': 'Faut-il réunir des conditions qui échappent à l’attaquant ?', 'cv.v.AC.L': 'Faible', 'cv.v.AC.H': 'Élevée',
    'cv.m.AT': 'Prérequis de l’attaque', 'cv.h.AT': 'La cible doit-elle être dans un état particulier (concurrence, configuration précise) ?', 'cv.v.AT.N': 'Aucun', 'cv.v.AT.P': 'Présent',
    'cv.m.PR': 'Privilèges requis', 'cv.h.PR': 'De quel compte l’attaquant a-t-il besoin avant d’attaquer ?', 'cv.v.PR.N': 'Aucun', 'cv.v.PR.L': 'Faibles (utilisateur)', 'cv.v.PR.H': 'Élevés (administrateur)',
    'cv.m.UI': 'Interaction utilisateur', 'cv.h.UI': 'Une victime doit-elle faire quelque chose (cliquer, ouvrir un fichier) ?', 'cv.v.UI.N': 'Aucune', 'cv.v.UI.R': 'Requise', 'cv.v.UI.P': 'Passive', 'cv.v.UI.A': 'Active',
    'cv.m.S': 'Périmètre', 'cv.h.S': 'L’attaque peut-elle dépasser le composant vulnérable (autre application, la machine) ?', 'cv.v.S.U': 'Inchangé', 'cv.v.S.C': 'Changé',
    'cv.m.C': 'Confidentialité', 'cv.h.C': 'Quelle quantité de données peut être lue ?', 'cv.m.I': 'Intégrité', 'cv.h.I': 'Quelle quantité de données peut être modifiée ?', 'cv.m.A': 'Disponibilité', 'cv.h.A': 'Le service peut-il être arrêté ou ralenti ?',
    'cv.v.C.H': 'Élevée', 'cv.v.C.L': 'Faible', 'cv.v.C.N': 'Aucune', 'cv.v.I.H': 'Élevée', 'cv.v.I.L': 'Faible', 'cv.v.I.N': 'Aucune', 'cv.v.A.H': 'Élevée', 'cv.v.A.L': 'Faible', 'cv.v.A.N': 'Aucune',
    'cv.m.VC': 'Confidentialité (système vulnérable)', 'cv.h.VC': 'Données lisibles sur le système attaqué.', 'cv.m.VI': 'Intégrité (système vulnérable)', 'cv.h.VI': 'Données modifiables sur le système attaqué.', 'cv.m.VA': 'Disponibilité (système vulnérable)', 'cv.h.VA': 'Le système attaqué peut-il être arrêté ou ralenti ?',
    'cv.m.SC': 'Confidentialité (subséquent)', 'cv.h.SC': 'Données lisibles sur d’autres systèmes atteints par l’attaque.', 'cv.m.SI': 'Intégrité (subséquent)', 'cv.h.SI': 'Données modifiables sur d’autres systèmes.', 'cv.m.SA': 'Disponibilité (subséquent)', 'cv.h.SA': 'Autres systèmes qui peuvent être arrêtés.',
    'cv.v.VC.H': 'Élevée', 'cv.v.VC.L': 'Faible', 'cv.v.VC.N': 'Aucune', 'cv.v.VI.H': 'Élevée', 'cv.v.VI.L': 'Faible', 'cv.v.VI.N': 'Aucune', 'cv.v.VA.H': 'Élevée', 'cv.v.VA.L': 'Faible', 'cv.v.VA.N': 'Aucune',
    'cv.v.SC.H': 'Élevée', 'cv.v.SC.L': 'Faible', 'cv.v.SC.N': 'Aucune', 'cv.v.SI.H': 'Élevée', 'cv.v.SI.L': 'Faible', 'cv.v.SI.N': 'Aucune', 'cv.v.SI.S': 'Sécurité des personnes', 'cv.v.SA.H': 'Élevée', 'cv.v.SA.L': 'Faible', 'cv.v.SA.N': 'Aucune', 'cv.v.SA.S': 'Sécurité des personnes',
    'cv.m.E': 'Maturité du code d’exploitation', 'cv.h.E': 'Existe-t-il un exploit qui marche ?', 'cv.v.E.X': 'Non définie', 'cv.v.E.H': 'Élevée (fiable, automatisé)', 'cv.v.E.F': 'Fonctionnel', 'cv.v.E.P': 'Preuve de concept', 'cv.v.E.U': 'Non prouvé',
    'cv.v.E4.X': 'Non définie', 'cv.v.E4.A': 'Attaquée (exploitée en vrai)', 'cv.v.E4.P': 'Preuve de concept', 'cv.v.E4.U': 'Rien de signalé',
    'cv.m.RL': 'Niveau de correction', 'cv.h.RL': 'Existe-t-il un correctif ?', 'cv.v.RL.X': 'Non défini', 'cv.v.RL.U': 'Aucun', 'cv.v.RL.W': 'Contournement', 'cv.v.RL.T': 'Correctif temporaire', 'cv.v.RL.O': 'Correctif officiel',
    'cv.m.RC': 'Confiance dans le rapport', 'cv.h.RC': 'Est-on sûr que la vulnérabilité est réelle ?', 'cv.v.RC.X': 'Non définie', 'cv.v.RC.C': 'Confirmée', 'cv.v.RC.R': 'Raisonnable', 'cv.v.RC.U': 'Inconnue',
    'cv.m.CR': 'Exigence de confidentialité', 'cv.h.CR': 'Quelle importance a la confidentialité pour cet actif ?', 'cv.m.IR': 'Exigence d’intégrité', 'cv.h.IR': 'Quelle importance a l’intégrité pour cet actif ?', 'cv.m.AR': 'Exigence de disponibilité', 'cv.h.AR': 'Quelle importance a la disponibilité pour cet actif ?',
    'cv.v.CR.X': 'Non définie', 'cv.v.CR.H': 'Élevée', 'cv.v.CR.M': 'Moyenne', 'cv.v.CR.L': 'Faible', 'cv.v.IR.X': 'Non définie', 'cv.v.IR.H': 'Élevée', 'cv.v.IR.M': 'Moyenne', 'cv.v.IR.L': 'Faible', 'cv.v.AR.X': 'Non définie', 'cv.v.AR.H': 'Élevée', 'cv.v.AR.M': 'Moyenne', 'cv.v.AR.L': 'Faible',
    'cv.spec31': 'Spécification CVSS 3.1 (FIRST)', 'cv.spec40': 'Spécification CVSS 4.0 (FIRST)',
    'cv.how': 'À quoi ça sert', 'cv.how1': 'CVSS décrit la gravité d’une vulnérabilité en elle-même. Il sert à classer ce qu’il faut corriger d’abord, pas à dire la probabilité d’une attaque dans votre situation.',
    'cv.how2': 'Le score de base est celui que publient les éditeurs et les bases (NVD, CVE). Les métriques temporelles ou de menace disent si un exploit existe aujourd’hui ; les métriques environnementales adaptent le score à vos propres systèmes.',
    'cv.how3': 'Deux vulnérabilités au même score peuvent mériter des urgences très différentes : un service exposé sur Internet pèse plus qu’un outil isolé. C’est le rôle des métriques environnementales.',
    'cv.how4': 'Les formules sont celles de FIRST (v3.1 section 7, v4.0 section 8). Tout est calculé sur votre appareil.'
  }
};

const SEV_LEVEL = { none: 0, low: 1, medium: 2, high: 3, critical: 4 };
const label = (k, v) => {
  const base = k.replace(/^M(?=[A-Z])/, '');
  if (v === 'X') return t('cv.notSet');
  return t('cv.v.' + base + '.' + v);
};
const name = k => (k !== 'MS' && /^M[A-Z]/.test(k) ? t('cv.modPrefix', { name: t('cv.m.' + k.slice(1)) }) : k === 'MS' ? t('cv.modPrefix', { name: t('cv.m.S') }) : t('cv.m.' + k));
const help = k => (k === 'MS' ? t('cv.h.S') : /^M[A-Z]/.test(k) ? t('cv.h.' + k.slice(1)) : t('cv.h.' + k));

export async function mount(root, params) {
  const state = { version: '3.1', m31: defaultMetrics31(), m40: defaultMetrics40(), error: null };
  const scoreBox = h('section', { class: 'tb-panel tb-stack cv-scorebox', 'aria-live': 'polite' });
  const vectorPre = h('pre', { class: 'tb-output cv-vector' });
  const groupsBox = h('div', { class: 'tb-stack' });
  const pasteInput = h('input', { class: 'tb-input mono', type: 'text', id: 'cvPaste', spellcheck: 'false', autocomplete: 'off', i18nPh: 'cv.pastePh' });
  const errBox = h('div');
  const tabs = h('div', { class: 'tb-tabs', role: 'tablist' });

  const metrics = () => (state.version === '3.1' ? state.m31 : state.m40);
  const vector = () => toVector(state.version, metrics());

  function load(text) {
    const p = parseVector(text);
    if (p.error) { clear(errBox, h('p', { class: 'tb-note warn', role: 'alert', text: t('cv.err.' + p.error, { v: p.value || '' }) })); return false; }
    clear(errBox);
    state.version = p.version;
    if (p.version === '3.1') state.m31 = p.metrics; else state.m40 = p.metrics;
    paint();
    return true;
  }
  function set(k, v) { metrics()[k] = v; paintScore(); paintGroups(); }

  function sevEl(sev) { return h('strong', { class: 'cv-sev', text: t('cv.sev.' + sev) }); }
  function paintScore() {
    const m = metrics();
    if (state.version === '3.1') {
      const r = score31(m);
      const hasT = ['E', 'RL', 'RC'].some(k => m[k] !== 'X'), hasE = V31_ENV.some(k => m[k] !== 'X');
      clear(scoreBox,
        h('div', { class: 'tb-verdict cv-main', 'data-level': String(SEV_LEVEL[r.severity.base]) }, h('span', { class: 'tb-label', i18n: 'cv.base' }), h('strong', { text: fmt(r.base, { minimumFractionDigits: 1 }) + ' / 10' })),
        h('p', { class: 'cv-sevline cv-' + r.severity.base }, sevEl(r.severity.base), h('span', { class: 'tb-dim tb-small', text: ' · ' + t('cv.sub', { i: fmt(r.impact, { minimumFractionDigits: 1 }), e: fmt(r.exploitability, { minimumFractionDigits: 1 }) }) })),
        hasT || hasE ? h('div', { class: 'tb-row cv-extra' },
          hasT ? h('span', { class: 'tb-chip cv-chip cv-' + r.severity.temporal }, h('b', { text: fmt(r.temporal, { minimumFractionDigits: 1 }) }), h('span', { text: t('cv.temporal') + ' · ' + t('cv.sev.' + r.severity.temporal) })) : null,
          hasE ? h('span', { class: 'tb-chip cv-chip cv-' + r.severity.environmental }, h('b', { text: fmt(r.environmental, { minimumFractionDigits: 1 }) }), h('span', { text: t('cv.environmental') + ' · ' + t('cv.sev.' + r.severity.environmental) })) : null) : null);
    } else {
      const r = score40(m);
      const extra = [...V40_THREAT, ...V40_ENV].some(k => m[k] !== 'X');
      clear(scoreBox,
        h('div', { class: 'tb-verdict cv-main', 'data-level': String(SEV_LEVEL[r.severity]) }, h('span', { class: 'tb-label', i18n: 'cv.overall' }), h('strong', { text: fmt(r.score, { minimumFractionDigits: 1 }) + ' / 10' })),
        h('p', { class: 'cv-sevline cv-' + r.severity }, sevEl(r.severity), extra ? h('span', { class: 'tb-dim tb-small', text: ' · ' + t('cv.withExtra') }) : null));
    }
    vectorPre.textContent = vector();
  }
  function group(k, values, valueKeyPrefix) {
    const m = metrics();
    const opts = h('div', { class: 'cv-opts', role: 'group', 'aria-label': name(k) });
    for (const v of values) {
      const lab = valueKeyPrefix ? (v === 'X' ? t('cv.notSet') : t(valueKeyPrefix + v)) : label(k, v);
      opts.append(h('button', { type: 'button', class: 'cv-opt' + (m[k] === v ? ' on' : ''), 'aria-pressed': String(m[k] === v), onclick: () => set(k, v) }, h('b', { text: v }), h('span', { text: lab })));
    }
    return h('div', { class: 'cv-group' }, h('div', { class: 'cv-head' }, h('strong', { text: name(k) }), h('code', { class: 'tb-dim', text: k })), h('p', { class: 'tb-hint cv-help', text: help(k) }), opts);
  }
  function section(titleKey, kids, open) {
    return h('details', { class: 'tb-more cv-section', open: open ? true : undefined }, h('summary', { i18n: titleKey }), h('div', { class: 'tb-stack' }, kids));
  }
  function paintGroups() {
    clear(groupsBox);
    if (state.version === '3.1') {
      const V = V31_VALUES;
      groupsBox.append(
        h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'cv.g.expl' }), ['AV', 'AC', 'PR', 'UI', 'S'].map(k => group(k, V[k]))),
        h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'cv.g.impact' }), ['C', 'I', 'A'].map(k => group(k, V[k]))),
        section('cv.g.temporal', [group('E', V.E, 'cv.v.E.'), group('RL', V.RL), group('RC', V.RC)]),
        section('cv.g.env', [h('p', { class: 'tb-dim', i18n: 'cv.g.envHelp' }), group('CR', V.CR), group('IR', V.IR), group('AR', V.AR), h('h4', { i18n: 'cv.g.mod' }), ...['MAV', 'MAC', 'MPR', 'MUI', 'MS', 'MC', 'MI', 'MA'].map(k => group(k, V[k]))]));
    } else {
      const V = V40_VALUES;
      groupsBox.append(
        h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'cv.g.expl' }), ['AV', 'AC', 'AT', 'PR', 'UI'].map(k => group(k, V[k]))),
        h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'cv.g.impact' }), ['VC', 'VI', 'VA'].map(k => group(k, V[k])), h('h4', { i18n: 'cv.g.impactSub' }), ['SC', 'SI', 'SA'].map(k => group(k, V[k]))),
        section('cv.g.threat', [group('E', V.E, 'cv.v.E4.')]),
        section('cv.g.env', [h('p', { class: 'tb-dim', i18n: 'cv.g.envHelp' }), group('CR', V.CR), group('IR', V.IR), group('AR', V.AR), h('h4', { i18n: 'cv.g.mod' }), ...V40_ENV.filter(k => /^M/.test(k)).map(k => group(k, V[k]))]));
    }
  }
  function paintTabs() {
    clear(tabs, ['3.1', '4.0'].map(v => h('button', { type: 'button', class: 'tb-tab', role: 'tab', 'aria-selected': String(state.version === v), i18n: v === '3.1' ? 'cv.v31' : 'cv.v40', onclick: () => { if (state.version === v) return; state.version = v; clear(errBox); paint(); } })));
  }
  function paint() { paintTabs(); paintScore(); paintGroups(); }

  const shareLink = () => location.href.replace(/#.*$/, '') + '#cvss/' + vector();
  root.append(
    h('p', { class: 'tb-dim', i18n: 'cv.why' }),
    tabs,
    scoreBox,
    h('section', { class: 'tb-panel tb-stack' },
      h('label', { class: 'tb-label', i18n: 'cv.vector' }), vectorPre,
      h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn', type: 'button', onclick: () => copyText(vector()) }, icon('copy', 16), h('span', { i18n: 'cv.copyVector' })),
        h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => copyText(shareLink()) }, icon('link', 16), h('span', { i18n: 'cv.copyLink' })),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { if (state.version === '3.1') state.m31 = defaultMetrics31(); else state.m40 = defaultMetrics40(); clear(errBox); paint(); } }, icon('refresh', 15), h('span', { i18n: 'cv.reset' }))),
      h('label', { class: 'tb-label', for: 'cvPaste', i18n: 'cv.paste' }),
      h('div', { class: 'tb-row' }, pasteInput, h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => load(pasteInput.value) }, icon('arrow', 16), h('span', { i18n: 'cv.load' }))),
      errBox),
    groupsBox,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'cv.how' }), h('div', null, h('ul', null, ['cv.how1', 'cv.how2', 'cv.how3', 'cv.how4'].map(k => h('li', { i18n: k }))),
      h('p', { class: 'tb-row' },
        h('a', { class: 'tb-btn ghost small', href: 'https://www.first.org/cvss/v3.1/specification-document', target: '_blank', rel: 'noopener noreferrer', i18n: 'cv.spec31' }),
        h('a', { class: 'tb-btn ghost small', href: 'https://www.first.org/cvss/v4.0/specification-document', target: '_blank', rel: 'noopener noreferrer', i18n: 'cv.spec40' })))));
  pasteInput.addEventListener('keydown', e => { if (e.key === 'Enter') load(pasteInput.value); });
  paint();
  if (params && /^CVSS:/i.test(decodeURIComponent(params))) { pasteInput.value = decodeURIComponent(params); load(pasteInput.value); }
  return { refresh: paint, destroy() {} };
}
