/* Squeeze Street — loc-downtown.js: Downtown Plaza, one of the five places behind the stand.
 * js/backdrops.js is the engine (how a place is built from strips, sprites and passes is described at its top) and
 * js/backdrops-kit.js the shared painters; both are borrowed by name from SS.Backdrops.kit just below.
 * Coordinates inside painters: x = world x, y = 0 on the back edge of the walkway, negative is up.
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, hash = SS.hash, clamp = SS.clamp, lerp = SS.lerp;
  var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  var floor = Math.floor, ceil = Math.ceil, round = Math.round, min = Math.min, max = Math.max;
  var CX = W.STAND_X, WALK = W.SIDEWALK_H;
  var K = SS.Backdrops.kit;
  // from the engine (js/backdrops.js)
  var FONT = K.FONT, NODASH = K.NODASH, H = K.H, mixHex = K.mixHex, LT = K.LT, lit = K.lit, glow = K.glow,
    puff = K.puff, put = K.put, cast = K.cast;
  // shared painters (js/backdrops-kit.js)
  var rect = K.rect, rr = K.rr, poly = K.poly, circ = K.circ, ell = K.ell, seg = K.seg, vgrad = K.vgrad,
    hgrad = K.hgrad, speckle = K.speckle, ridgeY = K.ridgeY, LEAF = K.LEAF, hazePal = K.hazePal, crown = K.crown,
    flowers = K.flowers, hedge = K.hedge, win = K.win, carSprite = K.carSprite, putCar = K.putCar,
    carLights = K.carLights, flock = K.flock, smoke = K.smoke, calmAt = K.calmAt, BLOOMS = K.BLOOMS,
    paintLamp = K.paintLamp, wetTwin = K.wetTwin, lampRow = K.lampRow;

  /* ================================================================== DOWNTOWN PLAZA */
  var DPITCH = 170, DOFF = -70, DGAP = 2040, FOUNT = 436, HZ = '#c6d3e0';
  var CITY_WALLS = ['#c98a6e', '#e3cfa6', '#9fb0c2', '#efe6d2', '#b9c7a8', '#b79bb0', '#d9a77e'];
  var SHOPFRONT = ['#2f5d50', '#2b3f66', '#7a2f3a', '#33363f', '#1f6f78', '#8a5a2b'];
  var AWN = [['#e2574c', '#fff6e6'], ['#2f7f8a', '#fff6e6'], ['#f0b445', '#fff6e6'], ['#3f5a9a', '#fff6e6'], ['#5f9e55', '#fff6e6'], ['#d76a9a', '#fff6e6']];
  var SHOPS = ['BAKERY', 'BOOKS', 'CAFE', 'FLORIST', 'RECORDS', 'GELATO', 'TOYS', 'DELI'];
  var GOODS = ['#e2574c', '#f0b445', '#4fb7d8', '#8cd16a', '#d76a9a', '#fff6e6', '#7a5cc0'];
  var SIGN_FONT = '800 11px ' + FONT, DASH = [3, 4], SIGNAL = ['#ff5346', '#ffc13d', '#52e07c'];
  var GLASS = [{ g: ['#5f9fd6', '#86bfe6', '#b9def0'], side: 'rgba(16,44,90,.22)', v: 'rgba(255,255,255,.3)', hz: 'rgba(24,56,104,.2)', sh: 'rgba(255,255,255,.17)' },
    { g: ['#4fa5a8', '#79c6c0', '#b6e4d6'], side: 'rgba(10,60,70,.22)', v: 'rgba(255,255,255,.26)', hz: 'rgba(255,255,255,.3)', sh: 'rgba(255,255,255,.15)' },
    { g: ['#7886cc', '#9fb0e2', '#cfdcf3'], side: 'rgba(30,30,100,.2)', v: 'rgba(255,255,255,.3)', hz: 'rgba(40,44,120,.18)', sh: 'rgba(255,255,255,.18)' }];
  var GLASS_WARM = { g: ['#ff8f6b', '#ffb37a', '#ffdca4'], side: 'rgba(120,40,70,.2)', v: 'rgba(255,246,220,.32)', hz: 'rgba(150,60,50,.18)', sh: 'rgba(255,250,228,.34)' };

  /** most signs burn steadily; a few have a tube that stutters */
  function neonFlicker(B, t, i, env) { return env.reduced || H(B.sd, 31) > 0.3 ? 1 : (sin(t * 23 + i) > 0.86 || sin(t * 3.1 + i) > 0.97 ? 0.45 : 1); }
  /** the plaza opens up behind the stand: three lots in every twelve are left empty */
  function dGap(i) { var m = ((i % 12) + 12) % 12; return m >= 2 && m <= 4; }
  function dShop(i) {
    var sd = i * 37 + 11, x0 = DOFF + i * DPITCH;
    return { sd: sd, x0: x0, x1: x0 + DPITCH, kind: (((i * 3 + 1) % 8) + 8) % 8, h: 178 + floor(H(sd, 1) * 4) * 30,
      calm: calmAt(x0 + 30) || calmAt(x0 + DPITCH - 30), door: x0 + [16, DPITCH / 2 - 15, DPITCH - 46][floor(H(sd, 6) * 3)],
      awn: H(sd, 7) < 0.78, neon: ['#ff8ac2', '#8eeaff', '#ffe27a', '#a8ffb8'][floor(H(sd, 8) * 4)] };
  }
  function dTower(i) {
    var sd = i * 29 + 7, x = i * 150 + H(sd, 1) * 56, m = 0.5 + 0.5 * ridgeY(x, 91, 1300);
    var k = H(sd, 4);
    return { sd: sd, x: x, w: 66 + H(sd, 2) * 50, h: min(468, 200 + (0.4 + 0.6 * H(sd, 3)) * (130 + m * 200)), st: k < 0.44 ? 0 : k < 0.72 ? 2 : 1, skip: H(sd, 5) < 0.14 };
  }

  /** one tower of the middle skyline. `warm` repaints only its glass, in sunset colours, for the reflection overlay */
  function tower(g, S, T, warm) {
    var x = T.x, w = T.w, h = T.h, sd = T.sd, top = -h, y, k, f, c;
    if (T.st === 1) {                                     // stone, stepped crown, a spire
      if (warm) return;
      var c0 = ['#cbc3d3', '#d9cdb9', '#bcc6d4'][floor(H(sd, 6) * 3)], c1 = mixHex(c0, '#5a5f80', 0.3), s1 = w * 0.14, s2 = w * 0.3;
      g.fillStyle = vgrad(g, top, 0, c0, mixHex(c0, '#e6edf2', 0.45));
      g.fillRect(x, top + 44, w, h - 32); g.fillRect(x + s1, top + 20, w - s1 * 2, 30); g.fillRect(x + s2, top, w - s2 * 2, 24);
      rect(g, x + w * 0.78, top + 44, w * 0.22, h - 32, 'rgba(40,40,80,.1)'); rect(g, x, top + 44, 1.6, h - 32, 'rgba(255,255,255,.3)');
      poly(g, [x + s2 + 2, top, x + w / 2, top - 26, x + w - s2 - 2, top], c1); rect(g, x + w / 2 - 0.7, top - 46, 1.4, 22, c1);
      rect(g, x - 1, top + 43, w + 2, 2.4, mixHex(c0, '#ffffff', 0.45)); rect(g, x + s1 - 1, top + 19, w - s1 * 2 + 2, 2, mixHex(c0, '#ffffff', 0.45));
      rect(g, x + w / 2 - 5, top + 6, 10, 12, '#7d93b4'); S.light(x + w / 2 - 5, top + 6, 10, 12, { thr: 0.3, c: '#ffe2a1', g: 22 });
      for (y = top + 52, f = 0; y < -26; y += 12, f++) for (k = x + 6, c = 0; k < x + w - 9; k += 10, c++) {
        rect(g, k, y, 5, 7.4, '#7d93b4');
        if (H(sd, f * 31 + c + 600) < 0.34) S.light(k, y, 5, 7.4, { thr: 0.24 + H(sd, f * 17 + c + 900) * 0.6, c: H(sd, f * 13 + c + 1200) < 0.25 ? '#d6e6ff' : '#ffd98f', k: 0.85 });
      }
      return;
    }
    var pal = warm ? GLASS_WARM : GLASS[T.st === 2 ? 1 : H(sd, 8) < 0.45 ? 2 : 0], slant = T.st === 2 ? 30 : 0;
    g.save(); g.beginPath();
    g.moveTo(x, 12); g.lineTo(x, top + slant); g.lineTo(x + w, top); g.lineTo(x + w, 12); g.closePath();
    g.fillStyle = vgrad(g, top, 0, pal.g[0], pal.g[1], pal.g[2]); g.fill(); g.clip();
    g.fillStyle = pal.sh;                                 // clouds in the glass, and a long diagonal sheen
    for (k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x + H(sd, 20 + k) * w, top + 34 + H(sd, 30 + k) * h * 0.5, 28 + H(sd, 40 + k) * 30, 8 + H(sd, 50 + k) * 8, 0, 0, TAU); g.fill(); }
    poly(g, [x - 10, top + h * 0.5, x + w * 0.5, top - 4, x + w * 0.8, top - 4, x - 10, top + h * 0.82]); g.fill();
    g.fillStyle = pal.side; g.fillRect(x + w * 0.76, top - 4, w * 0.24 + 1, h + 20);
    g.fillStyle = pal.hz; for (y = top + 8; y < 10; y += 11) g.fillRect(x, y, w, slant ? 3.2 : 1);
    g.fillStyle = pal.v; for (k = x + 8; k < x + w - 2; k += slant ? 16 : 8) g.fillRect(k, top - 4, 0.9, h + 20);
    g.restore();
    if (warm) return;
    poly(g, [x, 12, x, top + slant, x + 1.8, top + slant - (slant ? 1 : 0), x + 1.8, 12], 'rgba(255,255,255,.4)');
    if (slant) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, top + slant); g.lineTo(x + w, top); g.stroke(); rect(g, x + w - 1.2, top - 30, 1.2, 30, '#8aa5b5'); }
    else {
      rect(g, x - 1.5, top - 3, w + 3, 4, '#93a9bf'); rect(g, x + w * 0.2, top - 15, w * 0.38, 12, '#7c93ab'); rect(g, x + w * 0.2, top - 15, w * 0.38, 2, '#a9bccd');
      rect(g, x + w * 0.7, top - 34, 1.2, 31, '#7c93ab'); rect(g, x + w * 0.7 - 3, top - 26, 7.2, 1, '#7c93ab');
    }
    for (f = 0, y = top + slant + 8; y < -30; y += 11, f++) {    // office floors left on at night
      if (H(sd, 100 + f) < 0.3) continue;
      var sx = x + 2 + H(sd, 200 + f) * w * 0.45, sw = min(w * (0.16 + H(sd, 300 + f) * 0.5), x + w - 2 - sx);
      S.light(sx, y + 2.4, sw, 6.6, { thr: 0.22 + H(sd, 400 + f) * 0.55, c: H(sd, 500 + f) < 0.3 ? '#d6e6ff' : '#ffdc9a', k: 0.7 });
      if (sx - x > w * 0.26 && H(sd, 550 + f) < 0.5) S.light(x + 2, y + 2.4, (sx - x) * 0.6, 6.6, { thr: 0.25 + H(sd, 450 + f) * 0.55, c: '#ffdc9a', k: 0.6 });
    }
  }

  function waterTank(g, x, y, sc, c) {                    // the rooftop kind, feet on y
    var dk = mixHex(c, '#2a2030', 0.3);
    g.strokeStyle = dk; g.lineWidth = 1.2 * sc; g.beginPath(); g.moveTo(x - 7 * sc, y); g.lineTo(x - 5 * sc, y - 10 * sc); g.moveTo(x + 7 * sc, y); g.lineTo(x + 5 * sc, y - 10 * sc); g.moveTo(x - 6 * sc, y - 2 * sc); g.lineTo(x + 5.6 * sc, y - 8 * sc); g.stroke();
    g.fillStyle = hgrad(g, x - 9 * sc, x + 9 * sc, mixHex(c, '#ffffff', 0.15), c, dk); g.fillRect(x - 9 * sc, y - 28 * sc, 18 * sc, 19 * sc);
    rect(g, x - 9 * sc, y - 22 * sc, 18 * sc, 0.9 * sc, 'rgba(0,0,0,.2)'); rect(g, x - 9 * sc, y - 15 * sc, 18 * sc, 0.9 * sc, 'rgba(0,0,0,.2)');
    poly(g, [x - 10.5 * sc, y - 28 * sc, x, y - 38 * sc, x + 10.5 * sc, y - 28 * sc], dk);
  }

  function shopDisplay(g, kind, xa, xb, sd) {
    var n = floor((xb - xa - 6) / 13), k, x, c;
    rect(g, xa, -31, xb - xa, 1.8, 'rgba(60,40,30,.45)'); rect(g, xa, -17, xb - xa, 5, 'rgba(60,40,30,.22)');
    for (k = 0; k < n; k++) {
      x = xa + 5 + k * 13 + (xb - xa - 6 - n * 13) / 2; c = GOODS[floor(H(sd, k + 70) * 7)];
      if (kind === 0) { ell(g, x + 5, -35, 5.4, 3.6, '#d9a05a'); ell(g, x + 4.4, -36.2, 3.4, 1.3, '#f0cc92'); if (k % 3 === 1) { rect(g, x + 1, -27, 8, 8, '#fff6e6'); rect(g, x + 1, -27, 8, 2.4, '#f0a6b8'); circ(g, x + 5, -28.4, 1.2, '#e2574c'); } }
      else if (kind === 1) { rect(g, x, -45 + (k % 3), 3.2, 14 - (k % 3), c); rect(g, x + 3.8, -43, 3, 12, GOODS[(k + 3) % 7]); rect(g, x + 7.4, -46, 3.4, 15, GOODS[(k + 5) % 7]); rect(g, x + 1, -22, 9, 2, GOODS[(k + 1) % 7]); rect(g, x + 2, -24, 8, 2, GOODS[(k + 4) % 7]); }
      else if (kind === 2) { seg(g, x + 5, -70, x + 5, -58, 'rgba(40,30,30,.6)', 0.7); g.fillStyle = '#f0b445'; g.beginPath(); g.arc(x + 5, -55, 4.4, PI, TAU); g.fill(); rr(g, x + 2, -37, 6, 6, 1.2, '#fff6e6'); g.strokeStyle = '#fff6e6'; g.lineWidth = 0.9; g.beginPath(); g.arc(x + 8.4, -34.4, 1.8, -1.2, 1.2); g.stroke(); }
      else if (kind === 3) { poly(g, [x + 2, -31, x + 8, -31, x + 7, -24, x + 3, -24], '#b9744e'); flowers(g, x, -30, 10, sd + k, BLOOMS, 5); g.fillStyle = '#5fa24a'; g.beginPath(); g.ellipse(x + 5, -33, 5, 2.6, 0, 0, TAU); g.fill(); flowers(g, x, -31, 10, sd + k + 40, BLOOMS, 4); }
      else if (kind === 4) { circ(g, x + 5, -39, 6.2, '#22252c'); circ(g, x + 5, -39, 4.2, '#2f333c'); circ(g, x + 5, -39, 2.2, c); circ(g, x + 5, -39, 0.6, '#22252c'); rect(g, x + 1, -27, 8.6, 9, GOODS[(k + 2) % 7]); circ(g, x + 5.3, -22.5, 2.6, 'rgba(20,20,30,.6)'); }
      else if (kind === 5) { poly(g, [x + 2, -38, x + 8, -38, x + 5, -31], '#d9a05a'); circ(g, x + 5, -40, 3.6, c); circ(g, x + 4, -41, 1.1, 'rgba(255,255,255,.5)'); rr(g, x + 1.4, -27, 7.6, 8, 1.4, GOODS[(k + 2) % 7]); }
      else if (kind === 6) { if (k % 3 === 0) { circ(g, x + 5, -36, 4.6, '#b9814e'); circ(g, x + 5, -42, 3.4, '#b9814e'); circ(g, x + 2.4, -45, 1.4, '#b9814e'); circ(g, x + 7.6, -45, 1.4, '#b9814e'); } else if (k % 3 === 1) { circ(g, x + 5, -36.6, 5, c); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); g.arc(x + 5, -36.6, 5, 0.4, 2.2); g.stroke(); } else { rect(g, x + 1, -39, 7, 7, c); rect(g, x + 4, -45, 6, 6, GOODS[(k + 3) % 7]); } rect(g, x + 1.4, -26, 8, 7, GOODS[(k + 1) % 7]); }
      else { seg(g, x + 5, -70, x + 5, -62, 'rgba(40,30,30,.6)', 0.7); ell(g, x + 5, -55, 2.5, 7, k % 2 ? '#b4563f' : '#c96f52'); ell(g, x + 5, -34, 5.2, 2.8, '#f0c75e'); rect(g, x - 0.2, -34, 10.4, 2.6, '#f0c75e'); ell(g, x + 5, -31.4, 5.2, 2.8, '#e2b24a'); }
    }
  }

  function shop(g, S, i) {
    var B = dShop(i), sd = B.sd, x0 = B.x0, x1 = B.x1, w = DPITCH, h = B.h, calm = B.calm, k, r, c, y, wx;
    var wall = CITY_WALLS[(((i * 5 + 2) % 7) + 7) % 7], front = SHOPFRONT[(((i * 2 + 1) % 6) + 6) % 6], aw = AWN[(((i * 5 + 3) % 6) + 6) % 6];
    if (calm) { wall = mixHex(wall, '#e9e4dc', 0.35); front = mixHex(front, wall, 0.3); }
    var trim = mixHex(wall, '#ffffff', 0.6), dk = mixHex(wall, '#2a2438', 0.3), fdk = mixHex(front, '#10121c', 0.3), flt = mixHex(front, '#ffffff', 0.22);
    rect(g, x0 + 4, -3, w + 14, 5, 'rgba(40,40,70,.16)');
    g.fillStyle = vgrad(g, -h, -90, mixHex(wall, '#ffffff', 0.12), wall); g.fillRect(x0, -h, w, h - 90);
    if (i % 3 !== 1) {                                    // brick
      g.fillStyle = 'rgba(70,30,30,.075)'; for (y = -h + 5; y < -94; y += 5) g.fillRect(x0, y, w, 0.8);
      g.fillStyle = 'rgba(255,255,255,.06)'; for (k = 0; k < 40; k++) g.fillRect(x0 + H(sd, k + 100) * (w - 10), -h + 5 + floor(H(sd, k + 150) * (h - 104) / 5) * 5 + 0.8, 9, 4.2);
    } else { g.fillStyle = 'rgba(255,255,255,.07)'; for (k = 0; k < 3; k++) g.fillRect(x0 + (k + 1) * w / 4 - 0.6, -h, 1.2, h - 94); }
    rect(g, x1 - 3.4, -h, 3.4, h - 92, 'rgba(0,0,0,.1)'); rect(g, x0, -h, 2, h - 92, 'rgba(255,255,255,.16)');

    var rows = floor((h - 104) / 42), cols = H(sd, 2) < 0.4 ? 4 : 3, ww = cols === 3 ? 26 : 20, gx = (w - cols * ww) / (cols + 1);
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
      wx = x0 + gx + c * (ww + gx); y = -h + 18 + r * 42;
      rect(g, wx - 3.4, y - 6.4, ww + 6.8, 3.2, trim); rect(g, wx - 3.4, y - 3.2, ww + 6.8, 1, 'rgba(0,0,0,.1)');
      win(g, S, wx, y, ww, 28, { trim: trim, curt: H(sd, r * 7 + c + 20) < 0.4, glow: 26, box: !calm && r === rows - 1 && H(sd, c + 60) < 0.35 ? '#8a5a3c' : null });
    }
    rect(g, x0 - 3, -h - 7, w + 6, 8, trim); rect(g, x0 - 3, -h + 1, w + 6, 2.6, 'rgba(0,0,0,.15)');                 // cornice
    g.fillStyle = dk; for (k = x0 + 2; k < x1 - 4; k += 7) g.fillRect(k, -h - 1.6, 3.4, 2.6);
    rect(g, x0 - 3, -h - 7, w + 6, 1.6, 'rgba(255,255,255,.5)');
    if (H(sd, 3) < 0.4 && !calm) waterTank(g, x0 + 40 + H(sd, 4) * 80, -h - 7, 1.25, '#9a6f55');
    else if (H(sd, 3) < 0.75) { wx = x0 + 30 + H(sd, 4) * 90; rect(g, wx, -h - 21, 30, 14, mixHex(wall, '#70788a', 0.5)); rect(g, wx, -h - 21, 30, 2, 'rgba(255,255,255,.3)'); rect(g, wx + 20, -h - 30, 4, 9, '#70788a'); }

    // the shop
    g.fillStyle = vgrad(g, -96, 0, flt, front, front); g.fillRect(x0, -96, w, 96);
    rect(g, x0, -98, w, 3.4, flt); rect(g, x0, -94.6, w, 1.4, 'rgba(0,0,0,.18)');
    rect(g, x0, -96, 5, 96, fdk); rect(g, x1 - 5, -96, 5, 96, fdk); rect(g, x0, -96, 1.4, 96, 'rgba(255,255,255,.14)');
    rr(g, x0 + 9, -91, w - 18, 17, 2.5, fdk); rect(g, x0 + 9, -75.4, w - 18, 1.2, 'rgba(255,255,255,.14)');
    g.font = SIGN_FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    try { g.letterSpacing = '2.5px'; } catch (e) { /* older browsers: no tracking */ }
    g.fillStyle = calm ? mixHex('#fff3d6', front, 0.25) : '#fff3d6'; g.fillText(SHOPS[B.kind], x0 + w / 2 + 1.2, -82);
    try { g.letterSpacing = '0px'; } catch (e2) { /* same */ }
    var door = B.door, panes = [[x0 + 9, door - 4], [door + 34, x1 - 9]], p, xa, xb;
    rect(g, x0 + 5, -12, w - 10, 12, fdk); rect(g, x0 + 5, -12, w - 10, 1.4, 'rgba(255,255,255,.14)');
    for (p = 0; p < 2; p++) {
      xa = panes[p][0]; xb = panes[p][1]; if (xb - xa < 16) continue;
      g.fillStyle = vgrad(g, -70, -14, '#bfdbe6', '#8fb4c8'); g.fillRect(xa, -70, xb - xa, 56);
      g.save(); g.beginPath(); g.rect(xa, -70, xb - xa, 56); g.clip();
      rect(g, xa, -70, xb - xa, 56, 'rgba(60,50,60,.22)');
      shopDisplay(g, B.kind, xa, xb, sd);
      g.fillStyle = 'rgba(255,255,255,.2)'; poly(g, [xa, -30, xa + 30, -70, xa + 46, -70, xa, -10]); g.fill();
      g.restore();
      S.light(xa, B.awn ? -44.5 : -70, xb - xa, B.awn ? 30.5 : 56, { thr: 0.2 + H(sd, 9) * 0.12, c: '#ffd98a', k: 0.55, g: 0 });
      rect(g, xa - 1.6, -71.6, xb - xa + 3.2, 1.6, flt); rect(g, xa - 1.6, -14, xb - xa + 3.2, 2, flt);
      if (xb - xa > 60) rect(g, (xa + xb) / 2 - 0.8, -70, 1.6, 56, flt);
    }
    S.light(x0 + w / 2 - 1, -36, 2, 2, { thr: 0.22, k: 0.01, g: 100, gc: '#ffb95e' });
    rect(g, door - 2, -72, 34, 72, fdk);                                                                            // door
    g.fillStyle = vgrad(g, -68, -4, mixHex(front, '#ffffff', 0.1), front); g.fillRect(door + 1, -69, 28, 66);
    g.fillStyle = vgrad(g, -64, -24, '#bfdbe6', '#8fb4c8'); g.fillRect(door + 5, -64, 20, 38);
    g.fillStyle = 'rgba(255,255,255,.22)'; poly(g, [door + 5, -40, door + 19, -64, door + 25, -64, door + 5, -30]); g.fill();
    S.light(door + 5, -64, 20, 38, { thr: 0.24, c: '#ffe2a6', k: 0.55 });
    rect(g, door + 24, -22, 2, 9, '#f2cf62'); rect(g, door + 5, -20, 20, 14, 'rgba(0,0,0,.12)');
    rect(g, door - 3, -2.4, 36, 2.4, '#d9d3c7');
    if (B.awn) {
      var n = 10, tw = (w - 26) / n, bw = (w - 8) / n, ay0 = -74, ay1 = -53;
      rect(g, x0 + 6, ay1 + 1, w - 12, 9, 'rgba(20,24,50,.2)');
      for (k = 0; k < n; k++) {
        g.fillStyle = calm ? mixHex(aw[k % 2], wall, 0.3) : aw[k % 2];
        g.beginPath(); g.moveTo(x0 + 13 + k * tw, ay0); g.lineTo(x0 + 13 + (k + 1) * tw + 0.3, ay0); g.lineTo(x0 + 4 + (k + 1) * bw + 0.3, ay1); g.lineTo(x0 + 4 + k * bw, ay1); g.closePath(); g.fill();
        g.beginPath(); g.arc(x0 + 4 + (k + 0.5) * bw, ay1 - 0.2, bw / 2, 0, PI); g.fill();
      }
      g.fillStyle = vgrad(g, ay0, ay1 + 8, 'rgba(255,255,255,.2)', 'rgba(255,255,255,0)', 'rgba(20,20,60,.16)'); poly(g, [x0 + 13, ay0, x1 - 13, ay0, x1 - 4, ay1, x1 - 4, ay1 + 8, x0 + 4, ay1 + 8, x0 + 4, ay1]); g.fill();
      rect(g, x0 + 4, ay1 - 0.6, w - 8, 1.1, 'rgba(0,0,0,.14)');
    } else if (!calm) {                                   // a hanging sign instead
      rect(g, x0 + 10, -122, 20, 1.6, '#33363f'); rect(g, x0 + 14, -121, 0.9, 6, '#33363f'); rect(g, x0 + 25, -121, 0.9, 6, '#33363f');
      rr(g, x0 + 10, -115, 20, 16, 3, aw[0]); circ(g, x0 + 20, -107, 5, '#fff6e6'); circ(g, x0 + 20, -107, 2.6, aw[0]);
    }
  }

  function paintFountain(g, x) {
    var y = -22, st = function (a, b) { return hgrad(g, a, b, '#cfc8bb', '#f1ece2', '#bdb6a9'); };
    ell(g, x + 8, y + 18, 74, 6, 'rgba(60,60,90,.14)');
    g.fillStyle = st(x - 62, x + 62); g.fillRect(x - 62, y, 124, 11); g.beginPath(); g.ellipse(x, y + 11, 62, 10, 0, 0, PI); g.fill();
    g.fillStyle = 'rgba(0,0,0,.08)'; g.beginPath(); g.ellipse(x, y + 11, 62, 10, 0, 0, PI); g.ellipse(x, y + 8, 62, 10, 0, PI, 0, true); g.fill();
    ell(g, x, y, 62, 10, '#f6f2e9'); g.fillStyle = vgrad(g, y - 8, y + 8, '#a8dcec', '#6fbfdc'); ell(g, x, y + 0.8, 56, 7.8); g.fill();
    g.fillStyle = st(x - 9, x + 9); g.fillRect(x - 6, y - 60, 12, 60); rr(g, x - 11, y - 9, 22, 9, 2.5); g.fill(); rr(g, x - 9, y - 34, 18, 4, 2); g.fill();
    g.fillStyle = st(x - 36, x + 36); g.beginPath(); g.moveTo(x - 36, y - 60); g.quadraticCurveTo(x - 26, y - 45, x, y - 44); g.quadraticCurveTo(x + 26, y - 45, x + 36, y - 60); g.closePath(); g.fill();
    ell(g, x, y - 60, 36, 5.4, '#f6f2e9'); ell(g, x, y - 59.6, 31, 3.8, '#8fd0e6');
    g.fillStyle = st(x - 5, x + 5); g.fillRect(x - 3.6, y - 92, 7.2, 32);
    g.fillStyle = st(x - 18, x + 18); g.beginPath(); g.moveTo(x - 18, y - 92); g.quadraticCurveTo(x - 12, y - 83, x, y - 82.6); g.quadraticCurveTo(x + 12, y - 83, x + 18, y - 92); g.closePath(); g.fill();
    ell(g, x, y - 92, 18, 3, '#f6f2e9'); ell(g, x, y - 91.8, 14.6, 2, '#8fd0e6');
    g.fillStyle = st(x - 3, x + 3); g.fillRect(x - 1.8, y - 104, 3.6, 12); circ(g, x, y - 105.4, 2.8, '#e9e3d7');
  }

  function bistro(g, x) {
    var k, c = '#39424d';
    ell(g, x, 1, 30, 2.6, 'rgba(40,40,70,.16)');
    rect(g, x - 0.9, -25, 1.8, 25, c); ell(g, x, -0.6, 6, 1.4, c); ell(g, x, -25.4, 12, 2.8, '#f4efe6'); rect(g, x - 12, -25.4, 24, 1.6, '#f4efe6'); ell(g, x, -23.8, 12, 2.8, '#d9d3c7');
    ell(g, x, -26, 12, 2.8, '#fbf8f2'); rr(g, x - 5, -32, 4.6, 5.6, 1, '#fff6e6'); rr(g, x + 2, -31, 4, 4.6, 1, '#e2574c');
    g.strokeStyle = c; g.lineWidth = 1.5; g.lineCap = 'round';
    for (k = -1; k <= 1; k += 2) {
      g.beginPath(); g.moveTo(x + k * 17, 0); g.lineTo(x + k * 18, -15); g.lineTo(x + k * 26, -15); g.lineTo(x + k * 27, 0); g.moveTo(x + k * 26, -15); g.lineTo(x + k * 28, -34); g.stroke();
      g.beginPath(); g.arc(x + k * 28, -30, 4.6, k < 0 ? PI * 0.5 : -PI * 0.5, k < 0 ? PI * 1.5 : PI * 0.5); g.stroke();
      rr(g, x + k * 22 - 5.4, -17, 10.8, 2.6, 1.2, '#2f7f8a');
    }
    g.lineCap = 'butt';
  }
  function topiary(g, x, seed) {
    poly(g, [x - 7, -13, x + 7, -13, x + 5.4, 0, x - 5.4, 0], '#b9744e'); rect(g, x - 8, -15, 16, 3, '#c9855c'); rect(g, x - 0.9, -24, 1.8, 10, '#7a5a3c');
    crown(g, x, -33, 11, 12, seed, LEAF.hedge);
  }

  function pavePlaza(g, a, b, S) {
    var i, j, x, k, y, r, B, rows = [7, 22, 40, 62, 83], tw, off, px;
    for (i = floor((a - DOFF) / DPITCH) - 1; DOFF + i * DPITCH < b + DPITCH; i++) if (!dGap(i)) S.wash(DOFF + i * DPITCH + DPITCH / 2, 14, 96, 22, '#ffc070', 0.6, 0.22);   // light from the shop windows
    // back edge: planters behind the stand and the line, bollards by the fountain, cafe tables and pots by the shops
    for (j = floor(a / DGAP) - 1; j * DGAP < b + 200; j++) {
      x = j * DGAP + 270;
      for (k = 0; k < 3; k++) {
        px = x + 10 + k * 122;
        hedge(g, px + 3, px + 107, -11, 20, j * 9 + k + 60, LEAF.hedge, true);
        g.fillStyle = vgrad(g, -14, 0, '#efe9dd', '#d2cbbd'); g.fillRect(px, -13, 110, 13); rect(g, px - 1.6, -15.4, 113.2, 3.4, '#f7f3ea'); rect(g, px - 1.6, -12, 113.2, 1, 'rgba(0,0,0,.1)');
        rect(g, px, -1.6, 110, 1.6, 'rgba(60,60,80,.16)');
      }
      for (k = 0; k < 5; k++) {
        px = x + 390 + k * 29;
        if (k < 4) { g.strokeStyle = '#6b7280'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(px, -15); g.quadraticCurveTo(px + 14.5, -8, px + 29, -15); g.stroke(); }
        rr(g, px - 2.8, -17, 5.6, 17, 2.4, '#3a4050'); rect(g, px - 2.8, -13, 5.6, 1.6, '#f0b445'); circ(g, px, -17.6, 3.2, '#4a5164'); rect(g, px - 1.6, -17, 1, 15, 'rgba(255,255,255,.2)');
      }
    }
    for (i = floor((a - DOFF) / DPITCH) - 1; DOFF + i * DPITCH < b + DPITCH; i++) {
      if (dGap(i)) continue;
      B = dShop(i); if (B.calm) continue;
      if (B.door - 9 > B.x0 + 14) topiary(g, B.door - 9, i + 5);       // a pot either side of the door, but none crowding the next shop's
      if (B.door + 41 < B.x1 - 14) topiary(g, B.door + 41, i + 6);
      if (B.kind === 0 || B.kind === 2 || B.kind === 5) bistro(g, B.door > B.x0 + 60 ? B.x0 + 38 : B.x1 - 46);
      else if (B.kind === 1 || B.kind === 4) { x = B.door > B.x0 + 60 ? B.x0 + 30 : B.x1 - 34; rr(g, x - 8, -27, 16, 24, 2, '#2b6fb0'); rect(g, x - 6, -24, 12, 8, '#dfeaf2'); rect(g, x - 6, -3, 2, 3, '#22252c'); rect(g, x + 4, -3, 2, 3, '#22252c'); rect(g, x - 8, -27, 16, 1.4, 'rgba(255,255,255,.3)'); }
    }
    // plaza pavers: a brick band at the back and the front, stone slabs between, wider toward us
    g.fillStyle = vgrad(g, 0, WALK, '#d2cbc0', '#dfd9ce', '#e6e1d6', '#e9e4da'); g.fillRect(a, 0, b - a, WALK);
    for (r = 0; r < 4; r++) {
      y = rows[r]; tw = 44 + r * 10; off = (r % 2) * tw / 2 + r * 7; var hh = rows[r + 1] - y;
      for (i = floor((a - off) / tw) - 1; i * tw + off < b; i++) {
        x = i * tw + off; k = H(i, 500 + r);
        if (k < 0.28) rect(g, x, y, tw, hh, 'rgba(110,104,128,.075)'); else if (k > 0.8) rect(g, x, y, tw, hh, 'rgba(255,255,255,.2)');
        rect(g, x, y, 1, hh, 'rgba(110,104,96,.3)'); rect(g, x + 1, y, 0.8, hh, 'rgba(255,255,255,.3)');
      }
      rect(g, a, y, b - a, 1, 'rgba(110,104,96,.3)'); rect(g, a, y + 1, b - a, 0.8, 'rgba(255,255,255,.3)');
    }
    for (r = 0; r < 2; r++) {
      y = r ? 83 : 0; rect(g, a, y, b - a, 7, r ? '#cfa58e' : '#c59a84');
      for (i = floor(a / 13) - 1; i * 13 < b; i++) { if (H(i, 520 + r) < 0.3) rect(g, i * 13, y, 13, 7, 'rgba(255,255,255,.14)'); rect(g, i * 13, y, 0.9, 7, 'rgba(110,70,50,.4)'); }
      rect(g, a, y + 7, b - a, 0.9, 'rgba(110,70,50,.35)');
    }
    g.fillStyle = vgrad(g, 0, 11, 'rgba(50,50,80,.3)', 'rgba(50,50,80,0)'); g.fillRect(a, 0, b - a, 11);
    speckle(g, a, b, 2, WALK - 2, 13, 3, 'rgba(120,112,104,.2)', 5, 1.2);
    speckle(g, a, b, 2, WALK - 2, 17, 2, 'rgba(255,255,255,.32)', 9, 1.1);
    for (j = floor(a / DGAP) - 1; j * DGAP < b + 200; j++) {     // a compass rose set into the paving, out of the way
      x = j * DGAP + 870;
      g.save(); g.translate(x, 46); g.scale(1, 0.36); g.globalAlpha = 0.55;
      circ(g, 0, 0, 30, '#c59a84'); circ(g, 0, 0, 26, '#e6e1d6'); g.fillStyle = '#b98a72';
      for (k = 0; k < 8; k++) { g.beginPath(); g.moveTo(cos(k * PI / 4) * (k % 2 ? 15 : 25), sin(k * PI / 4) * (k % 2 ? 15 : 25)); g.lineTo(cos(k * PI / 4 + 0.36) * 6, sin(k * PI / 4 + 0.36) * 6); g.lineTo(cos(k * PI / 4 - 0.36) * 6, sin(k * PI / 4 - 0.36) * 6); g.fill(); }
      g.restore(); g.globalAlpha = 1;
    }
    // granite curb, then the avenue
    rect(g, a, WALK, b - a, 5, '#f1efea'); g.fillStyle = vgrad(g, WALK + 5, WALK + 14, '#b7b4ae', '#93908b'); g.fillRect(a, WALK + 5, b - a, 9);
    for (i = floor(a / 120); i * 120 < b; i++) rect(g, i * 120, WALK, 1, 14, 'rgba(80,78,74,.35)');
    g.fillStyle = vgrad(g, WALK + 14, 300, '#565b68', '#4a4f5b', '#3f444f'); g.fillRect(a, WALK + 14, b - a, 300 - WALK - 14);
    g.fillStyle = vgrad(g, WALK + 14, WALK + 23, 'rgba(16,18,30,.42)', 'rgba(16,18,30,0)'); g.fillRect(a, WALK + 14, b - a, 9);
    speckle(g, a, b, WALK + 16, 298, 10, 5, 'rgba(255,255,255,.08)', 21, 1.3);
    speckle(g, a, b, WALK + 16, 298, 13, 4, 'rgba(12,14,22,.18)', 25, 1.6);
    for (i = floor(a / 96) - 1; i * 96 < b; i++) { rr(g, i * 96 + 10, 209, 52, 5, 1.5, '#e9e6dc'); rect(g, i * 96 + 10, 212.6, 52, 1.4, 'rgba(0,0,0,.12)'); }
    for (j = floor(a / DGAP) - 1; j * DGAP < b + 300; j++) {
      x = j * DGAP + 836;                                 // zebra crossing
      rect(g, x - 16, WALK + 14, 150, 300, 'rgba(70,74,86,.5)');
      for (k = 0; k < 6; k++) { rect(g, x + k * 21, WALK + 19, 12.5, 300, '#eceae2'); rect(g, x + k * 21 + 9.5, WALK + 19, 3, 300, 'rgba(0,0,0,.07)'); }
      x = j * DGAP + 62; ell(g, x, 148, 25, 7.6, '#333843'); ell(g, x, 147.2, 22, 6.3, '#525966');                  // the manhole that steams
      g.strokeStyle = 'rgba(16,18,26,.45)'; g.lineWidth = 0.8; for (k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x - 18, 147.2 + k * 2); g.lineTo(x + 18, 147.2 + k * 2); g.stroke(); }
      x = j * DGAP + 520; rr(g, x, WALK + 6.6, 30, 5.6, 1.5, '#2a2d36');
    }
  }

  function paintSignal(g) {                               // foot at 0,0
    var c = '#2e3440', k;
    rr(g, -5, -9, 10, 9, 1.6, c); rect(g, -2.4, -150, 4.8, 142, c); rect(g, -0.6, -150, 1.2, 142, 'rgba(255,255,255,.18)');
    rr(g, -9.5, -196, 19, 48, 4, '#22262f'); rr(g, -8, -194.5, 16, 45, 3, '#343a47');
    for (k = 0; k < 3; k++) { circ(g, 0, -186 + k * 14, 5.4, '#15181e'); g.fillStyle = '#22262f'; g.beginPath(); g.arc(0, -186 + k * 14, 6.6, PI * 1.08, PI * 1.92); g.lineTo(0, -188 + k * 14); g.fill(); }
    rr(g, -14, -98, 11, 15, 2, '#22262f'); rect(g, -12, -96, 7, 11, '#15181e');
  }

  function downtown(S) {
    S.frontCol = '#3f444f'; S.puddles = [[16, 80, 170], [122, 190, 230]]; S.gutter = WALK + 15;
    var hi = S.dpr > 1.5 ? 0.62 : 0.9;
    var lamp = S.sprite(40, 162, 8, 160, function (g) { paintLamp(g, 'city'); }, { ink: 2 });
    var signal = S.sprite(34, 204, 20, 200, paintSignal, { ink: 2 });
    var cars = [carSprite(S, '#f2c230', 'taxi'), carSprite(S, '#f2c230', 'taxi'), carSprite(S, '#d9dde3', 'car'), carSprite(S, '#3f5a9a', 'car'), carSprite(S, '#c64a43', 'car'), carSprite(S, '#2f3440', 'van'), carSprite(S, '#f4f1ea', 'van')];

    S.strip({ name: 'far skyline', p: 0.16, top: 400, bot: 12, res: 0.5, rk: 0.3, paint: function (g, a, b, S) {
      var i, x, w, h, k, y, row, c0, c1, m;
      for (row = 0; row < 2; row++) {
        c0 = row ? '#93aecd' : '#afc4dc'; c1 = row ? '#c3d3e4' : '#d2deeb';
        for (i = floor(a / 44) - 2; i * 44 < b + 60; i++) {
          if (H(i, 607 + row) < 0.2) continue;
          m = 0.5 + 0.5 * ridgeY(i * 44, 95 + row, 1000 + row * 300);
          x = i * 44 + H(i, 601 + row) * 24; w = 24 + H(i, 603 + row) * 30; h = (row ? 70 : 110) + (0.3 + 0.7 * H(i, 605 + row)) * (60 + m * (row ? 150 : 200));
          g.fillStyle = vgrad(g, -h, 0, c0, c1); g.fillRect(x, -h, w, h + 12);
          k = H(i, 609 + row);
          if (k < 0.25) { g.fillRect(x + w * 0.25, -h - 12, w * 0.5, 12); g.fillRect(x + w / 2 - 0.6, -h - 30, 1.2, 18); }
          else if (k < 0.45) poly(g, [x, -h + 0.5, x + w, -h + 0.5, x + w, -h - 14], c0);
          else if (k < 0.6) rect(g, x + w * 0.1, -h - 5, w * 0.8, 5.5, c0);
          rect(g, x + w * 0.72, -h, w * 0.28, h + 12, 'rgba(40,70,120,.08)');
          g.fillStyle = 'rgba(255,255,255,.17)'; for (y = -h + 6; y < -20; y += 9) g.fillRect(x + 2, y, w - 4, 1.2);
          for (k = 0; k < 9; k++) if (H(i, 620 + k + row * 20) < 0.6) S.light(x + 3 + H(i, 640 + k + row * 20) * (w - 8), -h + 8 + H(i, 660 + k + row * 20) * (h - 40), 2.4, 3, { thr: 0.2 + H(i, 680 + k + row * 20) * 0.6, k: 0.8 });
        }
      }
      g.fillStyle = vgrad(g, -110, 12, 'rgba(222,232,242,0)', 'rgba(222,232,242,.7)'); g.fillRect(a, -110, b - a, 122);
    } });

    S.fn(0.16, function (ctx, va, vb, env, S, view) {     // a plane crossing high over the city now and then, drawing a line of vapour
      var T = 44, n = floor(env.t / T), u = (env.t - n * T) / 24, dir = n % 2 ? -1 : 1, span = vb - va + 420, a = (1 - LT.wet * 2) * (1 - 0.8 * SS.smooth((LT.cloud - 0.4) / 0.4)), x, y, k, len;
      if (env.reduced || u >= 1 || a <= 0.02) return;
      x = dir > 0 ? va - 210 + u * span : vb + 210 - u * span; y = -view.groundY / view.scale * (0.7 + 0.16 * H(n, 991)) - u * 26; len = min(300, u * span);
      ctx.strokeStyle = lit('#ffffff', 0.6); ctx.lineCap = 'round';
      for (k = 0; k < 8; k++) {                           // the trail widens and thins behind it
        ctx.globalAlpha = a * 0.55 * (1 - k / 8) * (1 - LT.night * 0.7); ctx.lineWidth = 1.2 + k * 0.55;
        ctx.beginPath(); ctx.moveTo(x - dir * (7 + k * len / 8), y + k * 3.25 * 26 / span * len / 8); ctx.lineTo(x - dir * (7 + (k + 1) * len / 8), y + (k + 1) * 3.25 * 26 / span * len / 8); ctx.stroke();
      }
      ctx.lineCap = 'butt'; ctx.globalAlpha = a; ctx.fillStyle = lit('#f4f7fb');
      ctx.beginPath(); ctx.ellipse(x, y, 9, 1.9, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + dir * 1, y); ctx.lineTo(x - dir * 5, y + 6.4); ctx.lineTo(x - dir * 2.4, y + 6.4); ctx.lineTo(x + dir * 4.4, y); ctx.fill();   // near wing
      ctx.beginPath(); ctx.moveTo(x - dir * 6.4, y); ctx.lineTo(x - dir * 10.4, y - 4.6); ctx.lineTo(x - dir * 8.4, y - 4.6); ctx.lineTo(x - dir * 4, y); ctx.fill();   // tail fin
      ctx.fillStyle = lit('#c9d2de'); ctx.beginPath(); ctx.moveTo(x + dir * 2, y - 0.6); ctx.lineTo(x - dir * 1.6, y - 4); ctx.lineTo(x, y - 4); ctx.lineTo(x + dir * 4.4, y - 0.6); ctx.fill();   // far wing
      if (LT.night > 0.3 && sin(env.t * 6) > 0.2) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ff5a4a', x - dir * 9, y - 4.6, 7, a); ctx.globalCompositeOperation = 'source-over'; }
      ctx.globalAlpha = 1;
    });

    var towers = { name: 'towers', p: 0.42, top: 474, bot: 12, res: hi, rk: 0.6, paint: function (g, a, b, S) {
      for (var i = floor(a / 150) - 2, T; i * 150 < b + 160; i++) { T = dTower(i); if (!T.skip) tower(g, S, T, false); }
      g.fillStyle = vgrad(g, -100, 12, 'rgba(216,228,240,0)', 'rgba(216,228,240,.62)'); g.fillRect(a, -100, b - a, 112);
    } };
    S.strip(towers);
    var warm = S.strip({ name: 'sunset glass', hidden: true, p: 0.42, top: 474, bot: 12, res: hi * 0.75, paint: function (g, a, b, S) {
      for (var i = floor(a / 150) - 2, T; i * 150 < b + 160; i++) { T = dTower(i); if (!T.skip) tower(g, S, T, true); }
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = vgrad(g, -120, 12, 'rgba(0,0,0,0)', 'rgba(0,0,0,.85)'); g.fillRect(a, -120, b - a, 132);
      g.globalCompositeOperation = 'source-over';
    } });
    S.fn(0.42, function (ctx, va, vb, env) {              // the sunset in the glass, roof steam, beacons, pigeons wheeling
      var im = warm.im, w = env.weather || {}, a = LT.warm * (1 - LT.night * 0.8) * (1 - (w.cloud || 0) * 0.75) * 0.85, i, T, t = env.reduced ? 1 : env.t, bl;
      if (im && a > 0.02) { ctx.globalAlpha = min(1, a); ctx.drawImage(im.c, warm.a, -warm.top, im.c.width / im.ppu, im.c.height / im.ppu); ctx.globalAlpha = 1; }
      bl = clamp((LT.night - 0.25) * 4, 0, 1);
      for (i = floor(va / 150) - 2; i * 150 < vb + 160; i++) {
        T = dTower(i); if (T.skip) continue;
        if (T.st === 0 && H(T.sd, 70) < 0.5) smoke(ctx, T.x + T.w * 0.3, -T.h - 15, env, i, 1.5);
        if (bl > 0.02 && T.h > 300) {
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, '#ff4a3a', T.st === 1 ? T.x + T.w / 2 : T.x + T.w * (T.st === 2 ? 1 : 0.7), -T.h - (T.st === 1 ? 46 : T.st === 2 ? 30 : 34), 9, bl * (env.reduced ? 0.7 : 0.25 + 0.75 * max(0, sin(t * 2.2 + i * 1.7))));
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        }
      }
      flock(ctx, va, vb, env, 27, -350, -250, 7, lit('#56607a'));
    });

    S.strip({ name: 'avenue', p: 0.7, top: 350, bot: 8, res: 0.8, rk: 0.5, glint: true, paint: function (g, a, b, S) {
      var i, x, w = 125, h, c, k, y, r, wx;
      for (i = floor(a / 124) - 1; i * 124 < b + 124; i++) {
        x = i * 124; h = 150 + floor(H(i, 701) * 5) * 22; c = mixHex(CITY_WALLS[(((i * 3 + 2) % 7) + 7) % 7], HZ, 0.52);
        g.fillStyle = vgrad(g, -h, 0, c, mixHex(c, HZ, 0.4)); g.fillRect(x, -h, w, h + 8);
        rect(g, x + w - 4, -h, 3, h, 'rgba(40,50,90,.07)'); rect(g, x - 1, -h - 4, w + 1, 5, mixHex(c, '#ffffff', 0.45)); rect(g, x - 1, -h + 1, w + 1, 1.6, 'rgba(40,50,90,.1)');
        for (r = 0, y = -h + 13; y < -70; y += 26, r++) for (k = 0; k < 4; k++) {
          wx = x + 13 + k * 28; rect(g, wx - 1.4, y - 1.4, 16.8, 18.8, mixHex(c, '#ffffff', 0.4)); rect(g, wx, y, 14, 16, mixHex('#7f9bb8', HZ, 0.4)); rect(g, wx, y, 14, 5, 'rgba(255,255,255,.16)');
          if (H(i, r * 5 + k + 710) < 0.6 && y < -106 && abs(((wx + 7 - 352) % DGAP + DGAP * 1.5) % DGAP - DGAP / 2) > 34) S.light(wx, y, 14, 16, { thr: 0.28 + H(i, r * 5 + k + 760) * 0.45, k: 0.7 });
        }
        rect(g, x, -58, w, 66, mixHex(mixHex(c, '#56607a', 0.3), HZ, 0.2)); rect(g, x + 9, -44, w - 19, 34, mixHex('#a3bccf', HZ, 0.35));
        poly(g, [x + 7, -59, x + w - 8, -59, x + w - 4, -45, x + 3, -45], mixHex(AWN[((i % 6) + 6) % 6][0], HZ, 0.55));
        if (H(i, 703) < 0.3) waterTank(g, x + 30 + H(i, 704) * 60, -h - 4, 0.9, mixHex('#9a6f55', HZ, 0.5));
        else if (H(i, 703) < 0.6) rect(g, x + 20 + H(i, 704) * 60, -h - 14, 26, 10, mixHex(c, '#56607a', 0.2));
      }
      for (i = floor(a / DGAP) - 1; i * DGAP < b + 200; i++) {    // the old clock tower
        x = i * DGAP + 352; c = '#ddd5c8'; var c2 = mixHex('#5f8f9a', HZ, 0.35);
        g.fillStyle = hgrad(g, x - 24, x + 24, '#e6dfd3', c, '#cdc5b9'); g.fillRect(x - 22, -292, 44, 300); g.fillRect(x - 26, -214, 52, 5); g.fillRect(x - 26, -296, 52, 6);
        rect(g, x - 26, -209, 52, 1.6, 'rgba(60,60,90,.12)'); rect(g, x - 26, -290, 52, 1.6, 'rgba(60,60,90,.12)');
        for (k = -1; k <= 1; k += 2) { rect(g, x + k * 9 - 4, -196, 8, 30, mixHex('#8fa6bd', HZ, 0.3)); g.fillStyle = mixHex('#8fa6bd', HZ, 0.3); g.beginPath(); g.arc(x + k * 9, -196, 4, PI, TAU); g.fill(); S.light(x + k * 9 - 4, -196, 8, 30, { thr: 0.5, k: 0.6 }); }
        circ(g, x, -252, 19, '#c9c0b2'); circ(g, x, -252, 16.5, '#fbf8f0');
        g.fillStyle = '#56607a'; for (k = 0; k < 12; k++) g.fillRect(x + cos(k * PI / 6) * 14 - 0.7, -252 + sin(k * PI / 6) * 14 - 0.7, 1.4, 1.4);
        seg(g, x, -252, x - 5.5, -259, '#3a4050', 1.8); seg(g, x, -252, x + 9.5, -257.5, '#3a4050', 1.2); circ(g, x, -252, 1.5, '#3a4050');
        poly(g, [x - 27, -296, x + 27, -296, x + 6, -334, x - 6, -334], c2); poly(g, [x - 27, -296, x - 6, -334, x, -334, x - 9, -296], 'rgba(255,255,255,.18)');
        rect(g, x - 0.8, -350, 1.6, 17, '#8a93a0'); circ(g, x, -351, 2.2, '#e9c46a');
      }
      for (i = floor(a / 92) - 1; i * 92 < b + 92; i++) {           // plane trees along the far side of the plaza
        x = i * 92 + H(i, 721) * 30; rect(g, x - 1.6, -44, 3.2, 44, mixHex('#8a6a52', HZ, 0.4));
        crown(g, x, -62, 27, 25, i + 730, hazePal(i % 3 ? LEAF.deep : LEAF.fresh, HZ, 0.42));
      }
      g.fillStyle = vgrad(g, -46, 8, 'rgba(226,232,238,0)', 'rgba(226,232,238,.6)'); g.fillRect(a, -46, b - a, 54);
    } });
    S.fn(0.7, function (ctx, va, vb) {                    // the clock face lights up
      var a = clamp((LT.night - 0.25) * 4, 0, 1), i, x;
      if (a < 0.02) return;
      for (i = floor(va / DGAP) - 1; i * DGAP < vb + 200; i++) {
        x = i * DGAP + 352; if (x < va - 60 || x > vb + 60) continue;
        ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#fff0c2'; ctx.beginPath(); ctx.arc(x, -252, 16.5, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffd98f', x, -252, 46, a * 0.5); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
    });

    S.strip({ name: 'shops', p: 1, top: 322, bot: 2, glint: true, paint: function (g, a, b, S) {
      var i, j, x, k;
      for (j = floor(a / DGAP) - 1; j * DGAP < b + 200; j++) {     // the open plaza and its fountain
        x = j * DGAP + 270;
        g.fillStyle = vgrad(g, -50, 2, '#dcd6c8', '#e9e4d8', '#e2dccf'); g.fillRect(x - 2, -50, 514, 52);
        g.fillStyle = 'rgba(120,112,104,.16)'; for (k = 0; k < 4; k++) g.fillRect(x - 2, -44 + k * k * 3.4, 514, 0.8);
        for (k = 0; k <= 12; k++) { g.beginPath(); g.moveTo(lerp(x + 255, x + k * 42.5, 0.82), -50); g.lineTo(lerp(x + 255, x + k * 42.5, 0.82) + 0.8, -50); g.lineTo(x + k * 42.5 + 1, 2); g.lineTo(x + k * 42.5, 2); g.fill(); }
        g.fillStyle = vgrad(g, -50, -38, 'rgba(226,232,238,.7)', 'rgba(226,232,238,0)'); g.fillRect(x - 2, -50, 514, 12);
        paintFountain(g, x + FOUNT);
      }
      for (i = floor((a - DOFF) / DPITCH) - 1; DOFF + i * DPITCH < b + DPITCH; i++) if (!dGap(i)) shop(g, S, i);
    } });

    S.fn(1, function (ctx, va, vb, env) {                 // neon names, the fountain playing, pigeons on its rim
      var t = env.reduced ? 2 : env.t, na = clamp((LT.night - 0.26) * 5, 0, 1), i, j, B, k, x, y, u, fl;
      if (na > 0.02) {
        ctx.font = SIGN_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        try { ctx.letterSpacing = '2.5px'; } catch (e) { /* no tracking */ }
        for (i = floor((va - DOFF) / DPITCH) - 1; DOFF + i * DPITCH < vb + DPITCH; i++) {
          if (dGap(i)) continue;
          B = dShop(i); fl = neonFlicker(B, t, i, env);
          ctx.globalAlpha = na * fl * (B.calm ? 0.7 : 1); ctx.fillStyle = B.neon; ctx.fillText(SHOPS[B.kind], B.x0 + DPITCH / 2 + 1.2, -82);
        }
        try { ctx.letterSpacing = '0px'; } catch (e2) { /* same */ }
        ctx.globalAlpha = 1;
      }
      for (j = floor(va / DGAP) - 1; j * DGAP < vb + 200; j++) {
        x = j * DGAP + 270 + FOUNT; y = -22;
        if (x < va - 90 || x > vb + 90) continue;
        if (na > 0.02) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#7fe0ff', x, y - 2, 78, na * 0.5, 15); glow(ctx, '#bff2ff', x, y - 62, 44, na * 0.4, 14); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
        ctx.strokeStyle = lit('#ffffff', 0.25); ctx.lineCap = 'round';
        ctx.setLineDash(DASH); ctx.lineDashOffset = -t * 38;
        ctx.globalAlpha = 0.8; ctx.lineWidth = 1.5; ctx.beginPath();                                                 // water spilling bowl to bowl
        for (k = -4; k <= 4; k++) { ctx.moveTo(x + k * 7.4, y - 59); ctx.quadraticCurveTo(x + k * 8.6, y - 44, x + k * 9.4, y - 0.5 + abs(k) * -0.4); }
        ctx.stroke();
        ctx.lineWidth = 1.1; ctx.beginPath();
        for (k = -3; k <= 3; k++) { ctx.moveTo(x + k * 4.6, y - 91.4); ctx.quadraticCurveTo(x + k * 5.6, y - 82, x + k * 6.2, y - 60.4); }
        ctx.stroke();
        ctx.setLineDash(NODASH); ctx.lineDashOffset = 0;
        ctx.globalAlpha = 0.9; ctx.lineWidth = 1.6; ctx.beginPath();                                                 // the jet on top
        for (k = -1; k <= 1; k++) { u = 15 + sin(t * 5 + k * 2) * 2.4; ctx.moveTo(x, y - 106); ctx.quadraticCurveTo(x + k * 3.5, y - 106 - u * 1.5, x + k * 9, y - 93); }
        ctx.stroke(); ctx.lineCap = 'butt';
        ctx.lineWidth = 0.8;                                                                                         // ripples and sparkle in the pool
        for (k = 0; k < 3; k++) { u = env.reduced ? 0.3 + k * 0.25 : (t * 0.5 + k / 3) % 1; ctx.globalAlpha = (1 - u) * 0.7; ctx.beginPath(); ctx.ellipse(x, y + 0.8, 14 + u * 40, 2 + u * 5.4, 0, 0, TAU); ctx.stroke(); }
        ctx.fillStyle = lit('#ffffff', 0.25);
        for (k = 0; k < 8; k++) { u = env.reduced ? 0.6 : sin(t * (2 + H(k, 771)) + k * 2.1); if (u > 0) { ctx.globalAlpha = u * 0.8; ctx.fillRect(x - 48 + H(k, 772) * 96, y - 4 + H(k, 773) * 9, 4 + H(k, 774) * 5, 0.9); } }
        ctx.globalAlpha = 1;
        puff(ctx, x, y - 2, 16, 0.3); puff(ctx, x - 22, y - 1, 9, 0.22); puff(ctx, x + 24, y - 1, 9, 0.22); ctx.globalAlpha = 1;
        if (LT.wet < 0.34) for (k = 0; k < 3; k++) {                                                                 // pigeons
          var px = x + [-52, 44, 57][k], py = y + [3.5, 5, 2.5][k], dir = k ? -1 : 1, bob = env.reduced ? 0 : max(0, sin(t * (2.6 + k * 0.7) + k * 2)) * 2.2;
          ctx.globalAlpha = clamp((0.34 - LT.wet) * 7, 0, 1);
          ctx.fillStyle = lit(k === 1 ? '#8b93a6' : '#6f7a90'); ctx.beginPath(); ctx.ellipse(px, py - 4, 5, 3.1, dir * -0.2, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(px - dir * 4, py - 5); ctx.lineTo(px - dir * 9, py - 2.6); ctx.lineTo(px - dir * 3.4, py - 2.4); ctx.fill();
          ctx.fillStyle = lit('#56607a'); ctx.beginPath(); ctx.arc(px + dir * 4, py - 7.6 + bob, 2.2, 0, TAU); ctx.fill();
          ctx.fillStyle = lit('#7fb89a'); ctx.fillRect(px + dir * 2.4 - 1, py - 6 + bob * 0.6, 2.4, 1.4);
          ctx.fillStyle = lit('#f0a85a'); ctx.fillRect(px + dir * 5.8 - (dir < 0 ? 1.6 : 0), py - 7.6 + bob, 1.6, 0.9);
          ctx.fillStyle = lit('#d9806a'); ctx.fillRect(px - 0.8, py - 1.2, 0.7, 1.6); ctx.fillRect(px + 0.8, py - 1.2, 0.7, 1.6);
        }
      }
    });

    S.lightFn(1, function (ctx, va, vb, env) {            // the neon names' glow, and the fountain's
      var t = env.reduced ? 2 : env.t, na = clamp((LT.night - 0.26) * 5, 0, 1), i, B, fl, x;
      if (na <= 0.02) return;
      ctx.globalCompositeOperation = 'lighter';
      for (i = floor((va - DOFF) / DPITCH) - 1; DOFF + i * DPITCH < vb + DPITCH; i++) {
        if (dGap(i)) continue;
        B = dShop(i); fl = neonFlicker(B, t, i, env);
        glow(ctx, B.neon, B.x0 + DPITCH / 2, -82, 56, na * fl * (B.calm ? 0.16 : 0.3), 18);
      }
      for (i = floor(va / DGAP) - 1; i * DGAP < vb + 200; i++) { x = i * DGAP + 270 + FOUNT; if (x > va - 90 && x < vb + 90) glow(ctx, '#7fe0ff', x, -30, 74, na * 0.28, 40); }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    });

    S.strip({ name: 'plaza', p: 1, top: 52, bot: 300, ground: true, rk: 0.25, paint: pavePlaza });

    lampRow(S, lamp, DOFF + DPITCH, DPITCH * 4);          // on the seams between shops, so no lamp stands in front of a shop's name
    function signalNow(env, i) { var ph = ((env.reduced ? 0 : env.t) + i * 3) % 15; return ph < 6.5 ? 2 : ph < 8 ? 1 : 0; }   // green, amber, red
    S.fn(1, function (ctx, va, vb, env) {                 // the traffic signal
      for (var i = floor(va / DGAP) - 1, x, k; i * DGAP < vb + 200; i++) {
        x = i * DGAP + 962; if (x < va - 40 || x > vb + 40) continue;
        cast(ctx, signal, x, 3, 1); wetTwin(ctx, signal, x, 3); put(ctx, signal, x, 3, 1); k = signalNow(env, i);
        ctx.fillStyle = SIGNAL[k]; ctx.beginPath(); ctx.arc(x, -183 + k * 14, 4.6, 0, TAU); ctx.fill();
        ctx.fillStyle = k === 0 ? SIGNAL[2] : SIGNAL[0]; ctx.fillRect(x - 11, -93 + (k === 0 ? 5.5 : 0), 5, 5);
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, SIGNAL[k], x, -183 + k * 14, 15, 0.5 * (1 - LT.night));       // by day; the night's glow is in the light pass
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
    });
    S.lightFn(1, function (ctx, va, vb, env) {            // the signal's colour glowing in the dark
      ctx.globalCompositeOperation = 'lighter';
      for (var i = floor(va / DGAP) - 1, x, k; i * DGAP < vb + 200; i++) {
        x = i * DGAP + 962; if (x < va - 40 || x > vb + 40) continue;
        k = signalNow(env, i); glow(ctx, SIGNAL[k], x, -183 + k * 14, 27, 0.9 * LT.night);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    });

    S.fn(1, function (ctx, va, vb, env) {                 // FRONT: steam off a manhole, traffic both ways
      var t = env.t, na = clamp((LT.night - 0.25) * 5, 0, 1), j, k, u, x, n, im, tt;
      for (j = floor(va / DGAP) - 1; j * DGAP < vb + 200; j++) { x = j * DGAP + 62; if (x > va - 60 && x < vb + 60) smoke(ctx, x, 144, env, j + 5, 1.05); }
      if (env.reduced) {                                  // nothing sweeping past: a cab waits at the kerb instead
        for (j = floor(va / DGAP) - 1; j * DGAP < vb + 200; j++) { x = j * DGAP + 150; if (x > va - 150 && x < vb + 150) { putCar(ctx, cars[0], x, 172, 1, env); carLights(ctx, x, 172, 1, na * 0.6); } }
        return;
      }
      for (k = 0; k < 4; k++) {                           // two streams a lane; a lane shares one speed so nobody overtakes
        var near = k > 1, T = near ? 8.4 : 7, dur = near ? 3.0 : 3.5;
        tt = t + [0, 3.1, 1.3, 5.2][k]; n = floor(tt / T); u = (tt - n * T) / dur;
        if (u >= 1 || H(n, 950 + k) < 0.12) continue;
        im = cars[floor(H(n, 960 + k) * cars.length)]; x = lerp(va - 190, vb + 190, near ? 1 - u : u);
        putCar(ctx, im, x, near ? 252 : 174, near ? -1 : 1, env); carLights(ctx, x, near ? 252 : 174, near ? -1 : 1, na * clamp(min(u, 1 - u) * 14, 0, 1));
      }
    }, true);
  }

  SS.Backdrops.register('downtown', downtown);
})();
