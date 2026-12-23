/* Squeeze Street — sky.js
 * SS.Sky is the atmosphere of the whole game, painted as the art bible's one washed plane ("Gouache in Lemon Light",
 * sections 2.6 and 5): a thin granulated wash that fades to the horizon, clouds left as paper, a paper sun.
 *   draw(ctx, view, env)         bottom layer: the sky plate (the wash, its thin places, the horizon's air, the sun's
 *                                and moon's lifted patches, the after-rain rainbow, the storm deck's weight), stars,
 *                                sun and moon, cloud bands, the Rainbow ring's bow, the lightning bolt
 *   drawWeather(ctx, view, env)  top layer: blown leaves, the frame film, the sun veil, the backdrops' night lights (it
 *                                calls SS.Backdrops.drawLights), heat haze and motes, mist, rain, gusts, the lightning
 *                                flash, the corners
 *   update(dt, view, env)        wind travel and the after-rain rainbow timer
 * Built for a software rasteriser: sprites are made once; the wash is painted small when the light has moved a visible
 * step and enlarged once into an opaque screen-sized plate, with the paper's tooth laid over it at full size; each cloud
 * layer is a band at device size that slides. A frame is a handful of straight copies. No gradient, filter or blend
 * mode is used per frame, and nothing here is brighter than paper or darker than the night's indigo.
 * Particles are functions of env.t and SS.hash, so a paused or frozen frame is still complete.
 * THE FILM IS AIR, NOT LIGHT: hour and weather are multiplied into the art by Paint.tone (backdrops, people); grade()
 * here only lays the bible's thin film (golden 5%, night 8%, rain 10%, storm 14%, heat 8%) and the sun veil (15% at most).
 */
