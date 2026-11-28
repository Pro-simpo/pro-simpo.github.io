/* Outil : « Lire une trame Modbus » : décodage d'une trame capturée (TCP, RTU, ASCII), champ par champ et en clair.
   Aucune communication avec un équipement : on lit des octets collés. */
import { parseHex, decodeFrame, splitFrames, EXAMPLES, FUNCTIONS } from '../lib/modbus.js';
import { t, fmt } from '../lib/i18n.js';
import { h, icon, clear, copyText } from '../lib/dom.js';

export const strings = {
  en: {
    'mb.why': 'A Modbus frame is a handful of bytes with no label. Paste the ones you captured (Wireshark, a PLC log, a serial analyser): this tool names each field and says what the master asked or what the slave answered. Nothing is sent to any device.',
    'mb.label': 'Frame bytes, in hexadecimal', 'mb.ph': 'Example: 00 01 00 00 00 06 01 03 00 00 00 0A', 'mb.mode': 'Frame type', 'mb.mode.auto': 'Detect automatically', 'mb.mode.tcp': 'Modbus TCP (MBAP header)', 'mb.mode.rtu': 'Modbus RTU (address + CRC)', 'mb.mode.ascii': 'Modbus ASCII (":" … LRC)',
    'mb.decode': 'Decode', 'mb.clear': 'Clear', 'mb.examples': 'Examples', 'mb.copy': 'Copy the report',
    'mb.e.tcpReadReq': 'TCP: read 10 registers', 'mb.e.tcpReadResp': 'TCP: answer with 10 registers', 'mb.e.tcpException': 'TCP: exception (illegal address)', 'mb.e.rtuOk': 'RTU with a correct CRC', 'mb.e.rtuBadCrc': 'RTU with a wrong CRC', 'mb.e.rtuWriteMany': 'RTU: write 2 registers', 'mb.e.ascii': 'ASCII with LRC',
    'mb.err.empty': 'Paste the bytes of a frame first.', 'mb.err.notHex': 'Only hexadecimal digits are expected (0 to 9, A to F), with or without spaces.', 'mb.err.oddLength': 'The number of hexadecimal digits is odd: one digit is missing or extra.', 'mb.err.tooShort': 'The frame is too short to be a Modbus frame.',
    'mb.detected': 'Detected: {mode}', 'mb.modeName.tcp': 'Modbus TCP', 'mb.modeName.rtu': 'Modbus RTU', 'mb.modeName.ascii': 'Modbus ASCII',
    'mb.dir.request': 'Request (master to slave)', 'mb.dir.response': 'Response (slave to master)', 'mb.dir.echo': 'Request or response (both are identical for this function)', 'mb.dir.unknown': 'Direction not deducible',
    'mb.check.crcOk': 'CRC correct ({v})', 'mb.check.crcBad': 'CRC wrong: found {v}, expected {e}. The frame is corrupted, truncated or not RTU.', 'mb.check.lrcOk': 'LRC correct ({v})', 'mb.check.lrcBad': 'LRC wrong: found {v}, expected {e}.',
    'mb.plain': 'In plain words', 'mb.fields': 'Field by field', 'mb.col.offset': 'Byte', 'mb.col.field': 'Field', 'mb.col.bytes': 'Bytes', 'mb.col.value': 'Value', 'mb.col.meaning': 'Meaning',
    'mb.registers': 'Registers', 'mb.col.addr': 'Address (base 0)', 'mb.col.addr1': 'Modbus address', 'mb.col.dec': 'Decimal', 'mb.col.signed': 'Signed', 'mb.col.hex': 'Hex', 'mb.col.bin': 'Binary',
    'mb.pairs': 'Pairs of registers read as 32 bits', 'mb.pairsHelp': 'Many devices store a 32-bit number in two registers. Depending on the maker, the high word comes first (normal) or second (swapped). Compare with the value shown on the device.',
    'mb.col.pair': 'Registers', 'mb.col.u32': 'Unsigned 32', 'mb.col.i32': 'Signed 32', 'mb.col.f32': 'Float', 'mb.col.order.be': 'High word first', 'mb.col.order.bs': 'Bytes swapped in each word', 'mb.col.order.le': 'Everything reversed',
    'mb.quads': 'Groups of four registers read as 64 bits', 'mb.col.u64': 'unsigned', 'mb.col.i64': 'signed', 'mb.col.f64': 'decimal',
    'mb.frames': '{n} frames found. Choose the one to read:', 'mb.frame': 'Frame {n}',
    'mb.coilsNote': 'A response gives whole bytes: if fewer than {n} were asked for, the last ones shown are filling and mean nothing.', 'mb.col.order.sw': 'Low word first',
    'mb.coils': 'Coils and inputs', 'mb.on': 'ON', 'mb.off': 'OFF',
    'mb.addressing': 'Addressing: the protocol counts from 0; documentation and PLC software often count from 1 with a prefix (coils 1…, discrete inputs 10001…, input registers 30001…, holding registers 40001…). Both are shown.',
    'mb.warnings': 'Points of attention', 'mb.w.truncated': 'The frame stops before the end of the announced data.', 'mb.w.extraBytes': 'There are more bytes than the function expects.', 'mb.w.lengthMismatch': 'The byte count does not match the announced quantity.', 'mb.w.badQuantity': 'The quantity is outside what the protocol allows.', 'mb.w.badCoilValue': 'A coil value must be FF00 (on) or 0000 (off).', 'mb.w.badProtocol': 'The protocol identifier is not 0: this is not standard Modbus TCP.', 'mb.w.mbapLength': 'The MBAP length field does not match the real length of the frame.', 'mb.w.checkFailed': 'The checksum is wrong: do not trust the content.',
    'mb.f.transactionId': 'Transaction identifier', 'mb.f.protocolId': 'Protocol identifier', 'mb.f.length': 'Length', 'mb.f.unitId': 'Unit identifier', 'mb.f.slave': 'Slave address', 'mb.f.function': 'Function code', 'mb.f.exceptionCode': 'Exception code', 'mb.f.address': 'Start address', 'mb.f.quantity': 'Quantity', 'mb.f.byteCount': 'Byte count', 'mb.f.registers': 'Register values', 'mb.f.bits': 'Bit values', 'mb.f.value': 'Value', 'mb.f.subFunction': 'Sub-function', 'mb.f.data': 'Data', 'mb.f.readAddress': 'Read address', 'mb.f.readQuantity': 'Read quantity', 'mb.f.writeAddress': 'Write address', 'mb.f.writeQuantity': 'Write quantity', 'mb.f.crc': 'CRC-16', 'mb.f.lrc': 'LRC',
    'mb.fn.readCoils': '01 Read coils', 'mb.fn.readDiscrete': '02 Read discrete inputs', 'mb.fn.readHolding': '03 Read holding registers', 'mb.fn.readInput': '04 Read input registers', 'mb.fn.writeCoil': '05 Write single coil', 'mb.fn.writeRegister': '06 Write single register', 'mb.fn.diagnostics': '08 Diagnostics', 'mb.fn.writeCoils': '15 Write multiple coils', 'mb.fn.writeRegisters': '16 Write multiple registers', 'mb.fn.readWriteRegisters': '23 Read and write registers', 'mb.fn.reportServerId': '17 Report server ID', 'mb.fn.maskWrite': '22 Mask write register', 'mb.fn.encapsulated': '43 Encapsulated interface (device identification)',
    'mb.f.serverId': 'Identifier', 'mb.f.andMask': 'AND mask', 'mb.f.orMask': 'OR mask', 'mb.f.meiType': 'Interface type (MEI)', 'mb.f.readCode': 'Reading level', 'mb.f.objectId': 'First object asked', 'mb.f.conformity': 'Conformity level',
    'mb.f.moreFollows': 'More to follow', 'mb.f.nextObject': 'Next object', 'mb.f.objectCount': 'Number of objects', 'mb.f.object': 'Object',
    'mb.m.serverId': 'Identifier chosen by the maker; read as text: "{text}".', 'mb.m.andMask': 'Bits at 1 keep their current value: 0x{hex} ({bin}).', 'mb.m.orMask': 'Where the AND mask is 0, the bit takes this value: 0x{hex} ({bin}).',
    'mb.m.meiDeviceId': '0E: read device identification.', 'mb.m.meiCanopen': '0D: CANopen general reference, not decoded here.', 'mb.m.meiOther': 'Type not described by this tool.',
    'mb.m.devIdCode.basic': '01: basic identification (maker, product code, version).', 'mb.m.devIdCode.regular': '02: regular identification (adds site, product name, model, application).', 'mb.m.devIdCode.extended': '03: extended identification (maker-specific objects).', 'mb.m.devIdCode.specific': '04: one specific object.', 'mb.m.devIdCode.other': 'Unknown reading level.',
    'mb.m.conformity': 'What the device supports: 0x{hex}.', 'mb.m.moreYes': 'FF: the list continues, another request is needed.', 'mb.m.moreNo': '00: the list is complete.', 'mb.m.nextObject': 'Object to ask for next: 0x{id}.', 'mb.m.objectCount': '{n} objects in this response.',
    'mb.m.obj.vendorName': 'Maker (object 00): {text}', 'mb.m.obj.productCode': 'Product code (object 01): {text}', 'mb.m.obj.revision': 'Version (object 02): {text}', 'mb.m.obj.vendorUrl': 'Maker\'s site (object 03): {text}',
    'mb.m.obj.productName': 'Product name (object 04): {text}', 'mb.m.obj.modelName': 'Model (object 05): {text}', 'mb.m.obj.appName': 'Application name (object 06): {text}', 'mb.m.obj.other': 'Object {id}: {text}',
    'mb.ex.serverIdReq': 'The master asks slave {unit} for its identifier.', 'mb.ex.serverIdResp': 'Slave {unit} gives its identifier: "{text}".',
    'mb.ex.maskWrite': 'Changes only some bits of register {addr1} (address {addr}) of slave {unit}: AND mask 0x{and}, OR mask 0x{or}.',
    'mb.ex.devIdReq': 'The master asks slave {unit} who it is (maker, product, version).', 'mb.ex.devIdResp': 'Slave {unit} identifies itself with {n} objects: {text}.',
    'mb.identity': 'Device identity', 'mb.identityHelp': 'Maker, model and version are exactly what an attacker looks for first: they tell which known flaws apply. On an industrial network, this request should not be answered to just anyone.',
    'mb.capture': 'Complete packet recognised (Ethernet, IP, TCP), from {src} to {dst}: the first {n} bytes were skipped to reach Modbus.',
    'mb.err.noPayload': 'This is a complete network packet (Ethernet, IP, TCP) without any Modbus data: an acknowledgement or the opening of the connection.',
    'mb.e.tcpDeviceId': 'TCP: device identification', 'mb.e.capture': 'Full packet from Wireshark',
    'mb.exc.illegalFunction': '01 Illegal function: the device does not support it.', 'mb.exc.illegalAddress': '02 Illegal data address: the requested address does not exist on the device.', 'mb.exc.illegalValue': '03 Illegal data value: a quantity or a value is out of range.', 'mb.exc.deviceFailure': '04 Device failure: an unrecoverable error occurred.', 'mb.exc.acknowledge': '05 Acknowledge: the request takes time, ask again later.', 'mb.exc.busy': '06 Device busy.', 'mb.exc.memoryParity': '08 Memory parity error.', 'mb.exc.gatewayPath': '0A Gateway path unavailable.', 'mb.exc.gatewayTarget': '0B Gateway target failed to respond.', 'mb.exc.unknown': 'Unknown exception code.',
    'mb.diag.echo': 'Return query data (echo)', 'mb.diag.restart': 'Restart communications', 'mb.diag.register': 'Return diagnostic register', 'mb.diag.listenOnly': 'Force listen only mode', 'mb.diag.clearCounters': 'Clear counters', 'mb.diag.busMessages': 'Bus message count', 'mb.diag.busErrors': 'Bus communication error count', 'mb.diag.exceptionErrors': 'Bus exception error count', 'mb.diag.slaveMessages': 'Slave message count', 'mb.diag.noResponse': 'Slave no response count',
    'mb.m.transactionId': 'Number chosen by the master to match the answer with the request.', 'mb.m.protocolModbus': '0 = Modbus.', 'mb.m.protocolOther': 'Not 0: not standard Modbus.', 'mb.m.mbapLength': '{n} bytes follow (unit identifier + PDU).', 'mb.m.unitId': 'Device {n} behind the gateway (255 or 0 when there is none).', 'mb.m.slaveAddress': 'Slave number {n}.', 'mb.m.broadcast': '0 = broadcast to all slaves (no answer expected).',
    'mb.m.exceptionOf': 'Exception response to function {name}.', 'mb.m.unknownFunction': 'Function not described by this tool (user-defined or rare).', 'mb.m.rawData': 'Raw data, not interpreted.', 'mb.m.startAddress': 'Protocol address {addr} (Modbus address {addr1}).', 'mb.m.quantity': '{n} item(s).', 'mb.m.byteCount': '{n} data byte(s).', 'mb.m.coilOn': 'FF00 = switch the coil ON.', 'mb.m.coilOff': '0000 = switch the coil OFF.', 'mb.m.coilInvalid': 'Invalid value for a coil.', 'mb.m.registerValue': '{dec} (0x{hex}).', 'mb.m.registers': '{n} 16-bit register(s), detailed below.', 'mb.m.bits': '{n} bit(s), detailed below.', 'mb.m.unknownSub': 'Sub-function not described.', 'mb.m.diagData': 'Data 0x{hex}.', 'mb.m.readAddress': 'Read from protocol address {addr} (Modbus {addr1}).', 'mb.m.writeAddress': 'Write from protocol address {addr} (Modbus {addr1}).', 'mb.m.crcOk': 'Checksum correct.', 'mb.m.crcBad': 'Checksum wrong, expected {expected}.', 'mb.m.lrcOk': 'Checksum correct.', 'mb.m.lrcBad': 'Checksum wrong, expected {expected}.',
    'mb.kind.coil': 'coils', 'mb.kind.discrete': 'discrete inputs', 'mb.kind.holding': 'holding registers', 'mb.kind.input': 'input registers',
    'mb.ex.readReq': 'The master asks slave {unit} for {n} {kind} starting at Modbus address {addr1} ({addr} in base zero).', 'mb.ex.readResp': 'Slave {unit} answers with {n} {kind}.', 'mb.ex.writeCoil': 'The master sets the coil at Modbus address {addr1} ({addr} in base zero) of slave {unit} to {state}; the slave echoes the same frame if it succeeds.', 'mb.ex.writeRegister': 'The master writes {value} into holding register {addr1} ({addr} in base zero) of slave {unit}; the slave echoes the same frame if it succeeds.', 'mb.ex.writeManyReq': 'The master writes {n} {kind} starting at Modbus address {addr1} ({addr} in base zero) on slave {unit}.', 'mb.ex.writeManyResp': 'Slave {unit} confirms the write of {n} {kind} starting at Modbus address {addr1}.', 'mb.ex.readWriteReq': 'The master writes {n} registers and reads others in the same request to slave {unit}.', 'mb.ex.readWriteResp': 'Slave {unit} answers the read part with {n} registers.', 'mb.ex.diagnostics': 'Diagnostic exchange with slave {unit} (serial line test or counters).', 'mb.ex.exception': 'Slave {unit} refuses the request (function {f}): {reason}.', 'mb.ex.unknown': 'Slave {unit}, function {f}: not described by this tool.', 'mb.ex.unclear': 'Function {f} towards slave {unit}, but the length does not match a known request or response.', 'mb.ex.error': 'The frame cannot be decoded.',
    'mb.sec': 'Security of PLCs and Modbus', 'mb.sec1': 'Modbus has no authentication and no encryption: any device that can reach the network can read and write registers. Keep the industrial network separate from the office network, with a firewall that only lets the needed stations and functions through.', 'mb.sec2': 'Log and watch write functions (05, 06, 15, 16, 23) on the supervision side: an unexpected write is the first sign of trouble.', 'mb.sec3': 'Prefer Modbus/TCP Security (TLS) or a VPN when a link crosses a shared network, keep PLC firmware up to date, and change default passwords of gateways and HMIs.',
    'mb.how': 'How it works', 'mb.how1': 'Modbus TCP: a 7-byte MBAP header (transaction, protocol, length, unit) then the PDU (function code and data). Modbus RTU: slave address, PDU, then a CRC-16 with the low byte first. Modbus ASCII: the same bytes written in hexadecimal between ":" and CR LF, with an LRC.', 'mb.how2': 'Request and response share the function code; the tool tells them apart by the length and the byte count. Functions 05 and 06 answer with an exact copy of the request.', 'mb.how3': 'Everything runs in your browser. The bytes you paste are not sent anywhere.'
  },
  fr: {
    'mb.why': 'Une trame Modbus, c’est une poignée d’octets sans étiquette. Collez ceux que vous avez capturés (Wireshark, journal d’automate, analyseur série) : l’outil nomme chaque champ et dit ce que le maître a demandé ou ce que l’esclave a répondu. Rien n’est envoyé à aucun équipement.',
    'mb.label': 'Octets de la trame, en hexadécimal', 'mb.ph': 'Exemple : 00 01 00 00 00 06 01 03 00 00 00 0A', 'mb.mode': 'Type de trame', 'mb.mode.auto': 'Détecter automatiquement', 'mb.mode.tcp': 'Modbus TCP (en-tête MBAP)', 'mb.mode.rtu': 'Modbus RTU (adresse + CRC)', 'mb.mode.ascii': 'Modbus ASCII (« : » … LRC)',
    'mb.decode': 'Décoder', 'mb.clear': 'Effacer', 'mb.examples': 'Exemples', 'mb.copy': 'Copier le compte rendu',
    'mb.e.tcpReadReq': 'TCP : lecture de 10 registres', 'mb.e.tcpReadResp': 'TCP : réponse avec 10 registres', 'mb.e.tcpException': 'TCP : exception (adresse illégale)', 'mb.e.rtuOk': 'RTU avec CRC correct', 'mb.e.rtuBadCrc': 'RTU avec CRC faux', 'mb.e.rtuWriteMany': 'RTU : écriture de 2 registres', 'mb.e.ascii': 'ASCII avec LRC',
    'mb.err.empty': 'Collez d’abord les octets d’une trame.', 'mb.err.notHex': 'Seuls des chiffres hexadécimaux sont attendus (0 à 9, A à F), avec ou sans espaces.', 'mb.err.oddLength': 'Le nombre de chiffres hexadécimaux est impair : il manque un chiffre ou il y en a un de trop.', 'mb.err.tooShort': 'La trame est trop courte pour être une trame Modbus.',
    'mb.detected': 'Détecté : {mode}', 'mb.modeName.tcp': 'Modbus TCP', 'mb.modeName.rtu': 'Modbus RTU', 'mb.modeName.ascii': 'Modbus ASCII',
    'mb.dir.request': 'Requête (du maître vers l’esclave)', 'mb.dir.response': 'Réponse (de l’esclave vers le maître)', 'mb.dir.echo': 'Requête ou réponse (identiques pour cette fonction)', 'mb.dir.unknown': 'Sens non déductible',
    'mb.check.crcOk': 'CRC correct ({v})', 'mb.check.crcBad': 'CRC faux : trouvé {v}, attendu {e}. La trame est abîmée, tronquée, ou ce n’est pas du RTU.', 'mb.check.lrcOk': 'LRC correct ({v})', 'mb.check.lrcBad': 'LRC faux : trouvé {v}, attendu {e}.',
    'mb.plain': 'En clair', 'mb.fields': 'Champ par champ', 'mb.col.offset': 'Octet', 'mb.col.field': 'Champ', 'mb.col.bytes': 'Octets', 'mb.col.value': 'Valeur', 'mb.col.meaning': 'Signification',
    'mb.registers': 'Registres', 'mb.col.addr': 'Adresse (base 0)', 'mb.col.addr1': 'Adresse Modbus', 'mb.col.dec': 'Décimal', 'mb.col.signed': 'Signé', 'mb.col.hex': 'Hexa', 'mb.col.bin': 'Binaire',
    'mb.pairs': 'Paires de registres lues en 32 bits', 'mb.pairsHelp': 'Beaucoup d’équipements rangent un nombre de 32 bits dans deux registres. Selon le fabricant, le mot de poids fort vient en premier (normal) ou en second (inversé). Comparez avec la valeur affichée sur l’équipement.',
    'mb.col.pair': 'Registres', 'mb.col.u32': 'Entier 32 non signé', 'mb.col.i32': 'Entier 32 signé', 'mb.col.f32': 'Flottant', 'mb.col.order.be': 'Poids fort d’abord', 'mb.col.order.bs': 'Octets inversés dans chaque mot', 'mb.col.order.le': 'Tout inversé',
    'mb.quads': 'Groupes de quatre registres lus en 64 bits', 'mb.col.u64': 'non signé', 'mb.col.i64': 'signé', 'mb.col.f64': 'décimal',
    'mb.frames': '{n} trames trouvées. Choisissez celle à lire :', 'mb.frame': 'Trame {n}',
    'mb.coilsNote': 'Une réponse donne des octets entiers : si moins de {n} étaient demandées, les dernières affichées sont du remplissage et ne veulent rien dire.', 'mb.col.order.sw': 'Poids faible d’abord',
    'mb.coils': 'Bobines et entrées', 'mb.on': 'ON', 'mb.off': 'OFF',
    'mb.addressing': 'Adressage : le protocole compte à partir de 0 ; les documentations et les logiciels d’automate comptent souvent à partir de 1 avec un préfixe (bobines 1…, entrées 10001…, registres d’entrée 30001…, registres de maintien 40001…). Les deux sont affichés.',
    'mb.warnings': 'Points d’attention', 'mb.w.truncated': 'La trame s’arrête avant la fin des données annoncées.', 'mb.w.extraBytes': 'Il y a plus d’octets que la fonction n’en attend.', 'mb.w.lengthMismatch': 'Le nombre d’octets ne correspond pas à la quantité annoncée.', 'mb.w.badQuantity': 'La quantité sort de ce que le protocole autorise.', 'mb.w.badCoilValue': 'La valeur d’une bobine doit être FF00 (marche) ou 0000 (arrêt).', 'mb.w.badProtocol': 'L’identifiant de protocole n’est pas 0 : ce n’est pas du Modbus TCP standard.', 'mb.w.mbapLength': 'Le champ longueur de l’en-tête MBAP ne correspond pas à la longueur réelle de la trame.', 'mb.w.checkFailed': 'La somme de contrôle est fausse : ne vous fiez pas au contenu.',
    'mb.f.transactionId': 'Identifiant de transaction', 'mb.f.protocolId': 'Identifiant de protocole', 'mb.f.length': 'Longueur', 'mb.f.unitId': 'Identifiant d’unité', 'mb.f.slave': 'Adresse de l’esclave', 'mb.f.function': 'Code fonction', 'mb.f.exceptionCode': 'Code d’exception', 'mb.f.address': 'Adresse de départ', 'mb.f.quantity': 'Quantité', 'mb.f.byteCount': 'Nombre d’octets', 'mb.f.registers': 'Valeurs des registres', 'mb.f.bits': 'Valeurs des bits', 'mb.f.value': 'Valeur', 'mb.f.subFunction': 'Sous-fonction', 'mb.f.data': 'Données', 'mb.f.readAddress': 'Adresse de lecture', 'mb.f.readQuantity': 'Quantité à lire', 'mb.f.writeAddress': 'Adresse d’écriture', 'mb.f.writeQuantity': 'Quantité à écrire', 'mb.f.crc': 'CRC-16', 'mb.f.lrc': 'LRC',
    'mb.fn.readCoils': '01 Lecture de bobines', 'mb.fn.readDiscrete': '02 Lecture d’entrées discrètes', 'mb.fn.readHolding': '03 Lecture de registres de maintien', 'mb.fn.readInput': '04 Lecture de registres d’entrée', 'mb.fn.writeCoil': '05 Écriture d’une bobine', 'mb.fn.writeRegister': '06 Écriture d’un registre', 'mb.fn.diagnostics': '08 Diagnostic', 'mb.fn.writeCoils': '15 Écriture de plusieurs bobines', 'mb.fn.writeRegisters': '16 Écriture de plusieurs registres', 'mb.fn.readWriteRegisters': '23 Lecture et écriture de registres', 'mb.fn.reportServerId': '17 Identifiant de l’esclave', 'mb.fn.maskWrite': '22 Écriture masquée d’un registre', 'mb.fn.encapsulated': '43 Interface encapsulée (identification de l’appareil)',
    'mb.f.serverId': 'Identifiant', 'mb.f.andMask': 'Masque ET', 'mb.f.orMask': 'Masque OU', 'mb.f.meiType': 'Type d’interface (MEI)', 'mb.f.readCode': 'Niveau de lecture', 'mb.f.objectId': 'Premier objet demandé', 'mb.f.conformity': 'Niveau de conformité',
    'mb.f.moreFollows': 'Suite à venir', 'mb.f.nextObject': 'Objet suivant', 'mb.f.objectCount': 'Nombre d’objets', 'mb.f.object': 'Objet',
    'mb.m.serverId': 'Identifiant choisi par le fabricant ; lu comme du texte : « {text} ».', 'mb.m.andMask': 'Les bits à 1 gardent leur valeur actuelle : 0x{hex} ({bin}).', 'mb.m.orMask': 'Là où le masque ET vaut 0, le bit prend cette valeur : 0x{hex} ({bin}).',
    'mb.m.meiDeviceId': '0E : lecture de l’identification de l’appareil.', 'mb.m.meiCanopen': '0D : référence générale CANopen, non décodée ici.', 'mb.m.meiOther': 'Type non décrit par cet outil.',
    'mb.m.devIdCode.basic': '01 : identification de base (fabricant, code produit, version).', 'mb.m.devIdCode.regular': '02 : identification courante (ajoute site, nom du produit, modèle, application).', 'mb.m.devIdCode.extended': '03 : identification étendue (objets propres au fabricant).', 'mb.m.devIdCode.specific': '04 : un objet précis.', 'mb.m.devIdCode.other': 'Niveau de lecture inconnu.',
    'mb.m.conformity': 'Ce que l’appareil sait fournir : 0x{hex}.', 'mb.m.moreYes': 'FF : la liste continue, il faut une autre requête.', 'mb.m.moreNo': '00 : la liste est complète.', 'mb.m.nextObject': 'Objet à demander ensuite : 0x{id}.', 'mb.m.objectCount': '{n} objets dans cette réponse.',
    'mb.m.obj.vendorName': 'Fabricant (objet 00) : {text}', 'mb.m.obj.productCode': 'Code produit (objet 01) : {text}', 'mb.m.obj.revision': 'Version (objet 02) : {text}', 'mb.m.obj.vendorUrl': 'Site du fabricant (objet 03) : {text}',
    'mb.m.obj.productName': 'Nom du produit (objet 04) : {text}', 'mb.m.obj.modelName': 'Modèle (objet 05) : {text}', 'mb.m.obj.appName': 'Nom de l’application (objet 06) : {text}', 'mb.m.obj.other': 'Objet {id} : {text}',
    'mb.ex.serverIdReq': 'Le maître demande son identifiant à l’esclave {unit}.', 'mb.ex.serverIdResp': 'L’esclave {unit} donne son identifiant : « {text} ».',
    'mb.ex.maskWrite': 'Modifie seulement certains bits du registre {addr1} (adresse {addr}) de l’esclave {unit} : masque ET 0x{and}, masque OU 0x{or}.',
    'mb.ex.devIdReq': 'Le maître demande à l’esclave {unit} qui il est (fabricant, produit, version).', 'mb.ex.devIdResp': 'L’esclave {unit} se présente avec {n} objets : {text}.',
    'mb.identity': 'Identité de l’appareil', 'mb.identityHelp': 'Fabricant, modèle et version sont exactement ce qu’un attaquant cherche en premier : ils disent quelles failles connues s’appliquent. Sur un réseau industriel, cette requête ne devrait pas recevoir de réponse de n’importe qui.',
    'mb.capture': 'Paquet complet reconnu (Ethernet, IP, TCP), de {src} vers {dst} : les {n} premiers octets ont été sautés pour arriver à Modbus.',
    'mb.err.noPayload': 'C’est un paquet réseau complet (Ethernet, IP, TCP) sans aucune donnée Modbus : un accusé de réception ou l’ouverture de la connexion.',
    'mb.e.tcpDeviceId': 'TCP : identification de l’appareil', 'mb.e.capture': 'Paquet complet de Wireshark',
    'mb.exc.illegalFunction': '01 Fonction illégale : l’équipement ne la prend pas en charge.', 'mb.exc.illegalAddress': '02 Adresse illégale : l’adresse demandée n’existe pas sur l’équipement.', 'mb.exc.illegalValue': '03 Valeur illégale : une quantité ou une valeur sort de la plage permise.', 'mb.exc.deviceFailure': '04 Défaillance de l’équipement : erreur irrécupérable.', 'mb.exc.acknowledge': '05 Acquittement : la demande prend du temps, redemander plus tard.', 'mb.exc.busy': '06 Équipement occupé.', 'mb.exc.memoryParity': '08 Erreur de parité mémoire.', 'mb.exc.gatewayPath': '0A Chemin de passerelle indisponible.', 'mb.exc.gatewayTarget': '0B La cible derrière la passerelle ne répond pas.', 'mb.exc.unknown': 'Code d’exception inconnu.',
    'mb.diag.echo': 'Renvoi des données reçues (écho)', 'mb.diag.restart': 'Redémarrage de la communication', 'mb.diag.register': 'Lecture du registre de diagnostic', 'mb.diag.listenOnly': 'Passage en mode écoute seule', 'mb.diag.clearCounters': 'Remise à zéro des compteurs', 'mb.diag.busMessages': 'Compteur de messages sur le bus', 'mb.diag.busErrors': 'Compteur d’erreurs de communication', 'mb.diag.exceptionErrors': 'Compteur d’exceptions', 'mb.diag.slaveMessages': 'Compteur de messages de l’esclave', 'mb.diag.noResponse': 'Compteur de non-réponses',
    'mb.m.transactionId': 'Numéro choisi par le maître pour relier la réponse à la requête.', 'mb.m.protocolModbus': '0 = Modbus.', 'mb.m.protocolOther': 'Différent de 0 : pas du Modbus standard.', 'mb.m.mbapLength': '{n} octets suivent (identifiant d’unité + PDU).', 'mb.m.unitId': 'Équipement {n} derrière la passerelle (255 ou 0 s’il n’y en a pas).', 'mb.m.slaveAddress': 'Esclave numéro {n}.', 'mb.m.broadcast': '0 = diffusion à tous les esclaves (aucune réponse attendue).',
    'mb.m.exceptionOf': 'Réponse d’exception à la fonction {name}.', 'mb.m.unknownFunction': 'Fonction non décrite par cet outil (spécifique au fabricant ou rare).', 'mb.m.rawData': 'Données brutes, non interprétées.', 'mb.m.startAddress': 'Adresse protocole {addr} (adresse Modbus {addr1}).', 'mb.m.quantity': '{n} élément(s).', 'mb.m.byteCount': '{n} octet(s) de données.', 'mb.m.coilOn': 'FF00 = mettre la bobine à ON.', 'mb.m.coilOff': '0000 = mettre la bobine à OFF.', 'mb.m.coilInvalid': 'Valeur invalide pour une bobine.', 'mb.m.registerValue': '{dec} (0x{hex}).', 'mb.m.registers': '{n} registre(s) de 16 bits, détaillés plus bas.', 'mb.m.bits': '{n} bit(s), détaillés plus bas.', 'mb.m.unknownSub': 'Sous-fonction non décrite.', 'mb.m.diagData': 'Données 0x{hex}.', 'mb.m.readAddress': 'Lecture à partir de l’adresse protocole {addr} (Modbus {addr1}).', 'mb.m.writeAddress': 'Écriture à partir de l’adresse protocole {addr} (Modbus {addr1}).', 'mb.m.crcOk': 'Somme de contrôle correcte.', 'mb.m.crcBad': 'Somme de contrôle fausse, attendu {expected}.', 'mb.m.lrcOk': 'Somme de contrôle correcte.', 'mb.m.lrcBad': 'Somme de contrôle fausse, attendu {expected}.',
    'mb.kind.coil': 'bobines', 'mb.kind.discrete': 'entrées discrètes', 'mb.kind.holding': 'registres de maintien', 'mb.kind.input': 'registres d’entrée',
    'mb.ex.readReq': 'Le maître demande à l’esclave {unit} les {n} {kind} à partir de l’adresse Modbus {addr1} ({addr} en base zéro).', 'mb.ex.readResp': 'L’esclave {unit} répond avec {n} {kind}.', 'mb.ex.writeCoil': 'Le maître met la bobine d’adresse Modbus {addr1} ({addr} en base zéro) de l’esclave {unit} à {state} ; l’esclave renvoie la même trame s’il a réussi.', 'mb.ex.writeRegister': 'Le maître écrit {value} dans le registre de maintien {addr1} ({addr} en base zéro) de l’esclave {unit} ; l’esclave renvoie la même trame s’il a réussi.', 'mb.ex.writeManyReq': 'Le maître écrit {n} {kind} à partir de l’adresse Modbus {addr1} ({addr} en base zéro) sur l’esclave {unit}.', 'mb.ex.writeManyResp': 'L’esclave {unit} confirme l’écriture de {n} {kind} à partir de l’adresse Modbus {addr1}.', 'mb.ex.readWriteReq': 'Le maître écrit {n} registres et en lit d’autres dans la même requête à l’esclave {unit}.', 'mb.ex.readWriteResp': 'L’esclave {unit} répond à la partie lecture avec {n} registres.', 'mb.ex.diagnostics': 'Échange de diagnostic avec l’esclave {unit} (test de la liaison série ou compteurs).', 'mb.ex.exception': 'L’esclave {unit} refuse la demande (fonction {f}) : {reason}.', 'mb.ex.unknown': 'Esclave {unit}, fonction {f} : non décrite par cet outil.', 'mb.ex.unclear': 'Fonction {f} vers l’esclave {unit}, mais la longueur ne correspond ni à une requête ni à une réponse connues.', 'mb.ex.error': 'La trame ne peut pas être décodée.',
    'mb.sec': 'Sécurité des automates et de Modbus', 'mb.sec1': 'Modbus n’a ni authentification ni chiffrement : tout appareil qui atteint le réseau peut lire et écrire les registres. Séparez le réseau industriel du réseau bureautique, avec un pare-feu qui ne laisse passer que les postes et les fonctions nécessaires.', 'mb.sec2': 'Journalisez et surveillez les fonctions d’écriture (05, 06, 15, 16, 23) côté supervision : une écriture inattendue est le premier signe d’un problème.', 'mb.sec3': 'Préférez Modbus/TCP Security (TLS) ou un VPN quand une liaison traverse un réseau partagé, tenez à jour le logiciel des automates, et changez les mots de passe par défaut des passerelles et des IHM.',
    'mb.how': 'Comment ça marche', 'mb.how1': 'Modbus TCP : un en-tête MBAP de 7 octets (transaction, protocole, longueur, unité) puis la PDU (code fonction et données). Modbus RTU : adresse de l’esclave, PDU, puis un CRC-16 avec l’octet de poids faible en premier. Modbus ASCII : les mêmes octets écrits en hexadécimal entre « : » et CR LF, avec un LRC.', 'mb.how2': 'Requête et réponse partagent le code fonction ; l’outil les distingue par la longueur et le nombre d’octets. Les fonctions 05 et 06 répondent par une copie exacte de la requête.', 'mb.how3': 'Tout se passe dans votre navigateur. Les octets collés ne sont envoyés nulle part.'
  }
};

