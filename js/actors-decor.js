/* Squeeze Street — actors-decor.js: things around and on the stand, each a painter of its own: plaque, fountain, statue, bunting, lights,
 * balloons, flowers, crate, showcase, lemon tree, menu board, Squeezy cut-out and costume, cooler, speaker, sandwich board,
 * cup stack, bell, tip jar, cutting board, lamp.
 * One of the actors files (index.html loads them in this order: actors-kit, actors-people, actors-stand, actors-decor,
 * actors-dex, actors-show, actors-npc, actors). They share one object, SS.ActorKit, called AK in every file: how is at the top of actors.js. */
(function () {
  'use strict';
  var SS = window.SS, AK = SS.ActorKit;
  // borrowed from actors-kit.js
  var W = AK.W, INK = AK.INK, TAU = AK.TAU, ART = AK.ART, rr = AK.rr, box = AK.box, limb = AK.limb, star = AK.star, WOOD = AK.WOOD, WOOD_D = AK.WOOD_D;
  var SQZ = AK.SQZ, CHROME = AK.CHROME, BOARD = AK.BOARD, BAGEL = AK.BAGEL, FIG = AK.FIG, fitText = AK.fitText, kit = AK.kit, wetTwin = AK.wetTwin;
  var glowAt = AK.glowAt, pip = AK.pip, inked = AK.inked, lemonShape = AK.lemonShape, sheen = AK.sheen, slab = AK.slab, glint = AK.glint;
  var goldFill = AK.goldFill, sweep = AK.sweep, sweeping = AK.sweeping, glints = AK.glints, put = AK.put, squeezy = AK.squeezy, hexRgb = AK.hexRgb;
  var noteGlyph = AK.noteGlyph;
  // borrowed from actors-people.js
  var cup = AK.cup;
  // borrowed from actors-stand.js
  var PROP_W = AK.PROP_W, UMB_X = AK.UMB_X, LAY = AK.LAY, droplet = AK.droplet;
  var BALLOON = ['#ff6257', '#4cc3f0', '#ffd83d'], FLAG = ['#ff6257', '#ffd83d', '#35c977', '#4cc3f0', '#ff5d8f'];
  var BULB = ['#fff4b8', '#ffd83d', '#ff9f43', '#ff8fb3', '#8fd3ff'], BLOOM = ['#ff5d8f', '#ffffff', '#ff9f43', '#b9a2ff'];
  /* The franchise plaque: a gold medallion on a pleated rosette, pinned to the counter's front corner, ribbon tails
     hanging below. "#N" is the franchise being played; from the third franchise on it wears a crown and a bead ring. */
  function plaqueArt(q, n, big) {                              // the rosette, the medallion and its number, around (0, 0)
    var R = big ? 19 : 17, r = 12.5, txt = '#' + n, i, a, cy = -R - 2;
    q.beginPath();
    for (i = 0; i < 32; i++) { a = i * TAU / 32; var k = i & 1 ? R - 3 : R; q.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
    q.closePath(); inked(q, '#7a5cff', 2.4);
    q.strokeStyle = 'rgba(255,255,255,.28)'; q.lineWidth = 1.2; q.beginPath();
    for (i = 0; i < 16; i++) { a = i * TAU / 16; q.moveTo(Math.cos(a) * (R - 9), Math.sin(a) * (R - 9)); q.lineTo(Math.cos(a) * (R - 3.5), Math.sin(a) * (R - 3.5)); }
    q.stroke();
    if (big) for (i = 0; i < 14; i++) { a = i * TAU / 14 + 0.1; pip(q, Math.cos(a) * (R - 6.5), Math.sin(a) * (R - 6.5), 1.6, '#ffe27a', 0.9); }
    q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fillStyle = goldFill(q, -r, r); q.fill(); q.strokeStyle = INK; q.lineWidth = 2.4; q.stroke();
    q.beginPath(); q.arc(0, 0, r - 3, 0, TAU); q.strokeStyle = 'rgba(122,74,6,.55)'; q.lineWidth = 1.2; q.stroke();
    fitText(q, txt, '', BAGEL, 13, r * 1.6);
    q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillStyle = 'rgba(255,248,214,.9)'; q.fillText(txt, 0.7, 1.9);   // stamped into the metal: a lit lower edge
    q.fillStyle = '#5a3302'; q.fillText(txt, 0, 0.9);
    q.strokeStyle = 'rgba(255,255,255,.75)'; q.lineWidth = 1.6; q.beginPath(); q.arc(0, 0, r - 2.2, Math.PI * 1.08, Math.PI * 1.42); q.stroke();
    if (big) {                                               // a little crown on top
      q.beginPath(); q.moveTo(-8, cy + 4); q.lineTo(-9, cy - 5); q.lineTo(-4, cy - 1); q.lineTo(0, cy - 8); q.lineTo(4, cy - 1); q.lineTo(9, cy - 5); q.lineTo(8, cy + 4); q.closePath();
      q.fillStyle = goldFill(q, cy - 8, cy + 4, true); q.fill(); q.strokeStyle = INK; q.lineWidth = 1.8; q.stroke();
      pip(q, 0, cy - 8.5, 1.6, '#ffe27a', 1); pip(q, 0, cy + 0.5, 1.5, '#ff5d8f', 0);
    }
  }
  function plaque(ctx, env, n, lvl) {
    var x = -W.STAND_W / 2 - 3, y = -57, sw = env.reduced ? 0 : Math.sin(env.t * 1.6) * 1.6 + (env.wind || 0) * 3, i, k, big = lvl >= 3, r = 12.5;
    var tails = big ? [-1, 0, 1] : [-1, 1];
    for (i = 0; i < tails.length; i++) {
      k = tails[i]; var tx = x + k * 6, bx = x + k * 10 + sw * (1 + Math.abs(k) * 0.4), by = y + (k ? 31 : 37);
      ctx.beginPath(); ctx.moveTo(tx - 4.5, y + 4); ctx.lineTo(tx + 4.5, y + 4); ctx.lineTo(bx + 5, by); ctx.lineTo(bx, by - 5); ctx.lineTo(bx - 5, by); ctx.closePath();
      ctx.lineJoin = 'round'; inked(ctx, k === 0 ? '#d83a30' : k < 0 ? '#7a5cff' : '#5a3fd9', 2.2);
      ctx.strokeStyle = 'rgba(255,217,74,.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tx, y + 6); ctx.lineTo(bx, by - 7); ctx.stroke();
    }
    ctx.save(); ctx.translate(x, y); kit(ctx, 'plq' + n + (big ? 'B' : ''), -24, -34, 24, 24, plaqueArt, n, big);
    if (sweeping(env, 2.6, 1.3)) { ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, TAU); ctx.clip(); sweep(ctx, env, 2.6, -r, r, -r, r, 1.3); }
    ctx.restore();
    glints(ctx, env, [x - 6, y - 7, x + 7, y + 5], 4.5, 0.4);
  }

  /* Decor: the lemonade fountain (three marble tiers in gold bands, lemonade cascading) and the Golden Squeezy statue. */
  var MARBLE = '#f1ebdf', MARBLE_D = '#d3c8b3';
  function bowl(ctx, c, y, rw, d, gold) {                      // a bowl whose rim sits at y, rw half wide, d deep
    ctx.beginPath(); ctx.moveTo(c - rw, y); ctx.quadraticCurveTo(c - rw * 0.9, y + d, c, y + d); ctx.quadraticCurveTo(c + rw * 0.9, y + d, c + rw, y); ctx.closePath();
    inked(ctx, MARBLE, 2.6);
    ctx.fillStyle = 'rgba(160,140,110,.28)'; ctx.beginPath(); ctx.moveTo(c + rw * 0.35, y + d * 0.92); ctx.quadraticCurveTo(c + rw * 0.85, y + d * 0.8, c + rw - 1.5, y + 1.5); ctx.lineTo(c + rw * 0.55, y + 1.5); ctx.closePath(); ctx.fill();
    rr(ctx, c - rw - 2, y - 3, rw * 2 + 4, 5, 2.5); ctx.fillStyle = gold ? goldFill(ctx, y - 3, y + 2, true) : MARBLE_D; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  }
  function pool(ctx, c, y, rw, col, env, ph) {                 // the lemonade in a bowl, rippling
    ctx.beginPath(); ctx.ellipse(c, y, rw, rw * 0.2, 0, Math.PI, TAU); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = 'rgba(27,31,59,.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(c - rw * 0.35, y - rw * 0.09, rw * 0.22, rw * 0.045, 0, 0, TAU); ctx.fill();
    if (env.reduced) return;
    var u = ((env.t * 0.9 + (ph || 0)) % 1);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - u)) + ')'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(c, y - 0.6, rw * (0.25 + 0.6 * u), rw * 0.08 * (0.4 + u), 0, Math.PI, TAU); ctx.stroke();
  }
  function stream(ctx, env, x0, y0, cx, cy, x1, y1, col, w) {
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.strokeStyle = 'rgba(27,31,59,.55)'; ctx.lineWidth = w + 2.4; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    if (env.reduced) return;
    ctx.setLineDash([2.5, 7]); ctx.lineDashOffset = -env.t * 38; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = w * 0.45; ctx.stroke(); ctx.setLineDash(NODASH);
  }
  var NODASH = [];
  function fountain(ctx, env, x, fl) {
    ART.shadow(ctx, x + PROP_W.fountain / 2, 1, 76, env);
    ctx.save(); ctx.translate(x + PROP_W.fountain / 2, 0); ctx.scale(1.2, 1.2);
    var c = 0, col = (fl && fl.color) || '#ffe14d', t = env.t, red = env.reduced, s, i;
    // the basin
    ctx.beginPath(); ctx.moveTo(c - 30, -20); ctx.lineTo(c + 30, -20); ctx.lineTo(c + 26, 0); ctx.lineTo(c - 26, 0); ctx.closePath(); inked(ctx, MARBLE, 2.8);
    ctx.fillStyle = 'rgba(160,140,110,.28)'; ctx.fillRect(c + 10, -18, 16, 17);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(c - 24, -17, 3, 13);
    ctx.strokeStyle = 'rgba(160,140,110,.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(c - 14, -18); ctx.lineTo(c - 13, -2); ctx.moveTo(c + 4, -18); ctx.lineTo(c + 4, -2); ctx.stroke();
    rr(ctx, c - 32, -24, 64, 6, 3); ctx.fillStyle = goldFill(ctx, -24, -18, true); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    pool(ctx, c, -24.5, 27, col, env, 0);
    if (!env.reduced) for (i = -1; i <= 1; i += 2) {                // the curtains land with a ripple
      var ru = (t * 1.6 + (i + 1) * 0.25) % 1;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - ru)) + ')'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(c + i * 22, -26, 3 + ru * 7, 1 + ru * 1.6, 0, Math.PI, TAU); ctx.stroke();
    }
    // the column, the middle bowl, the top bowl, the lemon on top
    box(ctx, c - 5, -52, 10, 30, 3, MARBLE);
    s = red ? 0 : Math.sin(t * 7) * 1.2;
    stream(ctx, env, c - 17, -52, c - 26, -48, c - 22, -26, col, 4);                        // the curtain off the middle bowl
    stream(ctx, env, c + 17, -52, c + 26, -48, c + 22, -26, col, 4);
    bowl(ctx, c, -54, 18, 13, true); pool(ctx, c, -55, 15, col, env, 0.4);
    box(ctx, c - 3.5, -78, 7, 24, 3, MARBLE);
    stream(ctx, env, c - 9, -79, c - 15, -75, c - 13, -57, col, 3);
    stream(ctx, env, c + 9, -79, c + 15, -75, c + 13, -57, col, 3);
    bowl(ctx, c, -80, 10, 8, true); pool(ctx, c, -81, 8, col, env, 0.75);
    lemonShape(ctx, c, -88, 6, 4.8, -0.3);
    // the jet from the lemon's tip, falling back into the top bowl
    stream(ctx, env, c + 1, -92, c + 2, -112 + s, c - 5, -82, col, 2.2);
    stream(ctx, env, c + 1, -92, c + 4, -110 - s, c + 7, -82, col, 2);
    if (!red) for (i = 0; i < 3; i++) {                        // droplets tossed off the top
      var u = (t * 1.3 + i / 3) % 1, dx = (i - 1) * 9 * u;
      droplet(ctx, c + 1 + dx, -104 + 30 * u * u - 14 * u, 1.5 * (1 - u * 0.5), col);
    }
    glints(ctx, env, [c - 22, -22, c + 14, -56], 4, 2.1);
    ctx.restore();
  }
  var GOLD_SQ = { gold: true, outfit: 'ceo', pose: 'proud' };
  function plinthArt(q) {
    slab(q, -26, -12, 52, 12, 3, MARBLE, 3); slab(q, -20, -46, 40, 36, 3, MARBLE, 3);
    q.strokeStyle = 'rgba(160,140,110,.5)'; q.lineWidth = 1.3; q.beginPath(); q.moveTo(-12, -20); q.lineTo(-6, -14); q.moveTo(8, -19); q.lineTo(5, -14); q.stroke();   // veins
    box(q, -24, -54, 48, 9, 3, goldFill(q, -54, -45, true)); box(q, -27, -15, 54, 5, 2.5, goldFill(q, -15, -10, true));
    rr(q, -14, -38, 28, 14, 3); q.fillStyle = goldFill(q, -38, -24, true); q.fill(); q.strokeStyle = INK; q.lineWidth = 2; q.stroke();
    star(q, 0, -31, 4.6, '#fff4c4');
  }
  function statue(ctx, env, x, night) {
    ART.shadow(ctx, x + PROP_W.statue / 2, 1, 66, env);
    ctx.save(); ctx.translate(x + PROP_W.statue / 2, 0); ctx.scale(1.14, 1.14);
    glowAt(ctx, 0, -84, 46, '255,214,110', 0.35 + 0.5 * night);
    kit(ctx, 'plinth', -30, -58, 30, 3, plinthArt);
    if (!squeezy(ctx, 0, -83.5, 76, GOLD_SQ)) { ctx.beginPath(); ctx.ellipse(0, -84, 28, 20, -0.35, 0, TAU); ctx.fillStyle = goldFill(ctx, -104, -64); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); }
    glints(ctx, env, [-14, -96, 18, -80, -2, -120], 5.5, 0.9);
    ctx.restore();
  }

  function strung(ctx, x0, x1, y, sag) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + 2 * sag, x1, y); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke(); }
  function bunting(ctx, env, hx, y) {
    var n = Math.max(5, Math.round(hx * 2 / 15)), sag = 7, wind = env.wind || 0, i;
    strung(ctx, -hx, hx, y, sag);
    for (i = 0; i < n; i++) {
      var u = (i + 0.5) / n, x = -hx + 2 * hx * u, yy = y + 4 * sag * u * (1 - u), fl = env.reduced ? 0 : Math.sin(env.t * 4 + i * 1.3) * (0.8 + 2 * Math.abs(wind));
      ctx.beginPath(); ctx.moveTo(x - 5.5, yy); ctx.lineTo(x + 5.5, yy); ctx.lineTo(x + fl + wind * 3, yy + 12); ctx.closePath();
      ctx.lineJoin = 'round'; inked(ctx, FLAG[i % FLAG.length], 1.8);
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(x - 3.4, yy + 1.4, 2.6, 1.6);
    }
  }
  function fairyLights(ctx, env, hx, y, night) {
    var n = Math.max(6, Math.round(hx * 2 / 13)), sag = 9, i;
    if (night > 0.05) glowAt(ctx, 0, y + 30, hx * 1.35, '255,206,130', 0.45 * night);   // warm light spilling over the counter
    strung(ctx, -hx, hx, y, sag);
    for (i = 0; i < n; i++) {
      var u = (i + 0.5) / n, x = -hx + 2 * hx * u, yy = y + 4 * sag * u * (1 - u) + 3, col = BULB[i % BULB.length];
      var tw = env.reduced ? 1 : 0.7 + 0.3 * Math.sin(env.t * 3 + i * 2.1);
      if (night > 0.05) glowAt(ctx, x, yy + 2, 17, hexRgb(col), 1.3 * night * tw);
      ctx.fillStyle = INK; ctx.fillRect(x - 1.5, yy - 2.5, 3, 3);
      ctx.beginPath(); ctx.ellipse(x, yy + 2.5, 2.6, 3.4, 0, 0, TAU); inked(ctx, night > 0.3 ? '#ffffff' : col, 1.3);
      if (night > 0.3) { ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(x, yy + 2.5, 1.6, 2.4, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
      else { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x - 1.5, yy + 0.6, 1.2, 1.8); }
    }
  }
  function balloons(ctx, env) {
    var kx = -W.STAND_W / 2 - 6, ky = -76, w = env.wind || 0, i;
    for (i = 0; i < 3; i++) {
      var bob = env.reduced ? 0 : Math.sin(env.t * 1.6 + i * 2.1) * 4, sway = w * 12 + (env.reduced ? 0 : Math.sin(env.t * 0.9 + i * 1.7) * 3);
      var x = -122 - i * 15 + sway, y = [-178, -200, -168][i] + bob;
      ctx.beginPath(); ctx.moveTo(kx, ky); ctx.quadraticCurveTo(kx - 14 + sway * 0.4, (ky + y) / 2, x, y + 14); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 3, y + 16); ctx.lineTo(x + 3, y + 16); ctx.lineTo(x, y + 11); ctx.closePath(); inked(ctx, BALLOON[i], 1.5);
      ctx.beginPath(); ctx.ellipse(x, y, 10.5, 13, 0, 0, TAU); inked(ctx, BALLOON[i], 2.5);
      ctx.strokeStyle = ART.shade(BALLOON[i], 0.4); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(x, y, 7.6, 10, 0, 0.1, 1.3); ctx.stroke();        // one shade, lower right
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(x - 4, y - 5, 2.4, 4, 0.4, 0, TAU); ctx.fill();
    }
  }
  function flowerBoxes(ctx, env, up) {
    var wheels = (up.stand | 0) >= 3, w = wheels ? 36 : 48, xs = wheels ? [-44, 8] : [-86, 38], i, j;
    for (i = 0; i < 2; i++) {
      for (j = 0; j < 4; j++) {
        var fx = xs[i] + 6 + j * (w - 12) / 3, sw = env.reduced ? 0 : Math.sin(env.t * 2 + j + i * 3) * (0.8 + 2 * Math.abs(env.wind || 0)), fy = -23 - (j % 2) * 5;
        ctx.strokeStyle = '#1c9655'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(fx, -12); ctx.lineTo(fx + sw, fy); ctx.stroke();
        ctx.beginPath(); ctx.arc(fx + sw, fy, 4.6, 0, TAU); inked(ctx, BLOOM[(i * 4 + j) % BLOOM.length], 1.8);
        ctx.fillStyle = SQZ; ctx.beginPath(); ctx.arc(fx + sw, fy, 1.8, 0, TAU); ctx.fill();
      }
      put(ctx, kit(null, 'fbox' + w, -2, -20, w + 2, 2, flowerBoxArt, w), xs[i]);
    }
  }
  function flowerBoxArt(q, w) {
    q.fillStyle = '#35c977'; q.strokeStyle = INK; q.lineWidth = 1.6;
    for (var j = 0; j < 5; j++) { q.beginPath(); q.ellipse(5 + j * (w - 10) / 4, -15, 4.4, 2.6, j % 2 ? 0.5 : -0.5, 0, TAU); q.fill(); q.stroke(); }
    slab(q, 0, -15, w, 15, 4, WOOD_D, 3);
    q.strokeStyle = 'rgba(27,31,59,.35)'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(4, -6); q.lineTo(w - 4, -6); q.stroke();
  }
  function crateArt(q, w, h) {
    slab(q, -w / 2, -h, w, h, 4, WOOD, 3);
    q.strokeStyle = ART.shade(WOOD, 0.5); q.lineWidth = 1.8; q.beginPath(); q.moveTo(-w / 2 + 4, -h / 2); q.lineTo(w / 2 - 4, -h / 2); q.stroke();
    pip(q, -w / 2 + 5, -h + 4.5, 1.2, 'rgba(27,31,59,.55)', 0); pip(q, w / 2 - 5, -h + 4.5, 1.2, 'rgba(27,31,59,.55)', 0);
  }
  function showcaseArt(q) {
    for (var i = 0; i < 7; i++) lemonShape(q, -20 + (i % 4) * 13 + (i >= 4 ? 6 : 0), -19 - (i >= 4 ? 6 : 0), 7, 5.4, (i % 3 - 1) * 0.3);
    crateArt(q, 58, 17);
    box(q, -14, -14, 28, 10, 3, '#fff4b8');
    q.font = '900 7px ' + FIG; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = INK; q.fillText('FRESH', 0, -8.7);
  }
  function treeTopArt(q) {
    var blobs = [[-11, 16, 14], [11, 14, 14], [0, 0, 16]], i;
    q.beginPath(); for (i = 0; i < 3; i++) { q.moveTo(blobs[i][0] + blobs[i][2], blobs[i][1]); q.arc(blobs[i][0], blobs[i][1], blobs[i][2], 0, TAU); }
    q.strokeStyle = INK; q.lineWidth = 6; q.stroke(); q.fillStyle = '#35c977'; q.fill();
    q.save(); q.clip(); q.fillStyle = ART.pal.leafDeep; q.beginPath(); q.arc(8, 22, 20, 0, TAU); q.fill(); q.restore();          // the underside, away from the sun
    q.fillStyle = '#5fdc93'; q.beginPath(); q.arc(-5, -5, 7, 0, TAU); q.fill();
    lemonShape(q, -12, 20, 4.4, 3.5, 0.3); lemonShape(q, 9, 8, 4.4, 3.5, -0.2); lemonShape(q, 13, 22, 4.4, 3.5, 0.5); lemonShape(q, -3, 4, 4.4, 3.5, 0);
  }
  function potArt(q) {
    q.beginPath(); q.moveTo(-14, -22); q.lineTo(14, -22); q.lineTo(10, 0); q.lineTo(-10, 0); q.closePath(); q.fillStyle = '#d9773a'; q.fill(); sheen(q, -14, -22, 28, 22, '#d9773a');
    q.beginPath(); q.moveTo(-14, -22); q.lineTo(14, -22); q.lineTo(10, 0); q.lineTo(-10, 0); q.closePath(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
    slab(q, -16, -27, 32, 7, 3, '#e98b4a', 3);
  }
  function lemonTree(ctx, env, x, wet) {
    var c = x + PROP_W.plant / 2, sw = (env.reduced ? 0 : Math.sin(env.t * 1.3) * 1.5) + (env.wind || 0) * 3;
    ART.shadow(ctx, c, 1, 30, env);
    limb(ctx, c, -24, c + sw, -66, 4, '#8a5a3a');
    ctx.save(); ctx.translate(c + sw, -86); kit(ctx, 'tree', -30, -20, 30, 34, treeTopArt); ctx.restore();
    ctx.save(); ctx.translate(c, 0); wetTwin(ctx, kit(null, 'pot', -19, -30, 19, 3, potArt), wet); kit(ctx, 'pot', -19, -30, 19, 3, potArt); ctx.restore();
  }
  function menuArt(q) {
    limb(q, -12, 0, -5, -72, 3, WOOD); limb(q, 12, 0, 5, -72, 3, WOOD);
    slab(q, -20, -80, 40, 46, 4, WOOD, 3); box(q, -16, -76, 32, 38, 2, BOARD);
    q.fillStyle = 'rgba(255,255,255,.07)'; q.fillRect(-14, -74, 12, 34);                                              // a wipe of chalk dust
    q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '8px ' + BAGEL; q.fillStyle = '#fff4b8'; q.fillText('MENU', 0, -69);
    q.strokeStyle = 'rgba(244,246,255,.6)'; q.lineWidth = 1; q.beginPath(); q.moveTo(-10, -64); q.lineTo(10, -64); q.stroke();
  }
  function menuBoard(ctx, env, x, st, fl, wet) {
    var c = x + PROP_W.menu / 2, e;
    ART.shadow(ctx, c, 1, 34, env);
    ctx.save(); ctx.translate(c, 0); e = kit(null, 'menu', -24, -84, 24, 3, menuArt); wetTwin(ctx, e, wet); ctx.drawImage(e.cv, e.x, e.y, e.w, e.h); ctx.restore();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fitText(ctx, fl.name || 'Lemonade', '800 ', FIG, 6.5, 28); ctx.fillStyle = '#f4f6ff'; ctx.fillText(fl.name || 'Lemonade', c, -59);
    fitText(ctx, SS.fmtMoney(st ? st.price : 1), '900 ', FIG, 10, 28); ctx.fillStyle = SQZ; ctx.fillText(SS.fmtMoney(st ? st.price : 1), c, -47);
  }
  var WAVE_SQ = { pose: 'wave', rot: 0 }, SUIT_SQ = { rot: 0, t: 0, seed: 3 };
  function cutout(ctx, env, x) {
    var c = x + PROP_W.cutout / 2;
    ART.shadow(ctx, c + 4, 1, 40, env);
    WAVE_SQ.rot = (env.reduced ? 0 : Math.sin(env.t * 1.2) * 0.03) + (env.wind || 0) * 0.05;
    ctx.beginPath(); ctx.moveTo(c + 2, -46); ctx.lineTo(c + 16, 0); ctx.lineTo(c + 10, 0); ctx.closePath(); inked(ctx, WOOD_D, 2);
    if (!squeezy(ctx, c, -50, 58, WAVE_SQ)) { ctx.beginPath(); ctx.ellipse(c, -50, 24, 17, -0.35, 0, TAU); inked(ctx, SQZ, 3); }
    box(ctx, c - 13, -9, 26, 9, 3, WOOD);
  }

  /* Squeezy in person: a helper in the lemon suit beside the stand. Dances, waves when someone walks by (live.wave),
     and holds a sign pointing at the counter. face: -1 when standing right of the stand (turned toward it). */
  function costume(ctx, env, x, wave, face) {
    var c = x + PROP_W.costume / 2, t = env.t, red = env.reduced;
    var bob = red ? 0 : Math.abs(Math.sin(t * 4)) * 4, lean = red ? 0 : Math.sin(t * 2) * 0.08, lift = red ? 0 : Math.max(0, Math.sin(t * 4)) * 6;
    ART.shadow(ctx, c, 1, 44 - bob * 2, env);
    ctx.save(); ctx.translate(c, 0); ctx.scale(face, 1);
    limb(ctx, -7, -30, -9, -4 - lift, 8, '#2f3a6b'); limb(ctx, 7, -30, 9, -4 - (red ? 0 : Math.max(0, -Math.sin(t * 4)) * 6), 8, '#2f3a6b');
    box(ctx, -18, -9 - lift, 16, 8, 4, '#ffffff'); box(ctx, 3, -9 - (red ? 0 : Math.max(0, -Math.sin(t * 4)) * 6), 16, 8, 4, '#ffffff');
    ctx.rotate(lean); ctx.translate(0, -bob);
    // sign arm (toward the stand) and its stick, then the waving arm
    var wv = red ? 1 : wave, wa = wv * (0.5 + 0.5 * Math.sin(t * 10)), hx = -20 - 6 * wa * (red ? 0 : 1), hy = -60 - 34 * wv;
    var pump = (1 - wv) * (red ? 0 : Math.abs(Math.sin(t * 4)) * 14);
    limb(ctx, 12, -56, 24, -46, 7, SQZ); pip(ctx, 24, -46, 5, '#ffffff', 2);
    limb(ctx, 26, -40, 26, -104, 3, '#8a5a3a');
    ctx.save(); ctx.translate(26, -112); ctx.rotate(-lean * 1.5); ctx.scale(face, 1);   // the sign reads the right way round; its arrow points at the stand
    box(ctx, -22, -11, 44, 22, 4, '#ffffff');
    ctx.font = '900 8.5px ' + FIG; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ff6257'; ctx.fillText('FRESH!', -face * 4, 0.5);
    ctx.beginPath(); ctx.moveTo(face * 18, 0); ctx.lineTo(face * 12, -4); ctx.lineTo(face * 12, 4); ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
    ctx.restore();
    box(ctx, -16, -64, 32, 38, 13, SQZ);
    ctx.fillStyle = '#f2ae00'; ctx.beginPath(); ctx.ellipse(0, -34, 11, 4, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; rr(ctx, -11, -59, 4, 14, 2); ctx.fill();
    limb(ctx, -12, -56, hx, hy + pump, 7, SQZ); pip(ctx, hx, hy + pump, 5.5, '#ffffff', 2);
    ctx.scale(face, 1);                                                                 // the face is never mirrored: its light stays on the left
    SUIT_SQ.rot = red ? 0 : Math.sin(t * 4 + 1) * 0.06 * face; SUIT_SQ.t = red ? undefined : t;
    if (!squeezy(ctx, 0, -82, 66, SUIT_SQ)) { ctx.beginPath(); ctx.ellipse(0, -82, 28, 19, -0.3, 0, TAU); inked(ctx, SQZ, 3); }
    ctx.restore();
  }

  /* Props that stand on the pavement, each drawn from its own left edge at x = 0. */
  function snow(q, x, y, r) {                                // a snowflake badge
    q.strokeStyle = '#ffffff'; q.lineWidth = 1.8; q.beginPath();
    for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3; q.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); q.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    q.stroke();
  }
  function coolerArt(q, lv) {                                // picnic cooler, ice chest, mini freezer
    if (lv >= 3) {
      slab(q, 3, -60, 40, 58, 6, '#f4f6ff', 3); box(q, 6, -3, 8, 4, 1.5, '#5a5f85'); box(q, 32, -3, 8, 4, 1.5, '#5a5f85');
      q.strokeStyle = 'rgba(27,31,59,.4)'; q.lineWidth = 1.8; q.beginPath(); q.moveTo(4.5, -22); q.lineTo(41.5, -22); q.stroke();   // the freezer door over the drawer
      box(q, 8, -50, 3.6, 20, 1.8, CHROME); box(q, 8, -17, 12, 3.6, 1.8, CHROME);
      pip(q, 31, -45, 7.5, '#4cc3f0', 2); snow(q, 31, -45, 4.6); pip(q, 37, -27, 1.6, '#35c977', 1);
      return;
    }
    var h = lv >= 2 ? 40 : 33;
    q.strokeStyle = INK; q.lineWidth = 6; q.beginPath(); q.moveTo(10, -h - 8); q.quadraticCurveTo(23, -h - 22, 36, -h - 8); q.stroke();     // carry handle
    q.strokeStyle = '#ffffff'; q.lineWidth = 2.2; q.stroke();
    slab(q, 0, -h, 46, h, 6, '#4cc3f0', 3); slab(q, -3, -h - 8, 52, 12, 5, '#ffffff', 3);
    if (lv >= 2) { pip(q, 23, -h / 2 + 3, 9, ART.pal.skyDeep, 2); snow(q, 23, -h / 2 + 3, 5.4); box(q, 19, -h + 1, 8, 6, 2, CHROME); }
    else { q.fillStyle = '#ffffff'; q.fillRect(1.5, -h * 0.55, 43, 5); }
  }
  function speakerArt(q, lv) {                               // a pocket radio or a boombox, on a crate (the cones are drawn live: they thump)
    q.save(); q.translate(17, 0); crateArt(q, 32, 20); q.restore();
    if (lv >= 2) {
      q.strokeStyle = INK; q.lineWidth = 5.5; q.beginPath(); q.moveTo(6, -44); q.quadraticCurveTo(17, -55, 28, -44); q.stroke(); q.strokeStyle = CHROME; q.lineWidth = 2; q.stroke();
      slab(q, 0, -46, 34, 26, 5, '#3d4a5c', 3, 0.2, 0.4);
      box(q, 12, -42, 10, 6, 1.5, '#8fd3ff'); pip(q, 14.5, -39, 1.1, INK, 0); pip(q, 19.5, -39, 1.1, INK, 0);
    } else {
      q.strokeStyle = INK; q.lineWidth = 2.2; q.beginPath(); q.moveTo(27, -38); q.lineTo(33, -60); q.stroke(); pip(q, 33, -60, 1.8, CHROME, 1.2);
      slab(q, 3, -40, 28, 20, 5, '#ff6257', 3);
      box(q, 20, -36, 8, 5, 1.5, '#fff4b8'); pip(q, 24, -27, 2.4, '#fff4b8', 1.3);
    }
  }
  function speaker(ctx, env, x, lv, wet) {
    var e = kit(null, 'spk' + lv, -3, -64, 38, 3, speakerArt, lv), th = env.reduced ? 0 : Math.max(0, Math.sin(env.t * 12)), i, u;
    ART.shadow(ctx, x + 17, 1, 36, env);
    ctx.save(); ctx.translate(x, 0); wetTwin(ctx, e, wet); put(ctx, e);
    if (lv >= 2) { pip(ctx, 8, -30, 5 + th * 0.9, '#232744', 2); pip(ctx, 8, -30, 1.8, CHROME, 0); pip(ctx, 26, -30, 5 + th * 0.9, '#232744', 2); pip(ctx, 26, -30, 1.8, CHROME, 0); }
    else { pip(ctx, 11.5, -30, 5.5 + th * 0.8, '#fff4b8', 2); pip(ctx, 11.5, -30, 1.8, INK, 0); }
    if (!env.reduced) for (i = 0; i < 2; i++) {             // the tune drifts off
      u = (env.t * 0.45 + i * 0.5) % 1;
      ctx.globalAlpha = Math.sin(Math.PI * u); noteGlyph(ctx, 20 + i * 8 + Math.sin(u * 5 + i * 2) * 5, -52 - u * 30, 0.62); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function sandwichArt(q, right) {                           // the pavement board: wood frame, chalk panel, an arrow at the stand
    limb(q, 46, -60, 57, -1, 3, WOOD_D);
    q.beginPath(); q.moveTo(1, 0); q.lineTo(15, -63); q.lineTo(45, -63); q.lineTo(59, 0); q.closePath(); q.fillStyle = SQZ; q.fill(); sheen(q, 1, -63, 58, 63, SQZ);
    q.beginPath(); q.moveTo(1, 0); q.lineTo(15, -63); q.lineTo(45, -63); q.lineTo(59, 0); q.closePath(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
    q.beginPath(); q.moveTo(10.5, -7); q.lineTo(20, -56); q.lineTo(40, -56); q.lineTo(49.5, -7); q.closePath(); inked(q, BOARD, 2.2);
    lemonShape(q, 30, -43, 7, 5.4, -0.3); q.fillStyle = '#35c977'; q.beginPath(); q.ellipse(35.5, -48.5, 3.2, 1.7, -0.6, 0, TAU); q.fill();
    q.font = '7px ' + BAGEL; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#f4f6ff'; q.fillText('ICE COLD', 30, -29);
    var d = right ? -1 : 1;                                  // toward the counter
    q.strokeStyle = SQZ; q.lineWidth = 2.6; q.beginPath(); q.moveTo(30 - d * 9, -17); q.lineTo(30 + d * 9, -17); q.moveTo(30 + d * 4, -21.5); q.lineTo(30 + d * 9, -17); q.lineTo(30 + d * 4, -12.5); q.stroke();
    pip(q, 30, -63, 2.2, CHROME, 1.4);
  }

  /* Small things that live on the counter, each a sprite around its own foot at (0, 0). */
  function stackArt(q) {                                    // spare cups on a little riser at the back of the counter: a cup sliding by passes in front
    slab(q, -12, -7, 27, 7, 2, WOOD, 2.4);
    for (var i = 0; i < 3; i++) cup(q, -1 + i * 2.5, -7 - i * 4, 0, 0, '#ffffff', 0);
  }
  function bellArt(q) {
    slab(q, -8.5, -3.4, 17, 3.6, 1.8, CHROME, 2.2);
    q.beginPath(); q.arc(0, -3.4, 9.4, Math.PI, 0); q.closePath(); q.fillStyle = SQZ; q.fill();
    q.save(); q.clip(); q.fillStyle = ART.pal.lemonDeep; q.fillRect(3.5, -14, 8, 12); q.fillStyle = 'rgba(255,255,255,.75)'; q.beginPath(); q.ellipse(-4, -8.6, 1.8, 3, 0.5, 0, TAU); q.fill(); q.restore();
    q.beginPath(); q.arc(0, -3.4, 9.4, Math.PI, 0); q.closePath(); q.strokeStyle = INK; q.lineWidth = 2.6; q.stroke();
    pip(q, 0, -13.6, 2.3, INK, 0);
  }
  function jarArt(q, lv) {                                   // the tip jar: glass with a few coins, or (level 2) gold
    rr(q, -9, -22, 18, 22, 5);
    if (lv >= 2) { q.fillStyle = goldFill(q, -22, 0); q.fill(); q.strokeStyle = INK; q.lineWidth = 2.6; q.stroke(); star(q, 0, -10.5, 5.2, '#fff4c4'); }
    else {
      q.fillStyle = 'rgba(232,248,255,.8)'; q.fill();
      q.fillStyle = '#f2ae00'; q.strokeStyle = INK; q.lineWidth = 1.2;
      q.beginPath(); q.ellipse(-2.5, -3.4, 5, 2.1, 0, 0, TAU); q.fill(); q.stroke(); q.beginPath(); q.ellipse(2.4, -6.4, 4.6, 2, 0.2, 0, TAU); q.fill(); q.stroke();
      q.fillStyle = SQZ; q.beginPath(); q.ellipse(-1.6, -9.6, 4.4, 1.9, -0.25, 0, TAU); q.fill(); q.stroke();
      rr(q, -9, -22, 18, 22, 5); q.strokeStyle = INK; q.lineWidth = 2.6; q.stroke();
    }
    glint(q, -4.6, -18, 9, 0.75);
    slab(q, -7.5, -26, 15, 5, 2, lv >= 2 ? ART.pal.goldDeep : CHROME, 2.2); rr(q, -3.5, -24.4, 7, 1.7, 0.8); q.fillStyle = INK; q.fill();
  }
  function boardArt(q) { slab(q, -14, -3.8, 28, 3.8, 1.7, WOOD, 2.2); pip(q, 10.5, -1.9, 1, 'rgba(27,31,59,.5)', 0); }
  function lampArt(q, on) {                                   // a little lamp on its cord, foot at the top of the cord
    q.strokeStyle = INK; q.lineWidth = 1.8; q.beginPath(); q.moveTo(0, 0); q.lineTo(0, 8); q.stroke();
    pip(q, 0, 16.5, 3.6, on ? '#fff8d6' : '#f1e8c8', 1.6);
    q.beginPath(); q.moveTo(-3, 7); q.lineTo(3, 7); q.lineTo(7.5, 15.5); q.lineTo(-7.5, 15.5); q.closePath(); q.fillStyle = '#ff6257'; q.fill(); sheen(q, -7.5, 7, 15, 8.5, '#ff6257');
    q.beginPath(); q.moveTo(-3, 7); q.lineTo(3, 7); q.lineTo(7.5, 15.5); q.lineTo(-7.5, 15.5); q.closePath(); q.strokeStyle = INK; q.lineWidth = 2.2; q.stroke();
  }
  /** the stand's own light: a lamp under the shade (on a hook where there is none), warm on everything after dark */
  function lamp(ctx, env, night, hang, post) {
    var f = LAY.f, on = night > 0.3, x, y;
    if (hang.kind === 'umb') { x = UMB_X + 11; y = -193; limb(ctx, UMB_X, y, x, y, 2, CHROME); }
    else if (hang.kind) { x = -f * (hang.kind === 'awn' ? 91 : 88.2); y = hang.drip - 3; }   // from the end scallop, clear of the helper's cap
    else { x = f * 86; y = -162; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(f * 95, -78); ctx.lineTo(f * 95, -160); ctx.quadraticCurveTo(f * 95, -168, x, -164); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = post; ctx.lineWidth = 2.2; ctx.stroke(); }
    if (night > 0.05) glowAt(ctx, x, y + 17, 54, '255,206,130', 0.95 * night);
    ctx.save(); ctx.translate(x, y); put(ctx, kit(null, 'lamp' + (on ? 1 : 0), -9, -1, 9, 22, lampArt, on)); ctx.restore();
  }

  // lent to the other actors files
  AK.plaque = plaque; AK.fountain = fountain; AK.statue = statue; AK.bunting = bunting; AK.fairyLights = fairyLights; AK.balloons = balloons;
  AK.flowerBoxes = flowerBoxes; AK.showcaseArt = showcaseArt; AK.lemonTree = lemonTree; AK.menuBoard = menuBoard; AK.cutout = cutout;
  AK.costume = costume; AK.coolerArt = coolerArt; AK.speaker = speaker; AK.sandwichArt = sandwichArt; AK.stackArt = stackArt; AK.bellArt = bellArt;
  AK.jarArt = jarArt; AK.boardArt = boardArt; AK.lamp = lamp;
})();
