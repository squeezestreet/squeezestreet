/* Squeeze Street — actors-people.js: people: the look tables, lookOf() (a look from a seed), hair, faces, hats, bodies, the rig person(),
 * the nine customer kinds acting (figure()), emotes, bubbles, and the badges over regulars.
 * One of the actors files (index.html loads them in this order: actors-kit, actors-people, actors-stand, actors-decor,
 * actors-dex, actors-show, actors-npc, actors). They share one object, SS.ActorKit, called AK in every file: how is at the top of actors.js. */
(function () {
  'use strict';
  var SS = window.SS, AK = SS.ActorKit;
  // borrowed from actors-kit.js
  var W = AK.W, INK = AK.INK, TAU = AK.TAU, ART = AK.ART, pick = AK.pick, under = AK.under, lum = AK.lum, rr = AK.rr, box = AK.box, ink = AK.ink;
  var limb = AK.limb, chain = AK.chain, IK = AK.IK, bend = AK.bend, star = AK.star, oval = AK.oval, arcAt = AK.arcAt, dot = AK.dot;
  var heartPath = AK.heartPath, pill = AK.pill, inkText = AK.inkText, twinkle = AK.twinkle, noteGlyph = AK.noteGlyph;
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
  var SHADE = 'rgba(42,53,102,.13)';
  var BUILD = [[0.124, 0.106, 0, -0.8], [0.14, 0.122, 0, 0], [0.158, 0.134, 0.012, 0.8], [0.15, 0.156, 0.04, 1.4]];   // slim, regular, broad, round: shoulders, hips, belly (heights), limb width
  var BUILD_CUT = { kid: [0.35, 0.8, 0.8], teen: [0.5, 0.9, 0.95], jogger: [0.6, 1, 1], elder: [0.2, 0.55, 0.65], skater: [0.5, 0.9, 0.95] }, BUILD_ANY = [0.22, 0.62, 0.8];
  var ACC = ['bow', 'flower', 'hband', 'clip', null], ACC_CUT = [0.12, 0.22, 0.36, 0.46], FHAIR = ['mo', 'beard', null], FH_OLD = [0.28, 0.46], FH_ANY = [0.1, 0.2];
  var GFX = { tee: ['star', 'heart', 'lemon', 'band', 'num', 'pocket'], hoodie: ['logo', 'logo', 'star'], dress: ['dots', 'dots', 'hem', 'hem'], polo: ['band', 'pocket'], overalls: ['heart', 'star'], none: [] };
  var GFX_CUT = [0.13, 0.25, 0.37, 0.47, 0.55, 0.63], GCOL = ['#ff6257', '#2f3a6b', '#7a5cff', '#1c9655'], SOCK_CUT = [0.35, 0.5];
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
      shirt2: wear === 'stripe' ? (shirt === '#f4f6ff' || h(12) < 0.4 ? '#2f3a6b' : '#ffffff') : k === 'office' ? '#f4f6ff' : pick(INNER, h(12)),
      pants: wear === 'overalls' ? '#4f7fd6' : k === 'office' ? shirt : pick(PANTS, h(4)), shoe: pick(SHOE, h(9)),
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
  AK.COVER = { cap: 1, capBack: 1, bucket: 1, beanie: 1, helmet: 1, flat: 1, sunhat: 1, brim: 1, fedora: 1 };
  function headArt(ctx, l, k, ex, lit) {
    var r = geo(l, k).r, st = l.style || 'side', prop = l.prop || '#7a5cff', hat = l.cap ? 'cap' : l.hat, hc = l.cap || l.hatCol || prop;
    var ht = -(r * (1 + (LIFT[st] || 0)) + 3.5), sk = l.skin;
    hairBack(ctx, r, st, l.hair, l.hv);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = sk; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.9 - 1.5, (lit > 0 ? 0.52 : 0.02) * Math.PI, (lit > 0 ? 0.92 : 0.5) * Math.PI); ctx.strokeStyle = ART.shade(sk, 0.2); ctx.lineWidth = 0.17 * r; ctx.stroke();   // one soft shade along the jaw
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    hairFront(ctx, r, st, l.hair, prop, lit, l.hv);
    if (AK.COVER[hat]) {                                       // a fringe shows under every hat, so nobody looks bald beneath one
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
  var POOL = [];
  /** a look is gone: its sprite canvases go back for reuse, or give their memory up at once (iOS Safari caps total canvas memory) */
  function freeLook(l) {
    for (var k in l.sp) { if (POOL.length < 48) POOL.push(l.sp[k].cv); else l.sp[k].cv.width = l.sp[k].cv.height = 0; }
    l.sp = null;
  }
  function part(ctx, l, key, x0, y0, x1, y1, paint, k, a, b) {
    var sp = l.sp || (l.sp = {}), e = sp[key], cv, q;
    if (!e || e.z < AK.Z) {
      cv = e ? e.cv : POOL.pop() || document.createElement('canvas');
      cv.width = Math.ceil((x1 - x0) * AK.Z); cv.height = Math.ceil((y1 - y0) * AK.Z);
      q = cv.getContext('2d'); q.setTransform(AK.Z, 0, 0, AK.Z, -x0 * AK.Z, -y0 * AK.Z); q.lineJoin = 'round'; q.lineCap = 'round';
      paint(q, l, k, a, b);
      e = sp[key] = { cv: cv, z: AK.Z, x: x0, y: y0, w: cv.width / AK.Z, h: cv.height / AK.Z };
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
    AK.Z = zOf(view);
    if (c.group) AK.drawMates(ctx, view, env, c, flavorCol);
    figure(ctx, env, c, l, flavorCol, x, y, s);
  }

  /* A passer-by in front of the stand fades to about half, so the sign and the line stay readable. The figure is drawn whole on a
     scratch canvas of its own and laid down at once: alpha on each part would show the arms and legs through one another. Painting a
     scratch canvas and using it at once makes a software renderer draw it there and then (about half a millisecond a figure, and it was
     why this layer's cost swung from frame to frame), so at most two are repainted a frame, the stalest first; the others slide
     along on the pose they had a frame or two ago, which nobody can see at half strength. */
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
    if (c.group && !c.hasDrink && c.state !== 'leave') cy = AK.groupBadge(ctx, env, c, x, cy - 14 * s, s);   // a parade group's order
    if (AK.friendT > 0 && c.regularId && !c.hasDrink && c.state !== 'leave') AK.friendHearts(ctx, env, c, x, cy, s);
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
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { wBadge.clear(); wName.clear(); AK.groupW = {}; });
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

  // lent to the other actors files
  AK.SKIN = SKIN; AK.HAIR = HAIR; AK.looks = looks; AK.lookOf = lookOf; AK.hairTails = hairTails; AK.headArt = headArt; AK.geo = geo;
  AK.torsoPath = torsoPath; AK.torsoArt = torsoArt; AK.freeLook = freeLook; AK.part = part; AK.zOf = zOf; AK.stepLen = stepLen; AK.HAND = HAND;
  AK.armOf = armOf; AK.handAt = handAt; AK.cup = cup; AK.LAST = LAST; AK.person = person; AK.O = O; AK.TAKE_X = TAKE_X; AK.TAKE_Y = TAKE_Y;
  AK.hump = hump; AK.figure = figure; AK.drawCustomer = drawCustomer; AK.drawFront = drawFront; AK.drawOverhead = drawOverhead; AK.inLine = inLine;
  AK.lineMarks = lineMarks;
})();
