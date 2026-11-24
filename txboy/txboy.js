/* ═══════════════════════════════════════
   TXBOY — page script. Asks the server for a network summary (Claude, or
   plain rules without an API key) or the answer to a question, shows it and
   speaks it with the browser's own voices (Web Speech API, pt-BR).
   Questions can be typed or spoken (speech recognition: Chrome/Edge, needs a
   secure origin — the same flag used for the portal notifications).
   Two voice engines: Piper (neural, free, MIT — pt_BR "faber"; the model, ~63 MB, is
   downloaded once from Hugging Face and cached in the browser's private storage, which
   needs a secure origin) or the voices installed in the system (Web Speech API).
   Settings (engine, voice, speed, pitch) stay in this browser only.
   ═══════════════════════════════════════ */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var body = document.body, core = $('core'), stateEl = $('state'), logEl = $('log');

  /* ── settings (per browser) ── */
  var DEF = { engine: 'piper', voice: '', rate: 1, pitch: 0.85, greet: false };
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
  var speakingId = 0;
  var kick = 0;                                   /* system voices: a kick per spoken word */
  function pulse() { kick = 1; }

  /* ── core: holographic sphere on a canvas ──
     ~30 rings at random orientations (great circles and smaller "latitude" circles), each cut
     into glowing segments with ticks, each turning on its own axis while the whole sphere turns;
     the front is brighter than the back; segments flicker, sparks fly off, a hot core in the
     middle. One number drives it all: the level (voice loudness / state). */
  var cv = document.createElement('canvas'); core.insertBefore(cv, core.firstChild);
  var g = cv.getContext('2d'), W = 0, R = 0, DPR = Math.min(2, window.devicePixelRatio || 1);
  function fit() { var r = cv.getBoundingClientRect(); W = Math.round(r.width * DPR); cv.width = cv.height = W; R = W * 0.36; }
  window.addEventListener('resize', fit); fit();
  function rnd(a, b) { return a + Math.random() * (b - a); }
  var RINGS = [];
  for (var ri = 0; ri < 30; ri++) {
    var th = rnd(0, Math.PI * 2), ph = Math.acos(rnd(-1, 1));
    var n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
    var off = ri < 12 ? 0 : rnd(-0.75, 0.75);                      /* great circles + latitude circles */
    var segs = [], at = rnd(0, 6.28), cnt = 2 + Math.floor(rnd(0, 5));
    for (var si = 0; si < cnt; si++) { var len = rnd(0.25, 1.6); segs.push([at, len, Math.random() < 0.5]); at += len + rnd(0.15, 0.9); }
    RINGS.push({ n: n, off: off, rad: Math.sqrt(1 - off * off) * rnd(0.92, 1.06), segs: segs, spin: rnd(-0.6, 0.6), a0: rnd(0, 6.28),
      w: rnd(0.6, 2.2), bright: rnd(0.45, 1), flick: rnd(0, 6.28) });
  }
  /* inner swirl rings (fast) */
  for (ri = 0; ri < 7; ri++) {
    th = rnd(0, 6.28); ph = Math.acos(rnd(-1, 1));
    RINGS.push({ n: [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)], off: 0, rad: rnd(0.18, 0.42),
      segs: [[0, rnd(1.5, 4), true]], spin: rnd(1.5, 3.5) * (Math.random() < 0.5 ? -1 : 1), a0: rnd(0, 6.28), w: rnd(0.8, 1.8), bright: 1, flick: rnd(0, 6.28), inner: true });
  }
  var sparks = [];
  /* orthonormal basis of a ring plane */
  function basis(n) {
    var t = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    var u = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
    var l = Math.hypot(u[0], u[1], u[2]); u = [u[0] / l, u[1] / l, u[2] / l];
    var v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    return [u, v];
  }
  RINGS.forEach(function (r) { r.b = basis(r.n); });
  var HUE = { idle: 34, thinking: 30, speaking: 36, listening: 150, error: 355 };
  var hue = 34, rotY = 0, rotX = 0.35, lvlS = 0, last = 0;
  var freq = new Uint8Array(128);

  function stateNow() { var c = body.classList; return c.contains('speaking') ? 'speaking' : c.contains('thinking') ? 'thinking' : c.contains('listening') ? 'listening' : c.contains('error') ? 'error' : 'idle'; }

  (function frame(now) {
    requestAnimationFrame(frame);
    var t = now / 1000, dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    var st = stateNow(), level = 0, k;
    if (st === 'speaking' && analyser && pAudio && !pAudio.paused) {
      analyser.getByteFrequencyData(freq);
      for (k = 2; k < 60; k++) level += freq[k];
      level = Math.min(1, level / 58 / 255 * 2.2);
    } else if (st === 'speaking') { kick *= 0.9; level = 0.25 + kick * 0.6; }
    else if (st === 'thinking') level = 0.35 + 0.15 * Math.sin(t * 7);
    else if (st === 'listening') level = 0.2 + 0.1 * Math.sin(t * 5);
    else level = 0.08 + 0.04 * Math.sin(t * 1.3);
    lvlS += (level - lvlS) * 0.25;
    hue += ((HUE[st] - hue + 540) % 360 - 180) * 0.08;
    var speed = st === 'thinking' ? 2.6 : st === 'speaking' ? 1.2 + lvlS : 0.6;
    rotY += dt * 0.35 * speed; rotX = 0.35 + 0.15 * Math.sin(t * 0.4);

    var cx = W / 2, cy = W / 2, Rr = R * (1 + lvlS * 0.08 + (st === 'thinking' ? 0.02 * Math.sin(t * 9) : 0));
    var cY = Math.cos(rotY), sY = Math.sin(rotY), cX = Math.cos(rotX), sX = Math.sin(rotX);
    function proj(p) {                                   /* rotate (Y then X), slight perspective */
      var x = p[0] * cY + p[2] * sY, z = -p[0] * sY + p[2] * cY, y = p[1];
      var y2 = y * cX - z * sX, z2 = y * sX + z * cX, f = 1 / (1 - z2 * 0.18);
      return [cx + x * Rr * f, cy + y2 * Rr * f, z2];
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W);
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';

    /* glow behind */
    var gl = g.createRadialGradient(cx, cy, 0, cx, cy, Rr * 1.25);
    gl.addColorStop(0, 'hsla(' + hue + ',100%,60%,' + (0.18 + lvlS * 0.25) + ')');
    gl.addColorStop(0.55, 'hsla(' + hue + ',100%,50%,' + (0.06 + lvlS * 0.08) + ')');
    gl.addColorStop(1, 'hsla(' + hue + ',100%,50%,0)');
    g.fillStyle = gl; g.fillRect(0, 0, W, W);

    RINGS.forEach(function (r) {
      var ang = r.a0 + t * r.spin * speed * (r.inner ? 1 : 0.4), u = r.b[0], v = r.b[1];
      var fl = 0.75 + 0.25 * Math.sin(t * 13 + r.flick) * Math.sin(t * 5.3 + r.flick * 2);
      if (Math.random() < 0.015 + lvlS * 0.03) fl *= 0.2;                       /* glitch blink */
      r.segs.forEach(function (sg) {
        var steps = Math.max(6, Math.round(sg[1] * 14)), pts = [];
        for (var i = 0; i <= steps; i++) {
          var a = ang + sg[0] + sg[1] * i / steps, ca = Math.cos(a) * r.rad, sa = Math.sin(a) * r.rad;
          pts.push(proj([r.n[0] * r.off + u[0] * ca + v[0] * sa, r.n[1] * r.off + u[1] * ca + v[1] * sa, r.n[2] * r.off + u[2] * ca + v[2] * sa]));
        }
        var z = pts[Math.floor(steps / 2)][2], depth = 0.35 + 0.65 * (z + 1) / 2;   /* front brighter */
        var alpha = r.bright * depth * fl * (0.8 + lvlS * 0.9);
        for (var pass = 0; pass < 2; pass++) {                                     /* wide soft + thin bright */
          g.beginPath();
          pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
          g.lineWidth = (pass ? r.w : r.w * 4.5) * DPR;
          g.strokeStyle = pass ? 'hsla(' + hue + ',100%,' + (68 + depth * 20) + '%,' + Math.min(1, alpha) + ')'
                               : 'hsla(' + hue + ',100%,55%,' + Math.min(1, alpha * 0.16) + ')';
          g.stroke();
        }
        if (sg[2] && !r.inner) {                                                   /* ticks across the segment */
          g.beginPath();
          for (var j = 1; j < steps; j += 2) {
            var p = pts[j], q = pts[j + 1] || pts[j - 1], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, s2 = 4 * DPR * (0.6 + depth);
            g.moveTo(p[0] - dy / L * s2, p[1] + dx / L * s2); g.lineTo(p[0] + dy / L * s2, p[1] - dx / L * s2);
          }
          g.lineWidth = 0.8 * DPR; g.strokeStyle = 'hsla(' + hue + ',100%,75%,' + Math.min(1, alpha * 0.7) + ')'; g.stroke();
        }
      });
    });

    /* sparks: thrown off the surface, more when louder */
    var emit = (st === 'idle' ? 0.3 : 1) * (0.6 + lvlS * 6);
    for (k = 0; k < emit; k++) if (Math.random() < emit - k) {
      th = rnd(0, 6.28); ph = Math.acos(rnd(-1, 1));
      var d = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
      sparks.push({ p: d, v: rnd(0.15, 0.6), life: 1 });
    }
    sparks = sparks.filter(function (sp) { return sp.life > 0; }).slice(-220);
    sparks.forEach(function (sp) {
      sp.life -= dt * 1.4; var rr = 1 + (1 - sp.life) * sp.v;
      var a = proj([sp.p[0] * rr, sp.p[1] * rr, sp.p[2] * rr]), b = proj([sp.p[0] * (rr - 0.06), sp.p[1] * (rr - 0.06), sp.p[2] * (rr - 0.06)]);
      g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(a[0], a[1]);
      g.lineWidth = 1.2 * DPR; g.strokeStyle = 'hsla(' + hue + ',100%,75%,' + (sp.life * 0.8) + ')'; g.stroke();
    });

    /* hot core */
    var cr = Rr * (0.13 + lvlS * 0.08);
    var hc = g.createRadialGradient(cx, cy, 0, cx, cy, cr * 2.6);
    hc.addColorStop(0, 'hsla(' + hue + ',100%,96%,0.95)');
    hc.addColorStop(0.3, 'hsla(' + hue + ',100%,70%,0.6)');
    hc.addColorStop(1, 'hsla(' + hue + ',100%,50%,0)');
    g.fillStyle = hc; g.beginPath(); g.arc(cx, cy, cr * 2.6, 0, 6.29); g.fill();
    g.globalCompositeOperation = 'source-over';
  })(0);
  function stop() {
    speakingId++;
    if (synth) synth.cancel();
    if (pAudio) { pAudio.pause(); pAudio.removeAttribute('src'); }
    document.querySelectorAll('.w.now, .s.now').forEach(function (w) { w.classList.remove('now'); });
    setState('idle');
  }
  function speak(text, p) {
    stop();
    if (cfg.engine === 'piper' && piperOk()) {
      var id = speakingId;
      speakPiper(text, p, id).catch(function (e) {
        if (id !== speakingId) return;
        console.warn('Piper:', e);
        piperErr = 'A voz neural falhou (' + (e && e.message || e) + '); usei a voz do sistema.';
        hint();
        speakSystem(text, p);
      });
      return;
    }
    speakSystem(text, p);
  }

  /* ── Piper (neural) ── */
  var PIPER_VOICE = 'pt_BR-faber-medium';
  var piper = null, piperLoading = null, piperErr = '', pAudio = null, actx = null, analyser = null;
  function piperOk() { return window.isSecureContext && !!(navigator.storage && navigator.storage.getDirectory) && typeof WebAssembly === 'object'; }
  function loadPiper() {
    if (piper) return Promise.resolve(piper);
    if (piperLoading) return piperLoading;
    piperLoading = import('/assets/txboy/piper.js').then(function (mod) {
      return mod.TtsSession.create({
        voiceId: PIPER_VOICE,
        wasmPaths: { onnxWasm: '/assets/txboy/ort/', piperData: mod.TtsSession.WASM_LOCATIONS.piperData, piperWasm: mod.TtsSession.WASM_LOCATIONS.piperWasm },
        progress: function (pr) {
          if (pr && pr.total && /\.onnx$/.test(pr.url || '')) setState('thinking', 'Baixando a voz neural… ' + Math.round(pr.loaded * 100 / pr.total) + '%');
        }
      });
    }).then(function (s) { piper = s; return s; }, function (e) { piperLoading = null; throw e; });
    return piperLoading;
  }
  /* the audio element goes through an analyser, so the core pulses with the real voice level */
  function audioOut() {
    if (pAudio) return pAudio;
    pAudio = new Audio();
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      var src = actx.createMediaElementSource(pAudio);
      analyser = actx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = .6;
      src.connect(analyser); analyser.connect(actx.destination);
    } catch (e) { /* no Web Audio: still plays, without the pulse */ }
    return pAudio;
  }
  function play(blob, id) {
    return new Promise(function (resolve, reject) {
      if (id !== speakingId) return resolve();
      var a = audioOut(), url = URL.createObjectURL(blob);
      if (actx && actx.state === 'suspended') actx.resume();
      a.src = url; a.playbackRate = +cfg.rate; a.preservesPitch = true;
      a.onended = function () { URL.revokeObjectURL(url); resolve(); };
      a.onerror = function () { URL.revokeObjectURL(url); reject(new Error('áudio')); };
      a.play().catch(reject);
    });
  }
  async function speakPiper(text, p, id) {
    var parts = (text.match(/[^.!?]+[.!?]*\s*/g) || [text]).map(function (x) { return x.trim(); }).filter(Boolean);
    p.innerHTML = parts.map(function (x, i) { return '<span class="s" data-i="' + i + '">' + esc(x) + '</span>'; }).join(' ');
    var spans = p.querySelectorAll('.s');
    audioOut();                                         /* created inside the click, so the browser lets it play */
    if (!piper) setState('thinking', 'Preparando a voz neural…');
    var s = await loadPiper();
    if (id !== speakingId) return;
    /* synthesize the next sentence while the current one plays */
    var next = s.predict(parts[0]);
    for (var i = 0; i < parts.length; i++) {
      var blob = await next;
      if (id !== speakingId) return;
      next = i + 1 < parts.length ? s.predict(parts[i + 1]) : null;
      setState('speaking');
      spans.forEach(function (x) { x.classList.remove('now'); });
      if (spans[i]) spans[i].classList.add('now');
      await play(blob, id);
    }
    if (id === speakingId) stop();
  }

  /* ── system voices ── */
  function speakSystem(text, p) {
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
    if (piperErr) h.push(piperErr);
    if (cfg.engine === 'piper' && !piperOk()) h.push('A voz neural guarda o modelo no navegador, o que exige um endereço seguro: libere ' + location.origin + ' na flag unsafely-treat-insecure-origin-as-secure (a mesma das notificações). Enquanto isso, uso a voz do sistema.');
    else if (cfg.engine === 'piper') h.push('Voz neural Piper "faber" (pt-BR, gratuita). No primeiro uso o navegador baixa o modelo (~63 MB) uma vez; depois ela funciona do cache. Velocidade vale para as duas vozes; o tom só para as vozes do sistema.');
    if (cfg.engine !== 'piper') {
      var hasPt = voices.some(function (v) { return /^pt/i.test(v.lang); });
      if (!synth) h.push('Este navegador não tem síntese de voz.');
      else if (!hasPt) h.push('Nenhuma voz em português instalada: no Windows, Configurações → Hora e idioma → Fala → Adicionar vozes → Português (Brasil).');
      else if (!voices.some(function (v) { return /antonio|antônio/i.test(v.name); })) h.push('Dica: no Microsoft Edge aparece a voz "Antonio Online (Natural)", a mais natural em português.');
    }
    if (!SR) h.push('Perguntas por voz: use Chrome ou Edge.');
    else if (!window.isSecureContext) h.push('Perguntas por voz pedem um endereço seguro: libere ' + location.origin + ' na flag unsafely-treat-insecure-origin-as-secure (a mesma das notificações).');
    $('hint').textContent = h.join(' ');
  }
  function syncCfg() {
    $('engine').value = cfg.engine;
    $('voice').closest('label').hidden = cfg.engine === 'piper';
    $('pitch').closest('label').hidden = cfg.engine === 'piper';
    $('rate').value = cfg.rate; $('rate-o').textContent = (+cfg.rate).toFixed(2) + '×';
    $('pitch').value = cfg.pitch; $('pitch-o').textContent = (+cfg.pitch).toFixed(2);
    $('greet').checked = !!cfg.greet;
  }
  $('cfg-btn').onclick = function () { $('cfg').hidden = false; };
  $('cfg-x').onclick = function () { $('cfg').hidden = true; };
  $('cfg').onclick = function (e) { if (e.target === $('cfg')) $('cfg').hidden = true; };
  $('voice').onchange = function () { cfg.voice = this.value; save(); };
  $('engine').onchange = function () { cfg.engine = this.value; piperErr = ''; save(); syncCfg(); hint(); };
  $('rate').oninput = function () { cfg.rate = +this.value; save(); syncCfg(); };
  $('pitch').oninput = function () { cfg.pitch = +this.value; save(); syncCfg(); };
  $('greet').onchange = function () { cfg.greet = this.checked; save(); };
  $('test-voice').onclick = function () {
    var el = addMsg('a', 'Olá, senhor. Eu sou o TXBOY, à sua disposição para acompanhar a rede.', '<span>Teste de voz</span>');
    speak(el.querySelector('p').textContent, el.querySelector('p'));
  };
  syncCfg(); hint();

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
