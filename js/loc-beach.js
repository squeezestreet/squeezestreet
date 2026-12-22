/* Squeeze Street — loc-beach.js: Driftwood Beach, one of the five places behind the stand.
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
  var H = K.H, LT = K.LT, lit = K.lit, glow = K.glow, put = K.put, putLean = K.putLean, caster = K.caster,
    shade = K.shade, swayAt = K.swayAt;
  // shared painters (js/backdrops-kit.js)
  var rect = K.rect, rr = K.rr, poly = K.poly, circ = K.circ, ell = K.ell, seg = K.seg, vgrad = K.vgrad,
    speckle = K.speckle, ridgeY = K.ridgeY, LEAF = K.LEAF, tuft = K.tuft, calmAt = K.calmAt, paintLamp = K.paintLamp,
    lampRow = K.lampRow, flag = K.flag;

  /* ================================================================== DRIFTWOOD BEACH */
  var HORIZON = -172, SHORE = -54;
  var WOOD = ['#c9a878', '#c19f6f', '#d2b384', '#bb9868', '#cdae7e'];
  var TOWELS = [['#ff6f7d', '#ffffff'], ['#4fb7d8', '#fff3b0'], ['#ffd24a', '#ff8f4a'], ['#8cd16a', '#ffffff']];
  function shoreY(x) { return SHORE + 5 * ridgeY(x, 71, 420); }
  /** where the lifeguard tower, the sandcastle and the surfboard rail stand: no palm grows through them */
  function beachBusy(x) { var m = ((x % 1150) + 1150) % 1150; return (m > 26 && m < 150) || (m > 756 && m < 980); }

  /** where sky.js puts the sun and the moon across the screen (0..1), so glitter can lie under them */
  function sunFrac() { var d = LT.d, ang = d <= 1 ? PI * d : PI * (1 + (d - 1) / 0.6); return lerp(0.1, 0.9, 0.5 - 0.5 * cos(ang)); }
  function moonFrac() { var d = LT.d, ang = d >= 1 ? PI * (d - 1) / 0.6 : 0; return lerp(0.14, 0.86, 0.5 - 0.5 * cos(ang)); }

  function paintPalm(g, seed, ht) {                       // base at 0,0
    var lean = (H(seed, 1) - 0.5) * ht * 0.34, tx = lean, ty = -ht * 0.8, i, k, u, px, py, a, len, ex, ey, cx2, cy2, w;
    for (k = 0; k <= 22; k++) {                           // ringed trunk, tapering
      u = k / 22; px = 2 * (1 - u) * u * lean * 0.15 + u * u * tx; py = 2 * (1 - u) * u * (-ht * 0.42) + u * u * ty; w = lerp(8.5, 4.6, u);
      g.fillStyle = k % 2 ? '#b08a5c' : '#a27d51'; g.beginPath(); g.ellipse(px, py, w, ht * 0.03, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,240,200,.16)'; g.beginPath(); g.ellipse(px - w * 0.4, py, w * 0.3, ht * 0.022, 0, 0, TAU); g.fill();
    }
    rr(g, -11, -5, 22, 7, 3, '#a27d51');
    for (i = 0; i < 11; i++) {                            // fronds, back ones first
      a = -PI * (i % 2 ? 0.06 + (i >> 1) * 0.2 : 0.94 - (i >> 1) * 0.2) + (H(seed, i + 9) - 0.5) * 0.2; len = ht * (0.3 + H(seed, i + 20) * 0.1);
      ex = tx + cos(a) * len; ey = ty + sin(a) * len * 0.6 + len * 0.5; cx2 = tx + cos(a) * len * 0.62; cy2 = ty + sin(a) * len * 0.95 - len * 0.16;
      g.fillStyle = [LEAF.deep[0], LEAF.deep[1], LEAF.fresh[1], LEAF.fresh[2]][min(3, floor(i / 3))];
      g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(cx2, cy2, ex, ey); g.quadraticCurveTo(cx2 - cos(a) * len * 0.1, cy2 + len * 0.34, tx, ty + 5); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(20,70,40,.3)'; g.lineWidth = 0.8;                                                   // leaflets
      for (k = 2; k < 12; k++) { u = k / 12; px = (1 - u) * (1 - u) * tx + 2 * (1 - u) * u * cx2 + u * u * ex; py = (1 - u) * (1 - u) * ty + 2 * (1 - u) * u * cy2 + u * u * ey; g.beginPath(); g.moveTo(px, py); g.lineTo(px - cos(a) * 3, py + len * 0.2 * sin(PI * u)); g.stroke(); }
      g.strokeStyle = 'rgba(220,245,160,.5)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(cx2, cy2, ex, ey); g.stroke();
    }
    circ(g, tx - 5, ty + 5, 4.6, '#7a5a3a'); circ(g, tx + 4, ty + 6, 4.4, '#6b4e32'); circ(g, tx, ty + 2, 4, '#86653f');
  }
  function palmSprite(S, seed, ht) { var w = ht * 0.95, h = ht * 1.0; return S.sprite(w, h, w / 2, h - 2, function (g) { paintPalm(g, seed, ht); }); }

  function paintUmbrella(g, x, y, c1, c2) {               // canopy centre at x,y; pole foot about 70 below
    var k, a0, a1;
    ell(g, x + 26, y + 74, 54, 9, 'rgba(120,90,40,.2)');
    rect(g, x - 1.5, y, 3, 72, '#f4f1ea'); rect(g, x + 0.6, y, 0.9, 72, 'rgba(0,0,0,.15)');
    for (k = 0; k < 8; k++) {
      a0 = PI + k * PI / 8; a1 = a0 + PI / 8;
      g.fillStyle = k % 2 ? c2 : c1; g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x + cos(a0) * 64, y + sin(a0) * 4 + 4); g.quadraticCurveTo(x + cos((a0 + a1) / 2) * 64, y + 10 + sin(a0) * 4, x + cos(a1) * 64, y + sin(a1) * 4 + 4); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(x, y - 30); g.quadraticCurveTo(x - 46, y - 24, x - 64, y + 4); g.lineTo(x - 40, y + 5); g.quadraticCurveTo(x - 30, y - 16, x, y - 30); g.fill();
    circ(g, x, y - 31, 2.4, '#f4f1ea');
  }
  function paintTowel(g, x, y, c) {
    var k;
    g.save(); poly(g, [x, y, x + 62, y, x + 74, y + 26, x - 10, y + 26]); g.fillStyle = c[0]; g.fill(); g.clip();
    g.fillStyle = c[1]; for (k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x + 6 + k * 12, y); g.lineTo(x + 11 + k * 12, y); g.lineTo(x + 3 + k * 14.4, y + 26); g.lineTo(x - 3 + k * 14.4, y + 26); g.fill(); }
    g.restore();
  }

  function paintTower(g) {                                // the lifeguard tower, feet at y = -4 either side of x = 0
    var x = 0, k;
    g.strokeStyle = '#b08a5c'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 24, -4); g.lineTo(x - 18, -64); g.moveTo(x + 24, -4); g.lineTo(x + 18, -64); g.moveTo(x - 22, -22); g.lineTo(x + 20, -46); g.moveTo(x + 22, -22); g.lineTo(x - 20, -46); g.stroke();
    g.lineWidth = 2.2; g.beginPath(); g.moveTo(x + 26, -64); g.lineTo(x + 58, -6); g.moveTo(x + 34, -64); g.lineTo(x + 66, -6); g.stroke(); g.lineCap = 'butt';
    for (k = 1; k < 6; k++) seg(g, x + 26 + k * 5.4, -64 + k * 9.6, x + 34 + k * 5.4, -64 + k * 9.6, '#b08a5c', 1.6);
    rect(g, x - 30, -68, 64, 5, '#c9a878'); rect(g, x - 30, -68, 64, 1.4, '#e1c79a');
    rect(g, x - 24, -106, 48, 38, '#fbf7ee'); rect(g, x - 24, -92, 48, 9, '#e2574c'); rect(g, x + 14, -106, 10, 38, 'rgba(0,0,0,.07)');
    g.fillStyle = 'rgba(120,100,80,.12)'; for (k = -103; k < -70; k += 5.5) g.fillRect(x - 24, k, 48, 0.8);                  // boards
    rect(g, x - 14, -103, 16, 12, '#9cc7dc'); rect(g, x - 6.6, -103, 1.2, 12, '#fbf7ee'); poly(g, [x - 14, -95, x - 6, -103, x - 2, -103, x - 14, -91], 'rgba(255,255,255,.35)');
    poly(g, [x - 32, -104, x + 32, -104, x + 26, -117, x - 22, -119], '#d2493f'); poly(g, [x - 32, -104, x - 22, -119, x - 8, -118.4, x - 14, -104], 'rgba(255,255,255,.16)'); rect(g, x - 32, -105.4, 64, 2.6, '#f4efe2');
    for (k = -28; k < 32; k += 7) rect(g, x + k, -80, 1.4, 12, '#e1c79a'); rect(g, x - 30, -81, 64, 1.8, '#e1c79a');
    rect(g, x + 26, -160, 1.6, 56, '#f4f1ea');
  }
  function paintBoards(g) {                               // surfboards leaning on a rail, the rail's left post at x = 0
    var x = 0, k;
    rect(g, x - 4, -34, 3, 32, '#a98458'); rect(g, x + 66, -34, 3, 32, '#a98458'); rect(g, x - 6, -36, 78, 3.4, '#b99466'); rect(g, x - 6, -36, 78, 1, 'rgba(255,255,255,.22)');
    for (k = 0; k < 4; k++) {
      g.save(); g.translate(x + 8 + k * 17, -4); g.rotate(-0.12 + k * 0.07);
      g.fillStyle = ['#ff8f4a', '#4fb7d8', '#fff6e6', '#8cd16a'][k]; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-8, -14, -8, -62, 0, -80); g.bezierCurveTo(8, -62, 8, -14, 0, 0); g.fill();
      g.fillStyle = ['#fff6e6', '#ffd24a', '#ff6f7d', '#ffffff'][k]; g.fillRect(-1.1, -74, 2.2, 70); g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(-2.6, -44, 1.3, 24, 0, 0, TAU); g.fill();
      g.restore();
    }
  }

  function paveBeach(g, a, b) {
    var i, x, k, y, c;
    // rope rail along the back of the boardwalk, with dune grass where nobody queues
    for (i = floor(a / 66) - 1; i * 66 < b + 66; i++) {
      x = i * 66;
      g.strokeStyle = '#e8dcc0'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, -19); g.quadraticCurveTo(x + 33, -9, x + 66, -19); g.stroke();
      g.strokeStyle = 'rgba(120,90,50,.35)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, -18); g.quadraticCurveTo(x + 33, -8, x + 66, -18); g.stroke();
      rr(g, x - 3.2, -25, 6.4, 26, 1.6, '#a98458'); rect(g, x - 3.2, -25, 2, 26, 'rgba(255,255,255,.18)'); rr(g, x - 4, -27, 8, 4, 1.6, '#8f6c44');
      if (!calmAt(x + 30) && H(i, 201) < 0.7) { tuft(g, x + 20 + H(i, 202) * 24, 0, 7 + H(i, 203) * 5, '#9bb86a'); tuft(g, x + 30 + H(i, 204) * 20, 0, 6, '#b5cc7c'); }
    }
    // planks
    for (i = floor(a / 14) - 1; i * 14 < b; i++) {
      x = i * 14; c = WOOD[floor(H(i, 211) * 5)];
      rect(g, x, 0, 14.2, WALK, c);
      rect(g, x, 0, 0.9, WALK, 'rgba(70,45,20,.38)'); rect(g, x + 0.9, 0, 0.7, WALK, 'rgba(255,255,255,.16)');
      rect(g, x + 4 + H(i, 212) * 6, 4 + H(i, 213) * 30, 0.5, 20 + H(i, 214) * 30, 'rgba(90,60,30,.16)');
      if (H(i, 215) < 0.4) { y = 20 + H(i, 216) * 50; rect(g, x, y, 14, 0.9, 'rgba(70,45,20,.4)'); circ(g, x + 4, y - 2.6, 0.8, 'rgba(60,40,20,.5)'); circ(g, x + 10, y + 3.2, 0.8, 'rgba(60,40,20,.5)'); }
      circ(g, x + 7.4, 4.5, 0.8, 'rgba(60,40,20,.5)'); circ(g, x + 7.4, WALK - 4.5, 0.9, 'rgba(60,40,20,.5)');
    }
    g.fillStyle = vgrad(g, 0, 10, 'rgba(80,60,30,.3)', 'rgba(80,60,30,0)'); g.fillRect(a, 0, b - a, 10);
    g.fillStyle = vgrad(g, 0, WALK, 'rgba(255,240,200,0)', 'rgba(255,240,200,.1)'); g.fillRect(a, 0, b - a, WALK);
    speckle(g, a, b, 3, WALK - 3, 30, 2, 'rgba(243,227,182,.55)', 17, 2.4);                                     // blown sand
    // front edge and the sand below
    rect(g, a, WALK, b - a, 3, '#dcc091'); g.fillStyle = vgrad(g, WALK + 3, WALK + 12, '#9a7448', '#7f5d38'); g.fillRect(a, WALK + 3, b - a, 9);
    g.fillStyle = vgrad(g, WALK + 12, 300, '#f0dcab', '#ead29c', '#dfc48c'); g.fillRect(a, WALK + 12, b - a, 300 - WALK - 12);
    g.fillStyle = vgrad(g, WALK + 12, WALK + 26, 'rgba(110,80,40,.38)', 'rgba(110,80,40,0)'); g.fillRect(a, WALK + 12, b - a, 14);
    for (i = floor(a / 132) - 1; i * 132 < b; i++) { x = i * 132 + 20; rect(g, x, WALK + 12, 10, 13, '#7f5d38'); rect(g, x, WALK + 12, 3, 13, 'rgba(255,255,255,.12)'); ell(g, x + 5, WALK + 25, 9, 2.4, 'rgba(110,80,40,.3)'); }
    speckle(g, a, b, WALK + 26, 298, 9, 4, 'rgba(255,255,255,.4)', 21, 1.3);
    speckle(g, a, b, WALK + 26, 298, 11, 3, 'rgba(160,125,70,.3)', 25, 1.5);
    g.lineWidth = 0.9;                                    // wind ripples
    for (i = floor(a / 46) - 1; i * 46 < b; i++) for (k = 0; k < 3; k++) {
      x = i * 46 + H(i, 221 + k) * 40; y = WALK + 30 + H(i, 231 + k) * 160;
      g.strokeStyle = 'rgba(150,115,60,.22)'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 12, y - 2.4, x + 24, y); g.quadraticCurveTo(x + 34, y + 2, x + 44, y); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(x, y + 1.3); g.quadraticCurveTo(x + 12, y - 1.1, x + 24, y + 1.3); g.stroke();
    }
    for (i = floor(a / 90) - 1; i * 90 < b; i++) {        // shells, a starfish now and then
      x = i * 90 + H(i, 241) * 80; y = WALK + 34 + H(i, 242) * 150;
      if (H(i, 243) < 0.5) { g.fillStyle = '#fbf3e4'; g.beginPath(); g.arc(x, y, 3.4, PI, TAU); g.fill(); g.strokeStyle = 'rgba(190,150,110,.6)'; g.lineWidth = 0.5; for (k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + k * 2.2, y - 3); g.stroke(); } }
      else if (H(i, 244) < 0.3) { g.fillStyle = '#f08a5d'; g.beginPath(); for (k = 0; k < 10; k++) { c = k % 2 ? 2.2 : 5.6; g.lineTo(x + cos(k * PI / 5 - PI / 2) * c, y + sin(k * PI / 5 - PI / 2) * c * 0.7); } g.fill(); }
      else ell(g, x, y, 2.6, 1.5, '#cdb48a');
    }
    for (i = floor(a / 1150) - 1; i * 1150 < b + 200; i++) {                                                    // umbrellas, towels and toys toward the edges
      x = i * 1150;
      paintTowel(g, x + 846, 148, TOWELS[((i % 4) + 4) % 4]); paintUmbrella(g, x + 940, 142, '#ff6f7d', '#fff6e6'); paintTowel(g, x + 968, 186, TOWELS[(((i + 2) % 4) + 4) % 4]);
      paintUmbrella(g, x + 70, 150, '#4fb7d8', '#fff6e6'); paintTowel(g, x + 100, 190, TOWELS[(((i + 1) % 4) + 4) % 4]);
      ell(g, x + 172, 141, 12, 2.6, 'rgba(120,90,40,.25)'); circ(g, x + 170, 130, 11, '#ffffff');               // beach ball
      g.save(); g.beginPath(); g.arc(x + 170, 130, 11, 0, TAU); g.clip();
      g.fillStyle = '#ff6f7d'; g.beginPath(); g.moveTo(x + 170, 130); g.arc(x + 170, 130, 12, -1.9, -0.9); g.fill(); g.fillStyle = '#4fb7d8'; g.beginPath(); g.moveTo(x + 170, 130); g.arc(x + 170, 130, 12, 0.2, 1.2); g.fill();
      g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(x + 170, 130); g.arc(x + 170, 130, 12, 2.3, 3.3); g.fill(); g.restore();
      poly(g, [x + 790, 124, x + 806, 124, x + 803, 140, x + 793, 140], '#ffd24a'); rect(g, x + 789, 123, 18, 2.4, '#f4b53a');   // bucket and spade
      g.strokeStyle = '#e9e4d6'; g.lineWidth = 1; g.beginPath(); g.arc(x + 798, 124, 8, PI, TAU); g.stroke();
      seg(g, x + 812, 140, x + 822, 122, '#e2574c', 1.8); ell(g, x + 811, 141, 3.4, 2, '#e2574c');
    }
  }

  function beach(S) {
    var lamp = S.sprite(40, 162, 8, 160, function (g) { paintLamp(g, 'beach'); }, { ink: 2 });
    S.frontCol = '#dfc48c'; S.wetCol = '#4a3414'; S.puddles = [[18, 78, 230]];
    var palms = [palmSprite(S, 3, 262), palmSprite(S, 8, 236), palmSprite(S, 15, 286)];
    var tower = S.sprite(104, 164, 34, 162, paintTower), boards = S.sprite(88, 94, 10, 92, paintBoards);
    var warmGrad = null, coolGrad = null;

    S.strip({ name: 'sea', p: 0.15, top: 262, bot: -22, res: 0.75, rk: 0, paint: function (g, a, b, S) {
      var i, x, y, k, f;
      g.fillStyle = vgrad(g, HORIZON, -22, '#3d8fd2', '#35a0d2', '#3fb6d2', '#63cfd3', '#a5e6dc', '#d3f3e6'); g.fillRect(a, HORIZON, b - a, -22 - HORIZON);
      rect(g, a, HORIZON, b - a, 1.4, 'rgba(255,255,255,.4)'); g.fillStyle = vgrad(g, HORIZON, HORIZON + 26, 'rgba(255,255,255,.22)', 'rgba(255,255,255,0)'); g.fillRect(a, HORIZON, b - a, 26);
      for (k = 0; k < 9; k++) {                           // standing swell, closer together toward the horizon
        f = k / 8; y = HORIZON + 5 + f * f * 100;
        for (i = floor(a / 60) - 1; i * 60 < b; i++) { if (H(i, 300 + k) < 0.45) continue; x = i * 60 + H(i, 310 + k) * 50; rect(g, x, y, 10 + H(i, 320 + k) * (20 + f * 30), 0.7 + f * 0.6, 'rgba(255,255,255,' + (0.16 + f * 0.12) + ')'); }
      }
      for (i = floor(a / 2400) - 1; i * 2400 < b + 600; i++) {
        x = i * 2400 + 600;                               // headland and lighthouse
        g.fillStyle = vgrad(g, HORIZON - 26, HORIZON + 4, '#86b3a2', '#74a596'); g.beginPath(); g.moveTo(x, HORIZON + 1.5); g.bezierCurveTo(x + 40, HORIZON - 14, x + 90, HORIZON - 30, x + 150, HORIZON - 24); g.bezierCurveTo(x + 210, HORIZON - 20, x + 250, HORIZON - 6, x + 300, HORIZON + 1.5); g.closePath(); g.fill();
        g.fillStyle = '#b9b2a4'; g.beginPath(); g.moveTo(x - 6, HORIZON + 1.5); g.lineTo(x + 10, HORIZON - 6); g.lineTo(x + 26, HORIZON - 3); g.lineTo(x + 40, HORIZON + 1.5); g.fill();
        rect(g, x - 10, HORIZON + 1, 320, 1.4, 'rgba(255,255,255,.5)');
        poly(g, [x + 140, HORIZON - 24, x + 156, HORIZON - 24, x + 153, HORIZON - 72, x + 143, HORIZON - 72], '#fbf7ee'); rect(g, x + 141.4, HORIZON - 44, 13.2, 9, '#e2574c'); rect(g, x + 142.6, HORIZON - 64, 10.8, 7, '#e2574c');
        poly(g, [x + 151, HORIZON - 24, x + 156, HORIZON - 24, x + 153, HORIZON - 72, x + 150, HORIZON - 72], 'rgba(0,0,0,.12)');
        rect(g, x + 140.6, HORIZON - 75, 14.8, 3, '#39424d'); rect(g, x + 143.6, HORIZON - 84, 8.8, 9, '#ffe9a8'); poly(g, [x + 141.6, HORIZON - 84, x + 154.4, HORIZON - 84, x + 148, HORIZON - 92], '#e2574c');
        S.light(x + 143.6, HORIZON - 84, 8.8, 9, { thr: 0.25, c: '#fff3c4', g: 26 });
        rect(g, x + 160, HORIZON - 32, 20, 10, '#fbf7ee'); poly(g, [x + 158, HORIZON - 32, x + 182, HORIZON - 32, x + 170, HORIZON - 40], '#c0705a'); S.light(x + 164, HORIZON - 29, 4, 4, { thr: 0.4 });
        x = i * 2400 - 300;                               // the pier
        rect(g, x, HORIZON + 6, 420, 3, '#9c8670'); rect(g, x, HORIZON + 4.6, 420, 1.4, '#c9b79c');
        for (k = 0; k < 420; k += 22) { rect(g, x + k, HORIZON + 9, 2, 8, '#8a7560'); rect(g, x + k, HORIZON + 17, 2, 4, 'rgba(60,90,110,.3)'); if (k % 44 === 0) { rect(g, x + k, HORIZON - 4, 1, 9, '#8a7560'); S.light(x + k - 1, HORIZON - 6, 3, 3, { thr: 0.32 + (k % 88 ? 0.1 : 0), c: '#ffe2a0', g: 9 }); } }
        rect(g, x + 372, HORIZON - 12, 40, 17, '#f1e6cf'); poly(g, [x + 366, HORIZON - 12, x + 418, HORIZON - 12, x + 392, HORIZON - 26], '#5fa7a2'); rect(g, x + 380, HORIZON - 8, 6, 7, '#8fb6cc'); rect(g, x + 396, HORIZON - 8, 6, 7, '#8fb6cc');
        S.light(x + 380, HORIZON - 8, 6, 7, { thr: 0.3 }); S.light(x + 396, HORIZON - 8, 6, 7, { thr: 0.36 });
      }
    } });

    S.fn(0.15, function (ctx, va, vb, env, S, view) {     // moving water: swell, glitter, boats, the lighthouse beam
      var t = env.reduced ? 3 : env.t, k, i, x, y, f, u, n, sx, w = env.weather || {}, calm = 1 - LT.wet * 0.5;
      if (!warmGrad) {
        warmGrad = ctx.createLinearGradient(0, HORIZON, 0, -22); warmGrad.addColorStop(0, 'rgba(255,150,80,.85)'); warmGrad.addColorStop(0.45, 'rgba(255,170,120,.4)'); warmGrad.addColorStop(1, 'rgba(255,190,150,.12)');
        coolGrad = ctx.createLinearGradient(0, HORIZON, 0, -22); coolGrad.addColorStop(0, 'rgba(70,88,110,.75)'); coolGrad.addColorStop(1, 'rgba(120,138,150,.5)');
      }
      if (LT.warm > 0.02) { ctx.globalAlpha = LT.warm * (1 - LT.night) * 0.75 * (1 - (w.cloud || 0) * 0.7); ctx.fillStyle = warmGrad; ctx.fillRect(va, HORIZON, vb - va, -22 - HORIZON); }
      if ((w.cloud || 0) > 0.4) { ctx.globalAlpha = ((w.cloud || 0) - 0.4) * 1.1; ctx.fillStyle = coolGrad; ctx.fillRect(va, HORIZON, vb - va, -22 - HORIZON); }   // grey sea under grey sky
      ctx.fillStyle = lit('#ffffff', 0.5);
      for (k = 0; k < 6; k++) {                           // travelling swell lines
        f = (k + 0.5) / 6; y = HORIZON + 10 + f * f * 104; u = t * (3 + f * 14) * (k % 2 ? 1 : -0.7);
        for (i = floor((va - u) / 96) - 1; i * 96 + u < vb; i++) {
          if (H(i, 330 + k) < 0.4) continue;
          x = i * 96 + u + H(i, 340 + k) * 60; n = 16 + H(i, 350 + k) * (20 + f * 44);
          ctx.globalAlpha = (0.2 + f * 0.3) * (0.6 + 0.4 * sin(t * 0.9 + i * 1.7 + k)) * calm; ctx.fillRect(x, y + sin(t * 0.8 + i + k) * (0.4 + f), n, 0.8 + f * 1.1);
        }
      }
      // sun or moon glitter path
      var sunA = clamp(LT.sun * 3, 0, 1) * (1 - (w.cloud || 0) * 0.85) * (1 - LT.night), moonA = clamp((LT.night - 0.35) * 2.5, 0, 1) * (1 - (w.cloud || 0) * 0.85);
      for (k = 0; k < 2; k++) {
        u = k ? moonA : sunA; if (u < 0.03) continue;
        sx = va + 2 + (k ? moonFrac() : sunFrac()) * view.w / view.scale;
        ctx.fillStyle = k ? '#dfe9ff' : LT.warm > 0.3 ? '#ffe0a0' : '#fffbe6';
        n = env.reduced ? 26 : 60;
        for (i = 0; i < n; i++) {
          f = H(i, 361); f = f * f; y = HORIZON + 2.5 + f * 108;
          x = sx + (H(i, 362) - 0.5) * (26 + f * 150) + (env.reduced ? 0 : sin(t * 0.7 + i) * 3);
          ctx.globalAlpha = u * (k ? 0.5 : 0.8) * (env.reduced ? 0.6 : max(0, sin(t * (2.2 + H(i, 363) * 3) + i * 2.4)));
          ctx.fillRect(x, y, 3 + f * 13 + H(i, 364) * 5, 0.8 + f * 1.3);
        }
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, k ? '#9fb6ff' : LT.warm > 0.3 ? '#ffb060' : '#fff6d8', sx, HORIZON + 4, 120, u * (k ? 0.3 : 0.4), 12); ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
      u = env.reduced ? 0 : t * 2.2;                      // the whole fleet drifts along together, so the sea never empties
      for (i = floor((va - u) / 520) - 1; i * 520 + u < vb + 520; i++) {                                       // sailboats
        if (H(i, 371) < 0.25) continue;
        f = 0.6 + H(i, 372) * 0.7; x = i * 520 + u + H(i, 373) * 400 + sin(t * 0.05 + i * 1.7) * 30; y = HORIZON + 5 + f * 12 + sin(t * 1.1 + i) * 0.5;
        ctx.save(); ctx.translate(x, y); ctx.rotate(sin(t * 0.9 + i * 2) * 0.035); ctx.scale(f, f);
        ctx.fillStyle = lit('#ffffff', 0.4);              // its sails in the water: a few broken bars, not a block
        for (k = 0; k < 4; k++) { ctx.globalAlpha = 0.34 - k * 0.07; ctx.fillRect(-8 + k * 1.7 + sin(t * 1.6 + k * 1.9 + i) * 1.2, 3.6 + k * 2.6, 16 - k * 3.4, 1.1); }
        ctx.globalAlpha = 1;
        ctx.fillStyle = lit(i % 2 ? '#d2493f' : '#3f5a9a'); ctx.beginPath(); ctx.moveTo(-11, -2); ctx.lineTo(11, -2); ctx.lineTo(8, 2.4); ctx.lineTo(-8, 2.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lit('#fdfbf4'); ctx.beginPath(); ctx.moveTo(0.8, -24); ctx.lineTo(0.8, -3.4); ctx.lineTo(11, -3.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lit(i % 3 ? '#f4efe2' : '#ffd24a'); ctx.beginPath(); ctx.moveTo(-0.8, -20); ctx.lineTo(-0.8, -3.4); ctx.lineTo(-8, -3.4); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      var bm = clamp((LT.night - 0.3) * 3, 0, 1);         // lighthouse beam
      if (bm > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        for (i = floor(va / 2400) - 1; i * 2400 < vb + 600; i++) {
          x = i * 2400 + 748; y = HORIZON - 79.5; u = env.reduced ? 0.4 : sin(t * 0.7 + i);
          glow(ctx, '#fff3c4', x + u * 90, y, 110 * (0.35 + abs(u) * 0.65), bm * 0.5 * (0.4 + 0.6 * abs(u)), 7);
          glow(ctx, '#fff8dc', x, y, 16 + (1 - abs(u)) * 16, bm * 0.9);
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
    });
    S.fn(0.3, function (ctx, va, vb, env) {               // gulls
      var fade = (1 - LT.night / 0.55) * (1 - LT.wet * 1.4), span = vb - va + 300, i, x, y, f, s, t = env.reduced ? 2.2 : env.t, dir;
      if (fade <= 0.02) return;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = min(1, fade);
      for (i = 0; i < (env.reduced ? 3 : 5); i++) {
        dir = H(i, 381) < 0.5 ? 1 : -1; s = 7 + H(i, 382) * 5;
        x = va - 150 + (((H(i, 383) * span + t * (16 + H(i, 384) * 12) * dir) % span) + span) % span; y = -250 - H(i, 385) * 110 + sin(t * 0.5 + i * 1.9) * 12;
        f = sin(t * (3.2 + H(i, 386) * 1.5) + i * 2); f = f * abs(f) * 0.9;
        ctx.strokeStyle = lit('#8f9aa8'); ctx.lineWidth = s * 0.3; ctx.beginPath(); ctx.moveTo(x - s * 1.5, y - f * s * 0.7 + 1); ctx.quadraticCurveTo(x - s * 0.7, y - s * 0.3 - f * s * 0.3, x, y); ctx.quadraticCurveTo(x + s * 0.7, y - s * 0.3 - f * s * 0.3, x + s * 1.5, y - f * s * 0.7 + 1); ctx.stroke();
        ctx.strokeStyle = lit('#ffffff'); ctx.lineWidth = s * 0.26; ctx.beginPath(); ctx.moveTo(x - s * 1.1, y - f * s * 0.5); ctx.quadraticCurveTo(x - s * 0.6, y - s * 0.34 - f * s * 0.24, x, y); ctx.quadraticCurveTo(x + s * 0.6, y - s * 0.34 - f * s * 0.24, x + s * 1.1, y - f * s * 0.5); ctx.stroke();
        ctx.fillStyle = lit('#ffffff'); ctx.beginPath(); ctx.ellipse(x, y + s * 0.1, s * 0.52, s * 0.22, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = lit('#f2a73b'); ctx.fillRect(x + dir * s * 0.5 - (dir < 0 ? s * 0.22 : 0), y, s * 0.22, s * 0.1);
      }
      ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    });

    S.strip({ name: 'sand', p: 1, top: 176, bot: 2, rk: 0.4, paint: function (g, a, b) {
      var i, x, k, y;
      g.beginPath(); g.moveTo(a - 8, 2); for (x = a - 8; x <= b + 10; x += 10) g.lineTo(x, shoreY(x) - 7); g.lineTo(b + 10, 2); g.closePath();
      g.fillStyle = vgrad(g, SHORE - 12, 0, '#c9b184', '#d9c291', '#efdcab', '#f4e4b8', '#f1dfb0'); g.fill();
      g.save(); g.clip();
      g.fillStyle = vgrad(g, SHORE - 12, SHORE + 12, 'rgba(120,200,210,.55)', 'rgba(150,215,215,0)'); g.fillRect(a, SHORE - 12, b - a, 24);       // glassy wet sand
      speckle(g, a, b, SHORE + 8, -2, 9, 3, 'rgba(255,255,255,.4)', 61, 1.2); speckle(g, a, b, SHORE + 8, -2, 12, 2, 'rgba(160,125,70,.28)', 65, 1.4);
      g.lineWidth = 0.8;
      for (i = floor(a / 52) - 1; i * 52 < b; i++) for (k = 0; k < 2; k++) {
        x = i * 52 + H(i, 401 + k) * 44; y = SHORE + 14 + H(i, 411 + k) * 34;
        g.strokeStyle = 'rgba(150,115,60,.2)'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 1.8, x + 20, y); g.quadraticCurveTo(x + 28, y + 1.5, x + 36, y); g.stroke();
      }
      g.restore();
      for (i = floor(a / 1150) - 1; i * 1150 < b + 300; i++) {
        ell(g, i * 1150 + 898, -4, 46, 6, 'rgba(120,90,40,.22)'); ell(g, i * 1150 + 92, -3, 44, 5, 'rgba(120,90,40,.2)');   // the tower's and the surfboards' shade (they stand in front of the surf: sprites)
        x = i * 1150 + 800;                               // sandcastle
        ell(g, x + 4, -3, 30, 4, 'rgba(120,90,40,.2)'); rect(g, x - 18, -16, 40, 14, '#e2c98e'); rect(g, x - 22, -22, 9, 20, '#e8d19a'); rect(g, x + 17, -22, 9, 20, '#d9bf84'); rect(g, x - 5, -30, 14, 16, '#e8d19a');
        for (k = 0; k < 3; k++) rect(g, x - 5 + k * 5.5, -33, 3, 3, '#e8d19a');
        rect(g, x + 1.6, -44, 0.9, 12, '#8a6a4c'); poly(g, [x + 2.5, -44, x + 10, -41.5, x + 2.5, -39], '#ff6f7d'); rect(g, x, -10, 5, 8, '#b99a62');
        for (k = 0; k < 6; k++) {                         // footprints wandering down to the water
          rr(g, x - 150 + k * 9 + (k % 2) * 3, -8 - k * 6, 3.4, 2, 1, 'rgba(150,115,60,.3)');
        }
      }
      for (i = floor(a / 150) - 1; i * 150 < b + 150; i++) {    // far towels and parasols, well away from the stand
        x = i * 150 + H(i, 421) * 90; if (calmAt(x - 30) || calmAt(x + 60) || H(i, 422) < 0.45) continue;
        y = SHORE + 22 + H(i, 423) * 10;
        g.save(); g.translate(x, y); g.scale(0.42, 0.42); paintTowel(g, -10, 4, TOWELS[((i % 4) + 4) % 4]);
        if (H(i, 424) < 0.6) { rect(g, 44, -40, 2.4, 46, '#f4f1ea'); g.fillStyle = ['#ffd24a', '#ff6f7d', '#8cd16a'][((i % 3) + 3) % 3]; g.beginPath(); g.arc(45, -38, 36, PI, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(45, -38); g.arc(45, -38, 36, PI * 1.25, PI * 1.5); g.fill(); g.beginPath(); g.moveTo(45, -38); g.arc(45, -38, 36, PI * 1.75, TAU); g.fill(); }
        g.restore();
      }
    } });

    S.fn(1, function (ctx, va, vb, env) {                 // foam sliding up and down the shore, flags, palms
      var t = env.reduced ? 1.2 : env.t, x, u = sin(t * 0.75), y, i, k;
      ctx.fillStyle = lit('#bfeee6', 0.6); ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(va - 6, SHORE - 30);
      for (x = va - 6; x <= vb + 12; x += 12) ctx.lineTo(x, shoreY(x) - 5 + u * 5 + sin(x * 0.045 + t * 1.3) * 1.6);
      ctx.lineTo(vb + 12, SHORE - 30); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.92; ctx.strokeStyle = lit('#ffffff', 0.35); ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
      for (x = va - 6; x <= vb + 12; x += 12) { y = shoreY(x) - 5 + u * 5 + sin(x * 0.045 + t * 1.3) * 1.6; if (x === va - 6) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.globalAlpha = 0.4; ctx.lineWidth = 1.3; ctx.beginPath();                                              // the last wave's edge, fading
      for (x = va - 6; x <= vb + 12; x += 12) { y = shoreY(x) + 2.5 + sin(x * 0.06 + 2) * 1.4 + cos(t * 0.75) * 1.5; if (x === va - 6) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke(); ctx.globalAlpha = 1; ctx.lineCap = 'butt';
      for (i = floor(va / 1150) - 1; i * 1150 < vb + 300; i++) {                                                // the tower and the boards stand in front of the surf
        x = i * 1150;
        if (x + 960 > va && x + 840 < vb) { put(ctx, tower, x + 884, 0, 1); flag(ctx, x + 911.6, -159, 26, 15, lit(i % 2 ? '#ffd24a' : '#e2574c'), env, i, false); }
        if (x + 140 > va && x + 50 < vb) put(ctx, boards, x + 60, 0, 1);
      }
      for (i = floor(va / 250) - 1; i * 250 < vb + 250; i++) {
        x = i * 250 + 30 + H(i, 431) * 120; if (calmAt(x) || beachBusy(x) || H(i, 432) < 0.2) continue;
        k = ((i % 3) + 3) % 3;
        shade(ctx, x + 16, -4, 44, 5, 200, 'rgba(120,90,40,.2)'); caster(S, x, -5, 170, 58);
        putLean(ctx, palms[k], x, -5, 0.92 + H(i, 433) * 0.16, swayAt(x, env) * 9);
      }
    });

    S.strip({ name: 'boardwalk', p: 1, top: 40, bot: 300, ground: true, rk: 0.25, paint: paveBeach });

    lampRow(S, lamp, 160, 575);                           // either side of the stand, clear of the surfboards, the sandcastle and the tower

    S.fn(1, function (ctx, va, vb, env) {                 // FRONT: a crab crossing the sand now and then
      if (env.reduced || LT.night > 0.6) return;
      var T = 19, k = floor(env.t / T), u = (env.t - k * T) / 9, x, y, i;
      if (u >= 1) return;
      x = lerp(va + 60, va + 300, H(k, 441)); y = 122 + H(k, 442) * 20; i = x + (k % 2 ? -1 : 1) * 150;
      if ((x > 150 && x < 820) || (i > 150 && i < 820)) return;
      x = lerp(x, i, u); i = clamp(min(u, 1 - u) * 9, 0, 1);   // it digs itself out of the sand, and back in
      ctx.save(); ctx.translate(x, y + 4); ctx.scale(i, i); ctx.translate(-x, -y - 4);
      ctx.strokeStyle = lit('#c9432f'); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      for (i = -1; i <= 1; i += 2) { ctx.beginPath(); ctx.moveTo(x + i * 4, y); ctx.lineTo(x + i * 9, y + 2 + sin(env.t * 16 + i) * 1.4); ctx.moveTo(x + i * 3, y + 1); ctx.lineTo(x + i * 7.6, y + 4 - sin(env.t * 16 + i) * 1.4); ctx.moveTo(x + i * 4, y - 1.6); ctx.lineTo(x + i * 8, y - 5.4); ctx.stroke(); }
      ctx.fillStyle = lit('#e2574c'); ctx.beginPath(); ctx.ellipse(x, y, 5.4, 3.5, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x - 8.4, y - 6.4, 2.2, 0, TAU); ctx.arc(x + 8.4, y - 6.4, 2.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1e2430'; ctx.fillRect(x - 2.4, y - 4.6, 1.3, 1.6); ctx.fillRect(x + 1.2, y - 4.6, 1.3, 1.6); ctx.lineCap = 'butt';
      ctx.restore();
    }, true);
  }

  SS.Backdrops.register('beach', beach);
})();
