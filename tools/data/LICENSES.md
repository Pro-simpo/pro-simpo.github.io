# Word lists: sources and licences

The files of this folder are built from freely licensed word lists by the script
`build-lists.mjs` (lowercased, accents folded, duplicates removed, truncated).
The code of the tools is written for this site; only these data files come from other authors.

| File | Content | Source | Licence |
|---|---|---|---|
| `words-en.js` | 7,772 English words for passphrases | EFF Long Wordlist, Joseph Bonneau, Electronic Frontier Foundation, https://www.eff.org/dice (4 hyphenated words removed) | Creative Commons Attribution (CC BY 3.0 US at publication, CC BY 4.0 under the current terms of eff.org) |
| `words-fr.js` | 7,776 French words for passphrases | diceware-fr-alt, Arthur Pons, https://github.com/ArthurPons/diceware-fr-alt (dice numbers removed) | MIT |
| `lists-passwords.js` (`passwords`) | Most common passwords | zxcvbn, https://github.com/dropbox/zxcvbn (data derived from Mark Burnett's password corpus) | MIT |
| `lists-passwords.js` (`passwordsFr`) | Most common French passwords | Richelieu, Maxime Alay-Eddine and Paul Barbaste, https://github.com/tarraschk/richelieu | CC BY 4.0 |
| `lists-words.js` (`en`) | Most common English words | zxcvbn (English Wikipedia frequency list) | MIT |
| `lists-words.js` (`fr`) | Most common French words | @zxcvbn-ts/language-fr, https://github.com/zxcvbn-ts/zxcvbn, derived from OpenSubtitles 2024 via OPUS (Helsinki-NLP) | MIT (package), ODC-BY (data) |
| `lists-names.js` (`namesFemale`, `namesMale`, `surnames`) | Common first names and surnames (United States) | zxcvbn (US census data) | MIT |
| `lists-names.js` (`namesFr`, `surnamesFr`) | Common French first names and surnames | @zxcvbn-ts/language-fr. Source : Insee, fichiers des prénoms et des noms de famille | MIT (package), Licence Ouverte 2.0 (data) |
| `common.js` | Short base lists | Written for this site | Same as the site |

## zxcvbn (MIT)

```
Copyright (c) 2012-2016 Dan Wheeler and Dropbox, Inc.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## zxcvbn-ts (MIT)

```
Copyright (c) 2012-2016 Dan Wheeler and Dropbox, Inc.
Copyright (c) 2021 @zxcvbn-ts

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Notice of @zxcvbn-ts/language-fr (must be kept with the French word list)

```
This package includes data derived from OpenSubtitles via OPUS in commonWords.json
(https://opus.nlpl.eu/).

Source dataset: OpenSubtitles 2024
Provider: Helsinki-NLP / OPUS

License: ODC-BY (Open Data Commons Attribution License)

Original data is attributed to subtitle contributors and rights holders.
This package contains a processed derivative:
- tokenized text
- frequency aggregation
- normalization and filtering

Any redistribution of this package must retain this notice.
```

## Richelieu (CC BY 4.0)

French passwords list by Maxime Alay-Eddine and Paul Barbaste, https://github.com/tarraschk/richelieu,
licensed under the Creative Commons Attribution 4.0 International License
(https://creativecommons.org/licenses/by/4.0/). Changes made here: lowercased, accents folded,
entries with spaces or special characters removed, duplicates of the other lists removed.

## EFF Long Wordlist (CC BY)

"EFF's New Wordlists for Random Passphrases", Joseph Bonneau, Electronic Frontier Foundation, 2016,
https://www.eff.org/deeplinks/2016/07/new-wordlists-random-passphrases. Changes made here: the dice
numbers and the four hyphenated words were removed.

## diceware-fr-alt (MIT)

French word list for passphrases by Arthur Pons, https://github.com/ArthurPons/diceware-fr-alt:
7,776 frequent words without accents, without homophones and without offensive words.
Changes made here: the dice numbers were removed.

```
MIT License

Copyright (c) 2018 Arthur Pons

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
