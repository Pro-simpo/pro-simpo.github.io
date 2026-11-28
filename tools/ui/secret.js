/* Outil : « Envoyer un secret » : un message chiffré dans le navigateur, lisible une seule fois, puis effacé du serveur.
   Le serveur ne reçoit que le texte chiffré ; la clé reste dans le lien, après le #, que le navigateur n'envoie jamais. */
import { generateKey, encryptSecret, decryptSecret, buildLink, parseLink, wrapWithPassword, needsPassword, unwrapWithPassword, packAttachment, unpackAttachment, MAX_ATTACHMENT } from '../lib/secret-box.js';
import { rpc, hasServer, ApiError } from '../lib/api.js';
import { t, fmt, tn } from '../lib/i18n.js';
import { h, icon, clear, copyText } from '../lib/dom.js';

export const strings = {
  en: {
    'sc.why': 'A password, a code, a confidential note: do not leave it in a chat or an e-mail. Write it here, send the link, and it disappears after one reading.',
    'sc.label': 'Secret message', 'sc.ph': 'The text to send (a password, an access code, a note...)', 'sc.chars': '{n} / {max} characters',
    'sc.expiry': 'Expires after', 'sc.exp.1': '1 hour', 'sc.exp.24': '24 hours', 'sc.exp.72': '3 days', 'sc.exp.168': '7 days',
    'sc.views': 'Readings allowed', 'sc.views.one': '{n} reading', 'sc.views.other': '{n} readings',
    'sc.create': 'Create the link', 'sc.creating': 'Encrypting and sending...', 'sc.again': 'Send another secret',
    'sc.ready': 'Your link is ready', 'sc.readyHelp': 'Send it to the person. The key is in the link itself: whoever has the link can read the message, so send it through a channel you trust.',
    'sc.link': 'Link to send', 'sc.copy': 'Copy the link', 'sc.copied': 'Link copied',
    'sc.expiresOn': 'The message disappears on {date}, or after {views}.',
    'sc.tip': 'Tip: send the link in one app and, if you want, a spoken hint in another. Never put the link and the password it protects in the same message.',
    'sc.noServer': 'This tool needs the server, which is not connected yet. Meanwhile, you can encrypt a message with a password with the "Encrypt a file" tool and send the password by another channel.',
    'sc.err.quota': 'Too many links created in a short time. Try again in a few minutes.', 'sc.err.tooBig': 'The message is too long.', 'sc.err.network': 'The server could not be reached. Check your connection.', 'sc.err.server': 'The link could not be created.',
    'sc.r.title': 'Someone sent you a confidential message', 'sc.r.help': 'It can be read a limited number of times, then it is erased. Make sure nobody is reading over your shoulder.',
    'sc.r.show': 'Show the message', 'sc.r.loading': 'Fetching and decrypting...',
    'sc.r.gone': 'This message is no longer available: it was already read, it expired, or the link is incomplete.',
    'sc.r.badKey': 'The link is incomplete or altered: the message cannot be decrypted. Ask the sender for the link again.',
    'sc.r.available': 'The message is still available.', 'sc.r.left.one': 'After this, it can be read {n} more time.', 'sc.r.left.other': 'After this, it can be read {n} more times.', 'sc.r.last': 'This is the last reading: it will be erased from the server right after.',
    'sc.r.message': 'Message', 'sc.r.copy': 'Copy the message', 'sc.r.erased': 'The message was decrypted on your device. Copy what you need now: it is not stored anywhere else.',
    'sc.r.own': 'Create my own secret link',
    'sc.file': 'Attach a small file (optional)', 'sc.fileHelp': 'Up to {n} KB: a key, a certificate, a scanned code. It is encrypted with the message. For anything larger, use the "Encrypt a file" tool and send the password here.',
    'sc.fileChosen': 'Attached: {name} ({size})', 'sc.fileRemove': 'Remove the file', 'sc.fileTooBig': 'This file is too large to travel in a secret link ({size}, limit {n} KB). Use the "Encrypt a file" tool.',
    'sc.err.busy': 'The service has reached its limit for the moment, all visitors together. This is not about you: try again in an hour.',
    'sc.r.file': 'Attached file', 'sc.r.download': 'Download {name} ({size})', 'sc.r.fileWarn': 'Open it only if you were expecting it from this person.',
    'sc.pw': 'Password (optional)', 'sc.pwPh': 'Leave empty for a link that opens by itself',
    'sc.pwHelp': 'With a password, the link alone is not enough: give the password by another way (by phone, in person). If the link is intercepted, the message stays unreadable.',
    'sc.pwShow': 'Show', 'sc.pwHide': 'Hide', 'sc.pwSet': 'This message also asks for the password you chose. Give it to the person by another way than the link.',
    'sc.opened': 'Has this link been opened?', 'sc.opened.checking': 'Asking the server...',
    'sc.opened.no': 'Not yet: the message is still on the server, unread.', 'sc.opened.partly.one': 'Yes, {n} time. It can still be read: {left}.', 'sc.opened.partly.other': 'Yes, {n} times. It can still be read: {left}.',
    'sc.opened.gone': 'The message is no longer on the server: it was read, or it expired.', 'sc.opened.err': 'The server could not be reached. Try again.',
    'sc.track': 'A link I sent earlier: has it been opened?', 'sc.trackPh': 'Paste the link you sent', 'sc.trackBtn': 'Check',
    'sc.track.bad': 'This is not a link created by this tool.', 'sc.track.left.one': 'Still on the server: it can be read {n} more time.', 'sc.track.left.other': 'Still on the server: it can be read {n} more times.',
    'sc.trackHelp': 'Checking does not open the message and does not use up a reading.',
    'sc.r.needPw': 'This message is also protected by a password, which the sender gave you separately. Do not close this page: the message has already left the server.',
    'sc.r.pw': 'Password', 'sc.r.open': 'Open the message', 'sc.r.opening': 'Checking the password...', 'sc.r.badPw': 'Wrong password. Try again: you can retry as many times as needed, as long as this page stays open.',
    'sc.how5': 'With the optional password, the message is encrypted twice: once with a key derived from the password (PBKDF2, 600,000 rounds), once with the key of the link. The password never leaves your device.',
    'sc.how': 'How it works', 'sc.how1': 'The message is encrypted in your browser (AES-256) with a random key created on your device.',
    'sc.how2': 'Only the encrypted text goes to the server. The key goes in the link after the "#", a part that browsers never send to servers.',
    'sc.how3': 'The server erases the message after the allowed readings or after the expiry date, whichever comes first.',
    'sc.how4': 'Nothing in the link identifies you: no account, no name. The server keeps a short-lived counter per connection to avoid abuse.'
  },
  fr: {
    'sc.why': 'Un mot de passe, un code, une note confidentielle : ne les laissez pas traîner dans une discussion ou un e-mail. Écrivez-les ici, envoyez le lien, et le message disparaît après une lecture.',
    'sc.label': 'Message secret', 'sc.ph': 'Le texte à envoyer (un mot de passe, un code d’accès, une note...)', 'sc.chars': '{n} / {max} caractères',
    'sc.expiry': 'Expire après', 'sc.exp.1': '1 heure', 'sc.exp.24': '24 heures', 'sc.exp.72': '3 jours', 'sc.exp.168': '7 jours',
    'sc.views': 'Lectures autorisées', 'sc.views.one': '{n} lecture', 'sc.views.other': '{n} lectures',
    'sc.create': 'Créer le lien', 'sc.creating': 'Chiffrement et envoi...', 'sc.again': 'Envoyer un autre secret',
    'sc.ready': 'Votre lien est prêt', 'sc.readyHelp': 'Envoyez-le à la personne. La clé est dans le lien lui-même : qui a le lien peut lire le message, envoyez-le donc par un canal de confiance.',
    'sc.link': 'Lien à envoyer', 'sc.copy': 'Copier le lien', 'sc.copied': 'Lien copié',
    'sc.expiresOn': 'Le message disparaît le {date}, ou après {views}.',
    'sc.tip': 'Conseil : envoyez le lien dans une application et, si vous voulez, un indice à l’oral dans une autre. Ne mettez jamais le lien et le mot de passe qu’il protège dans le même message.',
    'sc.noServer': 'Cet outil a besoin du serveur, pas encore branché. En attendant, vous pouvez chiffrer un message avec un mot de passe grâce à l’outil « Chiffrer un fichier » et envoyer le mot de passe par un autre canal.',
    'sc.err.quota': 'Trop de liens créés en peu de temps. Réessayez dans quelques minutes.', 'sc.err.tooBig': 'Le message est trop long.', 'sc.err.network': 'Le serveur n’a pas pu être joint. Vérifiez votre connexion.', 'sc.err.server': 'Le lien n’a pas pu être créé.',
    'sc.r.title': 'Quelqu’un vous a envoyé un message confidentiel', 'sc.r.help': 'Il peut être lu un nombre limité de fois, puis il est effacé. Assurez-vous que personne ne lit par-dessus votre épaule.',
    'sc.r.show': 'Afficher le message', 'sc.r.loading': 'Récupération et déchiffrement...',
    'sc.r.gone': 'Ce message n’est plus disponible : il a déjà été lu, il a expiré, ou le lien est incomplet.',
    'sc.r.badKey': 'Le lien est incomplet ou altéré : le message ne peut pas être déchiffré. Redemandez le lien à l’expéditeur.',
    'sc.r.available': 'Le message est encore disponible.', 'sc.r.left.one': 'Après celle-ci, il pourra encore être lu {n} fois.', 'sc.r.left.other': 'Après celle-ci, il pourra encore être lu {n} fois.', 'sc.r.last': 'C’est la dernière lecture : il sera effacé du serveur juste après.',
    'sc.r.message': 'Message', 'sc.r.copy': 'Copier le message', 'sc.r.erased': 'Le message a été déchiffré sur votre appareil. Copiez ce dont vous avez besoin maintenant : il n’est gardé nulle part ailleurs.',
    'sc.r.own': 'Créer mon propre lien secret',
    'sc.file': 'Joindre un petit fichier (facultatif)', 'sc.fileHelp': 'Jusqu’à {n} Ko : une clé, un certificat, un code scanné. Il est chiffré avec le message. Pour plus gros, utilisez l’outil « Chiffrer un fichier » et envoyez ici le mot de passe.',
    'sc.fileChosen': 'Joint : {name} ({size})', 'sc.fileRemove': 'Retirer le fichier', 'sc.fileTooBig': 'Ce fichier est trop lourd pour voyager dans un lien secret ({size}, limite {n} Ko). Utilisez l’outil « Chiffrer un fichier ».',
    'sc.err.busy': 'Le service a atteint sa limite pour le moment, tous visiteurs confondus. Vous n’y êtes pour rien : réessayez dans une heure.',
    'sc.r.file': 'Fichier joint', 'sc.r.download': 'Télécharger {name} ({size})', 'sc.r.fileWarn': 'Ne l’ouvrez que si vous l’attendiez de cette personne.',
    'sc.pw': 'Mot de passe (facultatif)', 'sc.pwPh': 'Laissez vide pour un lien qui s’ouvre tout seul',
    'sc.pwHelp': 'Avec un mot de passe, le lien seul ne suffit plus : donnez le mot de passe par un autre moyen (téléphone, de vive voix). Si le lien est intercepté, le message reste illisible.',
    'sc.pwShow': 'Afficher', 'sc.pwHide': 'Masquer', 'sc.pwSet': 'Ce message demande aussi le mot de passe que vous avez choisi. Donnez-le à la personne par un autre moyen que le lien.',
    'sc.opened': 'Ce lien a-t-il été ouvert ?', 'sc.opened.checking': 'Question posée au serveur...',
    'sc.opened.no': 'Pas encore : le message est toujours sur le serveur, non lu.', 'sc.opened.partly.one': 'Oui, {n} fois. Il peut encore être lu : {left}.', 'sc.opened.partly.other': 'Oui, {n} fois. Il peut encore être lu : {left}.',
    'sc.opened.gone': 'Le message n’est plus sur le serveur : il a été lu, ou il a expiré.', 'sc.opened.err': 'Le serveur n’a pas pu être joint. Réessayez.',
    'sc.track': 'Un lien envoyé plus tôt : a-t-il été ouvert ?', 'sc.trackPh': 'Collez le lien que vous avez envoyé', 'sc.trackBtn': 'Vérifier',
    'sc.track.bad': 'Ce n’est pas un lien créé par cet outil.', 'sc.track.left.one': 'Toujours sur le serveur : il peut encore être lu {n} fois.', 'sc.track.left.other': 'Toujours sur le serveur : il peut encore être lu {n} fois.',
    'sc.trackHelp': 'Vérifier n’ouvre pas le message et ne consomme aucune lecture.',
    'sc.r.needPw': 'Ce message est aussi protégé par un mot de passe, que l’expéditeur vous a donné à part. Ne fermez pas cette page : le message a déjà quitté le serveur.',
    'sc.r.pw': 'Mot de passe', 'sc.r.open': 'Ouvrir le message', 'sc.r.opening': 'Vérification du mot de passe...', 'sc.r.badPw': 'Mot de passe faux. Réessayez : vous pouvez recommencer autant de fois qu’il faut, tant que cette page reste ouverte.',
    'sc.how5': 'Avec le mot de passe facultatif, le message est chiffré deux fois : une fois avec une clé tirée du mot de passe (PBKDF2, 600 000 tours), une fois avec la clé du lien. Le mot de passe ne quitte jamais votre appareil.',
    'sc.how': 'Comment ça marche', 'sc.how1': 'Le message est chiffré dans votre navigateur (AES-256) avec une clé aléatoire créée sur votre appareil.',
    'sc.how2': 'Seul le texte chiffré part vers le serveur. La clé va dans le lien après le « # », une partie que les navigateurs n’envoient jamais aux serveurs.',
    'sc.how3': 'Le serveur efface le message après les lectures autorisées ou à la date d’expiration, selon ce qui arrive en premier.',
    'sc.how4': 'Rien dans le lien ne vous identifie : ni compte, ni nom. Le serveur garde un compteur éphémère par connexion pour éviter les abus.'
  }
};

