// Saves progress in this browser on this computer (localStorage). Never crashes on bad data.
// Each student who types their name gets their own saved progress.
// The list of students remembers where each one's progress is saved. If a computer still has a
// save from version 1 (before names existed), the first student uses it, so nothing is lost.
window.Store = (function () {
  const FIRST_KEY = "stateGame.progress.v1.s1";   // first student's save slot
  // A version-1 save slot on this computer, if any (its name ended in "StateGame.v1").
  function oldSlot() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (/^[a-z]+StateGame\.v1$/.test(k)) return k;
      }
    } catch (e) { /* storage not available */ }
    return null;
  }
  const INDEX_KEY = "stateGame.students.v1";      // { current: id, list: [{ id, name, key }] }
  let failed = false;

  function readIndex() {
    try {
      const ix = JSON.parse(localStorage.getItem(INDEX_KEY) || "null");
      if (ix && Array.isArray(ix.list)) {
        ix.list = ix.list.filter(s => s && typeof s.id === "string" && typeof s.key === "string")
          .map(s => ({ id: s.id, key: s.key, name: typeof s.name === "string" ? s.name.slice(0, 20) : "" }));
        if (ix.list.length) {
          if (!ix.list.some(s => s.id === ix.current)) ix.current = ix.list[0].id;
          return ix;
        }
      }
    } catch (e) { /* fall through to a fresh list */ }
    return { current: "s1", list: [{ id: "s1", name: "", key: oldSlot() || FIRST_KEY }] };
  }
  let index = readIndex();
  function writeIndex() {
    try { localStorage.setItem(INDEX_KEY, JSON.stringify(index)); } catch (e) { failed = true; }
  }
  const student = () => index.list.find(s => s.id === index.current) || index.list[0];

  function load() {
    try {
      const raw = localStorage.getItem(student().key);
      return Engine.normalize(raw ? JSON.parse(raw) : null);
    } catch (e) {
      failed = true;
      return Engine.newProgress();
    }
  }
  function save(p) {
    try {
      localStorage.setItem(student().key, JSON.stringify(p));
      failed = false;
    } catch (e) { failed = true; }
    const b = document.getElementById("save-warning");
    if (b) b.hidden = !failed;
  }
  function reset() { try { localStorage.removeItem(student().key); } catch (e) { /* ignore */ } }

  // ---- students ----
  const clean = name => String(name || "").replace(/\s+/g, " ").trim().slice(0, 20);
  const find = name => index.list.find(s => s.name && s.name.toLowerCase() === clean(name).toLowerCase());
  function name() { return student().name; }
  function students() { return index.list.filter(s => s.name).map(s => ({ id: s.id, name: s.name })); }
  // Who would this name be? "same" (current student), "switch" (another saved student),
  // "claim" (current student has no name yet), or "new".
  function whoIs(n) {
    const hit = find(n);
    if (hit) return hit.id === index.current ? "same" : "switch";
    return student().name ? "new" : "claim";
  }
  function useName(n) {
    n = clean(n);
    if (!n) return false;
    const hit = find(n);
    if (hit) index.current = hit.id;
    else if (!student().name) student().name = n;
    else {
      let i = index.list.length + 1;
      while (index.list.some(s => s.id === "s" + i)) i++;
      index.list.push({ id: "s" + i, name: n, key: "stateGame.progress.v1.s" + i });
      index.current = "s" + i;
    }
    writeIndex();
    return true;
  }
  return { load, save, reset, failed: () => failed, name, students, whoIs, useName, clean };
})();
