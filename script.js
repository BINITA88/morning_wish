const cv = document.getElementById('scene');
let ctx = cv.getContext('2d');
const $ = id => document.getElementById(id);
let W, H, S; // screen size and scene scale

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const seg = (t, a, b) => ease(clamp((t - a) / (b - a)));
const mix = (c1, c2, t) => `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], t)))})`;
let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };

/* ---------- sound: put your files in the assets folder ---------- */
const sounds = {
  music: new Audio('assets/music.mp3'),   // plays the whole time
  birds: new Audio('assets/birds.mp3'),   // birdsong, during flight and nest
  magic: new Audio('assets/magic.mp3')    // when the letter opens
};
sounds.music.loop = sounds.birds.loop = true;
sounds.music.volume = .6;
const play = n => { sounds[n].currentTime = 0; sounds[n].play().catch(() => {}); };

/* ---------- helpers ---------- */
function ellipse(x, y, rx, ry, rot, fill) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fillStyle = fill; ctx.fill();
}
function radial(x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(s => g.addColorStop(s[0], s[1])); return g;
}
function linear(x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(s => g.addColorStop(s[0], s[1])); return g;
}
function offscreen(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const old = ctx; ctx = c.getContext('2d'); draw(); ctx = old; return c;
}

/* ---------- sky, sun, clouds, mountains, water ---------- */
const stars = Array.from({ length: 160 }, () => [rnd(), rnd(0, .6), rnd(.4, 1.5), rnd(0, 6)]);
const cloudSprite = offscreen(600, 200, () => {
  for (let i = 0; i < 130; i++) {
    const x = rnd(90, 510), y = 105 + rnd(-35, 30) * (1 - Math.abs(x - 300) / 330), r = rnd(18, 62);
    ellipse(x, y, r, r, 0, radial(x, y, 0, r, [[0, 'rgba(255,255,255,.13)'], [1, 'rgba(255,255,255,0)']]));
  }
});
function tinted(color) {
  return offscreen(600, 200, () => {
    ctx.drawImage(cloudSprite, 0, 0);
    ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = color; ctx.fillRect(0, 0, 600, 200);
  });
}
const cloudDark = tinted('#5a4a78'), cloudWarm = tinted('#ffc4a0'), cloudLight = tinted('#fff3e6');
const clouds = Array.from({ length: 9 }, () => [rnd(), rnd(.04, .46), rnd(.5, 1.3), rnd(.003, .009)]);
const ridges = [0, 1, 2].map(k => {
  const pts = []; let y = 0;
  for (let i = 0; i <= 160; i++) { y = y * .9 + rnd(-1, 1) * .35; pts.push(y + Math.sin(i * .07 + k * 2.3) * .55 + Math.sin(i * .21 + k) * .2); }
  for (let n = 0; n < 3; n++) for (let i = 1; i < 160; i++) pts[i] = (pts[i - 1] + pts[i] * 2 + pts[i + 1]) / 4;
  return pts;
});

function sky(p, t) { // p: 0 = night, 1 = full morning
  const hz = H * .72;
  const col = (a, b, c) => p < .5 ? mix(a, b, p * 2) : mix(b, c, p * 2 - 1);
  ctx.fillStyle = linear(0, 0, 0, hz, [
    [0, col([4, 7, 22], [40, 52, 110], [70, 128, 192])],
    [.55, col([14, 20, 48], [140, 90, 140], [150, 188, 218])],
    [.85, col([30, 28, 58], [242, 133, 105], [252, 208, 170])],
    [1, col([52, 36, 60], [255, 186, 110], [255, 232, 188])]]);
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = clamp(1 - p * 2.2);
  stars.forEach(s => ellipse(s[0] * W, s[1] * H, s[2], s[2], 0, `rgba(255,255,255,${.5 + .5 * Math.sin(t * 2 + s[3])})`));
  ctx.globalAlpha = 1;

  const sx = W * .5, sy = lerp(hz + H * .11, H * .34, p), r = Math.min(W, H) * .062;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = radial(sx, sy, 0, Math.max(W, H) * .75, [[0, `rgba(255,170,90,${.55 * clamp(p * 2)})`], [.25, `rgba(255,120,80,${.18 * p})`], [1, 'rgba(255,100,80,0)']]);
  ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(sx, sy);
  for (let i = 0; i < 14; i++) { // soft light rays
    ctx.rotate(TAU / 14);
    const a = t * .03 + i, len = Math.max(W, H) * .8;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, -len * .03 * (1 + Math.sin(a * 3))); ctx.lineTo(len, len * .035); ctx.closePath();
    ctx.fillStyle = radial(0, 0, r, len, [[0, `rgba(255,205,140,${.09 * p})`], [1, 'rgba(255,200,140,0)']]); ctx.fill();
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  ellipse(sx, sy, r * 2.6, r * 2.6, 0, radial(sx, sy, r * .8, r * 2.6, [[0, 'rgba(255,224,160,.8)'], [1, 'rgba(255,190,120,0)']]));
  ellipse(sx, sy, r, r, 0, radial(sx, sy, 0, r, [[0, '#fffef4'], [.75, '#fff0bd'], [1, mix([255, 130, 70], [255, 222, 140], p)]]));

  clouds.forEach((c, i) => {
    const w = 600 * c[2] * Math.max(W / 1200, .6), x = ((c[0] + t * c[3]) % 1.4) * (W + w) - w;
    const img = p < .3 ? cloudDark : p < .75 ? cloudWarm : cloudLight;
    ctx.globalAlpha = i % 2 ? .85 : .65; ctx.drawImage(img, x, c[1] * H, w, w / 3); ctx.globalAlpha = 1;
  });

  const far = [[[26, 25, 52], [168, 122, 150]], [[18, 18, 38], [110, 82, 112]], [[9, 11, 24], [54, 50, 68]]];
  ridges.forEach((pts, k) => {
    const base = hz - H * (.075 - k * .032), amp = H * (.065 - k * .012);
    ctx.beginPath(); ctx.moveTo(0, hz + 2);
    pts.forEach((v, i) => {
      const x = i / 160 * W, dip = 1 - .6 * Math.exp(-(((x - sx) / (W * .17)) ** 2));
      ctx.lineTo(x, Math.min(hz, base - (v + 1) * amp * dip + (1 - dip) * H * .035));
    });
    ctx.lineTo(W, hz + 2); ctx.closePath();
    ctx.fillStyle = linear(0, base - amp * 2, 0, hz, [[0, mix(...far[k], p)], [1, mix(far[k][0], [225, 160, 145], p * (.75 - k * .25))]]);
    ctx.fill();
  });

  ctx.fillStyle = linear(0, hz, 0, H, [[0, col([30, 26, 52], [206, 118, 112], [232, 188, 166])], [.4, col([14, 17, 38], [92, 70, 112], [104, 134, 165])], [1, col([3, 5, 14], [22, 24, 52], [32, 56, 82])]]);
  ctx.fillRect(0, hz, W, H - hz);
  for (let i = 0; i < 150; i++) { // shimmering reflection
    const f = i / 150, y = hz + f * (H - hz), spread = r * (1 + f * 4);
    const x = sx + Math.sin(i * 12.9 + t * (1 + i % 3 * .4)) * spread, len = (8 + f * 55) * (.4 + .6 * Math.abs(Math.sin(i * 7 + t * 1.7)));
    ctx.fillStyle = `rgba(255,220,160,${p * (1 - f * .7) * .55})`; ctx.fillRect(x - len / 2, y, len, 1 + f * 1.6);
  }
  ctx.fillStyle = linear(0, hz - H * .05, 0, hz + H * .05, [[0, 'rgba(255,220,200,0)'], [.5, `rgba(255,222,200,${.32 * p})`], [1, 'rgba(255,220,200,0)']]);
  ctx.fillRect(0, hz - H * .05, W, H * .1);
}

