// A tiny web server for your home network. Run: node serve.js   (optional: node serve.js 9000)
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const root = __dirname, port = Number(process.argv[2]) || 8080;
require('./js/sync.js'); const { clean, merge, tidyName, nameKey } = SYNC;

/* Everyone's progress, in one file on this computer. Copy data/progress.json to back it up. */
const store = path.join(process.env.BOK_DATA || path.join(root, 'data'), 'progress.json'), people = new Map();
try {
  for (const p of JSON.parse(fs.readFileSync(store, 'utf8')).people) people.set(nameKey(p.name), { name: tidyName(p.name), progress: clean(p.progress) });
} catch (e) {
  // A damaged file is set aside, never overwritten.
  if (e.code !== 'ENOENT') { const aside = store + '.damaged-' + Date.now(); fs.renameSync(store, aside); console.error('Could not read saved progress. The old file is kept as ' + aside); }
}
const keep = () => {
  const text = JSON.stringify({ people: [...people.values()] }, null, 1); fs.mkdirSync(path.dirname(store), { recursive: true });
  // Write a new file, then swap it in, so a crash cannot leave half a file. OneDrive can briefly lock the old one.
  fs.writeFileSync(store + '.new', text);
  try { fs.renameSync(store + '.new', store); } catch { fs.writeFileSync(store, text); }
};
const api = (what, req, res) => {
  const reply = (code, x) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(x)); };
  if (req.method === 'GET' && what === 'people') return reply(200, { people: [...people.values()] });
  // Asking for JSON stops other websites from sending changes here.
  if (req.method !== 'POST' || !/^application\/json/.test(req.headers['content-type'] || '')) return reply(400, { error: 'Bad request' });
  const parts = []; let size = 0;
  req.on('data', c => { size += c.length; if (size > 1e6) { reply(413, { error: 'Too big' }); req.destroy(); } else parts.push(c); });
  req.on('end', () => {
    if (size > 1e6) return;
    try {
      const x = JSON.parse(Buffer.concat(parts).toString('utf8')), name = tidyName(typeof x.name === 'string' ? x.name : ''), k = nameKey(name), old = people.get(k);
      if (!name) return reply(400, { error: 'No name' });
      if (what === 'remove') { if (people.delete(k)) keep(); return reply(200, { ok: true }); }
      if (what !== 'save') return reply(404, { error: 'Not found' });
      if (!old && !x.add) return reply(410, { gone: true }); // removed on another device
      if (!old && people.size >= 200) return reply(400, { error: 'Too many people' });
      const now = { name: old ? old.name : name, progress: old ? merge(old.progress, x.progress) : clean(x.progress) };
      if (!old || JSON.stringify(old) !== JSON.stringify(now)) { people.set(k, now); keep(); }
      reply(200, now);
    } catch (e) { console.error('Could not save:', e.message); reply(500, { error: 'Could not save' }); }
  });
};
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8' };
const server = http.createServer((req, res) => {
  const no = (code, text) => { res.writeHead(code, { 'Content-Type': 'text/plain' }); res.end(text); };
  let p; try { p = decodeURIComponent(req.url.split('?')[0]); } catch { return no(400, 'Bad request'); }
  if (p.startsWith('/api/')) return api(p.slice(5), req, res);
  if (p === '/') p = '/index.html';
  const file = path.join(root, p), type = types[path.extname(file)];
  // Only the website's own folders are served, nothing else on the computer.
  if (p.includes('\0') || !type || !(p === '/index.html' || /^[\\/](css|js|img|fonts|speech|sound)[\\/]/.test(file.slice(root.length)))) return no(404, 'Not found');
  fs.readFile(file, (err, data) => { 
    if (err) return no(404, 'Not found');
    const head = { 'Content-Type': type, 'Cache-Control': 'no-cache' };
    if (type !== types['.mp3']) { res.writeHead(200, head); return res.end(data); }
    // iPhones and iPads only play sound from a server that can send part of a file.
    head['Accept-Ranges'] = 'bytes'; const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (!m || !m[1] && !m[2]) { res.writeHead(200, head); return res.end(data); }
    const from = m[1] ? +m[1] : Math.max(0, data.length - m[2]), to = m[1] && m[2] ? Math.min(+m[2], data.length - 1) : data.length - 1;
    if (from > to) { res.writeHead(416, { 'Content-Range': `bytes */${data.length}` }); return res.end(); }
    res.writeHead(206, { ...head, 'Content-Range': `bytes ${from}-${to}/${data.length}`, 'Content-Length': to - from + 1 }); res.end(data.subarray(from, to + 1));
  });
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Try: node serve.js ${port + 1}` : e.message); process.exit(1); });
server.listen(port, () => {
  console.log(`\nBok! is running.\n\n  On this computer:        http://localhost:${port}`);
  for (const list of Object.values(os.networkInterfaces())) for (const a of list) if (a.family === 'IPv4' && !a.internal) console.log(`  On your iPhone or iPad:  http://${a.address}:${port}`);
  console.log('\nKeep this window open. Press Ctrl+C to stop.\n');
});
