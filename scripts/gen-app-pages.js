/* Writes app/<code>/index.html for every app in projects.json. Run: node scripts/gen-app-pages.js
   `node scripts/gen-app-pages.js --check` fails if any page is missing or out of date. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'projects.json'), 'utf8'));
const analysis = JSON.parse(fs.readFileSync(path.join(root, 'data', 'apk-analysis.json'), 'utf8')).apps;
const meanings = JSON.parse(fs.readFileSync(path.join(root, 'data', 'permission-meanings.json'), 'utf8')).permissions;
const SITE = 'https://prayagi-store-and-services.github.io/netra-eco';
/* Structured data for one app page. Every value comes from data/apk-analysis.json
   (read out of the release APK) and data/permission-meanings.json, so the JSON-LD
   says exactly what the page shows. No scan is claimed: it stays NOT SCANNED. */
function structuredData(p) {
  const app = analysis[p.code];
  if (!app) return '';
  const a = app.analysis;
  const props = [
    ['Package', a.package],
    ['Version code', String(a.versionCode)],
    ['APK SHA-256', a.sha256],
    ['Minimum Android', 'Android ' + a.minSdk],
    ['Debug build', a.debuggable ? 'Yes' : 'No'],
    ['Backup allowed', a.allowBackup ? 'Yes' : 'No'],
    ['Components open to other apps', String(a.exportedComponents)],
    ['Malware or code scan', 'NOT SCANNED'],
    ['Published release', app.tag],
  ].map(([name, value]) => ({ '@type': 'PropertyValue', name, value }));
  if (app.digestMatchesRelease === false) {
    props.push({ '@type': 'PropertyValue', name: 'Hosted file matches published release', value: 'No - the file on this site is version ' + a.versionName });
  }
  for (const perm of a.permissions) {
    const e = meanings[perm];
    props.push({ '@type': 'PropertyValue', propertyID: perm, name: e ? e.title : perm, value: e ? e.meaning : 'No plain-language entry yet.' });
  }
  const data = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: app.name,
    url: SITE + '/app/' + p.code + '/',
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Android ' + a.minSdk + '+',
    softwareVersion: a.versionName,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    additionalProperty: props,
  };
  if (app.releaseUrl && app.digestMatchesRelease !== false) data.downloadUrl = app.releaseUrl;
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return '<script type="application/ld+json" name="netra:structured-data">' + json + '</script>';
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function initials(name) {
  const clean = String(name || 'N').replace(/^Netra\s+/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (!parts.length) return 'NE';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
function page(p) {
  const hub = p.repo === "prayagi-store-and-services/netra-hub";
  const notice = "Includes official IMD subdivision / NDMA CAP reports matched on the phone. Green reports stay silent; verified Yellow, Orange and Red IMD warnings can notify and speak. Checks are about 30 minutes, subject to Android delays, not every forecast or district nowcast. Beta/testing, not an emergency-service replacement; physical-phone delivery unverified. Hub does not download or install APKs. Updates are handled through Netra Ecosystem only. Older builds are not offered.";
  const metaDesc = hub ? "Netra Human Safety. Exact release verification before download; updates through Netra Ecosystem only." : `Download ${esc(p.name)} from the Netra Ecosystem. ${esc(p.summary)}`;
  const reqAndroid = p.minAndroid ? `Android ${esc(p.minAndroid)}+` : 'Android';
  return `<!doctype html>
<html lang="en">
<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; object-src 'none'; script-src 'self' https://www.googletagmanager.com https://www.clarity.ms https://scripts.clarity.ms; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https://api.github.com https://firestore.googleapis.com https://*.google-analytics.com https://clarity.ms https://*.clarity.ms; frame-src 'none'; media-src 'none'; form-action 'none'; upgrade-insecure-requests"><meta name="referrer" content="strict-origin-when-cross-origin"><script src="../../framebust.js"></script><script src="../../netra-theme.js"></script><script src="../../counter.js"></script><script src="https://prayagi-store-and-services.github.io/netra-eco/geoblock.js"></script>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.name)} - Netra Ecosystem</title>
<meta name="description" content="${metaDesc}">
<link rel="icon" type="image/svg+xml" href="../../logo.svg">
<link rel="icon" type="image/png" sizes="32x32" href="../../assets/icons/icon-32.png">
<link rel="apple-touch-icon" sizes="180x180" href="../../assets/icons/icon-180.png">
<link rel="manifest" href="../../site.webmanifest">
<link rel="stylesheet" href="../app.css">
${structuredData(p)}
</head>
<body>
<header class="top">
  <div class="top-inner">
    <a class="brand" href="../../"><img src="../../logo.svg" alt="Netra Ecosystem logo"><span>Netra Ecosystem</span></a>
    <nav class="top-nav" aria-label="Site navigation">
      <a href="../../#released-apps">All apps</a>
      <a href="../../#roadmap">Roadmap</a>
      <a href="../../legal/">Legal</a>
    </nav>
    <button type="button" class="theme-btn" data-theme-toggle aria-label="Switch color theme"><span data-theme-label>Light</span></button>
  </div>
</header>
<main id="app" data-code="${esc(p.code)}" data-repo="${esc(p.id === 'netra-battery-guardian' ? '' : (p.repo || ''))}" data-name="${esc(p.name)}" data-icon="${esc(p.icon || '')}"${p.download ? ` data-download="${esc(p.download)}"` : ''}${p.download && p.latestJson ? ` data-latest="${esc(p.latestJson)}"` : ''}>
  <p class="back"><a href="../../">&larr; Back to Netra Ecosystem</a></p>
  <article class="app-hero">
    <div class="app-hero-head">
      <div class="app-icon"><span class="app-icon-fb" aria-hidden="true">${esc(initials(p.name))}</span></div>
      <div class="app-title-block">
        <h1>${esc(p.name)}</h1>
        <p class="type">${esc(p.type || '')}${p.minAndroid ? ` &middot; Android ${esc(p.minAndroid)}+` : ''}</p>
      </div>
    </div>
    <p class="app-summary">${esc(p.summary)}</p>
    ${hub ? `<aside role="note" class="hub-note"><p>${esc(notice)}</p></aside>
    <div class="action-row"><p><a id="dl" class="btn" aria-disabled="true">Download temporarily paused</a></p>` : `<div class="action-row"><p><a id="dl" class="btn" href="${p.download ? esc(p.download) : `https://github.com/${esc(p.repo)}/releases/latest/download/app-release.apk`}">Download APK</a></p>`}
      <p id="open" hidden><a class="btn btn2" href="intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${esc(p.package)};S.browser_fallback_url=${encodeURIComponent('https://prayagi-store-and-services.github.io/netra-eco/app/' + p.code + '/')};end">Open app (if installed)</a></p>
    </div>
    <div class="meta-box">
      <p id="meta">Loading the latest version...</p>
      <button type="button" id="copy-sha" class="copy-btn" hidden>Copy SHA-256</button>
    </div>
    <p id="count" class="sub"></p>
    <div class="specs-grid">
      <div class="spec-item"><span class="spec-label">Package ID</span><span class="spec-val">${esc(p.package)}</span></div>
      <div class="spec-item"><span class="spec-label">Platform</span><span class="spec-val">${reqAndroid}</span></div>
      <div class="spec-item"><span class="spec-label">Price</span><span class="spec-val">Free, no ads</span></div>
      <div class="spec-item"><span class="spec-label">Updates</span><span class="spec-val">Netra Ecosystem</span></div>
    </div>
  </article>
  ${Array.isArray(p.releaseInfo) ? `<section aria-labelledby="release-notes"><h2 id="release-notes">Release information</h2>${p.releaseInfo.map(line => `<p>${esc(line)}</p>`).join("\n")}</section>` : ""}
  <section aria-label="Install guidance">
    <h2>Before installing</h2>
    ${p.minAndroid ? `<p class="sub">Requires Android ${esc(p.minAndroid)} or newer. You can check your Android version under Settings &gt; About phone before downloading. The download is only an APK file: whether your phone can run it, and the decision to install it, remain your responsibility.</p>` : ""}
    ${hub ? `<p class="sub">Beta/testing only. Updates are handled through Netra Ecosystem.</p>` : `<p class="sub">Android only. On an Android phone the Open app button launches the app if it is installed; if Android cannot find it, you stay on this page to download it. Allow installs from your browser once if Android asks. Downloads started from this page are counted anonymously (no cookies, no personal data).</p>`}
    ${p.site ? `<p><a href="${esc(p.site)}">About ${esc(p.name)}</a></p>` : ''}
    <p class="sub">Legal: ${p.privacy ? `<a href="${esc(p.privacy)}">Privacy policy</a> &middot; ` : ''}${p.permissionsPage ? `<a href="${esc(p.permissionsPage)}">Permissions and data</a> &middot; ` : ''}<a href="../../legal/data-safety.html#${esc(p.code)}">Data safety</a> &middot; <a href="../../legal/">All legal documents</a></p>
  </section>
  <section aria-labelledby="switcher-heading">
    <h2 id="switcher-heading">More Netra apps</h2>
    <div id="app-switcher"><p class="sub">Loading app list...</p></div>
  </section>
</main>
<footer class="site-foot">Netra Ecosystem · Netra by Prayagi Team · <a href="../../">Home</a> · <a href="../../legal/">Legal &amp; data</a></footer>
<script src="../../netra-gh.js"></script>${p.code === 'eco' ? '<script src="../release-record.js"></script>' : ''}<script src="../app.js"></script><script src="../../analytics.js?v=20261103-privacyfix" defer></script>
</body>
</html>
`;
}
const check = process.argv.includes('--check');
const codes = new Set(); let bad = 0;
for (const p of catalog.projects) {
  if (!/^[a-z0-9]{2,12}$/.test(p.code || '')) throw new Error('bad or missing code for ' + p.id);
  if (codes.has(p.code)) throw new Error('duplicate code ' + p.code); codes.add(p.code);
  const file = path.join(root, 'app', p.code, 'index.html'), html = page(p);
  if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== html) { console.error('out of date: ' + file); bad++; } }
  else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, html); }
}
if (check) { if (bad) process.exit(1); console.log('app pages up to date: ' + codes.size); }
else console.log('wrote ' + codes.size + ' app pages');
