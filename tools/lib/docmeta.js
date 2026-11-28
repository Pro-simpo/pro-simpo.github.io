/* Documents (PDF, Word, Excel, PowerPoint, LibreOffice) : données cachées, contenu, copie nettoyée.
   Tout est lu dans la page ; aucune bibliothèque. Les fichiers Office sont des archives ZIP de XML :
   on lit le XML avec des expressions régulières (pas de DOMParser, pour pouvoir tester hors navigateur). */
import { isZip, readZip, entryBytes, entryText, writeZip } from './zip.js';
import { wordContent, excelContent, pptContent, odtContent, odsContent, odpContent, walkRuns } from './doccontent.js';

const latin1 = new TextDecoder('latin1');
const utf8 = new TextDecoder('utf-8');
const enc = new TextEncoder();

/* ---------- petites aides XML ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export function unesc(s) {
  return String(s).replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
    return ENT[e] !== undefined ? ENT[e] : m;
  });
}
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
/** Texte du premier élément <tag>…</tag> (balise avec ou sans préfixe exact). */
function firstText(xml, tag) {
  const m = new RegExp('<' + escRe(tag) + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + escRe(tag) + '>').exec(xml);
  return m ? unesc(m[1].replace(/<[^>]+>/g, '')).trim() : '';
}
function attr(tagText, name) {
  const m = new RegExp('(?:^|\\s)' + escRe(name) + '\\s*=\\s*"([^"]*)"').exec(tagText) || new RegExp('(?:^|\\s)' + escRe(name) + "\\s*=\\s*'([^']*)'").exec(tagText);
  return m ? unesc(m[1]) : '';
}
/** Tous les éléments <tag …>…</tag> ou <tag …/> : [{ open, inner }]. Non imbriqués entre eux. */
function elements(xml, tag) {
  const out = [], re = new RegExp('<' + escRe(tag) + '(\\s[^>]*?)?\\s*(/?)>', 'g');
  let m;
  while ((m = re.exec(xml))) {
    if (m[2] === '/') { out.push({ open: m[1] || '', inner: '' }); continue; }
    const close = xml.indexOf('</' + tag + '>', re.lastIndex);
    if (close < 0) break;
    out.push({ open: m[1] || '', inner: xml.slice(re.lastIndex, close) });
    re.lastIndex = close;
  }
  return out;
}
/** Élément avec imbrication possible (tables dans tables) : rend la fin de l'élément qui s'ouvre à start. */
function matchEnd(xml, tag, start) {
  const re = new RegExp('<(/?)' + escRe(tag) + '(?=[\\s>/])[^>]*?(/?)>', 'g');
  re.lastIndex = start;
  let depth = 0, m;
  while ((m = re.exec(xml))) {
    if (m[2] === '/') { if (depth === 0) return re.lastIndex; continue; }
    if (m[1] === '/') { depth--; if (depth === 0) return re.lastIndex; }
    else depth++;
  }
  return xml.length;
}
const stripTags = s => unesc(s.replace(/<[^>]+>/g, ''));

/* ---------- détection ---------- */
const OOXML = { 'word/document.xml': 'docx', 'xl/workbook.xml': 'xlsx', 'ppt/presentation.xml': 'pptx' };
const ODF = { 'application/vnd.oasis.opendocument.text': 'odt', 'application/vnd.oasis.opendocument.spreadsheet': 'ods', 'application/vnd.oasis.opendocument.presentation': 'odp' };

/** 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'odt' | 'ods' | 'odp' | 'zip' | null */
export async function detectDocument(b) {
  if (b.length > 5 && latin1.decode(b.subarray(0, 5)) === '%PDF-') return 'pdf';
  if (!isZip(b)) return null;
  let entries;
  try { entries = readZip(b); } catch (e) { return null; }
  for (const [k, v] of Object.entries(OOXML)) if (entries.has(k)) return v;
  const mt = entries.get('mimetype');
  if (mt) { const m = (await entryText(mt)).trim(); if (ODF[m]) return ODF[m]; }
  return 'zip';
}

/* ======================================================================
   PDF
   ====================================================================== */
const PDF_INFO_KEYS = ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer', 'CreationDate', 'ModDate', 'Company', 'Manager', 'SourceModified', 'Category', 'Comments'];
const PDF_STRING = '(\\((?:[^()\\\\]|\\\\.|\\((?:[^()\\\\]|\\\\.)*\\))*\\)|<[0-9A-Fa-f\\s]*>)';

