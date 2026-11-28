# Portfolio of Taobata Simporé

Source code of my portfolio: **[pro-simpo.github.io](https://pro-simpo.github.io)**

I am an engineering student in cybersecurity and embedded systems at ENSA Tétouan (Morocco), from Burkina Faso. I currently work as a QA & application security engineer at EBHI (L3M Holding group), and I am the volunteer lead developer of LSNO Amicale, the alumni network platform of my high school. I am looking for an end-of-studies internship (PFE) starting in February 2027.

## What the site contains

- **Experience**: QA & application security engineer at EBHI (security audits, acceptance testing, Playwright test automation in CI), lead developer of LSNO Amicale, student associations.
- **Projects**: 16 projects, each with its own page. Among them:
  - [ShadowFactory](https://pro-simpo.github.io/#pd-shadow): Red Team vs Blue Team on a simulated IT/OT plant, a team project where I built the SOC side (Wazuh, TheHive 5, Shuffle SOAR);
  - [IDS/IPS on Azure](https://pro-simpo.github.io/#pd-ids): Suricata in inline mode on a segmented virtual network;
  - [LSNO Amicale](https://pro-simpo.github.io/#pd-lsno): alumni network platform in production (250+ members, 18 countries);
  - [MACC 2026](https://pro-simpo.github.io/#pd-macc): Morocco's national student cybersecurity competition;
  - IoT, FPGA, Java and web projects.
- **Certificates**: 12 certificates, including ISC2 CC, Microsoft Certified Cybersecurity Business Professional and Cisco Ethical Hacker.
- **CV** in English and French.
- **[Toolbox](https://pro-simpo.github.io/tools.html)**: free security and privacy tools that run in the browser.
  - [Is my password strong?](https://pro-simpo.github.io/tools.html#password): time needed to guess it, patterns an attacker would try (QWERTY and AZERTY keyboards), check against known leaks without sending the password;
  - [Password generator](https://pro-simpo.github.io/tools.html#generator): passphrases in French and English (lists of more than 7,700 words), random passwords, pronounceable passwords and PIN codes, with their exact strength;
  - [Is this link safe?](https://pro-simpo.github.io/tools.html#link): the real site behind a link, signs of a scam, and (with the server) the pages it redirects through, whether the final page asks for a password and how old the site name is;
  - [What does my photo or document reveal?](https://pro-simpo.github.io/tools.html#photo): hidden data of a photo (GPS position, device, serial number, embedded thumbnail) or of a PDF, Word, Excel, PowerPoint or LibreOffice file (author, company, comments, tracked changes, hidden sheets), a formatted preview, and a cleaned copy;
  - [Send a secret](https://pro-simpo.github.io/tools.html#secret): a message encrypted in the browser, readable once through a link, with an optional password and a small attached file, then erased from the server;
  - [Encrypt a file or a message](https://pro-simpo.github.io/tools.html#encrypt): AES-256 with a password, nothing uploaded;
  - [Safe QR code](https://pro-simpo.github.io/tools.html#qr): QR code generator and reader that analyses the link before it is opened;
  - [What does this site know about me?](https://pro-simpo.github.io/tools.html#exposure): what any website learns on the first page view, and how to show less;
  - [Where do I stand on security?](https://pro-simpo.github.io/tools.html#quiz): twenty-one questions, a score and three priorities.
  - For technical people: [What is inside this JWT token?](https://pro-simpo.github.io/tools.html#jwt), [Fingerprint of a file or a text](https://pro-simpo.github.io/tools.html#hash) (SHA-256, SHA-3, SHA-1, MD5, CRC32, HMAC, streamed for large files, comparison of two files), [Calculate a CVSS score](https://pro-simpo.github.io/tools.html#cvss) (v3.1 and v4.0, checked against the official FIRST calculator), [Subnet calculator](https://pro-simpo.github.io/tools.html#subnet) (IPv4 and IPv6), [Read a Modbus frame](https://pro-simpo.github.io/tools.html#modbus) (TCP, RTU, ASCII, checksum verified) and the [Tester's workshop](https://pro-simpo.github.io/tools.html#workshop) (encoders, JSON, regular expressions, text diff, dates, test data).
  - For websites and businesses: [Is my website well protected?](https://pro-simpo.github.io/tools.html#sitecheck) (encryption, protection headers, cookies, information leaks, explained with what to fix first), [Can someone send e-mails in my domain's name?](https://pro-simpo.github.io/tools.html#spoof) (SPF, DKIM and DMARC with the exact records to publish) and [Where does this e-mail really come from?](https://pro-simpo.github.io/tools.html#mailheaders) (e-mail headers: real sender, path, authentication).

## Features

- English and French versions, light and dark themes (the choice is remembered).
- Every project page has its own address (`#pd-<id>`), so it can be linked from a CV, and the browser Back button returns to the list.
- Link preview (title, description and image) when the site is shared.
- Keyboard navigation, and animations paused for visitors who ask their system to reduce motion.
- Demo videos and PDF reports load only when they are opened.

## How it is built

- Plain HTML, CSS and JavaScript: no framework, no build step.
- All the content lives in `portfolio-data.js` (English and French). `portfolio.js` renders the sections and the project pages from it.
- `index.html` keeps a static copy of the content for search engines and for visitors without JavaScript.
- `admin/` is the editing page of the site: it signs in with a GitHub token and publishes the changes as a commit.
- `tools.html` and `tools/` hold the toolbox. Everything is written for this site, without any library: password strength estimation, Reed-Solomon QR code encoder and decoder, EXIF/XMP/IPTC parser. The page has a strict Content Security Policy: no inline script, and only the listed addresses can be contacted.

| Path | Role |
|---|---|
| `index.html` | Page structure, metadata, static copy of the content |
| `portfolio-data.js` | All texts and data (experience, projects, skills, certificates) |
| `portfolio.js` | Rendering, languages, themes, project pages, animations |
| `portfolio.css` | Styles |
| `admin/` | Editing page |
| `tools.html` | Toolbox page |
| `tools/lib/` | Engines of the tools (no interface, no network) |
| `tools/ui/` | Interface of each tool, in English and French |
| `tools/data/` | Word lists used by the tools |
| `img/` | Images and demo videos |
| `certificates/` | Certificates, project reports and CVs (PDF) |

## Run it locally

```bash
python -m http.server 8765 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8765`.

## Contact

- LinkedIn: [taobata-simpore](https://linkedin.com/in/taobata-simpore-21b255272)
- Email: [simporetaobata@gmail.com](mailto:simporetaobata@gmail.com)
- GitHub: [Pro-simpo](https://github.com/Pro-simpo)
