/* Outil : « Mon mot de passe est-il solide ? » */
import { createEstimator, dictionaryFamily } from '../lib/strength.js';
import { available } from '../data/manifest.js';
import { pwnedCount } from '../lib/pwned.js';
import { passwords, names } from '../data/common.js';
import { t, tn, fmt } from '../lib/i18n.js';
import { h, icon, clear, debounce, NO_FILL } from '../lib/dom.js';

export const strings = {
  en: {
    'pw.label': 'Password to test',
    'pw.ph': 'Type or paste a password',
    'pw.show': 'Show', 'pw.hide': 'Hide',
    'pw.local': 'The analysis is done on this page. The password is not sent anywhere.',
    'pw.personal': 'Make the analysis more precise',
    'pw.personalHelp': 'An attacker who targets you will try words linked to you. Add them here (first name, last name, city, pet, name of the site), separated by spaces.',
    'pw.personalPh': 'e.g. marie dupont lyon',
    'pw.empty': 'Type a password above to see how it would resist an attack.',
    'pw.level.0': 'Very weak', 'pw.level.1': 'Weak', 'pw.level.2': 'Fair', 'pw.level.3': 'Good', 'pw.level.4': 'Excellent',
    'pw.guesses': 'An attacker would need about {n} to find it.',
    'pw.guesses1': 'An attacker would find it on the first tries.',
    'pw.times': 'Time needed to guess it',
    'pw.col.case': 'Situation', 'pw.col.time': 'Time',
    'pw.sc.online_throttled': 'On a website that limits attempts', 'pw.sc.online_throttled.sub': '100 tries per hour',
    'pw.sc.online_unthrottled': 'On a website with no limit', 'pw.sc.online_unthrottled.sub': '10 tries per second',
    'pw.sc.offline_slow': 'After a data leak, passwords well protected', 'pw.sc.offline_slow.sub': '10,000 tries per second',
    'pw.sc.offline_fast': 'After a data leak, passwords badly protected', 'pw.sc.offline_fast.sub': '10 billion tries per second',
    'pw.attacker': 'What an attacker sees in it',
    'pw.attackerHelp': 'Attackers do not try letters at random. They start with common words, names, dates and keyboard patterns. Here is how your password splits up.',
    'pw.advice': 'How to improve it',
    'pw.noAdvice': 'Nothing to add: this password resists well. Use it for one account only.',
    'pw.pat.passwords': 'common password (rank {rank})', 'pw.pat.names': 'common first or last name',
    'pw.pat.word': 'dictionary word', 'pw.pat.personal': 'word linked to you',
    'pw.pat.reversed': ', written backwards', 'pw.pat.l33t': ', with letters replaced by symbols', 'pw.pat.typo': ', one keystroke away from "{word}"',
    'pw.w.typoCommon': 'It is one typing mistake away from a very common password: attackers try these variants right after the list itself.',
    'pw.w.separated': 'The dots or dashes between the characters do not help: programs remove them before trying.',
    'pw.s.phrase': 'Several ordinary words in a row: strong only if you picked them at random. If the sentence exists somewhere (a song, a proverb, a quote, a film line), it is in the attackers\' lists and this estimate is far too generous.',
    'pw.how5': 'The leak search uses SHA-1 because the database of Have I Been Pwned is indexed that way. SHA-1 does not protect anything here: only 5 characters of the fingerprint leave your device, and they match hundreds of different passwords.',
    'pw.pat.spatial': 'neighbouring keys ({kb})', 'pw.pat.repeat': 'repetition', 'pw.pat.sequence': 'logical sequence',
    'pw.pat.year': 'year', 'pw.pat.date': 'date', 'pw.pat.bruteforce': 'no pattern found',
    'pw.kb.qwerty': 'QWERTY keyboard', 'pw.kb.azerty': 'AZERTY keyboard', 'pw.kb.keypad': 'number pad',
    'pw.w.top10': 'This is one of the 10 most used passwords in the world.',
    'pw.w.top100': 'This is one of the 100 most used passwords.',
    'pw.w.common': 'This password is on the lists that attackers try first.',
    'pw.w.similarCommon': 'It looks too much like a very common password.',
    'pw.w.nameAlone': 'A first or last name alone is found in seconds.',
    'pw.w.name': 'First and last names are among the first things attackers try.',
    'pw.w.wordAlone': 'A single word is easy to guess.',
    'pw.w.word': 'It relies on a dictionary word.',
    'pw.w.straightRow': 'A row of keys side by side is tried very early.',
    'pw.w.keyboardPattern': 'Keyboard patterns are well known to attackers.',
    'pw.w.repeatChar': 'A repeated character adds almost nothing.',
    'pw.w.repeatBlock': 'A repeated block is barely harder to guess than the block alone.',
    'pw.w.sequence': 'Sequences like "abc" or "6543" are guessed immediately.',
    'pw.w.year': 'Recent years are tried systematically.',
    'pw.w.date': 'Dates are easy to guess, especially yours.',
    'pw.s.capitalization': 'A capital letter at the start does not help much.',
    'pw.s.allUppercase': 'Writing everything in capitals is almost as easy to guess as lowercase.',
    'pw.s.reversed': 'Words written backwards are not much harder to guess.',
    'pw.s.l33t': 'Replacing "a" with "@" or "o" with "0" is a known trick: attackers try it.',
    'pw.s.longerKeyboard': 'If you use a keyboard pattern, make it longer and change direction several times.',
    'pw.s.avoidRepeat': 'Avoid repeated words and characters.',
    'pw.s.avoidSequence': 'Avoid sequences.',
    'pw.s.avoidYear': 'Avoid years, and above all the ones linked to you.',
    'pw.s.avoidDate': 'Avoid dates and years linked to you.',
    'pw.s.longer': 'Make it longer: length counts more than complexity. Aim for 14 characters or more.',
    'pw.s.passphrase': 'Prefer four or five unrelated words: easier to remember and much harder to guess.',
    'pw.genLink': 'Create a strong password',
    'pw.classic': 'Why other strength meters say something else',
    'pw.classicText': 'Many sites only count the length and the types of characters. For this password ({len} characters, {classes} types) they would announce {naive} bits of strength. In practice, the patterns found above bring it down to about {real} bits. One bit more doubles the work of the attacker.',
    'pw.classicSame': 'Many sites only count the length and the types of characters: here that gives {naive} bits. No weak pattern was found, so the two estimates agree (about {real} bits).',
    'pw.truncated': 'Only the first 100 characters are analysed. The rest only makes it stronger.',
    'pw.leak': 'Has it already leaked?',
    'pw.leakHelp': 'Billions of passwords stolen from hacked websites are public. If yours is among them, attackers try it first, however complex it is.',
    'pw.leakPrivacy': 'This check needs the network. Your password is not sent: only the first 5 characters of its fingerprint go to the Have I Been Pwned service, which cannot find the password from them.',
    'pw.leakBtn': 'Search the known leaks', 'pw.leakBusy': 'Searching...',
    'pw.leakFound.one': 'Found {n} time in known leaks. Do not use it, even if it looks complex.',
    'pw.leakFound.other': 'Found {n} times in known leaks. Do not use it, even if it looks complex.',
    'pw.leakNone': 'Not found in the known leaks. That is good news, but it does not make a weak password strong.',
    'pw.leakDetail': 'Sent: "{prefix}" (5 characters out of 40). Received: {n} fingerprints starting the same way. The comparison was done on this page.',
    'pw.leakError': 'The service could not be reached. Check your connection and try again.',
    'pw.how': 'How does this tool work?',
    'pw.how1': 'It looks for what an attacker tries first: common passwords, names, dictionary words, dates, keyboard patterns (QWERTY and AZERTY), repetitions, sequences and the usual substitutions.',
    'pw.how2': 'It then finds the split of your password that needs the fewest tries, and converts this number into time for four typical attacks.',
    'pw.how3': 'The method is the one published by Daniel Wheeler (zxcvbn, USENIX Security 2016). The code was written for this site: it adds the AZERTY keyboard and accented letters.',
    'pw.how4': 'A result is an estimate, not a guarantee. A strong password must also be unique: one account, one password.',
    'pw.credits': 'Word lists: zxcvbn (Dan Wheeler and Dropbox, MIT), Richelieu (Maxime Alay-Eddine and Paul Barbaste, CC BY 4.0), French package of zxcvbn-ts (MIT; OpenSubtitles via OPUS, ODC-BY; source: Insee). Leak search: Have I Been Pwned.',
    'pw.d.instant': 'instantly', 'pw.d.second.one': '{n} second', 'pw.d.second.other': '{n} seconds',
    'pw.d.minute.one': '{n} minute', 'pw.d.minute.other': '{n} minutes', 'pw.d.hour.one': '{n} hour', 'pw.d.hour.other': '{n} hours',
    'pw.d.day.one': '{n} day', 'pw.d.day.other': '{n} days', 'pw.d.month.one': '{n} month', 'pw.d.month.other': '{n} months',
    'pw.d.year.one': '{n} year', 'pw.d.year.other': '{n} years', 'pw.d.century.one': '{n} century', 'pw.d.century.other': '{n} centuries',
    'pw.d.years': '{n} years', 'pw.d.myears': '{n} million years', 'pw.d.gyears': 'billions of years',
    'pw.n.plain': '{n} tries', 'pw.n.million': '{n} million tries', 'pw.n.billion': '{n} billion tries', 'pw.n.trillion': '{n} trillion tries', 'pw.n.digits': 'a number of tries with {n} digits'
  },
  fr: {
    'pw.label': 'Mot de passe à tester',
    'pw.ph': 'Tapez ou collez un mot de passe',
    'pw.show': 'Afficher', 'pw.hide': 'Masquer',
    'pw.local': 'L’analyse se fait dans cette page. Le mot de passe n’est envoyé nulle part.',
    'pw.personal': 'Rendre l’analyse plus précise',
    'pw.personalHelp': 'Un attaquant qui vous vise essaiera des mots liés à vous. Ajoutez-les ici (prénom, nom, ville, animal, nom du site), séparés par des espaces.',
    'pw.personalPh': 'ex. marie dupont lyon',
    'pw.empty': 'Tapez un mot de passe ci-dessus pour voir comment il résisterait à une attaque.',
    'pw.level.0': 'Très faible', 'pw.level.1': 'Faible', 'pw.level.2': 'Moyen', 'pw.level.3': 'Bon', 'pw.level.4': 'Excellent',
    'pw.guesses': 'Un attaquant aurait besoin d’environ {n} pour le trouver.',
    'pw.guesses1': 'Un attaquant le trouverait dès les premiers essais.',
    'pw.times': 'Temps nécessaire pour le deviner',
    'pw.col.case': 'Situation', 'pw.col.time': 'Temps',
    'pw.sc.online_throttled': 'Sur un site qui limite les essais', 'pw.sc.online_throttled.sub': '100 essais par heure',
    'pw.sc.online_unthrottled': 'Sur un site sans limite', 'pw.sc.online_unthrottled.sub': '10 essais par seconde',
    'pw.sc.offline_slow': 'Après une fuite de données, mots de passe bien protégés', 'pw.sc.offline_slow.sub': '10 000 essais par seconde',
    'pw.sc.offline_fast': 'Après une fuite de données, mots de passe mal protégés', 'pw.sc.offline_fast.sub': '10 milliards d’essais par seconde',
    'pw.attacker': 'Ce qu’un attaquant y voit',
    'pw.attackerHelp': 'Un attaquant n’essaie pas des lettres au hasard. Il commence par les mots courants, les prénoms, les dates et les motifs de clavier. Voici comment votre mot de passe se découpe.',
    'pw.advice': 'Comment l’améliorer',
    'pw.noAdvice': 'Rien à ajouter : ce mot de passe résiste bien. Utilisez-le pour un seul compte.',
    'pw.pat.passwords': 'mot de passe courant (rang {rank})', 'pw.pat.names': 'prénom ou nom courant',
    'pw.pat.word': 'mot du dictionnaire', 'pw.pat.personal': 'mot lié à vous',
    'pw.pat.reversed': ', écrit à l’envers', 'pw.pat.l33t': ', avec des lettres remplacées par des symboles', 'pw.pat.typo': ', à une frappe de « {word} »',
    'pw.w.typoCommon': 'Il est à une faute de frappe d’un mot de passe très courant : les attaquants essaient ces variantes juste après la liste elle-même.',
    'pw.w.separated': 'Les points ou les tirets glissés entre les caractères n’apportent rien : les programmes les retirent avant d’essayer.',
    'pw.s.phrase': 'Plusieurs mots ordinaires à la suite : solide seulement si vous les avez tirés au hasard. Si la phrase existe quelque part (une chanson, un proverbe, une citation, une réplique de film), elle est dans les listes des attaquants et cette estimation est bien trop généreuse.',
    'pw.how5': 'La recherche de fuites utilise SHA-1 parce que la base de Have I Been Pwned est rangée ainsi. SHA-1 ne protège rien ici : seuls 5 caractères de l’empreinte quittent votre appareil, et ils correspondent à des centaines de mots de passe différents.',
    'pw.pat.spatial': 'touches voisines ({kb})', 'pw.pat.repeat': 'répétition', 'pw.pat.sequence': 'suite logique',
    'pw.pat.year': 'année', 'pw.pat.date': 'date', 'pw.pat.bruteforce': 'aucun motif trouvé',
    'pw.kb.qwerty': 'clavier QWERTY', 'pw.kb.azerty': 'clavier AZERTY', 'pw.kb.keypad': 'pavé numérique',
    'pw.w.top10': 'C’est l’un des 10 mots de passe les plus utilisés au monde.',
    'pw.w.top100': 'C’est l’un des 100 mots de passe les plus utilisés.',
    'pw.w.common': 'Ce mot de passe figure dans les listes que les attaquants essaient en premier.',
    'pw.w.similarCommon': 'Il ressemble trop à un mot de passe très courant.',
    'pw.w.nameAlone': 'Un prénom ou un nom seul se trouve en quelques secondes.',
    'pw.w.name': 'Les prénoms et les noms font partie des premiers essais des attaquants.',
    'pw.w.wordAlone': 'Un mot seul est facile à deviner.',
    'pw.w.word': 'Il repose sur un mot du dictionnaire.',
    'pw.w.straightRow': 'Une rangée de touches côte à côte est essayée très tôt.',
    'pw.w.keyboardPattern': 'Les motifs de clavier sont bien connus des attaquants.',
    'pw.w.repeatChar': 'Un caractère répété n’apporte presque rien.',
    'pw.w.repeatBlock': 'Un bloc répété est à peine plus dur à deviner que le bloc seul.',
    'pw.w.sequence': 'Les suites comme « abc » ou « 6543 » sont devinées tout de suite.',
    'pw.w.year': 'Les années récentes sont essayées systématiquement.',
    'pw.w.date': 'Les dates sont faciles à deviner, surtout les vôtres.',
    'pw.s.capitalization': 'Une majuscule au début n’aide presque pas.',
    'pw.s.allUppercase': 'Tout écrire en majuscules est presque aussi facile à deviner qu’en minuscules.',
    'pw.s.reversed': 'Un mot écrit à l’envers n’est pas beaucoup plus dur à deviner.',
    'pw.s.l33t': 'Remplacer « a » par « @ » ou « o » par « 0 » est une astuce connue : les attaquants l’essaient.',
    'pw.s.longerKeyboard': 'Si vous utilisez un motif de clavier, faites-le plus long et changez plusieurs fois de direction.',
    'pw.s.avoidRepeat': 'Évitez les mots et les caractères répétés.',
    'pw.s.avoidSequence': 'Évitez les suites.',
    'pw.s.avoidYear': 'Évitez les années, surtout celles qui vous concernent.',
    'pw.s.avoidDate': 'Évitez les dates et les années qui vous concernent.',
    'pw.s.longer': 'Allongez-le : la longueur compte plus que la complexité. Visez 14 caractères ou plus.',
    'pw.s.passphrase': 'Préférez quatre ou cinq mots sans lien entre eux : plus facile à retenir et bien plus dur à deviner.',
    'pw.genLink': 'Créer un mot de passe solide',
    'pw.classic': 'Pourquoi d’autres indicateurs disent autre chose',
    'pw.classicText': 'Beaucoup de sites comptent seulement la longueur et les types de caractères. Pour ce mot de passe ({len} caractères, {classes} types), ils annonceraient {naive} bits de robustesse. En pratique, les motifs trouvés ci-dessus le ramènent à environ {real} bits. Un bit de plus double le travail de l’attaquant.',
    'pw.classicSame': 'Beaucoup de sites comptent seulement la longueur et les types de caractères : ici cela donne {naive} bits. Aucun motif faible n’a été trouvé, les deux estimations se rejoignent (environ {real} bits).',
    'pw.truncated': 'Seuls les 100 premiers caractères sont analysés. La suite ne fait que le renforcer.',
    'pw.leak': 'A-t-il déjà fuité ?',
    'pw.leakHelp': 'Des milliards de mots de passe volés sur des sites piratés sont publics. Si le vôtre en fait partie, les attaquants l’essaient en premier, même s’il est complexe.',
    'pw.leakPrivacy': 'Cette vérification a besoin du réseau. Votre mot de passe n’est pas envoyé : seuls les 5 premiers caractères de son empreinte partent vers le service Have I Been Pwned, qui ne peut pas retrouver le mot de passe à partir d’eux.',
    'pw.leakBtn': 'Chercher dans les fuites connues', 'pw.leakBusy': 'Recherche en cours...',
    'pw.leakFound.one': 'Trouvé {n} fois dans des fuites connues. Ne l’utilisez pas, même s’il paraît complexe.',
    'pw.leakFound.other': 'Trouvé {n} fois dans des fuites connues. Ne l’utilisez pas, même s’il paraît complexe.',
    'pw.leakNone': 'Absent des fuites connues. C’est une bonne nouvelle, mais cela ne rend pas solide un mot de passe faible.',
    'pw.leakDetail': 'Envoyé : « {prefix} » (5 caractères sur 40). Reçu : {n} empreintes qui commencent pareil. La comparaison s’est faite dans cette page.',
    'pw.leakError': 'Le service n’a pas pu être joint. Vérifiez votre connexion et réessayez.',
    'pw.how': 'Comment fonctionne cet outil ?',
    'pw.how1': 'Il cherche ce qu’un attaquant essaie en premier : mots de passe courants, prénoms, mots du dictionnaire, dates, motifs de clavier (QWERTY et AZERTY), répétitions, suites et substitutions habituelles.',
    'pw.how2': 'Il trouve ensuite le découpage de votre mot de passe qui demande le moins d’essais, puis convertit ce nombre en temps pour quatre attaques types.',
    'pw.how3': 'La méthode est celle publiée par Daniel Wheeler (zxcvbn, USENIX Security 2016). Le code a été écrit pour ce site : il ajoute le clavier AZERTY et les lettres accentuées.',
    'pw.how4': 'Un résultat est une estimation, pas une garantie. Un mot de passe solide doit aussi être unique : un compte, un mot de passe.',
    'pw.credits': 'Listes de mots : zxcvbn (Dan Wheeler et Dropbox, MIT), Richelieu (Maxime Alay-Eddine et Paul Barbaste, CC BY 4.0), paquet français de zxcvbn-ts (MIT ; OpenSubtitles via OPUS, ODC-BY ; source : Insee). Recherche dans les fuites : Have I Been Pwned.',
    'pw.d.instant': 'instantané', 'pw.d.second.one': '{n} seconde', 'pw.d.second.other': '{n} secondes',
    'pw.d.minute.one': '{n} minute', 'pw.d.minute.other': '{n} minutes', 'pw.d.hour.one': '{n} heure', 'pw.d.hour.other': '{n} heures',
    'pw.d.day.one': '{n} jour', 'pw.d.day.other': '{n} jours', 'pw.d.month.one': '{n} mois', 'pw.d.month.other': '{n} mois',
    'pw.d.year.one': '{n} an', 'pw.d.year.other': '{n} ans', 'pw.d.century.one': '{n} siècle', 'pw.d.century.other': '{n} siècles',
    'pw.d.years': '{n} ans', 'pw.d.myears': '{n} millions d’années', 'pw.d.gyears': 'des milliards d’années',
    'pw.n.plain': '{n} essais', 'pw.n.million': '{n} millions d’essais', 'pw.n.billion': '{n} milliards d’essais', 'pw.n.trillion': '{n} billions d’essais', 'pw.n.digits': 'un nombre d’essais à {n} chiffres'
  }
};

