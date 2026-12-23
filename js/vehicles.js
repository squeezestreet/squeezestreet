/* Squeeze Street — vehicles.js: the food truck (in the street scene and on campaign postcards) and Mom's car.
 *   SS.Vehicles.drawTruck(ctx, look, opts)   side view, origin on the ground under the middle, facing +x, ~360 units long.
 *       look = state.custom.truck (missing fields fall back to DATA.customDefaults().truck)
 *       opts { open 0..1 (awning, default 1), driving 0..1, wheel radians, night 0..1, warm 0..1 (golden hour), wet 0..1 (rain),
 *              t seconds, price, vendor bool, driver bool, pitch radians (suspension, nose down is positive), honk 0..1 (one beat of the horn),
 *              env (SS.env, for the shadow; left out = plain daylight), reduced }
 *   SS.Vehicles.drawCar(ctx, opts)           Mom's family car, same conventions, ~265 long;
 *       opts { wheel, door 0..1, driver bool, driving 0..1, night, wet, t, pitch, env, reduced }
 *   SS.Vehicles.drawPostcard(ctx, w, h, cityId, t, look, opts)   (js/vehicles-postcards.js) a live scene of the truck in a city
 *       opts { status 'trading'|'travelling'|'parked' (default: read from the state), weather {type}, reduced }
 *   SS.Vehicles.update / draw (called by render.js between the actors and the front props): the truck parked by the
 *       stand at home, its departure and return, and Mom's grocery run.
 */