const MAX_CHARS = 10000;

export async function mount(root, params) {
  /* La clé est retirée de l'adresse par tools/analytics.js dès le chargement (pour ne jamais partir dans la mesure
     d'audience ni rester dans l'historique) et gardée dans window.__tbSecretKey ; l'adresse ne porte plus que l'identifiant. */
  const stashed = typeof window !== 'undefined' && window.__tbSecretKey;
  const link = parseLink(params) || (/^[0-9a-f-]{36}$/.test(params || '') && stashed ? { id: params, key: stashed } : null);
  if (link) return mountRead(root, link);
  return mountCreate(root);
}

function mountCreate(root) {
  const state = { busy: false, result: null, error: null };
  const input = h('textarea', { class: 'tb-textarea sc-input', rows: '5', spellcheck: 'false', autocomplete: 'off', i18nPh: 'sc.ph', maxlength: String(MAX_CHARS), id: 'scInput' });
  const counter = h('p', { class: 'tb-hint sc-count' });
  const expiry = h('select', { class: 'tb-input', id: 'scExpiry' }, ['1', '24', '72', '168'].map(v => h('option', { value: v, i18n: 'sc.exp.' + v, selected: v === '24' })));
  const views = h('select', { class: 'tb-input', id: 'scViews' }, ['1', '2', '3', '5'].map(v => h('option', { value: v, text: tn('sc.views', +v), selected: v === '1' })));
  const pw = h('input', { class: 'tb-input mono', id: 'scPw', type: 'password', autocomplete: 'new-password', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: '256', i18nPh: 'sc.pwPh' });
  const pwShow = h('button', { class: 'tb-btn ghost small', type: 'button', 'aria-pressed': 'false', i18n: 'sc.pwShow' });
  pwShow.addEventListener('click', () => { const on = pw.type === 'password'; pw.type = on ? 'text' : 'password'; pwShow.setAttribute('aria-pressed', String(on)); pwShow.textContent = t(on ? 'sc.pwHide' : 'sc.pwShow'); pw.focus(); });
  const kb = n => fmt(Math.max(1, Math.round(n / 1024))) + ' Ko';
  const attach = { file: null };
  const fileInput = h('input', { type: 'file', class: 'sr', tabindex: '-1', id: 'scFile' });
  const fileBox = h('div', { class: 'tb-stack' });
  function paintAttach(error) {
    clear(fileBox,
      attach.file ? h('p', { class: 'tb-note info', text: t('sc.fileChosen', { name: attach.file.name, size: kb(attach.file.size) }) }) : null,
      error ? h('p', { class: 'tb-note warn', role: 'alert', text: error }) : null,
      h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => fileInput.click() }, icon('doc', 15), h('span', { i18n: 'sc.file' })),
        attach.file ? h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { attach.file = null; paintAttach(); } }, icon('trash', 15), h('span', { i18n: 'sc.fileRemove' })) : null),
      h('p', { class: 'tb-hint', text: t('sc.fileHelp', { n: fmt(MAX_ATTACHMENT / 1024) }) }));
  }
  fileInput.addEventListener('change', () => {
    const f = fileInput.files[0]; fileInput.value = '';
    if (!f) return;
    if (f.size > MAX_ATTACHMENT) { attach.file = null; paintAttach(t('sc.fileTooBig', { size: kb(f.size), n: fmt(MAX_ATTACHMENT / 1024) })); return; }
    attach.file = f; paintAttach();
  });
  const out = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
  const form = h('section', { class: 'tb-panel tb-stack' });
  /* Le lien a-t-il été ouvert ? Le serveur dit seulement combien de lectures il reste : la question n'en consomme aucune. */
  async function leftOf(id) { const n = await rpc('outils_secret_existe', { p_id: id }); return typeof n === 'number' ? n : 0; }
  function openedText(left, total) {
    if (left <= 0) return ['warn', t('sc.opened.gone')];
    if (total && left >= total) return ['info', t('sc.opened.no')];
    if (total) return ['ok', tn('sc.opened.partly', total - left, { left: tn('sc.views', left) })];
    return ['info', tn('sc.track.left', left)];
  }
  const updateCount = () => { counter.textContent = t('sc.chars', { n: fmt(input.value.length), max: fmt(MAX_CHARS) }); };
  input.addEventListener('input', updateCount);

  async function create() {
    const text = input.value;
    if ((!text.trim() && !attach.file) || state.busy) return;
    state.busy = true; state.error = null; paint();
    try {
      const key = generateKey();
      const withPw = !!pw.value;
      const content = attach.file ? packAttachment(text, { name: attach.file.name, type: attach.file.type, bytes: new Uint8Array(await attach.file.arrayBuffer()) }) : text;
      const blob = await encryptSecret(withPw ? await wrapWithPassword(content, pw.value) : content, key);
      if (blob.length > 65000) throw new ApiError('tooBig', 400);
      const hours = +expiry.value, nViews = +views.value;
      const id = await rpc('outils_secret_creer', { p_donnees: blob, p_heures: hours, p_vues: nViews });
      state.result = { id: String(id), link: buildLink(location.href, String(id), key), expires: new Date(Date.now() + hours * 3600000), views: nViews, withPw, opened: null };
      input.value = ''; pw.value = ''; attach.file = null; paintAttach(); updateCount();
    } catch (e) {
      state.error = e instanceof ApiError ? e.code : 'server';
    }
    state.busy = false; paint();
  }

  function paint() {
    clear(out);
    form.hidden = !!state.result;
    if (state.error) out.append(h('p', { class: 'tb-note bad', role: 'alert', text: t('sc.err.' + (['quota', 'tooBig', 'network', 'busy'].includes(state.error) ? state.error : 'server')) }));
    if (state.result) {
      const r = state.result;
      const field = h('input', { class: 'tb-input mono sc-link', type: 'text', readonly: true, value: r.link, 'aria-label': t('sc.link') });
      field.addEventListener('focus', () => field.select());
      out.append(h('section', { class: 'tb-panel tb-stack sc-ready' },
        h('h3', { i18n: 'sc.ready' }), h('p', { class: 'tb-dim', i18n: 'sc.readyHelp' }),
        h('label', { class: 'tb-label', i18n: 'sc.link' }), field,
        h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn', type: 'button', onclick: () => copyText(r.link) }, icon('copy', 16), h('span', { i18n: 'sc.copy' })),
          h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => { state.result = null; paint(); input.focus(); } }, icon('refresh', 16), h('span', { i18n: 'sc.again' }))),
        h('p', { class: 'tb-hint', text: t('sc.expiresOn', { date: r.expires.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }), views: tn('sc.views', r.views) }) }),
        r.withPw ? h('p', { class: 'tb-note warn', i18n: 'sc.pwSet' }) : null,
        h('p', { class: 'tb-note info', i18n: 'sc.tip' }),
        h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: async () => {
          r.opened = ['info', t('sc.opened.checking')]; paint();
          try { r.opened = openedText(await leftOf(r.id), r.views); } catch (e) { r.opened = ['warn', t('sc.opened.err')]; }
          if (state.result === r) paint();
        } }, icon('eye', 15), h('span', { i18n: 'sc.opened' }))),
        r.opened ? h('p', { class: 'tb-note ' + r.opened[0], text: r.opened[1] }) : null));
    }
    createBtn.disabled = state.busy || !hasServer();
    clear(createBtn, icon(state.busy ? 'refresh' : 'arrow', 16), h('span', { i18n: state.busy ? 'sc.creating' : 'sc.create' }));
  }
  const createBtn = h('button', { class: 'tb-btn', type: 'button', onclick: create });
  clear(form,
    h('label', { class: 'tb-label', for: 'scInput', i18n: 'sc.label' }), input, counter,
    h('div', { class: 'tb-cols sc-opts' },
      h('div', null, h('label', { class: 'tb-label', for: 'scExpiry', i18n: 'sc.expiry' }), expiry),
      h('div', null, h('label', { class: 'tb-label', for: 'scViews', i18n: 'sc.views' }), views)),
    fileInput, fileBox,
    h('div', null, h('label', { class: 'tb-label', for: 'scPw', i18n: 'sc.pw' }), h('div', { class: 'tb-inputwrap' }, pw, h('div', { class: 'tb-inside' }, pwShow)), h('p', { class: 'tb-hint', i18n: 'sc.pwHelp' })),
    hasServer() ? null : h('p', { class: 'tb-note info', i18n: 'sc.noServer' }),
    h('div', { class: 'tb-row' }, createBtn));
  /* suivi d'un lien envoyé plus tôt (après avoir fermé la page, par exemple) */
  const trackInput = h('input', { class: 'tb-input mono', id: 'scTrack', type: 'text', autocomplete: 'off', spellcheck: 'false', i18nPh: 'sc.trackPh' });
  const trackOut = h('div', { 'aria-live': 'polite' });
  async function track() {
    const link = parseLink(trackInput.value) || (/^[0-9a-f-]{36}$/.test(trackInput.value.trim()) ? { id: trackInput.value.trim() } : null);
    if (!link) { clear(trackOut, h('p', { class: 'tb-note warn', i18n: 'sc.track.bad' })); return; }
    clear(trackOut, h('p', { class: 'tb-dim', i18n: 'sc.opened.checking' }));
    try { const [cls, text] = openedText(await leftOf(link.id), 0); clear(trackOut, h('p', { class: 'tb-note ' + cls, text })); }
    catch (e) { clear(trackOut, h('p', { class: 'tb-note warn', i18n: 'sc.opened.err' })); }
  }
  trackInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); track(); } });
  const trackBox = h('details', { class: 'tb-more' }, h('summary', { i18n: 'sc.track' }),
    h('div', { class: 'tb-stack' }, h('label', { class: 'sr', for: 'scTrack', i18n: 'sc.trackPh' }), trackInput,
      h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: track, disabled: !hasServer() }, icon('search', 15), h('span', { i18n: 'sc.trackBtn' }))),
      h('p', { class: 'tb-hint', i18n: 'sc.trackHelp' }), trackOut));
  root.append(h('p', { class: 'tb-dim', i18n: 'sc.why' }), form, out, trackBox,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'sc.how' }), h('div', null, h('ul', null, ['sc.how1', 'sc.how2', 'sc.how5', 'sc.how3', 'sc.how4'].map(k => h('li', { i18n: k }))))));
  updateCount(); paintAttach(); paint();
  return { refresh() { updateCount(); paintAttach(); paint(); }, destroy() { attach.file = null; } };
}