(function () {
  'use strict';
  var SS = window.SS, P = SS.Paint, PAL = SS.ART.pal, PIG = SS.ART.pig;
  var clamp = SS.clamp, lerp = SS.lerp, smooth = SS.smooth, hash = SS.hash;
  var PI = Math.PI, TAU = PI * 2;
  var PAD = 24;                              // full-screen fills overshoot so screen shake never shows an edge

  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function css(r, g, b) { return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; }
  function rgbOf(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  var PAPER = rgbOf(PAL.paper), LIGHT = rgbOf(P.anchor.veil), LAMP = rgbOf(P.anchor.lamp), GOLD = rgbOf(P.anchor.rimGold), SUNLOW = [244, 160, 84], INDIGO = rgbOf(PAL.indigo);
  /* the far plane's air, by place (art bible 2.5): mist takes it */
  var AIR = { street: '#cfd3ee', park: '#cfe0e2', beach: '#d9ecef', downtown: '#d8d3e6', carnival: '#e2d6e6' };

  /* ------------------------------------------------------------------ *
   * The sky keys (art bible 2.6): [zenith, middle, horizon, cloud top, cloud belly]. Rows between are blends.
   * HOURS places them round the 0..1.6 day cycle; overcast / rain, storm and heat are laid over the hour by weather.
   * ------------------------------------------------------------------ */
  var PAPERN = parseInt(PAL.paper.slice(1), 16);
  var K_DAWN = [0xb9c4e8, 0xe8cfe0, 0xfbdcd2, PAPERN, 0xd8c3dc], K_DAY = [0xadc6e6, 0xdbe4e6, 0xf7eeda, PAPERN, 0xd9d3ea];   // day: the bible's key warmed as its rule 2.4.7 says (the lower third toward cream, the zenith one step): half a phone screen is this colour
  var K_HEAT = [0xb9d4ea, 0xe6ecdc, 0xfbeccb, PAPERN, 0xe6dcd6], K_GOLDEN = [0x9fb0dc, 0xf4c9a8, 0xfbe3b0, 0xfde9c8, 0xc9a7c4];
  var K_DUSK = [0x5b5798, 0xa98bb8, 0xf0b99a, 0xe6b9b0, 0x7d6aa0], K_NIGHT = [0x2e2a5e, 0x3f3a74, 0x4f4a86, 0x6a6498, 0x3f3a74];
  var K_RAIN = [0xb9b6d0, 0xcac7da, 0xdcd9e4, 0xdcd9e4, 0x9a96b8], K_STORM = [0x6e6a94, 0x8a86ac, 0xa7a3c0, 0xa7a3c0, 0x55517c];
  var HOURS = [[0.00, K_DAWN], [0.14, K_DAY], [0.74, K_DAY], [0.88, K_GOLDEN], [0.97, K_GOLDEN], [1.09, K_DUSK], [1.24, K_NIGHT], [1.50, K_NIGHT], [1.60, K_DAWN]];
  /** a key as the 21 numbers the painters read: five sky stops (zenith, upper, middle, low, horizon), cloud top, cloud belly */
  function row(k) {
    var a = new Float32Array(21), s = [k[0], 0, k[1], 0, k[2], k[3], k[4]], i, j;
    for (i = 0; i < 7; i++) for (j = 0; j < 3; j++) a[i * 3 + j] = s[i] >> (16 - j * 8) & 255;
    for (j = 0; j < 3; j++) { a[3 + j] = (a[j] + a[6 + j]) / 2; a[9 + j] = (a[6 + j] + a[12 + j]) / 2; }
    return a;
  }
  var KT = [], KC = [], R_HEAT = row(K_HEAT), R_RAIN = row(K_RAIN), R_STORM = row(K_STORM), R_NIGHT = row(K_NIGHT);
  HOURS.forEach(function (h) { KT.push(h[0]); KC.push(row(h[1])); });

  /* This frame's look. Filled by look(); both layers read it. */
  var L = {
    c: new Float32Array(21),                 // 5 sky stops, cloud top, cloud belly (r, g, b each)
    night: 0, warm: 0, cloud: 0, storm: 0, heat: 0, wet: 0,
    hot: 0,                                  // heat effects (shimmer, motes): only when it is properly hot
    ov: 0,                                   // overcast 0..1 (the rain key and the rain film)
    veil: 0,                                 // how much the cloud deck hides sun, moon and stars
    unit: 1, horizonY: 0,
    hr: 255, hg: 255, hb: 255, hazeA: 0, veilA: 0,   // the horizon air's colour and strength, the storm deck's weight
    sunX: 0, sunY: 0, sunR: 0, sunAlt: 0, sunVis: 0, sr: 255, sg: 255, sb: 255, gr: 255, gg: 255, gb: 255,
    moonX: 0, moonY: 0, moonR: 0, moonA: 0,
    flash: 0, bolt: 0
  };
  var NOWX = { cloud: 0, storm: 0, heat: 0, wet: 0 };
  var BOLT_SEED = 546, STAR_SHIFT = 0.4;     // phases chosen so a strike lands at t = 12 and the first meteor right after t = 0

  function look(view, env) {
    var wx = env.weather || NOWX, c = L.c, i, j, t;
    var d = ((+env.dayT % 1.6) + 1.6) % 1.6;
    if (!(d >= 0)) d = 0.5;
    for (i = 0; i < KT.length - 2 && d >= KT[i + 1]; i++) { /* find the segment */ }
    var k = (d - KT[i]) / (KT[i + 1] - KT[i]), a = KC[i], b = KC[i + 1];
    for (j = 0; j < 21; j++) c[j] = a[j] + (b[j] - a[j]) * k;

    var li = SS.light(d);
    var cloud = clamp(+wx.cloud || 0, 0, 1), storm = clamp(+wx.storm || 0, 0, 1);
    var heat = clamp(+wx.heat || 0, 0, 1), wet = clamp(+wx.wet || 0, 0, 1);
    var ov = smooth((cloud - 0.3) / 0.6), n = li.night, day = 1 - n;
    L.night = n; L.warm = li.warm; L.cloud = cloud; L.storm = storm; L.heat = heat; L.wet = wet; L.ov = ov;
    L.veil = smooth((cloud - 0.45) / 0.45);
    L.hot = smooth((heat - 0.15) / 0.6) * day;

    // weather on the hour: heat bleaches toward its key, overcast and rain go to theirs, a storm to slate.
    // After dark the weather keys are the night's own, a little greyer: a wet night is still violet
    var hk = heat * day * 0.9, rk = ov * 0.92, sk = storm * 0.95;
    for (j = 0; j < 21; j++) {
      t = c[j];
      if (hk > 0) t += (R_HEAT[j] - t) * hk;
      if (rk > 0) t += (lerp(R_RAIN[j], lerp(R_NIGHT[j], R_STORM[j], 0.25), n) - t) * rk;
      if (sk > 0) t += (lerp(R_STORM[j], lerp(R_NIGHT[j], R_STORM[j], 0.12) * 0.92, n) - t) * sk;
      c[j] = t;
    }

    var s = view.scale, w = view.w;
    // the far hills and rooftops stand about 200 world units tall, so that is where the sky "ends":
    // the whole wash, the sun's arc and every cloud band live above that line, where they can be seen
    var hy = L.horizonY = Math.max(60, view.groundY - 200 * s);
    L.unit = Math.min(w * 1.25, hy * 2.9) / 1000;

    // sun: one continuous loop, above the horizon for dayT 0..1 and under it for the night
    var ang = d <= 1 ? PI * d : PI * (1 + (d - 1) / 0.6), alt = Math.sin(ang), up = clamp(alt, 0, 1);
    L.sunAlt = alt;
    // THE SUN KEEPS TO THE LEFT 40% OF THE FRAME ALL DAY: the light of every painted thing comes from the upper left and
    // every shadow falls to the right (art bible 5; backdrops.js setLight agrees), so the disc may never be seen on the right
    L.sunX = lerp(0.08, 0.42, 0.5 - 0.5 * Math.cos(ang)) * w;
    // ... and never behind the top bar: the whole disc stays below it (render.js measures the bar: view.hudBottom)
    L.sunY = hy - alt * (hy - Math.max(Math.min(hy * 0.5, Math.max(hy * 0.24, 84)), Math.min((view.hudBottom || 0) + 34 * s, hy * 0.7)));   // its noon is above the lanes the clouds drift in (CLOUDS) and, on a tall phone sky, clear of the HUD: a paper disc half behind a paper cloud reads as a lump on the cloud
    L.sunR = 25 * s * (1 + 0.6 * Math.pow(1 - up, 3)) * (1 + 0.12 * heat);
    L.sunVis = smooth((alt + 0.12) / 0.17) * (1 - L.veil * 0.9) * (1 - storm);
    var k1 = clamp(up / 0.28, 0, 1), k2 = clamp((up - 0.28) / 0.4, 0, 1);
    k2 = lerp(0.45, 1, k2);
    L.sr = lerp(SUNLOW[0], LAMP[0], k1 * k2);                        // the disc: a deep orange on the horizon, warm lamp-gold when it is high
    L.sg = lerp(SUNLOW[1], LAMP[1], k1 * k2); L.sb = lerp(SUNLOW[2], LAMP[2], k1 * k2);
    L.gr = lerp(GOLD[0], LIGHT[0], k1); L.gg = lerp(GOLD[1], LIGHT[1], k1); L.gb = lerp(GOLD[2], LIGHT[2], k1);   // the air round it: the rim's gold when low, the light's own lemon-pale by day

    // moon rises at sunset, peaks in deep night, sets at sunrise
    var mAng = d >= 1 ? PI * (d - 1) / 0.6 : 0, mAlt = Math.sin(mAng);
    L.moonX = lerp(0.14, 0.86, 0.5 - 0.5 * Math.cos(mAng)) * w;
    L.moonY = hy - mAlt * (hy - Math.min(hy * 0.55, Math.max(hy * 0.26, 100)));
    L.moonR = 21 * s;
    L.moonA = smooth((li.night - 0.08) / 0.42) * smooth(mAlt / 0.12) * (1 - L.veil * 0.88);

    // lightning: a schedule that is a pure function of env.t
    L.flash = 0;
    if (storm > 0.35 && !env.reduced) {
      var nn = Math.floor(env.t / 5);
      if (hash(nn * 97 + BOLT_SEED) < 0.8) {
        var u = env.t - (nn * 5 + 0.3 + hash(nn * 97 + BOLT_SEED + 1) * 3.6);
        if (u >= 0 && u < 0.6) {
          L.flash = storm * Math.max(Math.exp(-u * 9), u > 0.16 ? 0.8 * Math.exp(-(u - 0.16) * 13) : 0);
          L.bolt = nn;
        }
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * Sprites (built once, on first draw). The sprites are shapes; tinted() gives them the hour's colour.
   * ------------------------------------------------------------------ */
  var spr = null, CW = 512, CH = 256, NV = 5;

  function buildSoft() {                      // the one soft touch of a loaded brush on wet paper (no hot centre): every wash passage, lift and mist
    var c = mk(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64), q = PAPER.join(',');
    [[0, 1], [0.25, 0.88], [0.5, 0.56], [0.75, 0.19], [1, 0]].forEach(function (st) { g.addColorStop(st[0], 'rgba(' + q + ',' + st[1] + ')'); });
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return c;
  }

  /* Granulation: where a wash dries the pigment settles in the paper's hollows and the bumps stay bare. This tile is the
   * bare bumps, as paper flecks: each one a touch at its own place (no lattice, so no cell grid can show), in two sizes,
   * half a CSS pixel and one, never larger. Made once for each pixel density so a fleck keeps its size on a 2x phone. */
  function buildGrain(ts) {
    var S = 256, c = mk(S, S), x = c.getContext('2d'), n = Math.round(S * S / (ts * ts) * 0.5), i, sz, big;
    x.fillStyle = PAL.paper;
    for (i = 0; i < n; i++) {
      big = hash(i * 7 + 4) < 0.3; sz = (big ? 1 : 0.5) * ts * (0.7 + 0.6 * hash(i * 7 + 3));
      x.globalAlpha = (big ? 0.5 : 0.8) * (0.4 + 0.6 * hash(i * 7 + 2));
      x.fillRect(hash(i * 7) * S - sz / 2, hash(i * 7 + 1) * S - sz / 2, sz, sz * (0.7 + 0.6 * hash(i * 7 + 5)));
    }
    return c;
  }
  /** the granulation of the upper sky at device size. The pigment POOLED: the flecks lie in three or four patches high in
   *  the sky, each with a lost edge, and the rest of the wash is left quiet; there are none toward the horizon. Kept per size */
  var grainT = {}, grainC = null, grainKey = '';
  function grainLayer(W, H, dpr) {
    var ts = dpr >= 1.5 ? 2 : 1, key = W + 'x' + H + 'x' + ts, x, t, i, j, n, m, mx, q = 8;
    if (key === grainKey) return grainC;
    if (!grainC) grainC = mk(W, H); else { grainC.width = W; grainC.height = H; }
    x = grainC.getContext('2d'); t = grainT[ts] || (grainT[ts] = buildGrain(ts));
    for (j = 0; j < H; j += 256) for (i = 0; i < W; i += 256) x.drawImage(t, i, j);
    m = mk(Math.ceil(W / q), Math.ceil(H / q)); mx = m.getContext('2d'); n = W > H * 2.4 ? 4 : 3;   // the pools, drawn small: soft is all they are
    for (i = 0; i < n; i++) {
      mx.globalAlpha = 0.5 + 0.5 * hash(i * 3 + 992);
      mx.drawImage(spr.soft, ((i + 0.5 + (hash(i * 3 + 990) - 0.5) * 0.7) / n * W - W * 0.62 / n) / q, (H * (0.05 + 0.42 * hash(i * 3 + 991)) - H * 0.4) / q, W * 1.24 / n / q, H * 0.8 / q);
    }
    x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0, m.width * q, m.height * q); x.globalCompositeOperation = 'source-over';
    m.width = 0; grainKey = key;
    // ... and THE BRUSH: where the loaded brush was dragged level across the tooth it skipped, and the paper shows in long
    // streaks, none straight, no two the same length or weight. This, with the pools, is what makes the wash a hand's
    P.begin(x, 1, 0, dpr);
    for (i = 0, n = W > H * 2.4 ? 9 : 7; i < n; i++) {
      var u = hash(i * 5 + 970), v = H * (0.06 + 0.8 * hash(i * 5 + 971) * hash(i * 5 + 975)), len = W * (0.22 + 0.4 * hash(i * 5 + 972)), x0 = u * (W + len * 0.6) - len * 0.8, sag = (hash(i * 5 + 973) - 0.5) * 14 * dpr;
      P.dry(x, [x0, v, x0 + len * 0.45, v + sag, x0 + len, v + sag * 0.3 + (hash(i * 5 + 976) - 0.5) * 8 * dpr], (5 + 11 * hash(i * 5 + 974)) * dpr, PAL.paper, { seed: 900 + i, den: i % 3 ? 'thin' : 'dry', dir: 0.01, amp: 2.5, a: 0.8 });   // thin: a broad drag reads as a pale bar with a round end
    }
    P.end();
    return grainC;
  }

  function buildDisc() {                      // the sun: a flat disc of warm gouache, cut by hand (tinted by the hour in drawDiscs)
    var c = mk(128, 128), x = c.getContext('2d');
    P.trace(x, P.blobPts(64, 64, 60, 60, 5, 16, 0.035), true); x.fillStyle = PAL.paper; x.fill();
    return c;
  }
  function buildCore() {                      // the paler touch on the disc's lit side, upper left
    var c = mk(128, 128), x = c.getContext('2d');
    P.trace(x, P.blobPts(50, 48, 27, 24, 23, 12, 0.08), true); x.fillStyle = PAL.paper; x.fill();
    return c;
  }
  /** what lies round the disc (the disc is 40 of this sprite's 128): a soft touch, a thin brushed halo and a few dry-brush
   *  rays of uneven length, one of them missed. Painted once; drawDiscs tints it by the hour */
  function buildRays(soft) {
    var c = mk(256, 256), x = c.getContext('2d'), n = 11, i, a, r0, r1;
    x.globalAlpha = 0.5; x.drawImage(soft, 30, 30, 196, 196); x.globalAlpha = 1;
    P.begin(x, 1, 0, 1);
    P.scum(x, P.blobPts(128, 128, 68, 63, 31, 14, 0.1), PAL.paper, { seed: 640, den: 'thin', dir: -0.5, a: 0.6 });
    for (i = 0; i < n; i++) {
      if (i === 7) continue;
      a = (i + (hash(i * 3 + 611) - 0.5) * 0.55) / n * TAU - 0.3; r0 = 54 + 6 * hash(i * 3 + 612); r1 = r0 + 26 + 40 * hash(i * 3 + 613);
      P.dry(x, [128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0, 128 + Math.cos(a + 0.06) * r1, 128 + Math.sin(a + 0.06) * r1], 9 + 6 * hash(i * 3 + 614), PAL.paper, { seed: 620 + i, den: i % 3 ? 'full' : 'dry', amp: 1.5 });
    }
    P.end();
    return c;
  }

  function buildMoon() {                      // a paper disc with one violet touch on the far side
    var c = mk(128, 128), x = c.getContext('2d');
    P.trace(x, P.blobPts(64, 64, 58, 58, 9, 16, 0.03), true); x.fillStyle = PAL.paper; x.fill();
    x.save(); x.clip();
    x.fillStyle = PIG.shade.c; x.fillRect(0, 0, 128, 128);
    x.translate(-17, -12); P.trace(x, P.blobPts(64, 64, 61, 61, 11, 16, 0.04), true); x.fillStyle = PAL.paper; x.fill();
    x.restore();
    return c;
  }

  function buildRainbow(soft) {               // five wet bands, upper half of a ring, centre on the bottom edge; painted small so the edges are lost
    var c = mk(512, 256), x = c.getContext('2d'), cols = [PIG.rose.c, PIG.ochre.c, PIG.lemon.c, PIG.sap.c, PAL.sky], i;
    x.lineWidth = 252 * 0.04 + 1.5;
    for (i = 0; i < 5; i++) { x.strokeStyle = cols[i]; x.beginPath(); x.arc(256, 256, 252 * (0.965 - i * 0.04), PI, TAU); x.stroke(); }
    x.globalCompositeOperation = 'destination-out';                         // the feet melt away before the ground
    for (i = 0; i < 9; i++) x.drawImage(soft, i * 64 - 96, 256 - 120, 192, 240);
    return c;
  }

  function buildCorner() {                    // the bottom-right corner's shape: clear along its inner edges, full in the corner
    var S = 128, c = mk(S, S), x = c.getContext('2d'), g = x.createRadialGradient(-S, -S, S * 2.2, -S, -S, S * 2.83), q = PAPER.join(',');
    [[0, 0], [0.3, 0.08], [0.6, 0.34], [0.85, 0.74], [1, 1]].forEach(function (st) { g.addColorStop(st[0], 'rgba(' + q + ',' + st[1] + ')'); });
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    return c;
  }

  function buildLeaves() {                    // three leaves and a blossom petal (Meadow Park): flat touches, a deeper vein
    return [PAL.leaf, PAL.lime, PAL.mustard, PIG.rose.c].map(function (col, i) {
      var c = mk(32, 20), x = c.getContext('2d');
      x.translate(16, 10); x.fillStyle = col; x.beginPath();
      if (i < 3) { x.moveTo(-14, 0); x.quadraticCurveTo(-2, -12, 14, 0); x.quadraticCurveTo(-2, 12, -14, 0); }
      else { x.moveTo(-12, 0); x.bezierCurveTo(-8, -11, 8, -10, 12, -3); x.lineTo(7, 0); x.lineTo(12, 3); x.bezierCurveTo(8, 10, -8, 11, -12, 0); }
      x.fill();
      x.strokeStyle = SS.ART.shade(col, 0.5); x.lineWidth = 1.3;
      x.beginPath(); x.moveTo(-11, 0); x.lineTo(9, 0); x.stroke();
      return c;
    });
  }

  /* A CLOUD IS PAPER THE WASH NEVER REACHED. Its top is FOUND: one edge, cut by hand. Its bottom is LOST: the brush ran
   * dry along it, so it is torn into the sky in level streaks (never a soft fade, never a gradient belly). Low inside it
   * lies ONE flat violet shape, thicker on the side away from the sun, its own upper edge dragged. Nothing glows round it.
   * Each silhouette is drawn by hand and no two are alike (a stamp at several sizes is the old game):
   *   0 a heap leaning right, the large group's lead   1 a long low bank with one rise on the left
   *   2 a small puff, two unequal lumps                3 a shelf that climbs to a tower on the right
   *   4 a torn wisp in two pieces
   * A shape is a list of parts; a part is its top edge as x, height pairs in a box 1 wide and 1 high.
   *   lit   = the paper shape          shade = where the violet lies
   * Tinting the two separately lets the same cloud be noon paper, golden-hour cream or night violet.
   * wet: a mass of the overcast deck. Its top is torn too (wet into wet has no cut edge) and the violet is a deep belly band. */
  var SHAPES = [
    { belly: 0.4, parts: [[0.05, 0, 0.11, 0.17, 0.2, 0.2, 0.26, 0.43, 0.35, 0.5, 0.42, 0.83, 0.53, 1, 0.64, 0.94, 0.7, 0.66, 0.79, 0.6, 0.85, 0.33, 0.92, 0.2, 0.96, 0]] },
    { belly: 0.3, parts: [[0.02, 0, 0.09, 0.24, 0.18, 0.52, 0.29, 0.56, 0.37, 0.3, 0.5, 0.27, 0.64, 0.19, 0.79, 0.23, 0.9, 0.11, 0.98, 0]] },
    { belly: 0.34, parts: [[0.24, 0, 0.3, 0.31, 0.39, 0.64, 0.49, 0.53, 0.55, 0.36, 0.64, 0.43, 0.71, 0.2, 0.77, 0]] },
    { belly: 0.36, parts: [[0.04, 0, 0.11, 0.2, 0.25, 0.31, 0.39, 0.26, 0.49, 0.41, 0.57, 0.75, 0.67, 0.91, 0.77, 0.86, 0.83, 0.55, 0.91, 0.29, 0.97, 0]] },
    { belly: 0.5, parts: [[0.06, 0, 0.14, 0.2, 0.27, 0.33, 0.38, 0.22, 0.47, 0], [0.55, 0, 0.62, 0.13, 0.74, 0.21, 0.86, 0.12, 0.94, 0]] }
  ];
  function buildCloud(vi, wet) {
    var lit = mk(CW, CH), shade = mk(CW, CH), lc = lit.getContext('2d'), sc = shade.getContext('2d');
    var S = SHAPES[vi % NV], base = CH * 0.78, top = CH * 0.72, sd = 1301 + vi * 97, i, j, k, a, p, x0, x1, hi, y, bh, e;
    function h(n) { return hash(sd + n * 13); }
    function tear(g, xa, xb, yb, rise, n, s0) {                               // the dry brush dragged level along an edge: what it touches is taken away
      g.globalCompositeOperation = 'destination-out';
      for (var q = 0, yy, u, v; q < n; q++) {
        yy = yb - rise * q / n; u = xa + (xb - xa) * 0.5 * h(s0 + q * 3) * (q / n); v = xb - (xb - xa) * 0.5 * h(s0 + q * 3 + 1) * (q / n);
        P.dry(g, [u, yy + (h(s0 + q) - 0.5) * 5, (u + v) / 2, yy + (h(s0 + q + 40) - 0.5) * 7, v, yy + (h(s0 + q + 80) - 0.5) * 5], rise / n * (1.5 + 0.9 * h(s0 + q + 7)), PAL.ink,
          { seed: sd + s0 + q, den: q < n * 0.34 ? 'full' : q < n * 0.67 ? 'dry' : 'thin', dir: 0.02, amp: 2 });
      }
      g.globalCompositeOperation = 'source-over';
    }
    P.begin(lc, 1, 0, 1);
    for (k = 0; k < S.parts.length; k++) {
      a = S.parts[k]; p = []; hi = 0; x0 = a[0] * CW; x1 = a[a.length - 2] * CW;
      for (j = 0; j < a.length; j += 2) { p.push(a[j] * CW, base - a[j + 1] * top); hi = Math.max(hi, a[j + 1] * top); }
      p.push(x1 - (x1 - x0) * 0.12, base + 9, (x0 + x1) / 2, base + 12, x0 + (x1 - x0) * 0.1, base + 8);
      lc.fillStyle = PAL.paper; P.trace(lc, P.wob(p, 2.4, sd + k * 5, 2), true); lc.fill();                      // the found top: one cut edge
      tear(lc, x0 - 10, x1 + 10, base + 13, hi * (wet ? 0.5 : 0.36) + 14, 9, k * 100);                             // the lost bottom
      if (wet) {                                                              // a deck's mass: its top is broken as well
        lc.globalCompositeOperation = 'destination-out';
        for (j = 2; j < a.length - 2; j += 2) P.dry(lc, [a[j - 2] * CW, base - a[j - 1] * top - 3, a[j] * CW, base - a[j + 1] * top - 4, a[j + 2] * CW, base - a[j + 3] * top - 3], 12, PAL.ink, { seed: sd + j + k * 50, den: 'thin', amp: 3 });
        lc.globalCompositeOperation = 'source-over';
      }
      // the violet: one flat shape low in the cloud, deeper on the side away from the sun, its upper edge dragged
      bh = hi * (wet ? 0.62 : S.belly); e = [];
      for (i = 0; i <= 6; i++) { y = base - bh * (0.5 + 0.5 * i / 6) * (0.8 + 0.4 * h(k * 20 + i + 200)); e.push(x0 + (x1 - x0) * (0.1 + 0.84 * i / 6), i === 0 ? base : y); }
      e.push(x1 + 6, base + 16, x0, base + 16);
      sc.fillStyle = PAL.paper; P.trace(sc, P.wob(e, 2, sd + k * 5 + 3, 2), true); sc.fill();
      sc.globalCompositeOperation = 'destination-out';
      for (i = 0; i < 4; i++) { y = base - bh * (0.6 + 0.12 * i); P.dry(sc, [x0 + (x1 - x0) * (0.15 + 0.2 * h(k * 20 + i + 300)), y, (x0 + x1) / 2, y - bh * 0.2, x1 - (x1 - x0) * 0.2 * h(k * 20 + i + 310), y - bh * 0.34], bh * 0.2, PAL.ink, { seed: sd + i + k * 9 + 60, den: i < 2 ? 'dry' : 'thin', amp: 2 }); }
      sc.globalCompositeOperation = 'source-over';
    }
    P.end();
    sc.globalCompositeOperation = 'destination-in'; sc.drawImage(lit, 0, 0);
    return { lit: lit, shade: shade };
  }

  function build() {
    var i, clouds = [], soft = buildSoft();
    for (i = 0; i < NV; i++) clouds.push(buildCloud(i, false));
    spr = {
      soft: soft, disc: buildDisc(), core: buildCore(), rays: buildRays(soft), moon: buildMoon(), rainbow: buildRainbow(soft), corner: buildCorner(),
      leaves: buildLeaves(), clouds: clouds, scratch: mk(CW, CH)
    };
  }

  /* Tinted copies, cached and re-made only when the colour moves a visible step. */
  var slots = {};
  function tinted(name, src, r, g, b) {
    var s = slots[name] || (slots[name] = { c: mk(src.width, src.height), key: -1 });
    var key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
    if (s.key !== key) {
      var x = s.c.getContext('2d');
      x.globalCompositeOperation = 'copy'; x.drawImage(src, 0, 0);
      x.globalCompositeOperation = 'source-in'; x.fillStyle = css(r, g, b); x.fillRect(0, 0, s.c.width, s.c.height);
      s.key = key;
    }
    return s.c;
  }
  function tintKey(name) { return slots[name] ? slots[name].key : -1; }
  /** one soft touch of a colour (a tinted copy of the soft sprite, kept per name) */
  function blob(x, name, r, g, b, cx, cy, rx, ry, a) {
    if (!(a > 0.004)) return;
    x.globalAlpha = a > 1 ? 1 : a; x.drawImage(tinted(name, spr.soft, r, g, b), cx - rx, cy - ry, rx * 2, ry * 2);
  }

  /* A copy of a sprite at the exact device size it is drawn at, so the per-frame blit is a straight 1:1 copy with no
   * filtering. `ver` is anything that changes when the source's pixels do. Draw it with put1(). */
  var fits = {};
  function fitted(name, src, ver, wPx, hPx) {
    wPx = Math.max(1, Math.round(wPx)); hPx = Math.max(1, Math.round(hPx));
    var s = fits[name];
    if (!s) s = fits[name] = { c: mk(wPx, hPx), ver: null };
    if (s.c.width !== wPx || s.c.height !== hPx) { s.c.width = wPx; s.c.height = hPx; s.ver = null; }
    if (s.ver !== ver) {
      var x = s.c.getContext('2d');
      x.globalCompositeOperation = 'copy'; x.drawImage(src, 0, 0, wPx, hPx);
      s.ver = ver;
    }
    return s.c;
  }
  /** lay a device-sized canvas down with its top-left at css (x, y), snapped to the pixel grid */
  function put1(ctx, c, x, y, dpr) { ctx.drawImage(c, Math.round(x * dpr) / dpr, Math.round(y * dpr) / dpr, c.width / dpr, c.height / dpr); }

  var cloudTint = null;
  /** one cloud variant in a layer's colours, on a shared scratch (good until the next call) */
  function tintCloud(vi, tr, tg, tb, ur, ug, ub) {
    if (!cloudTint) cloudTint = mk(CW, CH);
    var base = spr.clouds[vi] || (spr.clouds[vi] = buildCloud(vi, true));   // NV and up are the deck's wet clouds, made when grey weather first comes
    var x = cloudTint.getContext('2d'), sx = spr.scratch.getContext('2d');
    sx.globalCompositeOperation = 'copy'; sx.drawImage(base.shade, 0, 0);
    sx.globalCompositeOperation = 'source-in'; sx.fillStyle = css(ur, ug, ub); sx.fillRect(0, 0, CW, CH);
    x.globalCompositeOperation = 'copy'; x.drawImage(base.lit, 0, 0);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = css(tr, tg, tb); x.fillRect(0, 0, CW, CH);
    x.globalCompositeOperation = 'source-over'; x.drawImage(spr.scratch, 0, 0);
    return cloudTint;
  }

  /* ------------------------------------------------------------------ *
   * The sky plate: the wash. A pale base in the horizon's colour, then four uneven rows of wet passages (low, middle,
   * upper, zenith) laid into one another, pigment charged in at the zenith (Paint.wet), a few thin places where the
   * brush ran dry (Paint.lift), the horizon's warm air, the lifted patch the sun sits in, the moon's, the after-rain
   * rainbow and the weight of a storm deck. It is painted small, only when the light has moved a visible step, and
   * enlarged once into a screen-sized opaque picture; the paper's tooth goes on at full size, heavier at the top, where
   * the pigment settles (granulation). A frame then starts with one straight copy.
   * ------------------------------------------------------------------ */
  var plate = { lo: null, hi: null, key: 0, at: -1e9, stage: 0, hc: 0, lastD: null, lastHy: 0, dpr: 1 };
  var PLATE_PX = 230000;
  var WASH = [[9, 0.78, 0.2, 0.65, 'w0'], [6, 0.58, 0.22, 0.8, 'w1'], [3, 0.36, 0.24, 0.9, 'w2'], [0, 0.1, 0.32, 1, 'w3']];   // [stop, height 0 top .. 1 horizon, reach, strength, slot]

  function rainbowA() {
    if (rainbowT <= 0) return 0;
    var u = 1 - rainbowT / RAINBOW_SECS, a = smooth(u / 0.12) * (1 - smooth((u - 0.6) / 0.4));
    return a * smooth(L.sunAlt / 0.25) * (1 - L.ov * 0.7) * (1 - L.night);
  }
  function hazeRGB() {                         // haze by day is the light's own colour (art bible 2.1); in grey weather and after dark it is the horizon's
    var c = L.c, wh = 0.42 * (1 - L.night) * (1 - L.ov) * (1 - 0.5 * L.warm);
    L.hr = lerp(c[12], LIGHT[0], wh); L.hg = lerp(c[13], LIGHT[1], wh); L.hb = lerp(c[14], LIGHT[2], wh);
    L.hazeA = 0.5 + 0.25 * L.heat + 0.2 * L.wet;
    L.veilA = Math.max(L.storm * 0.7, smooth((L.cloud - 0.5) / 0.42) * 0.3);   // the deck thickens toward the zenith
  }

  function paintPlate(x, view, env, hc, ppu) {  // x works in CSS pixels
    var w = view.w, c = L.c, hy = L.horizonY, i, r, j, R, hs, h1, h2, h3;
    var step = Math.max(40, hy * 0.34), n = Math.ceil(w / step) + 1, day = 1 - L.night, clear = 1 - L.ov;
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.fillStyle = css(c[12], c[13], c[14]); x.fillRect(0, 0, w, hc);
    for (r = 0; r < 4; r++) {                                               // wet into wet, the palest first: each row runs unevenly into the one below
      R = WASH[r]; j = R[0];
      for (i = -1; i < n; i++) {
        hs = r * 311 + i * 7 + 900; h1 = hash(hs); h2 = hash(hs + 1); h3 = hash(hs + 2);
        blob(x, R[4], c[j], c[j + 1], c[j + 2], (i + 0.5 + (h1 - 0.5) * 0.8) * step, hy * (R[1] + (h2 - 0.5) * 0.2),
          step * (1.2 + 0.9 * h3), hy * R[2] * (0.75 + 0.6 * h1), R[3] * (0.6 + 0.4 * h2));
      }
    }
    P.begin(x, ppu, 0, view.dpr || 1);
    if (day * clear * (1 - 0.85 * L.warm) > 0.02) P.wet(x, -0.05 * w, -0.08 * hy, w * 1.1, hy * 0.62, PIG.cobalt.c, 0.6 * day * clear * (1 - 0.85 * L.warm), n + 8, 61, true);   // the pigment, charged in while it was wet: it pools at the zenith
    if (L.night > 0.02 || L.ov > 0.02) P.wet(x, -0.05 * w, -0.08 * hy, w * 1.1, hy * 0.55, PIG.shade.c, 0.3 * Math.max(L.night, L.ov), n + 4, 67, true);
    for (i = 0; i < n + 2; i++) {                                           // thin places: the brush ran dry and the paper shows
      hs = i * 5 + 980;
      P.lift(x, hash(hs) * w, hy * (0.2 + 0.56 * hash(hs + 1)), step * (0.4 + 0.5 * hash(hs + 2)), hy * (0.06 + 0.07 * hash(hs + 3)), 0.34 * (1 - 0.65 * L.night) * (1 - 0.5 * L.ov));
    }
    if (L.moonA > 0.004) {                                                  // the moon sits in a lifted patch
      P.lift(x, L.moonX, L.moonY, L.moonR * 5.5, L.moonR * 5.5, 0.13 * L.moonA);
      P.lift(x, L.moonX, L.moonY, L.moonR * 2.3, L.moonR * 2.3, 0.2 * L.moonA);
    }
    if (L.sunVis > 0.004) P.lift(x, L.sunX - L.sunR * 0.8, L.sunY - L.sunR * 0.4, L.sunR * 7.5, L.sunR * 5.6, 0.46 * L.sunVis);   // the sun sits in a lifted patch, wider than it is tall and not centred on it ...
    P.end();

    // the horizon sinks into the air (by day the light's own colour)
    x.globalCompositeOperation = 'source-over';
    for (i = -1; i < n; i++) blob(x, 'haze', L.hr, L.hg, L.hb, (i + 0.5) * step, hy * 1.08, step * 1.5, hy * (0.24 + 0.1 * hash(i + 950)), L.hazeA * 1.2);

    var v = L.sunVis, sx = L.sunX, sy = L.sunY, R0 = L.sunR;
    var hg = L.warm * (1 - L.veil) * (1 - L.storm);
    if (hg > 0.01) blob(x, 'sunAir', L.gr, L.gg, L.gb, sx, hy, w * 0.55 + hy * 0.4, hy * 0.4, hg * 0.42);   // dawn and dusk: the low sky takes the sun's gold
    if (v > 0.004) blob(x, 'sunAir', L.gr, L.gg, L.gb, sx + R0 * 0.9, sy + R0 * 0.5, R0 * 5.4, R0 * 4, v * 0.34);   // ... that is lemon-pale: one broad touch, off-centre. Nothing is laid close round the disc: no rays, no ring
    var ra = rainbowA();
    if (ra > 0.01) {                                                        // opposite the sun, as it should be
      var RR = Math.min(hy * 0.78, w * 0.62), cx = sx < w / 2 ? w * 0.66 : w * 0.34;
      x.globalAlpha = ra * 0.35;
      x.drawImage(spr.rainbow, cx - RR * 1.016, hy + RR * 0.1 - RR * 1.016, RR * 2.032, RR * 1.016);
    }
    if (L.veilA > 0.01) for (i = -1; i < n; i++) blob(x, 'veil', c[18] * 0.8, c[19] * 0.8, c[20] * 0.84, (i + 0.5) * step, -hy * 0.06, step * 1.6, hy * (0.55 + 0.15 * hash(i + 960)), L.veilA);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }

  function plateKey(view, env, hc) {
    var c = L.c, k = (Math.round(view.w) * 8191 + Math.round(hc) * 131 + Math.round(L.horizonY)) | 0, i;
    function add(v) { k = Math.imul(k ^ Math.round(v), 16777619); }
    for (i = 0; i < 15; i++) add(c[i] / 2);
    add(L.warm * 24); add(L.heat * 12); add(L.wet * 12); add(L.veilA * 32); add(L.night * 24); add(L.veil * 16); add(L.ov * 24);
    if (L.sunVis > 0.004) { add(L.sunX / 4); add(L.sunY / 4); add(L.sunVis * 24); }
    if (L.moonA > 0.004) { add(L.moonX / 4); add(L.moonY / 4); add(L.moonA * 24); }
    add(rainbowA() * 24);
    return k;
  }

  function ensurePlate(view, env, hc, tNow) {
    var dpr = view.dpr || 1, w = view.w, W = Math.max(1, Math.round(w * dpr)), Hh = Math.max(1, Math.ceil(hc * dpr));
    var ps = Math.min(dpr, Math.sqrt(PLATE_PX / (w * hc))), pw = Math.max(1, Math.ceil(w * ps)), ph = Math.max(1, Math.ceil(hc * ps));
    if (!plate.hi) { plate.hi = mk(W, Hh); plate.hx = plate.hi.getContext('2d', { alpha: false }); plate.lo = mk(pw, ph); plate.lx = plate.lo.getContext('2d', { alpha: false }); }
    var fresh = !plate.key || plate.hi.width !== W || plate.hi.height !== Hh || plate.lo.width !== pw || plate.lo.height !== ph;
    if (plate.hi.width !== W || plate.hi.height !== Hh) { plate.hi.width = W; plate.hi.height = Hh; }
    if (plate.lo.width !== pw || plate.lo.height !== ph) { plate.lo.width = pw; plate.lo.height = ph; }
    // how fast the light is moving decides how often the plate is worth repainting
    var d = +env.dayT || 0, rate = plate.lastD == null || !(env.dt > 0) ? 0 : Math.abs(d - plate.lastD) / env.dt;
    var moving = Math.abs(L.horizonY - plate.lastHy) > 0.25;
    plate.lastD = d; plate.lastHy = L.horizonY; plate.dpr = dpr;
    var gap = moving ? 45 : clamp(2.8 / Math.max(rate, 1e-4), 45, 220);
    if (plate.stage === 1 && !fresh) { enlarge(W, Hh); return; }
    var key = plateKey(view, env, hc);
    if (!fresh && (key === plate.key || tNow - plate.at < gap)) return;
    plate.key = key || 1; plate.at = tNow; plate.hc = hc; plate.hy = L.horizonY; plate.day = (1 - L.night) * (1 - 0.4 * L.ov);
    var x = plate.lx;
    x.setTransform(pw / w, 0, 0, ph / hc, 0, 0);
    paintPlate(x, view, env, hc, pw / w);
    if (fresh || gap < 150) enlarge(W, Hh); else plate.stage = 1;           // unhurried: spread the two halves over two frames
  }
  function enlarge(W, Hh) {
    var x = plate.hx, dpr = plate.dpr, hy = plate.hy * dpr;
    plate.stage = 0;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    x.drawImage(plate.lo, 0, 0, plate.lo.width, plate.lo.height, 0, 0, W, Hh);
    // the paper's tooth, at full size (it never enlarges and never moves) and light: the sky is the quiet passage of a phone
    // frame. What the pigment did at the top of the wash is the grain layer's (the pools, the flecks, the dragged brush)
    P.begin(x, dpr, 0, dpr); P.tooth(x, 0.18, true); P.end();
    x.globalAlpha = 0.05 + 0.31 * plate.day;                                // granulation: pooled high up (grainLayer), half as strong as a fleck of bare paper; after dark only the tooth
    x.drawImage(grainLayer(W, Math.ceil(hy * 0.62 / 64) * 64, dpr), 0, 0);       // in steps of 64 px: an easing camera does not remake it every time
    x.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ *
   * Bottom layer pieces
   * ------------------------------------------------------------------ */
  function drawStars(ctx, view, env) {         // paper flecks, 0.6 to 1.6 px, 120 at most; they only twinkle
    var A = smooth((L.night - 0.2) / 0.65) * (1 - L.veil), w = view.w, hy = L.horizonY, t = env.t, i;
    if (A <= 0.01) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = PAL.paper;
    var n = clamp(Math.round(w * hy / 4200), 40, 120);
    for (i = 0; i < n; i++) {
      var h1 = hash(i * 3 + 101), h2 = hash(i * 3 + 102), h3 = hash(i * 3 + 103);
      var a = clamp((L.night - (0.2 + 0.45 * h3)) / 0.2, 0, 1) * (1 - L.veil);     // the brightest come out first
      if (a <= 0) continue;
      var yf = h2 * 1.12, sz = 0.6 + Math.pow(1 - h3, 3);
      a *= (1 - 0.6 * h2 * h2 * h2) * (0.45 + 0.55 * (1 - h3));
      if (!env.reduced) a *= 0.7 + 0.3 * Math.sin(t * (1.1 + 3.6 * h1) + h2 * 40);
      ctx.globalAlpha = a;
      ctx.fillRect(h1 * w - sz / 2, yf * hy - sz / 2, sz, sz);
    }

    // an occasional shooting star (a pure function of t; skipped for reduced motion): one dry paper stroke
    var Pd = 8, tt = t + STAR_SHIFT, cyc = Math.floor(tt / Pd), u = (tt - cyc * Pd) / 0.9;
    if (!env.reduced && u < 1 && A > 0.6 && hash(cyc * 13 + 5) < 0.7) {
      var dir = hash(cyc * 13 + 8) < 0.5 ? -1 : 1, len = 300 * L.unit, e = 1 - (1 - u) * (1 - u);
      var hx = (0.5 - dir * 0.2 + (hash(cyc * 13 + 6) - 0.5) * 0.4) * w + dir * len * e;
      var hyy = (0.12 + 0.25 * hash(cyc * 13 + 7)) * hy + len * 0.4 * e;
      var al = Math.sin(PI * u) * A, seg = len * 0.045 * (0.4 + e), k;
      ctx.strokeStyle = PAL.paper; ctx.lineCap = 'round';
      for (k = 0; k < 9; k++) {
        ctx.globalAlpha = al * (1 - k / 9) * (1 - k / 9);
        ctx.lineWidth = 1.8 * (1 - k / 9) + 0.4;
        ctx.beginPath(); ctx.moveTo(hx - dir * seg * k, hyy - seg * 0.4 * k); ctx.lineTo(hx - dir * seg * (k + 1), hyy - seg * 0.4 * (k + 1)); ctx.stroke();
      }
    }
  }

  /* The discs are drawn live so they glide; their lifted patches ride on the plate a step behind, which nobody can see. */
  function drawDiscs(ctx) {
    var a = L.moonA, R = L.moonR, v = L.sunVis, up = clamp(L.sunAlt, 0, 1);
    ctx.globalCompositeOperation = 'source-over';
    if (a > 0.004) { blob(ctx, 'moonHalo', PAPER[0], PAPER[1], PAPER[2], L.moonX, L.moonY, R * 2.7, R * 2.7, a * 0.2); ctx.globalAlpha = a; ctx.drawImage(spr.moon, L.moonX - R * 1.1, L.moonY - R * 1.1, R * 2.2, R * 2.2); }
    if (v <= 0.004) return;
    R = L.sunR * 1.067;                                                      // the sprite's disc is 60 of its 64
    var ry = R * lerp(0.9, 1, clamp(up * 4, 0, 1));
    var k = 128 / 60, low = 1 - clamp(up * 3, 0, 1), q = 0.8 + 0.15 * low;   // the rays: nearer the disc's own colour when it is low
    ctx.globalAlpha = Math.min(1, v * 1.4) * (0.85 + 0.15 * low);
    ctx.drawImage(tinted('sunRays', spr.rays, lerp(L.sr, LIGHT[0], 1 - q), lerp(L.sg, LIGHT[1], 1 - q), lerp(L.sb, LIGHT[2], 1 - q)), L.sunX - R * k * 1.5, L.sunY - ry * k * 1.5, R * k * 3, ry * k * 3);
    ctx.globalAlpha = Math.min(1, v * 1.4);
    ctx.drawImage(tinted('sun', spr.disc, L.sr, L.sg, L.sb), L.sunX - R, L.sunY - ry, R * 2, ry * 2);
    ctx.drawImage(tinted('sunCore', spr.core, lerp(L.sr, LIGHT[0], 0.45), lerp(L.sg, LIGHT[1], 0.45), lerp(L.sb, LIGHT[2], 0.45)), L.sunX - R, L.sunY - ry, R * 2, ry * 2);
  }

  /* Cloud layers sit on an endless lattice of cells that slides with the wind, so they wrap at any aspect ratio and
   * never pop. The last three rows are the overcast / storm deck. Each layer is painted once into a band a little
   * wider than the screen, at device size, with the paper's tooth over it, and the band slides: a frame is one straight
   * copy per layer. A band is repainted when it has slid a margin's worth, when its colours move a visible step or when
   * the cover changes. */
  /* FAIR-WEATHER CLOUDS COME IN GROUPS. A layer's cells are taken `per` at a time: the first holds the group's lead, the
   * second its companion (smaller, pulled in against the lead and a little lower), and the rest stay open sky until the
   * cover rises. So a frame has one large group, one small one and far streaks, unevenly spaced, and a third of the sky
   * or more is empty. `kinds` = which silhouettes (SHAPES) the lead and the companion may be. */
  var CLOUDS = [
    { y0: 0.84, y1: 0.92, size: 0.36, speed: 0.3, haze: 0.38, seed: 11, per: 5, kinds: [[1, 4], [4, 2]] },  // y0..y1: where the flat bases sit, 0 top .. 1 horizon
    { y0: 0.67, y1: 0.75, size: 0.62, speed: 0.55, haze: 0.12, seed: 23, per: 5, kinds: [[3, 2], [4, 1]] }, // the small group
    { y0: 0.5, y1: 0.56, size: 1.0, speed: 1.0, haze: 0, seed: 37, per: 4, kinds: [[0, 3], [2, 1]] },       // the large group: its tops stay under the noon sun (look(): sunY)
    { y0: 0.36, y1: 0.46, size: 1.25, speed: 0.8, haze: 0.12, seed: 53, deck: 1 },
    { y0: 0.16, y1: 0.24, size: 1.6, speed: 1.15, haze: 0, seed: 71, deck: 1 },
    { y0: 0.6, y1: 0.7, size: 1.1, speed: 0.95, haze: 0.06, seed: 89, deck: 2 }
  ];
  var windDist = 0, seeded = false;
  var bands = [], bandBudget = 0, BM = 160;   // BM: how far a band may slide before it is repainted (CSS px each way)

  function paintBand(b, li, view, Q) {
    var ly = CLOUDS[li], dpr = view.dpr || 1, w = view.w, hy = L.horizonY;
    var dwMax = Q.cw * 1.28 * Q.wide, dhMax = Q.cw * 1.28 * Q.tall;
    var yTop = Math.floor(ly.y0 * hy - dhMax * 0.8) - 1, yBot = Math.ceil(ly.y1 * hy + dhMax * 0.2) + 1;
    var Wc = Math.ceil((w + 2 * BM) * dpr), Hc = Math.max(1, Math.ceil((yBot - yTop) * dpr));
    if (!b.c) b.c = mk(Wc, Hc);
    if (b.c.width !== Wc || b.c.height !== Hc) { b.c.width = Wc; b.c.height = Hc; }
    var x = b.c.getContext('2d'), vi, i;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, Wc, Hc);
    x.setTransform(dpr, 0, 0, dpr, BM * dpr, -yTop * dpr);
    var first = Math.floor((-BM - dwMax / 2) / Q.cell - Q.drift), last = Math.ceil((w + BM + dwMax / 2) / Q.cell - Q.drift);
    var per = ly.per || 1, N = 60;                                          // 60 cells round: whole groups of 4 and of 5
    for (vi = 0; vi < NV; vi++) {                                           // by variant, so each tinted sprite is made once
      var sprite = null;
      for (i = first; i <= last; i++) {
        var id = ((i % N) + N) % N, hs = ly.seed * 1000 + id * 3, a = 1, gk = id % per, gh = ly.seed * 1000 + (id - gk) * 3, lead = 1, pull = 0, drop = 0;
        if (ly.deck) { if (id % NV !== vi) continue; }
        else {
          if (ly.kinds[gk ? 1 : 0][hash(gh + 5 + gk) < 0.5 ? 0 : 1] !== vi) continue;
          // the lead is always there, its companion nearly always; the open cells fill in as cloud cover rises
          a = clamp((Q.fill - (gk === 0 ? 0 : gk === 1 ? 0.16 + 0.3 * hash(gh + 7) : 0.5 + 0.4 * hash(hs + 7))) / 0.12, 0, 1);
          if (a <= 0.01) continue;
          if (gk === 1) { lead = 0.56 + 0.2 * hash(hs + 8); pull = -(0.2 + 0.25 * hash(hs + 9)); drop = 0.05 + 0.04 * hash(hs + 10); }
          else if (gk > 1) lead = 0.5 + 0.3 * hash(hs + 8);
        }
        var sz = (ly.deck ? 0.72 + 0.56 * hash(hs + 1) : (0.92 + 0.3 * hash(hs + 1)) * lead) * (0.55 + 0.45 * a), dw = Q.cw * sz * Q.wide, dh = Q.cw * sz * Q.tall;   // new clouds grow in
        var cx = (i + 0.5 + (ly.deck ? 0.6 : 0.36) * (hash(hs) - 0.5) + pull + Q.drift) * Q.cell, cy = (lerp(ly.y0, ly.y1, hash(ly.deck ? hs + 2 : gh + 2)) + drop) * hy;
        if (!sprite) sprite = tintCloud(ly.deck || Q.cq > 0.6 ? vi + NV : vi, Q.tr, Q.tg, Q.tb, Q.ur, Q.ug, Q.ub);
        x.globalAlpha = Math.min(1, a * 3) * (1 - ly.haze * 0.25);
        x.drawImage(sprite, cx - dw / 2, cy - dh * 0.8, dw, dh);
      }
    }
    x.globalAlpha = 1;
    P.begin(x, dpr, 0, dpr); P.tooth(x, 0.3); P.end();                      // the cloud is the same sheet of paper as the sky round it
    b.d0 = Q.drift; b.cell = Q.cell; b.unit = L.unit; b.hy = hy; b.yTop = yTop; b.w = w; b.dpr = dpr;
    b.k1 = Q.k1; b.k2 = Q.k2; b.cq = Q.cq; b.fill = Q.fill;
  }

  var BP = {};
  function drawClouds(ctx, view, li, tNow) {
    var ly = CLOUDS[li], c = L.c, hy = L.horizonY, dpr = view.dpr || 1, Q = BP;
    var amount = ly.deck === 2 ? Math.max(L.storm, smooth((L.wet - 0.3) / 0.6) * 0.7) : ly.deck ? smooth((L.cloud - 0.5) / 0.42) : 1;
    if (amount <= 0.01) return;
    var dark = ly.deck ? lerp(1, ly.deck === 2 ? 0.8 : 0.92, L.ov) : 1, hz = ly.haze, k = lerp(1, dark, 0.5);
    Q.tr = lerp(c[15], c[9], hz) * k; Q.tg = lerp(c[16], c[10], hz) * k; Q.tb = lerp(c[17], c[11], hz) * k;
    Q.ur = lerp(c[18], c[9], hz) * dark; Q.ug = lerp(c[19], c[10], hz) * dark; Q.ub = lerp(c[20], c[11], hz) * dark;
    if (!ly.deck) {                                                         // the horizon's air and the storm deck's weight live on the plate: fold them into the paint
      var vk = L.veilA * 0.55, hk = li === 0 ? 0.3 * L.hazeA : 0;
      Q.tr = lerp(lerp(Q.tr, c[18] * 0.8, vk), L.hr, hk); Q.tg = lerp(lerp(Q.tg, c[19] * 0.8, vk), L.hg, hk); Q.tb = lerp(lerp(Q.tb, c[20] * 0.84, vk), L.hb, hk);
      Q.ur = lerp(lerp(Q.ur, c[18] * 0.8, vk), L.hr, hk); Q.ug = lerp(lerp(Q.ug, c[19] * 0.8, vk), L.hg, hk); Q.ub = lerp(lerp(Q.ub, c[20] * 0.84, vk), L.hb, hk);
    }
    Q.k1 = ((Q.tr >> 2) << 12) | ((Q.tg >> 2) << 6) | (Q.tb >> 2); Q.k2 = ((Q.ur >> 2) << 12) | ((Q.ug >> 2) << 6) | (Q.ub >> 2);
    Q.cq = Math.round(L.cloud * 24) / 24;
    Q.fill = Math.round(Math.min(1.12, 0.38 + L.cloud * 0.83 - L.heat * 0.2) * 40) / 40;
    Q.cw = L.unit * 430 * ly.size; Q.cell = Q.cw * (ly.deck ? 0.52 : 0.8);
    Q.wide = ly.deck ? 1.45 : lerp(1, 1.3, Q.cq); Q.tall = (ly.deck ? 0.62 : lerp(1, 0.74, Q.cq)) * 0.5;
    Q.drift = windDist * ly.speed * 0.2 - (view.camX - SS.W.STAND_X) * view.scale * 0.06 * ly.speed / Q.cell;

    var b = bands[li] || (bands[li] = { c: null, at: -1e9 });
    var off = b.c ? (Q.drift - b.d0) * Q.cell : 0, sx = b.c ? L.unit / b.unit : 1;
    var hard = !b.c || b.w !== view.w || b.dpr !== dpr || Math.abs(off) > BM * sx - 2;
    var shape = !hard && (b.cq !== Q.cq || b.fill !== Q.fill || Math.abs(sx - 1) > 0.002 || Math.abs(hy - b.hy) > 0.5);
    var tint = !hard && (b.k1 !== Q.k1 || b.k2 !== Q.k2);
    if (hard || ((shape || tint) && bandBudget > 0 && tNow - b.at > (shape ? 120 : 400))) {
      if (!hard) bandBudget--;
      paintBand(b, li, view, Q); b.at = tNow; off = 0; sx = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = ly.deck ? Math.min(1, amount * 3) : li === 0 ? 1 - 0.9 * L.ov : 1;   // under a grey deck the far streaks go: the horizon is left as a pale gap
    if (Math.abs(sx - 1) < 1e-4 && Math.abs(hy - b.hy) < 0.02) put1(ctx, b.c, off - BM, b.yTop, dpr);
    else {                                                                  // the camera is easing: stretch the old band until its turn to be repainted
      var fm = (ly.y0 + ly.y1) / 2;
      ctx.drawImage(b.c, off - BM * sx, fm * hy - (fm * b.hy - b.yTop) * sx, b.c.width / dpr * sx, b.c.height / dpr * sx);
    }
  }

  var rainArmed = false, rainbowT = 0, RAINBOW_SECS = 28;
  /* the Rainbow ring (core.js ITEMS AND BELL contract): a full rainbow over the street, the rain thinning under it */
  var bowOn = false, bowA = 0, bowC = null;
  if (SS.on) {
    SS.on('ring:special', function (p) { if (p && p.id === 'rainbow') bowOn = true; });
    SS.on('ring:end', function (p) { if (p && p.id === 'rainbow') bowOn = false; });
    SS.on('phase', function () { bowOn = false; });
  }
  function drawRingBow(ctx, view) {
    if (bowA <= 0.01) return;
    var dpr = view.dpr || 1, R = Math.min(L.horizonY * 0.82, view.w * 0.52), cx = view.w * 0.5, y = L.horizonY + R * 0.3;   // its top clear of the HUD
    var W = Math.max(1, Math.round(R * 2.2 * dpr)), Hh = Math.max(1, Math.round(R * 1.05 * dpr));
    if (!bowC || bowC.width !== W || bowC.height !== Hh) {                  // a lifted patch of sky and the five bands, composed once at this size
      if (!bowC) bowC = mk(W, Hh); else { bowC.width = W; bowC.height = Hh; }
      var x = bowC.getContext('2d');
      x.setTransform(dpr, 0, 0, dpr, R * 1.1 * dpr, R * 1.05 * dpr);
      x.globalAlpha = 0.4; x.drawImage(spr.soft, -R * 1.1, -R * 1.05, R * 2.2, R * 0.9);
      x.globalAlpha = 0.9; x.drawImage(spr.rainbow, -R * 1.016, -R * 1.016, R * 2.032, R * 1.016);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = bowA;
    put1(ctx, bowC, cx - R * 1.1, y - R * 1.05, dpr);
  }

  function drawBolt(ctx, view) {               // one paper flash behind the skyline and a broken paper bolt
    var f = L.flash, s = view.scale, hy = L.horizonY, sd = L.bolt * 1000 + 7, i, b;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = f * 0.2; ctx.fillStyle = PAL.paper;
    ctx.fillRect(-PAD, -PAD, view.w + PAD * 2, view.h + PAD * 2);
    if (f < 0.12) return;
    var x = (0.18 + 0.64 * hash(sd)) * view.w, y = hy * 0.1, n = 15, dy = hy * (0.78 + 0.2 * hash(sd + 1)) / n;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (i = 1; i <= n; i++) {
      var px = x, py = y;
      x += (hash(sd + i * 5) - 0.5) * 46 * s + (hash(sd + 2) - 0.5) * 16 * s; y += dy * (0.7 + 0.6 * hash(sd + i * 5 + 1));
      ctx.lineTo(x, y);
      if (i > 2 && i < n - 2 && hash(sd + i * 5 + 2) < 0.3) {               // a fork peels off and dies out
        var bx = x, by = y, side = hash(sd + i * 5 + 3) < 0.5 ? -1 : 1;
        for (b = 1; b <= 5; b++) {
          bx += side * (10 + 26 * hash(sd + i * 31 + b)) * s; by += dy * (0.35 + 0.5 * hash(sd + i * 37 + b));
          ctx.lineTo(bx, by);
        }
        ctx.moveTo(x, y);
      }
      if (px === x && py === y) break;
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    ctx.setLineDash([34 * s, 3 * s, 15 * s, 4 * s]);                        // the brush skipped
    ctx.globalAlpha = Math.min(1, f * 1.5); ctx.strokeStyle = PAL.paper; ctx.lineWidth = 2 * Math.max(1, s); ctx.stroke();
    ctx.setLineDash([]);
  }

  function ok(ctx, view, env) {
    if (!ctx || !view || !env || !(view.w > 0) || !(view.h > 0)) return false;
    if (!spr) build();
    return true;
  }
  function clock() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

  function draw(ctx, view, env) {
    if (!ok(ctx, view, env)) return;
    look(view, env);
    hazeRGB();
    var w = view.w, h = view.h, c = L.c, tNow = clock();
    var hc = clamp(Math.ceil(view.groundY + 28 * view.scale), 8, Math.ceil(h));   // the ground covers everything below this line
    ensurePlate(view, env, hc, tNow);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = css(L.hr, L.hg, L.hb); ctx.fillRect(-PAD, hc - 1, w + PAD * 2, h - hc + PAD + 1);   // under-fill: no gap can ever show
    ctx.fillStyle = css(c[0], c[1], c[2]); ctx.fillRect(-PAD, -PAD, w + PAD * 2, PAD);
    ctx.save();                                                               // the sky is too far away to shake: a straight copy on the raw pixel grid
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(plate.hi, 0, 0);
    ctx.restore();

    drawStars(ctx, view, env);
    drawDiscs(ctx);
    bandBudget = 1;
    drawClouds(ctx, view, 0, tNow);
    drawClouds(ctx, view, 1, tNow);
    drawClouds(ctx, view, 2, tNow);
    drawClouds(ctx, view, 3, tNow);
    drawClouds(ctx, view, 5, tNow);
    drawClouds(ctx, view, 4, tNow);
    drawRingBow(ctx, view);                                                   // over the cloud deck: the clouds part for it
    if (L.flash > 0.01) drawBolt(ctx, view);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------------ *
   * Top layer pieces
   * ------------------------------------------------------------------ */
  function drawLeaves(ctx, view, env) {
    var nf = clamp((Math.abs(+env.wind || 0) - 0.04) * 26, 0, 24), s = view.scale, t = env.t, i;
    if (env.reduced) nf = Math.min(nf, 3);
    var n = Math.ceil(nf), track = view.w + 120 * s, petal = env.loc === 'park';
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < n; i++) {
      var h1 = hash(i * 7 + 1), h2 = hash(i * 7 + 2), h3 = hash(i * 7 + 3);
      var x = ((h1 * track + windDist * (150 + 170 * h2) * s) % track + track) % track - 60 * s;
      var y = view.groundY + (h3 - 0.62) * 300 * s + Math.sin(t * (0.7 + h2) + h1 * 9) * 16 * s + Math.sin(x * 0.012 / s + h3 * 7) * 26 * s;
      var sz = (11 + 8 * h2) * s;
      ctx.save(); ctx.translate(x, y);
      ctx.rotate(env.reduced ? h1 * 6 : t * (1.4 + 2.4 * h3) * (h1 > 0.5 ? 1 : -1) + h1 * 6);
      ctx.scale(1, env.reduced ? 0.8 : Math.cos(t * (2 + 3 * h2) + h3 * 6));     // tumbling end over end
      ctx.globalAlpha = clamp(nf - i, 0, 1);
      ctx.drawImage(spr.leaves[petal ? 3 : i % 3], -sz / 2, -sz * 0.3125, sz, sz * 0.625);
      ctx.restore();
    }
  }

  /* The frame film (art bible 2.6). It is AIR, not light: the hour and the weather are multiplied into the art by
   * Paint.tone, and this only ties the frame together. Each film is a translucent wash, and washes laid over one another
   * are still one wash, so the whole film is a single plain fill.
   * Ceilings: golden 5%, night (the indigo anchor) 8%, overcast and rain 10%, storm 14%, heat 8%; the colours are the bible's. */
  function grade(ctx, view) {
    var n = L.night, st = L.storm, ov = L.ov, K = 1, cr = 0, cg = 0, cb = 0, a;
    function wash(r, g, b, al) { if (al > 0) { K *= 1 - al; cr = cr * (1 - al) + r * al; cg = cg * (1 - al) + g * al; cb = cb * (1 - al) + b * al; } }
    wash(255, 180, 110, 0.05 * L.warm * (1 - ov * 0.8) * (1 - n * 0.6));
    wash(INDIGO[0], INDIGO[1], INDIGO[2], 0.08 * n);
    wash(180, 177, 207, 0.10 * Math.max(ov * 0.7, L.wet) * (1 - st) * (1 - 0.45 * n));   // lighter after dark: the night has dimmed things already
    wash(143, 139, 180, 0.14 * st * (1 - 0.45 * n));
    wash(255, 243, 214, 0.08 * L.heat * (1 - n));
    a = 1 - K;
    ctx.globalCompositeOperation = 'source-over';
    if (a > 0.006) {
      ctx.globalAlpha = a; ctx.fillStyle = css(cr / a, cg / a, cb / a);
      ctx.fillRect(-PAD, -PAD, view.w + PAD * 2, view.h + PAD * 2);
    }
  }

  /* The sun veil (art bible 5): warm air over the sunny upper left, baked once per size through Paint.veil and laid as
   * one straight copy. VEIL_MAX is the bible's ceiling and the bake itself never reaches full strength, so no pixel takes
   * more than 15%. It fades with the sun's height and goes in grey weather and at night. When the sun is low its own
   * side of the sky takes a little of its gold instead (the same ceiling; the two never meet at strength). */
  var VEIL_MAX = 0.15, veilC = null, veilKey = '';
  function sunVeil(ctx, view) {
    var dpr = view.dpr || 1, up = clamp(L.sunAlt, 0, 1), fair = (1 - L.ov) * (1 - L.night) * (1 - L.storm);
    var a = VEIL_MAX * smooth(up / 0.45) * fair;
    ctx.globalCompositeOperation = 'source-over';
    if (a > 0.01) {
      var y0 = L.horizonY * 0.62, W = Math.max(4, Math.round(view.w * 0.68 * dpr)), H = Math.ceil((view.groundY + view.sidewalkH * 0.5 - y0) * dpr / 32) * 32, key = W + 'x' + H;   // in steps: an easing camera does not rebake it
      if (key !== veilKey) {
        var q = mk(Math.ceil(W / 4), Math.ceil(H / 4)), g = q.getContext('2d');
        P.begin(g, 1, 0, dpr); P.veil(g, 0, 0, q.width, q.height, 300, 1); P.end();
        if (!veilC) veilC = mk(W, H); else { veilC.width = W; veilC.height = H; }
        veilC.getContext('2d').drawImage(q, 0, 0, W, H); q.width = 0; veilKey = key;
      }
      ctx.globalAlpha = a; put1(ctx, veilC, 0, y0, dpr);
    }
    var sp = VEIL_MAX * L.sunVis * L.warm * (1 - smooth(up / 0.45)) * fair;
    if (sp > 0.01) {
      var big = L.horizonY * 0.95, s = tinted('spill', spr.soft, L.gr, L.gg, L.gb);
      ctx.globalAlpha = sp;
      put1(ctx, fitted('spill', s, tintKey('spill'), big * dpr, big * dpr), L.sunX - big / 2, L.sunY - big / 2, dpr);
    }
  }

  function drawHeat(ctx, view, env) {          // ochre haze lifting off the pavement, paper motes in the air
    var s = view.scale, w = view.w, t = env.t, heat = L.hot, i;
    if (heat <= 0.02) return;
    var band = tinted('band', spr.soft, LIGHT[0], LIGHT[1], LIGHT[2]);
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < 4; i++) {
      var f = (t * 0.07 + hash(i + 300)) % 1, bw = w * (0.6 + 0.4 * hash(i + 310)), bh = (30 + 26 * f) * s;
      var bx = hash(i + 320) * w + Math.sin(t * 0.3 + i * 2.1) * 30 * s, by = view.groundY + view.sidewalkH * 0.3 - f * 110 * s;
      ctx.globalAlpha = heat * 0.2 * Math.sin(PI * f);
      ctx.drawImage(band, bx - bw / 2, by - bh / 2, bw, bh);
    }
    ctx.fillStyle = PAL.paper;
    var n = env.reduced ? 14 : 40, top = view.groundY * 0.28, span = view.groundY + view.sidewalkH - top;
    for (i = 0; i < n; i++) {
      var h1 = hash(i * 5 + 400), h2 = hash(i * 5 + 401), h3 = hash(i * 5 + 402);
      var x = ((h1 * w + Math.sin(t * 0.21 + h2 * 20) * 26 * s + windDist * 34 * s) % w + w) % w;
      var y = top + ((h2 * span - t * (3 + 6 * h3) * s) % span + span) % span;
      var tw = 0.5 + 0.5 * Math.sin(t * (0.7 + 1.6 * h3) + h1 * 30), sz = (1 + 1.4 * h3) * Math.max(1, s);
      ctx.globalAlpha = heat * 0.55 * tw * tw;
      ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
    }
  }

  /* Mist hanging low over the ground, in the place's own air colour: in the rain, and for a while after it as the
   * street steams dry. */
  function drawMist(ctx, view, env, a) {
    if (a <= 0.01) return;
    var s = view.scale, dpr = view.dpr || 1, w = view.w, t = env.reduced ? 0 : env.t, i;
    var mw = 640 * L.unit, mh = mw * 0.22, track = w + mw, air = rgbOf(AIR[env.loc] || AIR.street);
    var m = fitted('mist', tinted('mist', spr.soft, air[0], air[1], air[2]), tintKey('mist'), mw * dpr, mh * dpr);
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < 3; i++) {
      var mx = ((hash(i + 510) * track + windDist * 40 * s + t * 5 * s * (0.5 + hash(i + 520))) % track + track) % track - mw;
      ctx.globalAlpha = a * (0.75 + 0.25 * Math.sin(t * 0.4 + i * 2.2));
      put1(ctx, m, mx, view.groundY + view.sidewalkH * (i * 0.42 - 0.2) - mh / 2, dpr);
    }
  }

  var RAIN = [                                // far, middle, near: count per 1280x720, length, speed, width, alpha, reach. Every streak is paper
    { n: 300, len: 14, v: 600, lw: 1, a: 0.2, reach: 0.2 },
    { n: 180, len: 24, v: 860, lw: 1.2, a: 0.32, reach: 1.0 },
    { n: 72, len: 44, v: 1250, lw: 1.5, a: 0.45, reach: 99 }
  ];
  function drawRain(ctx, view, env) {
    var s = view.scale, w = view.w, h = view.h, t = env.t, wet = L.wet, wind = +env.wind || 0, i, li;
    var dens = wet * Math.max(0.42, w * h / 921600) * (env.reduced ? 0.4 : 1) * (1 - 0.65 * bowA), gy = view.groundY;

    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt'; ctx.strokeStyle = PAL.paper; ctx.fillStyle = PAL.paper;
    // a gust now and then drives the rain harder and flatter for a second or two
    var gust = env.reduced ? 0 : L.storm * Math.max(0, Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1.3));
    for (li = 0; li < 3; li++) {                                            // streaks in three depths, one path each
      var R = RAIN[li], n = Math.min(700, Math.ceil(R.n * dens * (1 + 0.5 * gust))), len = R.len * s * (1 + 0.3 * gust);
      var slant = (wind < 0 ? -0.1 : 0.1) * wet + wind * (0.4 + 0.12 * li) * (1 + 0.6 * gust);
      var span = Math.min(h, gy + view.sidewalkH * R.reach) + len, lane = w + Math.abs(slant) * span + 20, x0 = slant > 0 ? -slant * span : 0;
      ctx.beginPath();
      for (i = 0; i < n; i++) {
        var id = li * 4096 + i, tt = t * R.v * s * (0.85 + 0.3 * hash(id)) / span + hash(id + 9001), cyc = Math.floor(tt);
        var y = (tt - cyc) * span, x = x0 + hash(id * 31 + cyc * 17) * lane + slant * y, dl = len * (0.65 + 0.7 * hash(id + 77));
        ctx.moveTo(x - slant * dl, y - dl); ctx.lineTo(x, y);
      }
      ctx.globalAlpha = R.a * (0.6 + 0.4 * wet); ctx.lineWidth = R.lw * Math.max(1, s * 0.8); ctx.stroke();
    }

    // splashes: a small paper ellipse spreading on the ground and a few drops kicked up
    var ns = Math.min(90, Math.ceil(54 * dens)), floor = Math.min(h, gy + view.sidewalkH * 2.4);
    for (i = 0; i < ns; i++) {
      var Pd = 0.5 + 0.45 * hash(i + 700), st = t / Pd + hash(i + 701), sc = Math.floor(st), f = st - sc;
      var yv = hash(i * 29 + sc * 57 + 703), sx = hash(i * 17 + sc * 131 + 702) * w, sy = gy + 5 * s + yv * (floor - gy - 5 * s);
      var ds = (0.55 + 0.75 * yv) * s, rx = (2.5 + 9 * f) * ds;
      ctx.globalAlpha = (1 - f) * (1 - f) * 0.4;
      ctx.beginPath(); ctx.ellipse(sx, sy, rx, rx * 0.26, 0, 0, TAU); ctx.fill();
      if (f < 0.4) {
        var up = Math.sin(PI * f / 0.4) * 8 * ds, dx = (3 + 9 * f) * ds, d = 1.4 * ds;
        ctx.globalAlpha = 0.7 * (1 - f / 0.4);
        ctx.fillRect(sx - dx - d / 2, sy - up - d, d, d); ctx.fillRect(sx + dx - d / 2, sy - up * 0.7 - d, d, d);
        ctx.fillRect(sx - d / 2, sy - up * 1.3 - d, d, d);
      }
    }
  }

  function drawGusts(ctx, view, env) {         // faint dry paper strokes when it is really blowing
    var wind = +env.wind || 0, g = smooth((Math.abs(wind) - 0.45) / 0.4), s = view.scale, t = env.t, dir = wind < 0 ? -1 : 1, i;
    if (g <= 0.01) return;
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = PAL.paper; ctx.lineCap = 'round'; ctx.lineWidth = 1.5 * s;
    for (i = 0; i < 12; i++) {
      var st = t / 1.2 + hash(i + 800), cyc = Math.floor(st), f = st - cyc;
      var len = (70 + 90 * hash(i * 11 + cyc + 801)) * s, y = (0.12 + 0.8 * hash(i * 13 + cyc * 7 + 802)) * (view.groundY + view.sidewalkH);
      var x = hash(i * 19 + cyc * 3 + 803) * (view.w + len * 2) - len + dir * f * 280 * s, bend = (hash(i + 804) - 0.5) * 16 * s;
      ctx.globalAlpha = Math.sin(PI * f) * 0.2 * g;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dir * len * 0.5, y + bend, x + dir * len, y + bend * 0.3); ctx.stroke();
    }
  }

  /* The corners (art bible 5): by day the frame eases toward paper at 8%, at night toward indigo at 10%. Never a dark
   * photographic vignette. Four small straight copies (the middle of every edge is clear). */
  var corners = null;
  function drawCorners(ctx, view) {
    var dpr = view.dpr || 1, w = view.w, h = view.h, cw = Math.ceil(w * 0.25 * dpr), ch = Math.ceil(h * 0.25 * dpr), i, x;
    var nite = L.night > 0.5 ? 1 : 0, a = nite ? 0.10 * (L.night * 2 - 1) : 0.08 * (1 - L.night * 2);
    if (a <= 0.004) return;
    if (!corners || corners[0].width !== cw || corners[0].height !== ch || corners.nite !== nite) {
      corners = [];
      for (i = 0; i < 4; i++) {                                             // each corner ready-flipped at device size, in the hour's colour
        corners[i] = mk(cw, ch); x = corners[i].getContext('2d');
        x.save(); x.translate(i & 1 ? cw : 0, i & 2 ? ch : 0); x.scale(i & 1 ? -1 : 1, i & 2 ? -1 : 1);
        x.drawImage(spr.corner, 0, 0, cw, ch); x.restore();
        x.globalCompositeOperation = 'source-in'; x.fillStyle = nite ? PAL.indigo : PAL.paper; x.fillRect(0, 0, cw, ch);
      }
      corners.nite = nite;
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = a;
    for (i = 0; i < 4; i++) put1(ctx, corners[i], i & 1 ? 0 : w - cw / dpr, i & 2 ? 0 : h - ch / dpr, dpr);
  }

  var lightsWarned = false;
  function drawWeather(ctx, view, env) {
    if (!ok(ctx, view, env)) return;
    look(view, env);
    drawLeaves(ctx, view, env);                                             // solid things first, so the film lies over them too
    grade(ctx, view);
    sunVeil(ctx, view);
    if (SS.Backdrops && SS.Backdrops.drawLights) {                          // lamps, bulbs and neon shine over the filmed frame
      try { SS.Backdrops.drawLights(ctx, view, env); } catch (e) { if (!lightsWarned) { lightsWarned = true; console.error('[SS.Sky] lights failed', e); } }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    drawHeat(ctx, view, env);
    // steam off the wet street for a while after the rain has passed
    var after = rainbowT > 0 ? smooth(rainbowT / RAINBOW_SECS * 2.5) * (1 - L.night * 0.5) : 0;
    drawMist(ctx, view, env, Math.max(L.wet * 0.2, after * 0.16));
    if (L.wet > 0.02) drawRain(ctx, view, env);
    if (!env.reduced) drawGusts(ctx, view, env);
    if (L.flash > 0.01) {                                                   // the strike lights the street for an instant: paper, and with the sky's flash never over 35%
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = L.flash * 0.15; ctx.fillStyle = PAL.paper;
      ctx.fillRect(-PAD, -PAD, view.w + PAD * 2, view.h + PAD * 2);
    }
    drawCorners(ctx, view);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function update(dt, view, env) {
    if (!env) return;
    dt = dt > 0 ? Math.min(dt, 0.1) : 0;
    var wind = +env.wind || 0, wet = env.weather ? +env.weather.wet || 0 : 0;
    if (!seeded) { seeded = true; windDist = wind * (+env.t || 0); }        // frozen debug frames differ by t
    windDist += wind * dt * (env.reduced ? 0.4 : 1);
    if (wet > 0.35) { rainArmed = true; rainbowT = 0; }
    else if (rainArmed && wet < 0.12) { rainArmed = false; rainbowT = RAINBOW_SECS; }
    if (rainbowT > 0) rainbowT -= dt;
    bowA = env.reduced ? (bowOn ? 1 : 0) : clamp(bowA + (bowOn ? dt * 0.8 : -dt * 0.6), 0, 1);
  }

  SS.Sky = { draw: draw, drawWeather: drawWeather, update: update };
})();
