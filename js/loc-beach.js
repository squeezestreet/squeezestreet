/* Squeeze Street — loc-beach.js: Driftwood Beach, one of the five places behind the stand.
 * js/backdrops.js is the engine (how a place is built from strips, sprites and passes is described at its top) and
 * js/backdrops-kit.js the shared painters; both are borrowed by name from SS.Backdrops.kit just below. Paint is laid with
 * SS.Paint (js/paint.js); the look is "Gouache in Lemon Light" (the art contract at the top of that file).
 * Coordinates inside painters: x = world x, y = 0 on the back edge of the walkway, negative is up.
 *
 * The picture: a high horizon, so the sea is the wall behind the stand.
 *   STAGE      the boardwalk: pale bleached planks, the brush along the boards, gaps as dark cuts and pencil
 *   HUSH BAND  the pale sand and the shallows behind heads: quiet, level brush
 *   NEST       the deep far water under the horizon: the one strong blue, right behind the lemon awning
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, clamp = SS.clamp, lerp = SS.lerp;
  var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, floor = Math.floor, min = Math.min, max = Math.max;
  var WALK = W.SIDEWALK_H;
  var K = SS.Backdrops.kit, P = SS.Paint, ART = SS.ART, PAL = ART.pal, mix = ART.mix, tint = ART.tint;
  // from the engine (js/backdrops.js)
  var H = K.H, LT = K.LT, lit = K.lit, put = K.put, putLean = K.putLean, caster = K.caster, shade = K.shade, swayAt = K.swayAt;
  // shared painters (js/backdrops-kit.js)
  var ridgeY = K.ridgeY, FOL = K.FOL, tuft = K.tuft, calmAt = K.calmAt, paintLamp = K.paintLamp, lampRow = K.lampRow, flag = K.flag;

  /* ================================================================== DRIFTWOOD BEACH */
  var HORIZON = -172, SHORE = -54;
  // the place's pigments, each as [lit, shade, dark]: ochre sand, bleached wood, three waters, one coral
  var OC = ART.tones('ochre'), WO = ART.tones('wood'), CE = ART.tones('cerulean'), VI = ART.tones('viridian'), SAP = ART.tones('sap'),
    SH = ART.tones('shade'), ST = ART.tones('stone'), SI = ART.tones('sienna'), CR = ART.tones('cream');
  var AIR = '#d9ecef';                                    // the beach's far plane (sky.js)
  var SAND = mix(OC[0], PAL.paper, 0.52), SAND_FR = mix(OC[0], PAL.paper, 0.4), SAND_DK = mix(OC[0], OC[1], 0.45), WET = mix(SAND, PAL.sky, 0.42);
  var DECK = mix(mix(WO[0], OC[0], 0.35), PAL.paper, 0.56), DECK_DK = mix(WO[1], PAL.indigo, 0.2), GAP = mix(DECK, WO[2], 0.5);
  var SEA_FAR = mix(PAL.skyDeep, PAL.sky, 0.42), SEA_MID = mix(mix(PAL.sky, PAL.leaf, 0.14), PAL.paper, 0.08), SEA_NEAR = mix(CE[0], PAL.sky, 0.4), FOAM = PAL.paper;
  var CAST = 'rgba(77,71,144,.2)';
  var TOWELS = [[PAL.coral, PAL.paper], [PAL.sky, PAL.paper2], [PAL.mustard, PAL.coral], [PAL.leaf, PAL.paper]];
  function shoreY(x) { return SHORE + 5 * ridgeY(x, 71, 420); }
  /** where the lifeguard tower, the sandcastle and the surfboard rail stand: no palm grows through them */
  function beachBusy(x) { var m = ((x % 1150) + 1150) % 1150; return (m > 26 && m < 150) || (m > 756 && m < 980); }

  /** where sky.js puts the sun and the moon across the screen (0..1), so glitter can lie under them */
  function sunFrac() { var d = LT.d, ang = d <= 1 ? PI * d : PI * (1 + (d - 1) / 0.6); return lerp(0.1, 0.9, 0.5 - 0.5 * cos(ang)); }
  function moonFrac() { var d = LT.d, ang = d >= 1 ? PI * (d - 1) / 0.6 : 0; return lerp(0.14, 0.86, 0.5 - 0.5 * cos(ang)); }

  /** a painter as a bake: SS.Paint's units are set for this canvas, and given back whatever happens */
  function bake(S, fn) {
    return function (g, a, b) {
      P.begin(g, g.getTransform().a, a || 0, S.dpr);
      try { fn(g, a, b, S); } finally { P.end(); }
    };
  }
  /** a line a beach long drawn by hand: a point every `st` units or so, wandering by j about y (y may be a function of x) */
  function edge(a, b, y, sd, j, st) {
    st = st || 64;
    for (var p = [], i = floor(a / st) - 1, x; i * st <= b + st; i++) { x = i * st + (H(i, sd) - 0.5) * st * 0.45; p.push(x, (typeof y === 'function' ? y(x) : y) + (H(i, sd + 1) - 0.5) * 2 * j); }
    return p;
  }
  function rev(p) { for (var r = [], i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]); return r; }
  /** a band: its top edge wanders by j, its foot is flat (below, or hidden) */
  function band(a, b, y0, y1, sd, j) { var p = edge(a, b, y0, sd, j); p.push(b + 90, y1, a - 90, y1); return p; }
  /** a band whose two edges both wander */
  function ribbon(a, b, y0, y1, sd, j0, j1, st) { return edge(a, b, y0, sd, j0, st).concat(rev(edge(a, b, y1, sd + 7, j1, st))); }
  function plain(g, pts, col, sd, amp) { return P.paint(g, pts, col, { seed: sd, ragPx: 0, amp: amp == null ? 0.5 : amp, tracks: 0 }); }   // a cut fill: costs one fill
  function turn(pts, ox, oy, ang, k) { for (var r = [], c = cos(ang) * (k || 1), s = sin(ang) * (k || 1), i = 0; i < pts.length; i += 2) r.push(ox + pts[i] * c - pts[i + 1] * s, oy + pts[i] * s + pts[i + 1] * c); return r; }

  function paintPalm(g, seed, ht) {                       // base at 0,0: a leaning trunk in one stroke of wood, fronds as cut shapes with their leaflets
    var lean = (H(seed, 1) - 0.5) * ht * 0.34, tx = lean, ty = -ht * 0.8, i, k, u, a, len, ex, ey, cx2, cy2, w, L = [], R = [], p, up, lo, c, n, px, py;
    function at(u) { return [2 * (1 - u) * u * lean * 0.15 + u * u * tx, 2 * (1 - u) * u * (-ht * 0.42) + u * u * ty]; }
    for (k = 0; k <= 8; k++) { u = k / 8; p = at(u); w = lerp(8.6, 4.2, u) + (k === 0 ? 3 : 0) + (H(seed + k, 3) - 0.5) * 1.2; L.push(p[0] - w, p[1]); R.push(p[0] + w, p[1]); }
    w = P.paint(g, L.concat(rev(R)), WO[0], { seed: seed, rag: 1, amp: 0.8, under: OC[0], tracks: 0.5, dir: 1.5 + lean / ht });
    P.inside(g, w, function () {
      for (p = [], k = 0; k <= 8; k++) { u = k / 8; c = at(u); p.push(c[0] + 1.2, c[1]); }
      P.scum(g, p.concat(rev(R.map(function (v, j) { return j % 2 ? v : v + 4; }))), WO[1], { seed: seed + 1, den: 'dry', dir: 1.5, a: 0.85 });   // the side turned from the sun
      for (k = 1; k < 17; k++) { u = (k + H(seed + k, 5) * 0.5) / 17; c = at(u); P.mark(g, c[0] + 1, c[1], lerp(15, 8, u), 1.5, 0.2 + (H(k, 6) - 0.5) * 0.3, k % 4 ? WO[1] : tint(WO[0], 0.4)); }   // rings
    });
    var CRN = FOL.crown;
    for (i = 0; i < 11; i++) {                            // fronds, back ones first
      a = -PI * (i % 2 ? 0.06 + (i >> 1) * 0.2 : 0.94 - (i >> 1) * 0.2) + (H(seed, i + 9) - 0.5) * 0.2; len = ht * (0.3 + H(seed, i + 20) * 0.1);
      ex = tx + cos(a) * len; ey = ty + sin(a) * len * 0.6 + len * 0.5; cx2 = tx + cos(a) * len * 0.62; cy2 = ty + sin(a) * len * 0.95 - len * 0.16;
      n = 9; up = []; lo = [];
      for (k = 0; k <= n; k++) {
        u = k / n; px = (1 - u) * (1 - u) * tx + 2 * (1 - u) * u * cx2 + u * u * ex; py = (1 - u) * (1 - u) * ty + 2 * (1 - u) * u * cy2 + u * u * ey;
        up.push(px, py - (k && k < n ? 2.2 : 0));
        w = len * (0.1 + 0.17 * sin(PI * min(1, u * 1.15))) * (k % 2 ? 1 : 0.52 + H(seed + i, k) * 0.2);   // the leaflets hang: a saw of unlike teeth
        if (k) lo.push(px - cos(a) * (k % 2 ? 5 : 1), py + (k === n ? 1 : w));
      }
      c = i < 3 ? CRN.under : i < 6 ? CRN.mid2 : cos(a) < 0.2 ? CRN.mid : CRN.mid2;                               // the sun is up and left
      P.paint(g, up.concat(rev(lo), [tx, ty + 5]), c, { seed: seed + i * 7, rag: 1, amp: 0.9, tracks: 0.3, dir: a + 1.2 });
      for (k = 1; k < n; k++) {                           // light caught along the rib, a touch a leaflet
        if (i < 3 || H(seed + i, k + 40) < 0.3) continue;
        P.mark(g, up[k * 2] - cos(a) * 2, up[k * 2 + 1] + 4 + H(i, k) * 3, 8 + H(i, k + 3) * 5, 2.4, PI / 2 - cos(a) * 0.5, cos(a) < 0.2 ? (k % 3 ? CRN.lit : CRN.rim) : CRN.mid);
      }
    }
    plain(g, P.blobPts(tx - 5, ty + 5, 4.8, 4.5, seed + 1, 8, 0.08), PAL.umber, 1, 0); plain(g, P.blobPts(tx + 4, ty + 6.4, 4.4, 4.6, seed + 2, 8, 0.08), mix(PAL.umber, PAL.indigo, 0.35), 2, 0);
    plain(g, P.blobPts(tx - 0.4, ty + 2, 4, 4, seed + 3, 8, 0.08), WO[1], 3, 0);
    P.tooth(g, 0.42);
  }
  function palmSprite(S, seed, ht) { var w = ht * 0.95, h = ht * 1.0; return S.sprite(w, h, w / 2, h - 2, bake(S, function (g) { paintPalm(g, seed, ht); })); }

  /** a beach umbrella, canopy centre at x,y; pole foot about 70 below. One dome of cloth, its gores cut into it, its far side in shade */
  function paintUmbrella(g, x, y, c1, c2, sd) {
    var k, w, b = [], bx;
    P.cast(g, P.blobPts(x + 28, y + 74, 56, 9, sd, 10, 0.14), 0.75, { seed: sd, rag: 2, mul: true });
    plain(g, [x - 1.4, y, x + 1.8, y, x + 3.4, y + 73, x + 0.2, y + 73], PAL.paper2, sd + 1, 0.4);
    for (k = 0; k <= 8; k++) { bx = x - 65 * cos(k * PI / 8) + 2; b.push(bx); }
    w = [x - 64, y + 5, x - 54, y - 11, x - 31, y - 25, x + 1, y - 32, x + 33, y - 23, x + 55, y - 9, x + 67, y + 7];
    for (k = 7; k >= 0; k--) w.push((b[k] + b[k + 1]) / 2, y + 10 + (k % 3) * 1.4, b[k], y + 5 + (k % 2));
    w.length -= 2;
    w = P.paint(g, w, c2, { seed: sd + 2, rag: 1, amp: 0.8, tracks: 0.2, dir: 0.3 });
    P.inside(g, w, function () {
      for (k = 0; k < 8; k += 2) plain(g, [x + 1, y - 34, b[k] - 1.5, y + 16, b[k + 1] + (k === 4 ? 3 : 0), y + 16], c1, sd + k, 0.7);   // one gore cut wider
      P.cast(g, [x + 26, y - 34, x + 74, y - 14, x + 74, y + 18, x + 36, y + 18], 0.7, { seed: sd + 3, rag: 2, mul: true });
    });
    P.mark(g, x + 1, y - 33, 6, 2, 1.5, PAL.paper2);
  }
  /** a towel on the sand, k its size: two colours, stripes of unlike width, one corner turned */
  function paintTowel(g, x, y, c, sd, k) {
    k = k || 1;
    var w = P.paint(g, [x, y, x + 62 * k, y - 1 * k, x + 74 * k, y + 26 * k, x - 10 * k, y + 27 * k], c[0], { seed: sd, rag: 1, amp: 0.8, tracks: 0.2, dir: 1.2 }), i, u;
    P.inside(g, w, function () {
      for (i = 0; i < 4; i++) { if (i === 2 && sd % 3 === 0) continue; u = (8 + i * 16 + H(sd, i) * 5) * k; plain(g, [x + u, y - 2 * k, x + u + (4 + H(sd, i + 4) * 5) * k, y - 2 * k, x + u * 1.18 - 3 * k + 6 * k, y + 28 * k, x + u * 1.18 - 6 * k, y + 28 * k], c[1], sd + i, 0.5); }
    });
  }

  function paintTower(g) {                                // the lifeguard tower, feet at y = -4 either side of x = 0
    var k, w, wd = WO[1], wl = WO[0];
    P.dry(g, [-24, -4, -18, -66], 3.6, wd, { seed: 1, den: 'full' }); P.dry(g, [24, -4, 18, -66], 3.6, DECK_DK, { seed: 2, den: 'full' });
    P.dry(g, [-22, -22, 20, -46], 2.4, wd, { seed: 3, den: 'full' }); P.dry(g, [22, -22, -20, -46], 2.4, DECK_DK, { seed: 4, den: 'full' });
    P.dry(g, [26, -64, 58, -6], 2.4, wl, { seed: 5, den: 'full' }); P.dry(g, [34, -64, 66, -6], 2.4, wd, { seed: 6, den: 'full' });      // the ladder
    for (k = 1; k < 6; k++) plain(g, [26 + k * 5.4, -64.8 + k * 9.6, 34 + k * 5.4, -64.4 + k * 9.6 + (k === 3 ? 1.2 : 0), 34 + k * 5.4, -62.8 + k * 9.6, 26 + k * 5.4, -63.2 + k * 9.6], wl, k, 0.3);
    plain(g, [-31, -68.4, 34, -69, 34.4, -63.4, -30.6, -63], wl, 7, 0.5); plain(g, [-31, -68.6, 34, -69.2, 34, -67.4, -31, -67], tint(wl, 0.45), 8, 0.3);   // the deck
    w = P.paint(g, [-24, -68, -25.4, -106, 23, -107, 24.4, -68], PAL.paper, { seed: 9, rag: 1, amp: 0.8, under: OC[0], tracks: 0.3, dir: 1.55 });
    P.inside(g, w, function () {
      plain(g, [-26, -92, 25, -93, 25, -84, -26, -83], PAL.coral, 10, 0.6);                                                    // its one band
      plain(g, [13, -108, 26, -108, 26, -66, 14, -66], mix(PAL.paper, SH[0], 0.55), 11, 0.5); plain(g, [13.6, -93, 26, -93, 26, -84, 14, -83.8], PAL.coralDeep, 12, 0.4);   // the side turned away
      for (k = -17; k < 12; k += 7.4) P.line(g, [k, -105, k + 0.6, -70], PAL.pencil, 1, 0.35, k + 30);                           // boards
      P.cast(g, [-26, -108, 26, -108, 26, -99, 4, -100.4, -26, -98], 0.8, { seed: 13, rag: 2, mul: true });                    // under the eave
    });
    plain(g, [-14, -103, 2, -103.4, 2.4, -91.4, -14, -91], CE[1], 14, 0.4); plain(g, [-14, -103, -6, -103.2, -11, -91.2, -14, -91], CE[0], 15, 0.3); plain(g, [-7, -103.4, -5.6, -103.4, -5.4, -91, -6.8, -91], PAL.paper, 16, 0.2);
    w = P.paint(g, [-33, -104, 33, -103.4, 26, -116, 2, -117.4, -22, -119.6], PAL.coral, { seed: 17, rag: 1, amp: 1, under: OC[0], tracks: 0.45, dir: 1.3 });
    P.inside(g, w, function () { P.scum(g, [-33, -104, -22, -120, -6, -119, -13, -104], tint(PAL.coral, 0.35), { seed: 18, den: 'dry', dir: 1.2, a: 0.8 }); });
    plain(g, [-33, -105.6, 33, -105, 33, -102.6, -33, -103], PAL.paper2, 19, 0.4);
    for (k = -28; k < 32; k += 7) plain(g, [k, -80, k + 1.5, -80, k + 1.7 + (k === 0 ? 1 : 0), -68, k + 0.2, -68], tint(wl, 0.3), k + 40, 0.2);
    plain(g, [-31, -81.4, 34, -82, 34, -79.8, -31, -79.4], tint(wl, 0.3), 20, 0.4);                                           // the rail
    plain(g, [26, -104, 26.5, -160, 28, -160, 27.8, -104], PAL.paper2, 21, 0.3);                                              // the flag's pole
    P.tooth(g, 0.42);
  }
  function paintBoards(g) {                               // surfboards leaning on a rail, the rail's left post at x = 0
    var k, w, cols = [PAL.coral, PAL.sky, PAL.paper, PAL.leaf], str = [PAL.paper, PAL.mustard, PAL.berry, PAL.paper2];
    var out = [0, 0, -5.6, -12, -7.6, -38, -5.4, -64, 0, -80, 5, -65, 7.4, -40, 6, -13];
    plain(g, [-4, -2, -3.6, -34, -0.8, -34, -1, -2], WO[1], 1, 0.4); plain(g, [66, -2, 66.4, -34, 69.2, -34, 69, -2], DECK_DK, 2, 0.4);
    P.dry(g, [-6, -34.4, 32, -35.4, 72, -34], 3.4, WO[0], { seed: 3, den: 'full' });
    for (k = 0; k < 4; k++) {
      w = P.paint(g, turn(out, 8 + k * 17, -4, -0.12 + k * 0.07 + (k === 2 ? 0.05 : 0), k === 1 ? 1.06 : k === 3 ? 0.92 : 1), cols[k], { seed: k + 4, rag: 1, amp: 0.5, tracks: 0.15, dir: 1.5, turn: 0.3, soft: true });
      P.inside(g, w, function () { P.dry(g, turn([0.3, -74, -0.3, -40, 0.2, -5], 8 + k * 17, -4, -0.12 + k * 0.07), 2.2, str[k], { seed: k + 9, den: 'full' }); }, true);
    }
    P.tooth(g, 0.42);
  }

  /* the ground strip, a step a layer: the deck · its planks and gaps · the rope rail · the drop to the sand · what lies on the sand */
  function paveBeach(S) {
    return [bake(S, function (g, a, b) {                   /* the stage: one pale shape of bleached wood, the brush along the boards */
      var w = P.paint(g, band(a, b, -3, WALK + 4, 3, 0.4), DECK, { seed: 3, rag: 1, amp: 0.8, under: OC[0], tracks: 0.4, dir: 1.56 }), i, x, c;
      P.inside(g, w, function () {
        for (i = floor(a / 14) - 1; i * 14 < b; i++) {      // some boards a tone off: newer, greyer, more bleached
          c = H(i, 211); if (c > 0.46) continue;
          x = i * 14;
          plain(g, [x + 0.6, -4, x + 14.4, -4, x + 14 + (H(i, 212) - 0.5), WALK + 5, x + 0.2, WALK + 5], c < 0.16 ? tint(DECK, 0.38) : c < 0.32 ? mix(DECK, WO[0], 0.22) : mix(DECK, ST[1], 0.16), i, 0.4);
        }
        for (i = floor(a / 300) - 1; i * 300 < b + 300; i++) {
          x = i * 300 + H(i, 5) * 150;
          P.scum(g, [x, 18 + H(i, 6) * 30, x + 150, 12 + H(i, 7) * 30, x + 200, 56 + H(i, 8) * 24, x + 30, 64 + H(i, 9) * 20], SAND, { seed: i + 2, den: 'thin', dir: 0.02, a: 0.6 });   // blown sand, walked thin
        }
        P.scum(g, band(a, b, WALK - 11, WALK + 5, 13, 3), mix(DECK, WO[1], 0.45), { seed: 3, den: 'thin', dir: 0.01, a: 0.55 });
        P.scum(g, [a - 20, -4, b + 20, -4, b + 20, 6, (a + b) / 2, 9, a - 20, 5], mix(DECK, WO[1], 0.45), { seed: 4, den: 'thin', dir: 0.01, a: 0.5 });
      });
    }), bake(S, function (g, a, b) {                        /* gaps between the boards as dark cuts, no two alike; butt joints, nails, grit */
      var i, x, y, s, k;
      g.fillStyle = GAP;
      for (i = floor(a / 14) - 1; i * 14 < b; i++) {
        x = i * 14 + (H(i, 213) - 0.5) * 1.6; s = (H(i, 214) - 0.5) * 1.4; k = 0.5 + H(i, 216) * 0.7;
        g.globalAlpha = 0.5 + H(i, 215) * 0.4;
        g.beginPath(); g.moveTo(x, 0.5); g.lineTo(x + k, 0.5); g.lineTo(x + s * 0.6 + k * 1.3, WALK * 0.5); g.lineTo(x + s + k, WALK); g.lineTo(x + s, WALK); g.lineTo(x + s * 0.6, WALK * 0.5); g.closePath(); g.fill();
      }
      g.globalAlpha = 1;
      for (i = floor(a / 14) - 1; i * 14 < b; i++) {
        x = i * 14;
        if (H(i, 217) < 0.4) { y = 20 + H(i, 218) * 50; P.line(g, [x + 1, y, x + 13.4, y + (H(i, 219) - 0.5) * 1.6], PAL.pencil, 1.2, 0.6, i); P.mark(g, x + 4, y - 2.6, 1.7, 0.8, 0.4, WO[2]); P.mark(g, x + 10, y + 3.2, 1.7, 0.8, 0.4, WO[2]); }
        if (i % 5 === 0) P.line(g, [x + 5 + H(i, 220) * 5, 6 + H(i, 221) * 30, x + 6 + H(i, 222) * 4, 34 + H(i, 223) * 50], PAL.pencil, 1, 0.35, i + 3);   // grain
        P.mark(g, x + 7.4 + (H(i, 224) - 0.5) * 2, 4.5, 1.7, 0.8, 0.5, WO[2]); if (H(i, 225) > 0.12) P.mark(g, x + 7.2 + (H(i, 226) - 0.5) * 2, WALK - 4.5, 1.8, 0.8, 0.3, WO[2]);
      }
      for (i = floor(a / 30) - 1; i * 30 < b; i++) for (k = 0; k < 2; k++) P.mark(g, i * 30 + H(i, 227 + k) * 30, 5 + H(i, 229 + k) * (WALK - 9), 2.4 + H(i, 231 + k) * 2.6, 1, H(i, 233) * 0.5 - 0.2, tint(SAND, 0.3));   // grit
    }), bake(S, function (g, a, b) {                        /* the rope rail along the back, dune grass where nobody queues */
      var i, x, d;
      for (i = floor(a / 66) - 1; i * 66 < b + 66; i++) {
        x = i * 66; d = (H(i, 205) - 0.5) * 4;
        P.dry(g, [x, -19, x + 16, -12.6 + d * 0.4, x + 33, -9.6 + d, x + 50, -12.4 + d * 0.5, x + 66, -19], 1.9, PAL.paper2, { seed: i, den: 'full', amp: 0.4 });
        d = (H(i, 206) - 0.5) * 1.6;                        // the post: never plumb
        plain(g, [x - 3.2, 1, x - 3 + d, -25, x + 3.4 + d, -25, x + 3.2, 1], WO[1], i + 1, 0.4); plain(g, [x - 3.2, 1, x - 3 + d, -25, x - 0.8 + d, -25, x - 1, 1], WO[0], i + 2, 0.3);
        plain(g, [x - 4 + d, -24, x - 3.6 + d, -27.6, x + 4 + d, -27.8, x + 4.2 + d, -24], DECK_DK, i + 3, 0.3);
        if (!calmAt(x + 30) && H(i, 201) < 0.7) { tuft(g, x + 20 + H(i, 202) * 24, 0, 7 + H(i, 203) * 5, SAP[1]); tuft(g, x + 30 + H(i, 204) * 20, 0, 6, mix(SAP[0], OC[0], 0.4)); }
      }
    }), bake(S, function (g, a, b) {                        /* the deck's edge, its dark face, and the near sand: the palest warm ground, deeper toward the day bar */
      var w, i, x, y, k;
      w = P.paint(g, band(a, b, WALK + 11, 306, 21, 0.8), SAND_FR, { seed: 21, rag: 1, amp: 1.2, under: OC[0], tracks: 0.7, dir: 0.01 });
      P.inside(g, w, function () {
        P.cast(g, ribbon(a, b, WALK + 8, WALK + 25, 23, 0, 3.4), 0.8, { seed: 22, rag: 3, mul: true });                         // the deck's own shadow on the sand
        for (i = floor(a / 330) - 1; i * 330 < b + 330; i++) {
          x = i * 330 + H(i, 25) * 160;
          P.scum(g, [x, 130 + H(i, 26) * 30, x + 190, 122 + H(i, 27) * 30, x + 230, 154 + H(i, 28) * 40, x + 40, 166 + H(i, 29) * 30], tint(SAND, 0.5), { seed: i + 24, den: 'thin', dir: 0.01, a: 0.7 });
          P.scum(g, [x + 150, 190 + H(i, 30) * 30, x + 340, 184 + H(i, 31) * 30, x + 380, 214 + H(i, 32) * 30, x + 190, 226], OC[0], { seed: i + 26, den: 'thin', dir: 0.01, a: 0.55 });
        }
        P.scum(g, band(a, b, 240, 306, 27, 8), SAND_DK, { seed: 28, den: 'dry', dir: 0.01, a: 0.5 });
      });
      for (i = floor(a / 46) - 1; i * 46 < b; i++) for (k = 0; k < 2; k++) {                                                     // wind ripples: pencil, short and unlike
        x = i * 46 + H(i, 221 + k) * 40; y = WALK + 32 + H(i, 231 + k) * 150; if (H(i, 240 + k) < 0.3) continue;
        P.line(g, [x, y, x + 12, y - 2.2, x + 24, y, x + 34 + H(i, 236) * 12, y + 1.6], PAL.pencil, 1.1, 0.28, i + k);
      }
      plain(g, band(a, b, WALK + 2.4, WALK + 13, 17, 0.5), DECK_DK, 17, 0.6);                                                    // the face of the deck, turned from the sky
      plain(g, ribbon(a, b, WALK - 0.6, WALK + 3.4, 15, 0.3, 0.4), tint(DECK, 0.4), 15, 0.4);                                    // its lip, catching the sun
      for (i = floor(a / 132) - 1; i * 132 < b; i++) {
        x = i * 132 + 20 + (H(i, 245) - 0.5) * 8;
        plain(g, [x, WALK + 12, x + 10, WALK + 12, x + 10.6, WALK + 25, x - 0.4, WALK + 25.6], mix(WO[2], WO[1], 0.4), i, 0.5); plain(g, [x, WALK + 12, x + 3, WALK + 12, x + 2.8, WALK + 25.4, x - 0.4, WALK + 25.6], WO[1], i + 1, 0.3);
      }
    }), bake(S, function (g, a, b) {                        /* on the sand: shells, a starfish, and toward the edges umbrellas, towels and toys */
      var i, x, y, k, c;
      for (i = floor(a / 90) - 1; i * 90 < b; i++) {
        x = i * 90 + H(i, 241) * 80; y = WALK + 34 + H(i, 242) * 150;
        if (H(i, 243) < 0.5) { plain(g, [x - 3.6, y, x - 2.4, y - 3, x + 0.4, y - 3.8, x + 3, y - 2.4, x + 3.6, y], PAL.paper, i, 0.3); P.mark(g, x, y - 1.6, 3, 0.5, -1.2, RO_SH); P.mark(g, x + 1.4, y - 1.4, 2.6, 0.5, -0.7, RO_SH); }
        else if (H(i, 244) < 0.3) { for (c = [], k = 0; k < 10; k++) { c.push(x + cos(k * PI / 5 - PI / 2 + 0.2) * (k % 2 ? 2.2 : 5.2 + H(i + k, 3) * 1.4), y + sin(k * PI / 5 - PI / 2 + 0.2) * (k % 2 ? 2.2 : 5.6) * 0.7); } plain(g, c, PAL.coral, i, 0.4); }
        else P.mark(g, x, y, 5, 1.5, 0.2, mix(SAND_DK, ST[1], 0.4));
      }
      for (i = floor(a / 1150) - 1; i * 1150 < b + 200; i++) {
        x = i * 1150;
        paintTowel(g, x + 846, 148, TOWELS[((i % 4) + 4) % 4], i * 3 + 1); paintUmbrella(g, x + 940, 142, PAL.coral, PAL.paper, i * 5 + 2); paintTowel(g, x + 968, 186, TOWELS[(((i + 2) % 4) + 4) % 4], i * 3 + 2);
        paintUmbrella(g, x + 70, 150, PAL.sky, PAL.paper, i * 5 + 3); paintTowel(g, x + 100, 190, TOWELS[(((i + 1) % 4) + 4) % 4], i * 3 + 3);
        P.cast(g, P.blobPts(x + 174, 141, 13, 2.8, 3, 9, 0.1), 0.8, { seed: 5, rag: 2, mul: true });                              // beach ball
        c = P.paint(g, P.blobPts(x + 170, 130, 11, 11, 7, 12, 0.03), PAL.paper, { seed: 6, ragPx: 0, amp: 0.3, tracks: 0, soft: true, turn: 0.25 });
        P.inside(g, c, function () {
          plain(g, [x + 170, 130, x + 165, 117, x + 178, 118], PAL.coral, 1, 0.3); plain(g, [x + 170, 130, x + 183, 132, x + 176, 143], PAL.sky, 2, 0.3); plain(g, [x + 170, 130, x + 160, 141, x + 157, 128], PAL.mustard, 3, 0.3);
        }, true);
        P.cast(g, P.blobPts(x + 806, 141, 13, 2.4, 4, 9, 0.1), 0.7, { seed: 8, rag: 2, mul: true });                              // bucket and spade
        plain(g, [x + 789.4, 123.6, x + 806.6, 123, x + 803, 140.4, x + 793, 140], PAL.mustard, 9, 0.4); plain(g, [x + 800, 123.4, x + 806.6, 123, x + 803, 140.4, x + 799, 140.2], PAL.lemonDeep, 10, 0.3);
        P.line(g, [x + 790, 124, x + 793, 117.6, x + 798, 115.6, x + 803, 117.4, x + 806, 123.4], PAL.paper2, 1.4, 0.9, 11);
        P.dry(g, [x + 812, 140, x + 822, 122], 1.9, PAL.coral, { seed: 12, den: 'full', amp: 0.3 }); P.mark(g, x + 811, 141, 7, 2.4, 0.3, PAL.coralDeep);
      }
      // the paper's tooth by material: light on the sunlit deck (the frame's quiet passage), full on the sand
      P.tooth(g, 0.2);
      g.save(); g.beginPath(); g.rect(a - 400, WALK + 5, b - a + 800, 400); g.clip(); P.tooth(g, 0.26); g.restore();
    })];
  }
  var RO_SH = mix(ART.tones('rose')[1], PAL.paper, 0.3);

  function beach(S) {
    var lamp = S.sprite(40, 162, 8, 160, bake(S, function (g) { paintLamp(g, 'beach'); }));
    S.frontCol = mix(SAND_FR, SAND_DK, 0.4); S.wetCol = mix(PAL.umber, PAL.indigo, 0.5); S.puddles = [[18, 78, 230]];
    var palms = [palmSprite(S, 3, 262), palmSprite(S, 8, 236), palmSprite(S, 15, 286)];
    var tower = S.sprite(104, 164, 34, 162, bake(S, paintTower)), boards = S.sprite(88, 94, 10, 92, bake(S, paintBoards));
    var GLIT = mix(PAL.paper, ART.tones('cobalt')[0], 0.4);

    /* FAR: the sea, three waters laid level from a hand-drawn horizon; the headland with its lighthouse, the pier */
    S.strip({ name: 'sea', p: 0.15, top: 262, bot: -22, res: 0.75, rk: 0, paint: [bake(S, function (g, a, b) {
      var w = P.paint(g, band(a, b, HORIZON, -18, 51, 0.35), SEA_MID, { seed: 51, rag: 1, amp: 0.4, tracks: 0.4, dir: 0 }), i, x, y, k, f, far = tint(SEA_FAR, 0.34);
      P.inside(g, w, function () {
        P.paint(g, ribbon(a, b, HORIZON - 8, HORIZON + 40, 53, 0, 5), SEA_FAR, { seed: 53, rag: 2, amp: 2, tracks: 0.7, dir: 0, soft: true });      // the deep water: the picture's one strong blue
        P.scum(g, ribbon(a, b, HORIZON + 34, HORIZON + 62, 55, 4, 6), mix(SEA_FAR, SEA_MID, 0.5), { seed: 55, den: 'dry', dir: 0, a: 0.8 });    // dragged down into the next water
        P.paint(g, band(a, b, -76, -10, 57, 6), SEA_NEAR, { seed: 57, rag: 2, amp: 2.4, tracks: 0.35, dir: 0, soft: true });                   // the shallows, pale over sand
        P.scum(g, ribbon(a, b, -98, -72, 59, 5, 4), SEA_NEAR, { seed: 59, den: 'thin', dir: 0, a: 0.75 });
        P.scum(g, ribbon(a, b, HORIZON - 2, HORIZON + 5, 61, 0, 1.6), far, { seed: 61, den: 'thin', dir: 0, a: 0.7 });                          // air lying on the horizon
        for (k = 0; k < 9; k++) {                           // standing swell: touches of the brush, closer together toward the horizon
          f = k / 8; y = HORIZON + 6 + f * f * 100;
          for (i = floor(a / 60) - 1; i * 60 < b; i++) {
            if (H(i, 300 + k) < 0.45) continue;
            x = i * 60 + H(i, 310 + k) * 50;
            P.mark(g, x, y + (H(i, 330 + k) - 0.5) * 3, 12 + H(i, 320 + k) * (22 + f * 34), 0.9 + f * 1.3, (H(i, 340 + k) - 0.5) * 0.08, f < 0.4 ? (H(i, 350 + k) < 0.3 ? SEA_MID : far) : H(i, 350 + k) < 0.35 ? SEA_MID : FOAM);
          }
        }
      });
    }), bake(S, function (g, a, b, S) {
      var i, x, k, w, hill = mix(SAP[0], AIR, 0.45), wood = mix(WO[1], AIR, 0.3), y;
      for (i = floor(a / 2400) - 1; i * 2400 < b + 600; i++) {
        x = i * 2400 + 600;                               // headland and lighthouse
        w = P.paint(g, [x - 4, HORIZON + 2, x + 38, HORIZON - 13, x + 92, HORIZON - 29, x + 150, HORIZON - 24, x + 206, HORIZON - 21, x + 252, HORIZON - 7, x + 304, HORIZON + 2], hill, { seed: i + 3, rag: 2, amp: 2, tracks: 0.2, dir: 0.1, soft: true });
        P.inside(g, w, function () {
          P.scum(g, [x + 150, HORIZON - 30, x + 310, HORIZON - 30, x + 310, HORIZON + 4, x + 120, HORIZON + 4], mix(VI[0], AIR, 0.4), { seed: i + 4, den: 'dry', dir: 0.4, a: 0.8 });
          for (k = 0; k < 14; k++) P.mark(g, x + 30 + H(k, 5) * 240, HORIZON - 4 - H(k, 6) * 16, 9 + H(k, 7) * 6, 3, -0.2, k % 3 ? FOL.far.mid2 : FOL.far.lit);
        }, true);
        plain(g, [x - 8, HORIZON + 2, x + 9, HORIZON - 6.4, x + 25, HORIZON - 3, x + 41, HORIZON + 2], mix(ST[1], AIR, 0.3), i + 5, 0.6);
        for (k = 0; k < 9; k++) P.mark(g, x - 6 + k * 36 + H(k, 8) * 16, HORIZON + 2.4, 16 + H(k, 9) * 12, 1.3, 0, FOAM);                // surf at its foot
        plain(g, [x + 139.6, HORIZON - 24, x + 156, HORIZON - 24, x + 153.8, HORIZON - 72, x + 143.6, HORIZON - 72.4], PAL.paper, i + 6, 0.4);
        plain(g, [x + 140.6, HORIZON - 35, x + 155.4, HORIZON - 35.4, x + 155, HORIZON - 44.4, x + 141.2, HORIZON - 44], PAL.coral, i + 7, 0.3); plain(g, [x + 142.6, HORIZON - 57, x + 154.4, HORIZON - 57.4, x + 154, HORIZON - 64.4, x + 143.2, HORIZON - 64], PAL.coral, i + 8, 0.3);
        g.globalCompositeOperation = 'multiply'; plain(g, [x + 150.6, HORIZON - 24, x + 156, HORIZON - 24, x + 153.8, HORIZON - 72, x + 150.4, HORIZON - 72], SH[0], i + 9, 0.3); g.globalCompositeOperation = 'source-over';   // its side turned from the sun
        plain(g, [x + 140.4, HORIZON - 75.4, x + 156, HORIZON - 75, x + 155.4, HORIZON - 72, x + 141, HORIZON - 72], mix(SH[2], AIR, 0.25), i + 10, 0.3);
        plain(g, [x + 143.6, HORIZON - 84, x + 152.6, HORIZON - 84.4, x + 152.4, HORIZON - 75, x + 143.8, HORIZON - 75], PAL.goldPale, i + 11, 0.3);
        plain(g, [x + 141.4, HORIZON - 84, x + 154.8, HORIZON - 84.4, x + 148.6, HORIZON - 92.4], PAL.coral, i + 12, 0.4);
        S.light(x + 143.6, HORIZON - 84, 8.8, 9, { thr: 0.25, c: '#fff3c4', g: 26 });
        plain(g, [x + 160, HORIZON - 22, x + 160.4, HORIZON - 32, x + 180, HORIZON - 32.4, x + 180, HORIZON - 22], mix(CR[0], AIR, 0.2), i + 13, 0.4); plain(g, [x + 157.4, HORIZON - 31.6, x + 169.4, HORIZON - 40.4, x + 182.6, HORIZON - 32], mix(SI[0], AIR, 0.2), i + 14, 0.5);
        S.light(x + 164, HORIZON - 29, 4, 4, { thr: 0.4 });
        x = i * 2400 - 300;                               // the pier: it sags a hand's breadth along its length
        for (k = 0; k < 420; k += 22) {
          y = HORIZON + 6 + sin(k / 420 * PI) * 1.2;
          plain(g, [x + k, y + 2, x + k + 2.2, y + 2, x + k + 2 + (k % 66 ? 0 : 1), HORIZON + 17.4, x + k - 0.2, HORIZON + 17], wood, k, 0.2);
          P.mark(g, x + k + 1, HORIZON + 19.4, 5, 1.1, 0.1, mix(SEA_FAR, PAL.skyDeep, 0.4));
          if (k % 44 === 0) { plain(g, [x + k, y, x + k + 0.2, y - 10, x + k + 1.2, y - 10, x + k + 1.2, y], wood, k + 1, 0.1); S.light(x + k - 1, HORIZON - 6, 3, 3, { thr: 0.32 + (k % 88 ? 0.1 : 0), c: '#ffe2a0', g: 9 }); }
        }
        plain(g, [x - 2, HORIZON + 6, x + 140, HORIZON + 7, x + 280, HORIZON + 7.2, x + 422, HORIZON + 6, x + 422, HORIZON + 9, x + 280, HORIZON + 10.2, x + 140, HORIZON + 10, x - 2, HORIZON + 9], wood, i + 15, 0.3);
        plain(g, [x - 2, HORIZON + 4.6, x + 140, HORIZON + 5.6, x + 280, HORIZON + 5.8, x + 422, HORIZON + 4.6, x + 422, HORIZON + 6.2, x + 280, HORIZON + 7.4, x + 140, HORIZON + 7.2, x - 2, HORIZON + 6.2], mix(WO[0], AIR, 0.45), i + 16, 0.3);
        plain(g, [x + 372, HORIZON + 5.6, x + 371.4, HORIZON - 12, x + 412, HORIZON - 12.6, x + 412, HORIZON + 5], mix(CR[0], AIR, 0.2), i + 17, 0.5); plain(g, [x + 403, HORIZON + 5.2, x + 403, HORIZON - 12.4, x + 412, HORIZON - 12.6, x + 412, HORIZON + 5], mix(CR[1], AIR, 0.35), i + 18, 0.3);
        plain(g, [x + 365, HORIZON - 11.6, x + 391, HORIZON - 26.6, x + 419, HORIZON - 12.4], mix(VI[0], AIR, 0.15), i + 19, 0.6);
        P.mark(g, x + 383, HORIZON - 4.5, 7.4, 3.2, 1.5, mix(CE[1], AIR, 0.2)); P.mark(g, x + 399, HORIZON - 4.3, 7, 3, 1.6, mix(CE[1], AIR, 0.2));
        S.light(x + 380, HORIZON - 8, 6, 7, { thr: 0.3 }); S.light(x + 396, HORIZON - 8, 6, 7, { thr: 0.36 });
      }
      P.tooth(g, 0.42);
    })] });

    S.fn(0.15, function (ctx, va, vb, env, S, view) {     // moving water: swell, glitter, boats, the lighthouse beam
      var t = env.reduced ? 3 : env.t, k, i, x, y, f, u, n, sx, w = env.weather || {}, calm = 1 - LT.wet * 0.5;
      if (LT.warm > 0.02) { ctx.globalAlpha = LT.warm * (1 - LT.night) * 0.3 * (1 - (w.cloud || 0) * 0.7); ctx.fillStyle = P.anchor.rimGold; ctx.fillRect(va, HORIZON + 1, vb - va, -23 - HORIZON); }   // the low sun lies on the water
      if ((w.cloud || 0) > 0.4) { ctx.globalAlpha = ((w.cloud || 0) - 0.4) * 0.8; ctx.fillStyle = lit(mix(ST[1], SEA_FAR, 0.35)); ctx.fillRect(va, HORIZON + 1, vb - va, -23 - HORIZON); }               // grey sea under grey sky
      ctx.fillStyle = lit(FOAM, 0.5);
      for (k = 0; k < 6; k++) {                           // travelling swell lines
        f = (k + 0.5) / 6; y = HORIZON + 10 + f * f * 104; u = t * (3 + f * 14) * (k % 2 ? 1 : -0.7);
        for (i = floor((va - u) / 96) - 1; i * 96 + u < vb; i++) {
          if (H(i, 330 + k) < 0.4) continue;
          x = i * 96 + u + H(i, 340 + k) * 60; n = 16 + H(i, 350 + k) * (20 + f * 44);
          ctx.globalAlpha = (0.2 + f * 0.3) * (0.6 + 0.4 * sin(t * 0.9 + i * 1.7 + k)) * calm; ctx.fillRect(x, y + sin(t * 0.8 + i + k) * (0.4 + f), n, 0.8 + f * 1.1);
        }
      }
      // sun or moon glitter path
      var sunA = clamp(LT.sun * 3, 0, 1) * (1 - (w.cloud || 0) * 0.85) * (1 - LT.night), moonA = clamp((LT.night - 0.35) * 2.5, 0, 1) * (1 - (w.cloud || 0) * 0.85);
      for (k = 0; k < 2; k++) {
        u = k ? moonA : sunA; if (u < 0.03) continue;
        sx = va + 2 + (k ? moonFrac() : sunFrac()) * view.w / view.scale;
        P.dab(ctx, k ? GLIT : LT.warm > 0.3 ? P.anchor.rimGold : PAL.lemonPale, sx, HORIZON + 5, 120, 12, u * (k ? 0.3 : 0.4));   // a soft dab of the light's own colour: never added light
        ctx.fillStyle = k ? GLIT : LT.warm > 0.3 ? PAL.warmLight : PAL.paper;
        n = env.reduced ? 26 : 60;
        for (i = 0; i < n; i++) {
          f = H(i, 361); f = f * f; y = HORIZON + 2.5 + f * 108;
          x = sx + (H(i, 362) - 0.5) * (26 + f * 150) + (env.reduced ? 0 : sin(t * 0.7 + i) * 3);
          ctx.globalAlpha = u * (k ? 0.5 : 0.8) * (env.reduced ? 0.6 : max(0, sin(t * (2.2 + H(i, 363) * 3) + i * 2.4)));
          ctx.fillRect(x, y, 3 + f * 13 + H(i, 364) * 5, 0.8 + f * 1.3);
        }
      }
      ctx.globalAlpha = 1;
      u = env.reduced ? 0 : t * 2.2;                      // the whole fleet drifts along together, so the sea never empties
      for (i = floor((va - u) / 520) - 1; i * 520 + u < vb + 520; i++) {                                       // sailboats
        if (H(i, 371) < 0.25) continue;
        f = 0.6 + H(i, 372) * 0.7; x = i * 520 + u + H(i, 373) * 400 + sin(t * 0.05 + i * 1.7) * 30; y = HORIZON + 5 + f * 12 + sin(t * 1.1 + i) * 0.5;
        ctx.save(); ctx.translate(x, y); ctx.rotate(sin(t * 0.9 + i * 2) * 0.035); ctx.scale(f, f);
        ctx.fillStyle = lit(FOAM, 0.4);                   // its sails in the water: a few broken bars, not a block
        for (k = 0; k < 4; k++) { ctx.globalAlpha = 0.34 - k * 0.07; ctx.fillRect(-8 + k * 1.7 + sin(t * 1.6 + k * 1.9 + i) * 1.2, 3.6 + k * 2.6, 16 - k * 3.4, 1.1); }
        ctx.globalAlpha = 1;
        ctx.fillStyle = lit(i % 2 ? PAL.coral : PAL.skyDeep); ctx.beginPath(); ctx.moveTo(-11.6, -2.4); ctx.lineTo(11, -2); ctx.lineTo(7.6, 2.4); ctx.lineTo(-8, 2.6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lit(PAL.paper); ctx.beginPath(); ctx.moveTo(0.8, -24); ctx.lineTo(0.8, -3.4); ctx.lineTo(11.4, -3.8); ctx.quadraticCurveTo(7.4, -12, 0.8, -24); ctx.fill();
        ctx.fillStyle = lit(i % 3 ? PAL.paper2 : PAL.mustard); ctx.beginPath(); ctx.moveTo(-0.8, -20); ctx.lineTo(-0.8, -3.4); ctx.lineTo(-8.4, -3.6); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      var bm = clamp((LT.night - 0.3) * 3, 0, 1);         // lighthouse beam: two dabs of lamp colour, one swinging
      if (bm > 0.02) {
        for (i = floor(va / 2400) - 1; i * 2400 < vb + 600; i++) {
          x = i * 2400 + 748; y = HORIZON - 79.5; u = env.reduced ? 0.4 : sin(t * 0.7 + i);
          P.dab(ctx, PAL.warmLight, x + u * 90, y, 110 * (0.35 + abs(u) * 0.65), 7, bm * 0.5 * (0.4 + 0.6 * abs(u)));
          P.dab(ctx, PAL.goldPale, x, y, 16 + (1 - abs(u)) * 16, 16 + (1 - abs(u)) * 16, bm * 0.9);
        }
      }
      ctx.globalAlpha = 1;
    });
    S.fn(0.3, function (ctx, va, vb, env) {               // gulls: two strokes of the brush each, a grey one under a paper one
      var fade = (1 - LT.night / 0.55) * (1 - LT.wet * 1.4), span = vb - va + 300, i, x, y, f, s, t = env.reduced ? 2.2 : env.t, dir;
      if (fade <= 0.02) return;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = min(1, fade);
      for (i = 0; i < (env.reduced ? 3 : 5); i++) {
        dir = H(i, 381) < 0.5 ? 1 : -1; s = 7 + H(i, 382) * 5;
        x = va - 150 + (((H(i, 383) * span + t * (16 + H(i, 384) * 12) * dir) % span) + span) % span; y = -250 - H(i, 385) * 110 + sin(t * 0.5 + i * 1.9) * 12;
        f = sin(t * (3.2 + H(i, 386) * 1.5) + i * 2); f = f * abs(f) * 0.9;
        ctx.strokeStyle = lit(mix(SH[1], ST[1], 0.5)); ctx.lineWidth = s * 0.3; ctx.beginPath(); ctx.moveTo(x - s * 1.5, y - f * s * 0.7 + 1); ctx.quadraticCurveTo(x - s * 0.7, y - s * 0.3 - f * s * 0.3, x, y); ctx.quadraticCurveTo(x + s * 0.7, y - s * 0.3 - f * s * 0.3, x + s * 1.5, y - f * s * 0.7 + 1); ctx.stroke();
        ctx.strokeStyle = lit(PAL.paper); ctx.lineWidth = s * 0.26; ctx.beginPath(); ctx.moveTo(x - s * 1.1, y - f * s * 0.5); ctx.quadraticCurveTo(x - s * 0.6, y - s * 0.34 - f * s * 0.24, x, y); ctx.quadraticCurveTo(x + s * 0.6, y - s * 0.34 - f * s * 0.24, x + s * 1.1, y - f * s * 0.5); ctx.stroke();
        ctx.fillStyle = lit(PAL.paper); ctx.beginPath(); ctx.ellipse(x, y + s * 0.1, s * 0.52, s * 0.22, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = lit(PAL.mustard); ctx.fillRect(x + dir * s * 0.5 - (dir < 0 ? s * 0.22 : 0), y, s * 0.22, s * 0.1);
      }
      ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    });

    /* MAIN: the sand from the water's edge down to the boardwalk: pale and level, the wet band glassy with sky */
    S.strip({ name: 'sand', p: 1, top: 176, bot: 2, rk: 0.4, paint: [bake(S, function (g, a, b) {
      var p = edge(a - 20, b + 20, function (x) { return shoreY(x) - 7; }, 71, 0, 14), w, i, x, y, k;
      p.push(b + 90, 4, a - 90, 4);
      w = P.paint(g, p, SAND, { seed: 71, rag: 1, amp: 0.3, under: OC[0], tracks: 0.6, dir: 0.01 });
      P.inside(g, w, function () {
        P.paint(g, edge(a - 20, b + 20, function (x) { return shoreY(x) - 12; }, 73, 0, 40).concat(rev(edge(a - 20, b + 20, function (x) { return shoreY(x) + 9; }, 75, 2.6, 40))), WET, { seed: 73, rag: 2, amp: 1.4, tracks: 0.5, dir: 0, soft: true });   // glassy wet sand
        P.scum(g, edge(a - 20, b + 20, function (x) { return shoreY(x) + 5; }, 77, 1, 40).concat(rev(edge(a - 20, b + 20, function (x) { return shoreY(x) + 17; }, 79, 3, 40))), mix(SAND, SAND_DK, 0.6), { seed: 77, den: 'dry', dir: 0, a: 0.7 });   // damp, drying upward
        for (i = floor(a / 280) - 1; i * 280 < b + 280; i++) {
          x = i * 280 + H(i, 81) * 140;
          P.scum(g, [x, SHORE + 24 + H(i, 82) * 8, x + 170, SHORE + 20 + H(i, 83) * 8, x + 210, SHORE + 36, x + 30, SHORE + 40], tint(SAND, 0.55), { seed: i + 80, den: 'thin', dir: 0.01, a: 0.7 });
        }
        P.scum(g, band(a, b, -10, 4, 85, 2.4), mix(SAND, SH[1], 0.3), { seed: 85, den: 'thin', dir: 0.01, a: 0.6 });               // the rail's shade pooled at the foot
      });
      for (i = floor(a / 52) - 1; i * 52 < b; i++) for (k = 0; k < 2; k++) {
        x = i * 52 + H(i, 401 + k) * 44; y = SHORE + 16 + H(i, 411 + k) * 32; if (H(i, 421 + k) < 0.35) continue;
        P.line(g, [x, y, x + 10, y - 1.8, x + 20, y, x + 28 + H(i, 431) * 10, y + 1.4], PAL.pencil, 1, 0.24, i + k);
      }
    }), bake(S, function (g, a, b) {
      var i, x, k, y, c;
      for (i = floor(a / 1150) - 1; i * 1150 < b + 300; i++) {
        P.cast(g, P.blobPts(i * 1150 + 902, -4, 48, 6, 1, 10, 0.12), 0.8, { seed: 1, rag: 2, mul: true }); P.cast(g, P.blobPts(i * 1150 + 96, -3, 46, 5, 2, 10, 0.12), 0.75, { seed: 2, rag: 2, mul: true });   // the tower's and the surfboards' shade (they stand in front of the surf: sprites)
        x = i * 1150 + 800;                               // sandcastle: damp sand a tone under the beach, one tower leaning
        P.cast(g, P.blobPts(x + 10, -3, 32, 4.4, 3, 10, 0.12), 0.8, { seed: 3, rag: 2, mul: true });
        c = mix(OC[0], OC[1], 0.3);
        plain(g, [x + 17, -2, x + 18, -22, x + 26.6, -21.4, x + 26, -2], mix(OC[0], OC[1], 0.7), 4, 0.5);
        P.paint(g, [x - 18, -2, x - 18.6, -16, x + 22, -16.6, x + 22, -2], c, { seed: 5, rag: 1, amp: 0.7, tracks: 0.4, dir: 0.02 });
        plain(g, [x - 22, -2, x - 23.4, -22, x - 14.4, -22.8, x - 13, -2], OC[0], 6, 0.5); plain(g, [x - 5, -14, x - 5.4, -30, x + 9, -30.6, x + 9.4, -14], OC[0], 7, 0.5); plain(g, [x + 5, -14, x + 5, -30.4, x + 9, -30.6, x + 9.4, -14], c, 8, 0.3);
        for (k = 0; k < 3; k++) plain(g, [x - 5 + k * 5.5, -30, x - 5 + k * 5.5, -33 - (k === 1 ? 0.8 : 0), x - 2 + k * 5.5, -33, x - 2 + k * 5.5, -30], OC[0], k + 9, 0.2);
        plain(g, [x, -2, x + 0.4, -8, x + 2.6, -10.4, x + 5, -8, x + 5, -2], OC[2], 12, 0.3);
        plain(g, [x + 1.6, -32, x + 1.9, -44, x + 2.8, -44, x + 2.6, -32], WO[1], 13, 0.2); plain(g, [x + 2.6, -44.2, x + 10.4, -41.2, x + 2.6, -38.8], PAL.coral, 14, 0.3);
        for (k = 0; k < 6; k++) P.mark(g, x - 148 + k * 9 + (k % 2) * 3, -7 - k * 6, 4, 1.3, 0.2 + (k % 2) * 0.3, SAND_DK);     // footprints wandering down to the water
      }
      for (i = floor(a / 150) - 1; i * 150 < b + 150; i++) {    // far towels and parasols, well away from the stand
        x = i * 150 + H(i, 421) * 90; if (calmAt(x - 30) || calmAt(x + 60) || H(i, 422) < 0.45) continue;
        y = SHORE + 22 + H(i, 423) * 10;
        paintTowel(g, x - 4.2, y + 1.7, TOWELS[((i % 4) + 4) % 4], i + 20, 0.42);
        if (H(i, 424) < 0.6) {
          c = [PAL.mustard, PAL.coral, PAL.leaf][((i % 3) + 3) % 3];
          plain(g, [x + 18.5, y - 16.8, x + 19.5, y - 16.8, x + 20.4, y + 2.6, x + 19.2, y + 2.6], PAL.paper2, i, 0.2);
          k = P.paint(g, [x + 3.6, y - 15.6, x + 6.4, y - 23.4, x + 12, y - 28.8, x + 19.6, y - 31.2, x + 27, y - 28, x + 32, y - 22, x + 34.4, y - 15.8, x + 26, y - 14.6, x + 19, y - 15.8, x + 11, y - 14.4], c, { seed: i + 30, ragPx: 0.6, amp: 0.5, tracks: 0.15 });
          P.inside(g, k, function () { plain(g, [x + 19.4, y - 32, x + 9, y - 13, x + 14.6, y - 13], PAL.paper, i, 0.3); plain(g, [x + 19.4, y - 32, x + 23.4, y - 13, x + 29.6, y - 13], PAL.paper, i + 1, 0.3); });
        }
      }
      P.tooth(g, 0.3);
    })] });

    S.fn(1, function (ctx, va, vb, env) {                 // foam sliding up and down the shore, flags, palms
      var t = env.reduced ? 1.2 : env.t, x, u = sin(t * 0.75), y, i, k;
      ctx.fillStyle = lit(mix(CE[0], PAL.paper, 0.4), 0.6); ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.moveTo(va - 6, SHORE - 30);
      for (x = va - 6; x <= vb + 12; x += 12) ctx.lineTo(x, shoreY(x) - 5 + u * 5 + sin(x * 0.045 + t * 1.3) * 1.6);
      ctx.lineTo(vb + 12, SHORE - 30); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.95; ctx.strokeStyle = lit(FOAM, 0.35); ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
      for (x = va - 6; x <= vb + 12; x += 12) { y = shoreY(x) - 5 + u * 5 + sin(x * 0.045 + t * 1.3) * 1.6; if (x === va - 6) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.globalAlpha = 0.45; ctx.lineWidth = 1.3; ctx.beginPath();                                             // the last wave's edge, fading
      for (x = va - 6; x <= vb + 12; x += 12) { y = shoreY(x) + 2.5 + sin(x * 0.06 + 2) * 1.4 + cos(t * 0.75) * 1.5; if (x === va - 6) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke(); ctx.globalAlpha = 1; ctx.lineCap = 'butt';
      for (i = floor(va / 1150) - 1; i * 1150 < vb + 300; i++) {                                                // the tower and the boards stand in front of the surf
        x = i * 1150;
        if (x + 960 > va && x + 840 < vb) { put(ctx, tower, x + 884, 0, 1); flag(ctx, x + 911.6, -159, 26, 15, lit(i % 2 ? PAL.mustard : PAL.coral), env, i, false); }
        if (x + 140 > va && x + 50 < vb) put(ctx, boards, x + 60, 0, 1);
      }
      for (i = floor(va / 250) - 1; i * 250 < vb + 250; i++) {
        x = i * 250 + 30 + H(i, 431) * 120; if (calmAt(x) || beachBusy(x) || H(i, 432) < 0.2) continue;
        k = ((i % 3) + 3) % 3;
        shade(ctx, x + 16, -4, 44, 5, 200, CAST); caster(S, x, -5, 170, 58);
        putLean(ctx, palms[k], x, -5, 0.92 + H(i, 433) * 0.16, swayAt(x, env) * 9);
      }
    });

    S.strip({ name: 'boardwalk', p: 1, top: 40, bot: 300, ground: true, rk: 0.25, paint: paveBeach(S) });

    lampRow(S, lamp, 160, 575);                           // either side of the stand, clear of the surfboards, the sandcastle and the tower

    S.fn(1, function (ctx, va, vb, env) {                 // FRONT: a crab crossing the sand now and then
      if (env.reduced || LT.night > 0.6) return;
      var T = 19, k = floor(env.t / T), u = (env.t - k * T) / 9, x, y, i;
      if (u >= 1) return;
      x = lerp(va + 60, va + 300, H(k, 441)); y = 122 + H(k, 442) * 20; i = x + (k % 2 ? -1 : 1) * 150;
      if ((x > 150 && x < 820) || (i > 150 && i < 820)) return;
      x = lerp(x, i, u); i = clamp(min(u, 1 - u) * 9, 0, 1);   // it digs itself out of the sand, and back in
      ctx.save(); ctx.translate(x, y + 4); ctx.scale(i, i); ctx.translate(-x, -y - 4);
      for (i = -1; i <= 1; i += 2) {                        // legs and claws as limbs of paint, no line round them
        P.limb(ctx, [x + i * 4, y, x + i * 7, y + 0.4, x + i * 9, y + 2 + sin(env.t * 16 + i) * 1.4], 1.3, lit(PAL.coralDeep));
        P.limb(ctx, [x + i * 3, y + 1, x + i * 5.6, y + 2, x + i * 7.6, y + 4 - sin(env.t * 16 + i) * 1.4], 1.3, lit(PAL.coralDeep));
        P.limb(ctx, [x + i * 4, y - 1.6, x + i * 6.4, y - 3, x + i * 8, y - 5.4], 1.3, lit(PAL.coralDeep));
      }
      ctx.fillStyle = lit(PAL.coral); ctx.beginPath(); ctx.ellipse(x, y, 5.4, 3.5, 0.06, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(x - 8.4, y - 6.4, 2.4, 2, 0.5, 0, TAU); ctx.ellipse(x + 8.4, y - 6.4, 2.2, 2.2, -0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.ellipse(x - 1.8, y - 3.8, 0.7, 1.1, 0, 0, TAU); ctx.ellipse(x + 1.9, y - 3.8, 0.7, 1.1, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }, true);
  }

  SS.Backdrops.register('beach', beach);
})();
