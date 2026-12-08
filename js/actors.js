/* Squeeze Street — actors.js: the stand, the vendor, customers, bubbles, tip coins, the badges
 * over regulars, and Dex the Dealer with his rolling trunk: on the mornings he visits he tows it in and
 * sets up (emitting 'dealer:setup' steps), and at closing he packs up and rolls off.
 * SS.Actors.dealerPos() tells FX where Dex is; dealerReady() says he is open for business.
 * While a batch mixes, the perfect-squeeze meter floats over the stand (meterPos() tells FX where); the franchise plaque
 * and the Chapter 2 gold looks are drawn with the stand.
 * People share one rig, person(): two-part limbs with knees and elbows, a body and a head. Each kind has its own gait (GAIT), and
 * figure() gives every customer a pose for what they are doing: walking, waiting, ordering, and how the drink went down. A look's
 * head and body are painted once (part()) and blitted; limbs, ponytails and whatever is in a hand stay live.
 * The stand's still parts (counter, signs, posts, awning, props) are sprites too (kit()); posePlan() works out the food
 * preparation every frame from the sim's own progress: cutting and squeezing, the juicer, the pour, the cup changing hands. */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, DATA = SS.DATA, INK = '#1b1f3b', TAU = Math.PI * 2;
  var SKIN = ['#ffe0c2', '#ffd2ad', '#f2c29b', '#e3ab7f', '#d29a6a', '#b07a4f', '#8f5d3b', '#6b4226'];
  var HAIR = ['#2b2118', '#3b2a1f', '#5a3a22', '#7a4a2a', '#a8572e', '#d9773a', '#e8c15a', '#f3dc8e', '#1b1f3b'];
  var GREY = ['#e6e7ef', '#cfd2de', '#b6b9c9', '#f6f6fa', '#8f92a6'];      // elders: white, silver, salt and pepper
  var FUN = ['#ff7eb6', '#5aa9ff', '#9b7bff', '#35c9a5'];                  // a teen sometimes dyes it
  var SHIRT = ['#ff6257', '#4cc3f0', '#ffd83d', '#35c977', '#7a5cff', '#ff5d8f', '#ff9f43', '#f4f6ff', '#2fb7a8', '#ffb3c7', '#9be15d', '#5a7bea'];
  var PANTS = ['#2f3a6b', '#3d4a5c', '#6b4a3a', '#1c9655', '#4a4f73', '#8a5a3a', '#d9b27c', '#5b7fd1'];
  var SUIT = ['#2f3a6b', '#3d4a5c', '#4a4f73', '#6b4a3a'];
  var INNER = ['#f4f6ff', '#fff4b8', '#cdeeff', '#ffd9e6'];                // inner shirts and polo collars
  var SHOE = ['#ffffff', '#ff6257', '#4cc3f0', '#6b4a3a', '#3d4a5c', '#ffd83d'];
  var FRAME = [INK, '#7a5cff', '#d83a30', '#6b4a3a'];
  var SIZE = { kid: 0.66, teen: 0.86, parent: 1, jogger: 0.98, elder: 0.92, tourist: 1, office: 1.02, skater: 0.88, vip: 1 };
  var HEAD = { kid: 1.18, teen: 1.06 };                                      // head size over the adult's: kids read younger
  // hairstyles per group: A shorter cuts, B longer ones, hat* the ones that fit under a hat, elder grey cuts
  var STYLES = { A: ['crop', 'side', 'quiff', 'spiky', 'curly', 'afro', 'bun', 'side', 'crop'],
    B: ['pony', 'pigtails', 'long', 'bob', 'braids', 'buns', 'curly', 'afro', 'bun', 'side'],
    hatA: ['crop', 'side', 'curly'], hatB: ['pony', 'long', 'bob', 'braids', 'pigtails', 'curly'],
    elder: ['crop', 'side', 'bun', 'bob', 'curly', 'side'] };
  var LIFT = { quiff: 0.42, spiky: 0.36, afro: 0.62, bun: 0.4, buns: 0.3, curly: 0.14, side: 0.08, bob: 0.1, long: 0.08 };   // hair over the scalp, head radii
  var EARLESS = { long: 1, bob: 1 };                                         // hair covers the ear
  var HL = { side: 'swoop', pony: 'swoop', long: 'long', quiff: 'high', spiky: 'high', buns: 'fringe', pigtails: 'fringe', bob: 'bob' };   // hairline per style, else 'crop'
  var FRONT = { crop: -0.55, swoop: -0.24, long: -0.24, high: -0.7, fringe: -0.3, bob: -0.3 };   // where the hairline meets the face's edge, y in head radii
  var PROP = ['#7a5cff', '#ff6257', '#35c977', '#4cc3f0', '#ff9f43', '#ff5d8f'];   // caps, backpacks, headphones, headbands, hair ties
  var BLUSH = 'rgba(255,107,129,.42)', FRECK = 'rgba(150,84,46,.8)';
  var TOPS = { kid: ['tee', 'stripe', 'overalls', 'hoodie', 'dress', 'tee'], teen: ['hoodie', 'tee', 'stripe', 'jacket', 'dress', 'hoodie'],
    parent: ['tee', 'polo', 'stripe', 'jacket', 'dress', 'hoodie', 'overalls'], jogger: ['tee'], elder: ['jacket', 'polo', 'dress', 'jacket'],
    tourist: ['stripe', 'tee', 'polo'], office: ['jacket'], skater: ['hoodie', 'tee', 'stripe'], vip: ['jacket', 'dress'] };
  var BOTTOMS = { kid: ['shorts', 'trousers', 'skirt'], jogger: ['shorts'], tourist: ['shorts'], office: ['trousers'], elder: ['trousers', 'skirt', 'trousers'],
    skater: ['shorts', 'trousers'], parent: ['trousers', 'shorts', 'skirt', 'trousers'] };
  var LONG = { hoodie: 1, jacket: 1 };                                       // tops with long sleeves
  var C86 = Math.cos(Math.PI * 0.86), S86 = Math.sin(Math.PI * 0.86);        // where the hair starts at the nape
  // the newer variety (lookOf() draws these from hash indices 20 and up, so the older ones above keep their meaning)
  var ART = SS.ART, SHADE = 'rgba(42,53,102,.13)', frameNo = 0, Z = 2;       // Z: the pixel density figures are cached at this frame
  var BUILD = [[0.124, 0.106, 0, -0.8], [0.14, 0.122, 0, 0], [0.158, 0.134, 0.012, 0.8], [0.15, 0.156, 0.04, 1.4]];   // slim, regular, broad, round: shoulders, hips, belly (heights), limb width
  var BUILD_CUT = { kid: [0.35, 0.8, 0.8], teen: [0.5, 0.9, 0.95], jogger: [0.6, 1, 1], elder: [0.2, 0.55, 0.65], skater: [0.5, 0.9, 0.95] }, BUILD_ANY = [0.22, 0.62, 0.8];
  var ACC = ['bow', 'flower', 'hband', 'clip', null], ACC_CUT = [0.12, 0.22, 0.36, 0.46], FHAIR = ['mo', 'beard', null], FH_OLD = [0.28, 0.46], FH_ANY = [0.1, 0.2];
  var GFX = { tee: ['star', 'heart', 'lemon', 'band', 'num', 'pocket'], hoodie: ['logo', 'logo', 'star'], dress: ['dots', 'dots', 'hem', 'hem'], polo: ['band', 'pocket'], overalls: ['heart', 'star'], none: [] };
  var GFX_CUT = [0.13, 0.25, 0.37, 0.47, 0.55, 0.63], GCOL = ['#ff6257', '#2f3a6b', '#7a5cff', '#1c9655'], SOCK_CUT = [0.35, 0.5];
  var FRINGE = { pony: 1, bun: 1, braids: 1, curly: 1 };                     // cuts that can wear a fringe
  var TIER = [
    { body: '#c9a06a', trim: '#a57c48', top: '#b58a55', text: INK },
    { body: '#c98a4b', trim: '#96602e', top: '#a9713a', text: '#fff4b8' },
    { body: '#4cc3f0', trim: '#ffffff', top: '#2487d1', text: INK },
    { body: '#ff6257', trim: '#ffd83d', top: '#d83a30', text: '#ffffff' }
  ];
  var looks = new Map(), tapT = 0, pokeT = 0, bellT = 0, cheerT = 0;   // pokeT: a tap with nothing to squeeze still gets a small squish
  // Dex the Dealer: his colours, the glow of each boost bottle, and what he is up to
  var DEX = { skin: '#d9a273', hair: '#2a1f4d', blazer: '#6c3fd6', lapel: '#46289a', pants: '#2b2a4a', gold: '#ffd83d', square: '#ffe14d', trunk: '#b4562e', drawer: '#96421f', velvet: '#2c1e46' };
  var EMPTY = [], dex = { on: false, offers: EMPTY, cols: [], sold: false, lim: false, edge: 1e9, hudL: 1e9, hudB: -1e9, at: -1e9 };
  var spot = { x: 0, y: 0, s: 1, off: 64, tx: 0, lift: 0, dx: 0, edge: 1e9 };
  var dealT = 0, lookT = 0, lookCD = 0, limT = 0, glowT = {}, glows = {};
  /* Dex's show: he tows his trunk in on the mornings he visits and sets up, and packs up and rolls off at closing.
     mode AWAY (not in the scene), IN (arriving; t < 0 waits for the screen change), SET (open for business), OUT (leaving).
     q = this show's 'dealer:setup' steps with their times; qi = the next one to emit.
     LEAVE = seconds before closing time (at the game's speed) he starts packing up, so it plays in the scene, not under the results sheet. */
  var AWAY = 0, IN = 1, SET = 2, OUT = 3, WAIT = 0.7, TADA = 1.65, TOW = 86, PUSH = 80, LEAVE = 2.4;
  var show = { mode: AWAY, ph: '', t: 0, since: 0, hold: false, q: [], qi: 0, roll: 1.2, tP: 0, tO: 0, tS: 0, po: 1, dur: 1, d0: 0, d1: 0, tada: 99 };
  var idle0 = 0;                                           // env.t his idle cycle counts from: its neutral first frame lands as the ta-da ends
  // this frame: where Dex (x) and his trunk (tx) are, his pose, and how far along each moving part of the trunk is (all 1 = open)
  var cur = { x: 0, tx: 0, y: 0, s: 1, face: -1, pose: -1, k: 0, wk: null, hop: 0, note: -1, grip: 0 };
  var A = { lid: 1, bar: 1, awn: 1, pole: 1, fold: 1, sway: 0, bulbs: 99, neon: 1, wheel: 0, spin: 0, rock: 0, sq: 0, bounce: 0, hdl: 0, hx: 0, hy: 0, bk: [], fl: [] };
  var GRIP = { 7: { lean: 0.2, x: 30, y: 20 }, 13: { lean: 0.12, x: -27, y: 25 } }, G = { x: 0, y: 0 }, G2 = { x: 0, y: 0 };   // the hand on the trunk's handle: pushing, towing
  SS.on('brew:tap', function () { tapT = TAP; });
  SS.on('bell', function () { bellT = 0.9; });
  SS.on('sale', function () { cheerT = 0.45; if (lookCD <= 0) { lookT = 1.3; lookCD = 4.5; } });   // Dex reacts, but not to every single cup
  SS.on('dealer:buy', function () { dealT = 1.5; lookT = 0; dex.at = -1e9; });
  SS.on('boost:on', function (p) { if (p && p.id) glowT[p.id] = 1.6; dex.at = -1e9; });
  SS.on('phase', function () { dex.at = -1e9; show.since = 0; show.hold = false; });

  function pick(list, r) { return list[Math.min(list.length - 1, Math.floor(r * list.length))]; }
  function under(v, cuts) { for (var i = 0; i < cuts.length; i++) if (v < cuts[i]) return i; return cuts.length; }
  function lum(hex) { var n = parseInt(String(hex).slice(1, 7), 16) || 0; return ((n >> 16 & 255) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) / 255; }
  /** hair has to read against the skin (too close in tone and a head looks bald): it goes deeper, or brighter when it is the lighter of the two */
  function hairOn(hair, skin) {
    var ls = lum(skin), lh = lum(hair), up = lh > ls && ls < 0.68, c = hair, t;
    var to = up ? '#ffffff' : GREY.indexOf(hair) >= 0 ? '#6f7390' : lh > 0.65 ? '#a66f12' : '#17121f';   // white hair goes silver, blonde goes gold
    for (t = 0.25; Math.abs(lum(c) - ls) < 0.2 && t <= 1; t += 0.25) c = ART.mix(hair, to, t);
    return c;
  }
  function lookOf(c) {
    var l = looks.get(c.id);
    if (l) { l.seen = frameNo; return l; }
    if (looks.size > 400) looks.clear();
    var h = function (i) { return SS.hash((c.seed | 0) * 37 + i); };     // all from the seed, so a regular looks the same every visit
    var k = c.kind, fem = h(10) < 0.5, hat = k === 'kid' || k === 'tourist' || k === 'vip', tops = TOPS[k] || TOPS.parent;
    var wear = pick(tops, h(6)), legs = pick(BOTTOMS[k] || BOTTOMS.parent, h(7)), shirt = pick(k === 'office' ? SUIT : SHIRT, h(3)), v, b, low, free;
    if (!fem && wear === 'dress') wear = tops[0];
    if (!fem && legs === 'skirt') legs = 'trousers';
    l = { skin: pick(SKIN, h(1)), hair: k === 'elder' ? pick(GREY, h(2)) : k === 'teen' && h(11) < 0.2 ? pick(FUN, h(2)) : pick(HAIR, h(2)),
      style: pick(STYLES[k === 'elder' ? 'elder' : (hat ? 'hat' : '') + (fem ? 'B' : 'A')], h(8)),
      wear: wear, legs: legs, shirt: shirt,
      shirt2: wear === 'stripe' ? (shirt === '#f4f6ff' || h(12) < 0.4 ? '#2f3a6b' : '#ffffff') : k === 'office' ? '#f4f6ff' : pick(INNER, h(12)),
      pants: wear === 'overalls' ? '#4f7fd6' : k === 'office' ? shirt : pick(PANTS, h(4)), shoe: pick(SHOE, h(9)),
      eye: Math.floor(h(15) * 4), glasses: h(13) < (k === 'elder' ? 0.6 : 0.14) ? pick(FRAME, h(16)) : null,
      freckles: h(14) < 0.2, blush: k === 'kid' || h(17) < 0.6, prop: pick(PROP, h(18)),
      s:(SIZE[k] || 1) * (0.95 + h(5) * 0.1), n: SS.hash((c.seed | 0) + 91) * 100 };   // n: this one's own offset, so a crowd never moves in step
    // more variety, all from new indices (20 and up): the face, hair and clothes above keep their meaning for a saved regular
    low = (LIFT[l.style] || 0) <= 0.15; v = h(22); b = h(23);
    l.fem = fem; l.seen = frameNo; l.hair = hairOn(l.hair, l.skin);
    l.build = under(h(20), BUILD_CUT[k] || BUILD_ANY);
    l.hat = k === 'kid' ? (v < 0.55 ? 'cap' : v < 0.8 ? 'capBack' : 'bucket') : k === 'tourist' ? (v < 0.55 ? 'sunhat' : v < 0.75 ? 'visor' : 'bucket')
      : k === 'teen' ? (v < 0.55 ? 'phones' : v < 0.85 || !low ? 'neck' : 'beanie') : k === 'jogger' ? (v < 0.7 ? 'band' : 'visor') : k === 'vip' ? 'fedora'
      : !low ? null : k === 'skater' ? (v < 0.45 ? 'helmet' : v < 0.7 ? 'capBack' : v < 0.85 ? 'beanie' : null)
      : k === 'parent' ? (v < 0.07 ? 'cap' : v < 0.12 ? 'beanie' : v < 0.17 && fem ? 'sunhat' : null) : k === 'elder' && v < 0.2 ? (fem ? 'brim' : 'flat') : null;
    l.hatCol = l.hat === 'sunhat' || l.hat === 'brim' || k === 'tourist' ? '#fff4b8' : l.hat === 'flat' ? l.pants : l.prop;
    free = !l.hat || l.hat === 'neck';
    l.acc = fem && free ? ACC[under(h(21), ACC_CUT)] : null;
    l.hv = h(24) < 0.34;                                     // a cowlick, or a fringe
    l.ear = fem && k !== 'kid' && h(29) < 0.35;
    l.fh = !fem && k !== 'kid' && k !== 'teen' ? FHAIR[under(h(25), k === 'elder' ? FH_OLD : FH_ANY)] : null;
    l.brow = h(30) < 0.35;
    l.gfx = (GFX[wear] || GFX.none)[under(h(26), GFX_CUT)] || null;
    l.gcol = lum(shirt) > 0.6 ? pick(GCOL, h(35)) : '#ffffff';
    l.bag = k === 'kid' ? 'backpack' : k === 'teen' ? (b < 0.3 ? 'backpack' : b < 0.55 ? 'cross' : null) : k === 'parent' ? (b < 0.25 ? 'tote' : b < 0.45 ? 'cross' : b < 0.58 ? 'shop' : null)
      : k === 'elder' ? (b < 0.6 ? 'cane' : b < 0.8 ? (fem ? 'tote' : 'cross') : null) : k === 'office' ? (b < 0.55 ? 'case' : b < 0.8 ? 'phone' : 'cross') : k === 'skater' && b < 0.4 ? 'backpack' : null;
    l.gad = k === 'office' ? (l.bag === 'phone' ? 'phone' : 'watch') : k === 'teen' && h(32) < 0.45 ? 'phone' : null;
    l.band = k === 'jogger' && b < 0.4;                      // a phone armband
    l.fanny = k === 'tourist' && h(31) < 0.4;
    l.sock = [ '#ffffff', l.prop, null ][under(h(27), SOCK_CUT)];
    v = h(28);
    l.neck = k === 'vip' ? (v < 0.5 ? 'bow' : null) : k === 'office' || k === 'kid' || k === 'jogger' || k === 'skater' ? null : v < 0.13 ? 'scarf' : fem && v < 0.26 ? 'beads' : null;
    l.shades = !l.glasses && h(34) < (k === 'tourist' ? 0.35 : k === 'teen' || k === 'skater' || k === 'parent' ? 0.08 : 0);
    l.gv = h(33) < 0.6 ? 0 : 1;                              // round or square frames
    looks.set(c.id, l);
    return l;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function box(ctx, x, y, w, h, r, fill) { rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); }
  function ink(ctx, fill, lw) { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); }
  /** a limb: ink underlay then colour, so it reads as outlined */
  function limb(ctx, x1, y1, x2, y2, w, col) {
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.strokeStyle = INK; ctx.lineWidth = w + 5; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  }
  /** a limb in two parts (thigh and shin, upper arm and forearm) through its knee or elbow */
  function chain(ctx, x1, y1, x2, y2, x3, y3, w, col) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
    ctx.strokeStyle = INK; ctx.lineWidth = w + 5; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  }
  var IK = { x: 0, y: 0 };
  /** where the knee or elbow is for a limb from (x1, y1) to (x2, y2) with parts L1 and L2 long; dir 1 bends it forward, -1 back */
  function bend(x1, y1, x2, y2, L1, L2, dir) {
    var dx = x2 - x1, dy = y2 - y1, d = Math.sqrt(dx * dx + dy * dy) || 0.001, m = Math.min(d, L1 + L2 - 0.01);
    var a = (L1 * L1 - L2 * L2 + m * m) / (2 * m), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    IK.x = x1 + dx / d * a + dir * hh * dy / d; IK.y = y1 + dy / d * a - dir * hh * dx / d;
  }
  function star(ctx, x, y, r, fill) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  }
  function oval(ctx, x, y, rx, ry, rot) { ctx.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); }
  function arcAt(ctx, x, y, rad, a0, a1) { ctx.moveTo(x + rad * Math.cos(a0), y + rad * Math.sin(a0)); ctx.arc(x, y, rad, a0, a1); }
  function dot(ctx, x, y, rad, fill, lw) { ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); } }
  function heartPath(ctx, x, y, r) {
    ctx.beginPath(); ctx.moveTo(x, y + r * 0.95);
    ctx.bezierCurveTo(x - r * 1.55, y - r * 0.05, x - r * 0.9, y - r * 1.3, x, y - r * 0.42);
    ctx.bezierCurveTo(x + r * 0.9, y - r * 1.3, x + r * 1.55, y - r * 0.05, x, y + r * 0.95);
    ctx.closePath();
  }

  /* Hair, in head units (origin at the head's centre, r its radius, facing +x). hairBack() draws the style's
     silhouette behind the head; the head then covers its inside, and hairFront() fills the scalp over the head's
     outline and inks only the hairline. So every cut shows volume round the head, and hats sit on top of it.
     hairTails() draws the parts that swing (ponytail, pigtails, braids) on their own, so they can follow a beat late. */
  var NC = 0.455 * Math.PI;                                // long hair covers the head's back right down to the neck
  function napeAt(t) { return t === 'long' || t === 'bob' ? NC : 0.86 * Math.PI; }
  function tail(ctx, px, py, len, rx, a) { oval(ctx, px - Math.sin(a) * len, py + Math.cos(a) * len, rx, len * 1.08, a); }   // hangs from (px, py), a = lean back
  function hairTails(ctx, r, st, col, sw, prop) {
    var i, q;
    ctx.beginPath();
    if (st === 'pony') tail(ctx, -0.95 * r, -0.38 * r, 0.62 * r, 0.3 * r, 0.5 + sw * 0.3);
    else if (st === 'pigtails') { tail(ctx, -0.86 * r, 0.36 * r, 0.42 * r, 0.24 * r, 0.35 + sw * 0.26); tail(ctx, -0.93 * r, -0.42 * r, 0.42 * r, 0.24 * r, 1.1 + sw * 0.26); }
    else if (st === 'braids') for (i = 0; i < 4; i++) { q = (0.25 - i * 0.02) * r; oval(ctx, (-0.98 - i * 0.04 - sw * i * 0.08) * r, (0.36 + i * 0.37) * r, q, q, 0); }
    else return;
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
    if (st === 'braids') dot(ctx, (-1.1 - sw * 0.26) * r, 1.66 * r, 0.11 * r, prop, 2);
  }
  function hairBack(ctx, r, st, col, hv) {
    var t = hv && FRINGE[st] ? 'fringe' : HL[st] || 'crop', R = r + 3.5, i, a, q;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, napeAt(t), TAU + Math.asin(FRONT[t])); ctx.closePath();
    // every extra shape winds clockwise like the arcs, so the nonzero fill unites them into one silhouette
    switch (st) {
      case 'crop': if (hv) oval(ctx, -0.34 * r, -1.02 * r, 0.26 * r, 0.16 * r, -0.7); break;                // a cowlick
      case 'side': oval(ctx, 0.25 * r, -0.86 * r, 0.62 * r, 0.3 * r, -0.25); if (hv) oval(ctx, -0.5 * r, -0.98 * r, 0.24 * r, 0.15 * r, -0.8); break;
      case 'quiff': oval(ctx, 0.42 * r, -1.02 * r, 0.55 * r, 0.36 * r, -0.45); break;
      case 'spiky':
        ctx.moveTo(0, 0);
        for (i = 0; i <= 8; i++) { a = Math.PI * (0.95 + i * 0.11); q = i % 2 ? 1.42 * r : R - 1; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
        ctx.closePath(); break;
      case 'curly': for (i = 0; i < 7; i++) { a = Math.PI * (0.88 + i * 0.16); oval(ctx, Math.cos(a) * 0.98 * r, Math.sin(a) * 0.98 * r, 0.3 * r, 0.3 * r, 0); } break;
      case 'afro':
        oval(ctx, -0.1 * r, -0.3 * r, r, r, 0);
        for (i = 0; i < 9; i++) { a = Math.PI * (0.7 + i * 0.15); oval(ctx, -0.1 * r + Math.cos(a) * r, -0.3 * r + Math.sin(a) * r, 0.32 * r, 0.32 * r, 0); }
        break;
      case 'bun': oval(ctx, -0.45 * r, -1.1 * r, 0.36 * r, 0.36 * r, 0); break;
      case 'buns': oval(ctx, -0.62 * r, -0.92 * r, 0.32 * r, 0.32 * r, 0); oval(ctx, 0.3 * r, -1.1 * r, 0.32 * r, 0.32 * r, 0); break;
      case 'long':
        ctx.moveTo(-r, -0.3 * r); ctx.lineTo(0.28 * r, 0.3 * r); ctx.lineTo(0.22 * r, 1.55 * r);
        ctx.quadraticCurveTo(-0.4 * r, 1.95 * r, -r, 1.6 * r); ctx.quadraticCurveTo(-1.2 * r, 0.6 * r, -r, -0.3 * r); break;
      case 'bob':
        ctx.moveTo(-r, -0.3 * r); ctx.lineTo(0.3 * r, 0.2 * r); ctx.lineTo(0.3 * r, r); ctx.lineTo(-1.06 * r, r);
        ctx.quadraticCurveTo(-1.2 * r, 0.3 * r, -r, -0.3 * r); break;
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
  }
  function hairline(ctx, r, t) {                            // from the front of the face's edge round to the nape
    var f = FRONT[t];
    ctx.moveTo(Math.sqrt(1 - f * f) * r, f * r);
    if (t === 'high') ctx.quadraticCurveTo(0.4 * r, -0.62 * r, 0.12 * r, -0.4 * r);
    else if (t === 'swoop' || t === 'long') ctx.quadraticCurveTo(0.5 * r, -0.3 * r, 0.1 * r, -0.62 * r);   // side part: the fringe sweeps down to the front
    else if (t === 'fringe' || t === 'bob') { ctx.quadraticCurveTo(0.8 * r, -0.18 * r, 0.6 * r, -0.32 * r); ctx.quadraticCurveTo(0.42 * r, -0.2 * r, 0.16 * r, -0.36 * r); }
    else ctx.quadraticCurveTo(0.5 * r, -0.62 * r, 0.12 * r, -0.42 * r);
    if (t === 'long' || t === 'bob') { ctx.quadraticCurveTo(0.02 * r, 0, 0.16 * r, 0.6 * r); ctx.lineTo(Math.cos(NC) * r, Math.sin(NC) * r); }   // falls over the ear
    else { ctx.quadraticCurveTo(-0.04 * r, -0.12 * r, 0.02 * r, 0.16 * r); ctx.quadraticCurveTo(-0.5 * r, 0.5 * r, C86 * r, S86 * r); }
  }
  function hairFront(ctx, r, st, col, prop, lit, hv) {
    var t = hv && FRINGE[st] ? 'fringe' : HL[st] || 'crop';
    ctx.beginPath(); hairline(ctx, r, t); ctx.arc(0, 0, r + 2, napeAt(t), TAU + Math.asin(FRONT[t])); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, (lit > 0 ? 0.9 : 0.8) * Math.PI, (lit > 0 ? 1.16 : 0.94) * Math.PI); ctx.strokeStyle = ART.shade(col, 0.3); ctx.lineWidth = 0.2 * r; ctx.stroke();   // one soft shade, away from the sun
    ctx.beginPath(); hairline(ctx, r, t); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, (lit > 0 ? 1.56 : 1.18) * Math.PI, (lit > 0 ? 1.74 : 1.36) * Math.PI); ctx.strokeStyle = ART.tint(col, 0.42); ctx.lineWidth = 2.6; ctx.stroke();   // shine, on the sun's side
    if (st === 'pony') dot(ctx, -0.93 * r, -0.4 * r, 0.13 * r, prop, 2);
    else if (st === 'pigtails') { dot(ctx, -0.86 * r, 0.36 * r, 0.14 * r, prop, 2); dot(ctx, -0.93 * r, -0.42 * r, 0.14 * r, prop, 2); }
  }
  var FRK = [0.02, 0.3, 0.13, 0.35, 0.04, 0.43, 0.76, 0.3, 0.86, 0.35];   // freckles, head units
  function eyeShape(ctx, x, y, e, type, big) {
    if (type === 1) oval(ctx, x, y, 0.8 * e * big, 1.26 * e * big, 0);
    else arcAt(ctx, x, y, (type === 2 ? 1.16 : 1.04) * e * big, 0, TAU);
  }
  /* The face, in head units. ex: 'flat' | 'smile' | 'beam' | 'sad' | 'angry' and the reactions 'sip' | 'sour' | 'sweet' | 'warm' | 'meh' | 'love' | 'star'. */
  function features(ctx, r, l, ex) {
    var e = 0.14 * r + 0.5, ey = 0.04 * r, x1 = 0.2 * r, x2 = 0.66 * r, mx = 0.45 * r, my = 0.56 * r, i, q;
    var joy = ex === 'beam' || ex === 'love' || ex === 'star', happy = joy || ex === 'smile' || ex === 'sip', sad = ex === 'sad' || ex === 'warm', mad = ex === 'angry' || ex === 'sour';
    var by = -0.26 * r - (happy ? 0.05 * r : 0), big = ex === 'sweet' ? 1.25 : 1, hc = l.hair;
    ctx.strokeStyle = INK;
    if (!EARLESS[l.style]) {
      ctx.beginPath(); oval(ctx, -0.12 * r, 0.16 * r, 0.15 * r, 0.21 * r, 0); ctx.fillStyle = l.skin; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(-0.1 * r, 0.17 * r, 0.07 * r, 0.6 * Math.PI, 1.5 * Math.PI); ctx.lineWidth = 1.5; ctx.stroke();
      if (l.ear) dot(ctx, -0.13 * r, 0.42 * r, 0.07 * r + 0.8, '#ffd83d', 1.5);
    }
    if (l.blush || ex === 'sour' || ex === 'love') { ctx.beginPath(); oval(ctx, 0.1 * r, 0.42 * r, 0.15 * r, 0.09 * r, 0); oval(ctx, 0.84 * r, 0.4 * r, 0.1 * r, 0.08 * r, 0); ctx.fillStyle = BLUSH; ctx.fill(); }
    if (l.freckles) { ctx.beginPath(); for (i = 0; i < FRK.length; i += 2) arcAt(ctx, FRK[i] * r, FRK[i + 1] * r, 0.035 * r + 0.3, 0, TAU); ctx.fillStyle = FRECK; ctx.fill(); }
    if (l.fh === 'beard') {                                 // along the jaw, under the mouth
      ctx.beginPath(); ctx.arc(0, 0, r - 1.5, -0.03 * Math.PI, 0.6 * Math.PI); ctx.quadraticCurveTo(0.2 * r, 0.56 * r, 0.3 * r, 0.3 * r); ctx.quadraticCurveTo(0.7 * r, 0.52 * r, r - 1.5, -0.09 * r);
      ctx.fillStyle = hc; ctx.fill(); ctx.lineWidth = 1.8; ctx.stroke();
    }
    ctx.fillStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath();
    if (ex === 'beam') { arcAt(ctx, x1, ey + 0.5 * e, 1.1 * e, 1.15 * Math.PI, 1.85 * Math.PI); arcAt(ctx, x2, ey + 0.5 * e, 1.1 * e, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); }   // beaming
    else if (ex === 'sip') { arcAt(ctx, x1, ey - 0.4 * e, 1.05 * e, 0.15 * Math.PI, 0.85 * Math.PI); arcAt(ctx, x2, ey - 0.4 * e, 1.05 * e, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }   // eyes shut, content
    else if (ex === 'sour') {                               // screwed up tight
      ctx.moveTo(x1 - 0.9 * e, ey - 0.8 * e); ctx.lineTo(x1 + 0.7 * e, ey); ctx.lineTo(x1 - 0.9 * e, ey + 0.8 * e);
      ctx.moveTo(x2 + 0.9 * e, ey - 0.8 * e); ctx.lineTo(x2 - 0.7 * e, ey); ctx.lineTo(x2 + 0.9 * e, ey + 0.8 * e); ctx.stroke();
    } else if (ex === 'love') { heartPath(ctx, x1, ey, 1.5 * e); ink(ctx, '#ff5d8f', 1.8); heartPath(ctx, x2, ey, 1.35 * e); ink(ctx, '#ff5d8f', 1.8); }
    else if (ex === 'star') { star(ctx, x1, ey, 1.9 * e, '#ffd83d'); star(ctx, x2, ey, 1.7 * e, '#ffd83d'); }
    else {
      eyeShape(ctx, x1, ey, e, l.eye, big); eyeShape(ctx, x2, ey, e * 0.94, l.eye, big); ctx.fill();
      ctx.beginPath(); q = 0.36 * e * big; arcAt(ctx, x1 - 0.32 * e, ey - 0.42 * e, q, 0, TAU); arcAt(ctx, x2 - 0.32 * e, ey - 0.42 * e, q, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();   // a glint
      if (l.eye === 3) { ctx.beginPath(); ctx.moveTo(x1 + 0.6 * e, ey - 0.75 * e); ctx.lineTo(x1 + 1.5 * e, ey - 1.3 * e); ctx.moveTo(x2 + 0.6 * e, ey - 0.75 * e); ctx.lineTo(x2 + 1.5 * e, ey - 1.3 * e); ctx.lineWidth = 1.6; ctx.stroke(); }
      if (ex === 'meh' || ex === 'warm' || ex === 'angry') {   // heavy lids
        q = ex === 'angry' ? 0.5 : 0.1;
        ctx.fillStyle = l.skin; ctx.fillRect(x1 - 1.4 * e, ey - 1.5 * e, 2.8 * e, (1.5 - q) * e); ctx.fillRect(x2 - 1.4 * e, ey - 1.5 * e, 2.8 * e, (1.5 - q) * e);
        ctx.beginPath(); ctx.moveTo(x1 - 1.2 * e, ey - q * e); ctx.lineTo(x1 + 1.2 * e, ey - q * e); ctx.moveTo(x2 - 1.1 * e, ey - q * e); ctx.lineTo(x2 + 1.1 * e, ey - q * e); ctx.lineWidth = 1.8; ctx.stroke();
      }
    }
    ctx.beginPath();                                        // brows: raised when happy, worried (inner ends up) when sad, pulled down when cross
    if (mad) { ctx.moveTo(x1 - 0.15 * r, by - 0.1 * r); ctx.lineTo(x1 + 0.14 * r, by + 0.05 * r); ctx.moveTo(x2 - 0.12 * r, by + 0.05 * r); ctx.lineTo(x2 + 0.13 * r, by - 0.1 * r); }
    else if (ex === 'meh') { ctx.moveTo(x1 - 0.13 * r, by + 0.03 * r); ctx.lineTo(x1 + 0.12 * r, by + 0.03 * r); ctx.moveTo(x2 - 0.11 * r, by - 0.07 * r); ctx.quadraticCurveTo(x2, by - 0.16 * r, x2 + 0.13 * r, by - 0.08 * r); }
    else {
      q = happy ? 0.07 * r : 0.025 * r; i = sad ? 0.09 * r : 0;
      ctx.moveTo(x1 - 0.13 * r, by + i * 0.33); ctx.quadraticCurveTo(x1, by - q - i * 0.5, x1 + 0.12 * r, by - i);
      ctx.moveTo(x2 - 0.11 * r, by - i); ctx.quadraticCurveTo(x2, by - q - i * 0.5, x2 + 0.13 * r, by + i * 0.33);
    }
    ctx.strokeStyle = l.fh || l.brow ? ART.shade(hc, 0.5) : INK; ctx.lineWidth = l.brow ? 3 : 2.2; ctx.stroke(); ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(0.46 * r, 0.13 * r); ctx.quadraticCurveTo(0.6 * r, 0.3 * r, 0.42 * r, 0.31 * r); ctx.lineWidth = 1.9; ctx.stroke();   // nose
    ctx.beginPath();
    if (joy) {
      ctx.moveTo(mx - 0.22 * r, my - 0.08 * r); ctx.quadraticCurveTo(mx, my + 0.36 * r, mx + 0.24 * r, my - 0.1 * r); ctx.closePath();
      ctx.fillStyle = INK; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); oval(ctx, mx + 0.02 * r, my + 0.07 * r, 0.09 * r, 0.045 * r, 0); ctx.fillStyle = '#ff6b81'; ctx.fill();
    } else if (ex === 'sip') dot(ctx, mx + 0.16 * r, my, 0.07 * r, INK, 0);
    else if (ex === 'sweet' || ex === 'warm') {             // mouth open, tongue out
      oval(ctx, mx, my + 0.02 * r, 0.13 * r, 0.1 * r, 0); ctx.fillStyle = INK; ctx.fill();
      rr(ctx, mx - 0.03 * r, my + 0.02 * r, 0.16 * r, 0.22 * r, 0.07 * r); ink(ctx, '#ff6b81', 1.6);
    } else {
      if (ex === 'smile') arcAt(ctx, mx, my - 0.18 * r, 0.22 * r, 0.2 * Math.PI, 0.8 * Math.PI);
      else if (ex === 'sad') arcAt(ctx, mx, my + 0.2 * r, 0.2 * r, 1.2 * Math.PI, 1.8 * Math.PI);
      else if (ex === 'angry') arcAt(ctx, mx, my + 0.24 * r, 0.24 * r, 1.18 * Math.PI, 1.82 * Math.PI);
      else if (ex === 'sour') { ctx.moveTo(mx - 0.18 * r, my); ctx.lineTo(mx - 0.09 * r, my - 0.07 * r); ctx.lineTo(mx, my + 0.04 * r); ctx.lineTo(mx + 0.09 * r, my - 0.07 * r); ctx.lineTo(mx + 0.18 * r, my); }
      else if (ex === 'meh') { ctx.moveTo(mx - 0.14 * r, my + 0.04 * r); ctx.lineTo(mx + 0.14 * r, my - 0.04 * r); }
      else arcAt(ctx, mx, my - 0.5 * r, 0.52 * r, 0.42 * Math.PI, 0.58 * Math.PI);           // at rest: the hint of a smile
      ctx.lineWidth = ex === 'angry' ? 2.6 : 2.2; ctx.stroke();
    }
    if (l.fh === 'mo') { ctx.beginPath(); ctx.moveTo(mx - 0.2 * r, my - 0.1 * r); ctx.quadraticCurveTo(mx + 0.02 * r, my - 0.3 * r, mx + 0.26 * r, my - 0.12 * r); ctx.lineWidth = 0.13 * r + 3; ctx.stroke(); ctx.strokeStyle = hc; ctx.lineWidth = 0.13 * r; ctx.stroke(); }
    if (l.glasses || l.shades) {
      q = 0.26 * r; ctx.beginPath();
      if (l.shades) { ctx.rect(x1 - q, ey - q * 0.62, 2 * q, 1.3 * q); ctx.rect(x2 - q * 0.9, ey - q * 0.62, 1.8 * q, 1.3 * q); }
      else if (l.gv) { ctx.rect(x1 - q, ey - q * 0.8, 2 * q, 1.6 * q); ctx.rect(x2 - q * 0.9, ey - q * 0.8, 1.8 * q, 1.6 * q); } else { arcAt(ctx, x1, ey, q, 0, TAU); arcAt(ctx, x2, ey, q * 0.92, 0, TAU); }
      ctx.fillStyle = l.shades ? '#231d4a' : 'rgba(255,255,255,.5)'; ctx.fill();
      ctx.moveTo(x1 + q, ey); ctx.lineTo(x2 - q * 0.9, ey); ctx.moveTo(x1 - q, ey); ctx.lineTo(-0.04 * r, ey - 0.04 * r);
      ctx.lineJoin = 'round'; ctx.strokeStyle = l.shades ? INK : l.glasses; ctx.lineWidth = 1.8; ctx.stroke();
      if (l.shades) { ctx.beginPath(); ctx.moveTo(x1 - 0.4 * q, ey - 0.4 * q); ctx.lineTo(x1 + 0.1 * q, ey + 0.3 * q); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.6; ctx.stroke(); }
    }
  }
  function lemonAt(ctx, x, y, s) {                          // a tiny Squeezy-yellow lemon with a leaf
    ctx.beginPath(); oval(ctx, x, y, s, s * 0.72, -0.35); ctx.fillStyle = '#ffd83d'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); oval(ctx, x + s * 0.45, y - s * 0.8, s * 0.42, s * 0.22, -0.6); ctx.fillStyle = '#35c977'; ctx.fill(); ctx.stroke();
  }
  // headgear, in head units; ht = the top of the hair, so every hat sits on the hair rather than on a bald scalp
  function capOn(ctx, r, ht, col, lemon, back) {
    var cy = -0.5 * r, ry = cy - ht + 2, f = back ? -1 : 1;
    ctx.beginPath(); ctx.moveTo(-r - 5.5, cy); ctx.ellipse(0, cy, r + 5.5, ry, 0, Math.PI, TAU); ctx.closePath(); ink(ctx, col, 3);
    ctx.beginPath(); ctx.ellipse(0, cy, (r + 5.5) * 0.72, ry * 0.7, 0, 1.14 * Math.PI, 1.38 * Math.PI); ctx.strokeStyle = ART.tint(col, 0.45); ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f * 0.45 * r, cy); ctx.quadraticCurveTo(f * 1.3 * r, cy - 0.1 * r, f * 1.62 * r, cy + 0.14 * r);
    ctx.quadraticCurveTo(f * 1.1 * r, cy + 0.24 * r, f * 0.45 * r, cy + 0.13 * r); ctx.closePath(); ink(ctx, ART.shade(col, 0.16), 3);   // brim
    if (lemon) lemonAt(ctx, 0.42 * r, cy - ry * 0.45, 0.2 * r);
    else dot(ctx, 0, cy - ry, 0.1 * r + 1, col, 2);
  }
  function sunHat(ctx, r, ht, col, band, small) {
    var by = -0.6 * r, top = ht - (small ? 7 : 12), w = small ? 1.36 * r : 1.6 * r;
    rr(ctx, -0.98 * r, top, 1.96 * r, by - top + 2, 0.45 * r); ink(ctx, col, 3);
    rr(ctx, -0.98 * r, by - 0.3 * r, 1.96 * r, 0.22 * r, 0.05 * r); ink(ctx, band, 2);
    ctx.beginPath(); oval(ctx, 0.12 * r, by, w, 0.3 * r, 0); ink(ctx, col, 3);
    ctx.beginPath(); ctx.ellipse(0.12 * r, by, w * 0.8, 0.16 * r, 0, 0.1 * Math.PI, 0.9 * Math.PI); ctx.strokeStyle = ART.shade(col, 0.22); ctx.lineWidth = 2; ctx.stroke();   // the brim's underside
    if (small) { dot(ctx, -0.5 * r, by - 0.2 * r, 0.17 * r, '#ff5d8f', 2); dot(ctx, -0.5 * r, by - 0.2 * r, 0.06 * r, '#ffd83d', 0); }
  }
  function bucketHat(ctx, r, ht, col, band) {
    var by = -0.56 * r, ry = by - ht + 3;
    ctx.beginPath(); ctx.moveTo(-0.94 * r, by); ctx.ellipse(0, by, 0.94 * r, ry, 0, Math.PI, TAU); ctx.closePath(); ink(ctx, col, 3);
    ctx.beginPath(); ctx.ellipse(0, by, 0.66 * r, ry * 0.68, 0, 1.14 * Math.PI, 1.38 * Math.PI); ctx.strokeStyle = ART.tint(col, 0.45); ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.96 * r, by - 0.02 * r); ctx.lineTo(0.96 * r, by - 0.02 * r); ctx.lineTo(1.4 * r, by + 0.26 * r); ctx.lineTo(-1.4 * r, by + 0.26 * r); ctx.closePath(); ink(ctx, ART.shade(col, 0.12), 3);
    ctx.beginPath(); ctx.moveTo(-0.86 * r, by - 0.1 * r); ctx.lineTo(0.86 * r, by - 0.1 * r); ctx.strokeStyle = band; ctx.lineWidth = 0.12 * r; ctx.stroke();
  }
  function visor(ctx, r, col) {
    ctx.beginPath(); ctx.ellipse(0, -0.64 * r, r + 2.5, 0.2 * r, 0, 0, Math.PI);
    ctx.strokeStyle = INK; ctx.lineWidth = 7.5; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.42 * r, -0.5 * r); ctx.quadraticCurveTo(1.3 * r, -0.56 * r, 1.66 * r, -0.28 * r); ctx.quadraticCurveTo(1.1 * r, -0.2 * r, 0.44 * r, -0.36 * r); ctx.closePath(); ink(ctx, col, 3);
  }
  function fedora(ctx, r, ht) {
    var by = -0.62 * r, top = ht - 7;
    ctx.beginPath(); ctx.moveTo(-0.92 * r, by); ctx.lineTo(-0.8 * r, top + 3); ctx.quadraticCurveTo(-0.4 * r, top - 2, 0.02 * r, top + 4);
    ctx.quadraticCurveTo(0.4 * r, top - 2, 0.8 * r, top + 3); ctx.lineTo(0.92 * r, by); ctx.closePath(); ink(ctx, '#7a5cff', 3);
    rr(ctx, -0.9 * r, by - 0.26 * r, 1.8 * r, 0.2 * r, 0.04 * r); ink(ctx, '#ffd83d', 2);
    ctx.beginPath(); oval(ctx, 0.06 * r, by, 1.4 * r, 0.26 * r, -0.06); ink(ctx, '#7a5cff', 3);
    ctx.beginPath(); ctx.ellipse(0.06 * r, by, 1.1 * r, 0.13 * r, -0.06, 0.1 * Math.PI, 0.9 * Math.PI); ctx.strokeStyle = '#5a3fd9'; ctx.lineWidth = 2; ctx.stroke();
  }
  function beanie(ctx, r, ht, col) {
    var cy = -0.34 * r, ry = cy - ht + 4, i;
    ctx.beginPath(); ctx.moveTo(-r - 3.5, cy); ctx.ellipse(0, cy, r + 3.5, ry, 0, Math.PI, TAU); ctx.closePath(); ink(ctx, col, 3);
    rr(ctx, -r - 4.5, cy - 0.2 * r, 2 * r + 9, 0.3 * r, 0.12 * r); ink(ctx, ART.tint(col, 0.3), 2.5);
    ctx.beginPath(); for (i = -2; i <= 2; i++) { ctx.moveTo(i * 0.38 * r, cy - 0.14 * r); ctx.lineTo(i * 0.38 * r, cy + 0.04 * r); } ctx.strokeStyle = ART.shade(col, 0.2); ctx.lineWidth = 1.6; ctx.stroke();
    dot(ctx, -0.05 * r, cy - ry - 0.08 * r, 0.2 * r, ART.tint(col, 0.5), 2.5);
  }
  function helmet(ctx, r, col) {
    var cy = -0.24 * r, R = r + 4.5;
    ctx.beginPath(); ctx.moveTo(-R, cy); ctx.ellipse(0, cy, R, r + 2, 0, Math.PI, TAU); ctx.quadraticCurveTo(0.2 * r, cy - 0.16 * r, -R, cy); ctx.closePath(); ink(ctx, col, 3);
    ctx.beginPath(); ctx.ellipse(0, cy, R * 0.7, (r + 2) * 0.68, 0, 1.12 * Math.PI, 1.36 * Math.PI); ctx.strokeStyle = ART.tint(col, 0.5); ctx.lineWidth = 2.6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.1 * r, cy - 0.95 * r); ctx.lineTo(0.3 * r, cy - 0.62 * r); ctx.moveTo(0.25 * r, cy - 1.0 * r); ctx.lineTo(0.62 * r, cy - 0.66 * r); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();   // vents
    ctx.beginPath(); ctx.moveTo(0.02 * r, cy); ctx.lineTo(0.3 * r, 0.86 * r); ctx.lineWidth = 1.6; ctx.stroke();                                                                         // chin strap
  }
  function flatCap(ctx, r, ht, col) {
    var y = -0.5 * r, top = ht - 4;
    ctx.beginPath(); ctx.moveTo(-r - 3.5, y); ctx.quadraticCurveTo(-r - 2, top, 0.1 * r, top + 1); ctx.quadraticCurveTo(r + 2, top + 2, r + 5, y + 0.02 * r);
    ctx.lineTo(1.52 * r, y + 0.16 * r); ctx.quadraticCurveTo(0.9 * r, y + 0.2 * r, 0.3 * r, y + 0.04 * r); ctx.closePath(); ink(ctx, col, 3);
    ctx.beginPath(); ctx.moveTo(-0.6 * r, y - 0.3 * r); ctx.quadraticCurveTo(0, y - 0.52 * r, 0.7 * r, y - 0.26 * r); ctx.strokeStyle = ART.tint(col, 0.3); ctx.lineWidth = 2; ctx.stroke();
    dot(ctx, 0, top + 0.5, 0.08 * r + 0.8, col, 2);
  }
  /* The head and all that is fixed to it, around its centre: hair, face, hat. lit = where the sun is in the figure's own space
     (-1 behind them, 1 in front), so a mirrored walker is still lit from the left of the screen. */
  var COVER = { cap: 1, capBack: 1, bucket: 1, beanie: 1, helmet: 1, flat: 1, sunhat: 1, brim: 1, fedora: 1 };
  function headArt(ctx, l, k, ex, lit) {
    var r = geo(l, k).r, st = l.style || 'side', prop = l.prop || '#7a5cff', hat = l.cap ? 'cap' : l.hat, hc = l.cap || l.hatCol || prop;
    var ht = -(r * (1 + (LIFT[st] || 0)) + 3.5), sk = l.skin;
    hairBack(ctx, r, st, l.hair, l.hv);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = sk; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.9 - 1.5, (lit > 0 ? 0.52 : 0.02) * Math.PI, (lit > 0 ? 0.92 : 0.5) * Math.PI); ctx.strokeStyle = ART.shade(sk, 0.2); ctx.lineWidth = 0.17 * r; ctx.stroke();   // one soft shade along the jaw
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    hairFront(ctx, r, st, l.hair, prop, lit, l.hv);
    if (COVER[hat]) {                                       // a fringe shows under every hat, so nobody looks bald beneath one
      ctx.beginPath(); ctx.moveTo(0.9 * r, -0.4 * r); ctx.quadraticCurveTo(0.72 * r, -0.16 * r, 0.5 * r, -0.3 * r); ctx.quadraticCurveTo(0.3 * r, -0.14 * r, 0.06 * r, -0.3 * r);
      ctx.lineTo(0.02 * r, -0.66 * r); ctx.lineTo(0.74 * r, -0.66 * r); ctx.closePath(); ink(ctx, l.hair, 2.2);
    }
    features(ctx, r, l, ex);
    switch (hat) {
      case 'cap': capOn(ctx, r, ht, hc, !!l.cap, false); break;
      case 'capBack': capOn(ctx, r, ht, hc, false, true); break;
      case 'bucket': bucketHat(ctx, r, ht, hc, prop); break;
      case 'sunhat': sunHat(ctx, r, ht, hc, prop, false); break;
      case 'brim': sunHat(ctx, r, ht, hc, prop, true); break;
      case 'visor': visor(ctx, r, k === 'tourist' ? prop : hc); break;
      case 'fedora': fedora(ctx, r, ht); break;
      case 'beanie': beanie(ctx, r, ht, hc); break;
      case 'helmet': helmet(ctx, r, hc); break;
      case 'flat': flatCap(ctx, r, ht, hc); break;
      case 'phones':                                        // headphones: band over the hair, cup on the ear
        ctx.beginPath(); ctx.ellipse(0.3 * r, 0.1 * r, 0.52 * r, 0.1 * r - ht + 2, 0, Math.PI, 1.62 * Math.PI);
        ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = prop; ctx.lineWidth = 2.5; ctx.stroke();
        box(ctx, -0.33 * r, -0.12 * r, 0.42 * r, 0.56 * r, 0.18 * r, prop);
        break;
      case 'band':                                          // sweatband round the forehead
        ctx.beginPath(); ctx.ellipse(0, -0.64 * r, r + 2.5, 0.2 * r, 0, 0, Math.PI);
        ctx.strokeStyle = INK; ctx.lineWidth = 7.5; ctx.stroke(); ctx.strokeStyle = prop; ctx.lineWidth = 4; ctx.stroke();
        break;
    }
    if (l.acc === 'bow') {
      ctx.beginPath(); ctx.moveTo(-0.5 * r, ht + 0.16 * r); ctx.lineTo(-0.95 * r, ht - 0.12 * r); ctx.lineTo(-0.9 * r, ht + 0.42 * r); ctx.closePath();
      ctx.moveTo(-0.5 * r, ht + 0.16 * r); ctx.lineTo(-0.08 * r, ht - 0.14 * r); ctx.lineTo(-0.1 * r, ht + 0.4 * r); ctx.closePath(); ink(ctx, prop, 2.4);
      dot(ctx, -0.5 * r, ht + 0.16 * r, 0.1 * r + 0.6, ART.tint(prop, 0.4), 2);
    } else if (l.acc === 'flower') {
      for (var i = 0; i < 5; i++) dot(ctx, -0.72 * r + Math.cos(i * 1.257) * 0.15 * r, -0.62 * r + Math.sin(i * 1.257) * 0.15 * r, 0.1 * r + 0.5, '#ffffff', 1.6);
      dot(ctx, -0.72 * r, -0.62 * r, 0.09 * r + 0.4, '#ffd83d', 1.4);
    } else if (l.acc === 'hband') {
      ctx.beginPath(); ctx.arc(0, 0, r + 2.4, 1.16 * Math.PI, 1.7 * Math.PI); ctx.strokeStyle = INK; ctx.lineWidth = 6.6; ctx.stroke(); ctx.strokeStyle = prop; ctx.lineWidth = 3.4; ctx.stroke();
    } else if (l.acc === 'clip') limb(ctx, -0.02 * r, -0.7 * r, 0.24 * r, -0.6 * r, 2.6, prop);
  }
  /* The rig's proportions for a look and kind, into GEO (H = the figure's height; y is up-negative from the feet). */
  var GEO = { H: 0, r: 0, sh: 0, hip: 0, hy: 0, tw: 0, bw: 0, belly: 0, lw: 0, aw: 0 };
  function geo(l, k) {
    var H = W.CHAR_H * l.s, b = BUILD[l.build == null ? 1 : l.build], th = 0.62 + 0.38 * Math.min(1, l.s), g = GEO;
    g.H = H; g.r = 0.178 * H * (HEAD[k] || 1); g.sh = -0.7 * H; g.hip = -0.4 * H; g.hy = g.sh - 0.8 * g.r;
    g.tw = b[0] * H; g.bw = b[1] * H; g.belly = b[2] * H; g.lw = (8.6 + b[3]) * th; g.aw = 6.2 * th * th;      // limbs a little thinner on small people
    return g;
  }
  function torsoPath(ctx, T, B, tw, bw, bel, rad) {          // rounded shoulders; the front edge carries a round build's belly
    var m = Math.max(tw, bw);
    ctx.beginPath(); ctx.moveTo(-tw + rad, T); ctx.lineTo(tw - rad, T); ctx.quadraticCurveTo(tw, T, tw, T + rad);
    ctx.quadraticCurveTo(m + bel * 1.5, T * 0.4 + B * 0.6, bw, B - 4); ctx.quadraticCurveTo(bw, B, bw - 4, B); ctx.lineTo(-bw + 4, B); ctx.quadraticCurveTo(-bw, B, -bw, B - 4);
    ctx.quadraticCurveTo(-m - bel * 0.4, T * 0.5 + B * 0.5, -tw, T + rad); ctx.quadraticCurveTo(-tw, T, -tw + rad, T); ctx.closePath();
  }
  function skirtOf(ctx, top, bot, w0, w1, col) {
    ctx.beginPath(); ctx.moveTo(-w0, top); ctx.lineTo(w0, top); ctx.lineTo(w1, bot - 3); ctx.quadraticCurveTo(w1, bot, w1 - 3, bot);
    ctx.lineTo(-w1 + 3, bot); ctx.quadraticCurveTo(-w1, bot, -w1, bot - 3); ctx.closePath(); ink(ctx, col, 3);
    ctx.beginPath(); ctx.moveTo(w1 * 0.35, top + 5); ctx.lineTo(w1 * 0.5, bot - 4); ctx.moveTo(-w1 * 0.3, top + 6); ctx.lineTo(-w1 * 0.42, bot - 4); ctx.strokeStyle = ART.shade(col, 0.28); ctx.lineWidth = 1.8; ctx.stroke();   // folds
  }
  /* The body and what is worn on it, around the hips (0, 0): bag, hood, neck, shirt and its details, skirt, apron. Painted once per look. */
  function torsoArt(ctx, l, k, lit, hideLegs) {
    var g = geo(l, k), H = g.H, T = g.sh - g.hip, B = 0.055 * H, tw = g.tw, bw = g.bw, wear = l.wear || 'tee', legs = l.legs || 'trousers', prop = l.prop || '#7a5cff', col = l.shirt, gc = l.gcol || '#ffffff', y, i;
    if (l.bag === 'backpack') {
      rr(ctx, -tw - 0.09 * H, T + 0.03 * H, 0.14 * H, 0.26 * H, 0.045 * H); ink(ctx, prop, 3);
      rr(ctx, -tw - 0.075 * H, T + 0.16 * H, 0.07 * H, 0.09 * H, 0.02 * H); ink(ctx, ART.shade(prop, 0.2), 2);
    }
    if (wear === 'hoodie') { ctx.beginPath(); oval(ctx, -0.07 * H, T + 0.01 * H, 0.1 * H, 0.055 * H, 0); ink(ctx, ART.shade(col, 0.14), 3); }   // hood
    limb(ctx, 0.015 * H, T + 4, 0.02 * H, T - 0.07 * H, 0.07 * H, ART.shade(l.skin, 0.16));                                                     // neck, in the chin's shade
    torsoPath(ctx, T, B, tw, bw, g.belly, 0.08 * H); ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip();
    if (wear === 'stripe') { ctx.fillStyle = l.shirt2 || '#ffffff'; for (y = T + 0.07 * H; y < B; y += 0.1 * H) ctx.fillRect(-0.3 * H, y, 0.6 * H, 0.045 * H); }
    ctx.fillStyle = SHADE; ctx.fillRect(lit > 0 ? -0.4 * H : tw * 0.5, T, 0.4 * H - (lit > 0 ? tw * 0.5 : 0), B - T);                           // one soft shade, away from the sun
    ctx.restore(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    switch (wear) {
      case 'polo':
        ctx.beginPath(); ctx.moveTo(-0.03 * H, T - 1); ctx.lineTo(0.04 * H, T + 0.065 * H); ctx.lineTo(0.05 * H, T - 1); ctx.closePath();
        ctx.moveTo(0.05 * H, T - 1); ctx.lineTo(0.06 * H, T + 0.065 * H); ctx.lineTo(0.12 * H, T - 1); ctx.closePath(); ink(ctx, l.shirt2 || '#f4f6ff', 2);
        ctx.beginPath(); ctx.moveTo(0.05 * H, T + 0.07 * H); ctx.lineTo(0.05 * H, T + 0.14 * H); ctx.stroke();
        break;
      case 'jacket':
        ctx.beginPath(); ctx.moveTo(-0.01 * H, T + 1); ctx.lineTo(0.12 * H, T + 1); ctx.lineTo(0.055 * H, T + 0.21 * H); ctx.closePath(); ink(ctx, l.shirt2 || '#f4f6ff', 2.2);
        if (k === 'office') {
          ctx.beginPath(); ctx.moveTo(0.04 * H, T + 0.035 * H); ctx.lineTo(0.07 * H, T + 0.035 * H); ctx.lineTo(0.085 * H, T + 0.22 * H); ctx.lineTo(0.055 * H, T + 0.27 * H); ctx.lineTo(0.025 * H, T + 0.22 * H); ctx.closePath(); ink(ctx, prop, 2);
        } else { dot(ctx, 0.06 * H, T + 0.26 * H, 1.6, INK, 0); dot(ctx, 0.06 * H, T + 0.33 * H, 1.6, INK, 0); }
        ctx.beginPath(); ctx.moveTo(-0.01 * H, T + 1); ctx.lineTo(0.05 * H, T + 0.2 * H); ctx.moveTo(0.12 * H, T + 1); ctx.lineTo(0.065 * H, T + 0.2 * H); ctx.strokeStyle = ART.shade(col, 0.3); ctx.lineWidth = 3.4; ctx.stroke();   // lapels
        break;
      case 'hoodie':
        rr(ctx, -0.075 * H, -0.13 * H, 0.18 * H, 0.1 * H, 0.03 * H); ctx.lineWidth = 2; ctx.stroke();   // pocket
        ctx.beginPath(); ctx.moveTo(0.025 * H, T + 0.02 * H); ctx.lineTo(0.03 * H, T + 0.1 * H); ctx.moveTo(0.075 * H, T + 0.02 * H); ctx.lineTo(0.08 * H, T + 0.1 * H); ctx.lineWidth = 1.8; ctx.stroke();
        break;
      case 'overalls':
        rr(ctx, -0.095 * H, T + 0.13 * H, 0.2 * H, B - T - 0.13 * H, 0.03 * H); ink(ctx, l.pants, 2.5);
        limb(ctx, -0.08 * H, T + 1, -0.075 * H, T + 0.14 * H, 2.5, l.pants); limb(ctx, 0.09 * H, T + 1, 0.085 * H, T + 0.14 * H, 2.5, l.pants);
        dot(ctx, -0.075 * H, T + 0.15 * H, 1.8, '#ffd83d', 1.2); dot(ctx, 0.085 * H, T + 0.15 * H, 1.8, '#ffd83d', 1.2);
        break;
      default:                                              // tee, stripe, dress: a round neckline
        ctx.beginPath(); ctx.arc(0.04 * H, T - 1, 0.055 * H, 0.15 * Math.PI, 0.85 * Math.PI); ctx.lineWidth = 2; ctx.stroke();
    }
    y = T + 0.17 * H;
    switch (l.gfx) {                                        // something printed or sewn on the front
      case 'star': star(ctx, 0.035 * H, y, 0.055 * H, gc === '#ffffff' ? '#ffd83d' : gc); break;
      case 'heart': heartPath(ctx, 0.035 * H, y, 0.045 * H); ink(ctx, gc === '#ffffff' ? '#ff5d8f' : gc, 1.8); break;
      case 'lemon': lemonAt(ctx, 0.03 * H, y, 0.045 * H); break;
      case 'band': ctx.save(); torsoPath(ctx, T, B, tw, bw, g.belly, 0.08 * H); ctx.clip(); ctx.fillStyle = gc; ctx.fillRect(-0.3 * H, y - 0.03 * H, 0.6 * H, 0.055 * H); ctx.restore(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); break;
      case 'num': ctx.font = '900 ' + Math.round(0.12 * H) + 'px Figtree, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = gc; ctx.fillText(String(1 + Math.floor(lum(l.prop) * 97) % 9), 0.035 * H, y + 0.01 * H); break;
      case 'pocket': rr(ctx, 0.01 * H, y - 0.035 * H, 0.07 * H, 0.065 * H, 0.015 * H); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke(); break;
      case 'logo': dot(ctx, 0.06 * H, T + 0.13 * H, 0.028 * H, gc, 1.6); break;
    }
    if (wear === 'dress') {
      skirtOf(ctx, -6, 0.22 * H, bw, Math.max(0.2 * H, bw + 0.06 * H), col);
      if (l.gfx === 'hem') { ctx.beginPath(); ctx.moveTo(-0.17 * H, 0.17 * H); ctx.lineTo(0.17 * H, 0.17 * H); ctx.strokeStyle = gc; ctx.lineWidth = 0.025 * H; ctx.stroke(); }
      else if (l.gfx === 'dots') for (i = 0; i < 7; i++) dot(ctx, (-0.11 + (i % 4) * 0.075 + (i > 3 ? 0.035 : 0)) * H, (i > 3 ? 0.15 : 0.07) * H, 0.013 * H + 0.6, gc, 0);
    } else if (legs === 'skirt' && !hideLegs) skirtOf(ctx, -4, 0.15 * H, bw, Math.max(0.17 * H, bw + 0.045 * H), l.pants);
    if (l.apron) {                                          // the Squeezy uniform
      ctx.beginPath(); ctx.moveTo(-0.07 * H, T + 0.09 * H); ctx.lineTo(-0.01 * H, T); ctx.moveTo(0.11 * H, T + 0.09 * H); ctx.lineTo(0.07 * H, T);
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      rr(ctx, -0.085 * H, T + 0.08 * H, 0.21 * H, -T + 0.06 * H, 0.035 * H); ink(ctx, l.apron, 2.5);
      dot(ctx, 0.02 * H, T + 0.19 * H, 0.055 * H, '#ffffff', 2); lemonAt(ctx, 0.02 * H, T + 0.19 * H, 0.03 * H);
    }
    if (l.bag === 'backpack') limb(ctx, -0.06 * H, T + 1, -0.03 * H, T + 0.22 * H, 2.5, ART.shade(prop, 0.12));   // its strap
    else if (l.bag === 'cross') {
      limb(ctx, -tw * 0.55, T + 2, bw * 0.8, -0.03 * H, 2, '#6b4a3a');
      rr(ctx, bw * 0.2, -0.07 * H, 0.13 * H, 0.11 * H, 0.03 * H); ink(ctx, prop, 2.5);
      ctx.beginPath(); ctx.moveTo(bw * 0.2, -0.03 * H); ctx.lineTo(bw * 0.2 + 0.13 * H, -0.03 * H); ctx.lineWidth = 1.8; ctx.stroke();
    } else if (l.bag === 'tote') {
      ctx.beginPath(); ctx.moveTo(-tw * 0.75, T + 2); ctx.lineTo(-tw - 0.05 * H, 0.0 * H); ctx.moveTo(-tw * 0.4, T + 2); ctx.lineTo(-tw + 0.07 * H, 0.0 * H); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-tw - 0.075 * H, -0.01 * H); ctx.lineTo(-tw + 0.095 * H, -0.01 * H); ctx.lineTo(-tw + 0.08 * H, 0.15 * H); ctx.lineTo(-tw - 0.06 * H, 0.15 * H); ctx.closePath(); ink(ctx, prop, 2.8);
      ctx.beginPath(); ctx.moveTo(-tw - 0.06 * H, 0.03 * H); ctx.lineTo(-tw + 0.08 * H, 0.03 * H); ctx.strokeStyle = ART.tint(prop, 0.45); ctx.lineWidth = 2; ctx.stroke();
    }
    if (l.fanny) { limb(ctx, -bw + 2, -0.03 * H, bw - 2, -0.03 * H, 1.6, INK); rr(ctx, 0.005 * H, -0.065 * H, 0.11 * H, 0.075 * H, 0.03 * H); ink(ctx, prop, 2.4); }
    if (l.neck === 'scarf') { limb(ctx, -0.04 * H, T + 0.012 * H, 0.085 * H, T + 0.016 * H, 0.04 * H, prop); limb(ctx, 0.06 * H, T + 0.04 * H, 0.075 * H, T + 0.13 * H, 0.034 * H, prop); }
    else if (l.neck === 'beads') for (i = 0; i < 5; i++) dot(ctx, (0.04 + Math.cos(0.5 + i * 0.54) * 0.062) * H, T + (Math.sin(0.5 + i * 0.54) * 0.062) * H, 1.9, '#ffd83d', 1.2);
    else if (l.neck === 'bow') {
      ctx.beginPath(); ctx.moveTo(0.05 * H, T + 0.035 * H); ctx.lineTo(0.005 * H, T + 0.008 * H); ctx.lineTo(0.005 * H, T + 0.062 * H); ctx.closePath();
      ctx.moveTo(0.05 * H, T + 0.035 * H); ctx.lineTo(0.095 * H, T + 0.008 * H); ctx.lineTo(0.095 * H, T + 0.062 * H); ctx.closePath(); ink(ctx, prop, 2);
    }
    if (l.hat === 'neck') {                                 // headphones round the neck
      ctx.beginPath(); ctx.arc(0.02 * H, T - 0.012 * H, 0.078 * H, 0.08 * Math.PI, 0.92 * Math.PI); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = prop; ctx.lineWidth = 2.6; ctx.stroke();
      box(ctx, -0.085 * H, T - 0.03 * H, 0.05 * H, 0.07 * H, 0.02 * H, prop); box(ctx, 0.075 * H, T - 0.03 * H, 0.05 * H, 0.07 * H, 0.02 * H, prop);
    }
  }
  /* A part of a figure (head, body) painted once into its own little canvas per look, then blitted: the box is in the part's own
     units, Z the pixel density the scene needs right now. Limbs and whatever swings stay live. */
  function part(ctx, l, key, x0, y0, x1, y1, paint, k, a, b) {
    var sp = l.sp || (l.sp = {}), e = sp[key], cv, q;
    if (!e || e.z < Z) {
      cv = e ? e.cv : document.createElement('canvas');
      cv.width = Math.ceil((x1 - x0) * Z); cv.height = Math.ceil((y1 - y0) * Z);
      q = cv.getContext('2d'); q.setTransform(Z, 0, 0, Z, -x0 * Z, -y0 * Z); q.lineJoin = 'round'; q.lineCap = 'round';
      paint(q, l, k, a, b);
      e = sp[key] = { cv: cv, z: Z, x: x0, y: y0, w: cv.width / Z, h: cv.height / Z };
    }
    ctx.drawImage(e.cv, e.x, e.y, e.w, e.h);
  }
  function zOf(view) { var px = view.laneScale(1) * (view.dpr || window.devicePixelRatio || 1); return px <= 1 ? 1 : px <= 1.5 ? 1.5 : px <= 2 ? 2 : px <= 2.6 ? 2.6 : 3.2; }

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
  function legOf(ctx, l, x1, y1, L, w, legs, bare, far, sw) {  // from the hip to FT's ankle, then the shoe
    var sk = far ? ART.shade(l.skin, 0.2) : l.skin, pa = far ? ART.shade(l.pants, 0.22) : l.pants, sh = l.shoe || '#ffffff', kx, ky;
    bend(x1, y1, FT.ax, FT.ay, L, L, 1); kx = IK.x; ky = IK.y;
    if (bare || legs === 'shorts') {
      chain(ctx, x1, y1, kx, ky, FT.ax, FT.ay, w * 0.82, sk);
      if (l.sock) { ctx.beginPath(); ctx.moveTo(FT.ax + (kx - FT.ax) * 0.34, FT.ay + (ky - FT.ay) * 0.34); ctx.lineTo(FT.ax, FT.ay); ctx.strokeStyle = l.sock; ctx.lineWidth = w * 0.82; ctx.stroke(); }
      if (!bare) limb(ctx, x1, y1, x1 + (kx - x1) * 0.84, y1 + (ky - y1) * 0.84, w + 1.5, pa);
    } else chain(ctx, x1, y1, kx, ky, FT.ax, FT.ay, w, pa);
    limb(ctx, FT.hx, FT.hy, FT.tx, FT.ty, sw, far ? ART.shade(sh, 0.16) : sh);
  }
  var HAND = { x: 0, y: 0 };
  /** one arm from the shoulder: swinging by angle a with the elbow bent by b, or (wt > 0) reaching for (tx, ty). Leaves the hand in HAND. */
  function armOf(ctx, l, sx, sy, a, b, ua, fa, w, long, far, tx, ty, wt) {
    var ex = sx + Math.sin(a) * ua, ey = sy + Math.cos(a) * ua, hx = ex + Math.sin(a + b) * fa, hy = ey + Math.cos(a + b) * fa;
    var sk = far ? ART.shade(l.skin, 0.2) : l.skin, sh = far ? ART.shade(l.shirt, 0.22) : l.shirt;
    if (wt > 0) { hx += (tx - hx) * wt; hy += (ty - hy) * wt; bend(sx, sy, hx, hy, ua, fa, -1); ex = IK.x; ey = IK.y; }
    chain(ctx, sx, sy, ex, ey, hx, hy, w, long ? sh : sk);
    if (!long) limb(ctx, sx, sy, sx + (ex - sx) * 0.7, sy + (ey - sy) * 0.7, w + 1.2, sh);
    if (l.band && !far) limb(ctx, sx + (ex - sx) * 0.5, sy + (ey - sy) * 0.5, sx + (ex - sx) * 0.8, sy + (ey - sy) * 0.8, w + 1, '#3d4a5c');
    HAND.x = hx; HAND.y = hy;
  }
  function handAt(ctx, l, x, y, w, far) { dot(ctx, x, y, w * 0.5 + 1.6, far ? ART.shade(l.skin, 0.2) : l.skin, 2.5); }
  /** THE cup (on the counter, under the pitcher, in every customer's hand): bottom centre at (x, y), tipped by a, filled 0..1 with
      col, the straw `straw` of the way in (0 = none). Clear plastic with Squeezy's lemon sticker. */
  function cup(ctx, x, y, a, fill, col, straw) {
    ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a);
    if (straw > 0) {
      var up = (1 - straw) * 12;
      ctx.beginPath(); ctx.moveTo(4.2, -13 - up); ctx.lineTo(10, -30 - up); ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.stroke(); ctx.strokeStyle = '#ff6257'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-6.8, -18); ctx.lineTo(6.8, -18); ctx.lineTo(5.2, 0); ctx.lineTo(-5.2, 0); ctx.closePath(); ink(ctx, '#ffffff', 2.6);
    if (fill > 0.02) {
      var top = -1.5 - 13 * Math.min(1, fill), hw = 3.9 + 1.25 * (-1.5 - top) / 13;
      ctx.beginPath(); ctx.moveTo(-hw, top); ctx.lineTo(hw, top); ctx.lineTo(3.9, -1.5); ctx.lineTo(-3.9, -1.5); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(-hw, top, hw * 2, 1.5);                                  // the meniscus
    }
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(-4, -13, 1.7, 9);                                            // glint
    ctx.beginPath(); ctx.ellipse(1, -7.5, 3.3, 2.5, -0.4, 0, TAU); ink(ctx, '#ffd83d', 1.2);
    ctx.fillStyle = '#35c977'; ctx.beginPath(); ctx.arc(3.6, -9.9, 1.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function brolly(ctx, l, hx, hy, cx, cy, wd, open) {        // from the hand up to the canopy at (cx, cy); folded while open is near 0
    var c1 = l.prop || '#7a5cff', c2 = ART.tint(c1, 0.55), hw = wd * 0.5 * (0.14 + 0.86 * open), hh = wd * (0.5 - 0.2 * open), i, x;
    limb(ctx, hx, hy + 6, cx, cy - hh - 3, 1.6, '#6b4a3a');
    ctx.beginPath(); ctx.arc(hx - 3.5, hy + 6, 3.5, 0, Math.PI); ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.stroke(); ctx.strokeStyle = '#6b4a3a'; ctx.lineWidth = 1.6; ctx.stroke();   // crook
    ctx.beginPath(); ctx.moveTo(cx - hw, cy); ctx.quadraticCurveTo(cx - hw, cy - hh * 1.6, cx, cy - hh); ctx.quadraticCurveTo(cx + hw, cy - hh * 1.6, cx + hw, cy);
    for (i = 3; i > 0; i--) { x = cx - hw + (i - 0.5) * hw * 2 / 3; ctx.quadraticCurveTo(x, cy - hh * 0.22 * open, x - hw / 3, cy); }
    ctx.closePath(); ink(ctx, c1, 3);
    ctx.beginPath(); ctx.moveTo(cx - hw / 3, cy - 1); ctx.quadraticCurveTo(cx - hw * 0.3, cy - hh * 0.9, cx, cy - hh); ctx.quadraticCurveTo(cx + hw * 0.3, cy - hh * 0.9, cx + hw / 3, cy - 1);
    ctx.quadraticCurveTo(cx, cy - hh * 0.22 * open, cx - hw / 3, cy - 1); ctx.closePath(); ctx.fillStyle = c2; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();   // the middle panel
  }
  var LAST = { nx: 0, ny: 0, fx: 0, fy: 0, hx: 0, hy: 0, r: 0, sh: 0 };   // where the last figure's hands, head and shoulders ended up (its own units)
  function heldItem(ctx, l, o, what, hx, hy, far) {          // what a hand carries, drawn under the hand
    switch (what) {
      case 'cup': cup(ctx, hx + 2, hy + 7, o.cupA || 0, 0.9, o.drink || '#ffe066', 1); break;
      case 'phone': rr(ctx, hx - 2, hy - 13, 9, 15, 2.5); ink(ctx, '#3d4a5c', 2.4); ctx.fillStyle = '#bfe9ff'; ctx.fillRect(hx + 4, hy - 11, 1.8, 9); break;
      case 'case':
        ctx.beginPath(); ctx.arc(hx, hy + 5, 5, Math.PI, 0); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
        rr(ctx, hx - 11, hy + 5, 22, 15, 3); ink(ctx, '#8a5a3a', 3);
        ctx.fillStyle = ART.shade('#8a5a3a', 0.3); ctx.fillRect(hx - 9.5, hy + 14.5, 19, 4); dot(ctx, hx, hy + 11, 1.8, '#ffd83d', 1.2);
        break;
      case 'cane':
        ctx.beginPath(); ctx.moveTo(o.caneX == null ? hx + 5 : o.caneX, -1 - (o.caneY || 0)); ctx.lineTo(hx + 1, hy - 3); ctx.arc(hx - 3, hy - 3, 4, 0, Math.PI, true);
        ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#b4562e'; ctx.lineWidth = 2.5; ctx.stroke();
        break;
      case 'note':
        rr(ctx, hx - 4, hy - 15, 13, 16, 2); ink(ctx, '#fff4b8', 2.4);
        ctx.beginPath(); ctx.moveTo(hx - 1, hy - 10.5); ctx.lineTo(hx + 6, hy - 10.5); ctx.moveTo(hx - 1, hy - 6.5); ctx.lineTo(hx + 4.5, hy - 6.5); ctx.strokeStyle = '#5a5f85'; ctx.lineWidth = 1.4; ctx.stroke();
        break;
      case 'cam': camera(ctx, hx + 1, hy - 5); break;
      case 'coin': dot(ctx, hx + 3, hy - 4, 3.6, '#ffd83d', 1.8); break;
      case 'pen': limb(ctx, hx + 1, hy - 7, hx - 2, hy + 6, 1.6, '#ff6257'); break;
      case 'shop':
        ctx.beginPath(); ctx.moveTo(hx - 5, hy + 9); ctx.lineTo(hx, hy + 1); ctx.lineTo(hx + 5, hy + 9); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hx - 9, hy + 8); ctx.lineTo(hx + 9, hy + 8); ctx.lineTo(hx + 10.5, hy + 27); ctx.lineTo(hx - 10.5, hy + 27); ctx.closePath(); ink(ctx, far ? ART.shade('#fff4b8', 0.14) : '#fff4b8', 2.8);
        lemonAt(ctx, hx - 1, hy + 19, 3.6);
        break;
    }
  }
  function camera(ctx, x, y) {
    rr(ctx, x - 8, y - 5.5, 16, 12, 3); ink(ctx, '#3d4a5c', 2.6); ctx.fillStyle = '#5a5f85'; ctx.fillRect(x - 5, y - 8, 5, 3);
    dot(ctx, x + 1, y + 0.5, 3.6, '#9fd8ff', 1.8); dot(ctx, x, y - 0.5, 1.1, '#ffffff', 0);
  }
  /* One person, drawn in world units with the origin at the feet, facing +x. Returns the height of the top of the
     head, hair included (hats not: hatLift() adds those). Also SS.Actors.drawPerson, for other modules.
     o: { kind, phase (walk cycle radians, null = standing), breath, mood -1..1, drink (colour|null), armUp 0..1, bob, hideLegs }
        and, for the scene's own customers: mv (how much of the walk shows, 0..1), expr (a face from features(), else by mood), lit (-1 | 1: the
        sun's side in the figure's own space), cache (paint the head and body once per look, then blit), hop, lean, sway, crouch, sy (stretch),
        tilt and nod (the head), stride, tap (a foot tapping), nx ny nw / fx fy fw (where the near / far hand reaches, measured from the middle of
        the shoulders, or from the head's centre with nhead / fhead, and how much: 0..1), nax nay naw (the near hand drawn toward a point measured
        from the feet instead, by naw), hold / fhold (what each hand carries), cupA, thumb,
        blink, hair (how far the ponytail swings), push (a skater's kick), um (umbrella open 0..1), caneX
     l, a look (lookOf() makes customers'; only skin, hair, shirt, pants and s are required, the rest have defaults):
       skin, hair, shirt, pants: colours        s: size, 1 = an adult
       style: hair, 'crop' | 'side' | 'quiff' | 'spiky' | 'curly' | 'afro' | 'bun' | 'buns' | 'pony' | 'pigtails' | 'long' | 'bob' | 'braids' (default 'side')
       wear: 'tee' | 'stripe' | 'polo' | 'hoodie' | 'jacket' | 'overalls' | 'dress'     legs: 'trousers' | 'shorts' | 'skirt'
       shirt2: stripes, collar or inner shirt   shoe, prop (cap, backpack, headphones, headband, hair ties, tie): colours
       eye: 0..3 eye shape   glasses: frame colour | null   freckles, blush: true | false
       apron: colour, an apron with a round lemon badge   cap: colour, a cap with a tiny lemon (together: the Squeezy uniform)
       and the extras lookOf() adds (all optional): build 0..3, hat, hatCol, acc, hv, ear, fh, brow, gfx, gcol, bag, gad, band, fanny, sock, neck, shades, gv */
  function person(ctx, l, o) {
    var k = o.kind, g = geo(l, k), H = g.H, r = g.r, G = GAIT[k] || GAIT.parent, walking = o.phase != null, ph = walking ? o.phase : 0, mv = walking ? (o.mv == null ? 1 : o.mv) : 0;
    var mood = o.mood || 0, ex = o.expr || (mood > 0.7 ? 'beam' : mood > 0.25 ? 'smile' : mood < -0.6 ? 'angry' : mood < -0.25 ? 'sad' : 'flat'), lit = o.lit || -1, cache = o.cache;
    var st = l.style || 'side', wear = l.wear || 'tee', legs = l.legs || 'trousers', bare = wear === 'dress' || legs === 'skirt', long = !!LONG[wear];
    var run = G.sf < 0.45, c1 = Math.cos(ph), board = k === 'skater' && !o.hideLegs, push = o.push || 0;
    var hop = (o.hop || 0) + (G.skip ? Math.pow(Math.max(0, Math.sin(2 * ph - 0.9)), 2) * 0.05 * H * mv : 0) + (board ? 10 : 0);
    var bob = (0.5 - 0.5 * Math.cos(2 * ph - (run ? 2.26 : 0))) * G.bob * H * mv + (1 - mv) * Math.sin(o.breath || 0) * 1.1 + (o.bob || 0) - 0.012 * H * mv;
    var lean = (o.lean || 0) + G.lean * mv, cl = Math.cos(lean), sl = Math.sin(lean), sy = o.sy || 1;
    var hipx = o.sway || 0, hipY = g.hip - bob - hop + (o.crouch || 0), T = (g.sh - g.hip) * sy, HY = (g.hy - g.hip) * sy - (o.nod || 0), hxl = 0.012 * H + (o.peek || 0);
    var sw = g.lw * 0.86, L = 0.5 * (-g.hip - (sw + 5) / 2 + 1 - 0.3 * sw) * 1.012, fl = 0.088 * H, ua = 0.15 * H, fa = 0.145 * H, aw = g.aw;
    var u = ph / TAU, stride = o.stride == null ? 1 : o.stride, shx = hipx - T * sl, shy = hipY + T * cl, hx = hipx + hxl * cl - HY * sl, hy = hipY + hxl * sl + HY * cl;
    var top = -hy + r * (1 + (LIFT[st] || 0)) + 3.5, x, y, a, b, tx, ty, wt, hold;
    u -= Math.floor(u);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (board) {                                            // rides a board: the back foot kicks off the ground now and then
      rr(ctx, -0.25 * H, -9, 0.5 * H, 5.5, 2.75); ink(ctx, '#ff9f43', 3);
      ctx.fillStyle = l.prop || '#7a5cff'; ctx.fillRect(-0.06 * H, -7.6, 0.12 * H, 2.6);
      dot(ctx, -0.16 * H, -1.5, 3.4, '#f4f6ff', 2.4); dot(ctx, 0.16 * H, -1.5, 3.4, '#f4f6ff', 2.4);
      footAt(0, G, H, 0, 1, 0.09 * H, 10, fl, sw, 0); legOf(ctx, l, hipx + 0.03 * H, hipY, L, g.lw, legs, bare, true, sw);
      footAt(0, G, H, 0, 1, -0.1 * H - push * 0.15 * H, 10 * (1 - push), fl, sw, -push * 0.9); legOf(ctx, l, hipx - 0.03 * H, hipY, L, g.lw, legs, bare, false, sw);
    } else if (!o.hideLegs) {                               // the far leg first
      footAt((u + 0.5) % 1, G, H, mv, stride, 0.035 * H, hop, fl, sw, o.tap || 0); legOf(ctx, l, hipx + 0.03 * H, hipY, L, g.lw, legs, bare, true, sw);
      footAt(u, G, H, mv, stride, -0.03 * H, hop, fl, sw, 0); legOf(ctx, l, hipx - 0.03 * H, hipY, L, g.lw, legs, bare, false, sw);
    }
    // 3/4 view: the far arm swings out past the chest's front edge, the near one down the back edge, so the chest stays visible
    a = G.arm * c1 * mv; b = (run ? G.el : G.el * (0.45 + 0.55 * Math.max(0, c1))) * mv + 0.16;
    wt = o.fw || 0; tx = (o.fhead ? hx : shx) + (o.fx || 0); ty = (o.fhead ? hy : shy) + (o.fy || 0);
    armOf(ctx, l, shx + 0.078 * H * cl, shy + 0.078 * H * sl + 0.045 * H, a + lean * 0.4, b, ua, fa, aw, long, true, tx, ty, wt);
    LAST.fx = x = HAND.x; LAST.fy = y = HAND.y;
    if (o.fhold === 'brolly') brolly(ctx, l, x, y, SS.lerp(x + 2, hx + 0.05 * H, o.um), SS.lerp(y - 5, -top - 9 - (BRIM[l.hat] || 0), o.um), (0.5 + 0.34 * o.um) * H, o.um);
    else if (o.fhold) heldItem(ctx, l, o, o.fhold, x, y, true);
    handAt(ctx, l, x, y, aw, true);
    if (o.fthumb) limb(ctx, x + 1, y - 3, x + 1, y - 4 - aw * 1.1, aw * 0.42, ART.shade(l.skin, 0.2));
    ctx.save(); ctx.translate(hipx, hipY); if (lean) ctx.rotate(lean); if (sy !== 1) ctx.scale(1 / sy, sy);
    if (cache) part(ctx, l, 'T' + lit, -0.3 * H, -0.44 * H, 0.27 * H, 0.25 * H, torsoArt, k, lit, false);
    else torsoArt(ctx, l, k, lit, o.hideLegs);
    if (k === 'tourist' && o.hold !== 'cam') {              // the camera hangs on its strap
      ctx.beginPath(); ctx.moveTo(-0.05 * H, g.sh - g.hip + 1); ctx.lineTo(0.07 * H, g.sh - g.hip + 0.13 * H); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      camera(ctx, 0.085 * H, g.sh - g.hip + 0.17 * H);
    }
    ctx.translate(hxl, (g.hy - g.hip) - (o.nod || 0) / sy); if (o.tilt) ctx.rotate(o.tilt);
    hairTails(ctx, r, st, l.hair, o.hair || 0, l.prop || '#7a5cff');
    if (cache) part(ctx, l, ex + lit, -(1.7 * r + 6), -(1.66 * r + 18), 1.75 * r + 5, 2 * r + 4, headArt, k, ex, lit);
    else headArt(ctx, l, k, ex, lit);
    if (o.blink && (ex === 'flat' || ex === 'smile' || ex === 'sad')) {   // eyelids, for a blink
      a = 0.14 * r + 0.5; ctx.beginPath(); oval(ctx, 0.2 * r, 0.04 * r, 1.4 * a, 1.55 * a, 0); oval(ctx, 0.66 * r, 0.04 * r, 1.3 * a, 1.5 * a, 0); ctx.fillStyle = l.skin; ctx.fill();
      ctx.beginPath(); arcAt(ctx, 0.2 * r, -0.2 * a, 1.05 * a, 0.15 * Math.PI, 0.85 * Math.PI); arcAt(ctx, 0.66 * r, -0.2 * a, a, 0.15 * Math.PI, 0.85 * Math.PI); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
    // the near arm, over everything: it sips, waves and carries
    a = -G.arm * c1 * mv; b = (run ? G.el : G.el * (0.45 + 0.55 * Math.max(0, -c1))) * mv + 0.16;
    wt = o.nw || 0; tx = (o.nhead ? hx : shx) + (o.nx || 0); ty = (o.nhead ? hy : shy) + (o.ny || 0);
    hold = o.hold !== undefined ? o.hold : o.drink ? 'cup' : null;
    if (o.naw > 0) { tx = wt > 0 ? tx + (o.nax - tx) * o.naw : o.nax; ty = wt > 0 ? ty + (o.nay - ty) * o.naw : o.nay; wt = Math.max(wt, o.naw); }
    if (o.nw == null) {                                     // the short form other modules use: a raised arm, or a cup held out
      if (o.drink) { tx = 17; ty = shy + 0.16 * H; wt = 1; } else if (o.armUp) { tx = 6 + 20 * o.armUp; ty = shy + 0.3 * H - 0.24 * H * o.armUp; wt = 1; }
    }
    armOf(ctx, l, shx - 0.062 * H * cl, shy - 0.062 * H * sl + 0.045 * H, a + lean * 0.4, b, ua, fa, aw, long, false, tx, ty, wt);
    LAST.nx = x = HAND.x; LAST.ny = y = HAND.y;
    if (hold) heldItem(ctx, l, o, hold, x, y, false);
    handAt(ctx, l, x, y, aw, false);
    if (o.thumb) limb(ctx, x + 1, y - 3, x + 1, y - 4 - aw * 1.1, aw * 0.42, l.skin);
    LAST.hx = hx; LAST.hy = hy; LAST.r = r; LAST.sh = shy;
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
    o.hair = Math.sin(l.ph - 0.9) * l.mv + (red ? 0 : 0.1 * Math.sin(t * 1.3 + n));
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
        o.nx = SS.lerp(o.nx, 0.012 * H + 0.61 * r - 19, w); o.ny = SS.lerp(o.ny, 19.5 - 0.24 * r, w); o.cupA = 0.25 * w;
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
    w = 46 * l.s * s * (1 + 0.14 * (l.build || 0) / 3) * (1 - 0.5 * Math.min(1, o.hop / (0.12 * H)));
    ART.shadow(ctx, x, y, w, env);
    ctx.save(); ctx.translate(x, y); ctx.scale(s * sg * Math.max(0.3, Math.abs(l.fc)), s);
    top = person(ctx, l, o);
    emotes(ctx, env, c, l, bt, rt, o, top);
    if (k === 'vip') star(ctx, LAST.hx, -top - 13 - l.lift + (red ? 0 : Math.sin(t * 4) * 2), 7.5, '#ffd83d');
    ctx.restore();
    l.top = top;
  }
  function spark(ctx, x, y, r, col) { twinkle(ctx, x, y, r, col); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
  /* The little marks that go with a mood, drawn in the figure's own space round its head (LAST). */
  function emotes(ctx, env, c, l, bt, rt, o, top) {
    var hx = LAST.hx, hy = LAST.hy, r = LAST.r, t = env.t, red = env.reduced, i, u, q;
    if (bt === 'angry') {                                    // a cross vein and two puffs of steam
      q = 1 + (red ? 0 : 0.14 * Math.sin(t * 14));
      ctx.save(); ctx.translate(hx - 0.55 * r, hy - 1.25 * r - (l.lift || 0) * 0.5); ctx.scale(q, q);
      ctx.beginPath(); for (i = 0; i < 4; i++) { ctx.save(); ctx.rotate(i * Math.PI / 2); ctx.moveTo(2, 7); ctx.quadraticCurveTo(2.5, 2.5, 7, 2); ctx.restore(); }
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#ff6257'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore();
      if (!red) for (i = 0; i < 2; i++) { u = (rt * 1.3 + i * 0.5) % 1; ctx.globalAlpha = 1 - u; dot(ctx, hx - (1.3 + 0.5 * u) * r, hy - (0.3 + 1.1 * u + i * 0.3) * r, (2.5 + 3 * u), '#ffffff', 2); }
      ctx.globalAlpha = 1;
    } else if (bt === 'warm' && c.hasDrink) {                // beads of sweat
      for (i = 0; i < 2; i++) {
        u = red ? 0.4 : (rt * 1.1 + i * 0.5) % 1;
        ctx.globalAlpha = 1 - u * u; ctx.beginPath(); ctx.moveTo(hx + (1.15 + 0.5 * u) * r, hy - (0.75 - i * 0.5) * r + u * u * 12 - 4.5);
        ctx.arc(hx + (1.15 + 0.5 * u) * r, hy - (0.75 - i * 0.5) * r + u * u * 12, 2.8, -0.9, Math.PI + 0.9); ctx.closePath(); ink(ctx, '#8fd3ff', 1.6);
      }
      ctx.globalAlpha = 1;
    } else if (GOOD[bt] && c.hasDrink) {                     // sparkles
      for (i = 0; i < 3; i++) {
        q = red ? 0.8 : Math.pow(Math.max(0, Math.sin(rt * 7 + i * 2.1)), 2);
        if (q > 0.08) spark(ctx, hx + Math.cos(i * 2.2 - 2.4) * 1.75 * r, hy + Math.sin(i * 2.2 - 2.4) * 1.5 * r - 4, 6.5 * q, i === 1 ? '#ffffff' : '#ffd83d');
      }
    } else if (bt === 'sour' && c.hasDrink && rt < 1.1) {    // a shudder
      ctx.beginPath();
      for (i = -1; i <= 1; i += 2) { ctx.moveTo(hx + i * 1.45 * r, hy - 0.5 * r); ctx.lineTo(hx + i * 1.7 * r, hy - 0.7 * r); ctx.moveTo(hx + i * 1.5 * r, hy); ctx.lineTo(hx + i * 1.8 * r, hy); ctx.moveTo(hx + i * 1.45 * r, hy + 0.5 * r); ctx.lineTo(hx + i * 1.7 * r, hy + 0.7 * r); }
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    }
    if (l.hat === 'phones' && !red && !bt) {                 // a tune leaking from the headphones
      u = (t * 0.6 + l.n) % 1;
      if (u < 0.8) { ctx.globalAlpha = Math.sin(Math.PI * u / 0.8); noteGlyph(ctx, hx - (1.3 + 0.5 * u) * r, hy - (0.8 + 1.2 * u) * r, 0.8); ctx.globalAlpha = 1; }
    }
    if (l.flash >= 0 && o.hold === 'cam') {                  // click
      u = (l.flash - 0.105) / 0.03;
      if (u > 0 && u < 1) spark(ctx, LAST.fx + 4, LAST.fy - 6, 13 * Math.sin(Math.PI * u), '#ffffff');
    }
    if (o.tap > 0.75) {                                      // tap, tap
      ctx.beginPath(); ctx.moveTo(0.12 * top, -9); ctx.lineTo(0.17 * top, -13); ctx.moveTo(0.14 * top, -4); ctx.lineTo(0.2 * top, -5); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  /* Bubble pictograms, drawn around (0,0) inside a ~12px radius. */
  function glyph(ctx, type) {
    ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
    function drop(col) { ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(9, 0, 8, 9, 0, 9); ctx.bezierCurveTo(-8, 9, -9, 0, 0, -10); ctx.fillStyle = col; ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-2.6, 2, 1.5, 3, 0.4, 0, TAU); ctx.fill(); }
    function face(col, m) {
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-3.5, -2.5, 1.5, 0, TAU); ctx.arc(3.5, -2.5, 1.5, 0, TAU); ctx.fill();
      ctx.beginPath(); if (m > 0) ctx.arc(0, 1, 5, 0.15 * Math.PI, 0.85 * Math.PI); else if (m < 0) ctx.arc(0, 8, 5, 1.2 * Math.PI, 1.8 * Math.PI); else { ctx.moveTo(-4, 4); ctx.lineTo(4, 4); } ctx.stroke();
      if (m < 0) { ctx.beginPath(); ctx.moveTo(-6, -6.5); ctx.lineTo(-2, -5); ctx.moveTo(6, -6.5); ctx.lineTo(2, -5); ctx.stroke(); }
    }
    function text(t, col) { ctx.font = '900 19px Figtree, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(t, 0, 1); }
    var i, a;
    switch (type) {
      case 'thirsty': drop('#4cc3f0'); break;
      case 'watery': drop('#cdeeff'); text('?', INK); break;
      case 'pricey': text('$$', '#d83a30'); break;
      case 'wait': ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 0); ctx.lineTo(5, 3); ctx.stroke(); break;
      case 'soldout': ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(7, -8); ctx.lineTo(5, 9); ctx.lineTo(-5, 9); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#d83a30'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(-9, -10); ctx.lineTo(9, 10); ctx.stroke(); break;
      case 'happy': face('#ffd83d', 1); break;
      case 'meh': face('#e6e8f4', 0); break;
      case 'angry': face('#ff6257', -1); break;
      case 'love': heartPath(ctx, 0, 0.5, 9.5); ctx.fillStyle = '#ff5d8f'; ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-4.4, -3.6, 1.6, 2.6, 0.6, 0, TAU); ctx.fill(); break;
      case 'sour':                                          // a lemon wedge that bites back
        ctx.beginPath(); ctx.arc(0, -4, 11, 0.04 * Math.PI, 0.96 * Math.PI); ctx.closePath(); ctx.fillStyle = '#ffd83d'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -3.2, 7.6, 0.08 * Math.PI, 0.92 * Math.PI); ctx.closePath(); ctx.fillStyle = '#fff4b8'; ctx.fill();
        ctx.beginPath(); for (i = 1; i < 4; i++) { a = i * Math.PI / 4; ctx.moveTo(0, -3.2); ctx.lineTo(Math.cos(a) * 7.4, -3.2 + Math.sin(a) * 7.4); } ctx.strokeStyle = '#f2ae00'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(-6, -11.5); ctx.lineTo(-3, -9); ctx.lineTo(0, -11.5); ctx.lineTo(3, -9); ctx.lineTo(6, -11.5); ctx.lineTo(9, -9); ctx.strokeStyle = '#d83a30'; ctx.lineWidth = 2; ctx.stroke();
        break;
      case 'sweet':                                         // a lollipop
        ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(7, 11); ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = INK;
        ctx.beginPath(); ctx.arc(-1.5, -2.5, 8.5, 0, TAU); ctx.fillStyle = '#ff5d8f'; ctx.fill(); ctx.lineWidth = 2.2; ctx.stroke();
        ctx.beginPath(); for (a = 0; a < 9; a += 0.4) { i = 0.85 * a; ctx.lineTo(-1.5 + Math.cos(a) * i, -2.5 + Math.sin(a) * i); } ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke();
        break;
      case 'warm':                                          // a thermometer running hot
        rr(ctx, -3, -11, 6, 15, 3); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff6257'; ctx.fillRect(-1.2, -7, 2.4, 11); ctx.beginPath(); ctx.arc(0, 6.5, 5, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); for (i = -1; i <= 1; i += 2) { ctx.moveTo(i * 7, -8); ctx.quadraticCurveTo(i * 9.5, -5, i * 7, -2); ctx.quadraticCurveTo(i * 4.5, 1, i * 7, 3); } ctx.strokeStyle = '#ff9f43'; ctx.lineWidth = 1.8; ctx.stroke();
        break;
      case 'tip': ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fillStyle = '#ffd83d'; ctx.fill(); ctx.stroke(); text('$', '#96602e'); break;
      case 'star': star(ctx, 0, 0, 11, '#ffd83d'); break;
      default: text('!', INK);
    }
  }
  function bubble(ctx, b, x, y, s) {
    var max = b.max || 2.5, k = SS.ease.outBack(SS.clamp((max - b.ttl) / 0.18, 0, 1)) * SS.clamp(b.ttl / 0.15, 0, 1);
    if (k <= 0.02) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(s * k, s * k);
    ctx.beginPath(); ctx.arc(0, 2.5, 18, 0, TAU); ctx.moveTo(-5, 16.5); ctx.lineTo(0, 26.5); ctx.lineTo(7, 15.5); ctx.closePath(); ctx.fillStyle = INK; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();   // its hard sticker shadow
    ctx.beginPath(); ctx.moveTo(-5, 14); ctx.lineTo(0, 24); ctx.lineTo(7, 13); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3.6, 15.4); ctx.lineTo(5.4, 14.6); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.4; ctx.stroke();                                                                                           // the tail joins the bubble
    glyph(ctx, b.type); ctx.restore();
  }

  function drawCustomer(ctx, view, env, c, flavorCol) {
    var s = view.laneScale(c.lane), x = view.toX(c.x), y = view.laneY(c.lane), l = lookOf(c);
    Z = zOf(view);
    if (c.group) drawMates(ctx, view, env, c, flavorCol);
    figure(ctx, env, c, l, flavorCol, x, y, s);
  }

  /* A passer-by in front of the stand fades to about half, so the sign and the line stay readable. The figure is drawn whole on a
     scratch canvas of its own and laid down at once: alpha on each part would show the arms and legs through one another. Painting a
     scratch canvas and using it at once makes a software renderer draw it there and then (about half a millisecond a figure, and it was
     why this layer's cost swung from frame to frame), so at most two are repainted a frame, the stalest first; the others slide
     along on the pose they had a frame or two ago, which nobody can see at half strength. */
  var GHOSTS = [], ghostN = 0, ghostWas = 0, ghostNow = 0;   // ghostN: repaints so far this frame; ghostWas / ghostNow: faded figures last frame / this one
  function ghostOf(id) {
    var i, g, old = null;
    for (i = 0; i < GHOSTS.length; i++) { g = GHOSTS[i]; if (g.id === id) return g; if (!old || g.seen < old.seen) old = g; }
    if (GHOSTS.length < 8) { g = { id: id, q: document.createElement('canvas').getContext('2d'), seen: 0, at: -99, k: 0, fx: 0, fy: 0, w: 0, h: 0 }; GHOSTS.push(g); return g; }
    if (old.seen >= frameNo - 1) return null;               // all eight are busy: this one is drawn solid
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
    ghostNow++; g.seen = frameNo;
    if (fresh || (ghostN < 2 && env.dt > 0 && frameNo - g.at >= Math.ceil(ghostWas / 2))) {
      if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w + 8); cv.height = Math.max(cv.height, h + 8); }   // it only ever grows
      g.fx = Math.round(78 * k); g.fy = Math.round(up * s * m.d); g.w = w; g.h = h; g.k = k; g.at = frameNo; ghostN++;
      g.q.setTransform(1, 0, 0, 1, 0, 0); g.q.clearRect(0, 0, w, h);
      g.q.setTransform(m.a, 0, 0, m.d, g.fx - m.a * x, g.fy - m.d * y); drawCustomer(g.q, view, env, c, col);
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a;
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
    if (c.group && !c.hasDrink && c.state !== 'leave') cy = groupBadge(ctx, env, c, x, cy - 14 * s, s);   // a parade group's order
    if (friendT > 0 && c.regularId && !c.hasDrink && c.state !== 'leave') friendHearts(ctx, env, c, x, cy, s);
    if (c.state === 'queue' && c.patience < 0.4) {         // patience running out: a little pill that empties and turns red
      var bw = 34 * s, bx = x - bw / 2, f = SS.clamp(c.patience / 0.4, 0, 1);
      rr(ctx, bx - 2, cy - 10, bw + 4, 10, 5); ctx.fillStyle = INK; ctx.fill();
      rr(ctx, bx, cy - 8, Math.max(6, bw * f), 6, 3); ctx.fillStyle = c.patience < 0.18 ? '#ff6257' : '#ffd83d'; ctx.fill();
      cy -= 13;
    }
    if (c.bubble && c.bubble.ttl > 0) bubble(ctx, c.bubble, x + 4 * s, cy - 24 * s, s);
  }

  /* Regulars: a heart badge with their loyalty multiplier, a flame with the streak from 3 up,
     and their name while they are in line. Drawn in world units around (x, cy), bottom edge at cy. */
  var F_BADGE = '900 11px Figtree, system-ui, sans-serif', F_NAME = '800 11px Figtree, system-ui, sans-serif', F_FLAME = '900 10px Figtree, system-ui, sans-serif';
  var wBadge = new Map(), wName = new Map();               // measured text widths, one map per font
  function textW(ctx, font, map, txt) {
    var w = map.get(txt);
    if (w === undefined) { if (map.size > 200) map.clear(); ctx.font = font; w = ctx.measureText(txt).width; map.set(txt, w); }
    return w;
  }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { wBadge.clear(); wName.clear(); groupW = {}; });
  function pill(ctx, x, y, w, h, fill) { rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke(); }
  function inkText(ctx, txt, x, y, fill, lw) { ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.strokeText(txt, x, y); ctx.fillStyle = fill; ctx.fillText(txt, x, y); }
  function flame(ctx, x, y, r, wob) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1 - wob * 0.5, 1 + wob);
    ctx.beginPath(); ctx.moveTo(0, -r * 1.45);
    ctx.bezierCurveTo(r * 0.5, -r * 0.75, r * 1.05, -r * 0.4, r * 0.95, r * 0.25); ctx.arc(0, r * 0.25, r * 0.95, 0, Math.PI);
    ctx.bezierCurveTo(-r * 1.05, -r * 0.35, -r * 0.35, -r * 0.5, 0, -r * 1.45); ctx.closePath();
    ctx.fillStyle = '#ff7a1a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -r * 0.55); ctx.quadraticCurveTo(r * 0.62, 0, r * 0.5, r * 0.4); ctx.arc(0, r * 0.4, r * 0.5, 0, Math.PI); ctx.quadraticCurveTo(-r * 0.62, 0, 0, -r * 0.55);
    ctx.fillStyle = '#ffd83d'; ctx.fill();
    ctx.restore();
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
    pill(ctx, L + w / 2, -9, w, 17, '#e8407a');
    heartPath(ctx, L + 9.5, -9.5, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = F_BADGE; ctx.fillStyle = '#ffffff'; ctx.fillText(label, L + 19 + tw / 2, -8.5);
    if (fl) {
      flame(ctx, L + w + 4, -11, 8.5, env.reduced ? 0 : 0.06 * Math.sin(env.t * 13 + c.id));
      ctx.font = F_FLAME; inkText(ctx, l.num, L + w + 4, -8, '#ffffff', 3);
    }
    var h = 20;
    if (name) {
      var nw = textW(ctx, F_NAME, wName, name) + 14;
      pill(ctx, 0, -h - 9, nw, 16, '#ffffff');
      ctx.font = F_NAME; ctx.fillStyle = INK; ctx.fillText(name, 0, -h - 8.5);
      h += 20;
    }
    ctx.restore();
    return cy - (h + 4) * s;
  }

  /* ------------------------------------------------------------------ *
   * The stand. Drawn in stand units: origin on the ground under the middle of the counter, y up negative.
   * Its look comes from state.custom.stand (DATA.custom.stand options); the crew juice and pour in step with state.today.
   * Whatever holds still (the counter, signs, posts, awning, props) is painted once into its own canvas by kit() and blitted;
   * only what moves is drawn every frame.
   * ------------------------------------------------------------------ */
  var CUS = DATA.custom && DATA.custom.stand, DEF_LOOK = null, NOUP = {}, COL = {}, suitWave = 0;
  var WOOD = ART.pal.wood, WOOD_D = ART.pal.woodDeep, SQZ = '#ffd83d', CHROME = '#c9cde6', BOARD = '#28352f';
  var BAGEL = '"Bagel Fat One", "Arial Rounded MT Bold", system-ui, sans-serif', FIG = 'Figtree, system-ui, sans-serif';
  var BALLOON = ['#ff6257', '#4cc3f0', '#ffd83d'], FLAG = ['#ff6257', '#ffd83d', '#35c977', '#4cc3f0', '#ff5d8f'];
  var BULB = ['#fff4b8', '#ffd83d', '#ff9f43', '#ff8fb3', '#8fd3ff'], BLOOM = ['#ff5d8f', '#ffffff', '#ff9f43', '#b9a2ff'];
  var SLICES = [[-80, -56], [-62, -14], [-30, -66], [-18, -12], [14, -64], [24, -14], [64, -8], [82, -50]];
  var STILL = { reduced: true, t: 0, wind: 0, dayT: 0.5 };   // the env for art that is painted once: no sweeps or twinkles baked in
  function standLook(st) {
    return (st && st.custom && st.custom.stand) || DEF_LOOK || (DEF_LOOK = DATA.customDefaults ? DATA.customDefaults().stand : { decor: [] });
  }
  function opt(slot, id) { var list = CUS && CUS[slot]; return (list && id && DATA.byId(list, id)) || null; }
  function has(look, id) { return !!(look.decor && look.decor.indexOf(id) >= 0); }
  var fits = new Map();
  /** sets ctx.font to the biggest size up to `max` that fits txt in maxW (measured once per text and font) */
  function fitText(ctx, txt, pre, fam, max, maxW) {
    var k = pre + max + fam + '|' + maxW + '|' + txt, px = fits.get(k);
    if (px == null) {
      ctx.font = pre + max + 'px ' + fam;
      var w = ctx.measureText(txt).width;
      px = w > maxW ? Math.max(5, Math.floor(max * maxW / w * 4) / 4) : max;
      if (fits.size > 200) fits.clear();
      fits.set(k, px);
    }
    ctx.font = pre + px + 'px ' + fam;
    return px;
  }
  var KIT = new Map(), SZ = 2, kitPx = 0;                    // SZ: the pixel density the stand is drawn at this frame
  /** a still part of the stand: painted once by paint(q, a, b, c) into its own canvas (the box x0..x1, y0..y1 in stand units), then
      blitted. Everything the art depends on has to be in `key`. Returns the sprite (wetTwin() mirrors it in wet pavement). */
  function kit(ctx, key, x0, y0, x1, y1, paint, a, b, c) {
    var id = key + '@' + SZ, e = KIT.get(id), q;
    if (!e) {
      if (KIT.size > 140 || kitPx > 5e6) { KIT.clear(); kitPx = 0; }   // a cap on what the cache may hold (the customise screen tries many looks)
      e = { cv: document.createElement('canvas'), x: x0, y: y0, w: 0, h: 0 };
      e.cv.width = Math.ceil((x1 - x0) * SZ); e.cv.height = Math.ceil((y1 - y0) * SZ); e.w = e.cv.width / SZ; e.h = e.cv.height / SZ;
      q = e.cv.getContext('2d'); q.setTransform(SZ, 0, 0, SZ, -x0 * SZ, -y0 * SZ); q.lineJoin = 'round'; q.lineCap = 'round';
      paint(q, a, b, c);
      KIT.set(id, e); kitPx += e.cv.width * e.cv.height;
    }
    if (ctx) ctx.drawImage(e.cv, e.x, e.y, e.w, e.h);
    return e;
  }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { fits.clear(); KIT.clear(); kitPx = 0; });
  /** something standing on wet pavement: its own picture upside down under its foot, squashed and faint (as backdrops.js does for lamp posts) */
  function wetTwin(ctx, e, wet, dx) {
    if (!(wet > 0.05) || !e) return;
    var ga = ctx.globalAlpha;
    ctx.save(); ctx.translate(dx || 0, 2); ctx.beginPath(); ctx.rect(e.x - 1, 0, e.w + 2, 54); ctx.clip();        // no further than the kerb
    ctx.scale(1, -0.5); ctx.globalAlpha = ga * 0.3 * wet; ctx.drawImage(e.cv, e.x, e.y, e.w, e.h); ctx.restore();
  }
  var glows2 = {};
  /** a soft round glow, painted once per colour ('r,g,b') */
  function glowAt(ctx, x, y, r, rgb, a) {
    if (!(a > 0.01)) return;
    var c = glows2[rgb];
    if (!c) {
      c = glows2[rgb] = document.createElement('canvas'); c.width = c.height = 64;
      var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(' + rgb + ',.85)'); gr.addColorStop(0.4, 'rgba(' + rgb + ',.3)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
    var ga = ctx.globalAlpha, op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';                         // additive, like the street lamps, so the night grade does not swallow it
    ctx.globalAlpha = ga * Math.min(1, a); ctx.drawImage(c, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = ga; ctx.globalCompositeOperation = op;
  }
  function pip(ctx, x, y, r, fill, lw) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); } }
  function inked(ctx, fill, lw) { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); }
  function lemonShape(ctx, x, y, rx, ry, rot, fill) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); inked(ctx, fill || SQZ, 2);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(x - rx * 0.35, y - ry * 0.35, rx * 0.3, ry * 0.22, rot, 0, TAU); ctx.fill();
  }
  /* MATERIALS (the contract: one soft highlight and one soft shade per form, the light up and to the left).
     sheen() lays them over the path just filled; slab() is a whole rounded box with them; glint() is glass. */
  function sheen(q, x, y, w, h, col, hi, sh) {
    var hex = typeof col === 'string' && col.charAt(0) === '#';
    q.save(); q.clip();
    q.fillStyle = hex ? ART.shade(col, sh == null ? 0.3 : sh) : 'rgba(122,74,6,.24)';
    q.fillRect(x, y + h - Math.min(h * 0.24, 9), w, h); q.fillRect(x + w - Math.min(w * 0.12, 9), y, w, h);
    q.fillStyle = hex ? ART.tint(col, hi == null ? 0.42 : hi) : 'rgba(255,255,255,.34)';
    rr(q, x + 3.5, y + 2.8, Math.max(3, w * 0.5), Math.max(1.6, Math.min(3.4, h * 0.16)), 1.6); q.fill();
    q.restore();
  }
  function slab(q, x, y, w, h, r, col, lw, hi, sh) {
    rr(q, x, y, w, h, r); q.fillStyle = col; q.fill(); sheen(q, x, y, w, h, col, hi, sh);
    rr(q, x, y, w, h, r); q.strokeStyle = INK; q.lineWidth = lw || 3; q.stroke();
  }
  function glint(q, x, y, h, a) {                           // a diagonal streak of light on glass, top at (x, y)
    q.fillStyle = 'rgba(255,255,255,' + (a || 0.75) + ')';
    q.beginPath(); q.moveTo(x, y); q.lineTo(x + 3.4, y); q.lineTo(x + 1.2, y + h); q.lineTo(x - 2.2, y + h); q.closePath(); q.fill();
  }

  /* Props on the ground beside the counter, packed outward from each end. The right side stops short of Dex (dl) and of
     the screen edge (vr), so whatever does not fit there goes left (behind the line); the cooler tucks in at the front. */
  var PROP_W = { statue: 64, costume: 58, cutout: 48, cooler: 46, sandwich: 60, speaker: 34, plant: 34, menu: 42, fountain: 78 };
  var RIGHT = ['statue', 'costume', 'cutout', 'cooler', 'sandwich'], LEFT = ['speaker', 'sandwich', 'costume', 'cutout', 'plant', 'menu', 'fountain', 'statue'];
  var props = { tuck: false };
  function placeProps(up, look, dl, vr) {
    var r = 104, l = -116, lim = Math.min(dl + 6, vr), i, id, w, on = props;
    on.costume = has(look, 'costume'); on.cutout = has(look, 'cutout'); on.cooler = !!up.cooler; on.sandwich = (up.sign | 0) >= 2;
    on.speaker = !!up.speaker; on.plant = has(look, 'plant'); on.menu = has(look, 'menu'); on.fountain = has(look, 'fountain'); on.statue = has(look, 'statue');
    for (id in PROP_W) props[id + 'X'] = null;
    for (i = 0; i < RIGHT.length; i++) {
      id = RIGHT[i]; w = PROP_W[id];
      if (on[id] && r + w <= lim && (id !== 'cooler' || dl >= 157)) { props[id + 'X'] = r; r += w + 2; }
    }
    props.tuck = on.cooler && props.coolerX == null;
    for (i = 0; i < LEFT.length; i++) {
      id = LEFT[i]; w = PROP_W[id];
      if (on[id] && props[id + 'X'] == null) { props[id + 'X'] = l - w; l -= w + 6; }
    }
    return props;
  }

  function stripesIn(ctx, x0, w, y0, h) {
    ctx.fillStyle = '#ffffff';
    for (var i = x0 - h; i < x0 + w; i += 26) { ctx.beginPath(); ctx.moveTo(i, y0 + h); ctx.lineTo(i + 13, y0 + h); ctx.lineTo(i + 13 + h, y0); ctx.lineTo(i + h, y0); ctx.closePath(); ctx.fill(); }
  }
  /** wood: board seams, a few lines of grain and a knot or two (the same wood on the counter, the signs, the crates and the posts) */
  function grainIn(ctx, x0, w, y0, h, col) {
    ctx.strokeStyle = ART.shade(col, 0.5); ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath();
    for (var y = y0 + 18; y < y0 + h - 4; y += 18) { ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y); }
    ctx.stroke();
    ctx.strokeStyle = ART.shade(col, 0.3); ctx.lineWidth = 1.5; ctx.beginPath();
    for (var i = 0, gy = y0 + 7; gy < y0 + h; i++, gy += 9) {
      var gx = x0 + 10 + ((i * 37) % Math.max(20, w - 50));
      ctx.moveTo(gx, gy); ctx.bezierCurveTo(gx + 12, gy - 3, gx + 22, gy + 3, gx + 34, gy);
      if (i % 3 === 1 && w > 70) { ctx.moveTo(gx + 50, gy + 1.5); ctx.ellipse(gx + 47, gy + 1.5, 3, 1.8, 0, 0, TAU); }
    }
    ctx.stroke();
  }
  function slice(ctx, x, y, r) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); inked(ctx, '#fff4b8', 1.6);
    ctx.beginPath(); ctx.arc(x, y, r * 0.76, 0, TAU); ctx.fillStyle = '#ffe066'; ctx.fill();
    ctx.strokeStyle = '#fff4b8'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (var i = 0; i < 6; i++) { var a = i * TAU / 6; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76); }
    ctx.stroke();
  }

  /* ---- gold: the Chapter 2 reward looks and the franchise plaque ---------------------------------------------------
     Polished gold, top to bottom: a bright sky reflection, a dark horizon band, a warm bounce from below. Gradients
     are made once per context and span (the same few every frame) and live in local units, so they follow any scale. */
  var AU = [0, '#fff4c4', 0.2, '#ffd94a', 0.46, '#e2a118', 0.52, '#b87406', 0.6, '#f2bd34', 0.82, '#ffe27a', 1, '#c98a12'];
  var AU_DEEP = [0, '#f8d45c', 0.4, '#d39418', 0.52, '#94570a', 0.64, '#e3a82c', 1, '#9f6208'];
  var VELVET = ['#8a4fc4', '#5b2a86', '#3a1659'];
  var auMaps = typeof WeakMap === 'function' ? new WeakMap() : null;
  function goldFill(ctx, y0, y1, deep) {
    var m = auMaps && auMaps.get(ctx), k = y0 + '|' + y1 + (deep ? 'd' : ''), g, s, i;
    if (!m && auMaps) auMaps.set(ctx, (m = new Map()));
    if (m && (g = m.get(k))) return g;
    s = deep ? AU_DEEP : AU; g = ctx.createLinearGradient(0, y0, 0, y1);
    for (i = 0; i < s.length; i += 2) g.addColorStop(s[i], s[i + 1]);
    if (m) { if (m.size > 80) m.clear(); m.set(k, g); }
    return g;
  }
  function velvetFill(ctx, y0, y1) {
    var m = auMaps && auMaps.get(ctx), k = 'v' + y0 + '|' + y1, g;
    if (!m && auMaps) auMaps.set(ctx, (m = new Map()));
    if (m && (g = m.get(k))) return g;
    g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, VELVET[0]); g.addColorStop(0.45, VELVET[1]); g.addColorStop(1, VELVET[2]);
    if (m) m.set(k, g);
    return g;
  }
  /** a bright streak sweeping across whatever is clipped, once every `per` seconds (it rests off the shape in between) */
  function sweep(ctx, env, per, x0, x1, y0, y1, ph) {
    if (env.reduced) return;
    var h = y1 - y0, u = ((env.t + (ph || 0)) % per) / per * 1.7 - 0.35, x = x0 - h + u * (x1 - x0 + h), w = Math.max(7, h * 0.3);
    if (u < 0 || u > 1) return;
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + w, y1); ctx.lineTo(x + w + h * 0.7, y0); ctx.lineTo(x + h * 0.7, y0); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.34)'; ctx.fill();
    x += w * 1.35; w *= 0.28;
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + w, y1); ctx.lineTo(x + w + h * 0.7, y0); ctx.lineTo(x + h * 0.7, y0); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill();
  }
  function sweeping(env, per, ph) { if (env.reduced) return false; var u = ((env.t + (ph || 0)) % per) / per * 1.7 - 0.35; return u >= 0 && u <= 1; }   // is that streak on the shape right now?
  /** four-point glints that swell and vanish in turn at fixed spots (pts = [x, y, ...]) */
  function glints(ctx, env, pts, r, ph) {
    for (var i = 0; i < pts.length; i += 2) {
      var k = env.reduced ? (i ? 0 : 0.8) : Math.pow(Math.max(0, Math.sin(env.t * 1.9 + i * 1.37 + (ph || 0))), 6);
      if (k < 0.05) continue;
      twinkle(ctx, pts[i], pts[i + 1], r * k, '#ffffff');
      glowAt(ctx, pts[i], pts[i + 1], r * 2.2 * k, '255,236,170', 0.6 * k);
    }
  }
  /** gold leaf over a rounded box: gilded squares a hair lighter or darker, a bevel, the sweeping glint, twinkles */
  function goldLeaf(ctx, env, x, y, w, h, r) {
    var i, j, n = 0, s = 18;
    rr(ctx, x, y, w, h, r); ctx.fillStyle = goldFill(ctx, y, y + h); ctx.fill();
    ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip();
    for (j = 0; y + j * s < y + h; j++) for (i = -1; x + i * s < x + w; i++, n++) {
      var hv = SS.hash(n * 7 + 3), lx = x + i * s + (j & 1) * s / 2;
      ctx.fillStyle = hv < 0.33 ? 'rgba(255,255,255,.16)' : hv < 0.6 ? 'rgba(150,84,0,.12)' : 'rgba(255,240,180,.08)';
      ctx.fillRect(lx + 0.6, y + j * s + 0.6, s - 1.2, s - 1.2);
    }
    ctx.strokeStyle = 'rgba(255,250,220,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 5, y + h - 6); ctx.lineTo(x + 5, y + 5); ctx.lineTo(x + w - 6, y + 5); ctx.stroke();
    ctx.strokeStyle = 'rgba(122,74,6,.45)'; ctx.beginPath(); ctx.moveTo(x + w - 5, y + 6); ctx.lineTo(x + w - 5, y + h - 5); ctx.lineTo(x + 6, y + h - 5); ctx.stroke();
    sweep(ctx, env, 3.2, x, x + w, y, y + h);
    ctx.restore();
    rr(ctx, x, y, w, h, r); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  }

  /* Royal velvet: purple velvet panels between gold ones, a gold fringe, and a tassel at every point. */
  function tassel(ctx, env, x, y, i) {
    var a = env.reduced ? 0 : Math.sin(env.t * 2.3 + i * 1.1) * (0.1 + 0.25 * Math.abs(env.wind || 0));
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2.2, 6); ctx.lineTo(2.2, 6); ctx.lineTo(4.2, 14.5); ctx.quadraticCurveTo(0, 16, -4.2, 14.5); ctx.closePath();
    ctx.fillStyle = goldFill(ctx, 6, 16, true); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(122,74,6,.7)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-1.3, 8.5); ctx.lineTo(-2, 14); ctx.moveTo(1.3, 8.5); ctx.lineTo(2, 14); ctx.stroke();
    pip(ctx, 0, 5.2, 2.6, '#ffd94a', 1.4);
    ctx.restore();
  }
  function royalPanel(ctx, gold, y0, y1) { ctx.fillStyle = gold ? goldFill(ctx, y0, y1) : velvetFill(ctx, y0, y1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); }
  function velvetNap(ctx, x0, x1, y0, y1) {                  // the soft sheen down the middle of a velvet panel
    ctx.fillStyle = 'rgba(214,170,255,.22)'; ctx.fillRect(x0 + (x1 - x0) * 0.3, y0 + 3, (x1 - x0) * 0.22, y1 - y0 - 6);
  }

  function put(ctx, e, dx) { ctx.drawImage(e.cv, e.x + (dx || 0), e.y, e.w, e.h); }
  /** Squeezy at (x, y), `size` wide; false while his picture is still loading (the caller draws a plain lemon meanwhile).
      o: SS.Mascot.draw's options (pose, outfit, gold, rot, and t for a breath and a blink; a statue or a card cut-out gets no t) */
  function squeezy(ctx, x, y, size, o) {
    var M = SS.Mascot, m, sc;
    if (!M || !M.sprite || !M.draw) return false;
    m = ctx.getTransform ? ctx.getTransform() : null; sc = m ? Math.sqrt(m.a * m.a + m.b * m.b) : 1;
    if (!M.sprite(size * Math.max(1, sc), o)) return false;
    M.draw(ctx, x, y, size, o);
    return true;
  }
  /* The franchise plaque: a gold medallion on a pleated rosette, pinned to the counter's front corner, ribbon tails
     hanging below. "#N" is the franchise being played; from the third franchise on it wears a crown and a bead ring. */
  function plaqueArt(q, n, big) {                              // the rosette, the medallion and its number, around (0, 0)
    var R = big ? 19 : 17, r = 12.5, txt = '#' + n, i, a, cy = -R - 2;
    q.beginPath();
    for (i = 0; i < 32; i++) { a = i * TAU / 32; var k = i & 1 ? R - 3 : R; q.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
    q.closePath(); inked(q, '#7a5cff', 2.4);
    q.strokeStyle = 'rgba(255,255,255,.28)'; q.lineWidth = 1.2; q.beginPath();
    for (i = 0; i < 16; i++) { a = i * TAU / 16; q.moveTo(Math.cos(a) * (R - 9), Math.sin(a) * (R - 9)); q.lineTo(Math.cos(a) * (R - 3.5), Math.sin(a) * (R - 3.5)); }
    q.stroke();
    if (big) for (i = 0; i < 14; i++) { a = i * TAU / 14 + 0.1; pip(q, Math.cos(a) * (R - 6.5), Math.sin(a) * (R - 6.5), 1.6, '#ffe27a', 0.9); }
    q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fillStyle = goldFill(q, -r, r); q.fill(); q.strokeStyle = INK; q.lineWidth = 2.4; q.stroke();
    q.beginPath(); q.arc(0, 0, r - 3, 0, TAU); q.strokeStyle = 'rgba(122,74,6,.55)'; q.lineWidth = 1.2; q.stroke();
    fitText(q, txt, '', BAGEL, 13, r * 1.6);
    q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillStyle = 'rgba(255,248,214,.9)'; q.fillText(txt, 0.7, 1.9);   // stamped into the metal: a lit lower edge
    q.fillStyle = '#5a3302'; q.fillText(txt, 0, 0.9);
    q.strokeStyle = 'rgba(255,255,255,.75)'; q.lineWidth = 1.6; q.beginPath(); q.arc(0, 0, r - 2.2, Math.PI * 1.08, Math.PI * 1.42); q.stroke();
    if (big) {                                               // a little crown on top
      q.beginPath(); q.moveTo(-8, cy + 4); q.lineTo(-9, cy - 5); q.lineTo(-4, cy - 1); q.lineTo(0, cy - 8); q.lineTo(4, cy - 1); q.lineTo(9, cy - 5); q.lineTo(8, cy + 4); q.closePath();
      q.fillStyle = goldFill(q, cy - 8, cy + 4, true); q.fill(); q.strokeStyle = INK; q.lineWidth = 1.8; q.stroke();
      pip(q, 0, cy - 8.5, 1.6, '#ffe27a', 1); pip(q, 0, cy + 0.5, 1.5, '#ff5d8f', 0);
    }
  }
  function plaque(ctx, env, n, lvl) {
    var x = -W.STAND_W / 2 - 3, y = -57, sw = env.reduced ? 0 : Math.sin(env.t * 1.6) * 1.6 + (env.wind || 0) * 3, i, k, big = lvl >= 3, r = 12.5;
    var tails = big ? [-1, 0, 1] : [-1, 1];
    for (i = 0; i < tails.length; i++) {
      k = tails[i]; var tx = x + k * 6, bx = x + k * 10 + sw * (1 + Math.abs(k) * 0.4), by = y + (k ? 31 : 37);
      ctx.beginPath(); ctx.moveTo(tx - 4.5, y + 4); ctx.lineTo(tx + 4.5, y + 4); ctx.lineTo(bx + 5, by); ctx.lineTo(bx, by - 5); ctx.lineTo(bx - 5, by); ctx.closePath();
      ctx.lineJoin = 'round'; inked(ctx, k === 0 ? '#d83a30' : k < 0 ? '#7a5cff' : '#5a3fd9', 2.2);
      ctx.strokeStyle = 'rgba(255,217,74,.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tx, y + 6); ctx.lineTo(bx, by - 7); ctx.stroke();
    }
    ctx.save(); ctx.translate(x, y); kit(ctx, 'plq' + n + (big ? 'B' : ''), -24, -34, 24, 24, plaqueArt, n, big);
    if (sweeping(env, 2.6, 1.3)) { ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, TAU); ctx.clip(); sweep(ctx, env, 2.6, -r, r, -r, r, 1.3); }
    ctx.restore();
    glints(ctx, env, [x - 6, y - 7, x + 7, y + 5], 4.5, 0.4);
  }

  /* Decor: the lemonade fountain (three marble tiers in gold bands, lemonade cascading) and the Golden Squeezy statue. */
  var MARBLE = '#f1ebdf', MARBLE_D = '#d3c8b3';
  function bowl(ctx, c, y, rw, d, gold) {                      // a bowl whose rim sits at y, rw half wide, d deep
    ctx.beginPath(); ctx.moveTo(c - rw, y); ctx.quadraticCurveTo(c - rw * 0.9, y + d, c, y + d); ctx.quadraticCurveTo(c + rw * 0.9, y + d, c + rw, y); ctx.closePath();
    inked(ctx, MARBLE, 2.6);
    ctx.fillStyle = 'rgba(160,140,110,.28)'; ctx.beginPath(); ctx.moveTo(c + rw * 0.35, y + d * 0.92); ctx.quadraticCurveTo(c + rw * 0.85, y + d * 0.8, c + rw - 1.5, y + 1.5); ctx.lineTo(c + rw * 0.55, y + 1.5); ctx.closePath(); ctx.fill();
    rr(ctx, c - rw - 2, y - 3, rw * 2 + 4, 5, 2.5); ctx.fillStyle = gold ? goldFill(ctx, y - 3, y + 2, true) : MARBLE_D; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  }
  function pool(ctx, c, y, rw, col, env, ph) {                 // the lemonade in a bowl, rippling
    ctx.beginPath(); ctx.ellipse(c, y, rw, rw * 0.2, 0, Math.PI, TAU); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = 'rgba(27,31,59,.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(c - rw * 0.35, y - rw * 0.09, rw * 0.22, rw * 0.045, 0, 0, TAU); ctx.fill();
    if (env.reduced) return;
    var u = ((env.t * 0.9 + (ph || 0)) % 1);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - u)) + ')'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(c, y - 0.6, rw * (0.25 + 0.6 * u), rw * 0.08 * (0.4 + u), 0, Math.PI, TAU); ctx.stroke();
  }
  function stream(ctx, env, x0, y0, cx, cy, x1, y1, col, w) {
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.strokeStyle = 'rgba(27,31,59,.55)'; ctx.lineWidth = w + 2.4; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    if (env.reduced) return;
    ctx.setLineDash([2.5, 7]); ctx.lineDashOffset = -env.t * 38; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = w * 0.45; ctx.stroke(); ctx.setLineDash(NODASH);
  }
  var NODASH = [];
  function fountain(ctx, env, x, fl) {
    ART.shadow(ctx, x + PROP_W.fountain / 2, 1, 76, env);
    ctx.save(); ctx.translate(x + PROP_W.fountain / 2, 0); ctx.scale(1.2, 1.2);
    var c = 0, col = (fl && fl.color) || '#ffe14d', t = env.t, red = env.reduced, s, i;
    // the basin
    ctx.beginPath(); ctx.moveTo(c - 30, -20); ctx.lineTo(c + 30, -20); ctx.lineTo(c + 26, 0); ctx.lineTo(c - 26, 0); ctx.closePath(); inked(ctx, MARBLE, 2.8);
    ctx.fillStyle = 'rgba(160,140,110,.28)'; ctx.fillRect(c + 10, -18, 16, 17);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(c - 24, -17, 3, 13);
    ctx.strokeStyle = 'rgba(160,140,110,.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(c - 14, -18); ctx.lineTo(c - 13, -2); ctx.moveTo(c + 4, -18); ctx.lineTo(c + 4, -2); ctx.stroke();
    rr(ctx, c - 32, -24, 64, 6, 3); ctx.fillStyle = goldFill(ctx, -24, -18, true); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    pool(ctx, c, -24.5, 27, col, env, 0);
    if (!env.reduced) for (i = -1; i <= 1; i += 2) {                // the curtains land with a ripple
      var ru = (t * 1.6 + (i + 1) * 0.25) % 1;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - ru)) + ')'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(c + i * 22, -26, 3 + ru * 7, 1 + ru * 1.6, 0, Math.PI, TAU); ctx.stroke();
    }
    // the column, the middle bowl, the top bowl, the lemon on top
    box(ctx, c - 5, -52, 10, 30, 3, MARBLE);
    s = red ? 0 : Math.sin(t * 7) * 1.2;
    stream(ctx, env, c - 17, -52, c - 26, -48, c - 22, -26, col, 4);                        // the curtain off the middle bowl
    stream(ctx, env, c + 17, -52, c + 26, -48, c + 22, -26, col, 4);
    bowl(ctx, c, -54, 18, 13, true); pool(ctx, c, -55, 15, col, env, 0.4);
    box(ctx, c - 3.5, -78, 7, 24, 3, MARBLE);
    stream(ctx, env, c - 9, -79, c - 15, -75, c - 13, -57, col, 3);
    stream(ctx, env, c + 9, -79, c + 15, -75, c + 13, -57, col, 3);
    bowl(ctx, c, -80, 10, 8, true); pool(ctx, c, -81, 8, col, env, 0.75);
    lemonShape(ctx, c, -88, 6, 4.8, -0.3);
    // the jet from the lemon's tip, falling back into the top bowl
    stream(ctx, env, c + 1, -92, c + 2, -112 + s, c - 5, -82, col, 2.2);
    stream(ctx, env, c + 1, -92, c + 4, -110 - s, c + 7, -82, col, 2);
    if (!red) for (i = 0; i < 3; i++) {                        // droplets tossed off the top
      var u = (t * 1.3 + i / 3) % 1, dx = (i - 1) * 9 * u;
      droplet(ctx, c + 1 + dx, -104 + 30 * u * u - 14 * u, 1.5 * (1 - u * 0.5), col);
    }
    glints(ctx, env, [c - 22, -22, c + 14, -56], 4, 2.1);
    ctx.restore();
  }
  var GOLD_SQ = { gold: true, outfit: 'ceo', pose: 'proud' };
  function plinthArt(q) {
    slab(q, -26, -12, 52, 12, 3, MARBLE, 3); slab(q, -20, -46, 40, 36, 3, MARBLE, 3);
    q.strokeStyle = 'rgba(160,140,110,.5)'; q.lineWidth = 1.3; q.beginPath(); q.moveTo(-12, -20); q.lineTo(-6, -14); q.moveTo(8, -19); q.lineTo(5, -14); q.stroke();   // veins
    box(q, -24, -54, 48, 9, 3, goldFill(q, -54, -45, true)); box(q, -27, -15, 54, 5, 2.5, goldFill(q, -15, -10, true));
    rr(q, -14, -38, 28, 14, 3); q.fillStyle = goldFill(q, -38, -24, true); q.fill(); q.strokeStyle = INK; q.lineWidth = 2; q.stroke();
    star(q, 0, -31, 4.6, '#fff4c4');
  }
  function statue(ctx, env, x, night) {
    ART.shadow(ctx, x + PROP_W.statue / 2, 1, 66, env);
    ctx.save(); ctx.translate(x + PROP_W.statue / 2, 0); ctx.scale(1.14, 1.14);
    glowAt(ctx, 0, -84, 46, '255,214,110', 0.35 + 0.5 * night);
    kit(ctx, 'plinth', -30, -58, 30, 3, plinthArt);
    if (!squeezy(ctx, 0, -83.5, 76, GOLD_SQ)) { ctx.beginPath(); ctx.ellipse(0, -84, 28, 20, -0.35, 0, TAU); ctx.fillStyle = goldFill(ctx, -104, -64); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); }
    glints(ctx, env, [-14, -96, 18, -80, -2, -120], 5.5, 0.9);
    ctx.restore();
  }

  /* The counter: body, paint and pattern, how its tier is built, the counter top; all still, so all in one sprite.
     c = this frame's colours (COL). Tier 3's wheels are in it too; its chasing bulbs are drawn live over it. */
  function wheelArt(q, x) {
    pip(q, x, 0, 15, '#2a2d45', 3.4);
    q.strokeStyle = 'rgba(255,255,255,.32)'; q.lineWidth = 2.4; q.beginPath(); q.arc(x, 0, 12, Math.PI * 1.08, Math.PI * 1.5); q.stroke();
    pip(q, x, 0, 8.6, '#e6e7ef', 2.2);
    q.strokeStyle = INK; q.lineWidth = 1.6; q.beginPath();
    for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3 + 0.3; q.moveTo(x - Math.cos(a) * 8, -Math.sin(a) * 8); q.lineTo(x + Math.cos(a) * 8, Math.sin(a) * 8); }
    q.stroke();
    pip(q, x, 0, 3.6, SQZ, 1.8);
  }
  function counterArt(q, lv, c) {
    var hw = W.STAND_W / 2, w = W.STAND_W, i, wood = c.pattern === 'wood' || (!c.pattern && !c.painted && lv <= 1), tr = c.trim, lip = c.goldLip ? goldFill(q, -82, -68, true) : c.lip;
    if (lv >= 3) { wheelArt(q, -hw + 26); wheelArt(q, hw - 26); }
    if (c.pattern === 'gold') goldLeaf(q, STILL, -hw, -72, w, 72, 8);
    else { rr(q, -hw, -72, w, 72, 8); q.fillStyle = c.body; q.fill(); }
    q.save(); rr(q, -hw, -72, w, 72, 8); q.clip();
    if (c.pattern === 'stripes') stripesIn(q, -hw, w, -72, 72);
    else if (wood) grainIn(q, -hw, w, -72, 72, c.body);
    else if (c.pattern === 'slices') for (i = 0; i < SLICES.length; i++) slice(q, SLICES[i][0], SLICES[i][1], 8);
    // how each stand is built: a crate of boards; corner posts and a skirting board; a panelled kiosk; a cart with a kick plate
    q.strokeStyle = tr; q.fillStyle = tr; q.lineWidth = 2.2;
    if (lv === 0) {
      q.beginPath(); q.moveTo(-hw + 30, -66); q.lineTo(-hw + 30, -4); q.moveTo(hw - 38, -66); q.lineTo(hw - 38, -4); q.stroke();
      for (i = 0; i < 4; i++) pip(q, i < 2 ? -hw + 24 : hw - 32, i % 2 ? -10 : -58, 1.4, ART.shade(tr, 0.5), 0);
    } else if (lv === 1) {
      q.fillRect(-hw, -72, 12, 72); q.fillRect(hw - 12, -72, 12, 72); q.fillRect(-hw, -10, w, 10);
      q.strokeStyle = 'rgba(27,31,59,.45)'; q.lineWidth = 1.6; q.beginPath(); q.moveTo(-hw + 12, -64); q.lineTo(-hw + 12, -10); q.lineTo(hw - 12, -10); q.lineTo(hw - 12, -64); q.stroke();
      for (i = 0; i < 4; i++) pip(q, i < 2 ? -hw + 6 : hw - 6, i % 2 ? -16 : -56, 1.4, 'rgba(27,31,59,.55)', 0);
    } else if (lv === 2) {
      q.fillRect(-hw, -11, w, 11);
      q.lineWidth = 2.6; rr(q, -hw + 7, -63, w - 14, 46, 5); q.stroke();
      q.strokeStyle = 'rgba(27,31,59,.3)'; q.lineWidth = 1.4; q.beginPath(); q.moveTo(-hw, -11); q.lineTo(hw, -11); q.stroke();
    } else {
      q.fillRect(-hw, -68, w, 6);
      q.fillStyle = CHROME; q.fillRect(-hw, -12, w, 12); q.fillStyle = 'rgba(255,255,255,.7)'; q.fillRect(-hw, -10.5, w, 2.2);
      q.strokeStyle = 'rgba(27,31,59,.45)'; q.lineWidth = 1.6; q.beginPath(); q.moveTo(-hw, -12); q.lineTo(hw, -12); q.stroke();
    }
    q.fillStyle = 'rgba(27,31,59,.17)'; q.fillRect(-hw, -72, w, 10);                    // the counter top's shadow on the front
    q.fillStyle = 'rgba(27,31,59,.1)'; q.fillRect(hw - 13, -62, 13, 62);                // the side away from the sun
    q.fillStyle = 'rgba(255,255,255,.26)'; rr(q, -hw + 4.5, -57, 4, 44, 2); q.fill();   // and the lit edge
    q.restore();
    rr(q, -hw, -72, w, 72, 8); q.strokeStyle = INK; q.lineWidth = 4; q.stroke();
    slab(q, -hw - 8, -82, w + 16, 14, 6, lip, 4);
    if (wood && !c.goldLip) { q.strokeStyle = ART.shade(c.lip, 0.4); q.lineWidth = 1.4; q.beginPath(); q.moveTo(-hw + 30, -73.5); q.lineTo(-hw + 74, -73.5); q.moveTo(8, -72.5); q.lineTo(hw - 20, -72.5); q.stroke(); }
    if (lv >= 3) for (i = 0; i < 9; i++) pip(q, -hw + 10 + i * 20, -75, 4.4, INK, 0);
  }
  function counter(ctx, env, up, c, night) {
    var lv = SS.clamp(up.stand | 0, 0, 3), hw = W.STAND_W / 2, b, on;
    var e = kit(ctx, 'ctr' + lv + c.key, -hw - 12, -86, hw + 12, 18, counterArt, lv, c);
    if (c.pattern === 'gold' && sweeping(env, 3.2, 0)) { ctx.save(); rr(ctx, -hw, -72, W.STAND_W, 72, 8); ctx.clip(); sweep(ctx, env, 3.2, -hw, hw, -72, 0); ctx.restore(); }
    if (lv >= 3) for (b = 0; b < 9; b++) {                   // the cart's row of chasing bulbs
      on = env.reduced || (Math.floor(env.t * 3) + b) % 2;
      if (on && night > 0.05) glowAt(ctx, -hw + 10 + b * 20, -75, 11, '255,228,140', 1.1 * night);
      pip(ctx, -hw + 10 + b * 20, -75, 3.1, on ? '#fff4b8' : '#f2ae00', 0);
    }
    return e;
  }

  /* The shade: a full awning on posts (stand or awning upgrade 2+), the beach umbrella (awning 1), or, with neither, a small
     canopy only when a custom awning was picked. Each is one sprite; an awning's valance leans with the wind as it is laid down.
     hangAt says where strings (bunting, lights) hang and where a drip falls from. */
  var hangAt = { x: 0, y: 0, poles: false, drip: 0, kind: '' };
  function valance(q, x0, pw, n, top, drop, cols, off, royal, lw) {
    for (var i = 0; i < n; i++) {
      var ax = x0 + i * pw, col = cols[(i + off) % cols.length], bot = top + drop + pw / 2;
      q.beginPath(); q.moveTo(ax, top); q.lineTo(ax + pw, top); q.lineTo(ax + pw, top + drop); q.arc(ax + pw / 2, top + drop, pw / 2, 0, Math.PI); q.closePath();
      if (royal) {
        royalPanel(q, (i + off) % 2 === 1, top, bot);
        if (!((i + off) % 2)) { q.save(); q.clip(); velvetNap(q, ax, ax + pw, top, bot); q.restore(); }
        q.strokeStyle = (i + off) % 2 ? 'rgba(122,74,6,.55)' : '#ffd94a'; q.lineWidth = 1.8; q.beginPath(); q.arc(ax + pw / 2, top + drop, pw / 2 - 3.5, 0.2, Math.PI - 0.2); q.stroke();
        continue;
      }
      q.fillStyle = col; q.fill();
      q.save(); q.clip();                                    // fabric: a fold down the right of each panel, its hem in shade, a soft light on the left
      q.fillStyle = ART.shade(col, 0.24); q.fillRect(ax + pw - 4.2, top, 4.2, drop + pw); q.fillRect(ax, bot - 4.5, pw, 5);
      q.fillStyle = 'rgba(255,255,255,.42)'; rr(q, ax + 3.4, top + 5, 3.2, Math.max(4, drop * 0.55), 1.6); q.fill();
      q.restore();
      q.beginPath(); q.moveTo(ax, top); q.lineTo(ax + pw, top); q.lineTo(ax + pw, top + drop); q.arc(ax + pw / 2, top + drop, pw / 2, 0, Math.PI); q.closePath();
      q.strokeStyle = INK; q.lineWidth = lw; q.stroke();
    }
  }
  function awningArt(q, cols, royal, post) {
    var hw = W.STAND_W / 2, pw = (W.STAND_W + 28) / 8;
    valance(q, -hw - 14, pw, 8, -214, 30, cols, 0, royal, 3);
    if (royal) box(q, -hw - 17, -221, W.STAND_W + 34, 9, 4.5, goldFill(q, -221, -212));
    else slab(q, -hw - 17, -221, W.STAND_W + 34, 9, 4.5, post, 4);
  }
  function canopyArt(q, cols, royal) {
    var hw = W.STAND_W / 2, sw = (W.STAND_W + 16) / 10;
    valance(q, -hw - 8, sw, 10, -190, 3, cols, 1, royal, 2.5);
    if (royal) box(q, -hw - 8, -200, W.STAND_W + 16, 14, 5, goldFill(q, -200, -186));
    else slab(q, -hw - 8, -200, W.STAND_W + 16, 14, 5, cols[0], 3.4);
  }
  function postArt(q, col, top, wd) {
    slab(q, 0, top, wd, -74 - top, 3, col, 3);
    q.fillStyle = 'rgba(27,31,59,.2)'; q.fillRect(1.5, top + 1.5, wd - 3, 12);          // in the awning's shade up top
  }
  var UMB_X = 65, UMB_Y = -206, UMB_R = 92;
  function umbX(j) { return UMB_X - UMB_R * Math.cos(j * Math.PI / 6); }   // where rib j meets the rim: a dome seen from the side
  function umbrellaArt(q, cols, royal) {
    var cx = UMB_X, by = UMB_Y, R = UMB_R, j, x0, x1, r0, r1;
    slab(q, cx - 3, by - 4, 6, 132, 3, CHROME, 3);
    slab(q, cx - 5, -150, 10, 6, 2, '#9aa0bf', 2.2);                                  // the tilt joint
    for (j = 0; j < 6; j++) {
      x0 = umbX(j); x1 = umbX(j + 1); r0 = Math.abs(x0 - cx); r1 = Math.abs(x1 - cx);
      q.beginPath(); q.moveTo(cx, by - R);
      if (r0 > 0.5) q.ellipse(cx, by, r0, R, 0, -Math.PI / 2, x0 < cx ? -Math.PI : 0, x0 < cx); else q.lineTo(cx, by);
      q.quadraticCurveTo((x0 + x1) / 2, by - 9, x1, by);
      if (r1 > 0.5) q.ellipse(cx, by, r1, R, 0, x1 < cx ? -Math.PI : 0, -Math.PI / 2, x1 > cx); else q.lineTo(cx, by - R);
      q.closePath();
      if (royal) royalPanel(q, j % 2 === 1, by - R, by);
      else {
        q.fillStyle = cols[j % cols.length]; q.fill();
        q.save(); q.clip();                                  // lit on the left, in shade on the right, a darker hem
        if (j !== 2 && j !== 3) { q.fillStyle = j < 2 ? 'rgba(255,255,255,' + (j ? 0.14 : 0.26) + ')' : 'rgba(27,31,59,' + (j === 5 ? 0.17 : 0.09) + ')'; q.fillRect(cx - R, by - R, R * 2, R); }
        q.fillStyle = 'rgba(27,31,59,.1)'; q.fillRect(cx - R, by - 13, R * 2, 13);
        q.restore(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
      }
    }
    q.beginPath(); q.arc(cx, by - R - 4, 5, 0, TAU);
    if (royal) { q.fillStyle = goldFill(q, by - R - 9, by - R + 1); q.fill(); q.strokeStyle = INK; q.lineWidth = 2.2; q.stroke(); }
    else inked(q, cols[0], 2.4);
  }
  var AWN2 = ['#ff6257', '#ffffff'], AWN1 = ['#ffd83d', '#ffffff'], UMB = ['#ff5d8f', '#ffffff'];
  /** behind the crew: posts, pole and (mirror = the wet-pavement twin only) their reflections. Returns hangAt. */
  function shadeOf(ctx, env, up, look, c, wet) {
    var hw = W.STAND_W / 2, aw = opt('awning', look.awning), cols = aw && aw.colors, i, sway = env.reduced ? 0 : Math.sin(env.t * 1.6) * 3 * (env.wind || 0);
    var royal = !!(aw && aw.id === 'royal'), id = aw ? aw.id : '', pw, e;
    hangAt.kind = ''; hangAt.drip = 0;
    if ((up.awning | 0) >= 2 || (up.stand | 0) >= 2) {
      pw = (W.STAND_W + 28) / 8;
      e = kit(null, 'post' + c.post, -2, -198, 9, -72, postArt, c.post, -196, 7); wetTwin(ctx, e, wet, -hw + 2); wetTwin(ctx, e, wet, hw - 9); put(ctx, e, -hw + 2); put(ctx, e, hw - 9);
      e = kit(null, 'awn' + id + ((up.awning | 0) >= 2) + c.post, -hw - 22, -225, hw + 22, -166, awningArt, cols || ((up.awning | 0) >= 2 ? AWN2 : AWN1), royal, c.post);
      ctx.save(); ctx.transform(1, 0, sway / 43, 1, sway / 43 * 214, 0); ctx.drawImage(e.cv, e.x, e.y, e.w, e.h); ctx.restore();   // the valance leans with the wind
      if (royal) {
        if (sweeping(env, 3.6, 0.8)) { ctx.save(); rr(ctx, -hw - 17, -221, W.STAND_W + 34, 9, 4.5); ctx.clip(); sweep(ctx, env, 3.6, -hw - 17, hw + 17, -221, -212, 0.8); ctx.restore(); }
        for (i = 0; i < 8; i++) tassel(ctx, env, -hw - 14 + i * pw + pw / 2 + sway, -184 + pw / 2 - 1, i);
        glints(ctx, env, [-hw + 10, -217, hw - 30, -216], 4.5, 2.6);
      }
      hangAt.x = hw + 8; hangAt.y = -186; hangAt.poles = false; hangAt.kind = 'awn'; hangAt.drip = -171;
      return hangAt;
    }
    if (up.awning) {
      e = kit(null, 'umb' + id, UMB_X - UMB_R - 6, UMB_Y - UMB_R - 12, UMB_X + UMB_R + 6, -72, umbrellaArt, cols || UMB, royal); wetTwin(ctx, e, wet); ctx.drawImage(e.cv, e.x, e.y, e.w, e.h);
      if (royal) {
        for (i = 0; i <= 6; i++) tassel(ctx, env, umbX(i), UMB_Y - 1, i);
        glints(ctx, env, [40, -270, 98, -262], 5, 2.6);
      }
      hangAt.kind = 'umb'; hangAt.drip = UMB_Y;
    } else if (cols) {
      e = kit(null, 'post' + c.post + 'c', -2, -188, 8, -72, postArt, c.post, -186, 6); wetTwin(ctx, e, wet, -hw + 4); wetTwin(ctx, e, wet, hw - 10); put(ctx, e, -hw + 4); put(ctx, e, hw - 10);
      kit(ctx, 'can' + id, -hw - 12, -204, hw + 12, -172, canopyArt, cols, royal);
      if (royal) {
        if (sweeping(env, 3.6, 0.8)) { ctx.save(); rr(ctx, -hw - 8, -200, W.STAND_W + 16, 14, 5); ctx.clip(); sweep(ctx, env, 3.6, -hw - 8, hw + 8, -200, -186, 0.8); ctx.restore(); }
        for (i = 0; i < 10; i += 2) tassel(ctx, env, -hw - 8 + (i + 0.5) * (W.STAND_W + 16) / 10, -187 + (W.STAND_W + 16) / 20 - 1, i);
      }
      hangAt.x = hw + 4; hangAt.y = -180; hangAt.poles = false; hangAt.kind = 'can'; hangAt.drip = -177;
      return hangAt;
    }
    hangAt.x = hw - 3; hangAt.y = -176; hangAt.poles = true;            // no shade to hang from: two thin poles
    return hangAt;
  }

  function strung(ctx, x0, x1, y, sag) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + 2 * sag, x1, y); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke(); }
  function bunting(ctx, env, hx, y) {
    var n = Math.max(5, Math.round(hx * 2 / 15)), sag = 7, wind = env.wind || 0, i;
    strung(ctx, -hx, hx, y, sag);
    for (i = 0; i < n; i++) {
      var u = (i + 0.5) / n, x = -hx + 2 * hx * u, yy = y + 4 * sag * u * (1 - u), fl = env.reduced ? 0 : Math.sin(env.t * 4 + i * 1.3) * (0.8 + 2 * Math.abs(wind));
      ctx.beginPath(); ctx.moveTo(x - 5.5, yy); ctx.lineTo(x + 5.5, yy); ctx.lineTo(x + fl + wind * 3, yy + 12); ctx.closePath();
      ctx.lineJoin = 'round'; inked(ctx, FLAG[i % FLAG.length], 1.8);
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(x - 3.4, yy + 1.4, 2.6, 1.6);
    }
  }
  function fairyLights(ctx, env, hx, y, night) {
    var n = Math.max(6, Math.round(hx * 2 / 13)), sag = 9, i;
    if (night > 0.05) glowAt(ctx, 0, y + 30, hx * 1.35, '255,206,130', 0.45 * night);   // warm light spilling over the counter
    strung(ctx, -hx, hx, y, sag);
    for (i = 0; i < n; i++) {
      var u = (i + 0.5) / n, x = -hx + 2 * hx * u, yy = y + 4 * sag * u * (1 - u) + 3, col = BULB[i % BULB.length];
      var tw = env.reduced ? 1 : 0.7 + 0.3 * Math.sin(env.t * 3 + i * 2.1);
      if (night > 0.05) glowAt(ctx, x, yy + 2, 17, hexRgb(col), 1.3 * night * tw);
      ctx.fillStyle = INK; ctx.fillRect(x - 1.5, yy - 2.5, 3, 3);
      ctx.beginPath(); ctx.ellipse(x, yy + 2.5, 2.6, 3.4, 0, 0, TAU); inked(ctx, night > 0.3 ? '#ffffff' : col, 1.3);
      if (night > 0.3) { ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(x, yy + 2.5, 1.6, 2.4, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
      else { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x - 1.5, yy + 0.6, 1.2, 1.8); }
    }
  }
  function balloons(ctx, env) {
    var kx = -W.STAND_W / 2 - 6, ky = -76, w = env.wind || 0, i;
    for (i = 0; i < 3; i++) {
      var bob = env.reduced ? 0 : Math.sin(env.t * 1.6 + i * 2.1) * 4, sway = w * 12 + (env.reduced ? 0 : Math.sin(env.t * 0.9 + i * 1.7) * 3);
      var x = -122 - i * 15 + sway, y = [-178, -200, -168][i] + bob;
      ctx.beginPath(); ctx.moveTo(kx, ky); ctx.quadraticCurveTo(kx - 14 + sway * 0.4, (ky + y) / 2, x, y + 14); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 3, y + 16); ctx.lineTo(x + 3, y + 16); ctx.lineTo(x, y + 11); ctx.closePath(); inked(ctx, BALLOON[i], 1.5);
      ctx.beginPath(); ctx.ellipse(x, y, 10.5, 13, 0, 0, TAU); inked(ctx, BALLOON[i], 2.5);
      ctx.strokeStyle = ART.shade(BALLOON[i], 0.4); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(x, y, 7.6, 10, 0, 0.1, 1.3); ctx.stroke();        // one shade, lower right
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(x - 4, y - 5, 2.4, 4, 0.4, 0, TAU); ctx.fill();
    }
  }
  function flowerBoxes(ctx, env, up) {
    var wheels = (up.stand | 0) >= 3, w = wheels ? 36 : 48, xs = wheels ? [-44, 8] : [-86, 38], i, j;
    for (i = 0; i < 2; i++) {
      for (j = 0; j < 4; j++) {
        var fx = xs[i] + 6 + j * (w - 12) / 3, sw = env.reduced ? 0 : Math.sin(env.t * 2 + j + i * 3) * (0.8 + 2 * Math.abs(env.wind || 0)), fy = -23 - (j % 2) * 5;
        ctx.strokeStyle = '#1c9655'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(fx, -12); ctx.lineTo(fx + sw, fy); ctx.stroke();
        ctx.beginPath(); ctx.arc(fx + sw, fy, 4.6, 0, TAU); inked(ctx, BLOOM[(i * 4 + j) % BLOOM.length], 1.8);
        ctx.fillStyle = SQZ; ctx.beginPath(); ctx.arc(fx + sw, fy, 1.8, 0, TAU); ctx.fill();
      }
      put(ctx, kit(null, 'fbox' + w, -2, -20, w + 2, 2, flowerBoxArt, w), xs[i]);
    }
  }
  function flowerBoxArt(q, w) {
    q.fillStyle = '#35c977'; q.strokeStyle = INK; q.lineWidth = 1.6;
    for (var j = 0; j < 5; j++) { q.beginPath(); q.ellipse(5 + j * (w - 10) / 4, -15, 4.4, 2.6, j % 2 ? 0.5 : -0.5, 0, TAU); q.fill(); q.stroke(); }
    slab(q, 0, -15, w, 15, 4, WOOD_D, 3);
    q.strokeStyle = 'rgba(27,31,59,.35)'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(4, -6); q.lineTo(w - 4, -6); q.stroke();
  }
  function crateArt(q, w, h) {
    slab(q, -w / 2, -h, w, h, 4, WOOD, 3);
    q.strokeStyle = ART.shade(WOOD, 0.5); q.lineWidth = 1.8; q.beginPath(); q.moveTo(-w / 2 + 4, -h / 2); q.lineTo(w / 2 - 4, -h / 2); q.stroke();
    pip(q, -w / 2 + 5, -h + 4.5, 1.2, 'rgba(27,31,59,.55)', 0); pip(q, w / 2 - 5, -h + 4.5, 1.2, 'rgba(27,31,59,.55)', 0);
  }
  function showcaseArt(q) {
    for (var i = 0; i < 7; i++) lemonShape(q, -20 + (i % 4) * 13 + (i >= 4 ? 6 : 0), -19 - (i >= 4 ? 6 : 0), 7, 5.4, (i % 3 - 1) * 0.3);
    crateArt(q, 58, 17);
    box(q, -14, -14, 28, 10, 3, '#fff4b8');
    q.font = '900 7px ' + FIG; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = INK; q.fillText('FRESH', 0, -8.7);
  }
  function treeTopArt(q) {
    var blobs = [[-11, 16, 14], [11, 14, 14], [0, 0, 16]], i;
    q.beginPath(); for (i = 0; i < 3; i++) { q.moveTo(blobs[i][0] + blobs[i][2], blobs[i][1]); q.arc(blobs[i][0], blobs[i][1], blobs[i][2], 0, TAU); }
    q.strokeStyle = INK; q.lineWidth = 6; q.stroke(); q.fillStyle = '#35c977'; q.fill();
    q.save(); q.clip(); q.fillStyle = ART.pal.leafDeep; q.beginPath(); q.arc(8, 22, 20, 0, TAU); q.fill(); q.restore();          // the underside, away from the sun
    q.fillStyle = '#5fdc93'; q.beginPath(); q.arc(-5, -5, 7, 0, TAU); q.fill();
    lemonShape(q, -12, 20, 4.4, 3.5, 0.3); lemonShape(q, 9, 8, 4.4, 3.5, -0.2); lemonShape(q, 13, 22, 4.4, 3.5, 0.5); lemonShape(q, -3, 4, 4.4, 3.5, 0);
  }
  function potArt(q) {
    q.beginPath(); q.moveTo(-14, -22); q.lineTo(14, -22); q.lineTo(10, 0); q.lineTo(-10, 0); q.closePath(); q.fillStyle = '#d9773a'; q.fill(); sheen(q, -14, -22, 28, 22, '#d9773a');
    q.beginPath(); q.moveTo(-14, -22); q.lineTo(14, -22); q.lineTo(10, 0); q.lineTo(-10, 0); q.closePath(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
    slab(q, -16, -27, 32, 7, 3, '#e98b4a', 3);
  }
  function lemonTree(ctx, env, x, wet) {
    var c = x + PROP_W.plant / 2, sw = (env.reduced ? 0 : Math.sin(env.t * 1.3) * 1.5) + (env.wind || 0) * 3;
    ART.shadow(ctx, c, 1, 30, env);
    limb(ctx, c, -24, c + sw, -66, 4, '#8a5a3a');
    ctx.save(); ctx.translate(c + sw, -86); kit(ctx, 'tree', -30, -20, 30, 34, treeTopArt); ctx.restore();
    ctx.save(); ctx.translate(c, 0); wetTwin(ctx, kit(null, 'pot', -19, -30, 19, 3, potArt), wet); kit(ctx, 'pot', -19, -30, 19, 3, potArt); ctx.restore();
  }
  function menuArt(q) {
    limb(q, -12, 0, -5, -72, 3, WOOD); limb(q, 12, 0, 5, -72, 3, WOOD);
    slab(q, -20, -80, 40, 46, 4, WOOD, 3); box(q, -16, -76, 32, 38, 2, BOARD);
    q.fillStyle = 'rgba(255,255,255,.07)'; q.fillRect(-14, -74, 12, 34);                                              // a wipe of chalk dust
    q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '8px ' + BAGEL; q.fillStyle = '#fff4b8'; q.fillText('MENU', 0, -69);
    q.strokeStyle = 'rgba(244,246,255,.6)'; q.lineWidth = 1; q.beginPath(); q.moveTo(-10, -64); q.lineTo(10, -64); q.stroke();
  }
  function menuBoard(ctx, env, x, st, fl, wet) {
    var c = x + PROP_W.menu / 2, e;
    ART.shadow(ctx, c, 1, 34, env);
    ctx.save(); ctx.translate(c, 0); e = kit(null, 'menu', -24, -84, 24, 3, menuArt); wetTwin(ctx, e, wet); ctx.drawImage(e.cv, e.x, e.y, e.w, e.h); ctx.restore();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fitText(ctx, fl.name || 'Lemonade', '800 ', FIG, 6.5, 28); ctx.fillStyle = '#f4f6ff'; ctx.fillText(fl.name || 'Lemonade', c, -59);
    fitText(ctx, SS.fmtMoney(st ? st.price : 1), '900 ', FIG, 10, 28); ctx.fillStyle = SQZ; ctx.fillText(SS.fmtMoney(st ? st.price : 1), c, -47);
  }
  var WAVE_SQ = { pose: 'wave', rot: 0 }, SUIT_SQ = { rot: 0, t: 0, seed: 3 }, SIGN_SQ = { rot: 0, t: 0, seed: 0 }, SIGN_SQ0 = { rot: 0 };
  function cutout(ctx, env, x) {
    var c = x + PROP_W.cutout / 2;
    ART.shadow(ctx, c + 4, 1, 40, env);
    WAVE_SQ.rot = (env.reduced ? 0 : Math.sin(env.t * 1.2) * 0.03) + (env.wind || 0) * 0.05;
    ctx.beginPath(); ctx.moveTo(c + 2, -46); ctx.lineTo(c + 16, 0); ctx.lineTo(c + 10, 0); ctx.closePath(); inked(ctx, WOOD_D, 2);
    if (!squeezy(ctx, c, -50, 58, WAVE_SQ)) { ctx.beginPath(); ctx.ellipse(c, -50, 24, 17, -0.35, 0, TAU); inked(ctx, SQZ, 3); }
    box(ctx, c - 13, -9, 26, 9, 3, WOOD);
  }

  /* Squeezy in person: a helper in the lemon suit beside the stand. Dances, waves when someone walks by (live.wave),
     and holds a sign pointing at the counter. face: -1 when standing right of the stand (turned toward it). */
  function costume(ctx, env, x, wave, face) {
    var c = x + PROP_W.costume / 2, t = env.t, red = env.reduced;
    var bob = red ? 0 : Math.abs(Math.sin(t * 4)) * 4, lean = red ? 0 : Math.sin(t * 2) * 0.08, lift = red ? 0 : Math.max(0, Math.sin(t * 4)) * 6;
    ART.shadow(ctx, c, 1, 44 - bob * 2, env);
    ctx.save(); ctx.translate(c, 0); ctx.scale(face, 1);
    limb(ctx, -7, -30, -9, -4 - lift, 8, '#2f3a6b'); limb(ctx, 7, -30, 9, -4 - (red ? 0 : Math.max(0, -Math.sin(t * 4)) * 6), 8, '#2f3a6b');
    box(ctx, -18, -9 - lift, 16, 8, 4, '#ffffff'); box(ctx, 3, -9 - (red ? 0 : Math.max(0, -Math.sin(t * 4)) * 6), 16, 8, 4, '#ffffff');
    ctx.rotate(lean); ctx.translate(0, -bob);
    // sign arm (toward the stand) and its stick, then the waving arm
    var wv = red ? 1 : wave, wa = wv * (0.5 + 0.5 * Math.sin(t * 10)), hx = -20 - 6 * wa * (red ? 0 : 1), hy = -60 - 34 * wv;
    var pump = (1 - wv) * (red ? 0 : Math.abs(Math.sin(t * 4)) * 14);
    limb(ctx, 12, -56, 24, -46, 7, SQZ); pip(ctx, 24, -46, 5, '#ffffff', 2);
    limb(ctx, 26, -40, 26, -104, 3, '#8a5a3a');
    ctx.save(); ctx.translate(26, -112); ctx.rotate(-lean * 1.5); ctx.scale(face, 1);   // the sign reads the right way round; its arrow points at the stand
    box(ctx, -22, -11, 44, 22, 4, '#ffffff');
    ctx.font = '900 8.5px ' + FIG; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ff6257'; ctx.fillText('FRESH!', -face * 4, 0.5);
    ctx.beginPath(); ctx.moveTo(face * 18, 0); ctx.lineTo(face * 12, -4); ctx.lineTo(face * 12, 4); ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
    ctx.restore();
    box(ctx, -16, -64, 32, 38, 13, SQZ);
    ctx.fillStyle = '#f2ae00'; ctx.beginPath(); ctx.ellipse(0, -34, 11, 4, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; rr(ctx, -11, -59, 4, 14, 2); ctx.fill();
    limb(ctx, -12, -56, hx, hy + pump, 7, SQZ); pip(ctx, hx, hy + pump, 5.5, '#ffffff', 2);
    ctx.scale(face, 1);                                                                 // the face is never mirrored: its light stays on the left
    SUIT_SQ.rot = red ? 0 : Math.sin(t * 4 + 1) * 0.06 * face; SUIT_SQ.t = red ? undefined : t;
    if (!squeezy(ctx, 0, -82, 66, SUIT_SQ)) { ctx.beginPath(); ctx.ellipse(0, -82, 28, 19, -0.3, 0, TAU); inked(ctx, SQZ, 3); }
    ctx.restore();
  }

  /* The board on the counter front: the stand's name in the chosen sign style, fitted to the board. The board and its lettering
     are one sprite; bulbs, sweeps, glows and Squeezy himself are laid over it live. */
  var SB = { x: -78, y: -60, w: 116, h: 32, cx: -20, cy: -43, maxW: 104 };
  function signArt(q, kind, name, f) {                       // f: classic = the cream board of a bought sign; neon = lit
    var x = SB.x, y = SB.y, w = SB.w, h = SB.h, cx = SB.cx, cy = SB.cy, maxW = SB.maxW, i;
    q.textAlign = 'center'; q.textBaseline = 'middle';
    if (kind === 'chalk') {
      slab(q, x, y, w, h, 5, WOOD, 3); box(q, x + 4, y + 4, w - 8, h - 8, 3, BOARD);
      q.fillStyle = 'rgba(255,255,255,.06)'; q.fillRect(x + 8, y + 6, 30, h - 12);
      fitText(q, name, '', BAGEL, 15, maxW - 8); q.fillStyle = 'rgba(244,246,255,.92)'; q.fillText(name, cx, cy);
      q.strokeStyle = 'rgba(255,216,61,.8)'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(cx - 26, cy + 8); q.quadraticCurveTo(cx, cy + 11, cx + 26, cy + 8); q.stroke();
    } else if (kind === 'wood') {
      rr(q, x, y, w, h, 4); q.fillStyle = WOOD; q.fill();
      q.save(); q.clip(); grainIn(q, x, w, y - 12, h + 12, WOOD); q.restore(); sheen(q, x, y, w, h, WOOD);
      rr(q, x, y, w, h, 4); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
      pip(q, x + 5, y + 5, 1.6, INK, 0); pip(q, x + w - 5, y + 5, 1.6, INK, 0); pip(q, x + 5, y + h - 5, 1.6, INK, 0); pip(q, x + w - 5, y + h - 5, 1.6, INK, 0);
      fitText(q, name, '', BAGEL, 17, maxW - 8);
      q.fillStyle = '#f6d29b'; q.fillText(name, cx, cy + 1.2); q.fillStyle = '#5a3a22'; q.fillText(name, cx, cy);
    } else if (kind === 'marquee') {
      slab(q, x, y, w, h, 6, '#d83a30', 3); rr(q, x + 7, y + 7.5, w - 14, h - 15, 3); q.fillStyle = 'rgba(27,31,59,.22)'; q.fill();
      for (i = 0; i < 22; i++) pip(q, x + 6 + (i >> 1) * (w - 12) / 10, i & 1 ? y + h - 4 : y + 4, 2.4, '#a8672e', 1);
      fitText(q, name, '', BAGEL, 15, maxW - 10); q.fillStyle = 'rgba(27,31,59,.5)'; q.fillText(name, cx + 0.8, cy + 1.6); q.fillStyle = '#fff4b8'; q.fillText(name, cx, cy + 0.5);
    } else if (kind === 'gold') {                            // the golden marquee: a gilded frame of chasing bulbs round a velvet panel
      var gx = x - 3, gy = y - 3, gw = w + 6, gh = h + 6;
      rr(q, gx, gy, gw, gh, 8); q.fillStyle = goldFill(q, gy, gy + gh); q.fill(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
      rr(q, x + 6, y + 6, w - 12, h - 12, 4); q.fillStyle = velvetFill(q, y + 6, y + h - 6); q.fill(); q.strokeStyle = INK; q.lineWidth = 2.2; q.stroke();
      q.strokeStyle = 'rgba(255,240,180,.55)'; q.lineWidth = 1; rr(q, x + 8, y + 8, w - 16, h - 16, 2.5); q.stroke();
      fitText(q, name, '', BAGEL, 14, maxW - 22);
      q.lineJoin = 'round'; q.strokeStyle = '#2a0f3d'; q.lineWidth = 3; q.strokeText(name, cx, cy + 0.5);
      q.fillStyle = goldFill(q, cy - 7, cy + 7); q.fillText(name, cx, cy + 0.5);
    } else if (kind === 'neon') {
      slab(q, x, y, w, h, 7, '#232744', 3, 0.14, 0.4);
      pip(q, x + 6, y + 6, 1.4, '#5a5f85', 0); pip(q, x + w - 6, y + 6, 1.4, '#5a5f85', 0);
      fitText(q, name, 'italic 900 ', FIG, 19, maxW - 6);
      q.lineJoin = 'round'; q.strokeStyle = 'rgba(255,93,143,' + (f ? 0.35 : 0.19) + ')'; q.lineWidth = 5; q.strokeText(name, cx, cy);
      q.strokeStyle = '#ff5d8f'; q.lineWidth = 2.2; q.strokeText(name, cx, cy);
      q.fillStyle = f ? '#ffe3ee' : '#ffb3cc'; q.fillText(name, cx, cy);
    } else if (kind === 'squeezy') {
      slab(q, x, y, w, h, 16, SQZ, 3);
      q.strokeStyle = '#35c977'; q.lineWidth = 3; q.beginPath(); q.moveTo(x + 24, y + h - 6); q.lineTo(x + w - 12, y + h - 6); q.stroke();
      fitText(q, name, '', BAGEL, 16, maxW - 34); q.fillStyle = INK; q.fillText(name, cx + 14, cy - 1);
    } else {
      slab(q, x, y, w, h, 6, f ? '#fff4b8' : '#ffffff', 3);
      pip(q, x + 5, y + 5, 1.3, 'rgba(27,31,59,.45)', 0); pip(q, x + w - 5, y + 5, 1.3, 'rgba(27,31,59,.45)', 0);
      fitText(q, name, '', BAGEL, 17, maxW); q.fillStyle = INK; q.fillText(name, cx, cy);
    }
  }
  function signBoard(ctx, env, look, up, night) {
    var kind = look.sign || 'classic', name = String(look.name || 'LEMONADE'), x = SB.x, y = SB.y, w = SB.w, h = SB.h, cx = SB.cx, cy = SB.cy, i, n = 0, bx, by, lit;
    var f = kind === 'neon' ? night > 0.3 : kind === 'classic' || !opt('sign', kind) ? (up.sign | 0) >= 1 || (up.stand | 0) >= 1 : false;
    if (kind === 'neon' && night > 0.05) glowAt(ctx, cx, cy, 80, '255,93,143', (0.55 + (env.reduced ? 0 : 0.05 * Math.sin(env.t * 9))) * night);
    kit(ctx, 'sign' + kind + (f ? 1 : 0) + name, x - 6, y - 6, x + w + 6, y + h + 6, signArt, kind, name, f);
    if (kind === 'marquee') {
      var step = Math.floor(env.t * 5);
      for (i = 0; i < 22; i++, n++) {
        bx = x + 6 + (i >> 1) * (w - 12) / 10; by = i & 1 ? y + h - 4 : y + 4; lit = env.reduced || (n + step) % 3 !== 0;
        if (!lit) continue;
        if (night > 0.05) glowAt(ctx, bx, by, 11, '255,228,140', 1.2 * night);
        pip(ctx, bx, by, 1.9, '#fff4b8', 0);
      }
    } else if (kind === 'gold') {
      var gx = x - 3, gy = y - 3, gw = w + 6, gh = h + 6, st2 = env.reduced ? 0 : Math.floor(env.t * 7);
      if (sweeping(env, 3, 1.7)) { ctx.save(); rr(ctx, gx, gy, gw, gh, 8); ctx.clip(); sweep(ctx, env, 3, gx, gx + gw, gy, gy + gh, 1.7); ctx.restore(); }
      for (i = 0; i < 26; i++) {                             // round the frame: 11 along the top and bottom, 2 down each side
        if (i < 11) { bx = gx + 6 + i * (gw - 12) / 10; by = gy + 4.2; }
        else if (i < 22) { bx = gx + gw - 6 - (i - 11) * (gw - 12) / 10; by = gy + gh - 4.2; }
        else { bx = i < 24 ? gx + 4.2 : gx + gw - 4.2; by = gy + gh * (i % 2 ? 0.62 : 0.38); }
        lit = env.reduced || (i + st2) % 3 !== 0;
        if (lit) glowAt(ctx, bx, by, 7 + 6 * night, '255,236,160', 0.55 + 0.8 * night);
        pip(ctx, bx, by, 2.1, lit ? '#fffbe6' : '#b87406', 1);
      }
    } else if (kind === 'squeezy') {
      SIGN_SQ.rot = env.reduced ? 0 : Math.sin(env.t * 2) * 0.06; SIGN_SQ.t = env.t;
      if (!squeezy(ctx, x + 6, cy - 2, 44, env.reduced ? SIGN_SQ0 : SIGN_SQ)) { ctx.beginPath(); ctx.arc(x + 6, cy - 2, 15, 0, TAU); inked(ctx, SQZ, 3); }
    }
  }
  /* The price tag: a coral sticker on the counter front. It pops when the price changes. */
  var tag = { v: null, t: 0 };
  function priceTag(ctx, env, st, live) {
    var txt = SS.fmtMoney(st.price), k = 0;
    if (live) { if (tag.v !== st.price) { if (tag.v != null) tag.t = 0.3; tag.v = st.price; } tag.t = Math.max(0, tag.t - (env.dt || 0)); k = env.reduced ? 0 : Math.sin(Math.PI * tag.t / 0.3) * tag.t / 0.3; }
    ctx.save(); ctx.translate(64, -38); ctx.rotate(0.07); if (k) ctx.scale(1 + 0.22 * k, 1 + 0.22 * k);
    pip(ctx, 1.5, 3, 22, 'rgba(27,31,59,.3)', 0);                                       // a sticker's hard shadow
    pip(ctx, 0, 0, 22, '#ff6257', 3);
    ctx.lineCap = 'round'; ctx.strokeStyle = ART.pal.coralDeep; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(0, 0, 17.6, 0.12 * Math.PI, 0.62 * Math.PI); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, 0, 17.6, 1.08 * Math.PI, 1.42 * Math.PI); ctx.stroke();
    fitText(ctx, txt, '900 ', FIG, 13.5, 35); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(27,31,59,.55)'; ctx.lineWidth = 2.6; ctx.strokeText(txt, 0, 1.2); ctx.fillStyle = '#ffffff'; ctx.fillText(txt, 0, 1);
    ctx.restore();
  }
  function openArt(q, on) {
    box(q, -30, -262, 4, 20, 2, CHROME); box(q, 26, -262, 4, 20, 2, CHROME);            // hangs on two rods
    slab(q, -44, -246, 88, 28, 8, '#232744', 3, 0.14, 0.4);
    q.font = '20px ' + BAGEL; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round';
    q.strokeStyle = 'rgba(255,93,143,' + (on ? 0.4 : 0.2) + ')'; q.lineWidth = 5; q.strokeText('OPEN', 0, -231);
    q.fillStyle = on ? '#ffe3ee' : '#ff8fb3'; q.fillText('OPEN', 0, -231);
    if (on) { q.strokeStyle = '#ff5d8f'; q.lineWidth = 1.2; q.strokeText('OPEN', 0, -231); }
  }
  function soldOut(ctx) {
    ctx.save(); ctx.translate(-12, -112); ctx.rotate(-0.06);
    rr(ctx, -60, -14, 124, 34, 7); ctx.fillStyle = 'rgba(27,31,59,.3)'; ctx.fill();
    box(ctx, -62, -17, 124, 34, 7, '#ff6257');
    rr(ctx, -58, -13, 116, 26, 4); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.font = '21px ' + BAGEL; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('SOLD OUT', 0, 1); ctx.restore();
  }

  /* Props that stand on the pavement, each drawn from its own left edge at x = 0. */
  function snow(q, x, y, r) {                                // a snowflake badge
    q.strokeStyle = '#ffffff'; q.lineWidth = 1.8; q.beginPath();
    for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3; q.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); q.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    q.stroke();
  }
  function coolerArt(q, lv) {                                // picnic cooler, ice chest, mini freezer
    if (lv >= 3) {
      slab(q, 3, -60, 40, 58, 6, '#f4f6ff', 3); box(q, 6, -3, 8, 4, 1.5, '#5a5f85'); box(q, 32, -3, 8, 4, 1.5, '#5a5f85');
      q.strokeStyle = 'rgba(27,31,59,.4)'; q.lineWidth = 1.8; q.beginPath(); q.moveTo(4.5, -22); q.lineTo(41.5, -22); q.stroke();   // the freezer door over the drawer
      box(q, 8, -50, 3.6, 20, 1.8, CHROME); box(q, 8, -17, 12, 3.6, 1.8, CHROME);
      pip(q, 31, -45, 7.5, '#4cc3f0', 2); snow(q, 31, -45, 4.6); pip(q, 37, -27, 1.6, '#35c977', 1);
      return;
    }
    var h = lv >= 2 ? 40 : 33;
    q.strokeStyle = INK; q.lineWidth = 6; q.beginPath(); q.moveTo(10, -h - 8); q.quadraticCurveTo(23, -h - 22, 36, -h - 8); q.stroke();     // carry handle
    q.strokeStyle = '#ffffff'; q.lineWidth = 2.2; q.stroke();
    slab(q, 0, -h, 46, h, 6, '#4cc3f0', 3); slab(q, -3, -h - 8, 52, 12, 5, '#ffffff', 3);
    if (lv >= 2) { pip(q, 23, -h / 2 + 3, 9, ART.pal.skyDeep, 2); snow(q, 23, -h / 2 + 3, 5.4); box(q, 19, -h + 1, 8, 6, 2, CHROME); }
    else { q.fillStyle = '#ffffff'; q.fillRect(1.5, -h * 0.55, 43, 5); }
  }
  function speakerArt(q, lv) {                               // a pocket radio or a boombox, on a crate (the cones are drawn live: they thump)
    q.save(); q.translate(17, 0); crateArt(q, 32, 20); q.restore();
    if (lv >= 2) {
      q.strokeStyle = INK; q.lineWidth = 5.5; q.beginPath(); q.moveTo(6, -44); q.quadraticCurveTo(17, -55, 28, -44); q.stroke(); q.strokeStyle = CHROME; q.lineWidth = 2; q.stroke();
      slab(q, 0, -46, 34, 26, 5, '#3d4a5c', 3, 0.2, 0.4);
      box(q, 12, -42, 10, 6, 1.5, '#8fd3ff'); pip(q, 14.5, -39, 1.1, INK, 0); pip(q, 19.5, -39, 1.1, INK, 0);
    } else {
      q.strokeStyle = INK; q.lineWidth = 2.2; q.beginPath(); q.moveTo(27, -38); q.lineTo(33, -60); q.stroke(); pip(q, 33, -60, 1.8, CHROME, 1.2);
      slab(q, 3, -40, 28, 20, 5, '#ff6257', 3);
      box(q, 20, -36, 8, 5, 1.5, '#fff4b8'); pip(q, 24, -27, 2.4, '#fff4b8', 1.3);
    }
  }
  function speaker(ctx, env, x, lv, wet) {
    var e = kit(null, 'spk' + lv, -3, -64, 38, 3, speakerArt, lv), th = env.reduced ? 0 : Math.max(0, Math.sin(env.t * 12)), i, u;
    ART.shadow(ctx, x + 17, 1, 36, env);
    ctx.save(); ctx.translate(x, 0); wetTwin(ctx, e, wet); put(ctx, e);
    if (lv >= 2) { pip(ctx, 8, -30, 5 + th * 0.9, '#232744', 2); pip(ctx, 8, -30, 1.8, CHROME, 0); pip(ctx, 26, -30, 5 + th * 0.9, '#232744', 2); pip(ctx, 26, -30, 1.8, CHROME, 0); }
    else { pip(ctx, 11.5, -30, 5.5 + th * 0.8, '#fff4b8', 2); pip(ctx, 11.5, -30, 1.8, INK, 0); }
    if (!env.reduced) for (i = 0; i < 2; i++) {             // the tune drifts off
      u = (env.t * 0.45 + i * 0.5) % 1;
      ctx.globalAlpha = Math.sin(Math.PI * u); noteGlyph(ctx, 20 + i * 8 + Math.sin(u * 5 + i * 2) * 5, -52 - u * 30, 0.62); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function sandwichArt(q, right) {                           // the pavement board: wood frame, chalk panel, an arrow at the stand
    limb(q, 46, -60, 57, -1, 3, WOOD_D);
    q.beginPath(); q.moveTo(1, 0); q.lineTo(15, -63); q.lineTo(45, -63); q.lineTo(59, 0); q.closePath(); q.fillStyle = SQZ; q.fill(); sheen(q, 1, -63, 58, 63, SQZ);
    q.beginPath(); q.moveTo(1, 0); q.lineTo(15, -63); q.lineTo(45, -63); q.lineTo(59, 0); q.closePath(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
    q.beginPath(); q.moveTo(10.5, -7); q.lineTo(20, -56); q.lineTo(40, -56); q.lineTo(49.5, -7); q.closePath(); inked(q, BOARD, 2.2);
    lemonShape(q, 30, -43, 7, 5.4, -0.3); q.fillStyle = '#35c977'; q.beginPath(); q.ellipse(35.5, -48.5, 3.2, 1.7, -0.6, 0, TAU); q.fill();
    q.font = '7px ' + BAGEL; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#f4f6ff'; q.fillText('ICE COLD', 30, -29);
    var d = right ? -1 : 1;                                  // toward the counter
    q.strokeStyle = SQZ; q.lineWidth = 2.6; q.beginPath(); q.moveTo(30 - d * 9, -17); q.lineTo(30 + d * 9, -17); q.moveTo(30 + d * 4, -21.5); q.lineTo(30 + d * 9, -17); q.lineTo(30 + d * 4, -12.5); q.stroke();
    pip(q, 30, -63, 2.2, CHROME, 1.4);
  }

  /* ---- the crew, the juicer and the pitcher ------------------------------------------------------------------
     Everything follows state.today: pitcher.brew (0..1) drives the juicing (a few lemons a batch: fetch one, cut it on the board,
     squeeze or press each half, toss the rind; then ice and a stir), serving.p drives the pour and the hand-over. Positions are
     stand units. The vendor works side on, facing the pitcher: the arm on the far side of the body does everything high up
     (so no arm ever crosses the face), the near one works low, at the board. */
  var VENDOR = { skin: '#f2c29b', hair: '#a8672e', style: 'pony', wear: 'tee', legs: 'trousers', shirt: '#ffd83d', shirt2: '#fff4b8', pants: '#2f3a6b',
    shoe: '#ffffff', eye: 0, glasses: null, freckles: true, blush: true, s: 0.86, apron: '#ffffff', cap: SQZ };
  // the helper: a little sibling (level 1: the vendor's hair and freckles), then a best friend (level 2)
  var SIB = { skin: '#f2c29b', hair: '#a8672e', style: 'pigtails', wear: 'stripe', legs: 'trousers', shirt: '#4cc3f0', shirt2: '#f4f6ff', pants: '#2f3a6b',
    shoe: '#ffffff', eye: 2, glasses: null, freckles: true, blush: true, s: 0.72, apron: '#ffffff', cap: SQZ, prop: '#ff5d8f' };
  var PAL = { skin: '#b07a4f', hair: '#2b2118', style: 'crop', wear: 'tee', legs: 'trousers', shirt: '#35c977', shirt2: '#f4f6ff', pants: '#2f3a6b',
    shoe: '#ffffff', eye: 1, glasses: null, freckles: false, blush: true, s: 0.84, apron: '#ffffff', cap: SQZ };
  var V_FEET = -54, V_SH = V_FEET - 0.655 * W.CHAR_H * VENDOR.s, REACH = 0.288 * W.CHAR_H * VENDOR.s, TOP = -82, LEMONS = [2, 3, 3, 4];
  var VESSEL = [[26, 32], [32, 35], [38, 34], [46, 36]];     // pitcher, glass jug, party dispenser, mega tank: width and height (the big ones grow wide, so their mouths stay in reach)
  // where things stand this frame (layout() fills it from the upgrades and the look)
  var LAY = { f: 1, flip: false, pl: 0, pw: 26, ph: 32, px: 0, rim: -114, jl: 0, jx: 0, T: -122, ox: 2, oy: -117, home: 34, bd: 30, cx: -28, pull: 8, lift: 24,
    hx: -50, hfeet: -52, hl: SIB, hsh: 0, hr: 0, stack: -72, bell: 62, tip: 81, ex: -90 };
  // the scene's followers (smoothed so nothing pops when the sim jumps: a tap, the end of a batch, a new customer)
  var RIG = { vx: 34, face: -1, vb: -1, lvl: 0.85, tx: null, tf: -1, hx: null, htx: null }, IDLE = { vx: 34, face: -1, vb: -1, lvl: 0.85, hx: null };
  // this frame's pose: hands (v = vendor, h = helper; f = the near arm, b = the far one), props and streams
  var PO = { vfx: 0, vfy: 0, vbx: 0, vby: 0, vbob: 0, hfx: 0, hfy: 0, hbx: 0, hby: 0, hbob: 0, vxT: 0, hxT: 0, faceT: -1, expr: 'smile',
    bx: 0, by: 0, a: 0, lvl: 0, cup: 0, cupX: 0, cupY: 0, cupA: 0, fill: 0, straw: 0, pour: 0, tail: 0, sx: 0, sy: 0,   // the pitcher, the cup, the pour
    wl: 0, wx: 0, wy: 0, wr: 0, knife: 0, ka: 0, wipe: 0, pr: 0, run: false, stream: 0, sfx: 0, sfy: 0, drip: false,   // the whole lemon, the knife, the juicer and its stream
    ring: -1, ice: 0, iceN: 0, stir: 0, spx: 0, spy: 0, fizz: false, slosh: 1.2 };
  var ICE = [{ x: 0, y: 0, s: -1 }, { x: 0, y: 0, s: -1 }, { x: 0, y: 0, s: -1 }];
  var SPOUT = { x: 0, y: 0 }, GRIPPT = { x: 0, y: 0 }, KN = { x: 0, y: 0 }, KF = { x: 0, y: 0 }, TK = { x: -108, y: -66 }, K = [];

  function ease(e) { e = SS.clamp(e, 0, 1); return e * e * (3 - 2 * e); }
  function seg(p, a, b) { return SS.clamp((p - a) / (b - a), 0, 1); }
  function rotPt(x, y, a, out) { var c = Math.cos(a), s = Math.sin(a); out.x = x * c - y * s; out.y = x * s + y * c; return out; }
  /** a hand's (or a lemon's) way through keyframes k = [t0, x0, y0, t1, x1, y1, ...]: eased from each to the next, lifted `hop` in
      the middle of every real move so nothing travels in a straight line -> KF */
  function along(k, u, hop) {
    var n = k.length, i, e, dx, dy;
    if (u <= k[0]) { KF.x = k[1]; KF.y = k[2]; return KF; }
    for (i = 3; i < n; i += 3) if (u < k[i]) {
      e = ease((u - k[i - 3]) / (k[i] - k[i - 3])); dx = k[i + 1] - k[i - 2]; dy = k[i + 2] - k[i - 1];
      KF.x = k[i - 2] + dx * e; KF.y = k[i - 1] + dy * e - (hop || 0) * Math.sin(Math.PI * e) * Math.min(1, (Math.abs(dx) + Math.abs(dy)) / 24);
      return KF;
    }
    KF.x = k[n - 2]; KF.y = k[n - 1]; return KF;
  }
  /* The juicer stands behind the pitcher with its head over the mouth, so juice drops straight in; the vendor works from beside the
     pitcher (the right side; the left one when the layout is flipped) and the cup is filled on the pitcher's other side, where its
     lip comes down. The left end of the counter is always the hand-over. */
  function layout(up, look) {
    var f = look && look.layout === 'flipped' ? -1 : 1, pl = SS.clamp(up.pitcher | 0, 0, 3), jl = SS.clamp(up.juicer | 0, 0, 3), V = VESSEL[pl], hw = V[0] / 2, L = LAY, hl = (up.helper | 0) >= 2 ? PAL : SIB;
    L.f = f; L.flip = f < 0; L.pl = pl; L.pw = V[0]; L.ph = V[1]; L.px = 0; L.rim = TOP - V[1] - (pl >= 2 ? 4 : 0); L.jl = jl;
    L.ox = f * 2; L.oy = L.rim - 3; L.jx = -f * (hw - 3); L.T = L.rim - 9;
    L.home = f * (hw + 21); L.bd = L.home - f * 5;
    L.pull = 8 - (V[0] - 26) * 0.35; L.lift = 24 - pl * 1.5;
    rotPt(-f * (hw + 5), -V[1] + 2, -f * 0.92, SPOUT);                               // where the lip comes down: the cup stands under it
    L.cx = f * L.pull + SPOUT.x - f * 1.5;
    L.hl = hl; L.hfeet = hl === PAL ? -55 : -52; L.hsh = L.hfeet - 0.655 * W.CHAR_H * hl.s; L.hr = 0.285 * W.CHAR_H * hl.s;
    L.hx = L.cx - f * 18; L.stack = f > 0 ? Math.max(-80, L.hx - 22) : L.hx + 22;
    L.bell = f > 0 ? 62 : -58; L.tip = f > 0 ? 81 : -77; L.ex = -90;
    return L;
  }
  /** the hand press's knob (juicer 1) for press amount pr: a lever hinged on the post behind the mouth; its cap comes down on the cone */
  function knob(pr, out) {
    var hy = LAY.rim - 25, len = LAY.pw + 7, th = -0.16 + 0.6 * pr;
    out.x = LAY.jx + LAY.f * len * Math.cos(th); out.y = hy + len * Math.sin(th); return out;
  }

  /* A crew member behind the counter at x (feet at y `feet`, hidden by the counter), facing `face` (-1 left .. 1 right,
     squashing through 0 as they turn). The same body, head and arms as every other person (the cached torso and head, armOf), with the
     hands reaching the stand-unit targets: (bx, by) for the arm on the far side of the body, (fx, fy) for the near one. Leaves where
     the hands really got to in `at` (an arm is only so long). */
  var V_AT = { fx: 0, fy: 0, bx: 0, by: 0 }, H_AT = { fx: 0, fy: 0, bx: 0, by: 0 };
  /** (tx, ty) pulled in to within r of (sx, sy) -> KF: a hand stops where its arm ends */
  function within(sx, sy, tx, ty, r) { var dx = tx - sx, dy = ty - sy, d = Math.sqrt(dx * dx + dy * dy), k = d > r ? r / d : 1; KF.x = sx + dx * k; KF.y = sy + dy * k; }
  function crew(ctx, l, x, feet, face, bob, breath, fx, fy, bx, by, expr, blink, at) {
    var g = geo(l, 'vendor'), H = g.H, r = g.r, aw = g.aw, b = Math.sin(breath) * 1.2 + bob, sh = g.sh - b, hip = g.hip - b, sg = face < 0 ? -1 : 1, lit = sg > 0 ? -1 : 1;
    var z = Z, k = sg * Math.max(0.2, Math.abs(face)), a, sy = sh + 0.045 * H, R = 0.292 * H;
    Z = Math.max(Z, SZ);                                      // the customise preview draws bigger than the scene does
    ctx.save(); ctx.translate(x, feet); ctx.scale(k, 1);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    within(0.06 * H, sy, (bx - x) / k, by - feet, R);
    armOf(ctx, l, 0.06 * H, sy, 0, 0, 0.15 * H, 0.145 * H, aw, false, true, KF.x, KF.y, 1); handAt(ctx, l, HAND.x, HAND.y, aw, true);
    at.bx = x + HAND.x * k; at.by = feet + HAND.y;
    box(ctx, -g.bw + 1.5, hip - 4, g.bw * 2 - 3, 44, 4, l.pants);                       // legs: the counter hides all but the top of them
    ctx.save(); ctx.translate(0, hip); part(ctx, l, 'T' + lit, -0.3 * H, -0.44 * H, 0.27 * H, 0.25 * H, torsoArt, 'vendor', lit, false);
    ctx.translate(0.012 * H, g.hy - g.hip); hairTails(ctx, r, l.style, l.hair, Math.sin(breath * 0.5) * 0.2, l.prop || '#7a5cff');
    part(ctx, l, expr + lit, -(1.7 * r + 6), -(1.66 * r + 18), 1.75 * r + 5, 2 * r + 4, headArt, 'vendor', expr, lit);
    if (blink && expr === 'smile') {                        // eyelids, as person() draws them
      a = 0.14 * r + 0.5; ctx.beginPath(); oval(ctx, 0.2 * r, 0.04 * r, 1.4 * a, 1.55 * a, 0); oval(ctx, 0.66 * r, 0.04 * r, 1.3 * a, 1.5 * a, 0); ctx.fillStyle = l.skin; ctx.fill();
      ctx.beginPath(); arcAt(ctx, 0.2 * r, -0.2 * a, 1.05 * a, 0.15 * Math.PI, 0.85 * Math.PI); arcAt(ctx, 0.66 * r, -0.2 * a, a, 0.15 * Math.PI, 0.85 * Math.PI); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
    within(-0.05 * H, sy, (fx - x) / k, fy - feet, R);
    armOf(ctx, l, -0.05 * H, sy, 0, 0, 0.15 * H, 0.145 * H, aw, false, false, KF.x, KF.y, 1); handAt(ctx, l, HAND.x, HAND.y, aw, false);
    at.fx = x + HAND.x * k; at.fy = feet + HAND.y;
    ctx.restore(); Z = z;
  }

  /* The vessel for pitcher level LAY.pl, bottom centre at (x, y), tipped by a. The lemonade (lvl 0..1) stays level as it tips, with
     a bright meniscus, bubbles, a slice of lemon and ice afloat; glass gets its diagonal glint. */
  function vesselPath(ctx, pl, pw, ph, f) {
    var w = pw / 2, tw = pl === 1 ? w - 4 : w;
    if (pl === 1) {                                           // the jug: a neck over a round belly
      ctx.beginPath(); ctx.moveTo(-tw, -ph); ctx.lineTo(tw, -ph); ctx.bezierCurveTo(tw, -ph + 8, w, -ph + 9, w, -ph + 18); ctx.lineTo(w, -8); ctx.quadraticCurveTo(w, 0, w - 8, 0);
      ctx.lineTo(-w + 8, 0); ctx.quadraticCurveTo(-w, 0, -w, -8); ctx.lineTo(-w, -ph + 18); ctx.bezierCurveTo(-w, -ph + 9, -tw, -ph + 8, -tw, -ph); ctx.closePath();
    } else rr(ctx, -w, -ph, pw, ph, pl === 3 ? 7 : pl === 2 ? 5 : 6);
    ctx.moveTo(-f * (tw - 1.5), -ph + 2); ctx.lineTo(-f * (tw + 5), -ph + 1); ctx.lineTo(-f * (tw - 1.5), -ph + 9);   // the pouring lip
  }
  function vessel(ctx, env, x, y, a, lvl, col, ice, slosh, fizz) {
    var pl = LAY.pl, pw = LAY.pw, ph = LAY.ph, f = LAY.f, w = pw / 2, tw = pl === 1 ? w - 4 : w, t = env.t, red = env.reduced, i, sy, cx, amp, u, n;
    ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(f * (w - 1), -ph * 0.76); ctx.bezierCurveTo(f * (w + 11), -ph * 0.8, f * (w + 11), -ph * 0.26, f * (w - 1), -ph * 0.3);   // the handle
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#dff1fb'; ctx.lineWidth = 2.6; ctx.stroke();
    vesselPath(ctx, pl, pw, ph, f); ctx.fillStyle = 'rgba(236,248,255,.36)'; ctx.fill();
    ctx.save(); vesselPath(ctx, pl, pw, ph, f); ctx.clip(); if (a) ctx.rotate(-a);
    if (lvl > 0.003) {
      rotPt(0, -(ph - 5) * Math.min(1, lvl), a, SPOUT); sy = SPOUT.y; cx = SPOUT.x; amp = red ? 0.5 : slosh;
      ctx.beginPath(); ctx.moveTo(cx - 60, 70); ctx.lineTo(cx - 60, sy);
      for (i = -6; i <= 6; i++) ctx.lineTo(cx + i * 8, sy + Math.sin(t * 5 + i * 1.3) * amp);
      ctx.lineTo(cx + 60, sy); ctx.lineTo(cx + 60, 70); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      ctx.fillStyle = ART.shade(col, 0.2); ctx.fillRect(cx + w * 0.5, sy + amp + 2.4, 70, 90);                              // the shade side of the drink
      ctx.beginPath(); for (i = -6; i <= 6; i++) ctx.lineTo(cx + i * 8, sy + Math.sin(t * 5 + i * 1.3) * amp + 1.2);
      ctx.strokeStyle = ART.tint(col, 0.62); ctx.lineWidth = 2.4; ctx.stroke();                                     // the meniscus: a bright line along the top
      if (lvl > 0.3) slice(ctx, cx - 4, sy * 0.5 + 1 + (red ? 0 : Math.sin(t * 1.1) * 1.2), 4.6);
      if (lvl > 0.1 && !red) {                               // bubbles rising
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.1; n = fizz ? 6 : 3;
        for (i = 0; i < n; i++) {
          u = (t * (0.38 + 0.12 * (i % 3)) + i * 0.37) % 1;
          ctx.beginPath(); ctx.arc(cx + (SS.hash(i * 7 + 1) - 0.5) * pw * 0.72 + Math.sin(u * 9 + i) * 1.2, SS.lerp(-3, sy + 3, u), 1 + (i % 3) * 0.45, 0, TAU); ctx.stroke();
        }
      }
      if (ice && lvl > 0.08) {
        ctx.globalAlpha = Math.min(1, lvl * 6);
        for (i = 0; i < ice; i++) {
          ctx.save(); ctx.translate(cx + (i - 1) * 8.5, sy + 1.6 + (red ? 0 : Math.sin(t * 3 + i * 2) * 0.9)); ctx.rotate(0.25 * (i - 1) + (red ? 0 : Math.sin(t * 1.7 + i) * 0.12));
          rr(ctx, -3.4, -3.4, 6.8, 6.8, 1.6); ctx.fillStyle = 'rgba(232,248,255,.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(27,31,59,.5)'; ctx.lineWidth = 1.3; ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.fillRect(-2.1, -2.1, 1.7, 1.7); ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    glint(ctx, -tw + 5, -ph + 8, ph * 0.42, 0.72); glint(ctx, -tw + 10.5, -ph + 8, ph * 0.17, 0.5);
    vesselPath(ctx, pl, pw, ph, f); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    if (pl >= 2) {                                           // a lid with a filling hole; the tank wears chrome
      slab(ctx, -w - 1.5, -ph - 4.5, pw + 3, 6, 3, pl === 2 ? SQZ : CHROME, 2.6);
      rr(ctx, f * 2 - 5, -ph - 5.8, 10, 3, 1.5); ctx.fillStyle = INK; ctx.fill();
      if (pl === 3) { ctx.fillStyle = CHROME; ctx.fillRect(-w + 1.5, -6.5, pw - 3, 3.4); ctx.strokeStyle = 'rgba(27,31,59,.5)'; ctx.lineWidth = 1.2; ctx.strokeRect(-w + 1.5, -6.5, pw - 3, 3.4); }
    } else { ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-tw + 3.5, -ph + 2.6); ctx.lineTo(tw - 3.5, -ph + 2.6); ctx.stroke(); }
    ctx.restore();
  }
  /** a lemon half, cut face toward `face` (an angle; -PI/2 = up), squashed by sq as it is squeezed */
  function half(ctx, x, y, face, sq, sc) {
    if (sc <= 0.03) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(face + Math.PI / 2); ctx.scale(sc * (1 + sq * 0.3), sc * (1 - sq * 0.42));
    ctx.beginPath(); ctx.ellipse(0, 0, 6.6, 6, 0, 0, Math.PI); ctx.closePath(); inked(ctx, SQZ, 2);                  // the rind, dome down
    ctx.beginPath(); ctx.ellipse(0, 0, 6.6, 2.1, 0, 0, TAU); inked(ctx, '#fff4b8', 1.6);                            // the cut face
    ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.ellipse(0, 0, 4.4, 1.2, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function knife(ctx, x, y, a, d) {                           // held at (x, y), blade toward angle a (0 = straight down)
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.rotate(a);
    box(ctx, -2.6, -9, 5.2, 10, 2, '#6b4a3a');
    ctx.beginPath(); ctx.moveTo(-2.6, 1); ctx.lineTo(2.6, 1); ctx.lineTo(3, 14); ctx.lineTo(-1.6, 10); ctx.closePath(); inked(ctx, '#e6e7ef', 1.8);
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(-1.2, 2.5, 1.3, 7);
    ctx.restore();
  }
  /** a stream of juice from (x0, y0) down to (x1, y1), w wide */
  function streamTo(ctx, env, x0, y0, x1, y1, w, col) {
    var wob = env.reduced ? 0 : Math.sin(env.t * 31) * 0.7;
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + wob, (y0 + y1) / 2, x1 + wob, y1);
    ctx.strokeStyle = INK; ctx.lineWidth = w + 2.8; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    if (w > 2) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = w * 0.28; ctx.beginPath(); ctx.moveTo(x0 - w * 0.2, y0 + 1); ctx.lineTo(x1 - w * 0.2 + wob, y1 - 2); ctx.stroke(); }
  }
  function droplet(ctx, x, y, r, col) { ctx.beginPath(); ctx.moveTo(x, y - r * 1.8); ctx.quadraticCurveTo(x + r, y - r * 0.3, x, y + r); ctx.quadraticCurveTo(x - r, y - r * 0.3, x, y - r * 1.8); inked(ctx, col, 1.3); }

  /** the juicer for upgrade level LAY.jl (0 = squeezed by hand), standing behind the pitcher with its head over the
      mouth; drawn before the pitcher (the hand press before the crew: its lever comes out to the vendor's hand). pr = press 0..1, run = motor on */
  function juicer(ctx, env, pr, run) {
    var jl = LAY.jl, f = LAY.f, x = LAY.px, hw = LAY.pw / 2, rim = LAY.rim, ox = LAY.ox, jx = LAY.jx, i, T = LAY.T;
    var sh = run && !env.reduced ? Math.sin(env.t * 70) * (jl === 3 ? 1.1 : 0.45) : 0;
    if (!jl) return;
    ctx.save(); ctx.translate(sh, 0); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (jl === 1) {                                                // hand press: a red post, a strainer and cone over the mouth, a lever with its cap
      var hy = rim - 25, k, my;
      slab(ctx, jx - 4.5, hy - 4, 9, TOP - hy + 4, 3, '#ff6257', 3); slab(ctx, jx - 6.5, TOP - 5, 13, 5, 2, '#d83a30', 2.6);
      limb(ctx, jx, rim - 8.5, ox, rim - 8.5, 4.5, '#d83a30');
      ctx.beginPath(); ctx.moveTo(ox - 10.5, rim - 12.5); ctx.lineTo(ox + 10.5, rim - 12.5); ctx.lineTo(ox + 5, rim - 4.5); ctx.lineTo(ox - 5, rim - 4.5); ctx.closePath(); inked(ctx, '#f4f6ff', 2.4);
      ctx.beginPath(); ctx.moveTo(ox - 6, rim - 12.5); ctx.quadraticCurveTo(ox, rim - 22, ox + 6, rim - 12.5); ctx.closePath(); inked(ctx, '#fff4b8', 1.8);
      knob(pr, KN); k = (ox - jx) / (KN.x - jx || 1); my = SS.lerp(hy, KN.y, k);
      limb(ctx, ox, my, ox, my + 4, 3, '#d83a30');
      ctx.beginPath(); ctx.ellipse(ox, my + 4, 8.5, 5, 0, Math.PI, TAU); ctx.closePath(); inked(ctx, '#ff6257', 2.2);   // the cap that comes down on the lemon
      limb(ctx, jx, hy, KN.x, KN.y, 4.5, '#d83a30');
      pip(ctx, jx, hy, 3.2, '#ff9f43', 1.8); pip(ctx, KN.x, KN.y, 5, INK, 0); pip(ctx, KN.x - 1.5, KN.y - 1.6, 1.4, 'rgba(255,255,255,.55)', 0);
    } else if (jl === 2) {                                         // electric: a white case, a sky collar, a reamer that spins
      var ry = rim - 13, sp = run && !env.reduced ? env.t * 18 : 0;
      slab(ctx, x - hw * 0.5, rim - 6, hw, TOP - rim + 6, 5, '#f4f6ff', 3); slab(ctx, x - hw * 0.72, TOP - 5, hw * 1.44, 5, 2, '#dfe3f2', 2.6);
      slab(ctx, x - hw - 4.5, ry, LAY.pw + 9, 10, 5, '#4cc3f0', 3);
      pip(ctx, x + f * (hw - 2), ry + 5, 2.4, run ? '#35c977' : '#9aa0bf', 1.3);
      if (run) glowAt(ctx, x + f * (hw - 2), ry + 5, 7, '53,201,119', 0.8);
      ctx.save(); ctx.beginPath(); ctx.moveTo(ox - 8.5, ry); ctx.quadraticCurveTo(ox, ry - 15, ox + 8.5, ry); ctx.closePath(); ctx.fillStyle = '#fff4b8'; ctx.fill(); ctx.clip();
      ctx.strokeStyle = 'rgba(242,174,0,.9)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); for (i = 0; i < 4; i++) { var rx = ox - 10 + ((i * 5 + sp) % 20); ctx.moveTo(rx, ry); ctx.lineTo(rx + 2, ry - 14); } ctx.stroke();
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(ox - 8.5, ry); ctx.quadraticCurveTo(ox, ry - 15, ox + 8.5, ry); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      if (run && !env.reduced) { ctx.strokeStyle = 'rgba(27,31,59,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); arcAt(ctx, ox, ry - 6, 15, Math.PI * 1.1, Math.PI * 1.35); arcAt(ctx, ox, ry - 6, 15, Math.PI * 1.65, Math.PI * 1.9); ctx.stroke(); }
    } else {                                                       // turbo: chrome, a hopper, blinking lights, a big red button
      slab(ctx, x - hw - 3, T, LAY.pw + 6, TOP - T, 7, CHROME, 3, 0.6, 0.35);
      for (i = 0; i < 3; i++) pip(ctx, x - 8 + i * 8, T + 5.5, 2.3, run && (env.reduced || (Math.floor(env.t * 9) + i) % 2) ? ['#ff6257', '#ffd83d', '#35c977'][i] : '#6b7194', 1.2);
      ctx.beginPath(); ctx.arc(x + f * (hw + 3), T + 7, 6 - (run ? 1.5 : 0), f > 0 ? -Math.PI / 2 : Math.PI / 2, f > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.closePath(); inked(ctx, '#ff6257', 2.2);
      if (run && !env.reduced) for (i = 0; i < 2; i++) {            // it puffs as it works
        var u = (env.t * 2.2 + i * 0.5) % 1;
        ctx.globalAlpha = 0.75 * (1 - u); pip(ctx, x - f * (hw + 6 + u * 7), T - 4 - u * 16, 2.5 + u * 3.5, '#ffffff', 0); ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }
  function hopperFront(ctx, env, run) {                            // turbo's glass hopper, drawn over the lemons inside it
    var x = LAY.px, T = LAY.T, sh = run && !env.reduced ? Math.sin(env.t * 70) * 1.1 : 0, j = run && !env.reduced ? Math.sin(env.t * 23) * 1.4 : 0;
    lemonShape(ctx, x - 5 + sh, T - 8 - Math.abs(j), 5.6, 4.6, 0.5); lemonShape(ctx, x + 5 + sh, T - 15 + j, 5.6, 4.6, -0.4);
    ctx.beginPath(); ctx.moveTo(x - 15 + sh, T - 26); ctx.lineTo(x + 15 + sh, T - 26); ctx.lineTo(x + 6 + sh, T); ctx.lineTo(x - 6 + sh, T); ctx.closePath();
    ctx.fillStyle = 'rgba(205,238,255,.42)'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
    glint(ctx, x - 9 + sh, T - 23, 13, 0.75);
  }

  /* ---- the food preparation: what the crew's hands, the lemons, the juicer, the pitcher and the cup do this frame ---- */
  var HALF = [{ on: 0, x: 0, y: 0, f: 0, sq: 0, sc: 1, h: 0 }, { on: 0, x: 0, y: 0, f: 0, sq: 0, sc: 1, h: 0 }];   // the two halves of the lemon being worked (h: in the far hand)
  var DOWN = Math.PI / 2, TAP = 0.3;
  /** the near hand's chop: the knife comes up off the board from u = a (a beat held high), strikes at b, lifts away at c and is back on the board by d.
      -> true once the lemon is in two */
  function chop(u, a, b, c, d) {
    var L = LAY, f = L.f, x = L.bd - f * 4, lie = L.bd + f * 13, up = TOP - 31, dn = TOP - 14, e;
    if (u < a || u >= d) return u >= d;
    PO.knife = 2;
    if (u < b) { e = ease((u - a) / (b - a - 0.012)); PO.vfx = SS.lerp(lie, x, e); PO.vfy = SS.lerp(TOP - 9, up, e); PO.ka = f * 1.45 * (1 - e); }
    else if (u < c) { e = Math.min(1, (u - b) / 0.014); PO.vfx = x; PO.vfy = SS.lerp(up, dn, e * e); PO.ka = 0; }                  // down, fast
    else { e = ease((u - c) / (d - c)); PO.vfx = SS.lerp(x, lie, e); PO.vfy = SS.lerp(dn, TOP - 9, e); PO.ka = f * 1.45 * e; }
    return u >= b;
  }
  /** the halves lying on the board after the cut: they rock apart, cut faces tipping up (e = how far, with a little overshoot) */
  function onBoard(h, i, e) {
    var f = LAY.f, s = i ? 1 : -1;
    h.on = 1; h.h = 0; h.x = LAY.bd - f * 4 + s * f * 3.6 * e; h.y = TOP - 9.5; h.sq = 0; h.sc = 1;
    h.f = (s * f < 0 ? 0 : Math.PI) + s * f * 0.7 * e;
  }
  /** a half in the far hand on its way somewhere: its cut face turns down as it goes (e 0..1) */
  function inHand(h, e, from) { h.on = 1; h.h = 1; h.x = 0; h.y = 1; h.sq = 0; h.sc = 1; h.f = SS.lerp(from, DOWN, ease(e)); }
  /** how far the body has to rise (+) or dip (-) for an arm from a shoulder at (sx, sy) to get a hand to (tx, ty) */
  function assist(tx, ty, sx, sy, reach) {
    var dx = tx - sx, m = Math.sqrt(Math.max(9, reach * reach - dx * dx)), dy = ty - sy;
    return dy < -m ? -m - dy : dy > m ? m - dy : 0;
  }
  /** where the customer being served will take the cup, in stand units -> TK (their hand comes up to TAKE_X, TAKE_Y of their height) */
  function takeAt(c) {
    var v = SS.view, l, H, sc, ss;
    if (!c || !v || !v.laneScale || !(v.scale > 0)) { TK.x = -108; TK.y = -66; return; }
    l = lookOf(c); H = W.CHAR_H * l.s; sc = v.laneScale(c.lane); ss = v.laneScale(W.STAND_LANE);
    TK.x = ((c.x - W.STAND_X) * v.scale + (TAKE_X * H + 2) * sc) / ss; TK.y = (v.laneY(c.lane) - v.laneY(W.STAND_LANE) + (TAKE_Y * H + 7) * sc) / ss;
  }
  /* Works out the pose for this frame. R: the followers (RIG live, IDLE in the preview). Sets PO.vxT / hxT / faceT, where the crew want
     to stand and face (the followers catch up over the next frames). */
  function posePlan(env, st, today, R, up) {
    var L = LAY, f = L.f, hw = L.pw / 2, sv = today && today.serving, P = today && today.pitcher, vx = R.vx, t = env.t, red = env.reduced, i, e, u, k, q, n, c, w;
    var helps = !!up.helper, d = R.face < 0 ? -1 : 1, home = L.home, hx = R.hx == null ? L.hx : R.hx, tap = tapT > 0 ? tapT / TAP : 0;
    var mx = L.ox + f * 3, my = L.oy - 6, dipX = home - f * 11, dipY = TOP + 15, bdX = L.bd - f * 4, bdY = TOP - 11, restY = V_SH + REACH - 2;
    PO.wl = PO.knife = PO.pr = PO.stream = PO.cup = PO.pour = PO.tail = PO.ice = PO.stir = PO.straw = PO.fill = PO.cupA = PO.wipe = 0; HALF[0].on = HALF[1].on = 0;
    PO.run = PO.drip = PO.fizz = false; PO.ring = -1; PO.slosh = 1.2 + 3 * tap; PO.expr = cheerT > 0 ? 'beam' : tap > 0.25 ? 'sour' : 'smile';
    PO.iceN = st && st.recipe && !(st.recipe.ice > 0) ? 0 : 3;
    PO.bx = L.px; PO.by = TOP; PO.a = 0; PO.vbob = 0; PO.hbob = 0; PO.vxT = home; PO.hxT = L.hx; PO.faceT = -f;
    PO.vfx = vx - d * 7; PO.vfy = restY; PO.vbx = vx + d * 9; PO.vby = restY - 1;      // at rest: arms loose at the sides
    PO.hfx = hx + 6; PO.hfy = L.hsh + L.hr - 1; PO.hbx = hx - 8; PO.hby = L.hsh + L.hr - 2;
    var base = P ? SS.clamp(P.cups / Math.max(1, P.max), 0, 1) : 0.85, lvl = base;
    if (R.vb >= 0 && P) {
      var jl = L.jl, vb = R.vb, A = HALF[0], B = HALF[1], fx0 = dipX, fy0 = dipY, sx0, sy0, sq = 0, sA = 0;
      n = LEMONS[jl]; q = Math.min(vb / 0.8, 0.9999) * n; u = vb < 0.8 ? q - Math.floor(q) : 1;
      PO.faceT = -f; PO.ring = P.brew; PO.fizz = true; PO.vfx = home + f * 7; PO.vbx = home - f * 9;
      sx0 = q < 1 ? home - f * 9 : jl === 3 ? home - f * 15 : fx0; sy0 = q < 1 ? restY - 1 : jl === 3 ? -104 : fy0;   // each lemon starts where the last one ended
      lvl = SS.lerp(base, Math.max(base, 0.93), ease(Math.min(1, vb / 0.8)));
      if (jl < 3) { PO.knife = 1; PO.ka = f * 1.45; }                // the knife lies on the board until it is wanted
      if (base < 0.08) PO.iceN = PO.iceN ? -1 : 0;                   // an empty pitcher has no ice in it yet (-1: on its way)
      K.length = 0;
      if (jl === 0 && vb < 0.8) {                                    // by hand: fetch, cut, then squeeze each half over the mouth
        K.push(0, sx0, sy0, 0.035, dipX, dipY, 0.1, bdX, bdY, 0.245, bdX, bdY, 0.32, mx, my, 0.58, mx, my, 0.645, dipX, dipY, 0.7, bdX + f * 7, bdY, 0.76, mx, my, 0.94, mx, my, 1, dipX, dipY);
        along(K, u, 9); PO.vbx = KF.x; PO.vby = KF.y;
        if (u >= 0.035 && u < 0.16) { PO.wl = u < 0.1 ? 2 : 1; PO.wx = bdX; PO.wy = TOP - 9.5; PO.wr = u < 0.1 ? (0.1 - u) * 40 * f : 0; }
        if (chop(u, 0.085, 0.16, 0.2, 0.26)) {
          e = SS.ease.outBack(seg(u, 0.16, 0.22));
          if (u < 0.245) onBoard(A, 0, e); else if (u < 0.645) inHand(A, seg(u, 0.245, 0.32), -f * 0.7 + (f > 0 ? 0 : Math.PI));
          if (u < 0.7) onBoard(B, 1, e); else inHand(B, seg(u, 0.7, 0.76), f * 0.7 + (f > 0 ? Math.PI : 0));
          sA = u < 0.6 ? seg(u, 0.32, 0.58) : seg(u, 0.76, 0.94);
          if (sA > 0 && sA < 1) {                                    // two good squeezes a half: the hand closes, the half gives, the juice runs
            sq = Math.pow(Math.sin(Math.PI * ((sA * 2) % 1)), 2); c = u < 0.6 ? A : B;
            c.sq = 0.2 + 0.6 * Math.max(sq, tap); c.sc = 1 - 0.14 * sA; PO.vby += 2.2 * sq;
            PO.stream = Math.max(sq > 0.18 ? 0.8 + 2.6 * sq : 0, tap * 4); PO.drip = !PO.stream; PO.sfx = mx; PO.sfy = my + 7;
          }
        }
      } else if (jl === 1 && vb < 0.8) {                             // hand press: a half on the cone, then the lever comes down on it
        var cy1 = L.rim - 27;
        knob(0, KN);
        K.push(0, sx0, sy0, 0.03, dipX, dipY, 0.08, bdX, bdY, 0.145, bdX, bdY, 0.235, L.ox, cy1, 0.25, L.ox, cy1, 0.3, KN.x, KN.y, 0.52, KN.x, KN.y, 0.56, L.ox, cy1, 0.615, dipX, dipY,
          0.66, bdX + f * 7, bdY, 0.715, L.ox, cy1, 0.73, L.ox, cy1, 0.77, KN.x, KN.y, 0.93, KN.x, KN.y, 0.96, L.ox, cy1, 1, dipX, dipY);
        along(K, u, 7); PO.vbx = KF.x; PO.vby = KF.y;
        if (u >= 0.03 && u < 0.1) { PO.wl = u < 0.08 ? 2 : 1; PO.wx = bdX; PO.wy = TOP - 9.5; PO.wr = u < 0.08 ? (0.08 - u) * 50 * f : 0; }
        PO.pr = u < 0.52 ? (u < 0.37 ? Math.pow(seg(u, 0.3, 0.37), 2) : 1 - ease(seg(u, 0.44, 0.52))) : u < 0.83 ? Math.pow(seg(u, 0.77, 0.83), 2) : 1 - ease(seg(u, 0.87, 0.93));
        if (tap) PO.pr = Math.max(PO.pr, Math.min(1, tap * 1.6));
        if ((u >= 0.3 && u < 0.52) || (u >= 0.77 && u < 0.93)) { knob(PO.pr, KN); PO.vbx = KN.x; PO.vby = KN.y; }
        if (chop(u, 0.04, 0.1, 0.125, 0.19)) {
          e = SS.ease.outBack(seg(u, 0.1, 0.14));
          if (u < 0.145) onBoard(A, 0, e); else if (u < 0.235) inHand(A, seg(u, 0.145, 0.235), -f * 0.7 + (f > 0 ? 0 : Math.PI));
          else if (u < 0.56) { A.on = 1; A.h = 0; A.x = L.ox; A.y = L.rim - 18 + 2.5 * PO.pr; A.f = DOWN; A.sq = 0.75 * PO.pr; A.sc = 1; }
          else if (u < 0.615) { inHand(A, 1, DOWN); A.sq = 0.6; }
          if (u < 0.66) onBoard(B, 1, e); else if (u < 0.715) inHand(B, seg(u, 0.66, 0.715), f * 0.7 + (f > 0 ? Math.PI : 0));
          else if (u < 0.96) { B.on = 1; B.h = 0; B.x = L.ox; B.y = L.rim - 18 + 2.5 * PO.pr; B.f = DOWN; B.sq = 0.75 * PO.pr; B.sc = 1; }
          else { inHand(B, 1, DOWN); B.sq = 0.6; }
        }
        if (PO.pr > 0.25) { PO.stream = 0.8 + 2.2 * PO.pr; PO.sfx = L.ox; PO.sfy = L.rim - 4; }
      } else if (jl === 2 && vb < 0.8) {                             // electric: each half is pushed down on the spinning reamer
        var ry = L.rim - 25, on = (u >= 0.25 && u < 0.53) || (u >= 0.715 && u < 0.945);
        K.push(0, sx0, sy0, 0.03, dipX, dipY, 0.085, bdX, bdY, 0.15, bdX, bdY, 0.25, L.ox, ry, 0.53, L.ox, ry, 0.59, dipX, dipY, 0.635, bdX + f * 7, bdY, 0.715, L.ox, ry, 0.945, L.ox, ry, 1, dipX, dipY);
        along(K, u, 8); PO.vbx = KF.x; PO.vby = KF.y;
        if (u >= 0.03 && u < 0.11) { PO.wl = u < 0.085 ? 2 : 1; PO.wx = bdX; PO.wy = TOP - 9.5; PO.wr = u < 0.085 ? (0.085 - u) * 50 * f : 0; }
        if (chop(u, 0.045, 0.11, 0.135, 0.2)) {
          e = SS.ease.outBack(seg(u, 0.11, 0.15)); sA = u < 0.6 ? seg(u, 0.25, 0.53) : seg(u, 0.715, 0.945);
          if (u < 0.15) onBoard(A, 0, e); else if (u < 0.25) inHand(A, seg(u, 0.15, 0.25), -f * 0.7 + (f > 0 ? 0 : Math.PI));
          else if (u < 0.59) { inHand(A, 1, DOWN); A.sq = 0.2 + 0.5 * sA; A.sc = 1 - 0.28 * sA; }
          if (u < 0.635) onBoard(B, 1, e); else if (u < 0.715) inHand(B, seg(u, 0.635, 0.715), f * 0.7 + (f > 0 ? Math.PI : 0));
          else { inHand(B, 1, DOWN); B.sq = 0.2 + 0.5 * sA; B.sc = 1 - 0.28 * sA; }
        }
        if (on) { PO.vby += 3 * sA + (red ? 0 : Math.sin(t * 60) * 0.5); PO.stream = 3.4; PO.sfx = L.ox; PO.sfy = L.rim - 3; }
        PO.run = on || tap > 0;
      } else if (jl === 3 && vb < 0.8) {                             // turbo: whole lemons lobbed into the hopper, a hand on the big red button
        var tx = home - f * 15, ty = -108, hpx = L.px, hpy = L.T - 26;
        K.push(0, sx0, sy0, 0.12, dipX, dipY, 0.4, tx, ty, 0.5, tx - f * 4, ty - 9, 0.64, tx, ty + 4, 1, tx, ty + 4);
        along(K, u, 5); PO.vbx = KF.x; PO.vby = KF.y;
        if (u >= 0.12 && u < 0.47) { PO.wl = 2; PO.wr = u * 6 * f; }
        else if (u >= 0.47) {                                        // in the air, then down the hopper
          e = seg(u, 0.47, 0.88); k = seg(u, 0.88, 1);
          PO.wl = 1; PO.wx = SS.lerp(tx - f * 4, hpx, e); PO.wy = SS.lerp(ty - 14, hpy, e) - 20 * Math.sin(Math.PI * e) + 12 * k; PO.wr = u * 14 * f; if (k >= 1) PO.wl = 0;
        }
        PO.vfx = L.px + f * (hw + 8); PO.vfy = L.T + 7 + (tap ? 1.5 : 0); PO.run = true; PO.stream = 4.4 + tap; PO.sfx = L.ox; PO.sfy = L.rim - 2;
      } else {                                                       // the batch is in: ice, then a stir (a swirl of the pitcher under a juicer)
        w = PO.iceN ? 0.88 : 0.82;
        if (jl === 0) {
          K.push(0.8, fx0, fy0, 0.8 + (w - 0.8) * 0.45, dipX, dipY, w, L.ox + f * 2, L.rim - 16);
          along(K, vb, 8); PO.vbx = KF.x; PO.vby = KF.y;
          if (vb > 0.8 + (w - 0.8) * 0.45) {                         // a long spoon, round and round
            PO.stir = 1; k = red ? 0.6 : (vb - w) * 46 + t * 3; e = ease(seg(vb, w - 0.035, w));
            PO.spx = SS.lerp(PO.vbx, L.px + 6 * Math.cos(k), e); PO.spy = SS.lerp(PO.vby + 24, TOP - 5 - 1.5 * Math.sin(k), e);
            if (vb >= w) { PO.vbx -= 3.5 * Math.cos(k); PO.vby += 1.4 * Math.sin(k); PO.slosh = 2.6; }
          }
        } else {
          rotPt(f * (hw + 7.5), -L.ph * 0.53, 0, GRIPPT);
          e = ease(seg(vb, 0.8, w)) * (1 - ease(seg(vb, 0.975, 1)));
          PO.vbx = SS.lerp(jl === 3 ? home - f * 15 : fx0, L.px + GRIPPT.x, e); PO.vby = SS.lerp(jl === 3 ? -104 : fy0, TOP + GRIPPT.y, e);
          if (vb >= w && !red) { PO.a = f * 0.07 * Math.sin((vb - w) * 70) * Math.sin(Math.PI * seg(vb, w, 0.985)); PO.slosh = 3; rotPt(f * (hw + 7.5), -L.ph * 0.53, PO.a, GRIPPT); PO.vbx = L.px + GRIPPT.x; PO.vby = TOP + GRIPPT.y; }
          if (jl === 3) { PO.vfx = L.px + f * (hw + 8); PO.vfy = L.T + 7; PO.run = vb < 0.84; if (PO.run) { PO.stream = 4.4 * (1 - seg(vb, 0.8, 0.84)); PO.sfx = L.ox; PO.sfy = L.rim - 2; } }
        }
        if (PO.iceN) {                                               // three cubes, flicked up by the near hand, plop in one after the other
          n = PO.iceN > 0 ? 3 : 0;
          for (i = 0; i < 3; i++) {
            c = ICE[i]; c.s = (vb - (0.8 + i * 0.025)) / 0.055;
            if (c.s >= 0 && c.s < 1) { c.x = SS.lerp(home - f * 6, L.px + (i - 1) * 4, c.s); c.y = SS.lerp(-100, L.rim + 2, c.s) - 26 * Math.sin(Math.PI * c.s * 0.92); }
            if (c.s >= 1 && n < 3) n++;
          }
          PO.ice = 1; PO.iceN = Math.min(3, n); lvl = Math.min(1, lvl + 0.022 * PO.iceN);
          if (jl !== 3 && vb < 0.9) { e = Math.sin(Math.PI * seg(vb, 0.79, 0.9)); PO.vfx = SS.lerp(PO.vfx, home - f * 4, e); PO.vfy = SS.lerp(PO.vfy, -99 - (red ? 0 : 5 * Math.abs(Math.sin((vb - 0.8) / 0.025 * Math.PI))), e); }
        }
        if (tap) PO.run = jl >= 2;
      }
      if (tap && !PO.stream && jl >= 1 && vb < 0.8) { PO.stream = 3 * tap; PO.sfx = L.ox; PO.sfy = L.rim - 3; }
      if (PO.iceN < 0) PO.iceN = 0;
    } else if (sv && P) {
      var p = SS.clamp(sv.p, 0, 1), qty = 1, cs = today.customers, cu = null, fill = ease((p - 0.28) / 0.44), cx = L.cx, ex = L.ex, g, g2, x0, tw = L.pl === 1 ? hw - 4 : hw, tilt;
      for (i = 0; cs && i < cs.length; i++) if (cs[i].id === sv.id) { cu = cs[i]; qty = cu.qty || 1; break; }
      lvl = Math.max(0, base - qty / Math.max(1, P.max) * fill);
      takeAt(cu);
      // the pitcher: a wind-up the other way, up and over, the pour (deeper as it empties), back down, and a rock as it lands
      tilt = 0.8 + 0.3 * (1 - lvl) + 0.08 * seg(p, 0.26, 0.72);
      e = ease(seg(p, 0.14, 0.26)) * (1 - ease(seg(p, 0.72, 0.84)));
      k = red ? 0 : Math.sin(Math.PI * seg(p, 0.09, 0.15)) * 0.07 - Math.sin(Math.PI * seg(p, 0.84, 0.93)) * 0.05;
      PO.a = -f * (tilt * e - k); PO.bx = L.px + f * L.pull * e; PO.by = TOP - L.lift * e - 5 * Math.sin(Math.PI * e);
      rotPt(f * (hw + 7.5), -L.ph * 0.53, PO.a, GRIPPT); GRIPPT.x += PO.bx; GRIPPT.y += PO.by;
      q = ease(seg(p, 0.03, 0.12)) * (1 - ease(seg(p, 0.85, 0.93)));                  // the far hand: to the handle, through the pour, and off once it is down
      PO.faceT = -f; PO.vbx = SS.lerp(home - f * 9, GRIPPT.x, q); PO.vby = SS.lerp(restY - 1, GRIPPT.y, q); PO.vfx = home + f * 7;
      w = Math.sqrt(Math.max(64, REACH * REACH * 0.9 - Math.pow(Math.max(-22, Math.min(22, GRIPPT.y - V_SH)), 2)));
      if (p < 0.86) PO.vxT = f > 0 ? Math.min(home + 3, GRIPPT.x + 5.7 + w) : Math.max(home - 3, GRIPPT.x - 5.7 - w);   // near enough for the arm, never behind the pitcher
      if (p >= 0.27 && p < 0.745) {
        rotPt(-f * (tw + 5), -L.ph + 1, PO.a, SPOUT); PO.pour = Math.max(0.02, ease(seg(p, 0.27, 0.31))); PO.tail = seg(p, 0.7, 0.745);
        PO.sx = SPOUT.x + PO.bx; PO.sy = SPOUT.y + PO.by; PO.fizz = true; PO.slosh = 2.2;
      }
      PO.cup = 1; PO.fill = fill; PO.straw = ease(seg(p, 0.75, 0.82));
      g = seg(p, 0.86, 1); g2 = seg(g, 0.58, 1);
      if (helps) {                                                   // the helper sets a cup down from the stack, pops the straw in and passes it along
        e = ease(seg(p, 0, 0.12)); PO.cupX = SS.lerp(L.stack + 4, cx, e); PO.cupY = SS.lerp(TOP - 19, TOP, e) - 9 * Math.sin(Math.PI * e);
        q = 1 - ease(seg(p, 0.12, 0.2)); PO.hfx = SS.lerp(PO.hfx, PO.cupX + f * 6, q); PO.hfy = SS.lerp(PO.hfy, PO.cupY - 9, q);
        q = Math.sin(Math.PI * seg(p, 0.7, 0.84)); PO.hfx = SS.lerp(PO.hfx, cx + 9, q); PO.hfy = SS.lerp(PO.hfy, TOP - 27, q);
        q = ease(seg(p, 0.82, 0.88)); PO.hxT = L.hx - 9 * ease(g);
      } else {                                                       // alone: a cup comes up in the near hand and is slid along to its spot
        x0 = home - f * 17; e = SS.ease.outCubic(seg(p, 0.05, 0.16));
        PO.cupX = SS.lerp(x0, cx, e); PO.cupY = TOP + 20 * (1 - ease(seg(p, 0, 0.05)));
        q = 1 - ease(seg(p, 0.07, 0.15)); PO.vfx = SS.lerp(PO.vfx, SS.lerp(x0 + f * 6, x0 - f * 3, seg(p, 0.05, 0.08)), q); PO.vfy = SS.lerp(PO.vfy, PO.cupY - 8, q);
        q = 0;
        if (p >= 0.82) PO.vxT = f > 0 ? cx + 20 : cx - 12;                               // then round behind the pitcher to send it off
      }
      if (g > 0) {                                                   // along the counter to its end, then down into the customer's hand
        e = ease(seg(g, 0, 0.6)); PO.cupX = SS.lerp(cx, ex, e); PO.cupY = TOP - (helps ? 3 * Math.sin(Math.PI * e) : 0);
        if (g2 > 0) {
          e = ease(g2); k = 1 - e; w = (ex + TK.x) / 2 - 3;
          PO.cupX = k * k * ex + 2 * k * e * w + e * e * TK.x; PO.cupY = k * k * TOP + 2 * k * e * (TOP - 8) + e * e * TK.y; PO.cupA = -0.14 * Math.sin(Math.PI * e);
        }
      }
      if (p >= 0.84) {                                               // a hand goes with it as far as an arm can
        if (helps) { PO.hfx = SS.lerp(PO.hfx, PO.cupX + 7, q); PO.hfy = SS.lerp(PO.hfy, PO.cupY - 9, q); }
        else { q = ease(seg(p, 0.84, 0.88)) * (1 - ease(seg(g, 0.5, 0.75))); PO.vbx = SS.lerp(PO.vbx, PO.cupX + 7, q); PO.vby = SS.lerp(PO.vby, PO.cupY - 9, q); }
      }
      if (tap) PO.slosh = 3;
    } else if (!red && today) {                                       // nothing to do: now and then the vendor wipes the board down
      e = hump((t * 0.085 + 0.3) % 1, 0, 0.16, 0.035);
      if (e > 0) { PO.vfx = SS.lerp(PO.vfx, L.bd + f * 2 + Math.sin(t * 7) * 7, e); PO.vfy = SS.lerp(PO.vfy, TOP - 9, e); PO.wipe = e; }
    }
    PO.lvl = lvl;
    if (cheerT > 0 && R.vb < 0) {                                  // a sale: a little fist pump
      k = Math.sin(cheerT / 0.45 * Math.PI);
      if (!sv) { PO.vbx = vx + d * 9; PO.vby = -138 - 14 * k; PO.vbob = k * 3; }
      if (up.helper && !sv) { PO.hbx = hx - 9; PO.hby = L.hsh - 12 - 12 * k; PO.hbob = k * 3; }
    }
    // the body helps a hand that has far to go: up on tiptoe for something high, a dip of the shoulders for something low on the counter
    k = assist(PO.vbx, PO.vby, vx + d * 5.7, V_SH, REACH - 0.8); if (!k) k = assist(PO.vfx, PO.vfy, vx - d * 4.7, V_SH, REACH - 0.8);
    PO.vbob += SS.clamp(k, -7, 16);
    if (up.helper) { k = assist(PO.hfx, PO.hfy, hx + 0.05 * W.CHAR_H * L.hl.s, L.hsh, L.hr); PO.hbob += SS.clamp(k, -6, 8); }
    return PO;
  }

  /* The crew behind the counter (drawn before the counter so it hides their legs and anything they reach down for). */
  function drawCrew(ctx, env, up, R) {
    var br = env.reduced ? 0 : env.t * 2, red = env.reduced;
    if (up.helper) crew(ctx, LAY.hl, R.hx == null ? LAY.hx : R.hx, LAY.hfeet, -1, PO.hbob, br + 2, PO.hfx, PO.hfy, PO.hbx, PO.hby, cheerT > 0 ? 'beam' : 'smile', !red && (env.t + 0.4) % 4.3 < 0.13, H_AT);
    crew(ctx, VENDOR, R.vx, V_FEET, R.face, PO.vbob, br, PO.vfx, PO.vfy, PO.vbx, PO.vby, PO.expr, !red && (env.t + 1.3) % 3.7 < 0.13, V_AT);
  }

  /* Small things that live on the counter, each a sprite around its own foot at (0, 0). */
  function stackArt(q) {                                    // spare cups on a little riser at the back of the counter: a cup sliding by passes in front
    slab(q, -12, -7, 27, 7, 2, WOOD, 2.4);
    for (var i = 0; i < 3; i++) cup(q, -1 + i * 2.5, -7 - i * 4, 0, 0, '#ffffff', 0);
  }
  function bellArt(q) {
    slab(q, -8.5, -3.4, 17, 3.6, 1.8, CHROME, 2.2);
    q.beginPath(); q.arc(0, -3.4, 9.4, Math.PI, 0); q.closePath(); q.fillStyle = SQZ; q.fill();
    q.save(); q.clip(); q.fillStyle = ART.pal.lemonDeep; q.fillRect(3.5, -14, 8, 12); q.fillStyle = 'rgba(255,255,255,.75)'; q.beginPath(); q.ellipse(-4, -8.6, 1.8, 3, 0.5, 0, TAU); q.fill(); q.restore();
    q.beginPath(); q.arc(0, -3.4, 9.4, Math.PI, 0); q.closePath(); q.strokeStyle = INK; q.lineWidth = 2.6; q.stroke();
    pip(q, 0, -13.6, 2.3, INK, 0);
  }
  function jarArt(q, lv) {                                   // the tip jar: glass with a few coins, or (level 2) gold
    rr(q, -9, -22, 18, 22, 5);
    if (lv >= 2) { q.fillStyle = goldFill(q, -22, 0); q.fill(); q.strokeStyle = INK; q.lineWidth = 2.6; q.stroke(); star(q, 0, -10.5, 5.2, '#fff4c4'); }
    else {
      q.fillStyle = 'rgba(232,248,255,.8)'; q.fill();
      q.fillStyle = '#f2ae00'; q.strokeStyle = INK; q.lineWidth = 1.2;
      q.beginPath(); q.ellipse(-2.5, -3.4, 5, 2.1, 0, 0, TAU); q.fill(); q.stroke(); q.beginPath(); q.ellipse(2.4, -6.4, 4.6, 2, 0.2, 0, TAU); q.fill(); q.stroke();
      q.fillStyle = SQZ; q.beginPath(); q.ellipse(-1.6, -9.6, 4.4, 1.9, -0.25, 0, TAU); q.fill(); q.stroke();
      rr(q, -9, -22, 18, 22, 5); q.strokeStyle = INK; q.lineWidth = 2.6; q.stroke();
    }
    glint(q, -4.6, -18, 9, 0.75);
    slab(q, -7.5, -26, 15, 5, 2, lv >= 2 ? ART.pal.goldDeep : CHROME, 2.2); rr(q, -3.5, -24.4, 7, 1.7, 0.8); q.fillStyle = INK; q.fill();
  }
  function boardArt(q) { slab(q, -14, -3.8, 28, 3.8, 1.7, WOOD, 2.2); pip(q, 10.5, -1.9, 1, 'rgba(27,31,59,.5)', 0); }
  function lampArt(q, on) {                                   // a little lamp on its cord, foot at the top of the cord
    q.strokeStyle = INK; q.lineWidth = 1.8; q.beginPath(); q.moveTo(0, 0); q.lineTo(0, 8); q.stroke();
    pip(q, 0, 16.5, 3.6, on ? '#fff8d6' : '#f1e8c8', 1.6);
    q.beginPath(); q.moveTo(-3, 7); q.lineTo(3, 7); q.lineTo(7.5, 15.5); q.lineTo(-7.5, 15.5); q.closePath(); q.fillStyle = '#ff6257'; q.fill(); sheen(q, -7.5, 7, 15, 8.5, '#ff6257');
    q.beginPath(); q.moveTo(-3, 7); q.lineTo(3, 7); q.lineTo(7.5, 15.5); q.lineTo(-7.5, 15.5); q.closePath(); q.strokeStyle = INK; q.lineWidth = 2.2; q.stroke();
  }
  /** the stand's own light: a lamp under the shade (on a hook where there is none), warm on everything after dark */
  function lamp(ctx, env, night, hang, post) {
    var f = LAY.f, on = night > 0.3, x, y;
    if (hang.kind === 'umb') { x = UMB_X + 11; y = -193; limb(ctx, UMB_X, y, x, y, 2, CHROME); }
    else if (hang.kind) { x = -f * (hang.kind === 'awn' ? 91 : 88.2); y = hang.drip - 3; }   // from the end scallop, clear of the helper's cap
    else { x = f * 86; y = -162; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(f * 95, -78); ctx.lineTo(f * 95, -160); ctx.quadraticCurveTo(f * 95, -168, x, -164); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = post; ctx.lineWidth = 2.2; ctx.stroke(); }
    if (night > 0.05) glowAt(ctx, x, y + 17, 54, '255,206,130', 0.95 * night);
    ctx.save(); ctx.translate(x, y); put(ctx, kit(null, 'lamp' + (on ? 1 : 0), -9, -1, 9, 22, lampArt, on)); ctx.restore();
  }
  /** the pour: the piece from t0 to t1 of a curve that leaves the lip sideways at (x0, y0) and falls into the cup at (x1, y1) */
  function pourStream(ctx, env, x0, y0, x1, y1, t0, t1, w, col) {
    var cx = x1 + (env.reduced ? 0 : Math.sin(env.t * 27) * 0.5), cy = y0 - 1, a = 1 - t0, b = 1 - t1;
    var ax = a * a * x0 + 2 * a * t0 * cx + t0 * t0 * x1, ay = a * a * y0 + 2 * a * t0 * cy + t0 * t0 * y1, bx = b * b * x0 + 2 * b * t1 * cx + t1 * t1 * x1, by = b * b * y0 + 2 * b * t1 * cy + t1 * t1 * y1;
    var mx = a * b * x0 + (a * t1 + t0 * b) * cx + t0 * t1 * x1, my = a * b * y0 + (a * t1 + t0 * b) * cy + t0 * t1 * y1;
    if (t1 - t0 < 0.02) return;
    w *= Math.min(1, 0.45 + (t1 - t0) * 2);
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by);
    ctx.strokeStyle = INK; ctx.lineWidth = w + 2.8; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = w * 0.3; ctx.beginPath(); ctx.moveTo(ax, ay - w * 0.22); ctx.quadraticCurveTo(mx, my - w * 0.22, bx - w * 0.2, by); ctx.stroke();
  }
  /* On the counter: the cups, bell, tip jar and board, the juicer, the pitcher, and whatever is in the crew's hands. */
  function drawCounterTop(ctx, env, st, up, fl, R) {
    var L = LAY, f = L.f, hw = L.pw / 2, q, red = env.reduced, col = fl.color, surf = TOP - (L.ph - 5) * Math.min(1, PO.lvl), i, h, c, k, x, y, e;
    ctx.save(); ctx.translate(0, TOP);
    put(ctx, kit(null, 'stack', -14, -38, 17, 2, stackArt), L.stack);
    ctx.save(); ctx.translate(L.bell, 0); if (bellT > 0 && !red) ctx.rotate(Math.sin(bellT * 26) * 0.5 * bellT);
    put(ctx, kit(null, 'bell', -11, -18, 11, 2, bellArt)); ctx.restore();
    if (bellT > 0.5 && !red) { ctx.strokeStyle = 'rgba(27,31,59,.55)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); arcAt(ctx, L.bell, -8, 15, Math.PI * 1.12, Math.PI * 1.36); arcAt(ctx, L.bell, -8, 15, Math.PI * 1.64, Math.PI * 1.88); ctx.stroke(); }
    if (up.tipjar) put(ctx, kit(null, 'jar' + (up.tipjar >= 2 ? 2 : 1), -11, -28, 11, 2, jarArt, up.tipjar | 0), L.tip);
    if (L.jl < 3) put(ctx, kit(null, 'board', -16, -6, 16, 2, boardArt), L.bd);
    ctx.restore();
    if (PO.knife === 1) knife(ctx, L.bd + f * 13, TOP - 4.6, f * 1.45, 1);
    if (PO.wipe > 0.05) { rr(ctx, V_AT.fx - 6, V_AT.fy + 2, 12, 6, 2.5); inked(ctx, '#ffffff', 2); }                   // the cloth
    if (L.jl >= 2) juicer(ctx, env, PO.pr, PO.run);
    if (PO.stir === 1) { limb(ctx, V_AT.bx, V_AT.by - 3, PO.spx, PO.spy, 2.6, WOOD); ctx.beginPath(); ctx.ellipse(PO.spx, PO.spy, 3.6, 2.4, 0.4, 0, TAU); inked(ctx, WOOD, 1.8); }
    if (PO.stream > 0.1) {
      streamTo(ctx, env, PO.sfx, PO.sfy, PO.sfx, surf, PO.stream, col);
      if (!red) for (i = -1; i <= 1; i += 2) { k = (env.t * 3.3 + (i + 1) * 0.31) % 1; droplet(ctx, PO.sfx + i * (2 + 5 * k), surf - 7 * Math.sin(Math.PI * k), 1.4 * (1 - k * 0.5), col); }   // it splashes where it lands
    }
    vessel(ctx, env, PO.bx, PO.by, PO.a, PO.lvl, col, PO.iceN, PO.slosh, PO.fizz);
    // lemons, halves, the knife in hand, ice on its way (anything below the counter top is behind the counter)
    ctx.save(); ctx.beginPath(); ctx.rect(-400, -600, 800, 600 + TOP + 1); ctx.clip();
    if (PO.wl) { x = PO.wl === 2 ? V_AT.bx : PO.wx; y = PO.wl === 2 ? V_AT.by - 4.5 : PO.wy; lemonShape(ctx, x, y, 7, 5.6, PO.wr); ctx.fillStyle = '#35c977'; ctx.beginPath(); ctx.arc(x + 6.4 * Math.cos(PO.wr), y + 6.4 * Math.sin(PO.wr), 1.5, 0, TAU); ctx.fill(); }
    for (i = 0; i < 2; i++) { h = HALF[i]; if (h.on) half(ctx, h.h ? V_AT.bx + h.x : h.x, h.h ? V_AT.by + h.y : h.y, h.f, h.sq, h.sc); }
    if (PO.knife === 2) knife(ctx, V_AT.fx, V_AT.fy + 2, PO.ka, 1);
    if (PO.ice) for (q = 0; q < 3; q++) {
      c = ICE[q];
      if (c.s >= 0 && c.s < 1) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.s * 4); rr(ctx, -4, -4, 8, 8, 2); ctx.fillStyle = 'rgba(225,246,255,.95)'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.fillRect(-2.4, -2.4, 2, 2); ctx.restore(); }
      else if (c.s >= 1 && c.s < 1.9 && !red) {               // plop
        k = (c.s - 1) / 0.9;
        for (i = -1; i <= 1; i += 2) droplet(ctx, L.px + (q - 1) * 4 + i * (3 + k * 8), L.rim - 2 - 12 * Math.sin(Math.PI * k), 1.9 * (1 - k * 0.5), col);
      }
    }
    ctx.restore();
    if (L.jl === 3) hopperFront(ctx, env, PO.run);
    if (PO.drip && !red) { k = (env.t * 3) % 1; droplet(ctx, PO.sfx, SS.lerp(PO.sfy, surf - 2, k * k), 1.9, col); }
    if (PO.cup) {
      ctx.save(); ctx.beginPath(); ctx.rect(-400, -600, 800, 1200); ctx.rect(-W.STAND_W / 2 - 8, TOP + 0.5, W.STAND_W + 16, 200); ctx.clip('evenodd');   // a cup coming up from under the counter is behind it
      y = PO.cupY - 1.5 - 13 * PO.fill;
      cup(ctx, PO.cupX, PO.cupY, PO.cupA, PO.fill, col, PO.straw);
      if (PO.pour > 0) {
        pourStream(ctx, env, PO.sx, PO.sy, PO.cupX + f * 0.5, y + 1, PO.tail, PO.pour, 3.4, col);
        if (PO.pour >= 1 && PO.tail < 0.6 && !red) for (i = -1; i <= 1; i += 2) { k = (env.t * 4 + (i + 1) * 0.27) % 1; droplet(ctx, PO.cupX + i * (1.5 + 4 * k), y - 6 * Math.sin(Math.PI * k), 1.2 * (1 - k * 0.5), col); }
      }
      ctx.restore();
    }
    if (tapT > 0 && !red) {                                  // a tap: juice flies at once, from the lemon, the juicer or the cup
      k = 1 - tapT / TAP; x = R.vb >= 0 ? L.ox : PO.cup ? PO.cupX : L.px; y = R.vb >= 0 ? L.rim - 4 : PO.cup ? PO.cupY - 19 : L.rim - 2; e = 1 - (1 - k) * (1 - k);
      ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      for (q = 0; q < 6; q++) { var an = -Math.PI / 2 + (q - 2.5) * 0.44; droplet(ctx, x + Math.cos(an) * 30 * e, y + Math.sin(an) * 27 * e + 40 * k * k, 2.5 * (1 - k * 0.45), col); }
      ctx.globalAlpha = 1;
    }
    if (PO.ring >= 0) {                                    // batch progress, and a nudge to tap the stand
      x = L.home + f * 36; y = -150; k = SS.clamp(PO.ring, 0, 1);
      if (!red) { ctx.strokeStyle = 'rgba(255,216,61,' + (0.45 + 0.45 * Math.sin(env.t * 6)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 17.5 + Math.sin(env.t * 6) * 1.6, 0, TAU); ctx.stroke(); }
      pip(ctx, x, y, 12.5, '#ffffff', 2.6);
      ctx.strokeStyle = ART.pal.inkFaint; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke();
      ctx.lineCap = 'round'; ctx.strokeStyle = '#35c977'; ctx.beginPath(); ctx.arc(x, y, 8, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, k)); ctx.stroke();
      lemonShape(ctx, x, y, 3.6, 2.9, -0.4);
    }
  }
  /* Rain: beads swell on the edge of the shade, fall and splash on the counter or the pavement; the counter top shines and runs. */
  function drips(ctx, env, wet, hang) {
    if (!hang.kind || env.reduced) return;
    var hw = W.STAND_W / 2, n = hang.kind === 'umb' ? 7 : 8, i, x, u, y0 = hang.drip, y1, e, r;
    ctx.fillStyle = 'rgba(222,240,255,' + (0.55 + 0.4 * wet) + ')'; ctx.strokeStyle = 'rgba(222,240,255,.9)'; ctx.lineWidth = 1.2;
    for (i = 0; i < n; i++) {
      if ((i * 5 + 2) % 3 === 0) continue;                    // not every point drips
      x = hang.kind === 'umb' ? umbX(i) : hang.kind === 'awn' ? -hw - 14 + (i + 0.5) * (W.STAND_W + 28) / 8 : -hw - 8 + (i * 1.25 + 0.5) * (W.STAND_W + 16) / 10;
      u = (env.t * (0.55 + 0.07 * (i % 3)) + i * 0.37) % 1; y1 = Math.abs(x) < hw + 8 ? TOP : 0;
      ctx.beginPath();
      if (u < 0.35) { r = 0.8 + 1.5 * u / 0.35; ctx.ellipse(x, y0 + r, r * 0.8, r, 0, 0, TAU); ctx.fill(); }
      else if (u < 0.85) { e = (u - 0.35) / 0.5; ctx.ellipse(x, y0 + (y1 - y0 - 3) * e * e, 1.3, 3.2, 0, 0, TAU); ctx.fill(); }
      else { e = (u - 0.85) / 0.15; ctx.globalAlpha = 1 - e; ctx.ellipse(x, y1 - 1, 2 + 6 * e, 0.8 + 1.6 * e, 0, Math.PI, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    }
  }
  function wetTop(ctx, wet) {
    var hw = W.STAND_W / 2, i, x;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.42 * wet) + ')';
    rr(ctx, -hw + 4, -80.4, 36, 2.6, 1.3); ctx.fill(); rr(ctx, -20, -80.4, 24, 2.6, 1.3); ctx.fill(); rr(ctx, hw - 56, -80.4, 32, 2.6, 1.3); ctx.fill();
    ctx.strokeStyle = 'rgba(222,240,255,' + (0.6 * wet) + ')'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath();
    for (i = 0; i < 5; i++) { x = -hw + 14 + i * 37 + (i % 2) * 9; ctx.moveTo(x, -66.5); ctx.lineTo(x, -66.5 + 8 + (i * 7) % 11); }
    ctx.stroke();
  }

  /** moves the scene's followers toward what the sim says is happening (dt real seconds, 0 while paused) */
  function stepRig(dt, st, up) {
    if (!(dt > 0)) return;
    var td = st && st.phase === 'day' ? st.today : null, sp = (st && st.settings && st.settings.speed) || 1, R = RIG;
    var b = td && td.pitcher && td.pitcher.brew != null ? td.pitcher.brew : -1;
    if (b < 0) R.vb = -1;
    else R.vb = R.vb < 0 || b < R.vb ? b : R.vb + (b - R.vb) * (1 - Math.exp(-dt * 14 * sp));      // a tap jumps the batch on: the hands hurry after it, they do not teleport
    R.vx += ((R.tx != null ? R.tx : LAY.home) - R.vx) * (1 - Math.exp(-dt * 13 * sp));
    if (R.hx == null) R.hx = LAY.hx;
    R.hx += ((R.htx != null ? R.htx : LAY.hx) - R.hx) * (1 - Math.exp(-dt * 13 * sp));
    var tf = R.tf || -1;
    R.face = tf > R.face ? Math.min(tf, R.face + dt * 8 * sp) : Math.max(tf, R.face - dt * 8 * sp);
  }

  /* When the crew change jobs (a batch ends, a pour starts, the cup is gone) their hands ease across to the new pose over a fifth of a
     second instead of jumping; within a job the hands follow the plan exactly, so a chop stays a chop. */
  var HANDS = ['vfx', 'vfy', 'vbx', 'vby', 'hfx', 'hfy', 'hbx', 'hby', 'vbob', 'hbob'], HP = [], hMode = -1, hBlend = 0;
  function handsOver(env, st, today) {
    var md = RIG.vb >= 0 ? 1 : today && today.serving ? 2 : 0, dt = (env.dt || 0) * ((st && st.settings && st.settings.speed) || 1), k, i;
    if (md !== hMode) { hBlend = hMode < 0 || env.reduced ? 0 : 0.2; hMode = md; }
    if (hBlend > 0 && HP.length) { hBlend -= dt; k = 1 - Math.exp(-dt * 20); for (i = 0; i < HANDS.length; i++) PO[HANDS[i]] = HP[i] += (PO[HANDS[i]] - HP[i]) * k; }
    else for (i = 0; i < HANDS.length; i++) HP[i] = PO[HANDS[i]];
  }

  /* dl = how far right of the stand's centre the dealer's left edge is (stand units); props on the right stop short of
     him, and the cooler tucks in at the front when he stands close. */
  function zOfPx(px) { return px <= 1 ? 1 : px <= 1.5 ? 1.5 : px <= 2 ? 2 : px <= 2.6 ? 2.6 : px <= 3.4 ? 3.4 : 4.4; }
  function drawStand(ctx, view, env, st, dl) {
    var s = view.laneScale(W.STAND_LANE), x = view.toX(W.STAND_X), y = view.laneY(W.STAND_LANE), k = tapT > 0 ? 1 - tapT / TAP : pokeT > 0 ? 1 - pokeT / 0.16 : -1;
    // a tap lands at once: squashed on the very first frame, then it springs back through a small stretch
    var squash = k < 0 || env.reduced ? 0 : (tapT > 0 ? 0.07 : 0.035) * Math.exp(-3.2 * k) * Math.cos(k * 7.4) * (1 - k);
    var m = ctx.getTransform ? ctx.getTransform() : null;
    SZ = zOfPx(s * (m ? m.a : view.dpr || 1));
    ART.shadow(ctx, x, y + 2 * s, 236 * s, env);
    ctx.save(); ctx.translate(x, y); ctx.scale(s * (1 + squash), s * (1 - squash));
    standRig(ctx, env, st, standLook(st), dl, (view.x1 - W.STAND_X) * view.scale / s, st && st.today, true);
    ctx.restore();
    if (props.costumeX != null && env.dt > 0) {             // the suit waves while someone walks past it
      var cs = st && st.today && st.today.customers, wx = W.STAND_X + (props.costumeX + PROP_W.costume / 2) * s / view.scale, near = 0, i;
      for (i = 0; cs && i < cs.length; i++) if (cs[i].state === 'walk' && Math.abs(cs[i].x - wx) < 110) { near = 1; break; }
      suitWave += (near - suitWave) * (1 - Math.exp(-env.dt * 4));
    }
  }

  /* The whole stand at the origin. today: the live day (null in the customise preview); live: the scene's own
     animation state may be read (false for the preview, which must not disturb the scene). SZ is set by the caller. */
  function standRig(ctx, env, st, look, dl, vr, today, live) {
    var up = (st && st.upgrades) || NOUP, tier = TIER[SS.clamp(up.stand | 0, 0, 3)], hw = W.STAND_W / 2, LT = SS.light(env.dayT), night = LT.night;
    var fl = DATA.byId(DATA.flavors, (st && st.flavor) || 'classic') || DATA.flavors[0], wet = env.weather ? env.weather.wet || 0 : 0;
    var paint = opt('paint', look.paint), trim = opt('trim', look.trim), P = placeProps(up, look, dl, vr), c = COL, e, x;
    c.body = paint && paint.color || tier.body; c.pattern = paint && paint.pattern; c.painted = !!(paint && paint.color);
    c.goldLip = c.pattern === 'gold' && !(trim && trim.color);
    c.lip = trim && trim.color || (paint && paint.color ? ART.shade(paint.color, 0.32) : tier.top);
    c.trim = trim && trim.color || (paint && paint.color ? ART.shade(paint.color, 0.6) : tier.trim);
    c.post = trim && trim.color || tier.trim; c.key = '|' + (paint ? paint.id : '') + '|' + (trim ? trim.id : '');
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (has(look, 'balloons')) balloons(ctx, env);
    if (P.coolerX != null) { ART.shadow(ctx, P.coolerX + 23, 1, 50, env); e = kit(null, 'cool' + (up.cooler | 0), -5, -66, 51, 3, coolerArt, up.cooler | 0); ctx.save(); ctx.translate(P.coolerX, 0); wetTwin(ctx, e, wet); put(ctx, e); ctx.restore(); }
    if (P.speakerX != null) speaker(ctx, env, P.speakerX, up.speaker | 0, wet);
    if (P.sandwichX != null) { ART.shadow(ctx, P.sandwichX + 30, 1, 62, env); e = kit(null, 'sand' + (P.sandwichX > 0), -2, -68, 62, 3, sandwichArt, P.sandwichX > 0); ctx.save(); ctx.translate(P.sandwichX, 0); wetTwin(ctx, e, wet); put(ctx, e); ctx.restore(); }
    if (P.plantX != null) lemonTree(ctx, env, P.plantX, wet);
    if (P.menuX != null) menuBoard(ctx, env, P.menuX, st, fl, wet);
    if (P.cutoutX != null) cutout(ctx, env, P.cutoutX);
    if (P.fountainX != null) fountain(ctx, env, P.fountainX, fl);
    if (P.statueX != null) statue(ctx, env, P.statueX, night);
    if (P.costumeX != null) costume(ctx, env, P.costumeX, live ? suitWave : 0.5 + 0.5 * Math.sin(env.t * 0.7), P.costumeX > 0 ? -1 : 1);
    if ((up.sign | 0) >= 3) {                                // neon OPEN sign, glows after dark
      if (night > 0.3) glowAt(ctx, 0, -232, 90, '255,93,143', (0.6 + (env.reduced ? 0 : 0.06 * Math.sin(env.t * 11))) * night);
      kit(ctx, 'open' + (night > 0.3 ? 1 : 0), -48, -264, 48, -214, openArt, night > 0.3);
    }
    var hang = shadeOf(ctx, env, up, look, c, wet), strings = has(look, 'bunting') || has(look, 'lights');
    if (strings && hang.poles) { e = kit(null, 'pole' + c.post, -4, -184, 4, -74, poleArt, c.post); wetTwin(ctx, e, wet, -hang.x); wetTwin(ctx, e, wet, hang.x); put(ctx, e, -hang.x); put(ctx, e, hang.x); }
    layout(up, look);
    lamp(ctx, env, night, hang, c.post);
    var R = live ? RIG : IDLE;
    if (!live) { IDLE.vx = LAY.home; IDLE.hx = LAY.hx; }
    if (live) stepRig(env.dt, st, up);
    posePlan(env, st, today, R, up);
    if (live) { R.tx = PO.vxT; R.tf = PO.faceT; R.htx = PO.hxT; R.lvl += (PO.lvl - R.lvl) * (1 - Math.exp(-(env.dt || 0) * 16 * ((st && st.settings && st.settings.speed) || 1))); PO.lvl = R.lvl; handsOver(env, st, today); }
    if (LAY.jl === 1) juicer(ctx, env, PO.pr, PO.run);   // the hand press's lever comes out to the vendor's hand: behind them, so it never crosses a face
    drawCrew(ctx, env, up, R);
    if (has(look, 'bunting')) bunting(ctx, env, hang.x, hang.y);
    if (has(look, 'lights')) fairyLights(ctx, env, hang.x, hang.y + (has(look, 'bunting') ? 5 : 0), night);
    if (wet > 0.05) wetTwin(ctx, kit(null, 'ctr' + SS.clamp(up.stand | 0, 0, 3) + c.key, -hw - 12, -86, hw + 12, 18, counterArt, SS.clamp(up.stand | 0, 0, 3), c), wet);
    counter(ctx, env, up, c, night);
    if (wet > 0.05) wetTop(ctx, wet);
    if (has(look, 'flowers')) flowerBoxes(ctx, env, up);
    signBoard(ctx, env, look, up, night);
    if (st) priceTag(ctx, env, st, live);
    if (look.layout === 'showcase') put(ctx, kit(null, 'show', -32, -32, 32, 2, showcaseArt), 8);
    if (P.tuck) { ctx.save(); ctx.translate(-126, 0); ctx.scale(0.72, 0.72); put(ctx, kit(null, 'cool' + (up.cooler | 0), -5, -66, 51, 3, coolerArt, up.cooler | 0)); ctx.restore(); }
    var fr = st && st.franchise;
    if (fr && fr.level >= 1) plaque(ctx, env, (fr.level | 0) + 1, fr.level | 0);
    if (wet > 0.05) drips(ctx, env, wet, hang);
    drawCounterTop(ctx, env, st, up, fl, R);
    if (night > 0.05) glowAt(ctx, LAY.f * 8, -116, 140, '255,198,120', 0.34 * night);   // the lamp's warmth on the crew, the counter and the shade
    else if (LT.warm > 0.4) glowAt(ctx, -70, -120, 120, '255,190,110', 0.16 * (LT.warm - 0.4));   // golden hour catches the sunny side
    if (today && today.soldOut) soldOut(ctx);
  }
  function poleArt(q, col) { slab(q, -2.5, -182, 5, 106, 2.5, col, 2.6); pip(q, 0, -182, 3, col, 2); }

  /** the customise screen: the stand with the current upgrades and the given look, centred and scaled to fit w x h */
  function drawStandPreview(ctx, w, h, look, t) {
    var st = SS.state, up = (st && st.upgrades) || NOUP, tall = up.awning && (up.awning | 0) < 2 && (up.stand | 0) < 2 ? 312 : (up.sign | 0) >= 3 ? 268 : 232;   // the umbrella's crown (and finial) stands tallest
    var lk = look || standLook(st), d = lk.decor || [], left = d.indexOf('balloons') >= 0 ? 168 : 112, right = 112, k;
    var P = placeProps(up, lk, 1e9, 1e9);
    for (k in PROP_W) if (P[k + 'X'] != null) { left = Math.max(left, -P[k + 'X'] + 6); right = Math.max(right, P[k + 'X'] + PROP_W[k] + 6); }
    if (d.indexOf('costume') >= 0) tall = Math.max(tall, 132);
    var s = Math.min(w / (left + right), h / (tall + 24)), red = SS.reduced ? SS.reduced() : false, m = ctx.getTransform ? ctx.getTransform() : null;
    var env = { t: red ? 0 : t || 0, dt: 0, dayT: 0.42, wind: 0.25, reduced: red, weather: { wet: 0, heat: 0, cloud: 0, storm: 0 } };
    SZ = zOfPx(s * (m ? m.a : window.devicePixelRatio || 1));
    ctx.save();
    ctx.translate(w / 2 + (left - right) / 2 * s, h - 14 * s);
    ctx.scale(s, s);
    ART.shadow(ctx, 0, 2, 236, env);
    standRig(ctx, env, st, lk, 1e9, 1e9, null, false);
    ctx.restore();
  }

  /* A tip on the pavement: a gold coin that spins on its edge and bobs, and blinks before it goes. */
  function drawTips(ctx, view, env, tips) {
    for (var i = 0; i < tips.length; i++) {
      var t = tips[i];
      if (t.ttl < 1 && Math.sin(env.t * 30) < 0 && !env.reduced) continue;  // blink before it disappears
      var s = view.laneScale(t.lane), x = view.toX(t.x), bob = env.reduced ? 0.5 : Math.abs(Math.sin(env.t * 4 + t.id)), y = view.laneY(t.lane) - (10 + bob * 8) * s;
      var k = env.reduced ? 1 : Math.cos(env.t * 3 + t.id), wd = 10 * s * Math.max(0.22, Math.abs(k));
      ART.shadow(ctx, x, view.laneY(t.lane), (26 - 8 * bob) * s, env);
      ctx.beginPath(); ctx.ellipse(x, y, wd, 10 * s, 0, 0, TAU); ctx.fillStyle = '#ffd83d'; ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = ART.pal.lemonDeep; ctx.fillRect(x + wd * 0.25, y - 10 * s, wd, 20 * s); ctx.restore();              // the rim away from the sun
      ctx.beginPath(); ctx.ellipse(x, y, wd, 10 * s, 0, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      if (Math.abs(k) > 0.5) { ctx.beginPath(); ctx.ellipse(x, y, wd * 0.62, 6.2 * s, 0, 0, TAU); ctx.strokeStyle = 'rgba(176,122,0,.8)'; ctx.lineWidth = 1.4; ctx.stroke(); }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - wd * 0.35, y - 3.4 * s, 2 * s, 0, TAU); ctx.fill();
    }
  }

  /* ------------------------------------------------------------------ *
   * Dex the Dealer and his rolling trunk
   * ------------------------------------------------------------------ */
  /** is Dex here? Re-read a few times a second (and on his events), not every frame.
      When he is not, the last stock and layout are kept: his exit at closing still draws them. */
  function dexOn(st) {
    var now = performance.now(), ph = st && st.phase, info = null, on = false, offers = EMPTY, i, o, f, sh, sc, r, c;
    if (now - dex.at < 250) return dex.on;
    dex.at = now;
    if (ph === 'prep' || ph === 'day') {
      if (SS.Sim && SS.Sim.dealerInfo) { try { info = SS.Sim.dealerInfo(); } catch (e) { info = null; } }
      if (info) { on = !!info.present; offers = info.offers || EMPTY; }
      else if (st.dealer && st.dealer.day === st.day) { on = true; offers = st.dealer.offers || EMPTY; }
    }
    if (!(dex.on = on)) return false;
    dex.offers = offers; dex.edge = 1e9; dex.hudL = 1e9; dex.hudB = -1e9;
    dex.cols.length = 0; dex.sold = dex.offers.length > 0; dex.lim = false;
    for (i = 0; i < dex.offers.length; i++) {
      o = dex.offers[i] || {};
      f = DATA.byId(o.kind === 'limited' ? DATA.flavors : DATA.boosts || EMPTY, o.id);
      dex.cols.push(o.color || (f && f.color) || '#ffd83d');
      if (!o.sold) dex.sold = false;
      if (o.kind !== 'boost' && !o.sold) dex.lim = true;    // a limited flavor or a limited item
    }
    sh = document.getElementById('sheet'); sc = document.getElementById('scene');      // a sheet docked on the right hides that part of the scene
    if (sh && sc && !sh.hidden && sh.dataset.mode !== 'center') {
      r = sh.getBoundingClientRect(); c = sc.getBoundingClientRect();
      if (r.width && r.height && r.width < c.width * 0.8) dex.edge = r.left - c.left;
    }
    sh = document.querySelectorAll('#hud > .hud-stats, #hud > .hud-deals');        // the pills over the top right of the scene
    for (i = 0; sc && i < sh.length; i++) {
      r = sh[i].getBoundingClientRect(); c = sc.getBoundingClientRect();
      if (r.width && r.height) { dex.hudL = Math.min(dex.hudL, r.left - c.left); dex.hudB = Math.max(dex.hudB, r.bottom - c.top); }
    }
    return true;
  }
  /** where Dex and his trunk stand, in screen px. Beside the stand when there is room; on narrow
      screens he shrinks a little, stays fully on screen and the trunk tucks in behind him. */
  function dexLayout(view) {
    var s = view.laneScale(W.DEALER_LANE), ls = view.laneScale(W.STAND_LANE), sx = view.toX(W.STAND_X), xw = view.toX(W.DEALER_X);
    var edge = Math.min(view.w, dex.edge) - 3, y = view.laneY(W.DEALER_LANE), up = (SS.state && SS.state.upgrades) || {}, xmin, lim;
    if (y - 200 * s < dex.hudB) edge = Math.min(edge, dex.hudL - 6);       // a short scene: keep his sign out from under the HUD
    // the stand's counter, and its awning if it has one (the beach umbrella reaches further right)
    var aw = (up.awning | 0) >= 2 || (up.stand | 0) >= 2 ? 108 : up.awning ? 160 : 0, standR = sx + 100 * ls, awR = sx + aw * ls;
    var x = Math.min(xw, edge - 106 * s), off = 64;
    if (x - 26 * s < standR) {
      s *= SS.clamp((edge - standR) / (80 * s), 0.8, 1);
      xmin = standR + 32 * s;                                // a step clear of the counter
      off = SS.clamp((edge - 42 * s - xmin) / s, 14, 64);
      x = Math.min(Math.max(xmin, edge - (off + 42) * s), xw, edge - 22 * s);
    }
    spot.x = x; spot.y = y; spot.s = s; spot.off = off; spot.tx = x + off * s; spot.edge = edge;
    spot.lift = off < 44 ? 26 : 0;                         // trunk behind him: lift the sign clear of his hair
    lim = (spot.lift ? 31 : 48);
    spot.dx = Math.min(0, (edge - lim * s - spot.tx) / s);   // and slide it left so it stays readable
    // no room for the sign beside the awning: hang it higher, above the awning
    if (aw && spot.tx + (spot.dx - (spot.lift ? 27 : 42)) * s < awR) spot.lift = Math.max(spot.lift, Math.ceil(222 * ls / s - 116));
    return spot;
  }
  function hexRgb(h) { var n = parseInt(String(h).slice(1, 7), 16); if (!(n >= 0)) n = 0xffd83d; return (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255); }
  /** a soft round glow, painted once per colour */
  function glowOf(col) {
    var g = glows[col], x, gr, rgb;
    if (g) return g;
    g = document.createElement('canvas'); g.width = g.height = 64; x = g.getContext('2d'); rgb = hexRgb(col);
    gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.18, 'rgba(' + rgb + ',0.85)'); gr.addColorStop(0.5, 'rgba(' + rgb + ',0.32)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return (glows[col] = g);
  }
  function shoe(ctx, x, dy) { dy = dy || 0; box(ctx, x - 6, dy - 8, 18, 8, 4, '#ffffff'); ctx.fillStyle = INK; ctx.fillRect(x - 5, dy - 6.5, 5, 5); }
  function dexLeg(ctx, x1, y1, x2, y2, far) {              // trouser leg with a knee, the far one in shade
    bend(x1, y1, x2, y2, 23.2, 23.2, 1); chain(ctx, x1, y1, IK.x, IK.y, x2, y2, 10, far ? ART.shade(DEX.pants, 0.3) : DEX.pants);
  }
  /** one arm: blazer sleeve in two parts, a shirt cuff and a hand. hand: 0 fist, 1 open palm, 2 thumb up, 3 finger gun, 4 beckoning finger */
  function arm(ctx, sx, sy, ex, ey, hx, hy, hand, fa) {
    limb(ctx, sx, sy, ex, ey, 9, DEX.blazer); limb(ctx, ex, ey, hx, hy, 8, DEX.blazer);
    var ux = hx - ex, uy = hy - ey, d = Math.sqrt(ux * ux + uy * uy) || 1;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(hx - ux / d * 2, hy - uy / d * 2, 4.4, 0, TAU); ctx.fill();
    if (hand === 2) limb(ctx, hx + 1, hy - 3, hx + 1, hy - 11, 3, DEX.skin);
    else if (hand === 3) { limb(ctx, hx + 2, hy - 1, hx + 11, hy - 2, 3, DEX.skin); limb(ctx, hx, hy - 3, hx + 1, hy - 9, 2.6, DEX.skin); }
    else if (hand === 4) limb(ctx, hx, hy - 2, hx + Math.cos(fa) * 8, hy - 2 + Math.sin(fa) * 8, 2.8, DEX.skin);
    ctx.beginPath();
    if (hand === 1) ctx.ellipse(hx + 1, hy, 6.5, 4.2, -0.25, 0, TAU); else ctx.arc(hx, hy, 5, 0, TAU);
    ctx.fillStyle = DEX.skin; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  }
  /* Dex himself, facing +x, origin at his feet.
     pose: 0 idle, 1 beckon, 2 coin flip, 3 presenting the trunk, 4 double thumbs-up, 5 relaxed, 6 finger guns,
     7 pushing the trunk, 8 walking, 9 ta-da, 10 double finger guns, 11 stamping the brake, 12 pointing up, 13 towing the trunk;
     k = 0..1 through it; wk = walk-cycle phase in radians (null = standing) */
  function dexRig(ctx, env, pose, k, wk) {
    var t = env.t, red = env.reduced, H = 116, walk = wk != null, sw = walk ? Math.sin(wk) : 0, bob = walk ? Math.abs(Math.cos(wk)) * 2.2 : 0, g = GRIP[pose];
    var dn = pose === 10 ? SS.smooth((k - 0.64) / 0.36) : 0;   // the finger guns come down to rest over the ta-da's last 0.25 s
    var br = Math.sin(t * 2.2) * (red ? 0.6 : 1.3), lean = g ? g.lean : pose === 5 ? -0.14 : pose === 6 ? 0.06 : pose === 10 ? 0.06 * (1 - dn) : pose === 11 ? -0.06 : 0;
    var hip = -0.44 * H - bob, sh = -0.77 * H - br - bob, hy = -0.905 * H - br - bob, hr = 0.15 * H, e, a, fx, fy, ex, ey, hx, hy2, u, pump, f1, f2;
    if (walk) {                                            // a stride: the feet swing about the hips, the lifted one clears the ground and its knee bends
      f1 = 2.5 - sw * 13; f2 = 2.5 + sw * 13; a = Math.max(0, -Math.cos(wk)) * 7; u = Math.max(0, Math.cos(wk)) * 7;
      dexLeg(ctx, -3, hip, f1, -6 - a, true); dexLeg(ctx, 4, hip, f2, -6 - u, false);
      shoe(ctx, f1, -a); shoe(ctx, f2, -u);
    } else if (pose === 11) {                              // the front foot comes up, then stamps the brake down
      u = k < 0.4 ? Math.sin(Math.PI / 2 * k / 0.4) : k < 0.5 ? Math.cos(Math.PI / 2 * (k - 0.4) / 0.1) : 0;
      dexLeg(ctx, -3, hip, -6, -6, true); dexLeg(ctx, 4, hip, 11 + 7 * u, -6 - 13 * u, false);
      shoe(ctx, -6); shoe(ctx, 11 + 7 * u, -13 * u);
    } else {
      dexLeg(ctx, -3, hip, -6, -6, true); dexLeg(ctx, 4, hip, 11, -6, false);
      shoe(ctx, -6); shoe(ctx, 11);
    }
    ctx.save(); ctx.translate(0, hip); ctx.rotate(lean + (walk || red || pose > 6 ? 0 : 0.025 * Math.sin(t * 1.1))); ctx.translate(0, -hip);
    pump = red ? 0 : -Math.abs(Math.sin(k * TAU * 2.5)) * 3;
    e = pose === 9 ? SS.ease.outBack(SS.clamp(k / 0.3, 0, 1)) : 0;
    // back arm: hand on hip, behind his head (relaxed), up for the second thumb, or one of the show's poses
    if (pose === 5) arm(ctx, -6, sh + 7, -23, sh - 9, -9, hy - 1, 0);
    else if (pose === 7) arm(ctx, -6, sh + 7, 10, sh + 21, 26, sh + 21, 0);
    else if (pose === 13) arm(ctx, -6, sh + 7, -17, sh + 15, g.x, sh + g.y, 0);
    else if (pose === 8) arm(ctx, -6, sh + 7, -5 + sw * 6, sh + 19, -3 + sw * 13, sh + 30, 1);
    else if (pose === 9) arm(ctx, -6, sh + 7, SS.lerp(-14, -20, e), SS.lerp(sh + 22, sh + 1, e), SS.lerp(-12, -30, e), SS.lerp(sh + 33, sh - 12, e), 1);
    else if (pose === 10) arm(ctx, -6, sh + 7, SS.lerp(8, -20, dn), sh + 22 + 3 * dn, SS.lerp(24, -13, dn), SS.lerp(sh + 18 + pump, hip + 3, dn), dn > 0.5 ? 0 : 3);
    else if (pose === 11) arm(ctx, -6, sh + 7, -18, sh + 16, -26, sh + 6, 1);
    else if (pose !== 4) arm(ctx, -6, sh + 7, -20, sh + 25, -13, hip + 3, 0);
    // blazer, shirt, lapels, gold chain, pocket square, buttons
    torsoPath(ctx, sh, hip + 11, 0.172 * H, 0.15 * H, 0, 0.075 * H); ctx.fillStyle = DEX.blazer; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(30,16,84,.3)'; ctx.fillRect(0.075 * H, sh, 0.12 * H, hip - sh + 12); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(-0.18 * H, sh, 0.05 * H, hip - sh + 12); ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, sh + 1.5); ctx.lineTo(15, sh + 1.5); ctx.lineTo(6, sh + 25); ctx.closePath(); ctx.fillStyle = '#fff6e8'; ctx.fill();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = DEX.lapel; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(-4, sh + 2); ctx.lineTo(6, sh + 28); ctx.lineTo(16, sh + 2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.arc(6, sh + 2, 10, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    ctx.strokeStyle = DEX.gold; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(6, sh + 13.5, 3.6, 0, TAU); ctx.fillStyle = DEX.gold; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, sh + 17); ctx.lineTo(-8.5, sh + 9.5); ctx.lineTo(-5.5, sh + 17); ctx.closePath();
    ctx.fillStyle = '#fff4b8'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-15.5, sh + 17); ctx.quadraticCurveTo(-14, sh + 9, -11.5, sh + 7.5); ctx.quadraticCurveTo(-10.5, sh + 12, -8, sh + 17); ctx.closePath();
    ctx.fillStyle = DEX.square; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = DEX.lapel; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-16, sh + 17.5); ctx.lineTo(-5, sh + 17.5); ctx.stroke();
    ctx.fillStyle = DEX.gold; ctx.beginPath(); ctx.arc(6, sh + 34, 2, 0, TAU); ctx.arc(6, sh + 42, 2, 0, TAU); ctx.fill();
    if (pose === 4) arm(ctx, -6, sh + 7, 4, sh + 25, 13, sh + 2 + pump, 2);
    if (pose === 5) arm(ctx, 5, sh + 7, 18, sh - 12, 3, hy - 4, 0);
    // head: ear, pompadour, shades, big grin with a gold tooth
    ctx.fillStyle = DEX.skin; ctx.fillRect(-4, hy + hr * 0.6, 9, 9);
    ctx.beginPath(); ctx.arc(0, hy, hr, 0, TAU); ctx.fillStyle = DEX.skin; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(-hr * 0.3, hy + hr * 0.12, hr * 0.22, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-hr * 0.55, hy + hr * 0.4); ctx.lineTo(-hr * 0.98, hy - hr * 0.05);
    ctx.bezierCurveTo(-hr * 1.18, hy - hr * 1.05, -hr * 0.2, hy - hr * 1.55, hr * 0.55, hy - hr * 1.58);
    ctx.bezierCurveTo(hr * 1.3, hy - hr * 1.62, hr * 1.5, hy - hr * 1.0, hr * 1.08, hy - hr * 0.74);
    ctx.bezierCurveTo(hr * 0.8, hy - hr * 0.55, hr * 0.32, hy - hr * 0.74, -hr * 0.08, hy - hr * 0.56);
    ctx.quadraticCurveTo(-hr * 0.36, hy - hr * 0.2, -hr * 0.28, hy + hr * 0.4); ctx.closePath();
    ctx.fillStyle = DEX.hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-hr * 0.55, hy - hr * 1.02); ctx.quadraticCurveTo(0, hy - hr * 1.42, hr * 0.68, hy - hr * 1.4); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(hr * 0.05, hy - hr * 0.12); ctx.lineTo(-hr * 0.34, hy - hr * 0.04); ctx.stroke();
    rr(ctx, hr * 0.02, hy - hr * 0.32, hr * 1.02, hr * 0.44, hr * 0.18); ctx.fillStyle = '#231d4a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hr * 0.28, hy - hr * 0.24); ctx.lineTo(hr * 0.44, hy - hr * 0.0); ctx.moveTo(hr * 0.72, hy - hr * 0.24); ctx.lineTo(hr * 0.8, hy - hr * 0.12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hr * 0.1, hy + hr * 0.3); ctx.quadraticCurveTo(hr * 0.52, hy + hr * 1.0, hr * 0.98, hy + hr * 0.2); ctx.quadraticCurveTo(hr * 0.55, hy + hr * 0.42, hr * 0.1, hy + hr * 0.3); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = DEX.gold; ctx.fillRect(hr * 0.5, hy + hr * 0.37, hr * 0.15, hr * 0.17);
    if (!red && pose === 0 && (((t - idle0) % 7.2) + 7.2) % 7.2 > 2.1 && (((t - idle0) % 7.2) + 7.2) % 7.2 < 2.45) star(ctx, hr * 0.62, hy + hr * 0.42, 4.5, '#fff4b8');   // ting!
    // front arm
    if (pose === 1) {                                      // "come here": arm up, the hand curls in again and again
      e = SS.smooth(Math.min(k, 1 - k) / 0.16); a = -1.45 - 0.35 * Math.sin(k * TAU * 3);
      ex = SS.lerp(12, 25, e); ey = SS.lerp(sh + 27, sh + 21, e);
      arm(ctx, 5, sh + 7, ex, ey, SS.lerp(22, ex + Math.cos(a) * 15, e), SS.lerp(sh + 31, ey + Math.sin(a) * 15, e), e > 0.5 ? 4 : 1, a - 1.3 - 0.9 * Math.sin(k * TAU * 3));
    } else if (pose === 2) {                               // flips a coin and catches it
      u = SS.clamp((k - 0.12) / 0.72, 0, 1); hx = 22; hy2 = sh + 17 - (k < 0.14 || u >= 1 ? 3 : 0);
      arm(ctx, 5, sh + 7, 13, sh + 26, hx, hy2, 0);
      fx = hx + 1; fy = hy2 - 7 - Math.sin(Math.PI * u) * 50;
      ctx.beginPath(); ctx.ellipse(fx, fy, 4.6 * Math.max(0.15, Math.abs(Math.cos(u * Math.PI * 7))), 4.6, 0, 0, TAU);
      ctx.fillStyle = DEX.gold; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    } else if (pose === 3) arm(ctx, 5, sh + 7, 19, sh + 19, 33, sh + 15, 1);
    else if (pose === 4) arm(ctx, 5, sh + 7, 17, sh + 22, 25, sh + 4 + pump, 2);
    else if (pose === 6) arm(ctx, 5, sh + 7, 17, sh + 17, 28, sh + 13, 3);
    else if (pose === 7) arm(ctx, 5, sh + 7, 19, sh + 21, g.x, sh + g.y, 0);
    else if (pose === 8 || pose === 13) arm(ctx, 5, sh + 7, 9 - sw * 5, sh + 19, 6 - sw * 13, sh + 30, 1);
    else if (pose === 9) arm(ctx, 5, sh + 7, SS.lerp(12, 20, e), SS.lerp(sh + 27, sh + 1, e), SS.lerp(22, 31, e), SS.lerp(sh + 31, sh - 12, e), 1);
    else if (pose === 10) arm(ctx, 5, sh + 7, SS.lerp(17, 12, dn), sh + 17 + 10 * dn, SS.lerp(28, 22, dn), SS.lerp(sh + 13 + pump, sh + 31, dn), dn > 0.5 ? 1 : 3);
    else if (pose === 11) arm(ctx, 5, sh + 7, 17, sh + 14, 27, sh + 8, 1);
    else if (pose === 12) arm(ctx, 5, sh + 7, 15, sh - 6, 19, sh - 22, 4, -1.35);
    else if (pose !== 5) arm(ctx, 5, sh + 7, 12, sh + 27, 22, sh + 31 + Math.sin(t * 1.7) * 1.5, 1);
    ctx.restore();
  }
  function bottle(ctx, x, y, col, big) {
    var w = big ? 11 : 9, h = big ? 21 : 16;
    rr(ctx, x - w / 2, y - h, w, h, 3); ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x - w / 2 + 1, y - h + 1, w - 2, h * 0.28);
    rr(ctx, x - w / 2, y - h, w, h, 3); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - w / 2 + 2.4, y - h * 0.6); ctx.lineTo(x - w / 2 + 2.4, y - 4); ctx.stroke();
    box(ctx, x - 2.4, y - h - 6, 4.8, 7, 1.5, 'rgba(255,255,255,.9)');
    if (big) star(ctx, x, y - h - 9, 5, '#ffd83d');
    else box(ctx, x - 3, y - h - 9, 6, 4, 1.5, '#d9a273');
  }
  /** a four-point twinkle */
  function twinkle(ctx, x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * 0.17, y - r * 0.17, x + r, y); ctx.quadraticCurveTo(x + r * 0.17, y + r * 0.17, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.17, y + r * 0.17, x - r, y); ctx.quadraticCurveTo(x - r * 0.17, y - r * 0.17, x, y - r); ctx.fill();
  }
  /** three spokes in each wheel so you can see them turn (a = angle, al = how much they show) */
  function spokes(ctx, a, al) {
    var w, j, q;
    ctx.globalAlpha = al; ctx.strokeStyle = '#c9cde6'; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.beginPath();
    for (w = -21; w <= 21; w += 42) for (j = 0; j < 3; j++) { q = a + j * TAU / 3; ctx.moveTo(w, -7); ctx.lineTo(w + Math.cos(q) * 5.6, -7 + Math.sin(q) * 5.6); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  /** the lid, hinged along the trunk's top edge: v 0 = shut over the display, 1 = swung up edge-on behind the awning, above 1 = its velvet inside shows */
  function lid(ctx, v) {
    var c = Math.cos(v * Math.PI / 2), i;
    if (c > -0.03 && c < 0.03) return;
    ctx.save(); ctx.translate(0, -88); ctx.scale(1, c);
    if (c > 0) {                                           // the outside: leather, two straps, gold corners, his monogram and the clasp
      box(ctx, -34, 0, 68, 50, 7, DEX.trunk);
      ctx.fillStyle = 'rgba(255,236,200,.16)'; ctx.fillRect(-29, 4, 58, 5);
      for (i = -1; i <= 1; i += 2) {
        box(ctx, i * 16 - 4, 0, 8, 50, 2, '#7a3418');
        box(ctx, i * 16 - 6, 32, 12, 10, 2.5, DEX.gold); ctx.fillStyle = '#7a3418'; ctx.fillRect(i * 16 - 2.5, 35, 5, 4);
      }
      for (i = 0; i < 4; i++) box(ctx, (i & 1 ? 25 : -34), (i & 2 ? 41 : 0), 9, 9, 2.5, DEX.gold);
      ctx.beginPath(); ctx.ellipse(0, 19, 10.5, 8.5, 0, 0, TAU); ctx.fillStyle = DEX.gold; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 19, 7.6, 5.8, 0, 0, TAU); ctx.strokeStyle = '#c98a1a'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.font = '8px "Bagel Fat One", "Arial Rounded MT Bold", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7a3418'; ctx.fillText('DEX', 0, 19.5, 15);
      box(ctx, -5, 43, 10, 9, 2.5, DEX.gold); ctx.fillStyle = INK; ctx.fillRect(-1, 46, 2, 3.5);
    } else {                                               // the inside: velvet lining
      box(ctx, -34, 0, 68, 50, 7, DEX.lapel);
      box(ctx, -28, 5, 56, 40, 5, DEX.velvet);
    }
    ctx.restore();
  }
  function stripes(ctx) {
    for (var i = 0, bx; i < 6; i++) {
      bx = -38 + i * 76 / 6;
      ctx.beginPath(); ctx.moveTo(bx, -106); ctx.lineTo(bx + 76 / 6, -106); ctx.lineTo(bx + 76 / 6, -93); ctx.arc(bx + 38 / 6, -93, 38 / 6, 0, Math.PI); ctx.closePath();
      ctx.fillStyle = i & 1 ? '#ffe14d' : '#7a5cff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }
  /** the awning on its bar. Shut, the bar sits on the trunk on top of the rolled-up awning; it rises on two struts and the awning unrolls down */
  function awning(ctx) {
    var by = -110 + 9 * (1 - A.bar), u = A.awn, cy = by + 6 + 18 * u, rh = 7 * Math.sqrt(Math.max(0, 1 - u)), i;
    if (u >= 1 && A.bar >= 1) { stripes(ctx); box(ctx, -40, -110, 80, 6, 3, '#7a5cff'); return; }
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-35, -88); ctx.lineTo(-35, by + 5); ctx.moveTo(35, -88); ctx.lineTo(35, by + 5);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.stroke(); ctx.strokeStyle = '#8a8fb5'; ctx.lineWidth = 1.6; ctx.stroke();
    if (u > 0) { ctx.save(); ctx.beginPath(); ctx.rect(-44, by, 88, cy - by + rh / 2 + 0.5); ctx.clip(); ctx.translate(0, by + 110); stripes(ctx); ctx.restore(); }
    if (rh > 0.4) {                                        // the roll, thinner the further it has unrolled
      box(ctx, -39, cy, 78, rh, rh / 2, '#ffe14d');
      if (rh > 3.5) { ctx.fillStyle = '#7a5cff'; for (i = 0; i < 6; i++) ctx.fillRect(-36 + i * 76 / 6 + 3, cy + 1.6, 5, rh - 3.2); }
    }
    box(ctx, -40, by, 80, 6, 3, '#7a5cff');
  }
  /** the trunk itself (behind Dex): wheels, leather, the display of glowing bottles behind its lid, the striped awning.
      A says how far along each moving part is; all at rest = open for business */
  function trunkBody(ctx, env, st) {
    var t = env.t, red = env.reduced, offers = dex.offers, n = offers.length, act = st && st.boosts, i, o, bx, r, a, g, k, f;
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-21, -7, 7.5, 0, TAU); ctx.moveTo(28.5, -7); ctx.arc(21, -7, 7.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c9cde6'; ctx.beginPath(); ctx.arc(-21, -7, 2.6, 0, TAU); ctx.moveTo(23.6, -7); ctx.arc(21, -7, 2.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-21, -7, 5.2, 1.08 * Math.PI, 1.55 * Math.PI); ctx.moveTo(21 + 5.2 * Math.cos(1.08 * Math.PI), -7 + 5.2 * Math.sin(1.08 * Math.PI)); ctx.arc(21, -7, 5.2, 1.08 * Math.PI, 1.55 * Math.PI);
    ctx.strokeStyle = '#6f7390'; ctx.lineWidth = 1.6; ctx.stroke();                     // a glint on each tyre
    if (A.spin > 0.02) spokes(ctx, A.wheel, A.spin);
    box(ctx, -34, -88, 68, 76, 7, DEX.trunk);
    ctx.fillStyle = 'rgba(255,236,200,.2)'; ctx.fillRect(-31, -84, 4, 67);              // leather: lit down its left edge, shaded down the right
    ctx.fillStyle = 'rgba(70,24,10,.26)'; ctx.fillRect(27, -84, 4.5, 67);
    box(ctx, -27, -81, 54, 41, 5, DEX.velvet);
    box(ctx, -24, -36, 48, 18, 4, DEX.drawer);
    box(ctx, -8, -30, 16, 5, 2.5, DEX.gold);
    for (i = 0; i < 4; i++) box(ctx, (i & 1 ? 25 : -34), (i & 2 ? -21 : -88), 9, 9, 2.5, DEX.gold);
    // glows first, added light on the dark velvet; then the bottles (each pops up with a flash of its colour as he sets up)
    if (n && A.lid > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < n; i++) {
        o = offers[i] || {}; k = A.bk[i]; f = A.fl[i] || 0;
        if ((o.kind !== 'boost' && o.sold) || !(k > 0)) continue;
        bx = -24 + 48 * (i + 0.5) / n; g = glowT[o.id] || 0;
        a = act && act.indexOf(o.id) >= 0 ? 0.95 : red ? 0.55 : 0.5 + 0.22 * Math.sin(t * 3 + i * 1.7);
        r = (o.kind !== 'boost' ? 17 : 13) * (1 + (act && act.indexOf(o.id) >= 0 ? 0.25 : 0) + (g > 0 ? 0.9 * g / 1.6 * (red ? 0.6 : 1 + 0.25 * Math.sin(t * 18)) : 0));
        if (k < 1 || f > 0) r *= Math.min(1, k) * (1 + 1.4 * f);
        ctx.globalAlpha = Math.min(1, a + g + f); ctx.drawImage(glowOf(dex.cols[i]), bx - r, -54 - r, 2 * r, 2 * r);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      for (i = 0; i < n; i++) {
        o = offers[i] || {}; k = A.bk[i]; f = A.fl[i] || 0;
        if ((o.kind !== 'boost' && o.sold) || !(k > 0)) continue;
        bx = -24 + 48 * (i + 0.5) / n;
        if (k === 1) bottle(ctx, bx, -44, dex.cols[i], o.kind !== 'boost');
        else { ctx.save(); ctx.translate(bx, -44 + Math.max(0, 1 - k) * 10); ctx.scale(k, k); bottle(ctx, 0, 0, dex.cols[i], o.kind !== 'boost'); ctx.restore(); }
        if (f > 0) twinkle(ctx, bx + 6, -66 - 6 * (1 - f), 9 * f, '#ffffff');
        if (k === 1 && act && act.indexOf(o.id) >= 0) {   // yours today: a gold twinkle over the bottle
          ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.moveTo(bx, -81); ctx.quadraticCurveTo(bx + 1, -76, bx + 5, -75); ctx.quadraticCurveTo(bx + 1, -74, bx, -69);
          ctx.quadraticCurveTo(bx - 1, -74, bx - 5, -75); ctx.quadraticCurveTo(bx - 1, -76, bx, -81); ctx.fill();
        }
      }
    }
    box(ctx, -29, -47, 58, 5, 2, '#e8b04a');                 // the shelf
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(-26, -46, 52, 1.2);
    if (A.lid !== 1) lid(ctx, A.lid);
    awning(ctx);
    if (dex.sold && A.awn > 0.05) {
      ctx.save(); ctx.translate(0, -62); ctx.rotate(-0.16); if (A.awn < 1) ctx.scale(A.awn, A.awn); box(ctx, -34, -10, 68, 20, 5, '#ff6257');
      ctx.font = '15px "Bagel Fat One", "Arial Rounded MT Bold", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff'; ctx.fillText('SOLD OUT', 0, 1, 60); ctx.restore();
    }
    if (dealT > 0) {                                       // the trunk lights up when you buy
      a = Math.pow(dealT / 1.5, 2) * (red ? 0.3 : 0.75);
      rr(ctx, -34, -88, 68, 76, 7); ctx.fillStyle = 'rgba(255,250,214,' + a.toFixed(3) + ')'; ctx.fill();
    }
  }
  /** the hanging DEX'S DEALS sign and the LIMITED starburst, drawn over Dex, the passers-by and their bubbles so they always read.
      pole = true draws only the pole it hangs from (behind Dex, with the trunk); it stays on screen */
  /** one marquee bulb; j = its place in the switch-on order around the edge (bulbs light one by one as he sets up) */
  function bulb(ctx, x, y, j, lit) {
    var on = A.bulbs - j;
    ctx.fillStyle = on > 0 ? lit : '#5f4f9c';
    ctx.beginPath(); ctx.arc(x, y, on > 0 && on < 1 ? 1.9 + 1.6 * (1 - on) : 1.9, 0, TAU); ctx.fill();
  }
  function trunkTop(ctx, env, p, pole) {
    var t = env.t, red = env.reduced, dx = p.dx, tight = p.lift > 0, hw = tight ? 25 : 40, hh = tight ? 31 : 22, sy = -116 - p.lift, top = sy - hh, i, r, k, sc, a, n, x, tr;
    var px = Math.min(30, (p.edge - p.tx) / p.s - 4);
    ctx.lineCap = 'round';
    if (pole) {                                            // it telescopes up out of the awning bar, then the arm swings out
      if (A.pole <= 0) return;
      ctx.beginPath(); ctx.moveTo(px, -110);
      if (A.pole >= 1) { ctx.lineTo(px, top - 7); ctx.lineTo(Math.min(px, dx - hw + 10), top - 7); }
      else {
        ctx.lineTo(px, SS.lerp(-110, top - 7, SS.ease.outCubic(Math.min(1, A.pole / 0.6))));
        if (A.pole > 0.6) ctx.lineTo(SS.lerp(px, Math.min(px, dx - hw + 10), SS.ease.outCubic((A.pole - 0.6) / 0.4)), top - 7);
      }
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = '#8a8fb5'; ctx.lineWidth = 2.5; ctx.stroke();
      return;
    }
    if (A.fold <= 0.01) return;
    tr = A.fold !== 1 || A.sway !== 0;                     // dropping in (or folding away): it hangs from its chains and swings
    if (tr) { ctx.save(); ctx.translate(dx, top - 7); ctx.rotate(A.sway); ctx.scale(1, A.fold); ctx.translate(-dx, 7 - top); }
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(dx - hw + 14, top - 7); ctx.lineTo(dx - hw + 14, top); ctx.moveTo(dx + hw - 14, top - 7); ctx.lineTo(dx + hw - 14, top); ctx.stroke();
    box(ctx, dx - hw, top, hw * 2, hh, 7, '#3b2a7a');
    k = red ? 0 : Math.floor(t * 5); n = tight ? 5 : 8;
    if (A.bulbs >= 2 * n) {
      for (i = 0; i < n; i++) {                             // marquee bulbs chase along the edges
        ctx.fillStyle = (i + k) % 2 ? '#fff4b8' : '#ff8fb3';
        ctx.beginPath(); ctx.arc(dx - hw + 8 + i * (hw * 2 - 16) / (n - 1), top + 2.5, 1.9, 0, TAU); ctx.arc(dx - hw + 8 + i * (hw * 2 - 16) / (n - 1), sy - 2.5, 1.9, 0, TAU); ctx.fill();
      }
    } else {
      for (i = 0; i < n; i++) {                             // switching on one by one, along the top and back along the bottom
        x = dx - hw + 8 + i * (hw * 2 - 16) / (n - 1);
        bulb(ctx, x, top + 2.5, i, (i + k) % 2 ? '#fff4b8' : '#ff8fb3'); bulb(ctx, x, sy - 2.5, 2 * n - 1 - i, (i + k) % 2 ? '#fff4b8' : '#ff8fb3');
      }
    }
    ctx.font = '12px "Bagel Fat One", "Arial Rounded MT Bold", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = A.neon >= 1 || (A.neon > 0 && (A.neon * 5 | 0) % 2 === 1) ? '#ffd83d' : '#776596';   // the neon buzzes on
    if (tight) { ctx.fillText('DEX\'S', dx, top + 10.5, 42); ctx.fillText('DEALS', dx, top + 21.5, 42); }
    else ctx.fillText('DEX\'S DEALS', dx, top + 11.5, 66);
    if (dex.lim && !dex.sold && (limT > 0 || red)) {       // a limited flavour is still for sale: slams in once he is set up
      a = 1;
      if (red) sc = 1;
      else if (limT < 0.22) { r = limT / 0.22; sc = 1.9 - 0.9 * r * r * r; a = Math.min(1, r * 2.5); }
      else { r = limT - 0.22; sc = 1 + 0.16 * Math.sin(r * 26) * Math.exp(-r * 8); }
      if (!red) sc *= 1 + 0.07 * Math.sin(t * 5);
      if (tight) sc *= 0.8;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(dx + (tight ? 0 : 10), top - (tight ? 21 : 26)); ctx.scale(sc, sc); ctx.rotate(red ? -0.12 : -0.12 + 0.07 * Math.sin(t * 1.7));
      ctx.beginPath();
      for (i = 0; i < 32; i++) { a = i * Math.PI / 16; r = i % 2 ? 21 : 28; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fillStyle = '#ff6257'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.strokeStyle = '#ffd83d'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.font = '900 10.5px Figtree, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      inkText(ctx, 'LIMITED', 0, 0.5, '#ffffff', 3);
      ctx.restore();
    }
    if (tr) ctx.restore();
  }
  /* ------------------------------------------------------------------ *
   * Dex's show. Each morning he visits he tows his trunk in from the right, stamps the brake,
   * opens the lid, pops the bottles up one by one, hangs his sign and takes a bow. At closing he
   * packs it all away and pushes the trunk off. Steps go out on the bus as 'dealer:setup'.
   * ------------------------------------------------------------------ */
  function say(step, i, quiet) {
    var p = { step: step };
    if (i != null) p.i = i;
    if (quiet) p.quiet = true;                             // snapped into place with no show: listeners skip their fanfare
    SS.emit('dealer:setup', p);
  }
  function due(step, at, i) { show.q.push({ s: step, at: at, i: i }); }
  /** units from his parking spot to where the trunk starts: far enough right that Dex, walking ahead of it, is out of sight too */
  function entry(p, view) { return Math.max(130, (Math.min(view.w, dex.edge) - p.tx) / p.s + TOW + 34); }
  function begin(mode, ph, view, t0) {
    var p = dexLayout(view), n = dex.offers.length, i, b;
    show.mode = mode; show.ph = ph; show.t = t0; show.q.length = 0; show.qi = 0; show.tada = 99;
    if (mode === IN) {
      limT = 0;                                            // yesterday's LIMITED slam must not show as the sign drops
      show.d0 = entry(p, view);
      show.roll = SS.clamp(0.7 + show.d0 / 260, 1.1, 1.6);
      show.tP = show.roll + 0.575; show.tO = show.tP + 0.2;
      due('arrive', 0); due('park', show.tP); due('open', show.tO);
      for (i = 0, b = show.tO + 0.42; i < n; i++, b += 0.17) due('bottle', b, i);
      show.tS = n ? b + 0.08 : show.tO + 0.55;
      due('sign', show.tS); due('ready', show.tS + 0.84);
    } else {
      show.po = 1.02;
      show.d1 = Math.max(80, (view.w + 110 * p.s - p.tx) / p.s);
      show.dur = SS.clamp(0.6 + show.d1 / 450, 0.85, 1.3);
      due('leave', 0); due('gone', show.po + show.dur);
    }
  }
  function setUp(quiet) {
    show.mode = SET; show.q.length = 0; show.tada = quiet ? 99 : 0; limT = quiet ? 9 : -0.5;
    say('ready', null, quiet);                             // after: listeners already see dealerReady() and his parked dealerPos()
  }
  /** gone with no show (the game moved on): close the sequence so listeners never wait on him */
  function away() {
    if (show.mode === IN && show.qi === 0) { show.mode = AWAY; return; }   // never got as far as arriving
    if (show.mode === IN || show.mode === SET) say('leave', null, true);
    if (show.mode !== AWAY) say('gone', null, true);
    show.mode = AWAY;
  }
  function fire() {
    var q = show.q, e;
    while (show.qi < q.length && show.t >= q[show.qi].at) {
      e = q[show.qi++];
      if (e.s === 'ready') { setUp(false); return; }
      say(e.s, e.i);
      if (e.s === 'gone') { show.mode = AWAY; return; }
    }
  }
  /** advance the show; runs in update, so it freezes while paused */
  function showStep(dt, view, env) {
    var st = SS.state, ph = st ? st.phase : '', on = dexOn(st), frozen = !!(SS.debugEnv && SS.debugEnv.t != null), quick = env.reduced || frozen;
    show.since += dt;
    if (show.mode === AWAY) {
      if (!on || show.hold) return;
      if (ph === 'prep' && !quick) { begin(IN, ph, view, Math.min(0, show.since - WAIT)); return; }
      if (ph === 'prep' && !frozen) { say('arrive'); setUp(false); return; }   // reduced motion: he is simply there, all set up
      setUp(true);                                         // loading into the day: already set up
    } else if (show.mode === IN) {
      if (!on) { away(); return; }
      if (ph !== show.ph || quick) { setUp(true); return; }   // opened for business mid-show: snap into place
      if (show.t < 0) show.d0 = entry(dexLayout(view), view);   // while the camera and sheet settle: always just past the edge
      show.t += dt; fire();
    } else if (show.mode === SET) {
      show.tada += dt;
      if (show.tada >= TADA && show.tada - dt < TADA) idle0 = env.t - (show.tada - TADA);
      if (on && ph === 'day' && !quick && st.today && (SS.DAY_LENGTH - st.today.clock) / ((st.settings && st.settings.speed) || 1) <= LEAVE) {
        begin(OUT, ph, view, 0); fire(); show.hold = true; return;   // closing in: pack up where you can see it (held away for the rest of the day)
      }
      if (on) return;
      if (ph === 'results' && !quick) { begin(OUT, ph, view, 0); fire(); } else away();
    } else {
      if ((ph !== show.ph && ph !== 'results') || quick) { say('gone', null, true); show.mode = AWAY; return; }   // a pack-up begun in the day runs on into results
      show.t += dt; fire();
    }
  }

  /** where Dex and his trunk are this frame and how far along each moving part is (cur, A); at rest outside a show */
  function place(view) {
    var p = dexLayout(view), n = dex.offers.length, i;
    A.lid = A.bar = A.awn = A.pole = A.fold = A.neon = 1; A.bulbs = 99;
    A.sway = A.spin = A.wheel = A.rock = A.sq = A.bounce = A.hdl = 0;
    for (i = 0; i < n; i++) { A.bk[i] = 1; A.fl[i] = 0; }
    cur.x = p.x; cur.tx = p.tx; cur.y = p.y; cur.s = p.s; cur.face = -1; cur.pose = -1; cur.k = 0; cur.wk = null; cur.hop = 0; cur.note = -1; cur.grip = 0;
    if (show.mode === IN) placeIn(p, n); else if (show.mode === OUT) placeOut(p, n);
    return cur;
  }
  function placeIn(p, n) {
    var s = p.s, t = show.t, R = show.roll, u, e, d, k, i, b, g, v, x0;
    A.lid = A.bar = A.awn = A.pole = A.fold = A.neon = A.bulbs = 0;
    for (i = 0; i < n; i++) A.bk[i] = 0;
    if (t < R) {                                           // towing it in, tipped back on one wheel, slowing to a stop
      u = Math.max(0, t) / R; e = 1 - (1 - u) * (1 - u); v = Math.min(1, (1 - u) * 2.2);
      d = show.d0 * (1 - e);
      cur.tx = p.tx + d * s; cur.x = cur.tx - TOW * s;
      A.wheel = d / 7.5; A.spin = 1; A.hdl = 1; cur.grip = 1;
      A.rock = -0.15 + 0.03 * Math.sin(d * 0.21) * v; A.bounce = -Math.abs(Math.sin(d * 0.21)) * 1.5 * v;
      cur.pose = 13; cur.wk = (show.d0 - d) * 0.13; cur.note = t;
      return;
    }
    k = t - R; x0 = p.tx - TOW * s;
    // he lets go: the handle zips in, the trunk drops onto both wheels, rocks and settles; the brake gives it a jolt
    A.hdl = Math.max(0, 1 - k / 0.16); A.hx = -18; A.hy = -10; cur.grip = 2;
    A.spin = Math.max(0, 1 - k / 0.3);
    if (k < 0.16) A.rock = -0.15 * Math.cos(k / 0.16 * Math.PI / 2);
    else if (k < 0.36) A.rock = 0.045 * Math.sin((k - 0.16) / 0.2 * Math.PI);
    g = k - 0.16; if (g > 0 && g < 0.6) A.sq = 0.075 * Math.sin(g * 24) * Math.exp(-g * 8);
    g = t - show.tP; if (g > 0 && g < 0.4) A.sq += 0.035 * Math.sin(g * 30) * Math.exp(-g * 12);
    if (t < show.tO) {
      if (k >= 0.45) { cur.x = p.x; cur.face = 1; cur.pose = 11; cur.k = (k - 0.45) / 0.25; cur.hop = 4 * Math.sin(Math.PI * Math.min(1, cur.k / 0.5)); }
      else if (k >= 0.2) { cur.x = SS.lerp(x0, p.x, SS.ease.inOutSine((k - 0.2) / 0.25)); cur.face = 1; cur.pose = 8; cur.wk = Math.abs(cur.x - x0) / s * 0.13; }
      else { cur.x = x0; cur.pose = 0; cur.face = k < 0.08 ? -1 : -Math.cos(Math.PI * (k - 0.08) / 0.12); }
      return;
    }
    // open up: the lid swings past upright and settles, the bar rises, the awning unrolls
    g = t - show.tO; cur.face = 1; cur.pose = t >= show.tS ? 12 : 3;
    u = SS.clamp((g - 0.04) / 0.55, 0, 1); A.lid = u >= 1 ? 1 : 1 - (1 - u) * (1 - u) * Math.cos(8.6 * u);
    A.bar = SS.ease.outBack(SS.clamp((g - 0.12) / 0.26, 0, 1));
    A.awn = SS.ease.outCubic(SS.clamp((g - 0.3) / 0.38, 0, 1));
    for (i = 0; i < n; i++) {                              // bottles spring up one at a time
      b = t - (show.tO + 0.42 + i * 0.17);
      if (b <= 0) continue;
      k = Math.min(1, b / 0.36); A.bk[i] = k >= 1 ? 1 : 1 - (1 - k) * (1 - k) * (1 - k) * Math.cos(k * 11);
      v = Math.max(0, 1 - b / 0.5); A.fl[i] = v * v;
    }
    g = t - show.tS;
    if (g <= 0) return;
    // the pole shoots up, the sign drops in on its chains and swings, the bulbs light one by one, the neon buzzes on
    A.pole = SS.clamp(g / 0.3, 0, 1);
    v = SS.clamp((g - 0.22) / 0.34, 0, 1); A.fold = v >= 1 ? 1 : 1 - Math.pow(1 - v, 4) * Math.cos(9 * v);
    d = g - 0.3; A.sway = d > 0 ? 0.2 * Math.sin(d * 12) * Math.exp(-d * 7) : 0;
    A.bulbs = Math.max(0, (g - 0.34) / 0.02);
    A.neon = SS.clamp((g - 0.6) / 0.22, 0, 1);
  }
  function placeOut(p, n) {
    var s = p.s, t = show.t, i, b, c, u, d, w, tg = p.tx - PUSH * s;
    A.bulbs = Math.max(0, 16 * (1 - t / 0.15)); A.neon = t < 0.06 ? 1 : 0;
    c = SS.clamp((t - 0.06) / 0.22, 0, 1); A.fold = 1 - c * c; A.sway = -0.12 * Math.sin(Math.PI * c);
    A.pole = 1 - SS.smooth((t - 0.24) / 0.22);
    for (i = 0; i < n; i++) { b = SS.clamp((t - 0.28 - i * 0.045) / 0.16, 0, 1); A.bk[i] = Math.max(0, 1 - (2.70158 * b - 1.70158) * b * b); }
    c = SS.clamp((t - 0.42) / 0.24, 0, 1); A.awn = 1 - c * c;
    A.bar = 1 - SS.smooth((t - 0.62) / 0.14);
    c = SS.clamp((t - 0.6) / 0.24, 0, 1); A.lid = 1 - c * c;
    w = t - 0.84; if (w > 0 && w < 0.5) A.sq = 0.06 * Math.sin(w * 26) * Math.exp(-w * 10);   // the lid slams shut
    A.hdl = SS.smooth((t - 0.8) / 0.14); A.hx = -10; A.hy = -5; cur.grip = 2;
    if (t < 0.68) { cur.pose = 0; return; }
    if (t < 0.8) { cur.pose = 0; cur.face = -Math.cos(Math.PI * (t - 0.68) / 0.12); return; }
    cur.face = 1;
    if (t < show.po) { cur.x = SS.lerp(p.x, tg, SS.ease.inOutSine((t - 0.8) / (show.po - 0.8))); cur.pose = 8; cur.wk = Math.abs(cur.x - p.x) / s * 0.13; return; }
    // and off he goes, pushing, faster and faster
    u = SS.clamp((t - show.po) / show.dur, 0, 1); d = show.d1 * u * u;
    cur.tx = p.tx + d * s; cur.x = cur.tx - PUSH * s; cur.pose = 7; cur.wk = d * 0.13; cur.grip = 1;
    A.wheel = d / 7.5; A.spin = Math.min(1, u * 5); A.bounce = -Math.abs(Math.sin(d * 0.21)) * 1.4 * Math.min(1, u * 3); A.rock = 0.02 * Math.sin(d * 0.21);
  }
  /** screen point of the hand on the trunk's handle (same maths as dexRig's arm) -> G */
  function gripAt(c, env) {
    var g = GRIP[c.pose] || GRIP[7], bob = c.wk != null ? Math.abs(Math.cos(c.wk)) * 2.2 : 0, br = Math.sin(env.t * 2.2) * (env.reduced ? 0.6 : 1.3);
    var hip = -0.44 * 116 - bob, y = -0.77 * 116 - br - bob + g.y - hip, cs = Math.cos(g.lean), sn = Math.sin(g.lean);
    G.x = c.x + c.face * c.s * (g.x * cs - y * sn); G.y = c.y - c.hop * c.s + c.s * (hip + g.x * sn + y * cs);
  }
  /** screen point where the handle meets the trunk's left side, through the trunk's tilt and squash -> G2 */
  function attachAt(c) {
    var px = -34 * (1 + A.sq), py = -60 * (1 - A.sq), pv = A.rock < 0 ? -21 : 21, cs = Math.cos(A.rock), sn = Math.sin(A.rock), rx = px - pv;
    G2.x = c.tx + c.s * (pv + rx * cs - py * sn); G2.y = c.y + c.s * (A.bounce + rx * sn + py * cs);
  }
  /** the chrome handle he tows and pushes the trunk by; it slides out of the trunk's side and back in */
  function towBar(ctx, c, env) {
    var s = c.s, ex, ey;
    attachAt(c);
    if (c.grip === 1) { gripAt(c, env); ex = G.x; ey = G.y; } else { ex = G2.x + A.hx * A.hdl * s; ey = G2.y + A.hy * A.hdl * s; }
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(G2.x, G2.y); ctx.lineTo(ex, ey);
    ctx.strokeStyle = INK; ctx.lineWidth = 5.5 * s; ctx.stroke(); ctx.strokeStyle = '#c9cde6'; ctx.lineWidth = 2.4 * s; ctx.stroke();
    ctx.beginPath(); ctx.arc(ex, ey, 3.4 * s, 0, TAU); ctx.fillStyle = '#2b2a4a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2 * s; ctx.stroke();
  }
  /** a whistled note: white with an ink rim, like the ones the FX use */
  function noteGlyph(ctx, x, y, r) {
    ctx.beginPath(); ctx.moveTo(x + 3 * r, y); ctx.lineTo(x + 3 * r, y - 11 * r); ctx.quadraticCurveTo(x + 8 * r, y - 9.5 * r, x + 7.5 * r, y - 4.5 * r);
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6 * r; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * r; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, 4 * r, 3.1 * r, -0.4, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2 * r; ctx.stroke();
  }
  /** he whistles while he walks: notes float up from his lips and drift behind him */
  function whistle(ctx, c, t) {
    var s = c.s, i, u, a, w = t - 0.1;
    if (w <= 0) return;
    ctx.save(); ctx.lineCap = 'round';
    for (i = 0; i < 2; i++) {
      if (w < i * 0.45) continue;
      u = (w * 1.1 + i * 0.5) % 1; a = Math.sin(Math.PI * u);
      ctx.globalAlpha = Math.min(1, a * 1.8);
      noteGlyph(ctx, c.x + c.face * (16 - 24 * u) * s + Math.sin(u * 9 + i * 2) * 2.5 * s, c.y - (100 + 34 * u) * s, s * (0.7 + 0.3 * u));
    }
    ctx.restore();
  }
  function drawDealer(ctx, view, env, st) {
    var c = cur, s = c.s, t = env.t, red = env.reduced, T = 7.2, ph = (((t - idle0) % T) + T) % T, pose = 0, k = 0, face = -1, hop = 0, wk = null, e, u, pv;
    ART.shadow(ctx, c.tx, c.y + s, 92 * s, env);
    ctx.save(); ctx.translate(c.tx, c.y + A.bounce * s); ctx.scale(s, s);
    if (A.rock) { pv = A.rock < 0 ? -21 : 21; ctx.translate(pv, 0); ctx.rotate(A.rock); ctx.translate(-pv, 0); }
    if (A.sq) ctx.scale(1 + A.sq, 1 - A.sq);
    trunkBody(ctx, env, st); trunkTop(ctx, env, spot, true); ctx.restore();
    if (A.hdl > 0.02) towBar(ctx, c, env);
    if (c.pose >= 0) { pose = c.pose; k = c.k; face = c.face; hop = red ? 0 : c.hop; wk = c.wk; }
    else {
      if (dex.sold) pose = 5;                               // nothing left to sell: he kicks back
      else if (ph < 1.4) { pose = 1; k = ph / 1.4; }
      else if (ph >= 3 && ph < 4.1) { pose = 2; k = (ph - 3) / 1.1; }
      else if (ph >= 5.5 && ph < 6.7) { pose = 3; k = (ph - 5.5) / 1.2; face = -1 + 2 * SS.smooth(Math.min(k, 1 - k) / 0.12); }
      if (show.tada < TADA && !red) {                       // all set up: a spin to face you, ta-da, then finger guns
        u = show.tada;
        if (u < 0.42) { e = u / 0.42; face = Math.cos(Math.PI * 3 * e); hop = Math.sin(Math.PI * e) * 12; pose = 9; k = e * 0.1; }
        else if (u < 0.95) { pose = 9; k = 0.1 + (u - 0.42) / 0.53 * 0.9; face = -1; }
        else { pose = 10; k = (u - 0.95) / (TADA - 0.95); face = -1; }
      }
      if (lookT > 0 && SS.state && SS.state.phase === 'day') { pose = 6; k = 1 - lookT / 1.3; face = -1; }   // a sale: he turns to the customer
      if (dealT > 0) {                                      // you bought something: a spin, then two thumbs up
        e = 1 - dealT / 1.5; pose = 4; k = e; face = -1; hop = 0;
        if (!red && e < 0.34) { u = e / 0.34; face = -Math.cos(u * TAU); hop = Math.sin(u * Math.PI) * 14; pose = 0; }
      }
    }
    if (Math.abs(face) < 0.08) face = face < 0 ? -0.08 : 0.08;
    ART.shadow(ctx, c.x, c.y, 52 * s * (1 - hop / 50), env);
    ctx.save(); ctx.translate(c.x, c.y - hop * s); ctx.scale(s * face, s); dexRig(ctx, env, pose, k, wk); ctx.restore();
    if (c.note >= 0 && !red) whistle(ctx, c, c.note);
  }

  /* ---- the perfect-squeeze meter -----------------------------------------------------------------------------------
     While a batch mixes (SS.Sim.squeezeInfo() not null) a chunky pill floats above the stand, over the pitcher and clear
     of every face: miss ends, the green good zone, the shining gold perfect zone. A lemon rides it, squashing at the
     turns; the gold pulses as the lemon crosses. The first tap is judged: the pill flashes the grade, then pops away.
     Drawn in screen pixels with a floor on its size, so it stays readable on a phone. */
  var SQD = DATA.squeeze || { perfect: [0.43, 0.57], good: [0.3, 0.7] };
  var MT = { on: false, t: 0, pos: 0.5, vel: 0, judged: false, grade: '', jt: 0, gone: -1, inGold: false, pulse: 0,
    chk: 0, slot: 0, cy: 0, snap: true, above: 0, lift: 0, p0: SQD.perfect[0], p1: SQD.perfect[1], g0: SQD.good[0], g1: SQD.good[1], x: 0, y: 0, w: 0, h: 0, vis: 0, trail: [0.5, 0.5, 0.5] };
  var GRADE = { perfect: '255,217,74', good: '95,220,147', miss: '255,138,122' };   // the flash over the pill
  function meterReset() { MT.on = true; MT.t = 0; MT.judged = false; MT.grade = ''; MT.jt = 0; MT.gone = -1; MT.pulse = 0; MT.inGold = false; MT.snap = true; }
  SS.on('squeeze:start', meterReset);
  SS.on('squeeze', function (p) { if (MT.on && !MT.judged && p && GRADE[p.grade]) { MT.judged = true; MT.grade = p.grade; MT.jt = 0; } });
  /** how high over the pitcher the meter's plate may come down to, stand units (awning, umbrella, or the crew's caps) */
  function standTop(up) {
    return (up.awning | 0) >= 2 || (up.stand | 0) >= 2 ? -216 : up.awning ? -262 : -172;   // it may cover the OPEN sign and the umbrella's crown: never a face
  }
  /** the meter can drop to here when a banner or toast covers its usual spot: over the awning or the umbrella, never a face */
  function standLow(up) { return (up.awning | 0) >= 2 || (up.stand | 0) >= 2 ? -196 : up.awning ? -232 : -172; }
  var sceneEl = null, SLOTS = [0, 0, 0, 0], ZERO = { left: 0, top: 0 };
  // banners and toasts let taps through (pointer-events: none), so elementFromPoint cannot see them: test their boxes.
  // .daybar-float is the "Tap the stand to squeeze faster" pill over the day bar, up whenever a batch mixes.
  var COVER = '#hud > *, #banner-root > *, #toast-root > *, #coach-root > :not(.coach-ring), #daybar .daybar-float';
  /** the top (scene px) of the highest HUD piece, banner, toast or coach tip over this box, or null when it is clear */
  function coverTop(x0, y0, x1, y1) {
    if (typeof document === 'undefined' || !document.querySelectorAll) return null;
    sceneEl = sceneEl || document.getElementById('scene');
    var b = sceneEl ? sceneEl.getBoundingClientRect() : ZERO, els = document.querySelectorAll(COVER), i, q, top = null;
    x0 += b.left; x1 += b.left; y0 += b.top; y1 += b.top;
    for (i = 0; i < els.length; i++) {
      q = els[i].getBoundingClientRect();
      if (q.width > 0 && q.right > x0 && q.left < x1 && q.bottom > y0 && q.top < y1 && (top === null || q.top - b.top < top)) top = q.top - b.top;
    }
    return top;
  }
  function meterInfo(st) {
    var S = SS.Sim, info = null;
    if (st && st.phase === 'day' && S && typeof S.squeezeInfo === 'function') { try { info = S.squeezeInfo(); } catch (e) { info = null; } }
    return info && typeof info.pos === 'number' ? info : null;
  }
  function stepMeter(st, dt) {
    var info = meterInfo(st), p;
    if (info) {
      if ((!MT.on || MT.gone >= 0) && !info.judged) meterReset();   // a new batch (whether or not 'squeeze:start' came first)
    }
    if (info && MT.on) {
      if (info.perfect && info.perfect.length === 2) { MT.p0 = info.perfect[0]; MT.p1 = info.perfect[1]; }
      if (info.good && info.good.length === 2) { MT.g0 = info.good[0]; MT.g1 = info.good[1]; }
      if (info.judged && !MT.judged) { MT.judged = true; MT.grade = GRADE[info.grade] ? info.grade : 'miss'; MT.jt = 0; }
      if (!MT.judged) {
        p = SS.clamp(info.pos, 0, 1);
        if (MT.t === 0) { MT.pos = p; MT.vel = 0; MT.trail[0] = MT.trail[1] = MT.trail[2] = p; }
        if (dt > 0) { MT.vel = (p - MT.pos) / dt; MT.trail.unshift(MT.pos); MT.trail.length = 3; }
        MT.pos = p;
        var inG = p >= MT.p0 && p <= MT.p1;
        if (inG && !MT.inGold) MT.pulse = 1;
        MT.inGold = inG;
      }
    } else if (!info && MT.on && MT.gone < 0) MT.gone = 0;   // the batch finished: fade out (a judged meter finishes its grade first)
    if (!MT.on) return;
    MT.t += dt; MT.pulse = Math.max(0, MT.pulse - dt * 3.2);
    if (MT.judged) MT.jt += dt;
    if (MT.gone >= 0) MT.gone += dt;
    if (MT.judged ? MT.jt > 1.15 : MT.gone > 0.3) MT.on = false;
  }
  function lemonOn(ctx, x, y, r, sx, sy, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sx, sy);
    ctx.fillStyle = 'rgba(27,31,59,.28)'; ctx.beginPath(); ctx.ellipse(1.5, r * 0.82, r * 0.9, r * 0.26, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); oval(ctx, -r * 1.08, 0, r * 0.26, r * 0.22, 0); oval(ctx, r * 1.08, 0, r * 0.26, r * 0.22, 0); inked(ctx, SQZ, 2.2);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * 0.8, 0, 0, TAU); inked(ctx, SQZ, 2.6);
    ctx.save(); ctx.clip(); ctx.fillStyle = '#f2ae00'; ctx.beginPath(); ctx.ellipse(r * 0.15, r * 0.62, r * 1.05, r * 0.45, 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * 0.8, 0, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.33, r * 0.34, r * 0.17, -0.35, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.15, -r * 0.72); ctx.quadraticCurveTo(r * 0.7, -r * 1.45, r * 1.15, -r * 1.05); ctx.quadraticCurveTo(r * 0.6, -r * 0.65, r * 0.15, -r * 0.72); inked(ctx, '#35c977', 1.8);
    ctx.restore();
  }
  function drawMeter(ctx, view, env, st) {
    stepMeter(st, env.dt || 0);
    if (!MT.on) { MT.vis = 0; return; }
    var up = (st && st.upgrades) || NOUP, s = view.laneScale(W.STAND_LANE), red = env.reduced, i;
    var w = SS.clamp(170 * s, 156, 236), h = Math.round(w * 0.17), r = h / 2;
    var cx = view.toX(W.STAND_X), cy = view.laneY(W.STAND_LANE) + standTop(up) * s - r - 6;
    cy = Math.max(cy, Math.min(view.h * 0.2, view.laneY(W.STAND_LANE) - 200 * s) + h);
    // a banner, toast or coach tip over its spot (looked up four times a second): it drops onto the awning; if that is
    // covered too it hops above whatever covers it (a coach tip pointing at the stand), or with no room up there (a
    // short landscape screen) onto the pavement in front of the stand, lifted clear of the coach tip or the day bar
    // when they reach up over it; it slides back once the way is clear
    var slots = SLOTS, base = view.laneY(W.STAND_LANE), lt = r + h * 0.9, x0 = cx - w / 2 - 6, x1 = cx + w / 2 + 6, top, y3 = base + 30 * s + r + 8;
    slots[0] = cy; slots[1] = Math.max(cy, base + standLow(up) * s); slots[2] = MT.above; slots[3] = y3 + MT.lift;
    if ((MT.chk -= env.dt || 0) <= 0 || MT.snap) {
      MT.chk = MT.snap ? 0.06 : 0.25;                        // look again straight after the UI has put up the mixing hint
      top = coverTop(x0, cy - lt, x1, cy + r + 6);
      if (top === null) MT.slot = 0;
      else if (coverTop(x0, slots[1] - lt, x1, slots[1] + r + 6) === null) MT.slot = 1;
      else {
        slots[2] = MT.above = top - r - 10;
        MT.slot = slots[2] - lt > 4 && coverTop(x0, slots[2] - lt, x1, slots[2] + r + 6) === null ? 2 : 3;
        if (MT.slot === 3) { top = coverTop(x0, y3 - lt, x1, y3 + r + 6); slots[3] = y3 + (MT.lift = top === null ? 0 : Math.min(0, top - r - 10 - y3)); }
      }
    }
    // a fresh meter appears in its spot (MT.t has already ticked here, so it cannot say "first frame")
    MT.cy = red || MT.snap ? slots[MT.slot] : MT.cy + (slots[MT.slot] - MT.cy) * (1 - Math.exp(-(env.dt || 0) * 12));
    MT.snap = false;
    cy = MT.cy;
    x0 = cx - w / 2; x1 = cx + w / 2;
    MT.x = cx; MT.y = cy; MT.w = w; MT.h = h;
    // appear: up out of the stand with an overshoot; disappear: a quick pop (after the grade has shown)
    var k = SS.clamp(MT.t / 0.28, 0, 1), sc = red ? 1 : SS.ease.outBack(k), al = red ? Math.min(1, MT.t / 0.15) : Math.min(1, MT.t / 0.08);
    var hold = MT.judged ? MT.jt - 0.85 : MT.gone >= 0 ? MT.gone : -1;
    if (hold > 0) {                                          // pops away: a little swell, then it shrinks to nothing (fading layers would go muddy)
      var q = SS.clamp(hold / 0.3, 0, 1);
      if (red) al *= 1 - q; else { sc *= q < 0.3 ? 1 + 0.1 * q / 0.3 : 1.1 * Math.pow(1 - (q - 0.3) / 0.7, 1.6); if (q > 0.8) al *= (1 - q) / 0.2; }
    }
    var shake = 0, flash = 0;
    if (MT.judged) {
      var j = MT.jt;
      flash = Math.max(0, 1 - j / 0.45);
      if (!red && MT.grade === 'perfect') sc *= 1 + 0.14 * Math.sin(Math.min(1, j / 0.32) * Math.PI) ;
      if (!red && MT.grade === 'miss') shake = Math.sin(j * 46) * 5 * Math.max(0, 1 - j / 0.4);
    }
    MT.vis = al;
    if (al <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = al;
    ctx.translate(cx + shake, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // drop shadow, the plate, the zones
    rr(ctx, x0 - 5, cy - r - 5 + 4, w + 10, h + 10, r + 5); ctx.fillStyle = 'rgba(19,26,58,.28)'; ctx.fill();
    rr(ctx, x0 - 5, cy - r - 5, w + 10, h + 10, r + 5); ctx.fillStyle = '#fff8e1'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); rr(ctx, x0, cy - r, w, h, r); ctx.clip();
    ctx.fillStyle = '#ffc9bd'; ctx.fillRect(x0, cy - r, w, h);
    var gx0 = x0 + MT.g0 * w, gx1 = x0 + MT.g1 * w, px0 = x0 + MT.p0 * w, px1 = x0 + MT.p1 * w;
    ctx.fillStyle = '#35c977'; ctx.fillRect(gx0, cy - r, gx1 - gx0, h);
    ctx.fillStyle = '#7fe8a9'; ctx.fillRect(gx0, cy - r, gx1 - gx0, h * 0.32);
    ctx.save(); ctx.translate(0, cy); ctx.fillStyle = goldFill(ctx, -r, r); ctx.fillRect(px0, -r, px1 - px0, h); ctx.restore();   // local y: one cached gradient however the meter moves
    var glow = MT.inGold && !MT.judged ? 1 : 0;
    if (!red) sweep(ctx, env, 1.6, px0, px1, cy - r, cy + r);
    if (glow || MT.pulse > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (0.18 * glow + 0.45 * MT.pulse) + ')'; ctx.fillRect(px0, cy - r, px1 - px0, h); }
    ctx.strokeStyle = 'rgba(27,31,59,.55)'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(gx0, cy - r); ctx.lineTo(gx0, cy + r); ctx.moveTo(gx1, cy - r); ctx.lineTo(gx1, cy + r);
    ctx.moveTo(px0, cy - r); ctx.lineTo(px0, cy + r); ctx.moveTo(px1, cy - r); ctx.lineTo(px1, cy + r); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x0, cy - r + 2, w, h * 0.22);
    if (flash > 0 && GRADE[MT.grade]) { ctx.fillStyle = 'rgba(' + GRADE[MT.grade] + ',' + (0.85 * flash) + ')'; ctx.fillRect(x0, cy - r, w, h); }
    ctx.restore();
    rr(ctx, x0, cy - r, w, h, r); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
    // the gold zone's pulse: a ring that swells off it as the lemon enters
    if (!red && MT.pulse > 0) {
      var pq = 1 - MT.pulse;
      rr(ctx, px0 - 3 - pq * 9, cy - r - 3 - pq * 9, px1 - px0 + 6 + pq * 18, h + 6 + pq * 18, r);
      ctx.strokeStyle = 'rgba(255,217,74,' + MT.pulse + ')'; ctx.lineWidth = 3.5 * MT.pulse + 0.5; ctx.stroke();
    }
    glowAt(ctx, (px0 + px1) / 2, cy, h * 1.4, '255,214,90', 0.25 + 0.5 * glow + 0.6 * MT.pulse);
    // the lemon rides the top rail like a bead, its needle through the zones: ghosts behind it, squash at the turns,
    // a lean into the run; when judged it squashes flat and springs back
    var lr = h * 0.56, lx = x0 + MT.pos * w, edge = Math.min(MT.pos, 1 - MT.pos), ly = cy - r - lr * 0.32;
    var sq = red ? 0 : SS.clamp(1 - edge / 0.09, 0, 1), lean = red ? 0 : SS.clamp(MT.vel * 0.06, -0.3, 0.3);
    var sx = 1 - 0.3 * sq, sy = 1 + 0.22 * sq;
    if (MT.judged && !red) {
      var jk = Math.min(1, MT.jt / 0.3), amp = (MT.grade === 'miss' ? 0.3 : 1) * Math.sin(jk * Math.PI) * (1 - jk * 0.4);
      sx = 1 + 0.5 * amp; sy = 1 - 0.38 * amp; lean = 0;
    }
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(lx, cy - r + 1); ctx.lineTo(lx, cy + r - 1); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke();
    if (!red && !MT.judged) for (i = 2; i >= 1; i--) {
      ctx.globalAlpha = al * 0.16 * (3 - i);
      lemonOn(ctx, x0 + MT.trail[i] * w, ly, lr * 0.9, 1, 1, 0);
    }
    ctx.globalAlpha = al;
    ctx.save(); ctx.translate(lx, ly + lr * 0.8); ctx.scale(sx, sy); lemonOn(ctx, 0, -lr * 0.8, lr, 1, 1, lean); ctx.restore();   // squash from its bottom
    // a nudge to tap while it runs (once judged, the grade is the flash on the pill and fx.js's words over it)
    if (!MT.judged) {
      var fs = Math.round(SS.clamp(h * 0.5, 12, 17)), ls = red ? 1 : 1 + 0.08 * Math.sin(MT.t * 9);
      ctx.font = fs + 'px ' + BAGEL; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.save(); ctx.translate(x1 + 9, cy + 1); ctx.scale(ls, ls);
      ctx.lineWidth = Math.max(3.5, fs * 0.3); ctx.strokeStyle = INK; ctx.strokeText('TAP!', 0, 1.5); ctx.strokeText('TAP!', 0, 0);
      ctx.fillStyle = '#ffffff'; ctx.fillText('TAP!', 0, 0);
      ctx.restore();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ *
   * The Golden Bell Parade (core.js ITEMS AND BELL contract, 5). A marching band crosses the back of the street, left to
   * right, on the sim's own clock and line (its bandX runs over the spawn bounds, which render.js sets to view.x0 - 70 ..
   * view.x1 + 70), so each group breaks off right where the band is; then it marches on out of sight.
   * Golden ring: the stand shimmers gold while it lasts.
   * ------------------------------------------------------------------ */
  var BAND = { on: false, start: 0, len: 14, x: 0, y: 0, top: 0, vis: false }, goldT = 0, goldOn = false, friendT = 0;
  var BAND_MEN = [                                          // dx: world units from the band's middle (it marches toward +x)
    { dx: -150, lane: 0.12, part: 'tuba' },
    { dx: -102, lane: 0.06, part: 'drum' }, { dx: -94, lane: 0.17, part: 'drum' },
    { dx: -50, lane: 0.06, part: 'horn' }, { dx: -42, lane: 0.17, part: 'horn' },
    { dx: -2, lane: 0.11, part: 'pole' }, { dx: 104, lane: 0.11, part: 'pole' },
    { dx: 140, lane: 0.14, part: 'major' }
  ];
  var BAND_ORDER = BAND_MEN.map(function (m, i) { return i; }).sort(function (a, b) { return BAND_MEN[a].lane - BAND_MEN[b].lane; });
  var BAND_LOOK = BAND_MEN.map(function (m, i) {
    var major = m.part === 'major';
    return { skin: SKIN[(i * 3 + 1) % SKIN.length], hair: hairOn(HAIR[(i * 5) % 8], SKIN[(i * 3 + 1) % SKIN.length]), style: i % 3 ? 'crop' : 'side', wear: 'jacket', shirt: major ? '#f4f6ff' : '#d83a30', build: [1, 2, 1, 0, 1, 1, 2, 1][i],
      shirt2: '#ffd83d', pants: major ? '#d83a30' : '#2f3a6b', shoe: '#ffffff', eye: i % 4, blush: i % 2 === 0, s: major ? 1.04 : 0.97 };
  });
  var bandPole = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  SS.on('parade:start', function (p) {
    var td = SS.state && SS.state.today;
    BAND.on = true; BAND.start = td ? td.clock : 0; BAND.len = (p && p.len) || (DATA.parade && DATA.parade.len) || 14;
  });
  SS.on('ring:special', function (p) { if (p && p.id === 'golden') goldOn = true; if (p && p.id === 'friend') friendT = 14; });
  SS.on('ring:end', function (p) { if (p && p.id === 'golden') goldOn = false; });
  SS.on('phase', function () { BAND.on = false; goldOn = false; friendT = 0; });
  /** the Friendly ring: little hearts float up beside every regular on their way over */
  function friendHearts(ctx, env, c, x, cy, s) {
    for (var k = 0; k < 2; k++) {
      var u = env.reduced ? 0.4 + k * 0.2 : (env.t * 0.7 + k * 0.5 + c.id * 0.13) % 1;
      ctx.globalAlpha = Math.sin(Math.PI * u);
      heartPath(ctx, x + (14 + 5 * Math.sin(u * 7 + k)) * s * (k ? -1 : 1), cy - (6 + 30 * u) * s, 6.5 * s);
      ctx.fillStyle = '#ff5d8f'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  /** a marching-band shako (or the drum major's taller one) on the head at hy, radius r */
  function shako(ctx, r, hy, tall, body, plume) {
    var base = hy - r * 0.5, top = base - r * tall, w = r * 0.98;
    ctx.beginPath(); ctx.moveTo(-w, base); ctx.lineTo(-w * 0.86, top); ctx.lineTo(w * 0.86, top); ctx.lineTo(w, base); ctx.closePath(); inked(ctx, body, 2.6);
    rr(ctx, -w, base - r * 0.24, w * 2, r * 0.24, 2); inked(ctx, '#ffd83d', 2);
    ctx.beginPath(); ctx.ellipse(r * 0.42, base + 1, r * 0.72, r * 0.16, 0.12, 0, Math.PI); ctx.fillStyle = INK; ctx.fill();
    star(ctx, 0.12 * r, (top + base - r * 0.24) / 2, r * 0.26, '#ffd83d');
    ctx.beginPath(); ctx.ellipse(-0.1 * r, top - r * 0.42, r * 0.28, r * 0.52, -0.25, 0, TAU); inked(ctx, plume, 2.2);
  }
  /** a brass bell flaring from (x, y) along angle a */
  function brassBell(ctx, x, y, a, len, w) {
    var c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c;
    ctx.beginPath(); ctx.moveTo(x + nx * 2.5, y + ny * 2.5);
    ctx.quadraticCurveTo(x + c * len * 0.7 + nx * 3, y + s * len * 0.7 + ny * 3, x + c * len + nx * w, y + s * len + ny * w);
    ctx.lineTo(x + c * len - nx * w, y + s * len - ny * w);
    ctx.quadraticCurveTo(x + c * len * 0.7 - nx * 3, y + s * len * 0.7 - ny * 3, x - nx * 2.5, y - ny * 2.5);
    ctx.closePath(); inked(ctx, '#ffd23a', 2.4);
    ctx.beginPath(); ctx.ellipse(x + c * len, y + s * len, w * 0.3, w, a, 0, TAU); inked(ctx, '#f2ae00', 2);
  }
  function brassTube(ctx, pts, lw) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = lw + 4; ctx.stroke(); ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = lw; ctx.stroke();
  }
  /** one band member's instrument and hat, in their own units (feet at 0,0, facing +x) */
  function bandKit(ctx, env, m, l, ph, i, sx, sy, s) {
    var H = W.CHAR_H * l.s, sh = LAST.sh, r = LAST.r, hy = LAST.hy, hx = LAST.hx, t = env.t, red = env.reduced, k, x, y;
    var ax = LAST.nx, ay = LAST.ny;                               // the near hand, head and shoulders, where person() just drew them
    if (m.part === 'drum') {
      x = 0.17 * H; y = sh + 0.44 * H;
      rr(ctx, x - 0.15 * H, y - 0.08 * H, 0.3 * H, 0.17 * H, 4); inked(ctx, '#f4f6ff', 2.6);
      ctx.beginPath();
      for (k = 0; k < 5; k++) { ctx.moveTo(x - 0.15 * H + k * 0.075 * H, y - 0.07 * H); ctx.lineTo(x - 0.15 * H + (k + 0.5) * 0.075 * H, y + 0.08 * H); }
      ctx.strokeStyle = '#d83a30'; ctx.lineWidth = 2.4; ctx.stroke();
      rr(ctx, x - 0.155 * H, y + 0.06 * H, 0.31 * H, 0.04 * H, 2); inked(ctx, '#d83a30', 2);
      ctx.beginPath(); ctx.ellipse(x, y - 0.08 * H, 0.15 * H, 0.04 * H, 0, 0, TAU); inked(ctx, '#fff8e1', 2.4);
      for (k = 0; k < 2; k++) {                                 // the sticks take turns
        var lift = red ? 0.5 : Math.max(0, Math.sin(t * 13 + k * Math.PI + i)), hx = k ? ax : x - 0.06 * H, hyy = k ? ay : y - 0.12 * H;
        ctx.beginPath(); ctx.moveTo(hx, hyy); ctx.lineTo(x + (k ? 0.06 : -0.03) * H, y - 0.08 * H - lift * 0.1 * H);
        ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#c98b55'; ctx.lineWidth = 2.5; ctx.stroke();
      }
    } else if (m.part === 'horn') {
      var a = -0.22 + (red ? 0 : 0.06 * Math.sin(t * 3.4 + i)), mx = hx + r * 0.9, my = hy + r * 0.38, ex = mx + Math.cos(a) * 0.2 * H, ey = my + Math.sin(a) * 0.2 * H;
      brassTube(ctx, [mx, my, ex, ey], 3.4);
      rr(ctx, mx + 0.06 * H, my - 0.02 * H - 6, 0.08 * H, 8, 2); inked(ctx, '#ffd23a', 2);   // the valves
      brassBell(ctx, ex, ey, a, 0.13 * H, 0.06 * H);
      if (!red) for (k = 0; k < 2; k++) {                      // notes float off the bell
        var u = (t * 0.8 + k * 0.5 + i * 0.37) % 1;
        ctx.globalAlpha = Math.sin(Math.PI * u);
        noteGlyph(ctx, ex + 0.13 * H + 14 * u, ey - 6 - 34 * u + Math.sin(u * 8 + i) * 3, 0.7 + 0.3 * u);
        ctx.globalAlpha = 1;
      }
    } else if (m.part === 'tuba') {
      x = 0.03 * H; y = sh + 0.32 * H;
      ctx.beginPath(); ctx.arc(x, y, 0.15 * H, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 7; ctx.stroke();
      brassTube(ctx, [x - 0.12 * H, y - 0.1 * H, x - 0.13 * H, sh - 0.12 * H], 5);
      brassBell(ctx, x - 0.13 * H, sh - 0.1 * H, -Math.PI / 2 - 0.25, 0.16 * H, 0.13 * H);
      rr(ctx, x + 0.08 * H, y - 0.08 * H, 0.06 * H, 0.12 * H, 2); inked(ctx, '#ffd23a', 2);
    } else if (m.part === 'pole') {
      var top = hy - r - 0.74 * H;
      ctx.beginPath(); ctx.moveTo(ax, ay + 0.24 * H); ctx.lineTo(ax, top); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#c98b55'; ctx.lineWidth = 3.5; ctx.stroke();
      dot(ctx, ax, top - 3, 5, '#ffd83d', 2.2);
      var q = bandPole[i === 5 ? 0 : 1];
      q.x = sx + ax * s; q.y = sy + top * s;
    } else if (m.part === 'major') {                            // the drum major twirls the baton
      k = red ? 0.7 : t * 7;
      var bx = Math.cos(k) * 0.24 * H, by = Math.sin(k) * 0.24 * H;
      ctx.beginPath(); ctx.moveTo(ax - bx, ay - by); ctx.lineTo(ax + bx, ay + by);
      ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#f4f6ff'; ctx.lineWidth = 3; ctx.stroke();
      dot(ctx, ax + bx, ay + by, 5, '#ffd83d', 2); dot(ctx, ax - bx, ay - by, 3.5, '#ffd83d', 2);
    }
    ctx.translate(hx, 0); shako(ctx, r, hy, m.part === 'major' ? 1.9 : 1.25, m.part === 'major' ? '#2a1f4d' : '#f4f6ff', m.part === 'major' ? '#ffd83d' : '#ff6257'); ctx.translate(-hx, 0);
  }
  /** the banner the two pole bearers carry: GOLDEN BELL PARADE on gold, with a red scalloped fringe */
  function bandBanner(ctx, env, s) {
    var a = bandPole[0], b = bandPole[1], x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), w = x1 - x0, y0 = Math.min(a.y, b.y) + 6 * s, h = Math.max(44 * s, 32), i, n = 8;
    if (w < 20) return;
    if (w < 168) { x0 -= (168 - w) / 2; x1 += (168 - w) / 2; w = 168; }   // never too small to read on a phone: it overhangs the poles
    var wave = env.reduced ? 0 : Math.sin(env.t * 4) * 2.5 * s;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0);
    ctx.lineTo(x1, y0 + h);
    for (i = n; i > 0; i--) ctx.quadraticCurveTo(x0 + w * (i - 0.5) / n, y0 + h + 10 * s + (i & 1 ? wave : -wave), x0 + w * (i - 1) / n, y0 + h);
    ctx.closePath();
    ctx.fillStyle = '#ffd23a'; ctx.fill();
    ctx.save(); ctx.clip();                                       // gold cloth: a bright band along the top, a deep one along the fringe
    ctx.fillStyle = '#fff3b0'; ctx.fillRect(x0, y0, w, h * 0.26); ctx.fillStyle = '#f2ae00'; ctx.fillRect(x0, y0 + h * 0.8, w, h * 0.2 + 14 * s);
    ctx.restore();
    ctx.strokeStyle = '#d83a30'; ctx.lineWidth = 5 * s; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    fitText(ctx, 'GOLDEN BELL PARADE', '', BAGEL, Math.max(16, Math.round(25 * s * 4) / 4), w - 14);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    inkText(ctx, 'GOLDEN BELL PARADE', (x0 + x1) / 2, y0 + h * 0.5, '#ffffff', Math.max(3, 5 * s));
  }
  function drawBand(ctx, view, env) {
    var td = SS.state && SS.state.today;
    BAND.vis = false;
    if (!BAND.on || !td || !view.toX) return;
    var u = (td.clock - BAND.start) / BAND.len, bx = view.x0 - 70 + (view.x1 - view.x0 + 140) * u;
    if (bx - 200 > view.x1 + 40) { BAND.on = false; return; }   // marched out of sight
    var ph = bx * TAU / stepLen(BAND_LOOK[0], 'band'), j, i, m, l, s, x, y;      // in step, by the ground they cover
    O.kind = 'band'; O.mv = 1; O.breath = 0; O.mood = 0.85; O.expr = null; O.cache = true; O.lit = -1; O.nw = null; O.drink = null; O.hold = undefined; O.fhold = null;
    O.hop = O.bob = O.lean = O.sway = O.crouch = O.nod = O.peek = O.tilt = O.tap = O.push = O.fw = O.hair = 0; O.sy = 1; O.stride = 1; O.blink = O.thumb = O.fthumb = false;
    for (j = 0; j < BAND_ORDER.length; j++) {
      i = BAND_ORDER[j]; m = BAND_MEN[i]; l = BAND_LOOK[i];
      s = view.laneScale(m.lane); x = view.toX(bx + m.dx); y = view.laneY(m.lane);
      ART.shadow(ctx, x, y, 46 * l.s * s, env);
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      O.phase = ph + (m.part === 'major' ? 0.4 : 0); O.armUp = m.part === 'major' ? 1 : m.part === 'horn' ? 0.62 : m.part === 'pole' ? 0.5 : m.part === 'drum' ? 0.32 : 0.4;
      person(ctx, l, O);
      bandKit(ctx, env, m, l, ph, i, x, y, s);
      ctx.restore();
    }
    s = view.laneScale(0.11);
    bandBanner(ctx, env, s);
    BAND.x = view.toX(bx); BAND.y = view.laneY(0.11); BAND.top = Math.min(bandPole[0].y, bandPole[1].y); BAND.vis = BAND.x > -260 * s && BAND.x < view.w + 260 * s;
  }
  /* A parade group: the customer the sim made (qty = the group's order) walks with a few friends, and wears the order badge. */
  var MATE_KINDS = ['kid', 'parent', 'teen', 'elder', 'kid', 'tourist'];
  var MATE_AT = [[-27, -7], [25, -10], [-3, -19]];        // world-unit x and px depth (up = further back), per friend
  function matesOf(c) {
    var l = lookOf(c), k;
    if (!l.mates) {
      l.mates = [];
      for (k = 0; k < Math.min(3, (c.qty | 0) - 1); k++) l.mates.push({ id: 'g' + c.id + '_' + k, seed: (c.seed | 0) + 7919 * (k + 1), kind: MATE_KINDS[(c.seed + k) % MATE_KINDS.length],
        x: 0, lane: 0, dir: 1, speed: 0, state: 'walk', stateT: 0, hasDrink: false, mood: 0.7, patience: 1, bubble: null });
    }
    return l.mates;
  }
  /** the friends do as the one who orders does (walk, wait, sip, cheer), each a beat behind */
  function drawMates(ctx, view, env, c, flavorCol) {
    var mates = matesOf(c), s = view.laneScale(c.lane), y = view.laneY(c.lane), flip = c.dir < 0 && !inLine(c) ? -1 : 1, k, q, m;
    for (k = mates.length - 1; k >= 0; k--) {
      q = MATE_AT[k]; m = mates[k];
      m.x = c.x + q[0] * flip; m.lane = c.lane; m.dir = c.dir; m.speed = c.speed; m.state = c.state === 'order' ? 'queue' : c.state; m.stateT = Math.max(0, (c.stateT || 0) - 0.22 * (k + 1));
      m.hasDrink = c.hasDrink; m.mood = Math.max(0.3, c.mood || 0); m.patience = c.patience; m.bubble = c.bubble;
      figure(ctx, env, m, lookOf(m), flavorCol, view.toX(m.x), y + q[1] * s, s);
    }
  }
  var groupLab = {}, groupW = {};
  function groupBadge(ctx, env, c, x, cy, s) {
    var txt = groupLab[c.qty] || (groupLab[c.qty] = 'x' + (c.qty | 0)), fs = Math.round(15 * Math.max(0.8, s)), w;
    ctx.font = fs + 'px ' + BAGEL; w = (groupW[txt + fs] || (groupW[txt + fs] = ctx.measureText(txt).width)) + 18;   // measured once per label and size
    var y = cy - fs * 0.7 + (env.reduced ? 0 : Math.sin(env.t * 5 + c.id) * 1.5);
    pill(ctx, x, y, w + fs, fs * 1.5, '#ffd83d');
    dot(ctx, x - w / 2 - fs * 0.1, y, fs * 0.42, '#ff6257', 2);            // a little cup count dot
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    inkText(ctx, txt, x + fs * 0.25, y + 1, '#ffffff', Math.max(3, fs * 0.3));
    return y - fs * 0.8;
  }
  function drawGold(ctx, view, env) {
    if (!(goldT > 0.01)) return;
    var s = view.laneScale(W.STAND_LANE), x = view.toX(W.STAND_X), y = view.laneY(W.STAND_LANE), p = env.reduced ? 0 : Math.sin(env.t * 3);
    ctx.save(); ctx.globalAlpha = goldT;
    ctx.save(); ctx.translate(x, y + 2 * s); ctx.scale(1, 0.24); glowAt(ctx, 0, 0, 230 * s, '255,196,30', 0.9); ctx.restore();   // a pool of gold light round the stand
    glowAt(ctx, x, y - 110 * s, 180 * s, '255,190,40', 0.28 + 0.08 * p);
    glowAt(ctx, x - 62 * s, y - 104 * s, 50 * s, '255,236,150', 0.8);      // the cups on the counter
    glints(ctx, env, [x - 84 * s, y - 150 * s, x + 74 * s, y - 120 * s, x - 22 * s, y - 196 * s, x + 32 * s, y - 64 * s, x - 62 * s, y - 112 * s, x + 96 * s, y - 40 * s], 16 * s, 0.3);
    var fs = Math.max(15, Math.round(24 * s)), bx = x + 84 * s, by = y - 196 * s + (env.reduced ? 0 : Math.sin(env.t * 4) * 3 * s);
    ctx.font = fs + 'px ' + BAGEL; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    pill(ctx, bx, by, fs * 2.4, fs * 1.45, '#ffd83d');                    // every cup counts double
    inkText(ctx, 'x2', bx, by + 1, '#ffffff', Math.max(3, fs * 0.28));
    ctx.restore();
  }

  SS.Actors = {
    drawPerson: person,                                    // (ctx, look, opts) -> head-top height; look and opts are documented above person()
    update: function (dt, view, env) {
      if (++frameNo % 300 === 0) looks.forEach(function (l, id) { if (frameNo - l.seen > 900) looks.delete(id); });   // looks (and their cached art) of people long gone
      tapT = Math.max(0, tapT - dt); pokeT = Math.max(0, pokeT - dt); bellT = Math.max(0, bellT - dt); cheerT = Math.max(0, cheerT - dt);
      dealT = Math.max(0, dealT - dt); lookT = Math.max(0, lookT - dt); lookCD -= dt;
      for (var id in glowT) if (glowT[id] > 0) glowT[id] = Math.max(0, glowT[id] - dt);
      if (view && view.toX && env) showStep(dt, view, env);
      if (show.mode === SET) limT = dex.on && dex.lim ? limT + dt : 0;
      goldT += ((goldOn ? 1 : 0) - goldT) * Math.min(1, dt * 4); friendT = Math.max(0, friendT - dt);
    },
    draw: function (ctx, view, env) {
      var st = SS.state, today = st && st.today, list = today && today.customers ? today.customers.slice() : [];
      var fl = DATA.byId(DATA.flavors, (st && st.flavor) || 'classic') || DATA.flavors[0], on = show.mode !== AWAY, dl = 1e9, n = list.length, i = 0;
      list.sort(function (a, b) { return a.lane - b.lane; });
      Z = zOf(view); ghostWas = ghostNow; ghostNow = ghostN = 0;
      if (on) { place(view); dl = (spot.x - 26 * spot.s - view.toX(W.STAND_X)) / view.laneScale(W.STAND_LANE); }
      drawBand(ctx, view, env);                               // the parade marches along the back of the street
      for (; i < n && list[i].lane < W.STAND_LANE; i++) drawCustomer(ctx, view, env, list[i], fl.color);
      drawStand(ctx, view, env, st, dl);
      drawGold(ctx, view, env);
      for (; i < n && list[i].lane < W.DEALER_LANE; i++) drawCustomer(ctx, view, env, list[i], fl.color);
      if (on) drawDealer(ctx, view, env, st);
      for (; i < n; i++) drawFront(ctx, view, env, list[i], fl.color);
      if (today && today.tips && today.tips.length) drawTips(ctx, view, env, today.tips);
      lineMarks(view, list, today, st);
      for (i = 0; i < n; i++) drawOverhead(ctx, view, env, list[i], st, today);
      if (on) { ctx.save(); ctx.translate(cur.tx, cur.y); ctx.scale(spot.s, spot.s); trunkTop(ctx, env, spot); ctx.restore(); }   // his sign reads over the walkers and their bubbles
      drawMeter(ctx, view, env, st);
    },
    /** screen-space hit test: tips first (generous), then Dex and his trunk (once he is set up), then the stand */
    hit: function (sx, sy) {
      var st = SS.state, today = st && st.today, view = SS.view, i, p, s;
      if (!st || !view) return null;
      var tips = (today && today.tips) || [];
      for (i = 0; i < tips.length; i++) {
        var t = tips[i], r = Math.max(28, 20 * view.laneScale(t.lane));
        var dx = sx - view.toX(t.x), dy = sy - (view.laneY(t.lane) - 12 * view.laneScale(t.lane));
        if (dx * dx + dy * dy <= r * r) return { type: 'tip', id: t.id };
      }
      if (dexOn(st) && show.mode === SET) {
        p = dexLayout(view); s = p.s;
        if (sx >= Math.min(p.x - 34 * s, p.tx + (p.dx - 46) * s) && sx <= Math.max(p.x + 30 * s, p.tx + 46 * s) &&
          sy <= p.y + 14 && sy >= p.y - (150 + p.lift + (dex.lim && !dex.sold ? 48 : 0)) * s) return { type: 'dealer' };
      }
      if (!today) return null;
      // the meter is part of the stand: taps on it after the judged one still squeeze faster, as taps on the stand do
      if (MT.on && MT.vis > 0.3 && Math.abs(sx - MT.x) <= MT.w / 2 + 16 && Math.abs(sy - MT.y) <= MT.h + 24) return { type: 'stand' };
      s = view.laneScale(W.STAND_LANE); var x = view.toX(W.STAND_X), y = view.laneY(W.STAND_LANE);
      if (Math.abs(sx - x) <= 104 * s && sy <= y + 6 && sy >= y - 220 * s) return { type: 'stand' };
      return null;
    },
    /** where Dex's feet (x, y), height (h), trunk (tx, ty) and sign (sx, sy) are drawn right now in screen px; null when he is not in the scene */
    dealerPos: function () {
      var view = SS.view, c;
      if (!view || !view.toX || show.mode === AWAY) return null;
      c = place(view);
      return { x: c.x, y: c.y, h: 120 * c.s, tx: c.tx, ty: c.y - 60 * c.s, sx: c.tx + spot.dx * c.s, sy: c.y - (116 + spot.lift + (spot.lift > 0 ? 15.5 : 11)) * c.s };
    },
    /** the Golden Bell Parade's band on screen right now: {x, y} its middle at its feet, top = the banner's top; null when it is not in view */
    bandPos: function () { return BAND.on && BAND.vis ? { x: BAND.x, y: BAND.y, top: BAND.top } : null; },
    /** where the squeeze meter is on screen right now ({x, y} its centre, w, h), or null while it is not showing */
    meterPos: function () { return MT.on && MT.vis > 0 ? { x: MT.x, y: MT.y, w: MT.w, h: MT.h } : null; },
    /** true once Dex is set up today (after 'dealer:setup' 'ready'); false while he is away or mid-show */
    dealerReady: function () { return show.mode === SET && dexOn(SS.state); },
    /** main.js: a tap on the stand that the sim turned down (nothing to squeeze yet, or too soon after the last) */
    poke: function () { pokeT = 0.16; },
    /** the customise screen's live preview of the stand with a given look (never touches the scene) */
    drawStandPreview: drawStandPreview,
    /** debug.js: play his entrance ('arrive') or his exit ('leave') right now */
    replay: function (kind) {
      var view = SS.view, st = SS.state, ph = st ? st.phase : '';
      if (!view || !view.toX) return;
      dex.at = -1e9;
      if (kind === 'leave') { if (show.mode === IN || show.mode === SET) { begin(OUT, ph, view, 0); fire(); show.hold = true; } return; }
      show.hold = false;
      if (show.mode !== AWAY) away();
      if (dexOn(st)) begin(IN, ph, view, 0);
    }
  };
})();
