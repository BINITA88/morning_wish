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
  music: new Audio('assets/sunrise.mp3'), // sunrise and flying birds; stops at the nest
  song: new Audio('assets/videoplayback.mp4'), // takes over at the nest and repeats until the end
  birds: new Audio('assets/birds.mp3'),   // birdsong, during flight and nest
  magic: new Audio('assets/magic.mp3')    // when the letter opens
};
sounds.music.loop = sounds.song.loop = sounds.birds.loop = true;
sounds.music.volume = .6;
const play = n => { sounds[n].currentTime = 0; return sounds[n].play(); };
const quietly = n => play(n).catch(() => {});
let fader;
function startMusic() {
  clearInterval(fader); sounds.music.volume = .6;
  // if the browser blocks sound, show a small hint asking for a tap
  play('music').then(() => $('soundHint').classList.remove('show'))
    .catch(e => { if (e.name === 'NotAllowedError') $('soundHint').classList.add('show'); });
}
let fadeIn;
function startSong() {
  clearInterval(fadeIn); sounds.song.muted = false; sounds.song.volume = 0;
  play('song').then(() => $('soundHint').classList.remove('show'))
    .catch(e => { if (e.name === 'NotAllowedError') $('soundHint').classList.add('show'); });
  let steps = 25;
  fadeIn = setInterval(() => {
    sounds.song.volume = Math.min(.75, sounds.song.volume + .03);
    if (!--steps) clearInterval(fadeIn);
  }, 90);
}
function stopMusic() { // gentle fade as the nest appears
  $('soundHint').classList.remove('show');
  clearInterval(fader);
  let steps = 20;
  fader = setInterval(() => {
    sounds.music.volume = Math.max(0, sounds.music.volume - .03);
    if (!--steps) { sounds.music.pause(); clearInterval(fader); }
  }, 70);
}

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
const glowSprite = offscreen(256, 256, () => { ctx.fillStyle = radial(128, 128, 0, 128, [[0, 'rgba(255,170,90,.55)'], [.25, 'rgba(255,120,80,.18)'], [1, 'rgba(255,100,80,0)']]); ctx.fillRect(0, 0, 256, 256); });
const raySprite = offscreen(512, 512, () => {
  ctx.translate(256, 256);
  for (let i = 0; i < 14; i++) {
    ctx.rotate(Math.PI / 7); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(256, -8 * (1 + Math.sin(i * 3))); ctx.lineTo(256, 9); ctx.closePath();
    ctx.fillStyle = radial(0, 0, 14, 256, [[0, 'rgba(255,205,140,.03)'], [1, 'rgba(255,200,140,0)']]); ctx.fill();
  }
});
const upright = () => H > W * 1.15;                       // phones and tablets held upright
const horizon = () => H * (upright() ? .66 : .72);
const relief = () => upright() ? Math.min(H, W * .95) : H; // how tall the landscape features are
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

let mirror;
function sky(p, t) { // p: 0 = night, 1 = full morning
  const hz = horizon(), U = relief();
  const col = (a, b, c) => p < .5 ? mix(a, b, p * 2) : mix(b, c, p * 2 - 1);
  ctx.fillStyle = linear(0, 0, 0, hz, [
    [0, col([4, 7, 22], [40, 52, 110], [70, 128, 192])],
    [.55, col([14, 20, 48], [140, 90, 140], [150, 188, 218])],
    [.85, col([30, 28, 58], [242, 133, 105], [252, 208, 170])],
    [1, col([52, 36, 60], [255, 186, 110], [255, 232, 188])]]);
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = clamp(1 - p * 2.2);
  if (p < .46) stars.forEach(s => ellipse(s[0] * W, s[1] * H, s[2], s[2], 0, `rgba(255,255,255,${.5 + .5 * Math.sin(t * 2 + s[3])})`));
  ctx.globalAlpha = 1;

  const sx = W * .5, sy = lerp(hz + U * .11, hz - U * (upright() ? .6 : .38), p), r = Math.min(W, H) * .062;
  ctx.globalCompositeOperation = 'lighter';
  const far1 = Math.max(W, H) * .75;
  ctx.globalAlpha = clamp(p * 1.6); ctx.drawImage(glowSprite, sx - far1, sy - far1, far1 * 2, far1 * 2);
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * .012); ctx.globalAlpha = clamp(p); // soft light rays
  ctx.drawImage(raySprite, -far1, -far1, far1 * 2, far1 * 2);
  ctx.restore(); ctx.globalAlpha = 1;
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
    const base = hz - U * (.075 - k * .032), amp = U * (.065 - k * .012);
    const span = Math.max(W, U * 1.55), shift = (span - W) / 2; // never squeeze the mountains into spikes
    ctx.beginPath(); ctx.moveTo(0, hz + 2);
    pts.forEach((v, i) => {
      const x = i / 160 * span - shift, dip = 1 - .6 * Math.exp(-(((x - sx) / (span * .17)) ** 2));
      ctx.lineTo(x, Math.min(hz, base - (v + 1) * amp * dip + (1 - dip) * U * .035));
    });
    ctx.lineTo(W, hz + 2); ctx.closePath();
    ctx.fillStyle = linear(0, base - amp * 2, 0, hz, [[0, mix(...far[k], p)], [1, mix(far[k][0], [225, 160, 145], p * (.75 - k * .25))]]);
    ctx.fill();
  });

  const deep = H - hz, small = Math.min(W, H) < 600, d = (ctx.canvas.width / W) * (small ? .6 : .8);
  const reach = Math.min(hz, deep * 1.7 + 12), top = hz - reach;
  if (!mirror) mirror = document.createElement('canvas');
  const mw = Math.ceil(W * d), mh = Math.ceil(reach * d);
  if (mirror.width !== mw || mirror.height !== mh) { mirror.width = mw; mirror.height = mh; }
  mirror.getContext('2d').drawImage(ctx.canvas, 0, top * (ctx.canvas.height / H), ctx.canvas.width, reach * (ctx.canvas.height / H), 0, 0, mw, mh);
  ctx.fillStyle = col([10, 12, 30], [60, 50, 90], [70, 100, 130]); ctx.fillRect(0, hz, W, deep);
  const row = small ? 2.5 : 1.8;
  for (let y = 0; y < deep; y += row) {
    const f = y / deep, from = Math.max(top, hz - y * 1.7 - 4 + Math.sin(y * .11 - t * 1.3) * 2 * f);
    const dx = Math.sin(y * .17 + t * 1.4) * (.4 + f * 2.5) + Math.sin(y * .047 - t * .8) * f * 3;
    ctx.drawImage(mirror, 0, (from - top) * d, mw, Math.max(1, 2 * d), dx - 8, hz + y, W + 16, row + .7);
  }
  ctx.fillStyle = linear(0, hz, 0, H, [[0, 'rgba(30,35,70,.08)'], [.5, 'rgba(18,34,62,.34)'], [1, 'rgba(5,14,30,.72)']]);
  ctx.fillRect(0, hz, W, deep);
  // soft, blurred sun on the water
  ctx.save(); ctx.translate(sx, Math.min(H, hz + Math.max(0, hz - sy) / 1.7)); ctx.scale(1, 1.5);
  ellipse(0, 0, r * 3, r * 3, 0, radial(0, 0, 0, r * 3, [[0, `rgba(255,232,185,${.8 * p})`], [.3, `rgba(255,214,165,${.6 * p})`], [.6, `rgba(255,190,140,${.2 * p})`], [1, 'rgba(255,180,130,0)']]));
  ctx.restore();
  ctx.fillStyle = linear(0, hz - H * .05, 0, hz + H * .05, [[0, 'rgba(255,220,200,0)'], [.5, `rgba(255,222,200,${.32 * p})`], [1, 'rgba(255,220,200,0)']]);
  ctx.fillRect(0, hz - H * .05, W, H * .1);
}

