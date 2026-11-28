/*
 * Listes de base, classées de la plus fréquente à la plus rare.
 * Elles servent de socle : les grandes listes (tools/data/lists-*.js) sont
 * chargées ensuite quand elles sont disponibles.
 */

/* Mots de passe très courants (monde, francophonie, Maghreb, Afrique de l'Ouest). */
export const passwords = `123456 password 123456789 12345678 12345 qwerty 1234567 111111 123123 abc123
1234567890 azerty 000000 password1 iloveyou 1234 qwerty123 1q2w3e4r admin 654321
motdepasse azertyuiop 666666 123321 dragon monkey letmein welcome login princess
sunshine master football 1qaz2wsx superman qwertyuiop 121212 doudou loulou soleil
bonjour chouchou marseille jetaime nicolas chocolat coucou secret naruto tigrou
112233 123456a a123456 123abc 987654321 555555 7777777 888888 159753 147258369
password123 passw0rd p@ssw0rd admin123 root toor test guest user demo changeme
default 123qwe qwe123 zxcvbnm asdfghjkl asdfgh zxcvbn qazwsx 1q2w3e 1q2w3e4r5t
azerty123 azerty1 wxcvbn qsdfghjklm motdepasse1 bonjour1 soleil123 france paris
marocain maroc casablanca rabat tanger tetouan marrakech agadir fes meknes oujda
burkina ouagadougou ouaga bobo faso abidjan dakar bamako niamey lome cotonou
senegal mali niger togo benin cameroun yaounde douala kinshasa libreville conakry
allah bismillah hamdoulilah inchallah mohamed mohammed fatima khadija aicha
yassine youssef hamza amine mehdi omar ali hassan hussein ibrahim ismail adam
liverpool chelsea arsenal barcelona barca realmadrid madrid juventus psg ronaldo
messi neymar mbappe zidane benzema hakimi salah drogba etoo cr7 om olympique
batman spiderman pokemon pikachu starwars matrix minecraft fortnite roblox
jesus christ amour bisous bebe papa maman famille vacances liberte bonheur
camille thomas julien pierre marie sophie chloe lea manon emma lucas hugo
louis nathan enzo leo jules gabriel arthur raphael maxime alexandre antoine
michael jennifer jessica ashley daniel jordan michelle charlie andrew joshua
robert matthew anthony william thomas1 george harley ranger hunter buster
soccer baseball hockey basketball tennis killer shadow ginger pepper cookie
summer winter spring autumn flower freedom whatever trustno1 access hello
love lovely loveme iloveu forever angel baby honey sweet star stars computer
internet samsung iphone google facebook instagram whatsapp snapchat tiktok
youtube netflix amazon microsoft windows linux ubuntu kali android apple
orange inwi iam maroctelecom sfr bouygues free wifi livebox freebox
azertyui aqwzsx azeqsd qsdfgh wxcvbn123 poiuytreza mlkjhgfdsq nbvcxw
qwertyui asdf1234 zaq12wsx 1234qwer qwer1234 abcd1234 1234abcd abcdef abcdefg
aaaaaa aaaaaaaa 11111111 00000000 12341234 123456789a 1111111 222222 333333
999999 101010 131313 696969 420420 7654321 87654321 0123456789 0987654321
01234567 012345 246810 135790 102030 123654 147258 258369 369258 741852963
mustang ferrari mercedes bmw audi toyota honda peugeot renault citroen dacia
jordan23 michael1 jessica1 charlie1 welcome1 welcome123 hello123 test123
monkey123 dragon123 master123 qwerty1 qwerty12 football1 sunshine1 princess1
secret123 azerty12 azerty1234 azertyuiop123 motdepasse123 mdp123 mdp admin1
administrator administrateur root123 toor123 pass pass123 pass1234 password12
passwort contrasena senha parola sifre hunter2 correcthorsebatterystaple
letmein123 iloveyou1 iloveyou123 jetaime123 monamour mavie mabelle moncoeur
ensa ensat etudiant etudiante ecole lycee universite ingenieur stage projet
cyber securite security hacker hack h4ck3r pirate anonymous ninja samurai
`.split(/\s+/).filter(Boolean);

/* Prénoms et noms fréquents (France, Maghreb, Afrique de l'Ouest, monde anglophone). */
export const names = `mohamed mohammed fatima marie jean pierre michel ahmed ali youssef
ibrahim moussa abdoulaye amadou mamadou ousmane issa adama seydou souleymane
aminata fatoumata mariam aicha kadiatou awa rokia salimata bintou djeneba
khadija zineb salma imane sara sarah meryem hajar nour yasmine ghita kenza
yassine hamza amine mehdi omar anas ayoub bilal reda othmane zakaria ismail
karim rachid said hassan mustapha abdelkader khalid driss nabil samir tarik
thomas nicolas julien antoine alexandre maxime lucas hugo louis nathan enzo
camille lea manon chloe emma sophie julie laura pauline marine clara ines
david daniel michael james john robert william richard joseph charles
mary patricia jennifer linda elizabeth barbara susan jessica karen nancy
kevin brian jason ryan eric steven andrew joshua justin brandon tyler
emily ashley amanda melissa stephanie nicole rachel megan hannah olivia
paul jacques philippe alain bernard patrick christophe stephane laurent
nathalie isabelle sylvie catherine christine valerie sandrine celine
ouedraogo sawadogo kabore zongo compaore traore diallo sow barry bah
diarra coulibaly keita toure cisse camara konate sangare sidibe dembele
ndiaye diop fall gueye faye sarr mbaye diouf seck niang
alami benali bennani idrissi tazi fassi berrada chraibi lahlou amrani
martin bernard dubois durand moreau laurent simon lefebvre leroy roux
smith johnson williams brown jones garcia miller davis rodriguez wilson
adam noah liam ethan mason logan lucas oliver elijah aiden jackson
sofia mia amelia ava isabella charlotte harper evelyn abigail ella
ismael idriss yacouba boubacar oumar lassina drissa salif brahima
rasmane boukary hamidou harouna inoussa issouf karim lamine madi
`.split(/\s+/).filter(Boolean);