/* Painted in the look of Maple Street (SS.Paint): every built thing is baked once into a sprite (its shapes of opaque paint,
 * their brushed edges, the tooth), keyed by its look and the size it is drawn at, re-lit by the hour with Paint.tone, and
 * blitted each frame. What moves (wheels, awning, toppers, doors, people, lamps) is a sprite under a transform or a plain
 * cut fill. No outline anywhere, no font on the truck, no gradient made in a frame. */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, DATA = SS.DATA, ART = SS.ART, PAL = ART.pal, PIG = ART.pig, P = SS.Paint, H = P.H, TAU = Math.PI * 2;
  var mix = ART.mix, tint = ART.tint, clamp = SS.clamp, lerp = SS.lerp, hash = SS.hash;
  var PAPER = PAL.paper, ST = ART.tones('stone'), CE = ART.tones('cobalt'), WO = ART.tones('wood'), DARK = ART.tones('shade')[2], VIOLET = PAL.coolShade, UNDER = PIG.ochre.c;
  // materials: the same tyre, metal and glass as the cars of Maple Street (backdrops-kit.js)
  var TYRE = mix(PAL.umber, PAL.indigo, 0.5), METAL = ST[1], METAL_LO = mix(ST[1], PAL.indigo, 0.4), CABIN = DARK, LAMP = PAL.warmLight, SMOKE = mix(PAL.paper2, PAL.asphalt, 0.35);
  var SLATE = mix(PIG.viridian.d, PAL.indigo, 0.45), PAPER_SH = mix(PAPER, PIG.shade.c, 0.5), GOLD_SH = mix(PAL.gold, PAL.goldDeep, 0.55);
  var SHEEN = ART.alpha(PAPER, 0.3), GLINT = ART.alpha(PAPER, 0.6);

  /* ------------------------------------------------------------------ drawing kit (world units) */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function fr(ctx, x, y, w, h, r, col) { rr(ctx, x, y, w, h, r); ctx.fillStyle = col; ctx.fill(); }
  function rect(ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }
  function poly(ctx, p, col) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.closePath(); if (col) { ctx.fillStyle = col; ctx.fill(); } }
  function disc(ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); }
  function line(ctx, x1, y1, x2, y2, col, lw) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); }
  function lum(hex) { var n = parseInt(hex.slice(1, 7), 16); return (0.3 * (n >> 16 & 255) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255)) / 255; }
  /** a rectangle cut by hand: every corner up to j / 2 off (a plain crisp fill: metal, frames, lamps) */
  function quad(g, x, y, w, h, c, sd, j) {
    j = j == null ? 0.6 : j; g.fillStyle = c; g.beginPath();
    g.moveTo(x + (H(sd, 1) - 0.5) * j, y + (H(sd, 2) - 0.5) * j); g.lineTo(x + w + (H(sd, 3) - 0.5) * j, y + (H(sd, 4) - 0.5) * j);
    g.lineTo(x + w + (H(sd, 5) - 0.5) * j, y + h + (H(sd, 6) - 0.5) * j); g.lineTo(x + (H(sd, 7) - 0.5) * j, y + h + (H(sd, 8) - 0.5) * j); g.fill();
  }
  /** BAKE. a cut shape: plain paint, a clean edge, the hand's wobble */
  function cut(g, pts, col, sd, amp) { return P.paint(g, pts, col, { seed: sd, ragPx: 0, amp: amp == null ? 0.5 : amp, tracks: 0 }); }
  /** a customisation colour as a tube of gouache: white is paper, the darkest is ink, the rest lose their neon */
  var gouM = {};
  function gou(c) {
    var s = String(c || '').toLowerCase(), l;
    if (gouM[s]) return gouM[s];
    if (!/^#[0-9a-f]{6}$/.test(s)) return PAPER;
    l = lum(s);
    return (gouM[s] = l > 0.93 ? PAPER : l < 0.2 ? PAL.ink : mix(s, PAL.kraft, 0.22));
  }

  /* ---- the sprite bank: bake once, blit per frame ---- */
  var bank = {}, bankN = 0, LP = null, SC = 0, tlM = {}, tlK = '';
  function scaleOf(ctx) { var m = ctx.getTransform(); return Math.sqrt(m.a * m.a + m.b * m.b) || 1; }
  /** a live colour under the hour's light (the baked sprites get the same from Paint.tone) */
  function tl(c) {
    if (!LP || !LP.mul) return c;
    if (tlK !== LP.key) { tlM = {}; tlK = LP.key; }
    var v = tlM[c], a, b;
    if (v) return v;
    a = parseInt(c.slice(1, 7), 16); b = parseInt(LP.mul.slice(1, 7), 16);
    v = '#' + (0x1000000 + (((a >> 16) * (b >> 16) / 255) << 16) + ((((a >> 8) & 255) * ((b >> 8) & 255) / 255) << 8) + (((a & 255) * (b & 255) / 255) | 0)).toString(16).slice(1);
    if (LP.liftA > 0) v = mix(v, LP.lift, LP.liftA);
    return (tlM[c] = v);
  }
  /** the picture `fn(g)` paints in the box (x0, y0, w, h) of the caller's units, drawn there: baked the first time it is
      asked for at this size, toned for the light LP when that changes */
  function spr(ctx, key, x0, y0, w, h, fn) {
    var q = clamp(Math.ceil((SC || scaleOf(ctx)) * 8) / 8, 0.25, 4), k = key + '@' + q, e = bank[k], g, keep = LP, dpr = (SS.view && SS.view.dpr) || 1, src;
    if (!e) {
      if (++bankN > 72) { for (g in bank) { bank[g].c.width = 0; if (bank[g].t) bank[g].t.width = 0; } bank = {}; bankN = 1; }
      e = bank[k] = { c: document.createElement('canvas'), t: null, tk: '' };
      e.c.width = Math.ceil(w * q); e.c.height = Math.ceil(h * q);
      g = e.c.getContext('2d'); g.setTransform(q, 0, 0, q, -x0 * q, -y0 * q); g.lineJoin = g.lineCap = 'round';
      LP = null; P.begin(g, q, x0, dpr);
      try { fn(g); P.tooth(g, 0.42); } finally { P.end(); LP = keep; }
    }
    src = e.c;
    if (LP && (LP.mul || LP.liftA > 0)) {
      if (e.tk !== LP.key) {
        if (!e.t) { e.t = document.createElement('canvas'); e.t.width = e.c.width; e.t.height = e.c.height; }
        g = e.t.getContext('2d'); P.begin(g, q, x0, dpr);
        try { P.tone(g, e.c, LP, 1); } finally { P.end(); }
        e.tk = LP.key;
      }
      src = e.t;
    }
    ctx.drawImage(src, x0, y0, e.c.width / q, e.c.height / q);
  }

  var sprites = {};
  /** a soft round dab, painted once per colour (never shadowBlur or a gradient per frame): 'g' a hot-centred light, 'p' a full puff */
  function softSpr(col, kind) {
    var key = kind + col, c = sprites[key], g, gr;
    if (c) return c;
    var n = parseInt(col.slice(1, 7), 16), rgb = (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255);
    c = document.createElement('canvas'); c.width = c.height = 64; g = c.getContext('2d');
    gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(' + rgb + ',.95)'); gr.addColorStop(kind === 'p' ? 0.5 : 0.25, 'rgba(' + rgb + (kind === 'p' ? ',.8)' : ',.45)')); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (sprites[key] = c);
  }
  /** lamp light laid on the scene as a dab of warm paint (lamps, neon, lit windows) */
  function glow(ctx, col, x, y, r, a) {
    if (a <= 0.01) return;
    var ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * Math.min(1, a); ctx.drawImage(softSpr(col, 'g'), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = ga;
  }
  /** a soft blob of colour (exhaust, spray, colours smeared on a wet road) */
  function puff(ctx, col, x, y, rx, ry, a) {
    if (a <= 0.01) return;
    var ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * Math.min(1, a); ctx.drawImage(softSpr(col, 'p'), x - rx, y - ry, rx * 2, ry * 2); ctx.globalAlpha = ga;
  }
  function heart(ctx, x, y, r, fill) {
    var i;
    for (i = 0; i < 2; i++) {                                         // the deeper tone shows on the lower right only
      ctx.beginPath(); ctx.moveTo(x + (i ? 0 : 1), y + r * 0.9 + (i ? 0 : 1.2));
      ctx.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.7, y - r * 1.3, x, y - r * 0.45);
      ctx.bezierCurveTo(x + r * 0.7 + (i ? 0 : 1), y - r * 1.3, x + r * 1.6 + (i ? 0 : 1.4), y - r * 0.1, x + (i ? 0 : 1), y + r * 0.9 + (i ? 0 : 1.2));
      ctx.closePath(); ctx.fillStyle = i ? fill : ART.rim(fill); ctx.fill();
    }
    ctx.fillStyle = ART.alpha(PAPER, 0.7); ctx.beginPath(); ctx.ellipse(x - r * 0.5, y - r * 0.35, r * 0.22, r * 0.14, -0.6, 0, TAU); ctx.fill();
  }
  /** a slice of lemon: pith, flesh, six pale spokes (plain shapes: it serves the bakes and the live counter alike) */
  function lemonSlice(ctx, x, y, r, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    disc(ctx, 0, 0, r, tl(PAL.lemonPale)); disc(ctx, 0.03 * r, 0.02 * r, r * 0.8, tl(PAL.lemon));
    ctx.strokeStyle = tl(PAL.lemonPale); ctx.lineWidth = Math.max(1, r * 0.12); ctx.beginPath();
    for (var i = 0; i < 6; i++) { ctx.moveTo(0, 0); ctx.lineTo(Math.cos(i * TAU / 6 + 0.1 * (i % 2)) * r * 0.76, Math.sin(i * TAU / 6 + 0.1 * (i % 2)) * r * 0.76); }
    ctx.stroke(); ctx.restore();
  }
  /** a damped spring: s {p, v} chases `to` and overshoots a little (suspension, things bolted to a roof) */
  function spring(s, to, k, c, dt) {
    dt = Math.min(dt, 0.05);
    s.v += ((to - s.p) * k - s.v * c) * dt; s.p += s.v * dt;
    return s.p;
  }
  /* ---- gold (Chapter 2 rewards): a sweeping streak of light and twinkles over flat gold paint ---- */
  /** a pale streak sweeping across whatever is clipped, once every `per` seconds */
  function sweep(ctx, t, red, per, x0, x1, y0, y1, ph) {
    if (red) return;
    var h = y1 - y0, u = ((t + (ph || 0)) % per) / per * 1.7 - 0.35, x = x0 - h + u * (x1 - x0 + h), w = Math.max(10, h * 0.22);
    if (u < 0 || u > 1) return;
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + w, y1); ctx.lineTo(x + w + h * 0.6, y0); ctx.lineTo(x + h * 0.6, y0); ctx.closePath();
    ctx.fillStyle = SHEEN; ctx.fill();
    x += w * 1.35; w *= 0.3;
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + w, y1); ctx.lineTo(x + w + h * 0.6, y0); ctx.lineTo(x + h * 0.6, y0); ctx.closePath();
    ctx.fillStyle = GLINT; ctx.fill();
  }
  function twinkle(ctx, x, y, r) {
    ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * 0.17, y - r * 0.17, x + r, y); ctx.quadraticCurveTo(x + r * 0.17, y + r * 0.17, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.17, y + r * 0.17, x - r, y); ctx.quadraticCurveTo(x - r * 0.17, y - r * 0.17, x, y - r); ctx.fill();
  }
  /** four-point glints that swell and vanish in turn at fixed spots (pts = [x, y, ...]) */
  function glints(ctx, t, red, pts, r, ph) {
    for (var i = 0; i < pts.length; i += 2) {
      var k = red ? (i ? 0 : 0.8) : Math.pow(Math.max(0, Math.sin(t * 1.9 + i * 1.37 + (ph || 0))), 6);
      if (k < 0.05) continue;
      glow(ctx, PAL.goldPale, pts[i], pts[i + 1], r * 2.4 * k, 0.7 * k);
      twinkle(ctx, pts[i], pts[i + 1], r * k);
    }
  }
  /* Gold flames, hot-rod style: fat licks rooted at the nose, each an S-curved teardrop of three flat paints (amber, gold,
     a pale core), overlapping like a real flame decal; the tips curl up and stay clear of the serving window.
     [root y, tip x, tip y, half-width], painted back to front. */
  var LICKS = [[-44, 52, -50, 12], [-68, -46, -80, 20], [-94, 34, -92, 19], [-122, 74, -134, 17], [-150, 118, -166, 13]], FLAME = mix(PAL.coral, PAL.lemonDeep, 0.45);
  function bez(p, x0, y0, x1, y1, x2, y2, x3, y3) {
    for (var i = 1, u, v; i <= 8; i++) { u = i / 8; v = 1 - u; p.push(v * v * v * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3, v * v * v * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3); }
  }
  function lickPts(f, k, hk) {
    var rx = 206, ry = f[0], dx = (f[1] - rx) * k, dy = (f[2] - ry) * k, h = f[3] * hk, p = [rx, ry - h];
    bez(p, rx, ry - h, rx + dx * 0.3, ry + dy * 0.3 - h * 1.25, rx + dx * 0.86, ry + dy * 0.86 - h * 0.95, rx + dx, ry + dy);
    bez(p, rx + dx, ry + dy, rx + dx * 0.8, ry + dy * 0.8 + h * 0.7, rx + dx * 0.3, ry + dy * 0.3 + h * 1.45, rx, ry + h);
    return p;
  }
  function flames(g) {
    for (var i = 0, f, a; i < LICKS.length; i++) {
      f = LICKS[i]; a = Math.atan2(f[2] - f[0], f[1] - 206);
      P.paint(g, lickPts(f, 1, 1), FLAME, { seed: 130 + i, rag: 1, amp: 0.5, tracks: 0.25, dir: a });
      P.paint(g, lickPts(f, 0.76, 0.7), PAL.lemon, { seed: 136 + i, ragPx: 0.6, amp: 0.4, tracks: 0 });
      cut(g, lickPts(f, 0.5, 0.4), PAL.lemonPale, 142 + i, 0.3);
    }
  }
  function opt(list, id, fallback) {
    for (var i = 0; list && i < list.length; i++) if (list[i].id === id) return list[i];
    return fallback ? opt(list, fallback) : null;
  }
  /** a look's ids resolved to paints, read defensively (old saves, half-made looks, unknown ids) */
  var DEFS = null;
  function resolve(look) {
    var C = (DATA.custom && DATA.custom.truck) || {}, d = DEFS || (DEFS = DATA.customDefaults ? DATA.customDefaults().truck : {}), l = look || {};
    var paint = opt(C.paint, l.paint, d.paint), acc = opt(C.accent, l.accent, d.accent), aw = opt(C.awning, l.awning, d.awning);
    var name = typeof l.name === 'string' ? l.name : (d.name || 'SQUEEZE STREET'), cols = (aw && aw.colors) || [PAL.coral, PAPER];
    return { paint: gou((paint && paint.color) || PAL.lemon), gold: !!(paint && paint.id === 'gold'), accent: gou((acc && acc.color) || PAPER), awning: [gou(cols[0]), gou(cols[1] || PAPER)],
      wrap: (opt(C.wrap, l.wrap, 'none') || {}).id || 'none', topper: (opt(C.topper, l.topper, 'none') || {}).id || 'none',
      lights: (opt(C.lights, l.lights, 'none') || {}).id || 'none', name: name.trim().toUpperCase() };
  }

  /* ------------------------------------------------------------------ people */
  /** everyone here comes from the actors' rig, so the vendor, the driver, Mom and the postcard crowds match the street.
      Returns the height of the top of the head (0 when the rig is missing). Call inside save / restore. */
  function person(ctx, f, o) {
    var A = SS.Actors;
    if (!A || typeof A.drawPerson !== 'function') return 0;
    try { return A.drawPerson(ctx, f, o) || 0; } catch (e) { return 0; }
  }
  // the hired crew wear the stand helpers' kit: a cream apron over a sky shirt, and a cap in the truck's accent (lemon when that is plain)
  var CREW = { skin: '#f2c29b', hair: '#a8672e', shirt: PAL.sky, pants: PAL.skyDeep, s: 0.82, cap: PAL.lemon, apron: PIG.cream.c, blush: true };
  var CREW_O = { kind: 'vendor', mood: 1, hideLegs: true, breath: 0, armUp: 0 };
  function crew(ctx, L, breath, armUp) {
    CREW.cap = L.accent === PAPER || L.accent === PAL.ink ? PAL.lemon : L.accent; CREW_O.breath = breath; CREW_O.armUp = armUp;
    person(ctx, CREW, CREW_O);
  }
  var MOM = { skin: '#e3ab7f', hair: '#6b3b22', shirt: PIG.rose.c, shirt2: PAPER, pants: PAL.grape, s: 1, style: 'long', wear: 'jacket', legs: 'skirt', blush: true };
  var MOM_O = { kind: 'parent', mood: 1, phase: null, breath: 0, armUp: 0, hideLegs: false }, HAT = PIG.ochre.c;
  /** Mom: the shared rig in her cardigan and skirt, and on top of it her sunhat; origin at the feet, facing +x.
      s size (1 = on foot), phase (walk radians or null), carry, wave 0..1, seated (in the car: no legs). Returns her head-top height. */
  function momFigure(ctx, s, phase, breath, carry, wave, seated) {
    var Hh = W.CHAR_H * s, r = 0.165 * Hh, top, cy, by, hat = tl(HAT);
    MOM.s = s; MOM_O.phase = phase; MOM_O.breath = breath; MOM_O.hideLegs = !!seated;
    MOM_O.armUp = carry ? 0.42 : wave ? 0.78 + 0.22 * Math.sin(wave * 8) : 0;
    top = person(ctx, MOM, MOM_O) || 0.99 * Hh;
    if (carry) {                                                     // hugged to her chest, a hand round the front; they bounce a beat after her step
      by = phase != null ? Math.abs(Math.cos(phase - 0.5)) * 3 : 0;
      groceryBags(ctx, 0.05 * Hh, -0.36 * Hh - by, Hh);
      disc(ctx, 0.27 * Hh, -0.5 * Hh - by, 0.045 * Hh, tl(MOM.skin));
    }
    cy = -top + r * 1.08 + 3.5; by = cy - 0.56 * r;                  // the rig's head centre (hair lifts the top by 0.08 r)
    // the sunhat, cut from straw: a soft crown with a coral band, a wide brim whose underside shows lower right, a paper flower
    fr(ctx, -0.96 * r, -top - 9 * s, 1.92 * r, by + top + 9 * s + 2, 0.5 * r, hat);
    fr(ctx, 0.3 * r, -top - 7 * s, 0.6 * r, by + top + 7 * s, 0.3 * r, tl(ART.rim(HAT)));
    fr(ctx, -0.96 * r, by - 0.3 * r, 1.92 * r, 0.24 * r, 0.05 * r, tl(PAL.coral));
    ctx.fillStyle = tl(ART.rim(HAT)); ctx.beginPath(); ctx.ellipse(0.2 * r, by + 0.07 * r, 1.74 * r, 0.33 * r, -0.05, 0, TAU); ctx.fill();
    ctx.fillStyle = hat; ctx.beginPath(); ctx.ellipse(0.1 * r, by - 0.02 * r, 1.78 * r, 0.3 * r, -0.07, 0, TAU); ctx.fill();
    disc(ctx, -0.62 * r, by - 0.2 * r, 0.2 * r, tl(PAPER)); disc(ctx, -0.62 * r, by - 0.2 * r, 0.07 * r, tl(PAL.mustard));
    return top + 9 * s;
  }
  /** two paper bags overflowing with lemons, sugar, ice and cups; bottom-left at (x, y) */
  function paintBags(g) {
    var KR = PAL.kraft, KD = P.shaded(KR, 0.6), i;
    quad(g, 4, -64, 13, 30, PAPER, 151, 1); rect(g, 5.5, -52, 10, 4, PAL.coral);                                 // sugar sack
    for (i = 0; i < 4; i++) quad(g, 26 - i * 0.5, -60 + i * 5, 12, 4, i % 2 ? PAPER_SH : PAPER, 152 + i, 0.6);      // a stack of cups
    poly(g, P.blobPts(12, -48, 6.5, 6.3, 156, 10, 0.05), PAL.lemon); poly(g, P.blobPts(21, -51, 6, 6, 157, 10, 0.05), PAL.lemon); poly(g, P.blobPts(4, -44, 6, 5.8, 158, 10, 0.05), PAL.lemonDeep);
    poly(g, [14, -54, 17, -61, 25, -63, 21, -56], PAL.leaf);
    quad(g, 30, -46, 15, 16, PIG.cerulean.c, 159, 1); rect(g, 33, -42, 4, 4, PAPER); rect(g, 39, -39, 4, 4, PAPER);  // ice
    P.paint(g, [-4, -42, 26, -42.6, 28, 0, -6, 0], KR, { seed: 160, ragPx: 0.5, amp: 0.5, tracks: 0.35, dir: 1.5 });  // the bags: kraft with a folded rim, lit from the left
    P.paint(g, [20, -36, 46, -36.5, 47, 2, 19, 2], mix(KR, WO[0], 0.45), { seed: 161, ragPx: 0.5, amp: 0.5, tracks: 0.35, dir: 1.5 });
    poly(g, [39, -35, 46, -36, 47, 2, 40, 2], mix(KD, WO[1], 0.4)); poly(g, [19, -41, 26, -42, 27.6, -3, 20, -2], KD);
    P.dry(g, [-3, -36.5, 10, -37, 19, -36.4], 1.5, KD, { seed: 162, den: 'full' }); P.dry(g, [21, -30.4, 33, -31, 39, -30.5], 1.5, WO[1], { seed: 163, den: 'full' });
  }
  function groceryBags(ctx, x, y, Hh) {
    var k = Hh / 110;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    spr(ctx, 'bags', -9, -68, 60, 72, paintBags);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ parts every vehicle shares */
  /** a wheel standing on y = 0: the rim's holes turn with it, the tyre's lit side and the hub's shade stay put (the light does not turn) */
  function wheel(ctx, x, r, rot, hub) {
    var y = -r, i, a;
    hub = hub || ST[0];
    ctx.save(); ctx.translate(x, y); ctx.scale(r / 27, r / 27);
    spr(ctx, 'wh' + hub, -30, -30, 60, 60, function (g) {
      P.paint(g, P.blobPts(0, 0, 27, 27, 33, 18, 0.025), TYRE, { seed: 33, rag: 1, tracks: 0.3, dir: 0.6, amp: 0.4 });
      P.dry(g, [-21, -9, -17, -17, -9, -22], 2.6, mix(TYRE, ST[1], 0.4), { seed: 34, den: 'dry' });               // the tyre's lit shoulder
      poly(g, P.blobPts(0, 0, 15.2, 15, 35, 14, 0.03), hub);
      poly(g, [-14.6, 3.6, -5, 7, 5, 2, 14.4, -5.4, 14, 5, 9, 12, 1, 15, -8, 12.6], P.shaded(hub, 0.75));          // the hub's lower half is turned from the sun
    });
    ctx.rotate(rot);
    ctx.fillStyle = tl(mix(P.shaded(hub, 1.1), TYRE, 0.3)); ctx.beginPath();
    for (i = 0; i < 5; i++) { a = i * TAU / 5; ctx.moveTo(Math.cos(a) * 9.2 + 2.7, Math.sin(a) * 9.2); ctx.arc(Math.cos(a) * 9.2, Math.sin(a) * 9.2, 2.7, 0, TAU); }
    ctx.fill();
    disc(ctx, 0, 0, 3.4, tl(P.tinted(hub, 0.5)));
    ctx.restore();
  }
  /** the shared contact shadow, flattened to lie under a long vehicle, and a darker violet patch where each tyre meets the road */
  function carShadow(ctx, w, wheels, r, env) {
    var wet = env && env.weather ? env.weather.wet || 0 : 0, ga = ctx.globalAlpha, i;
    ctx.save(); ctx.scale(1, 0.2); ART.shadow(ctx, 0, 6, w, env); ctx.restore();
    ctx.globalAlpha = ga * 0.3 * (1 - 0.6 * wet); ctx.fillStyle = VIOLET;
    for (i = 0; i < wheels.length; i++) { ctx.beginPath(); ctx.ellipse(wheels[i] + 2, 1, r * 0.95, 3.4, 0, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = ga;
  }
  /** a head lamp after dark: the lens lit and the road ahead a little lit. Dabs, no beam (x, y: the lens; k: lamp size) */
  function headBeam(ctx, x, y, k, a) {
    if (a <= 0.02) return;
    glow(ctx, LAMP, x + 3 * k, y, 24 * k, a * 0.9);
    ctx.save(); ctx.translate(x + 112 * k, 4); ctx.scale(1, 0.2); glow(ctx, LAMP, 0, 0, 90 * k, a * 0.55); ctx.restore();
  }
  /** exhaust from a tailpipe at (x, y): soft puffs drifting back and up */
  function exhaust(ctx, x, y, t, amt) {
    if (amt <= 0.02) return;
    for (var i = 0; i < 4; i++) {
      var u = (t * 1.4 + i / 4) % 1, r = 5 + u * 13;
      puff(ctx, SMOKE, x - 5 - u * (26 + 44 * amt), y - u * u * 28 - Math.sin(u * 6 + i) * 2, r, r * 0.86, amt * (1 - u) * Math.min(1, u * 8) * 1.1);
    }
  }
  /** a tyre throwing water off a wet road: a low mist and droplets arcing back */
  function spray(ctx, x, r, t, amt) {
    if (amt <= 0.03) return;
    var ga = ctx.globalAlpha, i, u, px, py;
    puff(ctx, PAPER, x - r * 1.5, -r * 0.42, r * 1.7, r * 0.7, amt * 0.45);
    ctx.globalAlpha = ga * Math.min(1, amt); ctx.strokeStyle = PIG.cerulean.c; ctx.lineWidth = 2.2; ctx.beginPath();
    for (i = 0; i < 6; i++) {
      u = (t * 2.4 + i * 0.37) % 1; px = x - r * 0.7 - u * r * 2.6; py = -2 - Math.sin(u * Math.PI) * r * (0.45 + 0.13 * i);
      ctx.moveTo(px, py); ctx.lineTo(px - 3.5, py - 2 + u * 6);
    }
    ctx.stroke(); ctx.globalAlpha = ga;
  }
  /** sound you can see: three pencil arcs spreading from (x, y); ph 0..1 is one beat */
  function waves(ctx, x, y, ph) {
    var ga = ctx.globalAlpha, i, u;
    ctx.strokeStyle = PAL.pencil; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (i = 0; i < 3; i++) { u = (ph + i / 3) % 1; ctx.globalAlpha = ga * (1 - u); ctx.beginPath(); ctx.arc(x, y, 12 + u * 30, -0.6 + 0.08 * i, 0.6); ctx.stroke(); }
    ctx.globalAlpha = ga;
  }
  /** rain running off an edge at height y0 between x0 and x1 and dripping to the ground */
  function drips(ctx, t, x0, x1, y0, amt) {
    var ga = ctx.globalAlpha, i, u, x, y;
    ctx.globalAlpha = ga * amt; ctx.strokeStyle = PIG.cerulean.c; ctx.lineWidth = 2; ctx.beginPath();
    for (i = 0; i < 7; i++) {
      u = (t * (0.8 + hash(i + 31) * 0.5) + hash(i + 30)) % 1; x = lerp(x0, x1, hash(i + 32)); y = y0 - u * u * (y0 + 4);
      ctx.moveTo(x, y); ctx.lineTo(x, y + 5 + 4 * u);
    }
    ctx.stroke(); ctx.globalAlpha = ga;
  }
  /** a colour mirrored on wet ground as soft vertical smears, under x0..x1 */
  function smears(ctx, col, x0, x1, t, a) {
    for (var i = 0; i < 6; i++) puff(ctx, col, lerp(x0, x1, (i + 0.5) / 6) + Math.sin(t * 1.3 + i * 2.1) * 2.5, 15, (x1 - x0) / 11 * (0.7 + hash(i + 40) * 0.6), 13 + hash(i + 41) * 9, a);
  }
  /** the arch over a wheel, left to right, added to an outline (centre (x, cy), radius r, n steps) */
  function arch(p, x, cy, r, base) {
    for (var a = Math.asin((cy - base) / r), i = 0, th; i <= 9; i++) { th = Math.PI + a + (Math.PI - 2 * a) * i / 9; p.push(x + Math.cos(th) * r, cy + Math.sin(th) * r); }
  }
  /** the dark of a wheel well: a half disc standing on the axle's height */
  function well(g, x, cy, r, col, sd) {
    for (var p = [], i = 0, a; i <= 10; i++) { a = Math.PI + i / 10 * Math.PI; p.push(x + Math.cos(a) * r * (1 + (H(sd, i) - 0.5) * 0.04), cy + Math.sin(a) * r); }
    cut(g, p, col, sd, 0.3);
  }
  /** a pane of glass: sky colour, its far half in shade, one streak of the sky (the cars of Maple Street) */
  function pane(g, pts, sd) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, i, m, h;
    for (i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
    poly(g, pts, CE[0]); g.save(); poly(g, pts); g.clip();
    m = lerp(x0, x1, 0.45 + (H(sd, 1) - 0.5) * 0.2); h = y1 - y0;
    poly(g, [m + h * 0.45, y0 - 1, x1 + 2, y0 - 1, x1 + 2, y1 + 1, m - h * 0.25, y1 + 1], CE[1]);
    poly(g, [m - h * 0.25 - 7, y1 + 1, m + h * 0.45 - 7, y0 - 1, m + h * 0.45 - 3.6, y0 - 1, m - h * 0.25 - 3.6, y1 + 1], PIG.cerulean.c);
    g.restore();
  }

  /* ------------------------------------------------------------------ the food truck */
  var WHEEL_R = 27, WHEELS = [-112, 116];
  // the window, its awning and the name panel, in truck units
  var WIN = { x0: -98, x1: 58, y0: -162, y1: -104 };
  // the body, drawn by hand: the roof sags a hair to the back, the tail leans, the nose is a soft box under a raked screen
  var BODY = (function () {
    var p = [-170, -36];
    arch(p, WHEELS[0], -WHEEL_R, 34, -36); arch(p, WHEELS[1], -WHEEL_R, 34, -36);
    p.push(171, -35.5, 180, -39, 183, -50, 183.5, -97, 180, -110, 166, -119.5, 150, -123.5, 137, -156, 123, -196, 117, -207, 102, -212.5, 20, -214.5, -82, -213,
      -165, -211.5, -177, -207.5, -181.5, -197, -182.5, -122, -180.5, -50, -177, -40);
    return p;
  })();
  var CABGLASS = [92, -196, 111, -196.6, 117.5, -192, 138, -141, 92.6, -140];
  // lemon slices where the paint shows: along the roof strip, down the cab and across the skirt [x, y, r, turn]
  var SLICES = [[-150, -196, 15, 0.3], [-108, -206, 10, 1.2], [-62, -192, 12, 2.1], [-16, -204, 9, 0.7], [28, -193, 13, 1.7], [76, -180, 15, 2.6], [70, -128, 11, 0.4], [104, -128, 9, 1.1],
    [160, -76, 14, 2.2], [136, -52, 10, 0.9], [-178, -120, 13, 1.5], [-150, -50, 9, 0.2], [-58, -48, 10, 2.4], [-8, -52, 8, 1.3], [44, -47, 10, 0.6], [92, -58, 8, 2]];
  /** BAKE. the wrap, cut to the body: every one is flat paint laid by hand (a row is never ruled, a dot never stamped) */
  function wrapPaint(g, L, col) {
    var x, y, i, k, n = 0, acc = L.accent, c;
    if (L.wrap === 'gold') flames(g);
    else if (L.wrap === 'stripes') {
      P.paint(g, [-190, -60, -40, -61, 190, -59.6, 190, -51, 20, -51.8, -190, -51], acc, { seed: 61, ragPx: 0.7, amp: 0.6, tracks: 0.2 });
      P.paint(g, [-190, -47, 30, -47.8, 190, -46.6, 190, -43, -20, -43.6, -190, -43], acc, { seed: 62, ragPx: 0.7, amp: 0.5, tracks: 0.2 });
      P.paint(g, [-150, -60, -138, -60, -59, -191, -73, -190], acc, { seed: 63, ragPx: 0.7, amp: 0.7, tracks: 0.2, dir: -1 });   // a swoosh up the back
      P.paint(g, [-132, -60, -127, -60, -61, -171, -67, -170], acc, { seed: 64, ragPx: 0.7, amp: 0.5, tracks: 0.2, dir: -1 });
    } else if (L.wrap === 'dots') {
      c = P.tinted(col, lum(col) > 0.6 ? 0.62 : 0.3);
      for (y = -204, k = 0; y < -30; y += 22, k++) for (x = -176 + (k % 2) * 15; x < 186; x += 30, n++) {
        if (H(n, 65) < 0.04) continue;                                                             // one or two the brush missed
        i = 6.5 * (0.8 + H(n, 66) * 0.4); poly(g, P.blobPts(x + (H(n, 67) - 0.5) * 3, y + (H(n, 68) - 0.5) * 3, i, i, n + 70, 9, 0.08), c);
      }
      c = mix(acc, col, 0.4);
      for (y = -193, k = 0; y < -30; y += 44, k++) for (x = -161 + (k % 2) * 30; x < 186; x += 60, n++) poly(g, P.blobPts(x + (H(n, 67) - 0.5) * 2, y + (H(n, 68) - 0.5) * 2, 4, 4, n + 70, 8, 0.1), c);
    } else if (L.wrap === 'slices') {
      for (i = 0; i < SLICES.length; i++) lemonSlice(g, SLICES[i][0], SLICES[i][1], SLICES[i][2] * (0.92 + H(i, 69) * 0.16), SLICES[i][3]);
    } else if (L.wrap === 'checker') {
      for (i = 0; i < 2; i++) for (x = -184, k = 0; x < 186; x += 12, k++) {
        quad(g, x, -60 + i * 12, 12.3, 12.3, (k + i) % 2 ? PAL.ink : PAPER, k * 2 + i + 300, 1.2);
        if (i === 0) quad(g, x, -214, 12.3, 10.5, (k + i) % 2 ? PAPER : PAL.ink, k + 500, 1.2);
      }
    }
  }
  /** BAKE. the awning at p (0 a shutter over the hatch, 1 held open on its struts): a paper cloth, stripes laid over it
      one by one, each with its own fold of shade and its scallop */
  function paintAwning(g, cols, p) {
    var x0 = WIN.x0 - 6, x1 = WIN.x1 + 6, top = WIN.y0 - 10 - 20 * p, bot = lerp(WIN.y1, WIN.y0 + 2, p), fl = 13 * p;
    var n = 8, i, j, a, sw = (x1 - x0 + 2 * fl) / n, f = lerp(0.84, 0.58, p), fy = lerp(top, bot, f), tx = [], bx = [], all, s, c, cx, rad;
    for (i = 0; i <= n; i++) { j = i && i < n ? (H(i, 81) - 0.5) * 0.26 : 0; tx[i] = x0 + (x1 - x0) * (i + j) / n; bx[i] = x0 - fl + sw * (i + j); }
    function stripe(i0, i1) {
      var q = [tx[i0], top, tx[i1], top], m;
      for (m = i1; m > i0; m--) {
        q.push(bx[m], bot); cx = (bx[m] + bx[m - 1]) / 2; rad = (bx[m] - bx[m - 1]) / 2;
        for (j = 1; j < 5; j++) { a = j / 5 * Math.PI; q.push(cx + Math.cos(a) * rad, bot + Math.sin(a) * rad * 0.92); }
      }
      q.push(bx[i0], bot);
      return q;
    }
    if (p > 0.05) {                                                       // the struts that hold it open
      poly(g, [x0 + 5, WIN.y0 + 30, x0 + 7.4, WIN.y0 + 30, x0 - fl + 5.2, bot, x0 - fl + 3, bot], PAL.umber);
      poly(g, [x1 - 7.4, WIN.y0 + 30, x1 - 5, WIN.y0 + 30, x1 + fl - 3, bot, x1 + fl - 5.2, bot], PAL.umber);
    }
    all = stripe(0, n); cut(g, all, cols[1], 82, 0.4);
    for (i = 0; i < n; i++) {
      c = cols[i % cols.length]; s = stripe(i, i + 1);
      if (i % cols.length === 0) s = P.paint(g, s, c, { seed: 83 + i, ragPx: 0.7, amp: 0.5, tracks: lum(c) > 0.7 ? 0 : 0.18, dir: 1.57 });
      P.inside(g, s, function () { poly(g, [x0 - fl - 4, fy + (H(i, 84) - 0.5) * 2.4, x1 + fl + 4, fy + (H(i + 1, 84) - 0.5) * 2.4, x1 + fl + 4, bot + 0.5, x0 - fl - 4, bot + 0.5], c === PAPER ? PAPER_SH : P.shaded(c, 0.5)); });
    }
    quad(g, x0 - 3, top - 5, x1 - x0 + 6, 8, P.shaded(cols[0], 0.7), 85, 1);                     // the rail it hangs from
    P.dry(g, [x0, top - 3, x0 + 60, top - 3.4, x1 - 30, top - 2.8], 1.6, P.tinted(cols[0], 0.45), { seed: 86, den: 'dry' });
  }
  function awningArt(ctx, L, p) {
    p = Math.round(p * 10) / 10;
    spr(ctx, 'aw' + L.awning.join('') + p, -124, -204, 208, 118, function (g) { paintAwning(g, L.awning, p); });
  }
  /** BAKE. the slate in its wood frame: MENU lettered in chalk, two lines of it under two blobs of flavour (the price is live) */
  function paintBoard(g, x, y, w, h) {
    quad(g, x - 4, y - 4, w + 8, h + 8, WO[0], 51, 1.2);
    quad(g, x + w - 0.5, y - 3, 4.5, h + 7, WO[1], 53, 0.7); quad(g, x - 3, y + h - 0.5, w + 7, 4.5, WO[1], 54, 0.7);    // the frame's far sides are turned from the sun
    P.dry(g, [x - 2, y - 2.2, x + w * 0.4, y - 2.6, x + w * 0.8, y - 2], 1.5, P.tinted(WO[0], 0.45), { seed: 52, den: 'dry' });
    quad(g, x, y, w, h, SLATE, 55, 1);
    P.text(g, 'MENU', x + w / 2, y + 15.5, { size: 11, fill: PAPER, block: 0, align: 'center', seed: 5 });
    for (var i = 0; i < 2; i++) {
      poly(g, P.blobPts(x + 10, y + 26 + i * 11, 3.2, 3, 56 + i, 8, 0.1), i ? PAL.berry : PAL.lemon);
      P.dry(g, [x + 17, y + 26 + i * 11, x + w * 0.6, y + 25.4 + i * 11, x + w - 7 - i * 6, y + 26.3 + i * 11], 1.5, PAPER, { seed: 58 + i, den: 'dry', a: 0.75 });
    }
  }
  /** FRAME. today's price in brush letters on the slate */
  function boardPrice(ctx, x, y, w, h, price) {
    var s = SS.fmtMoney(price), fs = Math.min(13, (w - 8) / P.textW(s, 1));
    P.glyphs(ctx, s, x + w / 2, y + h - 6, fs, { fill: tl(PAL.lemon), align: 'center', z: SC || scaleOf(ctx) });
  }
  var NEON = PAL.berry, NEON2 = PAL.sky, BULBS = [PAL.warmLight, PAL.berry, PIG.sap.c, PAL.sky];
  function neonPath(ctx, top) {
    if (top) rr(ctx, WIN.x0 - 13, WIN.y0 - 20, WIN.x1 - WIN.x0 + 26, WIN.y1 - WIN.y0 + 30, 12);
    else { ctx.beginPath(); ctx.moveTo(-172, -42); ctx.lineTo(176, -42); }
  }
  function bulbY(x) { return -206 + Math.sin((((x + 174) % 70) / 70) * Math.PI) * 9; }
  /** FRAME. what the lights do: bulbs twinkling in turn after dark, or two glass tubes that glow and now and then flicker */
  function lightsArt(ctx, L, night, t, reduced) {
    var i, x, y, lit = night > 0.05, ga = ctx.globalAlpha;
    if (L.lights === 'bulbs') {
      for (i = 0, x = -167; x < 104; x += 17.5, i++) {
        y = bulbY(x) + 4;
        if (!lit || !(reduced || Math.sin(t * 3 + i * 1.7) > -0.85)) continue;                // they twinkle in turn after dark
        disc(ctx, x, y, 3.6, tint(BULBS[i % 4], 0.45)); glow(ctx, BULBS[i % 4], x, y, 15, night * 0.8);
      }
    } else if (L.lights === 'neon') {
      var buzz = lit && !reduced && Math.sin(t * 1.7) > 0.93 && Math.sin(t * 37) > 0 ? 0.55 : 1;   // a tube that flickers now and then
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (i = 0; i < 2; i++) {
        ctx.save(); ctx.translate(0.9, 1.1); neonPath(ctx, i === 0); ctx.strokeStyle = tl(ART.rim(i ? NEON2 : NEON)); ctx.lineWidth = 3.6; ctx.stroke(); ctx.restore();   // the tube's far side, never a casing
        neonPath(ctx, i === 0); ctx.strokeStyle = lit ? tint(i ? NEON2 : NEON, 0.3 * buzz) : tl(tint(i ? NEON2 : NEON, 0.4)); ctx.lineWidth = 3.4; ctx.stroke();
        if (lit) { ctx.globalAlpha = ga * night * buzz; ctx.strokeStyle = PAPER; ctx.lineWidth = 1.3; ctx.stroke(); ctx.globalAlpha = ga; }
      }
      if (lit) {
        for (x = -150; x < 170; x += 60) glow(ctx, NEON2, x, -40, 34, night * 0.42 * buzz);
        glow(ctx, NEON, WIN.x0, WIN.y0, 40, night * 0.42 * buzz); glow(ctx, NEON, WIN.x1, WIN.y1, 40, night * 0.42 * buzz);
        glow(ctx, NEON, (WIN.x0 + WIN.x1) / 2, WIN.y0 - 20, 46, night * 0.3 * buzz);
      }
    }
  }
  var CROWN = [-44, 0, -50, -50, -26, -26, 0, -62, 26, -26, 50, -50, 44, 0], GEMS = [[PAL.berry, -30], [PAL.sky, 0], [PAL.leaf, 30]];
  function diamond(g, x, y, r, col) { poly(g, [x, y - r, x + r * 0.94, y, x, y + r, x - r, y - 0.4], col); }
  /* BAKE. the things that ride on the roof, each about its own pivot */
  function paintLemonTop(g) {
    var p = [], i, a, r;
    for (i = 0; i < 18; i++) { a = i / 18 * TAU; r = 1 + (H(i, 91) - 0.5) * 0.06; p.push(Math.cos(a) * 54 * r * (1 + 0.05 * Math.cos(a) * Math.cos(a)), Math.sin(a) * 28.5 * r); }
    cut(g, P.blobPts(-56, 1, 7, 6, 92, 8, 0.1), PAL.lemon, 92, 0.3); cut(g, P.blobPts(57, -1, 7, 6, 93, 8, 0.1), PAL.lemonDeep, 93, 0.3);   // the nubs make it a lemon
    P.paint(g, p, PAL.lemon, { seed: 94, ragPx: 0.6, amp: 0.5, tracks: 0, turn: 0.36, soft: true });
    for (i = 0; i < 7; i++) P.mark(g, -30 + i * 10, (i % 2 ? 6 : 12) + 2, 3.6, 1.2, 0.4 + i, PAL.lemonDeep);       // pores, in the shade
    P.dry(g, [-36, -13, -16, -22, 6, -23], 4.6, PAL.lemonPale, { seed: 95, den: 'dry' });
    cut(g, [30, -22, 40, -37, 54, -43, 66, -34, 53, -23, 40, -19], PAL.leaf, 96, 0.5);
    poly(g, [36, -22, 52, -32, 62, -34, 52, -23.4, 40, -19.6], PAL.leafDeep);
  }
  function paintCupTop(g) {
    var w = cut(g, [-30, -72, 30, -72.6, 22, 0, -22, 0], PAPER, 101, 0.5);
    function bands(a, b, c) { rect(g, -34, -76, 68, 78, a); rect(g, -34, -60, 68, 62, b); rect(g, -34, -40, 68, 12, c); }
    P.inside(g, w, function () {
      bands(PAPER, PAL.lemon, PAL.coral);
      rect(g, -34, -61.4, 68, 2.4, PAL.lemonPale);                                                  // liquid: a meniscus
      g.save(); poly(g, [12, -76, 36, -76, 36, 2, 15.5, 2]); g.clip(); bands(PAPER_SH, P.shaded(PAL.lemon, 0.5), P.shaded(PAL.coral, 0.5)); g.restore();   // the far side, each paint in its own shade
      poly(g, [-23, -70, -17, -70, -13.6, -4, -18.4, -4], PAL.lemonPale);
    });
    quad(g, -34, -80, 68, 10, PAPER, 102, 1); quad(g, 13, -80, 21, 10, PAPER_SH, 103, 0.7);
    lemonSlice(g, -28, -78, 13, 0.4);
  }
  function paintStraw(g) {
    var w = cut(g, [-8, -2, 8, -40, 16, -38, 1, 0], PAPER, 104, 0.3);
    P.inside(g, w, function () { poly(g, [2, -29, 12, -27, 11, -22, 0, -24], PAL.coral); poly(g, [-3, -17, 7, -15, 6, -10, -5, -12], PAL.coral); });
  }
  function paintHorn(g, acc) {
    var w = cut(g, [-14, -9, 26, -26, 30, -13, 31, 0, 30, 13, 26, 26, -14, 9], PAPER, 111, 0.5);
    P.inside(g, w, function () {
      poly(g, [4, -18, 10, -20.6, 10, 20.6, 4, 18], acc);
      g.globalAlpha = 0.3; poly(g, [-14, 2, 26, 8, 32, 10, 26, 27, -14, 10], VIOLET); g.globalAlpha = 1;
    });
    poly(g, P.blobPts(26, 0, 6, 26, 112, 14, 0.03), ST[1]); poly(g, P.blobPts(25.4, -3, 3, 19, 113, 12, 0.04), ST[0]);
    quad(g, -24, -10, 12, 20, PAL.inkSoft, 114, 1);
  }
  function paintCrown(g) {
    var p = [], i, u, w;
    for (i = 0; i <= 10; i++) p.push(Math.cos(Math.PI + i / 10 * Math.PI) * 36, -22 + Math.sin(Math.PI + i / 10 * Math.PI) * 20);
    cut(g, p, PAL.royal, 121, 0.5);                                                               // the velvet cap inside
    w = cut(g, CROWN, PAL.gold, 122, 0.5);
    P.inside(g, w, function () {
      poly(g, [26, -26, 50, -50, 46, 2, 30, 2], GOLD_SH); poly(g, [0, -62, 26, -26, 20, 2, 10, 2], mix(PAL.gold, GOLD_SH, 0.5));   // facets turned from the sun
      poly(g, [-50, -50, -26, -26, -34, 2, -46, 2], PAL.goldPale);
    });
    quad(g, -48, -14, 96, 16, GOLD_SH, 123, 1); quad(g, -47, -13.4, 93, 4, PAL.gold, 124, 0.6);     // the band, set with gems
    for (i = 0; i < 3; i++) {
      diamond(g, GEMS[i][1], -5.6, 6, GEMS[i][0]); rect(g, GEMS[i][1] - 2.5, -9.5, 2.2, 2.2, PAPER);
      u = (i - 1) * 50; poly(g, P.blobPts(u, (i === 1 ? -62 : -50) - 5, 6, 6, 125 + i, 9, 0.05), PAL.goldPale);
    }
    diamond(g, 0, -32, 9.4, PAL.coral); rect(g, -4, -38, 3, 3, PAPER);
  }
  /** what rides on the roof. Each one idles on its own loop and leans with the suspension (sway, radians), a little more than the body does. */
  function topperArt(ctx, L, t, reduced, open, sway) {
    var bob = reduced ? 0 : Math.sin(t * 2.2) * 2, x = -42, i, u;
    if (L.topper === 'none') return;
    fr(ctx, x - 26, -220, 52, 10, 3, tl(METAL)); fr(ctx, x - 24, -219, 46, 3, 1.5, tl(ST[0]));     // roof mount
    if (L.topper === 'lemon') {
      ctx.save(); ctx.translate(x, -214); ctx.rotate(sway + (reduced ? 0 : Math.sin(t * 1.1) * 0.025)); ctx.translate(0, -38 + bob); ctx.rotate(-0.12);
      spr(ctx, 'top-lemon', -68, -48, 140, 82, paintLemonTop);
      ctx.restore();
    } else if (L.topper === 'cup') {
      var slosh = reduced ? 0 : Math.sin(t * 1.7) * 2 - sway * 60;
      ctx.save(); ctx.translate(x, -216 + bob * 0.4); ctx.rotate(sway * 0.6);
      ctx.save(); ctx.translate(26, -72); ctx.rotate(reduced ? 0 : Math.sin(t * 1.7 + 1) * 0.04);                  // the straw rocks in the drink
      spr(ctx, 'top-straw', -10, -42, 28, 44, paintStraw); ctx.restore();
      spr(ctx, 'top-cup', -44, -94, 88, 96, paintCupTop);
      poly(ctx, [-24.6, -61.6 + slosh * 0.8, 24.6, -61.6 - slosh * 0.8, 24.4, -57.4 - slosh * 0.8, -24.4, -57.4 + slosh * 0.8], tl(PAL.lemonPale));   // the drink rocks
      ctx.fillStyle = tl(PAL.lemonPale);                                                                               // and bubbles are on their way up
      for (i = 0; i < 3 && !reduced; i++) { u = (t * 0.45 + i / 3) % 1; ctx.beginPath(); ctx.arc(-12 + i * 10 + Math.sin(u * 9 + i) * 2, -4 - u * 50, 2.4 - u, 0, TAU); ctx.fill(); }
      ctx.restore();
    } else if (L.topper === 'squeezy') {
      fr(ctx, x - 5, -238, 10, 22, 3, tl(METAL));
      ctx.save(); ctx.translate(x, -232); ctx.rotate(sway * 1.6 + (reduced ? 0 : Math.sin(t * 1.6) * 0.06));         // a bobble head on its post
      if (SS.Mascot && SS.Mascot.draw) SS.Mascot.draw(ctx, 0, -40 + bob, 104);
      else disc(ctx, 0, -38, 40, tl(PAL.lemon));
      ctx.restore();
    } else if (L.topper === 'crown') {
      ctx.save(); ctx.translate(x, -218 + bob * 0.6); ctx.rotate(sway * 0.5);
      spr(ctx, 'top-crown', -58, -76, 116, 80, paintCrown);
      ctx.save(); poly(ctx, CROWN); ctx.clip(); sweep(ctx, t, reduced, 2.6, -50, 50, -62, 0, 0.6); ctx.restore();
      glints(ctx, t, reduced, [-34, -40, 20, -56, 40, -10], 7, 1.7);
      ctx.restore();
    } else if (L.topper === 'horn') {
      var call = open > 0.5 && !reduced, pulse = call ? 1 + 0.05 * Math.sin(t * 15) : 1, acc = L.accent === PAPER ? PAL.coral : L.accent;
      fr(ctx, x - 4, -250, 8, 34, 3, tl(METAL_LO));
      ctx.save(); ctx.translate(x, -256); ctx.rotate(-0.1 + sway); ctx.scale(pulse, pulse);
      spr(ctx, 'top-horn' + acc, -28, -30, 64, 60, function (g) { paintHorn(g, acc); });
      if (call) waves(ctx, 30, 0, (t * 1.2) % 1);                                                // it calls out while trading
      ctx.restore();
    }
  }
  /** BAKE. inside the serving hatch: the dark of the kitchen (lit: lamp-warm, for after dark) and a shelf of stock on the back wall */
  function hatchInside(g, lit) {
    var x0 = WIN.x0, y0 = WIN.y0;
    function c(col) { return lit ? col : mix(col, DARK, 0.42); }
    quad(g, x0, y0, 156, 58, lit ? mix(PAL.lemonPale, LAMP, 0.6) : DARK, 60, 1);
    quad(g, x0, y0 + 25, 156, 4, lit ? WO[0] : mix(WO[2], DARK, 0.3), 61, 0.6);
    quad(g, x0 + 10, y0 + 9, 11, 16, c(PAPER), 62, 0.8); quad(g, x0 + 24, y0 + 13, 11, 12, c(PAPER), 63, 0.8);       // spare cups
    rect(g, x0 + 11, y0 + 14, 9, 3, c(PAL.coral)); rect(g, x0 + 25, y0 + 17, 9, 3, c(PAL.coral));
    quad(g, x0 + 104, y0 + 10, 10, 15, c(PAL.berry), 64, 0.8); quad(g, x0 + 117, y0 + 7, 8, 18, c(PAL.leaf), 65, 0.8);
    poly(g, P.blobPts(x0 + 134, y0 + 19, 6, 5.8, 66, 9, 0.05), c(PAL.lemon)); poly(g, P.blobPts(x0 + 145, y0 + 20, 5.5, 5.3, 67, 9, 0.05), c(PAL.lemonDeep));
  }
  function cleanName(s) { for (var o = '', i = 0, ch; i < s.length; i++) { ch = s.charAt(i); if (ch === ' ' || P.GLYPHS.indexOf(ch) >= 0) o += ch; } return o.trim(); }
  /** BAKE. everything on the truck that never moves: the body and its wrap, the cab, the hatch, the slate, the name */
  function paintTruck(g, L, boardOut, roof) {
    var col = L.gold ? PAL.gold : L.paint, dk = L.gold ? GOLD_SH : P.shaded(col, 1.15), lt = L.gold ? PAL.goldPale : P.tinted(col, 0.36), acc = L.accent, i, x, w, nm, fs, tw;
    quad(g, -160, -224, 32, 13, ST[1], 11, 1.2); quad(g, -160, -224, 31, 3.6, ST[0], 12, 0.6);       // roof vent
    rect(g, -154, -218.4, 20, 1.3, METAL_LO); rect(g, -154, -215, 19, 1.3, METAL_LO);
    for (i = 0; i < 2; i++) well(g, WHEELS[i], -WHEEL_R, 35, mix(dk, VIOLET, 0.55), 20 + i);
    w = P.paint(g, BODY, col, { seed: 3, rag: 1, tracks: 0.42, amp: 0.9, turn: 0.13, shade: dk, under: UNDER });
    P.inside(g, w, function () {
      P.paint(g, [-190, -62, -60, -63.6, 60, -62, 190, -63.2, 190, -28, -190, -28], L.gold ? mix(GOLD_SH, PAL.goldDeep, 0.4) : mix(dk, VIOLET, 0.3), { seed: 23, rag: 1, tracks: 0.3, amp: 0.8 });   // the skirt turns under, away from the sky
      if (!L.gold) P.hatch(g, [-176, -58, 352, 20], { seed: 25, dir: -0.95, gap: 6, a: 0.2, shade: lum(col) < 0.75 });
      if (L.gold) {                                                                              // solid gold: flat facets of light, never a gradient
        P.dry(g, [-176, -186, -20, -187.4, 120, -185], 5, PAL.goldPale, { seed: 26, den: 'full', a: 0.8 });
        P.dry(g, [-176, -176, 10, -177, 124, -175.6], 2, PAL.goldPale, { seed: 27, den: 'dry' });
        P.dry(g, [-178, -120, -110, -121, -104, -120], 3, GOLD_SH, { seed: 28, den: 'dry' }); P.dry(g, [64, -120, 110, -121, 150, -119], 3, GOLD_SH, { seed: 29, den: 'dry' });
      }
      if (!L.gold) { P.scum(g, [-176, -200, -110, -204, -104, -176, -170, -172], lt, { seed: 18, den: 'thin', a: 0.5 }); P.scum(g, [66, -134, 140, -130, 176, -100, 150, -74, 70, -80], mix(col, UNDER, 0.5), { seed: 19, den: 'thin', a: 0.45 }); }
      wrapPaint(g, L, col);
      P.dry(g, [-172, -206.6, -40, -208, 106, -206.2], 4, lt, { seed: 21, den: 'dry' });               // the sun along the roof's shoulder: one dry stroke that skips
      P.dry(g, [153, -119.4, 160, -117.6, 168, -115], 3, lt, { seed: 22, den: 'dry' });                // and on the hood
      for (i = 0; i < 2; i++) { x = []; arch(x, WHEELS[i], -WHEEL_R, 38, -30); P.dry(g, x, 3.4, dk, { seed: 30 + i, den: 'thin', a: 0.8, amp: 0.3 }); }   // fender lips
      cut(g, [-190, -66.6, 0, -67.5, 190, -66.2, 190, -62, 0, -62.9, -190, -62.2], acc, 24, 0.5);
    });
    pane(g, CABGLASS, 31);
    rect(g, 87.4, -201, 1.4, 160, dk); rect(g, 145.4, -124, 1.4, 83, dk);                              // the door's seams
    quad(g, 138, -160, 9, 17, ST[1], 32, 1); rect(g, 139.6, -157.6, 2, 7, ST[0]);                      // wing mirror
    quad(g, 94, -124, 14, 5, acc === col ? dk : acc, 33, 0.8);
    poly(g, P.blobPts(118, -94, 18, 18, 34, 16, 0.03), PAPER);                                         // the badge's disc (Squeezy is laid on it live)
    for (i = 0; i < 3; i++) poly(g, P.blobPts(62 + i * 12, -213, 3.2, 3.2, 35 + i, 8, 0.08), PAL.lemonDeep);   // clearance lamps
    poly(g, P.blobPts(172, -100, 10, 10, 38, 12, 0.04), ST[1]); poly(g, P.blobPts(171.4, -100.6, 6.2, 6.2, 39, 10, 0.05), PAL.lemonPale);   // head lamp
    quad(g, 167, -85, 11, 6, PAL.lemonDeep, 40, 0.8);                                                  // indicator
    quad(g, -186, -100, 9, 20, PAL.coral, 41, 0.8); rect(g, -184, -97, 2.4, 6, P.tinted(PAL.coral, 0.5));   // tail lamp
    quad(g, 170, -60, 20, 15, ST[1], 42, 1.2); quad(g, 171, -59, 17, 4, ST[0], 43, 0.6);                // bumpers: stone metal, the top face lit
    quad(g, -190, -58, 16, 14, ST[1], 44, 1.2); quad(g, -189, -57, 13, 4, ST[0], 45, 0.6);
    quad(g, -187, -44, 14, 7, METAL_LO, 46, 0.8);                                                      // tailpipe
    // the serving hatch: a frame in the accent on its block of shade, the kitchen, the counter shelf
    quad(g, WIN.x0 - 4.4, WIN.y0 - 4, 168, 71, dk, 47, 1); quad(g, WIN.x0 - 6, WIN.y0 - 6, 168, 70, acc, 48, 1.2);
    hatchInside(g, false);
    quad(g, WIN.x0 - 7, WIN.y1 + 10, 172, 5.4, dk, 49, 0.8);
    quad(g, WIN.x0 - 10, WIN.y1 + 2, 176, 9, ST[0], 50, 1); quad(g, WIN.x0 - 9.4, WIN.y1 + 8, 175, 3, ST[1], 59, 0.5);
    if (!boardOut) paintBoard(g, -170, -166, 58, 62);
    nm = cleanName(L.name || '');
    if (nm) {                                                                                    // the name, lettered by brush over a loose swash and fitted to the panel
      // roof: parked behind the stand (a narrow view) the panel is behind the line and Sour Sam, so the name goes on the strip over the hatch
      tw = P.textW(nm, 1); fs = clamp((roof ? 214 : 246) / tw, 12, roof ? 19 : 23); tw = Math.min(roof ? 218 : 250, tw * fs); x = roof ? -106 : 0;
      P.dry(g, [-46 - tw / 2 - 6, -79 + x, -46, -82.5 + x, -46 + tw / 2 + 7, -78.4 + x], fs * 1.12, PAL.lemonPale, { seed: 71, den: 'full', a: lum(col) > 0.7 ? 0.8 : 1 });
      P.text(g, nm, -46, -81 + x + fs * 0.46, { size: fs, fill: PAL.ink, block: lum(acc) > 0.85 || lum(acc) < 0.3 ? PAL.lemonDeep : acc, seed: 7, align: 'center' });
    }
    if (L.lights === 'bulbs') {                                                                  // a string of glass bulbs along the roof, dark by day
      for (w = [], x = -174; x <= 104; x += 8) w.push(x, bulbY(x));
      P.line(g, w, PAL.pencil, 1.2, 0.85, 72);
      for (i = 0, x = -167; x < 104; x += 17.5, i++) poly(g, P.blobPts(x, bulbY(x) + 4, 3.8, 4.2, 73 + i, 8, 0.06), P.tinted(BULBS[i % 4], 0.2));
    }
  }
  var DAYLIGHT = { dayT: 0.5 }, NIGHTLIGHT = { dayT: 1.3 }, WINR = [WIN.x0, WIN.y0, WIN.x1, WIN.y0, WIN.x1, WIN.y1, WIN.x0, WIN.y1];

  function drawTruck(ctx, look, opts) {
    opts = opts || {};
    var L = resolve(look), t = opts.t || 0, night = clamp(opts.night || 0, 0, 1), red = !!opts.reduced, wet = clamp(opts.wet || 0, 0, 1);
    var open = opts.open == null ? 1 : clamp(opts.open, 0, 1), drive = clamp(+opts.driving || 0, 0, 1), rot = opts.wheel || 0;
    var price = opts.price != null ? opts.price : (SS.state && SS.state.truck && SS.state.truck.price) || (DATA.truck && DATA.truck.priceStart) || 2;
    var pEase = SS.ease.inOutCubic(open), boardOut = L.wrap === 'squeezy', lamps = !!opts.driver || drive > 0, lit = night > 0.05, i, ga = ctx.globalAlpha;
    var pitch = red ? 0 : clamp(opts.pitch || 0, -0.05, 0.05), buzz = drive > 0 && !red ? Math.sin(t * 19) * 0.8 * drive : 0;   // the engine shakes it a little
    var env = opts.env || (night > 0.5 ? NIGHTLIGHT : DAYLIGHT), y1 = WIN.y1, key = [L.paint, L.gold, L.accent, L.wrap, L.name, L.lights, boardOut, !!opts.roof].join('|');
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    SC = scaleOf(ctx); LP = P.light(env).p;
    carShadow(ctx, 392, WHEELS, WHEEL_R, env);
    if (wet > 0.05) {                                                                             // wet ground mirrors the paint and the lights
      smears(ctx, L.gold ? PAL.gold : L.paint, -172, 176, red ? 0 : t, wet * 0.3);
      if (lit && open > 0.5) puff(ctx, LAMP, -20, 16, 84, 16, wet * night * 0.5);
    }
    if (lit && open > 0.5) { ctx.save(); ctx.translate(-20, 10); ctx.scale(1, 0.16); glow(ctx, LAMP, 0, 0, 150, night * 0.45); ctx.restore(); }   // the lit hatch pools on the ground
    if (boardOut && open > 0.4) {                                                                 // the menu goes out on the pavement
      ctx.save(); ctx.translate(-212, 0); ctx.rotate(-0.04);
      spr(ctx, 'board', -34, -88, 68, 90, function (g) {
        poly(g, [-25.4, 0, -22.6, 0, -16.6, -70, -19.4, -70], WO[1]); poly(g, [22.6, 0, 25.4, 0, 19.4, -70, 16.6, -70], WO[2]);
        paintBoard(g, -25, -80, 50, 58);
      });
      boardPrice(ctx, -25, -80, 50, 58, price); ctx.restore();
    }
    ctx.save();
    ctx.translate(0, buzz + Math.abs(pitch) * 60); ctx.rotate(pitch);                             // the body rides on its springs; the wheels stay on the road
    spr(ctx, 'truck' + key, -198, -234, 396, 232, function (g) { paintTruck(g, L, boardOut, !!opts.roof); });
    if (L.wrap === 'squeezy' && SS.Mascot && SS.Mascot.draw) { ctx.save(); ctx.beginPath(); ctx.rect(-182, -206, 114, 140); ctx.rect(WIN.x0 - 6, WIN.y0 - 6, 170, 73); ctx.clip('evenodd'); SS.Mascot.draw(ctx, -136, -136, 108, { rot: -0.08 }); ctx.restore(); }
    if (L.gold || L.wrap === 'gold') {
      if (!red) { ctx.save(); poly(ctx, BODY); ctx.clip(); sweep(ctx, t, red, L.gold ? 3.6 : 2.8, -180, 182, -212, -36, L.gold ? 0 : 1.1); ctx.restore(); }
      glints(ctx, t, red, L.gold ? [-150, -196, 60, -190, 160, -64, -20, -50] : [40, -70, -60, -58], 7, 0.5);
    }
    if (wet > 0.05) {                                                                            // wet paint shines
      ctx.globalAlpha = ga * 0.6 * wet; rect(ctx, -176, -209, 286, 3, SHEEN);
      poly(ctx, [-128, -210, -110, -210, -122, -168, -140, -168], SHEEN); poly(ctx, [68, -210, 80, -210, 70, -170, 58, -170], SHEEN); ctx.globalAlpha = ga;
    }
    // the cab: the driver behind the glass, a streak of sky across it, Squeezy on the door
    if (opts.driver) {
      ctx.save(); poly(ctx, CABGLASS); ctx.clip();
      ctx.save(); ctx.translate(110, -87); crew(ctx, L, t * 2, 0.35); ctx.restore();
      ctx.beginPath(); ctx.ellipse(133, -147, 4, 10, -0.35, 0, TAU); ctx.strokeStyle = tl(PAL.umber); ctx.lineWidth = 3.2; ctx.stroke();   // the wheel
      poly(ctx, [96, -146, 104, -190, 108, -190, 100, -146], GLINT);
      ctx.restore();
    }
    if (SS.Mascot && SS.Mascot.draw) SS.Mascot.draw(ctx, 118, -95, 32);
    // the serving hatch: lamp-lit after dark, the vendor, and on the counter cups, a pitcher and the tip jar
    if (lit) { ctx.globalAlpha = ga * clamp(night * 2.5, 0, 1); LP = null; spr(ctx, 'hatchlit', WIN.x0 - 2, WIN.y0 - 2, 160, 62, function (g) { hatchInside(g, true); }); LP = P.light(env).p; ctx.globalAlpha = ga; }
    ctx.save(); poly(ctx, WINR); ctx.clip();
    if (opts.vendor !== false && open > 0.55) {
      ctx.save(); ctx.translate(-16, -54); ctx.scale(-1, 1);
      crew(ctx, L, t * 2, red ? 0.5 : 0.5 + 0.5 * SS.ease.inOutSine(0.5 + 0.5 * Math.sin(t * 2.4)));
      ctx.restore();
    }
    if (open > 0.3) { ctx.globalAlpha = ga * (lit ? 0.16 : 0.3); rect(ctx, WIN.x0, WIN.y0, 156, 9 * open, lit ? PAL.umber : VIOLET); ctx.globalAlpha = ga; }   // the awning's shade falls inside
    ctx.restore();
    if (lit) glow(ctx, LAMP, (WIN.x0 + WIN.x1) / 2, y1 + 10, 110, night * 0.3 * (0.4 + 0.6 * open));
    if (open > 0.55) {
      var fl = SS.state && DATA.byId(DATA.flavors, SS.state.flavor || 'classic'), drink = tl(gou((fl && fl.color) || PAL.lemon)), cup = tl(PAPER);
      for (i = 0; i < 3; i++) {
        poly(ctx, [-78 + i * 15, y1 - 10, -76.4 + i * 15, y1 - 10, -72.6 + i * 15, y1 - 22, -74.2 + i * 15, y1 - 22], tl(PAL.coral));
        poly(ctx, [-86 + i * 15, y1 - 14, -75 + i * 15, y1 - 14.4, -76 + i * 15, y1 + 2, -85 + i * 15, y1 + 2], cup); rect(ctx, -84.4 + i * 15, y1 - 9, 8, 7, drink);
      }
      fr(ctx, 8, y1 - 25, 19, 27, 3.5, tl(PIG.cerulean.c));                                                           // a pitcher of today's flavour
      rect(ctx, 9.5, y1 - 15, 16, 15.5, drink); rect(ctx, 9.5, y1 - 15, 16, 1.8, tl(PAL.lemonPale)); rect(ctx, 11.5, y1 - 22, 2.4, 18, GLINT);
      lemonSlice(ctx, 25, y1 - 25, 6.5, 0.5);
      fr(ctx, 35, y1 - 18, 15, 20, 4.5, tl(PIG.cerulean.c)); rect(ctx, 38, y1 - 7, 9, 6, tl(PAL.lemonDeep)); rect(ctx, 37.5, y1 - 14, 2, 9, GLINT);   // tip jar
    }
    awningArt(ctx, L, pEase);
    if (!boardOut) boardPrice(ctx, -170, -166, 58, 62, price);
    lightsArt(ctx, L, night, t, red);
    topperArt(ctx, L, t, red, open, pitch * 5);
    if (lit) {
      glow(ctx, PAL.coral, -186, -90, 18, night * (lamps ? 0.8 : 0.3));
      for (i = 0; i < 3; i++) glow(ctx, PAL.lemonDeep, 62 + i * 12, -215, 9, night * (lamps ? 0.8 : 0.55));
      if (lamps) disc(ctx, 171.4, -100.6, 6, PAL.lemonPale);
    }
    ctx.restore();
    if (lit) headBeam(ctx, 176, -100, 1, night * (lamps ? 1 : 0));
    if (opts.honk > 0 && opts.honk < 1 && !red) waves(ctx, 192, -92, opts.honk);                   // the horn, as it pulls out
    for (i = 0; i < 2; i++) wheel(ctx, WHEELS[i], WHEEL_R, rot, L.gold ? PAL.gold : L.accent === PAL.ink ? METAL : mix(L.accent, ST[0], 0.4));
    if (wet > 0.05 && !red) {
      drips(ctx, t, pEase > 0.5 ? WIN.x0 - 16 : -176, pEase > 0.5 ? WIN.x1 + 16 : 176, pEase > 0.5 ? WIN.y0 + 6 : -36, wet);
      for (i = 0; i < 2; i++) spray(ctx, WHEELS[i], WHEEL_R, t + i * 0.4, wet * drive);
    }
    if (!red) exhaust(ctx, -190, -40, t, drive * (1 - 0.4 * night));
    SC = 0; LP = null;
    ctx.restore();
  }

  /* ------------------------------------------------------------------ Mom's car */
  // a family wagon with wood sides, about 2.25x a person long and 0.85x tall (see backdrops.js): the cars of Maple Street
  // are its pattern (a cabin and a body, two shapes of paint; glass with its far half in shade; wheels under shaded arches)
  var CAR_R = 19, CAR_WHEELS = [-78, 81], CAR_COL = gou('#7fd3c8'), CAR_DK = P.shaded(CAR_COL, 1.15), SEAT = mix(PAL.kraft, WO[0], 0.4);
  var CARBODY = (function () {
    var p = [-112, -25];
    arch(p, CAR_WHEELS[0], -CAR_R, 25, -25); arch(p, CAR_WHEELS[1], -CAR_R, 25, -25);
    p.push(118, -25, 128, -27.5, 131.5, -37, 131.5, -52, 127, -61, 114, -66.5, 80, -70, 0, -71.6, -80, -70.6, -121, -70, -125, -56, -127.5, -40, -122, -29);
    return p;
  })();
  var DOOR = [0, -99, 36, -99, 47, -95.5, 53, -84, 57, -70, 58, -30, 0, -30], DOORGLASS = [6, -94, 33, -94, 43, -90.5, 50, -69, 6, -69];
  /** BAKE. the wood panel along the side (cut to the body or the door first): planks with grain, the same wood as the stand's */
  function woodBand(g) {
    var x, i = 0;
    P.paint(g, [-134, -60, 0, -61, 134, -59.6, 134, -42, 0, -42.8, -134, -42], WO[0], { seed: 171, ragPx: 0, amp: 0.5, tracks: 0.5 });
    P.dry(g, [-130, -58.4, -10, -59.2, 130, -58], 2.4, P.tinted(WO[0], 0.36), { seed: 172, den: 'dry' });
    for (x = -126; x < 124; x += 36, i++) {
      P.dry(g, [x, -52.5, x + 9, -54, x + 20 + H(i, 173) * 8, -52], 1.2, WO[1], { seed: 174 + i, den: 'full', a: 0.8 });
      if (i % 3 !== 1) P.dry(g, [x + 12, -46.5, x + 20, -47.2, x + 28, -46.8], 1.1, WO[1], { seed: 184 + i, den: 'dry' });
      rect(g, x + 30 + H(i, 175) * 5, -60.5, 1, 18.5, WO[1]);
    }
    rect(g, -134, -43.4, 268, 1.6, WO[1]);
  }
  function carSill(g) { P.paint(g, [-134, -40.5, 0, -41.6, 134, -40.2, 134, -20, -134, -20], mix(CAR_DK, VIOLET, 0.34), { seed: 176, rag: 1, tracks: 0.3, amp: 0.7 }); }
  function paintCarBody(g) {
    var lt = P.tinted(CAR_COL, 0.36), i, w;
    quad(g, -92, -115, 118, 6, ST[1], 177, 1); quad(g, -91, -115, 112, 2.2, ST[0], 178, 0.5);          // roof rack
    rect(g, -79.4, -109.4, 3, 6, METAL_LO); rect(g, 10.6, -109.4, 3, 6, METAL_LO);
    for (i = 0; i < 2; i++) well(g, CAR_WHEELS[i], -CAR_R, 26, mix(CAR_DK, VIOLET, 0.55), 179 + i);
    P.paint(g, [-123, -66, -119, -90, -114, -99.5, -99, -104.5, -30, -106, 36, -104, 52, -99, 66, -88, 83, -66], CAR_COL, { seed: 3, rag: 1, tracks: 0.3, amp: 0.8, turn: 0.1, shade: CAR_DK, under: UNDER });
    P.dry(g, [-108, -102, -30, -103.4, 34, -101.6], 2.4, lt, { seed: 181, den: 'dry' });               // the sun along the roof
    w = P.paint(g, CARBODY, CAR_COL, { seed: 5, rag: 1, tracks: 0.45, amp: 0.8, turn: 0.26, shade: CAR_DK, under: UNDER });
    P.inside(g, w, function () {
      P.dry(g, [-116, -68.2, 0, -69.6, 112, -65.6], 2.6, lt, { seed: 182, den: 'dry' });               // and along the shoulder
      woodBand(g); carSill(g);
      for (i = 0; i < 2; i++) { w = []; arch(w, CAR_WHEELS[i], -CAR_R, 28, -21); P.dry(g, w, 3, CAR_DK, { seed: 183 + i, den: 'thin', a: 0.8, amp: 0.3 }); }
    });
    pane(g, [-110, -72, -106.4, -94, -74, -94.4, -74, -72], 185); pane(g, [-66, -94, -8.6, -94.4, -8, -72, -66, -72.4], 186);
    rect(g, -70.6, -72, 1.3, 30, CAR_DK); quad(g, -64, -66.5, 13, 4.5, ST[1], 187, 0.6);               // the back door: seam and handle
    poly(g, P.blobPts(123, -55, 7.5, 7.5, 188, 11, 0.04), ST[1]); poly(g, P.blobPts(122.6, -55.4, 4.6, 4.6, 189, 9, 0.05), PAL.lemonPale);   // head lamp
    quad(g, -131, -66, 8, 15, PAL.coral, 190, 0.8); rect(g, -129.4, -63.5, 2, 5, P.tinted(PAL.coral, 0.5));
    quad(g, 114, -40, 22, 12, ST[1], 191, 1.2); quad(g, 115, -39.4, 19, 3.4, ST[0], 192, 0.5);          // bumpers: stone metal, the top face lit
    quad(g, -136, -40, 19, 12, ST[1], 193, 1.2); quad(g, -135, -39.4, 16, 3.4, ST[0], 194, 0.5);
  }
  /** BAKE. the driver's door, a panel of its own (it swings): the body's paint, its strip of wood, its glass */
  function paintDoor(g) {
    var w = P.paint(g, DOOR, CAR_COL, { seed: 195, ragPx: 0, amp: 0, tracks: 0.4 });
    P.inside(g, w, function () { woodBand(g); carSill(g); rect(g, 0, -99, 1.3, 70, CAR_DK); rect(g, 56.6, -72, 1.4, 44, CAR_DK); });
    pane(g, DOORGLASS, 196);
  }
  /** Mom in the driver's seat. The whole drawing is scaled (not the look's size), so her face thins down with her
      and she still reads through the glass. */
  function momSeated(ctx, t) { ctx.save(); ctx.translate(27, -19); ctx.scale(0.62, 0.62); momFigure(ctx, 1, null, t * 2, false, 0, true); ctx.restore(); }
  function drawCar(ctx, opts) {
    opts = opts || {};
    var rot = opts.wheel || 0, door = clamp(opts.door || 0, 0, 1), night = clamp(opts.night || 0, 0, 1), wet = clamp(opts.wet || 0, 0, 1), red = !!opts.reduced;
    var t = opts.t || 0, drive = clamp(+opts.driving || 0, 0, 1), lamps = !!opts.driver, lit = night > 0.05, i, ga = ctx.globalAlpha;
    var pitch = red ? 0 : clamp(opts.pitch || 0, -0.06, 0.06), swing = Math.cos(door * 1.25), env = opts.env || (night > 0.5 ? NIGHTLIGHT : DAYLIGHT);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    SC = scaleOf(ctx); LP = P.light(env).p;
    carShadow(ctx, 270, CAR_WHEELS, CAR_R, env);
    if (wet > 0.05) smears(ctx, CAR_COL, -122, 126, red ? 0 : t, wet * 0.3);
    ctx.save();
    ctx.translate(0, Math.abs(pitch) * 40 + (drive && !red ? Math.sin(t * 21) * 0.5 * drive : 0)); ctx.rotate(pitch);
    spr(ctx, 'car', -140, -120, 280, 118, paintCarBody);
    if (wet > 0.05) { ctx.globalAlpha = ga * wet; rect(ctx, -112, -102, 146, 2.5, SHEEN); poly(ctx, [-96, -103, -84, -103, -90, -74, -102, -74], SHEEN); ctx.globalAlpha = ga; }
    if (door > 0.02) {                                                                          // the cabin shows while the door is open
      poly(ctx, DOOR, tl(CABIN));
      ctx.save(); ctx.clip();
      fr(ctx, 6, -90, 24, 58, 9, tl(SEAT));
      if (opts.driver) momSeated(ctx, t);
      fr(ctx, 4, -46, 40, 14, 6, tl(P.shaded(SEAT, 0.5)));
      ctx.beginPath(); ctx.ellipse(47, -66, 4, 10, -0.3, 0, TAU); ctx.strokeStyle = tl(PAL.umber); ctx.lineWidth = 3.2; ctx.stroke();
      ctx.restore();
    }
    // the driver's door, hinged at its front edge: it swings toward us
    ctx.save(); ctx.translate(58, 0); ctx.scale(swing, 1); ctx.translate(-58, 0);
    spr(ctx, 'cardoor', -2, -101, 62, 73, paintDoor);
    if (opts.driver) { ctx.save(); poly(ctx, DOORGLASS); ctx.clip(); momSeated(ctx, t); ctx.restore(); }   // Mom at the wheel, sunhat and all, still seen through the glass as the door opens
    ctx.globalAlpha = ga * (1 - 0.7 * night); poly(ctx, [9.4, -72, 15.6, -90, 19, -90, 12.8, -72], GLINT); ctx.globalAlpha = ga;                                            // glass: a streak of the sky over her
    if (swing > 0.55) {                                                                         // edge-on they would smear into blobs
      fr(ctx, 8, -66.5, 13, 4.5, 2, tl(METAL));
      fr(ctx, 49, -80, 9, 10, 3.5, tl(METAL)); rect(ctx, 50.6, -78.4, 2, 5, tl(ST[0]));          // wing mirror
    }
    ctx.restore();
    if (lit) { if (lamps) disc(ctx, 122.6, -55.4, 4.4, PAL.lemonPale); glow(ctx, PAL.coral, -130, -58, 14, night * (lamps ? 0.8 : 0.3)); }
    ctx.restore();
    if (lit) headBeam(ctx, 127, -55, 0.72, night * (lamps ? 1 : 0));
    for (i = 0; i < 2; i++) wheel(ctx, CAR_WHEELS[i], CAR_R, rot, ST[0]);
    if (!red) {
      if (wet > 0.05) for (i = 0; i < 2; i++) spray(ctx, CAR_WHEELS[i], CAR_R, t + i * 0.4, wet * drive);
      exhaust(ctx, -134, -30, t, drive * 0.8 * (1 - 0.4 * night));
    }
    SC = 0; LP = null;
    ctx.restore();
  }

  /* ------------------------------------------------------------------ the street scene */
  // ground depth (world units from the back edge of the pavement, like laneY) of the truck's and the car's wheels:
  // just off the curb, so they stand in front of everyone on the pavement
  var TRUCK_Y = 126, CAR_Y = 138, TRUCK_K = 1.03;   // truck: about 1.8x a person to the roof (see backdrops.js)
  var BACK_Y = 5, BACK_K = 0.86, TUCK = 14;          // parked behind the stand (tk.left): wheels at the back of the pavement, a little smaller, the nose just behind the stand's end
  var NONE = 0, PARKED = 1, LEAVE = 2, ARRIVE = 3;
  var tk = { mode: NONE, left: false, x: null, x0: 0, t: 0, wheel: 0, horn: false, vel: 0, acc: 0, sus: { p: 0, v: 0 } }, dex = { at: -1e9, on: false };
  /** is the truck standing at home right now? (a trip planned this morning has not left yet) */
  function truckHome(st) {
    var T = st && st.truck, R = T && T.route;
    if (!T || st.phase === 'title') return false;
    if (!R) return T.at === 'home';
    return R.from === 'home' && R.left === R.total && st.phase === 'prep';
  }
  function dexToday(st) {
    var now = performance.now(), info = null;
    if (now - dex.at < 300) return dex.on;
    dex.at = now; dex.on = false;
    if (!st || (st.phase !== 'prep' && st.phase !== 'day')) return false;
    try { info = SS.Sim && SS.Sim.dealerInfo ? SS.Sim.dealerInfo() : null; } catch (e) { info = null; }
    dex.on = info ? !!info.present : !!(st.dealer && st.dealer.day === st.day);
    return dex.on;
  }
  /** where the parked truck's middle goes: clear of the stand's widest props, and of Dex's trunk and sign on days he visits.
   *  On a narrow view (a portrait phone) that spot is off the edge, so it parks left of the stand instead (tk.left). */
  function parkX(st, view) {
    var dexIn = dexToday(st), half = 198 * TRUCK_K, min = dexIn ? W.DEALER_X + 128 : W.STAND_X + W.STAND_W / 2 + 4, x = (dexIn ? min : W.STAND_X + 228) + half, right;
    tk.left = false;
    if (!view || !isFinite(view.x1)) return x;
    // all of it stays in the picture, name and all: it closes up to the counter (or to Dex). Where even that is too tight
    // (a portrait phone) it parks up the pavement BEHIND the stand instead, drawn before it (drawBack) so it covers neither the
    // stand, its sign, the customers nor Sour Sam. Its name is lettered on the roof strip there (paintTruck roof) and all of it
    // stays in the picture, short of the stand's awning: the cab goes behind the stand and the tail may leave the picture
    right = view.x1 - 6 / view.scale; tk.left = right - min < 2 * half;
    if (tk.left) return Math.min(Math.max(W.STAND_X - 116 + TUCK - half * BACK_K, view.x0 + 8 / view.scale + 164 * TRUCK_K * BACK_K), W.STAND_X - 120 - 72 * TRUCK_K * BACK_K);
    return Math.max(min + half, Math.min(x, right - half));
  }
  /** suspension: the body pitches against the way the speed changes (squat pulling away, nose down braking), then
      rocks back and settles on a spring. s { vel, acc, sus }, x0 -> x1 over dt, gain radians per unit of acceleration. */
  function ride(s, x0, x1, dt, gain) {
    if (!(dt > 0)) return;
    var v = (x1 - x0) / dt;
    if (Math.abs(v) > 6000) v = 0;                                           // it was placed, not driven
    s.acc = SS.damp(s.acc, (v - s.vel) / dt, 22, dt); s.vel = v;
    spring(s.sus, clamp(-s.acc * gain, -0.034, 0.034), 190, 9, dt);
  }
  function rollTo(nx) { tk.wheel += (nx - tk.x) / (WHEEL_R * TRUCK_K); tk.x = nx; }
  function updateTruck(dt, view, env) {
    var st = SS.state, home = truckHome(st), tgt = parkX(st, view), was = tk.x, u;
    if (tk.mode === LEAVE) {
      tk.t += dt;
      if (!tk.horn && tk.t > 0.35) { tk.horn = true; if (SS.Audio && SS.Audio.play) { try { SS.Audio.play('horn'); } catch (e) { /* audio is optional */ } } }
      if (env.reduced || tk.t > 3.6 || tk.x - 200 > view.x1 + 40) tk.mode = NONE;
      else if (tk.t <= 0.8) tk.x = tk.x0 = tgt;              // honking: keep to the spot while the camera settles from the morning view
      else { u = (tk.t - 0.8) / 2.6; rollTo(tk.x0 + 1200 * u * u); }
    } else if (tk.mode === ARRIVE) {
      tk.t += dt; u = Math.min(1, tk.t / 2.8);
      rollTo(lerp(tk.x0, tgt, u * (2 - u)));                 // steady braking all the way in, so it noses down and rocks back as it stops
      if (u >= 1 || env.reduced) { tk.mode = home ? PARKED : NONE; tk.x = tgt; }
    } else if (home) {
      if (tk.mode !== PARKED || tk.x == null || env.reduced) tk.x = tgt;
      else if (Math.abs(tgt - tk.x) > 0.5) rollTo(SS.damp(tk.x, tgt, 1.6, dt));         // shuffle along to make room for Dex
      tk.mode = PARKED;
    } else tk.mode = NONE;
    if (tk.mode === NONE || was == null || env.reduced) { tk.vel = tk.acc = tk.sus.p = tk.sus.v = 0; }
    else ride(tk, was, tk.x, dt, 6e-5);
  }
  function drawSceneTruck(ctx, view, env, L, back) {
    if (tk.mode === NONE || tk.x == null || !tk.left !== !back) return;
    var s = view.scale * TRUCK_K * (back ? BACK_K : 1), x = view.toX(tk.x), y = view.groundY + (back ? BACK_Y : TRUCK_Y) * view.scale;
    if (x + 400 * s < 0 || x - 330 * s > view.w) return;                                          // the head beam reaches 380 ahead
    var going = tk.mode === LEAVE ? (tk.t < 0.8 ? 0.6 : 1) : tk.mode === ARRIVE ? 1 - SS.smooth((tk.t - 2) / 0.8) : 0;
    var st = SS.state, look = st && st.custom && st.custom.truck;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    drawTruck(ctx, look, { open: 0, driving: going, wheel: tk.wheel, night: L.night, warm: L.warm, wet: env.weather ? env.weather.wet : 0, t: env.t, reduced: env.reduced,
      driver: tk.mode !== PARKED, vendor: false, pitch: tk.sus.p, honk: tk.mode === LEAVE ? (tk.t - 0.35) / 0.5 : 0, env: env, roof: back });
    ctx.restore();
  }
  SS.on('truck:depart', function (p) {
    if (p && p.from === 'home' && tk.mode === PARKED) { tk.mode = LEAVE; tk.t = 0; tk.x0 = tk.x; tk.horn = false; }
  });
  function driveIn() { var v = SS.view; tk.mode = ARRIVE; tk.t = 0; tk.x0 = Math.min(v && v.x0 != null ? v.x0 : 0, W.STAND_X - 600) - 260; tk.x = tk.x0; }
  SS.on('truck:arrive', function (p) { if (p && p.city === 'home') driveIn(); });
  SS.on('truck:buy', driveIn);

  /* Mom's grocery run. Driven by the game clock (state.today.clock), so it keeps pace at every speed and freezes when paused.
     Arrival takes the warning's eta (fractions of it below); the bags land exactly when 'groceries' fires; then she waves and leaves. */
  // the car pulls up just past the stand's right end (in front of it, it hid the counter and the queue's feet); she walks
  // back along the car and up to the pavement's front edge by the stand, where nobody on the pavement can be in front of her.
  // On a portrait phone the car's spot is off the edge: you see her drive past, then walk in.
  var mom = null, CAR_K = 0.97, STOP_R = W.STAND_X + 250, STOP_L = W.STAND_X - 250, STOP_X = STOP_R, SPOT = { x: W.STAND_X + 100, y: 8 + 0.94 * (W.SIDEWALK_H - 8) };
  var PATH = [[0, CAR_Y + 4], [0, CAR_Y + 4], [SPOT.x, SPOT.y]], BACKWARD = true, LEN1 = 0, LEN2 = 0;
  /** where the car stops this run. With the truck at home its usual spot is right over the truck's name, so it stops short of
      the stand instead (left of it), and she walks on along the kerb. */
  function setStop() {
    var v = SS.view;
    STOP_X = tk.mode === NONE || tk.left ? STOP_R : Math.max(STOP_L, (v && isFinite(v.x0) ? v.x0 : STOP_L) + 142);   // all of the car in the picture on a phone too
    PATH[0][0] = STOP_X + 29 * CAR_K; PATH[1][0] = STOP_X === STOP_R ? STOP_X - 150 * CAR_K : SPOT.x - 34;
    BACKWARD = PATH[1][0] < PATH[0][0];
    LEN1 = Math.abs(PATH[1][0] - PATH[0][0]); LEN2 = Math.hypot(PATH[2][0] - PATH[1][0], PATH[2][1] - PATH[1][1]);
  }
  setStop();
  var pose = { car: 0, wheel: 0, door: 0, driver: true, out: false, x: 0, y: 0, dir: 1, walk: 0, carry: true, wave: 0, heart: -1, bags: -1 };
  SS.on('groceries:incoming', function (p) {
    var st = SS.state, td = st && st.today, g = td && td.groceries, eta = Math.max(0, Number(p && p.eta) || 0);
    if (!td) return;
    setStop();
    var at = g && !g.done && isFinite(g.at) ? g.at : td.clock + eta;
    mom = { A: at - eta, at: at, E: Math.max(0.001, eta), landed: false, exit: -1, x0: 0, seen: false, px: null, door0: 0, out0: false, face: 1, vel: 0, acc: 0, sus: { p: 0, v: 0 } };
  });
  SS.on('groceries', function () { if (mom) mom.landed = true; });
  SS.on('phase', function (p) {
    if (!mom || (p && p.to === 'day')) return;
    if (mom.seen && mom.exit < 0) { mom.exit = 0; mom.x0 = pose.car; } else if (mom.exit < 0) mom = null;   // the day ended first: she hops in and drives off
  });
  /** a point k (0..1) along the walk from the car door to the stand */
  function walkAt(k, o, back) {
    var d = k * (LEN1 + LEN2), q;
    if (d <= LEN1) { o.x = PATH[0][0] + (BACKWARD ? -d : d); o.y = PATH[0][1]; o.dir = (back ? -1 : 1) * (BACKWARD ? -1 : 1); }
    else { q = (d - LEN1) / LEN2; o.x = lerp(PATH[1][0], PATH[2][0], q); o.y = lerp(PATH[1][1], PATH[2][1], q); o.dir = (PATH[2][0] < PATH[1][0]) === !back ? -1 : 1; }
    o.walk = d / 7;
  }
  /** where everything is at game clock `c`; false once the run is over */
  function momPose(c, view, red) {
    var M = mom, E = M.E, u = (c - M.A) / E, v = c - M.at, P = pose, gone = M.landed || v > 0.5, f;
    var x0 = Math.min(view.x0, STOP_X - 500) - 140, x1 = Math.max(view.x1, STOP_X + 500) + 140;
    P.out = false; P.door = 0; P.driver = true; P.carry = !M.landed; P.wave = 0; P.heart = -1; P.bags = -1; P.walk = 0; P.dir = 1;
    if (u < 0) return false;
    if (!M.s1 && u >= 0.3) { M.s1 = 1; SS.sfx('brake', { kind: 'car' }); }      // she pulls up, shuts her door, and shuts it again to leave
    if (!M.s2 && u >= 0.5) { M.s2 = 1; SS.sfx('door'); }
    if (!M.s3 && v >= 3.85) { M.s3 = 1; SS.sfx('door'); }
    if (red) {                                                     // reduced motion: no driving or walking, just the moments
      if (v > 2) return false;
      P.car = STOP_X; P.driver = false; P.out = true; P.x = SPOT.x; P.y = SPOT.y; P.dir = -1;
      return true;
    }
    if (v < 0 || !gone) {                                          // on the way in
      f = Math.min(1, u / 0.32); P.car = lerp(x0, STOP_X, f * (2 - f));
      P.door = SS.smooth((u - 0.32) / 0.08) * (1 - SS.smooth((u - 0.46) / 0.08));
      if (u >= 0.38) { P.out = true; P.driver = false; walkAt(clamp((u - 0.42) / 0.58, 0, 1), P); }
      return true;
    }
    P.car = STOP_X; P.driver = false;
    if (v < 1.2) {                                                 // bags down, a wave and a heart
      P.out = true; walkAt(1, P); P.walk = 0;
      if (M.landed) { P.wave = v; P.heart = v / 1.2; P.bags = v; }
    } else if (v < 3.4) {                                          // back to the car
      P.out = true; walkAt(1 - (v - 1.2) / 2.2, P, true);
      if (M.landed) P.bags = v;
    } else if (v < 3.9) { P.door = 1 - SS.smooth((v - 3.5) / 0.4); P.driver = v > 3.6; if (v < 3.55) { P.out = true; walkAt(0, P, true); P.walk = 0; } }
    else if (v < 5.8) { P.driver = true; P.car = lerp(STOP_X, x1, Math.pow((v - 3.9) / 1.9, 2)); }
    else return false;
    if (P.bags > 1.2) P.bags = -1;
    return true;
  }
  function drawMom(ctx, view, env, P) {
    // nearer than the front lane she would tower over the car: cap the perspective there
    var lane = Math.min(1, (P.y - 8) / (W.SIDEWALK_H - 8)), s = view.laneScale(lane), x = view.toX(P.x), y = view.groundY + P.y * view.scale, top, k, f = mom.face;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    SC = scaleOf(ctx); LP = SS.Paint.light(env).p;
    ART.shadow(ctx, 0, 1, 46, env);
    ctx.save(); ctx.scale(f < 0 ? Math.min(f, -0.25) : Math.max(f, 0.25), 1);                       // she turns round, she does not flip
    top = momFigure(ctx, 1, P.walk ? P.walk : null, env.t * 2, P.carry, P.wave && !env.reduced ? P.wave : 0);
    if (P.bags >= 0) {                                             // set down in front of her (a little squash as they land), then off they fly (fx.js)
      k = 1 - SS.smooth((P.bags - 0.85) / 0.35); f = env.reduced ? 1 : SS.ease.inCubic(Math.min(1, P.bags / 0.2));
      ctx.save(); ctx.translate(lerp(26, 24, f), lerp(-40, 0, f)); ctx.scale(k * (1 + 0.1 * Math.sin(Math.PI * clamp((P.bags - 0.2) / 0.22, 0, 1))), k * (1 - 0.12 * Math.sin(Math.PI * clamp((P.bags - 0.2) / 0.22, 0, 1))));
      groceryBags(ctx, -20, 0, 110); ctx.restore();
    }
    ctx.restore();
    if (P.heart >= 0 && P.heart < 1) {
      k = ctx.globalAlpha; ctx.globalAlpha = k * (1 - SS.smooth((P.heart - 0.6) / 0.4));
      heart(ctx, 6, -top - 22 - (env.reduced ? 0 : P.heart * 30), 9 * (0.6 + 0.4 * SS.ease.outBack(Math.min(1, P.heart * 4))), PAL.berry);
      ctx.globalAlpha = k;
    }
    SC = 0; LP = null;
    ctx.restore();
  }
  function drawMomRun(ctx, view, env, L) {
    var st = SS.state, td = st && st.today, P = pose, M = mom, cy, cs, cx;
    if (!M) return;
    if (M.exit >= 0) {                                             // real time: the day is over, she just drives away
      M.exit += env.dt;
      P.car = M.x0 + 900 * Math.pow(M.exit / 1.6, 2); P.out = false; P.door = 0; P.driver = true;
      if (M.exit > 1.6 || env.reduced) { mom = null; return; }
    } else if (!td || !momPose(td.clock, view, env.reduced)) { if (td && td.clock > M.at) mom = null; return; }
    M.seen = true;
    if (M.px != null && !env.reduced) ride(M, M.px, P.car, env.dt, 5e-5);
    if (M.door0 > 0.05 && P.door <= 0.05) M.sus.v += 0.3;          // the door thumps shut and the car rocks
    M.px = P.car; M.door0 = P.door;
    M.face = env.reduced || !M.out0 ? P.dir : SS.damp(M.face, P.dir, 16, env.dt); M.out0 = P.out;   // she steps out already facing her way, then turns smoothly
    P.wheel = P.car / (CAR_R * CAR_K);
    cs = view.scale * CAR_K; cx = view.toX(P.car); cy = view.groundY + CAR_Y * view.scale;
    var momFront = P.out && P.y > CAR_Y;
    if (P.out && !momFront) drawMom(ctx, view, env, P);
    if (cx + 290 * cs > 0 && cx - 230 * cs < view.w) {                                            // beam ahead, exhaust behind
      ctx.save(); ctx.translate(cx, cy); ctx.scale(cs, cs);
      drawCar(ctx, { wheel: P.wheel, door: P.door, driver: P.driver, driving: clamp(Math.abs(M.vel) / 160, 0, 1), night: L.night, wet: env.weather ? env.weather.wet : 0,
        t: env.t, pitch: M.sus.p, env: env, reduced: env.reduced });
      ctx.restore();
    }
    if (momFront) drawMom(ctx, view, env, P);
  }

  function update(dt, view, env) { if (view && view.toX) updateTruck(dt, view, env); }
  function draw(ctx, view, env) {
    var L = SS.light(env.dayT || 0);
    drawSceneTruck(ctx, view, env, L);
    drawMomRun(ctx, view, env, L);
  }

  /* the nine campaign postcards are in js/vehicles-postcards.js, which adds SS.Vehicles.drawPostcard; kit is what it borrows */
  function drawBack(ctx, view, env) { drawSceneTruck(ctx, view, env, SS.light(env.dayT || 0), true); }
  SS.Vehicles = { drawTruck: drawTruck, drawCar: drawCar, update: update, draw: draw, drawBack: drawBack, kit: { rr: rr, glow: glow, person: person, wheel: wheel, WHEEL_R: WHEEL_R } };
})();
