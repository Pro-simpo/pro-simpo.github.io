/* Contenu mis en forme des documents (Word, Excel, PowerPoint, LibreOffice), pour l'aperçu « comme dans le logiciel ».
   Lecture par expressions régulières (pas de DOMParser), aucune bibliothèque. Les unités sont converties en points (pt).
   Modèle produit :
     texte   : { type:'text', page:{wPt,hPt,mPt:[haut,droite,bas,gauche]}, font, sizePt, blocks, headers, footers, footnotes }
       bloc  : { kind:'p'|'h'|'li'|'table'|'pagebreak', level, style:{align,left,first,before,after,line}, marker, runs, rows, borders, widths }
       run   : { text, b,i,u,strike,color,bg,size,font,sup,sub,caps, del,ins,hidden, img:{entry,mime,wPt,hPt}, footnote }
     feuilles: { type:'sheets', sheets:[{ name, hidden, veryHidden, rows:[{n,hidden,hPt,cells:[{v,f,b,i,color,bg,align,colspan,rowspan,skip}]}], cols, colWidths:[pt], hiddenColIdx, truncated }] }
     diapos  : { type:'slides', wPt, hPt, slides:[{ n, hidden, bg, shapes:[{x,y,w,h (0..1), fill, img, paras:[{align,marker,level,runs}] }], paragraphs:[texte], notes:[texte] }] } */
import { entryText } from './zip.js';

/* ---------- XML ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unesc = s => String(s).replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (m, e) => { if (e[0] === '#') { const n = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; } return ENT[e] !== undefined ? ENT[e] : m; });
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function attr(open, name) { const m = new RegExp('(?:^|\\s)' + escRe(name) + '\\s*=\\s*"([^"]*)"').exec(open) || new RegExp('(?:^|\\s)' + escRe(name) + "\\s*=\\s*'([^']*)'").exec(open); return m ? unesc(m[1]) : ''; }
function elements(xml, tag) {
  const out = [], re = new RegExp('<' + escRe(tag) + '(\\s[^>]*?)?\\s*(/?)>', 'g');
  let m;
  while ((m = re.exec(xml))) {
    if (m[2] === '/') { out.push({ open: m[1] || '', inner: '', start: m.index, end: re.lastIndex }); continue; }
    const end = matchEnd(xml, tag, m.index);
    const closeLen = ('</' + tag + '>').length;
    out.push({ open: m[1] || '', inner: xml.slice(re.lastIndex, end - closeLen), start: m.index, end });
    re.lastIndex = end;
  }
  return out;
}
function matchEnd(xml, tag, start) {
  const re = new RegExp('<(/?)' + escRe(tag) + '(?=[\\s>/])[^>]*?(/?)>', 'g');
  re.lastIndex = start;
  let depth = 0, m;
  while ((m = re.exec(xml))) {
    if (m[2] === '/') { if (depth === 0) return re.lastIndex; continue; }
    if (m[1] === '/') { depth--; if (depth === 0) return re.lastIndex; } else depth++;
  }
  return xml.length;
}
const first = (xml, tag) => elements(xml, tag)[0];
const firstText = (xml, tag) => { const e = first(xml, tag); return e ? unesc(e.inner.replace(/<[^>]+>/g, '')).trim() : ''; };
const stripTags = s => unesc(s.replace(/<[^>]+>/g, ''));
const has = (xml, tag) => new RegExp('<' + escRe(tag) + '(?=[\\s>/])').test(xml);
/** Balise simple présente et pas désactivée (w:b, w:b w:val="0"…). */
function flag(xml, tag) { const e = first(xml, tag); if (!e) return false; const v = attr(e.open, 'w:val'); return !(v === '0' || v === 'false' || v === 'off'); }
function relsOf(xml) { const map = {}; for (const el of elements(xml, 'Relationship')) map[attr(el.open, 'Id')] = { target: attr(el.open, 'Target'), type: attr(el.open, 'Type') }; return map; }
function resolve(base, target) { if (target.startsWith('/')) return target.slice(1); const parts = base ? base.split('/') : [], t = target.split('/'); for (const p of t) { if (p === '..') parts.pop(); else if (p !== '.') parts.push(p); } return parts.join('/'); }
async function readText(entries, name) { const e = entries.get(name); return e ? entryText(e) : ''; }
const IMG_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };
function imageRef(entries, path) { const ext = (path.split('.').pop() || '').toLowerCase(); const entry = entries.get(path); return entry && IMG_MIME[ext] ? { entry, mime: IMG_MIME[ext], name: path.split('/').pop() } : null; }
const twip = v => (v === '' || v === undefined ? undefined : +v / 20);          // twips → pt
const emu = v => (v === '' || v === undefined ? undefined : +v / 12700);        // EMU → pt
const hexColor = v => (v && /^[0-9A-Fa-f]{6}$/.test(v) ? '#' + v : undefined);
const HIGHLIGHT = { yellow: '#ffff00', green: '#00ff00', cyan: '#00ffff', magenta: '#ff00ff', blue: '#0000ff', red: '#ff0000', darkBlue: '#000080', darkCyan: '#008080', darkGreen: '#008000', darkMagenta: '#800080', darkRed: '#800000', darkYellow: '#808000', darkGray: '#808080', lightGray: '#c0c0c0', black: '#000000' };
function unitPt(v) {
  if (!v) return undefined;
  const m = /^(-?[\d.]+)\s*(cm|mm|in|pt|px|%)?$/.exec(String(v).trim());
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  return ({ cm: n * 28.3465, mm: n * 2.83465, in: n * 72, pt: n, px: n * 0.75, '%': n, undefined: n })[m[2]];
}
const clean = o => { for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === false || o[k] === '') delete o[k]; return o; };
const runText = r => r.text || (r.img ? '' : '');
export const blocksText = blocks => blocks.flatMap(b => b.kind === 'table' ? b.rows.flatMap(r => r.cells.map(c => blocksText(c.blocks))) : [(b.runs || []).map(runText).join('')]).filter(s => s && s.trim());
export function walkRuns(blocks, fn) { for (const b of blocks) { if (b.kind === 'table') { for (const r of b.rows) for (const c of r.cells) walkRuns(c.blocks, fn); } else for (const r of b.runs || []) fn(r, b); } }

/* ======================================================================
   WORD
   ====================================================================== */
