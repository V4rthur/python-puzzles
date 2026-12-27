// The logo as solid pieces: the short film beside the sign-in form and the student's own logo. Plain WebGL 1, loaded by logo.js
// only where it is shown. Every picture depends only on the time. Sizes are in the logo's own units: the star is 191 wide.
import { PIECES, ORDER, CORE } from './logo.js';

// The film's times, in film seconds; SPEED of them pass in one real second.
const SPEED = 2;
const F = { lamp: .1, square: .2, squareGap: .05, squareFor: 1.35, diamond: .75, diamondGap: .08, diamondFor: 1.35, turn: 2.15, turnFor: 1.15,
  lower: 2.85, lowerFor: .75, arms: 2.75, armsGap: .07, armsFor: 1.75, dots: 4.25, dotsGap: .1, dotsFor: .75, wave: 5.3, rise: 5.15, riseFor: 3, flat: 6.3, flatFor: 1.9 };
export const FILM_END = 8.3;
// The student's logo: the new piece is down after LAND seconds, then the next one flies in and waits above its place.
const LAND = 1.1, WAITS = 26;
export const BOARD_END = 3.2;
const SLOW_MS = 6000; // a device that needs longer goes straight to the last picture

const HIGH = { square: 7, diamond: 7, arm: 9, dot: 9, core: 12 };
// `paper`, `ink` and `go` are those of the student pages (style.css, body.student): the film ends as the page's own logo.
const THEMES = {
  dark: { paper: '#06110e', floor: '#24473a', ink: '#f4efe2', body: '#e8ecf5', go: '#f6b25e', sky: [.34, .42, .4], ground: [.1, .12, .2], key: [.8, .77, .72], spec: .16, line: .34, lamp: 1 },
  light: { paper: '#f6f2e7', floor: '#fbf7ea', ink: '#12291f', body: '#3f584c', go: '#a8430f', sky: [.56, .56, .54], ground: [.34, .35, .32], key: [.52, .5, .47], spec: .3, line: .3, lamp: .55 },
};
const theme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

const TAU = Math.PI * 2, clamp = x => Math.max(0, Math.min(1, x)), seg = (t, from, len) => clamp((t - from) / len), mix = (a, b, k) => a + (b - a) * k;
const travel = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, soft = x => x * x * x * (x * (x * 6 - 15) + 10);
const turn = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };

// ---------- Shapes. ----------
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

// An outline (absolute M L H V C Z) as points, y up, counterclockwise.
function outline(d) {
  const p = [];
  let x = 0, y = 0;
  const to = (a, b) => { x = a; y = b; p.push([x, -y]); };
  for (const m of d.matchAll(/([MLHVC])([^MLHVCZ]*)/g)) {
    const v = (m[2].match(/-?\d*\.?\d+/g) || []).map(Number);
    if (m[1] === 'H') to(v[0], y);
    else if (m[1] === 'V') to(x, v[0]);
    else if (m[1] === 'C') for (let i = 0; i < v.length; i += 6) {
      const [x0, y0] = [x, y], q = v.slice(i, i + 6);
      for (let k = 1; k <= 14; k++) {
        const t = k / 14, u = 1 - t, b = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
        to(b[0] * x0 + b[1] * q[0] + b[2] * q[2] + b[3] * q[4], b[0] * y0 + b[1] * q[1] + b[2] * q[3] + b[3] * q[5]);
      }
    } else for (let i = 0; i < v.length; i += 2) to(v[i], v[i + 1]);
  }
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3, q = p.filter((a, i) => !same(a, p[(i + 1) % p.length]));
  return area(q) < 0 ? q.reverse() : q;
}

function middle(p) {
  const A = area(p) * 6;
  let x = 0, y = 0;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], c = a[0] * b[1] - b[0] * a[1]; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; });
  return [x / A, y / A];
}

