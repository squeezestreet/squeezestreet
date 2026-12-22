/* Squeeze Street — vehicles-postcards.js: the nine campaign postcards (home, maple, pines, dust, sunport, harbor,
 * capitol, bloom, neon). It loads after js/vehicles.js and adds
 *   SS.Vehicles.drawPostcard(ctx, w, h, cityId, t, look, opts)   a live scene of the truck in a city (campaign screen)
 *       opts { status 'trading'|'travelling'|'parked' (default: read from the state), weather {type}, reduced }
 * The truck and the little people come from js/vehicles.js (SS.Vehicles.drawTruck and SS.Vehicles.kit).
 */
(function () {
  'use strict';
  var SS = window.SS, DATA = SS.DATA, ART = SS.ART, PAL = ART.pal, INK = ART.ink, TAU = Math.PI * 2;
  var tint = ART.tint, shade = ART.shade, hash = SS.hash;
  var K = SS.Vehicles.kit, drawTruck = SS.Vehicles.drawTruck;
  var rr = K.rr, glow = K.glow, person = K.person, wheel = K.wheel, WHEEL_R = K.WHEEL_R;

  /* ------------------------------------------------------------------ campaign postcards
     Each city is three pictures painted once per size: the backdrop (sky to road), a roadside strip and a pavement strip.
     The two strips tile sideways, so while the truck travels they scroll past it at two speeds. They are painted like the
     street itself: soft shapes without outlines, lit from the upper left, so the inked truck and people stand out in front. */
  var HZ = 0.6, R0 = 0.66, R1 = 0.84, TRUCK_AT = 0.81, FEET = 0.94;
  var pc = {}, pcKeys = [];
  function sheet(key, w, h, dpr, paint) {
    var c = pc[key], g;
    if (c) return c;
    c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
    g = c.getContext('2d'); g.scale(dpr, dpr); g.lineJoin = 'round'; g.lineCap = 'round';
    try { paint(g, w, h); } catch (e) { if (window.console) console.error('[SS.Vehicles] postcard paint failed', key, e); }
    pc[key] = c; pcKeys.push(key);
    if (pcKeys.length > 12) delete pc[pcKeys.shift()];                 // four cities' worth: ~1.4 MB a sheet at 2x
    return c;
  }
  var DIM = 'rgba(27,31,59,.13)', LITE = 'rgba(255,255,255,.3)', GRASS = '#8fcf6e', TRUNK = '#7a5238';
  var WALLS = ['#f7e7b4', '#cfe6d2', '#c9dff0', '#f5cdb4'], ROOFS = ['#b7694f', '#6f7f93', '#8b6c58', '#55838a'];   // Maple Street's own (loc-street.js)
  function fill(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  function disc(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function poly(g, col, pts) { g.fillStyle = col; g.beginPath(); for (var i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }
  function vg(g, y0, y1, a, b, c) {
    var gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, a); gr.addColorStop(c ? 0.6 : 1, b); if (c) gr.addColorStop(1, c);
    return gr;
  }
  function halo(g, x, y, r, rgb, a) {
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  /** the sky, and the sun in it: up and to the left, like the light everywhere else */
  function sky(g, w, h, a, b, c, sunCol, sx, sy) {
    g.fillStyle = vg(g, 0, h * HZ, a, b, c); g.fillRect(0, 0, w, h * HZ + 2);
    sx = w * (sx || 0.12); sy = h * (sy || 0.14);
    halo(g, sx, sy, h * 0.36, '255,246,208', 0.6); disc(g, sx, sy, h * 0.052, sunCol || '#fff6cf');
  }
  /** a puffy cloud with a flat, cooler underside */
  function cloud(g, x, y, s, col, under) {
    g.save(); g.beginPath(); g.rect(x - s * 2, y - s * 2, s * 4, s * 2.36); g.clip();
    for (var p = 0; p < 2; p++) {
      g.fillStyle = p ? col : under; g.beginPath();
      g.arc(x - s * 0.72, y + (p ? -s * 0.06 : s * 0.1), s * 0.46, 0, TAU); g.arc(x - s * 0.1, y + (p ? -s * 0.34 : -s * 0.04), s * 0.7, 0, TAU); g.arc(x + s * 0.72, y + (p ? -s * 0.14 : s * 0.1), s * 0.52, 0, TAU);
      g.rect(x - s * 1.1, y + (p ? -s * 0.1 : 0), s * 2.3, s * 0.4);
      g.fill();
    }
    g.restore();
  }
  /** rolling hills; rim = a lighter colour along the crest where the sun catches it */
  function hills(g, w, base, amp, wl, seed, col, bot, rim) {
    for (var p = rim ? 0 : 1; p < 2; p++) {
      g.beginPath(); g.moveTo(0, bot);
      for (var x = 0; x <= w + 6; x += 6) g.lineTo(x, base + p * 2.5 - amp * (0.5 + 0.35 * Math.sin(x / wl * TAU + seed) + 0.15 * Math.sin(x / wl * 7.3 + seed * 3)));
      g.lineTo(w, bot); g.closePath(); g.fillStyle = p ? col : rim; g.fill();
    }
  }
  /** a round tree or bush: a canopy with a lit crown up left and a shaded underside down right */
  function canopy(g, x, y, r, leaf) {
    for (var p = 0; p < 2; p++) {
      var d = p ? 0 : r * 0.14;
      g.fillStyle = p ? leaf : shade(leaf, 0.28); g.beginPath();
      g.arc(x + d, y + d, r, 0, TAU); g.arc(x - r * 0.72 + d, y + r * 0.34 + d, r * 0.66, 0, TAU); g.arc(x + r * 0.74 + d, y + r * 0.3 + d, r * 0.7, 0, TAU); g.fill();
    }
    disc(g, x - r * 0.3, y - r * 0.28, r * 0.5, tint(leaf, 0.26));
  }
  function tree(g, x, y, s, leaf) {
    fill(g, TRUNK, x - s * 0.06, y - s * 0.5, s * 0.12, s * 0.5); fill(g, DIM, x, y - s * 0.5, s * 0.06, s * 0.5);
    canopy(g, x, y - s * 0.7, s * 0.3, leaf);
  }
  function pine(g, x, y, s, col) {
    fill(g, '#6b4a3a', x - s * 0.06, y - s * 0.24, s * 0.12, s * 0.24);
    for (var i = 0; i < 3; i++) {
      var ty = y - s * (1.22 - i * 0.28), by = y - s * (0.52 - i * 0.2), hw = s * (0.27 + i * 0.1);
      poly(g, col, [x, ty, x + hw, by, x - hw, by]);
      poly(g, tint(col, 0.2), [x, ty, x - hw, by, x - hw * 0.25, by]);                             // the side the sun is on
    }
  }
  function pane(g, x, y, w, h, glass, frame) {
    fill(g, frame || '#ffffff', x - 1.5, y - 1.5, w + 3, h + 3); fill(g, glass, x, y, w, h);
    poly(g, 'rgba(255,255,255,.4)', [x, y + h * 0.7, x + w * 0.6, y, x + w * 0.9, y, x, y + h]);    // glass: a diagonal glint
    fill(g, frame || '#ffffff', x + w / 2 - 0.6, y, 1.2, h);
  }
  /** a house like the ones on Maple Street: boards, a shaded side, a roof lit on its left slope, framed windows and a door */
  function house(g, x, top, w, bot, wall, roof, door) {
    var hh = bot - top, rh = hh * 0.5, i;
    fill(g, shade(roof, 0.3), x + w * 0.68, top - rh * 0.8, w * 0.1, rh * 0.6);                    // chimney
    fill(g, wall, x, top, w, hh);
    g.fillStyle = 'rgba(27,31,59,.07)'; for (i = top + 4; i < bot; i += 4.5) g.fillRect(x, i, w, 0.9);
    fill(g, DIM, x + w * 0.74, top, w * 0.26, hh);
    poly(g, roof, [x - w * 0.08, top + 1, x + w * 0.5, top - rh, x + w * 1.08, top + 1]);
    poly(g, 'rgba(27,31,59,.16)', [x + w * 0.5, top - rh, x + w * 1.08, top + 1, x + w * 0.5, top + 1]);
    poly(g, LITE, [x - w * 0.08, top + 1, x + w * 0.5, top - rh, x + w * 0.5, top - rh + 4.5, x - w * 0.08 + 8, top + 1]);
    fill(g, 'rgba(27,31,59,.16)', x, top + 1, w, 2.5);                                              // the eaves' shade
    pane(g, x + w * 0.12, top + hh * 0.2, w * 0.22, hh * 0.34, '#9fc3d8'); pane(g, x + w * 0.66, top + hh * 0.2, w * 0.22, hh * 0.34, '#8eb4cc');
    fill(g, '#ffffff', x + w * 0.41, bot - hh * 0.56, w * 0.18, hh * 0.56); fill(g, door, x + w * 0.43, bot - hh * 0.52, w * 0.14, hh * 0.52);
    disc(g, x + w * 0.545, bot - hh * 0.26, 1.1, PAL.lemon);
  }
  function windows(g, x, y, w, h, cols, rows, col, seed) {
    var cw = w / (cols * 2 + 1), rh = h / (rows * 2 + 1);
    for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) { g.fillStyle = typeof col === 'function' ? col(hash(seed + i * 31 + j * 7)) : col; g.fillRect(x + cw * (1 + i * 2), y + rh * (1 + j * 2), cw, rh); }
  }
  /** a city block: a lit left edge, a shaded right side, a parapet and rows of windows */
  function tower(g, x, top, w, bot, wall, glass, seed, cols) {
    var hh = bot - top;
    fill(g, wall, x, top, w, hh); fill(g, tint(wall, 0.2), x, top, w * 0.1, hh); fill(g, shade(wall, 0.22), x + w * 0.8, top, w * 0.2, hh);
    fill(g, shade(wall, 0.34), x - 1, top, w + 2, 2.5);
    windows(g, x + w * 0.08, top + 3, w * 0.74, hh - 4, cols, Math.max(2, Math.round(hh / 11)), glass, seed);
  }
  function lamp(g, x, y, s, col, head) {
    fill(g, col, x - s * 0.022, y - s, s * 0.044, s); fill(g, col, x - s * 0.05, y - s * 0.05, s * 0.1, s * 0.05);
    g.strokeStyle = col; g.lineWidth = Math.max(1.2, s * 0.036); g.beginPath(); g.moveTo(x, y - s * 0.97); g.quadraticCurveTo(x + s * 0.02, y - s * 1.07, x + s * 0.15, y - s * 1.05); g.stroke();
    fill(g, col, x + s * 0.09, y - s * 1.07, s * 0.14, s * 0.035); fill(g, head || '#fff4c4', x + s * 0.1, y - s * 1.035, s * 0.12, s * 0.055);
  }
  /** paint fn(dx) at 0, -w and +w so anything crossing an edge wraps around */
  function tiled(w, fn) { fn(0); fn(-w); fn(w); }
  /** the strip of ground between the scenery and the road, lit along its top edge */
  function verge(g, w, h, col) { fill(g, col, 0, h * HZ, w, h * (R0 - HZ)); fill(g, tint(col, 0.25), 0, h * HZ, w, 1.6); }
  function road(g, w, h, kerb, col, mark) {
    g.fillStyle = vg(g, h * R0, h * R1, shade(col, 0.14), tint(col, 0.08)); g.fillRect(0, h * R0, w, h * (R1 - R0));
    fill(g, 'rgba(27,31,59,.2)', 0, h * R0, w, h * 0.012);
    if (mark) for (var x = 0; x < w; x += w / 8) fill(g, mark, x + w * 0.02, h * (R0 + R1) / 2 - 1.5, w * 0.06, 3);
    fill(g, kerb, 0, h * R1, w, h * 0.022); fill(g, LITE, 0, h * R1, w, 1.2);
  }
  function walk(g, w, h, col, joint) {
    var y = h * (R1 + 0.022);
    g.fillStyle = vg(g, y, h, tint(col, 0.12), shade(col, 0.1)); g.fillRect(0, y, w, h - y);
    g.fillStyle = joint; for (var x = 0; x < w; x += w / 10) g.fillRect(x, y, 1.5, h);
    fill(g, LITE, 0, y, w, 1.2);
  }
  function mesa(g, w, h, x0, x1, top, col) {                                                       // flat-topped rock: bands of strata, the right flank in shade
    var a = w * x0, b = w * x1, t = h * top, y = h * HZ, in1 = (b - a) * 0.12, i;
    poly(g, col, [a, y, a + in1, t, b - in1, t, b, y]);
    g.fillStyle = 'rgba(120,50,20,.16)'; for (i = 1; i < 4; i++) g.fillRect(a, t + (y - t) * i / 4, b - a, 2);
    poly(g, 'rgba(90,30,40,.2)', [b - in1 * 2.4, t, b - in1, t, b, y, b - in1 * 1.2, y]);
    poly(g, 'rgba(255,240,200,.35)', [a + in1, t, b - in1, t, b - in1 - 2, t + 2.5, a + in1 - 1, t + 2.5]);
  }
  function tent(g, h, x, s, a, b) {                                                               // a striped big top: shaded on its right, a pennant on the pole
    var y = h * HZ, i;
    for (i = 0; i < 6; i++) poly(g, i % 2 ? b : a, [x, y - s, x - s * 0.7 + i * s * 0.2333, y - s * 0.28, x - s * 0.7 + (i + 1) * s * 0.2333, y - s * 0.28]);
    for (i = 0; i < 6; i++) fill(g, i % 2 ? a : b, x - s * 0.7 + i * s * 0.2333, y - s * 0.28, s * 0.2333 + 0.5, s * 0.28);
    poly(g, 'rgba(27,31,59,.16)', [x, y - s, x + s * 0.7, y - s * 0.28, x + s * 0.7, y, x + s * 0.1, y, x + s * 0.1, y - s * 0.28]);
    fill(g, 'rgba(27,31,59,.14)', x - s * 0.7, y - s * 0.28, s * 1.4, 2);
    fill(g, PAL.inkSoft, x - 0.8, y - s * 1.22, 1.6, s * 0.22); poly(g, PAL.berry, [x + 1, y - s * 1.22, x + s * 0.22, y - s * 1.16, x + 1, y - s * 1.1]);
  }
  // per city: night (0..1, lights the truck), back(g,w,h), side(g,w,h,dx) roadside strip, front(g,w,h) pavement, live(ctx,w,h,t) moving bits,
  // cloud / under (cloud colours when the sky is not blue), sun [x, y] (where back painted it, when not the usual spot)
  var CITY = {
    home: { back: function (g, w, h) {
      sky(g, w, h, '#58b9f5', '#cdeeff');
      hills(g, w, h * 0.5, h * 0.12, w * 0.7, 1, '#a9d6a0', h, '#c8e8b8'); hills(g, w, h * 0.55, h * 0.06, w * 0.4, 2, '#93c98a', h);
      tree(g, w * 0.305, h * 0.6, h * 0.42, '#4f9a55'); tree(g, w * 0.99, h * 0.6, h * 0.36, '#5aa860');
      for (var i = 0; i < 3; i++) house(g, w * (0.035 + i * 0.345), h * 0.38, w * 0.23, h * HZ, WALLS[i], ROOFS[i], ROOFS[(i + 2) % 4]);
      verge(g, w, h, GRASS);
      fill(g, '#ffffff', 0, h * 0.573, w, h * 0.011); for (var p = 0, pw = w / 64; p < w; p += pw) { fill(g, '#ffffff', p, h * 0.552, pw * 0.5, h * 0.056); fill(g, 'rgba(27,31,59,.12)', p + pw * 0.36, h * 0.556, pw * 0.14, h * 0.05); }   // the picket fence
      road(g, w, h, '#efe9dd', '#626a77', '#f2d36b');
    }, side: function (g, w, h, dx) {
      canopy(g, dx + w * 0.3, h * 0.615, h * 0.04, '#4f9a55'); lamp(g, dx + w * 0.62, h * R0, h * 0.28, '#2f4a3c'); canopy(g, dx + w * 0.9, h * 0.62, h * 0.034, '#5aa860');
      fill(g, PAL.inkSoft, dx + w * 0.06, h * (R0 - 0.07), 2, h * 0.07); fill(g, PAL.coral, dx + w * 0.045, h * (R0 - 0.1), w * 0.034, h * 0.04); fill(g, LITE, dx + w * 0.045, h * (R0 - 0.1), w * 0.034, 1.5);   // a mailbox
    }, front: function (g, w, h) { walk(g, w, h, '#ddd6ca', 'rgba(110,102,90,.35)'); } },

    maple: { back: function (g, w, h) {
      sky(g, w, h, '#69bbf0', '#e4f4ff'); hills(g, w, h * 0.42, h * 0.16, w * 0.9, 4, '#9bc28c', h, '#bcdcae');
      poly(g, '#a9b4a4', [w * 0.66, h * 0.6, w * 0.7, h * 0.4, w * 0.74, h * 0.36, w * 0.76, h * 0.26, w * 0.9, h * 0.24, w * 0.93, h * 0.33, w * 0.98, h * 0.38, w * 1.01, h * 0.6]);   // the cliff and its falls
      poly(g, tint('#a9b4a4', 0.25), [w * 0.66, h * 0.6, w * 0.7, h * 0.4, w * 0.74, h * 0.36, w * 0.76, h * 0.26, w * 0.795, h * 0.255, w * 0.775, h * 0.6]); poly(g, DIM, [w * 0.855, h * 0.246, w * 0.9, h * 0.24, w * 0.93, h * 0.33, w * 0.98, h * 0.38, w * 1.01, h * 0.6, w * 0.855, h * 0.6]);
      canopy(g, w * 0.775, h * 0.235, h * 0.03, '#5aa860'); canopy(g, w * 0.89, h * 0.215, h * 0.036, '#4f9a55'); canopy(g, w * 0.72, h * 0.36, h * 0.026, '#5aa860');
      g.fillStyle = vg(g, h * 0.25, h * 0.6, '#d6f0ff', '#6fc0f0'); g.fillRect(w * 0.805, h * 0.25, w * 0.045, h * 0.36);
      g.fillStyle = 'rgba(255,255,255,.85)'; for (var k = 0; k < 4; k++) g.fillRect(w * 0.811 + k * w * 0.01, h * 0.265, 1.4, h * 0.3);
      disc(g, w * 0.805, h * 0.6, h * 0.03, '#ffffff'); disc(g, w * 0.83, h * 0.595, h * 0.038, '#ffffff'); disc(g, w * 0.855, h * 0.6, h * 0.028, '#ffffff');
      fill(g, '#f3ecdc', w * 0.275, h * 0.22, w * 0.05, h * 0.38); fill(g, DIM, w * 0.31, h * 0.22, w * 0.015, h * 0.38);                        // the church, clear of whatever rides on the truck's roof
      poly(g, '#7d6180', [w * 0.268, h * 0.225, w * 0.3, h * 0.09, w * 0.332, h * 0.225]); poly(g, LITE, [w * 0.268, h * 0.225, w * 0.3, h * 0.09, w * 0.302, h * 0.12, w * 0.28, h * 0.225]);
      disc(g, w * 0.3, h * 0.3, h * 0.018, '#8eb4cc');
      var cols = ['#c9634f', '#f3e2c0', '#e9b93a', '#5f9e55'], xs = [0.02, 0.2, 0.575, 0.93];
      for (var i = 0; i < 4; i++) {                                                                                                          // shop fronts with striped awnings
        var x = w * xs[i], bw = w * 0.17, by = h * (0.35 + 0.04 * (i % 2));
        fill(g, cols[i], x, by, bw, h * HZ - by); fill(g, DIM, x + bw * 0.78, by, bw * 0.22, h * HZ - by); fill(g, shade(cols[i], 0.3), x - 1, by, bw + 2, 3);
        windows(g, x, by + 4, bw * 0.8, h * 0.1, 3, 1, '#fff4d6', i);
        fill(g, '#fff4d6', x + bw * 0.1, h * 0.535, bw * 0.34, h * 0.05); fill(g, shade(cols[i], 0.4), x + bw * 0.56, h * 0.53, bw * 0.2, h * 0.07);
        for (var s = 0; s < 6; s++) fill(g, s % 2 ? '#ffffff' : cols[(i + 2) % 4], x + s * bw / 6, h * 0.49, bw / 6 + 0.5, h * 0.035);
        fill(g, 'rgba(27,31,59,.18)', x, h * 0.525, bw, 2);
      }
      verge(g, w, h, GRASS); road(g, w, h, '#efe2cc', '#5f6672', '#f2d36b');
    }, side: function (g, w, h, dx) {
      tree(g, dx + w * 0.2, h * R0, h * 0.22, '#e2574c'); lamp(g, dx + w * 0.55, h * R0, h * 0.26, '#2f3a6b'); tree(g, dx + w * 0.85, h * R0, h * 0.2, '#f08a3c');
    }, front: function (g, w, h) { walk(g, w, h, '#e3d5c2', 'rgba(140,100,70,.3)'); } },

    pines: { back: function (g, w, h) {
      sky(g, w, h, '#7cc0ee', '#eaf7ff');
      var pk = [[0.22, 0.14], [0.62, 0.08]], rock = '#aebfdc';
      poly(g, rock, [-10, h * 0.5, w * 0.22, h * 0.14, w * 0.42, h * 0.42, w * 0.62, h * 0.08, w * 0.9, h * 0.4, w + 10, h * 0.3, w + 10, h * 0.6, -10, h * 0.6]);
      pk.forEach(function (p) {
        poly(g, 'rgba(60,70,120,.18)', [w * p[0], h * p[1], w * (p[0] + 0.2), h * (p[1] + 0.28), w * (p[0] + 0.03), h * (p[1] + 0.34)]);   // the far side of each peak
        poly(g, '#ffffff', [w * p[0], h * p[1], w * (p[0] + 0.07), h * (p[1] + 0.1), w * (p[0] + 0.02), h * (p[1] + 0.08), w * (p[0] - 0.03), h * (p[1] + 0.11), w * (p[0] - 0.07), h * (p[1] + 0.1)]);
        poly(g, 'rgba(120,140,190,.3)', [w * p[0], h * p[1], w * (p[0] + 0.07), h * (p[1] + 0.1), w * (p[0] + 0.02), h * (p[1] + 0.08)]);
      });
      fill(g, 'rgba(255,255,255,.3)', 0, h * 0.44, w, h * 0.07);                                                                              // haze in the valley
      hills(g, w, h * 0.5, h * 0.1, w * 0.5, 3, '#8ea6c8', h, '#a9bedb');
      for (var i = 0; i < 24; i++) pine(g, (i + 0.5) * w / 24, h * (0.6 + hash(i) * 0.02), h * (0.12 + hash(i + 9) * 0.06), i % 3 ? '#2f6a4f' : '#3f7d5c');
      fill(g, '#8a5a3c', w * 0.035, h * 0.47, w * 0.15, h * 0.13); g.fillStyle = 'rgba(27,31,59,.16)'; for (var l = 0; l < 4; l++) g.fillRect(w * 0.035, h * (0.495 + l * 0.03), w * 0.15, 1.2);   // a log cabin
      poly(g, '#5d4037', [w * 0.02, h * 0.475, w * 0.11, h * 0.39, w * 0.2, h * 0.475]); poly(g, LITE, [w * 0.02, h * 0.475, w * 0.11, h * 0.39, w * 0.112, h * 0.41, w * 0.04, h * 0.475]);
      fill(g, '#ffd98f', w * 0.06, h * 0.5, w * 0.035, h * 0.05); fill(g, '#5d4037', w * 0.12, h * 0.51, w * 0.03, h * 0.09);
      verge(g, w, h, '#7fb069'); road(g, w, h, '#c9c0a8', '#59606b', '#ffffff');
    }, side: function (g, w, h, dx) {
      pine(g, dx + w * 0.12, h * R0, h * 0.3, '#2c6a48'); pine(g, dx + w * 0.2, h * R0, h * 0.22, '#3f8a55');
      pine(g, dx + w * 0.58, h * R0, h * 0.34, '#2c6a48'); pine(g, dx + w * 0.86, h * R0, h * 0.24, '#3f8a55');
    }, front: function (g, w, h) { walk(g, w, h, '#b9a47e', 'rgba(90,70,40,.25)'); } },

    dust: { cloud: '#fff0dc', under: '#f7c9a2', sun: [0.15, 0.3], back: function (g, w, h) {
      sky(g, w, h, '#ff9d5c', '#ffd49a', '#ffe9c0', '#fff3cf', 0.15, 0.3);
      poly(g, '#f3bd8f', [w * 0.4, h * 0.6, w * 0.44, h * 0.47, w * 0.52, h * 0.47, w * 0.55, h * 0.6]); poly(g, '#f3bd8f', [w * 0.74, h * 0.6, w * 0.77, h * 0.44, w * 0.83, h * 0.44, w * 0.86, h * 0.6]);   // far buttes in the haze
      mesa(g, w, h, 0, 0.27, 0.35, '#e8a06a'); mesa(g, w, h, 0.56, 0.74, 0.42, '#e8a06a'); mesa(g, w, h, 0.29, 0.5, 0.27, '#c8643c'); mesa(g, w, h, 0.84, 1.02, 0.38, '#c8643c');
      verge(g, w, h, '#f0c987');
      g.fillStyle = 'rgba(150,90,40,.3)'; for (var i = 0; i < 14; i++) g.fillRect(hash(i + 60) * w, h * (HZ + 0.012 + hash(i + 61) * 0.035), 3 + hash(i + 62) * 4, 1.4);   // pebbles
      road(g, w, h, '#e8cfa0', '#a89478', '#f6e7c4');
    }, side: function (g, w, h, dx) {
      var cactus = function (x, s) {
        var y = h * R0, c = '#4e9a5a';
        g.fillStyle = c; rr(g, x - s * 0.08, y - s, s * 0.16, s, s * 0.08); g.fill();
        rr(g, x - s * 0.3, y - s * 0.7, s * 0.12, s * 0.36, s * 0.06); g.fill(); fill(g, c, x - s * 0.3, y - s * 0.42, s * 0.3, s * 0.1);
        rr(g, x + s * 0.18, y - s * 0.82, s * 0.12, s * 0.4, s * 0.06); g.fill(); fill(g, c, x, y - s * 0.5, s * 0.3, s * 0.1);
        fill(g, LITE, x - s * 0.055, y - s * 0.94, s * 0.04, s * 0.88); fill(g, DIM, x + s * 0.02, y - s * 0.94, s * 0.06, s * 0.94);
        disc(g, x, y - s, s * 0.05, PAL.berry);                                                       // in flower
      };
      cactus(dx + w * 0.16, h * 0.24); cactus(dx + w * 0.86, h * 0.3);
      for (var i = 0; i < 3; i++) { fill(g, '#8a6a4c', dx + w * (0.36 + i * 0.07), h * (R0 - 0.07), 3, h * 0.07); fill(g, DIM, dx + w * (0.36 + i * 0.07) + 1.8, h * (R0 - 0.07), 1.2, h * 0.07); }
      fill(g, '#8a6a4c', dx + w * 0.36, h * (R0 - 0.06), w * 0.14 + 3, 2); fill(g, '#8a6a4c', dx + w * 0.36, h * (R0 - 0.035), w * 0.14 + 3, 2);
    }, front: function (g, w, h) { walk(g, w, h, '#f2d49b', 'rgba(160,110,50,.2)'); } },

    sunport: { back: function (g, w, h) {
      sky(g, w, h, '#4fc0f5', '#d6f3ff');
      poly(g, '#8fc7a4', [w * 0.84, h * 0.44, w * 0.9, h * 0.38, w * 0.97, h * 0.4, w + 4, h * 0.36, w + 4, h * 0.44]);                          // a headland
      g.fillStyle = vg(g, h * 0.44, h * 0.56, '#7fd4f0', '#2fa8d8'); g.fillRect(0, h * 0.44, w, h * 0.12); fill(g, 'rgba(255,255,255,.5)', 0, h * 0.44, w, 1.4);
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.8; g.beginPath();
      for (var i = 0; i < 11; i++) { var x = hash(i + 40) * w, y = h * (0.465 + hash(i + 50) * 0.075); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - 3, x + 12, y); } g.stroke();
      poly(g, '#ffffff', [w * 0.69, h * 0.44, w * 0.79, h * 0.44, w * 0.775, h * 0.47, w * 0.705, h * 0.47]); poly(g, '#ffffff', [w * 0.74, h * 0.3, w * 0.74, h * 0.43, w * 0.7, h * 0.43]);   // a sailing boat
      poly(g, PAL.coral, [w * 0.745, h * 0.32, w * 0.745, h * 0.43, w * 0.785, h * 0.43]);
      fill(g, '#f6dc9c', 0, h * 0.56, w, h * (R0 - 0.56)); fill(g, '#fff0c4', 0, h * 0.56, w, 2); fill(g, 'rgba(255,255,255,.7)', 0, h * 0.555, w, 1.5);
      for (var u = 0; u < 4; u++) {                                                                                                          // beach umbrellas
        var ux = w * (0.08 + u * 0.27), c = u % 2 ? PAL.berry : PAL.lemon;
        fill(g, '#ffffff', ux, h * 0.5, 2, h * 0.09); g.beginPath(); g.arc(ux + 1, h * 0.505, w * 0.042, Math.PI, TAU); g.fillStyle = c; g.fill();
        g.beginPath(); g.moveTo(ux + 1, h * 0.505); g.arc(ux + 1, h * 0.505, w * 0.042, -Math.PI * 0.42, 0); g.closePath(); g.fillStyle = shade(c, 0.25); g.fill();
        g.beginPath(); g.moveTo(ux + 1, h * 0.505); g.arc(ux + 1, h * 0.505, w * 0.042, Math.PI * 1.25, Math.PI * 1.5); g.closePath(); g.fillStyle = '#ffffff'; g.fill();
        g.fillStyle = 'rgba(27,31,59,.14)'; g.beginPath(); g.ellipse(ux + w * 0.02, h * 0.595, w * 0.035, h * 0.008, 0, 0, TAU); g.fill();
      }
      road(g, w, h, '#e9d7b0', '#6f7682', '#ffffff');
    }, side: function (g, w, h, dx) {
      var palm = function (x, s) {
        var y = h * R0, tx = x + s * 0.1, ty = y - s, k, a;
        g.strokeStyle = '#a5743f'; g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.2, y - s * 0.5, tx, ty); g.stroke();
        g.strokeStyle = 'rgba(27,31,59,.18)'; g.lineWidth = s * 0.025; g.beginPath(); g.moveTo(x + s * 0.03, y); g.quadraticCurveTo(x + s * 0.23, y - s * 0.5, tx + s * 0.03, ty); g.stroke();
        for (k = 0; k < 6; k++) { a = -Math.PI * (0.04 + k * 0.184); g.fillStyle = k < 3 ? '#2c8a4c' : '#3fb565'; g.beginPath(); g.ellipse(tx + Math.cos(a) * s * 0.22, ty + Math.sin(a) * s * 0.1 + s * 0.04, s * 0.27, s * 0.06, a + Math.PI / 2 + 1.42, 0, TAU); g.fill(); }
        disc(g, tx - s * 0.02, ty + s * 0.03, s * 0.04, '#6b4a3a'); disc(g, tx + s * 0.04, ty + s * 0.05, s * 0.035, '#7a5238');
      };
      palm(dx + w * 0.2, h * 0.34); palm(dx + w * 0.85, h * 0.3);
      fill(g, '#8a6a4c', dx + w * 0.468, h * (R0 - 0.07), 2, h * 0.07); fill(g, '#8a6a4c', dx + w * 0.51, h * (R0 - 0.07), 2, h * 0.07);       // the lifeguard's hut
      fill(g, '#ffffff', dx + w * 0.46, h * (R0 - 0.15), w * 0.06, h * 0.085); fill(g, DIM, dx + w * 0.505, h * (R0 - 0.15), w * 0.015, h * 0.085);
      fill(g, PAL.coral, dx + w * 0.452, h * (R0 - 0.172), w * 0.076, h * 0.026); fill(g, LITE, dx + w * 0.452, h * (R0 - 0.172), w * 0.076, 1.5);
    }, front: function (g, w, h) {                                                                                                           // a boardwalk: planks with grain
      var y = h * (R1 + 0.022), x;
      walk(g, w, h, PAL.wood, 'rgba(90,50,20,.4)');
      g.strokeStyle = 'rgba(120,70,30,.3)'; g.lineWidth = 1; g.beginPath();
      for (x = w / 40; x < w; x += w / 10) { g.moveTo(x + 4, y + 5 + hash(x | 0) * 6); g.lineTo(x + 4 + hash((x | 0) + 1) * 3, h); }
      g.stroke();
    } },

    harbor: { back: function (g, w, h) {
      sky(g, w, h, '#74c2f2', '#e3f3ff');
      for (var i = 0; i < 7; i++) { var th = h * (0.16 + hash(i + 3) * 0.2); tower(g, w * (0.02 + i * 0.14), h * 0.44 - th, w * 0.1, h * 0.44, i % 2 ? '#9fb3cc' : '#b3c4da', '#e6f0fa', i, 3); }
      g.fillStyle = vg(g, h * 0.44, h * 0.6, '#5cb2dc', '#2f7fb0'); g.fillRect(0, h * 0.44, w, h * 0.16); fill(g, 'rgba(255,255,255,.4)', 0, h * 0.44, w, 1.4);
      var box6 = ['#ff9f43', PAL.sky, PAL.leaf, PAL.lemon, PAL.grape, PAL.berry], c, cx, cy;
      fill(g, '#ffffff', w * 0.385, h * 0.36, w * 0.1, h * 0.11); fill(g, DIM, w * 0.46, h * 0.36, w * 0.025, h * 0.11); windows(g, w * 0.385, h * 0.37, w * 0.075, h * 0.05, 3, 1, '#5d7fa8', 1);   // the ship
      fill(g, PAL.coral, w * 0.42, h * 0.31, w * 0.03, h * 0.05); fill(g, PAL.ink, w * 0.42, h * 0.31, w * 0.03, h * 0.012);
      for (c = 0; c < 12; c++) {
        cx = w * (0.07 + (c % 6) * 0.05); cy = h * (0.43 - Math.floor(c / 6) * 0.04);
        fill(g, box6[(c * 5 + 2) % 6], cx, cy, w * 0.048, h * 0.038); fill(g, 'rgba(27,31,59,.14)', cx, cy + h * 0.03, w * 0.048, h * 0.008);
        g.fillStyle = 'rgba(27,31,59,.12)'; for (var r = 1; r < 4; r++) g.fillRect(cx + r * w * 0.012, cy, 1, h * 0.038);
      }
      poly(g, '#d8453c', [w * 0.04, h * 0.47, w * 0.52, h * 0.47, w * 0.5, h * 0.545, w * 0.06, h * 0.545]); fill(g, '#a8322c', w * 0.055, h * 0.52, w * 0.45, h * 0.025); fill(g, LITE, w * 0.04, h * 0.47, w * 0.48, 1.6);
      var crane = function (x) {
        g.strokeStyle = '#ff9f43'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x, h * 0.6); g.lineTo(x + w * 0.02, h * 0.16); g.lineTo(x + w * 0.04, h * 0.6); g.moveTo(x - w * 0.06, h * 0.18); g.lineTo(x + w * 0.16, h * 0.18); g.stroke();
        g.strokeStyle = shade('#ff9f43', 0.3); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + w * 0.012, h * 0.38); g.lineTo(x + w * 0.03, h * 0.38); g.moveTo(x + w * 0.02, h * 0.16); g.lineTo(x + w * 0.1, h * 0.18); g.moveTo(x + w * 0.02, h * 0.16); g.lineTo(x - w * 0.04, h * 0.18);
        g.moveTo(x + w * 0.12, h * 0.18); g.lineTo(x + w * 0.12, h * 0.33); g.stroke();
        fill(g, '#ffffff', x + w * 0.005, h * 0.19, w * 0.03, h * 0.04); fill(g, '#5d7fa8', x + w * 0.02, h * 0.2, w * 0.012, h * 0.02); fill(g, PAL.ink, x + w * 0.112, h * 0.33, w * 0.016, h * 0.014);
      };
      crane(w * 0.6); crane(w * 0.8);
      verge(g, w, h, '#b8bcc6'); road(g, w, h, PAL.lemon, '#575d68', '#ffffff');
    }, side: function (g, w, h, dx) {
      for (var i = 0; i < 3; i++) { var x = dx + w * (0.1 + i * 0.33); fill(g, '#3d4a5c', x, h * (R0 - 0.04), w * 0.025, h * 0.04); fill(g, PAL.lemon, x, h * (R0 - 0.04), w * 0.025, 2); fill(g, 'rgba(255,255,255,.25)', x, h * (R0 - 0.04), w * 0.006, h * 0.04); }
      lamp(g, dx + w * 0.26, h * R0, h * 0.26, '#3d4a5c'); lamp(g, dx + w * 0.84, h * R0, h * 0.26, '#3d4a5c');
    }, front: function (g, w, h) { walk(g, w, h, '#c3c7cf', 'rgba(60,66,80,.25)'); for (var x = 0; x < w; x += w / 20) fill(g, Math.round(x / (w / 20)) % 2 ? INK : PAL.lemon, x, h * (R1 + 0.022), w / 20 + 0.5, 3); },
    live: function (ctx, w, h, t) {                                                                                                          // gulls wheel over the docks
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.beginPath();
      for (var i = 0; i < 3; i++) { var x = w * (0.2 + i * 0.3) + Math.sin(t * 0.5 + i * 2) * w * 0.06, y = h * (0.12 + i * 0.04) + Math.cos(t * 0.7 + i) * h * 0.02, f = Math.sin(t * 6 + i * 2) * 2.5; ctx.moveTo(x - 6, y - f); ctx.quadraticCurveTo(x - 3, y - 2, x, y); ctx.quadraticCurveTo(x + 3, y - 2, x + 6, y - f); }
      ctx.stroke();
    } },

    capitol: { back: function (g, w, h) {
      sky(g, w, h, '#70c0f2', '#eaf6ff');
      tree(g, w * 0.1, h * 0.6, h * 0.36, '#4f9a5a'); tree(g, w * 0.96, h * 0.6, h * 0.4, '#58a862'); tree(g, w * 0.2, h * 0.6, h * 0.24, '#5aa860');
      var cx = w * 0.56, bw = w * 0.56, x0 = cx - bw / 2, i;
      fill(g, '#ece6da', cx - w * 0.12, h * 0.25, w * 0.24, h * 0.1); fill(g, DIM, cx + w * 0.07, h * 0.25, w * 0.05, h * 0.1);                    // the drum under the dome
      g.fillStyle = '#dfe6ef'; g.beginPath(); g.ellipse(cx, h * 0.255, w * 0.1, h * 0.14, 0, Math.PI, TAU); g.fill();
      g.fillStyle = 'rgba(60,70,120,.16)'; g.beginPath(); g.moveTo(cx + w * 0.03, h * 0.255); g.ellipse(cx, h * 0.255, w * 0.1, h * 0.14, 0, -Math.PI * 0.4, 0); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(cx - w * 0.045, h * 0.2, w * 0.022, h * 0.05, -0.35, 0, TAU); g.fill();
      fill(g, '#ece6da', cx - w * 0.012, h * 0.085, w * 0.024, h * 0.035); fill(g, PAL.inkFaint, cx - 1, h * 0.03, 2, h * 0.06);                  // lantern and flag pole
      fill(g, '#f4f1ea', x0, h * 0.37, bw, h * 0.23); fill(g, '#cfc8ba', x0, h * 0.385, bw, h * 0.2);                                              // the porch behind the columns
      for (i = 0; i < 11; i++) { var px = x0 + bw * (0.035 + i * 0.09); fill(g, '#ffffff', px, h * 0.385, bw * 0.04, h * 0.2); fill(g, 'rgba(27,31,59,.13)', px + bw * 0.026, h * 0.385, bw * 0.014, h * 0.2); }
      fill(g, '#f4f1ea', x0 - 2, h * 0.345, bw + 4, h * 0.042); fill(g, 'rgba(27,31,59,.14)', x0, h * 0.385, bw, 2); fill(g, LITE, x0 - 2, h * 0.345, bw + 4, 1.5);
      poly(g, '#f4f1ea', [cx - w * 0.13, h * 0.347, cx, h * 0.29, cx + w * 0.13, h * 0.347]); poly(g, DIM, [cx, h * 0.29, cx + w * 0.13, h * 0.347, cx, h * 0.347]);
      for (i = 0; i < 3; i++) fill(g, i % 2 ? '#e2ddd2' : '#f4f1ea', cx - w * 0.15 - i * 7, h * (0.575 + i * 0.009), w * 0.3 + i * 14, h * 0.01);    // steps
      verge(g, w, h, GRASS); road(g, w, h, '#efe9dd', '#5d6470', '#ffffff');
    }, side: function (g, w, h, dx) {
      for (var i = 0; i < 3; i++) { var x = dx + w * (0.15 + i * 0.33); poly(g, '#3f7d4a', [x, h * (R0 - 0.14), x + w * 0.026, h * R0, x - w * 0.026, h * R0]); poly(g, tint('#3f7d4a', 0.2), [x, h * (R0 - 0.14), x - w * 0.026, h * R0, x - w * 0.008, h * R0]); }
      lamp(g, dx + w * 0.27, h * R0, h * 0.26, '#2e3440'); lamp(g, dx + w * 0.84, h * R0, h * 0.26, '#2e3440');
    }, front: function (g, w, h) { walk(g, w, h, '#e6e0d4', 'rgba(110,102,90,.3)'); },
    live: function (ctx, w, h, t) {                                                                                                          // the flag flies
      var x = w * 0.56 + 1, y = h * 0.032, fw = w * 0.04, fh = h * 0.034, i, s;
      for (i = 0; i < 2; i++) {
        ctx.fillStyle = i ? '#ffffff' : PAL.coral; ctx.beginPath(); ctx.moveTo(x, y + (i ? fh * 0.36 : 0));
        for (s = 0; s <= 4; s++) ctx.lineTo(x + fw * s / 4, y + (i ? fh * 0.36 : 0) + Math.sin(t * 5 - s * 1.3) * 1.3 * s / 4);
        for (s = 4; s >= 0; s--) ctx.lineTo(x + fw * s / 4, y + (i ? fh * 0.64 : fh) + Math.sin(t * 5 - s * 1.3) * 1.3 * s / 4);
        ctx.closePath(); ctx.fill();
      }
    } },

    bloom: { back: function (g, w, h) {
      sky(g, w, h, '#62c0fb', '#effaff'); hills(g, w, h * 0.55, h * 0.06, w * 0.6, 5, '#a9d6a0', h, '#c8e8b8');
      tent(g, h, w * 0.6, h * 0.17, PAL.grape, '#ffffff'); tent(g, h, w * 0.14, h * 0.21, PAL.coral, '#ffffff'); tent(g, h, w * 0.3, h * 0.27, PAL.sky, PAL.lemon);
      g.strokeStyle = PAL.inkSoft; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, h * 0.3); g.quadraticCurveTo(w * 0.25, h * 0.4, w * 0.5, h * 0.3); g.stroke();
      for (var f = 0; f < 9; f++) { var fx = w * (0.03 + f * 0.052), fy = h * 0.3 + Math.sin(f / 9 * Math.PI) * h * 0.05; poly(g, [PAL.coral, PAL.lemon, PAL.leaf, PAL.sky][f % 4], [fx, fy, fx + h * 0.04, fy, fx + h * 0.02, fy + h * 0.045]); }
      var cx = w * 0.82, r = h * 0.22;                                                                                                       // the wheel's legs (the wheel itself turns, below)
      g.strokeStyle = '#ffffff'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx - r * 0.5, h * 0.6); g.lineTo(cx, h * 0.3); g.lineTo(cx + r * 0.5, h * 0.6); g.stroke();
      g.strokeStyle = 'rgba(27,31,59,.14)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx + 1.5, h * 0.3); g.lineTo(cx + r * 0.5 + 1.5, h * 0.6); g.stroke();
      verge(g, w, h, '#8fd16a'); road(g, w, h, '#e9dfc8', '#b49a7a', null);
    }, side: function (g, w, h, dx) {
      for (var i = 0; i < 3; i++) { var x = dx + w * (0.12 + i * 0.33); fill(g, '#ffffff', x, h * (R0 - 0.2), 2, h * 0.2); poly(g, [PAL.berry, PAL.lemon, PAL.sky][i], [x + 2, h * (R0 - 0.2), x + 2 + h * 0.07, h * (R0 - 0.18), x + 2, h * (R0 - 0.16)]); }
      for (var b = 0; b < 3; b++) { var bx = dx + w * (0.5 + b * 0.03), c = [PAL.coral, PAL.grape, PAL.leaf][b]; g.strokeStyle = 'rgba(27,31,59,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(bx, h * (R0 - 0.02)); g.lineTo(bx + 2, h * (R0 - 0.16)); g.stroke(); disc(g, bx + 2, h * (R0 - 0.19), h * 0.03, c); disc(g, bx + 2 - h * 0.01, h * (R0 - 0.2), h * 0.009, tint(c, 0.6)); }
    }, front: function (g, w, h) {                                                                                                           // trodden grass with daisies
      var y = h * (R1 + 0.022), i, x, yy;
      g.fillStyle = vg(g, y, h, '#a3d977', '#84c463'); g.fillRect(0, y, w, h - y); fill(g, LITE, 0, y, w, 1.2);
      for (i = 0; i < 16; i++) { x = (hash(i + 80) * 0.92 + 0.04) * w; yy = y + 4 + hash(i + 81) * (h - y - 8); if (i % 3) fill(g, '#6fb055', x, yy, 5, 1.5); else { disc(g, x, yy, 2, '#ffffff'); disc(g, x, yy, 0.8, PAL.lemon); } }
    },
    live: function (ctx, w, h, t) {                                                                // the Ferris wheel turns
      var cx = w * 0.82, cy = h * 0.3, r = h * 0.22, i, a;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, TAU); for (i = 0; i < 8; i++) { a = t * 0.4 + i * TAU / 8; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.stroke();
      for (i = 0; i < 8; i++) { a = t * 0.4 + i * TAU / 8; ctx.fillStyle = [PAL.coral, PAL.lemon, PAL.leaf, PAL.sky][i % 4]; ctx.fillRect(cx + Math.cos(a) * r - r * 0.13, cy + Math.sin(a) * r, r * 0.26, r * 0.2); ctx.fillStyle = 'rgba(27,31,59,.16)'; ctx.fillRect(cx + Math.cos(a) * r + r * 0.05, cy + Math.sin(a) * r, r * 0.08, r * 0.2); }
      disc(ctx, cx, cy, r * 0.11, PAL.berry);
    } },

    neon: { night: 0.85, back: function (g, w, h) {
      g.fillStyle = vg(g, 0, h * HZ, '#1b1447', '#6a2f86', '#ff8a5c'); g.fillRect(0, 0, w, h * HZ + 2);
      g.fillStyle = '#ffffff'; for (var s = 0; s < 30; s++) g.fillRect(hash(s + 90) * w, hash(s + 91) * h * 0.3, 1.5, 1.5);
      halo(g, w * 0.13, h * 0.13, h * 0.2, '220,225,255', 0.45); disc(g, w * 0.13, h * 0.13, h * 0.05, '#f1f4ff'); disc(g, w * 0.142, h * 0.118, h * 0.012, '#d3d8f0');   // the moon
      var lit = function (r) { return r < 0.5 ? 'rgba(0,0,0,0)' : r < 0.8 ? '#ffd98f' : r < 0.92 ? '#7df3ff' : '#ff8fd0'; }, i, x, th;
      for (i = 0; i < 12; i++) {
        x = w * (i / 12) - 4; th = h * (0.16 + hash(i + 7) * 0.26);
        tower(g, x, h * HZ - th, w * 0.085, h * HZ, i % 2 ? '#1e1f45' : '#2a2b5c', lit, i * 13, 3);
        if (i % 3 === 1) { fill(g, '#2a2b5c', x + w * 0.04, h * HZ - th - h * 0.05, 1.5, h * 0.05); halo(g, x + w * 0.04 + 0.7, h * HZ - th - h * 0.05, 6, '255,90,74', 0.9); }   // masts with beacons
      }
      verge(g, w, h, '#2b2d4a');
      g.fillStyle = vg(g, h * R0, h * R1, '#1d1e36', '#2a2c4c'); g.fillRect(0, h * R0, w, h * (R1 - R0));
      var cols = ['255,93,143', '125,243,255', '255,216,61'], k, sx;                                                                           // a wet street: the signs smear down it
      for (k = 0; k < 9; k++) {
        sx = hash(k + 70) * w; g.save(); g.translate(sx, h * (R0 + 0.01)); g.scale(1, 5);
        halo(g, 0, h * 0.017, w * 0.022, cols[k % 3], 0.5); g.restore();
      }
      for (x = 0; x < w; x += w / 8) fill(g, '#7df3ff', x + w * 0.02, h * (R0 + R1) / 2 - 1.5, w * 0.06, 3);
      fill(g, '#4a4d72', 0, h * R1, w, h * 0.022); fill(g, 'rgba(125,243,255,.35)', 0, h * R1, w, 1.2);
    }, side: function (g, w, h, dx) {
      halo(g, dx + w * 0.2 + h * 0.045, h * R0 - h * 0.3, h * 0.11, '255,143,208', 0.7); halo(g, dx + w * 0.7 + h * 0.045, h * R0 - h * 0.3, h * 0.11, '125,243,255', 0.7);
      lamp(g, dx + w * 0.2, h * R0, h * 0.29, '#14152e', '#ff8fd0'); lamp(g, dx + w * 0.7, h * R0, h * 0.29, '#14152e', '#7df3ff');
    }, front: function (g, w, h) { walk(g, w, h, '#33355a', 'rgba(125,243,255,.25)'); },
    live: function (ctx, w, h, t) {                                                                // neon signs: one buzzes, a row of arrows chases
      var on = Math.sin(t * 9) > -0.7 || Math.sin(t * 1.3) > 0, i, a, ga = ctx.globalAlpha;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = on ? PAL.berry : '#7a3a5a';
      rr(ctx, w * 0.09, h * 0.25, w * 0.1, h * 0.08, 4); ctx.stroke();
      ctx.strokeStyle = on ? PAL.lemon : '#7a6a3a'; ctx.beginPath(); ctx.ellipse(w * 0.14, h * 0.29, w * 0.022, h * 0.022, 0, 0, TAU); ctx.moveTo(w * 0.114, h * 0.29); ctx.lineTo(w * 0.166, h * 0.29); ctx.stroke();   // a lemon in lights
      ctx.strokeStyle = '#7df3ff'; ctx.beginPath(); ctx.arc(w * 0.64, h * 0.17, h * 0.04, 0, TAU); ctx.stroke();
      for (i = 0; i < 3; i++) {
        a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 5 - i * 1.1)); ctx.globalAlpha = ga * a; ctx.strokeStyle = PAL.lemon;
        ctx.beginPath(); ctx.moveTo(w * (0.8 + i * 0.03), h * 0.25); ctx.lineTo(w * (0.815 + i * 0.03), h * 0.28); ctx.lineTo(w * (0.8 + i * 0.03), h * 0.31); ctx.stroke();
      }
      ctx.globalAlpha = ga;
      if (on) glow(ctx, PAL.berry, w * 0.14, h * 0.29, h * 0.13, 0.7);
      glow(ctx, '#7df3ff', w * 0.64, h * 0.17, h * 0.1, 0.6); glow(ctx, PAL.lemon, w * 0.83, h * 0.28, h * 0.1, 0.5);
    } }
  };
  var SHIRTS = [PAL.coral, PAL.sky, PAL.leaf, PAL.grape, '#ff9f43', PAL.berry, '#2fb7a8'], SKINS = ['#ffe0c2', '#f2c29b', '#d29a6a', '#b07a4f', '#8f5d3b'];
  var HAIRS = ['#2b2118', '#5a3a22', '#a8572e', '#e8c15a', INK], PANTS = ['#2f3a6b', '#3d4a5c', '#6b4a3a', '#5b7fd1'];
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
      fill(ctx, type === 'storm' ? 'rgba(40,50,90,.38)' : 'rgba(70,90,130,.24)', 0, 0, w, h);
      ctx.strokeStyle = 'rgba(220,235,255,.7)'; ctx.lineWidth = 1.4; ctx.beginPath();
      for (i = 0; i < 46; i++) { u = red ? hash(i + 3) : (hash(i + 3) + t * (1.4 + hash(i) * 0.6)) % 1; x = hash(i + 1) * (w + 40) - u * 30; y = u * (h + 20) - 20; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); }
      ctx.stroke();
      if (type === 'storm' && !red && t % 5 < 0.12) fill(ctx, 'rgba(255,255,255,.3)', 0, 0, w, h);
    } else if (type === 'heatwave') {
      fill(ctx, 'rgba(255,160,60,.14)', 0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2; ctx.beginPath();
      for (i = 0; i < 5; i++) { y = h * (0.5 + ((i * 0.07 + (red ? 0 : t * 0.05)) % 0.3)); for (x = 0; x <= w; x += 8) ctx[x ? 'lineTo' : 'moveTo'](x, y + Math.sin(x * 0.08 + t * 3 + i) * 2); }
      ctx.stroke();
    } else if (type === 'cloudy') fill(ctx, 'rgba(120,130,150,.2)', 0, 0, w, h);
  }
  var POST_ENV = { dayT: 0.5, weather: { wet: 0 } };
  function drawPostcard(ctx, w, h, cityId, t, look, opts) {
    opts = opts || {};
    if (!(w > 0 && h > 0)) return;
    var id = CITY[cityId] ? cityId : 'home', C = CITY[id], red = opts.reduced != null ? !!opts.reduced : SS.reduced();
    var tt = red ? 0 : (t || 0), status = opts.status || autoStatus(cityId), travel = status === 'travelling', trade = status === 'trading';
    var m = ctx.getTransform ? ctx.getTransform() : null, dpr = m ? Math.max(1, Math.min(3, Math.hypot(m.a, m.b))) : 1, key = id + '|' + Math.round(w) + 'x' + Math.round(h) + '@' + dpr.toFixed(2);
    var back = sheet(key + 'b', w, h, dpr, C.back), side = sheet(key + 's', w, h, dpr, function (g) { tiled(w, function (dx) { C.side(g, w, h, dx); }); });
    var front = sheet(key + 'f', w, h, dpr, C.front);
    var k = Math.min(w * 0.5 / 380, h * 0.6 / 290), speed = w * 0.55, wx = opts.weather && opts.weather.type, grey = wx === 'cloudy' || wx === 'rainy' || wx === 'storm', i, x;
    var env = POST_ENV; env.dayT = C.night ? 1.3 : 0.5; env.weather.wet = wx === 'storm' ? 1 : wx === 'rainy' ? 0.7 : 0;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    ctx.drawImage(back, 0, 0, w, h);
    if (!C.night) for (i = 0; i < (grey ? 4 : 2); i++) {                                            // clouds drift over
      x = ((hash(i + 20 + id.length * 7) * (w + h * 0.5) + tt * (4 + i * 2.5)) % (w + h * 0.5)) - h * 0.25;
      cloud(ctx, x, h * (0.09 + (i % 2) * 0.1 + (i > 1 ? 0.04 : 0)), h * (0.062 + (i % 2) * 0.018), grey ? '#e3e8f1' : C.cloud || '#ffffff', grey ? '#b9c2d4' : C.under || '#cfe4f7');
    }
    if (grey && !C.night) cloud(ctx, w * (C.sun ? C.sun[0] : 0.12) + h * 0.02, h * (C.sun ? C.sun[1] : 0.14) + h * 0.03, h * 0.1, '#e3e8f1', '#b9c2d4');             // and a bank of it sits over the sun
    if (C.live) C.live(ctx, w, h, tt);
    var so = travel ? (tt * speed * 0.6) % w : 0, fo = travel ? (tt * speed) % w : 0;
    ctx.drawImage(side, -so, 0, w, h); if (so) ctx.drawImage(side, w - so, 0, w, h);
    if (travel) {                                                                                  // road markings rush past
      ctx.fillStyle = 'rgba(255,255,255,.55)';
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
      var P = 4, n = Math.floor(tt / P), f = (tt % P) / P, step = f > 0.7 ? SS.smooth((f - 0.7) / 0.3) : 0, ck = k * 1.1, qx = tx - 30 * k, O = CUST_O;
      for (i = 3; i >= 0; i--) {
        var slot = i - step, leaving = i === 0 && step > 0, walking = step > 0 && !red, cl = custLook(n + i);
        x = qx - slot * 46 * ck;
        if (leaving) x = qx + step * 120 * ck;
        if (i === 3) x = qx - (3 - step) * 46 * ck - (1 - step) * 60 * ck;
        ctx.save(); ctx.translate(x, h * FEET); ctx.scale(ck, ck);
        ART.shadow(ctx, 0, 1, 40, env);
        O.kind = cl.kind; O.phase = walking ? tt * 9 + i : null; O.breath = tt * 2 + i * 1.7; O.armUp = i === 0 && !leaving && f > 0.3 ? 0.8 * SS.smooth((f - 0.3) / 0.12) : 0; O.drink = leaving ? '#ffe14d' : null;
        person(ctx, cl, O);
        ctx.restore();
      }
    }
    if (wx) weatherArt(ctx, w, h, wx, tt, red);
    ctx.restore();
  }

  SS.Vehicles.drawPostcard = drawPostcard;
})();
