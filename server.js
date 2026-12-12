// Simulado TAF — servidor local (Node 18+)
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const QRCode = require('qrcode');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const CONFIG_FILE = path.join(ROOT, 'config.json');
const SEGREDO_FILE = path.join(DATA_DIR, 'pin.txt');

fs.mkdirSync(BACKUP_DIR, { recursive: true });

// ---------- config e PIN ----------
const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
const PORT = Number(process.env.PORT || config.porta || 3000);
let PIN = process.env.PIN || (fs.existsSync(SEGREDO_FILE) ? fs.readFileSync(SEGREDO_FILE, 'utf8').trim() : '');
if (!PIN) {
  PIN = String(crypto.randomInt(100000, 1000000));
  fs.writeFileSync(SEGREDO_FILE, PIN);
}

// ---------- banco (arquivo JSON) ----------
let db = { proximoNumero: 1, candidatos: [] };
if (fs.existsSync(DB_FILE)) db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));

let saveTimer = null;
let mudouDesdeBackup = false;
function gravarAgora() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
function salvar() {
  mudouDesdeBackup = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(gravarAgora, 150);
}

// Backup: a cada 5 min (se mudou), guarda os últimos 50
function backup() {
  if (!mudouDesdeBackup || !fs.existsSync(DB_FILE)) return;
  mudouDesdeBackup = false;
  const carimbo = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  fs.copyFileSync(DB_FILE, path.join(BACKUP_DIR, `db-${carimbo}.json`));
  const antigos = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json')).sort();
  for (const f of antigos.slice(0, Math.max(0, antigos.length - 50))) fs.unlinkSync(path.join(BACKUP_DIR, f));
}
setInterval(backup, 5 * 60 * 1000);
mudouDesdeBackup = true; backup(); // cópia do estado de quando o servidor ligou

// ---------- links de acesso ----------
const ipsRede = () => Object.values(os.networkInterfaces()).flat()
  .filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
const linkRede = () => { const ip = ipsRede()[0]; return ip ? `http://${ip}:${PORT}` : `http://localhost:${PORT}`; };
// LINK_PUBLICO: reaproveita um túnel que já está rodando (ex.: depois de reiniciar o servidor)
let linkPublico = process.env.LINK_PUBLICO || null;
let tunel = null;

function acharCloudflared() {
  const locais = [
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'cloudflared', 'cloudflared.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'cloudflared', 'cloudflared.exe'),
    path.join(ROOT, 'cloudflared.exe'),
  ];
  return locais.find((p) => fs.existsSync(p)) || 'cloudflared';
}
function abrirTunel() {
  if (config.tunel === false || process.env.TUNEL === '0') return;
  try {
    tunel = spawn(acharCloudflared(), ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { windowsHide: true });
  } catch { return; }
  const ler = (buf) => {
    const m = String(buf).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m && m[0] !== linkPublico) {
      linkPublico = m[0];
      console.log(`\n  >>> LINK PARA MANDAR AO PESSOAL: ${linkPublico}\n`);
    }
  };
  tunel.stdout.on('data', ler);
  tunel.stderr.on('data', ler);
  tunel.on('error', () => {
    tunel = null;
    console.log('  (cloudflared não encontrado: só o link da rede Wi-Fi vai funcionar. Veja o README.)\n');
  });
  tunel.on('exit', () => { tunel = null; linkPublico = null; });
}

function encerrar() {
  clearTimeout(saveTimer);
  try { gravarAgora(); mudouDesdeBackup = true; backup(); } catch {}
  if (tunel) tunel.kill();
  process.exit(0);
}
process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);
process.on('SIGHUP', encerrar); // janela fechada no X (Windows)

