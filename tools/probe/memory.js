/* Megabytes of canvas alive: tools/probe/run.js memory
 * Counts every canvas the game made (document.createElement is watched from before the page loads) that is still alive
 * after a garbage collection, at 4 bytes a pixel. MB = those; screenMB = the two canvases on the page; dpr = the density
 * the game chose (render.js caps it at 3.2 million pixels a canvas). The tour visits all five places in one session.
 * The budget row: 1366x1024 on a 2x tablet, a rainy night at the carnival, about 230 MB (it was 339 before the cap). */
'use strict';
const init = `(function(){var ce=document.createElement.bind(document);window.__cv=[];document.createElement=function(t){var e=ce.apply(document,arguments);if(String(t).toLowerCase()==='canvas')window.__cv.push(new WeakRef(e));return e;};})()`;
const rep = `(function(){var n=0,px=0,big=0,live=0;window.__cv.forEach(function(w){var c=w.deref();if(!c)return;n++;var p=c.width*c.height;px+=p;if(p>0)live++;if(p>big)big=p;});var s=document.getElementById('scene');return {MB:+(px*4/1048576).toFixed(1),screenMB:+(s.width*s.height*8/1048576).toFixed(1),dpr:SS.view.dpr,scene:s.width+'x'+s.height,canvases:n,live:live,biggestMP:+(big/1e6).toFixed(2),paintMB:SS.Paint?SS.Paint.stats().MB:0,people:SS.state.today?SS.state.today.customers.length:0};})()`;
const BASE = 'new,cash:900,rep:5,up:all=2,regs:6,';   // a busy, well-equipped day
const SCENES = [
  ['night-rain-carnival', BASE + 'loc:carnival,stock,start,adv:22,dayT:1.3,weather:rainy'],
  ['sunny-street', BASE + 'stock,start,adv:22,dayT:0.5'],
  ['tour-5-places', BASE + 'ownall,truck,stock,start,adv:10,dayT:0.5']
];
const VIEWS = [[[1366, 1024], 2], [[1920, 1080], 2], [[1280, 720], 1], [[390, 844], 2]];
exports.steps = function (page, quick) {
  const steps = [{ init }];
  for (const [v, d] of VIEWS) for (const [n, c] of SCENES) {
    if (quick && (n !== 'night-rain-carnival' || v[0] < 1300)) continue;
    steps.push({ view: v, dpr: d }, { nav: page + '?m=' + steps.length + '#debug=' + c }, { wait: 5000 });
    if (n === 'tour-5-places') for (const l of ['park', 'beach', 'downtown', 'carnival']) steps.push({ eval: `SS.debugEnv=SS.debugEnv||{};SS.debugEnv.loc='${l}';SS.debugEnv.dayT=${l === 'carnival' ? 1.3 : 0.95}` }, { wait: 2500 });
    steps.push({ eval: 'SS.setPaused(true)' }, { gc: true }, { wait: 400 }, { log: `(function(){var r=${rep};r.name='${n} ${v[0]}x${v[1]}@${d}';return r;})()` });
  }
  return steps;
};