function pdfString(raw) {
  if (raw[0] === '<') {
    const hex = raw.slice(1, -1).replace(/\s+/g, '');
    const bytes = new Uint8Array(Math.floor(hex.length / 2));
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    return pdfBytesToText(bytes);
  }
  const inner = raw.slice(1, -1);
  const out = [];
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c !== '\\') { out.push(c.charCodeAt(0)); continue; }
    const n = inner[++i];
    if (n === undefined) break;
    if (n === 'n') out.push(10); else if (n === 'r') out.push(13); else if (n === 't') out.push(9); else if (n === 'b') out.push(8); else if (n === 'f') out.push(12);
    else if (n === '\n') { /* suite de ligne */ } else if (n === '\r') { if (inner[i + 1] === '\n') i++; }
    else if (/[0-7]/.test(n)) { let oct = n; while (oct.length < 3 && /[0-7]/.test(inner[i + 1] || '')) oct += inner[++i]; out.push(parseInt(oct, 8) & 255); }
    else out.push(n.charCodeAt(0));
  }
  return pdfBytesToText(Uint8Array.from(out));
}
function pdfBytesToText(bytes) {
  if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
    let s = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) s += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    return s.trim();
  }
  if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) return utf8.decode(bytes.subarray(3)).trim();
  return latin1.decode(bytes).trim();
}
function pdfDate(s) {
  const m = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?([Zz+-])?(\d{2})?'?(\d{2})?/.exec(s);
  if (!m) return s;
  let out = `${m[1]}-${m[2] || '01'}-${m[3] || '01'}`;
  if (m[4]) out += ` ${m[4]}:${m[5] || '00'}` + (m[6] ? ':' + m[6] : '');
  if (m[7] && m[7] !== 'Z' && m[7] !== 'z' && m[8]) out += ` (UTC${m[7]}${m[8]}${m[9] ? ':' + m[9] : ''})`;
  else if (m[7]) out += ' (UTC)';
  return out;
}

/** Trouve la zone de l'objet « n g obj » : [début du dictionnaire, fin]. */
function pdfObject(s, n, g) {
  const re = new RegExp('(?:^|[^0-9])' + n + '\\s+' + g + '\\s+obj\\b', 'g');
  let m, last = null;
  while ((m = re.exec(s))) last = m;         // en cas de mise à jour incrémentale, la dernière définition fait foi
  if (!last) return null;
  const start = last.index + last[0].length, end = s.indexOf('endobj', start);
  return [start, end < 0 ? s.length : end];
}

const XMP_FIELDS = {
  'dc:creator': 'author', 'dc:title': 'title', 'dc:description': 'description', 'dc:subject': 'keywords', 'dc:rights': 'rights',
  'xmp:CreatorTool': 'creatorTool', 'xmp:CreateDate': 'created', 'xmp:ModifyDate': 'modified', 'xmp:MetadataDate': 'metadataDate',
  'pdf:Producer': 'producer', 'pdf:Keywords': 'keywords', 'pdf:Author': 'author',
  'xmpMM:DocumentID': 'documentId', 'xmpMM:InstanceID': 'instanceId', 'xmpMM:OriginalDocumentID': 'originalDocumentId',
  'photoshop:AuthorsPosition': 'position', 'pdfx:Company': 'company', 'pdfx:SourceModified': 'sourceModified', 'pdfx:Manager': 'manager'
};
function parseXmpBlock(xml) {
  const out = {};
  for (const [tag, key] of Object.entries(XMP_FIELDS)) {
    const el = elements(xml, tag)[0];
    let v = '';
    if (el) v = stripTags(el.inner.replace(/<\/rdf:li>/g, ' · ')).replace(/\s*·\s*$/, '').replace(/\s+/g, ' ').trim();
    else { const m = new RegExp('\\s' + escRe(tag) + '="([^"]*)"').exec(xml); if (m) v = unesc(m[1]); }
    if (v && !out[key]) out[key] = v;
  }
  return out;
}

