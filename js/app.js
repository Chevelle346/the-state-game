// Starts the game: progress, top bar, navigation, toasts, celebrations, debug helpers.
window.App = (function () {
  const E = window.Engine;
  const DEBUG = /[?&]debug=1/.test(location.search);
  const A = {};
  window.App = A;      // screens need App before this file finishes running
  let navToken = 0, toastTimer = null;

  A.P = Store.load();
  function applySettings() { Sound.setEnabled(A.P.sound !== false); Voice.setEnabled(A.P.voice !== false); }
  applySettings();

  A.save = () => Store.save(A.P);
  A.screen = function (newScreen) {
    if (newScreen !== false) window.scrollTo(0, 0);
    return document.getElementById("screen");
  };
  A.token = () => navToken;
  A.alive = t => t === navToken;
  A.go = function (fn, arg) {
    navToken++;
    Voice.stop();
    fn(arg);
    A.updateStats();
  };
  A.updateStats = function () {
    document.getElementById("stat-stars").textContent = "⭐ " + E.totalStars(A.P);
    document.getElementById("stat-points").textContent = "🏅 " + A.P.points;
    document.getElementById("stat-streak").textContent = "🔥 " + A.P.streak;
    document.getElementById("sound-btn").textContent = Sound.isEnabled() ? "🔊" : "🔇";
    const vb = document.getElementById("voice-btn");
    vb.textContent = Voice.isEnabled() ? "🗣️" : "🤐";
    vb.classList.toggle("off", !Voice.isEnabled() || !Sound.isEnabled());
    const n = Store.name();
    document.getElementById("home-link").textContent = "🗺️ " + (n ? n + "'s State Game" : "The State Game");
    document.title = n ? n + "'s State Game" : "The State Game";
  };
  A.toast = function (msg, ms) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, ms || 2200);
  };
  A.celebrate = function (size, sound) {
    Confetti.burst(size);
    if (sound) Sound.play(sound);
  };
  // Switch to the student with this name (or start a new one). Returns false for a blank name.
  A.useName = function (name) {
    if (!Store.useName(name)) return false;
    A.P = Store.load();
    applySettings();
    A.save(); A.updateStats();
    return true;
  };
  A.resetProgress = function () {
    const sound = A.P.sound, voice = A.P.voice;
    Store.reset();
    A.P = E.newProgress();
    A.P.sound = sound; A.P.voice = voice;
    A.save();
    A.updateStats();
  };

  // ----- debug helpers (only with ?debug=1 in the address; students never see these) -----
  let cur = null;
  A.debugCurrent = function (q, submit) { cur = { q, submit }; };
  if (DEBUG) {
    const right = q => q.kind === "match" ? Object.fromEntries(q.rows.map((r, i) => [i, r.answer]))
      : q.kind === "multi" ? q.options.filter(o => o.correct).map(o => o.value) : q.answer;
    const wrong = q => {
      if (q.kind === "match") { const bad = q.options.find(o => !q.rows.some(r => r.answer === o.value)) || q.options[0]; return Object.fromEntries(q.rows.map((r, i) => [i, bad.value])); }
      if (q.kind === "multi") { const o = q.options.find(x => !x.correct) || q.options[0]; return [o.value]; }
      if (q.kind === "map-click") return STATES.find(s => s.fips !== q.answer).fips;
      return q.choices.find(c => c.value !== q.answer).value;
    };
    window.Game = {
      get P() { return A.P; },
      get q() { return cur && cur.q; },
      right() { cur.submit(right(cur.q)); return cur.q.prompt; },
      wrong() { cur.submit(wrong(cur.q)); return cur.q.prompt; },
      passAll() { E.regions().forEach(r => { E.rp(A.P, r.id).test.passed = true; }); A.save(); A.go(Screens.home); },
      E, Screens, App: A
    };
    console.log("DEBUG mode: window.Game.right() / .wrong() answer the current question.");
  }

  // ----- wire up the top bar -----
  document.getElementById("home-link").onclick = () => A.go(Screens.home);
  document.getElementById("sound-btn").onclick = () => {
    Sound.setEnabled(!Sound.isEnabled());
    A.P.sound = Sound.isEnabled();
    A.save(); A.updateStats();
    if (Sound.isEnabled()) Sound.play("correct"); else Voice.stop();
  };
  document.getElementById("voice-btn").onclick = () => {
    Voice.setEnabled(!Voice.isEnabled());
    A.P.voice = Voice.isEnabled();
    A.save(); A.updateStats();
    if (!Sound.isEnabled()) A.toast("Turn on sounds (🔊) to hear the teacher voice.");
    else if (Voice.isEnabled()) Voice.line("praise4");
    else { Voice.stop(); A.toast("Teacher voice is off. Sound effects stay on."); }
  };
  document.getElementById("parent-btn").onclick = () => Screens.parent();
  document.addEventListener("click", () => Sound.start(), { once: true });

  A.save();           // also shows the warning banner right away if saving doesn't work
  A.go(Screens.title);
  return A;
})();
