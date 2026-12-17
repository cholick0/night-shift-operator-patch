// Night Shift Operator — retro-futuristic mission patch, drawn procedurally.
// One 1024x1024 PNG, no dependencies: shapes are rasterised at 2x and
// box-downsampled for clean edges, then encoded with node's zlib.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const S = 2, W = 1024, H = 1024, w = W * S, h = H * S;
const px = new Uint8Array(w * h * 3);
type C = [number, number, number];
const NAVY: C = [10, 26, 54], DEEP: C = [6, 16, 38], CREAM: C = [246, 233, 201];
const ORANGE: C = [255, 107, 53], AMBER: C = [255, 183, 71], TEAL: C = [38, 196, 182];
const RED: C = [228, 60, 72], SKY: C = [24, 62, 112], INK: C = [8, 20, 44];

function put(x: number, y: number, c: C) {
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const i = (y * w + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
// scan a bounding box (in output coords), paint where f(x,y) holds
function scan(x0: number, y0: number, x1: number, y1: number, c: C,
  f: (x: number, y: number) => boolean) {
  const a = Math.max(0, Math.floor(x0 * S)), b = Math.min(w - 1, Math.ceil(x1 * S));
  const d = Math.max(0, Math.floor(y0 * S)), e = Math.min(h - 1, Math.ceil(y1 * S));
  for (let Y = d; Y <= e; Y++) for (let X = a; X <= b; X++)
    if (f((X + 0.5) / S, (Y + 0.5) / S)) put(X, Y, c);
}
const disc = (cx: number, cy: number, r: number, c: C) =>
  scan(cx - r, cy - r, cx + r, cy + r, c, (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
const ring = (cx: number, cy: number, r: number, t: number, c: C) =>
  scan(cx - r - t, cy - r - t, cx + r + t, cy + r + t, c, (x, y) => {
    const d = Math.hypot(x - cx, y - cy); return d <= r + t / 2 && d >= r - t / 2;
  });
function line(x1: number, y1: number, x2: number, y2: number, t: number, c: C) {
  const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1;
  scan(Math.min(x1, x2) - t, Math.min(y1, y2) - t, Math.max(x1, x2) + t, Math.max(y1, y2) + t, c,
    (x, y) => {
      const u = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L));
      return Math.hypot(x - x1 - u * dx, y - y1 - u * dy) <= t / 2;
    });
}
function poly(pts: [number, number][], c: C) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  scan(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), c, (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  });
}
const rrect = (x: number, y: number, rw: number, rh: number, r: number, c: C) =>
  scan(x, y, x + rw, y + rh, c, (pxx, pyy) => {
    const qx = Math.max(x + r - pxx, 0, pxx - (x + rw - r));
    const qy = Math.max(y + r - pyy, 0, pyy - (y + rh - r));
    return qx * qx + qy * qy <= r * r;
  });
// thick arc of a circle, angles in degrees
function arc(cx: number, cy: number, r: number, t: number, a0: number, a1: number, c: C) {
  scan(cx - r - t, cy - r - t, cx + r + t, cy + r + t, c, (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    if (d > r + t / 2 || d < r - t / 2) return false;
    let a = Math.atan2(y - cy, x - cx) * 180 / Math.PI;
    while (a < a0) a += 360;
    return a <= a1;
  });
}
// rotated ellipse outline (orbit ring), only the part f keeps
function orbit(cx: number, cy: number, rx: number, ry: number, rot: number, t: number, c: C,
  keep: (x: number, y: number) => boolean) {
  const R = rx + t, co = Math.cos(rot), si = Math.sin(rot);
  scan(cx - R, cy - R, cx + R, cy + R, c, (x, y) => {
    if (!keep(x, y)) return false;
    const dx = x - cx, dy = y - cy;
    const u = (dx * co + dy * si) / rx, v = (-dx * si + dy * co) / ry;
    const d = Math.hypot(u, v);
    return Math.abs(d - 1) * Math.min(rx, ry) <= t / 2;
  });
}
function star(cx: number, cy: number, r: number, c: C, rot = -Math.PI / 2) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = rot + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  poly(pts, c);
}
// four-point sparkle
function spark(cx: number, cy: number, r: number, c: C) {
  poly([[cx, cy - r], [cx + r * 0.22, cy - r * 0.22], [cx + r, cy], [cx + r * 0.22, cy + r * 0.22],
    [cx, cy + r], [cx - r * 0.22, cy + r * 0.22], [cx - r, cy], [cx - r * 0.22, cy - r * 0.22]], c);
}