function inspectPdf(b, name) {
  const s = latin1.decode(b);
  const r = { kind: 'pdf', format: 'pdf', name, size: b.length, meta: {}, stats: {}, hidden: [], warnings: [], content: { type: 'pdf' }, images: [], cleanable: true, _info: null, _xmp: null };
  const ver = /^%PDF-(\d\.\d)/.exec(s); if (ver) r.stats.version = ver[1];
  // dictionnaire Info (la dernière référence /Info du fichier)
  const infoRefs = [...s.matchAll(/\/Info\s+(\d+)\s+(\d+)\s+R/g)];
  if (infoRefs.length) {
    const last = infoRefs[infoRefs.length - 1];
    const obj = pdfObject(s, last[1], last[2]);
    if (obj) {
      r._info = obj;
      const dict = s.slice(obj[0], obj[1]);
      for (const k of PDF_INFO_KEYS) {
        const m = new RegExp('/' + k + '\\s*' + PDF_STRING).exec(dict);
        if (!m) continue;
        const v = pdfString(m[1]);
        if (!v) continue;
        const key = k === 'CreationDate' ? 'created' : k === 'ModDate' ? 'modified' : k === 'SourceModified' ? 'sourceModified' : k.charAt(0).toLowerCase() + k.slice(1);
        r.meta[key] = /Date|Modified/.test(k) ? pdfDate(v) : v;
      }
    }
  }
  // XMP en clair
  const xs = s.indexOf('<x:xmpmeta'), xe = s.indexOf('</x:xmpmeta>');
  if (xs >= 0 && xe > xs) {
    r._xmp = [xs, xe + 12];
    const xmp = utf8.decode(b.subarray(xs, xe + 12));
    const x = parseXmpBlock(xmp);
    for (const [k, v] of Object.entries(x)) if (!r.meta[k]) r.meta[k] = v;
  } else if (/\/Type\s*\/Metadata/.test(s)) r.hidden.push({ type: 'xmpCompressed' });
  if (/\/Type\s*\/ObjStm/.test(s) && !r._info) r.hidden.push({ type: 'objstm' });
  // statistiques
  const counts = [...s.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)/g)].map(m => +m[1]);
  r.stats.pages = counts.length ? Math.max(...counts) : (s.match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  // signaux
  /* fichier chiffré : ses chaînes sont chiffrées elles aussi, les afficher donnerait du charabia */
  const encrypted = /\/Encrypt\b/.test(s);
  if (encrypted) { r.hidden.push({ type: 'encrypted' }); r.cleanable = false; r.meta = {}; }
  if (/\/Type\s*\/Sig\b|\/ByteRange\s*\[/.test(s)) { r.hidden.push({ type: 'signed' }); r.cleanable = false; }
  const js = (s.match(/\/(JavaScript|JS)\b/g) || []).length; if (js) r.hidden.push({ type: 'javascript', count: js });
  if (/\/Launch\b/.test(s)) r.hidden.push({ type: 'launch' });
  /* Chaque annotation (note, surlignage, tampon) garde le nom de son auteur dans /T ; chaque pièce jointe garde son nom
     de fichier. Lus dans les objets non compressés ; les positions des noms d'auteur servent à les effacer dans la copie. */
  const annotAuthors = new Set(), fileNames = new Set();
  let annotCount = 0;
  r._annotT = [];
  if (!encrypted) for (const m of s.matchAll(/\b\d+\s+\d+\s+obj\b([\s\S]*?)endobj/g)) {
    const body = m[1], at = m.index + m[0].length - 6 - body.length;
    if (/\/Subtype\s*\/(Text|FreeText|Highlight|Underline|Squiggly|StrikeOut|Stamp|Caret|Ink|Popup|FileAttachment|Line|Square|Circle|Polygon|PolyLine|Redact)\b/.test(body)) {
      annotCount++;
      const tm = new RegExp('/T\\s*' + PDF_STRING).exec(body);
      if (tm) { const v = pdfString(tm[1]); if (v) { annotAuthors.add(v); r._annotT.push([at + tm.index + tm[0].length - tm[1].length, tm[1].length]); } }
    }
    if (/\/Type\s*\/Filespec\b/.test(body)) {
      const fm = new RegExp('/UF\\s*' + PDF_STRING).exec(body) || new RegExp('/F\\s*' + PDF_STRING).exec(body);
      if (fm) { const v = pdfString(fm[1]); if (v) fileNames.add(v); }
    }
  }
  const att = (s.match(/\/EmbeddedFile\b/g) || []).length; if (att || fileNames.size) r.hidden.push({ type: 'attachments', count: Math.max(att, fileNames.size), items: [...fileNames] });
  const notes = (s.match(/\/Subtype\s*\/Text\b/g) || []).length; if (notes || annotAuthors.size) r.hidden.push({ type: 'annotations', count: Math.max(notes, annotAuthors.size ? annotCount : 0), items: [...annotAuthors] });
  if (annotAuthors.size) r.hidden.push({ type: 'authors', items: [...annotAuthors] });
  if (/\/OCProperties\b/.test(s)) r.hidden.push({ type: 'layers' });
  if (/\/AcroForm\b/.test(s)) r.hidden.push({ type: 'form' });
  const links = (s.match(/\/URI\s*\(/g) || []).length; if (links) r.stats.links = links;
  if (/\/OpenAction\b|\/AA\b/.test(s)) r.hidden.push({ type: 'autoAction' });
  if (!r._info && !r._xmp && Object.keys(r.meta).length === 0) r.cleanable = r.hidden.some(h => h.type === 'objstm' || h.type === 'xmpCompressed') ? false : true;
  return r;
}

function cleanPdf(b, r) {
  const out = new Uint8Array(b);                     // copie
  const s = latin1.decode(b);
  const removed = new Set();
  const blank = (from, to) => { for (let i = from; i < to; i++) out[i] = 0x20; };
  if (r._info) {
    const [a, z] = r._info, dict = s.slice(a, z);
    for (const k of PDF_INFO_KEYS) {
      const re = new RegExp('/' + k + '\\s*' + PDF_STRING, 'g');
      let m;
      while ((m = re.exec(dict))) {
        const start = a + m.index + m[0].length - m[1].length;
        blank(start + 1, start + m[1].length - 1);
        removed.add(k);
      }
    }
  }
  for (const [start, len] of r._annotT || []) { blank(start + 1, start + len - 1); removed.add('Annot/T'); }
  if (r._xmp) {
    const [a, z] = r._xmp;
    const xmp = latin1.decode(b.subarray(a, z));
    for (const tag of Object.keys(XMP_FIELDS)) {
      const re = new RegExp('<' + escRe(tag) + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + escRe(tag) + '>', 'g');
      let m;
      while ((m = re.exec(xmp))) {
        const start = a + m.index + m[0].length - m[1].length - ('</' + tag + '>').length;
        blank(start, start + m[1].length);
        removed.add(tag);
      }
      const ra = new RegExp('\\s' + escRe(tag) + '="([^"]*)"', 'g');
      while ((m = ra.exec(xmp))) { const start = a + m.index + m[0].length - 1 - m[1].length; blank(start, start + m[1].length); removed.add(tag); }
    }
  }
  return { bytes: out, removed: [...removed] };
}

/* ======================================================================
   OOXML (docx, xlsx, pptx)
   ====================================================================== */
const CORE_FIELDS = { 'dc:creator': 'author', 'cp:lastModifiedBy': 'lastModifiedBy', 'dc:title': 'title', 'dc:subject': 'subject', 'cp:keywords': 'keywords', 'dc:description': 'description', 'cp:category': 'category', 'cp:contentStatus': 'status', 'dcterms:created': 'created', 'dcterms:modified': 'modified', 'cp:lastPrinted': 'printed', 'cp:revision': 'revision', 'dc:identifier': 'identifier' };
const APP_FIELDS = { Application: 'application', AppVersion: 'appVersion', Company: 'company', Manager: 'manager', TotalTime: 'editingMinutes', Template: 'template', HyperlinkBase: 'hyperlinkBase', Pages: 'pages', Words: 'words', Characters: 'characters', Paragraphs: 'paragraphs', Lines: 'lines', Slides: 'slides', Notes: 'notesCount', HiddenSlides: 'hiddenSlidesCount', SharedDoc: 'shared', PresentationFormat: 'presentationFormat' };
const CORE_REMOVE = ['dc:creator', 'cp:lastModifiedBy', 'dc:title', 'dc:subject', 'cp:keywords', 'dc:description', 'cp:category', 'cp:contentStatus', 'dcterms:created', 'dcterms:modified', 'cp:lastPrinted', 'cp:revision', 'dc:identifier', 'cp:version'];
const APP_REMOVE = ['Company', 'Manager', 'TotalTime', 'Template', 'HyperlinkBase'];
const IMG_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };

function removeElements(xml, tags) {
  for (const tag of tags) xml = xml.replace(new RegExp('\\s*<' + escRe(tag) + '(?:\\s[^>]*)?(?:/>|>[\\s\\S]*?</' + escRe(tag) + '>)', 'g'), '');
  return xml;
}

async function readText(entries, name) { const e = entries.get(name); return e ? entryText(e) : ''; }
function relsOf(xml) {
  const map = {};
  for (const el of elements(xml, 'Relationship')) map[attr(el.open, 'Id')] = { target: attr(el.open, 'Target'), type: attr(el.open, 'Type') };
  return map;
}
function resolve(base, target) {
  if (target.startsWith('/')) return target.slice(1);
  const parts = (base ? base.split('/') : []), t = target.split('/');
  for (const p of t) { if (p === '..') parts.pop(); else if (p !== '.') parts.push(p); }
  return parts.join('/');
}

/* --- Word --- */
function wordRuns(inner) {
  // régions de suivi des modifications et auteurs
  const dels = [], ins = [];
  for (const re of [/<w:del\b([^>]*)>/g]) { let m; while ((m = re.exec(inner))) dels.push([m.index, matchEnd(inner, 'w:del', m.index), attr(m[1], 'w:author')]); }
  for (const re of [/<w:ins\b([^>]*)>/g]) { let m; while ((m = re.exec(inner))) ins.push([m.index, matchEnd(inner, 'w:ins', m.index), attr(m[1], 'w:author')]); }
  const runs = [];
  const re = /<w:r\b(?:\s[^>]*)?>([\s\S]*?)<\/w:r>/g;
  let m;
  while ((m = re.exec(inner))) {
    const body = m[1];
    const rpr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(body);
    const hidden = !!(rpr && /<w:vanish(?:\s+w:val="(?:true|1|on)")?\s*\/>/.test(rpr[1]));
    let text = '';
    const tre = /<w:(t|delText|tab|br|cr|noBreakHyphen|softHyphen)\b([^>]*?)(\/?)>/g;
    let tm;
    while ((tm = tre.exec(body))) {
      if (tm[1] === 'tab') text += '\t'; else if (tm[1] === 'br' || tm[1] === 'cr') text += '\n'; else if (tm[1] === 'noBreakHyphen') text += '‑';
      else if (tm[3] !== '/') { const close = body.indexOf('</w:' + tm[1] + '>', tre.lastIndex); if (close < 0) break; text += unesc(body.slice(tre.lastIndex, close)); tre.lastIndex = close; }
    }
    if (!text) continue;
    const pos = m.index;
    const del = dels.find(d => pos >= d[0] && pos < d[1]), inz = ins.find(d => pos >= d[0] && pos < d[1]);
    runs.push({ text, del: del ? del[2] || true : false, ins: inz ? inz[2] || true : false, hidden });
  }
  return runs;
}
function wordParagraph(pxml) {
  const open = /^<w:p\b[^>]*>/.exec(pxml);
  const inner = pxml.slice(open ? open[0].length : 0);
  const ppr = /<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(inner);
  let kind = 'p', level = 0;
  if (ppr) {
    const st = /<w:pStyle\s+w:val="([^"]+)"/.exec(ppr[1]);
    if (st) { const h = /^(?:Heading|Titre|berschrift|Encabezado)(\d)$/i.exec(st[1]); if (h) { kind = 'h'; level = +h[1]; } else if (/^(Title|Titre)$/i.test(st[1])) { kind = 'h'; level = 0; } }
    if (/<w:numPr>/.test(ppr[1])) kind = 'li';
  }
  return { kind, level, runs: wordRuns(inner) };
}
function wordBlocks(xml) {
  const blocks = [];
  const re = /<w:(p|tbl)\b(?=[\s>/])/g;
  let m;
  while ((m = re.exec(xml))) {
    const tag = 'w:' + m[1], end = matchEnd(xml, tag, m.index);
    const chunk = xml.slice(m.index, end);
    if (m[1] === 'tbl') {
      const rows = [];
      const rre = /<w:tr\b(?=[\s>/])/g;
      let rm;
      while ((rm = rre.exec(chunk))) {
        const rend = matchEnd(chunk, 'w:tr', rm.index), row = chunk.slice(rm.index, rend);
        const cells = [];
        const cre = /<w:tc\b(?=[\s>/])/g;
        let cm;
        while ((cm = cre.exec(row))) {
          const cend = matchEnd(row, 'w:tc', cm.index);
          cells.push(wordBlocks(row.slice(cm.index + 5, cend)).filter(b => b.kind !== 'table').map(b => b.runs.map(r => r.text).join('')).join('\n'));
          cre.lastIndex = cend;
        }
        rows.push(cells);
        rre.lastIndex = rend;
      }
      blocks.push({ kind: 'table', rows });
    } else blocks.push(wordParagraph(chunk));
    re.lastIndex = end;
  }
  return blocks;
}
async function inspectDocx(entries, r) {
  r.content = await wordContent(entries);
  const blocks = r.content.blocks;
  const deleted = [], inserted = [], hiddenText = [], authors = new Set();
  walkRuns(blocks, run => {
    if (run.del) { if (run.text) deleted.push(run.text); if (typeof run.del === 'string') authors.add(run.del); }
    if (run.ins && typeof run.ins === 'string') { if (run.text) inserted.push(run.text); authors.add(run.ins); }
    if (run.hidden && run.text) hiddenText.push(run.text);
  });
  if (deleted.length || inserted.length) r.hidden.push({ type: 'tracked', count: deleted.length + inserted.length, items: deleted, authors: [...authors] });
  if (hiddenText.length) r.hidden.push({ type: 'hiddenText', count: hiddenText.length, items: hiddenText });
  const comments = [];
  const cx = await readText(entries, 'word/comments.xml');
  for (const c of elements(cx, 'w:comment')) {
    const text = wordBlocks(c.inner).map(b => (b.runs || []).map(x => x.text).join('')).join('\n').trim();
    comments.push({ author: attr(c.open, 'w:author'), date: attr(c.open, 'w:date'), text });
    if (attr(c.open, 'w:author')) authors.add(attr(c.open, 'w:author'));
  }
  if (comments.length) r.hidden.push({ type: 'comments', count: comments.length, items: comments });
  const hf = [];
  for (const [name, e] of entries) if (/^word\/(header|footer)\d*\.xml$/.test(name)) {
    const text = wordBlocks(await entryText(e)).map(b => (b.runs || []).map(x => x.text).join('')).filter(Boolean).join(' / ').trim();
    if (text) hf.push({ where: name.includes('header') ? 'header' : 'footer', text });
  }
  if (hf.length) r.hidden.push({ type: 'headers', count: hf.length, items: hf });
  const notes = [];
  for (const file of ['word/footnotes.xml', 'word/endnotes.xml']) {
    const x = await readText(entries, file);
    for (const n of elements(x, file.includes('foot') ? 'w:footnote' : 'w:endnote')) {
      if (/w:type="(separator|continuationSeparator)"/.test(n.open)) continue;
      const text = wordBlocks(n.inner).map(b => (b.runs || []).map(y => y.text).join('')).join(' ').trim();
      if (text) notes.push(text);
    }
  }
  if (notes.length) r.hidden.push({ type: 'footnotes', count: notes.length, items: notes });
  if (authors.size) r.hidden.push({ type: 'authors', count: authors.size, items: [...authors] });
  const settings = await readText(entries, 'word/settings.xml');
  if (/<w:rsids>|w14:docId|w15:docId/.test(settings)) r.hidden.push({ type: 'rsids', count: (settings.match(/<w:rsid\b/g) || []).length });
  r.stats.paragraphs = blocks.filter(b => b.kind !== 'table' && b.kind !== 'pagebreak').length;
  const visible = []; walkRuns(blocks, x => { if (!x.del && !x.hidden && x.text) visible.push(x.text); });
  r.stats.words = visible.join(' ').split(/\s+/).filter(Boolean).length;
}

