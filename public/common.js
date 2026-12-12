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

// Configuração vem do config.js (carregado antes deste arquivo)
async function carregarConfig() { return window.APP; }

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
  t.className = 'titulo'; t.href = './';
  const b = document.createElement('b'); b.textContent = cfg.titulo;
  const s = document.createElement('span'); s.textContent = nomePagina;
  t.append(b, s);
  h.append(blocoLogos(cfg, './'), t, botaoTema());
  document.body.prepend(h);
  atualizarBotaoTema();
  return cfg;
}

// Banco (Supabase): a página só chama as funções de supabase/schema.sql
async function rpc(funcao, args) {
  let r;
  try {
    r = await fetch(window.APP.supabaseUrl + '/rest/v1/rpc/' + funcao, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: window.APP.supabaseChave },
      body: JSON.stringify(args || {}),
    });
  } catch {
    throw new Error('Sem conexão com a internet. Tente de novo.');
  }
  const dados = await r.json().catch(() => null);
  if (!r.ok) throw new Error('O banco não respondeu (' + r.status + '). Tente de novo.');
  if (dados && dados.erro) { const e = new Error(dados.erro); e.status = dados.codigo || 400; throw e; }
  return dados;
}
// funções do avaliador levam o PIN
function pin() { return localStorage.getItem('pin') || ''; }
const rpcPin = (funcao, args) => rpc(funcao, Object.assign({ p_pin: pin() }, args));

// Pontuação: índice do edital = 100 pontos. Corrida por tempo: 12:00 ÷ tempo.
function calcularRanking(cands) {
  const cfg = window.APP;
  return cands.map((c) => {
    const p = cfg.provas[c.prova];
    const campos = [...p.exercicios.map((e) => e.id), 'corrida'];
    const provas = campos.map((campo) => {
      const r = c.resultados[campo];
      let pct = null, texto = '';
      if (r) {
        if (campo === 'corrida') {
          pct = r.modo === 'tempo' ? (r.valor > 0 ? (cfg.corridaMinutos * 60) / r.valor * 100 : 0) : r.valor / p.corridaDistancia * 100;
          texto = r.modo === 'tempo' ? mmss(r.valor) : r.valor + ' m';
        } else {
          const ex = p.exercicios.find((e) => e.id === campo);
          pct = r.valor / ex.minimo * 100;
          texto = r.valor + (ex.tipo === 'segundos' ? ' s' : '');
        }
      }
      return { campo, feito: !!r, texto, pontos: pct === null ? null : Math.round(pct * 10) / 10, apto: pct === null ? null : pct >= 100 - 1e-9 };
    });
    const feitas = provas.filter((x) => x.feito);
    const faltam = provas.length - feitas.length;
    const total = Math.round(feitas.reduce((s, x) => s + x.pontos, 0) * 10) / 10;
    return { num: c.num, nome: c.nome, sexo: c.sexo, prova: c.prova, total, faltam, apto: faltam === 0 && feitas.every((x) => x.apto), provas };
  });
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

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
