const http = require('http');
const [, , port, target, ms] = process.argv, to = new URL(target);
http.createServer((q, r) => {
  const late = /\/$|\.html$/.test(q.url.split('?')[0]) ? +ms : 0;
  setTimeout(() => {
    const u = http.request({ host: to.hostname, port: to.port, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); });
    u.on('error', () => r.destroy());
    q.pipe(u);
  }, late);
}).listen(+port, '127.0.0.1');
