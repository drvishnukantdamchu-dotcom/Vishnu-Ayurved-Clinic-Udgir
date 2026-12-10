# Vishnu Ayurved Clinic, Udgir

Live website: https://drvishnukantdamchu-dotcom.github.io/Vishnu-Ayurved-Clinic-Udgir/
Share link: https://tinyurl.com/283r54ws

Static HTML, CSS and JavaScript, published with GitHub Pages. No build step.

## September 2026 design and usability audit

Fixed hidden mobile language control; added visible form labels, phone validation,
keyboard menu state, Escape handling, reduced-motion support and a no-JavaScript
content fallback. Moved trailing scripts inside the document body. Retained both
branches, established contact details and appointment requests through WhatsApp.

Uploaded doctor, header and logo images are stored as optimized WebP assets.
The theme uses deep green, gold, warm ivory and restrained sage/blue accents.
Added a keyboard-accessible photo viewer, sharing with copy-link fallback,
canonical metadata and social preview metadata. Removed a hard-coded review
rating in favour of linking to the current listing. Opening indications describe
scheduled hours, not verified live staffing.

The appointment form opens WhatsApp for the visitor to review and send a request;
it is not a booking backend and does not confirm appointments automatically.
The language control translates key navigation, headings and selected copy;
some supporting content remains bilingual or English.

Local preview: `python -m http.server 8765`

## Ayurveda knowledge centre

`ayurveda.html` adds twelve Marathi/English patient-education topics, with
search and category filters. It opens in Marathi and remains readable without
JavaScript. `knowledge.css` uses locally hosted Baloo 2 headings alongside
Noto Sans Devanagari body text; font licences are in `fonts/`.
References are linked at the bottom of the guide. Traditional frameworks are
identified as such; no automatic diagnosis or medicine prescription is provided.

Verified at desktop and 390px mobile widths: no horizontal overflow, local font
loading, all twelve articles, category filtering, bilingual search, language
switch and empty-search feedback; no JavaScript runtime errors in those checks.

## December 2026: 3D scroll film, new logo and header

`index.html` was rebuilt around a scroll-driven 3D scene (`film.js`): a brass
khalva, herbs falling in, the pestle grinding, and a Shirodhara vessel pouring
taila. The scene is real-time WebGL (three.js r187, bundled into `film.js`, no
CDN needed). Devices without WebGL, with "reduce motion" on, or in data-saver
mode get a static version of the same content.

- `film.src.js` is the readable source of the scene; `film.js` is the built file.
  Rebuild after editing: `npm i three@0.187.0 esbuild` then
  `npx esbuild film.src.js --bundle --format=esm --minify --outfile=film.js`
- New brand files in `images/`: `vishnu-ayurved-mark.svg` (emblem, also the
  favicon), `vishnu-ayurved-logo-2026.png/.webp`, `vishnu-ayurved-header-2026.png/.webp`.
  The Devanagari name uses the short ukar: विष्णु.
- Gallery photos are served as resized WebP (`images/gallery-*.webp`).
- The home page no longer loads `refinement.css`, `utilities.css`,
  `enhancements.js` or `utilities.js`; their features (booking form, telemedicine,
  clock, large text, share, photo viewer, counter) are built into `index.html`.
  `ayurveda.html` still uses those files, so keep them.
- Fonts: Rozha One (headings) and Mukta (text), both covering Devanagari and Latin.

### Panchakarma section and illustrations

- `images/panchakarma/*.svg` are original illustrations drawn for this site
  (Vamana, Virechana, Basti, Nasya, Raktamokshana, Abhyanga, Swedana, Shirodhara,
  Patra Pinda Sweda, Shashtika Shali Pinda Sweda, Kati Basti). No third-party
  licence or credit applies.
- The section covers Purvakarma / Pradhana Karma / Paschat Karma, the five
  procedures (description, classical indications, method, when not suitable, a
  Samhita reference each), supportive therapies, the eight things to avoid
  (Charaka Siddhisthana 12) and the dosha-season guide. Verse numbers follow
  commonly used editions; check them against your own before quoting elsewhere.
- `sitemap.xml` lists the two pages; submit it in Google Search Console.
- Clinic hours shown everywhere: 7 AM - 9 PM.
