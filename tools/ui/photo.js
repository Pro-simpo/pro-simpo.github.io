/* Outil : « Que révèle ma photo ou mon document ? » */
import { inspect, clean, zip } from '../lib/metadata.js';
import { t, tn, fmt } from '../lib/i18n.js';
import { h, icon, clear, saveBlob, toast } from '../lib/dom.js';
import { strings as docStrings, docCard, inspectDocument, cleanDocument, DOC_ACCEPT, DOC_MAX_BYTES } from './doc-view.js';

export const strings = {
  en: {
    ...docStrings.en,
    'ph.drop': 'Choose photos or documents, or drop them here', 'ph.dropSub': 'JPEG, PNG, WebP, PDF, Word, Excel, PowerPoint, LibreOffice. The files stay on your device.',
    'ph.why': 'A photo or a document often carries invisible data: the place where a photo was taken, the author and the company behind a document, deleted text, hidden sheets. When you send the file, this data goes with it.',
    'ph.again': 'Add other files', 'ph.reset': 'Clear the list', 'ph.remove': 'Remove', 'ph.removeAria': 'Remove {name} from the list',
    'ph.v.bad': 'This photo reveals sensitive information.', 'ph.v.warn': 'This photo contains some hidden data.',
    'ph.v.ok': 'No hidden data found in this photo.',
    'ph.f.place': 'Place where it was taken', 'ph.f.placeHelp': 'Precise enough to find a building.',
    'ph.f.alt': 'altitude {n} m', 'ph.map': 'See on a map', 'ph.mapNote': 'Opening the map sends these coordinates to OpenStreetMap.',
    'ph.f.date': 'Date and time', 'ph.f.device': 'Device', 'ph.f.lens': 'Lens', 'ph.f.serial': 'Serial number',
    'ph.f.serialHelp': 'It links all the photos taken with the same device.',
    'ph.f.person': 'Name of a person', 'ph.f.software': 'Software used', 'ph.f.comment': 'Text or comment',
    'ph.f.thumb': 'Embedded thumbnail', 'ph.f.thumbHelp': 'A small copy of the photo stored inside the file. After cropping or blurring, it can still show the original.',
    'ph.f.video': 'Hidden video', 'ph.f.videoHelp': 'This is a "motion photo": a short video ({size}) is stored after the image.',
    'ph.f.trailing': 'Data added after the image', 'ph.f.trailingHelp': '{size} that do not belong to the image.',
    'ph.f.location': 'Named place', 'ph.f.ids': 'Document identifier', 'ph.f.idsHelp': 'It can link several files to the same source.',
    'ph.f.maker': 'Manufacturer data', 'ph.f.makerHelp': '{size} of data in a format specific to the brand, not readable here.',
    'ph.f.other': 'Other data blocks',
    'ph.meta': '{format} · {w} × {h} px · {size}', 'ph.hidden': '{size} of hidden data',
    'ph.clean': 'Download the cleaned copy', 'ph.cleanAll': 'Download all cleaned copies (zip)',
    'ph.cleaned': 'Cleaned copy ready: {size} removed. Checked: no hidden data is left.',
    'ph.cleanedKeep': 'The image itself is unchanged: same quality, same colours, same orientation.',
    'ph.cleanFail': 'The cleaned copy could not be checked. Do not rely on it.',
    'ph.nothing': 'Nothing to remove: this file is already clean.',
    'ph.unsupported': 'This type of file is not supported yet ({format}). Supported: JPEG, PNG, WebP, GIF, TIFF, PDF, Word, Excel, PowerPoint, LibreOffice.',
    'ph.heic': 'HEIC photos (iPhone) are not supported yet. Tip: on iPhone, sharing a photo with "Options > Most compatible" gives a JPEG.',
    'ph.tooBig': 'This file is too large (over {n} MB).', 'ph.readError': 'This file could not be read.',
    'ph.readOnly': 'TIFF files are read here but not rewritten. To get a copy without these data, export the image as JPEG or PNG from your software, then clean that copy here.',
    'ph.f.faces': 'People named on the photo', 'ph.f.facesHelp': 'A photo manager (Lightroom, digiKam, Windows Photos) wrote in the file the names of the people it recognised on the faces.',
    'ph.truncated': 'This file is incomplete: the image stops before its end (interrupted download or copy).',
    'ph.notImage': 'This file has the name of an image but does not contain one.',
    'ph.damagedHelp': 'No cleaned copy is offered: it would be unreadable. Get the original file again and retry.',
    'ph.details': 'All the data found', 'ph.col.field': 'Field', 'ph.col.value': 'Value',
    'ph.how': 'How does this tool work?',
    'ph.how1': 'The file is read on this page. Nothing is uploaded: you can cut your connection and it still works.',
    'ph.how2': 'For photos, it reads the EXIF, GPS, XMP and IPTC blocks, the comments, the embedded thumbnail and anything stored after the end of the image.',
    'ph.how3': 'The cleaned copy of a photo is the same file without these blocks. The picture is not compressed again, so there is no loss of quality. The colour profile and the orientation are kept.',
    'ph.how4': 'What a photo or a document shows (a face, a street sign, the text itself) stays visible: no tool can remove that for you.',
    'ph.kb': '{n} KB', 'ph.mb': '{n} MB', 'ph.bytes': '{n} bytes'
  },
  fr: {
    ...docStrings.fr,
    'ph.drop': 'Choisissez des photos ou des documents, ou déposez-les ici', 'ph.dropSub': 'JPEG, PNG, WebP, PDF, Word, Excel, PowerPoint, LibreOffice. Les fichiers restent sur votre appareil.',
    'ph.why': 'Une photo ou un document transporte souvent des données invisibles : le lieu d’une prise de vue, l’auteur et l’entreprise derrière un document, du texte supprimé, des feuilles masquées. Quand vous envoyez le fichier, ces données partent avec.',
    'ph.again': 'Ajouter d’autres fichiers', 'ph.reset': 'Vider la liste', 'ph.remove': 'Retirer', 'ph.removeAria': 'Retirer {name} de la liste',
    'ph.v.bad': 'Cette photo révèle des informations sensibles.', 'ph.v.warn': 'Cette photo contient quelques données cachées.',
    'ph.v.ok': 'Aucune donnée cachée trouvée dans cette photo.',
    'ph.f.place': 'Lieu de la prise de vue', 'ph.f.placeHelp': 'Assez précis pour retrouver un bâtiment.',
    'ph.f.alt': 'altitude {n} m', 'ph.map': 'Voir sur une carte', 'ph.mapNote': 'Ouvrir la carte envoie ces coordonnées à OpenStreetMap.',
    'ph.f.date': 'Date et heure', 'ph.f.device': 'Appareil', 'ph.f.lens': 'Objectif', 'ph.f.serial': 'Numéro de série',
    'ph.f.serialHelp': 'Il relie entre elles toutes les photos prises avec le même appareil.',
    'ph.f.person': 'Nom d’une personne', 'ph.f.software': 'Logiciel utilisé', 'ph.f.comment': 'Texte ou commentaire',
    'ph.f.thumb': 'Miniature intégrée', 'ph.f.thumbHelp': 'Une petite copie de la photo rangée dans le fichier. Après un recadrage ou un floutage, elle peut encore montrer l’original.',
    'ph.f.video': 'Vidéo cachée', 'ph.f.videoHelp': 'C’est une « photo animée » : une courte vidéo ({size}) est rangée après l’image.',
    'ph.f.trailing': 'Données ajoutées après l’image', 'ph.f.trailingHelp': '{size} qui ne font pas partie de l’image.',
    'ph.f.location': 'Lieu nommé', 'ph.f.ids': 'Identifiant du document', 'ph.f.idsHelp': 'Il peut relier plusieurs fichiers à la même source.',
    'ph.f.maker': 'Données du fabricant', 'ph.f.makerHelp': '{size} de données dans un format propre à la marque, illisibles ici.',
    'ph.f.other': 'Autres blocs de données',
    'ph.meta': '{format} · {w} × {h} px · {size}', 'ph.hidden': '{size} de données cachées',
    'ph.clean': 'Télécharger la copie nettoyée', 'ph.cleanAll': 'Télécharger toutes les copies nettoyées (zip)',
    'ph.cleaned': 'Copie nettoyée prête : {size} retirés. Vérifié : il ne reste aucune donnée cachée.',
    'ph.cleanedKeep': 'L’image elle-même est inchangée : même qualité, mêmes couleurs, même sens.',
    'ph.cleanFail': 'La copie nettoyée n’a pas pu être vérifiée. Ne vous y fiez pas.',
    'ph.nothing': 'Rien à retirer : ce fichier est déjà propre.',
    'ph.unsupported': 'Ce type de fichier n’est pas encore pris en charge ({format}). Formats acceptés : JPEG, PNG, WebP, GIF, TIFF, PDF, Word, Excel, PowerPoint, LibreOffice.',
    'ph.heic': 'Les photos HEIC (iPhone) ne sont pas encore prises en charge. Astuce : sur iPhone, partager une photo avec « Options > Le plus compatible » donne un JPEG.',
    'ph.tooBig': 'Ce fichier est trop lourd (plus de {n} Mo).', 'ph.readError': 'Ce fichier n’a pas pu être lu.',
    'ph.readOnly': 'Les fichiers TIFF sont lus ici mais pas réécrits. Pour une copie sans ces données, exportez l’image en JPEG ou en PNG depuis votre logiciel, puis nettoyez cette copie ici.',
    'ph.f.faces': 'Personnes nommées sur la photo', 'ph.f.facesHelp': 'Un logiciel de photos (Lightroom, digiKam, Photos de Windows) a écrit dans le fichier le nom des personnes qu’il a reconnues sur les visages.',
    'ph.truncated': 'Ce fichier est incomplet : l’image s’arrête avant sa fin (téléchargement ou copie interrompus).',
    'ph.notImage': 'Ce fichier porte le nom d’une image mais n’en contient pas.',
    'ph.damagedHelp': 'Aucune copie nettoyée n’est proposée : elle serait illisible. Récupérez le fichier d’origine et réessayez.',
    'ph.details': 'Toutes les données trouvées', 'ph.col.field': 'Champ', 'ph.col.value': 'Valeur',
    'ph.how': 'Comment fonctionne cet outil ?',
    'ph.how1': 'Le fichier est lu dans cette page. Rien n’est envoyé : vous pouvez couper votre connexion, l’outil marche encore.',
    'ph.how2': 'Pour les photos, il lit les blocs EXIF, GPS, XMP et IPTC, les commentaires, la miniature intégrée et tout ce qui est rangé après la fin de l’image.',
    'ph.how3': 'La copie nettoyée d’une photo est le même fichier sans ces blocs. L’image n’est pas recompressée, donc aucune perte de qualité. Le profil de couleur et le sens de la photo sont conservés.',
    'ph.how4': 'Ce qu’une photo ou un document montre (un visage, une plaque de rue, le texte lui-même) reste visible : aucun outil ne peut l’enlever à votre place.',
    'ph.kb': '{n} Ko', 'ph.mb': '{n} Mo', 'ph.bytes': '{n} octets'
  }
};