// Cuts a flat shape into triangles by taking off one corner at a time.
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function triangles(p) {
  const left = p.map((_, i) => i), out = [];
  while (left.length > 3) {
    const n = left.length, corner = k => [left[(k + n - 1) % n], left[k], left[(k + 1) % n]];
    const free = k => {
      const [i, j, l] = corner(k);
      return side(p[i], p[j], p[l]) > 0 && !left.some(m => m !== i && m !== j && m !== l
        && side(p[i], p[j], p[m]) >= 0 && side(p[j], p[l], p[m]) >= 0 && side(p[l], p[i], p[m]) >= 0);
    };
    const k = Math.max(0, left.findIndex((_, i) => free(i)));
    out.push(...corner(k));
    left.splice(k, 1);
  }
  return out.concat(left);
}

// A tile: walls, a rounded edge that catches the light, and a top. Six numbers a corner: place and direction.
function solid(p, high, edge) {
  const n = p.length, v = [], E = p.map((a, i) => { const b = p[(i + 1) % n]; return unit([b[1] - a[1], a[0] - b[0]]); });
  const inner = p.map((a, i) => {
    const e = E[i], f = E[(i + n - 1) % n], b = unit([f[0] + e[0], f[1] + e[1]]), dir = [-b[0], -b[1]];
    let room = Infinity; // how far this corner may move in before it meets another wall
    for (let k = 0; k < n; k++) {
      if (k === i || k === (i + n - 1) % n) continue;
      const c = p[k], q = p[(k + 1) % n], w = [q[0] - c[0], q[1] - c[1]], det = dir[0] * -w[1] + dir[1] * w[0];
      if (Math.abs(det) < 1e-9) continue;
      const r = [c[0] - a[0], c[1] - a[1]], t = (r[0] * -w[1] + r[1] * w[0]) / det, u = (dir[0] * r[1] - dir[1] * r[0]) / det;
      if (t > 1e-6 && u >= 0 && u <= 1) room = Math.min(room, t);
    }
    const s = Math.min(edge / Math.max(.35, b[0] * e[0] + b[1] * e[1]), room * .4);
    return [a[0] + dir[0] * s, a[1] + dir[1] * s];
  });
  const round = (i, j) => { const a = E[i], b = E[j]; return a[0] * b[0] + a[1] * b[1] > .8 ? unit([a[0] + b[0], a[1] + b[1]]) : null; };
  const quad = (a, b, c, d, na, nb, nc, nd) => v.push(...a, ...na, ...b, ...nb, ...c, ...nc, ...a, ...na, ...c, ...nc, ...d, ...nd);
  const low = m => [m[0] * .93, m[1] * .93, .37], up = m => [m[0] * .37, m[1] * .37, .93];
  p.forEach((a, i) => {
    const j = (i + 1) % n, b = p[j], na = round((i + n - 1) % n, i) || E[i], nb = round(i, j) || E[i], h = high - edge;
    quad([...a, 0], [...b, 0], [...b, h], [...a, h], [...na, 0], [...nb, 0], [...nb, 0], [...na, 0]);
    quad([...a, h], [...b, h], [...inner[j], high], [...inner[i], high], low(na), low(nb), up(nb), up(na));
  });
  for (const i of triangles(inner)) v.push(...inner[i], high, 0, 0, 1);
  return v;
}

// ---------- The pieces, in the order of PIECES, then the circle: where each belongs and where it lies loose. ----------
export const pieces = [];
const points = [];
function add(kind, p, turns, edge) {
  const c = middle(p), v = solid(p.map(a => [a[0] - c[0], a[1] - c[1]]), HIGH[kind], edge), mesh = { from: points.length / 6, count: v.length / 6 };
  for (const x of v) points.push(x);
  const reach = Math.max(...p.map(a => Math.hypot(a[0] - c[0], a[1] - c[1])));
  for (let k = 0; k < turns; k++) pieces.push({ kind, k, mesh, home: turn(c, -k * TAU / 4), rot: -k * TAU / 4, reach });
}
for (const { kind, d, k } of PIECES) if (!k) add(kind, outline(d), 4, .9);
add('core', Array.from({ length: 72 }, (_, i) => turn([CORE, 0], i / 72 * TAU)), 1, 1.6);
const FLOOR = { from: points.length / 6, count: 6 };
for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) points.push(x * 1500, y * 1500, 0, 0, 0, 1);