function parseRPr(xml) {
  if (!xml) return {};
  const color = attr((first(xml, 'w:color') || {}).open || '', 'w:val');
  const hl = attr((first(xml, 'w:highlight') || {}).open || '', 'w:val');
  const shd = attr((first(xml, 'w:shd') || {}).open || '', 'w:fill');
  const u = first(xml, 'w:u'); const sz = attr((first(xml, 'w:sz') || {}).open || '', 'w:val');
  const fonts = first(xml, 'w:rFonts'); const va = attr((first(xml, 'w:vertAlign') || {}).open || '', 'w:val');
  return clean({
    b: flag(xml, 'w:b'), i: flag(xml, 'w:i'), u: !!(u && attr(u.open, 'w:val') !== 'none'), strike: flag(xml, 'w:strike') || flag(xml, 'w:dstrike'),
    color: hexColor(color), bg: HIGHLIGHT[hl] || hexColor(shd), size: sz ? +sz / 2 : undefined,
    font: fonts ? (attr(fonts.open, 'w:ascii') || attr(fonts.open, 'w:hAnsi') || attr(fonts.open, 'w:cs')) : undefined,
    sup: va === 'superscript', sub: va === 'subscript', caps: flag(xml, 'w:caps'), hidden: flag(xml, 'w:vanish'),
    rStyle: attr((first(xml, 'w:rStyle') || {}).open || '', 'w:val')
  });
}
function parsePPr(xml) {
  if (!xml) return {};
  const jc = attr((first(xml, 'w:jc') || {}).open || '', 'w:val');
  const ind = first(xml, 'w:ind'); const sp = first(xml, 'w:spacing'); const num = first(xml, 'w:numPr');
  return clean({
    align: ({ left: 'left', start: 'left', center: 'center', right: 'right', end: 'right', both: 'justify', distribute: 'justify' })[jc],
    left: ind ? twip(attr(ind.open, 'w:left') || attr(ind.open, 'w:start')) : undefined, first: ind ? twip(attr(ind.open, 'w:firstLine')) : undefined, hanging: ind ? twip(attr(ind.open, 'w:hanging')) : undefined,
    before: sp ? twip(attr(sp.open, 'w:before')) : undefined, after: sp ? twip(attr(sp.open, 'w:after')) : undefined,
    line: sp && attr(sp.open, 'w:line') && (attr(sp.open, 'w:lineRule') || 'auto') === 'auto' ? +attr(sp.open, 'w:line') / 240 : undefined,
    numId: num ? attr((first(num.inner, 'w:numId') || {}).open || '', 'w:val') : undefined, ilvl: num ? +attr((first(num.inner, 'w:ilvl') || {}).open || '', 'w:val') || 0 : undefined,
    pStyle: attr((first(xml, 'w:pStyle') || {}).open || '', 'w:val'), pageBreakBefore: flag(xml, 'w:pageBreakBefore'),
    shd: hexColor(attr((first(xml, 'w:shd') || {}).open || '', 'w:fill'))
  });
}
async function wordStyles(entries) {
  const xml = await readText(entries, 'word/styles.xml');
  const styles = {};
  for (const st of elements(xml, 'w:style')) {
    const id = attr(st.open, 'w:styleId');
    styles[id] = { type: attr(st.open, 'w:type'), name: attr((first(st.inner, 'w:name') || {}).open || '', 'w:val'), basedOn: attr((first(st.inner, 'w:basedOn') || {}).open || '', 'w:val'),
      rPr: parseRPr((first(st.inner, 'w:rPr') || {}).inner || ''), pPr: parsePPr((first(st.inner, 'w:pPr') || {}).inner || ''), isDefault: attr(st.open, 'w:default') === '1' };
  }
  const dd = first(xml, 'w:docDefaults');
  const defaults = { rPr: parseRPr(dd ? (first(dd.inner, 'w:rPr') || {}).inner || '' : ''), pPr: parsePPr(dd ? (first(dd.inner, 'w:pPr') || {}).inner || '' : '') };
  const chain = (id, seen = new Set()) => { const s = styles[id]; if (!s || seen.has(id)) return []; seen.add(id); return [...chain(s.basedOn, seen), s]; };
  const resolveR = id => Object.assign({}, ...chain(id).map(s => s.rPr));
  const resolveP = id => Object.assign({}, ...chain(id).map(s => s.pPr));
  const defaultPara = Object.keys(styles).find(k => styles[k].type === 'paragraph' && styles[k].isDefault) || 'Normal';
  return { styles, defaults, resolveR, resolveP, defaultPara };
}
async function wordNumbering(entries) {
  const xml = await readText(entries, 'word/numbering.xml');
  const abstracts = {};
  for (const a of elements(xml, 'w:abstractNum')) {
    const lvls = {};
    for (const l of elements(a.inner, 'w:lvl')) lvls[+attr(l.open, 'w:ilvl')] = { fmt: attr((first(l.inner, 'w:numFmt') || {}).open || '', 'w:val') || 'decimal', text: attr((first(l.inner, 'w:lvlText') || {}).open || '', 'w:val'), start: +attr((first(l.inner, 'w:start') || {}).open || '', 'w:val') || 1 };
    abstracts[attr(a.open, 'w:abstractNumId')] = lvls;
  }
  const nums = {};
  for (const n of elements(xml, 'w:num')) nums[attr(n.open, 'w:numId')] = abstracts[attr((first(n.inner, 'w:abstractNumId') || {}).open || '', 'w:val')] || {};
  return nums;
}
const roman = n => { const t = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, r] of t) while (n >= v) { s += r; n -= v; } return s; };
const letter = n => String.fromCharCode(64 + ((n - 1) % 26) + 1);
function fmtNum(fmt, n) {
  switch (fmt) { case 'lowerLetter': return letter(n).toLowerCase(); case 'upperLetter': return letter(n); case 'lowerRoman': return roman(n).toLowerCase(); case 'upperRoman': return roman(n); case 'bullet': return '•'; case 'none': return ''; default: return String(n); }
}
const BULLETS = ['•', '◦', '▪', '•', '◦', '▪', '•', '◦', '▪'];

