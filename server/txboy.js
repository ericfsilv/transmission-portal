/* ═══════════════════════════════════════
   TXBOY — voice assistant that summarizes what the portal sees.
   Standalone page at /txboy (not linked from the portal).

   GET  /api/txboy/status            → { ai, model }
   GET  /api/txboy/summary[?force=1] → { text, source: 'ai' | 'rules', generatedAt, cached, note? }
   POST /api/txboy/ask {question, history: [{q, a}]} → { text, source }

   The server gathers a snapshot of the network (trechos down, DWDM Padtec, infra
   Padtec, Amazon Leo, cross-connect, janelas) and asks Claude to tell it like a
   spoken briefing in Portuguese. Without an API key (or when the call fails) the
   summary is written by plain rules. The browser speaks the text (Web Speech API).

   API key: env ANTHROPIC_API_KEY or server/data/anthropic-key.txt — never in git.
   IP addresses are removed from everything sent to the API.
   ═══════════════════════════════════════ */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const netevents = require('./netevents');
const zabbix = require('./zabbix');
const padtec = require('./padtec');
const janelas = require('./janelas');

const MODEL = process.env.TXBOY_MODEL || 'claude-opus-5-5';
const CACHE_MS = 10 * 60000;          /* same network state → reuse the summary for up to 10 min */
const MAX_CALLS_PER_HOUR = 40;        /* protects the credits if the page is left polling */

let client = null, keyChecked = false;
function anthropic(dataDir) {
  if (keyChecked) return client;
  keyChecked = true;
  let key = process.env.ANTHROPIC_API_KEY || '';
  const f = path.join(dataDir, 'anthropic-key.txt');
  if (!key && fs.existsSync(f)) key = fs.readFileSync(f, 'utf8').trim();
  if (!key) { console.log('TXBOY: no ANTHROPIC_API_KEY / anthropic-key.txt — summaries by rules'); return null; }
  let Anthropic;
  try { Anthropic = require('@anthropic-ai/sdk').default; }
  catch (e) { console.log('TXBOY: @anthropic-ai/sdk not installed (cd server && npm ci) — summaries by rules'); return null; }
  client = new Anthropic({ apiKey: key, maxRetries: 1, timeout: 60000 });
  console.log('TXBOY: AI summaries on (' + MODEL + ')');
  return client;
}

/* ── snapshot of the network, compact and without IPs ── */
const IP = /\b\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?\b/g;
const clean = (s, n) => String(s || '').replace(IP, '').replace(/\s+-\s+(?=-|$)/g, '').replace(/\s{2,}/g, ' ').trim().slice(0, n || 200);
const ago = (iso, now) => (iso ? Math.max(0, Math.round((now - Date.parse(iso)) / 60000)) : null);   /* minutes */
const SEV = ['não classificada', 'informação', 'atenção', 'média', 'alta', 'desastre'];

