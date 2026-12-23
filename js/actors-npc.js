/* Squeeze Street — actors-npc.js: Sour Sam and his crate stand, the little guard dog, and the Snatchers (raccoon, gull, fox).
 * The rules are sim.js's (the contract is in core.js: THE TIP POT, SOUR SAM); this file only looks and listens:
 *   Sam        Sim.samInfo() every frame: his mood, his price on the board over his head, the customer he is pouring for, his stunts
 *   Snatchers  Sim.snatcherInfo() every frame: warn (it shows itself at the edge), sneak, the wind-up before the paw lands (the art
 *              calls it: 'snatcher:windup' {id, kind, len}, for the sound), flee with the coin, run when shooed. When the sim lets go of
 *              one it keeps running here until it is out of the picture.
 *   the dog    state.dog: sits on its mat by the pot with its name over its head, gets up and barks while a Snatcher is about
 *              ('dog:bark' {n}), dashes at one it stops, droops over one it missed. A tap pets it ('dog:pet': art and sound only).
 * Animals are painted like the people: plain cut fills baked once per way they face (so the sun stays upper left), lit by
 * Paint.lightSprite, legs, wings and tails live. No outline anywhere. Sam is a person() with his own look.
 * actors.js draws this in three passes, drawNpcs(ctx, view, env, pass): 0 Sam (behind his line), 1 the dog (in front
 * of the stand), 2 the marks over everyone (the Snatcher's ! is how a tap finds it) and a gull. A Snatcher on the ground stands
 * in the depth order: actors-people.js calls AK.snDraw just before the first walker nearer than it (pass 2 does, if none is).
 * hitNpc(sx, sy, what) is the tap test: 0 the Snatcher, 1 the dog.
 * One of the actors files (index.html loads them in this order: actors-kit, actors-people, actors-stand, actors-decor,
 * actors-dex, actors-show, actors-npc, actors). They share one object, SS.ActorKit, called AK in every file: how is at the top of actors.js. */