// ---------- pontuação ----------
// Índices do edital: cada prova é apto/inapto pelo mínimo da tabela (masculina ou feminina).
// Nota de cada prova = resultado ÷ índice mínimo × 100 (100% = bateu o índice no limite).
// Corrida: "distância em 12 min" usa metros ÷ mínimo; "tempo até X m" usa 12:00 ÷ tempo
// (chegar aos X m antes de 12 min equivale a correr mais que o mínimo em 12 min).
function percentual(campo, r, prova) {
  if (!r) return null;
  const p = config.provas[prova];
  if (campo !== 'corrida') {
    const ex = p.exercicios.find((e) => e.id === campo);
    return ex && ex.minimo ? (r.valor / ex.minimo) * 100 : null;
  }
  if (r.modo === 'tempo') return r.valor > 0 ? ((config.corridaMinutos * 60) / r.valor) * 100 : 0;
  return (r.valor / p.corridaDistancia) * 100;
}
function textoResultado(campo, r, prova) {
  if (!r) return '';
  if (campo !== 'corrida') {
    const ex = config.provas[prova].exercicios.find((e) => e.id === campo);
    return r.valor + (ex && ex.tipo === 'segundos' ? ' s' : '');
  }
  if (r.modo === 'tempo') return Math.floor(r.valor / 60) + ':' + String(r.valor % 60).padStart(2, '0');
  return r.valor + ' m';
}
function ranking() {
  const lista = [];
  for (const prova of Object.keys(config.provas)) {
    const campos = [...config.provas[prova].exercicios.map((e) => e.id), 'corrida'];
    for (const c of db.candidatos.filter((x) => x.prova === prova)) {
      const provas = campos.map((campo) => {
        const r = c.resultados[campo];
        const pct = percentual(campo, r, prova);
        return {
          campo, feito: !!r, texto: textoResultado(campo, r, prova),
          pontos: pct === null ? null : Math.round(pct * 10) / 10,
          apto: pct === null ? null : pct >= 100 - 1e-9,
        };
      });
      const feitas = provas.filter((p) => p.feito);
      const total = Math.round(feitas.reduce((s, p) => s + p.pontos, 0) * 10) / 10; // soma: 400 = os 4 índices exatos
      const faltam = provas.length - feitas.length;
      const reprovadas = feitas.filter((p) => !p.apto).length;
      lista.push({ num: c.num, nome: c.nome, sexo: c.sexo, prova, total, faltam, reprovadas, apto: faltam === 0 && reprovadas === 0, provas });
    }
  }
  return lista;
}

// ---------- helpers HTTP ----------
function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
function lerBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 20000) { reject(new Error('grande')); req.destroy(); }
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error('json')); }
    });
  });
}
function pinOk(req) {
  const a = crypto.createHash('sha256').update(String(req.headers['x-pin'] || '')).digest();
  const b = crypto.createHash('sha256').update(PIN).digest();
  return crypto.timingSafeEqual(a, b);
}
const falhas = new Map();
const bloqueado = (ip) => (falhas.get(ip)?.ate || 0) > Date.now();
function registrarFalha(ip) {
  const f = falhas.get(ip) || { n: 0, ate: 0 };
  if (++f.n >= 5) { f.ate = Date.now() + 60_000; f.n = 0; }
  falhas.set(ip, f);
}
function campoValido(cand, campo) {
  if (campo === 'corrida') return true;
  const prova = config.provas[cand.prova];
  return !!prova && prova.exercicios.some((e) => e.id === campo);
}
function logos() {
  const dir = path.join(PUBLIC, 'logos');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /\.(png|jpe?g|svg|webp)$/i.test(f)).sort()
    .map((f) => '/logos/' + encodeURIComponent(f));
}

