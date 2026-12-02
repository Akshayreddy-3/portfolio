// Version 1 (plain): the first design, before the redesign.
// Rebuilt from the session record; built by versions/build-all.mjs.
// "Book a call" is left out, as on the current site.

import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

// Archived design version: reads the shared content.yaml, fonts and public/
// files from the project root, and builds into dist/versions/v1-plain/.
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const DIST = join(ROOT, 'dist', 'versions', 'v1-plain');
const PUBLIC = join(ROOT, 'public');

const FONTS = [
  ['node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', 'inter-latin-wght-normal.woff2'],
  ['node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2', 'jetbrains-mono-latin-500-normal.woff2'],
];

// ---------------------------------------------------------------- content ---

let c;
try {
  c = YAML.parse(readFileSync(join(ROOT, 'content.yaml'), 'utf8'));
} catch (err) {
  console.error('\ncontent.yaml could not be read: ' + err.message + '\n');
  process.exit(1);
}

const SHOW = c.site.showPlaceholders !== false;
const warnings = [];

const tbs = (v) => typeof v === 'string' && /^TO BE SUPPLIED/i.test(v.trim());
const missing = (v) => v === undefined || v === null || (typeof v === 'string' && (v.trim() === '' || tbs(v)));
const tbsLabel = (v) => {
  const rest = String(v || '').replace(/^TO BE SUPPLIED:?\s*/i, '').trim();
  return rest ? `To be supplied: ${rest}` : 'To be supplied';
};

function publicFile(v, what) {
  if (missing(v)) return null;
  if (!existsSync(join(PUBLIC, v))) {
    warnings.push(`${what}: "${v}" is not in the public/ folder, so it was left out.`);
    return null;
  }
  return v;
}

// ---------------------------------------------------------------- helpers ---

const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const href = (root, path) => (path === '/' ? root || './' : root + path.replace(/^\//, ''));

function inline(s, root) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, url) =>
      url.startsWith('/')
        ? `<a class="link" href="${href(root, url)}">${text}</a>`
        : `<a class="link" href="${url}" rel="noopener">${text}</a>`
    );
}

const slot = (v) => (SHOW ? `<span class="tbs">${esc(tbsLabel(v))}</span>` : '');
const paras = (list, root, cls = '') =>
  (list || []).filter((p) => !missing(p)).map((p) => `<p${cls ? ` class="${cls}"` : ''}>${inline(p, root)}</p>`).join('\n');