/* ---------- wooden boat with a rower ---------- */
const boatSprite = offscreen(520, 230, () => {
  const hull = () => {
    ctx.beginPath(); ctx.moveTo(22, 128);
    ctx.bezierCurveTo(130, 164, 370, 166, 502, 112);
    ctx.bezierCurveTo(470, 168, 420, 204, 360, 208);
    ctx.lineTo(150, 208); ctx.bezierCurveTo(95, 202, 48, 170, 22, 128); ctx.closePath();
  };
  hull(); ctx.fillStyle = linear(0, 125, 0, 208, [[0, '#8a5434'], [.4, '#4c2b1c'], [1, '#150b08']]); ctx.fill();
  ctx.save(); hull(); ctx.clip();
  for (let i = 0; i < 5; i++) { // planks
    ctx.strokeStyle = 'rgba(10,4,2,.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, 138 + i * 15); ctx.bezierCurveTo(150, 172 + i * 13, 370, 172 + i * 13, 510, 122 + i * 16); ctx.stroke();
  }
  for (let i = 0; i < 500; i++) { const x = rnd(20, 500), y = rnd(120, 208); ctx.strokeStyle = i % 2 ? 'rgba(255,190,130,.14)' : 'rgba(0,0,0,.2)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rnd(6, 26), y + rnd(-1, 2)); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = '#d99a63'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(22, 128); ctx.bezierCurveTo(130, 164, 370, 166, 502, 112); ctx.stroke();
  // rower, backlit by the sunrise
  const body = linear(220, 40, 300, 150, [[0, '#241a28'], [1, '#0d0910']]);
  ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(228, 150); ctx.bezierCurveTo(224, 108, 236, 76, 258, 70); ctx.bezierCurveTo(284, 70, 292, 96, 292, 120); ctx.lineTo(330, 132); ctx.lineTo(338, 152); ctx.closePath(); ctx.fill();
  ellipse(266, 54, 15, 17, .1, body);
  ctx.beginPath(); ctx.moveTo(224, 52); ctx.quadraticCurveTo(266, 6, 310, 52); ctx.quadraticCurveTo(266, 62, 224, 52); ctx.fillStyle = linear(0, 20, 0, 58, [[0, '#8d6b45'], [1, '#2c1e16']]); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,140,.7)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(224, 52); ctx.quadraticCurveTo(266, 6, 310, 52); ctx.moveTo(230, 138); ctx.bezierCurveTo(228, 104, 238, 82, 256, 72); ctx.stroke();
  // hanging lantern at the bow
  ctx.strokeStyle = '#1c100b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(458, 138); ctx.lineTo(462, 74); ctx.lineTo(484, 74); ctx.stroke();
  ellipse(484, 90, 26, 26, 0, radial(484, 90, 2, 26, [[0, 'rgba(255,205,110,.85)'], [1, 'rgba(255,170,70,0)']]));
  ellipse(484, 89, 7, 10, 0, '#ffd98a');
});
function boat(t) {
  const hz = horizon(), w = upright() ? W * .5 : Math.max(190, Math.min(W * .27, H * .52)), k = w / 520;
  const x = W * .1 + t * W * .011, y = hz + (H - hz) * .46 + Math.sin(t * 1.3) * 2.5;
  const rock = Math.sin(t * 1.1) * .012, water = y + 62 * k;
  for (let i = 0; i < 52; i++) { // broken reflection
    const sy = 205 - i * 3.6, f = i / 52;
    ctx.globalAlpha = .42 * (1 - f);
    ctx.drawImage(boatSprite, 0, sy, 520, 4, x + Math.sin(i * .8 + t * 2.4) * (1 + f * 9) * k * 2, water + i * 3.2 * k, w, 4 * k);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,222,195,.3)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) { // wake spreading behind
    const g = (t * .35 + i / 5) % 1;
    ctx.globalAlpha = 1 - g; ctx.beginPath(); ctx.ellipse(x + w * (.2 - g * .45), water + g * 9, w * (.12 + g * .3), 2 + g * 9, 0, .35, Math.PI * 1.15); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(x + w / 2, water); ctx.rotate(rock); ctx.scale(k, k); ctx.translate(-260, -208);
  ctx.drawImage(boatSprite, 0, 0);
  const row = Math.sin(t * 1.8), tipX = 150 - row * 75, tipY = 214 - Math.max(0, Math.cos(t * 1.8)) * 20;
  ctx.lineCap = 'round'; ctx.strokeStyle = '#1b1016'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(262, 92); ctx.lineTo(248 - row * 16, 124); ctx.stroke();
  ctx.strokeStyle = '#6b4329'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(282 - row * 8, 100); ctx.lineTo(tipX, tipY); ctx.stroke();
  ellipse(tipX, tipY, 24, 6, Math.atan2(tipY - 100, tipX - 282), '#523220');
  ctx.restore();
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
const bodies = [false, true].map(male => offscreen(520, 368, () => {
  const back = male ? '#2f5486' : '#6a6f86', crown = male ? '#1f3d6b' : '#565066';
  ctx.scale(4, 4); ctx.translate(62, 46);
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
}));
function beakRose(x, y, ang) { // a single red rose, held by its stem
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.lineCap = 'round';
  ctx.strokeStyle = '#3f6a28'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(-24, 3); ctx.quadraticCurveTo(-4, -3, 17, 0); ctx.stroke();
  leaf(-8, 0, 19, 2.2, 105, 28); leaf(2, -1, 16, -1.9, 100, 33);
  ctx.translate(24, 0);
  for (const a of [2.5, 3.14, 3.8]) leaf(-4, 0, 17, a + .5, 105, 27);
  for (const [n, d, r, c1, c2] of [[6, 8, 9.5, '#8f0d22', '#d62a44'], [5, 4.5, 8, '#a8122a', '#e8475c'], [4, 2, 5.5, '#7d0a1c', '#d4304a']])
    for (let i = 0; i < n; i++) { const a = i * TAU / n + d; ellipse(Math.cos(a) * d, Math.sin(a) * d, r, r * .8, a, radial(0, 0, 1, d + r, [[0, c1], [1, c2]])); }
  ctx.strokeStyle = 'rgba(70,0,14,.75)'; ctx.lineWidth = 1.1;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(Math.sin(i * 2) * 1.2, Math.cos(i * 2) * 1.2, 1.5 + i * 1.9, i * 1.7, i * 1.7 + 3.9); ctx.stroke(); }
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
  ctx.drawImage(bodies[male ? 1 : 0], -62, -46, 130, 92);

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
  if (o.rose) beakRose(40, 2, -.5);
  ellipse(12, -8, 5.6, 5.6, 0, '#c9b49a'); ellipse(12.4, -8, 4.5, 4.5, 0, '#0b0807'); ellipse(14, -9.8, 1.6, 1.6, 0, '#fff');
  ctx.restore();

  if (o.flying) flyingWing(o.flap, false);
  else {
    for (let i = 0; i < 7; i++) feather(6 - i * 3, -10 + i * 3.4, 74 - i * 4, 9, 2.88 - i * .045, back, '#141c2c');
    for (let i = 0; i < 6; i++) feather(20 - i * 5, -17 + i * 3, 36, 9, 2.75 - i * .05, male ? '#6c98c8' : '#908fa6', back);
  }
  ctx.restore();
}
// soft downy plumage: a feathered-edge base covered in thousands of fine barbs, painted once
function plumage(rx, ry, paint) {
  const K = 4, P = 14;
  const img = offscreen((rx + P) * 2 * K, (ry + P) * 2 * K, () => {
    ctx.scale(K, K); ctx.translate(rx + P, ry + P); ctx.lineCap = 'round';
    ctx.save(); ctx.scale(1, ry / rx);
    for (let n = 0; n < 150; n++) { // rounded, soft mass
      const a = rnd(0, TAU), d = Math.sqrt(rnd()) * rx * .8, x = Math.cos(a) * d, y = Math.sin(a) * d, c = paint(x / rx, y / rx);
      ellipse(x, y, rx * .3, rx * .3, 0, radial(x, y, 0, rx * .3, [[0, `rgba(${c},.75)`], [1, `rgba(${c},0)`]]));
    }
    ellipse(0, 0, rx * .86, rx * .86, 0, radial(rx * .2, -rx * .25, 0, rx * 1.1, [[0, `rgba(${paint(.1, 0)},.9)`], [1, `rgba(${paint(-.4, .2)},.55)`]]));
    ctx.restore();
    for (let n = 0; n < rx * ry * 2.4; n++) {
      const a = rnd(0, TAU), d = Math.sqrt(rnd()), x = Math.cos(a) * d * rx, y = Math.sin(a) * d * ry;
      const flow = Math.atan2(y / ry + .55, x / rx - .8) + rnd(-.35, .35), len = rnd(2, 4.6) + (d > .85 ? rnd(0, 2.5) : 0);
      const light = clamp(.5 + (x / rx) * .28 - (y / ry) * .42), tone = rnd(-22, 22) + (light - .5) * 70;
      const c = paint(x / rx, y / ry).map(v => Math.round(clamp(v + tone, 0, 255)));
      ctx.strokeStyle = `rgba(${c},${d > .86 ? .38 : .66})`; ctx.lineWidth = rnd(.3, .75);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(flow) * len * .5, y + Math.sin(flow) * len * .5 - .6, x + Math.cos(flow) * len, y + Math.sin(flow) * len); ctx.stroke();
    }
  });
  return (x, y) => ctx.drawImage(img, x - rx - P, y - ry - P, (rx + P) * 2, (ry + P) * 2);
}
const blend = (a, b, t) => a.map((v, n) => Math.round(lerp(v, b[n], clamp(t))));
const SLATE = [112, 108, 122], BROWN = [128, 108, 98], PEACH = [233, 171, 122], CREAM = [250, 236, 216];
const chickBody = plumage(29, 31, (x, y) => blend(blend(BROWN, SLATE, -y), blend(PEACH, CREAM, y * 1.6 - .2), (x * .9 + y * .55 + .1) * 1.9));
const chickHead = plumage(21, 19, (x, y) => blend(blend(SLATE, BROWN, x + .4), blend(PEACH, CREAM, x * .8 + y - .5), (y * 1.5 + x * .25 - .15) * 2));

