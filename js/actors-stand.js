/* Squeeze Street — actors-stand.js: the stand: counter, shade, signs, the crew (vendor, sibling, friend), the pitcher and juicer,
 * the food preparation poses (posePlan(): logic, do not retime), the counter top, drawStand() and tip coins.
 * One of the actors files (index.html loads them in this order: actors-kit, actors-people, actors-stand, actors-decor,
 * actors-dex, actors-show, actors-npc, actors). They share one object, SS.ActorKit, called AK in every file: how is at the top of actors.js. */
(function () {
  'use strict';
  var SS = window.SS, AK = SS.ActorKit;
  // borrowed from actors-kit.js
  var W = AK.W, DATA = AK.DATA, INK = AK.INK, TAU = AK.TAU, ART = AK.ART, rr = AK.rr, box = AK.box, limb = AK.limb, oval = AK.oval, arcAt = AK.arcAt;
  var WOOD = AK.WOOD, SQZ = AK.SQZ, CHROME = AK.CHROME, BOARD = AK.BOARD, kit = AK.kit;
  var wetTwin = AK.wetTwin, glowAt = AK.glowAt, pip = AK.pip, inked = AK.inked, lemonShape = AK.lemonShape, sheen = AK.sheen, slab = AK.slab;
  var glint = AK.glint, stripesIn = AK.stripesIn, grainIn = AK.grainIn, slice = AK.slice, goldFill = AK.goldFill, velvetFill = AK.velvetFill;
  var sweep = AK.sweep, sweeping = AK.sweeping, glints = AK.glints, goldLeaf = AK.goldLeaf, tassel = AK.tassel, royalPanel = AK.royalPanel;
  var velvetNap = AK.velvetNap, put = AK.put, squeezy = AK.squeezy;
  var PT = AK.P, TB = AK.PAL, PAPER = AK.PAPER, tube = AK.tube, lit = AK.lit;   // the painter's kit, the tubes, and a colour under this frame's light
  var WO = ART.tones('wood'), LE = ART.tones('lemon'), CE = ART.tones('cerulean'), OCHRE = ART.pig.ochre.c, SHADOW = 'rgba(46,42,94,';
  // borrowed from actors-people.js
  var lookOf = AK.lookOf, hairTails = AK.hairTails, headArt = AK.headArt, geo = AK.geo, torsoArt = AK.torsoArt, part = AK.part, HAND = AK.HAND;
  var armOf = AK.armOf, handAt = AK.handAt, cup = AK.cup, TAKE_X = AK.TAKE_X, TAKE_Y = AK.TAKE_Y, hump = AK.hump;
  var TIER = [
    { body: '#c9a06a', trim: '#a57c48', top: '#b58a55', text: INK },
    { body: '#c98a4b', trim: '#96602e', top: '#a9713a', text: '#fff4b8' },
    { body: TB.sky, trim: PAPER, top: TB.skyDeep, text: INK },
    { body: TB.coral, trim: TB.lemon, top: TB.coralDeep, text: PAPER }
  ];
  SS.on('brew:tap', function () { AK.tapT = TAP; });
  SS.on('bell', function () { AK.bellT = 0.9; });
  var potT = 0;
  SS.on('tips', function () { potT = 0.3; });                 // the pot answers every coin in or out with a small hop
  SS.on('sale', function () { AK.cheerT = 0.45; if (AK.lookCD <= 0) { AK.lookT = 1.3; AK.lookCD = 4.5; } });   // Dex reacts, but not to every single cup

  /* ------------------------------------------------------------------ *
   * The stand. Drawn in stand units: origin on the ground under the middle of the counter, y up negative.
   * Its look comes from state.custom.stand (DATA.custom.stand options); the crew juice and pour in step with state.today.
   * Whatever holds still (the counter, signs, posts, awning, props) is painted once into its own canvas by kit() and blitted;
   * only what moves is drawn every frame.
   * ------------------------------------------------------------------ */
  var CUS = DATA.custom && DATA.custom.stand, DEF_LOOK = null, NOUP = {}, COL = {}, suitWave = 0;
  var SLICES = [[-80, -56], [-62, -14], [-30, -66], [-18, -12], [14, -64], [24, -14], [64, -8], [82, -50]];
  var STILL = { reduced: true, t: 0, wind: 0, dayT: 0.5 };   // the env for art that is painted once: no sweeps or twinkles baked in
  function standLook(st) {
    return (st && st.custom && st.custom.stand) || DEF_LOOK || (DEF_LOOK = DATA.customDefaults ? DATA.customDefaults().stand : { decor: [] });
  }
  function opt(slot, id) { var list = CUS && CUS[slot]; return (list && id && DATA.byId(list, id)) || null; }
  function has(look, id) { return !!(look.decor && look.decor.indexOf(id) >= 0); }

  /* Props on the ground beside the counter, packed outward from each end. The right side stops short of Dex (dl) and of
     the screen edge (vr), so whatever does not fit there goes left (behind the line); the cooler tucks in at the front. */
  var PROP_W = { statue: 64, costume: 58, cutout: 48, cooler: 46, sandwich: 60, speaker: 34, plant: 34, menu: 42, fountain: 78 };
  var RIGHT = ['statue', 'costume', 'cutout', 'cooler', 'sandwich'], LEFT = ['speaker', 'sandwich', 'costume', 'cutout', 'plant', 'menu', 'fountain', 'statue'];
  var props = { tuck: false };
  function placeProps(up, look, dl, vr, dog) {
    var r = dog ? 134 : 104, l = -116, lim = Math.min(dl + 6, vr), i, id, w, on = props;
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

  /* The counter: body, paint and pattern, how its tier is built, the counter top; all still, so all in one sprite.
     c = this frame's colours (COL). Tier 3's wheels are in it too; its chasing bulbs are drawn live over it. */
  function wheelArt(q, x) {
    pip(q, x, 0, 15, '#2a2d45', 3.4);
    q.strokeStyle = 'rgba(251,244,230,.32)'; q.lineWidth = 2.4; q.beginPath(); q.arc(x, 0, 12, Math.PI * 1.08, Math.PI * 1.5); q.stroke();
    pip(q, x, 0, 8.6, '#e6e7ef', 2.2);
    q.strokeStyle = INK; q.lineWidth = 1.6; q.beginPath();
    for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3 + 0.3; q.moveTo(x - Math.cos(a) * 8, -Math.sin(a) * 8); q.lineTo(x + Math.cos(a) * 8, Math.sin(a) * 8); }
    q.stroke();
    pip(q, x, 0, 3.6, SQZ, 1.8);
  }
  /* The starting stand and its first rebuild (stand 0 and 1 with no bought paint): a crate of boards in gouache. Crisp edges (rag 0),
     the ochre ground peeking at them, brush tracks down the boards, pencil only as hatching and joints; the counter top's shadow on
     the front is one violet glaze. tc = a bought trim colour for the counter top (null: bare wood). */
  var BOARDS = [-90, -62, -29, 5, 38, 65, 90];
  function nail(q, x, y) { q.fillStyle = WO[2]; q.beginPath(); q.ellipse(x, y, 1.15, 1, 0.3, 0, TAU); q.fill(); }
  function crateArt(q, lv, tc) {
    var i, x0, x1, col, top = tc || ART.tint(WO[0], 0.46), edge = tc ? PT.shaded(tc, 0.7) : ART.mix(WO[0], WO[1], 0.42), post = ART.mix(WO[0], WO[1], 0.62);
    PT.paint(q, [-90, -73, 90, -73, 90, 0, -90, 0], ART.mix(WO[1], WO[2], 0.45), { seed: 30, rag: 0, amp: 0.5, tracks: 0.2, dir: 1.56 });   // the dark between the boards
    for (i = 0; i < 6; i++) {
      x0 = BOARDS[i]; x1 = BOARDS[i + 1];
      col = i === 5 ? ART.mix(WO[0], WO[1], 0.6) : i === 4 ? ART.mix(WO[0], WO[1], 0.28) : i === 1 ? ART.mix(WO[0], WO[1], 0.12) : i === 2 ? ART.tint(WO[0], 0.1) : WO[0];
      PT.paint(q, [x0 + 0.5, -73, x1 - 0.4, -73, x1 - 0.5 - (i % 2) * 0.5, -0.3 - (i % 3) * 0.5, x0 + 0.6, -0.5], col, { seed: 31 + i * 7, rag: 0, amp: 0.7, under: OCHRE, ue: 1.2, tracks: 0.5, dir: 1.56 });
      PT.dry(q, [x0 + 7 + (i % 3) * 5, -60 + (i * 5) % 9, x0 + 8 + (i % 3) * 5, -30, x0 + 7.4 + (i % 3) * 5, -9 - (i * 5) % 7], 2, WO[1], { seed: 50 + i, den: 'thin', a: 0.55 });   // grain, dragged down the board
      if (i % 2) PT.dry(q, [x1 - 8, -52, x1 - 7.4, -18], 1.3, ART.tint(WO[0], 0.25), { seed: 60 + i, den: 'dry', a: 0.6 });
    }
    if (lv >= 1) {                                           // the rebuild: corner posts and a skirting board
      PT.paint(q, [-90, -73, -78.5, -73, -78, 0, -90, 0], post, { seed: 71, rag: 0, amp: 0.6, under: OCHRE, ue: 1.2, tracks: 0.45, dir: 1.56 });
      PT.paint(q, [78.5, -73, 90, -73, 90, 0, 78, 0], ART.mix(WO[1], WO[2], 0.25), { seed: 72, rag: 0, amp: 0.6, under: OCHRE, ue: 1.2, tracks: 0.45, dir: 1.56 });
      PT.paint(q, [-90, -11, 90, -11.6, 90, 0, -90, 0], post, { seed: 73, rag: 0, amp: 0.6, under: OCHRE, ue: 1.2, tracks: 0.45, dir: 0 });
      nail(q, -84, -56); nail(q, -84.4, -18); nail(q, 84, -55); nail(q, 84.3, -17);
    } else { nail(q, -83, -57); nail(q, -70, -8); nail(q, 46, -7); nail(q, 83, -56); nail(q, -19, -7.4); }
    PT.hatch(q, [66, -58, 23, 54], { shade: true, gap: 4.2, a: 0.32, seed: 5 });                                   // the side away from the sun
    PT.cast(q, [-90, -70, 90, -70, 90, -58.5, 30, -59.8, -40, -58.4, -90, -59.4], 0.8, { mul: true, seed: 9, rag: 1.4 });   // the counter top's shadow
    PT.cast(q, [-90, -4, 90, -4.6, 90, 1, -90, 1], 0.42, { mul: true, seed: 12, rag: 1.6 });                            // where it meets the pavement
    PT.paint(q, [-98, -78, 98, -78.4, 98, -68.2, -98, -68], edge, { seed: 14, rag: 0, amp: 0.6, under: OCHRE, ue: 1.2, tracks: 0.4, dir: 0 });   // the counter top: its front edge,
    PT.paint(q, [93.5, -78.3, 98.2, -78.4, 98.2, -68.2, 93.8, -68.2], tc ? PT.shaded(tc, 1.15) : ART.mix(WO[1], WO[2], 0.5), { seed: 15, rag: 0, amp: 0.3, tracks: 0.2 });   // its end grain,
    PT.paint(q, [-96.6, -82.2, 96.4, -82.8, 98.4, -77.6, -98.4, -77.2], top, { seed: 16, rag: 0, amp: 0.5, under: tc ? null : OCHRE, ue: 1, tracks: 0.2, dir: 0 });        // and the top, in the sun
    PT.dry(q, [-92, -80.4, -66, -80.8, -34, -80.5], 1, PAPER, { seed: 17, den: 'dry', a: 0.75 });
    if (!tc) PT.line(q, [-52, -73.4, -6, -73.8], TB.pencil, 1, 0.4, 18);
  }
  function counterArt(q, lv, c) {
    if (c.crate) return crateArt(q, lv, c.tc);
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
      q.strokeStyle = SHADOW + '.45)'; q.lineWidth = 1.6; q.beginPath(); q.moveTo(-hw + 12, -64); q.lineTo(-hw + 12, -10); q.lineTo(hw - 12, -10); q.lineTo(hw - 12, -64); q.stroke();
      for (i = 0; i < 4; i++) pip(q, i < 2 ? -hw + 6 : hw - 6, i % 2 ? -16 : -56, 1.4, SHADOW + '.55)', 0);
    } else if (lv === 2) {
      q.fillRect(-hw, -11, w, 11);
      q.lineWidth = 2.6; rr(q, -hw + 7, -63, w - 14, 46, 5); q.stroke();
      q.strokeStyle = SHADOW + '.3)'; q.lineWidth = 1.4; q.beginPath(); q.moveTo(-hw, -11); q.lineTo(hw, -11); q.stroke();
    } else {
      q.fillRect(-hw, -68, w, 6);
      q.fillStyle = CHROME; q.fillRect(-hw, -12, w, 12); q.fillStyle = 'rgba(251,244,230,.7)'; q.fillRect(-hw, -10.5, w, 2.2);
      q.strokeStyle = SHADOW + '.45)'; q.lineWidth = 1.6; q.beginPath(); q.moveTo(-hw, -12); q.lineTo(hw, -12); q.stroke();
    }
    q.fillStyle = SHADOW + '.17)'; q.fillRect(-hw, -72, w, 10);                    // the counter top's shadow on the front
    q.fillStyle = SHADOW + '.1)'; q.fillRect(hw - 13, -62, 13, 62);                // the side away from the sun
    q.fillStyle = 'rgba(251,244,230,.26)'; rr(q, -hw + 4.5, -57, 4, 44, 2); q.fill();   // and the lit edge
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
      q.fillStyle = 'rgba(251,244,230,.42)'; rr(q, ax + 3.4, top + 5, 3.2, Math.max(4, drop * 0.55), 1.6); q.fill();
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
    q.fillStyle = SHADOW + '.2)'; q.fillRect(1.5, top + 1.5, wd - 3, 12);          // in the awning's shade up top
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
        if (j !== 2 && j !== 3) { q.fillStyle = j < 2 ? 'rgba(251,244,230,' + (j ? 0.14 : 0.26) + ')' : SHADOW + '' + (j === 5 ? 0.17 : 0.09) + ')'; q.fillRect(cx - R, by - R, R * 2, R); }
        q.fillStyle = SHADOW + '.1)'; q.fillRect(cx - R, by - 13, R * 2, 13);
        q.restore(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
      }
    }
    q.beginPath(); q.arc(cx, by - R - 4, 5, 0, TAU);
    if (royal) { q.fillStyle = goldFill(q, by - R - 9, by - R + 1); q.fill(); q.strokeStyle = INK; q.lineWidth = 2.2; q.stroke(); }
    else inked(q, cols[0], 2.4);
  }
  var AWN2 = [TB.coral, PAPER], AWN1 = [TB.lemon, PAPER], UMB = [TB.berry, PAPER], CAN = [TB.lemon, PAPER], TUBES = {};
  /* The first shade (stand 0 and 1 with no awning bought): a small lemon awning on two wood posts. Clean stripes with bare paper
     between; the hem is a sprite of its own, one hand-cut tongue to a stripe, laid down tongue by tongue on a wave that travels along
     it (still when motion is reduced). Away from the sun and on the hanging hem the cloth goes to its shade: amber on a yellow. */
  var CAN_N = 14, CAN_W = 208 / CAN_N;
  function clothCol(col, i, hem) {
    var k = (hem ? 0.42 : 0) + (i > CAN_N - 5 ? 0.14 * (i - CAN_N + 5) : 0);
    if (col === PAPER) k *= 0.5;                             // violet on paper is loud: half of what amber on lemon takes
    return k ? ART.mix(col, PT.shaded(col, 1.15), Math.min(1, k)) : col;
  }
  function roofEdge(u) { return -191 + 2.2 * Math.sin(Math.PI * u); }   // the front edge sags between the posts
  var TURN = [50, -228, 112, -228, 112, -184, 66, -184, 58, -206];   // the far end of the cloth, turned from the sun
  function roofArt(q, cols) {                                // the gallery's "Cloth Awning" recipe: stripes stop short of the ridge and of the front edge, the turned end is one violet shape on the paper and amber on the lemon, and the cloth folds where it sags
    var base = cols[cols.length > 1 ? 1 : 0], i, a, b, col, w, sh;
    w = PT.paint(q, [-87, -223, 0, -224.4, 87, -225, 104, roofEdge(1), 52, roofEdge(0.75), 0, roofEdge(0.5), -52, roofEdge(0.25), -104, roofEdge(0)], base, { seed: 81, rag: 0, amp: 0.5, under: OCHRE, ue: 1.2, tracks: 0.08, dir: 1.5 });
    PT.inside(q, w, function () { PT.cast(q, TURN, base === PAPER ? 0.5 : 0.7, { seed: 82, rag: 3, amp: 2, dir: 1.4, mul: true }); });
    for (i = 0; i < CAN_N; i++) {
      col = cols[i % cols.length]; if (col === base) continue;
      a = i / CAN_N; b = (i + 1) / CAN_N; sh = col === TB.lemon ? LE[1] : PT.shaded(col, 1.15);
      w = PT.paint(q, [SS.lerp(-88.6, 88.6, a) + 0.3, -219.6 - a * 2 + (i % 3) * 0.9, SS.lerp(-88.6, 88.6, b) - 0.3, -220.2 - b * 2 + (i % 4) * 0.5, SS.lerp(-103, 103, b) - 0.5, roofEdge(b) - 2.4 - (i % 2) * 0.9, SS.lerp(-103, 103, a) + 0.5, roofEdge(a) - 3 + (i % 3) * 0.5],
        col, { seed: 90 + i, rag: 0, amp: 0.6, tracks: 0, under: TB.lemonPale, ue: 0.8 });
      if (i > CAN_N - 6) PT.inside(q, w, function () { PT.paint(q, TURN, sh, { seed: 120 + i, rag: 2, amp: 2, tracks: 0, dir: 1.4 }); });   // amber on the lemon: yellow never goes violet
      if (i === 2 || i === 6) PT.dry(q, [SS.lerp(-88.6, 88.6, a + 0.046), -216, SS.lerp(-96, 96, a + 0.05), -206, SS.lerp(-103, 103, a + 0.05), roofEdge(a) - 4], 1.5, sh, { seed: 130 + i, den: 'dry', a: 0.75 });   // a fold down the hang
    }
    PT.dry(q, [-84, -221.6, -20, -222.6, 40, -223], 1.1, PT.shaded(base, 0.8), { seed: 97, den: 'thin', a: 0.5 });   // the ridge pole shows through the cloth
  }
  function hemArt(q, cols) {
    for (var i = 0, x0, eb; i < CAN_N; i++) {
      x0 = -104 + i * CAN_W; eb = roofEdge((i + 0.5) / CAN_N);
      PT.paint(q, [x0 + 0.2, -196, x0 + CAN_W - 0.2, -196, x0 + CAN_W - 0.5, eb + 8.5 + (i % 3) * 0.7, x0 + CAN_W * 0.52 + (i % 2), eb + 13.6 - (i % 4) * 0.6, x0 + 0.5, eb + 9 - (i % 2) * 0.8],
        clothCol(cols[i % cols.length], i, true), { seed: 110 + i, rag: 0, amp: 0.5, tracks: 0 });
    }
  }
  function underArt(q, cols) {                               // under the awning: the picture's planned dark, showing between the tongues of the hem
    PT.paint(q, [-99, -194, 99, -194, 97.5, roofEdge(0.97) + 11.2, 52, roofEdge(0.75) + 11.6, 0, roofEdge(0.5) + 11.4, -52, roofEdge(0.25) + 11.7, -97.5, roofEdge(0.03) + 11.3], ART.mix(PT.shaded(cols[0], 1.6), TB.indigo, 0.42), { seed: 105, rag: 0, amp: 0.4, tracks: 0.3, dir: 0 });
  }
  function hemDraw(ctx, env, e) {
    var z = e.cv.width / e.w, wind = env.wind || 0, i, s0, s1;
    if (env.reduced) { ctx.drawImage(e.cv, e.x, e.y, e.w, e.h); return; }
    for (i = 0; i < CAN_N; i++) {
      s0 = i ? Math.round((4 + i * CAN_W) * z) : 0; s1 = i < CAN_N - 1 ? Math.round((4 + (i + 1) * CAN_W) * z) : e.cv.width;
      ctx.drawImage(e.cv, s0, 0, s1 - s0, e.cv.height, e.x + s0 / z + Math.sin(env.t * 2.3 - i * 0.8) * 0.5 * wind, e.y + Math.sin(env.t * 2.9 - i * 0.8) * (0.7 + 2.2 * wind), (s1 - s0) / z, e.h);
    }
  }
  function woodPost(q, top, wd) {
    PT.paint(q, [0.3, top, wd - 0.3, top, wd, -74, 0, -74], ART.mix(WO[0], WO[1], 0.5), { seed: 77, rag: 0, amp: 0.5, under: OCHRE, ue: 1.2, tracks: 0.45, dir: 1.56 });
    PT.dry(q, [wd * 0.32, top + 16, wd * 0.36, -80], wd * 0.22, ART.tint(WO[0], 0.2), { seed: 78, den: 'dry', a: 0.7 });       // the sun down its left edge
    PT.cast(q, [0, top, wd, top, wd, top + 26, 0, top + 30], 0.55, { mul: true, seed: 79, rag: 1.2 });                              // in the awning's shade up top
  }
  /** behind the crew: posts, pole and (mirror = the wet-pavement twin only) their reflections. Returns hangAt. */
  function shadeOf(ctx, env, up, look, c, wet) {
    var hw = W.STAND_W / 2, aw = opt('awning', look.awning), cols = aw && aw.colors, i, sway = env.reduced ? 0 : Math.sin(env.t * 1.6) * 3 * (env.wind || 0);
    var royal = !!(aw && aw.id === 'royal'), id = aw ? aw.id : '', pw, e;
    if (cols) cols = TUBES[id] || (TUBES[id] = cols.map(tube));   // DATA still names the old kit's colours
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
    } else if (!royal) {
      e = kit(null, 'postg', -2, -200, 9, -72, woodPost, -197, 6.4); wetTwin(ctx, e, wet, -hw + 4); wetTwin(ctx, e, wet, hw - 10); put(ctx, e, -hw + 4); put(ctx, e, hw - 10);
      kit(ctx, 'und' + id, -104, -198, 104, -173, underArt, cols || CAN);
      hemDraw(ctx, env, kit(null, 'hem' + id, -108, -198, 108, -170, hemArt, cols || CAN));
      kit(ctx, 'roof' + id, -108, -229, 108, -184, roofArt, cols || CAN);
      hangAt.x = hw + 4; hangAt.y = -180; hangAt.poles = false; hangAt.kind = 'can'; hangAt.drip = -177;
      return hangAt;
    } else {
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
  var SIGN_SQ = { rot: 0, t: 0, seed: 0 }, SIGN_SQ0 = { rot: 0 };

  /* The board on the counter front: the stand's name in the chosen sign style, fitted to the board. The board and its lettering
     are one sprite; bulbs, sweeps, glows and Squeezy himself are laid over it live. */
  var SB = { x: -78, y: -60, w: 116, h: 32, cx: -20, cy: -43, maxW: 104 };
  /** a name brushed onto a board (a bake): Paint.text fitted to maxW and centred on (cx, cy). block: the shade behind it (0 = none) */
  function letter(q, str, cx, cy, size, maxW, fill, block, seed) {
    var z = Math.min(size, maxW / Math.max(0.1, PT.textW(str, 1)));
    PT.text(q, str, cx, cy + z * 0.5, { size: z, fill: fill, block: block, align: 'center', seed: seed || 7 });
  }
  function pin(q, x, y) { q.fillStyle = TB.pencil; q.beginPath(); q.ellipse(x, y, 1.3, 1.2, 0, 0, TAU); q.fill(); q.fillStyle = PAPER; q.beginPath(); q.ellipse(x - 0.4, y - 0.4, 0.45, 0.4, 0, 0, TAU); q.fill(); }
  /* How each sign style letters the name: [dx, dy, size, side room, fill, block shade (0 = none)]. The name is a sprite of its own
     over the board's, so a new name paints letters only (well under a millisecond; a board is about 3). */
  var NAME = { chalk: [0, -1, 14, 10, ART.tint(BOARD, 0.88), 0], wood: [0, 0, 17, 10, TB.umber, 0], marquee: [0, 0, 14, 14, TB.lemonPale, TB.coralDeep],
    gold: [0, 0, 13, 26, TB.gold, TB.indigo], neon0: [0, 0, 16, 10, ART.tint(TB.berry, 0.35), ART.shade(TB.berry, 0.5)], neon1: [0, 0, 16, 10, ART.tint(TB.berry, 0.78), TB.berry],
    squeezy: [14, -1, 15, 36, INK, TB.lemonDeep], classic: [0, 0, 19, 4, TB.ink, TB.lemonDeep] };
  function nameArt(q, kind, name, f) {
    var n = NAME[kind === 'neon' ? (f ? 'neon1' : 'neon0') : kind] || NAME.classic;
    letter(q, name, SB.cx + n[0], SB.cy + n[1], n[2], SB.maxW - n[3], n[4], n[5]);
  }
  function signArt(q, kind, f) {                             // f: classic = a bought sign (it gets its wood rails); neon = lit
    var x = SB.x, y = SB.y, w = SB.w, h = SB.h, cx = SB.cx, cy = SB.cy, i;
    if (kind === 'chalk') {
      slab(q, x, y, w, h, 5, WOOD, 3); box(q, x + 4, y + 4, w - 8, h - 8, 3, BOARD);
      q.fillStyle = 'rgba(251,244,230,.06)'; q.fillRect(x + 8, y + 6, 30, h - 12);
      q.strokeStyle = 'rgba(255,216,61,.8)'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(cx - 26, cy + 8); q.quadraticCurveTo(cx, cy + 11, cx + 26, cy + 8); q.stroke();
    } else if (kind === 'wood') {
      rr(q, x, y, w, h, 4); q.fillStyle = WOOD; q.fill();
      q.save(); q.clip(); grainIn(q, x, w, y - 12, h + 12, WOOD); q.restore(); sheen(q, x, y, w, h, WOOD);
      rr(q, x, y, w, h, 4); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
      pip(q, x + 5, y + 5, 1.6, INK, 0); pip(q, x + w - 5, y + 5, 1.6, INK, 0); pip(q, x + 5, y + h - 5, 1.6, INK, 0); pip(q, x + w - 5, y + h - 5, 1.6, INK, 0);
    } else if (kind === 'marquee') {
      slab(q, x, y, w, h, 6, '#d83a30', 3); rr(q, x + 7, y + 7.5, w - 14, h - 15, 3); q.fillStyle = SHADOW + '.22)'; q.fill();
      for (i = 0; i < 22; i++) pip(q, x + 6 + (i >> 1) * (w - 12) / 10, i & 1 ? y + h - 4 : y + 4, 2.4, '#a8672e', 1);
    } else if (kind === 'gold') {                            // the golden marquee: a gilded frame of chasing bulbs round a velvet panel
      var gx = x - 3, gy = y - 3, gw = w + 6, gh = h + 6;
      rr(q, gx, gy, gw, gh, 8); q.fillStyle = goldFill(q, gy, gy + gh); q.fill(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
      rr(q, x + 6, y + 6, w - 12, h - 12, 4); q.fillStyle = velvetFill(q, y + 6, y + h - 6); q.fill(); q.strokeStyle = INK; q.lineWidth = 2.2; q.stroke();
      q.strokeStyle = 'rgba(255,240,180,.55)'; q.lineWidth = 1; rr(q, x + 8, y + 8, w - 16, h - 16, 2.5); q.stroke();
    } else if (kind === 'neon') {
      slab(q, x, y, w, h, 7, '#232744', 3, 0.14, 0.4);
      pip(q, x + 6, y + 6, 1.4, '#5a5f85', 0); pip(q, x + w - 6, y + 6, 1.4, '#5a5f85', 0);
    } else if (kind === 'squeezy') {
      slab(q, x, y, w, h, 16, SQZ, 3);
      q.strokeStyle = '#35c977'; q.lineWidth = 3; q.beginPath(); q.moveTo(x + 24, y + h - 6); q.lineTo(x + w - 12, y + h - 6); q.stroke();
    } else {
      // the stand's own sign: a paper board cut by hand, one loose swash of lemon, the name in ink with an amber block shade, two pins
      PT.cast(q, [x + 1.5, y + 3, x + w + 2.6, y + 1.6, x + w + 3.2, y + h + 2.2, x + 1, y + h + 3.4], 0.34, { seed: 40, rag: 1.4 });
      PT.paint(q, [x, y + 1.3, x + w, y - 0.7, x + w + 0.9, y + h - 0.4, x - 0.7, y + h + 0.9], PAPER, { seed: 41, rag: 0, amp: 0.6, under: OCHRE, ue: 1.2, tracks: 0.1 });
      PT.dry(q, [x + 8, cy + 6.5, cx - 14, cy + 2.6, cx + 22, cy + 4.4, x + w - 9, cy + 1.6], 13, TB.lemon, { seed: 43, den: 'full', a: 0.92 });
      if (f) {                                                // a bought sign: wood rails top and bottom
        PT.paint(q, [x - 1.5, y - 1.2, x + w + 1.5, y - 3, x + w + 1.6, y + 1.2, x - 1.4, y + 3], WO[1], { seed: 44, rag: 0, amp: 0.4, under: OCHRE, ue: 1, tracks: 0.4 });
        PT.paint(q, [x - 2, y + h - 1.4, x + w + 2, y + h - 2.8, x + w + 2, y + h + 1, x - 2, y + h + 2.6], WO[1], { seed: 45, rag: 0, amp: 0.4, under: OCHRE, ue: 1, tracks: 0.4 });
      }
      pin(q, x + 5, y + (f ? 7.5 : 5.5)); pin(q, x + w - 5, y + (f ? 5.6 : 3.8));
    }
  }
  function signBoard(ctx, env, look, up, night) {
    var kind = look.sign || 'classic', name = String(look.name || 'LEMONADE'), x = SB.x, y = SB.y, w = SB.w, h = SB.h, cx = SB.cx, cy = SB.cy, i, n = 0, bx, by, lit;
    var f = kind === 'neon' ? night > 0.3 : kind === 'classic' || !opt('sign', kind) ? (up.sign | 0) >= 1 || (up.stand | 0) >= 1 : false;
    if (kind === 'neon' && night > 0.05) glowAt(ctx, cx, cy, 80, '255,93,143', (0.55 + (env.reduced ? 0 : 0.05 * Math.sin(env.t * 9))) * night);
    kit(ctx, 'sign' + kind + (f ? 1 : 0), x - 6, y - 6, x + w + 6, y + h + 6, signArt, kind, f);
    kit(ctx, 'name' + kind + (f ? 1 : 0) + name, x - 6, y - 6, x + w + 6, y + h + 6, nameArt, kind, name, f);
    if (kind === 'marquee') {
      var step = Math.floor(env.t * 5);
      for (i = 0; i < 22; i++, n++) {
        bx = x + 6 + (i >> 1) * (w - 12) / 10; by = i & 1 ? y + h - 4 : y + 4; lit = env.reduced || (n + step) % 3 !== 0;
        if (!lit) continue;
        if (night > 0.05) glowAt(ctx, bx, by, 11, '255,228,140', 1.2 * night);
        pip(ctx, bx, by, 1.9, TB.lemonPale, 0);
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
  /* The price tag: a hand-cut coral card pinned to the counter front (one sprite), the price lettered on it in the sign-writer's
     glyphs: always at one of two sizes, so a new price paints at most a few new glyph sprites. It pops when the price changes. */
  var tag = { v: null, t: 0, s: '' }, TAG_D = ART.mix(TB.coralDeep, TB.ink, 0.5);   // TAG_D: the block shade behind paper letters on deep coral
  function tagArt(q) {
    PT.cast(q, [-20, -11, 24, -12.6, 25, 15, -19.6, 16.6], 0.34, { seed: 3, rag: 1.4 });
    PT.paint(q, [-22.5, -12.6, 21.5, -14.6, 23, 12.4, -21.4, 14], TB.coralDeep, { seed: 61, rag: 0, amp: 0.6, under: TB.coral, ue: 1.5, tracks: 0.3, dir: 0.1 });   // deep coral: paper glyphs hold 5.8:1 on it (3.2:1 on the coral tube, which now only peeks at the cut edge)
    PT.dry(q, [-17, 9.4, -2, 8.8, 17, 8.2], 1.2, TAG_D, { seed: 62, den: 'dry', a: 0.6 });
    pin(q, 0.4, -10.2);
  }
  function priceTag(ctx, env, st, live) {
    var k = 0, z;
    if (tag.v !== st.price || !tag.s) { if (live && tag.v != null && tag.v !== st.price) tag.t = 0.3; tag.v = st.price; tag.s = SS.fmtMoney(st.price).replace(/[^0-9$.,\-]/g, ''); }
    if (live === true) tag.t = Math.max(0, tag.t - (env.dt || 0));
    if (live) { k = env.reduced ? 0 : Math.sin(Math.PI * tag.t / 0.3) * tag.t / 0.3; }
    z = tag.s.length > 5 ? 9.6 : 12.4;
    ctx.save(); ctx.translate(64, -38); ctx.rotate(0.07); if (k) ctx.scale(1 + 0.22 * k, 1 + 0.22 * k);
    kit(ctx, 'ptag', -27, -20, 30, 22, tagArt);
    PT.glyphs(ctx, tag.s, 0.4, 0.6 + z * 0.5, z, { fill: lit(PAPER), block: lit(TAG_D), align: 'center', z: AK.SZ });
    ctx.restore();
  }
  function openArt(q, on) {
    box(q, -30, -262, 4, 20, 2, CHROME); box(q, 26, -262, 4, 20, 2, CHROME);            // hangs on two rods
    slab(q, -44, -246, 88, 28, 8, '#232744', 3, 0.14, 0.4);
    letter(q, 'OPEN', 0, -232, 17, 70, on ? ART.tint(TB.berry, 0.78) : ART.tint(TB.berry, 0.3), on ? TB.berry : ART.shade(TB.berry, 0.5));
  }
  function soldArt(q) {                                      // a coral board, lettered by hand
    PT.cast(q, [-59, -13, 64, -15, 65, 19, -58, 21], 0.34, { seed: 21, rag: 1.6 });
    PT.paint(q, [-62, -16, 61, -18, 62.4, 16, -61, 17.6], TB.coralDeep, { seed: 22, rag: 0, amp: 0.7, under: TB.coral, ue: 1.5, tracks: 0.3, dir: 0.05 });   // the price tag's own card
    letter(q, 'SOLD OUT', 0, 0, 19, 108, PAPER, TAG_D);
  }
  function soldOut(ctx) { ctx.save(); ctx.translate(-12, -112); ctx.rotate(-0.06); kit(ctx, 'sold', -66, -22, 70, 26, soldArt); ctx.restore(); }

  /* ---- the crew, the juicer and the pitcher ------------------------------------------------------------------
     Everything follows state.today: pitcher.brew (0..1) drives the juicing (a few lemons a batch: fetch one, cut it on the board,
     squeeze or press each half, toss the rind; then ice and a stir), serving.p drives the pour and the hand-over. Positions are
     stand units. The vendor works side on, facing the pitcher: the arm on the far side of the body does everything high up
     (so no arm ever crosses the face), the near one works low, at the board. */
  // The two Squeezers (state.settings.squeezer). actors-people.js may lend its own looks as AK.VENDOR_F / AK.VENDOR_M (N16): drawCrew
  // takes those when they are there and these when they are not. Both stand 0.86 tall: V_SH and REACH below are worked out from it.
  var VENDOR = { skin: '#eabf9c', hair: '#b0683a', style: 'pony', wear: 'tee', legs: 'trousers', shirt: TB.lemon, shirt2: TB.lemonPale, pants: TB.skyDeep,
    shoe: PAPER, eye: 0, glasses: null, freckles: true, blush: true, s: 0.86, apron: ART.pig.cream.c, cap: TB.lemon };          // Reka
  var VENDOR_M = { skin: '#b9845c', hair: '#3a2a24', style: 'curly', wear: 'tee', legs: 'trousers', shirt: ART.pig.cream.c, shirt2: TB.paper2, pants: TB.skyDeep,
    shoe: PAPER, eye: 1, glasses: null, freckles: false, blush: true, s: 0.86, apron: TB.lemon, hat: 'capBack', hatCol: TB.lemon };   // Meyer
  // the helper: a little sibling (level 1: the vendor's hair and freckles), then a best friend (level 2)
  var SIB = AK.SIB || { skin: '#eabf9c', hair: '#b0683a', style: 'pigtails', wear: 'stripe', legs: 'trousers', shirt: TB.sky, shirt2: PAPER, pants: TB.skyDeep,
    shoe: PAPER, eye: 2, glasses: null, freckles: true, blush: true, s: 0.72, apron: ART.pig.cream.c, cap: TB.lemon, prop: TB.berry };
  var PAL = AK.BUDDY || { skin: '#b07a4f', hair: '#2b2118', style: 'crop', wear: 'tee', legs: 'trousers', shirt: TB.leaf, shirt2: PAPER, pants: TB.skyDeep,
    shoe: PAPER, eye: 1, glasses: null, freckles: false, blush: true, s: 0.84, apron: ART.pig.cream.c, cap: TB.lemon };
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
    var z = AK.Z, k = sg * Math.max(0.2, Math.abs(face)), a, sy = sh + 0.045 * H, R = 0.292 * H;
    AK.Z = Math.max(AK.Z, AK.SZ);                                      // the customise preview draws bigger than the scene does
    ctx.save(); ctx.translate(x, feet); ctx.scale(k, 1);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    within(0.06 * H, sy, (bx - x) / k, by - feet, R);
    armOf(ctx, l, 0.06 * H, sy, 0, 0, 0.15 * H, 0.145 * H, aw, false, true, KF.x, KF.y, 1); handAt(ctx, l, HAND.x, HAND.y, aw, true);
    at.bx = x + HAND.x * k; at.by = feet + HAND.y;
    rr(ctx, -g.bw + 1.5, hip - 4, g.bw * 2 - 3, 44, 4); ctx.fillStyle = AK.lit(l.pants); ctx.fill();   // legs: the counter hides all but the top of them
    ctx.save(); ctx.translate(0, hip); part(ctx, l, 'T' + lit, -0.3 * H, -0.44 * H, 0.27 * H, 0.25 * H, torsoArt, 'vendor', lit, false);
    ctx.translate(0.012 * H, g.hy - g.hip); hairTails(ctx, r, l.style, l.hair, Math.sin(breath * 0.5) * 0.2, l.prop || '#7a5cff');
    part(ctx, l, expr + lit, -(1.7 * r + 6), -(1.66 * r + 18), 1.75 * r + 5, 2 * r + 4, headArt, 'vendor', expr, lit);
    if (blink && expr === 'smile') AK.lids(ctx, r, l);      // eyelids, as person() draws them (its eyes, its toned skin)
    ctx.restore();
    within(-0.05 * H, sy, (fx - x) / k, fy - feet, R);
    armOf(ctx, l, -0.05 * H, sy, 0, 0, 0.15 * H, 0.145 * H, aw, false, false, KF.x, KF.y, 1); handAt(ctx, l, HAND.x, HAND.y, aw, false);
    at.fx = x + HAND.x * k; at.fy = feet + HAND.y;
    ctx.restore(); AK.Z = z;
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
  var GLASS = CE[0], GLASS_D = ART.mix(CE[0], CE[1], 0.55);
  function vessel(ctx, env, x, y, a, lvl, col, ice, slosh, fizz) {
    var pl = LAY.pl, pw = LAY.pw, ph = LAY.ph, f = LAY.f, w = pw / 2, tw = pl === 1 ? w - 4 : w, t = env.t, red = env.reduced, i, sy, cx, amp, u, n;
    ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(f * (w - 1), -ph * 0.76); ctx.bezierCurveTo(f * (w + 11), -ph * 0.8, f * (w + 11), -ph * 0.26, f * (w - 1), -ph * 0.3);   // the handle
    ctx.strokeStyle = lit(GLASS_D); ctx.lineWidth = 4.2; ctx.stroke();                                    // glass: no line round it, anywhere
    vesselPath(ctx, pl, pw, ph, f); ctx.globalAlpha = 0.62; ctx.fillStyle = lit(GLASS); ctx.fill(); ctx.globalAlpha = 1;
    ctx.save(); vesselPath(ctx, pl, pw, ph, f); ctx.clip(); if (a) ctx.rotate(-a);
    if (lvl > 0.003) {
      rotPt(0, -(ph - 5) * Math.min(1, lvl), a, SPOUT); sy = SPOUT.y; cx = SPOUT.x; amp = red ? 0.5 : slosh;
      ctx.beginPath(); ctx.moveTo(cx - 60, 70); ctx.lineTo(cx - 60, sy);
      for (i = -6; i <= 6; i++) ctx.lineTo(cx + i * 8, sy + Math.sin(t * 5 + i * 1.3) * amp);
      ctx.lineTo(cx + 60, sy); ctx.lineTo(cx + 60, 70); ctx.closePath(); ctx.fillStyle = lit(col); ctx.fill();
      ctx.fillStyle = lit(ART.shade(col, 0.22)); ctx.fillRect(cx + w * 0.42, sy + amp + 2.4, 70, 90);                       // the shade side of the drink
      ctx.beginPath(); for (i = -6; i <= 6; i++) ctx.lineTo(cx + i * 8, sy + Math.sin(t * 5 + i * 1.3) * amp + 1.2);
      ctx.strokeStyle = lit(ART.shade(col, 0.4)); ctx.lineWidth = 1.7; ctx.stroke();                                // the meniscus: a deeper line along the top
      if (lvl > 0.3) slice(ctx, cx - 4, sy * 0.5 + 1 + (red ? 0 : Math.sin(t * 1.1) * 1.2), 4.6);
      if (lvl > 0.1 && !red) {                               // bubbles rising
        ctx.strokeStyle = lit(PAPER); ctx.lineWidth = 1; n = fizz ? 6 : 3;
        for (i = 0; i < n; i++) {
          u = (t * (0.38 + 0.12 * (i % 3)) + i * 0.37) % 1;
          ctx.beginPath(); ctx.arc(cx + (SS.hash(i * 7 + 1) - 0.5) * pw * 0.72 + Math.sin(u * 9 + i) * 1.2, SS.lerp(-3, sy + 3, u), 1 + (i % 3) * 0.45, 0, TAU); ctx.stroke();
        }
      }
      if (ice && lvl > 0.08) {
        ctx.globalAlpha = Math.min(1, lvl * 6);
        for (i = 0; i < ice; i++) {
          ctx.save(); ctx.translate(cx + (i - 1) * 8.5, sy + 1.6 + (red ? 0 : Math.sin(t * 3 + i * 2) * 0.9)); ctx.rotate(0.25 * (i - 1) + (red ? 0 : Math.sin(t * 1.7 + i) * 0.12));
          rr(ctx, -3.4, -3.4, 6.8, 6.8, 1.6); ctx.fillStyle = lit(PAPER); ctx.fill(); ctx.fillStyle = lit(CE[1]); ctx.fillRect(0.6, 0.4, 2.2, 2.4); ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    ctx.fillStyle = lit(PAPER); rr(ctx, -tw + 3.4, -ph + 7, 1.8, ph * 0.44, 0.9); ctx.fill();                  // one sliver of paper down the sunny side
    ctx.fillStyle = lit(GLASS_D); ctx.fillRect(-w + 2.6, -2.2, pw - 5.2, 2.2);                                 // the thick glass of its foot
    if (pl >= 2) {                                           // a lid with a filling hole; the tank wears chrome
      slab(ctx, -w - 1.5, -ph - 4.5, pw + 3, 6, 3, pl === 2 ? SQZ : CHROME, 2.6);
      rr(ctx, f * 2 - 5, -ph - 5.8, 10, 3, 1.5); ctx.fillStyle = INK; ctx.fill();
      if (pl === 3) { ctx.fillStyle = CHROME; ctx.fillRect(-w + 1.5, -6.5, pw - 3, 3.4); ctx.strokeStyle = SHADOW + '.5)'; ctx.lineWidth = 1.2; ctx.strokeRect(-w + 1.5, -6.5, pw - 3, 3.4); }
    } else { ctx.strokeStyle = lit(PAPER); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-tw + 2, -ph + 1.2); ctx.lineTo(tw - 2, -ph + 1.2); ctx.stroke(); }
    ctx.restore();
  }
  /** a lemon half, cut face toward `face` (an angle; -PI/2 = up), squashed by sq as it is squeezed */
  function half(ctx, x, y, face, sq, sc) {
    if (sc <= 0.03) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(face + Math.PI / 2); ctx.scale(sc * (1 + sq * 0.3), sc * (1 - sq * 0.42));
    ctx.beginPath(); ctx.ellipse(0, 0, 6.6, 6, 0, 0, Math.PI); ctx.closePath(); ctx.fillStyle = lit(LE[1]); ctx.fill();          // the rind, dome down: amber where it turns away
    ctx.beginPath(); ctx.ellipse(-1.1, -0.6, 5.6, 5.6, 0, 0.1, Math.PI); ctx.closePath(); ctx.fillStyle = lit(SQZ); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, 6.6, 2.1, 0, 0, TAU); ctx.fillStyle = lit(TB.lemonPale); ctx.fill();                     // the cut face
    ctx.fillStyle = lit(SQZ); ctx.beginPath(); ctx.ellipse(0, 0, 4.4, 1.2, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function knife(ctx, x, y, a, d) {                           // held at (x, y), blade toward angle a (0 = straight down)
    ctx.save(); ctx.translate(x, y); ctx.scale(d, 1); ctx.rotate(a);
    rr(ctx, -2.6, -9, 5.2, 10, 2); ctx.fillStyle = lit(TB.umber); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-2.6, 1); ctx.lineTo(2.6, 1); ctx.lineTo(3, 14); ctx.lineTo(-1.6, 10); ctx.closePath(); ctx.fillStyle = lit(CHROME); ctx.fill();   // metal: stone with cobalt,
    ctx.fillStyle = lit(PAPER); ctx.fillRect(-1.5, 2, 1.3, 7.4); ctx.fillStyle = lit(TB.coolShade); ctx.fillRect(1.5, 1.6, 1.1, 11);                              // one hard paper stripe, one hard violet one
    ctx.restore();
  }
  /** a stream of juice from (x0, y0) down to (x1, y1), w wide */
  function streamTo(ctx, env, x0, y0, x1, y1, w, col) {
    var wob = env.reduced ? 0 : Math.sin(env.t * 31) * 0.7;
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + wob, (y0 + y1) / 2, x1 + wob, y1);
    ctx.strokeStyle = lit(col); ctx.lineWidth = w; ctx.stroke();
    if (w > 2) { ctx.strokeStyle = lit(ART.tint(col, 0.6)); ctx.lineWidth = w * 0.28; ctx.beginPath(); ctx.moveTo(x0 - w * 0.2, y0 + 1); ctx.lineTo(x1 - w * 0.2 + wob, y1 - 2); ctx.stroke(); }
  }
  function droplet(ctx, x, y, r, col) { ctx.beginPath(); ctx.moveTo(x, y - r * 1.8); ctx.quadraticCurveTo(x + r, y - r * 0.3, x, y + r); ctx.quadraticCurveTo(x - r, y - r * 0.3, x, y - r * 1.8); ctx.fillStyle = lit(col); ctx.fill(); }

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
      pip(ctx, jx, hy, 3.2, '#ff9f43', 1.8); pip(ctx, KN.x, KN.y, 5, INK, 0); pip(ctx, KN.x - 1.5, KN.y - 1.6, 1.4, 'rgba(251,244,230,.55)', 0);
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
      if (run && !env.reduced) { ctx.strokeStyle = SHADOW + '.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); arcAt(ctx, ox, ry - 6, 15, Math.PI * 1.1, Math.PI * 1.35); arcAt(ctx, ox, ry - 6, 15, Math.PI * 1.65, Math.PI * 1.9); ctx.stroke(); }
    } else {                                                       // turbo: chrome, a hopper, blinking lights, a big red button
      slab(ctx, x - hw - 3, T, LAY.pw + 6, TOP - T, 7, CHROME, 3, 0.6, 0.35);
      for (i = 0; i < 3; i++) pip(ctx, x - 8 + i * 8, T + 5.5, 2.3, run && (env.reduced || (Math.floor(env.t * 9) + i) % 2) ? ['#ff6257', '#ffd83d', '#35c977'][i] : '#6b7194', 1.2);
      ctx.beginPath(); ctx.arc(x + f * (hw + 3), T + 7, 6 - (run ? 1.5 : 0), f > 0 ? -Math.PI / 2 : Math.PI / 2, f > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.closePath(); inked(ctx, '#ff6257', 2.2);
      if (run && !env.reduced) for (i = 0; i < 2; i++) {            // it puffs as it works
        var u = (env.t * 2.2 + i * 0.5) % 1;
        ctx.globalAlpha = 0.75 * (1 - u); pip(ctx, x - f * (hw + 6 + u * 7), T - 4 - u * 16, 2.5 + u * 3.5, PAPER, 0); ctx.globalAlpha = 1;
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
    var helps = !!up.helper, d = R.face < 0 ? -1 : 1, home = L.home, hx = R.hx == null ? L.hx : R.hx, tap = AK.tapT > 0 ? AK.tapT / TAP : 0;
    var mx = L.ox + f * 3, my = L.oy - 6, dipX = home - f * 11, dipY = TOP + 15, bdX = L.bd - f * 4, bdY = TOP - 11, restY = V_SH + REACH - 2;
    PO.wl = PO.knife = PO.pr = PO.stream = PO.cup = PO.pour = PO.tail = PO.ice = PO.stir = PO.straw = PO.fill = PO.cupA = PO.wipe = 0; HALF[0].on = HALF[1].on = 0;
    PO.run = PO.drip = PO.fizz = false; PO.ring = -1; PO.slosh = 1.2 + 3 * tap; PO.expr = AK.cheerT > 0 ? 'beam' : tap > 0.25 ? 'sour' : 'smile';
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
    if (AK.cheerT > 0 && R.vb < 0) {                                  // a sale: a little fist pump
      k = Math.sin(AK.cheerT / 0.45 * Math.PI);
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
  function drawCrew(ctx, env, up, R, st) {
    var br = env.reduced ? 0 : env.t * 2, red = env.reduced, male = !!(st && st.settings && st.settings.squeezer === 'male');
    var who = male ? AK.VENDOR_M || VENDOR_M : AK.VENDOR_F || VENDOR;                 // the Squeezer the player chose
    if (up.helper) crew(ctx, LAY.hl, R.hx == null ? LAY.hx : R.hx, LAY.hfeet, -1, PO.hbob, br + 2, PO.hfx, PO.hfy, PO.hbx, PO.hby, AK.cheerT > 0 ? 'beam' : 'smile', !red && (env.t + 0.4) % 4.3 < 0.13, H_AT);
    crew(ctx, who, R.vx, V_FEET, R.face, PO.vbob, br, PO.vfx, PO.vfy, PO.vbx, PO.vby, PO.expr, !red && (env.t + 1.3) % 3.7 < 0.13, V_AT);
  }
  /** the pour: the piece from t0 to t1 of a curve that leaves the lip sideways at (x0, y0) and falls into the cup at (x1, y1) */
  function pourStream(ctx, env, x0, y0, x1, y1, t0, t1, w, col) {
    var cx = x1 + (env.reduced ? 0 : Math.sin(env.t * 27) * 0.5), cy = y0 - 1, a = 1 - t0, b = 1 - t1;
    var ax = a * a * x0 + 2 * a * t0 * cx + t0 * t0 * x1, ay = a * a * y0 + 2 * a * t0 * cy + t0 * t0 * y1, bx = b * b * x0 + 2 * b * t1 * cx + t1 * t1 * x1, by = b * b * y0 + 2 * b * t1 * cy + t1 * t1 * y1;
    var mx = a * b * x0 + (a * t1 + t0 * b) * cx + t0 * t1 * x1, my = a * b * y0 + (a * t1 + t0 * b) * cy + t0 * t1 * y1;
    if (t1 - t0 < 0.02) return;
    w *= Math.min(1, 0.45 + (t1 - t0) * 2);
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by);
    ctx.strokeStyle = lit(col); ctx.lineWidth = w; ctx.stroke();
    ctx.strokeStyle = lit(ART.tint(col, 0.6)); ctx.lineWidth = w * 0.3; ctx.beginPath(); ctx.moveTo(ax, ay - w * 0.22); ctx.quadraticCurveTo(mx, my - w * 0.22, bx - w * 0.2, by); ctx.stroke();
  }
  /* The still things on the counter, each one sprite, drawn with the counter top at y 0: the stack of paper cups, the brass bell, the
     cutting board and the tip pot. Gouache: flat shapes, the form turned to its shade on the lower right, no line round anything. */
  function cupsArt(q) {
    for (var i = 4, y; i >= 0; i--) {                         // nested: each cup stands in the one below, so the lowest is painted last
      y = -i * 3.5;
      PT.paint(q, [-6.6, y - 17, 6.8, y - 17.2, 5, y, -4.8, y + 0.1], PAPER, { seed: 130 + i, rag: 0, amp: 0.3, tracks: 0, turn: 0.3 });
      q.fillStyle = PT.shaded(PAPER, 0.9); q.fillRect(-6.2, y - 14.6, 12.4, 0.9);                                  // under its rolled lip
    }
    PT.paint(q, [-5.7, -9.6, 5.9, -9.8, 5.4, -4.4, -5.2, -4.2], TB.lemon, { seed: 137, rag: 0, amp: 0.3, tracks: 0, turn: 0.5 });   // the band on the one you can see
  }
  function bellArt(q) {
    var p = [], i, a;
    for (i = 0; i <= 8; i++) { a = Math.PI * i / 8; p.push(-Math.cos(a) * 8.6, -2.8 - Math.sin(a) * 10.6); }
    q.fillStyle = TB.goldDeep; q.fillRect(-1.6, -16.4, 3.2, 3.6);                                                  // the button
    PT.paint(q, p, TB.gold, { seed: 140, rag: 0, amp: 0.25, tracks: 0, turn: 0.62, shade: TB.goldDeep, soft: true });
    PT.paint(q, [-10, -3, 10, -3.2, 10.2, 0, -10.2, 0], TB.umber, { seed: 141, rag: 0, amp: 0.3, tracks: 0.2 });
    q.fillStyle = PAPER; q.beginPath(); q.ellipse(-3.9, -8.6, 1.3, 2.9, 0.5, 0, TAU); q.fill();                    // one glint
  }
  function boardArt(q) {
    PT.paint(q, [-15.5, -1.9, 15.5, -2.1, 15.3, 0.2, -15.3, 0.2], ART.mix(OCHRE, ART.pig.ochre.d, 0.55), { seed: 150, rag: 0, amp: 0.3, tracks: 0.3 });
    PT.paint(q, [-14, -4.5, 14.4, -4.8, 15.6, -1.9, -15.6, -1.7], ART.tint(OCHRE, 0.25), { seed: 151, rag: 0, amp: 0.3, under: OCHRE, ue: 1, tracks: 0.3 });
  }
  function coin(q, x, y, lean) {
    q.save(); q.translate(x, y); q.rotate(lean || 0);
    q.fillStyle = TB.goldDeep; q.beginPath(); q.ellipse(0.25, 0.75, 4.3, 1.6, 0, 0, TAU); q.fill();
    q.fillStyle = TB.gold; q.beginPath(); q.ellipse(0, 0, 4.3, 1.55, 0, 0, TAU); q.fill();
    q.restore();
  }
  var PILE = [[0.5, -1.6, 0.04], [-2.6, -3.4, -0.1], [3, -3.6, 0.12], [0.2, -5.6, 0], [-1, -7.6, -0.16], [2.2, -9.2, 0.1], [-2.4, -10.6, 0.06]];
  /** the tip pot: lv 0 a saucer (no Tip jar bought), 1 a glass jar, 2 a bigger jar with its label; n 0..4 = how full (today.tipPot) */
  function potArt(q, lv, n) {
    var k = [0, 1, 2, 4, 7][n], i, w = lv >= 2 ? 9.4 : 7.6, h = lv >= 2 ? 25 : 19;
    if (!lv) {                                                // a china saucer: its foot, its rim seen from just above
      PT.paint(q, [-4.6, -1.6, 4.8, -1.7, 4, 0.1, -3.8, 0.1], CE[1], { seed: 160, rag: 0, amp: 0.2, tracks: 0 });
      PT.paint(q, [-10, -3.6, -7, -4.6, 7.4, -4.8, 10.2, -3.7, 6, -1.3, -5.8, -1.2], CE[0], { seed: 161, rag: 0, amp: 0.25, tracks: 0, turn: 0.5, soft: true });
      for (i = 0; i < Math.min(k, 4); i++) coin(q, PILE[i][0] * 1.2, PILE[i][1] - 2.6 + (i === 3 ? 1.4 : 0), PILE[i][2]);
    } else {
      q.globalAlpha = 0.6; PT.paint(q, [-w + 1, -h, w - 1, -h - 0.2, w, -h + 4, w, 0, -w, 0, -w, -h + 4], CE[0], { seed: 162, rag: 0, amp: 0.3, tracks: 0, soft: true }); q.globalAlpha = 1;
      q.fillStyle = ART.mix(CE[0], CE[1], 0.55); q.fillRect(-w + 1.2, -1.9, w * 2 - 2.4, 1.9); q.fillRect(-w + 0.6, -h - 1.4, w * 2 - 1.2, 1.7);   // thick glass at the foot and the rim
      q.save(); q.beginPath(); q.rect(-w + 1.2, -h, w * 2 - 2.4, h - 1.9); q.clip();
      for (i = 0; i < k; i++) coin(q, PILE[i][0] * (lv >= 2 ? 1.35 : 1), PILE[i][1] - 1.2, PILE[i][2]);
      q.restore();
      if (lv >= 2) { PT.paint(q, [-7, -h + 5, 7.2, -h + 4.4, 7.4, -h + 12, -6.8, -h + 12.6], TB.kraft, { seed: 163, rag: 0, amp: 0.3, tracks: 0.15 }); PT.text(q, 'TIPS', 0.2, -h + 10.6, { size: 4.8, fill: TB.ink, block: 0, align: 'center', seed: 4 }); }
      q.fillStyle = PAPER; rr(q, -w + 2.4, -h + 3.5, 1.4, h * 0.5, 0.7); q.fill();                                   // the sliver of paper down the sunny side
    }
    if (n > 0) { q.fillStyle = PAPER; q.beginPath(); q.ellipse(-1.2, (lv ? -1.2 : -3.8) + PILE[Math.min(k, lv ? 7 : 4) - 1][1] - 0.4, 1.1, 0.4, -0.2, 0, TAU); q.fill(); }   // one glint, on the top coin
  }
  function potFill(v) { return !(v > 0) ? 0 : v < 1 ? 1 : v < 3 ? 2 : v < 8 ? 3 : 4; }
  /* On the counter: the cups, bell, tip pot and board, the juicer, the pitcher, and whatever is in the crew's hands. */
  function drawCounterTop(ctx, env, st, up, fl, R, today) {
    var L = LAY, f = L.f, hw = L.pw / 2, q, red = env.reduced, col = fl.color, surf = TOP - (L.ph - 5) * Math.min(1, PO.lvl), i, h, c, k, x, y, e;
    ctx.save(); ctx.translate(0, TOP);
    put(ctx, kit(null, 'cups', -9, -34, 9, 2, cupsArt), L.stack);
    ctx.save(); ctx.translate(L.bell, 0); if (AK.bellT > 0 && !red) ctx.rotate(Math.sin(AK.bellT * 26) * 0.5 * AK.bellT);
    put(ctx, kit(null, 'bellg', -12, -19, 12, 2, bellArt)); ctx.restore();
    if (AK.bellT > 0.5 && !red) { ctx.strokeStyle = lit(TB.pencil); ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.beginPath(); arcAt(ctx, L.bell, -8, 15, Math.PI * 1.12, Math.PI * 1.36); arcAt(ctx, L.bell, -8, 15, Math.PI * 1.64, Math.PI * 1.88); ctx.stroke(); }
    i = up.tipjar >= 2 ? 2 : up.tipjar ? 1 : 0; q = potFill(today && today.tipPot);
    if (R === RIG) potT = Math.max(0, potT - (env.dt || 0));
    k = R === RIG && !red && potT > 0 ? Math.sin(Math.PI * potT / 0.3) * potT / 0.3 : 0;
    ctx.save(); ctx.translate(L.tip, 0); if (k) ctx.scale(1 + 0.14 * k, 1 + 0.2 * k);
    put(ctx, kit(null, 'pot' + i + q, -12, -30, 12, 2, potArt, i, q)); ctx.restore();
    if (L.jl < 3) put(ctx, kit(null, 'boardg', -17, -6, 17, 2, boardArt), L.bd);
    ctx.restore();
    if (PO.knife === 1) knife(ctx, L.bd + f * 13, TOP - 4.6, f * 1.45, 1);
    if (PO.wipe > 0.05) { rr(ctx, V_AT.fx - 6, V_AT.fy + 2, 12, 6, 2.5); ctx.fillStyle = lit(PT.shaded(PAPER, 0.8)); ctx.fill(); rr(ctx, V_AT.fx - 6, V_AT.fy + 1.6, 10.6, 4.8, 2.4); ctx.fillStyle = lit(PAPER); ctx.fill(); }   // the cloth
    if (L.jl >= 2) juicer(ctx, env, PO.pr, PO.run);
    if (PO.stir === 1) { limb(ctx, V_AT.bx, V_AT.by - 3, PO.spx, PO.spy, 2.6, WOOD); ctx.beginPath(); ctx.ellipse(PO.spx, PO.spy, 3.6, 2.4, 0.4, 0, TAU); ctx.fillStyle = WOOD; ctx.fill(); }
    if (PO.stream > 0.1) {
      streamTo(ctx, env, PO.sfx, PO.sfy, PO.sfx, surf, PO.stream, col);
      if (!red) for (i = -1; i <= 1; i += 2) { k = (env.t * 3.3 + (i + 1) * 0.31) % 1; droplet(ctx, PO.sfx + i * (2 + 5 * k), surf - 7 * Math.sin(Math.PI * k), 1.4 * (1 - k * 0.5), col); }   // it splashes where it lands
    }
    vessel(ctx, env, PO.bx, PO.by, PO.a, PO.lvl, col, PO.iceN, PO.slosh, PO.fizz);
    // lemons, halves, the knife in hand, ice on its way (anything below the counter top is behind the counter)
    ctx.save(); ctx.beginPath(); ctx.rect(-400, -600, 800, 600 + TOP + 1); ctx.clip();
    if (PO.wl) { x = PO.wl === 2 ? V_AT.bx : PO.wx; y = PO.wl === 2 ? V_AT.by - 4.5 : PO.wy; lemonShape(ctx, x, y, 7, 5.6, PO.wr); ctx.fillStyle = lit(TB.leafDeep); ctx.beginPath(); ctx.arc(x + 6.4 * Math.cos(PO.wr), y + 6.4 * Math.sin(PO.wr), 1.5, 0, TAU); ctx.fill(); }
    for (i = 0; i < 2; i++) { h = HALF[i]; if (h.on) half(ctx, h.h ? V_AT.bx + h.x : h.x, h.h ? V_AT.by + h.y : h.y, h.f, h.sq, h.sc); }
    if (PO.knife === 2) knife(ctx, V_AT.fx, V_AT.fy + 2, PO.ka, 1);
    if (PO.ice) for (q = 0; q < 3; q++) {
      c = ICE[q];
      if (c.s >= 0 && c.s < 1) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.s * 4); rr(ctx, -4, -4, 8, 8, 2); ctx.fillStyle = lit(PAPER); ctx.fill(); ctx.fillStyle = lit(CE[1]); ctx.fillRect(0.6, 0.4, 2.6, 2.8); ctx.restore(); }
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
    if (AK.tapT > 0 && !red) {                                  // a tap: juice flies at once, from the lemon, the juicer or the cup
      k = 1 - AK.tapT / TAP; x = R.vb >= 0 ? L.ox : PO.cup ? PO.cupX : L.px; y = R.vb >= 0 ? L.rim - 4 : PO.cup ? PO.cupY - 19 : L.rim - 2; e = 1 - (1 - k) * (1 - k);
      ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      for (q = 0; q < 6; q++) { var an = -Math.PI / 2 + (q - 2.5) * 0.44; droplet(ctx, x + Math.cos(an) * 30 * e, y + Math.sin(an) * 27 * e + 40 * k * k, 2.5 * (1 - k * 0.45), col); }
      ctx.globalAlpha = 1;
    }
    if (PO.ring >= 0) {                                    // batch progress, and a nudge to tap the stand
      x = L.home + f * 36; y = -150; k = SS.clamp(PO.ring, 0, 1);
      if (!red) { ctx.strokeStyle = 'rgba(245,205,85,' + (0.45 + 0.45 * Math.sin(env.t * 6)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 17.5 + Math.sin(env.t * 6) * 1.6, 0, TAU); ctx.stroke(); }
      pip(ctx, x + 1, y + 1.8, 12.5, SHADOW + '.34)', 0); pip(ctx, x, y, 12.5, PAPER, 0);   // a paper chip with a hard shadow: no ring
      ctx.strokeStyle = ART.pal.inkFaint; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke();
      ctx.lineCap = 'round'; ctx.strokeStyle = TB.leafDeep; ctx.beginPath(); ctx.arc(x, y, 8, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, k)); ctx.stroke();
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
    ctx.fillStyle = 'rgba(251,244,230,' + (0.42 * wet) + ')';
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
    var s = view.laneScale(W.STAND_LANE), x = view.toX(W.STAND_X), y = view.laneY(W.STAND_LANE), k = AK.tapT > 0 ? 1 - AK.tapT / TAP : AK.pokeT > 0 ? 1 - AK.pokeT / 0.16 : -1;
    // a tap lands at once: squashed on the very first frame, then it springs back through a small stretch
    var squash = k < 0 || env.reduced ? 0 : (AK.tapT > 0 ? 0.07 : 0.035) * Math.exp(-3.2 * k) * Math.cos(k * 7.4) * (1 - k);
    var m = ctx.getTransform ? ctx.getTransform() : null;
    AK.SZ = zOfPx(s * (m ? m.a : view.dpr || 1)); AK.light(env, view.dpr || 1);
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

  /** the sign and the price tag once more, over a walker in front of the stand (the caller clips to the walker's strip) */
  AK.signOver = function (ctx, view, env) {
    var st = SS.state, s = view.laneScale(W.STAND_LANE);
    ctx.save(); ctx.translate(view.toX(W.STAND_X), view.laneY(W.STAND_LANE)); ctx.scale(s, s);
    signBoard(ctx, env, standLook(st), (st && st.upgrades) || NOUP, SS.light(env.dayT).night);
    if (st) priceTag(ctx, env, st, 1);                       // 1: it pops with the tag below but does not run its clock again
    ctx.restore();
  };

  /* The whole stand at the origin. today: the live day (null in the customise preview); live: the scene's own
     animation state may be read (false for the preview, which must not disturb the scene). SZ is set by the caller. */
  function standRig(ctx, env, st, look, dl, vr, today, live) {
    var up = (st && st.upgrades) || NOUP, tier = TIER[SS.clamp(up.stand | 0, 0, 3)], hw = W.STAND_W / 2, LT = SS.light(env.dayT), night = LT.night;
    var fl = DATA.byId(DATA.flavors, (st && st.flavor) || 'classic') || DATA.flavors[0], wet = env.weather ? env.weather.wet || 0 : 0;
    var paint = opt('paint', look.paint), trim = opt('trim', look.trim), P = placeProps(up, look, dl, vr, live && st && st.dog), c = COL, e, x;
    c.body = paint && paint.color || tier.body; c.pattern = paint && paint.pattern; c.painted = !!(paint && paint.color);
    c.goldLip = c.pattern === 'gold' && !(trim && trim.color);
    c.lip = trim && trim.color || (paint && paint.color ? ART.shade(paint.color, 0.32) : tier.top);
    c.trim = trim && trim.color || (paint && paint.color ? ART.shade(paint.color, 0.6) : tier.trim);
    c.post = trim && trim.color || tier.trim; c.key = '|' + (paint ? paint.id : '') + '|' + (trim ? trim.id : '');
    c.crate = (up.stand | 0) <= 1 && !c.pattern && !c.painted; c.tc = trim && trim.color ? tube(trim.color) : null;   // the gouache crate (the other tiers are repainted next)
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (has(look, 'balloons')) AK.balloons(ctx, env);
    if (P.coolerX != null) { ART.shadow(ctx, P.coolerX + 23, 1, 50, env); e = kit(null, 'cool' + (up.cooler | 0), -5, -66, 51, 3, AK.coolerArt, up.cooler | 0); ctx.save(); ctx.translate(P.coolerX, 0); wetTwin(ctx, e, wet); put(ctx, e); ctx.restore(); }
    if (P.speakerX != null) AK.speaker(ctx, env, P.speakerX, up.speaker | 0, wet);
    if (P.sandwichX != null) { ART.shadow(ctx, P.sandwichX + 30, 1, 62, env); e = kit(null, 'sand' + (P.sandwichX > 0), -2, -68, 62, 3, AK.sandwichArt, P.sandwichX > 0); ctx.save(); ctx.translate(P.sandwichX, 0); wetTwin(ctx, e, wet); put(ctx, e); ctx.restore(); }
    if (P.plantX != null) AK.lemonTree(ctx, env, P.plantX, wet);
    if (P.menuX != null) AK.menuBoard(ctx, env, P.menuX, st, fl, wet);
    if (P.cutoutX != null) AK.cutout(ctx, env, P.cutoutX);
    if (P.fountainX != null) AK.fountain(ctx, env, P.fountainX, fl);
    if (P.statueX != null) AK.statue(ctx, env, P.statueX, night);
    if (P.costumeX != null) AK.costume(ctx, env, P.costumeX, live ? suitWave : 0.5 + 0.5 * Math.sin(env.t * 0.7), P.costumeX > 0 ? -1 : 1);
    if ((up.sign | 0) >= 3) {                                // neon OPEN sign, glows after dark
      if (night > 0.3) glowAt(ctx, 0, -232, 90, '255,93,143', (0.6 + (env.reduced ? 0 : 0.06 * Math.sin(env.t * 11))) * night);
      kit(ctx, 'open' + (night > 0.3 ? 1 : 0), -48, -264, 48, -214, openArt, night > 0.3);
    }
    var hang = shadeOf(ctx, env, up, look, c, wet), strings = has(look, 'bunting') || has(look, 'lights');
    if (strings && hang.poles) { e = kit(null, 'pole' + c.post, -4, -184, 4, -74, poleArt, c.post); wetTwin(ctx, e, wet, -hang.x); wetTwin(ctx, e, wet, hang.x); put(ctx, e, -hang.x); put(ctx, e, hang.x); }
    layout(up, look);
    if (night > 0.05 && hang.kind) PT.dab(ctx, TB.warmLight, -LAY.f * 14, hang.drip - 30, 250, 60, 0.35 * night);   // the stand's lamp on the underside of its shade and on the cloth above: after dark the awning is the brightest thing on the street
    AK.lamp(ctx, env, night, hang, c.post);
    var R = live ? RIG : IDLE;
    if (!live) { IDLE.vx = LAY.home; IDLE.hx = LAY.hx; }
    if (live) stepRig(env.dt, st, up);
    posePlan(env, st, today, R, up);
    if (live) { R.tx = PO.vxT; R.tf = PO.faceT; R.htx = PO.hxT; R.lvl += (PO.lvl - R.lvl) * (1 - Math.exp(-(env.dt || 0) * 16 * ((st && st.settings && st.settings.speed) || 1))); PO.lvl = R.lvl; handsOver(env, st, today); }
    if (LAY.jl === 1) juicer(ctx, env, PO.pr, PO.run);   // the hand press's lever comes out to the vendor's hand: behind them, so it never crosses a face
    drawCrew(ctx, env, up, R, st);
    if (has(look, 'bunting')) AK.bunting(ctx, env, hang.x, hang.y);
    if (has(look, 'lights')) AK.fairyLights(ctx, env, hang.x, hang.y + (has(look, 'bunting') ? 5 : 0), night);
    if (wet > 0.05) wetTwin(ctx, kit(null, 'ctr' + SS.clamp(up.stand | 0, 0, 3) + c.key, -hw - 12, -86, hw + 12, 18, counterArt, SS.clamp(up.stand | 0, 0, 3), c), wet);
    counter(ctx, env, up, c, night);
    if (wet > 0.05) wetTop(ctx, wet);
    if (has(look, 'flowers')) AK.flowerBoxes(ctx, env, up);
    signBoard(ctx, env, look, up, night);
    if (st) priceTag(ctx, env, st, live);
    if (look.layout === 'showcase') put(ctx, kit(null, 'show', -32, -32, 32, 2, AK.showcaseArt), 8);
    if (P.tuck) { ctx.save(); ctx.translate(-126, 0); ctx.scale(0.72, 0.72); put(ctx, kit(null, 'cool' + (up.cooler | 0), -5, -66, 51, 3, AK.coolerArt, up.cooler | 0)); ctx.restore(); }
    var fr = st && st.franchise;
    if (fr && fr.level >= 1) AK.plaque(ctx, env, (fr.level | 0) + 1, fr.level | 0);
    if (wet > 0.05) drips(ctx, env, wet, hang);
    drawCounterTop(ctx, env, st, up, fl, R, today);
    if (night > 0.05) PT.dab(ctx, TB.warmLight, -LAY.f * 40, -140, 160, 120, 0.35 * night);   // the lamp's pool on the crew, the counter and the shade: paint, never added light
    else if (LT.warm > 0.4) PT.dab(ctx, TB.warmLight, -70, -120, 120, 96, 0.14 * (LT.warm - 0.4));   // golden hour catches the sunny side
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
    AK.SZ = zOfPx(s * (m ? m.a : window.devicePixelRatio || 1)); AK.light(env, window.devicePixelRatio || 1);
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
      ctx.beginPath(); ctx.ellipse(x + 0.8 * s, y + 0.9 * s, wd, 10 * s, 0, 0, TAU); ctx.fillStyle = lit(TB.goldDeep); ctx.fill();               // its edge, away from the sun
      ctx.beginPath(); ctx.ellipse(x, y, wd, 10 * s, 0, 0, TAU); ctx.fillStyle = lit(TB.gold); ctx.fill();
      if (Math.abs(k) > 0.5) { ctx.beginPath(); ctx.ellipse(x + wd * 0.08, y + 0.6 * s, wd * 0.56, 5.8 * s, 0, 0, TAU); ctx.fillStyle = lit(ART.mix(TB.gold, TB.goldDeep, 0.35)); ctx.fill(); }
      ctx.fillStyle = lit(PAPER); ctx.beginPath(); ctx.ellipse(x - wd * 0.4, y - 4.6 * s, Math.max(0.6, wd * 0.16), 2.2 * s, 0.5, 0, TAU); ctx.fill();
    }
  }

  // lent to the other actors files
  AK.NOUP = NOUP; AK.PROP_W = PROP_W; AK.UMB_X = UMB_X; AK.LAY = LAY; AK.droplet = droplet; AK.drawStand = drawStand;
  AK.drawStandPreview = drawStandPreview; AK.drawTips = drawTips;
})();
