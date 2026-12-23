/* What a frame is made of: tools/probe/run.js calls
 *   OPS          canvas calls per frame (drawImage, fill, stroke ...) and megapixels blitted per frame against the screen's own.
 *                createLinearGradient, createRadialGradient, getImageData and measureText must not appear: they are 0 per frame today
 *   CPUx4, CPUx6 JS frame time with the CPU slowed 4 and 6 times (a stand-in for a cheap phone, not a measurement of one)
 *   SCENE BUILD  what building each place costs in all, in how many frames, and the worst single frame
 *   LOOK BAKE    the first draw of a new person (with the bake) against a cached one */
'use strict';
const ops = `(function(){
  var P=CanvasRenderingContext2D.prototype,names=['drawImage','fill','stroke','fillRect','strokeRect','clip','fillText','strokeText','save','createLinearGradient','createRadialGradient','getImageData','measureText'],cnt={},orig={};
  names.forEach(function(n){cnt[n]=0;orig[n]=P[n];P[n]=function(){cnt[n]++;return orig[n].apply(this,arguments);};});
  var px=0,di=orig.drawImage;P.drawImage=function(img,a,b,c,d,e,f,g,h){cnt.drawImage++;var w=arguments.length>=9?g:arguments.length>=5?c:img.width,hh=arguments.length>=9?h:arguments.length>=5?d:img.height;var m=this.getTransform();px+=Math.abs(w*hh*m.a*m.d);return di.apply(this,arguments);};
  var N=120,i;for(i=0;i<30;i++)SS.Render.frame(1/60);for(var k in cnt)cnt[k]=0;px=0;
  for(i=0;i<N;i++){if(SS.state.phase==='day')SS.Sim.update(1/60);SS.Render.frame(1/60);}
  names.forEach(function(n){P[n]=orig[n];});
  var out={people:SS.state.today?SS.state.today.customers.length:0,blitMPperFrame:+(px/N/1e6).toFixed(2),screenMP:+(SS.view.w*SS.view.h*SS.view.dpr*SS.view.dpr/1e6).toFixed(2)};
  names.forEach(function(n){if(cnt[n])out[n]=Math.round(cnt[n]/N);});return out;})()`;
const timed = `(function(){var N=150,a=[],i,s;for(i=0;i<30;i++)SS.Render.frame(1/60);
  for(i=0;i<N;i++){s=performance.now();if(SS.state.phase==='day')SS.Sim.update(1/60);SS.Render.frame(1/60);a.push(performance.now()-s);}
  a.sort(function(x,y){return x-y;});return {jsAvg:+(a.reduce(function(x,y){return x+y;},0)/N).toFixed(2),jsP95:+a[Math.floor(N*0.95)].toFixed(2),jsMax:+a[N-1].toFixed(2),people:SS.state.today?SS.state.today.customers.length:0};})()`;
const build = `(function(){var out={},locs=['park','beach','downtown','carnival','street'],u=SS.Backdrops.update,t=0,mx=0,frames=0;
  SS.Backdrops.update=function(){var s=performance.now();u.apply(this,arguments);var d=performance.now()-s;if(d>0.3){t+=d;frames++;if(d>mx)mx=d;}};
  SS.debugEnv=SS.debugEnv||{};
  locs.forEach(function(l){t=0;mx=0;frames=0;SS.debugEnv.loc=l;var s=performance.now();for(var i=0;i<400;i++){SS.Render.frame(1/60);}out[l]={buildMs:+t.toFixed(0),frames:frames,worstFrameMs:+mx.toFixed(1)};});
  SS.Backdrops.update=u;return out;})()`;
const bake = `(function(){var c=document.createElement('canvas');c.width=400;c.height=400;var g=c.getContext('2d'),first=[],again=[],i,s;
  var kinds=['kid','teen','parent','jogger','elder','tourist','office','skater','vip'];
  for(i=0;i<45;i++){var l={skin:'#e3ab7f',hair:'#5a3a22',shirt:'#ff6257',pants:'#2f3a6b',s:1,style:['pony','afro','long','bun','curly'][i%5],wear:['tee','hoodie','dress','jacket','overalls'][i%5]},o={kind:kinds[i%9],phase:1.2,mood:0.5,cache:true,breath:0};
    g.setTransform(2,0,0,2,200,380);s=performance.now();SS.Actors.drawPerson(g,l,o);g.getImageData(0,0,1,1);first.push(performance.now()-s);
    s=performance.now();SS.Actors.drawPerson(g,l,o);g.getImageData(0,0,1,1);again.push(performance.now()-s);}
  function st(a){a=a.slice(5).sort(function(x,y){return x-y;});return {avg:+(a.reduce(function(x,y){return x+y;},0)/a.length).toFixed(2),max:+a[a.length-1].toFixed(2)};}
  return {firstDrawWithBake:st(first),cachedDraw:st(again)};})()`;
const BASE = 'new,cash:900,rep:5,up:all=2,regs:6,';   // a busy, well-equipped day
const SCENES = [['sunny-street', BASE + 'stock,start,adv:22,dayT:0.5'], ['rain-downtown', BASE + 'loc:downtown,stock,start,adv:22,weather:rainy,dayT:0.6'], ['night-rain-carnival', BASE + 'loc:carnival,stock,start,adv:22,dayT:1.3,weather:rainy']];
exports.steps = function (page) {
  const steps = [];
  for (const [v, d] of [[[1280, 720], 1], [[390, 844], 2]]) for (const [n, c] of SCENES) {
    steps.push({ view: v, dpr: d, cpu: 1 }, { nav: page + '?o=' + steps.length + '#debug=' + c }, { wait: 1500 }, { eval: 'SS.setPaused(true)' }, { wait: 300 },
      { log: `(function(){var r=${ops};r.name='OPS ${n} ${v[0]}';return r;})()` });
    for (const rate of [4, 6]) steps.push({ cpu: rate }, { log: `(function(){var r=${timed};r.name='CPUx${rate} ${n} ${v[0]}';return r;})()` });
    steps.push({ cpu: 1 });
  }
  steps.push({ view: [390, 844], dpr: 2 }, { nav: page + '?b=1#debug=' + SCENES[0][1] }, { wait: 1500 }, { eval: 'SS.setPaused(true)' }, { log: `(function(){var r=${build};r.name='SCENE BUILD 390@2';return r;})()` }, { log: `(function(){var r=${bake};r.name='LOOK BAKE';return r;})()` });
  steps.push({ view: [1280, 720], dpr: 1 }, { nav: page + '?b=2#debug=' + SCENES[0][1] }, { wait: 1500 }, { eval: 'SS.setPaused(true)' }, { log: `(function(){var r=${build};r.name='SCENE BUILD 1280@1';return r;})()` });
  return steps;
};
