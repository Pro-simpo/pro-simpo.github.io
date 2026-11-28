/* Outil : « D'où vient vraiment cet e-mail ? » : lecture des en-têtes collés, sans rien envoyer. */
import { parseHeaders, reportText, EXAMPLE } from '../lib/mail-headers.js';
import { t, fmt, getLang } from '../lib/i18n.js';
import { h, icon, clear, copyText } from '../lib/dom.js';

export const strings = {
  en: {
    'mh.why': 'The name shown in an e-mail can be anything. Its headers, which every e-mail carries, tell who really sent it, through which servers, and whether the sending domain vouches for it. Paste them here: nothing is sent anywhere.',
    'mh.label': 'Paste the e-mail headers', 'mh.ph': 'Received: from ...\nFrom: ...\nAuthentication-Results: ...', 'mh.analyse': 'Analyse', 'mh.clear': 'Clear', 'mh.example': 'See an example',
    'mh.howGet': 'How to get the headers', 'mh.get.gmail': 'Gmail: open the message, the three dots menu, then "Show original". Copy the whole text.',
    'mh.get.outlook': 'Outlook: the three dots menu, "View", then "View message details" (or "View message source").', 'mh.get.yahoo': 'Yahoo Mail: the three dots menu, then "View raw message".',
    'mh.get.phone': 'On a phone, mail apps do not show the headers. Open your mailbox in the phone\'s browser and ask for the "desktop site" in the browser menu: the menus above then appear. Forwarding the e-mail to yourself does not help: the original headers are lost on the way.',
    'mh.f.clockSkew': 'One server is dated {v} minutes before the previous one: a clock is wrong somewhere, so read the delays above with caution.',
    'mh.f.dateFuture': 'The date written by the sender is {v} hours after the moment the message was received: a wrong clock, or a date chosen to stay at the top of your inbox.',
    'mh.f.dateOld': 'The date written by the sender is {v} days before the message was received: it waited somewhere, or the date was set by hand.',
    'mh.invalid': 'No e-mail headers found in this text. Paste the "original" or "source" view of the message, not the message itself.',
    'mh.v.bad': 'This e-mail shows strong signs of impersonation.', 'mh.v.warn': 'This e-mail has points to check before trusting it.', 'mh.v.ok': 'The headers are consistent: the sending domain vouches for this e-mail.',
    'mh.who': 'Who writes', 'mh.who.name': 'Name shown', 'mh.who.address': 'Real address', 'mh.who.replyTo': 'Replies go to', 'mh.who.returnPath': 'Return path', 'mh.who.subject': 'Subject', 'mh.who.date': 'Date', 'mh.who.to': 'Sent to', 'mh.who.mailer': 'Sent with',
    'mh.who.help': 'The part after the "@" of the real address is what counts. The name shown is free text.',
    'mh.auth': 'Authentication', 'mh.auth.spf': 'SPF', 'mh.auth.dkim': 'DKIM', 'mh.auth.dmarc': 'DMARC',
    'mh.auth.spfHelp': 'Was the sending server allowed by the domain?', 'mh.auth.dkimHelp': 'Was the message signed by the domain, unchanged?', 'mh.auth.dmarcHelp': 'Does the domain state what to do with failures, and did it pass?',
    'mh.auth.none': 'not checked', 'mh.auth.unknown': 'signed, result not recorded', 'mh.auth.for': 'for {d}', 'mh.auth.policy': 'policy {p}',
    'mh.path': 'Path taken', 'mh.path.help': 'Each server adds a line on top; read from the first one: it is usually the real sender. Delays between hops are shown.',
    'mh.path.first': 'first server (probable sender)', 'mh.path.by': 'to', 'mh.path.delay': '+{n}', 'mh.path.none': 'No "Received" line: this is not a full header block.',
    'mh.findings': 'What the headers say', 'mh.copy': 'Copy the report',
    'mh.f.fromReplyToMismatch': 'Replies would go to another domain ({v}): the sender wants your answer somewhere else than where the e-mail claims to come from.',
    'mh.f.returnPathMismatch': 'Bounces return to another domain ({v}): the e-mail was sent by a third-party server. Common for newsletters, suspicious for a bank or an administration.',
    'mh.f.freeMailerClaimingBrand': 'The name shown ("{v}") claims an institution, but the address is a free mailbox. A bank or an administration never writes from there.',
    'mh.f.displayNameLooksLikeAddress': 'The name shown contains an e-mail address ({v}) that is not the real one: a trick to make you read the wrong address.',
    'mh.f.lookalikeDomain': 'The domain "{v}" imitates a known brand without being its official domain.',
    'mh.f.lookalikeMention': 'The domain "{v}" contains the name of a known brand without being its official domain. It is authenticated, which happens with a sending service: check that it really is the brand.',
    'mh.f.lookalikeNear': 'The domain is one letter away from "{v}". Check it carefully.',
    'mh.f.replyToList': 'Replies go to another address ({v}): this is how a mailing list or a helpdesk normally works.',
    'mh.f.replyToSuspect': 'Replies would go to {v}, an address unrelated to the sender shown, and other signs point the same way.',
    'mh.f.urgencyWordsOk': 'The subject pushes you to act fast ("{v}"), but the message is fully authenticated.',
    'mh.f.dmarcPassPlain': 'DMARC passes: the domain vouches for this message.',
    'mh.f.dmarcFailPlain': 'DMARC fails: this message does not meet the rules published by the domain.',
    'mh.f.spfFail': 'SPF fails: the domain {v} says this server was not allowed to send on its behalf.', 'mh.f.spfSoftfail': 'SPF soft fail: the domain {v} does not recognise this server as a usual sender.',
    'mh.f.spfNone': 'No SPF check: the sending domain cannot be verified.', 'mh.f.spfNeutral': 'SPF gave no verdict ({v}).',
    'mh.f.dkimFail': 'DKIM fails: the signature of {v} does not match. The message was altered or forged.', 'mh.f.dkimNone': 'No valid DKIM signature: nothing proves the message comes from the domain unchanged.',
    'mh.f.dkimOtherDomain': 'The signature comes from another domain ({v}), typically a sending service.',
    'mh.f.dmarcFail': 'DMARC fails: the domain asks receivers to distrust such messages (policy {v}).', 'mh.f.dmarcNone': 'The domain publishes no DMARC policy: nothing stops others from writing in its name.', 'mh.f.dmarcPass': 'DMARC passes (policy {v}): the domain vouches for this message.',
    'mh.f.arcOnly': 'The checks shown come from the relay chain (ARC): {v}. They were made by the first server, before the message was passed on.',
    'mh.f.arcRelay': 'The message went through a relay (mailing list or automatic forwarding). Before the relay, the first server had found: {v}. A failed SPF after a relay is normal.',
    'mh.f.spfFailRelay': 'SPF fails for {v}, but the message was relayed and SPF was valid before the relay: this is the usual effect of a forward, not a forgery in itself.',
    'mh.f.senderDiffers': 'The message was technically sent by {v} on behalf of the address shown ("Sender" field).',
    'mh.f.spamFlagged': 'The receiving mail service itself classified this message as spam ({v}).',
    'mh.f.dkimSeveral': 'Several signatures: {v}. The one that counts is the one of the domain shown in "From".',
    'mh.f.linksBad': 'The body contains dangerous links: {v}. Do not click.', 'mh.f.linksWarn': 'The body contains links to be careful with: {v}.',
    'mh.f.linksElsewhere': 'The links of the body lead to other sites than the sender\'s: {v}.',
    'mh.links': 'Links found in the message', 'mh.links.help': 'Judged like in the "Is this link safe?" tool, without being opened. Click a link to examine it there.',
    'mh.origin': 'Sender\'s device address', 'mh.lookup': 'Who owns this address?', 'mh.lookupHelp': 'Opens the public registry of IP addresses for this address.',
    'mh.f.noAuthResults': 'No authentication results in these headers: your mail provider did not record SPF, DKIM or DMARC checks, or the text is incomplete.',
    'mh.f.messageIdMismatch': 'The message identifier was created by another domain ({v}). Harmless when a sending service is used.',
    'mh.f.firstHopPrivate': 'The first server has a private address ({v}): the message was written on a personal device or a server, not by an automated system of the brand.',
    'mh.f.longDelay': 'One hop took {v} minutes: the message waited on a server, which happens with mass sendings or relays.',
    'mh.f.fewHops': 'Only one server is listed: the headers are partial, or the message was sent internally.',
    'mh.f.urgencyWords': 'The subject pushes you to act fast ("{v}"). Urgency is the first tool of scammers.',
    'mh.f.unsubscribeMissing': 'Mass sending without an unsubscribe link.',
    'mh.how': 'How it works', 'mh.how1': 'Headers are added by each server the message passes through; the last ones (at the top) come from your own provider and are trustworthy.',
    'mh.how2': 'SPF, DKIM and DMARC are checks done by your provider when the message arrives. A "pass" on DMARC means the domain in the "From" really sent it.',
    'mh.how3': 'Nothing here proves the message is honest: a scammer can own a clean domain. These checks tell you who sent it, not whether to trust them.',
    'mh.how4': 'Everything is read in your browser. The headers you paste are not sent anywhere and are not kept.',
    'mh.r.from': 'From', 'mh.r.replyTo': 'Reply-To', 'mh.r.returnPath': 'Return-Path', 'mh.r.subject': 'Subject', 'mh.r.date': 'Date', 'mh.r.path': 'Path', 'mh.r.findings': 'Findings'
  },
  fr: {
    'mh.why': 'Le nom affiché dans un e-mail peut être n’importe quoi. Ses en-têtes, que chaque e-mail transporte, disent qui l’a vraiment envoyé, par quels serveurs, et si le domaine expéditeur s’en porte garant. Collez-les ici : rien n’est envoyé nulle part.',
    'mh.label': 'Collez les en-têtes de l’e-mail', 'mh.ph': 'Received: from ...\nFrom: ...\nAuthentication-Results: ...', 'mh.analyse': 'Analyser', 'mh.clear': 'Effacer', 'mh.example': 'Voir un exemple',
    'mh.howGet': 'Comment récupérer les en-têtes', 'mh.get.gmail': 'Gmail : ouvrez le message, le menu à trois points, puis « Afficher l’original ». Copiez tout le texte.',
    'mh.get.outlook': 'Outlook : le menu à trois points, « Afficher », puis « Afficher les détails du message » (ou « Afficher la source »).', 'mh.get.yahoo': 'Yahoo Mail : le menu à trois points, puis « Afficher le message brut ».',
    'mh.get.phone': 'Sur téléphone, les applications de messagerie ne montrent pas les en-têtes. Ouvrez votre boîte dans le navigateur du téléphone et demandez la « version pour ordinateur » dans le menu du navigateur : les menus ci-dessus apparaissent alors. Vous transférer l’e-mail ne sert à rien : les en-têtes d’origine se perdent en route.',
    'mh.f.clockSkew': 'Un serveur est daté {v} minutes avant le précédent : une horloge n’est pas à l’heure quelque part, lisez donc les délais ci-dessus avec prudence.',
    'mh.f.dateFuture': 'La date écrite par l’expéditeur est postérieure de {v} heures à la réception du message : une horloge fausse, ou une date choisie pour rester en haut de votre boîte.',
    'mh.f.dateOld': 'La date écrite par l’expéditeur précède de {v} jours la réception du message : il a attendu quelque part, ou la date a été réglée à la main.',
    'mh.invalid': 'Aucun en-tête d’e-mail dans ce texte. Collez la vue « original » ou « source » du message, pas le message lui-même.',
    'mh.v.bad': 'Cet e-mail montre de forts signes d’usurpation.', 'mh.v.warn': 'Cet e-mail a des points à vérifier avant de lui faire confiance.', 'mh.v.ok': 'Les en-têtes sont cohérents : le domaine expéditeur se porte garant de cet e-mail.',
    'mh.who': 'Qui écrit', 'mh.who.name': 'Nom affiché', 'mh.who.address': 'Adresse réelle', 'mh.who.replyTo': 'Les réponses vont à', 'mh.who.returnPath': 'Chemin de retour', 'mh.who.subject': 'Objet', 'mh.who.date': 'Date', 'mh.who.to': 'Envoyé à', 'mh.who.mailer': 'Envoyé avec',
    'mh.who.help': 'Ce qui compte, c’est la partie après le « @ » de l’adresse réelle. Le nom affiché est un texte libre.',
    'mh.auth': 'Authentification', 'mh.auth.spf': 'SPF', 'mh.auth.dkim': 'DKIM', 'mh.auth.dmarc': 'DMARC',
    'mh.auth.spfHelp': 'Le serveur d’envoi était-il autorisé par le domaine ?', 'mh.auth.dkimHelp': 'Le message a-t-il été signé par le domaine, sans modification ?', 'mh.auth.dmarcHelp': 'Le domaine dit-il quoi faire des échecs, et a-t-il validé ?',
    'mh.auth.none': 'non vérifié', 'mh.auth.unknown': 'signé, résultat non consigné', 'mh.auth.for': 'pour {d}', 'mh.auth.policy': 'politique {p}',
    'mh.path': 'Chemin parcouru', 'mh.path.help': 'Chaque serveur ajoute une ligne au-dessus ; lisez depuis la première : c’est en général le vrai expéditeur. Les délais entre étapes sont indiqués.',
    'mh.path.first': 'premier serveur (expéditeur probable)', 'mh.path.by': 'vers', 'mh.path.delay': '+{n}', 'mh.path.none': 'Aucune ligne « Received » : ce n’est pas un bloc d’en-têtes complet.',
    'mh.findings': 'Ce que disent les en-têtes', 'mh.copy': 'Copier le bilan',
    'mh.f.fromReplyToMismatch': 'Les réponses iraient vers un autre domaine ({v}) : l’expéditeur veut votre réponse ailleurs que là d’où l’e-mail prétend venir.',
    'mh.f.returnPathMismatch': 'Les retours vont vers un autre domaine ({v}) : l’e-mail est parti d’un serveur tiers. Courant pour une lettre d’information, suspect pour une banque ou une administration.',
    'mh.f.freeMailerClaimingBrand': 'Le nom affiché (« {v} ») prétend à une institution, mais l’adresse est une boîte gratuite. Une banque ou une administration n’écrit jamais de là.',
    'mh.f.displayNameLooksLikeAddress': 'Le nom affiché contient une adresse e-mail ({v}) qui n’est pas la vraie : une ruse pour vous faire lire la mauvaise adresse.',
    'mh.f.lookalikeDomain': 'Le domaine « {v} » imite une marque connue sans être son domaine officiel.',
    'mh.f.lookalikeMention': 'Le domaine « {v} » contient le nom d’une marque connue sans être son domaine officiel. Il est authentifié, ce qui arrive avec un service d’envoi : vérifiez qu’il s’agit bien de la marque.',
    'mh.f.lookalikeNear': 'Le domaine est à une lettre de « {v} ». Vérifiez-le bien.',
    'mh.f.replyToList': 'Les réponses vont à une autre adresse ({v}) : c’est le fonctionnement normal d’une liste de diffusion ou d’un service d’assistance.',
    'mh.f.replyToSuspect': 'Les réponses iraient vers {v}, une adresse sans rapport avec l’expéditeur affiché, et d’autres signes vont dans le même sens.',
    'mh.f.urgencyWordsOk': 'Le sujet presse d’agir (« {v} »), mais le message est entièrement authentifié.',
    'mh.f.dmarcPassPlain': 'DMARC valide : le domaine se porte garant de ce message.',
    'mh.f.dmarcFailPlain': 'DMARC échoue : ce message ne respecte pas les règles publiées par le domaine.',
    'mh.f.spfFail': 'SPF échoue : le domaine {v} dit que ce serveur n’était pas autorisé à envoyer en son nom.', 'mh.f.spfSoftfail': 'SPF en échec léger : le domaine {v} ne reconnaît pas ce serveur comme expéditeur habituel.',
    'mh.f.spfNone': 'Pas de vérification SPF : le domaine expéditeur ne peut pas être vérifié.', 'mh.f.spfNeutral': 'SPF n’a pas tranché ({v}).',
    'mh.f.dkimFail': 'DKIM échoue : la signature de {v} ne correspond pas. Le message a été modifié ou forgé.', 'mh.f.dkimNone': 'Pas de signature DKIM valable : rien ne prouve que le message vient du domaine sans modification.',
    'mh.f.dkimOtherDomain': 'La signature vient d’un autre domaine ({v}), en général un service d’envoi.',
    'mh.f.dmarcFail': 'DMARC échoue : le domaine demande aux destinataires de se méfier de ces messages (politique {v}).', 'mh.f.dmarcNone': 'Le domaine ne publie pas de politique DMARC : rien n’empêche d’autres d’écrire en son nom.', 'mh.f.dmarcPass': 'DMARC valide (politique {v}) : le domaine se porte garant de ce message.',
    'mh.f.arcOnly': 'Les contrôles affichés viennent de la chaîne de relais (ARC) : {v}. Ils ont été faits par le premier serveur, avant que le message soit transmis.',
    'mh.f.arcRelay': 'Le message est passé par un relais (liste de diffusion ou transfert automatique). Avant le relais, le premier serveur avait constaté : {v}. Un SPF en échec après un relais est normal.',
    'mh.f.spfFailRelay': 'SPF échoue pour {v}, mais le message a été relayé et SPF était valide avant le relais : c’est l’effet habituel d’un transfert, pas une contrefaçon en soi.',
    'mh.f.senderDiffers': 'Le message a été techniquement envoyé par {v} pour le compte de l’adresse affichée (champ « Sender »).',
    'mh.f.spamFlagged': 'La messagerie qui a reçu ce message l’a elle-même classé comme indésirable ({v}).',
    'mh.f.dkimSeveral': 'Plusieurs signatures : {v}. Celle qui compte est celle du domaine affiché dans « De ».',
    'mh.f.linksBad': 'Le corps contient des liens dangereux : {v}. Ne cliquez pas.', 'mh.f.linksWarn': 'Le corps contient des liens à prendre avec prudence : {v}.',
    'mh.f.linksElsewhere': 'Les liens du corps mènent vers d’autres sites que celui de l’expéditeur : {v}.',
    'mh.links': 'Liens trouvés dans le message', 'mh.links.help': 'Jugés comme dans l’outil « Ce lien est-il sûr ? », sans être ouverts. Cliquez sur un lien pour l’y examiner.',
    'mh.origin': 'Adresse de l’appareil de l’expéditeur', 'mh.lookup': 'À qui est cette adresse ?', 'mh.lookupHelp': 'Ouvre le registre public des adresses IP pour cette adresse.',
    'mh.f.noAuthResults': 'Aucun résultat d’authentification dans ces en-têtes : votre messagerie n’a pas consigné les contrôles SPF, DKIM, DMARC, ou le texte est incomplet.',
    'mh.f.messageIdMismatch': 'L’identifiant du message a été créé par un autre domaine ({v}). Sans gravité quand un service d’envoi est utilisé.',
    'mh.f.firstHopPrivate': 'Le premier serveur a une adresse privée ({v}) : le message a été écrit depuis un appareil personnel ou un serveur, pas par un système automatique de la marque.',
    'mh.f.longDelay': 'Une étape a duré {v} minutes : le message a attendu sur un serveur, ce qui arrive avec les envois en masse ou les relais.',
    'mh.f.fewHops': 'Un seul serveur listé : les en-têtes sont partiels, ou le message a été envoyé en interne.',
    'mh.f.urgencyWords': 'L’objet pousse à agir vite (« {v} »). L’urgence est le premier outil des escrocs.',
    'mh.f.unsubscribeMissing': 'Envoi en masse sans lien de désabonnement.',
    'mh.how': 'Comment ça marche', 'mh.how1': 'Les en-têtes sont ajoutés par chaque serveur traversé ; les derniers (en haut) viennent de votre propre messagerie et sont fiables.',
    'mh.how2': 'SPF, DKIM et DMARC sont des contrôles faits par votre messagerie à l’arrivée. Un « pass » sur DMARC veut dire que le domaine du « De » a vraiment envoyé le message.',
    'mh.how3': 'Rien ici ne prouve que le message est honnête : un escroc peut posséder un domaine propre. Ces contrôles disent qui a envoyé, pas s’il faut lui faire confiance.',
    'mh.how4': 'Tout est lu dans votre navigateur. Les en-têtes collés ne sont envoyés nulle part et ne sont pas gardés.',
    'mh.r.from': 'De', 'mh.r.replyTo': 'Répondre à', 'mh.r.returnPath': 'Chemin de retour', 'mh.r.subject': 'Objet', 'mh.r.date': 'Date', 'mh.r.path': 'Chemin', 'mh.r.findings': 'Constats'
  }
};

