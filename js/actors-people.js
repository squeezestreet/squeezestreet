/* Squeeze Street — actors-people.js: people: the look tables, lookOf() (a look from a seed), the nine kinds' proportions (KIND), heads,
 * hair, the face table (FACE), hats, bodies, the rig person(), the nine customer kinds acting (figure()), emotes, bubbles, the
 * badges over regulars, and the looks of both Squeezers and their helpers.
 * One of the actors files (index.html loads them in this order: actors-kit, actors-people, actors-stand, actors-decor,
 * actors-dex, actors-show, actors-npc, actors). They share one object, SS.ActorKit, called AK in every file: how is at the top of actors.js.
 *
 * HOW A PERSON IS PAINTED (art bible 7, "Gouache in Lemon Light"). No outline anywhere. The head and the body are plain cut
 * shapes painted once per look into two small canvases (part()), then lit by Paint.lightSprite: a dry edge, brush tracks on cloth
 * and hair (never on skin), a sun-side rim per material (none on dark hair, none on lemon, none at night) and a cool far side.
 * Limbs, hands, shoes, hair tails and what a hand holds are drawn live as soft single strokes in the same colours.
 * The light bucket (Paint.light(env).q) is in every sprite: when it changes, sprites are painted again a few a frame. */
(function () {
  'use strict';
  var SS = window.SS, AK = SS.ActorKit, P = SS.Paint;
  // borrowed from actors-kit.js (its limb, chain, box, ink, dot and star lay an ink edge; people have none, so they are not used here)
  var W = AK.W, TAU = AK.TAU, ART = AK.ART, pick = AK.pick, under = AK.under, lum = AK.lum, rr = AK.rr, IK = AK.IK, bend = AK.bend, oval = AK.oval, arcAt = AK.arcAt;
  var heartPath = AK.heartPath, twinkle = AK.twinkle, noteGlyph = AK.noteGlyph;
  var PAL = ART.pal, INK = PAL.ink, PAPER = PAL.paper, LEMON = PAL.lemon, CREAM = '#f4eedd', MUSTARD = '#e3bc64', mix = ART.mix, shade = ART.shade, tint = ART.tint, PI = Math.PI;
  /* The cast's colours (art bible 2.3): gouache, every array as long as it was and the same hue at every index, so a saved regular in
     "the red shirt" keeps a red shirt. No customer wears lemon (SHIRT[2] and SHOE[5] are mustard) and every white is paper. */
  var SKIN = ['#f6dcc6', '#f2cfae', '#eabf9c', '#dcaa80', '#c9946a', '#a97752', '#87593c', '#653f2b'];
  var HAIR = ['#2e2420', '#40302a', '#5c3f2b', '#7b5034', '#a46948', '#c98958', '#dcb765', '#ecd596', '#2f2d4a'];   // nobody's colour is purer than 56%: the awning's lemon (65%) is the purest thing on the street
  var GREY = ['#e9e6e0', '#d3d0d4', '#b9b6c2', '#f4f0e8', '#928e9e'];      // elders: white, silver, salt and pepper
  var FUN = ['#e58ab0', '#6fa6dd', '#9884d4', '#56b79c'];                  // a teen sometimes dyes it
  var SHIRT = ['#e87566', '#6fb6d6', MUSTARD, '#5fb27c', '#8674c9', '#e0718f', '#eea869', CREAM, '#4fa79b', '#f0b9c2', '#a9cf6e', '#6f86cf'];
  var PANTS = ['#3b4573', '#4a5566', '#7a5744', '#3f8f63', '#55597c', '#94684a', '#d6b98a', '#6a8ac9'];
  var SUIT = ['#3b4573', '#4a5566', '#55597c', '#7a5744'];
  var INNER = [CREAM, '#f6e8b8', '#d5e8ee', '#f3d6da'];                    // inner shirts and polo collars
  var SHOE = [PAPER, '#e87566', '#6fb6d6', '#7a5744', '#4a5566', MUSTARD];
  var FRAME = [INK, '#8674c9', '#c96758', '#7a5744'];
  var SIZE = { kid: 0.66, teen: 0.86, parent: 1, jogger: 0.98, elder: 0.92, tourist: 1, office: 1.02, skater: 0.88, vip: 1 };
  /* NINE KINDS, NINE SILHOUETTES (characters.md 5.1): each is told from its outline at 60 px, filled black, with its hat off. A row
     only bends the drawing; the heights of feet, hips and shoulders and the arm lengths are geo()'s and never move.
     head: over 0.178 H (a grown-up's head is a small one on a neck, a child's a big one on its shoulders) · nk: how far the head is
     carried above its old seat, in head radii (the neck) · sw, hw: shoulders and hips over the build's · slope: how far the
     shoulders fall away from the neck · hem: how far the top hangs below the hip · back: a rounded upper back · chest: the front
     edge pushed out, cy of the way down it · fwd: the head carried forward · lean: the shoulders carried forward (+) or back (-)
     of the hips (all in heights) · sq: square shoulders · lw: leg width · sl: how much of the upper arm a short sleeve covers ·
     el: how bent the elbows hang at rest (radians) · coat: a coat or dress that falls this far below the hip and flares.
     kid = a bean under a big head · teen = a slouched S: shoulders back, upper back round, head and hips forward · parent = a pear:
     narrow soft shoulders, wide hips · jogger = a forward wedge on bare legs, fists up · elder = a stooped teardrop ·
     tourist = a wide A with a belly · office = a tall narrow column with square shoulders · skater = a low triangle on a board ·
     vip = a long coat that flares to the shin. */
  var KIND = {
    kid: { head: 1.22, nk: 0, sw: 0.9, hw: 1.12, slope: 0.036, hem: 0, back: 0, chest: 0.03, cy: 0.72, fwd: 0, lean: -0.012, lw: 1, sl: 0.6, el: 0.25 },
    teen: { head: 0.98, nk: 0.26, sw: 0.86, hw: 0.8, slope: 0.046, hem: 0.045, back: 0.046, chest: -0.012, cy: 0.34, fwd: 0.078, lean: -0.062, lw: 0.86, sl: 0.7, el: 0.12 },
    parent: { head: 0.88, nk: 0.4, sw: 0.82, hw: 1.34, slope: 0.056, hem: 0.036, back: 0, chest: 0.012, cy: 0.8, fwd: 0, lean: 0, lw: 1.08, sl: 0.7, el: 0.3 },
    jogger: { head: 0.84, nk: 0.44, sw: 1.26, hw: 0.62, slope: 0.03, hem: -0.03, back: 0, chest: 0.03, cy: 0.2, fwd: 0.04, lean: 0.062, lw: 0.86, sl: 0.25, el: 1.2 },
    elder: { head: 1, nk: 0.08, sw: 0.8, hw: 1.38, slope: 0.05, hem: 0.085, back: 0.045, chest: 0, cy: 0.5, fwd: 0.09, lean: 0.06, lw: 1, sl: 0.7, el: 0.3 },
    tourist: { head: 0.9, nk: 0.24, sw: 0.98, hw: 1.3, slope: 0.04, hem: 0.03, back: 0, chest: 0.046, cy: 0.7, fwd: 0, lean: -0.012, lw: 1.1, sl: 0.6, el: 0.3 },
    office: { head: 0.82, nk: 0.5, sw: 0.94, hw: 0.84, slope: 0.036, hem: 0.085, back: 0, chest: 0, cy: 0.5, fwd: 0, lean: 0, lw: 0.92, sl: 0.7, sq: 1, el: 0.16 },
    skater: { head: 0.96, nk: 0.16, sw: 0.84, hw: 1.38, slope: 0.036, hem: 0.08, back: 0.008, chest: 0, cy: 0.5, fwd: 0.012, lean: 0, lw: 1.36, sl: 0.95, el: 0.35 },
    vip: { head: 0.84, nk: 0.5, sw: 0.9, hw: 0.9, slope: 0.04, hem: 0, back: 0, chest: 0, cy: 0.5, fwd: -0.012, lean: -0.015, lw: 0.9, sl: 0.7, el: 0.2, coat: 0.3 },
    vendor: { head: 1.08, nk: 0, sw: 1, hw: 1, slope: 0.036, hem: 0, back: 0, chest: 0, cy: 0.5, fwd: 0, lean: 0, lw: 1, sl: 0.7, el: 0.16 },
    any: { head: 1, nk: 0, sw: 1, hw: 1, slope: 0.036, hem: 0, back: 0, chest: 0, cy: 0.5, fwd: 0, lean: 0, lw: 1, sl: 0.7, el: 0.16 }
  };
  // hairstyles per group: A shorter cuts, B longer ones, hat* the ones that fit under a hat, elder grey cuts
  var STYLES = { A: ['crop', 'side', 'quiff', 'spiky', 'curly', 'afro', 'bun', 'side', 'crop'],
    B: ['pony', 'pigtails', 'long', 'bob', 'braids', 'buns', 'curly', 'afro', 'bun', 'side'],
    hatA: ['crop', 'side', 'curly'], hatB: ['pony', 'long', 'bob', 'braids', 'pigtails', 'curly'],
    elder: ['crop', 'side', 'bun', 'bob', 'curly', 'side'] };
  var LIFT = { quiff: 0.42, spiky: 0.36, afro: 0.62, bun: 0.4, buns: 0.3, curly: 0.14, curls: 0.2, side: 0.08, bob: 0.1, long: 0.08 };   // hair over the scalp, head radii
  var EARLESS = { long: 1, bob: 1 };                                         // hair covers the ear
  var HL = { side: 'swoop', pony: 'swoop', ponyUp: 'swoop', long: 'long', quiff: 'high', spiky: 'high', buns: 'fringe', pigtails: 'fringe', bob: 'bob' };   // hairline per style, else 'crop'
  var FRONT = { crop: -0.55, swoop: -0.24, long: -0.24, high: -0.7, fringe: -0.3, bob: -0.3 };   // where the back hair's edge meets the face's, y in head radii
  var PROP = ['#8674c9', '#e87566', '#5fb27c', '#6fb6d6', '#eea869', '#e0718f'];   // caps, backpacks, headphones, headbands, hair ties
  var TOPS = { kid: ['tee', 'stripe', 'overalls', 'hoodie', 'dress', 'tee'], teen: ['hoodie', 'tee', 'stripe', 'jacket', 'dress', 'hoodie'],
    parent: ['tee', 'polo', 'stripe', 'jacket', 'dress', 'hoodie', 'overalls'], jogger: ['tee'], elder: ['jacket', 'polo', 'dress', 'jacket'],
    tourist: ['stripe', 'tee', 'polo'], office: ['jacket'], skater: ['hoodie', 'tee', 'stripe'], vip: ['jacket', 'dress'] };
  var BOTTOMS = { kid: ['shorts', 'trousers', 'skirt'], jogger: ['shorts'], tourist: ['shorts'], office: ['trousers'], elder: ['trousers', 'skirt', 'trousers'],
    skater: ['shorts', 'trousers'], parent: ['trousers', 'shorts', 'skirt', 'trousers'] };
  var LONG = { hoodie: 1, jacket: 1 };                                       // tops with long sleeves
  // the newer variety (lookOf() draws these from hash indices 20 and up, so the older ones above keep their meaning)
  var BUILD = [[0.116, 0.1, 0, -0.9], [0.137, 0.12, 0, 0], [0.158, 0.136, 0.014, 0.9], [0.153, 0.162, 0.046, 1.5]];   // slim, regular, broad, round: shoulders, hips, belly (heights), limb width. Round is a third wider than slim
  var BUILD_CUT = { kid: [0.35, 0.8, 0.8], teen: [0.5, 0.9, 0.95], jogger: [0.6, 1, 1], elder: [0.2, 0.55, 0.65], skater: [0.5, 0.9, 0.95] }, BUILD_ANY = [0.22, 0.62, 0.8];
  var ACC = ['bow', 'flower', 'hband', 'clip', null], ACC_CUT = [0.12, 0.22, 0.36, 0.46], FHAIR = ['mo', 'beard', null], FH_OLD = [0.28, 0.46], FH_ANY = [0.1, 0.2];
  var GFX = { tee: ['star', 'heart', 'lemon', 'band', 'num', 'pocket'], hoodie: ['logo', 'logo', 'star'], dress: ['dots', 'dots', 'hem', 'hem'], polo: ['band', 'pocket'], overalls: ['heart', 'star'], none: [] };
  var GFX_CUT = [0.13, 0.25, 0.37, 0.47, 0.55, 0.63], GCOL = ['#e87566', '#3b4573', '#8674c9', '#3f8f63'], SOCK_CUT = [0.35, 0.5], ES_CUT = [0.3, 0.7];
  var FRINGE = { pony: 1, bun: 1, braids: 1, curly: 1 };                     // cuts that can wear a fringe
  var looks = new Map();
  function lookOf(c) {
    var l = looks.get(c.id);
    if (l) { l.seen = AK.frameNo; return l; }
    if (looks.size > 400) { looks.forEach(freeLook); looks.clear(); }
    var h = function (i) { return SS.hash((c.seed | 0) * 37 + i); };     // all from the seed, so a regular looks the same every visit
    var k = c.kind, fem = h(10) < 0.5, hat = k === 'kid' || k === 'tourist' || k === 'vip', tops = TOPS[k] || TOPS.parent;
    var wear = pick(tops, h(6)), legs = pick(BOTTOMS[k] || BOTTOMS.parent, h(7)), shirt = pick(k === 'office' ? SUIT : SHIRT, h(3)), v, b, low, free;
    if (!fem && wear === 'dress') wear = tops[0];
    if (!fem && legs === 'skirt') legs = 'trousers';
    l = { skin: pick(SKIN, h(1)), hair: k === 'elder' ? pick(GREY, h(2)) : k === 'teen' && h(11) < 0.2 ? pick(FUN, h(2)) : pick(HAIR, h(2)),
      style: pick(STYLES[k === 'elder' ? 'elder' : (hat ? 'hat' : '') + (fem ? 'B' : 'A')], h(8)),
      wear: wear, legs: legs, shirt: shirt,
      shirt2: wear === 'stripe' ? (shirt === CREAM || h(12) < 0.4 ? PANTS[0] : PAPER) : k === 'office' ? CREAM : pick(INNER, h(12)),
      pants: wear === 'overalls' ? PANTS[7] : k === 'office' ? shirt : pick(PANTS, h(4)), shoe: pick(SHOE, h(9)),
      eye: Math.floor(h(15) * 4), glasses: h(13) < (k === 'elder' ? 0.6 : 0.14) ? pick(FRAME, h(16)) : null,
      freckles: h(14) < 0.2, blush: k === 'kid' || h(17) < 0.6, prop: pick(PROP, h(18)),
      s:(SIZE[k] || 1) * (0.95 + h(5) * 0.1), n: SS.hash((c.seed | 0) + 91) * 100 };   // n: this one's own offset, so a crowd never moves in step
    // more variety, all from new indices (20 and up): the face, hair and clothes above keep their meaning for a saved regular
    low = (LIFT[l.style] || 0) <= 0.15; v = h(22); b = h(23);
    l.fem = fem; l.seen = AK.frameNo;
    l.build = under(h(20), BUILD_CUT[k] || BUILD_ANY);
    l.hat = k === 'kid' ? (v < 0.55 ? 'cap' : v < 0.8 ? 'capBack' : 'bucket') : k === 'tourist' ? (v < 0.55 ? 'sunhat' : v < 0.75 ? 'visor' : 'bucket')
      : k === 'teen' ? (v < 0.55 ? 'phones' : v < 0.85 || !low ? 'neck' : 'beanie') : k === 'jogger' ? (v < 0.7 ? 'band' : 'visor') : k === 'vip' ? 'fedora'
      : !low ? null : k === 'skater' ? (v < 0.45 ? 'helmet' : v < 0.7 ? 'capBack' : v < 0.85 ? 'beanie' : null)
      : k === 'parent' ? (v < 0.07 ? 'cap' : v < 0.12 ? 'beanie' : v < 0.17 && fem ? 'sunhat' : null) : k === 'elder' && v < 0.2 ? (fem ? 'brim' : 'flat') : null;
    l.hatCol = l.hat === 'sunhat' || l.hat === 'brim' || k === 'tourist' ? HAIR[7] : l.hat === 'flat' ? l.pants : l.prop;   // straw
    free = !l.hat || l.hat === 'neck';
    l.acc = fem && free ? ACC[under(h(21), ACC_CUT)] : null;
    l.hv = h(24) < 0.34;                                     // a cowlick, or a fringe
    l.ear = fem && k !== 'kid' && h(29) < 0.35;
    l.fh = !fem && k !== 'kid' && k !== 'teen' ? FHAIR[under(h(25), k === 'elder' ? FH_OLD : FH_ANY)] : null;
    l.brow = h(30) < 0.35;
    l.gfx = (GFX[wear] || GFX.none)[under(h(26), GFX_CUT)] || null;
    l.gcol = lum(shirt) > 0.6 ? pick(GCOL, h(35)) : PAPER;
    l.bag = k === 'kid' ? 'backpack' : k === 'teen' ? (b < 0.3 ? 'backpack' : b < 0.55 ? 'cross' : null) : k === 'parent' ? (b < 0.25 ? 'tote' : b < 0.45 ? 'cross' : b < 0.58 ? 'shop' : null)
      : k === 'elder' ? (b < 0.6 ? 'cane' : b < 0.8 ? (fem ? 'tote' : 'cross') : null) : k === 'office' ? (b < 0.55 ? 'case' : b < 0.8 ? 'phone' : 'cross') : k === 'skater' && b < 0.4 ? 'backpack' : null;
    l.gad = k === 'office' ? (l.bag === 'phone' ? 'phone' : 'watch') : k === 'teen' && h(32) < 0.45 ? 'phone' : null;
    l.band = k === 'jogger' && b < 0.4;                      // a phone armband
    l.fanny = k === 'tourist' && h(31) < 0.4;
    l.sock = [ PAPER, l.prop, null ][under(h(27), SOCK_CUT)];
    v = h(28);
    l.neck = k === 'vip' ? (v < 0.5 ? 'bow' : null) : k === 'office' || k === 'kid' || k === 'jogger' || k === 'skater' ? null : v < 0.13 ? 'scarf' : fem && v < 0.26 ? 'beads' : null;
    l.shades = !l.glasses && h(34) < (k === 'tourist' ? 0.35 : k === 'teen' || k === 'skater' || k === 'parent' ? 0.08 : 0);
    l.gv = h(33) < 0.6 ? 0 : 1;                              // round or square frames
    // new traits from index 40 up: nothing above changes for a saved regular
    v = h(40); l.jaw = k === 'kid' ? (v < 0.55 ? 0 : 2) : Math.min(4, Math.floor(v * 5));   // the face's lower half: round, egg, cheeky bean, long, soft square
    l.es = under(h(41), ES_CUT) - 1;                         // eyes close together, middling or wide apart
    v = h(42); l.nose = k === 'kid' ? 0 : v < 0.2 ? 1 : v < 0.36 ? 2 : 0;   // a third of faces carry a real nose: a button, or a long one
    looks.set(c.id, l);
    return l;
  }

  /* ---- small painters: plain cut fills and single strokes ---- */
  function fillP(g, pts, col, hard) { P.trace(g, pts, !hard); g.fillStyle = col; g.fill(); return pts; }
  function ell(g, x, y, rx, ry, rot, col) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = col; g.fill(); }
  function seg(g, x1, y1, x2, y2, w, col) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
  function arc3(g, x1, y1, cx, cy, x2, y2, w, col) { g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
  function rrF(g, x, y, w, h, r, col) { rr(g, x, y, w, h, r); g.fillStyle = col; g.fill(); }
  function sc(a, k, ox, oy) { var o = [], i; for (i = 0; i < a.length; i += 2) o.push((ox || 0) + a[i] * k, (oy || 0) + a[i + 1] * k); return o; }
  function starPath(g, x, y, r) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, q = i % 2 ? r * 0.46 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
  function pap(c) { return c && lum(c) > 0.96 ? PAPER : c; }   // a look made in another file may still say pure white: every white is paper
  /* FORM AND BRUSH, painted into a sprite over what is already there ('source-atop' keeps both inside the figure).
     shadeOn: the form turns from the sun as ONE cut shape of the street's violet on the far side and underneath (amber where the
     paint is lemon: lemon never goes violet). tracksOn: a few dry strokes that follow the form (down the hang of a coat, along the
     fall of hair), a light one then a dark one, each broken where the hairs skip. Never on skin, never on lemon. */
  var DASH = [[17, 4, 26, 6], [24, 5, 12, 7], [11, 4, 31, 5]], NODASH = [], SHADE = mix(PAL.coolShade, INK, 0.45);   // SHADE: the street's violet, deep enough that it darkens the darkest skin too (the plain violet turned it pale)
  function shadeOn(g, cx, cy, rx, ry, y0, amber, a) {      // everything in the sprite outside the lit oval (cx, cy, rx, ry) and below y0: a crescent on the far side that curls under, never a panel
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a || (amber ? 0.34 : 0.24); g.fillStyle = amber ? PAL.lemonDeep : SHADE;
    g.save(); g.beginPath(); g.rect(cx - rx * 4, y0, rx * 8, cy + ry * 5 - y0); g.clip();
    g.beginPath(); g.rect(cx - rx * 4, cy - ry * 5, rx * 8, ry * 10); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fill('evenodd'); g.restore();
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function tracksOn(g, t, col, k) {                         // t = [x1, y1, cx, cy, x2, y2, ...]: one stroke each
    var u = P.u, lt = tint(col, lum(col) < 0.4 ? 0.16 : 0.42), dk = shade(col, 0.3), i, j, d;   // a pale stroke on dark cloth reads as stitching: there it is only a breath lighter
    g.globalCompositeOperation = 'source-atop'; g.lineCap = 'butt';
    for (i = 0, j = 0; i < t.length; i += 6, j++) {
      d = DASH[j % 3]; g.setLineDash([d[0] * u, d[1] * u, d[2] * u, d[3] * u]); g.lineDashOffset = j * 5.3 * u;
      g.globalAlpha = (j % 2 ? 0.1 : 0.13) * k; arc3(g, t[i], t[i + 1], t[i + 2], t[i + 3], t[i + 4], t[i + 5], (j % 3 ? 1.7 : 2.6) * u, j % 2 ? dk : lt);
    }
    g.setLineDash(NODASH); g.globalAlpha = 1; g.lineCap = 'round'; g.globalCompositeOperation = 'source-over';
  }
  function lemonAt(g, x, y, s) {                            // a tiny lemon with its leaf
    ell(g, x, y, s, s * 0.74, -0.35, LEMON); ell(g, x + s * 0.5, y - s * 0.78, s * 0.42, s * 0.2, -0.6, PAL.leaf);
  }

  /* ---- light: one bucket for everybody. A sprite is toned by Paint.tone when it is baked; what is drawn live takes the same
     multiply through tq(), so an arm never glows beside its own sleeve at night. ---- */
  var RIMK = [1, 1, 0.5, 0], toned = {}, HUSH = '#c2adad', STAGE = PAL.stone;   // HUSH: the band heads are read against · STAGE: the pavement
  /* THE CROWD'S LIGHT. The stand and its crew take the kit's light for people (Paint.light().p) as it is. A customer after dark
     is a step dimmer than that, so the stand under its lamp is the brightest thing on the street and a face sits one step above
     the wall behind it, not three; and whoever walks behind the line's lane is a step dimmer again, so a crowd of seventy falls
     into two depths in grey. By day and at golden hour nothing changes (and nothing more is baked). LITE: 0 = a figure outside the
     crowd (the crew, Mom, a postcard), 1 = a customer, 2 = a customer on the back lanes. */
  var LITE = 0, DIM = [null, null, [{ mul: '#c6bde0', lift: PAL.indigo, liftA: 0, key: 'p2n' }, { mul: '#b3abd6', lift: PAL.indigo, liftA: 0, key: 'p2f' }],
    [{ mul: '#948ec8', lift: PAL.indigo, liftA: 0.05, key: 'p3n' }, { mul: '#7f79b8', lift: PAL.indigo, liftA: 0.04, key: 'p3f' }]];
  function pl(L) { return LITE && DIM[L.q] ? DIM[L.q][LITE - 1] : L.p; }
  function tq(hex, L) {
    var p = pl(L), m = p.mul, k, v, a, b;
    if (!m) return hex;
    k = hex + p.key; v = toned[k];
    if (!v) {
      a = parseInt(hex.slice(1), 16); b = parseInt(m.slice(1), 16);
      v = '#' + (0x1000000 + (Math.round((a >> 16) * (b >> 16) / 255) << 16) + (Math.round((a >> 8 & 255) * (b >> 8 & 255) / 255) << 8) + Math.round((a & 255) * (b & 255) / 255)).toString(16).slice(1);
      if (p.liftA) v = mix(v, p.lift, p.liftA);
      toned[k] = v;
    }
    return v;
  }
  /* AIR. What stands far back takes a little of the air between: the hush band's own colour under the town's light. Umbrellas use it
     (l.far, 0 on the line's lane and in front, 1 at the back of the street), so a back row of them steps away from the front row. */
  var AIRS = {}, airN = 0, airKey = '', airCol = '';
  function air(hex, far) {
    var q = far > 0.75 ? 3 : far > 0.45 ? 2 : far > 0.15 ? 1 : 0, L, k, v;
    if (!q) return hex;
    L = P.light(SS.env);
    if (airKey !== L.key) { airKey = L.key; airCol = stageOf(L, HUSH); }
    k = hex + q + L.key; v = AIRS[k];
    if (!v) { if (++airN > 500) { AIRS = {}; airN = 0; } v = AIRS[k] = mix(hex, airCol, q * 0.11); }
    return v;
  }
  /** a colour of the town (a wall, the pavement) under the town's own light this frame */
  function stageOf(L, hex) {
    var a, b, v = hex;
    if (L.mul) { a = parseInt(hex.slice(1), 16); b = parseInt(L.mul.slice(1), 16); v = '#' + (0x1000000 + (Math.round((a >> 16) * (b >> 16) / 255) << 16) + (Math.round((a >> 8 & 255) * (b >> 8 & 255) / 255) << 8) + Math.round((a & 255) * (b & 255) / 255)).toString(16).slice(1); }
    return L.liftA > 0 ? mix(v, L.lift, L.liftA) : v;
  }
  /** a look's live colours under the light of this frame (near side, far side, and the deeper tone that peeks lower right): made once per bucket */
  function tones(l) {
    var L = P.light(SS.env), key = pl(L).key, c = l.lc, sh = l.shirt, pa = l.pants || PANTS[0], so = pap(l.shoe) || PAPER, f;
    if (c && c.k === key && c.a === sh && c.b === l.skin) return c;
    f = function (h) { return tq(P.shaded(h, 0.8), L); };
    return (l.lc = { k: key, a: sh, b: l.skin, L: L, skin: tq(l.skin, L), skinF: f(l.skin), skinR: tq(ART.rim(l.skin), L), shirt: tq(sh, L), shirtF: f(sh), shirtR: tq(ART.rim(sh), L),
      pants: tq(pa, L), pantsF: f(pa), pantsR: tq(ART.rim(pa), L), shoe: tq(so, L), shoeF: f(so), sole: tq(shade(so, 0.55), L), sock: l.sock ? tq(l.sock, L) : null, hair: tq(l.hair, L) });
  }

  /* ---- the face ------------------------------------------------------------------------------------------------------
     FACE: every expression as numbers, so a face can ease from one to the next (figure() damps a look's own copy at 14 a second).
     [brow -1 low .. 1 high, slant -1 cross .. 1 worried, lid 0 open .. 1 shut, eye size, mouth -1 frown .. 1 smile, open 0..1,
      skew -1..1 (the mouth pulled to one side)] and, on a live face only, [7] gazeX and [8] gazeY (-1..1). The first twelve are the game's own names and keep their meaning;
     the rest are for the cast (smirk and sulk: Sour Sam; puff, wink, focus, yawn: the Squeezers; shock, shy: anyone). */
  var FACE = {
    flat: [0, 0, 0, 1, 0.14, 0, 0], smile: [0.2, 0, 0, 1, 0.62, 0, 0], beam: [0.6, 0, 1, 1, 1, 0.62, 0], sad: [0.1, 0.8, 0.2, 1, -0.62, 0, 0],
    angry: [-0.6, -0.9, 0.3, 0.9, -0.55, 0.1, 0], sip: [0.2, 0, 1, 1, 0.1, 0, 0], sour: [-0.3, 0.3, 0.9, 0.7, -0.2, 0.3, 0.3],
    sweet: [0.7, 0.2, 0, 1.18, 0.3, 0.5, 0], warm: [0, 0.5, 0.45, 1, -0.3, 0.32, 0], meh: [-0.1, 0.1, 0.4, 1, -0.12, 0, 0.5],
    love: [0.5, 0.2, 0, 1, 0.8, 0.3, 0], star: [0.8, 0, 0, 1, 1, 0.7, 0],
    smirk: [0, -0.3, 0.35, 1, 0.5, 0, 0.8], sulk: [-0.5, 0.6, 0.5, 0.9, -0.7, 0, -0.3], shock: [1, 0.3, 0, 1.4, 0, 0.9, 0], shy: [0.2, 0.4, 0.3, 1, 0.35, 0, 0.5],
    yawn: [0.4, 0.5, 0.9, 1, 0, 1, 0], puff: [0, 0, 0.2, 1, 0, 0, 0], wink: [0.2, 0, 0, 1, 0.5, 0, 0.3], focus: [-0.2, -0.2, 0.3, 0.95, 0, 0, 0.2]
  };
  // what a face wears besides: a straw's pucker, a tongue, hearts or stars for eyes. It changes at once, the numbers ease
  var ACCENT = { sip: 'straw', sour: 'pucker', sweet: 'tongue', warm: 'sweat', love: 'hearts', star: 'stars', sulk: 'pout', puff: 'cheeks', wink: 'wink', focus: 'tongue-corner' };
  function moodExpr(m) { return m > 0.7 ? 'beam' : m > 0.25 ? 'smile' : m < -0.6 ? 'angry' : m < -0.25 ? 'sad' : 'flat'; }
  var LIVE_R = 9;                                            // a head this many CSS px in radius, or more, wears a live face; a smaller one is baked with its expression (all 20 names)
  var MOUTH = mix(INK, PAL.coralDeep, 0.45), TONGUE = '#e58a7c';
  function relL(hex) {                                       // relative luminance, as contrast ratios are measured
    var n = parseInt(hex.slice(1, 7), 16), f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255);
  }
  var EYE_K = 3.05, EX = [[0.235, 0.625], [0.18, 0.66], [0.13, 0.7]];   // an ink eye holds 3:1 on every skin (art bible 7) · where the near and far eye sit (head radii) for l.es -1, 0, 1
  function faceCols(l) {                                     // made once per look: brows from the hair, lips from the skin
    var dk = lum(l.skin) < 0.45, li = relL(INK) + 0.05, t = 0, so = l.skin;
    if (l.fk) return l.fk;
    while (t < 0.5 && (relL(so) + 0.05) / li < EYE_K) { t += 0.02; so = tint(l.skin, t); }   // the eye's socket: the skin's own colour, only as much lighter as 3:1 needs (none on most skins, about 12% and 30% on the two darkest)
    return (l.fk = { dk: dk, brow: lum(l.hair) < 0.5 ? mix(l.hair, INK, 0.4) : shade(l.hair, 0.55), lip: dk ? mix(l.skin, TONGUE, 0.62) : mix(l.skin, '#7a2a2a', 0.72),
      white: tint(l.skin, 0.55), sock: t > 0 ? so : null, blush: mix(l.skin, PAL.coral, 0.3) });
  }
  /** Eyes, brows and a mouth from a face vector f, in head units round the head's centre (the head faces +x). Plain fills and
      strokes, so it is baked into a small head and drawn live on a big one. acc: f's accent; shut: a blink; L: the light, when live. */
  function face(g, r, l, f, acc, shut, L) {
    var c = faceCols(l), ink = INK, lip = c.lip, bro = c.brow, wh = c.white, so = c.sock, ex = EX[(l.es || 0) + 1], mark;
    var ew = 0.1 * r + 0.3, eh = (0.155 * r + 0.4) * f[3], ey = 0.1 * r, x1 = ex[0] * r, x2 = ex[1] * r, lid = shut ? 1 : f[2], m = f[4], op = f[5], sk = f[6];
    var lw = Math.max(1.1, 0.075 * r), mx = (0.44 + sk * 0.07) * r, my = 0.58 * r, mw = (0.19 + 0.05 * Math.abs(m)) * r, by = ey - 0.3 * r - f[0] * 0.08 * r, bl = 0.15 * r, s = f[1], y0, y1, q;
    if (L) { lip = tq(lip, L); bro = tq(bro, L); wh = tq(wh, L); if (so) so = tq(so, L); }
    mark = c.dk ? wh : ink;                                  // a shut eye is a line: light on dark skin, ink on light
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (!l.shades) {
      if (acc === 'hearts' && !shut) { heartPath(g, x1, ey, 2 * ew); g.fillStyle = PAL.berry; g.fill(); heartPath(g, x2, ey, 1.8 * ew); g.fill(); }
      else if (acc === 'stars' && !shut) { starPath(g, x1, ey, 2.5 * ew); g.fillStyle = PAL.gold; g.fill(); starPath(g, x2, ey, 2.3 * ew); g.fill(); }
      else if (acc === 'pucker') {                           // screwed up tight
        g.beginPath(); g.moveTo(x1 - 1.3 * ew, ey - 1.1 * ew); g.lineTo(x1 + ew, ey); g.lineTo(x1 - 1.3 * ew, ey + 1.1 * ew);
        g.moveTo(x2 + 1.3 * ew, ey - 1.1 * ew); g.lineTo(x2 - ew, ey); g.lineTo(x2 + 1.3 * ew, ey + 1.1 * ew); g.strokeStyle = mark; g.lineWidth = lw; g.stroke();
      } else if (lid > 0.8) {                                // shut: an arch when the mouth is glad, a lash line else
        g.beginPath();
        if (m > 0.5) { arcAt(g, x1, ey + 0.7 * ew, 1.3 * ew, 1.15 * PI, 1.85 * PI); arcAt(g, x2, ey + 0.7 * ew, 1.2 * ew, 1.15 * PI, 1.85 * PI); }
        else { arcAt(g, x1, ey - 0.5 * ew, 1.3 * ew, 0.15 * PI, 0.85 * PI); arcAt(g, x2, ey - 0.5 * ew, 1.2 * ew, 0.15 * PI, 0.85 * PI); }
        g.strokeStyle = mark; g.lineWidth = lw; g.stroke();
      } else {
        q = eh * (1 - 0.72 * lid); y0 = ey + eh * lid * 0.45 + (f[8] || 0) * 0.04 * r; y1 = (f[7] || 0) * 0.05 * r;
        if (so) { g.beginPath(); g.ellipse(x1, y0, ew * 1.3, q * 1.2, 0, 0, TAU); if (acc !== 'wink') { g.moveTo(x2 + ew * 1.2, y0); g.ellipse(x2, y0, ew * 1.2, q * 1.17, 0, 0, TAU); } g.fillStyle = so; g.fill(); }   // the socket: two small patches 1.3 times the eye, never joined across the nose
        g.beginPath(); g.ellipse(x1 + y1, y0, ew, q, 0, 0, TAU);                                   // tall ink beans, never circles
        if (acc === 'wink') { g.fillStyle = ink; g.fill(); g.beginPath(); arcAt(g, x2, ey - 0.3 * ew, 1.2 * ew, 0.15 * PI, 0.85 * PI); g.strokeStyle = mark; g.lineWidth = lw; g.stroke(); }
        else { g.moveTo(x2 + y1 + ew * 0.92, y0); g.ellipse(x2 + y1, y0, ew * 0.92, q * 0.96, 0, 0, TAU); g.fillStyle = ink; g.fill(); }
        if (lid > 0.28) { g.beginPath(); g.moveTo(x1 - 1.25 * ew, y0 - q); g.lineTo(x1 + 1.25 * ew, y0 - q); g.moveTo(x2 - 1.15 * ew, y0 - q); g.lineTo(x2 + 1.15 * ew, y0 - q); g.strokeStyle = ink; g.lineWidth = lw * 0.55; g.stroke(); }   // heavy lids
      }
    }
    // brows: their inner ends (between the eyes) go up when worried and down when cross
    g.beginPath(); y0 = by - s * 0.09 * r; y1 = by + s * 0.05 * r; q = 0.05 * r * (1 + f[0]);
    g.moveTo(x1 - bl, y1); g.quadraticCurveTo(x1, (y0 + y1) / 2 - q, x1 + bl, y0);
    y0 -= (l.browUp || 0) * r; y1 -= (l.browUp || 0) * r;
    g.moveTo(x2 - bl * 0.85, y0); g.quadraticCurveTo(x2, (y0 + y1) / 2 - q, x2 + bl * 0.9, y1);
    g.strokeStyle = bro; g.lineWidth = (l.brow ? 0.11 : 0.08) * r + 0.5; g.stroke();
    // the mouth
    y0 = my - m * 0.05 * r + sk * 0.05 * r; y1 = my - m * 0.05 * r - sk * 0.05 * r;
    if (acc === 'straw' || acc === 'cheeks') ell(g, mx + 0.14 * r, my, 0.065 * r + 0.4, 0.075 * r + 0.4, 0, MOUTH);
    else if (acc === 'pucker') { g.beginPath(); g.moveTo(mx - 0.2 * r, my); g.lineTo(mx - 0.1 * r, my - 0.08 * r); g.lineTo(mx, my + 0.04 * r); g.lineTo(mx + 0.1 * r, my - 0.08 * r); g.lineTo(mx + 0.2 * r, my); g.strokeStyle = lip; g.lineWidth = lw; g.stroke(); }
    else if (op > 0.12) {                                    // open: people speak, laugh and gasp with their mouths open
      g.beginPath(); g.moveTo(mx - mw, y0); g.quadraticCurveTo(mx, my + m * 0.1 * r - op * 0.05 * r, mx + mw, y1);
      g.quadraticCurveTo(mx, my + m * 0.22 * r + op * 0.52 * r, mx - mw, y0); g.fillStyle = MOUTH; g.fill();
      if (acc === 'tongue' || acc === 'sweat') rrF(g, mx - 0.07 * r, my + 0.04 * r, 0.17 * r, (acc === 'tongue' ? 0.3 : 0.22) * r, 0.08 * r, TONGUE);   // tongue out
      else if (op > 0.45) ell(g, mx + 0.01 * r, my + m * 0.1 * r + op * 0.2 * r, mw * 0.5, op * 0.07 * r, 0, TONGUE);
    } else {
      arc3(g, mx - mw, y0, mx, my + m * 0.2 * r, mx + mw, y1, lw, lip);
      if (acc === 'pout') ell(g, mx, my + 0.1 * r, 0.1 * r, 0.05 * r, 0, lip);
      else if (acc === 'tongue-corner') ell(g, mx + mw * 0.9, y1 + 0.04 * r, 0.06 * r + 0.3, 0.05 * r + 0.3, 0, TONGUE);
    }
    if (acc === 'cheeks') { ell(g, 0.9 * r, 0.42 * r, 0.2 * r, 0.19 * r, 0, c.blush); ell(g, 0.06 * r, 0.46 * r, 0.2 * r, 0.16 * r, 0, c.blush); }   // cheeks blown out
    else if (acc === 'pucker' || acc === 'hearts') { g.beginPath(); g.ellipse(0.08 * r, 0.46 * r, 0.16 * r, 0.09 * r, 0.2, 0, TAU); g.ellipse(0.86 * r, 0.44 * r, 0.1 * r, 0.08 * r, 0, 0, TAU); g.fillStyle = c.blush; g.fill(); }
  }
  /** a blink on a baked face: lids in the skin's own colour and a lash line */
  function lids(g, r, l) {
    var ew = 0.1 * r + 0.3, eh = 0.155 * r + 0.4, ey = 0.1 * r, c = tones(l), fc = faceCols(l), ex = EX[(l.es || 0) + 1], x1 = ex[0] * r, x2 = ex[1] * r;
    g.beginPath(); g.ellipse(x1, ey, ew * 1.5, eh * 1.36, 0, 0, TAU); g.ellipse(x2, ey, ew * 1.4, eh * 1.32, 0, 0, TAU); g.fillStyle = c.skin; g.fill();
    g.beginPath(); arcAt(g, x1, ey - 0.5 * ew, 1.3 * ew, 0.15 * PI, 0.85 * PI); arcAt(g, x2, ey - 0.5 * ew, 1.2 * ew, 0.15 * PI, 0.85 * PI);
    g.strokeStyle = fc.dk ? tq(fc.white, c.L) : INK; g.lineWidth = Math.max(1.1, 0.075 * r); g.stroke();
  }

  /* ---- heads -----------------------------------------------------------------------------------------------------------
     In head units (origin at the head's centre, r its radius, facing +x). The top of every head is the skull every hat and
     haircut was cut for; the lower half is one of five jaws, so no head is a circle. hairBack() fills the style's mass behind
     the head, the face covers its inside, and the front hair lies over the scalp with its hairline. Nothing is stroked round.
     hairTails() draws the parts that swing (ponytail, pigtails, braids) live, so they can follow a beat late. */
  var SKULL = [-0.94, -0.2, -0.68, -0.86, 0, -1.03, 0.74, -0.84, 1.04, -0.2];
  var JAW = [[1.08, 0.36, 0.86, 0.9, 0.3, 1.1, -0.3, 1.0, -0.84, 0.52],           // round
    [1.02, 0.3, 0.7, 0.9, 0.3, 1.3, -0.18, 1.12, -0.78, 0.46],                       // egg: a narrow chin
    [1.2, 0.5, 0.96, 0.98, 0.3, 1.04, -0.36, 0.94, -0.88, 0.48],                     // cheeky bean: wide low cheeks
    [1.0, 0.44, 0.84, 1.1, 0.36, 1.42, -0.22, 1.24, -0.8, 0.58],                     // long
    [1.1, 0.46, 1.06, 1.04, 0.42, 1.16, -0.46, 1.1, -0.92, 0.58]];                   // soft square
  var BK = [-0.88, 0.5, -1.08, 0.2, -1.12, -0.36, -0.8, -0.95, -0.18, -1.15, 0.52, -1.06], BK2 = BK.slice(2).concat([0.96, -0.76]);
  var FRONTP = {                                            // the front hair, from where the hairline meets the face's edge, round the ear and over the top (nothing comes lower than -0.36 in front: brows live there)
    crop: [0.9, -0.68, 0.52, -0.7, 0.14, -0.48, -0.04, -0.16, 0, 0.16, -0.36, 0.4].concat(BK),
    swoop: [1.03, -0.44, 0.66, -0.34, 0.24, -0.58, -0.02, -0.2, 0, 0.16, -0.36, 0.4].concat(BK, [0.96, -0.76]),
    high: [0.76, -0.8, 0.42, -0.7, 0.12, -0.46, -0.04, -0.16, 0, 0.16, -0.36, 0.4].concat(BK),
    fringe: [1.04, -0.46, 0.82, -0.32, 0.62, -0.46, 0.42, -0.32, 0.14, -0.46, -0.04, -0.14, 0, 0.16, -0.36, 0.4].concat(BK, [0.96, -0.78]),
    long: [1.03, -0.44, 0.64, -0.34, 0.24, -0.56, 0.04, -0.06, 0.2, 0.56, 0.16, 1.06, -0.5, 1.08].concat(BK2),
    bob: [1.04, -0.46, 0.82, -0.32, 0.62, -0.46, 0.42, -0.32, 0.18, -0.46, 0.06, 0, 0.22, 0.56, 0.2, 1.02, -0.5, 1.04].concat(BK2)
  };
  var HLN = { crop: 12, swoop: 12, high: 12, fringe: 16, long: 14, bob: 18 };   // how many of FRONTP's numbers are the hairline
  var JAWB = JAW.map(function (j) { var o = [], i; for (i = j.length - 2; i >= 0; i -= 2) o.push(j[i], j[i + 1]); return o; });   // each jaw from the nape round to the cheek
  var NC = 0.455 * PI;                                      // long hair covers the head's back right down to the neck
  function napeAt(t) { return t === 'long' || t === 'bob' ? NC : 0.86 * PI; }
  function hairType(l) { var st = l.style || 'side'; return l.hv && FRINGE[st] ? 'fringe' : HL[st] || 'crop'; }
  /** a lock in two joints hanging from (px, py): a = 0 straight down, more = swung back; a2 is the tip's own angle */
  function lock(g, px, py, a1, a2, l1, l2, w) {
    var jx = px - Math.sin(a1) * l1, jy = py + Math.cos(a1) * l1, tx = jx - Math.sin(a2) * l2, ty = jy + Math.cos(a2) * l2, nx = Math.cos(a1) * w, ny = Math.sin(a1) * w;
    g.moveTo(px + nx * 0.8, py + ny * 0.8); g.quadraticCurveTo(jx + nx * 1.6, jy + ny * 1.6, tx, ty); g.quadraticCurveTo(jx - nx * 1.3, jy - ny * 1.3, px - nx * 0.8, py - ny * 0.8); g.closePath();
  }
  function hairTails(ctx, r, st, col, sw, prop, tip) {
    var i, q, L = P.light(SS.env);
    if (tip == null) tip = sw;
    if (st === 'ponyUp') {                                    // Reka's: out behind the cap in one thick lock, its tip flicking up
      i = tq(col, L); q = tq(shade(col, 0.3), L);
      ctx.save(); ctx.translate(-0.93 * r, -0.36 * r); ctx.rotate(-sw * 0.26); ctx.scale(r, r);
      ctx.beginPath(); ctx.moveTo(0.08, -0.2); ctx.bezierCurveTo(-0.42, -0.5, -0.86, -0.36, -1.18 - 0.08 * tip, -0.84 - 0.3 * tip);
      ctx.bezierCurveTo(-1.08, -0.1, -0.78, 0.44, -0.3, 0.36); ctx.quadraticCurveTo(-0.02, 0.32, 0.06, 0.14); ctx.closePath(); ctx.fillStyle = i; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-0.1, 0.02); ctx.quadraticCurveTo(-0.7, 0.06, -0.98 - 0.06 * tip, -0.42 - 0.2 * tip); ctx.strokeStyle = q; ctx.lineWidth = 0.07; ctx.stroke();
      ctx.restore(); return;
    }
    ctx.beginPath();
    if (st === 'pony') lock(ctx, -0.95 * r, -0.38 * r, 0.6 + sw * 0.3, 0.3 + tip * 0.45, 0.5 * r, 0.62 * r, 0.27 * r);
    else if (st === 'pigtails') { lock(ctx, -0.84 * r, 0.34 * r, 0.5 + sw * 0.26, 0.2 + tip * 0.36, 0.36 * r, 0.4 * r, 0.21 * r); lock(ctx, -0.95 * r, -0.44 * r, 1.25 + sw * 0.26, 0.7 + tip * 0.36, 0.36 * r, 0.4 * r, 0.21 * r); }
    else if (st === 'braids') for (i = 0; i < 4; i++) { q = (0.25 - i * 0.02) * r; oval(ctx, (-0.98 - i * 0.04 - sw * i * 0.06 - tip * i * 0.03) * r, (0.36 + i * 0.37) * r, q, q, 0); }
    else return;
    ctx.fillStyle = tq(col, L); ctx.fill();
    if (st === 'braids') ell(ctx, (-1.1 - sw * 0.18 - tip * 0.09) * r, 1.66 * r, 0.12 * r, 0.12 * r, 0, tq(prop, L));
  }
  function hairBack(g, r, st, col, hv) {
    var t = hv && FRINGE[st] ? 'fringe' : HL[st] || 'crop', R = r + 3.5, i, a, q;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, napeAt(t), TAU + Math.asin(FRONT[t])); g.closePath();
    // every extra shape winds clockwise like the arcs, so the nonzero fill unites them into one silhouette
    switch (st) {
      case 'crop': if (hv) oval(g, -0.34 * r, -1.02 * r, 0.26 * r, 0.16 * r, -0.7); break;                // a cowlick
      case 'side': oval(g, 0.25 * r, -0.86 * r, 0.62 * r, 0.3 * r, -0.25); if (hv) oval(g, -0.5 * r, -0.98 * r, 0.24 * r, 0.15 * r, -0.8); break;
      case 'quiff': oval(g, 0.42 * r, -1.02 * r, 0.58 * r, 0.38 * r, -0.45); break;
      case 'spiky':
        g.moveTo(0, 0);
        for (i = 0; i <= 8; i++) { a = PI * (0.95 + i * 0.11); q = i % 2 ? 1.44 * r : R - 1; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
        g.closePath(); break;
      case 'curly': for (i = 0; i < 7; i++) { a = PI * (0.88 + i * 0.16); oval(g, Math.cos(a) * 0.98 * r, Math.sin(a) * 0.98 * r, 0.3 * r, 0.3 * r, 0); } break;
      case 'curls': for (i = 0; i < 7; i++) { a = PI * (0.8 + i * 0.15); oval(g, Math.cos(a) * 1.0 * r, Math.sin(a) * 1.0 * r, 0.36 * r, 0.36 * r, 0); } break;   // Meyer's: a scalloped mass
      case 'afro':
        oval(g, -0.1 * r, -0.3 * r, r, r, 0);
        for (i = 0; i < 9; i++) { a = PI * (0.7 + i * 0.15); oval(g, -0.1 * r + Math.cos(a) * r, -0.3 * r + Math.sin(a) * r, 0.32 * r, 0.32 * r, 0); }
        break;
      case 'bun': oval(g, -0.45 * r, -1.1 * r, 0.38 * r, 0.36 * r, 0); break;
      case 'buns': oval(g, -0.62 * r, -0.92 * r, 0.34 * r, 0.34 * r, 0); oval(g, 0.3 * r, -1.1 * r, 0.34 * r, 0.34 * r, 0); break;
      case 'long':
        g.moveTo(-r, -0.3 * r); g.lineTo(0.28 * r, 0.3 * r); g.lineTo(0.22 * r, 1.55 * r);
        g.quadraticCurveTo(-0.4 * r, 1.95 * r, -r, 1.6 * r); g.quadraticCurveTo(-1.2 * r, 0.6 * r, -r, -0.3 * r); break;
      case 'bob':
        g.moveTo(-r, -0.3 * r); g.lineTo(0.3 * r, 0.2 * r); g.lineTo(0.3 * r, r); g.lineTo(-1.06 * r, r);
        g.quadraticCurveTo(-1.2 * r, 0.3 * r, -r, -0.3 * r); break;
    }
    g.fillStyle = col; g.fill();
  }
  // headgear, in head units; ht = the top of the hair, so every hat sits on the hair rather than on a bald scalp. No hat comes
  // lower than -0.36 r in front of the face: the brows are drawn live there
  function capOn(g, r, ht, col, lemon, back, up) {
    var cy = -0.58 * r, ry = cy - ht + 2, f = back ? -1 : 1, dk = col === LEMON ? PAL.lemonDeep : shade(col, 0.28);
    if (up) { g.save(); g.rotate(-0.2 * f); }
    fillP(g, [f * 0.4 * r, cy - 0.04 * r, f * 1.28 * r, cy - 0.12 * r, f * 1.66 * r, cy + 0.06 * r, f * 1.5 * r, cy + 0.2 * r, f * 0.9 * r, cy + 0.2 * r, f * 0.42 * r, cy + 0.14 * r], dk);   // the bill, its underside in shade
    g.beginPath(); g.moveTo(-r - 3.5, cy + 0.1 * r); g.ellipse(0, cy + 0.1 * r, r + 3.5, ry + 0.1 * r, 0, PI, TAU); g.closePath(); g.fillStyle = col; g.fill();
    arc3(g, f * 0.3 * r, cy + 0.06 * r, f * 0.5 * r, cy - ry * 0.7, f * 0.02 * r, cy - ry, Math.max(1, 0.05 * r), dk);                          // a seam
    if (lemon) {                                             // the Squeezers' mark: a lemon cap with its stem and leaf, and one crisp paper touch in place of a rim
      ell(g, -f * 0.02 * r, cy - ry - 0.02 * r, 0.09 * r, 0.07 * r, 0, PAL.leafDeep); ell(g, -f * 0.26 * r, cy - ry - 0.1 * r, 0.24 * r, 0.1 * r, f * 0.5, PAL.leaf);
      if (col === LEMON) arc3(g, -0.7 * r, cy - ry * 0.42, -0.5 * r, cy - ry * 0.8, -0.16 * r, cy - ry * 0.9, Math.max(1.2, 0.07 * r), PAL.lemonPale);
    } else ell(g, 0, cy - ry, 0.11 * r + 0.6, 0.07 * r + 0.4, 0, dk);
    if (up) g.restore();
    return cy + 0.2 * r;
  }
  function sunHat(g, r, ht, col, band, small) {
    var by = -0.68 * r, top = ht - (small ? 7 : 12), w = small ? 1.34 * r : 1.62 * r, dk = shade(col, 0.26);
    ell(g, 0.1 * r, by + 0.06 * r, w, 0.27 * r, 0, dk);                                                           // the brim's underside
    fillP(g, [-0.98 * r, by + 0.02 * r, -0.9 * r, top, 0, top - 0.06 * r, 0.9 * r, top, 0.98 * r, by + 0.02 * r], col);
    rrF(g, -0.94 * r, by - 0.34 * r, 1.88 * r, 0.22 * r, 0.05 * r, band);
    ell(g, 0.1 * r, by - 0.02 * r, w, 0.22 * r, 0, col);
    if (small) { ell(g, -0.5 * r, by - 0.26 * r, 0.17 * r, 0.16 * r, 0, PAL.berry); ell(g, -0.5 * r, by - 0.26 * r, 0.06 * r, 0.06 * r, 0, MUSTARD); }
    return by + 0.33 * r;
  }
  function bucketHat(g, r, ht, col, band) {
    var by = -0.66 * r, ry = by - ht + 3;
    fillP(g, [-0.98 * r, by - 0.04 * r, 0.98 * r, by - 0.04 * r, 1.42 * r, by + 0.24 * r, -1.42 * r, by + 0.24 * r], shade(col, 0.2), true);   // the brim, sloping
    g.beginPath(); g.moveTo(-0.96 * r, by); g.ellipse(0, by, 0.96 * r, ry, 0, PI, TAU); g.closePath(); g.fillStyle = col; g.fill();
    seg(g, -0.9 * r, by - 0.1 * r, 0.9 * r, by - 0.1 * r, 0.13 * r, band);
    return by + 0.24 * r;
  }
  function visor(g, r, col) {
    g.beginPath(); g.ellipse(0, -0.86 * r, r + 1.5, 0.2 * r, 0, 0, PI); g.strokeStyle = col; g.lineWidth = 0.16 * r + 1.5; g.stroke();
    fillP(g, [0.42 * r, -0.74 * r, 1.26 * r, -0.76 * r, 1.7 * r, -0.5 * r, 1.14 * r, -0.4 * r, 0.44 * r, -0.54 * r], shade(col, 0.2));
  }
  function fedora(g, r, ht) {
    var by = -0.7 * r, top = ht - 7, col = '#5b4a7a';
    ell(g, 0.06 * r, by + 0.05 * r, 1.42 * r, 0.24 * r, -0.06, shade(col, 0.3));
    fillP(g, [-0.94 * r, by, -0.84 * r, top + 2, -0.4 * r, top - 3, 0.02 * r, top + 5, 0.44 * r, top - 3, 0.86 * r, top + 2, 0.94 * r, by], col);
    rrF(g, -0.9 * r, by - 0.3 * r, 1.8 * r, 0.2 * r, 0.04 * r, MUSTARD);
    ell(g, 0.06 * r, by - 0.03 * r, 1.42 * r, 0.2 * r, -0.06, col);
    return by + 0.3 * r;
  }
  function beanie(g, r, ht, col) {
    var cy = -0.5 * r, ry = cy - ht + 4, i;
    ell(g, -0.05 * r, cy - ry - 0.06 * r, 0.22 * r, 0.2 * r, 0, tint(col, 0.45));                                  // the bobble
    g.beginPath(); g.moveTo(-r - 3, cy); g.ellipse(0, cy, r + 3, ry, 0, PI, TAU); g.closePath(); g.fillStyle = col; g.fill();
    rrF(g, -r - 4, cy - 0.2 * r, 2 * r + 8, 0.3 * r, 0.12 * r, tint(col, 0.28));
    g.beginPath(); for (i = -2; i <= 2; i++) { g.moveTo(i * 0.38 * r, cy - 0.14 * r); g.lineTo(i * 0.38 * r, cy + 0.04 * r); } g.strokeStyle = shade(col, 0.22); g.lineWidth = Math.max(1, 0.06 * r); g.stroke();
    return cy + 0.1 * r;
  }
  function helmet(g, r, col) {
    var cy = -0.42 * r, R = r + 4;
    g.beginPath(); g.moveTo(-R, cy + 0.1 * r); g.ellipse(0, cy, R, r * 0.72 + 2, 0, PI, TAU); g.quadraticCurveTo(0.2 * r, cy - 0.12 * r, -R, cy + 0.1 * r); g.closePath(); g.fillStyle = col; g.fill();
    g.beginPath(); g.moveTo(-0.3 * r, cy - 0.56 * r); g.lineTo(0.06 * r, cy - 0.3 * r); g.moveTo(0.1 * r, cy - 0.62 * r); g.lineTo(0.44 * r, cy - 0.36 * r); g.strokeStyle = shade(col, 0.5); g.lineWidth = Math.max(1.4, 0.11 * r); g.stroke();   // vents
    seg(g, -0.06 * r, cy, 0.26 * r, 0.9 * r, Math.max(1, 0.06 * r), PAL.inkSoft);                                    // chin strap
    return cy + 0.1 * r;
  }
  function flatCap(g, r, ht, col) {
    var y = -0.62 * r, top = ht - 4;
    fillP(g, [0.3 * r, y, 0.9 * r, y - 0.06 * r, 1.56 * r, y + 0.08 * r, 1.44 * r, y + 0.2 * r, 0.8 * r, y + 0.22 * r], shade(col, 0.26));
    fillP(g, [-r - 3.5, y + 0.06 * r, -r - 2, top + 0.1 * r, -0.3 * r, top - 0.1 * r, 0.6 * r, top, r + 4, top + 0.5 * r, r + 5, y + 0.02 * r, 0.3 * r, y + 0.08 * r], col);
    arc3(g, -0.6 * r, y - 0.26 * r, 0, y - 0.5 * r, 0.7 * r, y - 0.22 * r, Math.max(1, 0.05 * r), shade(col, 0.22));
    return y + 0.2 * r;
  }
  var COVER = { cap: 1, capBack: 1, bucket: 1, beanie: 1, helmet: 1, flat: 1, sunhat: 1, brim: 1, fedora: 1 };   // hats that hide the top of the hair: a fringe shows under each, so nobody looks bald beneath one
  var HEAD_M = { rim: 0, tex: 0, shade: 0, fade: 0 };
  /* The head and all that is fixed to it, around its centre: hair, the still parts of the face, hat. ex: a FACE name to bake that
     face in (a small head, and the stand's crew), or null for a head whose face is drawn live. lit = where the sun is in the
     figure's own space (-1 behind them, 1 in front): part() bakes that side mirrored, so the rim always lands on the screen's left. */
  function headArt(g, l, k, ex, lit) {
    var r = geo(l, k).r, st = l.style || 'side', prop = l.prop || PROP[0], hat = l.cap ? (l.capBack ? 'capBack' : 'cap') : l.hat, hc = l.cap || l.hatCol || prop;
    var ht = -(r * (1 + (LIFT[st] || 0)) + 3.5), sk = l.skin, hr = lum(l.hair) < 0.45 ? 0 : 0.25, t = hairType(l), fc = faceCols(l), small = r * CSSU < LIVE_R, fp, lo, i, q, f;
    hairBack(g, r, st, l.hair, l.hv);
    fp = fillP(g, sc(SKULL.concat(JAW[l.jaw || 0]), r), sk);
    zone(sc(FRONTP[t].slice(0, HLN[t]).concat(JAWB[l.jaw || 0], [1.04, -0.2]), r), false, 0.35, 0);   // the skin: from the hairline round the jaw (the rest of the head is hair, the sprite's own material)
    if (!small) {                                            // the still parts of a face: cheeks, freckles, a nose. A head under 9 px is eyes, brows and a mouth
      if (l.blush) { i = 3 + ((l.n || 0) * 7 | 0); fillP(g, P.blobPts(0.07 * r, 0.48 * r, 0.19 * r, 0.1 * r, i, 6, 0.34), fc.blush); fillP(g, P.blobPts(0.87 * r, 0.46 * r, 0.1 * r, 0.085 * r, i + 1, 5, 0.3), fc.blush); }   // blush: two uneven patches, never circles
      if (l.freckles) { g.beginPath(); for (i = 0; i < FRK.length; i += 2) arcAt(g, FRK[i] * r, (FRK[i + 1] + 0.06) * r, 0.035 * r + 0.3, 0, TAU); g.fillStyle = mix(sk, '#96542e', 0.6); g.fill(); }
      if (!l.nose) arc3(g, 0.5 * r, 0.2 * r, 0.64 * r, 0.36 * r, 0.46 * r, 0.38 * r, Math.max(1, 0.06 * r), ART.rim(sk));
    }
    if (l.nose === 1) ell(g, 1.07 * r, 0.31 * r, 0.16 * r, 0.14 * r, 0, sk);                                         // a button nose, past the face's own edge: it shows in the outline
    else if (l.nose === 2) fillP(g, [0.9 * r, -0.02 * r, 1.12 * r, 0.14 * r, 1.3 * r, 0.4 * r, 1.12 * r, 0.47 * r, 0.9 * r, 0.42 * r], sk);   // a long one
    if (l.fh === 'beard') {                                  // along the jaw, cut to the face's own edge
      g.save(); P.trace(g, fp, true); g.clip();
      g.beginPath(); g.arc(0, 0, 1.5 * r, -0.03 * PI, 0.62 * PI); g.quadraticCurveTo(0.14 * r, 0.6 * r, 0.3 * r, 0.34 * r); g.quadraticCurveTo(0.72 * r, 0.54 * r, 1.5 * r, -0.14 * r); g.fillStyle = l.hair; g.fill(); g.restore();
    }
    fillP(g, sc(FRONTP[t], r), l.hair);
    g.beginPath(); arcAt(g, 0, 0, r * 0.84, 1.02 * PI, 1.26 * PI); arcAt(g, 0, 0, r * 0.64, 1.3 * PI, 1.54 * PI); g.strokeStyle = shade(l.hair, 0.32); g.lineWidth = 0.07 * r + 0.4; g.stroke();   // two darker strands along the fall
    g.beginPath(); arcAt(g, 0, 0, r * 0.95, 1.2 * PI, 1.46 * PI); arcAt(g, 0, 0, r * 0.74, 1.06 * PI, 1.2 * PI); arcAt(g, 0, 0, r * 0.5, 1.36 * PI, 1.58 * PI); g.strokeStyle = tint(l.hair, lum(l.hair) < 0.45 ? 0.2 : 0.38); g.lineWidth = 0.045 * r + 0.3; g.stroke();   // and three where the brush left it lighter: the tracks follow the hair, not a hatch
    if (l.pencil) { g.lineCap = 'butt'; seg(g, -0.66 * r, 0.1 * r, -0.16 * r, -0.13 * r, Math.max(1.4, 0.11 * r), l.pencil); seg(g, -0.16 * r, -0.13 * r, -0.06 * r, -0.176 * r, Math.max(1.4, 0.11 * r), PAL.kraft); g.lineCap = 'round'; seg(g, -0.05 * r, -0.18 * r, -0.03 * r, -0.19 * r, Math.max(1, 0.05 * r), INK); }   // tucked over the ear
    if (!EARLESS[st]) {
      ell(g, -0.12 * r, 0.17 * r, 0.15 * r, 0.2 * r, 0, sk);
      if (!small) { g.beginPath(); g.arc(-0.1 * r, 0.18 * r, 0.07 * r, 0.6 * PI, 1.5 * PI); g.strokeStyle = ART.rim(sk); g.lineWidth = Math.max(0.8, 0.045 * r); g.stroke(); if (l.ear) ell(g, -0.13 * r, 0.42 * r, 0.07 * r + 0.6, 0.07 * r + 0.6, 0, PAL.gold); }
    }
    if (st === 'pony' || st === 'ponyUp') ell(g, st === 'pony' ? -0.93 * r : -0.94 * r, st === 'pony' ? -0.4 * r : -0.36 * r, 0.14 * r, 0.14 * r, 0, prop);
    else if (st === 'pigtails') { ell(g, -0.86 * r, 0.34 * r, 0.14 * r, 0.14 * r, 0, prop); ell(g, -0.95 * r, -0.44 * r, 0.14 * r, 0.14 * r, 0, prop); }
    if (COVER[hat]) fillP(g, [0.92 * r, -0.46 * r, 0.72 * r, -0.34 * r, 0.5 * r, -0.44 * r, 0.3 * r, -0.34 * r, 0.06 * r, -0.44 * r, 0.02 * r, -0.76 * r, 0.76 * r, -0.76 * r], l.hair);
    if (l.fh === 'mo') arc3(g, 0.24 * r, 0.47 * r, 0.46 * r, 0.3 * r, 0.7 * r, 0.45 * r, 0.13 * r + 0.5, l.hair);
    if (ex) face(g, r, l, FACE[ex] || FACE.flat, ACCENT[ex], false, null);
    if (l.glasses || l.shades) {
      q = 0.27 * r; i = 0.12 * r; f = EX[(l.es || 0) + 1]; lo = f[1] * r; f = f[0] * r; g.beginPath();
      if (l.shades) { g.rect(f - q, i - q * 0.62, 2 * q, 1.3 * q); g.rect(lo - q * 0.9, i - q * 0.62, 1.8 * q, 1.3 * q); g.fillStyle = PAL.indigo; g.fill(); }
      else {
        if (l.gv) { g.rect(f - q, i - q * 0.8, 2 * q, 1.6 * q); g.rect(lo - q * 0.9, i - q * 0.8, 1.8 * q, 1.6 * q); } else { arcAt(g, f, i, q, 0, TAU); arcAt(g, lo, i, q * 0.92, 0, TAU); }
        g.moveTo(f - q, i); g.lineTo(-0.06 * r, i - 0.04 * r); g.lineJoin = 'round'; g.strokeStyle = l.glasses; g.lineWidth = Math.max(1.1, 0.07 * r); g.stroke();
      }
    }
    lo = null;
    switch (hat) {
      case 'cap': lo = capOn(g, r, ht, hc, !!l.cap, false, false); break;
      case 'capBack': lo = capOn(g, r, ht, hc, !!l.cap, true, !!l.cap);
        if (l.cap && st === 'curls') { g.beginPath(); oval(g, 0.44 * r, -0.74 * r, 0.21 * r, 0.2 * r, 0); oval(g, 0.7 * r, -0.62 * r, 0.22 * r, 0.2 * r, 0); oval(g, 0.92 * r, -0.46 * r, 0.17 * r, 0.16 * r, 0); g.fillStyle = l.hair; g.fill(); }   // Meyer's curls push out through the cap's gap
        break;
      case 'bucket': lo = bucketHat(g, r, ht, hc, prop); break;
      case 'sunhat': lo = sunHat(g, r, ht, hc, prop, false); break;
      case 'brim': lo = sunHat(g, r, ht, hc, prop, true); break;
      case 'visor': visor(g, r, k === 'tourist' ? prop : hc); break;
      case 'fedora': lo = fedora(g, r, ht); break;
      case 'beanie': lo = beanie(g, r, ht, hc); break;
      case 'helmet': lo = helmet(g, r, hc); break;
      case 'flat': lo = flatCap(g, r, ht, hc); break;
      case 'phones':                                        // headphones: band over the hair, a cup on the ear
        g.beginPath(); g.ellipse(0.16 * r, 0.1 * r, 0.42 * r, 0.1 * r - ht + 1.5, 0, PI, 1.5 * PI); g.strokeStyle = prop; g.lineWidth = 0.18 * r + 1; g.stroke();
        rrF(g, -0.4 * r, -0.16 * r, 0.5 * r, 0.66 * r, 0.2 * r, prop); rrF(g, -0.3 * r, -0.04 * r, 0.3 * r, 0.42 * r, 0.14 * r, shade(prop, 0.3));
        break;
      case 'band':                                          // a sweatband round the forehead, its knot flying behind
        fillP(g, [-1.0 * r, -0.62 * r, -1.5 * r, -0.5 * r, -1.62 * r, -0.2 * r, -1.36 * r, -0.3 * r, -1.02 * r, -0.44 * r], prop);
        g.beginPath(); g.ellipse(0, -0.86 * r, r + 1.5, 0.22 * r, 0, 0, PI); g.strokeStyle = prop; g.lineWidth = 0.2 * r + 1.5; g.stroke();
        break;
    }
    if (lo != null) {                                        // the hat's own material, over the hair it covers: lemon takes no rim, no tracks and no violet
      fp = [-(1.7 * r + 6), -(1.66 * r + 18), 1.75 * r + 5, -(1.66 * r + 18), 1.75 * r + 5, lo, -(1.7 * r + 6), lo];
      i = matOf(hc); zone(fp, false, i.rim, i.tex, i.shade);
    }
    if (l.acc === 'bow') { fillP(g, [-0.5 * r, ht + 0.16 * r, -0.98 * r, ht - 0.14 * r, -0.92 * r, ht + 0.44 * r], prop, true); fillP(g, [-0.5 * r, ht + 0.16 * r, -0.06 * r, ht - 0.16 * r, -0.08 * r, ht + 0.42 * r], prop, true); ell(g, -0.5 * r, ht + 0.16 * r, 0.11 * r, 0.11 * r, 0, shade(prop, 0.3)); }
    else if (l.acc === 'flower') { for (i = 0; i < 5; i++) ell(g, -0.72 * r + Math.cos(i * 1.257) * 0.15 * r, -0.62 * r + Math.sin(i * 1.257) * 0.15 * r, 0.11 * r + 0.4, 0.11 * r + 0.4, 0, PAPER); ell(g, -0.72 * r, -0.62 * r, 0.09 * r + 0.3, 0.09 * r + 0.3, 0, MUSTARD); }
    else if (l.acc === 'hband') { g.beginPath(); g.arc(0, 0, r + 2, 1.16 * PI, 1.7 * PI); g.strokeStyle = prop; g.lineWidth = 0.16 * r + 1.4; g.stroke(); }
    else if (l.acc === 'clip') seg(g, -0.02 * r, -0.74 * r, 0.24 * r, -0.64 * r, Math.max(1.6, 0.13 * r), prop);
    i = -lit;                                                // the side away from the sun: the far cheek and under the chin, or the nape. A lemon cap stays out of it (lemon never goes violet)
    shadeOn(g, -i * 0.3 * r, -0.36 * r, 1.2 * r, 1.3 * r, hc === LEMON && lo != null ? lo : -4 * r, false, 0.2);
    HEAD_M.rim = hr;
    return HEAD_M;
  }
  var FRK = [0.02, 0.3, 0.13, 0.35, 0.04, 0.43, 0.76, 0.3, 0.86, 0.35];   // freckles, head units

  /* The rig's proportions for a look and kind, into GEO (H = the figure's height; y is up-negative from the feet). The heights
     (H, sh, hip, hy) and the arm's reach are fixed for every kind: the stand's poses are measured from them. kg = the kind's KIND row. */
  var GEO = { H: 0, r: 0, sh: 0, hip: 0, hy: 0, tw: 0, bw: 0, belly: 0, lw: 0, aw: 0, kg: KIND.any };
  function geo(l, k) {
    var H = W.CHAR_H * l.s, b = BUILD[l.build == null ? 1 : l.build], th = 0.62 + 0.38 * Math.min(1, l.s), g = GEO, kg = KIND[k] || KIND.any;
    g.kg = kg; g.H = H; g.r = 0.178 * H * (l.head || kg.head); g.sh = -0.7 * H; g.hip = -0.4 * H; g.hy = g.sh - (0.8 + kg.nk) * g.r;   // nk: a grown-up's head sits on a neck
    g.tw = b[0] * H * kg.sw; g.bw = b[1] * H * kg.hw; g.belly = b[2] * H; g.lw = (8.6 + b[3]) * th * kg.lw; g.aw = 6.2 * th * th;      // limbs a little thinner on small people
    return g;
  }
  function torsoPath(ctx, T, B, tw, bw, bel, rad) {          // rounded shoulders; the front edge carries a round build's belly (Dex's blazer is cut with this too)
    var m = Math.max(tw, bw);
    ctx.beginPath(); ctx.moveTo(-tw + rad, T); ctx.lineTo(tw - rad, T); ctx.quadraticCurveTo(tw, T, tw, T + rad);
    ctx.quadraticCurveTo(m + bel * 1.5, T * 0.4 + B * 0.6, bw, B - 4); ctx.quadraticCurveTo(bw, B, bw - 4, B); ctx.lineTo(-bw + 4, B); ctx.quadraticCurveTo(-bw, B, -bw, B - 4);
    ctx.quadraticCurveTo(-m - bel * 0.4, T * 0.5 + B * 0.5, -tw, T + rad); ctx.quadraticCurveTo(-tw, T, -tw + rad, T); ctx.closePath();
  }
  /** the top's outline round the hips (0, 0), for a soft trace (the curve runs through the middle of each pair of points, so a bump
      is given twice over). The kind bends it: a kid's tummy, a teen's sunk chest and round back, a parent's pear, a runner's wedge,
      an elder's stoop, a tourist's belly, an office worker's square column. */
  function bodyPts(ge, T, B) {
    var kg = ge.kg, H = ge.H, tw = ge.tw, bw = ge.bw, e = 0.012 * H, hg = B - T, sl = kg.slope * H, bel = ge.belly, bk = kg.back * H, p, x, q;
    p = [-tw * 0.42, T - 0.016 * H, tw * 0.5, T - 0.016 * H];
    if (kg.sq) p.push(tw + 0.008 * H, T - 0.012 * H, tw + 0.016 * H, T + 0.004 * H, tw + 0.012 * H, T + 0.08 * H); else p.push(tw + 0.004 * H, T + sl);
    x = Math.min(0.27 * H, tw + (bw - tw) * kg.cy + (kg.chest * H + bel * 1.5) * 1.7); q = x - tw - (bw - tw) * kg.cy;   // the front edge at its fullest · how far that is past a straight side
    if (q > 0.03 * H) p.push(tw + (bw - tw) * (kg.cy - 0.24) + q * 0.62, T + hg * (kg.cy - 0.24), x, T + hg * kg.cy, bw + (x - bw) * 0.7, T + hg * Math.min(0.94, kg.cy + 0.22));   // a belly is round: three points, not one
    else p.push(x, T + hg * kg.cy);
    p.push(bw, B - e, bw - e, B, -bw + e, B, -bw, B - e,
      -(tw + (bw - tw) * 0.58) - bel * 0.5 - bk * 0.7, T + hg * 0.58, -tw - bk * 2, T + 0.13 * H);
    if (kg.sq) p.push(-tw - 0.012 * H, T + 0.08 * H, -tw - 0.016 * H, T + 0.004 * H, -tw - 0.008 * H, T - 0.012 * H); else p.push(-tw - 0.004 * H, T + sl);
    return p;
  }
  function skirt(g, top, bot, w0, w1, col) {
    var p = fillP(g, [-w0, top, w0, top, w1, bot - 3, w1 - 3, bot, -w1 + 3, bot, -w1, bot - 3], col, true), d = shade(col, 0.26);
    seg(g, w1 * 0.35, top + 5, w1 * 0.5, bot - 4, 1.4, d); seg(g, -w1 * 0.3, top + 6, -w1 * 0.42, bot - 4, 1.4, d);   // folds
    return p;
  }
  function matOf(col) { var v = lum(col); return col === LEMON ? LEMON_M : v < 0.4 ? DARK_M : v > 0.86 ? PALE_M : CLOTH_M; }
  function clothZ(p, soft, col, base) { var m = matOf(col); if (m !== matOf(base)) zone(p, soft, m.rim, m.tex, m.shade); }   // a zone only where the paint differs from the sprite's own
  /* The body and what is worn on it, around the hips (0, 0): bag, hood, neck, the top and its details, skirt, apron. Painted once per look. */
  function torsoArt(g, l, k, lit, hideLegs) {
    var ge = geo(l, k), kg = ge.kg, H = ge.H, T = ge.sh - ge.hip, B = (0.055 + kg.hem) * H, tw = ge.tw, bw = ge.bw, wear = l.wear || 'tee', legs = l.legs || 'trousers';
    var prop = l.prop || PROP[0], col = l.shirt, c2 = pap(l.shirt2) || PAPER, gc = l.gcol || PAPER, dk = shade(col, 0.3), sk = l.skin, coat = k === 'vip' && wear === 'jacket', ap = pap(l.apron), long2 = kg.coat && (coat || wear === 'dress'), body, y, i, p;
    if (kg.lean) g.transform(1, 0, kg.lean * H / T, 1, 0, 0);                                                       // posture: the whole top leans from the hips (an elder stoops, a teen slouches back)
    if (l.bag === 'backpack') { rrF(g, -tw - 0.11 * H, T + 0.02 * H, 0.17 * H, 0.27 * H, 0.05 * H, prop); rrF(g, -tw - 0.095 * H, T + 0.16 * H, 0.08 * H, 0.09 * H, 0.022 * H, shade(prop, 0.24)); }
    if (wear === 'hoodie') ell(g, -0.08 * H, T + 0.014 * H, 0.115 * H, 0.064 * H, -0.2, shade(col, 0.18));          // the hood, down
    g.lineCap = 'butt'; seg(g, 0.014 * H, T + 4, 0.016 * H + kg.fwd * H * 0.5, T - Math.max(0.075 * H, (0.3 + kg.nk) * ge.r), (0.056 + 0.014 * kg.head) * H, P.shaded(sk, 0.6)); g.lineCap = 'round';   // the neck, in the chin's shade, up under the head
    if (long2) skirt(g, -0.05 * H, kg.coat * H, bw, bw + 0.075 * H, col);   // the critic's long coat (or gown): it flares to the shin
    else if (wear === 'dress') skirt(g, -0.06 * H, 0.22 * H, bw, Math.max(0.2 * H, bw + 0.06 * H), col);
    body = fillP(g, bodyPts(ge, T, B), col);
    if (wear === 'stripe' || l.gfx === 'band') {
      g.save(); P.trace(g, body, true); g.clip();
      if (wear === 'stripe') { g.fillStyle = c2; for (y = T + 0.07 * H; y < B; y += 0.1 * H) g.fillRect(-0.3 * H, y, 0.6 * H, 0.045 * H); }
      else { g.fillStyle = gc; g.fillRect(-0.3 * H, T + 0.14 * H, 0.6 * H, 0.055 * H); }
      g.restore();
    }
    switch (wear) {
      case 'polo':
        fillP(g, [-0.03 * H, T - 0.012 * H, 0.045 * H, T + 0.07 * H, 0.05 * H, T - 0.014 * H], c2, true); fillP(g, [0.05 * H, T - 0.014 * H, 0.06 * H, T + 0.07 * H, 0.125 * H, T - 0.012 * H], c2, true);
        seg(g, 0.052 * H, T + 0.075 * H, 0.052 * H, T + 0.14 * H, 1.2, dk);
        break;
      case 'jacket':
        fillP(g, [-0.012 * H, T - 0.012 * H, 0.125 * H, T - 0.012 * H, 0.056 * H, T + 0.21 * H], c2, true);
        if (k === 'office') fillP(g, [0.04 * H, T + 0.03 * H, 0.07 * H, T + 0.03 * H, 0.085 * H, T + 0.2 * H, 0.055 * H, T + 0.26 * H, 0.025 * H, T + 0.2 * H], prop, true);   // a tie
        else { ell(g, 0.06 * H, T + 0.26 * H, 0.012 * H, 0.012 * H, 0, dk); ell(g, 0.06 * H, T + 0.33 * H, 0.012 * H, 0.012 * H, 0, dk); }
        seg(g, -0.012 * H, T, 0.05 * H, T + 0.2 * H, 0.024 * H, dk); seg(g, 0.125 * H, T, 0.066 * H, T + 0.2 * H, 0.024 * H, dk);   // lapels
        break;
      case 'hoodie':
        rrF(g, -0.075 * H, -0.13 * H, 0.18 * H, 0.1 * H, 0.03 * H, shade(col, 0.16));                               // pocket
        seg(g, 0.025 * H, T + 0.02 * H, 0.03 * H, T + 0.1 * H, 1.2, PAPER); seg(g, 0.075 * H, T + 0.02 * H, 0.08 * H, T + 0.1 * H, 1.2, PAPER);
        break;
      case 'overalls':
        ell(g, 0.04 * H, T - 0.004 * H, 0.055 * H, 0.03 * H, 0, sk);
        rrF(g, -0.095 * H, T + 0.13 * H, 0.2 * H, B - T - 0.13 * H, 0.03 * H, l.pants);
        seg(g, -0.08 * H, T, -0.075 * H, T + 0.14 * H, 0.026 * H, l.pants); seg(g, 0.09 * H, T, 0.085 * H, T + 0.14 * H, 0.026 * H, l.pants);
        ell(g, -0.075 * H, T + 0.15 * H, 0.014 * H, 0.014 * H, 0, MUSTARD); ell(g, 0.085 * H, T + 0.15 * H, 0.014 * H, 0.014 * H, 0, MUSTARD);
        break;
      default: ell(g, 0.04 * H, T - 0.004 * H, 0.055 * H, 0.03 * H, 0, sk);                                         // tee, stripe, dress: a round neckline
    }
    y = T + 0.17 * H;
    switch (l.gfx) {                                        // something printed or sewn on the front
      case 'star': starPath(g, 0.035 * H, y, 0.055 * H); g.fillStyle = gc === PAPER ? MUSTARD : gc; g.fill(); break;
      case 'heart': heartPath(g, 0.035 * H, y, 0.045 * H); g.fillStyle = gc === PAPER ? PROP[5] : gc; g.fill(); break;
      case 'lemon': lemonAt(g, 0.03 * H, y, 0.045 * H); break;
      case 'num': P.text(g, String(1 + Math.floor(lum(l.prop) * 97) % 9), 0.035 * H, y + 0.045 * H, { size: 0.11 * H, fill: gc, block: 0, align: 'center', seed: 3 }); break;
      case 'pocket': rrF(g, 0.01 * H, y - 0.035 * H, 0.07 * H, 0.065 * H, 0.015 * H, shade(col, 0.18)); break;
      case 'logo': ell(g, 0.06 * H, T + 0.13 * H, 0.028 * H, 0.028 * H, 0, gc); break;
    }
    if (wear === 'dress') {
      if (l.gfx === 'hem') seg(g, -0.17 * H, 0.17 * H, 0.17 * H, 0.17 * H, 0.025 * H, gc);
      else if (l.gfx === 'dots') for (i = 0; i < 7; i++) ell(g, (-0.11 + (i % 4) * 0.075 + (i > 3 ? 0.035 : 0)) * H, (i > 3 ? 0.15 : 0.07) * H, 0.013 * H + 0.5, 0.013 * H + 0.5, 0, gc);
    } else if (legs === 'skirt' && !hideLegs) clothZ(skirt(g, -0.036 * H, 0.15 * H, bw, Math.max(0.17 * H, bw + 0.045 * H), l.pants), false, l.pants, col);
    if (ap) {                                               // the Squeezy uniform: a bib apron, with a round lemon badge or a pocket
      seg(g, -0.045 * H, T + 0.08 * H, 0, T - 0.004 * H, 0.02 * H, shade(ap, 0.3)); seg(g, 0.095 * H, T + 0.08 * H, 0.075 * H, T - 0.004 * H, 0.02 * H, shade(ap, 0.3));
      p = fillP(g, [-0.062 * H, T + 0.066 * H, 0.112 * H, T + 0.066 * H, 0.118 * H, T + 0.19 * H, 0.16 * H, T + 0.215 * H, 0.165 * H, 0.14 * H, -0.115 * H, 0.14 * H, -0.11 * H, T + 0.215 * H, -0.068 * H, T + 0.19 * H], ap);
      clothZ(p, true, ap, col);
      seg(g, -0.1 * H, T + 0.222 * H, 0.15 * H, T + 0.222 * H, 0.014 * H, shade(ap, 0.22));                         // the tie at the waist
      if (l.pocket) rrF(g, -0.02 * H, T + 0.25 * H, 0.11 * H, 0.085 * H, 0.018 * H, l.pocket);
      else { ell(g, 0.025 * H, T + 0.14 * H, 0.05 * H, 0.048 * H, 0, PAL.lemonPale); lemonAt(g, 0.021 * H, T + 0.145 * H, 0.029 * H); }
    }
    if (l.towel) {                                          // Meyer's tea towel, a bump over the far shoulder
      p = fillP(g, [0.05 * H, T - 0.045 * H, 0.14 * H, T - 0.06 * H, 0.2 * H, T, 0.19 * H, T + 0.15 * H, 0.105 * H, T + 0.17 * H, 0.075 * H, T + 0.04 * H], l.towel); clothZ(p, true, l.towel, col);
      seg(g, 0.115 * H, T + 0.118 * H, 0.185 * H, T + 0.104 * H, 0.016 * H, PAPER);
    }
    if (l.bag === 'backpack') seg(g, -0.06 * H, T, -0.03 * H, T + 0.22 * H, 0.024 * H, shade(prop, 0.16));           // its strap
    else if (l.bag === 'cross') {
      seg(g, -tw * 0.55, T + 2, bw * 0.8, -0.03 * H, 0.018 * H, PANTS[2]);
      rrF(g, bw * 0.2, -0.07 * H, 0.13 * H, 0.11 * H, 0.03 * H, prop); seg(g, bw * 0.2 + 2, -0.03 * H, bw * 0.2 + 0.13 * H - 2, -0.03 * H, 1.3, shade(prop, 0.3));
    } else if (l.bag === 'tote') {
      seg(g, -tw * 0.75, T + 2, -tw - 0.05 * H, 0, 0.016 * H, shade(prop, 0.3)); seg(g, -tw * 0.4, T + 2, -tw + 0.07 * H, 0, 0.016 * H, shade(prop, 0.3));
      fillP(g, [-tw - 0.08 * H, -0.01 * H, -tw + 0.1 * H, -0.01 * H, -tw + 0.085 * H, 0.16 * H, -tw - 0.065 * H, 0.16 * H], prop, true);
      seg(g, -tw - 0.06 * H, 0.03 * H, -tw + 0.08 * H, 0.03 * H, 0.016 * H, tint(prop, 0.4));
    }
    if (l.fanny) { seg(g, -bw + 2, -0.03 * H, bw - 2, -0.03 * H, 1.5, PAL.inkSoft); rrF(g, 0.005 * H, -0.065 * H, 0.11 * H, 0.075 * H, 0.03 * H, prop); }
    if (l.neck === 'scarf') { seg(g, -0.04 * H, T + 0.012 * H, 0.085 * H, T + 0.016 * H, 0.046 * H, prop); seg(g, 0.06 * H, T + 0.04 * H, 0.075 * H, T + 0.13 * H, 0.04 * H, prop); }
    else if (l.neck === 'beads') for (i = 0; i < 5; i++) ell(g, (0.04 + Math.cos(0.5 + i * 0.54) * 0.062) * H, T + (Math.sin(0.5 + i * 0.54) * 0.062) * H, 1.8, 1.8, 0, MUSTARD);
    else if (l.neck === 'bow') { fillP(g, [0.05 * H, T + 0.035 * H, 0, T + 0.004 * H, 0, T + 0.066 * H], prop, true); fillP(g, [0.05 * H, T + 0.035 * H, 0.1 * H, T + 0.004 * H, 0.1 * H, T + 0.066 * H], prop, true); }
    if (l.hat === 'neck') {                                 // headphones round the neck
      g.beginPath(); g.arc(0.02 * H, T - 0.012 * H, 0.078 * H, 0.08 * PI, 0.92 * PI); g.strokeStyle = prop; g.lineWidth = 2.6; g.stroke();
      rrF(g, -0.09 * H, T - 0.034 * H, 0.056 * H, 0.076 * H, 0.022 * H, prop); rrF(g, 0.072 * H, T - 0.034 * H, 0.056 * H, 0.076 * H, 0.022 * H, prop);
    }
    p = matOf(col); i = -lit; y = long2 ? kg.coat * H : wear === 'dress' ? 0.22 * H : legs === 'skirt' && !hideLegs ? 0.15 * H : B;                            // i: the side away from the sun · y: where the garment ends
    if (p.tex > 0 && ap !== LEMON) {                        // tracks down the hang of the cloth, from the shoulders to the hem, spreading as the garment does
      body = [];
      for (dk = -0.74; dk < 0.9; dk += 0.44) body.push(dk * tw, T + 0.05 * H, dk * (tw + bw) * 0.56 + 0.012 * H, (T + y) * 0.5, dk * (y > B ? bw + 0.06 * H : bw), y - 0.012 * H);
      tracksOn(g, body, col, p.tex / 0.17);
    }
    dk = Math.max(tw, bw, y > B ? bw + 0.06 * H : 0);          // the far fifth of the body, wider toward the hem, curling under it
    shadeOn(g, -i * 0.4 * dk, T + (y - T) * 0.3, 1.03 * dk, (y - T) * 0.8, T - 0.2 * H, col === LEMON || ap === LEMON);
    return p;
  }
  var CLOTH_M = { rim: 0.5, tex: 0.17, shade: 0.2, fade: [0.2, 0.75] }, PALE_M = { rim: 0.5, tex: 0.09, shade: 0.2, fade: [0.2, 0.75] }, DARK_M = { rim: 0.3, tex: 0.15, shade: 0.2, fade: [0.2, 0.75] }, LEMON_M = { rim: 0, tex: 0, shade: 0, fade: [0.2, 0.75] };

  /* A part of a figure (head, body) painted once into its own little canvas per look, then blitted: the box is in the part's own
     units, Z the pixel density the scene needs right now. Limbs and whatever swings stay live.
     The key ends in the sun's side (-1 | 1), as it always did: side 1 is a figure drawn mirrored, so its sprite is baked mirrored
     too and turned back at the blit, and Paint.lightSprite's rim lands on the screen's left for both.
     LIGHT BUCKETS (master plan 5.2): a sprite carries the light it was baked under. When the bucket changes it is baked again,
     but only so much baking happens in one frame: the others blit the old bucket until their turn. A brand new sprite in a frame
     that has spent its budget is laid in flat (no lightSprite) and lit a few frames later. The budget is counted in sprite
     pixels, not on a clock, so the same frame is the same bytes on every machine. MEASURED (headless Chrome, software canvas,
     a machine shared with other browsers, so rough and on the high side): one lit person is two sprites, 26 thousand pixels at
     Z 2, and costs 4.4 ms against 0.6 cached, about 0.15 ms per thousand pixels with its painting. In play (Z 1.5, 25 to 28
     people, noon jumping to night) a budget of 30 cost up to 6.3 ms extra in a frame, 12 up to 4.2 to 6, and 6 up to 3.2 to
     3.5: one sprite a frame (a second only after a small one), so a crowd of 70 is lit again over about two seconds, each
     figure keeping its old light until its turn. The limit is 3 ms a frame.
     Only the crowd waits: a figure drawn by person() without o.cache (the truck's crew, Mom, a postcard, the gallery) is lit at once. */
  var POOL = [], MAT = null, RK = 1, CSSU = 1, SCR = null, SIDE = 1, NOW = false, bakeAt = -1, bakePx = 0;
  AK.waitAt = 0; AK.bakeBudget = 6;                                         // thousands of sprite pixels lit in one frame before the next sprite waits (see MEASURED above)
  /** a look is gone: its sprite canvases go back for reuse, or give their memory up at once (iOS Safari caps total canvas memory) */
  function freeLook(l) {
    for (var k in l.sp) { if (POOL.length < 48) POOL.push(l.sp[k].cv); else l.sp[k].cv.width = l.sp[k].cv.height = 0; }
    l.sp = null;
  }
  function zone(pts, soft, rim) { if (MAT) MAT.push({ pts: pts, soft: !!soft, rim: rim * RK }); }   // a material's own rim strength inside its outline (tracks and shade are painted here, by hand: see shadeOn)
  /* The crowd's contact shadow: Paint.shadow's own violet, strength and lean, laid as one flat cut shape instead of a blit (seventy
     blits a frame took the heaviest night over its drawImage limit). The stand, Dex and the props keep Paint.shadow.
     shortcut: the strength and lean are copied from Paint.shadow, change both together; better, give Paint.shadow a flat mode. */
  function ground(ctx, x, y, w, env) {
    var L = SS.light(env ? env.dayT : 0.5), wet = env && env.weather ? (env.weather.wet || 0) : 0, a = (0.34 - 0.14 * L.night) * (1 - 0.6 * wet), lean = (1 - L.sun) * 0.35 * (1 - L.night);
    var rx = w * (0.5 + lean * 0.3), ry = Math.max(2, w * 0.13);
    if (a <= 0.01) return;
    x += w * lean * 0.5; ctx.globalAlpha = a; ctx.beginPath(); ctx.ellipse(x - rx * 0.06, y, rx * 0.94, ry, 0, 0, TAU); ctx.ellipse(x + rx * 0.24, y + ry * 0.16, rx * 0.76, ry * 0.8, 0.06, 0, TAU);   // two overlapping ovals, filled once: not a perfect ellipse
    ctx.fillStyle = PAL.coolShade; ctx.fill(); ctx.globalAlpha = 1;
  }
  function room() {                                        // may another sprite be lit this frame? (always, where nothing counts frames)
    if (bakeAt !== AK.frameNo) { bakeAt = AK.frameNo; bakePx = 0; }
    return NOW || !AK.frameNo || bakePx < AK.bakeBudget;     // NOW: a figure outside the crowd
  }
  function bake(l, e, key, x0, y0, x1, y1, paint, k, a, b, full) {
    var Z = AK.Z, L = P.light(SS.env), LP = pl(L), flip = key.charCodeAt(key.length - 2) !== 45, w = Math.ceil((x1 - x0) * Z), h = Math.ceil((y1 - y0) * Z);
    var dpr = Math.max(1, Math.min(Z, (SS.view && SS.view.dpr) || window.devicePixelRatio || 1)), cv = e ? e.cv : POOL.pop() || document.createElement('canvas'), t = cv, g, m;
    if (LP.mul) { t = SCR || (SCR = document.createElement('canvas')); cv.width = w; cv.height = h; }                // toned art is painted aside, then toned into its canvas
    t.width = w; t.height = h; g = t.getContext('2d');
    if (flip) g.setTransform(-Z, 0, 0, Z, x1 * Z, -y0 * Z); else g.setTransform(Z, 0, 0, Z, -x0 * Z, -y0 * Z);
    g.lineJoin = 'round'; g.lineCap = 'round';
    MAT = full ? [] : null; RK = RIMK[L.q]; CSSU = Z / dpr;
    P.begin(g, Z, 0, dpr);
    m = paint(g, l, k, a, b);
    if (full) P.lightSprite(t, { rim: m.rim * RK, tex: 0, shade: 0, fade: m.fade, mat: MAT.length ? MAT : null, rimHex: L.q === 1 ? P.anchor.rimGold : null });   // the kit's part: the dry edge and the sun-side rim. Its one-angle scumble and its soft shade are not used on people
    if (t !== cv) P.tone(cv.getContext('2d'), t, LP);
    P.end(); MAT = null;
    if (full && !NOW) bakePx += w * h / 1000;
    return { cv: cv, z: Z, x: x0, y: y0, x1: x1, w: w / Z, h: h / Z, q: LP.key, lit: full, flip: flip };
  }
  /* The least box that holds a head or a body: a sprite's cost is its pixels, and the boxes callers pass hold the widest hat on the
     biggest hair. Head: [back, front, up, up] past the head, in head radii (the last in units). */
  var HATX = { cap: [1.06, 1.7, 0.4, 5], capBack: [1.78, 1.06, 0.4, 5], bucket: [1.46, 1.46, 0, 4], sunhat: [1.54, 1.74, 0.06, 13], brim: [1.26, 1.46, 0.06, 8], visor: [1.06, 1.72, 0, 0],
    fedora: [1.38, 1.5, 0, 11], beanie: [1.06, 1.06, 0.28, 5], helmet: [1.06, 1.06, 0.16, 0], flat: [1.06, 1.58, 0.1, 5], phones: [1.06, 1.06, 0.1, 5], band: [1.66, 1.06, 0, 0] };
  var HAIRX = { afro: [1.46, 1.06], curly: [1.3, 0], curls: [1.38, 0], spiky: [1.46, 0], long: [1.22, 1.98], bob: [1.22, 1.08] }, BX = [0, 0, 0, 0];
  function headBox(l, k) {
    var r = geo(l, k).r, st = l.style || 'side', h = HATX[l.cap ? (l.capBack ? 'capBack' : 'cap') : l.hat], s = HAIRX[st], top = r * (1 + (LIFT[st] || 0) + (st === 'curls' ? 0.18 : 0)) + 3.5;
    BX[0] = -(Math.max(h ? h[0] : 1.06, s ? s[0] : 1.06) * r + 5.5); BX[2] = Math.max(h ? h[1] : 0, l.nose ? 1.36 : 1.24) * r + 2.5;
    BX[1] = -(top + (h ? h[2] * r + h[3] : 0) + (l.acc === 'bow' ? 0.2 * r : 0) + 2); BX[3] = Math.max(s ? s[1] : 0, 1.44) * r + 2.5;
  }
  function torsoBox(l, k) {
    var ge = geo(l, k), kg = ge.kg, H = ge.H, T = ge.sh - ge.hip, wear = l.wear || 'tee', long = kg.coat && (wear === 'jacket' || wear === 'dress'), p = bodyPts(ge, T, (0.055 + kg.hem) * H), x0 = 0, x1 = 0, i;
    var sk = long ? ge.bw + 0.085 * H : wear === 'dress' || l.legs === 'skirt' ? Math.max(0.2 * H, ge.bw + 0.06 * H) : 0, le = Math.abs(kg.lean) * H * 1.3, b = l.bag;
    for (i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); }
    BX[0] = -(Math.max(-x0 + 0.004 * H, sk, b === 'backpack' ? ge.tw + 0.115 * H : b === 'tote' ? ge.tw + 0.085 * H : 0, wear === 'hoodie' ? 0.2 * H : 0, l.apron ? 0.12 * H : 0) + le + 2);
    BX[2] = Math.max(x1 + 0.004 * H, sk, b === 'cross' ? ge.bw * 0.2 + 0.135 * H : 0, l.towel ? 0.205 * H : l.apron ? 0.17 * H : 0, 0.14 * H) + le + 2;
    BX[1] = T - Math.max(0.085 * H, (0.36 + kg.nk) * ge.r) - 2; BX[3] = Math.max((0.055 + kg.hem) * H, long ? (kg.coat + 0.012) * H : wear === 'dress' ? 0.225 * H : sk ? 0.205 * H : 0, b === 'tote' ? 0.165 * H : 0, l.apron ? 0.145 * H : 0) + 3;
  }
  function part(ctx, l, key, x0, y0, x1, y1, paint, k, a, b) {
    var sp = l.sp || (l.sp = {}), e = sp[key], lk = pl(P.light(SS.env)).key;
    if (!e || e.z < AK.Z || !e.lit || e.q !== lk) {
      if (paint === headArt) headBox(l, k); else if (paint === torsoArt) torsoBox(l, k); else { BX[0] = x0; BX[1] = y0; BX[2] = x1; BX[3] = y1; }
      x0 = Math.max(x0, BX[0]); y0 = Math.max(y0, BX[1]); x1 = Math.min(x1, BX[2]); y1 = Math.min(y1, BX[3]);
    }
    if (!e || e.z < AK.Z) e = sp[key] = bake(l, e, key, x0, y0, x1, y1, paint, k, a, b, room());
    else if ((!e.lit || e.q !== lk) && room()) e = sp[key] = bake(l, e, key, x0, y0, x1, y1, paint, k, a, b, true);
    if (!e.lit || e.q !== lk) AK.waitAt = AK.frameNo;         // the last frame in which a sprite still waited for its light (a probe warms up until this stops moving)
    SIDE = e.flip ? -1 : 1;
    if (e.flip) { ctx.scale(-1, 1); ctx.drawImage(e.cv, -e.x1, e.y, e.w, e.h); ctx.scale(-1, 1); }
    else ctx.drawImage(e.cv, e.x, e.y, e.w, e.h);
  }
  function zStep(px) { return px <= 1 ? 1 : px <= 1.5 ? 1.5 : px <= 2 ? 2 : px <= 2.6 ? 2.6 : 3.2; }
  function zOf(view) { return zStep(view.laneScale(1) * (view.dpr || window.devicePixelRatio || 1)); }

  /* How each kind moves. st: stride, lift: how high a foot comes up, bob: the body's rise and fall (all in heights); lean: forward tilt;
     arm: swing (radians); el: how bent the elbows stay; sf: the share of a step spent on the ground (under half = a run, with air time). */
  var GAIT = {
    kid: { st: 0.34, lift: 0.12, bob: 0.03, lean: 0.03, arm: 0.8, el: 0.5, sf: 0.5, skip: 1 },
    teen: { st: 0.27, lift: 0.07, bob: 0.016, lean: -0.04, arm: 0.34, el: 0.3, sf: 0.56 },
    parent: { st: 0.28, lift: 0.075, bob: 0.02, lean: 0.02, arm: 0.5, el: 0.35, sf: 0.56 },
    jogger: { st: 0.33, lift: 0.17, bob: 0.036, lean: 0.2, arm: 0.85, el: 1.45, sf: 0.36 },
    elder: { st: 0.17, lift: 0.03, bob: 0.01, lean: 0.1, arm: 0.2, el: 0.3, sf: 0.62 },
    tourist: { st: 0.26, lift: 0.07, bob: 0.02, lean: 0, arm: 0.45, el: 0.35, sf: 0.56 },
    office: { st: 0.31, lift: 0.075, bob: 0.018, lean: 0.05, arm: 0.5, el: 0.4, sf: 0.55 },
    skater: { st: 0.3, lift: 0.07, bob: 0.014, lean: 0.06, arm: 0.3, el: 0.5, sf: 0.56 },
    vip: { st: 0.25, lift: 0.06, bob: 0.015, lean: -0.03, arm: 0.34, el: 0.3, sf: 0.57 },
    band: { st: 0.3, lift: 0.15, bob: 0.02, lean: 0, arm: 0.3, el: 0.4, sf: 0.5 }
  };
  function stepLen(l, k) { var G = GAIT[k] || GAIT.parent; return G.st * W.CHAR_H * l.s / G.sf; }     // ground covered in one full cycle, so feet never slide
  var FT = { hx: 0, hy: 0, tx: 0, ty: 0, ax: 0, ay: 0 };
  /** one foot: u = where it is in its cycle (0..1, 0 = heel strike), into FT (heel, toe, ankle) */
  function footAt(u, G, H, mv, stride, x0, hop, fl, sw, tap) {
    var sf = G.sf, v, fx, fy = 0, a, base = -(sw + 5) / 2 + 1 - hop;
    if (u < sf) { v = u / sf; fx = 0.5 - v; a = v < 0.2 ? -0.4 * (1 - v / 0.2) : v > 0.6 ? 0.8 * (v - 0.6) / 0.4 : 0; }
    else { v = (u - sf) / (1 - sf); fx = -0.5 + SS.smooth(v); fy = -G.lift * H * Math.sin(Math.PI * v); a = SS.lerp(0.8, -0.4, v); }
    fx *= G.st * H * stride * mv; fy *= mv; a = a * mv - tap * 0.55;
    if (a >= 0) { FT.tx = x0 + fx + fl * 0.62; FT.ty = base + fy; FT.hx = FT.tx - fl * Math.cos(a); FT.hy = FT.ty - fl * Math.sin(a); }
    else { FT.hx = x0 + fx - fl * 0.38; FT.hy = base + fy; FT.tx = FT.hx + fl * Math.cos(a); FT.ty = FT.hy + fl * Math.sin(a); }
    FT.ax = FT.hx + fl * 0.22; FT.ay = FT.hy - sw * 0.3;
  }
  /* ---- live parts: limbs, hands, shoes. A limb is one cut shape: it tapers from its root to the wrist or ankle and bends through
     its joint (no tube, no stroke). On the near side the fill's own deeper tone is laid first, a hair down and away from the sun,
     so it shows lower right only (never a ring: that would be an outline). No trigonometry: a crowd draws four of these each. ---- */
  /** the outline of a limb from (x1, y1), h0 half-wide, through its joint (jx, jy) to (x2, y2), h1 half-wide, shifted by (ox, oy) */
  function limbPath(ctx, x1, y1, jx, jy, x2, y2, h0, h1, ox, oy) {
    var cx = jx + (jx - (x1 + x2) / 2) * 0.8, cy = jy + (jy - (y1 + y2) / 2) * 0.8, ax = cx - x1, ay = cy - y1, bx = x2 - cx, by = y2 - cy;
    var la = Math.sqrt(ax * ax + ay * ay) || 1, lb = Math.sqrt(bx * bx + by * by) || 1, ux = ax / la, uy = ay / la, vx = bx / lb, vy = by / lb;
    var k = (h0 + h1) * 0.54 / Math.max(0.6, 1 + ux * vx + uy * vy), mx = -(uy + vy) * k, my = (ux + vx) * k, a = h0 * 1.33, b = h1 * 1.33;
    x1 += ox; y1 += oy; x2 += ox; y2 += oy; cx += ox; cy += oy;
    ctx.beginPath(); ctx.moveTo(x1 - uy * h0, y1 + ux * h0);
    ctx.quadraticCurveTo(cx + mx, cy + my, x2 - vy * h1, y2 + vx * h1);
    ctx.bezierCurveTo(x2 - vy * h1 + vx * b, y2 + vx * h1 + vy * b, x2 + vy * h1 + vx * b, y2 - vx * h1 + vy * b, x2 + vy * h1, y2 - vx * h1);   // a round end
    ctx.quadraticCurveTo(cx - mx, cy - my, x1 + uy * h0, y1 - ux * h0);
    ctx.bezierCurveTo(x1 + uy * h0 - ux * a, y1 - ux * h0 - uy * a, x1 - uy * h0 - ux * a, y1 + ux * h0 - uy * a, x1 - uy * h0, y1 + ux * h0);
  }
  /** a limb that bends through its joint (jx, jy), w0 wide at its root and w1 at its end */
  function soft(ctx, x1, y1, jx, jy, x2, y2, w0, w1, col, rim) {
    var e;
    if (rim) { e = Math.max(0.5, w0 * 0.13); limbPath(ctx, x1, y1, jx, jy, x2, y2, w0 * 0.5, w1 * 0.5, SIDE * e, e); ctx.fillStyle = rim; ctx.fill(); }
    limbPath(ctx, x1, y1, jx, jy, x2, y2, w0 * 0.5, w1 * 0.5, 0, 0); ctx.fillStyle = col; ctx.fill();
  }
  function cuff(ctx, x1, y1, x2, y2, w0, w1, col, rim) { soft(ctx, x1, y1, (x1 + x2) / 2, (y1 + y2) / 2, x2, y2, w0, w1, col, rim); }   // a sleeve or a trouser leg over part of a limb
  /** a bean shoe on a darker sole, from FT's heel to its toe */
  function shoeAt(ctx, col, sole, sw) {
    var dx = FT.tx - FT.hx, dy = FT.ty - FT.hy, n = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / n, uy = dy / n, vx = uy, vy = -ux, b = -(sw * 0.5 + 1.3), hx = FT.hx, hy = FT.hy;
    ctx.beginPath(); ctx.moveTo(hx - ux * 0.5 * sw + vx * b, hy - uy * 0.5 * sw + vy * b); ctx.lineTo(hx + ux * (n + 0.5 * sw) + vx * b, hy + uy * (n + 0.5 * sw) + vy * b);
    ctx.bezierCurveTo(hx + ux * (n + 1.05 * sw) + vx * b, hy + uy * (n + 1.05 * sw) + vy * b, hx + ux * (n + 0.9 * sw) + vx * (b + 0.95 * sw), hy + uy * (n + 0.9 * sw) + vy * (b + 0.95 * sw), hx + ux * n * 0.56 + vx * (b + sw), hy + uy * n * 0.56 + vy * (b + sw));
    ctx.quadraticCurveTo(hx + ux * n * 0.3 + vx * (b + 1.5 * sw), hy + uy * n * 0.3 + vy * (b + 1.5 * sw), hx - ux * 0.1 * sw + vx * (b + 1.42 * sw), hy - uy * 0.1 * sw + vy * (b + 1.42 * sw));
    ctx.quadraticCurveTo(hx - ux * 0.9 * sw + vx * (b + 1.1 * sw), hy - uy * 0.9 * sw + vy * (b + 1.1 * sw), hx - ux * 0.5 * sw + vx * b, hy - uy * 0.5 * sw + vy * b);
    ctx.fillStyle = col; ctx.fill();
    seg(ctx, hx - ux * 0.5 * sw + vx * (b + 0.5), hy - uy * 0.5 * sw + vy * (b + 0.5), hx + ux * (n + 0.62 * sw) + vx * (b + 0.5), hy + uy * (n + 0.62 * sw) + vy * (b + 0.5), Math.max(1.2, sw * 0.24), sole);
  }
  function legOf(ctx, l, x1, y1, L, w, legs, bare, far, sw) {  // from the hip to FT's ankle, then the shoe
    var c = tones(l), sk = far ? c.skinF : c.skin, pa = far ? c.pantsF : c.pants, kx, ky, q;
    bend(x1, y1, FT.ax, FT.ay, L, L, 1); kx = IK.x; ky = IK.y;
    if (bare || legs === 'shorts') {
      q = Math.min(w, 8.4) * 0.84;
      soft(ctx, x1, y1, kx, ky, FT.ax, FT.ay, q * 1.14, q * 0.72, sk, far ? null : c.skinR);                           // a bare leg: a calf that narrows to the ankle
      if (c.sock) cuff(ctx, FT.ax + (kx - FT.ax) * 0.34, FT.ay + (ky - FT.ay) * 0.34, FT.ax, FT.ay, q * 0.84, q * 0.76, c.sock, null);
      if (!bare) { q = w > 10 ? 0.94 : 0.8; cuff(ctx, x1, y1, x1 + (kx - x1) * q, y1 + (ky - y1) * q, w + 1.2, (w + 1.6) * 1.1, pa, far ? null : c.pantsR); }   // shorts flare a little: a skater's are baggy and reach the knee
    } else soft(ctx, x1, y1, kx, ky, FT.ax, FT.ay, w * 1.16, w * 0.8, pa, far ? null : c.pantsR);
    shoeAt(ctx, far ? c.shoeF : c.shoe, c.sole, sw);
  }
  var HAND = { x: 0, y: 0, a: 0, ux: 0, uy: 1 }, GRIP = false;
  /** one arm from the shoulder: swinging by angle a with the elbow bent by b, or (wt > 0) reaching for (tx, ty). Leaves the hand in HAND. */
  function armOf(ctx, l, sx, sy, a, b, ua, fa, w, long, far, tx, ty, wt) {
    var ex = sx + Math.sin(a) * ua, ey = sy + Math.cos(a) * ua, hx = ex + Math.sin(a + b) * fa, hy = ey + Math.cos(a + b) * fa, c = tones(l), q = l.sl || GEO.kg.sl;
    var sk = far ? c.skinF : c.skin, sh = far ? c.shirtF : c.shirt, d;
    if (wt > 0) { hx += (tx - hx) * wt; hy += (ty - hy) * wt; bend(sx, sy, hx, hy, ua, fa, -1); ex = IK.x; ey = IK.y; }
    if (long) soft(ctx, sx, sy, ex, ey, hx, hy, (w + 0.8) * 1.18, (w + 0.8) * 0.86, sh, far ? null : c.shirtR);     // a sleeve: full at the shoulder, a narrower cuff
    else { soft(ctx, sx, sy, ex, ey, hx, hy, w * 1.06, w * 0.7, sk, far ? null : c.skinR); cuff(ctx, sx, sy, sx + (ex - sx) * q, sy + (ey - sy) * q, (w + 1.5) * 1.1, w + 1.5, sh, far ? null : c.shirtR); }   // a bare arm narrows to the wrist
    if (l.band && !far) cuff(ctx, sx + (ex - sx) * 0.5, sy + (ey - sy) * 0.5, sx + (ex - sx) * 0.8, sy + (ey - sy) * 0.8, w + 1.6, w + 1.4, tq(PANTS[1], c.L), null);
    d = Math.sqrt((hx - ex) * (hx - ex) + (hy - ey) * (hy - ey)) || 1;
    HAND.x = hx; HAND.y = hy; HAND.ux = (hx - ex) / d; HAND.uy = (hy - ey) / d; HAND.a = Math.atan2(hy - ey, hx - ex);
  }
  /** a mitten hand, a quarter longer than wide along the forearm (the last armOf's), with its thumb: a nub at rest, wrapped round when it holds something */
  function handAt(ctx, l, x, y, w, far) {
    var c = tones(l), a = HAND.a, ca = HAND.ux, sa = HAND.uy, ry = w * 0.45 + 1.1, rx = ry * 1.27, t = GRIP ? 0.74 : 0.56;
    ctx.beginPath(); ctx.ellipse(x + ca * rx * 0.34, y + sa * rx * 0.34, rx, ry, a, 0, TAU);
    ctx.ellipse(x + ca * rx * 0.3 + sa * ry * 0.8, y + sa * rx * 0.3 - ca * ry * 0.8, ry * t, ry * t * 0.62, a - 0.75, 0, TAU);
    ctx.fillStyle = far ? c.skinF : c.skin; ctx.fill();
  }
  /** THE cup (on the counter, under the pitcher, in every customer's hand): bottom centre at (x, y), tipped by a, filled 0..1 with
      col, the straw `straw` of the way in (0 = none). A glass of pale cerulean with Squeezy's lemon sticker; its far edge in shade. */
  var GLASS = '#e2eef0', GLASS_D = '#a9c0cf';
  function cup(ctx, x, y, a, fill, col, straw) {
    var L = P.light(SS.env);                                 // everything in it takes the people's light: no bright glass at night
    ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a);
    if (straw > 0) { var up = (1 - straw) * 12; seg(ctx, 4.2, -13 - up, 10, -30 - up, 2, tq(PAL.coral, L)); }
    ctx.beginPath(); ctx.moveTo(-6.8, -18); ctx.lineTo(7.4, -18); ctx.lineTo(5.8, 0); ctx.lineTo(-5.2, 0); ctx.closePath(); ctx.fillStyle = tq(GLASS_D, L); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6.8, -18); ctx.lineTo(6.4, -18); ctx.lineTo(4.9, 0); ctx.lineTo(-5.2, 0); ctx.closePath(); ctx.fillStyle = tq(GLASS, L); ctx.fill();
    if (fill > 0.02) {
      var top = -1.5 - 13 * Math.min(1, fill), hw = 3.9 + 1.25 * (-1.5 - top) / 13;
      ctx.beginPath(); ctx.moveTo(-hw, top); ctx.lineTo(hw, top); ctx.lineTo(3.9, -1.5); ctx.lineTo(-3.9, -1.5); ctx.closePath(); ctx.fillStyle = typeof col === 'string' && col.charAt(0) === '#' && col.length === 7 ? tq(col, L) : col; ctx.fill();
      ctx.fillStyle = tq(PAL.lemonPale, L); ctx.fillRect(-hw, top, hw * 2, 1.4);                                       // the meniscus
    }
    ctx.fillStyle = tq(PAPER, L); ctx.fillRect(-4.6, -14, 1.6, 9);                                                      // one paper touch
    ctx.beginPath(); ctx.ellipse(1.2, -7.5, 3.1, 2.4, -0.4, 0, TAU); ctx.fillStyle = tq(LEMON, L); ctx.fill();
    ctx.beginPath(); ctx.arc(3.6, -9.9, 1.2, 0, TAU); ctx.fillStyle = tq(PAL.leaf, L); ctx.fill();
    ctx.restore();
  }
  /* An umbrella: cloth on four uneven ribs, cut by hand, never a dome. Three values of its colour (the panel that faces the sun, the
     cloth itself, the far panel in shade) over the dark of its own underside, which shows under the hem between the rib tips. All
     opaque, all under the people's light; one far back takes a little air (l.far). SIDE says which way the shade lies. */
  var RIB = [1.03, 0.58, 0.1, -0.44, -1], SCAL = [0.2, 0.28, 0.22, 0.3];
  function brolly(ctx, l, hx, hy, cx, cy, wd, open) {        // from the hand up to the canopy at (cx, cy); folded while open is near 0
    var L = P.light(SS.env), col = l.prop || PROP[0], f = l.far || 0, m = SIDE, hw = wd * 0.5 * (0.14 + 0.86 * open), hh = wd * (0.5 - 0.2 * open), wood = tq(PANTS[2], L), ax = cx - m * 0.06 * hw, ty = cy - hh, i;
    seg(ctx, hx, hy + 6, cx, ty - 3, 1.7, wood);
    ctx.beginPath(); ctx.arc(hx - 3.5, hy + 6, 3.5, 0, Math.PI); ctx.strokeStyle = wood; ctx.lineWidth = 1.7; ctx.stroke();   // crook
    ctx.beginPath(); ctx.moveTo(cx + m * 1.03 * hw, cy + hh * 0.05);                                                     // the underside: what shows beneath the hem's arches
    for (i = 0; i < 4; i++) ctx.quadraticCurveTo(cx + m * (RIB[i] + RIB[i + 1]) * 0.5 * hw, cy - hh * (SCAL[i] + 0.12) * open, cx + m * RIB[i + 1] * hw, cy);
    ctx.lineTo(cx - m * 0.9 * hw, cy + hh * 0.07 * open); ctx.lineTo(cx + m * 0.94 * hw, cy + hh * 0.12 * open); ctx.closePath(); ctx.fillStyle = air(tq(shade(col, 0.58), L), f); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - m * hw, cy); ctx.quadraticCurveTo(cx - m * 0.98 * hw, ty - hh * 0.3, ax, ty); ctx.quadraticCurveTo(cx + m * 0.94 * hw, ty - hh * 0.34, cx + m * 1.03 * hw, cy + hh * 0.05);
    for (i = 0; i < 4; i++) ctx.quadraticCurveTo(cx + m * (RIB[i] + RIB[i + 1]) * 0.5 * hw, cy - hh * SCAL[i] * open, cx + m * RIB[i + 1] * hw, cy);
    ctx.closePath(); ctx.fillStyle = air(tq(col, L), f); ctx.fill();                                                       // the cloth
    ctx.beginPath(); ctx.moveTo(ax, ty); ctx.quadraticCurveTo(cx - m * 0.4 * hw, ty + hh * 0.08, cx - m * 0.44 * hw, cy);   // the panel that faces the sun
    ctx.quadraticCurveTo(cx - m * 0.17 * hw, cy - hh * SCAL[2] * open, cx + m * 0.1 * hw, cy); ctx.quadraticCurveTo(cx + m * 0.1 * hw, ty + hh * 0.3, ax, ty); ctx.fillStyle = air(tq(tint(col, 0.4), L), f); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ax, ty); ctx.quadraticCurveTo(cx + m * 0.56 * hw, ty + hh * 0.06, cx + m * 0.58 * hw, cy);   // the far panel, in shade
    ctx.quadraticCurveTo(cx + m * 0.8 * hw, cy - hh * SCAL[0] * open, cx + m * 1.03 * hw, cy + hh * 0.05); ctx.quadraticCurveTo(cx + m * 0.94 * hw, ty - hh * 0.34, ax, ty); ctx.fillStyle = air(tq(shade(col, 0.26), L), f); ctx.fill();
  }
  var LAST = { nx: 0, ny: 0, fx: 0, fy: 0, hx: 0, hy: 0, r: 0, sh: 0 };   // where the last figure's hands, head and shoulders ended up (its own units)
  var KRAFT = PAL.kraft, SLATE = PANTS[1], LEATHER = PANTS[5];
  function heldItem(ctx, l, o, what, hx, hy, far) {          // what a hand carries, drawn under the hand, in the people's light
    var L = P.light(SS.env);
    switch (what) {
      case 'cup': cup(ctx, hx + 2, hy + 7, o.cupA || 0, 0.9, o.drink || LEMON, 1); break;
      case 'phone': rrF(ctx, hx - 2, hy - 13, 9, 15, 2.5, tq(SLATE, L)); ctx.fillStyle = tq(INNER[2], L); ctx.fillRect(hx + 4, hy - 11, 1.8, 9); break;
      case 'case':
        ctx.beginPath(); ctx.arc(hx, hy + 5, 5, Math.PI, 0); ctx.strokeStyle = tq(shade(LEATHER, 0.4), L); ctx.lineWidth = 2; ctx.stroke();
        fillP(ctx, [hx - 11.5, hy + 5.4, hx + 11, hy + 4.6, hx + 11.6, hy + 19.6, hx - 10.8, hy + 20.2], tq(LEATHER, L), true); ctx.fillStyle = tq(shade(LEATHER, 0.3), L); ctx.fillRect(hx - 10.6, hy + 14.5, 21.6, 5.2); ell(ctx, hx, hy + 11, 1.7, 1.7, 0, tq(MUSTARD, L));
        break;
      case 'cane':
        ctx.beginPath(); ctx.moveTo(o.caneX == null ? hx + 5 : o.caneX, -1 - (o.caneY || 0)); ctx.lineTo(hx + 1, hy - 3); ctx.arc(hx - 3, hy - 3, 4, 0, Math.PI, true);
        ctx.strokeStyle = tq(PANTS[2], L); ctx.lineWidth = 2.8; ctx.stroke();
        break;
      case 'note':
        rrF(ctx, hx - 4, hy - 15, 13, 16, 2, tq(INNER[1], L));
        ctx.beginPath(); ctx.moveTo(hx - 1, hy - 10.5); ctx.lineTo(hx + 6, hy - 10.5); ctx.moveTo(hx - 1, hy - 6.5); ctx.lineTo(hx + 4.5, hy - 6.5); ctx.strokeStyle = tq(PAL.inkSoft, L); ctx.lineWidth = 1.3; ctx.stroke();
        break;
      case 'cam': camera(ctx, hx + 1, hy - 5); break;
      case 'coin': ell(ctx, hx + 3, hy - 4, 3.6, 3.6, 0, tq(PAL.gold, L)); ell(ctx, hx + 3.4, hy - 3.6, 1.6, 1.6, 0, tq(PAL.goldDeep, L)); break;
      case 'pen': seg(ctx, hx + 1, hy - 7, hx - 2, hy + 6, 1.7, tq(PAL.coral, L)); break;
      case 'shop':
        ctx.beginPath(); ctx.moveTo(hx - 5, hy + 9); ctx.lineTo(hx, hy + 1); ctx.lineTo(hx + 5, hy + 9); ctx.strokeStyle = tq(shade(KRAFT, 0.5), L); ctx.lineWidth = 1.6; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hx - 9, hy + 8); ctx.lineTo(hx + 9, hy + 8); ctx.lineTo(hx + 10.5, hy + 27); ctx.lineTo(hx - 10.5, hy + 27); ctx.closePath(); ctx.fillStyle = tq(far ? P.shaded(KRAFT, 0.7) : KRAFT, L); ctx.fill();
        ell(ctx, hx - 1, hy + 19, 3.6, 2.7, -0.35, tq(LEMON, L));
        break;
    }
  }
  function camera(ctx, x, y) {
    var L = P.light(SS.env);
    rrF(ctx, x - 8, y - 5.5, 16, 12, 3, tq(SLATE, L)); ctx.fillStyle = tq(PANTS[4], L); ctx.fillRect(x - 5, y - 8, 5, 3);
    ell(ctx, x + 1, y + 0.5, 3.7, 3.7, 0, tq(INNER[2], L)); ell(ctx, x + 1.4, y + 0.9, 1.7, 1.7, 0, tq(PAL.skyDeep, L));
  }
  /* One person, drawn in world units with the origin at the feet, facing +x. Returns the height of the top of the
     head, hair included (hats not: hatLift() adds those). Also SS.Actors.drawPerson, for other modules.
     o: { kind, phase (walk cycle radians, null = standing), breath, mood -1..1, drink (colour|null), armUp 0..1, bob, hideLegs }
        and, for the scene's own customers: mv (how much of the walk shows, 0..1), expr (a FACE name, else by mood), lit (-1 | 1: the
        sun's side in the figure's own space), cache (true: the caller has set AK.Z, the sprites' pixel density, for this frame; else it is
        read from ctx. The head and body are baked once per look either way), hop, lean, sway, crouch, sy (stretch),
        tilt and nod (the head), stride, tap (a foot tapping), nx ny nw / fx fy fw (where the near / far hand reaches, measured from the middle of
        the shoulders, or from the head's centre with nhead / fhead, and how much: 0..1), nax nay naw (the near hand drawn toward a point measured
        from the feet instead, by naw), hold / fhold (what each hand carries), cupA, thumb,
        blink, hair and hairTip (how far a ponytail's root and tip swing), push (a skater's kick), um (umbrella open 0..1), caneX,
        face (a face vector in FACE's order, eased by the caller) with acc (its accent)
     l, a look (lookOf() makes customers'; only skin, hair, shirt, pants and s are required, the rest have defaults):
       skin, hair, shirt, pants: colours        s: size, 1 = an adult
       style: hair, 'crop' | 'side' | 'quiff' | 'spiky' | 'curly' | 'afro' | 'bun' | 'buns' | 'pony' | 'pigtails' | 'long' | 'bob' | 'braids' (default 'side';
              'ponyUp' and 'curls' are the two Squeezers' own)
       wear: 'tee' | 'stripe' | 'polo' | 'hoodie' | 'jacket' | 'overalls' | 'dress'     legs: 'trousers' | 'shorts' | 'skirt'
       shirt2: stripes, collar or inner shirt   shoe, prop (cap, backpack, headphones, headband, hair ties, tie): colours
       eye: 0..3 (kept for saved looks)   glasses: frame colour | null   freckles, blush: true | false
       apron: colour, a bib apron (pocket: colour, a pocket in place of the lemon badge)   sl: how much of the upper arm a short sleeve covers   cap: colour, a cap with a leaf stem (capBack: worn backwards)
       towel, pencil: colours (Meyer's)   head: head size, over the kind's   jaw: 0..4   browUp: the far brow carried higher, head radii
       and the extras lookOf() adds (all optional): build 0..3, hat, hatCol, acc, hv, ear, fh, brow, gfx, gcol, bag, gad, band, fanny, sock, neck, shades, gv
     A look that is not lookOf()'s may change its s, cap or shirt between frames: its sprites are then baked again. */
  function person(ctx, l, o) {
    var k = o.kind, g = geo(l, k), H = g.H, r = g.r, G = GAIT[k] || GAIT.parent, walking = o.phase != null, ph = walking ? o.phase : 0, mv = walking ? (o.mv == null ? 1 : o.mv) : 0;
    var mood = o.mood || 0, ex = o.expr || moodExpr(mood), lit = o.lit || -1, zk = AK.Z;
    var st = l.style || 'side', wear = l.wear || 'tee', legs = l.legs || 'trousers', bare = wear === 'dress' || legs === 'skirt', long = !!LONG[wear];
    var run = G.sf < 0.45, c1 = Math.cos(ph), board = k === 'skater' && !o.hideLegs, push = o.push || 0;
    var hop = (o.hop || 0) + (G.skip ? Math.pow(Math.max(0, Math.sin(2 * ph - 0.9)), 2) * 0.05 * H * mv : 0) + (board ? 10 : 0);
    var bob = (0.5 - 0.5 * Math.cos(2 * ph - (run ? 2.26 : 0))) * G.bob * H * mv + (1 - mv) * Math.sin(o.breath || 0) * 1.1 + (o.bob || 0) - 0.012 * H * mv;
    var lean = (o.lean || 0) + G.lean * mv, cl = Math.cos(lean), sl = Math.sin(lean), sy = o.sy || 1;
    var hipx = o.sway || 0, hipY = g.hip - bob - hop + (o.crouch || 0), T = (g.sh - g.hip) * sy, HY = (g.hy - g.hip) * sy - (o.nod || 0), hxl = (0.012 + g.kg.fwd) * H + (o.peek || 0);
    var sw = g.lw / g.kg.lw * 0.86, L = 0.5 * (-g.hip - (sw + 5) / 2 + 1 - 0.3 * sw) * 1.012, fl = 0.088 * H, ua = 0.15 * H, fa = 0.145 * H, aw = g.aw;
    var u = ph / TAU, stride = o.stride == null ? 1 : o.stride, shx = hipx - T * sl + g.kg.lean * H, shy = hipY + T * cl, hx = hipx + hxl * cl - HY * sl, hy = hipY + hxl * sl + HY * cl;
    var top = -hy + r * (1 + (LIFT[st] || 0)) + 3.5, c, x, y, a, b, tx, ty, wt, hold, f;
    u -= Math.floor(u);
    NOW = !o.cache; LITE = o.cache ? (l.far > 0.5 ? 2 : 1) : 0; c = tones(l);
    if (NOW) {                                               // a caller outside the crowd: the sprites' density from the canvas itself, and a look that may have been edited
      a = String(l.s) + l.cap + l.shirt + l.hair + l.style; if (l.sg !== a) { if (l.sp) freeLook(l); l.sg = a; l.fk = null; }
      a = ctx.getTransform ? ctx.getTransform() : null; if (a) AK.Z = zStep(Math.sqrt(Math.abs(a.a * a.d - a.b * a.c)));
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; SIDE = lit > 0 ? -1 : 1; GRIP = false;
    if (board) {                                            // rides a board: the back foot kicks off the ground now and then
      rrF(ctx, -0.25 * H, -9, 0.5 * H, 5, 2.5, tq(PROP[4], c.L)); ctx.fillStyle = tq(l.prop || PROP[0], c.L); ctx.fillRect(-0.06 * H, -9, 0.12 * H, 2.4);
      ell(ctx, -0.16 * H, -2.2, 3, 3, 0, tq(GREY[1], c.L)); ell(ctx, 0.16 * H, -2.2, 3, 3, 0, tq(GREY[1], c.L));
      footAt(0, G, H, 0, 1, 0.09 * H, 10, fl, sw, 0); legOf(ctx, l, hipx + 0.03 * H, hipY, L, g.lw, legs, bare, true, sw);
      footAt(0, G, H, 0, 1, -0.1 * H - push * 0.15 * H, 10 * (1 - push), fl, sw, -push * 0.9); legOf(ctx, l, hipx - 0.03 * H, hipY, L, g.lw, legs, bare, false, sw);
    } else if (!o.hideLegs) {                               // the far leg first
      footAt((u + 0.5) % 1, G, H, mv, stride, 0.035 * H, hop, fl, sw, o.tap || 0); legOf(ctx, l, hipx + 0.03 * H, hipY, L, g.lw, legs, bare, true, sw);
      footAt(u, G, H, mv, stride, -0.03 * H, hop, fl, sw, 0); legOf(ctx, l, hipx - 0.03 * H, hipY, L, g.lw, legs, bare, false, sw);
    }
    // 3/4 view: the far arm swings out past the chest's front edge, the near one down the back edge, so the chest stays visible
    a = G.arm * c1 * mv; b = (run ? G.el : G.el * (0.45 + 0.55 * Math.max(0, c1))) * mv + g.kg.el * (1 - 0.6 * mv);
    wt = o.fw || 0; tx = (o.fhead ? hx : shx) + (o.fx || 0); ty = (o.fhead ? hy : shy) + (o.fy || 0);
    armOf(ctx, l, shx + 0.078 * H * cl, shy + 0.078 * H * sl + 0.045 * H, a + lean * 0.4, b, ua, fa, aw, long, true, tx, ty, wt);
    LAST.fx = x = HAND.x; LAST.fy = y = HAND.y; f = HAND.a; a = HAND.ux; b = HAND.uy;
    if (o.fhold === 'brolly') brolly(ctx, l, x, y, SS.lerp(x + 2, hx + 0.05 * H, o.um), SS.lerp(y - 5, -top - 9 - (BRIM[l.hat] || 0), o.um), (0.5 + 0.34 * o.um) * H, o.um);
    else if (o.fhold) heldItem(ctx, l, o, o.fhold, x, y, true);
    GRIP = !!o.fhold; HAND.a = f; HAND.ux = a; HAND.uy = b; handAt(ctx, l, x, y, aw, true); GRIP = false;
    if (o.fthumb) seg(ctx, x + 1, y - 3, x + 1, y - 4 - aw * 1.1, aw * 0.5, c.skinF);
    ctx.save(); ctx.translate(hipx, hipY); if (lean) ctx.rotate(lean); if (sy !== 1) ctx.scale(1 / sy, sy);
    part(ctx, l, (o.hideLegs ? 'U' : 'T') + lit, -0.32 * H, -0.46 * H, 0.3 * H, 0.34 * H, torsoArt, k, lit, !!o.hideLegs);
    if (k === 'tourist' && o.hold !== 'cam') {              // the camera hangs on its strap, out in front
      seg(ctx, -0.05 * H, g.sh - g.hip + 1, g.tw + 0.01 * H, g.sh - g.hip + 0.15 * H, 1.5, tq(PAL.inkSoft, c.L)); camera(ctx, g.tw + 0.025 * H, g.sh - g.hip + 0.19 * H);
    }
    ctx.translate(hxl, (g.hy - g.hip) - (o.nod || 0) / sy); if (o.tilt) ctx.rotate(o.tilt);
    hairTails(ctx, r, st, l.hair, o.hair || 0, l.prop || PROP[0], o.hairTip);
    if (r * AK.Z >= LIVE_R * ((SS.view && SS.view.dpr) || window.devicePixelRatio || 1)) {   // a head big enough to act: one head for every face, the face drawn live
      part(ctx, l, 'H' + lit, -(1.7 * r + 6), -(1.66 * r + 18), 1.75 * r + 5, 2 * r + 4, headArt, k, null, lit);
      face(ctx, r, l, o.face || FACE[ex] || FACE.flat, o.face ? o.acc : ACCENT[ex], !!o.blink, c.L);
    } else {
      part(ctx, l, ex + lit, -(1.7 * r + 6), -(1.66 * r + 18), 1.75 * r + 5, 2 * r + 4, headArt, k, ex, lit);
      if (o.blink && (ex === 'flat' || ex === 'smile' || ex === 'sad')) lids(ctx, r, l);
    }
    ctx.restore(); SIDE = lit > 0 ? -1 : 1;
    // the near arm, over everything: it sips, waves and carries
    a = -G.arm * c1 * mv; b = (run ? G.el : G.el * (0.45 + 0.55 * Math.max(0, -c1))) * mv + GEO.kg.el * (1 - 0.6 * mv);
    wt = o.nw || 0; tx = (o.nhead ? hx : shx) + (o.nx || 0); ty = (o.nhead ? hy : shy) + (o.ny || 0);
    hold = o.hold !== undefined ? o.hold : o.drink ? 'cup' : null;
    if (o.naw > 0) { tx = wt > 0 ? tx + (o.nax - tx) * o.naw : o.nax; ty = wt > 0 ? ty + (o.nay - ty) * o.naw : o.nay; wt = Math.max(wt, o.naw); }
    if (o.nw == null) {                                     // the short form other modules use: a raised arm, or a cup held out
      if (o.drink) { tx = 17; ty = shy + 0.16 * H; wt = 1; } else if (o.armUp) { tx = 6 + 20 * o.armUp; ty = shy + 0.3 * H - 0.24 * H * o.armUp; wt = 1; }
    }
    if (o.cupA > 0 && !o.nhead) tx += (g.kg.fwd - g.kg.lean) * H * Math.min(1, o.cupA * 4);                        // a sip: the straw finds the mouth wherever this kind carries its head
    armOf(ctx, l, shx - 0.062 * H * cl, shy - 0.062 * H * sl + 0.045 * H, a + lean * 0.4, b, ua, fa, aw, long, false, tx, ty, wt);
    LAST.nx = x = HAND.x; LAST.ny = y = HAND.y; f = HAND.a; a = HAND.ux; b = HAND.uy;
    if (hold) heldItem(ctx, l, o, hold, x, y, false);
    GRIP = !!hold; HAND.a = f; HAND.ux = a; HAND.uy = b; handAt(ctx, l, x, y, aw, false); GRIP = false;
    if (o.thumb) seg(ctx, x + 1, y - 3, x + 1, y - 4 - aw * 1.1, aw * 0.5, c.skin);
    LAST.hx = hx; LAST.hy = hy; LAST.r = r; LAST.sh = shy;
    AK.Z = zk; NOW = false; LITE = 0;
    return top;
  }
  /* ---- what each customer is doing this frame ---------------------------------------------------------------------
     figure() turns a customer's state into a pose for person(): a walk with the kind's own character, an idle in line, an order,
     and a reaction to the drink (or to not getting one). Each look keeps a little memory (walk phase by distance covered, eased
     blends), so nothing snaps and feet never slide. */
  var O = { kind: '', cache: true }, TAKE_X = 0.19, TAKE_Y = -0.79;       // TAKE: where a hand takes the cup from the counter, in heights from the feet
  var GOOD = { love: 1, happy: 1, star: 1, tip: 1 }, BRIM = { sunhat: 14, fedora: 20, brim: 9, bucket: 5, beanie: 10, helmet: 2, flat: 4, cap: 3, capBack: 3 };
  function hump(v, a, b, e) { return SS.smooth((v - a) / e) * SS.smooth((b - v) / e); }   // 0 outside a..b, 1 inside, eased over e at each end
  function figure(ctx, env, c, l, col, x, y, s) {
    var k = c.kind, t = env.t, red = env.reduced, o = O, n = l.n, g = geo(l, k), H = g.H, r = g.r, st = c.stateT || 0, mood = c.mood || 0;
    var inq = c.state === 'queue' || c.state === 'order', moving = c.speed > 3, b = c.bubble, bt = b && b.ttl > 0 ? b.type : '', rt = b ? (b.max || 2.5) - b.ttl : 0;
    var wet = env.weather ? env.weather.wet || 0 : 0, tf = inq ? 1 : c.dir < 0 ? -1 : 1, dt, dx, e, q, w, cyc, sg, busy = false, top, i;
    if (l.at == null) { l.at = t; l.px = c.x; l.ph = Math.abs(c.x) * TAU / stepLen(l, k); l.mv = moving ? 1 : 0; l.fc = tf; l.um = wet > 0.4 && moving ? 1 : 0; }
    dt = SS.clamp(t - l.at, 0, 0.1); l.at = t;
    dx = Math.abs(c.x - l.px); l.px = c.x;
    if (dx < 80) l.ph += dx * TAU / (k === 'skater' ? 170 : stepLen(l, k));
    l.mv = red ? (moving ? 1 : 0) : SS.damp(l.mv, moving ? 1 : 0, 12, dt);
    l.fc = red ? tf : SS.damp(l.fc, tf, 18, dt);
    if (Math.abs(l.fc - tf) < 0.02) l.fc = tf;
    sg = l.fc < 0 ? -1 : 1;
    // start from the kind's own way of carrying itself
    o.kind = k; o.phase = l.ph; o.mv = l.mv; o.expr = null; o.mood = mood; o.lit = sg > 0 ? -1 : 1; o.breath = red ? 0 : t * 2 + n;
    o.hop = o.bob = o.lean = o.sway = o.crouch = o.nod = o.peek = o.tilt = o.tap = o.push = o.cupA = o.um = 0; o.sy = 1; o.stride = 1;
    o.nx = o.ny = o.fx = o.fy = o.nw = o.fw = o.naw = 0; o.nhead = o.fhead = o.thumb = o.fthumb = false; o.drink = null; o.caneX = null; o.caneY = 0;
    o.hold = l.bag === 'case' ? 'case' : l.bag === 'cane' ? 'cane' : k === 'vip' ? 'note' : null; o.fhold = l.bag === 'shop' ? 'shop' : null;
    o.blink = !red && (t + n * 1.7) % (3.1 + n % 2) < 0.13;
    if (red) { o.hair = Math.sin(l.ph - 0.9) * l.mv; o.hairTip = null; }
    else {                                                   // hair follows the head a beat late and swings on past it: a spring at the root, another at the tip
      q = l.hs || (l.hs = { p: 0, v: 0 }); w = l.ht || (l.ht = { p: 0, v: 0 });
      o.hair = SS.spring(q, Math.sin(l.ph) * l.mv + 0.1 * Math.sin(t * 1.3 + n), 110, 11, dt); o.hairTip = SS.spring(w, q.p, 70, 7, dt);
    }
    if (o.fhold) { o.fx = 0.1 * H; o.fy = 0.3 * H; o.fw = 0.65; }                       // a full bag hangs, it does not swing
    if (k === 'kid') o.tilt = 0.09 * Math.sin(l.ph) * l.mv;
    else if (k === 'tourist') o.tilt = red ? 0 : 0.15 * Math.sin(t * 0.9 + n) - 0.04;   // looking about
    else if (k === 'vip') { o.nx = 0.12 * H; o.ny = 0.17 * H; o.nw = 1; o.tilt = -0.06; }
    else if (k === 'elder') {
      if (o.hold === 'cane') { o.nx = 0.14 * H; o.ny = 0.29 * H; o.nw = 1; o.caneX = 0.2 * H + Math.cos(l.ph) * 0.07 * H * l.mv; o.caneY = Math.max(0, -Math.sin(l.ph)) * 5 * l.mv; }
      else if (!l.bag) { o.nx = -0.13 * H; o.ny = 0.3 * H; o.nw = 0.9; }                // hands behind the back
    } else if (k === 'skater') {
      o.phase = null; cyc = l.ph / TAU; cyc -= Math.floor(cyc);
      o.push = cyc < 0.34 ? Math.sin(Math.PI * cyc / 0.34) * l.mv : 0;
      o.lean = (0.07 + 0.1 * o.push) * l.mv; o.crouch = (0.012 + 0.025 * l.mv + 0.03 * o.push) * H;
      o.fx = 0.2 * H; o.fy = 0.14 * H; o.fw = 0.75 * l.mv; o.nx = -0.2 * H; o.ny = 0.16 * H; o.nw = 0.75 * l.mv;   // arms out for balance
    }
    if (l.gad === 'phone' && !c.hasDrink) { o.hold = 'phone'; o.nx = 0.15 * H; o.ny = 0.1 * H; o.nw = 1; o.tilt = 0.17; }   // eyes on the phone
    else if (l.gad === 'watch' && !red && !inq) {           // a glance at the watch as they stride along
      w = hump((t * 0.22 + n * 0.13) % 1, 0, 0.2, 0.05);
      if (w > 0) { o.fx = 0.12 * H; o.fy = 0.04 * H; o.fw = w; o.tilt = 0.16 * w; }
    }
    if (l.hat === 'phones' && !red) o.nod = Math.abs(Math.sin(t * 5.4 + n)) * 1.4;     // nodding to the beat
    if (c.state === 'order') {                               // next up: leans in and holds out a coin
      e = SS.ease.outCubic(Math.min(1, st / 0.28));
      o.lean += 0.05 * e; o.peek = 1.5 * e; if (mood > -0.2) o.expr = 'smile';
      if (!o.fhold) { o.fhold = 'coin'; o.fx = 0.25 * H; o.fy = 0.08 * H + (red ? 0 : Math.sin(t * 3 + n) * 1.2); o.fw = e; }
      w = SS.state && SS.state.today && SS.state.today.serving;                         // their cup is on its way: a hand goes up to the end of the counter for it
      if (w && w.id === c.id && w.p > 0.7) { o.naw = SS.smooth((w.p - 0.7) / 0.18); o.nax = TAKE_X * H; o.nay = TAKE_Y * H; o.hold = null; o.caneX = null; }   // whatever that hand held is put away, as it is once they drink
    } else if (c.state === 'queue') {
      if (!red) o.sway = Math.sin(t * 0.8 + n) * 0.012 * H;                             // shifting from foot to foot
      w = red ? 0 : hump((t * 0.13 + n * 0.37) % 1, 0, 0.24, 0.05);
      if (!o.tilt) o.tilt = -0.13 * w;                                                  // a look up at the menu
      if (c.patience < 0.4) {                               // fed up: a tapping foot, a hand on the hip, then a shake of the head
        o.tap = red ? 0.5 : Math.max(0, Math.sin(t * 11 + n)); o.lean -= 0.03;
        if (l.gad === 'watch') { o.fx = 0.12 * H; o.fy = 0.04 * H; o.fw = 1; o.tilt = 0.16; }
        else if (!o.fhold) { o.fx = 0.115 * H; o.fy = 0.27 * H; o.fw = 1; }
        if (c.patience < 0.2 && !red) o.tilt += 0.07 * Math.sin(t * 9 + n);
      } else if (k === 'kid' && mood > 0 && !red && (t * 0.3 + n) % 1 < 0.4) o.hop = Math.pow(Math.max(0, Math.sin(t * 8 + n)), 2) * 0.03 * H;   // can hardly wait
      else if (k === 'jogger' && !red) { l.ph += dt * TAU * 1.5; o.mv = Math.max(o.mv, 0.5); o.stride = 0.08; }                                  // keeps warm on the spot
      else if (k === 'tourist' && !red && (w = hump((t * 0.15 + n * 0.31) % 1, 0, 0.24, 0.04)) > 0) {                                            // a photo of the stand
        o.hold = 'cam'; o.nhead = o.fhead = true; o.nx = 0.98 * r; o.ny = 0.16 * r; o.fx = 1.3 * r; o.fy = 0.2 * r; o.nw = o.fw = w; o.tilt = 0;
        l.flash = w > 0.99 ? ((t * 0.15 + n * 0.31) % 1) : -1;
      } else if (o.hold === 'cane') { o.fx = 0.15 * H; o.fy = 0.27 * H; o.fw = 0.9; o.caneX = 0.19 * H; }                                        // both hands on the cane
      else if (k === 'vip' && !red && (t * 0.2 + n) % 1 < 0.6) { o.fhold = 'pen'; o.fx = 0.16 * H + Math.sin(t * 14) * 1.6; o.fy = 0.14 * H + Math.cos(t * 11) * 1.1; o.fw = 1; o.tilt = 0.12; }   // taking notes
    }
    // a regular on a long streak waves at the vendor as they walk up
    if (c.regularId && c.streak >= 5 && !c.hasDrink && !o.fhold && (c.state === 'approach' || (c.state === 'queue' && st < 1.4))) {
      o.fhead = true; o.fx = 1.2 * r + (red ? 0 : Math.sin(t * 12 + n) * 0.42 * r); o.fy = -1.25 * r; o.fw = 1; o.expr = 'beam';
    }
    if (c.hasDrink) {
      o.hold = 'cup'; o.drink = col; o.nx = 0.15 * H; o.ny = 0.15 * H; o.nw = 1; o.nhead = false; if (o.tilt > 0.1) o.tilt = 0;
      // the first sip straight away, then one now and then for as long as they like it
      w = c.state !== 'leave' ? 0 : st < 1.25 ? hump(st, 0.3, 1.2, 0.2) : mood > 0.1 && !red ? hump((t * 0.27 + n * 0.11) % 1, 0, 0.2, 0.05) : 0;
      if (c.state === 'leave' && st < 0.3 && !c.group) { o.naw = 1 - SS.smooth(st / 0.3); o.nax = TAKE_X * H; o.nay = TAKE_Y * H; }   // it comes down from where it was handed over: no jump
      if (GOOD[bt]) {                                        // loved it: a little hop, the cup held high
        busy = true; o.expr = bt === 'love' ? 'love' : bt === 'star' ? 'star' : 'beam';
        q = hump(rt, 0.05, 0.95, 0.18); o.nx = SS.lerp(o.nx, 0.29 * H, q); o.ny = SS.lerp(o.ny, 0.02 * H, q); o.cupA = -0.15 * q; q = hump(rt, 0, 1.6, 0.16);                        // cheers: held out under the chin, never across the face
        if (!o.fhold) { o.fhead = true; o.fx = 1.25 * r; o.fy = -1.15 * r + (red ? 0 : Math.sin(rt * 14) * 0.12 * r); o.fw = q; o.fthumb = q > 0.5; }   // and a thumbs up
        if (!red) {
          e = rt < 0.12 ? -rt / 0.12 : rt < 0.52 ? Math.sin(Math.PI * (rt - 0.12) / 0.4) : rt < 0.62 ? -(0.62 - rt) / 0.1 * 0.6 : rt < 1.0 && bt !== 'happy' ? Math.sin(Math.PI * (rt - 0.62) / 0.38) * 0.6 : 0;
          o.hop = Math.max(0, e) * 0.1 * H; o.sy = 1 + (e < 0 ? 0.09 * e : 0.05 * e);   // squash before and after, stretch in the air
        }
      } else if (bt === 'sour') { busy = true; o.expr = 'sour'; q = Math.max(0, 1 - rt / 1.1); o.tilt = red ? 0 : 0.15 * Math.sin(rt * 30) * q; o.nx = 0.27 * H; o.ny = 0.1 * H; o.lean -= 0.07; o.sy = 1 - 0.05 * q; }
      else if (bt === 'sweet') { busy = true; o.expr = 'sweet'; o.fhead = true; o.fx = 1.3 * r + (red ? 0 : Math.sin(rt * 22) * 0.2 * r); o.fy = 0.5 * r; o.fw = hump(rt, 0, 1.7, 0.15); }
      else if (bt === 'warm') { busy = true; o.expr = 'warm'; o.fhead = true; o.fx = 1.35 * r + (red ? 0 : Math.sin(rt * 15) * 0.28 * r); o.fy = -0.05 * r; o.fw = hump(rt, 0, 2, 0.15); o.lean += 0.05; }
      else if (bt === 'watery') { busy = true; o.expr = 'meh'; o.tilt = 0.22; o.nx = 0.2 * H; o.ny = 0.13 * H; o.cupA = -0.4; }       // peers into the cup
      else if (bt === 'meh') { busy = true; o.expr = 'meh'; q = hump(rt, 0, 1.4, 0.2); o.fx = 0.21 * H; o.fy = 0.17 * H; o.fw = q; o.nod = -2 * q; }   // a shrug
      else if (bt === 'pricey') { busy = true; o.expr = 'sad'; o.tilt = red ? 0 : 0.1 * Math.sin(rt * 9) * Math.max(0, 1 - rt / 1.4); }
      if (w > 0 && !busy) {                                  // sipping through the straw, eyes shut
        o.nx = SS.lerp(o.nx, 0.012 * H + 0.61 * r - 19, w); o.ny = SS.lerp(o.ny, 19.5 - (0.24 + g.kg.nk) * r, w); o.cupA = 0.25 * w;
        if (w > 0.5) { o.expr = 'sip'; o.tilt = 0.08; }
      }
    } else if (bt === 'pricey' || bt === 'soldout') {        // walks on without one: a shake of the head, or a droop
      o.expr = 'sad';
      if (bt === 'pricey') { o.tilt = red ? 0 : 0.12 * Math.sin(rt * 10) * Math.max(0, 1 - rt / 1.3); if (!o.fhold) { o.fx = 0.2 * H; o.fy = 0.15 * H; o.fw = hump(rt, 0, 1.2, 0.2); } }
      else { o.tilt = 0.2; o.lean += 0.06; }
    } else if (bt === 'angry') { o.expr = 'angry'; o.lean += 0.1; o.nx = -0.02 * H; o.ny = 0.31 * H; o.nw = 0.8; if (!o.fhold) { o.fx = 0.1 * H; o.fy = 0.31 * H; o.fw = 0.8; } }   // storms off, fists down
    else if (bt === 'wait' && !inq && !o.fhold) { o.fx = 0.12 * H; o.fy = 0.04 * H; o.fw = hump(rt, 0, 1.5, 0.2); o.tilt = 0.14; }
    else if (bt === 'thirsty') o.expr = 'smile';
    // rain: an umbrella while they walk, folded once they stop (runners and skaters just get wet)
    l.um = red ? (wet > 0.4 && moving ? 1 : 0) : SS.damp(l.um, wet > 0.4 && moving ? 1 : 0, 9, dt);
    if ((wet > 0.25 || l.um > 0.02) && k !== 'jogger' && k !== 'skater' && (!o.fhold || o.fhold === 'coin')) {
      o.fhold = 'brolly'; o.um = l.um; o.fhead = o.fthumb = false; o.fx = SS.lerp(0.13, 0.2, l.um) * H; o.fy = SS.lerp(0.2, 0.1, l.um) * H; o.fw = 1;
    }
    l.lift = (BRIM[l.hat] || 0) + (o.fhold === 'brolly' ? SS.lerp(0.1, 0.27, l.um) * H + 12 : 0); l.brolly = l.um > 0.5;
    l.far = SS.clamp((0.4 - c.lane) / 0.36, 0, 1);              // how far back of the line's lane it stands: its umbrella takes that much air
    w = 46 * l.s * s * (1 + 0.14 * (l.build || 0) / 3) * (1 - 0.5 * Math.min(1, o.hop / (0.12 * H)));
    ground(ctx, x, y, w, env);
    ctx.save(); ctx.translate(x, y); ctx.scale(s * sg * Math.max(0.3, Math.abs(l.fc)), s);
    e = o.expr || moodExpr(mood); w = FACE[e]; q = l.fv || (l.fv = w.slice()); e = ACCENT[e]; dx = red ? 1 : 1 - Math.exp(-14 * dt);
    for (i = 0; i < 7; i++) q[i] += (w[i] - q[i]) * dx;      // the face eases from one expression to the next (its accent changes at once)
    o.face = q; o.acc = e;
    top = person(ctx, l, o);
    o.face = o.hairTip = null;                               // O is shared: the band draws with it next
    emotes(ctx, env, c, l, bt, rt, o, top);
    if (k === 'vip') { q = -top - 13 - l.lift + (red ? 0 : Math.sin(t * 4) * 2); starPath(ctx, LAST.hx + 0.8, q + 1, 7.5); ctx.fillStyle = PAL.goldDeep; ctx.fill(); starPath(ctx, LAST.hx, q, 7.5); ctx.fillStyle = PAL.gold; ctx.fill(); }   // the critic's star
    ctx.restore();
    l.top = top;
  }
  function spark(ctx, x, y, r, col) { twinkle(ctx, x + 0.8, y + 1, r, PAL.goldDeep); twinkle(ctx, x, y, r, col); }   // a twinkle on its own deeper tone, so it holds on a pale wall
  /* The little marks that go with a mood, drawn in the figure's own space round its head (LAST). Marks are soft pencil, never an edge. */
  function emotes(ctx, env, c, l, bt, rt, o, top) {
    var hx = LAST.hx, hy = LAST.hy, r = LAST.r, t = env.t, red = env.reduced, i, u, q;
    if (bt === 'angry') {                                    // a cross vein and two puffs of steam
      q = 1 + (red ? 0 : 0.14 * Math.sin(t * 14));
      ctx.save(); ctx.translate(hx - 0.55 * r, hy - 1.25 * r - (l.lift || 0) * 0.5); ctx.scale(q, q);
      ctx.beginPath(); for (i = 0; i < 4; i++) { ctx.save(); ctx.rotate(i * Math.PI / 2); ctx.moveTo(2, 7); ctx.quadraticCurveTo(2.5, 2.5, 7, 2); ctx.restore(); }
      ctx.strokeStyle = PAL.coralDeep; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
      if (!red) for (i = 0; i < 2; i++) { u = (rt * 1.3 + i * 0.5) % 1; ctx.globalAlpha = 1 - u; ell(ctx, hx - (1.3 + 0.5 * u) * r, hy - (0.3 + 1.1 * u + i * 0.3) * r, 2.5 + 3 * u, 2.5 + 3 * u, 0, PAPER); }
      ctx.globalAlpha = 1;
    } else if (bt === 'warm' && c.hasDrink) {                // beads of sweat
      for (i = 0; i < 2; i++) {
        u = red ? 0.4 : (rt * 1.1 + i * 0.5) % 1;
        ctx.globalAlpha = 1 - u * u; ctx.beginPath(); ctx.moveTo(hx + (1.15 + 0.5 * u) * r, hy - (0.75 - i * 0.5) * r + u * u * 12 - 4.5);
        ctx.arc(hx + (1.15 + 0.5 * u) * r, hy - (0.75 - i * 0.5) * r + u * u * 12, 2.8, -0.9, Math.PI + 0.9); ctx.closePath(); ctx.fillStyle = PAL.sky; ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (GOOD[bt] && c.hasDrink) {                     // sparkles
      for (i = 0; i < 3; i++) {
        q = red ? 0.8 : Math.pow(Math.max(0, Math.sin(rt * 7 + i * 2.1)), 2);
        if (q > 0.08) spark(ctx, hx + Math.cos(i * 2.2 - 2.4) * 1.75 * r, hy + Math.sin(i * 2.2 - 2.4) * 1.5 * r - 4, 6.5 * q, i === 1 ? PAL.lemonPale : PAL.gold);
      }
    } else if (bt === 'sour' && c.hasDrink && rt < 1.1) {    // a shudder
      ctx.beginPath();
      for (i = -1; i <= 1; i += 2) { ctx.moveTo(hx + i * 1.45 * r, hy - 0.5 * r); ctx.lineTo(hx + i * 1.7 * r, hy - 0.7 * r); ctx.moveTo(hx + i * 1.5 * r, hy); ctx.lineTo(hx + i * 1.8 * r, hy); ctx.moveTo(hx + i * 1.45 * r, hy + 0.5 * r); ctx.lineTo(hx + i * 1.7 * r, hy + 0.7 * r); }
      ctx.strokeStyle = PAL.inkSoft; ctx.lineWidth = 2; ctx.stroke();
    }
    if (l.hat === 'phones' && !red && !bt) {                 // a tune leaking from the headphones
      u = (t * 0.6 + l.n) % 1;
      if (u < 0.8) { ctx.globalAlpha = Math.sin(Math.PI * u / 0.8); noteGlyph(ctx, hx - (1.3 + 0.5 * u) * r, hy - (0.8 + 1.2 * u) * r, 0.8); ctx.globalAlpha = 1; }
    }
    if (l.flash >= 0 && o.hold === 'cam') {                  // click
      u = (l.flash - 0.105) / 0.03;
      if (u > 0 && u < 1) twinkle(ctx, LAST.fx + 4, LAST.fy - 6, 13 * Math.sin(Math.PI * u), PAPER);
    }
    if (o.tap > 0.75) {                                      // tap, tap
      ctx.beginPath(); ctx.moveTo(0.12 * top, -9); ctx.lineTo(0.17 * top, -13); ctx.moveTo(0.14 * top, -4); ctx.lineTo(0.2 * top, -5); ctx.strokeStyle = PAL.inkSoft; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  /* Bubble pictograms, drawn around (0,0) inside a ~12px radius: flat shapes in tube colours, on the bubble's paper. */
  var F_GLYPH = '900 19px ' + ART.font.body, EDGE = ART.alpha(INK, 0.34), UNDER = ART.alpha(PAL.coolShade, 0.3);
  function glyph(ctx, type) {
    ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = PAL.inkSoft;
    function drop(col) { ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(9, 0, 8, 9, 0, 9); ctx.bezierCurveTo(-8, 9, -9, 0, 0, -10); ctx.fillStyle = col; ctx.fill(); ell(ctx, -2.6, 2, 1.5, 3, 0.4, PAPER); }
    function face(col, m) {
      ell(ctx, 0, 0, 10, 10, 0, col);
      ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(-3.5, -2.5, 1.4, 2, 0, 0, TAU); ctx.ellipse(3.5, -2.5, 1.4, 2, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); if (m > 0) ctx.arc(0, 1, 5, 0.15 * Math.PI, 0.85 * Math.PI); else if (m < 0) ctx.arc(0, 8, 5, 1.2 * Math.PI, 1.8 * Math.PI); else { ctx.moveTo(-4, 4); ctx.lineTo(4, 4); } ctx.stroke();
      if (m < 0) { ctx.beginPath(); ctx.moveTo(-6, -6.5); ctx.lineTo(-2, -5); ctx.moveTo(6, -6.5); ctx.lineTo(2, -5); ctx.stroke(); }
    }
    function text(t, col) { ctx.font = F_GLYPH; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(t, 0, 1); }
    var i, a;
    switch (type) {
      case 'thirsty': drop(PAL.sky); break;
      case 'watery': drop(GLASS_D); text('?', INK); break;
      case 'pricey': text('$$', PAL.coralDeep); break;
      case 'wait': ell(ctx, 0, 0, 10.5, 10.5, 0, PAL.skyDeep); ell(ctx, 0, 0, 8.2, 8.2, 0, PAPER); ctx.beginPath(); ctx.moveTo(0, -5.5); ctx.lineTo(0, 0); ctx.lineTo(4.5, 2.6); ctx.stroke(); break;
      case 'soldout': ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(7, -8); ctx.lineTo(5, 9); ctx.lineTo(-5, 9); ctx.closePath(); ctx.fillStyle = GLASS_D; ctx.fill(); ctx.strokeStyle = PAL.coralDeep; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(-9, -10); ctx.lineTo(9, 10); ctx.stroke(); break;
      case 'happy': face(LEMON, 1); break;
      case 'meh': face(PAL.inkFaint, 0); break;
      case 'angry': face(PAL.coral, -1); break;
      case 'love': heartPath(ctx, 0, 0.5, 9.5); ctx.fillStyle = PAL.berry; ctx.fill(); ell(ctx, -4.4, -3.6, 1.6, 2.6, 0.6, PAPER); break;
      case 'sour':                                          // a lemon wedge that bites back
        ctx.beginPath(); ctx.arc(0, -4, 11, 0.04 * Math.PI, 0.96 * Math.PI); ctx.closePath(); ctx.fillStyle = LEMON; ctx.fill();
        ctx.beginPath(); ctx.arc(0, -3.2, 7.6, 0.08 * Math.PI, 0.92 * Math.PI); ctx.closePath(); ctx.fillStyle = PAL.lemonPale; ctx.fill();
        ctx.beginPath(); for (i = 1; i < 4; i++) { a = i * Math.PI / 4; ctx.moveTo(0, -3.2); ctx.lineTo(Math.cos(a) * 7.4, -3.2 + Math.sin(a) * 7.4); } ctx.strokeStyle = PAL.lemonDeep; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(-6, -11.5); ctx.lineTo(-3, -9); ctx.lineTo(0, -11.5); ctx.lineTo(3, -9); ctx.lineTo(6, -11.5); ctx.lineTo(9, -9); ctx.strokeStyle = PAL.coralDeep; ctx.lineWidth = 2; ctx.stroke();
        break;
      case 'sweet':                                         // a lollipop
        seg(ctx, 2, 2, 7, 11, 2.6, PAL.woodDeep); ell(ctx, -1.5, -2.5, 8.5, 8.5, 0, PAL.berry);
        ctx.beginPath(); for (a = 0; a < 9; a += 0.4) { i = 0.85 * a; ctx.lineTo(-1.5 + Math.cos(a) * i, -2.5 + Math.sin(a) * i); } ctx.strokeStyle = PAPER; ctx.lineWidth = 1.8; ctx.stroke();
        break;
      case 'warm':                                          // a thermometer running hot
        rrF(ctx, -3, -11, 6, 15, 3, PAL.inkFaint); ell(ctx, 0, 6.5, 5, 5, 0, PAL.coral); ctx.fillStyle = PAL.coral; ctx.fillRect(-1.2, -7, 2.4, 11);
        ctx.beginPath(); for (i = -1; i <= 1; i += 2) { ctx.moveTo(i * 7, -8); ctx.quadraticCurveTo(i * 9.5, -5, i * 7, -2); ctx.quadraticCurveTo(i * 4.5, 1, i * 7, 3); } ctx.strokeStyle = SHIRT[6]; ctx.lineWidth = 1.8; ctx.stroke();
        break;
      case 'tip': ell(ctx, 0.8, 1, 9, 9, 0, PAL.goldDeep); ell(ctx, 0, 0, 9, 9, 0, PAL.gold); text('$', PAL.goldDeep); break;
      case 'star': starPath(ctx, 0.8, 1, 11); ctx.fillStyle = PAL.goldDeep; ctx.fill(); starPath(ctx, 0, 0, 11); ctx.fillStyle = PAL.gold; ctx.fill(); break;
      default: text('!', INK);
    }
  }
  /** a speech bubble: a disc of paper with its tail cut in one piece, a pencil edge and a cool under-shadow */
  function bubblePath(ctx, dx, dy) {
    ctx.beginPath(); ctx.moveTo(-5 + dx, 17.3 + dy); ctx.quadraticCurveTo(-3 + dx, 22 + dy, 0.5 + dx, 26 + dy); ctx.quadraticCurveTo(3 + dx, 21 + dy, 7 + dx, 16.6 + dy);
    ctx.arc(dx, dy, 18, 1.172, 1.852, true); ctx.closePath();
  }
  function bubble(ctx, b, x, y, s) {
    var max = b.max || 2.5, k = SS.ease.outBack(SS.clamp((max - b.ttl) / 0.18, 0, 1)) * SS.clamp(b.ttl / 0.15, 0, 1);
    if (k <= 0.02) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(s * k, s * k); ctx.lineJoin = 'round';
    bubblePath(ctx, 1.5, 2.5); ctx.fillStyle = UNDER; ctx.fill();
    bubblePath(ctx, 0, 0); ctx.fillStyle = PAPER; ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.stroke();
    glyph(ctx, b.type); ctx.restore();
  }

  function drawCustomer(ctx, view, env, c, flavorCol) {
    var s = view.laneScale(c.lane), x = view.toX(c.x), y = view.laneY(c.lane), l = lookOf(c);
    AK.Z = zOf(view);
    if (c.group) AK.drawMates(ctx, view, env, c, flavorCol);
    figure(ctx, env, c, l, flavorCol, x, y, s);
  }

  /* A passer-by in front of the stand must not hide it and must not turn into a ghost: it stays OPAQUE and is washed toward the
     pavement's own tone (up to 45% where it covers the stand most), so it reads as pale cut paper in front of the sign, and the eye
     stays on the stand. The figure is drawn whole on a scratch canvas of its own, washed there in one fill, and laid down at once.
     Painting a scratch canvas and using it at once makes a software renderer draw it there and then (about half a millisecond a
     figure), so at most two are repainted a frame, the stalest first; the others keep the pose they had a frame or two ago. */
  var GHOSTS = []; AK.ghostN = 0; AK.ghostWas = 0; AK.ghostNow = 0;   // ghostN: repaints so far this frame; ghostWas / ghostNow: faded figures last frame / this one
  function ghostOf(id) {
    var i, g, old = null;
    for (i = 0; i < GHOSTS.length; i++) { g = GHOSTS[i]; if (g.id === id) return g; if (!old || g.seen < old.seen) old = g; }
    if (GHOSTS.length < 8) { g = { id: id, q: document.createElement('canvas').getContext('2d'), seen: 0, at: -99, k: 0, fx: 0, fy: 0, w: 0, h: 0 }; GHOSTS.push(g); return g; }
    if (old.seen >= AK.frameNo - 1) return null;               // all eight are busy: this one is drawn solid
    old.id = id; old.at = -99;
    return old;
  }
  function drawFront(ctx, view, env, c, col) {
    // by place, not state: the line's lane stays solid, and nobody blinks as they turn to the line or walk off with a drink
    var a = 1 - 0.45 * SS.clamp((c.lane - W.QUEUE_LANE) / (W.PASS_LANES[1][0] - W.QUEUE_LANE), 0, 1) * (1 - SS.clamp((Math.abs(c.x - W.STAND_X) - 100) / 40, 0, 1));
    var g = a > 0.97 || !ctx.getTransform ? null : ghostOf(c.id);
    if (!g) { drawCustomer(ctx, view, env, c, col); return; }
    var m = ctx.getTransform(), s = view.laneScale(c.lane), x = view.toX(c.x), y = view.laneY(c.lane), up = c.group ? 250 : 216;
    var k = s * m.a, w = Math.ceil(156 * k), h = Math.ceil((up + 16) * s * m.d), cv = g.q.canvas, fresh = g.at < 0 || Math.abs(g.k - k) > 0.004 * k;
    AK.ghostNow++; g.seen = AK.frameNo;
    if (fresh || (AK.ghostN < 2 && env.dt > 0 && AK.frameNo - g.at >= Math.ceil(AK.ghostWas / 2))) {
      if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w + 8); cv.height = Math.max(cv.height, h + 8); }   // it only ever grows
      g.fx = Math.round(78 * k); g.fy = Math.round(up * s * m.d); g.w = w; g.h = h; g.k = k; g.at = AK.frameNo; AK.ghostN++;
      g.q.setTransform(1, 0, 0, 1, 0, 0); g.q.clearRect(0, 0, w, h);
      g.q.setTransform(m.a, 0, 0, m.d, g.fx - m.a * x, g.fy - m.d * y); drawCustomer(g.q, view, env, c, col);
      g.q.setTransform(1, 0, 0, 1, 0, 0); g.q.globalCompositeOperation = 'source-atop'; g.q.globalAlpha = 1 - a; g.q.fillStyle = stageOf(P.light(env), STAGE); g.q.fillRect(0, 0, w, h);   // the wash: toward the pavement's own tone, by as much as it covers
      g.q.globalAlpha = 1; g.q.globalCompositeOperation = 'source-over';
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cv, 0, 0, g.w, g.h, Math.round(m.a * x + m.e) - g.fx, Math.round(m.d * y + m.f) - g.fy, g.w, g.h); ctx.restore();
  }

  /* Everything that floats over a head, drawn after all the bodies so nobody walks over it.
     Stacked upward so nothing collides: regular's badge and name, patience bar, speech bubble. */
  function drawOverhead(ctx, view, env, c, st, today) {
    var s = view.laneScale(c.lane), x = view.toX(c.x), y = view.laneY(c.lane), l = lookOf(c), top = l.top || W.CHAR_H;
    var cy = y - (top + 10) * s, qi = inLine(c) && today && today.queue ? today.queue.indexOf(c.id) : -1, a, b;
    if (c.regularId) cy = regMarks(ctx, env, c, st, x + 2 * s, qi >= 0 && qBase[qi] < 1e9 ? qBase[qi] : cy - hatLift(c, l) * s, s, qi >= 0);
    if (qi >= 0) {                                          // in line: float above the neighbours' badges
      a = qTop[qi - 1]; b = qTop[qi + 1];
      if (a < cy) cy = a - 2 * s;
      if (b < cy) cy = b - 2 * s;
    }
    if (c.group && !c.hasDrink && c.state !== 'leave') cy = AK.groupBadge(ctx, env, c, x, cy - 14 * s, s);   // a parade group's order
    if (AK.friendT > 0 && c.regularId && !c.hasDrink && c.state !== 'leave') AK.friendHearts(ctx, env, c, x, cy, s);
    if (c.state === 'queue' && c.patience < 0.4) {         // patience running out: a little pill that empties and turns red
      var bw = 34 * s, bx = x - bw / 2, f = SS.clamp(c.patience / 0.4, 0, 1);
      rrF(ctx, bx - 2, cy - 10, bw + 4, 10, 5, PAL.inkSoft);
      rr(ctx, bx, cy - 8, Math.max(6, bw * f), 6, 3); ctx.fillStyle = c.patience < 0.18 ? PAL.coral : LEMON; ctx.fill();
      cy -= 13;
    }
    if (c.bubble && c.bubble.ttl > 0) bubble(ctx, c.bubble, x + 4 * s, cy - 24 * s, s);
  }

  /* Regulars: a paper tag with a heart and their loyalty multiplier, a flame with the streak from 3 up,
     and their name on a tag while they are in line. Drawn in world units around (x, cy), bottom edge at cy. */
  var F_BADGE = '900 11px ' + ART.font.body, F_NAME = '800 11px ' + ART.font.body, F_FLAME = '900 10px ' + ART.font.body;
  var wBadge = new Map(), wName = new Map();               // measured text widths, one map per font
  function textW(ctx, font, map, txt) {
    var w = map.get(txt);
    if (w === undefined) { if (map.size > 200) map.clear(); ctx.font = font; w = ctx.measureText(txt).width; map.set(txt, w); }
    return w;
  }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { wBadge.clear(); wName.clear(); AK.groupW = {}; });
  function flame(ctx, x, y, r, wob) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1 - wob * 0.5, 1 + wob);
    ctx.beginPath(); ctx.moveTo(0, -r * 1.45);
    ctx.bezierCurveTo(r * 0.5, -r * 0.75, r * 1.05, -r * 0.4, r * 0.95, r * 0.25); ctx.arc(0, r * 0.25, r * 0.95, 0, Math.PI);
    ctx.bezierCurveTo(-r * 1.05, -r * 0.35, -r * 0.35, -r * 0.5, 0, -r * 1.45); ctx.closePath();
    ctx.fillStyle = PAL.coral; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.quadraticCurveTo(r * 0.8, 0, r * 0.66, r * 0.36); ctx.arc(0, r * 0.36, r * 0.66, 0, Math.PI); ctx.quadraticCurveTo(-r * 0.8, 0, 0, -r * 0.7);
    ctx.fillStyle = PAL.lemonPale; ctx.fill();
    ctx.restore();
  }
  /** a paper tag: a pill of paper on its cool under-shadow, with a pencil edge */
  function tag(ctx, x, y, w, h) {
    rrF(ctx, x - w / 2 + 1, y - h / 2 + 1.8, w, h, h / 2, UNDER);
    rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fillStyle = PAPER; ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function regName(st, id) {
    var r = st && st.regulars;
    if (r) for (var i = 0; i < r.length; i++) if (r[i] && r[i].id === id) return r[i].name || null;
    return null;
  }
  function inLine(c) { return c.state === 'queue' || c.state === 'order'; }
  function hatLift(c, l) { return l.lift || 0; }                 // a hat's crown or an open umbrella over the head (figure() measures it)
  /* Regulars standing next to each other in line: the odd slots lift their badges clear of
     their neighbours', so name pills never collide (screen px, per line slot). */
  var qBase = [], qTop = [], qH = [];
  function lineMarks(view, list, today, st) {
    var q = today && today.queue, i, c, qi, l, s, nb;
    qBase.length = qTop.length = qH.length = 0;
    if (!q) return;
    for (i = 0; i < q.length; i++) { qBase[i] = qTop[i] = 1e9; qH[i] = 0; }
    for (i = 0; i < list.length; i++) {
      c = list[i];
      if (!c.regularId || !inLine(c) || (qi = q.indexOf(c.id)) < 0) continue;
      l = lookOf(c); s = view.laneScale(c.lane);
      qBase[qi] = view.laneY(c.lane) - ((l.top || W.CHAR_H) + 10 + hatLift(c, l)) * s;
      qH[qi] = (regName(st, c.regularId) ? 44 : 24) * s; qTop[qi] = qBase[qi] - qH[qi];
    }
    for (qi = 1; qi < q.length; qi += 2) {
      if (!qH[qi]) continue;
      nb = Math.min(qTop[qi - 1], qi + 1 < q.length ? qTop[qi + 1] : 1e9) - 3;
      if (nb < qBase[qi]) { qBase[qi] = nb; qTop[qi] = nb - qH[qi]; }
    }
  }
  function regMarks(ctx, env, c, st, x, cy, s, named) {
    var name = named ? regName(st, c.regularId) : null, l = lookOf(c), streak = c.streak | 0, fl = streak >= 3, label;
    if (l.mk !== c.mult || l.sk !== streak) { l.mk = c.mult; l.sk = streak; l.lab = SS.fmtMult(c.mult > 0 ? c.mult : SS.loyaltyMult(streak)); l.num = String(streak); }   // labels made once, not every frame
    label = l.lab;
    ctx.save(); ctx.translate(x, cy); ctx.scale(s, s);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var tw = textW(ctx, F_BADGE, wBadge, label), w = tw + 27, gw = w + (fl ? 13 : 0), L = -gw / 2;
    tag(ctx, L + w / 2, -9, w, 17);
    heartPath(ctx, L + 9.5, -9.5, 6.4); ctx.fillStyle = PAL.berry; ctx.fill();
    ctx.font = F_BADGE; ctx.fillStyle = INK; ctx.fillText(label, L + 19 + tw / 2, -8.5);
    if (fl) {
      flame(ctx, L + w + 4, -11, 8.5, env.reduced ? 0 : 0.06 * Math.sin(env.t * 13 + c.id));
      ctx.font = F_FLAME; ctx.fillStyle = INK; ctx.fillText(l.num, L + w + 4, -7.4);
    }
    var h = 20;
    if (name) {
      var nw = textW(ctx, F_NAME, wName, name) + 14;
      tag(ctx, 0, -h - 9, nw, 16);
      ctx.font = F_NAME; ctx.fillStyle = INK; ctx.fillText(name, 0, -h - 8.5);
      h += 20;
    }
    ctx.restore();
    return cy - (h + 4) * s;
  }

  /* THE TWO SQUEEZERS (state.settings.squeezer: 'female' | 'male') and their helpers. Looks only: the stand's crew() poses whichever it
     is given. The only people in lemon. Both stand 0.86 tall, so every reach behind the counter is the same for either.
     Reka: copper hair in a high ponytail that flicks up, a coral tie, the cap's bill forward, a lemon tee, a cream bib with the lemon badge.
     Meyer: tight dark curls with a tuft through the gap of a cap worn backwards and tipped up, a cream top with its sleeves pushed
     to the elbow, a lemon bib with a cream pocket, a leaf-green tea towel over the far shoulder, a coral pencil behind the ear. */
  var VENDOR_F = { skin: '#eabf9c', hair: '#b0683a', style: 'ponyUp', wear: 'tee', legs: 'trousers', shirt: LEMON, shirt2: PAL.lemonPale, pants: PAL.skyDeep, shoe: PAPER,
    eye: 0, glasses: null, freckles: true, blush: true, s: 0.86, build: 0, jaw: 1, apron: CREAM, cap: LEMON, prop: PAL.coral };
  var VENDOR_M = { skin: '#b9845c', hair: '#3a2a24', style: 'curls', wear: 'tee', legs: 'trousers', shirt: CREAM, shirt2: PAPER, pants: PAL.skyDeep, shoe: PAPER,
    eye: 1, glasses: null, freckles: false, blush: true, s: 0.86, build: 1, jaw: 4, brow: true, browUp: 0.15, sl: 1, apron: LEMON, pocket: CREAM, cap: LEMON, capBack: true,
    towel: PAL.leaf, pencil: PAL.coral };
  // the helper: a little sibling (level 1: Reka's hair and freckles), then a best friend (level 2)
  var SIB = { skin: '#eabf9c', hair: '#b0683a', style: 'pigtails', wear: 'stripe', legs: 'trousers', shirt: PAL.sky, shirt2: PAPER, pants: PAL.skyDeep, shoe: PAPER,
    eye: 2, glasses: null, freckles: true, blush: true, s: 0.72, head: 1.18, jaw: 0, apron: CREAM, cap: LEMON, prop: PAL.berry };
  var BUDDY = { skin: SKIN[5], hair: HAIR[0], style: 'crop', wear: 'tee', legs: 'trousers', shirt: PAL.leaf, shirt2: PAPER, pants: PAL.skyDeep, shoe: PAPER,
    eye: 1, glasses: null, freckles: false, blush: true, s: 0.84, jaw: 2, apron: CREAM, cap: LEMON };
  /** the Squeezer the player chose */
  function squeezer() { var st = SS.state; return st && st.settings && st.settings.squeezer === 'male' ? VENDOR_M : VENDOR_F; }

  // lent to the other actors files
  AK.SKIN = SKIN; AK.HAIR = HAIR; AK.looks = looks; AK.lookOf = lookOf; AK.hairTails = hairTails; AK.headArt = headArt; AK.geo = geo;
  AK.torsoPath = torsoPath; AK.torsoArt = torsoArt; AK.freeLook = freeLook; AK.part = part; AK.zOf = zOf; AK.stepLen = stepLen; AK.HAND = HAND;
  AK.armOf = armOf; AK.handAt = handAt; AK.cup = cup; AK.LAST = LAST; AK.person = person; AK.O = O; AK.TAKE_X = TAKE_X; AK.TAKE_Y = TAKE_Y;
  AK.hump = hump; AK.figure = figure; AK.drawCustomer = drawCustomer; AK.drawFront = drawFront; AK.drawOverhead = drawOverhead; AK.inLine = inLine;
  AK.lineMarks = lineMarks;
  // new with the gouache cast: the face table, and the looks of the Squeezers and their helpers (AK.PAL is the tubes: the friend is BUDDY)
  AK.FACE = FACE; AK.VENDOR_F = VENDOR_F; AK.VENDOR_M = VENDOR_M; AK.SIB = SIB; AK.BUDDY = BUDDY; AK.squeezer = squeezer; AK.lids = lids;
})();
