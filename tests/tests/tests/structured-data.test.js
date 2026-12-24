// Structured data on each app page must say exactly what the page says.
// Facts come from data/apk-analysis.json; nothing may claim a scan happened.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const analysis = JSON.parse(fs.readFileSync(path.join(root, 'data', 'apk-analysis.json'), 'utf8'));
let failures = 0;
function check(name, ok, detail) {
  if (!ok) { failures++; console.error('FAIL ' + name + (detail ? ': ' + detail : '')); }
}
for (const [code, app] of Object.entries(analysis.apps)) {
  const file = path.join(root, 'app', code, 'index.html');
  const html = fs.readFileSync(file, 'utf8');
  const m = html.match(/<script type="application\/ld\+json" name="netra:structured-data">([\s\S]*?)<\/script>/);
  check(code + ' has structured data', !!m);
  if (!m) continue;
  let data;
  try { data = JSON.parse(m[1]); } catch (e) { check(code + ' parses', false, e.message); continue; }
  check(code + ' is SoftwareApplication', data['@type'] === 'SoftwareApplication');
  check(code + ' name matches data', data.name === app.name);
  check(code + ' version is the analysed file', data.softwareVersion === app.analysis.versionName);
  check(code + ' url is the app page', data.url.endsWith('/app/' + code + '/'));
  const props = Object.fromEntries((data.additionalProperty || []).map((p) => [p.name, p.value]));
  check(code + ' digest matches data', props['APK SHA-256'] === app.analysis.sha256);
  check(code + ' scan state is NOT SCANNED', props['Malware or code scan'] === 'NOT SCANNED');
  check(code + ' declares every permission',
    app.analysis.permissions.every((p) => (data.additionalProperty || []).some((x) => x.propertyID === p)));
  if (app.digestMatchesRelease === false) {
    check(code + ' has no download link', !data.downloadUrl);
    check(code + ' says the hosted file differs', /^No - /.test(props['Hosted file matches published release'] || ''));
  } else {
    check(code + ' has a download link', typeof data.downloadUrl === 'string' && data.downloadUrl.startsWith('https://'));
  }
  check(code + ' makes no safety claim', !/malware[- ]free|virus[- ]free|is safe|100% safe/i.test(m[1]));
}
if (failures) { console.error(failures + ' structured-data check(s) failed'); process.exit(1); }
console.log('structured data: ok');
