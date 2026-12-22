/* Squeeze Street — loc-park.js: Meadow Park, one of the five places behind the stand.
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
  var H = K.H, LT = K.LT, lit = K.lit, glow = K.glow, putLean = K.putLean, caster = K.caster, shade = K.shade,
    swayAt = K.swayAt;
  // shared painters (js/backdrops-kit.js)
  var rect = K.rect, rr = K.rr, poly = K.poly, circ = K.circ, ell = K.ell, seg = K.seg, vgrad = K.vgrad,
    speckle = K.speckle, ridgeY = K.ridgeY, ridge = K.ridge, ridgeTop = K.ridgeTop, LEAF = K.LEAF,
    hazePal = K.hazePal, crown = K.crown, treeSprite = K.treeSprite, tuft = K.tuft, flowers = K.flowers,
    flock = K.flock, butterflies = K.butterflies, calmAt = K.calmAt, BLOOMS = K.BLOOMS, paintLamp = K.paintLamp,
    lampRow = K.lampRow, treeRow = K.treeRow;

  /* ================================================================== MEADOW PARK */
  var POND = { x: 868, y: -36, rx: 140, ry: 19, every: 1900 };

  function paintBench(g, x, y) {                          // x = middle of the seat, y = ground
    var k;
    ell(g, x, y + 1, 36, 3.2, 'rgba(30,60,30,.22)');
    for (k = -1; k <= 1; k += 2) { rect(g, x + k * 27 - 1.6, y - 15, 3.2, 15, '#39424d'); rect(g, x + k * 27 - 1.6, y - 38, 3.2, 24, '#39424d'); }
    for (k = 0; k < 3; k++) { rr(g, x - 33, y - 38 + k * 6.2, 66, 4.6, 1.6, '#c08a55'); rect(g, x - 32, y - 37.6 + k * 6.2, 64, 1.1, 'rgba(255,255,255,.25)'); }
    rr(g, x - 34, y - 18, 68, 5, 1.8, '#b47c49'); rect(g, x - 33, y - 17.6, 66, 1.3, 'rgba(255,255,255,.28)'); rect(g, x - 34, y - 13.4, 68, 1.4, 'rgba(0,0,0,.18)');
    g.strokeStyle = '#39424d'; g.lineWidth = 2.4; g.lineCap = 'round';
    for (k = -1; k <= 1; k += 2) { g.beginPath(); g.moveTo(x + k * 31, y - 28); g.quadraticCurveTo(x + k * 37, y - 28, x + k * 35, y - 17); g.stroke(); }
    g.lineCap = 'butt';
  }
  function flowerBed(g, x, y, rx, ry, seed) {
    var i, a, r, fx, fy;
    ell(g, x, y + 1.5, rx + 3, ry + 2, '#6aa64a'); ell(g, x, y, rx, ry, '#7a5a3c'); ell(g, x, y - 1, rx * 0.94, ry * 0.8, '#8c6a48');
    for (i = 0; i < rx * 1.6; i++) {
      a = H(seed, i) * TAU; r = Math.sqrt(H(seed, i + 300)); fx = x + cos(a) * rx * 0.9 * r; fy = y + sin(a) * ry * 0.8 * r;
      rect(g, fx - 0.4, fy - 6, 0.8, 6, '#4c8a3f'); ell(g, fx + 1.6, fy - 2.4, 2, 0.9, '#5fa24a');
      circ(g, fx, fy - 6.5, 2.1 + H(seed, i + 600) * 1.2, BLOOMS[floor((fx - x + rx) / (2 * rx) * 5.99) % 6]); circ(g, fx, fy - 6.5, 0.7, '#fff3b0');
    }
  }
  function paintPond(g, x) {
    var P = POND, y = P.y, i, lx, ly;
    ell(g, x, y + 3, P.rx + 9, P.ry + 5, '#76b352'); ell(g, x, y + 1.4, P.rx + 4.5, P.ry + 3, '#d8c99a');
    g.fillStyle = vgrad(g, y - P.ry, y + P.ry, '#a5dcf0', '#74c2e2', '#52a7cf'); ell(g, x, y, P.rx, P.ry); g.fill();
    g.save(); g.clip();
    g.fillStyle = 'rgba(52,120,96,.28)';                  // the trees on the far bank, mirrored
    for (i = 0; i < 9; i++) { g.beginPath(); g.ellipse(x - P.rx + i * P.rx * 0.26 + H(i, 801) * 14, y - P.ry + 2, 22 + H(i, 802) * 16, 7 + H(i, 803) * 5, 0, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.3)';
    for (i = 0; i < 7; i++) g.fillRect(x - P.rx * 0.8 + H(i, 811) * P.rx * 1.5, y - P.ry * 0.4 + H(i, 812) * P.ry * 1.2, 16 + H(i, 813) * 26, 0.9);
    g.restore();
    for (i = 0; i < 9; i++) {                             // lily pads
      lx = x - P.rx * 0.78 + H(i, 821) * P.rx * 0.55 + (i > 4 ? P.rx * 1.02 : 0); ly = y + (H(i, 822) - 0.3) * P.ry * 1.0;
      g.fillStyle = i % 2 ? '#5fae5a' : '#6fbc62'; g.beginPath(); g.ellipse(lx, ly, 6.5, 2.4, 0, 0.5, TAU); g.lineTo(lx, ly); g.fill();
      if (i % 3 === 0) { circ(g, lx + 1, ly - 1.8, 2, '#ff9ac1'); circ(g, lx + 1, ly - 1.8, 0.9, '#fff3b0'); }
    }
    for (i = 0; i < 16; i++) {                            // reeds at both ends
      lx = x + (i < 8 ? -1 : 1) * (P.rx - 4 - H(i, 831) * 26); ly = y + 5 + H(i, 832) * 9;
      g.strokeStyle = i % 2 ? '#4f8f45' : '#5fa24f'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(lx, ly); g.quadraticCurveTo(lx + (H(i, 833) - 0.5) * 6, ly - 16, lx + (H(i, 834) - 0.5) * 10, ly - 24 - H(i, 835) * 12); g.stroke();
      if (i % 3 === 1) rr(g, lx + (H(i, 834) - 0.5) * 10 - 1.4, ly - 36 - H(i, 835) * 12, 2.8, 9, 1.4, '#7a5234');
    }
    ell(g, x - P.rx + 26, y + P.ry + 1, 9, 4, '#a9a59c'); ell(g, x - P.rx + 24, y + P.ry - 0.5, 7, 2.6, '#c5c1b8'); ell(g, x + P.rx - 12, y + P.ry - 3, 7, 3.4, '#b3afa6');
  }
  function paintClump(g) {                                // tall grass and a few flowers, base at 0,0
    var i, x;
    for (i = 0; i < 16; i++) {
      x = -24 + i * 3.2 + H(i, 851) * 2;
      g.strokeStyle = i % 3 ? '#5a9c46' : '#7dbb55'; g.lineWidth = 1.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + (H(i, 852) - 0.5) * 6, -12, x + (H(i, 853) - 0.5) * 14, -18 - H(i, 854) * 14); g.stroke();
    }
    g.lineCap = 'butt';
    for (i = 0; i < 4; i++) { x = -18 + i * 12; seg(g, x, 0, x + 1, -22 - i % 2 * 6, '#4c8a3f', 1); circ(g, x + 1, -23 - i % 2 * 6, 3.2, BLOOMS[(i * 2) % 6]); circ(g, x + 1, -23 - i % 2 * 6, 1.1, '#fff3b0'); }
  }

  function pavePark(g, a, b) {
    var i, x, k, y;
    // back edge: benches and flowers away from the stand
    for (i = floor(a / 640) - 1; i * 640 < b + 100; i++) {
      x = i * 640 + 70; if (!calmAt(x) && !calmAt(x + 40)) paintBench(g, x, -2);
      x = i * 640 + 400; if (!calmAt(x)) { rr(g, x - 7, -24, 14, 24, 2.5, '#4d6b58'); rect(g, x - 8.5, -26, 17, 3.4, '#3e5847'); rect(g, x - 4, -19, 8, 1.2, 'rgba(255,255,255,.3)'); }
    }
    for (x = floor(a / 9) * 9; x < b; x += 9) { i = x / 9; if (H(i, 861) < 0.5 && !calmAt(x)) flowers(g, x, 1, 8, i + 870, BLOOMS, 2); }
    // gravel path
    g.fillStyle = vgrad(g, 0, WALK, '#d6c597', '#e2d2a8', '#e9dab3', '#ecdeb9'); g.fillRect(a, 0, b - a, WALK);
    g.fillStyle = vgrad(g, 0, 9, 'rgba(70,90,50,.26)', 'rgba(70,90,50,0)'); g.fillRect(a, 0, b - a, 9);
    speckle(g, a, b, 2, WALK - 2, 9, 4, 'rgba(150,128,86,.35)', 5, 1.5);
    speckle(g, a, b, 2, WALK - 2, 11, 3, 'rgba(255,255,255,.5)', 9, 1.4);
    speckle(g, a, b, 2, WALK - 2, 26, 2, 'rgba(120,104,76,.4)', 13, 2.6);
    for (x = floor(a / 7) * 7; x < b + 7; x += 7) {       // grass creeping over both edges
      i = x / 7; ell(g, x, -0.5, 5 + H(i, 881) * 4, 1.6 + H(i, 882) * 2.2, '#86c75c'); ell(g, x + 3, WALK + 1.5, 5 + H(i, 883) * 5, 2 + H(i, 884) * 2.6, '#86c75c');
      if (H(i, 885) < 0.22) tuft(g, x, 1, 3 + H(i, 886) * 2, '#6cab4c');
    }
    // lawn in front
    g.fillStyle = vgrad(g, WALK, 300, '#86c75c', '#74b651', '#62a547'); g.fillRect(a, WALK + 1.5, b - a, 300 - WALK);
    g.fillStyle = 'rgba(255,255,255,.06)';
    for (x = floor(a / 70) * 70; x < b; x += 70) { g.beginPath(); g.moveTo(x, WALK + 2); g.lineTo(x + 34, WALK + 2); g.lineTo(x + 34 + 60, 300); g.lineTo(x + 30, 300); g.fill(); }
    speckle(g, a, b, WALK + 4, 298, 14, 3, 'rgba(255,255,255,.75)', 31, 1.6);       // daisies
    speckle(g, a, b, WALK + 4, 298, 19, 2, 'rgba(255,230,120,.8)', 37, 1.5);
    speckle(g, a, b, WALK + 4, 298, 12, 3, 'rgba(40,100,40,.22)', 41, 2.2);
    for (x = floor(a / 31) * 31; x < b; x += 31) { i = x / 31; tuft(g, x + H(i, 891) * 20, WALK + 12 + H(i, 892) * 180, 4 + H(i, 893) * 3, H(i, 894) < 0.5 ? '#5f9e46' : '#93cf66'); }
    for (i = floor(a / 1500) - 1; i * 1500 < b; i++) {
      x = i * 1500 + 860; y = 128;                        // picnic blanket, basket, apples
      g.save(); poly(g, [x, y, x + 96, y, x + 116, y + 46, x - 16, y + 46]); g.fillStyle = '#f6f1e6'; g.fill(); g.clip();
      g.fillStyle = 'rgba(220,70,70,.75)'; for (k = -2; k < 9; k++) { g.beginPath(); g.moveTo(x + k * 16, y); g.lineTo(x + k * 16 + 8, y); g.lineTo(x + k * 19.6 - 7.6, y + 46); g.lineTo(x + k * 19.6 - 15.6, y + 46); g.fill(); }
      for (k = 0; k < 4; k++) g.fillRect(x - 20, y + 4 + k * 12, 140, 5.5);
      g.restore();
      ell(g, x + 30, y + 31, 20, 4, 'rgba(0,0,0,.14)'); rr(g, x + 12, y + 8, 36, 22, 5, '#c0915a'); rect(g, x + 12, y + 8, 36, 4, '#d6aa72');
      g.strokeStyle = 'rgba(90,60,30,.35)'; g.lineWidth = 0.8; for (k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x + 13, y + 14 + k * 3.4); g.lineTo(x + 47, y + 14 + k * 3.4); g.stroke(); }
      g.strokeStyle = '#a87a48'; g.lineWidth = 2.2; g.beginPath(); g.arc(x + 30, y + 9, 13, PI, TAU); g.stroke();
      circ(g, x + 64, y + 24, 5, '#e2483e'); circ(g, x + 73, y + 28, 5, '#8cc152'); circ(g, x + 62.6, y + 22.4, 1.4, 'rgba(255,255,255,.6)');
      x = i * 1500 + 96; ell(g, x, 139, 11, 2.6, 'rgba(0,0,0,.16)'); circ(g, x, 129, 10, '#fdfdfd'); g.fillStyle = '#2d3340';   // football
      poly(g, [x - 3, 126, x + 3, 126, x + 5, 131, x, 134.5, x - 5, 131]); g.fill(); g.strokeStyle = '#2d3340'; g.lineWidth = 0.9; g.beginPath(); g.arc(x, 129, 10, 0, TAU); g.stroke();
    }
  }

  function park(S) {
    S.frontCol = '#62a547'; S.wetCol = '#16281c'; S.puddles = [[18, 78, 190]];
    var trees = [treeSprite(S, 111, 300, LEAF.fresh, true), treeSprite(S, 123, 280, LEAF.pink, false), treeSprite(S, 137, 310, LEAF.deep, false)];
    var backTrees = [treeSprite(S, 151, 330, hazePal(LEAF.deep, '#a8d0c0', 0.22), true, { res: 0.7 }), treeSprite(S, 167, 300, hazePal(LEAF.lime, '#a8d0c0', 0.25), false, { res: 0.7 }),
      treeSprite(S, 171, 290, hazePal(LEAF.gold, '#b8d8c0', 0.18), false, { res: 0.7 })];
    var lamp = S.sprite(40, 162, 8, 160, function (g) { paintLamp(g, 'street'); }, { ink: 2 });
    var clump = S.sprite(64, 44, 32, 42, paintClump);

    S.strip({ name: 'woods', p: 0.2, top: 250, bot: 12, res: 0.5, rk: 0.3, paint: function (g, a, b) {
      ridge(g, a, b, -168, 66, 1150, 41, vgrad(g, -236, -60, '#a6cbe0', '#cfe3ea'), 12);
      rect(g, a, -150, b - a, 162, '#9fcab4'); treeRow(g, a, b, -146, 34, 13, 21, '#9fcab4', '#b0d4bf', 1);
      rect(g, a, -118, b - a, 130, '#86bd90'); treeRow(g, a, b, -114, 40, 15, 25, '#86bd90', '#9bcba0', 5);
      rect(g, a, -88, b - a, 100, '#71b26c'); treeRow(g, a, b, -84, 46, 17, 28, '#71b26c', '#8bc47c', 9);
      g.fillStyle = vgrad(g, -60, 12, 'rgba(226,240,226,0)', 'rgba(226,240,226,.5)'); g.fillRect(a, -60, b - a, 72);
    } });
    S.fn(0.2, function (ctx, va, vb, env) { flock(ctx, va, vb, env, 17, -360, -260, 6, lit('#55647a')); });

    S.strip({ name: 'meadow', p: 0.55, top: 190, bot: 8, res: 0.8, rk: 0.25, paint: function (g, a, b) {
      var i, x, y, r, k;
      ridge(g, a, b, -72, 40, 860, 21, vgrad(g, -116, 0, '#bfe58a', '#a3d672'), 8);
      g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 5;                                                   // mown swathes following the slope
      for (k = 1; k < 4; k++) { g.beginPath(); for (x = a - 8; x <= b + 8; x += 12) g.lineTo(x, ridgeTop(x, -72, 40, 860, 21) + k * 14); g.stroke(); }
      for (i = floor(a / 150) - 1; i * 150 < b + 150; i++) {
        if (H(i, 61) < 0.4) continue;
        x = i * 150 + H(i, 62) * 90; y = ridgeTop(x, -72, 40, 860, 21) + 4; r = 20 + H(i, 63) * 14;
        ell(g, x + 6, y + 1, r * 0.9, 3, 'rgba(60,110,50,.25)'); rect(g, x - 2, y - r * 1.1, 4, r * 1.1, '#8a6a52');
        crown(g, x, y - r * 1.7, r, r * 0.95, i + 60, hazePal(i % 4 === 0 ? LEAF.pink : i % 3 ? LEAF.deep : LEAF.lime, '#c2dfc0', 0.3));
      }
      for (i = floor(a / 2100) - 1; i * 2100 < b + 200; i++) {                                                  // bandstand on the rise
        x = i * 2100 + 150; y = ridgeTop(x, -72, 40, 860, 21) + 3;
        rect(g, x - 34, y - 8, 68, 8, '#e9e4d6'); for (k = 0; k < 5; k++) rect(g, x - 31 + k * 15, y - 46, 2.6, 38, '#f6f2e8');
        rect(g, x - 34, y - 20, 68, 1.6, '#f6f2e8'); poly(g, [x - 42, y - 45, x + 42, y - 45, x + 18, y - 64, x - 18, y - 64], '#5fa7a2'); poly(g, [x - 18, y - 64, x + 18, y - 64, x, y - 76], '#4f928d');
        rect(g, x - 0.8, y - 86, 1.6, 10, '#f6f2e8'); poly(g, [x + 0.8, y - 86, x + 12, y - 83, x + 0.8, y - 80], '#ff6f7d');
      }
    } });

    S.fn(0.55, function (ctx, va, vb, env) {              // a kite over the meadow
      var a = (1 - LT.night / 0.6) * (1 - LT.wet * 2), i, x, y, t = env.reduced ? 2 : env.t, w = env.wind || 0, k, px, py, ax, ay;
      if (a <= 0.02) return;
      for (i = floor(va / 1300) - 1; i * 1300 < vb + 300; i++) {
        ax = i * 1300 + 250; ay = ridgeTop(ax, -72, 40, 860, 21) - 4;
        x = ax + 110 + w * 60 + sin(t * 0.5 + i) * 16; y = -318 + cos(t * 0.4 + i) * 10 - abs(w) * 14;
        ctx.globalAlpha = min(1, a) * 0.6; ctx.strokeStyle = lit('#f4f6f8'); ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(lerp(ax, x, 0.7), ay - 40, x, y + 16); ctx.stroke();
        ctx.globalAlpha = min(1, a);
        ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35 + w * 0.3 + sin(t * 0.9 + i) * 0.1);
        ctx.fillStyle = lit('#ff6f7d'); ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(13, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lit('#ffd24a'); ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(-13, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lit('#4fb7d8'); ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(0, 20); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lit('#8cd16a'); ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(0, 20); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = lit('#ffffff'); ctx.lineWidth = 0.9; ctx.beginPath(); px = 0; py = 20; ctx.moveTo(px, py);     // tail
        for (k = 1; k <= 6; k++) { px = -k * 3 * (w >= 0 ? 1 : -1) + sin(t * 3 + k * 1.2 + i) * 3; py = 20 + k * 8; ctx.lineTo(px, py); }
        ctx.stroke();
        for (k = 2; k <= 6; k += 2) { ctx.fillStyle = lit(BLOOMS[k % 6]); ctx.fillRect(-k * 3 * (w >= 0 ? 1 : -1) + sin(t * 3 + k * 1.2 + i) * 3 - 2.5, 20 + k * 8 - 1.5, 5, 3); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    });

    S.fn(0.85, function (ctx, va, vb, env) {              // the tree line
      for (var i = floor(va / 200) - 2, x; i * 200 < vb + 400; i++) {
        if (H(i, 133) < 0.28) continue;
        x = i * 200 + 40 + (H(i, 131) - 0.5) * 70;
        if (x > 420 && x < 640) continue;                 // leave open sky above the stand
        putLean(ctx, backTrees[floor(H(i, 134) * 3)], x, -58, 0.88 + H(i, 132) * 0.26, swayAt(x, env) * 6);
      }
    });

    S.strip({ name: 'lawn', p: 1, top: 100, bot: 2, rk: 0.12, paint: function (g, a, b) {
      var i, x, k;
      g.fillStyle = vgrad(g, -78, 0, '#aede78', '#94d063', '#80c057');
      g.beginPath(); g.moveTo(a - 8, 2); for (x = a - 8; x <= b + 10; x += 10) g.lineTo(x, -66 - 8 * ridgeY(x, 31, 560)); g.lineTo(b + 10, 2); g.closePath(); g.fill();
      g.save(); g.clip();
      g.fillStyle = 'rgba(255,255,255,.075)';             // mowing stripes running away from us
      for (x = floor(a / 64) * 64 - 64; x < b + 64; x += 64) { g.beginPath(); g.moveTo(x, 2); g.lineTo(x + 32, 2); g.lineTo(lerp(x + 32, CX, 0.16), -80); g.lineTo(lerp(x, CX, 0.16), -80); g.fill(); }
      for (i = floor(a / 1700) - 1; i * 1700 < b + 300; i++) {                                                  // a second path wandering off
        x = i * 1700 - 10;
        g.fillStyle = '#e2d2a8'; g.beginPath(); g.moveTo(x, 2); g.bezierCurveTo(x + 30, -30, x + 120, -40, x + 150, -80); g.lineTo(x + 162, -80); g.bezierCurveTo(x + 150, -34, x + 86, -28, x + 56, 2); g.closePath(); g.fill();
      }
      speckle(g, a, b, -60, -2, 18, 3, 'rgba(255,255,255,.55)', 51, 1.3); speckle(g, a, b, -60, -2, 24, 2, 'rgba(255,225,110,.7)', 55, 1.3);
      speckle(g, a, b, -62, -2, 13, 3, 'rgba(40,100,40,.2)', 59, 2);
      g.restore();
      for (i = floor(a / POND.every) - 1; i * POND.every < b + 300; i++) {
        paintPond(g, POND.x + i * POND.every);
        x = i * POND.every + 128; flowerBed(g, x, -24, 44, 8, i + 3); flowerBed(g, x + POND.every - 760, -22, 40, 7, i + 5);
        for (k = 0; k < 3; k++) { x = i * POND.every + POND.x - POND.rx - 60 - k * 0; }
      }
      for (x = floor(a / 44) * 44; x < b; x += 44) { i = x / 44; if (!calmAt(x) && H(i, 65) < 0.5) tuft(g, x + H(i, 66) * 30, -8 - H(i, 67) * 44, 4, '#6cab4c'); }
    } });

    S.fn(1, function (ctx, va, vb, env) {                 // ducks and glints on the pond, butterflies, fireflies
      var i, k, x, y, u, t = env.reduced ? 4 : env.t, P = POND, px, dir, day = clamp(1 - LT.night / 0.5, 0, 1) * (1 - LT.wet), ff = clamp((LT.night - 0.2) * 3, 0, 1) * (1 - LT.wet);
      for (i = floor(va / P.every) - 1; i * P.every < vb + 300; i++) {
        px = P.x + i * P.every;
        if (px + P.rx < va || px - P.rx > vb) continue;
        ctx.fillStyle = lit('#ffffff', 0.3);
        for (k = 0; k < 12; k++) {                        // glints
          u = env.reduced ? 0.5 : sin(t * (1.6 + H(k, 901)) + k * 1.9); if (u <= 0) continue;
          ctx.globalAlpha = u * u * (0.75 - LT.night * 0.4);
          ctx.fillRect(px - P.rx * 0.78 + H(k, 902) * P.rx * 1.56, P.y - P.ry * 0.55 + H(k, 903) * P.ry * 1.1, 5 + H(k, 904) * 7, 0.9);
        }
        ctx.globalAlpha = 1;
        for (k = 0; k < 3; k++) {                         // ducks
          u = t * (0.1 + k * 0.03) + k * 2.1; x = px + sin(u) * P.rx * (0.5 - k * 0.1) + (k - 1) * 22; y = P.y - 2 + (k - 1) * 6 + sin(t * 2 + k) * 0.4; dir = cos(u) >= 0 ? 1 : -1;
          ctx.strokeStyle = lit('#ffffff', 0.3); ctx.lineWidth = 0.6; ctx.globalAlpha = 0.5;
          ctx.beginPath(); ctx.moveTo(x - dir * 5, y + 2); ctx.lineTo(x - dir * 17, y + 0.2); ctx.moveTo(x - dir * 5, y + 2.6); ctx.lineTo(x - dir * 16, y + 4.4); ctx.stroke(); ctx.globalAlpha = 1;
          ctx.fillStyle = lit(k === 1 ? '#8a6a48' : '#fdfdfb'); ctx.beginPath(); ctx.ellipse(x, y, 6, 3.3, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(x - dir * 5, y - 1); ctx.lineTo(x - dir * 8.4, y - 3.6); ctx.lineTo(x - dir * 4, y + 1.6); ctx.fill();
          ctx.fillStyle = lit(k === 1 ? '#2f6b4a' : '#fdfdfb'); ctx.beginPath(); ctx.arc(x + dir * 4.6, y - 4.2, 2.6, 0, TAU); ctx.fill();
          ctx.fillStyle = lit('#f2a73b'); ctx.fillRect(x + dir * 6.4 - (dir < 0 ? 3 : 0), y - 4.4, 3, 1.3);
        }
      }
      butterflies(ctx, va, vb, env, 7, -24, 54, 911);
      if (ff > 0.02) {                                    // fireflies at dusk
        ctx.globalCompositeOperation = 'lighter';
        for (k = 0; k < (env.reduced ? 7 : 20); k++) {
          x = va + H(k, 921) * (vb - va) + sin(t * 0.33 + k * 1.7) * 26; y = -14 - H(k, 922) * 110 + sin(t * 0.5 + k * 1.3) * 12;
          u = env.reduced ? 0.7 : 0.5 + 0.5 * sin(t * (1.3 + H(k, 923)) + k * 2.3);
          glow(ctx, '#d9ff6a', x, y, 9, ff * u * u * 0.9); glow(ctx, '#fbffd0', x, y, 2.2, ff * u);
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
      for (i = floor(va / 620) - 1; i * 620 < vb + 620; i++) {               // big trees framing the view
        x = i * 620 + 20 + (H(i, 141) - 0.5) * 60;
        if (calmAt(x)) continue;
        shade(ctx, x + 16, -10, 76, 7, 250, 'rgba(40,90,40,.2)'); caster(S, x, -12, 205, 96);
        putLean(ctx, trees[((i % 3) + 3) % 3], x, -12, 0.95 + H(i, 142) * 0.15, swayAt(x, env) * 7);
      }
    });

    S.strip({ name: 'path', p: 1, top: 48, bot: 300, ground: true, rk: 0.25, paint: pavePark });

    lampRow(S, lamp, 176, 640);

    S.fn(1, function (ctx, va, vb, env) {                 // FRONT: tall grass and flowers leaning over the path edge
      for (var i = floor(va / 120) - 1, x; i * 120 < vb + 120; i++) {
        x = i * 120 + H(i, 151) * 70;
        if (H(i, 152) < 0.35 || (x > 150 && x < 810)) continue;
        putLean(ctx, clump, x, WALK + 12 + H(i, 153) * 5, 0.9 + H(i, 154) * 0.5, swayAt(x, env) * 2.5);
      }
    }, true);
  }

  SS.Backdrops.register('park', park);
})();
