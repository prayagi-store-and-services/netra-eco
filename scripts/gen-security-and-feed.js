const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'projects.json'), 'utf8'));
const analysisData = JSON.parse(fs.readFileSync(path.join(root, 'data', 'apk-analysis.json'), 'utf8')).apps;
const SITE = 'https://prayagi-store-and-services.github.io/netra-eco';

function esc(s) { return String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// Generate Security Trust Dashboard /security.html
function generateSecurityDashboard() {
  const appsHtml = catalog.projects.map(p => {
    const a = analysisData[p.code] || {};
    const an = a.analysis || {};
    const isVerified = a.digestMatchesRelease !== false;
    const minSdk = an.minSdk || 24;
    const minAndroidLabel = minSdk >= 26 ? 'Android 8.0+' : (minSdk >= 24 ? 'Android 7.0+' : 'Android 5.0+');
    const riskLevel = (an.debuggable || an.exportedComponents > 8) ? 'Medium Risk' : 'Low Risk';
    const riskVal = riskLevel === 'Low Risk' ? 1 : 2;
    const riskClass = riskLevel === 'Low Risk' ? 'risk-low' : 'risk-med';
    return `
      <article class="security-card" data-code="${esc(p.code)}" data-min-sdk="${minSdk}" data-risk-val="${riskVal}" data-risk="${riskLevel.toLowerCase().replace(/\s+/g, '-')}">
        <div class="security-card-header">
          <div>
            <h3><a href="app/${esc(p.code)}/">${esc(p.name)}</a></h3>
            <p class="sub">Package: <code>${esc(an.package || p.package || 'N/A')}</code> &middot; Version ${esc(an.versionName || p.version || 'v1.0')}</p>
          </div>
          <span class="badge ${riskClass}">${riskLevel}</span>
        </div>
        <div class="security-meta-grid">
          <div><strong>Integrity:</strong> <span style="color:${isVerified ? 'var(--accent)' : '#f59e0b'}">${isVerified ? 'Verified SHA-256' : 'Mismatch Warning'}</span></div>
          <div><strong>Min Android:</strong> ${minAndroidLabel} (SDK ${minSdk})</div>
          <div><strong>APK Size:</strong> ${an.size ? (an.size / 1048576).toFixed(1) + ' MB' : 'N/A'}</div>
          <div><strong>Debug Build:</strong> ${an.debuggable ? 'Yes (Warning)' : 'No (Production)'}</div>
          <div><strong>Backup Allowed:</strong> ${an.allowBackup ? 'Yes' : 'No'}</div>
          <div><strong>Exported Components:</strong> ${an.exportedComponents ?? 'N/A'}</div>
          <div><strong>Permissions:</strong> ${Array.isArray(an.permissions) ? an.permissions.length + ' declared' : 'N/A'}</div>
          <div><strong>Malware Scan:</strong> ${esc(an.malwareScan || 'NOT SCANNED')}</div>
        </div>
        ${an.sha256 ? `<div class="sha-box">SHA-256: <code>${esc(an.sha256)}</code></div>` : ''}
        <div class="card-actions" style="margin-top:12px;">
          <a class="btn" href="app/${esc(p.code)}/">View details &amp; permissions</a>
          ${a.releaseUrl ? `<a class="btn btn2" href="${esc(a.releaseUrl)}" target="_blank" rel="noopener">GitHub Release</a>` : ''}
        </div>
      </article>
    `;
  }).join('');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; object-src 'none'; script-src 'self' https://www.googletagmanager.com https://www.clarity.ms https://scripts.clarity.ms; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https://api.github.com https://firestore.googleapis.com https://*.google-analytics.com https://clarity.ms https://*.clarity.ms; frame-src 'none'; media-src 'none'; form-action 'none'; upgrade-insecure-requests">
<meta name="referrer" content="strict-origin-when-cross-origin">
<script src="framebust.js"></script><script src="netra-theme.js"></script><script src="counter.js"></script><script src="https://prayagi-store-and-services.github.io/netra-eco/geoblock.js"></script>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Security Trust Dashboard - Netra Ecosystem</title>
<meta name="description" content="Automated cryptographic checksum verification, APK manifest static analysis, package integrity, and risk comparison for all Netra Ecosystem apps.">
<link rel="icon" type="image/svg+xml" href="logo.svg">
<link rel="stylesheet" href="site.css">
<style>
.security-hero{padding:32px 0 20px}
.security-filters{display:flex;flex-wrap:wrap;gap:12px;margin:20px 0;align-items:center}
.security-filters select, .security-filters input{padding:10px 14px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--text);font:inherit}
.security-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;margin-top:20px}
.security-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px;display:flex;flex-direction:column;gap:12px}
.security-card-header{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.security-card h3{margin:0 0 4px;font-size:1.2rem;font-family:'Rozha One',serif}
.security-meta-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px 14px;font-size:0.86rem;color:var(--mute)}
.security-meta-grid strong{color:var(--text)}
.sha-box{background:var(--bg-subtle);padding:8px 10px;border-radius:6px;font-family:monospace;font-size:0.75rem;word-break:break-all;color:var(--mute)}
.badge{padding:4px 8px;border-radius:6px;font-size:0.75rem;font-weight:700;text-transform:uppercase}
.risk-low{background:rgba(16,185,129,0.15);color:#10b981}
.risk-med{background:rgba(245,158,11,0.15);color:#f59e0b}
</style>
</head>
<body>
<header class="top">
  <div class="top-inner">
    <a class="brand" href="./"><img src="logo.svg" alt="Netra Ecosystem logo"><span>Netra Ecosystem</span></a>
    <nav class="top-nav" aria-label="Site navigation">
      <a href="./">Home</a>
      <a href="./#released-apps">All apps</a>
      <a href="./#roadmap">Roadmap</a>
      <a href="feed.xml">RSS Feed</a>
      <a href="legal/">Legal</a>
    </nav>
    <button type="button" class="theme-btn" data-theme-toggle aria-label="Switch color theme"><span data-theme-label>Light</span></button>
  </div>
</header>
<main>
  <div class="security-hero">
    <p class="back"><a href="./">&larr; Back to Netra Ecosystem</a></p>
    <h1>Security Trust Dashboard</h1>
    <p class="sub">Automated cryptographic checksum verification, APK manifest static analysis, package integrity, and risk comparison across all 9 Netra Ecosystem applications.</p>
    <div class="security-filters">
      <input type="text" id="sec-search" placeholder="Search apps or package ID..." aria-label="Search apps">
      <select id="sec-risk-filter" aria-label="Filter by risk level">
        <option value="all">All risk levels</option>
        <option value="low-risk">Low risk</option>
        <option value="medium-risk">Medium risk</option>
      </select>
      <select id="sec-sdk-filter" aria-label="Filter by minimum Android">
        <option value="all">All Android versions</option>
        <option value="26">Android 8.0+ (SDK 26+)</option>
        <option value="24">Android 7.0+ (SDK 24+)</option>
      </select>
      <select id="sec-sort" aria-label="Sort apps">
        <option value="name">Sort: Name (A-Z)</option>
        <option value="risk-asc">Sort: Risk (Low to High)</option>
        <option value="risk-desc">Sort: Risk (High to Low)</option>
        <option value="sdk-desc">Sort: Android SDK (Newest first)</option>
        <option value="sdk-asc">Sort: Android SDK (Oldest first)</option>
      </select>
    </div>
  </div>
  <section class="security-grid" id="sec-grid">
    ${appsHtml}
  </section>
  <section style="margin-top:32px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:24px;">
    <h2>Changelog Subscriber Feed &amp; RSS</h2>
    <p class="sub">Subscribe to automated release changelogs and security update notifications via RSS or direct feed URL.</p>
    <p style="margin-top:12px;"><a class="btn" href="feed.xml" target="_blank" rel="noopener">Download RSS 2.0 Feed (feed.xml)</a></p>
  </section>
</main>
<footer class="site-foot">Netra Ecosystem · Netra by Prayagi Team · <a href="./">Home</a> · <a href="feed.xml">RSS Feed</a> · <a href="legal/">Legal</a></footer>
<script>
(function(){
  var search = document.getElementById('sec-search');
  var riskFilter = document.getElementById('sec-risk-filter');
  var sdkFilter = document.getElementById('sec-sdk-filter');
  var sortSelect = document.getElementById('sec-sort');
  var grid = document.getElementById('sec-grid');

  function filterAndSortCards() {
    var q = (search.value || '').toLowerCase();
    var r = riskFilter.value;
    var s = sdkFilter.value;
    var sortVal = sortSelect.value;
    var cards = Array.from(grid.querySelectorAll('.security-card'));

    cards.forEach(function(card) {
      var text = card.textContent.toLowerCase();
      var risk = card.getAttribute('data-risk');
      var sdk = card.getAttribute('data-min-sdk');
      var matchQ = !q || text.indexOf(q) >= 0;
      var matchR = r === 'all' || risk === r;
      var matchS = s === 'all' || parseInt(sdk, 10) >= parseInt(s, 10);
      card.hidden = !(matchQ && matchR && matchS);
    });

    cards.sort(function(a, b) {
      if (sortVal === 'risk-asc') {
        return parseInt(a.getAttribute('data-risk-val'), 10) - parseInt(b.getAttribute('data-risk-val'), 10);
      }
      if (sortVal === 'risk-desc') {
        return parseInt(b.getAttribute('data-risk-val'), 10) - parseInt(a.getAttribute('data-risk-val'), 10);
      }
      if (sortVal === 'sdk-asc') {
        return parseInt(a.getAttribute('data-min-sdk'), 10) - parseInt(b.getAttribute('data-min-sdk'), 10);
      }
      if (sortVal === 'sdk-desc') {
        return parseInt(b.getAttribute('data-min-sdk'), 10) - parseInt(a.getAttribute('data-min-sdk'), 10);
      }
      return a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent);
    });

    cards.forEach(function(card) {
      grid.appendChild(card);
    });
  }
  if (search) search.addEventListener('input', filterAndSortCards);
  if (riskFilter) riskFilter.addEventListener('change', filterAndSortCards);
  if (sdkFilter) sdkFilter.addEventListener('change', filterAndSortCards);
  if (sortSelect) sortSelect.addEventListener('change', filterAndSortCards);
})();
</script>
<script src="analytics.js?v=20261103-privacyfix" defer></script>
</body>
</html>`;

  fs.writeFileSync(path.join(root, 'security.html'), html);
  console.log('Wrote /security.html');
}

// Generate RSS 2.0 Feed /feed.xml
function generateRssFeed() {
  const items = catalog.projects.map(p => {
    const a = analysisData[p.code] || {};
    const an = a.analysis || {};
    const pubDate = new Date().toUTCString();
    return `    <item>
      <title>${esc(p.name)} (${esc(an.versionName || 'v1.0')}) Released</title>
      <link>${SITE}/app/${esc(p.code)}/</link>
      <guid>${SITE}/app/${esc(p.code)}/</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${esc(p.summary)} Package: ${esc(an.package || p.package)}. SHA-256: ${esc(an.sha256 || 'N/A')}.</description>
    </item>`;
  }).join('\n');

  const rss = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0">
<channel>
    <title>Netra Ecosystem Releases &amp; Security Advisories</title>
    <link>${SITE}/</link>
    <description>Official release announcements, APK integrity SHA-256 checksums, and security audit reports for Netra Ecosystem applications.</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
</channel>
</rss>`;

  fs.writeFileSync(path.join(root, 'feed.xml'), rss);
  console.log('Wrote /feed.xml');
}

generateSecurityDashboard();
generateRssFeed();
