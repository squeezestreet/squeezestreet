/* Squeeze Street — fx.js
 * The juice: one pooled particle system plus a short list of "acts" (stamps, rings, flashes,
 * float text, the phase wipe, the fireworks show) drawn on the overlay canvas ABOVE the DOM UI.
 * Listens to the bus by itself. Everything lives in screen pixels; world positions from
 * events convert through SS.view. Nothing runs when there is nothing to draw (or while Dex's trunk rolls, for its dust).
 *
 * The look (core.js ART DIRECTION CONTRACT): every particle is a little sticker, a flat bright fill with an ink outline
 * and one highlight up and to the left, so it reads on a noon sky and on a night street alike. Nothing is an additive
 * glow by day; after dark a few soft blooms sit under the fireworks. Rewards build: a gather, a burst, coins or stars
 * arcing home with a trail and a landing pop, then a settle. One full-screen show plays at a time; the rest wait.
 *
 * SS.FX = {
 *   update(dt, view, env)  draw(ctx, view, env)
 *   shake(magPx, seconds)  shakeOffset() -> {x, y}   (shared object; always 0,0 when reduced)
 *   floatText(text, sx, sy, {color, size})
 *   confetti({x, y, count})
 *   burst(kind, sx, sy, {count, angle, power})   kind: spark twinkle star heart note drop slice
 *                                                puff dust steam leaf confetti coin juice wedge
 *                                                goldRain coinRain (default spark)
 *   coinsTo(sx, sy, target, count)               target = DOM element | {x, y} | null (cash readout)
 *   _                                            test hooks: sprites(), live(), peak(), acts(), cap
 * }
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var SS = (root.SS = root.SS || {}), W = SS.W, ART = SS.ART, PAL = ART.pal, INK = ART.ink;
  var TAU = Math.PI * 2, HALF = Math.PI / 2, rnd = Math.random;
  var CAP = 640;                       // hard limit on live particles: the pool never grows
  // hard caps by family, so one kind of effect can never crowd out the rest: 0 everything else, 1 confetti, 2 fireworks, 3 glitter and rain, 4 things flying home
  var FAM_CAP = [CAP, 230, 250, 150, 56], famN = [0, 0, 0, 0, 0];
  var SP = 2;                          // sprites are painted at 2x and scaled when blitted
  var FONT = "'Bagel Fat One', 'Arial Rounded MT Bold', 'Trebuchet MS', system-ui, sans-serif";
  var HEX = [PAL.coral, PAL.lemon, PAL.leaf, PAL.sky, PAL.grape, PAL.berry, PAL.paper];
  var RGB = HEX.map(function (c) { var n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; });
  // the few colours the palette has no name for, mixed from it so they stay in the family
  var ORANGE = ART.mix(PAL.lemonDeep, PAL.coral, 0.42), PINK = ART.tint(PAL.berry, 0.32), ICE = ART.tint(PAL.sky, 0.45), MINT = ART.tint(PAL.leaf, 0.5), PEACH = ART.tint(PAL.coral, 0.5);
  // Where things sit on the counter, world units from STAND_X (the counter top is ~95 up).
  var PITCHER_DX = 0, CUP_DX = -62, BELL_DX = 58, COUNTER_UP = 97;
  var END_POP = 1, END_SPLASH = 2, END_BOOM = 3, END_LAND = 4, END_HOME = 5;

  var S = null;                        // sprites, built on first use
  var pool = [], live = 0, steal = 0, peak = 0;
  var acts = [];
  var lowMo = false;                   // reduced motion right now
  var dark = false;                    // night on the street: soft blooms may glow under the fireworks
  var U = 1;                           // size factor: effects grow with the camera zoom so they keep pace with the scene
  var Q = 1;                           // count factor: dense (retina) and phone canvases get fewer particles in the big bursts
  var clock = 0;                       // seconds of running time (frozen while paused)
  var sh = { x: 0, y: 0 }, shMag = 0, shDur = 0, shT = 0, shClock = 0;
  var P = { x: 0, y: 0 }, T = { x: 0, y: 0 };            // scratch points (source, target)
  var ptr = { x: 0, y: 0, at: -1e9 };
  var rung = {}, coinK = 1;            // special ring effects running now (core.js ITEMS AND BELL contract); coins fly bigger in a sweet ring
  var tcache = new Map(), mctx = null, fxEl = null, fatFont = false;
  var seenPhase = false, lastVolley = -1e9, lastCheer = -1e9, lastRing = -1e9;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v) { return typeof v === 'number' && v === v; }
  function now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  /* ------------------------------------------------------------------ *
   * Sprites: painted once to offscreen canvases, blitted every frame
   * ------------------------------------------------------------------ */
  function mk(w, h, paint) {
    w = Math.ceil(w); h = Math.ceil(h);
    var c = document.createElement('canvas');
    c.width = w * SP; c.height = h * SP;
    var g = c.getContext('2d');
    g.scale(SP, SP); g.translate(w / 2, h / 2); g.lineJoin = g.lineCap = 'round';
    paint(g, w, h);
    return { c: c, w: w, h: h };
  }
  function blob(g, x, y, r, c, a) {                       // soft-edged disc
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(c, a)); gr.addColorStop(0.55, rgba(c, a * 0.85)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function inked(g, fill, lw) { g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); }
  /** the ink sits OUTSIDE the path (out px of it), so a small shape keeps all of its colour */
  function sticker(g, fill, out) { g.strokeStyle = INK; g.lineWidth = out * 2; g.stroke(); g.fillStyle = fill; g.fill(); }
  function disc(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, rx, ry == null ? rx : ry, rot || 0, 0, TAU); g.fill(); }
  function shine(g, x, y, rx, ry, rot) { g.fillStyle = 'rgba(255,255,255,.8)'; disc(g, x, y, rx, ry, rot); }   // the one highlight: up and to the left
  function plate(g, hw, hh, r) {                          // rounded rectangle path centred on 0,0
    g.beginPath(); g.moveTo(-hw + r, -hh); g.arcTo(hw, -hh, hw, hh, r); g.arcTo(hw, hh, -hw, hh, r);
    g.arcTo(-hw, hh, -hw, -hh, r); g.arcTo(-hw, -hh, hw, -hh, r); g.closePath();
  }
  function spikes(g, n, r0, r1) {                         // a star or burst outline: n points, tips at r1, valleys at r0
    g.beginPath();
    for (var k = 0, a; k < n * 2; k++) { a = -HALF + k * Math.PI / n; g.lineTo(Math.cos(a) * (k & 1 ? r0 : r1), Math.sin(a) * (k & 1 ? r0 : r1)); }
    g.closePath();
  }
  function star4(g, r, c) {                               // a four-point glint with pinched sides
    g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(c, -c, r, 0); g.quadraticCurveTo(c, c, 0, r);
    g.quadraticCurveTo(-c, c, -r, 0); g.quadraticCurveTo(-c, -c, 0, -r); g.closePath();
  }

  /** a soft bloom: only ever drawn after dark, under the fireworks */
  function glowSprite(c) {
    return mk(32, 32, function (g) {
      var gr = g.createRadialGradient(0, 0, 0, 0, 0, 16);
      gr.addColorStop(0, rgba(c, 0.9)); gr.addColorStop(0.45, rgba(c, 0.34)); gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr; g.fillRect(-16, -16, 32, 32);
    });
  }
  /** a glint: the sparkle on anything shiny, and all the glitter */
  function glintSprite(fill, core) {
    return mk(32, 32, function (g) { star4(g, 12.2, 2.3); sticker(g, fill, 1.5); star4(g, 6.4, 1.2); g.fillStyle = core; g.fill(); });
  }
  /** a flat bead: trails behind coins and shells, motes off a boost */
  function dotSprite(fill, rim) {
    return mk(14, 14, function (g) { g.fillStyle = rim; disc(g, 0, 0, 5.6); g.fillStyle = fill; disc(g, -0.4, -0.4, 4.1); shine(g, -1.6, -1.7, 1.3); });
  }
  /** a comic "pow": the pop where a coin lands, the heart of a firework */
  function powSprite(col) {
    return mk(40, 40, function (g) {
      spikes(g, 8, 9.6, 16.2); sticker(g, col, 1.7);
      spikes(g, 8, 5.4, 10.2); g.fillStyle = col === PAL.paper ? PAL.lemonPale : ART.tint(col, 0.72); g.fill();
    });
  }
  /** a firework spark: it flies along +x, round head first, the tail thinning behind */
  function cometSprite(col) {
    return mk(30, 14, function (g) {
      g.beginPath(); g.moveTo(-12, 0); g.quadraticCurveTo(0, -4.7, 7, -4.2); g.arc(7, 0, 4.2, -HALF, HALF); g.quadraticCurveTo(0, 4.7, -12, 0); g.closePath();
      sticker(g, col, 1.3);
      g.fillStyle = col === PAL.paper ? PAL.lemonPale : ART.tint(col, 0.7); disc(g, 6, -0.7, 2.9, 1.9);
    });
  }
  var GOLD = [PAL.goldDeep, PAL.lemon, PAL.lemonDeep], ROSE = [ART.shade(PEACH, 0.55), PEACH, ART.shade(PEACH, 0.25)];   // rim, face, inner ring
  function coinSprite(i, n, pal) {
    pal = pal || GOLD;
    return mk(28, 28, function (g) {
      var a = i / n * Math.PI, cw = Math.abs(Math.cos(a)), rx = Math.max(1.5, 10 * cw), ed = 3.2 * Math.sin(a);
      g.fillStyle = INK; disc(g, 0, 0, rx + 2.4 + ed * 0.5, 12.4);
      g.fillStyle = pal[0]; disc(g, ed * 0.5, 0, rx, 10);                    // the rim, seen edge-on
      g.fillStyle = pal[1]; disc(g, -ed * 0.5, 0, rx, 10);                   // the face
      if (cw > 0.3) {
        g.strokeStyle = pal[2]; g.lineWidth = 1.7; g.beginPath(); g.ellipse(-ed * 0.5, 0, rx * 0.62, 6.2, 0, 0, TAU); g.stroke();
        shine(g, -ed * 0.5 - rx * 0.36, -4.2, rx * 0.2, 2.6, -0.5);
      }
    });
  }
  function sliceSprite(d, rind, flesh) {
    return mk(d, d, function (g) {
      var r = d / 2 - d * 0.045, i, a;
      g.beginPath(); g.arc(0, 0, r, 0, TAU); inked(g, rind, d * 0.06);
      g.fillStyle = PAL.lemonPale; disc(g, 0, 0, r * 0.83);
      g.fillStyle = flesh;
      for (i = 0; i < 8; i++) {
        a = i * TAU / 8 + 0.08;
        g.beginPath(); g.moveTo(Math.cos(a + 0.31) * r * 0.13, Math.sin(a + 0.31) * r * 0.13);
        g.arc(0, 0, r * 0.73, a, a + TAU / 8 - 0.16); g.closePath(); g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = d * 0.035;
      g.beginPath(); g.arc(0, 0, r * 0.56, -2.5, -1.5); g.stroke();
    });
  }
  function dropSprite(col) {                              // round end down, tail up
    return mk(16, 22, function (g) {
      g.beginPath(); g.moveTo(0, -8.5); g.bezierCurveTo(1.5, -4, 5.4, -0.5, 5.4, 3.6);
      g.arc(0, 3.6, 5.4, 0, Math.PI); g.bezierCurveTo(-5.4, -0.5, -1.5, -4, 0, -8.5); g.closePath();
      inked(g, col, 2);
      shine(g, -1.8, 2.4, 1.3, 2, 0.4);
    });
  }
  /** a comic puff of smoke or dust: flat, inked, lit from the upper left */
  function puffSprite(fill, shade) {
    var b = [-8, 3.5, 8.4, 6.5, 4.5, 8.8, 0.5, -5, 9.8, -1, 5.5, 7.6];
    return mk(46, 40, function (g) {
      var k;
      g.fillStyle = INK; for (k = 0; k < 12; k += 3) disc(g, b[k], b[k + 1], b[k + 2] + 2.2);
      g.fillStyle = shade; for (k = 0; k < 12; k += 3) disc(g, b[k], b[k + 1], b[k + 2]);
      g.fillStyle = fill; for (k = 0; k < 12; k += 3) disc(g, b[k] - 1.1, b[k + 1] - 1.4, b[k + 2] - 1.7);
    });
  }
  function leafSprite(c, vein) {
    return mk(26, 18, function (g) {
      g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(-1, -9, 10, 0); g.quadraticCurveTo(-1, 9, -10, 0); g.closePath();
      inked(g, c, 2);
      g.strokeStyle = vein; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-6.5, 0); g.lineTo(5.5, 0); g.stroke();
    });
  }
  /** a paper streamer: one curl of ribbon */
  function ribbonSprite(c) {
    return mk(12, 28, function (g) {
      function curl(lw, col) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(-1, -11); g.bezierCurveTo(7, -7, -7, -2, 0, 1); g.bezierCurveTo(7, 4, -5, 8, 1, 11); g.stroke(); }
      curl(4.6, ART.shade(c, 0.45)); curl(2.8, c);
    });
  }

  function heartShape(g) {
    g.beginPath(); g.moveTo(0, -4); g.bezierCurveTo(-3, -10, -11, -8, -10, -1); g.bezierCurveTo(-9.5, 4, -3, 7, 0, 10.5);
    g.bezierCurveTo(3, 7, 9.5, 4, 10, -1); g.bezierCurveTo(11, -8, 3, -10, 0, -4); g.closePath();
  }
  /** one half of a heart broken along a zigzag; side -1 left, 1 right (centred on the half) */
  function halfHeart(side) {
    return mk(20, 28, function (g) {
      g.translate(-side * 5, 0);
      g.save(); g.beginPath(); g.moveTo(0, -12); g.lineTo(2.6, -6); g.lineTo(-1.8, -1); g.lineTo(2.2, 4); g.lineTo(0, 12);
      g.lineTo(side * 14, 12); g.lineTo(side * 14, -12); g.closePath(); g.clip();
      heartShape(g); inked(g, PAL.berry, 2.5);
      if (side < 0) shine(g, -5.2, -3.6, 2.2, 1.5, -0.6);
      heartShape(g); g.clip();                            // ink the broken edge, inside the heart only
      g.strokeStyle = INK; g.lineWidth = 4.6; g.beginPath(); g.moveTo(0, -12); g.lineTo(2.6, -6); g.lineTo(-1.8, -1); g.lineTo(2.2, 4); g.lineTo(0, 12); g.stroke();
      g.restore();
    });
  }
  function starSprite(fill) {
    return mk(30, 30, function (g) {
      spikes(g, 5, 5.6, 11.6); inked(g, fill, 2.5);
      shine(g, -2.8, -3.4, 2.3, 1.3, -0.7);
    });
  }
  function cubeSprite(fill, glint) {
    return mk(22, 22, function (g) { plate(g, 8, 8, 3.5); inked(g, fill, 2.5); g.fillStyle = glint; g.fillRect(-5, -5, 5, 2.5); });
  }
  function build() {
    if (S) return true;
    if (typeof document === 'undefined') return false;
    var s = {}, i;
    s.glows = RGB.map(glowSprite);
    s.pows = HEX.map(powSprite); s.pow = s.pows[1];
    s.comet = HEX.map(cometSprite);
    s.sparkle = glintSprite(PAL.lemonPale, PAL.paper); s.glint = glintSprite(PAL.lemon, PAL.lemonPale);   // a white twinkle, a gold glitter
    s.ember = dotSprite(PAL.lemonPale, PAL.lemonDeep); s.bead = dotSprite(PAL.paper, PAL.inkFaint);
    s.coin = []; s.rose = []; for (i = 0; i < 8; i++) { s.coin.push(coinSprite(i, 8)); s.rose.push(coinSprite(i, 8, ROSE)); }
    s.heart = mk(28, 28, function (g) { heartShape(g); inked(g, PAL.berry, 2.5); shine(g, -5.2, -3.6, 2.2, 1.5, -0.6); });
    s.heartL = halfHeart(-1); s.heartR = halfHeart(1);
    s.ghost = mk(28, 28, function (g) { heartShape(g); g.fillStyle = ART.tint(PAL.berry, 0.78); g.fill(); g.strokeStyle = PAL.inkSoft; g.lineWidth = 2.5; g.stroke(); });   // a regular gone: the heart, washed out
    s.flame = mk(24, 32, function (g) {                   // tail up, round end down
      g.beginPath(); g.moveTo(0, -13); g.bezierCurveTo(4, -6, 9, -3, 8.4, 4); g.arc(0, 4, 8.4, 0, Math.PI); g.bezierCurveTo(-9, -2, -3, -5, 0, -13); g.closePath();
      inked(g, ORANGE, 2.5);
      g.beginPath(); g.moveTo(0, -4); g.quadraticCurveTo(5, 1, 4.4, 5.5); g.arc(0, 5.5, 4.4, 0, Math.PI); g.quadraticCurveTo(-5, 1, 0, -4); g.fillStyle = PAL.lemon; g.fill();
    });
    s.shield = mk(42, 48, function (g) {
      g.beginPath(); g.moveTo(0, -19); g.quadraticCurveTo(9, -14, 17, -15); g.quadraticCurveTo(18, 8, 0, 20); g.quadraticCurveTo(-18, 8, -17, -15); g.quadraticCurveTo(-9, -14, 0, -19); g.closePath();
      inked(g, PAL.sky, 3);
      g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(-6, -10, -11.5, -10.5); g.quadraticCurveTo(-12, 5, 0, 13.5); g.closePath(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill();   // the lit half is the left one
      g.save(); g.translate(0, -1); g.scale(0.78, 0.78); heartShape(g); inked(g, PAL.berry, 2.6); g.restore();
    });
    s.star = starSprite(PAL.lemon); s.starOff = starSprite(PAL.inkFaint);
    s.slice = sliceSprite(36, PAL.lemonDeep, PAL.lemon);
    s.sliceBig = [sliceSprite(168, PAL.lemonDeep, PAL.lemon), sliceSprite(168, ART.shade(ORANGE, 0.12), ART.tint(ORANGE, 0.3))];
    s.drops = {}; s.drop = s.drops[PAL.lemon] = dropSprite(PAL.lemon);
    s.conf = [];
    HEX.forEach(function (c, k) {
      var edge = c === PAL.paper ? PAL.inkFaint : ART.shade(c, 0.45);          // each piece is edged in its own colour, deepened: no grey hairlines
      s.conf.push(mk(13, 9, function (g) { g.fillStyle = edge; g.fillRect(-5.8, -3.8, 11.6, 7.6); g.fillStyle = c; g.fillRect(-4.7, -2.7, 9.4, 5.4); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-4.7, -2.7, 9.4, 1.9); }));
      s.conf.push(mk(12, 12, function (g) {
        g.beginPath();
        if (k & 1) g.arc(0, 0, 3.6, 0, TAU); else { g.moveTo(0, -4.2); g.lineTo(4.2, 3.4); g.lineTo(-4.2, 3.4); g.closePath(); }
        g.strokeStyle = edge; g.lineWidth = 2.2; g.stroke(); g.fillStyle = c; g.fill();
      }));
    });
    [0, 3, 1, 5].forEach(function (k) { s.conf.push(ribbonSprite(HEX[k])); });
    s.puff = puffSprite(PAL.paper, PAL.inkFaint);
    s.dust = puffSprite(ART.tint(PAL.wood, 0.7), ART.tint(PAL.wood, 0.35));
    s.steam = puffSprite(ART.tint(PAL.coral, 0.3), PAL.coral);
    s.leaf = [leafSprite(PAL.leaf, PAL.leafDeep), leafSprite(ORANGE, ART.shade(ORANGE, 0.4)), leafSprite(PAL.lemon, PAL.lemonDeep), leafSprite(ART.mix(PAL.leaf, PAL.lemon, 0.45), PAL.leafDeep)];
    s.lemon = mk(36, 28, function (g) {
      g.fillStyle = INK; disc(g, 0, 0, 12.8, 10.3); disc(g, -12.2, 0, 4.1); disc(g, 12.2, 0, 4.1);
      g.fillStyle = PAL.lemon; disc(g, 0, 0, 11, 8.5); disc(g, -12.2, 0, 2.3); disc(g, 12.2, 0, 2.3);
      g.strokeStyle = PAL.lemonDeep; g.lineWidth = 2.4; g.beginPath(); g.ellipse(0, 0, 8.4, 5.9, 0, 0.35, 2.3); g.stroke();
      shine(g, -4.2, -3.6, 2.6, 1.4, -0.5);
    });
    s.note = mk(24, 30, function (g) {
      function stem(lw, col) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(2, 7); g.lineTo(2, -9); g.quadraticCurveTo(7.5, -8, 7.5, -2); g.stroke(); }
      stem(6.8, INK); g.fillStyle = INK; disc(g, -2, 7.4, 6.5, 5.4, -0.35);
      stem(2.6, PAL.paper); g.fillStyle = PAL.paper; disc(g, -2, 7.4, 4.3, 3.2, -0.35);
    });
    s.tag = mk(28, 22, function (g) {
      g.beginPath(); g.moveTo(-11, 0); g.lineTo(-5, -7.5); g.lineTo(11, -7.5); g.lineTo(11, 7.5); g.lineTo(-5, 7.5); g.closePath();
      inked(g, PAL.coral, 2.5);
      g.fillStyle = PAL.paper; disc(g, -5.4, 0, 1.7);
      g.font = '900 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SS.CURRENCY || '$', 3.6, 0.6);
    });
    s.clock = mk(28, 30, function (g) {                   // tired of waiting: a little alarm clock
      g.fillStyle = INK; disc(g, -7, -9, 4.3); disc(g, 7, -9, 4.3);
      g.fillStyle = PAL.coral; disc(g, -7, -9, 2.2); disc(g, 7, -9, 2.2);
      g.beginPath(); g.arc(0, 1.5, 9, 0, TAU); sticker(g, PAL.sky, 2.4);
      g.fillStyle = PAL.paper; disc(g, 0, 1.5, 6.6);
      g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, -3); g.lineTo(0, 1.5); g.lineTo(3.4, 3.4); g.stroke();
    });
    s.cup = mk(24, 28, function (g) {                     // a paper cup: in Mom's bags, and tossed away empty when the stand has sold out
      g.beginPath(); g.moveTo(-8, -9); g.lineTo(8, -9); g.lineTo(5.5, 10); g.lineTo(-5.5, 10); g.closePath(); inked(g, PAL.paper, 2.5);
      g.fillStyle = PAL.coral; g.fillRect(-6.5, -2, 13, 4);
      g.fillStyle = INK; g.fillRect(-9.5, -11, 19, 3);
    });
    s.scrib = mk(46, 36, function (g) {
      var b = [[-9, 3, 9], [8, 4, 8.5], [0, -4, 10], [-1, 5, 8]], z = [-11, 2, -7, -4, -3, 3, 1, -4, 5, 3, 9, -3, 12, 1], k;
      g.fillStyle = INK; b.forEach(function (c) { disc(g, c[0], c[1], c[2] + 2.3); });
      g.fillStyle = PAL.inkSoft; b.forEach(function (c) { disc(g, c[0], c[1], c[2]); });
      g.strokeStyle = PAL.paper; g.lineWidth = 2.4; g.beginPath();
      for (k = 0; k < z.length; k += 2) g.lineTo(z[k], z[k + 1]);
      g.stroke();
    });
    s.rays = mk(128, 128, function (g) {                  // the sunburst behind OPEN!: painted small, it is soft anyway
      var gr = g.createRadialGradient(0, 0, 3, 0, 0, 64), k, a, hw;
      gr.addColorStop(0, 'rgba(255,250,214,.95)'); gr.addColorStop(0.45, 'rgba(255,216,61,.62)'); gr.addColorStop(1, 'rgba(255,216,61,0)');
      g.fillStyle = gr;
      for (k = 0; k < 12; k++) { a = k * TAU / 12; hw = k & 1 ? 0.09 : 0.15; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 64, a - hw, a + hw); g.closePath(); g.fill(); }
      blob(g, 0, 0, 31, [255, 246, 196], 0.85);
    });
    s.streak = mk(48, 200, function (g) { g.scale(1, 200 / 48); blob(g, 0, 0, 24, [255, 255, 255], 0.95); });
    for (i = 0; i < CAP; i++) pool.push({ spr: null, frames: null, mode: 0, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, rot: 0, vr: 0, t: 0, life: 1, delay: 0,
      s0: 1, s1: 1, a: 1, fi: 0, fo: 0.3, layer: 1, pop: 0, aim: 0, flip: 0, tw: 0, str: 0, flut: 0, vfl: 0, sway: 0, floor: 0, end: 0, trail: 0, tr: 0, ci: 0,
      fr: 0, vf: 0, fam: 0, add: 0, x0: 0, y0: 0, x1: 0, y1: 0, x2: 0, y2: 0, x3: 0, y3: 0 });
    mctx = document.createElement('canvas').getContext('2d');
    S = s;
    return true;
  }

  /** color 'gold': polished gold letters, a bright top, a dark horizon band, a warm bounce at the foot */
  function goldText(g, size) {
    var q = g.createLinearGradient(0, -size * 0.42, 0, size * 0.42);
    q.addColorStop(0, PAL.goldPale); q.addColorStop(0.3, ART.tint(PAL.lemon, 0.2)); q.addColorStop(0.5, PAL.gold); q.addColorStop(0.56, PAL.goldDeep);
    q.addColorStop(0.72, PAL.gold); q.addColorStop(1, ART.tint(PAL.lemon, 0.4));
    return q;
  }
  /** chunky display text with an ink outline, cached by content */
  function textSprite(text, size, color, framed) {
    var key = text + '|' + size + '|' + color + (framed ? '|f' : ''), s = tcache.get(key), n;
    if (s) return s;
    if (tcache.size > 56) { n = 0; tcache.forEach(function (v, k) { if (n++ < 20) tcache.delete(k); }); }   // drop the oldest; the stamps in use stay
    var font = (fatFont ? '400 ' : '900 ') + size + 'px ' + FONT;   // the display face has one weight; fallbacks need their boldest
    mctx.font = font;
    var w = Math.ceil(mctx.measureText(text).width + size * (framed ? 1.3 : 0.7)), h = Math.ceil(size * (framed ? 1.95 : 1.55));
    s = mk(w, h, function (g) {
      if (framed) {                                       // a sign plate: paper, ink edge, coloured inner rule
        plate(g, w / 2 - size * 0.1, h / 2 - size * 0.1, size * 0.34); inked(g, PAL.paper, size * 0.11);
        plate(g, w / 2 - size * 0.26, h / 2 - size * 0.26, size * 0.22); g.strokeStyle = color; g.lineWidth = size * 0.07; g.stroke();
      }
      g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
      var y = size * 0.03;
      g.strokeStyle = INK; g.lineWidth = size * 0.24; g.strokeText(text, 0, y + size * 0.085); g.strokeText(text, 0, y);
      g.fillStyle = color === 'gold' ? goldText(g, size) : color; g.fillText(text, 0, y);
      g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w, h * 0.47); g.clip();       // glossy top half
      g.fillStyle = 'rgba(255,255,255,.32)'; g.fillText(text, 0, y); g.restore();
    });
    tcache.set(key, s);
    return s;
  }
  // text painted before the display font arrived is repainted once it has
  if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
    try {
      document.fonts.load("20px 'Bagel Fat One'").then(function (faces) { fatFont = !!(faces && faces.length); tcache.clear(); }, function () {});
    } catch (e) { /* fallback fonts are fine */ }
  }

  /* ------------------------------------------------------------------ *
   * Particles
   * Recipe fields: spr sprite key (array = random pick, frames:1 = animated strip), z layer
   * (0 under, 1 normal, 2 over), a/sp launch angle and spread, v0..v1 speed, up extra
   * upward kick, g gravity, drag, l0..l1 life, s0..s1 size, e end-size factor, al alpha,
   * fi fade-in seconds, fo fade-out fraction, vr spin, rot start-tilt range, pop overshoot in,
   * aim point along velocity, str stretch along velocity, flip flutter, tw twinkle,
   * fl flutter speed, sway sideways swing, j / jw position jitter (px / fraction of width),
   * dl stagger per particle, wind px/s per unit of env.wind, fam cap family (FAM_CAP),
   * add 1 = a soft bloom blended additively (night only).
   * ------------------------------------------------------------------ */
  var R = {
    spark: { spr: 'sparkle', z: 2, v0: 70, v1: 250, g: 260, drag: 2.4, l0: 0.32, l1: 0.6, s0: 0.3, s1: 0.75, e: 0.1, vr: 5 },
    twinkle: { spr: 'sparkle', z: 2, v0: 0, v1: 26, l0: 0.4, l1: 0.8, s0: 0.4, s1: 0.9, e: 0.15, vr: 2, j: 24, dl: 0.05, pop: 1 },
    pop: { spr: 'pow', z: 0, v0: 0, v1: 0, l0: 0.2, l1: 0.2, s0: 0.36, s1: 0.36, e: 2.3, fo: 0.6, rot: TAU },
    boom: { spr: 'pow', z: 0, v0: 0, v1: 0, l0: 0.3, l1: 0.3, s0: 1, s1: 1, e: 2.3, fo: 0.6, rot: TAU, fam: 2 },
    bloom: { spr: 'glows', z: 0, v0: 0, v1: 0, l0: 0.5, l1: 0.5, s0: 3, s1: 3, e: 2.2, al: 0.8, fo: 1, add: 1, fam: 2 },
    trail: { spr: 'ember', z: 0, v0: 0, v1: 18, g: 60, l0: 0.24, l1: 0.38, s0: 0.5, s1: 0.75, e: 0.15, fo: 0.5 },
    trail2: { spr: 'sparkle', z: 2, v0: 0, v1: 34, g: 130, l0: 0.3, l1: 0.55, s0: 0.2, s1: 0.42, e: 0.1, vr: 3, fo: 1, fam: 2 },
    star: { spr: 'star', v0: 150, v1: 380, g: 520, drag: 1.9, l0: 0.65, l1: 1, s0: 0.5, s1: 0.95, e: 0.55, vr: 7, pop: 1 },
    riseStar: { spr: 'star', a: -HALF, sp: 0.9, v0: 45, v1: 85, g: -24, drag: 0.7, l0: 1, l1: 1.35, s0: 0.62, s1: 0.9, rot: 0.6, sway: 26, fl: 5, pop: 1, dl: 0.09, j: 12 },
    fallStar: { spr: 'starOff', a: HALF, sp: 0.5, v0: 20, v1: 50, g: 520, drag: 0.4, l0: 0.9, l1: 1, s0: 0.8, s1: 0.8, vr: 5, pop: 1, fo: 0.4 },
    heart: { spr: 'heart', a: -HALF, sp: 0.9, v0: 45, v1: 85, g: -24, drag: 0.7, l0: 1, l1: 1.35, s0: 0.7, s1: 1, rot: 0.5, sway: 26, fl: 5, pop: 1, dl: 0.09, j: 12 },
    note: { spr: 'note', a: -HALF, sp: 1.1, v0: 55, v1: 100, g: -20, drag: 0.6, l0: 0.9, l1: 1.3, s0: 0.65, s1: 0.85, rot: 0.5, sway: 30, fl: 6, pop: 1, dl: 0.1, j: 10 },
    drop: { spr: 'drop', a: -HALF, sp: 1.5, v0: 110, v1: 300, g: 900, drag: 0.5, l0: 0.4, l1: 0.7, s0: 0.45, s1: 0.85, e: 0.6, aim: 1 },
    drip: { spr: 'drop', a: -HALF, sp: 1.7, v0: 50, v1: 130, g: 800, l0: 0.3, l1: 0.45, s0: 0.4, s1: 0.62, aim: 1, dl: 0.09, j: 6 },
    slice: { spr: 'slice', a: -HALF, sp: 3.3, v0: 150, v1: 440, g: 760, drag: 1.1, l0: 0.75, l1: 1.05, s0: 0.55, s1: 0.85, vr: 9, pop: 1 },
    lemon: { spr: 'lemon', a: HALF, sp: 0.5, v0: 30, v1: 90, g: 1500, l0: 1.2, l1: 1.2, s0: 0.7, s1: 0.82, vr: 9, fi: 0.08 },
    puff: { spr: 'puff', v0: 20, v1: 80, g: -30, drag: 2.6, l0: 0.45, l1: 0.8, s0: 0.35, s1: 0.6, e: 1.7, al: 0.95, fo: 0.5, vr: 1, pop: 1 },
    dust: { spr: 'dust', a: -HALF, sp: 1.6, v0: 90, v1: 260, g: -20, drag: 3.6, l0: 0.45, l1: 0.8, s0: 0.4, s1: 0.7, e: 1.8, al: 0.95, fo: 0.55, vr: 1, j: 8, pop: 1 },
    steam: { spr: 'steam', a: -HALF, sp: 2.4, v0: 60, v1: 150, g: -60, drag: 3, l0: 0.5, l1: 0.75, s0: 0.3, s1: 0.5, e: 1.6, al: 0.95, fo: 0.5, vr: 1, pop: 1 },
    grumble: { spr: 'scrib', a: -HALF, sp: 0.5, v0: 14, v1: 26, drag: 0.5, l0: 1, l1: 1.2, s0: 0.8, s1: 0.95, rot: 0.3, sway: 22, fl: 16, pop: 1, dl: 0.14, j: 10 },
    tag: { spr: 'tag', a: -1.1, sp: 0.5, v0: 150, v1: 190, g: 760, l0: 0.6, l1: 0.7, s0: 0.7, s1: 0.8, vr: 8, pop: 1 },
    clock: { spr: 'clock', a: -HALF, sp: 0.3, v0: 30, v1: 40, drag: 0.8, l0: 1, l1: 1.1, s0: 0.85, s1: 0.85, rot: 0.3, sway: 34, fl: 22, pop: 1 },   // it shakes like an alarm going off
    toss: { spr: 'cup', a: -1.9, sp: 0.4, v0: 150, v1: 190, g: 760, l0: 0.65, l1: 0.75, s0: 0.7, s1: 0.75, vr: 9, pop: 1 },
    leaf: { spr: 'leaf', a: HALF, sp: 0.6, v0: 70, v1: 130, g: 14, drag: 0.25, l0: 3.4, l1: 4.8, s0: 0.85, s1: 1.3, vr: 1.6, sway: 46, fl: 2.2, flip: 1, jw: 1, dl: 0.2, fi: 0.3, fo: 0.25, wind: 40 },
    confetti: { spr: 'conf', v0: 160, v1: 600, up: 160, g: 380, drag: 2.2, l0: 1.7, l1: 2.9, s0: 0.8, s1: 1.3, vr: 8, flip: 1, fl: 11, sway: 30, fo: 0.2, fam: 1 },
    cannon: { spr: 'conf', sp: 0.8, v0: 450, v1: 1500, g: 380, drag: 2.2, l0: 1.9, l1: 3.1, s0: 0.8, s1: 1.35, vr: 8, flip: 1, fl: 11, sway: 30, fo: 0.2, fam: 1 },
    rain: { spr: 'conf', a: HALF, sp: 0.4, v0: 60, v1: 120, g: 20, drag: 0.2, l0: 2.6, l1: 3.6, s0: 0.9, s1: 1.3, vr: 3, flip: 1, fl: 5, sway: 20, jw: 1, dl: 0.06, fi: 0.2, fo: 0.25, wind: 20, fam: 1 },
    coin: { spr: 'coin', frames: 1, a: -HALF, sp: 2.2, v0: 120, v1: 240, g: 1100, drag: 0.3, l0: 0.7, l1: 0.95, s0: 0.8, s1: 0.95, fo: 0.35, rot: 0.6 },
    shell: { spr: 'comet', z: 2, v0: 0, v1: 0, l0: 1, l1: 1, s0: 0.7, s1: 0.7, str: 0.0022, fo: 0.05, force: 1, fam: 2 },
    fw: { spr: 'comet', z: 2, v0: 50, v1: 340, g: 110, drag: 1.7, l0: 0.85, l1: 1.5, s0: 0.5, s1: 0.95, e: 0.4, str: 0.0042, fo: 0.5, fam: 2 },
    fwRing: { spr: 'comet', z: 2, v0: 268, v1: 288, g: 110, drag: 1.7, l0: 0.95, l1: 1.35, s0: 0.7, s1: 0.9, e: 0.4, str: 0.0042, fo: 0.5, fam: 2 },
    fall: { spr: 'glint', z: 2, v0: 20, v1: 130, g: 75, drag: 1.5, l0: 1.3, l1: 2.2, s0: 0.3, s1: 0.6, e: 0.4, tw: 1, fl: 9, vr: 2, fo: 0.5, fam: 3 },
    // regulars and Dex
    flame: { spr: 'flame', a: -HALF, sp: 1.3, v0: 60, v1: 170, g: -140, drag: 1.8, l0: 0.45, l1: 0.8, s0: 0.55, s1: 1, e: 0.15, rot: 0.4, sway: 16, fl: 10, pop: 1, j: 12 },
    shieldPop: { spr: 'shield', v0: 0, v1: 0, g: -40, l0: 1, l1: 1, s0: 1.35, s1: 1.35, e: 1.12, pop: 1, fo: 0.35, force: 1 },
    ghost: { spr: 'ghost', a: -HALF, sp: 0.3, v0: 26, v1: 36, g: -8, drag: 0.4, l0: 1.7, l1: 1.7, s0: 1, s1: 1, e: 0.75, al: 0.85, fi: 0.15, fo: 0.85, sway: 10, fl: 3, rot: 0.3 },
    soft: { spr: 'puff', v0: 10, v1: 45, g: -24, drag: 2, l0: 0.9, l1: 1.4, s0: 0.4, s1: 0.6, e: 1.9, al: 0.6, fo: 0.9, vr: 0.6, j: 14 },
    mote: { spr: 'ember', z: 2, a: -HALF, sp: 1.6, v0: 40, v1: 130, g: -70, drag: 1.3, l0: 0.6, l1: 1.05, s0: 0.7, s1: 1.3, e: 0.2, j: 70, pop: 1 },
    wheel: { spr: 'dust', sp: 0.9, v0: 30, v1: 90, g: -40, drag: 3.2, l0: 0.35, l1: 0.6, s0: 0.16, s1: 0.28, e: 1.8, al: 0.9, fo: 0.6, vr: 1.5, j: 5 },
    // the perfect squeeze and the golden moments (Chapter 2, franchising, the legend)
    juice: { spr: 'drop', a: -HALF, sp: 2.6, v0: 200, v1: 520, g: 1100, drag: 0.4, l0: 0.5, l1: 0.85, s0: 0.6, s1: 1.15, e: 0.6, aim: 1 },
    wedge: { spr: 'slice', a: -HALF, sp: 2.4, v0: 260, v1: 560, g: 900, drag: 0.9, l0: 0.8, l1: 1.15, s0: 0.75, s1: 1.15, vr: 11, pop: 1 },
    goldRain: { spr: 'glint', z: 2, a: HALF, sp: 0.5, v0: 40, v1: 150, g: 50, drag: 0.3, l0: 1.8, l1: 3, s0: 0.45, s1: 1.05, e: 0.6, tw: 1, fl: 9, vr: 2, sway: 18, jw: 1, dl: 0.012, fi: 0.1, fo: 0.35, fam: 3 },
    coinRain: { spr: 'coin', frames: 1, a: HALF, sp: 0.4, v0: 90, v1: 220, g: 420, drag: 0.4, l0: 1.6, l1: 2.6, s0: 0.75, s1: 1.05, jw: 1, dl: 0.035, fi: 0.08, fo: 0.25, rot: 0.8, fam: 3 },
    starRain: { spr: 'star', a: HALF, sp: 0.5, v0: 50, v1: 160, g: 150, drag: 0.5, l0: 1.9, l1: 2.9, s0: 0.4, s1: 0.85, vr: 3, rot: 0.6, sway: 24, fl: 4, jw: 1, dl: 0.025, fi: 0.08, fo: 0.3, pop: 1, fam: 3 }
  };

  /** scale a particle count for reduced motion, for a dense canvas and for how full the pool is */
  function budget(n) {
    if (lowMo) n *= 0.25; else if (n > 6) n *= Q;
    var room = (CAP - live) / CAP;
    if (room < 0.3) n *= room / 0.3;
    return Math.max(room > 0.02 ? 1 : 0, Math.round(n));
  }
  function fresh(force, fam) {
    var p;
    fam = fam | 0;
    if (famN[fam] >= FAM_CAP[fam]) return null;
    if (live < CAP) p = pool[live++];
    else if (force) { p = pool[(steal = (steal + 97) % CAP)]; famN[p.fam]--; }
    else return null;
    if (live > peak) peak = live;
    famN[fam]++; p.fam = fam;
    p.mode = 0; p.vx = p.vy = p.g = p.drag = p.rot = p.vr = p.t = p.delay = 0; p.life = 1;
    p.s0 = p.s1 = 1; p.a = 1; p.fi = 0; p.fo = 0.3; p.layer = 1; p.add = 0;
    p.pop = p.aim = p.flip = p.tw = 0; p.str = 0; p.flut = rnd() * TAU; p.vfl = p.sway = 0;
    p.floor = p.end = p.trail = p.tr = p.ci = 0; p.frames = null; p.fr = p.vf = 0;
    return p;
  }
  /** spawn n particles from a recipe (dl0 = seconds before the first one shows); returns the last one (or null) */
  function emit(rec, n, x, y, ang, pow, spr, dl0) {
    var src = spr || S[rec.spr], V = SS.view, env = SS.env, p = null, i, a, v, s;
    n = budget(n);
    for (i = 0; i < n; i++) {
      if (!(p = fresh(rec.force, rec.fam))) break;
      a = (ang == null ? rec.a || 0 : ang) + (rnd() - 0.5) * (rec.sp == null ? TAU : rec.sp);
      v = (rec.v0 + rnd() * (rec.v1 - rec.v0)) * (pow || 1) * U;
      p.x = x + (rec.j ? (rnd() - 0.5) * rec.j * U : 0) + (rec.jw ? (rnd() - 0.5) * rec.jw * V.w : 0);
      p.y = y + (rec.j ? (rnd() - 0.5) * rec.j * U : 0);
      p.vx = Math.cos(a) * v + (rec.wind && env ? rec.wind * (env.wind || 0) : 0);
      p.vy = Math.sin(a) * v - (rec.up || 0) * U;
      p.g = (rec.g || 0) * U; p.drag = rec.drag || 0;
      p.vr = (rnd() - 0.5) * 2 * (rec.vr || 0);
      p.rot = (rnd() - 0.5) * (rec.rot == null ? (rec.vr ? TAU : 0) : rec.rot);
      p.life = rec.l0 + rnd() * (rec.l1 - rec.l0); p.delay = (dl0 || 0) + (rec.dl || 0) * i;
      s = (rec.s0 + rnd() * (rec.s1 - rec.s0)) * U; p.s0 = s; p.s1 = s * (rec.e == null ? 1 : rec.e);
      p.a = rec.al || 1; p.fi = rec.fi || 0; p.fo = rec.fo || 0.3; p.layer = rec.z == null ? 1 : rec.z; p.add = rec.add | 0;
      p.pop = rec.pop | 0; p.aim = rec.aim | 0; p.flip = rec.flip | 0; p.tw = rec.tw | 0; p.str = rec.str || 0;
      if (rec.fl) p.vfl = rec.fl * (0.6 + rnd() * 0.8);
      p.sway = (rec.sway || 0) * U;
      if (rec.frames) { p.frames = src; p.spr = src[0]; p.fr = rnd() * 8; p.vf = 12 + rnd() * 10; }
      else p.spr = src.length ? src[(rnd() * src.length) | 0] : src;
    }
    return p;
  }
  function kill(i) {
    var p = pool[i], end = p.end, x = p.x, y = p.y, ci = p.ci;
    live--; famN[p.fam]--; pool[i] = pool[live]; pool[live] = p;
    if (end === END_POP) { emit(R.pop, 1, x, y); emit(R.spark, 2, x, y, null, 0.5); }
    else if (end === END_SPLASH) emit(R.drop, 4, x, y, -HALF, 0.6, juice());
    else if (end === END_BOOM) boom(x, y, ci);
    else if (end === END_LAND || end === END_HOME) landed(x, y, end === END_HOME);
  }
  /** the last of a flight is home: a pop, a ring off the readout and a few glints as it settles. A reward's lands bigger, with a clink. */
  function landed(x, y, big) {
    var o = emit(R.pop, 1, x, y);
    if (o && big) { o.s0 *= 1.5; o.s1 *= 1.5; }
    emit(R.twinkle, big ? 6 : 3, x, y);
    if (big || clock - lastRing > 0.12) { lastRing = clock; ring(x, y, 5 * U, (big ? 34 : 22) * U, 0.34, PAL.lemon, big ? 4 : 3); }
    if (big && SS.sfx) SS.sfx('clink');
  }
  /** a droplet in today's flavour colour */
  function juice() {
    var st = SS.state, f = st && st.flavor && SS.DATA ? SS.DATA.byId(SS.DATA.flavors, st.flavor) : null, col = (f && f.color) || PAL.lemon;
    return S.drops[col] || (S.drops[col] = dropSprite(col));
  }

  /** things that burst out of (sx,sy), hang for a beat, then arc into the target, trailing beads, and pop as they land.
   *  size 0 = quick (a sale, a tip); 1 = a reward: a ring gathers in on the source first, and the last one home settles big */
  function fly(sx, sy, target, n, spr, trail, size) {
    var tx = target.x, ty = target.y;
    if (lowMo) { emit(R.twinkle, 4, tx, ty); return; }    // no sweeping motion: just a glint where it lands
    n = clamp(Math.round(n) || 0, 0, 24);
    var dx = tx - sx, dy = ty - sy, dist = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / dist, ny = dx / dist, lead = size && n ? 0.14 : 0, last = null, i, p, a, m, bend;
    if (lead) ring(sx, sy, 46 * U, 7 * U, 0.17, PAL.lemon, 4, 0, 1);
    for (i = 0; i < n; i++) {
      if (!(p = fresh(true, 4))) break;
      a = -HALF + (rnd() - 0.5) * 2.8; m = Math.min(150, 46 + dist * 0.25) * (0.55 + rnd() * 0.9); bend = (rnd() - 0.5) * 0.5 * dist;
      p.mode = 1; p.x = p.x0 = sx; p.y = p.y0 = sy;
      p.x1 = sx + Math.cos(a) * m * 1.5; p.y1 = sy + Math.sin(a) * m * 1.5;
      p.x2 = sx + dx * 0.65 + nx * bend; p.y2 = sy + dy * 0.65 + ny * bend;
      p.x3 = tx + (rnd() - 0.5) * 10; p.y3 = ty + (rnd() - 0.5) * 6;
      p.life = 0.52 + rnd() * 0.2 + dist / 2800; p.delay = lead + i * 0.035;
      p.s0 = U * coinK; p.s1 = 0.62 * U * coinK; p.pop = 1; p.fo = 0.04; p.end = END_POP; p.trail = trail ? 1 : 0;
      if (spr.length) { p.frames = spr; p.spr = spr[0]; p.fr = rnd() * 8; p.vf = 14 + rnd() * 10; }
      else { p.spr = spr; p.vr = 9; }
      last = p;
    }
    if (last) { last.end = size ? END_HOME : END_LAND; last.life += 0.06; }   // the last one out is the last one home
  }

  /* ------------------------------------------------------------------ *
   * Positions
   * ------------------------------------------------------------------ */
  function ready() {
    var V = SS.view;
    if (!(V && V.w > 1 && V.toX && build())) return false;
    U = clamp((V.scale || 1) / 1.15, 0.85, 1.7);
    Q = V.w < 560 || V.w * V.h * (V.dpr || 1) * (V.dpr || 1) > 2.4e6 ? 0.72 : 1;
    return true;
  }
  function cvRect() { fxEl = fxEl || document.getElementById('fx'); return fxEl ? fxEl.getBoundingClientRect() : { left: 0, top: 0 }; }
  /** a customer (or a tip: anything with x and lane); up = fraction of body height above the feet */
  function cust(p, up) {
    var V = SS.view, c = p.c || p, x = num(p.x) ? p.x : num(c.x) ? c.x : W.SERVE_X, lane = num(p.lane) ? p.lane : num(c.lane) ? c.lane : W.QUEUE_LANE;
    P.x = V.toX(x); P.y = V.laneY(lane) - W.CHAR_H * V.laneScale(lane) * up;
    return P;
  }
  /** a spot on the stand: dx world units from its centre, up world units above its base */
  function stand(dx, up) {
    var V = SS.view;
    P.x = V.toX(W.STAND_X + dx); P.y = V.laneY(W.STAND_LANE) - up * V.laneScale(W.STAND_LANE);
    return P;
  }
  /** where the big stamps go: over the stand, kept on screen */
  function stage() {
    var V = SS.view;
    P.x = clamp(V.toX(W.STAND_X), V.w * 0.3, V.w * 0.7); P.y = clamp(V.groundY - 150 * V.scale, V.h * 0.22, V.h * 0.6);
    return P;
  }
  /** resolve a fly-to target: element, {x,y}, or the HUD readout with that id (else top-right corner) */
  function aim(target, id) {
    var V = SS.view, el = null, r, c;
    if (target && target.getBoundingClientRect) el = target;
    else if (target && num(target.x)) { T.x = target.x; T.y = num(target.y) ? target.y : 0; return T; }
    else if (typeof document !== 'undefined') el = document.getElementById(id);
    if (el) {
      r = el.getBoundingClientRect();
      if (r.width > 0) { c = cvRect(); T.x = r.left + r.width / 2 - c.left; T.y = r.top + r.height / 2 - c.top; return T; }
    }
    T.x = V.w - 64; T.y = 36;
    return T;
  }
  /** true when DOM UI sits on top of that canvas point */
  function covered(x, y) {
    var c = cvRect(), el = document.elementFromPoint(x + c.left, y + c.top);
    return !!el && el.id !== 'scene' && el.id !== 'game' && el.id !== 'ui' && el !== document.body && el !== document.documentElement;
  }
  /** where the player is looking when a screen hides the street: the last tap, else the focused control (into P); false if neither */
  function looking() {
    var el = document.activeElement, r, c;
    if (now() - ptr.at < 800) { P.x = ptr.x; P.y = ptr.y; return true; }
    if (el && el !== document.body && el.getBoundingClientRect) { r = el.getBoundingClientRect(); c = cvRect(); P.x = r.left + r.width / 2 - c.left; P.y = r.top + r.height / 2 - c.top; return true; }
    return false;
  }

  /* ------------------------------------------------------------------ *
   * Acts
   * ------------------------------------------------------------------ */
  function act(a) { if (acts.length > 70) acts.shift(); acts.push(a); return a; }
  /** an inked ring spreading from r0 to r1 (rev: closing in, fading up instead of out: the gather before a burst) */
  function ring(x, y, r0, r1, sec, col, lw, delay, rev) { act({ type: 'ring', z: 0, t: -(delay || 0), max: sec, x: x, y: y, r0: r0, r1: r1, col: col, lw: lw || 4, rev: rev | 0 }); }
  /** a full-screen wash of colour; never two at once (the stronger one stays) */
  function flash(col, a, sec, delay) {
    if (lowMo) return;
    for (var i = acts.length - 1; i >= 0 && !delay; i--) if (acts[i].type === 'flash' && acts[i].t >= 0) { if (acts[i].a * (1 - acts[i].t / acts[i].max) >= a) return; acts.splice(i, 1); }
    act({ type: 'flash', z: 0, t: -(delay || 0), max: sec, col: col, a: a });
  }
  function stampSize(k) { var V = SS.view; return Math.round(clamp(Math.min(V.w, V.h * 1.3) * 0.19, 52, 112) * k / 2) * 2; }
  /** o: {color, size, framed, slam, rot, max, delay, hit}  hit: 1 sparkle, 2 heavy dust, 3 light dust */
  function stamp(text, x, y, o) {
    var V = SS.view, spr = textSprite(text, o.size, o.color, o.framed), i;
    for (i = acts.length - 1; i >= 0; i--) if (acts[i].type === 'stamp' && acts[i].text === text) acts.splice(i, 1);
    act({ type: 'stamp', z: 1, t: -(o.delay || 0), max: o.max, text: text, spr: spr, x: x, y: y, fit: Math.min(1, V.w * 0.9 / spr.w),
      slam: o.slam | 0, rot: o.rot || 0, hit: o.hit | 0, hitAt: o.slam ? 0.15 : 0.03 });
  }
  /** keep a text sprite's centre x on screen */
  function fitX(x, spr) { var V = SS.view, hw = spr.w / 2 + 8; return clamp(x, hw, Math.max(hw, V.w - hw)); }
  function impact(a, code) {
    var hw = a.spr.w * a.fit * 0.42, y = a.y + a.spr.h * a.fit * 0.36;
    if (code === 1) { emit(R.star, 10, a.x, a.y, null, 1.6); emit(R.spark, 14, a.x, a.y, null, 2); return; }
    emit(R.dust, code === 2 ? 6 : 4, a.x - hw, y, -HALF - 1.1); emit(R.dust, code === 2 ? 6 : 4, a.x + hw, y, -HALF + 1.1);
    FX.shake(code === 2 ? 6 : 2.5, 0.25);
  }
  function starBurst(x, y, k) {
    emit(R.star, 12 * k, x, y, null, k); emit(R.spark, 10 * k, x, y, null, 1.2 * k); emit(R.pop, 1, x, y);
    ring(x, y, 8, 80 * k, 0.45, PAL.lemon, 5);
  }
  /** confetti cannons from the two bottom corners (dl = seconds before they fire) */
  function cannons(n, dl) {
    var V = SS.view, pw = clamp(V.h / 720, 0.75, 1.35) / U;
    emit(R.cannon, n, -6, V.h + 6, -1.05, pw, null, dl); emit(R.cannon, n, V.w + 6, V.h + 6, -Math.PI + 1.05, pw, null, dl);
    emit(R.spark, 8, 10, V.h - 10, -0.9, 2, null, dl); emit(R.spark, 8, V.w - 10, V.h - 10, -Math.PI + 0.9, 2, null, dl);
  }
  function launch(cols) {
    var V = SS.view, G = 760, v = Math.sqrt(2 * G * V.h * (0.42 + rnd() * 0.36)), p = emit(R.shell, 1, V.w * (0.1 + rnd() * 0.8), V.h + 8, null, 1, S.comet[6]);
    if (!p) return;
    p.vx = (rnd() - 0.5) * 140; p.vy = -v; p.g = G; p.life = v / G * 0.93; p.trail = 2; p.end = END_BOOM;
    p.ci = cols ? cols[(rnd() * cols.length) | 0] : (rnd() * 6) | 0;
  }
  function boom(x, y, ci) {
    var kind = rnd(), c2 = (ci + 1 + ((rnd() * 5) | 0)) % 7;
    emit(R.boom, 1, x, y, null, 1, S.pows[ci]);
    if (dark) emit(R.bloom, 1, x, y, null, 1, S.glows[ci]);
    if (kind < 0.3) { emit(R.fwRing, 30, x, y, null, 1, S.comet[ci]); emit(R.fw, 14, x, y, null, 0.5, S.comet[c2]); }
    else if (kind < 0.6) { emit(R.fw, 24, x, y, null, 1, S.comet[ci]); emit(R.fw, 18, x, y, null, 0.6, S.comet[c2]); }
    else emit(R.fw, 44, x, y, null, 1, S.comet[ci]);
    emit(R.fall, ci === 1 ? 18 : 8, x, y);                // gold bursts leave a willow of glitter drifting down
  }

  /* One full-screen show at a time. A second big moment (the mogul win opening Chapter 2, a legend on top of it) waits its
     turn instead of piling on; o: { sec: how long it holds the stage, hold: real seconds before it may start, clear: wait
     until no card or ceremony is up (#fx sits above them, and the shells should burst over the street) } */
  var showQ = [], showEnd = 0, showCur = null;
  function overlayUp() { return typeof document !== 'undefined' && !!document.querySelector('.fc:not(.is-out), #modal-root > :not(.is-closing)'); }
  function runShow(q) {
    showEnd = clock + q.sec; showCur = q; q.t0 = clock;
    if (ready()) { lowMo = SS.reduced(); q.fn(SS.view); }
  }
  function bigShow(o, fn) {
    var q = { fn: fn, sec: o.sec, at: now() + (o.hold || 0) * 1000, clear: !!o.clear, t0: 0 };
    if (clock >= showEnd && !showQ.length && !o.hold && !(q.clear && overlayUp())) runShow(q);
    else if (showQ.length < 4) showQ.push(q);
  }
  function nextShow() {
    var q = showQ[0];
    if (clock < showEnd || now() < q.at || (q.clear && overlayUp())) return;
    showQ.shift(); runShow(q);
  }
  function showBusy() { return clock < showEnd || showQ.length > 0; }
  function dropShows() { showQ.length = 0; showEnd = 0; showCur = null; stopShow(); }

  /* ------------------------------------------------------------------ *
   * Update
   * ------------------------------------------------------------------ */
  function update(dt, view, env) {
    var i, p, a, k, e, u, d;
    if (dt > 0) clock += dt;
    if (showQ.length) nextShow();
    if (!live && !acts.length && shT <= 0 && !dexRoll) return;
    lowMo = !!(env && env.reduced);
    dark = !!(env && SS.light(env.dayT).night > 0.3);

    if (shT > 0) {
      shT -= dt; shClock += dt;
      if (shT <= 0 || lowMo) { shT = 0; sh.x = sh.y = 0; }
      else {
        k = shMag * Math.pow(shT / shDur, 1.5);
        sh.x = Math.round(k * (Math.sin(shClock * 83) + Math.sin(shClock * 47 + 1.3))) / 2;
        sh.y = Math.round(k * (Math.sin(shClock * 71 + 0.7) + Math.sin(shClock * 53 + 2.1))) / 2;
      }
    }
    if (dt <= 0) { sh.x = sh.y = 0; return; }             // paused: hold everything, but never freeze the scene off-centre
    if (dexRoll) wheelDust(dt);

    for (i = acts.length - 1; i >= 0; i--) {
      a = acts[i]; a.t += dt;
      if (a.t >= a.max) { acts.splice(i, 1); continue; }
      if (a.t < 0) continue;
      if (a.hit && a.t >= a.hitAt) { k = a.hit; a.hit = 0; impact(a, k); }
      if (a.type === 'parade' && (a.next -= dt) <= 0) { a.next = 0.3 + rnd() * 0.15; bandConfetti(); }
      if (a.type === 'show' && (a.next -= dt) <= 0) {
        launch(a.cols);
        a.next = a.t > a.max - 1.3 ? 0.1 + rnd() * 0.1 : 0.24 + rnd() * 0.36;
      }
    }

    // newest first: anything spawned mid-loop lands past the end and waits for the next frame
    for (i = live - 1; i >= 0; i--) {
      p = pool[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.t += dt;
      if (p.mode === 1) {                                 // flight: quick burst out, a hang, then the pull in
        k = p.t / p.life; if (k > 1) k = 1;
        if (k < 0.35) { e = 1 - k / 0.35; e = 0.22 * (1 - e * e * e); } else { e = (k - 0.35) / 0.65; e = 0.22 + 0.78 * e * e * e; }
        u = 1 - e;
        p.x = u * u * u * p.x0 + 3 * u * u * e * p.x1 + 3 * u * e * e * p.x2 + e * e * e * p.x3;
        p.y = u * u * u * p.y0 + 3 * u * u * e * p.y1 + 3 * u * e * e * p.y2 + e * e * e * p.y3;
      } else {
        p.vy += p.g * dt;
        d = 1 - p.drag * dt; if (d < 0) d = 0;
        p.vx *= d; p.vy *= d;
        p.x += (p.sway ? p.vx + Math.sin(p.flut) * p.sway : p.vx) * dt; p.y += p.vy * dt;
        if (p.floor && p.y >= p.floor && p.vy > 0) { p.y = p.floor; kill(i); continue; }
      }
      p.rot += p.vr * dt; p.flut += p.vfl * dt; p.fr += p.vf * dt;
      if (p.trail && (p.tr += dt) > 0.034) { p.tr = 0; if (live < CAP - 120) emit(p.trail === 1 ? R.trail : R.trail2, 1, p.x, p.y); }
      if (p.t >= p.life) kill(i);
    }
  }

  /* ------------------------------------------------------------------ *
   * Draw
   * ------------------------------------------------------------------ */
  function blit(ctx, spr, dpr, x, y, sx, sy, rot, alpha) {
    var c = Math.cos(rot) * dpr, s = Math.sin(rot) * dpr;
    ctx.setTransform(c * sx, s * sx, -s * sy, c * sy, x * dpr, y * dpr);
    ctx.globalAlpha = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
    ctx.drawImage(spr.c, -spr.w / 2, -spr.h / 2, spr.w, spr.h);
  }
  function drawLayer(ctx, dpr, layer) {
    var add = 0, i, p, k, al, r, s, sx, sy, rot, q;
    for (i = 0; i < live; i++) {
      p = pool[i];
      if (p.layer !== layer || p.delay > 0) continue;
      k = p.t / p.life; al = p.a;
      if (p.fi && p.t < p.fi) al *= p.t / p.fi;
      r = (1 - k) / p.fo; if (r < 1) al *= r;
      if (p.tw) al *= 0.55 + 0.45 * Math.sin(p.flut * 3);
      if (al <= 0.01) continue;
      s = p.s0 + (p.s1 - p.s0) * k;
      if (p.pop && p.t < 0.16) { q = p.t / 0.16 - 1; s *= 1 + 2.70158 * q * q * q + 1.70158 * q * q; }
      sx = sy = s; rot = p.rot;
      if (p.aim) rot = Math.atan2(p.vy, p.vx) - HALF;
      else if (p.str) { rot = Math.atan2(p.vy, p.vx); sx = s * (1 + Math.sqrt(p.vx * p.vx + p.vy * p.vy) * p.str); }
      if (p.flip) sy = s * Math.cos(p.flut);
      if (p.add !== add) { add = p.add; ctx.globalCompositeOperation = add ? 'lighter' : 'source-over'; }
      blit(ctx, p.frames ? p.frames[(p.fr | 0) % p.frames.length] : p.spr, dpr, p.x, p.y, sx, sy, rot, al);
    }
    if (add) ctx.globalCompositeOperation = 'source-over';
  }
  /* The phase wipe: a band of juice sweeps across the screen, lemon slices rolling along its leading and trailing edges and
     Squeezy riding the middle of it; the change of screen hides under it. Lemonade into the morning and the day, orange at closing time. */
  var WIPE = 0.62;
  function drawWipe(ctx, a, V) {
    var w = V.w, h = V.h, dpr = V.dpr, r = clamp(Math.max(w, h) / 9, 56, 120), lean = h * 0.2, from = -r - lean - 4, span = w + lean + 2 * r + 8;
    var lead = from + span * SS.ease.outCubic(clamp(a.t / 0.24, 0, 1)), trail = from + span * SS.ease.inOutCubic(clamp((a.t - 0.22) / 0.38, 0, 1));
    var spr = S.sliceBig[a.col], sc = r * 2 / spr.w, gap = r * 1.3, n = Math.ceil(h / gap) + 1, m = Math.min(w, h) * 0.36, e, j, x, y;
    if (trail >= lead) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
    ctx.fillStyle = a.col ? ART.tint(ORANGE, 0.25) : PAL.lemon;
    ctx.beginPath();
    if (a.dir > 0) { ctx.moveTo(trail + lean, 0); ctx.lineTo(lead + lean, 0); ctx.lineTo(lead, h); ctx.lineTo(trail, h); }
    else { ctx.moveTo(w - trail - lean, 0); ctx.lineTo(w - lead - lean, 0); ctx.lineTo(w - lead, h); ctx.lineTo(w - trail, h); }
    ctx.closePath(); ctx.fill();
    for (e = 0; e < 2; e++) for (j = 0; j < n; j++) {
      y = (j + (e ? 0.3 : -0.2)) * gap; x = (e ? trail : lead) + lean * (1 - y / h);
      if (x < -r || x > w + r) continue;
      blit(ctx, spr, dpr, a.dir > 0 ? x : w - x, y, sc, sc, a.dir * x / r + j * 1.7, 1);
    }
    // the mascot pops up in the middle of the band while it has room for him, and leans into the sweep
    e = clamp((lead - trail - lean - m) / (m * 0.6), 0, 1);
    if (e > 0 && SS.Mascot && SS.Mascot.draw) {
      x = clamp((lead + trail + lean) / 2, m * 0.6, w - m * 0.6);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
      SS.Mascot.draw(ctx, a.dir > 0 ? x : w - x, h * 0.46, m * (0.6 + 0.4 * SS.ease.outBack(e)), { rot: a.dir * (0.5 - a.t / WIPE) * 0.5 });
    }
  }
  function drawAct(ctx, a, V) {
    var dpr = V.dpr, t = a.t, k = t / a.max, s, sx, sy, al, y, rot, q, out;
    switch (a.type) {
      case 'flash':
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = a.a * (1 - k) * (1 - k);
        ctx.fillStyle = a.col; ctx.fillRect(0, 0, V.w, V.h);
        break;
      case 'veil':                                        // reduced motion's phase change: the new screen fades up from pale lemon
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 0.85 * (1 - k) * (1 - k);
        ctx.fillStyle = PAL.lemonPale; ctx.fillRect(0, 0, V.w, V.h);
        break;
      case 'ring':                                        // a sticker ring: ink under the colour, so it reads on any sky
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = a.rev ? Math.min(1, k * 2.5) : 1 - k * k;
        q = a.lw * (a.rev ? 0.5 + 0.5 * k : 1 - k) + 0.8;
        ctx.beginPath(); ctx.arc(a.x, a.y, Math.max(0.5, a.r0 + (a.r1 - a.r0) * (a.rev ? SS.ease.inCubic(k) : SS.ease.outCubic(k))), 0, TAU);
        ctx.strokeStyle = INK; ctx.lineWidth = q + 3; ctx.stroke(); ctx.strokeStyle = a.col; ctx.lineWidth = q; ctx.stroke();
        break;
      case 'sun':
        s = a.size / S.rays.w * (t < 0.3 ? SS.ease.outBack(t / 0.3) : 1 + (t - 0.3) * 0.12);
        blit(ctx, S.rays, dpr, a.x, a.y, s, s, t * 0.8, Math.min(1, (a.max - t) / 0.45) * 0.92);
        break;
      case 'shine':
        q = a.x0 + (a.x1 - a.x0) * SS.ease.inOutCubic(k); al = Math.sin(Math.PI * k) * 0.85; s = a.h / S.streak.h;
        ctx.globalCompositeOperation = 'lighter';
        blit(ctx, S.streak, dpr, q, a.y, s * 1.3, s * 1.3, 0.34, al);
        blit(ctx, S.streak, dpr, q - a.h * 0.2, a.y, s * 0.55, s * 1.2, 0.34, al * 0.6);
        ctx.globalCompositeOperation = 'source-over';
        break;
      case 'text':
        al = Math.min(1, (a.max - t) / 0.28); s = 1;
        if (lowMo) al *= Math.min(1, t / 0.1); else if (t < 0.2) s = SS.ease.outBack(t / 0.2);
        blit(ctx, a.spr, dpr, a.x, a.y - a.rise * (lowMo ? 0.3 : 1) * SS.ease.outCubic(k), s, s, lowMo ? 0 : a.tilt, al);
        break;
      case 'stamp':
        out = (a.max - t) / 0.28; al = out < 1 ? out : 1; sx = sy = a.fit; y = a.y; rot = a.rot;
        if (lowMo) al *= Math.min(1, t / 0.1);
        else if (a.slam) {                                // drops in big, lands with a squash
          if (t < 0.15) { q = t / 0.15; sx = sy = a.fit * (2.6 - 1.6 * q * q * q); al *= Math.min(1, t / 0.07); }
          else { q = Math.sin((t - 0.15) * 30) * Math.exp(-(t - 0.15) * 10) * 0.13; sx *= 1 + q; sy *= 1 - q; }
          if (out < 1) y += (1 - out) * 10;
        } else {                                          // pops out with an overshoot, swells as it fades
          if (t < 0.26) sx = sy = a.fit * SS.ease.outBack(t / 0.26); else rot += Math.sin((t - 0.26) * 9) * 0.03;
          if (out < 1) { q = 1 + (1 - out) * (1 - out) * 0.22; sx *= q; sy *= q; }
        }
        blit(ctx, a.spr, dpr, a.x, y, sx, sy, rot, al);
        break;
      case 'wipe': drawWipe(ctx, a, V); break;
      case 'wave':                                        // a megaphone's sound wave: two arcs rippling out along the street
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = (1 - k) * Math.min(1, t / 0.08);
        q = a.r0 + (a.r1 - a.r0) * k; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(a.x, a.y, q, -0.42, 0.42);
        ctx.moveTo(a.x - q * Math.cos(0.42), a.y - q * Math.sin(0.42)); ctx.arc(a.x, a.y, q, Math.PI + 0.42, Math.PI - 0.42, true);
        ctx.strokeStyle = INK; ctx.lineWidth = a.lw + 4; ctx.stroke(); ctx.strokeStyle = a.col; ctx.lineWidth = a.lw; ctx.stroke();
        break;
    }
  }
  function drawActs(ctx, V, z) {
    for (var i = 0; i < acts.length; i++) if (acts[i].z === z && acts[i].t >= 0) drawAct(ctx, acts[i], V);
  }

  function draw(ctx, view) {
    if (!S || (!live && !acts.length)) return;
    var dpr = view.dpr || 1;
    drawActs(ctx, view, 0);
    if (live) { drawLayer(ctx, dpr, 0); drawLayer(ctx, dpr, 1); drawLayer(ctx, dpr, 2); }
    drawActs(ctx, view, 1);
    drawActs(ctx, view, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ *
   * The Golden Bell Parade and the special rings (core.js ITEMS AND BELL contract). Wired below with the rest of the bus.
   * ------------------------------------------------------------------ */
  /** confetti thrown up off the band's banner while it marches (the 'parade' act calls this every ~0.35 s) */
  function bandConfetti() {
    var A = SS.Actors, b = A && A.bandPos ? A.bandPos() : null;
    if (!b || lowMo) return;
    emit(R.confetti, 4, b.x + (rnd() - 0.5) * 140 * U, b.top - 6, -HALF, 0.5);
  }
  /** everyone on the street, as screen points a little over their heads */
  function streetPeople(fn) {
    var td = SS.state && SS.state.today, list = td && td.customers, V = SS.view, i, c, q;
    for (i = 0; list && i < list.length; i++) {
      c = list[i]; q = cust(c, 1.15);
      if (q.x > -20 && q.x < V.w + 20) fn(c, q.x, q.y);
    }
  }

  /* ------------------------------------------------------------------ *
   * Public API
   * ------------------------------------------------------------------ */
  var FX = (SS.FX = {
    update: update,
    draw: draw,
    shake: function (mag, sec) {
      if (SS.reduced && SS.reduced()) return;
      mag = clamp(+mag || 0, 0, 24); sec = clamp(+sec || 0.3, 0.05, 2);
      if (mag >= (shT > 0 ? shMag * Math.pow(shT / shDur, 1.5) : 0)) { shMag = mag; shDur = shT = sec; }
    },
    shakeOffset: function () {
      if (shT <= 0 || (SS.env ? SS.env.reduced : SS.reduced())) sh.x = sh.y = 0;
      return sh;
    },
    floatText: function (text, sx, sy, o) {
      if (!ready() || text == null) return;
      o = o || {};
      var V = SS.view, size = Math.round(clamp(+o.size || 26, 12, 96)), spr = textSprite(String(text), size, o.color || PAL.lemon), hw = spr.w / 2 + 4;
      act({ type: 'text', z: 1, t: 0, max: 1.05, spr: spr, x: clamp((+sx || 0) + (rnd() - 0.5) * size, hw, Math.max(hw, V.w - hw)), y: Math.max(+sy || 0, spr.h / 2 + size * 1.7), rise: size * 1.7, tilt: (rnd() - 0.5) * 0.16 });
    },
    confetti: function (o) {
      if (!ready()) return;
      o = o || {};
      var V = SS.view, x = num(o.x) ? o.x : V.w / 2, y = num(o.y) ? o.y : V.h * 0.3;
      emit(R.confetti, num(o.count) ? o.count : 80, x, y);
      emit(R.spark, 8, x, y, null, 1.4);
    },
    burst: function (kind, sx, sy, o) {
      if (!ready()) return;
      o = o || {};
      var rec = (Object.prototype.hasOwnProperty.call(R, kind) && R[kind]) || R.spark;
      emit(rec, num(o.count) ? o.count : 8, +sx || 0, +sy || 0, num(o.angle) ? o.angle : null, num(o.power) ? o.power : 1, rec.spr === 'drop' ? juice() : null);
    },
    coinsTo: function (sx, sy, target, count) {
      if (!ready()) return;
      count = count == null ? 6 : count;
      fly(+sx || 0, +sy || 0, aim(target, 'hud-cash'), count, S.coin, true, count >= 6 ? 1 : 0);   // a handful is a reward (a goal, a gift): it builds and settles
    },
    _: { sprites: function () { build(); return S; }, live: function () { return live; }, peak: function () { var v = peak; peak = live; return v; }, acts: function () { return acts.length; },
      fam: function () { return famN.slice(); }, queue: function () { return showQ.length; }, cap: CAP }
  });

  /* ------------------------------------------------------------------ *
   * Bus wiring. Payloads may be empty (debug emits), so every field is optional.
   * ------------------------------------------------------------------ */
  function on(evt, fn) {
    if (!SS.on) return;
    SS.on(evt, function (p) { if (!ready()) return; lowMo = SS.reduced(); fn(p || {}, SS.view); });
  }

  on('sale', function (p, V) {
    var q = cust(p, 0.62), x = q.x, y = q.y, qty = num(p.qty) ? p.qty : 1, total = num(p.price) ? p.price * qty : NaN, sweet = !!rung.chime, gold = !!rung.golden;
    coinK = sweet || gold ? 1.35 : 1;
    fly(x, y, aim(null, 'hud-cash'), clamp(Math.round(2 + qty * 2 + (total || 0) * 0.5), 3, 14) + (sweet || gold ? 3 : 0), S.coin, true, 0);
    coinK = 1;                                            // no sparks of its own here: the buyer already twinkles (actors.js)
    if (total === total) FX.floatText('+' + SS.fmtMoney(total), x, y - W.CHAR_H * V.scale * 0.5, { size: 23 + Math.min(qty, 4) * 3 + (sweet || gold ? 5 : 0), color: gold ? ART.tint(PAL.lemon, 0.35) : undefined });
    if (sweet) { emit(R.note, 3, x, y - W.CHAR_H * V.scale * 0.5); emit(R.twinkle, 5, x, y - W.CHAR_H * V.scale * 0.45); }   // the Sweet ring: sparkly notes over the buyer
    if (gold) { FX.floatText('x2', x + 40 * U, y - W.CHAR_H * V.scale * 0.85, { size: 32 }); emit(R.twinkle, 6, x, y, null, 1, S.glint); }
  });
  on('tip:drop', function (p) {
    var q = cust(p.tip || {}, 0.08);
    emit(R.twinkle, 5, q.x, q.y); ring(q.x, q.y, 3, 22, 0.4, PAL.lemon, 3);
  });
  on('tip:collect', function (p) {
    var tip = p.tip || {}, q = cust(tip, 0.1), x = q.x, y = q.y;
    emit(R.spark, p.auto ? 5 : 11, x, y); emit(R.pop, 1, x, y);
    fly(x, y, aim(null, 'hud-cash'), 1, S.coin, true, 0);
    if (num(tip.amount)) FX.floatText('+' + SS.fmtMoney(tip.amount) + ' tip', x, y - 22, { size: 19, color: PAL.lemonPale });
  });
  on('review', function (p) {
    var mood = num(p.mood) ? p.mood : 1, q = cust(p, 1.06), x = q.x, y = q.y, rep = typeof document !== 'undefined' && document.getElementById('hud-rep');
    if (rep && !(rep.getBoundingClientRect().width > 0)) rep = null;
    // actors.js draws each mood on the customer (twinkles, a shudder, a cross vein): effects only add what leaves them
    if (mood > 0.7) {
      emit(R.heart, 3, x, y);
      if (rep) fly(x, y, aim(rep), 1, S.star, false, 0);                    // one star for the rating
    } else if (mood < -0.25) {
      emit(R.grumble, mood < -0.7 ? 2 : 1, x, y - 6);
      if (mood < -0.7 && rep && !lowMo) { q = aim(rep); emit(R.fallStar, 1, q.x, q.y + 6 * U); }   // and one knocked off it
    }
  });
  on('brew:start', function (p, V) {
    var q = stand(PITCHER_DX, COUNTER_UP), x = q.x, y = q.y, ls = V.laneScale(W.STAND_LANE), n = budget(4), i, o;
    for (i = 0; i < n; i++) {
      o = emit(R.lemon, 1, x + (rnd() - 0.5) * 30 * ls, y - (130 + rnd() * 70) * ls);
      if (o) { o.delay = i * 0.13; o.floor = y - 6 * ls; o.end = END_SPLASH; }
    }
  });
  on('brew:tap', function () {
    var q = stand(PITCHER_DX, COUNTER_UP + 8);
    emit(R.drop, 7, q.x, q.y, -HALF, 0.8, juice()); emit(R.spark, 3, q.x, q.y);
    FX.shake(3, 0.14);
  });
  on('brew:done', function (p, V) {
    var q = stand(PITCHER_DX, COUNTER_UP + 10), x = q.x, y = q.y;
    emit(R.slice, 8, x, y); emit(R.drop, 16, x, y, -HALF, 1.1, juice()); emit(R.spark, 8, x, y, null, 1.3); emit(R.pop, 1, x, y);
    ring(x, y, 10, 96 * V.scale, 0.5, PAL.lemon, 6);
  });
  on('pour', function () {
    var q = stand(counterX('cx', CUP_DX), COUNTER_UP + 4);
    emit(R.drip, 6, q.x, q.y, null, 1, juice());
  });
  on('soldout', function (p, V) {
    var q = stand(0, 60);
    stamp('SOLD OUT', clamp(q.x, V.w * 0.3, V.w * 0.7), q.y, { color: PAL.coral, size: stampSize(0.56), framed: true, slam: 1, rot: -0.12, max: 1.25, hit: lowMo ? 0 : 2 });
  });
  /** where the stand's own layout puts something on the counter (actors.js layout(): it mirrors when flipped and moves with the pitcher's size) */
  function counterX(k, def) { var L = SS.Actors && SS.Actors.counter ? SS.Actors.counter() : null; return L && L[k] != null ? L[k] : def; }
  function bellAt() { return stand(counterX('bell', BELL_DX), COUNTER_UP + 10); }
  on('bell', function (p, V) {
    var q = bellAt(), x = q.x, y = q.y, i;
    for (i = 0; i < (lowMo ? 1 : 3); i++) ring(x, y, 6, (70 + i * 26) * V.scale, 0.6, i === 1 ? PAL.paper : PAL.lemon, 5, i * 0.11);
    emit(R.note, 4, x, y - 8);
  });
  on('customer:quit', function (p) {
    var q = cust(p, 1.05);
    emit(R.steam, 3, q.x, q.y);                           // one huff as they turn to go (they keep fuming on their own)
  });
  on('customer:balk', function (p) {                      // walked on: too dear (a price tag), the line too long (a clock), nothing left (an empty cup)
    var q = cust(p, 1.1);
    emit(p.reason === 'wait' ? R.clock : p.reason === 'soldout' ? R.toss : R.tag, 1, q.x + 8, q.y);
  });
  on('milestone', function (p, V) {
    if (SS.state && SS.state.phase === 'results') return; // #fx sits above the UI: confetti would bury the results card (its banner still shows)
    var md = SS.DATA && SS.DATA.byId(SS.DATA.milestones, p.id);
    if (md && (md.starter || md.final || md.legend)) return;   // a starter goal is a quick reward (ui.js flies its coins from the banner); the mogul and the legend bring their own shows
    if (clock - lastCheer < 0.05) return;                 // several goals at once share one cheer
    lastCheer = clock;
    if (showBusy() || clock - lastVolley < 1.8) { starBurst(V.w / 2, Math.min(V.h * 0.24, 190), 0.8); return; }   // a show or the last volley is still in the air: a small cheer under the banner
    lastVolley = clock;
    if (lowMo) { emit(R.rain, 80, V.w / 2, -12); return; }
    emit(R.twinkle, 5, 16, V.h - 18); emit(R.twinkle, 5, V.w - 16, V.h - 18);   // a glint in each corner, then the cannons go
    cannons(72, 0.12);
    flash(PAL.lemon, 0.3, 0.45, 0.1);
    FX.shake(3, 0.2);
  });
  on('win', function () {
    bigShow({ sec: 5 }, function (V) {
      if (lowMo) { emit(R.rain, 110, V.w / 2, -12); emit(R.twinkle, 30, V.w / 2, V.h * 0.3); return; }
      fireworks(6.2);
      flash(PAL.lemon, 0.26, 0.5);
    });
  });
  function bought(p, V) {
    var q = stand(0, 80), x = q.x, y = q.y;
    if (covered(x, y)) {                                  // the shop is in the way: celebrate where the player is looking
      if (looking()) { x = P.x; y = P.y; }
      starBurst(x, y, 0.75);
      return;
    }
    starBurst(x, y, 1);
    if (!lowMo) act({ type: 'shine', z: 1, t: 0, max: 0.55, x0: V.toX(W.STAND_X - 120), x1: V.toX(W.STAND_X + 120), y: y, h: 200 * V.laneScale(W.STAND_LANE) });
  }
  on('upgrade:buy', bought); on('flavor:buy', bought); on('location:unlock', bought); on('custom:buy', bought); on('truck:buy', bought);
  on('day:start', function (p, V) {
    var q = stage(), x = q.x, y = q.y, d = lowMo ? 0 : 0.3;                 // let the phase wipe cross first
    if (!lowMo) act({ type: 'sun', z: 0, t: -d, max: 1.05, x: x, y: y, size: Math.min(V.w, V.h) * 0.95 });
    stamp('OPEN!', x, y, { color: PAL.lemon, size: stampSize(1), max: 1.05, delay: d, rot: -0.05, hit: lowMo ? 0 : 1 });
  });
  on('weather:change', function (p) {
    if (p.type !== 'storm' || lowMo) return;
    flash(PAL.paper, 0.6, 0.14); flash(PAL.paper, 0.45, 0.4, 0.16);        // lightning flickers twice
    FX.shake(7, 0.7);
  });
  on('phase', function (p) {
    var i;
    // the results card opens at once and #fx draws above it: the day's stamps, coins and floaters go with the day (the wipe hides the cut)
    if (p.to === 'results') {
      acts.length = 0; live = 0;
      for (i = 0; i < famN.length; i++) famN[i] = 0;
      // a show that began as the stand closed (the mogul's fireworks are paid at closing) starts again once the wipe has crossed
      if (showCur && clock < showEnd && clock - showCur.t0 < 1) { showCur.at = now() + 650; showQ.unshift(showCur); }
      showEnd = 0; showCur = null;
    }
    if (p.to === 'title') dropShows();
    if (!seenPhase || p.from === null) { seenPhase = true; return; }     // boot: nothing to cover yet
    for (i = acts.length - 1; i >= 0; i--) if (acts[i].type === 'wipe' || acts[i].type === 'veil') acts.splice(i, 1);
    if (lowMo) act({ type: 'veil', z: 2, t: 0, max: 0.32 });
    else act({ type: 'wipe', z: 2, t: 0, max: WIPE, dir: p.to === 'title' ? -1 : 1, col: p.to === 'results' ? 1 : 0 });   // forward through the day; back to the title the other way
  });
  // the Golden Bell Parade: a stamp and confetti off the banner while the band marches, a cheer for each group served
  on('parade:ready', function (p, V) {                     // the bell turns gold: a glint and a gold ring off it
    var q = bellAt();
    emit(R.twinkle, 7, q.x, q.y, null, 1.3, S.glint); ring(q.x, q.y, 6, 58 * V.scale, 0.6, PAL.gold, 5);
  });
  on('parade:missed', function () { var q = bellAt(); emit(R.soft, 3, q.x, q.y); });   // the gold fades off it in a pale puff
  on('parade:start', function (p, V) {
    var q = stage(), i;
    stamp('PARADE!', q.x, q.y, { color: PAL.lemon, size: stampSize(0.62), framed: true, slam: 1, rot: -0.08, max: 1.5, hit: 1 });
    if (!showBusy()) flash(PAL.lemon, 0.22, 0.45);
    for (i = acts.length - 1; i >= 0; i--) if (acts[i].type === 'parade') acts.splice(i, 1);
    if (!lowMo) act({ type: 'parade', z: 0, t: 0, max: (num(p.len) ? p.len : 14) + 14, next: 0.5 });
  });
  on('parade:group', function (p) {
    var q = cust(p, 1.1);
    emit(R.twinkle, 8, q.x, q.y); emit(R.note, 3, q.x, q.y);
  });
  on('parade:serve', function (p) {
    var q = cust(p, 1.15), x = q.x, y = q.y;
    emit(R.confetti, lowMo ? 8 : 30, x, y, -HALF, 0.75); emit(R.star, 6, x, y); emit(R.heart, 3, x, y - 10);
    FX.floatText('Hooray!', x, y - 40 * U, { size: 26, color: PAL.lemonPale });
  });
  on('parade:end', function (p, V) {
    for (var i = acts.length - 1; i >= 0; i--) if (acts[i].type === 'parade') acts[i].max = Math.min(acts[i].max, acts[i].t + 3);   // the band is on its way out
    if (num(p.served) && p.served > 0 && SS.state && SS.state.phase === 'day') emit(R.goldRain, lowMo ? 20 : 50, V.w / 2, -12);
  });
  // the special rings: each one's own look, on top of the bell's usual rings
  var BOW = [PAL.coral, ORANGE, PAL.lemon, PAL.leaf, PAL.sky, PAL.grape];
  on('ring:special', function (p, V) {
    var id = p.id, q = bellAt(), x = q.x, y = q.y, i, sp = stage();
    if (num(p.len) && p.len > 0) rung[id] = true;
    if (id === 'megaphone') {                             // sound waves rippling down the street, and everyone looks round
      for (i = 0; i < (lowMo ? 2 : 6); i++) act({ type: 'wave', z: 0, t: -i * 0.2, max: 1.4, x: x, y: y - 14 * U, r0: 24, r1: Math.max(V.w, 700) * 0.85, col: i & 1 ? PAL.paper : PAL.lemon, lw: 6 });
      streetPeople(function (c, cx, cy) { if (c.state === 'walk') emit(R.note, 1, cx, cy); });
    } else if (id === 'chime') {
      emit(R.note, 8, x, y - 10, null, 1.3); emit(R.twinkle, 12, x, y - 10);
      ring(x, y, 6, 90 * V.scale, 0.7, PINK, 5); ring(x, y, 6, 120 * V.scale, 0.8, PAL.paper, 4, 0.12);
    } else if (id === 'rainbow') {                         // sky.js draws the rainbow itself; the bell sends up its colours, one ring each
      for (i = 0; i < (lowMo ? 2 : BOW.length); i++) ring(x, y, 6, (64 + i * 14) * V.scale, 0.75, BOW[i], 5, i * 0.07);
      emit(R.twinkle, 14, x, y - 10, null, 1.4);
      if (!showBusy()) flash(PAL.paper, 0.16, 0.5);
    } else if (id === 'friend') {                          // hearts from the bell, and over every regular in sight
      emit(R.heart, 10, x, y - 10, null, 1.4);
      streetPeople(function (c, cx, cy) { if (c.regularId) emit(R.heart, 3, cx, cy); });
    } else if (id === 'golden') {
      if (!showBusy()) flash(PAL.lemon, 0.3, 0.5);
      emit(R.goldRain, lowMo ? 24 : 60, q.x, -12);
      stamp('x2', sp.x, sp.y, { color: PAL.lemon, size: stampSize(0.9), framed: true, slam: 1, rot: -0.1, max: 1.3, hit: 1 });
    }
  });
  if (SS.on) SS.on('ring:end', function (p) { if (p) rung[p.id] = false; });
  if (SS.on) SS.on('phase', function () { rung = {}; });
  // #fx sits above the pause card and every modal, and holds its last frame while paused: hide it until the game runs again
  if (SS.on) SS.on('pause', function (p) {
    fxEl = fxEl || (typeof document !== 'undefined' && document.getElementById('fx'));
    if (fxEl) fxEl.style.visibility = p && p.paused ? 'hidden' : '';
  });
  on('cash', function (p) {
    if (!(p.delta < 0)) return;
    var q = aim(null, 'hud-cash');
    emit(R.coin, clamp(1 + -p.delta / 4, 2, 8), q.x, q.y);
  });

  /* Regulars and Dex the Dealer -------------------------------------- */
  var tinted = {}, lastBoost = -1e9, boostN = 0, D = { x: 0, y: 0 };
  var dexRoll = false, dexX = NaN, dexDust = 0;           // his trunk is on the move: dust from the wheel on the ground
  function dexAt() { var d = SS.Actors && SS.Actors.dealerPos ? SS.Actors.dealerPos() : null; return d && num(d.x) && num(d.y) && num(d.tx) ? d : null; }
  function modalUp() { return typeof document !== 'undefined' && !!document.querySelector('#modal-root > *'); }
  function wheelDust(dt) {
    var d = dexAt(), s, mv, x, y;
    if (!d) { dexRoll = false; return; }
    mv = d.tx - dexX; dexX = d.tx;
    if (!(Math.abs(mv) > 0.25) || (dexDust -= dt) > 0) return;
    dexDust = 0.06 + rnd() * 0.05;
    s = num(d.h) ? d.h / 120 : 1; x = d.tx - 21 * s; y = d.y - 2 * s;
    if (covered(x, y) || covered(x + (mv < 0 ? 34 : -34), y - 12)) return;   // drawn over the UI: never where a sheet hides him, nor drifting onto it
    emit(R.wheel, rnd() < 0.4 ? 2 : 1, x, y, -HALF + (mv < 0 ? 0.75 : -0.75), clamp(Math.abs(mv) / dt / 240, 0.4, 1.4));
  }
  /** a boost's own colour, as a burst and a bead (painted once per colour) */
  function boostTint(id) {
    var b = SS.DATA && SS.DATA.boosts && SS.DATA.byId(SS.DATA.boosts, id), c = b && /^#[0-9a-f]{6}$/i.test(b.color) ? b.color.toLowerCase() : PAL.lemon;
    return tinted[c] || (tinted[c] = { hex: c, pow: powSprite(c), bead: dotSprite(ART.tint(c, 0.45), ART.shade(c, 0.25)) });
  }
  /** the customer behind a regulars event: p.c, else whoever on screen is that regular */
  function regCust(p) {
    var r = p.regular, st = SS.state, l = st && st.today && st.today.customers, i;
    if (p.c) return p.c;
    if (r && r.id && l) for (i = 0; i < l.length; i++) if (l[i] && l[i].regularId === r.id) return l[i];
    return p;
  }
  /** a heart that holds for a beat, then cracks in two and the halves tumble away */
  function heartBreak(x, y) {
    var k, p;
    emit(R.pop, 1, x, y, null, 1, S.pows[5]);
    if ((p = fresh(true))) { p.spr = S.heart; p.x = x; p.y = y; p.life = 0.16; p.s0 = p.s1 = 1.3 * U; p.pop = 1; p.fo = 0.01; }
    for (k = -1; k <= 1; k += 2) {
      if (!(p = fresh(true))) return;
      p.spr = k < 0 ? S.heartL : S.heartR; p.x = x + k * 5 * U; p.y = y;
      p.vx = k * (60 + rnd() * 30) * U; p.vy = -(120 + rnd() * 40) * U; p.g = 640 * U; p.drag = 0.4;
      p.vr = k * (2.5 + rnd()); p.life = 0.95; p.s0 = p.s1 = 1.3 * U; p.fo = 0.4; p.delay = 0.15;
    }
  }
  on('regular:new', function (p) {
    var q = cust(regCust(p), 1.02), x = q.x, y = q.y;
    emit(R.heart, 7, x, y); emit(R.twinkle, 6, x, y); emit(R.pop, 1, x, y, null, 1, S.pows[5]);
    ring(x, y, 6, 64 * U, 0.5, PAL.berry, 4);
    FX.floatText('New regular!', x, y - 34 * U, { color: PINK, size: 24 });
  });
  on('regular:visit', function (p) {                       // a familiar face walks in: one small heart over them
    var c = regCust(p), q;
    if (c === p) return;
    q = cust(c, 1.08);
    if (q.x > 0 && q.x < SS.view.w) emit(R.heart, 1, q.x, q.y);
  });
  on('regular:streak', function (p) {
    var q = cust(regCust(p), 1.02), x = q.x, y = q.y, r = p.regular || {}, spr, size;
    var n = num(p.streak) ? p.streak : num(r.streak) ? r.streak : 0, m = num(p.mult) ? p.mult : SS.loyaltyMult(n);
    var big = n === 5 || n === 10 || n === 20, huge = big && n >= 10;
    emit(R.flame, big ? 16 : 8, x, y); emit(R.spark, big ? 8 : 4, x, y);
    // a 10 or a 20 gets its own stamp, so the floater only carries the multiplier (two lines of text never share a spot)
    FX.floatText(huge ? SS.fmtMult(m) : n ? 'Streak ' + n + '! ' + SS.fmtMult(m) : 'Streak up!', x, y - 34 * U, { size: huge ? 32 : big ? 28 : 24 });
    if (!big) return;
    starBurst(x, y, huge ? 1.25 : 0.9);
    ring(x, y, 10, (huge ? 130 : 90) * U, 0.6, ORANGE, 6, 0.08);
    if (huge) {
      emit(R.confetti, n >= 20 ? 110 : 60, x, y - 10 * U);
      size = stampSize(0.42); spr = textSprite(n + ' IN A ROW!', size, ORANGE, true);
      stamp(n + ' IN A ROW!', fitX(x, spr), Math.max(spr.h, y - 34 * U - 84 - spr.h * 0.5), { color: ORANGE, size: size, framed: true, rot: -0.06, max: 1.4, delay: 0.25, hit: lowMo ? 0 : 1 });
    }
    if (n >= 20 && !showBusy()) { flash(PAL.lemon, 0.22, 0.45); FX.shake(4, 0.25); }
  });
  on('regular:broken', function (p) {
    var q = cust(regCust(p), 1.02), x = q.x, y = q.y;
    if (p.shielded) {                                     // the Streak Shield took the hit
      emit(R.shieldPop, 1, x, y - 8 * U); emit(R.boom, 1, x, y, null, 1, S.pows[3]);
      ring(x, y, 8, 74 * U, 0.5, PAL.sky, 6); ring(x, y, 8, 52 * U, 0.4, PAL.paper, 3, 0.08);
      emit(R.twinkle, 8, x, y);
      FX.floatText('Shield saved it!', x, y - 40 * U, { color: ICE, size: 24 });
    } else {
      heartBreak(x, y); emit(R.puff, 4, x, y);
      FX.floatText('Streak lost', x, y - 34 * U, { color: PAL.inkFaint, size: 22 });
    }
  });
  on('regular:lost', function (p) {
    var q = cust(regCust(p), 1.02);
    emit(R.soft, 6, q.x, q.y); emit(R.ghost, 1, q.x, q.y - 6 * U);
  });
  on('loyalty', function (p, V) {
    var q = cust(p, 0.95), x = q.x, y = q.y, amt = num(p.amount) ? p.amount : 0;
    fly(x, y, aim(null, 'hud-cash'), clamp(Math.round(2 + amt * 3), 2, 7), S.rose, true, 0);
    emit(R.twinkle, 3, x, y);
    if (amt > 0) FX.floatText('+' + SS.fmtMoney(amt) + ' loyalty', x, y - W.CHAR_H * V.scale * 0.6, { size: 18, color: PEACH });
  });
  on('dealer:buy', function (p, V) {
    var d = SS.Actors && SS.Actors.dealerPos ? SS.Actors.dealerPos() : null, size = stampSize(0.5), x, y, tx, ty, q, spr;
    if (d && num(d.x) && num(d.y)) { x = d.x; y = d.y - (num(d.h) ? d.h : 120 * V.scale) * 0.6; tx = num(d.tx) ? d.tx : x; ty = num(d.ty) ? d.ty : y; }
    else { q = stage(); x = tx = q.x; y = ty = q.y; }
    if (covered(x, y)) {                                  // his screen is open on top of him: a small burst where the player tapped (the card stamps itself)
      if (looking()) { tx = P.x; ty = P.y; }
      emit(R.twinkle, 10, tx, ty); emit(R.pop, 1, tx, ty);
      return;
    }
    q = aim(null, 'hud-cash'); D.x = x; D.y = y;
    fly(q.x, q.y, D, 8, S.coin, true, 0);                 // you paid him
    emit(R.twinkle, 10, tx, ty); emit(R.spark, 8, tx, ty, null, 1.2); emit(R.pop, 1, tx, ty);
    spr = textSprite('DEAL!', size, PAL.lemon, true);
    stamp('DEAL!', fitX(x, spr), Math.max(spr.h * 0.6 + 8, y - 60 * U),
      { color: PAL.lemon, size: size, framed: true, slam: 1, rot: -0.1, max: 1.15, delay: lowMo ? 0 : 0.55, hit: lowMo ? 0 : 3 });
  });
  on('boost:on', function (p, V) {
    var q = stand(0, 80), x = q.x, y = q.y, tint = boostTint(p.id), d = 0, o;
    if (covered(x, y) && document.querySelector('#modal-root > .modal-layer')) return;   // bought in Dex's screen: the stand is behind it
    if (clock - lastBoost < 0.7) d = Math.min(0.6, ++boostN * 0.2); else boostN = 0;    // several at once take turns
    lastBoost = clock;
    ring(x, y, 10, 120 * V.scale, 0.65, tint.hex, 7, d); ring(x, y, 10, 84 * V.scale, 0.5, PAL.paper, 3, d + 0.1);
    if (!lowMo) ring(x, y, 10, 160 * V.scale, 0.85, tint.hex, 3, d + 0.22);
    if ((o = emit(R.boom, 1, x, y, null, 1, tint.pow))) o.delay = d;
    emit(R.mote, 12, x, y + 30 * U, null, 1, tint.bead, d);
  });
  // Dex setting up and packing up: dust while the trunk rolls, a stamp of dust at the brake, a puff as the sign lands, a burst at ta-da
  on('dealer:setup', function (p) {
    var d = dexAt(), s, x, y, i, o;
    if (p.step === 'arrive' || p.step === 'leave') { dexRoll = !p.quiet && !lowMo; dexX = d ? d.tx : NaN; dexDust = 0; return; }
    if (p.step === 'gone' || p.step === 'park' || p.step === 'ready') dexRoll = false;   // 'ready' too: opening mid-roll snaps him in with no 'park'
    if (!d || p.quiet) return;
    s = num(d.h) ? d.h / 120 : 1;
    if (p.step === 'park') {
      if (covered(d.tx, d.y - 4 * s)) return;
      emit(R.wheel, 4, d.tx - 24 * s, d.y - 2 * s, -HALF - 1, 1.3); emit(R.wheel, 4, d.tx + 24 * s, d.y - 2 * s, -HALF + 1, 1.3);
    } else if (p.step === 'open') {
      if (!covered(d.tx, d.ty)) emit(R.twinkle, 3, d.tx, d.ty - 12 * s);
    } else if (p.step === 'sign') {
      x = num(d.sx) ? d.sx : d.tx; y = num(d.sy) ? d.sy : d.y - 1.05 * (d.h || 120);
      if (covered(x, y)) return;
      for (i = 0; i < 3; i++) if ((o = emit(R.puff, 1, x + (i - 1) * 16 * s, y - 6 * s, -HALF, 0.35))) { o.delay = 0.3; o.s0 *= 0.5; o.s1 *= 0.5; }
    } else if (p.step === 'ready') {
      x = d.tx; y = d.ty - 10 * s;
      if (modalUp() || covered(x, y)) return;
      if (lowMo) { emit(R.twinkle, 5, x, y); return; }
      emit(R.riseStar, 5, x, y - 20 * s); emit(R.spark, 8, x, y, -HALF, 0.8); emit(R.twinkle, 6, x, y); emit(R.pop, 1, x, y);   // rising, so nothing rains onto a sheet below
      ring(x, y, 6, 56 * s, 0.4, PAL.lemon, 3);
    }
  });

  /* The perfect squeeze, franchising, Chapter 2 and the legend ------------------------------------------ */
  var GOLDS = [1, 1, 6, 0];                               // gold-heavy fireworks: lemon, lemon, white, coral
  function meterAt() { var m = SS.Actors && SS.Actors.meterPos ? SS.Actors.meterPos() : null; return m && num(m.x) && num(m.y) ? m : null; }
  on('squeeze', function (p, V) {
    var q = stand(PITCHER_DX, COUNTER_UP + 14), x = q.x, y = q.y, m = meterAt(), mx = m ? m.x : x, my = m ? m.y : y - 120 * U;
    var combo = num(p.combo) ? p.combo : 0, bonus = num(p.bonus) ? p.bonus : 0, k = clamp(1 + Math.max(0, combo - 1) * 0.12, 1, 1.6), size, spr;
    if (p.grade === 'perfect') {
      emit(R.boom, 1, x, y, null, 1, S.pows[1]); emit(R.wedge, Math.round(9 * k), x, y, null, k); emit(R.juice, Math.round(26 * k), x, y, -HALF, k, juice());
      emit(R.spark, 14, x, y, null, 1.5 * k); emit(R.twinkle, 8, mx, my);
      ring(x, y, 10, 130 * U * k, 0.5, PAL.lemon, 7); ring(x, y, 10, 86 * U * k, 0.42, PAL.paper, 3, 0.07);
      if (m) { ring(mx, my, 8, m.w * 0.7, 0.45, PAL.lemon, 5); emit(R.star, 6, mx, my, null, 0.8); }
      FX.shake(3.5, 0.16);
      size = stampSize(0.46); spr = textSprite('PERFECT!', size, 'gold');
      // over the meter, and over the stand even when the meter ducked below it
      var py = Math.max(spr.h * 0.6 + 6, Math.min(my - (m ? m.h * 2.4 : 40) - spr.h * 0.3, y - 150 * U)), ph = spr.h, px = fitX(mx, spr);
      stamp('PERFECT!', px, py, { color: 'gold', size: size, rot: -0.06, max: 1.05, hit: lowMo ? 0 : 1 });
      if (!lowMo) act({ type: 'shine', z: 1, t: -0.24, max: 0.42, x0: px - spr.w * 0.55, x1: px + spr.w * 0.55, y: py, h: spr.h * 0.95 });   // a glint across the gold letters
      if (bonus > 0) FX.floatText('+' + bonus + (bonus === 1 ? ' cup' : ' cups'), x + 40 * U, y - 10 * U, { size: 22, color: PAL.lemonPale });
      if (combo >= 2) {                                   // the combo grows with every perfect in a row
        size = stampSize(clamp(0.26 + combo * 0.03, 0.3, 0.44)); spr = textSprite('x' + combo + ' COMBO', size, combo >= 5 ? PAL.berry : ORANGE, true);   // under PERFECT!, over the meter as it pops away
        stamp('x' + combo + ' COMBO', fitX(mx + spr.w * 0.12, spr), py + ph * 0.45 + spr.h * 0.5,
          { color: combo >= 5 ? PAL.berry : ORANGE, size: size, framed: true, slam: 1, rot: 0.08, max: 1.2, delay: lowMo ? 0 : 0.16, hit: lowMo ? 0 : 3 });
        if (combo >= 5) emit(R.confetti, 40, mx, my);
      }
    } else if (p.grade === 'good') {
      emit(R.drop, 9, x, y, -HALF, 0.9, juice()); emit(R.spark, 5, x, y); emit(R.pop, 1, x, y);
      FX.floatText('Good', mx, my - (m ? m.h : 20), { size: 22, color: MINT });
    } else {
      emit(R.puff, 3, x, y - 6 * U, -HALF, 0.5);
    }
  });
  /** fireworks over the street: a show of shells, gold-heavy when cols is given */
  function fireworks(sec, cols) {
    var V = SS.view;
    if (lowMo) { emit(R.goldRain, 90, V.w / 2, -12); emit(R.twinkle, 24, V.w / 2, V.h * 0.3); return; }
    stopShow();
    act({ type: 'show', z: 0, t: 0, max: sec, next: 0, cols: cols });
  }
  function stopShow() { for (var i = acts.length - 1; i >= 0; i--) if (acts[i].type === 'show') acts.splice(i, 1); }
  /** a golden glitter shower over the whole screen, coins and stars tumbling through it */
  function goldShower(n) {
    var V = SS.view;
    emit(R.goldRain, n, V.w / 2, -16);
    if (!lowMo) { emit(R.coinRain, Math.round(n / 5), V.w / 2, -24); emit(R.starRain, Math.round(n / 4), V.w / 2, -20); flash(PAL.lemon, 0.22, 0.6); }
  }
  /* The big moments each take the stage in turn (bigShow). Fireworks wait for the franchise ceremony (screens.js .fc, up at
     once) and the legend card (ui.js, up ~1.1 s after the event) to close, so the shells burst over the street, not the card. */
  on('franchise', function () {                           // a new town: whatever was playing for the old one stops
    dropShows();
    bigShow({ sec: 2.2 }, function () { goldShower(70); FX.shake(4, 0.3); });
    bigShow({ sec: 5.3, clear: 1 }, function () { fireworks(6.5, GOLDS); });
  });
  on('legend', function () {
    bigShow({ sec: 2.6 }, function () { goldShower(120); if (!lowMo) { cannons(80, 0); FX.shake(6, 0.4); } });
    bigShow({ sec: 7.3, hold: 3, clear: 1 }, function () { fireworks(8.5, GOLDS); });
  });
  on('chapter', function () { bigShow({ sec: 2.6 }, function () { goldShower(110); }); });

  /* "Mom Got Groceries!": the bags land at the stand and everything inside flies to its stock count -------- */
  var GS = null;                                          // grocery sprites, painted on first use
  function grocSprites() {
    return GS || (GS = { lemons: S.lemon, sugar: cubeSprite(PAL.paper, PAL.inkFaint), ice: cubeSprite(ART.tint(PAL.sky, 0.7), PAL.paper), cups: S.cup });
  }
  function stockEl(id) {
    var el = typeof document !== 'undefined' && document.querySelector('[data-stock="' + id + '"]');
    return el && el.getBoundingClientRect().width > 0 ? el : null;
  }
  on('groceries', function (p, V) {
    if (lowMo) return;                                    // reduced motion: the banner says it all
    var items = p.items || {}, spr = grocSprites(), q = stand(0, 70), x = q.x, y = q.y, k, n, d = 0;
    if (covered(x, y)) return;
    emit(R.boom, 1, x, y, null, 1, S.pows[1]); emit(R.spark, 12, x, y, null, 1.3); emit(R.puff, 5, x, y);
    ring(x, y, 10, 110 * V.scale, 0.55, PAL.lemon, 6); ring(x, y, 10, 70 * V.scale, 0.45, PINK, 3, 0.1);
    for (k in spr) {
      if (!(num(items[k]) && items[k] > 0)) continue;
      n = clamp(Math.round(items[k] / 12), 3, 8);
      fly(x, y - 10 * U, aim(stockEl(k), 'hud-cash'), n, spr[k], true, 0);
      for (var i = live - 1, j = 0; i >= 0 && j < n; i--) if (pool[i].mode === 1 && pool[i].spr === spr[k]) { pool[i].delay += d; j++; }   // each kind takes its turn
      d += 0.18;
    }
  });

  // UI juice: a spark where the player presses any big action button
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('pointerdown', function (e) {
      var c = cvRect(), b = e.target && e.target.closest ? e.target.closest('.btn--go, .btn--primary') : null;
      ptr.x = e.clientX - c.left; ptr.y = e.clientY - c.top; ptr.at = now();
      // frozen frames while paused would leave the sparks hanging in the air
      if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true' || SS.paused || !ready()) return;
      lowMo = SS.reduced();
      emit(R.spark, 9, ptr.x, ptr.y); emit(R.pop, 1, ptr.x, ptr.y);
    }, true);
  }
})();