/* --- Excel --- */
async function inspectXlsx(entries, r) {
  r.content = await excelContent(entries);
  const sheets = r.content.sheets;
  const hiddenRows = sheets.reduce((n, s) => n + s.hiddenRows, 0), hiddenCols = sheets.reduce((n, s) => n + s.hiddenCols, 0);
  r.stats.sheets = sheets.length;
  const hs = sheets.filter(s => s.hidden);
  if (hs.length) r.hidden.push({ type: 'hiddenSheets', count: hs.length, items: hs.map(s => s.name), veryHidden: hs.filter(s => s.veryHidden).map(s => s.name) });
  if (hiddenRows) r.hidden.push({ type: 'hiddenRows', count: hiddenRows });
  if (hiddenCols) r.hidden.push({ type: 'hiddenCols', count: hiddenCols });
  const comments = [], authors = new Set();
  for (const [name, e] of entries) if (/^xl\/comments\d*\.xml$/.test(name)) {
    const x = await entryText(e);
    const auth = elements(x, 'author').map(a => unesc(a.inner));
    for (const c of elements(x, 'comment')) { const a = auth[+attr(c.open, 'authorId')] || ''; if (a) authors.add(a); comments.push({ author: a, ref: attr(c.open, 'ref'), text: elements(c.inner, 't').map(t => unesc(t.inner)).join('') }); }
  }
  if (comments.length) r.hidden.push({ type: 'comments', count: comments.length, items: comments });
  if (authors.size) r.hidden.push({ type: 'authors', count: authors.size, items: [...authors] });
  if ([...entries.keys()].some(n => n.startsWith('xl/externalLinks/'))) r.hidden.push({ type: 'externalLinks' });
  if ([...entries.keys()].some(n => /^xl\/vbaProject\.bin$/.test(n))) r.hidden.push({ type: 'macros' });
}

