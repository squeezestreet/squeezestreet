/* Squeeze Street — backdrops-kit.js: the painters the five places share (drawing kit, trees and plants, windows, cars,
 * birds, smoke, street lamps, flags, light beams). It loads after js/backdrops.js and before the js/loc-*.js files.
 *
 * Everything here is handed out on SS.Backdrops.kit, next to what the engine put there. To add a painter: write the
 * function below, add its name to the list at the end of this file, and borrow it at the top of the place that needs
 * it (var name = K.name). Coordinates: x = world x, y = 0 on the back edge of the walkway, negative is up.
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, hash = SS.hash, clamp = SS.clamp, lerp = SS.lerp;
  var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  var floor = Math.floor, ceil = Math.ceil, round = Math.round, min = Math.min, max = Math.max;
  var CX = W.STAND_X, WALK = W.SIDEWALK_H;
  var K = SS.Backdrops.kit;
  // from the engine (js/backdrops.js)
  var H = K.H, mk = K.mk, mixHex = K.mixHex, rgba = K.rgba, LT = K.LT, lit = K.lit, glow = K.glow, pool = K.pool,
    puff = K.puff, blit = K.blit, put = K.put, putFlip = K.putFlip, cast = K.cast, contact = K.contact,
    onGround = K.onGround;

  /* ------------------------------------------------------------------ drawing kit (world units) */
  function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function rr(g, x, y, w, h, r, c) {
    r = min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y); g.closePath();
    if (c) { g.fillStyle = c; g.fill(); }
  }
  function poly(g, p, c) { g.beginPath(); g.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } }
  function circ(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, TAU); if (c) { g.fillStyle = c; g.fill(); } }
  function ell(g, x, y, rx, ry, c) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); if (c) { g.fillStyle = c; g.fill(); } }
  function seg(g, x0, y0, x1, y1, c, w) { g.strokeStyle = c; g.lineWidth = w || 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  function vgrad(g, y0, y1) {
    var gr = g.createLinearGradient(0, y0, 0, y1), n = arguments.length - 4, i;
    for (i = 0; i <= n; i++) gr.addColorStop(n ? i / n : 0, arguments[3 + i]);
    return gr;
  }
  function hgrad(g, x0, x1) {
    var gr = g.createLinearGradient(x0, 0, x1, 0), n = arguments.length - 4, i;
    for (i = 0; i <= n; i++) gr.addColorStop(n ? i / n : 0, arguments[3 + i]);
    return gr;
  }
  /** texture dots that stay put when a strip is repainted (hashed per cell, not per range) */
  function speckle(g, a, b, y0, y1, cell, per, col, seed, sz) {
    var i, k, x, y;
    g.fillStyle = col;
    for (i = floor(a / cell); i * cell < b; i++) for (k = 0; k < per; k++) {
      x = (i + H(i, seed + k * 3)) * cell; y = lerp(y0, y1, H(i, seed + k * 3 + 1));
      g.fillRect(x, y, sz * (0.6 + H(i, seed + k * 3 + 2)), sz * 0.6);
    }
  }
  function ridgeY(x, seed, wl) {
    return sin(x / wl * TAU + H(seed, 1) * 9) * 0.5 + sin(x / (wl * 0.41) * TAU + H(seed, 2) * 9) * 0.3 + sin(x / (wl * 0.19) * TAU + H(seed, 3) * 9) * 0.2;
  }
  /** a rolling silhouette from x=a to b; top edge = base - amp * (0..1) */
  function ridge(g, a, b, base, amp, wl, seed, fill, bot) {
    g.beginPath(); g.moveTo(a - 8, bot);
    for (var x = a - 8; x <= b + 8; x += 6) g.lineTo(x, base - amp * (0.5 + 0.5 * ridgeY(x, seed, wl)));
    g.lineTo(b + 8, bot); g.closePath(); g.fillStyle = fill; g.fill();
  }
  function ridgeTop(x, base, amp, wl, seed) { return base - amp * (0.5 + 0.5 * ridgeY(x, seed, wl)); }

  var LEAF = {
    fresh: ['#3c7d3e', '#58a04a', '#80c25a', '#b3e07a'],
    deep: ['#2c6a48', '#3f8a55', '#62ab66', '#96cf82'],
    lime: ['#5b8f2f', '#7fb23c', '#a7d04f', '#d5ec80'],
    pink: ['#b95f88', '#e088aa', '#f5b0c8', '#ffdbe8'],
    gold: ['#b5672a', '#d98c2e', '#f0b445', '#fbdc7a'],
    hedge: ['#3d7a45', '#4f9150', '#69a85c', '#8cc06e']
  };
  function hazePal(pal, col, k) { return [mixHex(pal[0], col, k), mixHex(pal[1], col, k), mixHex(pal[2], col, k), mixHex(pal[3], col, k)]; }

  /** painterly foliage: four tones of overlapping blobs, lit from the upper left */
  function crown(g, cx, cy, rx, ry, seed, c) {
    var m = min(rx, ry), i, a, r, x, y;
    function ring(col, k, ox, oy, rs, cnt, off) {
      g.fillStyle = col; g.beginPath();
      g.ellipse(cx + ox, cy + oy, rx * k * 0.95, ry * k * 0.95, 0, 0, TAU);
      for (i = 0; i < cnt; i++) {
        a = (i + H(seed, i + off) * 0.7) / cnt * TAU; r = m * rs * (0.72 + H(seed, i + off + 40) * 0.56);
        x = cx + ox + cos(a) * rx * k; y = cy + oy + sin(a) * ry * k;
        g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
      }
      g.fill();
    }
    ring(c[0], 0.62, 0, 0, 0.46, 12, 0);
    ring(c[1], 0.54, -rx * 0.07, -ry * 0.1, 0.4, 11, 100);
    ring(c[2], 0.4, -rx * 0.17, -ry * 0.24, 0.3, 8, 200);
    ring(c[3], 0.22, -rx * 0.26, -ry * 0.4, 0.17, 6, 300);
    g.fillStyle = c[0]; g.globalAlpha = 0.5;              // leaf dabs for texture
    for (i = 0; i < 16; i++) {
      a = H(seed, i + 400) * TAU; r = Math.sqrt(H(seed, i + 440)) * 0.8;
      x = cx + cos(a) * rx * r + rx * 0.1; y = cy + sin(a) * ry * r + ry * 0.12;
      g.beginPath(); g.ellipse(x, y, m * 0.09, m * 0.045, -0.5, 0, PI); g.fill();
    }
    g.fillStyle = c[3]; g.globalAlpha = 0.55;
    for (i = 0; i < 12; i++) {
      a = H(seed, i + 500) * TAU; r = Math.sqrt(H(seed, i + 540)) * 0.7;
      x = cx + cos(a) * rx * r - rx * 0.15; y = cy + sin(a) * ry * r - ry * 0.2;
      g.beginPath(); g.ellipse(x, y, m * 0.08, m * 0.04, -0.5, PI, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  /** a broad-leaf tree, trunk base at 0,0 */
  function paintLeafy(g, seed, ht, pal, wide) {
    var tw = ht * 0.05, th = ht * 0.46, cw = ht * (wide ? 0.44 : 0.36);
    g.fillStyle = hgrad(g, -tw * 1.3, tw * 1.4, '#7b563c', '#94694a', '#5e402d');
    g.beginPath(); g.moveTo(-tw * 1.5, 0); g.quadraticCurveTo(-tw * 0.7, -th * 0.35, -tw * 0.62, -th); g.lineTo(tw * 0.62, -th);
    g.quadraticCurveTo(tw * 0.7, -th * 0.35, tw * 1.6, 0); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(60,36,22,.4)'; g.lineCap = 'round'; g.lineWidth = max(0.8, tw * 0.14);          // bark: a few long grooves, as on every piece of wood
    g.beginPath(); g.moveTo(-tw * 0.5, -th * 0.08); g.quadraticCurveTo(-tw * 0.28, -th * 0.4, -tw * 0.3, -th * 0.74);
    g.moveTo(tw * 0.2, -th * 0.16); g.quadraticCurveTo(tw * 0.12, -th * 0.5, tw * 0.22, -th * 0.9); g.moveTo(tw * 0.74, -th * 0.05); g.lineTo(tw * 0.52, -th * 0.36); g.stroke();
    g.strokeStyle = 'rgba(255,236,200,.22)'; g.beginPath(); g.moveTo(-tw * 0.86, -th * 0.12); g.quadraticCurveTo(-tw * 0.54, -th * 0.5, -tw * 0.5, -th * 0.92); g.stroke();
    g.strokeStyle = '#6a4832'; g.lineWidth = tw * 0.75;
    g.beginPath(); g.moveTo(-tw * 0.1, -th * 0.8); g.lineTo(-cw * 0.5, -th * 1.22); g.moveTo(tw * 0.1, -th * 0.88); g.lineTo(cw * 0.55, -th * 1.3); g.stroke();
    g.lineCap = 'butt';
    crown(g, -cw * 0.55, -ht * 0.57, cw * 0.56, ht * 0.17, seed + 1, pal);
    crown(g, cw * 0.58, -ht * 0.61, cw * 0.54, ht * 0.165, seed + 2, pal);
    crown(g, 0, -ht * 0.71, cw * 0.95, ht * 0.27, seed, pal);
  }
  function treeSprite(S, seed, ht, pal, wide, o) {
    var w = ht * (wide ? 1.2 : 1.02), h = ht * 1.03;
    return S.sprite(w, h, w / 2, h - 1, function (g) { paintLeafy(g, seed, ht, pal, wide); }, o);
  }
  function bush(g, x, y, w, h, seed, pal) { crown(g, x, y - h * 0.5, w * 0.5, h * 0.56, seed, pal); }
  function tuft(g, x, y, s, col) {
    g.strokeStyle = col; g.lineWidth = s * 0.22; g.lineCap = 'round'; g.beginPath();
    g.moveTo(x - s * 0.5, y); g.quadraticCurveTo(x - s * 0.6, y - s * 0.6, x - s * 0.9, y - s);
    g.moveTo(x, y); g.quadraticCurveTo(x, y - s * 0.8, x + s * 0.15, y - s * 1.3);
    g.moveTo(x + s * 0.5, y); g.quadraticCurveTo(x + s * 0.7, y - s * 0.5, x + s, y - s * 0.9);
    g.stroke(); g.lineCap = 'butt';
  }
  function flowers(g, x, y, w, seed, cols, n) {
    var i, fx, fy, c;
    for (i = 0; i < n; i++) {
      fx = x + H(seed, i) * w; fy = y - 2 - H(seed, i + 30) * 7;
      seg(g, fx, y, fx, fy, '#4c8a3f', 0.8);
      c = cols[floor(H(seed, i + 60) * cols.length)];
      circ(g, fx, fy, 1.7 + H(seed, i + 90), c); circ(g, fx, fy, 0.6, '#fff3b0');
    }
  }
  /** a hedge with a bumpy top between xa and xb, standing on y */
  function hedge(g, xa, xb, y, h, seed, pal, soft) {
    var x, r, i = 0;
    g.fillStyle = vgrad(g, y - h, y, pal[1], pal[0]);
    g.beginPath(); g.moveTo(xa, y); g.lineTo(xa, y - h * 0.7);
    for (x = xa; x < xb; x += 11) { r = 7 + H(seed, floor(x / 11)) * 4; g.arc(min(x + 5.5, xb - 3), y - h + r * 0.55, r, PI, TAU); }
    g.lineTo(xb, y); g.closePath(); g.fill();
    g.fillStyle = pal[2]; g.globalAlpha = soft ? 0.45 : 0.8;
    for (x = xa + 3; x < xb - 4; x += 7) { i = floor(x / 7); g.beginPath(); g.ellipse(x + H(seed, i + 3) * 4, y - h + 3 + H(seed, i + 7) * h * 0.3, 3.4, 1.9, -0.4, 0, TAU); g.fill(); }
    g.fillStyle = pal[0]; g.globalAlpha = soft ? 0.25 : 0.5;
    for (x = xa + 2; x < xb - 4; x += 6) { i = floor(x / 6); g.beginPath(); g.ellipse(x + H(seed, i + 13) * 4, y - h * 0.15 - H(seed, i + 17) * h * 0.5, 2.6, 1.4, -0.4, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }
  function pickets(g, xa, xb, y, h) {
    var x, i;
    g.fillStyle = '#e9e2d2'; g.fillRect(xa, y - h * 0.72, xb - xa, 2.6); g.fillRect(xa, y - h * 0.3, xb - xa, 2.6);
    for (x = ceil(xa / 7) * 7; x < xb - 3; x += 7) {
      g.fillStyle = '#fffdf7'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h + 3.2); g.lineTo(x + 2.3, y - h); g.lineTo(x + 4.6, y - h + 3.2); g.lineTo(x + 4.6, y); g.closePath(); g.fill();
      g.fillStyle = '#ddd5c3'; g.fillRect(x + 3.7, y - h + 3.4, 0.9, h - 3.4);
    }
    for (i = ceil(xa / 63); i * 63 < xb - 4; i++) {
      x = i * 63; g.fillStyle = '#fffdf7'; g.fillRect(x - 1, y - h - 3, 6.4, h + 3); g.fillStyle = '#ddd5c3'; g.fillRect(x + 4.2, y - h - 3, 1.2, h + 3);
      rr(g, x - 2.2, y - h - 5.4, 8.8, 3.2, 1.2, '#fffdf7');
    }
  }
  /** glass, frame, mullions; registers its panes as night lights on the strip being painted */
  function win(g, S, x, y, w, h, o) {
    o = o || {};
    var trim = o.trim || '#fffaf0', nx = o.nx || 2, ny = o.ny || 2, i, j, sd = (x * 13.7 + y * 7.3 + (S && S.tf ? S.tf.x * 3.3 : 0)) | 0, pw, ph, t = 1.5;
    if (o.sh) {
      var sw = w * 0.34;
      rect(g, x - sw - 2.6, y - 1, sw, h + 2, o.sh); rect(g, x + w + 2.6, y - 1, sw, h + 2, o.sh);
      g.fillStyle = 'rgba(0,0,0,.14)';
      for (j = y + 2; j < y + h; j += 3.4) { g.fillRect(x - sw - 1.6, j, sw - 2, 0.9); g.fillRect(x + w + 3.6, j, sw - 2, 0.9); }
    }
    rect(g, x - 2.2, y - 2.2, w + 4.4, h + 4.4, trim);
    g.fillStyle = vgrad(g, y, y + h, o.g0 || '#b4d4e4', o.g1 || '#7aa3bd'); g.fillRect(x, y, w, h);
    if (o.curt) { g.fillStyle = 'rgba(255,255,255,.6)'; poly(g, [x, y, x + w * 0.42, y, x, y + h * 0.7]); g.fill(); poly(g, [x + w, y, x + w * 0.58, y, x + w, y + h * 0.7]); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.2)'; poly(g, [x, y + h * 0.62, x + w * 0.62, y, x + w * 0.86, y, x, y + h * 0.9]); g.fill();
    if (S && (o.lit == null ? H(sd, 1) < 0.78 : o.lit)) {
      var thr = o.thr == null ? 0.3 + H(sd, 2) * 0.42 : o.thr, lc = o.lc || (H(sd, 3) < 0.16 ? '#cfe2ff' : H(sd, 4) < 0.5 ? '#ffd98f' : '#ffc670');
      pw = (w - t * (nx - 1)) / nx; ph = (h - t * (ny - 1)) / ny;
      for (i = 0; i < nx; i++) for (j = 0; j < ny; j++) S.light(x + i * (pw + t), y + j * (ph + t), pw, ph, { thr: thr, c: lc, g: i || j ? 0 : (o.glow == null ? max(w, h) * 1.5 : o.glow) });
    }
    g.fillStyle = trim;
    for (i = 1; i < nx; i++) g.fillRect(x + i * w / nx - t / 2, y, t, h);
    for (j = 1; j < ny; j++) g.fillRect(x, y + j * h / ny - t / 2, w, t);
    if (!o.nosill) { rect(g, x - 3.6, y + h + 2, w + 7.2, 2.6, trim); rect(g, x - 3.6, y + h + 4.6, w + 7.2, 1, 'rgba(0,0,0,.12)'); }
    if (o.box) { rr(g, x - 3, y + h + 3, w + 6, 6, 1.5, o.box); flowers(g, x - 1, y + h + 4, w + 2, sd, ['#ff6f7d', '#ffd24a', '#ff9ac1', '#ffffff'], 7); }
  }

  /* ---- vehicles (origin: middle of the wheelbase on the road, facing right) ---- */
  function paintCar(g, col, kind) {
    var dk = mixHex(col, '#141826', 0.4), lt = mixHex(col, '#ffffff', 0.4), van = kind === 'van';
    g.fillStyle = vgrad(g, -64, -30, lt, col);            // cabin
    g.beginPath();
    if (van) { g.moveTo(-74, -34); g.lineTo(-74, -66); g.quadraticCurveTo(-74, -72, -66, -72); g.lineTo(34, -72); g.quadraticCurveTo(48, -70, 62, -40); g.lineTo(62, -34); }
    else { g.moveTo(-58, -32); g.bezierCurveTo(-52, -50, -44, -60, -28, -60); g.lineTo(18, -60); g.bezierCurveTo(32, -60, 42, -46, 56, -33); }
    g.closePath(); g.fill();
    g.fillStyle = vgrad(g, -40, -8, lt, col, col, dk);    // body
    rr(g, -80, -38, 160, 30, 11); g.fill();
    g.fillStyle = vgrad(g, -60, -34, '#d8f0fa', '#8fbdd6');   // glass
    if (van) { rr(g, 12, -66, 34, 24, 4); g.fill(); rr(g, -22, -66, 30, 24, 3); g.fill(); rr(g, -68, -66, 40, 24, 3); g.fill(); }
    else { poly(g, [-48, -36, -40, -53, -30, -55, -6, -55, -6, -36]); g.fill(); poly(g, [-1, -36, -1, -55, 17, -55, 28, -50, 44, -36]); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.35)'; poly(g, [4, -40, 12, -54, 17, -54, 9, -40]); g.fill();
    rect(g, -78, -22, 156, 1.6, 'rgba(255,255,255,.28)'); rect(g, -3.6, -36, 1.2, 24, 'rgba(0,0,0,.18)');
    rr(g, 6, -31, 9, 2.4, 1.2, 'rgba(0,0,0,.3)');
    rr(g, -84, -17, 16, 7, 3, '#cfd5dc'); rr(g, 68, -17, 16, 7, 3, '#cfd5dc');   // bumpers
    rr(g, 72, -31, 8, 8, 3, '#fff4c4'); rr(g, -80, -31, 6, 8, 2.5, '#e8473f');     // head and tail lights
    if (kind === 'taxi') { rr(g, -12, -67, 22, 8, 2.5, '#fff7d0'); rect(g, -78, -27, 156, 3, '#2b2f38'); for (var i = -76; i < 76; i += 6) rect(g, i, -27, 3, 3, '#fff7d0'); }
    for (var s = -1; s <= 1; s += 2) {                    // wheels
      circ(g, s * 48, -13, 16, dk); circ(g, s * 48, -13, 13.2, '#262a31'); circ(g, s * 48, -13, 7.6, '#d5dae0'); circ(g, s * 48, -13, 3, '#8c939c');
    }
  }
  /* Everything on the road is drawn at the size of a person at the front of the pavement (SS.W.CHAR_H x 1.1 = 121 units,
     about 1.7 m): a car is about 0.85 of that tall and 2.25 long, a cyclist about as tall as a person, so cars, bikes,
     Mom's car (vehicles.js), the food truck and the people all agree. */
  var CAR_K = 1.62, BIKE_K = 1.1;
  function carSprite(S, col, kind) { return S.sprite(176 * CAR_K, 82 * CAR_K, 88 * CAR_K, 74 * CAR_K, function (g) { g.scale(CAR_K, CAR_K); paintCar(g, col, kind); }, { ink: 3 }); }
  /** a car on the road at (x, y), heading right (dir 1) or left, on its contact shadow */
  function putCar(ctx, im, x, y, dir, env) { contact(ctx, x, y + 2, 262, env); if (dir < 0) putFlip(ctx, im, x, y, 1); else put(ctx, im, x, y, 1); }
  /** head-lamp beams and a tail-light glow for a car at x (wheels on y), heading dir */
  function carLights(ctx, x, y, dir, a) {
    if (a <= 0.01) return;
    ctx.globalCompositeOperation = 'lighter';
    var K = CAR_K;
    glow(ctx, '#fff1bf', x + dir * 118 * K, y - 20 * K, 62 * K, a * 0.5, 17 * K);
    glow(ctx, '#fff6d6', x + dir * 78 * K, y - 27 * K, 13 * K, a * 0.9);
    glow(ctx, '#ff5a4a', x - dir * 79 * K, y - 27 * K, 10 * K, a * 0.7);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  /* ---- little bits of life shared by several places ---- */
  function flock(ctx, va, vb, env, seed, yTop, yBot, cnt, col) {
    var fade = (1 - LT.night / 0.55) * (1 - LT.wet * 1.6), span = vb - va + 240, i, x, y, f, s, t = env.reduced ? 3.3 : env.t;
    if (fade <= 0.02) return;
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.globalAlpha = min(1, fade) * 0.75;
    ctx.beginPath();
    for (i = 0; i < cnt; i++) {
      x = va - 120 + (((H(seed, i + 50) * span + t * (12 + H(seed, i) * 14) * (H(seed, i + 70) < 0.5 ? 1 : -1)) % span) + span) % span;
      y = lerp(yTop, yBot, H(seed, i + 90)) + sin(t * 0.6 + i * 1.7) * 6;
      f = sin(t * (6 + H(seed, i + 9) * 3) + i * 2) * 3; s = 4.5 + H(seed, i + 3) * 3;
      ctx.moveTo(x - s, y - f); ctx.quadraticCurveTo(x - s * 0.45, y - f * 0.3 - 1.6, x, y); ctx.quadraticCurveTo(x + s * 0.45, y - f * 0.3 - 1.6, x + s, y - f);
    }
    ctx.stroke(); ctx.globalAlpha = 1; ctx.lineCap = 'butt';
  }
  /** butterflies drifting about on a fine day, away from the line; n of them between y and y - span */
  function butterflies(ctx, va, vb, env, n, y0, span, seed) {
    var day = clamp(1 - LT.night / 0.5, 0, 1) * (1 - LT.wet), t = env.reduced ? 4 : env.t, k, x, y, u;
    if (day <= 0.02) return;
    for (k = 0; k < (env.reduced ? min(n, 3) : n); k++) {
      x = va + H(k, seed) * (vb - va) + sin(t * 0.6 + k * 1.3) * 36 + sin(t * 1.7 + k * 3) * 9;
      if (calmAt(x)) continue;
      y = y0 - H(k, seed + 1) * span + sin(t * 1.1 + k * 2) * 12; u = env.reduced ? 0.8 : abs(sin(t * 13 + k * 2));
      ctx.globalAlpha = day; ctx.fillStyle = lit(['#ff9f43', '#ffffff', '#7fc8ff', '#ffe066'][k % 4]);
      ctx.beginPath(); ctx.ellipse(x - 2.4 * u, y - 1, 2.8 * u + 0.3, 3.2, -0.3, 0, TAU); ctx.ellipse(x + 2.4 * u, y - 1, 2.8 * u + 0.3, 3.2, 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = lit('#3a3340'); ctx.fillRect(x - 0.4, y - 3, 0.8, 5);
    }
    ctx.globalAlpha = 1;
  }
  function smoke(ctx, x, y, env, seed, scale) {
    var k, u, a = 0.5 * (1 - LT.night * 0.55) * (1 - SS.smooth((LT.wet - 0.2) / 0.3)), n = env.reduced ? 3 : 6, t = env.reduced ? 2 : env.t;
    if (a <= 0.01) return;
    for (k = 0; k < n; k++) {
      u = (t * 0.11 + k / n + H(seed, 1)) % 1;
      puff(ctx, x + (env.wind || 0) * u * u * 60 + sin(u * 7 + k) * 3, y - u * 54 * scale, (4 + u * 13) * scale, a * (1 - u) * min(1, u * 6));
    }
    ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ borrowed between places */
  function calmAt(x) { return x > 190 && x < 770; }      // behind the stand and the line: keep it quiet
  var BLOOMS = ['#ff6f7d', '#ffd24a', '#ff9ac1', '#ffffff', '#c58cff', '#ff8f4a'];

  function paintLamp(g, kind) {                           // base at 0,0; lantern at (18, -139)
    var c = kind === 'city' ? '#2e3440' : kind === 'beach' ? '#2f6f7a' : '#2f4a3c';
    rr(g, -4.5, -8, 9, 8, 1.5, c); rect(g, -2.2, -132, 4.4, 126, c); rect(g, -0.4, -132, 1.2, 126, 'rgba(255,255,255,.18)');
    rr(g, -3.4, -74, 6.8, 3, 1, c);
    g.strokeStyle = c; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -130); g.quadraticCurveTo(0, -152, 18, -152); g.stroke(); g.lineCap = 'butt';
    poly(g, [10, -150, 26, -150, 23, -146, 13, -146], c);
    poly(g, [12.5, -146, 23.5, -146, 21.5, -133, 14.5, -133], '#f4edd2'); rect(g, 13.5, -133, 9, 2, c); rect(g, 17.4, -146, 1.2, 13, 'rgba(0,0,0,.25)');
  }
  /** a lamp's light at night: the lantern's glow, a soft cone down to a pool on the ground, and on a wet night its streak in the pavement */
  function lampGlow(ctx, x, y, a, py) {
    if (a <= 0.01) return;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, '#ffb347', x, y, 70, a * 0.5); glow(ctx, '#ffe2a0', x, y, 15, a);
    if (py) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, -1);                    // the cone hangs down from the lantern: the sprite's source end is its bottom
      ctx.globalAlpha = a * 0.2; ctx.drawImage(beamSpr('#ffcf85'), -70, (y - py) * 1.04, 140, (py - y) * 1.04);
      ctx.restore();
      pool(ctx, '#ffb04a', x, py, 120, a * 0.16, 26);
      if (LT.wet > 0.05) glow(ctx, '#ffd08a', x, py + 34, 10, a * LT.wet * 0.8, 62);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  /** something tall standing on wet pavement: its own picture upside down under its foot, squashed and faint */
  function wetTwin(ctx, im, x, y) {
    if (LT.wet <= 0.05) return;
    ctx.save(); ctx.translate(x, y + 2); ctx.scale(1, -0.5); ctx.globalAlpha = 0.3 * LT.wet;
    blit(ctx, im, -im.ax, -im.ay, im.w, im.h);
    ctx.restore(); ctx.globalAlpha = 1;
  }
  /** a row of lamps along the back of the walkway, one every `gap` from x0 */
  function lampRow(S, lamp, x0, gap) {
    onGround(S, function (S, a, b) { for (var i = floor((a - x0) / gap) - 1; x0 + i * gap < b + 200; i++) S.wash(x0 + i * gap + 18, 30, 165, 38, '#ffb04a', 0.85, 0.3); });
    S.fn(1, function (ctx, va, vb) { for (var i = floor((va - x0) / gap) - 1, x; x0 + i * gap < vb + 100; i++) { x = x0 + i * gap; cast(ctx, lamp, x, 3, 1); wetTwin(ctx, lamp, x, 3); put(ctx, lamp, x, 3, 1); } });
    S.lightFn(1, function (ctx, va, vb) {
      var a = clamp((LT.night - 0.3) * 6, 0, 1), i;
      if (a > 0.01) for (i = floor((va - x0 - 170) / gap); x0 + i * gap < vb + 170; i++) lampGlow(ctx, x0 + i * gap + 18, -136, a, 30);
    });
  }

  function treeRow(g, a, b, base, gap, r0, r1, c0, c1, seed) {
    for (var i = floor(a / gap) - 1, x, r; i * gap < b + gap; i++) {
      x = i * gap + H(i, seed) * gap * 0.7; r = lerp(r0, r1, H(i, seed + 1));
      circ(g, x, base - r * 0.8, r, c0); circ(g, x + r * 0.7, base - r * 0.55, r * 0.7, c0); circ(g, x - r * 0.75, base - r * 0.5, r * 0.66, c0);
      circ(g, x - r * 0.25, base - r * 1.05, r * 0.6, c1); circ(g, x + r * 0.55, base - r * 0.8, r * 0.36, c1);
    }
  }

  /** a flag flying from (x, y); it droops when it rains. pennant = pointed end */
  function flag(ctx, x, y, w, h, col, env, seed, pennant) {
    var dir = (env.wind == null ? 0.15 : env.wind) >= 0 ? 1 : -1, droop = LT.wet * 0.8, t = env.reduced ? 1 : env.t, n = 6, i, u;
    var amp = (1 - droop) * (1 + abs(env.wind || 0) * 2.4), len = w * (1 - droop * 0.7);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y);
    for (i = 1; i <= n; i++) { u = i / n; ctx.lineTo(x + dir * u * len, y + u * u * w * droop + sin(t * 6.5 + seed - u * 5) * amp * u); }
    for (i = n; i >= 0; i--) { u = i / n; ctx.lineTo(x + dir * u * len, y + (pennant ? h * (1 - u * 0.5) + (i === n ? -h * 0.5 : 0) : h) + u * u * w * droop + sin(t * 6.5 + seed - u * 5 + 0.5) * amp * u); }
    ctx.closePath(); ctx.fill();
  }

  var beamCache = {};
  function beamSpr(hex) {                                 // a soft cone of light, source at the bottom middle
    var c = beamCache[hex], g, k, gr;
    if (c) return c;
    c = mk(96, 256); g = c.getContext('2d');
    gr = g.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, rgba(hex, 0.34)); gr.addColorStop(0.45, rgba(hex, 0.13)); gr.addColorStop(1, rgba(hex, 0));
    g.fillStyle = gr;
    for (k = 0; k < 5; k++) { g.beginPath(); g.moveTo(45, 256); g.lineTo(51, 256); g.lineTo(96 - k * 8, 0); g.lineTo(k * 8, 0); g.closePath(); g.fill(); }
    return (beamCache[hex] = c);
  }

  /* ------------------------------------------------------------------ into the shared kit */
  var add = { rect: rect, rr: rr, poly: poly, circ: circ, ell: ell, seg: seg, vgrad: vgrad, hgrad: hgrad,
    speckle: speckle, ridgeY: ridgeY, ridge: ridge, ridgeTop: ridgeTop, LEAF: LEAF, hazePal: hazePal, crown: crown,
    paintLeafy: paintLeafy, treeSprite: treeSprite, bush: bush, tuft: tuft, flowers: flowers, hedge: hedge,
    pickets: pickets, win: win, paintCar: paintCar, CAR_K: CAR_K, BIKE_K: BIKE_K, carSprite: carSprite,
    putCar: putCar, carLights: carLights, flock: flock, butterflies: butterflies, smoke: smoke, calmAt: calmAt,
    BLOOMS: BLOOMS, paintLamp: paintLamp, lampGlow: lampGlow, wetTwin: wetTwin, lampRow: lampRow, treeRow: treeRow,
    flag: flag, beamSpr: beamSpr };
  for (var name in add) K[name] = add[name];
})();