/* ---------- birds ---------- */
// distant bird silhouette with two-jointed wings
function farBird(x, y, s, phase, color) {
  const f = Math.sin(phase), f2 = Math.sin(phase - .9);
  ctx.save(); ctx.translate(x, y + f * s * .12); ctx.scale(s, s); ctx.fillStyle = color;
  for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(0, -.07);
    ctx.quadraticCurveTo(d * .35, -.12 - f * .45, d * .65, -f * .42);
    ctx.quadraticCurveTo(d * .95, -f * .5 - f2 * .1, d * 1.35, -f * .35 - f2 * .38);
    ctx.quadraticCurveTo(d * .9, -f * .3 + .05, d * .62, -f * .32 + .12);
    ctx.quadraticCurveTo(d * .3, -f * .2 + .16, 0, .12);
    ctx.fill();
  }
  ellipse(0, .02, .1, .2, 0, color); ellipse(0, -.17, .065, .08, 0, color);
  ctx.beginPath(); ctx.moveTo(-.05, .16); ctx.lineTo(-.12, .4); ctx.lineTo(.12, .4); ctx.lineTo(.05, .16); ctx.fill();
  ctx.restore();
}
const flock = Array.from({ length: 13 }, (_, i) => ({ dx: -Math.ceil(i / 2) * 62 + rnd(-18, 18), dy: Math.ceil(i / 2) * (i % 2 ? 30 : -22) + rnd(-12, 12), s: rnd(17, 27), p: rnd(0, 6), v: rnd(6.5, 8.5) }));