function chick(x, y, dir, open, t) {
  const breathe = 1 + Math.sin(t * 5 + x) * .014;
  ctx.save(); ctx.translate(x, y - open * 7 + Math.sin(t * 3 + x) * 1.2); ctx.scale(dir, 1);
  ctx.save(); ctx.translate(0, 18); ctx.scale(breathe, breathe); chickBody(0, 0); ctx.restore();
  // little wing with new flight feathers, fluttering while it begs
  ctx.save(); ctx.translate(2, 8); ctx.rotate(-open * .22 * (1 + Math.sin(t * 17 + x)));
  for (let n = 0; n < 6; n++) feather(2 - n * 2.4, n * 3.6, 31 - n * 2, 5.4, 2.5 - n * .08, '#8a7d84', '#454356');
  for (let n = 0; n < 5; n++) feather(4 - n * 3, -2 + n * 2.6, 15, 4.4, 2.35 - n * .08, '#b3a09a', '#6d6470');
  ctx.restore();
  for (let n = 0; n < 46; n++) { // speckled baby breast
    const px = 8 + (n * 37 % 19), py = 8 + (n * 23 % 31);
    ellipse(px, py, 1.1, 1.7, .5, 'rgba(112,72,52,.3)');
  }

  ctx.translate(10, -20); ctx.rotate(-.15 - open * .5);
  ctx.lineCap = 'round';
  if (open > .08) { // pink throat
    ctx.beginPath(); ctx.moveTo(13, -2); ctx.quadraticCurveTo(24, -3 - open * 10, 34, -2 - open * 12); ctx.quadraticCurveTo(20, 1, 33, 4 + open * 12); ctx.quadraticCurveTo(21, 6 + open * 9, 11, 8); ctx.closePath();
    ctx.fillStyle = radial(15, 2, 1, 22, [[0, '#8e2430'], [.5, '#e0606a'], [1, '#f6a08e']]); ctx.fill();
  }
  chickHead(0, 0);
  for (const side of [-1, 1]) { // short rounded beak
    ctx.save(); ctx.translate(15, 2); ctx.rotate(side * open * .56);
    ctx.beginPath(); ctx.moveTo(0, side * 5.5); ctx.quadraticCurveTo(10, side * 4.6, 20, side * .6); ctx.quadraticCurveTo(21, 0, 19, 0); ctx.lineTo(1, 0); ctx.closePath();
    ctx.fillStyle = linear(0, side * 5, 14, 0, side < 0 ? [[0, '#c98c3c'], [1, '#6f5138']] : [[0, '#f2c262'], [1, '#a9804c']]); ctx.fill();
    ctx.strokeStyle = '#ffd968'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, side * .5); ctx.lineTo(9, side * .3); ctx.stroke(); // yellow baby gape
    ctx.restore();
  }
  // big glossy eye
  const blink = (t * .31 + x * .013) % 1 > .965;
  ellipse(5.5, -4, 6.4, 6.4, 0, 'rgba(240,222,205,.75)');
  if (blink) { ellipse(5.5, -4, 5.2, 5.2, 0, '#8d7a76'); ctx.strokeStyle = '#2a1c18'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(5.5, -6, 5, .5, 2.65); ctx.stroke(); }
  else {
    ellipse(5.5, -4, 5.2, 5.2, 0, radial(5.5, -2.5, .5, 6, [[0, '#4a2616'], [.55, '#160a06'], [1, '#050202']]));
    ellipse(7.4, -6.1, 1.9, 1.9, 0, '#fff'); ellipse(3.7, -2.1, .9, .9, 0, 'rgba(255,255,255,.75)');
  }
  ellipse(7, 5, 5.5, 3.8, 0, radial(7, 5, 0, 5.5, [[0, 'rgba(240,130,110,.35)'], [1, 'rgba(240,130,110,0)']]));
  ctx.strokeStyle = 'rgba(225,214,205,.75)'; ctx.lineWidth = .55; // wisps of natal down on the crown
  for (let n = 0; n < 9; n++) { const a = -2.35 + n * .16, sway = Math.sin(t * 3 + n + x) * 1.4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 17, Math.sin(a) * 15); ctx.quadraticCurveTo(Math.cos(a) * 24, Math.sin(a) * 23, Math.cos(a) * 24 - 5 + sway, Math.sin(a) * 25 - (n % 3)); ctx.stroke(); }
  ctx.restore();
}

function kernel(x, y, r, ang) { // one golden grain with its crease
  ellipse(x, y, r * 1.5, r, ang, radial(x - r * .4, y - r * .45, r * .1, r * 1.7, [[0, '#fff3bd'], [.45, '#eab84a'], [1, '#8a5712']]));
  ctx.strokeStyle = 'rgba(105,62,10,.75)'; ctx.lineWidth = r * .18;
  ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * r, y - Math.sin(ang) * r); ctx.quadraticCurveTo(x, y + r * .25, x + Math.cos(ang) * r, y + Math.sin(ang) * r); ctx.stroke();
}
function dana(x, y, size) { // a beakful of grain
  if (size < .05) return;
  [[0, 0, 5, .5], [5.5, -4, 4.2, -.4], [4, 5, 4, 1.2], [-3, 6, 3.4, -.9]].forEach(([dx, dy, r, a]) => kernel(x + dx * size, y + dy * size, r * size, a));
}
const heap = Array.from({ length: 34 }, () => { const d = rnd(0, 1); return [rnd(-1, 1) * 30 * (1 - d * .6), -d * 13 + rnd(-2, 3), rnd(2.8, 4.2), rnd(-1.4, 1.4)]; }).sort((a, b) => a[1] - b[1]);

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

function heart(x, y, r, light, dark) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.moveTo(0, r);
  ctx.bezierCurveTo(-r * 1.5, -r * .05, -r * .95, -r * 1.25, 0, -r * .42);
  ctx.bezierCurveTo(r * .95, -r * 1.25, r * 1.5, -r * .05, 0, r);
  ctx.fillStyle = radial(-r * .35, -r * .45, r * .05, r * 1.5, [[0, light], [.65, dark], [1, '#650612']]); ctx.fill();
  ellipse(-r * .45, -r * .47, r * .22, r * .13, -.6, 'rgba(255,255,255,.7)');
  ctx.restore();
}
const shade = offscreen(264, 169, () => { ctx.shadowColor = 'rgba(40,15,5,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetX = 600; ctx.fillStyle = '#000'; ctx.fillRect(32 - 600, 20.5, 200, 128); });
function envelope(x, y, w, ang, open = 0) {
  const h = w * .64;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.drawImage(shade, -w * .66, -h * .66 + 8, w * 1.32, h * 1.32); // soft shadow
  ctx.fillStyle = linear(0, -h / 2, 0, h / 2, [[0, '#d9c29c'], [1, '#c6ab82']]); ctx.fillRect(-w / 2, -h / 2, w, h);
  const flap = () => {
    const tip = lerp(h * .13, -h * 1.02, open);
    ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, tip); ctx.lineTo(w / 2, -h / 2); ctx.closePath();
    ctx.fillStyle = linear(0, -h / 2, 0, tip, open > .5 ? [[0, '#c4a87e'], [1, '#ddc8a4']] : [[0, '#f8ecd4'], [1, '#e3ceab']]); ctx.fill();
    ctx.strokeStyle = 'rgba(110,75,40,.35)'; ctx.lineWidth = 1; ctx.stroke();
  };
  if (open > .5) flap();
  ctx.fillStyle = linear(0, 0, 0, h / 2, [[0, '#f3e5ca'], [1, '#dcc49d']]);
  ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, h * .1); ctx.lineTo(w / 2, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,75,40,.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-w / 2, h / 2); ctx.lineTo(0, 0); ctx.lineTo(w / 2, h / 2); ctx.stroke();
  if (open <= .5) {
    flap();
    ctx.fillStyle = '#7d1c2a'; ctx.textAlign = 'center'; ctx.font = `${w * .2}px 'Great Vibes', cursive`; ctx.fillText('Pratima', 0, h * .42);
    heart(0, h * .03, w * .08, '#ff6b76', '#a30d22'); // heart seal
  }
  ctx.restore();
}

