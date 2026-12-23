/* Frame time per scene and screen size: tools/probe/run.js frames
 * For each scene: 40 warm-up frames, then 200 frames of { SS.Sim.update(1/60); SS.Render.frame(1/60) }.
 *   avg p50 p95 max   JS only (what the old budget in the art contract counted), sim = the sim's part, and each layer's part
 *   rAvg rP95 rMax    the same frames with the picture really drawn (a 1-pixel read-back from both canvases): Chrome only
 *                     queues canvas work, so JS-only numbers are 5 to 10 times too small. Budgets use both.
 * Software raster in headless Chrome: read the numbers against each other, not as phone numbers. */
'use strict';
const probe = `(function(){
  var L=[['Sky','draw'],['Backdrops','drawBack'],['Actors','draw'],['Vehicles','draw'],['Backdrops','drawFront'],['Sky','drawWeather'],['FX','draw']];
  var acc={}, orig=[];
  L.forEach(function(l){var m=SS[l[0]],f=m[l[1]],k=l[0]+'.'+l[1];acc[k]=0;orig.push([m,l[1],f]);m[l[1]]=function(){var s=performance.now();var r=f.apply(this,arguments);acc[k]+=performance.now()-s;return r;};});
  var N=200,a=[],b=[],simT=0,i,s,m,sc=document.getElementById('scene').getContext('2d'),fc=document.getElementById('fx').getContext('2d');
  for(i=0;i<40;i++){SS.Render.frame(1/60);}   // warm caches
  for(var k in acc)acc[k]=0;
  for(i=0;i<N;i++){s=performance.now();if(SS.state.phase==='day'&&!SS.debugNoSim){SS.Sim.update(1/60);}m=performance.now();SS.Render.frame(1/60);a.push(performance.now()-s);simT+=m-s;}
  orig.forEach(function(o){o[0][o[1]]=o[2];});
  for(i=0;i<N;i++){s=performance.now();if(SS.state.phase==='day'&&!SS.debugNoSim){SS.Sim.update(1/60);}SS.Render.frame(1/60);sc.getImageData(0,0,1,1);fc.getImageData(0,0,1,1);b.push(performance.now()-s);}
  b.sort(function(x,y){return x-y;});
  a.sort(function(x,y){return x-y;});
  var out={avg:+(a.reduce(function(x,y){return x+y;},0)/N).toFixed(2),p50:+a[N>>1].toFixed(2),p95:+a[Math.floor(N*0.95)].toFixed(2),max:+a[N-1].toFixed(2),sim:+(simT/N).toFixed(2),
    rAvg:+(b.reduce(function(x,y){return x+y;},0)/N).toFixed(2),rP95:+b[Math.floor(N*0.95)].toFixed(2),rMax:+b[N-1].toFixed(2),people:SS.state.today?SS.state.today.customers.length:0,phase:SS.state.phase,view:SS.view.w+'x'+SS.view.h+'@'+SS.view.dpr,scale:+SS.view.scale.toFixed(2)};
  for(var k2 in acc)out[k2]=+(acc[k2]/N).toFixed(2);
  return out;})()`;
const BASE = 'new,cash:900,rep:5,up:all=2,regs:6,';   // a busy, well-equipped day
const SCENES = [
  ['sunny-street', BASE + 'stock,start,adv:22,dayT:0.5'],
  ['rain-downtown', BASE + 'loc:downtown,stock,start,adv:22,weather:rainy,dayT:0.6'],
  ['storm-street', BASE + 'stock,start,adv:22,weather:storm,dayT:0.6'],
  ['night-carnival', BASE + 'loc:carnival,stock,start,adv:22,dayT:1.3'],
  ['night-rain-carnival', BASE + 'loc:carnival,stock,start,adv:22,dayT:1.3,weather:rainy'],
  ['parade-street', BASE + 'stock,start,adv:22,dayT:0.5,parade'],
  ['beach-heat', BASE + 'loc:beach,stock,start,adv:22,weather:heatwave,dayT:0.5'],
  ['park-sunset', BASE + 'loc:park,stock,start,adv:22,dayT:0.95']
];
const VIEWS = [[[1280, 720], 1], [[390, 844], 2], [[360, 640], 2], [[800, 450], 1]];
exports.steps = function (page) {
  const steps = [];
  for (const [v, d] of VIEWS) for (const [name, cmds] of SCENES) {
    if ((v[0] === 360 || v[0] === 800) && !/sunny|rain-downtown|parade/.test(name)) continue;
    steps.push({ view: v, dpr: d }, { nav: page + '?r=' + steps.length + '#debug=' + cmds }, { wait: 1200 });
    if (/parade/.test(name)) steps.push({ wait: 1600 }, { eval: 'SS.Sim.ringBell()' }, { wait: 3200 });
    steps.push({ eval: 'SS.setPaused(true)' }, { wait: 300 }, { log: `(function(){var r=${probe};r.name=${JSON.stringify(name)};return r;})()` });
  }
  return steps;
};