function feather(x, y, len, wid, ang, c1, c2) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * .25, -wid, len * .8, -wid * .8, len, 0);
  ctx.bezierCurveTo(len * .8, wid * .8, len * .25, wid, 0, 0);
  ctx.fillStyle = linear(0, 0, len, 0, [[0, c1], [1, c2]]); ctx.fill();
  ctx.strokeStyle = 'rgba(255,235,215,.22)'; ctx.lineWidth = .7;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * .92, 0); ctx.stroke();
  ctx.restore();
}
function flyingWing(flap, far) {
  const lift = flap * 1.05;
  ctx.save(); ctx.translate(2, -14); ctx.globalAlpha *= 1;
  ctx.rotate(far ? -.18 : 0); ctx.scale(1, lift >= 0 ? Math.max(.18, lift) : Math.min(-.18, lift));
  const dark = far ? '#14202f' : '#22344c', mid = far ? '#2c4260' : '#4a6d98';
  for (let i = 0; i < 9; i++) feather(-2 - i * 2, -48 + i * 3, 92 - i * 6, 9, -1.9 - i * .13, mid, dark);
  for (let i = 0; i < 9; i++) feather(18 - i * 6, -4, 66 - i * 2, 9, -1.65 - i * .07, mid, dark);
  for (let i = 0; i < 8; i++) feather(18 - i * 5.5, 0, 32, 8, -1.7 - i * .07, far ? '#3b5576' : '#6f97c2', mid);
  ctx.restore();
}
// close-up bird, facing right. o: {flying, flap, beak, head, male}
function bird(x, y, s, dir, o = {}) {
  const male = o.male, back = male ? '#2f5486' : '#6a6f86', crown = male ? '#1f3d6b' : '#565066';
  ctx.save(); ctx.translate(x, y); ctx.scale(s * dir, s); ctx.rotate(o.tilt || 0);
  if (o.flying) flyingWing(o.flap, true);
  for (let i = -3; i <= 3; i++) feather(-38, 8, 82 - Math.abs(i) * 5, 7, Math.PI - (o.flying ? .02 : .42) + i * .07, back, '#161f30');
  if (!o.flying) { // legs
    ctx.strokeStyle = '#5a4034'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    for (const lx of [-6, 14]) { ctx.beginPath(); ctx.moveTo(lx, 28); ctx.lineTo(lx + 3, 52); ctx.lineTo(lx + 14, 56); ctx.moveTo(lx + 3, 52); ctx.lineTo(lx - 6, 56); ctx.stroke(); }
  }
  const body = () => {
    ctx.beginPath(); ctx.moveTo(40, -30);
    ctx.bezierCurveTo(62, -6, 54, 30, 16, 36);
    ctx.bezierCurveTo(-14, 40, -40, 22, -56, 10);
    ctx.bezierCurveTo(-38, -14, -6, -34, 16, -38); ctx.closePath();
  };
  body(); ctx.fillStyle = linear(0, -38, 8, 36, [[0, crown], [.4, back], [.62, male ? '#d9763a' : '#c98d63'], [.85, male ? '#eaa066' : '#e0b795'], [1, '#f4e6d8']]); ctx.fill();
  ctx.save(); body(); ctx.clip(); // feather texture
  let k = 11;
  for (let i = 0; i < 260; i++) {
    k = (k * 73 + 29) % 9973; const fx = -56 + (k % 112), fy = -40 + ((k * 7) % 78);
    ctx.strokeStyle = i % 2 ? 'rgba(255,240,225,.2)' : 'rgba(20,18,30,.18)'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx - 5, fy + 1, fx - 10, fy + 5); ctx.stroke();
  }
  ctx.fillStyle = radial(14, -8, 10, 72, [[0, 'rgba(255,225,190,.12)'], [1, 'rgba(10,10,25,.38)']]); ctx.fillRect(-60, -45, 125, 90);
  ctx.restore();

  ctx.save(); ctx.translate(36, -34); ctx.rotate(o.head || 0); // head
  const beak = o.beak || 0;
  for (const [sgn, c] of [[-1, '#4a3a30'], [1, '#6d5240']]) {
    ctx.save(); ctx.translate(20, -2); ctx.rotate(sgn * beak * .32);
    ctx.beginPath(); ctx.moveTo(0, sgn * 7); ctx.quadraticCurveTo(16, sgn * 3.5, 30, 1); ctx.lineTo(0, 0); ctx.fillStyle = c; ctx.fill(); ctx.restore();
  }
  ellipse(4, -3, 25, 23, 0, radial(8, -10, 2, 32, [[0, male ? '#4876ae' : '#8a8298'], [.65, crown], [1, '#1c2338']]));
  ctx.save(); ctx.beginPath(); ctx.ellipse(4, -3, 25, 23, 0, 0, TAU); ctx.clip();
  ellipse(10, 17, 25, 17, -.2, radial(12, 14, 2, 26, [[0, male ? '#eea468' : '#e4bd9c'], [.7, male ? '#d4793f' : '#c48f6a'], [1, 'rgba(180,100,60,0)']]));
  ctx.restore();
  ellipse(12, -8, 5.6, 5.6, 0, '#c9b49a'); ellipse(12.4, -8, 4.5, 4.5, 0, '#0b0807'); ellipse(14, -9.8, 1.6, 1.6, 0, '#fff');
  ctx.restore();

  if (o.flying) flyingWing(o.flap, false);
  else {
    for (let i = 0; i < 7; i++) feather(6 - i * 3, -10 + i * 3.4, 74 - i * 4, 9, 2.88 - i * .045, back, '#141c2c');
    for (let i = 0; i < 6; i++) feather(20 - i * 5, -17 + i * 3, 36, 9, 2.75 - i * .05, male ? '#6c98c8' : '#908fa6', back);
  }
  ctx.restore();
}
const down = Array.from({ length: 150 }, () => [rnd(0, TAU), Math.sqrt(rnd()), rnd(5, 13)]);
function fluff(x, y, rx, ry, base, light) {
  ellipse(x, y, rx, ry, 0, radial(x + rx * .2, y - ry * .35, 2, rx * 1.2, [[0, light], [1, base]]));
  down.forEach(([a, d, l], i) => {
    const px = x + Math.cos(a) * rx * d, py = y + Math.sin(a) * ry * d;
    ctx.strokeStyle = i % 3 ? 'rgba(205,190,175,.42)' : 'rgba(55,45,40,.35)'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + Math.cos(a) * l * .6, py + Math.sin(a) * l * .4, px + Math.cos(a) * l - 2, py + Math.sin(a) * l - 2); ctx.stroke();
  });
}
function chick(x, y, dir, open, t) {
  ctx.save(); ctx.translate(x, y - open * 7 + Math.sin(t * 3 + x) * 1.2); ctx.scale(dir, 1);
  fluff(0, 18, 31, 32, '#4d4440', '#a3948a');
  ctx.translate(10, -20); ctx.rotate(-.15 - open * .5);
  fluff(0, 0, 21, 19, '#554b47', '#b0a298');
  if (open > .05) { ctx.beginPath(); ctx.moveTo(12, -3); ctx.lineTo(36, -3 - open * 13); ctx.lineTo(21, 2); ctx.lineTo(34, 5 + open * 13); ctx.lineTo(10, 9); ctx.fillStyle = '#c8503c'; ctx.fill(); }
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(13, s * 4 + 2); ctx.lineTo(37, 1 + s * open * 14); ctx.lineTo(15, 2 + s * open * 3); ctx.closePath();
    ctx.fillStyle = s < 0 ? '#e0ab45' : '#f0c868'; ctx.fill();
  }
  ellipse(7, -6, 3.4, 3.4, 0, '#0d0908'); ellipse(8, -7.2, 1.1, 1.1, 0, '#fff');
  ctx.restore();
}

