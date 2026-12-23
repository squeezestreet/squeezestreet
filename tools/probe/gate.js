/* The rows of master plan 7.3 the other probes do not give: tools/probe/run.js gate
 *   PLACE first   SS.Backdrops.stats after boot: the session's first place (it carries the kit's one-off brush-tile build)
 *   PLACE again   the park, then Maple Street painted a second time in the same session (tiles warm), in the background
 *   SIGN          a frame in which the price, or the stand's name, has just changed, less a steady frame (12 changes each)
 *   DUSK          the hour runs from 0.75 to 1.3 in 660 frames (dusk in 11 seconds): every frame less a steady one, for the
 *                 whole frame and for SS.Actors.draw alone (people, stand, decor; the town is toned again in the same frames)
 *   REBAKE        the same, with the hour jumping from noon to night at once (a phase change does this); it runs after DUSK,
 *                 so sprites a first night makes once are already made
 * js = script only; forced = with the picture really drawn (a 1-pixel read-back). Real time, software raster: rough. */
'use strict';
const T = `function T(force){var c=document.getElementById('scene').getContext('2d'),s=performance.now();SS.Render.frame(1/60);if(force)c.getImageData(0,0,1,1);return performance.now()-s;}
  function med(a){a=a.slice().sort(function(x,y){return x-y;});return a[a.length>>1];} function r2(x){return +x.toFixed(2);}`;
const place = (tag) => `(function(){var b=SS.Backdrops.stats,o={name:'PLACE ${tag}',placeMs:b.placeMs,stepMs:b.stepMs,frameMs:b.frameMs,builds:JSON.stringify(b.builds),view:SS.view.w+'x'+SS.view.h+'@'+SS.view.dpr};b.placeMs=b.stepMs=b.frameMs=0;return o;})()`;
const sign = `(function(){${T}
  var st=SS.state,out={name:'SIGN',view:SS.view.w+'x'+SS.view.h+'@'+SS.view.dpr},i,k;
  [0,1].forEach(function(force){['price','name'].forEach(function(what){var d=[],base=[],s=[],f;
    for(i=0;i<20;i++)T(force);
    for(i=0;i<12;i++){s.length=0;for(k=0;k<5;k++)s.push(T(force));base.push(med(s));
      if(what==='price')st.price=Math.round((st.price+0.05)*100)/100;else SS.Sim.customSet('stand','name',['ZESTY','LEMON LANE','SQUEEZE','MAPLE & CO'][i%4]);
      f=T(force);d.push(f-med(s));}
    out[what+(force?'Forced':'Js')]={steadyMs:r2(med(base)),extraMedMs:r2(med(d)),extraMaxMs:r2(Math.max.apply(null,d))};});});
  return out;})()`;
const rebake = `(function(){${T}
  var A=SS.Actors,f=A.draw,acc=0,out={name:'REBAKE',view:SS.view.w+'x'+SS.view.h+'@'+SS.view.dpr,people:SS.state.today.customers.length,budgetKpx:SS.ActorKit&&SS.ActorKit.bakeBudget};
  A.draw=function(){var s=performance.now(),r=f.apply(this,arguments);acc+=performance.now()-s;return r;};
  [0,1].forEach(function(force){var i,s=[],sa=[],fr=[],pa=[],m,ma;
    SS.debugEnv.dayT=0.5;for(i=0;i<90;i++)T(force);
    for(i=0;i<30;i++){acc=0;s.push(T(force));sa.push(acc);}
    m=med(s);ma=med(sa);SS.debugEnv.dayT=1.3;
    for(i=0;i<90;i++){acc=0;fr.push(T(force)-m);pa.push(acc-ma);}
    out[force?'forced':'js']={steadyMs:r2(m),peopleSteadyMs:r2(ma),frameExtraMaxMs:r2(Math.max.apply(null,fr)),peopleExtraMaxMs:r2(Math.max.apply(null,pa)),
      peopleFramesOver3:pa.filter(function(x){return x>3;}).length,framesBusy:pa.filter(function(x){return x>0.3;}).length};});
  A.draw=f;return out;})()`;
const dusk = `(function(){${T}
  var A=SS.Actors,f=A.draw,acc=0,out={name:'DUSK',view:SS.view.w+'x'+SS.view.h+'@'+SS.view.dpr,people:SS.state.today.customers.length};
  A.draw=function(){var s=performance.now(),r=f.apply(this,arguments);acc+=performance.now()-s;return r;};
  [0,1].forEach(function(force){var i,s=[],sa=[],fr=[],pa=[],m,ma,q={},n=0;
    SS.debugEnv.dayT=0.75;for(i=0;i<90;i++)T(force);
    for(i=0;i<30;i++){acc=0;s.push(T(force));sa.push(acc);}
    m=med(s);ma=med(sa);
    for(i=0;i<660;i++){SS.debugEnv.dayT=0.75+0.55*i/659;acc=0;fr.push(T(force)-m);pa.push(acc-ma);q[SS.Paint.light(SS.env).key]=1;}
    for(i in q)n++;fr.sort(function(x,y){return x-y;});pa.sort(function(x,y){return x-y;});
    out[force?'forced':'js']={steadyMs:r2(m),peopleSteadyMs:r2(ma),lightKeys:n,frameExtraP95Ms:r2(fr[627]),frameExtraMaxMs:r2(fr[659]),peopleExtraP95Ms:r2(pa[627]),peopleExtraMaxMs:r2(pa[659]),
      peopleFramesOver3:pa.filter(function(x){return x>3;}).length};});
  A.draw=f;return out;})()`;
exports.steps = function (page) {
  const steps = [];
  for (const [v, d] of [[[1280, 720], 1], [[390, 844], 2]]) {
    steps.push({ view: v, dpr: d }, { nav: page + '?g=' + steps.length + '#debug=new,stock,start,adv:22,dayT:0.5' }, { wait: 2500 }, { log: place('first') },
      { eval: "SS.debugEnv.loc='park'" }, { wait: 4000 }, { log: place('again, park') }, { eval: "SS.debugEnv.loc='street'" }, { wait: 4000 }, { log: place('again, street') },
      { eval: 'SS.setPaused(true)' }, { wait: 300 }, { log: sign },
      { nav: page + '?g=' + steps.length + '#debug=new,cash:900,rep:5,up:all=2,regs:6,stock,start,adv:22,dayT:0.5' }, { wait: 2500 }, { eval: 'SS.setPaused(true)' }, { wait: 300 }, { log: dusk }, { log: rebake });
  }
  return steps;
};
