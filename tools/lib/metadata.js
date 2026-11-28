/*
 * Lecture et suppression des données cachées d'une image (JPEG, PNG, WebP).
 *
 * - inspect(bytes) : liste tout ce que le fichier contient en plus de l'image
 *   (EXIF, position GPS, miniature intégrée, XMP, IPTC, commentaires, données
 *   ajoutées après la fin de l'image, comme la vidéo d'une « photo animée »).
 * - clean(bytes) : renvoie le même fichier sans ces données. L'image elle-même
 *   n'est pas recompressée : pas de perte de qualité. Le profil de couleur et le
 *   sens de la photo (orientation) sont conservés.
 *
 * Tout se fait en mémoire, sur des octets : aucune dépendance, aucun réseau.
 */

const ascii = (b, start, len) => String.fromCharCode(...b.subarray(start, start + len));
const startsWith = (b, start, text) => {
  for (let i = 0; i < text.length; i++) if (b[start + i] !== text.charCodeAt(i)) return false;
  return true;
};
const utf8 = b => new TextDecoder('utf-8', { fatal: false }).decode(b);
const concat = parts => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

export function detectFormat(b) {
  if (b.length > 3 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'jpeg';
  if (b.length > 8 && b[0] === 0x89 && startsWith(b, 1, 'PNG\r\n\x1a\n')) return 'png';
  if (b.length > 12 && startsWith(b, 0, 'RIFF') && startsWith(b, 8, 'WEBP')) return 'webp';
  if (b.length > 12 && startsWith(b, 4, 'ftyp')) {
    const brand = ascii(b, 8, 4);
    if (/^(heic|heix|hevc|mif1|msf1|heim|heis)$/.test(brand)) return 'heic';
    if (/^avi[fs]$/.test(brand)) return 'avif';
  }
  if (b.length > 6 && (startsWith(b, 0, 'GIF87a') || startsWith(b, 0, 'GIF89a'))) return 'gif';
  if (b.length > 4 && ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2A) || (b[0] === 0x4D && b[1] === 0x4D && b[3] === 0x2A))) return 'tiff';
  return 'unknown';
}

/* ------------------------------------------------------------------ TIFF / EXIF */

const TAGS_IFD0 = {
  0x0100: 'ImageWidth', 0x0101: 'ImageLength',
  0x010E: 'ImageDescription', 0x010F: 'Make', 0x0110: 'Model', 0x0112: 'Orientation', 0x0131: 'Software',
  0x0132: 'DateTime', 0x013B: 'Artist', 0x013C: 'HostComputer', 0x8298: 'Copyright',
  0x9C9B: 'XPTitle', 0x9C9C: 'XPComment', 0x9C9D: 'XPAuthor', 0x9C9E: 'XPKeywords', 0x9C9F: 'XPSubject',
  0x8769: 'ExifIFD', 0x8825: 'GPSIFD'
};
const TAGS_EXIF = {
  0x829A: 'ExposureTime', 0x829D: 'FNumber', 0x8827: 'ISO', 0x9003: 'DateTimeOriginal', 0x9004: 'DateTimeDigitized',
  0x9010: 'OffsetTime', 0x9011: 'OffsetTimeOriginal', 0x920A: 'FocalLength', 0x927C: 'MakerNote', 0x9286: 'UserComment',
  0xA002: 'PixelXDimension', 0xA003: 'PixelYDimension', 0xA420: 'ImageUniqueID', 0xA430: 'CameraOwnerName',
  0xA431: 'BodySerialNumber', 0xA433: 'LensMake', 0xA434: 'LensModel', 0xA435: 'LensSerialNumber', 0xA405: 'FocalLengthIn35mm'
};
const TAGS_GPS = {
  0x0001: 'GPSLatitudeRef', 0x0002: 'GPSLatitude', 0x0003: 'GPSLongitudeRef', 0x0004: 'GPSLongitude',
  0x0005: 'GPSAltitudeRef', 0x0006: 'GPSAltitude', 0x0007: 'GPSTimeStamp', 0x000C: 'GPSSpeedRef', 0x000D: 'GPSSpeed',
  0x0010: 'GPSImgDirectionRef', 0x0011: 'GPSImgDirection', 0x001B: 'GPSProcessingMethod', 0x001C: 'GPSAreaInformation',
  0x001D: 'GPSDateStamp', 0x001F: 'GPSHPositioningError'
};
const TYPE_SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];

