// All the game's screens. Uses App (app.js) for progress, saving, navigation and celebrations.
window.Screens = (function () {
  const E = window.Engine;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const P = () => App.P;
  const STAGE_INFO = [
    { key: "s1", name: "Learn", desc: "Meet each state: its number, capital, and a memory trick" },
    { key: "s2", name: "Find It", desc: "Find states on the map and match their numbers" },
    { key: "s3", name: "Capitals Ladder", desc: "State → capital, then flip it around, then mix it up" },
    { key: "s4", name: "Test-Style Practice", desc: "The real test's question types (80% to finish)" }
  ];

  function starsHtml(n, max) {
    let s = "";
    for (let i = 0; i < max; i++) s += `<span class="${i < n ? "on" : "off"}">★</span>`;
    return `<div class="stars">${s}</div>`;
  }

  // ---------- answer text helpers ----------
  function choiceLabel(q, value) {
    if (q.kind === "map-click") return E.state(value) ? E.state(value).name : "(nothing)";
    const c = (q.choices || []).find(x => x.value === value);
    return c ? c.label : "(no answer)";
  }
  function optLabel(q, value) {
    const o = q.options.find(x => x.value === value);
    return o ? o.label : "(blank)";
  }
  function trickFor(q) {
    if (q.bonus || !q.fips) return "";
    const st = E.state(q.fips);
    return st && st.trick ? st.trick : "";
  }

  // ======================================================================
  // Question renderer. opts: { mode: "practice"|"test"|"timed", onSubmit(resp) }
  // Returns { showFeedback(result) }.
  // ======================================================================
  function renderQuestion(host, q, opts) {
    const hasMap = !!q.map;
    host.innerHTML =
      `<div class="qgrid${hasMap ? "" : " nomap"}">` +
      (hasMap ? `<div class="mapbox" id="qmap"></div>` : "") +
      `<div class="qside card"><div class="prompt${q.bonus ? " bonus" : ""}">${esc(q.prompt)}</div>` +
      (q.bonus && opts.mode === "test" ? `<div class="hint">Extra points don't count against your score.</div>` : "") +
      `<div id="qanswers"></div><div id="qfeedback"></div><div class="actions" id="qactions"></div></div></div>`;
    const answersEl = host.querySelector("#qanswers");
    const actionsEl = host.querySelector("#qactions");
    let locked = false, mapCtl = null, chosen = null;
    const submit = resp => { if (locked) return; locked = true; chosen = resp; opts.onSubmit(resp); };

    if (hasMap) {
      mapCtl = GameMap.render(host.querySelector("#qmap"), Object.assign({}, q.map, {
        clickable: q.kind === "map-click",
        onClick: q.kind === "map-click" ? fips => { if (fips !== "11") submit(fips); } : null
      }));
    }

    let ctl = {};
    if (q.kind === "mc") {
      answersEl.innerHTML = `<div class="choices">` +
        q.choices.map((c, i) => `<button class="choice" data-i="${i}">${esc(c.label)}</button>`).join("") + `</div>`;
      const btns = [...answersEl.querySelectorAll(".choice")];
      if (opts.mode === "test") {
        let sel = null;
        actionsEl.innerHTML = `<button class="btn" id="qnext" disabled>Next ➜</button>`;
        btns.forEach(b => b.onclick = () => {
          btns.forEach(x => x.classList.remove("selected"));
          b.classList.add("selected"); sel = q.choices[+b.dataset.i].value;
          actionsEl.querySelector("#qnext").disabled = false; Sound.play("click");
        });
        actionsEl.querySelector("#qnext").onclick = () => sel !== null && submit(sel);
      } else {
        btns.forEach(b => b.onclick = () => submit(q.choices[+b.dataset.i].value));
      }
      ctl.showFeedback = res => {
        btns.forEach(b => {
          b.disabled = true;
          const v = q.choices[+b.dataset.i].value;
          if (v === q.answer) b.classList.add("right");
          else if (v === chosen) b.classList.add("wrong");
        });
      };
    } else if (q.kind === "map-click") {
      answersEl.innerHTML = `<div class="hint">Click the state on the map.</div>`;
      ctl.showFeedback = res => {
        if (!mapCtl) return;
        mapCtl.mark(q.answer, "right");
        if (!res.correct && E.state(chosen)) mapCtl.mark(chosen, "wrong");
      };
    } else if (q.kind === "match") {
      const assign = {};
      let active = 0;
      function draw() {
        const used = new Set(Object.values(assign));
        answersEl.innerHTML = `<div class="match">` + q.rows.map((r, i) =>
          `<div class="mrow"><button class="mleft${active === i && !locked ? " active" : ""}" data-row="${i}">` +
          (r.color ? `<span class="swatchdot" style="background:${r.color}"></span>` : "") + `${esc(r.left)}</button>` +
          `<div class="mline"></div><button class="mslot${assign[i] !== undefined ? " filled" : ""}" data-slot="${i}">` +
          (assign[i] !== undefined ? esc(optLabel(q, assign[i])) : "tap an answer below") + `</button></div>`).join("") + `</div>` +
          `<div class="bank">` + q.options.map((o, j) =>
            `<button class="opt${used.has(o.value) ? " used" : ""}" data-opt="${j}" ${used.has(o.value) || locked ? "disabled" : ""}>${esc(o.label)}</button>`).join("") + `</div>` +
          `<div class="hint">Tap a row, then tap its answer. Tap a filled answer to take it back.</div>`;
        answersEl.querySelectorAll(".mleft").forEach(b => b.onclick = () => { if (locked) return; active = +b.dataset.row; draw(); });
        answersEl.querySelectorAll(".mslot").forEach(b => b.onclick = () => {
          if (locked) return;
          const i = +b.dataset.slot;
          if (assign[i] !== undefined) delete assign[i];
          active = i; draw();
        });
        answersEl.querySelectorAll(".opt").forEach(b => b.onclick = () => {
          if (locked) return;
          let row = active;
          if (row === null || assign[row] !== undefined) row = q.rows.findIndex((_, i) => assign[i] === undefined);
          if (row < 0) return;
          assign[row] = q.options[+b.dataset.opt].value;
          Sound.play("click");
          const nextEmpty = q.rows.findIndex((_, i) => assign[i] === undefined);
          active = nextEmpty >= 0 ? nextEmpty : null;
          draw();
        });
        const btn = actionsEl.querySelector("#qcheck");
        if (btn) btn.disabled = Object.keys(assign).length < q.rows.length;
      }
      actionsEl.innerHTML = `<button class="btn" id="qcheck" disabled>${opts.mode === "test" ? "Next ➜" : "Check ✓"}</button>`;
      actionsEl.querySelector("#qcheck").onclick = () => submit(Object.assign({}, assign));
      draw();
      ctl.showFeedback = res => {
        locked = true; draw();
        answersEl.querySelectorAll(".mslot").forEach(b => {
          const i = +b.dataset.slot;
          const ok = res.rows[i];
          b.classList.add(ok ? "right" : "wrong");
          if (!ok) b.innerHTML += `<span class="fix">✓ ${esc(optLabel(q, q.rows[i].answer))}</span>`;
        });
        actionsEl.querySelector("#qcheck") && actionsEl.querySelector("#qcheck").remove();
      };
    } else if (q.kind === "multi") {
      const sel = new Set();
      answersEl.innerHTML = `<div class="choices multi">` +
        q.options.map((o, i) => `<button class="choice" data-i="${i}">${esc(o.label)}</button>`).join("") + `</div>`;
      const btns = [...answersEl.querySelectorAll(".choice")];
      actionsEl.innerHTML = `<button class="btn" id="qcheck" disabled>${opts.mode === "test" ? "Next ➜" : "Check ✓"}</button>`;
      const cb = actionsEl.querySelector("#qcheck");
      btns.forEach(b => b.onclick = () => {
        const v = q.options[+b.dataset.i].value;
        if (sel.has(v)) sel.delete(v); else sel.add(v);
        b.classList.toggle("selected"); cb.disabled = sel.size === 0; Sound.play("click");
      });
      cb.onclick = () => submit([...sel]);
      ctl.showFeedback = res => {
        btns.forEach(b => {
          b.disabled = true;
          const o = q.options[+b.dataset.i];
          if (o.correct) b.classList.add("right");
          else if (sel.has(o.value)) b.classList.add("wrong");
        });
        cb.remove();
      };
    }

    // Shared feedback message for practice modes.
    const baseShow = ctl.showFeedback;
    ctl.showFeedback = function (res, extraMsg) {
      baseShow(res);
      const fb = host.querySelector("#qfeedback");
      if (res.correct) {
        fb.innerHTML = `<div class="feedback good">✅ Correct! ${extraMsg || ""}${q.bonus && q.why ? `<span class="trick">${esc(q.why)}</span>` : ""}</div>`;
      } else {
        let ans = "";
        if (q.kind === "mc" || q.kind === "map-click") ans = ` The answer is <b>${esc(q.kind === "map-click" ? E.state(q.answer).name : choiceLabel(q, q.answer))}</b>.`;
        else if (q.kind === "match") ans = ` You got ${res.correctUnits} of ${res.units}. The right answers are shown in green.`;
        else ans = ` The right answers are shown in green.`;
        const t = trickFor(q);
        fb.innerHTML = `<div class="feedback bad">Not quite.${ans}${t ? `<span class="trick">💡 ${esc(t)}<button class="hear" id="hear" title="Hear the memory trick">🔈 Hear it</button></span>` : ""}${q.bonus && q.why ? `<span class="trick">${esc(q.why)}</span>` : ""}</div>`;
        const hb = fb.querySelector("#hear");
        if (hb) hb.onclick = () => Voice.say("trick-" + q.fips, { force: true });
      }
      // make sure the message and the Next button are on screen
      setTimeout(() => { const a = host.querySelector("#qactions"); (a || fb).scrollIntoView({ block: "nearest", behavior: "smooth" }); }, 30);
    };
    ctl.actionsEl = actionsEl;
    App.debugCurrent(q, submit);
    return ctl;
  }

  // ======================================================================
  // Screens
  // ======================================================================
  const S = {};

  S.title = function () {
    const scr = App.screen();
    const others = Store.students();
    scr.innerHTML = `<div class="title-screen"><h1>🗺️ The State Game</h1>
      <div class="sub">Learn all 50 states, their numbers, capitals, and regions!</div>
      <form class="card name-card" id="nameform" autocomplete="off">
        <label for="sname">Student's name</label>
        <div class="row"><input id="sname" maxlength="20" placeholder="Type your name" value="${esc(Store.name())}">
          <button class="btn big" type="submit" id="start">▶ Start</button></div>
        <div class="nmsg" id="nmsg"></div>
        ${others.length > 1 || (others.length === 1 && !Store.name()) ? `<div class="pick">Saved players: ${others.map(s =>
          `<button type="button" class="btn secondary" data-name="${esc(s.name)}">${esc(s.name)}</button>`).join("")}</div>` : ""}
      </form>
      <div class="title-map mapbox" id="tmap"></div></div>`;
    GameMap.render(scr.querySelector("#tmap"), { colored: true });
    const input = scr.querySelector("#sname");
    let greeted = false;
    scr.querySelector("#nameform").addEventListener("pointerdown", () => {
      if (greeted) return; greeted = true;
      if (!Store.name()) { Sound.start(); Voice.line("welcome"); }
    });
    function begin(name) {
      name = Store.clean(name);
      if (!name) { scr.querySelector("#nmsg").textContent = "Please type your name first."; Sound.play("wrong"); input.focus(); return; }
      if (Store.whoIs(name) === "new" && !confirm(`Start a new player named "${name}"?\n\nSaved players: ${others.map(s => s.name).join(", ")}\n(Press Cancel to go back.)`)) { input.focus(); return; }
      App.useName(name);
      const returning = P().points > 0;
      Sound.start(); Sound.play("stage");
      App.go(S.home);
      App.toast(`${returning ? "Welcome back" : "Hi"}, ${name}! 👋`);
      if (returning) Voice.line("welcome_back", 700);
    }
    scr.querySelector("#nameform").onsubmit = e => { e.preventDefault(); begin(input.value); };
    scr.querySelectorAll("[data-name]").forEach(b => b.onclick = () => begin(b.dataset.name));
    if (!Store.name()) input.focus();
  };

  // Test dates for the current player: their own (set in the grown-up menu) or the starting ones.
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const okDate = d => typeof d === "string" && DATE_RE.test(d) ? d : "";
  function testDates() {
    const mine = P().dates;
    const src = mine && typeof mine === "object" && !Array.isArray(mine) ? mine : (window.TEST_DATES || {});
    const regions = {};
    E.regions().forEach(r => { const d = okDate(src.regions && src.regions[r.id]); if (d) regions[r.id] = d; });
    return { show: src.show !== false, regions, final: okDate(src.final) };
  }

  function dateBanner() {
    const td = testDates();
    if (!td.show) return "";
    const list = E.regions().filter(r => td.regions[r.id]).map(r => ({ date: td.regions[r.id], label: r.name + " test" }));
    if (td.final) list.push({ date: td.final, label: "Final States & Capitals test" });
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const up = list.map(t => {
      const [y, m, d] = t.date.split("-").map(Number);
      const dt = new Date(y, m - 1, d);
      return { label: t.label, dt, days: Math.round((dt - today) / 86400000) };
    }).filter(t => t.days >= 0).sort((a, b) => a.days - b.days).slice(0, 3);
    if (!up.length) return "";
    return `<div class="banner">📅 ` + up.map(t =>
      `${esc(t.label)}: ${t.dt.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })} ` +
      `(${t.days === 0 ? "TODAY!" : t.days === 1 ? "tomorrow" : "in " + t.days + " days"})`).join(" &nbsp;•&nbsp; ") + `</div>`;
  }

  S.home = function () {
    const p = P();
    const scr = App.screen();
    const cards = E.regions().map(r => {
      const rp = E.rp(p, r.id);
      const frac = E.regionProgressFraction(p, r.id);
      return `<button class="region-card" style="--rc:${r.color}" data-r="${r.id}">
        <span class="badge">${rp.test.passed ? "🏆" : ""}</span>
        <div class="name">${esc(r.name)}</div>
        <div class="meta">${E.regionCount(r.id)} states · ⭐ ${E.regionStars(p, r.id)}${rp.test.best ? ` · best test ${rp.test.best}%` : ""}</div>
        <div class="bar"><i style="width:${Math.round(frac * 100)}%"></i></div></button>`;
    }).join("");
    const unlocked = E.bossUnlocked(p);
    const passedCount = E.regions().filter(r => E.regionPassed(p, r.id)).length;
    const who = Store.name();
    scr.innerHTML = dateBanner() + (who ? `<div class="hello">👋 Hi, ${esc(who)}! <button class="linkbtn" id="switch">Not ${esc(who)}? Change player</button></div>` : "") + `<div class="home-grid">
      <div><div class="mapbox" id="hmap"></div><div class="hint">Tip: click a region on the map or a card to start.</div></div>
      <div><h2>Regions</h2><div class="region-cards">${cards}</div>
        <div class="special">
          <button class="btn secondary" id="all-timed">⏱️ All-States 60-Second Challenge ${p.allTimedBest ? `(best ${p.allTimedBest})` : ""}</button>
          <button class="btn secondary" id="final-practice">📝 Final Test Practice (all 50 states)</button>
          <button class="boss-btn${unlocked ? "" : " locked"}" id="boss">${unlocked ? "🐉 FINAL BOSS TEST" : `🔒 Final Boss — pass all 7 region tests (${passedCount}/7)`}${p.boss.passed ? " 🏆" : ""}</button>
        </div></div></div>`;
    GameMap.render(scr.querySelector("#hmap"), {
      colored: true, clickable: true,
      onClick: fips => { const st = E.state(fips); if (st) App.go(S.region, st.region); }
    });
    scr.querySelectorAll(".region-card").forEach(b => b.onclick = () => App.go(S.region, b.dataset.r));
    if (scr.querySelector("#switch")) scr.querySelector("#switch").onclick = () => App.go(S.title);
    scr.querySelector("#all-timed").onclick = () => App.go(S.timed, null);
    scr.querySelector("#final-practice").onclick = () => App.go(S.fixedPractice, {
      title: "Final Test Practice", questions: E.bossQuestions(), back: () => App.go(S.home)
    });
    scr.querySelector("#boss").onclick = () => {
      if (!E.bossUnlocked(P())) { App.toast(`Pass all 7 region tests to unlock the Final Boss! (${passedCount}/7 so far)`); Sound.play("wrong"); Voice.line("locked"); return; }
      App.go(S.testIntro, null);
    };
  };

  S.region = function (rid) {
    const p = P(), r = E.region(rid), rp = E.rp(p, rid);
    p.lastRegion = rid; App.save();
    const scr = App.screen();
    const ladderInfo = rp.s3.done ? "Finished!" : `Step ${E.RUNGS[rp.s3.rung]} of 4: ${E.RUNG_NAMES[rp.s3.rung]}`;
    const weak = E.weakItems(p, rid);
    const earlier = E.earlierRegions(rid).map(id => E.region(id).name);
    const stages = STAGE_INFO.map((s, i) => `<button class="stage${rp[s.key].done ? " done" : ""}" data-stage="${i + 1}">
        <span class="num">${rp[s.key].done ? "✓" : i + 1}</span>
        <span class="txt"><b>${s.name}</b><span>${i === 2 ? ladderInfo : s.desc}${i === 3 && rp.s4.best ? ` · best ${rp.s4.best}%` : ""}</span></span></button>`).join("");
    scr.innerHTML = `<button class="btn secondary back" id="back">← All regions</button>
      <div class="region-head"><span class="swatch" style="background:${r.color}"></span><h1 style="margin:0">${esc(r.name)}</h1>
      <span class="muted">${r.alt.length ? "also called " + r.alt.map(esc).join(", ") : ""}</span></div>
      <div class="region-grid"><div class="mapbox" id="rmap"></div>
      <div class="stage-list">${stages}
        ${weak.length ? `<button class="stage warm" id="warm"><span class="num">💪</span><span class="txt"><b>Warm-up: ${Math.min(5, weak.length)} tricky ones</b><span>Practice the ones you missed before</span></span></button>` : ""}
        <button class="stage" id="timed"><span class="num">⏱️</span><span class="txt"><b>60-Second Challenge</b>
          <span>Bonus ⭐ for ${E.regionCount(rid) + 2} right${rp.timedBest ? ` · your best: ${rp.timedBest}` : ""}${rp.timedStar ? " · ⭐ earned" : ""}</span></span></button>
        <button class="stage test${rp.test.passed ? " passed" : ""}" id="test"><span class="num">${rp.test.passed ? "🏆" : "📝"}</span><span class="txt"><b>${esc(r.name)} Region Test</b>
          <span>70% to pass${earlier.length ? " · includes review of earlier regions" : ""}${rp.test.best ? ` · best ${rp.test.best}%` : ""}</span></span></button>
      </div></div>`;
    GameMap.render(scr.querySelector("#rmap"), { view: "region", regionId: rid, focusRegion: rid, numbers: true });
    scr.querySelector("#back").onclick = () => App.go(S.home);
    scr.querySelectorAll("[data-stage]").forEach(b => b.onclick = () => {
      const n = +b.dataset.stage;
      if (n === 1) App.go(S.learn, rid);
      if (n === 2) App.go(S.practice, rp.s2.done
        ? { title: `Find It · ${r.name}`, rid, session: E.stage2Session(P(), rid), doneMsg: "Find It practice done! 🎉" }
        : { title: `Find It · ${r.name}`, rid, session: E.stage2Session(P(), rid), doneStage: "Find It" });
      if (n === 3) App.go(S.practice, rp.s3.done
        ? { title: `Capitals Ladder · ${r.name}`, rid, session: new E.LadderSession(P(), rid, { replay: true }), doneMsg: "Ladder practice done! 🎉", ladder: true }
        : { title: `Capitals Ladder · ${r.name}`, rid, session: new E.LadderSession(P(), rid), doneStage: "Capitals Ladder", ladder: true });
      if (n === 4) App.go(S.fixedPractice, { title: `Test-Style Practice · ${r.name}`, rid, questions: E.stage4Questions(rid), stage4: true, back: () => App.go(S.region, rid) });
    });
    const w = scr.querySelector("#warm");
    if (w) w.onclick = () => App.go(S.practice, { title: `Warm-up · ${r.name}`, rid, session: E.warmupSession(P(), rid), doneMsg: "Warm-up done! 💪" });
    scr.querySelector("#timed").onclick = () => App.go(S.timed, rid);
    scr.querySelector("#test").onclick = () => App.go(S.testIntro, rid);
  };

  // ---------- Stage 1: Learn ----------
  S.learn = function (rid) {
    const p = P(), r = E.region(rid), rp = E.rp(p, rid);
    const states = E.statesIn(rid);
    const scr = App.screen();
    scr.innerHTML = `<button class="btn secondary back" id="back">← ${esc(r.name)}</button>
      <div class="qhead"><h2>Learn · ${esc(r.name)}</h2><span class="count" id="opened"></span></div>
      <div class="region-grid"><div class="mapbox" id="lmap"></div>
      <div><div class="card learn-card" id="info"><div class="prompt">Click each state on the map to meet it!</div>
        <div class="muted">States in this region: ${states.map(s => esc(s.name)).join(", ")}</div></div>
      <div class="actions" id="lact"></div></div></div>`;
    scr.querySelector("#back").onclick = () => App.go(S.region, rid);
    let mapCtl;
    function drawMap() {
      mapCtl = GameMap.render(scr.querySelector("#lmap"), { view: "region", regionId: rid, numbers: true, clickable: true, showNames: true, onClick: show });
      rp.s1.opened.forEach(f => { if (E.state(f)) mapCtl.mark(f, "opened"); });
    }
    function update() {
      scr.querySelector("#opened").textContent = `Met ${rp.s1.opened.length} of ${states.length}`;
      const act = scr.querySelector("#lact");
      if (rp.s1.opened.length >= states.length) {
        act.innerHTML = `<button class="btn gold big" id="qc">${rp.s1.done ? "Do the Quick Check again" : "Quick Check ➜"}</button>`;
        act.querySelector("#qc").onclick = () => App.go(S.practice, {
          title: `Quick Check · ${r.name}`, rid, session: E.quickCheckSession(P(), rid), noPenalty: true,
          doneStage: rp.s1.done ? null : "Learn", doneMsg: "Quick Check done! 🎉"
        });
      }
    }
    function show(fips) {
      const st = E.state(fips);
      if (!st || st.region !== rid) {
        if (st) scr.querySelector("#info").innerHTML = `<div class="prompt">${esc(st.name)} is in the ${esc(E.region(st.region).name)} region, not this one.</div>`;
        return;
      }
      if (!rp.s1.opened.includes(fips)) { rp.s1.opened.push(fips); App.save(); Sound.play("click"); }
      scr.querySelector("#info").innerHTML = `<div class="bignum">Map number #${st.num}</div>
        <div class="sname">${esc(st.name)}</div>
        <div class="cap">Capital: ${esc(st.capital)}${st.capital === "St. Paul" ? " (Saint Paul)" : ""}</div>
        <div class="abbr">Abbreviation (bonus): ${st.abbr}</div>
        <div class="trick">💡 ${esc(st.trick)}</div>
        <div class="actions"><button class="btn secondary" id="say">🔈 Hear it again</button></div>`;
      const read = force => Voice.say(["card-" + fips, "trick-" + fips],
        { force, fallback: `${st.name}. Number ${st.num}. The capital is ${st.capital}.` });
      scr.querySelector("#say").onclick = () => read(true);
      read(false);
      drawMap(); update();
    }
    drawMap(); update();
  };

  // ---------- generic practice runner (stage 2, ladder, quick check, fix-it, warm-up) ----------
  S.practice = function (cfg) {
    const sess = cfg.session;
    const token = App.token();
    function step() {
      if (!App.alive(token)) return;
      const q = sess.next();
      if (!q) { finish(); return; }
      const scr = App.screen();
      const pr = sess.progress ? sess.progress() : null;
      const rungTxt = cfg.ladder ? `<span class="rung">Step ${E.RUNGS[sess.rung()]}: ${E.RUNG_NAMES[sess.rung()]}</span>` : "";
      scr.innerHTML = `<button class="btn secondary back" id="back">← Back</button>
        <div class="qhead"><h2>${esc(cfg.title)}</h2>${rungTxt}
        <div class="pbar bar"><i style="width:${pr ? Math.round((pr.done / Math.max(1, pr.total)) * 100) : 0}%"></i></div>
        <span class="count">${pr ? `${pr.done} / ${pr.total}${cfg.ladder ? " this step" : cfg.noPenalty ? " done" : " learned"}` : ""}</span></div><div id="qhost"></div>`;
      scr.querySelector("#back").onclick = () => cfg.rid ? App.go(S.region, cfg.rid) : App.go(S.home);
      const ctl = renderQuestion(scr.querySelector("#qhost"), q, {
        mode: "practice",
        onSubmit(resp) {
          const out = sess.answer(resp);
          const res = out.result;
          let msg = "";
          if (q.bonus) {
            if (res.correct) { Sound.play("sparkle", { streak: 8 }); msg = "Bonus star! ⭐"; Voice.line("bonus_right", 400); }
            else Sound.play("wrong");
          } else if (!cfg.noPenalty || res.correct) {
            const a = E.award(P(), res.correct, 1);
            if (res.correct) {
              msg = `+${a.gained}`;
              Sound.play(a.streakBonus ? "sparkle" : "correct", { streak: a.streak });
              if (a.streakBonus) msg += ` 🔥 ${a.streak} in a row!`;
              Voice.praise(a.streak);
            } else { Sound.play("wrong"); Voice.oops(); }
          } else { Sound.play("wrong"); Voice.oops(); }
          App.save(); App.updateStats();
          ctl.showFeedback(res, msg);
          let delay = res.correct ? 1000 : 0;
          const ev = out.events || [];
          if (ev.includes("rungUp")) { App.toast(`⬆️ Level up! Next: ${E.RUNG_NAMES[sess.rung()]}`, 2200); Sound.play("levelup"); Sound.play("stage"); Voice.line("levelup", 300); Confetti.burst("small"); delay = 2000; }
          if (ev.includes("rungUpCap")) { App.toast(`Moving up! We'll keep practicing the tricky ones later.`, 2400); delay = 2200; }
          if (ev.includes("rungRepeat")) { App.toast(`You got ${out.attemptScore.correct} of ${out.attemptScore.total} on the first try. Let's do this step once more!`, 2600); delay = Math.max(delay, 2200); }
          if (ev.includes("dropBack")) { App.toast(`Let's go back one step and practice a little more. You've got this!`, 2600); delay = Math.max(delay, 2200); }
          if (delay && res.correct) setTimeout(step, delay);
          else {
            ctl.actionsEl.innerHTML = `<button class="btn" id="qn">Next ➜</button>`;
            const nb = ctl.actionsEl.querySelector("#qn");
            nb.onclick = step; nb.focus();
          }
        }
      });
    }
    function finish() {
      App.save();
      if (cfg.doneStage) S.stageComplete(cfg.rid, cfg.doneStage);
      else if (cfg.onDone) cfg.onDone();
      else { App.go(S.region, cfg.rid); App.toast(cfg.doneMsg || "All done! 🎉"); Sound.play("stage"); Voice.line("practice_done", 300); }
    }
    step();
  };

  S.stageComplete = function (rid, name) {
    const scr = App.screen();
    scr.innerHTML = `<div class="card results"><div class="verdict">🎉 ${esc(name)} complete${Store.name() ? ", " + esc(Store.name()) : ""}!</div>
      ${starsHtml(1, 1)}<p class="muted">You earned a star for finishing this stage.</p>
      <div class="row" style="justify-content:center"><button class="btn big" id="cont">Continue ➜</button></div></div>`;
    App.celebrate("big", "stage");
    Voice.line("stage_done", 900);
    scr.querySelector("#cont").onclick = () => App.go(S.region, rid);
  };

  // ---------- fixed list with feedback each screen (stage 4, final practice) ----------
  S.fixedPractice = function (cfg) {
    const sess = new E.FixedSession(P(), cfg.questions, { mode: "practice" });
    const token = App.token();
    function step() {
      if (!App.alive(token)) return;
      const q = sess.next();
      if (!q) { done(); return; }
      const pr = sess.progress();
      const scr = App.screen();
      scr.innerHTML = `<button class="btn secondary back" id="back">← Back</button>
        <div class="qhead"><h2>${esc(cfg.title)}</h2><div class="pbar bar"><i style="width:${Math.round(pr.done / pr.total * 100)}%"></i></div>
        <span class="count">${pr.done} of ${pr.total} answered</span></div><div id="qhost"></div>`;
      scr.querySelector("#back").onclick = cfg.back;
      const ctl = renderQuestion(scr.querySelector("#qhost"), q, {
        mode: "practice",
        onSubmit(resp) {
          const out = sess.answer(resp);
          const res = out.result;
          if (q.bonus) Sound.play(res.correct ? "sparkle" : "wrong", { streak: 8 });
          else { Sound.play(res.correct ? "correct" : "wrong"); if (!res.correct) E.award(P(), false); }
          if (res.correct) Voice.praise(0); else Voice.oops();
          App.save(); App.updateStats();
          ctl.showFeedback(res, q.kind === "match" ? `${res.correctUnits} of ${res.units} right` : "");
          if (res.correct && q.kind === "mc") setTimeout(step, 1000);
          else { ctl.actionsEl.innerHTML = `<button class="btn" id="qn">Next ➜</button>`; ctl.actionsEl.querySelector("#qn").onclick = step; }
        }
      });
    }
    function done() {
      const res = sess.results();
      if (cfg.stage4) {
        const rec = E.recordStage4(P(), cfg.rid, res);
        App.save(); App.updateStats();
        if (rec.nowDone) { S.stageComplete(cfg.rid, "Test-Style Practice"); return; }
        S.results({ title: "Test-Style Practice", res, practice: true, need: 80,
          message: rec.passed ? "Great job! You already finished this stage." : "You need 80% to finish this stage. Try again — the questions change each time!",
          again: () => App.go(S.fixedPractice, Object.assign({}, cfg, { questions: E.stage4Questions(cfg.rid) })),
          back: () => App.go(S.region, cfg.rid) });
      } else {
        P().points += res.correct * 10; App.save(); App.updateStats();
        S.results({ title: cfg.title, res, practice: true, need: 70,
          message: res.passed ? "You'd pass the real final with this score! Keep it up." : "Keep practicing — look at the ones you missed below.",
          again: () => App.go(S.fixedPractice, Object.assign({}, cfg, { questions: E.bossQuestions() })), back: cfg.back });
      }
    }
    step();
  };

  // ---------- tests ----------
  S.testIntro = function (rid) {
    const boss = rid === null;
    const r = boss ? null : E.region(rid);
    const qs = boss ? E.bossQuestions() : E.regionTestQuestions(rid);
    const total = qs.reduce((a, q) => a + q.units, 0);
    const scr = App.screen();
    const earlier = boss ? [] : E.earlierRegions(rid).map(id => E.region(id).name);
    scr.innerHTML = `<button class="btn secondary back" id="back">← Back</button>
      <div class="card results"><div class="verdict">${boss ? "🐉 FINAL BOSS TEST" : `📝 ${esc(r.name)} Region Test`}</div>
      <p style="font-size:21px">${total} answers to get right · You need <b>${Math.ceil(total * 0.7)}</b> (70%) to pass.</p>
      ${boss ? "<p>All 50 states, capitals, numbers, and regions — just like your real final test.</p>" :
        earlier.length ? `<p>Mostly ${esc(r.name)}, plus some review from: ${earlier.map(esc).join(", ")}.</p>` : ""}
      <p class="muted">No hints during the test — you'll see what you missed at the end.<br>If you leave in the middle, the test starts over next time.</p>
      <button class="btn big gold" id="go">Start the test ➜</button></div>`;
    scr.querySelector("#back").onclick = () => boss ? App.go(S.home) : App.go(S.region, rid);
    scr.querySelector("#go").onclick = () => App.go(S.test, { rid, questions: qs, boss });
    Voice.line(boss ? "boss_intro" : "test_intro", 300);
  };

  S.test = function (cfg) {
    const sess = new E.FixedSession(P(), cfg.questions, { mode: "test" });
    const token = App.token();
    const title = cfg.boss ? "🐉 Final Boss Test" : `${E.region(cfg.rid).name} Region Test`;
    function step() {
      if (!App.alive(token)) return;
      const q = sess.next();
      if (!q) { finish(); return; }
      const pr = sess.progress();
      const scr = App.screen();
      scr.innerHTML = `<div class="qhead"><h2>${esc(title)}</h2><div class="pbar bar"><i style="width:${Math.round(pr.done / pr.total * 100)}%"></i></div>
        <span class="count">${pr.done} of ${pr.total} answered</span>
        <button class="btn secondary" id="quit">Quit</button></div><div id="qhost"></div>`;
      scr.querySelector("#quit").onclick = () => { if (confirm("Quit the test? It will start over next time.")) cfg.boss ? App.go(S.home) : App.go(S.region, cfg.rid); };
      renderQuestion(scr.querySelector("#qhost"), q, {
        mode: "test",
        onSubmit(resp) { sess.answer(resp); App.save(); setTimeout(step, 120); }
      });
    }
    function finish() {
      const res = sess.results();
      let first;
      if (cfg.boss) first = E.recordBoss(P(), res).firstPass;
      else first = E.recordTest(P(), cfg.rid, res).firstPass;
      App.save(); App.updateStats();
      S.results({ title, res, boss: cfg.boss, rid: cfg.rid, firstPass: first });
    }
    step();
  };

  function reviewHtml(review) {
    const items = [];
    for (const l of review) {
      const q = l.q;
      if (q.kind === "mc" || q.kind === "map-click") {
        items.push(`${esc(q.prompt)} → <b>${esc(choiceLabel(q, q.answer))}</b> <span class="muted">(you said <s>${esc(choiceLabel(q, l.resp))}</s>)</span>`);
      } else if (q.kind === "match") {
        q.rows.forEach((row, i) => {
          if (!l.res.rows[i]) items.push(`${row.color ? `<span class="swatchdot" style="background:${row.color}"></span>` : ""}${esc(row.left)} → <b>${esc(optLabel(q, row.answer))}</b> <span class="muted">(you said <s>${esc(optLabel(q, l.resp[i]))}</s>)</span>`);
        });
      } else if (q.kind === "multi") {
        items.push(`${esc(q.prompt)} → correct: <b>${q.options.filter(o => o.correct).map(o => esc(o.label)).join(", ")}</b>`);
      }
    }
    return items.length ? `<h3 style="margin-top:18px">What to practice</h3><div class="review">${items.map(t => `<div class="item">${t}</div>`).join("")}</div>` : "";
  }

  S.results = function (cfg) {
    const res = cfg.res;
    const scr = App.screen();
    const pass = cfg.practice ? res.correct * 100 >= (cfg.need || 70) * res.total : res.passed;
    let verdict, extra = "", buttons = "";
    if (cfg.practice) {
      verdict = pass ? "🎉 Nice work!" : "Keep going!";
      buttons = `<button class="btn" id="again">Try again</button><button class="btn secondary" id="back">Back</button>`;
      extra = `<p>${esc(cfg.message || "")}</p>`;
    } else if (cfg.boss) {
      verdict = pass ? `<div class="champion">🏆 STATE CHAMPION! 🏆</div>You beat the Final Boss!` : "The Boss wins this time…";
      extra = pass ? starsHtml(5, 5) : `<p>You need 70%. Fix your mistakes and try again — you can do it!</p>`;
      buttons = (res.missed.length ? `<button class="btn gold" id="fix">${pass ? "Practice my misses" : "Fix my mistakes"}</button>` : "") +
        `<button class="btn" id="retry">Take the test again</button><button class="btn secondary" id="back">Home</button>`;
    } else {
      verdict = pass ? "🎉 You passed!" : "Not yet — almost there!";
      extra = pass ? starsHtml(res.stars, 3) + `<p class="muted">70% = 1 star · 85% = 2 stars · 95% = 3 stars</p>`
        : `<p>You need 70% to pass. Let's fix the ones you missed, then try again.</p>`;
      buttons = (res.missed.length ? `<button class="btn gold" id="fix">${pass ? "Practice my misses" : "Fix my mistakes ➜"}</button>` : "") +
        `<button class="btn${pass ? "" : " secondary"}" id="retry">Take the test again</button><button class="btn secondary" id="back">Back to region</button>`;
    }
    scr.innerHTML = `<div class="card results"><h2>${esc(cfg.title)}</h2>
      <div class="score">${res.pct}%</div><div class="muted" style="font-size:20px">${res.correct} of ${res.total} right${res.bonusRight ? ` · ⭐ ${res.bonusRight} extra-point bonus` : ""}</div>
      <div class="verdict">${verdict}</div>${extra}
      <div class="row" style="justify-content:center">${buttons}</div>${reviewHtml(res.review)}</div>`;
    const who = Store.name();
    const vline = cfg.practice ? (pass ? "praise6" : "oops3") : cfg.boss ? (pass ? "boss_pass" : "boss_fail")
      : pass ? (res.stars >= 3 ? "test_3stars" : "test_pass") : "test_fail";
    const reveal = () => {
      if (pass) App.celebrate(cfg.boss ? "huge" : cfg.practice ? "small" : "big", cfg.practice ? "stage" : "fanfare");
      else Sound.play("encourage");
      Voice.line(vline, pass && !cfg.practice ? 1500 : 600);
      if (pass && who && !cfg.practice) App.toast(cfg.boss ? `🏆 Way to go, ${who}!` : `🎉 Great job, ${who}!`, 2600);
    };
    if (cfg.practice) reveal();
    else {
      // drumroll while the score counts up, then the verdict
      const sc = scr.querySelector(".score"), token = App.token(), t0 = Date.now(), DUR = 1300;
      sc.classList.add("counting");
      Sound.play("drumroll");
      const tick = () => {
        if (!App.alive(token)) return;
        const f = Math.min(1, (Date.now() - t0) / DUR);
        sc.textContent = Math.round(res.pct * f) + "%";
        if (f < 1) requestAnimationFrame(tick);
        else { sc.classList.remove("counting"); reveal(); }
      };
      sc.textContent = "0%";
      requestAnimationFrame(tick);
    }
    const $ = id => scr.querySelector("#" + id);
    if ($("again")) $("again").onclick = cfg.again;
    if ($("back")) $("back").onclick = cfg.back || (() => cfg.boss || !cfg.rid ? App.go(S.home) : App.go(S.region, cfg.rid));
    if ($("retry")) $("retry").onclick = () => App.go(S.testIntro, cfg.boss ? null : cfg.rid);
    if ($("fix")) $("fix").onclick = () => App.go(S.practice, {
      title: "Fix my mistakes", rid: cfg.rid, session: E.fixItSession(P(), res.missed),
      onDone: () => {
        const sc = App.screen();
        sc.innerHTML = `<div class="card results"><div class="verdict">💪 All fixed!</div><p>You got each one right twice. Ready to try the test again?</p>
          <div class="row" style="justify-content:center"><button class="btn big gold" id="rt">Take the test again ➜</button>
          <button class="btn secondary" id="bk">Not now</button></div></div>`;
        App.celebrate("small", "stage");
        Voice.line("all_fixed", 700);
        sc.querySelector("#rt").onclick = () => App.go(S.testIntro, cfg.boss ? null : cfg.rid);
        sc.querySelector("#bk").onclick = () => cfg.boss ? App.go(S.home) : App.go(S.region, cfg.rid);
      }
    });
  };

  // ---------- 60-second challenge ----------
  S.timed = function (rid) {
    const r = rid ? E.region(rid) : null;
    const sess = new E.TimedSession(P(), rid);
    const token = App.token();
    const scr = App.screen();
    const back = () => rid ? App.go(S.region, rid) : App.go(S.home);
    scr.innerHTML = `<button class="btn secondary back" id="back">← Back</button>
      <div class="card results"><div class="verdict">⏱️ 60-Second Challenge${r ? " · " + esc(r.name) : " · All States"}</div>
      <p style="font-size:21px">Answer as many as you can in 60 seconds!<br>Get <b>${sess.target}</b> right for a bonus ⭐.</p>
      <p class="muted">This is just for fun — it never counts against you.</p>
      <button class="btn big gold" id="go">Ready? Go! ➜</button></div>`;
    scr.querySelector("#back").onclick = back;
    scr.querySelector("#go").onclick = () => {
      let n = 3;
      scr.innerHTML = `<div class="countdown" id="cd">3</div>`;
      Sound.play("tick");
      Voice.line("go", 500);
      const iv = setInterval(() => {
        if (!App.alive(token)) { clearInterval(iv); return; }
        n--;
        if (n > 0) { scr.querySelector("#cd").textContent = n; Sound.play("tick"); }
        else { clearInterval(iv); run(); }
      }, 800);
    };
    function run() {
      const end = Date.now() + 60000;
      let correct = 0, timer = null;
      timer = setInterval(() => {
        if (!App.alive(token)) { clearInterval(timer); return; }
        const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        const t = document.getElementById("timeleft");
        if (t) t.textContent = left;
        if (left <= 0) { clearInterval(timer); over(); }
      }, 200);
      function step() {
        if (!App.alive(token) || Date.now() >= end) return;
        const q = sess.next();
        const sc = App.screen();
        sc.innerHTML = `<div class="qhead"><h2>⏱️ <span class="timer" id="timeleft">${Math.ceil((end - Date.now()) / 1000)}</span>s</h2>
          <span class="count" style="font-size:24px">✅ ${correct} right · goal ${sess.target}</span></div><div id="qhost"></div>`;
        const ctl = renderQuestion(sc.querySelector("#qhost"), q, {
          mode: "timed",
          onSubmit(resp) {
            const out = sess.answer(resp);
            if (out.result.correct) { correct++; Sound.play("correct"); E.award(P(), true); }
            else { Sound.play("wrong"); E.award(P(), false); }
            ctl.showFeedback(out.result);
            App.updateStats();
            setTimeout(step, out.result.correct ? 350 : 1100);
          }
        });
      }
      function over() {
        const fin = sess.finish();
        App.save(); App.updateStats();
        const sc = App.screen();
        sc.innerHTML = `<div class="card results"><div class="verdict">⏰ Time's up!</div>
          <div class="score">${fin.correct}</div><div class="muted" style="font-size:20px">right answers (out of ${fin.answered})</div>
          ${fin.newBest ? `<p style="font-size:22px">🎉 New best score!</p>` : ""}
          ${fin.star ? `${starsHtml(1, 1)}<p style="font-size:22px">You earned the bonus star!</p>` : fin.correct >= fin.target ? "<p>You already have this bonus star. Great job!</p>" : `<p>Get ${fin.target} for the bonus star. Try again!</p>`}
          <div class="row" style="justify-content:center"><button class="btn" id="again">Play again</button><button class="btn secondary" id="bk">Back</button></div></div>`;
        if (fin.star || fin.newBest) App.celebrate(fin.star ? "big" : "small", fin.star ? "fanfare" : "stage");
        else Sound.play("tick");
        Voice.line(fin.star ? "timed_star" : fin.newBest ? "new_best" : "times_up", fin.star ? 1500 : 400);
        sc.querySelector("#again").onclick = () => App.go(S.timed, rid);
        sc.querySelector("#bk").onclick = back;
      }
      step();
    }
  };

  // ---------- parent menu ----------
  S.parent = function () {
    const back = document.createElement("div");
    back.className = "modal-back";
    back.innerHTML = `<div class="modal"><h2>For grown-ups</h2>
      <p>Type the word <b>PARENT</b> to open these settings.</p>
      <input id="pw" autocomplete="off" placeholder="type here">
      <div id="pbody"></div>
      <div class="actions"><button class="btn secondary" id="close">Close</button></div></div>`;
    document.body.appendChild(back);
    const close = () => back.remove();
    back.querySelector("#close").onclick = close;
    back.addEventListener("click", e => { if (e.target === back) close(); });
    const pw = back.querySelector("#pw");
    pw.focus();
    pw.oninput = () => {
      if (pw.value.trim().toUpperCase() !== "PARENT") return;
      pw.remove();
      const p = P();
      const td = testDates();
      back.querySelector("#pbody").innerHTML = `
        <p><b>Stars:</b> ${E.totalStars(p)} · <b>Points:</b> ${p.points} · <b>Region tests passed:</b> ${E.regions().filter(r => E.regionPassed(p, r.id)).length}/7</p>
        <div class="stage-list">
          <button class="btn" id="unlock">${p.parentUnlocked ? "✓ Final Boss is unlocked" : "Unlock the Final Boss now"}</button>
          <button class="btn secondary" id="reset">Reset ${Store.name() ? esc(Store.name()) + "'s" : "ALL"} progress</button>
        </div>
        <h3 style="margin:18px 0 6px">Test dates${Store.name() ? ` for ${esc(Store.name())}` : ""}</h3>
        <label class="chk"><input type="checkbox" id="dshow" ${td.show ? "checked" : ""}> Show upcoming test dates on the home screen</label>
        <div class="dates" id="dates">
          ${E.regions().map(r => `<label class="drow"><span><span class="swatchdot" style="background:${r.color}"></span>${esc(r.name)} test</span>
            <input type="date" data-r="${r.id}" value="${td.regions[r.id] || ""}"></label>`).join("")}
          <label class="drow"><span>🐉 Final test</span><input type="date" id="dfinal" value="${td.final}"></label>
        </div>
        <p class="muted" style="font-size:15px;margin:6px 0">Leave a date blank if there's no test. Dates that have passed disappear by themselves. The banner shows the next 3.</p>
        <div class="row"><button class="btn" id="dsave">Save test dates</button><button class="btn secondary" id="dclear">Clear all dates</button></div>
        <p class="muted" style="font-size:15px">Player: <b>${esc(Store.name() || "(no name yet)")}</b>${Store.students().length > 1 ? ` · Saved players: ${Store.students().map(s => esc(s.name)).join(", ")}` : ""}.
          Each player's progress is saved separately in this browser on this computer.</p>`;
      const datesEl = back.querySelector("#dates"), showEl = back.querySelector("#dshow");
      const fade = () => datesEl.classList.toggle("off", !showEl.checked);
      showEl.onchange = fade; fade();
      back.querySelector("#dclear").onclick = () => datesEl.querySelectorAll("input").forEach(i => { i.value = ""; });
      back.querySelector("#dsave").onclick = () => {
        const regions = {};
        datesEl.querySelectorAll("input[data-r]").forEach(i => { if (okDate(i.value)) regions[i.dataset.r] = i.value; });
        p.dates = { show: showEl.checked, regions, final: okDate(back.querySelector("#dfinal").value) };
        App.save(); close(); App.go(S.home); App.toast("Test dates saved.");
      };
      back.querySelector("#unlock").onclick = () => { p.parentUnlocked = true; App.save(); close(); App.go(S.home); App.toast("Final Boss unlocked!"); };
      back.querySelector("#reset").onclick = () => {
        if (confirm(`Erase ALL stars, points, and progress${Store.name() ? " for " + Store.name() : ""}? This cannot be undone.`)) { App.resetProgress(); close(); App.go(S.home); App.toast("Progress reset."); }
      };
    };
  };

  return S;
})();
