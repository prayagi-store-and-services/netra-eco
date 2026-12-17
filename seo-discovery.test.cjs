// Free, offline SEO regression checks. Run with: node seo-discovery.test.cjs
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('index.html', 'utf8');
const base = 'https://prayagi-store-and-services.github.io/netra-eco/';
assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
assert(html.includes(`<link rel="canonical" href="${base}">`));
assert(html.includes('itemtype="https://schema.org/WebSite"'));
assert(html.includes('itemtype="https://schema.org/Organization"'));
const directory = html.match(/<section id="about-netra"[\s\S]*?<\/section>/)?.[0];
assert(directory, 'A visible static directory is required, not a JS-only catalogue');
assert(!directory.includes('<script'));
assert(!directory.includes('<noscript'));
assert(directory.includes('itemprop="name">Netra Ecosystem'));
assert(directory.includes('Future plans are separate from current apps'));
assert(!/<meta[^>]+name="robots"[^>]+noindex/i.test(html));
assert(!/\b(?:\+?91[- ]?)?[6-9]\d{9}\b/.test(directory), 'No public mobile number in the new directory');
const llms = fs.readFileSync('llms.txt', 'utf8');
assert(llms.includes('not a guarantee of search indexing'));
assert(!llms.includes('no account, no ads'));
const projects = JSON.parse(fs.readFileSync('projects.json', 'utf8')).projects;
for (const p of projects) {
  assert(directory.includes(`href="app/${p.code}/"`), `Missing static app link: ${p.code}`);
  assert(llms.includes(`${base}app/${p.code}/`), `Missing plain-text app link: ${p.code}`);
  assert(fs.existsSync(`app/${p.code}/index.html`), `Broken local app target: ${p.code}`);
}
console.log(`PASS primary canonical, visible brand microdata and ${projects.length} static app links`);

// Guardian-only release listing must stay pinned to the owner-approved 1.0.3 release (Q31=1, 15 Dec 2026).
const guardian = projects.find(p => p.id === 'netra-battery-guardian');
assert(guardian && guardian.code === 'guardian');
assert.equal(guardian.package, 'com.aistudio.netrabattery.kxmzqr');
assert.equal(guardian.download, 'https://github.com/prayagideepak-collab/Netra-Battery-Guardian/releases/download/v1.0.3/Guardian-v1.0.3.apk');
const guardianRelease = JSON.parse(fs.readFileSync('guardian-release.json', 'utf8'));
assert.equal(guardianRelease.tag, 'v1.0.3');
assert.equal(guardianRelease.size, 13452725);
assert.equal(guardianRelease.sha256, '1ad7431129b86428397a15c5a33f501981ef6d36c81a3d8a971b944c3c118618');
assert.equal(guardianRelease.download, guardian.download);
assert(fs.readFileSync('sitemap.xml', 'utf8').includes(base + 'app/guardian/'));
assert(fs.readFileSync('app/guardian/index.html', 'utf8').includes(guardian.download));

assert.equal(guardianRelease.publishedAt, '2026-11-19T18:24:31Z');
assert(fs.readFileSync('netra-site.js', 'utf8').includes('published_at:x.publishedAt||null'));

assert.equal(guardian.repo, 'prayagideepak-collab/Netra-Battery-Guardian');
assert(html.includes('if((!p.repo||p.id==="netra-battery-guardian")&&p.latestJson)'));
assert(fs.readFileSync('app/guardian/index.html','utf8').includes('data-repo=""'));
assert(fs.readFileSync('netra-site.js','utf8').includes('if((!p.repo||p.id==="netra-battery-guardian")&&p.latestJson)'));

// Owner Q52: released catalog only, with roadmap/countdown still available.
const catalogRender = html.slice(html.indexOf('var allApps='), html.indexOf('var raNav='));
assert(catalogRender.includes('(d.projects||[])'));
assert(!catalogRender.includes('d.upcoming'));
assert(!catalogRender.includes('renderSoon('));
assert(!catalogRender.includes('coming-soon-apps'));
assert(!html.includes('src="docs/videos/coming-'));
assert(html.includes('<script src="roadmap.js"></script>'));
assert(html.includes('Future plans are separate from current apps'));

// Audio stories section and page (Pocket FM series by the developer).
const stories = fs.readFileSync('stories/index.html', 'utf8');
assert(stories.includes(`<link rel="canonical" href="${base}stories/">`));
assert(html.includes('href="stories/"') && /<section id="stories"/.test(html));
assert(fs.readFileSync('sitemap.xml', 'utf8').includes(base + 'stories/'));
assert(llms.includes(base + 'stories/'));
const ld = JSON.parse(stories.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const series = ld['@graph'].filter(n => n['@type'] === 'CreativeWorkSeries');
assert.equal(series.length, 3);
for (const s of series) {
  assert(s.url.startsWith('https://pocketfm.com/show/'));
  assert(stories.includes(`href="${s.url}"`), 'Visible link matches structured data: ' + s.name);
  assert(stories.includes(s.name), 'Visible name matches structured data: ' + s.name);
}
assert(!/\b(?:\+?91[- ]?)?[6-9]\d{9}\b/.test(stories), 'No mobile number on the stories page');
assert(!/<meta[^>]+name="robots"[^>]+noindex/i.test(stories));
console.log('PASS audio stories page, JSON-LD matches visible content, sitemap and llms.txt entries');
