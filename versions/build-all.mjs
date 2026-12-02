// Builds every saved design version into dist/versions/<name>/ and writes an
// index page at dist/versions/ to switch between them. All versions read the
// same content.yaml, so they show the same words in different designs.
// Run with: npm run versions   (npm run dev runs it too)

import { readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '..', 'dist', 'versions');

const ABOUT = {
  'v1-plain': ['Version 1 · Plain', 'The first build. Flat black and dark grey bands, blue buttons, Inter, no motion.'],
  'v2-dots-blue': ['Version 2 · Dot field, blue', 'Very large bold name over a moving field of dots, blue light at the top middle, illustrated tiles, moving skills line. This is the version on the live site.'],
  'v3-ribbons': ['Version 3 · Light ribbons', 'After lumino.io: light-weight type, violet and peach light ribbons, stacking cards, light bands. Replaced because the ribbons strained the eyes.'],
  'v4-dots-blue-new-type': ['Version 4 · Dot field, all blue', 'Version 3 type and layout with the version 2 dot field and blue colours, plus a light that follows the pointer.'],
  'v5-current': ['Version 5 · Blue and peach (current)', 'Version 4 with peach brought back below the opening screen: peach illustrations, blue-and-peach glows and figures.'],
};

const names = readdirSync(HERE, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(HERE, d.name, 'build.mjs')))
  .map((d) => d.name)
  .sort();

mkdirSync(OUT, { recursive: true });
for (const name of names) {
  process.stdout.write(`Building ${name} ... `);
  execFileSync(process.execPath, [join(HERE, name, 'build.mjs')], { stdio: ['ignore', 'ignore', 'inherit'] });
  console.log('done');
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
writeFileSync(
  join(OUT, 'index.html'),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Design versions</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #0b0b0c; color: #f5f5f7; font: 16px/1.5 ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; }
  main { max-width: 760px; margin: 0 auto; padding: 64px 16px; }
  h1 { font-size: 32px; font-weight: 600; letter-spacing: -0.02em; margin: 0 0 8px; }
  p.lede { color: #a1a1a6; margin: 0 0 32px; }
  a.v { display: block; padding: 20px 22px; margin: 0 0 12px; border: 1px solid rgba(255,255,255,.12); border-radius: 14px; text-decoration: none; color: inherit; background: #111113; }
  a.v:hover { border-color: rgba(255,255,255,.35); }
  a.v strong { display: block; font-size: 18px; margin-bottom: 4px; }
  a.v span { color: #a1a1a6; font-size: 15px; }
  a.v:focus-visible { outline: 2px solid #3b9eff; outline-offset: 2px; }
</style>
</head>
<body>
<main>
  <h1>Design versions</h1>
  <p class="lede">Every version of the site, built from the same content. Local only; none of these pages are published.</p>
  ${names
    .map((n) => {
      const [title, text] = ABOUT[n] || [n, ''];
      return `<a class="v" href="${n}/"><strong>${esc(title)}</strong><span>${esc(text)}</span></a>`;
    })
    .join('\n  ')}
</main>
</body>
</html>
`
);
console.log(`\nAll versions: dist/versions/index.html (${names.length} versions)`);