/* ---------- nest, branch, leaves ---------- */
function leaf(x, y, len, ang, hue, light) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(len * .3, -len * .34, len * .72, -len * .26, len, 0); ctx.bezierCurveTo(len * .72, len * .26, len * .3, len * .34, 0, 0);
  ctx.fillStyle = linear(0, -len * .25, len * .4, len * .25, [[0, `hsl(${hue},48%,${light + 16}%)`], [.5, `hsl(${hue},46%,${light}%)`], [.51, `hsl(${hue},50%,${light - 7}%)`], [1, `hsl(${hue},45%,${light - 12}%)`]]); ctx.fill();
  ctx.strokeStyle = 'rgba(230,240,180,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * .95, 0);
  for (let i = 1; i < 6; i++) for (const s of [-1, 1]) { ctx.moveTo(len * i / 7, 0); ctx.lineTo(len * (i / 7 + .12), s * len * .15 * (1 - i / 9)); }
  ctx.stroke(); ctx.restore();
}
function twigs(n, front) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = front ? rnd(.02, Math.PI - .02) : rnd(0, TAU), d = rnd(.45, 1);
    const x = 350 + Math.cos(a) * 215 * rnd(.9, 1.04), depth = front ? d : 0;
    const y = 120 + Math.sin(a) * (32 + depth * 108 * rnd(.8, 1.1));
    const ang = Math.atan2(Math.cos(a) * .35, 1) + rnd(-.5, .5), l = rnd(25, 85);
    ctx.strokeStyle = `hsl(${rnd(22, 40)},${rnd(28, 52)}%,${rnd(11, front ? 52 : 30)}%)`; ctx.lineWidth = rnd(.8, 4.2);
    ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * l / 2, y - Math.sin(ang) * l / 2);
    ctx.quadraticCurveTo(x + rnd(-14, 14), y + rnd(-14, 14), x + Math.cos(ang) * l / 2, y + Math.sin(ang) * l / 2); ctx.stroke();
  }
}
const nestBack = offscreen(700, 320, () => {
  ellipse(350, 122, 212, 52, 0, radial(350, 135, 20, 210, [[0, '#2b1a0e'], [1, '#5d4026']]));
  twigs(520, false);
});
const nestFront = offscreen(700, 320, () => {
  ctx.beginPath(); ctx.moveTo(135, 120); ctx.bezierCurveTo(155, 200, 235, 262, 350, 262); ctx.bezierCurveTo(465, 262, 545, 200, 565, 120); ctx.bezierCurveTo(500, 168, 200, 168, 135, 120);
  ctx.fillStyle = linear(0, 130, 0, 262, [[0, '#755232'], [1, '#24160c']]); ctx.fill();
  twigs(1100, true);
});
const treeLayer = offscreen(1400, 900, () => { // origin of the nest is (700,500)
  const limb = (pts, w) => {
    for (let i = 0; i < 90; i++) {
      const off = rnd(-.5, .5);
      ctx.strokeStyle = i < 6 ? '#35241a' : `hsl(${rnd(18, 30)},${rnd(18, 34)}%,${28 - off * 30 + rnd(-6, 6)}%)`;
      ctx.lineWidth = i < 6 ? w * (1 - i * .13) : rnd(1, 4);
      const o = i < 6 ? 0 : off * w;
      ctx.beginPath(); ctx.moveTo(pts[0], pts[1] + o); ctx.bezierCurveTo(pts[2], pts[3] + o + rnd(-4, 4), pts[4], pts[5] + o + rnd(-4, 4), pts[6], pts[7] + o * .45); ctx.stroke();
    }
  };
  ctx.lineCap = 'round';
  limb([-20, 760, 380, 690, 780, 730, 1230, 620], 62);
  limb([330, 722, 260, 640, 190, 600, 130, 500], 20);
  limb([1030, 665, 1110, 590, 1180, 560, 1300, 450], 18);
  limb([-20, 90, 220, 60, 360, 160, 520, 90], 22);
  const spots = [[130, 500], [200, 590], [300, 640], [1300, 450], [1180, 550], [1230, 620], [120, 750], [980, 700], [80, 100], [280, 110], [460, 120], [1360, 120], [1260, 60]];
  spots.forEach(([x, y]) => { for (let i = 0; i < 22; i++) leaf(x + rnd(-65, 65), y + rnd(-45, 45), rnd(42, 82), rnd(0, TAU), rnd(70, 118), rnd(20, 38)); });
  for (const [x, y] of [[190, 530], [1250, 500], [330, 120], [1000, 720]]) { // blossoms
    for (let n = 0; n < 4; n++) {
      const bx = x + rnd(-60, 60), by = y + rnd(-40, 40), r = rnd(11, 18);
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + n; ellipse(bx + Math.cos(a) * r * .7, by + Math.sin(a) * r * .7, r * .72, r * .52, a, radial(bx, by, 1, r * 1.4, [[0, '#e8899a'], [1, '#fff0ee']])); }
      ellipse(bx, by, r * .28, r * .28, 0, '#e7b23c');
    }
  }
});
const bokeh = Array.from({ length: 55 }, () => [rnd(), rnd(), rnd(14, 75), rnd(0, 6), rnd(0, 1)]);

function envelope(x, y, w, ang, open = 0) {
  const h = w * .64;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.shadowColor = 'rgba(40,15,5,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
  ctx.fillStyle = linear(0, -h / 2, 0, h / 2, [[0, '#d9c29c'], [1, '#c6ab82']]); ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';
  const flap = () => {
    const tip = lerp(h * .13, -h * 1.02, open);
    ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, tip); ctx.lineTo(w / 2, -h / 2); ctx.closePath();
    ctx.fillStyle = linear(0, -h / 2, 0, tip, open > .5 ? [[0, '#c4a87e'], [1, '#ddc8a4']] : [[0, '#f8ecd4'], [1, '#e3ceab']]); ctx.fill();
    ctx.strokeStyle = 'rgba(110,75,40,.35)'; ctx.lineWidth = 1; ctx.stroke();
  };
  if (open > .5) flap();
  const letterUp = seg(open, .55, 1);
  if (letterUp > 0) { // half-unfolded letter rising out
    const lw = w * .86, top = -h / 2 - letterUp * h * .85;
    ctx.fillStyle = linear(0, top, 0, h * .3, [[0, '#fffdf6'], [1, '#efe2cc']]); ctx.fillRect(-lw / 2, top, lw, h * .9);
    ctx.fillStyle = linear(0, top - h * .24, 0, top, [[0, '#d9c8ab'], [1, '#f7edda']]);
    ctx.beginPath(); ctx.moveTo(-lw / 2, top); ctx.lineTo(-lw * .46, top - h * .24 * letterUp); ctx.lineTo(lw * .46, top - h * .24 * letterUp); ctx.lineTo(lw / 2, top); ctx.fill();
    ctx.fillStyle = '#8c2f38'; ctx.textAlign = 'center'; ctx.font = `${w * .14}px 'Great Vibes', cursive`; ctx.fillText('for Pratima', 0, top + h * .27);
  }
  ctx.fillStyle = linear(0, 0, 0, h / 2, [[0, '#f3e5ca'], [1, '#dcc49d']]);
  ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, h * .1); ctx.lineTo(w / 2, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,75,40,.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-w / 2, h / 2); ctx.lineTo(0, 0); ctx.lineTo(w / 2, h / 2); ctx.stroke();
  if (open <= .5) {
    flap();
    ellipse(0, h * .13, w * .075, w * .075, 0, radial(-w * .02, h * .09, 1, w * .08, [[0, '#d4525a'], [1, '#7c161f']]));
    ctx.fillStyle = '#6e2630'; ctx.textAlign = 'center'; ctx.font = `${w * .22}px 'Great Vibes', cursive`; ctx.fillText('Pra', 0, h * .43);
  }
  ctx.restore();
}

