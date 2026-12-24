const express = require('express');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT = __dirname;

app.disable('x-powered-by');

const BLOCKED_PATHS = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
]);

app.use((req, res, next) => {
  const reqPath = req.path || '';
  if (
    BLOCKED_PATHS.has(reqPath) ||
    reqPath.startsWith('/node_modules/') ||
    reqPath === '/node_modules' ||
    reqPath.startsWith('/.git/') ||
    reqPath === '/.git' ||
    reqPath.startsWith('/.github/') ||
    reqPath === '/.github'
  ) {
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
