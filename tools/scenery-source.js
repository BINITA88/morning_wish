// The code that painted assets/scenery/*.webp. The website does not load this file.
// It relies on the helpers in script.js (offscreen, ellipse, linear, leaf, rnd ...).

/* ---------- the journey: jungle, city, mountain villages, then a blossom lakeside ---------- */
const TW = 1600, TH = 700;
// a strip of scenery that repeats sideways; items near an edge are painted on both sides
const tile = draw => offscreen(TW, TH, draw);
const wrap = (x, fn) => {
  const start = seed; fn(x);
  for (const other of [x < 460 ? x + TW : null, x > TW - 460 ? x - TW : null]) if (other !== null) { const end = seed; seed = start; fn(other); seed = end; }
};
function foliage(x, y, rx, ry, hue, sat, light, n, size) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), d = Math.sqrt(rnd()), px = x + Math.cos(a) * d * rx, py = y + Math.sin(a) * d * ry;
    const lit = (y - py) / ry * 13 + (px - x) / rx * 5;
    ellipse(px, py, size * rnd(.7, 1.4), size * rnd(.35, .7), rnd(0, TAU), `hsl(${hue + rnd(-12, 12)},${sat}%,${light + lit + rnd(-4, 4)}%)`);
  }
}
const band = (base, amp, k, color) => { // gently rolling ground, seamless
  ctx.beginPath(); ctx.moveTo(0, TH);
  for (let x = 0; x <= TW; x += 16) ctx.lineTo(x, base + Math.sin(x / TW * TAU * k) * amp + Math.sin(x / TW * TAU * (k * 3 + 1)) * amp * .35);
  ctx.lineTo(TW, TH); ctx.fillStyle = color; ctx.fill();
};
function palm(x, y, h, lean, color) {
  ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = h * .035;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * .2, y - h * .6, x + lean, y - h); ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI + i * Math.PI / 8 + rnd(-.15, .15), l = h * rnd(.28, .42), ex = x + lean + Math.cos(a) * l, ey = y - h + Math.sin(a) * l * .6 + l * .42;
    const cx = x + lean + Math.cos(a) * l * .55, cy = y - h + Math.sin(a) * l * .75 - l * .12;
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + lean, y - h); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
    for (let j = 2; j < 22; j++) {
      const f = j / 22, g = 1 - f, px = g * g * (x + lean) + 2 * g * f * cx + f * f * ex, py = g * g * (y - h) + 2 * g * f * cy + f * f * ey;
      ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(px - 4, py + l * .16 * g + 5); ctx.lineTo(px, py); ctx.lineTo(px + 7, py + l * .13 * g + 4); ctx.stroke();
    }
  }
}

/* jungle */
const jungleFar = tile(() => {
  band(455, 24, 3, '#6f9486');
  for (let i = 0; i < 90; i++) wrap(rnd(0, TW), x => foliage(x, rnd(420, 500), rnd(45, 85), rnd(32, 60), 158, 18, 50, 130, 7));
});
const jungleMid = tile(() => {
  for (let i = 0; i < 17; i++) {
    const x0 = i * TW / 17 + rnd(-45, 45), top = rnd(210, 500), lean = rnd(-25, 25);
    wrap(x0, x => {
      ctx.strokeStyle = '#33291d'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x, TH); ctx.quadraticCurveTo(x + lean, 560, x + lean * .5, top); ctx.stroke();
      foliage(x + lean * .5, top, 52, 34, 112, 36, 25, 170, 6); // leaves cover the top of every trunk
      for (let j = 0; j < 7; j++) foliage(x + rnd(-85, 85), top + rnd(-45, 95), rnd(28, 68), rnd(18, 42), rnd(98, 135), 36, rnd(21, 30), 125, 6);
      for (let j = 0; j < 3; j++) { const vx = x + rnd(-70, 70), vy = top + rnd(30, 70), l = rnd(60, 170); ctx.strokeStyle = '#2f4a24'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(vx, vy); ctx.quadraticCurveTo(vx + rnd(-22, 22), vy + l * .6, vx + rnd(-8, 8), vy + l); ctx.stroke(); foliage(vx, vy + l * .65, 6, l * .35, 105, 38, 27, 22, 4); }
    });
  }
  for (let i = 0; i < 6; i++) wrap(rnd(0, TW), x => palm(x, 640, rnd(220, 310), rnd(-50, 50), '#2b4526'));
  band(590, 16, 5, '#1d3320');
  for (let i = 0; i < 80; i++) wrap(rnd(0, TW), x => foliage(x, rnd(570, 650), 55, 35, 105, 38, 20, 110, 8));
});
const jungleNear = tile(() => {
  for (let i = 0; i < 46; i++) wrap(rnd(0, TW), x => foliage(x, rnd(665, 720), rnd(60, 110), rnd(45, 85), 115, 42, 11, 120, 12));
  for (let i = 0; i < 70; i++) { const x0 = rnd(0, TW), y = rnd(640, 705), a = rnd(-2.7, -.45), l = rnd(55, 130), h = rnd(95, 130), li = rnd(11, 23); wrap(x0, x => leaf(x, y, l, a, h, li)); }
});

