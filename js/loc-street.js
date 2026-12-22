/* Squeeze Street — loc-street.js: Maple Street, one of the five places behind the stand.
 * js/backdrops.js is the engine (how a place is built from strips, sprites and passes is described at its top) and
 * js/backdrops-kit.js the shared painters; both are borrowed by name from SS.Backdrops.kit just below. Paint is laid with
 * SS.Paint (js/paint.js); the look is "Gouache in Lemon Light" (the art contract at the top of that file).
 * Coordinates inside painters: x = world x, y = 0 on the back edge of the walkway, negative is up.
 *
 * The picture (art bible 6.2, 6.3), left to right: a large cream house with a sagging sienna roof and a long porch; the
 * gap, where a tall hedge stands right behind the stand with far hills over it; a pale blue house half behind a maple.
 *   STAGE      the pavement: the palest ground, level brush, joints in pencil
 *   HUSH BAND  what is behind heads (y -150..0): the cream house's wall in its porch's shade, the pale blue wall, lawn
 *   NEST       the hedge at x 384..640: one calm green mass, its core the picture's planned dark
 * The hill, far-house and hero lots are drawn by hand; lots further along come from the same two builders with other
 * measures. Trees, hedges, the fence, windows, lamps and cars are the kit's: they are called here, never copied.
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, clamp = SS.clamp, lerp = SS.lerp;
  var PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, floor = Math.floor, min = Math.min, max = Math.max;
  var WALK = W.SIDEWALK_H;
  var K = SS.Backdrops.kit, P = SS.Paint, ART = SS.ART, PAL = ART.pal, mix = ART.mix, tint = ART.tint;
  // from the engine (js/backdrops.js)
  var H = K.H, LT = K.LT, lit = K.lit, put = K.put, putLean = K.putLean, putFlip = K.putFlip, contact = K.contact,
    caster = K.caster, shade = K.shade, swayAt = K.swayAt;
  // shared painters (js/backdrops-kit.js)
  var ridgeTop = K.ridgeTop, LEAF = K.LEAF, hazePal = K.hazePal, treeSprite = K.treeSprite, bush = K.bush, tuft = K.tuft,
    flowers = K.flowers, hedge = K.hedge, pickets = K.pickets, win = K.win, BIKE_K = K.BIKE_K, carSprite = K.carSprite,
    putCar = K.putCar, carLights = K.carLights, flock = K.flock, butterflies = K.butterflies, smoke = K.smoke,
    calmAt = K.calmAt, paintLamp = K.paintLamp, lampRow = K.lampRow;

  /* ================================================================== MAPLE STREET */
  // the place's pigments, each as [lit, shade, dark] (art bible 2.2, 2.5): cream, sap and one rose; sienna roofs, the
  // one cerulean house, stone to walk on, wood, and shade for the road
  var CR = ART.tones('cream'), SI = ART.tones('sienna'), CE = ART.tones('cerulean'), SAP = ART.tones('sap'), VI = ART.tones('viridian'),
    ST = ART.tones('stone'), WO = ART.tones('wood'), RO = ART.tones('rose'), OC = ART.tones('ochre'), SH = ART.tones('shade'), CO = ART.tones('cobalt');
  var AIR = '#cfd3ee';                                    // Maple Street's far plane
  // foliage sets of art bible 8 (the World Kit's to own: take its export here once it has one)
  var HEDGE = { under: '#457c66', mid: '#66a06e', mid2: '#508a6a', lit: '#a9cc80', rim: '#e6ec9e', cool: '#5878a4' };
  var FAR = { under: '#8fb0a0', mid: '#a3c29c', mid2: '#94b6a6', lit: '#cbdcaa', rim: '#ecebc0', cool: '#9aaccc' };
  var ROAD = PAL.asphalt, ROAD_DK = mix(PAL.asphalt, PAL.indigo, 0.3), TYRE = SH[2];
  var BOARD = mix(WO[0], CR[0], 0.5), YARD_HEDGE = hazePal(LEAF.hedge, AIR, 0.28);   // what stands behind heads is kept pale and quiet
  var LAWN = -40, PITCH = 516, NEST0 = 388, NEST1 = 626;

  /** a painter as a bake: SS.Paint's units are set for this canvas, and given back whatever happens */
  function bake(S, fn) {
    return function (g, a, b) {
      P.begin(g, g.getTransform().a, a || 0, S.dpr);
      try { fn(g, a, b, S); } finally { P.end(); }
    };
  }
  /** a band a street long, drawn by hand: its top edge wanders by j with a point every 64 units or so (a ruled edge is the old game) */
  function band(a, b, y0, y1, sd, j) {
    for (var p = [], i = floor(a / 64) - 1; i * 64 <= b + 64; i++) p.push(i * 64 + (H(i, sd) - 0.5) * 30, y0 + (H(i, sd + 1) - 0.5) * 2 * j);
    p.push(b + 90, y1, a - 90, y1);
    return p;
  }
  function plain(g, pts, col, sd, amp) { return P.paint(g, pts, col, { seed: sd, ragPx: 0, amp: amp == null ? 0.5 : amp, tracks: 0 }); }   // a cut fill: costs one fill
  /** how strongly the cast shadows lie right now: 0.3 in full sun, gone under cloud, in rain and at night */
  function sunA(env) {
    var L = P.light(env), w = env.weather || {};
    return 0.3 * clamp(L.sun * 8, 0, 1) * (1 - clamp(L.night * 2.2, 0, 1)) * (1 - L.wet) * (1 - 0.75 * SS.smooth(((w.cloud || 0) - 0.3) / 0.6));
  }

  /* ---- the lots. 0 is the cream house, 1 the pale blue one; the rest take their measures from their number ---- */
  function lot(i) {
    var sd = i * 31 + 5, L;
    if (i === 0) L = { x: 104, A: true, kx: 1, ky: 1, lean: -1.6, porch: true, dormer: true, wall: CR, dc: RO };
    else if (i === 1) L = { x: 640, A: false, kx: 1, ky: 1, lean: 1.2, wall: CE, dc: OC, box: true };
    else L = { x: 104 + i * PITCH + (H(sd, 9) - 0.5) * 50, A: H(sd, 2) < (i & 1 ? 0.3 : 0.75), kx: 0.82 + H(sd, 1) * 0.24, ky: 0.8 + H(sd, 3) * 0.22, lean: (H(sd, 4) - 0.5) * 4,
      porch: H(sd, 7) < 0.45, dormer: H(sd, 8) < 0.5, wall: H(sd, 5) < 0.6 ? CR : ST, dc: [WO, OC, ST][floor(H(sd, 6) * 3)], box: H(sd, 10) < 0.5, sh: H(sd, 11) < 0.5 };
    L.i = i; L.sd = sd; L.w = (L.A ? 284 : 252) * L.kx; L.door = L.x + (L.A ? 127 : 153) * L.kx;
    return L;
  }
  function eachLot(a, b, fn) { for (var i = floor((a - 104) / PITCH) - 1; 104 + i * PITCH < b + 80; i++) fn(lot(i)); }

  /* A house is painted in six layers, back to front, and a strip step paints ONE layer of every house: the colours of a
   * layer are few, so their brush tiles are made once a step. k = 0 roofs behind · 1 walls in shade · 2 lit walls ·
   * 3 roofs in front · 4 doors, windows, posts (crisp) · 5 planting · 9 its cast shadows (into the lot's shadow sprite).
   * Measures are in house units: u to the right from the wall's left foot, v up from the lawn. */
  function house(g, S, L, k) {
    var kx = L.kx, ky = L.ky, sd = L.sd, WL = L.wall, D = L.dc, i, w, c, u, v, hero = L.i === 0 || L.i === 1;
    function X(u, v) { return L.x + u * kx + L.lean * v / 100; }
    function Y(v) { return LAWN - v * ky; }
    function M(a) { for (var r = [], j = 0; j < a.length; j += 2) r.push(X(a[j], a[j + 1]), Y(a[j + 1])); return r; }
    function wall(pts, tone, dir) { return P.paint(g, M(pts), WL[tone], { seed: sd + pts[0], rag: 1, amp: 1.3, under: tone ? null : SI[0], tracks: tone ? 0.65 : 0.4, dir: dir || 0.03 }); }
    function roof(pts, tone, dir, s) { return P.paint(g, M(pts), SI[tone], { seed: sd + s, rag: 1, amp: 2, under: tone ? null : OC[0], tracks: tone ? 0.65 : 0.5, dir: dir }); }
    /** clapboards: one dry line a board, never ruled, some stop short; then a charge of another colour dragged in */
    function boards(wp, u0, u1, v0, v1, charge) {
      P.inside(g, wp, function () {
        var j = 0, vv = v0 + 9, col = ART.shade(WL[0], 0.5);
        for (; vv < v1; j++, vv += 10 + 5 * H(sd + j, 61)) P.dry(g, M([u0 + H(sd + j, 62) * 30, vv, (u0 + u1) / 2 + (H(sd + j, 63) - 0.5) * 40, vv + (H(sd + j, 64) - 0.5) * 2.2, u1 - H(sd + j, 65) * 44, vv + (H(sd + j, 66) - 0.5) * 2.2]), 1.1, col, { seed: sd + j, den: 'dry', a: 0.75 });
        if (charge) P.scum(g, M([u0, v0, u0 + (u1 - u0) * 0.5, v0 + (v1 - v0) * 0.42, u0 + (u1 - u0) * 0.3, v0 + (v1 - v0) * 0.7, u0, v0 + (v1 - v0) * 0.6]), charge, { seed: sd + 14, den: 'thin', dir: 0.3, a: 0.5 });
      });
    }
    /** roof courses as a few sagging dry strokes, the sunny end scumbled lighter, one patch of newer tiles */
    function tiles(wp, u0, u1, v0, v1) {
      P.inside(g, wp, function () {
        for (var j = 1; j < 4; j++) { var vv = lerp(v0, v1, j / 4 + (H(sd + j, 71) - 0.5) * 0.08); P.dry(g, M([u0 - 6, vv - 2, (u0 + u1) / 2, vv - 4 - H(sd + j, 72) * 3, u1 + 6, vv + 1]), 1.5, ART.shade(SI[0], 0.5), { seed: sd + j + 30, den: 'dry', a: 0.8 }); }
        P.scum(g, M([u0 - 8, v0, u0 + (u1 - u0) * 0.55, v0 + 4, u0 + (u1 - u0) * 0.4, v1 - 8, u0, v1]), tint(SI[0], 0.3), { seed: sd + 17, den: 'dry', dir: 0.05, a: 0.75 });
        P.scum(g, M([u1 - 60, v0 + 14, u1 - 30, v0 + 16, u1 - 34, v0 + 34, u1 - 58, v0 + 30]), SI[1], { seed: sd + 18, den: 'dry', dir: 1.3, a: 0.6 });
      });
    }
    function chimney(u, v0, v1) {
      plain(g, M([u + 11, v0, u + 11, v1 + 1, u + 17, v1 - 1, u + 17, v0]), ST[1], sd + 3);
      P.paint(g, M([u, v0, u, v1, u + 11, v1 + 1, u + 11, v0]), ST[0], { seed: sd + 2, rag: 1, amp: 1, tracks: 0.3, dir: 1.5 });
      plain(g, M([u - 3, v1 - 1, u - 3, v1 + 4, u + 20, v1 + 4, u + 20, v1 - 2]), SI[1], sd + 4);
      S.smokes.push({ x: X(u + 8, v1), y: Y(v1 + 8), on: H(sd, 6) < 0.6 });
    }
    function door(u, v0, wd, ht, shady) {                 // frame, leaf, a planned dark in its glass, knob, lantern, two steps
      plain(g, M([u - 3, v0, u - 3, v0 + ht + 3, u + wd + 3, v0 + ht + 3, u + wd + 3, v0]), shady ? ST[1] : PAL.paper, sd + 50, 0.6);
      P.paint(g, M([u, v0, u, v0 + ht, u + wd, v0 + ht, u + wd, v0]), D[shady ? 1 : 0], { seed: sd + 51, rag: 1, amp: 0.6, tracks: 0.5, dir: 1.55 });
      plain(g, M([u + 3.5, v0 + ht * 0.62, u + 3.5, v0 + ht - 4, u + wd - 3.5, v0 + ht - 4, u + wd - 3.5, v0 + ht * 0.62]), WO[2], sd + 52);
      plain(g, M([u + 3.5, v0 + 6, u + 3.5, v0 + ht * 0.52, u + wd - 3.5, v0 + ht * 0.52, u + wd - 3.5, v0 + 6]), D[shady ? 2 : 1], sd + 53);
      P.mark(g, X(u + wd - 4.6, v0 + ht * 0.5), Y(v0 + ht * 0.5), 3, 1.6, 0.4, PAL.gold);
      plain(g, M([u - 9, v0 + ht * 0.6, u - 9, v0 + ht * 0.6 + 9, u - 5, v0 + ht * 0.6 + 9, u - 5, v0 + ht * 0.6]), SH[2], sd + 54);
      S.light(X(u - 8.6, v0 + ht * 0.6 + 8), Y(v0 + ht * 0.6 + 8), 3.2 * kx, 6 * ky, { thr: 0.3, c: PAL.warmLight, g: 30, gc: PAL.warmLight });
      S.light(X(u + 3.5, v0 + ht - 4), Y(v0 + ht - 4), (wd - 7) * kx, (ht * 0.38 - 4) * ky, { thr: 0.32 + H(sd, 21) * 0.2, c: PAL.warmLight, k: 0.8 });
      plain(g, M([u - 9, v0 - 8, u - 9, v0 - 3, u + wd + 9, v0 - 3, u + wd + 9, v0 - 8]), tint(ST[0], 0.4), sd + 55, 0.6);
      plain(g, M([u - 13, v0 - 13, u - 13, v0 - 8, u + wd + 13, v0 - 8, u + wd + 13, v0 - 13]), ST[0], sd + 56, 0.6);
    }
    function pane(u, vTop, wd, ht, o) { win(g, S, X(u, vTop), Y(vTop), wd * kx, ht * ky, o); }
    function shadow(pts, s, o) { P.cast(g, M(pts), 1, o || { seed: sd + s, rag: 2.4, amp: 1.2 }); }

    if (L.A) {                                            /* ---- a wing with its roof to the street, a gabled bay, a long porch or a stoop ---- */
      var pv = L.porch ? 97 : 0;
      if (k === 0) {
        chimney(44, 196, 236);
        w = roof([-8, 124, 6, 206, 86, 201, 170, 207, 174, 128, 86, 123], 0, 1.35, 13);
        tiles(w, -8, 172, 126, 204);
        roof([211, 238, 227, 242, 293, 158, 277, 154], 1, 0.9, 15);
      } else if (k === 1) {
        wall([268, 0, 284, 3, 284, 158, 268, 160], 1, 0.35);
        if (L.porch) {                                    // the whole ground floor stands in the porch's shade: the hush band
          w = wall([8, 0, 8, 100, 268, 100, 268, 0], 1);
          P.inside(g, w, function () {
            P.hatch(g, M([8, 0, 8, 100, 268, 100, 268, 0]), { seed: sd + 13, dir: -1.0, gap: 7, a: 0.26, shade: true });
            P.scum(g, M([8, 78, 8, 100, 268, 100, 268, 80, 140, 74]), WL[2], { seed: sd + 19, den: 'thin', dir: 0.02, a: 0.55 });   // darkest right under the porch roof
          });
        }
      } else if (k === 2) {
        w = wall([8, L.porch ? 104 : 0, 8, 128, 168, 128, 168, L.porch ? 104 : 0], 0);
        if (!L.porch) boards(w, 8, 168, 0, 126, hero ? RO[0] : null);
        if (L.dormer) plain(g, M([72, 148, 72, 176, 97, 176, 97, 148]), WL[0], sd + 21, 0.8);
        w = wall([164, pv, 164, 158, 211, 238, 268, 158, 268, pv], 0);
        boards(w, 164, 268, pv, 226, RO[0]);
      } else if (k === 3) {
        roof([152, 139, 211, 243, 211, 232, 159, 141], 0, -1.05, 23);                                           // the bay's barge boards
        roof([211, 243, 281, 139, 274, 141, 211, 232], 0, 0.95, 24);
        if (L.dormer) roof([64, 172, 85, 192, 104, 173, 100, 170, 85, 184, 68, 169], 0, 1.3, 25);
        if (L.porch) {
          plain(g, M([2, 83, 2, 93, 280, 94, 280, 85, 150, 82]), mix(WL[1], WL[2], 0.55), sd + 26, 1);             // the porch's ceiling: deep, but no hard bar over heads
          w = roof([-6, 93, 3, 111, 140, 108.5, 277, 112, 288, 94, 140, 90], 0, 1.4, 27);
          P.inside(g, w, function () { P.scum(g, M([-6, 92, 120, 92, 100, 112, 0, 112]), tint(SI[0], 0.3), { seed: sd + 28, den: 'dry', dir: 0.05, a: 0.7 }); });
        } else roof([105, 80, 111, 96, 148, 97, 155, 81], 0, 1.4, 27);
      } else if (k === 4) {
        if (L.porch) {
          P.paint(g, M([-6, 89.5, -6, 93.6, 288, 94.6, 288, 90.5]), PAL.paper, { seed: sd + 40, rag: 0, amp: 0.6, tracks: 0 });   // fascia
          plain(g, M([0, 0, 0, 8, 280, 8, 280, 0]), ST[0], sd + 41, 0.8);
          for (i = 0, u = [2, 57, 103, 148, 207, 273]; i < 6; i++) plain(g, M([u[i], 8, u[i] + (i === 3 ? 2.2 : 0.4), 90, u[i] + 7.4 + (i === 3 ? 2.2 : 0), 90, u[i] + 7, 8]), i === 4 ? CR[0] : PAL.paper2, sd + 42 + i, 0.6);   // the fourth post leans
        }
        door(114, L.porch ? 8 : 5, 25, 64, L.porch);
        c = L.porch ? { trim: ST[1], curt: true, g0: CE[1], g1: CE[1] } : { trim: PAL.paper, curt: true, sh: L.sh ? CO[1] : null, box: L.box ? WO[0] : null };
        pane(24, 72, 26, 38, c); pane(68, 71, 25, 38, c);
        pane(194, 73, 42, 40, L.porch ? { trim: ST[1], curt: true, nx: 3, g0: CE[1], g1: CE[1] } : { trim: PAL.paper, curt: true, nx: 3 });
        pane(199, 191, 30, 40, { trim: PAL.paper, curt: true, sh: CO[1] });
        pane(205, 217, 12, 14, { trim: PAL.paper, nosill: true, nx: 1, glow: 16 });
        if (L.dormer) pane(78, 171, 13, 17, { trim: PAL.paper, nosill: true, nx: 1, glow: 18 });
      } else if (k === 5) {
        for (i = 0, u = [20, 66, 178, 238]; i < 4; i++) bush(g, X(u[i], 0), LAWN + 2, 30 + H(sd, i + 50) * 10, 20 + H(sd, i + 54) * 8, sd + i, LEAF.hedge);
        if (!calmAt(L.x)) flowers(g, X(150, 0), LAWN + 3, 44, sd + 7, [PAL.berry, PAL.paper, RO[0]], 7);
      } else {
        shadow([159, 141, 211, 232, 217, 224, 170, 141], 1);                                                    // under the sunward barge board
        shadow([8, 128, 168, 128, 168, 120, 122, 123, 64, 117, 8, 122], 2);                                               // under the wing's eave
        if (L.dormer) shadow([97, 176, 97, 150, 113, 141, 113, 166], 4);
        if (!L.porch) shadow([111, 80, 155, 81, 164, 64, 121, 64], 5);
        shadow([268, 0, 284, 3, 340, -22, 300, -30], 6, { seed: sd + 6, rag: 4, amp: 2, soft: true });          // the house, across its lawn
      }
    } else {                                              /* ---- two storeys under a hipped roof, a hood over the door ---- */
      if (k === 0) {
        chimney(142, 206, 252);
        roof([168, 222, 250, 160, 264, 166], 1, 0.9, 15);
        w = roof([-10, 161, 50, 222, 110, 218.5, 168, 223, 250, 160, 120, 158], 0, 1.35, 13);
        tiles(w, -8, 240, 162, 220);
      } else if (k === 1) wall([236, 0, 252, 3, 252, 160, 236, 163], 1, 0.35);
      else if (k === 2) {
        w = wall([0, 0, 0, 163, 236, 163, 236, 0], 0);
        boards(w, 0, 236, 0, 160, WL === CR ? RO[0] : CR[0]);
      } else if (k === 3) roof([128, 80, 134, 95, 172, 96, 180, 81], 0, 1.4, 27);
      else if (k === 4) {
        door(141, 5, 24, 68, false);
        c = { trim: PAL.paper, curt: true, sh: L.sh ? CO[1] : null };
        pane(20, 142, 26, 40, c); pane(99, 141, 21, 39, { trim: PAL.paper, curt: true, box: L.box ? WO[0] : null, nx: 1 }); pane(186, 143, 26, 40, c);   // the middle one is the odd one
        pane(22, 74, 44, 42, { trim: PAL.paper, curt: true, nx: 3 }); pane(92, 73, 24, 41, { trim: PAL.paper, curt: true });
        pane(196, 70, 24, 38, { trim: PAL.paper, curt: true });
      } else if (k === 5) {
        for (i = 0, u = [12, 74, 112, 202]; i < 4; i++) bush(g, X(u[i], 0), LAWN + 2, 28 + H(sd, i + 50) * 12, 18 + H(sd, i + 54) * 8, sd + i, LEAF.hedge);
        if (!calmAt(L.x)) flowers(g, X(40, 0), LAWN + 3, 50, sd + 7, [PAL.berry, PAL.paper, RO[0]], 8);
      } else {
        w = P.wob(M([0, 0, 0, 163, 236, 163, 236, 0]), 1.3 * P.u, sd);
        shadow([0, 163, 236, 163, 236, 153, 160, 150, 70, 154, 0, 151], 1);                                     // under the eave: one shape, its lower edge uneven
        shadow([134, 80, 180, 81, 190, 62, 144, 62], 2);                                                        // the door's hood
        shadow([236, 0, 252, 3, 308, -22, 268, -30], 6, { seed: sd + 6, rag: 4, amp: 2, soft: true });
        if (L.i === 1) P.inside(g, w, function () {         // the maple's shade on the wall, dappled: one shape with leaf-shaped sun holes, never a panel
          P.cast(g, P.blobPts(X(92, 70), Y(72), 88, 62, 5, 17, 0.34), 1, { seed: 41, rag: 5, soft: true });
          g.globalCompositeOperation = 'destination-out';
          for (i = 0; i < 46; i++) P.mark(g, X(6 + H(i, 61) * 180, 60), Y(6 + H(i, 62) * 132), 10 + H(i, 63) * 17, 3.4 + H(i, 64) * 5, -0.6 + H(i, 65) * 0.7, PAL.ink);
          g.globalCompositeOperation = 'source-over';
        });
      }
    }
  }

  /** what stands in the garden between house i and the next: a back fence or hedge, and a swing, a washing line or a shed */
  function yard(g, S, i) {
    var A = lot(i), xa = A.x + A.w - 4, xb = lot(i + 1).x + 4, x = (xa + xb) / 2, kind = i === -1 ? 0 : i === 1 ? 2 : i === 2 ? 1 : floor(H(i, 43) * 3), k, p, px, t, w;
    if (i === 0) return;                                  // the nest stands in this one
    if (H(i, 41) < 0.5) {                                 // a board fence: one shape with a hand-cut top, a board short, joints in pencil
      for (p = [xa, LAWN + 2], px = xa, k = 0; px < xb; k++) { t = LAWN - 42 - H(i * 7 + k, 44) * 5 + (H(i, 45) * 9 % 9 < 1 && k === 5 ? 15 : 0); w = 8 + H(i * 7 + k, 46) * 4; p.push(px, t, min(xb, px + w), t + (H(k, 47) - 0.5) * 1.5); px += w; }
      p.push(xb, LAWN + 2);
      w = P.paint(g, p, BOARD, { seed: i + 60, rag: 0, amp: 0.5, under: OC[0], tracks: 0.5, dir: 1.55 });   // sun-bleached: it stands behind heads
      P.inside(g, w, function () {
        for (k = 2; k < p.length - 4; k += 4) if (H(i + k, 48) < 0.7) P.line(g, [p[k], p[k + 1] + 1, p[k] + 0.8, LAWN - 18, p[k] - 0.4, LAWN + 2], PAL.pencil, 1.1, 0.7, i + k);
        P.scum(g, [xa, LAWN - 16, x, LAWN - 20, xb, LAWN - 14, xb, LAWN + 2, xa, LAWN + 2], mix(BOARD, SH[1], 0.5), { seed: i + 61, den: 'thin', dir: 0.02, a: 0.7 });
      });
    } else hedge(g, xa, xb, LAWN, 44, i + 50, YARD_HEDGE, true);
    if (kind === 0) {                                     // the swing set: a coral frame, two seats, one hanging askew
      for (k = -1; k <= 1; k += 2) { P.dry(g, [x + k * 42, LAWN + 6, x + k * 31, LAWN - 63], 3.2, PAL.coral, { seed: k + 3, den: 'full' }); P.dry(g, [x + k * 20, LAWN + 7, x + k * 31, LAWN - 63], 3.2, k < 0 ? PAL.coral : PAL.coralDeep, { seed: k + 5, den: 'full' }); }
      P.dry(g, [x - 33, LAWN - 62, x, LAWN - 60.6, x + 33, LAWN - 63], 3.2, PAL.coral, { seed: 9, den: 'full' });
      for (k = -1; k <= 1; k += 2) {
        t = k > 0 ? 3.5 : 0;
        P.line(g, [x + k * 13 - 5, LAWN - 61, x + k * 13 - 6 + t, LAWN - 17], PAL.inkSoft, 1, 0.7, k + 11); P.line(g, [x + k * 13 + 5, LAWN - 61, x + k * 13 + 6 + t, LAWN - 16], PAL.inkSoft, 1, 0.7, k + 13);
        plain(g, [x + k * 13 - 8 + t, LAWN - 18, x + k * 13 + 8 + t, LAWN - 17, x + k * 13 + 8 + t, LAWN - 13.5, x + k * 13 - 8 + t, LAWN - 14], k < 0 ? PAL.skyDeep : PAL.mustard, k + 15, 0.4);
      }
    } else if (kind === 1) {                              // a garden shed: boards upright, a dark door
      P.paint(g, [x - 30, LAWN + 2, x - 31, LAWN - 52, x + 30, LAWN - 53, x + 31, LAWN + 2], WO[0], { seed: i + 70, rag: 1, amp: 1.2, under: OC[0], tracks: 0.5, dir: 1.55 });
      plain(g, [x + 31, LAWN + 2, x + 30, LAWN - 53, x + 39, LAWN - 50, x + 40, LAWN], WO[1], i + 71);
      P.paint(g, [x - 38, LAWN - 50, x - 2, LAWN - 76, x + 37, LAWN - 51, x + 30, LAWN - 47, x - 2, LAWN - 68, x - 32, LAWN - 46], SI[0], { seed: i + 72, rag: 1, amp: 1.5, tracks: 0.5, dir: 1.2 });
      plain(g, [x - 10, LAWN + 2, x - 10, LAWN - 37, x + 9, LAWN - 38, x + 9, LAWN + 2], WO[2], i + 73);
      win(g, S, x + 14, LAWN - 38, 11, 12, { trim: PAL.paper2, nx: 1, thr: 0.5 });
    } else {                                              // a washing line: posts, a sagging line, five things of no two sizes
      P.dry(g, [x - 44, LAWN + 2, x - 43, LAWN - 61], 3, WO[1], { seed: 1, den: 'full' }); P.dry(g, [x + 42, LAWN + 2, x + 43, LAWN - 59], 3, WO[1], { seed: 2, den: 'full' });
      P.line(g, [x - 43, LAWN - 59, x, LAWN - 52, x + 43, LAWN - 57], PAL.inkSoft, 1, 0.7, 3);
      for (k = 0, t = [PAL.paper, RO[0], CE[1], PAL.paper2, tint(PAL.mustard, 0.25)]; k < 5; k++) {
        px = x - 36 + k * 15 + H(i, k + 80) * 3; w = LAWN - 56.5 + (1 - abs(k - 2) / 2.4) * 3;
        P.paint(g, [px, w, px + 9 + (k % 2) * 3, w + 0.6, px + 10 + (k % 2) * 3, w + 13 + H(i, k + 85) * 12, px + 1, w + 12 + H(i, k + 90) * 9], t[k], { seed: i + k, rag: 1, amp: 0.8, tracks: 0.2, dir: 1.5 });
      }
    }
  }

  /** lawn from end to end, the front paths, and air lying low where the lawn meets the houses */
  function lawn(g, a, b) {
    var w = P.paint(g, band(a, b, LAWN - 4, 6, 31, 1.6), SAP[0], { seed: 31, rag: 2, amp: 2.4, tracks: 0.7, dir: 0.02 }), i, x;
    P.inside(g, w, function () {
      for (i = floor(a / 230) - 1; i * 230 < b + 230; i++) {
        x = i * 230 + H(i, 33) * 120;
        P.scum(g, [x, LAWN + 2, x + 120, LAWN + 5, x + 150, LAWN + 20, x + 20, LAWN + 24], PAL.lemonPale, { seed: i + 34, den: 'thin', dir: 0.03, a: 0.5 });          // lemon-pale charged into the lawn
        P.scum(g, [x + 90, LAWN + 22, x + 240, LAWN + 18, x + 250, LAWN + 44, x + 100, LAWN + 44], SAP[1], { seed: i + 35, den: 'thin', dir: 0.02, a: 0.55 });
      }
    });
    eachLot(a, b, function (L) {                           // front paths, widening toward the gate
      var d = L.door;
      w = P.paint(g, [d - 11, LAWN + 9, d + 13, LAWN + 9, d + 22, 4, d - 15, 4], OC[0], { seed: L.sd + 36, rag: 1, amp: 1.2, tracks: 0.5, dir: 0.02 });
      P.inside(g, w, function () { P.line(g, [d - 13, LAWN + 20, d + 16, LAWN + 21], PAL.pencil, 1.1, 0.5, L.sd); P.line(g, [d - 14, LAWN + 32, d + 20, LAWN + 31], PAL.pencil, 1.1, 0.5, L.sd + 1); });
    });
  }

  /** THE NEST: the tall hedge right behind the stand. One calm mass with one light; its core, behind the Squeezers and
   *  down to the pavement, is the picture's planned dark, so the paper-and-lemon awning is the strongest contrast on screen */
  function nest(g) {
    var i, r;
    P.foliage(g, [[436, -110, 60, 56], [516, -144, 78, 58], [588, -106, 50, 62], [406, -50, 32, 50], [612, -42, 30, 44], [506, -30, 124, 36]], HEDGE, 31, { gl: [508, -96, 140, 104], rd: 150, d: 44 });
    P.paint(g, [420, 4, 414, -62, 446, -112, 504, -132, 566, -118, 592, -70, 598, 4], HEDGE.under, { seed: 2, rag: 2, amp: 3, tracks: 0.6, dir: 0.05, soft: true });
    P.paint(g, [432, 4, 430, -44, 462, -78, 512, -88, 562, -76, 584, -40, 586, 4], VI[2], { seed: 3, rag: 2, amp: 3, tracks: 0.5, dir: 0.05, soft: true });
    for (i = 0; i < 30; i++) {                             // leaves across both edges: lost, not cut
      r = i / 30 * PI; P.mark(g, 506 - cos(r) * (92 + H(i, 3) * 10), -6 - sin(r) * (112 + H(i, 4) * 26), 9 + H(i, 5) * 5, 4.4, r + PI / 2 + (H(i, 6) - 0.5), H(i, 7) < 0.5 ? HEDGE.mid2 : HEDGE.mid);
      if (i % 2) P.mark(g, 508 - cos(r) * (76 + H(i, 13) * 8), -4 - sin(r) * (76 + H(i, 14) * 14), 8 + H(i, 15) * 4, 3.6, r + PI / 2 + (H(i, 16) - 0.5), HEDGE.under);
    }
    for (i = 0; i < 17; i++) {                             // the one rose in bloom on its flanks, in odd clusters
      r = i < 10 ? [398 + H(i, 8) * 16, -84 + H(i, 9) * 52] : [606 + H(i, 8) * 20, -70 + H(i, 9) * 40];
      P.mark(g, r[0], r[1], 4 + H(i, 10) * 3, 2.6, H(i, 11) * PI, i % 4 ? RO[0] : tint(RO[0], 0.5));
    }
  }

  function paveStreet(S) {
    var gaps = [];                                        // where the fence stops: the nest, and each garden gate
    function fence(g, a, b) {
      var x = a, i, n;
      gaps.length = 0; gaps.push([NEST0 + 6, NEST1 - 4]);
      eachLot(a, b, function (L) { gaps.push([L.door - 15, L.door + 22]); });
      gaps.sort(function (p, q) { return p[0] - q[0]; });
      for (i = 0, n = gaps.length; i <= n; i++) { if ((i < n ? gaps[i][0] : b) > x + 6) pickets(g, x, i < n ? min(b, gaps[i][0]) : b, 0, 30); if (i < n) x = max(x, gaps[i][1]); }
    }
    return [bake(S, function (g, a, b) {                   /* the stage: pale stone, level brush, ochre charged in, a pooled edge at the kerb */
      var w = P.paint(g, band(a, b, -3, WALK + 4, 3, 0.5), ST[0], { seed: 3, rag: 1, amp: 1, under: OC[0], tracks: 0.6, dir: 0.01 }), i, x, k;
      P.inside(g, w, function () {
        for (i = floor(a / 260) - 1; i * 260 < b + 260; i++) {
          x = i * 260 + H(i, 5) * 130;
          P.scum(g, [x, 20 + H(i, 6) * 30, x + 140, 14 + H(i, 7) * 30, x + 190, 56 + H(i, 8) * 20, x + 30, 62 + H(i, 9) * 20], OC[0], { seed: i + 2, den: 'thin', dir: 0.02, a: 0.42 });
          P.dry(g, [x + 60, 40 + H(i, 10) * 36, x + 150, 38 + H(i, 11) * 36, x + 250, 42 + H(i, 12) * 36], 5, tint(ST[0], 0.5), { seed: i + 4, den: 'thin', a: 0.8 });   // wear
        }
        P.scum(g, band(a, b, WALK - 12, WALK + 4, 13, 3), ST[1], { seed: 3, den: 'thin', dir: 0.01, a: 0.75 });
        P.scum(g, [a - 20, -3, b + 20, -3, b + 20, 7, (a + b) / 2, 9, a - 20, 6], ST[1], { seed: 4, den: 'thin', dir: 0.01, a: 0.55 });
      });
    }), bake(S, function (g, a, b) {                        /* joints at uneven spacing, a crack, weeds, chalk */
      var i, x, k, s, c;
      for (i = floor(a / 74) - 1; i * 74 < b + 30; i++) {
        x = i * 74 + (H(i, 80) - 0.5) * 24; s = -9 - H(i, 86) * 5;
        if (H(i, 85) < 0.12) P.line(g, [x, 2, x + s * 0.4, 40], PAL.pencil, 1.1, 0.5, i);                          // one that stops short
        else P.line(g, [x, 2, x + s * 0.5 + (H(i, 87) - 0.5) * 2, 46, x + s, WALK - 1], PAL.pencil, 1.1, 0.42 + H(i, 88) * 0.2, i);
        if (H(i, 81) < 0.3 && !calmAt(x)) tuft(g, x + s * 0.3, 6 + H(i, 82) * 70, 3.2, SAP[1]);
        if (H(i, 83) < 0.22) { k = x + 20 + H(i, 84) * 30; P.line(g, [k, 88, k + 6, 72, k + 2, 58, k + 9, 44], PAL.pencil, 1, 0.5, i + 7); }
      }
      hopscotch(g, 796, 22);
      for (i = floor(a / 900) - 1; i * 900 < b; i++) {      // chalk doodles further along: a sun and a heart
        x = i * 900 + 60; if (calmAt(x) || calmAt(x + 50)) continue;
        c = tint(PAL.mustard, 0.45);
        P.line(g, [x + 11, 50, x + 14, 46, x + 21, 45.4, x + 28, 47, x + 29, 51, x + 25, 54.4, x + 17, 55, x + 11, 50], c, 1.6, 0.85, i);
        for (k = 0; k < 8; k++) if (k !== 5) P.line(g, [x + 20 + cos(k * PI / 4 + 0.2) * 12, 50 + sin(k * PI / 4 + 0.2) * 6.2, x + 20 + cos(k * PI / 4 + 0.2) * (16 + H(k, 3) * 3), 50 + sin(k * PI / 4 + 0.2) * (8 + H(k, 4) * 2)], c, 1.6, 0.85, k);
        P.line(g, [x + 58, 62, x + 50, 53, x + 47, 46, x + 53, 43, x + 58, 50, x + 62, 43, x + 69, 46, x + 66, 54, x + 58, 62], tint(PAL.berry, 0.35), 1.6, 0.85, i + 5);
      }
    }), bake(S, function (g, a, b) {                        /* the kerb and the road: violet-grey, never navy; a pooled edge under the kerb */
      var w = P.paint(g, band(a, b, WALK + 10, 306, 21, 0.6), ROAD, { seed: 21, rag: 1, amp: 1.2, under: SH[0], tracks: 0.75, dir: 0 }), i, x, k;
      P.inside(g, w, function () {
        P.scum(g, band(a, b, WALK + 9, WALK + 23, 23, 3).concat(), ROAD_DK, { seed: 22, den: 'dry', dir: 0.01, a: 0.75 });
        for (i = floor(a / 330) - 1; i * 330 < b + 330; i++) {
          x = i * 330 + H(i, 25) * 160;
          P.scum(g, [x, 126 + H(i, 26) * 30, x + 190, 118 + H(i, 27) * 30, x + 230, 150 + H(i, 28) * 40, x + 40, 162 + H(i, 29) * 30], OC[0], { seed: i + 24, den: 'thin', dir: 0.01, a: 0.3 });   // ochre dust
          P.dry(g, [x + 120, 172 + H(i, 30) * 50, x + 260, 168 + H(i, 31) * 50, x + 420, 174 + H(i, 32) * 50], 7, SH[0], { seed: i + 26, den: 'thin', a: 0.5 });
        }
        P.scum(g, band(a, b, 236, 306, 27, 8), ROAD_DK, { seed: 28, den: 'dry', dir: 0.01, a: 0.6 });               // deeper toward the day bar: a frame under the paper
      });
      w = P.paint(g, band(a, b, WALK - 2, WALK + 6, 15, 0.4), tint(ST[0], 0.55), { seed: 15, rag: 1, amp: 0.7, tracks: 0.2, dir: 0 });   // the kerb stone's top ...
      plain(g, band(a, b, WALK + 4.6, WALK + 13.4, 17, 0.5), ST[1], 17, 0.6);                                       // ... and its face, turned from the sky
      for (i = floor(a / 148) - 1; i * 148 < b; i++) { x = i * 148 + (H(i, 18) - 0.5) * 40; P.line(g, [x, WALK - 1, x - 1.6, WALK + 13], PAL.pencil, 1.1, 0.5, i); }
    }), bake(S, function (g, a, b) {                        /* on the road: worn dashes, covers, a drain with last week's leaves */
      var i, x, k, c = tint(ROAD, 0.72);
      for (i = floor(a / 84) - 1; i * 84 < b; i++) {
        x = i * 84 + 8 + (H(i, 40) - 0.5) * 6; if (H(i, 41) < 0.1) continue;                                       // one was never repainted
        P.dry(g, [x, 206.5, x + 20, 206 + H(i, 42), x + 36 + H(i, 43) * 14, 207], 5, c, { seed: i, den: H(i, 44) < 0.25 ? 'thin' : 'dry', dir: 0.02 });
      }
      for (i = floor(a / 620) - 1; i * 620 < b; i++) {
        x = i * 620 + 330;
        P.paint(g, P.blobPts(x, 150, 25, 7.6, i + 3, 12, 0.06), ROAD_DK, { seed: i + 45, rag: 1, amp: 0.6, tracks: 0.4, soft: true });
        plain(g, P.blobPts(x - 0.6, 149.2, 21, 5.8, i + 4, 12, 0.05), mix(ROAD, ROAD_DK, 0.45), i + 46, 0);
        for (k = -2; k <= 2; k++) P.line(g, [x - 17 + abs(k) * 2, 149.2 + k * 2, x + 17 - abs(k) * 2, 149 + k * 2], SH[2], 1, 0.5, k + 6);
        x = i * 620 + 470 + H(i, 48) * 60;                  // a mended patch, a shade off, its edge in pencil
        k = P.paint(g, [x, 176, x + 52, 172, x + 60, 196, x + 8, 201], mix(ROAD, SH[1], 0.4), { seed: i + 48, rag: 1, amp: 1.6, tracks: 0.5, dir: 0.4 });
        P.line(g, k.concat(k[0], k[1]), PAL.pencil, 1.1, 0.4, i + 49);
        P.dry(g, [x - 250, 228, x - 120, 226, x + 10, 229], 3.2, ROAD_DK, { seed: i + 50, den: 'thin', a: 0.6 }); P.dry(g, [x - 236, 248, x - 110, 246, x + 30, 250], 3.2, ROAD_DK, { seed: i + 51, den: 'thin', a: 0.6 });   // where a car pulled away
        x = i * 620 + 70;                                   // the storm drain in the kerb: a planned dark
        plain(g, [x, WALK + 7, x + 27, WALK + 6.6, x + 28, WALK + 11.6, x - 0.6, WALK + 12], mix(SH[2], ROAD, 0.2), i + 47, 0.5);
        for (k = 0; k < 6; k++) P.mark(g, x + 34 + k * 5 + H(i, k) * 9, WALK + 16 + H(i, k + 5) * 4, 5, 2.2, H(i, k + 9) * PI, k % 3 ? OC[1] : SI[0]);
      }
    }), bake(S, function (g, a, b) {                        /* along the back edge: the picket fence (the place's one white), gates, mailboxes, flowers */
      fence(g, a, b);
      eachLot(a, b, function (L) {
        var d = L.door, x = d + 34, quiet = calmAt(x), i;
        for (i = 0; i < 2; i++) { plain(g, [d - 19 + i * 41, 1, d - 18.6 + i * 41, -34, d - 13.4 + i * 41, -34.6, d - 13 + i * 41, 1], PAL.paper, L.sd + i, 0.5); plain(g, [d - 20 + i * 41, -34, d - 19 + i * 41, -37.4, d - 13 + i * 41, -37.6, d - 12 + i * 41, -34], PAL.paper2, L.sd + i + 2, 0.4); }   // gate posts, capped
        plain(g, [x - 1.8, 1, x - 1.4, -31, x + 2, -31, x + 1.8, 1], WO[1], L.sd + 4, 0.4);                          // the mailbox: quiet behind the line, a tube colour further along
        P.paint(g, [x - 10, -31, x - 10, -39, x - 6, -43, x + 6, -43.4, x + 10, -39, x + 10, -31], quiet ? SH[1] : [PAL.coral, PAL.skyDeep, PAL.mustard][((L.i % 3) + 3) % 3], { seed: L.sd + 5, rag: 0, amp: 0.6, tracks: 0.3, turn: 0.3, soft: true });
        plain(g, [x + 8, -38, x + 8, -47, x + 14, -46, x + 14, -43, x + 9.4, -43, x + 9.4, -38], PAL.coral, L.sd + 6, 0.3);
        if (quiet) return;
        flowers(g, x - 110, 0, 60, L.i + 300, [PAL.berry, PAL.paper, RO[0]], 12); flowers(g, x + 12, 0, 70, L.i + 320, [PAL.paper, RO[0], tint(PAL.grape, 0.4)], 13);
        tuft(g, x - 6, 0, 5, SAP[1]); tuft(g, x + 7, 0, 4, HEDGE.mid);
      });
      for (var k = 0; k < 9; k++) tuft(g, (k < 5 ? NEST0 + 2 : NEST1 - 40) + k * 4 + H(k, 3) * 8, 1, 3.4 + H(k, 4) * 2, k % 2 ? HEDGE.mid : HEDGE.mid2);   // grass at the nest's two feet
      P.tooth(g, 0.42);
    })];
  }
  /** chalk on the pavement, laid flat: eight squares, a home arc, numbers in a child's brush hand */
  function hopscotch(g, x, y) {
    var cols = [tint(PAL.berry, 0.45), tint(PAL.sky, 0.4), tint(PAL.mustard, 0.45), tint(PAL.leaf, 0.4)], lay = [[0, 0], [1, 0], [2, 0], [3, -0.5], [3, 0.5], [4, 0], [5, -0.5], [5, 0.5]], s = 19, i, px, py, j;
    var lines = [mix(PAL.berry, PAL.paper, 0.15), mix(PAL.skyDeep, PAL.paper, 0.4), mix(PAL.lemonDeep, PAL.paper, 0.2), mix(PAL.leafDeep, PAL.paper, 0.4)];
    g.save(); g.transform(1, 0, -0.25, 0.5, x, y + 22);
    for (i = 0; i < lay.length; i++) {
      px = lay[i][0] * s; py = lay[i][1] * s; j = (H(i, 5) - 0.5) * 2;
      P.scum(g, [px + 1, py + 1, px + s - 1, py + 1 + j, px + s - 1, py + s - 1, px + 1, py + s - 1 - j], cols[i % 4], { seed: i, den: 'dry', a: 0.8, amp: 0.6, soft: false });
      P.line(g, [px, py + j, px + s, py, px + s + j, py + s, px, py + s - j, px, py + j], lines[i % 4], 2, 0.9, i + 9);
      P.text(g, String(i + 1), px + s / 2, py + s - 4.5, { size: 10, fill: lines[i % 4], block: 0, align: 'center', seed: i });
    }
    P.line(g, [6 * s, -4, 6 * s + 9, -1, 6 * s + 13, s / 2, 6 * s + 9, s + 2, 6 * s, s + 4], lines[0], 2, 0.9, 20);
    g.restore();
  }

  function street(S) {
    S.frontCol = ROAD_DK; S.wetCol = PAL.indigo; S.puddles = [[16, 80, 170], [122, 190, 230]]; S.gutter = WALK + 14;
    S.smokes = [];
    var v = S.v, va0 = v.camX - v.cx / S.scale - S.margin - 60, vb0 = v.camX + (v.w - v.cx) / S.scale + S.margin + 60;
    var trees = [treeSprite(S, 11, 318, LEAF.fresh, true), treeSprite(S, 23, 300, LEAF.deep, true), treeSprite(S, 37, 270, LEAF.lime, false)];
    var backTrees = [treeSprite(S, 51, 330, hazePal(LEAF.deep, AIR, 0.3), true, { res: 0.7 }), treeSprite(S, 67, 300, hazePal(LEAF.fresh, AIR, 0.34), false, { res: 0.7 })];
    var lamp = S.sprite(40, 162, 8, 160, bake(S, function (g) { paintLamp(g, 'street'); }));
    var cars = [carSprite(S, PAL.coral, 'car'), carSprite(S, PAL.sky, 'car'), carSprite(S, PAL.paper2, 'van')];
    var bike = S.sprite(112 * BIKE_K, 128 * BIKE_K, 56 * BIKE_K, 124 * BIKE_K, bake(S, function (g) { g.scale(BIKE_K, BIKE_K); paintCyclist(g); }));
    var wagon = S.sprite(64, 44, 32, 42, bake(S, paintWagon));
    var cat = S.sprite(34, 34, 17, 32, bake(S, paintCat));
    var casts = [];                                       // every house's cast shadows, a sprite a lot: their own pass, fading with the sun
    eachLot(va0, vb0, function (L) {
      casts.push({ x: L.x - 20, im: S.sprite(L.w + 110, 306, 0, 300, bake(S, function (g) { g.translate(20 - L.x, 0); house(g, S, L, 9); }), { nk: 0, rk: 0 }) });
    });

    /* FAR: two ridges in the place's air, far woods as touches, one small far house, haze in the valley */
    S.strip({ name: 'hills', p: 0.22, top: 270, bot: 12, res: 0.5, rk: 0.3, paint: bake(S, function (g, a, b) {
      function ridge(base, amp, wl, sd, col) { for (var p = [], x = floor(a / 24) * 24 - 24; x <= b + 24; x += 24) p.push(x, ridgeTop(x, base, amp, wl, sd)); p.push(b + 40, 14, a - 40, 14); return P.paint(g, p, col, { seed: sd, rag: 2, amp: 4, tracks: 0, soft: true }); }
      var x, y, i, w, far = mix(SAP[0], AIR, 0.62), near = mix(SAP[0], AIR, 0.36);
      ridge(-176, 82, 980, 11, AIR);
      w = ridge(-126, 72, 640, 12, far);
      P.inside(g, w, function () { for (i = floor(a / 300) - 1; i * 300 < b + 300; i++) P.scum(g, [i * 300 + 140, -190, i * 300 + 290, -170, i * 300 + 330, -60, i * 300 + 190, -50], mix(VI[0], AIR, 0.6), { seed: i + 3, den: 'thin', a: 0.6, dir: 0.5 }); }, true);
      for (x = floor(a / 26) * 26; x < b; x += 26) {        // far woods along the second ridge: touches, never circles
        i = x / 26; if (H(i, 3) < 0.45) continue;
        y = ridgeTop(x, -126, 72, 640, 12);
        P.mark(g, x, y - 2, 12 + H(i, 4) * 6, 5, -0.2, FAR.mid2); P.mark(g, x + 6, y - 5, 9 + H(i, 5) * 5, 4, 0.1, H(i, 6) < 0.5 ? FAR.mid : FAR.under);
      }
      for (i = floor(a / 1400) - 1; i * 1400 < b + 1400; i++) {   // the one small far house (it shows in the gap, over the nest)
        x = i * 1400 + 452; y = ridgeTop(x, -176, 82, 980, 11) + 5;
        plain(g, [x - 8, y, x - 8, y - 10, x + 9, y - 10.6, x + 9, y], mix(PAL.paper, AIR, 0.25), i, 0.6); plain(g, [x + 9, y, x + 9, y - 10.6, x + 13, y - 9.4, x + 13, y], mix(CR[1], AIR, 0.4), i + 2, 0.6); plain(g, [x - 11, y - 9.6, x - 1, y - 18, x + 12, y - 10], mix(SI[0], AIR, 0.3), i + 1, 0.6);
        P.mark(g, x + 19, y - 5, 15, 7, -0.3, FAR.under); P.mark(g, x - 14, y - 3, 12, 6, 0.2, FAR.mid2); P.mark(g, x + 26, y - 3, 10, 5, 0.1, FAR.mid2);
      }
      ridge(-78, 56, 430, 13, near);
      for (x = floor(a / 19) * 19; x < b; x += 19) {
        i = x / 19; if (H(i, 6) > 0.5) continue;
        y = ridgeTop(x, -78, 56, 430, 13);
        P.mark(g, x, y - 3, 12 + H(i, 7) * 8, 6, -0.25, FAR.mid2); P.mark(g, x - 3, y - 7, 9 + H(i, 7) * 6, 4.4, 0.2, FAR.lit);
      }
      for (x = floor(a / 240) * 240 - 240; x < b + 240; x += 240) P.dab(g, PAL.lemonPale, x + H(x / 240, 9) * 120, -22, 190, 34, 0.34);   // haze in the valley
      P.tooth(g, 0.42);
    }) });
    S.fn(0.22, function (ctx, va, vb, env) { flock(ctx, va, vb, env, 7, -360, -250, 5, lit(PAL.inkSoft)); });

    /* MID: the back gardens' trees and the next street's houses, three values, a window is one touch */
    function farTrees(odd) {                              // tree masses: the far set, small leaves, one light each, no lights loaded
      return bake(S, function (g, a, b) {
        if (!odd) P.paint(g, band(a, b, -30, 10, 61, 2), mix(SAP[0], AIR, 0.3), { seed: 61, rag: 2, amp: 3, tracks: 0.2 });
        for (var i = floor(a / 150) - 1, x, w; i * 150 < b + 150; i++) {
          if ((i & 1) !== odd) continue;
          x = i * 150 + H(i, 1) * 70; w = 34 + H(i, 3) * 20;
          P.foliage(g, [[x, -66 - H(i, 2) * 34, w, 30 + H(i, 4) * 14], [x + w * 0.8, -48 - H(i, 5) * 16, w * 0.62, 24], [x - w * 0.7, -44, w * 0.5, 20]], FAR, i + 900, { gl: [x, -60, w * 1.6, 50], len: 7, w: 4, rim: 0, d: 52 });
        }
      });
    }
    S.strip({ name: 'far houses', p: 0.6, top: 200, bot: 8, res: 0.75, rk: 0.6, glint: true, paint: [farTrees(0), farTrees(1), bake(S, function (g, a, b, S) {
      var i, x, w, h, k, lean, wl = mix(CR[0], AIR, 0.35), ws = mix(CR[1], AIR, 0.35), rf = mix(SI[0], AIR, 0.38), rs = mix(SI[1], AIR, 0.38), gl = mix(CE[1], AIR, 0.2);
      for (i = floor(a / 190) - 1; i * 190 < b + 190; i++) {
        x = i * 190 + H(i, 5) * 50; w = 76 + H(i, 6) * 30; h = 48 + H(i, 7) * 24; lean = (H(i, 8) - 0.5) * 3;
        plain(g, [x + w, -26, x + w + lean, -26 - h, x + w + 9 + lean, -24 - h, x + w + 9, -24], ws, i + 2, 1);
        P.paint(g, [x, -26, x + lean, -26 - h, x + w + lean, -27 - h, x + w, -26], H(i, 12) < 0.3 ? mix(ST[0], AIR, 0.3) : wl, { seed: i + 3, rag: 2, amp: 1.6, tracks: 0.2, dir: 0.03 });
        plain(g, [x + w + 4 + lean, -26 - h, x + w - 12 + lean, -53 - h, x + w + 15 + lean, -25 - h], rs, i + 4, 1);
        P.paint(g, [x - 7 + lean, -25 - h, x + 12 + lean, -52 - h, x + w * 0.5 + lean, -50 - h, x + w - 12 + lean, -53 - h, x + w + 6 + lean, -26 - h], rf, { seed: i + 5, rag: 2, amp: 2, tracks: 0.2, dir: 1.3 });
        for (k = 0; k < 3; k++) {
          if (k === 1 && H(i, 13) < 0.4) continue;         // one window missing
          w = x + 10 + k * (76 + H(i, 6) * 30 - 30) / 2 + (H(i, k + 14) - 0.5) * 3;
          P.mark(g, w + 5, -26 - h * 0.72 + 6, 13, 9, 1.5, gl);
          S.light(w, -26 - h * 0.72, 10, 13, { k: 0.75, c: PAL.warmLight });
        }
        w = 76 + H(i, 6) * 30;
      }
      hedge(g, a, b, 8, 40, 77, hazePal(LEAF.hedge, AIR, 0.3), true);
      for (x = floor(a / 300) * 300 - 300; x < b + 300; x += 300) P.dab(g, PAL.lemonPale, x + H(x / 300, 19) * 150, -30, 170, 26, 0.3);   // air at the foot of the far trees
      P.tooth(g, 0.42);
    })] });

    S.fn(0.92, function (ctx, va, vb, env) {              // big trees behind the houses; none over the stand: the gap stays sky and distance
      for (var i = floor(va / 190) - 2, x; i * 190 < vb + 380; i++) {
        if (H(i, 33) < 0.34) continue;
        x = i * 190 + 75 + (H(i, 31) - 0.5) * 60;
        if (x > 330 && x < 640) continue;
        putLean(ctx, backTrees[((i % 2) + 2) % 2], x, LAWN - 8, 0.9 + H(i, 32) * 0.22, swayAt(x, env) * 6);
      }
    });

    /* MAIN: gardens, lawn, the houses layer by layer, the nest */
    function layer(k) { return bake(S, function (g, a, b, S) { eachLot(a, b, function (L) { house(g, S, L, k); }); }); }
    function yards(odd) { return bake(S, function (g, a, b, S) { for (var i = floor((a - 104) / PITCH) - 1; 104 + i * PITCH < b + 80; i++) if ((i & 1) === odd) yard(g, S, i); }); }
    S.strip({ name: 'houses', p: 1, top: 304, bot: 6, glint: true, paint: [function () { S.smokes.length = 0; }, yards(0), yards(1), bake(S, function (g, a, b) { lawn(g, a, b); }), layer(0), layer(1), layer(2), layer(3), layer(4), bake(S, function (g, a, b, S) {
      eachLot(a, b, function (L) { house(g, S, L, 5); });
      for (var x = floor(a / 320) * 320 - 320; x < b + 320; x += 320) P.dab(g, PAL.lemonPale, x + H(x / 320, 29) * 160, LAWN - 2, 150, 13, 0.3);   // light lying low where the walls meet the grass
    }), bake(S, function (g) { nest(g); P.tooth(g, 0.42); })] });

    S.fn(1, function (ctx, va, vb, env) {                 // cast shadows, chimney smoke, a sprinkler, trees in the front gardens
      var i, x, s, sm, k, u, ang, on, t = env.reduced ? 1 : env.t, a = sunA(env), L;
      if (a > 0.01) { ctx.globalAlpha = a; for (i = 0; i < casts.length; i++) if (casts[i].x < vb && casts[i].x + casts[i].im.w > va) put(ctx, casts[i].im, casts[i].x, 0, 1); ctx.globalAlpha = 1; }
      for (i = 0; i < S.smokes.length; i++) { sm = S.smokes[i]; if (sm.on && sm.x > va - 60 && sm.x < vb + 60) smoke(ctx, sm.x, sm.y, env, i, 1.2); }
      for (i = floor((va - 104) / PITCH) - 1; 104 + i * PITCH < vb + PITCH; i++) {
        L = lot(i);
        if (i % 2 === 0 && i) {                            // a sprinkler on the lawn; it rests in the rain and at night
          s = L.x - 70; ang = sin(t * 1.3 + i) * 0.8; on = clamp((0.14 - LT.wet) * 12, 0, 1) * clamp((0.3 - LT.night) * 6, 0, 1);
          ctx.fillStyle = lit(ST[1]); ctx.fillRect(s - 1.2, -22, 2.4, 6);
          ctx.fillStyle = PAL.paper;
          if (on > 0.01) for (k = 1; k <= 14; k++) { u = k / 14; ctx.globalAlpha = 0.8 * (1 - u * 0.6) * on; ctx.fillRect(s + sin(ang) * u * 40 + sin(k * 9 + t * 7) * 0.8, -22 - cos(ang) * u * 36 + u * u * 34, 1.5, 1.5); }
          ctx.globalAlpha = 1;
        }
        x = i === 1 ? 672 : L.x - 42 + H(i, 51) * 26;     // the maple stands before the blue house; the others before their own
        if (i === 0 || (calmAt(x) && i !== 1)) continue;         // none before the cream house: its gable is the picture's left half
        shade(ctx, x + 14, -9, 70, 7, 250, 'rgba(77,71,144,.2)'); caster(S, x, -11, 205, 96);
        putLean(ctx, trees[i === 1 ? 0 : ((i % 2) + 2) % 2 + 1], x, -11, i === 1 ? 1 : 0.9 + H(i, 52) * 0.15, swayAt(x, env) * 7);
      }
      butterflies(ctx, va, vb, env, 5, -34, 40, 931);
    });

    S.strip({ name: 'pavement', p: 1, top: 52, bot: 300, ground: true, rk: 0.25, paint: paveStreet(S) });

    lampRow(S, lamp, 150, 600);

    S.fn(1, function (ctx, va, vb, env) {                 // the neighbours' cat on a fence post, well away from the queue
      var t = env.reduced ? 0.6 : env.t, j, x, y = -35, sw, bl, fur = lit(FUR);
      var here = clamp((0.3 - LT.wet) * 7, 0, 1);         // it does not sit out in the rain
      if (here <= 0.01) return;
      ctx.globalAlpha = here;
      for (j = floor(va / 1764) - 1; j * 1764 < vb + 60; j++) {
        x = j * 1764 + 945; if (x < va - 30 || x > vb + 30) continue;
        sw = sin(t * 1.4 + j) * 0.5 + sin(t * 0.6) * 0.3; bl = (t + j * 1.3) % 4.2 < 0.14;
        P.limb(ctx, [x - 7, y - 4, x - 12 + sw * 2, y + 8, x - 6 + sw * 8, y + 17], 3.2, fur);                    // the tail hangs down and flicks
        ctx.globalAlpha = here; put(ctx, cat, x, y, 1);
        ctx.fillStyle = bl ? lit(ART.shade(FUR, 0.5)) : LT.night > 0.5 ? PAL.lime : PAL.ink;                      // eyes: tall beans; they shine at night
        ctx.beginPath(); ctx.ellipse(x + 1, y - 20.6, 0.9, bl ? 0.35 : 1.5, 0.1, 0, PI * 2); ctx.ellipse(x + 5.6, y - 20.4, 0.9, bl ? 0.35 : 1.5, -0.1, 0, PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    });

    S.fn(1, function (ctx, va, vb, env) {                 // FRONT: parked car, a toy wagon, traffic now and then
      var i, x, t = env.t, na = clamp((LT.night - 0.3) * 5, 0, 1), k, T, u, truck = SS.state && SS.state.truck;
      for (i = floor(va / 1150) - 1; i * 1150 < vb + 200; i++) {
        x = i * 1150 + 900; if (x > va - 150 && x < vb + 150 && !(truck && i === 0)) putCar(ctx, cars[((i % 3) + 3) % 3], x, 168, 1, env);   // the food truck parks in that spot
        x = i * 1150 + 96; if (x > va - 40 && x < vb + 40) { contact(ctx, x, 139, 54, env); put(ctx, wagon, x, 138, 1); }
      }
      if (env.reduced) return;
      T = 17; k = floor(t / T); u = (t - k * T) / 5.2;    // a cyclist every so often
      if (u < 1) { x = lerp(va - 80, vb + 80, k % 2 ? 1 - u : u); contact(ctx, x, 136, 96, env); if (k % 2) putFlip(ctx, bike, x, 134 + sin(t * 9) * 0.6, 1); else put(ctx, bike, x, 134 + sin(t * 9) * 0.6, 1); }   // wheels just above the day bar (140)
      T = 23; k = floor((t + 9) / T); u = ((t + 9) - k * T) / 3.4;   // and a car
      if (u < 1) { x = lerp(va - 190, vb + 190, u); putCar(ctx, cars[(k + 1) % 3], x, 236, 1, env); carLights(ctx, x, 236, 1, na * clamp(min(u, 1 - u) * 14, 0, 1)); }
    }, true);
  }

  /* ---- the living bits, painted like the people: plain cut shapes, then one light (Paint.lightSprite); no line round them ---- */
  var FUR = mix(SI[0], PAL.mustard, 0.45);
  function cut(g, pts, col, soft) { P.paint(g, pts, col, { ragPx: 0, amp: 0, tracks: 0, soft: soft }); }
  function paintCat(g) {                                  // sitting on a post, seat at 0,0, looking at us; its tail and eyes are drawn live
    var dk = ART.shade(FUR, 0.5);
    cut(g, [-7.6, -1, -9, -8, -6.4, -15.6, -1, -17.4, 5.4, -16, 8.4, -9, 7.6, -1, 0, 0.6], FUR, true);            // a pear of a body
    cut(g, [-0.6, -1.2, -0.4, -9, 2.4, -12.4, 5.6, -9.4, 5.4, -1.4, 2.6, 0], PAL.paper2, true);                   // chest
    P.mark(g, -6, -12.4, 4.4, 1.5, 0.2, dk); P.mark(g, -6.8, -8.6, 4.6, 1.5, 0.1, dk); P.mark(g, -6.2, -5, 4, 1.4, 0, dk);
    cut(g, [-3.4, -21.6, -2.6, -29.6, 1.6, -25.4], FUR); cut(g, [4, -25.2, 8.6, -28.4, 8.8, -21], FUR);            // ears, no two alike
    cut(g, [-3.6, -19.4, -2.2, -24.4, 2.8, -26, 7.6, -24.4, 9, -19.6, 7, -15, 2.6, -13.4, -1.8, -15], FUR, true);  // a wedge of a head
    cut(g, [1, -17.4, 3.4, -18.6, 5.6, -17.2, 3.4, -14.6], PAL.paper2, true);
    P.mark(g, 3.3, -17.6, 1.6, 0.9, 0, RO[1]);
    P.lightSprite(g.canvas, { rim: 0.3, tex: 0.25, shade: 0.22, fade: 0 });
  }
  function paintWagon(g) {                                // a toy wagon by the kerb with a ball in it
    cut(g, P.blobPts(-9, -29.4, 7, 6.6, 3, 9, 0.05), CE[0], true); cut(g, [-15.6, -30, -9, -32.6, -2.4, -29, -9, -27.6], RO[0], true);
    P.limb(g, [24, -15, 28.4, -23, 30.6, -31], 2, TYRE, true); P.limb(g, [30.6, -31, 28.6, -32.4, 26.4, -31.6], 2, TYRE, true);
    P.paint(g, [-24, -10.4, -24.6, -23.6, 24.4, -24.4, 24, -10], PAL.coral, { seed: 4, rag: 0, amp: 0.5, under: OC[0], tracks: 0.3, dir: 0.02 });
    cut(g, [-24.4, -21, -24.6, -24, 24.4, -24.6, 24.2, -21.6], tint(PAL.coral, 0.32)); cut(g, [-23, -10.4, -22.6, -13, 23, -12.8, 23, -10.2], PAL.coralDeep);
    cut(g, P.blobPts(-15, -6.2, 6.4, 6.2, 5, 10, 0.04), TYRE, true); cut(g, P.blobPts(15.4, -6.2, 6.4, 6.2, 6, 10, 0.04), TYRE, true);
    cut(g, P.blobPts(-15, -6.2, 2.8, 2.7, 7, 8, 0.05), PAL.paper2, true); cut(g, P.blobPts(15.4, -6.2, 2.8, 2.7, 8, 8, 0.05), PAL.paper2, true);
    P.tooth(g, 0.42);
  }
  function paintCyclist(g) {                              // wheels on y=0, heading right: a neighbour on a coral bike, about as tall as the people
    var SKIN = '#c98d62', SHIRT = PAL.sky, PANTS = PAL.skyDeep, FRAME = PAL.coral, MET = ST[1], i, k;
    function lim(x0, y0, jx, jy, x1, y1, w, col, far) { P.limb(g, [x0, y0, jx, jy, x1, y1], w, col, far); }
    function bar(x0, y0, x1, y1, w, col) { lim(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, x1, y1, w, col); }
    for (i = -1; i <= 1; i += 2) {                        // wheels: 0.68 m across; the tyre is the dark of the road's own violet
      g.lineCap = 'round'; g.strokeStyle = MET; g.lineWidth = 0.8;
      for (k = 0; k < 7; k++) { g.beginPath(); g.moveTo(i * 34, -21); g.lineTo(i * 34 + cos(k * 0.9 + i) * 17, -21 + sin(k * 0.9 + i) * 17); g.stroke(); }
      g.strokeStyle = TYRE; g.lineWidth = 3.4; P.trace(g, P.blobPts(i * 34, -21, 18.6, 18.4, i + 3, 20, 0.012), true); g.stroke();
      cut(g, P.blobPts(i * 34, -21, 2.8, 2.8, 4, 8, 0.05), TYRE, true);
    }
    bar(-34, -21, -6, -21, 3.2, FRAME); bar(-6, -21, -14, -54, 3.2, FRAME); bar(-14, -54, -34, -21, 3.2, FRAME);     // frame
    bar(-14, -54, 20, -57, 3.2, FRAME); bar(-6, -21, 20, -57, 3.2, FRAME); bar(20, -57, 34, -21, 3.2, FRAME);
    bar(20, -57, 18, -68, 2.6, MET); bar(13, -68, 26, -67, 2.6, MET);
    bar(-6, -21, 4, -15, 2.2, MET); bar(-6, -21, -16, -27, 2.2, MET);                                              // cranks
    lim(-14, -58, 2, -40, -16, -27, 8.4, ART.rim(PANTS), true);                                                    // far leg, bent at the knee
    cut(g, [-25, -57, -23, -61.6, -8, -61, -6, -57.4, -15, -55.6], TYRE, true);                                    // saddle
    lim(-14, -58, 12, -47, 4, -16, 8.6, PANTS);                                                                    // near leg
    cut(g, [-2.6, -12.4, -1, -17.6, 6, -18.4, 12, -15, 11.6, -12], PAL.paper2, true); cut(g, [-2.6, -12.6, 11.6, -12.2, 11.2, -10.6, -2, -11], PANTS);   // a bean of a shoe, darker sole
    g.save(); g.translate(-8, -74); g.rotate(0.45);       // torso, leaning into the ride
    cut(g, [-12, -15, -8, -18, 6, -18.4, 12.6, -13, 12, 12, 7, 18, -8, 18.4, -12.6, 12], SHIRT, true); g.restore();
    lim(0, -88, 14, -74, 22, -68, 6.6, SHIRT);            // arm to the bars
    cut(g, [19.4, -70.6, 23, -72, 26.4, -69.6, 25.4, -65.6, 21, -65], SKIN, true);                                 // a mitten on the grip
    cut(g, [-6.4, -104, -4.4, -113, 4, -118, 14, -117, 21.6, -110, 23, -101, 19, -92.4, 10, -88.6, 0, -90.6, -5, -96], SKIN, true);   // head: an egg, chin forward
    cut(g, [-8.6, -100, -6, -112, 2, -119.6, 13, -120.4, 22, -114, 25.6, -105.4, 15, -108.6, 3, -108, -3, -103], PAL.coral, true);     // helmet
    cut(g, [21, -109.4, 30.4, -106.6, 30, -104, 22, -105], PAL.coralDeep, true);                                   // its peak
    cut(g, [-8, -101, -4, -104, -1, -98, -5, -93], '#4a3328', true);                                               // hair at the nape
    g.fillStyle = PAL.ink; g.beginPath(); g.ellipse(15.6, -100.6, 1.5, 2.4, 0.1, 0, PI * 2); g.fill();             // one eye: a tall bean
    P.mark(g, 15.6, -93.6, 5, 1.5, 0.35, mix(SKIN, PAL.umber, 0.6));                                               // and half a smile
    P.lightSprite(g.canvas, { rim: 0.45, tex: 0.14, shade: 0.2 });
  }

  SS.Backdrops.register('street', street);
})();