// ---- stroke lettering: glyphs as polylines on a 4 x 6 grid ----
const GLYPH: Record<string, number[][][]> = {
  A: [[[0, 6], [2, 0], [4, 6]], [[0.9, 4], [3.1, 4]]],
  C: [[[4, 1.2], [2.6, 0], [1.2, 0.4], [0, 2], [0, 4], [1.2, 5.6], [2.6, 6], [4, 4.8]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3.2, 3]]],
  F: [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3.2, 3]]],
  G: [[[4, 1.2], [2.6, 0], [1.2, 0.4], [0, 2], [0, 4], [1.2, 5.6], [2.8, 6], [4, 5], [4, 3.4], [2.4, 3.4]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  I: [[[2, 0], [2, 6]], [[0.6, 0], [3.4, 0]], [[0.6, 6], [3.4, 6]]],
  L: [[[0, 0], [0, 6], [4, 6]]],
  M: [[[0, 6], [0, 0], [2, 3.4], [4, 0], [4, 6]]],
  N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
  O: [[[1.2, 0], [2.8, 0], [4, 1.6], [4, 4.4], [2.8, 6], [1.2, 6], [0, 4.4], [0, 1.6], [1.2, 0]]],
  P: [[[0, 6], [0, 0], [3, 0], [4, 1.2], [4, 2.6], [3, 3.6], [0, 3.6]]],
  R: [[[0, 6], [0, 0], [3, 0], [4, 1.2], [4, 2.6], [3, 3.6], [0, 3.6]], [[2.2, 3.6], [4, 6]]],
  S: [[[4, 1], [2.8, 0], [1.2, 0.2], [0, 1.4], [0.4, 2.8], [3.6, 3.6], [4, 4.8], [2.8, 6], [1, 5.8], [0, 5]]],
  T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
  U: [[[0, 0], [0, 4.4], [1.2, 6], [2.8, 6], [4, 4.4], [4, 0]]],
  "0": [[[1.2, 0], [2.8, 0], [4, 1.6], [4, 4.4], [2.8, 6], [1.2, 6], [0, 4.4], [0, 1.6], [1.2, 0]]],
  "3": [[[0.4, 0.6], [2, 0], [3.6, 0.8], [3.4, 2.2], [2, 3], [3.4, 3.8], [3.6, 5.2], [2, 6], [0.4, 5.4]]],
  ":": [[[2, 1.6], [2, 1.7]], [[2, 4.4], [2, 4.5]]],
  "-": [[[0.4, 3], [3.6, 3]]],
  "·": [[[2, 3], [2, 3.1]]],
};
type Pt = [number, number];
function glyph(ch: string, map: (gx: number, gy: number) => Pt, t: number, c: C) {
  for (const stroke of GLYPH[ch] ?? [])
    for (let i = 0; i + 1 < stroke.length; i++) {
      const a = map(stroke[i][0], stroke[i][1]), b = map(stroke[i + 1][0], stroke[i + 1][1]);
      line(a[0], a[1], b[0], b[1], t, c);
    }
}
// straight centred text; (cx,cy) is the centre, s = px per grid unit
function text(str: string, cx: number, cy: number, s: number, t: number, c: C) {
  const adv = 5.4 * s, total = adv * str.length - 1.4 * s;
  [...str].forEach((ch, i) => {
    if (ch === " ") return;
    const ox = cx - total / 2 + i * adv;
    glyph(ch, (gx, gy) => [ox + gx * s, cy + (gy - 3) * s], t, c);
  });
}
// curved text on the patch rim; top=true reads over the crown
function rimText(str: string, top: boolean, s: number, t: number, c: C) {
  const cx = 512, cy = 512, r = 424, step = 5.6 * s / r;
  const n = str.length;
  [...str].forEach((ch, i) => {
    if (ch === " ") return;
    const off = (i - (n - 1) / 2) * step;
    const a = top ? -Math.PI / 2 + off : Math.PI / 2 - off;
    const rad: Pt = [Math.cos(a), Math.sin(a)];
    const tan: Pt = top ? [-Math.sin(a), Math.cos(a)] : [Math.sin(a), -Math.cos(a)];
    glyph(ch, (gx, gy) => {
      const rr = top ? r + (3 - gy) * s : r + (gy - 3) * s;
      const tt = (gx - 2) * s;
      return [cx + rad[0] * rr + tan[0] * tt, cy + rad[1] * rr + tan[1] * tt];
    }, t, c);
  });
}

// ================= composition =================
// ground: deep navy with a faint star field in the corners
scan(0, 0, W, H, DEEP, () => true);
let seed = 1234567;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (let i = 0; i < 130; i++) {
  const x = rnd() * W, y = rnd() * H;
  if (Math.hypot(x - 512, y - 512) < 505) continue;
  disc(x, y, 1 + rnd() * 2.2, [120, 150, 200]);
}

// patch body
disc(512, 512, 492, CREAM);            // embroidered edge
disc(512, 512, 478, ORANGE);
disc(512, 512, 462, NAVY);
// stitched dash ring on the cream edge
scan(20, 20, 1004, 1004, RED, (x, y) => {
  const d = Math.hypot(x - 512, y - 512);
  if (d < 480 || d > 490) return false;
  const a = Math.atan2(y - 512, x - 512);
  return ((a * 36 / Math.PI) % 1 + 1) % 1 < 0.55;
});
// inner field
disc(512, 512, 388, SKY);
// retro horizon bands clipped to the inner field
const inField = (x: number, y: number) => Math.hypot(x - 512, y - 512) <= 388;
const bands: [number, number, C][] = [
  [640, 676, TEAL], [684, 714, AMBER], [722, 748, ORANGE], [756, 900, NAVY],
];
for (const [y0, y1, c] of bands)
  scan(124, y0, 900, y1, c, (x, y) => inField(x, y));
// stars + sparkles inside the field
for (let i = 0; i < 90; i++) {
  const a = rnd() * Math.PI * 2, rr = 60 + rnd() * 315;
  const x = 512 + rr * Math.cos(a), y = 512 + rr * Math.sin(a);
  if (y > 630 || Math.hypot(x - 512, y - 470) < 235) continue;
  disc(x, y, 1.6 + rnd() * 2.6, CREAM);
}
spark(268, 300, 26, AMBER); spark(762, 262, 20, CREAM);
spark(716, 430, 15, TEAL); spark(292, 470, 14, CREAM);

// crescent moon, upper left behind the helmet
disc(330, 322, 108, AMBER);
disc(378, 292, 96, SKY);
disc(286, 362, 12, ORANGE); disc(268, 300, 8, ORANGE); disc(300, 408, 7, ORANGE);

// orbit ring, back half (behind the operator)
orbit(512, 478, 330, 118, -0.32, 9, TEAL, (_x, y) => y < 478);

// ---- the operator ----
const HX = 512, HY = 452; // helmet centre
// shoulders / suit
poly([[352, 760], [386, 632], [452, 588], [572, 588], [638, 632], [672, 760]], ORANGE);
poly([[352, 760], [386, 632], [452, 588], [512, 588], [512, 760]], [232, 84, 40]);
// collar
poly([[448, 584], [576, 584], [548, 640], [476, 640]], CREAM);
// chest console
rrect(452, 664, 120, 74, 14, NAVY);
disc(482, 692, 11, TEAL); disc(512, 692, 11, AMBER); disc(542, 692, 11, RED);
line(474, 720, 550, 720, 7, TEAL);
// mission star on the chest, left; rank chevrons on the right
star(412, 692, 26, CREAM);
star(412, 692, 15, RED);
for (let i = 0; i < 3; i++) {
  line(596, 676 + i * 22, 618, 692 + i * 22, 9, CREAM);
  line(618, 692 + i * 22, 640, 676 + i * 22, 9, CREAM);
}
// suit hem + shoulder seams
line(356, 742, 668, 742, 8, NAVY);
line(404, 624, 430, 700, 7, [232, 84, 40]);
line(620, 624, 594, 700, 7, [232, 84, 40]);
// neck ring
rrect(452, 556, 120, 42, 16, TEAL);
rrect(452, 556, 120, 16, 8, [24, 150, 140]);
// helmet dome
disc(HX, HY, 168, CREAM);
scan(HX - 168, HY - 168, HX + 168, HY + 60, TEAL,
  (x, y) => Math.hypot(x - HX, y - HY) <= 168 && y < HY - 96);
// dome stripe
arc(HX, HY, 146, 16, 196, 344, ORANGE);
// ear dials
disc(HX - 168, HY + 26, 40, ORANGE); disc(HX + 168, HY + 26, 40, ORANGE);
disc(HX - 168, HY + 26, 22, NAVY); disc(HX + 168, HY + 26, 22, NAVY);
disc(HX - 168, HY + 26, 9, AMBER); disc(HX + 168, HY + 26, 9, AMBER);
// visor
rrect(HX - 128, HY - 78, 256, 168, 78, INK);
rrect(HX - 128, HY - 78, 256, 168, 78, INK);
// visor sheen
poly([[HX - 96, HY + 62], [HX - 30, HY - 66], [HX + 26, HY - 66], [HX - 40, HY + 62]],
  [22, 52, 96]);
// eyes: two calm glowing arcs + pupils
disc(HX - 52, HY - 6, 17, AMBER); disc(HX + 52, HY - 6, 17, AMBER);
disc(HX - 52, HY - 6, 7, INK); disc(HX + 52, HY - 6, 7, INK);
arc(HX - 52, HY - 6, 30, 8, 200, 340, TEAL);
arc(HX + 52, HY - 6, 30, 8, 200, 340, TEAL);
// mouth grille
for (let i = 0; i < 5; i++) line(HX - 44 + i * 22, HY + 44, HX - 44 + i * 22, HY + 68, 9, TEAL);
// headset microphone boom from the right ear dial to the grille
line(HX + 158, HY + 52, HX + 118, HY + 104, 10, NAVY);
line(HX + 118, HY + 104, HX + 66, HY + 92, 10, NAVY);
disc(HX + 58, HY + 90, 13, RED); ring(HX + 58, HY + 90, 13, 5, CREAM);
// antenna with beacon star
line(HX + 96, HY - 138, HX + 150, HY - 216, 11, CREAM);
ring(HX + 160, HY - 232, 48, 5, TEAL);
star(HX + 160, HY - 232, 34, AMBER);
star(HX + 160, HY - 232, 19, ORANGE);
// forehead lamp
disc(HX, HY - 128, 17, RED); ring(HX, HY - 128, 24, 7, CREAM);

// orbit ring, front half + little satellite on it
orbit(512, 478, 330, 118, -0.32, 9, TEAL, (_x, y) => y >= 478);
const satA = 0.62, satX = 512 + 330 * Math.cos(satA) * Math.cos(-0.32) - 118 * Math.sin(satA) * Math.sin(-0.32);
const satY = 478 + 330 * Math.cos(satA) * Math.sin(-0.32) + 118 * Math.sin(satA) * Math.cos(-0.32);
disc(satX, satY, 24, CREAM); disc(satX, satY, 24, CREAM);
ring(satX, satY, 24, 6, ORANGE); disc(satX - 7, satY - 6, 6, TEAL);

// rim lettering
rimText("NIGHT SHIFT", true, 8.6, 11, CREAM);
rimText("OPERATOR", false, 8.6, 11, CREAM);
// side stars on the rim
star(512 - 424, 512, 24, AMBER); star(512 + 424, 512, 24, AMBER);
// small straight caption inside the field, under the suit
ring(512, 512, 388, 6, TEAL);
text("AUTONOMOUS - 03:00", 512, 822, 5.2, 6.5, CREAM);

// ---- downsample + PNG encode ----
const out = new Uint8Array(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 3;
  for (let ch = 0; ch < 3; ch++) {
    let s = 0;
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++)
      s += px[((y * S + dy) * w + x * S + dx) * 3 + ch];
    out[o + ch] = Math.round(s / (S * S));
  }
}
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc(buf: Uint8Array) {
  let c = -1;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type: string, data: Uint8Array) {
  const len = new Uint8Array(4), body = new Uint8Array(4 + data.length);
  new DataView(len.buffer).setUint32(0, data.length);
  body.set([...type].map(ch => ch.charCodeAt(0)), 0); body.set(data, 4);
  const sum = new Uint8Array(4);
  new DataView(sum.buffer).setUint32(0, crc(body));
  return [len, body, sum];
}
const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
dv.setUint32(0, W); dv.setUint32(4, H); ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const raw = new Uint8Array(H * (1 + W * 3));
for (let y = 0; y < H; y++) raw.set(out.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  ...chunk("IHDR", ihdr).map(b => Buffer.from(b)),
  ...chunk("IDAT", deflateSync(raw, { level: 9 })).map(b => Buffer.from(b)),
  ...chunk("IEND", new Uint8Array(0)).map(b => Buffer.from(b)),
]);
const dir = process.env.OUTPUT_DIR || "/output";
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "entry.png"), png);
console.log(`entry.png ${W}x${H} ${png.length} bytes`);