const MAX_BYTES = 80 * 1024 * 1024;
const EXT = { jpeg: 'jpg', png: 'png', webp: 'webp' };
const MIME = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', tiff: 'image/tiff' };

function sizeText(n) {
  if (n < 1024) return t('ph.bytes', { n: fmt(n) });
  if (n < 1024 * 1024) return t('ph.kb', { n: fmt(Math.round(n / 102.4) / 10) });
  return t('ph.mb', { n: fmt(Math.round(n / 104857.6) / 10) });
}
function dms(value, pos, neg) {
  const a = Math.abs(value), d = Math.floor(a), m = Math.floor((a - d) * 60), s = ((a - d) * 60 - m) * 60;
  return `${d}° ${m}′ ${s.toFixed(1)}″ ${value >= 0 ? pos : neg}`;
}
const exifDate = s => String(s).replace(/^(\d{4}):(\d\d):(\d\d)/, '$1-$2-$3');

/** Traduit le rapport technique en constats compréhensibles. Chaque constat : { level, title, value, help }. */
function findings(r) {
  const out = [];
  const e = r.exif, tags = (e && e.tags) || {}, x = r.xmp || {}, ip = r.iptc || {};
  const push = (level, title, value, help, extra) => out.push({ level, title, value, help, ...extra });
  if (e && e.gps) {
    const g = e.gps;
    let value = `${g.latitude.toFixed(5)}, ${g.longitude.toFixed(5)}  (${dms(g.latitude, 'N', 'S')}, ${dms(g.longitude, 'E', 'W')})`;
    if (typeof g.altitude === 'number') value += ' · ' + t('ph.f.alt', { n: fmt(Math.round(g.altitude)) });
    push('bad', 'ph.f.place', value, 'ph.f.placeHelp', { gps: g });
  } else if (x.gpsLatitude && x.gpsLongitude) push('bad', 'ph.f.place', `${x.gpsLatitude}, ${x.gpsLongitude}`, 'ph.f.placeHelp');
  const place = [ip.sublocation, x.city || ip.city, ip.state, x.country || ip.country].filter(Boolean).join(', ');
  if (place) push('bad', 'ph.f.location', place);
  const serials = [tags.BodySerialNumber, tags.MakerNoteSerial, tags.LensSerialNumber, x.serialNumber, tags.ImageUniqueID].filter(Boolean);
  if (serials.length) push('bad', 'ph.f.serial', [...new Set(serials)].join(' · '), 'ph.f.serialHelp');
  const people = [tags.Artist, tags.CameraOwnerName, tags.XPAuthor, tags.Copyright, x.creator, x.ownerName, x.rights, ip.byline, ip.credit, ip.copyright, tags.HostComputer]
    .concat(r.text.filter(k => /^(author|artist|copyright)$/i.test(k.key)).map(k => k.value)).filter(Boolean);
  if (people.length) push('bad', 'ph.f.person', [...new Set(people)].join(' · '));
  if (x.people && x.people.length) push('bad', 'ph.f.faces', x.people.join(' · '), 'ph.f.facesHelp');
  if (r.trailing && r.trailing.video) push('bad', 'ph.f.video', sizeText(r.trailing.bytes), null, { helpText: t('ph.f.videoHelp', { size: sizeText(r.trailing.bytes) }) });
  if (e && e.thumbnail) push('warn', 'ph.f.thumb', sizeText(e.thumbnail.length), 'ph.f.thumbHelp', { thumbnail: e.thumbnail });
  const date = tags.DateTimeOriginal || tags.DateTimeDigitized || tags.DateTime || x.dateCreated || x.createDate || ip.dateCreated;
  if (date) push('warn', 'ph.f.date', exifDate(date) + (tags.OffsetTimeOriginal || tags.OffsetTime ? ' (UTC' + (tags.OffsetTimeOriginal || tags.OffsetTime) + ')' : ''));
  const device = [tags.Make, tags.Model].filter(Boolean).join(' ');
  if (device) push('warn', 'ph.f.device', device);
  const lens = [tags.LensMake, tags.LensModel].filter(Boolean).join(' ');
  if (lens) push('warn', 'ph.f.lens', lens);
  const software = [tags.Software, x.creatorTool, x.software].concat(r.text.filter(k => /^software$/i.test(k.key)).map(k => k.value)).filter(Boolean);
  if (software.length) push('warn', 'ph.f.software', [...new Set(software)].join(' · '));
  const ids = [x.documentId, x.originalDocumentId].filter(Boolean);
  if (ids.length) push('warn', 'ph.f.ids', [...new Set(ids)].join(' · '), 'ph.f.idsHelp');
  const comments = [tags.ImageDescription, tags.UserComment, tags.XPComment, tags.XPTitle, tags.XPSubject, tags.XPKeywords, x.title, x.description, (x.keywords || []).join(', '), ip.title, ip.headline, ip.caption, ip.keywords, ...r.comments]
    .concat(r.text.filter(k => !/^(author|artist|copyright|software)$/i.test(k.key)).map(k => `${k.key} : ${k.value}`)).filter(Boolean);
  if (comments.length) push('warn', 'ph.f.comment', [...new Set(comments)].map(c => (c.length > 240 ? c.slice(0, 240) + '…' : c)).join(' · '));
  if (e && e.makerNoteBytes > 0) push('warn', 'ph.f.maker', sizeText(e.makerNoteBytes), null, { helpText: t('ph.f.makerHelp', { size: sizeText(e.makerNoteBytes) }) });
  if (r.trailing && !r.trailing.video) push('warn', 'ph.f.trailing', sizeText(r.trailing.bytes), null, { helpText: t('ph.f.trailingHelp', { size: sizeText(r.trailing.bytes) }) });
  if (!out.length && r.blocks.length) push('warn', 'ph.f.other', r.blocks.map(b => b.marker || b.kind).join(', '));
  return out;
}

