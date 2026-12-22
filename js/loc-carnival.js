/* Squeeze Street — loc-carnival.js: Starlight Carnival, one of the five places behind the stand.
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
  var FONT = K.FONT, H = K.H, mixHex = K.mixHex, LT = K.LT, lit = K.lit, glow = K.glow, PM = K.PM, put = K.put,
    slowDraw = K.slowDraw, contact = K.contact, swayAt = K.swayAt;
  // shared painters (js/backdrops-kit.js)
  var rect = K.rect, rr = K.rr, poly = K.poly, circ = K.circ, ell = K.ell, seg = K.seg, vgrad = K.vgrad,
    hgrad = K.hgrad, speckle = K.speckle, ridge = K.ridge, LEAF = K.LEAF, hazePal = K.hazePal, crown = K.crown,
    tuft = K.tuft, flock = K.flock, calmAt = K.calmAt, treeRow = K.treeRow, flag = K.flag, beamSpr = K.beamSpr;

  /* ================================================================== STARLIGHT CARNIVAL */
  var CPER = 1560, WPER = 3120, WHEEL_X = 530, WHEEL_Y = -252, WHEEL_R = 138, POLE0 = 190, POLE_GAP = 260, POLE_H = 226, CHZ = '#d6d2e6';
  var BAL = ['#ff6f7d', '#ffd24a', '#4fb7d8', '#8cd16a', '#c58cff', '#ff9f43'];
  var BULB = ['#fff3b8', '#ff8a8a', '#fff3b8', '#8ed6ff', '#fff3b8', '#a8f0a0', '#fff3b8', '#ffc46a'];
  var CRED = '#e2574c', CCREAM = '#fff3dc', CGOLD = '#f0b445', CTEAL = '#2f9aa0', CBLUE = '#3f7fb5', CPLUM = '#3a2440';
  var FAIR_FONT = '800 9.5px ' + FONT;

  /** a striped canvas cone: apex (cx, top), eave from cx-hw to cx+hw at y = eave, sides sagging like real canvas */
  function tentRoof(g, cx, top, hw, eave, c1, c2, n) {
    var k, xa, xb, my = (top + eave) / 2 + (eave - top) * 0.2;
    for (k = 0; k < n; k++) {
      xa = cx - hw + 2 * hw * k / n; xb = cx - hw + 2 * hw * (k + 1) / n;
      g.fillStyle = k % 2 ? c2 : c1; g.beginPath(); g.moveTo(cx, top);
      g.quadraticCurveTo(lerp(cx, xa, 0.45), my, xa - 0.2, eave); g.lineTo(xb + 0.2, eave); g.quadraticCurveTo(lerp(cx, xb, 0.45), my, cx, top); g.fill();
    }
    g.fillStyle = hgrad(g, cx - hw, cx + hw, 'rgba(255,255,255,.16)', 'rgba(255,255,255,0)', 'rgba(40,20,70,.1)', 'rgba(40,20,70,.24)');
    g.beginPath(); g.moveTo(cx, top); g.quadraticCurveTo(lerp(cx, cx - hw, 0.45), my, cx - hw, eave); g.lineTo(cx + hw, eave); g.quadraticCurveTo(lerp(cx, cx + hw, 0.45), my, cx, top); g.fill();
  }
  function valance(g, xa, xb, y, d, c1, c2) {             // a scalloped edge hanging from y
    var n = max(1, round((xb - xa) / (d * 2))), w = (xb - xa) / n, k;
    for (k = 0; k < n; k++) { g.fillStyle = k % 2 ? c2 : c1; g.beginPath(); g.rect(xa + k * w, y, w + 0.2, d * 0.5); g.arc(xa + (k + 0.5) * w, y + d * 0.5, w / 2, 0, PI); g.fill(); }
    rect(g, xa, y, xb - xa, 1, 'rgba(0,0,0,.12)');
  }
  function stripes(g, xa, xb, y0, y1, pw, c1, c2) { for (var x = xa, k = 0; x < xb - 0.1; x += pw, k++) rect(g, x, y0, min(pw, xb - x) + 0.2, y1 - y0, k % 2 ? c2 : c1); }
  function bulbRow(g, S, xa, xb, y, gap, thr) {           // painted bulbs that come on at dusk
    for (var x = xa, k = 0; x <= xb + 0.1; x += gap, k++) { circ(g, x, y, 1.7, '#fff6d0'); S.light(x - 1.7, y - 1.7, 3.4, 3.4, { thr: thr + (k % 3) * 0.04, c: '#fffbe0', g: 8, gc: k % 2 ? '#ffcf70' : '#ff9a8a' }); }
  }
  function fairSign(g, x, y, w, h, text, bg, fg) {
    rr(g, x - w / 2 - 1.5, y - 1.5, w + 3, h + 3, 4.5, CGOLD); rr(g, x - w / 2, y, w, h, 3.5, bg);
    g.font = FAIR_FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    try { g.letterSpacing = '1.6px'; } catch (e) { /* no tracking */ }
    g.fillStyle = fg; g.fillText(text, x + 0.8, y + h / 2 + 0.4);
    try { g.letterSpacing = '0px'; } catch (e2) { /* same */ }
  }
  function coasterY(u) {
    var p = (u - 0.22) / 0.13, q = (u - 0.56) / 0.1, r = (u - 0.82) / 0.07;
    return -34 - 176 * Math.exp(-p * p) - 112 * Math.exp(-q * q) - 70 * Math.exp(-r * r);
  }

  function paintWheel(g, R) {                             // hub at 0,0
    var k, a, N = 12;
    g.lineCap = 'round';
    g.strokeStyle = '#c3cbdb'; g.lineWidth = 1.3; g.beginPath();
    for (k = 0; k < N * 2; k++) { a = k * PI / N; g.moveTo(cos(a) * 10, sin(a) * 10); g.lineTo(cos(a) * R * (k % 2 ? 0.9 : 1), sin(a) * R * (k % 2 ? 0.9 : 1)); }
    g.stroke();
    g.lineWidth = 0.9; g.beginPath();                     // lattice between the two rims
    for (k = 0; k < N * 2; k++) { a = k * PI / N; g.moveTo(cos(a) * R * 0.9, sin(a) * R * 0.9); g.lineTo(cos(a + PI / N) * R, sin(a + PI / N) * R); g.moveTo(cos(a) * R, sin(a) * R); g.lineTo(cos(a + PI / N) * R * 0.9, sin(a + PI / N) * R * 0.9); }
    g.stroke();
    g.strokeStyle = '#e6ebf3'; g.lineWidth = 1.7; circ(g, 0, 0, R * 0.9); g.stroke(); g.lineWidth = 1.2; circ(g, 0, 0, R * 0.52); g.stroke(); circ(g, 0, 0, R * 0.26); g.stroke();
    g.strokeStyle = '#ee6a80'; g.lineWidth = 3.6; circ(g, 0, 0, R); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.9; circ(g, 0, 0, R + 1.3); g.stroke();
    for (k = 0; k < 36; k++) { a = k * TAU / 36; circ(g, cos(a) * R, sin(a) * R, 1.8, '#fff6d0'); }
    for (k = 0; k < N; k++) { a = k * TAU / N; circ(g, cos(a) * R * 0.52, sin(a) * R * 0.52, 1.5, '#fff6d0'); }
    circ(g, 0, 0, 16, '#d99a2e'); circ(g, 0, 0, 13.5, CGOLD); circ(g, 0, 0, 10, '#ffd978');
    g.fillStyle = '#fff8e0'; g.beginPath(); for (k = 0; k < 10; k++) { a = k * PI / 5 - PI / 2; g.lineTo(cos(a) * (k % 2 ? 3.6 : 8.4), sin(a) * (k % 2 ? 3.6 : 8.4)); } g.fill();
    g.lineCap = 'butt';
  }
  function gondola(ctx, x, y, col, na) {
    ctx.strokeStyle = lit('#c3cbdb'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 4); ctx.stroke();
    ctx.fillStyle = lit(col);
    ctx.beginPath(); ctx.moveTo(x - 9.4, y + 9.4); ctx.quadraticCurveTo(x, y - 2.4, x + 9.4, y + 9.4); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 7.6, y + 9, 1.3, 6); ctx.fillRect(x + 6.3, y + 9, 1.3, 6);
    if (na > 0.02) { ctx.globalAlpha = na * 0.85; ctx.fillStyle = '#ffe2a1'; ctx.fillRect(x - 6.3, y + 9.4, 12.6, 5); ctx.globalAlpha = 1; ctx.fillStyle = lit(col); }
    ctx.beginPath(); ctx.moveTo(x - 8, y + 14.4); ctx.lineTo(x + 8, y + 14.4); ctx.lineTo(x + 6.6, y + 22); ctx.quadraticCurveTo(x, y + 25, x - 6.6, y + 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.32)'; ctx.fillRect(x - 7.4, y + 15.4, 14.8, 1.5);
    ctx.fillStyle = 'rgba(30,10,50,.16)'; ctx.fillRect(x + 2.6, y + 14.4, 5, 8);
  }

  function paintHorse(g, body, sad) {                     // the pole passes through 0,0; facing right
    var dk = mixHex(body, '#6a5a78', 0.35);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = dk; g.lineWidth = 3; g.beginPath(); g.moveTo(-9, 6); g.lineTo(-15, 12); g.lineTo(-19, 11); g.moveTo(9, 6); g.lineTo(16, 10); g.lineTo(20, 15); g.stroke();
    g.strokeStyle = sad; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-13, 0); g.quadraticCurveTo(-21, -2, -22, 8); g.stroke();
    ell(g, 0, 3, 14, 7.4, body);
    g.fillStyle = body; g.beginPath(); g.moveTo(6, 0); g.quadraticCurveTo(10, -10, 13.6, -16); g.lineTo(19.4, -12.4); g.quadraticCurveTo(15, -4, 13, 6); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(18.4, -13, 6.4, 3.5, 0.55, 0, TAU); g.fill();
    poly(g, [13.4, -16.6, 14.6, -21.4, 16.8, -17], body); circ(g, 18.4, -14.8, 0.85, '#2a2030');
    g.strokeStyle = sad; g.lineWidth = 2.6; g.beginPath(); g.moveTo(12.6, -17); g.quadraticCurveTo(7.6, -11, 7, -2.4); g.stroke();
    g.strokeStyle = body; g.lineWidth = 3.2; g.beginPath(); g.moveTo(-8, 8); g.lineTo(-11, 15.4); g.lineTo(-15.4, 17); g.moveTo(8, 8); g.lineTo(13.4, 12.6); g.lineTo(12, 18.6); g.stroke();
    rr(g, -6.4, -4.8, 12.8, 8.4, 3, sad); rect(g, -6.4, 0.8, 12.8, 1.4, CGOLD);
    g.strokeStyle = CGOLD; g.lineWidth = 1; g.beginPath(); g.moveTo(15, -10.4); g.lineTo(21, -12); g.moveTo(-6, 5); g.quadraticCurveTo(0, 12.4, 6, 5); g.stroke();
    ell(g, -4, 0.4, 5, 2, 'rgba(255,255,255,.25)');
    g.lineCap = 'butt'; g.lineJoin = 'miter';
  }

  function paintCarousel(g, S, cx) {
    var k, x;
    ell(g, cx + 8, 1, 106, 6, 'rgba(60,40,70,.2)');
    rect(g, cx - 90, -136, 180, 124, 'rgba(70,40,90,.2)');                                                         // the shade inside
    for (k = -2; k <= 2; k++) if (k) rect(g, cx + k * 34 - 0.8, -136, 1.6, 122, 'rgba(240,200,110,.55)');          // poles at the back
    g.fillStyle = hgrad(g, cx - 18, cx + 18, '#cdbbe0', '#f6effc', '#ad9cc4'); g.fillRect(cx - 17, -137, 34, 125);  // mirrored drum
    for (k = 0; k < 3; k++) {
      rr(g, cx - 12.5, -130 + k * 39, 25, 31, 5, '#bfe0ee'); g.fillStyle = 'rgba(255,255,255,.5)'; poly(g, [cx - 12.5, -110 + k * 39, cx + 2, -130 + k * 39, cx + 8, -130 + k * 39, cx - 12.5, -102 + k * 39]); g.fill();
      S.light(cx - 12.5, -130 + k * 39, 25, 31, { thr: 0.1, c: '#fff0c0', k: 0.55, g: k === 1 ? 60 : 0, gc: '#ffc978' });
    }
    rect(g, cx - 19, -139, 38, 4, CGOLD); rect(g, cx - 19, -16, 38, 4, CGOLD);
    g.fillStyle = vgrad(g, -14, 0, '#dc4a62', '#a8324a'); rr(g, cx - 96, -14, 192, 14, 5); g.fill();              // deck
    rect(g, cx - 94, -14, 188, 2.2, '#f6b7c0'); rect(g, cx - 92, -8.4, 184, 1.5, CGOLD);
    for (x = cx - 84; x <= cx + 84; x += 14) circ(g, x, -3.8, 1.5, CCREAM);
    for (k = -1; k <= 1; k += 2) {                                                                                 // twisted posts at the rim
      x = cx + k * 90; rect(g, x - 2, -140, 4, 127, '#f3d488');
      g.fillStyle = '#d99a2e'; for (var y = -138; y < -18; y += 8) { g.beginPath(); g.moveTo(x - 2, y); g.lineTo(x + 2, y + 4); g.lineTo(x + 2, y + 6.6); g.lineTo(x - 2, y + 2.6); g.fill(); }
    }
    tentRoof(g, cx, -198, 100, -150, CRED, CCREAM, 12);
    rect(g, cx - 100, -152, 200, 5, CGOLD); rect(g, cx - 100, -152, 200, 1.4, '#ffe2a0');
    valance(g, cx - 100, cx + 100, -147, 8.4, CCREAM, CRED);
    bulbRow(g, S, cx - 94, cx + 94, -149.4, 11.75, 0.03);
    rect(g, cx - 1, -216, 2, 19, '#d99a2e'); circ(g, cx, -198.6, 4.4, CGOLD); circ(g, cx - 1.2, -199.8, 1.4, '#ffe9b0');
    S.light(cx - 90, -136, 180, 122, { thr: 0.08, c: '#ffd493', k: 0.2 });                                           // lit from inside after dark
    S.wash(cx, -84, 150, 110, '#ffb95e', 0.6, 0.05);
  }

  function paintBigTop(g, S, cx, j) {
    var hw = 100, eave = -86, top = -206, c1 = j % 2 ? CBLUE : CRED, k;
    ell(g, cx + 10, 1, hw + 16, 6, 'rgba(60,40,70,.2)');
    seg(g, cx - hw - 4, eave + 2, cx - hw - 26, 0, 'rgba(120,90,60,.7)', 0.8); seg(g, cx + hw + 4, eave + 2, cx + hw + 26, 0, 'rgba(120,90,60,.7)', 0.8);
    rect(g, cx - hw - 28, -5, 3, 6, '#8a6a4c'); rect(g, cx + hw + 25, -5, 3, 6, '#8a6a4c');
    stripes(g, cx - hw, cx + hw, eave, 0, 12.5, CCREAM, c1);
    g.fillStyle = hgrad(g, cx - hw, cx + hw, 'rgba(255,255,255,.1)', 'rgba(255,255,255,0)', 'rgba(40,20,70,.22)'); g.fillRect(cx - hw, eave, 2 * hw, -eave);
    g.fillStyle = vgrad(g, eave, eave + 20, 'rgba(40,20,70,.3)', 'rgba(40,20,70,0)'); g.fillRect(cx - hw, eave, 2 * hw, 20);
    g.fillStyle = vgrad(g, -12, 0, 'rgba(40,20,70,0)', 'rgba(40,20,70,.18)'); g.fillRect(cx - hw, -12, 2 * hw, 12);
    g.fillStyle = CPLUM; g.beginPath(); g.moveTo(cx - 25, 0); g.lineTo(cx - 25, -40); g.quadraticCurveTo(cx, -62, cx + 25, -40); g.lineTo(cx + 25, 0); g.fill();   // the way in
    g.fillStyle = vgrad(g, -50, 0, 'rgba(255,190,110,.12)', 'rgba(255,190,110,.4)'); g.fillRect(cx - 14, -44, 28, 44);
    S.light(cx - 15, -47, 30, 47, { thr: 0.08, c: '#ffcf80', k: 0.7, g: 76, gc: '#ffb04e', arch: true });
    S.wash(cx, -50, 140, 100, '#ffa95a', 0.55);
    for (k = -1; k <= 1; k += 2) { g.fillStyle = mixHex(c1, '#2a1030', 0.18); g.beginPath(); g.moveTo(cx + k * 25, -41); g.quadraticCurveTo(cx + k * 8, -50, cx + k * 5, -50); g.quadraticCurveTo(cx + k * 9, -22, cx + k * 21, 0); g.lineTo(cx + k * 25, 0); g.fill(); rect(g, cx + k * 17 - 3, -24, 6, 2, CGOLD); }
    fairSign(g, cx, -78, 62, 14, 'BIG TOP', CPLUM, '#ffe9a8');
    bulbRow(g, S, cx - 28, cx + 28, -80.6, 8, 0.04);
    tentRoof(g, cx, top, hw + 7, eave, c1, CCREAM, 14);
    valance(g, cx - hw - 7, cx + hw + 7, eave, 7.4, c1, CCREAM);
    rect(g, cx - 0.9, top - 32, 1.8, 33, '#ece6da'); circ(g, cx, top - 0.6, 3.6, CGOLD);
  }

  function paintBooth(g, S, cx, j) {
    var k, x, c1 = j % 2 ? '#d76a9a' : CTEAL, n = 11, tw, bw;
    ell(g, cx + 8, 1, 82, 5, 'rgba(60,40,70,.2)');
    rect(g, cx - 62, -112, 124, 112, '#5a3d70');
    g.fillStyle = vgrad(g, -112, -34, 'rgba(255,200,120,.08)', 'rgba(255,200,120,.3)'); g.fillRect(cx - 62, -112, 124, 78);
    rect(g, cx - 62, -84, 124, 2.4, '#b98a5a'); rect(g, cx - 62, -56, 124, 2.4, '#b98a5a');
    for (k = 0; k < 8; k++) { x = cx - 51 + k * 14.6; ell(g, x, -93, 5.2, 6.6, BAL[(k + j + 600) % 6]); ell(g, x - 1.6, -95.4, 1.3, 2, 'rgba(255,255,255,.45)'); }        // balloons to pop
    for (k = 0; k < 5; k++) {                                                                                                                                   // prizes
      x = cx - 46 + k * 23; var pc = ['#c9925e', '#ff9ac1', '#f4efe6', '#8ed6ff', '#ffd24a'][k];
      circ(g, x, -63.4, 6.4, pc); circ(g, x, -72, 4.6, pc); circ(g, x - 3.6, -75.6, 1.8, pc); circ(g, x + 3.6, -75.6, 1.8, pc); circ(g, x - 1.5, -72.6, 0.7, '#2a2030'); circ(g, x + 1.5, -72.6, 0.7, '#2a2030'); ell(g, x, -70.4, 1.6, 1.1, 'rgba(255,255,255,.6)');
    }
    S.light(cx - 62, -112, 124, 76, { thr: 0.08, c: '#ffd98a', k: 0.3, g: 84, gc: '#ffb95e' });
    S.wash(cx, -66, 112, 96, '#ffc978', 0.6);
    for (k = -1; k <= 1; k += 2) { x = cx + k * 63; rect(g, x - 3, -116, 6, 116, '#fbf6ea'); g.fillStyle = CRED; for (var y = -114; y < -6; y += 10) { g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y + 5); g.lineTo(x + 3, y + 9); g.lineTo(x - 3, y + 4); g.fill(); } rect(g, x + 1.6, -116, 1.4, 116, 'rgba(0,0,0,.1)'); }
    stripes(g, cx - 68, cx + 68, -34, 0, 12.4, CCREAM, c1);
    g.fillStyle = vgrad(g, -34, 0, 'rgba(40,20,70,.2)', 'rgba(40,20,70,0)', 'rgba(40,20,70,.14)'); g.fillRect(cx - 68, -34, 136, 34);
    rect(g, cx - 71, -38, 142, 4.6, '#c79a66'); rect(g, cx - 71, -38, 142, 1.3, '#e1bd8c');
    for (k = 0; k < 3; k++) { x = cx - 40 + k * 40; circ(g, x, -41.4, 3.4, '#f4efe6'); circ(g, x + 7, -41, 3, CRED); circ(g, x + 3.4, -45, 3, '#ffd24a'); }       // balls on the counter
    tw = 140 / n; bw = 158 / n;                                                                                                                                 // awning
    for (k = 0; k < n; k++) { g.fillStyle = k % 2 ? CCREAM : c1; g.beginPath(); g.moveTo(cx - 70 + k * tw, -122); g.lineTo(cx - 70 + (k + 1) * tw + 0.3, -122); g.lineTo(cx - 79 + (k + 1) * bw + 0.3, -101); g.lineTo(cx - 79 + k * bw, -101); g.fill(); }
    g.fillStyle = vgrad(g, -122, -101, 'rgba(255,255,255,.18)', 'rgba(40,20,70,.12)'); poly(g, [cx - 70, -122, cx + 70, -122, cx + 79, -101, cx - 79, -101]); g.fill();
    valance(g, cx - 79, cx + 79, -101, 7.2, c1, CCREAM);
    bulbRow(g, S, cx - 72, cx + 72, -100, 12, 0.03);
    fairSign(g, cx, -142, 66, 15, 'PRIZES', CRED, '#fff6d8');
    rect(g, cx - 24, -126, 2, 4, '#8a6a4c'); rect(g, cx + 22, -126, 2, 4, '#8a6a4c');
    for (k = -1; k <= 1; k += 2) { g.fillStyle = '#ffd24a'; g.beginPath(); for (var q = 0; q < 10; q++) { var an = q * PI / 5 - PI / 2, rd = q % 2 ? 2.6 : 6; g.lineTo(cx + k * 42 + cos(an) * rd, -134.4 + sin(an) * rd); } g.fill(); }
  }

  function paintRoundTent(g, S, cx, j) {
    var hw = 68, eave = -66, top = -150, c1 = [CBLUE, '#8a5cc0', '#2f9aa0', '#e9912f'][((j % 4) + 4) % 4];
    ell(g, cx + 8, 1, hw + 12, 5, 'rgba(60,40,70,.2)');
    stripes(g, cx - hw, cx + hw, eave, 0, 11.4, CCREAM, c1);
    g.fillStyle = hgrad(g, cx - hw, cx + hw, 'rgba(255,255,255,.1)', 'rgba(255,255,255,0)', 'rgba(40,20,70,.22)'); g.fillRect(cx - hw, eave, 2 * hw, -eave);
    g.fillStyle = vgrad(g, eave, eave + 18, 'rgba(40,20,70,.3)', 'rgba(40,20,70,0)'); g.fillRect(cx - hw, eave, 2 * hw, 18);
    g.fillStyle = CPLUM; g.beginPath(); g.moveTo(cx - 3, -52); g.lineTo(cx + 16, 0); g.lineTo(cx - 22, 0); g.fill();
    g.fillStyle = mixHex(c1, '#ffffff', 0.25); g.beginPath(); g.moveTo(cx - 3, -52); g.quadraticCurveTo(cx - 14, -30, cx - 30, -10); g.lineTo(cx - 22, 0); g.fill();
    S.light(cx - 14, -30, 22, 30, { thr: 0.1, c: '#ffcf80', k: 0.5, g: 50, gc: '#ffb04e' });
    S.wash(cx, -34, 96, 76, '#ffb95e', 0.5);
    tentRoof(g, cx, top, hw + 6, eave, c1, CCREAM, 10);
    valance(g, cx - hw - 6, cx + hw + 6, eave, 6.8, c1, CCREAM);
    rect(g, cx - 0.8, top - 26, 1.6, 27, '#ece6da'); circ(g, cx, top - 0.4, 3, CGOLD);
  }

  function paintTickets(g, S, cx) {
    ell(g, cx + 6, 1, 38, 4, 'rgba(60,40,70,.2)');
    stripes(g, cx - 27, cx + 27, -92, 0, 9, CCREAM, CRED);
    g.fillStyle = hgrad(g, cx - 27, cx + 27, 'rgba(255,255,255,.1)', 'rgba(255,255,255,0)', 'rgba(40,20,70,.2)'); g.fillRect(cx - 27, -92, 54, 92);
    g.fillStyle = CPLUM; g.beginPath(); g.moveTo(cx - 15, -40); g.lineTo(cx - 15, -62); g.quadraticCurveTo(cx, -80, cx + 15, -62); g.lineTo(cx + 15, -40); g.fill();
    S.light(cx - 13, -62, 26, 22, { thr: 0.1, c: '#ffd98a', k: 0.7, g: 30 });
    S.wash(cx, -50, 56, 70, '#ffc978', 0.5);
    rect(g, cx - 19, -41, 38, 4, '#c79a66'); rect(g, cx - 19, -41, 38, 1.2, '#e1bd8c');
    fairSign(g, cx, -30, 48, 13, 'TICKETS', CBLUE, '#fff6d8');
    rect(g, cx - 31, -96, 62, 5, CGOLD);
    poly(g, [cx - 35, -96, cx + 35, -96, cx, -134], CBLUE); poly(g, [cx - 35, -96, cx, -134, cx - 2, -96], 'rgba(255,255,255,.2)');
    valance(g, cx - 35, cx + 35, -96, 5.6, CBLUE, CCREAM);
    rect(g, cx - 0.8, -150, 1.6, 17, '#ece6da'); circ(g, cx, -134.6, 2.8, CGOLD);
  }

  function paveCarnival(g, a, b, S) {
    var i, x, k, y, an, CONF = ['#ff6f7d', '#ffd24a', '#4fb7d8', '#8cd16a', '#c58cff', '#ffffff'];
    for (i = floor((a - POLE0) / POLE_GAP) - 1; POLE0 + i * POLE_GAP < b + POLE_GAP; i++) S.wash(POLE0 + (i + 0.5) * POLE_GAP, 30, 175, 38, '#ffc070', 0.6, 0.05);   // light pooling under the strings of bulbs
    for (i = floor(a / CPER) - 1; i * CPER < b + 400; i++) {                                                        // and spilling out of the tents
      x = i * CPER; S.wash(x + 888, 14, 80, 20, '#ffb04e', 0.8); S.wash(x + 95, 12, 136, 22, '#ffc978', 0.6); S.wash(x + 1112, 12, 100, 20, '#ffc978', 0.6); S.wash(x + 1284, 12, 58, 15, '#ffb95e', 0.6);
    }
    for (x = floor(a / 9) * 9; x < b + 9; x += 9) {       // grass creeping out from under the fence
      i = x / 9; ell(g, x, -0.5, 5 + H(i, 1001) * 4, 1.5 + H(i, 1002) * 1.8, '#86b862');
      if (!calmAt(x) && H(i, 1003) < 0.22) tuft(g, x, 1, 3.4 + H(i, 1004) * 2, '#6ea552');
    }
    // the midway: packed sandy earth, straw, a little confetti
    g.fillStyle = vgrad(g, 0, WALK, '#d6b888', '#e2c797', '#e9d0a3', '#ecd5aa'); g.fillRect(a, 0, b - a, WALK);
    g.fillStyle = vgrad(g, 0, 10, 'rgba(80,50,60,.3)', 'rgba(80,50,60,0)'); g.fillRect(a, 0, b - a, 10);
    rect(g, a, 29, b - a, 6, 'rgba(150,110,60,.075)'); rect(g, a, 60, b - a, 7.4, 'rgba(150,110,60,.075)');
    speckle(g, a, b, 2, WALK - 2, 10, 4, 'rgba(150,115,70,.3)', 5, 1.4);
    speckle(g, a, b, 2, WALK - 2, 12, 3, 'rgba(255,246,214,.6)', 9, 1.3);
    g.lineWidth = 0.7; g.lineCap = 'round';
    for (i = floor(a / 14) - 1; i * 14 < b; i++) for (k = 0; k < 2; k++) {
      x = i * 14 + H(i, 1011 + k) * 14; y = 4 + H(i, 1021 + k) * 82; an = H(i, 1031 + k) * PI;
      g.strokeStyle = k ? 'rgba(250,234,176,.85)' : 'rgba(180,140,84,.5)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(an) * 4.6, y + sin(an) * 1.6); g.stroke();
    }
    g.lineCap = 'butt';
    for (k = 0; k < 6; k++) speckle(g, a, b, 4, WALK - 4, 54, 1, CONF[k], 1041 + k * 7, 1.9);
    // candy-striped kerb board, trodden grass in front
    rect(g, a, WALK, b - a, 3.4, '#fbf6ea');
    for (i = floor(a / 28) - 1; i * 28 < b; i++) rect(g, i * 28, WALK + 3.4, 28.2, 8.6, i % 2 ? CRED : '#fbf1de');
    g.fillStyle = vgrad(g, WALK + 3.4, WALK + 12, 'rgba(40,10,30,0)', 'rgba(40,10,30,.24)'); g.fillRect(a, WALK + 3.4, b - a, 8.6);
    g.fillStyle = vgrad(g, WALK + 12, 300, '#7fb868', '#6ea95d', '#5f9d58'); g.fillRect(a, WALK + 12, b - a, 300 - WALK - 12);
    g.fillStyle = vgrad(g, WALK + 12, WALK + 25, 'rgba(30,60,30,.36)', 'rgba(30,60,30,0)'); g.fillRect(a, WALK + 12, b - a, 13);
    speckle(g, a, b, WALK + 14, 298, 12, 3, 'rgba(30,80,40,.22)', 61, 2.2);
    speckle(g, a, b, WALK + 14, 298, 16, 2, 'rgba(255,255,255,.28)', 65, 1.4);
    for (x = floor(a / 29) * 29; x < b; x += 29) { i = x / 29; tuft(g, x + H(i, 1051) * 20, WALK + 24 + H(i, 1052) * 170, 4 + H(i, 1053) * 3, H(i, 1054) < 0.5 ? '#5a9650' : '#93c873'); }
    for (k = 0; k < 6; k++) speckle(g, a, b, WALK + 16, 296, 40, 1, CONF[k], 1061 + k * 7, 2.3);
    for (i = floor(a / 210) - 1; i * 210 < b; i++) {      // dropped popcorn and a ticket stub
      x = i * 210 + H(i, 1071) * 150; y = WALK + 22 + H(i, 1072) * 22;
      for (k = 0; k < 7; k++) circ(g, x + H(i, 1080 + k) * 22, y + H(i, 1090 + k) * 8, 1.5 + H(i, 1100 + k), k % 3 ? '#fff8e2' : '#ffe9a0');
      g.save(); g.translate(x + 62, y + 12); g.rotate(H(i, 1073) - 0.5); rr(g, -7, -3, 14, 6, 1, '#ffd24a'); rect(g, -3, -3, 0.8, 6, 'rgba(160,110,20,.6)'); g.restore();
    }
  }

  function paintBale(g) {                                 // sits on 0,0
    var k;
    g.fillStyle = vgrad(g, -27, 0, '#f0d47c', '#d9b558'); rr(g, -24, -27, 48, 27, 4); g.fill();
    g.strokeStyle = 'rgba(150,110,40,.45)'; g.lineWidth = 0.7; for (k = 0; k < 16; k++) { g.beginPath(); g.moveTo(-22 + H(k, 1201) * 40, -25 + H(k, 1202) * 22); g.lineTo(-22 + H(k, 1201) * 40 + 5, -24 + H(k, 1202) * 22); g.stroke(); }
    g.strokeStyle = 'rgba(255,244,200,.7)'; for (k = 0; k < 10; k++) { g.beginPath(); g.moveTo(-22 + H(k, 1203) * 40, -25 + H(k, 1204) * 22); g.lineTo(-22 + H(k, 1203) * 40 + 4, -25.4 + H(k, 1204) * 22); g.stroke(); }
    rect(g, -12, -27, 2.2, 27, '#b0523f'); rect(g, 10, -27, 2.2, 27, '#b0523f'); rect(g, -24, -27, 48, 2, 'rgba(255,255,255,.3)');
  }
  function paintBarrel(g) {
    var k;
    g.save(); g.beginPath(); g.moveTo(-12, 0); g.quadraticCurveTo(-16.5, -19, -12, -38); g.lineTo(12, -38); g.quadraticCurveTo(16.5, -19, 12, 0); g.closePath(); g.clip();
    for (k = 0; k < 7; k++) rect(g, -16 + k * 4.7, -40, 4.8, 42, k % 2 ? CCREAM : CRED);
    g.fillStyle = hgrad(g, -16, 16, 'rgba(255,255,255,.2)', 'rgba(255,255,255,0)', 'rgba(40,20,70,.3)'); g.fillRect(-17, -40, 34, 42);
    rect(g, -17, -31, 34, 2.6, CGOLD); rect(g, -17, -10, 34, 2.6, CGOLD); g.restore();
    ell(g, 0, -38, 12, 3, '#c79a66'); ell(g, 0, -38, 9.6, 2, '#a87a48');
  }
  function paintCrate(g) {
    var k;
    circ(g, -5, -30, 7.6, '#c9925e'); circ(g, -10.6, -36, 2.8, '#c9925e'); circ(g, 0.6, -36, 2.8, '#c9925e'); circ(g, -7.4, -31, 0.9, '#2a2030'); circ(g, -2.6, -31, 0.9, '#2a2030'); ell(g, -5, -27.6, 2.6, 1.8, '#f0d9b8');
    circ(g, 9, -27, 5.6, '#ffd24a'); poly(g, [13.6, -27.6, 18, -26, 13.6, -24.6], '#ff9f43'); circ(g, 10.6, -28.6, 0.8, '#2a2030');
    rect(g, -18, -24, 36, 24, '#c79a66'); rect(g, -18, -24, 36, 3, '#e1bd8c');
    g.fillStyle = 'rgba(90,60,30,.35)'; for (k = 1; k < 4; k++) g.fillRect(-18 + k * 9, -21, 0.9, 21);
    rect(g, -18, -13, 36, 3, '#b98a5a'); rect(g, -18, -1.6, 36, 1.6, 'rgba(0,0,0,.18)');
  }

  function balloon(ctx, x, y, r, col, sway) {
    ctx.strokeStyle = lit('#f4f0f6', 0.5); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x, y + r * 1.2); ctx.quadraticCurveTo(x + sway, y + r * 2.3, x - sway * 0.5, y + r * 3.6); ctx.stroke();
    ctx.fillStyle = lit(col); ctx.beginPath(); ctx.ellipse(x, y, r * 0.86, r * 1.08, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y + r * 0.98); ctx.lineTo(x + r * 0.24, y + r * 1.32); ctx.lineTo(x - r * 0.24, y + r * 1.32); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.42)'; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.42, r * 0.2, r * 0.34, -0.5, 0, TAU); ctx.fill();
  }

  function carnival(S) {
    S.frontCol = '#5f9d58'; S.wetCol = '#1a2a1c'; S.puddles = [[18, 78, 200]];
    var R = WHEEL_R, wheel = S.sprite(2 * R + 20, 2 * R + 20, R + 10, R + 10, function (g) { paintWheel(g, R); }, { rk: 0, nk: 0.7, res: S.dpr > 1.5 ? 0.8 : 1 });
    var lamplit = { nk: 0.4 };                            // the carousel's own lights keep its horses bright after dark
    var horses = [S.sprite(50, 46, 25, 24, function (g) { paintHorse(g, '#fbf6ee', CRED); }, lamplit), S.sprite(50, 46, 25, 24, function (g) { paintHorse(g, '#f1d9b0', CBLUE); }, lamplit), S.sprite(50, 46, 25, 24, function (g) { paintHorse(g, '#e9e3f2', '#8a5cc0'); }, lamplit)];
    var bale = S.sprite(60, 36, 30, 32, paintBale, { ink: 2.5 }), barrel = S.sprite(40, 46, 20, 42, paintBarrel, { ink: 2.5 }), crate = S.sprite(48, 46, 24, 42, paintCrate, { ink: 2.5 });
    var bulbGlow = [], bi, bj;                           // the glow of every third bulb on a string, for each of the 8 colour orders
    function bulbPaint(ph, grp) {
      return function (g) {
        g.globalCompositeOperation = 'lighter';
        for (var i = grp, u, x, y; i < 17; i += 3) { u = (i + 0.5) / 17; x = POLE_GAP * u; y = 120 * u * (1 - u) + 2.4; glow(g, BULB[(i + ph) % 8], x, y, 10, 0.9); glow(g, '#fffbe6', x, y, 3, 1); }
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      };
    }
    for (bi = 0; bi < 8; bi++) { bulbGlow[bi] = []; for (bj = 0; bj < 3; bj++) bulbGlow[bi][bj] = S.sprite(POLE_GAP + 24, 60, 12, 12, bulbPaint(bi, bj), { nk: 0, rk: 0 }); }

    S.strip({ name: 'fairground hills', p: 0.18, top: 290, bot: 12, res: 0.5, rk: 0.3, paint: function (g, a, b, S) {
      var j, k, x, y, u, x0, W = 470, L, y1;
      ridge(g, a, b, -150, 70, 1050, 61, vgrad(g, -224, -60, '#a9c3de', '#cddcea'), 12);
      rect(g, a, -112, b - a, 124, '#9ccaae'); treeRow(g, a, b, -108, 38, 14, 23, '#9ccaae', '#aed6ba', 21);
      for (j = floor(a / 1900) - 1; j * 1900 < b + 600; j++) {    // the wooden coaster
        x0 = j * 1900 + 30;
        g.strokeStyle = '#ece6f2'; g.lineWidth = 0.9; g.beginPath();
        for (k = 0; k <= 46; k++) {
          u = k / 46; x = x0 + u * W; y = coasterY(u); g.moveTo(x, y); g.lineTo(x, 12);
          if (k < 46) { y1 = max(y, coasterY((k + 1) / 46)); for (L = -24; L > y1 + 5; L -= 26) { g.moveTo(x, L); g.lineTo(x + W / 46, L); if ((k + round(L / 26)) % 2 === 0 && L - 26 > y1 + 5) { g.moveTo(x, L); g.lineTo(x + W / 46, L - 26); } } }
        }
        g.stroke();
        g.lineJoin = 'round'; g.strokeStyle = '#d98494'; g.lineWidth = 2.8; g.beginPath(); for (k = 0; k <= 140; k++) g.lineTo(x0 + k / 140 * W, coasterY(k / 140)); g.stroke();
        g.strokeStyle = '#f6dfe4'; g.lineWidth = 0.9; g.beginPath(); for (k = 0; k <= 140; k++) g.lineTo(x0 + k / 140 * W, coasterY(k / 140) - 1.6); g.stroke();
        for (k = 2; k <= 44; k += 3) { u = k / 46; S.light(x0 + u * W - 1.2, coasterY(u) - 4.4, 2.4, 2.4, { thr: 0.06 + (k % 4) * 0.05, c: '#fff3c4', g: 7, gc: k % 2 ? '#ffcf70' : '#ff9ac1' }); }
      }
      rect(g, a, -74, b - a, 86, '#84bd8a'); treeRow(g, a, b, -70, 46, 16, 26, '#84bd8a', '#98cb98', 25);
      g.fillStyle = vgrad(g, -60, 12, 'rgba(226,236,232,0)', 'rgba(226,236,232,.55)'); g.fillRect(a, -60, b - a, 72);
    } });
    S.fn(0.18, function (ctx, va, vb, env) {              // a train on the coaster, birds
      var j, k, u, x, y, t = env.t, x0;
      if (!env.reduced) for (j = floor(va / 1900) - 1; j * 1900 < vb + 600; j++) {
        x0 = j * 1900 + 30; if (x0 > vb + 20 || x0 + 470 < va - 20) continue;
        for (k = 0; k < 4; k++) {
          u = ((t * 0.075 + j * 0.3) % 1.25) - k * 0.016; if (u <= 0.005 || u >= 0.995) continue;
          x = x0 + u * 470; y = coasterY(u);
          ctx.save(); ctx.translate(x, y - 1.6); ctx.rotate(Math.atan2(coasterY(u + 0.004) - coasterY(u - 0.004), 0.008 * 470));
          ctx.fillStyle = lit(k ? BAL[(k + 1) % 6] : '#ffd24a'); ctx.fillRect(-3, -4.4, 6, 4); ctx.fillStyle = lit('#3a2440'); ctx.fillRect(-1.6, -6.2, 1.6, 2);
          ctx.restore();
        }
      }
      flock(ctx, va, vb, env, 37, -360, -270, 5, lit('#5a5f7a'));
    });

    var wheelSlot = {}, HR = R * 1.3 + 4;
    function wheelArt(ctx, env, rot, na, t) {             // hub at 0,0; the legs run down to the ground
      var k, a, i, u, gy = 6 - WHEEL_Y;
      ctx.lineCap = 'round'; ctx.strokeStyle = lit('#a9b2c8'); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-54, gy); ctx.moveTo(0, 0); ctx.lineTo(54, gy); ctx.stroke();
      ctx.save(); ctx.rotate(rot); put(ctx, wheel, 0, 0, 1); ctx.restore();
      for (k = 0; k < 12; k++) { a = rot + k * TAU / 12; gondola(ctx, cos(a) * R, sin(a) * R, BAL[k % 6], na); }
      ctx.strokeStyle = lit('#e3e8f1'); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-78, gy); ctx.moveTo(0, 0); ctx.lineTo(78, gy); ctx.stroke();
      ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-78 * 0.5, gy * 0.5); ctx.lineTo(78 * 0.5, gy * 0.5); ctx.moveTo(-78 * 0.78, gy * 0.78); ctx.lineTo(78 * 0.78, gy * 0.78); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = lit('#d99a2e'); ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); ctx.fillStyle = lit('#ffd978'); ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, TAU); ctx.fill();
      if (na > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < 36; i++) { a = rot + i * TAU / 36; u = env.reduced ? 0.8 : 0.35 + 0.65 * max(0, sin(t * 2.6 - i * TAU / 12)); glow(ctx, i % 3 === 0 ? '#ff8ac2' : i % 3 === 1 ? '#ffe9a8' : '#8ed6ff', cos(a) * R, sin(a) * R, 8.5, na * u); }
        for (k = 0; k < 12; k++) { a = rot + k * TAU / 12; for (i = 1; i <= 3; i++) { u = env.reduced ? 0.7 : 0.3 + 0.7 * max(0, sin(t * 3.2 - i * 1.3)); glow(ctx, i === 2 ? '#ff8ac2' : '#ffe9a8', cos(a) * R * i * 0.26, sin(a) * R * i * 0.26, 6.5, na * u); } }
        glow(ctx, '#ffd98f', 0, 0, 36, na * 0.9); glow(ctx, '#ff9ac1', 0, 0, R * 1.3, na * 0.15);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
    }
    S.fn(0.5, function (ctx, va, vb, env) {               // the big wheel: it turns so slowly that it is redrawn once per pixel of travel
      var t = env.reduced ? 3 : env.t, rot = t * 0.105, na = clamp((LT.night - 0.05) * 5, 0, 1), j, x;
      for (j = floor(va / WPER) - 1; j * WPER < vb + 300; j++) {
        x = j * WPER + WHEEL_X; if (x + R + 40 < va || x - R - 40 > vb) continue;
        if (slowDraw(ctx, wheelSlot, x, WHEEL_Y, 2 * HR, HR + 8 - WHEEL_Y, HR, HR, j + ':' + round(rot * R * PM.k / 0.9) + ':' + round(na * 20) + ':' + LT.q, function (g) { wheelArt(g, env, rot, na, t); })) continue;
        ctx.save(); ctx.translate(x, WHEEL_Y); wheelArt(ctx, env, rot, na, t); ctx.restore();
      }
    });

    S.strip({ name: 'far tents', p: 0.5, top: 200, bot: 8, res: 0.8, rk: 0.4, paint: function (g, a, b, S) {
      var i, x, hw, ev, tp, c1, c2 = mixHex(CCREAM, CHZ, 0.4), cols = [CRED, CBLUE, '#e9a23a', CTEAL, '#b06ac0'];
      rect(g, a, -34, b - a, 42, '#a9cf9c');
      for (i = floor(a / 120) - 1; i * 120 < b + 120; i++) { x = i * 120 + H(i, 1301) * 60; rect(g, x - 1.6, -58, 3.2, 30, mixHex('#8a6a52', CHZ, 0.45)); crown(g, x, -76, 30, 27, i + 1310, hazePal(i % 2 ? LEAF.deep : LEAF.fresh, CHZ, 0.45)); }
      for (i = floor(a / 176) - 1; i * 176 < b + 176; i++) {
        if (H(i, 1321) < 0.18) continue;
        x = i * 176 + H(i, 1322) * 60; hw = 48 + H(i, 1323) * 26; ev = -46 - H(i, 1324) * 16; tp = ev - 54 - H(i, 1325) * 34; c1 = mixHex(cols[floor(H(i, 1326) * 5)], CHZ, 0.48);
        stripes(g, x - hw, x + hw, ev, 8, hw / 4, c2, c1);
        g.fillStyle = hgrad(g, x - hw, x + hw, 'rgba(255,255,255,.1)', 'rgba(255,255,255,0)', 'rgba(60,50,110,.16)'); g.fillRect(x - hw, ev, 2 * hw, 8 - ev);
        g.fillStyle = vgrad(g, ev, ev + 14, 'rgba(60,50,110,.2)', 'rgba(60,50,110,0)'); g.fillRect(x - hw, ev, 2 * hw, 14);
        tentRoof(g, x, tp, hw + 4, ev, c1, c2, 8); valance(g, x - hw - 4, x + hw + 4, ev, 5, c1, c2);
        rect(g, x - 0.7, tp - 18, 1.4, 19, mixHex('#ece6da', CHZ, 0.3)); poly(g, [x + 0.7, tp - 18, x + 13, tp - 14.6, x + 0.7, tp - 11], mixHex(cols[(floor(H(i, 1326) * 5) + 2) % 5], CHZ, 0.35));
        S.light(x - 7, ev + 20, 14, -ev - 20, { thr: 0.12 + H(i, 1327) * 0.2, c: '#ffcf80', k: 0.45, g: 40, gc: '#ffb95e' });
      }
      g.fillStyle = vgrad(g, -40, 8, 'rgba(230,232,240,0)', 'rgba(230,232,240,.5)'); g.fillRect(a, -40, b - a, 48);
    } });

    S.fn(1, function (ctx, va, vb, env) {                 // searchlights from behind the tents, balloons that got away
      var a = clamp((LT.night - 0.42) * 3, 0, 1) * 0.9, t = env.reduced ? 1.4 : env.t, j, k, x, y, u, i, im, w = env.wind || 0;
      if (a > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        for (j = floor(va / CPER) - 1; j * CPER < vb + 600; j++) for (k = 0; k < 3; k++) {
          x = j * CPER + [60, 905, 1300][k]; if (x < va - 420 || x > vb + 420) continue;
          im = beamSpr(['#fff0c8', '#ffc2e2', '#bfe4ff'][k]);
          ctx.save(); ctx.translate(x, -84); ctx.rotate(sin(t * (0.34 + k * 0.09) + k * 2.1 + j) * 0.62 + (k - 1) * 0.12);
          ctx.globalAlpha = a; ctx.drawImage(im, -86, -640, 172, 640); ctx.restore();
        }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
      a = 1 - LT.wet * 2.5;
      if (a > 0.02) for (i = floor(va / 310) - 1; i * 310 < vb + 310; i++) {
        x = i * 310 + H(i, 1401) * 230; if (x > 290 && x < 720) continue;
        u = env.reduced ? 0.25 + H(i, 1402) * 0.4 : (t / (17 + H(i, 1403) * 9) + H(i, 1402)) % 1;
        y = -70 - u * 600; k = sin(t * 0.8 + i * 1.7) * 7;
        ctx.globalAlpha = min(1, a) * min(1, u * 9);
        balloon(ctx, x + k + w * u * 90, y, 8.4 + H(i, 1404) * 2.4, BAL[((i % 6) + 6) % 6], k * 0.5);
      }
      ctx.globalAlpha = 1;
    });

    S.strip({ name: 'midway', p: 1, top: 244, bot: 2, paint: function (g, a, b, S) {
      var j, x, X, calm, c, i;
      for (x = floor(a / 24) * 24 - 24; x < b + 24; x += 24) {    // the canvas fence the whole length of the midway
        calm = calmAt(x + 12); c = calm ? '#e9aa9c' : CRED;
        rect(g, x, -62, 12.2, 62, calm ? '#f6ecd6' : '#f8eed8'); rect(g, x + 12, -62, 12.2, 62, calm ? '#f0dfc2' : '#f2bfae');
        rect(g, x, -66, 24.2, 4.4, c); g.fillStyle = c; g.beginPath(); g.arc(x + 6, -61.8, 6, 0, PI); g.arc(x + 18, -61.8, 6, 0, PI); g.fill();
      }
      g.fillStyle = vgrad(g, -62, 0, 'rgba(60,30,80,0)', 'rgba(60,30,80,0)', 'rgba(60,30,80,.16)'); g.fillRect(a, -62, b - a, 62);
      rect(g, a, -66, b - a, 1.2, 'rgba(255,255,255,.4)');
      for (i = floor(a / 96) - 1; i * 96 < b + 96; i++) { x = i * 96 + 46; rect(g, x - 2, -76, 4, 76, '#c9a878'); rect(g, x + 0.8, -76, 1.2, 76, 'rgba(0,0,0,.14)'); circ(g, x, -77.4, 3, calmAt(x) ? '#ecc98a' : CGOLD); }
      for (j = floor(a / CPER) - 1; j * CPER < b + 400; j++) {
        X = j * CPER;
        paintTickets(g, S, X + 1447); paintRoundTent(g, S, X + 1290, j); paintBooth(g, S, X + 1112, j);
        paintBigTop(g, S, X + 888, j); paintCarousel(g, S, X + 95);
      }
      for (i = floor((a - POLE0) / POLE_GAP) - 1; POLE0 + i * POLE_GAP < b + 20; i++) {       // poles for the strings of bulbs
        x = POLE0 + i * POLE_GAP; calm = calmAt(x + 1);
        rr(g, x - 4.4, -9, 8.8, 9, 1.6, '#b9a184'); g.fillStyle = hgrad(g, x - 2.4, x + 2.4, '#fbf4e4', '#f1e6d0', '#d9cab0'); g.fillRect(x - 2.3, -POLE_H, 4.6, POLE_H - 8);
        if (!calm) { g.fillStyle = CRED; for (var y = -POLE_H + 6; y < -16; y += 13) { g.beginPath(); g.moveTo(x - 2.3, y); g.lineTo(x + 2.3, y + 4.6); g.lineTo(x + 2.3, y + 9); g.lineTo(x - 2.3, y + 4.4); g.fill(); } }
        circ(g, x, -POLE_H - 2, 3.6, CGOLD); circ(g, x - 1, -POLE_H - 3, 1.2, '#ffe9b0');
        S.wash(x + POLE_GAP / 2, -40, 160, 60, '#ffc47a', 0.5);                                                // the bulbs overhead warm the fence
      }
    } });

    S.fn(1, function (ctx, va, vb, env) {                 // horses going round, bulbs twinkling, flags, balloons on a string
      var t = env.reduced ? 2.3 : env.t, j, k, i, x, y, u, X, ang, d, sc, x0, sw;
      for (j = floor(va / CPER) - 1; j * CPER < vb + 400; j++) {
        X = j * CPER; x = X + 95;
        if (x > va - 110 && x < vb + 110) for (k = 0; k < 8; k++) {
          ang = t * 0.42 + k * TAU / 8; d = cos(ang); if (d < 0.04) continue;
          u = x + sin(ang) * 70; y = -56 + sin(ang * 3 + k * 1.3) * 7; sc = 0.84 + 0.24 * d;
          ctx.fillStyle = lit('#f3d488'); ctx.fillRect(u - 1, -138, 2, 126);
          ctx.save(); ctx.translate(u, y); ctx.scale(sc * (0.22 + 0.78 * d), sc); put(ctx, horses[k % 3], 0, 0, 1); ctx.restore();
        }
        flag(ctx, X + 95 + 1, -216, 20, 11, lit(CBLUE), env, 1, true);
        flag(ctx, X + 888 + 1, -238, 28, 15, lit('#ffd24a'), env, 2, false);
        flag(ctx, X + 1290 + 1, -176, 20, 11, lit(CRED), env, 3, true);
        flag(ctx, X + 1447 + 1, -150, 16, 9, lit('#ffd24a'), env, 4, true);
        for (k = 0; k < 2; k++) {                         // a bunch of balloons tied by the big top and the booth
          x0 = X + (k ? 1040 : 778); if (x0 < va - 60 || x0 > vb + 60 || LT.wet > 0.5) continue;
          ctx.globalAlpha = clamp((0.5 - LT.wet) * 6, 0, 1);  // taken in when it rains
          for (i = 0; i < 5; i++) {
            sw = env.reduced ? 0 : sin(t * 1.1 + i * 1.9 + k) * 2.4 + (env.wind || 0) * 9; x = x0 + (i - 2) * 8.4 + sw; y = -116 - (i % 2) * 13 - (i === 2 ? 9 : 0);
            ctx.strokeStyle = lit('#f4f0f6', 0.5); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x, y + 9); ctx.quadraticCurveTo(lerp(x, x0, 0.4), y + 40, x0, -66); ctx.stroke();
            ctx.fillStyle = lit(BAL[(i + k * 2) % 6]); ctx.beginPath(); ctx.ellipse(x, y, 7.6, 9.4, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,.42)'; ctx.beginPath(); ctx.ellipse(x - 2.4, y - 3.8, 1.6, 2.8, -0.5, 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }
      ctx.lineWidth = 0.7; ctx.strokeStyle = lit('#4a3f58');
      for (k = floor((va - POLE0) / POLE_GAP) - 1; POLE0 + k * POLE_GAP < vb; k++) {          // strings of bulbs, pole to pole
        x0 = POLE0 + k * POLE_GAP; sw = env.reduced ? 0 : swayAt(x0, env) * 2;
        ctx.beginPath(); ctx.moveTo(x0, -POLE_H); ctx.quadraticCurveTo(x0 + POLE_GAP / 2 + sw, -POLE_H + 60, x0 + POLE_GAP, -POLE_H); ctx.stroke();
        for (i = 0; i < 17; i++) {
          u = (i + 0.5) / 17; x = x0 + POLE_GAP * u + 2 * u * (1 - u) * sw; y = -POLE_H + 120 * u * (1 - u);
          ctx.fillStyle = lit(BULB[(i + k * 3 + 800) % 8], 0.45); ctx.fillRect(x - 1.5, y + 0.6, 3, 3.8);
        }
      }
    });
    S.lightFn(1, function (ctx, va, vb, env) {            // the bulbs' glow: three chasing groups per string, each one picture
      var t = env.reduced ? 2.3 : env.t, k, i, j, x0, tw;
      if (LT.night <= 0.03) return;
      ctx.globalCompositeOperation = 'lighter';
      for (k = floor((va - POLE0) / POLE_GAP) - 1; POLE0 + k * POLE_GAP < vb; k++) {
        x0 = POLE0 + k * POLE_GAP; j = ((k * 3 + 800) % 8 + 8) % 8;
        for (i = 0; i < 3; i++) {
          tw = clamp((LT.night - 0.03 - i * 0.05) * 9, 0, 1) * (env.reduced ? 0.85 : 0.64 + 0.36 * sin(t * (2.1 + i * 0.7) + k * 1.9 + i * 2.1));
          if (tw > 0.01) { ctx.globalAlpha = tw; put(ctx, bulbGlow[j][i], x0, -POLE_H, 1); }
        }
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    });

    S.strip({ name: 'midway ground', p: 1, top: 40, bot: 300, ground: true, rk: 0.25, paint: paveCarnival });

    S.fn(1, function (ctx, va, vb, env) {                 // FRONT: hay bales, a barrel and a crate of prizes off to the sides
      for (var j = floor(va / CPER) - 1, X; j * CPER < vb + 200; j++) {
        X = j * CPER;
        if (X + 130 > va && X < vb) { contact(ctx, X + 52, 140, 56, env); put(ctx, bale, X + 50, 139, 1); contact(ctx, X + 99, 143, 52, env); put(ctx, bale, X + 97, 142, 0.92); }
        if (X + 1010 > va && X + 900 < vb) { contact(ctx, X + 936, 142, 36, env); put(ctx, barrel, X + 934, 141, 1); contact(ctx, X + 974, 144, 46, env); put(ctx, crate, X + 972, 143, 1); }
        if (X + 1420 > va && X + 1300 < vb) { contact(ctx, X + 1362, 141, 56, env); put(ctx, bale, X + 1360, 140, 1); }
      }
    }, true);
  }

  SS.Backdrops.register('carnival', carnival);
})();