/** Lit un bloc TIFF (celui d'un segment EXIF). Renvoie les étiquettes utiles. */
export function parseTiff(b) {
  const out = { tags: {}, gps: null, thumbnail: null, makerNoteBytes: 0, count: 0 };
  if (b.length < 8) return out;
  const le = b[0] === 0x49;
  if (!((le && b[1] === 0x49) || (b[0] === 0x4D && b[1] === 0x4D))) return out;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const u16 = o => view.getUint16(o, le), u32 = o => view.getUint32(o, le);
  if (u16(2) !== 42) return out;

  function readValue(type, count, valueOffset) {
    const size = TYPE_SIZE[type] || 0;
    const total = size * count;
    if (!size || total > b.length) return undefined;
    const at = total <= 4 ? valueOffset : u32(valueOffset);
    if (at + total > b.length) return undefined;
    if (type === 2) return utf8(b.subarray(at, at + count)).replace(/\0+$/, '').trim();
    if (type === 7 || type === 1) return count === 1 && type === 1 ? b[at] : b.slice(at, at + count);
    const vals = [];
    for (let i = 0; i < Math.min(count, 64); i++) {
      const o = at + i * size;
      if (type === 3) vals.push(u16(o));
      else if (type === 4) vals.push(u32(o));
      else if (type === 9) vals.push(view.getInt32(o, le));
      else if (type === 8) vals.push(view.getInt16(o, le));
      else if (type === 5) { const d = u32(o + 4); vals.push(d ? u32(o) / d : 0); }
      else if (type === 10) { const d = view.getInt32(o + 4, le); vals.push(d ? view.getInt32(o, le) / d : 0); }
      else if (type === 11) vals.push(view.getFloat32(o, le));
      else if (type === 12) vals.push(view.getFloat64(o, le));
    }
    return count === 1 ? vals[0] : vals;
  }
  function readIfd(offset, names, visited) {
    const result = {};
    if (!offset || offset + 2 > b.length || visited.has(offset)) return { result, next: 0 };
    visited.add(offset);
    const n = u16(offset);
    for (let i = 0; i < n; i++) {
      const e = offset + 2 + i * 12;
      if (e + 12 > b.length) break;
      const tag = u16(e), type = u16(e + 2), count = u32(e + 4);
      const name = names[tag];
      out.count++;
      if (!name) { result['#' + tag.toString(16)] = { type, count, valueOffset: e + 8 }; continue; }
      if (name === 'MakerNote') { out.makerNoteBytes = count; out.makerNoteAt = count <= 4 ? e + 8 : u32(e + 8); continue; }
      const v = readValue(type, count, e + 8);
      if (v !== undefined) result[name] = v;
    }
    const nextAt = offset + 2 + n * 12;
    return { result, next: nextAt + 4 <= b.length ? u32(nextAt) : 0 };
  }
  const ucs2 = v => (v instanceof Uint8Array ? new TextDecoder('utf-16le').decode(v).replace(/\0+$/, '') : v);

  const visited = new Set();
  const ifd0 = readIfd(u32(4), TAGS_IFD0, visited);
  for (const k of ['XPTitle', 'XPComment', 'XPAuthor', 'XPKeywords', 'XPSubject']) if (ifd0.result[k]) ifd0.result[k] = ucs2(ifd0.result[k]);
  Object.assign(out.tags, ifd0.result);
  if (typeof ifd0.result.ExifIFD === 'number') {
    const exif = readIfd(ifd0.result.ExifIFD, TAGS_EXIF, visited).result;
    if (exif.UserComment instanceof Uint8Array) {
      const c = exif.UserComment;
      const body = c.subarray(8);
      exif.UserComment = (startsWith(c, 0, 'UNICODE') ? new TextDecoder(le ? 'utf-16le' : 'utf-16be').decode(body) : utf8(body)).replace(/\0+$/, '').trim();
    }
    Object.assign(out.tags, exif);
  }
  if (typeof ifd0.result.GPSIFD === 'number') {
    const g = readIfd(ifd0.result.GPSIFD, TAGS_GPS, visited).result;
    const toDeg = v => (Array.isArray(v) && v.length === 3 ? v[0] + v[1] / 60 + v[2] / 3600 : null);
    const lat = toDeg(g.GPSLatitude), lon = toDeg(g.GPSLongitude);
    if (lat !== null && lon !== null && (lat !== 0 || lon !== 0)) {
      out.gps = {
        latitude: (String(g.GPSLatitudeRef).toUpperCase().startsWith('S') ? -1 : 1) * lat,
        longitude: (String(g.GPSLongitudeRef).toUpperCase().startsWith('W') ? -1 : 1) * lon
      };
      if (typeof g.GPSAltitude === 'number') out.gps.altitude = (g.GPSAltitudeRef === 1 ? -1 : 1) * g.GPSAltitude;
      if (typeof g.GPSImgDirection === 'number') out.gps.direction = g.GPSImgDirection;
      if (typeof g.GPSSpeed === 'number') out.gps.speed = g.GPSSpeed;
      if (typeof g.GPSHPositioningError === 'number') out.gps.accuracy = g.GPSHPositioningError;
      if (g.GPSDateStamp) out.gps.date = String(g.GPSDateStamp);
      if (Array.isArray(g.GPSTimeStamp)) out.gps.time = g.GPSTimeStamp.map(x => String(Math.floor(x)).padStart(2, '0')).join(':');
    }
    for (const k of ['GPSProcessingMethod', 'GPSAreaInformation']) {
      if (g[k] instanceof Uint8Array) { const s = utf8(g[k].subarray(8)).replace(/\0+$/, '').trim(); if (s) out.tags[k] = s; }
    }
    out.hasGpsBlock = true;
  }
  delete out.tags.ExifIFD; delete out.tags.GPSIFD;
  for (const k of Object.keys(out.tags)) if (k[0] === '#') delete out.tags[k];

  /* Miniature intégrée (deuxième répertoire) : elle peut montrer la photo d'origine, avant recadrage. */
  if (ifd0.next) {
    const ifd1 = readIfd(ifd0.next, { 0x0201: 'ThumbOffset', 0x0202: 'ThumbLength' }, visited).result;
    const o = ifd1.ThumbOffset, l = ifd1.ThumbLength;
    if (typeof o === 'number' && typeof l === 'number' && l > 0 && o + l <= b.length && b[o] === 0xFF && b[o + 1] === 0xD8) out.thumbnail = b.slice(o, o + l);
  }
  return out;
}

