// Servidor local opcional: só serve a pasta public (os dados ficam no Supabase).
// Use para testar no PC ou como reserva se o GitHub Pages cair:  node server.js
// Com TUNEL=1 abre também um link público pelo Cloudflare Tunnel.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const PUBLIC = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3000);
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
};

http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const arquivo = path.normalize(path.join(PUBLIC, p));
  if (!arquivo.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(arquivo, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(arquivo).pipe(res);
  });
}).listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Simulado TAF (servidor local de reserva)\n\n  Neste PC: http://localhost:${PORT}`);
  for (const i of Object.values(os.networkInterfaces()).flat()) {
    if (i && i.family === 'IPv4' && !i.internal) console.log(`  Na rede:  http://${i.address}:${PORT}`);
  }
  console.log('\n  Os dados ficam no Supabase. Ctrl+C para parar.\n');
  if (process.env.TUNEL === '1') abrirTunel();
});

function abrirTunel() {
  const exe = [
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'cloudflared', 'cloudflared.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'cloudflared', 'cloudflared.exe'),
  ].find((f) => fs.existsSync(f)) || 'cloudflared';
  const t = spawn(exe, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { windowsHide: true });
  let avisado = false;
  const ler = (b) => {
    const m = String(b).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m && !avisado) { avisado = true; console.log(`  Link público: ${m[0]}\n`); }
  };
  t.stdout.on('data', ler); t.stderr.on('data', ler);
  t.on('error', () => console.log('  cloudflared não encontrado.\n'));
  process.on('SIGINT', () => { t.kill(); process.exit(0); });
}
