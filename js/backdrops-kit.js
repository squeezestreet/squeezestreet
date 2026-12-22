/* Squeeze Street — backdrops-kit.js: the painters the five places share (drawing kit, trees and plants, fence, windows,
 * cars, a cyclist, birds, smoke, street lamps, flags, light beams). It loads after js/backdrops.js and before the js/loc-*.js files.
 *
 * The look is "Gouache in Lemon Light" (art bible): flat opaque shapes, no outline, the sun from the upper left, one violet
 * shade. Foliage, wood and car bodies are painted with SS.Paint (ragged edge, brush tracks); frames, metal, glass and the
 * fence are cut crisp with plain fills. Every painter paints neutral noon: the engine re-lights it (js/backdrops.js).
 * Painters marked "plain" use no bake-only call and may also be used in a frame.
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
  var K = SS.Backdrops.kit, P = SS.Paint, ART = SS.ART, PAL = ART.pal, PAPER = PAL.paper, LAMP = PAL.warmLight;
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

  /* ------------------------------------------------------------------ the painter's units
   * The engine begins a bake of SS.Paint round every step it paints, in the step's own units. A painter here may be called
   * under a transform its caller added (a car is painted under g.scale(CAR_K)), so each one sets the kit's units from the
   * transform it is really under, paints, and hands back the units it found. */
  function units(g) { var m = g.getTransform(), s = [P.ppu, P.ox, P.px], k = abs(m.a) || 1; P.begin(g, k, -m.e / k, K.px || 1); return s; }
  function done(g, s) { P.begin(g, s[0], s[1], s[2]); }
  /** one loaded touch of the brush: a leaf-shaped mark `len` long and `wid` wide at angle `ang` (plain: safe in a frame too) */
  function mark(g, x, y, len, wid, ang, col) {
    var c = cos(ang) * len / 2, s = sin(ang) * len / 2, nx = -sin(ang) * wid, ny = cos(ang) * wid;
    if (col) g.fillStyle = col;
    g.beginPath(); g.moveTo(x - c, y - s); g.quadraticCurveTo(x + nx, y + ny, x + c, y + s); g.quadraticCurveTo(x - nx * 0.7, y - ny * 0.7, x - c, y - s); g.fill();
  }
  /** a rectangle cut by hand: every corner up to j / 2 off (plain fill, crisp: window frames, metal, a fence) */
  function quad(g, x, y, w, h, c, sd, j) {
    j = j == null ? 0.6 : j; g.fillStyle = c; g.beginPath();
    g.moveTo(x + (H(sd, 1) - 0.5) * j, y + (H(sd, 2) - 0.5) * j); g.lineTo(x + w + (H(sd, 3) - 0.5) * j, y + (H(sd, 4) - 0.5) * j);
    g.lineTo(x + w + (H(sd, 5) - 0.5) * j, y + h + (H(sd, 6) - 0.5) * j); g.lineTo(x + (H(sd, 7) - 0.5) * j, y + h + (H(sd, 8) - 0.5) * j); g.fill();
  }
  /** paper for anything a caller still asks for in pure white: paper is the only white */
  function np(c) { return c && /^#f{3}(f{3})?$/i.test(c) ? PAPER : c; }

  /* ------------------------------------------------------------------ leaves (art bible 8)
   * FOL = the three foliage sets as SS.Paint.foliage takes them. LEAF = the older four-tone lists [dark, mid, lit, rim],
   * kept for every caller and for hazePal; fol() turns either into a set. */
  var FOL = {
    crown: { under: '#4f8a68', mid: '#7fb46a', mid2: '#5c9a6c', lit: '#c3dc8a', rim: '#f3efb0', cool: '#5f84a8' },
    far: { under: '#8fb0a0', mid: '#a3c29c', mid2: '#94b6a6', lit: '#cbdcaa', rim: '#ecebc0', cool: '#9aaccc' },
    hedge: { under: '#457c66', mid: '#66a06e', mid2: '#508a6a', lit: '#a9cc80', rim: '#e6ec9e', cool: '#5878a4' }
  };
  var LEAF = {
    fresh: ['#4f8a68', '#7fb46a', '#c3dc8a', '#f3efb0'],
    deep: ['#457c66', '#66a06e', '#a9cc80', '#e6ec9e'],
    lime: ['#5f9460', '#93bd62', '#d0df82', '#f4f0b0'],
    'pink': ['#a0668f', '#dc8fa8', '#f1bcc6', '#fbe4dc'],
    gold: ['#a9793f', '#d6a85a', '#f0d28c', '#f9e9c0'],
    hedge: ['#457c66', '#66a06e', '#a9cc80', '#e6ec9e']
  };
  function fol(c) {
    if (!c.length) return c;
    return c.f || (c.f = { under: c[0], mid: c[1], mid2: mixHex(c[0], c[1], 0.42), lit: c[2], rim: c[3], cool: mixHex(c[0], '#5f84a8', 0.6) });
  }
  /** a leaf palette seen through air: every tone mixed k toward `col` (takes and gives either shape) */
  function hazePal(pal, col, k) {
    var o, n;
    if (pal.length) return [mixHex(pal[0], col, k), mixHex(pal[1], col, k), mixHex(pal[2], col, k), mixHex(pal[3], col, k)];
    o = {}; for (n in pal) o[n] = mixHex(pal[n], col, k);
    return o;
  }
  /* SS.Paint.foliage, painted on a small canvas of its own and laid into g. The kit's dry-brush pass copies from a scratch
   * canvas as large as the canvas it paints on, and for a strip that copy costs far more than the leaves (measured: a
   * bush straight into a strip 7 ms, this way under 1). `cut(q)` may cut into the leaves before they are laid down. */
  var LC = null;
  function leaves(g, cl, pal, seed, o, cut) {
    var m = g.getTransform(), s, i, c, pad = (o.len || 10) * 1.5, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, dx, dy, w, h, q;
    if (m.b || m.c || m.a <= 0 || m.d <= 0) { s = units(g); P.foliage(g, cl, pal, seed, o); done(g, s); return; }
    for (i = 0; i < cl.length; i++) { c = cl[i]; x0 = min(x0, c[0] - c[2] * 1.12 - pad); x1 = max(x1, c[0] + c[2] * 1.12 + pad); y0 = min(y0, c[1] - c[3] * 1.12 - pad); y1 = max(y1, c[1] + c[3] * 1.12 + pad); }
    dx = max(0, floor(x0 * m.a + m.e)); dy = max(0, floor(y0 * m.d + m.f));
    w = min(g.canvas.width, ceil(x1 * m.a + m.e)) - dx; h = min(g.canvas.height, ceil(y1 * m.d + m.f)) - dy;
    if (w < 1 || h < 1) return;
    if (!LC) { LC = mk(w, h); LC.g = LC.getContext('2d'); }
    if (LC.width < w || LC.height < h) { LC.width = max(LC.width, w); LC.height = max(LC.height, h); }
    q = LC.g; q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, w, h);
    q.setTransform(m.a, 0, 0, m.d, m.e - dx, m.f - dy);
    s = [P.ppu, P.ox, P.px]; P.begin(q, m.a, -(m.e - dx) / m.a, K.px || 1);
    P.foliage(q, cl, pal, seed, o);
    if (cut) cut(q);
    done(g, s);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(LC, 0, 0, w, h, dx, dy, w, h); g.restore();
  }
  K.freeScratch = function () { if (LC) { LC.width = 0; LC.height = 0; LC = null; } };   // the engine calls this when a place is finished: the scratch is as large as the largest tree
  /** leaf marks sized to the mass they are on (m = its smaller radius): big leaves on a big crown, small on a bush */
  function leafOpts(m, gl, soft) { var len = clamp(m * 0.2, 3.6, 10.5); return { gl: gl, len: len, w: len * 0.56, d: len * len * 0.24, rd: len * len * (soft ? 2 : 0.75) }; }

  /** a mass of leaves about (cx, cy), radii rx, ry: clumps of unlike size, one light from the upper left. c = a LEAF list or a FOL set */
  function crown(g, cx, cy, rx, ry, seed, c) {
    var m = min(rx, ry), n = m < 34 ? 3 : 5, cl = [[cx - rx * 0.06, cy - ry * 0.04, rx * 0.72, ry * 0.74]], i, a, k, a0 = H(seed, 9) * TAU;
    for (i = 0; i < n; i++) {
      a = a0 + (i + H(seed, i + 3) * 0.6) / n * TAU; k = 0.3 + 0.2 * H(seed, i + 20);
      cl.push([cx + cos(a) * rx * (0.94 - k), cy + sin(a) * ry * (0.92 - k), rx * k * 1.12, ry * k * 1.08]);
    }
    leaves(g, cl, fol(c), seed, leafOpts(m, [cx, cy, rx, ry]));
  }
  /* a broad-leaf tree, trunk base at 0,0: the wood, then the crown. The two halves are separate so a sprite can paint them as two steps.
   * off = how far the crown stands to the side of the foot (world units): the trunk leans out to it, as a tree by a house does */
  function leafyWood(g, seed, ht, pal, wide, off) {
    off = off || 0;
    var s = units(g), W3 = ART.tones('wood'), tw = ht * 0.05, th = ht * 0.5, cw = ht * (wide ? 0.44 : 0.36), ln = (H(seed, 31) - 0.5) * tw * 1.4 + off * 0.62, f = fol(pal);
    P.paint(g, [-tw * 0.5 + ln, -th * 0.8, -cw * 0.5 - tw * 0.3 + off, -th * 1.22, -cw * 0.5 + tw * 0.3 + off, -th * 1.27, tw * 0.2 + ln, -th * 0.92], W3[1], { seed: seed + 3, rag: 1, tracks: 0.3, amp: 0.8 });   // two limbs go up into the leaves
    P.paint(g, [-tw * 0.1 + ln, -th * 0.88, cw * 0.46 + off, -th * 1.3, cw * 0.46 + tw * 0.55 + off, -th * 1.26, tw * 0.6 + ln, -th * 0.8], W3[1], { seed: seed + 4, rag: 1, tracks: 0.3, amp: 0.8 });
    P.paint(g, [-tw * 1.55, 0, -tw * 0.8 + ln * 0.12, -th * 0.3, -tw * 0.62 + ln, -th, tw * 0.62 + ln, -th, tw * 0.82 + ln * 0.2, -th * 0.3, tw * 1.65, 0], W3[0],
      { seed: seed, rag: 1, tracks: 0.5, dir: PI / 2, turn: 0.6, shade: W3[1], amp: 1 });                   // the trunk: its right side is in its own shade
    P.dry(g, [tw * 0.5 + ln * 0.1, -th * 0.12, tw * 0.36 + ln * 0.8, -th * 0.9], tw * 0.3, W3[2], { seed: seed + 5, a: 0.6 });   // bark: two long dry strokes, as on every piece of wood
    P.dry(g, [-tw * 0.2 + ln * 0.12, -th * 0.2, -tw * 0.16 + ln * 0.7, -th * 0.72], tw * 0.2, W3[2], { seed: seed + 6, a: 0.4 });
    P.dry(g, [-tw * 0.95 + ln * 0.08, -th * 0.1, -tw * 0.5 + ln * 0.8, -th * 0.84], tw * 0.24, PAL.kraft, { seed: seed + 7, a: 0.7 });   // and the sun down its left side
    P.paint(g, P.blobPts(cw * 0.04 + off, -ht * 0.515, cw * 0.4, ht * 0.045, seed + 8, 12, 0.2), mixHex(f.under, PAL.indigo, 0.3), { seed: seed + 8, rag: 2, tracks: 0, soft: true });   // the dark under the crown
    done(g, s);
  }
  function leafyClumps(seed, ht, wide, off) {
    var cw = ht * (wide ? 0.44 : 0.36), o = off || 0;
    function j(k) { return 0.92 + 0.16 * H(seed, k + 60); }
    return [[-0.12 * cw * j(1) + o, -0.74 * ht, 0.78 * cw * j(2), 0.2 * ht * j(3)], [0.56 * cw + o, -0.6 * ht * j(4), 0.5 * cw * j(5), 0.13 * ht],
      [-0.62 * cw + o, -0.58 * ht * j(6), 0.42 * cw * j(7), 0.11 * ht], [0.3 * cw * j(8) + o, -0.86 * ht, 0.4 * cw, 0.085 * ht * j(9)], [0.05 * cw + o, -0.53 * ht, 0.36 * cw * j(10), 0.075 * ht]];
  }
  /* core = how much of the crown's planned dark it carries, 0..1 (art bible 2.4.8: the tree's core is one of the three places
   * the frame's darks live). It is leaf-shaped touches of the deepest green low in the crown on the side away from the sun,
   * laid on the leaves only: thick at the heart, thinning out, so the dark has no edge of its own. */
  function leafyCrown(g, seed, ht, pal, wide, holes, off, core) {
    var cw = ht * (wide ? 0.44 : 0.36), f = fol(pal);
    off = off || 0; core = core == null ? 1 : core;
    leaves(g, leafyClumps(seed, ht, wide, off), f, seed, leafOpts(ht * 0.18, [off, -ht * 0.7, cw * 1.05, ht * 0.27]), function (q) {
      var i, n = 3 + (H(seed, 40) < 0.5 ? 1 : 0), x, y, l, a, m = round(90 * core), u, v, lf = clamp(ht * 0.036, 3.6, 10.5), c1 = ART.shade(f.under, 0.5), c2 = ART.shade(f.under, 0.96);
      if (m) {                                            // first the turn toward the dark, spread wide; then the dark itself, close to the heart
        q.globalCompositeOperation = 'source-atop';
        for (i = 0; i < m * 2; i++) {
          a = i < m ? 1 : 0.56; u = H(seed, i + 300) + H(seed, i + 400) - 1; v = H(seed, i + 500) + H(seed, i + 600) - 1; l = lf * (0.9 + 0.7 * H(seed, i + 700));
          mark(q, off + cw * (0.16 + 0.6 * a * u), -ht * (0.612 + 0.082 * a * v + 0.03 * u), l, l * 0.46, -0.5 + 1.1 * H(seed, i + 800), i < m ? c1 : c2);
        }
      }
      if (!holes) { q.globalCompositeOperation = 'source-over'; return; }
      q.globalCompositeOperation = 'destination-out';     // sky holes: the crown is not a lid (they cut the leaves only, so wood and sky show through)
      for (i = 0; i < n; i++) {                           // each a few leaf-shaped gaps together
        x = off + cw * ([-0.4, 0.34, 0.12, -0.06][i] + (H(seed, i + 41) - 0.5) * 0.14); y = -ht * ([0.63, 0.7, 0.6, 0.83][i] + (H(seed, i + 45) - 0.5) * 0.03);
        l = cw * (0.1 + 0.06 * H(seed, i + 49)); a = -0.5 + H(seed, i + 53);
        mark(q, x, y, l, l * 0.42, a, PAPER); mark(q, x + l * 0.5, y + l * 0.3, l * 0.7, l * 0.3, a + 0.7, PAPER); mark(q, x - l * 0.45, y + l * 0.12, l * 0.55, l * 0.24, a - 0.5, PAPER);
      }
      q.globalCompositeOperation = 'source-over';
    });
  }
  /** a broad-leaf tree, trunk base at 0,0, `ht` tall */
  function paintLeafy(g, seed, ht, pal, wide) { leafyWood(g, seed, ht, pal, wide); leafyCrown(g, seed, ht, pal, wide, true); }
  /** the same as a sprite. o = the sprite's options, and: off (the crown's offset, see leafyWood), core (see leafyCrown) */
  function treeSprite(S, seed, ht, pal, wide, o) {
    var w = ht * (wide ? 1.2 : 1.02), h = ht * 1.03, off = o && o.off, core = o && o.core;
    return S.sprite(w, h, w / 2, h - 1, [function (g) { leafyWood(g, seed, ht, pal, wide, off); }, function (g) { leafyCrown(g, seed, ht, pal, wide, true, off, core); }], o);
  }
  /** a bush w wide and h tall standing on (x, y): one body and two or three bumps of unlike size on it */
  function bush(g, x, y, w, h, seed, pal) {
    var n = 2 + (H(seed, 1) < 0.45 ? 1 : 0), cl = [[x + (H(seed, 2) - 0.5) * w * 0.1, y - h * 0.4, w * 0.47, h * 0.42]], i, u, k;
    for (i = 0; i < n; i++) {
      u = (i + 0.3 + H(seed, i + 5) * 0.4) / n; k = 0.45 + 0.55 * H(seed, i + 11);
      cl.push([x + (u - 0.5) * w * 0.7, y - h * (0.62 + 0.14 * sin(u * PI)), w * 0.25 * k + w * 0.06, h * 0.3 * k + h * 0.08]);
    }
    leaves(g, cl, fol(pal), seed, leafOpts(min(w * 0.5, h * 0.56), [x, y - h * 0.5, w * 0.5, h * 0.56]));
  }
  /** a tuft of grass: three blades (plain marks: safe in a frame too) */
  function tuft(g, x, y, s, col) {
    g.fillStyle = col;
    mark(g, x - s * 0.7, y - s * 0.5, s * 1.1, s * 0.17, -1.95);
    mark(g, x + s * 0.07, y - s * 0.65, s * 1.3, s * 0.2, -1.48);
    mark(g, x + s * 0.75, y - s * 0.45, s * 1.05, s * 0.16, -1.06);
  }
  /** n flowers along w from (x, y): a stem and two touches of the bloom's colour each */
  function flowers(g, x, y, w, seed, cols, n) {
    var i, fx, fy, c, r;
    for (i = 0; i < n; i++) {
      fx = x + H(seed, i) * w; fy = y - 2 - H(seed, i + 30) * 7; r = 1.7 + H(seed, i + 90);
      mark(g, fx, (y + fy) / 2, y - fy + 1, 0.45, PI / 2, FOL.hedge.mid);
      c = np(cols[floor(H(seed, i + 60) * cols.length)]);
      mark(g, fx, fy, r * 2.3, r * 0.75, H(seed, i + 120) * PI, c); mark(g, fx + 0.2, fy - 0.1, r * 1.9, r * 0.6, H(seed, i + 120) * PI + 1.5, c);
      mark(g, fx - r * 0.2, fy - r * 0.25, r * 0.9, r * 0.3, -0.6, mixHex(c, PAPER, 0.55));
    }
  }
  /** a hedge between xa and xb, h tall, standing on y: one long clipped mass (wide bodies run into each other), a few
   *  bumps of unlike size where it has grown out, a dark core at the foot (the nest a pale fence or a pale figure is cut
   *  against) and one light for the whole of it, so it never reads as a row of balls. soft = a far one: fewer lights */
  function hedge(g, xa, xb, y, h, seed, pal, soft) {
    var s = units(g), f = fol(pal), L = xb - xa, n = max(1, round(L / (h * 2.3))), st = L / n, cl = [], i, rx, ry, m;
    P.paint(g, [xa + h * 0.22, y, xa + h * 0.3, y - h * 0.6, xb - h * 0.3, y - h * 0.6, xb - h * 0.22, y], mixHex(f.under, PAL.indigo, 0.28), { seed: seed, rag: 2, tracks: 0, amp: 1.5 });
    done(g, s);
    if (L > h * 1.6) cl.push([xa + h * 0.36, y - h * 0.44, h * 0.36, h * 0.45], [xb - h * 0.36, y - h * 0.44, h * 0.36, h * 0.45]);   // square ends: a hedge is clipped
    for (i = 0; i < n; i++) {
      rx = min(L * 0.5, st * (0.66 + 0.14 * H(seed, i + 3))); ry = h * (0.43 + 0.06 * H(seed, i + 40));
      cl.push([clamp(xa + (i + 0.5) * st, xa + rx * 0.9, xb - rx * 0.9), y - ry * 0.98, rx, ry]);
    }
    m = max(1, round(L / (h * 3.1)));
    for (i = 0; i < m; i++) {
      rx = h * (0.3 + 0.5 * H(seed, i + 60));
      cl.push([clamp(xa + (i + 0.15 + 0.7 * H(seed, i + 70)) * L / m, xa + rx, xb - rx), y - h * 0.8 + rx * 0.1, rx, h * (0.16 + 0.1 * H(seed, i + 80))]);
    }
    leaves(g, cl, f, seed, leafOpts(h * 0.8, [(xa + xb) / 2, y - h * 0.5, max(L * 2, 300), h * 0.5], soft));
  }
  /* A picket fence left almost bare paper, cut crisp. It was set out by eye, not with a rule: between two posts stand eight
   * pickets whose spacing runs from a fifth under to a quarter over (so the gaps go from a sliver to nearly a picket),
   * no two the same width or height, and about one in twelve leans or is gone. Each has a violet shade side away from
   * the sun. Anchored to the world, so a strip cut anywhere paints the same fence. */
  var FENCE_SH = '#d5cce4', FENCE_RAIL = '#b9acd4';
  function pickets(g, xa, xb, y, h) {
    var s = units(g), x, k, w, top, ln, x0, pass, post, tot, cum, id;
    P.paint(g, [xa, y - h * 0.72, xb, y - h * 0.72, xb, y - h * 0.72 + 2.6, xa, y - h * 0.72 + 2.6], FENCE_RAIL, { seed: 5, ragPx: 0.5, tracks: 0.25, amp: 0.5 });
    P.paint(g, [xa, y - h * 0.3, xb, y - h * 0.3, xb, y - h * 0.3 + 2.6, xa, y - h * 0.3 + 2.6], FENCE_RAIL, { seed: 6, ragPx: 0.5, tracks: 0.25, amp: 0.5 });
    for (pass = 0; pass < 2; pass++) {                      // all the paper in one path, then all the shade sides in one
      g.fillStyle = pass ? FENCE_SH : PAPER; g.beginPath();
      for (post = floor(xa / 63); post * 63 < xb; post++) {   // one bay, post to post
        for (k = 0, tot = 0; k < 9; k++) tot += 0.8 + 0.45 * H(post * 9 + k, 707);
        for (k = 0, cum = 0; k < 8; k++) {
          id = post * 9 + k; cum += 0.8 + 0.45 * H(id, 707);
          w = 4.6 * (0.82 + 0.36 * H(id, 702)); x0 = post * 63 + 2.2 + 63 * cum / tot - w / 2;
          if (x0 < xa || x0 + w > xb - 1 || H(id, 706) < 0.04) continue;   // one gone
          ln = H(id, 704) < 0.05 ? (H(id, 705) < 0.5 ? -1 : 1) * (1.5 + 1.6 * H(id, 708)) : 0; top = y - h + (H(id, 703) - 0.5) * 3.2 + abs(ln) * 0.5;
          if (pass) { g.moveTo(x0 + w - 1, y); g.lineTo(x0 + ln + w - 1, top + 3.4); g.lineTo(x0 + ln + w, top + 3.2); g.lineTo(x0 + w, y); }
          else { g.moveTo(x0, y); g.lineTo(x0 + ln, top + 3.2); g.lineTo(x0 + ln + w / 2, top); g.lineTo(x0 + ln + w, top + 3.2); g.lineTo(x0 + w, y); }
          g.closePath();
        }
      }
      g.fill();
    }
    for (k = ceil(xa / 63); k * 63 < xb - 4; k++) {
      x = k * 63; quad(g, x - 1, y - h - 3, 6.4, h + 3, PAPER, k + 720); rect(g, x + 4.1, y - h - 3, 1.3, h + 3, FENCE_SH);
      quad(g, x - 2.2, y - h - 5.4, 8.8, 3.2, PAPER, k + 730, 0.8); rect(g, x - 2, y - h - 2.6, 8.4, 0.8, FENCE_RAIL);
    }
    done(g, s);
  }
  /** a window: a paper frame cut crisp, glass in two flat tones with one streak of the sky across it, and it hangs a touch
   *  off the grid. It registers its panes as night lights on the strip being painted.
   *  o = { trim, nx, ny: panes, sh: shutter colour, g0, g1: glass, curt: curtains, lit, thr, lc, glow: the night light, nosill, box: flower box colour } */
  function win(g, S, x, y, w, h, o) {
    o = o || {};
    var nx = o.nx || 2, ny = o.ny || 2, i, j, sd = (x * 13.7 + y * 7.3 + (S && S.tf ? S.tf.x * 3.3 : 0)) | 0, pw, ph, t = 1.5;
    var trim = np(o.trim) || PAPER, CO = ART.tones('cobalt'), gl = o.g0 ? mixHex(o.g0, o.g1 || o.g0, 0.5) : CO[0], gs = o.g0 ? P.shaded(gl, 0.7) : CO[1], tsh = mixHex(trim, PAL.coolShade, 0.3), sw, sl;
    x += (H(sd, 7) - 0.5) * 1.4; y += (H(sd, 8) - 0.5) * 1.4;
    if (o.sh) {
      sw = w * 0.34; sl = P.shaded(o.sh, 0.7);
      quad(g, x - sw - 2.6, y - 1, sw, h + 2, o.sh, sd + 1, 1); quad(g, x + w + 2.6, y - 1, sw, h + 2, o.sh, sd + 2, 1);
      g.fillStyle = sl;
      for (j = y + 2; j < y + h; j += 3.4) { g.fillRect(x - sw - 1.6, j, sw - 2, 0.9); g.fillRect(x + w + 3.6, j, sw - 2, 0.9); }
    }
    quad(g, x - 2.2, y - 2.2, w + 4.4, h + 4.4, trim, sd + 3, 0.9);
    rect(g, x, y, w, h, gl);
    poly(g, [x + w, y + h * 0.64, x + w, y + h, x + w * 0.56, y + h], gs);                                 // the room behind: a corner of the glass in its shade
    if (o.curt) { poly(g, [x, y, x + w * 0.42, y, x, y + h * 0.7], PAL.paper2); poly(g, [x + w, y, x + w * 0.58, y, x + w, y + h * 0.7], PAL.paper2); }
    poly(g, [x, y + h * 0.7, x + w * 0.56, y, x + w * 0.68, y, x, y + h * 0.84], mixHex(gl, PAPER, 0.7));   // one streak of the sky
    rect(g, x, y, w, 1.5, gs); rect(g, x, y, 1.1, h, gs);                                                    // the frame's own shadow on the glass, under the top and the sunny side
    if (S && (o.lit == null ? H(sd, 1) < 0.78 : o.lit)) {
      var thr = o.thr == null ? 0.3 + H(sd, 2) * 0.42 : o.thr, lc = o.lc || (H(sd, 3) < 0.16 ? '#e8e2f2' : H(sd, 4) < 0.5 ? LAMP : '#ffcf7c');
      pw = (w - t * (nx - 1)) / nx; ph = (h - t * (ny - 1)) / ny;
      for (i = 0; i < nx; i++) for (j = 0; j < ny; j++) S.light(x + i * (pw + t), y + j * (ph + t), pw, ph, { thr: thr, c: lc, g: i || j ? 0 : (o.glow == null ? max(w, h) * 1.5 : o.glow) });
    }
    g.fillStyle = trim;
    for (i = 1; i < nx; i++) g.fillRect(x + i * w / nx - t / 2, y, t, h);
    for (j = 1; j < ny; j++) g.fillRect(x, y + j * h / ny - t / 2, w, t);
    if (!o.nosill) { quad(g, x - 3.6, y + h + 2, w + 7.2, 2.6, trim, sd + 4, 0.7); rect(g, x - 3.2, y + h + 4.6, w + 7.2, 1.1, tsh); }
    if (o.box) { quad(g, x - 3, y + h + 3, w + 6, 6, o.box, sd + 5, 1); rect(g, x - 3, y + h + 7.6, w + 6, 1.4, P.shaded(o.box, 0.8)); flowers(g, x - 1, y + h + 4, w + 2, sd, BLOOMS, 7); }
  }

  /* ------------------------------------------------------------------ a building's parts (art bible 8)
   * The recipes every place builds its houses, shops, huts and booths from, so the five places paint one dialect. Each takes
   * its PIGMENT as an argument, as [lit, shade, dark] (SS.ART.tones), and a mapper M: a flat list of the building's own
   * (u, v) pairs in, world points out, so the place owns the lean, the scale and the sag. sd = the building's seed.
   * Call them inside the place's own bake (they paint with SS.Paint in the units that bake began). */
  /** a wall: tone 0 faces the sun (the under-colour peeks at its edge), 1 is turned away. The brush runs along the boards */
  function wallOf(g, M, pts, pig, tone, sd, o) {
    o = o || {};
    return P.paint(g, M(pts), pig[tone], { seed: sd + pts[0], rag: 1, amp: 1.3, under: tone ? null : o.under || null, tracks: tone ? 0.65 : 0.4, dir: o.dir == null ? 0.03 : o.dir });
  }
  /** a roof plane: the brush runs down the slope (dir) */
  function roofOf(g, M, pts, pig, tone, sd, o) {
    o = o || {};
    return P.paint(g, M(pts), pig[tone], { seed: sd, rag: 1, amp: 2, under: tone ? null : o.under || null, tracks: tone ? 0.65 : 0.5, dir: o.dir });
  }
  /** clapboards inside the wall wp (what wallOf returned): one dry line a board, never ruled, some stop short; then a
   *  charge of another colour dragged in (o.charge). o.shade: the wall is a shade shape, so it also takes the pencil,
   *  hatched ALONG the boards at twice their spacing, and nowhere else (hatching lives only inside shade) */
  function boardsOf(g, M, wp, u0, u1, v0, v1, pig, sd, o) {
    o = o || {};
    P.inside(g, wp, function () {
      var j = 0, vv = v0 + 9, col = ART.shade(pig[o.shade ? 1 : 0], o.shade ? 0.32 : 0.5), a, b;
      for (; vv < v1; j++, vv += (10 + 5 * H(sd + j, 61)) * (o.shade ? 1.9 : 1)) P.dry(g, M([u0 + H(sd + j, 62) * 30, vv, (u0 + u1) / 2 + (H(sd + j, 63) - 0.5) * 40, vv + (H(sd + j, 64) - 0.5) * 2.2, u1 - H(sd + j, 65) * 44, vv + (H(sd + j, 66) - 0.5) * 2.2]), 1.1, col, { seed: sd + j, den: 'dry', a: o.shade ? 0.5 : 0.75 });
      if (o.shade) {
        a = M([u0, v0, u1, v0]); b = Math.atan2(a[3] - a[1], a[2] - a[0]);
        P.hatch(g, M([u0, v0, u0, v1, u1, v1, u1, v0]), { seed: sd + 13, dir: b, gap: 14, a: 0.22, shade: true });
      }
      if (o.charge) P.scum(g, M([u0, v0, u0 + (u1 - u0) * 0.5, v0 + (v1 - v0) * 0.42, u0 + (u1 - u0) * 0.3, v0 + (v1 - v0) * 0.7, u0, v0 + (v1 - v0) * 0.6]), o.charge, { seed: sd + 14, den: 'thin', dir: 0.3, a: 0.5 });
    });
  }
  /** roof courses inside the plane wp: a few sagging dry strokes, the sunny end scumbled lighter, one patch of newer tiles */
  function tilesOf(g, M, wp, u0, u1, v0, v1, pig, sd) {
    P.inside(g, wp, function () {
      for (var j = 1; j < 4; j++) { var vv = lerp(v0, v1, j / 4 + (H(sd + j, 71) - 0.5) * 0.08); P.dry(g, M([u0 - 6, vv - 2, (u0 + u1) / 2, vv - 4 - H(sd + j, 72) * 3, u1 + 6, vv + 1]), 1.5, ART.shade(pig[0], 0.5), { seed: sd + j + 30, den: 'dry', a: 0.8 }); }
      P.scum(g, M([u0 - 8, v0, u0 + (u1 - u0) * 0.55, v0 + 4, u0 + (u1 - u0) * 0.4, v1 - 8, u0, v1]), ART.tint(pig[0], 0.3), { seed: sd + 17, den: 'dry', dir: 0.05, a: 0.75 });
      P.scum(g, M([u1 - 60, v0 + 14, u1 - 30, v0 + 16, u1 - 34, v0 + 34, u1 - 58, v0 + 30]), pig[1], { seed: sd + 18, den: 'dry', dir: 1.3, a: 0.6 });
    });
  }
  /** a chimney from v0 up to v1 with its left foot at u: a lit face, a shade side, a cap in `cap`'s shade. Returns [u, v] of its mouth (for smoke) */
  function chimneyOf(g, M, u, v0, v1, pig, cap, sd) {
    P.paint(g, M([u + 11, v0, u + 11, v1 + 1, u + 17, v1 - 1, u + 17, v0]), pig[1], { seed: sd + 3, ragPx: 0, amp: 0.5, tracks: 0 });
    P.paint(g, M([u, v0, u, v1, u + 11, v1 + 1, u + 11, v0]), pig[0], { seed: sd + 2, rag: 1, amp: 1, tracks: 0.3, dir: 1.5 });
    P.paint(g, M([u - 3, v1 - 1, u - 3, v1 + 4, u + 20, v1 + 4, u + 20, v1 - 2]), cap[1], { seed: sd + 4, ragPx: 0, amp: 0.5, tracks: 0 });
    return [u + 8, v1 + 8];
  }
  /** a front door, foot at (u, v0), wd wide and ht tall, on two steps. o = { pig: the leaf's pigment, shady: it stands in
   *  shade (under a porch), frame, step: [lit, shade, dark] of the frame and the steps, kx, ky: the building's scale }.
   *  A DOORWAY IS ONE OF THE FRAME'S PLANNED DARKS: the frame's reveal and the upper half of the leaf, its glass, are the
   *  dark tone; the knob is one gold touch. Its lantern and its glass are night lights on the strip being painted. */
  function doorOf(g, S, M, u, v0, wd, ht, sd, o) {
    var D = o.pig, ST = o.step, t = o.shady ? 1 : 0, a, DK = mixHex(ART.tones('wood')[2], PAL.indigo, 0.3);
    function cutq(pts, col, s, amp) { P.paint(g, M(pts), col, { seed: sd + s, ragPx: 0, amp: amp == null ? 0.5 : amp, tracks: 0 }); }
    cutq([u - 3, v0, u - 3, v0 + ht + 3, u + wd + 3, v0 + ht + 3, u + wd + 3, v0], o.shady ? ST[1] : o.frame || PAPER, 50, 0.6);
    cutq([u - 0.8, v0, u - 0.8, v0 + ht + 0.8, u + wd + 0.8, v0 + ht + 0.8, u + wd + 0.8, v0], DK, 57, 0.4);                 // the reveal: the leaf sits back in the dark
    P.paint(g, M([u + 0.6, v0, u + 0.6, v0 + ht - 0.6, u + wd - 0.4, v0 + ht - 0.6, u + wd - 0.4, v0]), D[t], { seed: sd + 51, rag: 1, amp: 0.6, tracks: 0.5, dir: 1.55 });
    cutq([u + 3.5, v0 + ht * 0.5, u + 3.5, v0 + ht - 4, u + wd - 3.5, v0 + ht - 4, u + wd - 3.5, v0 + ht * 0.5], DK, 52);    // the glass: the hall behind it is dark by day
    cutq([u + wd / 2 - 0.7, v0 + ht * 0.5, u + wd / 2 - 0.5, v0 + ht - 4, u + wd / 2 + 0.7, v0 + ht - 4, u + wd / 2 + 0.6, v0 + ht * 0.5], D[t], 58, 0.3);
    cutq([u + 3.5, v0 + 6, u + 3.5, v0 + ht * 0.42, u + wd - 3.5, v0 + ht * 0.42, u + wd - 3.5, v0 + 6], D[t + 1], 53);       // the lower panel, sunk
    a = M([u + wd - 4.6, v0 + ht * 0.46]); mark(g, a[0], a[1], 3, 1.6, 0.4, PAL.gold);
    cutq([u - 9, v0 + ht * 0.6, u - 9, v0 + ht * 0.6 + 9, u - 5, v0 + ht * 0.6 + 9, u - 5, v0 + ht * 0.6], ART.tones('shade')[2], 54);
    a = M([u - 8.6, v0 + ht * 0.6 + 8]); S.light(a[0], a[1], 3.2 * (o.kx || 1), 6 * (o.ky || 1), { thr: 0.3, c: LAMP, g: 30, gc: LAMP });
    a = M([u + 3.5, v0 + ht - 4]); S.light(a[0], a[1], (wd - 7) * (o.kx || 1), (ht * 0.5 - 4) * (o.ky || 1), { thr: 0.32 + H(sd, 21) * 0.2, c: LAMP, k: 0.8 });
    cutq([u - 9, v0 - 8, u - 9, v0 - 3, u + wd + 9, v0 - 3, u + wd + 9, v0 - 8], ART.tint(ST[0], 0.4), 55, 0.6);
    cutq([u - 13, v0 - 13, u - 13, v0 - 8, u + wd + 13, v0 - 8, u + wd + 13, v0 - 13], ST[0], 56, 0.6);
  }

  /* ---- vehicles (origin: middle of the wheelbase on the road, facing right) ---- */
  /** a car in `col`: 'car', 'van' or 'taxi'. Two painted shapes (cabin, body), then cut details: no outline anywhere */
  function paintCar(g, col, kind) {
    var s = units(g), van = kind === 'van', dk = P.shaded(col, 1.15), lt = P.tinted(col, 0.34), CE = ART.tones('cobalt'), ST = ART.tones('stone'), TY = mixHex(PAL.umber, PAL.indigo, 0.5), i, sg, gls;   // tyres: umber into indigo, value 25: rubber, never navy
    P.paint(g, van ? [-74, -34, -74, -67, -69, -72, 34, -72, 47, -68, 62, -40, 62, -34] : [-58, -32, -53, -47, -44, -57, -28, -60, 18, -60, 31, -57, 43, -46, 56, -33], col,
      { seed: 3, rag: 1, tracks: 0.3, amp: 0.7, turn: 0.16, shade: dk });
    P.paint(g, [-80, -27, -78, -34, -70, -38, 70, -38, 78, -34, 80, -27, 80, -17, 76, -9, -76, -9, -80, -17], col, { seed: 5, rag: 1, tracks: 0.45, amp: 0.7, turn: 0.34, shade: dk });
    P.dry(g, [-66, -36.2, -8, -36.9, 66, -36], 2.6, lt, { seed: 21, den: 'dry' });                           // the sun along the shoulder: one dry stroke that skips
    P.dry(g, [-58, -24.5, 6, -25.4, 62, -24], 4.4, lt, { seed: 22, den: 'thin', a: 0.7 });                   // and a second, thinner, dragged along the flank
    P.paint(g, [-77, -16.5, -40, -18.4, 4, -17, 44, -18.6, 77, -16.4, 75, -9, -75, -9], mixHex(dk, PAL.coolShade, 0.34), { seed: 23, rag: 1, tracks: 0.3, amp: 0.8 });   // the sills turn under, away from the sky: one shade shape
    gls = van ? [[12, -66, 46, -66, 46, -42, 12, -42], [-22, -66, 8, -66, 8, -42, -22, -42], [-68, -66, -28, -66, -28, -42, -68, -42]]
      : [[-48, -36, -40, -53, -30, -55, -6, -55, -6, -36], [-1, -36, -1, -55, 17, -55, 28, -50, 44, -36]];
    for (i = 0; i < gls.length; i++) poly(g, gls[i], CE[0]);
    g.save(); g.beginPath(); for (i = 0; i < gls.length; i++) { g.moveTo(gls[i][0], gls[i][1]); for (sg = 2; sg < gls[i].length; sg += 2) g.lineTo(gls[i][sg], gls[i][sg + 1]); g.closePath(); } g.clip();
    for (i = van ? -70 : -50; i < 50; i += van ? 38 : 47) { poly(g, [i + 24, -70, i + 60, -70, i + 34, -34, i + 8, -34], CE[1]); poly(g, [i + 8, -34, i + 21, -70, i + 24.5, -70, i + 11.5, -34], ART.pig.cerulean.c); }   // each pane: its far half in shade, one streak of the sky
    g.restore();
    rect(g, -3.6, -36, 1.2, 25, dk); quad(g, 6, -31, 9, 2.4, dk, 9, 0.4);                                    // the door seam and its handle
    quad(g, -84, -17, 16, 7, ST[1], 11, 0.8); quad(g, 68, -17, 16, 7, ST[1], 12, 0.8);                        // bumpers
    quad(g, 72, -31, 8, 8, LAMP, 13, 0.8); rect(g, 73, -30, 3, 3, PAPER); quad(g, -80, -31, 6, 8, PAL.coral, 14, 0.8);   // head and tail lights
    if (kind === 'taxi') { quad(g, -12, -67, 22, 8, PAL.paper2, 15, 0.8); rect(g, -78, -27, 156, 3, TY); for (i = -76; i < 76; i += 6) rect(g, i, -27, 3, 3, PAPER); }
    for (sg = -1; sg <= 1; sg += 2) {                       // wheels: the arch in the body's shade, a tyre with a brushed (medium) edge, a stone hub with its lower half turned from the sun
      P.paint(g, P.blobPts(sg * 48, -13.6, 16.4, 15.6, sg + 31, 14, 0.05), mixHex(dk, PAL.coolShade, 0.5), { seed: sg + 31, ragPx: 0.6, tracks: 0, amp: 0.4 });
      P.paint(g, P.blobPts(sg * 48, -12.6, 13, 12.8, sg + 33, 14, 0.04), TY, { seed: sg + 33, rag: 1, tracks: 0.3, dir: 0.6, amp: 0.5 });
      poly(g, P.blobPts(sg * 48, -12.6, 6.6, 6.5, sg + 35, 10, 0.05), ST[0]);
      poly(g, [sg * 48 - 6.4, -11, sg * 48 - 2, -9.6, sg * 48 + 6.2, -13.8, sg * 48 + 5.4, -8.8, sg * 48 + 1, -6.2, sg * 48 - 4.4, -7.6], ST[1]);
      poly(g, P.blobPts(sg * 48, -12.6, 2, 2, sg + 37, 7, 0.08), TY);
    }
    done(g, s);
  }
  /* Everything on the road is drawn at the size of a person at the front of the pavement (SS.W.CHAR_H x 1.1 = 121 units,
     about 1.7 m): a car is about 0.85 of that tall and 2.25 long, a cyclist about as tall as a person, so cars, bikes,
     Mom's car (vehicles.js), the food truck and the people all agree. */
  var CAR_K = 1.62, BIKE_K = 1.1;
  /* live: 1 = a vehicle takes the people's light (by hour, never by rain), art bible 2.6 */
  function carSprite(S, col, kind) { return S.sprite(176 * CAR_K, 82 * CAR_K, 88 * CAR_K, 74 * CAR_K, function (g) { g.scale(CAR_K, CAR_K); paintCar(g, col, kind); }, { live: 1 }); }
  /** a car on the road at (x, y), heading right (dir 1) or left, on its contact shadow */
  function putCar(ctx, im, x, y, dir, env) { contact(ctx, x, y + 2, 262, env); if (dir < 0) putFlip(ctx, im, x, y, 1); else put(ctx, im, x, y, 1); }
  /** a car's lights at night, for a car at x (wheels on y) heading dir: the road ahead a little lit, the lamp, the tail light. Dabs, no beams */
  function carLights(ctx, x, y, dir, a) {
    if (a <= 0.01) return;
    var k = CAR_K;
    glow(ctx, LAMP, x + dir * 124 * k, y - 7 * k, 58 * k, a * 0.5, 11 * k);
    glow(ctx, '#ffeec4', x + dir * 77 * k, y - 27 * k, 7 * k, a * 0.9);
    glow(ctx, PAL.coral, x - dir * 78 * k, y - 27 * k, 6 * k, a * 0.7);
  }
  /** someone on a bicycle: wheels on y = 0, heading right, in a box of 112 x 128 with the anchor at (56, 124). Plain cut
   *  shapes, then SS.Paint.lightSprite, as the people are painted: a helmet, a ponytail and a scarf in the wind */
  function paintCyclist(g) {
    var s = units(g), TY = PAL.indigo, FR = PAL.coral, ST = ART.tones('stone'), SKIN = '#e6b08a', SHIRT = ART.pig.cobalt.c, PANTS = ART.pig.cobalt.d, HAIR = PAL.umber, i, k;
    function lim(x0, y0, x1, y1, w, col, far) { P.limb(g, [x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, x1, y1], w, col, far); }
    lim(-14, -58, 6, -44, 8.5, mixHex(PANTS, TY, 0.4), 1); lim(6, -44, -15, -28, 8, mixHex(PANTS, TY, 0.4), 1);        // far leg
    for (i = -1; i <= 1; i += 2) {                        // wheels: 0.68 m across
      g.lineCap = 'butt'; g.strokeStyle = ST[1]; g.lineWidth = 0.8; g.beginPath();
      for (k = 0; k < 8; k++) { g.moveTo(i * 34, -21); g.lineTo(i * 34 + cos(k * PI / 4 + 0.2) * 17, -21 + sin(k * PI / 4 + 0.2) * 17); }
      g.stroke();
      g.beginPath(); g.arc(i * 34, -21, 18.6, 0, TAU); g.strokeStyle = TY; g.lineWidth = 3.6; g.stroke();
      g.beginPath(); g.arc(i * 34, -21, 18.9, PI * 1.05, PI * 1.5); g.strokeStyle = '#6a63a8'; g.lineWidth = 1.4; g.stroke();
      circ(g, i * 34, -21, 2.8, TY);
    }
    lim(-34, -21, -6, -21, 3.4, FR, 1); lim(-6, -21, -14, -54, 3.4, FR, 1); lim(-14, -54, -34, -21, 3.4, FR, 1);          // frame
    lim(-14, -54, 20, -57, 3.4, FR); lim(-6, -21, 20, -57, 3.4, FR); lim(20, -57, 34, -21, 3.2, FR);
    lim(20, -57, 18, -69, 2.8, ST[1], 1); lim(13, -69, 25, -68, 3, TY, 1);                                               // stem and bar
    lim(-6, -21, 4, -15, 2.4, ST[1], 1); lim(-6, -21, -15, -27, 2.4, ST[1], 1);                                           // cranks
    poly(g, [-25, -60, -8, -61, -6, -57, -22, -55], TY);                                                                 // saddle
    lim(-14, -59, 10, -47, 9, PANTS); lim(10, -47, 4, -17, 8.4, PANTS);                                                  // near leg
    g.save(); g.translate(5, -14.5); g.rotate(0.12); ell(g, 0, 0, 7.2, 3.6, PAL.paper2); ell(g, 2.6, -0.4, 4.2, 2.6, PAPER); g.restore();   // a bean of a shoe
    poly(g, [-21, -58, -17, -73, -2, -90, 12, -93, 17, -84, 6, -72, -6, -55], SHIRT);                                    // the back, leaning into the ride
    lim(9, -86, 17, -76, 6.2, SHIRT); lim(17, -76, 21, -69.5, 5.6, SHIRT);                                               // near arm
    circ(g, 21.5, -68.6, 3.5, SKIN);                                                                                     // a mitten of a hand on the bar
    mark(g, -2, -89, 30, 4.4, 0.16, PAL.mustard); mark(g, -5, -84, 22, 3.4, 0.5, mixHex(PAL.mustard, PAL.lemonDeep, 0.5));   // the scarf, flying
    poly(g, [5, -94, 15, -96, 17, -89, 8, -86], PAL.mustard);
    lim(8, -103, -3, -101, 5, HAIR); lim(-3, -101, -11, -95, 3.6, HAIR);                                                 // the ponytail
    circ(g, 16, -101, 10.2, SKIN);                                                                                       // the head
    g.beginPath(); g.arc(16, -102.5, 11.4, PI * 0.98, TAU + 0.06); g.closePath(); g.fillStyle = PAL.berry; g.fill();     // the helmet, its peak, a paper band
    poly(g, [24, -104, 31, -102.4, 26, -100.6], PAL.berry); mark(g, 14, -108.6, 15, 1.5, -0.1, PAPER);
    ell(g, 21.4, -98.6, 1.1, 2, PAL.ink);                                                                                // a tall bean of an eye
    P.lightSprite(g.canvas, { rim: 0.45, tex: 0.12, shade: 0.2, fade: [0.15, 0.8] });
    done(g, s);
  }
  function bikeSprite(S) { return S.sprite(112 * BIKE_K, 128 * BIKE_K, 56 * BIKE_K, 124 * BIKE_K, function (g) { g.scale(BIKE_K, BIKE_K); paintCyclist(g); }, { live: 1 }); }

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
      ctx.globalAlpha = day; ctx.fillStyle = lit([PAL.coral, PAPER, PAL.sky, PAL.mustard][k % 4]);
      ctx.beginPath(); ctx.ellipse(x - 2.4 * u, y - 1, 2.8 * u + 0.3, 3.2, -0.3, 0, TAU); ctx.ellipse(x + 2.4 * u, y - 1, 2.8 * u + 0.3, 3.2, 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = lit(PAL.ink); ctx.fillRect(x - 0.4, y - 3, 0.8, 5);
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
  var BLOOMS = [PAL.coral, PAL.mustard, ART.pig.rose.c, PAPER, ART.pig.shade.c, ART.pig.coral.c];

  /** a street lamp, base at 0,0, lantern at (18, -139). Metal: one dark tone cut crisp, one hard stripe of paper down the
   *  sun side, one of the shadow violet down the other. kind = 'street' | 'city' | 'beach' */
  function paintLamp(g, kind) {
    var c = kind === 'city' ? '#49456f' : kind === 'beach' ? PAL.skyDeep : ART.tones('viridian')[2];
    quad(g, -4.6, -8, 9.2, 8, c, 3, 0.8); poly(g, [-2.5, -7, -1.9, -132, 1.9, -132, 2.5, -7], c);
    rect(g, -1.5, -128, 0.9, 117, PAPER); rect(g, 0.8, -131, 1.3, 123, PAL.coolShade);
    quad(g, -3.5, -74, 7, 3, c, 4, 0.5); rect(g, -3.3, -71.4, 6.8, 0.8, PAL.coolShade);
    g.strokeStyle = c; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -130); g.quadraticCurveTo(0, -152, 18, -152); g.stroke(); g.lineCap = 'butt';
    poly(g, [10, -150, 26, -150, 23, -146, 13, -146], c);
    poly(g, [12.5, -146, 23.5, -146, 21.5, -133, 14.5, -133], PAL.paper2); poly(g, [12.5, -146, 16.6, -146, 16.9, -133, 14.5, -133], PAPER);
    rect(g, 13.5, -133, 9, 2, c); rect(g, 17.4, -146, 1.1, 13, c);
  }
  /** a lamp's light at night: a soft dab of lamp colour round the lantern and a touch on the lantern itself; on a wet night
   *  its streak in the pavement at py. The pool on the ground is the strip's own (S.wash): no cone, no beam */
  function lampGlow(ctx, x, y, a, py) {
    if (a <= 0.01) return;
    glow(ctx, LAMP, x, y, 46, a * 0.5); glow(ctx, '#ffeec4', x, y + 3, 9, a * 0.9);
    if (py && LT.wet > 0.05) glow(ctx, LAMP, x, py + 34, 9, a * LT.wet * 0.6, 54);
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
    onGround(S, function (S, a, b) { for (var i = floor((a - x0) / gap) - 1; x0 + i * gap < b + 200; i++) S.wash(x0 + i * gap + 18, 30, 165, 38, LAMP, 0.85, 0.3); });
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
  var add = { rect: rect, rr: rr, poly: poly, circ: circ, ell: ell, seg: seg, vgrad: vgrad, hgrad: hgrad, mark: mark, quad: quad,
    speckle: speckle, ridgeY: ridgeY, ridge: ridge, ridgeTop: ridgeTop, LEAF: LEAF, FOL: FOL, fol: fol, hazePal: hazePal, crown: crown,
    paintLeafy: paintLeafy, treeSprite: treeSprite, bush: bush, tuft: tuft, flowers: flowers, hedge: hedge,
    pickets: pickets, win: win, wallOf: wallOf, roofOf: roofOf, boardsOf: boardsOf, tilesOf: tilesOf, chimneyOf: chimneyOf, doorOf: doorOf, paintCar: paintCar, CAR_K: CAR_K, BIKE_K: BIKE_K, carSprite: carSprite, paintCyclist: paintCyclist, bikeSprite: bikeSprite,
    putCar: putCar, carLights: carLights, flock: flock, butterflies: butterflies, smoke: smoke, calmAt: calmAt,
    BLOOMS: BLOOMS, paintLamp: paintLamp, lampGlow: lampGlow, wetTwin: wetTwin, lampRow: lampRow, treeRow: treeRow,
    flag: flag, beamSpr: beamSpr };
  for (var name in add) K[name] = add[name];
})();
