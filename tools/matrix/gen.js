/* The screenshot matrix: every scene and screen of the game as frames that come out the same bytes on every run.
 * Used by tools/matrix/run.js. Folded in from the backdrops split (the init script) and its review (the frame list).
 *
 * Screenshots of this game are NOT reproducible on their own. INIT, run before every page load, removes each cause:
 *   Math.random is seeded; Date, performance.now, timers and requestAnimationFrame run on a virtual clock that moves one
 *   sixtieth of a second per frame and only when a step asks for frames (__run(n)); boot waits for every font; no frame runs
 *   while an image made in code is loading; CSS animations, the mascot's animated <img> and element.animate() are held still;
 *   frames start two real frames after boot (the canvas's first size report); the page is repainted before a shot (__repaint()).
 *
 * A frame: add(name, '<debug commands>', { run: frames to play, views: 'wpst', slice: 1, steps: [more tools/play.js steps] }).
 * Views: w 1280x720, p 390x844 at density 2, s 360x640 at density 2, t 800x450.
 * Know before adding a frame: a new game has $20, so a day away from Maple Street needs cash:900 before start; Dex visits
 * from day 2 (day:5 before dealer); a truck away in a city is drawn on the postcards only.
 */
'use strict';
const INIT = `(function () {
  if (window.__det) return; window.__det = 1;
  try { localStorage.clear(); } catch (e) {}
  var s = 20261221 >>> 0;
  Math.random = function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  var vt = 0, BASE = 1797854400000, RD = Date;
  function VD(a, b, c, d, e, f, g) {
    if (!(this instanceof VD)) return new RD(BASE + vt).toString();
    var n = arguments.length;
    return n === 0 ? new RD(BASE + vt) : n === 1 ? new RD(a) : new RD(a, b, c === undefined ? 1 : c, d || 0, e || 0, f || 0, g || 0);
  }
  VD.prototype = RD.prototype; VD.now = function () { return BASE + vt; }; VD.UTC = RD.UTC; VD.parse = RD.parse;
  window.Date = VD;
  var SLICE = /slice=1/.test(location.search), pc = 0;
  performance.now = function () { return SLICE ? vt + Math.min(pc++ * 0.5, 15) : vt; };   // &slice=1: time creeps inside a frame, so a time-sliced repaint really stops mid-build
  var timers = [], tid = 1000000;
  window.setTimeout = function (fn, ms) { timers.push({ id: ++tid, at: vt + (+ms || 0), fn: fn, a: [].slice.call(arguments, 2) }); return tid; };
  window.setInterval = function (fn, ms) { timers.push({ id: ++tid, at: vt + (+ms || 0), every: Math.max(1, +ms || 0), fn: fn, a: [].slice.call(arguments, 2) }); return tid; };
  window.clearTimeout = window.clearInterval = function (id) { timers = timers.filter(function (t) { return t.id !== id; }); };
  var q = [], rid = 0, budget = 0, waiters = [], ready = false, real = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) { q.push({ id: ++rid, cb: cb }); return rid; };
  window.cancelAnimationFrame = function (id) { q = q.filter(function (r) { return r.id !== id; }); };
  function due() {
    for (var guard = 0; guard < 10000; guard++) {
      var best = null;
      timers.forEach(function (t) { if (t.at <= vt && (!best || t.at < best.at || (t.at === best.at && t.id < best.id))) best = t; });
      if (!best) return;
      if (best.every) best.at += best.every; else timers = timers.filter(function (t) { return t !== best; });
      best.fn.apply(window, best.a);
    }
  }
  // an image made in code loads on the real clock: no frame runs while one is on its way (5 s at most)
  var pend = 0, stuck = 0, sd = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, enumerable: true, get: sd.get, set: function (v) {
    var im = this;
    if (!im.__pend) {
      im.__pend = 1; pend++;
      var done = function () { im.removeEventListener('load', done); im.removeEventListener('error', done); im.__pend = 0; pend--; };
      im.addEventListener('load', done); im.addEventListener('error', done);
    }
    sd.set.call(im, v);
  } });
  function pump() {
    real(pump);
    if (!ready || budget <= 0) return;
    if (pend > 0 && ++stuck < 300) return;
    stuck = 0;
    budget--; vt += 1000 / 60; pc = 0;
    due();
    var cbs = q; q = [];
    cbs.forEach(function (r) { r.cb(vt); });
    if (budget === 0) { var w = waiters; waiters = []; w.forEach(function (f) { f(); }); }
  }
  real(pump);
  // before a shot: have the whole page painted again from its final state (text and icons painted while a banner was
  // arriving are otherwise kept, and their edges differ by a pixel from run to run)
  window.__repaint = function () {
    return new Promise(function (res) {
      var r = document.documentElement; r.style.visibility = 'hidden';
      real(function () { real(function () { r.style.visibility = ''; real(function () { real(res); }); }); });
    });
  };
  window.__run = function (n) { return new Promise(function (res) { waiters.push(res); budget += n; }); };
  // flourishes made with element.animate() run on the real clock: let them end at once
  var realAnim = Element.prototype.animate;
  if (realAnim) Element.prototype.animate = function (frames, o) {
    var c = {}, k; if (o && typeof o === 'object') for (k in o) c[k] = o[k];
    c.duration = 0; c.delay = 0;
    return realAnim.call(this, frames, c);
  };
  // boot waits for every font: a day run at boot ('adv:') bakes text sprites, and a font still on its way would change them
  var dcl = [], addDoc = document.addEventListener.bind(document);
  document.addEventListener = function (type, fn, o) { if (type === 'DOMContentLoaded') dcl.push(fn); else addDoc(type, fn, o); };
  addDoc('DOMContentLoaded', function () {
    // CSS motion runs on the real clock: hold every animated element at its resting look
    var st = document.createElement('style'); st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' +
      '.res-step.is-in,.res-stars-delta.is-in{opacity:1!important}';   // the results ledger rests at opacity 0 and is shown only by its animation's end state: without this every results frame is an empty sheet
    document.head.appendChild(st);
    // the mascot's <img> carries its own animated SVG: ask for the still one
    var m = window.SS && SS.Mascot, f = m && m.src;
    if (f) m.src = function (pose, o) { var k, c = {}; for (k in (o || {})) c[k] = o[k]; c.still = true; return f.call(m, pose, c); };
    // frames start two real frames after boot: the first size report of the canvas (ResizeObserver) lands before frame 1, never after it
    var all = [], go = function () { dcl.forEach(function (fn) { fn.call(document, new Event('DOMContentLoaded')); }); real(function () { real(function () { ready = true; }); }); };
    document.fonts.forEach(function (face) { all.push(face.load()); });
    Promise.all(all).then(function () { return document.fonts.ready; }).then(go, go);
  });
})();`;