/* ---------- nest scene ---------- */
const NEST_T = 10;
let backdrop;
function paintBackdrop() {
  ctx.fillStyle = linear(0, 0, 0, H, [[0, '#7fa6b4'], [.45, '#e8c9a0'], [.7, '#a89c66'], [1, '#2e3d26']]); ctx.fillRect(0, 0, W, H);
  bokeh.forEach(([bx, by, r, p, h]) => {
    const x = bx * W, y = by * H + Math.sin(p) * 8;
    const c = by < .45 ? '255,232,190' : h > .5 ? '130,152,80' : '62,94,55';
    ellipse(x, y, r * 1.5, r * 1.5, 0, radial(x, y, r * .7, r * 1.5, [[0, `rgba(${c},.34)`], [1, `rgba(${c},0)`]]));
  });
  ctx.fillStyle = radial(W * .82, H * .1, 0, Math.max(W, H) * .8, [[0, 'rgba(255,232,180,.8)'], [1, 'rgba(255,210,150,0)']]); ctx.fillRect(0, 0, W, H);
}
function nestScene(t) {
  const u = (t - NEST_T) * 1.25; // a little brisker
  if (!backdrop || backdrop.key !== W + 'x' + H) { backdrop = offscreen(Math.ceil(W / 2), Math.ceil(H / 2), () => { ctx.scale(.5, .5); paintBackdrop(); }); backdrop.key = W + 'x' + H; }
  ctx.drawImage(backdrop, -8, Math.sin(t * .5) * 5 - 8, W + 16, H + 16);

  const wide = seg(u, 9, 10.8),
    ns = Math.max(S, W / 1330), fit = W / (ns * 600); // ns: never let the branches end inside the screen
  // widest zoom that keeps both parents in view // widest zoom that keeps both parents in view
  const zoom = Math.min(lerp(lerp(1.35, 1.6, seg(u, 0, 4)), 1, wide), Math.max(.94, fit)), tight = fit < 1.3;
  ctx.save(); ctx.translate(W / 2, H * .56); ctx.scale(ns * zoom, ns * zoom); ctx.translate(tight ? 0 : lerp(-58, 0, wide), tight ? 0 : lerp(30, 0, wide));
  ctx.drawImage(treeLayer, -700, -500 + Math.sin(t * .9) * 2);
  ctx.drawImage(nestBack, -350, -120);

  // feeding: she picks up grain, places it in a gaping beak, the chick swallows, she fetches the next
  const CYCLE = 2.4, active = u < 9.6, fu = Math.max(0, u), n = Math.floor(fu / CYCLE), c = active ? (fu % CYCLE) / CYCLE : 0, target = [0, 2, 1, 3][n % 4]; // four hungry children, each gets a turn
  const reach = active ? seg(c, .08, .42) - seg(c, .66, .84) : 0;
  const give = seg(c, .46, .64);                                  // food passes from her beak to the chick
  const fetch = active ? seg(c, .82, .9) - seg(c, .92, 1) : 0;    // dips her head for more
  const gulp = active ? seg(c, .64, .72) - seg(c, .8, .88) : 0;
  const SIZE = .82, chicks = [-72, -36, 6, 44].map((x, i) => { // every second one sits a little behind
    const mine = active && i === target, beg = .55 + .35 * Math.sin(t * 13 + i * 2);
    let open = .12 + .1 * Math.sin(t * 9 + i * 2);                 // quiet chirping
    if (active && c < .66) open = mine ? lerp(beg, 1, reach) : beg * .8;
    if (mine && c >= .62) open = lerp(1, .04, seg(c, .62, .7));
    return { x, y: (i % 2 ? 4 : -14) - (mine ? reach * 12 : 0) + (mine ? Math.sin(gulp * Math.PI * 3) * 5 : 0), open };
  });
  const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const goal = chicks[target], m = goal.open;
  const [gx, gy] = rot(27, 1, -.15 - m * .5);
  const gape = [goal.x - (10 + gx) * SIZE, goal.y + 30 + (-m * 7 + Math.sin(t * 3 + goal.x) * 1.2 - 20 + gy - 30) * SIZE];
  const tip = (head, tilt) => { const [hx, hy] = rot(47, 0, head); return rot(36 + hx, -34 + hy, tilt).map(v => v * 1.15); };
  const head = lerp(.1, .5, reach) + fetch * .75 + (active ? 0 : .35), tilt = reach * .2 + fetch * .28;
  const full = tip(.5, .2);                                        // beak tip at full reach
  const mx = lerp(-172, gape[0] - full[0] + 3, reach), my = lerp(-40, gape[1] - full[1], reach) - Math.sin(reach * Math.PI) * 14;
  const drawChick = i => {
    const q = chicks[i];
    ctx.save(); ctx.translate(q.x, q.y + 30); ctx.scale(SIZE, SIZE); ctx.translate(-q.x, -q.y - 30);
    chick(q.x, q.y, -1, q.open, t); ctx.restore();
  };
  const nearer = i => active && i % 2 === 1 && i < target;       // she reaches past the chicks in front
  heap.forEach(([x, y, size, a]) => kernel(x - 100, y - 6, size, a)); // the grain she is feeding them
  [0, 2, 1, 3].forEach(i => { if (!nearer(i)) drawChick(i); });
  const holding = active && (c < .5 || c > .9);
  bird(mx, my, 1.15, 1, { head: head + (active ? 0 : Math.sin(t * 1.1) * .05), tilt, beak: holding ? .16 : active && c < .66 ? .45 : 0 });
  [1, 3].forEach(i => { if (nearer(i)) drawChick(i); });
  if (active && (c > .9 || c < .64)) {
    const [bx, by] = tip(head, tilt), left = 1 - give;
    const px = lerp(mx + bx - 4, gape[0] - 4, give), py = lerp(my + by, gape[1] + 2, give);
    dana(px, py, 1.15 * left * (c > .9 ? seg(c, .9, .96) : 1));
  }

  // father: perched, hops to the envelope, then flies away with it
  const hop = seg(u, 9.5, 11.3), take = seg(u, 12.2, 17);
  const home = { x: 188, y: -42 }, grab = { x: 150, y: 12 };
  let fx = lerp(home.x, grab.x, hop), fy = lerp(home.y, grab.y, hop) - Math.sin(hop * Math.PI) * 60;
  fx = lerp(fx, -260, take * take); fy = lerp(fy, -720, take);
  const flying = take > 0, dip = seg(u, 11.1, 11.7) - seg(u, 11.8, 12.3);
  const lift = seg(u, 12.2, 13.2), ex = lerp(96, fx - 78, lift), ey = lerp(62, fy + 17, lift);

  ctx.drawImage(nestFront, -350, -120);
  // envelope leans on the front rim so the name stays readable
  if (!flying) envelope(96, 62, 112, -.12 - dip * .05);
  const picked = u >= 11.7; // he bends down and takes the rose
  if (!picked) beakRose(66, 38, 3.5);
  if (flying) {
    envelope(ex, ey + 6, 100, .15 + Math.sin(t * 5) * .08);
    bird(fx, fy, 1.15, -1, { rose: true, male: true, flying: true, flap: Math.sin(t * 11), tilt: -.35, beak: .15 });
  } else {
    bird(fx, fy, 1.18, -1, { rose: picked, male: true, flying: hop > .02 && hop < .98, flap: Math.sin(t * 16), tilt: dip * .5, head: dip * .5 + Math.sin(t * 1.3) * .05 });
  }
  ctx.restore();
}

