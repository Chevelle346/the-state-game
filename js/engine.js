// Game logic: questions, adaptive review, ladder, tests, scoring, stars, unlocks.
// No screen code here, so tools/test_engine.js can run it in Node.
(function (root) {
  "use strict";
  const W = root;
  const E = {};
  let rand = Math.random;
  E.setRandom = f => { rand = f; };

  // ---------- small helpers ----------
  const ri = n => Math.floor(rand() * n);
  const pick = a => a[ri(a.length)];
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const sample = (a, n) => shuffle(a).slice(0, n);
  E.shuffle = shuffle;

  // ---------- data access ----------
  let S, R, byFips, regionById;
  const NEIGHBORS = { ne: ["ma"], ma: ["ne", "so"], so: ["ma", "mw", "sw"], mw: ["so", "mt", "sw"], sw: ["so", "mt", "mw"], mt: ["pa", "sw", "mw"], pa: ["mt"] };
  E.init = function () {
    S = W.STATES; R = W.REGIONS;
    byFips = {}; S.forEach(s => { byFips[s.fips] = s; });
    regionById = {}; R.forEach((r, i) => { regionById[r.id] = r; r.index = i; });
  };
  E.statesIn = rid => S.filter(s => s.region === rid);
  E.state = f => byFips[f];
  E.region = id => regionById[id];
  E.allStates = () => S;
  E.regions = () => R;
  E.earlierRegions = rid => R.slice(0, regionById[rid].index).map(r => r.id);
  E.regionCount = rid => E.statesIn(rid).length;

  // ---------- skills ----------
  // Skill IDs (PLAN §10). Each record key = skill + ":" + (fips or region id).
  E.SKILLS = ["locate", "numToState", "stateToNum", "numToCapital", "stateToCapital", "capitalToState", "capitalToNum", "region", "color"];
  const keyOf = (skill, id) => skill + ":" + id;
  E.keyOf = keyOf;

  // Decoy states: same region first, then neighboring regions, then anywhere.
  function decoyStates(exclude, n, preferRegion) {
    const ex = new Set(exclude.map(s => s.fips));
    const tiers = [
      S.filter(s => s.region === preferRegion && !ex.has(s.fips)),
      S.filter(s => (NEIGHBORS[preferRegion] || []).includes(s.region) && !ex.has(s.fips)),
      S.filter(s => s.region !== preferRegion && !(NEIGHBORS[preferRegion] || []).includes(s.region) && !ex.has(s.fips))
    ];
    let out = [];
    for (const t of tiers) { if (out.length >= n) break; out = out.concat(sample(t, n - out.length)); }
    return out;
  }
  E._decoyStates = decoyStates;

  function labelOf(kind, s) {
    if (kind === "state") return s.name;
    if (kind === "capital") return s.capital;
    return "#" + s.num;
  }

  function choicesFor(kind, st, n, allowFake) {
    const ds = decoyStates([st], n - 1, st.region);
    let opts = [st].concat(ds).map(s => ({ label: labelOf(kind, s), value: s.fips }));
    if (allowFake && (kind === "capital" || kind === "state") && opts.length > 2 && rand() < 0.2) {
      const fakes = kind === "capital" ? W.FAKE_CAPITALS : W.FAKE_STATES;
      opts[opts.length - 1] = { label: pick(fakes), value: "fake" };
    }
    return shuffle(opts);
  }

  function regionChoices(correctId) {
    const others = shuffle(R.filter(r => r.id !== correctId)).slice(0, 3);
    return shuffle([regionById[correctId]].concat(others)).map(r => ({ label: r.label, value: r.id }));
  }

  // Build one question. ctx: { view: "region"|"full", test: bool, hideName: bool }
  E.makeQuestion = function (skill, id, ctx) {
    ctx = ctx || {};
    const view = ctx.view || "region";
    if (skill === "color") {
      const r = regionById[id];
      return {
        kind: "mc", skill, region: id, units: 1, items: [{ skill, region: id }],
        prompt: `On this map, which region is colored ${r.colorName.split(" /")[0].toUpperCase()}?`,
        map: { view: "full", colored: true, numbers: false }, choices: regionChoices(id), answer: id
      };
    }
    const st = byFips[id];
    const q = { kind: "mc", skill, fips: id, region: st.region, units: 1, items: [{ skill, fips: id }] };
    const hl = ctx.test ? null : id;
    switch (skill) {
      case "locate":
        q.kind = "map-click"; q.prompt = `Click on ${st.name}.`;
        q.map = { view, regionId: st.region, numbers: false, clickable: true }; q.answer = id; break;
      case "numToState":
        q.prompt = `Which state is number ${st.num}?`;
        q.map = { view, regionId: st.region, numbers: true, highlight: hl };
        q.choices = choicesFor("state", st, 4, true); q.answer = id; break;
      case "stateToNum":
        q.prompt = `What number is ${st.name} on the map?`;
        q.map = { view, regionId: st.region, numbers: true };
        q.choices = choicesFor("num", st, 4, false); q.answer = id; break;
      case "numToCapital":
        q.prompt = `What is the capital of state number ${st.num}?`;
        q.map = { view, regionId: st.region, numbers: true, highlight: hl };
        q.choices = choicesFor("capital", st, 4, true); q.answer = id; break;
      case "stateToCapital":
        q.prompt = ctx.hideName ? "What is the capital of the highlighted state?" : `What is the capital of ${st.name}?`;
        if (!ctx.test || ctx.hideName) q.map = { view, regionId: st.region, numbers: false, highlight: id };
        q.choices = choicesFor("capital", st, 4, true); q.answer = id; break;
      case "capitalToState":
        q.prompt = `${st.capital} is the capital of which state?`;
        q.choices = choicesFor("state", st, 4, true); q.answer = id; break;
      case "capitalToNum":
        q.prompt = `${st.capital} is the capital of which number on the map?`;
        q.map = { view, regionId: st.region, numbers: true };
        q.choices = choicesFor("num", st, 4, false); q.answer = id; break;
      case "region":
        q.prompt = `Which region is ${st.name} in?`;
        q.map = { view: "full", numbers: false, highlight: id };
        q.choices = regionChoices(st.region); q.answer = st.region; break;
      default: throw new Error("unknown skill " + skill);
    }
    return q;
  };

  // Matching board (PLAN §8): rows = given states (caller caps at 6), plus decoys.
  E.makeMatch = function (skill, states, decoyCount, ctx) {
    ctx = ctx || {};
    const leftKind = skill === "capitalToState" ? "capital" : skill === "numToState" ? "num" : "state";
    const rightKind = skill === "stateToCapital" ? "capital" : "state";
    const rows = states.map(s => ({ left: labelOf(leftKind, s), answer: s.fips, skill, fips: s.fips }));
    const pref = states[0].region;
    const nReal = Math.max(0, decoyCount - 1);
    const decoys = decoyStates(states, nReal, pref).map(s => ({ label: labelOf(rightKind, s), value: "decoy:" + s.fips }));
    const fakes = rightKind === "capital" ? W.FAKE_CAPITALS : W.FAKE_STATES;
    if (decoyCount > 0) decoys.push({ label: pick(fakes), value: "fake" });
    const options = shuffle(states.map(s => ({ label: labelOf(rightKind, s), value: s.fips })).concat(decoys));
    const prompt = skill === "capitalToState" ? "Match each capital with its state."
      : skill === "numToState" ? "Match each number on the map with its state." : "Match each state with its capital.";
    return {
      kind: "match", skill, units: rows.length, rows, options, prompt,
      map: skill === "numToState" ? { view: ctx.view || "full", regionId: pref, numbers: true } : null,
      items: rows.map(r => ({ skill, fips: r.fips }))
    };
  };

  // Color → region board. regionIds = which colors to ask (rows); options = all 7 region names.
  E.makeColorBoard = function (regionIds) {
    const rows = regionIds.map(id => ({ left: regionById[id].colorName, color: regionById[id].color, answer: id, skill: "color", region: id }));
    return {
      kind: "match", skill: "color", units: rows.length, rows,
      options: shuffle(R.map(r => ({ label: r.label, value: r.id }))),
      prompt: "Match each color on the map with its region.",
      map: { view: "full", colored: true, numbers: false },
      items: rows.map(r => ({ skill: "color", region: r.answer }))
    };
  };

  // Multi-select (PLAN §15.12): one scored unit, all-or-nothing.
  E.makeNotMulti = function (rid) {
    const r = regionById[rid];
    const ins = sample(E.statesIn(rid), Math.min(4, E.regionCount(rid)));
    const outs = decoyStates(E.statesIn(rid), 3, (NEIGHBORS[rid] || [rid])[0]).filter(s => s.region !== rid).slice(0, 3);
    const options = shuffle(ins.concat(outs)).map(s => ({ label: s.name, value: s.fips, correct: s.region !== rid }));
    return { kind: "multi", skill: "region", region: rid, units: 1, options,
      prompt: `Which of these is NOT a ${r.name} state? There may be more than one answer.` };
  };
  E.makeCapitalsMulti = function (rid) {
    const r = regionById[rid];
    const ins = sample(E.statesIn(rid), Math.min(3, E.regionCount(rid)));
    const outs = decoyStates(E.statesIn(rid), 3, (NEIGHBORS[rid] || [rid])[0]).filter(s => s.region !== rid).slice(0, 3);
    const options = shuffle(ins.concat(outs)).map(s => ({ label: s.capital, value: s.fips, correct: s.region === rid }));
    return { kind: "multi", skill: "region", region: rid, units: 1, options,
      prompt: `Which of these are capital cities in the ${r.label} region? There may be more than one answer.` };
  };

  // Extra-point (bonus) question: units 0, never counted in a score.
  E.makeBonus = function () {
    if (rand() < 0.3) {
      const fips = pick(["02", "15", "12", "48", "06", "23", "26"]);
      const st = byFips[fips];
      const ds = decoyStates([st], 3, st.region);
      return { kind: "mc", bonus: true, units: 0, items: [], prompt: "EXTRA POINTS: What is the name of the state shaded in red?",
        map: { view: "full", numbers: false, highlight: fips, highlightColor: "#e23b3b" },
        choices: shuffle([st].concat(ds).map(s => ({ label: s.name, value: s.fips }))), answer: fips,
        why: `That's ${st.name}!` };
    }
    const b = pick(W.EXTRA_QUESTIONS);
    return { kind: "mc", bonus: true, units: 0, items: [], prompt: "EXTRA POINTS: " + b.q,
      choices: shuffle(b.choices.map(c => ({ label: c, value: c }))), answer: b.answer, why: b.why };
  };

  // ---------- scoring one answer ----------
  // resp: mc/map-click → value; match → { rowIndex: optionValue }; multi → array of selected values.
  E.score = function (q, resp) {
    const res = { units: q.units, correctUnits: 0, rows: [], items: [], correct: false };
    if (q.kind === "mc" || q.kind === "map-click") {
      const ok = resp === q.answer;
      res.correct = ok; res.correctUnits = ok && q.units ? 1 : 0;
      res.items = (q.items || []).map(it => Object.assign({ correct: ok }, it));
      if (q.kind === "map-click" && !ok && byFips[resp]) res.clicked = resp;
    } else if (q.kind === "match") {
      q.rows.forEach((row, i) => {
        const ok = resp && resp[i] === row.answer;
        res.rows.push(ok);
        if (ok) res.correctUnits++;
        res.items.push(row.fips ? { skill: row.skill, fips: row.fips, correct: ok } : { skill: row.skill, region: row.region, correct: ok });
      });
      res.correct = res.correctUnits === q.units;
    } else if (q.kind === "multi") {
      const sel = new Set(resp || []);
      let ok = true;
      q.options.forEach(o => {
        const optOk = sel.has(o.value) === o.correct;
        if (!optOk) { ok = false; res.items.push({ skill: "region", fips: o.value, correct: false }); }
      });
      res.correct = ok; res.correctUnits = ok ? 1 : 0;
      if (ok) res.items = q.options.map(o => ({ skill: "region", fips: o.value, correct: true }));
    }
    return res;
  };

  // ---------- progress (saved data) ----------
  E.newProgress = function () {
    return { v: 1, points: 0, streak: 0, bestStreak: 0, bonusStars: 0, boxes: {}, regions: {}, boss: { best: 0, passed: false },
      allTimedBest: 0, allTimedStar: false, parentUnlocked: false, sound: true, voice: true, dates: null, lastRegion: null };
  };
  E.rp = function (p, rid) {
    if (!p.regions[rid]) p.regions[rid] = {
      s1: { opened: [], done: false }, s2: { streak: {}, done: false },
      s3: { rung: 0, attempts: [0, 0, 0, 0], dropped: [false, false, false, false], done: false },
      s4: { best: 0, done: false }, test: { best: 0, passed: false, stars: 0, missed: [] },
      timedBest: 0, timedStar: false
    };
    return p.regions[rid];
  };
  // Make any loaded object safe to use (fills missing fields; ignores junk).
  E.normalize = function (raw) {
    const p = E.newProgress();
    if (!raw || typeof raw !== "object" || raw.v !== 1) return p;
    for (const k of Object.keys(p)) if (k in raw && typeof raw[k] === typeof p[k] && raw[k] !== null) p[k] = raw[k];
    for (const r of R) if (raw.regions && raw.regions[r.id]) {
      const d = E.rp(E.newProgress(), r.id), src = raw.regions[r.id];
      for (const k of Object.keys(d)) if (src[k] !== undefined && typeof src[k] === typeof d[k]) d[k] = src[k];
      p.regions[r.id] = d;
    } else delete p.regions[r.id];
    return p;
  };

  E.box = (p, key) => (p.boxes[key] ? p.boxes[key].b : 0);
  E.updateBox = function (p, item) {
    const key = keyOf(item.skill, item.fips || item.region);
    const rec = p.boxes[key] || { b: 0, n: 0 };
    rec.n++;
    rec.b = item.correct ? Math.min(5, rec.b + 1) : 0;
    p.boxes[key] = rec;
  };
  E.applyResult = function (p, res) { res.items.forEach(it => E.updateBox(p, it)); };

  // Points & streaks (practice: per answer; tests: at the results screen).
  E.award = function (p, correct, count) {
    count = count || 1;
    let gained = 0, streakBonus = false;
    for (let i = 0; i < count; i++) {
      if (correct) {
        p.streak++; gained += 10;
        if (p.streak % 5 === 0) { gained += 5; streakBonus = true; }
        if (p.streak > p.bestStreak) p.bestStreak = p.streak;
      } else p.streak = 0;
    }
    p.points += gained;
    return { gained, streakBonus, streak: p.streak };
  };

  // Weak spots: seen at least once and currently in box 0–1.
  E.weakItems = function (p, rid) {
    const out = [];
    for (const [key, rec] of Object.entries(p.boxes)) {
      const [skill, id] = key.split(":");
      if (rec.n > 0 && rec.b <= 1 && skill !== "color") {
        const st = byFips[id];
        if (st && (!rid || st.region === rid)) out.push({ skill, fips: id, b: rec.b });
      }
    }
    return out.sort((a, b) => a.b - b.b);
  };

  // ---------- stars & unlocks ----------
  E.passPct = 70;
  E.pct = (c, t) => (t ? Math.floor((c * 100) / t) : 0);
  E.passed = (c, t) => t > 0 && c * 100 >= 70 * t;          // exact integer math: 14/20 passes, 13/20 fails
  E.testStars = (c, t) => (c * 100 >= 95 * t ? 3 : c * 100 >= 85 * t ? 2 : c * 100 >= 70 * t ? 1 : 0);
  E.regionStars = function (p, rid) {
    const r = E.rp(p, rid);
    return ["s1", "s2", "s3", "s4"].filter(k => r[k].done).length + r.test.stars + (r.timedStar ? 1 : 0);
  };
  E.totalStars = function (p) {
    let n = p.bonusStars + (p.boss.passed ? 5 : 0) + (p.allTimedStar ? 1 : 0);
    for (const r of R) if (p.regions[r.id]) n += E.regionStars(p, r.id);
    return n;
  };
  E.regionPassed = (p, rid) => !!(p.regions[rid] && p.regions[rid].test.passed);
  E.bossUnlocked = p => p.parentUnlocked || R.every(r => E.regionPassed(p, r.id));
  E.regionProgressFraction = function (p, rid) {
    const r = E.rp(p, rid);
    const steps = ["s1", "s2", "s3", "s4"].filter(k => r[k].done).length + (r.test.passed ? 1 : 0);
    return steps / 5;
  };

  // =====================================================================
  // Sessions. Common interface:
  //   next() → question or null when finished
  //   answer(resp) → { result, feedback info, events[] }
  // =====================================================================

  // ---- Adaptive session (owns its retries: re-ask 2–4 questions later) ----
  // entries: [{ id, fips?, region?, skills: [...] }]; need = correct-in-a-row needed per entry.
  // counts: object to keep the in-a-row counts in (stage 2 passes its saved object).
  E.AdaptiveSession = function (p, entries, opts) {
    opts = opts || {};
    const need = opts.need || 2;
    const counts = opts.counts || {};
    const ctx = opts.ctx || {};
    const bonusEvery = opts.bonusEvery === undefined ? 8 : opts.bonusEvery;
    let qn = 0, lastId = null, retries = [], current = null, sinceBonus = 0, lastSkill = {};
    const pending = () => entries.filter(e => (counts[e.id] || 0) < need);
    this.done = () => pending().length === 0;
    this.progress = () => ({ done: entries.length - pending().length, total: entries.length });
    function build(e) {
      let skills = e.skills;
      if (skills.length > 1 && lastSkill[e.id]) skills = skills.filter(s => s !== lastSkill[e.id]);
      const skill = pick(skills);
      lastSkill[e.id] = skill;
      const q = E.makeQuestion(skill, e.fips || e.region, ctx);
      q.entryId = e.id;
      return q;
    }
    this.next = function () {
      if (this.done()) return null;
      if (bonusEvery && sinceBonus >= bonusEvery) { sinceBonus = 0; current = E.makeBonus(); return current; }
      qn++; sinceBonus++;
      retries = retries.filter(r => (counts[r.id] || 0) < need);
      const due = retries.filter(r => r.due <= qn);
      let e = null;
      if (due.length) {
        const r = due.find(x => x.id !== lastId) || (pending().length === 1 ? due[0] : null);
        if (r) { e = entries.find(x => x.id === r.id); retries = retries.filter(x => x !== r); }
      }
      if (!e) {
        let cands = pending();
        const notInRetry = cands.filter(c => !retries.some(r => r.id === c.id));
        if (notInRetry.length) cands = notInRetry;
        const alt = cands.filter(c => c.id !== lastId);       // no-repeat is a preference
        if (alt.length) cands = alt;
        const weights = cands.map(c => { const b = E.box(p, keyOf(c.skills[0], c.fips || c.region)); return (6 - b) * (6 - b); });
        let t = rand() * weights.reduce((a, b) => a + b, 0);
        e = cands[cands.length - 1];
        for (let i = 0; i < cands.length; i++) { t -= weights[i]; if (t <= 0) { e = cands[i]; break; } }
      }
      lastId = e.id;
      current = build(e);
      return current;
    };
    this.answer = function (resp) {
      const q = current;
      const res = E.score(q, resp);
      if (q.bonus) { if (res.correct) p.bonusStars++; return { result: res, bonus: true, events: [] }; }
      E.applyResult(p, res);
      const id = q.entryId;
      const wasDone = this.done();
      if (res.correct) counts[id] = (counts[id] || 0) + 1;
      else { counts[id] = 0; retries.push({ id, due: qn + 2 + ri(3) }); }
      const events = [];
      if (!wasDone && this.done()) events.push("done");
      return { result: res, events };
    };
  };

  // Stage 2 (Find It): per state, skills locate / numToState / stateToNum, 2 in a row each.
  E.stage2Session = function (p, rid) {
    const r = E.rp(p, rid);
    const entries = E.statesIn(rid).map(s => ({ id: s.fips, fips: s.fips, skills: ["locate", "numToState", "stateToNum"] }));
    // Replaying a finished stage uses fresh counts so it can be played again without losing the star.
    const sess = new E.AdaptiveSession(p, entries, { need: 2, counts: r.s2.done ? {} : r.s2.streak });
    const answer = sess.answer.bind(sess);
    sess.answer = function (resp) {
      const out = answer(resp);
      if (out.events.includes("done")) { r.s2.done = true; out.events.push("stageDone"); }
      return out;
    };
    return sess;
  };

  // Fix-It: only the missed facts, each right twice in a row.
  E.fixItSession = function (p, missed) {
    const seen = new Set();
    const entries = [];
    for (const m of missed) {
      const id = keyOf(m.skill, m.fips || m.region);
      if (seen.has(id)) continue;
      seen.add(id);
      entries.push({ id, fips: m.fips, region: m.region, skills: [m.skill] });
    }
    return new E.AdaptiveSession(p, entries, { need: 2, bonusEvery: 0 });
  };

  // Warm-up: 5 weakest facts in the region, right once each.
  E.warmupSession = function (p, rid) {
    const weak = E.weakItems(p, rid).slice(0, 5);
    return new E.AdaptiveSession(p, weak.map(w => ({ id: keyOf(w.skill, w.fips), fips: w.fips, skills: [w.skill] })), { need: 1, bonusEvery: 0 });
  };

  // ---- Stage 1 quick check: each state once (stateToCapital), no penalty ----
  E.quickCheckSession = function (p, rid) {
    const list = shuffle(E.statesIn(rid));
    let i = 0, current = null;
    const r = E.rp(p, rid);
    return {
      progress: () => ({ done: i, total: list.length }),
      next() { if (i >= list.length) return null; current = E.makeQuestion("stateToCapital", list[i].fips, {}); return current; },
      answer(resp) {
        const res = E.score(current, resp);
        E.applyResult(p, res);
        i++;
        const events = [];
        if (i >= list.length) { r.s1.done = true; events.push("stageDone"); }
        return { result: res, events };
      }
    };
  };

  // ---- Stage 3 Ladder (owns its retries; PLAN §8) ----
  E.RUNGS = ["A", "B", "C", "D"];
  E.RUNG_NAMES = ["State → Capital (in order)", "State → Capital (shuffled)", "Capital → State", "All mixed up!"];
  E.LadderSession = function (p, rid, opts) {
    const r = E.rp(p, rid);
    // Replaying a finished ladder uses a temporary copy so the saved "done" (and its star) is kept.
    const L = opts && opts.replay ? { rung: 0, attempts: [0, 0, 0, 0], dropped: [false, false, false, false], done: false } : r.s3;
    const states = E.statesIn(rid);
    let queue = [], firsts = [], asked = new Set(), current = null, sinceBonus = 0;
    const self = this;
    function rungSkill(rung) {
      if (rung <= 1) return "stateToCapital";
      if (rung === 2) return "capitalToState";
      return pick(["numToCapital", "stateToCapital*", "capitalToNum", "capitalToState"]);
    }
    function startAttempt() {
      const order = L.rung === 0 ? states.slice().sort((a, b) => a.name.localeCompare(b.name)) : shuffle(states);
      queue = order.map(s => ({ fips: s.fips, first: true }));
      firsts = []; asked = new Set();
    }
    startAttempt();
    this.rung = () => L.rung;
    this.progress = () => ({ done: firsts.length, total: states.length, rung: L.rung });
    this.next = function () {
      if (L.done) return null;
      if (sinceBonus >= 8) { sinceBonus = 0; current = E.makeBonus(); return current; }
      sinceBonus++;
      const item = queue[0];
      let skill = rungSkill(L.rung), ctx = {};
      if (skill === "stateToCapital*") { skill = "stateToCapital"; ctx = { hideName: true }; }
      current = E.makeQuestion(skill, item.fips, ctx);
      current.ladderItem = item;
      return current;
    };
    this.answer = function (resp) {
      const q = current;
      const res = E.score(q, resp);
      if (q.bonus) { if (res.correct) p.bonusStars++; return { result: res, bonus: true, events: [] }; }
      E.applyResult(p, res);
      const item = queue.shift();
      const events = [];
      if (item.first) firsts.push(res.correct);
      if (!res.correct) queue.push({ fips: item.fips, first: false });   // re-ask at end of this pass
      // Drop-back check (rungs C, D): 3 of last 5 first responses wrong; once per rung per visit.
      if (item.first && L.rung >= 2 && !L.dropped[L.rung]) {
        const last5 = firsts.slice(-5);
        if (last5.filter(x => !x).length >= 3) {
          L.dropped[L.rung] = true;
          L.rung -= 1;
          L.attempts[L.rung] = 0;
          startAttempt();
          events.push("dropBack");
          return { result: res, events, rung: L.rung };
        }
      }
      if (queue.length === 0) {                       // attempt finished
        L.attempts[L.rung]++;
        const score = firsts.filter(Boolean).length;
        const total = firsts.length;
        const okPct = score * 100 >= 80 * total;
        if (okPct || L.attempts[L.rung] >= 3) {
          if (L.rung === 3) { L.done = true; events.push("stageDone"); }
          else { L.rung++; events.push(okPct ? "rungUp" : "rungUpCap"); startAttempt(); }
        } else { events.push("rungRepeat"); startAttempt(); }
        return { result: res, events, rung: L.rung, attemptScore: { correct: score, total } };
      }
      return { result: res, events, rung: L.rung };
    };
    // Each new visit: allow drop-back again (once per rung per visit).
    L.dropped = [false, false, false, false];
    void self;
  };

  // ---- Fixed list of questions (stage 4 mock, region tests, final boss) ----
  // mode "practice": caller shows feedback each screen; "test": feedback only at the end.
  E.FixedSession = function (p, questions, opts) {
    opts = opts || {};
    let i = 0;
    const log = [];
    this.mode = opts.mode || "test";
    this.questions = questions;
    this.totalUnits = questions.reduce((a, q) => a + q.units, 0);
    this.progress = () => ({ done: log.reduce((a, l) => a + l.q.units, 0), total: this.totalUnits, index: i, count: questions.length });
    this.next = () => (i < questions.length ? questions[i] : null);
    this.answer = function (resp) {
      const q = questions[i];
      const res = E.score(q, resp);
      log.push({ q, resp, res });
      if (q.bonus) { if (res.correct) p.bonusStars++; }
      else E.applyResult(p, res);
      i++;
      return { result: res, events: i >= questions.length ? ["finished"] : [] };
    };
    this.results = function () {
      let correct = 0, total = 0, bonusRight = 0;
      const missed = [], review = [];
      for (const l of log) {
        if (l.q.bonus) { if (l.res.correct) bonusRight++; continue; }
        total += l.q.units; correct += l.res.correctUnits;
        l.res.items.filter(it => !it.correct).forEach(it => missed.push({ skill: it.skill, fips: it.fips, region: it.region }));
        if (!l.res.correct) review.push(l);
      }
      return { correct, total, pct: E.pct(correct, total), passed: E.passed(correct, total), stars: E.testStars(correct, total), missed, review, bonusRight };
    };
  };

  function distribute(list, n) { // pick n items, cycling through a shuffled list if n > length
    const out = [];
    let pool = [];
    while (out.length < n) { if (!pool.length) pool = shuffle(list); out.push(pool.pop()); }
    return out;
  }
  function boards(skill, states, maxRows, decoys, ctx) {
    const out = [];
    for (let i = 0; i < states.length; i += maxRows) out.push(E.makeMatch(skill, states.slice(i, i + maxRows), decoys, ctx));
    return out;
  }
  function pickColors(n, mustInclude) {
    const rest = shuffle(R.map(r => r.id).filter(id => id !== mustInclude));
    return shuffle([mustInclude].concat(rest).slice(0, n));
  }

  // Stage 4 mock test (8–12 scored answers).
  E.stage4Questions = function (rid) {
    const st = E.statesIn(rid);
    const qs = [];
    qs.push(E.makeMatch(pick(["capitalToState", "stateToCapital"]), sample(st, Math.min(6, st.length)), 3));
    qs.push(E.makeNotMulti(rid));
    qs.push(E.makeCapitalsMulti(rid));
    qs.push(E.makeColorBoard(pickColors(3, rid)));
    return qs;
  };

  // Region test blueprint (PLAN §11).
  E.regionTestQuestions = function (rid) {
    const st = shuffle(E.statesIn(rid));
    const N = st.length;
    const qs = [];
    st.forEach(s => qs.push(E.makeQuestion("numToState", s.fips, { view: "full", test: true })));
    boards("capitalToState", shuffle(st), 6, 3).forEach(b => qs.push(b));
    sample(st, Math.ceil(N / 2)).forEach(s => qs.push(E.makeQuestion("numToCapital", s.fips, { view: "full", test: true })));
    qs.push(E.makeQuestion("color", rid));
    qs.push(E.makeNotMulti(rid));
    const baseUnits = qs.reduce((a, q) => a + q.units, 0);
    const earlier = E.earlierRegions(rid).flatMap(id => E.statesIn(id));
    const reviewN = earlier.length ? Math.round(baseUnits * 0.25) : 0;
    distribute(earlier, reviewN).forEach(s =>
      qs.push(E.makeQuestion(pick(["numToState", "stateToCapital"]), s.fips, { view: "full", test: true })));
    // Mix the order but keep each format grouped a little like a real test: shuffle singles, boards stay.
    const singles = shuffle(qs.filter(q => q.kind === "mc"));
    const others = qs.filter(q => q.kind !== "mc");
    const mixed = singles.slice(0, Math.ceil(singles.length / 2)).concat(others, singles.slice(Math.ceil(singles.length / 2)));
    mixed.push(E.makeBonus());
    return mixed;
  };

  // Final Boss blueprint (PLAN §11): 60 scored answers, every state exactly once in the 50 state slots.
  E.bossQuestions = function () {
    const all = shuffle(S);
    const nts = all.slice(0, 20), ntc = all.slice(20, 35), cts = all.slice(35, 50);
    const qs = [];
    nts.forEach(s => qs.push(E.makeQuestion("numToState", s.fips, { view: "full", test: true })));
    ntc.forEach(s => qs.push(E.makeQuestion("numToCapital", s.fips, { view: "full", test: true })));
    boards("capitalToState", cts, 5, 2).forEach(b => qs.push(b));
    qs.push(E.makeColorBoard(shuffle(R.map(r => r.id)).slice(0, 6)));
    const rs = shuffle(R.map(r => r.id));
    qs.push(E.makeNotMulti(rs[0]), E.makeNotMulti(rs[1]), E.makeCapitalsMulti(rs[2]), E.makeCapitalsMulti(rs[3]));
    const singles = shuffle(qs.filter(q => q.kind === "mc"));
    const others = qs.filter(q => q.kind !== "mc");
    const out = [];
    // Interleave: a few singles, then a board/multi, so it isn't 35 multiple choice in a row.
    let si = 0;
    others.forEach(o => { for (let k = 0; k < 4 && si < singles.length; k++) out.push(singles[si++]); out.push(o); });
    while (si < singles.length) out.push(singles[si++]);
    out.push(E.makeBonus(), E.makeBonus(), E.makeBonus());
    return out;
  };

  // Record a finished region test / boss into progress.
  E.recordTest = function (p, rid, res) {
    const t = E.rp(p, rid).test;
    const firstPass = res.passed && !t.passed;
    t.best = Math.max(t.best, res.pct);
    t.stars = Math.max(t.stars, res.stars);
    if (res.passed) t.passed = true;
    t.missed = res.missed;
    p.points += res.correct * 10;   // tests add points but don't touch the practice streak
    return { firstPass };
  };
  E.recordBoss = function (p, res) {
    const firstPass = res.passed && !p.boss.passed;
    p.boss.best = Math.max(p.boss.best, res.pct);
    if (res.passed) p.boss.passed = true;
    p.boss.missed = res.missed;
    p.points += res.correct * 10;
    return { firstPass };
  };
  E.recordStage4 = function (p, rid, res) {
    const s4 = E.rp(p, rid).s4;
    const wasDone = s4.done;
    s4.best = Math.max(s4.best, res.pct);
    if (res.correct * 100 >= 80 * res.total) s4.done = true;
    p.points += res.correct * 10;
    return { nowDone: s4.done && !wasDone, passed: res.correct * 100 >= 80 * res.total };
  };

  // ---- 60-second challenge ----
  E.TimedSession = function (p, rid) {
    const pool = rid ? E.statesIn(rid) : S;
    let current = null, correct = 0, answered = 0, last = null;
    this.target = rid ? pool.length + 2 : 15;
    this.next = function () {
      let s = pick(pool);
      if (pool.length > 1) while (s === last) s = pick(pool);
      last = s;
      current = E.makeQuestion(pick(["stateToCapital", "capitalToState", "numToState"]), s.fips, { view: rid ? "region" : "full" });
      return current;
    };
    this.answer = function (resp) {
      const res = E.score(current, resp);
      E.applyResult(p, res);
      answered++; if (res.correct) correct++;
      return { result: res, events: [] };
    };
    this.finish = function () {
      const out = { correct, answered, target: this.target, newBest: false, star: false };
      if (rid) {
        const r = E.rp(p, rid);
        if (correct > r.timedBest) { r.timedBest = correct; out.newBest = true; }
        if (correct >= this.target && !r.timedStar) { r.timedStar = true; out.star = true; }
      } else {
        if (correct > p.allTimedBest) { p.allTimedBest = correct; out.newBest = true; }
        if (correct >= this.target && !p.allTimedStar) { p.allTimedStar = true; out.star = true; }
      }
      return out;
    };
  };

  if (W.STATES) E.init();
  root.Engine = E;
})(typeof window !== "undefined" ? window : globalThis);
