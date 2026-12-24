const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
execFileSync('node', ['scripts/gen-app-pages.js', '--check'], { stdio: 'inherit' });
// A script tag may carry src, or hold JSON-LD data, but it must never run an
// inline body: the app pages ship without script-src 'unsafe-inline'.
// Scanned with plain string searches so no HTML is ever parsed by a regex.
const isJsonLd = attrs => attrs.toLowerCase().includes('application/ld+json');
const hasSrc = attrs => /\bsrc\s*=/i.test(attrs);
function inlineScriptBodies(html) {
  const lower = html.toLowerCase();
  const found = [];
  let at = lower.indexOf('<script');
  while (at !== -1) {
    const openEnd = lower.indexOf('>', at);
    if (openEnd === -1) break;
    const attrs = html.slice(at + '<script'.length, openEnd);
    const closeAt = lower.indexOf('</script', openEnd);
    const body = closeAt === -1 ? '' : html.slice(openEnd + 1, closeAt);
    if (!hasSrc(attrs) && !isJsonLd(attrs) && body.trim() !== '') found.push(body.trim().slice(0, 40));
    at = closeAt === -1 ? -1 : lower.indexOf('<script', closeAt);
  }
  return found;
}
assert.equal(inlineScriptBodies('<SCRIPT>window.x=1</SCRIPT>').length, 1);
assert.equal(inlineScriptBodies('<ScRiPt type="text/javascript"> window.x=1</ScRiPt>').length, 1);
assert.equal(inlineScriptBodies('<script src="app.js"></script>').length, 0);
assert.equal(inlineScriptBodies('<script type="application/ld+json">{"a":1}</script>').length, 0);
assert.equal(inlineScriptBodies('<script type="application/ld+json">{}</script><script>window.x=1</script>').length, 1);
const cat = JSON.parse(fs.readFileSync('projects.json', 'utf8'));
for (const p of cat.projects) {
  const html = fs.readFileSync('app/' + p.code + '/index.html', 'utf8');
  assert(html.includes('data-code="' + p.code + '"'));
  assert.equal(inlineScriptBodies(html).length, 0, 'no inline script body in app/' + p.code);
  assert(html.includes("connect-src 'self' https://api.github.com https://firestore.googleapis.com https://*.google-analytics.com https://clarity.ms https://*.clarity.ms;"));
}
const js = fs.readFileSync('app/app.js', 'utf8');
new (require('node:vm').Script)(js);
const home = fs.readFileSync('index.html', 'utf8');
assert(home.includes('<script src="home-links.js"></script>'), 'home cards script is loaded');
const hl = fs.readFileSync('home-links.js', 'utf8');
new (require('node:vm').Script)(hl);
assert(hl.includes('links.push') && hl.includes('"app/" + code + "/"') && hl.includes('NetraCounter.get("dl-"'));
for (const p of cat.projects) assert(/^[a-z0-9]{2,12}$/.test(p.code), 'code for ' + p.id);
console.log('app deep-link tests PASS:', cat.projects.map(p => p.code).join(','));