const loose = pieces.slice(0, -1), core = pieces[pieces.length - 1];
loose.forEach((p, i) => {
  const k = (i * 7) % 20, r = 62 + 118 * Math.sqrt(k / 20);
  p.at = turn([r, 0], k * 2.399 + .5);
  p.spin = (1.1 + (i * .37) % 1.3) * (i % 2 ? 1 : -1);
  if (p.kind === 'arm') p.at = turn([[128, 158, 136, 164][p.k], 0], Math.atan2(p.home[1], p.home[0]) + 2.1);
});
// Push the loose pieces apart until none lies on another or on the circle.
for (let s = 0; s < 260; s++) loose.forEach((a, i) => {
  const r = Math.hypot(...a.at), clear = (a.kind === 'arm' || a.kind === 'dot' ? 97 : 30) + a.reach;
  if (r < clear) a.at = a.at.map(x => x * clear / r);
  for (const b of loose.slice(i + 1)) {
    const d = [b.at[0] - a.at[0], b.at[1] - a.at[1]], l = Math.hypot(...d) || 1, o = (a.reach + b.reach) * .9 + 10 - l;
    if (o <= 0) continue;
    a.at = [a.at[0] - d[0] / l * o / 2, a.at[1] - d[1] / l * o / 2];
    b.at = [b.at[0] + d[0] / l * o / 2, b.at[1] + d[1] / l * o / 2];
  }
});
// The nearest piece of the square goes first, so the picture closes from the middle.
loose.filter(p => p.kind === 'square').sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at)).forEach((p, i) => { p.order = i; });
for (const p of loose.filter(p => p.kind === 'arm')) {
  const a = Math.atan2(p.at[1], p.at[0]), h = Math.atan2(p.home[1], p.home[0]);
  p.sweep = ((a - h) % TAU + TAU) % TAU;
  p.spin = p.sweep + [-1.5, 1.9, -.25, .1][p.k];
}

// ---------- The two shows. `place`: where a piece is at a time (x, y, height, angle, lean and which way); `look`: the camera. ----------
const pulse = s => s < 0 ? 0 : Math.exp(-s * 3) * soft(clamp(s / .3)) * 1.6;

function filmPlace(p, t) {
  let x = p.home[0], y = p.home[1], z = 0, a = p.rot, lean = 0, dir = [1, 0];
  const go = (from, len, lift, goal, goalRot) => {
    const u = seg(t, from, len), m = travel(seg(u, .04, .84));
    dir = unit([goal[0] - p.at[0], goal[1] - p.at[1]]);
    lean = .3 * Math.sin(Math.PI * seg(u, .02, .9)) ** 2;
    x = mix(p.at[0], goal[0], m);
    y = mix(p.at[1], goal[1], m);
    a = goalRot + p.spin * (1 - m);
    return lift * (soft(seg(u, 0, .42)) - soft(seg(u, .66, .34)));
  };
  if (p.kind === 'square') z = go(F.square + p.order * F.squareGap, F.squareFor, 13 + p.order % 4 * 9, p.home, p.rot);
  if (p.kind === 'diamond') { // comes together over the square as a second square, turns into the star and comes down
    const from = F.diamond + p.k * F.diamondGap, off = (1 - soft(seg(t, F.turn, F.turnFor))) * TAU / 8;
    go(from, F.diamondFor, 0, turn(p.home, TAU / 8), p.rot + TAU / 8);
    if (t > F.turn) { [x, y] = turn(p.home, off); a = p.rot + off; lean = 0; }
    const up = soft(seg(t, from, F.diamondFor * .6)) * (1 - soft(seg(t, F.lower, F.lowerFor)));
    z = up * (36 + 1.3 * Math.sin(t * 2.4 + p.k * 1.3)) + [0, 11, 14, 4][p.k] * Math.sin(Math.PI * seg(t, from, F.diamondFor));
  }
  if (p.kind === 'arm') { // the four close like a shutter
    const u = seg(t, F.arms + p.k * F.armsGap, F.armsFor), m = soft(seg(u, .02, .88)), h = Math.atan2(p.home[1], p.home[0]) + p.sweep * (1 - m);
    const r = mix(Math.hypot(...p.at), Math.hypot(...p.home), travel(seg(u, 0, .86)));
    dir = [Math.cos(h), Math.sin(h)];
    x = r * dir[0];
    y = r * dir[1];
    a = p.rot + p.spin * (1 - m);
    z = (20 + p.k * 5) * (soft(seg(u, 0, .34)) - soft(seg(u, .72, .28)));
    lean = .26 * Math.sin(Math.PI * seg(u, .02, .9)) ** 2;
  }
  if (p.kind === 'dot') { // rise, then drop in
    const u = seg(t, F.dots + p.k * F.dotsGap - .5, F.dotsFor + .5), m = soft(seg(u, 0, .74)), f = seg(u, .66, .34);
    x = mix(p.at[0], p.home[0], m);
    y = mix(p.at[1], p.home[1], m);
    a = p.rot + p.spin * (1 - m);
    z = [64, 46, 46, 64][p.k] * soft(seg(u, 0, .55)) * (1 - f * f);
  }
  // One wave runs out from the circle when the last piece is in.
  const s = t - F.wave, r = Math.hypot(x, y);
  if (s > 0) z += 9 * Math.exp(-(((s * 160 - 48 - r) / 20) ** 2)) * (1 - seg(t, F.flat, .6));
  return { x, y, z, a, lean, dir };
}
const BEATS = [F.lower + F.lowerFor * .92, ...[0, 1, 2, 3].flatMap(k => [F.arms + k * F.armsGap + F.armsFor * .96, F.dots + k * F.dotsGap + F.dotsFor])];

