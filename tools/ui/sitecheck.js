/* Outil : « Mon site est-il bien protégé ? » : bilan des protections de base d'un site, lu par le serveur de la boîte à outils. */
import { analyzeSite, reportText, GROUPS } from '../lib/site-check.js';
import { strings, normalizeSite, isPrivateSite } from '../lib/site-strings.js';
import { fn, hasServer, ApiError } from '../lib/api.js';
import { t, fmt } from '../lib/i18n.js';
import { h, icon, clear, copyText } from '../lib/dom.js';

export { strings, normalizeSite };

const DOT = { bad: 'bad', warn: 'warn', info: 'info', ok: 'ok' };

export async function mount(root, params) {
  const state = { busy: false, host: '', result: null, error: null };
  const input = h('input', { class: 'tb-input', type: 'text', id: 'stInput', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', inputmode: 'url', i18nPh: 'st.ph' });
  const goBtn = h('button', { class: 'tb-btn', type: 'button', onclick: run });
  const out = h('div', { class: 'tb-stack', 'aria-live': 'polite' });

  async function run() {
    const host = normalizeSite(input.value);
    if (!host) { state.error = 'invalid'; state.result = null; paint(); return; }
    if (isPrivateSite(host)) { state.error = 'privateAddress'; state.result = null; paint(); return; }
    if (state.busy) return;
    state.busy = true; state.error = null; state.result = null; state.host = host; paint();
    try {
      const r = await fn('outils/site', { url: 'https://' + host }, 45000);
      state.result = { raw: r, analysis: analyzeSite(r) };
    } catch (e) { state.error = e instanceof ApiError ? e.code : 'server'; }
    state.busy = false; paint();
  }

  function checkRow(c) {
    const fixable = c.level !== 'ok';
    return h('li', { class: 'st-check st-' + DOT[c.level] },
      h('span', { class: 'st-dot ' + DOT[c.level], 'aria-hidden': 'true' }),
      h('div', { class: 'st-checkbody' },
        h('strong', { text: t('st.c.' + c.id) + (c.group === 'cookies' && c.value && c.id !== 'none' ? ' : ' + c.value : '') }),
        fixable ? h('p', { class: 'st-fix', text: t(c.fix) }) : null,
        c.value && c.group !== 'cookies' ? h('details', { class: 'st-raw' }, h('summary', { i18n: 'st.raw' }), h('code', { class: 'mono', text: c.value })) : null));
  }
  function groupCard(g, data, a) {
    const list = data.checks.filter(c => !(c.id === 'none'));
    const level = data.skipped ? 'info' : data.level;
    /* où ajouter un en-tête dépend de l'hébergeur : on le dit une fois, en tête du groupe concerné */
    const toFix = g === 'headers' && list.some(c => c.level === 'warn' || c.level === 'info');
    return h('section', { class: 'tb-panel st-group st-g-' + level },
      h('h3', { class: 'st-title' }, h('span', { class: 'st-dot ' + DOT[level], 'aria-hidden': 'true' }), t('st.g.' + g)),
      h('p', { class: 'tb-dim st-why', text: t('st.why.' + g) }),
      toFix && a.platform ? h('p', { class: 'tb-note info', text: t('st.platform.' + a.platform) }) : null,
      toFix && a.cms && a.platform !== 'github' ? h('p', { class: 'tb-hint', text: t('st.cms.' + a.cms) }) : null,
      data.skipped ? h('p', { class: 'tb-hint', i18n: 'st.skipped' })
        : list.length ? h('ul', { class: 'st-checks' }, list.map(checkRow)) : h('p', { class: 'tb-hint', i18n: g === 'cookies' ? 'st.none' : 'st.okAll' }));
  }
  function paint() {
    clear(out);
    goBtn.disabled = state.busy || !hasServer();
    clear(goBtn, icon(state.busy ? 'refresh' : 'search', 16), h('span', { i18n: state.busy ? 'st.working' : 'st.go' }));
    if (!hasServer()) out.append(h('p', { class: 'tb-note info', i18n: 'st.noServer' }));
    if (state.error) out.append(h('p', { class: 'tb-note ' + (state.error === 'invalid' || state.error === 'privateAddress' ? 'warn' : 'bad'), role: 'alert', text: t(state.error === 'invalid' ? 'st.invalid' : state.error === 'privateAddress' ? 'st.privateAddress' : 'st.err.' + (['timeout', 'network', 'quota', 'private'].includes(state.error) ? state.error : 'server')) }));
    if (state.busy) out.append(h('p', { class: 'tb-dim', i18n: 'st.working' }));
    if (!state.result) return;
    const a = state.result.analysis;
    if (a.unreachable) { out.append(h('p', { class: 'tb-note bad', role: 'alert', i18n: 'st.unreachable.' + (a.unreachableWhy === 'timeout' ? 'timeout' : 'refused') })); return; }
    const meterLevel = a.partial ? 2 : a.level === 'bad' ? 1 : a.level === 'warn' ? 2 : 4;
    const label = k => t(k, { status: a.status });
    /* site qui refuse la visite ou répond par une erreur : pas de score, il serait calculé sur une page qui n'est pas la sienne */
    out.append(h('section', { class: 'tb-panel tb-stack st-summary' },
      a.partial
        ? h('div', { class: 'tb-verdict', 'data-level': '2' }, h('strong', { i18n: 'st.level.partial' }))
        : h('div', { class: 'tb-verdict', 'data-level': String(meterLevel) }, h('strong', { text: t('st.level.' + a.level) }), h('span', { class: 'tb-big st-score', text: t('st.score') + ' ' + fmt(a.score) + ' / 100' })),
      a.partial ? h('p', { class: 'tb-note warn', role: 'status', text: label('st.partial.' + a.partial) })
        : h('div', { class: 'tb-meter', 'data-level': String(meterLevel), 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map(() => h('span'))),
      h('p', { class: 'tb-dim tb-small', text: state.host + (!a.partial && state.result.raw.title ? ' · ' + state.result.raw.title : '') }),
      h('h3', { class: 'st-h', i18n: 'st.priorities' }),
      a.priorities.length ? h('ol', { class: 'st-prios' }, a.priorities.map(c => h('li', null, h('strong', { text: t('st.c.' + c.id) + (c.group === 'cookies' && c.value ? ' : ' + c.value : '') }), h('p', { text: t(c.fix) })))) : a.partial ? null : h('p', { class: 'tb-note ok', i18n: 'st.noPriority' }),
      h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => copyText(reportText(state.host, a, label)) }, icon('copy', 16), h('span', { i18n: 'st.copy' })))));
    out.append(h('div', { class: 'st-grid' }, GROUPS.map(g => groupCard(g, a.groups[g], a))));
    certLink.href = 'https://www.ssllabs.com/ssltest/analyze.html?d=' + encodeURIComponent(state.host) + '&hideResults=on';
  }
  /* le certificat (émetteur, date de fin) n'est pas lisible d'ici : on renvoie vers un service qui le fait */
  const certLink = h('a', { class: 'tb-btn ghost small', href: 'https://www.ssllabs.com/ssltest/', target: '_blank', rel: 'noopener noreferrer', i18n: 'st.certLink' });

  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  root.append(
    h('p', { class: 'tb-dim', i18n: 'st.why' }),
    h('section', { class: 'tb-panel tb-stack' },
      h('label', { class: 'tb-label', for: 'stInput', i18n: 'st.label' }), input,
      h('div', { class: 'tb-row' }, goBtn),
      h('p', { class: 'tb-hint', i18n: 'st.privacy' })),
    out,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'st.notSeen' }),
      h('div', null, h('ul', null, ['st.ns1', 'st.ns2', 'st.ns3', 'st.ns4'].map(k => h('li', { i18n: k }))), h('p', { class: 'tb-row' }, certLink, h('a', { class: 'tb-btn ghost small', href: './#pageContact', i18n: 'st.contact' })))));
  paint();
  if (params && normalizeSite(params)) { input.value = normalizeSite(params); run(); }
  return { refresh: paint, destroy() {} };
}