/* ---------- nest scene ---------- */
const NEST_T = 17;
function nestScene(t) {
  const u = t - NEST_T;
  ctx.fillStyle = linear(0, 0, 0, H, [[0, '#7fa6b4'], [.45, '#e8c9a0'], [.7, '#a89c66'], [1, '#2e3d26']]); ctx.fillRect(0, 0, W, H);
  bokeh.forEach(([bx, by, r, p, h]) => {
    const x = bx * W, y = by * H + Math.sin(t * .5 + p) * 8;
    const c = by < .45 ? `255,232,190` : h > .5 ? `130,152,80` : `62,94,55`;
    ellipse(x, y, r * 1.5, r * 1.5, 0, radial(x, y, r * .7, r * 1.5, [[0, `rgba(${c},.34)`], [1, `rgba(${c},0)`]]));
  });
  ctx.fillStyle = radial(W * .82, H * .1, 0, Math.max(W, H) * .8, [[0, 'rgba(255,232,180,.8)'], [1, 'rgba(255,210,150,0)']]); ctx.fillRect(0, 0, W, H);

  const zoom = lerp(1.1, 1, seg(u, 0, 9));
  ctx.save(); ctx.translate(W / 2, H * .56); ctx.scale(S * zoom, S * zoom);
  ctx.drawImage(treeLayer, -700, -500 + Math.sin(t * .9) * 2);
  ctx.drawImage(nestBack, -350, -120);

  // feeding: mother alternates between the two chicks
  const cycle = 3, n = Math.floor(u / cycle), c = (u % cycle) / cycle, target = n % 2;
  const lean = u < 9.6 ? seg(c, .15, .45) - seg(c, .65, .9) : 0;
  const feeding = u < 9.6 && c > .2 && c < .7;
  const mx = lerp(-170, target ? -70 : -128, lean), my = lerp(-38, -58, lean);
  bird(mx, my, 1.15, 1, { head: lean * (target ? .42 : .55), tilt: lean * .22, beak: feeding ? .25 : 0 });

  // father: perched, hops to the envelope, then flies away with it
  const hop = seg(u, 9.5, 11.3), take = seg(u, 12.2, 17);
  const home = { x: 188, y: -42 }, grab = { x: 150, y: 12 };
  let fx = lerp(home.x, grab.x, hop), fy = lerp(home.y, grab.y, hop) - Math.sin(hop * Math.PI) * 60;
  fx = lerp(fx, -260, take * take); fy = lerp(fy, -720, take);
  const flying = take > 0, dip = seg(u, 11.1, 11.7) - seg(u, 11.8, 12.3);
  const lift = seg(u, 12.2, 13.2), ex = lerp(96, fx - 78, lift), ey = lerp(62, fy + 17, lift);

  chick(-48, -2, -1, !target && u < 9.6 ? clamp(lean + .5 + .35 * Math.sin(t * 14)) : .15 + .15 * Math.sin(t * 9), t);
  chick(14, 2, -1, target && u < 9.6 ? clamp(lean + .5 + .35 * Math.sin(t * 15)) : .15 + .15 * Math.sin(t * 11 + 2), t);
  if (feeding && c < .55) ellipse(mx + 74, my - 10 + lean * 34, 6, 4, .5, '#8d5a2b');
  ctx.drawImage(nestFront, -350, -120);
  // envelope leans on the front rim so the name stays readable
  if (!flying) envelope(96, 62, 112, -.12 - dip * .05);
  if (flying) {
    envelope(ex, ey + 6, 100, .15 + Math.sin(t * 5) * .08);
    bird(fx, fy, 1.15, -1, { male: true, flying: true, flap: Math.sin(t * 11), tilt: -.35, beak: .15 });
  } else {
    bird(fx, fy, 1.18, -1, { male: true, flying: hop > .02 && hop < .98, flap: Math.sin(t * 16), tilt: dip * .5, head: dip * .5 + Math.sin(t * 1.3) * .05 });
  }
  ctx.restore();
}