// Where the page's own logo is: `size`, its width in parts of the film's, and `low`, how much lower its middle is than the film's, in parts of the film's height.
// Its drawing is 200 units wide.
export const filmShow = (size, low = 0) => ({
  end: FILM_END, speed: SPEED, wave: F.wave, fade: 0, place: filmPlace,
  glow: t => soft(seg(t, F.lamp, 1.3)) * .5 + BEATS.reduce((s, b) => s + pulse(t - b) * .34, 0) + pulse(t - F.wave) * .9,
  look(t, W, H) {
    const up = soft(seg(t, F.rise, F.riseFor)), drift = seg(t, 0, F.rise + F.riseFor), near = soft(seg(t, F.dots - .6, F.rise - F.dots + .6));
    const half = mix(mix(163, 112, near), 128, up);
    return { az: mix(mix(.98, .56, drift), 0, up), el: mix(mix(.56, .74, soft(drift)), Math.PI / 2, up),
      scale: mix(Math.min(H / (2 * half), W / (2 * half * mix(1.56, .98, near))), size * W / 200, up), y: mix(-.03, low, up) * H, flat: soft(seg(t, F.flat, F.flatFor)) };
  },
});

// `added`: how many of the placed pieces come down in it, the last one at LAND.
export const boardShow = (placed, added = 1) => ({
  end: BOARD_END, speed: 1, wave: Infinity, fade: .45,
  place(p, t) {
    const n = p === core ? -1 : ORDER.indexOf(pieces.indexOf(p)), [x, y] = p.home, at = { x, y, z: 0, a: p.rot, lean: 0, dir: [1, 0] };
    if (n < placed - added) return at;
    if (n < placed) return { ...at, z: p === core ? 0 : WAITS * (1 - travel(seg(t, .35 - .25 * (placed - 1 - n), LAND - .35))) };
    const u = n > placed ? 0 : seg(t, placed ? LAND + .3 : .3, 1.5), far = 1 - (1 - (1 - u) ** 3), out = unit(p.home);
    return u ? { ...at, x: x + out[0] * 190 * far, y: y + out[1] * 190 * far, z: WAITS + 20 * far, a: p.rot + 1.8 * far } : { ...at, z: -9999 };
  },
  glow: t => .5 + (placed ? pulse(t - LAND) * 1.1 : 0),
  look: (t, W, H) => ({ az: .56, el: .8, scale: Math.min(H / 192, W / 216), y: H * .045, flat: 0 }),
});

