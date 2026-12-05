// Confetti drawn on a full-screen canvas (no library, works offline).
window.Confetti = (function () {
  const DEBUG = /[?&]debug=1/.test(location.search);
  let canvas, c2d, parts = [], running = false;
  const COLORS = ["#ff5252", "#ffd740", "#69f0ae", "#40c4ff", "#e040fb", "#ff9100", "#ffffff"];
  function setup() {
    canvas = document.getElementById("confetti");
    c2d = canvas.getContext("2d");
    const fit = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
    fit(); addEventListener("resize", fit);
  }
  function burst(size) {
    if (!canvas) setup();
    const n = size === "huge" ? 400 : size === "big" ? 220 : 90;
    if (DEBUG) console.log("CONFETTI:", size, n);
    window.__confettiCount = (window.__confettiCount || 0) + 1;
    for (let i = 0; i < n; i++) {
      const fromLeft = i % 2 === 0;
      parts.push({
        x: size === "small" ? innerWidth / 2 : fromLeft ? -10 : innerWidth + 10,
        y: size === "small" ? innerHeight * 0.45 : innerHeight * (0.5 + Math.random() * 0.4),
        vx: size === "small" ? (Math.random() - 0.5) * 14 : (fromLeft ? 1 : -1) * (6 + Math.random() * 12),
        vy: -(8 + Math.random() * 14),
        w: 6 + Math.random() * 8, h: 4 + Math.random() * 6,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        color: COLORS[i % COLORS.length], life: size === "huge" ? 260 : 180
      });
    }
    if (!running) { running = true; requestAnimationFrame(step); }
  }
  function step() {
    c2d.clearRect(0, 0, canvas.width, canvas.height);
    parts = parts.filter(p => p.life > 0 && p.y < canvas.height + 40);
    for (const p of parts) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life--;
      c2d.save(); c2d.translate(p.x, p.y); c2d.rotate(p.r);
      c2d.fillStyle = p.color; c2d.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c2d.restore();
    }
    if (parts.length) requestAnimationFrame(step);
    else { running = false; c2d.clearRect(0, 0, canvas.width, canvas.height); }
  }
  return { burst, active: () => parts.length };
})();
