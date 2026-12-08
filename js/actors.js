/* Squeeze Street — actors.js: the stand, the vendor, customers, bubbles, tip coins, the badges
 * over regulars, and Dex the Dealer with his rolling trunk: on the mornings he visits he tows it in and
 * sets up (emitting 'dealer:setup' steps), and at closing he packs up and rolls off.
 * SS.Actors.dealerPos() tells FX where Dex is; dealerReady() says he is open for business.
 * While a batch mixes, the perfect-squeeze meter floats over the stand (meterPos() tells FX where); the franchise plaque
 * and the Chapter 2 gold looks are drawn with the stand.
 * People share one rig, person(): two-part limbs with knees and elbows, a body and a head. Each kind has its own gait (GAIT), and
 * figure() gives every customer a pose for what they are doing: walking, waiting, ordering, and how the drink went down. A look's
 * head and body are painted once (part()) and blitted; limbs, ponytails and whatever is in a hand stay live. */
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
  SS.on('brew:tap', function () { tapT = 0.22; });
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
  function shadow(ctx, x, y, rx, s) {
    ctx.fillStyle = 'rgba(19,26,58,.22)'; ctx.beginPath(); ctx.ellipse(x, y, rx * s, rx * 0.26 * s, 0, 0, TAU); ctx.fill();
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
  /** a cup of lemonade, bottom centre at (x, y), tipped by a */
  function cupIn(ctx, x, y, col, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(6, -19); ctx.lineTo(10, -30); ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.stroke(); ctx.strokeStyle = '#ff6257'; ctx.lineWidth = 2; ctx.stroke();   // straw
    ctx.beginPath(); ctx.moveTo(-6.5, -18); ctx.lineTo(6.5, -18); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ink(ctx, '#ffffff', 2.6);
    ctx.beginPath(); ctx.moveTo(-5, -13.5); ctx.lineTo(5, -13.5); ctx.lineTo(3.8, -1.5); ctx.lineTo(-3.8, -1.5); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-3.4, -12, 1.8, 8);                                          // glint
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
      case 'cup': cupIn(ctx, hx + 2, hy + 7, o.drink || '#ffe066', o.cupA || 0); break;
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
        the shoulders, or from the head's centre with nhead / fhead, and how much: 0..1), hold / fhold (what each hand carries), cupA, thumb,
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
  var O = { kind: '', cache: true };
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
    o.nx = o.ny = o.fx = o.fy = o.nw = o.fw = 0; o.nhead = o.fhead = o.thumb = o.fthumb = false; o.drink = null; o.caneX = null; o.caneY = 0;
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
     scratch canvas and laid down at once: alpha on each part would show the arms and legs through one another. */
  var ghost = null;
  function drawFront(ctx, view, env, c, col) {
    // by place, not state: the line's lane stays solid, and nobody blinks as they turn to the line or walk off with a drink
    var a = 1 - 0.45 * SS.clamp((c.lane - W.QUEUE_LANE) / (W.PASS_LANES[1][0] - W.QUEUE_LANE), 0, 1) * (1 - SS.clamp((Math.abs(c.x - W.STAND_X) - 100) / 40, 0, 1));
    if (a >= 1 || !ctx.getTransform) { drawCustomer(ctx, view, env, c, col); return; }
    var cv = ctx.canvas, m = ctx.getTransform(), s = view.laneScale(c.lane), x = view.toX(c.x), y = view.laneY(c.lane), up = c.group ? 250 : 216;
    var l = Math.max(0, Math.floor(m.a * (x - 78 * s) + m.e)), t = Math.max(0, Math.floor(m.d * (y - up * s) + m.f));
    var w = Math.min(cv.width, Math.ceil(m.a * (x + 78 * s) + m.e)) - l, h = Math.min(cv.height, Math.ceil(m.d * (y + 16 * s) + m.f)) - t;
    if (w <= 0 || h <= 0) return;
    if (!ghost) ghost = document.createElement('canvas').getContext('2d');
    // a scratch canvas just big enough for one figure (it only ever grows): compositing through a full-size one cost milliseconds each
    if (ghost.canvas.width < w || ghost.canvas.height < h) { ghost.canvas.width = Math.max(ghost.canvas.width, w + 16); ghost.canvas.height = Math.max(ghost.canvas.height, h + 16); }
    ghost.setTransform(1, 0, 0, 1, 0, 0); ghost.clearRect(0, 0, w, h);
    ghost.setTransform(m.a, m.b, m.c, m.d, m.e - l, m.f - t); drawCustomer(ghost, view, env, c, col);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(ghost.canvas, 0, 0, w, h, l, t, w, h); ctx.restore();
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
   * ------------------------------------------------------------------ */
  var CUS = DATA.custom && DATA.custom.stand, DEF_LOOK = null, NOUP = {}, COL = {}, suitWave = 0;
  var WOOD = '#c98b55', SQZ = '#ffd83d', BAGEL = '"Bagel Fat One", "Arial Rounded MT Bold", system-ui, sans-serif', FIG = 'Figtree, system-ui, sans-serif';
  var BALLOON = ['#ff6257', '#4cc3f0', '#ffd83d'], FLAG = ['#ff6257', '#ffd83d', '#35c977', '#4cc3f0', '#ff5d8f'];
  var BULB = ['#fff4b8', '#ffd83d', '#ff9f43', '#ff8fb3', '#8fd3ff'], BLOOM = ['#ff5d8f', '#ffffff', '#ff9f43', '#b9a2ff'];
  var SLICES = [[-80, -56], [-62, -14], [-30, -66], [-18, -12], [14, -64], [24, -14], [64, -8], [82, -50]];
  function standLook(st) {
    return (st && st.custom && st.custom.stand) || DEF_LOOK || (DEF_LOOK = DATA.customDefaults ? DATA.customDefaults().stand : { decor: [] });
  }
  function opt(slot, id) { var list = CUS && CUS[slot]; return (list && id && DATA.byId(list, id)) || null; }
  function has(look, id) { return !!(look.decor && look.decor.indexOf(id) >= 0); }
  var shadeMap = new Map();
  /** a hex colour mixed toward white (k > 0) or black (k < 0); cached, the same few are asked for every frame */
  function shadeHex(hex, k) {
    var key = hex + k, v = shadeMap.get(key);
    if (v) return v;
    var n = parseInt(String(hex).slice(1, 7), 16) || 0, to = k < 0 ? 0 : 255, a = Math.abs(k);
    function c(x) { return Math.round(x + (to - x) * a); }
    v = 'rgb(' + c(n >> 16 & 255) + ',' + c(n >> 8 & 255) + ',' + c(n & 255) + ')';
    if (shadeMap.size > 300) shadeMap.clear();
    shadeMap.set(key, v);
    return v;
  }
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
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { fits.clear(); });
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
  function grainIn(ctx, x0, w, y0, h, col) {
    ctx.strokeStyle = shadeHex(col, -0.22); ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath();
    for (var y = y0 + 18; y < y0 + h - 4; y += 18) { ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y); }
    for (var i = 0, gy = y0 + 7; gy < y0 + h; i++, gy += 9) {
      var gx = x0 + 10 + ((i * 37) % Math.max(20, w - 50));
      ctx.moveTo(gx, gy); ctx.bezierCurveTo(gx + 12, gy - 3, gx + 22, gy + 3, gx + 34, gy);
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

  /* The franchise plaque: a gold medallion on a pleated rosette, pinned to the counter's front corner, ribbon tails
     hanging below. "#N" is the franchise being played; from the third franchise on it wears a crown and a bead ring. */
  var plq = { n: -1, txt: '' };
  function plaque(ctx, env, n, lvl) {
    var x = -W.STAND_W / 2 - 3, y = -57, red = env.reduced, sw = red ? 0 : Math.sin(env.t * 1.6) * 1.6 + (env.wind || 0) * 3, i, k, big = lvl >= 3;
    if (plq.n !== n) { plq.n = n; plq.txt = '#' + n; }
    var tails = big ? [-1, 0, 1] : [-1, 1];
    for (i = 0; i < tails.length; i++) {
      k = tails[i]; var tx = x + k * 6, bx = x + k * 10 + sw * (1 + Math.abs(k) * 0.4), by = y + (k ? 31 : 37);
      ctx.beginPath(); ctx.moveTo(tx - 4.5, y + 4); ctx.lineTo(tx + 4.5, y + 4); ctx.lineTo(bx + 5, by); ctx.lineTo(bx, by - 5); ctx.lineTo(bx - 5, by); ctx.closePath();
      ctx.lineJoin = 'round'; inked(ctx, k === 0 ? '#d83a30' : k < 0 ? '#7a5cff' : '#5a3fd9', 2.2);
      ctx.strokeStyle = 'rgba(255,217,74,.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tx, y + 6); ctx.lineTo(bx, by - 7); ctx.stroke();
    }
    var R = big ? 19 : 17;
    ctx.beginPath();
    for (i = 0; i < 32; i++) { var a = i * TAU / 32, q = i & 1 ? R - 3 : R; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath(); inked(ctx, '#7a5cff', 2.4);
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (i = 0; i < 16; i++) { a = i * TAU / 16; ctx.moveTo(x + Math.cos(a) * (R - 9), y + Math.sin(a) * (R - 9)); ctx.lineTo(x + Math.cos(a) * (R - 3.5), y + Math.sin(a) * (R - 3.5)); }
    ctx.stroke();
    if (big) for (i = 0; i < 14; i++) { a = i * TAU / 14 + 0.1; pip(ctx, x + Math.cos(a) * (R - 6.5), y + Math.sin(a) * (R - 6.5), 1.6, '#ffe27a', 0.9); }
    var r = 12.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = goldFill(ctx, y - r, y + r); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r - 3, 0, TAU); ctx.strokeStyle = 'rgba(122,74,6,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 1, 0, TAU); ctx.clip(); sweep(ctx, env, 2.6, x - r, x + r, y - r, y + r, 1.3); ctx.restore();
    fitText(ctx, plq.txt, '', BAGEL, 13, r * 1.6);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,248,214,.9)'; ctx.fillText(plq.txt, x + 0.7, y + 1.9);   // stamped into the metal: a lit lower edge
    ctx.fillStyle = '#5a3302'; ctx.fillText(plq.txt, x, y + 0.9);
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, r - 2.2, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
    if (big) {                                               // a little crown on top
      var cy = y - R - 2;
      ctx.beginPath(); ctx.moveTo(x - 8, cy + 4); ctx.lineTo(x - 9, cy - 5); ctx.lineTo(x - 4, cy - 1); ctx.lineTo(x, cy - 8); ctx.lineTo(x + 4, cy - 1); ctx.lineTo(x + 9, cy - 5); ctx.lineTo(x + 8, cy + 4); ctx.closePath();
      ctx.fillStyle = goldFill(ctx, cy - 8, cy + 4, true); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
      pip(ctx, x, cy - 8.5, 1.6, '#ffe27a', 1); pip(ctx, x, cy + 0.5, 1.5, '#ff5d8f', 0);
    }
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
    ctx.save(); ctx.translate(x + PROP_W.fountain / 2, 0); ctx.scale(1.2, 1.2);
    var c = 0, col = (fl && fl.color) || '#ffe14d', t = env.t, red = env.reduced, s, i;
    // the basin
    ctx.beginPath(); ctx.moveTo(c - 30, -20); ctx.lineTo(c + 30, -20); ctx.lineTo(c + 26, 0); ctx.lineTo(c - 26, 0); ctx.closePath(); inked(ctx, MARBLE, 2.8);
    ctx.fillStyle = 'rgba(160,140,110,.28)'; ctx.fillRect(c + 10, -18, 16, 17);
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
  function statue(ctx, env, x) {
    ctx.save(); ctx.translate(x + PROP_W.statue / 2, 0); ctx.scale(1.14, 1.14);
    var c = 0, night = SS.light(env.dayT).night;
    glowAt(ctx, c, -84, 46, '255,214,110', 0.35 + 0.5 * night);
    box(ctx, c - 26, -12, 52, 12, 3, MARBLE);
    box(ctx, c - 20, -46, 40, 36, 3, MARBLE);
    ctx.fillStyle = 'rgba(160,140,110,.3)'; ctx.fillRect(c + 9, -44, 9, 33);
    box(ctx, c - 24, -54, 48, 9, 3, goldFill(ctx, -54, -45, true));
    box(ctx, c - 27, -15, 54, 5, 2.5, goldFill(ctx, -15, -10, true));
    rr(ctx, c - 14, -38, 28, 14, 3); ctx.fillStyle = goldFill(ctx, -38, -24, true); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    star(ctx, c, -31, 4.6, '#fff4c4');
    if (SS.Mascot && SS.Mascot.sprite && SS.Mascot.sprite(84, { gold: true, outfit: 'ceo' })) SS.Mascot.draw(ctx, c, -88, 76, { gold: true, outfit: 'ceo' });
    else { ctx.beginPath(); ctx.ellipse(c, -84, 28, 20, -0.35, 0, TAU); ctx.fillStyle = goldFill(ctx, -104, -64); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); }
    glints(ctx, env, [c - 14, -96, c + 18, -80, c - 2, -120], 5.5, 0.9);
    ctx.restore();
  }

  /** the counter body, its paint and pattern, the top, and the tier extras (plank lines, wheels, bulbs) */
  function counter(ctx, env, up, tier, c) {
    var hw = W.STAND_W / 2, i;
    if (c.pattern === 'gold') goldLeaf(ctx, env, -hw, -72, W.STAND_W, 72, 8);
    else box(ctx, -hw, -72, W.STAND_W, 72, 8, c.body);
    if (c.pattern && c.pattern !== 'gold') {
      ctx.save(); rr(ctx, -hw, -72, W.STAND_W, 72, 8); ctx.clip();
      if (c.pattern === 'stripes') stripesIn(ctx, -hw, W.STAND_W, -72, 72);
      else if (c.pattern === 'wood') grainIn(ctx, -hw, W.STAND_W, -72, 72, c.body);
      else for (i = 0; i < SLICES.length; i++) slice(ctx, SLICES[i][0], SLICES[i][1], 8);
      ctx.restore(); rr(ctx, -hw, -72, W.STAND_W, 72, 8); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    }
    box(ctx, -hw - 8, -82, W.STAND_W + 16, 14, 6, c.lip);
    if ((up.stand | 0) === 0 && !c.pattern) { ctx.strokeStyle = c.trim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-hw + 30, -66); ctx.lineTo(-hw + 30, -4); ctx.moveTo(hw - 38, -66); ctx.lineTo(hw - 38, -4); ctx.stroke(); }
    if ((up.stand | 0) >= 3) {
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-hw + 26, 0, 15, 0, TAU); ctx.arc(hw - 26, 0, 15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c9cde6'; ctx.beginPath(); ctx.arc(-hw + 26, 0, 6, 0, TAU); ctx.arc(hw - 26, 0, 6, 0, TAU); ctx.fill();
      for (var b = 0; b < 9; b++) { ctx.fillStyle = (Math.floor(env.t * 3) + b) % 2 ? '#fff4b8' : '#ffd83d'; ctx.beginPath(); ctx.arc(-hw + 10 + b * 20, -75, 3.5, 0, TAU); ctx.fill(); }
    }
  }

  /** the shade: full awning on posts (stand or awning upgrade 2+), the umbrella (awning 1), or, with neither, a small
      canopy only when a custom awning was picked. Returns where strings (bunting, lights) hang: {x, y} or null */
  var hangAt = { x: 0, y: 0, poles: false };
  function shadeOf(ctx, env, up, look, c) {
    var hw = W.STAND_W / 2, aw = opt('awning', look.awning), cols = aw && aw.colors, i, sway = Math.sin(env.t * 1.6) * 3 * (env.wind || 0);
    var royal = !!(aw && aw.id === 'royal');
    if ((up.awning | 0) >= 2 || (up.stand | 0) >= 2) {
      box(ctx, -hw + 2, -196, 7, 120, 3, c.post); box(ctx, hw - 9, -196, 7, 120, 3, c.post);
      var pw = (W.STAND_W + 28) / 8;
      for (i = 0; i < 8; i++) {
        var ax = -hw - 14 + i * pw;
        ctx.beginPath(); ctx.moveTo(ax, -214); ctx.lineTo(ax + pw, -214); ctx.lineTo(ax + pw + sway, -184); ctx.arc(ax + pw / 2 + sway, -184, pw / 2, 0, Math.PI); ctx.closePath();
        if (!royal) { inked(ctx, cols ? cols[i % cols.length] : i % 2 ? '#ffffff' : (up.awning | 0) >= 2 ? '#ff6257' : '#ffd83d', 3); continue; }
        royalPanel(ctx, i % 2 === 1, -214, -172);
        if (!(i % 2)) { ctx.save(); ctx.clip(); velvetNap(ctx, ax, ax + pw, -214, -172); ctx.restore(); }
        ctx.strokeStyle = i % 2 ? 'rgba(122,74,6,.55)' : '#ffd94a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(ax + pw / 2 + sway, -184, pw / 2 - 3.5, 0.2, Math.PI - 0.2); ctx.stroke();
      }
      if (royal) {
        box(ctx, -hw - 17, -221, W.STAND_W + 34, 9, 4.5, goldFill(ctx, -221, -212));
        ctx.save(); rr(ctx, -hw - 17, -221, W.STAND_W + 34, 9, 4.5); ctx.clip(); sweep(ctx, env, 3.6, -hw - 17, hw + 17, -221, -212, 0.8); ctx.restore();
        for (i = 0; i < 8; i++) tassel(ctx, env, -hw - 14 + i * pw + pw / 2 + sway, -184 + pw / 2 - 1, i);
        glints(ctx, env, [-hw + 10, -217, hw - 30, -216], 4.5, 2.6);
      }
      hangAt.x = hw + 8; hangAt.y = -186; hangAt.poles = false;
      return hangAt;
    }
    if (up.awning) {
      box(ctx, 62, -216, 6, 140, 3, '#c9cde6');
      for (var j = 0; j < 6; j++) {
        ctx.beginPath(); ctx.moveTo(65, -222); ctx.arc(65, -206, 92, Math.PI + j * Math.PI / 6, Math.PI + (j + 1) * Math.PI / 6); ctx.closePath();
        if (royal) royalPanel(ctx, j % 2 === 1, -298, -206); else inked(ctx, cols ? cols[j % cols.length] : j % 2 ? '#ffffff' : '#ff5d8f', 3);
      }
      if (royal) {
        for (j = 0; j <= 6; j++) { var ra = Math.PI + j * Math.PI / 6; tassel(ctx, env, 65 + Math.cos(ra) * 91, -206 + Math.sin(ra) * 91 + 1, j); }
        ctx.beginPath(); ctx.arc(65, -301, 5, 0, TAU); ctx.fillStyle = goldFill(ctx, -306, -296); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
        glints(ctx, env, [40, -270, 98, -262], 5, 2.6);
      }
    } else if (cols) {
      box(ctx, -hw + 4, -186, 6, 106, 3, c.post); box(ctx, hw - 10, -186, 6, 106, 3, c.post);
      var sw2 = (W.STAND_W + 16) / 10;
      for (i = 0; i < 10; i++) {
        var sx = -hw - 8 + i * sw2;
        ctx.beginPath(); ctx.moveTo(sx, -190); ctx.lineTo(sx + sw2, -190); ctx.lineTo(sx + sw2, -187); ctx.arc(sx + sw2 / 2, -187, sw2 / 2, 0, Math.PI); ctx.closePath();
        if (royal) { royalPanel(ctx, i % 2 === 0, -190, -178); } else inked(ctx, cols[(i + 1) % cols.length], 2.5);
      }
      box(ctx, -hw - 8, -200, W.STAND_W + 16, 14, 5, royal ? goldFill(ctx, -200, -186) : cols[0]);
      if (royal) {
        ctx.save(); rr(ctx, -hw - 8, -200, W.STAND_W + 16, 14, 5); ctx.clip(); sweep(ctx, env, 3.6, -hw - 8, hw + 8, -200, -186, 0.8); ctx.restore();
        for (i = 0; i < 10; i += 2) tassel(ctx, env, -hw - 8 + i * sw2 + sw2 / 2, -187 + sw2 / 2 - 1, i);
      }
      hangAt.x = hw + 4; hangAt.y = -180; hangAt.poles = false;
      return hangAt;
    }
    hangAt.x = hw - 3; hangAt.y = -176; hangAt.poles = true;            // no shade to hang from: two thin poles
    return hangAt;
  }

  function strung(ctx, x0, x1, y, sag) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + 2 * sag, x1, y); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke(); }
  function bunting(ctx, env, hx, y) {
    var n = Math.max(5, Math.round(hx * 2 / 15)), sag = 9, wind = env.wind || 0, i;
    strung(ctx, -hx, hx, y, sag);
    for (i = 0; i < n; i++) {
      var u = (i + 0.5) / n, x = -hx + 2 * hx * u, yy = y + 4 * sag * u * (1 - u), fl = env.reduced ? 0 : Math.sin(env.t * 4 + i * 1.3) * (0.8 + 2 * Math.abs(wind));
      ctx.beginPath(); ctx.moveTo(x - 5.5, yy); ctx.lineTo(x + 5.5, yy); ctx.lineTo(x + fl + wind * 3, yy + 12); ctx.closePath();
      ctx.lineJoin = 'round'; inked(ctx, FLAG[i % FLAG.length], 1.8);
    }
  }
  function fairyLights(ctx, env, hx, y, night) {
    var n = Math.max(6, Math.round(hx * 2 / 13)), sag = 13, i;
    if (night > 0.05) glowAt(ctx, 0, y + 30, hx * 1.35, '255,206,130', 0.45 * night);   // warm light spilling over the counter
    strung(ctx, -hx, hx, y, sag);
    for (i = 0; i < n; i++) {
      var u = (i + 0.5) / n, x = -hx + 2 * hx * u, yy = y + 4 * sag * u * (1 - u) + 3, col = BULB[i % BULB.length];
      var tw = env.reduced ? 1 : 0.7 + 0.3 * Math.sin(env.t * 3 + i * 2.1);
      if (night > 0.05) glowAt(ctx, x, yy + 2, 17, hexRgb(col), 1.3 * night * tw);
      ctx.fillStyle = INK; ctx.fillRect(x - 1.5, yy - 2.5, 3, 3);
      ctx.beginPath(); ctx.ellipse(x, yy + 2.5, 2.6, 3.4, 0, 0, TAU); inked(ctx, night > 0.3 ? '#ffffff' : col, 1.3);
      if (night > 0.3) { ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(x, yy + 2.5, 1.6, 2.4, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    }
  }
  function balloons(ctx, env) {
    var kx = -W.STAND_W / 2 - 6, ky = -76, w = env.wind || 0, i;
    for (i = 0; i < 3; i++) {
      var bob = env.reduced ? 0 : Math.sin(env.t * 1.6 + i * 2.1) * 4, sway = w * 12 + (env.reduced ? 0 : Math.sin(env.t * 0.9 + i * 1.7) * 3);
      var x = -122 - i * 15 + sway, y = [-178, -200, -168][i] + bob;
      ctx.beginPath(); ctx.moveTo(kx, ky); ctx.quadraticCurveTo(kx - 14 + sway * 0.4, (ky + y) / 2, x, y + 14); ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 3, y + 16); ctx.lineTo(x + 3, y + 16); ctx.lineTo(x, y + 11); ctx.closePath(); inked(ctx, BALLOON[i], 1.5);
      ctx.beginPath(); ctx.ellipse(x, y, 10.5, 13, 0, 0, TAU); inked(ctx, BALLOON[i], 2.5);
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(x - 4, y - 5, 2.4, 4, 0.4, 0, TAU); ctx.fill();
    }
  }
  function flowerBoxes(ctx, env, up) {
    var wheels = (up.stand | 0) >= 3, w = wheels ? 36 : 48, xs = wheels ? [-44, 8] : [-86, 38], i, j;
    for (i = 0; i < 2; i++) {
      for (j = 0; j < 4; j++) {
        var fx = xs[i] + 6 + j * (w - 12) / 3, sw = env.reduced ? 0 : Math.sin(env.t * 2 + j + i * 3) * (0.8 + 2 * Math.abs(env.wind || 0)), fy = -23 - (j % 2) * 5;
        ctx.strokeStyle = '#1c9655'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(fx, -12); ctx.lineTo(fx + sw, fy); ctx.stroke();
        ctx.beginPath(); ctx.arc(fx + sw, fy, 4.4, 0, TAU); inked(ctx, BLOOM[(i * 4 + j) % BLOOM.length], 1.8);
        ctx.fillStyle = SQZ; ctx.beginPath(); ctx.arc(fx + sw, fy, 1.7, 0, TAU); ctx.fill();
      }
      box(ctx, xs[i], -15, w, 15, 4, '#a8672e');
      ctx.strokeStyle = 'rgba(27,31,59,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xs[i] + 4, -8); ctx.lineTo(xs[i] + w - 4, -8); ctx.stroke();
    }
  }
  function crate(ctx, x, w, h) {
    box(ctx, x - w / 2, -h, w, h, 4, WOOD);
    ctx.strokeStyle = shadeHex(WOOD, -0.25); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x - w / 2 + 4, -h / 2); ctx.lineTo(x + w / 2 - 4, -h / 2); ctx.stroke();
  }
  function showcase(ctx) {
    var x = 8, i;
    for (i = 0; i < 7; i++) lemonShape(ctx, x - 20 + (i % 4) * 13 + (i >= 4 ? 6 : 0), -19 - (i >= 4 ? 6 : 0), 7, 5.4, (i % 3 - 1) * 0.3);
    crate(ctx, x, 58, 17);
    box(ctx, x - 14, -14, 28, 10, 3, '#fff4b8');
    ctx.font = '900 7px ' + FIG; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText('FRESH', x, -8.7);
  }
  function lemonTree(ctx, env, x) {
    var c = x + PROP_W.plant / 2, sw = (env.reduced ? 0 : Math.sin(env.t * 1.3) * 1.5) + (env.wind || 0) * 3, i;
    limb(ctx, c, -24, c + sw, -66, 4, '#8a5a3a');
    var blobs = [[-11, -70, 14], [11, -72, 14], [0, -86, 16]];
    ctx.beginPath(); for (i = 0; i < 3; i++) { ctx.moveTo(c + sw + blobs[i][0] + blobs[i][2], blobs[i][1]); ctx.arc(c + sw + blobs[i][0], blobs[i][1], blobs[i][2], 0, TAU); }
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = '#35c977'; ctx.fill();
    ctx.fillStyle = '#5fdc93'; ctx.beginPath(); ctx.arc(c + sw - 4, -90, 7, 0, TAU); ctx.fill();
    lemonShape(ctx, c + sw - 12, -66, 4.4, 3.5, 0.3); lemonShape(ctx, c + sw + 9, -78, 4.4, 3.5, -0.2);
    lemonShape(ctx, c + sw + 13, -64, 4.4, 3.5, 0.5); lemonShape(ctx, c + sw - 3, -82, 4.4, 3.5, 0);
    ctx.beginPath(); ctx.moveTo(c - 14, -22); ctx.lineTo(c + 14, -22); ctx.lineTo(c + 10, 0); ctx.lineTo(c - 10, 0); ctx.closePath(); inked(ctx, '#d9773a', 3);
    box(ctx, c - 16, -27, 32, 7, 3, '#e98b4a');
  }
  function menuBoard(ctx, x, st, fl) {
    var c = x + PROP_W.menu / 2;
    limb(ctx, c - 12, 0, c - 5, -72, 3, WOOD); limb(ctx, c + 12, 0, c + 5, -72, 3, WOOD);
    box(ctx, c - 20, -80, 40, 46, 4, WOOD); box(ctx, c - 16, -76, 32, 38, 2, '#28352f');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '8px ' + BAGEL; ctx.fillStyle = '#fff4b8'; ctx.fillText('MENU', c, -69);
    fitText(ctx, fl.name || 'Lemonade', '800 ', FIG, 6.5, 28); ctx.fillStyle = '#f4f6ff'; ctx.fillText(fl.name || 'Lemonade', c, -59);
    ctx.font = '900 10px ' + FIG; ctx.fillStyle = SQZ; ctx.fillText(SS.fmtMoney(st ? st.price : 1), c, -47);
    ctx.strokeStyle = 'rgba(244,246,255,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(c - 10, -64); ctx.lineTo(c + 10, -64); ctx.stroke();
  }
  function cutout(ctx, env, x) {
    var c = x + PROP_W.cutout / 2, rot = (env.reduced ? 0 : Math.sin(env.t * 1.2) * 0.03) + (env.wind || 0) * 0.05;
    ctx.beginPath(); ctx.moveTo(c + 2, -46); ctx.lineTo(c + 16, 0); ctx.lineTo(c + 10, 0); ctx.closePath(); inked(ctx, '#a8672e', 2);
    if (SS.Mascot && SS.Mascot.sprite && SS.Mascot.sprite(56)) SS.Mascot.draw(ctx, c, -50, 58, { rot: rot });
    else { ctx.beginPath(); ctx.ellipse(c, -50, 24, 17, -0.35, 0, TAU); inked(ctx, SQZ, 3); }
    box(ctx, c - 13, -9, 26, 9, 3, WOOD);
  }

  /* Squeezy in person: a helper in the lemon suit beside the stand. Dances, waves when someone walks by (live.wave),
     and holds a sign pointing at the counter. face: -1 when standing right of the stand (turned toward it). */
  function costume(ctx, env, x, wave, face) {
    var c = x + PROP_W.costume / 2, t = env.t, red = env.reduced;
    var bob = red ? 0 : Math.abs(Math.sin(t * 4)) * 4, lean = red ? 0 : Math.sin(t * 2) * 0.08, lift = red ? 0 : Math.max(0, Math.sin(t * 4)) * 6;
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
    limb(ctx, -12, -56, hx, hy + pump, 7, SQZ); pip(ctx, hx, hy + pump, 5.5, '#ffffff', 2);
    if (SS.Mascot && SS.Mascot.sprite && SS.Mascot.sprite(64)) SS.Mascot.draw(ctx, 0, -82, 66, { rot: red ? 0 : Math.sin(t * 4 + 1) * 0.06 });
    else { ctx.beginPath(); ctx.ellipse(0, -82, 28, 19, -0.3, 0, TAU); inked(ctx, SQZ, 3); }
    ctx.restore();
  }

  /** the board on the counter front: the stand's name in the chosen sign style, fitted to the board */
  function signBoard(ctx, env, look, up, night) {
    var kind = look.sign || 'classic', name = String(look.name || 'LEMONADE'), x = -78, y = -60, w = 116, h = 32, cx = -20, cy = -43, maxW = 104, i;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (kind === 'chalk') {
      box(ctx, x, y, w, h, 5, WOOD); box(ctx, x + 4, y + 4, w - 8, h - 8, 3, '#28352f');
      fitText(ctx, name, '', BAGEL, 15, maxW - 8); ctx.fillStyle = 'rgba(244,246,255,.92)'; ctx.fillText(name, cx, cy);
      ctx.strokeStyle = 'rgba(255,216,61,.75)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx - 26, cy + 8); ctx.quadraticCurveTo(cx, cy + 11, cx + 26, cy + 8); ctx.stroke();
    } else if (kind === 'wood') {
      box(ctx, x, y, w, h, 4, WOOD);
      ctx.save(); rr(ctx, x, y, w, h, 4); ctx.clip(); grainIn(ctx, x, w, y - 12, h + 12, WOOD); ctx.restore();
      pip(ctx, x + 5, y + 5, 1.6, INK, 0); pip(ctx, x + w - 5, y + 5, 1.6, INK, 0); pip(ctx, x + 5, y + h - 5, 1.6, INK, 0); pip(ctx, x + w - 5, y + h - 5, 1.6, INK, 0);
      fitText(ctx, name, '', BAGEL, 17, maxW - 8);
      ctx.fillStyle = '#f6d29b'; ctx.fillText(name, cx, cy + 1.2); ctx.fillStyle = '#5a3a22'; ctx.fillText(name, cx, cy);
    } else if (kind === 'marquee') {
      box(ctx, x, y, w, h, 6, '#d83a30');
      var step = Math.floor(env.t * 5), n = 0;
      for (i = 0; i < 11; i++) {
        for (var e = 0; e < 2; e++) {
          var bx = x + 6 + i * (w - 12) / 10, by = e ? y + h - 4 : y + 4, lit = env.reduced || (n + step) % 3 !== 0;
          if (lit && night > 0.05) glowAt(ctx, bx, by, 11, '255,228,140', 1.2 * night);
          pip(ctx, bx, by, 2.4, lit ? '#fff4b8' : '#a8672e', 1); n++;
        }
      }
      fitText(ctx, name, '', BAGEL, 15, maxW - 10); ctx.fillStyle = '#fff4b8'; ctx.fillText(name, cx, cy + 0.5);
    } else if (kind === 'gold') {                            // the golden marquee: a gilded frame of chasing bulbs round a velvet panel
      var gx = x - 3, gy = y - 3, gw = w + 6, gh = h + 6, st2 = env.reduced ? 0 : Math.floor(env.t * 7), nb = 0, bx2, by2, lit2;
      rr(ctx, gx, gy, gw, gh, 8); ctx.fillStyle = goldFill(ctx, gy, gy + gh); ctx.fill();
      ctx.save(); rr(ctx, gx, gy, gw, gh, 8); ctx.clip(); sweep(ctx, env, 3, gx, gx + gw, gy, gy + gh, 1.7); ctx.restore();
      rr(ctx, gx, gy, gw, gh, 8); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      rr(ctx, x + 6, y + 6, w - 12, h - 12, 4); ctx.fillStyle = velvetFill(ctx, y + 6, y + h - 6); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,180,.55)'; ctx.lineWidth = 1; rr(ctx, x + 8, y + 8, w - 16, h - 16, 2.5); ctx.stroke();
      for (i = 0; i < 26; i++) {                             // round the frame: 11 along the top and bottom, 2 down each side
        if (i < 11) { bx2 = gx + 6 + i * (gw - 12) / 10; by2 = gy + 4.2; }
        else if (i < 22) { bx2 = gx + gw - 6 - (i - 11) * (gw - 12) / 10; by2 = gy + gh - 4.2; }
        else { bx2 = i < 24 ? gx + 4.2 : gx + gw - 4.2; by2 = gy + gh * (i % 2 ? 0.62 : 0.38); }
        lit2 = env.reduced || (nb + st2) % 3 !== 0; nb++;
        if (lit2) glowAt(ctx, bx2, by2, 7 + 6 * night, '255,236,160', 0.55 + 0.8 * night);
        pip(ctx, bx2, by2, 2.1, lit2 ? '#fffbe6' : '#b87406', 1);
      }
      fitText(ctx, name, '', BAGEL, 14, maxW - 22);
      ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a0f3d'; ctx.lineWidth = 3; ctx.strokeText(name, cx, cy + 0.5);
      ctx.fillStyle = goldFill(ctx, cy - 7, cy + 7); ctx.fillText(name, cx, cy + 0.5);
    } else if (kind === 'neon') {
      if (night > 0.05) glowAt(ctx, cx, cy, 80, '255,93,143', 0.55 * night);
      box(ctx, x, y, w, h, 7, '#232744');
      fitText(ctx, name, 'italic 900 ', FIG, 19, maxW - 6);
      var on = night > 0.3 ? 1 : 0.55;
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,93,143,' + (0.35 * on) + ')'; ctx.lineWidth = 5; ctx.strokeText(name, cx, cy);
      ctx.strokeStyle = '#ff5d8f'; ctx.lineWidth = 2.2; ctx.strokeText(name, cx, cy);
      ctx.fillStyle = on > 0.9 ? '#ffe3ee' : '#ffb3cc'; ctx.fillText(name, cx, cy);
    } else if (kind === 'squeezy') {
      box(ctx, x, y, w, h, 16, SQZ);
      ctx.strokeStyle = '#35c977'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 22, y + h - 5); ctx.lineTo(x + w - 10, y + h - 5); ctx.stroke();
      fitText(ctx, name, '', BAGEL, 16, maxW - 34); ctx.fillStyle = INK; ctx.fillText(name, cx + 14, cy - 1);
      if (SS.Mascot && SS.Mascot.sprite && SS.Mascot.sprite(40)) SS.Mascot.draw(ctx, x + 6, cy - 2, 44, { rot: env.reduced ? 0 : Math.sin(env.t * 2) * 0.06 });
      else { ctx.beginPath(); ctx.arc(x + 6, cy - 2, 15, 0, TAU); inked(ctx, SQZ, 3); }
    } else {
      box(ctx, x, y, w, h, 6, (up.sign | 0) >= 1 || (up.stand | 0) >= 1 ? '#fff4b8' : '#ffffff');
      fitText(ctx, name, '', BAGEL, 17, maxW); ctx.fillStyle = INK; ctx.fillText(name, cx, cy);
    }
  }

  function cupAt(ctx, x, y, fill, col, straw) {          // a stand cup, bottom centre at (x, y), with Squeezy's sticker
    ctx.beginPath(); ctx.moveTo(x - 7.5, y - 18); ctx.lineTo(x + 7.5, y - 18); ctx.lineTo(x + 5.5, y); ctx.lineTo(x - 5.5, y); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    if (fill > 0.01) {
      ctx.save(); ctx.clip(); ctx.fillStyle = col; ctx.fillRect(x - 9, y - 16.5 * fill, 18, 16.5 * fill); ctx.restore();
      ctx.beginPath(); ctx.moveTo(x - 7.5, y - 18); ctx.lineTo(x + 7.5, y - 18); ctx.lineTo(x + 5.5, y); ctx.lineTo(x - 5.5, y); ctx.closePath();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y - 8, 3.2, 2.4, -0.4, 0, TAU); inked(ctx, SQZ, 1.1);
    ctx.fillStyle = '#35c977'; ctx.beginPath(); ctx.arc(x + 2.6, y - 10.4, 1.2, 0, TAU); ctx.fill();
    if (straw) { ctx.strokeStyle = '#ff6257'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + 2, y - 12); ctx.lineTo(x + 5, y - 25); ctx.stroke(); }
  }

  /* ---- the crew, the juicer and the pitcher ------------------------------------------------------------------
     Everything follows state.today: pitcher.brew (0..1) drives the juicing cycle (a few lemons a batch: pick one up,
     cut it, load it, press it, then ice), serving.p drives the pour and the hand-over. Positions are stand units. */
  var VENDOR = { skin: '#f2c29b', hair: '#a8672e', style: 'pony', wear: 'tee', legs: 'trousers', shirt: '#ffd83d', shirt2: '#fff4b8', pants: '#2f3a6b',
    shoe: '#ffffff', eye: 0, glasses: null, freckles: true, blush: true, s: 0.86, apron: '#ffffff', cap: SQZ };
  var HELPER = { skin: '#b07a4f', hair: '#2b2118', style: 'crop', wear: 'tee', legs: 'trousers', shirt: '#35c977', shirt2: '#f4f6ff', pants: '#2f3a6b',
    shoe: '#ffffff', eye: 1, glasses: null, freckles: false, blush: true, s: 0.78, apron: '#ffffff', cap: SQZ };
  var V_FEET = -50, H_FEET = -45, TOP = -82, LEMONS = [2, 3, 3, 4];
  var JCOL = ['#ff6257', '#ff6257', '#f4f6ff', '#c9cde6'];
  // where things stand this frame (layout() fills it from the upgrades and the look)
  var LAY = { f: 1, flip: false, pw: 28, ph: 38, px: 0, rim: -120, jl: 0, jw: 0, jx: 0, T: -136, ox: 0, oy: 0, home: -10, brew: 40, cx: -62, hx: -62, bell: 58, tip: 80, stack: -86 };
  // the scene's followers (smoothed so nothing pops when the sim jumps: a tap, the end of a batch, a new customer)
  var RIG = { vx: 36, face: -1, vb: -1, lvl: 0.85, tx: null, tf: -1 }, IDLE = { vx: 36, face: -1, vb: -1, lvl: 0.85 };
  // this frame's pose: hands, props and streams
  var PO = { vfx: 0, vfy: 0, vbx: 0, vby: 0, vbob: 0, hfx: 0, hfy: 0, hbx: 0, hby: 0, hbob: 0, bx: 0, by: 0, a: 0, lvl: 0,
    cup: false, cupX: 0, cupY: 0, fill: 0, lem: 0, lx: 0, ly: 0, gap: 0, sq: 0, ls: 1, knife: false, kx: 0, ky: 0,
    pr: 0, run: false, stream: 0, drip: false, pour: false, sx: 0, sy: 0, ring: -1, ice: 0 };
  var ICE = [{ x: 0, y: 0, s: -1 }, { x: 0, y: 0, s: -1 }, { x: 0, y: 0, s: -1 }];
  var SPOUT = { x: 0, y: 0 }, GRIPPT = { x: 0, y: 0 };

  /* The juicer stands behind the pitcher with its press head over the mouth, so juice drops straight in and the
     vendor works from beside the pitcher (the right side; the left one when the layout is flipped) without walking. */
  function layout(up, look) {
    var f = look && look.layout === 'flipped' ? -1 : 1, pl = SS.clamp(up.pitcher | 0, 0, 3), jl = SS.clamp(up.juicer | 0, 0, 3);
    LAY.f = f; LAY.flip = f < 0; LAY.pw = 28 + pl * 5; LAY.ph = 34 + pl * 3; LAY.px = 0; LAY.rim = TOP - LAY.ph; LAY.jl = jl;
    LAY.jw = jl === 1 ? 10 : jl === 2 ? LAY.pw + 4 : jl === 3 ? LAY.pw + 6 : 0; LAY.jx = jl === 1 ? LAY.px - f * (LAY.pw / 2 + 3) : LAY.px; LAY.T = LAY.rim - 10; LAY.ox = LAY.px + f * 2; LAY.oy = LAY.rim - 5;
    LAY.home = LAY.brew = LAY.px + f * (LAY.pw / 2 + 18); LAY.cx = -62; LAY.hx = -70 * f;
    LAY.bell = LAY.flip ? 82 : 58; LAY.tip = LAY.flip ? -81 : 80; LAY.stack = LAY.flip ? 60 : -86;
    return LAY;
  }
  function ease(e) { e = SS.clamp(e, 0, 1); return e * e * (3 - 2 * e); }
  function seg(p, a, b) { return SS.clamp((p - a) / (b - a), 0, 1); }
  function rotPt(x, y, a, out) { var c = Math.cos(a), s = Math.sin(a); out.x = x * c - y * s; out.y = x * s + y * c; return out; }
  /** the hand press's knob (juicer 1) for press amount pr: a lever hinged on the far side of the press head */
  function knob(pr, out) {
    var hx = LAY.jx, hy = LAY.rim - 16, len = LAY.pw / 2 + 21, th = -0.32 + 0.4 * pr;
    out.x = hx + LAY.f * len * Math.cos(th); out.y = hy + len * Math.sin(th); return out;
  }
  var KN = { x: 0, y: 0 };

  /* Works out the pose for this frame. R: the followers (RIG live, IDLE in the preview). Sets PO.vxT, where the vendor
     wants to stand (the followers catch up next frame). */
  function posePlan(env, st, today, R, up) {
    var f = LAY.f, sv = today && today.serving, P = today && today.pitcher, vx = R.vx, t = env.t, i, e;
    var helps = !!up.helper && !LAY.flip;
    PO.lem = 0; PO.knife = false; PO.pr = 0; PO.run = false; PO.stream = 0; PO.drip = false; PO.pour = false; PO.cup = false; PO.ring = -1; PO.ice = 0;
    PO.iceN = st && st.recipe && !(st.recipe.ice > 0) ? 0 : 3;
    PO.bx = LAY.px; PO.by = TOP; PO.a = 0; PO.vbob = 0; PO.hbob = 0; PO.ls = 1; PO.sq = 0; PO.gap = 0; PO.vxT = LAY.home; PO.faceT = -1;
    var cd = R.face < 0 ? -1 : 1;                                     // the way the vendor faces right now
    PO.vfx = vx + cd * 14; PO.vfy = TOP - 3; PO.vbx = vx - cd * 6; PO.vby = TOP - 2;
    PO.hfx = LAY.hx - 14; PO.hfy = TOP - 3; PO.hbx = LAY.hx + 6; PO.hby = TOP - 2;
    var base = P ? SS.clamp(P.cups / Math.max(1, P.max), 0, 1) : 0.85, lvl = base;
    if (R.vb >= 0 && P) {
      var n = LEMONS[LAY.jl], q = Math.min(R.vb, 0.9999) * n, u = q - Math.floor(q), jl = LAY.jl, dir = -f;
      var hx = vx + dir * 16, hy = -104, dipx = vx + dir * 6, dipy = TOP + 16;
      var dx = jl === 3 ? LAY.jx : LAY.ox, dy = jl === 3 ? LAY.T - 30 : jl === 2 ? LAY.rim - 24 : LAY.rim - 21;    // where the halves go
      PO.faceT = dir; lvl = R.vb; PO.ring = P.brew;
      if (u < 0.18) {                                               // pick a lemon out of the crate under the counter
        e = u / 0.18;
        if (e < 0.5) { PO.vfx = SS.lerp(vx + dir * 14, dipx, ease(e * 2)); PO.vfy = SS.lerp(TOP - 3, dipy, ease(e * 2)); }
        else { PO.vfx = SS.lerp(dipx, hx, ease(e * 2 - 1)); PO.vfy = SS.lerp(dipy, hy, ease(e * 2 - 1)); PO.lem = 1; PO.lx = PO.vfx; PO.ly = PO.vfy - 5; }
        PO.vbx = SS.lerp(vx - dir * 6, vx - dir * 2, ease(e)); PO.vby = SS.lerp(TOP - 2, dipy, ease(e));
        if (e > 0.6) { PO.vbx = SS.lerp(vx - dir * 2, hx - dir * 2, ease((e - 0.6) / 0.4)); PO.vby = SS.lerp(dipy, -128, ease((e - 0.6) / 0.4)); PO.knife = true; }
      } else if (u < 0.36) {                                        // cut it in two
        e = (u - 0.18) / 0.18;
        PO.vfx = hx; PO.vfy = hy; PO.lx = hx; PO.ly = hy - 5; PO.lem = e < 0.5 ? 1 : 2; PO.gap = e < 0.5 ? 0 : 5 * ease((e - 0.5) * 2);
        PO.vbx = hx - dir * 2; PO.vby = e < 0.5 ? SS.lerp(-128, -108, Math.pow(e * 2, 2)) : SS.lerp(-108, -128, ease(e * 2 - 1)); PO.knife = true;
      } else if (u < 0.48) {                                        // load the press (by hand, or a toss into it)
        e = (u - 0.36) / 0.12;
        PO.vbx = SS.lerp(hx - dir * 2, vx - dir * 2, ease(e)); PO.vby = SS.lerp(-128, dipy, ease(e)); PO.knife = true;
        if (jl === 0) { PO.vfx = SS.lerp(hx, LAY.ox, ease(e)); PO.vfy = SS.lerp(hy, LAY.oy - 8, ease(e)) - 8 * Math.sin(Math.PI * e); PO.lem = 2; PO.gap = 5 * (1 - ease(e)); PO.lx = PO.vfx; PO.ly = PO.vfy - 5; }
        else {
          var fx2 = SS.lerp(hx, dx, 0.3);
          if (jl === 1) knob(0, KN); else { KN.x = jl === 3 ? LAY.jx + f * (LAY.jw / 2 + 2) : LAY.ox; KN.y = jl === 3 ? LAY.T + 4 : dy - 6; }
          if (e < 0.35) { PO.vfx = SS.lerp(hx, fx2, ease(e / 0.35)); PO.vfy = SS.lerp(hy, -120, ease(e / 0.35)); }
          else { PO.vfx = SS.lerp(fx2, KN.x, ease((e - 0.35) / 0.65)); PO.vfy = SS.lerp(-120, KN.y, ease((e - 0.35) / 0.65)); }
          PO.lem = 2;
          if (e < 0.3) { PO.gap = 5; PO.lx = PO.vfx; PO.ly = PO.vfy - 5; }
          else { var s2 = (e - 0.3) / 0.7; PO.gap = 5 * (1 - s2); PO.lx = SS.lerp(fx2, dx, s2); PO.ly = SS.lerp(-124, dy, s2) - 20 * Math.sin(Math.PI * s2); }
        }
      } else {                                                      // press (two pumps, or the turbo's run), then let go
        e = u < 0.92 ? (u - 0.48) / 0.44 : 1;
        var back = u < 0.92 ? 0 : ease((u - 0.92) / 0.08), px2, py2;
        PO.pr = jl === 3 ? 0.3 + 0.2 * Math.sin(t * 40) : Math.pow(Math.sin(Math.PI * ((e * 2) % 1)), 2);
        PO.run = jl >= 2 && e > 0.05 && e < 0.95 && back === 0;
        PO.lem = 2; PO.gap = jl === 3 ? 0 : 1.5; PO.sq = jl === 3 ? 0 : 0.25 + 0.5 * e; PO.ls = 1 - back;
        if (jl === 0) { px2 = LAY.ox; py2 = LAY.oy - 8 + 3 * PO.pr; PO.drip = PO.pr > 0.25 && back === 0; }
        else if (jl === 1) { knob(PO.pr, KN); px2 = KN.x; py2 = KN.y; PO.lx = dx; PO.ly = dy + 3 * PO.pr; PO.stream = PO.pr > 0.2 && back === 0 ? 2.4 : 0; }
        else if (jl === 2) { px2 = LAY.ox; py2 = dy - 6 + 3 * PO.pr; PO.lx = dx; PO.ly = dy; PO.stream = PO.run ? 3.2 : 0; }
        else { px2 = LAY.jx + f * (LAY.jw / 2 + 2); py2 = LAY.T + 4 + 2 * PO.pr; PO.lx = dx; PO.ly = dy + 10 * Math.min(1, e * 3); PO.ls = Math.max(0, 1 - e * 1.6); PO.stream = PO.run ? 4.6 : 0; }
        PO.vfx = SS.lerp(px2, vx + dir * 14, back); PO.vfy = SS.lerp(py2, TOP - 3, back);
        if (jl === 0) { PO.lx = PO.vfx; PO.ly = PO.vfy - 4; }
      }
      if (tapT > 0) {                                               // a tap slams the press
        var k = Math.sin(tapT / 0.22 * Math.PI);
        PO.pr = Math.max(PO.pr, k); PO.sq = Math.max(PO.sq, k * 0.8);
        if (jl === 1 && u >= 0.48) { knob(PO.pr, KN); PO.vfx = KN.x; PO.vfy = KN.y; }
      }
      if (PO.iceN) {                                                // ice plops in at the end of the batch
        for (i = 0; i < 3; i++) {
          var t0 = 0.78 + i * 0.055, s3 = (R.vb - t0) / 0.08, c = ICE[i];
          c.s = s3;
          if (s3 >= 0 && s3 < 1) {
            var x0 = vx - dir * 4, y0 = TOP + 12, x1 = LAY.px + (i - 1) * 7, y1 = TOP - LAY.ph * Math.max(lvl, 0.2) * 0.92;
            c.x = SS.lerp(x0, x1, s3); c.y = SS.lerp(y0, y1, s3) - 46 * Math.sin(Math.PI * s3 * 0.9);
          }
        }
        PO.ice = 1; PO.iceN = (ICE[0].s >= 1) + (ICE[1].s >= 1) + (ICE[2].s >= 1);
      }
    } else if (sv && P) {
      var p = SS.clamp(sv.p, 0, 1), qty = 1, cs = today.customers, A = -1.0, fill = ease((p - 0.27) / 0.47);
      for (i = 0; cs && i < cs.length; i++) if (cs[i].id === sv.id) { qty = cs[i].qty || 1; break; }
      lvl = Math.max(0, base - qty / Math.max(1, P.max) * fill);
      PO.cup = true; PO.fill = fill;
      var rise = ease(p / 0.12), give = ease((p - 0.86) / 0.14);
      PO.cupX = SS.lerp(LAY.cx, -104, give); PO.cupY = TOP + 22 * (1 - rise) - 14 * give;
      rotPt(-LAY.pw / 2 - 4, -LAY.ph + 1, A, SPOUT);                 // the pour pose: spout over the cup
      var b1x = LAY.cx + 1 - SPOUT.x, b1y = TOP - 26 - SPOUT.y, a = 0, bx = LAY.px, by = TOP;
      if (p >= 0.1 && p < 0.26) { e = ease(seg(p, 0.1, 0.26)); bx = SS.lerp(LAY.px, b1x, e); by = SS.lerp(TOP, b1y, e) - 16 * Math.sin(Math.PI * e); a = A * e; }
      else if (p >= 0.26 && p < 0.74) { bx = b1x; by = b1y; a = A - 0.18 * seg(p, 0.26, 0.74); }
      else if (p >= 0.74 && p < 0.86) { e = ease(seg(p, 0.74, 0.86)); bx = SS.lerp(b1x, LAY.px, e); by = SS.lerp(b1y, TOP, e) - 12 * Math.sin(Math.PI * e); a = (A - 0.18) * (1 - e); }
      PO.bx = bx; PO.by = by; PO.a = a;
      // held by the handle from the right, or by the body from the left (flipped)
      if (LAY.flip) rotPt(-LAY.pw / 2 - 1, -LAY.ph * 0.62, a, GRIPPT); else rotPt(LAY.pw / 2 + 9, -LAY.ph * 0.55, a, GRIPPT);
      GRIPPT.x += bx; GRIPPT.y += by;
      if (p < 0.86) {                                             // stand beside the handle, never behind the pitcher
        if (!LAY.flip) PO.vxT = Math.min(LAY.home, GRIPPT.x + 34);
        else { PO.vxT = Math.min(LAY.home, GRIPPT.x - 34); if (p >= 0.1) PO.faceT = 1; }   // flipped: step past the cup and face the pitcher
      }
      if (p < 0.1) { e = ease(p / 0.1); PO.vfx = SS.lerp(vx - 14, GRIPPT.x, e); PO.vfy = SS.lerp(TOP - 3, GRIPPT.y, e); }
      else if (p < 0.86) { PO.vfx = GRIPPT.x; PO.vfy = GRIPPT.y; }
      else if (!helps) {
        e = ease(seg(p, 0.86, 0.9)); PO.vfx = SS.lerp(GRIPPT.x, PO.cupX + 9, e); PO.vfy = SS.lerp(GRIPPT.y, PO.cupY - 9, e);
        PO.vxT = PO.cupX + 36;
      }
      if (p >= 0.27 && p < 0.74) { rotPt(-LAY.pw / 2 - 4, -LAY.ph + 1, a, SPOUT); PO.pour = true; PO.sx = SPOUT.x + bx; PO.sy = SPOUT.y + by; }
      if (helps) {
        if (p < 0.14) { PO.hfx = PO.cupX + 8; PO.hfy = PO.cupY - 8; }
        else if (p >= 0.84) { e = ease(seg(p, 0.84, 0.88)); PO.hfx = SS.lerp(LAY.hx - 14, PO.cupX + 8, e); PO.hfy = SS.lerp(TOP - 3, PO.cupY - 9, e); }
      }
    }
    PO.lvl = lvl;
    if (cheerT > 0 && R.vb < 0) {                                  // a sale: a little fist pump
      var ch = Math.sin(cheerT / 0.45 * Math.PI);
      PO.vbx = vx - cd * 8; PO.vby = -132 - 16 * ch; PO.vbob = ch * 3;
      if (up.helper) { PO.hbx = LAY.hx + 8; PO.hby = -122 - 16 * ch; PO.hbob = ch * 3; }
    }
    return PO;
  }

  /* A crew member behind the counter at x (feet at y `feet`, hidden by the counter), facing `face` (-1 left .. 1 right,
     squashing through 0 as they turn). The same body, head and arms as every other person (torsoArt, headArt, armOf), with the
     hands reaching the stand-unit targets: (bx, by) for the arm behind the body, (fx, fy) for the one in front. */
  function crew(ctx, l, x, feet, face, bob, breath, fx, fy, bx, by) {
    var g = geo(l, 'vendor'), H = g.H, r = g.r, aw = g.aw, b = Math.sin(breath) * 1.2 + bob, sh = g.sh - b, hip = g.hip - b, sg = face < 0 ? -1 : 1, lit = sg > 0 ? -1 : 1;
    ctx.save(); ctx.translate(x, feet); ctx.scale(sg * Math.max(0.2, Math.abs(face)), 1);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    armOf(ctx, l, 0.06 * H, sh + 0.045 * H, 0, 0, 0.15 * H, 0.145 * H, aw, false, true, (bx - x) * sg, by - feet, 1); handAt(ctx, l, HAND.x, HAND.y, aw, true);
    ctx.save(); ctx.translate(0, hip); torsoArt(ctx, l, 'vendor', lit, true);
    ctx.translate(0.012 * H, g.hy - g.hip); hairTails(ctx, r, l.style, l.hair, Math.sin(breath * 0.5) * 0.2, l.prop || '#7a5cff');
    headArt(ctx, l, 'vendor', cheerT > 0 ? 'beam' : 'smile', lit);                 // a big grin for every sale
    ctx.restore();
    armOf(ctx, l, -0.05 * H, sh + 0.045 * H, 0, 0, 0.15 * H, 0.145 * H, aw, false, false, (fx - x) * sg, fy - feet, 1); handAt(ctx, l, HAND.x, HAND.y, aw, false);
    ctx.restore();
  }

  /** the pitcher, bottom centre at (x, y), tilted by a; liquid level lvl 0..1 stays level as it tilts */
  function pitcher(ctx, env, x, y, a, lvl, col, ice, slosh) {
    var pw = LAY.pw, ph = LAY.ph;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    function shape() { rr(ctx, -pw / 2, -ph, pw, ph, 6); ctx.moveTo(-pw / 2 + 1, -ph + 2); ctx.lineTo(-pw / 2 - 5, -ph + 1); ctx.lineTo(-pw / 2 + 1, -ph + 9); }
    ctx.beginPath(); shape(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
    ctx.save(); ctx.beginPath(); rr(ctx, -pw / 2, -ph, pw, ph, 6); ctx.clip(); ctx.rotate(-a);
    if (lvl > 0.003) {
      rotPt(0, -ph * lvl * 0.92, a, SPOUT);
      var sy = SPOUT.y, i, amp = env.reduced ? 0.6 : slosh;
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-70, 70); ctx.lineTo(-70, sy);
      for (i = -6; i <= 6; i++) ctx.lineTo(i * 10, sy + Math.sin(env.t * 5 + i) * amp);
      ctx.lineTo(70, sy); ctx.lineTo(70, 70); ctx.closePath(); ctx.fill();
      if (ice && lvl > 0.08) {
        ctx.globalAlpha = Math.min(1, lvl * 6);
        for (i = 0; i < ice; i++) { rr(ctx, SPOUT.x + (i - 1) * 8.5 - 2.5, sy - 1 + [0.5, 2, -0.5][i] + Math.sin(env.t * 3 + i * 2) * 0.8, 5.5, 5, 1.5); ctx.fillStyle = 'rgba(235,250,255,.7)'; ctx.fill(); ctx.strokeStyle = 'rgba(27,31,59,.35)'; ctx.lineWidth = 1.1; ctx.stroke(); }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    ctx.beginPath(); shape(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.arc(pw / 2 + 2, -ph * 0.55, 9, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(-pw / 2 + 4, -ph + 6, 3, ph * 0.5);
    ctx.restore();
  }
  function halves(ctx, x, y, gap, sq, sc) {
    if (sc <= 0.02) return;
    var rx = 6.5 * sc * (1 + sq * 0.35), ry = 5.5 * sc * (1 - sq * 0.45);
    for (var i = -1; i <= 1; i += 2) {
      var cx = x + i * gap / 2;
      ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, i < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, i < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
      ctx.closePath(); inked(ctx, SQZ, 1.8);
      ctx.fillStyle = '#fff4b8'; ctx.beginPath(); ctx.ellipse(cx + i * 0.5, y, Math.max(0.5, rx * 0.18), ry * 0.78, 0, 0, TAU); ctx.fill();
    }
  }
  function knife(ctx, x, y, d) {
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1);
    box(ctx, -2.5, -9, 5, 9, 2, '#6b4a3a');
    ctx.beginPath(); ctx.moveTo(-2.5, 0); ctx.lineTo(2.5, 0); ctx.lineTo(3, 13); ctx.lineTo(-1.5, 9); ctx.closePath(); inked(ctx, '#e6e7ef', 1.8);
    ctx.restore();
  }
  function streamTo(ctx, env, x0, y0, x1, y1, w, col) {
    var wob = env.reduced ? 0 : Math.sin(env.t * 31) * 0.7;
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + wob, (y0 + y1) / 2, x1 + wob, y1);
    ctx.strokeStyle = INK; ctx.lineWidth = w + 3; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  }
  function droplet(ctx, x, y, r, col) { ctx.beginPath(); ctx.moveTo(x, y - r * 1.8); ctx.quadraticCurveTo(x + r, y - r * 0.3, x, y + r); ctx.quadraticCurveTo(x - r, y - r * 0.3, x, y - r * 1.8); inked(ctx, col, 1.3); }

  /** the juicer for upgrade level LAY.jl (0 = squeezed by hand), standing behind the pitcher with its head over the
      mouth; drawn before the pitcher. pr = press 0..1, run = motor on */
  function juicer(ctx, env, pr, run) {
    var jl = LAY.jl, f = LAY.f, x = LAY.jx, w = LAY.jw, rim = LAY.rim, ox = LAY.ox, i;
    var sh = run && !env.reduced ? Math.sin(env.t * 70) * (jl === 3 ? 1.1 : 0.45) : 0;
    if (!jl) return;
    ctx.save(); ctx.translate(sh, 0); ctx.lineJoin = 'round';
    if (jl === 1) {                                                // hand press: a red post, a cone over the mouth, a lever
      box(ctx, x - 5, rim - 18, 10, TOP - rim + 18, 3, JCOL[1]);
      limb(ctx, x, rim - 8, ox, rim - 8, 4, '#d83a30');
      ctx.beginPath(); ctx.moveTo(ox - 10, rim - 12); ctx.lineTo(ox + 10, rim - 12); ctx.lineTo(ox + 5, rim - 5); ctx.lineTo(ox - 5, rim - 5); ctx.closePath(); inked(ctx, '#f4f6ff', 2.2);
      ctx.beginPath(); ctx.moveTo(ox - 6, rim - 12); ctx.lineTo(ox, rim - 19); ctx.lineTo(ox + 6, rim - 12); ctx.closePath(); inked(ctx, '#fff4b8', 1.6);
      knob(pr, KN);
      var hy = rim - 16, mx = SS.lerp(x, KN.x, (ox - x) / (KN.x - x || 1)), my = SS.lerp(hy, KN.y, (ox - x) / (KN.x - x || 1));
      ctx.beginPath(); ctx.ellipse(mx, my + 4, 8, 4.5, 0, 0, Math.PI); ctx.closePath(); inked(ctx, '#ff6257', 2);
      limb(ctx, x, hy, KN.x, KN.y, 4, '#d83a30');
      pip(ctx, x, hy, 3, '#ff9f43', 1.8); pip(ctx, KN.x, KN.y, 4.5, INK, 0);
    } else if (jl === 2) {                                         // electric: a white base, a reamer that spins
      box(ctx, x - w / 2, rim - 8, w, TOP - rim + 8, 9, JCOL[2]);
      box(ctx, x - w / 2 + 2, rim - 12, w - 4, 7, 3.5, '#4cc3f0');
      pip(ctx, x + f * (w / 2 - 6), rim - 2, 2.4, run ? '#35c977' : '#9aa0bf', 1.2);
      var ry = rim - 12;
      ctx.save(); ctx.beginPath(); ctx.moveTo(ox - 9, ry); ctx.quadraticCurveTo(ox, ry - 17, ox + 9, ry); ctx.closePath(); ctx.fillStyle = '#fff4b8'; ctx.fill(); ctx.clip();
      ctx.strokeStyle = 'rgba(242,174,0,.85)'; ctx.lineWidth = 1.4; var sp = run && !env.reduced ? env.t * 18 : 0;
      ctx.beginPath(); for (i = 0; i < 4; i++) { var rx = ox - 10 + ((i * 5 + sp) % 20); ctx.moveTo(rx, ry); ctx.lineTo(rx + 2, ry - 14); } ctx.stroke();
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(ox - 9, ry); ctx.quadraticCurveTo(ox, ry - 17, ox + 9, ry); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      if (run && !env.reduced) { ctx.strokeStyle = 'rgba(27,31,59,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ox, ry - 6, 15, Math.PI * 1.1, Math.PI * 1.35); ctx.moveTo(ox + 15 * Math.cos(Math.PI * 1.65), ry - 6 + 15 * Math.sin(Math.PI * 1.65)); ctx.arc(ox, ry - 6, 15, Math.PI * 1.65, Math.PI * 1.9); ctx.stroke(); }
    } else {                                                       // turbo: chrome, a hopper, blinking lights, a big red button
      var T = LAY.T;
      box(ctx, x - w / 2, T, w, TOP - T, 7, JCOL[3]);
      ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fillRect(x - w / 2 + 4, T + 3, 3, TOP - T - 8);
      for (i = 0; i < 3; i++) pip(ctx, x - 8 + i * 8, T + 5, 2.3, run && (Math.floor(env.t * 9) + i) % 2 ? ['#ff6257', '#ffd83d', '#35c977'][i] : '#6b7194', 1.1);
      ctx.beginPath(); ctx.arc(x + f * w / 2, T + 6, 6, f > 0 ? -Math.PI / 2 : Math.PI / 2, f > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.closePath(); inked(ctx, '#ff6257', 2.2);
    }
    ctx.restore();
  }
  function hopperFront(ctx, env, run) {                            // turbo's glass hopper, drawn over the lemons inside it
    var x = LAY.jx, T = LAY.T, sh = run && !env.reduced ? Math.sin(env.t * 70) * 1.1 : 0;
    ctx.beginPath(); ctx.moveTo(x - 15 + sh, T - 30); ctx.lineTo(x + 15 + sh, T - 30); ctx.lineTo(x + 6 + sh, T); ctx.lineTo(x - 6 + sh, T); ctx.closePath();
    ctx.fillStyle = 'rgba(205,238,255,.45)'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 3 + sh, T - 22); ctx.lineTo(x + 3 + sh, T - 22); ctx.lineTo(x - 1 + sh, T - 15); ctx.lineTo(x + 4 + sh, T - 15); ctx.lineTo(x - 3 + sh, T - 5); ctx.lineTo(x - 1 + sh, T - 12); ctx.lineTo(x - 5 + sh, T - 12); ctx.closePath();
    ctx.fillStyle = run ? SQZ : 'rgba(255,216,61,.6)'; ctx.fill();
  }

  /* The crew behind the counter (drawn before the counter so it hides their legs and anything they reach down for). */
  function drawCrew(ctx, env, up, R, live) {
    var br = env.t * 2;
    if (up.helper) crew(ctx, HELPER, LAY.hx, H_FEET, -1, PO.hbob, br + 2, PO.hfx, PO.hfy, PO.hbx, PO.hby);
    crew(ctx, VENDOR, R.vx, V_FEET, R.face, PO.vbob, br, PO.vfx, PO.vfy, PO.vbx, PO.vby);
  }

  /* On the counter: the cups, bell, tip jar, juicer, pitcher, and whatever is in the crew's hands. */
  function drawCounterTop(ctx, env, st, up, fl, R) {
    var q, red = env.reduced;
    for (q = 0; q < 3; q++) cupAt(ctx, LAY.stack + q * 2.5, TOP - q * 4, 0, fl.color, false);
    ctx.save(); ctx.translate(LAY.bell, TOP); ctx.rotate(bellT > 0 ? Math.sin(bellT * 26) * 0.5 * bellT : 0);
    box(ctx, -7, -3, 14, 3, 1.5, '#c9cde6'); ctx.beginPath(); ctx.arc(0, -3, 9, Math.PI, 0); ctx.closePath(); inked(ctx, '#ffd83d', 2.5); pip(ctx, 0, -13, 2, INK, 0); ctx.restore();
    if (up.tipjar) {
      box(ctx, LAY.tip - 9, -106, 18, 24, 5, up.tipjar >= 2 ? '#ffd83d' : 'rgba(205,238,255,.8)');
      ctx.fillStyle = '#f2ae00'; ctx.fillRect(LAY.tip - 6, -92, 12, 7); pip(ctx, LAY.tip - 2, -94, 2.6, SQZ, 1.2);
    }
    if (LAY.jl !== 1) juicer(ctx, env, PO.pr, PO.run);
    var surf = TOP - LAY.ph * PO.lvl * 0.92;
    if (PO.stream) streamTo(ctx, env, LAY.ox, LAY.oy + 2, LAY.ox, surf, PO.stream, fl.color);
    pitcher(ctx, env, PO.bx, PO.by, PO.a, PO.lvl, fl.color, PO.iceN, R.vb >= 0 ? 2.6 : 1.2);
    // held and loaded lemons (anything below the counter top is behind the counter)
    ctx.save(); ctx.beginPath(); ctx.rect(-400, -600, 800, 600 + TOP + 1); ctx.clip();
    if (PO.lem === 1) lemonShape(ctx, PO.lx, PO.ly, 7, 5.6, 0.2);
    else if (PO.lem === 2) halves(ctx, PO.lx, PO.ly, PO.gap, PO.sq, PO.ls);
    if (PO.knife) knife(ctx, PO.vbx, PO.vby + 2, LAY.flip ? 1 : -1);
    if (PO.ice) for (q = 0; q < 3; q++) {
      var c = ICE[q];
      if (c.s >= 0 && c.s < 1) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.s * 4); rr(ctx, -4, -4, 8, 8, 2); ctx.fillStyle = 'rgba(225,246,255,.95)'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore(); }
      else if (c.s >= 1 && c.s < 1.7 && !red) {               // plop
        var k = (c.s - 1) / 0.7, sy = TOP - LAY.ph * PO.lvl * 0.92;
        for (var d = -1; d <= 1; d += 2) droplet(ctx, LAY.px + (q - 1) * 7 + d * (3 + k * 7), sy - 9 * Math.sin(Math.PI * k), 1.8 * (1 - k * 0.5), fl.color);
      }
    }
    ctx.restore();
    if (LAY.jl === 3) hopperFront(ctx, env, PO.run);
    if (PO.drip) { var dk = (env.t * 3) % 1; droplet(ctx, LAY.ox, SS.lerp(LAY.oy, surf - 2, dk), 2, fl.color); if (PO.pr > 0.6) droplet(ctx, LAY.ox + 3, SS.lerp(LAY.oy, surf - 2, (dk + 0.5) % 1), 1.6, fl.color); }
    if (tapT > 0 && R.vb >= 0) {                                   // a tap squirts juice out of the lemon
      var k2 = 1 - tapT / 0.22, ox = PO.lem ? (LAY.jl === 0 ? PO.vfx : PO.lx) : LAY.ox, oy = PO.lem ? (LAY.jl === 0 ? PO.vfy - 5 : PO.ly) : LAY.oy;
      for (q = 0; q < 5; q++) { var an = -Math.PI / 2 + (q - 2) * 0.5; droplet(ctx, ox + Math.cos(an) * 26 * k2, oy + Math.sin(an) * 22 * k2 + 30 * k2 * k2, 2.2 * (1 - k2 * 0.4), fl.color); }
    }
    if (PO.cup) {
      ctx.save(); ctx.beginPath(); ctx.rect(-400, -600, 800, 600 + TOP + 1); ctx.clip();
      if (PO.pour) streamTo(ctx, env, PO.sx, PO.sy, PO.cupX + 1, PO.cupY - Math.max(2, 16.5 * PO.fill), 3, fl.color);
      cupAt(ctx, PO.cupX, PO.cupY, PO.fill, fl.color, PO.fill >= 0.99);
      ctx.restore();
    }
    if (PO.ring >= 0) {                                    // batch progress, and a nudge to tap the stand
      var rx = LAY.px - LAY.f * (LAY.pw / 2 + 22), ry = LAY.rim - 40;
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(27,31,59,.25)'; ctx.beginPath(); ctx.arc(rx, ry, 15, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#35c977'; ctx.beginPath(); ctx.arc(rx, ry, 15, -Math.PI / 2, -Math.PI / 2 + TAU * SS.clamp(PO.ring, 0, 1)); ctx.stroke();
      if (!red) { ctx.strokeStyle = 'rgba(255,216,61,' + (0.5 + 0.5 * Math.sin(env.t * 6)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(rx, ry, 22 + Math.sin(env.t * 6) * 2, 0, TAU); ctx.stroke(); }
    }
  }

  /** moves the scene's followers toward what the sim says is happening (dt real seconds, 0 while paused) */
  function stepRig(dt, st, up) {
    if (!(dt > 0)) return;
    var td = st && st.phase === 'day' ? st.today : null, sp = (st && st.settings && st.settings.speed) || 1, R = RIG;
    var b = td && td.pitcher && td.pitcher.brew != null ? td.pitcher.brew : -1;
    if (b < 0) R.vb = -1;
    else R.vb = R.vb < 0 || b < R.vb ? b : R.vb + (b - R.vb) * (1 - Math.exp(-dt * 22 * sp));
    R.vx += ((R.tx != null ? R.tx : LAY.home) - R.vx) * (1 - Math.exp(-dt * 16 * sp));
    var tf = R.tf || -1;
    R.face = tf > R.face ? Math.min(tf, R.face + dt * 8 * sp) : Math.max(tf, R.face - dt * 8 * sp);
  }

  /* dl = how far right of the stand's centre the dealer's left edge is (stand units); props on the right stop short of
     him, and the cooler tucks in at the front when he stands close. */
  function drawStand(ctx, view, env, st, dl) {
    var s = view.laneScale(W.STAND_LANE), x = view.toX(W.STAND_X), y = view.laneY(W.STAND_LANE);
    var squash = tapT > 0 ? Math.sin(tapT / 0.22 * Math.PI) * 0.06 : pokeT > 0 ? Math.sin(pokeT / 0.12 * Math.PI) * 0.03 : 0;
    shadow(ctx, x, y + 2 * s, 120, s);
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
     animation state may be read (false for the preview, which must not disturb the scene). */
  function standRig(ctx, env, st, look, dl, vr, today, live) {
    var up = (st && st.upgrades) || NOUP, tier = TIER[SS.clamp(up.stand | 0, 0, 3)], hw = W.STAND_W / 2;
    var fl = DATA.byId(DATA.flavors, (st && st.flavor) || 'classic') || DATA.flavors[0], night = SS.light(env.dayT).night;
    var paint = opt('paint', look.paint), trim = opt('trim', look.trim), P = placeProps(up, look, dl, vr), i;
    var c = COL;
    c.body = paint && paint.color || tier.body; c.pattern = paint && paint.pattern;
    c.lip = trim && trim.color || (c.pattern === 'gold' ? goldFill(ctx, -82, -68, true) : paint && paint.color ? shadeHex(paint.color, -0.16) : tier.top);
    c.trim = trim && trim.color || (paint && paint.color ? shadeHex(paint.color, -0.3) : tier.trim);
    c.post = trim && trim.color || tier.trim;
    if (has(look, 'balloons')) balloons(ctx, env);
    if (P.coolerX != null) { box(ctx, P.coolerX, -40, 46, 40, 6, '#4cc3f0'); box(ctx, P.coolerX - 3, -48, 52, 12, 5, '#ffffff'); }
    if (P.speakerX != null) { box(ctx, P.speakerX, -46, 34, 46, 6, '#3d4a5c'); ctx.fillStyle = '#c9cde6'; ctx.beginPath(); ctx.arc(P.speakerX + 17, -20, 10 + Math.sin(env.t * 12) * 1.2, 0, TAU); ctx.fill(); }
    if (P.sandwichX != null) { var bx = P.sandwichX; ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx + 16, -62); ctx.lineTo(bx + 46, -62); ctx.lineTo(bx + 60, 0); ctx.closePath(); inked(ctx, '#ffd83d', 3); star(ctx, bx + 31, -34, 11, '#ff6257'); }
    if (P.plantX != null) lemonTree(ctx, env, P.plantX);
    if (P.menuX != null) menuBoard(ctx, P.menuX, st, fl);
    if (P.cutoutX != null) cutout(ctx, env, P.cutoutX);
    if (P.fountainX != null) fountain(ctx, env, P.fountainX, fl);
    if (P.statueX != null) statue(ctx, env, P.statueX);
    if (P.costumeX != null) costume(ctx, env, P.costumeX, live ? suitWave : 0.5 + 0.5 * Math.sin(env.t * 0.7), P.costumeX > 0 ? -1 : 1);
    if ((up.sign | 0) >= 3) {                                // neon OPEN sign, glows after dark
      if (night > 0.3) glowAt(ctx, 0, -232, 90, '255,93,143', 0.6 * night);
      box(ctx, -44, -246, 88, 28, 8, INK); ctx.font = '20px ' + BAGEL; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ff8fb3'; ctx.fillText('OPEN', 0, -231);
    }
    var hang = shadeOf(ctx, env, up, look, c), strings = has(look, 'bunting') || has(look, 'lights');
    if (strings && hang.poles) { box(ctx, -hang.x - 3, -182, 5, 100, 2.5, c.post); box(ctx, hang.x - 2, -182, 5, 100, 2.5, c.post); }
    layout(up, look);
    var R = live ? RIG : IDLE;
    if (!live) IDLE.vx = LAY.home;
    if (live) stepRig(env.dt, st, up);
    posePlan(env, st, today, R, up);
    if (live) { R.tx = PO.vxT; R.tf = PO.faceT; R.lvl += (PO.lvl - R.lvl) * (1 - Math.exp(-(env.dt || 0) * 16 * ((st && st.settings && st.settings.speed) || 1))); PO.lvl = R.lvl; }
    if (LAY.jl === 1) juicer(ctx, env, PO.pr, PO.run);   // the hand press's lever reaches toward the vendor: behind them, so it never crosses the face
    drawCrew(ctx, env, up, R);
    if (has(look, 'bunting')) bunting(ctx, env, hang.x, hang.y);
    if (has(look, 'lights')) fairyLights(ctx, env, hang.x, hang.y + (has(look, 'bunting') ? 6 : 0), night);
    counter(ctx, env, up, tier, c);
    if (has(look, 'flowers')) flowerBoxes(ctx, env, up);
    signBoard(ctx, env, look, up, night);
    if (st) {                                                // live price tag
      ctx.beginPath(); ctx.arc(64, -38, 22, 0, TAU); inked(ctx, '#ff6257', 3);
      ctx.font = '900 13px ' + FIG; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(SS.fmtMoney(st.price), 64, -37);
    }
    if (look.layout === 'showcase') showcase(ctx);
    if (P.tuck) { box(ctx, -124, -24, 40, 24, 5, '#4cc3f0'); box(ctx, -127, -31, 46, 10, 4, '#ffffff'); }
    var fr = st && st.franchise;
    if (fr && fr.level >= 1) plaque(ctx, env, (fr.level | 0) + 1, fr.level | 0);
    drawCounterTop(ctx, env, st, up, fl, R);
    if (today && today.soldOut) {
      ctx.save(); ctx.translate(-12, -112); ctx.rotate(-0.06); box(ctx, -62, -17, 124, 34, 7, '#ff6257');
      ctx.font = '21px ' + BAGEL; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('SOLD OUT', 0, 1); ctx.restore();
    }
  }

  /** the customise screen: the stand with the current upgrades and the given look, centred and scaled to fit w x h */
  function drawStandPreview(ctx, w, h, look, t) {
    var st = SS.state, up = (st && st.upgrades) || NOUP, tall = up.awning && (up.awning | 0) < 2 && (up.stand | 0) < 2 ? 312 : (up.sign | 0) >= 3 ? 262 : 232;   // the umbrella's crown (and finial) stands tallest
    var lk = look || standLook(st), d = lk.decor || [], left = d.indexOf('balloons') >= 0 ? 168 : 112, right = 112, k;
    var P = placeProps(up, lk, 1e9, 1e9);
    for (k in PROP_W) if (P[k + 'X'] != null) { left = Math.max(left, -P[k + 'X'] + 6); right = Math.max(right, P[k + 'X'] + PROP_W[k] + 6); }
    if (d.indexOf('costume') >= 0) tall = Math.max(tall, 132);
    var s = Math.min(w / (left + right), h / (tall + 24)), red = SS.reduced ? SS.reduced() : false;
    var env = { t: red ? 0 : t || 0, dt: 0, dayT: 0.42, wind: 0.25, reduced: red, weather: { wet: 0, heat: 0, cloud: 0, storm: 0 } };
    ctx.save();
    ctx.translate(w / 2 + (left - right) / 2 * s, h - 14 * s);
    ctx.fillStyle = 'rgba(19,26,58,.18)'; ctx.beginPath(); ctx.ellipse(0, 2 * s, (left + right) / 2 * s * 0.9, 16 * s, 0, 0, TAU); ctx.fill();
    ctx.scale(s, s);
    standRig(ctx, env, st, lk, 1e9, 1e9, null, false);
    ctx.restore();
  }

  function drawTips(ctx, view, env, tips) {
    for (var i = 0; i < tips.length; i++) {
      var t = tips[i];
      if (t.ttl < 1 && Math.sin(env.t * 30) < 0) continue;  // blink before it disappears
      var s = view.laneScale(t.lane), x = view.toX(t.x), y = view.laneY(t.lane) - (10 + Math.abs(Math.sin(env.t * 4 + t.id)) * 8) * s;
      shadow(ctx, x, view.laneY(t.lane), 10, s);
      ctx.beginPath(); ctx.ellipse(x, y, 10 * s * Math.max(0.25, Math.abs(Math.cos(env.t * 3 + t.id))), 10 * s, 0, 0, TAU);
      ctx.fillStyle = '#ffd83d'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 3 * s, y - 3 * s, 2 * s, 0, TAU); ctx.fill();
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
      Z = zOf(view);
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
    poke: function () { pokeT = 0.12; },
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
