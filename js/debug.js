/* Squeeze Street — debug.js (development only; does nothing unless the URL hash has debug=)
 *
 * index.html#debug=cmd,cmd:arg,...   commands run in order after boot:
 *   scene            fake a busy day WITHOUT the sim (art modules can be previewed alone)
 *   crowd:70         after 'scene': 70 people on the street in all, the line included (the sim's own limit is 70; at most 300). The extra
 *                    ones walk the two passing bands, about one in five leaving with a drink and one in four with a bubble; regulars
 *                    from the list who are not on the street yet walk among them (regs:8 first for more). The same frame every time.
 *                    The stress frame: #debug=scene,crowd:70,weather:rainy,dayT:1.3
 *   new              SS.Sim.newGame()
 *   cash:500  rep:4  day:12
 *   loc:beach        street | park | beach | downtown | carnival
 *   up:all=2         or up:stand=3
 *   flavor:mint
 *   stock            fill the pantry       buy   put two packs of everything in the cart
 *   start            SS.Sim.startDay()     adv:20  run the sim 20 seconds     finish  run to the end of the day
 *   next             SS.Sim.nextDay()
 *   open:shop        shop | map | goals | settings
 *   dayT:0.5         freeze time of day (0 sunrise, 0.5 noon, 1 sunset, 1.3 night)
 *   weather:rainy    sunny | heatwave | cloudy | rainy | storm (full intensity at once)
 *   t:12.5           freeze the visual clock      wind:0.8
 *   pause            the game is held from the first frame (boot would otherwise unpause it); Space or Resume lets it go
 *   speed:3  reduced
 *   emit:name        SS.emit(name, {})     fx:confetti | fx:sale | fx:coins
 *   regs:5           give the player 5 regulars with assorted streaks (works with or without 'scene')
 *   dealer           stock Dex the Dealer for today with 3 boosts and a limited flavor
 *   arrive  leave    replay Dex rolling in and setting up / play him packing up and rolling off (he stays away until
 *                    the next phase or 'arrive'); in the console: SS.Actors.replay('arrive' | 'leave')
 *   boost:golden     make a boost active
 *   truck            own the food truck (parked at home) and get +$3000
 *   city:harbor      the truck (owned if needed) stands and trades at that city; put it before 'start'
 *   groceries        Mom's car arrives ~3 s into the running day (before 'start': 3 s after it starts)
 *   look:stand.decor=costume   equip a look, owning it first (decor adds one; look:truck.name=ZESTY sets a name)
 *   ownall           own every customisation option
 *   mogul            this run reaches Lemonade mogul (paid at once in the morning / results; mid-day it pays at closing)
 *   franchise        franchise now (closes the day first, reaches mogul if needed); repeat it for Franchise #3, #4 ...
 *   zest:30          set unspent Golden Zest       perk:brand=3   set a perk level (brand premium seed fame crew tips scout wholesale)
 *   ch2              open Chapter 2 (the Empire goals)
 *   perfect          land a perfect squeeze on the batch being mixed (starts one if none is); put it after 'start'
 *   items:all=2      hold 2 of every limited item (or items:golden=1); capped at DATA.itemRules.maxEach
 *   rings:all=3      charge 3 special rings of every kind (or rings:chime=5); capped at DATA.itemRules.maxRings
 *   parade           the bell turns gold about 1 s from now (Golden Bell Parade, two groups); put it after 'start'
 *   rain:14          rain now at 14 °C (before 'start': as soon as the day starts)
 *   away:20          pretend the last save was 20 hours ago, so the next Continue pays a welcome gift (edits the save on disk)
 *   daily:3          make day 3 of the daily streak pending now (edits the save on disk too)
 *   greet            run the Continue path again, so 'greet' fires (put it after away / daily)
 *   pot:12           put $12 in today's tip pot (after 'start', or with 'scene'); sends 'tips' so the pot display follows
 *   snatch           a Snatcher shows up about 1 s from now (before 'start': 1 s after the day starts): snatch:raccoon | gull | fox,
 *                    snatch:fox=left | right. snatch:gull=left@flee puts one straight into a phase, half way along
 *                    (warn | sneak | flee | run; 'flee' takes its loot from the pot) and sends that phase's event; add 'pause' to
 *                    hold it there. With 'scene' it is always put straight in (default @sneak). The pot is topped up if it is not
 *                    worth a visit, and the day's earlier losses are forgotten if its limit would stop one. 'snatcher:' is the same.
 *   dog              own the little guard dog: dog:Biscuit names it, dog:3 sets the training level (0..5), dog:Pip=3 does both
 *   train:3          the dog's training level (owning one if needed)       lesson   Dex can teach again today
 *   squeezer:male    switch the Squeezer: male | female (or m | f); sends 'settings'
 *   hold  hold:off   what a menu over the street does (SS.Sim.setHold): no Snatcher or stunt starts, running ones freeze
 *   sam              Sour Sam is on the street now, whatever the day (put it before 'start' for a real day with him; after 'start' or
 *                    with 'scene' his stand is put up at once). sam:off = he has not arrived yet
 *   sam:smug         hold a mood for the art: sour | smug | sulking | shocked | happy (sam:mood=smug is the same). In the morning and
 *                    after closing the week's score and trophy are set to give that mood instead (shocked needs a running day)
 *   trick:mascot     he starts a stunt now: mascot | sale | sign | jingle (trick:off ends it); put it after 'start' or 'scene'
 *   samq:3           put 3 walkers in his line (0..3); with 'scene' they are already standing there
 *   samsale          today is his Big Sale (the 'rival' news day, retitled)
 *   week:6           the Street Showdown is on day 6 of 7      score:120-90   the week's cups, you-Sam      ease:2   rematch ease 0..3
 *   trophy:you       who holds the trophy: you | sam | none
 *   showdown         tonight is the last night of the Showdown (week:7). samwin / samlose (or showdown:win / showdown:lose) also
 *                    fix who wins it; at the carnival samwin counts the whole week as played there, so he joins that night
 *   samjoin          Sam is your partner now (no rival stand, faster counter); sends 'sam:join'
 *   own:40           his own trade today is 40 cups, spread over the day (after 'start'; own:0 = only people you turn away)
 *                    no contest (nobody sold a cup all week): #debug=new,sam,score:0-0,showdown,stock,start,finish
 * e.g. index.html#debug=new,truck,city:neon,stock,start,groceries   or   #debug=new,ownall,look:stand.paint=squeezy
 *      #debug=new,franchise,franchise,zest:40,open:franchise   or   #debug=new,ch2,stock,start,perfect
 *      #debug=new,day:6,stock,start,pot:8,snatch:gull   or   #debug=new,day:6,stock,start,dog:Pip=2,snatch:fox=left@flee,pause
 *      #debug=new,cash:300,day:6,dog:Pip=2,dealer,open:dealer   or   #debug=scene,dog:5,pot:6,snatch:raccoon=right@warn,squeezer:m
 *      #debug=new,cash:500,sam,loc:beach,stock,start,samq:3,trick:sale,pause   or   #debug=new,sam,score:120-90,week:7,samwin,stock,start,finish
 *      #debug=scene,sam:smug,trick:mascot   or   #debug=new,cash:999,loc:carnival,sam,samwin,stock,start,finish   or   #debug=new,samjoin,stock,start
 *      #debug=new,stock,start,parade   or   #debug=new,items:all=1,rings:all=3,stock,start,rain:15   or   #debug=new,away:20,daily:3,greet
 */
