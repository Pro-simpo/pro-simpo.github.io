/* Textes en deux langues : même réglage que le portfolio (localStorage "lang"). */

const dict = { en: {}, fr: {} };
const listeners = new Set();
let lang = document.documentElement.lang === 'fr' ? 'fr' : 'en';

export function addStrings(strings) {
  for (const l of ['en', 'fr']) Object.assign(dict[l], strings[l] || {});
}
export const getLang = () => lang;
export function onLang(cb) { listeners.add(cb); return () => listeners.delete(cb); }

/** Texte traduit. Les {nom} sont remplacés par vars.nom. */
export function t(key, vars) {
  let s = dict[lang][key];
  if (s === undefined) s = dict.en[key];
  if (s === undefined) return key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  return s;
}
/** Choisit la forme au singulier ou au pluriel : clés "x.one" et "x.other". */
export function tn(key, n, vars) {
  const one = lang === 'fr' ? n < 2 : n === 1;
  return t(key + (one ? '.one' : '.other'), { n: fmt(n), ...vars });
}
export function fmt(n, options) {
  return new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US', options).format(n);
}

/** Met à jour tous les éléments marqués data-i18n sous root. */
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
}

export function setLang(next) {
  lang = next === 'fr' ? 'fr' : 'en';
  document.documentElement.lang = lang;
  try { localStorage.setItem('lang', lang); } catch (e) { /* stockage indisponible */ }
  applyI18n(document);
  listeners.forEach(cb => cb(lang));
}