/* --- PowerPoint --- */
async function inspectPptx(entries, r) {
  r.content = await pptContent(entries);
  const slides = r.content.slides;
  r.stats.slides = slides.length;
  const hs = slides.filter(s => s.hidden);
  if (hs.length) r.hidden.push({ type: 'hiddenSlides', count: hs.length, items: hs.map(s => String(s.n)) });
  const notes = slides.filter(s => s.notes.length);
  if (notes.length) r.hidden.push({ type: 'notes', count: notes.length, items: notes.map(s => `#${s.n} : ` + s.notes.join(' ')) });
  const comments = [], authors = new Set();
  const ca = elements(await readText(entries, 'ppt/commentAuthors.xml'), 'p:cmAuthor');
  const authById = {}; for (const a of ca) authById[attr(a.open, 'id')] = attr(a.open, 'name');
  for (const [name, e] of entries) if (/^ppt\/comments\/.*\.xml$/.test(name)) {
    const x = await entryText(e);
    for (const c of elements(x, 'p:cm')) { const a = authById[attr(c.open, 'authorId')] || ''; if (a) authors.add(a); comments.push({ author: a, date: attr(c.open, 'dt'), text: firstText(c.inner, 'p:text') }); }
  }
  if (comments.length) r.hidden.push({ type: 'comments', count: comments.length, items: comments });
  if (authors.size) r.hidden.push({ type: 'authors', count: authors.size, items: [...authors] });
  if ([...entries.keys()].some(n => /^ppt\/vbaProject\.bin$/.test(n))) r.hidden.push({ type: 'macros' });
}

