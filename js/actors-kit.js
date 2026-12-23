/* Squeeze Street — actors-kit.js: what every actors file shares: the state that changes from frame to frame (fields of AK), shape helpers,
 * the sprite cache for still parts (kit()), materials (wood, gold, velvet), glows and small text helpers.
 * One of the actors files (index.html loads them in this order: actors-kit, actors-people, actors-stand, actors-decor,
 * actors-dex, actors-show, actors-npc, actors). They share one object, SS.ActorKit, called AK in every file: how is at the top of actors.js. */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, DATA = SS.DATA, ART = SS.ART, P = SS.Paint, PAL = ART.pal, INK = PAL.ink, PAPER = PAL.paper, TAU = Math.PI * 2;
  var AK = SS.ActorKit = {};   // the one object the actors files share (see the top of actors.js)
  AK.frameNo = 0; AK.Z = 2;                         // Z: the pixel density figures are cached at this frame
  AK.tapT = 0; AK.pokeT = 0; AK.bellT = 0; AK.cheerT = 0;   // pokeT: a tap with nothing to squeeze still gets a small squish
  var glows = {};

  function pick(list, r) { return list[Math.min(list.length - 1, Math.floor(r * list.length))]; }
  function under(v, cuts) { for (var i = 0; i < cuts.length; i++) if (v < cuts[i]) return i; return cuts.length; }
  function lum(hex) { var n = parseInt(String(hex).slice(1, 7), 16) || 0; return ((n >> 16 & 255) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) / 255; }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function box(ctx, x, y, w, h, r, fill) { rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); }
  function ink(ctx, fill, lw) { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); }
  var LP = [0, 0, 0, 0, 0, 0];
  /** a limb: one stroke of paint, its own deeper tone showing on the lower right only (Paint.limb): never a ring of ink */
  function limb(ctx, x1, y1, x2, y2, w, col) { LP[0] = x1; LP[1] = y1; LP[2] = (x1 + x2) / 2; LP[3] = (y1 + y2) / 2; LP[4] = x2; LP[5] = y2; P.limb(ctx, LP, w, col); }
  /** a limb in two parts (thigh and shin, upper arm and forearm): a soft bend through its knee or elbow */
  function chain(ctx, x1, y1, x2, y2, x3, y3, w, col) { LP[0] = x1; LP[1] = y1; LP[2] = x2; LP[3] = y2; LP[4] = x3; LP[5] = y3; P.limb(ctx, LP, w, col); }
  /* Colour. DATA.custom and the tiers not yet repainted still name the old kit's colours: tube() gives the bible's tube that took
     each one's place (paper for white, the lemon tube for the old yellow). lit() is a colour under this frame's light bucket, for
     whatever is drawn live; what kit() bakes is toned as a whole. light() sets the bucket: once a frame, before the stand is drawn. */
  var TUBE = { '#ffd83d': PAL.lemon, '#fff4b8': PAL.lemonPale, '#ff6257': PAL.coral, '#ff5d8f': PAL.berry, '#35c977': PAL.leaf,
    '#4cc3f0': PAL.sky, '#ff9f43': ART.mix(PAL.coral, PAL.lemon, 0.5), '#f2ae00': PAL.gold, '#f2c230': PAL.gold, '#2f3a6b': PAL.royal, '#7a5cff': PAL.grape, '#5b2a86': PAL.royal, '#1b1f3b': PAL.ink };
  function tube(hex) { return TUBE[hex] || (typeof hex === 'string' && lum(hex) > 0.94 ? PAPER : hex); }   // any near-white is paper
  var LIT = {}; AK.LP = null; AK.LQ = ''; AK.DPR = 1;
  function light(env, dpr) { var L = P.light(env).p; AK.LP = L.mul ? L : null; AK.LQ = L.mul ? L.key : ''; AK.DPR = dpr || 1; }
  function lit(hex) {
    var L = AK.LP, k, n, m;
    if (!L || typeof hex !== 'string' || hex.charAt(0) !== '#') return hex;
    k = hex + AK.LQ;
    if (LIT[k]) return LIT[k];
    n = parseInt(hex.slice(1, 7), 16); m = parseInt(L.mul.slice(1), 16);
    n = '#' + (0x1000000 + (Math.round((n >> 16 & 255) * (m >> 16 & 255) / 255) << 16) + (Math.round((n >> 8 & 255) * (m >> 8 & 255) / 255) << 8) + Math.round((n & 255) * (m & 255) / 255)).toString(16).slice(1);
    return (LIT[k] = L.liftA > 0 ? ART.mix(n, L.lift, L.liftA) : n);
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
  function oval(ctx, x, y, rx, ry, rot) { ctx.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); }
  function arcAt(ctx, x, y, rad, a0, a1) { ctx.moveTo(x + rad * Math.cos(a0), y + rad * Math.sin(a0)); ctx.arc(x, y, rad, a0, a1); }
  function dot(ctx, x, y, rad, fill, lw) { ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); } }
  function heartPath(ctx, x, y, r) {
    ctx.beginPath(); ctx.moveTo(x, y + r * 0.95);
    ctx.bezierCurveTo(x - r * 1.55, y - r * 0.05, x - r * 0.9, y - r * 1.3, x, y - r * 0.42);
    ctx.bezierCurveTo(x + r * 0.9, y - r * 1.3, x + r * 1.55, y - r * 0.05, x, y + r * 0.95);
    ctx.closePath();
  }
  function pill(ctx, x, y, w, h, fill) { rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke(); }
  function inkText(ctx, txt, x, y, fill, lw) { ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.strokeText(txt, x, y); ctx.fillStyle = fill; ctx.fillText(txt, x, y); }
  var WOOD = PAL.wood, WOOD_D = PAL.woodDeep, SQZ = PAL.lemon, CHROME = ART.mix(ART.pig.stone.c, ART.pig.cobalt.c, 0.4), BOARD = '#34413b';
  var BAGEL = ART.font.display, FIG = ART.font.body;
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
  var KIT = new Map(); AK.SZ = 2; var kitPx = 0;                    // SZ: the pixel density the stand is drawn at this frame
  /** a still part of the stand: painted once by paint(q, a, b, c) into its own canvas (the box x0..x1, y0..y1 in stand units), then
      blitted. Everything the art depends on has to be in `key`. Returns the sprite (wetTwin() mirrors it in wet pavement). */
  function kit(ctx, key, x0, y0, x1, y1, paint, a, b, c) {
    var id = key + '@' + AK.SZ + AK.LQ, e = KIT.get(id), q, t;
    if (!e) {
      if (KIT.size > 140 || kitPx > 5e6) { KIT.clear(); kitPx = 0; }   // a cap on what the cache may hold (the customise screen tries many looks)
      e = { cv: document.createElement('canvas'), x: x0, y: y0, w: 0, h: 0 };
      e.cv.width = Math.ceil((x1 - x0) * AK.SZ); e.cv.height = Math.ceil((y1 - y0) * AK.SZ); e.w = e.cv.width / AK.SZ; e.h = e.cv.height / AK.SZ;
      q = e.cv.getContext('2d'); q.setTransform(AK.SZ, 0, 0, AK.SZ, -x0 * AK.SZ, -y0 * AK.SZ); q.lineJoin = 'round'; q.lineCap = 'round';
      P.begin(q, AK.SZ, x0, AK.DPR);                                   // a bake: the painter may use the whole of SS.Paint (one CSS px = Paint.u units)
      paint(q, a, b, c);
      if (AK.LP) { t = document.createElement('canvas'); t.width = e.cv.width; t.height = e.cv.height; P.tone(t.getContext('2d'), e.cv, AK.LP); e.cv.width = 0; e.cv = t; }   // golden hour, dusk, night: the stand takes the people's light bucket
      P.end();
      KIT.set(id, e); kitPx += e.cv.width * e.cv.height;
    }
    if (ctx) ctx.drawImage(e.cv, e.x, e.y, e.w, e.h);
    return e;
  }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { fits.clear(); KIT.clear(); kitPx = 0; });
  /** something standing on wet pavement: its own picture upside down under its foot, squashed and faint (as backdrops.js does for lamp posts) */
  function wetTwin(ctx, e, wet, dx) {
    if (!(wet > 0.05) || !e) return;
    var ga = ctx.globalAlpha;
    ctx.save(); ctx.translate(dx || 0, 2); ctx.beginPath(); ctx.rect(e.x - 1, 0, e.w + 2, 54); ctx.clip();        // no further than the kerb
    ctx.scale(1, -0.5); ctx.globalAlpha = ga * 0.3 * wet; ctx.drawImage(e.cv, e.x, e.y, e.w, e.h); ctx.restore();
  }
  var glows2 = {};
  /** a soft pool of light: one cached dab per colour ('r,g,b'), laid as paint (never added: the bible has no 'lighter'), 0.35 at most */
  function glowAt(ctx, x, y, r, rgb, a) {
    if (!(a > 0.01)) return;
    var c = glows2[rgb], q;
    if (!c) { q = rgb.split(','); c = glows2[rgb] = '#' + (0x1000000 + (q[0] << 16) + (q[1] << 8) + (q[2] | 0)).toString(16).slice(1); }
    var ga = ctx.globalAlpha;
    P.dab(ctx, c, x, y, r, r, ga * Math.min(0.35, a * 0.4)); ctx.globalAlpha = ga;
  }
  function pip(ctx, x, y, r, fill, lw) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); } }
  function inked(ctx, fill, lw) { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); }
  /** a lemon: the tube, turning amber on the lower right (never violet), one crisp touch of paper; no line round it */
  function lemonShape(ctx, x, y, rx, ry, rot, fill) {
    var c = fill || SQZ;
    ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fillStyle = lit(P.shaded(c, 1.15)); ctx.fill(); ctx.clip();
    ctx.beginPath(); ctx.ellipse(x - rx * 0.2, y - ry * 0.24, rx * 0.98, ry * 0.94, rot, 0, TAU); ctx.fillStyle = lit(c); ctx.fill(); ctx.restore();
    ctx.fillStyle = lit(PAPER); ctx.beginPath(); ctx.ellipse(x - rx * 0.38, y - ry * 0.4, rx * 0.24, ry * 0.15, rot - 0.5, 0, TAU); ctx.fill();
  }
  /* MATERIALS (the contract: one soft highlight and one soft shade per form, the light up and to the left).
     sheen() lays them over the path just filled; slab() is a whole rounded box with them; glint() is glass. */
  function sheen(q, x, y, w, h, col, hi, sh) {
    var hex = typeof col === 'string' && col.charAt(0) === '#';
    q.save(); q.clip();
    q.fillStyle = hex ? ART.shade(col, sh == null ? 0.3 : sh) : 'rgba(122,74,6,.24)';
    q.fillRect(x, y + h - Math.min(h * 0.24, 9), w, h); q.fillRect(x + w - Math.min(w * 0.12, 9), y, w, h);
    q.fillStyle = hex ? ART.tint(col, hi == null ? 0.42 : hi) : 'rgba(251,244,230,.34)';
    rr(q, x + 3.5, y + 2.8, Math.max(3, w * 0.5), Math.max(1.6, Math.min(3.4, h * 0.16)), 1.6); q.fill();
    q.restore();
  }
  function slab(q, x, y, w, h, r, col, lw, hi, sh) {
    rr(q, x, y, w, h, r); q.fillStyle = col; q.fill(); sheen(q, x, y, w, h, col, hi, sh);
    rr(q, x, y, w, h, r); q.strokeStyle = INK; q.lineWidth = lw || 3; q.stroke();
  }
  function glint(q, x, y, h, a) {                           // a diagonal streak of light on glass, top at (x, y)
    q.fillStyle = 'rgba(251,244,230,' + (a || 0.75) + ')';
    q.beginPath(); q.moveTo(x, y); q.lineTo(x + 3.4, y); q.lineTo(x + 1.2, y + h); q.lineTo(x - 2.2, y + h); q.closePath(); q.fill();
  }

  function stripesIn(ctx, x0, w, y0, h) {
    ctx.fillStyle = PAPER;
    for (var i = x0 - h; i < x0 + w; i += 26) { ctx.beginPath(); ctx.moveTo(i, y0 + h); ctx.lineTo(i + 13, y0 + h); ctx.lineTo(i + 13 + h, y0); ctx.lineTo(i + h, y0); ctx.closePath(); ctx.fill(); }
  }
  /** wood: board seams, a few lines of grain and a knot or two (the same wood on the counter, the signs, the crates and the posts) */
  function grainIn(ctx, x0, w, y0, h, col) {
    ctx.strokeStyle = ART.shade(col, 0.5); ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath();
    for (var y = y0 + 18; y < y0 + h - 4; y += 18) { ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y); }
    ctx.stroke();
    ctx.strokeStyle = ART.shade(col, 0.3); ctx.lineWidth = 1.5; ctx.beginPath();
    for (var i = 0, gy = y0 + 7; gy < y0 + h; i++, gy += 9) {
      var gx = x0 + 10 + ((i * 37) % Math.max(20, w - 50));
      ctx.moveTo(gx, gy); ctx.bezierCurveTo(gx + 12, gy - 3, gx + 22, gy + 3, gx + 34, gy);
      if (i % 3 === 1 && w > 70) { ctx.moveTo(gx + 50, gy + 1.5); ctx.ellipse(gx + 47, gy + 1.5, 3, 1.8, 0, 0, TAU); }
    }
    ctx.stroke();
  }
  /** a slice of lemon: a paper ring, lemon flesh, a few unruled spokes (the ring is a touch out of round: no perfect circle) */
  function slice(ctx, x, y, r) {
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.93, 0.4, 0, TAU); ctx.fillStyle = lit(PAPER); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + r * 0.03, y + r * 0.02, r * 0.74, r * 0.68, 0.4, 0, TAU); ctx.fillStyle = lit(PAL.lemon); ctx.fill();
    ctx.strokeStyle = lit(PAL.lemonPale); ctx.lineWidth = Math.max(0.8, r * 0.14); ctx.beginPath();
    for (var i = 0; i < 5; i++) { var a = i * TAU / 5 + 0.3 + (i % 2) * 0.16; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.64); }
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
    ctx.fillStyle = 'rgba(251,244,230,.34)'; ctx.fill();
    x += w * 1.35; w *= 0.28;
    ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + w, y1); ctx.lineTo(x + w + h * 0.7, y0); ctx.lineTo(x + h * 0.7, y0); ctx.closePath();
    ctx.fillStyle = 'rgba(251,244,230,.6)'; ctx.fill();
  }
  function sweeping(env, per, ph) { if (env.reduced) return false; var u = ((env.t + (ph || 0)) % per) / per * 1.7 - 0.35; return u >= 0 && u <= 1; }   // is that streak on the shape right now?
  /** four-point glints that swell and vanish in turn at fixed spots (pts = [x, y, ...]) */
  function glints(ctx, env, pts, r, ph) {
    for (var i = 0; i < pts.length; i += 2) {
      var k = env.reduced ? (i ? 0 : 0.8) : Math.pow(Math.max(0, Math.sin(env.t * 1.9 + i * 1.37 + (ph || 0))), 6);
      if (k < 0.05) continue;
      twinkle(ctx, pts[i], pts[i + 1], r * k, PAPER);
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
      ctx.fillStyle = hv < 0.33 ? 'rgba(251,244,230,.16)' : hv < 0.6 ? 'rgba(150,84,0,.12)' : 'rgba(255,240,180,.08)';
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

  function put(ctx, e, dx) { ctx.drawImage(e.cv, e.x + (dx || 0), e.y, e.w, e.h); }
  /** Squeezy at (x, y), `size` wide; false while his picture is still loading (the caller draws a plain lemon meanwhile).
      o: SS.Mascot.draw's options (pose, outfit, gold, rot, and t for a breath and a blink; a statue or a card cut-out gets no t) */
  function squeezy(ctx, x, y, size, o) {
    var M = SS.Mascot, m, sc;
    if (!M || !M.sprite || !M.draw) return false;
    m = ctx.getTransform ? ctx.getTransform() : null; sc = m ? Math.sqrt(m.a * m.a + m.b * m.b) : 1;
    if (!M.sprite(size * Math.max(1, sc), o)) return false;
    M.draw(ctx, x, y, size, o);
    return true;
  }
  function hexRgb(h) { var n = parseInt(String(h).slice(1, 7), 16); if (!(n >= 0)) n = 0xffd83d; return (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255); }
  /** a soft round glow, painted once per colour */
  function glowOf(col) {
    var g = glows[col], x, gr, rgb;
    if (g) return g;
    g = document.createElement('canvas'); g.width = g.height = 64; x = g.getContext('2d'); rgb = hexRgb(col);
    gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(251,244,230,0.95)'); gr.addColorStop(0.18, 'rgba(' + rgb + ',0.85)'); gr.addColorStop(0.5, 'rgba(' + rgb + ',0.32)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return (glows[col] = g);
  }
  /** a four-point twinkle */
  function twinkle(ctx, x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * 0.17, y - r * 0.17, x + r, y); ctx.quadraticCurveTo(x + r * 0.17, y + r * 0.17, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.17, y + r * 0.17, x - r, y); ctx.quadraticCurveTo(x - r * 0.17, y - r * 0.17, x, y - r); ctx.fill();
  }
  /** a whistled note: white with an ink rim, like the ones the FX use */
  function noteGlyph(ctx, x, y, r) {
    ctx.beginPath(); ctx.moveTo(x + 3 * r, y); ctx.lineTo(x + 3 * r, y - 11 * r); ctx.quadraticCurveTo(x + 8 * r, y - 9.5 * r, x + 7.5 * r, y - 4.5 * r);
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6 * r; ctx.stroke(); ctx.strokeStyle = PAPER; ctx.lineWidth = 2 * r; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, 4 * r, 3.1 * r, -0.4, 0, TAU); ctx.fillStyle = PAPER; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2 * r; ctx.stroke();
  }

  // lent to the other actors files
  AK.W = W; AK.DATA = DATA; AK.INK = INK; AK.TAU = TAU; AK.ART = ART; AK.pick = pick; AK.under = under; AK.lum = lum; AK.rr = rr; AK.box = box;
  AK.ink = ink; AK.limb = limb; AK.chain = chain; AK.IK = IK; AK.bend = bend; AK.star = star; AK.oval = oval; AK.arcAt = arcAt; AK.dot = dot;
  AK.heartPath = heartPath; AK.pill = pill; AK.inkText = inkText; AK.WOOD = WOOD; AK.WOOD_D = WOOD_D; AK.SQZ = SQZ; AK.CHROME = CHROME;
  AK.BOARD = BOARD; AK.BAGEL = BAGEL; AK.FIG = FIG; AK.fitText = fitText; AK.kit = kit; AK.wetTwin = wetTwin; AK.glowAt = glowAt; AK.pip = pip;
  AK.inked = inked; AK.lemonShape = lemonShape; AK.sheen = sheen; AK.slab = slab; AK.glint = glint; AK.stripesIn = stripesIn; AK.grainIn = grainIn;
  AK.slice = slice; AK.goldFill = goldFill; AK.velvetFill = velvetFill; AK.sweep = sweep; AK.sweeping = sweeping; AK.glints = glints;
  AK.goldLeaf = goldLeaf; AK.tassel = tassel; AK.royalPanel = royalPanel; AK.velvetNap = velvetNap; AK.put = put; AK.squeezy = squeezy;
  AK.hexRgb = hexRgb; AK.glowOf = glowOf; AK.twinkle = twinkle; AK.noteGlyph = noteGlyph;
  AK.P = P; AK.PAL = PAL; AK.PAPER = PAPER; AK.tube = tube; AK.lit = lit; AK.light = light;
})();