/** Fabrique un segment EXIF minimal qui ne contient que le sens de la photo. */
function orientationOnlyExif(orientation) {
  const tiff = new Uint8Array(26);
  const v = new DataView(tiff.buffer);
  tiff.set([0x4D, 0x4D]); v.setUint16(2, 42); v.setUint32(4, 8);
  v.setUint16(8, 1);                          // une seule étiquette
  v.setUint16(10, 0x0112); v.setUint16(12, 3); v.setUint32(14, 1); v.setUint16(18, orientation);
  v.setUint32(22, 0);
  return tiff;
}

/* Numéro de série écrit par l'appareil dans son bloc « fabricant », que les outils ordinaires n'affichent pas.
   Deux formats connus et documentés sont lus : Canon (répertoire sans en-tête, décalages comptés depuis le début du bloc
   TIFF) et Nikon type 3 (« Nikon », puis un bloc TIFF autonome). Tout autre fabricant : rien, sans erreur. */
export function makerNoteSerial(b, at, length, make) {
  try {
    if (!at || at + 12 > b.length) return '';
    const text = (v, o, n) => utf8(b.subarray(o, Math.min(o + n, b.length))).replace(/\0+$/, '').trim();
    if (startsWith(b, at, 'Nikon') && b[at + 5] === 0 && at + 18 < b.length) {
      const base = at + 10, le = b[base] === 0x49;
      const v = new DataView(b.buffer, b.byteOffset + base, b.length - base);
      const ifd = v.getUint32(4, le), n = v.getUint16(ifd, le);
      for (let i = 0; i < Math.min(n, 200); i++) {
        const e = ifd + 2 + i * 12;
        if (v.getUint16(e, le) !== 0x001D) continue;
        const count = v.getUint32(e + 4, le), o = count <= 4 ? e + 8 : v.getUint32(e + 8, le);
        return text(v, base + o, Math.min(count, 32));
      }
      return '';
    }
    if (/canon/i.test(make || '')) {
      const le = b[0] === 0x49;
      const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
      const n = v.getUint16(at, le);
      let internal = '';
      for (let i = 0; i < Math.min(n, 200); i++) {
        const e = at + 2 + i * 12;
        if (e + 12 > b.length) break;
        const tag = v.getUint16(e, le), type = v.getUint16(e + 2, le), count = v.getUint32(e + 4, le);
        if (tag === 0x000C && type === 4 && count === 1) { const s = v.getUint32(e + 8, le); if (s) return String(s); }
        if (tag === 0x0096 && type === 2) internal = text(v, count <= 4 ? e + 8 : v.getUint32(e + 8, le), Math.min(count, 32));
      }
      return internal;
    }
  } catch (e) { /* bloc illisible : pas de numéro */ }
  return '';
}

/* ------------------------------------------------------------------ GIF
   En-tête, écran logique, puis une suite de blocs : images (0x2C), extensions (0x21 + étiquette) et fin (0x3B).
   Les commentaires (étiquette 0xFE) et le bloc XMP (extension d'application « XMP DataXMP ») sont des données cachées. */
function gifBlocks(b) {
  const out = { blocks: [], end: 0, trailer: false, width: b[6] | (b[7] << 8), height: b[8] | (b[9] << 8) };
  let at = 13;
  if (b[10] & 0x80) at += 3 * (1 << ((b[10] & 7) + 1));
  const skipSub = o => { while (o < b.length && b[o] !== 0) o += b[o] + 1; return o + 1; };
  while (at < b.length) {
    const start = at, kind = b[at];
    if (kind === 0x3B) { out.trailer = true; out.end = at + 1; break; }
    if (kind === 0x2C) {
      if (at + 10 > b.length) break;
      let o = at + 10;
      if (b[at + 9] & 0x80) o += 3 * (1 << ((b[at + 9] & 7) + 1));
      o = skipSub(o + 1);
      if (o > b.length) break;
      out.blocks.push({ type: 'image', start, end: o }); at = o;
    } else if (kind === 0x21) {
      const label = b[at + 1];
      const appId = label === 0xFF && b[at + 2] === 11 ? ascii(b, at + 3, 11) : '';
      const o = skipSub(at + 2);
      if (o > b.length) break;
      out.blocks.push({ type: 'ext', label, appId, start, end: o }); at = o;
    } else break;
    out.end = at;
  }
  return out;
}
const gifSubText = (b, from, to) => { const parts = []; let o = from; while (o < to && b[o] !== 0) { parts.push(b.subarray(o + 1, Math.min(o + 1 + b[o], to))); o += b[o] + 1; } return utf8(concat(parts)); };
const gifHidden = x => x.type === 'ext' && (x.label === 0xFE || (x.label === 0xFF && !/^(NETSCAPE2\.0|ANIMEXTS1\.0)$/.test(x.appId)));
function inspectGif(b, report) {
  const g = gifBlocks(b);
  report.width = g.width; report.height = g.height;
  for (const x of g.blocks) {
    if (x.type !== 'ext') continue;
    if (x.label === 0xFE) { const c = gifSubText(b, x.start + 2, x.end).trim(); if (c) report.comments.push(c); report.blocks.push({ kind: 'comment', bytes: x.end - x.start }); }
    else if (x.label === 0xFF && x.appId === 'XMP DataXMP') {
      /* le paquet XMP est écrit tel quel après l'identifiant, suivi d'une « queue magique » de 258 octets */
      report.xmp = { ...report.xmp, ...parseXmp(utf8(b.subarray(x.start + 14, Math.max(x.start + 14, x.end - 258)))) };
      report.blocks.push({ kind: 'xmp', bytes: x.end - x.start });
    } else if (gifHidden(x)) report.blocks.push({ kind: 'app', bytes: x.end - x.start, marker: x.appId.trim() || 'APP' });
  }
  if (g.trailer && g.end < b.length) { report.trailing = { bytes: b.length - g.end, video: false }; report.blocks.push({ kind: 'trailing', bytes: b.length - g.end }); }
}
function cleanGif(b) {
  const g = gifBlocks(b);
  const parts = [];
  let from = 0;
  for (const x of g.blocks) if (gifHidden(x)) { parts.push(b.subarray(from, x.start)); from = x.end; }
  parts.push(b.subarray(from, g.end));
  return concat(parts);
}

