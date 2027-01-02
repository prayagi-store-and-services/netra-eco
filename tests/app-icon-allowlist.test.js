// The app page icon is read from the site's own catalog (projects.json) by app code, never from a
// markup attribute, and it still passes the allowlist: only a path on this site or this site's own
// Pages host is loaded. A missing or refused icon leaves the initials already in the markup.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');

const src = fs.readFileSync('app/app.js', 'utf8');

function extract(name) {
  const m = src.match(new RegExp('function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}'));
  assert(m, name + '() missing from app/app.js');
  return m[0];
}

// iconFromCatalog() calls safeIconUrl(), so both are evaluated in one context.
const { safeIconUrl, iconFromCatalog } = vm.runInNewContext(
  extract('safeIconUrl') + '\n' + extract('iconFromCatalog') + '\n({ safeIconUrl: safeIconUrl, iconFromCatalog: iconFromCatalog });',
  {}
);

const allowed = [
  'https://prayagi-store-and-services.github.io/-Battery-Sentinel-Pro-Netra/icon.svg',
  'https://prayagi-store-and-services.github.io/KBC/icon.svg',
  'https://prayagi-store-and-services.github.io/netra-eco/logo.svg',
  '../../assets/icons/icon-180.png',
  '/assets/icons/icon-180.png',
];
for (const value of allowed) assert.equal(safeIconUrl(value), value, 'an allowed icon must load: ' + value);

const refused = [
  'https://evil.example/icon.svg',
  'http://prayagi-store-and-services.github.io/netra-hub/icon.svg',
  '//evil.example/icon.svg',
  'javascript:alert(1)',
  'data:image/svg+xml;base64,PHN2Zz4=',
  'https://prayagi-store-and-services.github.io.evil.example/icon.svg',
  '/assets/icons/icon 180.png',
  '\\\\evil.example/icon.svg',
  '',
  null,
  undefined,
];
for (const value of refused) assert.equal(safeIconUrl(value), '', 'an icon outside this site must be refused: ' + String(value));

// Catalog lookup: by app code, allowlisted, and empty when anything is missing.
const catalog = JSON.parse(fs.readFileSync('projects.json', 'utf8'));
for (const project of catalog.projects) {
  const resolved = iconFromCatalog(catalog, project.code);
  if (project.icon) assert.equal(resolved, project.icon, 'a catalog icon must resolve for ' + project.code);
  else assert.equal(resolved, '', 'an app without a catalog icon resolves to nothing: ' + project.code);
}
assert.equal(iconFromCatalog(catalog, 'no-such-app'), '', 'an unknown app has no icon');
assert.equal(iconFromCatalog(null, 'bspn'), '', 'a missing catalog has no icon');
assert.equal(iconFromCatalog({}, 'bspn'), '', 'a malformed catalog has no icon');
assert.equal(
  iconFromCatalog({ projects: [{ code: 'x', icon: 'https://evil.example/i.svg' }] }, 'x'),
  '',
  'a catalog icon on another host is refused'
);

// The markup no longer carries an icon URL, so no page can hand one to the script.
for (const entry of fs.readdirSync('app', { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const page = 'app/' + entry.name + '/index.html';
  if (!fs.existsSync(page)) continue;
  const html = fs.readFileSync(page, 'utf8');
  assert(!/data-icon=/.test(html), 'the page must not carry an icon URL in markup: ' + page);
  assert(/class="app-icon-fb"/.test(html), 'the initials fallback must stay in the markup: ' + page);
}

// The script reads the catalog, not the markup.
assert(/projects\.json/.test(src), 'app.js must read the site catalog for the icon');
assert(!/data-icon/.test(src), 'app.js must not read an icon URL from markup');

console.log('icon allowlist PASS: catalog icons kept, other hosts and schemes refused, initials fallback kept');