const eyebrow = (t) => (missing(t) ? '' : `<p class="eyebrow">${esc(t)}</p>`);
const chips = (list) => `<ul class="chips">${(list || []).map((t) => `<li class="chip">${esc(t)}</li>`).join('')}</ul>`;
const bullets = (list, root) => {
  const items = (list || []).map((b) => (tbs(b) ? (SHOW ? `<li>${slot(b)}</li>` : '') : `<li>${inline(b, root)}</li>`)).filter(Boolean);
  return items.length ? `<ul class="bullets">${items.join('')}</ul>` : '';
};
const stripUrl = (u) => String(u).replace(/^https?:\/\//, '').replace(/\/$/, '');

// ---------------------------------------------------------------- actions ---

const resumeFile = publicFile(c.contact.resume, 'Resume');

const ACTIONS = {
  resume: { label: 'Download resume', value: () => resumeFile, url: (v, root) => root + v, attrs: ' download' },
  email: { label: 'Email me', value: () => c.contact.email, url: (v) => `mailto:${v}`, attrs: '' },
  linkedin: { label: 'Connect on LinkedIn', value: () => c.contact.linkedin, url: (v) => v, attrs: ' rel="noopener"' },
  github: { label: 'GitHub', value: () => c.contact.github, url: (v) => v, attrs: ' rel="noopener"' },
  projects: { label: 'View projects', value: () => '/projects/', url: (v, root) => href(root, v), attrs: '' },
};

function action(key, variant, root) {
  const a = ACTIONS[key];
  const v = a.value();
  if (missing(v)) {
    if (!SHOW) return '';
    return `<span class="${variant === 'link' ? 'link link--tbs' : 'btn btn--tbs'}" title="To be supplied in content.yaml">${a.label} <small>to be supplied</small></span>`;
  }
  return `<a class="${variant === 'link' ? 'link' : `btn btn--${variant}`}" href="${esc(a.url(v, root))}"${a.attrs}>${a.label}</a>`;
}
const actions = (keys, root, firstVariant = 'primary') =>
  keys.map((k, i) => action(k, i === 0 ? firstVariant : 'secondary', root)).filter(Boolean).join('\n');

// ------------------------------------------------------------------ bands ---

const band = (inner, opts = {}) => (inner && inner.trim() ? { inner, ...opts } : null);

function stack(bands) {
  const list = bands.filter(Boolean);
  let tones = list.map((_, i) => (i % 2 ? 'surface' : 'canvas'));
  const last = list.length - 1;
  if (list[last]?.cta && tones[last] === 'canvas') {
    tones = list.map((_, i) => (i === 0 || i % 2 ? 'canvas' : 'surface'));
  }
  return list
    .map((b, i) => {
      const join = i > 0 && tones[i] === tones[i - 1] ? ' band--join' : '';
      return `<section class="band band--${tones[i]}${join}${b.cls ? ' ' + b.cls : ''}">\n${b.inner}\n</section>`;
    })
    .join('\n');
}

// ------------------------------------------------------------- components ---

const ctaBand = (cta, keys, root, firstVariant = 'primary') => {
  const buttons = actions(keys, root, firstVariant);
  if (!buttons) return null;
  return band(
    `<div class="wrap cta__inner">
    <h2>${esc(cta.heading)}</h2>
    ${missing(cta.text) ? '' : `<p class="lede">${esc(cta.text)}</p>`}
    <div class="actions actions--center">${buttons}</div>
  </div>`,
    { cta: true, cls: 'cta' }
  );
};

const projectCard = (p, text, root) => `
<article class="card card--link">
  ${chips(p.tags)}
  <h3><a href="${href(root, `/projects/${p.slug}/`)}">${esc(p.title)}</a></h3>
  <p>${inline(text, root)}</p>
  <span class="link card__more" aria-hidden="true">Read the case study</span>
</article>`;

const pageHead = (h, root, extra = '') =>
  band(
    `<div class="wrap">
    ${eyebrow(h.eyebrow)}
    <h1>${esc(h.heading)}</h1>
    <div class="measure">${paras(h.intro, root, 'lede')}</div>
    ${extra}
  </div>`,
    { cls: 'page-head' }
  );

const splitSection = (heading, body) => `
<div class="split-section">
  <h2>${esc(heading)}</h2>
  <div class="split-section__body">${body}</div>
</div>`;

const contentSections = (sections, root) =>
  (sections || [])
    .map((s) => splitSection(s.heading, `<div class="measure">${paras(s.paragraphs, root)}${bullets(s.bullets, root)}</div>`))
    .join('\n');

// ----------------------------------------------------------------- layout ---

const NAV = [
  { label: 'Home', path: '/' },
  { label: 'Projects', path: '/projects/' },
  { label: 'Experience', path: '/experience/' },
  { label: 'Contact', path: '/contact/' },
];

const pages = [];

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23000'/%3E%3Ccircle cx='32' cy='32' r='13' fill='none' stroke='%23f5f5f7' stroke-width='6'/%3E%3C/svg%3E";

function layout({ path, title, description, body }) {
  const depth = path.split('/').filter(Boolean).length;
  const root = '../'.repeat(depth);
  const isCurrent = (p) => (p === '/' ? path === '/' : path.startsWith(p));

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#000000">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${FAVICON}">
<link rel="stylesheet" href="${root}styles.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header" id="site-header">
  <div class="wrap site-header__inner">
    <a class="site-header__name" href="${href(root, '/')}">${esc(c.site.name)}</a>
    <button class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="site-nav">Menu</button>
    <nav class="site-nav" id="site-nav" aria-label="Main">
      <ul>
        ${NAV.map((n) => `<li><a href="${href(root, n.path)}"${isCurrent(n.path) ? ' aria-current="page"' : ''}>${n.label}</a></li>`).join('\n        ')}
      </ul>
      ${action('resume', 'secondary', root)}
    </nav>
  </div>
</header>
<main id="main">
${body(root)}
</main>
<footer class="site-footer">
  <div class="wrap site-footer__inner">
    <p class="site-footer__line">${esc(c.site.footerLine)}</p>
    <div class="site-footer__links">
      ${['email', 'resume', 'linkedin', 'github'].map((k) => action(k, 'link', root)).filter(Boolean).join('\n      ')}
    </div>
  </div>
</footer>
<script src="${root}menu.js"></script>
</body>
</html>
`;
}

function page(def) {
  pages.push(def.path);
  const dir = join(DIST, def.path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), layout(def));
}

// ------------------------------------------------------------------ build ---

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'fonts'), { recursive: true });
if (existsSync(PUBLIC)) cpSync(PUBLIC, DIST, { recursive: true });
cpSync(join(HERE, 'src', 'styles.css'), join(DIST, 'styles.css'));
writeFileSync(
  join(DIST, 'menu.js'),
  `(function () {
  var h = document.getElementById('site-header');
  var b = document.getElementById('menu-btn');
  function s() { h.classList.toggle('is-scrolled', window.scrollY > 8); }
  s(); window.addEventListener('scroll', s, { passive: true });
  b.addEventListener('click', function () {
    var open = h.classList.toggle('is-open');
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
})();
`
);
for (const [from, to] of FONTS) {
  if (!existsSync(join(ROOT, from))) {
    console.error('\nFonts are missing. Run "npm install" once, then build again.\n');
    process.exit(1);
  }
  cpSync(join(ROOT, from), join(DIST, 'fonts', to));
}

const projects = c.projects || [];

// Home
page({
  path: '/',
  title: c.home.pageTitle,
  description: c.home.metaDescription,
  body: (root) => {
    const textLinks = ['email', 'linkedin'].map((k) => action(k, 'link', root)).filter(Boolean).join('\n');
    return stack([
      band(
        `<div class="wrap hero__inner">
    ${eyebrow(c.home.eyebrow)}
    <h1>${esc(c.home.heading)}</h1>
    <p class="hero__sub">${esc(c.home.subheading)}</p>
    <div class="hero__intro">${paras(c.home.intro, root)}</div>
    <div class="actions actions--center">${actions(['resume', 'projects'], root)}</div>
    ${textLinks ? `<div class="hero__links">${textLinks}</div>` : ''}
  </div>`,
        { cls: 'hero' }
      ),
      band(`<div class="wrap">
    ${eyebrow(c.home.areasEyebrow)}
    <h2>${esc(c.home.areasHeading)}</h2>
    <div class="grid-2">
      ${c.home.areas.map((a) => `<article class="card card--area"><h3>${esc(a.title)}</h3><p>${inline(a.text, root)}</p></article>`).join('\n      ')}
    </div>
  </div>`),
      band(`<div class="wrap">
    ${splitSection(c.home.skillsHeading, `<ol class="ruled">${c.home.skills.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`)}
  </div>`),
      band(`<div class="wrap">
    ${eyebrow(c.home.featuredEyebrow)}
    <h2>${esc(c.home.featuredHeading)}</h2>
    <div class="grid-2">
      ${projects.filter((p) => p.featured).map((p) => projectCard(p, p.featuredSummary || p.summary, root)).join('\n')}
    </div>
    <p class="after-grid"><a class="link link--pad" href="${href(root, '/projects/')}">See all projects</a></p>
  </div>`),
      band(`<div class="wrap">
    ${splitSection(c.home.aboutHeading, `<div class="measure prose">${paras(c.home.about, root)}</div>`)}
  </div>`),
      ctaBand(c.home.cta, ['resume', 'email', 'linkedin'], root),
    ]);
  },
});

// Projects
page({
  path: '/projects/',
  title: c.projectsPage.pageTitle,
  description: c.projectsPage.metaDescription,
  body: (root) =>
    stack([
      pageHead(c.projectsPage, root),
      band(`<div class="wrap">
    <div class="grid-2">
      ${projects.map((p) => projectCard(p, p.summary, root)).join('\n')}
    </div>
  </div>`),
      ctaBand(c.projectsPage.cta, ['email', 'linkedin'], root, 'secondary'),
    ]),
});

// Case studies
for (const p of projects) {
  const shots = (p.screenshots || []).map((s) => ({ ...s, ok: publicFile(s.file, `Screenshot for "${p.title}"`) }));
  const links = (p.links || [])
    .map((l) =>
      missing(l.url)
        ? SHOW ? `<span class="btn btn--tbs" title="To be supplied in content.yaml">${esc(l.label)} <small>to be supplied</small></span>` : ''
        : `<a class="btn btn--secondary" href="${esc(l.url)}" rel="noopener">${esc(l.label)}</a>`
    )
    .filter(Boolean);
  const media = (root) =>
    shots
      .map((s) => {
        const cap = missing(s.caption) ? '' : `<figcaption>${esc(s.caption)}</figcaption>`;
        if (s.ok) return `<figure class="media"><img src="${root}${esc(s.ok)}" alt="${esc(s.alt)}" loading="lazy">${cap}</figure>`;
        return SHOW ? `<figure class="media media--tbs"><div class="media__empty">${esc(tbsLabel(s.file))}</div>${cap}</figure>` : '';
      })
      .filter(Boolean);

  page({
    path: `/projects/${p.slug}/`,
    title: p.pageTitle || `${p.title} | ${c.site.name}`,
    description: p.metaDescription || p.summary,
    body: (root) => {
      const frames = media(root);
      const hasMedia = links.length || frames.length;
      const closing = contentSections(p.closingSections, root);
      const mediaBlock = hasMedia
        ? `<div class="split-section media-block">
      <div class="media-block__text">
        <h2>${esc(p.mediaHeading || 'Screenshots')}</h2>
        ${missing(p.mediaNote) ? '' : `<p class="muted">${inline(p.mediaNote, root)}</p>`}
        ${links.length ? `<div class="actions">${links.join('\n')}</div>` : ''}
      </div>
      ${frames.length ? `<div class="media-list">${frames.join('\n')}</div>` : ''}
    </div>`
        : '';
      return (
        stack([
          band(
            `<div class="wrap">
    <p class="eyebrow"><a href="${href(root, '/projects/')}">Projects</a> / Case study</p>
    <h1>${esc(p.title)}</h1>
    ${chips(p.tags)}
    <div class="split">
      <div class="measure">${paras(p.intro, root, 'lede')}
        ${(p.metrics || []).length ? `<div class="metrics">${p.metrics.map((m) => `<div class="metric"><span class="metric__figure">${esc(m.figure)}</span><span class="metric__label">${esc(m.label)}</span></div>`).join('')}</div>` : ''}
      </div>
      ${(p.glance || []).length ? `<aside class="card glance" aria-label="At a glance"><h2 class="eyebrow">At a glance</h2><dl class="facts">${p.glance.map((g) => `<div><dt>${esc(g.label)}</dt><dd>${inline(g.value, root)}</dd></div>`).join('')}</dl></aside>` : ''}
    </div>
  </div>`,
            { cls: 'page-head page-head--case' }
          ),
          band(`<div class="wrap sections">${contentSections(p.sections, root)}</div>`),
          band(mediaBlock || closing ? `<div class="wrap sections">${mediaBlock}${closing}</div>` : ''),
          ctaBand(p.cta, ['email', 'linkedin'], root, 'secondary'),
        ]) +
        `\n<div class="band band--canvas band--back"><div class="wrap"><a class="link link--back link--pad" href="${href(root, '/projects/')}">Back to all projects</a></div></div>`
      );
    },
  });
}

// Experience & certifications
page({
  path: '/experience/',
  title: c.experiencePage.pageTitle,
  description: c.experiencePage.metaDescription,
  body: (root) => {
    const resume = action('resume', 'primary', root);
    const certs = (c.certifications || []).filter((x) => SHOW || !missing(x.name));
    return stack([
      pageHead(c.experiencePage, root, resume ? `<div class="actions">${resume}</div>` : ''),
      band(`<div class="wrap">
    <h2>${esc(c.experiencePage.experienceHeading)}</h2>
    <div class="rows">
      ${(c.experience || []).map((e) => `<article class="entry">
        <p class="entry__dates">${tbs(e.dates) ? slot(e.dates) : esc(e.dates)}</p>
        <div>
          <h3>${esc(e.role)}</h3>
          <p class="muted">${[e.org, e.location].filter((v) => !missing(v)).map(esc).join(' · ')}</p>
          ${bullets(e.bullets, root)}
        </div>
      </article>`).join('\n      ')}
    </div>
  </div>`),
      band(`<div class="wrap sections sections--plain">
    <div>
      <h2>${esc(c.experiencePage.educationHeading)}</h2>
      <div class="rows">
        ${(c.education || []).map((e) => `<article class="entry">
          <p class="entry__dates">${missing(e.detail) ? '' : esc(e.detail)}</p>
          <div><h3>${esc(e.degree)}</h3><p class="muted">${esc(e.school)}</p></div>
        </article>`).join('\n        ')}
      </div>
    </div>
    ${certs.length ? `<div>
      <h2>${esc(c.experiencePage.certificationsHeading)}</h2>
      <div class="rows">
        ${certs.map((x) => `<article class="entry">
          <p class="entry__dates">Earned ${missing(x.earned) ? slot(x.earned) : esc(x.earned)}</p>
          <div class="entry__cert">
            <h3>${missing(x.name) ? slot(x.name) : esc(x.name)}</h3>
            ${missing(x.verifyUrl) ? (SHOW ? `<span class="link link--tbs">Verify <small>to be supplied</small></span>` : '') : `<a class="link link--pad" href="${esc(x.verifyUrl)}" rel="noopener">Verify</a>`}
          </div>
        </article>`).join('\n        ')}
      </div>
    </div>` : ''}
  </div>`),
      ctaBand(c.experiencePage.cta, ['resume', 'linkedin'], root),
    ]);
  },
});

// Contact
const contactRows = [
  { label: 'Email', v: c.contact.email, url: (v) => `mailto:${v}`, text: (v) => v },
  { label: 'LinkedIn', v: c.contact.linkedin, url: (v) => v, text: stripUrl, ext: true },
  { label: 'GitHub', v: c.contact.github, url: (v) => v, text: stripUrl, ext: true },
  { label: 'Phone', v: c.contact.phone, url: (v) => `tel:${String(v).replace(/[^+\d]/g, '')}`, text: (v) => v },
];

page({
  path: '/contact/',
  title: c.contactPage.pageTitle,
  description: c.contactPage.metaDescription,
  body: (root) => {
    const rows = contactRows.filter((r) => SHOW || !missing(r.v));
    const resume = action('resume', 'primary', root);
    return stack([
      pageHead(c.contactPage, root),
      band(rows.length ? `<div class="wrap">
    <h2>${esc(c.contactPage.waysHeading)}</h2>
    <dl class="contact-list">
      ${rows.map((r) => `<div><dt>${r.label}</dt><dd>${missing(r.v) ? slot(r.v) : `<a class="link" href="${esc(r.url(r.v))}"${r.ext ? ' rel="noopener"' : ''}>${esc(r.text(r.v))}</a>`}</dd></div>`).join('\n      ')}
    </dl>
  </div>` : ''),
      band(`<div class="wrap grid-2 grid-2--plain">
    ${resume ? `<div>
      <h2>${esc(c.contactPage.resumeHeading)}</h2>
      <p class="muted">${esc(c.contactPage.resumeText)}</p>
      <div class="actions">${resume}</div>
    </div>` : ''}
    <div>
      <h2>${esc(c.contactPage.locationHeading)}</h2>
      <p class="muted">${esc(c.contactPage.locationText)}</p>
    </div>
  </div>`),
    ]);
  },
});

console.log(`Built ${pages.length} pages into ${DIST}`);
warnings.forEach((w) => console.log('  ! ' + w));