function allFields(r) {
  const rows = [];
  const add = (group, obj) => { for (const [k, v] of Object.entries(obj || {})) if (v !== '' && v !== 0 && v !== null && v !== undefined && !(v instanceof Uint8Array)) rows.push([group + ' · ' + k, Array.isArray(v) ? v.map(n => (typeof n === 'number' ? Math.round(n * 1000) / 1000 : n)).join(' / ') : String(v)]); };
  if (r.exif) { add('EXIF', r.exif.tags); if (r.exif.gps) add('GPS', r.exif.gps); }
  add('XMP', Object.fromEntries(Object.entries(r.xmp || {}).filter(([k]) => k !== 'history')));
  add('IPTC', r.iptc);
  r.comments.forEach((c, i) => rows.push(['COM ' + (i + 1), c]));
  r.text.forEach(k => rows.push(['PNG · ' + k.key, k.value]));
  r.blocks.forEach(b => rows.push(['[' + (b.marker || b.kind) + ']', sizeText(b.bytes)]));
  return rows;
}

export async function mount(root) {
  const items = [];                 // { id, name, bytes, report, url, cleaned, error }
  const urls = new Set();
  let counter = 0;

  const fileInput = h('input', { type: 'file', class: 'sr', accept: 'image/jpeg,image/png,image/webp,image/gif,image/tiff,.jpg,.jpeg,.png,.webp,.gif,.tif,.tiff,.heic,.heif,' + DOC_ACCEPT, multiple: true, tabindex: '-1' });
  const drop = h('div', { class: 'tb-drop', role: 'button', tabindex: '0' });
  const list = h('div', { class: 'tb-stack' });
  const bar = h('div', { class: 'tb-row' });

  const makeUrl = (bytes, type) => { const u = URL.createObjectURL(new Blob([bytes], { type })); urls.add(u); return u; };

  async function addFiles(files) {
    for (const file of files) {
      const item = { id: ++counter, name: file.name, size: file.size };
      items.push(item);
      if (file.size > MAX_BYTES) { item.error = t('ph.tooBig', { n: MAX_BYTES / 1048576 }); continue; }
      try {
        item.bytes = new Uint8Array(await file.arrayBuffer());
        item.report = await inspect(item.bytes);
        if (item.report.supported && !item.report.damaged && !item.report.readOnly) item.url = makeUrl(item.bytes, MIME[item.report.format]);
        else if (item.report.supported) { /* image abîmée : pas d'aperçu, pas de copie */ }
        else if (item.report.format === 'unknown' || /\.(pdf|docx|xlsx|pptx|odt|ods|odp)$/i.test(file.name)) {
          const doc = await inspectDocument(item.bytes, file.name);
          if (doc.supported) { if (file.size > DOC_MAX_BYTES) { item.error = t('dc.tooBig', { n: DOC_MAX_BYTES / 1048576 }); continue; } item.doc = doc; }
        }
      } catch (e) { item.errorKey = 'ph.readError'; }
    }
    render();
  }

  function doClean(item) {
    if (item.cleaned) return item.cleaned;
    const result = clean(item.bytes);
    item.cleaned = { ...result, verified: false };
    return item.cleaned;
  }
  async function verify(item) {
    const c = doClean(item);
    if (!c.checked) { const again = await inspect(c.bytes); c.verified = again.blocks.length === 0 && !again.error; c.checked = true; }
    return c;
  }
  const cleanName = item => item.name.replace(/\.[^.]+$/, '') + '-clean.' + EXT[item.report.format];

  /** Retire un seul fichier de la liste et libère ses adresses temporaires. */
  function removeItem(item) {
    const i = items.indexOf(item);
    if (i < 0) return;
    items.splice(i, 1);
    for (const u of [item.url, item.previewUrl]) if (u) { URL.revokeObjectURL(u); urls.delete(u); }
    render();
    toast(t('ph.remove') + ' : ' + item.name);
  }
  const removeBtn = item => h('button', { class: 'tb-btn ghost small ph-remove', type: 'button', 'aria-label': t('ph.removeAria', { name: item.name }), onclick: () => removeItem(item) }, icon('trash', 15), h('span', { i18n: 'ph.remove' }));

  function card(item) {
    const r = item.report;
    const el = cardBody(item, r);
    el.classList.add('ph-card');
    el.prepend(removeBtn(item));
    return el;
  }
  function cardBody(item, r) {
    if (item.error || item.errorKey) return h('section', { class: 'tb-panel' }, h('strong', { text: item.name }), h('p', { class: 'tb-note warn', text: item.error || t(item.errorKey) }));
    if (item.doc) return docCard(item, { makeUrl, sizeText });
    if (!r.supported) {
      const heic = r.format === 'heic' || r.format === 'avif';
      return h('section', { class: 'tb-panel tb-stack' }, h('strong', { text: item.name }),
        h('p', { class: 'tb-note warn', text: heic ? t('ph.heic') : t('ph.unsupported', { format: r.format === 'unknown' ? '?' : r.format.toUpperCase() }) }));
    }
    if (r.damaged) {
      return h('section', { class: 'tb-panel tb-stack' }, h('strong', { class: 'ph-name', text: item.name }),
        h('p', { class: 'tb-dim tb-small', text: r.format.toUpperCase() + ' · ' + sizeText(r.size) }),
        h('p', { class: 'tb-note bad', role: 'alert', text: t(r.damaged === 'truncated' ? 'ph.truncated' : 'ph.notImage') }),
        h('p', { class: 'tb-hint', i18n: 'ph.damagedHelp' }));
    }
    const found = findings(r);
    const level = found.some(f => f.level === 'bad') ? 'bad' : found.length ? 'warn' : 'ok';
    const status = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
    const btn = h('button', { class: 'tb-btn', type: 'button' }, icon('download', 16), h('span', { i18n: 'ph.clean' }));
    btn.addEventListener('click', async () => {
      const c = await verify(item);
      if (!c.verified) { clear(status, h('p', { class: 'tb-note bad', role: 'alert', i18n: 'ph.cleanFail' })); return; }
      saveBlob(new Blob([c.bytes], { type: MIME[r.format] }), cleanName(item));
      clear(status, h('p', { class: 'tb-note ok', text: c.removed > 0 ? t('ph.cleaned', { size: sizeText(c.removed) }) : t('ph.nothing') }),
        c.removed > 0 ? h('p', { class: 'tb-hint', i18n: 'ph.cleanedKeep' }) : null);
    });
    const rows = allFields(r);
    return h('section', { class: 'tb-panel tb-stack' },
      h('div', { class: 'tb-row ph-head' },
        item.url ? h('img', { class: 'ph-preview', src: item.url, alt: '' }) : null,
        h('div', null, h('strong', { class: 'ph-name', text: item.name }),
          h('p', { class: 'tb-dim tb-small', text: t('ph.meta', { format: r.format.toUpperCase(), w: fmt(r.width), h: fmt(r.height), size: sizeText(r.size) }) }),
          r.hiddenBytes ? h('p', { class: 'tb-dim tb-small', text: t('ph.hidden', { size: sizeText(r.hiddenBytes) }) }) : null)),
      h('p', { class: 'tb-note ' + level, text: t('ph.v.' + level) }),
      found.length ? h('dl', { class: 'ph-findings' }, found.map(f => [
        h('dt', { class: 'ph-' + f.level }, t(f.title)),
        h('dd', null, h('span', { class: 'ph-value', text: f.value }),
          f.help || f.helpText ? h('span', { class: 'tb-hint', text: f.helpText || t(f.help) }) : null,
          f.gps ? h('span', { class: 'tb-row' },
            h('a', { class: 'tb-btn ghost small', target: '_blank', rel: 'noopener noreferrer',
              href: `https://www.openstreetmap.org/?mlat=${f.gps.latitude.toFixed(5)}&mlon=${f.gps.longitude.toFixed(5)}#map=16/${f.gps.latitude.toFixed(5)}/${f.gps.longitude.toFixed(5)}` }, icon('pin', 15), t('ph.map')),
            h('span', { class: 'tb-hint', text: t('ph.mapNote') })) : null,
          f.thumbnail ? h('img', { class: 'ph-thumb', src: makeUrl(f.thumbnail, 'image/jpeg'), alt: '' }) : null)
      ])) : null,
      r.readOnly ? h('p', { class: 'tb-note info', i18n: 'ph.readOnly' }) : h('div', { class: 'tb-row' }, btn),
      status,
      rows.length ? h('details', { class: 'tb-more' }, h('summary', { i18n: 'ph.details' }),
        h('div', { class: 'tb-scroll' }, h('table', { class: 'tb-table' },
          h('thead', null, h('tr', null, h('th', { i18n: 'ph.col.field' }), h('th', { i18n: 'ph.col.value' }))),
          h('tbody', null, rows.map(([k, v]) => h('tr', null, h('td', { class: 'mono tb-small', text: k }), h('td', { class: 'ph-cell', text: v.length > 400 ? v.slice(0, 400) + '…' : v }))))))) : null);
  }

  function render() {
    clear(drop, icon('upload', 34), h('strong', { i18n: items.length ? 'ph.again' : 'ph.drop' }), h('span', { class: 'tb-dim tb-small', i18n: 'ph.dropSub' }));
    clear(list, items.map(card));
    const cleanable = items.filter(i => (i.report && i.report.supported && !i.report.damaged && !i.report.readOnly) || (i.doc && i.doc.cleanable));
    clear(bar,
      cleanable.length > 1 ? h('button', { class: 'tb-btn', type: 'button', onclick: async () => {
        const files = [];
        const used = new Set();
        for (const item of cleanable) {
          let bytes, base;
          if (item.doc) {
            try { const c = item.cleaned || (item.cleaned = { ...(await cleanDocument(item.bytes, item.doc)), verified: true }); bytes = c.bytes; } catch (e) { continue; }
            base = item.name.replace(/\.[^.]+$/, '') + '-clean.' + item.doc.format;
          } else {
            const c = await verify(item);
            if (!c.verified) continue;
            bytes = c.bytes; base = cleanName(item);
          }
          let name = base, n = 1;
          while (used.has(name)) name = base.replace(/(\.[^.]+)$/, `-${++n}$1`);
          used.add(name);
          files.push({ name, bytes });
        }
        if (files.length) saveBlob(new Blob([zip(files)], { type: 'application/zip' }), 'fichiers-clean.zip');
      } }, icon('download', 16), h('span', { i18n: 'ph.cleanAll' })) : null,
      items.length ? h('button', { class: 'tb-btn ghost', type: 'button', onclick: reset }, icon('trash', 16), h('span', { i18n: 'ph.reset' })) : null);
  }
  function reset() {
    items.length = 0;
    urls.forEach(u => URL.revokeObjectURL(u)); urls.clear();
    fileInput.value = '';
    render();
  }

  drop.addEventListener('click', () => fileInput.click());
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  fileInput.addEventListener('change', () => { if (fileInput.files.length) addFiles(Array.from(fileInput.files)); fileInput.value = ''; });
  for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); });
  for (const ev of ['dragleave', 'drop']) drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); });
  drop.addEventListener('drop', e => { const files = Array.from(e.dataTransfer.files || []); if (files.length) addFiles(files); });
  const onPaste = e => { const files = Array.from((e.clipboardData && e.clipboardData.files) || []); if (files.length) { e.preventDefault(); addFiles(files); } };
  document.addEventListener('paste', onPaste);

  root.append(
    h('p', { class: 'tb-dim', i18n: 'ph.why' }),
    h('section', { class: 'tb-panel' }, drop, fileInput),
    bar, list,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'ph.how' }),
      h('div', null, h('ul', null, ['ph.how1', 'ph.how2', 'ph.how3', 'dc.how2', 'dc.how3', 'ph.how4'].map(k => h('li', { i18n: k }))))));
  render();

  return {
    refresh: render,
    destroy() { document.removeEventListener('paste', onPaste); reset(); },
    _addFiles: addFiles          // utilisé par les essais automatiques
  };
}