/* city at sunrise */
function building(x, w, h, base, hue, light, detail) {
  const top = base - h;
  ctx.fillStyle = linear(x, 0, x + w, 0, [[0, `hsl(${hue},24%,${light + 13}%)`], [.28, `hsl(${hue},22%,${light + 4}%)`], [1, `hsl(${hue},26%,${light - 5}%)`]]);
  ctx.fillRect(x, top, w, h + TH - base);
  ctx.fillRect(x + w * .25, top - 14, w * .42, 14);
  if (rnd() < .35) ctx.fillRect(x + w * .46, top - rnd(40, 70), 2.5, 60);
  ctx.fillStyle = 'rgba(255,214,170,.55)'; ctx.fillRect(x, top, 2, h);
  if (!detail) return;
  for (let yy = top + 9; yy < TH - 8; yy += 13) for (let xx = x + 6; xx < x + w - 7; xx += 10) {
    const v = rnd();
    ctx.fillStyle = v < .13 ? 'rgba(255,208,128,.95)' : v < .2 ? 'rgba(255,238,205,.65)' : v < .6 ? 'rgba(150,180,215,.3)' : 'rgba(15,18,34,.45)';
    ctx.fillRect(xx, yy, 5, 7);
  }
}
function skyline(base, minH, maxH, hue, light, detail, minW, maxW) {
  let x = 0;
  while (x < TW) { const w = Math.min(rnd(minW, maxW), TW - x); building(x, w - 3, rnd(minH, maxH), base, hue + rnd(-14, 14), light + rnd(-4, 4), detail); x += w; }
}
const cityFar = tile(() => { skyline(520, 60, 190, 285, 55, false, 26, 70); });
const cityMid = tile(() => { skyline(590, 70, 250, 245, 32, true, 46, 100); });
const cityNear = tile(() => {
  skyline(665, 28, 105, 18, 17, true, 80, 170);
  for (let i = 0; i < 55; i++) wrap(rnd(0, TW), x => foliage(x, rnd(672, 705), rnd(25, 55), rnd(14, 28), 110, 28, 14, 60, 6));
});