function wordRunsOf(inner, ctx, paraR) {
  const regions = (tag, out) => { let m; const re = new RegExp('<' + tag + '\\b([^>]*)>', 'g'); while ((m = re.exec(inner))) out.push([m.index, matchEnd(inner, tag, m.index), attr(m[1], 'w:author') || true]); };
  const dels = [], ins = []; regions('w:del', dels); regions('w:ins', ins);
  const runs = [];
  const re = /<w:r\b(?:\s[^>]*)?>([\s\S]*?)<\/w:r>|<w:br\s+w:type="page"\s*\/>/g;
  let m;
  while ((m = re.exec(inner))) {
    if (m[1] === undefined) { runs.push({ pagebreak: true }); continue; }
    const body = m[1];
    const rPrX = (first(body, 'w:rPr') || {}).inner || '';
    const own = parseRPr(rPrX);
    const props = Object.assign({}, paraR, own.rStyle ? ctx.styles.resolveR(own.rStyle) : {}, own);
    delete props.rStyle;
    const pos = m.index;
    const del = dels.find(d => pos >= d[0] && pos < d[1]), inz = ins.find(d => pos >= d[0] && pos < d[1]);
    const base = clean({ ...props, del: del ? del[2] : false, ins: inz ? inz[2] : false });
    let text = '';
    const flush = () => { if (text) { runs.push({ ...base, text }); text = ''; } };
    const tre = /<w:(t|delText|tab|br|cr|noBreakHyphen|softHyphen|drawing|pict|footnoteReference|endnoteReference|sym)\b([^>]*?)(\/?)>/g;
    let tm;
    while ((tm = tre.exec(body))) {
      const tag = tm[1];
      if (tag === 'tab') text += '\t';
      else if (tag === 'br' || tag === 'cr') { if (attr(tm[2], 'w:type') === 'page') { flush(); runs.push({ pagebreak: true }); } else text += '\n'; }
      else if (tag === 'noBreakHyphen') text += '‑';
      else if (tag === 'sym') text += '•';
      else if (tag === 'footnoteReference' || tag === 'endnoteReference') { flush(); runs.push({ ...base, text: '', footnote: (tag === 'footnoteReference' ? 'f' : 'e') + attr(tm[2], 'w:id'), sup: true }); }
      else if (tag === 'drawing' || tag === 'pict') {
        if (tm[3] === '/') continue;
        const close = body.indexOf('</w:' + tag + '>', tre.lastIndex); if (close < 0) break;
        const dx = body.slice(tre.lastIndex, close); tre.lastIndex = close;
        const rid = attr((first(dx, 'a:blip') || {}).open || '', 'r:embed') || attr((first(dx, 'v:imagedata') || {}).open || '', 'r:id');
        const rel = rid && ctx.rels[rid];
        let wPt, hPt;
        const ext = first(dx, 'wp:extent');
        if (ext) { wPt = emu(attr(ext.open, 'cx')); hPt = emu(attr(ext.open, 'cy')); }
        else { const st = attr((first(dx, 'v:shape') || {}).open || '', 'style'); const w = /width:([\d.]+)(pt|px)/.exec(st), h = /height:([\d.]+)(pt|px)/.exec(st); if (w) wPt = unitPt(w[1] + w[2]); if (h) hPt = unitPt(h[1] + h[2]); }
        const img = rel ? imageRef(ctx.entries, resolve('word', rel.target)) : null;
        flush();
        if (img) runs.push({ ...base, text: '', img: { ...img, wPt, hPt } });
      } else if (tm[3] !== '/') { const close = body.indexOf('</w:' + tag + '>', tre.lastIndex); if (close < 0) break; text += unesc(body.slice(tre.lastIndex, close)); tre.lastIndex = close; }
    }
    flush();
  }
  return runs;
}
function wordParagraph(pxml, ctx) {
  const open = /^<w:p\b[^>]*>/.exec(pxml);
  const inner = pxml.slice(open ? open[0].length : 0);
  const pPrX = (first(inner, 'w:pPr') || {}).inner || '';
  const own = parsePPr(pPrX);
  const styleId = own.pStyle || ctx.styles.defaultPara;
  const st = ctx.styles.styles[styleId];
  const style = Object.assign({}, ctx.styles.defaults.pPr, ctx.styles.resolveP(styleId), own);
  const paraR = Object.assign({}, ctx.styles.defaults.rPr, ctx.styles.resolveR(styleId), parseRPr((first(pPrX, 'w:rPr') || {}).inner || ''));
  delete paraR.rStyle; delete paraR.hidden;
  let kind = 'p', level = 0;
  const name = (st && st.name) || styleId || '';
  const hm = /^(?:heading|titre|überschrift|encabezado|heading )\s?(\d)$/i.exec(name) || /^(?:Heading|Titre)(\d)$/i.exec(styleId || '');
  if (hm) { kind = 'h'; level = +hm[1]; } else if (/^(Title|Titre)$/i.test(name) || /^(Title|Titre)$/i.test(styleId || '')) { kind = 'h'; level = 0; }
  let marker;
  if (style.numId !== undefined && style.numId !== '0') {
    const lvl = (ctx.nums[style.numId] || {})[style.ilvl || 0];
    const c = ctx.counters[style.numId] || (ctx.counters[style.numId] = {});
    const il = style.ilvl || 0;
    c[il] = (c[il] || ((lvl && lvl.start) || 1) - 1) + 1;
    for (const k of Object.keys(c)) if (+k > il) delete c[k];
    if (lvl && lvl.fmt === 'bullet') marker = BULLETS[il % BULLETS.length];
    else if (lvl) marker = (lvl.text || '%1.').replace(/%(\d)/g, (m, d) => fmtNum(lvl.fmt, c[+d - 1] || 1));
    else marker = BULLETS[il % BULLETS.length];
    kind = 'li'; level = il;
    if (style.left === undefined) style.left = 36 * (il + 1);
  }
  const runs = wordRunsOf(inner, ctx, paraR);
  return { kind, level, style: clean({ align: style.align, left: style.left, first: style.first, hanging: style.hanging, before: style.before, after: style.after, line: style.line, shd: style.shd, pageBreakBefore: style.pageBreakBefore }), marker, runs };
}
function wordBlocks(xml, ctx) {
  const blocks = [];
  const re = /<w:(p|tbl)\b(?=[\s>/])/g;
  let m;
  while ((m = re.exec(xml))) {
    const tag = 'w:' + m[1], end = matchEnd(xml, tag, m.index), chunk = xml.slice(m.index, end);
    if (m[1] === 'tbl') {
      const tblPr = (first(chunk, 'w:tblPr') || {}).inner || '';
      const borders = has(tblPr, 'w:tblBorders') || /Grid|Grille|Table/i.test(attr((first(tblPr, 'w:tblStyle') || {}).open || '', 'w:val'));
      const grid = first(chunk, 'w:tblGrid');
      const widths = grid ? elements(grid.inner, 'w:gridCol').map(g => twip(attr(g.open, 'w:w'))) : [];
      const rows = [];
      const rre = /<w:tr\b(?=[\s>/])/g;
      let rm;
      while ((rm = rre.exec(chunk))) {
        const rend = matchEnd(chunk, 'w:tr', rm.index), row = chunk.slice(rm.index, rend);
        const cells = [];
        const cre = /<w:tc\b(?=[\s>/])/g;
        let cm;
        while ((cm = cre.exec(row))) {
          const cend = matchEnd(row, 'w:tc', cm.index), cx = row.slice(cm.index, cend);
          const tcPr = (first(cx, 'w:tcPr') || {}).inner || '';
          const vm = first(tcPr, 'w:vMerge');
          const inner = cx.replace(/^<w:tc\b[^>]*>/, '').replace(/<w:tcPr>[\s\S]*?<\/w:tcPr>/, '');
          cells.push(clean({ blocks: wordBlocks(inner, ctx), colspan: +attr((first(tcPr, 'w:gridSpan') || {}).open || '', 'w:val') || 1, bg: hexColor(attr((first(tcPr, 'w:shd') || {}).open || '', 'w:fill')), width: twip(attr((first(tcPr, 'w:tcW') || {}).open || '', 'w:w')), vmerge: vm ? (attr(vm.open, 'w:val') === 'restart' ? 'start' : 'cont') : undefined, borders: has(tcPr, 'w:tcBorders') }));
          cre.lastIndex = cend;
        }
        rows.push({ cells, header: has((first(row, 'w:trPr') || {}).inner || '', 'w:tblHeader') });
        rre.lastIndex = rend;
      }
      // fusions verticales : la cellule « cont » s'efface et allonge celle du dessus, à la même colonne de grille
      const gridCol = cells => { let g = 0; return cells.map(c => { const at = g; g += c.colspan || 1; return at; }); };
      const cols = rows.map(rw => gridCol(rw.cells));
      for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].cells.length; c++) {
        const cell = rows[r].cells[c];
        if (cell.vmerge !== 'cont') continue;
        cell.skip = true;
        for (let k = r - 1; k >= 0; k--) { const idx = cols[k].indexOf(cols[r][c]); const up = idx >= 0 ? rows[k].cells[idx] : null; if (up && !up.skip) { up.rowspan = (up.rowspan || 1) + 1; break; } }
      }
      blocks.push({ kind: 'table', rows, borders, widths });
    } else {
      const p = wordParagraph(chunk, ctx);
      const parts = [];
      let cur = [];
      for (const r of p.runs) { if (r.pagebreak) { parts.push(cur); cur = []; } else cur.push(r); }
      parts.push(cur);
      parts.forEach((runs, i) => { if (i > 0) blocks.push({ kind: 'pagebreak' }); if (runs.length || i === 0) blocks.push({ ...p, runs }); });
      if (p.style.pageBreakBefore) blocks.splice(blocks.length - parts.length, 0, { kind: 'pagebreak' });
    }
    re.lastIndex = end;
  }
  return blocks;
}
/** Contenu d'un docx : modèle « texte ». */
export async function wordContent(entries) {
  const doc = await readText(entries, 'word/document.xml');
  const ctx = { entries, styles: await wordStyles(entries), nums: await wordNumbering(entries), rels: relsOf(await readText(entries, 'word/_rels/document.xml.rels')), counters: {} };
  const bodyEl = first(doc, 'w:body');
  let body = bodyEl ? bodyEl.inner : doc;
  const sect = first(body, 'w:sectPr');
  body = body.replace(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/g, '');
  const out = { type: 'text', blocks: wordBlocks(body, ctx), headers: [], footers: [], footnotes: [], font: ctx.styles.defaults.rPr.font || 'Calibri', sizePt: ctx.styles.defaults.rPr.size || 11, page: { wPt: 595, hPt: 842, mPt: [72, 72, 72, 72] } };
  if (sect) {
    const sz = first(sect.inner, 'w:pgSz'), mar = first(sect.inner, 'w:pgMar');
    if (sz) out.page = { ...out.page, wPt: twip(attr(sz.open, 'w:w')) || 595, hPt: twip(attr(sz.open, 'w:h')) || 842 };
    if (mar) out.page.mPt = [twip(attr(mar.open, 'w:top')) || 72, twip(attr(mar.open, 'w:right')) || 72, twip(attr(mar.open, 'w:bottom')) || 72, twip(attr(mar.open, 'w:left')) || 72];
    for (const ref of elements(sect.inner, 'w:headerReference').concat(elements(sect.inner, 'w:footerReference'))) {
      if (attr(ref.open, 'w:type') !== 'default') continue;
      const rel = ctx.rels[attr(ref.open, 'r:id')]; if (!rel) continue;
      const path = resolve('word', rel.target);
      const hctx = { ...ctx, rels: relsOf(await readText(entries, path.replace(/([^/]+)$/, '_rels/$1.rels'))) };
      const blocks = wordBlocks(await readText(entries, path), hctx);
      (/header/.test(rel.type) ? out.headers : out.footers).push(...blocks);
    }
  }
  for (const [file, pre, tag] of [['word/footnotes.xml', 'f', 'w:footnote'], ['word/endnotes.xml', 'e', 'w:endnote']]) {
    const x = await readText(entries, file);
    if (!x) continue;
    const fctx = { ...ctx, rels: relsOf(await readText(entries, file.replace(/([^/]+)$/, '_rels/$1.rels'))) };
    for (const n of elements(x, tag)) { if (/w:type="(separator|continuationSeparator)"/.test(n.open)) continue; const id = attr(n.open, 'w:id'); out.footnotes.push({ id: pre + id, n: +id, blocks: wordBlocks(n.inner, fctx) }); }
  }
  out.footnotes.forEach((f, i) => { f.n = i + 1; });
  return out;
}

