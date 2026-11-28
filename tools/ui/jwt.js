/* Outil : « Que contient ce jeton JWT ? » : lecture, constats, vérification de signature. Rien ne quitte le navigateur. */
import { decodeJwt, inspectJwt, verifyJwt, sampleJwt } from '../lib/jwt.js';
import { t, fmt } from '../lib/i18n.js';
import { h, icon, clear, copyText } from '../lib/dom.js';

export const strings = {
  en: {
    'jw.why': 'A JWT is a signed badge that a site hands to your browser or to an app. It is signed, not encrypted: anyone who holds it can read it. Paste one here: it is read on your device and never sent anywhere.',
    'jw.label': 'Token', 'jw.ph': 'eyJhbGciOi... (a "Bearer " prefix is fine)', 'jw.sample': 'Make a test token', 'jw.clear': 'Clear', 'jw.copyJson': 'Copy the JSON',
    'jw.header': 'Header', 'jw.payload': 'Payload', 'jw.signature': 'Signature', 'jw.sigBytes': '{n} bytes, base64url', 'jw.sigNone': 'No signature',
    'jw.size': '{n} characters', 'jw.findings': 'What stands out',
    'jw.v.bad': 'This token has a serious problem.', 'jw.v.warn': 'This token works but deserves a closer look.', 'jw.v.ok': 'This token looks sound.', 'jw.v.info': 'Token read.',
    'jw.f.empty': 'Nothing to read yet.', 'jw.f.notJwt': 'This is not a JWT: expected three parts separated by dots.', 'jw.f.jwe': 'This is an encrypted token (JWE, five parts): its content cannot be read without the key.',
    'jw.f.badHeader': 'The header is not valid JSON.', 'jw.f.badPayload': 'The payload is not valid JSON.',
    'jw.f.algNone': 'Algorithm "none": the token is not signed. A server that accepts it trusts anything.', 'jw.f.noSignature': 'The signature part is empty.',
    'jw.f.padding': 'The parts ended with "=" signs (base64 padding). A JWT has none: they were removed to read it, but a strict server would refuse this token as written.',
    'jw.f.keyUrl': 'The header tells the server where to fetch the key ({field}: {url}). A server that follows this address without checking it accepts tokens signed by anyone.',
    'jw.f.embeddedKey': 'The header carries its own public key (jwk). A server that trusts it accepts tokens signed by anyone: the key must come from the server\'s own settings.',
    'jw.f.expNotNumber': 'The expiry (exp) is not a number: {value}. The standard asks for a number of seconds; many libraries ignore the field, and the token then never expires.',
    'jw.f.expMillis': 'The expiry (exp: {value}) looks like milliseconds instead of seconds: read as the standard says, the token expires in tens of thousands of years.',
    'jw.f.algHmac': '{alg}: symmetric signature. The server and anyone who verifies the token share the same secret.', 'jw.f.algRsa': '{alg}: RSA signature, verifiable with the public key.', 'jw.f.algEc': '{alg}: elliptic-curve signature, verifiable with the public key.', 'jw.f.algUnknown': 'Unusual algorithm "{alg}".',
    'jw.f.kid': 'Key identifier (kid): {kid}.', 'jw.f.typ': 'Type: {typ}.',
    'jw.f.noExp': 'No expiry (exp): the token stays valid forever if it leaks.', 'jw.f.expired': 'Expired {since} ago.', 'jw.f.expiresIn': 'Expires in {in}.',
    'jw.f.nbfFuture': 'Not valid before {in} from now (nbf).', 'jw.f.iatFuture': 'Issued in the future (iat, in {in}): clocks out of sync, or forged.',
    'jw.f.longLife': 'Lifetime of {life}: long for an access token. Short tokens limit the damage of a leak.', 'jw.f.life': 'Lifetime of {life}.',
    'jw.f.noJti': 'No unique identifier (jti): the token cannot be revoked individually.', 'jw.f.noAud': 'No audience (aud): any service could accept it.', 'jw.f.noIss': 'No issuer (iss).',
    'jw.f.sensitiveClaims': 'Sensitive fields in clear text: {keys}. Anyone holding the token can read them.', 'jw.f.roleClaims': 'Rights carried by the token: {keys}. The server must check them against its own records, not trust the token alone.',
    'jw.f.bigToken': 'Large token ({n} characters): it travels with every request.',
    'jw.date.exp': 'expires', 'jw.date.iat': 'issued', 'jw.date.nbf': 'valid from',
    'jw.verify': 'Verify the signature', 'jw.verifyHelp': 'Paste the secret (HS256/384/512) or the public key (RS, PS, ES), in PEM form or as a JWK, the JSON form that servers publish; a whole key set (JWKS) works too. It stays on your device.',
    'jw.r.jwkNoKid': 'The key set does not contain the key this token names (its "kid"). Paste the right key.', 'jw.r.jwkWrongType': 'This JWK is not of the type the token needs (RSA for RS and PS, EC for ES).', 'jw.r.badJwk': 'This JSON is not a usable JWK key.', 'jw.key': 'Secret or public key', 'jw.keyPh': 'secret, or -----BEGIN PUBLIC KEY-----', 'jw.show': 'Show', 'jw.hide': 'Hide', 'jw.verifyBtn': 'Verify',
    'jw.r.valid': 'Valid signature: this token was issued with this key and was not altered.', 'jw.r.invalid': 'Invalid signature: wrong key, or altered token.', 'jw.r.unsupported': 'Algorithm {alg} is not supported here.', 'jw.r.badKey': 'The key cannot be read. A public key starts with "-----BEGIN PUBLIC KEY-----".', 'jw.r.notJwt': 'Paste a valid token first.', 'jw.r.algNone': 'Nothing to verify: the token is not signed.',
    'jw.sampleNote': 'Test token made here with the secret "essai" (HS256, expires in one hour). Try verifying it.',
    'jw.how': 'How it works', 'jw.how1': 'A JWT has three parts: a header (algorithm), a payload (the claims) and a signature. The first two are only base64-encoded: not secret.',
    'jw.how2': 'The signature proves that the issuer wrote the token and that nothing changed since. It does not hide anything.', 'jw.how3': 'Never paste a production token into a tool you do not trust. This one reads it on your device and sends nothing.'
  },
  fr: {
    'jw.why': 'Un JWT est un badge signé qu’un site remet à votre navigateur ou à une application. Il est signé, pas chiffré : quiconque le tient peut le lire. Collez-en un ici : il est lu sur votre appareil et n’est jamais envoyé.',
    'jw.label': 'Jeton', 'jw.ph': 'eyJhbGciOi... (un préfixe « Bearer » ne gêne pas)', 'jw.sample': 'Fabriquer un jeton d’essai', 'jw.clear': 'Effacer', 'jw.copyJson': 'Copier le JSON',
    'jw.header': 'En-tête', 'jw.payload': 'Charge utile', 'jw.signature': 'Signature', 'jw.sigBytes': '{n} octets, base64url', 'jw.sigNone': 'Pas de signature',
    'jw.size': '{n} caractères', 'jw.findings': 'Ce qui ressort',
    'jw.v.bad': 'Ce jeton a un problème sérieux.', 'jw.v.warn': 'Ce jeton fonctionne mais mérite un regard.', 'jw.v.ok': 'Ce jeton a l’air sain.', 'jw.v.info': 'Jeton lu.',
    'jw.f.empty': 'Rien à lire pour l’instant.', 'jw.f.notJwt': 'Ce n’est pas un JWT : on attend trois parties séparées par des points.', 'jw.f.jwe': 'C’est un jeton chiffré (JWE, cinq parties) : son contenu ne se lit pas sans la clé.',
    'jw.f.badHeader': 'L’en-tête n’est pas du JSON valide.', 'jw.f.badPayload': 'La charge utile n’est pas du JSON valide.',
    'jw.f.algNone': 'Algorithme « none » : le jeton n’est pas signé. Un serveur qui l’accepte croit n’importe quoi.', 'jw.f.noSignature': 'La partie signature est vide.',
    'jw.f.padding': 'Les parties finissaient par des signes « = » (bourrage du base64). Un JWT n’en a pas : ils ont été retirés pour le lire, mais un serveur strict refuserait ce jeton tel qu’il est écrit.',
    'jw.f.keyUrl': 'L’en-tête dit au serveur où aller chercher la clé ({field} : {url}). Un serveur qui suit cette adresse sans la contrôler accepte des jetons signés par n’importe qui.',
    'jw.f.embeddedKey': 'L’en-tête transporte sa propre clé publique (jwk). Un serveur qui lui fait confiance accepte des jetons signés par n’importe qui : la clé doit venir des réglages du serveur.',
    'jw.f.expNotNumber': 'L’expiration (exp) n’est pas un nombre : {value}. La norme demande un nombre de secondes ; beaucoup de bibliothèques ignorent alors le champ, et le jeton n’expire jamais.',
    'jw.f.expMillis': 'L’expiration (exp : {value}) ressemble à des millisecondes au lieu de secondes : lue comme le veut la norme, le jeton expire dans des dizaines de milliers d’années.',
    'jw.f.algHmac': '{alg} : signature symétrique. Le serveur et quiconque vérifie le jeton partagent le même secret.', 'jw.f.algRsa': '{alg} : signature RSA, vérifiable avec la clé publique.', 'jw.f.algEc': '{alg} : signature sur courbe elliptique, vérifiable avec la clé publique.', 'jw.f.algUnknown': 'Algorithme inhabituel « {alg} ».',
    'jw.f.kid': 'Identifiant de clé (kid) : {kid}.', 'jw.f.typ': 'Type : {typ}.',
    'jw.f.noExp': 'Pas d’expiration (exp) : le jeton reste valable pour toujours s’il fuit.', 'jw.f.expired': 'Expiré depuis {since}.', 'jw.f.expiresIn': 'Expire dans {in}.',
    'jw.f.nbfFuture': 'Pas valable avant {in} (nbf).', 'jw.f.iatFuture': 'Émis dans le futur (iat, dans {in}) : horloges désynchronisées, ou jeton forgé.',
    'jw.f.longLife': 'Durée de vie de {life} : long pour un jeton d’accès. Un jeton court limite les dégâts d’une fuite.', 'jw.f.life': 'Durée de vie de {life}.',
    'jw.f.noJti': 'Pas d’identifiant unique (jti) : le jeton ne peut pas être révoqué individuellement.', 'jw.f.noAud': 'Pas de destinataire (aud) : n’importe quel service pourrait l’accepter.', 'jw.f.noIss': 'Pas d’émetteur (iss).',
    'jw.f.sensitiveClaims': 'Champs sensibles en clair : {keys}. Quiconque tient le jeton peut les lire.', 'jw.f.roleClaims': 'Droits portés par le jeton : {keys}. Le serveur doit les vérifier dans ses propres données, pas faire confiance au jeton seul.',
    'jw.f.bigToken': 'Jeton volumineux ({n} caractères) : il voyage à chaque requête.',
    'jw.date.exp': 'expire', 'jw.date.iat': 'émis', 'jw.date.nbf': 'valable à partir de',
    'jw.verify': 'Vérifier la signature', 'jw.verifyHelp': 'Collez le secret (HS256/384/512) ou la clé publique (RS, PS, ES), au format PEM ou JWK, la forme JSON que publient les serveurs ; un jeu de clés entier (JWKS) convient aussi. Ils restent sur votre appareil.',
    'jw.r.jwkNoKid': 'Le jeu de clés ne contient pas la clé que ce jeton désigne (son « kid »). Collez la bonne clé.', 'jw.r.jwkWrongType': 'Cette clé JWK n’est pas du type attendu par le jeton (RSA pour RS et PS, EC pour ES).', 'jw.r.badJwk': 'Ce JSON n’est pas une clé JWK utilisable.', 'jw.key': 'Secret ou clé publique', 'jw.keyPh': 'secret, ou -----BEGIN PUBLIC KEY-----', 'jw.show': 'Afficher', 'jw.hide': 'Masquer', 'jw.verifyBtn': 'Vérifier',
    'jw.r.valid': 'Signature valide : ce jeton a été émis avec cette clé et n’a pas été modifié.', 'jw.r.invalid': 'Signature invalide : mauvaise clé, ou jeton modifié.', 'jw.r.unsupported': 'L’algorithme {alg} n’est pas pris en charge ici.', 'jw.r.badKey': 'La clé est illisible. Une clé publique commence par « -----BEGIN PUBLIC KEY----- ».', 'jw.r.notJwt': 'Collez d’abord un jeton valide.', 'jw.r.algNone': 'Rien à vérifier : le jeton n’est pas signé.',
    'jw.sampleNote': 'Jeton d’essai fabriqué ici avec le secret « essai » (HS256, expire dans une heure). Essayez de le vérifier.',
    'jw.how': 'Comment ça marche', 'jw.how1': 'Un JWT a trois parties : un en-tête (algorithme), une charge utile (les informations) et une signature. Les deux premières sont seulement encodées en base64 : pas secrètes.',
    'jw.how2': 'La signature prouve que l’émetteur a écrit le jeton et que rien n’a changé depuis. Elle ne cache rien.', 'jw.how3': 'Ne collez jamais un jeton de production dans un outil auquel vous ne faites pas confiance. Celui-ci le lit sur votre appareil et n’envoie rien.'
  }
};

