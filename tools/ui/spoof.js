/* Outil : « Peut-on envoyer des e-mails au nom de mon domaine ? » : SPF, DKIM, DMARC lus par le serveur, expliqués simplement. */
import { analyzeDomain, extractDomain } from '../lib/domain-check.js';
import { fn, hasServer, ApiError } from '../lib/api.js';
import { t, fmt } from '../lib/i18n.js';
import { h, icon, clear, copyText } from '../lib/dom.js';

export const strings = {
  en: {
    'dm.why': 'Anyone can write your domain as the sender of an e-mail. Three public records tell mail services whether to trust it. This tool reads them and tells you what to fix.',
    'dm.label': 'Domain to check', 'dm.ph': 'example.com, or an e-mail address, or a website address', 'dm.check': 'Check', 'dm.checking': 'Reading the records...',
    'dm.sent': 'Only the domain name is sent to the toolbox server, which reads the public DNS records.',
    'dm.invalid': 'Type a domain name like example.com.', 'dm.unknown': 'This domain does not exist, or has no public record at all.',
    'dm.noServer': 'This check needs the server, which is not connected yet. Meanwhile, your e-mail provider or your domain registrar can show you the SPF, DKIM and DMARC records.',
    'dm.err.timeout': 'The DNS servers of this domain did not answer in time.', 'dm.err.network': 'The server could not be reached.', 'dm.err.quota': 'Too many checks in a short time. Try again in a few minutes.', 'dm.err.server': 'The check failed on the server side.',
    'dm.score': 'Protection score', 'dm.v.ok': 'Your domain is well protected against spoofing.', 'dm.v.warn': 'Your domain is partly protected: a forged e-mail can still get through.', 'dm.v.bad': 'Your domain is not protected: anyone can send e-mails in its name and they will look genuine.',
    'dm.card.spf': 'SPF: who may send', 'dm.card.dmarc': 'DMARC: what to do with the rest', 'dm.card.dkim': 'DKIM: the signature', 'dm.card.mx': 'Receiving e-mails',
    'dm.raw': 'Record as published', 'dm.rawNone': 'No record', 'dm.selectorsNote': 'Selectors tested: {list}',
    'dm.todo': 'What to do, in order', 'dm.todoNone': 'Nothing urgent. Keep an eye on the DMARC reports and renew the DKIM key from time to time.',
    'dm.todoHost': 'Record name (host)', 'dm.todoType': 'Type', 'dm.todoValue': 'Value', 'dm.copy': 'Copy the value', 'dm.copied': 'Value copied',
    'dm.todo.spf': 'Publish an SPF record', 'dm.todo.spf.text': 'It lists who may send e-mails for your domain and ends with "-all": everything else is refused.',
    'dm.todo.spf.generic': 'The provider is not recognised: this record allows only your own mail servers. If you also send through a newsletter or invoicing service, add its "include" before "-all" (your provider gives it).',
    'dm.todo.spf.parked': 'This domain does not receive e-mails: this record says it never sends any, which stops anyone from using it.',
    'dm.todo.spf.fix': 'Replace the current record with this one: the ending "-all" refuses senders not listed.',
    'dm.todo.dmarc': 'Publish a DMARC policy', 'dm.todo.dmarc.fromScratch': 'Start with this record. If you are not sure that all your senders (website, newsletter, invoicing tool) are in the SPF or sign with DKIM, publish it first with "p=none" for two to four weeks, read the reports sent to the address, then switch to "p=quarantine", then "p=reject".',
    'dm.todo.dmarc.toQuarantine': 'Your policy only watches. Move to "quarantine": forged e-mails go to spam. After a few weeks without problems in the reports, move to "reject".',
    'dm.todo.dmarc.toReject': 'Last step: "reject" refuses forged e-mails outright instead of sending them to spam.',
    'dm.todo.dmarc.parked': 'This domain does not receive e-mails: refuse everything that claims to come from it.',
    'dm.todo.dkim': 'Check that DKIM signing is on', 'dm.todo.dkim.text': 'No key was found under the usual names, which proves nothing. In the admin console of {provider}, check that DKIM is on. If it is not, enable it: the service gives you a record to publish (a selector and a long key). Then every e-mail carries a signature that cannot be forged.',
    'dm.todo.dkim.generic': 'No key was found under the usual names, which proves nothing. In the mail settings of your provider, check that DKIM is on. If it is not, enable it: the service gives you a record to publish (a selector and a long key). Then every e-mail carries a signature that cannot be forged.',
    'dm.adv': 'Advanced (optional)', 'dm.adv.help': 'Useful for larger organisations; not required for a good score.',
    'dm.copyAll': 'Copy the report', 'dm.how': 'How it works',
    'dm.how1': 'SPF lists the servers allowed to send e-mails for your domain.', 'dm.how2': 'DKIM adds a signature to each e-mail, which proves it was not altered and really comes from you.',
    'dm.how3': 'DMARC tells receiving services what to do when SPF and DKIM do not match: let through, send to spam or refuse, and where to send reports.',
    'dm.f.mx.none': 'The domain has no mail server: it does not receive e-mails.', 'dm.f.mx.provider': 'E-mails are received by {provider} ({hosts}).', 'dm.f.mx.unknownProvider': 'Mail servers: {hosts}.', 'dm.f.mx.foreign': 'E-mails are received by servers under another name ({hosts}): a hosting provider, or another part of the same organisation.',
    'dm.f.spf.none': 'No SPF record: any server may send e-mails in the name of this domain.', 'dm.f.spf.multiple': '{n} SPF records: mail services treat this as an error and ignore them all. Keep only one.',
    'dm.f.spf.providers': 'Senders allowed: {list}.', 'dm.f.spf.plusAll': 'The record ends with "+all": it allows everyone, which is the same as having none.', 'dm.f.spf.neutralAll': 'The record ends with "?all": it expresses no opinion about unknown senders, so they get through.',
    'dm.f.spf.softAll': 'Ends with "~all": unknown senders are flagged, not refused. Fine with a DMARC policy; "-all" is stricter.', 'dm.f.spf.hardAll': 'Ends with "-all": unknown senders are refused.', 'dm.f.spf.noAll': 'The record does not end with "all": unknown senders are not judged.', 'dm.f.spf.redirect': 'The record delegates to {target}.',
    'dm.f.spf.tooManyLookups': '{n} lookups in the record: the limit is 10, beyond it mail services give up and the SPF no longer protects. Remove unused "include" entries.', 'dm.f.spf.manyLookups': '{n} lookups out of the 10 allowed: little room left.',
    'dm.f.spf.ptr': 'Uses "ptr", which is slow and discouraged.', 'dm.f.spf.sendsWithoutMx': 'The domain sends e-mails without receiving any.', 'dm.f.spf.unknownTerms': 'Unknown terms in the record: {list}.',
    'dm.f.dmarc.none': 'No DMARC policy: mail services have no instruction for forged e-mails, so they let them through.', 'dm.f.dmarc.invalid': 'The DMARC record is invalid ({reason}): it is ignored.',
    'dm.f.dmarc.pNone': 'Policy "none": you only watch. Forged e-mails still get through.', 'dm.f.dmarc.pQuarantine': 'Policy "quarantine": forged e-mails go to spam.', 'dm.f.dmarc.pReject': 'Policy "reject": forged e-mails are refused.',
    'dm.f.dmarc.pct': 'The policy applies to {pct} % of e-mails only: the rest gets through.', 'dm.f.dmarc.noRua': 'No report address: you will not know who sends e-mails in your name.', 'dm.f.dmarc.rua': 'Reports are sent to {list}.',
    'dm.f.dmarc.spWeaker': 'Subdomains have a weaker policy ({sp}) than the domain ({p}): a forged e-mail from "anything.yourdomain" gets through.', 'dm.f.dmarc.strict': 'Strict alignment is on: the domain must match exactly.',
    'dm.f.dkim.none': 'No DKIM key found with the usual selectors. It cannot be checked from here: selectors are free. To be sure, open an e-mail you sent and read its headers with the "E-mail headers" tool.',
    'dm.f.dkim.found': 'Key found for selector "{selector}" ({bits} bits, {k}).', 'dm.f.dkim.shortKey': 'The key of selector "{selector}" is short ({bits} bits): it can be forged. Generate a 2048-bit key.',
    'dm.f.dkim.revoked': 'Selector "{selector}" is revoked (empty key).', 'dm.f.dkim.invalid': 'Selector "{selector}" has an unreadable record.', 'dm.f.dkim.testing': 'Selector "{selector}" is in test mode (t=y): failures are not penalised.', 'dm.f.dkim.allRevoked': 'All keys found are revoked.',
    'dm.f.adv.mtaSts': 'MTA-STS: present (incoming e-mails must be encrypted).', 'dm.f.adv.noMtaSts': 'MTA-STS: absent.', 'dm.f.adv.mtaStsNoPolicy': 'MTA-STS: the DNS record exists but the policy file cannot be read.',
    'dm.f.adv.tlsRpt': 'TLS-RPT: present (encryption failure reports).', 'dm.f.adv.noTlsRpt': 'TLS-RPT: absent.', 'dm.f.adv.bimi': 'BIMI: present (your logo next to your e-mails).', 'dm.f.adv.noBimi': 'BIMI: absent.',
    'dm.f.adv.caa': 'CAA: present, only listed authorities may issue certificates ({list}).', 'dm.f.adv.noCaa': 'CAA: absent, any authority may issue a certificate for this domain.', 'dm.f.adv.ns': 'Name servers: {list}.',
    'dm.f.mx.self': 'E-mails are received by servers of the domain itself ({hosts}): yours, or those your host runs under your name.', 'dm.f.mx.nullMx': 'The domain states that it receives no e-mail at all (null MX).',
    'dm.f.spf.lookupsOk': '{n} lookups out of the 10 allowed, counting those hidden inside each "include".', 'dm.f.spf.lookupsMin': 'At least {n} lookups out of the 10 allowed: those hidden inside the "include" entries could not be counted.',
    'dm.f.spf.manyLookupsMin': 'At least {n} lookups out of the 10 allowed, not counting those hidden inside the "include" entries: the limit is probably reached.',
    'dm.f.spf.lookupDetail': 'The costly entries: {list}. One "include" can hide several lookups.',
    'dm.f.spf.brokenInclude': 'These entries point to a name without an SPF record: {list}. Mail services treat the whole record as broken. Remove or fix them.',
    'dm.f.spf.voidLookups': '{n} lookups return nothing: beyond 2, mail services may reject the whole record.',
    'dm.f.spf.long': 'The record is long ({n} characters): past about 450, some mail services cannot read it in one answer. Remove what is no longer used.',
    'dm.f.dmarc.inherited': 'This name has no policy of its own: the one of {parent} applies to it.',
    'dm.f.dkim.notNeeded': 'Nothing to sign: the SPF record says this domain never sends e-mails.',
    'dm.f.adv.dnssec': 'DNSSEC: on, the answers of this domain are signed and cannot be forged on the way.', 'dm.f.adv.noDnssec': 'DNSSEC: off, the records of this domain are not signed.',
    'dm.todo.dmarc.mailbox': 'The reports go to {mailbox}: create this mailbox first, or replace it with an address you read.',
    'dm.shown': 'Checked under its technical name: {name}',
    'dm.where': 'Where do I add these records?', 'dm.where.intro': 'In the "DNS zone" of your domain, at the company where you bought it (the registrar) or where its name servers are. Add a record of type TXT with the name and the value given above. The change takes from a few minutes to a few hours to spread.',
    'dm.where.ovh': 'OVH: Web Cloud, Domain names, your domain, "DNS zone" tab, "Add an entry", TXT.', 'dm.where.gandi': 'Gandi: Domain, your domain, "DNS records", "Add", TXT.',
    'dm.where.cloudflare': 'Cloudflare: your site, DNS, Records, "Add record", TXT.', 'dm.where.godaddy': 'GoDaddy: My Products, DNS next to the domain, "Add New Record", TXT.',
    'dm.where.namecheap': 'Namecheap: Domain List, Manage, "Advanced DNS", "Add New Record", TXT Record.', 'dm.where.ionos': 'IONOS: Domains & SSL, your domain, DNS, "Add record", TXT.',
    'dm.where.name': 'For the name: most panels add the domain by themselves. For "_dmarc.example.com" type only "_dmarc"; for the domain itself type "@" or leave the field empty.',
    'dm.where.ns': 'Your name servers, to know where the zone is managed: {list}.'
  },
  fr: {
    'dm.why': 'N’importe qui peut écrire votre domaine comme expéditeur d’un e-mail. Trois enregistrements publics disent aux messageries s’il faut le croire. Cet outil les lit et vous dit quoi corriger.',
    'dm.label': 'Domaine à vérifier', 'dm.ph': 'exemple.com, ou une adresse e-mail, ou une adresse web', 'dm.check': 'Vérifier', 'dm.checking': 'Lecture des enregistrements...',
    'dm.sent': 'Seul le nom de domaine est envoyé au serveur de la boîte à outils, qui lit les enregistrements DNS publics.',
    'dm.invalid': 'Tapez un nom de domaine comme exemple.com.', 'dm.unknown': 'Ce domaine n’existe pas, ou n’a aucun enregistrement public.',
    'dm.noServer': 'Cette vérification a besoin du serveur, pas encore branché. En attendant, votre fournisseur de messagerie ou votre registrar peut vous montrer les enregistrements SPF, DKIM et DMARC.',
    'dm.err.timeout': 'Les serveurs DNS de ce domaine n’ont pas répondu à temps.', 'dm.err.network': 'Le serveur n’a pas pu être joint.', 'dm.err.quota': 'Trop de vérifications en peu de temps. Réessayez dans quelques minutes.', 'dm.err.server': 'La vérification a échoué côté serveur.',
    'dm.score': 'Score de protection', 'dm.v.ok': 'Votre domaine est bien protégé contre l’usurpation.', 'dm.v.warn': 'Votre domaine est protégé en partie : un e-mail contrefait peut encore passer.', 'dm.v.bad': 'Votre domaine n’est pas protégé : n’importe qui peut envoyer des e-mails en son nom, et ils auront l’air vrais.',
    'dm.card.spf': 'SPF : qui a le droit d’envoyer', 'dm.card.dmarc': 'DMARC : que faire du reste', 'dm.card.dkim': 'DKIM : la signature', 'dm.card.mx': 'Réception des e-mails',
    'dm.raw': 'Enregistrement tel que publié', 'dm.rawNone': 'Aucun enregistrement', 'dm.selectorsNote': 'Sélecteurs testés : {list}',
    'dm.todo': 'Ce qu’il faut faire, dans l’ordre', 'dm.todoNone': 'Rien d’urgent. Gardez un œil sur les rapports DMARC et renouvelez la clé DKIM de temps en temps.',
    'dm.todoHost': 'Nom de l’enregistrement (hôte)', 'dm.todoType': 'Type', 'dm.todoValue': 'Valeur', 'dm.copy': 'Copier la valeur', 'dm.copied': 'Valeur copiée',
    'dm.todo.spf': 'Publier un enregistrement SPF', 'dm.todo.spf.text': 'Il liste qui a le droit d’envoyer des e-mails pour votre domaine et finit par « -all » : tout le reste est refusé.',
    'dm.todo.spf.generic': 'Le fournisseur n’est pas reconnu : cet enregistrement n’autorise que vos propres serveurs de messagerie. Si vous envoyez aussi par un service de lettre d’information ou de facturation, ajoutez son « include » avant « -all » (votre fournisseur le donne).',
    'dm.todo.spf.parked': 'Ce domaine ne reçoit pas d’e-mails : cet enregistrement dit qu’il n’en envoie jamais, ce qui empêche quiconque de l’utiliser.',
    'dm.todo.spf.fix': 'Remplacez l’enregistrement actuel par celui-ci : la fin « -all » refuse les expéditeurs non listés.',
    'dm.todo.dmarc': 'Publier une politique DMARC', 'dm.todo.dmarc.fromScratch': 'Commencez par cet enregistrement. Si vous n’êtes pas sûr que tous vos expéditeurs (site web, lettre d’information, outil de facturation) sont dans le SPF ou signent en DKIM, publiez-le d’abord avec « p=none » pendant deux à quatre semaines, lisez les rapports envoyés à l’adresse, puis passez à « p=quarantine », puis « p=reject ».',
    'dm.todo.dmarc.toQuarantine': 'Votre politique ne fait que surveiller. Passez à « quarantine » : les e-mails contrefaits vont dans les indésirables. Après quelques semaines sans problème dans les rapports, passez à « reject ».',
    'dm.todo.dmarc.toReject': 'Dernière marche : « reject » refuse les e-mails contrefaits au lieu de les mettre dans les indésirables.',
    'dm.todo.dmarc.parked': 'Ce domaine ne reçoit pas d’e-mails : refusez tout ce qui prétend venir de lui.',
    'dm.todo.dkim': 'Vérifier que la signature DKIM est activée', 'dm.todo.dkim.text': 'Aucune clé n’a été trouvée sous les noms habituels, ce qui ne prouve rien. Dans la console d’administration de {provider}, vérifiez que DKIM est activé. S’il ne l’est pas, activez-le : le service vous donne un enregistrement à publier (un sélecteur et une longue clé). Ensuite chaque e-mail porte une signature infalsifiable.',
    'dm.todo.dkim.generic': 'Aucune clé n’a été trouvée sous les noms habituels, ce qui ne prouve rien. Dans les réglages de messagerie de votre fournisseur, vérifiez que DKIM est activé. S’il ne l’est pas, activez-le : le service vous donne un enregistrement à publier (un sélecteur et une longue clé). Ensuite chaque e-mail porte une signature infalsifiable.',
    'dm.adv': 'Avancé (facultatif)', 'dm.adv.help': 'Utile pour les grandes organisations ; pas nécessaire pour un bon score.',
    'dm.copyAll': 'Copier le bilan', 'dm.how': 'Comment ça marche',
    'dm.how1': 'SPF liste les serveurs autorisés à envoyer des e-mails pour votre domaine.', 'dm.how2': 'DKIM ajoute une signature à chaque e-mail, qui prouve qu’il n’a pas été modifié et qu’il vient bien de vous.',
    'dm.how3': 'DMARC dit aux messageries quoi faire quand SPF et DKIM ne collent pas : laisser passer, mettre en indésirable ou refuser, et où envoyer les rapports.',
    'dm.f.mx.none': 'Le domaine n’a pas de serveur de messagerie : il ne reçoit pas d’e-mails.', 'dm.f.mx.provider': 'Les e-mails sont reçus par {provider} ({hosts}).', 'dm.f.mx.unknownProvider': 'Serveurs de messagerie : {hosts}.', 'dm.f.mx.foreign': 'Les e-mails sont reçus par des serveurs qui portent un autre nom ({hosts}) : un hébergeur, ou une autre entité de la même organisation.',
    'dm.f.spf.none': 'Pas d’enregistrement SPF : n’importe quel serveur peut envoyer des e-mails au nom de ce domaine.', 'dm.f.spf.multiple': '{n} enregistrements SPF : les messageries y voient une erreur et les ignorent tous. N’en gardez qu’un.',
    'dm.f.spf.providers': 'Expéditeurs autorisés : {list}.', 'dm.f.spf.plusAll': 'L’enregistrement finit par « +all » : il autorise tout le monde, ce qui revient à ne pas en avoir.', 'dm.f.spf.neutralAll': 'L’enregistrement finit par « ?all » : il ne se prononce pas sur les expéditeurs inconnus, qui passent donc.',
    'dm.f.spf.softAll': 'Finit par « ~all » : les expéditeurs inconnus sont signalés, pas refusés. Correct avec une politique DMARC ; « -all » est plus strict.', 'dm.f.spf.hardAll': 'Finit par « -all » : les expéditeurs inconnus sont refusés.', 'dm.f.spf.noAll': 'L’enregistrement ne finit pas par « all » : les expéditeurs inconnus ne sont pas jugés.', 'dm.f.spf.redirect': 'L’enregistrement délègue à {target}.',
    'dm.f.spf.tooManyLookups': '{n} consultations dans l’enregistrement : la limite est 10, au-delà les messageries abandonnent et le SPF ne protège plus. Retirez les « include » inutilisés.', 'dm.f.spf.manyLookups': '{n} consultations sur les 10 permises : il reste peu de marge.',
    'dm.f.spf.ptr': 'Utilise « ptr », lent et déconseillé.', 'dm.f.spf.sendsWithoutMx': 'Le domaine envoie des e-mails sans en recevoir.', 'dm.f.spf.unknownTerms': 'Termes inconnus dans l’enregistrement : {list}.',
    'dm.f.dmarc.none': 'Pas de politique DMARC : les messageries n’ont aucune consigne pour les e-mails contrefaits, elles les laissent passer.', 'dm.f.dmarc.invalid': 'L’enregistrement DMARC est invalide ({reason}) : il est ignoré.',
    'dm.f.dmarc.pNone': 'Politique « none » : vous surveillez seulement. Les e-mails contrefaits passent toujours.', 'dm.f.dmarc.pQuarantine': 'Politique « quarantine » : les e-mails contrefaits vont dans les indésirables.', 'dm.f.dmarc.pReject': 'Politique « reject » : les e-mails contrefaits sont refusés.',
    'dm.f.dmarc.pct': 'La politique ne s’applique qu’à {pct} % des e-mails : le reste passe.', 'dm.f.dmarc.noRua': 'Pas d’adresse de rapport : vous ne saurez pas qui envoie des e-mails en votre nom.', 'dm.f.dmarc.rua': 'Les rapports sont envoyés à {list}.',
    'dm.f.dmarc.spWeaker': 'Les sous-domaines ont une politique plus faible ({sp}) que le domaine ({p}) : un e-mail contrefait depuis « nimportequoi.votredomaine » passe.', 'dm.f.dmarc.strict': 'L’alignement strict est activé : le domaine doit correspondre exactement.',
    'dm.f.dkim.none': 'Aucune clé DKIM trouvée avec les sélecteurs habituels. Ce n’est pas vérifiable d’ici : les sélecteurs sont libres. Pour en avoir le cœur net, ouvrez un e-mail que vous avez envoyé et lisez ses en-têtes avec l’outil « En-têtes d’e-mail ».',
    'dm.f.dkim.found': 'Clé trouvée pour le sélecteur « {selector} » ({bits} bits, {k}).', 'dm.f.dkim.shortKey': 'La clé du sélecteur « {selector} » est courte ({bits} bits) : elle peut être forgée. Générez une clé de 2048 bits.',
    'dm.f.dkim.revoked': 'Le sélecteur « {selector} » est révoqué (clé vide).', 'dm.f.dkim.invalid': 'Le sélecteur « {selector} » a un enregistrement illisible.', 'dm.f.dkim.testing': 'Le sélecteur « {selector} » est en mode test (t=y) : les échecs ne sont pas pénalisés.', 'dm.f.dkim.allRevoked': 'Toutes les clés trouvées sont révoquées.',
    'dm.f.adv.mtaSts': 'MTA-STS : présent (les e-mails entrants doivent être chiffrés).', 'dm.f.adv.noMtaSts': 'MTA-STS : absent.', 'dm.f.adv.mtaStsNoPolicy': 'MTA-STS : l’enregistrement DNS existe mais le fichier de politique est illisible.',
    'dm.f.adv.tlsRpt': 'TLS-RPT : présent (rapports d’échec de chiffrement).', 'dm.f.adv.noTlsRpt': 'TLS-RPT : absent.', 'dm.f.adv.bimi': 'BIMI : présent (votre logo à côté de vos e-mails).', 'dm.f.adv.noBimi': 'BIMI : absent.',
    'dm.f.adv.caa': 'CAA : présent, seules les autorités listées peuvent émettre des certificats ({list}).', 'dm.f.adv.noCaa': 'CAA : absent, n’importe quelle autorité peut émettre un certificat pour ce domaine.', 'dm.f.adv.ns': 'Serveurs de noms : {list}.',
    'dm.f.mx.self': 'Les e-mails sont reçus par des serveurs du domaine lui-même ({hosts}) : les vôtres, ou ceux que votre hébergeur fait tourner sous votre nom.', 'dm.f.mx.nullMx': 'Le domaine déclare qu’il ne reçoit aucun e-mail (MX nul).',
    'dm.f.spf.lookupsOk': '{n} consultations sur les 10 permises, en comptant celles cachées dans chaque « include ».', 'dm.f.spf.lookupsMin': 'Au moins {n} consultations sur les 10 permises : celles cachées dans les « include » n’ont pas pu être comptées.',
    'dm.f.spf.manyLookupsMin': 'Au moins {n} consultations sur les 10 permises, sans compter celles cachées dans les « include » : la limite est sans doute atteinte.',
    'dm.f.spf.lookupDetail': 'Les entrées qui coûtent le plus : {list}. Un seul « include » peut cacher plusieurs consultations.',
    'dm.f.spf.brokenInclude': 'Ces entrées renvoient à un nom sans enregistrement SPF : {list}. Les messageries considèrent alors tout l’enregistrement comme cassé. Retirez-les ou corrigez-les.',
    'dm.f.spf.voidLookups': '{n} consultations ne renvoient rien : au-delà de 2, les messageries peuvent rejeter tout l’enregistrement.',
    'dm.f.spf.long': 'L’enregistrement est long ({n} caractères) : au-delà de 450 environ, certaines messageries n’arrivent plus à le lire en une réponse. Retirez ce qui ne sert plus.',
    'dm.f.dmarc.inherited': 'Ce nom n’a pas de politique à lui : c’est celle de {parent} qui s’applique.',
    'dm.f.dkim.notNeeded': 'Rien à signer : l’enregistrement SPF dit que ce domaine n’envoie jamais d’e-mails.',
    'dm.f.adv.dnssec': 'DNSSEC : activé, les réponses de ce domaine sont signées et ne peuvent pas être falsifiées en chemin.', 'dm.f.adv.noDnssec': 'DNSSEC : absent, les enregistrements de ce domaine ne sont pas signés.',
    'dm.todo.dmarc.mailbox': 'Les rapports partent vers {mailbox} : créez d’abord cette boîte, ou mettez à la place une adresse que vous lisez.',
    'dm.shown': 'Vérifié sous son nom technique : {name}',
    'dm.where': 'Où ajouter ces enregistrements ?', 'dm.where.intro': 'Dans la « zone DNS » de votre domaine, chez la société où vous l’avez acheté (le registrar) ou chez celle qui gère ses serveurs de noms. Ajoutez un enregistrement de type TXT avec le nom et la valeur donnés ci-dessus. Le changement met de quelques minutes à quelques heures à se propager.',
    'dm.where.ovh': 'OVH : Web Cloud, Noms de domaine, votre domaine, onglet « Zone DNS », « Ajouter une entrée », TXT.', 'dm.where.gandi': 'Gandi : Nom de domaine, votre domaine, « Enregistrements DNS », « Ajouter », TXT.',
    'dm.where.cloudflare': 'Cloudflare : votre site, DNS, Records, « Add record », TXT.', 'dm.where.godaddy': 'GoDaddy : Mes produits, DNS à côté du domaine, « Ajouter un nouvel enregistrement », TXT.',
    'dm.where.namecheap': 'Namecheap : Domain List, Manage, « Advanced DNS », « Add New Record », TXT Record.', 'dm.where.ionos': 'IONOS : Domaines et SSL, votre domaine, DNS, « Ajouter un enregistrement », TXT.',
    'dm.where.name': 'Pour le nom : la plupart des panneaux ajoutent le domaine tout seuls. Pour « _dmarc.exemple.com » tapez seulement « _dmarc » ; pour le domaine lui-même tapez « @ » ou laissez le champ vide.',
    'dm.where.ns': 'Vos serveurs de noms, pour savoir où la zone est gérée : {list}.'
  }
};

