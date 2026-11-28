/* Outil : « Calculer un sous-réseau » : IPv4 et IPv6, découpage, appartenance, table des masques. Tout dans le navigateur. */
import { parseAny, parseCidr, parseCidr6, splitCidr, splitCidr6, contains, contains6, parseIPv4, parseIPv6, bigToText, maskTable, vlsm, parseNeeds } from '../lib/subnet.js';
import { t, fmt, getLang } from '../lib/i18n.js';
import { h, icon, clear, copyText, debounce } from '../lib/dom.js';

export const strings = {
  en: {
    'sn.why': 'Type an address with its prefix or mask: the tool gives the network, the usable range, the broadcast address and the number of hosts, for IPv4 and IPv6. Nothing leaves your browser.',
    'sn.label': 'Address and prefix or mask', 'sn.ph': '192.168.1.10/24, 10.0.0.5 255.255.255.0, 2001:db8::1/64', 'sn.go': 'Calculate', 'sn.clear': 'Clear', 'sn.copy': 'Copy', 'sn.share': 'Copy a link to this result',
    'sn.invalid': 'This is not a valid address. Expected: four numbers from 0 to 255 separated by dots, or an IPv6 address, followed by /prefix or a mask.',
    'sn.assumed': 'No prefix given: a single address (/32 for IPv4, /128 for IPv6) is assumed.',
    'sn.maskKind.mask': 'Read as a decimal mask.', 'sn.maskKind.wildcard': 'Read as an inverted mask (wildcard).',
    'sn.r.ip': 'Address', 'sn.r.cidr': 'Network (CIDR)', 'sn.r.network': 'Network address', 'sn.r.broadcast': 'Broadcast address', 'sn.r.range': 'Usable hosts', 'sn.r.hosts': 'Number of hosts',
    'sn.r.mask': 'Mask', 'sn.r.wildcard': 'Inverted mask', 'sn.r.class': 'Historical class', 'sn.r.type': 'Kind of address', 'sn.r.hex': 'Hexadecimal', 'sn.r.int': 'As a number', 'sn.r.next': 'Next network',
    'sn.r.expanded': 'Expanded form', 'sn.r.compressed': 'Compressed form', 'sn.r.last': 'Last address', 'sn.r.count': 'Number of addresses', 'sn.r.sub64': 'Number of /64 networks', 'sn.r.mapped': 'Embedded IPv4 address',
    'sn.hosts.p2p': '2 (point-to-point link, no broadcast)', 'sn.hosts.one': '1 (a single address)', 'sn.count.pow': '2^{p} = {n}',
    'sn.type.private': 'private (RFC 1918): used in homes and companies, not routed on the Internet', 'sn.type.public': 'public: reachable on the Internet',
    'sn.type.loopback': 'loopback: the machine itself', 'sn.type.linkLocal': 'link-local: automatic address, this network only', 'sn.type.multicast': 'multicast: a group of receivers',
    'sn.type.cgnat': 'carrier-grade NAT (100.64.0.0/10): shared by Internet providers', 'sn.type.ietf': 'reserved for Internet protocols (192.0.0.0/24)', 'sn.type.sixToFourRelay': 'former 6to4 relay (192.88.99.0/24), abandoned',
    'sn.type.nat64': 'NAT64 (64:ff9b::/96): an IPv4 address seen from an IPv6-only network', 'sn.type.discard': 'discard block (100::/64): what is sent there is thrown away',
    'sn.r.ptr': 'Reverse name (PTR)', 'sn.type.documentation': 'reserved for documentation and examples', 'sn.type.benchmark': 'reserved for network benchmarks',
    'sn.type.reserved': 'reserved', 'sn.type.broadcast': 'limited broadcast', 'sn.type.thisNetwork': '"this network" (0.0.0.0/8)',
    'sn.type.ula': 'unique local (fc00::/7): the private addresses of IPv6', 'sn.type.global': 'global unicast: reachable on the Internet', 'sn.type.unspecified': 'unspecified address (::)',
    'sn.type.ipv4Mapped': 'IPv4 address mapped into IPv6', 'sn.type.teredo': 'Teredo tunnel', 'sn.type.sixToFour': '6to4 tunnel',
    'sn.binary': 'Binary view', 'sn.binaryHelp': 'Network part in colour, host part in grey: the prefix is where the colour stops.', 'sn.binNet': 'network', 'sn.binHost': 'host',
    'sn.vlsm': 'Share out by needs (VLSM)', 'sn.vlsmHelp': 'Give the number of devices of each group: each one gets the smallest subnet that fits, without overlap. You can name them: sales: 50, wifi: 20.',
    'sn.vlsmLabel': 'Devices per group', 'sn.vlsmPh': '50, 20, 10   or   sales: 50, accounting: 20, wifi: 10', 'sn.vlsmGo': 'Share out',
    'sn.vlsm.empty': 'Type at least one number of devices.', 'sn.vlsm.badNeed': 'Each group needs a whole number of devices, 1 or more.', 'sn.vlsm.tooMany': 'No more than 64 groups.',
    'sn.vlsm.tooSmall': 'This network is too small: these groups need {needed} addresses and it has {available}. Take a larger network or reduce a group.',
    'sn.vlsm.free': '{n} addresses remain free, from {from}.', 'sn.vlsm.full': 'The network is used up entirely.',
    'sn.col.group': 'Group', 'sn.col.need': 'Asked', 'sn.col.mask': 'Mask', 'sn.col.spare': 'Spare',
    'sn.split': 'Split into subnets', 'sn.splitOf': 'Subnets of', 'sn.splitGo': 'Split', 'sn.splitResult.one': '{n} subnet', 'sn.splitResult.other': '{n} subnets', 'sn.splitTooMany': 'That would make {n} subnets: choose a prefix closer to the network (256 at most are listed).',
    'sn.splitBad': 'The new prefix must be larger than the network prefix.', 'sn.col.network': 'Network', 'sn.col.range': 'Usable range', 'sn.col.broadcast': 'Broadcast', 'sn.col.hosts': 'Hosts', 'sn.col.last': 'Last address',
    'sn.contains': 'Is this address inside the network?', 'sn.containsPh': 'Address to test', 'sn.containsGo': 'Test', 'sn.containsYes': '{ip} belongs to {cidr}.', 'sn.containsNo': '{ip} is outside {cidr}.', 'sn.containsBad': 'Enter a valid address of the same family.',
    'sn.table': 'Reference table of IPv4 masks', 'sn.table.prefix': 'Prefix', 'sn.table.mask': 'Mask', 'sn.table.wildcard': 'Inverted', 'sn.table.size': 'Addresses', 'sn.table.hosts': 'Hosts',
    'sn.how': 'Reminders', 'sn.how1': 'Usable hosts = 2^(32 − prefix) − 2: the first address names the network and the last one is the broadcast. Exceptions: /31 (two addresses for a point-to-point link) and /32 (one machine).',
    'sn.how2': 'Private addresses (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16) never go out on the Internet: a router translates them (NAT).',
    'sn.how3': 'In IPv6 a local network is a /64 and a site often receives a /48 or /56: that leaves thousands of /64 networks, there is no need to count hosts.',
    'sn.how4': 'The inverted mask (0.0.0.255 for a /24) is the form used by Cisco access lists and OSPF.'
  },
  fr: {
    'sn.why': 'Tapez une adresse avec son préfixe ou son masque : l’outil donne le réseau, la plage utilisable, l’adresse de diffusion et le nombre d’hôtes, en IPv4 comme en IPv6. Rien ne quitte votre navigateur.',
    'sn.label': 'Adresse et préfixe ou masque', 'sn.ph': '192.168.1.10/24, 10.0.0.5 255.255.255.0, 2001:db8::1/64', 'sn.go': 'Calculer', 'sn.clear': 'Effacer', 'sn.copy': 'Copier', 'sn.share': 'Copier un lien vers ce résultat',
    'sn.invalid': 'Ce n’est pas une adresse valide. Attendu : quatre nombres de 0 à 255 séparés par des points, ou une adresse IPv6, suivis de /préfixe ou d’un masque.',
    'sn.assumed': 'Aucun préfixe donné : une adresse seule (/32 en IPv4, /128 en IPv6) est supposée.',
    'sn.maskKind.mask': 'Lu comme un masque décimal.', 'sn.maskKind.wildcard': 'Lu comme un masque inversé (wildcard).',
    'sn.r.ip': 'Adresse', 'sn.r.cidr': 'Réseau (CIDR)', 'sn.r.network': 'Adresse du réseau', 'sn.r.broadcast': 'Adresse de diffusion', 'sn.r.range': 'Hôtes utilisables', 'sn.r.hosts': 'Nombre d’hôtes',
    'sn.r.mask': 'Masque', 'sn.r.wildcard': 'Masque inversé', 'sn.r.class': 'Classe historique', 'sn.r.type': 'Nature de l’adresse', 'sn.r.hex': 'Hexadécimal', 'sn.r.int': 'En nombre', 'sn.r.next': 'Réseau suivant',
    'sn.r.expanded': 'Forme développée', 'sn.r.compressed': 'Forme compressée', 'sn.r.last': 'Dernière adresse', 'sn.r.count': 'Nombre d’adresses', 'sn.r.sub64': 'Nombre de réseaux /64', 'sn.r.mapped': 'Adresse IPv4 embarquée',
    'sn.hosts.p2p': '2 (liaison point à point, pas de diffusion)', 'sn.hosts.one': '1 (une seule adresse)', 'sn.count.pow': '2^{p} = {n}',
    'sn.type.private': 'privée (RFC 1918) : maisons et entreprises, jamais routée sur Internet', 'sn.type.public': 'publique : joignable sur Internet',
    'sn.type.loopback': 'bouclage : la machine elle-même', 'sn.type.linkLocal': 'lien local : adresse automatique, ce réseau seulement', 'sn.type.multicast': 'multidiffusion : un groupe de récepteurs',
    'sn.type.cgnat': 'NAT d’opérateur (100.64.0.0/10) : partagée par les fournisseurs d’accès', 'sn.type.ietf': 'réservée aux protocoles d’Internet (192.0.0.0/24)', 'sn.type.sixToFourRelay': 'ancien relais 6to4 (192.88.99.0/24), abandonné',
    'sn.type.nat64': 'NAT64 (64:ff9b::/96) : une adresse IPv4 vue depuis un réseau tout IPv6', 'sn.type.discard': 'bloc poubelle (100::/64) : ce qui y est envoyé est jeté',
    'sn.r.ptr': 'Nom inverse (PTR)', 'sn.type.documentation': 'réservée à la documentation et aux exemples', 'sn.type.benchmark': 'réservée aux bancs d’essai réseau',
    'sn.type.reserved': 'réservée', 'sn.type.broadcast': 'diffusion limitée', 'sn.type.thisNetwork': '« ce réseau » (0.0.0.0/8)',
    'sn.type.ula': 'locale unique (fc00::/7) : les adresses privées de l’IPv6', 'sn.type.global': 'globale : joignable sur Internet', 'sn.type.unspecified': 'adresse non spécifiée (::)',
    'sn.type.ipv4Mapped': 'adresse IPv4 représentée en IPv6', 'sn.type.teredo': 'tunnel Teredo', 'sn.type.sixToFour': 'tunnel 6to4',
    'sn.binary': 'Vue binaire', 'sn.binaryHelp': 'Partie réseau en couleur, partie hôte en gris : le préfixe s’arrête là où la couleur s’arrête.', 'sn.binNet': 'réseau', 'sn.binHost': 'hôte',
    'sn.vlsm': 'Répartir selon les besoins (VLSM)', 'sn.vlsmHelp': 'Donnez le nombre de postes de chaque groupe : chacun reçoit le plus petit sous-réseau qui lui suffit, sans chevauchement. Vous pouvez les nommer : ventes: 50, wifi: 20.',
    'sn.vlsmLabel': 'Postes par groupe', 'sn.vlsmPh': '50, 20, 10   ou   ventes: 50, compta: 20, wifi: 10', 'sn.vlsmGo': 'Répartir',
    'sn.vlsm.empty': 'Tapez au moins un nombre de postes.', 'sn.vlsm.badNeed': 'Chaque groupe demande un nombre entier de postes, 1 ou plus.', 'sn.vlsm.tooMany': 'Pas plus de 64 groupes.',
    'sn.vlsm.tooSmall': 'Ce réseau est trop petit : ces groupes demandent {needed} adresses et il en a {available}. Prenez un réseau plus grand ou réduisez un groupe.',
    'sn.vlsm.free': 'Il reste {n} adresses libres, à partir de {from}.', 'sn.vlsm.full': 'Le réseau est entièrement utilisé.',
    'sn.col.group': 'Groupe', 'sn.col.need': 'Demandé', 'sn.col.mask': 'Masque', 'sn.col.spare': 'Marge',
    'sn.split': 'Découper en sous-réseaux', 'sn.splitOf': 'Sous-réseaux de', 'sn.splitGo': 'Découper', 'sn.splitResult.one': '{n} sous-réseau', 'sn.splitResult.other': '{n} sous-réseaux', 'sn.splitTooMany': 'Cela ferait {n} sous-réseaux : choisissez un préfixe plus proche du réseau (256 au plus sont listés).',
    'sn.splitBad': 'Le nouveau préfixe doit être plus grand que celui du réseau.', 'sn.col.network': 'Réseau', 'sn.col.range': 'Plage utilisable', 'sn.col.broadcast': 'Diffusion', 'sn.col.hosts': 'Hôtes', 'sn.col.last': 'Dernière adresse',
    'sn.contains': 'Cette adresse est-elle dans ce réseau ?', 'sn.containsPh': 'Adresse à tester', 'sn.containsGo': 'Tester', 'sn.containsYes': '{ip} appartient à {cidr}.', 'sn.containsNo': '{ip} est en dehors de {cidr}.', 'sn.containsBad': 'Entrez une adresse valide de la même famille.',
    'sn.table': 'Table de référence des masques IPv4', 'sn.table.prefix': 'Préfixe', 'sn.table.mask': 'Masque', 'sn.table.wildcard': 'Inversé', 'sn.table.size': 'Adresses', 'sn.table.hosts': 'Hôtes',
    'sn.how': 'Rappels', 'sn.how1': 'Hôtes utilisables = 2^(32 − préfixe) − 2 : la première adresse nomme le réseau et la dernière sert à la diffusion. Exceptions : /31 (deux adresses pour une liaison point à point) et /32 (une machine).',
    'sn.how2': 'Les adresses privées (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16) ne sortent jamais sur Internet : un routeur les traduit (NAT).',
    'sn.how3': 'En IPv6, un réseau local est un /64 et un site reçoit souvent un /48 ou un /56 : cela laisse des milliers de réseaux /64, inutile de compter les hôtes.',
    'sn.how4': 'Le masque inversé (0.0.0.255 pour un /24) est la forme des listes d’accès Cisco et d’OSPF.'
  }
};