function snapshot(store, ifmon) {
  const now = Date.now();
  const locs = {};
  netevents.localitiesResponse(store).items.forEach((l) => { locs[l.key] = l.name; });
  const place = (n) => (n ? (locs[n.key] ? locs[n.key] + ' ' + n.uf : n.key) : null);

  const ev = netevents.eventsResponse(store);
  const trechos = ev.active.map((e) => ({
    trecho: e.a && e.b ? place(e.a) + ' ↔ ' + place(e.b) : place(e.a) || clean(e.host, 60),
    interface: e.iface, velocidade: e.speed, severidade: SEV[e.severity] || '',
    alarme: clean(e.trigger, 160), haMin: ago(e.start, now), reconhecido: e.acknowledged || undefined
  })).sort((a, b) => b.haMin - a.haMin);
  const trechosNormalizados24h = ev.resolved.map((e) => ({
    trecho: e.a && e.b ? place(e.a) + ' ↔ ' + place(e.b) : place(e.a) || clean(e.host, 60),
    voltouHaMin: ago(e.end, now), duracaoMin: e.end ? Math.round((Date.parse(e.end) - Date.parse(e.start)) / 60000) : null
  })).sort((a, b) => a.voltouHaMin - b.voltouHaMin).slice(0, 12);

  const dw = zabbix.dwdmResponse(store);
  const dwdm = dw.active.map((a) => ({
    host: clean(a.host, 60), alarme: clean(a.trigger, 160), severidade: SEV[a.severity] || '',
    haMin: ago(a.start, now), reconhecido: !!(a.ackAt || a.acknowledged)
  })).sort((a, b) => b.haMin - a.haMin);

  const pd = padtec.response(store);
  const CAT = { energia: 'energia', temperatura: 'temperatura', resposta: 'sem resposta' };
  const infraPadtec = pd.configured === false ? 'coleta desligada'
    : (pd.alarms || []).map((a) => ({ site: a.site, tipo: CAT[a.category] || a.category, severidade: a.severity, alarme: clean(a.name, 100), haMin: ago(a.start, now) }));

  const leo = zabbix.publicStatus(store);
  const amazonLeo = leo.events.filter((e) => e.status === 'ongoing').map((e) => ({
    site: e.site, circuito: e.circuit, tipo: e.type === 'outage' ? 'queda' : 'degradação', problema: clean(e.problem, 140), haMin: ago(e.start, now)
  }));

  const xc = ifmon.response({ hours: 24 }, store);
  /* monitor off (no SNMP community) → no reading at all: leave it out instead of "status unknown" */
  const crossConnect = xc.paths.filter((p) => p.hops.some((h) => h.ports.some((pt) => pt.status || !pt.ok))).map((p) => ({
    caminho: p.title,
    portas: [].concat(...p.hops.map((h) => h.ports.map((pt) => ({
      roteador: pt.short, porta: pt.ifName, lado: pt.side,
      status: pt.ok ? pt.status : 'sem leitura SNMP',
      desdeMin: pt.statusSince && !pt.sinceBefore ? ago(pt.statusSince, now) : null,
      eventos24h: pt.events.length, flaps24h: pt.events.filter((e) => e.type === 'flap').length
    }))))
  }));

  const jn = janelas.response(store).windows.filter((w) => {
    const ini = Date.parse(w.inicio), fim = Date.parse(w.fim || w.inicio);
    return fim >= now && ini <= now + 24 * 3600000;
  }).map((w) => ({
    ap: w.ap, cliente: w.cliente, status: w.status, interrupcao: w.interrupcao,
    emAndamento: Date.parse(w.inicio) <= now, comecaEmMin: Date.parse(w.inicio) > now ? Math.round((Date.parse(w.inicio) - now) / 60000) : 0,
    duracaoH: w.duracaoH, servicos: w.qtdServicos, descricao: clean(w.descricao, 160)
  }));

  return { trechos, trechosNormalizados24h, dwdm, infraPadtec, amazonLeo, crossConnect, janelas24h: jn };
}

/* what defines "the same situation" for the cache: which things are down, not how long */
function stateKey(s) {
  const k = JSON.stringify([
    s.trechos.map((t) => t.trecho + t.interface), s.dwdm.map((d) => d.host + d.alarme + d.reconhecido),
    Array.isArray(s.infraPadtec) ? s.infraPadtec.map((a) => a.site + a.alarme) : s.infraPadtec,
    s.amazonLeo.map((a) => a.circuito + a.problema), s.crossConnect.map((p) => p.portas.map((x) => x.status + x.eventos24h)),
    s.janelas24h.map((j) => j.ap + j.emAndamento), s.trechosNormalizados24h.length
  ]);
  return crypto.createHash('sha1').update(k).digest('hex');
}

