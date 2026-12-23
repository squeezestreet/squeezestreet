/* Squeeze Street — vehicles-postcards.js: the nine campaign postcards (home, maple, pines, dust, sunport, harbor,
 * capitol, bloom, neon) and the five place cards of the map (street, park, beach, downtown, carnival), painted with
 * SS.Paint in the town's own gouache. It loads after js/vehicles.js and adds
 *   SS.Vehicles.drawPostcard(ctx, w, h, cityId, t, look, opts)   a live scene of the truck in a city (campaign screen)
 *       opts { status 'trading'|'travelling'|'parked' (default: read from the state), weather {type}, reduced }
 *   SS.Vehicles.placeCard(id, px)   a square painted card of a place with its name brushed on, px device pixels a side
 * The place cards are also laid behind the map screen's .map-art boxes (a style rule made once, shortly after load).
 * The truck and the little people come from js/vehicles.js (SS.Vehicles.drawTruck and SS.Vehicles.kit).
 */
(function () {
  'use strict';
  var SS = window.SS, DATA = SS.DATA, ART = SS.ART, PAL = ART.pal, PIG = ART.pig, tones = ART.tones, mix = ART.mix, TAU = Math.PI * 2;
  var tint = ART.tint, shade = ART.shade, hash = SS.hash, P = SS.Paint, PAPER = PAL.paper;
  var K = SS.Vehicles.kit, drawTruck = SS.Vehicles.drawTruck, BK = (SS.Backdrops && SS.Backdrops.kit) || {};
  var person = K.person, WHEEL_R = K.WHEEL_R;

  /* ------------------------------------------------------------------ campaign postcards
     Each city is three pictures painted once per size: the backdrop (sky to road), a roadside strip and a pavement strip.
     The two strips tile sideways, so while the truck travels they scroll past it at two speeds. They are painted like the
     street itself: flat opaque shapes with a dragged edge, lit from the upper left, shaded violet, no outline. */
  var HZ = 0.6, R0 = 0.66, R1 = 0.84, TRUCK_AT = 0.81, FEET = 0.94;
  var pc = {}, pcKeys = [], SC = 1;                                    // SC: the hand's size on this sheet (1 = a 480 px card)
  function sheet(key, w, h, dpr, paint, opaque) {
    var c = pc[key], g;
    if (c) return c;
    c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
    g = c.getContext('2d'); g.scale(dpr, dpr); g.lineJoin = 'round'; g.lineCap = 'round';
    SC = Math.max(0.5, Math.min(1.2, w / 480)); P.begin(g, dpr, 0, dpr);
    try { paint(g, w, h); P.tooth(g, opaque ? 0.3 : 0.36, !!opaque); } catch (e) { if (window.console) console.error('[SS.Vehicles] postcard paint failed', key, e); }
    P.end();
    pc[key] = c; pcKeys.push(key);
    if (pcKeys.length > 20) delete pc[pcKeys.shift()];                 // four cities' worth (back, two strips, name tag) and the clouds
    return c;
  }
  var SKY = mix(PIG.cobalt.c, PAL.sky, 0.35), AIR = '#f4ecd9', GRASS = PIG.sap.c, ROAD = PAL.asphalt, LF = BK.LEAF || {};
  var RED = ['#8c4a3a', '#d9765c', '#f2ab98', '#fbe4dc'], FAR = '#a3c29c', FAR2 = '#94b6a6', FARLIT = '#cbdcaa';
  function fill(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  /** a plain cut shape: details too small for a brushed edge (panes, pickets, metal) */
  function flat(g, col, pts) { g.fillStyle = col; g.beginPath(); for (var i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }
  function q(x, y, w, h, ln) { ln = ln || 0; return [x + ln, y, x + w + ln, y, x + w, y + h, x, y + h]; }
  /** a rectangle cut by hand: no corner quite where a ruler would put it */
  function hq(x, y, w, h, s) {
    var j = Math.min(w, h) * 0.16, r = function (k) { return (hash(s * 7 + k) - 0.5) * j; };
    return [x + r(1), y + r(2), x + w + r(3), y + r(4), x + w + r(5), y + h + r(6), x + r(7), y + h + r(8)];
  }
  /** one shape of paint (SS.Paint.paint), the hand scaled to the card */
  function pt(g, pts, col, seed, o) {
    o = o || {}; o.seed = seed; o.amp = (o.amp == null ? 1.1 : o.amp) * SC;
    if (o.rag == null && o.ragPx == null) o.rag = 1;
    return P.paint(g, pts, col, o);
  }
  function shadeIn(g, pts, k, seed) { P.cast(g, pts, k, { seed: seed, rag: 1.5, mul: true }); }
  /** the sky: a wash thickest at the top over the horizon's cream, and the sun up and to the left (no rays) */
  function sky(g, w, hz, top, low, sun, sx, sy) {
    fill(g, low, 0, 0, w, hz + 2);
    P.wet(g, -w * 0.1, -hz * 0.1, w * 1.2, hz * 0.85, top, 0.27, 44, 3, true); P.wet(g, -w * 0.1, -hz * 0.1, w * 1.2, hz * 0.5, top, 0.2, 26, 8, true);
    if (!sun) return;
    sx = w * (sx || 0.12); sy = hz * (sy || 0.23);
    P.lift(g, sx, sy, hz * 0.26, hz * 0.26, 0.55);
    pt(g, P.blobPts(sx, sy, hz * 0.085, hz * 0.085, 7, 14, 0.05), sun, 7, { ragPx: 0.5, tracks: 0, soft: true, amp: 0.3 });
  }
  /** rolling hills; rim = a dry stroke of lighter paint along the crest where the sun catches it */
  function hills(g, w, base, amp, wl, seed, col, bot, rim) {
    var pts = [-8, bot], cr = [], st = w / 14, x, y;
    for (x = -8; x <= w + 8 + st; x += st) { y = base - amp * (0.5 + 0.35 * Math.sin(x / wl * TAU + seed) + 0.15 * Math.sin(x / wl * 7.3 + seed * 3)); pts.push(x, y); cr.push(x, y + amp * 0.07 + 2 * SC); }
    pts.push(w + 8 + st, bot);
    pt(g, pts, col, seed * 7 + 1, { rag: 2, tracks: 0.6, dir: 0, amp: 2.4, under: PIG.ochre.c });
    if (rim) P.dry(g, cr, 3.2 * SC, rim, { seed: seed + 2, den: 'dry' });
  }
  /** the World Kit's broad-leaf tree, foot at (x, y), s tall */
  function tree(g, x, y, s, pal, seed, wide) {
    if (!BK.paintLeafy) return;
    g.save(); g.translate(x, y); g.scale(s / 300, s / 300); BK.paintLeafy(g, seed, 300, pal, wide); g.restore();
  }
  /** the World Kit's bush, standing on (x, y), r its old radius */
  function canopy(g, x, y, r, pal, seed) {
    if (!BK.bush) return;
    g.save(); g.translate(x, y + r); g.scale(r / 40, r / 40); BK.bush(g, 0, 0, 110, 84, seed, pal); g.restore();
  }
  function pine(g, x, y, s, seed) {
    var V = tones('viridian'), ln = (hash(seed) - 0.5) * s * 0.1, i, ty, by, hw, ax;
    flat(g, tones('wood')[1], [x - s * 0.05, y - s * 0.26, x + s * 0.05, y - s * 0.26, x + s * 0.06, y, x - s * 0.06, y]);
    for (i = 0; i < 3; i++) {
      ty = y - s * (1.22 - i * 0.28); by = y - s * (0.52 - i * 0.2); hw = s * (0.27 + i * 0.1) * (0.9 + 0.2 * hash(seed + i)); ax = x + ln * (1 - i / 3);
      pt(g, [ax, ty, x + hw, by, x + hw * 0.35, by - s * 0.05, x - hw * 0.3, by - s * 0.02, x - hw, by + s * 0.01], V[1], seed * 5 + i, { rag: 2, tracks: 0.35, dir: 1.1, amp: 0.7 });
      pt(g, [ax, ty, x - hw, by + s * 0.01, x - hw * 0.3, by - s * 0.02, x - hw * 0.04, ty + (by - ty) * 0.55], V[0], seed * 5 + i + 40, { rag: 2, tracks: 0.3, dir: 1.9, amp: 0.6 });   // the side the sun is on
    }
  }
  /** a window: a paper frame, glass in shade, one streak of sky, a glazing bar */
  function win(g, x, y, w, h, seed, glass) {
    var f = Math.max(0.9, w * 0.12);
    flat(g, PAPER, hq(x - f, y - f, w + f * 2, h + f * 2, seed)); flat(g, glass || tones('cobalt')[1], hq(x, y, w, h, seed + 9));
    flat(g, glass ? tint(glass, 0.45) : PIG.cerulean.c, [x, y + h * 0.75, x + w * 0.55, y, x + w * 0.85, y, x, y + h]);
    flat(g, PAPER, q(x + w / 2 - f * 0.3, y, f * 0.6, h));
  }
  /** a house like the ones on Maple Street: leaning clapboard wall, its right side and eaves in shade, a sagging roof */
  function house(g, x, top, w, bot, wall, roof, door, seed) {
    var W3 = tones(wall), R3 = tones(roof), hh = bot - top, rh = hh * 0.5, ln = (hash(seed + 3) - 0.5) * w * 0.05, ax = x + w * 0.49 + ln, i;
    pt(g, q(x + w * 0.66, top - rh * 0.86, w * 0.1, rh * 0.6, ln * 0.5), tones('sienna')[1], seed + 1, { tracks: 0.4, dir: 1.57 });   // chimney
    pt(g, [x + ln, top, x + w + ln, top, x + w, bot, x, bot], W3[0], seed, { tracks: 0.4, dir: 0, under: PIG.sienna.c, 'in': function (g) {
      for (i = top + hh * 0.1; i < bot; i += Math.max(3.2, hh * 0.085)) P.line(g, [x - 2, i, x + w + 2, i + (hash(seed + i) - 0.5) * 1.5], W3[1], 1, 0.55, seed + (i | 0));
      shadeIn(g, [x + w * 0.75, top - 2, x + w + 4, top - 2, x + w + 4, bot + 2, x + w * 0.77, bot + 2], 0.5, seed + 4);
      shadeIn(g, [x - 2, top - 2, x + w + 4, top - 2, x + w + 4, top + hh * 0.08, x - 2, top + hh * 0.06], 0.6, seed + 5);
    } });
    pt(g, [x - w * 0.09, top + 1.5, x + w * 0.2, top - rh * 0.47, ax, top - rh, x + w * 0.8, top - rh * 0.43, x + w * 1.09, top + 2], R3[0], seed + 6, { tracks: 0.5, dir: 0.5, amp: 1.6, under: PIG.ochre.c, 'in': function (g) {
      shadeIn(g, [ax, top - rh - 3, x + w * 1.14, top + 5, ax + w * 0.03, top + 5], 0.55, seed + 7);
      for (i = 1; i < 3; i++) P.dry(g, [x, top - rh * i * 0.3, ax + w * 0.3, top - rh * i * 0.3 - 1], 1.1 * SC, R3[1], { seed: seed + 8 + i, den: 'thin', a: 0.6 });
    } });
    win(g, x + w * 0.12 + ln * 0.7, top + hh * 0.2, w * 0.2, hh * 0.32, seed + 20); win(g, x + w * 0.67 + ln * 0.7, top + hh * 0.22, w * 0.19, hh * 0.3, seed + 21, tones('cobalt')[2]);
    flat(g, PAPER, hq(x + w * 0.41, bot - hh * 0.56, w * 0.18, hh * 0.56, seed + 22)); flat(g, door, hq(x + w * 0.435, bot - hh * 0.52, w * 0.13, hh * 0.52, seed + 23));
    flat(g, PAL.mustard, hq(x + w * 0.535, bot - hh * 0.28, 1.6, 1.6, seed + 24));
  }
  /** a city block: a leaning wall, its left edge lit and its right side in shade, a parapet and hand-cut windows (a few left out) */
  function tower(g, x, top, w, bot, T3, glass, seed, cols) {
    var hh = bot - top, ln = (hash(seed + 1) - 0.5) * w * 0.07, rows = Math.max(2, Math.round(hh / 11)), cw = w * 0.74 / (cols * 2 + 1), rh = (hh - 4) / (rows * 2 + 1), i, j, c;
    pt(g, [x + ln, top, x + w + ln, top + (hash(seed + 2) - 0.5) * 3, x + w, bot, x, bot], T3[0], seed, { tracks: 0.45, dir: 1.57, 'in': function (g) {
      shadeIn(g, [x + w * 0.8, top - 3, x + w + 5, top - 3, x + w + 5, bot + 2, x + w * 0.78, bot + 2], 0.5, seed + 3);
      P.scum(g, [x - 2, top - 2, x + w * 0.13, top - 2, x + w * 0.1, bot, x - 2, bot], tint(T3[0], 0.4), { seed: seed + 4, den: 'dry', dir: 1.57 });
    } });
    flat(g, T3[1], hq(x - 1 + ln, top - 1, w + 2, 2.6, seed + 5));
    for (i = 0; i < cols; i++) for (j = 0; j < rows; j++) {
      if (hash(seed + i * 31 + j * 7 + 5) < 0.1) continue;
      c = typeof glass === 'function' ? glass(hash(seed + i * 31 + j * 7)) : glass;
      if (c) flat(g, c, hq(x + ln * (1 - j / rows) + w * 0.08 + cw * (1 + i * 2), top + 3 + rh * (1 + j * 2), cw, rh, seed + i * 13 + j * 5));
    }
  }
  /** a shop front: wall (brick: pencil courses), cornice, two windows up, a shop window and a dark door under a striped awning */
  function shop(g, x, top, w, bot, T3, awn, seed, brick) {
    var hh = bot - top, ln = (hash(seed + 2) - 0.5) * w * 0.05, ay = top + hh * 0.5, i, yy;
    pt(g, [x + ln, top, x + w + ln, top + (hash(seed) - 0.5) * 2, x + w, bot, x, bot], T3[0], seed, { tracks: 0.45, dir: 0, under: PIG.ochre.c, 'in': function (g) {
      if (brick) for (yy = top + 3 * SC; yy < bot; yy += 3.3 * SC) P.line(g, [x - 2, yy, x + w + 2, yy + (hash(seed + yy) - 0.5)], T3[1], 0.9, 0.5, seed + (yy | 0));
      shadeIn(g, [x + w * 0.8, top - 2, x + w + 4, top - 2, x + w + 4, bot + 2, x + w * 0.82, bot + 2], 0.45, seed + 3);
    } });
    flat(g, PIG.stone.c, hq(x - 1 + ln, top - 1.5, w + 2, Math.max(2, hh * 0.06), seed + 4));
    for (i = 0; i < 2; i++) win(g, x + ln * 0.6 + w * (0.17 + i * 0.44), top + hh * 0.17, w * 0.2, hh * 0.2, seed + 10 + i, i ? tones('cobalt')[2] : null);
    flat(g, PAPER, hq(x + w * 0.08, ay + hh * 0.12, w * 0.46, hh * 0.3, seed + 20)); flat(g, tones('cobalt')[1], hq(x + w * 0.11, ay + hh * 0.15, w * 0.4, hh * 0.24, seed + 21));
    flat(g, PIG.cerulean.c, [x + w * 0.11, ay + hh * 0.33, x + w * 0.3, ay + hh * 0.15, x + w * 0.4, ay + hh * 0.15, x + w * 0.11, ay + hh * 0.39]);
    flat(g, T3[2], hq(x + w * 0.64, ay + hh * 0.13, w * 0.22, bot - ay - hh * 0.13, seed + 22));
    for (i = 0; i < 6; i++) flat(g, i % 2 ? PAPER : awn, [x - w * 0.03 + i * w * 1.06 / 6, ay - hh * 0.02, x - w * 0.03 + (i + 1) * w * 1.06 / 6 + 0.4, ay - hh * 0.02, x - w * 0.05 + (i + 1) * w * 1.1 / 6 + 0.4, ay + hh * 0.1 + (i % 2) * 0.7, x - w * 0.05 + i * w * 1.1 / 6, ay + hh * 0.1]);
    shadeIn(g, [x, ay + hh * 0.1, x + w, ay + hh * 0.1, x + w, ay + hh * 0.145, x, ay + hh * 0.135], 0.6, seed + 30);
  }
  /** a street lamp: one dark tone cut crisp, a stripe of light down its sun side */
  function lamp(g, x, y, s, col, head) {
    flat(g, col, [x - s * 0.02, y - s, x + s * 0.02, y - s, x + s * 0.027, y, x - s * 0.027, y]); flat(g, col, q(x - s * 0.05, y - s * 0.05, s * 0.1, s * 0.05));
    flat(g, col, [x - s * 0.012, y - s, x + s * 0.03, y - s * 1.075, x + s * 0.18, y - s * 1.07, x + s * 0.18, y - s * 1.035, x + s * 0.045, y - s * 1.035, x + s * 0.02, y - s * 0.96]);
    flat(g, head || PAL.warmLight, q(x + s * 0.09, y - s * 1.035, s * 0.1, s * 0.05, -s * 0.008)); flat(g, tint(col, 0.4), q(x - s * 0.02, y - s * 0.95, s * 0.012, s * 0.9));
  }
  /** a picket fence standing on y, h tall: paper pickets of unlike height, each with its shade side, on two rails */
  function fence(g, xa, xb, y, h) {
    var pw = h * 0.34, x, i = 0, t;
    flat(g, PIG.stone.c, q(xa, y - h * 0.72, xb - xa, h * 0.14)); flat(g, PIG.stone.c, q(xa, y - h * 0.32, xb - xa, h * 0.14));
    for (x = xa; x < xb; x += pw, i++) {
      t = y - h * (0.94 + 0.12 * hash(i + 3));
      flat(g, PAPER, [x, t + pw * 0.3, x + pw * 0.3, t, x + pw * 0.6, t + pw * 0.3, x + pw * 0.6, y, x, y]); flat(g, PIG.shade.c, [x + pw * 0.44, t + pw * 0.2, x + pw * 0.6, t + pw * 0.3, x + pw * 0.6, y, x + pw * 0.44, y]);
    }
  }
  /** paint fn(dx) at 0, -w and +w so anything crossing an edge wraps around */
  function tiled(w, fn) { fn(0); fn(-w); fn(w); }
  /** the strip of ground between the scenery and the road, dragged level, a little dry light on it */
  function verge(g, w, h, col, seed) {
    pt(g, [-6, h * HZ, w + 6, h * HZ - 1, w + 6, h * R0 + 3, -6, h * R0 + 3], col, seed || 5, { rag: 2, tracks: 0.7, dir: 0, amp: 1.4, under: PIG.ochre.c });
    P.dry(g, [w * 0.05, h * (HZ + 0.02), w * 0.4, h * (HZ + 0.016), w * 0.62, h * (HZ + 0.024)], 2.4 * SC, tint(col, 0.4), { seed: 6, den: 'dry' });
  }
  function road(g, w, h, kerb, col, mark) {
    var x, y = h * (R0 + R1) / 2;
    pt(g, [-6, h * R0, w + 6, h * R0, w + 6, h * R1 + 2, -6, h * R1 + 2], col, 9, { rag: 1, tracks: 0.8, dir: 0, amp: 0.5 });
    shadeIn(g, [-6, h * R0 - 1, w + 6, h * R0 - 1, w + 6, h * (R0 + 0.016), -6, h * (R0 + 0.02)], 0.5, 10);
    P.scum(g, [w * 0.3, h * (R0 + 0.03), w * 0.9, h * (R0 + 0.025), w * 0.95, h * (R0 + 0.07), w * 0.36, h * (R0 + 0.075)], tint(col, 0.3), { seed: 11, den: 'dry', dir: 0 });
    if (mark) for (x = 0; x < w; x += w / 8) P.dry(g, [x + w * 0.02, y + (hash(x | 0) - 0.5) * 1.5, x + w * 0.08, y], 3 * SC, mark, { seed: 12 + (x | 0), den: 'full' });
    flat(g, kerb, [-6, h * R1, w + 6, h * R1, w + 6, h * (R1 + 0.024), -6, h * (R1 + 0.024)]); flat(g, tint(kerb, 0.5), [-6, h * R1, w + 6, h * R1, w + 6, h * R1 + 1.3, -6, h * R1 + 1.3]);
  }
  /** the pavement strip. It tiles sideways, so its edge is cut straight and nothing crosses the seam */
  function walk(g, w, h, col, joint) {
    var y = h * (R1 + 0.022), x, i = 0;
    pt(g, [-6, y, w + 6, y, w + 6, h + 6, -6, h + 6], col, 14, { ragPx: 0, amp: 0, tracks: 0.55, dir: 0 });
    for (x = w / 20; x < w; x += w / 10, i++) P.line(g, [x, y, x + 2 + hash(i) * 3, h + 2], joint, 1.2, 0.6, 15 + i);
    flat(g, tint(col, 0.5), q(-6, y, w + 12, 1.4));
  }
  function mesa(g, w, h, x0, x1, top, T3, seed) {                                                  // flat-topped rock: strata dragged across, the right flank in shade, light along the top
    var a = w * x0, b = w * x1, t = h * top, y = h * HZ + 2, in1 = (b - a) * 0.12, i;
    pt(g, [a, y, a + in1 * 0.8, t + (y - t) * 0.4, a + in1, t, b - in1, t + 2, b - in1 * 0.6, t + (y - t) * 0.5, b, y], T3[0], seed, { tracks: 0.55, dir: 0, amp: 1.8, under: PIG.ochre.c, 'in': function (g) {
      for (i = 1; i < 4; i++) P.dry(g, [a, t + (y - t) * i / 4, (a + b) / 2, t + (y - t) * i / 4 + 2, b, t + (y - t) * i / 4 - 1], 2 * SC, T3[1], { seed: seed + i, den: 'dry', a: 0.7 });
      shadeIn(g, [b - in1 * 2.4, t - 3, b + 4, t - 3, b + 4, y, b - in1 * 1.2, y], 0.55, seed + 5);
      P.dry(g, [a + in1, t + 2, b - in1 * 2.4, t + 3], 2.4 * SC, tint(T3[0], 0.5), { seed: seed + 6, den: 'dry' });
    } });
  }
  function tent(g, x, y, s, a, b, seed) {                                                          // a striped big top on y: shaded on its right, a pennant on the pole
    var i, u0, u1, sg = s * 0.03 * (hash(seed) - 0.5);
    for (i = 0; i < 6; i++) {
      u0 = x - s * 0.7 + i * s * 0.2333; u1 = u0 + s * 0.2333 + 0.5;
      pt(g, [x + sg, y - s, u1, y - s * 0.28, u0, y - s * 0.28], i % 2 ? b : a, seed + i, { rag: 1, tracks: 0.2, dir: 1.3, amp: 0.5 });
      pt(g, [u0, y - s * 0.28, u1, y - s * 0.28, u1, y + 1, u0, y + 1], i % 2 ? a : b, seed + 10 + i, { rag: 1, tracks: 0.2, dir: 1.57, amp: 0.4 });
    }
    shadeIn(g, [x + sg, y - s, x + s * 0.72, y - s * 0.28, x + s * 0.72, y + 1, x + s * 0.1, y + 1, x + s * 0.1, y - s * 0.28], 0.45, seed + 20);
    shadeIn(g, [x - s * 0.7, y - s * 0.28, x + s * 0.7, y - s * 0.28, x + s * 0.7, y - s * 0.23, x - s * 0.7, y - s * 0.24], 0.45, seed + 21);
    flat(g, PAL.inkSoft, q(x - 0.7 + sg, y - s * 1.22, 1.4, s * 0.22)); flat(g, PAL.berry, [x + 1 + sg, y - s * 1.22, x + s * 0.22, y - s * 1.15, x + 1 + sg, y - s * 1.1]);
  }
  /** a band of water between y0 and y1: lighter where it meets the sky, short dry strokes of paper for the waves */
  function sea(g, w, y0, y1, col, seed) {
    pt(g, [-6, y0, w + 6, y0 - 0.5, w + 6, y1 + 2, -6, y1 + 2], col, seed, { rag: 1, tracks: 0.5, dir: 0, amp: 0.4 });
    P.scum(g, [-6, y0, w + 6, y0, w + 6, y0 + (y1 - y0) * 0.3, -6, y0 + (y1 - y0) * 0.36], tint(col, 0.4), { seed: seed + 1, den: 'dry', dir: 0 });
    for (var i = 0; i < 11; i++) { var x = hash(i + 40 + seed) * w, y = y0 + (y1 - y0) * (0.2 + hash(i + 50 + seed) * 0.7); P.dry(g, [x, y, x + w * 0.02, y - 1, x + w * 0.045, y], 1.4 * SC, PAPER, { seed: seed + 2 + i, den: 'dry' }); }
  }
  /** a half-open beach umbrella on a pole standing on y */
  function brolly(g, x, y, r, col, seed) {
    var n = 7, i, a, top = [], cy = y - r * 2.1;
    for (i = 0; i <= n; i++) { a = Math.PI + i / n * Math.PI; top.push(x + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8); }
    flat(g, PAPER, q(x - 0.8, cy, 1.6, y - cy));
    pt(g, top, col, seed, { rag: 1, tracks: 0.2, amp: 0.4, 'in': function (g) {
      flat(g, PAPER, [x, cy - r, x - r * 0.62, cy, x - r * 0.3, cy]); shadeIn(g, [x + r * 0.2, cy - r, x + r * 1.1, cy - r, x + r * 1.1, cy + 1, x + r * 0.4, cy + 1], 0.5, seed + 1);
    } });
  }
  // per city: night (0..1, lights the truck), back(g,w,h), side(g,w,h,dx) roadside strip, front(g,w,h) pavement, live(ctx,w,h,t) moving bits,
  // cloud / under (cloud colours when the sky is not blue), sun [x, y] (where back painted it, when not the usual spot)
  var CITY = {
    home: { back: function (g, w, h) {
      sky(g, w, h * HZ, SKY, AIR, PAL.lemonPale);
      hills(g, w, h * 0.5, h * 0.12, w * 0.7, 1, FAR, h * HZ + 2, FARLIT); hills(g, w, h * 0.55, h * 0.06, w * 0.4, 2, FAR2, h * HZ + 2);
      tree(g, w * 0.305, h * 0.6, h * 0.46, LF.fresh, 3, true); tree(g, w * 0.985, h * 0.6, h * 0.4, LF.deep, 4);
      var walls = ['cream', 'cerulean', 'coral'], roofs = ['sienna', 'shade', 'wood'], doors = [PIG.rose.d, PIG.sienna.d, PIG.viridian.d];
      for (var i = 0; i < 3; i++) house(g, w * (0.035 + i * 0.345), h * (0.385 - 0.012 * (i % 2)), w * (0.23 - 0.012 * i), h * HZ, walls[i], roofs[i], doors[i], 10 + i * 30);
      verge(g, w, h, GRASS); fence(g, -2, w + 4, h * 0.612, h * 0.062);
      road(g, w, h, PIG.stone.c, ROAD, PAL.mustard);
    }, side: function (g, w, h, dx) {
      canopy(g, dx + w * 0.3, h * 0.615, h * 0.04, LF.hedge, 5); lamp(g, dx + w * 0.62, h * R0, h * 0.28, tones('viridian')[2]); canopy(g, dx + w * 0.9, h * 0.62, h * 0.034, LF.fresh, 6);
      flat(g, PAL.inkSoft, q(dx + w * 0.06, h * (R0 - 0.07), 2, h * 0.07)); flat(g, PAL.coral, hq(dx + w * 0.045, h * (R0 - 0.1), w * 0.034, h * 0.04, 3)); flat(g, PIG.coral.c, q(dx + w * 0.045, h * (R0 - 0.1), w * 0.034, 1.5));   // a mailbox
    }, front: function (g, w, h) { walk(g, w, h, PIG.stone.c, PAL.pencil); } },

    maple: { back: function (g, w, h) {
      var ST = tones('stone'), CL = mix(PIG.stone.c, PIG.viridian.c, 0.35), i;
      sky(g, w, h * HZ, SKY, AIR, PAL.lemonPale); hills(g, w, h * 0.42, h * 0.16, w * 0.9, 4, FAR, h * HZ + 2, FARLIT);
      pt(g, [w * 0.66, h * 0.61, w * 0.7, h * 0.4, w * 0.74, h * 0.36, w * 0.76, h * 0.26, w * 0.9, h * 0.24, w * 0.93, h * 0.33, w * 0.98, h * 0.38, w * 1.02, h * 0.61], CL, 20, { tracks: 0.6, dir: 1.4, amp: 2, under: PIG.ochre.c, 'in': function (g) {   // the cliff and its falls
        P.scum(g, [w * 0.66, h * 0.6, w * 0.7, h * 0.4, w * 0.74, h * 0.36, w * 0.76, h * 0.26, w * 0.795, h * 0.255, w * 0.775, h * 0.6], tint(CL, 0.4), { seed: 21, den: 'dry', dir: 1.4 });
        shadeIn(g, [w * 0.855, h * 0.23, w * 1.03, h * 0.23, w * 1.03, h * 0.62, w * 0.855, h * 0.62], 0.5, 22);
      } });
      canopy(g, w * 0.775, h * 0.235, h * 0.03, LF.fresh, 23); canopy(g, w * 0.89, h * 0.215, h * 0.036, LF.deep, 24); canopy(g, w * 0.72, h * 0.36, h * 0.026, LF.fresh, 25);
      pt(g, [w * 0.806, h * 0.25, w * 0.848, h * 0.252, w * 0.853, h * 0.61, w * 0.802, h * 0.61], PIG.cobalt.c, 26, { tracks: 0.3, dir: 1.57, amp: 0.8 });
      for (i = 0; i < 4; i++) P.dry(g, [w * (0.812 + i * 0.01), h * 0.262, w * (0.813 + i * 0.01), h * 0.4, w * (0.811 + i * 0.011), h * 0.57], 1.5 * SC, PAPER, { seed: 27 + i, den: 'dry' });
      for (i = 0; i < 3; i++) pt(g, P.blobPts(w * (0.805 + i * 0.025), h * 0.598, h * (0.03 + (i % 2) * 0.008), h * 0.024, 31 + i, 10, 0.25), PAPER, 31 + i, { rag: 2, tracks: 0, soft: true, amp: 0.5 });
      pt(g, [w * 0.277, h * 0.22, w * 0.326, h * 0.222, w * 0.325, h * 0.61, w * 0.275, h * 0.61], ST[0], 34, { tracks: 0.35, dir: 1.57, 'in': function (g) { shadeIn(g, [w * 0.31, h * 0.2, w * 0.34, h * 0.2, w * 0.34, h * 0.62, w * 0.312, h * 0.62], 0.5, 35); } });   // the church, clear of whatever rides on the truck's roof
      pt(g, [w * 0.268, h * 0.227, w * 0.302, h * 0.09, w * 0.334, h * 0.225], PIG.shade.d, 36, { tracks: 0.4, dir: 1.2, amp: 0.8 }); flat(g, tones('shade')[0], [w * 0.268, h * 0.225, w * 0.302, h * 0.09, w * 0.303, h * 0.125, w * 0.282, h * 0.225]);
      flat(g, tones('cobalt')[1], P.blobPts(w * 0.3, h * 0.3, h * 0.018, h * 0.02, 37, 9, 0.1));
      var T = [tones('sienna'), tones('cream'), tones('ochre'), tones('viridian')], A = [PAL.coral, PIG.viridian.c, PAL.coral, PAL.mustard], xs = [0.02, 0.2, 0.575, 0.93];
      for (i = 0; i < 4; i++) shop(g, w * xs[i], h * (0.35 + 0.04 * (i % 2)), w * 0.17, h * HZ + 1, T[i], A[i], 40 + i * 40, i === 0);   // shop fronts with striped awnings
      verge(g, w, h, GRASS); road(g, w, h, PIG.stone.c, ROAD, PAL.mustard);
    }, side: function (g, w, h, dx) {
      tree(g, dx + w * 0.2, h * R0, h * 0.24, RED, 7); lamp(g, dx + w * 0.55, h * R0, h * 0.26, PAL.indigo); tree(g, dx + w * 0.85, h * R0, h * 0.22, LF.gold, 8);
    }, front: function (g, w, h) { walk(g, w, h, mix(PIG.stone.c, PIG.ochre.c, 0.3), PAL.pencil); } },

    pines: { back: function (g, w, h) {
      sky(g, w, h * HZ, SKY, AIR, PAL.lemonPale);
      var pk = [[0.22, 0.14], [0.62, 0.08]], rock = mix(PIG.cobalt.c, PIG.shade.c, 0.5);
      pt(g, [-10, h * 0.5, w * 0.22, h * 0.14, w * 0.42, h * 0.42, w * 0.62, h * 0.08, w * 0.9, h * 0.4, w + 10, h * 0.3, w + 10, h * 0.62, -10, h * 0.62], rock, 20, { rag: 2, tracks: 0.5, dir: 1, amp: 2.4 });
      pk.forEach(function (p, n) {
        shadeIn(g, [w * p[0], h * p[1], w * (p[0] + 0.2), h * (p[1] + 0.28), w * (p[0] + 0.03), h * (p[1] + 0.34)], 0.4, 21 + n);            // the far side of each peak
        pt(g, [w * p[0], h * p[1], w * (p[0] + 0.07), h * (p[1] + 0.1), w * (p[0] + 0.02), h * (p[1] + 0.08), w * (p[0] - 0.03), h * (p[1] + 0.11), w * (p[0] - 0.07), h * (p[1] + 0.1)], PAPER, 23 + n, { rag: 1, tracks: 0, amp: 0.9 });
        flat(g, PIG.shade.c, [w * p[0], h * p[1] + 1, w * (p[0] + 0.065), h * (p[1] + 0.098), w * (p[0] + 0.02), h * (p[1] + 0.078)]);
      });
      P.dab(g, PAPER, w * 0.5, h * 0.47, w * 0.6, h * 0.05, 0.4);                                                                             // haze in the valley
      hills(g, w, h * 0.5, h * 0.1, w * 0.5, 3, mix(FAR2, PIG.cobalt.c, 0.5), h * HZ + 2, mix(FARLIT, PIG.cobalt.c, 0.4));
      for (var i = 0; i < 24; i++) pine(g, (i + 0.5 + (hash(i + 30) - 0.5) * 0.5) * w / 24, h * (0.6 + hash(i) * 0.02), h * (0.12 + hash(i + 9) * 0.06), i + 1);
      var WD = tones('wood');
      pt(g, [w * 0.037, h * 0.47, w * 0.187, h * 0.472, w * 0.185, h * 0.61, w * 0.035, h * 0.61], WD[0], 26, { tracks: 0.5, dir: 0, 'in': function (g) {   // a log cabin
        for (var l = 0; l < 4; l++) P.line(g, [w * 0.03, h * (0.495 + l * 0.03), w * 0.19, h * (0.496 + l * 0.03)], WD[2], 1.2, 0.6, 27 + l);
        shadeIn(g, [w * 0.15, h * 0.46, w * 0.2, h * 0.46, w * 0.2, h * 0.62, w * 0.152, h * 0.62], 0.5, 31);
      } });
      pt(g, [w * 0.02, h * 0.477, w * 0.11, h * 0.39, w * 0.2, h * 0.478], WD[2], 32, { tracks: 0.4, dir: 0.6, amp: 1.2 }); flat(g, WD[1], [w * 0.02, h * 0.475, w * 0.11, h * 0.39, w * 0.113, h * 0.412, w * 0.043, h * 0.475]);
      flat(g, PAPER, hq(w * 0.057, h * 0.495, w * 0.041, h * 0.06, 33)); flat(g, PAL.warmLight, hq(w * 0.06, h * 0.5, w * 0.035, h * 0.05, 34)); flat(g, WD[2], hq(w * 0.12, h * 0.51, w * 0.03, h * 0.1, 35));
      verge(g, w, h, PIG.viridian.c); road(g, w, h, PIG.stone.c, ROAD, PAPER);
    }, side: function (g, w, h, dx) {
      pine(g, dx + w * 0.12, h * R0, h * 0.3, 51); pine(g, dx + w * 0.2, h * R0, h * 0.22, 52);
      pine(g, dx + w * 0.58, h * R0, h * 0.34, 53); pine(g, dx + w * 0.86, h * R0, h * 0.24, 54);
    }, front: function (g, w, h) { walk(g, w, h, mix(PIG.wood.c, PIG.stone.c, 0.45), PAL.pencil); } },

    dust: { cloud: PAL.goldPale, under: PIG.coral.c, sun: [0.15, 0.3], back: function (g, w, h) {
      var SI = tones('sienna'), OC = [mix(PIG.ochre.c, PIG.coral.c, 0.5), mix(PIG.sienna.c, PIG.ochre.c, 0.4), PIG.sienna.d], i;
      sky(g, w, h * HZ, PIG.coral.c, PAL.goldPale, PAL.lemonPale, 0.15, 0.5);
      pt(g, [w * 0.4, h * 0.61, w * 0.44, h * 0.47, w * 0.52, h * 0.475, w * 0.55, h * 0.61], tint(OC[0], 0.3), 20, { rag: 2, tracks: 0.4, dir: 0 }); pt(g, [w * 0.74, h * 0.61, w * 0.77, h * 0.44, w * 0.83, h * 0.445, w * 0.86, h * 0.61], tint(OC[0], 0.3), 21, { rag: 2, tracks: 0.4, dir: 0 });   // far buttes in the haze
      mesa(g, w, h, 0, 0.27, 0.35, OC, 22); mesa(g, w, h, 0.56, 0.74, 0.42, OC, 30); mesa(g, w, h, 0.29, 0.5, 0.27, SI, 38); mesa(g, w, h, 0.84, 1.02, 0.38, SI, 46);
      verge(g, w, h, PIG.ochre.c);
      for (i = 0; i < 14; i++) P.mark(g, hash(i + 60) * w, h * (HZ + 0.016 + hash(i + 61) * 0.035), 3 + hash(i + 62) * 4, 0.9, 0, SI[1]);   // pebbles
      road(g, w, h, mix(PIG.ochre.c, PIG.stone.c, 0.4), mix(PAL.asphalt, PIG.ochre.c, 0.45), PAL.goldPale);
    }, side: function (g, w, h, dx) {
      var V = tones('viridian'), WD = tones('wood'), i;
      var cactus = function (x, s, sd) {
        var y = h * R0;
        pt(g, [x - s * 0.3, y - s * 0.7, x - s * 0.18, y - s * 0.7, x - s * 0.18, y - s * 0.42, x, y - s * 0.42, x, y - s * 0.32, x - s * 0.3, y - s * 0.32], V[1], sd, { rag: 1, tracks: 0.3, soft: true, amp: 0.4 });
        pt(g, [x + s * 0.3, y - s * 0.82, x + s * 0.18, y - s * 0.82, x + s * 0.18, y - s * 0.5, x, y - s * 0.5, x, y - s * 0.4, x + s * 0.3, y - s * 0.4], V[1], sd + 1, { rag: 1, tracks: 0.3, soft: true, amp: 0.4 });
        pt(g, [x - s * 0.085, y - s * 0.96, x, y - s * 1.01, x + s * 0.085, y - s * 0.96, x + s * 0.09, y, x - s * 0.09, y], V[0], sd + 2, { rag: 1, tracks: 0.35, dir: 1.57, turn: 0.5, soft: false, amp: 0.4 });
        flat(g, PAL.berry, P.blobPts(x, y - s, s * 0.05, s * 0.045, sd, 8, 0.2));                    // in flower
      };
      cactus(dx + w * 0.16, h * 0.24, 61); cactus(dx + w * 0.86, h * 0.3, 65);
      for (i = 0; i < 3; i++) { flat(g, WD[1], hq(dx + w * (0.36 + i * 0.07), h * (R0 - 0.07 - 0.008 * (i % 2)), 3, h * 0.075, 70 + i)); flat(g, WD[2], q(dx + w * (0.36 + i * 0.07) + 1.8, h * (R0 - 0.07), 1.2, h * 0.07)); }
      flat(g, WD[1], hq(dx + w * 0.355, h * (R0 - 0.06), w * 0.15 + 3, 2, 73)); flat(g, WD[1], hq(dx + w * 0.355, h * (R0 - 0.035), w * 0.15 + 3, 2, 74));
    }, front: function (g, w, h) { walk(g, w, h, PIG.ochre.c, PAL.pencil); } },

    sunport: { back: function (g, w, h) {
      sky(g, w, h * HZ, SKY, AIR, PAL.lemonPale);
      pt(g, [w * 0.84, h * 0.45, w * 0.9, h * 0.38, w * 0.97, h * 0.4, w + 6, h * 0.36, w + 6, h * 0.45], FAR, 20, { rag: 2, tracks: 0.4, dir: 0 });   // a headland
      sea(g, w, h * 0.44, h * 0.56, PAL.sky, 21);
      flat(g, PAPER, [w * 0.69, h * 0.44, w * 0.79, h * 0.44, w * 0.775, h * 0.47, w * 0.705, h * 0.47]); flat(g, PAPER, [w * 0.74, h * 0.3, w * 0.74, h * 0.43, w * 0.7, h * 0.43]);   // a sailing boat
      flat(g, PAL.coral, [w * 0.745, h * 0.32, w * 0.745, h * 0.43, w * 0.785, h * 0.43]);
      pt(g, [-6, h * 0.557, w + 6, h * 0.553, w + 6, h * R0 + 3, -6, h * R0 + 3], PIG.ochre.c, 36, { rag: 1, tracks: 0.5, dir: 0, amp: 0.8, under: PAPER });
      P.dry(g, [0, h * 0.562, w * 0.5, h * 0.558, w, h * 0.561], 2 * SC, PAPER, { seed: 37, den: 'dry' });
      for (var u = 0; u < 4; u++) {                                                                                                          // beach umbrellas
        var ux = w * (0.08 + u * 0.27 + (hash(u + 3) - 0.5) * 0.03);
        P.cast(g, P.blobPts(ux + w * 0.02, h * 0.598, w * 0.035, h * 0.008, u, 8, 0.2), 0.5, { seed: 38 + u, rag: 1.5, mul: true });
        brolly(g, ux, h * 0.595, w * 0.042, [PAL.berry, PAL.coral, PIG.viridian.c, PAL.berry][u], 42 + u * 3);
      }
      road(g, w, h, mix(PIG.ochre.c, PIG.stone.c, 0.5), ROAD, PAPER);
    }, side: function (g, w, h, dx) {
      var WD = tones('wood'), V = tones('viridian');
      var palm = function (x, s, sd) {
        var y = h * R0, tx = x + s * 0.1, ty = y - s, k, a;
        P.dry(g, [x, y, x + s * 0.17, y - s * 0.5, tx, ty], s * 0.075, WD[0], { seed: sd, den: 'full' }); P.dry(g, [x + s * 0.03, y, x + s * 0.2, y - s * 0.5, tx + s * 0.025, ty], s * 0.03, WD[1], { seed: sd + 1, den: 'full' });
        for (k = 0; k < 6; k++) { a = -Math.PI * (0.04 + k * 0.184); P.mark(g, tx + Math.cos(a) * s * 0.22, ty + Math.sin(a) * s * 0.1 + s * 0.04, s * (0.5 + 0.1 * hash(sd + k)), s * 0.075, a + (k < 3 ? 0.35 : -0.35), k < 3 ? V[1] : PIG.sap.c); }
        flat(g, WD[2], P.blobPts(tx, ty + s * 0.04, s * 0.045, s * 0.04, sd, 8, 0.2));
      };
      palm(dx + w * 0.2, h * 0.34, 80); palm(dx + w * 0.85, h * 0.3, 90);
      flat(g, WD[1], q(dx + w * 0.468, h * (R0 - 0.07), 2, h * 0.07)); flat(g, WD[1], q(dx + w * 0.51, h * (R0 - 0.07), 2, h * 0.07));       // the lifeguard's hut
      flat(g, PAPER, hq(dx + w * 0.46, h * (R0 - 0.15), w * 0.06, h * 0.085, 95)); flat(g, PIG.shade.c, q(dx + w * 0.505, h * (R0 - 0.15), w * 0.015, h * 0.085));
      flat(g, PAL.coral, hq(dx + w * 0.452, h * (R0 - 0.172), w * 0.076, h * 0.026, 96)); flat(g, PIG.coral.c, q(dx + w * 0.452, h * (R0 - 0.172), w * 0.076, 1.5));
    }, front: function (g, w, h) { walk(g, w, h, PIG.wood.c, PAL.umber); } },                                                                // a boardwalk

    harbor: { back: function (g, w, h) {
      var CO = tones('cobalt'), SH = tones('shade'), i, c, cx, cy;
      sky(g, w, h * HZ, SKY, AIR, PAL.lemonPale);
      for (i = 0; i < 7; i++) { var th = h * (0.16 + hash(i + 3) * 0.2); tower(g, w * (0.02 + i * 0.14 + (hash(i + 20) - 0.5) * 0.02), h * 0.445 - th, w * (0.09 + 0.02 * hash(i + 11)), h * 0.445, i % 2 ? [tint(CO[1], 0.3), CO[1], CO[2]] : [tint(SH[0], 0.3), SH[1], SH[2]], PIG.cerulean.c, i * 17 + 1, 3); }
      sea(g, w, h * 0.44, h * 0.61, PAL.skyDeep === undefined ? PAL.sky : mix(PAL.sky, PAL.skyDeep, 0.35), 21);
      var box6 = [PAL.coral, PAL.sky, PIG.viridian.c, PAL.mustard, PAL.grape, PAL.berry];
      flat(g, PAPER, hq(w * 0.385, h * 0.36, w * 0.1, h * 0.11, 30)); flat(g, PIG.shade.c, q(w * 0.46, h * 0.362, w * 0.025, h * 0.108)); for (i = 0; i < 3; i++) flat(g, CO[2], hq(w * (0.395 + i * 0.02), h * 0.38, w * 0.012, h * 0.03, 31 + i));   // the ship
      flat(g, PAL.coral, hq(w * 0.42, h * 0.31, w * 0.03, h * 0.05, 34)); flat(g, PAL.ink, q(w * 0.42, h * 0.31, w * 0.03, h * 0.012));
      for (c = 0; c < 12; c++) {
        cx = w * (0.07 + (c % 6) * 0.05); cy = h * (0.43 - Math.floor(c / 6) * 0.04);
        flat(g, box6[(c * 5 + 2) % 6], hq(cx, cy, w * 0.048, h * 0.038, 40 + c)); flat(g, shade(box6[(c * 5 + 2) % 6], 0.5), q(cx, cy + h * 0.03, w * 0.048, h * 0.008));
      }
      pt(g, [w * 0.04, h * 0.47, w * 0.52, h * 0.468, w * 0.5, h * 0.547, w * 0.06, h * 0.545], PAL.coral, 55, { tracks: 0.4, dir: 0, amp: 0.8, 'in': function (g) { shadeIn(g, [w * 0.03, h * 0.52, w * 0.53, h * 0.518, w * 0.53, h * 0.56, w * 0.03, h * 0.56], 0.55, 56); } });
      P.dry(g, [w * 0.045, h * 0.474, w * 0.5, h * 0.472], 1.6 * SC, PIG.coral.c, { seed: 57, den: 'dry' });
      var crane = function (x, sd) {
        var C = PAL.coral, D = PAL.coralDeep;
        P.dry(g, [x, h * 0.6, x + w * 0.02, h * 0.16], 4 * SC, C, { seed: sd, den: 'full' }); P.dry(g, [x + w * 0.02, h * 0.16, x + w * 0.04, h * 0.6], 4 * SC, D, { seed: sd + 1, den: 'full' });
        P.dry(g, [x - w * 0.06, h * 0.182, x + w * 0.16, h * 0.178], 4 * SC, C, { seed: sd + 2, den: 'full' });
        P.line(g, [x + w * 0.012, h * 0.38, x + w * 0.03, h * 0.38], D, 1.5, 1, sd + 3); P.line(g, [x + w * 0.02, h * 0.13, x + w * 0.1, h * 0.175], D, 1.3, 1, sd + 4); P.line(g, [x + w * 0.02, h * 0.13, x - w * 0.04, h * 0.175], D, 1.3, 1, sd + 5);
        P.line(g, [x + w * 0.12, h * 0.18, x + w * 0.121, h * 0.33], PAL.inkSoft, 1.2, 1, sd + 6);
        flat(g, PAPER, hq(x + w * 0.005, h * 0.19, w * 0.03, h * 0.04, sd)); flat(g, CO[2], hq(x + w * 0.02, h * 0.2, w * 0.012, h * 0.02, sd + 1)); flat(g, PAL.ink, hq(x + w * 0.112, h * 0.33, w * 0.016, h * 0.014, sd + 2));
      };
      crane(w * 0.6, 60); crane(w * 0.8, 70);
      verge(g, w, h, tones('stone')[1]); road(g, w, h, PIG.stone.c, ROAD, PAPER);
    }, side: function (g, w, h, dx) {
      for (var i = 0; i < 3; i++) { var x = dx + w * (0.1 + i * 0.33); flat(g, PAL.indigo, hq(x, h * (R0 - 0.04), w * 0.025, h * 0.04, 80 + i)); flat(g, PAL.mustard, q(x, h * (R0 - 0.04), w * 0.025, 2)); flat(g, PIG.shade.c, q(x, h * (R0 - 0.04) + 2, w * 0.006, h * 0.04 - 2)); }
      lamp(g, dx + w * 0.26, h * R0, h * 0.26, PAL.indigo); lamp(g, dx + w * 0.84, h * R0, h * 0.26, PAL.indigo);
    }, front: function (g, w, h) { walk(g, w, h, tones('stone')[1], PAL.pencilCool); for (var x = 0, i = 0; x < w; x += w / 20, i++) flat(g, i % 2 ? PAL.ink : PAL.mustard, q(x, h * (R1 + 0.022), w / 20 + 0.5, 3)); },
    live: function (ctx, w, h, t) {                                                                                                          // gulls wheel over the docks
      ctx.strokeStyle = PAPER; ctx.lineWidth = 1.6; ctx.beginPath();
      for (var i = 0; i < 3; i++) { var x = w * (0.2 + i * 0.3) + Math.sin(t * 0.5 + i * 2) * w * 0.06, y = h * (0.12 + i * 0.04) + Math.cos(t * 0.7 + i) * h * 0.02, f = Math.sin(t * 6 + i * 2) * 2.5; ctx.moveTo(x - 6, y - f); ctx.quadraticCurveTo(x - 3, y - 2, x, y); ctx.quadraticCurveTo(x + 3, y - 2, x + 6, y - f); }
      ctx.stroke();
    } },

    capitol: { back: function (g, w, h) {
      var ST = tones('stone'), cx = w * 0.56, bw = w * 0.56, x0 = cx - bw / 2, i, a, dome = [];
      sky(g, w, h * HZ, SKY, AIR, PAL.lemonPale);
      tree(g, w * 0.1, h * 0.6, h * 0.4, LF.fresh, 3, true); tree(g, w * 0.96, h * 0.6, h * 0.44, LF.deep, 4); tree(g, w * 0.2, h * 0.6, h * 0.26, LF.lime, 5);
      pt(g, q(cx - w * 0.12, h * 0.25, w * 0.24, h * 0.1, w * 0.004), ST[0], 20, { tracks: 0.3, dir: 1.57, 'in': function (g) { shadeIn(g, [cx + w * 0.07, h * 0.24, cx + w * 0.13, h * 0.24, cx + w * 0.13, h * 0.36, cx + w * 0.075, h * 0.36], 0.5, 21); } });   // the drum under the dome
      for (i = 0; i <= 12; i++) { a = Math.PI + i / 12 * Math.PI; dome.push(cx + Math.cos(a) * w * 0.1, h * 0.256 + Math.sin(a) * h * 0.14); }
      pt(g, dome, tones('cobalt')[0], 22, { tracks: 0.35, dir: 1.2, turn: 0.55, amp: 0.8 });
      flat(g, ST[0], hq(cx - w * 0.012, h * 0.085, w * 0.024, h * 0.035, 23)); flat(g, PAL.inkSoft, q(cx - 1, h * 0.03, 2, h * 0.06));           // lantern and flag pole
      pt(g, q(x0, h * 0.37, bw, h * 0.24, w * 0.003), mix(ST[1], ST[2], 0.3), 24, { tracks: 0.4, dir: 0 });                                                      // the porch behind the columns
      for (i = 0; i < 11; i++) { var px = x0 + bw * (0.035 + i * 0.09 + (hash(i + 5) - 0.5) * 0.008); flat(g, PAPER, hq(px, h * 0.385, bw * 0.04, h * 0.2, 30 + i)); flat(g, PIG.shade.c, q(px + bw * 0.027, h * 0.387, bw * 0.013, h * 0.198)); }
      pt(g, q(x0 - 2, h * 0.345, bw + 4, h * 0.042), tint(ST[0], 0.5), 42, { tracks: 0.2, dir: 0, amp: 0.7 }); shadeIn(g, [x0, h * 0.387, x0 + bw, h * 0.387, x0 + bw, h * 0.4, x0, h * 0.398], 0.5, 43);
      pt(g, [cx - w * 0.13, h * 0.348, cx + w * 0.004, h * 0.29, cx + w * 0.13, h * 0.348], tint(ST[0], 0.5), 44, { tracks: 0.2, amp: 0.7, 'in': function (g) { shadeIn(g, [cx, h * 0.28, cx + w * 0.14, h * 0.35, cx, h * 0.35], 0.4, 45); } });
      for (i = 0; i < 3; i++) flat(g, i % 2 ? ST[1] : tint(ST[0], 0.5), hq(cx - w * 0.15 - i * 7, h * (0.575 + i * 0.009), w * 0.3 + i * 14, h * 0.011, 46 + i));    // steps
      verge(g, w, h, GRASS); road(g, w, h, PIG.stone.c, ROAD, PAPER);
    }, side: function (g, w, h, dx) {
      var V = tones('viridian');
      for (var i = 0; i < 3; i++) { var x = dx + w * (0.15 + i * 0.33); pt(g, [x, h * (R0 - 0.14), x + w * 0.026, h * R0, x - w * 0.026, h * R0], V[1], 50 + i, { rag: 2, tracks: 0.3, dir: 1.3, amp: 0.6 }); flat(g, V[0], [x, h * (R0 - 0.13), x - w * 0.022, h * R0 - 1, x - w * 0.006, h * R0 - 1]); }
      lamp(g, dx + w * 0.27, h * R0, h * 0.26, PAL.indigo); lamp(g, dx + w * 0.84, h * R0, h * 0.26, PAL.indigo);
    }, front: function (g, w, h) { walk(g, w, h, PIG.stone.c, PAL.pencil); },
    live: function (ctx, w, h, t) {                                                                                                          // the flag flies
      var x = w * 0.56 + 1, y = h * 0.032, fw = w * 0.04, fh = h * 0.034, i, s;
      for (i = 0; i < 2; i++) {
        ctx.fillStyle = i ? PAPER : PAL.coral; ctx.beginPath(); ctx.moveTo(x, y + (i ? fh * 0.36 : 0));
        for (s = 0; s <= 4; s++) ctx.lineTo(x + fw * s / 4, y + (i ? fh * 0.36 : 0) + Math.sin(t * 5 - s * 1.3) * 1.3 * s / 4);
        for (s = 4; s >= 0; s--) ctx.lineTo(x + fw * s / 4, y + (i ? fh * 0.64 : fh) + Math.sin(t * 5 - s * 1.3) * 1.3 * s / 4);
        ctx.closePath(); ctx.fill();
      }
    } },

    bloom: { back: function (g, w, h) {
      sky(g, w, h * HZ, SKY, AIR, PAL.lemonPale); hills(g, w, h * 0.55, h * 0.06, w * 0.6, 5, FAR, h * HZ + 2, FARLIT);
      tent(g, w * 0.6, h * HZ, h * 0.17, PAL.grape, PAPER, 20); tent(g, w * 0.14, h * HZ, h * 0.21, PAL.coral, PAPER, 50); tent(g, w * 0.3, h * HZ, h * 0.27, PAL.sky, PAL.mustard, 80);
      P.line(g, [0, h * 0.3, w * 0.25, h * 0.375, w * 0.5, h * 0.3], PAL.inkSoft, 1.2, 0.9, 110);
      for (var f = 0; f < 9; f++) { var fx = w * (0.03 + f * 0.052), fy = h * 0.3 + Math.sin(f / 9 * Math.PI) * h * 0.05; flat(g, [PAL.coral, PAL.mustard, PAL.leaf, PAL.sky][f % 4], [fx, fy, fx + h * 0.04, fy + (hash(f) - 0.5) * 2, fx + h * 0.02, fy + h * 0.045]); }
      var cx = w * 0.82, r = h * 0.22;                                                                                                       // the wheel's legs (the wheel itself turns, below)
      P.dry(g, [cx - r * 0.5, h * 0.6, cx, h * 0.3], 3.5 * SC, PAPER, { seed: 111, den: 'full' }); P.dry(g, [cx, h * 0.3, cx + r * 0.5, h * 0.6], 3.5 * SC, PIG.shade.c, { seed: 112, den: 'full' });
      verge(g, w, h, GRASS); road(g, w, h, mix(PIG.ochre.c, PIG.stone.c, 0.5), mix(PIG.wood.c, PIG.ochre.c, 0.5), null);
    }, side: function (g, w, h, dx) {
      for (var i = 0; i < 3; i++) { var x = dx + w * (0.12 + i * 0.33); flat(g, PAPER, q(x, h * (R0 - 0.2), 2, h * 0.2)); flat(g, [PAL.berry, PAL.mustard, PAL.sky][i], [x + 2, h * (R0 - 0.2), x + 2 + h * 0.07, h * (R0 - 0.18), x + 2, h * (R0 - 0.16)]); }
      for (var b = 0; b < 3; b++) { var bx = dx + w * (0.5 + b * 0.03), c = [PAL.coral, PAL.grape, PAL.leaf][b]; P.line(g, [bx, h * (R0 - 0.02), bx + 2, h * (R0 - 0.16)], PAL.inkSoft, 1, 0.7, 120 + b); flat(g, c, P.blobPts(bx + 2, h * (R0 - 0.19 - 0.012 * b), h * 0.028, h * 0.034, 123 + b, 10, 0.08)); flat(g, tint(c, 0.6), P.blobPts(bx + 2 - h * 0.01, h * (R0 - 0.2 - 0.012 * b), h * 0.008, h * 0.011, b, 7, 0.1)); }
    }, front: function (g, w, h) {                                                                                                           // trodden grass with daisies
      var y = h * (R1 + 0.022), i, x, yy;
      pt(g, [-6, y, w + 6, y, w + 6, h + 6, -6, h + 6], GRASS, 14, { ragPx: 0, amp: 0, tracks: 0.6, dir: 0 }); flat(g, tint(GRASS, 0.4), q(-6, y, w + 12, 1.4));
      for (i = 0; i < 16; i++) { x = (hash(i + 80) * 0.92 + 0.04) * w; yy = y + 4 + hash(i + 81) * (h - y - 8); if (i % 3) P.mark(g, x, yy, 6, 1, -1.2 + hash(i) * 0.6, PIG.viridian.c); else { flat(g, PAPER, P.blobPts(x, yy, 2.2, 2, i, 7, 0.25)); flat(g, PAL.mustard, P.blobPts(x, yy, 0.9, 0.8, i, 6, 0.1)); } }
    },
    live: function (ctx, w, h, t) {                                                                // the Ferris wheel turns
      var cx = w * 0.82, cy = h * 0.3, r = h * 0.22, i, a, C = [PAL.coral, PAL.mustard, PAL.leaf, PAL.sky];
      ctx.strokeStyle = PAPER; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, TAU); for (i = 0; i < 8; i++) { a = t * 0.4 + i * TAU / 8; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.stroke();
      for (i = 0; i < 8; i++) { a = t * 0.4 + i * TAU / 8; ctx.fillStyle = C[i % 4]; ctx.fillRect(cx + Math.cos(a) * r - r * 0.13, cy + Math.sin(a) * r, r * 0.26, r * 0.2); ctx.fillStyle = shade(C[i % 4], 0.5); ctx.fillRect(cx + Math.cos(a) * r + r * 0.05, cy + Math.sin(a) * r, r * 0.08, r * 0.2); }
      ctx.fillStyle = PAL.berry; ctx.beginPath(); ctx.arc(cx, cy, r * 0.11, 0, TAU); ctx.fill();
    } },

    neon: { night: 0.85, back: function (g, w, h) {
      var NV = mix(PAL.night, PAL.royal, 0.35), lit = function (r) { return r < 0.5 ? null : r < 0.8 ? PAL.warmLight : r < 0.92 ? PIG.cerulean.c : PAL.berry; }, i, x, th, k;
      fill(g, mix(PAL.royal, PAL.coral, 0.45), 0, 0, w, h * HZ + 2);                                                                            // the last of the sunset low down, violet night above it
      P.wet(g, -w * 0.1, -h * 0.06, w * 1.2, h * 0.5, PAL.indigo, 0.75, 18, 3, true); P.wet(g, -w * 0.1, -h * 0.06, w * 1.2, h * 0.3, PAL.indigo, 0.6, 10, 8, true);
      for (i = 0; i < 30; i++) P.mark(g, hash(i + 90) * w, hash(i + 91) * h * 0.3, 1.6 + hash(i) * 1.2, 0.7, hash(i + 5) * 3, PAL.goldPale);
      P.dab(g, PIG.shade.c, w * 0.13, h * 0.13, h * 0.16, h * 0.16, 0.4); flat(g, PAL.goldPale, P.blobPts(w * 0.13, h * 0.13, h * 0.05, h * 0.05, 4, 14, 0.04)); flat(g, PIG.shade.c, P.blobPts(w * 0.142, h * 0.118, h * 0.012, h * 0.011, 5, 8, 0.15));   // the moon
      for (i = 0; i < 12; i++) {
        x = w * (i / 12) - 4; th = h * (0.16 + hash(i + 7) * 0.26);
        tower(g, x, h * HZ - th, w * 0.085, h * HZ + 1, i % 2 ? [PAL.night, PAL.night, PAL.night] : [NV, PAL.night, PAL.night], lit, i * 13, 3);
        if (i % 3 === 1) { flat(g, NV, q(x + w * 0.04, h * HZ - th - h * 0.05, 1.5, h * 0.05)); P.dab(g, PAL.coral, x + w * 0.04 + 0.7, h * HZ - th - h * 0.05, 5, 5, 0.9); }   // masts with beacons
      }
      pt(g, [-6, h * HZ, w + 6, h * HZ, w + 6, h * R1 + 2, -6, h * R1 + 2], mix(PAL.night, PAL.royal, 0.2), 9, { rag: 1, tracks: 0.8, dir: 0, amp: 0.5 });
      var cols = [PAL.berry, PIG.cerulean.c, PAL.warmLight];                                                                                   // a wet street: the signs lie down it in dry strokes
      for (k = 0; k < 9; k++) { x = hash(k + 70) * w; P.dry(g, [x, h * (R0 + 0.02), x + 1, h * (R1 - 0.02)], w * 0.008, cols[k % 3], { seed: 70 + k, den: 'dry', a: 0.6 }); }
      for (x = 0; x < w; x += w / 8) P.dry(g, [x + w * 0.02, h * (R0 + R1) / 2, x + w * 0.08, h * (R0 + R1) / 2], 3 * SC, PIG.cerulean.c, { seed: 12 + (x | 0), den: 'full' });
      flat(g, mix(PAL.royal, PAL.asphalt, 0.3), q(-6, h * R1, w + 12, h * 0.024)); flat(g, PIG.cerulean.c, q(-6, h * R1, w + 12, 1.2));
    }, side: function (g, w, h, dx) {
      P.dab(g, PAL.berry, dx + w * 0.2 + h * 0.045, h * R0 - h * 0.3, h * 0.1, h * 0.1, 0.55); P.dab(g, PIG.cerulean.c, dx + w * 0.7 + h * 0.045, h * R0 - h * 0.3, h * 0.1, h * 0.1, 0.55);
      lamp(g, dx + w * 0.2, h * R0, h * 0.29, PAL.night, PAL.berry); lamp(g, dx + w * 0.7, h * R0, h * 0.29, PAL.night, PIG.cerulean.c);
    }, front: function (g, w, h) { walk(g, w, h, mix(PAL.night, PAL.royal, 0.45), PIG.cobalt.d); },
    live: function (ctx, w, h, t) {                                                                // neon signs: one buzzes, a row of arrows chases
      var on = Math.sin(t * 9) > -0.7 || Math.sin(t * 1.3) > 0, i, a, ga = ctx.globalAlpha;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = on ? PAL.berry : PAL.plum;
      K.rr(ctx, w * 0.09, h * 0.25, w * 0.1, h * 0.08, 4); ctx.stroke();
      ctx.strokeStyle = on ? PAL.lemon : PAL.goldDeep; ctx.beginPath(); ctx.ellipse(w * 0.14, h * 0.29, w * 0.022, h * 0.022, 0, 0, TAU); ctx.moveTo(w * 0.114, h * 0.29); ctx.lineTo(w * 0.166, h * 0.29); ctx.stroke();   // a lemon in lights
      ctx.strokeStyle = PIG.cerulean.c; ctx.beginPath(); ctx.arc(w * 0.64, h * 0.17, h * 0.04, 0, TAU); ctx.stroke();
      for (i = 0; i < 3; i++) {
        a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 5 - i * 1.1)); ctx.globalAlpha = ga * a; ctx.strokeStyle = PAL.lemon;
        ctx.beginPath(); ctx.moveTo(w * (0.8 + i * 0.03), h * 0.25); ctx.lineTo(w * (0.815 + i * 0.03), h * 0.28); ctx.lineTo(w * (0.8 + i * 0.03), h * 0.31); ctx.stroke();
      }
      ctx.globalAlpha = ga;
      if (on) P.dab(ctx, PAL.berry, w * 0.14, h * 0.29, h * 0.12, h * 0.1, 0.35);
      P.dab(ctx, PIG.cerulean.c, w * 0.64, h * 0.17, h * 0.09, h * 0.09, 0.3); P.dab(ctx, PAL.warmLight, w * 0.83, h * 0.28, h * 0.09, h * 0.08, 0.25);
    } }
  };

  /* ------------------------------------------------------------------ the map's place cards
     Each place as a small square postcard, 100 units a side, its name brushed across the foot over a swash of pale lemon. */
  function wheel(g, cx, cy, r, base, seed) {
    var ring = [], i, a, C = [PAL.coral, PAL.mustard, PAL.leaf, PAL.sky, PAL.berry, PAL.grape];
    P.dry(g, [cx - r * 0.55, base, cx, cy], 2.2, PAPER, { seed: seed, den: 'full' }); P.dry(g, [cx, cy, cx + r * 0.55, base], 2.2, PIG.shade.c, { seed: seed + 1, den: 'full' });
    for (i = 0; i <= 22; i++) { a = i / 22 * TAU + 0.2; ring.push(cx + Math.cos(a) * r * (1 + (hash(seed + i % 22) - 0.5) * 0.04), cy + Math.sin(a) * r * (1 + (hash(seed + 30 + i % 22) - 0.5) * 0.04)); }
    for (i = 0; i < 8; i++) { a = 0.3 + i * TAU / 8; P.line(g, [cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r], PAL.plum, 1, 0.9, seed + 40 + i); }
    P.dry(g, ring, 2, PAL.coral, { seed: seed + 2, den: 'full' });
    for (i = 0; i < 8; i++) { a = 0.3 + i * TAU / 8; flat(g, C[i % 6], hq(cx + Math.cos(a) * r - r * 0.13, cy + Math.sin(a) * r, r * 0.26, r * 0.2, seed + 50 + i)); flat(g, shade(C[i % 6], 0.5), q(cx + Math.cos(a) * r + r * 0.05, cy + Math.sin(a) * r, r * 0.08, r * 0.2)); }
    flat(g, PAL.berry, P.blobPts(cx, cy, r * 0.12, r * 0.12, seed, 9, 0.1));
  }
  var PLACE = {
    street: { name: 'MAPLE ST', paint: function (g) {
      sky(g, 100, 66, SKY, AIR, PAL.lemonPale, 0.14, 0.2); hills(g, 100, 60, 8, 80, 1, FAR, 68, FARLIT);
      tree(g, 82, 66, 66, LF.fresh, 11, true);
      house(g, 10, 36, 52, 66, 'cream', 'sienna', PIG.rose.d, 3);
      pt(g, [-4, 65, 104, 64, 104, 80, -4, 80], GRASS, 5, { rag: 2, tracks: 0.7, dir: 0, under: PIG.ochre.c });
      canopy(g, 70, 62, 5, LF.hedge, 6); fence(g, -2, 104, 72, 8);
      pt(g, [-4, 77, 104, 76, 104, 104, -4, 104], PIG.stone.c, 7, { rag: 1, tracks: 0.5, dir: 0 }); P.line(g, [30, 77, 26, 102], PAL.pencil, 1, 0.5, 8); P.line(g, [72, 77, 76, 102], PAL.pencil, 1, 0.5, 9);
    } },
    park: { name: 'PARK', paint: function (g) {
      var i;
      sky(g, 100, 60, SKY, AIR, PAL.lemonPale, 0.84, 0.2); hills(g, 100, 56, 12, 90, 2, FAR, 62, FARLIT); hills(g, 100, 60, 6, 50, 4, FAR2, 64);
      pt(g, [-4, 59, 104, 58, 104, 104, -4, 104], GRASS, 5, { rag: 2, tracks: 0.7, dir: 0, under: PIG.ochre.c });
      P.scum(g, [40, 62, 100, 60, 100, 68, 46, 70], tint(GRASS, 0.35), { seed: 6, den: 'dry', dir: 0 });
      canopy(g, 86, 57, 5, LF.deep, 7); canopy(g, 60, 57, 3.6, LF.fresh, 8);
      pt(g, P.blobPts(68, 72, 29, 7.5, 9, 14, 0.12), PIG.cobalt.c, 9, { rag: 1, tracks: 0.3, dir: 0, soft: true, amp: 0.6, under: PIG.viridian.c, 'in': function (g) {   // the pond
        P.scum(g, [40, 74, 96, 73, 96, 82, 40, 82], tones('cobalt')[1], { seed: 10, den: 'dry', dir: 0 });
        for (i = 0; i < 4; i++) P.dry(g, [52 + i * 9, 69 + (i % 2) * 2.4, 58 + i * 9, 68.5 + (i % 2) * 2.4], 1, PAPER, { seed: 11 + i, den: 'dry' });
      } });
      tree(g, 27, 84, 82, LF.pink, 5, true);                                                       // the blossom tree
      for (i = 0; i < 12; i++) P.mark(g, 6 + hash(i + 20) * 50, 80 + hash(i + 21) * 6, 2.2, 0.7, hash(i) * 3, i % 3 ? PIG.rose.c : PAPER);
    } },
    beach: { name: 'BEACH', paint: function (g) {
      var WD = tones('wood'), i;
      sky(g, 100, 50, SKY, AIR, PAL.lemonPale, 0.16, 0.26);
      sea(g, 100, 44, 64, PAL.sky, 3);
      pt(g, [62, 50, 72, 42, 84, 39, 104, 38, 104, 52, 60, 52], PIG.viridian.c, 4, { rag: 2, tracks: 0.5, dir: 0.2, under: PIG.ochre.c });   // the headland
      pt(g, [81.5, 13, 89.5, 13, 92, 41, 79, 41], PAPER, 5, { rag: 1, tracks: 0.15, dir: 1.57, amp: 0.5, 'in': function (g) {             // the lighthouse
        flat(g, PAL.coral, [78, 20, 94, 19.4, 94, 26, 78, 26.6]); flat(g, PAL.coral, [78, 32, 94, 31.4, 94, 37.6, 78, 38]);
        shadeIn(g, [87.5, 10, 95, 10, 95, 44, 88.4, 44], 0.5, 6);
      } });
      flat(g, PAL.indigo, hq(80, 11, 11, 2.2, 7)); flat(g, PAL.warmLight, hq(82.6, 6, 5.8, 5.2, 8)); flat(g, PAL.coralDeep, [81.4, 6.4, 85.5, 1.6, 89.6, 6.2]);
      pt(g, [-4, 61, 104, 59, 104, 86, -4, 86], PIG.ochre.c, 9, { rag: 1, tracks: 0.5, dir: 0, under: PAPER });
      P.dry(g, [0, 62.5, 50, 61, 100, 60.6], 1.5, PAPER, { seed: 10, den: 'dry' });
      P.cast(g, P.blobPts(30, 76, 9, 1.6, 2, 8, 0.2), 0.5, { seed: 11, rag: 1.5, mul: true }); brolly(g, 26, 76, 9, PAL.coral, 12);
      pt(g, [-4, 81, 104, 80, 104, 104, -4, 104], WD[0], 15, { rag: 1, tracks: 0.6, dir: 0, 'in': function (g) {                             // the boardwalk
        for (i = 0; i < 9; i++) P.line(g, [4 + i * 12, 80, 2 + i * 12.6, 104], WD[2], 1.1, 0.7, 16 + i);
        shadeIn(g, [-4, 79, 104, 79, 104, 82.6, -4, 83], 0.5, 26);
      } });
      for (i = 0; i < 3; i++) { flat(g, WD[1], hq(8 + i * 40, 70, 2.6, 12, 27 + i)); flat(g, WD[1], hq(6 + i * 40, 71, 42, 1.6, 30 + i)); }
    } },
    downtown: { name: 'DOWNTOWN', paint: function (g) {
      var SH = tones('shade'), BR = [PIG.sienna.c, mix(PIG.sienna.c, PIG.sienna.d, 0.5), PIG.sienna.d], RD = [mix(PAL.coral, PIG.sienna.c, 0.5), mix(PAL.coralDeep, PIG.sienna.d, 0.5), PIG.sienna.d];
      sky(g, 100, 50, SKY, AIR, PAL.lemonPale, 0.12, 0.2);
      tower(g, 40, 6, 20, 60, [tint(SH[0], 0.35), SH[0], SH[1]], PIG.cerulean.c, 3, 3); tower(g, 78, 14, 18, 60, [tint(SH[0], 0.2), SH[0], SH[1]], PIG.cerulean.c, 9, 2);
      shop(g, 1, 30, 34, 80, BR, PAL.coral, 20, true); shop(g, 67, 34, 33, 80, tones('ochre'), PIG.viridian.c, 60, true); shop(g, 35, 24, 32, 80, RD, PAL.mustard, 40, true);
      pt(g, [-4, 79, 104, 78, 104, 104, -4, 104], PIG.stone.c, 7, { rag: 1, tracks: 0.5, dir: 0, 'in': function (g) { shadeIn(g, [-4, 77, 104, 77, 104, 81, -4, 81.6], 0.5, 8); } });
      P.line(g, [22, 79, 17, 102], PAL.pencil, 1, 0.5, 9); P.line(g, [54, 79, 55, 102], PAL.pencil, 1, 0.5, 10); P.line(g, [84, 79, 90, 102], PAL.pencil, 1, 0.5, 11);
    } },
    carnival: { name: 'CARNIVAL', paint: function (g) {
      sky(g, 100, 64, SKY, AIR, PAL.lemonPale, 0.12, 0.18); hills(g, 100, 60, 7, 70, 5, FAR, 66, FARLIT);
      wheel(g, 68, 33, 24, 64, 3);
      tent(g, 46, 64, 17, PAL.grape, PAPER, 20);
      pt(g, [-4, 63, 104, 62, 104, 104, -4, 104], GRASS, 5, { rag: 2, tracks: 0.7, dir: 0, under: PIG.ochre.c });
      pt(g, P.blobPts(54, 80, 34, 6, 6, 12, 0.2), mix(PIG.ochre.c, PIG.wood.c, 0.25), 6, { rag: 2, tracks: 0.6, dir: 0, soft: true });           // the trodden path
      tent(g, 22, 68, 30, PAL.coral, PAPER, 50);
      P.line(g, [22, 31, 44, 42, 66, 33], PAL.inkSoft, 0.9, 0.9, 80);
      for (var f = 0; f < 6; f++) flat(g, [PAL.mustard, PAL.sky, PAL.berry, PAL.leaf][f % 4], [27 + f * 6.4, 33.6 + Math.sin((f + 0.7) / 6.6 * Math.PI) * 7.6, 30.6 + f * 6.4, 34 + Math.sin((f + 1.2) / 6.6 * Math.PI) * 7.6, 28.6 + f * 6.4, 39 + Math.sin((f + 0.9) / 6.6 * Math.PI) * 7.6]);
    } }
  };
  /** a square painted card of a place, px device pixels a side (a new canvas each call: keep it) */
  function placeCard(id, px) {
    var C = PLACE[id] || PLACE.street, c = document.createElement('canvas'), g, k, sz, tw, dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    px = Math.max(16, Math.round(px || 184)); c.width = c.height = px; k = px / 100;
    g = c.getContext('2d'); g.scale(k, k); g.lineJoin = 'round'; g.lineCap = 'round';
    SC = 0.6; P.begin(g, k, 0, dpr);
    try {
      C.paint(g);
      sz = Math.min(15, 80 / P.textW(C.name, 1)); tw = P.textW(C.name, sz);
      P.dry(g, [47 - tw / 2, 91.5, 50, 89.6, 54 + tw / 2, 92], sz * 1.25, PAL.lemonPale, { seed: 2, den: 'full' });
      P.text(g, C.name, 50, 96, { size: sz, fill: PAL.ink, block: 0, seed: 4, align: 'center' });
      P.tooth(g, 0.3, true);
    } catch (e) { if (window.console) console.error('[SS.Vehicles] place card failed', id, e); }
    P.end();
    return c;
  }
  /* the map screen draws an icon in a .map-art box; the cards go behind it as a background, one a tick so no frame is long */
  function placeStyle() {
    var ids = ['street', 'park', 'beach', 'downtown', 'carnival'], el = document.createElement('style'), i = 0;
    document.head.appendChild(el);
    (function next() {
      var id = ids[i++];
      if (!id) return;
      try { el.appendChild(document.createTextNode('.map-art--' + id + '{background:url(' + placeCard(id, 184).toDataURL('image/png') + ') center/cover no-repeat}.map-art--' + id + '>.ico{display:none}')); } catch (e) { if (window.console) console.error('[SS.Vehicles] place style failed', id, e); }
      setTimeout(next, 60);
    })();
  }
  if (document.readyState === 'complete') setTimeout(placeStyle, 300); else window.addEventListener('load', function () { setTimeout(placeStyle, 300); });

  /** a cloud: paper with a violet belly, painted once in two shapes and laid where it drifts */
  function cloudSheet(n, col, under, dpr) {
    return sheet('cloud' + n + col + under + '@' + dpr.toFixed(2), 120, 60, dpr, function (g) {
      pt(g, P.blobPts(60 + n * 4, 38.5, 40, 5, 3 + n, 12, 0.2), under, 3 + n, { rag: 2, tracks: 0.15, dir: 0, soft: true, amp: 1.6 });
      pt(g, [14, 36, 22, 26, 36 + n * 6, 22, 44 + n * 4, 10 + n * 4, 62, 8, 74 - n * 6, 16, 88, 20 + n * 4, 104, 30, 108, 37], col, 5 + n, { rag: 2, tracks: 0.1, dir: 0, soft: true, amp: 1.8 });
    });
  }
  /** the town's name on a kraft tag, brushed */
  function tagSheet(id, dpr) {
    var c = DATA.byId(DATA.cities || [], id), name = String((c && c.name) || 'Home').toUpperCase(), tw = P.textW(name, 12), W = Math.ceil(tw + 22);
    var s = sheet('tag' + id + '@' + dpr.toFixed(2), W, 26, dpr, function (g) {
      flat(g, PAL.plum, [4.5, 6, W - 1.5, 5, W - 0.5, 24, 5.5, 25]); flat(g, PAL.kraft, [3, 4, W - 3, 3, W - 2, 22, 4, 23]);
      P.text(g, name, W / 2, 17.6, { size: 12, fill: PAL.ink, block: 0, seed: id.length, align: 'center' });
    });
    s._w = W;
    return s;
  }
  var SHIRTS = [PAL.coral, PAL.sky, PAL.leaf, PAL.grape, '#ff9f43', PAL.berry, '#2fb7a8'], SKINS = ['#ffe0c2', '#f2c29b', '#d29a6a', '#b07a4f', '#8f5d3b'];
  var HAIRS = ['#2b2118', '#5a3a22', '#a8572e', '#e8c15a', ART.ink], PANTS = ['#2f3a6b', '#3d4a5c', '#6b4a3a', '#5b7fd1'];
  var cust = {}, CUST_O = { kind: 'parent', mood: 1, phase: null, breath: 0, armUp: 0, drink: null };
  function custLook(n) {
    var k = n % 16, f = cust[k], h = function (i) { return hash(k * 53 + i); };
    if (f) return f;
    return (cust[k] = { skin: SKINS[Math.floor(h(1) * 5)], hair: HAIRS[Math.floor(h(2) * 5)], shirt: SHIRTS[Math.floor(h(3) * 7)], pants: PANTS[Math.floor(h(4) * 4)],
      s: h(5) < 0.25 ? 0.68 : 0.88 + h(6) * 0.14, kind: h(5) < 0.25 ? 'kid' : 'parent', blush: h(7) < 0.5,
      hat: h(5) < 0.25 ? 'cap' : null, hatCol: '#7a5cff', bag: h(5) < 0.25 ? 'backpack' : null, prop: '#7a5cff' });   // kids keep their caps and backpacks
  }
  /** what the truck is doing in that city, from the state when the caller does not say */
  function autoStatus(id) {
    var st = SS.state, T = st && st.truck, R = T && T.route, c = DATA.byId(DATA.cities || [], id), busy = !!(c && c.traffic > 0);
    if (R && R.to === id) return 'travelling';
    if (T && T.at === id && !R) return T.open && busy ? 'trading' : 'parked';
    return busy ? 'trading' : 'parked';
  }
  function weatherArt(ctx, w, h, type, t, red) {
    var i, x, y, u;
    if (type === 'rainy' || type === 'storm') {
      fill(ctx, type === 'storm' ? 'rgba(46,42,94,.38)' : 'rgba(77,71,144,.22)', 0, 0, w, h);
      ctx.strokeStyle = 'rgba(214,236,242,.7)'; ctx.lineWidth = 1.4; ctx.beginPath();
      for (i = 0; i < 46; i++) { u = red ? hash(i + 3) : (hash(i + 3) + t * (1.4 + hash(i) * 0.6)) % 1; x = hash(i + 1) * (w + 40) - u * 30; y = u * (h + 20) - 20; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); }
      ctx.stroke();
      if (type === 'storm' && !red && t % 5 < 0.12) fill(ctx, 'rgba(251,244,230,.3)', 0, 0, w, h);
    } else if (type === 'heatwave') {
      fill(ctx, 'rgba(240,210,140,.16)', 0, 0, w, h);
      ctx.strokeStyle = 'rgba(251,244,230,.22)'; ctx.lineWidth = 2; ctx.beginPath();
      for (i = 0; i < 5; i++) { y = h * (0.5 + ((i * 0.07 + (red ? 0 : t * 0.05)) % 0.3)); for (x = 0; x <= w; x += 8) ctx[x ? 'lineTo' : 'moveTo'](x, y + Math.sin(x * 0.08 + t * 3 + i) * 2); }
      ctx.stroke();
    } else if (type === 'cloudy') fill(ctx, 'rgba(136,118,176,.18)', 0, 0, w, h);
  }
  var POST_ENV = { dayT: 0.5, weather: { wet: 0 } };
  function drawPostcard(ctx, w, h, cityId, t, look, opts) {
    opts = opts || {};
    if (!(w > 0 && h > 0)) return;
    var id = CITY[cityId] ? cityId : 'home', C = CITY[id], red = opts.reduced != null ? !!opts.reduced : SS.reduced();
    var tt = red ? 0 : (t || 0), status = opts.status || autoStatus(cityId), travel = status === 'travelling', trade = status === 'trading';
    var m = ctx.getTransform ? ctx.getTransform() : null, dpr = m ? Math.max(1, Math.min(3, Math.hypot(m.a, m.b))) : 1, key = id + '|' + Math.round(w) + 'x' + Math.round(h) + '@' + dpr.toFixed(2);
    var back = sheet(key + 'b', w, h, dpr, C.back, true), side = sheet(key + 's', w, h, dpr, function (g) { tiled(w, function (dx) { C.side(g, w, h, dx); }); });
    var front = sheet(key + 'f', w, h, dpr, C.front), tag = tagSheet(id, dpr), cl, cs;
    var k = Math.min(w * 0.5 / 380, h * 0.6 / 290), speed = w * 0.55, wx = opts.weather && opts.weather.type, grey = wx === 'cloudy' || wx === 'rainy' || wx === 'storm', i, x;
    var env = POST_ENV; env.dayT = C.night ? 1.3 : 0.5; env.weather.wet = wx === 'storm' ? 1 : wx === 'rainy' ? 0.7 : 0;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    ctx.drawImage(back, 0, 0, w, h);
    if (!C.night) for (i = 0; i < (grey ? 4 : 2); i++) {                                            // clouds drift over
      x = ((hash(i + 20 + id.length * 7) * (w + h * 0.5) + tt * (4 + i * 2.5)) % (w + h * 0.5)) - h * 0.25;
      cl = cloudSheet(i % 2, grey ? PIG.stone.c : C.cloud || PAPER, grey ? tones('shade')[1] : C.under || PIG.shade.c, dpr); cs = h * (0.062 + (i % 2) * 0.018);
      ctx.drawImage(cl, x - cs * 1.5, h * (0.09 + (i % 2) * 0.1 + (i > 1 ? 0.04 : 0)) - cs * 0.9, cs * 3, cs * 1.5);
    }
    if (grey && !C.night) { cs = h * 0.1; ctx.drawImage(cloudSheet(0, PIG.stone.c, tones('shade')[1], dpr), w * (C.sun ? C.sun[0] : 0.12) + h * 0.02 - cs * 1.5, h * (C.sun ? C.sun[1] : 0.14) + h * 0.03 - cs * 0.9, cs * 3, cs * 1.5); }   // and a bank of it sits over the sun
    if (C.live) C.live(ctx, w, h, tt);
    var so = travel ? (tt * speed * 0.6) % w : 0, fo = travel ? (tt * speed) % w : 0;
    ctx.drawImage(side, -so, 0, w, h); if (so) ctx.drawImage(side, w - so, 0, w, h);
    if (travel) {                                                                                  // road markings rush past
      ctx.fillStyle = 'rgba(251,244,230,.55)';
      for (i = -1; i < 7; i++) ctx.fillRect(((i * w / 6 - fo) % (w + w / 6) + w + w / 6) % (w + w / 6) - w / 6, h * (R1 - 0.03), w / 14, 2.5);
    }
    // the truck
    var tx = travel ? w * 0.5 : w * 0.56, ty = h * TRUCK_AT;
    ctx.save(); ctx.translate(tx, ty); ctx.scale(k, k);
    drawTruck(ctx, look, { open: trade ? 1 : 0, driving: travel ? 1 : 0, wheel: travel ? tt * speed / (WHEEL_R * k) : 0, night: C.night || 0, wet: env.weather.wet, t: tt, reduced: red,
      driver: travel, vendor: trade, pitch: travel ? -0.006 + Math.sin(tt * 2.3) * 0.005 : 0, env: env });
    ctx.restore();
    ctx.drawImage(front, -fo, h * 0.004, w, h); if (fo) ctx.drawImage(front, w - fo, h * 0.004, w, h);
    if (trade) {                                                                                   // a little line at the window; every 4 s someone leaves with a cup
      var PD = 4, n = Math.floor(tt / PD), f = (tt % PD) / PD, step = f > 0.7 ? SS.smooth((f - 0.7) / 0.3) : 0, ck = k * 1.1, qx = tx - 30 * k, O = CUST_O;
      for (i = 3; i >= 0; i--) {
        var slot = i - step, leaving = i === 0 && step > 0, walking = step > 0 && !red, cu = custLook(n + i);
        x = qx - slot * 46 * ck;
        if (leaving) x = qx + step * 120 * ck;
        if (i === 3) x = qx - (3 - step) * 46 * ck - (1 - step) * 60 * ck;
        ctx.save(); ctx.translate(x, h * FEET); ctx.scale(ck, ck);
        ART.shadow(ctx, 0, 1, 40, env);
        O.kind = cu.kind; O.phase = walking ? tt * 9 + i : null; O.breath = tt * 2 + i * 1.7; O.armUp = i === 0 && !leaving && f > 0.3 ? 0.8 * SS.smooth((f - 0.3) / 0.12) : 0; O.drink = leaving ? '#ffe14d' : null;
        person(ctx, cu, O);
        ctx.restore();
      }
    }
    if (wx) weatherArt(ctx, w, h, wx, tt, red);
    i = Math.min(1, w / 420); ctx.drawImage(tag, w - (tag._w + 6) * i, 6 * i, tag._w * i, 26 * i);       // the name tag, top right (the page's own chip sits top left)
    ctx.restore();
  }

  SS.Vehicles.drawPostcard = drawPostcard;
  SS.Vehicles.placeCard = placeCard;
})();