/* ---------- petals, sparkles, butterflies ---------- */
const petals = Array.from({ length: 70 }, () => ({ x: rnd(), y: rnd(), s: rnd(8, 19), v: rnd(.03, .09), p: rnd(0, 6), vx: rnd(-1, 1), vy: rnd(-1, .5) }));
function petalShape(x, y, s, rot, flip) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, .25 + .75 * Math.abs(flip));
  ctx.beginPath(); ctx.moveTo(0, s); ctx.bezierCurveTo(-s * 1.35, s * .25, -s * .85, -s, -s * .12, -s * .72); ctx.quadraticCurveTo(0, -s * .62, s * .12, -s * .72); ctx.bezierCurveTo(s * .85, -s, s * 1.35, s * .25, 0, s);
  ctx.fillStyle = linear(0, s, 0, -s, [[0, '#6d0718'], [.6, '#c4203c'], [1, '#ee6377']]); ctx.fill(); ctx.restore();
}
function rain(t, alpha) {
  ctx.globalAlpha = alpha;
  petals.forEach((q, i) => { if (i % 2) return; const y = ((q.y + t * q.v) % 1.15) - .08; petalShape(q.x * W + Math.sin(t * .8 + q.p) * 40, y * H, q.s * .8, t * .7 + q.p, Math.sin(t * 1.6 + q.p)); });
  ctx.globalAlpha = 1;
}
function sparkle(x, y, r, a) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(a);
  ellipse(x, y, r, r, 0, radial(x, y, 0, r, [[0, 'rgba(255,240,200,.9)'], [.3, 'rgba(255,200,110,.3)'], [1, 'rgba(255,180,90,0)']]));
  ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.moveTo(x - r * 1.6, y); ctx.quadraticCurveTo(x, y, x, y - r * 1.6); ctx.quadraticCurveTo(x, y, x + r * 1.6, y); ctx.quadraticCurveTo(x, y, x, y + r * 1.6); ctx.quadraticCurveTo(x, y, x - r * 1.6, y); ctx.fill();
  ctx.restore();
}
const dust = Array.from({ length: 130 }, () => [rnd(0, TAU), rnd(.1, 1), rnd(2, 6), rnd(0, 6), rnd()]);
function butterfly(x, y, s, t, hue, ang) {
  const f = .18 + .82 * Math.abs(Math.sin(t));
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
  for (const d of [-1, 1]) {
    ctx.save(); ctx.scale(d * f, 1);
    for (const [path, lower] of [[[3, -4, 20, -52, 66, -48, 52, -18, 46, 2, 20, 4, 2, 2], false], [[2, 2, 36, 0, 52, 22, 34, 38, 18, 50, 6, 26, 2, 6], true]]) {
      ctx.beginPath(); ctx.moveTo(path[0], path[1]); ctx.bezierCurveTo(...path.slice(2, 8)); ctx.bezierCurveTo(...path.slice(8));
      ctx.fillStyle = radial(4, 0, 2, 62, [[0, `hsl(${hue - 18},70%,28%)`], [.4, `hsl(${hue},92%,58%)`], [.78, `hsl(${hue + 16},95%,70%)`], [.9, '#1d100c'], [1, '#1d100c']]); ctx.fill();
      ctx.strokeStyle = 'rgba(30,15,10,.75)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.lineWidth = .7; ctx.beginPath();
      for (let i = 0; i < 4; i++) { const ex = lower ? 38 - i * 8 : 56 - i * 7, ey = lower ? 12 + i * 8 : -42 + i * 13; ctx.moveTo(3, lower ? 4 : -1); ctx.quadraticCurveTo(ex * .5, ey * .7, ex, ey); }
      ctx.stroke();
    }
    ellipse(48, -38, 2.4, 2.4, 0, '#fff'); ellipse(54, -28, 1.8, 1.8, 0, '#fff'); ellipse(31, 34, 1.8, 1.8, 0, '#fff');
    ctx.restore();
  }
  ellipse(0, 3, 3.6, 19, 0, '#241410'); ellipse(0, -18, 4.2, 4.6, 0, '#241410');
  ctx.strokeStyle = '#241410'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-1, -21); ctx.quadraticCurveTo(-5, -34, -13, -39); ctx.moveTo(1, -21); ctx.quadraticCurveTo(5, -34, 13, -39); ctx.stroke();
  ctx.restore();
}
const flies = Array.from({ length: 11 }, (_, i) => ({ a: i / 11 * TAU + rnd(-.2, .2), r: rnd(.55, 1), s: rnd(.45, .95), hue: [28, 42, 205, 330, 275][i % 5], p: rnd(0, 6) }));
function butterflies(t, born) {
  const k = seg(born, 0, 3.5);
  flies.forEach(f => {
    const a = f.a + Math.sin(born * .35 + f.p) * .35;
    const x = W / 2 + Math.cos(a) * W * .44 * f.r * k + Math.sin(born * 1.3 + f.p) * 26;
    const y = H * .54 + Math.sin(a) * H * .36 * f.r * k + Math.cos(born * 1.7 + f.p) * 22;
    ctx.globalAlpha = clamp(born * 1.5);
    butterfly(x, y, f.s * Math.max(S, .65) * (.3 + .7 * k), t * 11 + f.p, f.hue, Math.cos(a) * .45 + Math.sin(born + f.p) * .2);
    ctx.globalAlpha = 1;
  });
}