/* snow mountains, terraced fields and village houses */
const peaksFar = tile(() => {
  const pts = [[0, 400]];
  for (let x = rnd(60, 110), up = true; x < TW - 60; x += rnd(55, 135), up = !up) pts.push([x, up ? rnd(150, 330) : rnd(300, 430)]);
  pts.push([TW, 400]);
  const outline = () => {
    ctx.beginPath(); ctx.moveTo(0, TH); ctx.lineTo(0, 400);
    for (let i = 1; i < pts.length; i++) for (let s = 1; s <= 8; s++) { const f = s / 8; ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f) + (s < 8 ? rnd(-17, 17) : 0)); }
    ctx.lineTo(TW, TH);
  };
  outline(); ctx.fillStyle = linear(0, 140, 0, 520, [[0, '#fff6ee'], [.3, '#e2d6e6'], [.55, '#97a0c2'], [1, '#8d93ae']]); ctx.fill();
  ctx.save(); outline(); ctx.clip();
  pts.forEach(([x, y]) => { if (y > 300) return;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rnd(110, 150), y + 250); ctx.lineTo(x + rnd(5, 35), y + 270); ctx.lineTo(x + rnd(18, 40), y + 120); ctx.closePath(); ctx.fillStyle = 'rgba(80,90,140,.42)'; ctx.fill();
    for (let i = 0; i < 520; i++) { const sy = y + Math.pow(rnd(), .8) * 260, sx = x + rnd(-1, 1) * (sy - y) * .55; ctx.strokeStyle = i % 2 ? `rgba(255,252,250,${rnd(.12, .42)})` : `rgba(66,74,112,${rnd(.1, .34)})`; ctx.lineWidth = rnd(.5, 1.7); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + (sx - x) * .09 + rnd(-3, 3), sy + rnd(3, 9)); ctx.lineTo(sx + (sx - x) * .18 + rnd(-5, 5), sy + rnd(9, 18)); ctx.stroke(); }
  });
  ctx.restore();
});
const roll = (parts, base) => x => parts.reduce((y, [amp, k, ph]) => y + Math.sin(x / TW * TAU * k + ph) * amp, base); // seamless contour
function under(curve, fill) {
  ctx.beginPath(); ctx.moveTo(0, TH);
  for (let x = 0; x <= TW; x += 8) ctx.lineTo(x, curve(x));
  ctx.lineTo(TW, TH); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function grain(n, y0, y1, dark, light) { // fine speckle that breaks up flat colour
  for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? dark : light; ctx.fillRect(rnd(0, TW), rnd(y0, y1), rnd(.8, 2.4), rnd(.6, 1.6)); }
}
function pine(x, y, h, hue, light) {
  for (let i = 0; i < h * 1.3; i++) {
    const f = rnd(), w = f * h * .27 + .6, px = x + rnd(-w, w), py = y - h + f * h;
    ctx.strokeStyle = `hsl(${hue + rnd(-10, 10)},24%,${light + (px < x ? -3 : 7) + rnd(-4, 4)}%)`; ctx.lineWidth = rnd(.7, 1.6);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + (px - x) * .25, py + rnd(1, 3.5)); ctx.stroke();
  }
}
function tree(x, y, r, hue, light) {
  ellipse(x + r * .5, y + 2, r * 1.2, r * .22, 0, 'rgba(15,20,10,.3)');
  ctx.strokeStyle = '#3a2d1f'; ctx.lineWidth = Math.max(1, r * .12); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rnd(-2, 2), y - r); ctx.stroke();
  for (let c = 0; c < 6; c++) foliage(x + rnd(-.65, .65) * r, y - r * 1.25 + rnd(-.5, .5) * r, r * rnd(.35, .6), r * rnd(.3, .5), hue + rnd(-9, 9), 27, light, Math.round(r * 3.4), 2.1);
}
const hills = tile(() => {
  // far wooded ridges, paler with distance
  [[roll([[30, 2, .4], [13, 5, 2], [5, 13, 1]], 428), '#8b9fa8', 190, 53, 5, 11], [roll([[27, 3, 2.6], [12, 7, .3], [4, 17, 3]], 468), '#62796b', 150, 36, 7, 15]].forEach(([c, fill, hue, light, h0, h1]) => {
    under(c, linear(0, 400, 0, 600, [[0, fill], [1, '#8fa092']]));
    for (let i = 0; i < 1500; i++) wrap(rnd(0, TW), x => pine(x, c(x) + Math.pow(rnd(), 1.4) * 62 + 3, rnd(h0, h1), hue, light));
  });
  // terraced fields: each step has its own contour and a patchwork of plots
  const crops = [[70, 30, 38], [86, 26, 33], [46, 36, 45], [34, 28, 37], [98, 22, 29], [56, 34, 41]];
  let base = 506, step = 12;
  for (let k = 0; k < 11 && base < TH; k++, base += step, step += 2.2) {
    const c = roll([[13, 2, k * .35], [6 + k * .4, 5, k * .8], [2.5, 11, k * 1.9]], base);
    ctx.save(); under(c, '#6d6a3c'); ctx.clip();
    for (let x = 0; x < TW;) {
      const w = Math.min(rnd(55, 190), TW - x), water = rnd() < .13, [h, s, l] = crops[Math.floor(rnd(0, 5.99))];
      ctx.fillStyle = water ? linear(0, base - 20, 0, base + 40, [[0, '#cfd6d2'], [1, '#6f8583']]) : `hsl(${h},${s}%,${l + rnd(-3, 3)}%)`;
      ctx.fillRect(x, base - 40, w + 1, step + 90);
      for (let r = 3; r < step + 9; r += water ? 6 : 3.4) { // planting rows follow the slope
        for (let px = x + rnd(0, 4); px < x + w; px += water ? rnd(7, 15) : rnd(2.4, 5)) {
          ctx.fillStyle = water ? 'rgba(70,100,60,.55)' : rnd() < .5 ? `hsla(${h},${s}%,${l - 15}%,.7)` : `hsla(${h - 6},${s + 8}%,${l + 14}%,.6)`;
          ctx.fillRect(px, c(px) + r + rnd(-.8, .8), 1.4, rnd(1.2, 3));
        }
      }
      ctx.strokeStyle = 'rgba(78,60,36,.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, c(x)); ctx.lineTo(x + rnd(-10, 10), c(x) + step + 12); ctx.stroke(); // earth bank between plots
      x += w;
    }
    ctx.restore();
    for (let x = 0; x < TW; x += 3) { // stone and earth wall under the lip of each step
      ctx.fillStyle = `rgba(${52 + rnd(-14, 20)},${40 + rnd(-10, 14)},26,.82)`; ctx.fillRect(x, c(x) - .5, 3.4, 1.5 + k * .38 + rnd(0, 2));
      ctx.fillStyle = 'rgba(222,214,150,.55)'; ctx.fillRect(x, c(x) - 2, 3.4, 1.4);
      if (rnd() < .22) ellipse(x, c(x) - 2, rnd(1.5, 4), rnd(1, 2.6), 0, `hsl(${rnd(75, 110)},26%,${rnd(18, 32)}%)`);
    }
    if (k < 7) for (let g = 0; g < 5; g++) { const gx = rnd(0, TW), n = Math.floor(rnd(1, 6)), size = 4 + k * .9; for (let i = 0; i < n; i++) wrap(gx + i * size * 1.5, x => tree(x, c(x) + rnd(0, 4), size * rnd(.7, 1.25), 105, 25)); }
  }
  grain(5200, 505, TH, 'rgba(25,30,12,.28)', 'rgba(240,226,170,.17)');
});
function house(x, y, w) {
  const h = w * .56, d = w * .4, rise = w * .34;
  const walls = [['#e4d8c2', '#a89c8c'], ['#bd8a5c', '#83583c'], ['#d6b583', '#977a56'], ['#ece6da', '#aaa59e']][Math.floor(rnd(0, 3.99))];
  const roofs = [['#8d4a3b', '#5d2e26'], ['#6f7880', '#474e57'], ['#7b5a45', '#4e382b'], ['#9aa6ad', '#68737c']][Math.floor(rnd(0, 3.99))];
  const quad = (pts, fill) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  ellipse(x + w * .75, y + 2, w * .95, w * .12, 0, 'rgba(10,14,8,.38)');
  quad([[x, y], [x, y - h], [x + w, y - h], [x + w, y]], linear(x, y - h, x + w, y, [[0, walls[0]], [1, walls[0]]]));
  quad([[x + w, y], [x + w, y - h], [x + w + d / 2, y - h - rise * .8], [x + w + d, y - h - d * .22], [x + w + d, y - d * .22]], walls[1]);
  quad([[x - 4, y - h + 2], [x + d / 2 - 2, y - h - rise], [x + w + d / 2, y - h - rise], [x + w + 3, y - h + 2]], linear(0, y - h - rise, 0, y - h, [[0, roofs[0]], [1, roofs[1]]]));
  ctx.strokeStyle = 'rgba(20,12,10,.3)'; ctx.lineWidth = .7;
  for (let i = 1; i < 14; i++) { const f = i / 14; ctx.beginPath(); ctx.moveTo(x - 4 + f * (w + 7), y - h + 2); ctx.lineTo(x + d / 2 - 2 + f * (w + 2), y - h - rise); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,226,190,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + d / 2 - 2, y - h - rise); ctx.lineTo(x + w + d / 2, y - h - rise); ctx.lineTo(x + w + d + 2, y - h - d * .2); ctx.stroke();
  ctx.fillStyle = 'rgba(30,18,14,.35)'; ctx.fillRect(x, y - h + 2, w, h * .12); // shade beneath the eaves
  for (const f of [.12, .68]) { ctx.fillStyle = '#5a402e'; ctx.fillRect(x + w * f, y - h * .72, w * .19, h * .32); ctx.fillStyle = rnd() < .35 ? '#f2c477' : '#26272d'; ctx.fillRect(x + w * f + 1.2, y - h * .72 + 1.2, w * .19 - 2.4, h * .32 - 2.4); ctx.fillStyle = '#5a402e'; ctx.fillRect(x + w * (f + .09), y - h * .72, 1, h * .32); }
  ctx.fillStyle = '#4a3123'; ctx.fillRect(x + w * .41, y - h * .55, w * .17, h * .55);
  for (let i = 0; i < w * 3; i++) { ctx.fillStyle = i % 2 ? 'rgba(60,40,25,.18)' : 'rgba(255,250,230,.15)'; ctx.fillRect(x + rnd(0, w), y - rnd(0, h * .85), rnd(1, 2.5), 1); }
}
const village = tile(() => {
  const ground = roll([[9, 3, 1], [4, 8, 2]], 668);
  for (let i = 0; i < 70; i++) wrap(rnd(0, TW), x => (rnd() < .4 ? pine(x, ground(x) - rnd(0, 14), rnd(24, 58), 135, 18) : tree(x, ground(x) - rnd(0, 10), rnd(10, 20), 100, 22)));
  for (const cx of [90, 420, 780, 1080, 1420]) // small hamlets
    for (let i = 0, n = Math.floor(rnd(2, 4.99)); i < n; i++) { const w = rnd(24, 40), y = ground(cx) + rnd(-8, 18), off = i * 44 + rnd(-8, 8); wrap(cx + off, x => house(x, y, w)); }
  under(x => ground(x) + 17, linear(0, 668, 0, 700, [[0, '#41502a'], [1, '#17220f']]));
  for (let i = 0; i < 110; i++) wrap(rnd(0, TW), x => tree(x, rnd(692, 712), rnd(9, 23), 96, 17));
  for (let i = 0; i < 2600; i++) { const x = rnd(0, TW), y = rnd(678, 702); ctx.strokeStyle = `hsl(${rnd(62, 100)},30%,${rnd(13, 36)}%)`; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rnd(-4, 4), y - rnd(4, 14)); ctx.stroke(); }
});

