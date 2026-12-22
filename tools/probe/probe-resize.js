#!/usr/bin/env node
/* The W0 gate probe: does js/backdrops.js paint a place again only when it should, and never for long in one frame?
 *   node probe-resize.js <work copy> [outdir] [--src <other copy of the game>]
 * It plays the real game in real time (tools/play.js of <work copy>) and drags the window about by script:
 *   under      1280x720 -> 1100x619 in 12 moves, a pause, and back      (zoom changes 1.16x: NO painting, only re-fits)
 *   past       1280x720 -> 800x450 in 16 moves                          (1.6x: one painting, after the drag stops, in slices)
 *   density    801x450 at density 2, and back                           (one painting each, in slices; the game only notices a
 *                                                                       new density when the size changes too, hence 801)
 *   narrower   800x450 -> 500x450                                       (NO painting)
 *   wider      a game started at 500x450, dragged to 1100x450           (zoom 1.19x, but the art no longer covers the view: one
 *                                                                       painting, after the drag stops, in slices)
 *   place      Maple Street -> Downtown Plaza                           (one painting, in slices, then the wipe)
 *   phone      390x844 at 2, turned on its side                         (one painting, in slices)
 *   steps      two made-up places with the same art, one painted by one function per strip, one by lists of 4 and 9 ms functions:
 *              the same pixels, and no frame with a 4 and a 9 in it
 * For each it prints one JSON line:
 *   builds, refits      paintings started (by cause) and re-fits, from SS.Backdrops.stats
 *   bakeMaxMs           the longest SS.Backdrops.update of the phase, by performance.now(): setLight + bookkeeping + every paint
 *                       step of that frame, so an upper bound for the frame's bake.   framesOver12 = how many frames went past 12
 *   stepMs frameMs placeMs   the engine's own whole-ms figures: dearest step, dearest background frame, the last whole place
 *   drawMaxMs gapMaxMs  the dearest frame of Backdrops drawing (JS only), and the longest wait between two frames
 * and then MET or NOT MET. Timing rows are worthless while another Chrome is busy on this machine.
 * With --src pointing at a copy without SS.Backdrops.stats (the old engine) only the timings are printed: a before picture.
 */
'use strict';
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), { pathToFileURL } = require('url');
const args = process.argv.slice(2), take = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const src = take('--src'), ROOT = args[0] && path.resolve(args[0]);
if (!ROOT) { console.error('usage: node probe-resize.js <work copy> [outdir] [--src <dir>]'); process.exit(2); }
const out = args[1] ? path.resolve(args[1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'ss-w0-'));
const page = pathToFileURL(path.join(src ? path.resolve(src) : ROOT, 'index.html')).href;

const METER = `window.__w0 = (function () {
  var B = SS.Backdrops, u = B.update, M, b0;
  function zero() { M = { n: 0, up: 0, over: 0, draw: 0, d: 0, gap: 0, last: 0 }; }
  function snap() { return B.stats ? JSON.parse(JSON.stringify(B.stats)) : null; }
  zero(); b0 = snap();
  B.update = function () {
    var s = performance.now(), d;
    if (M.last && s - M.last > M.gap) M.gap = s - M.last;
    M.last = s; if (M.d > M.draw) M.draw = M.d; M.d = 0;
    u.apply(this, arguments);
    d = performance.now() - s; M.n++; if (d > M.up) M.up = d; if (d > 12) M.over++;
  };
  ['drawBack', 'drawFront', 'drawLights'].forEach(function (k) { var f = B[k]; B[k] = function () { var s = performance.now(); f.apply(this, arguments); M.d += performance.now() - s; }; });
  return { take: function (name) {
    var st = snap(), o = { name: name, view: SS.view.w + 'x' + SS.view.h + '@' + SS.view.dpr, scale: +SS.view.scale.toFixed(4), loc: SS.env.loc, frames: M.n,
      bakeMaxMs: +M.up.toFixed(1), framesOver12: M.over, drawMaxMs: +M.draw.toFixed(1), gapMaxMs: +M.gap.toFixed(0) }, k;
    if (st) {
      o.builds = {}; o.built = 0;
      for (k in st.builds) if (st.builds[k] !== b0.builds[k]) { o.builds[k] = st.builds[k] - b0.builds[k]; o.built += o.builds[k]; }
      o.refits = st.refits - b0.refits; o.stepMs = st.stepMs; o.frameMs = st.frameMs; o.placeMs = st.placeMs;
      B.stats.stepMs = 0; B.stats.frameMs = 0; b0 = snap();
    }
    zero();
    return o;
  } };
})()`;
/* two places with the same art: 'w0one' paints each strip with one function, 'w0list' with a list. The parts burn 4 and 9 ms
   in turn: a frame that ran a 4 and then a 9 would be 13 ms, so the list row also shows that the engine holds a dear step
   back for the next frame (it knows a strip step can cost 9 ms or more from the twin painted just before). */