/* ======================================================================
   EXCEL
   ====================================================================== */
export const colIndex = ref => { let n = 0; for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
const argb = v => (v && /^[0-9A-Fa-f]{8}$/.test(v) ? '#' + v.slice(2) : hexColor(v));
function excelDate(serial) {
  // numéro de série Excel : jours depuis le 30/12/1899 (cette origine absorbe le faux 29/02/1900 d'Excel)
  const d = new Date(Date.UTC(1899, 11, 30) + Math.round(+serial * 86400000));
  if (isNaN(d)) return String(serial);
  const iso = d.toISOString();
  return (serial % 1 ? iso.slice(0, 16).replace('T', ' ') : iso.slice(0, 10));
}
export async function excelContent(entries) {
  const wb = await readText(entries, 'xl/workbook.xml');
  const rels = relsOf(await readText(entries, 'xl/_rels/workbook.xml.rels'));
  const shared = [];
  const ss = await readText(entries, 'xl/sharedStrings.xml');
  for (const si of elements(ss, 'si')) shared.push(elements(si.inner, 't').map(t => unesc(t.inner)).join(''));
  const styles = await readText(entries, 'xl/styles.xml');
  const fonts = (first(styles, 'fonts') ? elements(first(styles, 'fonts').inner, 'font') : []).map(f => clean({ b: has(f.inner, 'b'), i: has(f.inner, 'i'), u: has(f.inner, 'u'), color: argb(attr((first(f.inner, 'color') || {}).open || '', 'rgb')), size: +attr((first(f.inner, 'sz') || {}).open || '', 'val') || undefined }));
  const fills = (first(styles, 'fills') ? elements(first(styles, 'fills').inner, 'fill') : []).map(f => { const pf = first(f.inner, 'patternFill'); return pf && attr(pf.open, 'patternType') !== 'none' ? argb(attr((first(pf.inner, 'fgColor') || {}).open || '', 'rgb')) : undefined; });
  const numFmts = {}; for (const n of elements(styles, 'numFmt')) numFmts[attr(n.open, 'numFmtId')] = attr(n.open, 'formatCode');
  const xfs = (first(styles, 'cellXfs') ? elements(first(styles, 'cellXfs').inner, 'xf') : []).map(x => ({ font: fonts[+attr(x.open, 'fontId')] || {}, fill: fills[+attr(x.open, 'fillId')], align: attr((first(x.inner, 'alignment') || {}).open || '', 'horizontal'), numFmt: attr(x.open, 'numFmtId') }));
  const isDateFmt = id => { const n = +id; if ((n >= 14 && n <= 22) || (n >= 45 && n <= 47)) return true; const code = numFmts[id]; return !!(code && /[dmy]/i.test(code.replace(/"[^"]*"/g, '')) && !/#|0/.test(code.replace(/"[^"]*"/g, ''))); };
  const isPct = id => +id === 9 || +id === 10 || /%/.test(numFmts[id] || '');
  const sheets = [];
  for (const sh of elements(wb, 'sheet')) {
    const rid = attr(sh.open, 'r:id') || attr(sh.open, 'relationships:id');
    const rel = rels[rid];
    const state = attr(sh.open, 'state');
    const sheet = { name: attr(sh.open, 'name'), hidden: state === 'hidden' || state === 'veryHidden', veryHidden: state === 'veryHidden', rows: [], hiddenRows: 0, hiddenCols: 0, hiddenColIdx: [], colWidths: [], truncated: false, merges: [] };
    sheets.push(sheet);
    if (!rel) continue;
    const xml = await readText(entries, resolve('xl', rel.target));
    for (const col of elements(xml, 'col')) {
      const a = +attr(col.open, 'min') || 0, z = +attr(col.open, 'max') || a, w = +attr(col.open, 'width');
      const hidden = attr(col.open, 'hidden') === '1' || attr(col.open, 'hidden') === 'true';
      if (hidden) sheet.hiddenCols += z - a + 1;
      for (let i = a; i <= z && i <= 200; i++) { if (hidden) sheet.hiddenColIdx.push(i - 1); if (w) sheet.colWidths[i - 1] = Math.round(w * 7 + 5) * 0.75; }
    }
    const merged = {}, covered = new Set();
    for (const mc of elements(xml, 'mergeCell')) {
      const [a, b] = attr(mc.open, 'ref').split(':'); if (!b) continue;
      const c1 = colIndex(a), r1 = +a.replace(/^[A-Z]+/, ''), c2 = colIndex(b), r2 = +b.replace(/^[A-Z]+/, '');
      merged[r1 + ':' + c1] = { colspan: c2 - c1 + 1, rowspan: r2 - r1 + 1 };
      for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (r !== r1 || c !== c1) covered.add(r + ':' + c);
      sheet.merges.push([r1, c1, r2, c2]);
    }
    let maxCol = 0;
    for (const row of elements(xml, 'row')) {
      const rn = +attr(row.open, 'r') || sheet.rows.length + 1;
      const hidden = attr(row.open, 'hidden') === '1' || attr(row.open, 'hidden') === 'true';
      if (hidden) sheet.hiddenRows++;
      const cells = [];
      for (const c of elements(row.inner, 'c')) {
        const ref = attr(c.open, 'r'), type = attr(c.open, 't');
        const ci = ref ? colIndex(ref) : cells.length;
        let v = firstText(c.inner, 'v');
        const xf = xfs[+attr(c.open, 's')] || { font: {} };
        if (type === 's') v = shared[+v] ?? v;
        else if (type === 'inlineStr') v = elements(c.inner, 't').map(t => unesc(t.inner)).join('');
        else if (type === 'b') v = v === '1' ? 'TRUE' : 'FALSE';
        else if (v !== '' && type !== 'str' && type !== 'e') { if (isDateFmt(xf.numFmt)) v = excelDate(v); else if (isPct(xf.numFmt)) v = (Math.round(+v * 10000) / 100) + ' %'; else if (/^-?\d+\.\d{5,}$/.test(v)) v = String(Math.round(+v * 10000) / 10000); }
        const f = firstText(c.inner, 'f');
        const mg = merged[rn + ':' + ci] || {};
        cells[ci] = clean({ v, f: f ? '=' + f : '', b: xf.font.b, i: xf.font.i, u: xf.font.u, color: xf.font.color, bg: xf.fill, align: xf.align, size: xf.font.size, colspan: mg.colspan, rowspan: mg.rowspan, skip: covered.has(rn + ':' + ci) });
        if (ci + 1 > maxCol) maxCol = ci + 1;
      }
      if (sheet.rows.length >= 400) { sheet.truncated = true; break; }
      sheet.rows.push({ n: rn, hidden, cells, hPt: +attr(row.open, 'ht') || undefined });
    }
    sheet.cols = Math.min(maxCol, 60); if (maxCol > 60) sheet.truncated = true;
  }
  return { type: 'sheets', sheets };
}

/* ======================================================================
   POWERPOINT
   ====================================================================== */
function drawingParas(txBody, defSize) {
  const paras = [];
  for (const p of elements(txBody, 'a:p')) {
    const pPr = first(p.inner, 'a:pPr');
    const lvl = pPr ? +attr(pPr.open, 'lvl') || 0 : 0;
    const algn = pPr ? ({ ctr: 'center', r: 'right', just: 'justify' })[attr(pPr.open, 'algn')] : undefined;
    let marker;
    if (pPr) { const bc = first(pPr.inner, 'a:buChar'); const an = first(pPr.inner, 'a:buAutoNum'); if (bc) marker = attr(bc.open, 'char') || '•'; else if (an) marker = '1.'; }
    const runs = [];
    const rre = /<a:(r|br|fld)\b([^>]*?)(\/?)>/g;
    let m;
    while ((m = rre.exec(p.inner))) {
      if (m[1] === 'br') { runs.push({ text: '\n' }); continue; }
      if (m[3] === '/') continue;
      const close = p.inner.indexOf('</a:' + m[1] + '>', rre.lastIndex); if (close < 0) break;
      const body = p.inner.slice(rre.lastIndex, close); rre.lastIndex = close;
      const rPr = first(body, 'a:rPr');
      const o = rPr ? rPr.open : '';
      const sz = +attr(o, 'sz');
      runs.push(clean({ text: elements(body, 'a:t').map(t => unesc(t.inner)).join(''), b: attr(o, 'b') === '1', i: attr(o, 'i') === '1', u: !!attr(o, 'u') && attr(o, 'u') !== 'none', size: sz ? sz / 100 : defSize, color: rPr ? hexColor(attr((first(rPr.inner, 'a:srgbClr') || {}).open || '', 'val')) : undefined, font: rPr ? attr((first(rPr.inner, 'a:latin') || {}).open || '', 'typeface') : undefined }));
    }
    if (!runs.length) { const end = first(p.inner, 'a:endParaRPr'); runs.push({ text: '', size: end && +attr(end.open, 'sz') ? +attr(end.open, 'sz') / 100 : defSize }); }
    paras.push(clean({ align: algn, marker, level: lvl, runs }));
  }
  return paras;
}
const PH_DEFAULT = { title: [0.05, 0.04, 0.9, 0.18], ctrTitle: [0.08, 0.3, 0.84, 0.3], subTitle: [0.15, 0.62, 0.7, 0.15], body: [0.05, 0.25, 0.9, 0.65], obj: [0.05, 0.25, 0.9, 0.65], dt: [0.05, 0.92, 0.3, 0.06], ftr: [0.35, 0.92, 0.3, 0.06], sldNum: [0.75, 0.92, 0.2, 0.06], pic: [0.1, 0.2, 0.8, 0.7] };
function pptShapes(tree, entries, rels, wEmu, hEmu, nextFree) {
  const shapes = [];
  const re = /<p:(sp|pic|grpSp|graphicFrame)\b(?=[\s>/])/g;
  let m;
  while ((m = re.exec(tree))) {
    const tag = 'p:' + m[1], end = matchEnd(tree, tag, m.index), x = tree.slice(m.index, end);
    re.lastIndex = end;
    if (m[1] === 'grpSp') { shapes.push(...pptShapes(x.replace(/^<p:grpSp\b[^>]*>/, '').replace(/<p:grpSpPr>[\s\S]*?<\/p:grpSpPr>/, ''), entries, rels, wEmu, hEmu, nextFree)); continue; }
    const spPr = first(x, m[1] === 'graphicFrame' ? 'p:xfrm' : 'p:spPr');
    const xfrm = m[1] === 'graphicFrame' ? spPr : (spPr ? first(spPr.inner, 'a:xfrm') : null);
    const off = xfrm ? first(xfrm.inner, 'a:off') : null, ext = xfrm ? first(xfrm.inner, 'a:ext') : null;
    const ph = first(x, 'p:ph');
    let box;
    if (off && ext && +attr(ext.open, 'cx') > 0) box = [+attr(off.open, 'x') / wEmu, +attr(off.open, 'y') / hEmu, +attr(ext.open, 'cx') / wEmu, +attr(ext.open, 'cy') / hEmu];
    else if (ph) box = PH_DEFAULT[attr(ph.open, 'type') || 'body'] || PH_DEFAULT.body;
    else box = nextFree();
    const fill = spPr ? hexColor(attr((first(spPr.inner, 'a:solidFill') ? first(first(spPr.inner, 'a:solidFill').inner, 'a:srgbClr') || {} : {}).open || '', 'val')) : undefined;
    const geom = spPr ? attr((first(spPr.inner, 'a:prstGeom') || {}).open || '', 'prst') : '';
    const line = spPr ? has(spPr.inner, 'a:ln') && !has((first(spPr.inner, 'a:ln') || {}).inner || '', 'a:noFill') : false;
    const shape = clean({ x: box[0], y: box[1], w: box[2], h: box[3], fill, round: geom === 'ellipse' ? '50%' : geom === 'roundRect' ? '8%' : undefined, line, ph: ph ? attr(ph.open, 'type') || 'body' : undefined });
    if (m[1] === 'pic') { const rid = attr((first(x, 'a:blip') || {}).open || '', 'r:embed'); const rel = rels[rid]; const img = rel ? imageRef(entries, resolve('ppt/slides', rel.target)) : null; if (img) shape.img = img; }
    const tx = first(x, 'p:txBody');
    if (tx) {
      const isTitle = ph && /title/i.test(attr(ph.open, 'type') || '');
      shape.paras = drawingParas(tx.inner, isTitle ? 40 : 18);
      const bp = first(tx.inner, 'a:bodyPr'); shape.anchor = bp ? ({ ctr: 'center', b: 'end' })[attr(bp.open, 'anchor')] : undefined;
      if (isTitle && !shape.paras.some(p => p.align)) shape.paras.forEach(p => { p.align = p.align || 'left'; });
    }
    if (m[1] === 'graphicFrame') { const tbl = first(x, 'a:tbl'); if (tbl) shape.rows = elements(tbl.inner, 'a:tr').map(r => elements(r.inner, 'a:tc').map(c => ({ text: elements(c.inner, 'a:t').map(t => unesc(t.inner)).join(' ') }))); }
    if (shape.img || (shape.paras && shape.paras.some(p => p.runs.some(r => r.text))) || shape.fill || shape.rows || shape.line) shapes.push(shape);
  }
  return shapes;
}
export async function pptContent(entries) {
  const pres = await readText(entries, 'ppt/presentation.xml');
  const rels = relsOf(await readText(entries, 'ppt/_rels/presentation.xml.rels'));
  const sz = first(pres, 'p:sldSz');
  const wEmu = sz ? +attr(sz.open, 'cx') || 12192000 : 12192000, hEmu = sz ? +attr(sz.open, 'cy') || 6858000 : 6858000;
  const slides = [];
  let n = 0;
  for (const sld of elements(pres, 'p:sldId')) {
    const rel = rels[attr(sld.open, 'r:id')];
    if (!rel) continue;
    const path = resolve('ppt', rel.target);
    const xml = await readText(entries, path);
    const srels = relsOf(await readText(entries, path.replace(/slides\/(slide\d+\.xml)$/, 'slides/_rels/$1.rels')));
    let free = 0;
    const nextFree = () => { const y = 0.1 + 0.2 * (free++ % 4); return [0.05, y, 0.9, 0.18]; };
    const tree = first(xml, 'p:spTree');
    const bg = first(xml, 'p:bg');
    const slide = { n: ++n, hidden: /<p:sld\b[^>]*\sshow="0"/.test(xml), bg: bg ? hexColor(attr((first(bg.inner, 'a:srgbClr') || {}).open || '', 'val')) : undefined, shapes: tree ? pptShapes(tree.inner, entries, srels, wEmu, hEmu, nextFree) : [], notes: [] };
    slide.paragraphs = slide.shapes.flatMap(s => (s.paras || []).map(p => p.runs.map(r => r.text).join('')).concat((s.rows || []).map(r => r.map(c => c.text).join(' | ')))).filter(t => t.trim());
    for (const rl of Object.values(srels)) if (/notesSlide/.test(rl.type)) {
      const nx = await readText(entries, resolve('ppt/slides', rl.target));
      slide.notes = elements(nx, 'a:p').map(p => elements(p.inner, 'a:t').map(t => unesc(t.inner)).join('')).filter(t => t.trim() && !/^\d+$/.test(t.trim()));
    }
    slides.push(slide);
  }
  return { type: 'slides', wPt: wEmu / 12700, hPt: hEmu / 12700, slides };
}

/* ======================================================================
   OPENDOCUMENT
   ====================================================================== */
function odfStyles(content, stylesXml) {
  const map = {};
  const take = (xml) => {
    for (const st of elements(xml, 'style:style')) {
      const tp = first(st.inner, 'style:text-properties'), pp = first(st.inner, 'style:paragraph-properties'), cp = first(st.inner, 'style:table-cell-properties'), gp = first(st.inner, 'style:graphic-properties'), colp = first(st.inner, 'style:table-column-properties'), tabp = first(st.inner, 'style:table-properties');
      const o = tp ? tp.open : '', po = pp ? pp.open : '';
      map[attr(st.open, 'style:name')] = clean({
        family: attr(st.open, 'style:family'), parent: attr(st.open, 'style:parent-style-name'),
        b: /font-weight="bold"|font-weight="[6-9]00"/.test(o), i: /font-style="italic"/.test(o), u: !!attr(o, 'style:text-underline-style') && attr(o, 'style:text-underline-style') !== 'none', strike: !!attr(o, 'style:text-line-through-style') && attr(o, 'style:text-line-through-style') !== 'none',
        color: hexColor((attr(o, 'fo:color') || '').replace('#', '')), bg: hexColor((attr(o, 'fo:background-color') || attr(cp ? cp.open : '', 'fo:background-color') || attr(gp ? gp.open : '', 'draw:fill-color') || '').replace('#', '')),
        size: unitPt(attr(o, 'fo:font-size')), font: attr(o, 'style:font-name') || attr(o, 'fo:font-family'), sup: /position="super/.test(attr(o, 'style:text-position')), sub: /position="sub/.test(attr(o, 'style:text-position')),
        align: ({ start: 'left', left: 'left', center: 'center', end: 'right', right: 'right', justify: 'justify' })[attr(po, 'fo:text-align')], left: unitPt(attr(po, 'fo:margin-left')), first: unitPt(attr(po, 'fo:text-indent')), before: unitPt(attr(po, 'fo:margin-top')), after: unitPt(attr(po, 'fo:margin-bottom')),
        colWidth: colp ? unitPt(attr(colp.open, 'style:column-width')) : undefined, hiddenTable: tabp ? attr(tabp.open, 'table:display') === 'false' : undefined,
        pageBreak: po && attr(po, 'fo:break-before') === 'page'
      });
    }
    for (const ls of elements(xml, 'text:list-style')) map['list:' + attr(ls.open, 'style:name')] = { ordered: elements(ls.inner, 'text:list-level-style-number').map(l => +attr(l.open, 'text:level')), bullets: Object.fromEntries(elements(ls.inner, 'text:list-level-style-bullet').map(l => [+attr(l.open, 'text:level'), attr(l.open, 'text:bullet-char') || '•'])) };
  };
  take(stylesXml); take(content);
  const chain = (name, seen = new Set()) => { const s = map[name]; if (!s || seen.has(name)) return []; seen.add(name); return [...chain(s.parent, seen), s]; };
  return { map, resolve: name => Object.assign({}, ...chain(name)) };
}
function odfRunsOf(xml, st, entries, base) {
  const runs = [];
  const re = /<(text:span|text:s|text:tab|text:line-break|draw:frame|text:note|office:annotation|text:a)\b([^>]*?)(\/?)>|([^<]+)/g;
  let m;
  const push = (text, props) => { if (text) runs.push(clean({ ...base, ...props, text: unesc(text) })); };
  while ((m = re.exec(xml))) {
    if (m[4] !== undefined) { push(m[4], {}); continue; }
    const tag = m[1];
    if (tag === 'text:s') { push(' '.repeat(+attr(m[2], 'text:c') || 1), {}); continue; }
    if (tag === 'text:tab') { push('\t', {}); continue; }
    if (tag === 'text:line-break') { push('\n', {}); continue; }
    if (m[3] === '/') continue;
    const end = matchEnd(xml, tag, m.index), inner = xml.slice(re.lastIndex, end - ('</' + tag + '>').length);
    re.lastIndex = end;
    if (tag === 'office:annotation') continue;
    if (tag === 'text:note') { const n = attr(m[2], 'text:note-class') === 'endnote' ? 'e' : 'f'; runs.push({ ...base, text: '', footnote: n + (attr(m[2], 'text:id') || runs.length), sup: true, noteBlocks: elements(inner, 'text:p').map(p => ({ kind: 'p', style: {}, runs: odfRunsOf(p.inner, st, entries, {}) })) }); continue; }
    if (tag === 'draw:frame') {
      const img = first(inner, 'draw:image'); const href = img ? attr(img.open, 'xlink:href') : '';
      const ref = href ? imageRef(entries, href.replace(/^\.\//, '')) : null;
      if (ref) runs.push({ ...base, text: '', img: { ...ref, wPt: unitPt(attr(m[2], 'svg:width')), hPt: unitPt(attr(m[2], 'svg:height')) } });
      else runs.push(...odfRunsOf(inner, st, entries, base));
      continue;
    }
    const props = tag === 'text:span' ? st.resolve(attr(m[2], 'text:style-name')) : {};
    runs.push(...odfRunsOf(inner, st, entries, clean({ ...base, b: props.b, i: props.i, u: props.u, strike: props.strike, color: props.color, bg: props.bg, size: props.size, font: props.font, sup: props.sup, sub: props.sub })));
  }
  return runs;
}
function odfParagraph(open, inner, kind, level, st, entries, marker) {
  const s = st.resolve(attr(open, 'text:style-name'));
  const base = clean({ b: s.b, i: s.i, u: s.u, color: s.color, size: s.size, font: s.font });
  const runs = odfRunsOf(inner, st, entries, base);
  const notes = []; for (const r of runs) if (r.noteBlocks) { notes.push({ id: r.footnote, blocks: r.noteBlocks }); delete r.noteBlocks; }
  return { block: { kind, level, style: clean({ align: s.align, left: s.left, first: s.first, before: s.before, after: s.after }), marker, runs }, notes, pageBreak: s.pageBreak };
}
function odfBlocks(xml, st, entries, out) {
  const blocks = [];
  const re = /<(text:h|text:p|text:list|table:table|text:section)\b(?=[\s>/])/g;
  let m;
  while ((m = re.exec(xml))) {
    const tag = m[1], end = matchEnd(xml, tag, m.index), chunk = xml.slice(m.index, end), open = /^<[^>]*>/.exec(chunk)[0], inner = chunk.slice(open.length, chunk.length - ('</' + tag + '>').length);
    re.lastIndex = end;
    if (tag === 'text:section') { blocks.push(...odfBlocks(inner, st, entries, out)); continue; }
    if (tag === 'table:table') {
      const rows = [];
      for (const row of elements(inner, 'table:table-row')) rows.push({ cells: elements(row.inner, 'table:table-cell').map(c => { const cs = st.resolve(attr(c.open, 'table:style-name')); return clean({ blocks: odfBlocks(c.inner, st, entries, out), colspan: +attr(c.open, 'table:number-columns-spanned') || 1, rowspan: +attr(c.open, 'table:number-rows-spanned') || undefined, bg: cs.bg }); }) });
      const widths = elements(inner, 'table:table-column').flatMap(c => Array(+attr(c.open, 'table:number-columns-repeated') || 1).fill(st.resolve(attr(c.open, 'table:style-name')).colWidth));
      blocks.push({ kind: 'table', rows, borders: true, widths });
      continue;
    }
    if (tag === 'text:list') {
      const ls = st.map['list:' + attr(open, 'text:style-name')] || { ordered: [], bullets: {} };
      let i = 0;
      const walk = (lx, level) => {
        for (const it of elements(lx, 'text:list-item')) {
          i++;
          for (const p of elements(it.inner, 'text:p').concat(elements(it.inner, 'text:h'))) {
            const marker = ls.ordered.includes(level) ? i + '.' : (ls.bullets[level] || BULLETS[(level - 1) % 3]);
            const r = odfParagraph(p.open, p.inner, 'li', level - 1, st, entries, marker);
            r.block.style.left = r.block.style.left || 36 * level; blocks.push(r.block); out.notes.push(...r.notes);
          }
          for (const sub of elements(it.inner, 'text:list')) walk(sub.inner, level + 1);
        }
      };
      walk(inner, 1);
      continue;
    }
    const kind = tag === 'text:h' ? 'h' : 'p';
    const r = odfParagraph(open, inner, kind, kind === 'h' ? +attr(open, 'text:outline-level') || 1 : 0, st, entries);
    if (r.pageBreak) blocks.push({ kind: 'pagebreak' });
    blocks.push(r.block); out.notes.push(...r.notes);
  }
  return blocks;
}
async function odfCommon(entries) {
  const content = await readText(entries, 'content.xml'), stylesXml = await readText(entries, 'styles.xml');
  const st = odfStyles(content, stylesXml);
  const body = (first(content, 'office:body') || { inner: content }).inner.replace(/<text:tracked-changes\b[\s\S]*?<\/text:tracked-changes>/g, '');
  const pl = first(stylesXml, 'style:page-layout-properties');
  const page = pl ? { wPt: unitPt(attr(pl.open, 'fo:page-width')) || 595, hPt: unitPt(attr(pl.open, 'fo:page-height')) || 842, mPt: [unitPt(attr(pl.open, 'fo:margin-top')) || 56, unitPt(attr(pl.open, 'fo:margin-right')) || 56, unitPt(attr(pl.open, 'fo:margin-bottom')) || 56, unitPt(attr(pl.open, 'fo:margin-left')) || 56] } : { wPt: 595, hPt: 842, mPt: [56, 56, 56, 56] };
  const def = first(stylesXml, 'style:default-style');
  const dtp = def ? first(def.inner, 'style:text-properties') : null;
  return { content, stylesXml, st, body, page, font: dtp ? attr(dtp.open, 'style:font-name') || 'Liberation Serif' : 'Liberation Serif', sizePt: dtp ? unitPt(attr(dtp.open, 'fo:font-size')) || 12 : 12 };
}
export async function odtContent(entries) {
  const c = await odfCommon(entries);
  const out = { type: 'text', blocks: [], headers: [], footers: [], footnotes: [], notes: [], font: c.font, sizePt: c.sizePt, page: c.page };
  out.blocks = odfBlocks(c.body, c.st, entries, out);
  const mp = first(c.stylesXml, 'style:master-page');
  if (mp) { const h = first(mp.inner, 'style:header'), f = first(mp.inner, 'style:footer'); if (h) out.headers = odfBlocks(h.inner, c.st, entries, out); if (f) out.footers = odfBlocks(f.inner, c.st, entries, out); }
  out.footnotes = out.notes.map((n, i) => ({ id: n.id, n: i + 1, blocks: n.blocks })); delete out.notes;
  return out;
}
export async function odsContent(entries) {
  const c = await odfCommon(entries);
  const sheets = [];
  for (const tb of elements(c.body, 'table:table')) {
    const ts = c.st.resolve(attr(tb.open, 'table:style-name'));
    const sheet = { name: attr(tb.open, 'table:name'), hidden: !!ts.hiddenTable, rows: [], hiddenRows: 0, hiddenCols: 0, hiddenColIdx: [], colWidths: [], truncated: false, merges: [] };
    let ci = 0;
    for (const col of elements(tb.inner, 'table:table-column')) {
      const rep = +attr(col.open, 'table:number-columns-repeated') || 1, w = c.st.resolve(attr(col.open, 'table:style-name')).colWidth;
      const hidden = /table:visibility="(collapse|filter)"/.test(col.open);
      if (hidden) sheet.hiddenCols += rep;
      for (let i = 0; i < rep && ci + i < 200; i++) { if (hidden) sheet.hiddenColIdx.push(ci + i); if (w) sheet.colWidths[ci + i] = w; }
      ci += rep;
    }
    let maxCol = 0, rn = 0;
    const rowsXml = elements(tb.inner, 'table:table-row');
    for (const row of rowsXml) {
      const rep = Math.min(+attr(row.open, 'table:number-rows-repeated') || 1, 50);
      const hidden = /table:visibility="(collapse|filter)"/.test(row.open);
      const cells = [];
      const cre = /<table:(table-cell|covered-table-cell)\b([^>]*?)(\/?)>/g;
      let cm;
      while ((cm = cre.exec(row.inner))) {
        let inner = '';
        if (cm[3] !== '/') { const end = matchEnd(row.inner, 'table:' + cm[1], cm.index); inner = row.inner.slice(cre.lastIndex, end - ('</table:' + cm[1] + '>').length); cre.lastIndex = end; }
        const crep = Math.min(+attr(cm[2], 'table:number-columns-repeated') || 1, 60);
        const cs = c.st.resolve(attr(cm[2], 'table:style-name'));
        const text = elements(inner, 'text:p').map(p => stripTags(p.inner.replace(/<text:s\b[^>]*\/>/g, ' '))).join('\n');
        const cell = clean({ v: text || attr(cm[2], 'office:value'), f: (attr(cm[2], 'table:formula') || '').replace(/^of:/, ''), b: cs.b, i: cs.i, color: cs.color, bg: cs.bg, align: cs.align, size: cs.size, colspan: +attr(cm[2], 'table:number-columns-spanned') || undefined, rowspan: +attr(cm[2], 'table:number-rows-spanned') || undefined, skip: cm[1] === 'covered-table-cell' });
        for (let k = 0; k < crep; k++) cells.push({ ...cell });
      }
      while (cells.length && !cells[cells.length - 1].v && !cells[cells.length - 1].f && !cells[cells.length - 1].bg) cells.pop();
      for (let k = 0; k < rep; k++) {
        rn++;
        if (hidden) sheet.hiddenRows++;
        if (!cells.length && rep > 1) continue;
        if (sheet.rows.length >= 400) { sheet.truncated = true; break; }
        sheet.rows.push({ n: rn, hidden, cells: cells.map(x => ({ ...x })) });
        if (cells.length > maxCol) maxCol = cells.length;
      }
    }
    sheet.cols = Math.min(maxCol, 60);
    sheets.push(sheet);
  }
  return { type: 'sheets', sheets };
}
export async function odpContent(entries) {
  const c = await odfCommon(entries);
  const layouts = {}; for (const pl of elements(c.stylesXml, 'style:page-layout')) { const p = first(pl.inner, 'style:page-layout-properties'); if (p) layouts[attr(pl.open, 'style:name')] = [unitPt(attr(p.open, 'fo:page-width')), unitPt(attr(p.open, 'fo:page-height'))]; }
  const masters = {}; for (const mp of elements(c.stylesXml, 'style:master-page')) masters[attr(mp.open, 'style:name')] = layouts[attr(mp.open, 'style:page-layout-name')];
  const firstLayout = Object.values(masters)[0] || Object.values(layouts)[0] || [793.7, 446.5];
  const slides = [];
  let n = 0;
  for (const pg of elements(c.body, 'draw:page')) {
    const dims = masters[attr(pg.open, 'draw:master-page-name')] || firstLayout;
    const wPt = dims[0] || 793.7, hPt = dims[1] || 446.5;
    const notesXml = first(pg.inner, 'presentation:notes');
    const main = pg.inner.replace(/<presentation:notes\b[\s\S]*?<\/presentation:notes>/, '');
    const shapes = [];
    const re = /<(draw:frame|draw:custom-shape|draw:rect|draw:ellipse)\b([^>]*?)(\/?)>/g;
    let m;
    while ((m = re.exec(main))) {
      if (m[3] === '/') continue;
      const end = matchEnd(main, m[1], m.index), inner = main.slice(re.lastIndex, end - ('</' + m[1] + '>').length);
      re.lastIndex = end;
      const gs = c.st.resolve(attr(m[2], 'draw:style-name'));
      const shape = clean({ x: (unitPt(attr(m[2], 'svg:x')) || 0) / wPt, y: (unitPt(attr(m[2], 'svg:y')) || 0) / hPt, w: (unitPt(attr(m[2], 'svg:width')) || wPt * 0.9) / wPt, h: (unitPt(attr(m[2], 'svg:height')) || hPt * 0.15) / hPt, fill: gs.bg, round: m[1] === 'draw:ellipse' ? '50%' : undefined, ph: attr(m[2], 'presentation:class') || undefined });
      const img = first(inner, 'draw:image');
      if (img) { const ref = imageRef(entries, (attr(img.open, 'xlink:href') || '').replace(/^\.\//, '')); if (ref) shape.img = ref; }
      const tb = first(inner, 'draw:text-box') || { inner };
      const isTitle = /title/.test(shape.ph || '');
      shape.paras = [];
      for (const p of elements(tb.inner, 'text:p')) { const r = odfParagraph(p.open, p.inner, 'p', 0, c.st, entries); const runs = r.block.runs.map(x => ({ ...x, size: x.size || (isTitle ? 32 : 18) })); shape.paras.push(clean({ align: r.block.style.align, runs })); }
      for (const li of elements(tb.inner, 'text:list-item')) for (const p of elements(li.inner, 'text:p')) { const r = odfParagraph(p.open, p.inner, 'p', 0, c.st, entries); shape.paras.push({ marker: '•', align: r.block.style.align, runs: r.block.runs.map(x => ({ ...x, size: x.size || 18 })) }); }
      if (shape.img || shape.paras.some(p => p.runs.some(r => r.text)) || shape.fill) shapes.push(shape);
    }
    const slide = { n: ++n, hidden: false, shapes, notes: notesXml ? elements(notesXml.inner, 'text:p').map(p => stripTags(p.inner).trim()).filter(Boolean) : [] };
    slide.paragraphs = shapes.flatMap(s => s.paras.map(p => p.runs.map(r => r.text).join(''))).filter(t => t.trim());
    slides.push(slide);
    if (!slides.wPt) { slides.wPt = wPt; slides.hPt = hPt; }
  }
  return { type: 'slides', wPt: slides.wPt || firstLayout[0], hPt: slides.hPt || firstLayout[1], slides };
}
