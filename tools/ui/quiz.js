/* Outil : « Où en suis-je côté sécurité ? » : vingt et une questions, une explication par réponse, un bilan avec trois priorités.
   Tout reste dans le navigateur (localStorage « tb.quiz » pour reprendre plus tard). */
import { QUESTIONS, THEMES, score, questionKey, optionKey, whyKey, optionLevel } from '../lib/quiz-data.js';
import { strings as quizStrings } from '../lib/quiz-strings.js';
import { t, fmt, getLang } from '../lib/i18n.js';
import { h, icon, clear, copyText } from '../lib/dom.js';

export const strings = quizStrings;

const STORE = 'tb.quiz';
const load = () => { try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); return s && typeof s === 'object' ? { answers: s.answers || {}, idx: Math.min(+s.idx || 0, QUESTIONS.length) } : null; } catch (e) { return null; } };
const save = st => { try { localStorage.setItem(STORE, JSON.stringify({ answers: st.answers, idx: st.idx })); } catch (e) { /* stockage refusé : on continue sans mémoire */ } };
const wipe = () => { try { localStorage.removeItem(STORE); } catch (e) { /* idem */ } };
/* Mémoire des bilans terminés (dans ce navigateur seulement) : le dernier, et celui d'avant pour mesurer le chemin parcouru. */
const HISTORY = 'tb.quiz.history';
const loadHistory = () => { try { const a = JSON.parse(localStorage.getItem(HISTORY) || '[]'); return Array.isArray(a) ? a.filter(x => x && typeof x.total === 'number' && typeof x.at === 'number') : []; } catch (e) { return []; } };
/** Enregistre un bilan terminé (une seule fois pour les mêmes réponses) et rend le bilan précédent, s'il y en a un. */
function remember(r, answers) {
  const key = QUESTIONS.map(q => answers[q.id] || '-').join('');
  const list = loadHistory();
  const last = list[list.length - 1];
  if (!last || last.key !== key) { list.push({ at: Date.now(), total: r.total, key, themes: Object.fromEntries(r.themes.map(x => [x.theme, x.score])) }); try { localStorage.setItem(HISTORY, JSON.stringify(list.slice(-5))); } catch (e) { /* stockage refusé */ } }
  const all = last && last.key === key ? list : list.slice(0, -1);
  const mine = last && last.key === key ? last : list[list.length - 1];
  const before = all.filter(x => x !== mine).pop() || null;
  return { now: mine, before };
}
const dateText = ms => new Intl.DateTimeFormat(getLang() === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms));

/* Barre de progression ou de score : la largeur passe par el.style (la page interdit les styles en ligne). */
function bar(pct, level) {
  const el = h('div', { class: 'qz-bar' + (level ? ' ' + level : ''), role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(pct)) }, h('span'));
  el.firstChild.style.width = Math.max(0, Math.min(100, pct)) + '%';
  return el;
}
const themeLevel = s => (s === null ? '' : s < 40 ? 'bad' : s < 80 ? 'warn' : 'ok');