const tm = m => (m && m.k ? t(m.k, m.vars) : m || '');
const fmtNum = n => (Number.isFinite(n) ? (Number.isInteger(n) ? fmt(n) : String(Math.round(n * 1e6) / 1e6)) : String(n));

export async function mount(root) {
  const state = { decoded: null, error: null };
  const input = h('textarea', { class: 'tb-textarea mono mb-input', rows: '3', spellcheck: 'false', autocomplete: 'off', i18nPh: 'mb.ph', id: 'mbInput' });
  const mode = h('select', { class: 'tb-input', id: 'mbMode' }, ['auto', 'tcp', 'rtu', 'ascii'].map(v => h('option', { value: v, i18n: 'mb.mode.' + v })));
  const out = h('div', { class: 'tb-stack', 'aria-live': 'polite' });

  function decode(keep) {
    const texts = splitFrames(input.value);
    state.frames = texts.length > 1 ? texts : null;
    if (!keep || !state.frames || state.index >= texts.length) state.index = 0;
    const p = parseHex(texts[state.index || 0]);
    state.decoded = null; state.error = null;
    if (p.error) { state.error = p.error; paint(); return; }
    const d = decodeFrame(p.bytes, { mode: mode.value, asciiHint: p.ascii });
    if (d.error) state.error = d.error; else state.decoded = d;
    paint();
  }
  const load = ex => { input.value = ex.hex; mode.value = 'auto'; decode(); };

  function report() {
    const d = state.decoded; if (!d) return '';
    const lines = [t('mb.detected', { mode: t('mb.modeName.' + d.mode) }), t('mb.dir.' + d.direction), tm(d.explain), ''];
    for (const f of d.fields) lines.push(`${String(f.offset).padStart(3)}  ${t('mb.f.' + f.name)}: ${f.bytes}  ${tm(f.meaning)}`);
    if (d.registers.length) { lines.push('', t('mb.registers')); for (const r of d.registers) lines.push(`${r.address1}  ${r.value}  0x${r.hex}  ${r.signed}`); }
    if (d.coils.length) { lines.push('', t('mb.coils')); lines.push(d.coils.map(c => c.address1 + '=' + (c.on ? 'ON' : 'OFF')).join(' ')); }
    if (d.warnings.length) { lines.push('', t('mb.warnings')); for (const w of d.warnings) lines.push('- ' + t('mb.w.' + w)); }
    return lines.join('\n');
  }

  function table(headKeys, rows, cls) {
    return h('div', { class: 'tb-scroll' }, h('table', { class: 'tb-table mb-table ' + (cls || '') },
      h('thead', null, h('tr', null, headKeys.map(k => h('th', { i18n: k })))),
      h('tbody', null, rows)));
  }

  function paint() {
    clear(out);
    if (state.frames) out.append(h('div', { class: 'tb-stack' }, h('p', { class: 'tb-hint', text: t('mb.frames', { n: fmt(state.frames.length) }) }),
      h('div', { class: 'tb-chips' }, state.frames.map((x, i) => h('button', { type: 'button', class: 'tb-chip' + (i === state.index ? ' on' : ''), 'aria-pressed': String(i === state.index), onclick: () => { state.index = i; decode(true); } }, t('mb.frame', { n: fmt(i + 1) }))))));
    if (state.error) { out.append(h('p', { class: 'tb-note warn', role: 'alert', i18n: 'mb.err.' + state.error })); return; }
    const d = state.decoded; if (!d) return;
    const level = d.exception ? 'warn' : d.check && !d.check.ok ? 'bad' : d.warnings.length ? 'warn' : 'ok';
    const head = h('section', { class: 'tb-panel tb-stack mb-plain' },
      h('div', { class: 'tb-row mb-meta' },
        h('span', { class: 'tb-chip', text: t('mb.detected', { mode: t('mb.modeName.' + d.mode) }) }),
        h('span', { class: 'tb-chip', text: t('mb.dir.' + d.direction) }),
        d.check ? h('span', { class: 'tb-chip mb-check ' + (d.check.ok ? 'ok' : 'bad'), text: t('mb.check.' + d.check.type + (d.check.ok ? 'Ok' : 'Bad'), { v: d.check.found, e: d.check.expected }) }) : null),
      d.capture ? h('p', { class: 'tb-note info', text: t('mb.capture', { src: d.capture.src, dst: d.capture.dst, n: fmt(d.capture.skipped) }) }) : null,
      h('h3', { i18n: 'mb.plain' }),
      h('p', { class: 'tb-note ' + level, text: tm(expandExplain(d.explain)) }),
      d.warnings.length ? h('div', null, h('span', { class: 'tb-label', i18n: 'mb.warnings' }), h('ul', { class: 'tb-list mb-warnings' }, d.warnings.map(w => h('li', { i18n: 'mb.w.' + w })))) : null,
      h('div', { class: 'tb-row' }, h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => copyText(report()) }, icon('copy', 15), h('span', { i18n: 'mb.copy' }))));
    out.append(head);
    out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'mb.fields' }),
      table(['mb.col.offset', 'mb.col.field', 'mb.col.bytes', 'mb.col.value', 'mb.col.meaning'], d.fields.map(f => h('tr', { class: f.name === 'crc' || f.name === 'lrc' ? (d.check && d.check.ok ? 'mb-ok' : 'mb-bad') : '' },
        h('td', { class: 'mono tb-dim', text: String(f.offset) }), h('td', { text: t('mb.f.' + f.name) }), h('td', { class: 'mono mb-bytes', text: f.bytes }),
        h('td', { class: 'mono', text: f.value === null || f.value === undefined ? '' : String(f.value) }), h('td', { class: 'mb-meaning', text: tm(f.meaning) }))))));
    if (d.identity && d.identity.length) {
      out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'mb.identity' }),
        h('ul', { class: 'tb-list' }, d.identity.map(o => h('li', { text: t('mb.m.obj.' + o.key, { text: o.text, id: o.id.toString(16).toUpperCase().padStart(2, '0') }) }))),
        h('p', { class: 'tb-hint', i18n: 'mb.identityHelp' })));
    }
    if (d.registers.length) {
      out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'mb.registers' }),
        table(['mb.col.addr', 'mb.col.addr1', 'mb.col.dec', 'mb.col.signed', 'mb.col.hex', 'mb.col.bin'], d.registers.map(r => h('tr', null,
          h('td', { class: 'mono', text: String(r.address) }), h('td', { class: 'mono', text: String(r.address1) }), h('td', { class: 'mono', text: String(r.value) }),
          h('td', { class: 'mono', text: String(r.signed) }), h('td', { class: 'mono', text: r.hex }), h('td', { class: 'mono mb-bin', text: r.bin })))),
        d.pairs.length ? h('div', { class: 'tb-stack' }, h('h4', { i18n: 'mb.pairs' }), h('p', { class: 'tb-hint', i18n: 'mb.pairsHelp' }),
          table(['mb.col.pair', 'mb.col.order.be', 'mb.col.order.sw', 'mb.col.order.bs', 'mb.col.order.le'], d.pairs.map(p => h('tr', null,
            h('td', { class: 'mono', text: p.address1 + ' + ' + (p.address1 + 1) + '  (' + p.hex + ')' }),
            h('td', null, pairCell(p.be)), h('td', null, pairCell(p.swapped)), h('td', null, pairCell(p.byteSwapped)), h('td', null, pairCell(p.little)))))) : null,
        d.quads && d.quads.length ? h('details', { class: 'tb-more' }, h('summary', { i18n: 'mb.quads' }),
          table(['mb.col.pair', 'mb.col.order.be', 'mb.col.order.sw'], d.quads.map(q => h('tr', null,
            h('td', { class: 'mono', text: q.address1 + ' … ' + (q.address1 + 3) + '  (' + q.hex + ')' }),
            ...[q.be, q.swapped].map(x => h('td', null, h('div', { class: 'mb-pair' },
              h('span', null, h('small', { i18n: 'mb.col.u64' }), ' ', h('b', { class: 'mono', text: x.u64 })), h('span', null, h('small', { i18n: 'mb.col.i64' }), ' ', h('b', { class: 'mono', text: x.i64 })),
              h('span', null, h('small', { i18n: 'mb.col.f64' }), ' ', h('b', { class: 'mono', text: fmtNum(x.f64) })))))))) ) : null,
        h('p', { class: 'tb-hint', i18n: 'mb.addressing' })));
    }
    if (d.coils.length) {
      out.append(h('section', { class: 'tb-panel tb-stack' }, h('h3', { i18n: 'mb.coils' }),
        d.direction === 'response' && d.func <= 2 ? h('p', { class: 'tb-hint', text: t('mb.coilsNote', { n: fmt(d.coils.length) }) }) : null,
        h('div', { class: 'mb-coils' }, d.coils.map(c => h('span', { class: 'mb-coil ' + (c.on ? 'on' : 'off'), title: t('mb.col.addr') + ' ' + c.address }, h('b', { text: String(c.address1) }), h('small', { text: c.on ? t('mb.on') : t('mb.off') })))),
        h('p', { class: 'tb-hint', i18n: 'mb.addressing' })));
    }
  }
  /* l'explication contient des clés à traduire (kind, state, reason) : on les remplace avant la traduction */
  function expandExplain(e) {
    if (!e || !e.vars) return e;
    const v = { ...e.vars };
    if (v.kind) v.kind = t('mb.kind.' + v.kind);
    if (v.state) v.state = v.state === 'on' ? t('mb.on') : t('mb.off');
    if (v.reason) v.reason = t('mb.exc.' + v.reason).replace(/^[0-9A-F]{2}\s/, '');
    if (v.name && FUNCTIONS[e.vars.f]) v.name = t('mb.fn.' + FUNCTIONS[e.vars.f].key);
    return { k: e.k, vars: v };
  }
  function pairCell(x) {
    return h('div', { class: 'mb-pair' }, h('span', null, h('small', { i18n: 'mb.col.u32' }), ' ', h('b', { class: 'mono', text: fmtNum(x.u32) })),
      h('span', null, h('small', { i18n: 'mb.col.i32' }), ' ', h('b', { class: 'mono', text: fmtNum(x.i32) })),
      h('span', null, h('small', { i18n: 'mb.col.f32' }), ' ', h('b', { class: 'mono', text: fmtNum(x.f32) })));
  }

  input.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); decode(); } });
  root.append(
    h('p', { class: 'tb-dim', i18n: 'mb.why' }),
    h('section', { class: 'tb-panel tb-stack' },
      h('label', { class: 'tb-label', for: 'mbInput', i18n: 'mb.label' }), input,
      h('div', { class: 'tb-cols mb-opts' },
        h('div', null, h('label', { class: 'tb-label', for: 'mbMode', i18n: 'mb.mode' }), mode),
        h('div', null, h('span', { class: 'tb-label', i18n: 'mb.examples' }), h('div', { class: 'tb-chips' }, EXAMPLES.map(ex => h('button', { type: 'button', class: 'tb-chip mb-ex', onclick: () => load(ex) }, h('b', { text: ex.hex.length > 26 ? ex.hex.slice(0, 23) + '…' : ex.hex }), h('span', { i18n: 'mb.e.' + ex.key })))))),
      h('div', { class: 'tb-row' },
        h('button', { class: 'tb-btn', type: 'button', onclick: decode }, icon('search', 16), h('span', { i18n: 'mb.decode' })),
        h('button', { class: 'tb-btn ghost small', type: 'button', onclick: () => { input.value = ''; state.decoded = null; state.error = null; paint(); input.focus(); } }, h('span', { i18n: 'mb.clear' })))),
    out,
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'mb.sec' }), h('div', null, h('ul', null, ['mb.sec1', 'mb.sec2', 'mb.sec3'].map(k => h('li', { i18n: k }))))),
    h('details', { class: 'tb-more' }, h('summary', { i18n: 'mb.how' }), h('div', null, h('ul', null, ['mb.how1', 'mb.how2', 'mb.how3'].map(k => h('li', { i18n: k }))))));
  return { refresh: paint, destroy() {} };
}