const SHEET = (wx, t, status, reduced) => `(function () {
  var c = document.createElement('canvas'), d = window.devicePixelRatio || 1, W = innerWidth, H = innerHeight;
  c.width = W * d; c.height = H * d; c.style.cssText = 'position:fixed;left:0;top:0;width:' + W + 'px;height:' + H + 'px;z-index:99999;background:#312';
  document.body.appendChild(c);
  var g = c.getContext('2d'), ids = ['neon', 'bloom', 'capitol', 'harbor', 'sunport', 'dust', 'pines', 'maple', 'home'], cols = W > H ? 3 : 2;
  var rows = Math.ceil(ids.length / cols), w = Math.floor(W / cols) - 8, h = Math.floor(H / rows) - 8;
  ids.forEach(function (id, i) {
    g.setTransform(d, 0, 0, d, (4 + (i % cols) * (w + 8)) * d, (4 + Math.floor(i / cols) * (h + 8)) * d);
    SS.Vehicles.drawPostcard(g, w, h, id, ${t} + i * 1.37, SS.state.custom && SS.state.custom.truck, { weather: { type: '${wx}' }, reduced: ${!!reduced}${status ? ", status: '" + status + "'" : ''} });
  });
})()`;

const LOCS = ['street', 'park', 'beach', 'downtown', 'carnival'];
const CITIES = ['home', 'maple', 'pines', 'dust', 'sunport', 'harbor', 'capitol', 'bloom', 'neon'];
const F = [];
const add = (name, dbg, o) => F.push(Object.assign({ name, dbg, run: 40, views: 'wp' }, o || {}));
// 1. frozen art clock, every place in ten lights and weathers (three of them also at 360x640 and 800x450)
LOCS.forEach((l) => {
  add(`${l}-a-noon`, `scene,loc:${l},dayT:0.5,weather:sunny,t:5.5`, { views: 'wpst' });
  add(`${l}-b-rain-dusk`, `scene,loc:${l},dayT:0.88,weather:rainy,t:61.3`);
  add(`${l}-c-night`, `scene,loc:${l},dayT:1.4,weather:sunny,t:83.7`);
  add(`${l}-d-night-rain`, `scene,loc:${l},dayT:1.25,weather:rainy,t:104.4,wind:0.5`, { views: 'wpst' });
  add(`${l}-e-storm-noon`, `scene,loc:${l},dayT:0.45,weather:storm,t:128.9,wind:1`);
  add(`${l}-f-cloudy-windy`, `scene,loc:${l},dayT:0.22,weather:cloudy,t:17.1,wind:1`);
  add(`${l}-g-heat`, `scene,loc:${l},dayT:0.66,weather:heatwave,t:240.5`);
  add(`${l}-h-night-storm-reduced`, `scene,loc:${l},dayT:1.32,weather:storm,t:9.9,reduced`);
  add(`${l}-i-dusk-dex-regs`, `scene,loc:${l},regs:8,dealer,up:all=3,dayT:1.05,weather:sunny,t:333.3`, { views: 'wpst' });
  add(`${l}-j-sunrise-late`, `scene,loc:${l},dayT:0,weather:sunny,t:777.7`);
});
// 2. the real game on the virtual clock
LOCS.forEach((l) => add(`live-${l}-day`, `new,cash:900,loc:${l},stock,start,adv:40`, { run: 180 }));
LOCS.forEach((l) => add(`live-${l}-night-realrain`, `new,cash:900,loc:${l},day:9,rep:4,up:all=2,stock,start,rain:14,adv:12,dayT:1.3`, { run: 100 }));
LOCS.forEach((l) => add(`live-${l}-parade`, `new,cash:900,loc:${l},stock,start,parade,adv:2`, { run: 40, steps: [{ eval: 'SS.Sim.ringBell()' }, { eval: '__run(150)' }] }));
add('live-dex-arrive', 'new,day:5,regs:6,dealer,stock,start,dealer,adv:5', { run: 60, steps: [{ eval: "SS.Actors.replay('arrive')" }, { eval: '__run(90)' }] });
add('live-dex-leave', 'new,cash:900,loc:beach,day:6,regs:6,dealer,stock,start,dealer,adv:5', { run: 200, steps: [{ eval: "SS.Actors.replay('leave')" }, { eval: '__run(80)' }] });
add('live-dex-present-downtown-dusk', 'new,cash:900,loc:downtown,day:3,regs:6,dealer,stock,start,dealer,adv:10,dayT:1.1', { run: 200 });
add('dex-deal-card', 'new,day:4,dealer,open:dealer', { run: 120 });
add('dex-deal-card-carnival-rich', 'new,loc:carnival,day:7,dealer,cash:5000,open:dealer', { run: 120 });
add('live-mom-arriving', 'new,stock,start,groceries,adv:1', { run: 215 });
add('live-mom-unloading', 'new,cash:900,loc:park,stock,start,groceries,adv:1', { run: 420 });
add('live-mom-downtown-night-rain', 'new,cash:900,loc:downtown,stock,start,groceries,adv:1,dayT:1.3,weather:rainy', { run: 300 });
add('live-truck-home-dressed', 'new,truck,ownall,look:truck.paint=gold,look:truck.wrap=slices,look:truck.topper=crown,look:truck.lights=neon,look:truck.name=ZESTY,stock,start,adv:10', { run: 120 });
CITIES.slice(1).forEach((c, i) => add(`live-truck-city-${c}`, `new,truck,city:${c},stock,start,adv:12` + ['', ',dayT:1.3', ',weather:rainy', ',dayT:0.95,weather:cloudy', ',weather:storm,dayT:1.2', '', ',dayT:1.35,weather:rainy', ',weather:heatwave'][i], { run: 100 }));
add('live-truck-city-mom', 'new,truck,city:neon,stock,start,groceries,adv:1', { run: 330 });
add('live-golden-items-rings', 'new,items:all=2,rings:all=3,boost:golden,stock,start,adv:20', { run: 120 });
add('live-golden-ring-rung', 'new,cash:900,loc:downtown,items:all=1,rings:all=3,stock,start,adv:6', { run: 30, steps: [{ eval: 'SS.Sim.ringBell()' }, { eval: '__run(45)' }] });
add('live-meter', 'new,stock,start,adv:3', { run: 170, steps: [{ eval: 'SS.state.today.pitcher.cups = 0' }, { eval: '__run(25)' }] });
add('live-meter-perfect', 'new,cash:900,loc:carnival,stock,start,adv:3', { run: 170, steps: [{ eval: 'SS.state.today.pitcher.cups = 0' }, { eval: '__run(8)' }, { eval: "(function () { var st = SS.state, td = st.today; td.squeeze.t0 = td.clock - SS.DATA.squeeze.period * 0.25 * ((st.settings && st.settings.speed) || 1); SS.Sim.tapStand(); })()" }, { eval: '__run(20)' }] });
add('live-open-wipe', 'new,ch2,stock,start,perfect', { run: 25 });
add('live-meter-perfect-beach-night', 'new,cash:900,loc:beach,stock,start,perfect,dayT:1.3', { run: 50 });
const DRESS = 'ownall,look:stand.paint=squeezy,look:stand.trim=gold,look:stand.awning=rainbow,look:stand.sign=neon,look:stand.decor=flowers,look:stand.decor=bunting,look:stand.decor=lights,look:stand.decor=balloons,look:stand.decor=fountain,look:stand.decor=statue';
add('live-custom-stand-decor', `new,${DRESS},stock,start,adv:15`, { run: 120, views: 'wpst' });
add('live-custom-stand-park-night-rain', `new,cash:900,loc:park,${DRESS},look:stand.layout=flipped,look:stand.decor=costume,look:stand.decor=cutout,stock,start,adv:15,dayT:1.3,weather:rainy`, { run: 120 });
add('live-custom-stand-carnival-showcase', 'new,cash:900,loc:carnival,ownall,look:stand.paint=gold,look:stand.sign=marquee,look:stand.layout=showcase,look:stand.decor=plant,look:stand.decor=menu,look:stand.decor=lights,up:all=3,stock,start,adv:15,dayT:1.1', { run: 120 });
add('live-reduced-carnival', 'new,cash:900,loc:carnival,reduced,stock,start,adv:30', { run: 120, views: 'wpst' });
add('live-reduced-beach-storm', 'new,cash:900,loc:beach,reduced,stock,start,adv:20,weather:storm', { run: 90 });
add('live-speed3-downtown', 'new,cash:900,loc:downtown,speed:3,regs:8,stock,start,adv:20', { run: 200 });
add('results', 'new,cash:900,loc:park,stock,start,finish', { run: 150 });
add('results-truck-city', 'new,truck,city:sunport,stock,start,finish', { run: 150 });
// 3. screens
add('title', '', { run: 150, views: 'wpst' });
add('prep', 'new', { run: 120, views: 'wpst' });
add('prep-day9-carnival', 'new,loc:carnival,day:9,rep:4,cash:700,regs:5,dealer', { run: 120 });
add('shop', 'new,cash:900,open:shop', { run: 120 });
add('map', 'new,cash:9000,rep:5,open:map', { run: 120 });
add('goals', 'new,open:goals', { run: 120 });
add('goals-ch2', 'new,ch2,open:goals', { run: 120 });
add('settings', 'new,open:settings', { run: 120 });
add('campaign', 'new,truck,city:harbor,open:campaign', { run: 120, views: 'wpst' });
add('campaign-reduced-home', 'new,truck,reduced,open:campaign', { run: 120 });
add('custom-screen', 'new,truck,ownall,look:truck.wrap=dots,open:custom', { run: 120 });
add('franchise-screen', 'new,franchise,franchise,zest:40,open:franchise', { run: 120 });
// 4. rare engine paths: the wipe between two places, a partly built place (time-sliced), a resize
add('wipe-street-to-carnival', 'scene,loc:street,dayT:0.5,weather:sunny,t:5', { run: 30, steps: [{ eval: "SS.debugEnv.loc = 'carnival'" }, { eval: '__run(14)' }] });
add('wipe-park-to-downtown-live', 'new,cash:900,loc:park,stock,start,adv:5', { run: 40, steps: [{ eval: "SS.debugEnv.loc = 'downtown'; SS.state.location = 'downtown'" }, { eval: '__run(18)' }] });
add('wipe-beach-to-park-night', 'scene,loc:beach,dayT:1.3,weather:rainy,t:50', { run: 30, steps: [{ eval: "SS.debugEnv.loc = 'park'" }, { eval: '__run(22)' }] });
add('unknown-place-falls-back', 'scene,dayT:0.5,t:8', { run: 10, steps: [{ eval: "SS.debugEnv.loc = 'nowhere'" }, { eval: '__run(30)' }] });
LOCS.forEach((l) => {
  add(`slice-${l}-2f`, `scene,loc:${l},dayT:0.5,weather:sunny,t:5.5`, { run: 2, slice: 1 });
  add(`slice-${l}-night-rain-9f`, `scene,loc:${l},dayT:1.25,weather:rainy,t:104.4`, { run: 9, slice: 1 });
  add(`slice-${l}-live`, `new,cash:900,loc:${l},stock,start,adv:10`, { run: 70, slice: 1 });
});
LOCS.forEach((l, i) => add(`slice-wipe-to-${l}`, `scene,loc:${LOCS[(i + 2) % 5]},dayT:${[0.5, 1.3, 0.9, 0.3, 1.2][i]},weather:${['sunny', 'rainy', 'cloudy', 'storm', 'sunny'][i]},t:${20 + i * 31}`, { run: 30, slice: 1, steps: [{ eval: `SS.debugEnv.loc = '${l}'` }, { eval: `__run(${12 + i * 2})` }] }));
add('slice-wipe-street-to-beach', 'scene,loc:street,dayT:0.5,weather:sunny,t:5', { run: 30, slice: 1, steps: [{ eval: "SS.debugEnv.loc = 'beach'" }, { eval: '__run(25)' }] });
add('resize-carnival', 'scene,loc:carnival,dayT:1.2,weather:sunny,t:44', { run: 30, views: 'w', steps: [{ view: [800, 450] }, { wait: 500 }, { eval: '__run(40)' }] });
// 5. the nine postcards straight from SS.Vehicles.drawPostcard
add('postcards-sunny', 'new,truck', { run: 20, views: 'wpt', steps: [{ eval: SHEET('sunny', 3.1) }] });
add('postcards-cloudy-trading', 'new,truck,city:bloom', { run: 20, steps: [{ eval: SHEET('cloudy', 40.4, 'trading') }] });
add('postcards-rainy-parked', 'new,truck', { run: 20, steps: [{ eval: SHEET('rainy', 88.8, 'parked') }] });
add('postcards-storm-travelling', 'new,truck', { run: 20, views: 'wpt', steps: [{ eval: SHEET('storm', 13.7, 'travelling') }] });
add('postcards-heat-trading-dressed', 'new,truck,ownall,look:truck.paint=cherry,look:truck.accent=gold,look:truck.wrap=checker,look:truck.topper=horn,look:truck.awning=night,look:truck.lights=bulbs,look:truck.name=LEMON', { run: 20, steps: [{ eval: SHEET('heatwave', 301.2, 'trading') }] });
add('postcards-rainy-travelling-reduced', 'new,truck', { run: 20, steps: [{ eval: SHEET('rainy', 0, 'travelling', true) }] });
add('postcards-sunny-notruck', 'new', { run: 20, steps: [{ eval: SHEET('sunny', 640.6, 'trading') }] });

