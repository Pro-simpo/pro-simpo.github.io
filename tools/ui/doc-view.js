/* Partie « documents » de l'outil photo : constats, aperçu du contenu, copie nettoyée. */
import { cleanDocument, imageBytes, inspectDocument, META_SENSITIVE } from '../lib/docmeta.js';
import { t, tn, fmt, getLang } from '../lib/i18n.js';
import { h, icon, clear, saveBlob } from '../lib/dom.js';

export const strings = {
  en: {
    'dc.format.pdf': 'PDF document', 'dc.format.docx': 'Word document', 'dc.format.xlsx': 'Excel workbook', 'dc.format.pptx': 'PowerPoint presentation',
    'dc.format.odt': 'LibreOffice text', 'dc.format.ods': 'LibreOffice spreadsheet', 'dc.format.odp': 'LibreOffice presentation',
    'dc.pages.one': '{n} page', 'dc.pages.other': '{n} pages', 'dc.words.one': '{n} word', 'dc.words.other': '{n} words',
    'dc.sheets.one': '{n} sheet', 'dc.sheets.other': '{n} sheets', 'dc.slides.one': '{n} slide', 'dc.slides.other': '{n} slides',
    'dc.v.bad': 'This document reveals sensitive information.', 'dc.v.warn': 'This document contains some hidden data.', 'dc.v.ok': 'No hidden data found in this document.',
    'dc.f.people': 'Names of people', 'dc.f.peopleHelp': 'Author, last editor, reviewers: anyone who receives the file can read them.',
    'dc.f.org': 'Organisation', 'dc.f.date': 'Dates', 'dc.f.dateCreated': 'created', 'dc.f.dateModified': 'modified', 'dc.f.datePrinted': 'printed',
    'dc.f.work': 'Work history', 'dc.f.workHelp': 'Number of saved versions and total editing time.', 'dc.f.revisions': '{n} saved versions', 'dc.f.editTime': '{n} of editing',
    'dc.f.software': 'Software used', 'dc.f.template': 'Template used', 'dc.f.comment': 'Title, subject, keywords', 'dc.f.ids': 'Internal identifiers',
    'dc.f.idsHelp': 'They can link this file to other versions or files from the same author.',
    'dc.f.custom': 'Custom properties', 'dc.f.customHelp': 'Extra fields added by a company or a tool, often with client or project names.',
    'dc.f.comments': 'Comments', 'dc.f.commentsHelp': 'Comments stay in the file even when they are hidden on screen.',
    'dc.f.tracked': 'Tracked changes', 'dc.f.trackedHelp': 'Deleted text is still stored in the file and can be shown again by the reader.',
    'dc.f.trackedValue': '{n} changes, including deleted text', 'dc.f.hiddenText': 'Hidden text', 'dc.f.hiddenTextHelp': 'Text formatted as "hidden": invisible on screen, present in the file.',
    'dc.f.hiddenSheets': 'Hidden sheets', 'dc.f.hiddenRows': 'Hidden rows', 'dc.f.hiddenCols': 'Hidden columns', 'dc.f.hiddenHelp': 'Hidden, not deleted: a right-click shows them again.', 'dc.f.veryHidden': 'very hidden',
    'dc.f.veryHiddenHelp': 'Hidden, not deleted. A "very hidden" sheet does not appear in the right-click menu: it can only be shown again from the macro editor.',
    'dc.f.attachmentsHelp': 'These files travel inside the PDF and stay in the cleaned copy: remove them with your PDF software.',
    'dc.f.hiddenSlides': 'Hidden slides', 'dc.f.notes': 'Speaker notes', 'dc.f.notesHelp': 'Not shown during the presentation, but stored in the file.',
    'dc.f.headers': 'Headers and footers', 'dc.f.footnotes': 'Footnotes and endnotes',
    'dc.f.thumbnail': 'Preview image', 'dc.f.thumbnailHelp': 'A picture of the first page is stored in the file, even if the page changed since.',
    'dc.f.annotations': 'Sticky notes and comments', 'dc.f.annotationsHelp': 'PDF annotations often carry the name of their author.',
    'dc.f.danger': 'Active content', 'dc.f.dangerHelp': 'This file contains scripts or actions that run on opening. Be careful with files like this.',
    'dc.f.macros': 'Macros', 'dc.f.macrosHelp': 'The file contains program code (VBA). Only open it if you trust the sender.',
    'dc.f.attachments': 'Embedded files', 'dc.f.layers': 'Optional layers', 'dc.f.layersHelp': 'Some content can be hidden in layers switched off by default.',
    'dc.f.form': 'Form fields', 'dc.f.externalLinks': 'Links to other workbooks', 'dc.f.encrypted': 'Encrypted file', 'dc.f.encryptedHelp': 'Protected by a password: hidden data cannot be read or cleaned here.',
    'dc.f.signed': 'Digital signature', 'dc.f.signedHelp': 'Cleaning the file would break the signature, so it is not offered.',
    'dc.f.unreadable': 'Data stored in compressed form', 'dc.f.unreadableHelp': 'This PDF stores its properties in a compressed block that this tool cannot read or clean. Use "Save as" in a PDF application to produce a clean copy.',
    'dc.n': '{n} items', 'dc.count.one': '{n}', 'dc.count.other': '{n}',
    'dc.search': 'Search in the content', 'dc.searchPh': 'A name, a number, a word...', 'dc.searchNone': 'Not found in what is displayed.', 'dc.searchCount.one': '{n} passage found', 'dc.searchCount.other': '{n} passages found',
    'dc.show': 'Show the content', 'dc.hide': 'Hide the content', 'dc.openTab': 'Open in a new tab',
    'dc.clean': 'Download the cleaned copy', 'dc.cleaned': 'Cleaned copy ready: {list}. Checked: no identifying property is left.',
    'dc.cleanedKeep': 'The content is unchanged. Comments, tracked changes and hidden text are part of the content: to remove them, accept all changes and delete the comments in your application, then clean the file again.',
    'dc.cleanFail': 'The cleaned copy could not be checked. Do not rely on it.', 'dc.nothing': 'Nothing to remove: this file is already clean.',
    'dc.noClean': 'No cleaned copy for this file ({reason}).',
    'dc.r.core': 'properties', 'dc.r.app': 'application details', 'dc.r.custom': 'custom properties', 'dc.r.thumbnail': 'preview image', 'dc.r.rsids': 'internal identifiers', 'dc.r.meta': 'properties', 'dc.r.pdf': 'PDF properties',
    'dc.invisible': 'What stays invisible on screen', 'dc.inv.deleted': 'Deleted text (tracked changes)', 'dc.inv.hidden': 'Hidden text', 'dc.inv.comments': 'Comments',
    'dc.inv.headers': 'Headers and footers', 'dc.inv.footnotes': 'Notes', 'dc.inv.notes': 'Speaker notes', 'dc.inv.hiddenSheets': 'Hidden sheets', 'dc.inv.hiddenRowsCols': 'Hidden rows and columns',
    'dc.inv.hiddenRowsColsText': '{rows} and {cols} hidden: they are marked in the preview.', 'dc.rows.one': '{n} row', 'dc.rows.other': '{n} rows', 'dc.cols.one': '{n} column', 'dc.cols.other': '{n} columns', 'dc.inv.hiddenSlides': 'Hidden slides', 'dc.inv.customProps': 'Custom properties',
    'dc.header': 'Header', 'dc.footer': 'Footer', 'dc.slide': 'Slide {n}', 'dc.hiddenBadge': 'hidden', 'dc.veryHidden': 'very hidden', 'dc.notesLabel': 'Notes',
    'dc.cell.row': '#', 'dc.truncated': 'Preview limited to the first 400 rows and 60 columns.', 'dc.empty': 'No readable text in this file.',
    'dc.images': 'Images stored in the file', 'dc.images.one': '{n} image', 'dc.images.other': '{n} images', 'dc.pdfNote': 'The document is displayed by your browser, on this page only.',
    'dc.details': 'All the properties found', 'dc.pageBreak': 'page break', 'dc.deletedMark': 'deleted', 'dc.insertedMark': 'added', 'dc.hiddenMark': 'hidden',
    'dc.tooBig': 'This document is too large (over {n} MB).', 'dc.min': '{n} min', 'dc.hours': '{h} h {m} min',
    'dc.how2': 'For documents, it reads the properties (author, company, dates, software, revisions), the comments, the tracked changes, the hidden text, sheets, rows, columns and slides, the speaker notes and the preview image.',
    'dc.how3': 'The cleaned copy of a document keeps its content: only the properties, the preview image and the internal identifiers are removed. For a PDF, the fields are blanked in place, so the file keeps its exact size.'
  },
  fr: {
    'dc.format.pdf': 'Document PDF', 'dc.format.docx': 'Document Word', 'dc.format.xlsx': 'Classeur Excel', 'dc.format.pptx': 'Présentation PowerPoint',
    'dc.format.odt': 'Texte LibreOffice', 'dc.format.ods': 'Classeur LibreOffice', 'dc.format.odp': 'Présentation LibreOffice',
    'dc.pages.one': '{n} page', 'dc.pages.other': '{n} pages', 'dc.words.one': '{n} mot', 'dc.words.other': '{n} mots',
    'dc.sheets.one': '{n} feuille', 'dc.sheets.other': '{n} feuilles', 'dc.slides.one': '{n} diapositive', 'dc.slides.other': '{n} diapositives',
    'dc.v.bad': 'Ce document révèle des informations sensibles.', 'dc.v.warn': 'Ce document contient quelques données cachées.', 'dc.v.ok': 'Aucune donnée cachée trouvée dans ce document.',
    'dc.f.people': 'Noms de personnes', 'dc.f.peopleHelp': 'Auteur, dernier modificateur, relecteurs : quiconque reçoit le fichier peut les lire.',
    'dc.f.org': 'Organisation', 'dc.f.date': 'Dates', 'dc.f.dateCreated': 'créé', 'dc.f.dateModified': 'modifié', 'dc.f.datePrinted': 'imprimé',
    'dc.f.work': 'Historique du travail', 'dc.f.workHelp': 'Nombre de versions enregistrées et temps total de modification.', 'dc.f.revisions': '{n} versions enregistrées', 'dc.f.editTime': '{n} de modification',
    'dc.f.software': 'Logiciel utilisé', 'dc.f.template': 'Modèle utilisé', 'dc.f.comment': 'Titre, sujet, mots-clés', 'dc.f.ids': 'Identifiants internes',
    'dc.f.idsHelp': 'Ils peuvent relier ce fichier à d’autres versions ou à d’autres fichiers du même auteur.',
    'dc.f.custom': 'Propriétés personnalisées', 'dc.f.customHelp': 'Champs ajoutés par une entreprise ou un outil, souvent avec des noms de clients ou de projets.',
    'dc.f.comments': 'Commentaires', 'dc.f.commentsHelp': 'Les commentaires restent dans le fichier même quand ils sont masqués à l’écran.',
    'dc.f.tracked': 'Modifications suivies', 'dc.f.trackedHelp': 'Le texte supprimé est encore rangé dans le fichier et le lecteur peut le réafficher.',
    'dc.f.trackedValue': '{n} modifications, dont du texte supprimé', 'dc.f.hiddenText': 'Texte masqué', 'dc.f.hiddenTextHelp': 'Texte mis en forme « masqué » : invisible à l’écran, présent dans le fichier.',
    'dc.f.hiddenSheets': 'Feuilles masquées', 'dc.f.hiddenRows': 'Lignes masquées', 'dc.f.hiddenCols': 'Colonnes masquées', 'dc.f.hiddenHelp': 'Masquées, pas supprimées : un clic droit les réaffiche.', 'dc.f.veryHidden': 'très masquée',
    'dc.f.veryHiddenHelp': 'Masquées, pas supprimées. Une feuille « très masquée » n’apparaît pas dans le menu du clic droit : seul l’éditeur de macros peut la réafficher.',
    'dc.f.attachmentsHelp': 'Ces fichiers voyagent dans le PDF et restent dans la copie nettoyée : retirez-les avec votre logiciel PDF.',
    'dc.f.hiddenSlides': 'Diapositives masquées', 'dc.f.notes': 'Notes du présentateur', 'dc.f.notesHelp': 'Pas montrées pendant la présentation, mais rangées dans le fichier.',
    'dc.f.headers': 'En-têtes et pieds de page', 'dc.f.footnotes': 'Notes de bas de page et de fin',
    'dc.f.thumbnail': 'Image d’aperçu', 'dc.f.thumbnailHelp': 'Une image de la première page est rangée dans le fichier, même si la page a changé depuis.',
    'dc.f.annotations': 'Notes et commentaires', 'dc.f.annotationsHelp': 'Les annotations d’un PDF portent souvent le nom de leur auteur.',
    'dc.f.danger': 'Contenu actif', 'dc.f.dangerHelp': 'Ce fichier contient des scripts ou des actions lancés à l’ouverture. Méfiance avec ce genre de fichier.',
    'dc.f.macros': 'Macros', 'dc.f.macrosHelp': 'Le fichier contient du code (VBA). Ne l’ouvrez que si vous faites confiance à l’expéditeur.',
    'dc.f.attachments': 'Fichiers intégrés', 'dc.f.layers': 'Calques optionnels', 'dc.f.layersHelp': 'Du contenu peut être caché dans des calques désactivés par défaut.',
    'dc.f.form': 'Champs de formulaire', 'dc.f.externalLinks': 'Liens vers d’autres classeurs', 'dc.f.encrypted': 'Fichier chiffré', 'dc.f.encryptedHelp': 'Protégé par mot de passe : les données cachées ne peuvent être ni lues ni nettoyées ici.',
    'dc.f.signed': 'Signature numérique', 'dc.f.signedHelp': 'Nettoyer le fichier casserait la signature, donc ce n’est pas proposé.',
    'dc.f.unreadable': 'Données rangées sous forme compressée', 'dc.f.unreadableHelp': 'Ce PDF range ses propriétés dans un bloc compressé que cet outil ne peut ni lire ni nettoyer. Utilisez « Enregistrer sous » dans un logiciel PDF pour obtenir une copie propre.',
    'dc.n': '{n} éléments', 'dc.count.one': '{n}', 'dc.count.other': '{n}',
    'dc.search': 'Chercher dans le contenu', 'dc.searchPh': 'Un nom, un numéro, un mot...', 'dc.searchNone': 'Introuvable dans ce qui est affiché.', 'dc.searchCount.one': '{n} passage trouvé', 'dc.searchCount.other': '{n} passages trouvés',
    'dc.show': 'Afficher le contenu', 'dc.hide': 'Masquer le contenu', 'dc.openTab': 'Ouvrir dans un nouvel onglet',
    'dc.clean': 'Télécharger la copie nettoyée', 'dc.cleaned': 'Copie nettoyée prête : {list}. Vérifié : il ne reste aucune propriété identifiante.',
    'dc.cleanedKeep': 'Le contenu est inchangé. Les commentaires, les modifications suivies et le texte masqué font partie du contenu : pour les retirer, acceptez toutes les modifications et supprimez les commentaires dans votre logiciel, puis nettoyez à nouveau le fichier.',
    'dc.cleanFail': 'La copie nettoyée n’a pas pu être vérifiée. Ne vous y fiez pas.', 'dc.nothing': 'Rien à retirer : ce fichier est déjà propre.',
    'dc.noClean': 'Pas de copie nettoyée pour ce fichier ({reason}).',
    'dc.r.core': 'propriétés', 'dc.r.app': 'détails du logiciel', 'dc.r.custom': 'propriétés personnalisées', 'dc.r.thumbnail': 'image d’aperçu', 'dc.r.rsids': 'identifiants internes', 'dc.r.meta': 'propriétés', 'dc.r.pdf': 'propriétés du PDF',
    'dc.invisible': 'Ce qui reste invisible à l’écran', 'dc.inv.deleted': 'Texte supprimé (modifications suivies)', 'dc.inv.hidden': 'Texte masqué', 'dc.inv.comments': 'Commentaires',
    'dc.inv.headers': 'En-têtes et pieds de page', 'dc.inv.footnotes': 'Notes', 'dc.inv.notes': 'Notes du présentateur', 'dc.inv.hiddenSheets': 'Feuilles masquées', 'dc.inv.hiddenRowsCols': 'Lignes et colonnes masquées',
    'dc.inv.hiddenRowsColsText': '{rows} et {cols} masquées : elles sont marquées dans l’aperçu.', 'dc.rows.one': '{n} ligne', 'dc.rows.other': '{n} lignes', 'dc.cols.one': '{n} colonne', 'dc.cols.other': '{n} colonnes', 'dc.inv.hiddenSlides': 'Diapositives masquées', 'dc.inv.customProps': 'Propriétés personnalisées',
    'dc.header': 'En-tête', 'dc.footer': 'Pied de page', 'dc.slide': 'Diapositive {n}', 'dc.hiddenBadge': 'masquée', 'dc.veryHidden': 'très masquée', 'dc.notesLabel': 'Notes',
    'dc.cell.row': '#', 'dc.truncated': 'Aperçu limité aux 400 premières lignes et 60 premières colonnes.', 'dc.empty': 'Aucun texte lisible dans ce fichier.',
    'dc.images': 'Images rangées dans le fichier', 'dc.images.one': '{n} image', 'dc.images.other': '{n} images', 'dc.pdfNote': 'Le document est affiché par votre navigateur, dans cette page seulement.',
    'dc.details': 'Toutes les propriétés trouvées', 'dc.pageBreak': 'saut de page', 'dc.deletedMark': 'supprimé', 'dc.insertedMark': 'ajouté', 'dc.hiddenMark': 'masqué',
    'dc.tooBig': 'Ce document est trop lourd (plus de {n} Mo).', 'dc.min': '{n} min', 'dc.hours': '{h} h {m} min',
    'dc.how2': 'Pour les documents, il lit les propriétés (auteur, société, dates, logiciel, révisions), les commentaires, les modifications suivies, le texte masqué, les feuilles, lignes, colonnes et diapositives masquées, les notes du présentateur et l’image d’aperçu.',
    'dc.how3': 'La copie nettoyée d’un document garde son contenu : seuls les propriétés, l’image d’aperçu et les identifiants internes sont retirés. Pour un PDF, les champs sont effacés sur place, le fichier garde exactement sa taille.'
  }
};

