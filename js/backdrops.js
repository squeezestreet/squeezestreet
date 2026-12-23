/* Squeeze Street — backdrops.js
 * The world behind (and just in front of) the actors: five hand-drawn dioramas.
 *
 *   SS.Backdrops.update(dt, view, env)     scene bookkeeping (optional; drawBack does it if this is not called)
 *   SS.Backdrops.drawBack(ctx, view, env)  far, mid and near layers plus the ground, to the bottom of the canvas
 *   SS.Backdrops.drawFront(ctx, view, env) low props and traffic in front of the actors
 *   SS.Backdrops.drawLights(ctx, view, env) the night's glows (lanterns, bulbs, neon), added over the finished frame; sky.js
 *                                          calls it from drawWeather once the frame has its grade, so they stay bright
 *
 * How it works: a location is a list of passes, back to front. A "strip" pass is static art painted once (in world
 * units) onto an offscreen canvas wide enough for the view plus a margin; an "fn" pass draws the moving things every
 * frame. Once the camera is still, what is on screen of each strip is composed once more at device size on the pixel
 * grid, with the light of the hour in it, and a frame lays each one down as a straight copy. Sprites are drawn from copies
 * at their exact size on screen, pixel-snapped; a sway is a stack of whole-pixel slices.
 *
 * Light (art bible 2.6 and 5). Every painter paints neutral noon. The engine re-lights it, and nothing is repainted:
 *   1. TONE: SS.Paint.tone with SS.Paint.light(env): one multiply for the whole town (golden hour, the violet night, rain)
 *      and the night's lift. Strips are toned at screen size when they are composed, sprites as toned copies, both re-made
 *      when the light's key moves. A sprite made with { live: 1 } (a car, a cyclist) takes the people's light instead:
 *      by hour only, never by rain. K.lit(hex) gives a flat colour the same tone for what is drawn live.
 *   2. CAST: everything that throws a shadow on the ground (the fence and hedge along the back of the walkway, K.caster
 *      trees, K.cast sprites) goes into one layer, the layer is made one flat violet (#4d4790) so shadows that overlap do
 *      not step, and it is laid at LT.shA, which fades with the sun, cloud, rain and night.
 *   3. AIR: haze lies at the foot of every strip behind the main plane (p < 1; S.strip({ haze: 0 }) turns it off, a number
 *      sets its strength, hazeY its height, S.air its colour under cloud); it fades with the sun. K.haze is the same dab
 *      for a place's own.
 *   4. LAMPS: lit windows are touches of lamp colour, glows and pools are soft dabs (never added light), and inside a pool
 *      (S.wash) a strip shows its daytime painting again.
 * For the ground also: in rain the wet sheen and its reflections.
 *
 * When a place is painted again (and only then): at boot, in one go under the loading splash; for a new place; for a new
 * pixel density; when the zoom has settled more than REBAKE (1.25x) away from the size the art was painted at; when the
 * view has left the painted margin. Anything smaller is a re-fit: the same paint, laid down at the new size. A resize is
 * waited out (SETTLE_MS without the canvas changing) before any of it. Apart from boot, a place is painted in the
 * background a few ms per frame while the old art stays on screen, stretched if need be.
 *
 * Steps (for painters): `paint` of S.strip and of S.sprite is one function, or a LIST of functions with the same
 * arguments. A list is painted one function per step, and the engine may let a frame pass between two steps, so:
 *   - keep each function under 12 ms at 390x844 density 2. One function = one step, however long it takes.
 *   - every function of a list starts from the same canvas state (the strip's transform, full alpha, no clip): nothing set
 *     on `g` in one function reaches the next. What is painted stays, so later functions paint over earlier ones.
 *   - S.light and S.wash work in any of them. S.tf is cleared after each.
 *   - steps run in the order the place asked for them, so a strip may draw a sprite made before it.
 * A frame runs steps for FRAME_MS (5 ms); a step it expects to cost more than that gets a frame to itself. It expects a
 * strip step to cost what the dearest strip step so far cost (per pixel density), and likewise for sprites.
 * SS.Backdrops.stats counts the paintings (by cause) and the re-fits, and keeps the dearest step, the dearest background
 * frame and the last whole place in ms: the numbers a painter's budget is checked against.
 *
 * Files: this one is the engine and the registry. js/backdrops-kit.js holds the painters the places share, and each
 * place is its own file (js/loc-street.js, loc-park.js, loc-beach.js, loc-downtown.js, loc-carnival.js) that ends with
 * SS.Backdrops.register(id, build). They borrow from the engine through SS.Backdrops.kit (the list at the end of this
 * file); backdrops-kit.js adds its own painters to the same object.
 *
 * Coordinates inside painters: x = world x, y = 0 on the back edge of the walkway, negative is up.
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, hash = SS.hash, clamp = SS.clamp, lerp = SS.lerp;
  var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  var floor = Math.floor, ceil = Math.ceil, round = Math.round, min = Math.min, max = Math.max;
  var CX = W.STAND_X, WALK = W.SIDEWALK_H;
  var P = SS.Paint, PAL = SS.ART.pal;
  var SHADE = PAL.coolShade, LAMP = PAL.warmLight, LIGHT = PAL.lemonPale, PAPER = PAL.paper;   // the one violet of every shadow, every artificial light, the sun in the air, the only white
  var FONT = '"Figtree", system-ui, sans-serif';
  var NODASH = [];

  /* ------------------------------------------------------------------ helpers */
  function H(i, k) { return hash(Math.imul(i | 0, 73856093) ^ Math.imul((k | 0) + 11, 19349663)); }
  function mk(w, h) { var c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; }
  function now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

  var hexCache = {};
  function rgb(h) { var c = hexCache[h]; if (c) return c; var n = parseInt(h.slice(1), 16); return (hexCache[h] = [n >> 16, (n >> 8) & 255, n & 255]); }
  function mixHex(a, b, t) {
    var A = rgb(a), B = rgb(b), n = (round(A[0] + (B[0] - A[0]) * t) << 16) | (round(A[1] + (B[1] - A[1]) * t) << 8) | round(A[2] + (B[2] - A[2]) * t);
    return '#' + (0x1000000 + n).toString(16).slice(1);
  }
  function rgba(h, a) { var A = rgb(h); return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + a + ')'; }

  /* Light for this frame, shared by every pass. */
  var TONE_PX = 170000, stripsWait = false;
  var LT = { tone: 0, night: 0, dark: 0, warm: 0, sun: 1, rim: 0, heat: 0, wet: 0, cloud: 0, storm: 0, side: 1, budget: 0, q: -1, d: 0.5, shA: 0, shX: 0, shY: 0, gold: 0 };
  var INK = SS.ART.ink;
  var LL = P.light(null), DPR = 1, litMemo = {}, litKey = '';   // the town's light this frame (SS.Paint.light), the view's pixel density
  /* THE TOWN'S LIGHT MOVES IN FEWER STEPS THAN THE KIT'S CLOCK. Every step of Paint.light's key makes every strip and every
   * sprite of the place be toned again, and a played day has 39 of them. So the town holds the light it has until the
   * clock is two steps away in a channel (or the bucket, plain daylight or the night's lift changes), which halves the
   * steps while the hour runs; once the clock has stood on one key for HOLD_FRAMES the town takes it exactly, so a still
   * hour (a frozen frame, the title, a long rain) is the bible's colour to the bit. */
  var HOLD_FRAMES = 240, heldKey = '', heldN = 0;
  function lightFar(a, b) {
    var A = a.key.split('.'), B = b.key.split('.'), i;
    if (A[0] !== B[0] || !a.mul !== !b.mul || abs(A[4] - B[4]) >= 2) return true;
    for (i = 1; i < 4; i++) if (abs(A[i] - B[i]) > 12) return true;
    return false;
  }
  function townLight(env) {
    var n = P.light(env);
    if (n.key === LL.key) { heldKey = ''; return n; }
    heldN = n.key === heldKey ? heldN + 1 : 0; heldKey = n.key;
    if (!litKey || heldN >= HOLD_FRAMES || lightFar(LL, n)) { heldKey = ''; return n; }
    return LL;
  }
  /** a flat colour under this hour's light, toned as the town's art is (the multiply, then the night's lift); k = how much
   *  of the tone it takes, 0..1. Memoised until the light moves a step: safe every frame */
  function lit(hex, k) {
    var key = k == null ? hex : hex + k, v = litMemo[key], c, m, l, t, a, i, o;
    if (v) return v;
    if (!LL.mul && !LL.liftA) return hex;
    t = k == null ? 1 : k; c = rgb(hex); m = LL.mul ? rgb(LL.mul) : null; l = rgb(LL.lift); a = LL.liftA * t; o = [];
    for (i = 0; i < 3; i++) { v = c[i] * (m ? lerp(1, m[i] / 255, t) : 1); o[i] = round(v + (l[i] - v) * a); }
    return (litMemo[key] = 'rgb(' + o[0] + ',' + o[1] + ',' + o[2] + ')');
  }
  function setLight(env) {
    var l = SS.light(env.dayT || 0), w = env.weather || {}, d = (((env.dayT || 0) % 1.6) + 1.6) % 1.6;
    LL = townLight(env);
    if (LL.key !== litKey) { litKey = LL.key; litMemo = {}; }
    LT.night = l.night; LT.warm = l.warm; LT.sun = l.sun; LT.d = d;
    // art starts to dim a little before the lamps come on, so sunset reads as sunset
    LT.dark = max(1 - Math.pow(1 - l.night, 1.8), d > 0.78 && d < 1.14 ? 0.3 * SS.smooth((d - 0.78) / 0.22) : 0);
    LT.heat = clamp(w.heat || 0, 0, 1); LT.wet = clamp(w.wet || 0, 0, 1); LT.cloud = clamp(w.cloud || 0, 0, 1); LT.storm = clamp(w.storm || 0, 0, 1);
    // cast shadows: long at sunrise and sunset, short at noon, lying away from the sun and toward us; faint under cloud, gone in rain
    // and at night; in a heatwave a fifth shorter and a little stronger. 0.3 of the violet lands the pale stage at value 70
    // The sun keeps to the left of the stand from dawn to dusk (sky.js draws its disc there), so every shadow falls to the
    // right all day: far to the right at dawn, toward us and a little right by evening
    var len = lerp(1.5, 0.3, SS.smooth(l.sun * 1.15)) * (1 - 0.2 * LT.heat), lat = d <= 1 ? lerp(1, 0.3, d) : 0;
    LT.shA = 0.3 * (1 + 0.15 * LT.heat) * clamp(l.sun * 8, 0, 1) * (1 - clamp(l.night * 2.2, 0, 1)) * (1 - clamp(LT.wet * 1.5, 0, 1)) * (1 - 0.75 * SS.smooth((LT.cloud - 0.3) / 0.6));
    LT.shX = lat * 0.6 * len; LT.shY = 0.08 + 0.3 * len * (0.55 + 0.45 * abs(lat));
    LT.rim = l.warm * 0.7 * (1 - 0.85 * clamp(w.cloud || 0, 0, 1)) * (1 - l.night * 0.7);
    LT.side = -1;                                         // which side the low sun is on: the left, always (see above)
    LT.gold = round(l.warm * (1 - 0.8 * LT.cloud) * (1 - l.night * 0.6) * 8) * (LT.side < 0 ? -1 : 1);   // golden hour, in eight steps: the low sun in the windows
    LT.budget = 5;                                        // fitted copies we may make this frame
    // RE-LIGHTING IS SPREAD OUT: when the light steps, one strip a frame is composed again (cacheStrip) while the others
    // keep their old picture, and only when no strip is waiting are sprites toned again, TONE_PX of them a frame
    LT.tone = stripsWait ? 0 : TONE_PX; stripsWait = false;
    LT.q = round(LT.dark * 48);                           // a step of the dusk, for a place's own caches
  }

  /* Light in the air is a soft dab of paint (SS.Paint.dab: one cached sprite per colour), laid over what is there and
   * never added to it: no bloom, no flare. A place that still sets an adding blend round these calls gets plain paint all the same. */
  function dabOver(ctx, hex, x, y, rx, ry, a) {
    var op = ctx.globalCompositeOperation, over = op === 'source-over';
    if (!over) ctx.globalCompositeOperation = 'source-over';
    P.dab(ctx, hex, x, y, rx, ry, a);
    if (!over) ctx.globalCompositeOperation = op;
  }
  /** a glow: one soft dab. A small one (a lantern, a bulb) is a touch of the colour; a large one is air, 0.35 at most.
   *  `a` is the strength the old added glows were written for */
  function glow(ctx, hex, x, y, rx, a, ry) {
    if (a <= 0.004) return;
    var big = max(rx, ry || rx) > 20;
    dabOver(ctx, hex, x, y, rx, ry || rx, min(big ? 0.35 : 0.9, a * (big ? 0.6 : 1)));
  }
  /** a pool of light on the ground or up a wall: one soft dab, 0.35 at most */
  function pool(ctx, hex, x, y, rx, a, ry) { if (a > 0.004) dabOver(ctx, hex, x, y, rx, ry || rx, min(0.35, a)); }
  /** a puff of smoke or steam: a dab of paper */
  function puff(ctx, x, y, r, a) { if (a > 0.004) P.dab(ctx, PAPER, x, y, r, r, min(1, a)); }
  /** haze between the planes (art bible 5): the sun's own colour lying low, the place's air colour (`air`) under cloud;
   *  it fades with the sun and is gone at night. a = its strength on a clear noon (0.2 to 0.34) */
  function hazeA() { return clamp(LT.sun * 3, 0, 1) * (1 - clamp(LT.night * 2.2, 0, 1)); }
  function hazeCol(air) { var c = round(LT.cloud * 4) / 4; return c && air ? mixHex(LIGHT, air, c) : LIGHT; }
  function haze(ctx, x, y, rx, ry, a, air) { a *= hazeA(); if (a > 0.01) P.dab(ctx, hazeCol(air), x, y, rx, ry, a); }

  /* A picture with a lazily made copy in this hour's light and copies at the exact size it lands on screen. */
  function Img(c, w, h, ax, ay, ppu, o) {
    this.c = c; this.n = null; this.nq = ''; this.fits = null; this.fitN = 0;
    this.w = w; this.h = h; this.ax = ax; this.ay = ay; this.ppu = ppu;
    this.nk = o && o.nk != null ? o.nk : 1;               // how much of the hour's tone it takes (0 = none: a shadow, a light)
    this.live = !!(o && o.live);                          // lit as the people are (a car, a cyclist): by hour only, never by rain
  }
  /** `src` re-lit for the light L into g's canvas (the same size): the kit's one way of doing it, as a small bake of its own */
  function tone(g, src, L, k, opaque) { P.begin(g, 1, 0, DPR); P.tone(g, src, L, k, opaque); P.end(); }
  /** the picture as it looks in this light: a toned copy, re-made when the light has moved a step */
  function toned(im) {
    var L = im.live ? LL.p : LL, n;
    if (!im.nk || (!L.mul && !(L.liftA > 0))) return im.c;
    if (im.nq === L.key && im.n) return im.n;
    if (LT.tone <= 0 && (im.n || LT.dark < 0.18)) return im.n || im.c;   // a step behind for a few frames (but never a daylight sprite in the dark)
    LT.tone -= im.c.width * im.c.height;
    n = im.n || (im.n = mk(im.c.width, im.c.height));
    tone(n.getContext('2d'), im.c, L, im.nk, false);
    im.nq = L.key;
    return n;
  }
  function blit(ctx, im, x, y, w, h) { ctx.drawImage(toned(im), x, y, w, h); }
  /** rows r0..r1 of a picture, laid 1:1 at device pixel (X, Y + r0); the context is on the raw pixel grid */
  function blitRows(ctx, im, X, Y, r0, r1) { var W = im.c.width; ctx.drawImage(toned(im), 0, r0, W, r1 - r0, X, Y + r0, W, r1 - r0); }

  /* Sprites land on the pixel grid. While the camera is still (PM.snap), a sprite is drawn from a copy at exactly its size
   * on screen and at a whole device pixel: a straight copy, several times cheaper than a filtered, scaled or sheared one. */
  var PM = { snap: false, k: 1 };                         // this pass: may sprites snap, and device pixels per world unit
  function fitOf(im, sc) {
    var Wp = round(im.w * sc * PM.k), Hp = round(im.h * sc * PM.k), f, v, c;
    if (Wp < 1 || Hp < 1) return null;
    if (Wp === im.c.width && Hp === im.c.height) return im;
    f = im.fits || (im.fits = {}); v = f[Wp];
    if (v) return v;
    if (LT.budget <= 0) return null;
    LT.budget--;
    if (im.fitN >= 5) { f = im.fits = {}; im.fitN = 0; }  // the zoom changed: the old sizes are no use
    c = mk(Wp, Hp); c.getContext('2d').drawImage(im.c, 0, 0, Wp, Hp);
    im.fitN++;
    return (f[Wp] = new Img(c, Wp / PM.k, Hp / PM.k, im.ax * sc, im.ay * sc, PM.k, im));
  }
  /** the device-pixel matrix if this draw can snap, else null */
  function snapM(ctx) {
    if (!PM.snap || !ctx.getTransform) return null;
    var m = ctx.getTransform();
    return m.b === 0 && m.c === 0 && m.a > 0 && abs(m.a / PM.k - 1) < 0.004 && abs(m.d - m.a) < 1e-6 ? m : null;
  }
  /** draw a sprite with its anchor at (x, y), in world units */
  function put(ctx, im, x, y, sc) {
    sc = sc || 1;
    var m = snapM(ctx), v = m ? fitOf(im, sc) : null;
    if (!v) { blit(ctx, im, x - im.ax * sc, y - im.ay * sc, im.w * sc, im.h * sc); return; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    blit(ctx, v, round(m.e + x * m.a - v.ax * PM.k), round(m.f + y * m.a - v.ay * PM.k), v.c.width, v.c.height);
    ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f);
  }
  /** same, leaning: `lean` = how far the top moves sideways, in world units. Snapped, the lean is a stack of whole-pixel slices. */
  function putLean(ctx, im, x, y, sc, lean) {
    var m = snapM(ctx), v = m ? fitOf(im, sc) : null, j, n, r0, r1, X, Y, Hp, base, lp;
    if (!v) {
      ctx.save();
      ctx.transform(1, 0, -lean / (im.ay * sc), 1, x, y);
      blit(ctx, im, -im.ax * sc, -im.ay * sc, im.w * sc, im.h * sc);
      ctx.restore();
      return;
    }
    X = round(m.e + x * m.a - v.ax * PM.k); Y = round(m.f + y * m.a - v.ay * PM.k); Hp = v.c.height; base = v.ay * PM.k; lp = lean * PM.k;
    n = clamp(ceil(abs(lp)) + 1, 1, 28);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (j = 0, r0 = 0; j < n; j++, r0 = r1) {
      r1 = j === n - 1 ? Hp : round((j + 1) * Hp / n);
      if (r1 > r0) blitRows(ctx, v, X + round(lp * clamp(1 - (r0 + r1) / 2 / base, 0, 1)), Y, r0, r1);
    }
    ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f);
  }
  function putFlip(ctx, im, x, y, sc) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); put(ctx, im, 0, 0, sc); ctx.restore(); }
  /* Something that only creeps (the big wheel) is drawn into a picture of its own, and that picture is laid down each
   * frame; it is redrawn when `key` changes, which the caller steps once per pixel of movement. (x, y) = where the
   * picture's anchor (ax, ay) goes; all in world units. False if the camera is moving: the caller draws it live. */
  function slowDraw(ctx, slot, x, y, w, h, ax, ay, key, paint) {
    var m = snapM(ctx), k = PM.k, Wp = ceil(w * k), Hp = ceil(h * k), g;
    if (!m) return false;
    if (!slot.c) { slot.c = mk(Wp, Hp); slot.g = slot.c.getContext('2d'); }
    if (slot.c.width !== Wp || slot.c.height !== Hp) { slot.c.width = Wp; slot.c.height = Hp; slot.key = null; }
    if (slot.key !== key) {
      g = slot.g;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, Wp, Hp);
      g.setTransform(k, 0, 0, k, ax * k, ay * k);
      PM.snap = false;
      try { paint(g); } finally { PM.snap = true; }
      slot.key = key;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(slot.c, round(m.e + x * m.a - ax * k), round(m.f + y * m.a - ay * k));
    ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f);
    return true;
  }
  /** a sprite's shadow: its own outline laid along the ground from (x, y), away from the sun. It is only noted here: the
   *  ground lays it with its other cast shadows, as one flat layer (castLayer), so a main-plane (p = 1) pass must call
   *  this every frame it draws the sprite. The ground is drawn before most of what stands on it, so it uses last frame's notes */
  function cast(ctx, im, x, y, sc) {
    var S = DS, a, n;
    if (!S || LT.shA < 0.02) return;
    a = S.spr; n = S.sprN; a[n] = im; a[n + 1] = x; a[n + 2] = y; a[n + 3] = sc || 1; S.sprN = n + 4;
  }
  /** the contract's contact shadow under a prop standing at (x, y), `w` wide (world units) */
  function contact(ctx, x, y, w, env) { if (SS.ART && SS.ART.shadow) SS.ART.shadow(ctx, x, y, w, env); }
  /** note a tree (base x, y; crown `hgt` up, `rx` wide) so that its shade falls across the ground once the ground is drawn */
  function caster(S, x, y, hgt, rx) { var c = S.cast, n = S.castN; c[n] = x; c[n + 1] = y; c[n + 2] = hgt; c[n + 3] = rx; S.castN = n + 4; }
  /* A tree's shade: one violet shape with a dragged edge and leaf-shaped holes where the sun gets through, baked once. */
  var dapC = null;
  function dapple() {
    var g, i;
    if (dapC) return dapC;
    dapC = mk(512, 160); g = dapC.getContext('2d');
    P.begin(g, DPR, 0, DPR);
    P.cast(g, P.blobPts(256, 80, 222, 58, 5, 16, 0.24), 1, { seed: 41, rag: 5, amp: 7, soft: true });
    g.globalCompositeOperation = 'destination-out';
    for (i = 0; i < 13; i++) P.mark(g, 74 + P.H(i, 61) * 364, 46 + P.H(i, 62) * 68, 20 + P.H(i, 63) * 30, 5 + P.H(i, 64) * 7, -0.25 + P.H(i, 65) * 0.5, SHADE);
    g.globalCompositeOperation = 'source-over';
    P.end();
    return dapC;
  }
  /** the shade right under something round and tall (a tree), on the lawn it stands on: the dappled violet shape, which
   *  stretches and slides away from the sun and fades with it. `col` is kept for old callers and not used: every shadow
   *  is the one violet */
  function shade(ctx, x, y, rx, ry, hgt, col) {
    var a = (0.1 + 0.7 * LT.shA) * (1 - LT.night), w = rx * (1 + abs(LT.shX) * 0.6) * 1.15, h = ry * (1 + LT.shY) * 1.4;
    if (a < 0.02) return;
    ctx.globalAlpha = a; ctx.drawImage(dapple(), x + LT.shX * hgt * 0.3 - w, y + LT.shY * hgt * 0.04 - h, w * 2, h * 2); ctx.globalAlpha = 1;
  }
  /** wind sway at world x (world units of lean per unit of "bendiness") */
  function swayAt(x, env) {
    var w = env.wind || 0;
    if (env.reduced) return w * 0.5;
    var gust = LT.storm * max(0, sin(env.t * 0.9 - x * 0.002) * sin(env.t * 0.37 + 1.3));   // a storm's gusts roll along the street
    return w * (0.8 + 0.7 * gust) + sin(env.t * 1.15 + x * 0.013) * (0.3 + 0.5 * abs(w)) + sin(env.t * 2.4 + x * 0.031) * 0.12;
  }

  /* ------------------------------------------------------------------ scene */
  var warned = {};
  function warn(name, e) { if (!warned[name]) { warned[name] = true; if (window.console) console.error('[SS.Backdrops] ' + name + ' failed', e); } }

  function Scene(loc, view, scale) {
    this.loc = loc; this.scale = scale; this.dpr = view.dpr || 1; this.pr = scale * this.dpr;   // the size it is painted at
    this.fs = scale; this.fk = this.pr; this.ms = 0;      // the size it is fitted to on screen (tick moves it; device pixels per world unit), and what painting it cost
    this.v = { camX: view.camX, cx: view.cx, w: view.w };
    this.margin = 0.32 * view.w / scale + 48;
    this.back = []; this.front = []; this.glows = []; this.steps = []; this.imgs = []; this.strips = []; this.slim = false; this.cur = null; this.tf = null; this.short = false;
    this.frontCol = PAL.asphalt; this.wetCol = PAL.indigo; this.air = '#cfd3ee'; this.puddles = null; this.gutter = null; this.groundBot = 300; this.cacheBudget = 1;
    this.cast = []; this.castN = 0; this.spr = []; this.sprN = 0; this.sprP = []; this.sprPN = 0;   // this frame's shadow casters: trees (caster), sprites (cast), and last frame's sprites
    try { LOCS[loc](this); } catch (e) { warn(loc + ' setup', e); }
    onGround(this, function (S) { S.wash(CX, WALK * 0.56, 240, 50, LAMP, 0.75, 0.25); });   // the stand stands in its own light at night
  }
  /** add something to the painting of the ground strip (night washes, mostly) */
  function onGround(S, more) {
    var st = S.groundSt, paint = st && st.paint;
    if (!paint) return;
    if (typeof paint === 'function') st.paint = function (g, a, b, S) { paint(g, a, b, S); more(S, a, b); };
    else st.paint = paint.concat(function (g, a, b, S) { more(S, a, b); });   // a list of steps: one more step
  }
  Scene.prototype.strip = function (o) {
    var S = this, st = { p: o.p == null ? 1 : o.p, top: o.top, bot: o.bot || 0, res: o.res || 1, paint: o.paint, g: null, i: 0, im: null, a: 0, b: 0,
      lights: [], lo: 1, washes: [], revThr: 0.3, rev: null, glint: !!o.glint, ground: !!o.ground, nk: o.nk, name: o.name || 'strip',
      haze: o.haze != null ? o.haze : (o.p == null ? 1 : o.p) < 1 && !o.front ? 0.26 : 0,   // air at the foot of every plane behind the main one ...
      hy: o.hazeY != null ? o.hazeY : lerp(-88, -22, clamp(((o.p == null ? 1 : o.p) - 0.2) / 0.4, 0, 1)) };   // ... about where the plane in front hides it (hazeY: its height, world units)
    if (!o.hidden) (o.front ? S.front : S.back).push(st);   // hidden strips are built but drawn by an fn pass
    st.hidden = !!o.hidden; S.strips.push(st);
    if (st.ground) { S.groundBot = st.bot; S.groundSt = st; }
    var step = function () { return buildStrip(S, st); };
    step.heavy = 1;                                       // a strip step is budgeted apart from a sprite's (runSteps)
    S.steps.push(step);
    return st;
  };
  Scene.prototype.fn = function (p, fn, front) { (front ? this.front : this.back).push({ p: p, fn: fn, name: 'fn' }); };
  /** a pass of pure light (lamps, bulbs, neon), drawn additively over the finished, graded scene: see SS.Backdrops.drawLights */
  Scene.prototype.lightFn = function (p, fn) { this.glows.push({ p: p, fn: fn, name: 'light' }); };
  /** w, h in world units; (ax, ay) = anchor inside it; paint(g) draws with the anchor at 0,0 (or a list of such functions: one step each).
   *  o = { res: paint it smaller (0.7 for far things), nk: how much of the hour's tone it takes, live: 1 = lit as the people
   *  are (a car, a cyclist: by hour only, never by rain) }. Nothing wears an outline: the old `ink` option is not read */
  Scene.prototype.sprite = function (w, h, ax, ay, paint, o) {
    var ppu = this.pr * ((o && o.res) || 1), c = mk(w * ppu, h * ppu), im = new Img(c, w, h, ax, ay, ppu, o), S = this;
    var list = typeof paint !== 'function', i = 0;
    S.imgs.push(im);
    S.steps.push(function () {
      var g = c.getContext('2d');
      g.setTransform(ppu, 0, 0, ppu, ax * ppu, ay * ppu);
      if (list) g.save();
      bake(g, ppu, -ax, S);
      try { (list ? paint[i] : paint)(g); } catch (e) { warn(S.loc + ' sprite', e); }
      if (list) { g.restore(); if (++i < paint.length) return false; }   // false: call this step again for the next function
    });
    return im;
  };
  /* Every step is painted inside a bake of the painter's kit (SS.Paint.begin): the units are set (Paint.u = one CSS pixel in
   * the painter's units, the grain anchored to the world), so a painter need not begin one. runSteps ends it. */
  function bake(g, ppu, ox, S) { KIT.px = S.dpr; P.begin(g, ppu, ox, S.dpr); }
  /** a window or lamp that switches on at night; call while a strip is being painted */
  Scene.prototype.light = function (x, y, w, h, o) {
    if (!this.cur) return;
    o = o || {};
    var tf = this.tf, gl = o.g || 0, gy = o.gy || 0;
    if (tf) { x = tf.x + x * tf.k; y = tf.y + y * tf.k; w *= tf.k; h *= tf.k; gl *= tf.k; gy *= tf.k; }
    var thr = o.thr == null ? 0.3 + H(x * 3.1 + y, 5) * 0.42 : o.thr;
    if (thr < this.cur.lo) this.cur.lo = thr;             // the strip's first light comes on here
    this.cur.lights.push({ x: x, y: y, w: w, h: h, thr: thr, c: o.c || LAMP,
      k: o.k == null ? 0.92 : o.k, g: gl, gy: gy, ga: o.ga == null ? 0.42 : o.ga, gc: o.gc || o.c || LAMP, arch: !!o.arch, a: 0 });
  };
  /** light falling on the ground or up a wall at night: inside it the strip shows its daytime colours again, warmed by the
   *  lamp's own (centre, radii, colour, strength 0..1, the dusk level it comes on at). Call while a strip is being painted. */
  Scene.prototype.wash = function (x, y, rx, ry, c, a, thr) {
    var st = this.cur, tf = this.tf;
    if (!st) return;
    if (tf) { x = tf.x + x * tf.k; y = tf.y + y * tf.k; rx *= tf.k; ry *= tf.k; }
    st.washes.push({ x: x, y: y, rx: rx, ry: ry, c: c, a: a });
    if (thr != null && thr < st.revThr) st.revThr = thr;
  };
  /* One step of a strip. A `paint` that is one function is the whole strip in one step. A list is one function per
   * step, and the lamplight copy (reveal) is a step of its own after them. Returns false while steps are left. */
  function buildStrip(S, st) {
    var p = st.paint, list = typeof p !== 'function', g = st.g;
    if (!g) {                                             // the first step makes the canvas
      var v = S.v, camP = CX + (v.camX - CX) * st.p;
      var a = floor((camP - v.cx / S.scale - S.margin) / 8) * 8, b = ceil((camP + (v.w - v.cx) / S.scale + S.margin) / 8) * 8;
      var ppu = S.pr * st.res, hh = st.top + st.bot;
      if ((b - a) * ppu > 8192) ppu = 8192 / (b - a);
      if ((b - a) * hh * ppu * ppu > 12e6) ppu = Math.sqrt(12e6 / ((b - a) * hh));
      var c = mk((b - a) * ppu, hh * ppu);
      g = st.g = c.getContext('2d');
      g.setTransform(ppu, 0, 0, ppu, -a * ppu, st.top * ppu);
      st.a = a; st.b = b; st.im = new Img(c, b - a, hh, 0, 0, ppu, st);
    }
    if (!list || st.i < p.length) {
      S.cur = st;
      if (list) g.save();
      bake(g, st.im.ppu, st.a, S);
      try { (list ? p[st.i] : p)(g, st.a, st.b, S); } catch (e) { warn(S.loc + ' ' + st.name, e); }
      if (list) g.restore();
      S.cur = null; S.tf = null;
      if (list && ++st.i < p.length) return false;
    }
    st.g = null;
  }
  /* What a strip's night lights show: its own daytime painting inside each pool of light, warmed by the lamp. Made the
   * first evening it is wanted (it is a second picture as large as the strip) and given back in the morning;
   * at night it is laid over the toned strip, so lit ground and lit canvas keep their colour and their brushwork: a warm
   * hole in the violet. A pool is a soft dab and shows at most REVEAL of the day, or the ground would outshine the people. */
  var REVEAL = 0.6;
  function reveal(st) {
    var im = st.im, k = im.ppu, c = mk(im.c.width, im.c.height), g = c.getContext('2d'), ws = st.washes, i, w;
    g.setTransform(k, 0, 0, k, -st.a * k, st.top * k);
    for (i = 0; i < ws.length; i++) { w = ws[i]; P.dab(g, w.c, w.x, w.y, w.rx, w.ry, min(1, w.a) * REVEAL); }   // the pools: where two overlap they are one
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.drawImage(im.c, 0, 0);          // inside them, the day's painting
    g.globalCompositeOperation = 'source-atop'; g.setTransform(k, 0, 0, k, -st.a * k, st.top * k);
    for (i = 0; i < ws.length; i++) { w = ws[i]; P.dab(g, w.c, w.x, w.y, w.rx, w.ry, min(1, w.a) * 0.3); }        // in the lamp's own colour
    st.rev = c;
  }
  /** how strongly a strip's pools of light show tonight */
  function revA(ps) { return ps.washes.length && ps.im && ps.im.c.width ? clamp((LT.night - ps.revThr) * 5, 0, 1) : 0; }
  function revOf(ps) { if (!ps.rev) reveal(ps); return ps.rev; }
  function zero(c) { if (c && c.width) { c.width = 0; c.height = 0; } }
  /* GIVING MEMORY BACK. A canvas is only freed for sure when it is made empty: a browser may keep a dropped one a long
   * while, and at a tablet's size a place is 200 MB of them (Safari caps the total).
   *   slimScene: before the NEXT place is painted, the place on screen gives up every strip's painting, toned copy and
   *     lamplight copy and goes on being drawn from its screen pictures (cacheStrip) alone, so two places are never held
   *     whole. Its sprites stay (they are small and still drawn).
   *   freeScene: a place that has left the screen gives back everything.
   * shortcut: a slim place cannot follow the camera or the light (it has nothing to compose from): it shows its last
   * screen picture until the new place takes over, about a second. Upgrade if a change of place ever zooms as well. */
  function slimStrip(st) { var im = st.im; if (!im || st.hidden) return; zero(im.c); zero(im.n); im.n = null; im.nq = ''; zero(st.rev); st.rev = null; st.slim = true; }
  function slimScene(S) { if (S.steps.length) return; S.slim = true; S.strips.forEach(slimStrip); }
  function freeImg(im) { var k; if (!im) return; zero(im.c); zero(im.n); im.n = null; for (k in im.fits) freeImg(im.fits[k]); im.fits = null; im.fitN = 0; }
  function freeScene(S) {
    if (!S || S === cur || S === prev || S === pending) return;
    S.steps.length = 0; S.slim = true;
    S.strips.forEach(function (st) { var c = st.cache; st.slim = true; freeImg(st.im); zero(st.rev); st.rev = null; if (c) { zero(c.a); zero(c.b); c.a = c.b = null; c.key = c.want = c.geo = null; } });
    S.imgs.forEach(freeImg);
    if (S.cloudIm) freeImg(S.cloudIm);
  }
  /* Paint steps until the frame's time is up (budgetMs <= 0: all of them, now). A step is never cut short, so a step that
   * is expected to cost more than the frame's time gets a frame to itself: it only runs first. A step is expected to be as
   * dear as the dearest of its kind so far (WORST, ms per unit of pr * pr; [0] sprites, [1] strips). So a frame's bake is
   * under FRAME_MS plus one cheap step, or one dear step alone: under 12 ms as long as no single step is over 12 ms.
   * The engine cannot know a step is dear before one of its kind has been dear: the first such frame may hold FRAME_MS more.
   * shortcut: WORST only ever grows, so one slow step makes later builds take more frames; upgrade to a cost per step if a
   * change of place ever feels late.
   * Steps are timed with Date.now(), not now(): tools/matrix counts the calls of performance.now() inside a frame. */
  var FRAME_MS = 5, WORST = [0, 0];
  var STATS = { builds: { first: 0, place: 0, dpr: 0, scale: 0, cover: 0 }, refits: 0, stepMs: 0, frameMs: 0, placeMs: 0 };
  function runSteps(S, budgetMs) {
    var t0 = now(), k = S.pr * S.pr, n = 0, sum = 0, fn, d, ms, h;
    while ((fn = S.steps[0]) && (budgetMs <= 0 || ((d = now() - t0) < budgetMs && (!n || WORST[fn.heavy | 0] * k <= FRAME_MS)))) {
      ms = Date.now();
      if (fn() !== false) S.steps.shift();
      ms = Date.now() - ms; n++; sum += ms; h = fn.heavy | 0;
      if (ms > WORST[h] * k) WORST[h] = ms / k;
      if (ms > STATS.stepMs) STATS.stepMs = ms;
    }
    if (n) P.end();                                       // the kit's bake the steps were painted in (bake): its colour tiles served all of this frame's steps
    S.ms += sum;
    if (budgetMs > 0 && sum > STATS.frameMs) STATS.frameMs = sum;
    if (!S.steps.length) { STATS.placeMs = S.ms; if (KIT.freeScratch) KIT.freeScratch(); }
    return !S.steps.length;
  }

  /* Lit windows and lamps of a strip: a soft dab of the light round those that glow (0.35 at most, no wider than one and a
   * half times the light plus a little), then each pane as a touch of its colour, its corners a little off the square. */
  function drawLights(ctx, ls, va, vb) {
    var i, l, a, n = LT.night, j, s;
    for (i = 0; i < ls.length; i++) {
      l = ls[i]; l.a = 0;
      if (l.x - l.g > vb || l.x + l.w + l.g < va) continue;
      a = (n - l.thr) * 7;
      if (a <= 0) continue;
      l.a = a > 1 ? 1 : a;
      if (l.g) { j = min(l.g, max(l.w, l.h) * 1.5 + 8); P.dab(ctx, l.gc, l.x + l.w / 2, l.y + l.h / 2, j, l.gy ? min(l.gy, j) : j, min(0.35, l.a * l.ga * 0.8)); }
    }
    for (i = 0; i < ls.length; i++) {
      l = ls[i]; if (l.a <= 0) continue;
      ctx.globalAlpha = l.a * l.k; ctx.fillStyle = l.c; j = min(l.w, l.h) * 0.07; s = l.x * 3.1 + l.y;
      ctx.beginPath();
      if (l.arch) { ctx.moveTo(l.x, l.y + l.h); ctx.lineTo(l.x, l.y + l.w * 0.42); ctx.quadraticCurveTo(l.x + l.w / 2, l.y - l.w * 0.42, l.x + l.w, l.y + l.w * 0.42); ctx.lineTo(l.x + l.w, l.y + l.h); }
      else { ctx.moveTo(l.x + j * (H(s, 31) - 0.5), l.y + j * H(s, 32)); ctx.lineTo(l.x + l.w - j * H(s, 33), l.y - j * (H(s, 34) - 0.5)); ctx.lineTo(l.x + l.w + j * (H(s, 35) - 0.5), l.y + l.h - j * H(s, 36)); ctx.lineTo(l.x + j * H(s, 37), l.y + l.h + j * (H(s, 38) - 0.5)); }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** golden hour: the low sun flashes in the windows that face it (about half of them, the same ones every evening) */
  function drawGlints(ctx, ls, va, vb) {
    var a = abs(LT.gold) / 8 * 0.62, i, l, sun = P.anchor.rimGold;
    ctx.fillStyle = sun;
    for (i = 0; i < ls.length; i++) {
      l = ls[i];
      if (l.w < 4 || l.h < 4 || l.arch || l.x > vb || l.x + l.w < va || H(l.x * 7.1 + l.y, 9) > 0.5) continue;
      ctx.globalAlpha = a * (0.5 + 0.5 * H(l.y + l.x * 3.3, 8)); ctx.fillRect(l.x, l.y, l.w, l.h);
      ctx.globalAlpha = a * 0.7; ctx.fillStyle = PAPER; ctx.fillRect(l.x + l.w * 0.56, l.y, l.w * 0.2, l.h); ctx.fillStyle = sun;   // the streak across the glass
    }
    ctx.globalAlpha = 1;
  }

  /* Wet ground. The still part (the dark sheen and the puddles) is painted into the ground's screen picture; only the
   * rain rings and the water running along the gutter are drawn each frame. */
  function eachPuddle(S, va, vb, fn) {
    var rows = S.puddles, r, i, D;
    if (!rows) return;
    for (r = 0; r < rows.length; r++) {
      D = rows[r][2];
      for (i = floor(va / D) - 1; i * D < vb + D; i++) {
        if (H(i, r * 9 + 1) < 0.3) continue;
        fn(i * D + H(i, r * 9 + 2) * D * 0.7, lerp(rows[r][0], rows[r][1], H(i, r * 9 + 3)), 20 + H(i, r * 9 + 4) * 24, i, r);
      }
    }
  }
  function wetBase(g, S, va, vb, deep) {
    var wet = LT.wet, sheen = lit('#dcd9e4', 0.8), hi = lit(PAPER, 0.6);   // the rain sky's horizon in the puddles, one paper sliver
    g.globalAlpha = 0.3 * wet; g.fillStyle = S.wetCol;
    g.fillRect(va - 4, 0, vb - va + 8, deep);
    eachPuddle(S, va, vb, function (x, y, rx) {
      var ry = rx * 0.17;
      g.globalAlpha = 0.5 * wet; g.fillStyle = sheen;
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.ellipse(x + rx * 0.55, y + ry * 0.5, rx * 0.6, ry * 0.75, 0, 0, TAU); g.fill();
      g.globalAlpha = 0.45 * wet; g.fillStyle = hi;
      g.beginPath(); g.ellipse(x - rx * 0.2, y - ry * 0.25, rx * 0.5, ry * 0.3, 0, 0, TAU); g.fill();
    });
    g.globalAlpha = 1;
  }
  function wetLive(ctx, S, env, va, vb) {
    var wet = LT.wet, t = env.reduced ? 0.4 : env.t, k, u, x, y, i;
    ctx.strokeStyle = lit(PAPER, 0.6); ctx.lineWidth = 0.7;
    eachPuddle(S, va, vb, function (px, py, rx, i, r) {   // rain rings
      var ry = rx * 0.17;
      for (k = 0; k < 2; k++) {
        u = env.reduced ? 0.35 + k * 0.3 : (t * 0.85 + H(i, k + 40 + r)) % 1;
        ctx.globalAlpha = (1 - u) * 0.7 * wet;
        ctx.beginPath(); ctx.ellipse(px + (H(i, k + 50 + floor(env.reduced ? 0 : t * 0.85 + H(i, k + 40 + r))) - 0.5) * rx, py, rx * 0.3 * u + 1, ry * 0.5 * u + 0.3, 0, 0, TAU); ctx.stroke();
      }
    });
    if (S.gutter != null) {                               // rainwater running along the kerb to the drain
      y = S.gutter; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.globalAlpha = 0.5 * wet;
      ctx.beginPath();
      for (i = floor(va / 46) - 1; i * 46 < vb + 46; i++) {
        u = (t * (0.5 + 0.3 * H(i, 61)) + H(i, 62)) % 1; x = (i + u) * 46;
        ctx.moveTo(x, y + H(i, 63) * 2.4); ctx.lineTo(x + 7 + 9 * H(i, 64), y + H(i, 63) * 2.4);
      }
      ctx.stroke(); ctx.lineCap = 'butt';
    }
    ctx.globalAlpha = 1;
  }

  /* A strip's screen picture: once the camera is still, what is on screen of a strip is composed once, at device size and
   * on the pixel grid, with the hour's tone, the haze at its foot, the lit windows and (for the ground) the cast shadows,
   * the wet sheen and its reflections already in it. A frame then lays each strip down as one straight copy. The ground's part below the back
   * edge of the walkway is opaque and kept on its own opaque canvas, which copies faster still. */
  var SHAKE_PAD = 12, refT = null;
  function mainOf(S, ps) {                                // the strip standing on the ground: what a wet pavement mirrors
    for (var i = S.back.indexOf(ps) - 1, q; i >= 0; i--) { q = S.back[i]; if (!q.fn && q.p === 1) return q; }
    return null;
  }
  function cacheStrip(ctx, S, view, env, ps, dx, dy, dw, dh, va, vb) {
    var dpr = view.dpr || 1, CWd = round(view.w * dpr), CHd = round(view.h * dpr), P = round(SHAKE_PAD * dpr), im = ps.im;
    if (ps.slim) { if (ps.cache) layCache(ctx, S, view, env, ps, ps.cache, P); return true; }   // the place is leaving: its last screen picture, as it is
    var X = round(dx * dpr), Y = round(dy * dpr), Wd = round(dw * dpr), Hd = round(dh * dpr);
    var y0 = max(-P, Y), y1 = ps.ground ? CHd + P : min(CHd + P, Y + Hd);
    if (y1 - y0 < 1) return true;                         // nothing of it on screen
    var c = ps.cache || (ps.cache = { key: null, want: null, geo: null, a: null, b: null, y0: 0, yg: 0, y1: 0 });
    var main = ps.ground && LT.wet > 0.02 ? mainOf(S, ps) : null;
    var geo = X + '|' + Y + '|' + Wd + '|' + CWd + '|' + (y1 - y0);
    var key = geo + '|' + (im.nk ? LL.key : 0) + '|' + (ps.glint ? LT.gold : 0) + '|' + (ps.haze ? round(ps.haze * hazeA() * 20) + hazeCol(S.air) : 0) + '|' + (ps.lights.length && LT.night > ps.lo ? round(LT.night * 60) : 0) + '|' + round(revA(ps) * 24) +
      (ps.ground ? '|' + round(LT.wet * 16) + '|' + (LT.shA > 0.02 ? round(LT.shA * 48) + ',' + round(LT.shX * 14) + ',' + round(LT.shY * 14) + ',' + S.castN + ',' + S.sprPN : 0) + (main && main.cache ? '|' + main.cache.key : '') : '');
    if (c.key !== key) {
      // composed when it has been the same for two frames running (the camera is still), one strip a frame, the old picture
      // staying up meanwhile; a strip's very first picture is composed at once, so a place never starts by toning whole strips
      if (c.key === null || (c.want === key && S.cacheBudget > 0)) {
        if (c.key !== null) S.cacheBudget--;
        var yg = ps.ground ? clamp(Y + round(ps.top * S.fk), y0, y1) : y1, k = S.fk, pad = P / k;
        c.y0 = y0; c.yg = yg; c.y1 = y1; c.key = key; c.geo = geo;
        if (yg > y0) c.a = composeStrip(c.a, false, S, ps, CWd + 2 * P, y0, yg, X + P, Y, Wd, Hd, va - pad, vb + pad, null);
        if (y1 > yg) c.b = composeStrip(c.b, true, S, ps, CWd + 2 * P, yg, y1, X + P, Y, Wd, Hd, va - pad, vb + pad, main);
      }
      c.want = key;
      if (c.key !== key && c.geo === geo) stripsWait = true;   // still to do, and the camera is not why: sprites wait their turn (setLight)
      if (c.geo !== geo) return false;                    // the camera moved: drawn live until it settles
    }
    if (im.n && c.key === key) { zero(im.n); im.n = null; im.nq = ''; }   // the whole strip's toned copy was only for the moving camera: given back
    if (ps.rev && LT.night < 0.01) { zero(ps.rev); ps.rev = null; }      // and the lamplight copy in the morning
    layCache(ctx, S, view, env, ps, c, P);
    return true;
  }
  function layCache(ctx, S, view, env, ps, c, P) {
    var dpr = view.dpr || 1, m = ctx.getTransform ? ctx.getTransform() : null, ex = m ? round(m.e) : 0, ey = m ? round(m.f) : 0;
    if (!c.a && !c.b) return;
    ctx.setTransform(1, 0, 0, 1, ex, ey);
    var hot = ps.p === 1 && !env.reduced ? SS.smooth((LT.heat - 0.15) / 0.6) * (1 - LT.night) : 0;
    if (c.yg > c.y0 && c.a) {
      if (hot > 0.05) shimmerRows(ctx, c.a, -P, c.y0, round(view.groundY * dpr - 66 * S.fk), round(view.groundY * dpr + 3 * S.fk), hot * 1.5 * S.fk, env.t, 1 / S.fk);
      else ctx.drawImage(c.a, -P, c.y0);
    }
    if (c.y1 > c.yg && c.b) ctx.drawImage(c.b, -P, c.yg);
    if (m) ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  }
  var toneC = null;
  function composeStrip(cv, opaque, S, ps, W, r0, r1, X, Y, Wd, Hd, va, vb, main) {
    var im = ps.im, g, t, k = S.fk, h = r1 - r0, lightOn = im.nk && (LL.mul || LL.liftA > 0), gc = ps.cache;
    if (!cv) { cv = mk(W, h); cv.g = cv.getContext('2d', opaque ? { alpha: false } : undefined); }
    if (cv.width !== W || cv.height !== h) { cv.width = W; cv.height = h; }
    g = cv.g;
    if (lightOn) {                                        // the day's painting goes to a scratch picture first, and comes back toned
      if (!toneC) { toneC = mk(W, h); toneC.g = toneC.getContext('2d'); }
      if (toneC.width !== W || toneC.height !== h) { toneC.width = W; toneC.height = h; }
      t = toneC.g;
    } else t = g;
    t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.globalAlpha = 1;
    if (opaque) { t.fillStyle = S.frontCol; t.fillRect(0, 0, W, h); } else t.clearRect(0, 0, W, h);
    t.drawImage(im.c, X, Y - r0, Wd, Hd);
    if (lightOn) tone(g, toneC, LL, im.nk, opaque);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = revA(ps);
    if (g.globalAlpha > 0.01) g.drawImage(revOf(ps), X, Y - r0, Wd, Hd);
    g.globalAlpha = 1;
    var wetNow = ps.ground && opaque && LT.wet > 0.02, lights = ps.lights.length && LT.night > ps.lo;
    var glints = LT.gold && ps.glint && ps.lights.length, hz = ps.haze && hazeA() > 0.04;
    if (wetNow || lights || glints || hz) {
      g.setTransform(k, 0, 0, k, X - ps.a * k, Y + ps.top * k - r0);
      if (hz) stripHaze(g, S, ps, va, vb);
      if (wetNow) wetBase(g, S, va, vb, h / k + 4);
      if (glints) drawGlints(g, ps.lights, va, vb);
      if (lights) drawLights(g, ps.lights, va, vb);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (wetNow && main && main.cache && main.cache.a) mirror(g, W, h, main.cache, gc, r0, k);
    if (ps.ground && opaque && LT.shA > 0.02) {           // the cast pass, into the still picture
      g.globalAlpha = LT.shA; g.drawImage(castLayer(S, W, h, k, X - ps.a * k, Y + ps.top * k - r0, gc.a && gc.yg > gc.y0 ? gc.a : null), 0, 0); g.globalAlpha = 1;
    }
    return cv;
  }
  /** the air at the foot of a plane behind the main one: a row of soft dabs (g is in the strip's world units) */
  function stripHaze(g, S, ps, va, vb) {
    var col = hazeCol(S.air), a = ps.haze * hazeA(), i;
    for (i = floor(va / 380) - 1; i * 380 < vb + 380; i++) P.dab(g, col, i * 380 + H(i, 71) * 190, ps.hy - H(i, 72) * 18, 250 + 90 * H(i, 73), 42 + 16 * H(i, 74), a);
  }
  /* Wet pavement mirrors what stands behind it: the bottom of the strip above (lit windows and all) and the fence,
   * flipped, squashed and smeared downwards, fading as it comes toward us. */
  function mirror(g, W, h, mc, gc, yg, k) {
    var Rh = round(150 * k), q = 6, tw = W, th = max(2, ceil(Rh / q)), x;
    if (!refT) refT = mk(tw, th);
    if (refT.width !== tw || refT.height !== th) { refT.width = tw; refT.height = th; }
    x = refT.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, tw, th);
    // source rows yg - Rh .. yg, upside down, squeezed into a sliver so that stretching it back out smears it
    x.setTransform(1, 0, 0, -1 / q, 0, th);
    x.drawImage(mc.a, 0, mc.y0 - (yg - Rh));
    if (gc && gc.a && gc.yg > gc.y0) x.drawImage(gc.a, 0, gc.y0 - (yg - Rh));
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in';
    var gr = x.createLinearGradient(0, 0, 0, th);
    gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(0.5, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, tw, th);
    g.globalAlpha = min(1, 0.5 * LT.wet + 0.25 * LT.wet * LT.night);
    g.drawImage(refT, 0, 0, tw, th, 0, 0, W, min(h, round(Rh * 0.8)));
    g.globalAlpha = 1;
  }
  /* THE CAST PASS. Every shadow that falls on the ground from what stands on it goes into one picture: whatever stands
   * along the back edge of the walkway (`top`: the ground strip's own screen picture above that edge, so fence, hedge,
   * gate and mailboxes), the trees noted with K.caster (a trunk and the dappled shape of the crown) and the sprites noted
   * with K.cast (their own outline). The picture is then made one flat violet, so where two shadows overlap the value
   * does not step, and the caller lays it at LT.shA. World (x, y) is at device (x * k + tx, y * k + ty) in it. */
  var castC = null;
  function castLayer(S, W, h, k, tx, ty, top) {
    var c = castC || (castC = mk(W, h)), g, i, a = S.cast, im, cx, cy, q, rx, ry, D = dapple();
    if (c.width !== W || c.height !== h) { c.width = W; c.height = h; }
    g = c.g || (c.g = c.getContext('2d'));
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, h);
    if (top) { g.setTransform(1, 0, -LT.shX, -LT.shY, LT.shX * top.height, LT.shY * top.height); g.drawImage(top, 0, 0); }
    g.setTransform(k, 0, 0, k, tx, ty); g.fillStyle = SHADE;
    for (i = 0; i < S.castN; i += 4) {
      cx = a[i] + LT.shX * a[i + 2]; cy = a[i + 1] + LT.shY * a[i + 2];
      if (cy < 6) continue;
      q = lerp(a[i], cx, (3 - a[i + 1]) / (cy - a[i + 1]));   // the trunk's shadow starts where the walkway does
      g.beginPath(); g.moveTo(q - 5.5, 3); g.lineTo(q + 5, 3); g.lineTo(cx + 4, cy); g.lineTo(cx - 3.5, cy); g.fill();
      rx = a[i + 3] * (1 + 0.45 * abs(LT.shX)) * 1.15; ry = a[i + 3] * 0.22 * (1 + LT.shY) * 1.4;
      g.drawImage(D, cx - rx, cy - ry, rx * 2, ry * 2);
    }
    for (i = 0, a = S.sprP; i < S.sprPN; i += 4) {
      im = a[i]; q = a[i + 3];
      g.save(); g.transform(1, 0, -LT.shX, -LT.shY, a[i + 1], a[i + 2]); g.drawImage(im.c, -im.ax * q, -im.ay * q, im.w * q, im.h * q); g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillRect(0, 0, W, h);
    return c;
  }
  /** the same pass while the camera moves and no still picture holds it: made and laid every frame.
   *  shortcut: no fence or hedge shadow while the camera moves (it is cut from the ground's still picture, which does not
   *  exist then); it comes back the frame the camera rests. Upgrade if a place ever scrolls for long by day */
  function castLive(ctx, S, view, s, ox) {
    var dpr = view.dpr || 1, W = round(view.w * dpr), Yg = round(view.groundY * dpr), h = round(view.h * dpr) - Yg, m, c;
    if (h < 1 || !(S.castN || S.sprPN) || !ctx.getTransform) return;
    c = castLayer(S, W, h, s * dpr, ox * dpr, view.groundY * dpr - Yg, null);
    m = ctx.getTransform(); ctx.setTransform(1, 0, 0, 1, round(m.e), round(m.f));
    ctx.globalAlpha = LT.shA; ctx.drawImage(c, 0, Yg); ctx.globalAlpha = 1;
    ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  }
  /** a cloud's shadow at the size it lies on screen, so that sliding it along is a straight copy: one violet shape, its edge dragged */
  function cloudShade(S) {
    var w = 760, h = 116, k = S.pr, c = mk(w * k, h * k), g = c.getContext('2d');
    g.setTransform(k, 0, 0, k, w / 2 * k, h / 2 * k);
    P.begin(g, k, -w / 2, S.dpr); P.cast(g, P.blobPts(0, 0, w * 0.46, h * 0.4, 77, 16, 0.26), 1, { seed: 78, rag: 5, amp: 8, soft: true }); P.end();
    return new Img(c, w, h, w / 2, h / 2, k, { nk: 0 });
  }
  /* On the ground, under the people: the shade of passing clouds on a bright day. (It moves, so it is not in the cast layer.) */
  function groundFx(ctx, S, env, va, vb) {
    var cs = LT.shA * 3.3 * SS.smooth((LT.cloud - 0.08) / 0.2) * (1 - SS.smooth((LT.cloud - 0.55) / 0.25)), i, x, span;
    if (cs > 0.03) {
      span = vb - va + 1100;
      if (!S.cloudIm) S.cloudIm = cloudShade(S);
      ctx.globalAlpha = min(1, cs * 0.26);
      for (i = 0; i < 2; i++) {
        x = va - 550 + (((H(i, 77) * span + (env.reduced ? 0 : env.t) * (9 + 50 * (env.wind || 0)) * (1 + 0.3 * i)) % span) + span) % span;
        put(ctx, S.cloudIm, x, 56 + i * 84, 1);
      }
    }
    ctx.globalAlpha = 1;
  }
  /** a picture laid down 1:1, except rows b0..b1, which waver sideways in the heat coming off the ground */
  function shimmerRows(ctx, cv, X, Y, b0, b1, amp, t, q) {
    var W = cv.width, Hc = cv.height, r0 = clamp(b0 - Y, 0, Hc), r1 = clamp(b1 - Y, 0, Hc), y, step = 2, f, wob;
    if (r0 > 0) ctx.drawImage(cv, 0, 0, W, r0, X, Y, W, r0);
    for (y = r0; y < r1; y += step) {
      f = (y - r0) / max(1, r1 - r0); wob = 0.62 * sin(y * q * 0.3 - t * 5.2) + 0.38 * sin(y * q * 0.83 + t * 7.9 + 1.3);
      ctx.drawImage(cv, 0, y, W, min(step, r1 - y), X + wob * amp * sin(PI * f) * (0.4 + 0.6 * f), Y + y, W, min(step, r1 - y));
    }
    if (r1 < Hc) ctx.drawImage(cv, 0, r1, W, Hc - r1, X, Y + r1, W, Hc - r1);
  }

  function drawScene(ctx, S, view, env, front) {
    var list = front === 2 ? S.glows : front ? S.front : S.back, i, ps;
    DS = S;
    if (!front) { S.castN = 0; ps = S.sprP; S.sprP = S.spr; S.sprPN = S.sprN; S.spr = ps; S.sprN = 0; }   // a new frame's shadow notes; the sprites' become last frame's
    for (i = 0; i < list.length; i++) {
      ps = list[i];
      if (ps.dead) continue;
      drawPass(ctx, S, view, env, front, ps, i);
    }
  }
  function drawPass(ctx, S, view, env, front, ps, i) {
    var s = view.scale, dpr = view.dpr || 1, camP = CX + (view.camX - CX) * ps.p, ox = view.cx - camP * s;
    var va = camP - view.cx / s, vb = camP + (view.w - view.cx) / s, exact = S.dpr === dpr && abs(s / S.fs - 1) < 0.002, im, es, dx, dy, dw, dh, wet, lights;
    if (ps.fn) {
      PM.snap = exact; PM.k = S.fk;
      ctx.save(); ctx.translate(ox, view.groundY); ctx.scale(s, s);
      try { ps.fn(ctx, va - 2, vb + 2, env, S, view); } catch (e) { ps.dead = true; warn(S.loc + ' pass ' + i + (front ? ' (front)' : ''), e); }
      ctx.restore();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      return;
    }
    im = ps.im;
    if (!im) return;
    if (ps.slim) {                                        // nothing left to draw from but its screen picture
      cacheStrip(ctx, S, view, env, ps, 0, 0, 0, 0, va, vb);
      return;
    }
    if (va < ps.a - 0.5 || vb > ps.b + 0.5) S.short = true;
    es = exact ? S.fs : s;
    dx = ox + ps.a * s; dy = view.groundY - ps.top * s; dw = im.c.width * es / im.ppu; dh = im.c.height * es / im.ppu;
    wet = ps.ground && LT.wet > 0.02; lights = ps.lights.length && LT.night > ps.lo;
    if (exact && cacheStrip(ctx, S, view, env, ps, dx, dy, dw, dh, va, vb)) {
      if (ps.ground) { ctx.save(); ctx.translate(ox, view.groundY); ctx.scale(s, s); if (wet) wetLive(ctx, S, env, va, vb); groundFx(ctx, S, env, va, vb); ctx.restore(); }
      return;
    }
    if (exact) { dx = round(dx * dpr) / dpr; dy = round(dy * dpr) / dpr; }
    blit(ctx, im, dx, dy, dw, dh);
    if (revA(ps) > 0.01) { ctx.globalAlpha = revA(ps); ctx.drawImage(revOf(ps), dx, dy, dw, dh); ctx.globalAlpha = 1; }
    if (ps.ground) {                                      // flat colour on to the bottom of the canvas, then rain
      var gy = dy + dh - 1;
      if (gy < view.h) { ctx.fillStyle = lit(S.frontCol, im.nk); ctx.fillRect(0, gy, view.w, view.h - gy + 2); }
    }
    if (lights || ps.ground || ps.haze || (LT.gold && ps.glint)) {
      ctx.save(); ctx.translate(ox, view.groundY); ctx.scale(s, s);
      if (ps.haze && hazeA() > 0.04) stripHaze(ctx, S, ps, va, vb);
      if (wet) { wetBase(ctx, S, va, vb, (view.h - view.groundY) / s + 4); wetLive(ctx, S, env, va, vb); }
      if (LT.gold && ps.glint) drawGlints(ctx, ps.lights, va, vb);
      if (lights) drawLights(ctx, ps.lights, va, vb);
      if (ps.ground) groundFx(ctx, S, env, va, vb);
      ctx.restore();
      if (ps.ground && LT.shA > 0.02) castLive(ctx, S, view, s, ox);
    }
  }

  /* ------------------------------------------------------------------ bookkeeping */
  var cur = null, prev = null, pending = null, wipe0 = 0, ticked = false, DS = null;   // DS: the Scene being drawn (K.cast notes into it)
  var lastScale = 0, predScale = 0, stable = 0;
  var sizeW = 0, sizeH = 0, sizeD = 0, sizeAt = 0, resized = false;
  var WIPE_MS = 560;
  var REBAKE = 1.25;                                      // the art is painted again once the zoom settles further than this from the size it was painted at
  var SETTLE_MS = 200;                                    // a resize is over when the canvas has kept its size and density this long
  function far(S, T) { var k = S.scale / T; return k > REBAKE || k * REBAKE < 1; }

  function tick(view, env) {
    DPR = view.dpr || 1;
    setLight(env);
    if (!(view.w > 1 && view.h > 1 && view.scale > 0)) return;
    var loc = LOCS[env.loc] ? env.loc : 'street', s = view.scale, dt = env.dt || 0, T = s, t = now(), dpr = view.dpr || 1, why, old;
    // render.js eases the camera with damp(rate 6); look ahead to where the zoom will settle
    if (lastScale && dt > 0.001 && dt < 0.2 && s !== lastScale) T = s + (s - lastScale) / (Math.exp(6 * dt) - 1);
    if (!(T > s * 0.5 && T < s * 2)) T = s;
    stable = predScale && abs(T / predScale - 1) < 0.004 ? stable + 1 : 0;
    predScale = T; lastScale = s;
    if (prev && t - wipe0 > WIPE_MS) { old = prev; prev = null; freeScene(old); }
    if (view.w !== sizeW || view.h !== sizeH || dpr !== sizeD) { sizeW = view.w; sizeH = view.h; sizeD = dpr; resized = !!cur; sizeAt = cur ? t : -1e9; }
    if (!cur) { cur = new Scene(loc, view, s); STATS.builds.first++; runSteps(cur, 0); return; }
    var settled = t - sizeAt >= SETTLE_MS;
    // the camera has panned past the painted margin and no resize did it: there is nothing to show out there, so paint at once, in this frame
    var urgent = cur.short && !resized;
    why = cur.loc !== loc ? 'place' : cur.dpr !== dpr ? 'dpr' : cur.short || cur.slim ? 'cover' : far(cur, T) && stable >= 3 ? 'scale' : '';   // slim: it gave its paintings up for a place that was then not wanted
    if (pending && (!why || pending.loc !== loc || pending.dpr !== dpr || far(pending, T))) { old = pending; pending = null; freeScene(old); }   // no longer wanted, or no longer right
    if (!pending && why && (settled || urgent)) {
      if (why === 'place' && !prev) slimScene(cur);       // two places are never held whole (see slimScene)
      pending = new Scene(loc, view, urgent ? s : T); STATS.builds[why]++;
    }
    if (pending) {
      if (runSteps(pending, urgent ? 0 : FRAME_MS)) {
        old = prev; prev = null; freeScene(old);
        if (pending.loc !== cur.loc && !env.reduced) { prev = cur; wipe0 = t; old = null; } else old = cur;
        cur = pending; pending = null; resized = false;
        freeScene(old);
      }
    } else if (!why) {
      if (settled) resized = false;
      // the zoom has settled a little off: the same paint, fitted to the new size (the screen pictures and the sprites' copies follow by themselves)
      if (stable >= 3 && abs(cur.fs / T - 1) > 0.002) { cur.fs = T; cur.fk = T * cur.dpr; STATS.refits++; }
    }
  }

  function draw(ctx, view, env, front) {
    if (!cur) return;
    if (!front) { cur.cacheBudget = 1; if (prev) prev.cacheBudget = 1; }
    if (!prev) { drawScene(ctx, cur, view, env, front); return; }
    var e = SS.ease.inOutCubic(clamp((now() - wipe0) / WIPE_MS, 0, 1)), sl = view.h * 0.16, x = lerp(-sl - 30, view.w + sl + 30, e);
    ctx.save();                                           // old place, right of the wipe line
    ctx.beginPath(); ctx.moveTo(x + sl, -20); ctx.lineTo(view.w + 40, -20); ctx.lineTo(view.w + 40, view.h + 20); ctx.lineTo(x - sl, view.h + 20); ctx.closePath(); ctx.clip();
    drawScene(ctx, prev, view, env, front);
    ctx.restore();
    ctx.save();                                           // new place, left of it
    ctx.beginPath(); ctx.moveTo(-40, -20); ctx.lineTo(x + sl, -20); ctx.lineTo(x - sl, view.h + 20); ctx.lineTo(-40, view.h + 20); ctx.closePath(); ctx.clip();
    drawScene(ctx, cur, view, env, front);
    ctx.restore();
    if (!front) {                                         // a soft sheen along the edge: one tall dab of the sun's colour
      ctx.save(); ctx.transform(1, 0, -2 * sl / (view.h + 40), 1, sl + 2 * sl * 20 / (view.h + 40), 0);
      P.dab(ctx, LIGHT, x - 4, view.h / 2, 20, view.h, 0.5);
      ctx.restore();
    }
  }

  /* ================================================================== registry and API */
  var LOCS = {};                                          // id -> build(Scene), filled by SS.Backdrops.register
  /* what backdrops-kit.js and the places borrow from the engine. px = the pixel density of the scene being painted */
  var KIT = { FONT: FONT, NODASH: NODASH, H: H, mk: mk, mixHex: mixHex, rgba: rgba, LT: LT, INK: INK, lit: lit,
    glow: glow, pool: pool, puff: puff, haze: haze, blit: blit, PM: PM, put: put, putLean: putLean, putFlip: putFlip,
    slowDraw: slowDraw, cast: cast, contact: contact, caster: caster, shade: shade, swayAt: swayAt,
    onGround: onGround, px: 1 };

  SS.Backdrops = {
    update: function (dt, view, env) {
      if (!view || !env) return;
      try { tick(view, env); ticked = true; } catch (e) { warn('update', e); }
    },
    drawBack: function (ctx, view, env) {
      if (!ctx || !view || !env) return;
      if (!ticked) { try { tick(view, env); } catch (e) { warn('update', e); } }
      draw(ctx, view, env, false);
    },
    drawFront: function (ctx, view, env) {
      ticked = false;
      if (!ctx || !view || !env) return;
      draw(ctx, view, env, true);
    },
    /** the night's glows; sky.js calls it from drawWeather once the frame has its grade */
    drawLights: function (ctx, view, env) {
      if (!ctx || !view || !env || LT.night <= 0.02) return;
      draw(ctx, view, env, 2);
    },
    /** add a place: build(S) gives the Scene its strips, sprites and passes (the js/loc-*.js files call this) */
    register: function (id, build) { LOCS[id] = build; },
    /** for probes: paintings started by cause, re-fits, the dearest step, the dearest background frame and the last whole place (whole ms; a probe may zero them) */
    stats: STATS,
    /** what backdrops-kit.js and the places borrow from the engine; backdrops-kit.js adds the shared painters to it */
    kit: KIT
  };
})();