/* ------------------------------------------------------------------ XMP et IPTC */

const XMP_FIELDS = [
  ['creator', /<dc:creator>[\s\S]*?<rdf:li[^>]*>([^<]+)</], ['title', /<dc:title>[\s\S]*?<rdf:li[^>]*>([^<]+)</],
  ['description', /<dc:description>[\s\S]*?<rdf:li[^>]*>([^<]+)</], ['rights', /<dc:rights>[\s\S]*?<rdf:li[^>]*>([^<]+)</],
  ['creatorTool', /xmp:CreatorTool(?:="([^"]+)"|>([^<]+)<)/], ['createDate', /xmp:CreateDate(?:="([^"]+)"|>([^<]+)<)/],
  ['modifyDate', /xmp:ModifyDate(?:="([^"]+)"|>([^<]+)<)/], ['documentId', /xmpMM:DocumentID(?:="([^"]+)"|>([^<]+)<)/],
  ['originalDocumentId', /xmpMM:OriginalDocumentID(?:="([^"]+)"|>([^<]+)<)/],
  ['city', /photoshop:City(?:="([^"]+)"|>([^<]+)<)/], ['country', /photoshop:Country(?:="([^"]+)"|>([^<]+)<)/],
  ['gpsLatitude', /exif:GPSLatitude(?:="([^"]+)"|>([^<]+)<)/], ['gpsLongitude', /exif:GPSLongitude(?:="([^"]+)"|>([^<]+)<)/],
  ['software', /tiff:Software(?:="([^"]+)"|>([^<]+)<)/], ['ownerName', /aux:OwnerName(?:="([^"]+)"|>([^<]+)<)/],
  ['serialNumber', /aux:SerialNumber(?:="([^"]+)"|>([^<]+)<)/], ['motionPhoto', /(?:GCamera:MotionPhoto|GCamera:MicroVideo)(?:="([^"]+)"|>([^<]+)<)/],
  ['aiGenerated', /(?:DigitalSourceType)(?:="([^"]+)"|>([^<]+)<)/]
];
const xmlText = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
/* éléments <rdf:li> d'une liste XMP (<dc:subject><rdf:Bag><rdf:li>…) */
function xmpList(text, tag) {
  const m = new RegExp('<' + tag + '[\\s>][\\s\\S]*?</' + tag + '>').exec(text);
  return m ? [...m[0].matchAll(/<rdf:li[^>]*>([^<]+)</g)].map(x => xmlText(x[1])).filter(Boolean) : [];
}
export function parseXmp(text) {
  const out = {};
  for (const [name, re] of XMP_FIELDS) {
    const m = re.exec(text);
    if (m) { const v = (m[1] || m[2] || '').trim(); if (v) out[name] = v; }
  }
  out.history = (text.match(/<stEvt:softwareAgent>/g) || text.match(/stEvt:softwareAgent="/g) || []).length;
  /* Visages nommés par un logiciel de photos : régions MWG (Lightroom, digiKam), Microsoft (Galerie Windows), IPTC. */
  const people = new Set();
  for (const re of [/mwg-rs:Name="([^"]+)"/g, /<mwg-rs:Name>([^<]+)</g, /MPReg:PersonDisplayName="([^"]+)"/g, /<MPReg:PersonDisplayName>([^<]+)</g])
    for (const m of text.matchAll(re)) people.add(xmlText(m[1]));
  for (const v of xmpList(text, 'Iptc4xmpExt:PersonInImage')) people.add(v);
  people.delete('');
  if (people.size) out.people = [...people];
  const keywords = [...new Set(xmpList(text, 'dc:subject').concat(xmpList(text, 'lr:hierarchicalSubject')))];
  if (keywords.length) out.keywords = keywords;
  const taken = /(?:photoshop:DateCreated|exif:DateTimeOriginal)(?:="([^"]+)"|>([^<]+)<)/.exec(text);
  if (taken) out.dateCreated = (taken[1] || taken[2]).trim();
  const rating = /xmp:Rating(?:="([^"]+)"|>([^<]+)<)/.exec(text);
  if (rating) out.rating = (rating[1] || rating[2]).trim();
  return out;
}

