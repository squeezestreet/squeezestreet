/* Squeeze Street — actors-show.js: the perfect-squeeze meter and the Golden Bell Parade (band, group mates, gold aura, friend hearts).
 * One of the actors files (index.html loads them in this order: actors-kit, actors-people, actors-stand, actors-decor,
 * actors-dex, actors-show, actors-npc, actors). They share one object, SS.ActorKit, called AK in every file: how is at the top of actors.js. */
(function () {
  'use strict';
  var SS = window.SS, AK = SS.ActorKit;
  // borrowed from actors-kit.js
  var W = AK.W, DATA = AK.DATA, INK = AK.INK, TAU = AK.TAU, ART = AK.ART, rr = AK.rr, star = AK.star, oval = AK.oval, dot = AK.dot;
  var heartPath = AK.heartPath, pill = AK.pill, inkText = AK.inkText, SQZ = AK.SQZ, BAGEL = AK.BAGEL, fitText = AK.fitText, glowAt = AK.glowAt;
  var inked = AK.inked, goldFill = AK.goldFill, sweep = AK.sweep, glints = AK.glints, noteGlyph = AK.noteGlyph;
  // borrowed from actors-people.js
  var SKIN = AK.SKIN, HAIR = AK.HAIR, lookOf = AK.lookOf, stepLen = AK.stepLen, LAST = AK.LAST, person = AK.person, O = AK.O, figure = AK.figure;
  var inLine = AK.inLine;
  // borrowed from actors-stand.js
  var NOUP = AK.NOUP;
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
  AK.COVER = '#hud > *, #banner-root > *, #toast-root > *, #coach-root > :not(.coach-ring), #daybar .daybar-float';
  /** the top (scene px) of the highest HUD piece, banner, toast or coach tip over this box, or null when it is clear */
  function coverTop(x0, y0, x1, y1) {
    if (typeof document === 'undefined' || !document.querySelectorAll) return null;
    sceneEl = sceneEl || document.getElementById('scene');
    var b = sceneEl ? sceneEl.getBoundingClientRect() : ZERO, els = document.querySelectorAll(AK.COVER), i, q, top = null;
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
  var BAND = { on: false, start: 0, len: 14, x: 0, y: 0, top: 0, vis: false }; AK.goldT = 0; AK.goldOn = false; AK.friendT = 0;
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
    return { skin: SKIN[(i * 3 + 1) % SKIN.length], hair: HAIR[(i * 5) % 8], style: i % 3 ? 'crop' : 'side', wear: 'jacket', shirt: major ? '#f4f6ff' : '#d83a30', build: [1, 2, 1, 0, 1, 1, 2, 1][i],
      shirt2: '#ffd83d', pants: major ? '#d83a30' : '#2f3a6b', shoe: '#ffffff', eye: i % 4, blush: i % 2 === 0, s: major ? 1.04 : 0.97 };
  });
  var bandPole = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  SS.on('parade:start', function (p) {
    var td = SS.state && SS.state.today;
    BAND.on = true; BAND.start = td ? td.clock : 0; BAND.len = (p && p.len) || (DATA.parade && DATA.parade.len) || 14;
  });
  SS.on('ring:special', function (p) { if (p && p.id === 'golden') AK.goldOn = true; if (p && p.id === 'friend') AK.friendT = 14; });
  SS.on('ring:end', function (p) { if (p && p.id === 'golden') AK.goldOn = false; });
  SS.on('phase', function () { BAND.on = false; AK.goldOn = false; AK.friendT = 0; });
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
  var groupLab = {}; AK.groupW = {};
  function groupBadge(ctx, env, c, x, cy, s) {
    var txt = groupLab[c.qty] || (groupLab[c.qty] = 'x' + (c.qty | 0)), fs = Math.round(15 * Math.max(0.8, s)), w;
    ctx.font = fs + 'px ' + BAGEL; w = (AK.groupW[txt + fs] || (AK.groupW[txt + fs] = ctx.measureText(txt).width)) + 18;   // measured once per label and size
    var y = cy - fs * 0.7 + (env.reduced ? 0 : Math.sin(env.t * 5 + c.id) * 1.5);
    pill(ctx, x, y, w + fs, fs * 1.5, '#ffd83d');
    dot(ctx, x - w / 2 - fs * 0.1, y, fs * 0.42, '#ff6257', 2);            // a little cup count dot
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    inkText(ctx, txt, x + fs * 0.25, y + 1, '#ffffff', Math.max(3, fs * 0.3));
    return y - fs * 0.8;
  }
  function drawGold(ctx, view, env) {
    if (!(AK.goldT > 0.01)) return;
    var s = view.laneScale(W.STAND_LANE), x = view.toX(W.STAND_X), y = view.laneY(W.STAND_LANE), p = env.reduced ? 0 : Math.sin(env.t * 3);
    ctx.save(); ctx.globalAlpha = AK.goldT;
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

  // lent to the other actors files
  AK.MT = MT; AK.drawMeter = drawMeter; AK.BAND = BAND; AK.friendHearts = friendHearts; AK.drawBand = drawBand; AK.drawMates = drawMates;
  AK.groupBadge = groupBadge; AK.drawGold = drawGold;
})();
