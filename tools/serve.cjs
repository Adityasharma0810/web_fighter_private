const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

http.createServer((req, res) => {
  const route = req.url.split('?')[0];
  const file = route === '/' ? 'index.html' : route.slice(1);
  const type = types[path.extname(file)];
  if (!type || !/^(?:assets\/(?:fonts\/)?)?[\w-]+\.\w+$/.test(file)) {
    res.writeHead(404).end();
    return;
  }
  fs.readFile(path.join(root, file), (err, data) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(data);
  });
}).listen(5173, '127.0.0.1', () => console.log('Brawl Buds running at http://127.0.0.1:5173/'));