// ---------- Drawing. ----------
const LIGHT = unit([-.5, -.52, .95]), SPAN = 250, SHADOW = 1024;
const VERT = `attribute vec3 p, n; uniform mat4 M, V, S; varying vec3 w, m; varying vec3 s;
void main() { vec4 q = M * vec4(p, 1.); w = q.xyz; m = (M * vec4(n, 0.)).xyz; s = (S * q).xyz * .5 + .5; gl_Position = V * q; }`;
const FRAG = `#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec3 w, m; varying vec3 s; uniform sampler2D map; uniform vec3 L, W, base, paper, go, sky, ground, key; uniform float fl, open, glow, spec, lamp, what, line, draw, fade; uniform vec2 size;
float depth(vec2 u) { return dot(texture2D(map, u), vec4(1., 1. / 255., 1. / 65025., 1. / 16581375.)); }
float lit() {
  if (s.x < .03 || s.y < .03 || s.x > .97 || s.y > .97) return 1.;
  float z = s.z - .003, a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, b = 0., c = 0.;
  vec2 d = vec2(cos(a), sin(a)); mat2 g = mat2(-.7374, .6755, -.6755, -.7374);
  if (what > .5) for (int i = 0; i < 8; i++) { d = g * d; float q = depth(s.xy + d * sqrt((float(i) + .5) / 8.) * .024); if (q < z) { b += q; c += 1.; } }
  if (what > .5 && c < .5) return 1.;
  float r = what > .5 ? clamp((z - b / c) * .3, .0014, .026) : .0035, l = 0.;
  for (int i = 0; i < 14; i++) { d = g * d; l += step(z, depth(s.xy + d * sqrt((float(i) + .5) / 14.) * r)); }
  return l / 14.;
}
float ink(float d) { return 1. - smoothstep(.4, 1.3, abs(d) / fwidth(d)); }
void main() {
  if (fl >= 1.) { gl_FragColor = vec4(what > .5 ? paper : base, 1.); return; } // the ground too: just before the end fl is rounded up to 1
  vec3 N = normalize(m), B = pow(base, vec3(2.2)), G = pow(go, vec3(2.2)), c, d = vec3(0., 0., 17.) - w; float far = length(d), sh = lit();
  float g = glow * lamp * max(dot(N, d / far) * .75 + .25, 0.) / (1. + far * far / 1100.);
  if (what > .5) {
    float r = length(w.xy), pool = exp(-r * r / 30000.), a = atan(w.y, w.x);
    c = mix(pow(paper, vec3(2.2)), B, pool) * (sky + key * L.z * mix(1., sh, .92)) * mix(.8, 1., pool);
    vec2 q = abs(w.xy); float e = max(max(ink(w.x), ink(w.y)), max(ink((w.x - w.y) * .7071), ink((w.x + w.y) * .7071))), reach = draw * 125., on = 0.;
    on += ink(r - 95.5) * step(fract(a / 6.2832 + .5), draw) * .7; on += e * step(24., r) * (1. - smoothstep(reach - 45., reach, r)) * .5;
    on += (ink(q.x + q.y - 91.3) + ink(max(q.x, q.y) - 58.5)) * step(r, reach) * .8;
    c = mix(c, pow(vec3(.59, .63, .73), vec3(2.2)), min(on, 1.) * line);
    c += (B * 2.2 + .015) * G * g * 1.5;
  } else {
    c = B * (mix(ground, sky, N.z * .5 + .5) + key * max(dot(N, L), 0.) * sh);
    c += key * sh * spec * pow(max(dot(N, normalize(L + W)), 0.), 60.) + sky * spec * .5 * pow(1. - max(dot(N, W), 0.), 3.);
    c += (B * .7 + .05) * G * g * 1.7;
    if (what < -.5) c = mix(c, G * (.9 + .5 * N.z), clamp(glow * .8, 0., .8));
  }
  vec3 o = pow(c, vec3(1. / 2.2)); o += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255. * (1. - fl);
  float k = fade > 0. ? clamp((1. - length(gl_FragCoord.xy / size * 2. - 1.)) / fade, 0., 1.) : 1.;
  gl_FragColor = vec4(mix(paper, mix(o, what > .5 ? paper : base, fl), open) * k, k);
}`;
const CAST = `precision highp float; void main() { vec4 e = fract(vec4(1., 255., 65025., 16581375.) * min(gl_FragCoord.z, .99999)); gl_FragColor = e - e.yzww * vec4(1. / 255., 1. / 255., 1. / 255., 0.); }`;

