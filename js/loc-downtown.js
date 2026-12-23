/* Squeeze Street — loc-downtown.js: Downtown Plaza, one of the five places behind the stand.
 * js/backdrops.js is the engine (how a place is built from strips, sprites and passes is described at its top) and
 * js/backdrops-kit.js the shared painters; both are borrowed by name from SS.Backdrops.kit just below. Paint is laid with
 * SS.Paint (js/paint.js); the look is "Gouache in Lemon Light" (the art contract at the top of that file).
 * Coordinates inside painters: x = world x, y = 0 on the back edge of the walkway, negative is up.
 *
 * The picture (art bible 6.3): a warm-brick block of shops under leaf and coral awnings; the gap behind the stand, where
 * the plaza opens on the fountain, the old clock tower and the skyline in one tone of air; then shops again. Facades are
 * calm: a window up there is one touch of cobalt, and one or two a building are drawn in full. Every name is brushed.
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, clamp = SS.clamp, lerp = SS.lerp;
  var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  var floor = Math.floor, min = Math.min, max = Math.max;
  var WALK = W.SIDEWALK_H;
  var K = SS.Backdrops.kit, P = SS.Paint, ART = SS.ART, PAL = ART.pal, mix = ART.mix, tint = ART.tint;
  // from the engine (js/backdrops.js)
  var NODASH = K.NODASH, H = K.H, LT = K.LT, lit = K.lit, glow = K.glow, puff = K.puff, put = K.put, cast = K.cast;
  // shared painters (js/backdrops-kit.js)
  var poly = K.poly, mark = K.mark, quad = K.quad, ridgeY = K.ridgeY, LEAF = K.LEAF, hazePal = K.hazePal, crown = K.crown,
    flowers = K.flowers, hedge = K.hedge, win = K.win, boardsOf = K.boardsOf, wallOf = K.wallOf, carSprite = K.carSprite, putCar = K.putCar,
    carLights = K.carLights, flock = K.flock, smoke = K.smoke, calmAt = K.calmAt, BLOOMS = K.BLOOMS,
    paintLamp = K.paintLamp, wetTwin = K.wetTwin, lampRow = K.lampRow;

  /* ================================================================== DOWNTOWN PLAZA */
  var DPITCH = 170, DOFF = -70, DGAP = 2040, FOUNT = 436;
  // the place's pigments, each as [lit, shade, dark] (art bible 2.5): stone with thin sienna brick, cobalt glass, leaf and coral cloth
  var CR = ART.tones('cream'), SI = ART.tones('sienna'), CE = ART.tones('cerulean'), CO = ART.tones('cobalt'), ST = ART.tones('stone'),
    WO = ART.tones('wood'), RO = ART.tones('rose'), OC = ART.tones('ochre'), SH = ART.tones('shade'), VI = ART.tones('viridian'), CL = ART.tones('coral');
  var AIR = '#d8d3e6';                                    // Downtown's far plane
  var BRICK = [mix(SI[0], CR[0], 0.3), mix(SI[1], CR[1], 0.25), SI[2]];
  var WALLS = [BRICK, ST, CR, BRICK, OC, ST, CL];
  var FRONT = [VI[1], mix(CO[1], CO[2], 0.35), SI[1], mix(PAL.plum, ST[1], 0.3), mix(PAL.skyDeep, CE[1], 0.4), WO[1]];
  var AWN = [PAL.leaf, PAL.coral, VI[0], RO[0], PAL.leaf, PAL.coral];   // never lemon: that is the stand's
  var SHOPS = ['BAKERY', 'BOOKS', 'CAFE', 'FLORIST', 'RECORDS', 'GELATO', 'TOYS', 'DELI'];
  var GOODS = [PAL.coral, PAL.mustard, PAL.sky, PAL.leaf, PAL.berry, PAL.paper, PAL.grape];
  var NEON = [tint(PAL.berry, 0.35), tint(PAL.sky, 0.5), PAL.goldPale, tint(PAL.leaf, 0.5)];
  var DASH = [3, 4], SIGNAL = [PAL.coral, PAL.gold, PAL.leaf];
  var METAL = '#49456f', DK = mix(WO[2], PAL.indigo, 0.3), GLASS = CO[1], SHEEN = mix(CO[0], PAL.paper, 0.45);
  // the avenue is a warm stone-violet, as Maple Street's road is: violet is kept for what is shadow on it
  var ROAD = mix(PAL.asphalt, WO[0], 0.14), ROAD_DK = mix(ROAD, PAL.indigo, 0.24), STAGE = ST[0];
  var TOWER_GLASS = [{ c: mix(CO[0], AIR, 0.3), s: mix(CO[1], AIR, 0.3), hi: mix(PAL.paper, CO[0], 0.35) },
    { c: mix(PAL.sky, AIR, 0.5), s: mix(PAL.skyDeep, AIR, 0.6), hi: mix(PAL.paper, PAL.sky, 0.3) },
    { c: mix(SH[0], AIR, 0.35), s: mix(SH[1], AIR, 0.35), hi: mix(PAL.paper, SH[0], 0.35) }];
  var TOWER_WARM = { c: mix(CL[0], OC[0], 0.4), s: mix(RO[0], SI[0], 0.5), hi: PAL.goldPale };

  function plain(g, pts, col, sd, amp) { return P.paint(g, pts, col, { seed: sd, ragPx: 0, amp: amp == null ? 0.5 : amp, tracks: 0 }); }   // a cut fill: costs one fill
  function blob(g, x, y, rx, ry, col, sd) { poly(g, P.blobPts(x, y, rx, ry, sd, 10, 0.07), col); }                                         // a round thing cut by hand
  /** a band a street long, drawn by hand: its top edge wanders by j with a point every 64 units or so */
  function band(a, b, y0, y1, sd, j) {
    for (var p = [], i = floor(a / 64) - 1; i * 64 <= b + 64; i++) p.push(i * 64 + (H(i, sd) - 0.5) * 30, y0 + (H(i, sd + 1) - 0.5) * 2 * j);
    p.push(b + 90, y1, a - 90, y1);
    return p;
  }

  function bandB(a, b, y0, y1, sd, j) {                   // the same, hanging: its lower edge wanders
    for (var p = [a - 90, y0, b + 90, y0], i = floor(b / 64) + 1; i * 64 >= a - 64; i--) p.push(i * 64 + (H(i, sd) - 0.5) * 30, y1 + (H(i, sd + 1) - 0.5) * 2 * j);
    return p;
  }

  /** most signs burn steadily; a few have a tube that stutters */
  function neonFlicker(B, t, i, env) { return env.reduced || H(B.sd, 31) > 0.3 ? 1 : (sin(t * 23 + i) > 0.86 || sin(t * 3.1 + i) > 0.97 ? 0.45 : 1); }
  /** the plaza opens up behind the stand: three lots in every twelve are left empty */
  function dGap(i) { var m = ((i % 12) + 12) % 12; return m >= 2 && m <= 4; }
  function dShop(i) {
    var sd = i * 37 + 11, x0 = DOFF + i * DPITCH;
    return { sd: sd, x0: x0, x1: x0 + DPITCH, kind: (((i * 3 + 1) % 8) + 8) % 8, h: 178 + floor(H(sd, 1) * 4) * 30, lean: (H(sd, 12) - 0.5) * 1.5,
      calm: calmAt(x0 + 30) || calmAt(x0 + DPITCH - 30), door: x0 + [16, DPITCH / 2 - 15, DPITCH - 46][floor(H(sd, 6) * 3)],
      awn: H(sd, 7) < 0.78, neon: NEON[floor(H(sd, 8) * 4)] };
  }
  function dTower(i) {
    var sd = i * 29 + 7, x = i * 150 + H(sd, 1) * 56, m = 0.5 + 0.5 * ridgeY(x, 91, 1300);
    var k = H(sd, 4);
    return { sd: sd, x: x, w: 66 + H(sd, 2) * 50, h: min(468, 200 + (0.4 + 0.6 * H(sd, 3)) * (130 + m * 200)), st: k < 0.44 ? 0 : k < 0.72 ? 2 : 1, skip: H(sd, 5) < 0.14 };
  }
  /** a shop's name in the brush hand; the day's board and the night's tube are the same strokes */
  function shopName(g, B, col, block) { P.text(g, SHOPS[B.kind], B.x0 + DPITCH / 2 + B.lean * 0.8, -77.6, { size: 13, fill: col, block: block, seed: B.sd, align: 'center' }); }

  /** one tower of the middle skyline: a flat shape in the place's air, a side turned from the sun, the sky dragged across
   *  its glass. `warm` repaints only its glass, in sunset colours, for the reflection overlay */
  function tower(g, S, T, warm) {
    var x = T.x, w = T.w, h = T.h, sd = T.sd, top = -h, y, k, f, wp, ln = (H(sd, 9) - 0.5) * 4;
    if (T.st === 1) {                                     // stone, a stepped crown, a spire
      if (warm) return;
      var c0 = mix([CR[0], OC[0], ST[0]][floor(H(sd, 6) * 3)], AIR, 0.38), c1 = mix(SI[0], AIR, 0.4), s1 = w * 0.14, s2 = w * 0.3;
      plain(g, [x + s2 + 2, top + 2, x + w / 2 + ln * 0.4, top - 27, x + w - s2 - 2, top + 2], c1, sd + 3, 0.8);
      quad(g, x + w / 2 - 0.7 + ln * 0.4, top - 46, 1.4, 22, c1, sd, 0.4);
      wp = P.paint(g, [x, 12, x + ln * 0.4, top + 44, x + s1, top + 43, x + s1, top + 20, x + s2, top + 20, x + s2 + 1, top, x + w - s2, top + 1, x + w - s2, top + 20, x + w - s1, top + 21, x + w - s1, top + 44, x + w, top + 45, x + w, 12], c0,
        { seed: sd, rag: 1, amp: 1.3, tracks: 0.3, dir: 1.55 });
      P.inside(g, wp, function () { plain(g, [x + w * 0.76, 14, x + w * 0.76 + 1, top - 2, x + w + 6, top - 2, x + w + 6, 14], mix(c0, SH[1], 0.3), sd + 1, 0.8); });
      quad(g, x + w / 2 - 5, top + 6, 10, 12, mix(CO[1], AIR, 0.3), sd + 4, 1); S.light(x + w / 2 - 5, top + 6, 10, 12, { thr: 0.3, c: PAL.warmLight, g: 22 });
      for (k = 0; k < 15; k++) {                           // a window is one touch, and they keep to no grid
        f = x + 7 + H(sd, k + 600) * (w - 18); y = top + 56 + H(sd, k + 640) * (h - 96);
        mark(g, f + 3, y + 4, 9, 4, 1.5, mix(CO[1], AIR, 0.35));
        if (H(sd, k + 700) < 0.7) S.light(f, y, 5, 7.4, { thr: 0.24 + H(sd, k + 900) * 0.6, c: H(sd, k + 1200) < 0.25 ? '#e8e2f2' : PAL.warmLight, k: 0.85 });
      }
      return;
    }
    var G = warm ? TOWER_WARM : TOWER_GLASS[T.st === 2 ? 1 : H(sd, 8) < 0.45 ? 2 : 0], slant = T.st === 2 ? 30 : 0;
    wp = P.paint(g, [x, 12, x + ln * 0.3, top + slant, x + w + ln * 0.3, top + (slant ? 0 : (H(sd, 10) - 0.5) * 3), x + w, 12], G.c, { seed: sd, rag: 1, amp: 1.3, tracks: 0.3, dir: 1.55 });
    P.inside(g, wp, function () {
      plain(g, [x + w * 0.76, 14, x + w * 0.76 + 1.4, top - 6, x + w + 6, top - 6, x + w + 6, 14], G.s, sd + 1, 0.8);            // the side turned from the sun
      P.scum(g, [x - 8, top + h * 0.52, x + w * 0.5, top - 4, x + w * 0.8, top - 4, x - 8, top + h * 0.84], G.hi, { seed: sd + 2, den: 'thin', dir: -0.9, a: 0.75 });   // the sky in the glass
      if (!warm) for (y = top + slant + 26, f = 0; y < -30; y += 26 + H(sd, f + 60) * 22, f++)                                   // a floor here and there, never ruled
        P.dry(g, [x + 3 + H(sd, f + 70) * w * 0.3, y, x + w * 0.5, y + (H(sd, f + 80) - 0.5) * 2, x + w - 3 - H(sd, f + 90) * w * 0.3, y + 0.6], 1.2, G.s, { seed: sd + f, den: 'dry', a: 0.6 });
    });
    if (warm) return;
    if (slant) quad(g, x + w - 1.2 + ln * 0.3, top - 30, 1.3, 30, G.s, sd + 5, 0.4);
    else {
      quad(g, x - 1.5, top - 3, w + 3, 4, mix(ST[0], AIR, 0.3), sd + 5, 1.2); quad(g, x + w * 0.2, top - 15, w * 0.38, 12, mix(ST[1], AIR, 0.3), sd + 6, 1.4);
      quad(g, x + w * 0.7, top - 34, 1.3, 31, G.s, sd + 7, 0.4); quad(g, x + w * 0.7 - 3, top - 26, 7.2, 1.1, G.s, sd + 8, 0.4);
    }
    for (f = 0, y = top + slant + 8; y < -30; y += 11, f++) {    // office floors left on at night
      if (H(sd, 100 + f) < 0.3) continue;
      var sx = x + 2 + H(sd, 200 + f) * w * 0.45, sw = min(w * (0.16 + H(sd, 300 + f) * 0.5), x + w - 2 - sx);
      S.light(sx, y + 2.4, sw, 6.6, { thr: 0.22 + H(sd, 400 + f) * 0.55, c: H(sd, 500 + f) < 0.3 ? '#e8e2f2' : PAL.warmLight, k: 0.7 });
      if (sx - x > w * 0.26 && H(sd, 550 + f) < 0.5) S.light(x + 2, y + 2.4, (sx - x) * 0.6, 6.6, { thr: 0.25 + H(sd, 450 + f) * 0.55, c: PAL.warmLight, k: 0.6 });
    }
  }

  function waterTank(g, x, y, sc, c) {                    // the rooftop kind, feet on y: wood, a sienna cap
    var dk = ART.shade(c, 0.6);
    quad(g, x - 7.6 * sc, y - 10 * sc, 1.6 * sc, 10 * sc, dk, 1, 0.8); quad(g, x + 5.6 * sc, y - 10 * sc, 1.6 * sc, 10 * sc, dk, 2, 0.8);
    P.paint(g, [x - 9 * sc, y - 9 * sc, x - 9.4 * sc, y - 28 * sc, x + 9.4 * sc, y - 28.6 * sc, x + 9 * sc, y - 9 * sc], c, { seed: 3, rag: 1, amp: 0.8, tracks: 0.5, dir: 1.55, turn: 0.3 });
    P.dry(g, [x - 9 * sc, y - 21.6 * sc, x, y - 22.4 * sc, x + 9 * sc, y - 21.4 * sc], 1.1 * sc, dk, { seed: 4, den: 'dry' });
    P.dry(g, [x - 9 * sc, y - 14.6 * sc, x, y - 15.2 * sc, x + 9 * sc, y - 14.8 * sc], 1.1 * sc, dk, { seed: 5, den: 'dry' });
    plain(g, [x - 11 * sc, y - 27.6 * sc, x - 0.6 * sc, y - 38 * sc, x + 10.6 * sc, y - 28.4 * sc], mix(dk, SI[1], 0.5), 6, 0.7);
  }

  /** what is in a shop's window: a few loaded touches a thing, on one shelf */
  function shopDisplay(g, kind, xa, xb, sd) {
    var n = floor((xb - xa - 6) / 13), k, x, c;
    quad(g, xa, -31, xb - xa, 1.8, WO[2], sd + 40, 0.8); quad(g, xa, -18, xb - xa, 5, mix(GLASS, DK, 0.4), sd + 41, 0.8);
    for (k = 0; k < n; k++) {
      x = xa + 5 + k * 13 + (xb - xa - 6 - n * 13) / 2 + (H(sd, k + 50) - 0.5) * 2.4; c = GOODS[floor(H(sd, k + 70) * 7)];
      if (H(sd, k + 44) < 0.14) continue;                  // a space on the shelf
      if (kind === 0) { mark(g, x + 5, -35, 11, 4, 0.1, WO[0]); mark(g, x + 4.4, -36, 6, 1.4, 0.1, OC[0]); if (k % 3 === 1) { quad(g, x + 1, -27, 8, 8, PAL.paper, sd + k, 1); quad(g, x + 1, -27, 8, 2.6, RO[0], sd + k + 1, 0.8); } }
      else if (kind === 1) { quad(g, x, -45 + (k % 3), 3.2, 14 - (k % 3), c, sd + k, 0.9); quad(g, x + 3.8, -43, 3, 12, GOODS[(k + 3) % 7], sd + k + 9, 0.9); quad(g, x + 7.4, -46, 3.4, 15, GOODS[(k + 5) % 7], sd + k + 18, 0.9); quad(g, x + 1, -23.6, 9, 2.2, GOODS[(k + 1) % 7], sd + k + 27, 0.8); }
      else if (kind === 2) { quad(g, x + 4.6, -70, 0.9, 13, DK, sd + k, 0.3); poly(g, [x + 0.4, -53, x + 2, -57.6, x + 8, -58, x + 9.8, -53], PAL.mustard); quad(g, x + 2, -37, 6, 6, PAL.paper, sd + k + 9, 1); mark(g, x + 8.6, -34.4, 3.4, 1.2, 1.5, PAL.paper); }
      else if (kind === 3) { poly(g, [x + 2, -31, x + 8.4, -31.4, x + 7, -24, x + 3, -24], SI[0]); mark(g, x + 5, -34, 10, 3.4, 0.2, VI[0]); flowers(g, x, -31, 10, sd + k, BLOOMS, 5); }
      else if (kind === 4) { blob(g, x + 5, -39, 6.2, 6.2, DK, sd + k); blob(g, x + 5, -39, 2.3, 2.3, c, sd + k + 9); quad(g, x + 1, -27, 8.6, 9, GOODS[(k + 2) % 7], sd + k + 18, 1); }
      else if (kind === 5) { poly(g, [x + 2, -38, x + 8.2, -38.4, x + 5.2, -31], WO[0]); blob(g, x + 5, -40.4, 3.7, 3.5, c, sd + k); mark(g, x + 4, -41.6, 2.6, 0.9, -0.5, tint(c, 0.6)); quad(g, x + 1.4, -27, 7.6, 8, GOODS[(k + 2) % 7], sd + k + 9, 1); }
      else if (kind === 6) { if (k % 3 === 0) { blob(g, x + 5, -36, 4.6, 4.8, WO[0], sd + k); blob(g, x + 5, -42.4, 3.4, 3.2, WO[0], sd + k + 9); mark(g, x + 2.4, -45, 3, 1.3, 0.8, WO[1]); mark(g, x + 7.6, -45, 3, 1.3, -0.8, WO[1]); } else if (k % 3 === 1) { blob(g, x + 5, -36.6, 5, 5, c, sd + k); mark(g, x + 4, -38, 6, 1.2, -0.4, tint(c, 0.6)); } else { quad(g, x + 1, -39, 7, 7, c, sd + k, 1.2); quad(g, x + 4, -45, 6, 6, GOODS[(k + 3) % 7], sd + k + 9, 1.2); } quad(g, x + 1.4, -26, 8, 7, GOODS[(k + 1) % 7], sd + k + 18, 1); }
      else { quad(g, x + 4.6, -70, 0.9, 9, DK, sd + k, 0.3); mark(g, x + 5, -55, 14, 2.6, 1.5 + (H(sd, k) - 0.5) * 0.2, k % 2 ? SI[1] : SI[0]); mark(g, x + 5, -34, 11, 3.4, 0, OC[0]); quad(g, x, -34, 10.4, 3, OC[0], sd + k + 9, 0.8); mark(g, x + 5, -31, 11, 2.6, 0, OC[1]); }
    }
  }

  /* A shop is painted in four layers, and a strip step paints ONE layer of every shop (a layer's colours are few, so their
   * brush tiles are made once a step): 0 the wall above and its thin brick · 1 the shop front, its glass and its door ·
   * 2 the windows above (one touch each, one or two drawn in full), the cornice, the roof, the name · 3 the awning and
   * its shade on the front. Measures are the building's own: u to the right of its left foot, v up from the plaza. */
  function shop(g, S, i, k) {
    var B = dShop(i), sd = B.sd, x0 = B.x0, x1 = B.x1, w = DPITCH, h = B.h, calm = B.calm, r, c, y, wx, n, wp;
    var WL = WALLS[(((i * 5 + 2) % 7) + 7) % 7], F = FRONT[(((i * 2 + 1) % 6) + 6) % 6], aw = AWN[(((i * 5 + 3) % 6) + 6) % 6];
    if (calm) { WL = [mix(WL[0], ST[0], 0.45), mix(WL[1], ST[1], 0.4), WL[2]]; F = mix(F, WL[0], 0.4); aw = mix(aw, WL[0], 0.35); }
    var FT = tint(F, 0.4), FD = ART.shade(F, 0.55);
    function X(u, v) { return x0 + u + B.lean * v / 100; }
    function M(a) { for (var q = [], j = 0; j < a.length; j += 2) q.push(X(a[j], a[j + 1]), -a[j + 1]); return q; }

    if (k === 0) {
      if (dGap(i + 1)) wallOf(g, M, [169, 0, 183, 3, 183, h - 5, 169, h], WL, 1, sd, { dir: 1.5 });                   // the block's end, turned from the sun
      wp = wallOf(g, M, [-1, 88, -1, h, 85, h + (H(sd, 13) - 0.5) * 3, 171, h + (H(sd, 14) - 0.5) * 2, 171, 88], WL, 0, sd, { under: OC[0] });
      if (i % 3 !== 1) boardsOf(g, M, wp, 0, 170, 96, h - 8, WL, sd, { charge: WL === ST ? SI[0] : i % 2 ? RO[0] : OC[0] });   // thin brick: a course here and there, some stop short
      else P.inside(g, wp, function () { P.scum(g, M([0, h, 90, h, 60, h - 60, 0, h - 40]), tint(WL[0], 0.4), { seed: sd + 3, den: 'thin', dir: 0.03, a: 0.6 }); });
      P.inside(g, wp, function () { P.cast(g, M([-2, h + 2, 172, h + 2, 172, h - 9, 118, h - 11.5, 56, h - 8, -2, h - 10.5]), 0.75, { seed: sd + 2, rag: 2, mul: true }); });   // under the cornice
    } else if (k === 1) {
      P.paint(g, M([0, 0, 0, 97, 170, 97.6, 170, 0]), F, { seed: sd + 5, rag: 1, amp: 0.9, under: OC[0], tracks: 0.5, dir: 1.55 });
      quad(g, X(-1, 96), -99, w + 2, 3.6, FT, sd + 6, 1); quad(g, X(0, 50), -95.4, 5.4, 95.4, FD, sd + 7, 0.9); quad(g, X(164.6, 50), -95.4, 5.4, 95.4, FD, sd + 8, 0.9);
      quad(g, x0 + 5, -12, w - 10, 12, FD, sd + 9, 0.8);
      var door = B.door, panes = [[x0 + 9, door - 4], [door + 34, x1 - 9]], p, xa, xb;
      for (p = 0; p < 2; p++) {
        xa = panes[p][0]; xb = panes[p][1]; if (xb - xa < 16) continue;
        quad(g, xa - 1.8, -71.8, xb - xa + 3.6, 59.8, FT, sd + p + 10, 1);
        g.save(); g.beginPath(); g.rect(xa, -70, xb - xa, 56); g.clip();
        g.fillStyle = GLASS; g.fillRect(xa, -70, xb - xa, 56);
        poly(g, [xb, -34, xb, -14, xb - 34, -14], mix(GLASS, DK, 0.3));                                            // the room behind, in its shade
        shopDisplay(g, B.kind, xa, xb, sd + p * 7);
        poly(g, [xa, -30, xa + 30, -70, xa + 44, -70, xa, -11], SHEEN);                                            // one streak of the sky
        g.restore();
        S.light(xa, B.awn ? -44.5 : -70, xb - xa, B.awn ? 30.5 : 56, { thr: 0.2 + H(sd, 9) * 0.12, c: PAL.warmLight, k: 0.55, g: 0 });
        if (xb - xa > 60) quad(g, (xa + xb) / 2 - 0.9 + (H(sd, p + 20) - 0.5) * 5, -70, 1.8, 56, FT, sd + p + 12, 0.6);
      }
      S.light(x0 + w / 2 - 1, -36, 2, 2, { thr: 0.22, k: 0.01, g: 100, gc: '#ffb95e' });
      quad(g, door - 2, -72.6, 34, 72.6, FD, sd + 14, 1);                                                          // the door: its glass is a planned dark by day
      quad(g, door + 1, -69, 28, 67, tint(F, 0.16), sd + 15, 0.9);
      quad(g, door + 5, -64, 20, 38, DK, sd + 16, 0.8); poly(g, [door + 5, -42, door + 17, -64, door + 21, -64, door + 5, -34], mix(DK, CO[1], 0.4));
      S.light(door + 5, -64, 20, 38, { thr: 0.24, c: PAL.warmLight, k: 0.55 });
      mark(g, door + 25.4, -30, 3.4, 1.6, 1.4, PAL.gold); quad(g, door + 5, -20, 20, 14, FD, sd + 17, 0.8);
      quad(g, door - 3, -2.6, 36, 2.6, ST[0], sd + 18, 0.6);
    } else if (k === 2) {
      var rows = floor((h - 104) / 42), cols = H(sd, 2) < 0.4 ? 4 : 3, ww = cols === 3 ? 26 : 20, gx = (w - cols * ww) / (cols + 1);
      var full = floor(H(sd, 15) * rows * cols), full2 = h > 240 && !calm ? floor(H(sd, 16) * rows * cols) : -1, none = H(sd, 17) < 0.5 ? floor(H(sd, 18) * rows * cols) : -1;
      var gl = mix(CO[1], WL[0], 0.38);
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        n = r * cols + c; y = -h + 18 + r * 42; wx = X(gx + c * (ww + gx), -y);
        if (n === full || n === full2) { win(g, S, wx, y, ww, 28, { trim: PAL.paper, curt: true, glow: 26, sh: H(sd, 19) < 0.5 ? mix(F, WL[0], 0.25) : null, box: !calm && H(sd, c + 60) < 0.6 ? WO[0] : null }); continue; }
        if (n === none) { quad(g, wx, y, ww, 28, mix(WL[0], WL[1], 0.45), sd + n, 2); continue; }                    // one bricked up long ago
        wx += (H(sd, n + 80) - 0.5) * 3; y += (H(sd, n + 90) - 0.5) * 3;
        if (H(sd, n + 140) < 0.12) continue;                // a blank bit of wall: the rows are not counted out
        quad(g, wx, y, ww, 27 + H(sd, n + 100) * 3, gl, sd + n, 2.2);                                              // a window is one touch of cobalt
        mark(g, wx + ww * 0.45, y + 11, ww * 0.8, 2.6, -0.95, mix(gl, PAL.paper, 0.45));
        if (H(sd, n + 150) < 0.4) quad(g, wx, y, ww, 8 + H(sd, n + 160) * 9, PAL.paper2, sd + n + 60, 1.6);   // a blind half down
        quad(g, wx - 2.4, y + 28.6, ww + 4.8, 2.4, PAL.paper2, sd + n + 30, 0.8);
        if (H(sd, n + 110) < 0.55) S.light(wx, y, ww, 28, { thr: 0.3 + H(sd, n + 120) * 0.42, c: H(sd, n + 130) < 0.2 ? '#e8e2f2' : PAL.warmLight, k: 0.85, g: 0 });
      }
      plain(g, M([-4, h - 1, -4.4, h + 7, 85, h + 7.6 + (H(sd, 13) - 0.5) * 3, 174.4, h + 7, 174, h - 1]), PAL.paper2, sd + 21, 0.8);   // the cornice
      quad(g, X(-3.4, h), -h - 0.4, w + 6.8, 2, mix(WL[1], SH[1], 0.5), sd + 22, 0.8);
      if (H(sd, 3) < 0.4 && !calm) waterTank(g, X(40 + H(sd, 4) * 80, h), -h - 7, 1.25, WO[0]);
      else if (H(sd, 3) < 0.75) { wx = X(30 + H(sd, 4) * 90, h); quad(g, wx, -h - 21, 30, 14, mix(WL[1], ST[1], 0.5), sd + 23, 1.6); quad(g, wx + 20, -h - 30, 4, 9, ST[2], sd + 24, 1); }
      quad(g, x0 + 10, -93.6, w - 20, 21, FD, sd + 25, 1.2);                                                       // the name board: paper, its name brushed
      quad(g, x0 + 11.4, -92.6, w - 23, 18, PAL.paper2, sd + 26, 1.4);
      P.dry(g, [x0 + 30, -82, x0 + 86, -84.4, x0 + 142, -81], 12, tint(aw, 0.6), { seed: sd + 27, den: 'dry' });
      shopName(g, B, calm ? mix(PAL.ink, F, 0.35) : PAL.ink, calm ? 0 : aw);
    } else {
      if (B.awn) {
        var nn = 9, tw = (w - 26) / nn, bw = (w - 8) / nn, ap = [13, 74.6, 157, 74];
        P.cast(g, M([3, 54, 167, 54, 168, 27, 124, 23, 66, 28, 2, 25]), 0.85, { seed: sd + 30, rag: 2.4, mul: true });   // the shop front in its awning's shade
        for (r = nn; r >= 0; r--) { ap.push(4 + r * bw + (H(sd, r + 31) - 0.5) * 1.6, 53); if (r) ap.push(4 + (r - 0.5) * bw, 46.6 + (H(sd, r + 41) - 0.5) * 1.6); }
        wp = P.paint(g, M(ap), PAL.paper, { seed: sd + 32, rag: 1, amp: 0.7, tracks: 0 });
        P.inside(g, wp, function () {
          for (var j = 0; j < nn; j += 2) P.paint(g, M([13 + j * tw, 76, 13 + (j + 1) * tw + (H(sd, j + 51) - 0.5) * 3, 76, 4 + (j + 1) * bw + (H(sd, j + 61) - 0.5) * 3, 44, 4 + j * bw, 44]), aw, { seed: sd + j, rag: 1, amp: 0.8, tracks: 0.2, dir: 1.5 });
          P.cast(g, M([2, 54, 168, 53.4, 168, 44, 2, 44]), 0.6, { seed: sd + 33, rag: 1, mul: true });              // the valance hangs turned from the sun
        });
      } else if (!calm) {                                 // a hanging sign instead
        quad(g, x0 + 10, -122, 21, 1.8, METAL, sd + 34, 0.5); quad(g, x0 + 14, -121, 1, 6, METAL, sd + 35, 0.3); quad(g, x0 + 25, -121, 1, 6, METAL, sd + 36, 0.3);
        P.paint(g, [x0 + 9.6, -115, x0 + 30.4, -115.6, x0 + 30, -98.6, x0 + 10, -99], aw, { seed: sd + 37, rag: 0, amp: 0.7, tracks: 0.2, soft: true });
        blob(g, x0 + 20, -107, 5, 5, PAL.paper, sd + 38); blob(g, x0 + 20, -107, 2.4, 2.6, aw, sd + 39);
      }
    }
  }

  /** the fountain: two bowls on a stem over a round pool. Pale stone, one light, the water the place's cerulean */
  function paintFountain(g, x) {
    var y = -22, lt = tint(ST[0], 0.5), wt = mix(PAL.sky, CE[0], 0.45), sdw = mix(ST[1], SH[1], 0.25);
    function bowl(cy, rx, dp, sd) {
      P.paint(g, [x - rx, cy, x - rx * 0.7, cy + dp * 0.94, x, cy + dp, x + rx * 0.72, cy + dp * 0.92, x + rx, cy], ST[0], { seed: sd, rag: 1, amp: 0.8, tracks: 0.3, dir: 0.1, turn: 0.4, shade: sdw, soft: true });
      poly(g, P.blobPts(x, cy, rx, rx * 0.15, sd + 1, 16, 0.03), lt); poly(g, P.blobPts(x, cy + 0.4, rx * 0.86, rx * 0.105, sd + 2, 16, 0.03), wt);
    }
    P.paint(g, [x - 62, y, x - 61, y + 13, x - 30, y + 20, x + 30, y + 20.4, x + 61, y + 13, x + 62, y], ST[0], { seed: 61, rag: 1, amp: 0.9, tracks: 0.4, dir: 0.02, turn: 0.4, shade: sdw, soft: true });   // the pool's wall
    poly(g, P.blobPts(x, y, 62, 10, 62, 18, 0.02), lt); poly(g, P.blobPts(x, y + 0.8, 56, 7.8, 63, 18, 0.02), wt);
    mark(g, x + 16, y + 3.4, 60, 2.6, 0.02, mix(wt, CO[1], 0.4));
    P.paint(g, [x - 6, y, x - 5.4, y - 60, x + 6, y - 60, x + 6.4, y], ST[0], { seed: 64, rag: 1, amp: 0.6, tracks: 0.3, dir: 1.55, turn: 0.4, shade: sdw });
    quad(g, x - 11, y - 9, 22, 9, ST[0], 65, 1.4); quad(g, x - 9, y - 34, 18, 4, lt, 66, 1);
    bowl(y - 60, 36, 16, 67);
    P.paint(g, [x - 3.6, y - 60, x - 3.2, y - 92, x + 3.4, y - 92, x + 3.8, y - 60], ST[0], { seed: 70, rag: 1, amp: 0.5, tracks: 0.2, dir: 1.55, turn: 0.4, shade: sdw });
    bowl(y - 92, 18, 9.6, 71);
    quad(g, x - 1.8, y - 104, 3.6, 12, ST[0], 74, 0.6); blob(g, x, y - 105.4, 2.8, 2.8, lt, 75);
  }

  function bistro(g, x) {                                 // a cafe table and two chairs: bent metal, one dark tone
    var k, c = METAL;
    quad(g, x - 0.9, -25, 1.8, 25, c, 1, 0.5); mark(g, x, -0.8, 12, 1.4, 0, c);
    poly(g, P.blobPts(x, -24.4, 12.4, 3, 2, 12, 0.04), ST[1]); poly(g, P.blobPts(x, -26, 12, 2.8, 3, 12, 0.04), PAL.paper);
    quad(g, x - 5, -32, 4.6, 5.6, PAL.paper2, 4, 0.8); quad(g, x + 2, -31, 4, 4.6, PAL.coral, 5, 0.8);
    for (k = -1; k <= 1; k += 2) {
      P.line(g, [x + k * 17, 0, x + k * 18, -15, x + k * 26, -15, x + k * 27, 0], c, 1.6, 0.95, k + 6);
      P.line(g, [x + k * 26, -15, x + k * 27.4, -26, x + k * 28 - k * 3, -34, x + k * 26, -27], c, 1.6, 0.95, k + 8);
      quad(g, x + k * 22 - 5.4, -17.4, 10.8, 2.8, VI[1], k + 10, 0.8);
    }
  }
  function topiary(g, x, seed) {
    poly(g, [x - 7, -13, x + 7.4, -13.4, x + 5.4, 0, x - 5.4, 0], SI[0]); poly(g, [x + 2.6, -13.2, x + 7.4, -13.4, x + 5.4, 0, x + 2, 0], SI[1]);
    quad(g, x - 8, -15.6, 16, 3.2, tint(SI[0], 0.3), seed, 0.8); quad(g, x - 0.9, -24, 1.8, 10, WO[2], seed + 1, 0.5);
    crown(g, x, -33, 11, 12, seed, LEAF.hedge);
  }

  /** the plaza and the avenue, as the ground strip's steps: the stage is pale stone under a level brush, its joints pencil */
  function pavePlaza() {
    return [function (g, a, b, S) {                       /* the stage, a thin brick band along its back and its front */
      var i, x, w;
      for (i = floor((a - DOFF) / DPITCH) - 1; DOFF + i * DPITCH < b + DPITCH; i++) if (!dGap(i)) S.wash(DOFF + i * DPITCH + DPITCH / 2, 14, 96, 22, '#ffc070', 0.6, 0.22);   // light from the shop windows
      w = P.paint(g, band(a, b, -3, WALK + 4, 3, 0.5), STAGE, { seed: 3, rag: 1, amp: 1, under: OC[0], tracks: 0.6, dir: 0.01 });
      P.inside(g, w, function () {
        P.paint(g, bandB(a, b, -6, 7.4, 31, 0.7), mix(SI[0], STAGE, 0.5), { seed: 31, rag: 1, amp: 0.8, tracks: 0.5, dir: 0.01 });
        P.scum(g, band(a, b, 82, WALK + 4, 33, 1.4), mix(SI[0], STAGE, 0.55), { seed: 33, den: 'dry', dir: 0.01, a: 0.85 });
        for (i = floor(a / 260) - 1; i * 260 < b + 260; i++) {
          x = i * 260 + H(i, 5) * 130;
          P.scum(g, [x, 20 + H(i, 6) * 30, x + 140, 14 + H(i, 7) * 30, x + 190, 56 + H(i, 8) * 20, x + 30, 62 + H(i, 9) * 20], OC[0], { seed: i + 2, den: 'thin', dir: 0.02, a: 0.4 });
          P.scum(g, [x + 130, 30 + H(i, 13) * 20, x + 250, 26 + H(i, 14) * 20, x + 270, 60, x + 150, 66], SH[0], { seed: i + 3, den: 'thin', dir: 0.02, a: 0.3 });
          P.dry(g, [x + 60, 40 + H(i, 10) * 36, x + 150, 38 + H(i, 11) * 36, x + 250, 42 + H(i, 12) * 36], 5, tint(STAGE, 0.5), { seed: i + 4, den: 'thin', a: 0.8 });   // wear
        }
        P.scum(g, [a - 20, -3, b + 20, -3, b + 20, 9, (a + b) / 2, 12, a - 20, 8], ST[1], { seed: 4, den: 'thin', dir: 0.01, a: 0.6 });   // a pooled edge under the shops
      });
    }, function (g, a, b) {                               /* slab joints at uneven spacing, wider toward us; the compass rose */
      var i, j, x, k, r, tw, rows = [8, 31, 57, 82];
      for (r = 0; r < 3; r++) {
        tw = 62 + r * 14;
        for (i = floor(a / tw) - 1; i * tw < b + tw; i++) {
          x = i * tw + r * 23 + (H(i, 80 + r) - 0.5) * 16; if (H(i, 84 + r) < 0.1) continue;
          P.line(g, [x, rows[r] + 1, x - 2 - r + (H(i, 87 + r) - 0.5) * 2, rows[r + 1] - 1], PAL.pencil, 1.1, 0.32 + H(i, 90 + r) * 0.2, i + r * 9);
        }
        if (r) for (i = floor(a / 420) - 1; i * 420 < b + 420; i++) { x = i * 420 + H(i, 95 + r) * 60; P.line(g, [x, rows[r] + (H(i, 96 + r) - 0.5), x + 190, rows[r] + (H(i, 97 + r) - 0.5) * 1.6, x + 380 - H(i, 98 + r) * 70, rows[r] + (H(i, 99 + r) - 0.5)], PAL.pencil, 1.1, 0.36, i + r); }
      }
      for (i = floor(a / 31) - 1; i * 31 < b; i++) if (H(i, 70) < 0.6) P.line(g, [i * 31 + H(i, 71) * 8, 83.4, i * 31 + H(i, 71) * 8 - 1, 89.4], PAL.pencil, 1, 0.4, i);
      for (j = floor(a / DGAP) - 1; j * DGAP < b + 200; j++) {     // a compass rose set into the paving, out of the way
        x = j * DGAP + 870;
        g.save(); g.translate(x, 46); g.scale(1, 0.36); g.globalAlpha = 0.6;
        poly(g, P.blobPts(0, 0, 30, 30, 5, 18, 0.03), mix(SI[0], STAGE, 0.45)); poly(g, P.blobPts(0, 0, 26, 26, 6, 18, 0.03), tint(STAGE, 0.4)); g.fillStyle = mix(SI[0], STAGE, 0.3);
        for (k = 0; k < 8; k++) { r = (k % 2 ? 15 : 25) + H(k, 7) * 2; g.beginPath(); g.moveTo(cos(k * PI / 4) * r, sin(k * PI / 4) * r); g.lineTo(cos(k * PI / 4 + 0.36) * 6, sin(k * PI / 4 + 0.36) * 6); g.lineTo(cos(k * PI / 4 - 0.36) * 6, sin(k * PI / 4 - 0.36) * 6); g.fill(); }
        g.restore();
      }
    }, function (g, a, b) {                               /* the kerb and the avenue: violet-grey, never navy; a pooled edge under the kerb */
      var w = P.paint(g, band(a, b, WALK + 10, 306, 21, 0.6), ROAD, { seed: 21, rag: 1, amp: 1.2, under: SH[0], tracks: 0.75, dir: 0 }), i, x;
      P.inside(g, w, function () {
        P.scum(g, band(a, b, WALK + 9, WALK + 23, 23, 3), ROAD_DK, { seed: 22, den: 'dry', dir: 0.01, a: 0.75 });
        for (i = floor(a / 330) - 1; i * 330 < b + 330; i++) {
          x = i * 330 + H(i, 25) * 160;
          P.scum(g, [x, 126 + H(i, 26) * 30, x + 190, 118 + H(i, 27) * 30, x + 230, 150 + H(i, 28) * 40, x + 40, 162 + H(i, 29) * 30], OC[0], { seed: i + 24, den: 'thin', dir: 0.01, a: 0.36 });
          P.dry(g, [x + 120, 172 + H(i, 30) * 50, x + 260, 168 + H(i, 31) * 50, x + 420, 174 + H(i, 32) * 50], 7, SH[0], { seed: i + 26, den: 'thin', a: 0.5 });
        }
        P.scum(g, band(a, b, 236, 306, 27, 8), ROAD_DK, { seed: 28, den: 'dry', dir: 0.01, a: 0.6 });
      });
      P.paint(g, band(a, b, WALK - 2, WALK + 6, 15, 0.4), tint(ST[0], 0.55), { seed: 15, rag: 1, amp: 0.7, tracks: 0.2, dir: 0 });   // the granite kerb's top ...
      plain(g, band(a, b, WALK + 4.6, WALK + 13.4, 17, 0.5), ST[1], 17, 0.6);                                         // ... and its face
      for (i = floor(a / 120) - 1; i * 120 < b; i++) { x = i * 120 + (H(i, 18) - 0.5) * 30; P.line(g, [x, WALK - 1, x - 1.4, WALK + 13], PAL.pencil, 1.1, 0.5, i); }
    }, function (g, a, b) {                               /* on the avenue: worn dashes, the crossing, the manhole that steams, a drain */
      var i, j, x, k, c = tint(ROAD, 0.72);
      for (i = floor(a / 96) - 1; i * 96 < b; i++) {
        x = i * 96 + 10 + (H(i, 40) - 0.5) * 6; if (H(i, 41) < 0.08) continue;
        P.dry(g, [x, 211.5, x + 24, 211 + H(i, 42), x + 44 + H(i, 43) * 12, 212], 5, c, { seed: i, den: H(i, 44) < 0.25 ? 'thin' : 'dry', dir: 0.02 });
      }
      for (j = floor(a / DGAP) - 1; j * DGAP < b + 300; j++) {
        x = j * DGAP + 836;                                 // zebra crossing: six bars of worn paint, no two alike
        for (k = 0; k < 6; k++) P.scum(g, [x + k * 21 + H(k, 45) * 2, WALK + 19 + H(k, 46) * 3, x + k * 21 + 12.5, WALK + 18, x + k * 21 + 11 + H(k, 47) * 3, 304, x + k * 21 - 1, 304], tint(ROAD, 0.8), { seed: k + j, den: k % 3 === 1 ? 'thin' : 'dry', dir: 1.5, a: 0.95, amp: 1 });
        x = j * DGAP + 62;                                  // the manhole that steams
        P.paint(g, P.blobPts(x, 148, 25, 7.6, 3, 12, 0.06), ROAD_DK, { seed: 45, rag: 1, amp: 0.6, tracks: 0.4, soft: true });
        plain(g, P.blobPts(x - 0.6, 147.2, 21, 5.8, 4, 12, 0.05), mix(ROAD, ROAD_DK, 0.45), 46, 0);
        for (k = -2; k <= 2; k++) P.line(g, [x - 17 + abs(k) * 2, 147.2 + k * 2, x + 17 - abs(k) * 2, 147 + k * 2], SH[2], 1, 0.5, k + 6);
        x = j * DGAP + 520;                                 // the storm drain in the kerb: a planned dark
        plain(g, [x, WALK + 7, x + 29, WALK + 6.6, x + 30, WALK + 11.8, x - 0.6, WALK + 12.2], mix(SH[2], ROAD, 0.2), 47, 0.5);
        x = j * DGAP + 1260 + H(j, 48) * 60;                // a mended patch, a shade off
        k = P.paint(g, [x, 176, x + 52, 172, x + 60, 196, x + 8, 201], mix(ROAD, SH[1], 0.4), { seed: j + 48, rag: 1, amp: 1.6, tracks: 0.5, dir: 0.4 });
        P.line(g, k.concat(k[0], k[1]), PAL.pencil, 1.1, 0.4, j + 49);
      }
    }, function (g, a, b) {                               /* along the back edge: planters behind the stand and the line, bollards by the fountain, cafe tables and pots by the shops */
      var i, j, x, k, B, px;
      for (j = floor(a / DGAP) - 1; j * DGAP < b + 200; j++) {
        x = j * DGAP + 270;
        for (k = 0; k < 3; k++) {
          px = x + 10 + k * 122;
          hedge(g, px + 3, px + 107, -11, 20 + H(k, 61) * 5, j * 9 + k + 60, LEAF.hedge, true);
          P.paint(g, [px, 0, px - 0.6, -13, px + 110.6, -13.6, px + 110, 0], ST[0], { seed: k + 62, rag: 1, amp: 0.7, under: OC[0], tracks: 0.4, dir: 0.02 });
          quad(g, px - 1.6, -15.6, 113.2, 3.4, tint(ST[0], 0.5), k + 63, 0.9); quad(g, px - 0.4, -12.2, 111, 1.6, ST[1], k + 64, 0.6);
        }
        for (k = 0; k < 5; k++) {
          px = x + 390 + k * 29;
          if (k < 4) P.line(g, [px, -15, px + 14.5, -9 - H(k, 65) * 2, px + 29, -15], METAL, 1.3, 0.85, k + 66);
          poly(g, [px - 2.8, 0, px - 2.4, -16.6, px - 1, -18.4, px + 1.2, -18.4, px + 2.6, -16.6, px + 2.8, 0], METAL);
          quad(g, px - 2.8, -13, 5.6, 1.8, PAL.coral, k + 67, 0.5); quad(g, px - 1.7, -16, 0.9, 14, PAL.paper, k + 68, 0.3);
        }
      }
      for (i = floor((a - DOFF) / DPITCH) - 1; DOFF + i * DPITCH < b + DPITCH; i++) {
        if (dGap(i)) continue;
        B = dShop(i); if (B.calm) continue;
        if (B.door - 9 > B.x0 + 14) topiary(g, B.door - 9, i + 5);       // a pot either side of the door, but none crowding the next shop's
        if (B.door + 41 < B.x1 - 14) topiary(g, B.door + 41, i + 6);
        if (B.kind === 0 || B.kind === 2 || B.kind === 5) bistro(g, B.door > B.x0 + 60 ? B.x0 + 38 : B.x1 - 46);
        else if (B.kind === 1 || B.kind === 4) {            // a newspaper box
          x = B.door > B.x0 + 60 ? B.x0 + 30 : B.x1 - 34;
          P.paint(g, [x - 8, -3, x - 8.4, -27, x + 8, -27.6, x + 8.4, -3], mix(CO[1], CO[2], 0.3), { seed: i, rag: 0, amp: 0.6, tracks: 0.3, dir: 1.5 });
          quad(g, x - 6, -24, 12, 8, PAL.paper, i + 1, 1); quad(g, x - 6, -3, 2, 3, METAL, i + 2, 0.4); quad(g, x + 4, -3, 2, 3, METAL, i + 3, 0.4);
        }
      }
      // the paper's tooth by material: light on the sunlit stage (the frame's quiet passage), full on the road
      P.tooth(g, 0.2);
      g.save(); g.beginPath(); g.rect(a - 400, WALK + 5, b - a + 800, 400); g.clip(); P.tooth(g, 0.28); g.restore();
    }];
  }

  function paintSignal(g) {                               // foot at 0,0: metal, one dark tone cut crisp, a stripe of paper down the sun side
    var k;
    quad(g, -5, -9, 10, 9, METAL, 1, 0.8); poly(g, [-2.6, -8, -2.2, -150, 2.2, -150, 2.6, -8], METAL);
    quad(g, -1.5, -146, 0.9, 134, PAL.paper, 2, 0.3); quad(g, 0.9, -148, 1.3, 138, PAL.coolShade, 3, 0.3);
    poly(g, [-9.5, -150, -10, -193, -7, -196.4, 7.4, -196, 10, -192, 9.5, -150], PAL.indigo); poly(g, [-8, -152, -8.2, -192, -5.4, -194, -4.6, -152], METAL);
    for (k = 0; k < 3; k++) { blob(g, 0, -186 + k * 14, 5.4, 5.4, PAL.night, k + 4); poly(g, [-6.6, -188 + k * 14, -4, -192.4 + k * 14, 4, -192.4 + k * 14, 6.6, -188 + k * 14, 3, -190.4 + k * 14, -3, -190.4 + k * 14], PAL.indigo); }
    quad(g, -14, -98, 11, 15, PAL.indigo, 8, 0.8); quad(g, -12, -96, 7, 11, PAL.night, 9, 0.5);
  }

  function downtown(S) {
    S.frontCol = ROAD_DK; S.wetCol = PAL.indigo; S.air = AIR; S.puddles = [[16, 80, 170], [122, 190, 230]]; S.gutter = WALK + 15;
    var hi = S.dpr > 1.5 ? 0.62 : 0.9;
    var lamp = S.sprite(40, 162, 8, 160, function (g) { paintLamp(g, 'city'); });
    var signal = S.sprite(34, 204, 20, 200, paintSignal);
    var NIGHTCAR = mix(PAL.indigo, ST[1], 0.45);
    var cars = [carSprite(S, PAL.mustard, 'taxi'), carSprite(S, PAL.mustard, 'taxi'), carSprite(S, PAL.paper2, 'car'), carSprite(S, CO[1], 'car'), carSprite(S, PAL.coral, 'car'), carSprite(S, NIGHTCAR, 'van'), carSprite(S, PAL.paper2, 'van')];

    /* FAR: the skyline in one tone of the place's air, two rows deep; a roof now and then is cut on the slant */
    S.strip({ name: 'far skyline', p: 0.16, top: 400, bot: 12, res: 0.5, rk: 0.3, paint: function (g, a, b, S) {
      var i, x, w, h, k, row, c0, m, ln;
      for (row = 0; row < 2; row++) {
        c0 = row ? mix(AIR, CO[1], 0.42) : mix(AIR, CO[1], 0.2);
        for (i = floor(a / 44) - 2; i * 44 < b + 60; i++) {
          if (H(i, 607 + row) < 0.2) continue;
          m = 0.5 + 0.5 * ridgeY(i * 44, 95 + row, 1000 + row * 300);
          x = i * 44 + H(i, 601 + row) * 24; w = 24 + H(i, 603 + row) * 30; h = (row ? 70 : 110) + (0.3 + 0.7 * H(i, 605 + row)) * (60 + m * (row ? 150 : 200));
          k = H(i, 609 + row); ln = (H(i, 611 + row) - 0.5) * 3;
          plain(g, [x, 13, x + ln, -h, x + w + ln, -h - (k >= 0.25 && k < 0.45 ? 14 : (H(i, 613) - 0.5) * 3), x + w, 13], c0, i + row * 50, 1.2);
          if (k < 0.25) { quad(g, x + w * 0.25 + ln, -h - 12, w * 0.5, 13, c0, i, 1.6); quad(g, x + w / 2 - 0.7 + ln, -h - 30, 1.4, 19, c0, i + 1, 0.5); }
          else if (k >= 0.45 && k < 0.6) quad(g, x + w * 0.1 + ln, -h - 5, w * 0.8, 6, c0, i + 2, 1.4);
          for (k = 0; k < 9; k++) if (H(i, 620 + k + row * 20) < 0.6) S.light(x + 3 + H(i, 640 + k + row * 20) * (w - 8), -h + 8 + H(i, 660 + k + row * 20) * (h - 40), 2.4, 3, { thr: 0.2 + H(i, 680 + k + row * 20) * 0.6, k: 0.8 });
        }
      }
      P.tooth(g, 0.42);
    } });

    S.fn(0.16, function (ctx, va, vb, env, S, view) {     // a plane crossing high over the city now and then, drawing a line of vapour
      var T = 44, n = floor(env.t / T), u = (env.t - n * T) / 24, dir = n % 2 ? -1 : 1, span = vb - va + 420, a = (1 - LT.wet * 2) * (1 - 0.8 * SS.smooth((LT.cloud - 0.4) / 0.4)), x, y, k, len;
      if (env.reduced || u >= 1 || a <= 0.02) return;
      x = dir > 0 ? va - 210 + u * span : vb + 210 - u * span; y = -view.groundY / view.scale * (0.7 + 0.16 * H(n, 991)) - u * 26; len = min(300, u * span);
      ctx.strokeStyle = lit(PAL.paper, 0.6); ctx.lineCap = 'round';
      for (k = 0; k < 8; k++) {                           // the trail widens and thins behind it
        ctx.globalAlpha = a * 0.55 * (1 - k / 8) * (1 - LT.night * 0.7); ctx.lineWidth = 1.2 + k * 0.55;
        ctx.beginPath(); ctx.moveTo(x - dir * (7 + k * len / 8), y + k * 3.25 * 26 / span * len / 8); ctx.lineTo(x - dir * (7 + (k + 1) * len / 8), y + (k + 1) * 3.25 * 26 / span * len / 8); ctx.stroke();
      }
      ctx.lineCap = 'butt'; ctx.globalAlpha = a; ctx.fillStyle = lit(PAL.paper);
      ctx.beginPath(); ctx.ellipse(x, y, 9, 1.9, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + dir * 1, y); ctx.lineTo(x - dir * 5, y + 6.4); ctx.lineTo(x - dir * 2.4, y + 6.4); ctx.lineTo(x + dir * 4.4, y); ctx.fill();   // near wing
      ctx.beginPath(); ctx.moveTo(x - dir * 6.4, y); ctx.lineTo(x - dir * 10.4, y - 4.6); ctx.lineTo(x - dir * 8.4, y - 4.6); ctx.lineTo(x - dir * 4, y); ctx.fill();   // tail fin
      ctx.fillStyle = lit(SH[0]); ctx.beginPath(); ctx.moveTo(x + dir * 2, y - 0.6); ctx.lineTo(x - dir * 1.6, y - 4); ctx.lineTo(x, y - 4); ctx.lineTo(x + dir * 4.4, y - 0.6); ctx.fill();   // far wing
      if (LT.night > 0.3 && sin(env.t * 6) > 0.2) glow(ctx, PAL.coral, x - dir * 9, y - 4.6, 7, a);
      ctx.globalAlpha = 1;
    });

    /* MID: the towers. Warm stone and cobalt glass in the air's tone, never grey; the sunset lies in the glass as a second painting */
    function towerStep(warm, odd) { return function (g, a, b, S) { for (var i = floor(a / 150) - 2, T; i * 150 < b + 160; i++) { if ((i & 1) !== odd) continue; T = dTower(i); if (!T.skip) tower(g, S, T, warm); } if (odd && !warm) P.tooth(g, 0.42); }; }
    S.strip({ name: 'towers', p: 0.42, top: 474, bot: 12, res: hi, rk: 0.6, haze: 0.34, paint: [towerStep(false, 0), towerStep(false, 1)] });
    var warm = S.strip({ name: 'sunset glass', hidden: true, p: 0.42, top: 474, bot: 12, res: hi * 0.75, paint: [towerStep(true, 0), towerStep(true, 1)] });
    S.fn(0.42, function (ctx, va, vb, env) {              // the sunset in the glass, roof steam, beacons, pigeons wheeling
      var im = warm.im, w = env.weather || {}, a = LT.warm * (1 - LT.night * 0.8) * (1 - (w.cloud || 0) * 0.75) * 0.85, i, T, t = env.reduced ? 1 : env.t, bl;
      if (im && a > 0.02) { ctx.globalAlpha = min(1, a); ctx.drawImage(im.c, warm.a, -warm.top, im.c.width / im.ppu, im.c.height / im.ppu); ctx.globalAlpha = 1; }
      bl = clamp((LT.night - 0.25) * 4, 0, 1);
      for (i = floor(va / 150) - 2; i * 150 < vb + 160; i++) {
        T = dTower(i); if (T.skip) continue;
        if (T.st === 0 && H(T.sd, 70) < 0.5) smoke(ctx, T.x + T.w * 0.3, -T.h - 15, env, i, 1.5);
        if (bl > 0.02 && T.h > 300) {
          glow(ctx, PAL.coral, T.st === 1 ? T.x + T.w / 2 : T.x + T.w * (T.st === 2 ? 1 : 0.7), -T.h - (T.st === 1 ? 46 : T.st === 2 ? 30 : 34), 9, bl * (env.reduced ? 0.7 : 0.25 + 0.75 * max(0, sin(t * 2.2 + i * 1.7))));
          ctx.globalAlpha = 1;
        }
      }
      flock(ctx, va, vb, env, 27, -350, -250, 7, lit(PAL.inkSoft));
    });

    /* the far side of the plaza: a street of warm fronts three values deep, a window one touch; the old clock tower; plane trees */
    function planes(odd) {
      return function (g, a, b) {
        for (var i = floor(a / 92) - 1, x; i * 92 < b + 92; i++) {
          if ((i & 1) !== odd) continue;
          x = i * 92 + H(i, 721) * 30; quad(g, x - 1.8, -46, 3.6, 46, mix(WO[1], AIR, 0.35), i, 1.4);
          crown(g, x, -62, 27 + H(i, 722) * 6, 25, i + 730, hazePal(i % 3 ? LEAF.deep : LEAF.fresh, AIR, 0.36));
        }
        if (odd) P.tooth(g, 0.42);
      };
    }
    S.strip({ name: 'avenue', p: 0.7, top: 350, bot: 8, res: 0.8, rk: 0.5, glint: true, haze: 0.3, hazeY: -30, paint: [function (g, a, b, S) {
      var i, x, w = 125, h, c, cs, k, y, r, wx, WL, ln, gl = mix(CO[1], AIR, 0.3);
      for (i = floor(a / 124) - 1; i * 124 < b + 124; i++) {
        x = i * 124; h = 150 + floor(H(i, 701) * 5) * 22; WL = WALLS[(((i * 3 + 2) % 7) + 7) % 7]; c = mix(WL[0], AIR, 0.46); cs = mix(WL[1], AIR, 0.46); ln = (H(i, 705) - 0.5) * 2.4;
        plain(g, [x + w - 9, 8, x + w - 9 + ln, -h + 3, x + w + ln, -h + 6, x + w, 8], cs, i + 1, 0.8);
        P.paint(g, [x, 8, x + ln, -h, x + w * 0.5 + ln, -h + (H(i, 706) - 0.5) * 3, x + w - 8 + ln, -h + 1, x + w - 8, 8], c, { seed: i + 3, rag: 1, amp: 1.5, tracks: 0.25, dir: 0.03 });
        quad(g, x - 1 + ln, -h - 4, w - 6, 5, mix(PAL.paper2, AIR, 0.3), i + 4, 1.4);
        for (r = 0, y = -h + 13; y < -70; y += 26, r++) for (k = 0; k < 4; k++) {
          if (H(i, r * 5 + k + 790) < (calmAt(x + 60) ? 0.6 : 0.4)) continue;       // no grid: many are simply not drawn
          wx = x + 13 + k * 28 + (H(i, r * 5 + k + 800) - 0.5) * 3;
          mark(g, wx + 7, y + 8 + (H(i, r * 5 + k + 810) - 0.5) * 3, 13, 5, 1.5, mix(gl, c, 0.3));
          if (H(i, r * 5 + k + 710) < 0.6 && y < -106 && abs(((wx + 7 - 352) % DGAP + DGAP * 1.5) % DGAP - DGAP / 2) > 34) S.light(wx + 2.5, y + 2, 9, 12, { thr: 0.28 + H(i, r * 5 + k + 760) * 0.45, k: 0.7, c: PAL.warmLight });
        }
        plain(g, [x, 8, x, -58, x + w - 8, -57, x + w - 8, 8], mix(c, SH[1], 0.3), i + 5, 1); quad(g, x + 9, -44, w - 27, 34, mix(CO[0], AIR, 0.35), i + 6, 1.6);
        plain(g, [x + 7, -59, x + w - 16, -59.6, x + w - 12, -45, x + 3, -45.6], mix(AWN[((i % 6) + 6) % 6], AIR, 0.5), i + 7, 1);
        if (H(i, 703) < 0.3) waterTank(g, x + 30 + H(i, 704) * 60, -h - 4, 0.9, mix(WO[0], AIR, 0.45));
        else if (H(i, 703) < 0.6) quad(g, x + 20 + H(i, 704) * 60, -h - 14, 26, 10, mix(cs, SH[1], 0.2), i + 8, 1.6);
      }
    }, function (g, a, b, S) {
      var i, x, k, w, TW = mix(ST[0], AIR, 0.1), TS = mix(ST[1], AIR, 0.2), RF = mix(VI[0], AIR, 0.2), RS = mix(VI[1], AIR, 0.2), gl = mix(CO[1], AIR, 0.2);
      for (i = floor(a / DGAP) - 1; i * DGAP < b + 200; i++) {    // the old clock tower: its face is one of the frame's reserved whites
        x = i * DGAP + 352;
        w = P.paint(g, [x - 22, 8, x - 21.2, -292, x + 22.8, -293, x + 22, 8], TW, { seed: 5, rag: 1, amp: 1.2, under: OC[0], tracks: 0.35, dir: 1.55 });
        P.inside(g, w, function () { plain(g, [x + 9, 10, x + 9.8, -296, x + 28, -296, x + 28, 10], TS, 6, 0.8); P.scum(g, [x - 22, -120, x + 8, -130, x + 8, -40, x - 22, -30], OC[0], { seed: 7, den: 'thin', dir: 1.5, a: 0.4 }); });
        quad(g, x - 26, -214, 52, 5, tint(TW, 0.4), 8, 1.2); quad(g, x - 25, -209, 50, 1.8, TS, 9, 0.6);
        quad(g, x - 26, -297, 52, 6.4, tint(TW, 0.4), 10, 1.2); quad(g, x - 25, -290.6, 50, 1.8, TS, 11, 0.6);
        for (k = -1; k <= 1; k += 2) { poly(g, [x + k * 9 - 4, -166, x + k * 9 - 4.2, -196, x + k * 9 - 2, -200, x + k * 9 + 2.4, -199.6, x + k * 9 + 4, -196, x + k * 9 + 4, -166], gl); S.light(x + k * 9 - 4, -196, 8, 30, { thr: 0.5, k: 0.6, c: PAL.warmLight }); }
        poly(g, P.blobPts(x, -252, 19.4, 19.4, 12, 16, 0.03), TS); poly(g, P.blobPts(x, -252, 16.5, 16.5, 13, 16, 0.025), PAL.paper);
        for (k = 0; k < 12; k++) mark(g, x + cos(k * PI / 6) * 13.6, -252 + sin(k * PI / 6) * 13.6, k % 3 ? 2 : 3.6, 0.9, k * PI / 6, PAL.inkSoft);
        P.line(g, [x, -252, x - 5.5, -259], PAL.ink, 2.2, 0.95, 14); P.line(g, [x, -252, x + 9.5, -257.5], PAL.ink, 1.4, 0.95, 15); blob(g, x, -252, 1.6, 1.6, PAL.ink, 16);
        plain(g, [x - 27, -296, x - 6, -334, x + 6.4, -334, x + 27, -296], RF, 17, 0.9); plain(g, [x + 2, -334, x + 6.4, -334, x + 27, -296, x + 11, -296], RS, 18, 0.8);
        quad(g, x - 0.8, -350, 1.6, 17, TS, 19, 0.4); mark(g, x, -351, 5, 2.2, 0.3, PAL.gold);
      }
    }, planes(0), planes(1)] });
    S.fn(0.7, function (ctx, va, vb) {                    // the clock face lights up
      var a = clamp((LT.night - 0.25) * 4, 0, 1), i, x;
      if (a < 0.02) return;
      for (i = floor(va / DGAP) - 1; i * DGAP < vb + 200; i++) {
        x = i * DGAP + 352; if (x < va - 60 || x > vb + 60) continue;
        ctx.globalAlpha = a * 0.5; ctx.fillStyle = PAL.warmLight; ctx.beginPath(); ctx.arc(x, -252, 16, 0, TAU); ctx.fill();
        glow(ctx, PAL.warmLight, x, -252, 44, a * 0.5); ctx.globalAlpha = 1;
      }
    });

    /* MAIN: the open plaza with its fountain, then the shops layer by layer */
    function layer(k) { return function (g, a, b, S) { for (var i = floor((a - DOFF) / DPITCH) - 1; DOFF + i * DPITCH < b + DPITCH; i++) if (!dGap(i)) shop(g, S, i, k); if (k === 3) P.tooth(g, 0.26); }; }
    S.strip({ name: 'shops', p: 1, top: 322, bot: 2, glint: true, paint: [function (g, a, b) {
      var j, x, k, w;
      for (j = floor(a / DGAP) - 1; j * DGAP < b + 200; j++) {     // the far half of the plaza, seen low: pale stone, its joints running to one point
        x = j * DGAP + 270;
        w = P.paint(g, [x - 4, 3, x - 4, -49, x + 250, -50.6, x + 514, -49, x + 514, 3], mix(ST[0], AIR, 0.25), { seed: 81, rag: 1, amp: 1, tracks: 0.5, dir: 0.01 });
        P.inside(g, w, function () {
          P.scum(g, [x - 4, -50, x + 514, -50, x + 514, -40, x + 260, -36, x - 4, -41], AIR, { seed: 82, den: 'thin', dir: 0.01, a: 0.8 });
          for (k = 1; k < 12; k++) if (k !== 7) P.line(g, [lerp(x + 255, x + k * 42.5, 0.82), -49, x + k * 42.5 + (H(k, 83) - 0.5) * 4, 2], PAL.pencil, 1, 0.3, k);
          for (k = 1; k < 4; k++) P.line(g, [x, -44 + k * k * 3.4, x + 250, -44.6 + k * k * 3.4, x + 510, -44 + k * k * 3.4], PAL.pencil, 1, 0.26, k + 20);
        });
        paintFountain(g, x + FOUNT);
      }
    }, function (g, a, b) {                               // THE NEST: a tall clipped hedge right behind the stand, one calm dark for the lemon awning to stand on
      for (var j = floor(a / DGAP) - 1, x; j * DGAP < b + 200; j++) { x = j * DGAP + 270; hedge(g, x + 136, x + 362, -9, 136, j + 41, K.FOL.hedge, false); }
    }, layer(0), layer(1), layer(2), layer(3)] });
    // the names once more, as the tubes that light at night: the same strokes in the tube's colour, laid over the board
    var neon = S.strip({ name: 'neon names', hidden: true, p: 1, top: 100, bot: 2, paint: function (g, a, b) {
      for (var i = floor((a - DOFF) / DPITCH) - 1, B; DOFF + i * DPITCH < b + DPITCH; i++) if (!dGap(i)) { B = dShop(i); shopName(g, B, B.neon, 0); }
    } });

    S.fn(1, function (ctx, va, vb, env) {                 // neon names, the fountain playing, pigeons on its rim
      var t = env.reduced ? 2 : env.t, na = clamp((LT.night - 0.26) * 5, 0, 1), i, j, B, k, x, y, u, fl;
      var im = neon.im, xa, xb;
      if (na > 0.02 && im) {
        for (i = floor((va - DOFF) / DPITCH) - 1; DOFF + i * DPITCH < vb + DPITCH; i++) {
          if (dGap(i)) continue;
          B = dShop(i); fl = neonFlicker(B, t, i, env); xa = max(B.x0, neon.a); xb = min(B.x1, neon.a + im.c.width / im.ppu);
          if (xb - xa < 1) continue;
          ctx.globalAlpha = na * fl * (B.calm ? 0.7 : 1);
          ctx.drawImage(im.c, (xa - neon.a) * im.ppu, 0, (xb - xa) * im.ppu, im.c.height, xa, -neon.top, xb - xa, im.c.height / im.ppu);
        }
        ctx.globalAlpha = 1;
      }
      for (j = floor(va / DGAP) - 1; j * DGAP < vb + 200; j++) {
        x = j * DGAP + 270 + FOUNT; y = -22;
        if (x < va - 90 || x > vb + 90) continue;
        if (na > 0.02) { glow(ctx, PAL.sky, x, y - 2, 78, na * 0.4, 15); glow(ctx, CE[0], x, y - 62, 44, na * 0.3, 14); ctx.globalAlpha = 1; }
        ctx.strokeStyle = lit(PAL.paper, 0.25); ctx.lineCap = 'round';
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
        ctx.fillStyle = lit(PAL.paper, 0.25);
        for (k = 0; k < 8; k++) { u = env.reduced ? 0.6 : sin(t * (2 + H(k, 771)) + k * 2.1); if (u > 0) { ctx.globalAlpha = u * 0.8; ctx.fillRect(x - 48 + H(k, 772) * 96, y - 4 + H(k, 773) * 9, 4 + H(k, 774) * 5, 0.9); } }
        ctx.globalAlpha = 1;
        puff(ctx, x, y - 2, 16, 0.3); puff(ctx, x - 22, y - 1, 9, 0.22); puff(ctx, x + 24, y - 1, 9, 0.22); ctx.globalAlpha = 1;
        if (LT.wet < 0.34) for (k = 0; k < 3; k++) {                                                                 // pigeons
          var px = x + [-52, 44, 57][k], py = y + [3.5, 5, 2.5][k], dir = k ? -1 : 1, bob = env.reduced ? 0 : max(0, sin(t * (2.6 + k * 0.7) + k * 2)) * 2.2;
          ctx.globalAlpha = clamp((0.34 - LT.wet) * 7, 0, 1);
          ctx.fillStyle = lit(k === 1 ? SH[1] : mix(SH[1], PAL.inkSoft, 0.4)); ctx.beginPath(); ctx.ellipse(px, py - 4, 5, 3.1, dir * -0.2, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(px - dir * 4, py - 5); ctx.lineTo(px - dir * 9, py - 2.6); ctx.lineTo(px - dir * 3.4, py - 2.4); ctx.fill();
          ctx.fillStyle = lit(PAL.inkSoft); ctx.beginPath(); ctx.arc(px + dir * 4, py - 7.6 + bob, 2.2, 0, TAU); ctx.fill();
          ctx.fillStyle = lit(VI[0]); ctx.fillRect(px + dir * 2.4 - 1, py - 6 + bob * 0.6, 2.4, 1.4);
          ctx.fillStyle = lit(PAL.mustard); ctx.fillRect(px + dir * 5.8 - (dir < 0 ? 1.6 : 0), py - 7.6 + bob, 1.6, 0.9);
          ctx.fillStyle = lit(PAL.coral); ctx.fillRect(px - 0.8, py - 1.2, 0.7, 1.6); ctx.fillRect(px + 0.8, py - 1.2, 0.7, 1.6);
        }
      }
    });

    S.lightFn(1, function (ctx, va, vb, env) {            // the neon names' glow, and the fountain's
      var t = env.reduced ? 2 : env.t, na = clamp((LT.night - 0.26) * 5, 0, 1), i, B, fl, x;
      if (na <= 0.02) return;
      for (i = floor((va - DOFF) / DPITCH) - 1; DOFF + i * DPITCH < vb + DPITCH; i++) {
        if (dGap(i)) continue;
        B = dShop(i); fl = neonFlicker(B, t, i, env);
        glow(ctx, B.neon, B.x0 + DPITCH / 2, -82, 48, na * fl * (B.calm ? 0.12 : 0.22), 13);   // a tube's own light, close about it: never a blob
      }
      for (i = floor(va / DGAP) - 1; i * DGAP < vb + 200; i++) { x = i * DGAP + 270 + FOUNT; if (x > va - 90 && x < vb + 90) glow(ctx, PAL.sky, x, -30, 74, na * 0.24, 40); }
      ctx.globalAlpha = 1;
    });

    S.strip({ name: 'plaza', p: 1, top: 52, bot: 300, ground: true, rk: 0.25, paint: pavePlaza() });

    lampRow(S, lamp, DOFF + DPITCH, DPITCH * 4);          // on the seams between shops, so no lamp stands in front of a shop's name
    function signalNow(env, i) { var ph = ((env.reduced ? 0 : env.t) + i * 3) % 15; return ph < 6.5 ? 2 : ph < 8 ? 1 : 0; }   // green, amber, red
    S.fn(1, function (ctx, va, vb, env) {                 // the traffic signal
      for (var i = floor(va / DGAP) - 1, x, k; i * DGAP < vb + 200; i++) {
        x = i * DGAP + 962; if (x < va - 40 || x > vb + 40) continue;
        cast(ctx, signal, x, 3, 1); wetTwin(ctx, signal, x, 3); put(ctx, signal, x, 3, 1); k = signalNow(env, i);
        ctx.fillStyle = SIGNAL[k]; ctx.beginPath(); ctx.arc(x, -183 + k * 14, 4.6, 0, TAU); ctx.fill();
        ctx.fillStyle = k === 0 ? SIGNAL[2] : SIGNAL[0]; ctx.fillRect(x - 11, -93 + (k === 0 ? 5.5 : 0), 5, 5);
        glow(ctx, SIGNAL[k], x, -183 + k * 14, 13, 0.4 * (1 - LT.night)); ctx.globalAlpha = 1;       // by day; the night's glow is in the light pass
      }
    });
    S.lightFn(1, function (ctx, va, vb, env) {            // the signal's colour glowing in the dark
      for (var i = floor(va / DGAP) - 1, x, k; i * DGAP < vb + 200; i++) {
        x = i * DGAP + 962; if (x < va - 40 || x > vb + 40) continue;
        k = signalNow(env, i); glow(ctx, SIGNAL[k], x, -183 + k * 14, 27, 0.9 * LT.night);
      }
      ctx.globalAlpha = 1;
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
