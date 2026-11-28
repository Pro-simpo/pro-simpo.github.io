/* Questionnaire « où en suis-je côté sécurité ? » : questions, barème et calcul du bilan.
   Aucun texte ici : chaque question, option et explication est une clé de traduction (voir quiz-strings.js).
   Clés : question « qz.q.<id> », option « qz.q.<id>.<lettre> », explication « qz.q.<id>.<lettre>.why ». */

export const THEMES = ['passwords', 'twofa', 'devices', 'updates', 'phishing', 'privacy', 'situations'];

/* Outil de la boîte qui aide vraiment pour chaque thème (null quand aucun ne convient : mieux vaut pas de lien qu'un lien à côté). */
export const THEME_TOOLS = { passwords: 'generator', twofa: null, devices: 'encrypt', updates: 'hash', phishing: 'link', privacy: 'photo', situations: 'exposure' };
/* Page extérieure utile quand la réponse n'est pas dans la boîte : pour la double authentification, l'annuaire qui dit,
   service par service, comment l'activer. */
export const THEME_LINKS = { twofa: 'https://2fa.directory/' };

/* Chaque option vaut de 0 à 3 points ; la meilleure réponse d'une question vaut toujours 3. */
const q = (id, theme, points) => ({ id, theme, options: points.map((p, i) => ({ id: 'abcd'[i], points: p })) });
export const QUESTIONS = [
  q('pw1', 'passwords', [0, 1, 2, 3]),
  q('pw2', 'passwords', [0, 1, 3]),
  q('pw3', 'passwords', [1, 0, 2, 3]),
  q('fa1', 'twofa', [0, 0, 2, 3]),
  q('fa2', 'twofa', [0, 2, 3]),
  q('fa3', 'twofa', [0, 1, 3]),
  q('dv1', 'devices', [0, 1, 3]),
  q('dv2', 'devices', [0, 1, 3]),
  q('dv3', 'devices', [0, 2, 3]),
  q('up1', 'updates', [0, 1, 3]),
  q('up2', 'updates', [0, 1, 2, 3]),
  q('up3', 'updates', [0, 1, 3]),
  q('ph1', 'phishing', [0, 1, 3]),
  q('ph2', 'phishing', [0, 1, 3]),
  q('ph3', 'phishing', [0, 2, 3]),
  q('pv1', 'privacy', [0, 2, 3]),
  q('pv2', 'privacy', [0, 2, 3]),
  q('pv3', 'privacy', [0, 1, 3]),
  q('si1', 'situations', [0, 2, 3]),
  q('si2', 'situations', [0, 2, 3]),
  q('si3', 'situations', [0, 1, 3])
];

export const questionKey = qu => 'qz.q.' + qu.id;
export const optionKey = (qu, opt) => 'qz.q.' + qu.id + '.' + opt.id;
export const whyKey = (qu, opt) => 'qz.q.' + qu.id + '.' + opt.id + '.why';
const maxOf = qu => Math.max(...qu.options.map(o => o.points));

/** Niveau d'une réponse, pour la couleur de l'explication : 'bad' (0), 'warn' (1 ou 2), 'ok' (le maximum). */
export function optionLevel(qu, opt) { return opt.points === 0 ? 'bad' : opt.points >= maxOf(qu) ? 'ok' : 'warn'; }

/** Palier du score global : 0 = exposé, 1 = fragile, 2 = correct, 3 = solide.
    Des réponses moyennes partout donnent environ 40 sur 100 : cela s'appelle « fragile », pas « exposé ». */
export function levelOf(score) { return score < 35 ? 0 : score < 55 ? 1 : score < 78 ? 2 : 3; }

/**
 * Bilan. answers : { [idQuestion]: idOption }.
 * Retourne { total (0..100, sur les questions répondues), answered, complete, level,
 *            themes: [{ theme, score (0..100 ou null), answered, total }],
 *            priorities: [{ theme, score, advice, tool }] (les 3 thèmes les plus faibles) }.
 */
export function score(answers = {}) {
  const per = {};
  for (const th of THEMES) per[th] = { theme: th, points: 0, max: 0, answered: 0, total: 0 };
  let points = 0, max = 0, answered = 0;
  for (const qu of QUESTIONS) {
    const t = per[qu.theme];
    t.total++;
    const opt = qu.options.find(o => o.id === answers[qu.id]);
    if (!opt) continue;
    answered++; t.answered++;
    points += opt.points; max += maxOf(qu);
    t.points += opt.points; t.max += maxOf(qu);
  }
  const themes = THEMES.map(th => { const t = per[th]; return { theme: th, score: t.max ? Math.round(100 * t.points / t.max) : null, answered: t.answered, total: t.total }; });
  const total = max ? Math.round(100 * points / max) : 0;
  const priorities = themes.filter(t => t.score !== null && t.score < 100)
    .sort((a, b) => a.score - b.score || THEMES.indexOf(a.theme) - THEMES.indexOf(b.theme))
    .slice(0, 3)
    .map(t => ({ theme: t.theme, score: t.score, advice: 'qz.adv.' + t.theme, tool: THEME_TOOLS[t.theme], link: THEME_LINKS[t.theme] || null }));
  return { total, answered, complete: answered === QUESTIONS.length, level: levelOf(total), themes, priorities };
}