// Parallel view: right, up and towards the viewer, each scaled to the picture.
const frame = (R, U, W, sx, sy, sz, oy = 0) => new Float32Array([R[0] * sx, U[0] * sy, -W[0] * sz, 0, R[1] * sx, U[1] * sy, -W[1] * sz, 0, R[2] * sx, U[2] * sy, -W[2] * sz, 0, 0, oy, 0, 1]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lightR = unit(cross([0, 0, 1], LIGHT)), SHADE = frame(lightR, cross(LIGHT, lightR), LIGHT, 1 / SPAN, 1 / SPAN, 1 / 320);
const STILL = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// A piece turned about its own middle, then leaned into the way it travels.
function pose({ x, y, z, a, lean, dir }, high) {
  const c = Math.cos(a), s = Math.sin(a), k = [-dir[1], dir[0], 0], C = Math.cos(lean), S = Math.sin(lean), h = high / 2;
  const spin = v => { const d = k[0] * v[0] + k[1] * v[1], q = cross(k, v); return v.map((e, i) => e * C + q[i] * S + k[i] * d * (1 - C)); };
  const X = spin([c, s, 0]), Y = spin([-s, c, 0]), Z = spin([0, 0, 1]);
  return new Float32Array([...X, 0, ...Y, 0, ...Z, 0, x - Z[0] * h, y - Z[1] * h, z + h - Z[2] * h + S * 6, 1]);
}

// Prepares a canvas and returns draw(show, t, colours). Throws where WebGL is missing.
function scene(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true });
  if (!gl || !gl.getExtension('OES_standard_derivatives')) throw new Error('no WebGL');
  const program = (vert, frag) => {
    const P = gl.createProgram(), u = {};
    for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, text);
      gl.compileShader(sh);
      gl.attachShader(P, sh);
    }
    gl.bindAttribLocation(P, 0, 'p');
    gl.bindAttribLocation(P, 1, 'n');
    gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error('no shaders');
    for (let i = 0; i < gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(P, i); u[name] = gl.getUniformLocation(P, name); }
    return { P, u };
  };
  const main = program(VERT, FRAG), cast = program(VERT, CAST);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
  // What the light sees, for the shadows.
  const under = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHADOW, SHADOW, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, under);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0);
  gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer());
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SHADOW, SHADOW);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, gl.getParameter(gl.RENDERBUFFER_BINDING));
  gl.enable(gl.DEPTH_TEST);

  const begin = ({ P }, target, W, H, colour) => {
    gl.useProgram(P);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, W, H);
    gl.clearColor(...colour, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  };
  const put = (u, M, mesh) => { gl.uniformMatrix4fv(u.M, false, M); gl.drawArrays(gl.TRIANGLES, mesh.from, mesh.count); };

  const draw = (show, t, colours) => {
    const W = canvas.width, H = canvas.height, C = THEMES[colours], v = show.look(t, W, H), all = pieces.map(p => [p, pose(show.place(p, t), HIGH[p.kind])]);
    if (v.flat < 1) {
      begin(cast, under, SHADOW, SHADOW, [1, 1, 1]);
      gl.uniformMatrix4fv(cast.u.V, false, SHADE);
      for (const [p, M] of all) put(cast.u, M, p.mesh);
    }
    const { u } = main, ca = Math.cos(v.az), sa = Math.sin(v.az), ce = Math.cos(v.el), se = Math.sin(v.el), eye = [sa * ce, -ca * ce, se];
    begin(main, null, W, H, rgb(C.paper));
    gl.uniformMatrix4fv(u.V, false, frame([ca, sa, 0], [-sa * se, ca * se, ce], eye, 2 * v.scale / W, 2 * v.scale / H, 1 / 2400, -2 * v.y / H));
    gl.uniformMatrix4fv(u.S, false, SHADE);
    for (const [k, x] of Object.entries({ L: LIGHT, W: eye, paper: rgb(C.paper), go: rgb(C.go), sky: C.sky, ground: C.ground, key: C.key })) gl.uniform3fv(u[k], x);
    for (const [k, x] of Object.entries({ fl: v.flat, open: soft(seg(t, 0, .6)), glow: show.glow(t) * (1 - v.flat), spec: C.spec, lamp: C.lamp, fade: show.fade,
      line: C.line * (1 - soft(seg(t, show.wave, 1))), draw: soft(seg(t, .15, 2)) })) gl.uniform1f(u[k], x);
    gl.uniform2f(u.size, W, H);
    const ink = rgb(C.ink), tone = rgb(C.body).map((x, i) => mix(x, ink[i], v.flat));
    for (const [p, M] of all) {
      gl.uniform1f(u.what, p === core ? -1 : 0);
      gl.uniform3fv(u.base, p === core ? rgb(C.go) : tone);
      put(u, M, p.mesh);
    }
    if (v.flat < 1) {
      gl.uniform1f(u.what, 1);
      gl.uniform3fv(u.base, rgb(C.floor));
      put(u, STILL, FLOOR);
    }
  };
  // Browsers allow only a few of these at once, and the home page may be drawn several times.
  draw.free = () => { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
  return draw;
}