const IPTC_FIELDS = { 5: 'title', 25: 'keywords', 55: 'dateCreated', 80: 'byline', 90: 'city', 92: 'sublocation', 95: 'state', 101: 'country', 105: 'headline', 110: 'credit', 115: 'source', 116: 'copyright', 120: 'caption' };
export function parseIptc(b) {
  const out = {};
  let i = 0;
  while (i + 12 <= b.length) {
    if (!startsWith(b, i, '8BIM')) break;
    const id = (b[i + 4] << 8) | b[i + 5];
    let nameLen = b[i + 6] + 1; if (nameLen % 2) nameLen++;
    const sizeAt = i + 6 + nameLen;
    if (sizeAt + 4 > b.length) break;
    const size = ((b[sizeAt] << 24) | (b[sizeAt + 1] << 16) | (b[sizeAt + 2] << 8) | b[sizeAt + 3]) >>> 0;
    const dataAt = sizeAt + 4;
    if (id === 0x0404) {
      let p = dataAt;
      const end = Math.min(b.length, dataAt + size);
      while (p + 5 <= end && b[p] === 0x1C) {
        const rec = b[p + 1], ds = b[p + 2], len = (b[p + 3] << 8) | b[p + 4];
        if (rec === 2 && IPTC_FIELDS[ds] && p + 5 + len <= end) {
          const v = utf8(b.subarray(p + 5, p + 5 + len)).trim();
          const key = IPTC_FIELDS[ds];
          if (v) out[key] = out[key] ? out[key] + ', ' + v : v;
        }
        p += 5 + len;
      }
    }
    i = dataAt + size + (size % 2);
  }
  return out;
}

/* ------------------------------------------------------------------ JPEG */

const SOF_MARKERS = new Set([0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF]);

/** Découpe un JPEG en segments. Chaque segment : { marker, start, end, kind }. */
function jpegSegments(b) {
  const segs = [];
  let i = 2;
  segs.push({ marker: 0xD8, start: 0, end: 2, kind: 'SOI' });
  while (i + 2 <= b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const marker = b[i + 1];
    if (marker === 0xFF) { i++; continue; }                       // remplissage
    if (marker === 0xD9) { segs.push({ marker, start: i, end: i + 2, kind: 'EOI' }); i += 2; break; }
    if (marker === 0x00 || (marker >= 0xD0 && marker <= 0xD7) || marker === 0x01) { i += 2; continue; }
    if (i + 4 > b.length) break;
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) break;
    const seg = { marker, start: i, end: i + 2 + len, kind: 'OTHER' };
    const d = i + 4;
    if (marker === 0xE0 && startsWith(b, d, 'JFIF')) seg.kind = 'JFIF';
    else if (marker === 0xE1 && startsWith(b, d, 'Exif\0\0')) seg.kind = 'EXIF';
    else if (marker === 0xE1 && startsWith(b, d, 'http://ns.adobe.com/xap/1.0/\0')) seg.kind = 'XMP';
    else if (marker === 0xE1 && startsWith(b, d, 'http://ns.adobe.com/xmp/extension/\0')) seg.kind = 'XMP_EXT';
    else if (marker === 0xE2 && startsWith(b, d, 'ICC_PROFILE\0')) seg.kind = 'ICC';
    else if (marker === 0xE2 && startsWith(b, d, 'MPF\0')) seg.kind = 'MPF';
    else if (marker === 0xED && startsWith(b, d, 'Photoshop 3.0\0')) seg.kind = 'IPTC';
    else if (marker === 0xEE && startsWith(b, d, 'Adobe')) seg.kind = 'ADOBE';
    else if (marker === 0xFE) seg.kind = 'COMMENT';
    else if (marker >= 0xE0 && marker <= 0xEF) seg.kind = 'APP';
    else if (SOF_MARKERS.has(marker)) seg.kind = 'SOF';
    else if (marker === 0xDA) seg.kind = 'SOS';
    segs.push(seg);
    i = seg.end;
    if (marker === 0xDA) {
      /* données compressées : on avance jusqu'au prochain vrai marqueur */
      let j = i;
      while (j + 1 < b.length) {
        if (b[j] === 0xFF && b[j + 1] !== 0x00 && !(b[j + 1] >= 0xD0 && b[j + 1] <= 0xD7) && b[j + 1] !== 0xFF) break;
        j++;
      }
      if (j + 1 >= b.length) j = b.length;
      seg.end = j;
      i = j;
    }
  }
  return { segs, end: i };
}

