// Serve deployment assets only on loopback. Signing happens inside the browser wallet.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { compile } from './compile.js';
const artifact = JSON.stringify(compile());
const server = createServer((req, res) => {
  const host = '127.0.0.1:3690';
  if (req.headers.host !== host || req.method !== 'GET') {
    res.writeHead(403);
    return res.end();
  }
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/artifact') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(artifact);
  }
  const file = req.url === '/' ? 'setup.html' : req.url.substring(1);
  const type = {
    html: 'text/html',
    js: 'text/javascript',
    css: 'text/css',
    woff2: 'font/woff2',
    svg: 'image/svg+xml',
  }[file.split('.').pop()];
  if (!type || !/^[-\w]+\.\w+$/.test(file)) {
    res.writeHead(404);
    return res.end();
  }
  try {
    const data = readFileSync('dist/' + file);
    res.setHeader('Content-Type', type);
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
server.listen(3690, '127.0.0.1', () =>
  console.log('Open http://127.0.0.1:3690 to deploy with your test wallet'),
);
