// The dev server serves site files only. Source, tests, scripts, docs and config files must never
// go out over its port, and requiring the module must not start a listener.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { blockedReason, createApp, STATIC_EXTENSIONS } = require('../server.js');

const blocked = [
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/bun.lock',
  '/.gitignore',
  '/.git/config',
  '/.github/workflows/validate.yml',
  '/node_modules/express/index.js',
  '/tests/release-record.test.js',
  '/tests/analytics-consent.test.cjs',
  '/scripts/apk-analyze.py',
  '/scripts/site-monitor.sh',
  '/docs/anything.md',
  '/README.md',
  '/CONTRIBUTING.md',
  '/SECURITY.md',
  '/weekly-security.md',
  '/firestore.rules',
  '/firestore.rules.proposed',
  '/secrets.env',
  '/.env',
  '/data/some-list.yml',
  '/data/backup.log',
  '/../etc/passwd',
  '/data/../../server.js',
  '/data/%2e%2e/server.js',
  '/%00index.html',
];
for (const reqPath of blocked) {
  assert(blockedReason(reqPath), 'must not be served: ' + reqPath);
}

const allowed = [
  '/',
  '/index.html',
  '/security.html',
  '/contact.html',
  '/legal/privacy-hub.html',
  '/app/bspn/',
  '/app/bspn',
  '/app/app.js',
  '/site.css',
  '/data/apk-analysis.json',
  '/data/download-integrity.json',
  '/projects.json',
  '/feed.xml',
  '/sitemap.xml',
  '/robots.txt',
  '/llms.txt',
  '/security.txt',
  '/site.webmanifest',
  '/assets/icons/icon-180.png',
  '/assets/fonts/rozha-one-latin.woff2',
  '/downloads/netra-charge/app-release.apk',
  '/media/video.mp4',
];
for (const reqPath of allowed) {
  assert.equal(blockedReason(reqPath), null, 'must stay served: ' + reqPath);
}

// Every file the site actually references from its pages still passes the filter.
const html = fs.readdirSync('.', { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
  .map((entry) => fs.readFileSync(entry.name, 'utf8'))
  .join('\n');
for (const match of html.matchAll(/(?:href|src)="([^"#?]+\.(?:js|css|svg|png|xml|webmanifest|txt))"/g)) {
  const ref = match[1];
  if (/^https?:/i.test(ref)) continue;
  assert.equal(blockedReason(ref.startsWith('/') ? ref : '/' + ref), null, 'page asset must stay served: ' + ref);
}

// Requiring the module must not open a port; the exported app is an express handler.
assert.equal(typeof createApp(), 'function', 'createApp() must return an express app');
assert(STATIC_EXTENSIONS.has('.html') && STATIC_EXTENSIONS.has('.apk') && !STATIC_EXTENSIONS.has('.md'),
  'the extension allowlist must carry the site files and not source documents');

console.log('dev server allowlist PASS:', blocked.length, 'paths refused,', allowed.length, 'site paths served');