// ---------- API ----------
async function api(req, res, url) {
  const ip = req.socket.remoteAddress;
  const rota = req.method + ' ' + url.pathname;

  if (rota === 'GET /api/config') {
    return json(res, 200, {
      titulo: config.titulo, subtitulo: config.subtitulo, corridaMinutos: config.corridaMinutos,
      provas: config.provas, logos: logos(), linkPublico, linkRede: linkRede(),
    });
  }

  if (rota === 'GET /api/qr') {
    const link = linkPublico || linkRede();
    const svg = await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
    return res.end(svg);
  }

  if (rota === 'GET /api/ranking') return json(res, 200, ranking());

  if (rota === 'POST /api/candidatos') {
    const b = await lerBody(req);
    const nome = String(b.nome || '').trim().replace(/\s+/g, ' ');
    const telefone = String(b.telefone || '').replace(/\D/g, '');
    const sexo = b.sexo;
    const prova = sexo === 'I' ? b.prova : sexo;
    if (nome.length < 3 || nome.length > 80) return json(res, 400, { erro: 'Digite seu nome completo.' });
    if (telefone.length < 10 || telefone.length > 11) return json(res, 400, { erro: 'Telefone com DDD, só números (10 ou 11 dígitos).' });
    if (!['M', 'F', 'I'].includes(sexo)) return json(res, 400, { erro: 'Escolha o sexo.' });
    if (!['M', 'F'].includes(prova)) return json(res, 400, { erro: 'Escolha qual tabela de prova vai fazer.' });

    const existente = db.candidatos.find((c) => c.telefone === telefone);
    if (existente) return json(res, 200, { num: existente.num, nome: existente.nome, jaExistia: true });

    const cand = {
      id: crypto.randomUUID(), num: db.proximoNumero++, nome, telefone, sexo, prova,
      criadoEm: new Date().toISOString(), resultados: {},
    };
    db.candidatos.push(cand);
    salvar();
    return json(res, 201, { num: cand.num, nome: cand.nome });
  }

  // ---- daqui pra baixo: só avaliador ----
  if (bloqueado(ip)) return json(res, 429, { erro: 'Muitas tentativas. Espere 1 minuto.' });
  if (!pinOk(req)) { registrarFalha(ip); return json(res, 401, { erro: 'PIN incorreto.' }); }

  if (rota === 'POST /api/login') return json(res, 200, { ok: true });
  if (rota === 'GET /api/candidatos') return json(res, 200, db.candidatos);

  if (rota === 'POST /api/resultado') {
    const b = await lerBody(req);
    const cand = db.candidatos.find((c) => c.id === b.id);
    if (!cand) return json(res, 404, { erro: 'Candidato não encontrado.' });
    if (!campoValido(cand, b.campo)) return json(res, 400, { erro: 'Exercício inválido.' });
    if (b.valor === null || b.valor === '') {
      delete cand.resultados[b.campo];
    } else {
      const valor = Number(b.valor);
      if (!Number.isFinite(valor) || valor < 0 || valor > 100000) return json(res, 400, { erro: 'Valor inválido.' });
      const r = { valor: Math.round(valor), em: new Date().toISOString() };
      if (b.campo === 'corrida') {
        if (!['tempo', 'distancia'].includes(b.modo)) return json(res, 400, { erro: 'Modo de corrida inválido.' });
        r.modo = b.modo;
      }
      cand.resultados[b.campo] = r;
    }
    salvar();
    return json(res, 200, cand);
  }

  if (req.method === 'PATCH' && url.pathname.startsWith('/api/candidatos/')) {
    const cand = db.candidatos.find((c) => c.id === url.pathname.split('/').pop());
    if (!cand) return json(res, 404, { erro: 'Candidato não encontrado.' });
    const b = await lerBody(req);
    const nome = b.nome === undefined ? cand.nome : String(b.nome).trim().replace(/\s+/g, ' ');
    const telefone = b.telefone === undefined ? cand.telefone : String(b.telefone).replace(/\D/g, '');
    const sexo = b.sexo === undefined ? cand.sexo : b.sexo;
    const prova = sexo === 'I' ? (b.prova || cand.prova) : sexo;
    if (nome.length < 3 || nome.length > 80) return json(res, 400, { erro: 'Digite o nome completo.' });
    if (telefone.length < 10 || telefone.length > 11) return json(res, 400, { erro: 'Telefone com DDD, só números (10 ou 11 dígitos).' });
    if (!['M', 'F', 'I'].includes(sexo)) return json(res, 400, { erro: 'Escolha o sexo.' });
    if (!['M', 'F'].includes(prova)) return json(res, 400, { erro: 'Escolha a tabela de prova.' });
    const outro = db.candidatos.find((c) => c.id !== cand.id && c.telefone === telefone);
    if (outro) return json(res, 409, { erro: 'Esse telefone já é do candidato #' + String(outro.num).padStart(3, '0') + ' (' + outro.nome + ').' });
    Object.assign(cand, { nome, telefone, sexo, prova });
    for (const k of Object.keys(cand.resultados)) if (!campoValido(cand, k)) delete cand.resultados[k];
    salvar();
    return json(res, 200, cand);
  }

  if (req.method === 'DELETE' && url.pathname.startsWith('/api/candidatos/')) {
    const id = url.pathname.split('/').pop();
    const antes = db.candidatos.length;
    db.candidatos = db.candidatos.filter((c) => c.id !== id);
    if (db.candidatos.length === antes) return json(res, 404, { erro: 'Candidato não encontrado.' });
    salvar();
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { erro: 'Rota não encontrada.' });
}

// ---------- arquivos estáticos (só a pasta public) ----------
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
};
const ATALHOS = {
  '/': '/index.html', '/cadastro': '/cadastro.html', '/avaliador': '/avaliador.html',
  '/ranking': '/ranking.html', '/resultados': '/resultados.html',
};
function estatico(req, res, url) {
  let p;
  try { p = decodeURIComponent(ATALHOS[url.pathname] || url.pathname); } catch { res.writeHead(400); return res.end(); }
  const arquivo = path.normalize(path.join(PUBLIC, p));
  if (!arquivo.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(arquivo, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
    res.writeHead(200, {
      'Content-Type': TIPOS[path.extname(arquivo).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(arquivo).pipe(res);
  });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    estatico(req, res, url);
  } catch {
    json(res, 400, { erro: 'Requisição inválida.' });
  }
}).listen(PORT, '0.0.0.0', () => {
  console.log('\n  Simulado TAF rodando\n');
  console.log(`  Neste PC:        http://localhost:${PORT}`);
  for (const ip of ipsRede()) console.log(`  Na rede (Wi-Fi): http://${ip}:${PORT}`);
  console.log(`\n  PIN do avaliador: ${PIN}   (fica em data\\pin.txt)`);
  console.log(`  Dados: data\\db.json · backup a cada 5 min em data\\backups\n`);
  console.log('  Deixe esta janela aberta. Ctrl+C para parar.\n');
  abrirTunel();
});