export const DOC_ACCEPT = '.pdf,.docx,.xlsx,.pptx,.docm,.xlsm,.pptm,.dotx,.dotm,.xltx,.xltm,.potx,.ppsx,.odt,.ods,.odp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.oasis.opendocument.text,application/vnd.oasis.opendocument.spreadsheet,application/vnd.oasis.opendocument.presentation';
export const DOC_MAX_BYTES = 50 * 1024 * 1024;
const MIME = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet', odp: 'application/vnd.oasis.opendocument.presentation' };

export { inspectDocument, cleanDocument };

const joinSet = a => [...new Set(a.filter(Boolean))].join(' · ');
function minutes(n) { n = Math.round(n); return n >= 60 ? t('dc.hours', { h: fmt(Math.floor(n / 60)), m: fmt(n % 60) }) : t('dc.min', { n: fmt(n) }); }
const hid = (r, type) => r.hidden.find(x => x.type === type);
const short = (s, n = 240) => (s.length > n ? s.slice(0, n) + '…' : s);

/** Constats lisibles : { level, title, value, help, helpText } */
export function docFindings(r) {
  const out = [], m = r.meta;
  const push = (level, title, value, help, helpText) => out.push({ level, title, value, help, helpText });
  const people = [m.author, m.lastModifiedBy, m.printedBy, ...((hid(r, 'authors') || {}).items || [])];
  if (people.some(Boolean)) push('bad', 'dc.f.people', joinSet(people), 'dc.f.peopleHelp');
  if (m.company || m.manager) push('bad', 'dc.f.org', joinSet([m.company, m.manager]));
  if (hid(r, 'customProps')) push('bad', 'dc.f.custom', hid(r, 'customProps').items.map(s => short(s, 120)).join(' · '), 'dc.f.customHelp');
  if (hid(r, 'comments')) push('bad', 'dc.f.comments', tn('dc.count', hid(r, 'comments').count) + ' · ' + joinSet(hid(r, 'comments').items.map(c => c.author)), 'dc.f.commentsHelp');
  if (hid(r, 'tracked')) push('bad', 'dc.f.tracked', t('dc.f.trackedValue', { n: fmt(hid(r, 'tracked').count) }), 'dc.f.trackedHelp');
  if (hid(r, 'hiddenText')) push('bad', 'dc.f.hiddenText', short(hid(r, 'hiddenText').items.join(' · ')), 'dc.f.hiddenTextHelp');
  if (hid(r, 'hiddenSheets')) { const very = hid(r, 'hiddenSheets').veryHidden || []; push('bad', 'dc.f.hiddenSheets', hid(r, 'hiddenSheets').items.map(n => n + (very.includes(n) ? ' (' + t('dc.f.veryHidden') + ')' : '')).join(' · '), very.length ? 'dc.f.veryHiddenHelp' : 'dc.f.hiddenHelp'); }
  if (hid(r, 'hiddenRows')) push('bad', 'dc.f.hiddenRows', fmt(hid(r, 'hiddenRows').count), 'dc.f.hiddenHelp');
  if (hid(r, 'hiddenCols')) push('bad', 'dc.f.hiddenCols', fmt(hid(r, 'hiddenCols').count), 'dc.f.hiddenHelp');
  if (hid(r, 'hiddenSlides')) push('bad', 'dc.f.hiddenSlides', hid(r, 'hiddenSlides').items.map(n => '#' + n).join(' · '), 'dc.f.hiddenHelp');
  if (hid(r, 'notes')) push('bad', 'dc.f.notes', short(hid(r, 'notes').items.join(' · ')), 'dc.f.notesHelp');
  if (hid(r, 'annotations')) push('bad', 'dc.f.annotations', fmt(hid(r, 'annotations').count) + ((hid(r, 'annotations').items || []).length ? ' · ' + joinSet(hid(r, 'annotations').items) : ''), 'dc.f.annotationsHelp');
  if (hid(r, 'javascript') || hid(r, 'launch') || hid(r, 'autoAction')) push('bad', 'dc.f.danger', ['javascript', 'launch', 'autoAction'].filter(k => hid(r, k)).map(k => ({ javascript: 'JavaScript', launch: 'Launch', autoAction: 'OpenAction' })[k]).join(' · '), 'dc.f.dangerHelp');
  if (hid(r, 'macros')) push('bad', 'dc.f.macros', 'VBA', 'dc.f.macrosHelp');
  const niceDate = v => String(v).replace(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/, (s, d, hm, z) => `${d} ${hm}` + (z === 'Z' ? ' (UTC)' : z ? ` (UTC${z})` : ''));
  const dates = [['dc.f.dateCreated', m.created], ['dc.f.dateModified', m.modified], ['dc.f.datePrinted', m.printed]].filter(x => x[1]);
  if (dates.length) push('warn', 'dc.f.date', dates.map(([k, v]) => t(k) + ' ' + niceDate(v)).join(' · '));
  const work = [m.revision ? t('dc.f.revisions', { n: fmt(+m.revision || m.revision) }) : '', m.editingMinutes ? t('dc.f.editTime', { n: minutes(m.editingMinutes) }) : ''].filter(Boolean);
  if (work.length) push('warn', 'dc.f.work', work.join(' · '), 'dc.f.workHelp');
  const soft = joinSet([m.application && (m.application + (m.appVersion ? ' ' + m.appVersion : '')), m.creator, m.creatorTool, m.producer]);
  if (soft) push('warn', 'dc.f.software', soft);
  if (m.template) push('warn', 'dc.f.template', m.template);
  const words = joinSet([m.title, m.subject, m.keywords, m.description, m.category, m.status, m.rights, m.comments, m.position]);
  if (words) push('warn', 'dc.f.comment', short(words));
  const ids = joinSet([m.documentId, m.instanceId, m.originalDocumentId, m.identifier, hid(r, 'rsids') ? 'rsid ×' + fmt(hid(r, 'rsids').count) : '']);
  if (ids) push('warn', 'dc.f.ids', short(ids, 160), 'dc.f.idsHelp');
  if (hid(r, 'thumbnail')) push('warn', 'dc.f.thumbnail', '', 'dc.f.thumbnailHelp');
  if (hid(r, 'headers')) push('warn', 'dc.f.headers', short(hid(r, 'headers').items.map(x => x.text).join(' · ')));
  if (hid(r, 'footnotes')) push('warn', 'dc.f.footnotes', fmt(hid(r, 'footnotes').count));
  if (hid(r, 'attachments')) push('warn', 'dc.f.attachments', fmt(hid(r, 'attachments').count) + ((hid(r, 'attachments').items || []).length ? ' · ' + short(hid(r, 'attachments').items.join(' · '), 200) : ''), 'dc.f.attachmentsHelp');
  if (hid(r, 'layers')) push('warn', 'dc.f.layers', '', 'dc.f.layersHelp');
  if (hid(r, 'form')) push('warn', 'dc.f.form', '');
  if (hid(r, 'externalLinks')) push('warn', 'dc.f.externalLinks', '');
  if (hid(r, 'encrypted')) push('warn', 'dc.f.encrypted', '', 'dc.f.encryptedHelp');
  if (hid(r, 'signed')) push('warn', 'dc.f.signed', '', 'dc.f.signedHelp');
  if (hid(r, 'objstm') || hid(r, 'xmpCompressed')) push('warn', 'dc.f.unreadable', '', 'dc.f.unreadableHelp');
  return out;
}

