// Read-only static server: repo mounted under /EduardoPalacios/ (GitHub Pages project path).
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), PORT = +process.argv[3], PREFIX = '/EduardoPalacios/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.pdf': 'application/pdf', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  if (!u.startsWith(PREFIX)) { res.writeHead(404); return res.end('not found'); }
  let f = path.join(ROOT, u.slice(PREFIX.length) || 'index.html');
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (u.endsWith('/') && u !== PREFIX) f = path.join(f, 'index.html');
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'max-age=600' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1');
