/* ═══════════════════════════════════════
   TXBOY — page script. Asks the server for a network summary (Claude, or
   plain rules without an API key) or the answer to a question, shows it and
   speaks it with the browser's own voices (Web Speech API, pt-BR).
   Questions can be typed or spoken (speech recognition: Chrome/Edge, needs a
   secure origin — the same flag used for the portal notifications).
   Settings (voice, speed, pitch) stay in this browser only.
   ═══════════════════════════════════════ */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var body = document.body, core = $('core'), stateEl = $('state'), logEl = $('log');

  /* ── settings (per browser) ── */
  var DEF = { voice: '', rate: 1, pitch: 0.85, greet: false };
  function load() { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem('txboy') || '{}')); } catch (e) { return Object.assign({}, DEF); } }
  function save() { try { localStorage.setItem('txboy', JSON.stringify(cfg)); } catch (e) { /* private mode */ } }
  var cfg = load();

  /* ── state ── */
  var STATES = { idle: 'Pronto', thinking: 'Analisando a rede…', speaking: 'Falando', listening: 'Ouvindo…', error: 'Erro' };
  function setState(s, label) {
    body.classList.remove('thinking', 'speaking', 'listening', 'error');
    if (s !== 'idle') body.classList.add(s);
    stateEl.textContent = label || STATES[s];
    $('stop').hidden = s !== 'speaking';
    $('brief').disabled = s === 'thinking';
  }

  /* ── voices ── */
  var synth = window.speechSynthesis, voices = [];
  function pickDefault(list) {
    var pt = list.filter(function (v) { return /^pt/i.test(v.lang); });
    var by = function (re) { return pt.filter(function (v) { return re.test(v.name); })[0]; };
    return by(/antonio|antônio/i) || by(/daniel/i) || by(/donato|fabio|julio|valerio|humberto|nicolau/i) ||
      pt.filter(function (v) { return /pt-BR/i.test(v.lang); })[0] || pt[0] || list[0] || null;
  }
  function loadVoices() {
    if (!synth) return;
    voices = synth.getVoices();
    var sel = $('voice'), pt = voices.filter(function (v) { return /^pt/i.test(v.lang); });
    var list = pt.length ? pt : voices;
    var cur = voices.filter(function (v) { return v.voiceURI === cfg.voice; })[0] || pickDefault(voices);
    sel.innerHTML = list.map(function (v) {
      return '<option value="' + v.voiceURI.replace(/"/g, '&quot;') + '"' + (cur && v.voiceURI === cur.voiceURI ? ' selected' : '') + '>' +
        v.name.replace(/</g, '&lt;') + ' (' + v.lang + ')</option>';
    }).join('');
    hint();
  }
  function voice() { return voices.filter(function (v) { return v.voiceURI === cfg.voice; })[0] || pickDefault(voices); }
  if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }

  /* ── speaking: one utterance per sentence (Chrome cuts long ones), words lit as they are spoken ── */
  var speakingId = 0, pulseT = 0;
  function pulse() {
    core.style.setProperty('--s', 1.06);
    clearTimeout(pulseT);
    pulseT = setTimeout(function () { core.style.setProperty('--s', 1); }, 140);
  }
  function stop() {
    speakingId++;
    if (synth) synth.cancel();
    document.querySelectorAll('.w.now').forEach(function (w) { w.classList.remove('now'); });
    core.style.setProperty('--s', 1);
    setState('idle');
  }
  function speak(text, p) {
    stop();
    if (!synth) { setState('idle', 'Este navegador não tem voz'); return; }
    var id = speakingId;
    /* the paragraph as word spans, with each word's offset in the text */
    var words = [], html = '', re = /\S+/g, m, last = 0;
    while ((m = re.exec(text))) {
      html += esc(text.slice(last, m.index)) + '<span class="w" data-i="' + words.length + '">' + esc(m[0]) + '</span>';
      words.push(m.index); last = m.index + m[0].length;
    }
    p.innerHTML = html + esc(text.slice(last));
    var spans = p.querySelectorAll('.w');
    var parts = text.match(/[^.!?]+[.!?]*\s*/g) || [text], offset = 0, v = voice();
    setState('speaking');
    parts.forEach(function (part, k) {
      var base = offset; offset += part.length;
      var u = new SpeechSynthesisUtterance(part.trim());
      u.lang = (v && v.lang) || 'pt-BR'; if (v) u.voice = v;
      u.rate = +cfg.rate; u.pitch = +cfg.pitch;
      u.onboundary = function (e) {
        if (id !== speakingId || e.name === 'sentence') return;
        var at = base + (part.length - part.trimStart().length) + e.charIndex, i = 0;
        while (i + 1 < words.length && words[i + 1] <= at) i++;
        p.querySelectorAll('.w.now').forEach(function (w) { w.classList.remove('now'); });
        if (spans[i]) spans[i].classList.add('now');
        pulse();
      };
      u.onstart = pulse;
      if (k === parts.length - 1) u.onend = u.onerror = function () { if (id === speakingId) stop(); };
      synth.speak(u);
    });
  }

  /* ── log ── */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function hhmm(d) { return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }); }
  function addMsg(kind, text, meta) {
    var el = document.createElement('div');
    el.className = 'msg ' + kind;
    el.innerHTML = '<div class="meta">' + (meta || '') + '</div><p></p>';
    el.querySelector('p').textContent = text;
    logEl.insertBefore(el, logEl.firstChild);
    while (logEl.children.length > 30) logEl.removeChild(logEl.lastChild);
    return el;
  }
  function answer(r, label) {
    var src = r.source === 'ai' ? 'IA' : '<span class="rules">Regras</span>';
    var meta = '<span>' + label + ' · ' + hhmm(new Date(r.generatedAt || Date.now())) + '</span><span>' + src + (r.cached ? ' · repetido' : '') + '</span>'
      + (r.note ? '<span class="rules" title="Por que não usou a IA">' + esc(r.note) + '</span>' : '')
      + '<button class="replay" type="button">Ouvir de novo</button>';
    var el = addMsg('a', r.text, meta), p = el.querySelector('p');
    el.querySelector('.replay').onclick = function () { speak(r.text, p); };
    speak(r.text, p);
    return el;
  }

  /* ── server ── */
  var history = [];
  function api(path, opts) {
    return fetch('/api/txboy/' + path, opts).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; });
    });
  }
  function fail(e) {
    setState('error', 'Falha: ' + (e.message || e));
    setTimeout(function () { if (body.classList.contains('error')) setState('idle'); }, 6000);
  }
  function brief(force) {
    stop(); setState('thinking');
    api('summary' + (force ? '?force=1' : '')).then(function (r) {
      answer(r, 'Resumo da rede');
    }).catch(fail);
  }
  function ask(q) {
    q = q.trim(); if (!q) return;
    stop(); setState('thinking');
    addMsg('q', q, '<span>Você · ' + hhmm(new Date()) + '</span>');
    $('q').value = '';
    api('ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q, history: history.slice(-3) }) })
      .then(function (r) {
        if (r.source === 'ai') history.push({ q: q, a: r.text });
        answer(r, 'Resposta');
      }).catch(fail);
  }

  /* ── speech recognition ── */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null;
  function listen() {
    if (rec) { rec.stop(); return; }
    stop();
    rec = new SR(); rec.lang = 'pt-BR'; rec.interimResults = true; rec.maxAlternatives = 1;
    var final = '';
    rec.onresult = function (e) {
      var t = '';
      for (var i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) final += e.results[i][0].transcript; else t += e.results[i][0].transcript; }
      $('q').value = (final + t).trim();
    };
    rec.onerror = function (e) { if (e.error !== 'no-speech' && e.error !== 'aborted') fail(new Error(e.error === 'not-allowed' ? 'microfone bloqueado' : e.error)); };
    rec.onend = function () {
      $('mic').classList.remove('on'); rec = null;
      if (body.classList.contains('listening')) setState('idle');
      if (final.trim()) ask(final);
    };
    rec.start();
    $('mic').classList.add('on'); setState('listening');
  }

  /* ── settings panel ── */
  function hint() {
    var h = [];
    if (!synth) h.push('Este navegador não tem síntese de voz.');
    else if (!voices.some(function (v) { return /^pt/i.test(v.lang); })) h.push('Nenhuma voz em português instalada; no Edge as vozes "Online (Natural)" já vêm prontas.');
    else if (!voices.some(function (v) { return /antonio|antônio/i.test(v.name); })) h.push('Dica: no Microsoft Edge aparece a voz "Antonio Online (Natural)", a mais natural em português.');
    if (!SR) h.push('Perguntas por voz: use Chrome ou Edge.');
    else if (!window.isSecureContext) h.push('Perguntas por voz pedem um endereço seguro: libere ' + location.origin + ' na flag unsafely-treat-insecure-origin-as-secure (a mesma das notificações).');
    $('hint').textContent = h.join(' ');
  }
  function syncCfg() {
    $('rate').value = cfg.rate; $('rate-o').textContent = (+cfg.rate).toFixed(2) + '×';
    $('pitch').value = cfg.pitch; $('pitch-o').textContent = (+cfg.pitch).toFixed(2);
    $('greet').checked = !!cfg.greet;
  }
  $('cfg-btn').onclick = function () { $('cfg').hidden = false; };
  $('cfg-x').onclick = function () { $('cfg').hidden = true; };
  $('cfg').onclick = function (e) { if (e.target === $('cfg')) $('cfg').hidden = true; };
  $('voice').onchange = function () { cfg.voice = this.value; save(); };
  $('rate').oninput = function () { cfg.rate = +this.value; save(); syncCfg(); };
  $('pitch').oninput = function () { cfg.pitch = +this.value; save(); syncCfg(); };
  $('greet').onchange = function () { cfg.greet = this.checked; save(); };
  $('test-voice').onclick = function () {
    var el = addMsg('a', 'Olá, senhor. Eu sou o TXBOY, à sua disposição para acompanhar a rede.', '<span>Teste de voz</span>');
    speak(el.querySelector('p').textContent, el.querySelector('p'));
  };
  syncCfg();

  /* ── wiring ── */
  $('brief').onclick = function () { brief(false); };
  $('stop').onclick = stop;
  core.onclick = function () { if (body.classList.contains('speaking')) stop(); else brief(false); };
  $('ask').onsubmit = function (e) { e.preventDefault(); ask($('q').value); };
  if (SR && window.isSecureContext) $('mic').onclick = listen;
  else { $('mic').disabled = true; $('mic').title = SR ? 'Precisa de endereço seguro (veja Configurações)' : 'Use Chrome ou Edge'; }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (rec) rec.stop(); stop(); $('cfg').hidden = true; } });

  api('status').then(function (s) {
    var el = $('src');
    el.textContent = s.ai ? 'IA · ' + s.model : 'Regras · sem chave da API';
    el.classList.toggle('ai', s.ai);
  }).catch(function () { $('src').textContent = 'Servidor indisponível'; });

  setState('idle');
  /* browsers only speak after a click on the page: if the greeting is blocked, wait for one */
  if (cfg.greet) {
    brief(false);
    setTimeout(function () {
      if (synth && !synth.speaking && body.classList.contains('speaking')) { stop(); setState('idle', 'Clique em "Ouvir de novo" para escutar'); }
    }, 2500);
  }
})();
