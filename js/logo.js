/* Squeeze Street — logo.js: the title's logo, painted by hand in the street's own gouache (SS.Paint), baked once.
 * Squeezy leans over a paper sign board lettered SQUEEZE, with STREET on a deep coral card pinned under it: the stand's own
 * sign and price tag, grown up. No outline, no gradient; the sun is up and to the left.
 *   SS.LOGO.stacked / .horizontal   markup for the title's <h1> (js/ui.js): one canvas per cut, css/ui.css shows the wide one on short screens
 *   SS.LOGO.paint(root)             bakes every canvas.lg under root that is not painted yet (js/screens.js calls it once the page is built)
 *   SS.LOGO.lemon(canvas)           where Squeezy is on that canvas, as parts of its width and height: [x, y, radius]
 * (brand/concepts/mascot/build.js used to write this file as SVG; it must not be run over it again.)
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis, SS = (root.SS = root.SS || {});
  // each cut in its own units: w, h, then Squeezy (x, y, size; on the wide cut he sits to the right, off the stand's awning), the board (x, y, w, h, letter size) and the card (x, y, w, h, letter size)
  var CUT = { s: [460, 392, 232, 104, 1, 34, 170, 392, 104, 64, 150, 284, 252, 76, 46], h: [660, 230, 556, 122, 0.92, 26, 24, 420, 108, 66, 150, 140, 250, 72, 44] };

  function squeezy(g, P, A, cx, cy, s) {
    var PAL = A.pal, p = [], i, a, c, sn, k, x, y, rot = -0.3, w, pl = A.mix(PAL.plum, PAL.indigo, 0.5);   // his dark features are deep plum, never near-black (as js/mascot.js)
    g.save(); g.translate(cx, cy); g.scale(s, s);
    // the leaf quiff, behind the stem end (up and to the right)
    w = P.paint(g, [58, -44, 66, -78, 92, -100, 118, -98, 112, -70, 92, -48, 70, -36], PAL.leaf, { seed: 11, rag: 1, amp: 0.8, tracks: 0.3, dir: -0.9, soft: true });
    P.inside(g, w, function () { P.paint(g, [66, -40, 96, -70, 120, -98, 122, -60, 96, -40, 72, -30], PAL.leafDeep, { seed: 12, rag: 2, amp: 1, tracks: 0.3, dir: -0.9 }); }, true);
    P.dry(g, [68, -44, 88, -68, 110, -92], 1.6, A.mix(PAL.leaf, PAL.paper, 0.5), { seed: 13, den: 'dry' });
    // the body: a chubby lemon on its side, a nub at each end, the stem end tipped up
    for (i = 0; i < 28; i++) {
      a = i / 28 * Math.PI * 2; c = Math.cos(a); sn = Math.sin(a); k = 1 + 0.17 * Math.pow(Math.abs(c), 7);
      x = c * 86 * k; y = sn * 64 * (1 + 0.05 * Math.sin(a * 2 + 0.6));
      p.push(x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot));
    }
    w = P.paint(g, p, PAL.lemon, { seed: 14, rag: 0, amp: 0.7, tracks: 0, turn: 0.42, soft: true });
    P.inside(g, w, function () {
      P.dry(g, [-58, -22, -40, -44, -12, -56], 7, PAL.lemonPale, { seed: 15, den: 'dry' });                      // the one shine, on the sun's side
      for (i = 0; i < 7; i++) { g.fillStyle = PAL.lemonDeep; g.globalAlpha = 0.5; g.beginPath(); g.ellipse(30 + (i * 37 % 44), 18 + (i * 23 % 30), 1.5, 1.1, 0.4, 0, 6.3); g.fill(); }   // peel pores in the shade
      g.globalAlpha = 1;
    }, true);
    // sunglasses down the nose: two cut lenses, a bridge, one glint each
    P.dry(g, [-58, -17, -8, -19, 6, -22, 60, -26], 4.6, pl, { seed: 16, den: 'full' });
    P.paint(g, [-52, -19, -9, -20, -8, -4, -17, 9, -40, 10, -51, -3], pl, { seed: 17, rag: 0, amp: 0.4, tracks: 0, soft: true });
    P.paint(g, [7, -23, 51, -26, 52, -9, 43, 4, 20, 6, 8, -6], pl, { seed: 18, rag: 0, amp: 0.4, tracks: 0, soft: true });
    P.dry(g, [-45, -13, -36, -15], 2.6, PAL.sky, { seed: 19, den: 'full' }); P.dry(g, [14, -17, 23, -19], 2.6, PAL.sky, { seed: 20, den: 'full' });
    // brows over the frames (the right one cocked), and the grin
    P.dry(g, [-48, -31, -32, -36, -14, -32], 4, pl, { seed: 21, den: 'full' }); P.dry(g, [10, -39, 28, -47, 48, -42], 4, pl, { seed: 22, den: 'full' });
    w = P.paint(g, [-30, 20, -4, 25, 30, 15, 27, 31, 12, 43, -8, 44, -24, 34], pl, { seed: 23, rag: 0, amp: 0.4, tracks: 0, soft: true });
    P.inside(g, w, function () {
      P.paint(g, [-30, 16, 32, 10, 30, 22, -4, 31, -28, 27], PAL.paper, { seed: 24, rag: 0, amp: 0.3, tracks: 0 });
      P.paint(g, [-10, 38, 4, 33, 18, 36, 14, 48, -8, 48], PAL.coral, { seed: 25, rag: 0, amp: 0.3, tracks: 0, soft: true });
    }, true);
    g.restore();
  }
  function pin(g, A, x, y) { g.fillStyle = A.pal.coralDeep; g.beginPath(); g.ellipse(x + 0.8, y + 1, 3.6, 3.3, 0.3, 0, 6.3); g.fill(); g.fillStyle = A.pal.coral; g.beginPath(); g.ellipse(x, y, 3.3, 3, 0.3, 0, 6.3); g.fill(); }

  function bake(c, cut) {
    var P = SS.Paint, A = SS.ART, L = CUT[cut], z = 2, g, PAL, x, y, w, h, deep;
    if (!P || !P.begin || !A || !c.getContext) return false;
    PAL = A.pal; deep = A.mix(PAL.coralDeep, PAL.ink, 0.5);
    c.width = L[0] * z; c.height = L[1] * z; g = c.getContext('2d'); g.setTransform(z, 0, 0, z, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round';
    P.begin(g, z, 0, z);
    squeezy(g, P, A, L[2], L[3], L[4]);
    // the board: paper cut by hand, leaning a degree; one loose swash of lemon; the name in ink with an amber block shade
    x = L[5]; y = L[6]; w = L[7]; h = L[8];
    P.cast(g, [x + 7, y + 12, x + w + 9, y + 3, x + w + 11, y + h + 4, x + 5, y + h + 13], 0.34, { seed: 40, rag: 2 });
    P.paint(g, [x, y + 6, x + w, y - 3, x + w + 3, y + h - 5, x - 2, y + h + 4], PAL.paper, { seed: 41, rag: 0, amp: 0.9, under: A.pig.ochre.c, ue: 1.4, tracks: 0.1 });
    P.dry(g, [x + 22, y + h * 0.66, x + w * 0.36, y + h * 0.56, x + w * 0.64, y + h * 0.62, x + w - 24, y + h * 0.5], h * 0.5, PAL.lemon, { seed: 43, den: 'full', a: 0.92 });
    P.text(g, 'SQUEEZE', x + w / 2, y + h * 0.5 + L[9] * 0.5 - 2, { size: L[9], fill: PAL.ink, block: PAL.lemonDeep, align: 'center', seed: 5, bold: 0.19 });
    pin(g, A, x + 13, y + 16); pin(g, A, x + w - 12, y + 8);
    // the card: deep coral, turned the other way, paper letters
    x = L[10]; y = L[11]; w = L[12]; h = L[13];
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(cut === 's' ? 0.045 : 0.03); g.translate(-w / 2, -h / 2);
    P.cast(g, [6, 9, w + 8, 6, w + 10, h + 8, 5, h + 11], 0.34, { seed: 50, rag: 2 });
    P.paint(g, [0, 2, w, -2, w + 2, h - 1, -1, h + 3], PAL.coralDeep, { seed: 51, rag: 0, amp: 0.8, under: PAL.coral, ue: 1.6, tracks: 0.3, dir: 0.06 });
    P.dry(g, [18, h - 9, w * 0.5, h - 11, w - 18, h - 12], 1.6, deep, { seed: 52, den: 'dry', a: 0.6 });
    P.text(g, 'STREET', w / 2, h * 0.5 + L[14] * 0.5 - 3, { size: L[14], fill: PAL.paper, block: deep, align: 'center', seed: 8 });
    pin(g, A, w / 2, 9);
    g.restore();
    P.tooth(g, 0.42);
    P.end();
    return true;
  }

  SS.LOGO = {
    stacked: '<canvas class="lg lg--s" data-cut="s" aria-hidden="true"></canvas>',
    horizontal: '<canvas class="lg lg--h" data-cut="h" aria-hidden="true"></canvas>',
    glint: '<i class="lg-glint" aria-hidden="true"></i>',     // a twinkle on his lenses now and then (css/ui.css places it over the fitted picture)
    paint: function (el) {
      var cs = el && el.querySelectorAll ? el.querySelectorAll('canvas.lg') : [], i;
      for (i = 0; i < cs.length; i++) if (!cs[i].getAttribute('data-done') && bake(cs[i], cs[i].getAttribute('data-cut') === 'h' ? 'h' : 's')) cs[i].setAttribute('data-done', '1');
    },
    lemon: function (c) { var L = CUT[c.getAttribute('data-cut') === 'h' ? 'h' : 's']; return [L[2] / L[0], L[3] / L[1], 90 * L[4] / L[0]]; }
  };
})();
