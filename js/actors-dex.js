/* Squeeze Street — actors-dex.js: Dex the Dealer: his colours and show state, his own rig, the bottles, the trunk, and the arrive / leave show.
 * One of the actors files (index.html loads them in this order: actors-kit, actors-people, actors-stand, actors-decor,
 * actors-dex, actors-show, actors-npc, actors). They share one object, SS.ActorKit, called AK in every file: how is at the top of actors.js.
 * Painted in the stand's hand (art bible 2, "Gouache in Lemon Light"): whatever holds still (his blazer, his head, the trunk, the awning,
 * both signs, each bottle) is painted once into its own canvas through the kit's sprite cache and toned by the people's light bucket;
 * only what moves (limbs, hands, shoes, bulbs, the pole) is drawn each frame, in colours under the same light. No line round anything. */
(function () {
  'use strict';
  var SS = window.SS, AK = SS.ActorKit;
  // borrowed from actors-kit.js
  var W = AK.W, DATA = AK.DATA, TAU = AK.TAU, ART = AK.ART, rr = AK.rr, IK = AK.IK, bend = AK.bend, twinkle = AK.twinkle, kit = AK.kit;
  var PT = AK.P, TB = AK.PAL, PAPER = AK.PAPER, tube = AK.tube, lit = AK.lit;   // the painter's kit, the tubes, and a colour under this frame's light
  var SI = ART.tones('sienna'), WO = ART.tones('wood'), ST = ART.tones('stone'), OCHRE = ART.pig.ochre.c;
  // Dex the Dealer: grape and gold. Lemon is the stand's, so his awning is grape and cream and his trim is the gold tube
  var DEX = { skin: '#cf9c72', hair: '#2f2d4a', blazer: TB.grape, lapel: TB.royal, pants: '#3d3a63', gold: TB.gold, shirt: PAPER, shoe: PAPER,
    leather: ART.mix(SI[0], SI[1], 0.55), strap: ART.mix(SI[1], SI[2], 0.45), velvet: ART.mix(TB.royal, TB.indigo, 0.45), board: ART.mix(TB.royal, TB.indigo, 0.3),
    tyre: ART.mix(TB.umber, TB.indigo, 0.5), cream: ART.mix(PAPER, TB.goldPale, 0.5), metal: ART.mix(ST[0], ST[1], 0.5) };
  var EMPTY = [], dex = { on: false, offers: EMPTY, cols: [], sold: false, lim: false, edge: 1e9, hudL: 1e9, hudB: -1e9, at: -1e9 };
  var spot = { x: 0, y: 0, s: 1, off: 64, tx: 0, lift: 0, dx: 0, edge: 1e9 };
  AK.dealT = 0; AK.lookT = 0; AK.lookCD = 0; AK.limT = 0; var glowT = {};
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
  SS.on('dealer:buy', function () { AK.dealT = 1.5; AK.lookT = 0; dex.at = -1e9; });
  SS.on('boost:on', function (p) { if (p && p.id) glowT[p.id] = 1.6; dex.at = -1e9; });
  SS.on('phase', function () { dex.at = -1e9; show.since = 0; show.hold = false; });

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
      dex.cols.push(tube(o.color || (f && f.color) || TB.gold));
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
  /* ---- his still parts: sprites from the kit's cache ----------------------------------------------------------------
     DZ = the pixel density Dex is drawn at this frame (the stand's steps). part() is kit(), but when the light bucket or the
     density moves only one of his parts is painted again a frame: the others keep their old picture until their turn. */
  var DZ = 2, HELD = {}, tick = 0, bakedAt = -1, FACE = 1, BACK = false, RIMK = [1, 1, 0.5, 0];
  function zOf(px) { return px <= 1 ? 1 : px <= 1.5 ? 1.5 : px <= 2 ? 2 : px <= 2.6 ? 2.6 : px <= 3.4 ? 3.4 : 4.4; }
  function part(ctx, key, x0, y0, x1, y1, paint, a, b) {
    var id = AK.SZ + AK.LQ, h = HELD[key];
    if (h && h.e && h.id !== id && bakedAt === tick) { ctx.drawImage(h.e.cv, h.e.x, h.e.y, h.e.w, h.e.h); return h.e; }
    if (!h || h.id !== id) { bakedAt = tick; h = HELD[key] = { id: id, e: null }; }
    return (h.e = kit(ctx, key, x0, y0, x1, y1, paint, a, b));
  }
  /** a plain cut fill, as the people are painted: no wobble, no tile; soft rounds the corners */
  function cut(q, pts, col, turn, hard) { return PT.paint(q, pts, col, { ragPx: 0, amp: 0, tracks: 0, soft: !hard, turn: turn || 0 }); }
  /** the light on a finished part of Dex himself: the sun-side rim by the hour (none at night, gold at golden hour), tracks on cloth and hair */
  function lightIt(q, o) {
    var L = PT.light(SS.env), k = RIMK[L.q], i;
    o.rim *= k; for (i = 0; i < o.mat.length; i++) if (o.mat[i].rim) o.mat[i].rim *= k;
    if (L.q === 1) o.rimHex = PT.anchor.rimGold;
    PT.lightSprite(q.canvas, o);
  }
  /** a baked part of Dex himself at (x, y): painted once for each way he faces, so the sun stays on the left when he turns */
  function fig(ctx, key, x, y, sy, x0, y0, x1, y1, paint) {
    var f = FACE < 0;
    ctx.save(); ctx.translate(x, y); ctx.scale(f ? -1 : 1, sy);
    part(ctx, key + (f ? 'L' : 'R'), x0, y0, x1, y1, paint, f);
    ctx.restore();
  }
  /* His blazer, from the hem (y = 0) up to the shoulders: an inverted triangle with a flared hem, cream shirt, two lapels of deeper
     grape, the gold chain and its medallion, a pocket square, two buttons. */
  function torsoArt(q, flip) {
    var sh, g1, sq;
    if (flip) q.scale(-1, 1);
    cut(q, [-23, -50.5, -22.6, -45.5, -20, -32, -11, -13, -18.6, -2, -17, 4, 2, 3.4, 19, 4, 20.2, -2, 12, -13, 22, -32, 24.6, -45.5, 23.6, -51.5, 8, -53.4, -8, -53.2], DEX.blazer);
    sh = cut(q, [-3.2, -51.6, 15.2, -51.4, 6.6, -22.6], DEX.shirt, 0, true);
    cut(q, [-7.4, -51, -1, -51.8, 6.6, -22.4, 2.4, -17.2, -10.8, -37.4], DEX.lapel, 0, true);                         // two wide lapels of deeper grape
    cut(q, [13, -51.6, 19.8, -49.2, 19.8, -35.6, 10.6, -17.2, 6.6, -22.4], DEX.lapel, 0, true);
    PT.limb(q, [6.6, -21, 7.8, -9, 9, 2.4], 1.3, DEX.lapel, true);                                                    // where the blazer closes
    PT.limb(q, [-0.4, -48, 6.2, -39.2, 13, -47.8], 1.9, DEX.gold, true);                                              // his chain, hanging in a curve, and its medallion
    g1 = cut(q, PT.blobPts(6.3, -37.6, 3.5, 3.3, 3, 9, 0.04), DEX.gold, 0.3);
    sq = cut(q, [-16, -32.8, -13.2, -40.6, -10, -37.4, -7.4, -33], TB.goldPale, 0, true);                           // the pocket square
    PT.limb(q, [-16.8, -32.6, -11.6, -33, -6.4, -32.8], 1.8, DEX.lapel, true);
    cut(q, PT.blobPts(10.6, -12.6, 2, 1.9, 4, 7, 0.04), DEX.gold); cut(q, PT.blobPts(11.6, -5.2, 2, 1.9, 5, 7, 0.04), DEX.gold);
    lightIt(q, { rim: 0.3, tex: 0.09, shade: 0.2, fade: [0.08, 0.8], mat: [{ pts: sh, rim: 0.5, tex: 0, shade: 0.1 }, { pts: g1, soft: true, rim: 0, tex: 0, shade: 0 }, { pts: sq, rim: 0.3, tex: 0, shade: 0 }] });
  }
  /* His head, about its middle (r = 17.4): a long jaw with the chin set forward, the pompadour wedge that is his hat, round tinted
     shades with the brows acting above them, and the grin pushed to the front of his face with its one gold tooth. */
  function headArt(q, flip) {
    var r = 17.4, hair, face, l1, l2, i;
    function F(a) { for (i = 0; i < a.length; i++) a[i] *= r; return a; }
    if (flip) q.scale(-1, 1);
    PT.limb(q, [-1.2, 0.7 * r, -0.8, 1 * r, 0, 1.24 * r], 9.6, PT.shaded(DEX.skin, 0.6), true);                       // the neck, in shade
    face = cut(q, F([-0.94, -0.3, -0.72, -0.9, 0, -1.08, 0.76, -0.94, 1.03, -0.36, 1, -0.04, 1.3, 0.2, 1.02, 0.36, 1.08, 0.84, 0.56, 1.3, -0.14, 1.16, -0.8, 0.66]), DEX.skin, 0.12);
    hair = cut(q, F([-0.3, 0.62, -0.74, 0.6, -1.1, 0.02, -1.2, -0.66, -0.76, -1.42, 0.1, -1.72, 1.02, -1.8, 1.68, -1.42, 1.56, -0.9, 1.04, -0.68, 0.46, -0.76, -0.02, -0.56, -0.16, -0.16]), DEX.hair);
    PT.limb(q, F([-0.66, -1.04, 0.12, -1.4, 1.04, -1.34]), 1.5, ART.mix(DEX.hair, TB.grape, 0.45), true);            // the comb's one track through the wedge
    cut(q, PT.blobPts(-0.5 * r, 0.16 * r, 0.2 * r, 0.27 * r, 3, 9, 0.04), PT.shaded(DEX.skin, 0.3));                   // the ear, over his sideburn
    PT.limb(q, F([0.06, -0.14, -0.2, -0.1, -0.46, -0.02]), 1.3, DEX.gold, true);                                      // the shades' gold arm and bridge
    PT.limb(q, F([0.58, -0.15, 0.65, -0.2, 0.71, -0.14]), 1.3, DEX.gold, true);
    l1 = cut(q, PT.blobPts(0.34 * r, -0.08 * r, 0.27 * r, 0.27 * r, 5, 10, 0.03), TB.indigo);
    l2 = cut(q, PT.blobPts(0.84 * r, -0.07 * r, 0.18 * r, 0.25 * r, 6, 9, 0.03), TB.indigo);
    cut(q, PT.blobPts(0.24 * r, -0.19 * r, 0.1 * r, 0.06 * r, 7, 6, 0.1), ART.tint(TB.grape, 0.45));                 // one touch of the sky in the near lens
    PT.limb(q, F([0.06, -0.47, 0.36, -0.6, 0.62, -0.46]), 0.1 * r, DEX.hair, true);                                   // brows: one cocked
    PT.limb(q, F([0.72, -0.5, 0.88, -0.56, 1.02, -0.44]), 0.09 * r, DEX.hair, true);
    cut(q, F([0.12, 0.36, 0.52, 0.46, 1, 0.24, 0.94, 0.58, 0.62, 0.84, 0.28, 0.72]), PAPER, 0, true);                // the grin
    cut(q, F([0.5, 0.46, 0.67, 0.42, 0.68, 0.62, 0.52, 0.64]), DEX.gold, 0, true);
    PT.limb(q, F([0.32, 0.78, 0.62, 0.9, 0.9, 0.66]), 0.05 * r, ART.mix(DEX.skin, TB.coralDeep, 0.45), true);
    q.globalAlpha = 0.26; cut(q, PT.blobPts(0.16 * r, 0.52 * r, 0.2 * r, 0.12 * r, 4, 7, 0.3), TB.coral); q.globalAlpha = 1;
    lightIt(q, { rim: 0.35, tex: 0, shade: 0.2, fade: 0, mat: [{ pts: hair, soft: true, rim: 0, tex: 0.1 }, { pts: l1, soft: true, rim: 0, tex: 0, shade: 0 }, { pts: l2, soft: true, rim: 0, tex: 0, shade: 0 }] });
  }
  /** a live limb: a soft bend through its joint, in two strokes of paint, the deeper one down and to the screen's right whichever
      way he faces (never a ring); far = one stroke, for the limb on his far side */
  function seg(ctx, x0, y0, jx, jy, x1, y1, w, col, far) {
    var cx = 2 * jx - (x0 + x1) / 2, cy = 2 * jy - (y0 + y1) / 2, e = far ? 0 : Math.max(0.5, w * 0.13), ex = e * FACE;
    ctx.lineCap = 'round'; ctx.lineWidth = w;
    if (e) { ctx.beginPath(); ctx.moveTo(x0 + ex, y0 + e); ctx.quadraticCurveTo(cx + ex, cy + e, x1 + ex, y1 + e); ctx.strokeStyle = lit(ART.rim(col)); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.strokeStyle = lit(col); ctx.stroke();
  }
  /** a two-tone bean shoe on its sole */
  function shoe(ctx, x, dy) {
    dy = dy || 0;
    ctx.fillStyle = lit(TB.umber); ctx.beginPath(); ctx.moveTo(x - 6.4, dy - 2.6); ctx.lineTo(x + 12.6, dy - 2.6); ctx.quadraticCurveTo(x + 13.4, dy + 0.4, x + 11.8, dy + 0.6); ctx.lineTo(x - 5.6, dy + 0.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = lit(DEX.shoe); ctx.beginPath(); ctx.moveTo(x - 6.2, dy - 1.6); ctx.quadraticCurveTo(x - 6.8, dy - 8.6, x - 1, dy - 8.4); ctx.quadraticCurveTo(x + 5.4, dy - 8.2, x + 9.6, dy - 5.4);
    ctx.quadraticCurveTo(x + 13.6, dy - 3.6, x + 12.4, dy - 1.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = lit(DEX.lapel); ctx.beginPath(); ctx.moveTo(x + 6.6, dy - 1.5); ctx.quadraticCurveTo(x + 6.4, dy - 6, x + 9.6, dy - 5.4); ctx.quadraticCurveTo(x + 13.6, dy - 3.6, x + 12.4, dy - 1.4); ctx.closePath(); ctx.fill();   // the toe cap
  }
  function dexLeg(ctx, x1, y1, x2, y2, far) {              // trouser leg with a knee, the far one in shade
    bend(x1, y1, x2, y2, 23.2, 23.2, 1); seg(ctx, x1, y1, IK.x, IK.y, x2, y2, 10, far ? ART.shade(DEX.pants, 0.3) : DEX.pants, far);
  }
  function finger(ctx, x0, y0, x1, y1, w) { ctx.lineCap = 'round'; ctx.lineWidth = w; ctx.strokeStyle = lit(DEX.skin); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  /** one arm: a blazer sleeve bent through the elbow, a shirt cuff and a mitten hand. hand: 0 fist, 1 open palm, 2 thumb up, 3 finger gun, 4 beckoning finger */
  function arm(ctx, sx, sy, ex, ey, hx, hy, hand, fa) {
    var ux = hx - (2 * ex - (sx + hx) / 2), uy = hy - (2 * ey - (sy + hy) / 2), d = Math.sqrt(ux * ux + uy * uy) || 1, a, rx, ry, px, py, n;
    ux /= d; uy /= d; a = Math.atan2(uy, ux);
    seg(ctx, sx, sy, ex, ey, hx, hy, 8.6, BACK ? ART.shade(DEX.blazer, 0.22) : DEX.blazer, BACK);
    ctx.lineCap = 'butt'; ctx.lineWidth = 9.2; ctx.strokeStyle = lit(DEX.shirt); ctx.beginPath(); ctx.moveTo(hx - ux * 5.4, hy - uy * 5.4); ctx.lineTo(hx - ux * 2.2, hy - uy * 2.2); ctx.stroke();
    if (hand === 2) finger(ctx, hx + 1, hy - 3, hx + 1, hy - 11, 3.4);
    else if (hand === 3) { finger(ctx, hx + 2, hy - 1, hx + 11, hy - 2, 3.4); finger(ctx, hx, hy - 3, hx + 1, hy - 9, 3); }
    else if (hand === 4) finger(ctx, hx, hy - 2, hx + Math.cos(fa) * 8, hy - 2 + Math.sin(fa) * 8, 3.2);
    rx = hand === 1 ? 6.6 : 5.3; ry = hand === 1 ? 4.5 : 4.9; px = hx + (hand === 1 ? ux * 1.4 : 0); py = hy + (hand === 1 ? uy * 1.4 : 0);
    ctx.fillStyle = lit(ART.rim(DEX.skin)); ctx.beginPath(); ctx.ellipse(px + 0.8 * FACE, py + 0.8, rx, ry, a, 0, TAU); ctx.fill();
    ctx.fillStyle = lit(DEX.skin); ctx.beginPath(); ctx.ellipse(px, py, rx, ry, a, 0, TAU);
    ctx.fill();
    if (hand === 1) { n = ux < 0 ? -1 : 1; ctx.beginPath(); ctx.ellipse(px + n * uy * 3.8 - ux * 1.4, py - n * ux * 3.8 - uy * 1.4, 2.7, 1.9, a - n * 0.7, 0, TAU); ctx.fill(); }   // the thumb, on the upper side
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
    ctx.lineJoin = 'round';
    if (walk) {                                            // a stride: the feet swing about the hips, the lifted one clears the ground and its knee bends
      f1 = 2.5 - sw * 13; f2 = 2.5 + sw * 13; a = Math.max(0, -Math.cos(wk)) * 7; u = Math.max(0, Math.cos(wk)) * 7;
      dexLeg(ctx, -3, hip, f1, -6 - a, true); shoe(ctx, f1, -a); dexLeg(ctx, 4, hip, f2, -6 - u, false); shoe(ctx, f2, -u);
    } else if (pose === 11) {                              // the front foot comes up, then stamps the brake down
      u = k < 0.4 ? Math.sin(Math.PI / 2 * k / 0.4) : k < 0.5 ? Math.cos(Math.PI / 2 * (k - 0.4) / 0.1) : 0;
      dexLeg(ctx, -3, hip, -6, -6, true); shoe(ctx, -6); dexLeg(ctx, 4, hip, 11 + 7 * u, -6 - 13 * u, false); shoe(ctx, 11 + 7 * u, -13 * u);
    } else {
      dexLeg(ctx, -3, hip, -6, -6, true); shoe(ctx, -6); dexLeg(ctx, 4, hip, 11, -6, false); shoe(ctx, 11);
    }
    ctx.save(); ctx.translate(0, hip); ctx.rotate(lean + (walk || red || pose > 6 ? 0 : 0.025 * Math.sin(t * 1.1))); ctx.translate(0, -hip);
    pump = red ? 0 : -Math.abs(Math.sin(k * TAU * 2.5)) * 3;
    e = pose === 9 ? SS.ease.outBack(SS.clamp(k / 0.3, 0, 1)) : 0;
    // back arm: hand on hip, behind his head (relaxed), up for the second thumb, or one of the show's poses
    BACK = true;
    if (pose === 5) arm(ctx, -6, sh + 7, -23, sh - 9, -9, hy - 1, 0);
    else if (pose === 7) arm(ctx, -6, sh + 7, 10, sh + 21, 26, sh + 21, 0);
    else if (pose === 13) arm(ctx, -6, sh + 7, -17, sh + 15, g.x, sh + g.y, 0);
    else if (pose === 8) arm(ctx, -6, sh + 7, -5 + sw * 6, sh + 19, -3 + sw * 13, sh + 30, 1);
    else if (pose === 9) arm(ctx, -6, sh + 7, SS.lerp(-14, -20, e), SS.lerp(sh + 22, sh + 1, e), SS.lerp(-12, -30, e), SS.lerp(sh + 33, sh - 12, e), 1);
    else if (pose === 10) arm(ctx, -6, sh + 7, SS.lerp(8, -20, dn), sh + 22 + 3 * dn, SS.lerp(24, -13, dn), SS.lerp(sh + 18 + pump, hip + 3, dn), dn > 0.5 ? 0 : 3);
    else if (pose === 11) arm(ctx, -6, sh + 7, -18, sh + 16, -26, sh + 6, 1);
    else if (pose !== 4) arm(ctx, -6, sh + 7, -20, sh + 25, -13, hip + 3, 0);
    BACK = false;
    fig(ctx, 'dxTorso', 0, hip + 11, (hip + 11 - sh) / 49.28, -28, -57, 28, 7, torsoArt);       // his breath lifts the shoulders: the blazer stretches with it
    if (pose === 4) arm(ctx, -6, sh + 7, 4, sh + 25, 13, sh + 2 + pump, 2);
    if (pose === 5) arm(ctx, 5, sh + 7, 18, sh - 12, 3, hy - 4, 0);
    fig(ctx, 'dxHead', 0, hy, 1, -33, -35, 33, 27, headArt);
    if (!red && pose === 0 && (((t - idle0) % 7.2) + 7.2) % 7.2 > 2.1 && (((t - idle0) % 7.2) + 7.2) % 7.2 < 2.45) twinkle(ctx, hr * 0.6, hy + hr * 0.5, 6, lit(PAPER));   // ting!
    // front arm
    if (pose === 1) {                                      // "come here": arm up, the hand curls in again and again
      e = SS.smooth(Math.min(k, 1 - k) / 0.16); a = -1.45 - 0.35 * Math.sin(k * TAU * 3);
      ex = SS.lerp(12, 25, e); ey = SS.lerp(sh + 27, sh + 21, e);
      arm(ctx, 5, sh + 7, ex, ey, SS.lerp(22, ex + Math.cos(a) * 15, e), SS.lerp(sh + 31, ey + Math.sin(a) * 15, e), e > 0.5 ? 4 : 1, a - 1.3 - 0.9 * Math.sin(k * TAU * 3));
    } else if (pose === 2) {                               // flips a coin and catches it
      u = SS.clamp((k - 0.12) / 0.72, 0, 1); hx = 22; hy2 = sh + 17 - (k < 0.14 || u >= 1 ? 3 : 0);
      arm(ctx, 5, sh + 7, 13, sh + 26, hx, hy2, 0);
      fx = hx + 1; fy = hy2 - 7 - Math.sin(Math.PI * u) * 50; a = 4.6 * Math.max(0.15, Math.abs(Math.cos(u * Math.PI * 7)));
      ctx.beginPath(); ctx.ellipse(fx + 0.7 * FACE, fy + 0.7, a, 4.6, 0, 0, TAU); ctx.fillStyle = lit(TB.goldDeep); ctx.fill();        // the coin: its edge away from the sun, as the tip coins have
      ctx.beginPath(); ctx.ellipse(fx, fy, a, 4.6, 0, 0, TAU); ctx.fillStyle = lit(DEX.gold); ctx.fill();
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
  /** Dex alone at the origin (the caller has moved ctx to his feet and scaled it); face 1 looks right, -1 left, between = mid-spin */
  function dexPose(ctx, env, pose, k, wk, face) {
    FACE = face < 0 ? -1 : 1;
    ctx.save(); ctx.scale(face, 1); dexRig(ctx, env, pose, k, wk); ctx.restore();
  }

  /* ---- the cart: a leather steamer trunk stood on a hand truck, opened into a display ------------------------------------ */
  /** a boost bottle (big = a limited flavour, under a gold star): glass in its own colour, a paper label, a cork */
  function bottleArt(q, col, big) {
    var w = big ? 5.4 : 4.5, h = big ? 21 : 16, i, a, s = [];
    PT.paint(q, [-1.9, -h - 5.4, 1.9, -h - 5.6, 2, -h + 2, -2, -h + 2], ART.tint(col, 0.3), { ragPx: 0, amp: 0, tracks: 0 });
    PT.paint(q, [-w, 0.6, -w - 0.6, -h + 2, -w + 2.6, -h - 0.8, w - 2.6, -h - 0.8, w + 0.6, -h + 2, w, 0.6], col, { seed: 71, ragPx: 0, amp: 0.2, tracks: 0, soft: true, turn: 0.34 });
    PT.paint(q, [-w + 0.5, -h * 0.62, w - 0.5, -h * 0.67, w - 0.5, -h * 0.3, -w + 0.5, -h * 0.26], PAPER, { ragPx: 0, amp: 0, tracks: 0 });
    PT.paint(q, PT.blobPts(-w * 0.44, -h + 3, 1, 1.5, 2, 6, 0.1), PAPER, { ragPx: 0, amp: 0, tracks: 0, soft: true });      // one crisp touch of paper on the shoulder
    if (!big) { PT.paint(q, [-2.7, -h - 8.6, 2.6, -h - 8.9, 2.4, -h - 5, -2.5, -h - 5], TB.pencil, { ragPx: 0, amp: 0, tracks: 0 }); return; }
    for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5 + 0.08; s.push(Math.cos(a) * (i % 2 ? 2.3 : 5.2), -h - 9.4 + Math.sin(a) * (i % 2 ? 2.3 : 5.2)); }
    PT.paint(q, s, DEX.gold, { ragPx: 0, amp: 0.3, seed: 72, tracks: 0 });
  }
  function wheelArt(q, x) {
    PT.paint(q, PT.blobPts(x, -7.2, 8, 7.8, x < 0 ? 3 : 8, 12, 0.03), ART.tint(DEX.tyre, 0.2), { seed: 21, ragPx: 0.5, amp: 0.3, tracks: 0.2, soft: true, turn: 0.26, shade: DEX.tyre });
    PT.paint(q, PT.blobPts(x - 0.3, -7.4, 3, 2.9, x < 0 ? 5 : 6, 9, 0.04), ST[1], { ragPx: 0, amp: 0, tracks: 0, soft: true });
  }
  /** a brass cap on a corner of the leather: cut, not rounded; in the sun on the left edge, amber on the right */
  function cap(q, x, y, sx, sy) {
    PT.paint(q, [x, y, x + sx * 10.8, y, x + sx * 9.4, y + sy * 3.4, x + sx * 3.2, y + sy * 9.6, x, y + sy * 10.6], sx > 0 ? DEX.gold : ART.mix(DEX.gold, TB.goldDeep, 0.45), { seed: 5 + sx + 2 * sy, ragPx: 0, amp: 0.4, tracks: 0 });
  }
  var LEATHER = { seed: 23, rag: 1, amp: 0.7, under: OCHRE, ue: 1, tracks: 0.45, dir: 1.56 };
  function trunkArt(q) {
    var w;
    PT.paint(q, [-37.5, -15.4, 37, -16, 37.6, -10, -37, -9.6], WO[1], { seed: 22, rag: 0, amp: 0.5, under: OCHRE, ue: 1, tracks: 0.4, dir: 0 });   // the hand truck's deck
    w = PT.paint(q, [-34, -88, 33.4, -88.8, 34.6, -14.6, -33.5, -14], DEX.leather, LEATHER);                                                      // the trunk: sienna leather, brushed down its length
    PT.inside(q, w, function () {
      PT.cast(q, [25.5, -90, 37, -90, 37, -12, 27, -12], 0.75, { mul: true, seed: 24, rag: 1.4 });                                                // the side away from the sun
      PT.dry(q, [-30.6, -84, -30, -52, -30.8, -19], 2.4, ART.tint(DEX.leather, 0.34), { seed: 25, den: 'dry', a: 0.75 });                        // and the sun down its near edge
    });
    w = PT.paint(q, [-27, -81.6, 27.2, -81, 26.8, -40.6, -27.2, -40], DEX.velvet, { seed: 26, rag: 0, amp: 0.5, tracks: 0.5, dir: 1.56 });       // the display, lined with velvet
    PT.inside(q, w, function () { PT.cast(q, [-28, -83, 28, -83, 28, -73.5, 4, -72.4, -28, -74], 0.7, { mul: true, seed: 27, rag: 1.6 }); });     // under the awning: this cart's one dark
    PT.paint(q, [-24, -36.2, 24.2, -36.7, 24, -19.6, -24.3, -19.2], ART.mix(SI[1], SI[2], 0.3), { seed: 28, rag: 0, amp: 0.5, under: OCHRE, ue: 0.9, tracks: 0.4, dir: 0 });   // the drawer and its brass pull
    PT.paint(q, [-8.6, -30.6, 8.2, -31, 8.6, -25.4, -8.2, -25], DEX.gold, { seed: 29, ragPx: 0, amp: 0.3, tracks: 0, soft: true, turn: 0.3 });
    cap(q, -34.4, -88.4, 1, 1); cap(q, 34, -89.2, -1, 1); cap(q, -34, -13.8, 1, -1); cap(q, 35, -14.4, -1, -1);
    wheelArt(q, -21); wheelArt(q, 21);
  }
  function shelfArt(q) {
    PT.paint(q, [-29.4, -47.4, 29.2, -47.9, 29.5, -42.3, -29.2, -42], WO[0], { seed: 31, rag: 0, amp: 0.4, under: OCHRE, ue: 0.9, tracks: 0.35, dir: 0 });
    PT.dry(q, [-26, -46.5, -4, -46.9, 22, -46.7], 0.9, PAPER, { seed: 32, den: 'dry', a: 0.7 });
  }
  /** the lid, hanging down from its hinge at y = 0. Outside: leather, two straps with brass buckles, brass corners and his plate; inside: velvet */
  function lidArt(q, inside) {
    var w = PT.paint(q, [-34, 0, 33.6, -0.4, 34.4, 50, -33.6, 50.4], inside ? DEX.lapel : DEX.leather, LEATHER), i;
    if (inside) { PT.paint(q, [-28, 5.4, 27.6, 5, 28, 44.6, -27.6, 45], DEX.velvet, { seed: 34, rag: 0, amp: 0.5, tracks: 0.5, dir: 1.56 }); return; }
    PT.inside(q, w, function () { PT.cast(q, [25.5, -2, 37, -2, 37, 52, 27, 52], 0.75, { mul: true, seed: 24, rag: 1.4 }); });
    for (i = -1; i <= 1; i += 2) {
      PT.paint(q, [i * 16 - 4, 0, i * 16 + 3.6, -0.2, i * 16 + 4, 50.2, i * 16 - 3.7, 50.4], DEX.strap, { seed: 36 + i, rag: 0, amp: 0.4, tracks: 0.3, dir: 1.56 });
      PT.paint(q, [i * 16 - 5.8, 32.4, i * 16 + 5.6, 32, i * 16 + 5.8, 41.8, i * 16 - 5.6, 42.2], DEX.gold, { seed: 39 + i, ragPx: 0, amp: 0.3, tracks: 0, soft: true, turn: 0.3 });
      PT.paint(q, [i * 16 - 2.4, 35, i * 16 + 2.4, 35, i * 16 + 2.4, 39.2, i * 16 - 2.4, 39.2], DEX.strap, { ragPx: 0, amp: 0, tracks: 0 });
    }
    cap(q, -34.4, -0.4, 1, 1); cap(q, 34, -0.8, -1, 1); cap(q, -34, 50.6, 1, -1); cap(q, 34.8, 50.2, -1, -1);
    PT.paint(q, PT.blobPts(0, 19, 12, 8.6, 4, 12, 0.03), DEX.gold, { ragPx: 0, amp: 0, tracks: 0, soft: true, turn: 0.25 });
    PT.text(q, 'DEX', 0, 22.2, { size: 6.4, fill: TB.umber, block: 0, align: 'center', seed: 5 });
  }
  /* The awning: six tongues of cloth cut by hand, grape and cream by turns (never lemon: that is the stand's), going to their shade
     away from the sun. On its bar. */
  var AWN_W = 76 / 6;
  function awningArt(q) {
    for (var i = 0, x0, col, k; i < 6; i++) {
      x0 = -38 + i * AWN_W; col = i % 2 ? DEX.cream : DEX.blazer; k = i > 3 ? 0.22 * (i - 3) * (i % 2 ? 0.5 : 1) : 0;
      PT.paint(q, [x0 + 0.2, -106, x0 + AWN_W - 0.2, -106.2, x0 + AWN_W - 0.5, -94.6 + (i % 3) * 0.6, x0 + AWN_W * 0.52 + (i % 2) * 0.8, -87.2 - (i % 4) * 0.5, x0 + 0.5, -94 - (i % 2) * 0.7],
        k ? ART.mix(col, PT.shaded(col, 1.15), k) : col, { seed: 40 + i, rag: 0, amp: 0.5, tracks: i % 2 ? 0 : 0.2, dir: 1.56 });
    }
  }
  function barArt(q) {
    PT.paint(q, [-40, -110.2, 39.8, -110.8, 40.4, -104.4, -40.2, -104], DEX.lapel, { seed: 47, rag: 0, amp: 0.4, under: OCHRE, ue: 0.9, tracks: 0.3, dir: 0 });
    PT.dry(q, [-37, -108.9, -10, -109.3, 20, -109.3], 0.9, ART.tint(DEX.lapel, 0.4), { seed: 48, den: 'dry', a: 0.7 });
  }
  /** SOLD OUT: a coral board lettered by hand, as the stand's own is */
  function soldArt(q) {
    PT.paint(q, [-34, -9.4, 33.6, -10.4, 34.4, 9.6, -33.6, 10.4], TB.coral, { seed: 64, rag: 0, amp: 0.5, under: TB.lemonPale, ue: 1.2, tracks: 0.3, dir: 0.05 });
    PT.text(q, 'SOLD OUT', 0, 4.9, { size: 9.4, fill: PAPER, block: TB.coralDeep, align: 'center', seed: 7 });
  }
  /** DEX'S DEALS, about its middle: a deep grape board cut by hand, the name brushed on it in gold (on = lit; dim while the sign is still switching on; after dark the letters are a paler gold, so they still read once the night tones the board) */
  function signArt(q, tight, on) {
    var hw = tight ? 25 : 40, h2 = tight ? 15.5 : 11, fill = on ? (AK.LQ === 'p3' ? TB.lemonPale : DEX.gold) : ART.mix(DEX.board, DEX.gold, 0.3), blk = on ? TB.indigo : 0, z = tight ? 9.6 : 9.2;
    PT.paint(q, [-hw, -h2 + 0.7, hw - 0.3, -h2 - 0.5, hw + 0.6, h2 - 0.6, -hw - 0.5, h2 + 0.6], DEX.board, { seed: 51, rag: 0, amp: 0.6, under: OCHRE, ue: 1.2, tracks: 0.35, dir: 0.04 });
    if (tight) {
      PT.text(q, 'DEX\'S', 0, -5.5 + z * 0.5, { size: z, fill: fill, block: blk, align: 'center', seed: 8, bold: 0.19 });
      PT.text(q, 'DEALS', 0.6, 5.3 + z * 0.5, { size: z, fill: fill, block: blk, align: 'center', seed: 9, bold: 0.19 });
    } else PT.text(q, 'DEX\'S DEALS', 0, z * 0.5 + 0.2, { size: z, fill: fill, block: blk, align: 'center', seed: 8, bold: 0.19 });
  }
  /** LIMITED: a coral burst cut by hand (no two points alike), the word brushed on it in paper */
  function limArt(q) {
    var pts = [], i, a, r;
    for (i = 0; i < 26; i++) { a = i * TAU / 26 + (PT.H(7, i) - 0.5) * 0.1; r = i % 2 ? 20.5 + PT.H(8, i) * 2.2 : 25.5 + PT.H(9, i) * 3.6; pts.push(Math.cos(a) * r, Math.sin(a) * r * 0.93); }
    PT.paint(q, pts, TB.coral, { seed: 61, rag: 0, amp: 0.4, under: TB.lemonPale, ue: 1.2, tracks: 0.25, dir: 0.1 });
    PT.dry(q, [-15, 7.4, -2, 6.6, 15, 6], 1.1, TB.coralDeep, { seed: 62, den: 'dry', a: 0.6 });
    PT.text(q, 'LIMITED', 0, 4.4, { size: 8.4, fill: PAPER, block: TB.coralDeep, align: 'center', seed: 6, bold: 0.19 });
  }
  /** three spokes in each wheel so you can see them turn (a = angle, al = how much they show) */
  function spokes(ctx, a, al) {
    var w, j, q;
    ctx.globalAlpha = al; ctx.strokeStyle = lit(ST[0]); ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath();
    for (w = -21; w <= 21; w += 42) for (j = 0; j < 3; j++) { q = a + j * TAU / 3; ctx.moveTo(w, -7.2); ctx.lineTo(w + Math.cos(q) * 6, -7.2 + Math.sin(q) * 6); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  /** the lid, hinged along the trunk's top edge: v 0 = shut over the display, 1 = swung up edge-on behind the awning, above 1 = its velvet inside shows */
  function lid(ctx, v) {
    var c = Math.cos(v * Math.PI / 2);
    if (c > -0.03 && c < 0.03) return;
    ctx.save(); ctx.translate(0, -88); ctx.scale(1, c);
    part(ctx, c > 0 ? 'dxLidOut' : 'dxLidIn', -38, -4, 38, 55, lidArt, c < 0);
    ctx.restore();
  }
  /** the awning on its bar. Shut, the bar sits on the trunk on top of the rolled-up awning; it rises on two struts and the awning unrolls down */
  function awning(ctx) {
    var by = -110 + 9 * (1 - A.bar), u = A.awn, cy = by + 6 + 18 * u, rh = 7 * Math.sqrt(Math.max(0, 1 - u)), i;
    if (u >= 1 && A.bar >= 1) { part(ctx, 'dxAwn', -41, -109, 41, -84, awningArt); part(ctx, 'dxBar', -44, -114, 44, -100, barArt); return; }
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-35, -88); ctx.lineTo(-35, by + 5); ctx.moveTo(35, -88); ctx.lineTo(35, by + 5);
    ctx.strokeStyle = lit(WO[2]); ctx.lineWidth = 2.4; ctx.stroke();
    if (u > 0) { ctx.save(); ctx.beginPath(); ctx.rect(-44, by, 88, cy - by + rh / 2 + 0.5); ctx.clip(); ctx.translate(0, by + 110); part(ctx, 'dxAwn', -41, -109, 41, -84, awningArt); ctx.restore(); }
    if (rh > 0.4) {                                        // the roll, thinner the further it has unrolled
      rr(ctx, -39, cy, 78, rh, rh / 2); ctx.fillStyle = lit(DEX.cream); ctx.fill();
      if (rh > 3.5) { ctx.fillStyle = lit(DEX.blazer); for (i = 0; i < 6; i += 2) ctx.fillRect(-38 + i * AWN_W + 1, cy + 1.4, AWN_W - 2, rh - 2.8); }
    }
    ctx.save(); ctx.translate(0, by + 110); part(ctx, 'dxBar', -44, -114, 44, -100, barArt); ctx.restore();
  }
  /** the trunk itself (behind Dex): wheels, leather, the display of glowing bottles behind its lid, the striped awning.
      A says how far along each moving part is; all at rest = open for business */
  function trunkBody(ctx, env, st) {
    var t = env.t, red = env.reduced, offers = dex.offers, n = offers.length, act = st && st.boosts, i, o, bx, r, a, g, k, f;
    part(ctx, 'dxTrunk', -43, -93, 43, 4, trunkArt);
    if (A.spin > 0.02) spokes(ctx, A.wheel, A.spin);
    // glows first, each a soft pool of its bottle's colour laid on the dark velvet; then the bottles (each pops up with a flash of its colour as he sets up)
    if (n && A.lid > 0.05) {
      for (i = 0; i < n; i++) {
        o = offers[i] || {}; k = A.bk[i]; f = A.fl[i] || 0;
        if ((o.kind !== 'boost' && o.sold) || !(k > 0)) continue;
        bx = -24 + 48 * (i + 0.5) / n; g = glowT[o.id] || 0;
        a = act && act.indexOf(o.id) >= 0 ? 0.95 : red ? 0.55 : 0.5 + 0.22 * Math.sin(t * 3 + i * 1.7);
        r = (o.kind !== 'boost' ? 17 : 13) * (1 + (act && act.indexOf(o.id) >= 0 ? 0.25 : 0) + (g > 0 ? 0.9 * g / 1.6 * (red ? 0.6 : 1 + 0.25 * Math.sin(t * 18)) : 0));
        if (k < 1 || f > 0) r *= Math.min(1, k) * (1 + 1.4 * f);
        PT.dab(ctx, dex.cols[i], bx, -56, r, r, 0.3 * Math.min(1, a + g + f));
      }
      for (i = 0; i < n; i++) {
        o = offers[i] || {}; k = A.bk[i]; f = A.fl[i] || 0;
        if ((o.kind !== 'boost' && o.sold) || !(k > 0)) continue;
        bx = -24 + 48 * (i + 0.5) / n;
        ctx.save(); ctx.translate(bx, k === 1 ? -44 : -44 + Math.max(0, 1 - k) * 10); if (k !== 1) ctx.scale(k, k);
        part(ctx, 'dxB' + dex.cols[i] + (o.kind !== 'boost' ? 1 : 0), -9, -37, 9, 3, bottleArt, dex.cols[i], o.kind !== 'boost'); ctx.restore();
        if (f > 0) twinkle(ctx, bx + 6, -66 - 6 * (1 - f), 9 * f, lit(PAPER));
        if (k === 1 && act && act.indexOf(o.id) >= 0) twinkle(ctx, bx, -75, 6, lit(TB.goldPale));   // yours today: a gold twinkle over the bottle
      }
    }
    part(ctx, 'dxShelf', -32, -51, 32, -39, shelfArt);
    if (A.lid !== 1) lid(ctx, A.lid);
    awning(ctx);
    if (dex.sold && A.awn > 0.05) {
      ctx.save(); ctx.translate(0, -62); ctx.rotate(-0.16); if (A.awn < 1) ctx.scale(A.awn, A.awn);
      part(ctx, 'dxSold', -38, -14, 38, 14, soldArt); ctx.restore();
    }
    if (AK.dealT > 0) {                                       // the trunk lights up when you buy
      a = Math.pow(AK.dealT / 1.5, 2) * (red ? 0.3 : 0.6);
      rr(ctx, -34, -88, 68, 74, 5); ctx.fillStyle = ART.alpha(TB.goldPale, a.toFixed(2)); ctx.fill();
    }
  }
  /** the hanging DEX'S DEALS sign and the LIMITED starburst, drawn over Dex, the passers-by and their bubbles so they always read.
      pole = true draws only the pole it hangs from (behind Dex, with the trunk); it stays on screen */
  var BULB_A = TB.lemonPale, BULB_B = ART.tint(TB.berry, 0.3), BULB_OFF = ART.mix(DEX.board, TB.grape, 0.6);
  /** one marquee bulb; j = its place in the switch-on order around the edge (bulbs light one by one as he sets up) */
  function bulb(ctx, x, y, j, col) {
    var on = A.bulbs - j;
    ctx.fillStyle = on > 0 ? col : lit(BULB_OFF);
    ctx.beginPath(); ctx.arc(x, y, on > 0 && on < 1 ? 1.9 + 1.6 * (1 - on) : 1.9, 0, TAU); ctx.fill();
  }
  function trunkTop(ctx, env, p, pole) {
    var t = env.t, red = env.reduced, dx = p.dx, tight = p.lift > 0, hw = tight ? 25 : 40, hh = tight ? 31 : 22, sy = -116 - p.lift, top = sy - hh, i, r, k, sc, a, n, x, tr, on, z0, night;
    var px = Math.min(30, (p.edge - p.tx) / p.s - 4);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (pole) {                                            // it telescopes up out of the awning bar, then the arm swings out
      if (A.pole <= 0) return;
      for (i = 1; i >= 0; i--) {                             // metal, its shade down and to the right
        ctx.beginPath(); ctx.moveTo(px + i * 0.9, -110);
        if (A.pole >= 1) { ctx.lineTo(px + i * 0.9, top - 7 + i * 0.9); ctx.lineTo(Math.min(px, dx - hw + 10), top - 7 + i * 0.9); }
        else {
          ctx.lineTo(px + i * 0.9, SS.lerp(-110, top - 7, SS.ease.outCubic(Math.min(1, A.pole / 0.6))) + i * 0.9);
          if (A.pole > 0.6) ctx.lineTo(SS.lerp(px, Math.min(px, dx - hw + 10), SS.ease.outCubic((A.pole - 0.6) / 0.4)), top - 7 + i * 0.9);
        }
        ctx.strokeStyle = lit(i ? ART.rim(DEX.metal) : DEX.metal); ctx.lineWidth = 2.8; ctx.stroke();
      }
      return;
    }
    if (A.fold <= 0.01) return;
    z0 = AK.SZ; AK.SZ = DZ;
    tr = A.fold !== 1 || A.sway !== 0;                     // dropping in (or folding away): it hangs from its chains and swings
    if (tr) { ctx.save(); ctx.translate(dx, top - 7); ctx.rotate(A.sway); ctx.scale(1, A.fold); ctx.translate(-dx, 7 - top); }
    ctx.strokeStyle = lit(TB.pencil); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(dx - hw + 14, top - 7); ctx.lineTo(dx - hw + 14, top + 1); ctx.moveTo(dx + hw - 14, top - 7); ctx.lineTo(dx + hw - 14, top + 1); ctx.stroke();
    on = A.neon >= 1 || (A.neon > 0 && (A.neon * 5 | 0) % 2 === 1);   // the lettering buzzes on
    night = PT.light(env).night;
    if (night > 0.05 && A.bulbs > 1) PT.dab(ctx, TB.warmLight, dx, top + hh / 2, hw + 9, hh / 2 + 9, 0.26 * night);   // after dark the bulbs throw one soft pool: behind the board, so the gold letters keep their dark ground
    ctx.save(); ctx.translate(dx, top + hh / 2); part(ctx, 'dxSign' + (tight ? 't' : 'w') + (on ? 1 : 0), -hw - 4, -hh / 2 - 4, hw + 4, hh / 2 + 4, signArt, tight, on); ctx.restore();
    k = red ? 0 : Math.floor(t * 5); n = tight ? 5 : 8;
    if (A.bulbs >= 2 * n) {
      for (i = 0; i < n; i++) {                             // marquee bulbs chase along the edges
        ctx.fillStyle = (i + k) % 2 ? BULB_A : BULB_B;
        ctx.beginPath(); ctx.arc(dx - hw + 8 + i * (hw * 2 - 16) / (n - 1), top + 2.7, 1.9, 0, TAU); ctx.arc(dx - hw + 8 + i * (hw * 2 - 16) / (n - 1), sy - 2.7, 1.9, 0, TAU); ctx.fill();
      }
    } else {
      for (i = 0; i < n; i++) {                             // switching on one by one, along the top and back along the bottom
        x = dx - hw + 8 + i * (hw * 2 - 16) / (n - 1);
        bulb(ctx, x, top + 2.7, i, (i + k) % 2 ? BULB_A : BULB_B); bulb(ctx, x, sy - 2.7, 2 * n - 1 - i, (i + k) % 2 ? BULB_A : BULB_B);
      }
    }
    if (dex.lim && !dex.sold && (AK.limT > 0 || red)) {       // a limited flavour is still for sale: slams in once he is set up
      a = 1;
      if (red) sc = 1;
      else if (AK.limT < 0.22) { r = AK.limT / 0.22; sc = 1.9 - 0.9 * r * r * r; a = Math.min(1, r * 2.5); }
      else { r = AK.limT - 0.22; sc = 1 + 0.16 * Math.sin(r * 26) * Math.exp(-r * 8); }
      if (!red) sc *= 1 + 0.07 * Math.sin(t * 5);
      if (tight) sc *= 0.8;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(dx + (tight ? 0 : 10), top - (tight ? 21 : 26)); ctx.scale(sc, sc); ctx.rotate(red ? -0.12 : -0.12 + 0.07 * Math.sin(t * 1.7));
      part(ctx, 'dxLim', -33, -31, 33, 31, limArt);
      ctx.restore();
    }
    if (tr) ctx.restore();
    AK.SZ = z0;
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
      AK.limT = 0;                                            // yesterday's LIMITED slam must not show as the sign drops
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
    show.mode = SET; show.q.length = 0; show.tada = quiet ? 99 : 0; AK.limT = quiet ? 9 : -0.5;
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
  /** the metal handle he tows and pushes the trunk by; it slides out of the trunk's side and back in */
  function towBar(ctx, c, env) {
    var s = c.s, ex, ey, i;
    attachAt(c);
    if (c.grip === 1) { gripAt(c, env); ex = G.x; ey = G.y; } else { ex = G2.x + A.hx * A.hdl * s; ey = G2.y + A.hy * A.hdl * s; }
    ctx.lineCap = 'round'; ctx.lineWidth = 3 * s;
    for (i = 1; i >= 0; i--) { ctx.beginPath(); ctx.moveTo(G2.x + i * s, G2.y + i * s); ctx.lineTo(ex + i * s, ey + i * s); ctx.strokeStyle = lit(i ? ART.rim(DEX.metal) : DEX.metal); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(ex, ey, 3.6 * s, 3.3 * s, 0.4, 0, TAU); ctx.fillStyle = lit(DEX.tyre); ctx.fill();
  }
  /** a whistled note in paper, its deeper tone down and to the right only */
  function note(ctx, x, y, r) {
    for (var i = 1, o; i >= 0; i--) {
      o = i * 0.9 * r; ctx.strokeStyle = ctx.fillStyle = lit(i ? TB.royal : PAPER);
      ctx.beginPath(); ctx.moveTo(x + 3 * r + o, y + o); ctx.lineTo(x + 3 * r + o, y - 11 * r + o); ctx.quadraticCurveTo(x + 8 * r + o, y - 9.5 * r + o, x + 7.5 * r + o, y - 4.5 * r + o); ctx.lineWidth = 2.2 * r; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x + o, y + o, 4 * r, 3.1 * r, -0.4, 0, TAU); ctx.fill();
    }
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
      note(ctx, c.x + c.face * (16 - 24 * u) * s + Math.sin(u * 9 + i * 2) * 2.5 * s, c.y - (100 + 34 * u) * s, s * (0.7 + 0.3 * u));
    }
    ctx.restore();
  }
  function drawDealer(ctx, view, env, st) {
    var c = cur, s = c.s, t = env.t, red = env.reduced, T = 7.2, ph = (((t - idle0) % T) + T) % T, pose = 0, k = 0, face = -1, hop = 0, wk = null, e, u, pv;
    var m = ctx.getTransform ? ctx.getTransform() : null, z0 = AK.SZ;
    DZ = AK.SZ = zOf(s * (m ? Math.abs(m.a) : view.dpr || 1)); tick++;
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
      if (AK.lookT > 0 && SS.state && SS.state.phase === 'day') { pose = 6; k = 1 - AK.lookT / 1.3; face = -1; }   // a sale: he turns to the customer
      if (AK.dealT > 0) {                                      // you bought something: a spin, then two thumbs up
        e = 1 - AK.dealT / 1.5; pose = 4; k = e; face = -1; hop = 0;
        if (!red && e < 0.34) { u = e / 0.34; face = -Math.cos(u * TAU); hop = Math.sin(u * Math.PI) * 14; pose = 0; }
      }
    }
    if (Math.abs(face) < 0.08) face = face < 0 ? -0.08 : 0.08;
    ART.shadow(ctx, c.x, c.y, 52 * s * (1 - hop / 50), env);
    ctx.save(); ctx.translate(c.x, c.y - hop * s); ctx.scale(s, s); dexPose(ctx, env, pose, k, wk, face); ctx.restore();
    if (c.note >= 0 && !red) whistle(ctx, c, c.note);
    AK.SZ = z0;
  }

  // lent to the other actors files
  AK.dex = dex; AK.spot = spot; AK.glowT = glowT; AK.AWAY = AWAY; AK.IN = IN; AK.SET = SET; AK.OUT = OUT; AK.show = show; AK.cur = cur;
  AK.dexOn = dexOn; AK.dexLayout = dexLayout; AK.trunkTop = trunkTop; AK.begin = begin; AK.away = away; AK.fire = fire; AK.showStep = showStep;
  AK.place = place; AK.drawDealer = drawDealer; AK.dexPose = dexPose;
})();