/* ---------- blooming rose ---------- */
function rosePetal(r, len, wid, curl, shade) {
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-wid * .75, -len * .12, -wid * 1.12, -len * .78, -wid * .5, -len * .98);
  ctx.bezierCurveTo(-wid * .22, -len * 1.12, wid * .12, -len * (.96 + curl * .08), wid * .5, -len);
  ctx.bezierCurveTo(wid * 1.12, -len * .8, wid * .75, -len * .12, 0, 0);
  ctx.shadowColor = 'rgba(35,0,6,.6)'; ctx.shadowBlur = 16;
  ctx.fillStyle = radial(0, 0, len * .08, len * 1.12, [[0, `hsl(348,85%,${8 + shade * 5}%)`], [.5, `hsl(349,80%,${22 + shade * 11}%)`], [.88, `hsl(350,78%,${35 + shade * 14}%)`], [1, `hsl(352,82%,${47 + shade * 15}%)`]]);
  ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = `rgba(255,170,175,${.25 + shade * .2})`; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-wid * .86, -len * .72); ctx.bezierCurveTo(-wid * .42, -len * 1.08, wid * .12, -len * (.95 + curl * .08), wid * .5, -len); ctx.quadraticCurveTo(wid * .82, -len * .93, wid * .9, -len * .72); ctx.stroke();
}
function rose(cx, cy, R, bloom, t) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(t * .7) * .025);
  const grow = seg(bloom, 0, .3);
  ctx.lineCap = 'round'; ctx.strokeStyle = linear(-8, 0, 8, 0, [[0, '#1f4220'], [.5, '#4e7a36'], [1, '#1f4220']]); ctx.lineWidth = R * .075;
  ctx.beginPath(); ctx.moveTo(0, R * .3); ctx.bezierCurveTo(R * .12, R * .9, -R * .14, R * 1.3, R * .02, R * (.3 + 1.7 * grow)); ctx.stroke();
  leaf(0, R * 1.18, R * .95 * grow, -.35, 112, 24); leaf(-R * .03, R * 1.32, R * .88 * grow, Math.PI + .3, 106, 21);
  for (let i = 0; i < 5; i++) leaf(0, R * .38, R * .82 * grow, Math.PI / 2 + (i - 2) * .68, 100, 23);
  const open = seg(bloom, .15, 1), sc = .35 + .65 * seg(bloom, .05, .85);
  ctx.scale(sc, sc);
  // rings from outer (0) to heart
  const rings = [[5, 1.05, .82, .0], [5, .93, .72, .6], [5, .79, .6, 1.25], [5, .65, .5, .25], [4, .52, .42, 1.0], [4, .4, .34, 1.8], [3, .3, .27, .4], [3, .21, .2, 1.5]];
  rings.forEach(([n, len, wid, off], k) => {
    const o = seg(open, k * .06, .62 + k * .05);
    for (let i = 0; i < n; i++) {
      ctx.save();
      const a = off + i * TAU / n + (1 - o) * 1.4 + Math.sin(i * 7 + k) * .12;
      ctx.translate(0, -R * k * .018); ctx.scale(1, .8); ctx.rotate(a);
      const spread = lerp(.38, 1, o) * (1 + Math.sin(i * 5 + k * 3) * .06);
      rosePetal(R, R * len * spread, R * wid * lerp(.65, 1, o), Math.sin(i + k), clamp(.55 + .45 * -Math.cos(a) - k * .03));
      ctx.restore();
    }
  });
  ctx.translate(0, -R * .14); // tight spiral heart
  for (let i = 0; i < 7; i++) {
    const r = R * (.15 - i * .018);
    ctx.beginPath(); ctx.ellipse(Math.cos(i * 2.4) * R * .012, Math.sin(i * 2.4) * R * .012, r, r * .78, i * 2.4, .2, 4.3);
    ctx.strokeStyle = '#4d0310'; ctx.lineWidth = R * .035; ctx.stroke();
    ctx.strokeStyle = `hsl(350,75%,${34 + i * 2}%)`; ctx.lineWidth = R * .012; ctx.stroke();
  }
  ctx.restore();
}

/* ---------- timeline (seconds) ---------- */
const T = { nest: NEST_T, drop: 34, land: 42.5, open: 43, msg: 46.5, rose: 52, button: 61 };
const video = $('roseVideo');
let hasVideo = false;
video.addEventListener('loadeddata', () => hasVideo = true);

