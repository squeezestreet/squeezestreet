/* Squeeze Street — paint.js
 * The art rules and the painter's kit, in one file with one owner:
 *   SS.light   the lighting curve          SS.ART    the palette and colour helpers (the art direction contract is above it)
 *   SS.spring  a damped spring             SS.Paint  how paint is laid: every art module paints through it
 * Loads right after core.js. Classic script; it also loads in node (the brand build), so nothing here touches `document`
 * until a function that draws is called. sim.js never reads anything in this file.
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var SS = root.SS;

  /** Shared lighting curve so every art layer agrees on when it is dark.
   *  dayT is cyclic 0..1.6 (0 sunrise, 0.5 noon, 1.0 sunset, 1.3 deep night).
   *  -> { night: 0..1 (lamps and windows switch on above ~0.3),
   *       warm: 0..1 (golden-hour glow, peaks at sunrise and sunset),
   *       sun: 0..1 (sun height, 0 below the horizon) } */
  SS.light = function (dayT) {
    var d = ((dayT % 1.6) + 1.6) % 1.6, night, warm;
    if (d < 0.06) night = SS.lerp(0.35, 0, SS.smooth(d / 0.06));
    else if (d < 0.96) night = 0;
    else if (d < 1.3) night = SS.smooth((d - 0.96) / 0.34);
    else if (d < 1.5) night = 1;
    else night = SS.lerp(1, 0.35, SS.smooth((d - 1.5) / 0.1));
    var set = Math.max(0, 1 - Math.abs(d - 1.0) / 0.24), rise = Math.max(0, 1 - Math.min(d, 1.6 - d) / 0.13);
    warm = Math.max(SS.smooth(set), 0.8 * SS.smooth(rise));
    return { night: night, warm: warm, sun: d <= 1 ? Math.sin(Math.PI * d) : 0 };
  };

  /* ------------------------------------------------------------------------------------------------------------------ *
   * ART CONTRACT, "Gouache in Lemon Light": one look; every art, UI and sound module follows it. Full text: art-bible.md v2.
   * LOOK: one child's summer in opaque gouache on warm cream paper. Flat matte shapes, bristle-dragged edges, brush tracks
   *   along the form, leaning walls, sagging roofs; nothing ruled, mirrored, circular or evenly spaced. ONE paint for the town
   *   and the living: SS.Paint.paint(). Thin washes (wet, lift) only in the sky and the far plane.
   * COLOUR: SS.ART.pal = the CSS tokens (tools/check-palette.js). SS.ART.pig[name] = {c, d}: lit = c, shade = mix(c, d, .5),
   *   dark = mix(d, '#2e2a5e', .5), and no fourth tone. No #000, no #fff (paper #fbf4e6 is the only white), no neutral grey.
   *   Lemon belongs to the stand, the Squeezers and the sun; it is the purest large colour on screen and shades to amber.
   * LIGHT: sun up and LEFT. One neutral daylight bake, re-lit only by Paint.tone(Paint.light(env)); never a film as the light.
   *   Sunny noon is warm (mean red minus blue +8 to +12); 3-5% of a frame is under value 30, placed; sun veil at most 15%.
   * SHADOW: one violet. Cast shadows are painted shapes in their own pass (Paint.cast), never stacked, never on lemon or gold;
   *   contact shadows are Paint.shadow(ctx, x, y, w, env). No blur, no black, no brown. Night is violet, never navy.
   * EDGE: no outline round anything, in any colour or weight; no keyline, no halo. Three edge levels (rag 0 crisp: stand and
   *   signs; 1 medium: buildings and clothes; 2 loose: foliage and shadows). Pencil (Paint.hatch) is hatching and joints only.
   * TEXTURE: varied by hand: tracks heavy in shade and ground, light on clothes and hair, NONE on skin; dir follows the form.
   *   Paint.tooth last, baked once, never moving. No grain overlay, no gradient as form, no 'lighter', no glow.
   * PEOPLE: the town's paint, never wobbled, hands and feet drawn. Paint.lightSprite on every living sprite: a sun-side rim
   *   per material, none on dark hair, none at night. They separate by value, chroma, calm surface, rim and shadow.
   * LETTERING: every sign is brushed (Paint.text, baked; Paint.glyphs for live numbers). No fillText on a sign, no text stroke.
   * UI: the scene's stationery: paper cards (Paint.paperURL), ink text, flat card buttons with a -deep lip and a hard plum
   *   shadow, kraft tags for chips; Go is leaf with INK text. No dome, no round badge, no blur, no gloss. Touch targets 44 px+.
   * MOTION, SOUND: nothing snaps (SS.ease, SS.damp, SS.spring; SS.ART.time .12/.22/.42 s); reduced motion = no loops; every
   *   tap answers within one frame with a press and a sound. SAVES: looks are seeded; a SS.hash index never changes meaning.
   * SPEED: bake once, blit per frame; seeded only. Per frame no gradient, filter, shadowBlur, getImageData or measureText.
   * ------------------------------------------------------------------------------------------------------------------ */
  SS.ART = (function () {
    function rgb(hex) { var n = parseInt(String(hex).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    function hex(r, g, b) { return '#' + ((1 << 24) + (Math.round(r) << 16) + (Math.round(g) << 8) + Math.round(b)).toString(16).slice(1); }
    var memo = {}, deep = {}, rims = {};
    /** a blend of two #rrggbb colours, t 0..1 (memoised: safe to call per frame) */
    function mix(a, b, t) {
      var k = a + b + (Math.round(SS.clamp(t, 0, 1) * 64) / 64), v = memo[k];
      if (v) return v;
      var x = rgb(a), y = rgb(b); t = Math.round(SS.clamp(t, 0, 1) * 64) / 64;
      return (memo[k] = hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t));
    }
    function shade(c, amt) { var d = deep[c]; if (!d) { var x = rgb(c); d = deep[c] = hex(x[0] * 0.5, x[1] * 0.46, x[2] * 0.6); } return mix(c, d, amt); }
    /* the tubes (art bible 2.1 and 2.3). The same values as the tokens in the :root block of css/base.css: tools/check-palette.js
     * fails if one differs. Old key names are kept (old code still runs); kraft to plum are new. No #000, no #fff. */
    var pal = {
      ink: '#3b2c35', inkSoft: '#5f4b55', inkFaint: '#dccdb8', paper: '#fbf4e6', paper2: '#f3e6cf',
      lemon: '#f5cd55', lemonDeep: '#d2941b', lemonPale: '#fbedbb', leaf: '#8dbb6c', leafDeep: '#3f6e39',
      coral: '#e9765c', coralDeep: '#a63d2a', berry: '#dc7391', sky: '#86c2d6', skyDeep: '#2f6a87', grape: '#6a55b0',
      night: '#2b2438', gold: '#e0b040', goldDeep: '#8a5d10', goldPale: '#f7e8bf', royal: '#5a4391',
      wood: '#b98558', woodDeep: '#80543a', stone: '#ebe2d8', asphalt: '#9a90ac', warmLight: '#ffd98a', coolShade: '#4d4790',
      kraft: '#e4cfad', umber: '#5b3a2e', pencil: '#6b5548', pencilCool: '#1d5f66', indigo: '#2e2a5e',
      mustard: '#e3b95a', lime: '#b9cf5c', plum: '#7a4a78'
    };
    return {
      pal: pal, ink: pal.ink,
      line: { detail: 2.5, base: 3, hero: 4 },
      time: { ui: 0.12, base: 0.22, slow: 0.42 },
      mix: mix,
      /** lighter (toward paper) / darker (the same hue, deepened a touch cool: yellow shades to amber, never to olive), amt 0..1 */
      tint: function (c, amt) { return mix(c, pal.paper, amt); },
      shade: shade,
      /** 'rgba(r,g,b,a)' of a #rrggbb colour */
      alpha: function (c, a) { var x = rgb(c); return 'rgba(' + x[0] + ',' + x[1] + ',' + x[2] + ',' + a + ')'; },
      /** the rim of a painted form: its fill deepened 45% and mixed 25% toward umber (the shade side of a figure, the
       *  under-stroke of a live limb). Memoised: safe every frame */
      rim: function (c) { return rims[c] || (rims[c] = mix(shade(c, 0.45), '#5b3a2e', 0.25)); },   // no `this`: modules keep these helpers in plain variables (vehicles.js: shade = ART.shade)
      /** the town's 13 pigments (art bible 2.2), three tones each and no fourth:
       *  lit = c (the plane facing the sun) · shade = mix(c, d, 0.5) (the plane turned away) · dark = mix(d, pal.indigo, 0.5)
       *  (a planned dark: a doorway, the tree's core, under the awning; 3-5% of a frame). d is the pigment in deep shade:
       *  violet-leaning, except the yellows (amber) and the greens (blue-green). ART.tones(name) gives the three */
      pig: {
        lemon: { c: '#f5cd55', d: '#d2941b' }, cream: { c: '#f6e3bf', d: '#8e769b' }, ochre: { c: '#f0d28c', d: '#b98a34' },
        sienna: { c: '#d98f6a', d: '#7e4a56' }, coral: { c: '#f2ab98', d: '#8c597c' }, rose: { c: '#e79aa8', d: '#865089' },
        sap: { c: '#b3d286', d: '#4f8a68' }, viridian: { c: '#7fab8c', d: '#2c6c57' }, cerulean: { c: '#d6ecf2', d: '#7c7bc5' },
        cobalt: { c: '#a8c4ea', d: '#6166be' }, stone: { c: '#ebe2d8', d: '#8876b0' }, wood: { c: '#cb9a6c', d: '#755058' },
        shade: { c: '#c2b8e6', d: '#4d4790' }
      },
      /** a pigment's three tones as [lit, shade, dark]: var CR = SS.ART.tones('cream') (memoised: safe every frame) */
      tones: function (name) { var p = SS.ART.pig[name]; return p.t || (p.t = [p.c, mix(p.c, p.d, 0.5), mix(p.d, pal.indigo, 0.5)]); },
      /** font stacks for text drawn on a canvas (today's faces; the same stacks as --font-display and --font-body in css/base.css).
       *  There is no hand face yet: it reads as the body face until one ships */
      font: { display: '"Bagel Fat One", "Arial Rounded MT Bold", system-ui, sans-serif', body: 'Figtree, system-ui, sans-serif', hand: 'Figtree, system-ui, sans-serif' },
      /** the contact shadow under anything standing on the ground: SS.Paint.shadow(ctx, x, y, w, env) */
      shadow: function (ctx, x, y, w, env) { SS.Paint.shadow(ctx, x, y, w, env); }
    };
  })();

  /** a damped spring: s {p, v} chases `to` and overshoots a little (suspension, hair, a tail, things bolted to a roof).
   *  k = stiffness, c = damping; safe every frame */
  SS.spring = function (s, to, k, c, dt) {
    dt = Math.min(dt, 0.05);
    s.v += ((to - s.p) * k - s.v * c) * dt; s.p += s.v * dt;
    return s.p;
  };

  /* ------------------------------------------------------------------ *
   * SS.Paint: THE PAINTER'S KIT ("Gouache in Lemon Light").
   * Opaque matte shapes laid like cut paper, each with a bristle-dragged edge and brush tracks in its own colour; a warm key
   * light from the upper left, one violet shade; no outline anywhere. Every effect is a path filled or stroked with a 256 px
   * pattern tile: no per-pixel work, no ctx.filter, no shadowBlur, no getImageData, no measureText.
   *
   * TWO KINDS OF FUNCTION
   *   BAKE ONLY  paint into an offscreen canvas between Paint.begin() and Paint.end(), then blit that canvas every frame.
   *              Called outside a bake they still work, and say so once in the console.
   *   FRAME      safe every frame: dab, shadow, limb, light, glyphs (and the pure helpers wob, trace, rectPts, blobPts, textW).
   *
   * UNITS  A painter draws in its own units under g.setTransform(ppu, ...). begin(g, ppu, ox, dpr) sets
   *   Paint.u   one CSS pixel in those units (dpr / ppu): wobble, bristle and line weights are given in CSS px times u,
   *             so the hand is the same size on a 1x laptop and a 2x phone
   *   Paint.px  device pixels per CSS pixel (dpr)         Paint.ppu  device pixels per unit
   *   ox        the unit x of the canvas's left edge: the grain stays on the art when a strip is cut somewhere else
   *             (fills match to the pixel; the browser draws a stroked line a hair differently where it crosses a cut,
   *             so overlap strips by a few pixels or keep dry(), line() and hatch() off the seam)
   *   One bake at a time: begin() and end() do not nest, and the units above belong to the last begin(). A bake spread
   *   over several frames calls begin() again at the start of every step.
   *
   * RULES  Seeded only: the same call paints the same picture (no Math.random). Solid things are opaque by construction
   *   (the engine reads alpha as the silhouette). Light is never baked into a sprite except through Paint.light(env).q in
   *   its cache key. Colour tiles (24 at most, 6 MB) serve every step of a bake that is spread over frames and are freed
   *   a second and a half after the last end(); what stays is 10 tiles (2.6 MB) for each pixel density used, the dabs
   *   (64 at most, 1 MB) and the glyph sprites (200 at most).
   * ------------------------------------------------------------------ */
  var Paint = (SS.Paint = (function () {
    var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, sqrt = Math.sqrt, min = Math.min, max = Math.max, floor = Math.floor, round = Math.round, atan2 = Math.atan2;
    var T = 256;                                             // tile size, device px
    /* the anchors of the look (art bible 2.1), read from the palette: one value each, everywhere. shade is the violet glaze
       (multiplied), shadeDeep the solid violet of every cast and contact shadow, rim and veil the sun, rimGold the sun at golden hour */
    var PAL = SS.ART.pal, A = { paper: PAL.paper, ink: PAL.ink, umber: PAL.umber, sepia: PAL.pencil, teal: PAL.pencilCool, shade: SS.ART.pig.shade.c, shadeDeep: PAL.coolShade,
      rim: PAL.lemonPale, rimGold: '#ffc98a', veil: PAL.lemonPale, lamp: PAL.warmLight, lift: PAL.indigo, amber: PAL.lemonDeep };
    var P = { u: 1, px: 1, ppu: 1, ox: 0, T: T, anchor: A };

    /* ---- small maths (the kit's own hash: the try-out pictures were tuned on it) ---- */
    function hash(n) { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); n ^= n >>> 15; return (n >>> 0) / 4294967296; }
    function H(i, k) { return hash(Math.imul(i | 0, 73856093) ^ Math.imul((k | 0) + 11, 19349663)); }
    function stream(seed) { var i = 0; return function () { return H(i++, seed); }; }
    function mk(w, h) { var c = document.createElement('canvas'); c.width = max(1, Math.ceil(w)); c.height = max(1, Math.ceil(h)); return c; }
    function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
    function hex(r, g, b) { return '#' + (0x1000000 + (round(r) << 16) + (round(g) << 8) + round(b)).toString(16).slice(1); }
    var memo = {};
    function mix(a, b, t) { var k = a + b + t, m = memo[k], x, y; if (m) return m; x = rgb(a); y = rgb(b); return (memo[k] = hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t)); }
    function mul(a, b) { var x = rgb(a), y = rgb(b); return hex(x[0] * y[0] / 255, x[1] * y[1] / 255, x[2] * y[2] / 255); }
    /** the painted shade of a colour: one violet glaze mixed into the paint; yellows go amber, never khaki. k 0..2 */
    function shaded(c, k) {
      var x = rgb(c), s; k = k == null ? 1 : k;
      if (yellow(c)) return mix(c, A.amber, min(1, 0.55 * k));
      s = mul(c, A.shade);
      return k <= 1 ? mix(c, s, k) : mix(s, mul(s, A.shade), min(1, k - 1));
    }
    /** a colour let down toward paper, k 0..1 */
    function tinted(c, k) { return mix(c, A.paper, k); }
    P.H = H; P.shaded = shaded; P.tinted = tinted;

    /* ---- the bake guard ---- */
    var baking = false, warned = {};
    function bk(name) {
      if (!baking && !warned[name]) { warned[name] = 1; console.warn('[SS.Paint] ' + name + '() is bake-only: call it between Paint.begin() and Paint.end(), never every frame'); }
      if (!tileTs) useTiles(P.px >= 1.5 ? 2 : 1);
    }

    /* ---- tiles: one set per pixel density, made on its first use (25 to 60 ms), every tile 256 x 256 device px ---- */
    var sets = {}, tileTs = 0, tMottle, tTrk, tTrkS, tScum, tToothMul, tToothA, masks = {}, tiles = {}, tileKeys = [], TILE_CAP = 24, shift = 0, orig = 0, tileTimer = 0;
    /** tileable value noise, S x S floats 0..1, with its own cell size on each axis: long cells along x are bristle tracks */
    function n2(S, cx, cy, seed) {
      var nx = S / cx, ny = S / cy, out = new Float32Array(S * S), x, y, gx, gy, fx, fy, a, b, c, d, o = 0;
      for (y = 0; y < S; y++) {
        gy = floor(y / cy); fy = y / cy - gy; fy = fy * fy * (3 - 2 * fy);
        for (x = 0; x < S; x++) {
          gx = floor(x / cx); fx = x / cx - gx; fx = fx * fx * (3 - 2 * fx);
          a = H(gx % nx + (gy % ny) * 977, seed); b = H((gx + 1) % nx + (gy % ny) * 977, seed);
          c = H(gx % nx + ((gy + 1) % ny) * 977, seed); d = H((gx + 1) % nx + ((gy + 1) % ny) * 977, seed);
          out[o++] = a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
        }
      }
      return out;
    }
    function tile(S, fn) {                                   // fn(i) -> [r, g, b, a]
      var c = mk(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data, i, p;
      for (i = 0; i < S * S; i++) { p = fn(i); d[i * 4] = p[0]; d[i * 4 + 1] = p[1]; d[i * 4 + 2] = p[2]; d[i * 4 + 3] = p[3]; }
      g.putImageData(im, 0, 0);
      return c;
    }
    function cl(v) { return v < 0 ? 0 : v > 1 ? 255 : v * 255; }
    /** paper height -0.5..0.5: fine cold-press bumps over slow mottling. ts = noise cell multiplier (the grain keeps its CSS size) */
    function toothField(S, ts) {
      var t1 = n2(S, 2 * ts, 2 * ts, 21), t2 = n2(S, 4 * ts, 4 * ts, 22), t3 = n2(S, 16 * ts, 16 * ts, 23), out = new Float32Array(S * S), i;
      for (i = 0; i < S * S; i++) out[i] = t1[i] * 0.5 + t2[i] * 0.32 + t3[i] * 0.18 - 0.5;
      return out;
    }
    function buildTiles(ts) {
      var F = new Float32Array(T * T), G = new Float32Array(T * T), M = new Float32Array(T * T), i, tt, pp = rgb(A.paper);
      var f1 = n2(T, 128, 4 * ts, 1), f2 = n2(T, 64, 2 * ts, 2), f3 = n2(T, 32 * ts, 8 * ts, 3), f4 = n2(T, 64 * ts, ts, 4);
      var g1 = n2(T, 128, 4 * ts, 11), g2 = n2(T, 64, 2 * ts, 12), g3 = n2(T, 64 * ts, 8 * ts, 13), g4 = n2(T, 32 * ts, ts, 14);
      var m1 = n2(T, 64, 64, 5), m2 = n2(T, 32, 32, 6), m3 = n2(T, 128, 128, 7), th = toothField(T, ts), sd0 = rgb(A.shadeDeep), tl, td, ta;
      var k1 = n2(T, 8 * ts, 2 * ts, 31), k2 = n2(T, 16 * ts, ts, 32), k3 = n2(T, 4 * ts, ts, 33), k4 = n2(T, 32 * ts, 16 * ts, 34), K = new Float32Array(T * T), sv = rgb(A.shade);
      for (i = 0; i < T * T; i++) {
        F[i] = f1[i] * 0.36 + f2[i] * 0.3 + f3[i] * 0.2 + f4[i] * 0.14;
        G[i] = g1[i] * 0.34 + g2[i] * 0.28 + g3[i] * 0.16 + g4[i] * 0.1 + m1[i] * 0.12;
        M[i] = m1[i] * 0.45 + m2[i] * 0.3 + m3[i] * 0.25;
        K[i] = k1[i] * 0.46 + k2[i] * 0.3 + k3[i] * 0.24;
      }
      var s = { masks: {} };
      // The inside of a painted flat comes from kept tiles, so a shape's tracks cost no tile of its own colour:
      s.mottle = tile(T, function (i) { return M[i] > 0.5 ? [pp[0], pp[1], pp[2], cl((M[i] - 0.52) * 2.6)] : [96, 78, 110, cl((0.48 - M[i]) * 2.6) * 0.45]; });   // gouache never dries quite even: a slow mottle, lighter here, heavier there
      s.trk = tile(T, function (i) { return [pp[0], pp[1], pp[2], cl((F[i] - 0.56) * 9) * 0.96]; });   // brush tracks: the paint let down toward paper where the hairs ran (laid at tracks x 0.25: the paint tinted 0.3, at 0.8) ...
      s.trkS = tile(T, function (i) {                        // ... and the same with a hair of the shadow's violet between them (at that strength it is the paint's own shade to within two levels)
        tl = cl((F[i] - 0.56) * 9) / 255 * 0.96; td = cl((G[i] - 0.575) * 12) / 255 * 0.4 * (1 - tl); ta = tl + td || 1;
        return [(pp[0] * tl + sd0[0] * td) / ta, (pp[1] * tl + sd0[1] * td) / ta, (pp[2] * tl + sd0[2] * td) / ta, (tl + td) * 255];
      });
      s.masks.thin = tile(T, function (i) { return [0, 0, 0, cl((G[i] - 0.575) * 12)]; });         // a nearly dry brush: a quarter of the hairs touch
      s.masks.dry = tile(T, function (i) { return [0, 0, 0, cl((G[i] - 0.5) * 12)]; });            // half
      s.masks.full = tile(T, function (i) { return [0, 0, 0, cl((G[i] - 0.4) * 12)]; });           // loaded, a few skips
      /* the scumble lightSprite lays on cloth and hair: SHORT marks of a nearly dry brush (about 12 CSS px long, 2 wide), the
         light's colour where the hairs touched and a thin violet between, in patches with quiet cloth left between them (k4).
         Long tracks on a figure 60 px tall are one streak from hat to hem: they read as glare, or as rain. Kept, so a
         person's bake makes no tile of its own */
      var rm = rgb(A.rim), sl, sd, sa, pa;
      s.scum = tile(T, function (i) {
        pa = SS.clamp((k4[i] - 0.36) * 3.2, 0, 1);
        sl = cl((K[i] - 0.57) * 9) / 255 * pa; sd = cl((0.4 - K[i]) * 9) / 510 * pa; sa = sl + sd || 1;
        return [(rm[0] * sl + 106 * sd) / sa, (rm[1] * sl + 100 * sd) / sa, (rm[2] * sl + 176 * sd) / sa, (sl + sd) * 255];
      });
      s.toothMul = tile(T, function (i) { tt = 238 + th[i] * 44; return [min(255, tt + 4), min(255, tt + 1), min(255, tt - 5), 255]; });
      s.toothA = tile(T, function (i) { tt = th[i] * 2.2; return tt > 0 ? [251, 246, 234, min(255, tt * 62)] : [92, 70, 62, min(255, -tt * 56)]; });
      return s;
    }
    function useTiles(ts) {
      var s = sets[ts] || (sets[ts] = buildTiles(ts));
      if (ts !== tileTs) freeTiles();                        // colour tiles are cut from the other set's masks
      tMottle = s.mottle; tTrk = s.trk; tTrkS = s.trkS; tScum = s.scum; tToothMul = s.toothMul; tToothA = s.toothA; masks = s.masks; tileTs = ts;
    }
    function pat(g, t) { return t._p || (t._p = g.createPattern(t, 'repeat')); }
    /** a dry-brush tile in one paint colour: one fill and one blit to make. Kept from step to step of a bake (a place is
     *  painted over many frames, and every step begins and ends its own bake), freed 1.5 s after the last end() */
    function ctile(col, den) {
      var k = col + den, c = tiles[k], g, old;
      if (c) return c;
      if (tileKeys.length >= TILE_CAP) { old = tileKeys.shift(); tiles[old].width = 0; delete tiles[old]; }
      c = tiles[k] = mk(T, T); g = c.getContext('2d'); tileKeys.push(k);
      g.fillStyle = col; g.fillRect(0, 0, T, T); g.globalCompositeOperation = 'destination-in'; g.drawImage(masks[den], 0, 0);
      return c;
    }
    function freeTiles() { var k; for (k in tiles) tiles[k].width = 0; tiles = {}; tileKeys = []; tileTimer = 0; }
    function yellow(c) { var x = rgb(c); return x[0] > 205 && x[1] > 150 && x[2] < 150 && x[0] - x[2] > 80; }
    /** fill, or with lw stroke, the CURRENT path with a tile laid along the brush direction `ang`, anchored to the art
     *  (the path keeps its place; only the paint is turned) */
    function patPaint(g, t, ang, a, lw, quick) {
      var m = g.getTransform(), c = cos(ang), s = sin(ang);
      g.setTransform(c, s, -s, c, orig, 0); g.globalAlpha = a;   // turned about the art's own x = 0, not the canvas's: a strip cut anywhere gets the same grain at any angle
      if (quick) g.imageSmoothingEnabled = false;            // a faint grain needs no smoothing between its own specks (a third cheaper)
      if (lw) { g.strokeStyle = pat(g, t); g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); } else { g.fillStyle = pat(g, t); g.fill(); }
      g.setTransform(m); g.globalAlpha = 1; if (quick) g.imageSmoothingEnabled = true;
    }
    /** a tile laid LEVEL over the outline p as plain copies, inside the clip g already holds: six times cheaper than a pattern
     *  fill, and on the art's own grid (a strip cut anywhere gets the same grain) */
    function tileIn(g, t, p, a) {
      var m = g.getTransform(), b = box(p), cw = g.canvas.width, ch = g.canvas.height, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, i, x, y;
      for (i = 0; i < 4; i++) { x = b[i & 1 ? 2 : 0]; y = b[i & 2 ? 3 : 1]; x0 = min(x0, m.a * x + m.c * y + m.e); x1 = max(x1, m.a * x + m.c * y + m.e); y0 = min(y0, m.b * x + m.d * y + m.f); y1 = max(y1, m.b * x + m.d * y + m.f); }
      x0 = max(0, x0); y0 = max(0, y0); x1 = min(cw, x1); y1 = min(ch, y1);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
      for (y = floor(y0 / T) * T; y < y1; y += T) for (x = shift + floor((x0 - shift) / T) * T; x < x1; x += T) g.drawImage(t, x, y);
      g.setTransform(m); g.globalAlpha = 1;
    }

    /* ---- the hand: wobbled outlines (pure, safe anywhere) ---- */
    /** a closed outline [x,y,...] redrawn by an unsteady hand: midpoint displacement along the normal, halving each round;
     *  short edges bow less, so small shapes keep their form. amp in the painter's units (CSS px * Paint.u) */
    function wob(p, amp, seed, rounds) {
      var r, i, n, out, x0, y0, x1, y1, dx, dy, l, d;
      if (!amp) return p;
      for (r = 0; r < (rounds == null ? 2 : rounds); r++) {
        out = []; n = p.length;
        for (i = 0; i < n; i += 2) {
          x0 = p[i]; y0 = p[i + 1]; x1 = p[(i + 2) % n]; y1 = p[(i + 3) % n]; dx = x1 - x0; dy = y1 - y0; l = sqrt(dx * dx + dy * dy) || 1;
          d = (H(seed + r * 977, i) - 0.5) * 2 * amp * min(1, l / (24 * amp + 1e-6));
          out.push(x0, y0, (x0 + x1) / 2 - dy / l * d, (y0 + y1) / 2 + dx / l * d);
        }
        p = out; amp *= 0.55;
      }
      return p;
    }
    function wobL(p, amp, seed) {                            // the same for an open line
      var out = [p[0], p[1]], i, n = p.length, dx, dy, l, d;
      for (i = 0; i < n - 2; i += 2) {
        dx = p[i + 2] - p[i]; dy = p[i + 3] - p[i + 1]; l = sqrt(dx * dx + dy * dy) || 1; d = (H(seed, i) - 0.5) * 2 * amp * min(1, l / (24 * amp + 1e-6));
        out.push((p[i] + p[i + 2]) / 2 - dy / l * d, (p[i + 1] + p[i + 3]) / 2 + dx / l * d, p[i + 2], p[i + 3]);
      }
      return out;
    }
    /** path only. soft = brush-round corners (a curve through the midpoints: foliage, cloth, blobs), else corners stay (walls, roofs) */
    function trace(g, p, soft) {
      var n = p.length, i;
      g.beginPath();
      if (!soft) { g.moveTo(p[0], p[1]); for (i = 2; i < n; i += 2) g.lineTo(p[i], p[i + 1]); }
      else { g.moveTo((p[n - 2] + p[0]) / 2, (p[n - 1] + p[1]) / 2); for (i = 0; i < n; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[(i + 2) % n]) / 2, (p[i + 1] + p[(i + 3) % n]) / 2); }
      g.closePath();
    }
    function traceL(g, p) {
      var n = p.length, i;
      g.beginPath(); g.moveTo(p[0], p[1]);
      if (n < 6) { g.lineTo(p[2], p[3]); return; }
      for (i = 2; i < n - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
      g.lineTo(p[n - 2], p[n - 1]);
    }
    function box(p, pad) {
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, i; pad = pad || 0;
      for (i = 0; i < p.length; i += 2) { x0 = min(x0, p[i]); x1 = max(x1, p[i]); y0 = min(y0, p[i + 1]); y1 = max(y1, p[i + 1]); }
      return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
    }
    P.wob = wob; P.trace = trace;
    P.rectPts = function (x, y, w, h) { return [x, y, x + w, y, x + w, y + h, x, y + h]; };
    P.blobPts = function (cx, cy, rx, ry, seed, n, rough) {
      var p = [], i, a, r;
      n = n || 14; rough = rough == null ? 0.22 : rough;
      for (i = 0; i < n; i++) { a = i / n * TAU + (H(seed, i + 50) - 0.5) * 0.3; r = 1 - rough + 2 * rough * H(seed, i); p.push(cx + cos(a) * rx * r, cy + sin(a) * ry * r); }
      return p;
    };

    /* ---- BAKE: start and end ---- */
    /** start a bake. g already has its transform; ppu = device px per unit; ox = unit x of the canvas's left edge; dpr = view.dpr */
    P.begin = function (g, ppu, ox, dpr) {
      P.px = dpr || 1; P.ppu = ppu || 1; P.u = P.px / P.ppu; P.ox = ox || 0;
      useTiles(P.px >= 1.5 ? 2 : 1);
      orig = -P.ox * P.ppu; shift = -(((-orig % T) + T) % T);
      if (tileTimer) { clearTimeout(tileTimer); tileTimer = 0; }
      baking = true;
    };
    /** end the bake: large scratch canvases are given back now, the colour tiles once no bake has followed for 1.5 s (the
     *  next step of the same place finds them made) */
    P.end = function () {
      baking = false; if (SCc && SCc.width * SCc.height + TCc.width * TCc.height > 262144) { SCc.width = 0; TCc.width = 0; }   // a person's two scratches (1 MB at most) stay for the next person
      if (tileTimer) clearTimeout(tileTimer);
      if (tileKeys.length) { if (typeof setTimeout === 'function') tileTimer = setTimeout(freeTiles, 1500); else freeTiles(); }
    };

    /* ---- BAKE: paint ---- */
    var RAG = [1, 2.2, 4];                                   // CSS px of bristle past the edge: 0 crisp (stand, signs), 1 medium (buildings), 2 loose (foliage, ground)
    /** ONE OPAQUE SHAPE OF PAINT: flat colour, a ragged brushed edge, brush tracks inside.
     *  o = { seed, rag: 0 crisp | 1 medium | 2 loose (default 1; ragPx: exact CSS px, 0 = a clean cut),
     *        under: the layer beneath, peeking at the edge where the bristles missed: WARM on the upper left, COOL on the lower
     *               right. One colour = the warm one (the cool one is mixed from it toward violet); [warm, cool] = both yours;
     *               [hex, hex] = one colour all round. ue: how far it peeks, CSS px (0.7; the stand 1.2). Not on people,
     *        tracks: 0..1 brush tracks and mottle inside (default 0.4; 0 for skin, lemon, glass, paper),
     *        dir: brush direction in radians, turn: 0..1 form shade (the lower-right part of the form goes to its shade
     *             behind a curved edge; default 0 = flat), shade: that shade's colour (default shaded(hex, 1.15): violet, or
     *             amber on a yellow), amp: hand wobble in CSS px (default 1.2; people 0), soft: round the corners, rounds,
     *        peek: 0..1 the under colour also shows across the middle,
     *        in: function (g) { ... } painted inside the shape, cut to its edge, before the function returns }
     *  Returns the wobbled outline: for a second shape that must share the edge, and for Paint.inside(). */
    P.paint = function (g, pts, col, o) {
      bk('paint'); o = o || {};
      var seed = o.seed || 1, p = wob(pts, (o.amp == null ? 1.2 : o.amp) * P.u, seed, o.rounds), dir = o.dir || 0, un = o.under, b, d, e, i;
      var rag = o.ragPx != null ? o.ragPx : RAG[o.rag == null ? 1 : o.rag < 0 ? 0 : o.rag > 2 ? 2 : round(o.rag)], tex = o.tracks == null ? 0.4 : o.tracks;
      if (un && rag > 0) {                                   // the underpainting was laid a hair wider: a broken warm edge up-left, a broken cool one down-right
        if (typeof un === 'string') un = [un, mix(un, A.shadeDeep, 0.35)];
        e = (o.ue == null ? 0.7 : o.ue) * P.u;
        for (i = 0; i < 2; i++) { g.save(); g.translate(i ? e : -e, i ? e : -e); trace(g, p, o.soft); patPaint(g, ctile(un[i], i ? 'thin' : 'dry'), dir + 0.05, 1, max(rag, 1.4) * 1.5 * P.px); g.restore(); }   // the cool one thinner: a row of dark ticks reads as stitching
      }
      trace(g, p, o.soft);
      if (o.turn > 0) {                                      // the whole form in its shade, then the lit colour laid over it up-left: the shade is a crescent lower-right
        b = box(p); d = o.turn * min(b[2] - b[0], b[3] - b[1]) * 0.5;
        g.fillStyle = o.shade || shaded(col, 1.15); g.fill();
        g.save(); g.clip(); g.translate(-d, -d * 0.75); trace(g, wob(pts, 0.8 * P.u, seed + 17, 1), o.soft); g.fillStyle = col; g.fill(); g.restore();
        trace(g, p, o.soft);
      } else { g.fillStyle = col; g.fill(); }
      if (rag > 0) patPaint(g, ctile(col, 'thin'), dir, 1, rag * 2 * P.px);                       // the bristles run past the edge
      if (tex > 0 || o.peek || o['in']) {
        g.save(); g.clip();
        if (o.peek && un) patPaint(g, ctile(un[0], 'thin'), dir - 0.04, o.peek);
        if (tex > 0) {                                       // kept tiles, none of this colour: the mottle as plain copies, then the tracks along the brush
          tileIn(g, tMottle, p, 0.16 + tex * 0.12);
          i = yellow(col);                                   // a yellow shades to amber, never through violet: its tracks are the light ones alone, and amber hairs
          if (Math.abs(dir) < 0.07) tileIn(g, i ? tTrk : tTrkS, p, tex * 0.25); else patPaint(g, i ? tTrk : tTrkS, dir, tex * 0.25, 0, true);   // a level brush is plain copies
          if (i) patPaint(g, ctile(shaded(col, 0.55), 'thin'), dir + 0.03, tex * 0.5);
        }
        if (o['in']) o['in'](g);
        g.restore();
      }
      return p;
    };
    /** PAINT INSIDE A SHAPE: everything fn(g) draws is cut to the outline `pts` (give it the points paint() returned).
     *  Clapboards, a charge of rose, a shadow that must stop at the wall's edge. soft as in trace() */
    P.inside = function (g, pts, fn, soft) { bk('inside'); g.save(); trace(g, pts, soft); g.clip(); fn(g); g.restore(); };
    /** A CAST SHADOW: one flat violet shape with a dry-dragged edge. Paint it into ITS OWN canvas at k = 1 and fade that
     *  canvas at blit time (globalAlpha about 0.3 x sun), so overcast and night need no repaint and overlapping shadows
     *  never double. o = { seed, amp (1.6), soft, dir, rag: CSS px (3), mul: true = glaze it into the paint already on g instead } */
    P.cast = function (g, pts, k, o) {
      bk('cast'); o = o || {};
      var col = o.mul ? A.shade : A.shadeDeep;
      if (o.mul) g.globalCompositeOperation = 'multiply';
      trace(g, wob(pts, (o.amp == null ? 1.6 : o.amp) * P.u, o.seed || 1, o.rounds), o.soft); g.globalAlpha = k == null ? 1 : k; g.fillStyle = col; g.fill();
      patPaint(g, ctile(col, 'thin'), o.dir || 0, k == null ? 1 : k, (o.rag == null ? 3 : o.rag) * 2 * P.px);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    };
    /** a patch of dry brush: colour dragged over what is there, the hairs skipping. o = { seed, amp (2), soft (true), dir, a, den: 'thin' | 'dry' | 'full' } */
    P.scum = function (g, pts, col, o) {
      bk('scum'); o = o || {};
      trace(g, wob(pts, (o.amp == null ? 2 : o.amp) * P.u, o.seed || 1, o.rounds), o.soft !== false);
      patPaint(g, ctile(col, o.den || 'dry'), o.dir || 0, o.a == null ? 1 : o.a);
    };
    /** one dry-brush stroke along an open line [x,y,...], `w` units wide. o = { seed, amp (1), dir (default: along the stroke), a, den } */
    P.dry = function (g, line, w, col, o) {
      bk('dry'); o = o || {};
      var p = wobL(line, (o.amp == null ? 1 : o.amp) * P.u, o.seed || 1), n = p.length;
      traceL(g, p);
      patPaint(g, ctile(col, o.den || 'dry'), o.dir != null ? o.dir : atan2(p[n - 1] - p[1], p[n - 2] - p[0]), o.a == null ? 1 : o.a, max(1, w * P.ppu));
    };
    /** coloured pencil: a thin grainy line that wanders. w in CSS px (1.2). Texture only, never a contour */
    P.line = function (g, line, col, w, a, seed) {
      bk('line');
      traceL(g, wobL(line, 0.7 * P.u, seed || 1));
      patPaint(g, ctile(col, 'full'), 0.9, a == null ? 0.8 : a, max(1, (w || 1.2) * P.px));
    };
    /** coloured-pencil hatching inside a shape: line as texture. box = an outline [x,y,...] or [x, y, w, h].
     *  o = { dir: the lines' direction in radians (-0.9; turn it with the surface: `ang` is the same thing), gap: CSS px (4),
     *        a (0.5), seed, shade: true = the area is in shade (teal pencil; sepia in sun), hex: any other pencil }
     *  It cuts itself to `box`; to keep it inside a painted shape, call it within Paint.inside(). Never a contour, never on people. */
    P.hatch = function (g, pts, o) {
      bk('hatch'); o = o || {};
      if (pts.length === 4) pts = P.rectPts(pts[0], pts[1], pts[2], pts[3]);
      var b = box(pts), ang = o.ang != null ? o.ang : o.dir != null ? o.dir : -0.9, c = cos(ang), s = sin(ang), seed = o.seed || 1, col = o.hex || (o.shade ? A.teal : A.sepia), i, d, j;
      var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, r = sqrt((b[2] - b[0]) * (b[2] - b[0]) + (b[3] - b[1]) * (b[3] - b[1])) / 2, gap = (o.gap || 4) * P.u, n = floor(r * 2 / gap);
      g.save(); trace(g, pts, false); g.clip();
      for (i = 0; i < n; i++) {
        if (H(seed, i) < 0.22) continue;
        d = -r + i * gap + (H(seed, i + 50) - 0.5) * gap * 0.5; j = r * (0.5 + 0.5 * H(seed, i + 90));
        P.line(g, [cx - s * d - c * j, cy + c * d - s * j, cx - s * d + c * j * (0.6 + 0.4 * H(seed, i + 130)), cy + c * d + s * j], col, 1.1, o.a == null ? 0.5 : o.a, seed + i);
      }
      g.restore();
    };
    /** one loaded touch of the brush: a leaf-shaped mark `len` long, `wid` wide, at angle `ang` (cheap: one fill) */
    function mark(g, x, y, len, wid, ang, col) {
      var c = cos(ang) * len / 2, s = sin(ang) * len / 2, nx = -sin(ang) * wid, ny = cos(ang) * wid;
      if (col) g.fillStyle = col;
      g.beginPath(); g.moveTo(x - c, y - s); g.quadraticCurveTo(x + nx, y + ny, x + c, y + s); g.quadraticCurveTo(x - nx * 0.7, y - ny * 0.7, x - c, y - s); g.fill();
    }
    P.mark = function (g, x, y, len, wid, ang, col) { bk('mark'); mark(g, x, y, len, wid, ang, col); };

    /* ---- BAKE: the scratch pass (paint plain, cut by a bristle mask, lay down) ---- */
    var SCc = null, SC = null, TCc = null, TC = null;
    function scratch(w, h, one) {                            // one: only SC is wanted
      if (!SCc) { SCc = mk(4, 4); SC = SCc.getContext('2d'); TCc = mk(4, 4); TC = TCc.getContext('2d'); }
      if (SCc.width < w || SCc.height < h) { SCc.width = max(SCc.width, w); SCc.height = max(SCc.height, h); }
      if (!one && (TCc.width < w || TCc.height < h)) { TCc.width = max(TCc.width, w); TCc.height = max(TCc.height, h); }
    }
    function clean(s) { s.setTransform(1, 0, 0, 1, 0, 0); s.globalAlpha = 1; s.globalCompositeOperation = 'source-over'; }
    /* fn(s) paints on a scratch canvas no larger than the box bb (in g's units), a bristle mask cuts it, and it is laid on g.
       The scratch is the size of the box, never of the whole strip: a canvas that has been read from is copied whole the
       next time it is drawn on, and a strip is millions of pixels (27 crowns on Maple Street cost 69 ms that way) */
    function pass(g, den, fn, bb) {
      var c = g.canvas, m = g.getTransform(), x = floor(bb[0] * m.a + m.e) - 2, y = floor(bb[1] * m.d + m.f) - 2, w = Math.ceil((bb[2] - bb[0]) * m.a) + 4, h = Math.ceil((bb[3] - bb[1]) * m.d) + 4;
      if (x < 0) { w += x; x = 0; } if (y < 0) { h += y; y = 0; }
      w = min(w, c.width - x); h = min(h, c.height - y); if (w <= 0 || h <= 0) return;
      scratch(w, h, true);
      clean(SC); SC.clearRect(0, 0, w, h);
      SC.save(); SC.beginPath(); SC.rect(0, 0, w, h); SC.clip(); SC.setTransform(m.a, m.b, m.c, m.d, m.e - x, m.f - y); fn(SC); SC.restore();
      clean(SC); SC.globalCompositeOperation = 'destination-in'; SC.fillStyle = pat(SC, masks[den]); SC.translate(shift - x, -y); SC.fillRect(x - shift, y, w, h); clean(SC);   // the mask keeps its place on the art
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(SCc, 0, 0, w, h, x, y, w, h); g.restore();
    }
    /** short marks scattered in an ellipse: leaves, grass, petals. o.col(x, y, q, d) picks the colour */
    function marks(s, cx, cy, rx, ry, n, o) {
      var r = stream(o.seed || 1), i, a, d, x, y, an;
      for (i = 0; i < n; i++) {
        a = r() * TAU; d = sqrt(r()); x = cx + cos(a) * d * rx; y = cy + sin(a) * d * ry;
        an = (o.ang == null ? a + PI / 2 : o.ang) + (r() - 0.5) * (o.spread == null ? 1.3 : o.spread);
        s.fillStyle = o.col(x, y, r(), d); s.globalAlpha = 0.78 + 0.22 * r();
        mark(s, x, y, o.len * (0.6 + 0.8 * r()), o.w * (0.7 + 0.6 * r()), an);
      }
      s.globalAlpha = 1;
    }
    /** FOLIAGE: a torn dark mass, leaf marks picked by where the sun reaches (dry, then loaded), loaded lights on the sunny shoulder.
     *  clumps = [[cx, cy, rx, ry], ...]; pal = { under, mid, mid2, lit, rim, cool };
     *  o = { gl: [cx, cy, rx, ry] the centre and radii of the WHOLE crown: one light for all of it (without it every clump
     *        lights itself and the tree reads as popcorn), len (10) and w (5.6): leaf mark size in units, d (30): units^2 per leaf, rd (90): per light, rim: 0 = no lights } */
    P.foliage = function (g, cl, pal, seed, o) {
      bk('foliage'); o = o || {};
      var i, c, bb = [1e9, 1e9, -1e9, -1e9], len = o.len || 10, wd = o.w || 5.6, k = 1, G = o.gl;
      for (i = 0; i < cl.length; i++) { c = cl[i]; bb = [min(bb[0], c[0] - c[2] * 1.5), min(bb[1], c[1] - c[3] * 1.5), max(bb[2], c[0] + c[2] * 1.5), max(bb[3], c[1] + c[3] * 1.5)]; }
      function glob(x, y) { return G ? (G[0] - x) / G[2] * 0.58 + (G[1] - y) / G[3] * 0.81 : 0; }
      function lit(c, x, y, q) { return ((c[0] - x) / c[2] * 0.58 + (c[1] - y) / c[3] * 0.81) * (G ? 0.6 : 1) + glob(x, y) * 0.62 + (q - 0.5) * 0.36; }
      function body(s) {
        var j;
        for (j = 0; j < cl.length; j++) (function (c, n) {
          marks(s, c[0], c[1], c[2] * 0.98, c[3] * 0.98, c[2] * c[3] / (o.d || 30), { len: len * k, w: wd * k, seed: seed + n * 7 + 1, spread: 0.7,
            col: function (x, y, q) { var l = lit(c, x, y, q); return l > 0.42 ? pal.lit : l > 0 ? pal.mid : l > -0.42 ? pal.mid2 : q < 0.45 ? pal.cool : pal.under; } });
        })(cl[j], j);
      }
      for (i = 0; i < cl.length; i++) {                     // 1. the dark mass with a torn leafy edge: no clump keeps a clean contour
        c = cl[i]; var r = stream(seed + i * 7 + 5), j, a, n = (c[2] + c[3]) * 0.6;
        g.fillStyle = i % 3 === 1 ? pal.mid2 : pal.under; trace(g, P.blobPts(c[0], c[1], c[2] * 0.93, c[3] * 0.93, seed + i * 7, 17, 0.2), true); g.fill();
        for (j = 0; j < n; j++) { a = r() * TAU; mark(g, c[0] + cos(a) * c[2] * (0.86 + r() * 0.24), c[1] + sin(a) * c[3] * (0.86 + r() * 0.24), len * (0.9 + r() * 0.7), wd * (0.8 + r() * 0.6), a + PI / 2 + (r() - 0.5) * 1.1); }
      }
      k = 1.35; pass(g, 'dry', body, bb);                    // 2. every leaf twice: wide and dry ...
      k = 0.9; body(g);                                      //    ... then its loaded core
      if (o.rim !== 0) for (i = 0; i < cl.length; i++) {     // 3. the lights, crowded on the sunny shoulder
        c = cl[i];
        marks(g, c[0] - c[2] * 0.42, c[1] - c[3] * 0.56, c[2] * 0.52, c[3] * 0.36, c[2] * c[3] / (o.rd || 90) * SS.clamp(0.55 + glob(c[0], c[1]) * 1.1, 0.12, 1.5), { len: len * 0.95, w: wd * 0.8, seed: seed + i * 7 + 2, spread: 0.7, ang: -0.6,
          col: function (x, y, q) { return q < 0.62 ? pal.rim : pal.lit; } });
      }
    };

    /* ---- FRAME: the soft dab (air, haze, lamp pools, steam). One cached 64 px sprite per colour ---- */
    var dabC = {}, dabKeys = [], DAB_CAP = 64;
    function dabSpr(col) {
      var c = dabC[col], g, gr, q, old;
      if (c) return c;
      if (dabKeys.length >= DAB_CAP) { old = dabKeys.shift(); dabC[old].width = 0; delete dabC[old]; }
      c = dabC[col] = mk(64, 64); dabKeys.push(col); g = c.getContext('2d'); gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); q = rgb(col).join(',');
      gr.addColorStop(0, 'rgba(' + q + ',1)'); gr.addColorStop(0.3, 'rgba(' + q + ',.8)'); gr.addColorStop(0.62, 'rgba(' + q + ',.32)');
      gr.addColorStop(0.85, 'rgba(' + q + ',.07)'); gr.addColorStop(1, 'rgba(' + q + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      return c;
    }
    /** FRAME. one soft blob of colour, radii rx, ry, strength a (one drawImage; the sprite is made on a colour's first use) */
    function dab(g, col, x, y, rx, ry, a) { ry = ry || rx; g.globalAlpha = a == null ? 1 : a; g.drawImage(dabSpr(col), x - rx, y - ry, rx * 2, ry * 2); g.globalAlpha = 1; }
    P.dab = dab;
    /** BAKE (sky and far plane only). an edgeless wet passage: n soft multiply dabs in the box, denser toward the top if `top` */
    P.wet = function (g, x, y, w, h, col, a, n, seed, top) {
      bk('wet');
      var i, t, r = max(w, h);
      g.globalCompositeOperation = 'multiply';
      for (i = 0; i < n; i++) {
        t = H(seed, i + 40); if (top) t *= t;
        dab(g, col, x + w * H(seed, i), y + h * t, r * (0.12 + 0.14 * H(seed, i + 80)), h * (0.3 + 0.4 * H(seed, i + 120)), a * (0.5 + 0.5 * H(seed, i + 160)));
      }
      g.globalCompositeOperation = 'source-over';
    };
    /** BAKE (sky and far plane only). lifts a wash back toward paper with a soft edge: cloud tops, a sheen */
    P.lift = function (g, x, y, rx, ry, a) { bk('lift'); dab(g, A.paper, x, y, rx, ry, a == null ? 0.6 : a); };
    /** BAKE. the warm air of the sunny corner: soft cream dabs thickest toward the upper left of the box. Bake it small
     *  (a quarter-size canvas loses nothing), blit it as its own pass and fade it with the sun. a = strength (1; keep the
     *  blit at 15% or less of the picture) */
    P.veil = function (g, x, y, w, h, seed, a) {
      bk('veil');
      var r = stream(seed || 300), i; a = a == null ? 1 : a;
      for (i = 0; i < 26; i++) dab(g, A.veil, x - w * 0.05 + r() * w * 0.55 * r(), y - h * 0.06 + r() * h * 0.7 * r(), w * (0.17 + r() * 0.19), h * (0.24 + r() * 0.26), 0.075 * a);
      for (i = 0; i < 5; i++) dab(g, A.veil, x + i * w * 0.18, y + h * (0.06 + i * 0.11), w * 0.08, h * 0.48, 0.05 * a);
    };
    /** BAKE. paper tooth over a finished picture, last, as plain tile copies (ten times cheaper than a pattern fill).
     *  mul: true for opaque pictures (a multiply), else a two-tone grain kept inside the paint's alpha. a default 0.3 / 0.35 */
    P.tooth = P.toothBlit = function (g, a, mulp) {
      bk('tooth');
      var m = g.getTransform(), x, y, w = g.canvas.width, h = g.canvas.height, t = mulp ? tToothMul : tToothA;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = mulp ? 'multiply' : 'source-atop'; g.globalAlpha = a == null ? (mulp ? 0.35 : 0.3) : a;
      for (y = 0; y < h; y += T) for (x = shift; x < w; x += T) g.drawImage(t, x, y);
      g.setTransform(m); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    };

    /* ---- BAKE: sign-writer's letters. Brush strokes from a table, not a font: [advance, stroke, stroke...] in a box 1 tall ---- */
    var GLYPH = {
      A: [0.72, [0, 1, 0.36, 0, 0.72, 1], [0.16, 0.64, 0.56, 0.64]],
      B: [0.64, [0, 1, 0, 0, 0.34, 0, 0.52, 0.12, 0.52, 0.36, 0.34, 0.48, 0, 0.48], [0.34, 0.48, 0.58, 0.62, 0.6, 0.86, 0.38, 1, 0, 1]],
      C: [0.62, [0.58, 0.16, 0.36, 0, 0.12, 0.12, 0, 0.5, 0.12, 0.88, 0.36, 1, 0.6, 0.84]],
      D: [0.66, [0, 0, 0, 1], [0, 0, 0.3, 0.02, 0.58, 0.22, 0.64, 0.5, 0.58, 0.8, 0.3, 0.98, 0, 1]],
      E: [0.58, [0.5, 0, 0, 0, 0, 1, 0.52, 1], [0, 0.5, 0.4, 0.5]],
      F: [0.54, [0.5, 0, 0, 0, 0, 1], [0, 0.5, 0.38, 0.5]],
      G: [0.68, [0.6, 0.16, 0.36, 0, 0.12, 0.12, 0, 0.5, 0.12, 0.88, 0.36, 1, 0.62, 0.86, 0.62, 0.54, 0.36, 0.54]],
      H: [0.68, [0, 0, 0, 1], [0.64, 0, 0.64, 1], [0, 0.5, 0.64, 0.5]],
      I: [0.14, [0.07, 0, 0.07, 1]],
      J: [0.5, [0.44, 0, 0.44, 0.74, 0.34, 0.94, 0.18, 1, 0.02, 0.88]],
      K: [0.64, [0, 0, 0, 1], [0.58, 0, 0.02, 0.56], [0.2, 0.4, 0.62, 1]],
      L: [0.56, [0, 0, 0, 1, 0.5, 1]],
      M: [0.86, [0, 1, 0.04, 0, 0.42, 0.62, 0.8, 0, 0.84, 1]],
      N: [0.7, [0, 1, 0, 0, 0.66, 1, 0.66, 0]],
      O: [0.72, [0.36, 0, 0.1, 0.14, 0, 0.5, 0.1, 0.86, 0.36, 1, 0.62, 0.86, 0.72, 0.5, 0.62, 0.14, 0.36, 0]],
      P: [0.6, [0, 1, 0, 0, 0.36, 0, 0.56, 0.14, 0.56, 0.38, 0.36, 0.52, 0, 0.52]],
      Q: [0.72, [0.36, 0, 0.1, 0.14, 0, 0.5, 0.1, 0.86, 0.36, 1, 0.62, 0.86, 0.72, 0.5, 0.62, 0.14, 0.36, 0], [0.44, 0.72, 0.74, 1.04]],
      R: [0.64, [0, 1, 0, 0, 0.36, 0, 0.56, 0.14, 0.56, 0.36, 0.36, 0.5, 0, 0.5], [0.3, 0.5, 0.6, 1]],
      S: [0.6, [0.54, 0.14, 0.32, 0, 0.08, 0.1, 0.04, 0.32, 0.28, 0.48, 0.52, 0.64, 0.56, 0.86, 0.32, 1, 0.02, 0.86]],
      T: [0.62, [0, 0, 0.62, 0], [0.31, 0, 0.31, 1]],
      U: [0.66, [0, 0, 0, 0.72, 0.12, 0.94, 0.32, 1, 0.52, 0.94, 0.64, 0.72, 0.64, 0]],
      V: [0.68, [0, 0, 0.34, 1, 0.68, 0]],
      W: [0.94, [0, 0, 0.22, 1, 0.47, 0.3, 0.72, 1, 0.94, 0]],
      X: [0.64, [0, 0, 0.64, 1], [0.62, 0, 0.02, 1]],
      Y: [0.64, [0, 0, 0.32, 0.5, 0.64, 0], [0.32, 0.5, 0.32, 1]],
      Z: [0.62, [0.02, 0, 0.6, 0, 0, 1, 0.62, 1]],
      '0': [0.6, [0.3, 0, 0.08, 0.14, 0, 0.5, 0.08, 0.86, 0.3, 1, 0.5, 0.86, 0.58, 0.5, 0.5, 0.14, 0.3, 0]],
      '1': [0.36, [0.02, 0.2, 0.26, 0, 0.26, 1]],
      '2': [0.6, [0.04, 0.2, 0.22, 0.02, 0.42, 0.02, 0.56, 0.2, 0.52, 0.42, 0.02, 1, 0.6, 1]],
      '3': [0.58, [0.04, 0.12, 0.28, 0, 0.5, 0.1, 0.52, 0.32, 0.3, 0.47, 0.54, 0.62, 0.56, 0.86, 0.32, 1, 0.02, 0.88]],
      '4': [0.62, [0.44, 1, 0.44, 0, 0, 0.66, 0.6, 0.66]],
      '5': [0.6, [0.52, 0, 0.1, 0, 0.04, 0.44, 0.3, 0.38, 0.54, 0.52, 0.56, 0.78, 0.34, 1, 0.02, 0.9]],
      '6': [0.6, [0.5, 0.06, 0.28, 0, 0.1, 0.16, 0.02, 0.5, 0.06, 0.84, 0.28, 1, 0.5, 0.88, 0.56, 0.68, 0.46, 0.5, 0.26, 0.44, 0.06, 0.58]],
      '7': [0.56, [0, 0, 0.56, 0, 0.2, 1]],
      '8': [0.6, [0.3, 0.47, 0.1, 0.36, 0.08, 0.14, 0.3, 0, 0.52, 0.14, 0.5, 0.36, 0.3, 0.47, 0.06, 0.62, 0.04, 0.86, 0.3, 1, 0.56, 0.86, 0.54, 0.62, 0.3, 0.47]],
      '9': [0.6, [0.54, 0.42, 0.34, 0.56, 0.14, 0.5, 0.04, 0.32, 0.1, 0.12, 0.32, 0, 0.54, 0.16, 0.58, 0.5, 0.5, 0.84, 0.32, 1, 0.1, 0.94]],
      '$': [0.6, [0.54, 0.14, 0.32, 0, 0.08, 0.1, 0.04, 0.32, 0.28, 0.48, 0.52, 0.64, 0.56, 0.86, 0.32, 1, 0.02, 0.86], [0.3, -0.1, 0.3, 1.1]],
      '\u00a2': [0.5, [0.46, 0.36, 0.26, 0.26, 0.06, 0.42, 0.04, 0.68, 0.24, 0.86, 0.46, 0.78], [0.26, 0.1, 0.24, 1.02]],
      '.': [0.16, [0.06, 0.96, 0.07, 1]], ',': [0.18, [0.1, 0.9, 0.04, 1.14]], ':': [0.16, [0.06, 0.36, 0.07, 0.4], [0.06, 0.96, 0.07, 1]],
      '!': [0.18, [0.08, 0, 0.08, 0.68], [0.08, 0.96, 0.09, 1]], "'": [0.2, [0.1, 0, 0.04, 0.26]],
      '?': [0.54, [0.04, 0.2, 0.2, 0.02, 0.4, 0.04, 0.5, 0.22, 0.42, 0.42, 0.26, 0.54, 0.26, 0.7], [0.26, 0.96, 0.27, 1]],
      '&': [0.74, [0.7, 1, 0.2, 0.3, 0.2, 0.12, 0.34, 0, 0.48, 0.12, 0.46, 0.3, 0.06, 0.66, 0.06, 0.86, 0.26, 1, 0.48, 0.92, 0.7, 0.56]],
      '-': [0.4, [0.02, 0.56, 0.38, 0.56]], '+': [0.5, [0, 0.54, 0.5, 0.54], [0.25, 0.3, 0.25, 0.78]], '/': [0.46, [0.44, 0, 0.02, 1]],
      '%': [0.74, [0.62, 0, 0.1, 1], [0.14, 0.04, 0.04, 0.16, 0.14, 0.3, 0.26, 0.18, 0.14, 0.04], [0.6, 0.7, 0.5, 0.82, 0.6, 0.96, 0.72, 0.84, 0.6, 0.7]],
      ' ': [0.36]
    };
    function glyph(ch) {
      var gl = GLYPH[ch] || GLYPH[ch.toUpperCase()];
      if (!gl) { if (!warned['glyph' + ch]) { warned['glyph' + ch] = 1; console.warn('[SS.Paint] no brush letter for "' + ch + '": add it to GLYPH in js/paint.js'); } gl = GLYPH[' ']; }
      return gl;
    }
    /** the width text() will take, in the units of `size` (pure: no canvas, no measureText) */
    P.textW = function (str, size) { var i, w = 0; str = String(str); for (i = 0; i < str.length; i++) w += (glyph(str.charAt(i))[0] + 0.2) * size; return w - 0.2 * size; };
    /* A letter is laid with a flat brush held at about 30 degrees: every stroke is drawn three times along the brush's edge,
     * so uprights come out heavier than bars and the ends are cut on the slant. Turns under about 70 degrees are rounded by
     * the brush (an O is round, never an octagon); sharper ones stay corners. No font, no stroke round a letter. */
    var NX = cos(-0.52), NY = sin(-0.52);
    function lpath(pth, st, x, y, size, sx, c, s) {
      var n = st.length >> 1, X = [], Y = [], i, j, k, px, py, ax, ay, bx, by;
      for (i = 0; i < n; i++) { px = st[i * 2] * size * sx; py = (st[i * 2 + 1] - 1) * size; X[i] = x + px * c - py * s; Y[i] = y + px * s + py * c; }
      if (n > 3 && Math.abs(X[0] - X[n - 1]) + Math.abs(Y[0] - Y[n - 1]) < size * 0.01) {            // a closed ring: round all the way
        n--; pth.moveTo((X[0] + X[1]) / 2, (Y[0] + Y[1]) / 2);
        for (i = 1; i <= n; i++) { j = i % n; k = (i + 1) % n; pth.quadraticCurveTo(X[j], Y[j], (X[j] + X[k]) / 2, (Y[j] + Y[k]) / 2); }
        pth.closePath(); return;
      }
      pth.moveTo(X[0], Y[0]);
      for (i = 1; i < n - 1; i++) {
        ax = X[i] - X[i - 1]; ay = Y[i] - Y[i - 1]; bx = X[i + 1] - X[i]; by = Y[i + 1] - Y[i];
        if (ax * bx + ay * by > 0.3 * sqrt((ax * ax + ay * ay) * (bx * bx + by * by))) pth.quadraticCurveTo(X[i], Y[i], (X[i] + X[i + 1]) / 2, (Y[i] + Y[i + 1]) / 2);
        else pth.lineTo(X[i], Y[i]);
      }
      pth.lineTo(X[n - 1], Y[n - 1]);
    }
    /** every stroke of `str` as one path: the hand's jitter (baseline, tilt, width) is per letter and seeded */
    function lettersPath(str, x, y, size, seed, jit) {
      var pth = new Path2D(), i, k, gl, dy, rot, sx;
      for (i = 0; i < str.length; i++) {
        gl = glyph(str.charAt(i)); dy = (H(seed, i) - 0.5) * 0.09 * size * jit; rot = (H(seed, i + 40) - 0.5) * 0.09 * jit; sx = 1 + (H(seed, i + 80) - 0.5) * 0.12 * jit;
        for (k = 1; k < gl.length; k++) lpath(pth, gl[k], x, y + dy, size, sx, cos(rot), sin(rot));
        x += (gl[0] * sx + 0.2) * size;
      }
      return pth;
    }
    function brush(g, pth, col, size, bold, ox, oy) {
      var w = size * bold * 0.36, i;
      g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col; g.lineWidth = size * bold * 0.5;
      for (i = -1; i <= 1; i++) { g.save(); g.translate(ox + NX * w * i, oy + NY * w * i); g.stroke(pth); g.restore(); }
    }
    /** LETTERING for signs, stamps, tags and slates: every letter is brush strokes from the table, with a block shade behind.
     *  (x, y) = left end of the baseline. Lower case is drawn as capitals. Returns the width.
     *  o = { size (units, 12), fill (ink), block: the shade's colour (default shaded(fill, 1.3); 0 = none), bold: the
     *        upright's weight as a part of size (0.17), jitter: 0..1 the hand (1), seed, align: 'left' | 'center' | 'right' }
     *  The characters it can letter are Paint.GLYPHS; any other is skipped with one console warning. */
    P.text = function (g, str, x, y, o) {
      bk('text'); o = o || {}; str = String(str);
      var size = o.size || 12, fill = o.fill || A.ink, w = P.textW(str, size), bold = o.bold || 0.17, pth;
      if (o.align === 'center') x -= w / 2; else if (o.align === 'right') x -= w;
      pth = lettersPath(str, x, y, size, o.seed || 3, o.jitter == null ? 1 : o.jitter);
      if (o.block !== 0 && o.block !== false) brush(g, pth, o.block || shaded(fill, 1.3), size, bold, size * 0.07, size * 0.085);
      brush(g, pth, fill, size, bold, 0, 0);
      return w;
    };
    /* FRAME. live numbers (the price, a count, the clock) in the same brush letters, from cached glyph sprites */
    var glyC = {}, glyKeys = [], GLY_CAP = 200;
    function glyphSpr(ch, px, fill, block, bold) {
      var k = ch + px + fill + block + bold, s = glyC[k], gl, g, c, pad, old, pth;
      if (s) return s;
      if (glyKeys.length >= GLY_CAP) { old = glyKeys.shift(); glyC[old].c.width = 0; delete glyC[old]; }
      gl = glyph(ch); pad = Math.ceil(px * (bold + 0.1)) + 1;
      c = mk(gl[0] * px + pad * 2, px * 1.3 + pad * 2); g = c.getContext('2d');
      pth = lettersPath(ch, pad, pad + px * 1.1, px, ch.charCodeAt(0), 0.6);
      if (block) brush(g, pth, block, px, bold, px * 0.07, px * 0.085);
      brush(g, pth, fill, px, bold, 0, 0);
      glyKeys.push(k);
      return (glyC[k] = { c: c, pad: pad / px, w: c.width / px, h: c.height / px });
    }
    /** FRAME. draws `str` with its baseline's left end at (x, y), `size` units tall; returns the width. One drawImage per
     *  character; a sprite is painted the first time a character is seen at a size and colour (a sign change: under 2 ms).
     *  style = { fill (ink), block: shade colour (none), bold (0.17), align: 'left' | 'center' | 'right',
     *            z: device px per unit of ctx (default SS.view.dpr): pass the scale you draw at, or the letters blur.
     *            A number that springs in size: draw at ONE size and scale ctx, or every frame paints new sprites } */
    P.glyphs = function (ctx, str, x, y, size, style) {
      style = style || {}; str = String(str);
      var z = style.z || (SS.view && SS.view.dpr) || 1, px = max(4, round(size * z)), fill = style.fill || A.ink, block = style.block || '', bold = style.bold || 0.17, w = P.textW(str, size), i, s, ch;
      if (style.align === 'center') x -= w / 2; else if (style.align === 'right') x -= w;
      for (i = 0; i < str.length; i++) {
        ch = str.charAt(i);
        if (ch !== ' ') { s = glyphSpr(ch, px, fill, block, bold); ctx.drawImage(s.c, x - s.pad * size, y - (1.1 + s.pad) * size, s.w * size, s.h * size); }
        x += (glyph(ch)[0] + 0.2) * size;
      }
      return w;
    };

    /* ---- BAKE: light on a finished sprite ---- */
    /** LIGHT ON A LIVING SPRITE, after it is painted and before it is cached. Composite blits only, no read-back:
     *  the outermost band of the silhouette crumbles like a dry brush; a warm rim sits on the sun side (upper left) and dies
     *  away down the figure; a cool violet core sits on the far side; short dry marks of the light's colour lie on cloth and hair.
     *  NOT A HALO: the rim is per material, sun side only, and never goes all the way round.
     *  NOT A STREAK: the marks are short, each material has its own direction and they are cut to that material's outline,
     *  so nothing runs from hat to hair to shirt.
     *  o = { rim: 0..1 the sun-side rim (0.5). skin 0.35 · light and mid clothes 0.5 · dark clothes 0.3 · light hair 0.25 ·
     *             fur 0.3 · DARK HAIR 0 · lemon things 0 · at dusk half · at night 0,
     *        tex: 0..1 the scumble (0.17; it is laid at half that). Clothes, hair and fur only: 0 on skin and on lemon,
     *        dir: the marks' direction in the sprite's own units, radians (0 = along x, PI / 2 = straight down). Default:
     *             down the hang of the cloth and the fall of the hair, each material leaning its own few degrees; a shape
     *             much wider than tall (a brim, a strap, a hem) takes them along its length,
     *        shade: 0..1 the cool turn (0.2; 0 = none). 0 on lemon and gold: yellow never goes violet,
     *        mat: [{ pts, soft, rim, tex, dir, shade }, ...] the materials inside one sprite. Inside the outline `pts` (in the
     *             units the sprite was painted in, later entries on top) rim, tex, dir and shade take these values instead of
     *             the ones above. A head: { rim: 0.35, tex: 0, mat: [{ pts: hair, soft: true, rim: 0, tex: 0.2, dir: 1.2 }] },
     *        rimHex: the sun (Paint.anchor.rim; Paint.anchor.rimGold at golden hour), w: rim width in the sprite's units (1.6),
     *        fade: [from, to] as parts of the sprite's height: the rim dies away between them (default [0.3, 0.8]: widest
     *              on the crown and the shoulder, gone by the hip; 0 = no fade, for a sprite that is all head),
     *        crumb: CSS px of edge that crumbles (0.55; 0 = keep the edge),
     *        m: the transform the sprite was painted under, if its context no longer holds it } */
    P.lightSprite = function (c, o) {
      bk('lightSprite'); o = o || {};
      var g = c.getContext('2d'), M = o.m || g.getTransform(), w = c.width, h = c.height, d = max(1, (o.w || 1.6) * sqrt(Math.abs(M.a * M.d - M.b * M.c))), rim = o.rimHex || A.rim;
      var ra = o.rim == null ? 0.5 : o.rim, tex = o.tex == null ? 0.17 : o.tex, sh = o.shade == null ? 0.2 : o.shade, mat = o.mat || [], fade = o.fade == null ? [0.3, 0.8] : o.fade, e, gr, q, i, z;
      function zoned(key, base) { var i; for (i = 0; i < mat.length; i++) if (mat[i][key] != null && mat[i][key] !== base) return true; return false; }   // a material that asks for what the sprite already has costs nothing
      function any(key, base) { var i; if (base > 0) return true; for (i = 0; i < mat.length; i++) if (mat[i][key] > 0) return true; return false; }
      function tileOn(s, t) { var x, y; for (y = 0; y < h; y += T) for (x = 0; x < w; x += T) s.drawImage(t, x, y); }   // plain copies on the pixel grid: far cheaper than a pattern fill
      function lay(key, base, k) {                           // TC holds a layer at full strength: lay it on the sprite, `base` strong, each material at its own strength
        var i, z;
        if (zoned(key, base)) {                              // SC = the strength as alpha: the base everywhere, each material's value inside its outline, later ones on top
          clean(SC); SC.globalCompositeOperation = 'copy'; SC.fillStyle = 'rgba(0,0,0,' + min(1, base * k) + ')'; SC.fillRect(0, 0, w, h);   // gate: an alpha mask, never seen
          SC.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
          for (i = 0; i < mat.length; i++) {
            z = mat[i]; if (z[key] == null) continue;
            trace(SC, z.pts, z.soft); SC.globalCompositeOperation = 'destination-out'; SC.fillStyle = A.ink; SC.fill();
            if (z[key] > 0) { SC.globalCompositeOperation = 'source-over'; SC.fillStyle = 'rgba(0,0,0,' + min(1, z[key] * k) + ')'; SC.fill(); }   // gate: an alpha mask
          }
          clean(TC); TC.globalCompositeOperation = 'destination-in'; TC.drawImage(SCc, 0, 0, w, h, 0, 0, w, h);
          g.globalAlpha = 1;
        } else g.globalAlpha = min(1, base * k);
        g.drawImage(TCc, 0, 0, w, h, 0, 0, w, h); g.globalAlpha = 1;
      }
      function band(dx, dy, col, den, fd) {                  // the sprite's alpha minus its own shifted alpha: a band on one side, into TC
        clean(TC); TC.globalCompositeOperation = 'copy'; TC.drawImage(c, 0, 0);
        TC.globalCompositeOperation = 'destination-out'; TC.drawImage(c, dx, dy); if (den) TC.drawImage(c, dx, dy);   // the rim twice: once leaves a faint ring of light all round (a halo)
        TC.globalCompositeOperation = 'source-in'; TC.fillStyle = col;
        if (fd) { q = rgb(col); gr = TC.createLinearGradient(0, h * fd[0], 0, h * fd[1]); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(' + q[0] + ',' + q[1] + ',' + q[2] + ',0)'); TC.fillStyle = gr; }
        TC.fillRect(0, 0, w, h);
        if (den) { TC.globalCompositeOperation = 'destination-in'; tileOn(TC, masks[den]); }
      }
      /* which way the brush went over a material: down the hang or the fall (each one leaning its own few degrees, so two
         materials never share a line), or along a shape much wider than it is tall. A mirrored sprite mirrors it */
      function way(dir, pts, n) {
        var b;
        if (dir == null) { b = pts ? box(pts) : null; dir = b && b[2] - b[0] > 1.8 * (b[3] - b[1]) ? (H(n, 61) - 0.5) * 0.3 : PI / 2 + (H(n, 62) - 0.5) * 0.56 + (pts ? 0 : -0.1); }
        return M.a < 0 ? PI - dir : dir;
      }
      function scumble(s, a, dir) { s.beginPath(); s.rect(0, 0, w, h); patPaint(s, tScum, dir, min(1, a * 0.5), 0, true); }   // half of what `tex` asked: the marks are seen as paint, not as weather
      scratch(w, h);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      if (o.crumb !== 0) {                                   // the dry edge: half of the outermost band is left out, as the hairs of a dry brush leave it
        e = (o.crumb || 0.55) * P.px;                         // not rounded: under one device pixel the edge only thins, so a thin limb is never cut through
        clean(TC); TC.globalCompositeOperation = 'copy'; TC.drawImage(c, e, e);
        TC.globalCompositeOperation = 'destination-in'; TC.drawImage(c, -e, -e);                              // the sprite less its outermost band
        TC.globalCompositeOperation = 'source-over'; tileOn(TC, masks.dry);
        g.globalCompositeOperation = 'destination-in'; g.drawImage(TCc, 0, 0, w, h, 0, 0, w, h);
      }
      g.globalCompositeOperation = 'source-atop';
      if (any('tex', tex)) {                                 // the scumble: short dry marks in the light's colour and a thin violet
        if (!zoned('tex', tex) && !zoned('dir', o.dir)) scumble(g, tex, way(o.dir, null, 0));   // one material: straight onto the sprite
        else {                                               // each material's marks go its own way and stop at its own outline
          clean(TC); TC.clearRect(0, 0, w, h);
          if (tex > 0) scumble(TC, tex, way(o.dir, null, 0));
          for (i = 0; i < mat.length; i++) {
            z = mat[i]; if (z.tex == null) continue;
            TC.save(); TC.setTransform(M.a, M.b, M.c, M.d, M.e, M.f); trace(TC, z.pts, z.soft); TC.clip(); TC.setTransform(1, 0, 0, 1, 0, 0);
            TC.clearRect(0, 0, w, h); if (z.tex > 0) scumble(TC, z.tex, way(z.dir, z.pts, i + 1));
            TC.restore();
          }
          g.drawImage(TCc, 0, 0, w, h, 0, 0, w, h);
        }
      }
      if (any('shade', sh)) {                                // the form turns from the sun: a firm cool core on the far edge and one soft violet turn, as one layer
        band(-d * 1.2, -d * 0.85, A.shadeDeep, null, null);
        TC.globalCompositeOperation = 'source-over'; dab(TC, A.shadeDeep, w * 0.9, h * 0.86, w * 0.6, h * 0.7, 0.66);
        lay('shade', sh, 1.5);
      }
      if (any('rim', ra)) { band(d, d * 0.72, rim, 'full', fade); lay('rim', ra, 1); }   // the warm rim: one loaded edge, broken by the hairs, dying away down the figure
      g.restore();
    };
    /** RE-LIGHT: draws `src` into g (a canvas of the same size) toned for the light L = Paint.light(env), or L.p for people:
     *  a multiply by L.mul at strength k, kept inside src's own alpha, then a lift toward L.lift at L.liftA * k.
     *  The one way art is re-lit. opaque: true skips the edge work for a picture with no alpha (2 blits instead of 7) */
    P.tone = function (g, src, L, k, opaque) {
      bk('tone'); k = k == null ? 1 : k;
      var w = src.width, h = src.height, i;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.drawImage(src, 0, 0);
      if (L && L.mul && k > 0) {
        // a multiply fills the uncovered part of a half-covered pixel with its own colour: thicken soft edges first (the
        // colour stays, alpha goes toward 1), multiply, then cut back to the true alpha, or dark art gets a pale fringe at night
        if (!opaque) { g.globalCompositeOperation = 'source-over'; for (i = 0; i < 4; i++) g.drawImage(g.canvas, 0, 0); }
        g.globalCompositeOperation = 'multiply'; g.globalAlpha = k; g.fillStyle = L.mul; g.fillRect(0, 0, w, h);
        if (!opaque) { g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(src, 0, 0); }
      }
      if (L && L.liftA > 0 && k > 0) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = L.liftA * k; g.fillStyle = L.lift; g.fillRect(0, 0, w, h); }
      g.restore();
    };
    /** the opaque paper tile as a data URL, for CSS (--paper-tex), so the page and the canvas share one paper.
     *  px = the tile's size in device px (192 x the pixel density; rounded up to fit the grain); a = how strong the tooth
     *  is (0.5: behind text it has to stay quiet; a scene's own tooth is 0.35). Touches `document` only when called */
    var paperC = {};
    P.paperURL = function (px, a) {
      var ts = max(1, round((px || 192) / 192)), S = Math.ceil((px || 192) / (16 * ts)) * 16 * ts, k = a == null ? 0.5 : a, th, pp, tt;
      if (paperC[S + '|' + k]) return paperC[S + '|' + k];
      th = toothField(S, ts); pp = rgb(A.paper);
      return (paperC[S + '|' + k] = tile(S, function (i) { tt = 255 + (th[i] * 44 - 17) * k; return [pp[0] * min(255, tt + 4 * k) / 255, pp[1] * min(255, tt + k) / 255, pp[2] * min(255, tt - 5 * k) / 255, 255]; }).toDataURL('image/png'));
    };

    /* ---- FRAME ---- */
    /** FRAME. the contact shadow under anything standing on the ground: x, y = where it touches (screen px), w = its width.
     *  env = SS.env (dayT and weather decide the lean and the strength). One drawImage of one baked violet ellipse with a
     *  dragged edge (made on the first call, 256 x 72 px): no blur, no ink. 40% in rain, a soft pool at night.
     *  SS.ART.shadow forwards here. */
    var shC = null;
    function shadowSpr() {
      var g, r = stream(7), i, a, x, y;
      shC = mk(256, 72); g = shC.getContext('2d'); g.fillStyle = A.shadeDeep;
      trace(g, P.blobPts(128, 36, 110, 25, 7, 18, 0.05), true); g.fill();
      for (i = 0; i < 70; i++) {                              // the brush was dragged level: the edge breaks into its hairs
        a = r() * TAU; x = 128 + cos(a) * 110 * (0.9 + r() * 0.12); y = 36 + sin(a) * 25 * (0.86 + r() * 0.2);
        g.globalCompositeOperation = i % 4 ? 'source-over' : 'destination-out';
        mark(g, x, y, 14 + r() * 26, 1.6 + r() * 2.4, (r() - 0.5) * 0.24);
      }
      g.globalCompositeOperation = 'source-over';
      return shC;
    }
    P.shadow = function (ctx, x, y, w, env) {
      var L = SS.light(env ? env.dayT : 0.5), wet = env && env.weather ? (env.weather.wet || 0) : 0;
      var a = (0.34 - 0.14 * L.night) * (1 - 0.6 * wet), lean = (1 - L.sun) * 0.35 * (1 - L.night), rx = w * (0.5 + lean * 0.3) * 1.164, ry = max(2, w * 0.13) * 1.44;
      if (a <= 0.01) return;
      ctx.globalAlpha = a; ctx.drawImage(shC || shadowSpr(), x + w * lean * 0.5 - rx, y - ry, rx * 2, ry * 2); ctx.globalAlpha = 1;
    };
    /** FRAME. a limb, a hair tail, a stream: anything drawn live. pts = [x0, y0, jx, jy, x1, y1]: a soft bend that passes
     *  through the joint. Two strokes at most: SS.ART.rim(hex) laid a little down and to the right, then hex over it, so the
     *  deeper tone shows on the lower right only (never a ring: that is an outline). far = one stroke (the far-side limb).
     *  Round caps. No ink. */
    P.limb = function (ctx, pts, w, col, far) {
      var cx = 2 * pts[2] - (pts[0] + pts[4]) / 2, cy = 2 * pts[3] - (pts[1] + pts[5]) / 2, e = far ? 0 : max(0.5, w * 0.13);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w;
      if (e) { ctx.beginPath(); ctx.moveTo(pts[0] + e, pts[1] + e); ctx.quadraticCurveTo(cx + e, cy + e, pts[4] + e, pts[5] + e); ctx.strokeStyle = SS.ART.rim(col); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); ctx.quadraticCurveTo(cx, cy, pts[4], pts[5]); ctx.strokeStyle = col; ctx.stroke();
    };
    /** FRAME. THE ONE CLOCK FOR LIGHT. Every cache that keys on light uses this, so they all flip on the same frame.
     *  -> { q: the bucket (0 day, 1 golden: warm >= 0.35 and night < 0.3, 2 dusk: night 0.3..0.7, 3 night),
     *       night, warm, sun (as SS.light), wet,
     *       mul: the town's multiply colour, golden x night x rain (null = daylight, no tone),
     *       lift, liftA: the night's own colour laid over at that strength,
     *       key: changes exactly when the town's tone does (a cache key): 'q.r.g.b.lift', the bucket, the multiply's three
     *            channels and the lift in 64ths, so a reader may tell how far two lights are apart. The light moves in
     *            STEPS, so a town is toned again a few times an evening and not every other frame: golden hour in 3,
     *            nightfall in 16, rain in 10, a storm in 4 (a played day: 11 changes; it was 32),
     *       pmul: the multiply for people, the stand and vehicles, by bucket only (null by day; rain never tones them),
     *       p: { mul, lift, liftA, key } the same shape for people, ready for Paint.tone(g, src, L.p) }
     *  GOLDEN HOUR is a warm light on a violet street, not a peach film: the multiply is #ffdcae at GOLD (0.1) x warm.
     *  Art bible 2.6 says 0.75; Key Frame 2's judges measured that at warmth +48 (mean red minus blue, their script) with
     *  the violet road gone brown and the lemon orange, and asked for +22 to +28. The golden sky and air alone measure
     *  +25 and every tenth of strength here adds 2.9, so 0.1 is the most the town can take inside their range: the hour
     *  is told by the sky, the long shadows and the gold rim on people. GOLD is the one number to turn if that changes.
     *  NIGHT: people are a step lighter than the walls behind them (the stage is the lamp-lit place), so their multiply is
     *  paler than the town's and their lift goes toward a lamp-lit violet, never toward the dark of the sky.
     *  The same object comes back until the hour or the weather moves. */
    var GOLD = 0.1, PM = [null, '#fffcf7', '#cfc6e6', '#bdb6e4'], PLIFT = '#8f88cc', LG = [255, 220, 174], LN = [125, 120, 184], LR = [180, 177, 207], LS = [159, 156, 192];
    var lastL = null, l0, l1, l2;
    P.light = function (env) {
      var dayT = env ? env.dayT : 0.5, wx = env && env.weather, wet = wx ? wx.wet || 0 : 0, storm = wx ? wx.storm || 0 : 0;
      if (lastL && dayT === l0 && wet === l1 && storm === l2) return lastL;
      var L = SS.light(dayT), n = L.night, q = n >= 0.7 ? 3 : n >= 0.3 ? 2 : L.warm >= 0.35 ? 1 : 0, c = [], i, la;
      var gs = round(L.warm * 3), ns = round(n * 16), rs = round(SS.lerp(min(wet, 0.7), 0.8, storm) * 10), ss = round(storm * 4);
      for (i = 0; i < 3; i++) c[i] = round(SS.lerp(255, LG[i], GOLD * gs / 3) * SS.lerp(255, LN[i], ns / 16) / 255 * SS.lerp(255, SS.lerp(LR[i], LS[i], ss / 4), rs / 10) / 255);
      la = 0.16 * ns / 16;
      l0 = dayT; l1 = wet; l2 = storm;
      return (lastL = { q: q, night: n, warm: L.warm, sun: L.sun, wet: wet, mul: c[0] + c[1] + c[2] === 765 ? null : hex(c[0], c[1], c[2]), lift: A.lift, liftA: la,
        key: q + '.' + c.join('.') + '.' + round(la * 64), pmul: PM[q], p: { mul: PM[q], lift: PLIFT, liftA: q === 3 ? 0.14 : 0, key: 'p' + q } });
    };

    /** what the kit holds right now: { tiles, colourTiles, dabs, glyphs, MB } (for the gallery and the memory probe) */
    P.stats = function () {
      var px = 0, k, n = 0;
      [SCc, TCc].forEach(function (c) { if (c) px += c.width * c.height; });
      for (k in sets) { px += 10 * T * T; n += 10; }
      for (k in tiles) px += T * T;
      for (k in dabC) px += 64 * 64;
      for (k in glyC) px += glyC[k].c.width * glyC[k].c.height;
      return { tiles: n, colourTiles: tileKeys.length, dabs: dabKeys.length, glyphs: glyKeys.length, MB: +(px * 4 / 1048576).toFixed(2) };
    };
    P.GLYPHS = Object.keys(GLYPH).join('');
    return P;
  })());
})();