/* ---------- mise en mots des nombres et des durées ---------- */
export function durationText(d) {
  if (d.unit === 'instant') return t('pw.d.instant');
  if (d.unit === 'forever') {
    if (d.value < 1e6) return t('pw.d.years', { n: fmt(Math.round(d.value / 100) * 100) });
    if (d.value < 1e9) return t('pw.d.myears', { n: fmt(Math.round(d.value / 1e6)) });
    return t('pw.d.gyears');
  }
  return tn('pw.d.' + d.unit, d.value);
}
export function bigNumber(n) {
  if (n < 1e6) return t('pw.n.plain', { n: fmt(Math.round(n)) });
  if (n < 1e9) return t('pw.n.million', { n: fmt(Math.round(n / 1e5) / 10) });
  if (n < 1e12) return t('pw.n.billion', { n: fmt(Math.round(n / 1e8) / 10) });
  if (n < 1e15) return t('pw.n.trillion', { n: fmt(Math.round(n / 1e11) / 10) });
  return t('pw.n.digits', { n: Math.floor(Math.log10(n)) + 1 });
}

export async function mount(root) {
  let estimator = createEstimator({ passwords, names });
  let alive = true;
  /* Les grandes listes (750 Ko) sont chargées en arrière-plan : l'outil marche tout de suite, puis s'affine. */
  if (available.bigLists) {
    Promise.all([import('../data/lists-passwords.js'), import('../data/lists-words.js'), import('../data/lists-names.js')])
      .then(([p, w, n]) => {
        if (!alive) return;
        estimator = createEstimator({ passwordsBase: passwords, namesBase: names, ...p, ...w, ...n });
        render();
      })
      .catch(() => { /* hors ligne : on garde les listes de base */ });
  }
  let visible = false, leak = null, leakBusy = false, lastResult = null;

  const input = h('input', {
    class: 'tb-input mono', id: 'pwInput', type: 'password', i18nPh: 'pw.ph',
    ...NO_FILL, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: '512'
  });
  const showBtn = h('button', { class: 'tb-btn ghost small', type: 'button', 'aria-pressed': 'false' });
  const personal = h('input', { class: 'tb-input', id: 'pwPersonal', type: 'text', i18nPh: 'pw.personalPh', autocomplete: 'off', spellcheck: 'false' });
  const results = h('div', { class: 'tb-stack' });
  /* Zone lue par les lecteurs d'écran : une phrase, dite une seconde après la dernière frappe (et non toute la page à chaque touche). */
  const spoken = h('p', { class: 'sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  let speakTimer = 0;
  const speak = text => { clearTimeout(speakTimer); speakTimer = setTimeout(() => { spoken.textContent = text; }, 1000); };
  const leakBox = h('div', { class: 'tb-stack' });

  function paintShow() {
    input.type = visible ? 'text' : 'password';
    clear(showBtn, icon(visible ? 'eyeOff' : 'eye', 16), t(visible ? 'pw.hide' : 'pw.show'));
    showBtn.setAttribute('aria-pressed', String(visible));
  }
  showBtn.addEventListener('click', () => { visible = !visible; paintShow(); render(); input.focus(); });

  function patternLabel(m) {
    if (m.pattern === 'dictionary') {
      const family = dictionaryFamily(m.dictionary);
      let label = family === 'passwords' ? t('pw.pat.passwords', { rank: fmt(m.rank) })
        : family === 'names' ? t('pw.pat.names')
        : family === 'personal' ? t('pw.pat.personal') : t('pw.pat.word');
      if (m.reversed) label += t('pw.pat.reversed');
      if (m.l33t) label += t('pw.pat.l33t');
      if (m.typo) label += t('pw.pat.typo', { word: m.matchedWord });
      return label;
    }
    if (m.pattern === 'spatial') return t('pw.pat.spatial', { kb: t('pw.kb.' + m.graph) });
    return t('pw.pat.' + m.pattern);
  }

  function render() {
    const value = input.value;
    if (!value) {
      lastResult = null;
      clearTimeout(speakTimer); spoken.textContent = '';
      clear(results, h('p', { class: 'tb-note info', i18n: 'pw.empty' }));
      renderLeak();
      return;
    }
    const r = estimator.analyze(value, personal.value.split(/\s+/));
    lastResult = r;
    const level = r.score;
    const chips = r.sequence.map(m => {
      const len = Array.from(m.token).length;
      const cls = m.pattern === 'bruteforce' ? 'ok' : (m.pattern === 'year' || m.pattern === 'date') ? 'warn' : 'bad';
      return h('span', { class: 'tb-chip ' + cls }, h('b', { text: visible ? m.token : '•'.repeat(len) }), h('span', { text: patternLabel(m) }));
    });
    speak(t('pw.level.' + level) + '. ' + (r.guesses < 100 ? t('pw.guesses1') : t('pw.guesses', { n: bigNumber(r.guesses) })));
    const classCount = Object.values(r.classic.classes).filter(Boolean).length;
    const naive = Math.round(r.classic.naiveBits), real = Math.round(r.bits);

    clear(results,
      h('section', { class: 'tb-panel' },
        h('div', { class: 'tb-verdict', 'data-level': level }, h('strong', { text: t('pw.level.' + level) }),
          h('span', { class: 'tb-dim tb-small mono', text: '≈ 2^' + real })),
        h('div', { class: 'tb-meter', 'data-level': level, role: 'img', 'aria-label': t('pw.level.' + level) }, [0, 1, 2, 3, 4].map(() => h('span'))),
        h('p', { class: 'tb-hint', text: r.guesses < 100 ? t('pw.guesses1') : t('pw.guesses', { n: bigNumber(r.guesses) }) }),
        r.truncated ? h('p', { class: 'tb-hint', i18n: 'pw.truncated' }) : null),

      h('section', { class: 'tb-panel' },
        h('h2', { i18n: 'pw.times' }),
        h('div', { class: 'tb-scroll' }, h('table', { class: 'tb-table' },
          h('thead', null, h('tr', null, h('th', { i18n: 'pw.col.case' }), h('th', { i18n: 'pw.col.time' }))),
          h('tbody', null, Object.entries(r.crackTimes).map(([id, d]) => h('tr', null,
            h('td', null, t('pw.sc.' + id), h('span', { class: 'sub', text: t('pw.sc.' + id + '.sub') })),
            h('td', { class: 'num', text: durationText(d) }))))))),

      h('section', { class: 'tb-panel' },
        h('h2', { i18n: 'pw.attacker' }),
        h('p', { class: 'tb-dim tb-small', i18n: 'pw.attackerHelp' }),
        h('div', { class: 'tb-chips', style: null }, chips),
        r.feedback.warnings.map(w => h('p', { class: 'tb-note ' + (level <= 1 ? 'bad' : 'warn'), text: t('pw.w.' + w) }))),

      h('section', { class: 'tb-panel' },
        h('h2', { i18n: 'pw.advice' }),
        r.feedback.suggestions.length
          ? h('ul', { class: 'tb-list' }, r.feedback.suggestions.map(s => h('li', { text: t('pw.s.' + s) })))
          : h('p', { class: 'tb-note ok', i18n: 'pw.noAdvice' }),
        h('p', null, h('a', { class: 'tb-btn ghost small', href: '#generator' }, icon('key', 15), t('pw.genLink')))),

      h('details', { class: 'tb-more' },
        h('summary', { i18n: 'pw.classic' }),
        h('div', null, h('p', {
          text: t(naive - real > 6 ? 'pw.classicText' : 'pw.classicSame', { len: fmt(r.classic.length), classes: classCount, naive: fmt(naive), real: fmt(real) })
        })))
    );
    /* espace entre les blocs du panneau "attaquant" */
    results.querySelectorAll('.tb-panel').forEach(p => p.classList.add('tb-stack'));
    renderLeak();
  }

  function renderLeak() {
    const value = input.value;
    const btn = h('button', { class: 'tb-btn', type: 'button', disabled: !value || leakBusy },
      icon('search', 16), t(leakBusy ? 'pw.leakBusy' : 'pw.leakBtn'));
    btn.addEventListener('click', checkLeak);
    let outcome = null;
    if (leak && leak.value === value) {
      if (leak.error) outcome = h('p', { class: 'tb-note warn', role: 'alert', text: t('pw.leakError') });
      else {
        outcome = [
          leak.count > 0
            ? h('p', { class: 'tb-note bad', role: 'alert', text: tn('pw.leakFound', leak.count) })
            : h('p', { class: 'tb-note ok', role: 'status', text: t('pw.leakNone') }),
          h('p', { class: 'tb-hint', text: t('pw.leakDetail', { prefix: leak.prefix, n: fmt(leak.candidates) }) })
        ];
      }
    }
    clear(leakBox,
      h('p', { class: 'tb-dim', i18n: 'pw.leakHelp' }),
      h('p', { class: 'tb-note info', i18n: 'pw.leakPrivacy' }),
      h('div', null, btn),
      outcome);
  }

  async function checkLeak() {
    const value = input.value;
    if (!value || leakBusy) return;
    leakBusy = true; renderLeak();
    try {
      const r = await pwnedCount(value);
      leak = { value, ...r };
    } catch (e) {
      leak = { value, error: true };
    }
    leakBusy = false;
    renderLeak();
  }

  const onInput = debounce(render, 90);
  input.addEventListener('input', () => { leak = null; onInput(); });
  personal.addEventListener('input', onInput);

  root.append(
    h('section', { class: 'tb-panel tb-stack' },
      h('div', null,
        h('label', { class: 'tb-label', for: 'pwInput', i18n: 'pw.label' }),
        h('div', { class: 'tb-inputwrap' }, input, h('div', { class: 'tb-inside' }, showBtn)),
        h('p', { class: 'tb-hint', i18n: 'pw.local' })),
      h('details', { class: 'tb-more' },
        h('summary', { i18n: 'pw.personal' }),
        h('div', null,
          h('label', { for: 'pwPersonal', i18n: 'pw.personalHelp' }),
          personal))),
    results, spoken,
    h('section', { class: 'tb-panel' }, h('h2', { i18n: 'pw.leak' }), leakBox),
    h('details', { class: 'tb-more' },
      h('summary', { i18n: 'pw.how' }),
      h('div', null, h('ul', null, ['pw.how1', 'pw.how2', 'pw.how3', 'pw.how4', 'pw.how5', 'pw.credits'].map(k => h('li', { i18n: k })))))
  );
  paintShow();
  render();

  return {
    refresh() { paintShow(); render(); },
    destroy() { alive = false; clearTimeout(speakTimer); input.value = ''; personal.value = ''; leak = null; lastResult = null; }
  };
}