const DATE_KEYS = ['exp', 'iat', 'nbf'];
const fmtDate = s => new Date(s * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export async function mount(root) {
  const state = { decoded: null, inspected: null, showKey: false, verdict: null, sampleShown: false };
  const input = h('textarea', { class: 'tb-textarea mono jw-input', rows: '4', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', i18nPh: 'jw.ph', id: 'jwInput' });
  const keyInput = h('textarea', { class: 'tb-textarea mono jw-key', rows: '2', spellcheck: 'false', autocomplete: 'off', i18nPh: 'jw.keyPh', id: 'jwKey' });
  const out = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
  const verifyOut = h('div', { class: 'tb-stack' });
  const sampleNote = h('p', { class: 'tb-hint', i18n: 'jw.sampleNote', hidden: true });

  function analyse() {
    const text = input.value.trim();
    state.decoded = text ? decodeJwt(text) : null;
    state.inspected = state.decoded ? inspectJwt(state.decoded) : null;
    state.verdict = null;
    paint(); clear(verifyOut);
  }
  input.addEventListener('input', () => { sampleNote.hidden = true; analyse(); });

  function jsonBlock(obj) {
    const pre = h('pre', { class: 'tb-output jw-json' });
    const text = JSON.stringify(obj, null, 2);
    pre.textContent = text;
    return pre;
  }
  function dates(p) {
    const rows = DATE_KEYS.filter(k => typeof p[k] === 'number').map(k => [h('dt', { text: k }), h('dd', null, h('span', { class: 'tb-dim', text: t('jw.date.' + k) + ' ' }), fmtDate(p[k]))]);
    return rows.length ? h('dl', { class: 'tb-kv jw-dates' }, rows) : null;
  }
  function paint() {
    clear(out);
    const d = state.decoded, i = state.inspected;
    if (!d) return;
    out.append(h('p', { class: 'tb-note ' + (i.level === 'ok' ? 'ok' : i.level === 'info' ? 'info' : i.level), role: i.level === 'bad' ? 'alert' : null, text: t('jw.v.' + i.level) }));
    if (d.header || d.payload) {
      out.append(h('div', { class: 'jw-cols' },
        h('section', { class: 'tb-panel tb-stack jw-card' }, h('h3', { i18n: 'jw.header' }), d.header ? jsonBlock(d.header) : h('p', { class: 'tb-dim', i18n: 'jw.f.badHeader' })),
        h('section', { class: 'tb-panel tb-stack jw-card' }, h('h3', { i18n: 'jw.payload' }), d.payload ? [jsonBlock(d.payload), dates(d.payload)] : h('p', { class: 'tb-dim', i18n: 'jw.f.badPayload' })),
        h('section', { class: 'tb-panel tb-stack jw-card' }, h('h3', { i18n: 'jw.signature' }),
          d.signature ? [h('code', { class: 'jw-sig', text: d.signature }), h('p', { class: 'tb-dim tb-small', text: t('jw.sigBytes', { n: fmt(Math.floor(d.signature.length * 6 / 8)) }) })] : h('p', { class: 'tb-note warn', i18n: 'jw.sigNone' }))));
      out.append(h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => copyText(JSON.stringify({ header: d.header, payload: d.payload }, null, 2)) }, icon('copy', 15), h('span', { i18n: 'jw.copyJson' })),
        h('span', { class: 'tb-dim tb-small', text: t('jw.size', { n: fmt(i.sizeBytes) }) })));
    }
    out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'jw.findings' }),
      h('ul', { class: 'jw-findings' }, i.findings.map(f => h('li', { class: 'jw-f jw-' + f.level }, h('span', { class: 'jw-dot ' + f.level }), h('span', { text: t('jw.f.' + f.code, f.vars) }))))));
    if (d.kind === 'jws' && d.header) out.append(verifyBox());
  }
  function verifyBox() {
    const toggle = h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { state.showKey = !state.showKey; keyInput.classList.toggle('jw-masked', !state.showKey); clear(toggle, icon(state.showKey ? 'eyeOff' : 'eye', 15), h('span', { i18n: state.showKey ? 'jw.hide' : 'jw.show' })); } }, icon('eye', 15), h('span', { i18n: 'jw.show' }));
    keyInput.classList.toggle('jw-masked', !state.showKey);
    const btn = h('button', { class: 'tb-btn', type: 'button', onclick: async () => {
      const r = await verifyJwt(input.value, keyInput.value);
      const key = r.result === 'invalid' && r.reason === 'algNone' ? 'jw.r.algNone' : r.result === 'badKey' && ['jwkNoKid', 'jwkWrongType', 'badJwk'].includes(r.reason) ? 'jw.r.' + r.reason : 'jw.r.' + r.result;
      clear(verifyOut, h('p', { class: 'tb-note ' + (r.result === 'valid' ? 'ok' : r.result === 'invalid' ? 'bad' : 'warn'), role: r.result === 'invalid' ? 'alert' : null, text: t(key, { alg: r.alg || '' }) }));
    } }, icon('check', 16), h('span', { i18n: 'jw.verifyBtn' }));
    return h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'jw.verify' }), h('p', { class: 'tb-dim', i18n: 'jw.verifyHelp' }),
      h('label', { class: 'tb-label', for: 'jwKey', i18n: 'jw.key' }), keyInput, h('div', { class: 'tb-row' }, btn, toggle), verifyOut);
  }

  root.append(
    h('p', { class: 'tb-dim', i18n: 'jw.why' }),
    h('section', { class: 'tb-panel tb-stack' },
      h('label', { class: 'tb-label', for: 'jwInput', i18n: 'jw.label' }), input, sampleNote,
      h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn ghost', type: 'button', onclick: async () => { input.value = await sampleJwt(); sampleNote.hidden = false; keyInput.value = ''; analyse(); } }, icon('key', 16), h('span', { i18n: 'jw.sample' })),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = ''; keyInput.value = ''; sampleNote.hidden = true; analyse(); input.focus(); } }, h('span', { i18n: 'jw.clear' })))),
    out,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'jw.how' }), h('div', null, h('ul', null, ['jw.how1', 'jw.how2', 'jw.how3'].map(k => h('li', { i18n: k }))))));
  return { refresh: paint, destroy() {} };
}
