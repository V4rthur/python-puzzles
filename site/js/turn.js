// The drawing on the main page: fine crossing lines laid over hills, and a view that tilts. Seen from straight above, a hill is rings
// that can be counted; seen from the side it is a mountain. The flower with eight petals is drawn the same way.
// Lines are written straight into the picture's bytes, because a picture has to be ready in a few milliseconds on a weak laptop.
const clamp = v => Math.min(1, Math.max(0, v)), mix = (a, b, k) => a + (b - a) * k, TURN = Math.PI * 2;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const chance = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); }; // always the same for the same i
// `paper` is the page's own colour (style.css, body.student). `low`: how much stronger faint lines are, `dust`: how strong the dots are.
const INKS = {
  dark: { paper: '#06110e', plain: '#f0ead9', ramp: ['#e8693f', '#f6b25e', '#fff0cf'], low: 0, dust: .34 },
  light: { paper: '#f6f2e7', plain: '#17382d', ramp: ['#e08a3c', '#bf4f16', '#7c2410'], low: .16, dust: .5 },
};
const SIDE = 34 * Math.PI / 180, CELL = 4, ROUND = 126, WAVES = 7, MANY = 24, PETALS = 30, STEPS = 44, INNER = 64 / 300, TONES = 32;

// A hill: how high it is on the way from its middle (0) to its foot (1), and the other way round.
const FOOT = Math.exp(-(2.5 ** 2) / 2);
const SHAPE = Float32Array.from({ length: 258 }, (_, i) => i > 255 ? 0 : (Math.exp(-((i / 256 * 2.5) ** 2) / 2) - FOOT) / (1 - FOOT));
const edge = part => part <= 0 ? 1 : part >= 1 ? 0 : Math.sqrt(-2 * Math.log(part * (1 - FOOT) + FOOT)) / 2.5;

// Once round, in steps. `swing`: the waves of a band's lines; WILD: the lines of an untidy one.
const around = f => Float32Array.from({ length: ROUND + 1 }, (_, i) => f(i / ROUND * TURN));
const COS = around(Math.cos), SIN = around(Math.sin);
const WILD = Array.from({ length: MANY }, (_, j) => around(a => .5 * Math.sin(3 * a + j * 2.1) + .4 * Math.sin(7 * a + j * 5.3) + chance(j) - .5));
const SWING = new Map();
const swing = many => {
  if (!SWING.has(many)) SWING.set(many, Array.from({ length: many }, (_, j) => around(a => Math.cos(WAVES * a + j / many * TURN))));
  return SWING.get(many);
};

// Half the width of a petal at `v` of its length, and the direction of petal i: the first one points away from the viewer.
const half = v => .307 * Math.sin(Math.PI * clamp(v) ** .82) ** .9, way = i => (i * 45 - 90) * Math.PI / 180;