async function mountRead(root, link) {
  const state = { phase: 'ask', text: '', left: null, error: null, wrapped: null, badPw: false, file: null, fileUrl: null };
  /* le message déchiffré peut porter un petit fichier : on sépare le texte et le fichier, proposé au téléchargement */
  const open = plain => { const u = unpackAttachment(plain); state.text = u.text; state.file = u.file; if (u.file) state.fileUrl = URL.createObjectURL(new Blob([u.file.bytes], { type: 'application/octet-stream' })); };
  const pwField = h('input', { class: 'tb-input mono', id: 'scReadPw', type: 'password', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: '256' });
  async function unlock() {
    if (!pwField.value || state.phase === 'opening') return;
    state.phase = 'opening'; paint();
    try { open(await unwrapWithPassword(state.wrapped, pwField.value)); state.wrapped = null; pwField.value = ''; state.phase = 'shown'; }
    catch (e) { state.badPw = true; state.phase = 'password'; }
    paint();
    if (state.phase === 'password') pwField.focus();
  }
  pwField.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); unlock(); } });
  const box = h('section', { class: 'tb-panel tb-stack sc-read', 'aria-live': 'polite' });
  async function reveal() {
    state.phase = 'loading'; paint();
    try {
      const blob = await rpc('outils_secret_lire', { p_id: link.id });
      if (!blob) throw new ApiError('notFound', 404);
      const plain = await decryptSecret(blob, link.key);
      if (needsPassword(plain)) { state.wrapped = plain; state.phase = 'password'; }
      else { open(plain); state.phase = 'shown'; }
    } catch (e) {
      state.error = e instanceof ApiError ? (e.code === 'notFound' ? 'gone' : e.code) : e.message === 'badKey' || e.message === 'badData' ? 'badKey' : 'server';
      state.phase = 'error';
    }
    paint();
  }
  function paint() {
    clear(box, h('h3', { i18n: 'sc.r.title' }));
    if (state.phase === 'ask') {
      box.append(h('p', { class: 'tb-dim', i18n: 'sc.r.help' }));
      if (state.left !== null) box.append(h('p', { class: 'tb-hint', text: t('sc.r.available') + ' ' + (state.left > 1 ? tn('sc.r.left', state.left - 1) : t('sc.r.last')) }));
      box.append(h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn', type: 'button', onclick: reveal, disabled: !hasServer() }, icon('eye', 16), h('span', { i18n: 'sc.r.show' }))));
      if (!hasServer()) box.append(h('p', { class: 'tb-note info', i18n: 'sc.noServer' }));
    } else if (state.phase === 'loading') box.append(h('p', { class: 'tb-dim', i18n: 'sc.r.loading' }));
    else if (state.phase === 'password' || state.phase === 'opening') {
      const busy = state.phase === 'opening';
      box.append(h('p', { class: 'tb-note warn', i18n: 'sc.r.needPw' }),
        state.badPw && !busy ? h('p', { class: 'tb-note bad', role: 'alert', i18n: 'sc.r.badPw' }) : null,
        h('label', { class: 'tb-label', for: 'scReadPw', i18n: 'sc.r.pw' }), pwField,
        h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn', type: 'button', onclick: unlock, disabled: busy }, icon('key', 16), h('span', { i18n: busy ? 'sc.r.opening' : 'sc.r.open' }))));
    }
    else if (state.phase === 'error') box.append(h('p', { class: 'tb-note ' + (state.error === 'gone' ? 'warn' : 'bad'), role: 'alert', text: t(state.error === 'gone' ? 'sc.r.gone' : state.error === 'badKey' ? 'sc.r.badKey' : 'sc.err.' + (['quota', 'network'].includes(state.error) ? state.error : 'server')) }));
    else box.append(
      state.text ? h('label', { class: 'tb-label', i18n: 'sc.r.message' }) : null, state.text ? h('pre', { class: 'tb-output sc-text', text: state.text }) : null,
      state.text ? h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn', type: 'button', onclick: () => copyText(state.text) }, icon('copy', 16), h('span', { i18n: 'sc.r.copy' }))) : null,
      state.file ? h('div', { class: 'tb-stack' }, h('span', { class: 'tb-label', i18n: 'sc.r.file' }),
        h('div', { class: 'tb-row' }, h('a', { class: 'tb-btn', href: state.fileUrl, download: state.file.name }, icon('download', 16), h('span', { text: t('sc.r.download', { name: state.file.name, size: fmt(Math.max(1, Math.round(state.file.bytes.length / 1024))) + ' Ko' }) }))),
        h('p', { class: 'tb-hint', i18n: 'sc.r.fileWarn' })) : null,
      h('p', { class: 'tb-note ok', i18n: 'sc.r.erased' }));
    box.append(h('p', null, h('a', { class: 'tb-btn ghost small', href: location.href.replace(/#.*$/, '') + '#secret', i18n: 'sc.r.own' })));
  }
  root.append(box, h('details', { class: 'tb-more' }, h('summary', { i18n: 'sc.how' }), h('div', null, h('ul', null, ['sc.how1', 'sc.how2', 'sc.how5', 'sc.how3', 'sc.how4'].map(k => h('li', { i18n: k }))))));
  paint();
  if (hasServer()) {
    try { const left = await rpc('outils_secret_existe', { p_id: link.id }); if (typeof left === 'number') { state.left = left; if (left <= 0) { state.phase = 'error'; state.error = 'gone'; } paint(); } } catch (e) { /* on tentera la lecture quand même */ }
  }
  return { refresh: paint, destroy() { if (state.fileUrl) URL.revokeObjectURL(state.fileUrl); state.text = ''; state.file = null; } };
}