async function inspectOoxml(b, entries, format, name) {
  const r = { kind: 'ooxml', format, name, size: b.length, meta: {}, stats: {}, hidden: [], warnings: [], content: null, images: [], cleanable: true };
  const core = await readText(entries, 'docProps/core.xml');
  for (const [tag, key] of Object.entries(CORE_FIELDS)) { const v = firstText(core, tag); if (v) r.meta[key] = v; }
  const app = await readText(entries, 'docProps/app.xml');
  for (const [tag, key] of Object.entries(APP_FIELDS)) { const v = firstText(app, tag); if (v) r.meta[key] = v; }
  if (r.meta.editingMinutes) r.meta.editingMinutes = +r.meta.editingMinutes;
  for (const k of ['pages', 'words', 'characters', 'paragraphs', 'lines', 'slides', 'notesCount', 'hiddenSlidesCount']) if (r.meta[k] !== undefined) { r.stats[k] = +r.meta[k]; delete r.meta[k]; }
  const custom = await readText(entries, 'docProps/custom.xml');
  const props = elements(custom, 'property').map(p => ({ name: attr(p.open, 'name'), value: stripTags(p.inner).trim() })).filter(p => p.value && !/^_/.test(p.name));
  if (props.length) r.hidden.push({ type: 'customProps', count: props.length, items: props.map(p => p.name + ' : ' + p.value) });
  const rootRels = await readText(entries, '_rels/.rels');
  const thumbRel = Object.values(relsOf(rootRels)).find(x => /thumbnail/i.test(x.type));
  if (thumbRel) { const path = resolve('', thumbRel.target); const e = entries.get(path); if (e) { r.hidden.push({ type: 'thumbnail', size: e.size }); r._thumb = path; } }
  for (const [n, e] of entries) {
    const m = /^(?:word|xl|ppt)\/media\/[^/]+\.(\w+)$/i.exec(n);
    if (m && IMG_MIME[m[1].toLowerCase()] && r.images.length < 40) r.images.push({ name: n.split('/').pop(), mime: IMG_MIME[m[1].toLowerCase()], size: e.size, entry: e });
  }
  if (format === 'docx') await inspectDocx(entries, r);
  else if (format === 'xlsx') await inspectXlsx(entries, r);
  else await inspectPptx(entries, r);
  return r;
}