const FAKE = `(function () {
  function burn(ms) { var t = performance.now(); while (performance.now() - t < ms) {} }
  function sky(g, a, b) { burn(4); g.fillStyle = '#9fd2e8'; g.fillRect(a, -220, b - a, 220); }
  function hills(g, a, b, S) { burn(9); g.fillStyle = '#7fab8c'; g.globalAlpha = 0.8; for (var x = Math.floor(a / 160) * 160; x < b; x += 160) { g.beginPath(); g.arc(x + 80, 0, 110, Math.PI, 0); g.fill(); } S.light(a + 40, -60, 12, 16, { thr: 0.1 }); g.translate(3000, 0); }
  function wall(g, a, b, S) { burn(4); g.fillStyle = '#d98f6a'; for (var x = Math.floor(a / 90) * 90; x < b; x += 90) g.fillRect(x + 10, -70, 60, 70); S.wash(1000, -30, 80, 40, '#ffc56e', 0.7, 0.2); }
  function ground(g, a, b) { burn(9); g.fillStyle = '#cdbf9c'; g.fillRect(a, 0, b - a, 400); }
  function lines(g, a, b) { burn(4); g.fillStyle = '#b3a37c'; for (var x = Math.floor(a / 60) * 60; x < b; x += 60) g.fillRect(x, 0, 2, 90); }
  function dot(g) { g.fillStyle = '#f5cd55'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); }
  function ring(g) { g.fillStyle = '#e79aa8'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); }
  function place(list) {
    return function (S) {
      // alpha and the translate set by 'hills' must not reach 'wall' in the list; the one-function twin undoes them by hand
      S.strip({ name: 'back', p: 1, top: 220, bot: 0, paint: list ? [sky, hills, wall] : function (g, a, b, S) { sky(g, a, b); g.save(); hills(g, a, b, S); g.restore(); wall(g, a, b, S); } });
      var spr = S.sprite(20, 20, 10, 10, list ? [dot, ring] : function (g) { dot(g); ring(g); });
      S.strip({ name: 'floor', p: 1, top: 2, bot: 300, ground: true, paint: list ? [ground, lines] : function (g, a, b) { ground(g, a, b); lines(g, a, b); } });
      S.fn(1, function (ctx, a, b) { for (var x = Math.floor(a / 200) * 200; x < b; x += 200) SS.Backdrops.kit.put(ctx, spr, x + 100, -100, 1); });
    };
  }
  SS.Backdrops.register('w0one', place(false)); SS.Backdrops.register('w0list', place(true));
})()`;
const HASH = `(function () { var cv = document.getElementById('scene'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, h = 2166136261, i; for (i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619); return (h >>> 0).toString(16); })()`;
const DAY = '#debug=new,cash:900,rep:5,up:all=2,regs:6,stock,start,adv:22';
const steps = [], log = (name) => steps.push({ log: `__w0.take(${JSON.stringify(name)})` });
const drag = (a, b, n) => { for (let i = 1; i <= n; i++) steps.push({ view: [Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n)] }, { wait: 25 }); };

steps.push({ view: [1280, 720], dpr: 1 }, { nav: page + '?w0=1' + DAY }, { wait: 2500 }, { eval: METER }, { wait: 700 }); log('still 1280x720');
drag([1280, 720], [1100, 619], 12); steps.push({ wait: 900 }); log('under: 1280x720 to 1100x619');
drag([1100, 619], [1280, 720], 12); steps.push({ wait: 900 }); log('under: back to 1280x720');
drag([1280, 720], [800, 450], 16); steps.push({ wait: 1600 }); log('past: 1280x720 to 800x450');
steps.push({ view: [801, 450], dpr: 2 }, { wait: 1600 }); log('density: 800x450 at 1 to 801x450 at 2');
steps.push({ view: [800, 450], dpr: 1 }, { wait: 1600 }); log('density: back to 1');
drag([800, 450], [500, 450], 8); steps.push({ wait: 900 }); log('narrower: 800x450 to 500x450');
steps.push({ view: [1280, 720] }, { wait: 1600 }); log('(back to 1280x720)');
steps.push({ eval: "SS.debugEnv = SS.debugEnv || {}; SS.debugEnv.loc = 'downtown'; SS.state.location = 'downtown'" }, { wait: 2200 }); log('place: street to downtown');
steps.push({ view: [500, 450], dpr: 1 }, { nav: page + '?w0=4' + DAY }, { wait: 2500 }, { eval: METER }, { wait: 700 }); log('still 500x450');
drag([500, 450], [1100, 450], 10); steps.push({ wait: 1600 }); log('wider: 500x450 to 1100x450');
steps.push({ view: [390, 844], dpr: 2 }, { nav: page + '?w0=2' + DAY }, { wait: 2500 }, { eval: METER }, { wait: 700 }); log('still 390x844@2');
steps.push({ view: [844, 390] }, { wait: 1800 }); log('phone: turned on its side');
steps.push({ view: [390, 844] }, { wait: 1800 }); log('phone: upright again');
// step lists: frozen art clock, no people, so the two twins can be compared pixel for pixel
steps.push({ view: [1280, 720], dpr: 1 }, { nav: page + '?w0=3#debug=scene,dayT:1.3,weather:rainy,t:5' }, { wait: 2500 }, { eval: METER }, { eval: FAKE }, { wait: 300 }); log('(steps: boot)');
steps.push({ eval: "SS.debugEnv.loc = 'w0one'" }, { wait: 2500 }); log('steps: one function per strip'); steps.push({ log: `'HASH one ' + ${HASH}` });
steps.push({ eval: "SS.debugEnv.loc = 'street'" }, { wait: 2500 }); log('(steps: back to the street)');
steps.push({ eval: "SS.debugEnv.loc = 'w0list'" }, { wait: 2500 }); log('steps: a list per strip'); steps.push({ log: `'HASH list ' + ${HASH}` });