export function mount(root) {
  const saved = load();
  const state = { answers: saved ? saved.answers : {}, idx: saved ? saved.idx : 0, resumed: !!(saved && Object.keys(saved.answers).length) };
  const box = h('div', { class: 'tb-stack qz' });
  let title = null;

  const focusTitle = () => { if (title) { title.setAttribute('tabindex', '-1'); title.focus({ preventScroll: true }); } };

  function question() {
    const qu = QUESTIONS[state.idx];
    const chosen = state.answers[qu.id];
    const n = state.idx + 1, total = QUESTIONS.length;
    const head = h('div', { class: 'qz-head' },
      h('div', { class: 'tb-row qz-meta' },
        h('span', { class: 'tb-dim tb-small', text: t('qz.progress', { n: fmt(n), total: fmt(total) }) }),
        h('span', { class: 'qz-chip', text: t('qz.th.' + qu.theme) })),
      bar(100 * state.idx / total));
    title = h('h2', { class: 'qz-question', text: t(questionKey(qu)) });
    const why = h('div', { class: 'qz-why', hidden: true, 'aria-live': 'polite' });
    const next = h('button', { class: 'tb-btn', type: 'button', disabled: chosen === undefined }, h('span', { text: t(n === total ? 'qz.finish' : 'qz.next') }), icon('arrow', 16));
    const opts = h('div', { class: 'qz-options', role: 'group' });
    const showWhy = (opt) => {
      clear(why, h('strong', { class: 'qz-whylabel', text: t(optionKey(qu, opt)) }), h('p', { text: t(whyKey(qu, opt)) }));
      why.className = 'qz-why ' + optionLevel(qu, opt);
      why.hidden = false;
    };
    for (const opt of qu.options) {
      const b = h('button', { class: 'qz-opt' + (chosen === opt.id ? ' on' : ''), type: 'button', 'aria-pressed': chosen === opt.id ? 'true' : 'false' },
        h('span', { class: 'qz-letter', text: opt.id.toUpperCase() }), h('span', { text: t(optionKey(qu, opt)) }));
      b.addEventListener('click', () => {
        state.answers[qu.id] = opt.id; save(state);
        opts.querySelectorAll('.qz-opt').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        showWhy(opt); next.disabled = false;
      });
      opts.append(b);
    }
    if (chosen !== undefined) { const opt = qu.options.find(o => o.id === chosen); if (opt) showWhy(opt); }
    const prev = h('button', { class: 'tb-btn ghost', type: 'button', disabled: state.idx === 0, onclick: () => { state.idx--; save(state); render(); focusTitle(); } }, icon('arrowLeft', 16), h('span', { text: t('qz.prev') }));
    next.addEventListener('click', () => { if (state.answers[qu.id] === undefined) return; state.idx++; save(state); render(); focusTitle(); });
    const clearBtn = Object.keys(state.answers).length ? h('button', { class: 'tb-btn ghost small', type: 'button', onclick: reset }, icon('trash', 14), h('span', { text: t('qz.clear') })) : null;
    clear(box,
      state.idx === 0 && !state.resumed ? h('p', { class: 'tb-dim', text: t('qz.intro') }) : null,
      state.resumed && state.idx > 0 ? h('p', { class: 'tb-hint', text: t('qz.resume') }) : null,
      h('section', { class: 'tb-panel tb-stack qz-card' }, head, title, opts, why, h('div', { class: 'tb-row qz-nav' }, prev, next, clearBtn)),
      h('p', { class: 'tb-hint', text: t('qz.privacy') }));
    state.resumed = false;
  }

  function results() {
    const r = score(state.answers);
    const meterLevel = r.level + 1;           // jauge à 5 barres : 1 à 4 barres selon le palier
    title = h('h2', { class: 'qz-question', text: t('qz.results') });
    const verdict = h('div', { class: 'tb-verdict', 'data-level': String(meterLevel) }, h('strong', { text: t('qz.level.' + r.level) }), h('span', { class: 'tb-big qz-score', text: t('qz.score', { n: fmt(r.total) }) }));
    const meter = h('div', { class: 'tb-meter', 'data-level': String(meterLevel), 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map(() => h('span')));
    const themes = h('dl', { class: 'qz-themes' }, r.themes.map(th => [
      h('dt', null, h('span', { text: t('qz.th.' + th.theme) }), h('b', { class: themeLevel(th.score), text: th.score === null ? '' : fmt(th.score) + ' %' })),
      h('dd', null, bar(th.score || 0, themeLevel(th.score)))
    ]));
    const prios = r.priorities.length
      ? h('ol', { class: 'qz-prios' }, r.priorities.map(p => h('li', null,
        h('strong', { text: t('qz.th.' + p.theme) }), h('p', { text: t(p.advice) }),
        p.tool ? h('a', { class: 'tb-btn ghost small', href: 'tools.html#' + p.tool }, icon('arrow', 14), h('span', { text: t('qz.tool') + ' : ' + t('qz.tool.' + p.tool) })) : null,
        p.link ? h('a', { class: 'tb-btn ghost small', href: p.link, target: '_blank', rel: 'noopener noreferrer' }, icon('link', 14), h('span', { text: t('qz.link.' + p.theme) })) : null)))
      : h('p', { class: 'tb-note ok', text: t('qz.perfect') });
    const hist = remember(r, state.answers);
    const prev = hist.before;
    const delta = prev ? r.total - prev.total : 0;
    const progress = prev ? h('p', { class: 'tb-note ' + (delta > 0 ? 'ok' : delta < 0 ? 'warn' : 'info'), text: t(delta > 0 ? 'qz.prev.up' : delta < 0 ? 'qz.prev.down' : 'qz.prev.same', { date: dateText(prev.at), before: fmt(prev.total), n: fmt(Math.abs(delta)) }) }) : null;
    const copyBtn = h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => copyText(summary(r, hist)) }, icon('copy', 16), h('span', { text: t('qz.copy') }));
    const again = h('button', { class: 'tb-btn', type: 'button', onclick: reset }, icon('refresh', 16), h('span', { text: t('qz.restart') }));
    clear(box,
      h('section', { class: 'tb-panel tb-stack qz-card' }, title, verdict, meter, h('p', { class: 'tb-dim', text: t('qz.levelHelp.' + r.level) }),
        h('p', { class: 'tb-hint', text: t('qz.doneOn', { date: dateText(hist.now ? hist.now.at : Date.now()) }) }), progress),
      h('section', { class: 'tb-panel tb-stack' }, h('h3', { text: t('qz.byTheme') }), themes),
      h('section', { class: 'tb-panel tb-stack' }, h('h3', { text: t('qz.priorities') }), prios),
      h('div', { class: 'tb-row' }, again, copyBtn),
      h('p', { class: 'tb-hint', text: t('qz.privacy') }));
  }

  /* Bilan en texte brut, pour le presse-papiers. */
  function summary(r, hist) {
    const lines = [t('qz.copyTitle') + ' (' + dateText(hist && hist.now ? hist.now.at : Date.now()) + ')', t('qz.copyScore') + ' : ' + r.total + ' / 100 (' + t('qz.level.' + r.level) + ')'];
    if (hist && hist.before) lines.push(t('qz.copyBefore', { date: dateText(hist.before.at), before: hist.before.total }));
    lines.push('');
    for (const th of r.themes) lines.push(t('qz.th.' + th.theme) + ' : ' + (th.score === null ? '-' : th.score + ' %'));
    if (r.priorities.length) { lines.push('', t('qz.copyPriorities') + ' :'); r.priorities.forEach((p, i) => lines.push((i + 1) + '. ' + t('qz.th.' + p.theme) + ' : ' + t(p.advice))); }
    const weak = QUESTIONS.map(q => ({ q, opt: q.options.find(o => o.id === state.answers[q.id]) })).filter(x => x.opt && optionLevel(x.q, x.opt) !== 'ok');
    if (weak.length) {
      lines.push('', t('qz.copyDetails') + ' :');
      for (const { q, opt } of weak) lines.push('', '- ' + t(questionKey(q)), '  ' + t('qz.copyAnswer') + ' : ' + t(optionKey(q, opt)), '  ' + t(whyKey(q, opt)));
    }
    return lines.join('\n');
  }

  function reset() { state.answers = {}; state.idx = 0; state.resumed = false; wipe(); render(); focusTitle(); }
  function render() { if (state.idx >= QUESTIONS.length && score(state.answers).complete) results(); else { if (state.idx >= QUESTIONS.length) state.idx = QUESTIONS.findIndex(q => state.answers[q.id] === undefined); question(); } }

  root.append(box);
  render();
  return { refresh: render, destroy() { clear(box); } };
}

export { THEMES };
