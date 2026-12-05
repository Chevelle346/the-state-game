// Sound effects: free recorded sounds (Kenney, public domain) in audio/sfx, with the old
// code-made beeps (Web Audio) as a backup if a file can't play. Started on the first click.
window.Sound = (function () {
  let ctx = null, master = null, enabled = true;
  const DEBUG = /[?&]debug=1/.test(location.search);
  function start() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.22;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      if (WEB && !start.loaded) { start.loaded = true; Object.keys(VOL).forEach(n => loadBuf(sfxUrl(n))); }
    } catch (e) { ctx = null; }
  }
  function tone(freq, t0, dur, type, vol, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.8, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(t0, dur, vol, filterType, freq) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = filterType; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0); s.stop(t0 + dur + 0.05);
  }
  // A snare drumroll that builds up (played while a test score is revealed).
  function drumroll(t0, len) {
    let t = 0, gap = 0.07;
    while (t < len) {
      noise(t0 + t, 0.06, 0.25 + 0.5 * (t / len), "bandpass", 1800);
      t += gap; gap = Math.max(0.035, gap * 0.97);
    }
  }
  // Brassy "ta-da!" chord with a cymbal crash (in tune with the end of the fanfare jingle).
  function tada(t0) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 2200; lp.connect(master);
    [392, 494, 587, 784].forEach(f => tone(f, t0, 1.1, "sawtooth", 0.22, lp));
    tone(196, t0, 1.1, "triangle", 0.4);
    noise(t0, 1.3, 0.35, "highpass", 6000);
  }
  const SONGS = {
    correct: [[784, 0, 0.14], [1047, 0.1, 0.22]],
    wrong: [[220, 0, 0.18, "triangle"], [165, 0.14, 0.28, "triangle"]],
    encourage: [[392, 0, 0.18, "triangle"], [440, 0.16, 0.18, "triangle"], [523, 0.32, 0.3, "triangle"]],
    sparkle: [[1319, 0, 0.1], [1568, 0.07, 0.1], [2093, 0.14, 0.18]],
    stage: [[523, 0, 0.15], [659, 0.12, 0.15], [784, 0.24, 0.15], [1047, 0.36, 0.35]],
    levelup: [[523, 0, 0.1], [784, 0.08, 0.1], [1047, 0.16, 0.2]],
    fanfare: [[523, 0, 0.18, "square", 0.35], [523, 0.18, 0.12, "square", 0.35], [523, 0.3, 0.12, "square", 0.35],
      [659, 0.45, 0.35, "square", 0.35], [784, 0.8, 0.2, "square", 0.35], [659, 1.0, 0.15, "square", 0.35], [1047, 1.15, 0.6, "square", 0.35]],
    tick: [[1200, 0, 0.05, "square", 0.2]],
    click: [[660, 0, 0.05, "sine", 0.3]]
  };

  // ---- recorded sound files ----
  // Two ways to play them, because browsers differ:
  //  * on a website (http/https): Web Audio buffers. Most reliable on iPads/iPhones, where sound
  //    is allowed for the whole visit after the first tap.
  //  * opened as a file (double-click): <audio> elements, a few per sound, each "unlocked" by the
  //    first tap or key press so Safari lets them play later (for example after a short delay).
  const WEB = /^https?:$/.test(location.protocol);
  const VOL = { click: 0.5, tick: 0.7, correct: 0.6, wrong: 0.8, sparkle: 0.5, stage: 0.55, fanfare: 0.65, encourage: 0.55, levelup: 0.5 };
  const sfxUrl = name => "audio/sfx/" + name + ".mp3";

  const bufs = {}, pending = {};
  function loadBuf(url) {
    if (url in bufs) return Promise.resolve(bufs[url]);
    if (pending[url]) return pending[url];
    if (!WEB || !ctx || !window.fetch) return Promise.resolve(null);
    pending[url] = fetch(url)
      .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((ok, bad) => ctx.decodeAudioData(ab, ok, bad)))
      .then(b => b, () => null)
      .then(b => { bufs[url] = b; delete pending[url]; return b; });
    return pending[url];
  }
  function playBuf(buf, vol, rate, onEnd) {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    if (rate && rate !== 1) src.playbackRate.value = rate;
    g.gain.value = vol;
    src.connect(g); g.connect(ctx.destination);
    if (onEnd) src.onended = onEnd;
    src.start(0);
    return { stop() { src.onended = null; try { src.stop(0); } catch (e) { /* already stopped */ } } };
  }
  const webReady = () => WEB && !!ctx && ctx.state === "running";

  const pool = {};
  Object.keys(VOL).forEach(name => {
    const entry = { list: [], i: 0, ok: true };
    pool[name] = entry;
    try {
      for (let i = 0; i < 3; i++) {
        const a = new Audio(sfxUrl(name));
        a.preload = "auto";
        a.addEventListener("error", () => { entry.ok = false; });
        if (DEBUG) a.addEventListener("playing", () => { if (!a.muted) console.log("SFX-PLAYING:", name, "(audio element)"); });
        entry.list.push(a);
      }
    } catch (e) { entry.ok = false; }
  });
  // Play each element once, silently, during the first tap/key press so it may play later.
  function unlockEl(a) {
    if (!a || a._unlocked) return;
    a._unlocked = true;
    try {
      a.muted = true;
      const pr = a.play();
      const done = () => { if (!a._used) { try { a.pause(); a.currentTime = 0; } catch (e) { /* ignore */ } } a.muted = false; };
      if (pr && pr.then) pr.then(done, () => { a.muted = false; }); else done();
    } catch (e) { a.muted = false; }
  }
  const unlockers = [];
  function unlockAll() {
    start();
    Object.keys(pool).forEach(n => pool[n].list.forEach(unlockEl));
    unlockers.forEach(f => { try { f(); } catch (e) { /* ignore */ } });
  }
  ["pointerdown", "touchend", "keydown"].forEach(ev => document.addEventListener(ev, unlockAll, { capture: true, once: true }));

  function playEl(name, rate) {
    const entry = pool[name];
    if (!entry || !entry.ok || !entry.list.length) return false;
    const a = entry.list[entry.i++ % entry.list.length];
    try {
      a._used = true;
      try { a.pause(); a.currentTime = 0; } catch (e) { /* not loaded yet */ }
      a.muted = false;
      a.volume = VOL[name];
      a.preservesPitch = a.mozPreservesPitch = a.webkitPreservesPitch = !(rate && rate !== 1);
      a.playbackRate = rate || 1;
      const pr = a.play();
      if (pr && pr.catch) pr.catch(() => {});
      return true;
    } catch (e) { return false; }
  }
  function playFile(name, rate) {
    if (webReady()) {
      const url = sfxUrl(name);
      if (bufs[url]) { playBuf(bufs[url], VOL[name], rate); if (DEBUG) console.log("SFX-PLAYING:", name, "(web audio)"); return true; }
      loadBuf(url);                       // ready for next time; use an <audio> element now
    }
    return playEl(name, rate);
  }
  function playCode(name) {
    start();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    (SONGS[name] || []).forEach(([f, t, d, type, v]) => tone(f, now + t, d, type, v));
  }

  // opts.streak: the sparkle climbs higher the longer the streak.
  function play(name, opts) {
    if (DEBUG) console.log("SOUND:", name, enabled ? "" : "(muted)");
    if (!enabled) return;
    start();
    if (name === "drumroll") { if (ctx) drumroll(ctx.currentTime + 0.01, 1.2); return; }
    if (name === "fanfare") {
      if (playFile("fanfare")) { if (ctx) tada(ctx.currentTime + 0.62); }
      else playCode("fanfare");
      return;
    }
    const rate = name === "sparkle" && opts && opts.streak ? 1 + Math.min(opts.streak, 15) * 0.04 : 1;
    if (!playFile(name, rate)) playCode(name);
  }
  return {
    start, play, setEnabled: v => { enabled = !!v; }, isEnabled: () => enabled,
    // shared with the teacher voice
    web: { ready: webReady, load: loadBuf, play: playBuf }, unlockEl, onUnlock: f => unlockers.push(f)
  };
})();