export async function mount(root, params) {
  const state = { r: null, split: null, containsMsg: null };
  const input = h('input', { class: 'tb-input mono', type: 'text', id: 'snInput', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', i18nPh: 'sn.ph' });
  const out = h('div', { class: 'tb-stack', 'aria-live': 'polite' });
  const splitSel = h('select', { class: 'tb-input', id: 'snSplit' });
  const containsIn = h('input', { class: 'tb-input mono', type: 'text', id: 'snContains', spellcheck: 'false', autocomplete: 'off', i18nPh: 'sn.containsPh' });

  const big = n => bigToText(n, getLang() === 'fr' ? ' ' : ',');
  const pow = r => t('sn.count.pow', { p: r.countPow, n: big(r.count) });
  const row = (key, value, copyable = true) => [h('dt', { i18n: key }), h('dd', { class: 'sn-val' }, h('span', { class: 'mono', text: value }), copyable && value ? h('button', { class: 'tb-btn ghost small sn-copy', type: 'button', 'aria-label': t('sn.copy') + ' ' + t(key), onclick: () => copyText(value) }, icon('copy', 13)) : null)];

  function compute() {
    const v = input.value.trim();
    state.r = v ? parseAny(v) : null;
    state.split = null; state.containsMsg = null; state.vlsm = null;
    if (state.r) {
      const vals = state.r.version === 4 ? [...Array(32 - state.r.prefix + 1).keys()].map(i => state.r.prefix + i).slice(1) : [...Array(Math.min(128 - state.r.prefix, 64)).keys()].map(i => state.r.prefix + 1 + i);
      clear(splitSel, vals.map(p => h('option', { value: String(p), text: '/' + p + (state.r.version === 4 ? '  (' + fmt(2 ** (32 - p)) + ')' : ''), selected: p === state.r.prefix + 2 || (vals.length < 2 && p === vals[0]) })));
    }
    paint();
  }
  function doSplit() {
    if (!state.r) return;
    const np = +splitSel.value;
    state.split = state.r.version === 4 ? splitCidr(state.r, np) : splitCidr6(state.r, np);
    paint();
  }
  function doContains() {
    if (!state.r) return;
    const v = containsIn.value.trim();
    const ok = state.r.version === 4 ? contains(state.r, v) : contains6(state.r, v);
    const ip = state.r.version === 4 ? v : (parseIPv6(v) !== null ? v : null);
    state.containsMsg = ok === null || (state.r.version === 4 && parseIPv4(v) === null) ? { level: 'warn', text: t('sn.containsBad') } : ok ? { level: 'ok', text: t('sn.containsYes', { ip, cidr: state.r.cidr }) } : { level: 'warn', text: t('sn.containsNo', { ip, cidr: state.r.cidr }) };
    paint();
  }

  function binaryView(r) {
    const groups = r.binary.map((bits, i) => h('span', { class: 'sn-group' }, bits.map(b => h('b', { class: 'sn-bit ' + (b.network ? 'net' : 'host'), text: b.bit })), i < r.binary.length - 1 ? h('i', { class: 'sn-sep', text: r.version === 4 ? '.' : ':' }) : null));
    return h('div', { class: 'sn-binwrap' }, h('div', { class: 'sn-bin' }, groups),
      h('p', { class: 'tb-hint' }, h('b', { class: 'sn-bit net', text: '1' }), ' ', h('span', { i18n: 'sn.binNet' }), '   ', h('b', { class: 'sn-bit host', text: '0' }), ' ', h('span', { i18n: 'sn.binHost' }), '. ', h('span', { i18n: 'sn.binaryHelp' })));
  }
  function resultRows(r) {
    if (r.version === 4) {
      const hosts = r.prefix === 32 ? t('sn.hosts.one') : r.prefix === 31 ? t('sn.hosts.p2p') : fmt(r.hosts);
      return [row('sn.r.ip', r.ip), row('sn.r.cidr', r.cidr), row('sn.r.network', r.network), row('sn.r.broadcast', r.broadcast),
        row('sn.r.range', r.firstHost + (r.prefix === 32 ? '' : '  →  ' + r.lastHost)), row('sn.r.hosts', hosts, false),
        row('sn.r.mask', r.mask), row('sn.r.wildcard', r.wildcard), row('sn.r.class', r.classe, false), row('sn.r.type', t('sn.type.' + r.type), false),
        row('sn.r.hex', r.hex), row('sn.r.int', String(r.ipInt)), row('sn.r.ptr', r.ptr), r.nextNetwork ? row('sn.r.next', r.nextNetwork + '/' + r.prefix) : null];
    }
    return [row('sn.r.ip', r.ip), row('sn.r.expanded', r.expanded), row('sn.r.cidr', r.cidr), row('sn.r.network', r.networkExpanded), row('sn.r.last', r.lastAddress),
      row('sn.r.count', pow(r), false), r.prefix < 64 ? row('sn.r.sub64', big(r.subnetsOf64), false) : null, row('sn.r.mask', r.mask), row('sn.r.type', t('sn.type.' + r.type), false), r.mappedIPv4 ? row('sn.r.mapped', r.mappedIPv4) : null, row('sn.r.ptr', r.ptr)];
  }
  const vlsmIn = h('input', { class: 'tb-input mono', id: 'snVlsm', type: 'text', spellcheck: 'false', autocomplete: 'off', i18nPh: 'sn.vlsmPh' });
  const doVlsm = () => { state.vlsm = vlsm(state.r, parseNeeds(vlsmIn.value)); paint(); };
  vlsmIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doVlsm(); } });
  function vlsmView() {
    const v = state.vlsm;
    if (!v) return null;
    if (v.error) return h('p', { class: 'tb-note warn', role: 'alert', text: t('sn.vlsm.' + v.error, { needed: fmt(v.needed || 0), available: fmt(v.available || 0) }) });
    return h('div', { class: 'tb-stack' },
      h('div', { class: 'tb-scroll sn-tablewrap' }, h('table', { class: 'tb-table sn-table' },
        h('thead', null, h('tr', null, h('th', { i18n: 'sn.col.group' }), h('th', { i18n: 'sn.col.need' }), h('th', { i18n: 'sn.col.network' }), h('th', { i18n: 'sn.col.mask' }), h('th', { i18n: 'sn.col.range' }), h('th', { i18n: 'sn.col.broadcast' }), h('th', { i18n: 'sn.col.hosts' }), h('th', { i18n: 'sn.col.spare' }))),
        h('tbody', null, v.subnets.map((x, i) => h('tr', null, h('td', { text: x.name || '#' + (i + 1) }), h('td', { text: fmt(x.need) }), h('td', { class: 'mono', text: x.cidr }), h('td', { class: 'mono', text: x.mask }),
          h('td', { class: 'mono', text: x.firstHost + ' → ' + x.lastHost }), h('td', { class: 'mono', text: x.broadcast }), h('td', { text: fmt(x.hosts) }), h('td', { class: 'tb-dim', text: fmt(x.spare) })))))),
      h('p', { class: 'tb-hint', text: v.free > 0 ? t('sn.vlsm.free', { n: fmt(v.free), from: v.freeFrom }) : t('sn.vlsm.full') }),
      h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => copyText(v.subnets.map((x, i) => [(x.name || '#' + (i + 1)), x.need, x.cidr, x.mask, x.firstHost + '-' + x.lastHost, x.broadcast].join('\t')).join('\n')) }, icon('copy', 15), h('span', { text: t('sn.copy') }))));
  }
  function splitView() {
    const s = state.split;
    if (!s) return null;
    if (s.tooMany) return h('p', { class: 'tb-note warn', text: t('sn.splitTooMany', { n: fmt(s.count) }) });
    const v4 = state.r.version === 4;
    return h('div', { class: 'tb-stack' }, h('p', { class: 'tb-hint', text: t(s.length === 1 ? 'sn.splitResult.one' : 'sn.splitResult.other', { n: fmt(s.length) }) }),
      h('div', { class: 'tb-scroll sn-tablewrap' }, h('table', { class: 'tb-table sn-table' },
        h('thead', null, h('tr', null, h('th', { text: '#' }), h('th', { i18n: 'sn.col.network' }), h('th', { i18n: v4 ? 'sn.col.range' : 'sn.col.last' }), v4 ? h('th', { i18n: 'sn.col.broadcast' }) : null, h('th', { i18n: 'sn.col.hosts' }))),
        h('tbody', null, s.map((x, i) => h('tr', null, h('td', { class: 'tb-dim', text: String(i + 1) }), h('td', { class: 'mono', text: x.cidr }),
          h('td', { class: 'mono', text: v4 ? (x.prefix === 32 ? x.firstHost : x.firstHost + ' → ' + x.lastHost) : x.lastAddress }), v4 ? h('td', { class: 'mono', text: x.broadcast }) : null,
          h('td', { text: v4 ? (x.prefix >= 31 ? String(x.hosts) : fmt(x.hosts)) : pow(x) })))))));
  }
  function paint() {
    clear(out);
    const v = input.value.trim();
    if (!v) return;
    const r = state.r;
    if (!r) { out.append(h('p', { class: 'tb-note warn', i18n: 'sn.invalid' })); return; }
    const notes = [];
    if (r.assumed) notes.push(h('p', { class: 'tb-hint', i18n: 'sn.assumed' }));
    if (r.maskKind && r.maskKind !== 'prefix') notes.push(h('p', { class: 'tb-hint', i18n: 'sn.maskKind.' + r.maskKind }));
    const shareUrl = location.href.replace(/#.*$/, '') + '#subnet/' + encodeURIComponent(r.ip + '/' + r.prefix);
    out.append(h('section', { class: 'tb-panel tb-stack' },
      h('div', { class: 'tb-verdict' }, h('strong', { class: 'mono sn-head', text: r.cidr }), h('span', { class: 'tb-dim', text: 'IPv' + r.version })),
      notes,
      h('dl', { class: 'tb-kv sn-kv' }, resultRows(r)),
      h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => copyText(shareUrl) }, icon('link', 15), h('span', { i18n: 'sn.share' })))));
    out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'sn.binary' }), binaryView(r)));
    out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'sn.split' }),
      h('div', { class: 'tb-row' }, h('label', { for: 'snSplit', i18n: 'sn.splitOf' }), splitSel, h('button', { class: 'tb-btn small', type: 'button', onclick: doSplit }, icon('grid', 15), h('span', { i18n: 'sn.splitGo' }))),
      splitView()));
    if (r.version === 4 && r.prefix <= 30) out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'sn.vlsm' }), h('p', { class: 'tb-dim', i18n: 'sn.vlsmHelp' }),
      h('label', { class: 'tb-label', for: 'snVlsm', i18n: 'sn.vlsmLabel' }), vlsmIn,
      h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn small', type: 'button', onclick: doVlsm }, icon('grid', 15), h('span', { i18n: 'sn.vlsmGo' }))),
      vlsmView()));
    out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'sn.contains' }),
      h('div', { class: 'tb-row' }, containsIn, h('button', { class: 'tb-btn small', type: 'button', onclick: doContains }, icon('search', 15), h('span', { i18n: 'sn.containsGo' }))),
      state.containsMsg ? h('p', { class: 'tb-note ' + state.containsMsg.level, text: state.containsMsg.text }) : null));
  }

  input.addEventListener('input', debounce(compute, 200));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); compute(); } });
  containsIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doContains(); } });
  const table = maskTable();
  root.append(
    h('p', { class: 'tb-dim', i18n: 'sn.why' }),
    h('section', { class: 'tb-panel tb-stack' },
      h('label', { class: 'tb-label', for: 'snInput', i18n: 'sn.label' }), input,
      h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn', type: 'button', onclick: compute }, icon('grid', 16), h('span', { i18n: 'sn.go' })),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = ''; compute(); input.focus(); } }, h('span', { i18n: 'sn.clear' })))),
    out,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'sn.table' }),
      h('div', { class: 'tb-scroll' }, h('table', { class: 'tb-table sn-table' },
        h('thead', null, h('tr', null, h('th', { i18n: 'sn.table.prefix' }), h('th', { i18n: 'sn.table.mask' }), h('th', { i18n: 'sn.table.wildcard' }), h('th', { i18n: 'sn.table.size' }), h('th', { i18n: 'sn.table.hosts' }))),
        h('tbody', null, table.map(x => h('tr', null, h('td', { class: 'mono', text: '/' + x.prefix }), h('td', { class: 'mono', text: x.mask }), h('td', { class: 'mono', text: x.wildcard }), h('td', { text: fmt(x.size) }), h('td', { text: fmt(x.hosts) }))))))),
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'sn.how' }), h('div', null, h('ul', null, ['sn.how1', 'sn.how2', 'sn.how3', 'sn.how4'].map(k => h('li', { i18n: k }))))));
  if (params) { try { input.value = decodeURIComponent(params); } catch (e) { input.value = params; } compute(); }
  return { refresh: paint, destroy() {} };
}
