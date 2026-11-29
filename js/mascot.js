/* Squeeze Street — mascot.js: Squeezy, the lemon mascot, as a canvas sprite for the scene (stand signs, the truck,
 * cups, decorations) and as inline SVG for the DOM. The art is brand/mark.svg, embedded so the game stays one folder.
 *   SS.Mascot.name                 "Squeezy"
 *   SS.Mascot.svg                  the mark as an SVG string (512x512 viewBox), for innerHTML
 *   SS.Mascot.sprite(px, opts) -> canvas|null   the mark rasterised at px x px (cached per size and finish); null until the image has loaded
 *   SS.Mascot.draw(ctx, x, y, size, opts) draws the mark centred at (x, y), size px wide; no-op until loaded
 *       opts {rot, alpha, outfit: 'ceo' (top hat and bow tie), gold: true (polished gold statue finish)}
 */
(function () {
  "use strict";
  var SS = window.SS;
  var SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\" width=\"512\" height=\"512\"><g transform=\"translate(256 303) scale(1.02)\"><g id=\"shadow\" transform=\"translate(0 13.7)\" fill=\"#1b1f3b\" stroke=\"#1b1f3b\" stroke-width=\"23.5\" stroke-linejoin=\"round\"><g transform=\"rotate(-20)\"><path d=\"M-234 0C-234 -24 -196 -30 -178 -34.5C-184 -93 -99.7 -150 0 -150C99.7 -150 184 -93 178 -34.5C196 -30 234 -24 234 0C234 24 196 30 178 34.5C184 93 99.7 150 0 150C-99.7 150 -184 93 -178 34.5C-196 30 -234 24 -234 0Z\"/></g><path d=\"M176 -70C256 -136 216 -268 34 -264C104 -238 108 -150 150 -90Z\"/></g><g id=\"leaf\"><path d=\"M176 -70C256 -136 216 -268 34 -264C104 -238 108 -150 150 -90Z\" fill=\"#35c977\"/><path d=\"M162 -104C178 -180 142 -232 78 -252\" fill=\"none\" stroke=\"#1c9655\" stroke-width=\"16.45\" stroke-linecap=\"round\"/><path d=\"M176 -70C256 -136 216 -268 34 -264C104 -238 108 -150 150 -90Z\" fill=\"none\" stroke=\"#1b1f3b\" stroke-width=\"23.5\" stroke-linejoin=\"round\"/></g><g transform=\"rotate(-20)\"><g id=\"body\"><path d=\"M-234 0C-234 -24 -196 -30 -178 -34.5C-184 -93 -99.7 -150 0 -150C99.7 -150 184 -93 178 -34.5C196 -30 234 -24 234 0C234 24 196 30 178 34.5C184 93 99.7 150 0 150C-99.7 150 -184 93 -178 34.5C-196 30 -234 24 -234 0Z\" fill=\"#ffd83d\"/><path d=\"M-178 34.5C-184 93 -99.7 150 0 150C99.7 150 184 93 178 34.5C158 93 89 120 0 120C-89 120 -148 99 -178 34.5Z\" fill=\"#f2ae00\"/><path d=\"M-140 -70C-116 -106 -72 -124 -30 -127\" fill=\"none\" stroke=\"#fff4b8\" stroke-width=\"25.85\" stroke-linecap=\"round\"/><circle cx=\"-150\" cy=\"34\" r=\"7.5\" fill=\"#f2ae00\"/><circle cx=\"-132\" cy=\"62\" r=\"7.5\" fill=\"#f2ae00\"/><circle cx=\"150\" cy=\"50\" r=\"7.5\" fill=\"#f2ae00\"/><circle cx=\"126\" cy=\"84\" r=\"7.5\" fill=\"#f2ae00\"/><circle cx=\"160\" cy=\"18\" r=\"7.5\" fill=\"#f2ae00\"/><path d=\"M-234 0C-234 -24 -196 -30 -178 -34.5C-184 -93 -99.7 -150 0 -150C99.7 -150 184 -93 178 -34.5C196 -30 234 -24 234 0C234 24 196 30 178 34.5C184 93 99.7 150 0 150C-99.7 150 -184 93 -178 34.5C-196 30 -234 24 -234 0Z\" fill=\"none\" stroke=\"#1b1f3b\" stroke-width=\"23.5\" stroke-linejoin=\"round\"/></g></g><g id=\"face\" transform=\"rotate(-4) translate(0 -6)\" stroke=\"#1b1f3b\" stroke-width=\"14.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M-110 4V-28Q-78 -46 -42 -30V4Z\" fill=\"#ffffff\"/><path d=\"M44 4V-36C44 -58 60 -68 78 -68C96 -68 112 -58 112 -36V4Z\" fill=\"#ffffff\"/><circle cx=\"-66\" cy=\"-16\" r=\"13\" fill=\"#1b1f3b\" stroke=\"none\"/><circle cx=\"84\" cy=\"-22\" r=\"14\" fill=\"#1b1f3b\" stroke=\"none\"/><path d=\"M-110 -28Q-78 -46 -42 -30\" fill=\"none\" stroke-width=\"23.5\"/><path d=\"M-110 -78Q-78 -88 -44 -76\" fill=\"none\" stroke-width=\"23.5\"/><path d=\"M40 -94Q74 -118 110 -96\" fill=\"none\" stroke-width=\"23.5\"/><path d=\"M-128 2L-158 -6M128 2L160 -8\" fill=\"none\" stroke-width=\"18.8\"/><path d=\"M-26 4Q0 -6 26 4\" fill=\"none\" stroke-width=\"18.8\"/><path d=\"M-128 0H-22C-20 34 -38 50 -75 50C-112 50 -130 34 -128 0Z\" fill=\"#1b1f3b\"/><path d=\"M22 0H128C130 34 112 50 75 50C38 50 20 34 22 0Z\" fill=\"#1b1f3b\"/><path d=\"M-106 16l14 -9M-100 33l30 -20M44 16l14 -9M50 33l30 -20\" stroke=\"#ffffff\" stroke-width=\"9.9\"/><path d=\"M-64 74C-26 90 38 86 84 58C82 104 44 128 6 126C-32 124 -60 104 -64 74Z\" fill=\"#1b1f3b\"/><path d=\"M-56 80C-22 94 38 90 78 66C78 72 76 78 73 84C38 102 -24 104 -52 92C-54 88 -56 84 -56 80Z\" fill=\"#ffffff\" stroke=\"none\"/><path d=\"M-26 116C-12 100 28 96 46 108C30 124 -2 128 -26 116Z\" fill=\"#ff6257\" stroke=\"none\"/><path d=\"M-64 74C-26 90 38 86 84 58C82 104 44 128 6 126C-32 124 -60 104 -64 74Z\" fill=\"none\"/></g></g></svg>";
  var img = null, ready = false, cache = {};
  function load() {
    if (img || typeof Image === "undefined") return;
    img = new Image();
    img.onload = function () { ready = true; };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(SVG);
  }
  /* The CEO outfit, painted on top of the mark in its own 512 units: a top hat sitting on the crown (tilted with the
     lemon) and a bow tie at the chin. */
  function hatPath(g) {
    g.beginPath(); g.moveTo(-58, -2); g.lineTo(-50, -118); g.quadraticCurveTo(0, -132, 50, -118); g.lineTo(58, -2); g.closePath();
  }
  function ceo(g) {
    var INK = "#1b1f3b";
    g.lineJoin = g.lineCap = "round"; g.strokeStyle = INK;
    // bow tie at the chin, straddling the lemon's lower edge
    g.save(); g.translate(304, 444); g.rotate(-0.3);
    g.beginPath(); g.moveTo(-8, -6); g.lineTo(-66, -38); g.quadraticCurveTo(-80, 0, -66, 38); g.lineTo(-8, 6); g.closePath();
    g.moveTo(8, -6); g.lineTo(66, -38); g.quadraticCurveTo(80, 0, 66, 38); g.lineTo(8, 6); g.closePath();
    g.fillStyle = "#ff6257"; g.fill(); g.lineWidth = 20; g.stroke();
    g.fillStyle = "#d83a30"; g.beginPath(); g.moveTo(-14, 10); g.lineTo(-62, 30); g.quadraticCurveTo(-66, 20, -66, 14); g.closePath(); g.moveTo(14, 10); g.lineTo(62, 30); g.quadraticCurveTo(66, 20, 66, 14); g.closePath(); g.fill();
    g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 9; g.beginPath(); g.moveTo(-54, -22); g.lineTo(-30, -10); g.moveTo(30, -10); g.lineTo(54, -22); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 20; g.beginPath(); g.ellipse(0, 0, 21, 25, 0, 0, Math.PI * 2); g.fillStyle = "#ff6257"; g.fill(); g.stroke();   // the knot
    g.restore();
    // top hat on the crown, a little rakish
    g.save(); g.translate(196, 168); g.rotate(-0.26);
    hatPath(g); g.fillStyle = "#2a2f52"; g.fill();
    g.fillStyle = "#3d4470"; g.beginPath(); g.moveTo(-44, -10); g.lineTo(-38, -112); g.quadraticCurveTo(-22, -118, -6, -120); g.lineTo(-10, -10); g.closePath(); g.fill();   // sheen
    g.fillStyle = "#ffd83d"; g.beginPath(); g.moveTo(-56, -26); g.lineTo(56, -26); g.lineTo(54, -54); g.quadraticCurveTo(0, -62, -54, -54); g.closePath(); g.fill();   // band
    g.fillStyle = "#f2ae00"; g.fillRect(-55, -36, 110, 10);
    hatPath(g); g.lineWidth = 22; g.stroke();
    g.beginPath(); g.moveTo(-56, -26); g.lineTo(56, -26); g.moveTo(-54, -54); g.quadraticCurveTo(0, -62, 54, -54); g.lineWidth = 12; g.stroke();
    g.beginPath(); g.ellipse(0, 0, 100, 22, 0, 0, Math.PI * 2); g.fillStyle = "#2a2f52"; g.fill(); g.lineWidth = 22; g.stroke();   // brim
    g.strokeStyle = "rgba(255,255,255,.4)"; g.lineWidth = 9; g.beginPath(); g.ellipse(0, -2, 78, 11, 0, Math.PI * 1.08, Math.PI * 1.55); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 12; g.beginPath(); g.moveTo(-30, -70); g.lineTo(-28, -104); g.stroke();
    g.restore();
  }
  /* Gold: every pixel's brightness mapped onto a polished-gold ramp (ink outlines go deep bronze, the yellow body
     bright gold, the highlights near white), with a darker reflection band across the middle like cast metal. */
  var RAMP = [[0, 34, 20, 12], [0.18, 86, 46, 6], [0.4, 160, 94, 8], [0.6, 214, 140, 16], [0.72, 240, 174, 30], [0.84, 255, 210, 62], [0.92, 255, 234, 124], [1, 255, 252, 226]];
  var LUT = null;
  function lut() {
    if (LUT) return LUT;
    LUT = new Uint8Array(256 * 3);
    for (var i = 0, j = 0; i < 256; i++) {
      var l = i / 255;
      while (j < RAMP.length - 2 && l > RAMP[j + 1][0]) j++;
      var a = RAMP[j], b = RAMP[j + 1], k = Math.max(0, Math.min(1, (l - a[0]) / (b[0] - a[0])));
      LUT[i * 3] = a[1] + (b[1] - a[1]) * k; LUT[i * 3 + 1] = a[2] + (b[2] - a[2]) * k; LUT[i * 3 + 2] = a[3] + (b[3] - a[3]) * k;
    }
    return LUT;
  }
  function goldify(c) {
    var k = c.width, g = c.getContext("2d"), d, p, i, y, l, band, L = lut();
    try { d = g.getImageData(0, 0, k, k); } catch (e) { d = null; }
    if (d) {
      p = d.data;
      for (i = 0; i < p.length; i += 4) {
        if (!p[i + 3]) continue;
        y = (i >> 2) / k / k;                                   // 0 top .. 1 bottom
        band = 0.12 * Math.exp(-Math.pow((y - 0.6) / 0.06, 2)) - 0.1 * Math.max(0, 0.5 - y);
        l = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255;
        l = l > 0.3 ? l - band : l;
        l = Math.round(Math.max(0, Math.min(1, l)) * 255) * 3;
        p[i] = L[l]; p[i + 1] = L[l + 1]; p[i + 2] = L[l + 2];
      }
      g.putImageData(d, 0, 0);
      return;
    }
    // the pixels cannot be read (a tainted canvas on some browsers): grey it, then multiply gold over it
    var src = document.createElement("canvas"); src.width = src.height = k; src.getContext("2d").drawImage(c, 0, 0);
    g.globalCompositeOperation = "color"; g.fillStyle = "#808080"; g.fillRect(0, 0, k, k);
    g.globalCompositeOperation = "multiply"; g.fillStyle = "#ffc83a"; g.fillRect(0, 0, k, k);
    g.globalCompositeOperation = "destination-in"; g.drawImage(src, 0, 0);
    g.globalCompositeOperation = "source-over";
  }
  function sprite(px, opts) {
    load();
    if (!ready) return null;
    var k = Math.max(16, Math.min(1024, Math.ceil(px / 16) * 16));   // size buckets keep the cache small
    var outfit = opts && opts.outfit === "ceo", gold = !!(opts && opts.gold), key = k + (outfit ? "c" : "") + (gold ? "g" : "");
    if (cache[key]) return cache[key];
    var c = document.createElement("canvas"), g; c.width = c.height = k;
    g = c.getContext("2d"); g.drawImage(img, 0, 0, k, k);
    if (outfit) { g.save(); g.scale(k / 512, k / 512); ceo(g); g.restore(); }
    if (gold) goldify(c);
    return (cache[key] = c);
  }
  function draw(ctx, x, y, size, opts) {
    var dpr = (SS.view && SS.view.dpr) || 1, sc = ctx.getTransform ? Math.hypot(ctx.getTransform().a, ctx.getTransform().b) : dpr;
    var s = sprite(size * Math.max(1, sc), opts);
    if (!s) return;
    ctx.save(); ctx.translate(x, y);
    if (opts && opts.rot) ctx.rotate(opts.rot);
    if (opts && opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    ctx.drawImage(s, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  SS.Mascot = { name: "Squeezy", svg: SVG, sprite: sprite, draw: draw };
  load();
})();
