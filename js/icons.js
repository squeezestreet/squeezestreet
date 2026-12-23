/* Squeeze Street — icons.js
 * SS.ICONS: icon name -> inline SVG string (viewBox 0 0 48 48), used through SS.icon(name).
 * ONE GOUACHE FAMILY (the painted game, at icon size):
 *   shape   flat opaque fills, no line round anything. Lines are only things that are lines (a string, a brow, a straw).
 *   colour  SS.ART.pal and tints or shades of it, nothing else. Lemon and gold shade to amber, never violet.
 *   light   from the top left: no gloss; one flat violet shade shape on the lower right, and under any shape of bare paper.
 *   read    every icon must read at 20 px: one bold silhouette that fills the box, two or three colours.
 * No ids, defs, gradients, filters, clip-paths or <text>, so an icon can repeat any number of times in a page.
 * Colour icons use fixed palette colours ('drink' tints its liquid with currentColor);
 * control icons (play, pause, close, ...) are drawn entirely in currentColor.
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var SS = (root.SS = root.SS || {});
  var A = SS.ART, P = A.pal;

  /* the palette, with the tints and shades the icons need */
  var K = P.ink, W = P.paper, WS = A.tint(P.inkFaint, 0.45),
    Y = P.lemon, YD = P.lemonDeep, YP = P.lemonPale, YDD = A.shade(P.lemonDeep, 0.3),
    G = P.leaf, GD = P.leafDeep, GP = A.tint(P.leaf, 0.68),
    C = P.coral, CD = P.coralDeep,
    B = P.berry, BD = A.shade(P.berry, 0.4),
    S = P.sky, SD = P.skyDeep, SP = A.tint(P.sky, 0.72), SPP = A.tint(P.sky, 0.86),
    V = P.grape, VD = A.shade(P.grape, 0.3), VP = A.tint(P.grape, 0.78),
    O = P.wood, OD = P.woodDeep, OP = A.tint(P.wood, 0.4),
    T = P.inkFaint, TD = A.shade(P.inkFaint, 0.45), TDD = A.shade(P.inkFaint, 0.75),
    OR = A.mix(P.coral, P.lemon, 0.45), ORD = A.mix(P.coralDeep, P.lemonDeep, 0.5),   // flame orange
    TYRE = A.mix(P.ink, P.asphalt, 0.6), ROAD = A.tint(P.asphalt, 0.12), SAND = A.mix(P.lemonPale, P.wood, 0.28),
    AU = P.gold, AUD = P.goldDeep, AUP = P.goldPale,
    SKIN = '#f6d2a9', SKIN2 = '#b3753f';   // skin stays varied (contract: COLOUR)

  /* ---- tiny markup builders ------------------------------------------ */
  function n(v) { return String(Math.round(v * 10) / 10); }
  function a(k, v) { return v == null || v === '' ? '' : ' ' + k + '="' + v + '"'; }
  /* GOUACHE: nothing here draws a line round a shape. A shape is one flat fill; a shape of bare paper gets one hard violet
     shade shape behind it (so does pale glass and pale lemon), down and right (the sun is upper left), which is all that holds its edge on a paper panel. */
  var VS = P.coolShade;
  function cast(shape, fill) { return fill === W || fill === WS || fill === SP || fill === SPP || fill === YP ? '<g transform="translate(1.5 1.8)" opacity=".42">' + shape(VS) + '</g>' : ''; }
  /** a flat shape */
  function p(d, fill) { function s(c) { return '<path d="' + d + '"' + a('fill', c) + '/>'; } return cast(s, fill) + s(fill); }
  /** fill only (inner detail: never takes the paper shade) */
  function f(d, fill, op) { return '<path d="' + d + '" fill="' + fill + '"' + a('opacity', op) + '/>'; }
  /** a brushed line. With no colour it used to be the ink outline: a closed path is now nothing, an open one is a soft ink line */
  function l(d, col, w, op) {
    if (!col && /z\s*$/i.test(d)) return '';
    return '<path d="' + d + '"' + a('stroke', col || P.inkSoft) + a('stroke-width', w || 3) + a('opacity', op) + '/>';
  }
  function c(x, y, r, fill) { function s(k) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + a('fill', k) + '/>'; } return cast(s, fill) + s(fill); }
  function cf(x, y, r, fill, op) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"' + a('opacity', op) + '/>'; }
  function co(x, y, r, col, w, op) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + a('stroke', col) + a('stroke-width', w) + a('opacity', op) + '/>'; }
  function r(x, y, w, h, rx, fill) { function s(k) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + a('rx', rx) + a('fill', k) + '/>'; } return cast(s, fill) + s(fill); }
  function rf(x, y, w, h, rx, fill, op) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + a('rx', rx) + ' fill="' + fill + '"' + a('opacity', op) + '/>'; }
  function g(tf, body) { return '<g transform="' + tf + '">' + body + '</g>'; }
  /** nudge a whole drawing (optical centring) */
  function mv(x, y, body) { return g('translate(' + x + ' ' + y + ')', body); }
  /** a flat shape with its inner detail on top */
  function o(d, fill, inner) { return p(d, fill) + (inner || ''); }
  /** the old white gloss: gone. The one shade: a flat violet shape on the side away from the sun */
  function hi() { return ''; }
  function sh(d, op) { return f(d, VS, (op || 0.14) * 1.9); }
  /** a coloured line (handles, straws, raindrops) */
  function tube(d, col, w) { return l(d, col, w + 2.5); }
  /** disc with a shade crescent on the lower right, t = crescent thickness */
  function disc(x, y, rad, fill, shade, t) {
    t = t || 3;
    return c(x, y, rad, shade) + cf(n(x - t / 2.83), n(y - t / 2.83), n(rad - 1.5 - t / 2), fill);
  }
  /** star / sunburst polygon: k points, outer radius R, inner radius q */
  function burst(x, y, k, R, q, rot) {
    var d = '', i, ang, rad;
    for (i = 0; i < k * 2; i++) {
      ang = (rot || 0) + Math.PI * i / k - Math.PI / 2; rad = i % 2 ? q : R;
      d += (i ? 'L' : 'M') + n(x + rad * Math.cos(ang)) + ' ' + n(y + rad * Math.sin(ang));
    }
    return d + 'z';
  }
  /** striped, scalloped canopy: top edge xt0..xt1 at yt, bottom edge xb0..xb1 at yb, k scallops */
  function canopy(xt0, xt1, yt, xb0, xb1, yb, k, ry, c1, c2) {
    var tw = (xt1 - xt0) / k, bw = (xb1 - xb0) / k, i,
      arc = 'a' + n(bw / 2) + ' ' + ry + ' 0 0 1 ' + n(-bw) + ' 0',
      all = 'M' + xt0 + ' ' + yt + 'H' + xt1 + 'L' + xb1 + ' ' + yb, stripes = '', val = 'M' + xb1 + ' ' + yb;
    for (i = 0; i < k; i++) { all += arc; val += arc; }
    for (i = 1; i < k; i += 2) stripes += 'M' + n(xt0 + i * tw) + ' ' + yt + 'h' + n(tw) + 'L' + n(xb0 + (i + 1) * bw) + ' ' + yb + arc + 'z';
    return f(all + 'z', c1) + f(stripes, c2) + sh(val + 'z', 0.12);
  }
  var HEAD = '<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round" ';
  function col(body) { return HEAD + 'stroke="none">' + body + '</svg>'; }
  function mono(body, w) { return HEAD + 'stroke="currentColor" stroke-width="' + (w || 5) + '">' + body + '</svg>'; }
  var CC = ' fill="currentColor"';

  var I = {};

  /* ==================================================================== *
   * 1. Full-colour item icons
   * ==================================================================== */

  /* ---- ingredients ---- */
  var LEMON = 'M-19.5 0c0-2 2-3.2 4.2-3.6C-12.5-10-6.5-13.5 0-13.5S12.5-10 15.3-3.6c2.2.4 4.2 1.6 4.2 3.6s-2 3.2-4.2 3.6C12.5 10 6.5 13.5 0 13.5S-12.5 10-15.3 3.6C-17.5 3.2-19.5 2-19.5 0z';
  I.lemon = col(
    p('M39 18.5C39.5 10.5 34 5 25 5.5c-.5 8 4.5 13.5 14 13z', G) +
    l('M36 15.5q-3.5-4.5-7.5-6.5', GD, 2) +
    g('translate(23 28) rotate(-30)', o(LEMON, Y,
      f('M-15.3 3.6C-12.5 10-6.5 13.5 0 13.5S12.5 10 15.3 3.6C11 8 6 9.5 0 9.5S-11 8-15.3 3.6z', YD) +
      hi('M-9-7q4-2.5 9-2.5'))));

  I.lemonSlice = col(
    disc(24, 24, 19.5, Y, YD, 3) + cf(23.5, 23.5, 14, YP) + cf(23.5, 23.5, 11.5, Y) +
    l('M23.5 12v23M13.5 17.8l20 11.5M13.5 29.2l20-11.5', YP, 2.5) + cf(23.5, 23.5, 2.2, YP) + hi('M8.6 18A16 16 0 0 1 18 8.6', 2, 0.6));

  I.sugar = col(
    p('M17.5 14l-4-8c3.5 1.6 7 1.6 10.5 0 3.5 1.6 7 1.6 10.5 0l-4 8z', WS) +
    o('M17 13.5C9.5 18 6 26 6 33c0 7 5.5 10.5 18 10.5S42 40 42 33c0-7-3.5-15-11-19.5z', W,
      sh('M31 13.5c7.5 4.5 11 12.5 11 19.5 0 7-5.5 10.5-18 10.5 9-1 13-4.5 13-11 0-7-2.5-14-6-19z') +
      rf(15, 22.5, 18, 13.5, 3.5, B) + f('M24 25l4.2 4.2-4.2 4.2-4.2-4.2z', W)) +
    l('M16.5 13.7h15'));

  I.ice = col(
    f('M24 5.5l16.5 9-16.5 9-16.5-9z', SPP) +
    f('M7.5 14.5l16.5 9v19l-16.5-9z', A.tint(S, 0.5)) +
    f('M24 23.5l16.5-9v19l-16.5 9z', S) +
    l('M7.5 14.5l16.5 9 16.5-9M24 23.5v19', W, 2.5, 0.9) +
    hi('M12.5 23v6', 2.5, 0.9) + hi('M35.5 21.5v3', 2.5, 0.5) +
    l('M24 5.5l16.5 9v19l-16.5 9-16.5-9v-19z'));

  I.cup = col(mv(0, -1.5,
    o('M11 14.5h26l-3 25.4a3.5 3.5 0 0 1-3.5 3.1h-13a3.5 3.5 0 0 1-3.5-3.1z', W,
      f('M11.9 22h24.2l-1.1 9H13z', C) +
      sh('M30.5 14.5H37l-3 25.4a3.5 3.5 0 0 1-3.5 3.1h-3.5q2.6-.5 3-3.1z')) +
    r(7.5, 8, 33, 6.5, 2.5, W)));

  /* ---- money and rating ---- */
  /* deep-gold rim so the coin still reads on lemon buttons and chips */
  I.coin = col(
    disc(24, 24, 18.5, YD, YDD, 2.4) + cf(24, 24, 12.4, Y) + rf(21.7, 17.6, 4.6, 12.8, 2.3, YD) +
    hi('M9.8 19.2a15 15 0 0 1 9.4-9.4', 2.2, 0.8));

  I.cash = col(
    g('rotate(9 25 19)', r(7, 9, 36, 20, 3, GD)) +
    g('rotate(-7 23 28)', o('M7.5 17.5h31a3 3 0 0 1 3 3v15a3 3 0 0 1-3 3h-31a3 3 0 0 1-3-3v-15a3 3 0 0 1 3-3z', G,
      f('M4.5 33.5h37v2a3 3 0 0 1-3 3h-31a3 3 0 0 1-3-3z', GD) + cf(23, 28, 5.5, GP) + rf(21.6, 24.5, 2.8, 7, 1.4, GD) +
      cf(10.5, 28, 1.9, GP) + cf(35.5, 28, 1.9, GP) + hi('M8.5 21.5h6', 2.4, 0.7))));

  var STAR = burst(24, 25.5, 5, 19.5, 10.2);
  I.star = col(f(STAR, YD) + g('translate(3.1 3.4) scale(.8)', f(STAR, Y)) + hi('M14.5 21.5l4.7-.6 1.6-3.6') + l(STAR));

  var HEART = 'M24 14.5C21 8 13 6 8.5 10.5 3 16 5 24 11 30l13 12.5L37 30c6-6 8-14 2.5-19.5C35 6 27 8 24 14.5z';
  I.heart = col(mv(0, -1, f(HEART, CD) + g('translate(2 2) scale(.86)', f(HEART, C)) + hi('M10.5 18q-.5-4 3-6') + l(HEART)));

  /* ---- weather ---- */
  I.sun = col(p(burst(24, 24, 8, 20.5, 14.2), YD) + disc(24, 24, 11.5, Y, YD, 2.4) + hi('M17.5 22.5a6.5 6.5 0 0 1 5-5'));

  var CLOUD = 'M13 37.5a7.5 7.5 0 0 1-1.6-14.8 11 11 0 0 1 21.2-2.9A9 9 0 0 1 35 37.5z';
  I.cloud = col(o(CLOUD, W, f('M5.8 32A7.5 7.5 0 0 0 13 37.5h22a9 9 0 0 0 6.1-5.5Q35 34.5 24 34.5T5.8 32z', WS)));

  var RC = 'M13.5 27.5a6.5 6.5 0 0 1-1.3-12.9 9.5 9.5 0 0 1 18.3-2.4A7.8 7.8 0 0 1 33.5 27.5z',
    RCS = 'M7.3 23.5a6.5 6.5 0 0 0 6.2 4h20a7.8 7.8 0 0 0 5.2-4Q33 25 23.5 25T7.3 23.5z';
  I.rain = col(mv(0.7, -1,
    o(RC, T, f(RCS, TD)) +
    tube('M14.5 33.5l-2 5.5M24 35.5l-2 5.5M33.5 33.5l-2 5.5', S, 2.5)));

  I.storm = col(mv(0.7, -1.5,
    o(RC, TD, f(RCS, TDD)) +
    p('M27.5 18L15 33.5h7.5L19 46l16.5-18.5h-8l4.5-9.5z', Y)));

  I.heat = col(p(burst(24, 24, 10, 20.5, 14.8), C) + disc(24, 24, 11.5, YD, YDD, 2.4) + hi('M17.5 22.5a6.5 6.5 0 0 1 5-5'));

  I.thermometer = col(
    p('M17.5 10a5.5 5.5 0 0 1 11 0v15.4a10 10 0 1 1-11 0z', W) +
    cf(23, 33.8, 6, C) + l('M23 33.5V16.5', C, 4.4) + cf(20.8, 31.6, 1.7, W, 0.85) +
    l('M34.5 10.5H40M34.5 17.5H38M34.5 24.5H40'));

  /* ---- upgrades ---- */
  I.pitcher = col(mv(-2, -1.5,
    tube('M33.5 15h4a5 5 0 0 1 5 5v5.5a5 5 0 0 1-5 5H33', S, 2.5) +
    o('M7 8.5h27l-1.7 30a4.5 4.5 0 0 1-4.5 4.2H17.2a4.5 4.5 0 0 1-4.5-4.2L11.5 16z', SP,
      f('M11.7 19.5h21.7l-1.1 19a4.5 4.5 0 0 1-4.5 4.2H17.2a4.5 4.5 0 0 1-4.5-4.2z', Y) +
      sh('M28 19.5h5.4l-1.1 19a4.5 4.5 0 0 1-4.5 4.2h-3q3-.7 3.2-4.2z') +
      hi('M17 24.5v11'))));

  I.juicer = col(
    p('M40 4.5c-2 2.7-3 4.4-3 5.8a3 3 0 0 0 6 0c0-1.4-1-3.1-3-5.8z', Y) +
    o('M12 26c0-7.5 4-13.5 9.5-15.2.4-2.2 1.3-3.3 2.5-3.3s2.1 1.1 2.5 3.3C32 12.5 36 18.5 36 26z', Y,
      f('M29.5 12.6c4 2.6 6.5 7.6 6.5 13.4h-5.5c0-5-.3-9.4-1-13.4z', YD) + hi('M16.5 21.5q1-4.5 4.3-6.8')) +
    o('M4.5 25.5h39l-3.5 11.7a6.5 6.5 0 0 1-6.2 4.6H14.2a6.5 6.5 0 0 1-6.2-4.6z', S,
      f('M6.9 33.5h34.2l-1.1 3.7a6.5 6.5 0 0 1-6.2 4.6H14.2a6.5 6.5 0 0 1-6.2-4.6z', SD) + hi('M10.5 30h9')));

  I.cooler = col(
    l('M12.5 13v-2.5a4.5 4.5 0 0 1 4.5-4.5h14a4.5 4.5 0 0 1 4.5 4.5V13') +
    o('M10 19.5h28a4 4 0 0 1 4 4V38a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V23.5a4 4 0 0 1 4-4z', S,
      f('M6 35.5h36V38a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z', SD) +
      l('M24 24.5v10M19.7 27l8.6 5M19.7 32l8.6-5', W, 2.5) + hi('M10.5 25.5v6', 2.5, 0.6)) +
    r(4.5, 12.5, 39, 8.5, 3, W));

  I.stand = col(
    l('M10 18v10M38 18v10', K, 3.5) +
    r(6.5, 30, 35, 13.5, 2.5, O) + l('M8.5 36.5h31', OD, 2) + cf(24, 36.7, 3.8, Y) +
    r(4.5, 26.5, 39, 5.5, 2, OP) +
    canopy(9, 39, 5.5, 4.5, 43.5, 15, 4, 4.5, C, W));

  I.awning = col(
    l('M8 28v15M40 28v15', K, 3.5) + l('M4.5 43.5h7M36.5 43.5h7') +
    canopy(10.5, 37.5, 10, 4, 44, 25, 4, 5, C, W) +
    r(7, 6, 34, 5.5, 2.75, T));

  I.sign = col(
    r(21.5, 24, 5, 20, 1.5, OD) +
    g('rotate(-4 24 17)', o('M9.5 6h29a3.5 3.5 0 0 1 3.5 3.5v15a3.5 3.5 0 0 1-3.5 3.5h-29A3.5 3.5 0 0 1 6 24.5v-15A3.5 3.5 0 0 1 9.5 6z', O,
      f('M6 22.5h36v2a3.5 3.5 0 0 1-3.5 3.5h-29A3.5 3.5 0 0 1 6 24.5z', OD) +
      cf(16.5, 16, 5.2, Y) + l('M26 13.5h10M26 19.5h6.5', W, 3))));

  I.tipjar = col(
    c(24, 7.5, 4.5, Y) +
    o('M13.5 21c-2.5 2-4 4-4 7.5V39a4.5 4.5 0 0 0 4.5 4.5h20a4.5 4.5 0 0 0 4.5-4.5V28.5c0-3.5-1.5-5.5-4-7.5z', SP,
      cf(18, 38, 4.6, YD) + cf(17.5, 37.5, 3.4, Y) + cf(29.5, 38.5, 4.6, YD) + cf(29, 38, 3.4, Y) +
      cf(24, 32.5, 4.6, YD) + cf(23.5, 32, 3.4, Y) + hi('M14 28.5v6', 2.5, 0.9)) +
    r(12.5, 15, 23, 6, 2.5, SP));

  I.helper = col(mv(0, -1.5,
    o('M7.5 44c0-9 6-14.5 16.5-14.5S40.5 35 40.5 44z', G, f('M18.5 44v-8.5a2.5 2.5 0 0 1 2.5-2.5h6a2.5 2.5 0 0 1 2.5 2.5V44z', W) + cf(24, 39, 2.3, Y) + sh('M33 31.5c5 2.5 7.5 7 7.5 12.5h-6c0-5-.5-9-1.5-12.5z')) +
    c(24, 19.5, 9.5, SKIN) + cf(20.5, 22, 1.5, K) + cf(27.5, 22, 1.5, K) + l('M21 25.3q3 2.4 6 0', K, 2.4) +
    p('M13.5 18a10.5 10.5 0 0 1 21 0z', C) + l('M33 18h6.5')));

  I.speaker = col(
    o('M16 4.5h16a5 5 0 0 1 5 5v29a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5v-29a5 5 0 0 1 5-5z', V,
      sh('M31 4.5h1a5 5 0 0 1 5 5v29a5 5 0 0 1-5 5h-1z', 0.25) + hi('M15.5 9.5v9', 2.5, 0.45)) +
    c(24, 30, 7.5, T) + cf(24, 30, 3, K) + c(24, 13.5, 3.2, T));

  I.bell = col(
    l('M5.5 16q-2 4.5-.5 9M42.5 9.5q3 3.5 3 8') +
    g('rotate(-10 24 24)',
      c(24, 39.5, 3.8, YD) + c(24, 7, 2.6, YD) +
      o('M24 8c-7.5 0-11.5 5.5-11.5 12.5v7L8 34.5V37h32v-2.5l-4.5-7v-7C35.5 13.5 31.5 8 24 8z', Y,
        f('M29 9c4.5 2 6.5 6.5 6.5 11.5v7l4.5 7V37H30.5v-2.5c1-2 1.5-4.5 1.5-7v-7c0-5-1-8.5-3-11.5z', YD) +
        hi('M17 19q.5-4.5 3.5-6.5'))));

  /* ---- places and menus ---- */
  I.map = col(
    o('M5.5 12.5l12-4.5 13 4.5 12-4.5v27.5l-12 4.5-13-4.5-12 4.5z', A.tint(G, 0.8),
      f('M17.5 8l13 4.5V40l-13-4.5z', A.tint(G, 0.45)) + hi('M9.5 17v8', 2.4, 0.8)) +
    p('M33 30.5c-5-5.3-7-8.8-7-11.8a7 7 0 0 1 14 0c0 3-2 6.5-7 11.8z', C) + cf(33, 18.7, 2.5, W));

  I.shop = col(
    o('M10 17h28a2 2 0 0 1 2 2v22.5a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V19a2 2 0 0 1 2-2z', YP, sh('M35 17h3a2 2 0 0 1 2 2v22.5a2 2 0 0 1-2 2h-3z', 0.12)) +
    r(26.5, 28, 8.5, 15.5, 1.5, O) + r(12.5, 28, 9.5, 8.5, 1.5, SP) + hi('M15 30.5v3.5', 2.2, 0.9) +
    canopy(8.5, 39.5, 5, 4.5, 43.5, 15.5, 4, 4.5, S, W));

  I.trophy = col(
    tube('M13.5 11H9a2 2 0 0 0-2 2v1.5a7 7 0 0 0 7 7M34.5 11H39a2 2 0 0 1 2 2v1.5a7 7 0 0 1-7 7', YD, 2.5) +
    p('M21.5 27h5v9h-5z', YD) + r(14.5, 35.5, 19, 8, 2.5, O) +
    o('M13.5 6h21v12a10.5 10.5 0 0 1-21 0z', Y, f('M29.5 6h5v12a10.5 10.5 0 0 1-10.5 10.5c3.5-1.5 5.5-5 5.5-10.5z', YD) + hi('M18 10.5v8')));

  I.clock = col(
    disc(24, 24, 19.5, S, SD, 3) + cf(23.5, 23.5, 13, W) +
    l('M23.5 13.5v1.5M33.5 23.5H32M23.5 33.5V32M13.5 23.5H15', T, 2.5) +
    l('M23.5 16v7.5l5.5 3.5', K, 3.5));

  I.people = col(mv(0, -1.5,
    c(16, 14.5, 7, SKIN2) + p('M4.5 38.5c0-8 4.5-13 11.5-13s11.5 5 11.5 13z', S) +
    c(30.5, 21, 8, SKIN) + o('M17 43.5c0-9 5.5-14.5 13.5-14.5S44 34.5 44 43.5z', C, sh('M37 30.5c4.5 2.5 7 7 7 13h-5.5c0-5-.5-9.5-1.5-13z'))));

  I.tag = col(
    g('rotate(45 24 24)', o('M21 13h16.5a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H21L8.3 26.1a3 3 0 0 1 0-4.2z', C,
      f('M12.5 30h28v2a3 3 0 0 1-3 3H21l-8.5-5z', CD) + l('M26 20.5h9.5M26 26.5h6', W, 3)) +
      cf(16.5, 24, 3.4, W)) +
    l('M18.5 18.5C13.5 15 9.5 11.5 7 5', K, 2.5));

  I.recipe = col(
    r(8, 7.5, 32, 36.5, 4, O) + r(12.5, 12.5, 23, 27.5, 2, W) + r(17.5, 3.5, 13, 8.5, 2.5, T) +
    cf(18.5, 22, 3.6, Y) + l('M25.5 20.5h6M25.5 24.5h4M16.5 30.5h15M16.5 35h10', TD, 2.5));

  I.newspaper = col(
    r(29, 15, 14.5, 25.5, 3.5, WS) + r(4.5, 8.5, 32, 31.5, 3.5, W) +
    l('M10.5 15.5h20', K, 4) + rf(9, 21, 10, 9, 1.5, S) +
    l('M23.5 22.5h7M23.5 28h7M10.5 34.5h20', TD, 2.5));

  I.calendar = col(
    o('M10.5 9h27a4 4 0 0 1 4 4v25.5a4 4 0 0 1-4 4h-27a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4z', W,
      f('M6.5 19.5V13a4 4 0 0 1 4-4h27a4 4 0 0 1 4 4v6.5z', C) + f('M6.5 37.5h35v1a4 4 0 0 1-4 4h-27a4 4 0 0 1-4-4z', WS) +
      cf(15, 26.5, 2.3, T) + cf(24, 26.5, 2.3, T) + cf(33, 26.5, 2.3, T) + cf(15, 33.5, 2.3, T) + cf(24, 33.5, 2.3, T) + cf(33, 33.5, 3.4, C)) +
    l('M15.5 5v8M32.5 5v8', K, 4));

  I.gift = col(
    p('M24 14c-2.5-7-8-10.5-11.5-8s-1 8 11.5 8zM24 14c2.5-7 8-10.5 11.5-8s1 8-11.5 8z', Y) +
    o('M8 21h32v19a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z', B, rf(20.5, 21, 7, 22, 0, Y) + sh('M34 21h6v19a3 3 0 0 1-3 3h-3z')) +
    o('M8 13.5h32a2.5 2.5 0 0 1 2.5 2.5v4a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 20v-4A2.5 2.5 0 0 1 8 13.5z', B, rf(20.5, 13.5, 7, 9, 0, Y) + hi('M9.5 17h6', 2.4, 0.7)));

  I.chart = col(mv(0, -1.5,
    r(6.5, 27, 9, 15.5, 2, S) + r(19.5, 18, 9, 24.5, 2, G) + r(32.5, 8, 9, 34.5, 2, Y) +
    rf(12, 28.5, 2, 14, 0, K, 0.16) + rf(25, 19.5, 2, 23, 0, K, 0.16) + rf(38, 9.5, 2, 33, 0, K, 0.16) +
    l('M4.5 43h39')));

  var DROP = 'M24 5C17 14 11.5 21 11.5 29a12.5 12.5 0 0 0 25 0C36.5 21 31 14 24 5z';
  I.drop = col(o(DROP, S, f('M31 14.5c3.5 5 5.5 9.5 5.5 14.5a12.5 12.5 0 0 1-18 11.2c7 .5 12.5-4.5 12.5-11.2 0-4.5-1-8.5-3-12z', SD) + hi('M17 28a7 7 0 0 0 3 6.5')));

  I.fire = col(
    o('M26 4c1.5 7-4 10-6 14.5-1.5-1.5-2-3.5-2-6C12.5 16.5 9 22.5 9 29a15 15 0 0 0 30 0c0-9.5-6-17-13-25z', C,
      f('M33.5 15c3.5 4.6 5.5 9.2 5.5 14a15 15 0 0 1-15 15c6.5-1.5 10.5-7 10.5-13.5 0-5.5-.3-10.5-1-15.5z', CD) + hi('M13.5 28.5q.3-3.8 2.5-7', 2.4, 0.55)) +
    f('M24.5 23c.5 4-3 5.5-4 8-.6-.8-1-1.6-1-2.8-2 1.8-3 4-3 6.3a7.5 7.5 0 0 0 15 0c0-4-3.5-8-7-11.5z', Y));

  /* ---- locations: one landmark each, on a strip of ground ---- */
  function ground(fill) { return r(3.5, 39, 41, 6, 3, fill); }
  I.locStreet = col(
    r(30.5, 7.5, 5.5, 10, 1, OD) + r(11.5, 19, 25, 21, 0, W) + rf(32, 20.5, 3, 18, 0, K, 0.12) + r(20.5, 27, 7, 13, 1.2, O) +
    o('M5.5 21.5L24 5.5l18.5 16z', C, hi('M13.5 18.5l8.5-7.4', 2.4, 0.5)) + ground(G));

  I.locPark = col(
    r(21.5, 25, 5, 15, 1, O) +
    o('M16 29a8 8 0 0 1-2-15.6 10 10 0 0 1 20 0A8 8 0 0 1 32 29z', G,
      f('M33.9 13.2A8 8 0 0 1 32 29H16a8 8 0 0 1-6.5-3.3c7.5 1.8 20.5.3 24.4-12.5z', GD) + hi('M17.5 14.5a7 7 0 0 1 5-5')) +
    ground(G) + cf(10, 42, 1.4, W) + cf(37, 42, 1.4, Y));

  I.locBeach = col(
    g('rotate(-14 24 24)', l('M24 14v27', K, 3.5) +
      o('M5 23.5C6 12.5 14 6 24 6s18 6.5 19 17.5z', C, f('M24 6c-4.5 3-7 9.5-7.5 17.5h15C31 15.5 28.5 9 24 6z', W) + sh('M34 9c5 3 8.3 8 9 14.5h-6.5c-.3-5.3-1.1-10.3-2.5-14.5z', 0.14)) + c(24, 5.5, 1.5, Y)) +
    ground(SAND) + cf(11, 42, 1.4, W) + cf(37, 42, 1.4, C));

  I.locDowntown = col(
    r(6.5, 18, 13, 22, 1.5, S) + r(28.5, 13, 13, 27, 1.5, SD) +
    o('M18.5 5h11A1.5 1.5 0 0 1 31 6.5V40H17V6.5A1.5 1.5 0 0 1 18.5 5z', V, sh('M27.5 5h2A1.5 1.5 0 0 1 31 6.5V40h-3.5z', 0.22)) +
    f('M20 10.5h6v4h-6zM20 18.5h6v4h-6zM20 26.5h6v4h-6zM9.5 23.5h5v4h-5zM9.5 31h5v4h-5zM33.5 18.5h5v4h-5zM33.5 26h5v4h-5z', Y) +
    ground(T));

  I.locCarnival = col(                                         // the big wheel: gondolas round a rim, on its A-frame
    c(24, 18.5, 12.5, VP) +
    c(24, 6, 3.2, C) + c(34.8, 12.2, 3.2, Y) + c(34.8, 24.8, 3.2, S) + c(24, 31, 3.2, G) + c(13.2, 24.8, 3.2, B) + c(13.2, 12.2, 3.2, OR) +
    l('M24 18.5L15.5 40M24 18.5L32.5 40') + c(24, 18.5, 3, Y) + ground(V));

  /* ---- customer moods ---- */
  var EYES = l('M16.5 19v3.5M30.5 19v3.5', K, 4.2),
    GRIN = p('M14 27.5h19a9.5 9.5 0 0 1-19 0z', K) + f('M18.5 34a6 6 0 0 1 10 0 9.3 9.3 0 0 1-10 0z', C);
  function face(fill, shade, bits) { return col(disc(24, 24, 19.5, fill, shade, 3.2) + bits); }
  var MINI = 'M0 2.8C-.9.4-4.5-.5-5.5 2.2c-1 2.8 2 5.3 5.5 7.8 3.5-2.5 6.5-5 5.5-7.8C4.5-.5.9.4 0 2.8z';
  I.faceHappy = face(Y, YD, EYES + GRIN);
  I.faceLove = face(Y, YD, g('translate(16 15.5)', f(MINI, B)) + g('translate(31 15.5)', f(MINI, B)) + GRIN);
  I.faceMeh = face(Y, YD, EYES + l('M16 31.5h15', K, 3.5));
  I.faceSad = face(S, SD, l('M12.5 17.5l6-2.5M34.5 17.5l-6-2.5') + l('M16.5 21.5v3M30.5 21.5v3', K, 4.2) +
    l('M16 34.5q7.5-6.5 15 0', K, 3.5) + f('M33 26.5c1.8 2.5 2.7 4 2.7 5.3a2.7 2.7 0 0 1-5.4 0c0-1.3.9-2.8 2.7-5.3z', W));
  I.faceAngry = face(C, CD, l('M12.5 14.5l7 4M34.5 14.5l-7 4', K, 3.5) + l('M16.5 22v3M30.5 22v3', K, 4.2) +
    l('M16.5 35q7-5.5 14 0', K, 3.5));

  /* ---- rewards ---- */
  I.medal = col(
    p('M10.5 4.5H20l6.5 15H17z', SD) + p('M37.5 4.5H28l-6.5 15H31z', S) +
    disc(24, 31, 12.5, Y, YD, 2.6) + g('translate(13.7 20.3) scale(.42)', f(STAR, YD)));

  /** four-point twinkle: radius R, k = how fat the waist is */
  function spark(x, y, R, k) {
    return 'M' + x + ' ' + n(y - R) + 'Q' + n(x + k) + ' ' + n(y - k) + ' ' + n(x + R) + ' ' + y + 'Q' + n(x + k) + ' ' + n(y + k) + ' ' + x + ' ' + n(y + R) +
      'Q' + n(x - k) + ' ' + n(y + k) + ' ' + n(x - R) + ' ' + y + 'Q' + n(x - k) + ' ' + n(y - k) + ' ' + x + ' ' + n(y - R) + 'z';
  }
  I.sparkle = col(
    o(spark(20, 25.5, 16.5, 4.6), Y, f('M36.5 25.5Q24.6 30.1 20 42 22.8 28.3 36.5 25.5z', YD) + hi('M13.5 23.5q3.5-1.8 5-5.5', 2.2)) +
    p(spark(37.5, 11, 7.5, 2.7), W) + p(spark(38, 37.5, 6, 2.3), Y));

  /* ---- regulars and Dex the Dealer ---- */
  var FLAME = 'M24 4.5c2 6.5 9.5 10 12.5 17.5 3.5 9-2 21.5-12.5 21.5S8 35 11.5 26c1.5-4 4.5-6 5.5-10 2 2.5 2.5 5 2 7.5 4-3.5 6.5-11 5-19z';
  I.flame = col(o(FLAME, OR,
    f('M36.5 22c3.5 9-2 21.5-12.5 21.5 6.5-2 9.5-8 9.5-14 0-3-1-5-2.5-8 2.5 0 4.5.2 5.5.5z', ORD) +
    f('M24 21.5c4 4.5 7.5 8.5 7.5 13.5a7.5 7.5 0 0 1-15 0c0-4.5 4-8.5 7.5-13.5z', Y) +
    f('M24 31c1.8 2 3 3.6 3 5.2a3 3 0 0 1-6 0c0-1.6 1.2-3.2 3-5.2z', W, 0.85) + hi('M14 29q.5-3 2.5-5', 2.2)));

  var SHIELD = 'M24 4.5L40.5 10v12c0 10.5-7 18-16.5 21.5C14.5 40 7.5 32.5 7.5 22V10z';
  I.shield = col(o(SHIELD, S, f('M24 4.5L40.5 10v12c0 10.5-7 18-16.5 21.5z', SD) + hi('M12 13.5v8.5', 2.5, 0.6)) +
    g('translate(12 9.5) scale(.5)', '<path d="' + HEART + '" fill="' + B + '" stroke-width="5"/>') + hi('M16.5 17.5q.5-2 2.5-3', 2));

  I.regular = col(mv(0, -1, f(HEART, BD) + g('translate(2 2) scale(.86)', f(HEART, B)) +
    cf(24, 20, 4.3, W) + f('M15.5 33.5c0-5.3 3.8-8.5 8.5-8.5s8.5 3.2 8.5 8.5z', W) + hi('M10.5 18q-.5-4 3-6') + l(HEART)));

  var DXS = '#d9a273', DXV = A.shade(V, 0.25);   // Dex: his own skin tone, a deeper violet suit
  I.dealer = col(
    o('M6.5 45.5c.5-7.5 5.5-12 12.5-13.5h10c7 1.5 12 6 12.5 13.5z', DXV, f('M19 32l5 7.5 5-7.5z', W) + f('M33.5 33.5c4.5 2.5 7 6.5 7.5 12h-5.5c0-4.5-.5-8.5-2-12z', K, 0.18)) +
    l('M17.5 34.5q6.5 6 13 0', Y, 3) + c(24, 39.5, 2.6, Y) +
    disc(24, 19.5, 13.5, DXS, A.shade(DXS, 0.3), 2.6) +
    p('M11 13.5C10 6.5 16 2.5 23.5 2.5c7.5 0 13 3 14 8.5-2.2-1.2-5-1.5-7.5-.8-4-1.6-9-1.2-12.5 1-2 1.2-4 2-6.5 2.3z', A.mix(P.royal, K, 0.3)) + hi('M16.5 7.5q3.5-2.6 7.5-2.8', 2, 0.5) +
    p('M11.5 14.5h11v2.5a3.5 3.5 0 0 1-3.5 3.5h-4a3.5 3.5 0 0 1-3.5-3.5zM25.5 14.5h11v2.5a3.5 3.5 0 0 1-3.5 3.5h-4a3.5 3.5 0 0 1-3.5-3.5z', K) +
    l('M14 17.2l3.2-1.4M28 17.2l3.2-1.4', W, 1.7, 0.9) +
    '<path d="M17 24h14c-.8 4.3-3.6 6.5-7 6.5s-6.2-2.2-7-6.5z" fill="' + W + '" stroke-width="2.5"/>' + rf(25, 25, 3, 2.6, 0.6, YD));

  /* ---- the drink: liquid takes currentColor so the UI can tint it per flavor ---- */
  var GLASS = 'M13 15.5h27l-3 24.4a4 4 0 0 1-4 3.6H20a4 4 0 0 1-4-3.6z';
  I.drink = col(
    disc(14, 15.5, 6.2, YP, YD, 2) +
    p(GLASS, W) +
    tube('M29.5 31l5-23', C, 2.5) +
    '<path d="M13.7 21h25.6L37 39.9a4 4 0 0 1-4 3.6H20a4 4 0 0 1-4-3.6z" stroke="none"' + CC + '/>' +
    rf(18.5, 28, 6, 6, 1.5, W, 0.55) + g('rotate(20 29.5 36)', rf(26.5, 33, 6, 6, 1.5, W, 0.55)) +
    sh('M34 21h5.3L37 39.9a4 4 0 0 1-4 3.6h-3q2.8-.6 3.1-3.6z') +
    l(GLASS));

  /* ==================================================================== *
   * 2. Control icons: currentColor only
   * ==================================================================== */
  function gear() {
    var d = '', i, k = 8, st = Math.PI * 2 / k, b;
    function pt(rad, ang) { return n(24 + rad * Math.cos(ang)) + ' ' + n(24 + rad * Math.sin(ang)); }
    for (i = 0; i < k; i++) {
      b = i * st;
      d += (i ? 'L' : 'M') + pt(13.5, b - 0.29) + 'L' + pt(20, b - 0.17) + 'L' + pt(20, b + 0.17) + 'L' + pt(13.5, b + 0.29);
    }
    return d + 'zM24 17.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z';
  }
  var NOTE = '<path d="M17.5 35V12.5l20-4V31"/><ellipse cx="12.5" cy="35.5" rx="5.5" ry="4.5"' + CC + ' stroke="none"/><ellipse cx="32.5" cy="31.5" rx="5.5" ry="4.5"' + CC + ' stroke="none"/>',
    CONE = '<path d="M7.5 19.5h7l9.5-8v25l-9.5-8h-7z"' + CC + ' stroke-width="3.5"/>';

  I.play = mono('<path d="M14 9v30l25-15z"' + CC + '/>');
  I.pause = mono('<path d="M16.5 12v24M31.5 12v24"/>', 8);
  I.fast = mono('<path d="M8 13.5v21L22.5 24zM26 13.5v21L40.5 24z"' + CC + '/>', 4);
  I.plus = mono('<path d="M24 9.5v29M9.5 24h29"/>', 6.5);
  I.minus = mono('<path d="M9.5 24h29"/>', 6.5);
  I.close = mono('<path d="M12 12l24 24M36 12L12 36"/>', 6.5);
  I.check = mono('<path d="M8.5 25.5l10 10 21-22"/>', 6.5);
  I.arrowLeft = mono('<path d="M39 24H10M21.5 11.5L9 24l12.5 12.5"/>', 6);
  I.arrowRight = mono('<path d="M9 24h29M26.5 11.5L39 24 26.5 36.5"/>', 6);
  I.arrowUp = mono('<path d="M24 39V10M11.5 21.5L24 9l12.5 12.5"/>', 6);
  I.arrowDown = mono('<path d="M24 9v29M11.5 26.5L24 39l12.5-12.5"/>', 6);
  I.lock = mono('<path d="M16 21v-6a8 8 0 0 1 16 0v6"/><path fill-rule="evenodd" d="M12.5 20.5h23a3.5 3.5 0 0 1 3.5 3.5v15a3.5 3.5 0 0 1-3.5 3.5h-23A3.5 3.5 0 0 1 9 39V24a3.5 3.5 0 0 1 3.5-3.5zM24 27a3 3 0 0 0-1.8 5.4V36h3.6v-3.6A3 3 0 0 0 24 27z"' + CC + ' stroke="none"/>', 4.5);
  I.gear = mono('<path fill-rule="evenodd" d="' + gear() + '"' + CC + '/>', 2.5);
  I.sound = mono(CONE + '<path d="M31 18a8.5 8.5 0 0 1 0 12M36 12a17 17 0 0 1 0 24"/>', 4.5);
  I.mute = mono(CONE + '<path d="M30.5 18L41 30M41 18L30.5 30"/>', 5);
  I.music = mono(NOTE, 4.5);
  I.musicOff = mono('<g opacity=".5">' + NOTE + '</g><path d="M8 8l32 32"/>', 5);
  I.info = mono('<circle cx="24" cy="24" r="17.5"/><path d="M24 22.5V33" stroke-width="5.5"/><circle cx="24" cy="14.8" r="3.2"' + CC + ' stroke="none"/>', 4.5);
  I.warning = mono('<path d="M24 7.5l18.5 32.5h-37z"/><path d="M24 19v9.5" stroke-width="5"/><circle cx="24" cy="34.5" r="2.9"' + CC + ' stroke="none"/>', 4.5);
  I.home = mono('<path d="M6.5 23.5L24 8l17.5 15.5M12 20.5V40h24V20.5"/><path d="M20.5 40V30.5h7V40"' + CC + ' stroke-width="3"/>', 4.5);
  I.restart = mono('<path d="M39 26a15 15 0 1 1-5-11.2M35.5 6.5V16H26"/>', 5);
  I.trash = mono('<path d="M8.5 13h31M19 12.5V8h10v4.5M12.5 13.5l1.8 25a3.5 3.5 0 0 0 3.5 3.3h12.4a3.5 3.5 0 0 0 3.5-3.3l1.8-25M20 21v12.5M28 21v12.5"/>', 4.5);
  I.menu = mono('<path d="M9 13h30M9 24h30M9 35h30"/>', 6);
  I.hand = mono('<path d="M19 26.5V9.5a3.5 3.5 0 0 1 7 0V21l9 1.6a5 5 0 0 1 4.1 5.2L38.5 34a9.5 9.5 0 0 1-9.5 9h-5a9 9 0 0 1-7.6-4.2L9.5 28a3.3 3.3 0 0 1 5.4-3.7z" fill="currentColor" fill-opacity=".22"/>', 4);

  /* customising and Mom's groceries */
  I.paint = col(
    l('M13 19.5c0-9 22-9 22 0', K, 3) +
    o('M10 19.5h28l-2.6 19a3.5 3.5 0 0 1-3.5 3h-15.8a3.5 3.5 0 0 1-3.5-3z', S, sh('M30 19.5h8l-2.6 19a3.5 3.5 0 0 1-3.5 3h-1.4z')) +
    o('M10 19.5h28v4.5c-3 0-3 5-6 5s-2.5-3-5.5-3-3 6.5-6.5 6.5-3-8-6-8h-4z', V) + hi('M14.5 31v5.5', 2.5, 0.6));
  I.brush = col(g('rotate(40 24 24)',
    o('M21 25h6v15.5a3 3 0 0 1-6 0z', O, sh('M25 25h2v15.5a3 3 0 0 1-2 2.8z')) +
    r(19.5, 20, 9, 6, 1.5, T) +
    o('M19.5 20c0-6 1.5-11 4.5-13.5 3 2.5 4.5 7.5 4.5 13.5z', C, hi('M22.5 17c0-3 .5-5.5 1.5-7', 2, 0.6))));
  I.bag = col(
    o('M33 12l4-6 3 2-3.5 6.5', G) +
    disc(17.5, 13.5, 6.5, Y, YD, 2.5) +
    o('M9 17h30l-2.5 22.5a3 3 0 0 1-3 2.5h-19a3 3 0 0 1-3-2.5z', OP, sh('M31 17h8l-2.5 22.5a3 3 0 0 1-3 2.5h-3.5z')) +
    l('M9.5 22h29', K, 2.5, 0.35) + o('M19.5 29.5c1.8-1.8 4.2-1.2 4.5.8.3-2 2.7-2.6 4.5-.8 1.8 1.8.5 4.6-4.5 8-5-3.4-6.3-6.2-4.5-8z', B));
  I.decor = col(
    l('M11 25.5v5.5M37 25.5v5.5', K, 2.6) + disc(11, 36.5, 5.5, B, BD, 2.2) + disc(37, 36.5, 5.5, G, GD, 2.2) +
    p('M7 10l4 15.5 7.5-13z', C) + p('M18.5 12.8h11L24 30z', Y) + p('M41 10l-4 15.5-7.5-13z', S) +
    l('M4.5 8q19.5 9 39 0'));

  /* the food truck and its campaign */
  I.truck = col(
    o('M7.5 11h24a3 3 0 0 1 3 3v22h-31V14a3 3 0 0 1 3-3z', Y, sh('M27 11h4.5a3 3 0 0 1 3 3v22H27z') + r(8.5, 17.5, 16.5, 9.5, 1.5, SP)) +
    canopy(7, 26.5, 14, 6, 27.5, 19, 3, 2.5, C, W) +
    o('M34.5 19.5h5.2a3 3 0 0 1 2.6 1.6l3.2 6.4V36h-11z', W, f('M36.5 22h3.2l2.6 5.2h-5.8z', SP)) +
    c(13, 36.5, 5.5, TYRE) + cf(13, 36.5, 2.2, T) + c(37, 36.5, 5.5, TYRE) + cf(37, 36.5, 2.2, T) +
    hi('M8 14.5h6', 2.5, 0.8));
  I.pin = col(
    o('M24 43.5c-8.5-9-13.5-15.5-13.5-22a13.5 13.5 0 0 1 27 0c0 6.5-5 13-13.5 22z', C, sh('M30 9.5a13.5 13.5 0 0 1 7.5 12c0 6.5-5 13-13.5 22 4-6 8-13 8-20a14 14 0 0 0-2-14z')) +
    c(24, 21, 5.5, W) + hi('M15.5 16a9.5 9.5 0 0 1 5-5', 2.5, 0.7));
  I.road = col(
    o('M18.5 6h11l13 36.5h-37z', ROAD, sh('M26 6h3.5l13 36.5H33z', 0.16) + l('M24 10.5v4.5M24 20v6M24 31.5v7', W, 3.2)) +
    l('M6 42.5h36.5', K, 3));
  I.fuel = col(
    o('M10.5 10a3.5 3.5 0 0 1 3.5-3.5h11.5a3.5 3.5 0 0 1 3.5 3.5v31.5h-18.5z', C, sh('M24 6.5h1.5a3.5 3.5 0 0 1 3.5 3.5v31.5h-5z') + r(14, 11.5, 11.5, 8.5, 1.5, SP) + hi('M14.5 26v9', 2.4, 0.5)) +
    l('M29 17.5h4a3 3 0 0 1 3 3v13a2.5 2.5 0 0 0 5 0V16.5l-4.5-4.5', K, 3) + l('M7 41.5h25', K, 3));

  /* ---- franchising, Chapter 2, Golden Zest and the perks: real gold, a deeper and warmer yellow than Squeezy's ---- */
  function gold(x, y, rad, t) { return disc(x, y, rad, AU, AUD, t || 2.6) + hi('M' + n(x - rad * 0.62) + ' ' + n(y - rad * 0.12) + 'a' + n(rad * 0.66) + ' ' + n(rad * 0.66) + ' 0 0 1 ' + n(rad * 0.5) + '-' + n(rad * 0.5), 2.2, 0.85); }
  function mini(x, y, s, rot) { return '<path d="M0-5c-2.6 3.6-4 5.6-4 7.5a4 4 0 0 0 8 0c0-1.9-1.4-3.9-4-7.5z" transform="translate(' + x + ' ' + y + ') rotate(' + (rot || 0) + ') scale(' + s + ')" fill="' + Y + '" stroke-width="' + n(3 / s) + '"/>'; }

  I.zest = col(
    g('translate(22.5 27) rotate(-28)', o(LEMON, AU,
      f('M-15.3 3.6C-12.5 10-6.5 13.5 0 13.5S12.5 10 15.3 3.6C11 8 6 9.5 0 9.5S-11 8-15.3 3.6z', AUD) +
      l('M-6-9.5L0 0 6-9.5M0 0v9.5M-15.3-3.6L0 0l15.3-3.6', AUD, 1.6, 0.55) + hi('M-9-7q4-2.5 9-2.5', 2.6, 0.9))) +
    p(spark(38.5, 10.5, 7.5, 2.4), AUP) + p(spark(8, 11, 4.5, 1.6), W));

  I.franchise = col(
    r(24, 11, 20, 14, 2, OP) + canopy(25, 43, 4, 22, 46, 11.5, 3, 3, V, W) +
    o('M8 28h21a2.5 2.5 0 0 1 2.5 2.5V41a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 41V30.5A2.5 2.5 0 0 1 8 28z', O, l('M7.5 36.5h22', OD, 2.4)) +
    canopy(6.5, 30.5, 16.5, 3, 34, 26, 3, 4, C, W) +
    gold(39, 37, 7, 2.2) + cf(39, 37, 2.4, AUP));

  I.chapter2 = col(
    p('M16.5 28L11 44l6-3 4.5 4.5L26 31z', V) + p('M31.5 28L37 44l-6-3-4.5 4.5L22 31z', VD) +
    p(burst(24, 20.5, 14, 18, 15), V) + gold(24, 20.5, 12.5) +
    l('M20.5 15.5v10M27.5 15.5v10', K, 3.8) + l('M17.5 15h13M17.5 26h13', K, 3));

  var CROWN = 'M8.5 36L5.5 15l10.5 9L24 9.5 32 24l10.5-9-3 21z';
  I.crown = col(
    c(5.5, 13.5, 3, AU) + c(24, 8, 3.2, AU) + c(42.5, 13.5, 3, AU) +
    o(CROWN, AU, f('M39.5 36l3-21-6 5.2L35 36z', AUD) + f('M24 9.5L32 24l-8-3.5z', AUP, 0.5) + hi('M11.5 30.5l-1.4-9', 2.4, 0.75)) +
    p('M24 19.5l4 5-4 5-4-5z', B) +
    r(6.5, 34.5, 35, 8, 3, AUD) + cf(15, 38.5, 2.3, C) + cf(24, 38.5, 2.6, S) + cf(33, 38.5, 2.3, G) + hi('M9.5 37.5h2.5', 2, 0.8));

  I.perkBrand = col(
    l('M41.5 15q3.5 7 0 14', K, 3) +
    r(18.5, 26, 6.5, 12, 2.5, K) +
    o('M15 16.5L34 7v30l-19-9.5z', C, f('M23 12.5l4.5-2.2v23.4l-4.5-2.2z', W) + sh('M15 24l19 4.5V37l-19-9.5z')) +
    r(6, 15.5, 10, 13.5, 3, T) +
    '<path d="M34 7a4.5 15 0 1 1 0 30a4.5 15 0 1 1 0-30z" fill="' + CD + '"/>' + cf(33, 22, 2.2, W, 0.8));

  var TAG = 'M21 13h16.5a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H21L8.3 26.1a3 3 0 0 1 0-4.2z';
  I.perkPremium = col(
    g('rotate(45 24 24)', o(TAG, AU, f('M12.5 30h28v2a3 3 0 0 1-3 3H21l-8.5-5z', AUD) + hi('M22.5 16.5h12', 2.4, 0.7)) + cf(16.5, 24, 3.4, W)) +
    l('M18.5 18.5C13.5 15 9.5 11.5 7 5', K, 2.5) + l('M28 34V21.5M23.5 26l4.5-4.5 4.5 4.5', K, 3.2));

  I.perkSeed = col(
    l('M24 17V9.5', GD, 3) + p('M24 11c-1.2-5-6.5-7.5-11-5.5 1.2 4.5 6 6.8 11 5.5z', G) + p('M24 11c1.2-5 6.5-7.5 11-5.5-1.2 4.5-6 6.8-11 5.5z', G) +
    o('M15.5 21.5C9 26.5 6 32 6 36.5c0 5.5 5 7.5 18 7.5s18-2 18-7.5c0-4.5-3-10-9.5-15z', OP,
      sh('M32.5 21.5c6.5 5 9.5 10.5 9.5 15 0 5.5-5 7.5-18 7.5 9.5-.8 13.5-3 13.5-7.5 0-4.5-2.5-10-6-15z') + hi('M11 33q.8-4.5 4-8', 2.4, 0.7)) +
    r(16, 16.5, 16, 6, 3, O) + gold(24, 34, 6.5, 2));

  var STAR2 = burst(28, 25.5, 5, 18, 9.4);
  I.perkFame = col(
    l('M3 17.5h7M1.5 26h9M3 34.5h7', K, 3) +
    f(STAR2, YD) + g('translate(5.6 5.1) scale(.8)', f(STAR2, Y)) + hi('M19.5 21.5l4.4-.6 1.5-3.4') + l(STAR2));

  I.perkCrew = col(
    o('M4.5 45c0-8.5 6-13.5 15.5-13.5S35.5 36.5 35.5 45z', G, f('M15.5 45v-8a2.3 2.3 0 0 1 2.3-2.3h4.4a2.3 2.3 0 0 1 2.3 2.3v8z', W) + sh('M29 32.5c4.5 2.5 6.5 6.5 6.5 12.5h-5.5c0-5-.2-9-1-12.5z')) +
    c(20, 20.5, 9.5, SKIN) + cf(16.5, 22, 1.5, K) + cf(23.5, 22, 1.5, K) + l('M17 25.5q3 2.4 6 0', K, 2.4) +
    p('M9.5 19a10.5 10.5 0 0 1 21 0z', Y) + l('M29 19h6.5') +
    p('M40 4.5l-7.5 14H38l-3.5 12 10-15.5h-5.5l4.5-10.5z', Y));

  I.perkTips = col(
    c(24, 7.5, 4.5, AU) +
    o('M13.5 21c-2.5 2-4 4-4 7.5V39a4.5 4.5 0 0 0 4.5 4.5h20a4.5 4.5 0 0 0 4.5-4.5V28.5c0-3.5-1.5-5.5-4-7.5z', SP,
      sh('M33 21h1.5c2.5 2 4 4 4 7.5V39a4.5 4.5 0 0 1-4.5 4.5h-2q2-1.5 2-4.5V28.5c0-3-.3-5.5-1-7.5z', 0.1) + hi('M13.5 27.5v6', 2.5, 0.9)) +
    r(12.5, 15, 23, 6, 2.5, SP) +
    l('M24.5 33q1 5 4.5 7.5', GD, 3) +                                                         // a lucky four-leaf clover
    cf(20.1, 26.6, 4.6, G) + cf(27.9, 26.6, 4.6, G) + cf(20.1, 34.4, 4.6, G) + cf(27.9, 34.4, 4.6, G) + cf(24, 30.5, 2.2, GD));

  I.perkScout = col(
    r(18.5, 15.5, 11, 9, 2.5, VD) +
    r(10, 6.5, 9, 8.5, 2.5, VD) + r(29, 6.5, 9, 8.5, 2.5, VD) +
    o('M6.5 18a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v13h-16z', V, sh('M18.5 14a4 4 0 0 1 4 4v13h-4z', 0.2)) +
    o('M25.5 18a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v13h-16z', V, sh('M37.5 14a4 4 0 0 1 4 4v13h-4z', 0.2)) +
    c(14.5, 35, 9, SD) + cf(14.5, 35, 5.5, SP) + c(33.5, 35, 9, SD) + cf(33.5, 35, 5.5, SP) +
    hi('M11 33.5a4 4 0 0 1 3-3', 2.2, 0.9) + hi('M30 33.5a4 4 0 0 1 3-3', 2.2, 0.9));

  I.perkWholesale = col(
    disc(14, 19.5, 7.5, Y, YD, 2.6) + disc(26.5, 19, 7.5, Y, YD, 2.6) +
    o('M5.5 25.5h32v15a3 3 0 0 1-3 3h-26a3 3 0 0 1-3-3z', O, l('M5.5 34.5h32', OD, 2.6) + sh('M31.5 25.5h6v15a3 3 0 0 1-3 3h-3z', 0.16) + hi('M9.5 30h5', 2.4, 0.6)) +
    p('M33.5 3.5h8V15h4l-8 10.5-8-10.5h4z', C));

  I.squeeze = col(
    o('M10.5 27.5h27a7.25 7.25 0 0 1 0 14.5h-27a7.25 7.25 0 0 1 0-14.5z', W,
      rf(13, 27.5, 22, 14.5, 0, G) + rf(19.5, 27.5, 9, 14.5, 0, AU) + f('M3.5 36.5h41a7.25 7.25 0 0 1-7 5.5h-27a7.25 7.25 0 0 1-7-5.5z', K, 0.14)) +
    p('M24 27l-4.5-6h9z', K) +
    g('translate(24 12) rotate(-12) scale(.74 .68)', f(LEMON, Y) +
      f('M-15.3 3.6C-12.5 10-6.5 13.5 0 13.5S12.5 10 15.3 3.6C11 8 6 9.5 0 9.5S-11 8-15.3 3.6z', YD) + hi('M-9-7q4-2.5 9-2.5', 3.4, 0.8) +
      '<path d="' + LEMON + '" stroke-width="4.2"/>'));

  /* ---- the welcome back ---- */
  I.moneybag = col(
    o('M17.5 15C10 20.5 6 27.5 6 33.5 6 40 11.5 43.5 24 43.5S42 40 42 33.5c0-6-4-13-11.5-18.5z', G,
      f('M34 18.5c4.5 4.5 8 10 8 15 0 6.5-5.5 10-18 10 9-1.5 13.5-5 13.5-10.5 0-5-1.5-9.5-3.5-14.5z', GD) + hi('M12 30q1.5-6 6.5-10.5', 2.4, 0.7)) +
    p('M15.5 5.5c3.5 2.5 13.5 2.5 17 0L29 15H19z', G) + r(16.5, 13, 15, 4.5, 2.2, Y) +
    disc(24, 31.5, 7, Y, YD, 2.2) + rf(22.8, 27.8, 2.4, 7.4, 1.2, YD));

  /* ---- the five limited items (core.js ITEMS AND BELL contract) and the golden bell ---- */
  I.megaphone = col(                                           // Brass Megaphone (common)
    l('M39.5 16.5q3.5 7.5 0 15', K, 3) + l('M43.5 13q4.5 11 0 22', K, 3) +
    g('rotate(-14 22 24)',
      o('M15.5 27l-2.4 9.3a2.6 2.6 0 0 0 2.5 3.2h2.6a2.6 2.6 0 0 0 2.5-2l2.3-9.1z', C, f('M19 29l-2.3 10.5h1.5a2.6 2.6 0 0 0 2.5-2l2.3-9.1z', CD)) +
      r(3.5, 19.5, 7, 9, 2.5, TYRE) +
      o('M9.5 19.5L31 9.5v29L9.5 28.5z', AU, f('M9.5 25.5L31 31.5v7L9.5 28.5z', AUD) + hi('M13.5 20.5l13.5-6.3', 2.4, 0.85)) +
      '<ellipse cx="31.5" cy="24" rx="5" ry="15" fill="' + AU + '"/>' + '<ellipse cx="32.4" cy="24" rx="2.4" ry="10.5" fill="' + AUD + '" stroke="none"/>' +
      hi('M29.5 13q-1.6 4-1.6 8', 2, 0.85)));

  I.chime = col(                                               // Sweet Wind Chime (common)
    l('M24 3.5v6', K, 2.6) +
    r(9, 17, 7, 18.5, 3.5, SP) + r(32, 17, 7, 14, 3.5, SP) + hi('M12.5 21.5v9M35.5 21.5v5', 2.2, 0.9) +
    l('M24 16.5v9', K, 2.6) + c(24, 28.5, 3.2, Y) + l('M24 31.5v2.5', K, 2.6) +
    g('translate(24 39.5) scale(.34) translate(-24 -26)', '<path d="' + HEART + '" fill="' + C + '" stroke-width="8.8"/>') +
    o('M7 17.5c0-5 7.5-8.5 17-8.5s17 3.5 17 8.5z', B, f('M31.5 9.8c5.5 1.3 9.5 4 9.5 7.7h-6.5c0-3-.8-5.5-3-7.7z', BD) + hi('M12.5 14q4.5-2.4 10-2.6', 2.2, 0.8)) +
    p(spark(41.5, 35, 5, 1.7), Y));

  function wedge(x0, x1) { return 'M24 6L' + x0 + ' 25.5q3.25 4.2 6.5 0z'; }
  var BROLLY = 'M4.5 25.5C5 14 13.5 6 24 6S43 14 43.5 25.5q-3.25 4.2-6.5 0q-3.25 4.2-6.5 0q-3.25 4.2-6.5 0q-3.25 4.2-6.5 0q-3.25 4.2-6.5 0q-3.25 4.2-6.5 0z';
  I.rainbowUmbrella = col(                                     // Rainbow Umbrella (rare)
    tube('M24 26v12.5a4.2 4.2 0 0 1-8.4 0', O, 3) +
    f('M24 6C13.5 6 5 14 4.5 25.5q3.25 4.2 6.5 0z', C) + f(wedge(11, 17.5), OR) + f(wedge(17.5, 24), Y) +
    f(wedge(24, 30.5), G) + f(wedge(30.5, 37), S) + f('M24 6L37 25.5q3.25 4.2 6.5 0C43 14 34.5 6 24 6z', V) +
    l('M24 6L11 25.5M24 6L17.5 25.5M24 6v19.5M24 6L30.5 25.5M24 6L37 25.5', K, 1.6, 0.4) +
    hi('M9.5 19q2.5-7.5 10-11', 2.6, 0.8) + l(BROLLY) + c(24, 4, 2.2, Y) +
    p(spark(41.5, 37.5, 5, 1.6), Y) + p(spark(7, 38, 3.5, 1.3), W));

  I.bracelet = col(                                            // Friendship Bracelet (epic)
    '<ellipse cx="24" cy="20" rx="16.5" ry="10.5" transform="rotate(-12 24 20)" stroke-width="12.5"/>' +
    '<ellipse cx="24" cy="20" rx="16.5" ry="10.5" transform="rotate(-12 24 20)" stroke="' + V + '" stroke-width="6.5"/>' +
    '<ellipse cx="24" cy="20" rx="16.5" ry="10.5" transform="rotate(-12 24 20)" stroke="' + B + '" stroke-width="6.5" stroke-dasharray="4.4 4.4" stroke-linecap="butt"/>' +
    disc(13.5, 28.5, 4.6, S, SD, 2) + disc(24.3, 30.8, 4.8, Y, YD, 2) + disc(34.5, 26, 4.6, G, GD, 2) +
    g('translate(24.3 40.7) scale(.32) translate(-24 -26)', '<path d="' + HEART + '" fill="' + C + '" stroke-width="9.4"/>') +
    p(spark(41.5, 7.5, 5, 1.7), W));

  I.goldenClapper = col(                                       // Golden Clapper (legendary)
    f(burst(24, 29.5, 14, 18, 13.5, 0.1), AUP, 0.9) +
    tube('M19.5 9.5a4.5 4.5 0 1 1 9 0a4.5 4.5 0 1 1 -9 0', AU, 2.6) +
    o('M21.6 14h4.8l-.8 15h-3.2z', AU, f('M24.6 14h1.8l-.8 15h-1.2z', AUD)) +
    gold(24, 33, 9.5, 3) + cf(24, 33, 3, AUP, 0.8) +
    p(spark(40.5, 9.5, 5.5, 1.8), AUP) + p(spark(8, 15, 4.5, 1.5), W));

  I.goldBell = col(                                            // the golden bell: ring it for the parade
    f(burst(24, 25, 12, 23, 17), AUP, 0.85) +
    l('M5 17q-2 4.5-.5 9M43 10.5q3 3.5 3 8') +
    g('rotate(-10 24 24)',
      c(24, 39.5, 3.8, AUD) + c(24, 7, 2.6, AUD) +
      o('M24 8c-7.5 0-11.5 5.5-11.5 12.5v7L8 34.5V37h32v-2.5l-4.5-7v-7C35.5 13.5 31.5 8 24 8z', AU,
        f('M29 9c4.5 2 6.5 6.5 6.5 11.5v7l4.5 7V37H30.5v-2.5c1-2 1.5-4.5 1.5-7v-7c0-5-1-8.5-3-11.5z', AUD) +
        hi('M17 19q.5-4.5 3.5-6.5'))) +
    p(spark(40, 39, 4.5, 1.5), W) + p(spark(7.5, 37.5, 3.5, 1.3), AUP));

  SS.ICONS = I;
})();
