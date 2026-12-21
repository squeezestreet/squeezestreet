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

  /* the nine campaign postcards are in js/vehicles-postcards.js, which adds SS.Vehicles.drawPostcard; kit is what it borrows */
  SS.Vehicles = { drawTruck: drawTruck, drawCar: drawCar, update: update, draw: draw, kit: { rr: rr, glow: glow, person: person, wheel: wheel, WHEEL_R: WHEEL_R } };
})();