function inspectJpeg(b, report) {
  const { segs, end } = jpegSegments(b);
  for (const s of segs) {
    const d = s.start + 4, size = s.end - s.start;
    if (s.kind === 'SOF') { report.height = (b[d + 1] << 8) | b[d + 2]; report.width = (b[d + 3] << 8) | b[d + 4]; }
    else if (s.kind === 'EXIF') { report.exifBytes = b.subarray(d + 6, s.end); report.exif = parseTiff(report.exifBytes); report.blocks.push({ kind: 'exif', bytes: size }); }
    else if (s.kind === 'XMP') { report.xmp = { ...report.xmp, ...parseXmp(utf8(b.subarray(d + 29, s.end))) }; report.blocks.push({ kind: 'xmp', bytes: size }); }
    else if (s.kind === 'XMP_EXT') report.blocks.push({ kind: 'xmp', bytes: size });
    else if (s.kind === 'IPTC') { report.iptc = parseIptc(b.subarray(d + 14, s.end)); report.blocks.push({ kind: 'iptc', bytes: size }); }
    else if (s.kind === 'COMMENT') { report.comments.push(utf8(b.subarray(d, s.end)).replace(/\0+$/, '').trim()); report.blocks.push({ kind: 'comment', bytes: size }); }
    else if (s.kind === 'MPF') report.blocks.push({ kind: 'mpf', bytes: size });
    else if (s.kind === 'APP') report.blocks.push({ kind: 'app', bytes: size, marker: 'APP' + (s.marker - 0xE0) });
    else if (s.kind === 'ICC') report.hasColorProfile = true;
  }
  if (end < b.length) {
    const extra = b.subarray(end);
    let nonZero = false;
    for (let k = 0; k < Math.min(extra.length, 4096); k++) if (extra[k] !== 0) { nonZero = true; break; }
    if (nonZero) {
      const video = extra.length > 12 && findAscii(extra, 'ftyp', 64) !== -1;
      report.trailing = { bytes: extra.length, video };
      report.blocks.push({ kind: video ? 'video' : 'trailing', bytes: extra.length });
    }
  }
}
function findAscii(b, text, limit) {
  const max = Math.min(b.length - text.length, limit);
  for (let i = 0; i <= max; i++) if (startsWith(b, i, text)) return i;
  return -1;
}

function cleanJpeg(b) {
  const { segs } = jpegSegments(b);
  let orientation = 1;
  for (const s of segs) if (s.kind === 'EXIF') { const o = parseTiff(b.subarray(s.start + 10, s.end)).tags.Orientation; if (o >= 1 && o <= 8) orientation = o; }
  const parts = [];
  const keep = new Set(['SOI', 'JFIF', 'ICC', 'ADOBE', 'SOF', 'SOS', 'OTHER', 'EOI']);
  let exifWritten = false;
  for (const s of segs) {
    if (!keep.has(s.kind)) continue;
    parts.push(b.subarray(s.start, s.end));
    if (!exifWritten && (s.kind === 'JFIF' || (s.kind === 'SOI' && !segs.some(x => x.kind === 'JFIF')))) {
      if (orientation !== 1) {
        const tiff = orientationOnlyExif(orientation);
        const len = tiff.length + 8;
        parts.push(new Uint8Array([0xFF, 0xE1, len >> 8, len & 0xFF, 0x45, 0x78, 0x69, 0x66, 0, 0]), tiff);
      }
      exifWritten = true;
    }
  }
  if (!segs.some(s => s.kind === 'EOI')) parts.push(new Uint8Array([0xFF, 0xD9]));
  return concat(parts);
}

/* ------------------------------------------------------------------ PNG */

const PNG_TEXT = new Set(['tEXt', 'zTXt', 'iTXt']);
const PNG_DROP = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME', 'dSIG']);

function pngChunks(b) {
  const chunks = [];
  let i = 8;
  while (i + 12 <= b.length) {
    const len = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
    const type = ascii(b, i + 4, 4);
    const end = i + 12 + len;
    if (end > b.length) break;
    chunks.push({ type, start: i, dataStart: i + 8, dataEnd: i + 8 + len, end });
    i = end;
    if (type === 'IEND') break;
  }
  return { chunks, end: i };
}
async function inflate(bytes) {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (e) { return null; }
}
async function inspectPng(b, report) {
  const { chunks, end } = pngChunks(b);
  for (const c of chunks) {
    const data = b.subarray(c.dataStart, c.dataEnd), size = c.end - c.start;
    if (c.type === 'IHDR') { const v = new DataView(b.buffer, b.byteOffset + c.dataStart, 8); report.width = v.getUint32(0); report.height = v.getUint32(4); }
    else if (c.type === 'eXIf') { report.exif = parseTiff(data); report.blocks.push({ kind: 'exif', bytes: size }); }
    else if (c.type === 'tIME' && data.length >= 7) {
      report.text.push({ key: 'Last modified', value: `${(data[0] << 8) | data[1]}-${String(data[2]).padStart(2, '0')}-${String(data[3]).padStart(2, '0')} ${String(data[4]).padStart(2, '0')}:${String(data[5]).padStart(2, '0')}` });
      report.blocks.push({ kind: 'time', bytes: size });
    } else if (PNG_TEXT.has(c.type)) {
      const zero = data.indexOf(0);
      const key = utf8(data.subarray(0, zero < 0 ? data.length : zero));
      let value = '';
      if (zero >= 0) {
        if (c.type === 'tEXt') value = new TextDecoder('latin1').decode(data.subarray(zero + 1));
        else if (c.type === 'zTXt') { const raw = await inflate(data.subarray(zero + 2)); value = raw ? new TextDecoder('latin1').decode(raw) : ''; }
        else {
          const compressed = data[zero + 1] === 1;
          let p = zero + 3;
          p = data.indexOf(0, p) + 1;              // langue
          p = data.indexOf(0, p) + 1;              // mot-clé traduit
          const body = data.subarray(p);
          const raw = compressed ? await inflate(body) : body;
          value = raw ? utf8(raw) : '';
        }
      }
      if (key === 'XML:com.adobe.xmp') { report.xmp = { ...report.xmp, ...parseXmp(value) }; report.blocks.push({ kind: 'xmp', bytes: size }); }
      else { report.text.push({ key, value: value.trim() }); report.blocks.push({ kind: 'text', bytes: size, key }); }
    } else if (c.type === 'iCCP') report.hasColorProfile = true;
  }
  if (end < b.length) { report.trailing = { bytes: b.length - end, video: false }; report.blocks.push({ kind: 'trailing', bytes: b.length - end }); }
}
function cleanPng(b) {
  const { chunks } = pngChunks(b);
  const parts = [b.subarray(0, 8)];
  for (const c of chunks) if (!PNG_DROP.has(c.type)) parts.push(b.subarray(c.start, c.end));
  return concat(parts);
}