// Gives the canvas the points its box needs: at most `most` a pixel and 2 million in all, so it stays smooth.
function fit(canvas, width, height, most) {
  const k = Math.min(most, devicePixelRatio || 1, Math.sqrt(2e6 / (width * height || 1))), W = Math.round(width * k), H = Math.round(height * k);
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
}

// Plays a show from its start. Resolves true at the end, false if the canvas leaves the page first.
// A page that was in the background (a link often opens the browser behind other windows) starts it over, so it is seen whole.
export const run = (canvas, draw, show) => new Promise(resolve => {
  let t = 0, last = 0, begun = 0;
  const again = () => { begun = 0; }, done = whole => { document.removeEventListener('visibilitychange', again); resolve(whole); };
  document.addEventListener('visibilitychange', again);
  const step = now => {
    if (!canvas.isConnected) return done(false);
    if (!begun) { begun = last = now; t = 0; }
    t = now - begun > SLOW_MS ? show.end : Math.min(show.end, t + Math.max(0, Math.min(.1, (now - last) / 1000)) * show.speed);
    last = now;
    fit(canvas, canvas.clientWidth, canvas.clientHeight, 1.5);
    draw(show, t, theme());
    if (t < show.end) requestAnimationFrame(step); else done(true);
  };
  requestAnimationFrame(step);
});

// `size` and `low` in the page's pixels. Resolves to the screen size of one unit of the logo in the last picture, or 0 if the student has signed in meanwhile.
export async function playFilm(canvas, size, low = 0) {
  const show = filmShow(size / canvas.clientWidth, low / canvas.clientHeight);
  if (!await run(canvas, scene(canvas), show)) return 0;
  return show.look(show.end, canvas.clientWidth, canvas.clientHeight).scale;
}

// The student's logo. It ends as two pictures, one for each theme, so nothing keeps running and the theme animation can copy them.
let kept = {}; // the last pictures, so the home page does not blink when a sync draws it again
export async function showBoard(art, placed, lands) {
  const size = [art.clientWidth || 300, art.clientHeight || 170], key = [placed, ...size].join();
  if (!lands && kept.key === key) return art.append(...kept.pictures);
  const canvas = document.createElement('canvas'), show = boardShow(placed, lands || 1), draw = scene(canvas);
  if (lands) {
    art.append(canvas);
    if (!await run(canvas, draw, show)) return draw.free();
  }
  fit(canvas, ...size, 2);
  const pictures = Object.keys(THEMES).map(name => {
    draw(show, show.end, name);
    return Object.assign(new Image(), { alt: '', className: name, src: canvas.toDataURL() });
  });
  draw(show, show.end, theme()); // still on the page after a landing, until the pictures are ready
  await Promise.all(pictures.map(p => p.decode()));
  art.textContent = '';
  art.append(...pictures);
  kept = { key, pictures };
  draw.free();
}
