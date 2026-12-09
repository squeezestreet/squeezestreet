/* Squeeze Street — vehicles.js: the food truck (in the street scene and on campaign postcards) and Mom's car.
 *   SS.Vehicles.drawTruck(ctx, look, opts)   side view, origin on the ground under the middle, facing +x, ~360 units long.
 *       look = state.custom.truck (missing fields fall back to DATA.customDefaults().truck)
 *       opts { open 0..1 (awning, default 1), driving 0..1, wheel radians, night 0..1, warm 0..1 (golden hour), wet 0..1 (rain),
 *              t seconds, price, vendor bool, driver bool, pitch radians (suspension, nose down is positive), honk 0..1 (one beat of the horn),
 *              env (SS.env, for the shadow; left out = plain daylight), reduced }
 *   SS.Vehicles.drawCar(ctx, opts)           Mom's family car, same conventions, ~265 long;
 *       opts { wheel, door 0..1, driver bool, driving 0..1, night, wet, t, pitch, env, reduced }
 *   SS.Vehicles.drawPostcard(ctx, w, h, cityId, t, look, opts)   a live scene of the truck in a city (campaign screen)
 *       opts { status 'trading'|'travelling'|'parked' (default: read from the state), weather {type}, reduced }
 *   SS.Vehicles.update / draw (called by render.js between the actors and the front props): the truck parked by the
 *       stand at home, its departure and return, and Mom's grocery run.
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, DATA = SS.DATA, ART = SS.ART, PAL = ART.pal, INK = ART.ink, TAU = Math.PI * 2;
  var mix = ART.mix, tint = ART.tint, shade = ART.shade, clamp = SS.clamp, lerp = SS.lerp, hash = SS.hash;
  var FONT = '"Bagel Fat One", "Arial Rounded MT Bold", system-ui, sans-serif', BODY_FONT = 'Figtree, system-ui, sans-serif';
  // materials: the same tyre, metal and glass on the truck, the car and the postcards
  var TYRE = mix(INK, PAL.asphalt, 0.35), TREAD = mix(INK, PAL.asphalt, 0.95), WELL = mix(INK, PAL.coolShade, 0.25), METAL = PAL.inkFaint, METAL_LO = shade(PAL.inkFaint, 0.5);
  var GLASS = tint(PAL.sky, 0.62), GLASS_NIGHT = mix(PAL.coolShade, PAL.sky, 0.22), CABIN = mix(PAL.coolShade, PAL.grape, 0.18), LAMP = '#fff1bf', SMOKE = mix(PAL.paper2, PAL.inkFaint, 0.9);
  var HI = 'rgba(255,255,255,.42)', HI_WARM = 'rgba(255,232,186,.5)', SHADE = 'rgba(27,31,59,.16)';

  /* ------------------------------------------------------------------ drawing kit (world units) */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function ink(ctx, fill, lw) { if (fill) { ctx.fillStyle = fill; ctx.fill(); } ctx.strokeStyle = INK; ctx.lineWidth = lw || 3; ctx.stroke(); }
  function box(ctx, x, y, w, h, r, fill, lw) { rr(ctx, x, y, w, h, r); ink(ctx, fill, lw); }
  function circ(ctx, x, y, r, fill, lw) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); if (lw === 0) { ctx.fillStyle = fill; ctx.fill(); } else ink(ctx, fill, lw); }
  function line(ctx, x1, y1, x2, y2, col, lw) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); }
  function lum(hex) { var n = parseInt(hex.slice(1, 7), 16); return (0.3 * (n >> 16 & 255) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255)) / 255; }
  var sprites = {};
  /** a soft round sprite, painted once per colour (never shadowBlur or a gradient per frame): 'g' a hot-centred glow, 'p' a full puff */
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
  /** light added to the scene (lamps, neon, lit windows) */
  function glow(ctx, col, x, y, r, a) {
    if (a <= 0.01) return;
    var op = ctx.globalCompositeOperation, ga = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * Math.min(1, a);
    ctx.drawImage(softSpr(col, 'g'), x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = op; ctx.globalAlpha = ga;
  }
  /** a soft blob of colour (exhaust, spray, colours smeared on a wet road) */
  function puff(ctx, col, x, y, rx, ry, a) {
    if (a <= 0.01) return;
    var ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * Math.min(1, a); ctx.drawImage(softSpr(col, 'p'), x - rx, y - ry, rx * 2, ry * 2); ctx.globalAlpha = ga;
  }
  function heart(ctx, x, y, r, fill) {
    ctx.beginPath(); ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.7, y - r * 1.3, x, y - r * 0.45);
    ctx.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.1, x, y + r * 0.9);
    ctx.closePath(); ink(ctx, fill, 2.5);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(x - r * 0.5, y - r * 0.35, r * 0.22, r * 0.14, -0.6, 0, TAU); ctx.fill();
  }
  function lemonSlice(ctx, x, y, r, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    circ(ctx, 0, 0, r, PAL.lemonPale, 2.2); circ(ctx, 0, 0, r * 0.78, PAL.lemon, 0);
    ctx.strokeStyle = PAL.lemonPale; ctx.lineWidth = Math.max(1, r * 0.12); ctx.beginPath();
    for (var i = 0; i < 6; i++) { ctx.moveTo(0, 0); ctx.lineTo(Math.cos(i * TAU / 6) * r * 0.74, Math.sin(i * TAU / 6) * r * 0.74); }
    ctx.stroke(); ctx.restore();
  }
  /** a damped spring: s {p, v} chases `to` and overshoots a little (suspension, things bolted to a roof) */
  function spring(s, to, k, c, dt) {
    dt = Math.min(dt, 0.05);
    s.v += ((to - s.p) * k - s.v * c) * dt; s.p += s.v * dt;
    return s.p;
  }
  /* ---- gold (Chapter 2 rewards): polished gradients made once per context and span, a sweeping glint, twinkles ---- */
  var AU = [0, '#fff4c4', 0.18, '#ffd94a', 0.44, '#e2a118', 0.5, '#b87406', 0.58, '#f2bd34', 0.8, '#ffe27a', 1, '#c98a12'];
  var AU_DEEP = [0, '#f8d45c', 0.4, '#d39418', 0.52, '#94570a', 0.64, '#e3a82c', 1, '#9f6208'];
  var auMaps = typeof WeakMap === 'function' ? new WeakMap() : null;
  function goldFill(ctx, y0, y1, deep) {
    var m = auMaps && auMaps.get(ctx), k = y0 + '|' + y1 + (deep ? 'd' : ''), g, st, i;
    if (!m && auMaps) auMaps.set(ctx, (m = new Map()));
    if (m && (g = m.get(k))) return g;
    st = deep ? AU_DEEP : AU; g = ctx.createLinearGradient(0, y0, 0, y1);
    for (i = 0; i < st.length; i += 2) g.addColorStop(st[i], st[i + 1]);
    if (m) { if (m.size > 60) m.clear(); m.set(k, g); }
    return g;
  }
  // the body is tall: a richer ramp so it stays gold (not cream) at postcard size, the dark band just under the window
  var AU_BODY = [0, '#ffe36e', 0.1, '#ffd23f', 0.32, '#f0b52a', 0.5, '#d9971a', 0.56, '#a86605', 0.61, '#f0b52a', 0.76, '#ffd95c', 0.88, '#e8a821', 1, '#9f6208'];
  function goldBody(ctx) {
    var m = auMaps && auMaps.get(ctx), g, i;
    if (!m && auMaps) auMaps.set(ctx, (m = new Map()));
    if (m && (g = m.get('body'))) return g;
    g = ctx.createLinearGradient(0, -212, 0, -36);
    for (i = 0; i < AU_BODY.length; i += 2) g.addColorStop(AU_BODY[i], AU_BODY[i + 1]);
    if (m) m.set('body', g);
    return g;
  }
  /** a bright streak sweeping across whatever is clipped, once every `per` seconds */
  function sweep(ctx, t, red, per, x0, x1, y0, y1, ph) {
    if (red) return;
    var h = y1 - y0, u = ((t + (ph || 0)) % per) / per * 1.7 - 0.35, x = x0 - h + u * (x1 - x0 + h), w = Math.max(10, h * 0.22);
    if (u < 0 || u > 1) return;
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + w, y1); ctx.lineTo(x + w + h * 0.6, y0); ctx.lineTo(x + h * 0.6, y0); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.32)'; ctx.fill();
    x += w * 1.35; w *= 0.3;
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + w, y1); ctx.lineTo(x + w + h * 0.6, y0); ctx.lineTo(x + h * 0.6, y0); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.58)'; ctx.fill();
  }
  function twinkle(ctx, x, y, r) {
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * 0.17, y - r * 0.17, x + r, y); ctx.quadraticCurveTo(x + r * 0.17, y + r * 0.17, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.17, y + r * 0.17, x - r, y); ctx.quadraticCurveTo(x - r * 0.17, y - r * 0.17, x, y - r); ctx.fill();
  }
  /** four-point glints that swell and vanish in turn at fixed spots (pts = [x, y, ...]) */
  function glints(ctx, t, red, pts, r, ph) {
    for (var i = 0; i < pts.length; i += 2) {
      var k = red ? (i ? 0 : 0.8) : Math.pow(Math.max(0, Math.sin(t * 1.9 + i * 1.37 + (ph || 0))), 6);
      if (k < 0.05) continue;
      glow(ctx, '#ffe9a8', pts[i], pts[i + 1], r * 2.4 * k, 0.7 * k);
      twinkle(ctx, pts[i], pts[i + 1], r * k);
    }
  }
  /* Gold flames, hot-rod style: fat licks rooted at the nose, each an S-curved teardrop, white-hot at the root and
     deepening to orange gold at the tip, overlapping like a real flame decal; the tips curl up and stay clear of the
     serving window. [root y, tip x, tip y, half-width], drawn back to front. */
  var LICKS = [[-44, 52, -50, 12], [-68, -46, -80, 20], [-94, 34, -92, 19], [-122, 74, -134, 17], [-150, 118, -166, 13]];
  function lick(ctx, f, k, hk) {
    var rx = 206, ry = f[0], dx = (f[1] - rx) * k, dy = (f[2] - ry) * k, h = f[3] * hk;
    ctx.moveTo(rx, ry - h);
    ctx.bezierCurveTo(rx + dx * 0.3, ry + dy * 0.3 - h * 1.25, rx + dx * 0.86, ry + dy * 0.86 - h * 0.95, rx + dx, ry + dy);
    ctx.bezierCurveTo(rx + dx * 0.8, ry + dy * 0.8 + h * 0.7, rx + dx * 0.3, ry + dy * 0.3 + h * 1.45, rx, ry + h);
    ctx.closePath();
  }
  function flameFill(ctx) {
    var m = auMaps && auMaps.get(ctx), g;
    if (!m && auMaps) auMaps.set(ctx, (m = new Map()));
    if (m && (g = m.get('flame'))) return g;
    g = ctx.createLinearGradient(206, 0, -50, 0);
    g.addColorStop(0, '#fff1b0'); g.addColorStop(0.25, '#ffd23f'); g.addColorStop(0.55, '#f5a614'); g.addColorStop(0.85, '#e07800'); g.addColorStop(1, '#c45f00');   // deep amber tips read on gold paint too
    if (m) m.set('flame', g);
    return g;
  }
  function flames(ctx, t, red) {
    var i, f;
    for (i = 0; i < LICKS.length; i++) {
      f = LICKS[i];
      ctx.beginPath(); lick(ctx, f, 1, 1); ctx.fillStyle = flameFill(ctx); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.beginPath(); lick(ctx, f, 0.5, 0.42); ctx.fillStyle = '#fffbe8'; ctx.fill();
    }
    ctx.save(); ctx.beginPath(); for (i = 0; i < LICKS.length; i++) lick(ctx, LICKS[i], 1, 1); ctx.clip();
    sweep(ctx, t, red, 2.8, -60, 210, -170, -30, 1.1); ctx.restore();
  }
  function opt(list, id, fallback) {
    for (var i = 0; list && i < list.length; i++) if (list[i].id === id) return list[i];
    return fallback ? opt(list, fallback) : null;
  }
  /** a look's ids resolved to colours, read defensively (old saves, half-made looks, unknown ids) */
  var DEFS = null;
  function resolve(look) {
    var C = (DATA.custom && DATA.custom.truck) || {}, d = DEFS || (DEFS = DATA.customDefaults ? DATA.customDefaults().truck : {}), l = look || {};
    var paint = opt(C.paint, l.paint, d.paint), acc = opt(C.accent, l.accent, d.accent), aw = opt(C.awning, l.awning, d.awning);
    var name = typeof l.name === 'string' ? l.name : (d.name || 'SQUEEZE STREET');
    return { paint: (paint && paint.color) || PAL.lemon, gold: !!(paint && paint.id === 'gold'), accent: (acc && acc.color) || '#ffffff', awning: (aw && aw.colors) || [PAL.coral, '#ffffff'],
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
  // the Squeezy uniform, like the stand crew; the cap takes the truck's accent
  var CREW = { skin: '#f2c29b', hair: '#a8672e', shirt: PAL.lemon, pants: '#2f3a6b', s: 0.82, cap: PAL.coral, apron: '#ffffff', blush: true };
  var CREW_O = { kind: 'vendor', mood: 1, hideLegs: true, breath: 0, armUp: 0 };
  function crew(ctx, L, breath, armUp) {
    CREW.cap = L.accent === '#ffffff' ? PAL.coral : L.accent; CREW_O.breath = breath; CREW_O.armUp = armUp;
    person(ctx, CREW, CREW_O);
  }
  var MOM = { skin: '#e3ab7f', hair: '#6b3b22', shirt: '#ff9ec4', shirt2: '#ffffff', pants: PAL.grape, s: 1, style: 'long', wear: 'jacket', legs: 'skirt', blush: true };
  var MOM_O = { kind: 'parent', mood: 1, phase: null, breath: 0, armUp: 0, hideLegs: false }, HAT = '#f4d58d';
  /** Mom: the shared rig in her cardigan and skirt, and on top of it her sunhat; origin at the feet, facing +x.
      s size (1 = on foot), phase (walk radians or null), carry, wave 0..1, seated (in the car: no legs). Returns her head-top height. */
  function momFigure(ctx, s, phase, breath, carry, wave, seated) {
    var H = W.CHAR_H * s, r = 0.165 * H, top, cy, by;
    MOM.s = s; MOM_O.phase = phase; MOM_O.breath = breath; MOM_O.hideLegs = !!seated;
    MOM_O.armUp = carry ? 0.42 : wave ? 0.78 + 0.22 * Math.sin(wave * 8) : 0;
    top = person(ctx, MOM, MOM_O) || 0.99 * H;
    if (carry) {                                                     // hugged to her chest, a hand round the front; they bounce a beat after her step
      by = phase != null ? Math.abs(Math.cos(phase - 0.5)) * 3 : 0;
      groceryBags(ctx, 0.05 * H, -0.36 * H - by, H);
      circ(ctx, 0.27 * H, -0.5 * H - by, 0.045 * H, MOM.skin, 2.5);
    }
    cy = -top + r * 1.08 + 3.5; by = cy - 0.56 * r;                  // the rig's head centre (hair lifts the top by 0.08 r)
    rr(ctx, -0.96 * r, -top - 9 * s, 1.92 * r, by + top + 9 * s + 2, 0.5 * r); ink(ctx, HAT, 3);
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(-0.4 * r, -top - 3 * s, 0.34 * r, 0.14 * r, -0.3, 0, TAU); ctx.fill();
    rr(ctx, -0.96 * r, by - 0.3 * r, 1.92 * r, 0.24 * r, 0.05 * r); ink(ctx, PAL.coral, 2);
    ctx.beginPath(); ctx.ellipse(0.12 * r, by, 1.78 * r, 0.33 * r, -0.05, 0, TAU); ink(ctx, HAT, 3);
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0.12 * r, by, 1.4 * r, 0.16 * r, -0.05, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
    circ(ctx, -0.62 * r, by - 0.2 * r, 0.2 * r, '#ffffff', 2); circ(ctx, -0.62 * r, by - 0.2 * r, 0.07 * r, PAL.lemon, 0);
    return top + 9 * s;
  }
  /** two paper bags overflowing with lemons, sugar, ice and cups; bottom-left at (x, y) */
  function groceryBags(ctx, x, y, H) {
    var k = H / 110, i;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    // what pokes out of the bags, back to front
    box(ctx, 4, -64, 13, 30, 3, '#ffffff', 2.2); ctx.fillStyle = PAL.coral; ctx.fillRect(5.5, -52, 10, 4);       // sugar sack
    for (i = 0; i < 4; i++) box(ctx, 26 - i * 0.5, -60 + i * 5, 12, 9, 2, '#ffffff', 2);                          // a stack of cups
    circ(ctx, 12, -48, 6.5, PAL.lemon, 2.2); circ(ctx, 21, -51, 6, PAL.lemon, 2.2); circ(ctx, 4, -44, 6, PAL.lemonDeep, 2.2);   // lemons
    ctx.beginPath(); ctx.moveTo(14, -54); ctx.quadraticCurveTo(18, -64, 25, -63); ctx.quadraticCurveTo(20, -55, 14, -54); ink(ctx, PAL.leaf, 2);
    box(ctx, 30, -46, 15, 16, 5, 'rgba(205,238,255,.95)', 2.2); ctx.fillStyle = '#ffffff'; ctx.fillRect(33, -42, 4, 4); ctx.fillRect(39, -39, 4, 4);   // ice
    // the bags: paper with a folded rim, lit from the left
    ctx.beginPath(); ctx.moveTo(-4, -42); ctx.lineTo(26, -42); ctx.lineTo(28, 0); ctx.lineTo(-6, 0); ctx.closePath(); ink(ctx, tint(PAL.wood, 0.25), 2.6);
    ctx.beginPath(); ctx.moveTo(20, -36); ctx.lineTo(46, -36); ctx.lineTo(47, 2); ctx.lineTo(19, 2); ctx.closePath(); ink(ctx, PAL.wood, 2.6);
    ctx.fillStyle = SHADE; ctx.fillRect(38, -34, 7, 34); ctx.fillRect(18, -40, 8, 38);
    ctx.strokeStyle = 'rgba(27,31,59,.35)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-3, -36); ctx.lineTo(25, -36); ctx.moveTo(21, -30); ctx.lineTo(45, -30); ctx.moveTo(4, -30); ctx.lineTo(3, -6); ctx.stroke();
    ctx.restore();
  }

  /* ------------------------------------------------------------------ parts every vehicle shares */
  /** a wheel standing on y = 0: the tread and the rim's holes turn with it, the highlights stay put (the light does not turn) */
  var treads = {}, SOLID = [];
  function wheel(ctx, x, r, rot, hub) {
    var y = -r, i, a;
    circ(ctx, x, y, r, TYRE, 3.5);
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.setLineDash(treads[r] || (treads[r] = [TAU * r * 0.84 / 28, TAU * r * 0.84 / 28])); ctx.lineCap = 'butt'; ctx.strokeStyle = TREAD; ctx.lineWidth = r * 0.14;   // 14 blocks round the tyre
    ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, TAU); ctx.stroke(); ctx.setLineDash(SOLID); ctx.lineCap = 'round';
    circ(ctx, 0, 0, r * 0.56, hub, 2.5);
    ctx.fillStyle = TYRE; ctx.beginPath();
    for (i = 0; i < 5; i++) { a = i * TAU / 5; ctx.moveTo(Math.cos(a) * r * 0.34 + r * 0.1, Math.sin(a) * r * 0.34); ctx.arc(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34, r * 0.1, 0, TAU); }
    ctx.fill();
    circ(ctx, 0, 0, r * 0.13, tint(hub, 0.55), 2);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r * 0.46, Math.PI * 1.06, Math.PI * 1.5); ctx.stroke();        // metal: a bright rim
    ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.arc(x, y, r * 0.7, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();   // the tyre's sheen
  }
  /** the shared contact shadow, flattened to lie under a long vehicle, and a darker patch where each tyre meets the road */
  function carShadow(ctx, w, wheels, r, env) {
    var wet = env && env.weather ? env.weather.wet || 0 : 0, ga = ctx.globalAlpha, i;
    ctx.save(); ctx.scale(1, 0.2); ART.shadow(ctx, 0, 6, w, env); ctx.restore();
    ctx.globalAlpha = ga * 0.26 * (1 - 0.6 * wet); ctx.fillStyle = INK;
    for (i = 0; i < wheels.length; i++) { ctx.beginPath(); ctx.ellipse(wheels[i], 1, r * 0.95, 3.4, 0, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = ga;
  }
  /** a head lamp after dark: a halo on the lens, a beam ahead and its pool on the road (x, y: the lens; k: lamp size) */
  function headBeam(ctx, x, y, k, a) {
    if (a <= 0.02) return;
    glow(ctx, LAMP, x + 3 * k, y, 30 * k, a);
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.13); ctx.scale(3.4, 1); glow(ctx, LAMP, 24 * k, 0, 26 * k, a * 0.6); ctx.restore();
    ctx.save(); ctx.translate(x + 120 * k, 4); ctx.scale(1, 0.2); glow(ctx, LAMP, 0, 0, 84 * k, a * 0.7); ctx.restore();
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
    puff(ctx, '#ffffff', x - r * 1.5, -r * 0.42, r * 1.7, r * 0.7, amt * 0.45);
    ctx.globalAlpha = ga * Math.min(1, amt); ctx.strokeStyle = 'rgba(226,241,255,.95)'; ctx.lineWidth = 2.2; ctx.beginPath();
    for (i = 0; i < 6; i++) {
      u = (t * 2.4 + i * 0.37) % 1; px = x - r * 0.7 - u * r * 2.6; py = -2 - Math.sin(u * Math.PI) * r * (0.45 + 0.13 * i);
      ctx.moveTo(px, py); ctx.lineTo(px - 3.5, py - 2 + u * 6);
    }
    ctx.stroke(); ctx.globalAlpha = ga;
  }
  /** sound you can see: three arcs spreading from (x, y); ph 0..1 is one beat */
  function waves(ctx, x, y, ph) {
    var ga = ctx.globalAlpha, i, u;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (i = 0; i < 3; i++) { u = (ph + i / 3) % 1; ctx.globalAlpha = ga * (1 - u); ctx.beginPath(); ctx.arc(x, y, 12 + u * 30, -0.6, 0.6); ctx.stroke(); }
    ctx.globalAlpha = ga;
  }
  /** rain running off an edge at height y0 between x0 and x1 and dripping to the ground */
  function drips(ctx, t, x0, x1, y0, amt) {
    var ga = ctx.globalAlpha, i, u, x, y;
    ctx.globalAlpha = ga * amt; ctx.strokeStyle = 'rgba(214,236,255,.9)'; ctx.lineWidth = 2; ctx.beginPath();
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

  /* ------------------------------------------------------------------ the food truck */
  var WHEEL_R = 27, WHEELS = [-112, 116];
  // the window, its awning and the name panel, in truck units
  var WIN = { x0: -98, x1: 58, y0: -162, y1: -104 };
  function bodyPath(ctx) {
    var i, a = Math.asin(9 / 34);
    ctx.beginPath(); ctx.moveTo(-168, -36);
    for (i = 0; i < 2; i++) { ctx.lineTo(WHEELS[i] - 34 * Math.cos(a), -36); ctx.arc(WHEELS[i], -WHEEL_R, 34, Math.PI + a, -a, false); }
    ctx.lineTo(172, -36); ctx.quadraticCurveTo(182, -36, 182, -48); ctx.lineTo(182, -98);
    ctx.quadraticCurveTo(182, -116, 164, -120); ctx.lineTo(150, -124);
    ctx.lineTo(122, -198); ctx.quadraticCurveTo(116, -212, 100, -212);
    ctx.lineTo(-166, -212); ctx.quadraticCurveTo(-180, -212, -180, -198); ctx.lineTo(-180, -48); ctx.quadraticCurveTo(-180, -36, -168, -36);
    ctx.closePath();
  }
  // lemon slices where the paint shows: along the roof strip, down the cab and across the skirt [x, y, r, turn]
  var SLICES = [[-150, -196, 15, 0.3], [-108, -206, 10, 1.2], [-62, -192, 12, 2.1], [-16, -204, 9, 0.7], [28, -193, 13, 1.7], [76, -180, 15, 2.6], [70, -128, 11, 0.4], [104, -128, 9, 1.1],
    [160, -76, 14, 2.2], [136, -52, 10, 0.9], [-178, -120, 13, 1.5], [-150, -50, 9, 0.2], [-58, -48, 10, 2.4], [-8, -52, 8, 1.3], [44, -47, 10, 0.6], [92, -58, 8, 2]];
  function wrapArt(ctx, L, t, red) {
    var x, y, i, k, ga = ctx.globalAlpha;
    if (L.wrap === 'gold') flames(ctx, t, red);
    else if (L.wrap === 'stripes') {
      ctx.fillStyle = L.accent; ctx.fillRect(-190, -60, 380, 9); ctx.fillRect(-190, -47, 380, 4);
      ctx.fillStyle = shade(L.accent, 0.3); ctx.fillRect(-190, -51, 380, 1.5);
      ctx.save(); ctx.translate(-150, -60); ctx.transform(1, 0, -0.6, 1, 0, 0);       // a swoosh up the back
      ctx.fillStyle = L.accent; ctx.fillRect(0, -130, 12, 130); ctx.fillRect(18, -110, 5, 110); ctx.restore();
    } else if (L.wrap === 'dots') {
      ctx.fillStyle = lum(L.paint) > 0.6 ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.3)';
      for (y = -204, k = 0; y < -30; y += 22, k++) for (x = -176 + (k % 2) * 15; x < 186; x += 30) { ctx.beginPath(); ctx.arc(x, y, 6.5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = L.accent; ctx.globalAlpha = ga * 0.55;
      for (y = -193, k = 0; y < -30; y += 44, k++) for (x = -161 + (k % 2) * 30; x < 186; x += 60) { ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = ga;
    } else if (L.wrap === 'slices') {
      for (i = 0; i < SLICES.length; i++) lemonSlice(ctx, SLICES[i][0], SLICES[i][1], SLICES[i][2], SLICES[i][3]);
    } else if (L.wrap === 'checker') {
      for (i = 0; i < 2; i++) for (x = -184, k = 0; x < 186; x += 12, k++) {
        ctx.fillStyle = (k + i) % 2 ? INK : '#ffffff'; ctx.fillRect(x, -60 + i * 12, 12, 12);
        ctx.fillStyle = (k + i) % 2 ? '#ffffff' : INK; if (i === 0) ctx.fillRect(x, -212, 12, 9);
      }
    }
  }
  function awningArt(ctx, L, p) {
    var x0 = WIN.x0 - 6, x1 = WIN.x1 + 6, top = WIN.y0 - 10 - 20 * p, bot = lerp(WIN.y1, WIN.y0 + 2, p), fl = 13 * p;
    var n = 8, cols = L.awning, i, ax, bx, sw = (x1 - x0 + 2 * fl) / n, r = sw / 2, f = lerp(0.84, 0.58, p), fy = lerp(top, bot, f);
    if (p > 0.05) {                                                       // the struts that hold it open
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath();
      ctx.moveTo(x0 + 6, WIN.y0 + 30); ctx.lineTo(x0 - fl + 4, bot); ctx.moveTo(x1 - 6, WIN.y0 + 30); ctx.lineTo(x1 + fl - 4, bot); ctx.stroke();
    }
    for (i = 0; i < n; i++) {
      ax = x0 + (x1 - x0) * i / n; bx = x0 - fl + sw * i;
      ctx.beginPath(); ctx.moveTo(ax, top); ctx.lineTo(ax + (x1 - x0) / n, top); ctx.lineTo(bx + sw, bot); ctx.arc(bx + r, bot, r, 0, Math.PI); ctx.closePath();
      ink(ctx, cols[i % cols.length], 2.5);
    }
    // fabric: light along the top, a fold of shade low on the canopy (the scalloped edge catches the light again)
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x0 + 2, top + 4, x1 - x0 - 4, 4);
    ctx.fillStyle = 'rgba(27,31,59,.13)'; ctx.beginPath(); ctx.moveTo(x0 - fl * f, fy); ctx.lineTo(x1 + fl * f, fy); ctx.lineTo(x1 + fl, bot); ctx.lineTo(x0 - fl, bot); ctx.closePath(); ctx.fill();
    box(ctx, x0 - 3, top - 5, x1 - x0 + 6, 8, 4, shade(cols[0], 0.3), 2.5);
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x0 + 2, top - 2.6); ctx.lineTo(x1 - 30, top - 2.6); ctx.stroke();
  }
  function menuBoard(ctx, x, y, w, h, price) {
    box(ctx, x - 4, y - 4, w + 8, h + 8, 5, PAL.wood);
    ctx.strokeStyle = tint(PAL.wood, 0.4); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x + w * 0.7, y - 2); ctx.stroke();     // wood: a line of grain in the light
    ctx.strokeStyle = PAL.woodDeep; ctx.beginPath(); ctx.moveTo(x + w * 0.3, y + h + 2); ctx.lineTo(x + w, y + h + 2); ctx.stroke();
    box(ctx, x, y, w, h, 3, '#2c3e3a', 2);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff';
    ctx.font = '13px ' + FONT; ctx.fillText('MENU', x + w / 2, y + 11);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.6; ctx.beginPath();
    for (var i = 0; i < 2; i++) { circ(ctx, x + 10, y + 25 + i * 11, 3.2, i ? '#ff8fb3' : PAL.lemon, 0); ctx.moveTo(x + 17, y + 25 + i * 11); ctx.lineTo(x + w - 8, y + 25 + i * 11); }
    ctx.stroke();
    ctx.font = '900 15px ' + BODY_FONT; ctx.fillStyle = PAL.lemon;
    ctx.fillText(SS.fmtMoney(price), x + w / 2, y + h - 11, w - 6);
  }
  var NEON = PAL.berry, NEON2 = '#4cf0ff', BULBS = ['#ffe27a', '#ff8fb3', '#9df0c8', '#8fd3ff'];
  function neonPath(ctx, top) {
    if (top) rr(ctx, WIN.x0 - 13, WIN.y0 - 20, WIN.x1 - WIN.x0 + 26, WIN.y1 - WIN.y0 + 30, 12);
    else { ctx.beginPath(); ctx.moveTo(-172, -42); ctx.lineTo(176, -42); }
  }
  function lightsArt(ctx, L, night, t, reduced) {
    var i, x, y, lit = night > 0.05, k, ga = ctx.globalAlpha;
    if (L.lights === 'bulbs') {
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.beginPath();
      for (x = -174; x <= 104; x += 4) { k = ((x + 174) % 70) / 70; ctx.lineTo(x, -206 + Math.sin(k * Math.PI) * 9); }
      ctx.stroke();
      for (i = 0, x = -167; x < 104; x += 17.5, i++) {
        k = ((x + 174) % 70) / 70; y = -202 + Math.sin(k * Math.PI) * 9;
        var on = lit && (reduced || Math.sin(t * 3 + i * 1.7) > -0.85);                       // they twinkle in turn after dark
        circ(ctx, x, y, 3.8, on ? tint(BULBS[i % 4], 0.5) : tint(BULBS[i % 4], 0.15), 1.8);
        ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(x - 2, y - 2.2, 1.6, 1.6);       // glass: a glint
        if (on) glow(ctx, BULBS[i % 4], x, y, 16, night * 0.9);
      }
    } else if (L.lights === 'neon') {
      var buzz = lit && !reduced && Math.sin(t * 1.7) > 0.93 && Math.sin(t * 37) > 0 ? 0.55 : 1;   // a tube that flickers now and then
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (i = 0; i < 2; i++) {
        neonPath(ctx, i === 0);
        ctx.strokeStyle = INK; ctx.lineWidth = 6.5; ctx.stroke(); ctx.strokeStyle = tint(i ? NEON2 : NEON, lit ? 0.3 * buzz : 0.12); ctx.lineWidth = 3.4; ctx.stroke();
        if (lit) { ctx.globalAlpha = ga * night * buzz; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.stroke(); ctx.globalAlpha = ga; }
      }
      if (lit) {
        var op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = ga * (0.35 + 0.65 * night) * 0.35 * buzz; ctx.lineWidth = 14;
        ctx.strokeStyle = NEON; neonPath(ctx, true); ctx.stroke(); ctx.strokeStyle = NEON2; neonPath(ctx, false); ctx.stroke();
        ctx.globalAlpha = ga; ctx.globalCompositeOperation = op;
        for (x = -150; x < 170; x += 60) glow(ctx, NEON2, x, -40, 34, night * 0.5 * buzz);
        glow(ctx, NEON, WIN.x0, WIN.y0, 40, night * 0.5 * buzz); glow(ctx, NEON, WIN.x1, WIN.y1, 40, night * 0.5 * buzz);
      }
    }
  }
  function lemonPath(ctx) { ctx.beginPath(); ctx.moveTo(-56, 0); ctx.bezierCurveTo(-50, -38, 50, -38, 56, 0); ctx.bezierCurveTo(50, 38, -50, 38, -56, 0); ctx.closePath(); }
  function cupPath(ctx) { ctx.beginPath(); ctx.moveTo(-30, -72); ctx.lineTo(30, -72); ctx.lineTo(22, 0); ctx.lineTo(-22, 0); ctx.closePath(); }
  var CROWN = [[-44, 0], [-50, -50], [-26, -26], [0, -62], [26, -26], [50, -50], [44, 0]], GEMS = [[PAL.berry, -30], [PAL.sky, 0], [PAL.leaf, 30]];
  function crownPath(ctx) { ctx.beginPath(); for (var c = 0; c < CROWN.length; c++) ctx.lineTo(CROWN[c][0], CROWN[c][1]); ctx.closePath(); }
  /** what rides on the roof. Each one idles on its own loop and leans with the suspension (sway, radians), a little more than the body does. */
  function topperArt(ctx, L, t, reduced, open, sway) {
    var bob = reduced ? 0 : Math.sin(t * 2.2) * 2, x = -42, i, u;
    if (L.topper === 'none') return;
    box(ctx, x - 26, -220, 52, 10, 4, METAL, 2.5);                                              // roof mount
    line(ctx, x - 20, -216.5, x + 8, -216.5, 'rgba(255,255,255,.8)', 1.8);
    if (L.topper === 'lemon') {
      ctx.save(); ctx.translate(x, -214); ctx.rotate(sway + (reduced ? 0 : Math.sin(t * 1.1) * 0.025)); ctx.translate(0, -38 + bob); ctx.rotate(-0.12);
      circ(ctx, -56, 0, 7, PAL.lemon, 3); circ(ctx, 56, 0, 7, PAL.lemon, 3);                     // the nubs make it a lemon
      lemonPath(ctx); ink(ctx, PAL.lemon, 3);
      ctx.save(); ctx.clip(); ctx.fillStyle = PAL.lemonDeep; ctx.beginPath(); ctx.ellipse(6, 24, 58, 16, 0, 0, TAU); ctx.fill(); ctx.restore();
      lemonPath(ctx); ink(ctx, null, 3);
      ctx.fillStyle = 'rgba(242,174,0,.6)'; for (i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-30 + i * 10, (i % 2 ? 6 : 12) + 2, 1.8, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = PAL.lemonPale; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-34, -14); ctx.quadraticCurveTo(-16, -24, 4, -24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(30, -22); ctx.quadraticCurveTo(52, -46, 66, -34); ctx.quadraticCurveTo(50, -18, 30, -22); ink(ctx, PAL.leaf, 2.5);
      line(ctx, 36, -24, 56, -34, PAL.leafDeep, 2);
      ctx.restore();
    } else if (L.topper === 'cup') {
      var slosh = reduced ? 0 : Math.sin(t * 1.7) * 2 - sway * 60;
      ctx.save(); ctx.translate(x, -216 + bob * 0.4); ctx.rotate(sway * 0.6);
      ctx.save(); ctx.translate(26, -72); ctx.rotate(reduced ? 0 : Math.sin(t * 1.7 + 1) * 0.04);                  // the straw rocks in the drink
      ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(8, -40); ctx.lineTo(16, -38); ctx.lineTo(1, 0); ctx.closePath(); ink(ctx, '#ffffff', 2.5);
      ctx.fillStyle = PAL.coral; ctx.fillRect(3, -28, 7, 5); ctx.fillRect(-1, -17, 7, 5); ctx.restore();
      cupPath(ctx); ink(ctx, '#ffffff', 3);
      ctx.save(); ctx.clip();
      ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.moveTo(-32, -60 + slosh); ctx.lineTo(32, -60 - slosh); ctx.lineTo(32, 0); ctx.lineTo(-32, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = PAL.lemonPale; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-32, -60 + slosh); ctx.lineTo(32, -60 - slosh); ctx.stroke();   // liquid: a meniscus
      ctx.fillStyle = PAL.coral; ctx.fillRect(-32, -40, 64, 12);
      ctx.fillStyle = 'rgba(255,255,255,.75)';                                                                         // and bubbles on their way up
      for (i = 0; i < 3 && !reduced; i++) { u = (t * 0.45 + i / 3) % 1; ctx.beginPath(); ctx.arc(-14 + i * 12 + Math.sin(u * 9 + i) * 2, -4 - u * 50, 2.4 - u, 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.moveTo(-23, -68); ctx.lineTo(-14, -68); ctx.lineTo(-10, -6); ctx.lineTo(-17, -6); ctx.closePath(); ctx.fill();   // glass: a glint
      ctx.fillStyle = SHADE; ctx.fillRect(14, -72, 20, 72);
      ctx.restore();
      cupPath(ctx); ink(ctx, null, 3);
      box(ctx, -34, -80, 68, 10, 5, '#ffffff', 3);
      lemonSlice(ctx, -28, -78, 13, 0.4);
      ctx.restore();
    } else if (L.topper === 'squeezy') {
      box(ctx, x - 5, -238, 10, 22, 3, METAL, 2.5);
      ctx.save(); ctx.translate(x, -232); ctx.rotate(sway * 1.6 + (reduced ? 0 : Math.sin(t * 1.6) * 0.06));         // a bobble head on its post
      if (SS.Mascot && SS.Mascot.draw) SS.Mascot.draw(ctx, 0, -40 + bob, 104);
      else circ(ctx, 0, -38, 40, PAL.lemon);
      ctx.restore();
    } else if (L.topper === 'crown') {
      ctx.save(); ctx.translate(x, -218 + bob * 0.6); ctx.rotate(sway * 0.5);
      ctx.fillStyle = PAL.royal; ctx.beginPath(); ctx.ellipse(0, -22, 36, 20, 0, Math.PI, TAU); ctx.fill();            // the velvet cap inside
      crownPath(ctx); ctx.fillStyle = goldFill(ctx, -62, 0); ctx.fill();
      ctx.save(); ctx.clip(); sweep(ctx, t, reduced, 2.6, -50, 50, -62, 0, 0.6);
      ctx.fillStyle = 'rgba(122,74,6,.28)'; ctx.beginPath(); ctx.moveTo(26, -26); ctx.lineTo(50, -50); ctx.lineTo(44, 0); ctx.lineTo(30, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
      crownPath(ctx); ink(ctx, null, 3);
      box(ctx, -48, -14, 96, 16, 6, goldFill(ctx, -14, 2, true), 3);                                                  // the band, set with gems
      for (i = 0; i < 3; i++) {
        ctx.save(); ctx.translate(GEMS[i][1], -6); ctx.rotate(Math.PI / 4); box(ctx, -4.5, -4.5, 9, 9, 2, GEMS[i][0], 2); ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(GEMS[i][1] - 2.5, -9.5, 2.2, 2.2);
        u = (i - 1) * 50; circ(ctx, u, (i === 1 ? -62 : -50) - 5, 6, '#ffe27a', 2.6);
        ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(u - 2, (i === 1 ? -62 : -50) - 7, 1.8, 0, TAU); ctx.fill();
      }
      ctx.save(); ctx.translate(0, -32); ctx.rotate(Math.PI / 4); box(ctx, -7, -7, 14, 14, 3, PAL.coral, 2.5); ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(-4, -38, 3, 3);
      glints(ctx, t, reduced, [-34, -40, 20, -56, 40, -10], 7, 1.7);
      ctx.restore();
    } else if (L.topper === 'horn') {
      var call = open > 0.5 && !reduced, pulse = call ? 1 + 0.05 * Math.sin(t * 15) : 1;
      box(ctx, x - 4, -250, 8, 34, 3, METAL_LO, 2.5);
      ctx.save(); ctx.translate(x, -256); ctx.rotate(-0.1 + sway); ctx.scale(pulse, pulse);
      ctx.beginPath(); ctx.moveTo(-14, -9); ctx.lineTo(26, -26); ctx.quadraticCurveTo(32, 0, 26, 26); ctx.lineTo(-14, 9); ctx.closePath(); ink(ctx, '#ffffff', 3);
      ctx.fillStyle = L.accent === '#ffffff' ? PAL.coral : L.accent; ctx.fillRect(4, -17, 6, 34);
      ctx.fillStyle = SHADE; ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(26, 8); ctx.lineTo(26, 26); ctx.lineTo(-14, 9); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(26, 0, 6, 26, 0, 0, TAU); ink(ctx, METAL, 3);
      box(ctx, -24, -10, 12, 20, 4, PAL.asphalt, 2.5);
      if (call) waves(ctx, 30, 0, (t * 1.2) % 1);                                                // it calls out while trading
      ctx.restore();
    }
  }
  /** the paint: body colour, the wrap, then one highlight (roof, hood) and one shade (skirt, nose) over everything */
  function bodyArt(ctx, L, t, red, wet, hi) {
    var i;
    box(ctx, -160, -224, 32, 14, 4, METAL, 2.5);                                                  // roof vent
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-154, -219); ctx.lineTo(-134, -219); ctx.moveTo(-154, -215.5); ctx.lineTo(-134, -215.5); ctx.stroke();
    for (i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(WHEELS[i], -WHEEL_R, 34, Math.PI, 0); ctx.closePath(); ctx.fillStyle = WELL; ctx.fill(); }
    bodyPath(ctx); ctx.fillStyle = L.gold ? goldBody(ctx) : L.paint; ctx.fill();
    ctx.save(); ctx.clip();
    if (L.gold) {                                                                                // solid gold: chrome-like reflection lines
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-190, -186, 380, 5); ctx.fillRect(-190, -176, 380, 2);
      ctx.fillStyle = 'rgba(122,74,6,.22)'; ctx.fillRect(-190, -120, 380, 3);
    }
    wrapArt(ctx, L, t, red);
    if (L.gold) sweep(ctx, t, red, 3.6, -180, 182, -212, -36);
    ctx.fillStyle = hi; rr(ctx, -174, -208, 282, 7, 3.5); ctx.fill();                             // light from the top left
    ctx.strokeStyle = hi; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(154, -118.5); ctx.lineTo(166, -115); ctx.stroke();
    ctx.fillStyle = SHADE; ctx.fillRect(-190, -64, 380, 40); ctx.fillRect(146, -124, 46, 60);     // the skirt and the nose sit in shade
    ctx.strokeStyle = 'rgba(27,31,59,.14)'; ctx.lineWidth = 5; ctx.beginPath();                   // fender lips
    for (i = 0; i < 2; i++) { ctx.moveTo(WHEELS[i] - 37, -WHEEL_R); ctx.arc(WHEELS[i], -WHEEL_R, 37, Math.PI, 0); }
    ctx.stroke();
    ctx.fillStyle = L.accent; ctx.fillRect(-190, -66, 380, 4);
    if (wet > 0.05) {                                                                            // wet paint shines
      ctx.fillStyle = 'rgba(255,255,255,' + (0.22 * wet).toFixed(3) + ')';
      for (i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(-128 + i * 196, -212); ctx.lineTo(-108 + i * 186, -212); ctx.lineTo(-156 + i * 186, -36); ctx.lineTo(-176 + i * 196, -36); ctx.closePath(); ctx.fill(); }
      ctx.fillRect(-176, -209, 286, 3);
    }
    if (L.wrap === 'squeezy' && SS.Mascot && SS.Mascot.draw) SS.Mascot.draw(ctx, -136, -136, 108, { rot: -0.08 });
    ctx.restore();
    bodyPath(ctx); ink(ctx, null, 4);
  }
  function cabGlass(ctx) { ctx.beginPath(); ctx.moveTo(92, -196); ctx.lineTo(112, -196); ctx.quadraticCurveTo(116, -196, 118, -191); ctx.lineTo(138, -140); ctx.lineTo(92, -140); ctx.closePath(); }
  /** the cab: side window with the driver, door with the Squeezy badge, mirror, lamps and bumpers */
  function cabArt(ctx, L, night, t, driver, lamps) {
    var i;
    cabGlass(ctx); ink(ctx, night > 0.4 ? GLASS_NIGHT : GLASS, 3);
    ctx.save(); ctx.clip();
    if (driver) {
      ctx.save(); ctx.translate(110, -87); crew(ctx, L, t * 2, 0.35); ctx.restore();
      ctx.beginPath(); ctx.ellipse(133, -147, 4, 10, -0.35, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();   // the wheel
    }
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(98, -150); ctx.lineTo(108, -188); ctx.stroke();   // glass: a diagonal glint
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(106, -150); ctx.lineTo(113, -177); ctx.stroke();
    ctx.restore();
    cabGlass(ctx); ink(ctx, null, 3);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(88, -200); ctx.lineTo(88, -42); ctx.moveTo(146, -126); ctx.lineTo(146, -42); ctx.stroke();
    box(ctx, 138, -160, 9, 17, 4, METAL, 2.5); line(ctx, 141, -156, 141, -150, 'rgba(255,255,255,.85)', 1.8);                // wing mirror
    box(ctx, 94, -124, 14, 5, 2.5, L.accent, 2);
    circ(ctx, 118, -94, 18, '#ffffff', 2.5);
    if (SS.Mascot && SS.Mascot.draw) SS.Mascot.draw(ctx, 118, -95, 32);
    for (i = 0; i < 3; i++) circ(ctx, 62 + i * 12, -213, 3.2, night > 0.05 ? tint(PAL.lemonDeep, 0.5) : PAL.lemonDeep, 2);   // clearance lamps: on all night, parked or not
    circ(ctx, 172, -100, 10, METAL, 2.5); circ(ctx, 172, -100, 6.2, lamps && night > 0.05 ? '#ffffff' : PAL.lemonPale, 0);     // head lamp
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(172, -100, 8, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
    box(ctx, 167, -85, 11, 6, 3, PAL.lemonDeep, 2);                                                                          // indicator
    box(ctx, -186, -100, 9, 20, 3, PAL.coral, 2.5); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-184, -97, 2.4, 6);  // tail lamp
    box(ctx, 170, -60, 20, 15, 5, METAL, 2.5); box(ctx, -190, -58, 16, 14, 4, METAL, 2.5);                                   // bumpers: metal, a bright rim
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(174, -56); ctx.lineTo(186, -56); ctx.moveTo(-186, -54); ctx.lineTo(-178, -54); ctx.stroke();
    box(ctx, -187, -44, 14, 7, 3, METAL_LO, 2.5);                                                                            // tailpipe
  }
  /** the serving hatch: the kitchen inside, the vendor, the counter with cups, a pitcher and the tip jar */
  function hatchArt(ctx, L, night, open, t, red, vendor) {
    var x0 = WIN.x0, y0 = WIN.y0, w = WIN.x1 - WIN.x0, h = WIN.y1 - WIN.y0, y1 = WIN.y1, lit = night > 0.05, i;
    var inside = lit ? mix(CABIN, mix(PAL.lemonPale, PAL.warmLight, 0.6), clamp(night * 2.5, 0, 1)) : CABIN;
    rr(ctx, x0, y0, w, h, 6); ctx.fillStyle = inside; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = lit ? shade(PAL.wood, 0.1) : PAL.woodDeep; ctx.fillRect(x0, y0 + 25, w, 4);                    // a shelf of stock on the back wall
    box(ctx, x0 + 10, y0 + 9, 11, 16, 2, '#ffffff', 2); box(ctx, x0 + 24, y0 + 13, 11, 12, 2, '#ffffff', 2);                 // spare cups
    ctx.fillStyle = PAL.coral; ctx.fillRect(x0 + 11.5, y0 + 14, 8, 3); ctx.fillRect(x0 + 25.5, y0 + 17, 8, 3);
    box(ctx, x0 + 104, y0 + 10, 10, 15, 3, PAL.berry, 2); box(ctx, x0 + 117, y0 + 7, 8, 18, 3, PAL.leaf, 2);
    circ(ctx, x0 + 134, y0 + 19, 6, PAL.lemon, 2); circ(ctx, x0 + 145, y0 + 20, 5.5, PAL.lemonDeep, 2);
    if (vendor && open > 0.55) {
      ctx.save(); ctx.translate(-16, -54); ctx.scale(-1, 1);
      crew(ctx, L, t * 2, red ? 0.5 : 0.5 + 0.5 * SS.ease.inOutSine(0.5 + 0.5 * Math.sin(t * 2.4)));
      ctx.restore();
    }
    if (open > 0.3) { ctx.fillStyle = lit ? 'rgba(120,60,10,.16)' : 'rgba(19,26,58,.3)'; ctx.fillRect(x0, y0, w, 9 * open); }   // the awning's shade falls inside
    ctx.restore();
    rr(ctx, x0, y0, w, h, 6); ctx.strokeStyle = L.accent; ctx.lineWidth = 9; ctx.stroke(); ink(ctx, null, 3);
    rr(ctx, x0 - 4.5, y0 - 4.5, w + 9, h + 9, 9); ink(ctx, null, 2.5);
    if (lit) glow(ctx, '#ffd98f', (x0 + WIN.x1) / 2, y1 + 10, 120, night * 0.45 * (0.4 + 0.6 * open));
    ctx.fillStyle = SHADE; ctx.fillRect(x0 - 6, y1 + 10, w + 12, 5);
    box(ctx, x0 - 10, y1 + 2, w + 20, 9, 3, METAL, 2.5);                                                             // counter shelf
    line(ctx, x0 - 5, y1 + 5, WIN.x1 - 20, y1 + 5, 'rgba(255,255,255,.85)', 1.8);
    if (open > 0.55) {
      var fl = SS.state && DATA.byId(DATA.flavors, SS.state.flavor || 'classic'), drink = (fl && fl.color) || '#ffe14d';
      ctx.strokeStyle = PAL.coral; ctx.lineWidth = 2; ctx.beginPath();
      for (i = 0; i < 3; i++) { ctx.moveTo(-78 + i * 15, y1 - 10); ctx.lineTo(-74 + i * 15, y1 - 22); }
      ctx.stroke();
      for (i = 0; i < 3; i++) { box(ctx, -86 + i * 15, y1 - 14, 11, 16, 2, '#ffffff', 2); ctx.fillStyle = drink; ctx.fillRect(-84.5 + i * 15, y1 - 9, 8, 7); }
      box(ctx, 8, y1 - 25, 19, 27, 4, 'rgba(214,240,255,.92)', 2);                                                   // a pitcher of today's flavour
      ctx.fillStyle = drink; ctx.fillRect(9.5, y1 - 15, 16, 15.5); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(9.5, y1 - 15, 16, 1.8); ctx.fillRect(11.5, y1 - 22, 2.4, 18);
      lemonSlice(ctx, 25, y1 - 25, 6.5, 0.5);
      box(ctx, 35, y1 - 18, 15, 20, 5, 'rgba(214,240,255,.92)', 2); ctx.fillStyle = PAL.lemonDeep; ctx.fillRect(38, y1 - 7, 9, 6);   // tip jar
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(37.5, y1 - 14, 2, 9);
    }
  }
  var fits = {}, fitN = 0, fontOK = !(document.fonts && document.fonts.load);
  if (!fontOK) document.fonts.load('30px "Bagel Fat One"').then(function () { fontOK = true; fits = {}; fitN = 0; }, function () { fontOK = true; });
  /** the size (30 px down to 12) at which a name fits its panel: measured once per name, not every frame */
  function nameSize(ctx, name) {
    var fs = fits[name], tw;
    if (fs) return fs;
    ctx.font = '30px ' + FONT; tw = ctx.measureText(name).width;
    fs = tw > 246 ? Math.max(12, Math.floor(30 * 246 / tw)) : 30;
    if (fontOK) { if (++fitN > 60) { fits = {}; fitN = 0; } fits[name] = fs; }
    return fs;
  }
  var DAYLIGHT = { dayT: 0.5 }, NIGHTLIGHT = { dayT: 1.3 };

  function drawTruck(ctx, look, opts) {
    opts = opts || {};
    var L = resolve(look), t = opts.t || 0, night = clamp(opts.night || 0, 0, 1), red = !!opts.reduced, wet = clamp(opts.wet || 0, 0, 1);
    var open = opts.open == null ? 1 : clamp(opts.open, 0, 1), drive = clamp(+opts.driving || 0, 0, 1), rot = opts.wheel || 0;
    var price = opts.price != null ? opts.price : (SS.state && SS.state.truck && SS.state.truck.price) || (DATA.truck && DATA.truck.priceStart) || 2;
    var pEase = SS.ease.inOutCubic(open), boardOut = L.wrap === 'squeezy', lamps = !!opts.driver || drive > 0, lit = night > 0.05, i;
    var pitch = red ? 0 : clamp(opts.pitch || 0, -0.05, 0.05), buzz = drive > 0 && !red ? Math.sin(t * 19) * 0.8 * drive : 0;   // the engine shakes it a little
    var hi = (opts.warm || 0) > 0.4 ? HI_WARM : HI, env = opts.env || (night > 0.5 ? NIGHTLIGHT : DAYLIGHT);
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    carShadow(ctx, 392, WHEELS, WHEEL_R, env);
    if (wet > 0.05) {                                                                             // wet ground mirrors the paint and the lights
      smears(ctx, L.gold ? PAL.gold : L.paint, -172, 176, red ? 0 : t, wet * 0.3);
      if (lit && open > 0.5) puff(ctx, PAL.warmLight, -20, 16, 84, 16, wet * night * 0.5);
    }
    if (lit && open > 0.5) { ctx.save(); ctx.translate(-20, 10); ctx.scale(1, 0.16); glow(ctx, '#ffd98f', 0, 0, 150, night * 0.5); ctx.restore(); }   // the lit hatch pools on the ground
    if (boardOut && open > 0.4) {                                                                 // the menu goes out on the pavement
      ctx.save(); ctx.translate(-212, 0); ctx.rotate(-0.04);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-18, -70); ctx.moveTo(24, 0); ctx.lineTo(18, -70); ctx.stroke();
      menuBoard(ctx, -25, -80, 50, 58, price); ctx.restore();
    }
    ctx.save();
    ctx.translate(0, buzz + Math.abs(pitch) * 60); ctx.rotate(pitch);                             // the body rides on its springs; the wheels stay on the road
    bodyArt(ctx, L, t, red, wet, hi);
    if (L.gold || L.wrap === 'gold') glints(ctx, t, red, L.gold ? [-150, -196, 60, -190, 160, -64, -20, -50] : [40, -70, -60, -58], 7, 0.5);
    cabArt(ctx, L, night, t, !!opts.driver, lamps);
    hatchArt(ctx, L, night, open, t, red, opts.vendor !== false);
    awningArt(ctx, L, pEase);
    if (!boardOut) menuBoard(ctx, -170, -166, 58, 62, price);
    // the name, painted big below the window and fitted to the panel
    var name = L.name || '', fs;
    if (name) {
      fs = nameSize(ctx, name); ctx.font = fs + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.strokeStyle = L.accent === INK || lum(L.accent) < 0.25 ? '#ffffff' : INK; ctx.lineWidth = Math.max(4, fs * 0.22); ctx.strokeText(name, -46, -78);
      ctx.fillStyle = L.accent; ctx.fillText(name, -46, -78);
    }
    lightsArt(ctx, L, night, t, red);
    topperArt(ctx, L, t, red, open, pitch * 5);
    if (lit) {
      glow(ctx, '#ff5a4a', -186, -90, 18, night * (lamps ? 0.8 : 0.3));
      for (i = 0; i < 3; i++) glow(ctx, PAL.lemonDeep, 62 + i * 12, -215, 9, night * (lamps ? 0.8 : 0.55));
    }
    ctx.restore();
    if (lit) headBeam(ctx, 176, -100, 1, night * (lamps ? 1 : 0));
    if (opts.honk > 0 && opts.honk < 1 && !red) waves(ctx, 192, -92, opts.honk);                   // the horn, as it pulls out
    for (i = 0; i < 2; i++) wheel(ctx, WHEELS[i], WHEEL_R, rot, L.gold ? PAL.gold : L.accent === INK ? METAL : mix(L.accent, '#e6e9f5', 0.4));
    if (wet > 0.05 && !red) {
      drips(ctx, t, pEase > 0.5 ? WIN.x0 - 16 : -176, pEase > 0.5 ? WIN.x1 + 16 : 176, pEase > 0.5 ? WIN.y0 + 6 : -36, wet);
      for (i = 0; i < 2; i++) spray(ctx, WHEELS[i], WHEEL_R, t + i * 0.4, wet * drive);
    }
    if (!red) exhaust(ctx, -190, -40, t, drive * (1 - 0.4 * night));
    ctx.restore();
  }

  /* ------------------------------------------------------------------ Mom's car */
  // a family wagon with wood sides, about 2.25x a person long and 0.85x tall (see backdrops.js)
  var CAR_R = 19, CAR_WHEELS = [-78, 81], CAR_COL = '#7fd3c8', SEAT = tint(PAL.wood, 0.25);
  function carBody(ctx) {
    var a = Math.asin(6 / 25), i;
    ctx.beginPath(); ctx.moveTo(-112, -25);
    for (i = 0; i < 2; i++) { ctx.lineTo(CAR_WHEELS[i] - 25 * Math.cos(a), -25); ctx.arc(CAR_WHEELS[i], -CAR_R, 25, Math.PI + a, -a, false); }
    ctx.lineTo(118, -25); ctx.quadraticCurveTo(131, -25, 131, -37); ctx.lineTo(131, -52); ctx.quadraticCurveTo(131, -65, 114, -67);
    ctx.lineTo(80, -70); ctx.quadraticCurveTo(64, -102, 36, -104); ctx.lineTo(-98, -104); ctx.quadraticCurveTo(-116, -104, -119, -90);
    ctx.lineTo(-126, -42); ctx.quadraticCurveTo(-128, -25, -112, -25); ctx.closePath();
  }
  function doorPath(ctx) { ctx.beginPath(); ctx.moveTo(0, -99); ctx.lineTo(36, -99); ctx.quadraticCurveTo(50, -97, 57, -70); ctx.lineTo(58, -30); ctx.lineTo(0, -30); ctx.closePath(); }
  function doorGlass(ctx) { ctx.beginPath(); ctx.moveTo(6, -94); ctx.lineTo(33, -94); ctx.quadraticCurveTo(43, -92, 50, -69); ctx.lineTo(6, -69); ctx.closePath(); }
  /** the wood panel along the side (clip to the body or the door first): planks with grain, the same wood as the stand's */
  function woodBand(ctx) {
    ctx.fillStyle = PAL.wood; ctx.fillRect(-134, -60, 268, 18);
    ctx.fillStyle = tint(PAL.wood, 0.32); ctx.fillRect(-134, -60, 268, 4);
    ctx.strokeStyle = PAL.woodDeep; ctx.lineWidth = 1.6; ctx.beginPath();
    for (var x = -126; x < 124; x += 36) { ctx.moveTo(x, -52.5); ctx.quadraticCurveTo(x + 9, -54.5, x + 20, -52); ctx.moveTo(x + 12, -46.5); ctx.lineTo(x + 28, -47); }
    ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-134, -60); ctx.lineTo(134, -60); ctx.moveTo(-134, -42); ctx.lineTo(134, -42); ctx.stroke();
  }
  /** Mom in the driver's seat. The whole drawing is scaled (not the look's size), so her outline and face thin down with her
      and she still reads through the glass. */
  function momSeated(ctx, t) { ctx.save(); ctx.translate(27, -19); ctx.scale(0.62, 0.62); momFigure(ctx, 1, null, t * 2, false, 0, true); ctx.restore(); }
  /** a door shape foreshortened about its hinge (x = 58). The path is built squashed and inked unsquashed, so the line keeps its weight. */
  function swung(ctx, swing, path) { ctx.save(); ctx.translate(58, 0); ctx.scale(swing, 1); ctx.translate(-58, 0); path(ctx); ctx.restore(); }
  function drawCar(ctx, opts) {
    opts = opts || {};
    var rot = opts.wheel || 0, door = clamp(opts.door || 0, 0, 1), night = clamp(opts.night || 0, 0, 1), wet = clamp(opts.wet || 0, 0, 1), red = !!opts.reduced;
    var t = opts.t || 0, drive = clamp(+opts.driving || 0, 0, 1), lamps = !!opts.driver, lit = night > 0.05, glass = night > 0.4 ? GLASS_NIGHT : GLASS, i;
    var pitch = red ? 0 : clamp(opts.pitch || 0, -0.06, 0.06), swing = Math.cos(door * 1.25);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    carShadow(ctx, 270, CAR_WHEELS, CAR_R, opts.env || (night > 0.5 ? NIGHTLIGHT : DAYLIGHT));
    if (wet > 0.05) smears(ctx, CAR_COL, -122, 126, red ? 0 : t, wet * 0.3);
    ctx.save();
    ctx.translate(0, Math.abs(pitch) * 40 + (drive && !red ? Math.sin(t * 21) * 0.5 * drive : 0)); ctx.rotate(pitch);
    box(ctx, -92, -115, 118, 6.5, 3.2, METAL, 2.5);                                              // roof rack
    line(ctx, -86, -112.6, -6, -112.6, 'rgba(255,255,255,.85)', 1.6);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-78, -108); ctx.lineTo(-78, -103); ctx.moveTo(12, -108); ctx.lineTo(12, -103); ctx.stroke();
    for (i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(CAR_WHEELS[i], -CAR_R, 25, Math.PI, 0); ctx.closePath(); ctx.fillStyle = WELL; ctx.fill(); }
    carBody(ctx); ctx.fillStyle = CAR_COL; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = HI; rr(ctx, -112, -100.5, 144, 5.5, 2.75); ctx.fill();                        // light from the top left
    ctx.strokeStyle = HI; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(86, -66.2); ctx.lineTo(110, -64); ctx.stroke();
    woodBand(ctx);                                                                              // a proper family wagon
    ctx.fillStyle = SHADE; ctx.fillRect(-134, -40.5, 268, 18); ctx.fillRect(112, -70, 24, 10);    // the sill and the nose sit in shade
    ctx.strokeStyle = 'rgba(27,31,59,.2)'; ctx.lineWidth = 5; ctx.beginPath();
    for (i = 0; i < 2; i++) { ctx.moveTo(CAR_WHEELS[i] - 27.5, -CAR_R); ctx.arc(CAR_WHEELS[i], -CAR_R, 27.5, Math.PI, 0); }
    ctx.stroke();
    if (wet > 0.05) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.3 * wet).toFixed(3) + ')'; ctx.fillRect(-112, -101, 146, 2.5);
      ctx.beginPath(); ctx.moveTo(-96, -104); ctx.lineTo(-82, -104); ctx.lineTo(-104, -25); ctx.lineTo(-118, -25); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    carBody(ctx); ink(ctx, null, 3.5);
    ctx.beginPath(); ctx.moveTo(-110, -72); ctx.lineTo(-106, -94); ctx.lineTo(-74, -94); ctx.lineTo(-74, -72); ctx.closePath(); ink(ctx, glass, 2.5);
    box(ctx, -66, -94, 58, 22, 4, glass, 2.5);
    ctx.strokeStyle = 'rgba(255,255,255,.72)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-58, -77); ctx.lineTo(-51, -89); ctx.moveTo(-103, -77); ctx.lineTo(-99, -89); ctx.stroke();   // glass: diagonal glints
    line(ctx, -70, -72, -70, -44, INK, 2.5); box(ctx, -64, -66.5, 13, 4.5, 2.2, METAL, 2);       // the back door: seam and handle
    if (door > 0.02) {                                                                          // the cabin shows while the door is open
      doorPath(ctx); ctx.fillStyle = CABIN; ctx.fill();
      ctx.save(); ctx.clip();
      box(ctx, 6, -90, 24, 58, 9, SEAT, 2.5);
      if (opts.driver) momSeated(ctx, t);
      box(ctx, 4, -46, 40, 14, 6, SEAT, 2.5);
      ctx.beginPath(); ctx.ellipse(47, -66, 4, 10, -0.3, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.restore();
      doorPath(ctx); ink(ctx, null, 2.5);
    }
    // the driver's door, hinged at its front edge: it swings toward us
    swung(ctx, swing, doorPath);
    if (door > 0.02) {
      ctx.fillStyle = tint(CAR_COL, 0.16); ctx.fill();
      ctx.save(); ctx.clip(); woodBand(ctx); ctx.fillStyle = SHADE; ctx.fillRect(0, -40.5, 62, 12); ctx.restore();
      swung(ctx, swing, doorPath);
    }
    ink(ctx, null, 2.5);
    swung(ctx, swing, doorGlass); ink(ctx, glass, 2.5);
    if (opts.driver) {                                                                          // Mom at the wheel, sunhat and all, still seen through the glass as the door opens
      ctx.save(); ctx.clip(); momSeated(ctx, t); ctx.restore();
      swung(ctx, swing, doorGlass); ink(ctx, null, 2.5);
    }
    ctx.save(); ctx.translate(58, 0); ctx.scale(swing, 1); ctx.translate(-58, 0);
    line(ctx, 11, -73, 17, -89, 'rgba(255,255,255,.72)', 3.2);
    if (swing > 0.55) {                                                                         // edge-on they would smear into blobs
      box(ctx, 8, -66.5, 13, 4.5, 2.2, METAL, 2);
      box(ctx, 49, -80, 9, 10, 3.5, METAL, 2.5);                                                  // wing mirror
    }
    ctx.restore();
    circ(ctx, 123, -55, 7.5, METAL, 2.5); circ(ctx, 123, -55, 4.6, lamps && lit ? '#ffffff' : PAL.lemonPale, 0);   // head lamp
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(123, -55, 6, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
    box(ctx, -131, -66, 8, 15, 3, PAL.coral, 2.5); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-129.4, -63.5, 2, 5);
    box(ctx, 114, -40, 22, 12, 5, METAL, 2.5); box(ctx, -136, -40, 19, 12, 5, METAL, 2.5);         // bumpers: metal, a bright rim
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(118, -36.6); ctx.lineTo(131, -36.6); ctx.moveTo(-132, -36.6); ctx.lineTo(-122, -36.6); ctx.stroke();
    if (lit) glow(ctx, '#ff5a4a', -130, -58, 14, night * (lamps ? 0.8 : 0.3));
    ctx.restore();
    if (lit) headBeam(ctx, 127, -55, 0.72, night * (lamps ? 1 : 0));
    for (i = 0; i < 2; i++) wheel(ctx, CAR_WHEELS[i], CAR_R, rot, '#e6e9f5');
    if (!red) {
      if (wet > 0.05) for (i = 0; i < 2; i++) spray(ctx, CAR_WHEELS[i], CAR_R, t + i * 0.4, wet * drive);
      exhaust(ctx, -134, -30, t, drive * 0.8 * (1 - 0.4 * night));
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ the street scene */
  // ground depth (world units from the back edge of the pavement, like laneY) of the truck's and the car's wheels:
  // just off the curb, so they stand in front of everyone on the pavement
  var TRUCK_Y = 126, CAR_Y = 138, TRUCK_K = 1.03;   // truck: about 1.8x a person to the roof (see backdrops.js)
  var NONE = 0, PARKED = 1, LEAVE = 2, ARRIVE = 3;
  var tk = { mode: NONE, x: null, x0: 0, t: 0, wheel: 0, horn: false, vel: 0, acc: 0, sus: { p: 0, v: 0 } }, dex = { at: -1e9, on: false };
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
   *  On a narrow view (a portrait phone) that spot is off the edge, so it pulls up to the curb just right of the counter
   *  instead, its back end in view, the way Dex's cart peeks in (on his days it waits beyond him). */
  function parkX(st, view) {
    var dexIn = dexToday(st), x = (dexIn ? W.DEALER_X + 128 : W.STAND_X + 228) + 190 * TRUCK_K;
    if (!dexIn && view && isFinite(view.x1)) x = Math.max(W.STAND_X + W.STAND_W / 2 + 4 + 190 * TRUCK_K, Math.min(x, view.x1 + 190 * TRUCK_K - 80));
    return x;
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
  function drawSceneTruck(ctx, view, env, L) {
    if (tk.mode === NONE || tk.x == null) return;
    var s = view.scale * TRUCK_K, x = view.toX(tk.x), y = view.groundY + TRUCK_Y * view.scale;
    if (x + 400 * s < 0 || x - 330 * s > view.w) return;                                          // the head beam reaches 380 ahead
    var going = tk.mode === LEAVE ? (tk.t < 0.8 ? 0.6 : 1) : tk.mode === ARRIVE ? 1 - SS.smooth((tk.t - 2) / 0.8) : 0;
    var st = SS.state, look = st && st.custom && st.custom.truck;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    drawTruck(ctx, look, { open: 0, driving: going, wheel: tk.wheel, night: L.night, warm: L.warm, wet: env.weather ? env.weather.wet : 0, t: env.t, reduced: env.reduced,
      driver: tk.mode !== PARKED, vendor: false, pitch: tk.sus.p, honk: tk.mode === LEAVE ? (tk.t - 0.35) / 0.5 : 0, env: env });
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
  var mom = null, CAR_K = 0.97, STOP_X = W.STAND_X + 250, SPOT = { x: W.STAND_X + 100, y: 8 + 0.94 * (W.SIDEWALK_H - 8) };
  var PATH = [[STOP_X + 29 * CAR_K, CAR_Y + 4], [STOP_X - 150 * CAR_K, CAR_Y + 4], [SPOT.x, SPOT.y]];
  var BACKWARD = PATH[1][0] < PATH[0][0];
  var pose = { car: 0, wheel: 0, door: 0, driver: true, out: false, x: 0, y: 0, dir: 1, walk: 0, carry: true, wave: 0, heart: -1, bags: -1 };
  SS.on('groceries:incoming', function (p) {
    var st = SS.state, td = st && st.today, g = td && td.groceries, eta = Math.max(0, Number(p && p.eta) || 0);
    if (!td) return;
    var at = g && !g.done && isFinite(g.at) ? g.at : td.clock + eta;
    mom = { A: at - eta, at: at, E: Math.max(0.001, eta), landed: false, exit: -1, x0: 0, seen: false, px: null, door0: 0, out0: false, face: 1, vel: 0, acc: 0, sus: { p: 0, v: 0 } };
  });
  SS.on('groceries', function () { if (mom) mom.landed = true; });
  SS.on('phase', function (p) {
    if (!mom || (p && p.to === 'day')) return;
    if (mom.seen && mom.exit < 0) { mom.exit = 0; mom.x0 = pose.car; } else if (mom.exit < 0) mom = null;   // the day ended first: she hops in and drives off
  });
  var LEN1 = Math.abs(PATH[1][0] - PATH[0][0]), LEN2 = Math.hypot(PATH[2][0] - PATH[1][0], PATH[2][1] - PATH[1][1]);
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

  /* ------------------------------------------------------------------ campaign postcards
     Each city is three pictures painted once per size: the backdrop (sky to road), a roadside strip and a pavement strip.
     The two strips tile sideways, so while the truck travels they scroll past it at two speeds. They are painted like the
     street itself: soft shapes without outlines, lit from the upper left, so the inked truck and people stand out in front. */
  var HZ = 0.6, R0 = 0.66, R1 = 0.84, TRUCK_AT = 0.81, FEET = 0.94;
  var pc = {}, pcKeys = [];
  function sheet(key, w, h, dpr, paint) {
    var c = pc[key], g;
    if (c) return c;
    c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
    g = c.getContext('2d'); g.scale(dpr, dpr); g.lineJoin = 'round'; g.lineCap = 'round';
    try { paint(g, w, h); } catch (e) { if (window.console) console.error('[SS.Vehicles] postcard paint failed', key, e); }
    pc[key] = c; pcKeys.push(key);
    if (pcKeys.length > 12) delete pc[pcKeys.shift()];                 // four cities' worth: ~1.4 MB a sheet at 2x
    return c;
  }
  var DIM = 'rgba(27,31,59,.13)', LITE = 'rgba(255,255,255,.3)', GRASS = '#8fcf6e', TRUNK = '#7a5238';
  var WALLS = ['#f7e7b4', '#cfe6d2', '#c9dff0', '#f5cdb4'], ROOFS = ['#b7694f', '#6f7f93', '#8b6c58', '#55838a'];   // Maple Street's own (backdrops.js)
  function fill(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  function disc(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function poly(g, col, pts) { g.fillStyle = col; g.beginPath(); for (var i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }
  function vg(g, y0, y1, a, b, c) {
    var gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, a); gr.addColorStop(c ? 0.6 : 1, b); if (c) gr.addColorStop(1, c);
    return gr;
  }
  function halo(g, x, y, r, rgb, a) {
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  /** the sky, and the sun in it: up and to the left, like the light everywhere else */
  function sky(g, w, h, a, b, c, sunCol, sx, sy) {
    g.fillStyle = vg(g, 0, h * HZ, a, b, c); g.fillRect(0, 0, w, h * HZ + 2);
    sx = w * (sx || 0.12); sy = h * (sy || 0.14);
    halo(g, sx, sy, h * 0.36, '255,246,208', 0.6); disc(g, sx, sy, h * 0.052, sunCol || '#fff6cf');
  }
  /** a puffy cloud with a flat, cooler underside */
  function cloud(g, x, y, s, col, under) {
    g.save(); g.beginPath(); g.rect(x - s * 2, y - s * 2, s * 4, s * 2.36); g.clip();
    for (var p = 0; p < 2; p++) {
      g.fillStyle = p ? col : under; g.beginPath();
      g.arc(x - s * 0.72, y + (p ? -s * 0.06 : s * 0.1), s * 0.46, 0, TAU); g.arc(x - s * 0.1, y + (p ? -s * 0.34 : -s * 0.04), s * 0.7, 0, TAU); g.arc(x + s * 0.72, y + (p ? -s * 0.14 : s * 0.1), s * 0.52, 0, TAU);
      g.rect(x - s * 1.1, y + (p ? -s * 0.1 : 0), s * 2.3, s * 0.4);
      g.fill();
    }
    g.restore();
  }
  /** rolling hills; rim = a lighter colour along the crest where the sun catches it */
  function hills(g, w, base, amp, wl, seed, col, bot, rim) {
    for (var p = rim ? 0 : 1; p < 2; p++) {
      g.beginPath(); g.moveTo(0, bot);
      for (var x = 0; x <= w + 6; x += 6) g.lineTo(x, base + p * 2.5 - amp * (0.5 + 0.35 * Math.sin(x / wl * TAU + seed) + 0.15 * Math.sin(x / wl * 7.3 + seed * 3)));
      g.lineTo(w, bot); g.closePath(); g.fillStyle = p ? col : rim; g.fill();
    }
  }
  /** a round tree or bush: a canopy with a lit crown up left and a shaded underside down right */
  function canopy(g, x, y, r, leaf) {
    for (var p = 0; p < 2; p++) {
      var d = p ? 0 : r * 0.14;
      g.fillStyle = p ? leaf : shade(leaf, 0.28); g.beginPath();
      g.arc(x + d, y + d, r, 0, TAU); g.arc(x - r * 0.72 + d, y + r * 0.34 + d, r * 0.66, 0, TAU); g.arc(x + r * 0.74 + d, y + r * 0.3 + d, r * 0.7, 0, TAU); g.fill();
    }
    disc(g, x - r * 0.3, y - r * 0.28, r * 0.5, tint(leaf, 0.26));
  }
  function tree(g, x, y, s, leaf) {
    fill(g, TRUNK, x - s * 0.06, y - s * 0.5, s * 0.12, s * 0.5); fill(g, DIM, x, y - s * 0.5, s * 0.06, s * 0.5);
    canopy(g, x, y - s * 0.7, s * 0.3, leaf);
  }
  function pine(g, x, y, s, col) {
    fill(g, '#6b4a3a', x - s * 0.06, y - s * 0.24, s * 0.12, s * 0.24);
    for (var i = 0; i < 3; i++) {
      var ty = y - s * (1.22 - i * 0.28), by = y - s * (0.52 - i * 0.2), hw = s * (0.27 + i * 0.1);
      poly(g, col, [x, ty, x + hw, by, x - hw, by]);
      poly(g, tint(col, 0.2), [x, ty, x - hw, by, x - hw * 0.25, by]);                             // the side the sun is on
    }
  }
  function pane(g, x, y, w, h, glass, frame) {
    fill(g, frame || '#ffffff', x - 1.5, y - 1.5, w + 3, h + 3); fill(g, glass, x, y, w, h);
    poly(g, 'rgba(255,255,255,.4)', [x, y + h * 0.7, x + w * 0.6, y, x + w * 0.9, y, x, y + h]);    // glass: a diagonal glint
    fill(g, frame || '#ffffff', x + w / 2 - 0.6, y, 1.2, h);
  }
  /** a house like the ones on Maple Street: boards, a shaded side, a roof lit on its left slope, framed windows and a door */
  function house(g, x, top, w, bot, wall, roof, door) {
    var hh = bot - top, rh = hh * 0.5, i;
    fill(g, shade(roof, 0.3), x + w * 0.68, top - rh * 0.8, w * 0.1, rh * 0.6);                    // chimney
    fill(g, wall, x, top, w, hh);
    g.fillStyle = 'rgba(27,31,59,.07)'; for (i = top + 4; i < bot; i += 4.5) g.fillRect(x, i, w, 0.9);
    fill(g, DIM, x + w * 0.74, top, w * 0.26, hh);
    poly(g, roof, [x - w * 0.08, top + 1, x + w * 0.5, top - rh, x + w * 1.08, top + 1]);
    poly(g, 'rgba(27,31,59,.16)', [x + w * 0.5, top - rh, x + w * 1.08, top + 1, x + w * 0.5, top + 1]);
    poly(g, LITE, [x - w * 0.08, top + 1, x + w * 0.5, top - rh, x + w * 0.5, top - rh + 4.5, x - w * 0.08 + 8, top + 1]);
    fill(g, 'rgba(27,31,59,.16)', x, top + 1, w, 2.5);                                              // the eaves' shade
    pane(g, x + w * 0.12, top + hh * 0.2, w * 0.22, hh * 0.34, '#9fc3d8'); pane(g, x + w * 0.66, top + hh * 0.2, w * 0.22, hh * 0.34, '#8eb4cc');
    fill(g, '#ffffff', x + w * 0.41, bot - hh * 0.56, w * 0.18, hh * 0.56); fill(g, door, x + w * 0.43, bot - hh * 0.52, w * 0.14, hh * 0.52);
    disc(g, x + w * 0.545, bot - hh * 0.26, 1.1, PAL.lemon);
  }
  function windows(g, x, y, w, h, cols, rows, col, seed) {
    var cw = w / (cols * 2 + 1), rh = h / (rows * 2 + 1);
    for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) { g.fillStyle = typeof col === 'function' ? col(hash(seed + i * 31 + j * 7)) : col; g.fillRect(x + cw * (1 + i * 2), y + rh * (1 + j * 2), cw, rh); }
  }
  /** a city block: a lit left edge, a shaded right side, a parapet and rows of windows */
  function tower(g, x, top, w, bot, wall, glass, seed, cols) {
    var hh = bot - top;
    fill(g, wall, x, top, w, hh); fill(g, tint(wall, 0.2), x, top, w * 0.1, hh); fill(g, shade(wall, 0.22), x + w * 0.8, top, w * 0.2, hh);
    fill(g, shade(wall, 0.34), x - 1, top, w + 2, 2.5);
    windows(g, x + w * 0.08, top + 3, w * 0.74, hh - 4, cols, Math.max(2, Math.round(hh / 11)), glass, seed);
  }
  function lamp(g, x, y, s, col, head) {
    fill(g, col, x - s * 0.022, y - s, s * 0.044, s); fill(g, col, x - s * 0.05, y - s * 0.05, s * 0.1, s * 0.05);
    g.strokeStyle = col; g.lineWidth = Math.max(1.2, s * 0.036); g.beginPath(); g.moveTo(x, y - s * 0.97); g.quadraticCurveTo(x + s * 0.02, y - s * 1.07, x + s * 0.15, y - s * 1.05); g.stroke();
    fill(g, col, x + s * 0.09, y - s * 1.07, s * 0.14, s * 0.035); fill(g, head || '#fff4c4', x + s * 0.1, y - s * 1.035, s * 0.12, s * 0.055);
  }
  /** paint fn(dx) at 0, -w and +w so anything crossing an edge wraps around */
  function tiled(w, fn) { fn(0); fn(-w); fn(w); }
  /** the strip of ground between the scenery and the road, lit along its top edge */
  function verge(g, w, h, col) { fill(g, col, 0, h * HZ, w, h * (R0 - HZ)); fill(g, tint(col, 0.25), 0, h * HZ, w, 1.6); }
  function road(g, w, h, kerb, col, mark) {
    g.fillStyle = vg(g, h * R0, h * R1, shade(col, 0.14), tint(col, 0.08)); g.fillRect(0, h * R0, w, h * (R1 - R0));
    fill(g, 'rgba(27,31,59,.2)', 0, h * R0, w, h * 0.012);
    if (mark) for (var x = 0; x < w; x += w / 8) fill(g, mark, x + w * 0.02, h * (R0 + R1) / 2 - 1.5, w * 0.06, 3);
    fill(g, kerb, 0, h * R1, w, h * 0.022); fill(g, LITE, 0, h * R1, w, 1.2);
  }
  function walk(g, w, h, col, joint) {
    var y = h * (R1 + 0.022);
    g.fillStyle = vg(g, y, h, tint(col, 0.12), shade(col, 0.1)); g.fillRect(0, y, w, h - y);
    g.fillStyle = joint; for (var x = 0; x < w; x += w / 10) g.fillRect(x, y, 1.5, h);
    fill(g, LITE, 0, y, w, 1.2);
  }
  function mesa(g, w, h, x0, x1, top, col) {                                                       // flat-topped rock: bands of strata, the right flank in shade
    var a = w * x0, b = w * x1, t = h * top, y = h * HZ, in1 = (b - a) * 0.12, i;
    poly(g, col, [a, y, a + in1, t, b - in1, t, b, y]);
    g.fillStyle = 'rgba(120,50,20,.16)'; for (i = 1; i < 4; i++) g.fillRect(a, t + (y - t) * i / 4, b - a, 2);
    poly(g, 'rgba(90,30,40,.2)', [b - in1 * 2.4, t, b - in1, t, b, y, b - in1 * 1.2, y]);
    poly(g, 'rgba(255,240,200,.35)', [a + in1, t, b - in1, t, b - in1 - 2, t + 2.5, a + in1 - 1, t + 2.5]);
  }
  function tent(g, h, x, s, a, b) {                                                               // a striped big top: shaded on its right, a pennant on the pole
    var y = h * HZ, i;
    for (i = 0; i < 6; i++) poly(g, i % 2 ? b : a, [x, y - s, x - s * 0.7 + i * s * 0.2333, y - s * 0.28, x - s * 0.7 + (i + 1) * s * 0.2333, y - s * 0.28]);
    for (i = 0; i < 6; i++) fill(g, i % 2 ? a : b, x - s * 0.7 + i * s * 0.2333, y - s * 0.28, s * 0.2333 + 0.5, s * 0.28);
    poly(g, 'rgba(27,31,59,.16)', [x, y - s, x + s * 0.7, y - s * 0.28, x + s * 0.7, y, x + s * 0.1, y, x + s * 0.1, y - s * 0.28]);
    fill(g, 'rgba(27,31,59,.14)', x - s * 0.7, y - s * 0.28, s * 1.4, 2);
    fill(g, PAL.inkSoft, x - 0.8, y - s * 1.22, 1.6, s * 0.22); poly(g, PAL.berry, [x + 1, y - s * 1.22, x + s * 0.22, y - s * 1.16, x + 1, y - s * 1.1]);
  }
  // per city: night (0..1, lights the truck), back(g,w,h), side(g,w,h,dx) roadside strip, front(g,w,h) pavement, live(ctx,w,h,t) moving bits,
  // cloud / under (cloud colours when the sky is not blue), sun [x, y] (where back painted it, when not the usual spot)
  var CITY = {
    home: { back: function (g, w, h) {
      sky(g, w, h, '#58b9f5', '#cdeeff');
      hills(g, w, h * 0.5, h * 0.12, w * 0.7, 1, '#a9d6a0', h, '#c8e8b8'); hills(g, w, h * 0.55, h * 0.06, w * 0.4, 2, '#93c98a', h);
      tree(g, w * 0.305, h * 0.6, h * 0.42, '#4f9a55'); tree(g, w * 0.99, h * 0.6, h * 0.36, '#5aa860');
      for (var i = 0; i < 3; i++) house(g, w * (0.035 + i * 0.345), h * 0.38, w * 0.23, h * HZ, WALLS[i], ROOFS[i], ROOFS[(i + 2) % 4]);
      verge(g, w, h, GRASS);
      fill(g, '#ffffff', 0, h * 0.573, w, h * 0.011); for (var p = 0, pw = w / 64; p < w; p += pw) { fill(g, '#ffffff', p, h * 0.552, pw * 0.5, h * 0.056); fill(g, 'rgba(27,31,59,.12)', p + pw * 0.36, h * 0.556, pw * 0.14, h * 0.05); }   // the picket fence
      road(g, w, h, '#efe9dd', '#626a77', '#f2d36b');
    }, side: function (g, w, h, dx) {
      canopy(g, dx + w * 0.3, h * 0.615, h * 0.04, '#4f9a55'); lamp(g, dx + w * 0.62, h * R0, h * 0.28, '#2f4a3c'); canopy(g, dx + w * 0.9, h * 0.62, h * 0.034, '#5aa860');
      fill(g, PAL.inkSoft, dx + w * 0.06, h * (R0 - 0.07), 2, h * 0.07); fill(g, PAL.coral, dx + w * 0.045, h * (R0 - 0.1), w * 0.034, h * 0.04); fill(g, LITE, dx + w * 0.045, h * (R0 - 0.1), w * 0.034, 1.5);   // a mailbox
    }, front: function (g, w, h) { walk(g, w, h, '#ddd6ca', 'rgba(110,102,90,.35)'); } },

    maple: { back: function (g, w, h) {
      sky(g, w, h, '#69bbf0', '#e4f4ff'); hills(g, w, h * 0.42, h * 0.16, w * 0.9, 4, '#9bc28c', h, '#bcdcae');
      poly(g, '#a9b4a4', [w * 0.66, h * 0.6, w * 0.7, h * 0.4, w * 0.74, h * 0.36, w * 0.76, h * 0.26, w * 0.9, h * 0.24, w * 0.93, h * 0.33, w * 0.98, h * 0.38, w * 1.01, h * 0.6]);   // the cliff and its falls
      poly(g, tint('#a9b4a4', 0.25), [w * 0.66, h * 0.6, w * 0.7, h * 0.4, w * 0.74, h * 0.36, w * 0.76, h * 0.26, w * 0.795, h * 0.255, w * 0.775, h * 0.6]); poly(g, DIM, [w * 0.855, h * 0.246, w * 0.9, h * 0.24, w * 0.93, h * 0.33, w * 0.98, h * 0.38, w * 1.01, h * 0.6, w * 0.855, h * 0.6]);
      canopy(g, w * 0.775, h * 0.235, h * 0.03, '#5aa860'); canopy(g, w * 0.89, h * 0.215, h * 0.036, '#4f9a55'); canopy(g, w * 0.72, h * 0.36, h * 0.026, '#5aa860');
      g.fillStyle = vg(g, h * 0.25, h * 0.6, '#d6f0ff', '#6fc0f0'); g.fillRect(w * 0.805, h * 0.25, w * 0.045, h * 0.36);
      g.fillStyle = 'rgba(255,255,255,.85)'; for (var k = 0; k < 4; k++) g.fillRect(w * 0.811 + k * w * 0.01, h * 0.265, 1.4, h * 0.3);
      disc(g, w * 0.805, h * 0.6, h * 0.03, '#ffffff'); disc(g, w * 0.83, h * 0.595, h * 0.038, '#ffffff'); disc(g, w * 0.855, h * 0.6, h * 0.028, '#ffffff');
      fill(g, '#f3ecdc', w * 0.275, h * 0.22, w * 0.05, h * 0.38); fill(g, DIM, w * 0.31, h * 0.22, w * 0.015, h * 0.38);                        // the church, clear of whatever rides on the truck's roof
      poly(g, '#7d6180', [w * 0.268, h * 0.225, w * 0.3, h * 0.09, w * 0.332, h * 0.225]); poly(g, LITE, [w * 0.268, h * 0.225, w * 0.3, h * 0.09, w * 0.302, h * 0.12, w * 0.28, h * 0.225]);
      disc(g, w * 0.3, h * 0.3, h * 0.018, '#8eb4cc');
      var cols = ['#c9634f', '#f3e2c0', '#e9b93a', '#5f9e55'], xs = [0.02, 0.2, 0.575, 0.93];
      for (var i = 0; i < 4; i++) {                                                                                                          // shop fronts with striped awnings
        var x = w * xs[i], bw = w * 0.17, by = h * (0.35 + 0.04 * (i % 2));
        fill(g, cols[i], x, by, bw, h * HZ - by); fill(g, DIM, x + bw * 0.78, by, bw * 0.22, h * HZ - by); fill(g, shade(cols[i], 0.3), x - 1, by, bw + 2, 3);
        windows(g, x, by + 4, bw * 0.8, h * 0.1, 3, 1, '#fff4d6', i);
        fill(g, '#fff4d6', x + bw * 0.1, h * 0.535, bw * 0.34, h * 0.05); fill(g, shade(cols[i], 0.4), x + bw * 0.56, h * 0.53, bw * 0.2, h * 0.07);
        for (var s = 0; s < 6; s++) fill(g, s % 2 ? '#ffffff' : cols[(i + 2) % 4], x + s * bw / 6, h * 0.49, bw / 6 + 0.5, h * 0.035);
        fill(g, 'rgba(27,31,59,.18)', x, h * 0.525, bw, 2);
      }
      verge(g, w, h, GRASS); road(g, w, h, '#efe2cc', '#5f6672', '#f2d36b');
    }, side: function (g, w, h, dx) {
      tree(g, dx + w * 0.2, h * R0, h * 0.22, '#e2574c'); lamp(g, dx + w * 0.55, h * R0, h * 0.26, '#2f3a6b'); tree(g, dx + w * 0.85, h * R0, h * 0.2, '#f08a3c');
    }, front: function (g, w, h) { walk(g, w, h, '#e3d5c2', 'rgba(140,100,70,.3)'); } },

    pines: { back: function (g, w, h) {
      sky(g, w, h, '#7cc0ee', '#eaf7ff');
      var pk = [[0.22, 0.14], [0.62, 0.08]], rock = '#aebfdc';
      poly(g, rock, [-10, h * 0.5, w * 0.22, h * 0.14, w * 0.42, h * 0.42, w * 0.62, h * 0.08, w * 0.9, h * 0.4, w + 10, h * 0.3, w + 10, h * 0.6, -10, h * 0.6]);
      pk.forEach(function (p) {
        poly(g, 'rgba(60,70,120,.18)', [w * p[0], h * p[1], w * (p[0] + 0.2), h * (p[1] + 0.28), w * (p[0] + 0.03), h * (p[1] + 0.34)]);   // the far side of each peak
        poly(g, '#ffffff', [w * p[0], h * p[1], w * (p[0] + 0.07), h * (p[1] + 0.1), w * (p[0] + 0.02), h * (p[1] + 0.08), w * (p[0] - 0.03), h * (p[1] + 0.11), w * (p[0] - 0.07), h * (p[1] + 0.1)]);
        poly(g, 'rgba(120,140,190,.3)', [w * p[0], h * p[1], w * (p[0] + 0.07), h * (p[1] + 0.1), w * (p[0] + 0.02), h * (p[1] + 0.08)]);
      });
      fill(g, 'rgba(255,255,255,.3)', 0, h * 0.44, w, h * 0.07);                                                                              // haze in the valley
      hills(g, w, h * 0.5, h * 0.1, w * 0.5, 3, '#8ea6c8', h, '#a9bedb');
      for (var i = 0; i < 24; i++) pine(g, (i + 0.5) * w / 24, h * (0.6 + hash(i) * 0.02), h * (0.12 + hash(i + 9) * 0.06), i % 3 ? '#2f6a4f' : '#3f7d5c');
      fill(g, '#8a5a3c', w * 0.035, h * 0.47, w * 0.15, h * 0.13); g.fillStyle = 'rgba(27,31,59,.16)'; for (var l = 0; l < 4; l++) g.fillRect(w * 0.035, h * (0.495 + l * 0.03), w * 0.15, 1.2);   // a log cabin
      poly(g, '#5d4037', [w * 0.02, h * 0.475, w * 0.11, h * 0.39, w * 0.2, h * 0.475]); poly(g, LITE, [w * 0.02, h * 0.475, w * 0.11, h * 0.39, w * 0.112, h * 0.41, w * 0.04, h * 0.475]);
      fill(g, '#ffd98f', w * 0.06, h * 0.5, w * 0.035, h * 0.05); fill(g, '#5d4037', w * 0.12, h * 0.51, w * 0.03, h * 0.09);
      verge(g, w, h, '#7fb069'); road(g, w, h, '#c9c0a8', '#59606b', '#ffffff');
    }, side: function (g, w, h, dx) {
      pine(g, dx + w * 0.12, h * R0, h * 0.3, '#2c6a48'); pine(g, dx + w * 0.2, h * R0, h * 0.22, '#3f8a55');
      pine(g, dx + w * 0.58, h * R0, h * 0.34, '#2c6a48'); pine(g, dx + w * 0.86, h * R0, h * 0.24, '#3f8a55');
    }, front: function (g, w, h) { walk(g, w, h, '#b9a47e', 'rgba(90,70,40,.25)'); } },

    dust: { cloud: '#fff0dc', under: '#f7c9a2', sun: [0.15, 0.3], back: function (g, w, h) {
      sky(g, w, h, '#ff9d5c', '#ffd49a', '#ffe9c0', '#fff3cf', 0.15, 0.3);
      poly(g, '#f3bd8f', [w * 0.4, h * 0.6, w * 0.44, h * 0.47, w * 0.52, h * 0.47, w * 0.55, h * 0.6]); poly(g, '#f3bd8f', [w * 0.74, h * 0.6, w * 0.77, h * 0.44, w * 0.83, h * 0.44, w * 0.86, h * 0.6]);   // far buttes in the haze
      mesa(g, w, h, 0, 0.27, 0.35, '#e8a06a'); mesa(g, w, h, 0.56, 0.74, 0.42, '#e8a06a'); mesa(g, w, h, 0.29, 0.5, 0.27, '#c8643c'); mesa(g, w, h, 0.84, 1.02, 0.38, '#c8643c');
      verge(g, w, h, '#f0c987');
      g.fillStyle = 'rgba(150,90,40,.3)'; for (var i = 0; i < 14; i++) g.fillRect(hash(i + 60) * w, h * (HZ + 0.012 + hash(i + 61) * 0.035), 3 + hash(i + 62) * 4, 1.4);   // pebbles
      road(g, w, h, '#e8cfa0', '#a89478', '#f6e7c4');
    }, side: function (g, w, h, dx) {
      var cactus = function (x, s) {
        var y = h * R0, c = '#4e9a5a';
        g.fillStyle = c; rr(g, x - s * 0.08, y - s, s * 0.16, s, s * 0.08); g.fill();
        rr(g, x - s * 0.3, y - s * 0.7, s * 0.12, s * 0.36, s * 0.06); g.fill(); fill(g, c, x - s * 0.3, y - s * 0.42, s * 0.3, s * 0.1);
        rr(g, x + s * 0.18, y - s * 0.82, s * 0.12, s * 0.4, s * 0.06); g.fill(); fill(g, c, x, y - s * 0.5, s * 0.3, s * 0.1);
        fill(g, LITE, x - s * 0.055, y - s * 0.94, s * 0.04, s * 0.88); fill(g, DIM, x + s * 0.02, y - s * 0.94, s * 0.06, s * 0.94);
        disc(g, x, y - s, s * 0.05, PAL.berry);                                                       // in flower
      };
      cactus(dx + w * 0.16, h * 0.24); cactus(dx + w * 0.86, h * 0.3);
      for (var i = 0; i < 3; i++) { fill(g, '#8a6a4c', dx + w * (0.36 + i * 0.07), h * (R0 - 0.07), 3, h * 0.07); fill(g, DIM, dx + w * (0.36 + i * 0.07) + 1.8, h * (R0 - 0.07), 1.2, h * 0.07); }
      fill(g, '#8a6a4c', dx + w * 0.36, h * (R0 - 0.06), w * 0.14 + 3, 2); fill(g, '#8a6a4c', dx + w * 0.36, h * (R0 - 0.035), w * 0.14 + 3, 2);
    }, front: function (g, w, h) { walk(g, w, h, '#f2d49b', 'rgba(160,110,50,.2)'); } },

    sunport: { back: function (g, w, h) {
      sky(g, w, h, '#4fc0f5', '#d6f3ff');
      poly(g, '#8fc7a4', [w * 0.84, h * 0.44, w * 0.9, h * 0.38, w * 0.97, h * 0.4, w + 4, h * 0.36, w + 4, h * 0.44]);                          // a headland
      g.fillStyle = vg(g, h * 0.44, h * 0.56, '#7fd4f0', '#2fa8d8'); g.fillRect(0, h * 0.44, w, h * 0.12); fill(g, 'rgba(255,255,255,.5)', 0, h * 0.44, w, 1.4);
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.8; g.beginPath();
      for (var i = 0; i < 11; i++) { var x = hash(i + 40) * w, y = h * (0.465 + hash(i + 50) * 0.075); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - 3, x + 12, y); } g.stroke();
      poly(g, '#ffffff', [w * 0.69, h * 0.44, w * 0.79, h * 0.44, w * 0.775, h * 0.47, w * 0.705, h * 0.47]); poly(g, '#ffffff', [w * 0.74, h * 0.3, w * 0.74, h * 0.43, w * 0.7, h * 0.43]);   // a sailing boat
      poly(g, PAL.coral, [w * 0.745, h * 0.32, w * 0.745, h * 0.43, w * 0.785, h * 0.43]);
      fill(g, '#f6dc9c', 0, h * 0.56, w, h * (R0 - 0.56)); fill(g, '#fff0c4', 0, h * 0.56, w, 2); fill(g, 'rgba(255,255,255,.7)', 0, h * 0.555, w, 1.5);
      for (var u = 0; u < 4; u++) {                                                                                                          // beach umbrellas
        var ux = w * (0.08 + u * 0.27), c = u % 2 ? PAL.berry : PAL.lemon;
        fill(g, '#ffffff', ux, h * 0.5, 2, h * 0.09); g.beginPath(); g.arc(ux + 1, h * 0.505, w * 0.042, Math.PI, TAU); g.fillStyle = c; g.fill();
        g.beginPath(); g.moveTo(ux + 1, h * 0.505); g.arc(ux + 1, h * 0.505, w * 0.042, -Math.PI * 0.42, 0); g.closePath(); g.fillStyle = shade(c, 0.25); g.fill();
        g.beginPath(); g.moveTo(ux + 1, h * 0.505); g.arc(ux + 1, h * 0.505, w * 0.042, Math.PI * 1.25, Math.PI * 1.5); g.closePath(); g.fillStyle = '#ffffff'; g.fill();
        g.fillStyle = 'rgba(27,31,59,.14)'; g.beginPath(); g.ellipse(ux + w * 0.02, h * 0.595, w * 0.035, h * 0.008, 0, 0, TAU); g.fill();
      }
      road(g, w, h, '#e9d7b0', '#6f7682', '#ffffff');
    }, side: function (g, w, h, dx) {
      var palm = function (x, s) {
        var y = h * R0, tx = x + s * 0.1, ty = y - s, k, a;
        g.strokeStyle = '#a5743f'; g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.2, y - s * 0.5, tx, ty); g.stroke();
        g.strokeStyle = 'rgba(27,31,59,.18)'; g.lineWidth = s * 0.025; g.beginPath(); g.moveTo(x + s * 0.03, y); g.quadraticCurveTo(x + s * 0.23, y - s * 0.5, tx + s * 0.03, ty); g.stroke();
        for (k = 0; k < 6; k++) { a = -Math.PI * (0.04 + k * 0.184); g.fillStyle = k < 3 ? '#2c8a4c' : '#3fb565'; g.beginPath(); g.ellipse(tx + Math.cos(a) * s * 0.22, ty + Math.sin(a) * s * 0.1 + s * 0.04, s * 0.27, s * 0.06, a + Math.PI / 2 + 1.42, 0, TAU); g.fill(); }
        disc(g, tx - s * 0.02, ty + s * 0.03, s * 0.04, '#6b4a3a'); disc(g, tx + s * 0.04, ty + s * 0.05, s * 0.035, '#7a5238');
      };
      palm(dx + w * 0.2, h * 0.34); palm(dx + w * 0.85, h * 0.3);
      fill(g, '#8a6a4c', dx + w * 0.468, h * (R0 - 0.07), 2, h * 0.07); fill(g, '#8a6a4c', dx + w * 0.51, h * (R0 - 0.07), 2, h * 0.07);       // the lifeguard's hut
      fill(g, '#ffffff', dx + w * 0.46, h * (R0 - 0.15), w * 0.06, h * 0.085); fill(g, DIM, dx + w * 0.505, h * (R0 - 0.15), w * 0.015, h * 0.085);
      fill(g, PAL.coral, dx + w * 0.452, h * (R0 - 0.172), w * 0.076, h * 0.026); fill(g, LITE, dx + w * 0.452, h * (R0 - 0.172), w * 0.076, 1.5);
    }, front: function (g, w, h) {                                                                                                           // a boardwalk: planks with grain
      var y = h * (R1 + 0.022), x;
      walk(g, w, h, PAL.wood, 'rgba(90,50,20,.4)');
      g.strokeStyle = 'rgba(120,70,30,.3)'; g.lineWidth = 1; g.beginPath();
      for (x = w / 40; x < w; x += w / 10) { g.moveTo(x + 4, y + 5 + hash(x | 0) * 6); g.lineTo(x + 4 + hash((x | 0) + 1) * 3, h); }
      g.stroke();
    } },

    harbor: { back: function (g, w, h) {
      sky(g, w, h, '#74c2f2', '#e3f3ff');
      for (var i = 0; i < 7; i++) { var th = h * (0.16 + hash(i + 3) * 0.2); tower(g, w * (0.02 + i * 0.14), h * 0.44 - th, w * 0.1, h * 0.44, i % 2 ? '#9fb3cc' : '#b3c4da', '#e6f0fa', i, 3); }
      g.fillStyle = vg(g, h * 0.44, h * 0.6, '#5cb2dc', '#2f7fb0'); g.fillRect(0, h * 0.44, w, h * 0.16); fill(g, 'rgba(255,255,255,.4)', 0, h * 0.44, w, 1.4);
      var box6 = ['#ff9f43', PAL.sky, PAL.leaf, PAL.lemon, PAL.grape, PAL.berry], c, cx, cy;
      fill(g, '#ffffff', w * 0.385, h * 0.36, w * 0.1, h * 0.11); fill(g, DIM, w * 0.46, h * 0.36, w * 0.025, h * 0.11); windows(g, w * 0.385, h * 0.37, w * 0.075, h * 0.05, 3, 1, '#5d7fa8', 1);   // the ship
      fill(g, PAL.coral, w * 0.42, h * 0.31, w * 0.03, h * 0.05); fill(g, PAL.ink, w * 0.42, h * 0.31, w * 0.03, h * 0.012);
      for (c = 0; c < 12; c++) {
        cx = w * (0.07 + (c % 6) * 0.05); cy = h * (0.43 - Math.floor(c / 6) * 0.04);
        fill(g, box6[(c * 5 + 2) % 6], cx, cy, w * 0.048, h * 0.038); fill(g, 'rgba(27,31,59,.14)', cx, cy + h * 0.03, w * 0.048, h * 0.008);
        g.fillStyle = 'rgba(27,31,59,.12)'; for (var r = 1; r < 4; r++) g.fillRect(cx + r * w * 0.012, cy, 1, h * 0.038);
      }
      poly(g, '#d8453c', [w * 0.04, h * 0.47, w * 0.52, h * 0.47, w * 0.5, h * 0.545, w * 0.06, h * 0.545]); fill(g, '#a8322c', w * 0.055, h * 0.52, w * 0.45, h * 0.025); fill(g, LITE, w * 0.04, h * 0.47, w * 0.48, 1.6);
      var crane = function (x) {
        g.strokeStyle = '#ff9f43'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x, h * 0.6); g.lineTo(x + w * 0.02, h * 0.16); g.lineTo(x + w * 0.04, h * 0.6); g.moveTo(x - w * 0.06, h * 0.18); g.lineTo(x + w * 0.16, h * 0.18); g.stroke();
        g.strokeStyle = shade('#ff9f43', 0.3); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + w * 0.012, h * 0.38); g.lineTo(x + w * 0.03, h * 0.38); g.moveTo(x + w * 0.02, h * 0.16); g.lineTo(x + w * 0.1, h * 0.18); g.moveTo(x + w * 0.02, h * 0.16); g.lineTo(x - w * 0.04, h * 0.18);
        g.moveTo(x + w * 0.12, h * 0.18); g.lineTo(x + w * 0.12, h * 0.33); g.stroke();
        fill(g, '#ffffff', x + w * 0.005, h * 0.19, w * 0.03, h * 0.04); fill(g, '#5d7fa8', x + w * 0.02, h * 0.2, w * 0.012, h * 0.02); fill(g, PAL.ink, x + w * 0.112, h * 0.33, w * 0.016, h * 0.014);
      };
      crane(w * 0.6); crane(w * 0.8);
      verge(g, w, h, '#b8bcc6'); road(g, w, h, PAL.lemon, '#575d68', '#ffffff');
    }, side: function (g, w, h, dx) {
      for (var i = 0; i < 3; i++) { var x = dx + w * (0.1 + i * 0.33); fill(g, '#3d4a5c', x, h * (R0 - 0.04), w * 0.025, h * 0.04); fill(g, PAL.lemon, x, h * (R0 - 0.04), w * 0.025, 2); fill(g, 'rgba(255,255,255,.25)', x, h * (R0 - 0.04), w * 0.006, h * 0.04); }
      lamp(g, dx + w * 0.26, h * R0, h * 0.26, '#3d4a5c'); lamp(g, dx + w * 0.84, h * R0, h * 0.26, '#3d4a5c');
    }, front: function (g, w, h) { walk(g, w, h, '#c3c7cf', 'rgba(60,66,80,.25)'); for (var x = 0; x < w; x += w / 20) fill(g, Math.round(x / (w / 20)) % 2 ? INK : PAL.lemon, x, h * (R1 + 0.022), w / 20 + 0.5, 3); },
    live: function (ctx, w, h, t) {                                                                                                          // gulls wheel over the docks
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.beginPath();
      for (var i = 0; i < 3; i++) { var x = w * (0.2 + i * 0.3) + Math.sin(t * 0.5 + i * 2) * w * 0.06, y = h * (0.12 + i * 0.04) + Math.cos(t * 0.7 + i) * h * 0.02, f = Math.sin(t * 6 + i * 2) * 2.5; ctx.moveTo(x - 6, y - f); ctx.quadraticCurveTo(x - 3, y - 2, x, y); ctx.quadraticCurveTo(x + 3, y - 2, x + 6, y - f); }
      ctx.stroke();
    } },

    capitol: { back: function (g, w, h) {
      sky(g, w, h, '#70c0f2', '#eaf6ff');
      tree(g, w * 0.1, h * 0.6, h * 0.36, '#4f9a5a'); tree(g, w * 0.96, h * 0.6, h * 0.4, '#58a862'); tree(g, w * 0.2, h * 0.6, h * 0.24, '#5aa860');
      var cx = w * 0.56, bw = w * 0.56, x0 = cx - bw / 2, i;
      fill(g, '#ece6da', cx - w * 0.12, h * 0.25, w * 0.24, h * 0.1); fill(g, DIM, cx + w * 0.07, h * 0.25, w * 0.05, h * 0.1);                    // the drum under the dome
      g.fillStyle = '#dfe6ef'; g.beginPath(); g.ellipse(cx, h * 0.255, w * 0.1, h * 0.14, 0, Math.PI, TAU); g.fill();
      g.fillStyle = 'rgba(60,70,120,.16)'; g.beginPath(); g.moveTo(cx + w * 0.03, h * 0.255); g.ellipse(cx, h * 0.255, w * 0.1, h * 0.14, 0, -Math.PI * 0.4, 0); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(cx - w * 0.045, h * 0.2, w * 0.022, h * 0.05, -0.35, 0, TAU); g.fill();
      fill(g, '#ece6da', cx - w * 0.012, h * 0.085, w * 0.024, h * 0.035); fill(g, PAL.inkFaint, cx - 1, h * 0.03, 2, h * 0.06);                  // lantern and flag pole
      fill(g, '#f4f1ea', x0, h * 0.37, bw, h * 0.23); fill(g, '#cfc8ba', x0, h * 0.385, bw, h * 0.2);                                              // the porch behind the columns
      for (i = 0; i < 11; i++) { var px = x0 + bw * (0.035 + i * 0.09); fill(g, '#ffffff', px, h * 0.385, bw * 0.04, h * 0.2); fill(g, 'rgba(27,31,59,.13)', px + bw * 0.026, h * 0.385, bw * 0.014, h * 0.2); }
      fill(g, '#f4f1ea', x0 - 2, h * 0.345, bw + 4, h * 0.042); fill(g, 'rgba(27,31,59,.14)', x0, h * 0.385, bw, 2); fill(g, LITE, x0 - 2, h * 0.345, bw + 4, 1.5);
      poly(g, '#f4f1ea', [cx - w * 0.13, h * 0.347, cx, h * 0.29, cx + w * 0.13, h * 0.347]); poly(g, DIM, [cx, h * 0.29, cx + w * 0.13, h * 0.347, cx, h * 0.347]);
      for (i = 0; i < 3; i++) fill(g, i % 2 ? '#e2ddd2' : '#f4f1ea', cx - w * 0.15 - i * 7, h * (0.575 + i * 0.009), w * 0.3 + i * 14, h * 0.01);    // steps
      verge(g, w, h, GRASS); road(g, w, h, '#efe9dd', '#5d6470', '#ffffff');
    }, side: function (g, w, h, dx) {
      for (var i = 0; i < 3; i++) { var x = dx + w * (0.15 + i * 0.33); poly(g, '#3f7d4a', [x, h * (R0 - 0.14), x + w * 0.026, h * R0, x - w * 0.026, h * R0]); poly(g, tint('#3f7d4a', 0.2), [x, h * (R0 - 0.14), x - w * 0.026, h * R0, x - w * 0.008, h * R0]); }
      lamp(g, dx + w * 0.27, h * R0, h * 0.26, '#2e3440'); lamp(g, dx + w * 0.84, h * R0, h * 0.26, '#2e3440');
    }, front: function (g, w, h) { walk(g, w, h, '#e6e0d4', 'rgba(110,102,90,.3)'); },
    live: function (ctx, w, h, t) {                                                                                                          // the flag flies
      var x = w * 0.56 + 1, y = h * 0.032, fw = w * 0.04, fh = h * 0.034, i, s;
      for (i = 0; i < 2; i++) {
        ctx.fillStyle = i ? '#ffffff' : PAL.coral; ctx.beginPath(); ctx.moveTo(x, y + (i ? fh * 0.36 : 0));
        for (s = 0; s <= 4; s++) ctx.lineTo(x + fw * s / 4, y + (i ? fh * 0.36 : 0) + Math.sin(t * 5 - s * 1.3) * 1.3 * s / 4);
        for (s = 4; s >= 0; s--) ctx.lineTo(x + fw * s / 4, y + (i ? fh * 0.64 : fh) + Math.sin(t * 5 - s * 1.3) * 1.3 * s / 4);
        ctx.closePath(); ctx.fill();
      }
    } },

    bloom: { back: function (g, w, h) {
      sky(g, w, h, '#62c0fb', '#effaff'); hills(g, w, h * 0.55, h * 0.06, w * 0.6, 5, '#a9d6a0', h, '#c8e8b8');
      tent(g, h, w * 0.6, h * 0.17, PAL.grape, '#ffffff'); tent(g, h, w * 0.14, h * 0.21, PAL.coral, '#ffffff'); tent(g, h, w * 0.3, h * 0.27, PAL.sky, PAL.lemon);
      g.strokeStyle = PAL.inkSoft; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, h * 0.3); g.quadraticCurveTo(w * 0.25, h * 0.4, w * 0.5, h * 0.3); g.stroke();
      for (var f = 0; f < 9; f++) { var fx = w * (0.03 + f * 0.052), fy = h * 0.3 + Math.sin(f / 9 * Math.PI) * h * 0.05; poly(g, [PAL.coral, PAL.lemon, PAL.leaf, PAL.sky][f % 4], [fx, fy, fx + h * 0.04, fy, fx + h * 0.02, fy + h * 0.045]); }
      var cx = w * 0.82, r = h * 0.22;                                                                                                       // the wheel's legs (the wheel itself turns, below)
      g.strokeStyle = '#ffffff'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx - r * 0.5, h * 0.6); g.lineTo(cx, h * 0.3); g.lineTo(cx + r * 0.5, h * 0.6); g.stroke();
      g.strokeStyle = 'rgba(27,31,59,.14)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx + 1.5, h * 0.3); g.lineTo(cx + r * 0.5 + 1.5, h * 0.6); g.stroke();
      verge(g, w, h, '#8fd16a'); road(g, w, h, '#e9dfc8', '#b49a7a', null);
    }, side: function (g, w, h, dx) {
      for (var i = 0; i < 3; i++) { var x = dx + w * (0.12 + i * 0.33); fill(g, '#ffffff', x, h * (R0 - 0.2), 2, h * 0.2); poly(g, [PAL.berry, PAL.lemon, PAL.sky][i], [x + 2, h * (R0 - 0.2), x + 2 + h * 0.07, h * (R0 - 0.18), x + 2, h * (R0 - 0.16)]); }
      for (var b = 0; b < 3; b++) { var bx = dx + w * (0.5 + b * 0.03), c = [PAL.coral, PAL.grape, PAL.leaf][b]; g.strokeStyle = 'rgba(27,31,59,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(bx, h * (R0 - 0.02)); g.lineTo(bx + 2, h * (R0 - 0.16)); g.stroke(); disc(g, bx + 2, h * (R0 - 0.19), h * 0.03, c); disc(g, bx + 2 - h * 0.01, h * (R0 - 0.2), h * 0.009, tint(c, 0.6)); }
    }, front: function (g, w, h) {                                                                                                           // trodden grass with daisies
      var y = h * (R1 + 0.022), i, x, yy;
      g.fillStyle = vg(g, y, h, '#a3d977', '#84c463'); g.fillRect(0, y, w, h - y); fill(g, LITE, 0, y, w, 1.2);
      for (i = 0; i < 16; i++) { x = (hash(i + 80) * 0.92 + 0.04) * w; yy = y + 4 + hash(i + 81) * (h - y - 8); if (i % 3) fill(g, '#6fb055', x, yy, 5, 1.5); else { disc(g, x, yy, 2, '#ffffff'); disc(g, x, yy, 0.8, PAL.lemon); } }
    },
    live: function (ctx, w, h, t) {                                                                // the Ferris wheel turns
      var cx = w * 0.82, cy = h * 0.3, r = h * 0.22, i, a;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0, TAU); for (i = 0; i < 8; i++) { a = t * 0.4 + i * TAU / 8; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.stroke();
      for (i = 0; i < 8; i++) { a = t * 0.4 + i * TAU / 8; ctx.fillStyle = [PAL.coral, PAL.lemon, PAL.leaf, PAL.sky][i % 4]; ctx.fillRect(cx + Math.cos(a) * r - r * 0.13, cy + Math.sin(a) * r, r * 0.26, r * 0.2); ctx.fillStyle = 'rgba(27,31,59,.16)'; ctx.fillRect(cx + Math.cos(a) * r + r * 0.05, cy + Math.sin(a) * r, r * 0.08, r * 0.2); }
      disc(ctx, cx, cy, r * 0.11, PAL.berry);
    } },

    neon: { night: 0.85, back: function (g, w, h) {
      g.fillStyle = vg(g, 0, h * HZ, '#1b1447', '#6a2f86', '#ff8a5c'); g.fillRect(0, 0, w, h * HZ + 2);
      g.fillStyle = '#ffffff'; for (var s = 0; s < 30; s++) g.fillRect(hash(s + 90) * w, hash(s + 91) * h * 0.3, 1.5, 1.5);
      halo(g, w * 0.13, h * 0.13, h * 0.2, '220,225,255', 0.45); disc(g, w * 0.13, h * 0.13, h * 0.05, '#f1f4ff'); disc(g, w * 0.142, h * 0.118, h * 0.012, '#d3d8f0');   // the moon
      var lit = function (r) { return r < 0.5 ? 'rgba(0,0,0,0)' : r < 0.8 ? '#ffd98f' : r < 0.92 ? '#7df3ff' : '#ff8fd0'; }, i, x, th;
      for (i = 0; i < 12; i++) {
        x = w * (i / 12) - 4; th = h * (0.16 + hash(i + 7) * 0.26);
        tower(g, x, h * HZ - th, w * 0.085, h * HZ, i % 2 ? '#1e1f45' : '#2a2b5c', lit, i * 13, 3);
        if (i % 3 === 1) { fill(g, '#2a2b5c', x + w * 0.04, h * HZ - th - h * 0.05, 1.5, h * 0.05); halo(g, x + w * 0.04 + 0.7, h * HZ - th - h * 0.05, 6, '255,90,74', 0.9); }   // masts with beacons
      }
      verge(g, w, h, '#2b2d4a');
      g.fillStyle = vg(g, h * R0, h * R1, '#1d1e36', '#2a2c4c'); g.fillRect(0, h * R0, w, h * (R1 - R0));
      var cols = ['255,93,143', '125,243,255', '255,216,61'], k, sx;                                                                           // a wet street: the signs smear down it
      for (k = 0; k < 9; k++) {
        sx = hash(k + 70) * w; g.save(); g.translate(sx, h * (R0 + 0.01)); g.scale(1, 5);
        halo(g, 0, h * 0.017, w * 0.022, cols[k % 3], 0.5); g.restore();
      }
      for (x = 0; x < w; x += w / 8) fill(g, '#7df3ff', x + w * 0.02, h * (R0 + R1) / 2 - 1.5, w * 0.06, 3);
      fill(g, '#4a4d72', 0, h * R1, w, h * 0.022); fill(g, 'rgba(125,243,255,.35)', 0, h * R1, w, 1.2);
    }, side: function (g, w, h, dx) {
      halo(g, dx + w * 0.2 + h * 0.045, h * R0 - h * 0.3, h * 0.11, '255,143,208', 0.7); halo(g, dx + w * 0.7 + h * 0.045, h * R0 - h * 0.3, h * 0.11, '125,243,255', 0.7);
      lamp(g, dx + w * 0.2, h * R0, h * 0.29, '#14152e', '#ff8fd0'); lamp(g, dx + w * 0.7, h * R0, h * 0.29, '#14152e', '#7df3ff');
    }, front: function (g, w, h) { walk(g, w, h, '#33355a', 'rgba(125,243,255,.25)'); },
    live: function (ctx, w, h, t) {                                                                // neon signs: one buzzes, a row of arrows chases
      var on = Math.sin(t * 9) > -0.7 || Math.sin(t * 1.3) > 0, i, a, ga = ctx.globalAlpha;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = on ? PAL.berry : '#7a3a5a';
      rr(ctx, w * 0.09, h * 0.25, w * 0.1, h * 0.08, 4); ctx.stroke();
      ctx.strokeStyle = on ? PAL.lemon : '#7a6a3a'; ctx.beginPath(); ctx.ellipse(w * 0.14, h * 0.29, w * 0.022, h * 0.022, 0, 0, TAU); ctx.moveTo(w * 0.114, h * 0.29); ctx.lineTo(w * 0.166, h * 0.29); ctx.stroke();   // a lemon in lights
      ctx.strokeStyle = '#7df3ff'; ctx.beginPath(); ctx.arc(w * 0.64, h * 0.17, h * 0.04, 0, TAU); ctx.stroke();
      for (i = 0; i < 3; i++) {
        a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 5 - i * 1.1)); ctx.globalAlpha = ga * a; ctx.strokeStyle = PAL.lemon;
        ctx.beginPath(); ctx.moveTo(w * (0.8 + i * 0.03), h * 0.25); ctx.lineTo(w * (0.815 + i * 0.03), h * 0.28); ctx.lineTo(w * (0.8 + i * 0.03), h * 0.31); ctx.stroke();
      }
      ctx.globalAlpha = ga;
      if (on) glow(ctx, PAL.berry, w * 0.14, h * 0.29, h * 0.13, 0.7);
      glow(ctx, '#7df3ff', w * 0.64, h * 0.17, h * 0.1, 0.6); glow(ctx, PAL.lemon, w * 0.83, h * 0.28, h * 0.1, 0.5);
    } }
  };
  var SHIRTS = [PAL.coral, PAL.sky, PAL.leaf, PAL.grape, '#ff9f43', PAL.berry, '#2fb7a8'], SKINS = ['#ffe0c2', '#f2c29b', '#d29a6a', '#b07a4f', '#8f5d3b'];
  var HAIRS = ['#2b2118', '#5a3a22', '#a8572e', '#e8c15a', INK], PANTS = ['#2f3a6b', '#3d4a5c', '#6b4a3a', '#5b7fd1'];
  var cust = {}, CUST_O = { kind: 'parent', mood: 1, phase: null, breath: 0, armUp: 0, drink: null };
  function custLook(n) {
    var k = n % 16, f = cust[k], h = function (i) { return hash(k * 53 + i); };
    if (f) return f;
    return (cust[k] = { skin: SKINS[Math.floor(h(1) * 5)], hair: HAIRS[Math.floor(h(2) * 5)], shirt: SHIRTS[Math.floor(h(3) * 7)], pants: PANTS[Math.floor(h(4) * 4)],
      s: h(5) < 0.25 ? 0.68 : 0.88 + h(6) * 0.14, kind: h(5) < 0.25 ? 'kid' : 'parent', blush: h(7) < 0.5,
      hat: h(5) < 0.25 ? 'cap' : null, hatCol: '#7a5cff', bag: h(5) < 0.25 ? 'backpack' : null, prop: '#7a5cff' });   // kids keep their caps and backpacks
  }
  /** what the truck is doing in that city, from the state when the caller does not say */
  function autoStatus(id) {
    var st = SS.state, T = st && st.truck, R = T && T.route, c = DATA.byId(DATA.cities || [], id), busy = !!(c && c.traffic > 0);
    if (R && R.to === id) return 'travelling';
    if (T && T.at === id && !R) return T.open && busy ? 'trading' : 'parked';
    return busy ? 'trading' : 'parked';
  }
  function weatherArt(ctx, w, h, type, t, red) {
    var i, x, y, u;
    if (type === 'rainy' || type === 'storm') {
      fill(ctx, type === 'storm' ? 'rgba(40,50,90,.38)' : 'rgba(70,90,130,.24)', 0, 0, w, h);
      ctx.strokeStyle = 'rgba(220,235,255,.7)'; ctx.lineWidth = 1.4; ctx.beginPath();
      for (i = 0; i < 46; i++) { u = red ? hash(i + 3) : (hash(i + 3) + t * (1.4 + hash(i) * 0.6)) % 1; x = hash(i + 1) * (w + 40) - u * 30; y = u * (h + 20) - 20; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); }
      ctx.stroke();
      if (type === 'storm' && !red && t % 5 < 0.12) fill(ctx, 'rgba(255,255,255,.3)', 0, 0, w, h);
    } else if (type === 'heatwave') {
      fill(ctx, 'rgba(255,160,60,.14)', 0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2; ctx.beginPath();
      for (i = 0; i < 5; i++) { y = h * (0.5 + ((i * 0.07 + (red ? 0 : t * 0.05)) % 0.3)); for (x = 0; x <= w; x += 8) ctx[x ? 'lineTo' : 'moveTo'](x, y + Math.sin(x * 0.08 + t * 3 + i) * 2); }
      ctx.stroke();
    } else if (type === 'cloudy') fill(ctx, 'rgba(120,130,150,.2)', 0, 0, w, h);
  }
  var POST_ENV = { dayT: 0.5, weather: { wet: 0 } };
  function drawPostcard(ctx, w, h, cityId, t, look, opts) {
    opts = opts || {};
    if (!(w > 0 && h > 0)) return;
    var id = CITY[cityId] ? cityId : 'home', C = CITY[id], red = opts.reduced != null ? !!opts.reduced : SS.reduced();
    var tt = red ? 0 : (t || 0), status = opts.status || autoStatus(cityId), travel = status === 'travelling', trade = status === 'trading';
    var m = ctx.getTransform ? ctx.getTransform() : null, dpr = m ? Math.max(1, Math.min(3, Math.hypot(m.a, m.b))) : 1, key = id + '|' + Math.round(w) + 'x' + Math.round(h) + '@' + dpr.toFixed(2);
    var back = sheet(key + 'b', w, h, dpr, C.back), side = sheet(key + 's', w, h, dpr, function (g) { tiled(w, function (dx) { C.side(g, w, h, dx); }); });
    var front = sheet(key + 'f', w, h, dpr, C.front);
    var k = Math.min(w * 0.5 / 380, h * 0.6 / 290), speed = w * 0.55, wx = opts.weather && opts.weather.type, grey = wx === 'cloudy' || wx === 'rainy' || wx === 'storm', i, x;
    var env = POST_ENV; env.dayT = C.night ? 1.3 : 0.5; env.weather.wet = wx === 'storm' ? 1 : wx === 'rainy' ? 0.7 : 0;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    ctx.drawImage(back, 0, 0, w, h);
    if (!C.night) for (i = 0; i < (grey ? 4 : 2); i++) {                                            // clouds drift over
      x = ((hash(i + 20 + id.length * 7) * (w + h * 0.5) + tt * (4 + i * 2.5)) % (w + h * 0.5)) - h * 0.25;
      cloud(ctx, x, h * (0.09 + (i % 2) * 0.1 + (i > 1 ? 0.04 : 0)), h * (0.062 + (i % 2) * 0.018), grey ? '#e3e8f1' : C.cloud || '#ffffff', grey ? '#b9c2d4' : C.under || '#cfe4f7');
    }
    if (grey && !C.night) cloud(ctx, w * (C.sun ? C.sun[0] : 0.12) + h * 0.02, h * (C.sun ? C.sun[1] : 0.14) + h * 0.03, h * 0.1, '#e3e8f1', '#b9c2d4');             // and a bank of it sits over the sun
    if (C.live) C.live(ctx, w, h, tt);
    var so = travel ? (tt * speed * 0.6) % w : 0, fo = travel ? (tt * speed) % w : 0;
    ctx.drawImage(side, -so, 0, w, h); if (so) ctx.drawImage(side, w - so, 0, w, h);
    if (travel) {                                                                                  // road markings rush past
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (i = -1; i < 7; i++) ctx.fillRect(((i * w / 6 - fo) % (w + w / 6) + w + w / 6) % (w + w / 6) - w / 6, h * (R1 - 0.03), w / 14, 2.5);
    }
    // the truck
    var tx = travel ? w * 0.5 : w * 0.56, ty = h * TRUCK_AT;
    ctx.save(); ctx.translate(tx, ty); ctx.scale(k, k);
    drawTruck(ctx, look, { open: trade ? 1 : 0, driving: travel ? 1 : 0, wheel: travel ? tt * speed / (WHEEL_R * k) : 0, night: C.night || 0, wet: env.weather.wet, t: tt, reduced: red,
      driver: travel, vendor: trade, pitch: travel ? -0.006 + Math.sin(tt * 2.3) * 0.005 : 0, env: env });
    ctx.restore();
    ctx.drawImage(front, -fo, h * 0.004, w, h); if (fo) ctx.drawImage(front, w - fo, h * 0.004, w, h);
    if (trade) {                                                                                   // a little line at the window; every 4 s someone leaves with a cup
      var P = 4, n = Math.floor(tt / P), f = (tt % P) / P, step = f > 0.7 ? SS.smooth((f - 0.7) / 0.3) : 0, ck = k * 1.1, qx = tx - 30 * k, O = CUST_O;
      for (i = 3; i >= 0; i--) {
        var slot = i - step, leaving = i === 0 && step > 0, walking = step > 0 && !red, cl = custLook(n + i);
        x = qx - slot * 46 * ck;
        if (leaving) x = qx + step * 120 * ck;
        if (i === 3) x = qx - (3 - step) * 46 * ck - (1 - step) * 60 * ck;
        ctx.save(); ctx.translate(x, h * FEET); ctx.scale(ck, ck);
        ART.shadow(ctx, 0, 1, 40, env);
        O.kind = cl.kind; O.phase = walking ? tt * 9 + i : null; O.breath = tt * 2 + i * 1.7; O.armUp = i === 0 && !leaving && f > 0.3 ? 0.8 * SS.smooth((f - 0.3) / 0.12) : 0; O.drink = leaving ? '#ffe14d' : null;
        person(ctx, cl, O);
        ctx.restore();
      }
    }
    if (wx) weatherArt(ctx, w, h, wx, tt, red);
    ctx.restore();
  }

  SS.Vehicles = { drawTruck: drawTruck, drawCar: drawCar, drawPostcard: drawPostcard, update: update, draw: draw };
})();