export function docAllFields(r) {
  const rows = Object.entries(r.meta).map(([k, v]) => [k, String(v)]);
  for (const [k, v] of Object.entries(r.stats)) rows.push(['stats · ' + k, String(v)]);
  for (const x of r.hidden) rows.push(['[' + x.type + ']', x.count !== undefined ? String(x.count) : x.size ? fmt(x.size) + ' o' : '✓']);
  return rows;
}

function statsLine(r) {
  const s = r.stats, parts = [t('dc.format.' + r.format)];
  if (s.pages) parts.push(tn('dc.pages', s.pages));
  if (s.sheets) parts.push(tn('dc.sheets', s.sheets));
  if (s.slides) parts.push(tn('dc.slides', s.slides));
  if (s.words) parts.push(tn('dc.words', s.words));
  return parts;
}

/* ---------- aperçu du contenu, mis en forme comme dans le logiciel ----------
   La politique de sécurité de la page interdit les attributs style= : toutes les mises en forme passent par el.style (CSSOM). */
const css = (el, st) => { for (const [k, v] of Object.entries(st)) if (v !== undefined && v !== null && v !== '' && v !== false) el.style[k] = v; return el; };
const pt = v => (Math.round(v * 100) / 100) + 'pt';
const FONT_FALLBACK = { serif: 'Georgia, "Times New Roman", serif', sans: 'Calibri, Carlito, "Segoe UI", Arial, sans-serif', mono: '"Courier New", monospace' };
function fontStack(name) {
  if (!name) return undefined;
  const fb = /courier|consolas|mono/i.test(name) ? FONT_FALLBACK.mono : /times|georgia|garamond|cambria|book|serif|liberation serif/i.test(name) ? FONT_FALLBACK.serif : FONT_FALLBACK.sans;
  return '"' + name.replace(/"/g, '') + '", ' + fb;
}
const hasText = runs => (runs || []).some(r => (r.text && r.text.trim()) || r.img);

function runEl(r, ctx) {
  if (r.img) {
    const img = h('img', { class: 'dc-img', alt: '', loading: 'lazy' });
    css(img, { width: r.img.wPt ? pt(r.img.wPt) : undefined, height: r.img.hPt ? pt(r.img.hPt) : undefined });
    ctx.img(r.img).then(u => { if (u) img.src = u; else img.remove(); });
    return img;
  }
  if (r.footnote) return h('sup', { class: 'dc-fnref', text: '[' + ctx.fnNum(r.footnote) + ']' });
  const parts = [];
  String(r.text || '').split('\n').forEach((seg, i) => { if (i) parts.push(h('br')); if (seg) parts.push(document.createTextNode(seg)); });
  const tag = r.del ? 'del' : r.ins ? 'ins' : r.hidden ? 'mark' : 'span';
  const el = h(tag, { class: r.del ? 'dc-del' : r.ins ? 'dc-ins' : r.hidden ? 'dc-hidden' : undefined, title: r.del && typeof r.del === 'string' ? r.del : r.ins && typeof r.ins === 'string' ? r.ins : r.hidden ? t('dc.hiddenMark') : undefined }, parts);
  const deco = [r.u ? 'underline' : '', r.strike ? 'line-through' : ''].filter(Boolean).join(' ');
  css(el, {
    fontWeight: r.b ? '700' : undefined, fontStyle: r.i ? 'italic' : undefined, textDecoration: deco || undefined,
    color: r.color, backgroundColor: r.bg, fontSize: r.size ? pt(r.size) : undefined, fontFamily: fontStack(r.font),
    verticalAlign: r.sup ? 'super' : r.sub ? 'sub' : undefined, textTransform: r.caps ? 'uppercase' : undefined
  });
  if ((r.sup || r.sub) && !r.size) el.style.fontSize = '0.7em';
  return el;
}
const H_SIZE = { 0: 26, 1: 16, 2: 13, 3: 12, 4: 11 };
function paraEl(b, ctx) {
  const s = b.style || {};
  const tag = b.kind === 'h' ? (b.level <= 1 ? 'h2' : b.level === 2 ? 'h3' : 'h4') : 'p';
  const el = h(tag, { class: 'dc-par' + (b.kind === 'h' ? ' dc-h' : '') + (b.kind === 'li' ? ' dc-li' : '') });
  css(el, {
    textAlign: s.align, marginLeft: s.left !== undefined ? pt(s.left) : undefined,
    textIndent: s.first !== undefined ? pt(s.first) : s.hanging !== undefined ? pt(-s.hanging) : undefined,
    marginTop: s.before !== undefined ? pt(s.before) : undefined, marginBottom: s.after !== undefined ? pt(s.after) : undefined,
    lineHeight: s.line, backgroundColor: s.shd
  });
  if (b.kind === 'h') css(el, { fontSize: pt(H_SIZE[Math.min(b.level, 4)]), color: b.level === 0 ? '#000' : '#2F5496', fontWeight: b.level === 0 ? '300' : '700' });
  if (b.marker !== undefined) {
    const hang = s.hanging !== undefined ? s.hanging : 18;
    css(el, { paddingLeft: pt(hang), textIndent: pt(-hang) });
    el.append(css(h('span', { class: 'dc-marker', text: b.marker }), { minWidth: pt(hang) }));
  }
  if (s.hanging !== undefined && b.marker === undefined) el.style.paddingLeft = pt(s.hanging);
  for (const r of b.runs || []) el.append(runEl(r, ctx));
  if (!hasText(b.runs) && b.marker === undefined) el.append(' ');
  return el;
}
function tableEl(b, ctx) {
  const tbl = h('table', { class: 'dc-tbl' + (b.borders ? ' bordered' : '') });
  const widths = (b.widths || []).filter(w => w);
  if (widths.length) {
    const cg = h('colgroup'); for (const w of b.widths) cg.append(css(h('col'), { width: w ? pt(w) : undefined })); tbl.append(cg);
    css(tbl, { width: pt(widths.reduce((a, w) => a + w, 0)) });
  }
  const body = h('tbody');
  for (const row of b.rows) {
    const tr = h('tr');
    for (const c of row.cells) {
      if (c.skip) continue;
      const td = h(row.header ? 'th' : 'td', { colspan: c.colspan > 1 ? String(c.colspan) : undefined, rowspan: c.rowspan > 1 ? String(c.rowspan) : undefined });
      css(td, { backgroundColor: c.bg, width: c.width ? pt(c.width) : undefined });
      td.append(...blocksEl(c.blocks || [], ctx));
      if (!td.childElementCount) td.append(' ');
      tr.append(td);
    }
    body.append(tr);
  }
  tbl.append(body);
  return h('div', { class: 'dc-tblwrap' }, tbl);
}
function blocksEl(blocks, ctx) {
  return blocks.map(b => b.kind === 'table' ? tableEl(b, ctx) : b.kind === 'pagebreak' ? h('div', { class: 'dc-pagebreak', role: 'separator' }, h('span', { i18n: 'dc.pageBreak' })) : paraEl(b, ctx));
}
/** Document texte : une « page » blanche aux dimensions du fichier, en-tête, corps, notes, pied de page. */
function pageView(c, ctx) {
  const page = h('div', { class: 'dc-page' });
  const pg = c.page || { wPt: 595, hPt: 842, mPt: [72, 72, 72, 72] };
  css(page, { width: pt(pg.wPt), minHeight: pt(pg.hPt), padding: pg.mPt.map(pt).join(' '), fontFamily: fontStack(c.font), fontSize: pt(c.sizePt || 11) });
  ctx.fnNum = id => { const i = (c.footnotes || []).findIndex(f => f.id === id); return i >= 0 ? c.footnotes[i].n : '?'; };
  if (c.headers && c.headers.length) page.append(h('div', { class: 'dc-pagehead', title: t('dc.header') }, blocksEl(c.headers, ctx)));
  page.append(h('div', { class: 'dc-pagebody' }, blocksEl(c.blocks || [], ctx)));
  if (c.footnotes && c.footnotes.length) page.append(h('div', { class: 'dc-footnotes' }, c.footnotes.map(f => h('div', { class: 'dc-fn' }, h('sup', { text: String(f.n) }), ' ', blocksEl(f.blocks, ctx)))));
  if (c.footers && c.footers.length) page.append(h('div', { class: 'dc-pagefoot', title: t('dc.footer') }, blocksEl(c.footers, ctx)));
  if (!hasText(c.blocks && c.blocks.flatMap(b => b.runs || [])) && !(c.blocks || []).some(b => b.kind === 'table')) page.append(h('p', { class: 'tb-dim', i18n: 'dc.empty' }));
  return h('div', { class: 'dc-pagewrap' }, page);
}
const colName = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const numeric = v => /^-?\d+([.,]\d+)?( %)?$/.test(String(v).trim());
function sheetsView(sheets) {
  const wrap = h('div', { class: 'tb-stack' });
  const tabs = h('div', { class: 'tb-row dc-tabs', role: 'tablist' });
  const area = h('div');
  const show = idx => {
    tabs.querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', i === idx); b.setAttribute('aria-selected', i === idx); });
    const s = sheets[idx];
    const cols = s.cols || 0, hiddenCols = s.hiddenColIdx || [], widths = s.colWidths || [];
    const cg = h('colgroup', null, h('col'), Array.from({ length: cols }, (_, i) => css(h('col'), { width: widths[i] ? pt(widths[i]) : undefined })));
    const table = h('table', { class: 'dc-sheet' }, cg,
      h('thead', null, h('tr', null, h('th', { text: '' }), Array.from({ length: cols }, (_, i) => h('th', { class: hiddenCols.includes(i) ? 'dc-hidcol' : '', title: hiddenCols.includes(i) ? t('dc.hiddenBadge') : '', text: colName(i) })))),
      h('tbody', null, s.rows.map(row => {
        const tr = h('tr', { class: row.hidden ? 'dc-hidrow' : '', title: row.hidden ? t('dc.hiddenBadge') : '' }, h('th', { class: 'num', text: String(row.n) }));
        if (row.hPt) tr.style.height = pt(row.hPt);
        for (let i = 0; i < cols; i++) {
          const c = row.cells[i];
          if (c && c.skip) continue;
          const td = h('td', { title: c && c.f ? c.f : '', colspan: c && c.colspan > 1 ? String(c.colspan) : undefined, rowspan: c && c.rowspan > 1 ? String(c.rowspan) : undefined, text: c ? c.v : '' });
          if (c) css(td, { fontWeight: c.b ? '700' : undefined, fontStyle: c.i ? 'italic' : undefined, textDecoration: c.u ? 'underline' : undefined, color: c.color, backgroundColor: c.bg, fontSize: c.size ? pt(c.size) : undefined, textAlign: c.align || (numeric(c.v) ? 'right' : undefined) });
          tr.append(td);
        }
        return tr;
      })));
    clear(area, h('div', { class: 'tb-scroll dc-sheetwrap' }, table), s.truncated ? h('p', { class: 'tb-hint', i18n: 'dc.truncated' }) : null, !s.rows.length ? h('p', { class: 'tb-dim', i18n: 'dc.empty' }) : null);
  };
  sheets.forEach((s, i) => tabs.append(h('button', { type: 'button', class: 'tb-btn ghost small', role: 'tab', onclick: () => show(i) }, s.name, s.hidden ? h('span', { class: 'dc-badge', text: s.veryHidden ? t('dc.veryHidden') : t('dc.hiddenBadge') }) : null)));
  wrap.append(tabs, area);
  if (sheets.length) show(0);
  return wrap;
}
/** Diapositives : chaque forme à sa place, tailles de texte proportionnelles à la largeur de la diapo (unités cqw). */
function slidesView(c, ctx) {
  const wPt = c.wPt || 960, hPt = c.hPt || 540;
  const fs = size => (Math.round(size / wPt * 10000) / 100) + 'cqw';
  return h('div', { class: 'tb-stack' }, c.slides.map(s => {
    const box = h('div', { class: 'dc-slidebox' });
    css(box, { aspectRatio: wPt + ' / ' + hPt, backgroundColor: s.bg || '#ffffff' });
    for (const sh of s.shapes || []) {
      const el = h('div', { class: 'dc-shape' });
      css(el, { left: (sh.x * 100) + '%', top: (sh.y * 100) + '%', width: (sh.w * 100) + '%', height: (sh.h * 100) + '%', backgroundColor: sh.fill, borderRadius: sh.round, border: sh.line ? '1px solid #555' : undefined, justifyContent: sh.anchor === 'center' ? 'center' : sh.anchor === 'end' ? 'flex-end' : undefined });
      if (sh.img) { const img = h('img', { alt: '', loading: 'lazy' }); ctx.img(sh.img).then(u => { if (u) img.src = u; }); el.append(img); }
      for (const p of sh.paras || []) {
        const pe = h('p', { class: 'dc-spara' });
        css(pe, { textAlign: p.align, paddingLeft: p.level ? (p.level * 2.5) + 'cqw' : undefined });
        if (p.marker) pe.append(h('span', { class: 'dc-marker', text: p.marker + ' ' }));
        for (const r of p.runs) { const re = runEl(r, ctx); re.style.fontSize = fs(r.size || 18); pe.append(re); }
        if (!hasText(p.runs)) { pe.append(' '); pe.style.fontSize = fs((p.runs[0] && p.runs[0].size) || 18); }
        el.append(pe);
      }
      if (sh.rows) el.append(h('table', { class: 'dc-stbl' }, h('tbody', null, sh.rows.map(r => h('tr', null, r.map(cell => css(h('td', { text: cell.text }), { fontSize: fs(12) })))))));
      box.append(el);
    }
    return h('section', { class: 'dc-slide' + (s.hidden ? ' hidden-slide' : '') },
      h('h3', null, t('dc.slide', { n: fmt(s.n) }), s.hidden ? h('span', { class: 'dc-badge', text: t('dc.hiddenBadge') }) : null),
      box,
      s.notes.length ? h('div', { class: 'dc-notes' }, h('strong', { i18n: 'dc.notesLabel' }), s.notes.map(n => h('p', { text: n }))) : null);
  }));
}
function invisibleView(r) {
  const parts = [];
  const sec = (key, body) => parts.push(h('div', { class: 'dc-inv' }, h('h4', { i18n: key }), body));
  const tr = hid(r, 'tracked'); if (tr && tr.items.length) sec('dc.inv.deleted', tr.items.map(x => h('p', null, h('del', { class: 'dc-del', text: x }))));
  const ht = hid(r, 'hiddenText'); if (ht) sec('dc.inv.hidden', ht.items.map(x => h('p', null, h('mark', { class: 'dc-hidden', text: x }))));
  const cm = hid(r, 'comments'); if (cm) sec('dc.inv.comments', cm.items.map(c => h('p', null, h('strong', { text: [c.author, c.ref, c.date].filter(Boolean).join(' · ') }), c.text ? ' : ' + c.text : '')));
  const hf = hid(r, 'headers'); if (hf) sec('dc.inv.headers', hf.items.map(x => h('p', null, h('strong', { text: t(x.where === 'header' ? 'dc.header' : 'dc.footer') }), ' : ' + x.text)));
  const fn = hid(r, 'footnotes'); if (fn) sec('dc.inv.footnotes', fn.items.map(x => h('p', { text: x })));
  const no = hid(r, 'notes'); if (no) sec('dc.inv.notes', no.items.map(x => h('p', { text: x })));
  const hs = hid(r, 'hiddenSheets'); if (hs) sec('dc.inv.hiddenSheets', h('p', { text: hs.items.join(' · ') }));
  if (hid(r, 'hiddenRows') || hid(r, 'hiddenCols')) sec('dc.inv.hiddenRowsCols', h('p', { text: t('dc.inv.hiddenRowsColsText', { rows: tn('dc.rows', (hid(r, 'hiddenRows') || {}).count || 0), cols: tn('dc.cols', (hid(r, 'hiddenCols') || {}).count || 0) }) }));
  const hsl = hid(r, 'hiddenSlides'); if (hsl) sec('dc.inv.hiddenSlides', h('p', { text: hsl.items.map(n => '#' + n).join(' · ') }));
  const cp = hid(r, 'customProps'); if (cp) sec('dc.inv.customProps', cp.items.map(x => h('p', { text: x })));
  return parts.length ? h('section', { class: 'dc-invisible' }, h('h3', { i18n: 'dc.invisible' }), parts) : null;
}
async function imagesView(r, getImg) {
  if (!r.images.length) return null;
  const gal = h('div', { class: 'dc-gallery' });
  for (const img of r.images.slice(0, 24)) {
    const u = await getImg(img);
    if (u) gal.append(h('figure', null, h('img', { src: u, alt: '', loading: 'lazy' }), h('figcaption', { class: 'tb-small tb-dim', text: img.name })));
  }
  return gal.childElementCount ? h('section', { class: 'tb-stack' }, h('h3', { text: t('dc.images') + ' (' + tn('dc.images', r.images.length) + ')' }), gal) : null;
}

/** Carte d'un document. ctx : { makeUrl, sizeText } */
export function docCard(item, ctx) {
  const r = item.doc;
  const found = docFindings(r);
  const level = found.some(f => f.level === 'bad') ? 'bad' : found.length ? 'warn' : 'ok';
  const status = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
  const preview = h('div', { class: 'dc-preview', hidden: true });
  /* Recherche dans l'aperçu (documents Office et LibreOffice ; un PDF s'affiche dans la visionneuse du navigateur, qui a la sienne). */
  const searchInput = h('input', { class: 'tb-input', type: 'search', autocomplete: 'off', spellcheck: 'false', i18nPh: 'dc.searchPh', 'aria-label': t('dc.search') });
  const searchInfo = h('span', { class: 'tb-hint', 'aria-live': 'polite' });
  const searchBox = h('div', { class: 'tb-row dc-search', hidden: true }, searchInput, searchInfo);
  const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function runSearch() {
    for (const m of Array.from(preview.querySelectorAll('mark.dc-hit'))) { const p = m.parentNode; p.replaceChild(document.createTextNode(m.textContent), m); p.normalize(); }
    const q = fold(searchInput.value.trim());
    searchInfo.textContent = '';
    if (q.length < 2) return;
    const walker = document.createTreeWalker(preview, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let count = 0, first = null;
    for (const node of nodes) {
      const text = node.nodeValue, low = fold(text);
      if (low.length !== text.length || !low.includes(q)) continue;   // repli de casse qui change la longueur : on passe ce passage plutôt que de le surligner de travers
      const frag = document.createDocumentFragment();
      let from = 0, at;
      while ((at = low.indexOf(q, from)) >= 0 && count < 500) {
        frag.append(text.slice(from, at));
        const mark = h('mark', { class: 'dc-hit', text: text.slice(at, at + q.length) });
        frag.append(mark); if (!first) first = mark;
        from = at + q.length; count++;
      }
      frag.append(text.slice(from));
      node.parentNode.replaceChild(frag, node);
    }
    searchInfo.textContent = count ? tn('dc.searchCount', count) : t('dc.searchNone');
    if (first && first.scrollIntoView) first.scrollIntoView({ block: 'center' });
  }
  let searchTimer = 0;
  searchInput.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 200); });
  let built = false, shown = false;
  const showBtn = h('button', { class: 'tb-btn ghost', type: 'button' }, icon('eye', 16), h('span', { i18n: 'dc.show' }));
  showBtn.addEventListener('click', async () => {
    shown = !shown;
    preview.hidden = !shown;
    searchBox.hidden = !shown || (r.content || {}).type === 'pdf';
    clear(showBtn, icon(shown ? 'eyeOff' : 'eye', 16), h('span', { i18n: shown ? 'dc.hide' : 'dc.show' }));
    if (built || !shown) return;
    built = true;
    const c = r.content || {};
    if (c.type === 'pdf') {
      const url = item.url || (item.url = ctx.makeUrl(item.bytes, MIME.pdf));
      clear(preview, h('p', { class: 'tb-hint', i18n: 'dc.pdfNote' }), h('iframe', { class: 'dc-frame', src: url, title: item.name }),
        h('p', null, h('a', { class: 'tb-btn ghost small', href: url, target: '_blank', rel: 'noopener', i18n: 'dc.openTab' })));
    } else {
      const imgCache = new Map();
      const getImg = img => { const k = img.entry ? img.entry.name : img.name; if (!imgCache.has(k)) imgCache.set(k, imageBytes(img).then(b => ctx.makeUrl(b, img.mime)).catch(() => null)); return imgCache.get(k); };
      const vctx = { img: getImg, fnNum: () => '?' };
      clear(preview, c.type === 'sheets' ? sheetsView(c.sheets) : c.type === 'slides' ? slidesView(c, vctx) : pageView(c, vctx), invisibleView(r));
      const gal = await imagesView(r, getImg);
      if (gal) preview.append(gal);
    }
  });
  const cleanBtn = r.cleanable ? h('button', { class: 'tb-btn', type: 'button' }, icon('download', 16), h('span', { i18n: 'dc.clean' })) : null;
  if (cleanBtn) cleanBtn.addEventListener('click', async () => {
    try {
      if (!item.cleaned) {
        const c = await cleanDocument(item.bytes, r);
        const again = await inspectDocument(c.bytes, item.name);
        const left = Object.keys(again.meta).filter(k => META_SENSITIVE.includes(k) && !['application', 'appVersion', 'producer', 'creator', 'creatorTool'].includes(k) && String(again.meta[k]).trim());
        item.cleaned = { ...c, verified: again.supported && left.length === 0 && !again.hidden.some(x => x.type === 'thumbnail' || x.type === 'customProps') };
      }
      const c = item.cleaned;
      if (!c.verified) { clear(status, h('p', { class: 'tb-note bad', role: 'alert', i18n: 'dc.cleanFail' })); return; }
      saveBlob(new Blob([c.bytes], { type: MIME[r.format] }), item.name.replace(/\.[^.]+$/, '') + '-clean.' + r.format);
      const list = r.kind === 'pdf' ? t('dc.r.pdf') : [...new Set(c.removed.map(k => t('dc.r.' + k)))].join(', ');
      clear(status, h('p', { class: 'tb-note ok', text: c.removed.length ? t('dc.cleaned', { list }) : t('dc.nothing') }),
        c.removed.length && (hid(r, 'comments') || hid(r, 'tracked') || hid(r, 'hiddenText')) ? h('p', { class: 'tb-hint', i18n: 'dc.cleanedKeep' }) : null);
    } catch (e) { clear(status, h('p', { class: 'tb-note bad', role: 'alert', i18n: 'dc.cleanFail' })); }
  });
  const rows = docAllFields(r);
  return h('section', { class: 'tb-panel tb-stack' },
    h('div', { class: 'tb-row ph-head' },
      h('div', { class: 'dc-icon' }, icon('doc', 30)),
      h('div', null, h('strong', { class: 'ph-name', text: item.name }),
        h('p', { class: 'tb-dim tb-small', text: statsLine(r).concat(ctx.sizeText(r.size)).join(' · ') }))),
    h('p', { class: 'tb-note ' + level, text: t('dc.v.' + level) }),
    found.length ? h('dl', { class: 'ph-findings' }, found.map(f => [
      h('dt', { class: 'ph-' + f.level }, t(f.title)),
      h('dd', null, f.value ? h('span', { class: 'ph-value', text: f.value }) : null, f.help ? h('span', { class: 'tb-hint', text: t(f.help) }) : null)
    ])) : null,
    h('div', { class: 'tb-row' }, showBtn, cleanBtn, !r.cleanable ? h('span', { class: 'tb-hint', text: t('dc.noClean', { reason: t(hid(r, 'encrypted') ? 'dc.f.encrypted' : hid(r, 'signed') ? 'dc.f.signed' : 'dc.f.unreadable') }) }) : null),
    status, searchBox, preview,
    rows.length ? h('details', { class: 'tb-more' }, h('summary', { i18n: 'dc.details' }),
      h('div', { class: 'tb-scroll' }, h('table', { class: 'tb-table' },
        h('thead', null, h('tr', null, h('th', { i18n: 'ph.col.field' }), h('th', { i18n: 'ph.col.value' }))),
        h('tbody', null, rows.map(([k, v]) => h('tr', null, h('td', { class: 'mono tb-small', text: k }), h('td', { class: 'ph-cell', text: v.length > 400 ? v.slice(0, 400) + '…' : v }))))))) : null);
}
