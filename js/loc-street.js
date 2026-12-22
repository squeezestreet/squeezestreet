/* Squeeze Street — loc-street.js: Maple Street, one of the five places behind the stand.
 * js/backdrops.js is the engine (how a place is built from strips, sprites and passes is described at its top) and
 * js/backdrops-kit.js the shared painters; both are borrowed by name from SS.Backdrops.kit just below.
 * Coordinates inside painters: x = world x, y = 0 on the back edge of the walkway, negative is up.
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W, hash = SS.hash, clamp = SS.clamp, lerp = SS.lerp;
  var PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  var floor = Math.floor, ceil = Math.ceil, round = Math.round, min = Math.min, max = Math.max;
  var CX = W.STAND_X, WALK = W.SIDEWALK_H;
  var K = SS.Backdrops.kit;
  // from the engine (js/backdrops.js)
  var FONT = K.FONT, H = K.H, mixHex = K.mixHex, LT = K.LT, INK = K.INK, lit = K.lit, glow = K.glow, put = K.put,
    putLean = K.putLean, putFlip = K.putFlip, contact = K.contact, caster = K.caster, shade = K.shade,
    swayAt = K.swayAt;
  // shared painters (js/backdrops-kit.js)
  var rect = K.rect, rr = K.rr, poly = K.poly, circ = K.circ, ell = K.ell, seg = K.seg, vgrad = K.vgrad,
    speckle = K.speckle, ridge = K.ridge, ridgeTop = K.ridgeTop, LEAF = K.LEAF, hazePal = K.hazePal, crown = K.crown,
    treeSprite = K.treeSprite, bush = K.bush, tuft = K.tuft, flowers = K.flowers, hedge = K.hedge,
    pickets = K.pickets, win = K.win, BIKE_K = K.BIKE_K, carSprite = K.carSprite, putCar = K.putCar,
    carLights = K.carLights, flock = K.flock, butterflies = K.butterflies, smoke = K.smoke, calmAt = K.calmAt,
    paintLamp = K.paintLamp, lampRow = K.lampRow;

  /* ================================================================== MAPLE STREET */
  var WALLS = ['#f7e7b4', '#cfe6d2', '#c9dff0', '#f5cdb4', '#ddd0ee', '#f3c3c8', '#f3ecdc'];
  var ROOFS = ['#6f7f93', '#b7694f', '#8b6c58', '#55838a', '#7d6180', '#5f6b7c'];
  var ACCENTS = ['#d2493f', '#2f7f8a', '#e9b93a', '#3f5a9a', '#5f9e55', '#b65a8a'];
  var LOT = 460, LOT0 = 180, LAWN = -40, HK = 1.35;
  function lot(i) {                                       // lot 1 is your own house, right behind the stand
    var sd = i * 31 + 5, home = i === 1, x = LOT0 + i * LOT + (i === 0 || home ? 0 : (H(sd, 9) - 0.5) * 36);
    var w = home ? 178 : round(152 + H(sd, 1) * 40), bay = home ? 2 : i === 0 ? 0 : floor(H(sd, 4) * 3);
    return { sd: sd, x: x, w: w, home: home, two: home ? true : i === 0 ? false : H(sd, 2) < 0.45, rt: home ? 0 : i === 0 ? 1 : floor(H(sd, 3) * 3),
      bay: bay, door: x + [-0.3 * w, 0, 0.3 * w][bay] * HK, calm: calmAt(x - 50) || calmAt(x + 50) };
  }

  function house(g, S, i) {
    var L = lot(i), sd = L.sd, w = L.w, calm = L.calm, two = L.two, hw = two ? 128 : 78, ty = -hw, x0 = -w / 2, x1 = w / 2, rt = L.rt;
    var wall = WALLS[(((i * 3 + (L.home ? 6 : 0)) % 7) + 7) % 7], roofC = ROOFS[(((i * 5 + 1) % 6) + 6) % 6], acc = ACCENTS[(((i * 2 + 3) % 6) + 6) % 6];
    var trim = calm ? mixHex('#fffaf0', wall, 0.22) : '#fffaf0', bays = [-0.3 * w, 0, 0.3 * w], dx = bays[L.bay], b, k;
    if (calm) { roofC = mixHex(roofC, '#cfd9e2', 0.22); acc = mixHex(acc, wall, 0.3); }
    var roofDk = mixHex(roofC, '#1a2030', 0.25), roofLt = mixHex(roofC, '#ffffff', 0.22), gable = mixHex(wall, '#ffffff', 0.18);
    g.save(); g.translate(L.x, LAWN); g.scale(HK, HK); S.tf = { x: L.x, y: LAWN, k: HK };

    poly(g, [x0 + 2, -1, x1, -1, x1 + 24, 8, x0 + 20, 8], 'rgba(30,70,40,.16)');                               // shadow on the lawn
    // chimney, behind the roof
    var chx = (H(sd, 5) < 0.5 ? -1 : 1) * w * 0.27, chTop = ty - (rt === 1 ? 58 : 62);
    rect(g, chx - 8, chTop, 16, 60, '#b9735a'); rect(g, chx + 3, chTop, 5, 60, 'rgba(0,0,0,.14)');
    g.fillStyle = 'rgba(255,255,255,.16)'; for (k = chTop + 5; k < chTop + 56; k += 6) g.fillRect(chx - 8, k, 16, 0.9);
    rect(g, chx - 10, chTop - 4, 20, 5, '#8f5a48');
    S.smokes.push({ x: L.x + chx * HK, y: LAWN + (chTop - 6) * HK, on: H(sd, 6) < 0.6 });

    // walls
    g.fillStyle = vgrad(g, ty, 0, wall, mixHex(wall, '#8a7f9a', 0.14)); g.fillRect(x0, ty, w, hw);
    g.fillStyle = 'rgba(60,50,80,.055)'; for (k = ty + 6; k < -6; k += 6.5) g.fillRect(x0, k, w, 0.9);          // clapboard
    rect(g, x0, -6, w, 6, mixHex(wall, '#70687a', 0.45));                                                       // foundation
    rect(g, x0, ty, 4.2, hw - 6, trim); rect(g, x1 - 4.2, ty, 4.2, hw - 6, trim);
    if (two) { rect(g, x0, -70, w, 3, trim); rect(g, x0, -67, w, 1.2, 'rgba(0,0,0,.08)'); }

    // roof
    if (rt === 1) {                                       // gable end to the street
      poly(g, [x0 - 2, ty + 1, 0, ty - 62, x1 + 2, ty + 1], gable);
      g.fillStyle = 'rgba(60,50,80,.055)'; for (k = ty - 52; k < ty; k += 6.5) { b = (ty - k) / 62 * (w / 2 + 2); g.fillRect(-(w / 2 + 2) + b, k, 2 * (w / 2 + 2 - b), 0.9); }
      g.lineJoin = 'miter'; g.strokeStyle = roofDk; g.lineWidth = 9;
      g.beginPath(); g.moveTo(x0 - 15, ty + 7); g.lineTo(0, ty - 66); g.lineTo(x1 + 15, ty + 7); g.stroke();
      g.strokeStyle = roofC; g.lineWidth = 6.5; g.beginPath(); g.moveTo(x0 - 15, ty + 4.4); g.lineTo(0, ty - 68.6); g.lineTo(x1 + 15, ty + 4.4); g.stroke();
      g.strokeStyle = roofLt; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x0 - 15, ty + 1.6); g.lineTo(0, ty - 71.4); g.lineTo(x1 + 15, ty + 1.6); g.stroke();
      circ(g, 0, ty - 24, 11.5, trim); circ(g, 0, ty - 24, 8.6, '#8fb6cc'); rect(g, -0.8, ty - 32.6, 1.6, 17.2, trim); rect(g, -8.6, ty - 24.8, 17.2, 1.6, trim);
      S.light(-7, ty - 31, 14, 14, { thr: 0.45 + H(sd, 20) * 0.3, c: '#ffd98f', k: 0.55 });
    } else {
      var ins = rt === 2 ? 30 : 5, rh = rt === 2 ? 44 : 50;
      g.fillStyle = vgrad(g, ty - rh, ty + 4, roofLt, roofC, roofC); poly(g, [x0 - 12, ty + 3, x1 + 12, ty + 3, x1 - ins, ty - rh, x0 + ins, ty - rh]); g.fill();
      g.save(); g.clip(); g.strokeStyle = 'rgba(20,20,40,.13)'; g.lineWidth = 0.9;                              // shingle courses
      for (k = ty - rh + 7; k < ty + 3; k += 7) { g.beginPath(); g.moveTo(x0 - 14, k); g.lineTo(x1 + 14, k); g.stroke(); }
      for (k = 0; k < 60; k++) { b = x0 - 12 + H(sd, k + 200) * (w + 24); var ry = ty - rh + 7 * floor(H(sd, k + 300) * (rh / 7)); g.beginPath(); g.moveTo(b, ry); g.lineTo(b, ry + 7); g.stroke(); }
      g.restore();
      rect(g, x0 + ins - 2, ty - rh - 2, w - ins * 2 + 4, 3.4, roofDk); rect(g, x0 - 13, ty + 1, w + 26, 4.4, trim);
      if (!two) for (k = -1; k <= 1; k += 2) {            // dormers
        b = k * w * 0.24;
        rect(g, b - 13, ty - 34, 26, 26, gable); poly(g, [b - 17, ty - 33, b, ty - 49, b + 17, ty - 33], roofDk); poly(g, [b - 13, ty - 34, b, ty - 46, b + 13, ty - 34], gable);
        win(g, S, b - 7, ty - 30, 14, 16, { trim: trim, nosill: true, glow: 20 });
      }
    }
    rect(g, x0, ty + 5.4, w, 6, 'rgba(50,50,90,.09)');                                                          // shade under the eaves

    // upstairs windows
    if (two) for (k = 0; k < 3; k++) win(g, S, bays[k] - 11, -114, 22, 30, { trim: trim, sh: calm ? null : mixHex(acc, '#2a3040', 0.25), curt: H(sd, k + 30) < 0.6 });

    // porch or stoop
    var porch = !calm && H(sd, 7) < 0.65, px0 = x0 + 6, px1 = x1 - 6;
    if (porch) rect(g, px0, -58, px1 - px0, 52, 'rgba(40,40,70,.10)');
    for (k = 0; k < 3; k++) if (k !== L.bay) win(g, S, bays[k] - 12, -56, 24, 32, { trim: trim, sh: calm || porch ? null : mixHex(acc, '#2a3040', 0.25), box: !calm && !porch && H(sd, k + 40) < 0.6 ? '#b98a62' : null, curt: true });
    rect(g, dx - 13, -53, 26, 47, trim);
    g.fillStyle = vgrad(g, -50, -6, mixHex(acc, '#ffffff', 0.12), acc); g.fillRect(dx - 10.5, -50.5, 21, 44.5);
    g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(dx - 7.5, -30, 6, 20); g.fillRect(dx + 1.5, -30, 6, 20);
    rr(g, dx - 7.5, -46.5, 15, 12, 2, '#a9cbdc'); rect(g, dx - 0.6, -46.5, 1.2, 12, trim);
    S.light(dx - 7.5, -46.5, 15, 12, { thr: 0.32 + H(sd, 21) * 0.2, c: '#ffe2a1', k: 0.8 });
    circ(g, dx + 7, -27, 1.4, '#f2cf62');
    rr(g, dx - 17.5, -43, 4.4, 7, 1, '#3a3f4c');          // porch lantern
    S.light(dx - 17, -42.4, 3.4, 5.6, { thr: 0.3, c: '#fff0c0', g: 30, gc: '#ffcf80' });
    if (porch) {
      g.fillStyle = vgrad(g, -70, -56, roofLt, roofC); poly(g, [px0 - 8, -56, px1 + 8, -56, px1 - 2, -70, px0 + 2, -70]); g.fill();
      rect(g, px0 - 8, -57, px1 - px0 + 16, 3.4, trim); rect(g, px0 - 8, -53.6, px1 - px0 + 16, 1.2, 'rgba(0,0,0,.12)');
      rect(g, px0 - 2, -8, px1 - px0 + 4, 8, '#d8c8ac'); rect(g, px0 - 2, -8, px1 - px0 + 4, 1.6, '#efe3cc');
      for (k = 0; k <= 4; k++) { b = lerp(px0, px1 - 4, k / 4); if (abs(b + 2 - dx) < 13) continue; rect(g, b, -54, 4, 46, trim); rect(g, b + 3, -54, 1, 46, 'rgba(0,0,0,.1)'); }
      g.fillStyle = trim;
      for (b = px0; b < px1 - 2; b += 4.6) if (abs(b - dx) > 15) g.fillRect(b, -22, 1.3, 14);
      if (dx - 15 > px0) g.fillRect(px0, -23.5, dx - 15 - px0, 2.2);
      if (px1 > dx + 15) g.fillRect(dx + 15, -23.5, px1 - dx - 15, 2.2);
    } else {
      poly(g, [dx - 20, -53, dx + 20, -53, dx + 15, -61, dx - 15, -61], roofC); rect(g, dx - 20, -54, 40, 2.4, trim);
    }
    for (k = 0; k < 3; k++) { rect(g, dx - 13 - k * 2.5, -6 + k * 2, 26 + k * 5, 2, '#e9dfcb'); rect(g, dx - 13 - k * 2.5, -4.6 + k * 2, 26 + k * 5, 0.7, 'rgba(0,0,0,.14)'); }

    // planting along the front
    var bp = calm ? LEAF.hedge : LEAF.deep;
    for (k = 0; k < 3; k++) if (k !== L.bay) {
      bush(g, bays[k] - 9, 1, 30, 20 + H(sd, k + 50) * 6, sd + k, bp); bush(g, bays[k] + 12, 2, 24, 16, sd + k + 9, bp);
      if (!calm) flowers(g, bays[k] - 20, 2, 40, sd + k * 7, ['#ff7a8a', '#ffd04f', '#ffffff', '#c58cff'], 9);
    }
    g.restore(); S.tf = null;
  }

  /** what stands in the gap between two houses: nothing much near the stand, garden things further out */
  function sideYard(g, S, i) {
    var A = lot(i), B = lot(i + 1), xa = A.x + A.w * HK / 2, xb = B.x - B.w * HK / 2, x = (xa + xb) / 2, k, calm = calmAt(x), kind = floor(H(i, 43) * 3);
    if (H(i, 41) < 0.45 && !calm) {                       // a board fence at the back of the garden
      rect(g, xa - 6, LAWN - 44, xb - xa + 12, 44, '#b79673'); g.fillStyle = 'rgba(60,40,20,.16)'; for (k = xa - 6; k < xb + 6; k += 8) g.fillRect(k, LAWN - 44, 1, 44);
      rect(g, xa - 6, LAWN - 46, xb - xa + 12, 3, '#c9aa85');
    } else hedge(g, xa - 6, xb + 6, LAWN, calm ? 34 : 44, i + 50, calm ? LEAF.hedge : LEAF.deep, true);
    if (calm) return;
    if (kind === 0) {                                     // swing set
      g.strokeStyle = '#d2493f'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath();
      g.moveTo(x - 40, LAWN + 6); g.lineTo(x - 30, LAWN - 62); g.lineTo(x - 20, LAWN + 6); g.moveTo(x + 40, LAWN + 6); g.lineTo(x + 30, LAWN - 62); g.lineTo(x + 20, LAWN + 6);
      g.moveTo(x - 32, LAWN - 62); g.lineTo(x + 32, LAWN - 62); g.stroke(); g.lineCap = 'butt';
      for (k = -1; k <= 1; k += 2) { seg(g, x + k * 13 - 5, LAWN - 61, x + k * 13 - 6, LAWN - 16, '#6b7280', 0.9); seg(g, x + k * 13 + 5, LAWN - 61, x + k * 13 + 6, LAWN - 16, '#6b7280', 0.9); rr(g, x + k * 13 - 8, LAWN - 17, 16, 3.4, 1.4, k < 0 ? '#3f5a9a' : '#e9b93a'); }
    } else if (kind === 1) {                              // garden shed
      rect(g, x - 30, LAWN - 52, 60, 54, '#9fb8a3'); g.fillStyle = 'rgba(30,50,40,.12)'; for (k = x - 30; k < x + 30; k += 6) g.fillRect(k, LAWN - 52, 0.9, 54);
      poly(g, [x - 37, LAWN - 50, x, LAWN - 74, x + 37, LAWN - 50], '#6f7f93'); poly(g, [x - 37, LAWN - 50, x, LAWN - 74, x, LAWN - 70, x - 31, LAWN - 50], 'rgba(255,255,255,.2)');
      rect(g, x - 9, LAWN - 36, 18, 38, '#6f8f7a'); circ(g, x + 5, LAWN - 16, 1.2, '#f2cf62');
      rect(g, x + 14, LAWN - 38, 11, 11, '#bcd6e4'); S.light(x + 14, LAWN - 38, 11, 11, { thr: 0.5, k: 0.7 });
    } else {                                              // washing line
      rect(g, x - 44, LAWN - 60, 3, 62, '#8a6a4c'); rect(g, x + 41, LAWN - 60, 3, 62, '#8a6a4c');
      g.strokeStyle = '#eef0f2'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - 42, LAWN - 58); g.quadraticCurveTo(x, LAWN - 52, x + 42, LAWN - 58); g.stroke();
      var cols = ['#ffffff', '#ff9ac1', '#8fd3ff', '#ffe27a', '#b7e3a0'];
      for (k = 0; k < 5; k++) { var lx = x - 34 + k * 15, ly = LAWN - 56 + (1 - abs(k - 2) / 2.4) * 2.6; rect(g, lx, ly, 10, 14 + (k % 2) * 6, cols[k]); rect(g, lx, ly, 10, 2, 'rgba(0,0,0,.08)'); }
    }
  }

  function lawnAndPaths(g, a, b) {
    var i, x, L;
    g.fillStyle = vgrad(g, LAWN - 2, 0, '#a2d96d', '#8ccb5e', '#7dbb54'); g.fillRect(a, LAWN - 2, b - a, 2 - LAWN);
    g.fillStyle = 'rgba(255,255,255,.08)';                // mowing stripes
    for (x = floor(a / 52) * 52; x < b; x += 52) { g.beginPath(); g.moveTo(x, LAWN - 2); g.lineTo(x + 24, LAWN - 2); g.lineTo(x + 38, 0); g.lineTo(x + 6, 0); g.fill(); }
    for (i = floor((a - LOT0) / LOT) - 1; LOT0 + i * LOT < b + LOT; i++) {      // front paths
      L = lot(i);
      poly(g, [L.door - 14, LAWN + 9, L.door + 14, LAWN + 9, L.door + 19, 0, L.door - 19, 0], '#eadfc9');
      g.fillStyle = 'rgba(120,100,70,.2)'; for (x = LAWN + 16; x < 0; x += 8) g.fillRect(L.door - 18, x, 36, 0.8);
    }
    speckle(g, a, b, LAWN + 1, -1, 16, 3, 'rgba(255,255,255,.2)', 71, 1.4);
    speckle(g, a, b, LAWN + 1, -1, 22, 2, 'rgba(40,90,40,.25)', 73, 1.6);
  }

  function paveStreet(g, a, b, S) {
    var i, x, k, home = lot(1), hx0 = 196, hx1 = 768, gx = home.door;
    // back edge: a clipped hedge behind the stand and the line, picket fence everywhere else
    if (a < hx0) pickets(g, a, min(b, hx0 - 4), 0, 30);
    if (b > hx1) pickets(g, max(a, hx1 + 4), b, 0, 30);
    if (b > hx0 && a < hx1) {
      hedge(g, hx0, gx - 15, 0, 27, 3, LEAF.hedge, true); hedge(g, gx + 15, hx1, 0, 27, 4, LEAF.hedge, true);
      rect(g, gx - 17, -29, 4, 29, '#fffdf7'); rect(g, gx + 13, -29, 4, 29, '#fffdf7');                         // the gate at your own path
      for (x = gx - 11; x < gx + 11; x += 5.6) rect(g, x, -23, 3.2, 23, '#fffdf7');
      rect(g, gx - 13, -18, 26, 2, '#e9e2d2'); rect(g, gx - 13, -8, 26, 2, '#e9e2d2');
    }
    for (i = floor((a - LOT0) / LOT) - 1; LOT0 + i * LOT < b + LOT; i++) {      // mailboxes and flowers by the fence
      x = lot(i).door + 34;
      if (calmAt(x) && i !== 1) continue;
      rect(g, x - 1.8, -31, 3.6, 31, '#8a6a4c'); rr(g, x - 10, -42, 20, 12, 5, ACCENTS[((i % 6) + 6) % 6]); rect(g, x - 10, -34, 20, 4, 'rgba(0,0,0,.12)');
      rect(g, x + 8, -47, 1.4, 9, '#d9d9d9'); rect(g, x + 8, -47, 6, 4, '#e2483e');
      if (i === 1) continue;
      flowers(g, x - 110, 0, 60, i + 300, ['#ff7a8a', '#ffd04f', '#ffffff'], 12); flowers(g, x + 12, 0, 70, i + 320, ['#c58cff', '#ffffff', '#ff9ac1'], 13);
      tuft(g, x - 6, 0, 5, '#5f9e4a'); tuft(g, x + 7, 0, 4, '#6fae52');
    }

    // sidewalk
    g.fillStyle = vgrad(g, 0, WALK, '#c9c2b5', '#dad4c8', '#e2ddd2', '#e6e1d7'); g.fillRect(a, 0, b - a, WALK);
    g.fillStyle = vgrad(g, 0, 10, 'rgba(60,70,60,.3)', 'rgba(60,70,60,0)'); g.fillRect(a, 0, b - a, 10);
    speckle(g, a, b, 2, WALK - 2, 12, 3, 'rgba(120,112,98,.22)', 5, 1.2);
    speckle(g, a, b, 2, WALK - 2, 15, 2, 'rgba(255,255,255,.35)', 9, 1.1);
    for (i = floor(a / 74); i * 74 < b; i++) {
      x = i * 74; rect(g, x, 0, 1.3, WALK, 'rgba(110,102,90,.42)'); rect(g, x + 1.3, 0, 1, WALK, 'rgba(255,255,255,.4)');
      if (H(i, 81) < 0.3 && !calmAt(x)) tuft(g, x + 0.6, 6 + H(i, 82) * 70, 3.2, '#79ad55');
      if (H(i, 83) < 0.22) { g.strokeStyle = 'rgba(110,102,90,.4)'; g.lineWidth = 0.8; g.beginPath(); k = x + 20 + H(i, 84) * 30; g.moveTo(k, 90); g.lineTo(k + 6, 72); g.lineTo(k + 2, 58); g.lineTo(k + 9, 44); g.stroke(); }
    }
    hopscotch(g, 796, 22);
    for (i = floor(a / 900) - 1; i * 900 < b; i++) {      // chalk doodles further along
      x = i * 900 + 60; if (calmAt(x) || calmAt(x + 50)) continue;
      g.globalAlpha = 0.8; g.strokeStyle = '#fff2a8'; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.ellipse(x + 20, 50, 9, 4.6, 0, 0, TAU); g.stroke();
      for (k = 0; k < 8; k++) { g.beginPath(); g.moveTo(x + 20 + cos(k * PI / 4) * 12, 50 + sin(k * PI / 4) * 6.2); g.lineTo(x + 20 + cos(k * PI / 4) * 17, 50 + sin(k * PI / 4) * 8.8); g.stroke(); }
      g.strokeStyle = '#ffb3d1'; g.beginPath(); g.moveTo(x + 52, 56); g.bezierCurveTo(x + 44, 46, x + 56, 42, x + 58, 50); g.bezierCurveTo(x + 60, 42, x + 72, 46, x + 64, 56); g.lineTo(x + 58, 62); g.closePath(); g.stroke();
      g.globalAlpha = 1; g.lineCap = 'butt';
    }
    // curb
    rect(g, a, WALK, b - a, 4.5, '#f1ede4'); g.fillStyle = vgrad(g, WALK + 4.5, WALK + 13, '#bdb6a8', '#9d968a'); g.fillRect(a, WALK + 4.5, b - a, 8.5);
    for (i = floor(a / 148); i * 148 < b; i++) rect(g, i * 148, WALK, 1, 13, 'rgba(90,84,74,.35)');
    // asphalt
    g.fillStyle = vgrad(g, WALK + 13, 300, '#626a77', '#565d6a', '#4b525e'); g.fillRect(a, WALK + 13, b - a, 300 - WALK - 13);
    g.fillStyle = vgrad(g, WALK + 13, WALK + 21, 'rgba(20,24,34,.4)', 'rgba(20,24,34,0)'); g.fillRect(a, WALK + 13, b - a, 8);
    speckle(g, a, b, WALK + 15, 298, 10, 5, 'rgba(255,255,255,.09)', 21, 1.3);
    speckle(g, a, b, WALK + 15, 298, 13, 4, 'rgba(15,18,26,.16)', 25, 1.6);
    for (i = floor(a / 84); i * 84 < b; i++) { rr(g, i * 84 + 8, 204, 44, 5, 1.5, '#ecd06a'); rect(g, i * 84 + 8, 207.6, 44, 1.4, 'rgba(0,0,0,.1)'); }
    for (i = floor(a / 620) - 1; i * 620 < b; i++) {
      x = i * 620 + 330; ell(g, x, 150, 24, 7.5, '#444b56'); ell(g, x, 149.3, 21, 6.2, '#59606c'); g.strokeStyle = 'rgba(20,24,32,.4)'; g.lineWidth = 0.8;
      for (k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x - 18, 149.3 + k * 2); g.lineTo(x + 18, 149.3 + k * 2); g.stroke(); }
      x = i * 620 + 70; rr(g, x, WALK + 6, 30, 5.5, 1.5, '#2c3038');                                            // storm drain in the curb
      g.fillStyle = 'rgba(150,100,40,.55)'; for (k = 0; k < 5; k++) ell(g, x + 36 + k * 5 + H(i, k) * 8, WALK + 16 + H(i, k + 5) * 4, 2.4, 1.1);
    }
  }
  function hopscotch(g, x, y) {
    var cols = ['#ffc9df', '#bfe4ff', '#fff0a6', '#c9f2bf'], lay = [[0, 0], [1, 0], [2, 0], [3, -0.5], [3, 0.5], [4, 0], [5, -0.5], [5, 0.5]], s = 19, i, px, py;
    g.save(); g.transform(1, 0, -0.25, 0.5, x, y + 22);   // laid flat on the pavement
    g.lineWidth = 2; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 12px ' + FONT;
    for (i = 0; i < lay.length; i++) {
      px = lay[i][0] * s; py = lay[i][1] * s;
      g.globalAlpha = 0.62; g.fillStyle = cols[i % 4]; g.fillRect(px, py, s, s);
      g.globalAlpha = 0.95; g.strokeStyle = '#ffffff'; g.strokeRect(px, py, s, s);
      g.fillStyle = '#ffffff'; g.fillText(String(i + 1), px + s / 2, py + s / 2 + 0.5);
    }
    g.globalAlpha = 0.9; g.strokeStyle = '#fff'; g.beginPath(); g.arc(6 * s, s / 2, s * 0.75, -PI / 2, PI / 2); g.stroke();
    g.restore(); g.globalAlpha = 1;
  }

  function street(S) {
    S.frontCol = '#4b525e'; S.puddles = [[16, 80, 170], [122, 190, 230]]; S.gutter = WALK + 14;
    S.smokes = [];
    var trees = [treeSprite(S, 11, 290, LEAF.fresh, false), treeSprite(S, 23, 300, LEAF.deep, true), treeSprite(S, 37, 270, LEAF.lime, false)];
    var backTrees = [treeSprite(S, 51, 330, hazePal(LEAF.deep, '#9fc7c9', 0.2), true, { res: 0.7 }), treeSprite(S, 67, 300, hazePal(LEAF.fresh, '#9fc7c9', 0.24), false, { res: 0.7 })];
    var lamp = S.sprite(40, 162, 8, 160, function (g) { paintLamp(g, 'street'); }, { ink: 2 });
    var cars = [carSprite(S, '#e2574c', 'car'), carSprite(S, '#4d9bb5', 'car'), carSprite(S, '#f1e6c8', 'van')];
    var bike = S.sprite(112 * BIKE_K, 128 * BIKE_K, 56 * BIKE_K, 124 * BIKE_K, function (g) { g.scale(BIKE_K, BIKE_K); paintCyclist(g); });
    var wagon = S.sprite(64, 44, 32, 42, paintWagon, { ink: 2.5 });

    S.strip({ name: 'hills', p: 0.22, top: 260, bot: 12, res: 0.5, rk: 0.3, paint: function (g, a, b) {
      ridge(g, a, b, -160, 84, 980, 11, vgrad(g, -246, -60, '#a8c8de', '#c9deea'), 12);
      ridge(g, a, b, -122, 70, 640, 12, vgrad(g, -194, -30, '#93c3a8', '#bfdcc4'), 12);
      var x, y, i;
      for (x = floor(a / 26) * 26; x < b; x += 26) {      // far woods along the second ridge
        i = x / 26; if (H(i, 3) < 0.45) continue;
        y = ridgeTop(x, -122, 70, 640, 12); circ(g, x, y - 3, 6 + H(i, 4) * 5, '#7fb596'); circ(g, x + 7, y - 1, 5 + H(i, 5) * 3, '#8bbf9f');
      }
      ridge(g, a, b, -74, 58, 430, 13, vgrad(g, -134, 0, '#84bf7c', '#a9d595'), 12);
      for (x = floor(a / 19) * 19; x < b; x += 19) {
        i = x / 19; y = ridgeTop(x, -74, 58, 430, 13);
        if (H(i, 6) < 0.5) { circ(g, x, y - 4, 6 + H(i, 7) * 6, '#62a56c'); circ(g, x - 2, y - 6, 4 + H(i, 7) * 4, '#78b87a'); }
        else if (H(i, 8) < 0.16) { rect(g, x - 5, y - 7, 11, 8, '#f6efe2'); poly(g, [x - 7, y - 7, x + 0.5, y - 13, x + 8, y - 7], '#c0705a'); }
      }
      g.fillStyle = vgrad(g, -50, 12, 'rgba(225,238,236,0)', 'rgba(225,238,236,.55)'); g.fillRect(a, -50, b - a, 62);   // valley haze
    } });
    S.fn(0.22, function (ctx, va, vb, env) { flock(ctx, va, vb, env, 7, -360, -250, 5, lit('#55647a')); });

    S.strip({ name: 'far houses', p: 0.6, top: 170, bot: 8, res: 0.75, rk: 0.6, glint: true, paint: function (g, a, b, S) {
      var i, x, w, h, c, k;
      rect(g, a, -30, b - a, 38, '#93c97c');
      for (i = floor(a / 64) - 1; i * 64 < b + 64; i++) {  // back gardens' trees
        x = i * 64 + H(i, 1) * 30; crown(g, x, -52 - H(i, 2) * 26, 28 + H(i, 3) * 14, 26 + H(i, 4) * 12, i + 900, hazePal(i % 3 ? LEAF.deep : LEAF.fresh, '#bcd8d2', 0.38));
      }
      for (i = floor(a / 190) - 1; i * 190 < b + 190; i++) {
        x = i * 190 + H(i, 5) * 50; w = 76 + H(i, 6) * 30; h = 48 + H(i, 7) * 24; c = mixHex(WALLS[((i * 2 + 1) % 7 + 7) % 7], '#c6dade', 0.35);
        rect(g, x, -26 - h, w, h, c); rect(g, x, -26 - h, w, h * 0.12, 'rgba(0,0,0,.05)');
        poly(g, [x - 6, -26 - h, x + w + 6, -26 - h, x + w - 12, -52 - h, x + 12, -52 - h], mixHex(ROOFS[((i * 3) % 6 + 6) % 6], '#c6dade', 0.4));
        for (k = 0; k < 3; k++) { rect(g, x + 10 + k * (w - 30) / 2, -26 - h * 0.72, 10, 13, '#9fbfcf'); S.light(x + 10 + k * (w - 30) / 2, -26 - h * 0.72, 10, 13, { k: 0.75 }); }
      }
      hedge(g, a, b, 8, 40, 77, hazePal(LEAF.hedge, '#bcd8d2', 0.3), true);
    } });

    S.fn(0.92, function (ctx, va, vb, env) {              // big trees behind the houses
      for (var i = floor(va / 190) - 2, x; i * 190 < vb + 380; i++) {
        if (H(i, 33) < 0.34) continue;
        x = i * 190 + 75 + (H(i, 31) - 0.5) * 60;
        putLean(ctx, backTrees[((i % 2) + 2) % 2], x, LAWN - 8, 0.9 + H(i, 32) * 0.22, swayAt(x, env) * 6);
      }
    });

    S.strip({ name: 'houses', p: 1, top: 322, bot: 2, glint: true, paint: function (g, a, b, S) {
      var i;
      S.smokes.length = 0;
      for (i = floor((a - LOT0) / LOT) - 1; LOT0 + i * LOT < b + LOT; i++) sideYard(g, S, i);
      lawnAndPaths(g, a, b);
      for (i = floor((a - LOT0) / LOT) - 1; LOT0 + i * LOT < b + LOT; i++) house(g, S, i);
    } });

    S.fn(1, function (ctx, va, vb, env) {                 // chimney smoke, a sprinkler, trees in the front gardens
      var i, x, s, sm, k, u, ang, on, t = env.reduced ? 1 : env.t;
      for (i = 0; i < S.smokes.length; i++) { sm = S.smokes[i]; if (sm.on && sm.x > va - 60 && sm.x < vb + 60) smoke(ctx, sm.x, sm.y, env, i, 1.2); }
      for (i = floor((va - LOT0) / LOT) - 1; LOT0 + i * LOT < vb + LOT; i++) {
        x = LOT0 + i * LOT + LOT / 2 + (H(i, 51) - 0.5) * 50;
        if (calmAt(x)) continue;
        if (i % 2 === 0) {                                 // a sprinkler on the lawn; it rests in the rain and at night
          s = x - 96; ang = sin(t * 1.3 + i) * 0.8; on = clamp((0.14 - LT.wet) * 12, 0, 1) * clamp((0.3 - LT.night) * 6, 0, 1);
          rect(ctx, s - 1.2, -22, 2.4, 6, lit('#7d8791'));
          ctx.fillStyle = '#ffffff';
          if (on > 0.01) for (k = 1; k <= 14; k++) { u = k / 14; ctx.globalAlpha = 0.8 * (1 - u * 0.6) * on; ctx.fillRect(s + sin(ang) * u * 40 + sin(k * 9 + t * 7) * 0.8, -22 - cos(ang) * u * 36 + u * u * 34, 1.5, 1.5); }
          ctx.globalAlpha = 1;
        }
        shade(ctx, x + 14, -9, 70, 7, 250, 'rgba(30,70,40,.2)'); caster(S, x, -11, 205, 96);
        putLean(ctx, trees[((i % 3) + 3) % 3], x, -11, 0.95 + H(i, 52) * 0.15, swayAt(x, env) * 7);
      }
      butterflies(ctx, va, vb, env, 5, -34, 40, 931);
    });

    S.strip({ name: 'pavement', p: 1, top: 52, bot: 300, ground: true, rk: 0.25, paint: paveStreet });

    lampRow(S, lamp, 150, 600);

    S.fn(1, function (ctx, va, vb, env) {                 // the neighbours' cat on a fence post, well away from the queue
      var t = env.reduced ? 0.6 : env.t, j, x, y = -36, sw, bl, fur = lit('#e8943a'), dk = lit('#b8641e');
      var here = clamp((0.3 - LT.wet) * 7, 0, 1);         // it does not sit out in the rain
      if (here <= 0.01) return;
      ctx.globalAlpha = here;
      for (j = floor(va / 1764) - 1; j * 1764 < vb + 60; j++) {
        x = j * 1764 + 945; if (x < va - 30 || x > vb + 30) continue;
        sw = sin(t * 1.4 + j) * 0.5 + sin(t * 0.6) * 0.3; bl = (t + j * 1.3) % 4.2 < 0.14;
        ctx.strokeStyle = fur; ctx.lineWidth = 3; ctx.lineCap = 'round';                                        // the tail hangs down and flicks
        ctx.beginPath(); ctx.moveTo(x - 6, y - 3); ctx.quadraticCurveTo(x - 12, y + 4, x - 10 + sw * 3, y + 12); ctx.quadraticCurveTo(x - 9 + sw * 6, y + 17, x - 5 + sw * 8, y + 18); ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(x, y - 8, 8, 9.4, 0, 0, TAU); ctx.fill();               // sitting body
        ctx.fillStyle = lit('#fff3e0'); ctx.beginPath(); ctx.ellipse(x + 2.4, y - 5, 3.6, 5.4, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = dk; ctx.fillRect(x - 6.4, y - 12, 3.4, 1.3); ctx.fillRect(x - 7, y - 8.6, 3.6, 1.3); ctx.fillRect(x - 6.4, y - 5.2, 3.2, 1.3);
        ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(x + 2.6, y - 19.4, 6.2, 0, TAU);                            // head and ears
        ctx.moveTo(x - 2.8, y - 21.6); ctx.lineTo(x - 2, y - 29); ctx.lineTo(x + 2, y - 24.4); ctx.moveTo(x + 3.6, y - 24.6); ctx.lineTo(x + 7.6, y - 29); ctx.lineTo(x + 8.4, y - 21.4); ctx.fill();
        ctx.fillStyle = bl ? dk : LT.night > 0.5 ? '#c8ff7a' : INK; ctx.fillRect(x + 0.2, y - 20.4 + (bl ? 0.5 : 0), 1.6, bl ? 0.7 : 1.9); ctx.fillRect(x + 4.6, y - 20.4 + (bl ? 0.5 : 0), 1.6, bl ? 0.7 : 1.9);
        ctx.fillStyle = lit('#ff9aa8'); ctx.fillRect(x + 2.6, y - 17.6, 1.3, 1);
      }
      ctx.globalAlpha = 1;
    });

    S.fn(1, function (ctx, va, vb, env) {                 // FRONT: parked car, a toy wagon, traffic now and then
      var i, x, t = env.t, na = clamp((LT.night - 0.3) * 5, 0, 1), k, T, u, truck = SS.state && SS.state.truck;
      for (i = floor(va / 1150) - 1; i * 1150 < vb + 200; i++) {
        x = i * 1150 + 900; if (x > va - 150 && x < vb + 150 && !(truck && i === 0)) putCar(ctx, cars[((i % 3) + 3) % 3], x, 168, 1, env);   // the food truck parks in that spot
        x = i * 1150 + 96; if (x > va - 40 && x < vb + 40) { contact(ctx, x, 139, 54, env); put(ctx, wagon, x, 138, 1); }
      }
      if (env.reduced) return;
      T = 17; k = floor(t / T); u = (t - k * T) / 5.2;    // a cyclist every so often
      if (u < 1) { x = lerp(va - 80, vb + 80, k % 2 ? 1 - u : u); if (k % 2) putFlip(ctx, bike, x, 134 + sin(t * 9) * 0.6, 1); else put(ctx, bike, x, 134 + sin(t * 9) * 0.6, 1); }   // wheels just above the day bar (140)
      T = 23; k = floor((t + 9) / T); u = ((t + 9) - k * T) / 3.4;   // and a car
      if (u < 1) { x = lerp(va - 190, vb + 190, u); putCar(ctx, cars[(k + 1) % 3], x, 236, 1, env); carLights(ctx, x, 236, 1, na * clamp(min(u, 1 - u) * 14, 0, 1)); }
    }, true);
  }

  function paintCyclist(g) {                              // wheels on y=0, heading right; drawn like the people (actors.js)
    var INK = '#1b1f3b', SKIN = '#e3ab7f', SHIRT = '#4cc3f0', PANTS = '#2f3a6b', FRAME = '#e2574c', i, k;
    function lim(x1, y1, x2, y2, w, col) {                // ink underlay, then colour, like actors.js limb()
      g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
      g.strokeStyle = INK; g.lineWidth = w + 5; g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke();
    }
    ell(g, 0, 1, 50, 4, 'rgba(10,14,26,.25)');
    for (i = -1; i <= 1; i += 2) {                        // wheels: 0.68 m across
      g.beginPath(); g.arc(i * 34, -21, 19, 0, TAU); g.strokeStyle = INK; g.lineWidth = 7; g.stroke();
      g.strokeStyle = '#3d4257'; g.lineWidth = 3.5; g.stroke();
      g.strokeStyle = 'rgba(200,205,212,.9)'; g.lineWidth = 1;
      for (k = 0; k < 8; k++) { g.beginPath(); g.moveTo(i * 34, -21); g.lineTo(i * 34 + cos(k * PI / 4) * 16, -21 + sin(k * PI / 4) * 16); g.stroke(); }
      circ(g, i * 34, -21, 3.2, INK);
    }
    lim(-34, -21, -6, -21, 3.5, FRAME); lim(-6, -21, -14, -54, 3.5, FRAME); lim(-14, -54, -34, -21, 3.5, FRAME);   // frame
    lim(-14, -54, 20, -57, 3.5, FRAME); lim(-6, -21, 20, -57, 3.5, FRAME); lim(20, -57, 34, -21, 3.5, FRAME);
    lim(20, -57, 18, -68, 3, '#8c939c'); lim(13, -68, 26, -67, 3, '#8c939c');
    lim(-6, -21, 4, -15, 2.5, '#8c939c'); lim(-6, -21, -16, -27, 2.5, '#8c939c');                                // cranks
    lim(-14, -58, 4, -42, 9, mixHex(PANTS, INK, 0.25)); lim(4, -42, -16, -27, 9, mixHex(PANTS, INK, 0.25));        // far leg
    rr(g, -24, -61, 18, 6, 3, INK); rr(g, -23, -60, 16, 4, 2, '#3d4257');                                         // saddle
    lim(-14, -58, 10, -48, 9, PANTS); lim(10, -48, 4, -15, 9, PANTS);                                             // near leg
    rr(g, -2, -18, 13, 7, 3, INK); rr(g, -1, -17, 11, 5, 2, '#ffffff');                                            // shoe
    g.save(); g.translate(-8, -74); g.rotate(0.45);        // torso, leaning into the ride
    rr(g, -15, -19, 30, 40, 9, INK); rr(g, -12.5, -16.5, 25, 35, 7, SHIRT); g.restore();
    lim(0, -88, 22, -68, 7, SHIRT);                       // arm to the bars
    circ(g, 22, -68, 4.5, INK); circ(g, 22, -68, 3, SKIN);
    circ(g, 8, -103, 17.5, INK); circ(g, 8, -103, 15, SKIN);                                                       // head
    g.fillStyle = INK; g.beginPath(); g.arc(8, -105, 18.5, PI * 1.02, PI * 1.98); g.closePath(); g.fill();         // helmet
    g.fillStyle = '#ff9f43'; g.beginPath(); g.arc(8, -105, 16, PI * 1.05, PI * 1.95); g.closePath(); g.fill();
    rr(g, 18, -108, 10, 3.5, 1.7, INK);                   // visor
    circ(g, 16, -101, 2.2, INK); circ(g, 4, -101, 2.2, INK);
    g.strokeStyle = INK; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.arc(11, -96, 4.5, 0.15 * PI, 0.85 * PI); g.stroke();
    g.lineCap = 'butt';
  }
  function paintWagon(g) {
    rr(g, -24, -24, 48, 14, 3, '#d8453c'); rect(g, -24, -24, 48, 3, '#ef6a5e'); rect(g, -22, -14, 44, 2, 'rgba(0,0,0,.15)');
    g.strokeStyle = '#2b2f38'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(24, -14); g.lineTo(31, -30); g.lineTo(27, -32); g.stroke(); g.lineCap = 'butt';
    circ(g, -15, -6, 6.5, '#262a31'); circ(g, -15, -6, 3, '#f1ede4'); circ(g, 15, -6, 6.5, '#262a31'); circ(g, 15, -6, 3, '#f1ede4');
    circ(g, -8, -29, 7, '#ffb23e'); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 0.8; g.beginPath(); g.arc(-8, -29, 7, -1.2, 1.2); g.moveTo(-15, -29); g.lineTo(-1, -29); g.stroke();
  }

  SS.Backdrops.register('street', street);
})();