(function () {
  'use strict';
  var SS = window.SS, W = SS.W;
  var WX = {
    sunny: { wet: 0, heat: 0.1, cloud: 0.22, storm: 0 }, heatwave: { wet: 0, heat: 1, cloud: 0.05, storm: 0 },
    cloudy: { wet: 0, heat: 0, cloud: 0.75, storm: 0 }, rainy: { wet: 0.7, heat: 0, cloud: 0.9, storm: 0 },
    storm: { wet: 1, heat: 0, cloud: 1, storm: 1 }
  };

  var REG_KINDS = ['jogger', 'elder', 'kid', 'office', 'teen', 'parent', 'tourist', 'skater'];
  function fakeRegulars(n) {
    var st = SS.state, out = [], i, k;
    for (i = 0; i < n; i++) {
      k = REG_KINDS[i % REG_KINDS.length];
      out.push({ id: 'r' + (i + 1), name: SS.DATA.regularNames[k][i % 8], kind: k, seed: 4242 + i * 977,
        streak: [7, 3, 1, 12, 0, 5, 2, 9][i % 8], best: 12, visits: 4 + i, strikes: 0, since: 1, lastDay: Math.max(1, (st.day || 2) - 1) });
    }
    st.regulars = out;
    return out;
  }
  /* 'scene' and 'crowd' build their people here: the fields the art reads, as sim.js spawn() makes them */
  function fakeCustomer(id, kind, x, lane, dir, state, extra) {
    return Object.assign({ id: id, kind: kind, seed: id * 7919, x: x, lane: lane, dir: dir, speed: state === 'queue' || state === 'order' ? 0 : 55,
      state: state, stateT: 1.3, hasDrink: false, mood: 0.2, patience: 0.8, bubble: null, qty: 1, regularId: null, streak: 0, mult: 1 }, extra || {});
  }
  var CROWD_ID = 100, CROWD_MAX = 300;               // ids 100..399: 'scene' uses 1..12, Sam's faked line 800+, a Snatcher 900+
  /** crowd:N, after 'scene': n people on the street in all. Everything comes from SS.hash, so the frame is the same every time. */
  function fakeCrowd(n) {
    var st = SS.state, td = st && st.today, list, regs, i, id, band, kind, state, g, c, bub;
    function h(k) { return SS.hash(id * 131 + k); }
    if (!SS.debugNoSim || !td) { console.warn('[SS.Debug] crowd: put it after scene (it fakes people, the sim would walk them off)'); return; }
    n = Math.max(0, Math.min(CROWD_MAX, Math.floor(Number(n)) || 0));
    list = td.customers = td.customers.filter(function (x) { return x.id < CROWD_ID || x.id >= CROWD_ID + CROWD_MAX; });   // a second crowd:N replaces the first
    regs = (st.regulars || []).filter(function (r) { return !list.some(function (x) { return x.regularId === r.id; }); });
    for (i = 0; list.length < n; i++) {
      id = CROWD_ID + i;
      g = regs[i] || null;
      kind = g ? g.kind : REG_KINDS[Math.floor(h(1) * REG_KINDS.length) % REG_KINDS.length];
      band = W.PASS_LANES[h(2) < 0.36 ? 0 : 1];      // the sim's own split between the back band and the front band
      state = h(3) < 0.2 ? 'leave' : 'walk';
      bub = h(4) >= 0.25 ? null : (state === 'leave' ? ['happy', 'love', 'meh', 'tip'] : ['thirsty', 'pricey', 'wait', 'soldout'])[Math.floor(h(5) * 4) % 4];
      c = fakeCustomer(id, kind, 20 + 960 * ((i * 0.618034 + h(6) * 0.04) % 1), band[0] + (band[1] - band[0]) * h(7), h(8) < 0.5 ? 1 : -1, state, {
        speed: kind === 'skater' ? 120 : kind === 'jogger' ? 105 : 55, stateT: 1.3 + 3 * h(9), hasDrink: state === 'leave',
        mood: state !== 'leave' ? 0.2 : bub === 'meh' ? -0.3 : 0.7, bubble: bub ? { type: bub, ttl: 2, max: 2.5 } : null
      });
      if (g) { c.seed = g.seed; c.regularId = g.id; c.streak = g.streak; c.mult = SS.loyaltyMult(g.streak); }
      list.push(c);
    }
  }
  function fakeDealer() {
    var st = SS.state;
    st.dealer = { day: st.day, offers: [
      { id: 'flyers', kind: 'boost', sold: false }, { id: 'golden', kind: 'boost', sold: true },
      { id: 'shield', kind: 'boost', sold: false }, { id: 'cotton', kind: 'limited', sold: false }] };
    st.boosts = st.boosts || [];
    if (st.boosts.indexOf('golden') < 0) st.boosts.push('golden');
  }

  // same shape as sim.js freshTruck(); set directly so it works in any phase (buyTruck needs the shop open)
  function ownTruck(st) {
    if (!st.truck) st.truck = { at: 'home', route: null, open: true, price: SS.DATA.truck.priceStart, daysAt: 0, visited: ['home'],
      total: { days: 0, cups: 0, revenue: 0, costs: 0, profit: 0 } };
    return st.truck;
  }
  function momIn3s() {
    var td = SS.state.today;
    if (td) td.groceries = { at: td.clock + 3, eta: SS.DATA.groceries.eta, done: false, items: { lemons: 70, sugar: 50, ice: 180, cups: 110 } };
  }
  function custom(st) { return st.custom || (st.custom = SS.DATA.customDefaults()); }
  // same shape as sim.js freshFranchise(), for hand-built states ('scene')
  function fr(st) { return st.franchise || (st.franchise = { level: 0, ch2: false, zest: 0, zestTotal: 0, perks: {}, career: { earnings: 0, cups: 0, days: 0, perfect: 0 }, history: [] }); }
  function mogul(st, Sim) {
    var m = SS.DATA.milestones.filter(function (x) { return x.final; })[0];
    st.lifetimeEarnings = Math.max(st.lifetimeEarnings || 0, m.target);
    if (Sim.checkGoals) Sim.checkGoals();
  }
  function perfectSqueeze(st, Sim) {
    var td = st.today;
    if (st.phase !== 'day' || !td || SS.debugNoSim) { console.warn('[SS.Debug] perfect: open the stand first (start)'); return; }
    if (td.pitcher.brew == null) { td.pitcher.cups = 0; Sim.update(1 / 60); }       // empty the pitcher so the next batch starts mixing
    if (!td.squeeze || td.squeeze.judged) { console.warn('[SS.Debug] perfect: no batch to squeeze'); return; }
    td.squeeze.t0 = td.clock - SS.DATA.squeeze.period * 0.25 * ((st.settings && st.settings.speed) || 1);   // the lemon in the middle of the meter
    Sim.tapStand();
  }
  // same shape as sim.js rollParade()
  function paradeIn1s(st) {
    var td = st.today, Q = SS.DATA.parade;
    if (st.phase !== 'day' || !td || SS.debugNoSim) { console.warn('[SS.Debug] parade: open the stand first (start)'); return; }
    td.parade = { at: td.clock + 1, until: td.clock + 1 + Q.ready, state: 'later', start: 0, sizes: [Q.groupSize[0], Q.groupSize[1]], ids: [], served: 0, bonus: 0, item: null };
  }
  /* The tip pot, Snatchers and the dog. Same shapes as sim.js: today.snatch = { plan, done, cur } (rollSnatch / snatchStep),
     state.dog = { name, train, days, saves }; always tipPot + loot carried + tipsStolen === tipsEarned. */
  function cents(n) { return Math.round(n * 100) / 100; }
  function setPot(td, n) {
    var c = td.snatch && td.snatch.cur, was = td.tipPot || 0;
    td.tipPot = Math.max(0, cents(Number(n) || 0));
    td.tipsStolen = td.tipsStolen || 0;
    td.tipsEarned = cents(td.tipPot + td.tipsStolen + (c ? c.loot : 0));
    SS.emit('tips', { pot: td.tipPot, delta: cents(td.tipPot - was), reason: 'tip' });
  }
  var snatchN = 0;
  /** a: '' | kind | kind=left|right | kind=side@phase | kind@phase */
  function snatch(st, a) {
    var Q = SS.DATA.snatch, td = st.today, m = /^([a-z]*)(?:=([a-z]+))?(?:@([a-z]+))?$/.exec(a || '') || [], kind = Q.kinds[m[1]] ? m[1] : 'raccoon';
    var side = m[2] === 'left' ? -1 : 1, phase = m[3] || (SS.debugNoSim ? 'sneak' : ''), S, c, p, id;
    if (st.phase !== 'day' || !td) { console.warn('[SS.Debug] snatch: open the stand first (start)'); return; }
    if ((m[1] && !Q.kinds[m[1]]) || (phase && ['warn', 'sneak', 'flee', 'run'].indexOf(phase) < 0)) { console.warn('[SS.Debug] snatch: unknown kind or phase in', a); return; }
    S = td.snatch || (td.snatch = { plan: [], done: 0, cur: null });
    if (!(td.tipPot >= Q.minPot * st.price && td.tipPot >= 2)) setPot(td, Math.max(8, st.price * 4));
    if (Q.maxLoss * td.tipsEarned - td.tipsStolen < 1) { td.tipsStolen = 0; setPot(td, td.tipPot); }
    if (!phase) { S.plan.splice(S.done, 0, { at: td.clock + 1, kind: kind, side: side }); return; }
    p = phase === 'warn' ? 0 : 0.5; id = 900 + (++snatchN);
    c = S.cur = { id: id, kind: kind, side: side, phase: phase, t: 0, p: p, x: W.STAND_X + side * Q.enter * (1 - p), loot: 0, flies: !!Q.kinds[kind].flies };
    if (phase === 'warn') SS.emit('snatcher:warn', { id: id, kind: kind, side: side, eta: Q.warn });
    else if (phase === 'sneak') SS.emit('snatcher:sneak', { id: id, kind: kind });
    else if (phase === 'run') SS.emit('snatcher:chased', { id: id, kind: kind, by: 'tap', phase: 'sneak' });
    else {
      c.loot = Math.min(td.tipPot, Math.max(Q.minLoot, Math.round(td.tipPot * (Q.kinds[kind].share[0] + Q.kinds[kind].share[1]) * 10) / 20));
      td.tipPot = cents(td.tipPot - c.loot);
      SS.emit('tips', { pot: td.tipPot, delta: -c.loot, reason: 'snatch' });
      SS.emit('snatcher:grab', { id: id, kind: kind, loot: c.loot, pot: td.tipPot });
    }
  }
  /** a: '' | name | level | name=level */
  function ownDog(st, a) {
    var Q = SS.DATA.dog, kv = (a || '').split('='), name = kv[0], lvl = kv[1];
    if (/^\d+$/.test(name)) { lvl = name; name = ''; }
    if (!st.dog) st.dog = { name: Q.names[0], train: 0, days: 0, saves: 0 };
    name = name.replace(/[^A-Za-z0-9 '\-]/g, '').slice(0, Q.nameMax).trim();
    if (name) st.dog.name = name;
    if (lvl != null) st.dog.train = Math.max(0, Math.min(Q.train.length, Math.floor(Number(lvl)) || 0));
  }

  /* Sour Sam. Same shapes as sim.js: state.sam = { met, joined, wins, losses, trophy, ease, week: { n, days, you, sam, top } } (freshSam),
     today.sam = { tier, price, yours, want, lastChange, queue, serving, cups, served, own, ownSold, stuntCups, mood, shockT, stunts, trick,
     sale, shut } (rollSam). A stand put up here has no trade of its own (own 0); own:N gives it some. */
  var SAM_MOODS = ['sour', 'smug', 'sulking', 'shocked', 'happy'];
  function samState(st) {
    return st.sam || (st.sam = { met: false, joined: false, wins: 0, losses: 0, trophy: null, ease: 0, week: { n: 1, days: 0, you: 0, sam: 0, top: 0 } });
  }
  function samTier(st) { var i, L = SS.DATA.locations; for (i = 0; i < L.length; i++) if (L[i].id === st.location) return Math.min(i, SS.DATA.sam.tiers.length - 1); return 0; }
  /** his stand for the running day, as rollSam would build it (no stunts planned: use trick:<id>) */
  function samDay(st) {
    var td = st.today, Q = SS.DATA.sam, tier = samTier(st), T = Q.tiers[tier], Z = samState(st);
    if (st.phase !== 'day' || !td) return null;
    if (!td.sam) {
      td.sam = { tier: tier, price: Math.round(Math.max(Q.floor * T.fair, Math.min(Q.ceil * T.fair, st.price * Math.min(1, T.undercut + Q.ease.undercut * Z.ease))) * 20) / 20,
        yours: st.price, want: null, lastChange: td.clock || 0, queue: [], serving: null, cups: 0, served: 0, own: 0, ownSold: 0, stuntCups: 0, mood: 'sour', shockT: 0, stunts: [], trick: null,
        sale: !!(st.event && st.event.id === 'rival'), shut: false };
    }
    return td.sam;
  }
  function samOnStreet(st) {
    var Z = samState(st);
    SS.DATA.sam.firstDay = 1;
    Z.met = true; Z.joined = false;
    samDay(st);
  }
  /** hold a mood: during the day it is pinned (today.sam.force); otherwise the week's score and trophy are set to give it */
  function samMood(st, mood) {
    var Z = samState(st), S, wk = Z.week;
    if (SAM_MOODS.indexOf(mood) < 0) { console.warn('[SS.Debug] sam: unknown mood', mood, '(' + SAM_MOODS.join(' ') + ')'); return; }
    if (mood === 'happy') { samJoin(st); return; }
    samOnStreet(st);
    S = st.today && st.today.sam;
    if (S) { S.force = S.mood = mood; if (mood === 'shocked') S.shockT = 99; SS.emit('sam:mood', { mood: mood }); return; }
    if (mood === 'shocked') { console.warn('[SS.Debug] sam:shocked needs a running day (start)'); return; }
    wk.days = Math.max(1, wk.days);
    if (mood === 'smug') { wk.you = 80; wk.sam = 95; } else if (mood === 'sulking') { wk.you = 120; wk.sam = 60; } else { wk.you = 100; wk.sam = 95; }
  }
  function samTrick(st, id) {
    var S, Q = SS.DATA.sam.tricks, was;
    samOnStreet(st);
    S = samDay(st);
    if (!S) { console.warn('[SS.Debug] trick: open the stand first (start)'); return; }
    was = S.trick;
    if (id === 'off' || id === '') { S.trick = null; if (was) SS.emit('sam:trick', { id: was.id, on: false, by: 'time' }); return; }
    if (!Q[id]) { console.warn('[SS.Debug] trick: unknown stunt', id, '(' + Object.keys(Q).join(' ') + ')'); return; }
    if (was) SS.emit('sam:trick', { id: was.id, on: false, by: 'time' });
    S.trick = { id: id, left: SS.debugNoSim ? 99 : Q[id].len };
    SS.emit('sam:trick', { id: id, on: true, len: S.trick.left });
  }
  /** n walkers in his line. With the sim running, plain passers-by are sent over (they walk to their place); with 'scene' they stand there. */
  /** his line is cut to n people; the others walk off */
  function samLeave(td, n) {
    var S = td.sam, i, c;
    if (!S) return;
    S.queue.splice(n).forEach(function (id) { for (i = 0; i < td.customers.length; i++) { c = td.customers[i]; if (c.id === id) { c.state = 'leave'; c.stateT = 0; c.dir = 1; c.speed = 40; } } });
    if (S.serving && S.queue[0] !== S.serving.id) S.serving = null;
  }
  function samQueue(st, n) {
    var S, td = st.today, i, c, id;
    samOnStreet(st);
    S = samDay(st);
    if (!S) { console.warn('[SS.Debug] samq: open the stand first (start)'); return; }
    n = Math.max(0, Math.min(SS.DATA.sam.queueMax, Math.floor(Number(n)) || 0));
    samLeave(td, n);
    for (i = 0; i < td.customers.length && S.queue.length < n; i++) {
      c = td.customers[i];
      if (c.state !== 'walk' || c.regularId || c.group || c.kind === 'vip' || c.sam || SS.debugNoSim) continue;
      c.state = 'rival'; c.stateT = 0; c.sam = true; c._hover = false;
      S.queue.push(c.id);
      SS.emit('sam:queue', { c: c, why: 'spill' });
    }
    if (!SS.debugNoSim) { if (S.queue.length < n) console.warn('[SS.Debug] samq: only ' + S.queue.length + ' walkers on the street to send'); return; }
    for (i = S.queue.length; i < n; i++) {
      id = 800 + i;
      c = { id: id, kind: ['teen', 'parent', 'kid'][i % 3], seed: id * 7919, x: W.SAM_SERVE_X + i * W.SAM_GAP, lane: W.SAM_QUEUE_LANE, dir: -1, speed: 0, state: 'rival', stateT: 1,
        hasDrink: false, mood: 0.1, patience: 1, bubble: null, qty: 1, group: false, regularId: null, streak: 0, mult: 1, sam: true, samDrink: false };
      td.customers.push(c);
      S.queue.push(id);
    }
    if (S.queue.length && !S.serving) S.serving = { id: S.queue[0], p: 0.4 };
  }
  /** tonight settles the Showdown; who = 'you' | 'sam' fixes the winner whatever today sells */
  function samFinal(st, who) {
    var Z = samState(st), wk = Z.week, Q = SS.DATA.sam;
    samOnStreet(st);
    wk.days = Q.week - 1;
    if (who === 'you') { wk.you = Math.max(wk.you, wk.sam + 500); if (samTier(st) >= SS.DATA.locations.length - 1) wk.top = wk.days; }
    else if (who === 'sam') wk.sam = Math.max(wk.sam, wk.you + 5000);
  }
  function samJoin(st) {
    var Z = samState(st);
    Z.met = true; Z.joined = true; Z.trophy = 'you'; Z.wins = Math.max(1, Z.wins);
    if (st.today) { samLeave(st.today, 0); st.today.sam = null; }
    setTimeout(function () { SS.emit('sam:join', {}); }, 60);
  }

  function rainNow(t) {
    var td = SS.state.today;
    if (!td) return;
    td.weatherNow = { type: 'rainy', temp: t };
    SS.emit('weather:change', { type: 'rainy', temp: t });
  }
  function rainAtStart(t) { SS.on('day:start', function once() { SS.off('day:start', once); rainNow(t); }); }
  /** items:all=2 / rings:chime=5 -> set that many in state.items / state.rings */
  function fill(st, key, a, max) {
    var kv = a.split('='), n = Math.max(0, Math.min(max, Math.floor(Number(kv[1])) || 0)), bag = st[key] || (st[key] = {});
    SS.DATA.itemOrder5.forEach(function (id) { if (kv[0] === 'all' || kv[0] === id) bag[id] = n; else if (!(bag[id] >= 0)) bag[id] = 0; });
    if (kv[0] !== 'all' && SS.DATA.itemOrder5.indexOf(kv[0]) < 0) console.warn('[SS.Debug] unknown item', kv[0]);
  }
  /** Edit the save on disk (and the game in memory, in the morning or after closing), so the next Continue sees it. */
  function patchSave(fn) {
    var st = SS.state, raw = null;
    try { raw = JSON.parse(localStorage.getItem(SS.SAVE_KEY)); } catch (e) { raw = null; }
    if (!raw || typeof raw !== 'object') { console.warn('[SS.Debug] no save to change: start a game first (new)'); return; }
    fn(raw);
    if (st && (st.phase === 'prep' || st.phase === 'results')) fn(st);
    try { localStorage.setItem(SS.SAVE_KEY, JSON.stringify(raw)); } catch (e) { console.warn('[SS.Debug] could not write the save', e); }
  }
  function own(st, target, slot, id) {
    var list = SS.DATA.custom[target] && SS.DATA.custom[target][slot], d = Array.isArray(list) ? SS.DATA.byId(list, id) : null, key = target + '.' + slot + '.' + id;
    if (d && d.cost > 0 && custom(st).owned.indexOf(key) < 0) st.custom.owned.push(key);
    return d;
  }

  function fakeScene() {
    var st = SS.state || (SS.state = {});
    var keep = { location: st.location, upgrades: st.upgrades, flavor: st.flavor };
    Object.assign(st, {
      v: 1, seed: 7, phase: 'day', day: 3, cash: 57.5, lifetimeEarnings: 120, lifetimeCups: 96, reputation: 3.4,
      location: keep.location || 'street', unlockedLocations: ['street'],
      upgrades: keep.upgrades || { pitcher: 1, juicer: 1, cooler: 1, stand: 1, awning: 1, sign: 1, tipjar: 1, helper: 0, speaker: 0 },
      flavor: keep.flavor || 'classic', flavors: ['classic'],
      stock: { lemons: 30, sugar: 30, ice: 100, cups: 60 }, cart: { lemons: 0, sugar: 0, ice: 0, cups: 0 },
      recipe: { lemons: 4, sugar: 4, ice: 2 }, price: 1.25,
      market: { lemons: 2.6, sugar: 1.8, ice: 1.2, cups: 1.5 },
      forecast: { type: 'sunny', temp: 27, confidence: 0.8 }, weather: { type: 'sunny', temp: 27 }, event: null,
      milestonesDone: ['first'], stats: { days: 2, bestProfit: 14, bestCups: 22, tips: 2, served: 40 }, history: [],
      lastResult: null, settings: { sfx: false, music: false, speed: 1, reducedMotion: false, squeezer: (st.settings && st.settings.squeezer) || 'female' }, tutorial: { done: true }, won: false,
      regulars: [], boosts: [], dealer: null, dog: st.dog || null,
      sam: st.sam && st.sam.met ? st.sam : { met: true, joined: false, wins: 1, losses: 1, trophy: 'you', ease: 0, week: { n: 3, days: 3, you: 96, sam: 71, top: 0 } }
    });
    fakeRegulars(4);
    fakeDealer();
    var id = 0;
    function c(kind, x, lane, dir, state, extra) { return fakeCustomer(++id, kind, x, lane, dir, state, extra); }
    var q = [
      c('parent', W.SERVE_X, W.QUEUE_LANE, 1, 'order'),
      c('jogger', W.SERVE_X - W.QUEUE_GAP, W.QUEUE_LANE, 1, 'queue', { seed: 4242, regularId: 'r1', streak: 7, mult: SS.loyaltyMult(7) }),
      c('jogger', W.SERVE_X - 2 * W.QUEUE_GAP, W.QUEUE_LANE, 1, 'queue', { patience: 0.25, bubble: { type: 'wait', ttl: 2, max: 2.5 } }),
      c('elder', W.SERVE_X - 3 * W.QUEUE_GAP, W.QUEUE_LANE, 1, 'queue')
    ];
    var others = [
      c('teen', 640, 0.82, 1, 'leave', { hasDrink: true, mood: 0.9, bubble: { type: 'love', ttl: 2, max: 2.5 }, seed: 4242 + 4 * 977, regularId: 'r5', streak: 1, mult: SS.loyaltyMult(1) }),
      c('tourist', 760, 0.92, -1, 'walk', { bubble: { type: 'pricey', ttl: 2, max: 2.5 } }),
      c('office', 120, 0.1, 1, 'walk'),
      c('skater', 860, 0.12, -1, 'walk', { speed: 120 }),
      c('kid', 40, 0.9, 1, 'approach', { bubble: { type: 'thirsty', ttl: 2, max: 2.5 } }),
      c('vip', 930, 0.78, -1, 'approach', { bubble: { type: 'star', ttl: 2, max: 2.5 } }),
      c('parent', 700, 0.16, 1, 'leave', { hasDrink: true, mood: -0.6, bubble: { type: 'sour', ttl: 2, max: 2.5 } }),
      c('jogger', 220, 0.95, -1, 'walk', { speed: 105 })
    ];
    st.today = {
      clock: 30, t: 0.4, customers: q.concat(others), queue: q.map(function (x) { return x.id; }),
      serving: { id: q[0].id, p: 0.55 }, pitcher: { cups: 5, max: 12, brew: null },
      sold: 14, revenue: 17.5, tipsEarned: 1.2, tipPot: 1.2, tipsStolen: 0, snatch: { plan: [], done: 0, cur: null },
      tips: [{ id: 1, x: 300, lane: 0.82, amount: 0.5, ttl: 5 }, { id: 2, x: 610, lane: 0.7, amount: 0.25, ttl: 3 }],
      bell: { cd: 6, max: 20, active: 0 }, soldOut: null, weatherNow: { type: 'sunny', temp: 27 },
      missed: { pricey: 2, wait: 1, soldout: 0, quit: 0 }, hourly: [1, 2, 3, 4, 2, 1, 1, 0, 0], loyalty: 2.4
    };
    SS.debugNoSim = true;
    if (st.sam.met && !st.sam.joined) { samDay(st).cups = 9; st.today.sam.served = 8; st.today.sam.mood = 'sour'; samQueue(st, 2); }
  }

  /** 'pause': main.js unpauses on every 'phase' event and boot sends one right after these commands, so a plain setPaused(true) here
   *  never held. The next "unpause" is dropped (once): the game stands still from the first frame, and Space or Resume works as ever. */
  function holdFromBoot() {
    var real = SS.setPaused;
    real(true);
    if (real.once) return;                           // 'pause' twice
    SS.setPaused = function (p) { if (p) real(p); else SS.setPaused = real; };
    SS.setPaused.once = true;
  }

  function run(k, a) {
    var st = SS.state, Sim = SS.Sim, dbg = SS.debugEnv, kv, i;
    switch (k) {
      case 'scene': fakeScene(); break;
      case 'new': Sim.newGame(); break;
      case 'cash': st.cash = Number(a); break;
      case 'regs': fakeRegulars(Number(a) || 5); break;
      case 'crowd': fakeCrowd(a); break;
      case 'dealer': fakeDealer(); break;
      case 'arrive': case 'leave': setTimeout(function () { if (SS.Actors && SS.Actors.replay) SS.Actors.replay(k); }, 60); break;
      case 'boost': st.boosts = st.boosts || []; if (st.boosts.indexOf(a) < 0) st.boosts.push(a); break;
      case 'truck': ownTruck(st); st.cash = (st.cash || 0) + 3000; break;
      case 'city':
        if (!SS.DATA.byId(SS.DATA.cities, a)) { console.warn('[SS.Debug] unknown city', a); break; }
        kv = ownTruck(st);
        kv.at = a; kv.route = null; kv.open = true; kv.daysAt = 0;
        if (kv.visited.indexOf(a) < 0) kv.visited.push(a);
        break;
      case 'groceries':
        if (st.phase === 'day' && st.today) momIn3s();
        else SS.on('day:start', function once() { SS.off('day:start', once); momIn3s(); });
        break;
      case 'look':
        kv = a.split('=');
        i = kv[0].split('.');
        if (i[1] !== 'name' && !own(st, i[0], i[1], kv[1])) { console.warn('[SS.Debug] unknown look', a); break; }
        if (i[1] === 'decor' && custom(st).stand.decor.indexOf(kv[1]) >= 0) break;     // already up: customSet would take it down
        if (Sim.customSet) Sim.customSet(i[0], i[1], kv[1]);
        break;
      case 'ownall':
        Object.keys(SS.DATA.customSlots).forEach(function (t) {
          SS.DATA.customSlots[t].forEach(function (slot) {
            (Array.isArray(SS.DATA.custom[t][slot]) ? SS.DATA.custom[t][slot] : []).forEach(function (d) { own(st, t, slot, d.id); });
          });
        });
        break;
      case 'mogul': mogul(st, Sim); break;
      case 'franchise':
        if (SS.state.phase === 'day') Sim.closeEarly();
        if (Sim.franchiseInfo && !Sim.franchiseInfo().ready) mogul(SS.state, Sim);
        kv = Sim.franchise ? Sim.franchise() : { ok: false, reason: 'no Sim.franchise' };
        if (!kv.ok) console.warn('[SS.Debug] franchise:', kv.reason);
        break;
      case 'zest': kv = fr(st); kv.zest = Math.max(0, Math.floor(Number(a)) || 0); kv.zestTotal = Math.max(kv.zestTotal || 0, kv.zest); break;
      case 'perk':
        kv = a.split('=');
        i = SS.DATA.byId(SS.DATA.perks, kv[0]);
        if (!i) { console.warn('[SS.Debug] unknown perk', a); break; }
        fr(st).perks[kv[0]] = Math.max(0, Math.min(i.max, Math.floor(Number(kv[1])) || 0));
        break;
      case 'ch2':
        if (!fr(st).ch2) { st.franchise.ch2 = true; setTimeout(function () { SS.emit('chapter', { n: 2 }); }, 60); }
        break;
      case 'perfect': perfectSqueeze(st, Sim); break;
      case 'parade': paradeIn1s(st); break;
      case 'items': fill(st, 'items', a, SS.DATA.itemRules.maxEach); break;
      case 'rings': fill(st, 'rings', a, SS.DATA.itemRules.maxRings); break;
      case 'rain':
        kv = a === '' || !isFinite(Number(a)) ? 15 : Number(a);
        if (st.phase === 'day' && st.today) rainNow(kv);
        else rainAtStart(kv);
        break;
      case 'away': kv = SS.now() - (Number(a) || 0) * 3600000; patchSave(function (o) { o.seen = kv; }); break;
      case 'daily':
        i = Math.max(1, Math.min(7, Math.floor(Number(a)) || 1));
        kv = new Date(SS.now()); kv.setDate(kv.getDate() - 1);
        kv = { last: SS.dayKey(kv.getTime()), streak: i - 1 };      // yesterday was day N-1, so day N is waiting today
        patchSave(function (o) { o.daily = { last: kv.last, streak: kv.streak }; });
        break;
      case 'greet': if (!Sim.continueGame()) console.warn('[SS.Debug] greet: no save to continue'); break;
      case 'pot':
        if (st.phase === 'day' && st.today) setPot(st.today, a);
        else console.warn('[SS.Debug] pot: open the stand first (start)');
        break;
      case 'snatch': case 'snatcher':
        if (st.phase === 'day' && st.today) snatch(st, a);
        else SS.on('day:start', function once() { SS.off('day:start', once); snatch(SS.state, a); });
        break;
      case 'dog': ownDog(st, a); break;
      case 'train': ownDog(st, String(Math.floor(Number(a)) || 0)); break;
      case 'lesson': if (st.dealer) delete st.dealer.trained; break;
      case 'squeezer':
        kv = a === 'm' || a === 'male' ? 'male' : a === 'f' || a === 'female' ? 'female' : '';
        if (!kv) { console.warn('[SS.Debug] squeezer: male or female'); break; }
        st.settings.squeezer = kv;
        SS.emit('settings', { key: 'squeezer', value: kv });
        break;
      case 'hold': Sim.setHold(a !== 'off'); break;
      case 'sam':
        kv = a.indexOf('mood=') === 0 ? a.slice(5) : a;
        if (kv === '' || kv === 'on') samOnStreet(st);
        else if (kv === 'off') { i = samState(st); i.met = false; i.joined = false; if (st.today) { samLeave(st.today, 0); st.today.sam = null; } }
        else samMood(st, kv);
        break;
      case 'trick': samTrick(st, a); break;
      case 'samq': samQueue(st, a); break;
      case 'own':
        samOnStreet(st); i = samDay(st);
        if (!i) { console.warn('[SS.Debug] own: open the stand first (start)'); break; }
        i.own = Math.max(0, Math.floor(Number(a)) || 0);          // cups already sold stay sold; the rest of the day follows the new number
        break;
      case 'samsale':
        samOnStreet(st);
        kv = SS.DATA.byId(SS.DATA.events, 'rival');
        st.event = { id: kv.id, title: SS.DATA.sam.sale.title, desc: SS.DATA.sam.sale.desc, icon: kv.icon, known: kv.known, sam: true };
        if (st.today && st.today.sam) st.today.sam.sale = true;
        break;
      case 'week': samOnStreet(st); samState(st).week.days = Math.max(0, Math.min(SS.DATA.sam.week, Math.floor(Number(a)) || 1) - 1); break;
      case 'score':
        kv = a.split('-');
        samOnStreet(st); i = samState(st).week;
        i.you = Math.max(0, Math.floor(Number(kv[0])) || 0); i.sam = Math.max(0, Math.floor(Number(kv[1])) || 0); i.days = Math.max(1, i.days);
        break;
      case 'ease': samState(st).ease = Math.max(0, Math.min(SS.DATA.sam.easeMax, Math.floor(Number(a)) || 0)); break;
      case 'trophy': samState(st).trophy = a === 'you' || a === 'sam' ? a : null; break;
      case 'showdown': samFinal(st, a === 'win' ? 'you' : a === 'lose' ? 'sam' : ''); break;
      case 'samwin': samFinal(st, 'you'); break;
      case 'samlose': samFinal(st, 'sam'); break;
      case 'samjoin': samJoin(st); break;
      case 'rep': st.reputation = Number(a); break;
      case 'day': st.day = Number(a); break;
      case 'loc':
        st.location = a; dbg.loc = a;
        if (st.unlockedLocations && st.unlockedLocations.indexOf(a) < 0) st.unlockedLocations.push(a);
        break;
      case 'up':
        kv = a.split('=');
        if (kv[0] === 'all') for (i in st.upgrades) { var d = SS.DATA.byId(SS.DATA.upgrades, i); st.upgrades[i] = Math.min(Number(kv[1]), d ? d.levels.length : 0); }
        else st.upgrades[kv[0]] = Number(kv[1]);
        break;
      case 'flavor': st.flavor = a; if (st.flavors.indexOf(a) < 0) st.flavors.push(a); break;
      case 'stock': st.stock = { lemons: 80, sugar: 80, ice: 300, cups: 150 }; break;
      case 'buy': SS.DATA.itemOrder.forEach(function (it) { Sim.setCart(it, 2); }); break;
      case 'start': Sim.startDay(); break;
      case 'adv': for (i = 0; i < Number(a) * 30 && SS.state.phase === 'day'; i++) Sim.update(1 / 30); break;
      case 'finish': for (i = 0; i < 20000 && SS.state.phase === 'day'; i++) Sim.update(1 / 30); break;
      case 'next': Sim.nextDay(); break;
      case 'open':
        setTimeout(function () {
          if (a === 'settings') { if (SS.UI && SS.UI.openSettings) SS.UI.openSettings(); }
          else if (SS.Screens) SS.Screens.open(a);
        }, 60);
        break;
      case 'dayT': dbg.dayT = Number(a); break;
      case 'weather':
        dbg.weather = Object.assign({ type: a }, WX[a] || WX.sunny);
        if (st && st.today) st.today.weatherNow.type = a;
        break;
      case 't': dbg.t = Number(a); break;
      case 'wind': dbg.wind = Number(a); break;
      case 'pause': holdFromBoot(); break;
      case 'speed': st.settings.speed = Number(a); break;
      case 'reduced': st.settings.reducedMotion = true; break;
      case 'emit': setTimeout(function () { SS.emit(a, {}); }, 60); break;
      case 'fx':
        setTimeout(function () {
          var v = SS.view, FX = SS.FX;
          if (!FX) return;
          if (a === 'confetti') FX.confetti({ x: v.w / 2, y: v.h * 0.3, count: 160 });
          else if (a === 'coins') FX.coinsTo(v.toX(W.SERVE_X), v.laneY(0.5) - 80, { x: 120, y: 30 }, 12);
          else if (a === 'sale') {
            var c0 = SS.state.today && SS.state.today.customers[0];
            SS.emit('sale', { c: c0, price: 1.25, qty: 1, x: W.SERVE_X, lane: W.QUEUE_LANE });
          }
        }, 400);
        break;
      default: console.warn('[SS.Debug] unknown command', k);
    }
  }

  SS.Debug = {
    run: function () {
      var m = /debug=([^&]*)/.exec(decodeURIComponent(location.hash || ''));
      if (!m) return;
      SS.debugEnv = {};
      m[1].split(',').forEach(function (cmd) {
        if (!cmd) return;
        var i = cmd.indexOf(':'), k = i < 0 ? cmd : cmd.slice(0, i), a = i < 0 ? '' : cmd.slice(i + 1);
        try { run(k, a); } catch (e) { console.error('[SS.Debug] "' + cmd + '" failed', e); }
      });
    }
  };
})();