export function turning(canvas) {
  const g = canvas.getContext('2d', { alpha: false });
  let box, key, q, u, w, h, picture, words, blank, ink, wide, dust;
  let S = 1, C = 0, cx, cy, lift = 1, slack = 6, map, flowerMap, hillMap, petals, sown;

  // `next`: { width, height, ratio, dark, rose: { x, y, r }, stage: { x, y, w, h } }, in CSS pixels.
  function fit(next) {
    const same = JSON.stringify(next);
    if (same === key) return;
    key = same; box = next; q = box.ratio;
    w = canvas.width = Math.round(box.width * q); h = canvas.height = Math.round(box.height * q);
    picture = g.createImageData(w, h); words = new Uint32Array(picture.data.buffer);
    const c = INKS[box.dark ? 'dark' : 'light'], [red, green, blue] = hex(c.paper);
    ink = { ...c, plain: hex(c.plain), ramp: c.ramp.map(hex) };
    blank = (255 << 24 | blue << 16 | green << 8 | red) >>> 0;
    u = Math.min(box.stage.w / 800, (box.stage.h - 20) / 620); wide = Math.max(1, .95 * q);
    hillMap = field(420 * u, 330 * u); flowerMap = field(box.rose.r * 1.06, box.rose.r * 1.06); petals = null;
    dust = specks(700 * u, 560 * u);
  }
  const field = (rx, rz) => {
    const cols = Math.ceil(rx * 2 / CELL) + 1, rows = Math.ceil(rz * 2 / CELL) + 1;
    return { x: -rx, z: -rz, cols, rows, high: new Float32Array(cols * rows), front: new Float32Array(cols * rows) };
  };
  // The dots of the ground: place, height and strength.
  function specks(rx, rz) {
    const list = [];
    for (let z = -rz; z < rz; z += 13) for (let x = -rx; x < rx; x += 13) {
      const far = (x / rx) ** 2 + (z / rz) ** 2;
      if (far < .97) list.push(x, z, 5 * Math.sin(x * .011 + z * .02) + 4 * Math.sin(x * .023 - z * .013), ink.dust * (1 - far) ** .8);
    }
    return Float32Array.from(list);
  }

  // For every place: how high up on the screen something in front of it reaches.
  function sweep() {
    const { cols, rows, high, front, z } = map;
    if (!C) return front.fill(1e9); // seen from above, nothing stands in front of anything
    for (let c = 0; c < cols; c++) {
      let top = 1e9;
      for (let r = rows - 1, i = c * rows + r; r >= 0; r--, i--) {
        front[i] = top;
        const y = (z + r * CELL) * S - high[i] * lift * C;
        if (y < top) top = y;
      }
    }
  }
  const spot = (x, z) => {
    const c = Math.round((x - map.x) / CELL), r = Math.round((z - map.z) / CELL);
    return c < 0 || r < 0 || c >= map.cols || r >= map.rows ? -1 : c * map.rows + r;
  };
  // Can the point (x, z), y above the ground, be seen? Not if another hill lies over it, or stands in front of it.
  // Between two columns the height is worked out, or steep hills would get scratches.
  function seen(x, z, y) {
    const f = (x - map.x) / CELL, c = Math.floor(f), r = Math.round((z - map.z) / CELL);
    if (c < 0 || r < 0 || c >= map.cols - 1 || r >= map.rows) return true;
    const i = c * map.rows + r, k = f - c, a = map.front[i], b = map.front[i + map.rows];
    return map.high[k < .5 ? i : i + map.rows] * lift < y + slack && z * S - y * C < (a > 1e8 || b > 1e8 ? Math.max(a, b) : a + (b - a) * k) + 1.6;
  }

  // One straight piece of a line with soft edges: along its longer side, every step covers a little more or less of the pixels beside it.
  // A pixel is one number; red and blue are mixed together and green apart. k: how much of the new colour, 0 to 256.
  const mixIn = (o, k, RB, G) => {
    const c = words[o], z = 256 - k;
    words[o] = (((Math.imul(c & 0xff00ff, z) + Math.imul(RB, k)) >>> 8) & 0xff00ff) | ((Math.imul((c >>> 8) & 255, z) + G * k) & 0xff00) | 0xff000000;
  };
  function piece(x0, y0, x1, y1, RB, G, a) {
    if (x0 < 2 || y0 < 2 || x1 < 2 || y1 < 2 || x0 > w - 3 || x1 > w - 3 || y0 > h - 3 || y1 > h - 3) return; // pieces that leave the picture are left out
    const flat = Math.abs(x1 - x0) >= Math.abs(y1 - y0), along = flat ? 1 : w, across = flat ? w : 1; // steps in the row of all pixels
    if (!flat) { let s = x0; x0 = y0; y0 = s; s = x1; x1 = y1; y1 = s; }
    if (x1 < x0) { let s = x0; x0 = x1; x1 = s; s = y0; y0 = y1; y1 = s; }
    const m = x1 > x0 ? (y1 - y0) / (x1 - x0) : 0, thick = wide * Math.sqrt(1 + m * m), end = Math.ceil(x1 - .5);
    let x = Math.ceil(x0 - .5), v = y0 + (x + .5 - x0) * m - thick / 2;
    for (; x < end; x++, v += m) {
      const y = v | 0, b = v + thick, last = b | 0;
      let o = x * along + y * across;
      if (last === y) { mixIn(o, (a * thick) | 0, RB, G); continue; }
      mixIn(o, (a * (y + 1 - v)) | 0, RB, G); o += across;
      if (last > y + 1) { mixIn(o, a | 0, RB, G); o += across; }
      mixIn(o, (a * (b - last)) | 0, RB, G);
    }
  }
  // Colours from the ground (0) to the highest point: [red with blue, green, strength up to 256].
  // `cool` and `warm`: strength below and above, for a plain and a lit line; `start`: where in the warm colours the ground begins.
  function tones(hot, strength, cool = [.4, 1], warm = [.62, 1], start = .1) {
    return Array.from({ length: TONES + 1 }, (_, i) => {
      const up = i / TONES, v = start + (1 - start) * up, [a, b] = v < .5 ? ink.ramp : ink.ramp.slice(1), z = v < .5 ? v * 2 : v * 2 - 1;
      const [red, green, blue] = [0, 1, 2].map(n => Math.round(mix(ink.plain[n], mix(a[n], b[n], z), hot)));
      return [blue << 16 | red, green, Math.min(1, mix(mix(cool[0], cool[1], up), mix(warm[0], warm[1], up), hot) + ink.low) * strength * 256];
    });
  }

  // A pen over the ground: `up` lifts it, `to` draws on to the next point, unless that one is hidden.
  let px, py, on = false;
  const up = () => { on = false; };
  function to(x, z, y, tone, most) {
    if (!seen(x, z, y)) return up();
    const X = (cx + x) * q, Y = (cy + z * S - y * C) * q;
    if (on) { const c = tone[y <= 0 ? 0 : y >= most ? TONES : (y / most * TONES) | 0]; piece(px, py, X, Y, c[0], c[1], c[2]); }
    px = X; py = Y; on = true;
  }
  function dots(amount) {
    const [red, green, blue] = ink.plain, RB = blue << 16 | red, size = Math.max(1, Math.round(1.3 * q));
    for (let n = 0; n < dust.length; n += 4) {
      const x = dust[n], z = dust[n + 1], i = spot(x, z);
      if (i >= 0 && (Math.abs(map.high[i]) > 3 || z * S > map.front[i] + 1.6)) continue;
      const X = Math.round((cx + x) * q), Y = Math.round((cy + z * S - dust[n + 2] * C) * q), a = (dust[n + 3] * amount * 256) | 0;
      if (X < 0 || Y < 0 || X > w - size || Y > h - size) continue;
      for (let j = 0; j < size; j++) for (let k = 0; k < size; k++) mixIn((Y + j) * w + X + k, a, RB, green);
    }
  }
  function circle(x, z, r, y, tone, most) { up(); for (let i = 0; i <= ROUND; i++) to(x + r * COS[i], z + r * SIN[i], y, tone, most); }

  // The hills of a skill (skill-scenes.js).
  function hills(scene, view) {
    cx = box.stage.x + box.stage.w / 2; cy = box.stage.y + box.stage.h * mix(.61, .49, view);
    map = hillMap; lift = scene.amount; map.high.fill(0);
    const most = scene.tall * u, list = scene.hills.map(m => ({ ...m, x: (m.x - 400) * u, z: (m.z - 310) * u, r: m.r * u, h: m.h * u })).filter(m => m.show !== 0 && m.r > 1);
    for (const m of list) {
      if (m.show < .05) continue;
      const { rows, cols, high } = map, k = 256 / m.r;
      const left = Math.max(0, Math.ceil((m.x - m.r - map.x) / CELL)), right = Math.min(cols - 1, Math.floor((m.x + m.r - map.x) / CELL));
      const back = Math.max(0, Math.ceil((m.z - m.r - map.z) / CELL)), front = Math.min(rows - 1, Math.floor((m.z + m.r - map.z) / CELL));
      for (let i = left; i <= right; i++) for (let j = back; j <= front; j++) {
        const X = map.x + i * CELL - m.x, Z = map.z + j * CELL - m.z, r = Math.sqrt(X * X + Z * Z) * k;
        if (r >= 256) continue;
        const y = m.h * SHAPE[r | 0], at = i * rows + j;
        if (m.h < 0 ? high[at] === 0 : y > high[at]) high[at] = y;
      }
    }
    slack = 4 + 5 * Math.max(0, ...list.map(m => m.h / m.r)); // as much as the steepest hill climbs within half a cell
    sweep(); dots(scene.amount);
    const waves = swing(Math.max(6, Math.round(scene.lines * Math.min(1, .3 + u * .8)))); // fewer lines in a small picture, or they run together
    for (const m of list) {
      const strength = (1 - .74 * (m.faint || 0)) * (m.show === undefined ? 1 : m.show) * scene.amount, high = m.h * lift, k = 256 / m.r;
      if (m.hollow) {
        const tone = tones(m.hot || 0, scene.amount * .5, [1, 1], [2, 2], 0);
        for (const part of [1, .8, .6, .4, .2]) circle(m.x, m.z, m.r * part, high * SHAPE[Math.round(part * 256)], tone, most);
        continue;
      }
      const tone = tones(m.hot || 0, strength), rough = m.rough || 0, hole = mix(.5, m.hole * u, view * view); // the hole closes early in the tilt
      const edges = [1, ...(m.cuts || []).filter(c => c * u < m.h).map(c => edge(c * u / m.h)), 0];
      for (let n = 0; n < edges.length - 1; n++) {
        const outer = Math.max(hole, edges[n] * m.r - (n ? 1.6 : 0)), inner = Math.max(hole, edges[n + 1] * m.r + (n < edges.length - 2 ? 1.6 : 0));
        const mid = (outer + inner) / 2, reach = (outer - inner) / 2, strong = clamp(reach / 4), hop = outer < 66 ? 2 : 1;
        if (reach < .6) continue;
        const own = strong < 1 ? tone.map(c => [c[0], c[1], c[2] * strong]) : tone;
        waves.forEach((wave, j) => {
          const untidy = WILD[j % MANY];
          up();
          for (let i = 0; i <= ROUND; i += hop) {
            const r = Math.max(.5, mid + reach * (rough ? wave[i] * (1 - .35 * rough) + rough * untidy[i] : wave[i])), s = r * k;
            to(m.x + r * COS[i], m.z + r * SIN[i], s >= 256 ? 0 : high * SHAPE[s | 0], own, most);
          }
        });
      }
    }
    if (scene.hoop) {
      const tone = tones(1, scene.amount, [1, 1], [.9, .9], .5);
      for (const [x, z] of scene.at) circle((x - 400) * u, (z - 310) * u, scene.hoop.r * u, scene.hoop.h * u * lift, tone, most);
    }
  }

  // The petals: each rises with what is solved, and as many of its lines are bright. Worked out once, until something is solved.
  function grow(things) {
    const R = box.rose.r, R0 = R * INNER, tall = R * .515, { x, z, cols, rows, high } = flowerMap, share = things.map(t => tall * (.12 + .88 * t.share));
    const rise = (i, v, b) => v <= 0 || v >= 1 || b >= 1 ? 0 : share[i] * Math.sin(Math.PI * v ** .95) ** 1.1 * Math.cos(b * Math.PI / 2) ** 1.4;
    const at = (X, Z) => {
      const r = Math.hypot(X, Z);
      if (r < R0 || r > R) return 0;
      const a = Math.atan2(Z, X);
      let best = 0;
      for (let i = 0; i < 8; i++) {
        let d = a - way(i);
        d -= Math.round(d / TURN) * TURN;
        if (Math.abs(d) > .8) continue;
        const v = (r * Math.cos(d) - R0) / (R - R0);
        if (v > 0 && v < 1) best = Math.max(best, rise(i, v, Math.abs(r * Math.sin(d)) / (R * half(v) * 1.1)));
      }
      return best;
    };
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) high[c * rows + r] = at(x + c * CELL, z + r * CELL);
    petals = things.map((t, i) => {
      const cos = Math.cos(way(i)), sin = Math.sin(way(i)), lines = [];
      for (let j = PETALS; j >= 1; j--) for (const side of [1, -1]) {
        const path = new Float32Array((STEPS + 1) * 3);
        for (let k = 0; k <= STEPS; k++) {
          const v = k / STEPS, along = R0 + (R - R0) * v, off = side * R * half(v) * (j / PETALS) * (1 + .16 * Math.cos(v * 22 + j * .32));
          const X = along * cos - off * sin, Z = along * sin + off * cos;
          path[k * 3] = X; path[k * 3 + 1] = Z; path[k * 3 + 2] = at(X, Z);
        }
        lines.push(path);
      }
      return { lines, lit: t.share ? Math.max(3, Math.round(PETALS * t.share)) : 0 };
    });
  }
  // A ring of crossing waves.
  function lace(inner, outer, many, waves, tone) {
    const mid = (inner + outer) / 2, a = (outer - inner) / 2, n = waves > 20 ? waves * 9 : ROUND;
    for (let j = 0; j < many; j++) {
      up();
      for (let i = 0; i <= n; i++) { const t = i / n * TURN, r = mid + a * Math.cos(waves * t + j / many * TURN); to(r * Math.cos(t), r * Math.sin(t), 0, tone, 1); }
    }
  }
  function flower(scene) {
    const seed = scene.things.map(t => t.share).join(), R = box.rose.r, most = R * .515, a = scene.amount;
    if (!petals || seed !== sown) { sown = seed; grow(scene.things); }
    cx = box.rose.x; cy = box.rose.y; map = flowerMap; lift = a; slack = 1e9; // the petals have the height of the map itself
    sweep();
    const flat = (hot, k) => tones(hot, a * k, [1, 1], [1, 1], .5);
    lace(R, R * 1.052, 4, 48, flat(0, .28)); lace(R * .105, R * .205, 12, 8, flat(0, .6)); lace(R * .06, R * .113, 8, 8, flat(1, .8));
    scene.things.forEach((t, i) => {
      const bright = tones(t.hot, a, [.72, 1], [.8, 1], .3), dim = tones(t.hot, a * .8, [.15, .5], [.25, .7], .1), { lines, lit } = petals[i];
      lines.forEach((path, n) => {
        const tone = PETALS - (n >> 1) <= lit ? bright : dim;
        up();
        for (let k = 0; k < path.length; k += 3) to(path[k], path[k + 1], path[k + 2] * lift, tone, most);
      });
    });
  }

  // `scene`: a skill with its hills at one moment, or { home, things: [{ share, hot }] }; `amount`: how far it has risen. `view`: 0 from the side, 1 from above.
  function draw(scene, view) {
    const angle = mix(SIDE, Math.PI / 2, view);
    S = Math.sin(angle); C = view >= 1 ? 0 : Math.cos(angle);
    words.fill(blank);
    if (scene.amount > .005) (scene.home ? flower : hills)(scene, view);
    g.putImageData(picture, 0, 0);
  }
  // For a label: the top of the hill at its place, the foot of that hill, and the room in its middle. Asked after a drawing.
  function where(scene, place) {
    const [x, z] = scene.at[place], here = scene.hills.filter(m => m.show !== 0 && Math.abs(m.x - x) < 3 && Math.abs(m.z - z) < 3), y = cy + (z - 310) * u * S;
    return { x: cx + (x - 400) * u, y, top: y - Math.max(0, ...here.map(m => m.h)) * u * C, foot: y + Math.max(0, ...here.map(m => m.r)) * u * S,
      hole: Math.max(20, ...here.map(m => m.hole || 0)) * u, hoop: scene.hoop && y - scene.hoop.r * u * S - scene.hoop.h * u * C };
  }
  // From our own bytes: reading them back from the canvas would make every later picture slower.
  function copy(other) { other.width = w; other.height = h; other.getContext('2d', { alpha: false }).putImageData(picture, 0, 0); }
  return { fit, draw, copy, where, scale: () => u, petals: () => petals }; // `petals` after a drawing: [{ lines: [x, z, height, ...], lit }], from the middle, in CSS pixels
}

// How far the flower reaches up and down on the screen, in parts of its size: its ring, or the back petal when that is higher.
export const FLAT = 1.052 * Math.sin(SIDE), SLOPE = Math.sin(SIDE);
export const reach = share => Math.max(FLAT, .607 * SLOPE + .515 * (.12 + .88 * share) * Math.cos(SIDE));