const LEVEL_ICON = { ok: 'check', warn: 'alert', bad: 'alert', info: 'text' };
/* Nom tel que tapé quand il contient des accents (le DNS, lui, ne connaît que la forme xn--). */
function unicodeName(typed, domain) {
  let s = String(typed || '').trim().toLowerCase();
  if (s.includes('@')) s = s.split('@').pop();
  s = s.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].replace(/:\d+$/, '').replace(/^www\./, '').replace(/\.$/, '');
  return /[^\x00-\x7f]/.test(s) && s !== domain ? s : '';
}

export async function mount(root, params) {
  const state = { busy: false, result: null, error: null, domain: '' };
  const input = h('input', { class: 'tb-input', type: 'text', id: 'dmInput', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', i18nPh: 'dm.ph' });
  const out = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
  const checkBtn = h('button', { class: 'tb-btn', type: 'button', onclick: () => check() });

  async function check() {
    const domain = extractDomain(input.value);
    if (!domain) { state.error = 'invalid'; state.result = null; paint(); return; }
    if (state.busy) return;
    state.busy = true; state.error = null; state.result = null; state.domain = domain; state.typed = unicodeName(input.value, domain); paint();
    try {
      const r = await fn('outils/domaine', { domain }, 30000);
      state.result = analyzeDomain({ ...r, domain: r.domain || domain });
    } catch (e) { state.error = e instanceof ApiError ? e.code : 'server'; }
    state.busy = false; paint();
  }

  const findingEl = x => h('li', { class: 'dm-f dm-' + x.level }, icon(LEVEL_ICON[x.level] || 'text', 15), h('span', { text: t('dm.f.' + x.code, x.vars) }));
  const findingsEl = list => h('ul', { class: 'dm-findings' }, list.map(findingEl));
  const rawEl = (raw, label) => h('details', { class: 'dm-raw' }, h('summary', { text: label || t('dm.raw') }), raw ? h('pre', { class: 'tb-output dm-pre', text: raw }) : h('p', { class: 'tb-dim', i18n: 'dm.rawNone' }));
  const card = (key, status, body) => h('section', { class: 'tb-panel dm-card dm-' + status }, h('h3', { class: 'dm-title' }, h('span', { class: 'dm-dot dm-' + status }), h('span', { i18n: 'dm.card.' + key })), body);

  function todoEl(item, r) {
    const type = item.key === 'dkim' ? null : 'TXT';
    const expl = item.key === 'spf' ? (item.parked ? 'dm.todo.spf.parked' : item.generic ? 'dm.todo.spf.generic' : r.sections.spf.raw ? 'dm.todo.spf.fix' : 'dm.todo.spf.text')
      : item.key === 'dmarc' ? 'dm.todo.dmarc.' + (item.step || 'fromScratch')
      : (r.providerName ? 'dm.todo.dkim.text' : 'dm.todo.dkim.generic');
    return h('li', { class: 'dm-todo' },
      h('strong', { i18n: 'dm.todo.' + item.key }),
      h('p', { text: t(expl, { provider: r.providerName || '', next: item.vars && item.vars.next || '' }) }),
      item.vars && item.vars.mailbox ? h('p', { class: 'tb-hint', text: t('dm.todo.dmarc.mailbox', { mailbox: item.vars.mailbox }) }) : null,
      item.record ? h('dl', { class: 'tb-kv dm-rec' },
        h('dt', { i18n: 'dm.todoHost' }), h('dd', { class: 'mono', text: item.host }),
        h('dt', { i18n: 'dm.todoType' }), h('dd', { class: 'mono', text: type }),
        h('dt', { i18n: 'dm.todoValue' }), h('dd', null, h('pre', { class: 'tb-output dm-pre', text: item.record }), h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => copyText(item.record) }, icon('copy', 15), h('span', { i18n: 'dm.copy' })))) : null);
  }

  function report(r) {
    const lines = [t('tool.spoof.title') + ' : ' + r.domain, t('dm.score') + ' ' + r.score + '/100', t('dm.v.' + r.level), ''];
    for (const key of ['spf', 'dmarc', 'dkim', 'mx']) {
      lines.push(t('dm.card.' + key));
      for (const x of r.sections[key].findings) lines.push('  - ' + t('dm.f.' + x.code, x.vars));
    }
    if (r.todo.length) { lines.push('', t('dm.todo')); for (const it of r.todo) { lines.push('  ' + t('dm.todo.' + it.key)); if (it.record) lines.push('    ' + it.host + '  TXT  ' + it.record); } }
    return lines.join('\n');
  }

  function paint() {
    clear(out);
    checkBtn.disabled = state.busy || !hasServer();
    clear(checkBtn, icon(state.busy ? 'refresh' : 'search', 16), h('span', { i18n: state.busy ? 'dm.checking' : 'dm.check' }));
    if (!hasServer()) { out.append(h('p', { class: 'tb-note info', i18n: 'dm.noServer' })); return; }
    if (state.error) { out.append(h('p', { class: 'tb-note ' + (state.error === 'invalid' ? 'warn' : 'bad'), role: 'alert', text: t(state.error === 'invalid' ? 'dm.invalid' : 'dm.err.' + (['timeout', 'network', 'quota'].includes(state.error) ? state.error : 'server')) })); return; }
    const r = state.result;
    if (!r) return;
    if (r.unknownDomain) { out.append(h('p', { class: 'tb-note warn', text: t('dm.unknown') + ' (' + r.domain + ')' })); return; }
    const s = r.sections;
    const meter = h('div', { class: 'dm-meter' }, h('span'));
    meter.firstChild.style.width = r.score + '%';
    out.append(
      h('section', { class: 'tb-panel tb-stack' },
        h('div', { class: 'tb-verdict', 'data-level': r.level === 'ok' ? '4' : r.level === 'warn' ? '2' : '0' }, h('strong', { text: state.typed || r.domain }), h('span', { class: 'dm-score', text: t('dm.score') + ' ' + fmt(r.score) + '/100' })),
        state.typed ? h('p', { class: 'tb-hint mono', text: t('dm.shown', { name: r.domain }) }) : null,
        meter,
        h('p', { class: 'tb-note ' + r.level, role: r.level === 'bad' ? 'alert' : null, text: t('dm.v.' + r.level) }),
        h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => copyText(report(r)) }, icon('copy', 15), h('span', { i18n: 'dm.copyAll' })))),
      h('div', { class: 'dm-grid' },
        card('spf', s.spf.status, [findingsEl(s.spf.findings), rawEl(s.spf.raw)]),
        card('dmarc', s.dmarc.status, [findingsEl(s.dmarc.findings), rawEl(s.dmarc.raw)]),
        card('dkim', s.dkim.status, [findingsEl(s.dkim.findings), s.dkim.selectors.length ? rawEl(s.dkim.selectors.map(x => x.selector + ' : ' + x.raw).join('\n\n')) : (s.dkim.tested.length ? h('p', { class: 'tb-hint', text: t('dm.selectorsNote', { list: s.dkim.tested.join(', ') }) }) : null)]),
        card('mx', s.mx.status === 'info' ? 'info' : s.mx.status, [findingsEl(s.mx.findings), rawEl(s.mx.list.map(m => m.pref + ' ' + m.host).join('\n'))])),
      h('section', { class: 'tb-panel tb-stack dm-todos' }, h('h3', { i18n: 'dm.todo' }),
        r.todo.length ? h('ol', { class: 'dm-todolist' }, r.todo.map(it => todoEl(it, r))) : h('p', { class: 'tb-note ok', i18n: 'dm.todoNone' }),
        r.todo.some(it => it.record) ? h('details', { class: 'tb-more' }, h('summary', { i18n: 'dm.where' }), h('div', { class: 'tb-stack' },
          h('p', { i18n: 'dm.where.intro' }), h('p', { class: 'tb-hint', i18n: 'dm.where.name' }),
          s.advanced.ns.length ? h('p', { class: 'tb-hint', text: t('dm.where.ns', { list: s.advanced.ns.join(', ') }) }) : null,
          h('ul', null, ['ovh', 'gandi', 'cloudflare', 'godaddy', 'namecheap', 'ionos'].map(k => h('li', { i18n: 'dm.where.' + k }))))) : null),
      h('details', { class: 'tb-more' }, h('summary', { i18n: 'dm.adv' }), h('div', { class: 'tb-stack' }, h('p', { class: 'tb-hint', i18n: 'dm.adv.help' }), findingsEl(s.advanced.findings))));
  }

  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
  root.append(
    h('p', { class: 'tb-dim', i18n: 'dm.why' }),
    h('section', { class: 'tb-panel tb-stack' },
      h('label', { class: 'tb-label', for: 'dmInput', i18n: 'dm.label' }), input,
      h('div', { class: 'tb-row' }, checkBtn), h('p', { class: 'tb-hint', i18n: 'dm.sent' })),
    out,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'dm.how' }), h('div', null, h('ul', null, ['dm.how1', 'dm.how2', 'dm.how3'].map(k => h('li', { i18n: k }))))));
  paint();
  if (params) { const d = extractDomain(decodeURIComponent(params)); if (d) { input.value = d; check(); } }
  return { refresh: paint, destroy() {} };
}