(function () {
  'use strict';
  var SS = window.SS, AK = SS.ActorKit;
  var W = AK.W, DATA = AK.DATA, TAU = AK.TAU, ART = AK.ART, rr = AK.rr, kit = AK.kit, PT = AK.P, TB = AK.PAL, PAPER = AK.PAPER, lit = AK.lit;
  var FIG = AK.FIG, fitText = AK.fitText, heartPath = AK.heartPath, noteGlyph = AK.noteGlyph, person = AK.person, LAST = AK.LAST, LAY = AK.LAY;
  var WO = ART.tones('wood'), SI = ART.tones('sienna'), OCHRE = ART.pig.ochre.c, lerp = SS.lerp, clamp = SS.clamp, smooth = SS.smooth, PI = Math.PI;

  /* ---- the painter's small kit (Dex's recipe) ---- */
  var RIMK = [1, 1, 0.5, 0], LP = [0, 0, 0, 0, 0, 0];
  function zOf(px) { return px <= 1 ? 1 : px <= 1.5 ? 1.5 : px <= 2 ? 2 : px <= 2.6 ? 2.6 : px <= 3.4 ? 3.4 : 4.4; }
  function cut(q, pts, col, turn, hard) { return PT.paint(q, pts, col, { ragPx: 0, amp: 0, tracks: 0, soft: !hard, turn: turn || 0 }); }
  function blob(q, x, y, rx, ry, seed, col, turn) { return cut(q, PT.blobPts(x, y, rx, ry, seed, 10, 0.04), col, turn); }
  function lightIt(q, o) {                                  // the sun-side rim by the hour (none at night, gold at golden hour), dry tracks on fur
    var L = PT.light(SS.env), k = RIMK[L.q];
    o.rim *= k; if (L.q === 1) o.rimHex = PT.anchor.rimGold;
    PT.lightSprite(q.canvas, o);
  }
  /** a baked part of an animal that faces `face`: inside a context already mirrored for it, painted once for each way it faces */
  function spr(ctx, key, face, x0, y0, x1, y1, paint, a, b) {
    if (face < 0) { ctx.save(); ctx.scale(-1, 1); kit(ctx, key + 'L', -x1, y0, -x0, y1, paint, true, a, b); ctx.restore(); }
    else kit(ctx, key, x0, y0, x1, y1, paint, false, a, b);
  }
  function leg(ctx, x0, y0, x1, y1, w, col, bow) { LP[0] = x0; LP[1] = y0; LP[2] = (x0 + x1) / 2 + bow; LP[3] = (y0 + y1) / 2; LP[4] = x1; LP[5] = y1; PT.limb(ctx, LP, w, col, true); }
  function paw(ctx, x, y, w, col) { ctx.beginPath(); ctx.ellipse(x + w * 0.3, y - w * 0.32, w * 0.78, w * 0.44, 0, 0, TAU); ctx.fillStyle = col; ctx.fill(); }
  function coinAt(ctx, x, y, r) {
    ctx.beginPath(); ctx.ellipse(x + r * 0.1, y + r * 0.12, r, r, 0, 0, TAU); ctx.fillStyle = lit(TB.goldDeep); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.92, r * 0.92, 0, 0, TAU); ctx.fillStyle = lit(TB.gold); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.36, r * 0.24, r * 0.14, -0.5, 0, TAU); ctx.fillStyle = lit(PAPER); ctx.fill();
  }
  /** a paper tag (the regulars' name tags): a pill of paper on its cool under-shadow */
  function tag(ctx, x, y, w, h) {
    rr(ctx, x - w / 2 + 1, y - h / 2 + 1.8, w, h, h / 2); ctx.fillStyle = 'rgba(77,71,144,.28)'; ctx.fill();
    rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fillStyle = PAPER; ctx.fill();
  }

  /* ---- the animals -------------------------------------------------------------------------------------------------
     A four-legged animal in its own units: feet on y = 0, facing +x, its body from the hip (the sprite's origin) to the shoulder
     `len` away. len, deep: the body · leg: hip height · lw: leg width · stride, lift: its step · hx, hy: the head's centre from
     the shoulder · mx, my: its mouth from the head's centre. */
  var GREY = '#948b9f', MASK = '#4b3f50', FOXC = ART.mix(TB.coral, TB.gold, 0.42), DOGC = '#efdfc0', GULL = '#b7b2c4', BEAK = ART.mix(TB.gold, TB.coral, 0.4);
  var KIND = {
    raccoon: { len: 23, deep: 19, leg: 15, lw: 5.2, stride: 7, lift: 4.5, hx: 6, hy: -8, mx: 15, my: 6, fur: GREY, belly: ART.tint(GREY, 0.5), limb: MASK, paw: MASK, head: racHead, tail: racTail },
    fox: { len: 27, deep: 15, leg: 18, lw: 4.2, stride: 10, lift: 6, hx: 6, hy: -9, mx: 20, my: 7, fur: FOXC, belly: PAPER, limb: TB.umber, paw: TB.umber, head: foxHead, tail: foxTail },
    dog: { len: 19, deep: 16, leg: 13, lw: 5, stride: 6, lift: 4, hx: 5, hy: -8, mx: 17, my: 5, fur: DOGC, belly: PAPER, limb: DOGC, paw: PAPER, head: dogHead, tail: null, mark: dogMark }
  };
  var SIZE = { raccoon: 1.4, fox: 1.4, gull: 1.4, dog: 1.15 }, WIND = { raccoon: 0.65, gull: 0.35, fox: 0.45 };   // WIND: seconds of wind-up before the grab (the sound's lengths)
  function bodyArt(q, flip, K) {
    var L = K.len, D = K.deep, b;
    if (flip) q.scale(-1, 1);
    b = cut(q, [-D * 0.52, -D * 0.1, -D * 0.34, -D * 0.52, L * 0.35, -D * 0.6, L + D * 0.2, -D * 0.5, L + D * 0.46, -D * 0.06, L + D * 0.3, D * 0.4, L * 0.5, D * 0.5, -D * 0.2, D * 0.46, -D * 0.54, D * 0.2], K.fur);
    PT.inside(q, b, function () {
      cut(q, [L * 0.05, D * 0.24, L * 0.6, D * 0.16, L + D * 0.5, -D * 0.02, L + D * 0.5, D * 0.6, 0, D * 0.6], K.belly);        // the belly, up into the chest
      if (K.mark) K.mark(q, L, D);
    }, true);
    lightIt(q, { rim: 0.45, tex: 0.16, shade: 0.24 });
  }
  function dogMark(q, L, D) { cut(q, [L * 0.1, -D * 0.7, L * 0.75, -D * 0.7, L * 0.66, -D * 0.2, L * 0.3, -D * 0.08, L * 0.04, -D * 0.3], SI[0]); }   // its saddle
  function eye(q, x, y, wide) {                             // a tall ink bean; `wide`: startled, on a patch of paper
    if (wide) blob(q, x, y, 3.2, 3.8, 5, PAPER);
    blob(q, x + (wide ? 0.5 : 0), y, wide ? 1.2 : 1.5, wide ? 1.7 : 2.6, 6, TB.ink);
  }
  /* heads, about their middle, the snout to the front; v 1 = startled */
  function racHead(q, flip, K, v) {
    var f;
    if (flip) q.scale(-1, 1);
    cut(q, [-10, -6, -11.6, -15.4, -3.4, -10], K.fur, 0, true); cut(q, [2, -10.4, 7.4, -16.4, 10.4, -7], K.fur, 0, true);          // ears
    cut(q, [4.4, -10.4, 7.2, -14, 8.6, -9], K.belly, 0, true);
    f = cut(q, [-12.4, 0, -10, -8, -2, -11, 7, -9.4, 12, -3.6, 17.4, 2.6, 14, 7.4, 4, 9.4, -7, 8.4], K.fur);
    PT.inside(q, f, function () {
      cut(q, [-6, -9.4, 2, -11.6, 9, -8, 6, -6, -3, -5.4], K.belly);                                                               // the pale brow
      cut(q, [-13, 1, -4, -4.6, 6, -5.6, 12.6, -2.4, 13, 2.4, 5, 3, -4, 5, -13, 6.4], MASK);                                       // the mask
      cut(q, [5, 3.4, 13, 2.6, 19, 3.4, 15, 9, 3, 10.4], K.belly);                                                                 // the muzzle
    }, true);
    blob(q, 16.2, 3, 2.3, 1.9, 3, TB.ink);
    blob(q, 5, -1, v ? 3.4 : 2.3, v ? 3.8 : 2.9, 5, PAPER); blob(q, 5.7, -0.8, 1.1, v ? 1.4 : 1.9, 6, TB.ink);                     // eyes shine out of the mask
    lightIt(q, { rim: 0.4, tex: 0.12, shade: 0.2 });
  }
  function foxHead(q, flip, K, v) {
    var f;
    if (flip) q.scale(-1, 1);
    cut(q, [-9, -5, -10, -19.4, -1.6, -8.6], K.fur, 0, true); cut(q, [-8.8, -13, -10, -19.4, -5.4, -13.6], TB.umber, 0, true);     // tall ears, dipped in umber
    cut(q, [0, -8.6, 4.6, -20.4, 8.4, -6.6], K.fur, 0, true); cut(q, [2.9, -15, 4.6, -20.4, 6.2, -14.4], TB.umber, 0, true);
    f = cut(q, [-11, -1, -9, -8, 0, -10, 8, -7, 14, -1.4, 22.6, 3.6, 21.6, 6.6, 10, 8.4, 0, 9.4, -8, 7], K.fur);
    PT.inside(q, f, function () { cut(q, [-13, 4, -5, 1.4, 5, 3.4, 23, 4.8, 23, 9, 8, 11, -11, 11], PAPER); }, true);              // the cheek and jaw
    blob(q, 22, 4, 2.1, 1.8, 3, TB.ink);
    eye(q, 6, -2.6, v);
    if (!v) PT.limb(q, [2.4, -6.6, 6, -7, 9.6, -4.6], 1.4, TB.umber, true);                                                        // one sly brow
    lightIt(q, { rim: 0.45, tex: 0.12, shade: 0.2 });
  }
  /* the dog: v 0 calm · 1 barking (ear up, mouth open) · 2 sorry · 3 happy (tongue out) */
  function dogHead(q, flip, K, v) {
    var f;
    if (flip) q.scale(-1, 1);
    cut(q, [-8.4, 6, 3, 9, 2.4, 12.4, -9, 9.4], TB.coral, 0, true); blob(q, -1.4, 13, 2.1, 2.2, 8, TB.gold, 0.3);                  // its collar and name tag
    f = cut(q, [-11, -1, -9.6, -9, -2, -12, 6, -10.6, 10.4, -5.4, 16.4, -4, 19, 0.4, 16.6, 5.6, 8, 8.8, -2, 9.6, -9, 6.6], K.fur);
    PT.inside(q, f, function () {
      cut(q, [-13, -13, 5.4, -13, 8.4, -6, 3, 1, -5, 2.4, -13, -1], SI[0]);                                                        // a sienna patch over the eye and the back of the head
      cut(q, [9, -3.6, 20, -5, 20, 7, 8, 10, 6.4, 3], PAPER);                                                                      // the muzzle
      if (v === 1 || v === 3) cut(q, [10, 3.2, 19, 2.4, 14, 9.4], TB.coralDeep, 0, true);
    }, true);
    if (v === 3) blob(q, 14, 8.6, 2.3, 3.6, 4, TB.berry);                                                                          // tongue
    blob(q, 18.6, -1.8, 2.4, 2, 3, TB.ink);
    eye(q, 4.4, -3.4, v === 1);
    if (v === 2) PT.limb(q, [1.4, -6.2, 3.8, -8.2, 7, -8], 1.2, TB.umber, true);                                                   // a worried brow
    if (v === 1) cut(q, [-9, -7, -13.6, -18.6, -2.4, -11], SI[1], 0, true);                                                        // the ear: up, or hanging
    else cut(q, [-9.4, -10, -3, -11.6, -2.2, -2, -5.6, 5.2 + (v === 2 ? 2 : 0), -10.6, 2.6, -11.8, -4], SI[1]);
    lightIt(q, { rim: 0.45, tex: 0.1, shade: 0.2 });
  }
  /* tails, from the root (0, 0) back and up */
  function racTail(q, flip, K) {
    if (flip) q.scale(-1, 1);
    for (var i = 5; i >= 0; i--) blob(q, -3 - i * 5, -1.5 - i * i * 0.55, 5.6 - (i > 4 ? 1.2 : 0), 5.4 - (i > 4 ? 1.2 : 0), 20 + i, i % 2 ? MASK : K.fur);   // rings, the tip dark
    lightIt(q, { rim: 0.35, tex: 0.14, shade: 0.2 });
  }
  function foxTail(q, flip, K) {
    var f;
    if (flip) q.scale(-1, 1);
    f = cut(q, [1, -3, -8, -9.6, -22, -12, -32, -6, -31, 2, -18, 6.4, -6, 4.4, 1, 3], K.fur);
    PT.inside(q, f, function () { cut(q, [-23, -14, -34, -8, -33, 5, -21, 8, -25.6, -2], PAPER); }, true);                         // its white tip
    lightIt(q, { rim: 0.45, tex: 0.16, shade: 0.22 });
  }
  var BO = { ph: 0, mv: 0, rear: 0, sit: 0, low: 0, reach: 0, rub: 0, tail: 0, nod: 0, mx: 0, my: 0 };   // the pose handed to beast(); mx, my: where its mouth ended up
  function pose0(o) { o.ph = o.mv = o.rear = o.sit = o.low = o.reach = o.rub = o.tail = o.nod = 0; return o; }
  /** One animal in the pose o: ph, mv (its walk and how much of it shows) · rear 0..1 up on its hind legs · sit 0..1 · low (carried
      lower) · reach 0..1 (a front paw up and out) · rub (paws rubbed together) · tail, nod (radians). id = its kind, hv = its head. */
  function beast(ctx, K, id, o, face, hv) {
    var up = Math.max(o.rear, o.sit * 0.72), a = -1.15 * up, ca = Math.cos(a), sa = Math.sin(a), hy = lerp(-K.leg, -K.deep * 0.45, o.sit) + o.low, hx = -K.len * 0.5 * (1 - 0.6 * up);
    var sx = hx + K.len * ca, sy = hy + K.len * sa, near = lit(K.limb), far = lit(PT.shaded(K.limb, 0.75)), pw = lit(K.paw), held = smooth((up - 0.15) / 0.3), a2 = a * 0.5, i, u, fx, fy, px, py, ta;
    if (K.tail) { ctx.save(); ctx.translate(hx - 2, hy - K.deep * 0.2); ctx.rotate(a * 0.6 + o.tail); spr(ctx, id + 't', face, -38, -24, 8, 14, K.tail, K); ctx.restore(); }
    else { ta = -2.1 + o.tail; leg(ctx, hx - 4, hy - K.deep * 0.3, hx - 4 + 11 * Math.cos(ta), hy - K.deep * 0.3 + 11 * Math.sin(ta), 3.6, lit(K.fur), -1.5); }   // a stub of a tail, wagged live
    for (i = 1; i >= 0; i--) {                              // the far pair first, then the body and head, then the near pair
      u = o.ph + (i ? PI : 0);
      if (o.sit > 0.5) { fx = hx + K.leg * 0.95 + i * 2; fy = 0; }                                                              // hind leg: folded under when sitting
      else { fx = hx - 1 + i * 2.5 + up * 3 + Math.sin(u) * K.stride * o.mv; fy = -Math.max(0, Math.cos(u)) * K.lift * o.mv; }
      if (!i && o.sit > 0.5) { ctx.beginPath(); ctx.ellipse(hx + 3, hy + 1.5, K.deep * 0.5, K.deep * 0.4, 0.2, 0, TAU); ctx.fillStyle = lit(K.fur); ctx.fill(); }   // the haunch
      leg(ctx, hx, hy + (o.sit > 0.5 ? K.deep * 0.25 : 0), fx, fy, K.lw * 1.1, i ? far : near, -2.5); paw(ctx, fx, fy, K.lw, i ? far : pw);
      u = o.ph + (i ? 0 : PI) + 0.6;                                                                                            // front leg: on the ground, held to the chest, or reaching
      fx = sx + 1 + i * 2.5 + (o.sit > 0.5 ? 0 : Math.sin(u) * K.stride * o.mv); fy = o.sit > 0.5 ? 0 : -Math.max(0, Math.cos(u)) * K.lift * o.mv;
      px = sx + 6 + i * 2 + Math.sin(u * 2) * 1.6 * o.rub; py = sy + K.leg * 0.55;
      if (o.sit <= 0.5) { fx = lerp(fx, px, held); fy = lerp(fy, py, held); }
      if (!i && o.reach > 0) { fx = lerp(fx, sx + 10, o.reach); fy = lerp(fy, sy - K.leg * 0.9, o.reach); }
      if (i) { leg(ctx, sx, sy, fx, fy, K.lw, far, 2); paw(ctx, fx, fy, K.lw, far); continue; }
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); spr(ctx, id + 'b', face, -K.deep * 0.8, -K.deep * 0.85, K.len + K.deep * 0.75, K.deep * 0.75, bodyArt, K); ctx.restore();
      px = sx + K.hx * Math.cos(a2) - K.hy * Math.sin(a2); py = sy + K.hx * Math.sin(a2) + K.hy * Math.cos(a2);
      ctx.save(); ctx.translate(px, py); ctx.rotate(a * 0.25 + o.nod); spr(ctx, id + 'h' + hv, face, -16, -23, 27, 17, K.head, K, hv); ctx.restore();
      o.mx = px + K.mx; o.my = py + K.my;
      leg(ctx, sx, sy, fx, fy, K.lw, near, 2); paw(ctx, fx, fy, K.lw, pw);
    }
  }
  /* the gull: one sprite, about the middle of its body; its wings are live */
  function gullArt(q, flip, v) {
    if (flip) q.scale(-1, 1);
    cut(q, [-13, -3, -24, -4.4, -23, 1.4, -13, 3], GULL, 0, true); cut(q, [-19.4, -4, -25, -4.6, -24, 1.6, -19.6, 2], MASK, 0, true);   // tail, ink tipped
    PT.limb(q, [3, 5, 2, 9, 4.6, 11], 1.5, BEAK, true); PT.limb(q, [-2, 5, -3.4, 8.6, -1, 10.6], 1.5, BEAK, true);                      // its feet, tucked
    cut(q, [-16, -1, -8, -6.4, 4, -7, 10, -4, 12, 2, 6, 7, -6, 7, -14, 3], PAPER, 0.2);
    cut(q, [15.6, -9.4, 25.6, -6.6, 16.4, -4.6], BEAK, 0, true); blob(q, 20.6, -5.8, 1.1, 0.8, 4, TB.coralDeep);
    blob(q, 11, -8.2, 6.6, 6.2, 2, PAPER, 0.2);
    eye(q, 13.2, -9.4, v);
    if (!v) PT.limb(q, [10.2, -12.8, 13.4, -12.9, 16.2, -11], 1.2, MASK, true);                                                         // a cross little brow
    lightIt(q, { rim: 0.5, tex: 0.06, shade: 0.24 });
  }
  function wing(ctx, f, far) {
    var tx = -7 + (far ? 5 : 0), ty = -5 - 25 * f;
    ctx.beginPath(); ctx.moveTo(7, -4); ctx.quadraticCurveTo(2, ty * 0.6 - 4, tx, ty); ctx.quadraticCurveTo(-10, ty * 0.4 + 1, -9, 1); ctx.closePath();
    ctx.fillStyle = lit(far ? PT.shaded(GULL, 0.8) : GULL); ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + 3.6, ty * 0.72 - 1.6); ctx.lineTo(tx - 2.4, ty * 0.7 + 1); ctx.closePath(); ctx.fillStyle = lit(MASK); ctx.fill();
  }

  /* ---- the Snatcher on the street -------------------------------------------------------------------------------- */
  var SN_LANE = 0.6, SN = { on: false, gone: false, id: -1, kind: 'raccoon', side: 1, phase: '', x: 0, p: 0, loot: 0, t: 0, since: 0, ph: 0, wound: false, wind: 0, fall: false,
    shoo: 0, h: 0, sx: 0, sy: 0, top: 0, r: 0 };
  var RET = { t: 9, x: 0, y: 0 };                           // a coin on its way back to the pot
  SS.on('snatcher:chased', function (p) { SN.shoo = 0.4; if (p.by === 'dog') { DOG.chase = 0.9; DOG.dir = SN.sx < DOG.sx ? -1 : 1; } });
  SS.on('snatcher:caught', function (p) { SN.shoo = 0.4; if (p.returned > 0) { RET.t = 0; RET.x = SN.sx; RET.y = SN.sy; } });
  SS.on('phase', function () { SN.on = false; RET.t = 9; DOG.chase = DOG.sad = DOG.pet = DOG.bark = 0; });
  /** follow the sim's Snatcher; once the sim has let go of it, it runs on by itself until it is out of the picture */
  function snStep(view, env) {
    var c = SS.Sim && SS.Sim.snatcherInfo ? SS.Sim.snatcherInfo() : null, Q = DATA.snatch, dt = env.dt || 0, K, left, sx;
    SN.shoo = Math.max(0, SN.shoo - dt); RET.t += dt;
    if (c) {
      if (!SN.on || SN.id !== c.id) { SN.on = true; SN.id = c.id; SN.kind = KIND[c.kind] || c.kind === 'gull' ? c.kind : 'raccoon'; SN.side = c.side; SN.phase = ''; SN.since = 0; SN.x = c.x; SN.wound = false; SN.shoo = 0; SN.h = 110; }
      if (SN.phase !== c.phase) { SN.fall = c.phase === 'flee' && SN.wound; SN.phase = c.phase; SN.t = 0; }
      SN.gone = false; SN.t += dt; SN.since += dt; SN.ph += Math.abs(c.x - SN.x) * 0.24; SN.x = c.x; SN.p = c.p; SN.loot = c.loot;
      K = Q.kinds[c.kind] || Q.kinds.raccoon; left = (1 - c.p) * Q.enter / K.speed;                    // seconds until the paw lands
      if (c.phase === 'sneak' && !SN.wound && left <= WIND[SN.kind]) { SN.wound = true; SS.emit('snatcher:windup', { id: c.id, kind: c.kind, len: left }); if (SS.state && SS.state.dog) { DOG.bark = 0.5; SS.emit('dog:bark', { n: 1 }); } }
      SN.wind = c.phase === 'sneak' && SN.wound ? clamp(1 - left / WIND[SN.kind], 0, 1) : 0;
    } else if (SN.on) {
      K = Q.kinds[SN.kind] || Q.kinds.raccoon;
      SN.gone = true; SN.wind = 0; SN.t += dt; left = SN.side * K.speed * Q.flee * dt; SN.x += left; SN.ph += Math.abs(left) * 0.24;
      sx = view.toX(SN.x);
      if (sx < -90 || sx > view.w + 90 || SN.t > 8) SN.on = false;
    }
  }
  function drawSnatcher(ctx, view, env) {
    var c = SN, K = KIND[c.kind], fly = c.kind === 'gull', sS = view.laneScale(W.STAND_LANE), s = view.laneScale(SN_LANE) * SIZE[c.kind], gy = view.laneY(SN_LANE), red = env.reduced, t = c.t;
    var potH = (gy - (view.laneY(W.STAND_LANE) - 100 * sS)) / s, e = smooth(clamp(c.p, 0, 1)), x = view.toX(c.x) + (LAY.tip * sS + c.side * 15 * s) * e;   // the pot's rim over its own ground, in its units
    var face = c.phase === 'warn' || c.phase === 'sneak' ? -c.side : c.side, o = pose0(BO), w = c.wind, hop = 0, hv = c.shoo > 0 ? 1 : 0, u, h, f, tilt = 0, jump;
    if (c.phase === 'warn' && !red && c.since < 0.4) x += c.side * (1 - smooth(c.since / 0.4)) * 90 * s;                                                   // it scurries in, then freezes
    if (fly) {
      u = red ? 0 : Math.sin(env.t * 5) * 3;
      if (c.phase === 'warn') { e = red ? 1 : smooth(c.since / 0.5); h = potH + 34 + (1 - e) * 130 + u; }                                                          // down out of the sky, then it hangs there
      else if (c.phase === 'sneak') { h = w ? lerp(potH + 26, potH + 5, w * w) : lerp(potH + 34, potH + 26, e) + u; tilt = 0.5 * w; }                            // a glide in, then the dive
      else if (c.phase === 'flee' && !c.gone) { h = potH + 5 + (1 - clamp(c.p, 0, 1)) * 70 + Math.min(t, 0.4) * 40; tilt = -0.25; }
      else { h = c.h += (env.dt || 0) * (c.phase === 'run' ? 150 : 70); tilt = -0.3; }
      c.h = h;
      f = w ? 0.85 : red ? 0.4 : Math.sin(env.t * (c.phase === 'run' || c.shoo > 0 ? 30 : c.phase === 'sneak' ? 9 : 14));
      ART.shadow(ctx, x, gy, 36 * s * (1 - Math.min(0.6, h / 260)), env);
      ctx.save(); ctx.translate(x, gy - h * s); ctx.scale(s * face, s); ctx.rotate(tilt);
      wing(ctx, f * 0.8, true); spr(ctx, 'gull' + hv, face, -28, -18, 29, 14, gullArt, hv); wing(ctx, f, false);
      if (c.loot > 0) coinAt(ctx, 24, -6.6, 4.2);
      ctx.restore();
      c.sx = x; c.sy = gy - h * s; c.top = c.sy - 24 * s;
    } else {
      jump = Math.max(0, potH - (K.leg * 0.85 + K.len * 0.91 + K.leg * 0.9));                                                                               // how high it must leap for its paw to reach the pot
      o.ph = c.ph;
      if (c.phase === 'warn') { u = red ? 1 : smooth((c.since - 0.3) / 0.25); o.rear = u; o.mv = 1 - u; o.ph = c.since * 26; o.rub = 1; o.nod = red ? 0 : Math.sin(t * 7) * 0.14; }   // up on its hind legs, rubbing its paws, looking about
      else if (c.phase === 'sneak' && !w) { o.low = 3.5; o.mv = 1; o.nod = 0.1; o.tail = red ? 0 : Math.sin(c.ph * 0.5) * 0.15; }                        // on tiptoe
      else if (c.phase === 'sneak') {                                                                                                                       // the wind-up: down, then up at the pot
        if (w < 0.45) { u = smooth(w / 0.45); o.low = 3.5 + 4.5 * u; o.rear = 0.2 * u; }
        else { u = (w - 0.45) / 0.55; hop = Math.sin(u * PI / 2) * jump; o.rear = 0.2 + 0.8 * smooth(u * 1.6); o.reach = smooth(u * 1.4); }
      } else {
        u = c.fall && !c.gone ? clamp(1 - t / 0.28, 0, 1) : 0; hop = jump * u * u; o.rear = u;                                                              // down from the leap, then off at a gallop
        if (c.shoo > 0 && !red) { u = 1 - c.shoo / 0.4; hop += Math.sin(PI * u) * 10; o.rear = Math.max(o.rear, 0.5 * Math.sin(PI * u)); }
        o.mv = 1; o.tail = -0.3; if (!red) hop += Math.abs(Math.sin(c.ph)) * 2.5;
      }
      ART.shadow(ctx, x, gy, 46 * s * (1 - Math.min(0.5, hop / 120)), env);
      ctx.save(); ctx.translate(x, gy - hop * s); ctx.scale(s * face, s);
      beast(ctx, K, c.kind, o, face, hv);
      if (c.loot > 0) coinAt(ctx, o.mx, o.my, 4.2);
      ctx.restore();
      c.sx = x; c.sy = gy - (hop + K.leg + 4 + o.rear * 12) * s; c.top = gy - (hop + K.leg + K.deep * 0.6 + 14 + o.rear * K.len) * s;
    }
    c.r = Math.max(34, 36 * s);
    if (c.shoo > 0.1 && !red) {                                                                                                                             // caught out: three quick marks over its head
      ctx.strokeStyle = lit(TB.coralDeep); ctx.lineWidth = 2.2 * s; ctx.lineCap = 'round'; ctx.beginPath();
      for (u = -1; u <= 1; u++) { ctx.moveTo(c.sx + u * 9 * s, c.top - 3 * s); ctx.lineTo(c.sx + u * 15 * s, c.top - (11 - Math.abs(u) * 3) * s); }
      ctx.stroke();
    }
  }

  /* ---- the little guard dog ------------------------------------------------------------------------------------- */
  var DOG_LANE = 0.38, DOG_DX = 112, DOG = { up: 0, chase: 0, sad: 0, pet: 0, bark: 0, dir: 1, sx: 0, sy: 0, top: 0, r: 0, on: false };
  SS.on('dog:miss', function () { DOG.sad = 3; });
  SS.on('dog:pet', function () { DOG.pet = 1.1; });
  function bedArt(q) {                                      // its mat: a flat round cushion
    PT.paint(q, PT.blobPts(0, -2, 23, 5.4, 31, 14, 0.04), ART.shade(TB.berry, 0.3), { seed: 31, rag: 1, amp: 0.4, tracks: 0.2 });
    PT.paint(q, PT.blobPts(-0.6, -3.6, 21.6, 4.4, 32, 14, 0.04), TB.berry, { seed: 32, rag: 1, amp: 0.4, under: PAPER, ue: 0.8, tracks: 0.25 });
    PT.tooth(q, 0.42);
  }
  function drawDog(ctx, view, env, st) {
    var D = DOG, K = KIND.dog, s = view.laneScale(DOG_LANE) * SIZE.dog, x = view.toX(W.STAND_X + DOG_DX), y = view.laneY(DOG_LANE), dt = env.dt || 0, red = env.reduced, t = env.t;
    var threat = SN.on && !SN.gone && (SN.phase === 'warn' || SN.phase === 'sneak'), o = pose0(BO), hv = 0, hop = 0, dx = 0, face = -1, u;
    D.chase = Math.max(0, D.chase - dt); D.sad = Math.max(0, D.sad - dt); D.pet = Math.max(0, D.pet - dt); D.bark = Math.max(0, D.bark - dt);
    D.up = red ? (threat || D.chase > 0 ? 1 : 0) : SS.damp(D.up, threat || D.chase > 0 ? 1 : 0, 12, dt);
    o.tail = red ? 0 : Math.sin(t * 5.5) * 0.35;
    if (threat) { face = SN.sx < x ? -1 : 1; o.tail = 0.5; if (!red) hop = Math.abs(Math.sin(t * 9)) * 1.6; }                 // on its feet, tail stiff, eyes on the thief
    if (D.chase > 0) { u = 1 - D.chase / 0.9; face = u < 0.55 ? D.dir : -D.dir; dx = Math.sin(PI * u) * 46 * s * D.dir; o.mv = 1; o.ph = t * 24; hv = 1; }   // a dash at it, and back to the mat
    else if (D.bark > 0) { hv = 1; if (!red) hop += Math.sin(PI * (D.bark / 0.25 % 1)) * 3.5; }
    else if (threat) hv = 0;                                                                                                          // watching, mouth shut
    else if (D.sad > 0) { hv = 2; o.nod = 0.32; o.tail = -0.6; }
    else if (D.pet > 0) { hv = 3; if (!red) { o.tail = Math.sin(t * 22) * 0.6; hop = Math.abs(Math.sin(t * 13)) * 2; } }
    else if (!red && (t + 3) % 11 < 2.4) hv = 3;                                                                                      // now and then it pants
    o.sit = 1 - D.up;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); kit(ctx, 'dogbed', -27, -11, 27, 6, bedArt); ctx.restore();
    ART.shadow(ctx, x + dx, y, 34 * s, env);
    ctx.save(); ctx.translate(x + dx, y - (hop + 3 * o.sit) * s); ctx.scale(s * face, s); beast(ctx, K, 'dog', o, face, hv); ctx.restore();
    D.on = true; D.sx = x + dx; D.sy = y - 22 * s; D.top = y - (lerp(K.leg + K.deep * 0.6 + 18, 46, o.sit) + hop) * s; D.r = Math.max(26, 26 * s);
    if (D.pet > 0) { u = 1 - D.pet / 1.1; ctx.globalAlpha = Math.sin(PI * u); heartPath(ctx, D.sx + 12 * s, D.top - (4 + 18 * u) * s, 5 * s); ctx.fillStyle = lit(TB.berry); ctx.fill(); ctx.globalAlpha = 1; }
  }

  /* ---- Sour Sam ---------------------------------------------------------------------------------------------------
     A stout boy with rust-red spikes, a lime shirt and a scowl, up on a box behind two crates with a plank on them, under a
     little lime awning on two posts. Lime is his colour: the lemon is ours. His name and his price hang under the awning, over
     the heads of your line and of everyone who walks by. Once he has joined you he stands behind
     your counter instead (actors-stand.js draws him there with the crew, from AK.SAM). */
  var SAM = { skin: '#f2cfae', hair: '#a9573c', style: 'spiky', wear: 'stripe', legs: 'shorts', shirt: TB.lime, shirt2: TB.leafDeep, pants: TB.plum, shoe: PAPER,
    eye: 1, glasses: null, freckles: true, blush: false, s: 0.84, head: 1.14, jaw: 4, build: 2, brow: true, apron: TB.kraft, pocket: TB.leafDeep };
  var SO = { kind: 'vendor' }, SAMS = { since: 9, mood: '', moodT: 9, price: null, str: '', priceT: 0 }, BOARD = TB.leafDeep, BOARD_D = ART.mix(TB.leafDeep, TB.ink, 0.55);
  SS.on('sam:arrive', function () { SAMS.since = 0; });
  SS.on('sam:price', function () { SAMS.priceT = 0.3; });
  function plank(q, pts, col, seed, dir) { return PT.paint(q, pts, col, { seed: seed, rag: 0, amp: 0.6, under: OCHRE, ue: 1, tracks: 0.45, dir: dir || 0 }); }
  var RAISE = 16, SAM_DX = 11;                              // the box he stands on · his outfit stands this far right of W.SAM_X, clear of the lamp post
  function samStandArt(q) {
    var i, y;
    PT.paint(q, [-25, -39, 26, -40, 27, 0, -26, 0], WO[2], { seed: 301, rag: 0, amp: 0.5, tracks: 0.3 });                                       // the dark inside the crate
    for (i = 0; i < 3; i++) { y = -38.4 + i * 13; plank(q, [-27, y, 28, y - 0.9 + i * 0.6, 28.4, y + 10, -27.4, y + 10.6], i === 1 ? ART.mix(WO[0], WO[1], 0.4) : WO[0], 302 + i, 0.02); }
    plank(q, [-29.6, -41, -23.6, -41.2, -23, 0, -29.8, 0], WO[1], 306, 1.57); plank(q, [23.6, -41.6, 29.6, -41, 30, 0, 24, 0], WO[1], 307, 1.57);   // its corner posts
    PT.cast(q, [-23, -41, 24, -42, 24, -35.6, -23, -34.6], 0.6, { mul: true, seed: 309, rag: 1.4 });                                             // the plank's shade on it
    plank(q, [-37, -45.4, 38, -47.6, 38.4, -42.6, -36.6, -40.4], ART.tint(WO[0], 0.2), 308, -0.03);                                              // the plank: too long, not level
    PT.paint(q, [-19, -31, 19.6, -33.4, 21, -11.4, -18, -8.8], TB.kraft, { seed: 310, rag: 0, amp: 0.7, under: PAPER, ue: 1, tracks: 0.2, dir: -0.06 });   // cardboard, nailed on askew
    q.save(); q.rotate(-0.06);
    PT.dry(q, [-13, -18, 0, -19.6, 15, -18.4], 9, TB.lime, { seed: 311, den: 'dry' });
    PT.text(q, 'SOUR!', 2, -14.6, { size: 10.5, fill: TB.ink, block: TB.leafDeep, seed: 7, align: 'center' });
    q.restore();
    q.fillStyle = TB.pencil; q.beginPath(); q.arc(-15.6, -28.6, 0.9, 0, TAU); q.arc(17.6, -30.4, 0.9, 0, TAU); q.fill();                        // two nails
    q.globalAlpha = 0.62; PT.paint(q, [9, -68.6, 22, -69, 23.4, -47.4, 7.6, -46.8], ART.tint(TB.sky, 0.55), { seed: 312, rag: 0, amp: 0.3, tracks: 0, soft: true }); q.globalAlpha = 1;   // his jug
    PT.paint(q, [9.6, -61, 22.4, -61.4, 22.6, -48.6, 8.6, -48.2], TB.lime, { seed: 313, rag: 0, amp: 0.3, tracks: 0, turn: 0.3, soft: true });
    q.fillStyle = PAPER; rr(q, 11, -65, 1.5, 12, 0.7); q.fill();
    PT.paint(q, [-5.6, -58.6, 3.6, -58.8, 2.4, -46.4, -4.4, -46.2], PAPER, { seed: 314, rag: 0, amp: 0.3, tracks: 0, turn: 0.3 });               // a cup
    blob(q, -15, -50.4, 5.6, 5, 41, TB.lime, 0.45); blob(q, -24.6, -49.4, 5, 4.6, 42, ART.mix(TB.lime, TB.leaf, 0.4), 0.45);                    // two limes
    q.fillStyle = PAPER; q.beginPath(); q.ellipse(-17, -52.6, 1.3, 0.8, -0.5, 0, TAU); q.fill();
    PT.tooth(q, 0.42);
  }
  function baseArt(q) {                                     // a second crate under the first, so he and his counter stand a head higher
    PT.paint(q, [-25, -RAISE - 2, 26, -RAISE - 2, 27, 0, -26, 0], WO[2], { seed: 315, rag: 0, amp: 0.5, tracks: 0.3 });
    plank(q, [-27, -RAISE + 3, 28, -RAISE + 2.4, 28.4, -2.4, -27.4, -2], ART.mix(WO[0], WO[1], 0.4), 316, 0.02);
    plank(q, [-29.4, -RAISE - 2, -23.4, -RAISE - 2, -23, 0, -29.8, 0], WO[1], 317, 1.57); plank(q, [23.8, -RAISE - 2, 29.8, -RAISE - 2, 30, 0, 24, 0], WO[1], 318, 1.57);
    PT.tooth(q, 0.42);
  }
  function stallArt(q) {                                    // two posts, a lime awning, and under it his name on cardboard and the price board (the price is lettered live)
    var i, a, b, w;
    plank(q, [-40, -180, -36.2, -180, -35.4, 0, -39.4, 0], WO[1], 320, 1.57); plank(q, [39.6, -181, 43.4, -181, 44.2, 0, 40.4, 0], WO[1], 319, 1.57);
    for (i = 0; i < 6; i++) {                               // the cloth: six tongues, lime and bare paper, the far ones turned from the sun
      a = i / 6; b = (i + 1) / 6;
      w = PT.paint(q, [lerp(-41, 45, a), -189 + (i === 2 ? 0.8 : 0), lerp(-41, 45, b), -189.4, lerp(-48, 53, b), -168 - i * 0.3, lerp(-48, 53, (a + b) / 2), -161.6 - (i % 3) * 0.7, lerp(-48, 53, a), -167.6 - i * 0.3],
        i % 2 ? PAPER : TB.lime, { seed: 330 + i, rag: 1, amp: 0.6, tracks: 0 });
      if (i > 3) PT.cast(q, w, i > 4 ? 0.55 : 0.3, { mul: true, seed: 336 + i, rag: 1 });
    }
    PT.dry(q, [-30, -166, -30.4, -157], 1, TB.pencil, { seed: 341, den: 'full' }); PT.dry(q, [-8, -166, -7.6, -158], 1, TB.pencil, { seed: 342, den: 'full' });   // strings
    PT.dry(q, [16, -166, 16.4, -159], 1, TB.pencil, { seed: 343, den: 'full' }); PT.dry(q, [42, -166, 41.6, -160], 1, TB.pencil, { seed: 344, den: 'full' });
    PT.paint(q, [-41, -158, 0, -159.6, 1.4, -136.4, -40, -134.4], TB.kraft, { seed: 345, rag: 0, amp: 0.7, under: PAPER, ue: 1, tracks: 0.2, dir: -0.04 });
    q.save(); q.rotate(-0.04);
    PT.dry(q, [-28, -146, -14, -147.4, 2, -146.4], 9, TB.lime, { seed: 346, den: 'dry' });
    PT.text(q, "SAM'S", -13.4, -142.6, { size: 11, fill: TB.ink, block: TB.leafDeep, seed: 7, align: 'center' });
    q.restore();
    PT.paint(q, [6, -160, 49, -162.4, 50.4, -134, 7, -131.6], BOARD, { seed: 322, rag: 0, amp: 0.7, under: TB.leaf, ue: 1.4, tracks: 0.3, dir: -0.06 });
    PT.dry(q, [12, -136.6, 28, -137.6, 45, -138.4], 1.2, BOARD_D, { seed: 323, den: 'dry', a: 0.6 });
    PT.tooth(q, 0.42);
  }
  function saleArt(q) {                                     // his flash sale: a coral burst stuck on the board
    var p = [], i, a, r;
    for (i = 0; i < 20; i++) { a = i * TAU / 20; r = i % 2 ? 11.4 : 15.6; p.push(Math.cos(a) * r, Math.sin(a) * r); }
    PT.paint(q, p, TB.coralDeep, { seed: 330, rag: 0, amp: 0.5, under: TB.coral, ue: 1.2, tracks: 0.2 });
    PT.text(q, 'SALE', 0.2, 3, { size: 6.4, fill: PAPER, block: 0, seed: 9, align: 'center' });
    PT.tooth(q, 0.42);
  }
  /* what he holds over his head for a stunt, its stick's foot at (0, 0): a foam lime with a face (mascot), a placard (sign) */
  function limeArt(q) {
    plank(q, [-1.4, -24, 1.4, -24, 1.6, 6, -1.6, 6], WO[1], 340, 1.57);
    cut(q, [1, -48, 9, -56, 6, -46.6], TB.leafDeep, 0, true);
    PT.paint(q, PT.blobPts(0, -34, 16, 13.6, 44, 14, 0.04), TB.lime, { seed: 341, rag: 0, amp: 0.3, tracks: 0, turn: 0.4, shade: TB.leafDeep, soft: true });
    blob(q, -4.6, -36, 1.7, 2.8, 6, TB.ink); blob(q, 4.4, -36, 1.7, 2.8, 7, TB.ink);
    PT.limb(q, [-4, -28, 0, -30.4, 4.6, -28], 1.5, TB.ink, true);                                                                    // as sour as he is
    q.fillStyle = PAPER; q.beginPath(); q.ellipse(-8.4, -40.6, 2.6, 1.4, -0.6, 0, TAU); q.fill();
    PT.tooth(q, 0.42);
  }
  function placArt(q) {
    plank(q, [-1.4, -24, 1.4, -24, 1.6, 6, -1.6, 6], WO[1], 350, 1.57);
    PT.paint(q, [-25, -52, 25.6, -54, 27, -24, -24, -22], TB.kraft, { seed: 351, rag: 0, amp: 0.7, under: PAPER, ue: 1, tracks: 0.2, dir: -0.04 });
    PT.dry(q, [-17, -30, 0, -31.4, 18, -30.4], 9, TB.lime, { seed: 352, den: 'dry' });
    PT.text(q, 'OVER', 0.6, -39.6, { size: 8.6, fill: TB.ink, block: 0, seed: 11, align: 'center' });
    PT.text(q, 'HERE!', 0.6, -26.6, { size: 9.4, fill: TB.ink, block: TB.leafDeep, seed: 12, align: 'center' });
    PT.tooth(q, 0.42);
  }
  /** his pose this frame -> what he holds overhead ('' | 'lime' | 'plac') */
  function samPose(o, I, env) {
    var t = env.t, red = env.reduced, H = W.CHAR_H * SAM.s, mood = I.mood, trick = I.trick ? I.trick.id : '', u, prop = '';
    o.kind = 'vendor'; o.phase = null; o.breath = red ? 0 : t * 2.2; o.mood = 0; o.expr = 'angry'; o.lean = 0; o.nod = 0; o.tilt = red ? 0 : Math.sin(t * 0.9) * 0.03; o.hop = 0; o.sway = 0;
    o.nx = 0.085 * H; o.ny = 0.21 * H; o.nw = 1; o.fx = -0.03 * H; o.fy = 0.235 * H; o.fw = 1;                 // sour: arms crossed
    o.nhead = false; o.hold = null; o.drink = null; o.blink = !red && (t + 1.3) % 3.7 < 0.12;
    if (mood === 'smug') { o.expr = 'smirk'; o.lean = -0.07; o.nod = -2; }
    else if (mood === 'sulking') { o.expr = 'sulk'; o.lean = 0.07; o.nod = 3; o.nw = o.fw = 0; }
    else if (mood === 'happy') { o.expr = 'smile'; o.nw = o.fw = 0; }
    else if (mood === 'shocked') {                                                                            // a start: both hands up
      o.expr = 'shock'; o.nx = 0.13 * H; o.ny = -0.26 * H; o.fx = -0.05 * H; o.fy = -0.28 * H;
      if (!red && SAMS.moodT < 0.35) o.hop = Math.sin(PI * SAMS.moodT / 0.35) * 8;
    }
    if (trick === 'jingle') { o.expr = 'puff'; o.nhead = true; o.nx = 0.115 * H; o.ny = 0.05 * H; o.nw = 1; o.fw = 0; o.sway = red ? 0 : Math.sin(t * 5) * 1.6; }   // his kazoo
    else if (trick === 'mascot' || trick === 'sign') {
      prop = trick === 'sign' ? 'plac' : 'lime'; o.expr = 'smirk'; o.nx = 0.07 * H; o.ny = -0.2 * H; o.fx = 0.01 * H; o.fy = -0.24 * H; o.nw = o.fw = 1;
      if (!red && trick === 'mascot') o.hop = Math.abs(Math.sin(t * 6)) * 5;
    } else if (trick === 'sale') { o.expr = 'smirk'; o.fx = -0.2 * H; o.fy = -0.3 * H; o.fw = 1; o.nw = 0; }   // he points up at his price
    else if (I.serving && mood !== 'shocked') { u = smooth(I.serving.p * 3); o.nx = lerp(o.nx, 0.2 * H, u); o.ny = lerp(o.ny, 0.15 * H, u); o.nw = 1; o.hold = 'cup'; o.drink = TB.lime; }   // pouring one out
    return prop;
  }
  /** the price on his board and the sale tag (inside his scaled space) */
  function samBoard(ctx, I, env) {
    var red = env.reduced, z = SAMS.str.length > 5 ? 8.4 : 10.6, u = red || !SAMS.priceT ? 0 : Math.sin(PI * SAMS.priceT / 0.3);
    ctx.save(); ctx.translate(28.4, -147.4); ctx.rotate(-0.056); if (u) ctx.scale(1 + 0.2 * u, 1 + 0.2 * u);
    PT.glyphs(ctx, SAMS.str, 0, z * 0.5, z, { fill: lit(PAPER), block: lit(BOARD_D), align: 'center', z: AK.SZ }); ctx.restore();
    if (I.sale || (I.trick && I.trick.id === 'sale')) { ctx.save(); ctx.translate(50, -163); ctx.rotate(red ? 0.2 : 0.2 + Math.sin(env.t * 6) * 0.14); kit(ctx, 'samsale', -18, -18, 18, 18, saleArt); ctx.restore(); }
  }
  /** his name and price once more, over the line and everyone's bubbles (like Dex's hanging sign): the same pixels, so only what hid them goes */
  function samSignTop(ctx, env) {
    var I = SS.Sim && SS.Sim.samInfo ? SS.Sim.samInfo() : null;
    if (!SAMS.on || !I || !I.present) return;
    ctx.save(); ctx.translate(SAMS.x, SAMS.y); ctx.scale(SAMS.k, SAMS.k);
    ctx.save(); ctx.beginPath(); ctx.rect(-42, -163, 93.4, 33); ctx.clip(); kit(ctx, 'samstall', -52, -193, 57, 3, stallArt); ctx.restore();
    samBoard(ctx, I, env);
    ctx.restore();
  }
  function drawSam(ctx, view, env) {
    var I = SS.Sim && SS.Sim.samInfo ? SS.Sim.samInfo() : null;
    if (!I || !I.present) return;
    var s = view.laneScale(W.SAM_LANE), x = Math.max(view.toX(W.SAM_X) + SAM_DX * s, 52 * s + 4), y = view.laneY(W.SAM_LANE);   // never off the left edge
    var dt = env.dt || 0, red = env.reduced, t = env.t, k = 1, o = SO, z, u, prop, i;
    SAMS.since += dt; SAMS.moodT += dt; SAMS.priceT = Math.max(0, SAMS.priceT - dt);
    if (SAMS.mood !== I.mood) { SAMS.mood = I.mood; SAMS.moodT = 0; }
    if (SAMS.price !== I.price || !SAMS.str) { SAMS.price = I.price; SAMS.str = SS.fmtMoney(I.price).replace(/[^0-9$.,\-]/g, ''); }
    if (!red && SAMS.since < 0.5) { u = SAMS.since / 0.5; k = smooth(u) * (1 + 0.2 * Math.sin(PI * u)); }      // his first morning: the whole outfit pops up
    if (k < 0.02) return;
    SAMS.on = true; SAMS.x = x; SAMS.y = y; SAMS.k = s * k;
    ART.shadow(ctx, x + 2 * s, y + s, 104 * s, env);
    ctx.save(); ctx.translate(x, y); ctx.scale(s * k, s * k);
    kit(ctx, 'samstall', -52, -193, 57, 3, stallArt);
    samBoard(ctx, I, env);
    prop = samPose(o, I, env);
    ctx.save(); ctx.translate(-6, -RAISE);
    person(ctx, SAM, o);
    if (prop) {
      ctx.save(); ctx.translate((LAST.nx + LAST.fx) / 2, Math.min(LAST.ny, LAST.fy) + 2); ctx.rotate(red ? 0 : Math.sin(t * (prop === 'lime' ? 7 : 3.4)) * (prop === 'lime' ? 0.22 : 0.08));
      if (prop === 'lime') kit(ctx, 'samlime', -19, -58, 19, 8, limeArt); else kit(ctx, 'samplac', -28, -57, 30, 8, placArt);
      ctx.restore();
    }
    if (I.trick && I.trick.id === 'jingle') {                                                                   // the kazoo, and what comes out of it
      leg(ctx, LAST.hx + LAST.r * 0.7, LAST.hy + LAST.r * 0.42, LAST.hx + LAST.r * 0.7 + 12, LAST.hy + LAST.r * 0.5, 3.8, lit(TB.grape), 0);
      for (i = 0; i < 3 && !red; i++) { u = (t * 0.7 + i / 3) % 1; ctx.globalAlpha = Math.sin(PI * u); noteGlyph(ctx, LAST.hx + 24 + i * 9 + Math.sin(u * 6 + i) * 4, LAST.hy - 6 - u * 36, 0.9); }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    kit(ctx, 'sambase', -32, -RAISE - 4, 32, 3, baseArt);
    ctx.translate(0, -RAISE); kit(ctx, 'samstand', -41, -73, 42, 4, samStandArt);
    ctx.restore();
  }

  /* ---- the three passes, the marks, the tap test ------------------------------------------------------------------ */
  function marks(ctx, view, env, st) {
    var d = st.dog, s, w, px, u, sS, bx, by;
    if (SN.on && !SN.gone && SN.phase !== 'run') {                                                              // tap it: a paper tag with a coral !
      s = Math.max(0.8, view.laneScale(SN_LANE)); u = env.reduced ? 0 : Math.abs(Math.sin(env.t * 7)) * 4 * s;
      tag(ctx, SN.sx, SN.top - 14 * s - u, 20 * s, 24 * s);
      PT.glyphs(ctx, '!', SN.sx, SN.top - 7 * s - u, 15 * s, { fill: TB.coralDeep, align: 'center', z: view.dpr || 1 });
    }
    if (RET.t < 0.45) {                                                                                         // the coin, back into the pot
      u = RET.t / 0.45; sS = view.laneScale(W.STAND_LANE); bx = view.toX(W.STAND_X) + LAY.tip * sS; by = view.laneY(W.STAND_LANE) - 100 * sS;
      coinAt(ctx, lerp(RET.x, bx, u), lerp(RET.y, by, u) - Math.sin(PI * u) * 46 * sS, 5 * sS);
    }
    if (d && DOG.on && d.name) {                                                                                // its name, as the regulars wear theirs
      s = view.laneScale(DOG_LANE); px = Math.max(10, Math.round(11 * s));
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; fitText(ctx, d.name, '700 ', FIG, px, 120);
      w = ctx.measureText(d.name).width + px * 1.2;
      tag(ctx, DOG.sx, DOG.top - px * 0.9, w, px * 1.6);
      ctx.fillStyle = TB.ink; ctx.fillText(d.name, DOG.sx, DOG.top - px * 0.9 + 0.5);
    }
  }
  function drawNpcs(ctx, view, env, pass) {
    var st = SS.state, z0 = AK.SZ, live = !!st && st.phase !== 'title';
    if (!live || !view || !view.toX) { SN.on = DOG.on = false; return; }
    AK.SZ = zOf(view.laneScale(0.4) * 1.2 * (view.dpr || 1)); AK.light(env, view.dpr || 1);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (pass === 0) { snStep(view, env); snDone = false; AK.snDue = SN.on && SN.kind !== 'gull'; SAMS.on = false; drawSam(ctx, view, env); }
    else if (pass === 1) { DOG.on = false; if (st.dog) drawDog(ctx, view, env, st); }
    else { samSignTop(ctx, env); if (SN.on && !snDone) drawSnatcher(ctx, view, env); AK.snDue = false; marks(ctx, view, env, st); }   // a gull flies over everyone; the ! over a Snatcher is never lost in the line
    AK.SZ = z0;
  }
  /** what: 0 the Snatcher (before anything else: it may be right at the pot), 1 the dog (after the tips) */
  function hitNpc(sx, sy, what) {
    var dx, dy;
    if (!what) { dx = sx - SN.sx; dy = sy - SN.sy; return SN.on && !SN.gone && SN.phase !== 'run' && dx * dx + dy * dy <= SN.r * SN.r ? { type: 'snatcher', id: SN.id } : null; }
    dx = sx - DOG.sx; dy = sy - DOG.sy; return DOG.on && dx * dx + dy * dy <= DOG.r * DOG.r ? { type: 'dog' } : null;
  }
  var snDone = false;
  /** actors-people.js: the Snatcher's turn in the depth order has come (once a frame) */
  AK.snDraw = function (ctx, view, env) {
    var z0 = AK.SZ;
    AK.snDue = false; snDone = true;
    AK.SZ = zOf(view.laneScale(0.4) * 1.2 * (view.dpr || 1)); AK.light(env, view.dpr || 1); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    drawSnatcher(ctx, view, env);
    AK.SZ = z0;
  };
  AK.SN_LANE = SN_LANE; AK.snDue = false; AK.SAM = SAM;
  AK.drawNpcs = drawNpcs; AK.hitNpc = hitNpc;
})();