fs.mkdirSync(out, { recursive: true });
const file = path.join(out, 'resize-steps.json');
fs.writeFileSync(file, JSON.stringify(steps));
const r = spawnSync('node', [path.join(ROOT, 'tools', 'play.js'), file, out], { encoding: 'utf8', maxBuffer: 1 << 26 });
const text = r.stdout + r.stderr, rows = [], hash = {}, bad = [];
text.split('\n').forEach((l) => {
  const m = /^ {2}(\{.*\})$/.exec(l), h = /"HASH (\w+) (\w+)"/.exec(l);
  if (m) rows.push(JSON.parse(m[1])); if (h) hash[h[1]] = h[2];
});
rows.forEach((o) => console.log(JSON.stringify(o)));
console.log('HASH', JSON.stringify(hash));
const row = (n) => rows.find((o) => o.name.indexOf(n) === 0) || {}, engine = rows.length && rows[0].builds !== undefined;
const want = (ok, what) => { if (!ok) bad.push(what); };
if (!/no console errors or warnings/.test(text)) bad.push('console not clean:\n' + text.split('\n').filter((l) => /CONSOLE|EXCEPTION|ERROR|WARNING|^\s+! /.test(l)).join('\n'));
want(rows.length === 18, 'expected 18 rows, got ' + rows.length);
if (engine) {
  const ratio = (a, b) => Math.max(row(a).scale / row(b).scale, row(b).scale / row(a).scale);
  want(ratio('still 1280', 'under: 1280') < 1.25 && ratio('still 1280', 'under: 1280') > 1.05, 'the "under" drag is not a zoom change between 1.05x and 1.25x: ' + ratio('still 1280', 'under: 1280').toFixed(3));
  want(ratio('under: back', 'past:') > 1.25, 'the "past" drag is not past 1.25x');
  want(ratio('still 500', 'wider:') < 1.25, 'the "wider" drag changes the zoom past 1.25x: it does not test the margin');
  ['still 1280', 'under: 1280', 'under: back', 'narrower:', 'still 500', 'still 390'].forEach((n) => want(row(n).built === 0, n + ': painted ' + row(n).built + ' times, expected 0'));
  ['under: 1280', 'under: back'].forEach((n) => want(row(n).refits >= 1, n + ': no re-fit'));
  [['past:', 'scale'], ['density: 800', 'dpr'], ['density: back', 'dpr'], ['wider:', 'cover'], ['place:', 'place'], ['steps: one', 'place'], ['steps: a list', 'place']].forEach(([n, why]) =>
    want(row(n).built === 1 && row(n).builds[why] === 1, n + ': expected one painting for "' + why + '", got ' + JSON.stringify(row(n).builds)));
  want(row('phone: turned').built === 1, 'phone: turned: expected one painting, got ' + JSON.stringify(row('phone: turned').builds));
  want(row('phone: upright').built <= 1, 'phone: upright: expected one painting at most, got ' + JSON.stringify(row('phone: upright').builds));
  rows.forEach((o) => { if (!/^steps: one/.test(o.name)) want(o.framesOver12 === 0 && o.frameMs <= 12, o.name + ': a frame with more than 12 ms of bake (update ' + o.bakeMaxMs + ' ms, engine ' + o.frameMs + ' ms; ' +
    (o.stepMs >= o.frameMs - 1 ? 'it held ONE step, of ' + o.stepMs + ' ms: that step is too dear, or the machine was busy' : 'it held several steps, the dearest ' + o.stepMs + ' ms') + ')'); });
  want(row('steps: a list').stepMs >= 8, 'the list steps did not burn their 9 ms (the test is not testing)');
  want(hash.one && hash.one === hash.list, 'a list of steps does not paint the same pixels as one function: ' + JSON.stringify(hash));
} else console.log('no SS.Backdrops.stats on this copy: timings only, no verdict');
bad.forEach((b) => console.log('  ! ' + b));
console.log(!engine ? 'BEFORE PICTURE ONLY' : bad.length ? 'NOT MET: ' + bad.length + ' problems' : 'MET: no painting under 1.25x, no frame with more than 12 ms of bake, lists paint the same pixels');
fs.writeFileSync(path.join(out, 'resize.txt'), text + '\n' + rows.map((o) => JSON.stringify(o)).join('\n') + '\n');
process.exit(engine && bad.length ? 1 : 0);
