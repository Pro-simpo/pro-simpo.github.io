/* Petites aides pour construire l'interface sans bibliothèque et sans HTML en ligne. */
import { t } from './i18n.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * h('p', { class: 'x', i18n: 'cle', onclick: fn }, enfants...)
 * - i18n / i18nHtml / i18nPh / i18nAria / i18nTitle : texte traduit, mis à jour au changement de langue
 * - toute autre clé devient un attribut ; les clés "on..." deviennent des écouteurs
 */
/* Champs de mot de passe des outils : le navigateur ne doit pas y glisser un identifiant enregistré pour ce site
   (il ignore autocomplete="off" sur un mot de passe, mais respecte "new-password"). Les autres attributs disent la même chose
   aux gestionnaires de mots de passe les plus courants. */
export const NO_FILL = { autocomplete: 'new-password', 'data-lpignore': 'true', 'data-1p-ignore': 'true', 'data-bwignore': 'true', 'data-form-type': 'other' };

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'i18n') { el.dataset.i18n = v; el.textContent = t(v); }
      else if (k === 'i18nHtml') { el.dataset.i18nHtml = v; el.innerHTML = t(v); }
      else if (k === 'i18nPh') { el.dataset.i18nPh = v; el.placeholder = t(v); }
      else if (k === 'i18nAria') { el.dataset.i18nAria = v; el.setAttribute('aria-label', t(v)); }
      else if (k === 'i18nTitle') { el.dataset.i18nTitle = v; el.title = t(v); }
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  append(el, kids);
  if (props && props.role === 'tablist') tabKeys(el);
  return el;
}
/* Tous les groupes d'onglets de la boîte à outils se pilotent au clavier comme le veut l'usage : flèches gauche et droite
   (et haut, bas), Début et Fin. L'onglet atteint est activé, puis reprend le focus après le nouveau rendu de la barre. */
function tabKeys(list) {
  list.addEventListener('keydown', e => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 'first', End: 'last' };
    const move = keys[e.key];
    if (!move || e.altKey || e.ctrlKey || e.metaKey) return;
    const tabs = Array.from(list.querySelectorAll('[role="tab"]')).filter(x => !x.disabled);
    const at = tabs.indexOf(document.activeElement);
    if (at < 0 || tabs.length < 2) return;
    e.preventDefault();
    const next = move === 'first' ? 0 : move === 'last' ? tabs.length - 1 : (at + move + tabs.length) % tabs.length;
    tabs[next].click();
    const again = Array.from(list.querySelectorAll('[role="tab"]')).filter(x => !x.disabled)[next];
    if (again) again.focus();
  });
}
function append(el, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
}
export function clear(el, ...kids) { el.replaceChildren(); append(el, kids); return el; }

