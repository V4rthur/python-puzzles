// One moon, engraved like the flower on the main page. It turns: its craters travel, the light stays where it is.
// Gold question page only. Drawn with plain 2D canvas, at most 30 times a second, and not at all while the page is hidden.
const R = 150, RING = 192, SIZE = 412, LINES = 144, POINTS = 60, rad = Math.PI / 180;
const SPIN = 12, HURRY = 60; // degrees a second; HURRY is added for a moment when it turns gold
// Craters: longitude, latitude, size, in degrees.
const HOLES = [[20, -22, 13], [-14, 10, 17], [10, 18, 14], [-34, -24, 11], [36, 6, 9], [-6, 42, 11], [-4, -44, 12], [64, -14, 16], [82, 24, 13], [104, -36, 12],
  [122, 4, 18], [148, 34, 13], [156, -20, 14], [186, 10, 12], [204, -34, 15], [222, 24, 16], [246, -8, 13], [268, 38, 12], [282, -28, 14], [300, 8, 11]];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = v => Math.min(1, Math.max(0, v)), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); };

// Each line runs from pole to pole and bends round the craters. Worked out once: a frame only turns it.
const MERIDIANS = Array.from({ length: LINES }, (_, i) => {
  const base = i * 360 / LINES, at = [];
  for (let j = 0; j <= POINTS; j++) {
    const lat = -90 + j * 180 / POINTS, flat = Math.max(.2, Math.cos(lat * rad));
    let lon = base, up = lat;
    for (const [x, y, r] of HOLES) {
      const u = (((base - x + 540) % 360) - 180) * flat / r, v = (lat - y) / r, near = Math.exp(-(u * u + v * v) * 1.5);
      lon += u * near * r * .62 / flat; up += v * near * r * .2;
    }
    at.push([lon * rad, R * Math.cos(up * rad), R * Math.sin(up * rad)]);
  }
  return { base, at };
});
const BRAID = new Path2D();
for (let s = 0; s < 4; s++) for (let i = 0; i <= 720; i++) {
  const a = i / 2 * rad, r = RING + 9 * Math.sin(a * 36 + s * Math.PI / 2);
  BRAID[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a));
}
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.trim().slice(i, i + 2), 16));
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;

// `set({ gold, left, soon })`: `left` is the share of the time that is left, 0 to 1.
export function moon() {
  const box = document.createElement('div'), halo = document.createElement('i'), canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  box.className = 'sky'; halo.className = 'halo'; canvas.setAttribute('aria-hidden', 'true');
  box.append(halo, canvas);
  let gold = false, left = 1, soon = false, since = 0, turn = 0, last = 0;

  function draw(now) {
    const wide = Math.round(box.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (!wide) return;
    if (canvas.width !== wide) canvas.width = canvas.height = wide;
    const k = wide / SIZE, css = getComputedStyle(box), ink = rgb(css.getPropertyValue('--ink')), shine = rgb(css.getPropertyValue('--shine'));
    const dark = document.documentElement.dataset.theme === 'dark', age = !gold ? 0 : still.matches ? 99 : (now - since) / 1000, small = box.clientWidth < 200;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, wide, wide);
    g.setTransform(k, 0, 0, k, wide / 2, wide / 2);

    // The ring: all of it faint, and the time that is left on top.
    const end = soft((age - 2) / 1.2), share = left + (1 - left) * end;
    const ring = (alpha, colour) => { g.save(); g.rotate(-turn * rad / 4); g.globalAlpha = alpha; g.strokeStyle = colour; g.lineWidth = .8; g.stroke(BRAID); g.restore(); };
    ring(.16, mix(ink, ink, 0));
    g.save(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, SIZE, -Math.PI / 2, -Math.PI / 2 + share * 2 * Math.PI); g.clip();
    ring(.75 + .2 * end, mix(ink, shine, soon && !gold ? 1 : end)); g.restore();

    g.save(); g.rotate(16 * rad); g.lineWidth = .9;
    for (let i = 0; i < LINES; i += small ? 2 : 1) {
      const { base, at } = MERIDIANS[i], seen = ((base + turn + 540) % 360) - 180;
      if (Math.abs(seen) > 90) continue;
      const bright = clamp((seen + 6) / 26) * (.55 + .45 * Math.cos((seen - 42) * rad));
      const half = dark ? Math.max(.13, .07 + .8 * bright) : .16 + .62 * (1 - clamp((seen + 20) / 30)); // on paper the ink is the shadow
      const done = soft((age - (90 - seen) / 180 * 2.4) / .7), full = .42 + .58 * Math.max(0, Math.cos((seen - 28) * rad));
      g.globalAlpha = (half + (full - half) * done) * clamp((90 - Math.abs(seen)) / 6); // lines come and go softly at the edge
      g.strokeStyle = mix(ink, shine, done);
      g.beginPath();
      for (let j = 0; j <= POINTS; j++) { const [lon, r, y] = at[j]; g.lineTo(r * Math.sin(lon + turn * rad), y); }
      g.stroke();
    }
    g.restore();
    g.globalAlpha = .5 + .4 * end; g.strokeStyle = mix(ink, shine, end); g.lineWidth = 1;
    g.beginPath(); g.arc(0, 0, R, 0, 2 * Math.PI); g.stroke();
  }
  function frame(now) {
    if (!box.isConnected) return; // another screen has a moon of its own
    requestAnimationFrame(frame);
    if (now - last < 30) return; // 30 pictures a second are enough for a slow turn
    const age = (now - since) / 1000, hurry = gold ? soft(age / .8) * (1 - soft((age - 1.6) / 2.2)) : 0;
    if (!still.matches) turn = (turn + Math.min(100, now - last) / 1000 * (SPIN + HURRY * hurry)) % 360;
    last = now;
    draw(now);
  }
  requestAnimationFrame(frame);
  return { node: box, set(to = {}) {
    if (to.gold && !gold) since = performance.now();
    ({ gold = false, left = 1, soon = false } = { left, ...to });
    halo.classList.toggle('on', gold);
  } };
}