/* ------------------------------------------------------------------ WebP */

function webpChunks(b) {
  const chunks = [];
  let i = 12;
  while (i + 8 <= b.length) {
    const type = ascii(b, i, 4);
    const len = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)) >>> 0;
    const end = i + 8 + len + (len % 2);
    if (i + 8 + len > b.length) break;
    chunks.push({ type, start: i, dataStart: i + 8, dataEnd: i + 8 + len, end: Math.min(end, b.length) });
    i = end;
  }
  return chunks;
}
function inspectWebp(b, report) {
  for (const c of webpChunks(b)) {
    const data = b.subarray(c.dataStart, c.dataEnd), size = c.end - c.start;
    if (c.type === 'VP8X' && data.length >= 10) {
      report.width = 1 + (data[4] | (data[5] << 8) | (data[6] << 16));
      report.height = 1 + (data[7] | (data[8] << 8) | (data[9] << 16));
    } else if (c.type === 'VP8 ' && data.length >= 10 && !report.width) {
      report.width = ((data[7] << 8) | data[6]) & 0x3FFF; report.height = ((data[9] << 8) | data[8]) & 0x3FFF;
    } else if (c.type === 'VP8L' && data.length >= 5 && !report.width) {
      const bits = data[1] | (data[2] << 8) | (data[3] << 16) | (data[4] << 24);
      report.width = (bits & 0x3FFF) + 1; report.height = ((bits >> 14) & 0x3FFF) + 1;
    } else if (c.type === 'EXIF') {
      const off = startsWith(data, 0, 'Exif\0\0') ? 6 : 0;
      report.exif = parseTiff(data.subarray(off)); report.blocks.push({ kind: 'exif', bytes: size });
    } else if (c.type === 'XMP ') { report.xmp = { ...report.xmp, ...parseXmp(utf8(data)) }; report.blocks.push({ kind: 'xmp', bytes: size }); }
    else if (c.type === 'ICCP') report.hasColorProfile = true;
  }
}
function cleanWebp(b) {
  const parts = [];
  const chunks = webpChunks(b);
  let orientation = 1;
  for (const c of chunks) {
    if (c.type !== 'EXIF') continue;
    const data = b.subarray(c.dataStart, c.dataEnd);
    const o = parseTiff(data.subarray(startsWith(data, 0, 'Exif\0\0') ? 6 : 0)).tags.Orientation;
    if (o >= 1 && o <= 8) orientation = o;
  }
  const hasVp8x = chunks.some(c => c.type === 'VP8X');
  const keepOrientation = orientation !== 1 && hasVp8x;
  for (const c of chunks) {
    if (c.type === 'EXIF' || c.type === 'XMP ') continue;
    let chunk = b.subarray(c.start, c.end);
    if (c.type === 'VP8X') {                       // drapeaux EXIF (0x08) et XMP (0x04)
      chunk = chunk.slice();
      chunk[8] &= ~(0x08 | 0x04);
      if (keepOrientation) chunk[8] |= 0x08;
    }
    parts.push(chunk);
  }
  if (keepOrientation) {
    const tiff = orientationOnlyExif(orientation);
    const head = new Uint8Array(8);
    head.set([0x45, 0x58, 0x49, 0x46, tiff.length, 0, 0, 0]);
    parts.push(head, tiff);
  }
  const orientationLost = orientation !== 1 && !keepOrientation;
  const body = concat(parts);
  const head = new Uint8Array(12);
  head.set(b.subarray(0, 12));
  const size = body.length + 4;
  head[4] = size & 0xFF; head[5] = (size >> 8) & 0xFF; head[6] = (size >> 16) & 0xFF; head[7] = (size >> 24) & 0xFF;
  return { bytes: concat([head, body]), orientationLost };
}

/* ------------------------------------------------------------------ point d'entrée */

/**
 * Le fichier est-il une image entière ? Une signature correcte ne suffit pas : un téléchargement interrompu
 * ou un fichier renommé commence bien, puis ne contient pas d'image.
 * @returns {null|'noImage'|'truncated'} null si tout va bien
 */