/* Icônes au trait, dessinées à la main (pas de police d'icônes). */
const ICONS = {
  shield: 'M12 3l8 3v6c0 4.600-3.300 8.400-8 9-4.700-.600-8-4.400-8-9V6l8-3z|M9 12l2 2 4-4',
  key: 'M15 7a4 4 0 1 1-3.870 5H8v3H5v3H2v-3l7.130-7.130A4 4 0 0 1 15 7z|M16 8h.010',
  image: 'M4 5h16v14H4z|M4 16l5-5 4 4 3-3 4 4|M9 9h.010',
  qr: 'M4 4h6v6H4z|M14 4h6v6h-6z|M4 14h6v6H4z|M14 14h2v2h-2z|M18 14h2v2h-2z|M14 18h2v2h-2z|M18 18h2v2h-2z',
  copy: 'M9 9h10v11H9z|M5 15V4h10',
  refresh: 'M20 11a8 8 0 0 0-14.500-4.500L4 8|M4 4v4h4|M4 13a8 8 0 0 0 14.500 4.500L20 16|M20 20v-4h-4',
  eye: 'M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7-10-7-10-7z|M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  eyeOff: 'M3 3l18 18|M10.600 5.100A10.900 10.900 0 0 1 12 5c6.400 0 10 7 10 7a17.600 17.600 0 0 1-3.200 4.200|M6.500 6.600C3.700 8.400 2 12 2 12s3.600 7 10 7a10.700 10.700 0 0 0 4.200-.900|M9.900 9.900a3 3 0 0 0 4.200 4.200',
  download: 'M12 4v11|M7 11l5 5 5-5|M5 20h14',
  upload: 'M12 16V5|M7 9l5-5 5 5|M5 20h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4',
  check: 'M5 12l5 5 9-10',
  alert: 'M12 4l9 16H3l9-16z|M12 10v4|M12 17h.010',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z|M12 2v2|M12 20v2|M4.900 4.900l1.400 1.400|M17.700 17.700l1.400 1.400|M2 12h2|M20 12h2|M4.900 19.100l1.400-1.400|M17.700 6.300l1.400-1.400',
  moon: 'M20 14.500A8 8 0 0 1 9.500 4a7 7 0 1 0 10.500 10.500z',
  pin: 'M12 21s-6-5.300-6-10a6 6 0 1 1 12 0c0 4.700-6 10-6 10z|M12 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  trash: 'M4 7h16|M9 7V4h6v3|M6 7l1 13h10l1-13',
  doc: 'M6 3h8l5 5v13H6z|M14 3v5h5|M9 13h7|M9 17h7',
  arrowLeft: 'M19 12H5|M11 6l-6 6 6 6',
  wifi: 'M2 9a15 15 0 0 1 20 0|M5.500 12.500a10 10 0 0 1 13 0|M9 16a5 5 0 0 1 6 0|M12 19.500h.010',
  link: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1|M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z|M4 20a8 8 0 0 1 16 0',
  text: 'M5 6h14|M5 12h14|M5 18h9',
  arrow: 'M5 12h14|M13 6l6 6-6 6',
  grid: 'M4 4h7v7H4z|M13 4h7v7h-7z|M4 13h7v7H4z|M13 13h7v7h-7z',
  lock: 'M6 11h12v10H6z|M8 11V7a4 4 0 0 1 8 0v4|M12 15v3',
  quiz: 'M4 5h16v14H4z|M7 9l1.500 1.500L11 8|M13 9h4|M7 14l1.500 1.500L11 13|M13 14h4',
  send: 'M21 3L3 10l7 3 3 7 8-17z|M10 13l11-10',
  mail: 'M3 6h18v12H3z|M3 7l9 6 9-6',
  fingerprint: 'M12 11a2 2 0 0 0-2 2v3|M12 7a6 6 0 0 0-6 6v2|M12 7a6 6 0 0 1 6 6v4|M12 3a10 10 0 0 0-8 4|M12 3a10 10 0 0 1 8 4|M15 13v5|M9 13v4',
  plc: 'M5 7h14v10H5z|M9 7V4|M15 7V4|M9 20v-3|M15 20v-3|M9 11h6|M9 14h4',
  gauge: 'M12 4a8 8 0 0 0-8 8h3a5 5 0 0 1 10 0h3a8 8 0 0 0-8-8z|M12 12l4-3|M4 20h16',
  tools: 'M14.700 6.300a1 1 0 0 0 0 1.400l1.600 1.600a1 1 0 0 0 1.400 0l3.770-3.770a6 6 0 0 1-7.940 7.940l-6.910 6.910a2.120 2.120 0 0 1-3-3l6.910-6.910a6 6 0 0 1 7.940-7.940l-3.760 3.760z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z|M3 12h18|M12 3c2.500 2.700 3.800 5.700 3.800 9s-1.300 6.300-3.800 9c-2.500-2.700-3.800-5.700-3.800-9S9.500 5.700 12 3z'
};
/** @param {boolean} [draw] vrai pour une icône qui se trace à l'apparition (chaque trait a une longueur ramenée à 1) */
export function icon(name, size = 18, draw = false) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of (ICONS[name] || '').split('|')) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    if (draw) p.setAttribute('pathLength', '1');
    svg.append(p);
  }
  return svg;
}

let toastTimer = null;
export function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = h('textarea', { class: 'sr', readonly: true });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    try { document.execCommand('copy'); } finally { ta.remove(); }
  }
  toast(t('copied'));
}

export function debounce(fn, ms) {
  let timer = null;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
}

/** Propose un fichier au téléchargement, sans passer par un serveur. */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