/* ---------- petals, sparkles, butterflies ---------- */
const petals = Array.from({ length: 70 }, () => ({ x: rnd(), y: rnd(), s: rnd(8, 19), v: rnd(.03, .09), p: rnd(0, 6), vx: rnd(-1, 1), vy: rnd(-1, .5) }));
const petalSprite = offscreen(144, 144, () => {
  const s = 60; ctx.translate(72, 72); ctx.beginPath(); ctx.moveTo(0, s); ctx.bezierCurveTo(-s * 1.35, s * .25, -s * .85, -s, -s * .12, -s * .72); ctx.quadraticCurveTo(0, -s * .62, s * .12, -s * .72); ctx.bezierCurveTo(s * .85, -s, s * 1.35, s * .25, 0, s);
  ctx.fillStyle = linear(0, s, 0, -s, [[0, '#6d0718'], [.6, '#c4203c'], [1, '#ee6377']]); ctx.fill();
});
function petalShape(x, y, s, rot, flip) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, .25 + .75 * Math.abs(flip));
  ctx.drawImage(petalSprite, -s * 1.2, -s * 1.2, s * 2.4, s * 2.4); ctx.restore();
}
function rain(t, alpha) {
  ctx.globalAlpha = alpha;
  petals.forEach((q, i) => { if (i % 2) return; const y = ((q.y + t * q.v) % 1.15) - .08; petalShape(q.x * W + Math.sin(t * .8 + q.p) * 40, y * H, q.s * .8, t * .7 + q.p, Math.sin(t * 1.6 + q.p)); });
  ctx.globalAlpha = 1;
}
const sparkSprite = offscreen(128, 128, () => {
  const x = 64, y = 64, r = 38;
  ctx.globalCompositeOperation = 'lighter';
  ellipse(x, y, r, r, 0, radial(x, y, 0, r, [[0, 'rgba(255,240,200,.9)'], [.3, 'rgba(255,200,110,.3)'], [1, 'rgba(255,180,90,0)']]));
  ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.moveTo(x - r * 1.6, y); ctx.quadraticCurveTo(x, y, x, y - r * 1.6); ctx.quadraticCurveTo(x, y, x + r * 1.6, y); ctx.quadraticCurveTo(x, y, x, y + r * 1.6); ctx.quadraticCurveTo(x, y, x - r * 1.6, y); ctx.fill();
});
function sparkle(x, y, r, a) {
  if (a <= .02) return;
  const half = r * 64 / 38;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(a);
  ctx.drawImage(sparkSprite, x - half, y - half, half * 2, half * 2);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
const dust = Array.from({ length: 130 }, () => [rnd(0, TAU), rnd(.1, 1), rnd(2, 6), rnd(0, 6), rnd()]);
const wings = {};
const wingFor = hue => wings[hue] || (wings[hue] = offscreen(228, 336, () => {
    ctx.scale(3, 3); ctx.translate(4, 56);
    for (const [path, lower] of [[[3, -4, 20, -52, 66, -48, 52, -18, 46, 2, 20, 4, 2, 2], false], [[2, 2, 36, 0, 52, 22, 34, 38, 18, 50, 6, 26, 2, 6], true]]) {
      ctx.beginPath(); ctx.moveTo(path[0], path[1]); ctx.bezierCurveTo(...path.slice(2, 8)); ctx.bezierCurveTo(...path.slice(8));
      ctx.fillStyle = radial(4, 0, 2, 62, [[0, `hsl(${hue - 18},70%,28%)`], [.4, `hsl(${hue},92%,58%)`], [.78, `hsl(${hue + 16},95%,70%)`], [.9, '#1d100c'], [1, '#1d100c']]); ctx.fill();
      ctx.strokeStyle = 'rgba(30,15,10,.75)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.lineWidth = .7; ctx.beginPath();
      for (let i = 0; i < 4; i++) { const ex = lower ? 38 - i * 8 : 56 - i * 7, ey = lower ? 12 + i * 8 : -42 + i * 13; ctx.moveTo(3, lower ? 4 : -1); ctx.quadraticCurveTo(ex * .5, ey * .7, ex, ey); }
      ctx.stroke();
    }
}));
function butterfly(x, y, s, t, hue, ang) {
  const f = .18 + .82 * Math.abs(Math.sin(t));
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
  for (const d of [-1, 1]) {
    ctx.save(); ctx.scale(d * f, 1);
    ctx.drawImage(wingFor(hue), -4, -56, 76, 112);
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

/* ---------- glowing particle rose (3D point cloud) ---------- */
const rosePts = (() => {
  const P = [], R = () => rnd(), TOP = 1.12;
  const add = (x, y, z, c, size = 1) => P.push({ x, y, z, c, size: size * rnd(.65, 1.35), p: rnd(0, 6.28), sx: rnd(-2.4, 2.4), sy: rnd(-2.2, 2), sz: rnd(-2.4, 2.4), d: clamp((y + 1.9) / (TOP + 1.9)) });

  // petals: [angle, half width, radius, height, outward curl, points]
  const petalList = [];
  const ring = (n, off, hw, r, h, curl, count) => { for (let i = 0; i < n; i++) petalList.push([off + i * TAU / n + rnd(-.14, .14), hw, r * rnd(.95, 1.05), h * rnd(.94, 1.06), curl * rnd(.55, .9), count]); };
  ring(3, .2, 1.55, .13, .98, 0, 330);
  ring(3, 1.3, 1.45, .24, 1.04, .01, 450);
  ring(3, .5, 1.3, .37, 1.02, .04, 700);
  ring(4, 1.0, 1.02, .52, .96, .09, 850);
  ring(5, .3, .85, .69, .86, .17, 1050);
  ring(5, .93, .8, .85, .7, .27, 1150);

  petalList.forEach(([a0, hw, r, h, curl, count]) => {
    const at = (u, v) => {
      const top = 1 - .13 * u ** 2 - .2 * u ** 6 + .025 * Math.exp(-u * u * 40) + .018 * Math.sin(u * 7 + a0 * 3);
      const w = v * top;
      const rr = .06 + r * Math.pow(Math.sin(w * Math.PI / 2), .62) + curl * w ** 5 + u * .035 + .02 * Math.sin(u * 5 + a0) * w;
      const y = h * w ** 1.55 - curl * .75 * w ** 9 + curl * .12 * u * u * w;
      const th = a0 + u * hw * (.32 + .68 * Math.sin(Math.min(w * 1.25, 1) * Math.PI / 2));
      return [Math.cos(th) * rr * .9, y * 1.28, Math.sin(th) * rr * .9];
    };
    for (let i = 0; i < count; i++) add(...at(rnd(-1, 1), Math.pow(R(), .62)), 0, .85);
    for (let i = 0; i < count * .27; i++) add(...at(rnd(-1, 1), 1 - R() * .014), 1, .95);       // bright rim
    for (let i = 0; i < count * .08; i++) add(...at(R() < .5 ? -1 : 1, Math.sqrt(R())), 1, .8); // side edges
  });
  for (let i = 0; i < 260; i++) { // loose dust around the bloom
    const a = rnd(0, TAU), r = rnd(.85, 1.4);
    add(Math.cos(a) * r, rnd(-.05, 1.3), Math.sin(a) * r, 1, R() < .08 ? 1.7 : .7);
  }

  const stemX = y => .06 * Math.sin((y + .2) * 1.9);
  for (let i = 0; i < 1100; i++) { const y = -R() * 1.85, a = rnd(0, TAU); add(stemX(y) + Math.cos(a) * .038, y - .05, Math.sin(a) * .038, R() < .25 ? 3 : 2, .8); }

  // a pointed, serrated leaf growing from the stem
  const blade = (y0, ang, stalk, len, wid, rise, droop, count) => {
    const dx = Math.cos(ang), dz = Math.sin(ang);
    const at = (s, u) => {
      const d = stalk + s * len, half = wid * Math.pow(Math.sin(Math.PI * Math.pow(s, .8)), .85) * (1 + .05 * ((s * 16) % 1));
      return [stemX(y0) + dx * d - dz * u * half * .45, y0 + rise * d - droop * s * s + u * half * .9 + Math.abs(u) * half * .12, dz * d + dx * u * half * .45];
    };
    for (let i = 0; i < count; i++) add(...at(R(), rnd(-1, 1)), 2, .8);
    for (let i = 0; i < count * .3; i++) add(...at(R(), R() < .5 ? -1 : 1), 3, .9);
    for (let i = 0; i < count * .14; i++) add(...at(R(), 0), 3, .8);
    for (let k = 1; k < 6; k++) for (const side of [-1, 1]) for (let i = 0; i < count * .012; i++) { const f = R(); add(...at(k / 7 + f * .18, side * f * .9), 3, .7); }
    for (let i = 0; i < (y0 < -.1 ? 70 : 0); i++) { const f = R(); add(stemX(y0) + dx * stalk * f, y0 + rise * stalk * f, dz * stalk * f, 2, .8); }
  };
  blade(-.92, 3.2, .3, .82, .25, .3, .12, 950);   // large left leaf
  blade(-1.28, 2.75, .2, .58, .2, -.12, .1, 600);  // lower left leaf
  blade(-.98, .12, .22, .72, .23, .28, .12, 850);  // right leaf
  blade(-.62, 1.9, .12, .46, .17, .7, .05, 420);
  for (let i = 0; i < 5; i++) blade(-.04, .15 + i * TAU / 5, .17, .55 + (i % 2) * .15, .07, .12, .2, 230); // sepals
  return P;
})();

function glowDot(core, halo) {
  return offscreen(32, 32, () => ellipse(16, 16, 16, 16, 0, radial(16, 16, 0, 16, [[0, core], [.2, core], [.34, `rgba(${halo},.34)`], [1, `rgba(${halo},0)`]])));
}
const dots = [glowDot('rgba(236,18,48,.95)', '215,0,35'), glowDot('rgba(255,82,100,1)', '255,10,45'), glowDot('rgba(50,205,45,.95)', '20,170,25'), glowDot('rgba(140,255,105,1)', '50,230,40')];

const glow = (() => {
  const c = document.createElement('canvas'), gl = c.getContext('webgl');
  if (!gl) return null; // very old devices draw the particles one by one instead
  const shader = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const data = new Float32Array((rosePts.length + 110) * 5);
  let prog, lost = false;
  const setup = () => {
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 p;attribute float s,a,k;uniform vec2 r;uniform float d;varying float va,vk;void main(){gl_Position=vec4(p.x/r.x*2.-1.,1.-p.y/r.y*2.,0.,1.);gl_PointSize=s*d;va=a;vk=k;}'));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D tx;varying float va,vk;void main(){gl_FragColor=texture2D(tx,vec2((gl_PointCoord.x+vk)/4.,gl_PointCoord.y))*va;}'));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    [['p', 2, 0], ['s', 1, 8], ['a', 1, 12], ['k', 1, 16]].forEach(([n, size, at]) => { const l = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 20, at); });
    const atlas = offscreen(128, 32, () => dots.forEach((img, i) => ctx.drawImage(img, i * 32, 0)));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  };
  setup();
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  c.addEventListener('webglcontextrestored', () => { lost = false; setup(); });
  let n = 0;
  return {
    ok: () => !lost,
    add(x, y, s, a, k) { data[n++] = x; data[n++] = y; data[n++] = s; data[n++] = a; data[n++] = k; },
    paint() { // draws everything collected and lays it over the scene
      if (c.width !== cv.width || c.height !== cv.height) { c.width = cv.width; c.height = cv.height; }
      gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(gl.getUniformLocation(prog, 'r'), W, H); gl.uniform1f(gl.getUniformLocation(prog, 'd'), c.width / W);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, n / 5); n = 0;
      ctx.globalAlpha = 1; ctx.drawImage(c, 0, 0, W, H);
    }
  };
})();

function rose(t, age) {
  const unit = Math.min(H * .68 / 3.35, W / 2.5); // leaves room for the words below
  const cx = W / 2, cy = H * .05 + unit * 1.55; // screen position of the flower base
  const yaw = Math.sin(age * .32) * .85, pitch = .3 + Math.sin(age * .23) * .04;
  const cs = Math.cos(yaw), sn = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const size = unit * .031;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ellipse(cx, cy - unit * .5, unit * 1.7, unit * 1.5, 0, radial(cx, cy - unit * .5, 0, unit * 1.6, [[0, `rgba(150,0,30,${.16 * seg(age, .5, 2.5)})`], [1, 'rgba(120,0,20,0)']]));
  const skip = Math.min(W, H) < 600 ? 3 : 0; // fewer particles on phones
  const fast = glow && glow.ok();
  const dot = (k, x, y, s, a) => { if (fast) glow.add(x + s / 2, y + s / 2, s, a, k); else { ctx.globalAlpha = a; ctx.drawImage(dots[k], x, y, s, s); } };
  let index = 0;
  for (const q of rosePts) {
    if (skip && ++index % skip === 0) continue;
    // particles gather from the dark, stem first and petals last
    const g = ease(clamp((age + .35 - q.d * 1.1) / 1.5));
    if (age + .35 < q.d * .5) continue;
    const shimmer = Math.sin(t * 1.7 + q.p) * .006;
    const x = lerp(q.sx, q.x + shimmer, g), y = lerp(q.sy, q.y + shimmer, g), z = lerp(q.sz, q.z, g);
    const rx = x * cs - z * sn, rz = x * sn + z * cs;
    const ry = y * cp - rz * sp, depth = rz * cp + y * sp;
    const k = 4.6 / (4.6 - depth);
    const s = size * q.size * k;
    dot(q.c, cx + rx * unit * k - s / 2, cy - ry * unit * k - s / 2, s, clamp((.43 + depth * .27) * (.78 + .22 * Math.sin(t * 3 + q.p * 5)) * (.35 + .65 * g)));
  }
  for (let i = 0; i < 110; i++) { // drifting embers in the background
    const [a, d, r, p, h] = dust[i];
    const x = ((h + Math.sin(t * .1 + p) * .02) * W), y = (((d * 7.3 + p - t * .012 * r / 3) % 1 + 1) % 1) * H;
    const s = r * (i % 11 ? 1.5 : 3.5);
    dot(i % 4 ? 1 : 0, x, y, s, seg(age, 0, 1) * (.2 + .3 * Math.abs(Math.sin(t + a))));
  }
  if (fast) glow.paint();
  ctx.restore();
}