async function cleanOoxml(b, entries, r) {
  const removed = [];
  const items = [];
  for (const [name, e] of entries) {
    if (name === r._thumb) { removed.push('thumbnail'); continue; }
    if (name === 'docProps/core.xml') {
      const x = await entryText(e), y = removeElements(x, CORE_REMOVE);
      if (y !== x) removed.push('core');
      items.push({ name, bytes: enc.encode(y) }); continue;
    }
    if (name === 'docProps/app.xml') {
      const x = await entryText(e), y = removeElements(x, APP_REMOVE);
      if (y !== x) removed.push('app');
      items.push({ name, bytes: enc.encode(y) }); continue;
    }
    if (name === 'docProps/custom.xml') {
      const x = await entryText(e);
      if (/<property\b/.test(x)) { removed.push('custom'); items.push({ name, bytes: enc.encode(x.replace(/<property\b[\s\S]*<\/property>\s*/g, '')) }); }
      else items.push({ name, copy: e });
      continue;
    }
    if (name === '_rels/.rels' && r._thumb) {
      const x = await entryText(e);
      items.push({ name, bytes: enc.encode(x.replace(/<Relationship\b[^>]*thumbnail[^>]*\/>\s*/gi, '')) }); continue;
    }
    if (name === 'word/settings.xml') {
      const x = await entryText(e);
      const y = x.replace(/<w:rsids>[\s\S]*?<\/w:rsids>\s*/g, '').replace(/<w1[45]:docId\b[^>]*\/>\s*/g, '');
      if (y !== x) removed.push('rsids');
      items.push({ name, bytes: enc.encode(y) }); continue;
    }
    items.push({ name, copy: e });
  }
  return { bytes: writeZip(items), removed };
}

/* ======================================================================
   OpenDocument (odt, ods, odp)
   ====================================================================== */
const ODF_FIELDS = { 'meta:initial-creator': 'author', 'dc:creator': 'lastModifiedBy', 'meta:creation-date': 'created', 'dc:date': 'modified', 'meta:print-date': 'printed', 'meta:printed-by': 'printedBy', 'meta:editing-cycles': 'revision', 'meta:editing-duration': 'editingDuration', 'meta:generator': 'application', 'dc:title': 'title', 'dc:subject': 'subject', 'dc:description': 'description', 'meta:keyword': 'keywords', 'dc:language': 'language', 'meta:template': 'template' };
const ODF_REMOVE = ['meta:initial-creator', 'dc:creator', 'meta:creation-date', 'dc:date', 'meta:print-date', 'meta:printed-by', 'meta:editing-cycles', 'meta:editing-duration', 'dc:title', 'dc:subject', 'dc:description', 'meta:keyword', 'meta:user-defined', 'meta:template'];

