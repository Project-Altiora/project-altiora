const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../..'), port = +(process.argv[2] || 4900);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.bin': 'application/octet-stream', '.mp4': 'video/mp4' };
http.createServer((q, r) => {
  let file = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!file.startsWith(root)) { r.writeHead(403); return r.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { r.writeHead(404); return r.end('no ' + q.url); }
  r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(r);
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
