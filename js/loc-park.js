/* Squeeze Street — loc-park.js: Meadow Park, one of the five places behind the stand.
 * js/backdrops.js is the engine (how a place is built from strips, sprites and passes is described at its top) and
 * js/backdrops-kit.js the shared painters; both are borrowed by name from SS.Backdrops.kit just below. Paint is laid with
 * SS.Paint (js/paint.js); the look is "Gouache in Lemon Light", the recipes are Maple Street's (js/loc-street.js).
 * Coordinates inside painters: x = world x, y = 0 on the back edge of the walkway, negative is up.
 *
 * The picture (art bible 6.3): one big tree mass on the left; the open meadow, the bandstand and far hills in pale air;
 * a blossom tree and the pond on the right.
 *   STAGE      the gravel walk: pale ochre, level brush
 *   NEST       the shrub bank right behind the stand, its core the picture's planned dark
 *   NOT GREEN  the far hills (air), the walk, the pond, blossom, the bandstand, flower drifts: a third of the strip and more
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, clamp = SS.clamp, lerp = SS.lerp;
  var PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, floor = Math.floor, min = Math.min;
  var WALK = W.SIDEWALK_H;
  var K = SS.Backdrops.kit, P = SS.Paint, ART = SS.ART, PAL = ART.pal, mix = ART.mix, tint = ART.tint;
  // from the engine (js/backdrops.js)
  var H = K.H, LT = K.LT, lit = K.lit, put = K.put, putLean = K.putLean, putFlip = K.putFlip, caster = K.caster, shade = K.shade,
    swayAt = K.swayAt;
  // shared painters (js/backdrops-kit.js)
  var speckle = K.speckle, ridgeY = K.ridgeY, ridgeTop = K.ridgeTop, LEAF = K.LEAF, hazePal = K.hazePal, crown = K.crown,
    treeSprite = K.treeSprite, tuft = K.tuft, flowers = K.flowers, flock = K.flock, butterflies = K.butterflies,
    calmAt = K.calmAt, paintLamp = K.paintLamp, lampRow = K.lampRow;

  /* ================================================================== MEADOW PARK */
  var POND = { x: 868, y: -36, rx: 140, ry: 19, every: 1900 };
  // the place's pigments, each as [lit, shade, dark]: sap with lemon-pale charged in, an ochre walk, rose blossom
  var SAP = ART.tones('sap'), VI = ART.tones('viridian'), OC = ART.tones('ochre'), ST = ART.tones('stone'), WO = ART.tones('wood'),
    RO = ART.tones('rose'), SI = ART.tones('sienna'), CE = ART.tones('cerulean'), CO = ART.tones('cobalt'), SH = ART.tones('shade'), CR = ART.tones('cream');
  var AIR = '#cfe0e2';                                    // Meadow Park's far plane
  var HEDGE = K.FOL.hedge, FAR = K.FOL.far;
  var GRAVEL = mix(OC[0], ST[0], 0.5), WATER = mix(PAL.sky, CE[0], 0.42), SOIL = mix(WO[1], PAL.umber, 0.3);
  var DARK = ART.shade(HEDGE.under, 0.92);                // the nest's core: the shrubs' own green taken down (never navy)
  var BLOOM = [RO[0], PAL.paper, PAL.mustard, tint(PAL.grape, 0.4), PAL.berry];
  var VIOLET = 'rgba(77,71,144,.2)', FRONT = mix(SAP[1], VI[1], 0.35);

  /** a painter as a bake: SS.Paint's units are set for this canvas, and given back whatever happens */
  function bake(S, fn) {
    return function (g, a, b) {
      P.begin(g, g.getTransform().a, a || 0, S.dpr);
      try { fn(g, a, b, S); } finally { P.end(); }
    };
  }
  /** a band a park long, drawn by hand: its top edge wanders by j with a point every 64 units or so */
  function band(a, b, y0, y1, sd, j) {
    for (var p = [], i = floor(a / 64) - 1; i * 64 <= b + 64; i++) p.push(i * 64 + (H(i, sd) - 0.5) * 30, y0 + (H(i, sd + 1) - 0.5) * 2 * j);
    p.push(b + 90, y1, a - 90, y1);
    return p;
  }
  function plain(g, pts, col, sd, amp) { return P.paint(g, pts, col, { seed: sd, ragPx: 0, amp: amp == null ? 0.5 : amp, tracks: 0 }); }
  function cut(g, pts, col, soft) { P.paint(g, pts, col, { ragPx: 0, amp: 0, tracks: 0, soft: soft }); }
  function lawnTop(x) { return -66 - 8 * ridgeY(x, 31, 560); }

  function paintBench(g, x, y) {                          // x = middle of the seat, y = ground. Wood along the slats, dark iron cut crisp
    var k, sd = floor(x);
    P.scum(g, P.blobPts(x + 5, y + 1.5, 39, 3.4, sd, 10, 0.1), SH[1], { seed: sd, den: 'thin', a: 0.6 });
    for (k = -1; k <= 1; k += 2) { plain(g, [x + k * 27 - 1.7, y, x + k * 27 - 1.4, y - 15, x + k * 27 + 1.6, y - 15, x + k * 27 + 1.8, y], VI[2], sd + k); plain(g, [x + k * 28 - 1.6, y - 14, x + k * 29 - 1.4, y - 39, x + k * 29 + 1.7, y - 39, x + k * 28 + 1.6, y - 14], VI[2], sd + k + 3); }
    for (k = 0; k < 3; k++) P.paint(g, [x - 33, y - 38 + k * 6.2, x + 33, y - 38.7 + k * 6.3, x + 33.4, y - 34 + k * 6.3, x - 33.2, y - 33.5 + k * 6.2], k === 1 ? tint(WO[0], 0.14) : WO[0], { seed: sd + k, rag: 0, amp: 0.5, under: OC[0], tracks: 0.4, dir: 0.02 });
    P.paint(g, [x - 34, y - 18.6, x + 34.4, y - 18, x + 35, y - 14.4, x - 34.6, y - 14.8], tint(WO[0], 0.22), { seed: sd + 7, rag: 0, amp: 0.5, under: OC[0], tracks: 0.4, dir: 0.02 });
    plain(g, [x - 34.6, y - 14.9, x + 35, y - 14.5, x + 34.6, y - 12.4, x - 34.2, y - 12.8], WO[1], sd + 8, 0.3);
    for (k = -1; k <= 1; k += 2) P.dry(g, [x + k * 30, y - 28, x + k * 37, y - 27, x + k * 35.4, y - 17], 2.4, VI[2], { seed: sd + k + 9, den: 'full' });
  }
  function paintBin(g, x) {                               // a park bin: viridian, a lid a size too big, one paper touch
    plain(g, [x - 6.4, 0, x - 7.4, -23, x + 7, -23.6, x + 6.2, 0], VI[1], floor(x), 0.6);
    plain(g, [x + 2.4, 0, x + 2.8, -23.4, x + 7, -23.6, x + 6.2, 0], VI[2], floor(x) + 1, 0.4);
    plain(g, [x - 9, -23, x - 8.4, -26.6, x + 8.6, -27, x + 8.8, -23.4], VI[2], floor(x) + 2, 0.4);
    P.mark(g, x - 2.6, -17.6, 6, 1.3, 0.04, PAL.paper2);
  }
  function flowerBed(g, x, y, rx, ry, seed) {             // turned soil, leaves, three uneven rows of bloom
    var i, cols = seed % 2 ? [RO[0], PAL.paper, PAL.berry] : [PAL.mustard, PAL.paper, RO[0], tint(PAL.grape, 0.4)];
    P.paint(g, P.blobPts(x, y, rx, ry, seed, 14, 0.1), SOIL, { seed: seed, rag: 1, amp: 1, under: OC[0], tracks: 0.4, dir: 0.02 });
    for (i = 0; i < rx * 0.7; i++) P.mark(g, x - rx * 0.86 + H(seed, i + 200) * rx * 1.72, y - 1 + (H(seed, i + 230) - 0.5) * ry, 5 + H(seed, i + 260) * 3, 1.9, -0.9 + H(seed, i + 290) * 1.8, i % 3 ? HEDGE.mid : HEDGE.mid2);
    for (i = 0; i < 3; i++) flowers(g, x - rx * (0.86 - i * 0.08), y - ry * 0.45 + i * ry * 0.5, rx * (1.72 - i * 0.16), seed * 7 + i, cols, floor(rx * 0.3) - i * 2);
    for (i = 0; i < 7; i++) tuft(g, x - rx + H(seed, i + 40) * rx * 2, y + ry * (0.5 + H(seed, i + 50) * 0.6), 3 + H(seed, i + 60) * 2, i % 2 ? SAP[1] : HEDGE.mid);
  }
  function paintPond(g, x) {                              // level bands of pale blue, the far bank's green dragged in, paper streaks, a lost shore
    var Q = POND, y = Q.y, i, lx, ly, sd = floor(x), w, tx;
    P.paint(g, P.blobPts(x, y + 2.4, Q.rx + 8, Q.ry + 4.6, sd, 22, 0.05), GRAVEL, { seed: sd, rag: 2, amp: 1.4, tracks: 0.4, dir: 0.02 });
    w = P.paint(g, P.blobPts(x, y, Q.rx, Q.ry, sd + 1, 22, 0.04), WATER, { seed: sd + 1, rag: 2, amp: 1.2, tracks: 0.5, dir: 0 });
    P.inside(g, w, function () {
      P.scum(g, [x - Q.rx, y - Q.ry - 2, x + Q.rx, y - Q.ry - 2, x + Q.rx * 0.84, y - Q.ry * 0.3, x + 20, y - Q.ry * 0.46, x - Q.rx * 0.8, y - Q.ry * 0.24], mix(VI[0], WATER, 0.3), { seed: sd + 2, den: 'dry', dir: 0, a: 0.8 });   // the trees on the far bank, lying in the water
      P.scum(g, [x - Q.rx * 0.9, y + Q.ry * 0.36, x - 10, y + Q.ry * 0.5, x + Q.rx * 0.9, y + Q.ry * 0.3, x + Q.rx, y + Q.ry + 2, x - Q.rx, y + Q.ry + 2], CO[1], { seed: sd + 3, den: 'thin', dir: 0, a: 0.6 });
      for (i = 0; i < 8; i++) { lx = x - Q.rx * 0.8 + H(i, 811) * Q.rx * 1.4; ly = y - Q.ry * 0.36 + H(i, 812) * Q.ry * 1.1; P.dry(g, [lx, ly, lx + 9 + H(i, 813) * 12, ly - 0.3, lx + 20 + H(i, 813) * 24, ly + 0.2], 1.3, PAL.paper, { seed: i + 3, den: 'thin' }); }
    });
    for (i = 0; i < 9; i++) {                             // lily pads, a rose bloom on every third
      lx = x - Q.rx * 0.78 + H(i, 821) * Q.rx * 0.55 + (i > 4 ? Q.rx * 1.02 : 0); ly = y + (H(i, 822) - 0.3) * Q.ry;
      P.mark(g, lx, ly, 12 + H(i, 823) * 3, 4.4, 0.04, i % 2 ? SAP[1] : PAL.leaf);
      if (i % 3 === 0) { P.mark(g, lx + 1, ly - 1.6, 4.6, 2.4, 0.5, RO[0]); P.mark(g, lx + 1.4, ly - 2, 2, 1.1, -0.4, PAL.paper); }
    }
    for (i = 0; i < 16; i++) {                            // reeds at both ends, three cattails
      lx = x + (i < 8 ? -1 : 1) * (Q.rx - 4 - H(i, 831) * 26); ly = y + 5 + H(i, 832) * 9; tx = lx + (H(i, 834) - 0.5) * 10;
      P.line(g, [lx, ly, lx + (H(i, 833) - 0.5) * 4, ly - 14, tx, ly - 24 - H(i, 835) * 12], i % 2 ? HEDGE.mid2 : HEDGE.mid, 1.5, 0.95, i);
      if (i % 3 === 1) P.mark(g, tx, ly - 27 - H(i, 835) * 12, 9, 2.8, PI / 2 + 0.06, WO[2]);
    }
    plain(g, P.blobPts(x - Q.rx + 26, y + Q.ry + 1, 9, 4, 3, 9, 0.1), ST[1], 3, 0); plain(g, P.blobPts(x - Q.rx + 24.4, y + Q.ry - 0.4, 7, 2.6, 4, 9, 0.1), ST[0], 4, 0);
    plain(g, P.blobPts(x + Q.rx - 12, y + Q.ry - 3, 7, 3.4, 5, 9, 0.1), ST[1], 5, 0);
  }
  function paintClump(g) {                                // tall grass and a few flowers, base at 0,0
    var i, x;
    for (i = 0; i < 16; i++) {
      x = -24 + i * 3.2 + H(i, 851) * 2;
      P.line(g, [x, 0, x + (H(i, 852) - 0.5) * 4, -11, x + (H(i, 853) - 0.5) * 14, -18 - H(i, 854) * 14], i % 3 ? HEDGE.mid : SAP[0], 1.7, 1, i);
    }
    for (i = 0; i < 4; i++) {
      x = -18 + i * 12; P.line(g, [x, 0, x + 1, -22 - i % 2 * 6], HEDGE.mid2, 1.1, 1, i + 20);
      P.mark(g, x + 1, -23 - i % 2 * 6, 7, 2.6, 0.5 + i, BLOOM[i]); P.mark(g, x + 1.2, -23.2 - i % 2 * 6, 6, 2.2, 2 + i, BLOOM[i]); P.mark(g, x + 0.6, -23.6 - i % 2 * 6, 2.4, 1, -0.6, PAL.paper);
    }
  }
  function paintDuck(g, mallard) {                        // swims to the right, its water line at 0,0: cut shapes, then one light
    var body = mallard ? mix(WO[1], ST[1], 0.25) : PAL.paper, head = mallard ? VI[2] : PAL.paper;
    cut(g, [-5, -4.4, -9, -7.2, -4, -1.2], body);
    cut(g, P.blobPts(0, -3.2, 6.2, 3.4, 3, 10, 0.04), body, true);
    if (mallard) { cut(g, [-3, -3.6, 2, -4.4, 3, -2.4, -2.4, -1.4], WO[2], true); cut(g, [2.6, -5.8, 5.6, -5.4, 5.2, -4.4, 2.8, -4.6], PAL.paper); }
    cut(g, P.blobPts(4.6, -7.6, 2.7, 2.6, 4, 9, 0.04), head, true);
    cut(g, [6.6, -8.2, 10, -7.5, 6.8, -6.5], PAL.mustard);
    P.mark(g, 5.4, -8.2, 1.3, 0.8, PI / 2, PAL.ink);
    P.lightSprite(g.canvas, { rim: 0.3, tex: 0.17, shade: 0.22, fade: 0 });
  }

  function pavePark(S) {
    return [bake(S, function (g, a, b) {                   /* the stage: a pale ochre gravel walk; then the lawn in front, sun lying across it */
      var w = P.paint(g, band(a, b, -3, WALK + 6, 3, 0.6), GRAVEL, { seed: 3, rag: 1, amp: 1, under: OC[0], tracks: 0.6, dir: 0.01 }), i, x, k, c;
      P.inside(g, w, function () {
        for (i = floor(a / 260) - 1; i * 260 < b + 260; i++) {
          x = i * 260 + H(i, 5) * 130;
          P.scum(g, [x, 20 + H(i, 6) * 30, x + 140, 14 + H(i, 7) * 30, x + 190, 56 + H(i, 8) * 20, x + 30, 62 + H(i, 9) * 20], OC[0], { seed: i + 2, den: 'thin', dir: 0.02, a: 0.5 });
          P.dry(g, [x + 60, 40 + H(i, 10) * 36, x + 150, 38 + H(i, 11) * 36, x + 250, 42 + H(i, 12) * 36], 5, tint(GRAVEL, 0.5), { seed: i + 4, den: 'thin', a: 0.8 });   // where feet go
        }
        P.scum(g, [a - 20, -3, b + 20, -3, b + 20, 7, (a + b) / 2, 9, a - 20, 6], mix(GRAVEL, SH[1], 0.5), { seed: 4, den: 'thin', dir: 0.01, a: 0.6 });   // the lawn's edge lies on it
        P.scum(g, band(a, b, WALK - 11, WALK + 6, 13, 3), OC[1], { seed: 5, den: 'thin', dir: 0.01, a: 0.45 });
      });
      speckle(g, a, b, 3, WALK - 3, 10, 3, OC[1], 5, 1.5); speckle(g, a, b, 3, WALK - 3, 13, 2, PAL.paper, 9, 1.4); speckle(g, a, b, 3, WALK - 3, 27, 2, mix(WO[1], ST[1], 0.5), 13, 2.2);   // gravel
    }), bake(S, function (g, a, b) {
      var w = P.paint(g, band(a, b, WALK + 2, 306, 21, 1.8), SAP[0], { seed: 21, rag: 2, amp: 2.2, under: OC[0], tracks: 0.7, dir: 0.02 }), i, x, y, k, c, n;
      P.inside(g, w, function () {
        for (i = floor(a / 330) - 1; i * 330 < b + 330; i++) {
          x = i * 330 + H(i, 25) * 160;
          P.scum(g, [x, WALK + 12 + H(i, 26) * 20, x + 210, WALK + 8 + H(i, 27) * 16, x + 300, WALK + 58 + H(i, 28) * 30, x + 60, WALK + 70 + H(i, 29) * 20], PAL.lemonPale, { seed: i + 24, den: 'dry', dir: 0.02, a: 0.7 });   // sun
          P.scum(g, [x + 190, 150 + H(i, 30) * 30, x + 380, 142 + H(i, 31) * 30, x + 420, 190 + H(i, 32) * 30, x + 170, 204], PAL.lemonPale, { seed: i + 25, den: 'thin', dir: 0.02, a: 0.55 });
          P.scum(g, [x - 60, 118 + H(i, 33) * 20, x + 130, 112 + H(i, 34) * 20, x + 170, 150, x - 30, 158], SAP[1], { seed: i + 26, den: 'thin', dir: 0.02, a: 0.6 });
          P.dry(g, [x + 100, 196 + H(i, 35) * 40, x + 250, 192 + H(i, 36) * 40, x + 400, 198 + H(i, 37) * 40], 7, SAP[1], { seed: i + 27, den: 'thin', a: 0.5 });   // the mower's last pass
        }
        P.scum(g, band(a, b, 226, 306, 27, 8), FRONT, { seed: 28, den: 'dry', dir: 0.01, a: 0.7 });   // deeper toward the day bar: a frame under the paper
        P.paint(g, band(a, b, 262, 310, 29, 7), FRONT, { seed: 29, rag: 2, amp: 3, tracks: 0.5, dir: 0.01 });
      });
      for (i = floor(a / 170) - 1; i * 170 < b + 170; i++) {   // flowers in drifts of one colour, no two drifts the same size
        if (H(i, 91) < 0.25) continue;
        x = i * 170 + H(i, 92) * 110; y = WALK + 22 + H(i, 93) * 150; c = BLOOM[floor(H(i, 94) * 5)]; n = 9 + floor(H(i, 95) * 16);
        for (k = 0; k < n; k++) P.mark(g, x + (H(i * 31 + k, 96) + H(i * 31 + k, 97) - 1) * (30 + n * 3), y + (H(i * 31 + k, 98) - 0.5) * (10 + n), 5.4 + H(k, 99) * 3, 2.5, H(i + k, 90) * PI, k % 5 ? c : tint(c, 0.5));
      }
      for (x = floor(a / 31) * 31; x < b; x += 31) { i = x / 31; tuft(g, x + H(i, 891) * 20, WALK + 12 + H(i, 892) * 180, 4 + H(i, 893) * 3, H(i, 894) < 0.5 ? SAP[1] : tint(SAP[0], 0.3)); }
    }), bake(S, function (g, a, b) {                        /* along the back edge and on the grass: benches, bins, flowers, a picnic, a ball */
      var i, x, k, y, w;
      for (i = floor(a / 640) - 1; i * 640 < b + 100; i++) {
        x = i * 640 + 70; if (!calmAt(x) && !calmAt(x + 40)) paintBench(g, x, -2);
        x = i * 640 + 400; if (!calmAt(x)) paintBin(g, x);
      }
      for (x = floor(a / 9) * 9; x < b; x += 9) { i = x / 9; if (H(i, 861) < 0.5 && !calmAt(x)) flowers(g, x, 1, 8, i + 870, BLOOM, 2); }
      for (x = floor(a / 7) * 7; x < b + 7; x += 7) {       // grass creeping over both edges of the walk
        i = x / 7; P.mark(g, x, -0.5, 9 + H(i, 881) * 7, 2.6 + H(i, 882) * 2, (H(i, 887) - 0.5) * 0.3, SAP[0]); P.mark(g, x + 3, WALK + 2.5, 10 + H(i, 883) * 8, 3 + H(i, 884) * 2.4, (H(i, 888) - 0.5) * 0.3, SAP[0]);
        if (H(i, 885) < 0.22) tuft(g, x, 1, 3 + H(i, 886) * 2, SAP[1]);
      }
      for (i = floor(a / 1500) - 1; i * 1500 < b; i++) {
        x = i * 1500 + 860; y = 128;                        // the picnic: a paper cloth with dry coral stripes, a basket, two apples
        P.scum(g, [x - 22, y + 44, x + 120, y + 43, x + 124, y + 51, x - 18, y + 52], mix(SAP[1], PAL.indigo, 0.3), { seed: i, den: 'thin', a: 0.6 });
        w = P.paint(g, [x, y, x + 96, y - 1, x + 116, y + 46, x - 16, y + 47], PAL.paper, { seed: i + 1, rag: 1, amp: 1.2, tracks: 0.15, dir: 0.02 });
        P.inside(g, w, function () {
          for (k = -1; k < 8; k++) if (k !== 3) P.dry(g, [x + k * 16 + 4, y, x + k * 19.6 - 11, y + 47], 6.5, PAL.coral, { seed: i + k, den: 'full' });
          for (k = 0; k < 4; k++) P.dry(g, [x - 16, y + 6 + k * 12, x + 50, y + 6.6 + k * 12, x + 118, y + 6 + k * 12], 4.6, PAL.coral, { seed: i + k + 9, den: 'dry' });
        });
        P.scum(g, P.blobPts(x + 34, y + 31, 22, 3.6, 7, 9, 0.1), SH[1], { seed: 7, den: 'thin', a: 0.7 });
        P.dry(g, [x + 17, y + 10, x + 19, y - 1, x + 30, y - 5, x + 41, y - 1.4, x + 44, y + 10], 2.4, WO[1], { seed: 8, den: 'full' });
        w = P.paint(g, [x + 12, y + 9, x + 48, y + 8, x + 46, y + 30, x + 14, y + 30.6], WO[0], { seed: 9, rag: 0, amp: 0.7, under: OC[0], tracks: 0.4, dir: 0.02, turn: 0.3 });
        P.inside(g, w, function () { for (k = 0; k < 5; k++) P.line(g, [x + 13, y + 14.4 + k * 3.4, x + 30, y + 14 + k * 3.4, x + 47, y + 14.6 + k * 3.4], PAL.pencil, 1, 0.5, k); });
        plain(g, [x + 11, y + 8, x + 49, y + 7.2, x + 48.6, y + 11.6, x + 11.6, y + 12.2], tint(WO[0], 0.3), 10, 0.4);
        cut(g, P.blobPts(x + 64, y + 24, 5.2, 5, 11, 9, 0.05), PAL.coral, true); cut(g, P.blobPts(x + 73, y + 28, 5, 4.8, 12, 9, 0.05), PAL.leaf, true); P.mark(g, x + 62.4, y + 22, 2.6, 1.1, -0.6, PAL.paper);
        x = i * 1500 + 96;                                  // a football left on the grass
        P.scum(g, P.blobPts(x + 2, 139, 12, 2.6, 13, 9, 0.1), mix(SAP[1], PAL.indigo, 0.3), { seed: 13, den: 'thin', a: 0.7 });
        cut(g, P.blobPts(x, 129, 10, 10, 14, 12, 0.03), PAL.paper, true);
        cut(g, [x - 3, 126, x + 3.2, 125.8, x + 5, 131, x, 134.5, x - 5, 131.2], PAL.inkSoft); cut(g, [x - 9.6, 127, x - 7, 123.4, x - 6.4, 129], PAL.inkSoft); cut(g, [x + 7.4, 123.6, x + 9.8, 127.6, x + 7, 128.4], PAL.inkSoft); cut(g, [x - 4, 137.6, x + 4, 137.8, x, 139], PAL.inkSoft);
      }
      // the paper's tooth by material: light on the sunlit walk (the frame's quiet passage), full on the grass
      P.tooth(g, 0.2);
      g.save(); g.beginPath(); g.rect(a - 400, WALK + 5, b - a + 800, 400); g.clip(); P.tooth(g, 0.28); g.restore();
    })];
  }

  /** THE NEST: the shrub bank right behind the stand (Maple Street's recipe): one calm mass with one light, its core the
   *  picture's planned dark from post to post, so the paper-and-lemon awning is the strongest contrast on screen. The
   *  core has no outline of its own: leaves lie in over its edge and dark leaves reach out of it. Rose in bloom on its flanks */
  function nest(g) {
    var i, j, r, n, x, y, a, dx, dy, d, u;
    var core = [412, 4, 406, -40, 420, -90, 412, -122, 434, -146, 470, -140, 506, -154, 546, -147, 580, -151, 592, -116, 588, -74, 598, -38, 590, 4];
    P.foliage(g, [[430, -104, 62, 58], [512, -142, 80, 56], [592, -100, 54, 64], [398, -46, 40, 48], [622, -40, 38, 42], [506, -30, 130, 36]], HEDGE, 37, { gl: [508, -96, 146, 104], rd: 150, d: 44 });
    for (r = [], i = 0; i < core.length; i += 2) r.push(core[i] + (core[i] < 506 ? -9 : 9), core[i + 1] < -100 ? core[i + 1] - 7 : core[i + 1]);
    P.paint(g, r, HEDGE.under, { seed: 2, rag: 2, amp: 3, tracks: 0.6, dir: 0.05, soft: true });
    P.paint(g, core, DARK, { seed: 3, rag: 2, amp: 2.4, tracks: 0.25, dir: 0.9, soft: true });
    P.paint(g, [416, -148, 470, -143, 508, -156, 548, -149, 588, -152, 590, -126, 546, -119, 500, -124, 452, -117, 414, -124], ART.shade(HEDGE.under, 1), { seed: 4, rag: 2, amp: 2, tracks: 0.3, dir: 0.03, soft: true });
    for (i = 2; i < core.length - 4; i += 2) {             // along its two sides and its top, never along the foot
      dx = core[i + 2] - core[i]; dy = core[i + 3] - core[i + 1]; d = Math.sqrt(dx * dx + dy * dy); n = Math.round(d / 8); a = Math.atan2(dy, dx);
      for (j = 0; j < n; j++) {
        u = (j + H(i * 9 + j, 3)) / n; x = core[i] + dx * u; y = core[i + 1] + dy * u; r = H(i * 9 + j, 4);
        d = (i + j) % 3 ? 2 - r * 8 : 1 + r * 4;
        P.mark(g, x + sin(a) * d, y - cos(a) * d, 8 + H(i * 9 + j, 5) * 6, 3.7, a + 1.1 + (H(i * 9 + j, 6) - 0.5) * 1.4, (i + j) % 3 ? (H(i * 9 + j, 7) < 0.4 ? HEDGE.mid2 : HEDGE.under) : DARK);
      }
    }
    for (i = 0; i < 40; i++) {                             // leaves seen in the dark, toward its two sides; the middle stays one quiet dark
      u = H(i, 21); u = i % 2 ? u * u * 0.42 : 1 - u * u * 0.42; x = 416 + u * 172; y = -14 - H(i, 22) * 112;
      P.mark(g, x, y, 8 + H(i, 23) * 6, 3.6, -0.7 + H(i, 24) * 1.2, i % 5 ? mix(DARK, HEDGE.under, 0.34) : HEDGE.under);
    }
    for (i = 0; i < 30; i++) {                             // rhododendron in bloom on the flanks, in odd clusters
      r = i < 17 ? [374 + H(i, 8) * 34, -92 + H(i, 9) * 66] : [606 + H(i, 8) * 40, -78 + H(i, 9) * 52];
      P.mark(g, r[0], r[1], 5 + H(i, 10) * 3.4, 3, H(i, 11) * PI, i % 4 ? RO[0] : tint(RO[0], 0.5));
    }
  }

  function park(S) {
    S.frontCol = FRONT; S.wetCol = PAL.indigo; S.air = AIR; S.puddles = [[18, 78, 190]];
    var BLOSSOM_X = 706, BLOSSOM_OFF = 44;                // the blossom tree: its foot right of the queue, its crown out to the right, so SKY stands above the stand
    var trees = [treeSprite(S, 111, 300, LEAF.fresh, true, { core: 1.4 }), treeSprite(S, 123, 280, LEAF.pink, false, { core: 0.5 }), treeSprite(S, 137, 310, LEAF.deep, false),
      treeSprite(S, 129, 286, LEAF.pink, true, { off: BLOSSOM_OFF, core: 0.5 })];
    var backTrees = [treeSprite(S, 151, 330, hazePal(LEAF.deep, AIR, 0.3), true, { res: 0.7, core: 1.1 }), treeSprite(S, 167, 300, hazePal(LEAF.lime, AIR, 0.32), false, { res: 0.7, core: 0.6 }),
      treeSprite(S, 171, 290, hazePal(LEAF.gold, AIR, 0.26), false, { res: 0.7, core: 0.5 })];
    var midPal = [hazePal(LEAF.pink, AIR, 0.34), hazePal(LEAF.deep, AIR, 0.4), hazePal(LEAF.lime, AIR, 0.4)];
    var lamp = S.sprite(40, 162, 8, 160, bake(S, function (g) { paintLamp(g, 'street'); }));
    var clump = S.sprite(64, 44, 32, 42, bake(S, paintClump));
    var ducks = [S.sprite(26, 18, 12, 15, bake(S, function (g) { paintDuck(g, false); })), S.sprite(26, 18, 12, 15, bake(S, function (g) { paintDuck(g, true); }))];

    /* FAR: two ridges in the place's air, far woods as touches, haze in the valley */
    S.strip({ name: 'woods', p: 0.2, top: 250, bot: 12, res: 0.5, rk: 0.3, haze: 0.34, hazeY: -22, paint: bake(S, function (g, a, b) {
      function ridge(base, amp, wl, sd, col) { for (var p = [], x = floor(a / 24) * 24 - 24; x <= b + 24; x += 24) p.push(x, ridgeTop(x, base, amp, wl, sd)); p.push(b + 40, 14, a - 40, 14); return P.paint(g, p, col, { seed: sd, rag: 2, amp: 4, tracks: 0, soft: true }); }
      var x, y, i, w, far = mix(SAP[0], AIR, 0.66), near = mix(SAP[0], AIR, 0.42);
      ridge(-168, 66, 1150, 41, mix(AIR, CO[1], 0.22));
      w = ridge(-122, 60, 700, 42, far);
      P.inside(g, w, function () { for (i = floor(a / 300) - 1; i * 300 < b + 300; i++) P.scum(g, [i * 300 + 140, -180, i * 300 + 290, -160, i * 300 + 330, -60, i * 300 + 190, -50], mix(VI[0], AIR, 0.6), { seed: i + 3, den: 'thin', a: 0.6, dir: 0.5 }); }, true);
      for (x = floor(a / 26) * 26; x < b; x += 26) {        // far woods along the second ridge: touches, never circles
        i = x / 26; if (H(i, 3) < 0.4) continue;
        y = ridgeTop(x, -122, 60, 700, 42);
        P.mark(g, x, y - 2, 12 + H(i, 4) * 6, 5, -0.2, FAR.mid2); P.mark(g, x + 6, y - 5, 9 + H(i, 5) * 5, 4, 0.1, H(i, 6) < 0.5 ? FAR.mid : FAR.under);
      }
      ridge(-76, 50, 430, 43, near);
      for (x = floor(a / 19) * 19; x < b; x += 19) {
        i = x / 19; if (H(i, 6) > 0.55) continue;
        y = ridgeTop(x, -76, 50, 430, 43);
        P.mark(g, x, y - 3, 12 + H(i, 7) * 8, 6, -0.25, FAR.mid2); P.mark(g, x - 3, y - 7, 9 + H(i, 7) * 6, 4.4, 0.2, H(i, 8) < 0.2 ? mix(RO[0], AIR, 0.4) : FAR.lit);
      }
      P.tooth(g, 0.42);
    }) });
    S.fn(0.2, function (ctx, va, vb, env) { flock(ctx, va, vb, env, 17, -360, -260, 6, lit(PAL.inkSoft)); });

    /* MID: the open meadow on its rise, pale in the air: small trees, the bandstand (the place's one white) */
    S.strip({ name: 'meadow', p: 0.55, top: 190, bot: 8, res: 0.8, rk: 0.25, haze: 0.3, hazeY: -30, paint: [bake(S, function (g, a, b) {
      var x, k, p = [], w, i;
      for (x = floor(a / 20) * 20 - 20; x <= b + 20; x += 20) p.push(x, ridgeTop(x, -72, 40, 860, 21));
      p.push(b + 40, 10, a - 40, 10);
      w = P.paint(g, p, mix(SAP[0], AIR, 0.3), { seed: 21, rag: 2, amp: 3, tracks: 0.4, dir: 0.03 });
      P.inside(g, w, function () {
        for (k = 1; k < 4; k++) { for (p = [], x = floor(a / 60) * 60 - 60; x <= b + 60; x += 60) p.push(x, ridgeTop(x, -72, 40, 860, 21) + k * 15 + (H(x, k) - 0.5) * 4); P.dry(g, p, 6, PAL.lemonPale, { seed: k, den: 'thin', a: 0.8 }); }   // mown swathes following the slope
        for (i = floor(a / 420) - 1; i * 420 < b + 420; i++) { x = i * 420 + H(i, 71) * 200; P.scum(g, [x, -50, x + 220, -58, x + 260, -14, x + 30, -8], mix(SAP[1], AIR, 0.4), { seed: i + 70, den: 'thin', dir: 0.03, a: 0.5 }); }
      });
    }), bake(S, function (g, a, b) {
      var i, x, y, r, k, wl = mix(PAL.paper, AIR, 0.12), ws = mix(CR[1], AIR, 0.45), rf = mix(SI[0], AIR, 0.14), rs = mix(SI[1], AIR, 0.2);
      for (i = floor(a / 150) - 1; i * 150 < b + 150; i++) {
        if (H(i, 61) < 0.4) continue;
        x = i * 150 + H(i, 62) * 90; y = ridgeTop(x, -72, 40, 860, 21) + 4; r = 20 + H(i, 63) * 14;
        P.scum(g, P.blobPts(x + r * 0.5, y + 1.4, r, 3, i, 9, 0.1), mix(SH[1], AIR, 0.3), { seed: i, den: 'thin', a: 0.7 });
        plain(g, [x - 2.4, y, x - 1.4, y - r * 1.1, x + 1.6, y - r * 1.1, x + 2.6, y], mix(WO[1], AIR, 0.3), i + 1, 0.5);
        crown(g, x, y - r * 1.7, r, r * 0.95, i + 60, midPal[i % 4 === 0 ? 0 : i % 3 ? 1 : 2]);
      }
      for (i = floor(a / 2100) - 1; i * 2100 < b + 200; i++) {                                                  // the bandstand on the rise
        x = i * 2100 + 150; y = ridgeTop(x, -72, 40, 860, 21) + 3;
        P.scum(g, [x - 30, y, x + 60, y - 1, x + 78, y + 5, x - 20, y + 6], mix(SH[1], AIR, 0.3), { seed: 3, den: 'thin', a: 0.7 });
        plain(g, [x - 31, y - 20, x - 30, y - 46, x + 31, y - 46.6, x + 31, y - 20], ws, 4, 0.8);                // its inside, in its roof's shade
        plain(g, [x - 35, y, x - 34, y - 8.4, x + 34.6, y - 9, x + 35, y], mix(ST[0], AIR, 0.1), 5, 0.8); plain(g, [x - 35, y, x - 34.8, y - 2.6, x + 35, y - 3, x + 35, y], mix(ST[1], AIR, 0.3), 6, 0.5);
        for (k = 0; k < 5; k++) plain(g, [x - 31 + k * 15.2, y - 8, x - 30.6 + k * 15 + (k === 3 ? 0.8 : 0), y - 46, x - 28 + k * 15 + (k === 3 ? 0.8 : 0), y - 46, x - 28.2 + k * 15.2, y - 8], wl, 7 + k, 0.4);
        plain(g, [x - 34, y - 21.6, x + 34, y - 22.2, x + 34, y - 19.8, x - 34, y - 19.4], wl, 13, 0.5);
        for (k = 0; k < 9; k++) if (k !== 6) P.line(g, [x - 27 + k * 7.4, y - 20, x - 27.4 + k * 7.4, y - 9], wl, 1, 0.9, k);   // the rail's spindles, one gone
        plain(g, [x + 18, y - 64, x + 42, y - 45, x + 47, y - 44.4, x + 21, y - 64.6], rs, 14, 0.6);
        P.paint(g, [x - 44, y - 44, x - 19, y - 64.6, x + 18.6, y - 65.4, x + 43, y - 45.4, x, y - 43], rf, { seed: 15, rag: 1, amp: 1.4, under: OC[0], tracks: 0.4, dir: 1.35 });
        P.paint(g, [x - 18, y - 64, x + 0.6, y - 77, x + 18, y - 64.6], mix(SI[1], AIR, 0.2), { seed: 16, rag: 1, amp: 1, tracks: 0.3, dir: 1.2 });
        plain(g, [x - 44, y - 44.6, x + 43, y - 46, x + 43, y - 42.6, x - 44, y - 41.4], wl, 17, 0.6);          // fascia
        P.line(g, [x + 0.4, y - 76, x + 0.6, y - 88], wl, 1.6, 1, 18); cut(g, [x + 1, y - 88, x + 13, y - 84.6, x + 1, y - 81], PAL.coral);
      }
      P.tooth(g, 0.42);
    })] });

    S.fn(0.55, function (ctx, va, vb, env) {              // a kite over the meadow: four cut papers and a tail of bows
      var a = (1 - LT.night / 0.6) * (1 - LT.wet * 2), i, x, y, t = env.reduced ? 2 : env.t, w = env.wind || 0, k, px, py, ax, ay, s;
      var bows = [PAL.berry, PAL.sky, PAL.mustard, PAL.coral];
      if (a <= 0.02) return;
      for (i = floor(va / 1300) - 1; i * 1300 < vb + 300; i++) {
        ax = i * 1300 + 250; ay = ridgeTop(ax, -72, 40, 860, 21) - 4;
        x = ax + 110 + w * 60 + sin(t * 0.5 + i) * 16; y = -318 + cos(t * 0.4 + i) * 10 - abs(w) * 14;
        ctx.globalAlpha = min(1, a) * 0.6; ctx.strokeStyle = lit(PAL.inkSoft); ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(lerp(ax, x, 0.7), ay - 40, x, y + 16); ctx.stroke();
        ctx.globalAlpha = min(1, a);
        ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35 + w * 0.3 + sin(t * 0.9 + i) * 0.1);
        ctx.fillStyle = lit(PAL.coral); ctx.beginPath(); ctx.moveTo(0.4, -19); ctx.lineTo(13.6, -0.6); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lit(PAL.mustard); ctx.beginPath(); ctx.moveTo(0.4, -19); ctx.lineTo(-12.4, 0.8); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lit(PAL.sky); ctx.beginPath(); ctx.moveTo(-12.4, 0.8); ctx.lineTo(-0.6, 21); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lit(PAL.coralDeep); ctx.beginPath(); ctx.moveTo(13.6, -0.6); ctx.lineTo(-0.6, 21); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        s = w >= 0 ? 1 : -1;
        ctx.strokeStyle = lit(PAL.paper); ctx.lineWidth = 0.9; ctx.beginPath(); px = 0; py = 20; ctx.moveTo(px, py);     // tail
        for (k = 1; k <= 6; k++) { px = -k * 3 * s + sin(t * 3 + k * 1.2 + i) * 3; py = 20 + k * 8; ctx.lineTo(px, py); }
        ctx.stroke();
        for (k = 2; k <= 6; k += 2) { ctx.fillStyle = lit(bows[k % 4]); K.mark(ctx, -k * 3 * s + sin(t * 3 + k * 1.2 + i) * 3, 20 + k * 8, 6.4, 3, 0.4 * s); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    });

    S.fn(0.85, function (ctx, va, vb, env) {              // the tree line: one mass on the left, open over the stand
      for (var i = floor(va / 200) - 2, x; i * 200 < vb + 400; i++) {
        if (H(i, 133) < 0.28) continue;
        x = i * 200 + 40 + (H(i, 131) - 0.5) * 70;
        if (x > 420 && x < 640) continue;                 // leave open sky above the stand
        putLean(ctx, backTrees[floor(H(i, 134) * 3)], x, -58, 0.88 + H(i, 132) * 0.26, swayAt(x, env) * 6);
      }
    });

    /* MAIN: the lawn up to its low rise, a path wandering off, the pond, flower beds, the nest */
    S.strip({ name: 'lawn', p: 1, top: 230, bot: 4, rk: 0.12, paint: [bake(S, function (g, a, b) {
      var i, x, p = [], w;
      for (x = floor(a / 20) * 20 - 20; x <= b + 20; x += 20) p.push(x, lawnTop(x));
      p.push(b + 40, 6, a - 40, 6);
      w = P.paint(g, p, SAP[0], { seed: 31, rag: 2, amp: 2.4, tracks: 0.7, dir: 0.02 });
      P.inside(g, w, function () {
        for (i = floor(a / 230) - 1; i * 230 < b + 230; i++) {
          x = i * 230 + H(i, 33) * 120;
          P.scum(g, [x, -62, x + 150, -66, x + 190, -40, x + 20, -34], PAL.lemonPale, { seed: i + 34, den: 'dry', dir: 0.03, a: 0.6 });          // lemon-pale charged into the lawn
          P.scum(g, [x + 90, -26, x + 240, -30, x + 250, -4, x + 100, -2], SAP[1], { seed: i + 35, den: 'thin', dir: 0.02, a: 0.5 });
        }
        P.scum(g, band(a, b, -82, -58, 37, 3), mix(SAP[0], AIR, 0.5), { seed: 36, den: 'thin', dir: 0.02, a: 0.7 });   // air lying on the rise
        for (i = floor(a / 1700) - 1; i * 1700 < b + 300; i++) {                                                // a second path wandering off, narrowing as it goes
          x = i * 1700 - 10;
          P.paint(g, [x - 2, 6, x + 16, -18, x + 60, -34, x + 118, -48, x + 150, -84, x + 163, -84, x + 146, -40, x + 96, -26, x + 70, -12, x + 58, 6], GRAVEL, { seed: i + 38, rag: 1, amp: 1.4, under: OC[0], tracks: 0.5, dir: 0.5 });
        }
      });
      for (x = floor(a / 44) * 44; x < b; x += 44) { i = x / 44; if (!calmAt(x) && H(i, 65) < 0.5) tuft(g, x + H(i, 66) * 30, -8 - H(i, 67) * 44, 4, SAP[1]); }
      for (i = floor(a / 210) - 1; i * 210 < b + 210; i++) {   // daisies and buttercups in drifts, away from the queue
        x = i * 210 + H(i, 51) * 150; if (calmAt(x) || H(i, 52) < 0.3) continue;
        for (w = 0; w < 9; w++) P.mark(g, x + (H(i * 13 + w, 53) - 0.5) * 60, -8 - H(i * 13 + w, 54) * 40, 3.4, 1.5, H(w, 55) * PI, i % 2 ? PAL.paper : PAL.mustard);
      }
    }), bake(S, function (g, a, b) {
      for (var i = floor(a / POND.every) - 1, x; i * POND.every < b + 300; i++) {
        paintPond(g, POND.x + i * POND.every);
        x = i * POND.every + 128; flowerBed(g, x, -24, 44, 8, i + 3); flowerBed(g, x + POND.every - 760, -22, 40, 7, i + 5);
      }
    }), bake(S, function (g, a, b) {
      nest(g);
      for (var k = 0; k < 9; k++) tuft(g, (k < 5 ? 390 : 586) + k * 4 + H(k, 3) * 8, 3, 3.4 + H(k, 4) * 2, k % 2 ? HEDGE.mid : HEDGE.mid2);
      P.tooth(g, 0.28);
    })] });

    S.fn(1, function (ctx, va, vb, env) {                 // ducks and glints on the pond, butterflies, fireflies, the big trees
      var i, k, x, y, u, t = env.reduced ? 4 : env.t, Q = POND, px, dir, ff = clamp((LT.night - 0.2) * 3, 0, 1) * (1 - LT.wet);
      for (i = floor(va / Q.every) - 1; i * Q.every < vb + 300; i++) {
        px = Q.x + i * Q.every;
        if (px + Q.rx < va || px - Q.rx > vb) continue;
        ctx.fillStyle = lit(PAL.paper, 0.3);
        for (k = 0; k < 12; k++) {                        // glints: short level streaks of paper
          u = env.reduced ? 0.5 : sin(t * (1.6 + H(k, 901)) + k * 1.9); if (u <= 0) continue;
          ctx.globalAlpha = u * u * (0.75 - LT.night * 0.4);
          ctx.fillRect(px - Q.rx * 0.78 + H(k, 902) * Q.rx * 1.56, Q.y - Q.ry * 0.55 + H(k, 903) * Q.ry * 1.1, 5 + H(k, 904) * 7, 0.9);
        }
        ctx.globalAlpha = 1;
        for (k = 0; k < 3; k++) {                         // ducks
          u = t * (0.1 + k * 0.03) + k * 2.1; x = px + sin(u) * Q.rx * (0.5 - k * 0.1) + (k - 1) * 22; y = Q.y - 2 + (k - 1) * 6 + sin(t * 2 + k) * 0.4; dir = cos(u) >= 0 ? 1 : -1;
          ctx.fillStyle = lit(PAL.paper, 0.3); ctx.globalAlpha = 0.6;
          K.mark(ctx, x - dir * 11, y + 1.4, 12, 0.8, -dir * 0.14); K.mark(ctx, x - dir * 10.6, y + 3.6, 11, 0.8, dir * 0.16);   // its wake
          ctx.globalAlpha = 1;
          if (dir > 0) put(ctx, ducks[k === 1 ? 1 : 0], x, y + 3.3, 1); else putFlip(ctx, ducks[k === 1 ? 1 : 0], x, y + 3.3, 1);
        }
      }
      butterflies(ctx, va, vb, env, 7, -24, 54, 911);
      if (ff > 0.02) {                                    // fireflies at dusk: a soft dab of lime and a touch of pale lemon
        for (k = 0; k < (env.reduced ? 7 : 20); k++) {
          x = va + H(k, 921) * (vb - va) + sin(t * 0.33 + k * 1.7) * 26; y = -14 - H(k, 922) * 110 + sin(t * 0.5 + k * 1.3) * 12;
          u = env.reduced ? 0.7 : 0.5 + 0.5 * sin(t * (1.3 + H(k, 923)) + k * 2.3);
          P.dab(ctx, PAL.lime, x, y, 9, 9, ff * u * u * 0.55); P.dab(ctx, PAL.lemonPale, x, y, 2.4, 2.4, ff * u);
        }
      }
      ctx.globalAlpha = 1;
      for (i = floor(va / 620) - 1; i * 620 < vb + 620; i++) {               // big trees framing the view; the blossom tree is placed by hand
        x = i === 1 ? BLOSSOM_X : i * 620 + 20 + (H(i, 141) - 0.5) * 60;
        if (calmAt(x) && i !== 1) continue;
        u = i === 1 ? BLOSSOM_OFF : 0;
        shade(ctx, x + 16 + u * 0.5, -10, 76, 7, 250, VIOLET); caster(S, x + u, -12, 205, 96);
        putLean(ctx, trees[i === 1 ? 3 : ((i % 3) + 3) % 3], x, -12, i === 1 ? 1 : 0.95 + H(i, 142) * 0.15, swayAt(x, env) * 7);
      }
    });

    S.strip({ name: 'path', p: 1, top: 48, bot: 300, ground: true, rk: 0.25, paint: pavePark(S) });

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
