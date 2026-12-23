/* Squeeze Street — loc-carnival.js: Starlight Carnival, one of the five places behind the stand.
 * js/backdrops.js is the engine (how a place is built from strips, sprites and passes is described at its top) and
 * js/backdrops-kit.js the shared painters; both are borrowed by name from SS.Backdrops.kit just below. Paint is laid with
 * SS.Paint (js/paint.js); the look is "Gouache in Lemon Light" (the art contract at the top of that file).
 * Coordinates inside painters: x = world x, y = 0 on the back edge of the walkway, negative is up.
 *
 * The picture (art bible 6): a sun-faded poster by day. Cream canvas, coral stripes dragged dry that stop short of every
 * edge, grape pennants, packed straw earth. Left to right: the carousel; the gap, where a hedge stands behind the stand and
 * the big wheel turns over it, drawn in pencil; the big top, the prize booth, a round tent and the ticket box.
 *   STAGE      the midway: pale ochre earth, level brush, straw
 *   HUSH BAND  what is behind heads: tent walls and the canvas fence, all in their eaves' shade
 *   NEST       the hedge at x 388..626: one calm green mass with a dark core
 * After dark nothing is brightened: the bulbs, doorways and lanterns are dabs of lamp colour, and inside their pools the
 * strips show their daytime paint again (S.light, S.wash).
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, clamp = SS.clamp, lerp = SS.lerp;
  var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
  var floor = Math.floor, round = Math.round, min = Math.min, max = Math.max;
  var WALK = W.SIDEWALK_H;
  var K = SS.Backdrops.kit, P = SS.Paint, ART = SS.ART, PAL = ART.pal, mix = ART.mix, tint = ART.tint;
  // from the engine (js/backdrops.js)
  var H = K.H, LT = K.LT, lit = K.lit, glow = K.glow, PM = K.PM, put = K.put, slowDraw = K.slowDraw, contact = K.contact, swayAt = K.swayAt;
  // shared painters (js/backdrops-kit.js)
  var ridgeTop = K.ridgeTop, tuft = K.tuft, flock = K.flock, calmAt = K.calmAt, flag = K.flag;

  /* ================================================================== STARLIGHT CARNIVAL */
  var CPER = 1560, WPER = 3120, WHEEL_X = 530, WHEEL_Y = -252, WHEEL_R = 138, POLE0 = 190, POLE_GAP = 260, POLE_H = 226;
  // the place's pigments, each as [lit, shade, dark]: cream canvas, faded coral, ochre earth, wood, sap
  var CR = ART.tones('cream'), CO = ART.tones('coral'), OC = ART.tones('ochre'), WO = ART.tones('wood'), SH = ART.tones('shade'),
    SAP = ART.tones('sap'), CE = ART.tones('cerulean'), CB = ART.tones('cobalt');
  var AIR = '#e2d6e6';                                    // the carnival's far plane
  var HEDGE = K.FOL.hedge, FAR = K.FOL.far;
  var STRIPE = mix(PAL.coral, CO[0], 0.35), STRIPE_SH = mix(PAL.coral, CO[1], 0.55), GOLD = PAL.mustard, GRAPE = tint(PAL.grape, 0.2);
  var TENTS = [STRIPE, mix(PAL.sky, CB[1], 0.45), tint(PAL.grape, 0.35), PAL.mustard];   // a tent's stripe, by its number
  var DARK = mix(PAL.plum, PAL.indigo, 0.6), INSIDE = mix(mix(CO[1], CR[1], 0.5), SH[1], 0.22), WALL = mix(CR[0], CR[1], 0.62);        // a doorway; the shade inside a booth
  var EARTH = mix(OC[0], PAL.paper, 0.42), GRASS_DK = mix(SAP[1], PAL.leafDeep, 0.3), NEST_DK = ART.shade(HEDGE.under, 0.92);
  var POST = mix(CR[1], WO[1], 0.35), PENCIL = mix(PAL.pencil, AIR, 0.3);
  var BAL = [PAL.coral, PAL.mustard, PAL.sky, PAL.leaf, tint(PAL.grape, 0.3), PAL.berry], BAL_SH = [], BAL_HI = [];
  var BULB = [PAL.lemonPale, CO[0], PAL.lemonPale, PAL.sky, PAL.lemonPale, PAL.leaf, PAL.lemonPale, PAL.mustard];
  (function () { for (var i = 0; i < 6; i++) { BAL_SH[i] = P.shaded(BAL[i], 0.8); BAL_HI[i] = tint(BAL[i], 0.5); } })();

  /** a painter as a bake: SS.Paint's units are set for this canvas, and given back whatever happens */
  function bake(S, fn) {
    return function (g, a, b) {
      P.begin(g, g.getTransform().a, a || 0, S.dpr);
      try { fn(g, a, b, S); } finally { P.end(); }
    };
  }
  /** a band a midway long, drawn by hand: its top edge wanders by j with a point every 64 units or so */
  function band(a, b, y0, y1, sd, j) {
    for (var p = [], i = floor(a / 64) - 1; i * 64 <= b + 64; i++) p.push(i * 64 + (H(i, sd) - 0.5) * 30, y0 + (H(i, sd + 1) - 0.5) * 2 * j);
    p.push(b + 90, y1, a - 90, y1);
    return p;
  }
  function plain(g, pts, col, sd, amp) { return P.paint(g, pts, col, { seed: sd, ragPx: 0, amp: amp == null ? 0.5 : amp, tracks: 0 }); }   // a cut fill: costs one fill
  function cut(g, pts, col, soft) { P.paint(g, pts, col, { ragPx: 0, amp: 0, tracks: 0, soft: soft }); }
  function blob(g, x, y, rx, ry, col, sd) { cut(g, P.blobPts(x, y, rx, ry, sd, 10, 0.06), col, true); }

  /* ---- canvas: a cone of a roof, a wall under it, a hem of hand-cut tongues ---- */
  function prof(v) { return v < 0.36 ? lerp(1, 0.5, v / 0.36) : v < 0.8 ? lerp(0.5, 0.16, (v - 0.36) / 0.44) : lerp(0.16, 0, (v - 0.8) / 0.2); }   // how wide a sagging cone is at height v
  /** a canvas cone: apex (cx, top), eave from cx-hw to cx+hw at y = eave, its sides sagging like real canvas. n panels (odd),
   *  every second one a dry stripe of `col` that stops short of the eave and of the peak; the side turned from the sun in shade */
  function tentRoof(g, cx, top, hw, eave, col, n, sd, o) {
    var h = eave - top, w, k, f0, f1;
    o = o || {};
    function X(f, v) { return cx + f * hw * prof(v); }
    function Y(v, f) { return eave - h * v + (1 - f * f) * 2.6 * (1 - v); }           // the eave hangs lowest in the middle
    function cutAt(k) { return k <= 0 ? -1 : k >= n ? 1 : -1 + 2 * (k + (H(sd, k + 20) - 0.5) * 0.34) / n; }
    w = P.paint(g, [X(-1, 0), Y(0, 1), X(-1, 0.36), Y(0.36, 1), X(-1, 0.8), Y(0.8, 1), cx - 1.5, top, X(1, 0.8) + 1, Y(0.8, 1), X(1, 0.36) + 2, Y(0.36, 1) - 1,
      X(1, 0), Y(0, 1) + 1, cx + hw * 0.4, eave + 2.2, cx - hw * 0.3, eave + 2.8], o.base || CR[0], { seed: sd, rag: o.rag == null ? 1 : o.rag, amp: 1.2, under: o.far ? null : OC[0], tracks: o.far ? 0.2 : 0.4, dir: 1.2 });
    P.inside(g, w, function () {
      for (k = 1; k < n; k += 2) {
        if (H(sd, k + 40) < 0.07) continue;                                           // one panel was never painted
        f0 = cutAt(k); f1 = cutAt(k + 1);
        P.scum(g, [X(f0, 0.05), Y(0.05, f0), X(f0, 0.36), Y(0.36, f0), X(f0, 0.8), Y(0.8, f0), X((f0 + f1) / 2, 0.93), Y(0.93, 0), X(f1, 0.8), Y(0.8, f1), X(f1, 0.36), Y(0.36, f1), X(f1, 0.05 + H(sd, k) * 0.05), Y(0.07, f1)],
          col, { seed: sd + k, den: 'full', dir: 1.57 - (f0 + f1) * 0.3, amp: 0.7, soft: false });
      }
      P.cast(g, [cx + 2, top, X(0.5, 0.8), Y(0.8, 0.5), X(0.46, 0.36), Y(0.36, 0.5), X(0.42, 0), eave + 6, X(1, 0) + 6, eave + 6, X(1, 0.36) + 6, Y(0.36, 1), X(1, 0.8) + 4, Y(0.8, 1)], 0.75, { mul: true, seed: sd + 2, rag: 2 });
    });
    return w;
  }
  /** a hem hanging from y between xa and xb: n hand-cut tongues, no two the same, in two colours */
  function valance(g, xa, xb, y, d, c1, c2, n, sd) {
    function at(k) { return lerp(xa, xb, k <= 0 ? 0 : k >= n ? 1 : (k + (H(sd, k + 60) - 0.5) * 0.3) / n); }
    for (var k = 0, x0, x1, dd; k < n; k++) {
      x0 = at(k); x1 = at(k + 1); dd = d * (0.78 + H(sd, k + 80) * 0.44);
      plain(g, [x0, y - 1.2, x1, y - 1.2, x1 - 0.5, y + dd * 0.5, (x0 + x1) / 2 + (H(sd, k + 90) - 0.5) * 2, y + dd, x0 + 0.5, y + dd * 0.5], k % 2 ? c2 : c1, sd + k, 0.4);
    }
  }
  /** a canvas wall standing in its eave's shade: dry stripes of `col` that stop short of its top and its foot. ev = the eave's shadow, units */
  function canvasWall(g, x0, x1, top, bot, col, n, sd, lean, ev) {
    var w = P.paint(g, [x0, bot, x0 + lean, top, x1 + lean, top - 1, x1, bot], WALL, { seed: sd, rag: 1, amp: 1.3, under: OC[0], tracks: 0.6, dir: 1.5 }), k, a, b;
    ev = ev == null ? 15 : ev;
    P.inside(g, w, function () {
      for (k = 1; k < n; k += 2) {
        if (H(sd, k + 30) < 0.07) continue;
        a = lerp(x0, x1, (k + (H(sd, k + 10) - 0.5) * 0.3) / n); b = lerp(x0, x1, (k + 1 + (H(sd, k + 11) - 0.5) * 0.3) / n);
        P.scum(g, [a + lean, top + 4, b + lean, top + 3, b, bot - 2 - H(sd, k) * 5, a, bot - 2], col, { seed: sd + k, den: 'full', dir: 1.55, amp: 0.8, soft: false });
      }
      if (ev) P.cast(g, [x0 - 4, top - 3, x1 + 6, top - 3, x1 + 6, top + ev * 0.8, (x0 + x1) / 2, top + ev * 1.15, x0 - 4, top + ev * 0.85], 0.8, { mul: true, seed: sd + 3, rag: 2 });
    });
    return w;
  }
  function finial(g, x, top, len, sd) { P.dry(g, [x, top + 3, x + 0.4, top - len], 1.9, POST, { seed: sd, den: 'full' }); P.mark(g, x, top - 0.4, 7.4, 3.2, 0.2, GOLD); }
  /** bulbs along a hem: touches of pale paint that come on at dusk */
  function bulbRow(g, S, xa, xb, y, gap, thr) {
    for (var x = xa, k = 0; x <= xb + 0.1; x += gap, k++) {
      P.mark(g, x, y, 3.8, 1.5, 0.2 + H(k, 7) * 0.8, PAL.lemonPale);
      S.light(x - 1.7, y - 1.7, 3.4, 3.4, { thr: thr + (k % 3) * 0.04, c: PAL.lemonPale, g: 8, gc: k % 2 ? PAL.warmLight : CO[0] });
    }
  }
  /** a painted board: paper, a loose lemon swash, brushed capitals. (x, y) = the middle of its top edge */
  function fairSign(g, x, y, h, text, sd) {
    var size = h * 0.74, w = P.textW(text, size) + 15;
    P.paint(g, [x - w / 2, y + h, x - w / 2 + 1, y, x + w / 2, y - 1.2, x + w / 2 + 0.7, y + h + 0.8], PAL.paper2, { seed: sd, rag: 0, amp: 0.6, under: OC[0], tracks: 0.2, dir: 0.02 });
    P.dry(g, [x - w / 2 + 6, y + h * 0.56, x, y + h * 0.5 - 1, x + w / 2 - 6, y + h * 0.58], h * 0.6, PAL.lemonPale, { seed: sd + 1, den: 'dry' });
    P.text(g, text, x, y + h * 0.84, { size: size, fill: PAL.ink, block: PAL.lemonDeep, seed: sd, align: 'center' });
  }
  function coasterY(u) {
    var p = (u - 0.22) / 0.13, q = (u - 0.56) / 0.1, r = (u - 0.82) / 0.07;
    return -34 - 176 * Math.exp(-p * p) - 112 * Math.exp(-q * q) - 70 * Math.exp(-r * r);
  }

  /** the big wheel, hub at 0,0: pencil spokes and rings, one thin dry stroke of coral for the rim, bulbs as touches */
  function paintWheel(g, R) {
    var k, a, N = 12;
    function ring(r, n, sd) { for (var p = [], i = 0; i <= n; i++) { a = i * TAU / n; p.push(cos(a) * r * (1 + (H(i % n, sd) - 0.5) * 0.014), sin(a) * r * (1 + (H(i % n, sd + 1) - 0.5) * 0.014)); } return p; }
    for (k = 0; k < N * 2; k++) { a = k * PI / N; P.line(g, [cos(a) * 12, sin(a) * 12, cos(a) * R * (k % 2 ? 0.9 : 1), sin(a) * R * (k % 2 ? 0.9 : 1)], PENCIL, k % 2 ? 1.2 : 1.7, 0.85, k + 3); }
    for (k = 0; k < N * 2; k++) {                          // one brace a bay between the two rims, leaning the other way in the next
      a = k * PI / N;
      if (k % 2) P.line(g, [cos(a) * R * 0.9, sin(a) * R * 0.9, cos(a + PI / N) * R, sin(a + PI / N) * R], PENCIL, 1.1, 0.7, k + 40);
      else P.line(g, [cos(a) * R, sin(a) * R, cos(a + PI / N) * R * 0.9, sin(a + PI / N) * R * 0.9], PENCIL, 1.1, 0.7, k + 40);
    }
    P.line(g, ring(R * 0.9, 48, 5), PENCIL, 1.7, 0.85, 7); P.line(g, ring(R * 0.52, 36, 9), PENCIL, 1.3, 0.8, 8); P.line(g, ring(R * 0.26, 24, 11), PENCIL, 1.2, 0.8, 9);
    for (k = 0; k < 4; k++) P.dry(g, ring(R, 60, 13).slice(k * 30, k * 30 + 32), 3.6, STRIPE, { seed: 4 + k, den: 'full', amp: 0.5 });   // the rim, in four pulls of the brush
    for (k = 0; k < 36; k++) { a = k * TAU / 36; P.mark(g, cos(a) * R, sin(a) * R, 4.4, 1.7, a + 1.4, PAL.lemonPale); }
    for (k = 0; k < N; k++) { a = k * TAU / N; P.mark(g, cos(a) * R * 0.52, sin(a) * R * 0.52, 3.8, 1.5, a + 1.4, PAL.lemonPale); }
    blob(g, 0, 0, 16, 15.4, PAL.goldDeep, 3); blob(g, -0.8, -0.8, 12.6, 12, GOLD, 4);
    for (k = 0; k < 5; k++) { a = k * TAU / 5 - PI / 2; P.mark(g, cos(a) * 4.6, sin(a) * 4.6, 8.4, 2.3, a, PAL.goldPale); }
  }
  function gondola(ctx, x, y, i, na) {
    ctx.strokeStyle = lit(PENCIL); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 4); ctx.stroke();
    ctx.fillStyle = lit(BAL[i]);
    ctx.beginPath(); ctx.moveTo(x - 9.4, y + 9.4); ctx.quadraticCurveTo(x - 0.6, y - 2.6, x + 9.6, y + 9.2); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 7.6, y + 9, 1.3, 6); ctx.fillRect(x + 6.3, y + 9, 1.3, 6);
    if (na > 0.02) { ctx.globalAlpha = na * 0.85; ctx.fillStyle = PAL.warmLight; ctx.fillRect(x - 6.3, y + 9.4, 12.6, 5); ctx.globalAlpha = 1; ctx.fillStyle = lit(BAL[i]); }
    ctx.beginPath(); ctx.moveTo(x - 8, y + 14.4); ctx.lineTo(x + 8.2, y + 14.2); ctx.lineTo(x + 6.6, y + 22); ctx.quadraticCurveTo(x, y + 25, x - 6.6, y + 22.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = lit(BAL_SH[i]); ctx.beginPath(); ctx.moveTo(x + 3, y + 14.3); ctx.lineTo(x + 8.2, y + 14.2); ctx.lineTo(x + 6.6, y + 22); ctx.lineTo(x + 2.2, y + 23.4); ctx.closePath(); ctx.fill();   // its side turned from the sun
  }

  /** a carousel horse, plain cut shapes and then one light; the pole passes through 0,0; facing right */
  function paintHorse(g, body, sad) {
    var far = ART.shade(body, 0.4);
    P.limb(g, [-9, 6, -15, 12, -19, 11], 3, far, true); P.limb(g, [9, 6, 16, 10, 20, 15], 3, far, true);
    P.limb(g, [-13, 0, -20.6, -2, -21.6, 8], 3.4, sad);                                                          // tail
    cut(g, [-14, 2, -11, -3.6, 0, -4.6, 11, -4, 14.4, 2, 12, 8.6, 0, 10.4, -11, 9], body, true);                 // barrel
    cut(g, [6, 1, 9.6, -9, 13.4, -16.4, 19.6, -12.4, 15.4, -4, 13, 6], body, true);                              // neck
    cut(g, [13, -15, 15.6, -17.8, 20.6, -13.6, 23, -9.8, 21.4, -8, 17, -9.6], body, true);                       // a wedge of a head
    cut(g, [13.4, -16.6, 14.4, -21.6, 16.8, -17], body);
    P.limb(g, [12.6, -17, 7.6, -11, 7, -2.4], 2.6, sad);                                                         // mane
    P.limb(g, [-8, 8, -11, 15.4, -15.4, 17], 3.2, body); P.limb(g, [8, 8, 13.4, 12.6, 12, 18.6], 3.2, body);
    cut(g, [-6.4, 3.4, -6, -4.8, 6.2, -5, 6.4, 3.6, 0, 4.6], sad, true); cut(g, [-6.4, 0.8, 6.4, 0.6, 6.4, 2.2, -6.4, 2.4], GOLD);
    P.mark(g, 18.4, -13.6, 2.2, 0.8, 1.5, PAL.ink);
    P.lightSprite(g.canvas, { rim: 0.4, tex: 0.17, shade: 0.2 });
  }

  function paintCarousel(g, S, cx) {
    var k, x, y, w, sd = 71;
    P.paint(g, [cx - 90, -12, cx - 91, -140, cx + 90, -141, cx + 91, -12], INSIDE, { seed: sd, rag: 1, amp: 1, tracks: 0.6, dir: 1.5 });   // the shade under the canopy
    for (k = -2; k <= 2; k++) if (k) P.dry(g, [cx + k * 34, -138, cx + k * 34 + 0.7, -14], 1.8, mix(GOLD, INSIDE, 0.45), { seed: sd + k + 5, den: 'full' });   // poles at the back
    P.paint(g, [cx - 17, -12, cx - 18, -138, cx + 17, -139, cx + 18, -12], CR[0], { seed: sd + 1, rag: 1, amp: 0.8, under: OC[0], tracks: 0.3, dir: 1.5, turn: 0.35 });   // the mirrored drum
    for (k = 0; k < 3; k++) {
      y = -130 + k * 39 + (k === 1 ? 1.4 : 0);
      plain(g, [cx - 12.5, y + 31, cx - 12, y, cx + 12.5, y - 0.6, cx + 12, y + 30.6], CE[1], sd + 10 + k, 0.7); P.mark(g, cx - 4, y + 12, 17, 3, -0.95, CE[0]);
      S.light(cx - 12.5, -130 + k * 39, 25, 31, { thr: 0.1, c: PAL.goldPale, k: 0.55, g: k === 1 ? 60 : 0, gc: PAL.warmLight });
    }
    plain(g, [cx - 19, -139.4, cx + 19, -140, cx + 19, -135.6, cx - 19, -135], GOLD, sd + 2); plain(g, [cx - 19, -16, cx + 19, -16.4, cx + 19, -12, cx - 19, -12], GOLD, sd + 3);
    w = P.paint(g, [cx - 96, 0, cx - 97, -13, cx + 96, -14.4, cx + 97, 0], STRIPE_SH, { seed: sd + 4, rag: 1, amp: 1, under: OC[0], tracks: 0.5, dir: 0.02 });   // the deck
    P.inside(g, w, function () {
      P.dry(g, [cx - 96, -12.6, cx, -13.2, cx + 96, -13.6], 2.4, CO[0], { seed: sd + 5, den: 'dry' }); P.dry(g, [cx - 94, -7.6, cx, -8, cx + 94, -7.4], 1.5, GOLD, { seed: sd + 6, den: 'full' });
      for (x = cx - 84; x <= cx + 84; x += 14) P.mark(g, x + (H(x, 3) - 0.5) * 3, -3.6, 3.4, 1.5, H(x, 4), CR[0]);
    });
    for (k = -1; k <= 1; k += 2) {                        // twisted posts at the rim
      x = cx + k * 90; plain(g, [x - 2, -13, x - 1.7, -140, x + 2.1, -140, x + 2, -13], CR[0], sd + 20 + k, 0.5);
      for (y = -136; y < -18; y += 8 + H(y, 5) * 2) P.mark(g, x, y, 5, 1.3, 0.9, GOLD);
      plain(g, [x + 0.9, -13, x + 1, -140, x + 2.1, -140, x + 2, -13], SH[1], sd + 24 + k, 0.3);
    }
    tentRoof(g, cx, -198, 100, -150, STRIPE, 13, sd + 30);
    plain(g, [cx - 100, -152, cx + 100, -153, cx + 100.6, -147.4, cx - 100.4, -147], GOLD, sd + 7, 0.7);
    valance(g, cx - 100, cx + 100, -146.6, 8.4, CR[0], STRIPE, 17, sd + 40);
    bulbRow(g, S, cx - 94, cx + 94, -149.6, 11.75, 0.03);
    finial(g, cx, -198, 18, sd + 8);
    S.light(cx - 90, -136, 180, 122, { thr: 0.08, c: PAL.warmLight, k: 0.2 });                                      // lit from inside after dark
    S.wash(cx, -84, 150, 110, PAL.warmLight, 0.6, 0.05);
  }

  function paintBigTop(g, S, cx, j) {
    var hw = 100, eave = -86, top = -206, c1 = j % 2 ? TENTS[1] : STRIPE, k, w, sd = 131 + (j & 3);
    P.line(g, [cx - hw - 4, eave + 2, cx - hw - 26, 0], PAL.pencil, 1.2, 0.7, sd); P.line(g, [cx + hw + 4, eave + 2, cx + hw + 26, 0], PAL.pencil, 1.2, 0.7, sd + 1);
    plain(g, [cx - hw - 28, 1, cx - hw - 27.6, -5, cx - hw - 25, -5.4, cx - hw - 25, 1], WO[1], sd + 2, 0.3); plain(g, [cx + hw + 25, 1, cx + hw + 25.4, -5.4, cx + hw + 28, -5, cx + hw + 28, 1], WO[1], sd + 3, 0.3);
    w = canvasWall(g, cx - hw, cx + hw, eave, 0, j % 2 ? mix(c1, SH[1], 0.3) : STRIPE_SH, 15, sd + 4, -1.4, 17);
    P.inside(g, w, function () { P.hatch(g, [cx - hw, eave + 14, 2 * hw, 60], { seed: sd, dir: 1.3, gap: 9, a: 0.22, shade: true }); });
    P.paint(g, [cx - 25, 0, cx - 25.6, -40, cx - 13, -54, cx + 1, -59, cx + 15, -53, cx + 25.4, -40, cx + 25, 0], DARK, { seed: sd + 5, rag: 1, amp: 1, tracks: 0.3, dir: 1.5 });   // the way in: a planned dark
    P.scum(g, [cx - 13, 0, cx - 12, -26, cx, -34, cx + 13, -27, cx + 13, 0], mix(DARK, OC[1], 0.45), { seed: sd + 6, den: 'thin', dir: 1.5, a: 0.8 });                               // sawdust and a lamp, far inside
    S.light(cx - 15, -47, 30, 47, { thr: 0.08, c: PAL.warmLight, k: 0.7, g: 76, gc: PAL.warmLight, arch: true });
    S.wash(cx, -50, 140, 100, PAL.warmLight, 0.55);
    for (k = -1; k <= 1; k += 2) {                        // the flaps, tied back
      P.paint(g, [cx + k * 25.6, -41, cx + k * 12, -50, cx + k * 5, -50.6, cx + k * 9, -22, cx + k * 21, 0, cx + k * 26, 0], k < 0 ? CR[0] : mix(CR[1], SH[1], 0.3), { seed: sd + 7 + k, rag: 1, amp: 0.8, tracks: 0.3, dir: 1.3 });
      P.mark(g, cx + k * 17, -23, 7, 2, 0.1, GOLD);
    }
    fairSign(g, cx + 40, -80, 15, 'BIG TOP', sd + 9);                 // right of the way in: Dex parks in front of the left half
    bulbRow(g, S, cx + 12, cx + 68, -82.4, 8, 0.04);
    tentRoof(g, cx, top, hw + 7, eave, c1, 13, sd + 10);
    valance(g, cx - hw - 7, cx + hw + 7, eave + 0.6, 7.6, c1, CR[0], 19, sd + 11);
    finial(g, cx, top, 32, sd + 12);
  }

  function paintBooth(g, S, cx, j) {
    var k, x, y, w, c1 = j % 2 ? tint(PAL.berry, 0.2) : TENTS[1], sd = 171 + (j & 3);
    var PRIZE = [WO[0], CO[0], PAL.paper2, PAL.sky, PAL.mustard];
    P.paint(g, [cx - 62, 0, cx - 62.6, -112, cx + 62, -113, cx + 62.6, 0], INSIDE, { seed: sd, rag: 1, amp: 1, tracks: 0.6, dir: 0.02 });
    P.dry(g, [cx - 62, -83, cx, -84, cx + 62, -82.6], 2.6, WO[1], { seed: sd + 1, den: 'full' }); P.dry(g, [cx - 62, -55, cx, -54.4, cx + 62, -55.4], 2.6, WO[1], { seed: sd + 2, den: 'full' });
    for (k = 0; k < 8; k++) {                              // balloons to pop: one has gone
      if (k === 5) continue;
      x = cx - 51 + k * 14.6 + (H(k, sd) - 0.5) * 3; blob(g, x, -93 + (H(k, sd + 1) - 0.5) * 3, 5.2, 6.6, BAL[(k + j + 600) % 6], k + 3); P.mark(g, x - 1.6, -95.6, 3, 1.1, 1.2, BAL_HI[(k + j + 600) % 6]);
    }
    for (k = 0; k < 5; k++) {                              // prizes: bears of no two sizes
      x = cx - 46 + k * 23 + (H(k, sd + 2) - 0.5) * 4; y = 0.85 + H(k, sd + 3) * 0.3;
      blob(g, x, -55.4 - 6.6 * y, 6.4 * y, 6.6 * y, PRIZE[k], k + 11); blob(g, x + 0.4, -57 - 15 * y, 4.7 * y, 4.5 * y, PRIZE[k], k + 17);
      P.mark(g, x - 3.6 * y, -57 - 19 * y, 3.6, 1.7, 0.6, PRIZE[k]); P.mark(g, x + 4 * y, -57 - 19 * y, 3.6, 1.7, -0.6, PRIZE[k]);
      P.mark(g, x - 1.3, -57 - 15.4 * y, 1.7, 0.6, 1.5, PAL.ink); P.mark(g, x + 1.9, -57 - 15.4 * y, 1.7, 0.6, 1.5, PAL.ink);
    }
    S.light(cx - 62, -112, 124, 76, { thr: 0.08, c: PAL.warmLight, k: 0.3, g: 84, gc: PAL.warmLight });
    S.wash(cx, -66, 112, 96, PAL.warmLight, 0.6);
    for (k = -1; k <= 1; k += 2) {                        // corner posts: cream, a coral ribbon wound up them
      x = cx + k * 63; plain(g, [x - 3, 0, x - 2.6 + k * 0.5, -116, x + 3.2 + k * 0.5, -116, x + 3, 0], CR[0], sd + 4 + k, 0.5);
      for (y = -110; y < -40; y += 10 + H(y, 7) * 3) P.mark(g, x, y, 7.4, 2, 0.75, STRIPE);
      plain(g, [x + 1.5, 0, x + 1.8 + k * 0.5, -116, x + 3.2 + k * 0.5, -116, x + 3, 0], SH[1], sd + 6 + k, 0.3);
    }
    canvasWall(g, cx - 68, cx + 68, -34, 0, j % 2 ? mix(c1, SH[1], 0.3) : mix(c1, SH[1], 0.25), 11, sd + 8, 0.6, 9);   // the counter's skirt
    plain(g, [cx - 71, -33.4, cx - 71, -38, cx + 71, -38.6, cx + 71, -33.6], WO[0], sd + 9, 0.6); plain(g, [cx - 71, -36.8, cx - 71, -38, cx + 71, -38.6, cx + 71, -37.2], tint(WO[0], 0.45), sd + 10, 0.4);
    for (k = 0; k < 3; k++) { x = cx - 40 + k * 40 + (H(k, sd + 5) - 0.5) * 8; blob(g, x, -41.4, 3.4, 3.3, PAL.paper2, k); blob(g, x + 7, -41, 3, 3, PAL.coral, k + 3); if (k !== 1) blob(g, x + 3.4, -45, 3, 2.9, PAL.mustard, k + 6); }   // balls on the counter
    w = P.paint(g, [cx - 70, -122, cx + 70, -123, cx + 79, -101, cx - 79, -100], CR[0], { seed: sd + 11, rag: 1, amp: 1.1, under: OC[0], tracks: 0.4, dir: 1.5 });   // the awning
    P.inside(g, w, function () {
      for (k = 1; k < 11; k += 2) {
        if (k === 7) continue;
        x = (k + (H(k, sd + 12) - 0.5) * 0.3) / 11; y = (k + 1 + (H(k, sd + 13) - 0.5) * 0.3) / 11;
        P.scum(g, [cx - 70 + x * 140, -120.4, cx - 70 + y * 140, -120.8, cx - 79 + y * 158, -103, cx - 79 + x * 158, -102.6 - H(k, 3) * 2], c1, { seed: sd + k, den: 'full', dir: 1.5, amp: 0.7, soft: false });
      }
      P.cast(g, [cx + 24, -124, cx + 82, -124, cx + 82, -99, cx + 34, -99], 0.7, { mul: true, seed: sd + 14, rag: 2 });
    });
    valance(g, cx - 79, cx + 79, -100.4, 7.2, c1, CR[0], 15, sd + 15);
    bulbRow(g, S, cx - 72, cx + 72, -100.6, 12, 0.03);
    plain(g, [cx - 24, -122, cx - 23.6, -128, cx - 21.6, -128, cx - 22, -122], WO[1], sd + 16, 0.3); plain(g, [cx + 22, -122.6, cx + 22.4, -128, cx + 24.4, -128, cx + 24, -122.6], WO[1], sd + 17, 0.3);
    fairSign(g, cx, -144, 16, 'PRIZES', sd + 18);
    for (k = -1; k <= 1; k += 2) for (x = 0; x < 5; x++) { y = x * TAU / 5 - PI / 2 + k * 0.2; P.mark(g, cx + k * 44 + cos(y) * 2.6, -135.4 + sin(y) * 2.6, 6.4, 1.9, y, GOLD); }   // a brushed star each side
  }

  function paintRoundTent(g, S, cx, j) {
    var hw = 68, eave = -66, top = -150, c1 = TENTS[((j % 4) + 5) % 4], sd = 211 + (j & 3);
    canvasWall(g, cx - hw, cx + hw, eave, 0, mix(c1, SH[1], 0.3), 11, sd, 1.2, 14);
    P.paint(g, [cx - 3, -52, cx + 16, 0, cx - 22, 0], DARK, { seed: sd + 1, rag: 1, amp: 0.9, tracks: 0.3, dir: 1.4 });
    P.paint(g, [cx - 3, -52, cx - 12, -31, cx - 30, -10, cx - 22, 0, cx - 15, -8], CR[0], { seed: sd + 2, rag: 1, amp: 0.8, tracks: 0.3, dir: 1.2 });   // the flap, thrown back into the sun
    S.light(cx - 14, -30, 22, 30, { thr: 0.1, c: PAL.warmLight, k: 0.5, g: 50, gc: PAL.warmLight });
    S.wash(cx, -34, 96, 76, PAL.warmLight, 0.5);
    tentRoof(g, cx, top, hw + 6, eave, c1, 11, sd + 3);
    valance(g, cx - hw - 6, cx + hw + 6, eave + 0.6, 6.8, c1, CR[0], 13, sd + 4);
    finial(g, cx, top, 26, sd + 5);
  }

  function paintTickets(g, S, cx) {
    var sd = 251, w;
    canvasWall(g, cx - 27, cx + 27, -92, 0, STRIPE_SH, 7, sd, -0.8, 10);
    P.paint(g, [cx - 15, -40, cx - 15.4, -62, cx - 7, -73, cx + 1, -76, cx + 9, -72, cx + 15.4, -61, cx + 15, -40], DARK, { seed: sd + 1, rag: 0, amp: 0.7, tracks: 0.3, dir: 1.5 });   // the window
    S.light(cx - 13, -62, 26, 22, { thr: 0.1, c: PAL.warmLight, k: 0.7, g: 30 });
    S.wash(cx, -50, 56, 70, PAL.warmLight, 0.5);
    plain(g, [cx - 19, -37, cx - 19, -41, cx + 19, -41.6, cx + 19, -37.4], WO[0], sd + 2, 0.5); plain(g, [cx - 19, -40, cx - 19, -41, cx + 19, -41.6, cx + 19, -40.4], tint(WO[0], 0.45), sd + 3, 0.3);
    fairSign(g, cx, -33, 14, 'TICKETS', sd + 4);
    w = P.paint(g, [cx - 35, -96, cx - 17, -114, cx - 0.6, -134, cx + 18, -113, cx + 35, -95.4, cx, -94], mix(PAL.sky, CB[1], 0.45), { seed: sd + 5, rag: 1, amp: 1.1, under: OC[0], tracks: 0.4, dir: 1.1, turn: 0.3 });   // a pointed cap, the one blue roof
    plain(g, [cx - 31, -96.4, cx + 31, -97, cx + 31, -91.6, cx - 31, -91], GOLD, sd + 6, 0.6);
    valance(g, cx - 35, cx + 35, -91, 5.6, mix(PAL.sky, CB[1], 0.45), CR[0], 9, sd + 7);
    finial(g, cx, -134, 16, sd + 8);
  }

  /** THE NEST: a tall hedge behind the stand, behind the canvas fence. One calm mass, one light, a dark core under the awning
   *  with no outline of its own: the hedge's leaves lie in over its edge and dark ones reach out (Maple Street's recipe) */
  function nest(g) {
    var core = [412, 4, 408, -44, 418, -92, 410, -124, 430, -147, 468, -141, 508, -156, 548, -146, 578, -153, 594, -118, 586, -78, 596, -36, 590, 4], i, j, r, n, x, y, a, dx, dy, d, u;
    P.foliage(g, [[436, -110, 60, 56], [516, -144, 78, 58], [588, -106, 50, 62], [406, -50, 32, 50], [612, -42, 30, 44], [506, -30, 124, 36]], HEDGE, 31, { gl: [508, -96, 140, 104], rd: 150, d: 44 });
    for (r = [], i = 0; i < core.length; i += 2) r.push(core[i] + (core[i] < 506 ? -9 : 9), core[i + 1] < -100 ? core[i + 1] - 7 : core[i + 1]);
    P.paint(g, r, HEDGE.under, { seed: 2, rag: 2, amp: 3, tracks: 0.6, dir: 0.05, soft: true });
    P.paint(g, core, NEST_DK, { seed: 3, rag: 2, amp: 2.4, tracks: 0.25, dir: 0.9, soft: true });
    for (i = 2; i < core.length - 4; i += 2) {
      dx = core[i + 2] - core[i]; dy = core[i + 3] - core[i + 1]; d = Math.sqrt(dx * dx + dy * dy); n = round(d / 8); a = Math.atan2(dy, dx);
      for (j = 0; j < n; j++) {
        u = (j + H(i * 9 + j, 3)) / n; x = core[i] + dx * u; y = core[i + 1] + dy * u; r = H(i * 9 + j, 4); d = (i + j) % 3 ? 2 - r * 8 : 1 + r * 4;
        P.mark(g, x + sin(a) * d, y - cos(a) * d, 8 + H(i * 9 + j, 5) * 6, 3.7, a + 1.1 + (H(i * 9 + j, 6) - 0.5) * 1.4, (i + j) % 3 ? (H(i * 9 + j, 7) < 0.4 ? HEDGE.mid2 : HEDGE.under) : NEST_DK);
      }
    }
  }
  /** the canvas fence the whole length of the midway, in shade: a hand-cut top, dry stripes (pale and few behind the line), wooden posts */
  function fence(g, a, b) {
    var p = [], i, x, w, calm;
    for (i = floor(a / 12) - 1; i * 12 <= b + 12; i++) p.push(i * 12, -63 + (i & 1 ? 3.4 : 0) + (H(i, 51) - 0.5) * 1.6);   // tongues along the top
    p.push(b + 40, 2, a - 40, 2);
    w = P.paint(g, p, WALL, { seed: 51, rag: 1, amp: 0.6, under: OC[0], tracks: 0.6, dir: 1.5 });
    P.inside(g, w, function () {
      for (i = floor(a / 24) - 1; i * 24 < b + 24; i++) {
        x = i * 24 + 12 + (H(i, 52) - 0.5) * 4; calm = calmAt(x + 6);
        if (H(i, 53) < (calm ? 0.5 : 0.08)) continue;
        P.scum(g, [x, -55, x + 11 + H(i, 54) * 3, -55.6, x + 11 + H(i, 55) * 3, -3 - H(i, 56) * 6, x + 0.6, -2], calm ? mix(STRIPE_SH, WALL, 0.5) : STRIPE_SH, { seed: i, den: calm ? 'dry' : 'full', dir: 1.55, amp: 0.8, soft: false });
      }
      P.scum(g, band(a, b, -14, 4, 57, 3), CR[1], { seed: 58, den: 'thin', dir: 0.02, a: 0.8 });   // deeper at its foot
    });
    for (i = floor(a / 96) - 1; i * 96 < b + 96; i++) {
      x = i * 96 + 46;
      plain(g, [x - 2, 1, x - 1.6 + (H(i, 59) - 0.5) * 1.6, -76, x + 2.4 + (H(i, 59) - 0.5) * 1.6, -76.4, x + 2, 1], WO[1], i + 60, 0.5);
      P.mark(g, x + (H(i, 59) - 0.5) * 1.6 + 0.4, -77.6, 6.4, 2.8, 0.2, calmAt(x) ? OC[0] : GOLD);
    }
  }

  function paveCarnival(S) {
    return [bake(S, function (g, a, b, S) {                /* the stage: packed straw earth, level brush, ochre charged in */
      var i, x, w;
      for (i = floor((a - POLE0) / POLE_GAP) - 1; POLE0 + i * POLE_GAP < b + POLE_GAP; i++) S.wash(POLE0 + (i + 0.5) * POLE_GAP, 30, 175, 38, PAL.warmLight, 0.6, 0.05);   // light pooling under the strings of bulbs
      for (i = floor(a / CPER) - 1; i * CPER < b + 400; i++) {                                                        // and spilling out of the tents
        x = i * CPER; S.wash(x + 888, 14, 80, 20, PAL.warmLight, 0.8); S.wash(x + 95, 12, 136, 22, PAL.warmLight, 0.6); S.wash(x + 1112, 12, 100, 20, PAL.warmLight, 0.6); S.wash(x + 1284, 12, 58, 15, PAL.warmLight, 0.6);
      }
      w = P.paint(g, band(a, b, -3, WALK + 4, 3, 0.5), EARTH, { seed: 3, rag: 1, amp: 1, under: OC[0], tracks: 0.6, dir: 0.01 });
      P.inside(g, w, function () {
        for (i = floor(a / 240) - 1; i * 240 < b + 240; i++) {
          x = i * 240 + H(i, 5) * 120;
          P.scum(g, [x, 18 + H(i, 6) * 30, x + 150, 12 + H(i, 7) * 30, x + 200, 54 + H(i, 8) * 20, x + 30, 62 + H(i, 9) * 20], OC[0], { seed: i + 2, den: 'thin', dir: 0.02, a: 0.6 });
          P.dry(g, [x + 60, 40 + H(i, 10) * 36, x + 150, 38 + H(i, 11) * 36, x + 250, 42 + H(i, 12) * 36], 5, tint(EARTH, 0.5), { seed: i + 4, den: 'thin', a: 0.8 });   // trodden pale
        }
        P.scum(g, band(a, b, WALK - 12, WALK + 4, 13, 3), OC[1], { seed: 3, den: 'thin', dir: 0.01, a: 0.45 });
        P.scum(g, [a - 20, -3, b + 20, -3, b + 20, 7, (a + b) / 2, 9, a - 20, 6], mix(OC[1], SH[1], 0.5), { seed: 4, den: 'thin', dir: 0.01, a: 0.6 });   // the fence's foot
      });
    }), bake(S, function (g, a, b) {                        /* straw, a little confetti, grass creeping out from under the fence */
      var i, x, k;
      for (i = floor(a / 14) - 1; i * 14 < b; i++) {
        if (H(i, 1010) < 0.4) continue;
        P.mark(g, i * 14 + H(i, 1011) * 14, 5 + H(i, 1021) * 84, 5 + H(i, 1012) * 4, 0.7, (H(i, 1031) - 0.5) * 0.9, H(i, 1013) < 0.5 ? PAL.paper : OC[1]);
      }
      for (i = floor(a / 46) - 1; i * 46 < b; i++) { k = floor(H(i, 1041) * 6); P.mark(g, i * 46 + H(i, 1042) * 46, 8 + H(i, 1043) * 80, 2.8, 1.3, H(i, 1044) * PI, BAL[k]); }
      for (x = floor(a / 9) * 9; x < b + 9; x += 9) { i = x / 9; if (!calmAt(x) && H(i, 1003) < 0.24) tuft(g, x, 1, 3.4 + H(i, 1004) * 2, SAP[1]); }
    }), bake(S, function (g, a, b) {                        /* trodden grass in front, and the kerb board: cream, dashes of dry coral */
      var i, x, w;
      w = P.paint(g, band(a, b, WALK + 9, 306, 21, 0.6), SAP[0], { seed: 21, rag: 1, amp: 1.2, under: OC[0], tracks: 0.7, dir: 0.02 });
      P.inside(g, w, function () {
        P.scum(g, band(a, b, WALK + 8, WALK + 25, 23, 3), SAP[1], { seed: 22, den: 'dry', dir: 0.01, a: 0.8 });
        for (i = floor(a / 300) - 1; i * 300 < b + 300; i++) {
          x = i * 300 + H(i, 25) * 150;
          P.scum(g, [x, 124 + H(i, 26) * 30, x + 190, 118 + H(i, 27) * 30, x + 230, 150 + H(i, 28) * 40, x + 40, 160 + H(i, 29) * 30], PAL.lemonPale, { seed: i + 24, den: 'thin', dir: 0.02, a: 0.45 });
          P.scum(g, [x + 150, 170 + H(i, 30) * 30, x + 330, 164 + H(i, 31) * 30, x + 350, 200 + H(i, 32) * 30, x + 170, 206], SAP[1], { seed: i + 26, den: 'thin', dir: 0.02, a: 0.55 });
        }
        P.scum(g, band(a, b, 232, 306, 27, 8), GRASS_DK, { seed: 28, den: 'dry', dir: 0.01, a: 0.65 });             // deeper toward the day bar: a frame under the paper
      });
      w = P.paint(g, band(a, b, WALK - 2, WALK + 12.6, 15, 0.4), CR[0], { seed: 15, rag: 0, amp: 0.6, tracks: 0.3, dir: 0 });
      P.inside(g, w, function () {
        for (i = floor(a / 56) - 1; i * 56 < b; i++) {
          if (H(i, 16) < 0.1) continue;                    // one was never repainted
          x = i * 56 + (H(i, 17) - 0.5) * 8;
          P.scum(g, [x, WALK + 1, x + 26 + H(i, 18) * 6, WALK + 1.4, x + 24 + H(i, 18) * 6, WALK + 11.4, x - 2, WALK + 11], STRIPE, { seed: i, den: 'full', dir: 0.02, amp: 0.6, soft: false });
        }
        P.cast(g, [a - 20, WALK + 8.6, b + 20, WALK + 8.2, b + 20, WALK + 15, a - 20, WALK + 15], 0.7, { mul: true, seed: 5, rag: 1 });   // its face, turned from the sky
      });
    }), bake(S, function (g, a, b) {                        /* tufts, dropped popcorn, a ticket stub */
      var i, x, y, k;
      for (x = floor(a / 29) * 29; x < b; x += 29) { i = x / 29; tuft(g, x + H(i, 1051) * 20, WALK + 24 + H(i, 1052) * 170, 4 + H(i, 1053) * 3, H(i, 1054) < 0.5 ? SAP[1] : HEDGE.lit || PAL.leaf); }
      for (i = floor(a / 70) - 1; i * 70 < b; i++) { k = floor(H(i, 1061) * 6); P.mark(g, i * 70 + H(i, 1062) * 70, WALK + 18 + H(i, 1063) * 170, 3.2, 1.5, H(i, 1064) * PI, BAL[k]); }
      for (i = floor(a / 210) - 1; i * 210 < b; i++) {
        x = i * 210 + H(i, 1071) * 150; y = WALK + 22 + H(i, 1072) * 22;
        for (k = 0; k < 7; k++) P.mark(g, x + H(i, 1080 + k) * 22, y + H(i, 1090 + k) * 8, 3.4 + H(i, 1100 + k) * 2, 1.6, H(i, 1110 + k) * PI, k % 3 ? PAL.paper : PAL.lemonPale);
        k = H(i, 1073) - 0.5;
        plain(g, [x + 55, y + 9 + k * 6, x + 69, y + 9 - k * 6, x + 69.6, y + 15 - k * 6, x + 55.4, y + 15 + k * 6], PAL.mustard, i + 7, 0.4);
        P.line(g, [x + 59, y + 9.4 + k * 4, x + 59.4, y + 14.6 + k * 4], PAL.pencil, 1, 0.6, i);
      }
      P.tooth(g, 0.24);
    })];
  }

  /* ---- props by the kerb ---- */
  function paintBale(g) {                                 // sits on 0,0
    var w = P.paint(g, [-24, 0, -23.4, -26, 23, -27, 24, 0], OC[0], { seed: 5, rag: 1, amp: 1, under: OC[1], tracks: 0.6, dir: 0.03 }), k;
    P.inside(g, w, function () {
      P.scum(g, [9, -28, 26, -28, 26, 2, 14, 2], OC[1], { seed: 6, den: 'dry', dir: 0.03 });                    // its end, turned away: amber, never violet
      P.scum(g, [-26, -8, 26, -7, 26, 2, -26, 2], OC[1], { seed: 7, den: 'thin', dir: 0.03, a: 0.7 });
      for (k = 0; k < 16; k++) P.mark(g, -20 + H(k, 1201) * 38, -23 + H(k, 1202) * 20, 5 + H(k, 1203) * 4, 0.6, (H(k, 1204) - 0.5) * 0.5, k % 2 ? PAL.lemonPale : OC[1]);
    });
    plain(g, [-12, 0, -12.4, -27, -10, -27, -9.8, 0], PAL.coralDeep, 7, 0.4); plain(g, [10, 0, 9.6, -27.4, 12, -27.4, 12.2, 0], PAL.coralDeep, 8, 0.4);   // twine
    P.tooth(g, 0.42);
  }
  function paintBarrel(g) {
    var w = P.paint(g, [-12, 0, -15, -10, -15.6, -20, -14.6, -30, -12, -38, 12, -38.4, 14.6, -30, 15.6, -19, 15, -9, 12, 0], CR[0], { seed: 9, rag: 0, amp: 0.5, under: OC[0], tracks: 0.3, dir: 1.5, turn: 0.4 }), k;
    P.inside(g, w, function () {
      for (k = 0; k < 3; k++) P.scum(g, [-12 + k * 9.6, -36, -7.4 + k * 9.6, -36.4, -7 + k * 10.2, -3, -12.4 + k * 10.2, -2], k === 2 ? STRIPE_SH : STRIPE, { seed: k + 3, den: 'full', dir: 1.5, amp: 0.5, soft: false });
      plain(g, [-17, -31, 17, -31.6, 17, -28.8, -17, -28.4], GOLD, 4, 0.4); plain(g, [-17, -10, 17, -10.4, 17, -7.6, -17, -7.4], GOLD, 5, 0.4);
    });
    blob(g, 0, -38, 12, 3.1, WO[0], 6); blob(g, 0.4, -37.8, 9.4, 2, WO[1], 7);
    P.tooth(g, 0.42);
  }
  function paintCrate(g) {                                // a crate of prizes: a bear and a duck look out
    var w, k;
    blob(g, -5, -30, 7.6, 7.4, WO[0], 3); P.mark(g, -10.6, -36, 5, 2.4, 0.7, WO[0]); P.mark(g, 0.8, -36.2, 5, 2.4, -0.7, WO[0]);
    P.mark(g, -7.4, -31.4, 2, 0.7, 1.5, PAL.ink); P.mark(g, -2.6, -31.2, 2, 0.7, 1.6, PAL.ink); blob(g, -5, -27.6, 2.6, 1.8, PAL.paper2, 4);
    blob(g, 9, -27, 5.6, 5.4, PAL.mustard, 5); plain(g, [13.6, -27.8, 18, -26, 13.6, -24.4], PAL.coral, 6, 0.2); P.mark(g, 10.6, -28.8, 1.9, 0.7, 1.5, PAL.ink);
    w = P.paint(g, [-18, 0, -18.4, -24, 18, -24.6, 18.4, 0], WO[0], { seed: 11, rag: 0, amp: 0.6, under: OC[0], tracks: 0.5, dir: 1.55 });
    P.inside(g, w, function () {
      plain(g, [-19, -25, 19, -25, 19, -21.4, -19, -21], tint(WO[0], 0.4), 12, 0.4); plain(g, [-19, -13.4, 19, -13.8, 19, -10.6, -19, -10.2], WO[1], 13, 0.4);
      for (k = 1; k < 4; k++) P.line(g, [-18 + k * 9 + (H(k, 5) - 0.5) * 2, -21, -18 + k * 9, -1], PAL.pencil, 1.1, 0.6, k);
      P.cast(g, [8, -26, 20, -26, 20, 2, 11, 2], 0.6, { mul: true, seed: 14, rag: 1.5 });
    });
    P.tooth(g, 0.42);
  }

  function balloon(ctx, x, y, r, i, sway) {
    ctx.strokeStyle = lit(PAL.inkSoft, 0.5); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x, y + r * 1.2); ctx.quadraticCurveTo(x + sway, y + r * 2.3, x - sway * 0.5, y + r * 3.6); ctx.stroke();
    ctx.fillStyle = lit(BAL[i]); ctx.beginPath(); ctx.ellipse(x, y, r * 0.86, r * 1.08, 0.08, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y + r * 0.98); ctx.lineTo(x + r * 0.24, y + r * 1.32); ctx.lineTo(x - r * 0.24, y + r * 1.32); ctx.fill();
    ctx.fillStyle = lit(BAL_HI[i]); ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.42, r * 0.17, r * 0.32, -0.5, 0, TAU); ctx.fill();   // one touch of its own colour let down: no gloss
  }

  function carnival(S) {
    S.frontCol = GRASS_DK; S.wetCol = PAL.indigo; S.puddles = [[18, 78, 200]]; S.air = AIR;
    var R = WHEEL_R, wheel = S.sprite(2 * R + 20, 2 * R + 20, R + 10, R + 10, function (g) { paintWheel(g, R); }, { rk: 0, nk: 0.7, res: S.dpr > 1.5 ? 0.8 : 1 });
    var lamplit = { nk: 0.6 };                            // the carousel's own lights keep its horses a little above the night
    var horses = [S.sprite(50, 46, 25, 24, function (g) { paintHorse(g, PAL.paper, PAL.coral); }, lamplit), S.sprite(50, 46, 25, 24, function (g) { paintHorse(g, OC[0], PAL.skyDeep); }, lamplit), S.sprite(50, 46, 25, 24, function (g) { paintHorse(g, SH[0], PAL.grape); }, lamplit)];
    var bale = S.sprite(60, 36, 30, 32, paintBale), barrel = S.sprite(40, 46, 20, 42, paintBarrel), crate = S.sprite(48, 46, 24, 42, paintCrate);
    var bulbGlow = [], bi, bj;                           // the light of every third bulb on a string, for each of the 8 colour orders: dabs of lamp colour, laid over
    function bulbPaint(ph, grp) {
      return function (g) {
        for (var i = grp, u, x, y; i < 17; i += 3) { u = (i + 0.5) / 17; x = POLE_GAP * u; y = 120 * u * (1 - u) + 2.4; P.dab(g, BULB[(i + ph) % 8], x, y, 10, 10, 0.5); P.dab(g, PAL.paper, x, y, 2.8, 2.8, 0.95); }
      };
    }
    for (bi = 0; bi < 8; bi++) { bulbGlow[bi] = []; for (bj = 0; bj < 3; bj++) bulbGlow[bi][bj] = S.sprite(POLE_GAP + 24, 60, 12, 12, bulbPaint(bi, bj), { nk: 0, rk: 0 }); }

    /* FAR: a ridge in the place's air, two bands of far wood as touches, the wooden coaster in pencil */
    S.strip({ name: 'fairground hills', p: 0.18, top: 290, bot: 12, res: 0.5, rk: 0.3, haze: 0.34, hazeY: -22, paint: bake(S, function (g, a, b, S) {
      var j, k, x, y, u, x0, CW = 470, L, p, run, pc = mix(PAL.pencil, AIR, 0.45), far = mix(SAP[0], AIR, 0.6), near = mix(SAP[0], AIR, 0.36);
      for (p = [], x = floor(a / 24) * 24 - 24; x <= b + 24; x += 24) p.push(x, ridgeTop(x, -150, 70, 1050, 61));
      p.push(b + 40, 14, a - 40, 14);
      P.paint(g, p, mix(CB[0], AIR, 0.85), { seed: 61, rag: 2, amp: 4, tracks: 0, soft: true });
      P.paint(g, band(a, b, -132, 14, 62, 9), far, { seed: 62, rag: 2, amp: 3, tracks: 0.2, soft: true });
      for (x = floor(a / 22) * 22; x < b; x += 22) { j = x / 22; if (H(j, 3) < 0.3) continue; P.mark(g, x, -131 - H(j, 4) * 7, 13 + H(j, 5) * 7, 5.4, -0.2, FAR.mid2); P.mark(g, x + 6, -136 - H(j, 4) * 7, 9 + H(j, 6) * 5, 4, 0.1, H(j, 7) < 0.5 ? FAR.mid : FAR.under); }
      for (j = floor(a / 1900) - 1; j * 1900 < b + 600; j++) {    // the wooden coaster: uprights, rails where there is room under the track, the track one dry stroke
        x0 = j * 1900 + 30;
        for (k = 0; k <= 46; k += 2) { u = k / 46; P.line(g, [x0 + u * CW, coasterY(u) + 1, x0 + u * CW + (H(k, 9) - 0.5) * 2, 12], pc, 1.3, 0.75, k + j); }
        for (L = -24; L > -200; L -= 26) {
          for (run = null, k = 0; k <= 47; k++) {
            if (k <= 46 && coasterY(k / 46) < L - 5) { if (!run) run = []; run.push(x0 + k / 46 * CW, L + (H(k, 11) - 0.5) * 1.4); }
            else if (run) { if (run.length > 2) P.line(g, run, pc, 1.1, 0.65, k + L); run = null; }
          }
        }
        for (k = 1; k < 46; k += 4) { u = k / 46; y = coasterY(u); if (y < -60) P.line(g, [x0 + u * CW, -24, x0 + (k + 2) / 46 * CW, max(y + 6, -76)], pc, 1, 0.6, k + 90); }   // a brace here and there
        for (p = [], k = 0; k <= 70; k++) p.push(x0 + k / 70 * CW, coasterY(k / 70));
        P.dry(g, p, 3.2, mix(STRIPE, AIR, 0.35), { seed: j + 3, den: 'full', dir: 0.02, amp: 0.4 });
        for (k = 2; k <= 44; k += 3) { u = k / 46; S.light(x0 + u * CW - 1.2, coasterY(u) - 4.4, 2.4, 2.4, { thr: 0.06 + (k % 4) * 0.05, c: PAL.lemonPale, g: 7, gc: k % 2 ? PAL.warmLight : CO[0] }); }
      }
      P.paint(g, band(a, b, -74, 14, 63, 6), near, { seed: 63, rag: 2, amp: 3, tracks: 0.2, soft: true });
      for (x = floor(a / 19) * 19; x < b; x += 19) { j = x / 19; if (H(j, 6) > 0.6) continue; P.mark(g, x, -76 - H(j, 8) * 5, 13 + H(j, 7) * 8, 6, -0.25, FAR.mid2); P.mark(g, x - 3, -81 - H(j, 8) * 5, 9 + H(j, 7) * 6, 4.4, 0.2, FAR.lit); }
      P.tooth(g, 0.42);
    }) });
    S.fn(0.18, function (ctx, va, vb, env) {              // a train on the coaster, birds
      var j, k, u, x, y, t = env.t, x0;
      if (!env.reduced) for (j = floor(va / 1900) - 1; j * 1900 < vb + 600; j++) {
        x0 = j * 1900 + 30; if (x0 > vb + 20 || x0 + 470 < va - 20) continue;
        for (k = 0; k < 4; k++) {
          u = ((t * 0.075 + j * 0.3) % 1.25) - k * 0.016; if (u <= 0.005 || u >= 0.995) continue;
          x = x0 + u * 470; y = coasterY(u);
          ctx.save(); ctx.translate(x, y - 1.6); ctx.rotate(Math.atan2(coasterY(u + 0.004) - coasterY(u - 0.004), 0.008 * 470));
          ctx.fillStyle = lit(k ? BAL[(k + 1) % 6] : PAL.mustard); ctx.fillRect(-3, -4.4, 6, 4); ctx.fillStyle = lit(PAL.inkSoft); ctx.fillRect(-1.6, -6.2, 1.6, 2);
          ctx.restore();
        }
      }
      flock(ctx, va, vb, env, 37, -360, -270, 5, lit(PAL.inkSoft));
    });

    var wheelSlot = {}, HR = R * 1.3 + 4, LEG = mix(CR[1], AIR, 0.3), LEG_FAR = mix(SH[1], AIR, 0.35);
    function wheelArt(ctx, env, rot, na, t) {             // hub at 0,0; the legs run down to the ground
      var k, a, i, u, gy = 6 - WHEEL_Y;
      ctx.lineCap = 'round'; ctx.strokeStyle = lit(LEG_FAR); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-54, gy); ctx.moveTo(0, 0); ctx.lineTo(54, gy); ctx.stroke();
      ctx.save(); ctx.rotate(rot); put(ctx, wheel, 0, 0, 1); ctx.restore();
      for (k = 0; k < 12; k++) { a = rot + k * TAU / 12; gondola(ctx, cos(a) * R, sin(a) * R, k % 6, na); }
      ctx.strokeStyle = lit(LEG); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-78, gy); ctx.moveTo(0, 0); ctx.lineTo(78, gy); ctx.stroke();
      ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-78 * 0.5, gy * 0.5); ctx.lineTo(78 * 0.5, gy * 0.5 - 1.5); ctx.moveTo(-78 * 0.78, gy * 0.78); ctx.lineTo(78 * 0.78, gy * 0.78 + 1.5); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = lit(PAL.goldDeep); ctx.beginPath(); ctx.ellipse(0, 0, 8.2, 7.8, 0.3, 0, TAU); ctx.fill(); ctx.fillStyle = lit(GOLD); ctx.beginPath(); ctx.ellipse(-0.6, -0.6, 4.8, 4.4, 0.3, 0, TAU); ctx.fill();
      if (na > 0.02) {                                    // its bulbs after dark: a dab of lamp colour each, chasing round
        for (i = 0; i < 36; i++) { a = rot + i * TAU / 36; u = env.reduced ? 0.8 : 0.35 + 0.65 * max(0, sin(t * 2.6 - i * TAU / 12)); glow(ctx, i % 3 === 0 ? CO[0] : i % 3 === 1 ? PAL.lemonPale : PAL.sky, cos(a) * R, sin(a) * R, 7.5, na * u * 0.9); }
        for (k = 0; k < 12; k++) { a = rot + k * TAU / 12; for (i = 1; i <= 3; i++) { u = env.reduced ? 0.7 : 0.3 + 0.7 * max(0, sin(t * 3.2 - i * 1.3)); glow(ctx, i === 2 ? CO[0] : PAL.lemonPale, cos(a) * R * i * 0.26, sin(a) * R * i * 0.26, 5.5, na * u * 0.8); } }
        glow(ctx, PAL.warmLight, 0, 0, 30, na * 0.5);
        ctx.globalAlpha = 1;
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

    /* MID: far tents among trees, in the place's air; a lit doorway is one touch */
    function farTrees(odd) {
      return bake(S, function (g, a, b) {
        if (!odd) P.paint(g, band(a, b, -34, 10, 71, 2), mix(SAP[0], AIR, 0.32), { seed: 71, rag: 2, amp: 3, tracks: 0.2 });
        for (var i = floor(a / 120) - 1, x, w; i * 120 < b + 120; i++) {
          if ((i & 1) !== odd) continue;
          x = i * 120 + H(i, 1301) * 60; w = 26 + H(i, 1302) * 12;
          P.dry(g, [x, -28, x + 1.4, -62], 3.2, mix(WO[1], AIR, 0.4), { seed: i + 2, den: 'full' });
          P.foliage(g, [[x, -78 - H(i, 1303) * 12, w, 25 + H(i, 1304) * 8], [x + w * 0.75, -62, w * 0.6, 19], [x - w * 0.7, -58, w * 0.5, 16]], FAR, i + 1310, { gl: [x, -70, w * 1.6, 46], len: 7, w: 4, rim: 0, d: 52 });
        }
      });
    }
    S.strip({ name: 'far tents', p: 0.5, top: 200, bot: 8, res: 0.8, rk: 0.4, haze: 0.3, hazeY: -30, paint: [farTrees(0), farTrees(1), bake(S, function (g, a, b, S) {
      var i, k, x, xa, hw, ev, tp, ci, c1, cr = mix(CR[0], AIR, 0.3), cs = mix(CR[1], AIR, 0.38), cols = [STRIPE, TENTS[1], PAL.mustard, mix(PAL.leaf, CB[1], 0.4), TENTS[2]];
      for (i = floor(a / 176) - 1; i * 176 < b + 176; i++) {
        if (H(i, 1321) < 0.18) continue;
        x = i * 176 + H(i, 1322) * 60; hw = 48 + H(i, 1323) * 26; ev = -46 - H(i, 1324) * 16; tp = ev - 54 - H(i, 1325) * 34; ci = floor(H(i, 1326) * 5); c1 = mix(cols[ci], AIR, 0.45);
        plain(g, [x - hw, 9, x - hw + 1.4, ev, x + hw + 1, ev - 0.8, x + hw, 9], cs, i + 2, 1);
        for (k = 1; k < 8; k += 2) { xa = x - hw + k * hw / 4 + (H(i, k + 30) - 0.5) * 3; plain(g, [xa, 9, xa + 0.8, ev + 4, xa + hw / 4, ev + 3.4, xa + hw / 4 - 0.6, 9], mix(c1, SH[1], 0.3), i + k, 0.8); }
        tentRoof(g, x, tp, hw + 4, ev, c1, 7, i + 5, { base: cr, far: true, rag: 2 });
        valance(g, x - hw - 4, x + hw + 4, ev + 0.4, 5, c1, cr, 9, i + 7);
        P.dry(g, [x, tp + 2, x + 0.4, tp - 18], 1.6, mix(POST, AIR, 0.3), { seed: i + 8, den: 'full' });
        plain(g, [x + 0.7, tp - 18, x + 13, tp - 14.2, x + 0.7, tp - 11], mix(GRAPE, AIR, 0.35), i + 9, 0.5);
        S.light(x - 7, ev + 20, 14, -ev - 20, { thr: 0.12 + H(i, 1327) * 0.2, c: PAL.warmLight, k: 0.45, g: 40, gc: PAL.warmLight });
      }
      P.tooth(g, 0.42);
    })] });

    S.fn(1, function (ctx, va, vb, env) {                 // searchlights from behind the tents (pale wedges, never added light), balloons that got away
      var a = clamp((LT.night - 0.42) * 3, 0, 1) * 0.16, t = env.reduced ? 1.4 : env.t, j, k, x, y, u, i, w = env.wind || 0;
      if (a > 0.01) {
        for (j = floor(va / CPER) - 1; j * CPER < vb + 600; j++) for (k = 0; k < 3; k++) {
          x = j * CPER + [60, 905, 1300][k]; if (x < va - 420 || x > vb + 420) continue;
          ctx.save(); ctx.translate(x, -84); ctx.rotate(sin(t * (0.34 + k * 0.09) + k * 2.1 + j) * 0.62 + (k - 1) * 0.12);
          ctx.globalAlpha = a; ctx.fillStyle = [PAL.lemonPale, CO[0], CE[0]][k];
          ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-66, -640); ctx.lineTo(74, -640); ctx.lineTo(3, 0); ctx.closePath(); ctx.fill(); ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      a = 1 - LT.wet * 2.5;
      if (a > 0.02) for (i = floor(va / 310) - 1; i * 310 < vb + 310; i++) {
        x = i * 310 + H(i, 1401) * 230; if (x > 290 && x < 720) continue;
        u = env.reduced ? 0.25 + H(i, 1402) * 0.4 : (t / (17 + H(i, 1403) * 9) + H(i, 1402)) % 1;
        y = -70 - u * 600; k = sin(t * 0.8 + i * 1.7) * 7;
        ctx.globalAlpha = min(1, a) * min(1, u * 9);
        balloon(ctx, x + k + w * u * 90, y, 8.4 + H(i, 1404) * 2.4, ((i % 6) + 6) % 6, k * 0.5);
      }
      ctx.globalAlpha = 1;
    });

    /* MAIN: the nest and the canvas fence, then the stalls one step each, then the bulb poles */
    function each(fn) { return bake(S, function (g, a, b, S) { for (var j = floor(a / CPER) - 1; j * CPER < b + 400; j++) fn(g, S, j * CPER, j); }); }
    S.strip({ name: 'midway', p: 1, top: 244, bot: 2, paint: [bake(S, function (g, a, b) { nest(g); fence(g, a, b); }),
      each(function (g, S, X, j) { paintTickets(g, S, X + 1447); paintRoundTent(g, S, X + 1290, j); }),
      each(function (g, S, X, j) { paintBooth(g, S, X + 1112, j); }),
      each(function (g, S, X, j) { paintBigTop(g, S, X + 888, j); }),
      each(function (g, S, X) { paintCarousel(g, S, X + 95); }),
      bake(S, function (g, a, b, S) {
        for (var i = floor((a - POLE0) / POLE_GAP) - 1, x, y, calm; POLE0 + i * POLE_GAP < b + 20; i++) {       // poles for the strings of bulbs
          x = POLE0 + i * POLE_GAP; calm = calmAt(x + 1);
          plain(g, [x - 4.4, 0, x - 4, -9, x + 4.2, -9.4, x + 4.4, 0], WO[1], i + 3, 0.5);
          plain(g, [x - 2.3, -8, x - 2.1, -POLE_H, x + 2.3, -POLE_H, x + 2.3, -8], CR[0], i + 4, 0.5);
          if (!calm) for (y = -POLE_H + 8; y < -16; y += 12 + H(y + i, 5) * 3) P.mark(g, x, y, 6.2, 1.8, 0.8, STRIPE);   // a coral ribbon wound up it
          plain(g, [x + 0.9, -8, x + 1, -POLE_H, x + 2.3, -POLE_H, x + 2.3, -8], SH[1], i + 5, 0.3);
          P.mark(g, x, -POLE_H - 2, 7.6, 3.4, 0.2, GOLD);
          S.wash(x + POLE_GAP / 2, -40, 160, 60, PAL.warmLight, 0.5);                                              // the bulbs overhead warm the fence
        }
        P.tooth(g, 0.3);
      })] });

    S.fn(1, function (ctx, va, vb, env) {                 // horses going round, bulbs on their strings, flags, balloons on a string
      var t = env.reduced ? 2.3 : env.t, j, k, i, x, y, u, X, ang, d, sc, x0, sw;
      for (j = floor(va / CPER) - 1; j * CPER < vb + 400; j++) {
        X = j * CPER; x = X + 95;
        if (x > va - 110 && x < vb + 110) for (k = 0; k < 8; k++) {
          ang = t * 0.42 + k * TAU / 8; d = cos(ang); if (d < 0.04) continue;
          u = x + sin(ang) * 70; y = -56 + sin(ang * 3 + k * 1.3) * 7; sc = 0.84 + 0.24 * d;
          ctx.fillStyle = lit(GOLD); ctx.fillRect(u - 1, -138, 2, 126);
          ctx.save(); ctx.translate(u, y); ctx.scale(sc * (0.22 + 0.78 * d), sc); put(ctx, horses[k % 3], 0, 0, 1); ctx.restore();
        }
        flag(ctx, X + 95 + 1, -216, 20, 11, lit(GRAPE), env, 1, true);
        flag(ctx, X + 888 + 1, -238, 28, 15, lit(PAL.mustard), env, 2, false);
        flag(ctx, X + 1290 + 1, -176, 20, 11, lit(GRAPE), env, 3, true);
        flag(ctx, X + 1447 + 1, -150, 16, 9, lit(PAL.coral), env, 4, true);
        for (k = 0; k < 2; k++) {                         // a bunch of balloons tied by the big top and the booth
          x0 = X + (k ? 1040 : 778); if (x0 < va - 60 || x0 > vb + 60 || LT.wet > 0.5) continue;
          ctx.globalAlpha = clamp((0.5 - LT.wet) * 6, 0, 1);  // taken in when it rains
          for (i = 0; i < 5; i++) {
            sw = env.reduced ? 0 : sin(t * 1.1 + i * 1.9 + k) * 2.4 + (env.wind || 0) * 9; x = x0 + (i - 2) * 8.4 + sw; y = -116 - (i % 2) * 13 - (i === 2 ? 9 : 0);
            ctx.strokeStyle = lit(PAL.inkSoft, 0.5); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x, y + 9); ctx.quadraticCurveTo(lerp(x, x0, 0.4), y + 40, x0, -66); ctx.stroke();
            ctx.fillStyle = lit(BAL[(i + k * 2) % 6]); ctx.beginPath(); ctx.ellipse(x, y, 7.6, 9.4, 0.08, 0, TAU); ctx.fill();
            ctx.fillStyle = lit(BAL_HI[(i + k * 2) % 6]); ctx.beginPath(); ctx.ellipse(x - 2.4, y - 3.8, 1.4, 2.6, -0.5, 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }
      ctx.lineWidth = 0.7; ctx.strokeStyle = lit(PAL.inkSoft);
      for (k = floor((va - POLE0) / POLE_GAP) - 1; POLE0 + k * POLE_GAP < vb; k++) {          // strings of bulbs, pole to pole
        x0 = POLE0 + k * POLE_GAP; sw = env.reduced ? 0 : swayAt(x0, env) * 2;
        ctx.beginPath(); ctx.moveTo(x0, -POLE_H); ctx.quadraticCurveTo(x0 + POLE_GAP / 2 + sw, -POLE_H + 60, x0 + POLE_GAP, -POLE_H); ctx.stroke();
        for (i = 0; i < 17; i++) {
          u = (i + 0.5) / 17; x = x0 + POLE_GAP * u + 2 * u * (1 - u) * sw; y = -POLE_H + 120 * u * (1 - u);
          ctx.fillStyle = lit(BULB[(i + k * 3 + 800) % 8], 0.45); ctx.fillRect(x - 1.5, y + 0.6, 3, 3.8);
        }
      }
    });
    S.lightFn(1, function (ctx, va, vb, env) {            // the bulbs' light: three chasing groups per string, each one picture of dabs
      var t = env.reduced ? 2.3 : env.t, k, i, j, x0, tw;
      if (LT.night <= 0.03) return;
      for (k = floor((va - POLE0) / POLE_GAP) - 1; POLE0 + k * POLE_GAP < vb; k++) {
        x0 = POLE0 + k * POLE_GAP; j = ((k * 3 + 800) % 8 + 8) % 8;
        for (i = 0; i < 3; i++) {
          tw = clamp((LT.night - 0.03 - i * 0.05) * 9, 0, 1) * (env.reduced ? 0.85 : 0.64 + 0.36 * sin(t * (2.1 + i * 0.7) + k * 1.9 + i * 2.1));
          if (tw > 0.01) { ctx.globalAlpha = tw; put(ctx, bulbGlow[j][i], x0, -POLE_H, 1); }
        }
      }
      ctx.globalAlpha = 1;
    });

    S.strip({ name: 'midway ground', p: 1, top: 40, bot: 300, ground: true, rk: 0.25, paint: paveCarnival(S) });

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
