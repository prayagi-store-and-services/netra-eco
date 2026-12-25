const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT = __dirname;

app.disable('x-powered-by');

/* Only the files the public site actually needs are served. The repository also holds
   tooling (scripts/, tests/), config and rules files, and dot-directories (.git, .github,
   .env*); none of that belongs on a web server. Anything not matched below gets the same
   404 as a missing page, so the allowlist never advertises what exists. */
const PUBLIC_DIRS = new Set(['app', 'assets', 'data', 'docs', 'downloads', 'legal']);
const PUBLIC_EXTENSIONS = new Set([
  '.html', '.js', '.css', '.json', '.xml', '.txt', '.svg', '.png',
  '.jpg', '.jpeg', '.webp', '.ico', '.mp4', '.webmanifest', '.woff2',
]);
const BLOCKED_ROOT_FILES = new Set(['server.js', 'package.json', 'package-lock.json', 'bun.lock']);

function isPublicPath(rawPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(rawPath || '/');
  } catch (_) {
    return false;
  }
  if (decoded.indexOf('\u0000') !== -1) return false;
  if (decoded !== path.posix.normalize(decoded)) return false; // ".", "..", "//" segments
  const segments = decoded.split('/').filter(Boolean);
  if (!segments.length) return true; // "/" resolves to index.html
  if (segments.some((s) => s.startsWith('.'))) return false; // dotfiles and dot-directories
  if (segments.length === 1) {
    const name = segments[0];
    if (BLOCKED_ROOT_FILES.has(name)) return false;
    return PUBLIC_EXTENSIONS.has(path.extname(name).toLowerCase());
  }
  return PUBLIC_DIRS.has(segments[0]);
}

app.use((req, res, next) => {
  if (!isPublicPath(req.path || '/')) {
    return res.status(404).type('text/plain').send('Not Found');
  }
  return next();
});

app.use(
  express.static(ROOT, {
    dotfiles: 'ignore',
    index: 'index.html',
    extensions: ['html'],
  })
);

app.use((req, res) => {
  res.status(404).type('text/plain').send('Not Found');
});

app.listen(PORT, HOST, () => {
  console.log(`Netra Ecosystem listening on http://${HOST}:${PORT}`);
});