/* ---------- the journey: jungle, mountain villages, then a blossom lakeside ---------- */
const TW = 1600, TH = 700;
// the scenery is painted ahead of time (tools/scenery-source.js), so phones only have to show it
const scenery = name => { const img = new Image(); img.src = `assets/scenery/${name}.webp`; img.decode().then(() => warm(img)).catch(() => {}); return img; };
const warm = img => ctx.drawImage(img, 0, 0, 1, 1); // hand it to the graphics chip now, not mid-story
const [jungleFar, jungleMid, jungleNear, peaksFar, hills, flowers, bloom, bloomTall] =
  ['jungleFar', 'jungleMid', 'jungleNear', 'peaksFar', 'roseBanks', 'roseFront', 'bloom', 'bloomTall'].map(scenery);
const PW = 700, PH = 1400; // size of the upright blossom picture

const zoomOf = () => upright() ? Math.max(W / 760, H * .62 / TH) : Math.max(H / TH, .45);
function strip(img, offset) {
  const k = zoomOf(), w = TW * k;
  for (let x = ((offset * k) % w + w) % w - w; x < W; x += w) ctx.drawImage(img, x, H - TH * k, w + 1, TH * k);
}
function morningSky(colors, sunX, sunY, t) {
  ctx.fillStyle = linear(0, 0, 0, H * .85, colors.map((c, i) => [i / (colors.length - 1), c])); ctx.fillRect(0, 0, W, H);
  const r = Math.min(W, H) * .05;
  ellipse(sunX * W, sunY * H, r * 7, r * 7, 0, radial(sunX * W, sunY * H, 0, r * 7, [[0, 'rgba(255,236,190,.9)'], [.2, 'rgba(255,205,140,.35)'], [1, 'rgba(255,190,130,0)']]));
  ellipse(sunX * W, sunY * H, r, r, 0, '#fff6d6');
  for (let i = 0; i < 4; i++) { ctx.globalAlpha = .6; ctx.drawImage(cloudLight, ((i * .31 + t * .008) % 1.3) * W - W * .2, H * (.04 + (i % 3) * .1), W * .4, W * .13); }
  ctx.globalAlpha = 1;
}
function mist(y, h, color) {
  const part = TH * zoomOf() / H; y = 1 - (1 - y) * part; h *= part; // stays with the scenery
  ctx.fillStyle = linear(0, H * (y - h), 0, H * (y + h), [[0, `rgba(${color},0)`], [.5, `rgba(${color},.55)`], [1, `rgba(${color},0)`]]);
  ctx.fillRect(0, H * (y - h), W, H * h * 2);
}
const places = [
  t => { // jungle
    morningSky(['#6fa5b8', '#c4ddc6', '#f6e7bb'], .22, .24, t);
    strip(jungleFar, t * 22); mist(.68, .14, '220,236,214');
    strip(jungleMid, t * 75); mist(.88, .1, '205,225,200'); strip(jungleNear, t * 190);
  },
  t => { // mountains and villages
    morningSky(['#4e86c4', '#a8cbe4', '#ffe3c4'], .82, .18, t);
    strip(peaksFar, t * 14); mist(.69, .09, '235,232,244');
    strip(hills, t * 55); strip(flowers, t * 140);
  }
];

const LEG = 6; // seconds over each place
let buffer;
function faded(alpha, draw) { // draws a whole scene at the given strength, for smooth changes
  if (alpha >= 1) return draw();
  if (!buffer) buffer = document.createElement('canvas');
  if (buffer.width !== cv.width || buffer.height !== cv.height) { buffer.width = cv.width; buffer.height = cv.height; }
  const old = ctx; ctx = buffer.getContext('2d'); ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); draw(); ctx = old;
  ctx.globalAlpha = clamp(alpha); ctx.drawImage(buffer, 0, 0, W, H); ctx.globalAlpha = 1;
}
function journey(t) {
  const u = Math.max(0, t - T.travel), i = Math.min(places.length - 1, Math.floor(u / LEG)), left = (i + 1) * LEG - u;
  places[i](t);
  if (i < places.length - 1 && left < 1) faded(1 - left, () => places[i + 1](t));
  const m = Math.max(S, .55), flap = Math.sin(t * 10);
  const arrive = seg(u, 0, 2.5), exit = seg(u, places.length * LEG - 2.2, places.length * LEG - .3);
  const x = lerp(W * 1.2, W * .5, arrive) + Math.sin(u * .55) * W * .1 - exit * W * .85;
  const y = H * (upright() ? .34 : .31) + Math.sin(u * 1.25) * H * .045 - exit * H * .07;
  envelope(x - 94 * m, y + 26 * m + flap * 3, 110 * m, .2 + Math.sin(t * 4) * .12);
  bird(x, y - flap * 5, 1.2 * m, -1, { rose: true, male: true, flying: true, flap, tilt: Math.cos(u * 1.25) * .08, beak: .15 });
}

function paradise(t) {
  sky(.88, t);
  if (upright()) {
    const k = Math.max(W / PW, H * .8 / PH);
    ctx.drawImage(bloomTall, 0, 0, PW / 2, PH, 0, H - PH * k, PW / 2 * k, PH * k);
    ctx.drawImage(bloomTall, PW / 2, 0, PW / 2, PH, W - PW / 2 * k, H - PH * k, PW / 2 * k, PH * k);
  } else {
    const k = Math.max(W / TW, Math.min(H / TH, W / 1050)), half = TW / 2;
    ctx.drawImage(bloom, 0, 0, half, TH, 0, H - TH * k, half * k, TH * k);
    ctx.drawImage(bloom, half, 0, half, TH, W - half * k, H - TH * k, half * k, TH * k);
  }
  for (let i = 0; i < 40; i++) { // falling blossom
    const y = ((i * .137 + t * (.025 + (i % 5) * .006)) % 1.1) - .05;
    ellipse(((i * .618) % 1) * W + Math.sin(t * .9 + i) * 35, y * H, 5, 3, t + i, 'rgba(255,205,218,.85)');
  }
}

/* ---------- timeline (seconds) ---------- */
const T = { nest: NEST_T, travel: NEST_T + 13.6 };
Object.assign(T, { drop: T.travel + 12, land: T.travel + 20.5, open: T.travel + 21.4 }); // the envelope opens by itself just after landing
Object.assign(T, { msg: T.open + 1.7, gone: T.open + 10, rose: T.open + 10.3, button: T.open + 14.5 });
const START = 1.5; // the still dawn shown before the tap; the story carries on from this very picture
const video = $('roseVideo');
let hasVideo = false;
video.addEventListener('loadeddata', () => hasVideo = true);