/* the place where the letter is dropped: blossom trees and a flower meadow beside the lake */
const bloom = tile(() => {
  for (const [side, sx] of [[1, 0], [-1, TW]]) {
    ctx.strokeStyle = '#3d2620'; ctx.lineCap = 'round';
    for (const [w, a, b, c, d] of [[34, -10, 720, 70, 420, ], [20, 50, 500, 170, 250], [12, 90, 400, 330, 200], [10, 20, 560, 280, 440]]) {
      ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(sx + side * a, b); ctx.quadraticCurveTo(sx + side * (a + c) * .4, d, sx + side * c, d); ctx.stroke();
    }
    for (const [x, y, r] of [[40, 300, 120], [170, 235, 105], [300, 200, 80], [90, 190, 95], [270, 425, 70], [30, 440, 90], [380, 190, 48], [190, 330, 60]])
      foliage(sx + side * x, y, r, r * .68, 345, 78, 79, Math.round(r * 3.6), 6.5);
  }
  band(668, 9, 4, linear(0, 640, 0, 700, [[0, '#56703a'], [1, '#1f3218']]));
  for (let i = 0; i < 1500; i++) { const x = rnd(0, TW), y = rnd(655, 702), h = rnd(10, 34); ctx.strokeStyle = `hsl(${rnd(75, 110)},40%,${rnd(18, 40)}%)`; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + rnd(-6, 6), y - h * .6, x + rnd(-11, 11), y - h); ctx.stroke(); }
  for (let i = 0; i < 230; i++) {
    const x = rnd(0, TW), y = rnd(640, 698), r = rnd(2.5, 6), hue = [350, 330, 45, 20, 280][i % 5];
    for (let p = 0; p < 5; p++) ellipse(x + Math.cos(p * TAU / 5) * r * .8, y + Math.sin(p * TAU / 5) * r * .5, r * .75, r * .5, p * TAU / 5, `hsl(${hue},80%,${68 + p * 3}%)`);
    ellipse(x, y, r * .4, r * .3, 0, '#f5c33b');
  }
});
const PW = 700, PH = 1400;
const bloomTall = offscreen(PW, PH, () => {
  for (const [side, sx] of [[1, 0], [-1, PW]]) {
    ctx.strokeStyle = '#3d2620'; ctx.lineCap = 'round';
    const limb = (w, x0, y0, cx, cy, x1, y1) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(sx + side * x0, y0); ctx.quadraticCurveTo(sx + side * cx, cy, sx + side * x1, y1); ctx.stroke(); };
    limb(36, -14, 1420, 70, 1060, 28, 660); limb(20, 30, 860, 80, 640, 170, 590); limb(14, 36, 1020, 110, 890, 190, 920); limb(15, 28, 680, -5, 520, 80, 420); limb(8, 100, 620, 150, 520, 120, 480);
    for (const [x, y, rad] of [[20, 640, 100], [95, 575, 88], [190, 585, 66], [40, 450, 92], [125, 425, 62], [10, 770, 80], [180, 915, 64], [60, 900, 62], [15, 1060, 78], [95, 700, 56]])
      foliage(sx + side * x, y, rad, rad * .72, 345, 78, 79, Math.round(rad * 3.8), 7);
  }
  const ground = y => y;
  ctx.fillStyle = linear(0, 1330, 0, 1400, [[0, '#56703a'], [1, '#1f3218']]);
  ctx.beginPath(); ctx.moveTo(0, PH); for (let x = 0; x <= PW; x += 14) ctx.lineTo(x, ground(1352 + Math.sin(x / 90) * 9)); ctx.lineTo(PW, PH); ctx.fill();
  for (let i = 0; i < 800; i++) { const x = rnd(0, PW), y = rnd(1342, 1402), h = rnd(12, 40); ctx.strokeStyle = `hsl(${rnd(75, 110)},40%,${rnd(18, 40)}%)`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + rnd(-7, 7), y - h * .6, x + rnd(-13, 13), y - h); ctx.stroke(); }
  for (let i = 0; i < 130; i++) {
    const x = rnd(0, PW), y = rnd(1325, 1396), rad = rnd(3.5, 8), hue = [350, 330, 45, 20, 280][i % 5];
    for (let q = 0; q < 5; q++) ellipse(x + Math.cos(q * TAU / 5) * rad * .8, y + Math.sin(q * TAU / 5) * rad * .5, rad * .75, rad * .5, q * TAU / 5, `hsl(${hue},80%,${68 + q * 3}%)`);
    ellipse(x, y, rad * .4, rad * .3, 0, '#f5c33b');
  }
});