// Teacher voice: clips recorded ahead of time with the free Kokoro voice (audio/voice/*.mp3).
// Plays only while sounds are on and the voice is switched on. Falls back to the computer's
// built-in voice for the state cards if a clip can't play.
window.Voice = (function () {
  let enabled = true, cur = null, queue = [], timer = null, sinceLastPraise = 99, gen = 0;
  const DEBUG = /[?&]debug=1/.test(location.search);
  // One <audio> element for the voice (file mode), unlocked by the first tap like the sounds.
  const el = new Audio();
  Sound.onUnlock(() => { if (!el.src) el.src = "audio/sfx/tick.mp3"; Sound.unlockEl(el); });
  function stop() {
    gen++; queue = []; clearTimeout(timer);
    if (cur) { cur.stop(); cur = null; }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }
  function playKey(key, done, fail) {
    const url = "audio/voice/" + key + ".mp3", my = gen, W = Sound.web;
    if (W.ready()) {
      cur = { stop() {} };
      W.load(url).then(buf => {
        if (my !== gen) return;
        if (!buf) { fail(); return; }
        cur = W.play(buf, 1, 1, done);
        if (DEBUG) console.log("VOICE-PLAYING:", key, "(web audio)");
      });
      return;
    }
    el._used = true;
    el.onended = done;
    el.onerror = fail;
    el.onplaying = DEBUG ? () => console.log("VOICE-PLAYING:", key, "(audio element)") : null;
    el.muted = false; el.volume = 1;
    el.src = url;
    cur = { stop() { el.onended = null; el.onerror = null; try { el.pause(); } catch (e) { /* ignore */ } } };
    const pr = el.play();
    if (pr && pr.catch) pr.catch(() => {});
  }
  function next(fallback) {
    const key = queue.shift();
    if (!key) { cur = null; return; }
    if (DEBUG) console.log("VOICE:", key);
    playKey(key, () => next(), () => { cur = null; if (fallback) Speech.say(fallback); });
  }
  // keys: clip names, played one after another. force = the student asked for it (Hear it button).
  function say(keys, opts) {
    opts = opts || {};
    if (!opts.force && !(enabled && Sound.isEnabled())) return;
    stop();
    Sound.start();
    queue = [].concat(keys);
    const go = () => next(opts.fallback);
    if (opts.delay) {
      const t = window.App && App.token ? App.token() : null;
      timer = setTimeout(() => { if (t === null || App.alive(t)) go(); }, opts.delay);
    } else go();
  }
  const pick = (prefix, n) => prefix + (1 + Math.floor(Math.random() * n));
  // After a right answer: always cheer streaks of 5/10/15..., otherwise now and then.
  function praise(streak) {
    sinceLastPraise++;
    let key = null;
    if (streak && streak % 5 === 0) key = streak >= 15 ? "line-streak15" : "line-streak" + streak;
    else if (sinceLastPraise >= 3 && Math.random() < 0.35) key = pick("line-praise", 6);
    if (key) { sinceLastPraise = 0; say(key, { delay: 450 }); }
  }
  // After a wrong answer: a kind word now and then (not every time).
  function oops() { if (Math.random() < 0.34) say(pick("line-oops", 3), { delay: 500 }); }
  return {
    say, stop, praise, oops,
    line: (name, delay) => say("line-" + name, { delay: delay || 0 }),
    setEnabled: v => { enabled = !!v; }, isEnabled: () => enabled
  };
})();

// The computer's built-in voice: only used as a backup if a recorded clip is missing.
window.Speech = (function () {
  const ok = "speechSynthesis" in window;
  function say(text) {
    if (!ok) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = window.speechSynthesis.getVoices().find(x => /en[-_]US/i.test(x.lang));
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }
  if (ok) window.speechSynthesis.getVoices();
  return { say };
})();