function odfText(xml) {
  // <text:s text:c="n"/>, <text:tab/>, <text:line-break/>, puis on retire les balises
  return unesc(xml.replace(/<text:s\b[^>]*?text:c="(\d+)"[^>]*\/>/g, (m, n) => ' '.repeat(+n)).replace(/<text:s\b[^>]*\/>/g, ' ').replace(/<text:tab\b[^>]*\/>/g, '\t').replace(/<text:line-break\b[^>]*\/>/g, '\n')
    .replace(/<office:annotation\b[\s\S]*?<\/office:annotation>/g, '').replace(/<text:tracked-changes\b[\s\S]*?<\/text:tracked-changes>/g, '').replace(/<[^>]+>/g, ''));
}
async function inspectOdf(b, entries, format, name) {
  const r = { kind: 'odf', format, name, size: b.length, meta: {}, stats: {}, hidden: [], warnings: [], content: null, images: [], cleanable: true };
  const meta = await readText(entries, 'meta.xml');
  for (const [tag, key] of Object.entries(ODF_FIELDS)) { const v = firstText(meta, tag); if (v) r.meta[key] = v; }
  if (r.meta.editingDuration) { const d = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(r.meta.editingDuration); if (d) r.meta.editingMinutes = (+d[1] || 0) * 60 + (+d[2] || 0); delete r.meta.editingDuration; }
  const stat = /<meta:document-statistic\b([^>]*)\/?>/.exec(meta);
  if (stat) for (const [a, k] of [['meta:page-count', 'pages'], ['meta:word-count', 'words'], ['meta:paragraph-count', 'paragraphs'], ['meta:table-count', 'tables'], ['meta:image-count', 'imageCount']]) { const v = attr(stat[1], a); if (v) r.stats[k] = +v; }
  const user = elements(meta, 'meta:user-defined').map(u => ({ name: attr(u.open, 'meta:name'), value: unesc(u.inner).trim() })).filter(u => u.value);
  if (user.length) r.hidden.push({ type: 'customProps', count: user.length, items: user.map(u => u.name + ' : ' + u.value) });
  const thumb = entries.get('Thumbnails/thumbnail.png');
  if (thumb) { r.hidden.push({ type: 'thumbnail', size: thumb.size }); r._thumb = 'Thumbnails/thumbnail.png'; }
  for (const [n, e] of entries) { const m = /^Pictures\/[^/]+\.(\w+)$/i.exec(n); if (m && IMG_MIME[m[1].toLowerCase()] && r.images.length < 40) r.images.push({ name: n.split('/').pop(), mime: IMG_MIME[m[1].toLowerCase()], size: e.size, entry: e }); }
  const content = await readText(entries, 'content.xml');
  const authors = new Set();
  const comments = elements(content, 'office:annotation').map(a => { const au = firstText(a.inner, 'dc:creator'); if (au) authors.add(au); return { author: au, date: firstText(a.inner, 'dc:date'), text: elements(a.inner, 'text:p').map(p => odfText(p.inner)).join('\n').trim() }; });
  if (comments.length) r.hidden.push({ type: 'comments', count: comments.length, items: comments });
  const tc = /<text:tracked-changes\b[\s\S]*?<\/text:tracked-changes>/.exec(content);
  if (tc) {
    const regions = elements(tc[0], 'text:changed-region');
    const deleted = [];
    for (const reg of regions) { const au = firstText(reg.inner, 'dc:creator'); if (au) authors.add(au); for (const d of elements(reg.inner, 'text:deletion')) { const t = elements(d.inner, 'text:p').map(p => odfText(p.inner)).join(' ').trim(); if (t) deleted.push(t); } }
    if (regions.length) r.hidden.push({ type: 'tracked', count: regions.length, items: deleted, authors: [...authors] });
  }
  if (authors.size) r.hidden.push({ type: 'authors', count: authors.size, items: [...authors] });
  if (format === 'odt') {
    r.content = await odtContent(entries);
    const blocks = r.content.blocks;
    r.stats.paragraphs = r.stats.paragraphs || blocks.filter(b => b.kind !== 'table' && b.kind !== 'pagebreak').length;
    const hf = r.content.headers.concat(r.content.footers);
    const hfText = (list, where) => { const texts = []; walkRuns(list, x => { if (x.text) texts.push(x.text); }); const text = texts.join(' ').trim(); return text ? [{ where, text }] : []; };
    const items = hfText(r.content.headers, 'header').concat(hfText(r.content.footers, 'footer'));
    if (hf.length && items.length) r.hidden.push({ type: 'headers', count: items.length, items });
    if (r.content.footnotes.length) { const notes = r.content.footnotes.map(f => { const texts = []; walkRuns(f.blocks, x => { if (x.text) texts.push(x.text); }); return texts.join(' ').trim(); }).filter(Boolean); if (notes.length) r.hidden.push({ type: 'footnotes', count: notes.length, items: notes }); }
  } else if (format === 'ods') {
    r.content = await odsContent(entries);
    const sheets = r.content.sheets;
    const hiddenRows = sheets.reduce((n, s) => n + s.hiddenRows, 0), hiddenCols = sheets.reduce((n, s) => n + s.hiddenCols, 0);
    r.stats.sheets = sheets.length;
    const hs = sheets.filter(s => s.hidden);
    if (hs.length) r.hidden.push({ type: 'hiddenSheets', count: hs.length, items: hs.map(s => s.name) });
    if (hiddenRows) r.hidden.push({ type: 'hiddenRows', count: hiddenRows });
    if (hiddenCols) r.hidden.push({ type: 'hiddenCols', count: hiddenCols });
  } else {
    r.content = await odpContent(entries);
    const slides = r.content.slides;
    r.stats.slides = slides.length;
    const notes = slides.filter(s => s.notes.length);
    if (notes.length) r.hidden.push({ type: 'notes', count: notes.length, items: notes.map(s => `#${s.n} : ` + s.notes.join(' ')) });
  }
  return r;
}
async function cleanOdf(b, entries, r) {
  const removed = [];
  const items = [];
  for (const [name, e] of entries) {
    if (name === r._thumb || (r._thumb && name === 'Thumbnails/')) { removed.push('thumbnail'); continue; }
    if (name === 'meta.xml') {
      const x = await entryText(e), y = removeElements(x, ODF_REMOVE);
      if (y !== x) removed.push('meta');
      items.push({ name, bytes: enc.encode(y) }); continue;
    }
    if (name === 'META-INF/manifest.xml' && r._thumb) {
      const x = await entryText(e);
      items.push({ name, bytes: enc.encode(x.replace(/<manifest:file-entry\b[^>]*manifest:full-path="Thumbnails\/[^"]*"[^>]*\/>\s*/g, '')) }); continue;
    }
    items.push({ name, copy: e });
  }
  return { bytes: writeZip(items), removed };
}

/* ======================================================================
   API
   ====================================================================== */
/** Rapport complet sur un document. */
export async function inspectDocument(b, name = '') {
  const format = await detectDocument(b);
  if (!format || format === 'zip') return { kind: 'unknown', format: format || 'unknown', name, size: b.length, supported: false };
  let r;
  if (format === 'pdf') r = inspectPdf(b, name);
  else {
    const entries = readZip(b);
    r = OOXML[Object.keys(OOXML).find(k => OOXML[k] === format)] ? await inspectOoxml(b, entries, format, name) : await inspectOdf(b, entries, format, name);
    r._entries = entries;
  }
  r.supported = true;
  return r;
}

/** Copie nettoyée : { bytes, removed } ; les contenus (texte, commentaires, révisions) ne sont pas touchés. */
export async function cleanDocument(b, r) {
  if (r.kind === 'pdf') return cleanPdf(b, r);
  const entries = r._entries || readZip(b);
  return r.kind === 'ooxml' ? cleanOoxml(b, entries, r) : cleanOdf(b, entries, r);
}

/** Octets d'une image intégrée (pour l'aperçu). */
export async function imageBytes(img) { return entryBytes(img.entry); }

/** Les champs qui identifient quelqu'un ou quelque chose, pour vérifier une copie nettoyée. */
export const META_SENSITIVE = ['author', 'lastModifiedBy', 'company', 'manager', 'title', 'subject', 'keywords', 'description', 'category', 'status', 'created', 'modified', 'printed', 'printedBy', 'revision', 'editingMinutes', 'template', 'hyperlinkBase', 'identifier', 'documentId', 'instanceId', 'originalDocumentId', 'metadataDate', 'sourceModified', 'comments', 'rights', 'position', 'creatorTool', 'producer', 'creator', 'application'];