function render(t) {
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  if (t < T.nest + .8) {
    sky(seg(t, .5, 13), t);
    const m = Math.max(S, .55);
    flock.forEach(b => {
      const x = -250 * m + (t - 6) * W * .125 + b.dx * m, y = H * .3 + b.dy * m - (t - 6) * H * .008 + Math.sin(t * 1.2 + b.p) * 9;
      if (t > 5) farBird(x, y, b.s * m, t * b.v + b.p, 'rgba(32,22,38,.92)');
    });
    if (t > 9) for (let i = 0; i < 3; i++) farBird(W * 1.1 - (t - 9 - i * .6) * W * .15, H * (.17 + i * .06), (34 - i * 5) * m, t * (6 + i) + i, 'rgba(28,18,32,.95)');
  }
  if (t >= T.nest - .8 && t < T.drop) {
    ctx.globalAlpha = 1;
    const a = seg(t, T.nest - .8, T.nest + .8);
    if (a < 1) { const layer = offscreen(cv.width, cv.height, () => { ctx.scale(cv.width / W, cv.height / H); nestScene(t); }); ctx.globalAlpha = a; ctx.drawImage(layer, 0, 0, W, H); ctx.globalAlpha = 1; }
    else nestScene(t);
  }
  if (t >= T.drop - .8) {
    ctx.globalAlpha = seg(t, T.drop - .8, T.drop);
    if (t >= T.drop) ctx.globalAlpha = 1;
    const layerNeeded = ctx.globalAlpha < 1;
    if (layerNeeded) { const a = ctx.globalAlpha; const layer = offscreen(cv.width, cv.height, () => { ctx.scale(cv.width / W, cv.height / H); sky(.88, t); }); ctx.globalAlpha = a; ctx.drawImage(layer, 0, 0, W, H); ctx.globalAlpha = 1; }
    else sky(.88, t);
  }
  if (t >= T.drop) {
    const u = t - T.drop, m = Math.max(S, .55);
    // father crosses the sky and lets go
    const bx = lerp(W * 1.15, -W * .25, clamp(u / 8)), by = H * .22 + Math.sin(u * 1.6) * 14;
    const dropAt = 3.4, released = u > dropAt, flap = Math.sin(t * 10);
    if (!released) envelope(bx - 78 * m * 1.2, by + 26 * m + flap * 3, 100 * m * 1.1, .2 + Math.sin(t * 4) * .12);
    if (u < 8) bird(bx, by + flap * -5, 1.2 * m, -1, { male: true, flying: true, flap, beak: released ? 0 : .15 });

    const restY = H * .73, big = Math.min(W * .7, H * .33, 400);
    const gone = seg(t, T.rose - 1, T.rose + 1);
    if (released && gone < 1) {
      const relX = lerp(W * 1.15, -W * .25, dropAt / 8) - 94 * m, relY = H * .22 + 26 * m;
      const f = clamp((t - T.drop - dropAt) / (T.land - T.drop - dropAt)), e = ease(f);
      const x = lerp(relX, W / 2, e) + Math.sin(f * 11) * W * .09 * (1 - f);
      const y = lerp(relY, restY, f * f * .4 + e * .6) + Math.sin(t * 2) * 5 * f;
      const w = lerp(110 * m, big, e), rot = Math.sin(f * 14) * .55 * (1 - f);
      const op = seg(t, T.open, T.open + 3);
      if (op > 0) sparkle(W / 2, y - w * .2, w * .5, .55 * Math.sin(Math.min(op, 1) * Math.PI * .8));
      ctx.globalAlpha = 1 - gone;
      envelope(x, y + gone * H * .25, w, rot, op);
      ctx.globalAlpha = 1;
      for (let i = 0; i < 14; i++) sparkle(x + Math.sin(i * 4 + t * 3) * w * .5, y - (i * 13 % 90) * (1 - f) - 10, 2 + i % 3, (1 - f) * Math.abs(Math.sin(t * 5 + i)));
    }
    const burst = t - T.open - .8;
    if (burst > 0) {
      const dim = seg(t, T.rose - 1, T.rose + 2);
      ctx.fillStyle = `rgba(45,12,30,${dim * .58})`; ctx.fillRect(0, 0, W, H);
      if (t > T.rose) {
        const R = Math.min(W * .3, H * .17), cy = H * .47;
        ellipse(W / 2, cy, R * 2.4, R * 2.4, 0, radial(W / 2, cy, 0, R * 2.4, [[0, `rgba(255,170,130,${.5 * dim})`], [1, 'rgba(255,150,120,0)']]));
        if (!hasVideo) rose(W / 2, cy, R, clamp((t - T.rose) / 8), t);
      }
      dust.forEach(([a, d, r, p, h]) => {
        const k = 1 - Math.exp(-burst * 1.4), x = W / 2 + Math.cos(a) * d * W * .55 * k;
        const y = H * .54 + Math.sin(a) * d * H * .5 * k + Math.sin(t + p) * 10;
        sparkle(x, y, r * (.6 + h * .6), (.25 + .75 * Math.abs(Math.sin(t * 2.5 + p))) * (burst < 4 ? 1 : h > .55 ? .75 : 0));
      });
      if (burst < 5) petals.forEach(q => {
        const k = 1 - Math.exp(-burst * 1.5);
        ctx.globalAlpha = clamp(5 - burst);
        petalShape(W / 2 + q.vx * W * .5 * k, H * .54 + q.vy * H * .45 * k + burst * burst * H * .022, q.s * (.6 + k * .6), burst * 2 + q.p, Math.sin(burst * 3 + q.p));
        ctx.globalAlpha = 1;
      });
      rain(t, seg(burst, 2, 6));
      butterflies(t, burst);
    }
  }
  // gentle vignette and fades between scenes
  ctx.fillStyle = radial(W / 2, H / 2, Math.min(W, H) * .45, Math.max(W, H) * .78, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(10,5,15,.45)']]);
  ctx.fillRect(0, 0, W, H);
}

function resize() {
  W = innerWidth; H = innerHeight;
  const d = Math.min(devicePixelRatio || 1, 1.75);
  cv.width = W * d; cv.height = H * d;
  S = Math.min(W / 640, H / 760);
}
addEventListener('resize', resize); resize();

/* ---------- sunflower pointer (head faces the button) ---------- */
(function sunflower() {
  const old = ctx; ctx = $('sunflower').getContext('2d');
  ctx.lineCap = 'round'; ctx.strokeStyle = '#4b7a2c'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(45, 350); ctx.quadraticCurveTo(50, 210, 140, 130); ctx.stroke();
  leaf(60, 265, 110, -.25, 100, 30); leaf(55, 295, 80, -2.5, 96, 28);
  ctx.translate(145, 120); ctx.rotate(.18); ctx.scale(.86, 1);
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 22; i++) {
    const a = i * TAU / 22 + layer * .14;
    feather(Math.cos(a) * 40, Math.sin(a) * 40, 78 - layer * 9 + rnd(-6, 6), 15, a + rnd(-.07, .07), layer === 2 ? '#f09a0c' : '#d97f06', layer ? '#ffd930' : '#f2b612');
  }
  ellipse(0, 0, 52, 52, 0, radial(8, -8, 4, 56, [[0, '#8a6a1c'], [.45, '#4a2a0c'], [1, '#2a1505']]));
  for (let i = 1; i < 190; i++) { const r = Math.sqrt(i) * 3.55, a = i * 2.39996; ellipse(Math.cos(a) * r, Math.sin(a) * r, 2.4, 2.4, 0, i < 60 ? '#a98a24' : i < 140 ? '#5a3410' : '#c58a1c'); }
  ctx = old;
})();

/* ---------- control ---------- */
let t0 = null, fired = {};
const once = (k, cond, fn) => { if (cond && !fired[k]) { fired[k] = 1; fn(); } };
function frame(now) {
  const t = t0 === null ? 0 : (now - t0) / 1000;
  render(t0 === null ? now / 1000 % 1 : t);
  if (t0 !== null) {
    once('birds', t > 4.5, () => play('birds'));
    once('quiet', t > T.drop + 4, () => sounds.birds.pause());
    once('magic', t > T.open, () => play('magic'));
    once('msg', t > T.msg, () => $('message').classList.add('show'));
    once('rose', t > T.rose && hasVideo, () => { video.classList.add('show'); video.currentTime = 0; video.play().catch(() => {}); });
    once('button', t > T.button, () => $('clickWrap').classList.add('show'));
  }
  requestAnimationFrame(frame);
}
function begin(offset = 0) {
  fired = {}; t0 = performance.now() - offset * 1000;
  $('start').classList.add('hidden'); $('final').classList.add('hidden');
  $('message').classList.remove('show'); $('clickWrap').classList.remove('show'); video.classList.remove('show'); video.pause();
  sounds.birds.pause(); play('music');
}
$('final').classList.add('hidden');
$('startBtn').onclick = () => begin();
$('clickBtn').onclick = () => { $('final').classList.remove('hidden'); play('magic'); };
$('replay').onclick = () => begin();
const jump = parseFloat(new URLSearchParams(location.search).get('t')); // preview: index.html?t=45
if (!isNaN(jump)) begin(jump);
requestAnimationFrame(frame);
