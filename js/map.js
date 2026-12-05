// Draws the U.S. map (SVG) from MAP_DATA: full view or zoomed to a region, with the school's numbers.
window.GameMap = (function () {
  const FULL = [-66, 4, 1036, 606];
  const AK_BOX = [-62, 456, 270, 150];
  const HI_BOX = [212, 520, 128, 86];

  function regionBox(rid) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    Engine.statesIn(rid).forEach(s => {
      const b = MAP_DATA.states[s.fips].box;
      x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]);
    });
    let w = x1 - x0, h = y1 - y0;
    // keep the picture from getting too tall/skinny
    if (w < h * 0.9) { const add = h * 0.9 - w; x0 -= add / 2; w += add; }
    if (h < w * 0.5) { const add = w * 0.5 - h; y0 -= add / 2; h += add; }
    const pad = Math.max(w, h) * 0.07;
    return [x0 - pad, y0 - pad, w + 2 * pad, h + 2 * pad];
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // o: { view, regionId, numbers, highlight, highlightColor, colored, focusRegion, clickable, marks:{fips:cls}, onClick }
  function render(el, o) {
    o = o || {};
    const view = o.view === "region" && o.regionId ? "region" : "full";
    const vb = view === "region" ? regionBox(o.regionId) : FULL;
    const scale = vb[2] / 1036;                        // 1 = full map
    const all = STATES.concat([Object.assign({ region: null }, DC)]);
    const fill = s => {
      if (o.marks && o.marks[s.fips]) return null;     // class decides
      if (o.highlight === s.fips) return o.highlightColor || "#ffd54a";
      if (o.colored && s.region) return Engine.region(s.region).color;
      if (o.focusRegion) return s.region === o.focusRegion ? Engine.region(s.region).color : "#e9e9e9";
      if (view === "region") return s.region === o.regionId ? "#ffffff" : "#ececec";
      return "#ffffff";
    };
    let paths = "";
    for (const s of all) {
      const shape = MAP_DATA.states[s.fips];
      const cls = ["st"];
      if (o.clickable) cls.push("click");
      if (o.marks && o.marks[s.fips]) cls.push(o.marks[s.fips]);
      if (o.highlight === s.fips) cls.push("hl");
      if (view === "region" && s.region !== o.regionId) cls.push("dim");
      const f = fill(s);
      paths += `<path class="${cls.join(" ")}" data-fips="${s.fips}" d="${shape.d}"${f ? ` style="fill:${f}"` : ""}><title>${o.showNames ? esc(s.name) : ""}</title></path>`;
    }
    let extras = "";
    if (view === "full") {
      extras += `<rect class="inset" x="${AK_BOX[0]}" y="${AK_BOX[1]}" width="${AK_BOX[2]}" height="${AK_BOX[3]}"/>`;
      extras += `<rect class="inset" x="${HI_BOX[0]}" y="${HI_BOX[1]}" width="${HI_BOX[2]}" height="${HI_BOX[3]}"/>`;
    }
    let labels = "";
    if (o.numbers) {
      const fs = view === "full" ? 16 : Math.max(vb[2] * 0.042, 4);
      for (const s of all) {
        if (view === "region" && s.region !== o.regionId) continue;
        const shape = MAP_DATA.states[s.fips];
        let pos, lead = false;
        if (view === "full") { pos = s.lab || shape.c; lead = !!s.lead; }
        else pos = s.zlab || shape.c;
        if (lead) {
          const c = s.fips === "11" ? shape.c : shape.c;
          labels += `<line class="lead" x1="${pos[0] - fs * 0.6}" y1="${pos[1] - fs * 0.3}" x2="${c[0]}" y2="${c[1]}"/>`;
        }
        labels += `<g class="lab${o.clickable ? " click" : ""}" data-fips="${s.fips}">` +
          `<circle cx="${pos[0]}" cy="${pos[1] - fs * 0.35}" r="${fs * 0.85}" class="hit"/>` +
          `<text x="${pos[0]}" y="${pos[1]}" font-size="${fs}">${s.num}</text></g>`;
      }
    }
    el.innerHTML = `<svg class="usmap" viewBox="${vb.join(" ")}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="U.S. map">` +
      `<g class="states" style="stroke-width:${Math.max(0.35, 0.9 * scale)}">${paths}</g>${extras}<g class="labels">${labels}</g></svg>`;
    const svg = el.firstChild;
    if (o.onClick) {
      svg.addEventListener("click", ev => {
        const t = ev.target.closest("[data-fips]");
        if (t) o.onClick(t.getAttribute("data-fips"), ev);
      });
    }
    return {
      svg,
      mark(fips, cls) {
        svg.querySelectorAll(`path[data-fips="${fips}"]`).forEach(p => { p.style.fill = ""; p.classList.add(cls); });
      }
    };
  }
  return { render, regionBox };
})();