const VIEWS = { w: { view: [1280, 720], dpr: 1 }, p: { view: [390, 844], dpr: 2 }, s: { view: [360, 640], dpr: 2 }, t: { view: [800, 450], dpr: 1 } };

/** steps for tools/play.js, split into `chunks` lists. page = the file:// address of the index.html to shoot */
exports.steps = function (page, chunks, only, views) {
  const shots = [], out = Array.from({ length: chunks }, () => [{ init: INIT }]);
  Object.keys(VIEWS).forEach((tag) => F.forEach((f) => {
    if (f.views.includes(tag) && (!views || views.includes(tag)) && (!only || only.test(tag + '-' + f.name))) shots.push({ tag, v: VIEWS[tag], f });
  }));
  shots.forEach((sh, i) => {
    const c = out[i % chunks], { tag, v, f } = sh;
    c.push({ view: v.view, dpr: v.dpr });
    c.push({ nav: `${page}?n=${i + 1}${f.slice ? '&slice=1' : ''}` + (f.dbg ? '#debug=' + f.dbg : '') });   // a page only reloads when the part before # changes
    c.push({ eval: `__run(${f.run})` });
    (f.steps || []).forEach((s) => c.push(s));
    // the two game canvases read back directly (no DOM in it): a second proof beside the PNG
    c.push({ log: `(function () { var h = 2166136261, out = '${tag}-${f.name}'; ['scene', 'fx'].forEach(function (id) { var cv = document.getElementById(id), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, i; for (i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619); out += ' ' + id + ' ' + cv.width + 'x' + cv.height + ' ' + (h >>> 0).toString(16); }); return 'CANVAS ' + out + ' loc ' + (SS.env && SS.env.loc) + ' phase ' + (SS.state && SS.state.phase); })()` });
    c.push({ eval: '__repaint()' });
    c.push({ wait: 600, shot: `${tag}-${f.name}` });
  });
  return { chunks: out, names: shots.map((s) => s.tag + '-' + s.f.name) };
};
exports.INIT = INIT;