export function integrity(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const format = detectFormat(b);
  if (format === 'jpeg') {
    const { segs } = jpegSegments(b);
    if (!segs.some(s => s.kind === 'SOF') || !segs.some(s => s.kind === 'SOS')) return 'noImage';
    return segs.some(s => s.kind === 'EOI') ? null : 'truncated';
  }
  if (format === 'png') {
    const { chunks } = pngChunks(b);
    if (!chunks.length || chunks[0].type !== 'IHDR' || !chunks.some(c => c.type === 'IDAT')) return 'noImage';
    return chunks[chunks.length - 1].type === 'IEND' ? null : 'truncated';
  }
  if (format === 'webp') {
    const declared = (b[4] | (b[5] << 8) | (b[6] << 16) | (b[7] << 24)) >>> 0;
    const chunks = webpChunks(b);
    if (!chunks.some(c => c.type === 'VP8 ' || c.type === 'VP8L' || c.type === 'ANMF')) return declared + 8 > b.length ? 'truncated' : 'noImage';
    return declared + 8 > b.length + 1 ? 'truncated' : null;
  }
  if (format === 'gif') {
    const g = gifBlocks(b);
    if (!g.blocks.some(x => x.type === 'image')) return g.trailer ? 'noImage' : 'truncated';
    return g.trailer ? null : 'truncated';
  }
  return null;
}

/** @returns {Promise<object>} rapport complet sur les données cachées du fichier */
export async function inspect(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const report = {
    format: detectFormat(b), size: b.length, width: 0, height: 0,
    exif: null, xmp: {}, iptc: {}, comments: [], text: [], trailing: null, blocks: [], hasColorProfile: false
  };
  try {
    if (report.format === 'jpeg') inspectJpeg(b, report);
    else if (report.format === 'png') await inspectPng(b, report);
    else if (report.format === 'webp') inspectWebp(b, report);
    else if (report.format === 'gif') inspectGif(b, report);
    else if (report.format === 'tiff') {
      /* un fichier TIFF est lui-même le bloc que les autres formats rangent dans « EXIF » : on le lit, sans le réécrire */
      report.exif = parseTiff(b);
      report.readOnly = true;
      const dim = k => { const t = report.exif.tags[k]; return typeof t === 'number' ? t : 0; };
      report.width = dim('ImageWidth'); report.height = dim('ImageLength');
    }
  } catch (e) { report.error = String(e && e.message || e); }
  /* Un bloc EXIF qui ne contient que le sens de la photo ne révèle rien : il n'est pas compté. */
  const e = report.exif;
  if (e && !e.gps && !e.thumbnail && !e.makerNoteBytes && Object.keys(e.tags).every(k => k === 'Orientation') && e.count <= 1) {
    report.exifMinimal = true;
    report.blocks = report.blocks.filter(x => x.kind !== 'exif');
  }
  report.hiddenBytes = report.blocks.reduce((n, x) => n + x.bytes, 0);
  /* numéro de série caché dans les données du fabricant */
  if (report.exif && report.exif.makerNoteAt) {
    const serial = makerNoteSerial(report.exifBytes || b, report.exif.makerNoteAt, report.exif.makerNoteBytes, report.exif.tags.Make);
    if (serial && /^[\w .:-]{3,32}$/.test(serial)) report.exif.tags.MakerNoteSerial = serial;
  }
  delete report.exifBytes;
  report.supported = ['jpeg', 'png', 'webp', 'gif', 'tiff'].includes(report.format);
  if (report.supported && !report.readOnly) report.damaged = integrity(b);
  return report;
}

/** @returns {{bytes: Uint8Array, removed: number, note?: string}} le fichier sans ses données cachées */
export function clean(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const format = detectFormat(b);
  /* On ne fabrique jamais de copie à partir d'un fichier qui n'est pas une image entière : elle serait illisible. */
  if (integrity(b)) throw new Error('fichier endommagé');
  let out, note;
  if (format === 'jpeg') out = cleanJpeg(b);
  else if (format === 'png') out = cleanPng(b);
  else if (format === 'webp') { const r = cleanWebp(b); out = r.bytes; if (r.orientationLost) note = 'orientation'; }
  else if (format === 'gif') out = cleanGif(b);
  else throw new Error('format non pris en charge');
  return { bytes: out, removed: b.length - out.length, note };
}

/* ------------------------------------------------------------------ archive ZIP (sans compression) */

let crcTable = null;
export function crc32(b) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
  }
  let c = 0xFFFFFFFF;
  for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
/** Regroupe plusieurs fichiers dans une archive ZIP simple. files : [{ name, bytes }] */
export function zip(files) {
  const enc = new TextEncoder();
  const local = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.bytes), size = f.bytes.length;
    const lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034B50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, size, true); lv.setUint32(22, size, true); lv.setUint16(26, name.length, true);
    lh.set(name, 30);
    const ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014B50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, size, true); cv.setUint32(24, size, true); cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    ch.set(name, 46);
    local.push(lh, f.bytes); central.push(ch);
    offset += lh.length + size;
  }
  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054B50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
  return concat([...local, ...central, end]);
}