function render(t) {
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  if (t < T.nest + .8) {
    sky(seg(t, 0, 7.5), t);
    boat(t);
    const m = Math.max(S, .55);
    flock.forEach(b => {
      const x = -250 * m + (t - 3) * W * .19 + b.dx * m, y = H * .3 + b.dy * m - (t - 3) * H * .012 + Math.sin(t * 1.2 + b.p) * 9;
      if (t > 2.5) farBird(x, y, b.s * m, t * b.v + b.p, 'rgba(32,22,38,.92)');
    });
    if (t > 5) for (let i = 0; i < 3; i++) farBird(W * 1.1 - (t - 5 - i * .5) * W * .23, H * (.17 + i * .06), (34 - i * 5) * m, t * (6 + i) + i, 'rgba(28,18,32,.95)');
  }
  if (t >= T.nest - .8 && t < T.travel) faded(seg(t, T.nest - .8, T.nest + .8), () => nestScene(t));
  if (t >= T.travel - .8 && t < T.drop) faded(seg(t, T.travel - .8, T.travel), () => journey(t));
  if (t >= T.drop - .8) faded(seg(t, T.drop - .8, T.drop), () => paradise(t));
  if (t >= T.drop) {
    const u = t - T.drop, m = Math.max(S, .55);
    // father crosses the sky and lets go
    const bx = lerp(W * 1.15, -W * .25, clamp(u / 8)), by = H * .22 + Math.sin(u * 1.6) * 14;
    const dropAt = 3.4, released = u > dropAt, flap = Math.sin(t * 10);
    if (!released) envelope(bx - 78 * m * 1.2, by + 26 * m + flap * 3, 100 * m * 1.1, .2 + Math.sin(t * 4) * .12);
    if (u < 8) bird(bx, by + flap * -5, 1.2 * m, -1, { rose: !released, male: true, flying: true, flap, beak: released ? 0 : .15 });

    const restY = H * (upright() ? .58 : .7), big = Math.min(W * (upright() ? .64 : .75), H * .42, 440);
    const gone = seg(t, T.msg, T.msg + .7); // envelope gives way to the letter
    if (released && gone < 1) {
      const relX = lerp(W * 1.15, -W * .25, dropAt / 8) - 94 * m, relY = H * .22 + 26 * m;
      const f = clamp((t - T.drop - dropAt) / (T.land - T.drop - dropAt)), e = ease(f);
      const x = lerp(relX, W / 2, e) + Math.sin(f * 11) * W * .09 * (1 - f);
      const y = lerp(relY, restY, f * f * .4 + e * .6) + Math.sin(t * 2) * 5 * f;
      const w = lerp(110 * m, big, e), rot = Math.sin(f * 14) * .55 * (1 - f);
      const op = seg(t, T.open, T.open + 3);
      ctx.globalAlpha = 1 - gone;
      envelope(x, y + gone * H * .25, w, rot, op);
      // the rose leaves the beak with the letter and comes to rest on it: they are given together
      const k = ease(clamp(f / .4));
      const fromX = lerp(W * 1.15, -W * .25, dropAt / 8) - 80 * m, fromY = H * .22 + Math.sin(dropAt * 1.6) * 14 - 36 * m;
      ctx.save();
      ctx.translate(lerp(fromX, x + w * .5, k), lerp(fromY, y + gone * H * .25 - w * .25, k));
      const size = lerp(1.2 * m, w / 120, k); ctx.scale(size, size);
      beakRose(0, 0, lerp(3.64, 3.75, k) + rot);
      ctx.restore();
      ctx.globalAlpha = 1;
      for (let i = 0; i < 14; i++) sparkle(x + Math.sin(i * 4 + t * 3) * w * .5, y - (i * 13 % 90) * (1 - f) - 10, 2 + i % 3, (1 - f) * Math.abs(Math.sin(t * 5 + i)));
    }
    const burst = t - T.open - .8;
    if (burst > 0 && t < T.rose) {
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
    const night = seg(t, T.gone - .3, T.rose + .5); // everything fades to black for the rose
    if (night > 0) { ctx.fillStyle = `rgba(0,0,0,${night})`; ctx.fillRect(0, 0, W, H); }
    if (t > T.rose && !hasVideo) rose(t, t - T.rose);
  }
  $('vignette').style.opacity = t > T.rose ? 0 : 1;
}

let quality = 1, last = 0, spent = 0, count = 0;
function pace(now) {
  const gap = now - last; last = now;
  if (gap > 250 || quality < .6) return; // ignore pauses
  spent += gap; if (++count < 40) return;
  if (spent / count > 24) { quality *= .83; resize(); }
  spent = count = 0;
}
function resize() {
  W = innerWidth; H = innerHeight;
  const d = Math.max(Math.min(1, devicePixelRatio || 1), Math.min(devicePixelRatio || 1, Math.min(W, H) < 600 ? 1.5 : 1.75) * quality);
  cv.width = W * d; cv.height = H * d;
  S = Math.min(W / 640, H / 760);
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
if (window.visualViewport) visualViewport.addEventListener('resize', resize);
resize();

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
  requestAnimationFrame(frame); // booked first, so one bad frame can never freeze the story
  const t = t0 === null ? 0 : Math.max(0, (now - t0) / 1000); // the first frame can be stamped just before the start
  const covered = !!document.querySelector('.covering'); // a letter hides the scene: let it rest
  if (!covered) { if (t0 !== null) pace(now); render(t0 === null ? START : t); }
  if (t0 !== null) {
    once('musicOff', t > T.nest - 1, () => { stopMusic(); startSong(); });
    once('birds', t > T.nest, () => quietly('birds'));
    once('quiet', t > T.drop + 4, () => sounds.birds.pause());
    once('magic', t > T.open, () => quietly('magic'));
    once('msg', t > T.msg, () => $('message').classList.add('show'));
    once('letterGone', t > T.gone, () => $('message').classList.add('gone'));
    once('rose', t > T.rose && hasVideo, () => { video.classList.add('show'); video.currentTime = 0; video.play().catch(() => {}); });
    once('gift', t > T.rose + 2, () => $('gift').classList.add('show'));
    once('button', t > T.button, () => $('clickWrap').classList.add('show'));
  }
}
function begin(offset = 0) {
  $('soundHint').innerHTML = '&#9834; Tap anywhere for music';
  fired = {}; t0 = performance.now() - offset * 1000;
  $('message').classList.remove('show', 'gone'); $('gift').classList.remove('show'); closePages(); $('clickWrap').classList.remove('show'); video.classList.remove('show'); video.pause();
  sounds.birds.pause(); sounds.music.pause(); sounds.song.pause(); clearInterval(fadeIn);
  if (offset < T.nest - 1) startMusic();
}
$('final').classList.add('hidden');
// the letter wears the same hand-drawn roses as the greeting
document.querySelectorAll('.spray').forEach(el => el.appendChild(document.querySelector('.corner svg').cloneNode(true)));
// browsers only allow sound after a tap
let unlocked = false;
function unlockSong() { // phones only allow a sound that was first started by a tap
  if (unlocked || !sounds.song.paused) return;
  unlocked = true;
  const a = sounds.song; a.muted = true;
  a.play().then(() => { if (a.muted) { a.pause(); a.muted = false; } }).catch(() => { a.muted = false; unlocked = false; });
}
function start() {
  $('soundHint').classList.remove('show', 'start');
  begin(START); unlockSong();
}
addEventListener('pointerup', () => {
  if (t0 === null) return start();
  if ($('soundHint').classList.contains('show')) { // sound was blocked: switch it on without restarting
    if ((performance.now() - t0) / 1000 < T.nest - 1) { startMusic(); unlockSong(); } else startSong();
  }
});
addEventListener('keydown', e => { if (t0 === null && (e.key === 'Enter' || e.key === ' ')) start(); });

// sound (and the story) only run while this page is on screen
let away = null;
function leave() {
  if (away) return;
  away = { at: performance.now(), playing: Object.values(sounds).filter(a => !a.paused) };
  Object.values(sounds).forEach(a => a.pause()); video.pause();
}
function comeBack() {
  if (!away || document.hidden) return;
  if (t0 !== null) t0 += performance.now() - away.at;
  away.playing.forEach(a => a.play().catch(() => {}));
  if (video.classList.contains('show') && !video.ended) video.play().catch(() => {});
  away = null;
}
document.addEventListener('visibilitychange', () => document.hidden ? leave() : comeBack());
addEventListener('pagehide', leave);
addEventListener('pageshow', comeBack);
// nothing may start playing while the page is in the background
Object.values(sounds).forEach(a => a.addEventListener('playing', () => { if (document.hidden) { if (away && !away.playing.includes(a)) away.playing.push(a); a.pause(); } }));
/* the letter is written by pen, word after word */
const words = (function split(node, found) {
  [...node.childNodes].forEach(child => {
    if (child.nodeType === 3) {
      const bits = child.textContent.split(/(\s+)/).map(text => {
        if (!text.trim()) return document.createTextNode(text);
        const w = document.createElement('span'); w.className = 'ink'; w.textContent = text; found.push(w); return w;
      });
      child.replaceWith(...bits);
    } else if (child.tagName === 'SPAN') { child.classList.add('ink'); found.push(child); }
    else split(child, found);
  });
  return found;
})(document.querySelector('#final .words'), []);
let writing = 0;
function unwrite() {
  cancelAnimationFrame(writing); $('pen').classList.remove('show'); $('final').classList.remove('written');
  words.forEach(w => { w.style.visibility = 'hidden'; w.style.clipPath = ''; });
}
function write() {
  unwrite(); $('final').scrollTop = 0;
  const card = document.querySelector('#final .card'), hand = $('pen');
  let lines, line = 0, along = 0, move = 0, from, pos, rest = .1, clock = 0, last = performance.now(); // the pen starts as the paper arrives
  const measure = list => { const a = list[0].getBoundingClientRect(), b = list[list.length - 1].getBoundingClientRect(); return { left: a.left, right: b.right, y: a.top + a.height * .68, h: a.height }; };
  const group = () => words.reduce((all, w) => {
    const top = w.offsetTop, row = all[all.length - 1];
    if (row && Math.abs(top - row.top) < w.offsetHeight * .6) row.list.push(w); else all.push({ top, list: [w] });
    return all;
  }, []).map(row => row.list);
  const place = (x, y) => { pos = [x, y]; hand.style.transform = `translate(${x}px, ${y}px) rotate(${Math.sin(clock * 5.3) * 1.3}deg)`; hand.classList.add('show'); };
  (function stroke(now) {
    const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; clock += dt;
    if (rest > 0) rest -= dt;
    else {
      if (!lines) lines = group();
      const list = lines[line];
      let m = measure(list);
      if (m.y > innerHeight - 40) { $('final').scrollTop += Math.min(m.y - innerHeight * .55, dt * 600); m = measure(list); } // follow the hand
      if (from && move < 1) { // lift and glide to the start of the next line
        move = Math.min(1, move + dt / .45);
        const e = ease(move);
        place(lerp(from[0], m.left, e), lerp(from[1], m.y, e) - Math.sin(e * Math.PI) * m.h * .7);
      } else {
        along = Math.min(1, along + dt * card.offsetWidth * .5 / Math.max(m.right - m.left, 40));
        const x = lerp(m.left, m.right, along);
        list.forEach(w => {
          const box = w.getBoundingClientRect(), shown = clamp((x - box.left) / box.width);
          w.style.visibility = shown > 0 ? 'visible' : 'hidden'; w.style.clipPath = shown < 1 ? `inset(-40% ${(1 - shown) * 100}% -40% -6px)` : 'none';
        });
        place(x, m.y + (Math.sin(clock * 19) * .1 + Math.sin(clock * 11.3) * .07) * m.h); // the rise and fall of letters
        if (along >= 1) {
          from = pos; along = move = 0;
          if (++line === lines.length) { hand.classList.remove('show'); $('final').classList.add('written'); return; }
        }
      }
    }
    writing = requestAnimationFrame(stroke);
  })(last);
}
unwrite();

/* a bouquet of many-coloured roses at the lower left edge, made from the same hand-drawn roses */
const letter = document.querySelector('#final .card');
(function bouquet() {
  const rose = document.querySelector('.corner svg g[transform^="translate(44 45)"]').innerHTML;
  const leaf = (x, y, turn, s) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M0 0C10 -16 34 -15 48 0C34 15 10 16 0 0Z" fill="url(#lf)"/><path d="M2 0H43M14 0L22 -7M14 0L22 7M26 0L33 -6M26 0L33 6" stroke="#cfe0a8" stroke-width=".7" fill="none"/></g>`;
  const tints = {
    red: ['#5c0713', '#b41830', '#e4566a', '#6e0a18', '#f08290', '#f3a0a8'],
    yellow: ['#b86a00', '#f2b705', '#ffe36e', '#cf8200', '#fff0a0', '#fff6c4'],
    pink: ['#a8295f', '#ee6c9f', '#ffc1d8', '#bd3a72', '#ffd9e8', '#ffeaf2'],
    peach: ['#b0432a', '#f58a5c', '#ffcfae', '#c45433', '#ffe0c8', '#ffeee0'],
    white: ['#d9b98c', '#f6ead6', '#ffffff', '#e6c9a0', '#ffffff', '#cdb089']
  };
  const glow = (id, c) => `<radialGradient id="${id}" cx="0" cy="0" r="30" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c[0]}"/><stop offset=".68" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>`;
  const paints = Object.entries(tints).map(([n, c]) => glow('b1' + n, c) + glow('b2' + n, [c[3], c[1], c[4]])).join('');
  const bloom = n => rose.split('url(#p1)').join(`url(#b1${n})`).split('url(#p2)').join(`url(#b2${n})`).split('#f3a0a8').join(tints[n][5]).split('#5c0713').join(tints[n][0]);
  const colours = ['yellow', 'pink', 'red', 'white', 'peach', 'red', 'yellow', 'pink', 'white', 'red'];
  const heads = [[150, 40, .95], [104, 56, .9], [197, 55, .9], [70, 94, .85], [231, 93, .85], [127, 90, 1], [177, 92, 1], [103, 124, .8], [199, 123, .8], [151, 126, 1.12]];
  const leaves = [[92, 98, 196, 1.2], [82, 70, 222, 1], [122, 52, 252, 1], [180, 48, 290, 1], [216, 74, 322, 1], [214, 100, -12, 1.2], [96, 128, 164, 1], [206, 130, 14, 1]];
  const buds = [[48, 70], [66, 48], [128, 17], [178, 15], [237, 52], [256, 72], [46, 118], [254, 118]];
  letter.insertAdjacentHTML('beforeend', `<svg class="bouquet" viewBox="0 0 300 260" aria-hidden="true">
<defs>${paints}</defs>
<path d="M38 92L150 252L262 92Q206 128 150 108Q94 128 38 92Z" fill="#e3c9a0" stroke="#a9844f" stroke-width="1.2"/>
${leaves.map(l => leaf(...l)).join('')}
${buds.map(([x, y]) => `<path d="M150 150Q${(x + 150) / 2} ${y + 20} ${x} ${y}" stroke="#55703a" stroke-width="1.4" fill="none"/><circle cx="${x}" cy="${y}" r="4.5" fill="#fff6ea"/><circle cx="${x + 7}" cy="${y + 6}" r="3.2" fill="#fff6ea"/>`).join('')}
${heads.map(([x, y, s], i) => `<g transform="translate(${x} ${y}) rotate(${i * 47}) scale(${s})">${bloom(colours[i])}</g>`).join('')}
<path d="M54 112Q104 148 163 138L150 252Z" fill="#f3e2c2" stroke="#a9844f" stroke-width="1.2"/>
<path d="M246 112Q198 150 128 150L150 252Z" fill="#ead3ac" stroke="#a9844f" stroke-width="1.2"/>
<g fill="#a3162c" stroke="#5c0713" stroke-width="1.2" stroke-linejoin="round">
<path d="M148 196Q128 224 112 246L128 242L132 256Q142 224 154 200Z"/><path d="M152 196Q172 222 192 240L176 240L174 254Q158 224 146 200Z"/>
<path d="M150 195C126 168 100 178 108 194C114 208 136 204 150 195Z"/><path d="M150 195C174 168 200 178 192 194C186 208 164 204 150 195Z"/>
<ellipse cx="150" cy="196" rx="10" ry="8"/></g></svg>`);
})();

/* butterflies circle the letter while it is open */
const flyers = [['#ff9ec0', '#c2336b'], ['#ffd36e', '#d9741d'], ['#a9d4ff', '#3f6fc4'], ['#d9b6ff', '#7d49b8'], ['#ffb08a', '#c8443a']].map(([light, deep], i) => {
  const wing = `<path d="M0 -2C6 -24 30 -30 31 -15C32 -4 18 2 0 1Z" fill="url(#bf${i})"/><path d="M0 1C16 0 27 9 21 18C14 28 3 17 0 4Z" fill="url(#bf${i})"/><circle cx="22" cy="-16" r="3" fill="#fff" opacity=".8"/><circle cx="15" cy="13" r="2" fill="#fff" opacity=".7"/>`;
  letter.insertAdjacentHTML('beforeend', `<svg class="butterfly" viewBox="-34 -32 68 62" aria-hidden="true"><defs><radialGradient id="bf${i}" cx="0" cy="0" r="32" gradientUnits="userSpaceOnUse"><stop offset=".15" stop-color="${light}"/><stop offset="1" stop-color="${deep}"/></radialGradient></defs>
<g class="wings" style="animation-delay:${-i * .07}s;animation-duration:${.3 + i * .025}s" stroke="#3a1c20" stroke-width="1.1">${wing}<g transform="scale(-1 1)">${wing}</g></g>
<path d="M0 -9V13M0 -9Q-3 -18 -8 -21M0 -9Q3 -18 8 -21" stroke="#2c1618" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`);
  return letter.lastElementChild;
});
let fluttering = 0;
function flutter(now) {
  fluttering = requestAnimationFrame(flutter);
  const s = now / 1000, w = letter.offsetWidth, h = letter.offsetHeight;
  flyers.forEach((b, i) => {
    const way = i % 2 ? -1 : 1, a = i * 1.257 + s * way * (.22 + i * .025);
    const edge = v => Math.sign(v) * Math.pow(Math.abs(v), .45); // hug the border, away from the words
    const x = w * (.5 + edge(Math.cos(a)) * .5) + Math.sin(s * 1.9 + i * 2) * w * .035;
    const y = h * (.5 + edge(Math.sin(a)) * .5) + Math.sin(s * 2.7 + i) * w * .045;
    b.style.transform = `translate(${x}px, ${y}px) rotate(${-Math.sin(a) * way * 28 + Math.sin(s * 3 + i) * 9}deg) scale(${1 - (i % 3) * .14})`;
  });
}

let turning = [];
function closePages() {
  turning.forEach(clearTimeout); turning = []; unwrite(); cancelAnimationFrame(fluttering);
  for (const id of ['sorry', 'final']) $(id).classList.add('hidden'), $(id).classList.remove('covering');
}
function openPage(id) {
  closePages(); $('gift').classList.remove('show'); $('clickWrap').classList.remove('show'); $(id).classList.remove('hidden');
  turning.push(setTimeout(() => $(id).classList.add('covering'), 1500));
  if (id === 'final') fluttering = requestAnimationFrame(flutter);
}
$('clickBtn').onclick = () => { openPage('sorry'); quietly('magic'); turning.push(setTimeout(() => { openPage('final'); write(); }, 7000)); };
$('replay').onclick = () => begin(START);

const jump = parseFloat(new URLSearchParams(location.search).get('t')); // preview: index.html?t=45
if (isNaN(jump)) { const hint = $('soundHint'); hint.innerHTML = '&#9654;&ensp;Tap to play with music'; hint.classList.add('show', 'start'); }
else begin(jump); // preview
if (document.hidden) leave();
[treeLayer, nestBack, nestFront].forEach(warm); // painted over by the first frame
requestAnimationFrame(frame);
