// Yerel sunucu: node serve.js -> http://localhost:5173
const http = require('http'), fs = require('fs'), path = require('path');
const kok = __dirname, port = Number(process.env.PORT) || 5173;
const tur = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.md': 'text/plain; charset=utf-8' };
http.createServer((req, res) => {
  let yol = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (yol.endsWith('/')) yol += 'index.html';
  const dosya = path.normalize(path.join(kok, yol));
  if (!dosya.startsWith(kok) || dosya.includes(path.sep + 'arac' + path.sep)) { res.writeHead(403); return res.end('Yasak'); }
  fs.readFile(dosya, (e, v) => {
    if (e) { res.writeHead(404); return res.end('Bulunamadı'); }
    res.writeHead(200, { 'Content-Type': tur[path.extname(dosya)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(v);
  });
}).listen(port, '127.0.0.1', () => console.log('Borsa Defteri: http://localhost:' + port));
