const express = require('express');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT = __dirname;

// Only real site files are served. Source, tests, scripts, docs, configs, keys and logs stay on
// the machine instead of going out over the dev server's port.
const STATIC_EXTENSIONS = new Set([
  '.html', '.css', '.js', '.mjs', '.json', '.xml', '.txt',
  '.svg', '.png', '.jpg', '.jpeg', '.webp', '.ico',
  '.webmanifest', '.woff', '.woff2', '.mp4', '.webm', '.apk', '.pdf',
]);

const BLOCKED_PATHS = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/bun.lock',
  '/.gitignore',
]);

const BLOCKED_PREFIXES = ['/node_modules', '/.git', '/.github', '/tests', '/scripts', '/docs', '/.vscode', '/.idea'];

/** Why a request path must not be served, or null when it is a site file. */
function blockedReason(reqPath) {
  const raw = String(reqPath || '');
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch (_) {
    return 'bad-encoding';
  }
  if (raw.includes('\0') || decoded.includes('\0')) return 'nul';
  const clean = decoded.length > 1 && decoded.endsWith('/') ? decoded.slice(0, -1) : decoded;
  if (BLOCKED_PATHS.has(clean)) return 'named';
  for (const prefix of BLOCKED_PREFIXES) {
    if (clean === prefix || clean.startsWith(prefix + '/')) return 'prefix';
  }
  if (clean === '' || clean === '/') return null;
  if (clean.split('/').some((segment) => segment === '..')) return 'traversal';
  const last = clean.slice(clean.lastIndexOf('/') + 1);
  if (!last) return null;
  if (last.startsWith('.')) return 'dotfile';
  const dot = last.lastIndexOf('.');
  if (dot <= 0) {
    // A directory name has no extension: express answers it with the page inside.
    try {
      return fs.statSync(path.join(ROOT, clean)).isDirectory() ? null : 'no-extension';
    } catch (_) {
      return 'no-extension';
    }
  }
  return STATIC_EXTENSIONS.has(last.slice(dot).toLowerCase()) ? null : 'extension';
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    if (blockedReason(req.path)) return res.status(404).type('text/plain').send('Not Found');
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
  return app;
}

if (require.main === module) {
  createApp().listen(PORT, HOST, () => {
    console.log(`Netra Ecosystem listening on http://${HOST}:${PORT}`);
  });
}

module.exports = { blockedReason, createApp, STATIC_EXTENSIONS };