/* ── rules (no AI) ── */
const dur = (m) => (m == null ? '' : m < 60 ? m + ' minuto' + (m === 1 ? '' : 's') : m < 1440 ? Math.floor(m / 60) + ' hora' + (m >= 120 ? 's' : '') + (m % 60 ? ' e ' + (m % 60) + ' minutos' : '') : Math.floor(m / 1440) + ' dia' + (m >= 2880 ? 's' : ''));
function greeting() {
  const h = (new Date().getUTCHours() + 21) % 24;   /* Brasília */
  return h < 12 ? 'Bom dia, senhor.' : h < 18 ? 'Boa tarde, senhor.' : 'Boa noite, senhor.';
}
function rulesSummary(s) {
  const out = [greeting()];
  if (!s.trechos.length) out.push('Nenhum trecho down na rede.');
  else {
    out.push(s.trechos.length === 1 ? 'Há um trecho down:' : 'Há ' + s.trechos.length + ' trechos down.');
    s.trechos.slice(0, 5).forEach((t) => out.push(t.trecho + (t.interface ? ', interface ' + t.interface : '') + ', há ' + dur(t.haMin) + '.'));
    if (s.trechos.length > 5) out.push('E mais ' + (s.trechos.length - 5) + '.');
  }
  if (s.trechosNormalizados24h.length) out.push(s.trechosNormalizados24h.length + ' trecho' + (s.trechosNormalizados24h.length > 1 ? 's normalizaram' : ' normalizou') + ' nas últimas 24 horas.');
  const dw = s.dwdm.filter((d) => !d.reconhecido);
  if (s.dwdm.length) out.push('DWDM Padtec: ' + s.dwdm.length + ' alarme' + (s.dwdm.length > 1 ? 's' : '') + ' ativo' + (s.dwdm.length > 1 ? 's' : '') + (dw.length !== s.dwdm.length ? ', ' + dw.length + ' sem reconhecimento' : '') + '.' +
    (dw[0] ? ' O mais grave: ' + dw.slice().sort((a, b) => SEV.indexOf(b.severidade) - SEV.indexOf(a.severidade))[0].alarme + '.' : ''));
  else out.push('Nenhum alarme no DWDM Padtec.');
  if (Array.isArray(s.infraPadtec) && s.infraPadtec.length) out.push('Infra Padtec: ' + s.infraPadtec.length + ' alarme' + (s.infraPadtec.length > 1 ? 's' : '') + ' de energia, temperatura ou resposta.');
  if (s.amazonLeo.length) out.push('Amazon Leo: ' + s.amazonLeo.map((a) => a.tipo + ' em ' + (a.circuito || a.site)).join('; ') + '.');
  else out.push('Amazon Leo operando normalmente.');
  const down = [].concat(...s.crossConnect.map((p) => p.portas)).filter((p) => p.status !== 'up');
  const flaps = [].concat(...s.crossConnect.map((p) => p.portas)).reduce((n, p) => n + p.flaps24h, 0);
  if (down.length) out.push('Cross-connect: ' + down.map((p) => p.roteador + ' ' + p.porta + ' ' + p.status).join('; ') + '.');
  else if (s.crossConnect.length) out.push('Cross-connect com todas as portas up' + (flaps ? ', com ' + flaps + ' flap' + (flaps > 1 ? 's' : '') + ' nas últimas 24 horas' : '') + '.');
  if (s.janelas24h.length) {
    const on = s.janelas24h.filter((j) => j.emAndamento), next = s.janelas24h.filter((j) => !j.emAndamento);
    if (on.length) out.push(on.length + ' janela' + (on.length > 1 ? 's' : '') + ' em andamento agora.');
    if (next.length) out.push('Próxima janela: ' + next[0].cliente + ', em ' + dur(next[0].comecaEmMin) + (next[0].interrupcao ? ', com interrupção' : '') + '.');
  }
  return out.join(' ');
}

/* ── Claude ── */
const SYSTEM = [
  'Você é o TXBOY, assistente de voz da equipe de Engenharia de Rede (Transmissão) da Tely.',
  'Fala com o engenheiro de plantão como um mordomo digital: educado, calmo, direto, chamando-o de "senhor".',
  'Você recebe um retrato JSON do que o portal da equipe vê agora: trechos down (links entre cidades, via Zabbix),',
  'alarmes DWDM Padtec, alarmes de infraestrutura Padtec, alarmes Amazon Leo, portas do cross-connect (SNMP)',
  'e janelas de manutenção das próximas 24 h. Tempos em minutos ("haMin" = há quantos minutos começou).',
  '',
  'Seu texto será lido em voz alta por um sintetizador. Por isso:',
  '- Escreva só frases corridas em português do Brasil, sem markdown, listas, emojis, siglas soletradas ou símbolos.',
  '- Diga durações por extenso de forma natural ("há duas horas e dez minutos", "há três dias").',
  '- Nomes de interface podem ser ditos de forma curta ("porta zero barra cinco barra dezoito" só se for importante).',
  '- Use apenas os dados fornecidos. Não invente causas, números ou nomes. Se algo não estiver nos dados, diga que não sabe.',
  '',
  'Num resumo geral: comece com uma saudação curta adequada ao horário de Brasília informado, depois o mais',
  'urgente primeiro (trechos down e alarmes graves sem reconhecimento), depois o resto em uma frase cada, e termine',
  'com uma recomendação curta do que olhar primeiro, se houver algo. Se estiver tudo normal, diga isso em poucas',
  'frases. Mantenha entre 60 e 180 palavras.',
  'Numa pergunta: responda só o que foi perguntado, em até 120 palavras.'
].join('\n');

