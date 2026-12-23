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
 * preparation every frame from the sim's own progress: cutting and squeezing, the juicer, the pour, the cup changing hands.
 *
 * This file is the API, the draw order and the hit test. The art is in the other actors files, loaded before this one (in this order):
 *   actors-kit.js (shared state and helpers), actors-people.js, actors-stand.js, actors-decor.js, actors-dex.js, actors-show.js,
 *   actors-npc.js (Sour Sam, the Snatchers and the little guard dog).
 * Each file is its own closure. They share one object, SS.ActorKit (AK in every file):
 *   - a file ends by lending what others use:  AK.name = name;
 *   - a file loaded LATER borrows it at its top:  var name = AK.name;  and then uses the bare name
 *   - a file loaded EARLIER calls it as AK.name(...) inside its functions (never while the file is loading)
 *   - a shared variable that gets reassigned is only ever a field: AK.Z, AK.tapT ... (a copy in a var would go stale)
 */
(function () {
  'use strict';
  var SS = window.SS, AK = SS.ActorKit;
  // borrowed from actors-kit.js
  var W = AK.W, DATA = AK.DATA;
  // borrowed from actors-people.js
  var looks = AK.looks, freeLook = AK.freeLook, zOf = AK.zOf, person = AK.person, lookOf = AK.lookOf, drawCustomer = AK.drawCustomer, drawFront = AK.drawFront;
  var drawOverhead = AK.drawOverhead, lineMarks = AK.lineMarks;
  // borrowed from actors-stand.js
  var LAY = AK.LAY, drawStand = AK.drawStand, drawStandPreview = AK.drawStandPreview, drawTips = AK.drawTips;
  // borrowed from actors-dex.js
  var dex = AK.dex, spot = AK.spot, glowT = AK.glowT, AWAY = AK.AWAY, IN = AK.IN, SET = AK.SET, OUT = AK.OUT, show = AK.show, cur = AK.cur;
  var dexOn = AK.dexOn, dexLayout = AK.dexLayout, trunkTop = AK.trunkTop, begin = AK.begin, away = AK.away, fire = AK.fire, showStep = AK.showStep;
  var place = AK.place, drawDealer = AK.drawDealer;
  // borrowed from actors-show.js
  var MT = AK.MT, drawMeter = AK.drawMeter, BAND = AK.BAND, drawBand = AK.drawBand, drawGold = AK.drawGold;
  // borrowed from actors-npc.js
  var drawNpcs = AK.drawNpcs, hitNpc = AK.hitNpc;
  /* People who are only passing walk BEHIND the stalls, like anyone on the pavement behind a market stand: from a little way
     before the first stall (Sour Sam's, the stand, Dex's trunk) to a little way past the last, a passer's lane slides to the back
     of the pavement, so the stand, its sign and its price are drawn over him. The line, people stepping up to it and a customer
     walking off with a drink stay in front. Only the picture moves: the sim's customer is untouched (a shifted one is drawn
     through a copy that inherits from it), and the shift lives on the look (vl = the lane drawn, pas = is passing). */
  function passers(src, view, env, d) {
    var s = view.laneScale(W.STAND_LANE), cx = view.toX(W.STAND_X), R = 90 * s, sp = [[cx - 116 * s, cx + 116 * s]], L, Rt, x, e = Math.min(1, (env.dt || 0) * 8);
    var I = SS.Sim && SS.Sim.samInfo ? SS.Sim.samInfo() : null;
    if (I && I.present) { x = Math.max(view.toX(W.SAM_X) + 11 * s, 52 * s + 4); sp.push([x - 64 * s, x + 64 * s]); }
    if (d) sp.push([Math.min(d.x - 34 * d.s, d.tx - 46 * d.s), Math.max(d.x + 30 * d.s, d.tx + 46 * d.s)]);
    L = Math.min.apply(null, sp.map(function (q) { return q[0]; })); Rt = Math.max.apply(null, sp.map(function (q) { return q[1]; }));
    // Sour Sam's day: the line closes up (to half its spacing at most) so its tail stands clear of his SOUR! crate where
    // it can; whoever leaves it eases back to his own place (l.qx = how far along the street he is drawn from where he is)
    var td = SS.state && SS.state.today, span = I && I.present && td && td.queue ? Math.max(0, td.queue.length - 1) * W.QUEUE_GAP : 0;
    var clr = span ? view.camX + (x + 50 * s - view.cx) / view.scale : -1e9, qf = span ? SS.clamp((W.SERVE_X - clr) / span, 0.5, 1) : 1;
    return src.map(function (c) {
      var l = lookOf(c), qd = W.SERVE_X - c.x, qx = qf < 1 && qd > 0 && !c.sam && (c.state === 'queue' || c.state === 'order' || c.state === 'approach') ? Math.min(qd, span) * (1 - qf) : 0;
      // a line too long even for that turns back on itself in front of its own head, never across his crate
      var fold = c.state === 'queue' && !c.sam && c.x + qx < clr;
      if (fold) qx += 2 * (clr - c.x - qx);
      var px = view.toX(c.x), k = SS.smooth((px - L + R) / R) * SS.smooth((Rt + R - px) / R), t, v;
      // a buyer leaving to the right and a customer coming to the line from the right go behind too, round the stand's left end:
      // in front they walked across the LEMONADE sign
      // ... and so does one who eyes a long line as he comes from the right (_hover), till he is past the stand's left end
      l.pas = c.state === 'walk' ? !c._hover || (c.dir < 0 && px > sp[0][0]) : c.state === 'leave' ? c.dir > 0 || l.vl == null || l.pas || k <= 0 : c.state === 'approach' && c.dir < 0 && px > sp[0][0];
      t = l.pas ? SS.lerp(c.lane, Math.min(c.lane, 0.06 + 0.14 * SS.hash((c.seed | 0) + 5)), k) : c.lane;
      // he turned to go while in front of a stall: he walks on in front of it, never back through it
      if (c.state === 'leave' && l.vl > W.STAND_LANE && t < l.vl && sp.some(function (q) { return px >= q[0] && px <= q[1]; })) t = l.vl;
      // made up his mind while behind a stall: he comes round its end, never through it
      if (!l.pas && l.vl < W.SAM_LANE && c.lane > W.STAND_LANE && sp.some(function (q) { return px >= q[0] && px <= q[1]; })) t = l.vl;
      if (fold) t = Math.min(0.92, c.lane + 0.3);
      l.vl = l.vl == null ? t : l.vl + (t - l.vl) * e;
      l.qx = (l.qx || 0) + (qx - (l.qx || 0)) * Math.min(1, (env.dt || 0) * 5);
      if (Math.abs(l.vl - c.lane) < 0.002 && Math.abs(l.qx) < 0.3) return c;
      v = Object.create(c); v.lane = l.vl; v.x = c.x + l.qx; return v;
    });
  }
  SS.Actors = {
    drawPerson: person,                                    // (ctx, look, opts) -> head-top height; look and opts are documented above person()
    update: function (dt, view, env) {
      if (++AK.frameNo % 300 === 0) looks.forEach(function (l, id) { if (AK.frameNo - l.seen > 900) { freeLook(l); looks.delete(id); } });   // looks (and their cached art) of people long gone
      AK.tapT = Math.max(0, AK.tapT - dt); AK.pokeT = Math.max(0, AK.pokeT - dt); AK.bellT = Math.max(0, AK.bellT - dt); AK.cheerT = Math.max(0, AK.cheerT - dt);
      AK.dealT = Math.max(0, AK.dealT - dt); AK.lookT = Math.max(0, AK.lookT - dt); AK.lookCD -= dt;
      for (var id in glowT) if (glowT[id] > 0) glowT[id] = Math.max(0, glowT[id] - dt);
      if (view && view.toX && env) showStep(dt, view, env);
      if (show.mode === SET) AK.limT = dex.on && dex.lim ? AK.limT + dt : 0;
      AK.goldT += ((AK.goldOn ? 1 : 0) - AK.goldT) * Math.min(1, dt * 4); AK.friendT = Math.max(0, AK.friendT - dt);
    },
    draw: function (ctx, view, env) {
      var st = SS.state, today = st && st.today, list = today && today.customers ? today.customers : [];
      var fl = DATA.byId(DATA.flavors, (st && st.flavor) || 'classic') || DATA.flavors[0], on = show.mode !== AWAY, dl = 1e9, n, i = 0, dp = null;
      AK.Z = zOf(view);
      if (on) { dp = place(view); dl = (spot.x - 26 * spot.s - view.toX(W.STAND_X)) / view.laneScale(W.STAND_LANE); }
      list = passers(list, view, env, dp); n = list.length;
      list.sort(function (a, b) { return a.lane - b.lane; });
      drawBand(ctx, view, env);                               // the parade marches along the back of the street
      for (; i < n && list[i].lane < W.SAM_LANE; i++) drawCustomer(ctx, view, env, list[i], fl.color);
      drawNpcs(ctx, view, env, 0);                            // Sour Sam and his crate: his line stands in front of him
      for (; i < n && list[i].lane < W.STAND_LANE; i++) drawCustomer(ctx, view, env, list[i], fl.color);
      drawStand(ctx, view, env, st, dl);
      drawGold(ctx, view, env);
      for (; i < n && list[i].lane < W.DEALER_LANE; i++) drawCustomer(ctx, view, env, list[i], fl.color);
      if (on) drawDealer(ctx, view, env, st);
      drawNpcs(ctx, view, env, 1);                            // the dog on its mat, in front of the stand
      for (; i < n; i++) drawFront(ctx, view, env, list[i], fl.color);
      if (today && today.tips && today.tips.length) drawTips(ctx, view, env, today.tips);
      lineMarks(view, list, today, st);
      for (i = 0; i < n; i++) drawOverhead(ctx, view, env, list[i], st, today);
      drawNpcs(ctx, view, env, 2);                            // the Snatcher (over everyone, so it can be tapped), its !, the dog's name
      if (on) { ctx.save(); ctx.translate(cur.tx, cur.y); ctx.scale(spot.s, spot.s); trunkTop(ctx, env, spot); ctx.restore(); }   // his sign reads over the walkers and their bubbles
      drawMeter(ctx, view, env, st);
    },
    /** screen-space hit test: a Snatcher first, then tips (generous), the dog, Dex and his trunk (once he is set up), then the stand */
    hit: function (sx, sy) {
      var st = SS.state, today = st && st.today, view = SS.view, i, p, s;
      if (!st || !view) return null;
      if ((p = hitNpc(sx, sy, 0))) return p;
      var tips = (today && today.tips) || [];
      for (i = 0; i < tips.length; i++) {
        var t = tips[i], r = Math.max(28, 20 * view.laneScale(t.lane));
        var dx = sx - view.toX(t.x), dy = sy - (view.laneY(t.lane) - 12 * view.laneScale(t.lane));
        if (dx * dx + dy * dy <= r * r) return { type: 'tip', id: t.id };
      }
      if ((p = hitNpc(sx, sy, 1))) return p;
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
    counter: function () { return LAY; },                 // where things sit on the counter right now (bell, cx = the cup), for FX
    /** true once Dex is set up today (after 'dealer:setup' 'ready'); false while he is away or mid-show */
    dealerReady: function () { return show.mode === SET && dexOn(SS.state); },
    /** main.js: a tap on the stand that the sim turned down (nothing to squeeze yet, or too soon after the last) */
    poke: function () { AK.pokeT = 0.16; },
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
