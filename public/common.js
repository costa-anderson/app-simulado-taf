// Tema claro/escuro (o <head> de cada página já aplica antes de pintar)
function alternarTema() {
  const atual = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = atual;
  localStorage.setItem('tema', atual);
  atualizarBotaoTema();
}
function atualizarBotaoTema() {
  const escuro = document.documentElement.dataset.theme === 'dark';
  document.querySelectorAll('.tema').forEach((b) => {
    b.textContent = escuro ? '☀' : '☾';
    b.setAttribute('aria-label', escuro ? 'Mudar para tema claro' : 'Mudar para tema escuro');
  });
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', escuro ? '#1b3566' : '#0d2a5c');
}
function botaoTema() {
  const bt = document.createElement('button');
  bt.className = 'tema'; bt.type = 'button';
  bt.addEventListener('click', alternarTema);
  return bt;
}

const ESCUDO = '<svg viewBox="0 0 34 40" aria-hidden="true"><path d="M17 1 2 6v12c0 10 6.5 17.5 15 21 8.5-3.5 15-11 15-21V6L17 1Z" fill="#0d2a5c"/><path d="M17 11l2.6 5.3 5.8.8-4.2 4.1 1 5.8L17 24.3 11.8 27l1-5.8-4.2-4.1 5.8-.8L17 11Z" fill="#f2b300"/></svg>';

let CONFIG = null;
async function carregarConfig() {
  if (!CONFIG) CONFIG = await (await fetch('/api/config')).json();
  return CONFIG;
}

function blocoLogos(cfg, href) {
  const box = document.createElement(href ? 'a' : 'div');
  box.className = 'logos';
  if (href) { box.href = href; box.setAttribute('aria-label', 'Início'); }
  const fontes = cfg.logos.length ? cfg.logos : [null];
  for (const src of fontes) {
    const d = document.createElement('div');
    d.className = 'logo';
    if (src) { const img = document.createElement('img'); img.src = src; img.alt = ''; d.appendChild(img); }
    else d.innerHTML = ESCUDO;
    box.appendChild(d);
  }
  return box;
}

async function montarTopo(nomePagina) {
  const cfg = await carregarConfig();
  const h = document.createElement('header');
  h.className = 'topo';
  const t = document.createElement('a');
  t.className = 'titulo'; t.href = '/';
  const b = document.createElement('b'); b.textContent = cfg.titulo;
  const s = document.createElement('span'); s.textContent = nomePagina;
  t.append(b, s);
  h.append(blocoLogos(cfg, '/'), t, botaoTema());
  document.body.prepend(h);
  atualizarBotaoTema();
  return cfg;
}

// API com PIN do avaliador
function pin() { return localStorage.getItem('pin') || ''; }
async function api(metodo, url, corpo) {
  const r = await fetch(url, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', 'x-pin': pin() },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(dados.erro || 'Falha na conexão.'); e.status = r.status; throw e; }
  return dados;
}

// Formatação
function mmss(seg) {
  seg = Math.max(0, Math.round(seg));
  return Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0');
}
function textoCorrida(r, cfg, prova) {
  if (!r) return '';
  if (r.modo === 'tempo') return mmss(r.valor) + ' (' + cfg.provas[prova].corridaDistancia + ' m)';
  return r.valor + ' m (' + cfg.corridaMinutos + ' min)';
}
const SEXO = { M: 'Masculino', F: 'Feminino', I: 'Indefinido' };
const fmtNum = (n) => '#' + String(n).padStart(3, '0');
const fmtPts = (p) => (Math.round(p * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