const AUTH_LEVEL = { pass: 'ok', fail: 'bad', softfail: 'warn', none: 'warn', unknown: 'warn', neutral: 'info', permerror: 'info', temperror: 'info' };
const dur = s => { if (s === null || s === undefined) return ''; if (s < 90) return fmt(s) + ' s'; if (s < 5400) return fmt(Math.round(s / 60)) + ' min'; return fmt(Math.round(s / 360) / 10) + ' h'; };

export async function mount(root, params) {
  const state = { r: null };
  const input = h('textarea', { class: 'tb-textarea mono mh-input', rows: '8', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', i18nPh: 'mh.ph', id: 'mhInput' });
  const out = h('div', { class: 'tb-stack', 'aria-live': 'polite' });

  const addr = (label, a, strong) => a && a.address ? [h('dt', { i18n: label }), h('dd', null, a.name && label === 'mh.who.name' ? h('span', { text: a.name }) : h('span', { class: 'mono' }, a.address.replace(/@.*$/, '@'), h('b', { class: 'mh-domain' + (strong ? ' on' : ''), text: a.domain })))] : null;
  const dateText = d => d ? d.toLocaleString(getLang() === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '';

  function whoCard(r) {
    return h('section', { class: 'tb-panel tb-stack mh-card' }, h('h3', { i18n: 'mh.who' }),
      h('dl', { class: 'tb-kv mh-kv' },
        r.from && r.from.name ? [h('dt', { i18n: 'mh.who.name' }), h('dd', { text: r.from.name })] : null,
        addr('mh.who.address', r.from, true), addr('mh.who.replyTo', r.replyTo, false), addr('mh.who.returnPath', r.returnPath, false),
        r.subject ? [h('dt', { i18n: 'mh.who.subject' }), h('dd', { text: r.subject })] : null,
        r.date ? [h('dt', { i18n: 'mh.who.date' }), h('dd', { text: dateText(r.date) })] : null,
        r.to && r.to.address ? [h('dt', { i18n: 'mh.who.to' }), h('dd', { class: 'mono', text: r.to.address })] : null,
        r.mailer ? [h('dt', { i18n: 'mh.who.mailer' }), h('dd', { text: r.mailer })] : null),
      h('p', { class: 'tb-hint', i18n: 'mh.who.help' }));
  }
  function authCard(r) {
    const a = r.auth || {};
    const row = (key, v, detail) => {
      const result = v ? v.result : 'none';
      const lvl = AUTH_LEVEL[result] || 'info';
      return h('div', { class: 'mh-auth mh-' + lvl },
        h('div', { class: 'mh-authhead' }, h('span', { class: 'mh-dot ' + lvl }), h('strong', { i18n: 'mh.auth.' + key }), h('span', { class: 'mh-result', text: result === 'none' && !v ? t('mh.auth.none') : result === 'unknown' ? t('mh.auth.unknown') : result }), detail ? h('span', { class: 'tb-dim tb-small', text: detail }) : null),
        h('p', { class: 'tb-hint', i18n: 'mh.auth.' + key + 'Help' }));
    };
    return h('section', { class: 'tb-panel tb-stack mh-card' }, h('h3', { i18n: 'mh.auth' }),
      row('spf', a.spf, a.spf && a.spf.domain ? t('mh.auth.for', { d: a.spf.domain }) : ''),
      row('dkim', a.dkim, a.dkim && a.dkim.domain ? t('mh.auth.for', { d: a.dkim.domain }) + (a.dkim.selector ? ' (' + a.dkim.selector + ')' : '') : ''),
      row('dmarc', a.dmarc, a.dmarc && a.dmarc.policy ? t('mh.auth.policy', { p: a.dmarc.policy }) : ''));
  }
  function pathCard(r) {
    return h('section', { class: 'tb-panel tb-stack mh-card' }, h('h3', { i18n: 'mh.path' }), h('p', { class: 'tb-dim', i18n: 'mh.path.help' }),
      r.received.length ? h('ol', { class: 'mh-hops' }, r.received.map((hp, i) => h('li', { class: 'mh-hop' + (i === 0 ? ' first' : '') },
        h('div', { class: 'mh-hopline' }, h('span', { class: 'mono mh-hopfrom', text: hp.from || '?' }), hp.ip ? h('span', { class: 'mono tb-dim', text: ' [' + hp.ip + ']' }) : null,
          h('span', { class: 'tb-dim', text: ' ' + t('mh.path.by') + ' ' }), h('span', { class: 'mono', text: hp.by || '?' }), hp.with ? h('span', { class: 'tb-dim tb-small', text: ' · ' + hp.with }) : null),
        h('div', { class: 'tb-small tb-dim' }, hp.date ? dateText(hp.date) : '', hp.delaySeconds ? h('span', { class: 'mh-delay' + (hp.delaySeconds > 3600 ? ' warn' : ''), text: ' ' + t('mh.path.delay', { n: dur(hp.delaySeconds) }) }) : null, i === 0 ? h('span', { class: 'mh-first', i18n: 'mh.path.first' }) : null)))) : h('p', { class: 'tb-note warn', i18n: 'mh.path.none' }),
      originRow(r));
  }
  /* adresse publique à l'origine du message : celle annoncée par X-Originating-IP, sinon celle du premier serveur du chemin */
  function originRow(r) {
    const isPrivate = ip => /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|f[cd]|fe80|::1$)/i.test(ip);
    const firstPublic = (r.received.find(hp => hp.ip && !isPrivate(hp.ip)) || {}).ip;
    const ip = r.originIp && !isPrivate(r.originIp) ? r.originIp : firstPublic;
    if (!ip) return null;
    return h('div', { class: 'tb-stack' },
      h('dl', { class: 'tb-kv mh-kv' }, h('dt', { i18n: 'mh.origin' }), h('dd', { class: 'mono', text: ip })),
      h('div', { class: 'tb-row' }, h('a', { class: 'tb-btn ghost small', href: 'https://client.rdap.org/?type=ip&object=' + encodeURIComponent(ip), target: '_blank', rel: 'noopener noreferrer' }, icon('search', 15), h('span', { i18n: 'mh.lookup' }))),
      h('p', { class: 'tb-hint', i18n: 'mh.lookupHelp' }));
  }
  function linksCard(r) {
    if (!r.links || !r.links.length) return null;
    return h('section', { class: 'tb-panel tb-stack mh-card' }, h('h3', { i18n: 'mh.links' }), h('p', { class: 'tb-dim', i18n: 'mh.links.help' }),
      h('ul', { class: 'tb-list mh-findings' }, r.links.map(l => h('li', { class: 'mh-f-' + (l.level === 'ok' ? 'ok' : l.level) },
        h('a', { href: 'tools.html#link/' + encodeURIComponent(l.url.replace(/…$/, '')), text: l.site }), h('span', { class: 'tb-dim tb-small mono', text: '  ' + (l.url.length > 90 ? l.url.slice(0, 90) + '…' : l.url) })))));
  }
  function findingsCard(r) {
    const shown = r.findings.filter(x => x.level !== 'ok' || r.level === 'ok');
    if (!shown.length) return null;
    return h('section', { class: 'tb-panel tb-stack mh-card' }, h('h3', { i18n: 'mh.findings' }),
      h('ul', { class: 'tb-list mh-findings' }, shown.map(x => h('li', { class: 'mh-f-' + x.level, text: t('mh.f.' + x.code, { v: x.value || '' }) }))));
  }
  function labels() { const L = {}; for (const k of ['from', 'replyTo', 'returnPath', 'subject', 'date', 'path', 'findings']) L[k] = t('mh.r.' + k); for (const f of state.r.findings) L['f.' + f.code] = t('mh.f.' + f.code, { v: f.value || '' }); L.spf = 'SPF'; L.dkim = 'DKIM'; L.dmarc = 'DMARC'; return L; }

  function analyse() {
    const text = input.value;
    clear(out);
    if (!text.trim()) { state.r = null; return; }
    const r = state.r = parseHeaders(text);
    if (!r.valid) { out.append(h('p', { class: 'tb-note warn', i18n: 'mh.invalid' })); return; }
    out.append(h('p', { class: 'tb-note ' + r.level, role: r.level === 'bad' ? 'alert' : null, text: t('mh.v.' + r.level) }),
      h('div', { class: 'tb-cols mh-cols' }, whoCard(r), authCard(r)), pathCard(r), findingsCard(r), linksCard(r),
      h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost', type: 'button', onclick: () => copyText(reportText(r, labels())) }, icon('copy', 16), h('span', { i18n: 'mh.copy' }))));
  }

  root.append(
    h('p', { class: 'tb-dim', i18n: 'mh.why' }),
    h('section', { class: 'tb-panel tb-stack' },
      h('label', { class: 'tb-label', for: 'mhInput', i18n: 'mh.label' }), input,
      h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn', type: 'button', onclick: analyse }, icon('search', 16), h('span', { i18n: 'mh.analyse' })),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = EXAMPLE; analyse(); } }, icon('text', 15), h('span', { i18n: 'mh.example' })),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = ''; analyse(); input.focus(); } }, h('span', { i18n: 'mh.clear' }))),
      h('details', { class: 'tb-more' }, h('summary', { i18n: 'mh.howGet' }), h('div', null, h('ul', null, ['mh.get.gmail', 'mh.get.outlook', 'mh.get.yahoo', 'mh.get.phone'].map(k => h('li', { i18n: k })))))),
    out,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'mh.how' }), h('div', null, h('ul', null, ['mh.how1', 'mh.how2', 'mh.how3', 'mh.how4'].map(k => h('li', { i18n: k }))))));
  input.addEventListener('paste', () => setTimeout(analyse, 50));
  return { refresh() { if (state.r) analyse(); }, destroy() {} };
}