let calls = [];
function budgetOk() {
  const now = Date.now();
  calls = calls.filter((t) => now - t < 3600000);
  if (calls.length >= MAX_CALLS_PER_HOUR) return false;
  calls.push(now);
  return true;
}

async function claude(c, snap, question, history) {
  const brt = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
  const data = 'Agora em Brasília: ' + brt + '\nRetrato do portal (JSON):\n' + JSON.stringify(snap);
  const messages = [];
  (history || []).slice(-6).forEach((h) => {
    messages.push({ role: 'user', content: String(h.q || '').slice(0, 500) });
    messages.push({ role: 'assistant', content: String(h.a || '').slice(0, 2000) });
  });
  messages.push({ role: 'user', content: data + '\n\n' + (question ? 'Pergunta do engenheiro: ' + question : 'Faça o resumo geral da rede.') });
  const res = await c.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',                    /* a safety decline is retried on another model, server-side */
    output_config: { effort: 'low' },        /* a spoken briefing: fast and short */
    system: SYSTEM,
    messages
  });
  if (res.stop_reason === 'refusal') throw new Error('recusado pelo modelo');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join(' ').trim();
  if (!text) throw new Error('resposta vazia (' + res.stop_reason + ')');
  return text;
}

function errText(e) {
  let Anthropic = null;
  try { Anthropic = require('@anthropic-ai/sdk').default; } catch (x) { /* not installed */ }
  if (Anthropic) {
    if (e instanceof Anthropic.AuthenticationError) return 'chave da API inválida';
    if (e instanceof Anthropic.PermissionDeniedError) return 'chave sem permissão';
    if (e instanceof Anthropic.RateLimitError) return 'limite de uso da API atingido';
    if (e instanceof Anthropic.BadRequestError) return /credit/i.test(e.message) ? 'créditos da API esgotados' : 'requisição recusada pela API';
    if (e instanceof Anthropic.APIConnectionError) return 'sem conexão com a API da Anthropic';
    if (e instanceof Anthropic.APIError) return 'erro da API (' + e.status + ')';
  }
  return e.message || String(e);
}

/* ── handlers ── */
let last = null;   /* { key, text, source, at } */

function status(dataDir) { return { ai: !!anthropic(dataDir), model: MODEL }; }

async function summary(q, store, ifmon, dataDir) {
  const snap = snapshot(store, ifmon);
  const key = stateKey(snap);
  if (!q.force && last && last.key === key && Date.now() - last.at < CACHE_MS) {
    return { text: last.text, source: last.source, generatedAt: new Date(last.at).toISOString(), cached: true };
  }
  const c = anthropic(dataDir);
  let note = null;
  if (c && budgetOk()) {
    try {
      const text = await claude(c, snap, null, null);
      last = { key, text, source: 'ai', at: Date.now() };
      return { text, source: 'ai', generatedAt: new Date().toISOString(), cached: false };
    } catch (e) { note = errText(e); console.log('TXBOY: ' + note); }
  } else if (c) note = 'limite de ' + MAX_CALLS_PER_HOUR + ' resumos por hora';
  const text = rulesSummary(snap);
  return { text, source: 'rules', generatedAt: new Date().toISOString(), cached: false, note };
}

async function ask(body, store, ifmon, dataDir) {
  const question = String((body && body.question) || '').trim().slice(0, 500);
  if (!question) throw new Error('question is required');
  const c = anthropic(dataDir);
  if (!c) return { text: 'Para responder perguntas eu preciso da chave da API configurada no servidor, senhor. Por enquanto posso fazer apenas o resumo geral.', source: 'rules' };
  if (!budgetOk()) return { text: 'Atingi o limite de ' + MAX_CALLS_PER_HOUR + ' consultas por hora, senhor. Tente novamente em alguns minutos.', source: 'rules' };
  try {
    return { text: await claude(c, snapshot(store, ifmon), question, body.history), source: 'ai' };
  } catch (e) {
    const n = errText(e); console.log('TXBOY: ' + n);
    return { text: 'Não consegui consultar a inteligência artificial agora, senhor: ' + n + '.', source: 'rules', note: n };
  }
}

module.exports = { status, summary, ask, snapshot, rulesSummary };
