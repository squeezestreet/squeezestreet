/* Squeeze Street — sim.js
 * The whole game simulation: mornings, the business day, customers, shop, save.
 * Pure logic. No DOM and no canvas, so it also loads in node for test/sim.test.js.
 * Builds SS.state and SS.Sim exactly as the contract in core.js describes.
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var SS = root.SS;
  if (!SS || !SS.DATA) return;
  var D = SS.DATA, W = SS.W, clamp = SS.clamp, lerp = SS.lerp;
  var ITEMS = D.itemOrder;
  var ITEM5 = D.itemOrder5, IR = D.itemRules;     // the five limited items (state.items / state.rings)

  /* Balance knobs that are not part of the DATA tables. test/sim.test.js checks the result. */
  var TUNE = {
    rate: 1.0,            // passers-by per second at traffic 1.0, before the time-of-day curve
    cap: 70,              // live crowd limit
    walk: 58,             // adult walking speed, world units a second
    notice: 210,          // how far from the stand people make up their minds
    interest: 0.5,        // chance a passer-by fancies a drink on a plain sunny day
    wtp: 1.3,             // dollars a plain customer will pay for a cup on a plain day
    serve: 1.3,           // seconds to pour one order with no helper
    helper: 0.4,          // each helper level serves this much faster
    multiPour: 0.08,      // extra pour time for each extra cup in an order
    patience: 17,         // seconds a patience-1.0 customer will stand in line
    discomfort: 0.6,      // extra patience drain in heat or rain with no shade
    lineTolerance: 0.95,  // share of their patience people will risk on the line they can see
    maxQueue: 9,
    gouge: 1.15,          // raise the price past this much of their limit and people in line walk off
    bellCd: 12, bellActive: 4.5, bellReach: 2.2, bellBoost: 1.35,
    tapBoost: 0.125, tapGap: 0.12, tapPour: 0.15,   // a tap while nobody is mixing speeds up the pour instead
    meltBase: 0.2, lemonSpoil: 0.25,
    idealLemons: 6, idealSugar: 5, sweetLean: 1.2,
    value0: 0.4,
    star0: 0.4, star1: 0.84,              // satisfaction that maps to 0 and to 5 stars
    repPull: 0.18, repN: 25, repVip: 0.3, // a full day of reviews moves the stars at most ~repPull of the way
    quitRep: 0.03,
    tipTtl: 7, tipFloor: 0.22,   // every happy customer has at least this tip chance, so coins drop several times a day
    loanCups: 6,          // Grandma steps in when you cannot make this many cups
    maxPacks: 99,
    closeMax: 25,         // after closing time the line is still served, for at most this long; then the rest walk off politely
    groupWtp: 1.3,        // a parade group came for lemonade: a generous budget instead of a passer-by's random one (a sky-high price still turns them away)
    // regulars
    regChance: 0.3,       // chance a delighted customer becomes a regular (shrinks as the list fills)
    regMood: 0.45,        // review mood needed to become one
    regCap: 12, regPerDay: 1,
    regHappy: 0.15,       // a regular's review mood at or above this keeps the streak going
    visit: 0.75, visitWet: 0.5, visitStorm: 0.3,   // chance a regular comes by, by weather
    regPatience: 0.08,    // extra patience per streak step (up to 10 steps)
    regLine: 2,           // regulars will join a line this many people longer than anyone else
    regLast: 0.8,         // regulars turn up by this point of the day, so they reach the stand before closing
    // Dex the Dealer
    flyers: 1.35, golden: 1.25, lucky: 2,
    dealerScale: [1, 2, 3.5, 6, 9],                  // boost prices by location, Maple Street .. carnival
    dexChance: 0.38,      // chance Dex rolls into town on a day from day 3 (day 2 he always comes): about 45% of days with dexGap
    dexGap: 3,            // never more than this many days in a row without him
    limitedChance: 0.45,  // chance one of his visits (from day 3) carries a limited flavor: about half of them with limitedGap
    limitedGap: 3,        // never more than this many visits in a row without one
    // food truck (the rest lives in DATA.truck / DATA.cities)
    truckNoise: 0.15,     // a trading day's crowd swings this much either way
    truckCrowd: 2.3,      // share of a city's passers-by who would stop, before weather, price and taste
    truckWtp: 1.8,        // what a cup is worth from the truck in a normal town (cities scale it by tolerance)
    appealWtp: 0.5,       // a stand that looks the part: people pay this share of its appeal more (works on busy days too, when the street is full)
    truckFatFloor: 0.55,  // staying put never thins the crowd below this share
    truckFlavor: 0.3      // share of a flavor's price premium and pull the truck gets (strangers on the road pay less for a fancy flavor)
  };
  var OUTCOMES = ['new', 'streak', 'broken', 'saved', 'lost', 'closed', 'away'];
  var BREAKS = ['taste', 'pricey', 'slow', 'wait', 'soldout', 'quit'];

  var WX_ORDER = ['storm', 'rainy', 'cloudy', 'sunny', 'heatwave'];
  var WX_WEIGHT = { storm: 5, rainy: 14, cloudy: 22, sunny: 43, heatwave: 16 };
  // Extra traffic swing by place: the beach lives and dies by the weather.
  var LOC_WX = { beach: { heatwave: 1.35, cloudy: 0.8, rainy: 0.5, storm: 0.4 } };

  /* Review lines, by feedback kind ------------------------------------- */
  var LINES = {
    great: ['Best lemonade on the block.', 'That hit the spot.', 'Tastes like summer in a cup.', 'I am telling everyone about this place.',
      'Perfectly sweet, perfectly tart.', 'Worth every cent.', 'Ice cold and just right.', 'Same time tomorrow, then.'],
    sour: ['Whoa. My whole face just puckered.', 'So sour my eyes are watering.', 'This needs a lot more sugar.', 'That is one angry lemon.',
      'My teeth are tingling.', 'Too tart for me.', 'I think the lemon won.'],
    sweet: ['It is like drinking syrup.', 'My dentist would faint.', 'Way too sugary.', 'Where did the lemon go?',
      'Sweet enough to glue my lips shut.', 'Tasty, but go easy on the sugar.', 'I can feel the sugar rush already.'],
    watery: ['Is this lemonade or lemon-scented water?', 'I can barely taste the lemon.', 'A bit thin for my taste.',
      'Did the lemons just wave at the pitcher?', 'Refreshing, but weak.', 'Mostly water, I think.', 'It needs more of everything.'],
    warm: ['Could use a lot more ice.', 'Lukewarm, on a day like this?', 'Tasty, but not cold enough.', 'Warm lemonade. Hmm.',
      'I wanted something to cool me down.', 'The ice gave up before I got it.', 'Is the ice on holiday?'],
    pricey: ['Good, but that price stings.', 'My wallet is crying.', 'A bit steep for one cup.', 'I paid it, but I winced.',
      'Nice drink. Ouch on the price.', 'For that much I expected a bigger cup.', 'Lovely, though I will not make a habit of it.'],
    cheap: ['What a bargain!', 'Only that much? I would have paid more.', 'Best deal in town.', 'You could charge more for this, you know.',
      'I feel like I got away with something.', 'So cheap I did not even think about it.', 'A steal at that price.'],
    slow: ['Good, but that line took forever.', 'I almost gave up waiting.', 'Tasty. Slow, but tasty.', 'My break is nearly over.',
      'Worth it, though my feet hurt from standing.', 'You need more hands back there.', 'I aged a year in that line.'],
    quiet: ['Hardly a soul out today.', 'Quiet out here, isn\'t it?', 'I had the whole sidewalk to myself.',
      'Not many people about in this weather.', 'You will have more luck on a sunnier day.', 'Slow day. Tomorrow will be better.']
  };

  /* What Dex the Dealer says, one line a day. {name} = today's limited flavor. */
  var DEX = {
    any: ['Step right up! Fresh deals, today only.', 'Psst. Want a busier day? I can make that happen.',
      'Everything in the trunk is one day only. Tomorrow it is gone.', 'Best deals on the street, and I am the only one selling.',
      'Your stand looks ready for a little extra sparkle.', 'Trust me, friend. These practically sell themselves.',
      'Fresh from my trunk. Get them while they last.', 'I have got just the thing for a day like today.',
      'Business is good? Let us make it great.', 'Dex\'s deals: tested by me, loved by everyone.',
      'Pick one, pick two. I will not tell anyone.', 'Big day ahead? Do not go into it empty-handed.',
      'I am only in town today, so make it count.'],
    limited: ['Something rare in the trunk today: {name}. No shop in town has it.', 'Limited edition, just for you: {name}. Once it is gone, it is gone.',
      'Shh. I found a crate of {name}. You did not hear it from me.'],
    item: ['Look what I found: the {name}. Only one in the whole trunk.', 'A real collector\'s piece today: the {name}.'],
    sold: ['You cleaned me out! I will bring more next time I am in town.', 'Sold out, and proud of it. Catch you next time, partner.']
  };

  /* Module state ------------------------------------------------------- */
  var rt = null;                       // private runtime for the day in progress (never saved)
  var bounds = { min: -100, max: 1100 };
  var pendingMilestones = [];          // completed outside a day (shop), listed on the next DayResult
  var hold = false;                    // the interface covers the street (setHold): no Snatcher or stunt starts, running ones freeze
  var tasteOut = { score: 1, pen: 0, issue: 'great', mag: 0, iceHeavy: false };

  function r2(n) { return Math.round(n * 100) / 100; }
  function r05(n) { return Math.round(n * 20) / 20; }
  function fin(v, def) { return typeof v === 'number' && isFinite(v) ? v : def; }
  function sq(x) { return x * x; }
  function emit(e, p) { SS.emit(e, p); }
  function toast(text, kind, icon) { emit('toast', { text: text, kind: kind || 'info', icon: icon || 'star' }); }
  function zeros() { return { lemons: 0, sugar: 0, ice: 0, cups: 0 }; }
  function money(n) { return SS.fmtMoney(n); }
  function stars(n) { return (Math.round(n * 10) / 10).toFixed(1); }

  function upDef(id) { return D.byId(D.upgrades, id); }
  function upLevel(id) {
    var st = SS.state, d = upDef(id);
    if (!st || !st.upgrades || !d) return 0;
    return clamp(st.upgrades[id] | 0, 0, d.levels.length);
  }
  function upVal(id) { var d = upDef(id), l = upLevel(id); return !d ? 0 : l > 0 ? d.levels[l - 1].value : d.base; }
  function locDef(id) { return D.byId(D.locations, id) || D.locations[0]; }
  function locIndex(id) { for (var i = 0; i < D.locations.length; i++) if (D.locations[i].id === id) return i; return 0; }
  function flavorDef(id) { return D.byId(D.flavors, id) || D.flavors[0]; }
  function shopOpen(st) { return !!st && (st.phase === 'prep' || st.phase === 'results'); }
  var SHOP_CLOSED = 'You can shop before you open or after you close, not while the stand is open.';
  function boostDef(id) { return D.byId(D.boosts, id); }
  function boostOn(id) { var st = SS.state; return !!st && Array.isArray(st.boosts) && st.boosts.indexOf(id) >= 0; }
  function isLimited(id) { var f = D.byId(D.flavors, id); return !!f && !!f.limited; }
  function cnt(v, max) { return clamp(Math.floor(fin(v, 0)), 0, max); }
  function idNum(id) { return parseInt(String(id).slice(1), 10) || 0; }
  function regById(id) {
    var l = SS.state && SS.state.regulars, i;
    if (l) for (i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }

  /* Franchise perks (bought with Golden Zest, kept through every franchise). At level 0 every factor is exactly 1. */
  var FINAL = D.milestones.filter(function (m) { return m.final; })[0];     // Lemonade mogul: the end of a run
  function perkDef(id) { return D.byId(D.perks, id); }
  function fr(st) { return st.franchise || (st.franchise = freshFranchise()); }   // hand-built states (debug tools) may lack it
  function perkLevel(id) {
    var st = SS.state, d = perkDef(id), F = st && st.franchise;
    return !d || !F || !F.perks ? 0 : clamp(F.perks[id] | 0, 0, d.max);
  }
  function perkVal(id) { var d = perkDef(id); return d && d.per ? d.per * perkLevel(id) : 0; }
  /** The very first run (no franchise yet): its first days are scripted (DATA.script). */
  function firstRun(st) { return !(st.franchise && st.franchise.level > 0); }

  function cupsPerPitcher() { return upVal('pitcher') || 8; }
  function brewTime() { return (upVal('juicer') || 6) * (boostOn('turbo') ? 0.5 : 1) / (1 + perkVal('crew')); }
  /** Sour Sam, once he is your partner, adds his hands to the helper's (DATA.sam.helper, additive). */
  function serveTime() { var st = SS.state; return TUNE.serve / (1 + TUNE.helper * upLevel('helper') + (st && st.sam && st.sam.joined ? D.sam.helper : 0)) / (1 + perkVal('crew')); }
  function rent() { var st = SS.state; return st ? locDef(st.location).rent : 0; }

  /* ------------------------------------------------------------------ *
   * State, save and load
   * ------------------------------------------------------------------ */
  function newSeed() { return ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) % 0x7fffffff || 1; }
  function defaultSettings() { return { sfx: true, music: true, speed: 1, reducedMotion: false, squeezer: 'female' }; }
  function cleanSettings(raw) {
    var s = defaultSettings();
    if (raw && typeof raw === 'object') {
      if (typeof raw.sfx === 'boolean') s.sfx = raw.sfx;
      if (typeof raw.music === 'boolean') s.music = raw.music;
      if (raw.speed === 1 || raw.speed === 2 || raw.speed === 3) s.speed = raw.speed;
      if (typeof raw.reducedMotion === 'boolean') s.reducedMotion = raw.reducedMotion;
      if (raw.squeezer === 'male' || raw.squeezer === 'female') s.squeezer = raw.squeezer;   // who squeezes: a look only, never a rule
    }
    return s;
  }
  function baseMarket() { var m = {}; ITEMS.forEach(function (it) { m[it] = D.items[it].base; }); return m; }

  function freshState(seed, settings) {
    var ups = {};
    D.upgrades.forEach(function (u) { ups[u.id] = 0; });
    return {
      v: 3, seed: seed | 0, phase: 'title', day: 1,       // 2: saved mornings come with the filled cart; 3: franchise
      cash: D.startCash, lifetimeEarnings: 0, lifetimeCups: 0, reputation: D.startReputation,
      location: D.locations[0].id, unlockedLocations: [D.locations[0].id],
      upgrades: ups, flavor: D.flavors[0].id, flavors: [D.flavors[0].id],
      stock: zeros(), cart: zeros(),
      recipe: { lemons: D.recipe.lemons.start, sugar: D.recipe.sugar.start, ice: D.recipe.ice.start },
      price: D.price.start,
      market: baseMarket(), forecast: { type: 'sunny', temp: 26, confidence: 0.9 }, weather: { type: 'sunny', temp: 26 },
      event: null, milestonesDone: [],
      stats: { days: 0, bestProfit: 0, bestCups: 0, tips: 0, served: 0, bestStreak: 0, perfect: 0, bells: 0, tipsTaken: 0, bestParade: 0 },
      history: [], today: null, lastResult: null,
      settings: cleanSettings(settings), tutorial: { done: false }, won: false,
      regulars: [], nextRegular: 1, boosts: [], boostCost: 0, dealer: null,
      truck: null, custom: D.customDefaults(), groceriesLast: 0, franchise: freshFranchise(),
      seen: 0, daily: { last: '', streak: 0 }, rescues: 0, items: zeroItems(), rings: zeroItems(), dog: null, sam: freshSam()
    };
  }
  function zeroItems() { var o = {}; ITEM5.forEach(function (id) { o[id] = 0; }); return o; }
  function isItem(id) { return ITEM5.indexOf(id) >= 0; }
  function bag(st, k) { return st[k] || (st[k] = zeroItems()); }      // hand-built states (debug tools) may lack items / rings
  function freshFranchise() {
    var perks = {};
    D.perks.forEach(function (p) { perks[p.id] = 0; });
    return { level: 0, ch2: false, zest: 0, zestTotal: 0, perks: perks, career: { earnings: 0, cups: 0, days: 0, perfect: 0 }, history: [] };
  }
  /** Saved franchise progress: whole counts, known perks within their levels; Chapter 2 is open once the final goal was ever reached. */
  function cleanFranchise(raw, done) {
    var F = freshFranchise(), r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, c = r.career && typeof r.career === 'object' ? r.career : {};
    F.level = cnt(r.level, 1e6);
    F.ch2 = r.ch2 === true || F.level > 0 || done.some(function (id) { var m = D.byId(D.milestones, id); return m.final || m.chapter === 2; });
    F.zestTotal = cnt(r.zestTotal, 1e9);
    F.zest = Math.min(cnt(r.zest, 1e9), F.zestTotal);
    D.perks.forEach(function (p) { F.perks[p.id] = cnt(r.perks && r.perks[p.id], p.max); });
    F.career = { earnings: r2(Math.max(0, fin(c.earnings, 0))), cups: cnt(c.cups, 1e12), days: cnt(c.days, 1e9), perfect: cnt(c.perfect, 1e9) };
    (Array.isArray(r.history) ? r.history : []).slice(-D.franchise.historyMax).forEach(function (h) {
      if (h && typeof h === 'object') F.history.push({ n: Math.max(1, cnt(h.n, 1e6)), day: Math.max(1, cnt(h.day, 1e9)), earnings: r2(Math.max(0, fin(h.earnings, 0))), cups: cnt(h.cups, 1e12), zest: cnt(h.zest, 1e9) });
    });
    return F;
  }

  function store() { try { return root.localStorage || null; } catch (e) { return null; } }
  function readRaw() {
    try {
      var s = store(), txt = s && s.getItem(SS.SAVE_KEY);
      if (!txt) return null;
      var o = JSON.parse(txt);
      return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
    } catch (e) { return null; }
  }
  function isGame(raw) { return !!raw && (raw.phase === 'prep' || raw.phase === 'results'); }

  /** Write the save. Whole games are only written from 'prep' and 'results'; on the
   *  title screen and mid-day just the settings are patched into what is already there,
   *  so a reload during the day goes back to that morning. */
  function persist(announce) {
    var st = SS.state, blob, k;
    if (!st) return false;
    if (st.phase === 'prep' || st.phase === 'results') {
      st.seen = SS.now();
      blob = {};
      for (k in st) if (k !== 'today') blob[k] = st[k];
      blob.today = null;
    } else {
      blob = readRaw() || { v: 1, phase: 'title' };
      blob.settings = st.settings;
      if (st.phase === 'day' && st.tutorial) blob.tutorial = st.tutorial;
    }
    try {
      var s = store();
      if (!s) return false;
      s.setItem(SS.SAVE_KEY, JSON.stringify(blob));
    } catch (e) { return false; }
    if (announce) emit('save', {});
    return true;
  }

  function cleanWx(raw, withConf) {
    if (!raw || typeof raw !== 'object' || !D.weather[raw.type]) return null;
    var o = { type: raw.type, temp: Math.round(clamp(fin(raw.temp, 24), -10, 50)) };
    if (withConf) o.confidence = clamp(fin(raw.confidence, 0.8), 0, 1);
    return o;
  }
  function cleanEvent(raw) {
    var e = raw && typeof raw === 'object' ? D.byId(D.events, raw.id) : null;
    if (!e) return null;
    if (e.id === 'rival' && raw.sam === true) return samSale(e);          // saved on a day it was Sour Sam's big sale
    return { id: e.id, title: e.title, desc: e.desc, icon: e.icon, known: e.known };
  }
  function cleanResult(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var p = raw.people && typeof raw.people === 'object' ? raw.people : {}, sp = raw.spoiled && typeof raw.spoiled === 'object' ? raw.spoiled : {};
    var hourly = [], i;
    for (i = 0; i < 9; i++) hourly.push(Math.max(0, fin(raw.hourly && raw.hourly[i], 0)));
    var reviews = (Array.isArray(raw.reviews) ? raw.reviews : []).filter(function (r) {
      return r && typeof r.text === 'string' && LINES[r.kind];
    }).slice(0, 6).map(function (r) {
      return { text: r.text, mood: clamp(fin(r.mood, 0), -1, 1), kind: r.kind, who: D.kinds[r.who] ? r.who : 'parent' };
    });
    return {
      day: Math.max(1, fin(raw.day, 1) | 0), location: locDef(raw.location).id,
      weather: cleanWx(raw.weather) || { type: 'sunny', temp: 26 }, event: cleanEvent(raw.event),
      cups: Math.max(0, fin(raw.cups, 0)), revenue: fin(raw.revenue, 0), tips: fin(raw.tips, 0), tipsStolen: r2(Math.max(0, fin(raw.tipsStolen, 0))),
      ingredientCost: fin(raw.ingredientCost, 0), rent: fin(raw.rent, 0), profit: fin(raw.profit, 0),
      people: { passed: fin(p.passed, 0), served: fin(p.served, 0), pricey: fin(p.pricey, 0), wait: fin(p.wait, 0), soldout: fin(p.soldout, 0), quit: fin(p.quit, 0) },
      satisfaction: clamp(fin(raw.satisfaction, 0.5), 0, 1),
      repBefore: clamp(fin(raw.repBefore, 2), 0, 5), repAfter: clamp(fin(raw.repAfter, 2), 0, 5),
      reviews: reviews, topFeedback: LINES[raw.topFeedback] ? raw.topFeedback : 'quiet',
      advice: typeof raw.advice === 'string' ? raw.advice : '',
      hourly: hourly, spoiled: { lemons: Math.max(0, fin(sp.lemons, 0)), ice: Math.max(0, fin(sp.ice, 0)) },
      milestones: (Array.isArray(raw.milestones) ? raw.milestones : []).filter(function (id) { return !!D.byId(D.milestones, id); }),
      bestDay: !!raw.bestDay, cashAfter: fin(raw.cashAfter, 0), open: clamp(fin(raw.open, 1), 0, 1),
      recipe: raw.recipe && typeof raw.recipe === 'object' ? { lemons: fin(raw.recipe.lemons, 0), sugar: fin(raw.recipe.sugar, 0), ice: fin(raw.recipe.ice, 0) } : null,
      standProfit: fin(raw.standProfit, fin(raw.profit, 0)), truck: cleanTruckDay(raw.truck), groceries: cleanBags(raw.groceries),
      loyalty: Math.max(0, fin(raw.loyalty, 0)), boostCost: Math.max(0, fin(raw.boostCost, 0)),
      parade: cleanParade(raw.parade), sam: cleanSamDay(raw.sam),
      boosts: (Array.isArray(raw.boosts) ? raw.boosts : []).filter(function (id, i, a) { return !!boostDef(id) && a.indexOf(id) === i; }),
      regulars: (Array.isArray(raw.regulars) ? raw.regulars : []).filter(function (r) {
        return r && typeof r === 'object' && typeof r.id === 'string' && !!D.regularNames[r.kind] && OUTCOMES.indexOf(r.outcome) >= 0;
      }).slice(0, 24).map(function (r) {
        var streak = cnt(r.streak, 9999);
        return { id: r.id, name: typeof r.name === 'string' ? r.name : '', kind: r.kind, outcome: r.outcome, streak: streak, mult: SS.loyaltyMult(streak),
          bonus: Math.max(0, fin(r.bonus, 0)), reason: BREAKS.indexOf(r.reason) >= 0 ? r.reason : '' };
      })
    };
  }

  function cleanParade(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var g = cnt(raw.groups, 99);
    return { groups: g, served: Math.min(g, cnt(raw.served, 99)), bonus: r2(Math.max(0, fin(raw.bonus, 0))), item: isItem(raw.item) ? raw.item : null };
  }

  /** Saved regulars: known kinds only, unique ids, whole non-negative numbers, at most regCap. */
  function cleanRegulars(raw, day) {
    var out = [], ids = [];
    (Array.isArray(raw) ? raw : []).forEach(function (r) {
      if (out.length >= TUNE.regCap || !r || typeof r !== 'object' || !D.regularNames[r.kind]) return;
      if (typeof r.id !== 'string' || !/^r\d{1,9}$/.test(r.id) || ids.indexOf(r.id) >= 0) return;
      ids.push(r.id);
      var streak = cnt(r.streak, 9999), since = clamp(Math.floor(fin(r.since, day)), 1, day);
      out.push({ id: r.id, name: typeof r.name === 'string' && r.name ? r.name.slice(0, 40) : D.regularNames[r.kind][0], kind: r.kind,
        seed: cnt(r.seed, 2147483646), streak: streak, best: Math.max(streak, cnt(r.best, 9999)), visits: Math.max(1, cnt(r.visits, 1e6)),
        strikes: cnt(r.strikes, 1), since: since, lastDay: clamp(Math.floor(fin(r.lastDay, since)), since, day) });
    });
    return out;
  }
  /** Dex's saved stock: known boosts, limited flavors and items only, no repeats. */
  function cleanDealer(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.offers)) return null;
    var offers = [], ids = [];
    raw.offers.forEach(function (o) {
      if (!o || typeof o !== 'object' || ids.indexOf(o.id) >= 0 || offers.length >= 5) return;
      if (o.kind === 'boost' ? !boostDef(o.id) : o.kind === 'item' ? !isItem(o.id) : o.kind !== 'limited' || !isLimited(o.id)) return;
      ids.push(o.id);
      offers.push({ id: o.id, kind: o.kind, sold: !!o.sold });
    });
    var out = { day: Math.max(1, Math.floor(fin(raw.day, 1))), offers: offers };
    if (D.byId(D.locations, raw.paidAt)) out.paidAt = raw.paidAt;
    if (raw.trained === true) out.trained = true;      // the dog had this visit's lesson
    return out;
  }
  /** A dog's name as typed: letters, digits, spaces, ' and - (case kept, unlike a stand's sign); empty -> a default by seed. */
  var NAME_BAD = /[^A-Za-z0-9 '\-]/g;
  try { NAME_BAD = new RegExp('[^\\p{L}\\p{M}\\p{N} \'\\-]', 'gu'); } catch (e) { /* an old browser: plain letters only */ }
  /** Letters and digits of any alphabet, spaces, ' and -; nameMax characters; case kept. Empty: a default by seed. */
  function cleanDogName(v, seed) {
    var Q = D.dog, s = typeof v === 'string' ? Array.from(v.replace(NAME_BAD, '').replace(/\s+/g, ' ').trim()).slice(0, Q.nameMax).join('').trim() : '';
    return s || Q.names[Math.abs(seed | 0) % Q.names.length];
  }
  function cleanDog(raw, seed) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    return { name: cleanDogName(raw.name, seed), train: cnt(raw.train, D.dog.train.length), days: cnt(raw.days, 1e6), saves: cnt(raw.saves, 1e6) };
  }

  /* Sour Sam, as saved: the rivalry so far and the Showdown week in progress. */
  function freshSam() { return { met: false, joined: false, wins: 0, losses: 0, trophy: null, ease: 0, week: { n: 1, days: 0, you: 0, sam: 0, top: 0 } }; }
  function cleanSam(raw) {
    var s = freshSam(), w;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return s;        // an old save: he moves in on its next morning
    w = raw.week && typeof raw.week === 'object' ? raw.week : {};
    s.joined = raw.joined === true; s.met = s.joined || raw.met === true;
    s.wins = cnt(raw.wins, 1e6); s.losses = cnt(raw.losses, 1e6);
    s.trophy = s.joined ? 'you' : raw.trophy === 'you' || raw.trophy === 'sam' ? raw.trophy : null;
    s.ease = cnt(raw.ease, D.sam.easeMax);
    s.week.n = Math.max(1, cnt(w.n, 1e6)); s.week.days = cnt(w.days, D.sam.week - 1);
    s.week.you = cnt(w.you, 1e7); s.week.sam = cnt(w.sam, 1e7); s.week.top = Math.min(s.week.days, cnt(w.top, D.sam.week));
    return s;
  }
  function cleanSamDay(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var w = raw.week && typeof raw.week === 'object' ? raw.week : {}, f = raw.final && typeof raw.final === 'object' ? raw.final : null;
    return { tier: cnt(raw.tier, D.sam.tiers.length - 1), price: r2(Math.max(0, fin(raw.price, 0))), cups: cnt(raw.cups, 1e6),
      week: { n: Math.max(1, cnt(w.n, 1e6)), day: Math.max(1, cnt(w.day, D.sam.week)), you: cnt(w.you, 1e7), sam: cnt(w.sam, 1e7) },
      final: f ? { winner: f.winner === 'sam' || f.winner === 'none' ? f.winner : 'you', you: cnt(f.you, 1e7), sam: cnt(f.sam, 1e7), wins: cnt(f.wins, 1e6), losses: cnt(f.losses, 1e6),
        joined: f.joined === true, prize: r2(Math.max(0, fin(f.prize, 0))) } : null };
  }
  function samOf(st) { return st.sam || (st.sam = freshSam()); }             // hand-built states (debug tools) may lack it
  /** Is his stand on the street? From the morning he arrives until the night he joins you. */
  function samOn(st) { var Z = samOf(st); return Z.met && !Z.joined; }
  /** The 'rival' news day, told as his big sale (same id, same numbers). */
  function samSale(e) { return { id: e.id, title: D.sam.sale.title, desc: D.sam.sale.desc, icon: e.icon, known: e.known, sam: true }; }
  function samEvent(st, e) { return e && e.id === 'rival' && !e.sam && samOn(st) ? samSale(e) : e; }

  /* Food truck, customisation and Mom's bags, as saved. */
  var TRUCK_STATUS = ['trading', 'travelling', 'arrived', 'parked'];
  function cityDef(id) { return D.byId(D.cities, id); }
  function freshTruck() {
    return { at: 'home', route: null, open: true, price: D.truck.priceStart, daysAt: 0, visited: ['home'], total: { days: 0, cups: 0, revenue: 0, costs: 0, profit: 0 } };
  }
  function cleanTruck(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var T = freshTruck(), rr = raw.route, tot = raw.total && typeof raw.total === 'object' ? raw.total : {};
    if (cityDef(raw.at)) T.at = raw.at;
    if (rr && typeof rr === 'object' && rr.from === T.at && cityDef(rr.to) && rr.to !== T.at) {
      var total = clamp(Math.floor(fin(rr.total, 1)), 1, 30);
      T.route = { from: T.at, to: rr.to, left: clamp(Math.floor(fin(rr.left, total)), 1, total), total: total, fuel: r2(Math.max(0, fin(rr.fuel, 0))) };
    }
    if (typeof raw.open === 'boolean') T.open = raw.open;
    T.price = r2(clamp(r05(fin(raw.price, D.truck.priceStart)), D.price.min, D.price.max));
    T.daysAt = cnt(raw.daysAt, 9999);
    addIds(T.visited, raw.visited, D.cities);
    if (T.visited.indexOf(T.at) < 0) T.visited.push(T.at);
    T.total = { days: cnt(tot.days, 1e9), cups: cnt(tot.cups, 1e9), revenue: r2(Math.max(0, fin(tot.revenue, 0))),
      costs: r2(Math.max(0, fin(tot.costs, 0))), profit: r2(fin(tot.profit, 0)) };
    return T;
  }
  function cleanTruckDay(raw) {
    if (!raw || typeof raw !== 'object' || !cityDef(raw.city)) return null;
    var o = { city: raw.city, status: TRUCK_STATUS.indexOf(raw.status) >= 0 ? raw.status : 'parked', cups: cnt(raw.cups, 1e6),
      weather: cleanWx(raw.weather) || { type: 'sunny', temp: 26 } };
    ['revenue', 'supplies', 'rent', 'fuel'].forEach(function (k) { o[k] = r2(Math.max(0, fin(raw[k], 0))); });
    o.profit = r2(fin(raw.profit, o.revenue - o.supplies - o.rent - o.fuel));
    return o;
  }
  function cleanBags(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var o = {};
    ITEMS.forEach(function (it) { o[it] = cnt(raw[it], 1e6); });
    return o;
  }

  function cdef(target, slot, id) {
    var t = D.custom[target], list = t && t[slot];
    return Array.isArray(list) ? D.byId(list, id) : null;
  }
  function ckey(target, slot, id) { return target + '.' + slot + '.' + id; }
  function hasLook(custom, target, slot, id) {
    var d = cdef(target, slot, id);
    return !!d && (!(d.cost > 0) || (!!custom && Array.isArray(custom.owned) && custom.owned.indexOf(ckey(target, slot, id)) >= 0));
  }
  function cleanName(target, v) {
    var max = (D.custom.nameMax && D.custom.nameMax[target]) || 14;
    var s = typeof v === 'string' ? v.toUpperCase().replace(/[^A-Z0-9 &'!.\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '';
    return s || D.customDefaults()[target].name;
  }
  /** Saved looks: only known, owned options are kept; anything else falls back to the default. */
  function cleanCustom(raw) {
    var out = D.customDefaults();
    if (!raw || typeof raw !== 'object') return out;
    (Array.isArray(raw.owned) ? raw.owned : []).forEach(function (k) {
      var p = typeof k === 'string' ? k.split('.') : [], d = p.length === 3 ? cdef(p[0], p[1], p[2]) : null;
      if (d && d.cost > 0 && out.owned.indexOf(k) < 0) out.owned.push(k);
    });
    ['stand', 'truck'].forEach(function (target) {
      var r = raw[target] && typeof raw[target] === 'object' ? raw[target] : {}, o = out[target];
      D.customSlots[target].forEach(function (slot) {
        if (slot === 'name') o.name = cleanName(target, r.name);
        else if (slot === 'decor') {
          (Array.isArray(r.decor) ? r.decor : []).forEach(function (id) {
            if (o.decor.length < 4 && o.decor.indexOf(id) < 0 && hasLook(out, target, slot, id)) o.decor.push(id);
          });
        } else if (hasLook(out, target, slot, r[slot])) o[slot] = r[slot];
      });
    });
    return out;
  }

  /** Append the known, not-yet-present ids from a saved list, keeping the saved order. */
  function addIds(into, saved, table) {
    if (!Array.isArray(saved)) return;
    saved.forEach(function (id) { if (typeof id === 'string' && D.byId(table, id) && into.indexOf(id) < 0) into.push(id); });
  }

  /** Rebuild a full, valid state from whatever was saved (older, partial or hand-edited). */
  function repair(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var st = freshState(fin(raw.seed, newSeed()), raw.settings), k, i;
    st.day = Math.max(1, Math.floor(fin(raw.day, 1)));
    st.cash = r2(Math.max(0, fin(raw.cash, D.startCash)));
    st.lifetimeEarnings = Math.max(0, fin(raw.lifetimeEarnings, 0));
    st.lifetimeCups = Math.max(0, Math.floor(fin(raw.lifetimeCups, 0)));
    st.reputation = clamp(fin(raw.reputation, D.startReputation), 0, 5);
    addIds(st.unlockedLocations, raw.unlockedLocations, D.locations);
    if (st.unlockedLocations.indexOf(raw.location) >= 0) st.location = raw.location;
    if (raw.upgrades && typeof raw.upgrades === 'object') {
      D.upgrades.forEach(function (u) { st.upgrades[u.id] = clamp(Math.floor(fin(raw.upgrades[u.id], 0)), 0, u.levels.length); });
    }
    addIds(st.flavors, raw.flavors, D.flavors);
    if (st.flavors.indexOf(raw.flavor) >= 0) st.flavor = raw.flavor;
    ITEMS.forEach(function (it) {
      st.stock[it] = Math.max(0, fin(raw.stock && raw.stock[it], 0));
      st.cart[it] = clamp(Math.floor(fin(raw.cart && raw.cart[it], 0)), 0, TUNE.maxPacks);
    });
    for (k in D.recipe) st.recipe[k] = clamp(Math.round(fin(raw.recipe && raw.recipe[k], D.recipe[k].start)), D.recipe[k].min, D.recipe[k].max);
    st.price = r2(clamp(r05(fin(raw.price, D.price.start)), D.price.min, D.price.max));
    var marketOk = !!raw.market && typeof raw.market === 'object';
    ITEMS.forEach(function (it) { if (!marketOk || !(fin(raw.market[it], 0) > 0)) marketOk = false; });
    st.market = marketOk ? { lemons: raw.market.lemons, sugar: raw.market.sugar, ice: raw.market.ice, cups: raw.market.cups } : null;
    st.forecast = cleanWx(raw.forecast, true);
    st.weather = cleanWx(raw.weather) || (st.forecast ? { type: st.forecast.type, temp: st.forecast.temp } : { type: 'sunny', temp: 26 });
    st.event = cleanEvent(raw.event);
    addIds(st.milestonesDone, raw.milestonesDone, D.milestones);
    if (raw.stats && typeof raw.stats === 'object') for (k in st.stats) st.stats[k] = Math.max(0, fin(raw.stats[k], 0));
    if (Array.isArray(raw.history)) {
      for (i = Math.max(0, raw.history.length - 30); i < raw.history.length; i++) {
        var h = raw.history[i];
        if (!h || typeof h !== 'object') continue;
        st.history.push({ day: fin(h.day, 0), profit: fin(h.profit, 0), revenue: fin(h.revenue, 0), cups: fin(h.cups, 0),
          weather: D.weather[h.weather] ? h.weather : 'sunny', location: locDef(h.location).id, want: Math.max(0, fin(h.want, fin(h.cups, 0))) });
      }
    }
    st.lastResult = cleanResult(raw.lastResult);
    if (raw.tutorial && typeof raw.tutorial === 'object') for (k in raw.tutorial) if (typeof raw.tutorial[k] === 'boolean') st.tutorial[k] = raw.tutorial[k];
    st.won = !!raw.won;
    st.regulars = cleanRegulars(raw.regulars, st.day);
    st.nextRegular = Math.max(1, Math.min(1e9, Math.floor(fin(raw.nextRegular, 1))));
    st.regulars.forEach(function (g) {
      st.nextRegular = Math.max(st.nextRegular, idNum(g.id) + 1);          // ids are never reused
      st.stats.bestStreak = Math.max(st.stats.bestStreak, g.best);
    });
    st.stats.bestStreak = Math.floor(st.stats.bestStreak);
    ['perfect', 'bells', 'tipsTaken', 'bestParade'].forEach(function (s) { st.stats[s] = Math.floor(st.stats[s]); });
    ITEM5.forEach(function (id) {
      st.items[id] = cnt(raw.items && raw.items[id], IR.maxEach);
      st.rings[id] = cnt(raw.rings && raw.rings[id], IR.maxRings);
    });
    st.franchise = cleanFranchise(raw.franchise, st.milestonesDone);
    addIds(st.boosts, raw.boosts, D.boosts);
    st.boostCost = st.boosts.length ? r2(Math.max(0, fin(raw.boostCost, 0))) : 0;
    st.dealer = cleanDealer(raw.dealer);
    st.dog = cleanDog(raw.dog, st.seed);
    st.sam = cleanSam(raw.sam);
    st.truck = cleanTruck(raw.truck);
    st.custom = cleanCustom(raw.custom);
    st.groceriesLast = clamp(Math.floor(fin(raw.groceriesLast, 0)), 0, st.day);
    st.rescues = cnt(raw.rescues, 1e6);
    st.seen = Math.max(0, fin(raw.seen, 0));
    var dl = raw.daily && typeof raw.daily === 'object' ? raw.daily : {};
    st.daily = { last: typeof dl.last === 'string' && /^\d{4}-\d\d-\d\d$/.test(dl.last) ? dl.last : '', streak: cnt(dl.streak, 7) };
    return st;
  }

  /* ------------------------------------------------------------------ *
   * Mornings. Everything rolled here depends on (seed, day) only, so a
   * reload in the morning can never re-roll the market or the weather.
   * ------------------------------------------------------------------ */
  function dayRng(seed, day, salt) {
    var h = (seed | 0) ^ Math.imul(day | 0, 0x9E3779B1) ^ Math.imul(salt | 0, 0x85EBCA6B);
    return SS.mulberry32(Math.floor(SS.hash(h) * 4294967296));
  }
  function pickWeather(u) {
    var total = 0, i, acc = 0;
    for (i = 0; i < WX_ORDER.length; i++) total += WX_WEIGHT[WX_ORDER[i]];
    for (i = 0; i < WX_ORDER.length; i++) { acc += WX_WEIGHT[WX_ORDER[i]] / total; if (u < acc) return WX_ORDER[i]; }
    return 'sunny';
  }
  /** The real weather for a day: a chain from day 1, so it comes in gentle streaks. */
  function actualType(seed, day) {
    var type = 'sunny', from = Math.max(2, day - 400), d, r;
    if (day <= 1) return type;
    for (d = from; d <= day; d++) {
      r = dayRng(seed, d, 11);
      if (r() >= 0.38) type = pickWeather(r());                         // otherwise yesterday's weather stays
      if (d <= 3 && (type === 'storm' || type === 'rainy')) type = 'cloudy';   // a soft first few days
    }
    return type;
  }
  function tempIn(type, u) { var t = D.weather[type].temp; return Math.round(lerp(t[0], t[1], u)); }

  function eventAllowed(e, st, actual) {
    var lr = st.lastResult && st.lastResult.day === st.day - 1 ? st.lastResult : null;
    if (lr && lr.event && lr.event.id === e.id) return false;             // never two days running
    switch (e.id) {
      case 'viral': return !!lr && lr.satisfaction >= 0.72 && lr.cups >= 20;
      case 'critic': return st.reputation >= 3;
      case 'shower': return actual === 'sunny' || actual === 'cloudy';
      case 'heatSpike': return actual === 'sunny';
      case 'fair': case 'marathon': case 'school': return actual !== 'storm';
      default: return true;
    }
  }

  function rollMorning(st) {
    var r = dayRng(st.seed, st.day, 1), market = {}, i;
    ITEMS.forEach(function (it) { market[it] = D.items[it].base * (0.75 + 0.6 * r()); });
    var type = actualType(st.seed, st.day);
    var actual = { type: type, temp: tempIn(type, r()) };
    var conf = 0.5 + 0.45 * Math.sqrt(r()), missRoll = r(), sideRoll = r(), tempRoll = r();
    var forecast = { type: type, temp: actual.temp, confidence: Math.round(conf * 20) / 20 };
    if (st.day > 1 && missRoll > conf) {                                   // the forecast is off by one step
      var idx = WX_ORDER.indexOf(type), to = idx + (sideRoll < 0.5 ? -1 : 1);
      if (to < 0 || to >= WX_ORDER.length) to = idx + (to < 0 ? 1 : -1);
      forecast.type = WX_ORDER[to];
      forecast.temp = tempIn(forecast.type, tempRoll);
    } else {
      var range = D.weather[type].temp;
      forecast.temp = clamp(actual.temp + Math.round((tempRoll - 0.5) * 4), range[0], range[1]);
    }
    var event = null, evRoll = r(), pickRoll = r();
    if (st.day >= 3 && evRoll < 0.36) {
      var pool = [], total = 0;
      for (i = 0; i < D.events.length; i++) {
        if (!eventAllowed(D.events[i], st, type)) continue;
        var w = D.events[i].id === 'viral' ? 2 : 1;
        pool.push([D.events[i], w]); total += w;
      }
      var at = pickRoll * total;
      for (i = 0; i < pool.length; i++) { at -= pool[i][1]; if (at < 0) { event = cleanEvent(pool[i][0]); break; } }
    }
    if (st.day === D.script.fairDay && firstRun(st)) event = cleanEvent(D.byId(D.events, 'fair'));   // a sure busy day 2 for a new player
    if (event) {
      if (event.id === 'lemonSale') market.lemons *= 0.5;
      if (event.id === 'sugarShort') market.sugar *= 1.9;
      if (event.id === 'iceTruck') market.ice *= 2;
    }
    var deal = 1 - perkVal('wholesale');
    ITEMS.forEach(function (it) { market[it] = Math.max(0.05, r05(market[it] * deal)); });
    return { market: market, forecast: forecast, actual: actual, event: event };
  }

  /** What one cup needs of each item with today's recipe. */
  function perCup(st) { return { lemons: st.recipe.lemons / 10, sugar: st.recipe.sugar / 10, ice: st.recipe.ice, cups: 1 }; }

  /** If the player cannot buy enough to make a few cups, Grandma covers the difference. */
  function loanNeed(st) {
    var need = 0, per = perCup(st);
    if (st.market) ITEMS.forEach(function (it) { if (per[it] > 0 && st.stock[it] < per[it] * TUNE.loanCups) need += st.market[it]; });
    return need;
  }
  /** Fuel paid for a trip that has not left yet: it comes back if the plan is cancelled. */
  function fuelBack(st) { var R = st.truck && st.truck.route; return R && R.left >= R.total ? fin(R.fuel, 0) : 0; }
  /** At dawn she covers the rent too; after a purchase or a move that would pay out the rent again and again. */
  /* Broke in the morning (at dawn, or after spending in prep): someone helps out, a different helper each time.
     tree gives the missing supplies instead of cash, so it only comes when the rent is already covered. */
  var HELPERS = ['grandma', 'cushions', 'tree', 'carwash'];
  function grandma(st, dawn) {
    if (st.phase !== 'prep' || !st.market) return;
    var need = loanNeed(st), have = st.cash - (dawn ? rent() : 0) + fuelBack(st);       // planned fuel still counts as yours, so cancelling a trip is no gift
    if (need <= 0 || have >= need) return;
    var loan = Math.ceil(need - have) + 2, n = st.rescues | 0, kind = HELPERS[n % HELPERS.length], items = zeros(), per = perCup(st);
    if (kind === 'tree' && st.cash + 1e-9 < rent()) kind = HELPERS[++n % HELPERS.length];
    st.rescues = n + 1;
    if (kind === 'tree') {
      ITEMS.forEach(function (it) { if (per[it] > 0 && st.stock[it] < per[it] * TUNE.loanCups) { items[it] = D.items[it].pack; st.stock[it] += items[it]; } });
      emit('rescue', { kind: kind, amount: 0, items: items });
      return;
    }
    var amount = kind === 'cushions' ? r2(loan + 0.35) : loan;     // couch money comes in odd cents
    st.cash = r2(st.cash + amount);
    emit('rescue', { kind: kind, amount: amount, items: items });
    emit('cash', { amount: st.cash, delta: amount, reason: 'loan' });
  }

  function cartCost() {
    var st = SS.state, c = 0;
    if (!st || !st.cart || !st.market) return 0;
    ITEMS.forEach(function (it) { c += (st.cart[it] || 0) * st.market[it]; });
    return r2(c);
  }
  /** Shrink the cart until it fits the budget (cash after rent, less `keep`). -> true when it changed */
  function trimCart(st, keep) {
    var budget = st.cash - rent() - (keep || 0), changed = false, guard = 0;
    while (cartCost() > budget + 1e-9 && guard++ < 1000) {
      var big = null;
      ITEMS.forEach(function (it) { if (st.cart[it] > 0 && (!big || st.cart[it] > st.cart[big])) big = it; });
      if (!big) break;
      st.cart[big]--; changed = true;
    }
    return changed;
  }
  /** Cheapest cart that, on top of the pantry, makes `cups` cups with the current recipe; the order shrinks until it fits the budget. */
  function fillCart(st, cups, keep) {
    var saved = clamp(upVal('cooler'), 0, 1), r = st.recipe;
    for (var want = Math.max(1, Math.ceil(fin(cups, 0))); ; want = Math.floor(want * 0.85)) {
      var need = { lemons: want * r.lemons / 10, sugar: want * r.sugar / 10, ice: want * r.ice * (1 + 0.45 * (1 - saved)), cups: want }, cost = 0;   // ice melts as the day goes
      ITEMS.forEach(function (it) { st.cart[it] = Math.min(TUNE.maxPacks, Math.max(0, Math.ceil((need[it] - st.stock[it]) / D.items[it].pack))); cost += st.cart[it] * st.market[it]; });
      if (cost <= st.cash - rent() - (keep || 0) + 1e-9 || want < 5) break;
    }
    trimCart(st, keep);
  }
  function pull(id) { var w = D.weather[id] || D.weather.sunny; return w.traffic * w.thirst; }
  /** Share of a full day's passers-by at this spot who come by `t` (0..1). */
  function crowdShare(t, locId) {
    var got = 0, all = 0, x, c;
    for (x = 0.005; x < 1; x += 0.01) { c = curve(x, locId); all += c; if (x < t) got += c; }
    return got / all;
  }
  /** Cups a day's crowd wanted, as if the stand had stayed open all day. */
  function dayWant(r) {
    var open = clamp(fin(r.open, 1), 0, 1);
    return (r.cups + r.people.soldout + 0.5 * (r.people.wait + r.people.quit)) / (open >= 1 ? 1 : Math.max(0.25, crowdShare(open, r.location)));
  }
  /** What the morning cart starts as: two packs of each on day 1, then about what yesterday's crowd wanted, scaled to today's forecast.
   *  After a wet day the last dry day here is the better guide. It leaves the rent of a truck the player has open in a town, unless the stand could then not open at all. */
  function prefillCart(st) {
    var lr = st.lastResult, keep = truckRentDue(st), wanted = 0, i, h;
    if (lr && lr.people && lr.weather) {
      var scale = function (id) { return clamp(pull(st.forecast.type) / pull(id), 0.45, 2.2); };    // a guess from a washed-out day stays sensible
      wanted = dayWant(lr) * scale(lr.weather.type);
      if (pull(lr.weather.type) < 0.5) {
        for (i = st.history.length - 1; i >= 0; i--) {
          h = st.history[i];
          if (h.location === st.location && pull(h.weather) >= 0.5) { wanted = Math.max(wanted, h.want * scale(h.weather)); break; }
        }
      }
      wanted = Math.max(12, wanted * 1.2);
    }
    function fill(k) { if (wanted) fillCart(st, wanted, k); else { ITEMS.forEach(function (it) { st.cart[it] = 2; }); trimCart(st, k); } }
    fill(keep);
    if (keep && cupsFrom(st, stockAfter(st)).cups < 1) fill(0);
  }
  /** Player / bot helper: fill the cart for `cups` cups. -> the cart */
  function restock(cups) {
    var st = SS.state;
    if (!st || st.phase !== 'prep' || !st.market) return null;
    fillCart(st, cups);
    emit('cart', {});
    persist(false);
    return st.cart;
  }
  /** After spending in the morning: keep the cart affordable and never leave the player stuck. */
  function afterPrepSpend(st, moved) {
    if (st.phase !== 'prep') return;
    var trimmed = trimCart(st);
    if (trimmed) {
      emit('cart', {});
      toast('Your cart was trimmed to fit what you have left.', 'info', 'coin');
    }
    grandma(st);
    if ((trimmed || moved) && cupsFrom(st, stockAfter(st)).cups < 1) { prefillCart(st); emit('cart', {}); }    // trimming or a new spot's rent can leave no whole cup
  }

  function startPrep() {
    var st = SS.state;
    if (!st || st.phase === 'day') return;
    var from = st.phase, m = rollMorning(st), Z = samOf(st), arrive = !Z.met && !Z.joined && st.day >= D.sam.firstDay;
    if (arrive) Z.met = true;                                          // Sour Sam moves in this morning (an old save: on its next one)
    rt = null;
    st.today = null;
    st.market = m.market;
    st.forecast = m.forecast;
    st.weather = { type: m.forecast.type, temp: m.forecast.temp };   // placeholder until the day starts
    st.event = samEvent(st, m.event && m.event.known ? m.event : null);
    st.cart = zeros();
    prefillCart(st);                // the player can still change it; a saved cart (continueGame) is kept as it was
    rollDealer(st);
    st.phase = 'prep';
    emit('phase', { from: from, to: 'prep' });
    if (arrive) emit('sam:arrive', {});
    if (st.event) emit('event:trigger', { id: st.event.id, title: st.event.title, desc: st.event.desc, icon: st.event.icon });
    var cash0 = st.cash;
    grandma(st, true);
    if (st.cash > cash0) { prefillCart(st); emit('cart', {}); }    // Grandma's money goes into the cart too, so the stand can open
    starterGift(st);
    persist(true);
  }
  /** A sure first upgrade: on day DATA.starter.grantDay of a run with no upgrade yet, Squeezy tops the cash up so the cheapest
   *  upgrade fits beside this morning's cart (and the rent, so buying it never trims the cart). */
  function starterGift(st) {
    if (!D.starter || st.day !== D.starter.grantDay || milestoneValue({ kind: 'upgrades' }, st) > 0) return;
    var cheap = Infinity;
    D.upgrades.forEach(function (u) { cheap = Math.min(cheap, u.levels[0].cost); });
    var amount = r2(cheap - (st.cash - cartCost() - rent()));
    if (!(amount > 0)) return;
    st.cash = r2(st.cash + amount);
    emit('gift', { amount: amount, why: 'upgrade' });
    emit('cash', { amount: st.cash, delta: amount, reason: 'gift' });
  }

  function setCart(item, packs) {
    var st = SS.state;
    if (!st || st.phase !== 'prep' || !D.items[item] || !st.market) return 0;
    packs = clamp(Math.round(fin(Number(packs), 0)), 0, TUNE.maxPacks);
    var others = cartCost() - st.cart[item] * st.market[item];
    var max = Math.floor((st.cash - rent() - others + 1e-6) / st.market[item]);
    st.cart[item] = clamp(packs, 0, Math.max(0, max));
    emit('cart', {});
    persist(false);
    return st.cart[item];
  }

  function stockAfter(st) {
    var o = {};
    ITEMS.forEach(function (it) { o[it] = (st.stock[it] || 0) + (st.cart[it] || 0) * D.items[it].pack; });
    return o;
  }
  /** -> { cups, limiting } for a given pantry and the current recipe */
  function cupsFrom(st, stock) {
    var per = perCup(st), best = Infinity, limiting = 'lemons';
    ITEMS.forEach(function (it) {
      if (!(per[it] > 0)) return;
      var n = Math.floor(stock[it] / per[it] + 1e-9);
      if (n < best) { best = n; limiting = it; }
    });
    return { cups: best === Infinity ? 0 : best, limiting: limiting };
  }

  function canStartDay() {
    var st = SS.state;
    if (!st) return { ok: false, reason: 'Start a game first.' };
    if (st.phase !== 'prep') return { ok: false, reason: st.phase === 'day' ? 'The stand is already open.' : 'Get ready for the day first.' };
    var loc = locDef(st.location), cost = cartCost();
    if (st.cash + 1e-9 < loc.rent) {
      return { ok: false, move: D.locations[0].id, reason: 'Rent at ' + loc.name + ' is ' + money(loc.rent) + ' and you have ' + money(st.cash) + '. Set up on ' + D.locations[0].name + ' today, it is free.' };
    }
    if (st.cash + 1e-9 < loc.rent + cost) return { ok: false, reason: 'Your cart costs more than you have. Take something out.' };
    var can = cupsFrom(st, stockAfter(st));
    if (can.cups < 1) {
      var name = D.items[can.limiting].name.toLowerCase(), per = perCup(st), cup = 0, fuel = fuelBack(st) > 0 ? ' Cancelling the truck\'s trip gives its fuel back.' : '';
      ITEMS.forEach(function (it) { if (st.stock[it] + 1e-9 < per[it]) cup += Math.ceil((per[it] - st.stock[it]) / D.items[it].pack - 1e-9) * st.market[it]; });
      if (loc.rent > 0 && st.cash - loc.rent + 1e-9 < cup) {
        return { ok: false, move: D.locations[0].id, reason: 'After the ' + money(loc.rent) + ' rent at ' + loc.name + ', you cannot buy enough for a single cup. Set up on ' + D.locations[0].name + ' today, it is free.' + fuel };
      }
      return { ok: false, reason: 'You do not have enough ' + name + ' for a single cup. Add a pack of ' + name + ' to your cart.' + fuel };
    }
    return { ok: true, reason: '' };
  }

  function prepInfo() {
    var st = SS.state;
    if (!st || !st.market) return { cost: 0, cashAfter: 0, rent: 0, stockAfter: zeros(), maxCups: 0, limiting: 'lemons', costPerCup: 0, canStart: false, reason: 'Start a game first.' };
    var cost = cartCost(), after = stockAfter(st), can = cupsFrom(st, after);
    var ok = canStartDay(), T = st.truck, c = T && !T.route && T.open ? cityDef(T.at) : null, truckRent = truckRentDue(st);
    var left = r2(st.cash - cost - rent()), truckShut = truckRent > 0 && left + 1e-9 < truckRent;   // truckStart pays it after the cart and the stand's rent
    return { cost: cost, cashAfter: truckShut ? left : r2(left - truckRent), rent: rent(), stockAfter: after, maxCups: can.cups, limiting: can.limiting,
      costPerCup: r2(cupCost(st)), canStart: ok.ok, reason: ok.reason, move: ok.move || '', truckRent: truckRent, truckShut: truckShut, truckCity: c ? c.name : '' };
  }
  /** The rent truckStart takes today: the truck is parked, open, in a town that trades. */
  function truckRentDue(st) {
    var T = st.truck, c = T && !T.route && T.open ? cityDef(T.at) : null;
    return c && c.traffic > 0 ? c.rent : 0;
  }
  /** What one cup costs at today's market prices with the current recipe and flavor. */
  function cupCost(st) {
    var per = perCup(st), cpc = flavorDef(st.flavor).extraCost / 10;
    ITEMS.forEach(function (it) { cpc += per[it] * st.market[it] / D.items[it].pack; });
    return cpc;
  }

  function setRecipe(key, value) {
    var st = SS.state, d = D.recipe[key];
    if (!st || !d || st.phase !== 'prep') return st && d ? st.recipe[key] : 0;
    st.recipe[key] = clamp(Math.round(fin(Number(value), d.start) / d.step) * d.step, d.min, d.max);
    grandma(st);                                    // a recipe that now needs a supply the player cannot afford gets the morning's help
    emit('recipe', {});
    persist(false);
    return st.recipe[key];
  }
  function setPrice(p) {
    var st = SS.state;
    if (!st || (st.phase !== 'prep' && st.phase !== 'day')) return st ? st.price : 0;
    st.price = r2(clamp(r05(fin(Number(p), st.price)), D.price.min, D.price.max));
    emit('price', {});
    persist(false);
    return st.price;
  }
  function setFlavor(id) {
    var st = SS.state, f = D.byId(D.flavors, id);
    if (!st || !f) return { ok: false, reason: 'That flavor does not exist.' };
    if (!shopOpen(st)) return { ok: false, reason: 'You can change flavor before you open, not while the stand is open.' };
    if (st.flavors.indexOf(id) < 0) return { ok: false, reason: 'You have not unlocked ' + f.name + ' yet.' };
    if (st.flavor !== id) { st.flavor = id; emit('flavor:set', { id: id }); persist(false); }
    return { ok: true, reason: '' };
  }

  /* ------------------------------------------------------------------ *
   * The business day
   * ------------------------------------------------------------------ */
  function eventMods(id) {
    var m = { traffic: 1, interest: 1, wtp: 1, tips: 1, joggers: 0, school: false, critic: false };
    switch (id) {
      case 'fair': m.traffic = 1.6; break;
      case 'marathon': m.traffic = 1.2; m.joggers = 0.9; break;
      case 'school': m.school = true; break;
      case 'critic': m.critic = true; break;
      case 'rival': m.wtp = 0.82; m.interest = 0.9; break;
      case 'payday': m.wtp = 1.2; m.tips = 1.8; break;
      case 'viral': m.traffic = 1.45; m.interest = 1.15; break;
    }
    return m;
  }

  function startDay() {
    var st = SS.state, can = canStartDay();
    if (!can.ok) return can;
    var m = rollMorning(st), cost = cartCost(), rentPaid = rent(), loc = locDef(st.location);
    if (!Array.isArray(st.regulars)) st.regulars = [];          // states built by hand (debug tools) may lack these
    if (!Array.isArray(st.boosts)) { st.boosts = []; st.boostCost = 0; }
    st.cash = r2(Math.max(0, st.cash - cost - rentPaid));
    ITEMS.forEach(function (it) { st.stock[it] += st.cart[it] * D.items[it].pack; st.cart[it] = 0; });
    st.weather = { type: m.actual.type, temp: m.actual.temp };
    st.today = {
      clock: 0, t: 0, customers: [], queue: [], serving: null,
      pitcher: { cups: 0, max: cupsPerPitcher(), brew: null },
      sold: 0, revenue: 0, tipsEarned: 0, tips: [], tipPot: 0, tipsStolen: 0,
      bell: { cd: 0, max: TUNE.bellCd, active: 0 },
      soldOut: null, weatherNow: { type: st.weather.type, temp: st.weather.temp },
      missed: { pricey: 0, wait: 0, soldout: 0, quit: 0 },
      hourly: [0, 0, 0, 0, 0, 0, 0, 0, 0], loyalty: 0, groceries: rollGroceries(st), squeeze: null, parade: rollParade(st),
      snatch: rollSnatch(st, locIndex(loc.id)), sam: rollSam(st, locIndex(loc.id))     // both on their own streams, never from `rng` below
    };
    hold = false;
    var rng = dayRng(st.seed, st.day, 777), ev = eventMods(st.event ? st.event.id : null);
    var mix = [], total = 0, k;
    for (k in loc.mix) if (D.kinds[k]) { mix.push([k, loc.mix[k]]); total += loc.mix[k]; }
    if (ev.joggers) { mix.push(['jogger', total * ev.joggers]); total += total * ev.joggers; }
    rt = {
      today: st.today, rng: rng, ev: ev, loc: loc, locIdx: locIndex(loc.id), mix: mix, mixTotal: total,
      nextId: 1, tipId: 1, map: new Map(), busy: false, wantClose: false,
      closing: false, closeT: 0, batch: 0, pourDur: 1, tapT: -1,
      cost: cost, flavorCost: 0, rent: rentPaid, iceStart: st.stock.ice, repBefore: st.reputation, repPend: 0,
      reviews: [], vipReview: null, satSum: 0, satN: 0, sweetSum: 0, kinds: {}, said: {},
      passed: 0, served: 0, soldOutAt: null, approaching: 0, patMul: 1,
      surprise: m.event && !m.event.known ? { ev: m.event, at: 0.38 + 0.25 * rng(), done: false, until: 0 } : null,
      vipAt: ev.critic ? 0.3 + 0.3 * rng() : -1, vipSeen: false, vipServed: false,
      sched: [], regRows: [], newRegs: 0, shieldUsed: false, truck: null, bagsWarned: null, combo: 0,
      fx: { megaphone: 0, chime: 0, rainbow: 0, golden: 0 }, friendLeft: 0, goldSqueeze: false,    // special rings: seconds left, and what is still owed
      snRng: dayRng(st.seed, st.day, 73), snId: 1,                                               // Snatchers roll on their own stream, so the customers' day never moves
      samRng: dayRng(st.seed, st.day, 97)                                                        // and so do the people who weigh up Sour Sam's stand
    };
    // which regulars come by today, and when: fixed by (seed, day, regular)
    var wxId = st.weather.type, come = boostOn('hype') ? 1 : wxId === 'storm' ? TUNE.visitStorm : wxId === 'rainy' ? TUNE.visitWet : TUNE.visit;
    st.regulars.forEach(function (g) {
      var r = dayRng(st.seed, st.day, 1000 + idNum(g.id)), roll = r(), at = lerp(0.06, TUNE.regLast, r()), dir = r() < 0.5 ? 1 : -1;
      if (roll < come) rt.sched.push({ id: g.id, at: at, dir: dir, cid: 0, done: false });
    });
    st.phase = 'day';
    if (cost + rentPaid > 0) emit('cash', { amount: st.cash, delta: -r2(cost + rentPaid), reason: 'supplies' });
    emit('phase', { from: 'prep', to: 'day' });
    emit('day:start', { day: st.day, weather: st.weather, event: st.event });
    rt.truck = truckStart(st);
    // the first batch was mixed while setting up, so the stand opens with a full pitcher (canStartDay made sure there is a cup's worth);
    // its flavor cost comes after the truck's rent, which prep promised without it
    startBrew(true);
    if (st.today.pitcher.brew != null) { st.today.pitcher.cups = rt.batch; st.today.pitcher.brew = null; emit('brew:done', { cups: rt.batch }); }
    st.boosts.forEach(function (id) { emit('boost:on', { id: id }); });
    // a few people are already out and about, so the street is not empty at opening time
    var n = Math.min(14, Math.round(spawnRate(st, st.today) * 7));
    for (var i = 0; i < n && rt; i++) {
      var x = lerp(bounds.min, bounds.max, rng());
      if (Math.abs(x - W.STAND_X) < TUNE.notice + 60) continue;
      spawn(pickKind(), x, rng() < 0.5 ? 1 : -1);
    }
    // and two of them were already heading over for a drink, so the first sale lands seconds after opening: both from the left,
    // where the line is (round from the right takes twice as long), and the keener spender of two passers-by (the price still counts)
    for (i = 0; i < 2 && rt; i++) {
      k = pickKind(); var k2 = pickKind();
      spawn(D.kinds[k2].wtp > D.kinds[k].wtp ? k2 : k, W.STAND_X - TUNE.notice - 40 - 55 * i, 1)._eager = true;
    }
    return { ok: true, reason: '' };
  }

  function curve(t, locId) {
    var lunch = Math.exp(-sq((t - 0.36) / 0.1)), tea = Math.exp(-sq((t - 0.7) / 0.08));
    if (locId === 'downtown') return 0.5 + 1.7 * lunch + 0.35 * tea;          // everyone at once, at lunch
    if (locId === 'carnival') return 0.7 + 0.5 * lunch + 0.7 * SS.smooth((t - 0.5) / 0.4);   // busiest as evening comes
    return 0.62 + 0.85 * lunch + 0.4 * tea;
  }
  function spawnRate(st, td) {
    var wxId = td.weatherNow.type, wx = D.weather[wxId] || D.weather.sunny, lw = LOC_WX[rt.loc.id];
    // rain thins the crowd by how cold it is, against a dry day; a Rainbow ring lifts every weather penalty
    var sky = wxId === 'rainy' || wxId === 'storm' ? 1 - D.rain.cut(td.weatherNow.temp) : wx.traffic * (lw && lw[wxId] || 1);   // the rain table is the whole cut, beach or not
    if (rt.fx.rainbow > 0) sky = Math.max(sky, D.weather.sunny.traffic);
    // the look draws people over from the next street: outside the interest roll, whose 95% cap a good stand reaches by mid-game
    return TUNE.rate * rt.loc.traffic * sky * rt.ev.traffic * curve(td.t, rt.loc.id) * (0.85 + 0.06 * st.reputation) *
      (boostOn('flyers') ? TUNE.flyers : 1) * (1 + customAppeal('stand')) * (1 + perkVal('brand'));
  }
  function pickKind() {
    var at = rt.rng() * rt.mixTotal, i;
    for (i = 0; i < rt.mix.length; i++) { at -= rt.mix[i][1]; if (at < 0) return rt.mix[i][0]; }
    return rt.mix.length ? rt.mix[0][0] : 'parent';
  }
  function setBubble(c, type, ttl) { c.bubble = { type: type, ttl: ttl, max: ttl }; }

  /** reg = the Regular this customer is (they keep their own look and get their loyalty perks); size = a parade group's order */
  function spawn(kind, x, dir, reg, size) {
    var td = rt.today, rng = rt.rng, k = D.kinds[kind] || D.kinds.parent;
    var band = W.PASS_LANES[rng() < 0.36 ? 0 : 1], lane = lerp(band[0], band[1], rng());
    var walk = TUNE.walk * k.speed * (0.88 + 0.24 * rng());
    var qty = size || 1;
    if (!size && (kind === 'parent' || kind === 'tourist') && rng() < 0.22 + 0.1 * rt.locIdx) qty = 2 + (rng() < 0.4 ? 1 : 0) + (rng() < 0.25 ? 1 : 0);
    var c = {
      id: rt.nextId++, kind: kind, seed: Math.floor(rng() * 2147483647), x: x, lane: lane, dir: dir, speed: walk,
      state: 'walk', stateT: 0, hasDrink: false, mood: 0, patience: 1, bubble: null, qty: qty, group: !!size,
      regularId: null, streak: 0, mult: 1, sam: false, samDrink: false,
      _walk: walk, _lane0: lane, _laneT: lane, _dir0: dir, _decided: false, _cold: false, _retry: false, _hover: false,
      _wtp: 0, _pat: TUNE.patience * k.patience, _warned: false, _rev: null, _bonus: 0
    };
    if (reg) {
      c.seed = reg.seed; c.regularId = reg.id; c.streak = reg.streak; c.mult = SS.loyaltyMult(reg.streak);
      c._pat *= 1 + TUNE.regPatience * Math.min(reg.streak, 10);
    }
    if (size) { c._pat *= D.parade.patience; c._eager = true; }        // a parade group came for a drink: no thirst roll
    td.customers.push(c);
    rt.map.set(c.id, c);
    rt.passed++;
    emit('customer:spawn', { c: c });
    return c;
  }

  function sendAway(c) {
    var td = rt.today, qi = td.queue.indexOf(c.id);
    if (qi >= 0) td.queue.splice(qi, 1);
    if (td.serving && td.serving.id === c.id) td.serving = null;
    c.state = 'leave'; c.stateT = 0; c.dir = c._dir0;
    // heading right from in front of the stand: stay in front of it
    if (c.dir > 0 && c.lane > W.STAND_LANE && c._lane0 < W.PASS_LANES[1][0]) c._laneT = lerp(W.PASS_LANES[1][0], W.PASS_LANES[1][1], SS.hash(c.seed));
    else c._laneT = c._lane0;
  }
  function balk(c, reason) {
    rt.today.missed[reason]++;
    c.mood = Math.min(c.mood, -0.3);
    setBubble(c, reason, 1.9);
    if (c.state !== 'walk') sendAway(c);
    if (c.kind === 'vip') rt.vipSeen = true;
    emit('customer:balk', { c: c, reason: reason });
    if (c.regularId) regularBad(c, reason);
    else samSpill(c);                                  // lost to you anyway: they may try Sour Sam's stand
  }

  function linePerPerson() { return serveTime() * 1.15 + brewTime() / cupsPerPitcher(); }
  function decide(c, belled) {
    var st = SS.state, td = rt.today, rng = rt.rng, k = D.kinds[c.kind] || D.kinds.parent;
    var wx = D.weather[td.weatherNow.type] || D.weather.sunny, fl = flavorDef(st.flavor);
    c._decided = true;
    var p = TUNE.interest * wx.thirst * k.thirst * (1 + upVal('stand')) * (1 + upVal('sign')) *
      (0.75 + 0.1 * st.reputation) * (1 + 0.4 * fl.wtp) * rt.ev.interest * (belled ? TUNE.bellBoost : 1) * (rt.fx.rainbow > 0 ? IR.rainbow.interest : 1);
    // regulars came for you, and the opening-time crowd was already on its way: they skip the "am I thirsty" roll
    if (c.kind !== 'vip' && !c.regularId && !c._eager && rng() >= Math.min(0.95, p)) { c._cold = true; samJingle(c); return; }   // not thirsty: walks on (unless Sam's jingle is playing)
    c._cold = false;
    if (td.soldOut) { balk(c, 'soldout'); return; }
    var wxWtp = wx.thirst >= 1 ? 1 + 0.4 * (wx.thirst - 1) : 1 - 0.3 * (1 - wx.thirst);
    c._wtp = TUNE.wtp * rt.loc.wtp * (c.group ? Math.max(k.wtp, 1) : k.wtp) * wxWtp * (1 + fl.wtp) * (0.85 + 0.075 * st.reputation) * rt.ev.wtp * (c.group ? TUNE.groupWtp : 0.62 + 0.45 * (rng() + rng())) *
      (boostOn('golden') ? TUNE.golden : 1) * (1 + TUNE.appealWtp * customAppeal('stand')) * (1 + perkVal('premium'));
    if (st.price > c._wtp) { balk(c, 'pricey'); return; }
    if (!c.group && !roomFor(c)) { c._hover = true; return; }          // long line: they eye it as they walk up (a parade group queues anyway)
    if (!belled && samChoice(c)) return;                               // Sam looked like the better offer (never while your bell rings)
    c.state = 'approach'; c.stateT = 0; c.mood = 0.2;
    rt.approaching++;
    if (rng() < 0.45) setBubble(c, 'thirsty', 1.6);
  }
  /** Is the line short enough for this customer's patience? */
  function roomFor(c) {
    var extra = c.regularId ? TUNE.regLine : 0;
    var most = clamp(Math.floor(c._pat * rt.patMul * TUNE.lineTolerance / linePerPerson()) + extra, 1, TUNE.maxQueue + extra);
    return rt.today.queue.length + 0.5 * rt.approaching < most;      // people still walking over only half count
  }
  /** Wanted a drink but the line was too long: join if it has shrunk, give up once they have walked past it. */
  function hover(c) {
    var st = SS.state, td = rt.today;
    if (td.soldOut) { c._hover = false; balk(c, 'soldout'); }
    else if (st.price > c._wtp) { c._hover = false; balk(c, 'pricey'); }
    else if (roomFor(c)) { c._hover = false; c.state = 'approach'; c.stateT = 0; c.mood = 0.2; rt.approaching++; }
    else if (c.dir > 0 ? c.x > W.SERVE_X : c.x < W.SERVE_X - td.queue.length * W.QUEUE_GAP - 20) { c._hover = false; balk(c, 'wait'); }
  }

  function setSoldOut(missing) {
    var td = rt.today, i, c;
    if (td.soldOut) return;
    td.soldOut = missing;
    rt.soldOutAt = td.t;
    emit('soldout', { missing: missing });
    for (i = td.customers.length - 1; i >= 0; i--) {
      c = td.customers[i];
      if (c.state === 'queue' || c.state === 'order' || c.state === 'approach') balk(c, 'soldout');
    }
  }

  /** opening = the first pitcher, mixed while setting up: it is ready at once, so it gets no squeeze meter */
  function startBrew(opening) {
    var st = SS.state, td = rt.today, can = cupsFrom(st, st.stock);
    if (can.cups < 1) { setSoldOut(can.limiting); return; }
    var batch = Math.min(cupsPerPitcher() - Math.floor(td.pitcher.cups + 1e-9), can.cups), fl = flavorDef(st.flavor);    // a top-up for a parade group mixes only what fits
    st.stock.lemons = Math.max(0, st.stock.lemons - batch * st.recipe.lemons / 10);
    st.stock.sugar = Math.max(0, st.stock.sugar - batch * st.recipe.sugar / 10);
    var extra = Math.min(st.cash, r2(batch * fl.extraCost / 10));
    if (extra > 0) {
      st.cash = r2(st.cash - extra); rt.flavorCost = r2(rt.flavorCost + extra);
      emit('cash', { amount: st.cash, delta: -extra, reason: 'flavor' });
    }
    rt.batch = batch;
    td.pitcher.brew = 0;
    td.squeeze = opening ? null : { t0: td.clock, judged: false, grade: null, bonus: 0 };
    emit('brew:start', { duration: brewTime() });
    if (opening) return;
    emit('squeeze:start', {});
    if (rt.goldSqueeze) { rt.goldSqueeze = false; judgeSqueeze(st, td, td.squeeze, 'perfect'); }     // a Golden ring rang before this batch
  }

  /* The perfect squeeze: a lemon slides on a meter while a batch mixes; the first tap of the batch is judged. */
  function squeezePos(st, td, s) {
    // shortcut: paced by sim seconds / game speed, so the meter moves at the same real speed at 1x, 2x and 3x; a speed change mid-batch makes it jump once,
    // and at 2x and 3x it moves slower while a Snatcher is about (the day runs at 1x then). Upgrade: a real-time clock of its own
    var u = Math.max(0, td.clock - s.t0) / ((st.settings && st.settings.speed) || 1) / D.squeeze.period % 1;
    return u < 0.5 ? u * 2 : 2 - u * 2;
  }
  function squeezeInfo() {
    var st = SS.state, td = st && st.today, s = td && td.squeeze, Q = D.squeeze;
    if (!st || st.phase !== 'day' || !s || td.pitcher.brew == null || !rt || rt.today !== td) return null;
    return { pos: squeezePos(st, td, s), perfect: Q.perfect, good: Q.good, combo: rt.combo, judged: s.judged, grade: s.grade };
  }
  /** grade: forced by a Golden ring, else read off the meter */
  function judgeSqueeze(st, td, s, grade) {
    var Q = D.squeeze, pos = squeezePos(st, td, s), bonus = 0, inside = function (r) { return pos >= r[0] - 1e-9 && pos <= r[1] + 1e-9; };
    grade = grade || (inside(Q.perfect) ? 'perfect' : inside(Q.good) ? 'good' : 'miss');
    s.judged = true; s.grade = grade;
    if (grade === 'perfect') {
      bonus = s.bonus = Math.ceil(rt.batch * (Q.bonus + Math.min(rt.combo, Q.comboMax) * Q.comboStep) - 1e-9);   // poured in when the batch is done
      rt.combo++;
      st.stats.perfect = (st.stats.perfect || 0) + 1;
    } else rt.combo = 0;
    emit('squeeze', { grade: grade, bonus: bonus, combo: rt.combo });
    if (grade === 'perfect') liveMilestones(['perfect', 'perfectRun']);
  }

  function idealIce(temp) { return clamp((temp - 8) / 8, 1, 4.5); }
  /** How the current recipe tastes to someone with this sweet tooth at this temperature. */
  function taste(sweet, temp) {
    var r = SS.state.recipe;
    var dL = (r.lemons - TUNE.idealLemons) / 3, dS = (r.sugar - (TUNE.idealSugar + sweet * TUNE.sweetLean)) / 3;
    var dI = (r.ice - idealIce(temp)) / 2.2;
    var b = dL - dS, s = (dL + dS) / 2;                    // tart-vs-sweet balance, and overall strength
    tasteOut.pen = 0.45 * b * b + (s < 0 ? 1.3 : 0.7) * s * s + 0.6 * dI * dI;
    tasteOut.score = clamp(1 - tasteOut.pen, 0, 1);
    var sour = Math.max(0, b) + (b >= 0 ? Math.max(0, s) * 0.6 : 0);
    var sweetM = Math.max(0, -b) + (b < 0 ? Math.max(0, s) * 0.6 : 0);
    var watery = Math.max(0, -s) * 1.2 + Math.max(0, dI) * 0.9, warm = Math.max(0, -dI);
    var issue = 'sour', mag = sour;
    if (sweetM > mag) { issue = 'sweet'; mag = sweetM; }
    if (watery > mag) { issue = 'watery'; mag = watery; }
    if (warm > mag) { issue = 'warm'; mag = warm; }
    tasteOut.issue = issue; tasteOut.mag = mag;
    tasteOut.iceHeavy = Math.max(0, dI) * 0.9 > Math.max(0, -s) * 1.2;
    return tasteOut;
  }

  /** A review line nobody has said yet today; once the whole pool has been said, it starts over. */
  function line(kind) {
    var pool = LINES[kind] || LINES.great, said = rt.said, left = pool.filter(function (s) { return !said[s]; });
    if (!left.length) { pool.forEach(function (s) { said[s] = false; }); left = pool; }
    var s = left[Math.floor(rt.rng() * left.length) % left.length];
    said[s] = true;
    return s;
  }

  function completeSale(c) {
    var st = SS.state, td = rt.today, rng = rt.rng, k = D.kinds[c.kind] || D.kinds.parent;
    // a Sweet ring makes buyers pay more, a Golden ring doubles every cup; they still judge the value by the price on the sign
    var price = st.price, unit = r2(price * (rt.fx.chime > 0 ? 1 + IR.chime.wtp : 1) * (rt.fx.golden > 0 ? 2 : 1));
    var qty = Math.max(1, Math.min(c.qty, Math.floor(td.pitcher.cups + 1e-9))), paid = r2(unit * qty);
    td.pitcher.cups = Math.max(0, td.pitcher.cups - qty);
    st.stock.cups = Math.max(0, st.stock.cups - qty);
    st.stock.ice = Math.max(0, st.stock.ice - qty * st.recipe.ice);
    td.sold += qty; td.revenue = r2(td.revenue + paid);
    td.hourly[Math.min(8, Math.floor(td.t * 9))] += qty;
    st.cash = r2(st.cash + paid);
    st.lifetimeEarnings = r2(st.lifetimeEarnings + paid);
    st.lifetimeCups += qty;
    rt.served++;
    c.qty = qty; c.hasDrink = true;
    var bonus = c.regularId && c.mult > 1 ? r2(unit * qty * (c.mult - 1)) : 0;
    // what they will say about it in a moment
    var t = taste(k.sweet, td.weatherNow.temp), tScore = clamp(t.score + (rng() - 0.5) * 0.1, 0, 1), issue = t.issue;
    var ratio = c._wtp / Math.max(0.01, price);
    var value = clamp(TUNE.value0 + (ratio - 1), 0, 1);                  // paid right at their limit: grudging
    var wait = 1 - Math.pow(clamp(1 - c.patience, 0, 1), 3);            // only a nearly-lost temper really hurts
    var sat = clamp(0.6 * tScore + 0.25 * value + 0.15 * wait + (rng() - 0.5) * 0.06, 0, 1);
    var dT = 1 - tScore, dW = (1 - wait) * 0.7, dV = (1 - value) * 0.6, kind;
    if (Math.max(dT, dW, dV) < 0.25) kind = ratio > 1.55 && rng() < 0.6 ? 'cheap' : 'great';
    else if (dT >= dW && dT >= dV) kind = issue;
    else kind = dW >= dV ? 'slow' : 'pricey';
    var mood = clamp((sat - 0.55) / 0.35, -1, 1);
    var bubble = kind === 'great' ? (mood > 0.6 ? 'love' : 'happy') : kind === 'cheap' ? 'love' : kind === 'slow' ? 'meh' : kind;
    if (c.kind === 'vip') { rt.vipSeen = true; rt.vipServed = true; if (mood > 0.3) bubble = 'star'; }
    c._rev = { t: 0.9 + 0.5 * rng(), sat: sat, mood: mood, kind: kind, bubble: bubble, text: line(kind), paid: paid, tipX: rt.fx.chime > 0 ? IR.chime.tips : 1,
      stars: 5 * clamp((sat - TUNE.star0) / (TUNE.star1 - TUNE.star0), 0, 1) };
    c.mood = mood;
    var x = c.x, lane = c.lane;
    sendAway(c);
    emit('sale', { c: c, price: unit, qty: qty, x: x, lane: lane });
    emit('cash', { amount: st.cash, delta: paid, reason: 'sale' });
    var P = td.parade;
    if (c.group && P) {                               // a parade group pays the group bonus on top
      var gb = r2(paid * D.parade.bonus);
      P.served++; P.bonus = r2(P.bonus + gb);
      st.cash = r2(st.cash + gb);
      st.stats.bestParade = Math.max(st.stats.bestParade || 0, P.served);
      emit('parade:serve', { c: c, size: qty, paid: r2(paid + gb) });
      if (gb > 0) emit('cash', { amount: st.cash, delta: gb, reason: 'parade' });
      liveMilestones(['paradeGroups']);
    }
    if (bonus > 0) {                                  // a regular's loyalty bonus, on top of the price
      c._bonus = bonus;
      st.cash = r2(st.cash + bonus);
      st.lifetimeEarnings = r2(st.lifetimeEarnings + bonus);
      td.loyalty = r2(td.loyalty + bonus);
      emit('loyalty', { c: c, amount: bonus, mult: c.mult });
      emit('cash', { amount: st.cash, delta: bonus, reason: 'loyalty' });
    }
    // 'First sale' and 'Lunch rush' pay and celebrate the moment they happen, and are still listed on tonight's results
    liveMilestones(['cups', 'dayCups', 'lifetime', 'career']);
  }

  function flushRep() {
    if (Math.abs(rt.repPend) > 1e-6) emit('reputation', { value: SS.state.reputation, delta: rt.repPend });
    rt.repPend = 0;
  }
  function nudgeRep(delta) {
    var st = SS.state, before = st.reputation;
    st.reputation = clamp(before + delta, 0, 5);
    rt.repPend += st.reputation - before;
    if (Math.abs(rt.repPend) >= 0.02) flushRep();           // batched, so the stars do not flicker on every cup
  }

  /** A tip goes into today's pot (never straight into cash). swept = picked up for the player at closing: it does not count as a tip they collected */
  function collect(tip, auto, swept) {
    var st = SS.state, td = rt.today;
    td.tipPot = r2(td.tipPot + tip.amount);          // tips wait in the pot all day; bankTips() pours it into cash at closing
    td.tipsEarned = r2(td.tipsEarned + tip.amount);
    emit('tip:collect', { tip: tip, auto: !!auto });
    emit('tips', { pot: td.tipPot, delta: tip.amount, reason: 'tip' });
    if (swept) return;
    st.stats.tipsTaken = (st.stats.tipsTaken || 0) + 1;
    liveMilestones(['tipsTaken']);
  }

  function deliverReview(c, closing) {
    var st = SS.state, td = rt.today, rng = rt.rng, rv = c._rev, k = D.kinds[c.kind] || D.kinds.parent, vip = c.kind === 'vip';
    c._rev = null;
    c.mood = rv.mood;
    if (!closing) setBubble(c, rv.bubble, 2.4);
    var entry = { text: rv.text, mood: rv.mood, kind: rv.kind, who: c.kind };
    rt.reviews.push(entry);
    if (vip) rt.vipReview = entry;
    rt.satSum += rv.sat; rt.satN++; rt.sweetSum += k.sweet;
    rt.kinds[rv.kind] = (rt.kinds[rv.kind] || 0) + 1;
    nudgeRep((rv.stars - st.reputation) * (vip ? TUNE.repVip : TUNE.repPull * TUNE.repN / sq(rt.satN + TUNE.repN)));
    emit('review', { c: c, text: rv.text, mood: rv.mood, kind: rv.kind });
    if (vip) {
      flushRep();
      if (rv.mood > 0.3) toast('The food critic loved it. Word is getting around.', 'good', 'newspaper');
      else if (rv.mood < -0.1) toast('The food critic was not impressed.', 'bad', 'newspaper');
      else toast('The food critic thought it was fine. Just fine.', 'info', 'newspaper');
    }
    var jar = upLevel('tipjar');
    if (rv.mood > 0.25 && rng() < Math.max(k.tip, TUNE.tipFloor) * (0.6 + rv.mood) * rt.ev.tips * (jar ? 1.25 : 1) * (1 + perkVal('tips')) * rv.tipX) {
      var amount = Math.max(0.05, r05(rv.paid * (0.1 + 0.2 * rng()) * (jar >= 2 ? 1.6 : 1) * (vip ? 2 : 1) * (boostOn('lucky') ? TUNE.lucky : 1)));
      var tip = { id: rt.tipId++, x: c.x, lane: c.lane, amount: amount, ttl: TUNE.tipTtl };
      if (jar || closing) collect(tip, true, !jar);
      else { td.tips.push(tip); emit('tip:drop', { tip: tip }); }
    }
    if (c.regularId) {
      if (rv.mood >= TUNE.regHappy || rv.kind === 'great' || rv.kind === 'cheap') regularGood(c);
      else regularBad(c, rv.kind === 'pricey' || rv.kind === 'slow' ? rv.kind : 'taste');
    } else if (!vip && !c.group) maybeRegular(c, rv);
  }

  /* ------------------------------------------------------------------ *
   * Regulars
   * ------------------------------------------------------------------ */
  function schedFor(id) { for (var i = 0; i < rt.sched.length; i++) if (rt.sched[i].id === id) return rt.sched[i]; return null; }
  function nextRegId(st) {
    var n = Math.max(1, Math.floor(fin(st.nextRegular, 1)));
    st.regulars.forEach(function (g) { n = Math.max(n, idNum(g.id) + 1); });
    st.nextRegular = n + 1;
    return 'r' + n;
  }
  /** One row per regular on today's results; settled visits only ever write it once. */
  function regRow(g, outcome, reason, c) {
    var row = { id: g.id, name: g.name, kind: g.kind, outcome: outcome, streak: g.streak, mult: SS.loyaltyMult(g.streak), bonus: c ? c._bonus : 0, reason: reason };
    for (var i = 0; i < rt.regRows.length; i++) if (rt.regRows[i].id === g.id) { rt.regRows[i] = row; return; }
    rt.regRows.push(row);
  }
  /** The Regular whose visit this customer is, if that visit is still open (each regular settles once a day). */
  function openVisit(c) {
    var e = c.regularId && rt ? schedFor(c.regularId) : null, g = e && !e.done && e.cid === c.id ? regById(c.regularId) : null;
    if (g) e.done = true;
    return g;
  }
  function regularGood(c) {
    var st = SS.state, g = openVisit(c);
    if (!g) return;
    g.streak++; g.best = Math.max(g.best, g.streak); g.visits++; g.strikes = 0; g.lastDay = st.day;
    st.stats.bestStreak = Math.max(st.stats.bestStreak || 0, g.best);
    regRow(g, 'streak', '', c);
    emit('regular:streak', { regular: g, c: c, streak: g.streak, mult: SS.loyaltyMult(g.streak) });
  }
  function regularBad(c, reason) {
    var st = SS.state, g = openVisit(c);
    if (!g) return;
    var shielded = boostOn('shield') && !rt.shieldUsed;
    g.visits++; g.lastDay = st.day;
    if (shielded) rt.shieldUsed = true;
    else { g.streak = 0; g.strikes++; }
    var lost = g.strikes >= 2;
    regRow(g, shielded ? 'saved' : lost ? 'lost' : 'broken', reason, c);
    emit('regular:broken', { regular: g, c: c, reason: reason, shielded: shielded });
    if (lost) {
      st.regulars.splice(st.regulars.indexOf(g), 1);
      emit('regular:lost', { regular: g });
    }
  }
  /** A delighted customer may decide to come back on other days. */
  function maybeRegular(c, rv) {
    var st = SS.state, regs = st.regulars, names = D.regularNames[c.kind], rng = rt.rng;
    if (!names || rv.mood < TUNE.regMood || (rv.kind !== 'great' && rv.kind !== 'cheap')) return;
    var friend = rt.friendLeft > 0;                  // a Friendly ring: the next few delighted customers all come back
    if (regs.length >= TUNE.regCap || (!friend && (rt.newRegs >= TUNE.regPerDay || rng() >= TUNE.regChance * (1 - regs.length / TUNE.regCap)))) return;
    var free = names.filter(function (n) { return !regs.some(function (g) { return g.name === n; }); });
    if (!free.length) return;
    if (friend) rt.friendLeft--;
    // a name that fits the face (DATA.regularNameFits; the look flips the same coin). Still one draw from the stream, and when every
    // fitting name is taken any free one will do, so who becomes a regular, and everything after, is as it was without the filter
    var fits = D.regularNameFits && D.regularNameFits[c.kind], want = SS.hash((c.seed | 0) * 37 + 10) < 0.5 ? 'f' : 'm';
    var fit = !fits ? [] : free.filter(function (n) { var t = fits.charAt(names.indexOf(n)); return t === want || t === 'a'; });
    if (!fit.length) fit = free;
    var g = { id: nextRegId(st), name: fit[Math.floor(rng() * fit.length) % fit.length], kind: c.kind, seed: c.seed,
      streak: 1, best: 1, visits: 1, strikes: 0, since: st.day, lastDay: st.day };
    regs.push(g);
    rt.newRegs++;
    rt.sched.push({ id: g.id, at: rt.today.t, dir: c.dir, cid: c.id, done: true });
    st.stats.bestStreak = Math.max(st.stats.bestStreak || 0, 1);
    c.regularId = g.id; c.streak = 1; c.mult = SS.loyaltyMult(1);
    regRow(g, 'new', '', null);
    emit('regular:new', { regular: g, c: c });
    liveMilestones(['regulars']);
  }
  /** A scheduled regular walks in from the edge of the street. */
  function arriveRegular(e) {
    var g = regById(e.id);
    e.cid = -1;                                    // one arrival per day, even if they are gone
    if (!g) return;
    var c = spawn(g.kind, e.dir > 0 ? bounds.min : bounds.max, e.dir, g);
    e.cid = c.id;
    emit('regular:visit', { regular: g, c: c });
  }
  /** Hype Squad bought mid-day: everyone not already coming today turns up later on. */
  function hypeRest(st) {
    var td = rt.today, from = Math.min(0.93, td.t + 0.02);
    st.regulars.forEach(function (g) {
      if (!schedFor(g.id)) rt.sched.push({ id: g.id, at: lerp(from, Math.max(from, TUNE.regLast), rt.rng()), dir: rt.rng() < 0.5 ? 1 : -1, cid: 0, done: false });
    });
  }

  function triggerSurprise() {
    var st = SS.state, td = rt.today, s = rt.surprise, e = s.ev, to;
    s.done = true;
    if (e.id === 'shower') { to = { type: 'rainy', temp: Math.min(td.weatherNow.temp, D.weather.rainy.temp[1]) }; s.until = td.t + 0.22; }
    else to = { type: 'heatwave', temp: Math.max(td.weatherNow.temp + 5, D.weather.heatwave.temp[0]) };
    st.event = e;
    td.weatherNow = to;
    emit('event:trigger', { id: e.id, title: e.title, desc: e.desc, icon: e.icon });
    emit('weather:change', { type: to.type, temp: to.temp });
  }

  /* The Golden Bell Parade: once a day from DATA.parade.firstDay the bell turns gold at a time fixed by (seed, day), so a reload never
   * moves it. Rung while gold, a band crosses the street and its groups break off one by one for the stand. */
  function rollParade(st) {
    var Q = D.parade;
    if (!Q || st.day < Q.firstDay) return null;
    var r = dayRng(st.seed, st.day, 83), at = Math.round(lerp(Q.window[0], Q.window[1], r()) * SS.DAY_LENGTH * 10) / 10, sizes = [], i;
    var n = Q.groups[0] + Math.floor(r() * (Q.groups[1] - Q.groups[0] + 1));
    for (i = 0; i < n; i++) sizes.push(Q.groupSize[0] + Math.floor(r() * (Q.groupSize[1] - Q.groupSize[0] + 1)));
    return { at: at, until: r2(at + Q.ready), state: 'later', start: 0, sizes: sizes, ids: [], served: 0, bonus: 0, item: null };
  }
  function bandX(td, P) { return lerp(bounds.min, bounds.max, clamp((td.clock - P.start) / D.parade.len, 0, 1)); }   // the band marches left to right
  function paradeStep(st, td) {
    var P = td.parade, Q = D.parade;
    if (!P) return;
    if (P.state === 'later' && !rt.closing && td.clock >= P.at) {
      P.state = 'ready';
      td.bell.cd = 0;                                 // the gold bell can always be rung at once
      emit('parade:ready', { until: P.until });
      chaseSnatcher(td, 'parade');                    // the street is the parade's: one still sneaking up leaves (one already fleeing keeps fleeing)
      endTrick(td, 'parade');                         // and so is one of Sam's stunts
    }
    if (P.state === 'ready' && (rt.closing || td.clock >= P.until)) { P.state = 'missed'; emit('parade:missed', {}); }
    if (P.state !== 'on') return;
    var k = P.ids.length, n = P.sizes.length, s = td.clock - P.start;
    if (k < n && !rt.closing && s >= Q.len * (k + 1) / (n + 1)) {
      var x = bandX(td, P), c = spawn(pickKind(), x, x < W.SERVE_X - td.queue.length * W.QUEUE_GAP ? 1 : -1, null, P.sizes[k]);
      P.ids.push(c.id);
      emit('parade:group', { c: c, size: c.qty });
      decide(c, true);
    }
    // over once the band has gone (or the stand closed) and every group that came was served or left
    if ((s >= Q.len && P.ids.length === n) || rt.closing) {
      for (k = 0; k < P.ids.length; k++) { c = rt.map.get(P.ids[k]); if (c && c.state !== 'leave' && c.state !== 'walk') return; }   // 'walk': turned away at once
      endParade(st, P);
    }
  }
  /** Serving every group earns the band leader's thank-you: a common item, if one fits. */
  function endParade(st, P) {
    var it = bag(st, 'items'), pool = ITEM5.filter(function (id) { return D.items5[id].rarity === 'common' && it[id] < IR.maxEach; });
    P.state = 'done';
    if (P.served === P.sizes.length && pool.length) it[P.item = pool[Math.floor(rt.rng() * pool.length) % pool.length]]++;
    emit('parade:end', { groups: P.sizes.length, served: P.served, bonus: P.bonus, item: P.item });
    if (P.item) { emit('item:get', { id: P.item, n: 1, from: 'parade' }); liveMilestones(['itemKinds']); }
  }
  function paradeInfo() {
    var st = SS.state, td = st && st.today, P = td && td.parade;
    if (!st || st.phase !== 'day' || !P || !rt || rt.today !== td) return null;
    var left = P.state === 'ready' ? P.until - td.clock : P.state === 'on' ? P.start + D.parade.len - td.clock : 0;
    return { state: P.state, at: P.at, until: P.until, left: Math.max(0, r2(left)), groups: P.sizes.length, served: P.served, bonus: P.bonus,
      x: P.state === 'on' ? bandX(td, P) : null };
  }

  /* ------------------------------------------------------------------ *
   * The tip pot and the Snatchers. Tips wait in today.tipPot and are poured into cash at closing. From DATA.snatch.firstDay
   * a raccoon, gull or fox may come for the pot: a warning, the sneak up to the stand, the grab, the getaway. One tap stops
   * it at any point (after the grab the loot comes back). Loot only ever leaves the pot, never cash.
   * Always true: tipPot + loot being carried + tipsStolen === tipsEarned.
   * The day's visits are fixed by (seed, day) on their own streams (salts 71 and 73), so they never move a customer.
   * ------------------------------------------------------------------ */
  function setHold(on) { hold = !!on; return hold; }
  /** Nothing else has the street: no parade, no Snatcher, none of Sam's stunts, Mom not on her way, no menu over the scene. */
  function stageFree(td) {
    var P = td.parade, bags = td.groceries;
    return !rt.closing && !hold && !(P && (P.state === 'ready' || P.state === 'on')) && !(td.snatch && td.snatch.cur) &&
      !(td.sam && td.sam.trick) && !(bags && !bags.done && td.clock >= bags.at - bags.eta);
  }
  function rollSnatch(st, locIdx) {
    var Q = D.snatch, r, plan = [], kinds, u, wetRoll, wet, n, t1, t2;
    if (!Q || st.day < Q.firstDay) return null;
    r = dayRng(st.seed, st.day, 71);
    kinds = Object.keys(Q.kinds).filter(function (k) { return (Q.kinds[k].fromLoc || 0) <= locIdx; });
    function pick() {
      var total = 0, at, i;
      for (i = 0; i < kinds.length; i++) total += Q.kinds[kinds[i]].weight;
      at = r() * total;
      for (i = 0; i < kinds.length; i++) { at -= Q.kinds[kinds[i]].weight; if (at < 0) return kinds[i]; }
      return kinds[0];
    }
    // grab = when the paw would land (share of the day, at speed 1): the warning starts the walk-in earlier
    function row(kind, grab, side) {
      plan.push({ at: Math.max(0, Math.round((grab * SS.DAY_LENGTH - Q.warn - Q.enter / Q.kinds[kind].speed) * 10) / 10), kind: kind, side: side });
    }
    if (Q.first && st.day === Q.first.day && firstRun(st)) { row(Q.first.kind, Q.first.at, Q.first.side); plan[0].minPot = Q.first.minPot; }   // a sure first meeting, even over a small pot
    else {
      u = r(); wetRoll = r(); wet = Q.wet[st.weather.type];
      n = u < Q.visits[0] ? 0 : u < Q.visits[0] + Q.visits[1] || locIdx < 1 ? 1 : 2;
      if (wet !== undefined && wetRoll >= wet) n = 0;                    // they stay in out of the rain
      t1 = lerp(Q.window[0], Q.window[1] - (n > 1 ? Q.gap : 0), r()); t2 = lerp(t1 + Q.gap, Q.window[1], r());
      if (n > 0) row(pick(), t1, r() < 0.5 ? -1 : 1);
      if (n > 1) row(pick(), t2, r() < 0.5 ? -1 : 1);
    }
    return { plan: plan, done: 0, cur: null };
  }
  /** The most a Snatcher may still take today: never more than maxLoss of the day's tips so far. */
  function lootCap(td) { return r2(D.snatch.maxLoss * td.tipsEarned - td.tipsStolen); }
  function snatchStep(st, td, dt) {
    var S = td.snatch, Q = D.snatch;
    if (!S || hold) return;
    var cur = S.cur, row = S.plan[S.done], K, edge;                      // dt is real seconds here: update() runs the day at 1x while a Snatcher is about
    if (!cur) {
      if (!row || td.clock < row.at) return;
      K = Q.kinds[row.kind] ? row.kind : 'raccoon';
      // too late to get away before closing: it never comes
      if (rt.closing || td.t > Q.giveUp || td.clock + Q.warn + Q.enter / Q.kinds[K].speed * (1 + 1 / Q.flee) > SS.DAY_LENGTH) { S.done++; return; }
      if (!stageFree(td) || td.tipPot + 1e-9 < fin(row.minPot, Q.minPot) * st.price || lootCap(td) < Q.minLoot) return;   // waits for a free street and a pot worth the trip
      S.done++;
      cur = S.cur = { id: rt.snId++, kind: K, side: row.side < 0 ? -1 : 1, phase: 'warn', t: 0, p: 0, x: 0, loot: 0, flies: !!Q.kinds[K].flies };
      cur.x = W.STAND_X + cur.side * Q.enter;
      emit('snatcher:warn', { id: cur.id, kind: cur.kind, side: cur.side, eta: Q.warn });
      return;
    }
    K = Q.kinds[cur.kind]; edge = W.STAND_X + cur.side * Q.enter;
    cur.t += dt;
    if (cur.phase === 'warn') {
      if (cur.t >= Q.warn) { cur.phase = 'sneak'; cur.t = 0; emit('snatcher:sneak', { id: cur.id, kind: cur.kind }); }
    } else if (cur.phase === 'sneak') {
      cur.p = Math.min(1, cur.p + dt * K.speed / Q.enter);
      cur.x = lerp(edge, W.STAND_X, cur.p);
      if (cur.p >= 1) snatchGrab(st, td, cur, K);
    } else if (cur.phase === 'flee') {
      cur.p = Math.max(0, cur.p - dt * K.speed * Q.flee / Q.enter);
      cur.x = lerp(edge, W.STAND_X, cur.p);
      if (cur.p <= 0) {                                                  // got away: only now is it gone for good
        td.tipsStolen = r2(td.tipsStolen + cur.loot);
        S.cur = null;
        emit('snatcher:escape', { id: cur.id, kind: cur.kind, loot: cur.loot });
        toast('A ' + cur.kind + ' ran off with ' + money(cur.loot) + ' from the tip pot.', 'bad', 'coin');
      }
    } else {                                                             // 'run': leaving empty-handed
      cur.x += cur.side * K.speed * Q.flee * dt;
      if (cur.t >= Q.runOff) S.cur = null;
    }
  }
  /** At the pot. The dog's only job is this one roll: untrained it stops 1 in 10, a graduate stops them all. */
  function snatchGrab(st, td, cur, K) {
    var Q = D.snatch, dog = st.dog, u = rt.snRng(), shareU = rt.snRng();   // both drawn every time, so a dog never shifts the next visit's rolls
    cur.t = 0;
    if (u >= (dog ? D.dog.success[dogLevel(dog)] : 1)) {
      dog.saves++;
      cur.phase = 'run';
      emit('snatcher:chased', { id: cur.id, kind: cur.kind, by: 'dog', phase: 'sneak' });
      toast(dog.name + ' chased the ' + cur.kind + ' off!', 'good', 'star');
      return;
    }
    var want = Math.max(Q.minLoot, r05(td.tipPot * lerp(K.share[0], K.share[1], shareU)));
    cur.loot = r2(Math.max(0, Math.min(want, lootCap(td), td.tipPot)));
    td.tipPot = r2(td.tipPot - cur.loot);
    cur.phase = 'flee';
    emit('tips', { pot: td.tipPot, delta: -cur.loot, reason: 'snatch' });
    emit('snatcher:grab', { id: cur.id, kind: cur.kind, loot: cur.loot, pot: td.tipPot });
    if (dog) emit('dog:miss', { id: cur.id, kind: cur.kind });
  }
  /** Send the Snatcher off. Before the grab nothing was taken ('snatcher:chased'); after it a tap or closing time gets the loot
   *  back ('snatcher:caught'), while a parade lets one that already has it keep running. -> null, or { phase, returned } */
  function chaseSnatcher(td, by) {
    var cur = td.snatch && td.snatch.cur, phase = cur && cur.phase, back = 0;
    if (!cur || phase === 'run' || (phase === 'flee' && by === 'parade')) return null;
    cur.phase = 'run'; cur.t = 0;
    if (phase === 'flee') {
      back = cur.loot; cur.loot = 0;
      td.tipPot = r2(td.tipPot + back);
      emit('tips', { pot: td.tipPot, delta: back, reason: 'return' });
      emit('snatcher:caught', { id: cur.id, kind: cur.kind, by: by, returned: back });
    } else emit('snatcher:chased', { id: cur.id, kind: cur.kind, by: by, phase: phase });
    return { phase: phase, returned: back };
  }
  /** The player taps the Snatcher: one tap is enough for every kind. id: optional, to make sure it is the one that was tapped. */
  function tapSnatcher(id) {
    var st = SS.state, td = st && st.today, cur = td && td.snatch && td.snatch.cur, hit = null;
    if (st && st.phase === 'day' && rt && rt.today === td && cur && (id == null || id === cur.id)) hit = chaseSnatcher(td, 'tap');
    return hit ? { ok: true, phase: hit.phase, returned: hit.returned } : { ok: false, phase: cur ? cur.phase : null, returned: 0 };
  }
  function snatcherInfo() {
    var st = SS.state, td = st && st.today, c = td && td.snatch && td.snatch.cur;
    if (!st || st.phase !== 'day' || !c) return null;
    return { id: c.id, kind: c.kind, phase: c.phase, x: c.x, p: c.p, side: c.side, loot: c.loot, flies: c.flies, tappable: c.phase !== 'run' };
  }
  /** Closing time: the pot is poured into cash, once. -> the amount */
  function bankTips(st, td) {
    var amount = r2(td.tipPot);
    td.tipPot = 0;
    st.cash = r2(st.cash + amount);
    emit('tips', { pot: 0, delta: amount ? -amount : 0, reason: 'bank' });
    emit('tips:bank', { amount: amount, stolen: r2(td.tipsStolen) });
    if (amount > 0) emit('cash', { amount: st.cash, delta: amount, reason: 'tip' });
    return amount;
  }

  /* ------------------------------------------------------------------ *
   * Sour Sam, the rival (DATA.sam; the contract is in core.js). He has a steady trade of his own (cups only: nobody is spawned
   * for it) and he lives off your mistakes: people you turn away may try his stand ('spill'), a few who could buy from you pick
   * him when he is clearly the better offer ('choice'), and his stunts bend those odds for a few seconds and pay him cups when
   * nobody rings the bell. He pours tier.cap of your walkers a day at most, his line holds queueMax, and
   * every week of trading days the cups are compared (the Street Showdown). His rolls use their own streams (salts 95 and 97)
   * and nothing here runs before his first morning, so the days before it never move.
   * ------------------------------------------------------------------ */
  /** His list price for yours: a little under it, held between his floor and ceiling for the spot. */
  function samPriceFor(st, tier, yours) {
    var Q = D.sam, T = Q.tiers[tier] || Q.tiers[0];
    return r2(r05(clamp(yours * Math.min(1, T.undercut + Q.ease.undercut * samOf(st).ease), Q.floor * T.fair, Q.ceil * T.fair)));
  }
  /** What his sign says right now (his flash sale is on top of the list price). */
  function samEff(S) { return S.trick && S.trick.id === 'sale' ? Math.max(0.05, r2(r05(S.price * D.sam.tricks.sale.price))) : S.price; }
  /** Seconds he needs for one customer: tier.cap of them fit in a full day (fewer after each lost Showdown, more on his sale day). */
  function samPour(st, S) {
    var Q = D.sam, T = Q.tiers[S.tier] || Q.tiers[0];
    return SS.DAY_LENGTH / Math.max(1, T.cap * (1 - Q.ease.cap * samOf(st).ease) * (S.sale ? Q.sale.trade : 1));
  }
  function samTricks(tier) {
    var out = [], i;
    for (i = 1; i <= tier && i < D.sam.tiers.length; i++) if (D.sam.tiers[i].trick) out.push(D.sam.tiers[i].trick);
    return out;
  }
  /** S = today.sam (null in the morning and after closing), sold = your cups today */
  function samMood(st, S, sold) {
    var Z = samOf(st), you = Z.week.you + (S ? sold : 0), his = Z.week.sam + (S ? S.cups : 0);
    if (S && S.force) return S.force;                                  // debug tools hold a mood for the art
    if (Z.joined) return 'happy';
    if (S && S.shockT > 0) return 'shocked';
    if (!you && !his) return Z.trophy === 'sam' ? 'smug' : Z.trophy === 'you' ? 'sulking' : 'sour';   // a new week: the trophy decides
    return his > you ? 'smug' : his - you < -0.2 * Math.max(1, you) ? 'sulking' : 'sour';
  }
  function samMoodCheck(st, td) {
    var S = td.sam, m = samMood(st, S, td.sold);
    if (m !== S.mood) { S.mood = m; emit('sam:mood', { mood: m }); }
  }
  function samShock(st, td) { if (td.sam) { td.sam.shockT = D.sam.shock; samMoodCheck(st, td); } }
  /** Today's Sam: his opening price, and one stunt per trick he knows (newest first, at most stunts.max) at seeded times. */
  function rollSam(st, locIdx) {
    var Q = D.sam, wx = D.weather[st.weather.type] || D.weather.sunny, r, ids, us = [], stunts = [], i, n, span, S;
    if (!samOn(st)) return null;
    r = dayRng(st.seed, st.day, 95);
    ids = samTricks(locIdx).reverse().slice(0, Q.stunts.max);
    n = ids.length; span = Q.stunts.window[1] - Q.stunts.window[0] - Q.stunts.gap * Math.max(0, n - 1);
    for (i = 0; i < n; i++) us.push(r());
    us.sort(function (a, b) { return a - b; });
    for (i = 0; i < n; i++) stunts.push({ at: Math.round((Q.stunts.window[0] + us[i] * span + i * Q.stunts.gap) * SS.DAY_LENGTH * 10) / 10, id: ids[i] });
    S = { tier: Math.min(locIdx, Q.tiers.length - 1), price: samPriceFor(st, locIdx, st.price), yours: st.price, want: null, lastChange: -Q.reactGap,
      queue: [], serving: null, cups: 0, served: 0, own: 0, ownSold: 0, stuntCups: 0, mood: '', shockT: 0, stunts: stunts, trick: null,
      sale: !!(st.event && st.event.id === 'rival'), shut: false };
    S.own = Math.round(samOwn(st, Q.tiers[S.tier].par * wx.traffic * (0.5 + 0.5 * wx.thirst) * lerp(Q.own[0], Q.own[1], r())));   // drawn after the stunts, so their times never move
    S.mood = samMood(st, S, 0);
    return S;
  }
  /** His own trade: people who never looked at your stand. n = cups at full strength; each lost Showdown takes ease.cap off,
   *  and while he takes it easy (ease at its top) there is none. */
  function samOwn(st, n) {
    var Q = D.sam, ease = samOf(st).ease;
    return ease >= Q.easeMax ? 0 : n * (1 - Q.ease.cap * ease);
  }
  /** He sells n cups with no customer of yours in it, counted in S[key] ('ownSold' or 'stuntCups') before anyone hears of it. */
  function samOwnSale(st, td, key, n) {
    var S = td.sam;
    if (!(n > 0)) return;
    S.cups += n; S[key] += n;
    emit('sam:sale', { c: null, qty: n, price: samEff(S), own: true });
    samMoodCheck(st, td);
  }
  function endTrick(td, by) {
    var S = td.sam, id = S && S.trick ? S.trick.id : null;
    if (!id) return false;
    S.trick = null;
    emit('sam:trick', { id: id, on: false, by: by });
    return true;
  }
  /** His price answer, his stunts and his mood. */
  function samStep(st, td, dt) {
    var S = td.sam, Q = D.sam, target, row, from;
    if (!S) return;
    if (st.price !== S.yours) { S.yours = st.price; if (st.price <= samEff(S)) samShock(st, td); }    // you priced at or under him
    target = samPriceFor(st, S.tier, st.price);
    if (target === S.price) S.want = null;
    else if (!S.want) S.want = { price: target, at: Math.max(td.clock + Q.react, S.lastChange + Q.reactGap) };
    else S.want.price = target;                                        // you moved again before he answered: same moment, newest price
    if (S.want && td.clock >= S.want.at && !rt.closing) {
      from = S.price; S.price = S.want.price; S.lastChange = td.clock; S.want = null;
      emit('sam:price', { price: S.price, from: from });
    }
    if (S.shockT > 0) S.shockT = Math.max(0, S.shockT - dt);
    samOwnSale(st, td, 'ownSold', Math.floor(S.own * td.t + 1e-9) - S.ownSold);   // his own trade comes steadily through the day and stops when you close
    if (rt.closing) endTrick(td, 'close');
    else if (!hold) {
      if (S.trick) {
        S.trick.left = Math.max(0, S.trick.left - dt);
        // a stunt nobody answers pays off: ring the bell before it ends, or the crowd it drew buys from him
        if (S.trick.left <= 0 && endTrick(td, 'time')) samOwnSale(st, td, 'stuntCups', Math.round(samOwn(st, Q.tiers[S.tier].stunt)));
      }
      else if ((row = S.stunts[0]) && td.clock >= row.at) {
        if (td.clock > row.at + Q.stunts.late) S.stunts.shift();       // the street stayed busy: the stunt is off
        else if (stageFree(td) && !(td.bell.active > 0)) {             // nor while your bell is still ringing: it has the street's ear
          S.stunts.shift();
          S.trick = { id: row.id, left: Q.tricks[row.id].len };
          emit('sam:trick', { id: row.id, on: true, len: S.trick.left });
        }
      }
    }
    samMoodCheck(st, td);
  }
  /** What this walker can pay: the budget they weighed your price with, or (never thirsty for you, or sold out before they
   *  looked) a plain one rolled on Sam's own stream. */
  function samBudget(c) {
    var td = rt.today, k = D.kinds[c.kind] || D.kinds.parent, wx = D.weather[td.weatherNow.type] || D.weather.sunny;
    if (c._wtp > 0) return c._wtp;
    if (!c._samWtp) {
      c._samWtp = TUNE.wtp * rt.loc.wtp * k.wtp * (wx.thirst >= 1 ? 1 + 0.4 * (wx.thirst - 1) : 1 - 0.3 * (1 - wx.thirst)) * rt.ev.wtp * (0.62 + 0.45 * (rt.samRng() + rt.samRng()));
    }
    return c._samWtp;
  }
  /** Could this walker end up at Sam's at all? Never regulars, the critic, parade groups, the opening pair or anyone after closing;
   *  his line must have room and his price must fit their budget. Taking it easy (ease at its top), he only serves while behind you. */
  function samTakes(st, td, c) {
    var S = td.sam, Q = D.sam, Z = st.sam, held, i, o;
    if (!S || S.shut || rt.closing || c.sam || c.regularId || c.group || c._eager || c.kind === 'vip' || S.queue.length >= Q.queueMax) return false;
    if (samEff(S) > samBudget(c)) return false;
    if (Z.ease >= Q.easeMax) {
      held = S.cups + c.qty;
      for (i = 0; i < S.queue.length; i++) { o = rt.map.get(S.queue[i]); if (o) held += o.qty; }
      if (Z.week.sam + held > Z.week.you + td.sold) return false;
    }
    return true;
  }
  /** How much better Sam looks to this walker than you do (positive = Sam): price, taste for their sweet tooth, stars. */
  function samEdge(st, td, c) {
    var S = td.sam, Q = D.sam, T = Q.tiers[S.tier], k = D.kinds[c.kind] || D.kinds.parent, mine = taste(k.sweet, td.weatherNow.temp).score;
    return Q.w.price * clamp((st.price - samEff(S)) / st.price, -1, 1) + Q.w.taste * (T.taste - mine) + Q.w.rep * (T.rep - st.reputation) / 5;
  }
  function toSam(c, why) {
    var td = rt.today, S = td.sam, qi = td.queue.indexOf(c.id), d = Math.abs(c.x - W.SAM_SERVE_X), j = S.queue.length, o;
    if (qi >= 0) td.queue.splice(qi, 1);
    if (td.serving && td.serving.id === c.id) td.serving = null;
    c.state = 'rival'; c.stateT = 0; c.sam = true; c._hover = false;
    // a place in his line is theirs from this moment; whoever is still on the way from further off lets a nearer walker in ahead
    while (j > 0 && (o = rt.map.get(S.queue[j - 1])) && Math.abs(o.x - (W.SAM_SERVE_X + (j - 1) * W.SAM_GAP)) > 1 && Math.abs(o.x - W.SAM_SERVE_X) > d) j--;
    S.queue.splice(j, 0, c.id);
    emit('sam:queue', { c: c, why: why });
  }
  /** You turned them away (price, line, sold out): they may try Sam. Every number of the balk itself is already counted. */
  function samSpill(c) {
    var st = SS.state, td = rt.today, S = td.sam, Q = D.sam;
    if (!S || !samTakes(st, td, c)) return;
    if (rt.samRng() < (S.trick && S.trick.id === 'sign' ? Q.tricks.sign.spill : clamp(Q.spill.base + Q.swing * samEdge(st, td, c), Q.spill.min, Q.spill.max))) toSam(c, 'spill');
  }
  /** They could buy from you and the line has room: a few still pick Sam when he is clearly the better offer. -> true if they went */
  function samChoice(c) {
    var st = SS.state, td = rt.today, S = td.sam, Q = D.sam, M, cap, ch;
    if (!S || !samTakes(st, td, c)) return false;
    M = S.trick && S.trick.id === 'mascot' ? Q.tricks.mascot : null;
    cap = Q.tiers[S.tier].pull * (1 - Q.ease.pull * st.sam.ease) * (M ? M.pull : 1);
    ch = Math.min(Q.shareMax, clamp(Q.swing * samEdge(st, td, c) + (M ? M.add : 0), 0, cap));
    if (!(ch > 0) || rt.samRng() >= ch) return false;
    toSam(c, 'choice');
    return true;
  }
  /** Not thirsty for you: while his jingle plays, some wander over to him. */
  function samJingle(c) {
    var st = SS.state, td = rt.today, S = td.sam;
    if (S && S.trick && S.trick.id === 'jingle' && samTakes(st, td, c) && rt.samRng() < D.sam.tricks.jingle.cold) toSam(c, 'jingle');
  }
  /** One customer of his, walking to their place in his line (to the right of him, facing him once there). */
  function samWalk(td, c, dt, laneStep) {
    var S = td.sam, j = S ? S.queue.indexOf(c.id) : -1, tx, dx, adx, mv;
    if (j < 0) { sendAway(c); return; }
    tx = W.SAM_SERVE_X + j * W.SAM_GAP; dx = tx - c.x; adx = Math.abs(dx);
    if (adx > 1) {
      mv = Math.min(adx, Math.min(c._walk * 1.15, adx * 5 + 14) * dt);
      c.dir = dx > 0 ? 1 : -1; c.x += c.dir * mv; c.speed = mv / dt;
    } else { c.x = tx; c.speed = 0; c.dir = -1; }
    c.lane += clamp(W.SAM_QUEUE_LANE - c.lane, -laneStep, laneStep);
  }
  /** His counter: one customer at a time. When you close he closes, and his line walks off. */
  function samCounter(st, td, dt) {
    var S = td.sam, c;
    if (!S) return;
    if (rt.closing) {
      if (!S.shut) { S.shut = true; S.serving = null; while (S.queue.length) { c = rt.map.get(S.queue.pop()); if (c) sendAway(c); } }
      return;
    }
    if (!S.serving && S.queue.length) {
      c = rt.map.get(S.queue[0]);
      if (!c) S.queue.shift();
      else if (c.speed === 0 && c.x === W.SAM_SERVE_X) S.serving = { id: c.id, p: 0 };
    }
    if (!S.serving) return;
    c = rt.map.get(S.serving.id);
    if (!c) { S.serving = null; S.queue.shift(); return; }
    S.serving.p = Math.min(1, S.serving.p + dt / samPour(st, S));
    if (S.serving.p < 1) return;
    S.serving = null; S.queue.shift();
    S.cups += c.qty; S.served++;
    c.hasDrink = true; c.samDrink = true;
    emit('sam:sale', { c: c, qty: c.qty, price: samEff(S) });
    sendAway(c);
    samMoodCheck(st, td);                                              // the board just moved
  }
  /** Closing: today's cups join the week; on the last trading day the Showdown is settled. -> DayResult.sam (null without a rival) */
  function samNight(st, td) {
    var S = td.sam, Q = D.sam, Z = st.sam, wk, out, win, none, prize;
    if (!S) return null;
    wk = Z.week;
    wk.you += td.sold; wk.sam += S.cups; wk.days++;
    if (rt.locIdx >= D.locations.length - 1) wk.top++;
    out = { tier: S.tier, price: S.price, cups: S.cups, week: { n: wk.n, day: wk.days, you: wk.you, sam: wk.sam }, final: null };
    if (wk.days < Q.week) return out;
    none = !wk.you && !wk.sam;                                         // nobody sold a cup all week: no contest, nothing changes hands
    win = !none && wk.you >= wk.sam;                                   // a tie is yours
    prize = win ? (Q.tiers[rt.locIdx] || Q.tiers[0]).prize : 0;
    if (win) { Z.wins++; Z.ease = Math.max(0, Z.ease - 1); Z.trophy = 'you'; }                                   // he comes back one step at a time
    else if (!none) { Z.losses++; Z.ease = Math.min(Q.easeMax, Z.ease + 1); Z.trophy = 'sam'; }                  // a lost Showdown gives an easier rematch
    if (win && wk.top >= Q.week) Z.joined = true;                      // the whole week at the last spot: he gives in and joins you
    if (prize) st.cash = r2(st.cash + prize);
    out.final = { winner: none ? 'none' : win ? 'you' : 'sam', you: wk.you, sam: wk.sam, wins: Z.wins, losses: Z.losses, joined: Z.joined, prize: prize };
    Z.week = { n: wk.n + 1, days: 0, you: 0, sam: 0, top: 0 };
    return out;
  }
  function samInfo() {
    var st = SS.state, Q = D.sam, Z = st && st.sam ? st.sam : freshSam(), td = st && st.phase === 'day' ? st.today : null, S = td && td.sam ? td.sam : null;
    var game = !!st && st.phase !== 'title', present = td ? !!S : game && Z.met && !Z.joined;
    var tier = S ? S.tier : st ? Math.min(locIndex(st.location), Q.tiers.length - 1) : 0, list = S ? S.price : present ? samPriceFor(st, tier, st.price) : 0;
    var you = Z.week.you + (S ? td.sold : 0), his = Z.week.sam + (S ? S.cups : 0), resting = present && Z.ease >= Q.easeMax && his >= you;
    return {
      present: present, joined: Z.joined, met: Z.met, tier: tier, price: S ? samEff(S) : list, list: list, sale: S ? S.sale : present && !!st.event && st.event.id === 'rival',
      mood: S ? S.mood : samMood(st || {}, null, 0),
      doing: Z.joined ? 'helping' : !present ? 'away' : !S ? (st.phase === 'results' ? 'packing' : 'waiting') : S.shut ? 'packing' : S.trick ? 'stunt' : S.serving ? 'pouring' : resting ? 'resting' : 'waiting',
      resting: resting, trick: S && S.trick ? { id: S.trick.id, left: r2(S.trick.left) } : null, tricks: present ? samTricks(tier) : [],
      queue: S ? S.queue.length : 0, serving: S && S.serving ? { id: S.serving.id, p: S.serving.p } : null, cups: S ? S.cups : 0, served: S ? S.served : 0,
      week: { n: Z.week.n, day: Z.week.days, you: you, sam: his, left: Q.week - Z.week.days }, wins: Z.wins, losses: Z.losses, trophy: Z.trophy, ease: Z.ease,
      prize: present ? Q.tiers[tier].prize : 0, arrives: Z.met ? 0 : Math.max(Q.firstDay, (st ? st.day : 0) + 1)   // an old save past his first day: tomorrow
    };
  }

  /* Special rings: one item traded in at the bell gives `charges` rings; ringing one adds its effect to a normal ring. */
  function special(st, td, id) {
    var len = 0, i, c;
    bag(st, 'rings')[id]--;
    if (id === 'megaphone') {
      len = TUNE.bellActive;                          // the bell reaches the whole street, and everyone who said no thinks again
      for (i = 0; i < td.customers.length; i++) { c = td.customers[i]; if (c.state === 'walk' && !c._hover && (c._cold || !c._decided)) c._decided = c._retry = false; }
    } else if (id === 'friend') {
      rt.friendLeft = IR.friend.regs;
      rt.sched.forEach(function (e) { if (!e.cid) e.at = Math.min(e.at, td.t); });
    } else {
      len = IR[id].len;
      if (id === 'golden') {
        if (td.squeeze && !td.squeeze.judged && td.pitcher.brew != null) judgeSqueeze(st, td, td.squeeze, 'perfect');
        else rt.goldSqueeze = true;                   // the next batch, then
      }
    }
    if (len) rt.fx[id] = len;
    emit('ring:special', { id: id, len: len });
  }
  function ringInfo() {
    var st = SS.state, live = !!st && st.phase === 'day' && !!rt && rt.today === st.today, rings = st ? bag(st, 'rings') : zeroItems();
    return ITEM5.map(function (id) { return { id: id, name: D.items5[id].ring.name, rings: rings[id], active: live && rt.fx[id] ? rt.fx[id] : 0 }; });
  }

  function beginClose() {
    rt.closing = true; rt.closeT = 0;                 // no one new from here on; everyone already coming over is still served
    chaseSnatcher(rt.today, 'close');                 // closing time settles a Snatcher in the player's favour, whether or not a line holds the day open
  }
  /** closeMax reached: whoever is still waiting walks off with a friendly goodbye (not a lost sale) */
  function closeUp(td) {
    var n = 0, i, c;
    for (i = td.customers.length - 1; i >= 0; i--) {
      c = td.customers[i];
      if (c.state === 'queue' || c.state === 'order' || c.state === 'approach') { sendAway(c); n++; }
    }
    if (n) toast('We are closing for today. Thanks for coming!', 'info', 'stand');
  }

  function update(dt) {
    var st = SS.state;
    if (!st || st.phase !== 'day' || !st.today || !rt || rt.today !== st.today || rt.busy) return;
    dt = Number(dt);
    if (!(dt > 0)) return;
    // While a Snatcher is about the whole day runs at 1x, whatever the game speed: the visit, the time to react and everything that
    // can happen meanwhile (the golden bell, closing time, the pot filling) are then the same at 1x, 2x and 3x.
    if (st.today.snatch && st.today.snatch.cur) dt /= (st.settings && st.settings.speed) || 1;
    if (dt > 0.1) dt = 0.1;
    rt.busy = true;
    try { step(st, st.today, dt); } finally { if (rt) rt.busy = false; }
    if (rt && rt.wantClose) finalize();
  }

  function step(st, td, dt) {
    var rng = rt.rng, DAY = SS.DAY_LENGTH, i, c, list = td.customers;
    /* clock ----------------------------------------------------------- */
    if (!rt.closing) {
      td.clock = Math.min(DAY, td.clock + dt);
      td.t = clamp(td.clock / DAY, 0, 1);
      if (td.clock >= DAY) beginClose();
    } else rt.closeT += dt;

    /* weather, ice, bell, tips ---------------------------------------- */
    if (rt.surprise && !rt.closing) {
      if (!rt.surprise.done && td.t >= rt.surprise.at) triggerSurprise();
      else if (rt.surprise.done && rt.surprise.until && td.t >= rt.surprise.until) {
        rt.surprise.until = 0;
        td.weatherNow = { type: st.weather.type, temp: st.weather.temp };
        emit('weather:change', { type: td.weatherNow.type, temp: td.weatherNow.temp });
      }
    }
    paradeStep(st, td);
    for (var fx in rt.fx) if (rt.fx[fx] > 0 && !(rt.fx[fx] = Math.max(0, rt.fx[fx] - dt))) emit('ring:end', { id: fx });
    var bags = td.groceries;
    if (bags && !bags.done && !rt.closing) {
      if (rt.bagsWarned !== bags && td.clock >= bags.at - bags.eta) {
        rt.bagsWarned = bags;
        emit('groceries:incoming', { eta: Math.max(0, r2(bags.at - td.clock)) });
      }
      if (td.clock >= bags.at) deliverGroceries(st, td, bags);
    }
    snatchStep(st, td, dt);
    samStep(st, td, dt);
    var wxId = td.weatherNow.type, temp = td.weatherNow.temp;
    if (st.stock.ice > 0 && !boostOn('frost')) {
      var melt = clamp(TUNE.meltBase + (temp - 22) * 0.012, 0.06, 0.45) * (1 - clamp(upVal('cooler'), 0, 1));
      st.stock.ice = Math.max(0, st.stock.ice - rt.iceStart * melt * dt / DAY);
    }
    td.bell.cd = Math.max(0, td.bell.cd - dt);
    td.bell.active = Math.max(0, td.bell.active - dt);
    for (i = td.tips.length - 1; i >= 0; i--) { td.tips[i].ttl -= dt; if (td.tips[i].ttl <= 0) td.tips.splice(i, 1); }
    var rough = wxId === 'heatwave' || wxId === 'storm' ? 1 : wxId === 'rainy' ? 0.8 : 0;
    rt.patMul = (1 + upVal('speaker')) / (1 + TUNE.discomfort * rough * (1 - clamp(upVal('awning'), 0, 1)));

    /* arrivals -------------------------------------------------------- */
    if (!rt.closing) {
      var lam = spawnRate(st, td) * dt;
      while (lam > 0) {
        if (rng() < lam && list.length < TUNE.cap) { var d0 = rng() < 0.5 ? 1 : -1; spawn(pickKind(), d0 > 0 ? bounds.min : bounds.max, d0); }
        lam -= 1;
      }
      if (rt.ev.school && td.t > 0.3 && td.t < 0.42 && rng() < 1.7 * dt && list.length < TUNE.cap) {
        var d1 = rng() < 0.5 ? 1 : -1; spawn(rng() < 0.85 ? 'kid' : 'parent', d1 > 0 ? bounds.min : bounds.max, d1);
      }
      if (rt.vipAt >= 0 && td.t >= rt.vipAt) { rt.vipAt = -1; var d2 = rng() < 0.5 ? 1 : -1; spawn('vip', d2 > 0 ? bounds.min : bounds.max, d2); }
      for (i = 0; i < rt.sched.length; i++) if (!rt.sched[i].cid && td.t >= rt.sched[i].at && list.length < TUNE.cap + 8) arriveRegular(rt.sched[i]);
    }

    /* pitcher --------------------------------------------------------- */
    var P = td.pitcher;
    if (P.brew != null) {
      P.brew += dt / brewTime();
      if (P.brew >= 1) {
        var sq = td.squeeze, extra = sq && sq.grade === 'perfect' ? sq.bonus : 0;     // a perfect squeeze tops the pitcher up past its size
        if (sq && !sq.judged) rt.combo = 0;                                          // a batch left alone breaks the run of perfects
        P.brew = null; td.squeeze = null; P.cups += rt.batch + extra;
        emit('brew:done', { cups: P.cups });
      }
    } else if ((P.cups < 1 || groupWaits(st, td, P)) && !td.soldOut && (!rt.closing || td.queue.length || rt.approaching)) startBrew();   // after closing, only for who is left

    /* everyone on the sidewalk ---------------------------------------- */
    var belled = td.bell.active > 0, reach = rt.fx.megaphone > 0 ? Infinity : TUNE.notice * (1 + upVal('sign')) * (belled ? TUNE.bellReach : 1);
    var laneStep = dt * 0.75, endX = W.SERVE_X - td.queue.length * W.QUEUE_GAP, approaching = 0;
    for (i = list.length - 1; i >= 0; i--) {
      c = list[i];
      c.stateT += dt;
      if (c.bubble) { c.bubble.ttl -= dt; if (c.bubble.ttl <= 0) c.bubble = null; }
      if (c._rev) { c._rev.t -= dt; if (c._rev.t <= 0) deliverReview(c, false); }
      if (c.state === 'walk') {
        c.speed = c._walk;
        c.x += c.dir * c.speed * dt;
        if (rt.closing) c._hover = false;
        else if (c._hover) hover(c);
        else if (Math.abs(c.x - W.STAND_X) <= reach) {
          if (!c._decided) { if (belled || c.dir * (W.STAND_X - c.x) > 0) decide(c, belled); }
          else if (belled && c._cold && !c._retry) { c._retry = true; decide(c, true); }   // the bell gets a second look
        }
      } else if (c.state === 'approach') {
        endX = W.SERVE_X - td.queue.length * W.QUEUE_GAP;
        var dx = endX - c.x, adx = Math.abs(dx);
        if (adx > 1) {
          var mv = Math.min(adx, Math.min(c._walk * 1.15, adx * 5 + 14) * dt);
          c.dir = dx > 0 ? 1 : -1; c.x += c.dir * mv; c.speed = mv / dt;
        } else { c.x = endX; c.speed = 0; }
        if (adx < 48) c.lane += clamp(W.QUEUE_LANE - c.lane, -laneStep, laneStep);       // step into the line at its end
        if (adx <= 1 && Math.abs(c.lane - W.QUEUE_LANE) < 0.012) {
          c.lane = W.QUEUE_LANE; c.dir = 1; c.speed = 0; c.state = 'queue'; c.stateT = 0; c.patience = 1;
          td.queue.push(c.id);
          emit('customer:join', { c: c });
        }
      } else if (c.state === 'rival') {
        samWalk(td, c, dt, laneStep);
      } else if (c.state === 'leave') {
        c.speed = c._walk * lerp(0.2, 1, SS.smooth(c.stateT / 0.5));
        c.x += c.dir * c.speed * dt;
        c.lane += clamp(c._laneT - c.lane, -laneStep * 1.3, laneStep * 1.3);
      }
      if ((c.state === 'walk' || c.state === 'leave') && (c.dir > 0 ? c.x > bounds.max : c.x < bounds.min)) {
        if (c._rev) deliverReview(c, true);
        rt.map.delete(c.id);
        list.splice(i, 1);
      } else if (c.state === 'approach') approaching++;
    }
    rt.approaching = approaching;

    /* the line: close up smoothly, lose patience ---------------------- */
    var q = td.queue;
    for (i = 0; i < q.length; i++) {
      c = rt.map.get(q[i]);
      if (!c) { q.splice(i--, 1); continue; }
      var tx = W.SERVE_X - i * W.QUEUE_GAP, gap = tx - c.x, agap = Math.abs(gap);
      if (agap > 0.4) {
        var mq = Math.min(agap, Math.min(c._walk * 1.2, agap * 7 + 8) * dt);
        c.x += (gap > 0 ? 1 : -1) * mq; c.speed = mq / dt;
      } else { c.x = tx; c.speed = 0; }
      c.dir = 1; c.lane = W.QUEUE_LANE;
      if (i === 0 && c.state === 'queue') { c.state = 'order'; c.stateT = 0; }      // next up: the pour starts while they step forward
      if (td.serving && td.serving.id === c.id) continue;                    // being poured for: happy to wait
      c.patience -= dt / Math.max(0.5, c._pat * rt.patMul);
      c.mood = clamp(c.patience * 1.4 - 0.7, -1, 1);
      if (c.patience <= 0) {
        c.patience = 0;
        td.missed.quit++;
        c.mood = -0.8;
        setBubble(c, 'angry', 2.2);
        sendAway(c);
        nudgeRep(-TUNE.quitRep);
        if (c.kind === 'vip') rt.vipSeen = true;
        emit('customer:quit', { c: c });
        if (c.regularId) regularBad(c, 'quit');
        i--;
      } else if (c.patience < 0.33 && !c._warned) { c._warned = true; if (!c.bubble) setBubble(c, 'wait', 1.8); }
    }

    /* the counter ----------------------------------------------------- */
    if (!td.serving && q.length && P.brew == null && P.cups >= 1) {
      c = rt.map.get(q[0]);
      if (c && c.state === 'order') {
        var iceCan = iceCups(st);
        var limit = Math.min(Math.floor(P.cups + 1e-9), Math.floor(st.stock.cups + 1e-9), iceCan);
        if (limit < 1) setSoldOut(iceCan < 1 ? 'ice' : 'cups');
        else if (st.price > c._wtp * TUNE.gouge) balk(c, 'pricey');             // the price went up while they waited
        else if (c.group && limit < c.qty) { if (!fills(st, P, c)) balk(c, 'soldout'); }   // a group waits for a whole order, or goes
        else {
          c.qty = clamp(c.qty | 0, 1, limit);
          rt.pourDur = serveTime() * (1 + TUNE.multiPour * (c.qty - 1));
          td.serving = { id: c.id, p: 0 };
          emit('pour', { c: c, duration: rt.pourDur });
        }
      }
    }
    if (td.serving) {
      c = rt.map.get(td.serving.id);
      if (!c) td.serving = null;
      else {
        td.serving.p = Math.min(1, td.serving.p + dt / Math.max(0.05, rt.pourDur));
        if (td.serving.p >= 1) completeSale(c);
      }
    }
    samCounter(st, td, dt);

    /* closing time: the day ends once nobody is left to serve and the last reviews are in -- */
    if (rt.closing && !rt.wantClose) {
      var waiting = !!td.serving || q.length > 0 || rt.approaching > 0;
      if (!waiting) for (i = 0; i < list.length; i++) if (list[i]._rev) { waiting = true; break; }
      if (!waiting) rt.wantClose = true;
      else if (rt.closeT >= TUNE.closeMax) { closeUp(td); rt.wantClose = true; }
    }
  }
  function iceCups(st) { return st.recipe.ice > 0 ? Math.floor(st.stock.ice / st.recipe.ice + 1e-9) : Infinity; }
  /** Can the stand pour this group's whole order: the pitcher plus what is left to mix, with enough cups and ice? */
  function fills(st, P, c) {
    return Math.min(Math.floor(P.cups + 1e-9) + cupsFrom(st, st.stock).cups, Math.floor(st.stock.cups + 1e-9), iceCups(st)) >= c.qty;
  }
  /** The group at the counter wants more than the pitcher holds: mix a top-up for it. */
  function groupWaits(st, td, P) {
    var c = td.queue.length ? rt.map.get(td.queue[0]) : null;
    return !!c && c.group && c.state === 'order' && !td.serving && P.cups < c.qty && fills(st, P, c);
  }

  /* ------------------------------------------------------------------ *
   * Results
   * ------------------------------------------------------------------ */
  /** A Frost Pack covers the night after the day it was used. */
  function frostNight(st) {
    if (st.phase === 'day') return boostOn('frost');
    var lr = st.lastResult;
    return !!lr && lr.day === st.day && Array.isArray(lr.boosts) && lr.boosts.indexOf('frost') >= 0;
  }
  function spoilage(st) {
    return { lemons: Math.floor(st.stock.lemons * TUNE.lemonSpoil),
      ice: frostNight(st) ? 0 : Math.floor(st.stock.ice * (1 - clamp(upVal('cooler'), 0, 1)) + 1e-9) };
  }

  function milestoneValue(m, st) {
    switch (m.kind) {
      case 'cups': return st.lifetimeCups;
      case 'dayCups': return Math.max(st.stats.bestCups, st.today ? st.today.sold : 0);   // today's cups count while the day runs
      case 'dayProfit': return st.stats.bestProfit;
      case 'rep': return Math.round(st.reputation * 10) / 10;       // the stars as the player sees them
      case 'upgrades': var n = 0; D.upgrades.forEach(function (u) { n += upLevel(u.id); }); return n;
      case 'location': return st.unlockedLocations.indexOf(m.target) >= 0 ? 1 : 0;
      case 'flavors': return st.flavors.length;
      case 'lifetime': return st.lifetimeEarnings;
      case 'regulars': return st.regulars ? st.regulars.length : 0;
      case 'streak': return st.stats.bestStreak || 0;
      // Chapter 2 "Empire"
      case 'career': return careerOf(st).earnings;
      case 'franchises': return fr(st).level;
      case 'perfect': return careerOf(st).perfect;
      case 'cities': return st.truck ? st.truck.visited.filter(function (id) { return id !== 'home'; }).length : 0;
      case 'truckProfit': return st.truck ? st.truck.total.profit : 0;
      case 'looks': return st.custom && Array.isArray(st.custom.owned) ? st.custom.owned.length : 0;
      // starter goals, this run
      case 'bells': return st.stats.bells || 0;
      case 'tipsTaken': return st.stats.tipsTaken || 0;
      case 'perfectRun': return st.stats.perfect || 0;
      case 'paradeGroups': return st.stats.bestParade || 0;
      case 'itemKinds': var it = st.items || {}; return ITEM5.filter(function (id) { return it[id] > 0; }).length;
    }
    return 0;
  }
  function milestoneTarget(m) { return m.kind === 'location' ? 1 : m.target; }
  /** Pay every newly completed milestone (optionally only some kinds). -> the milestone rows */
  function payMilestones(kinds) {
    var st = SS.state, F = fr(st), done = [];
    D.milestones.forEach(function (m) {
      if (st.milestonesDone.indexOf(m.id) >= 0 || (kinds && kinds.indexOf(m.kind) < 0)) return;
      if (m.chapter === 2 && !F.ch2) return;                 // the Empire chapter opens with the first Lemonade mogul
      if (m.final && kinds && st.phase === 'day') return;   // the big win waits for the results screen: finalize() pays it
      if (milestoneValue(m, st) + 1e-9 < milestoneTarget(m)) return;
      st.milestonesDone.push(m.id);
      if (m.reward > 0) st.cash = r2(st.cash + m.reward);
      if (m.zest > 0) { F.zest += m.zest; F.zestTotal += m.zest; }
      if (m.final) {
        st.won = true;
        if (!F.ch2) F.ch2 = chapterNews = true;              // goals later in this list can complete in the same pass
      }
      done.push(m);
    });
    return done;
  }
  var chapterNews = false;                                   // Chapter 2 just opened: announced with the win
  function announceMilestones(done) {
    var st = SS.state, F = fr(st);
    done.forEach(function (m) {
      emit('milestone', { id: m.id, title: m.title, reward: m.reward, zest: m.zest || 0 });
      if (m.reward > 0) emit('cash', { amount: st.cash, delta: m.reward, reason: 'milestone' });
      if (m.final) {
        emit('win', { franchise: F.level });
        emit('franchise:ready', { zest: zestFor(st) });
        if (chapterNews) { chapterNews = false; emit('chapter', { n: 2 }); }
      }
      if (m.legend) emit('legend', {});
    });
  }
  /** Goals that complete away from the results screen pay and celebrate on the spot, and are still listed on the next results. */
  function liveMilestones(kinds) {
    var done = payMilestones(kinds);
    done.forEach(function (m) { pendingMilestones.push(m.id); });
    announceMilestones(done);
  }
  function shopMilestones() { liveMilestones(['upgrades', 'flavors', 'location', 'looks', 'itemKinds']); }

  function topFeedback(td, considered) {
    var n = rt.satN, kn = rt.kinds, served = rt.served, m = td.missed;
    if (considered < 6) return 'quiet';
    var tasteTop = 'sour';
    ['sweet', 'watery', 'warm'].forEach(function (k) { if ((kn[k] || 0) > (kn[tasteTop] || 0)) tasteTop = k; });
    if (n > 0 && (kn[tasteTop] || 0) >= 0.3 * n) return tasteTop;
    var slow = m.wait + m.quit + (kn.slow || 0), priceyShare = m.pricey / Math.max(1, served + m.pricey);
    var pricey = priceyShare > 0.5 || (n > 0 && (kn.pricey || 0) >= 0.35 * n);
    if (slow >= 0.3 * considered && (!pricey || m.wait + m.quit >= m.pricey)) return 'slow';
    if (pricey) return 'pricey';
    if (priceyShare < 0.15 && n > 0 && (kn.cheap || 0) >= 0.2 * n) return 'cheap';
    return 'great';
  }

  var TWEAKS = [['lemons', 1, 'add a lemon to the recipe'], ['lemons', -1, 'use one less lemon in the recipe'],
    ['sugar', 1, 'add a scoop of sugar to the recipe'], ['sugar', -1, 'take a scoop of sugar out of the recipe']];
  /** The one-step recipe change that today's crowd would have liked best, as words (or '' if none helps). */
  function bestTweak(st, sweet, temp) {
    var base = taste(sweet, temp).pen, best = '', gain = 0.012, i, key, old, v, g;
    for (i = 0; i < TWEAKS.length; i++) {
      key = TWEAKS[i][0]; old = st.recipe[key]; v = old + TWEAKS[i][1];
      if (v < D.recipe[key].min || v > D.recipe[key].max) continue;
      st.recipe[key] = v; g = base - taste(sweet, temp).pen; st.recipe[key] = old;
      if (g > gain) { gain = g; best = TWEAKS[i][2]; }
    }
    return best;
  }

  function adviceFor(top, st, td, res) {
    var m = td.missed, price = st.price, loc = locDef(st.location), wxId = st.weather.type, temp = st.weather.temp, itemName;
    var sweet = rt.satN ? rt.sweetSum / rt.satN : 0, cubes = Math.round(idealIce(temp)), tweak = bestTweak(st, sweet, temp);
    // taste first: a bad recipe costs stars, which costs more than one short day
    if (top === 'sour') return 'Too tart for most people: ' + (tweak || 'use one less lemon in the recipe') + '.';
    if (top === 'sweet') return 'Too sugary for most people: ' + (tweak || 'take a scoop of sugar out of the recipe') + '.';
    if (top === 'watery') {
      if (!taste(sweet, temp).iceHeavy) return 'It tastes thin: ' + (tweak || 'add a lemon to the recipe') + '.';
      cubes = clamp(cubes, 0, Math.max(0, st.recipe.ice - 1));
      return 'All that ice watered it down: at ' + SS.fmtTemp(temp) + ', ' + cubes + (cubes === 1 ? ' cube' : ' cubes') + ' in each cup is plenty.';
    }
    if (top === 'warm') {
      cubes = clamp(cubes, Math.min(D.recipe.ice.max, st.recipe.ice + 1), D.recipe.ice.max);
      return 'People wanted it colder: at ' + SS.fmtTemp(temp) + ', put ' + cubes + ' cubes in each cup and buy enough ice to last all day.';
    }
    if (td.soldOut && rt.soldOutAt != null && rt.soldOutAt < 0.9) {
      itemName = D.items[td.soldOut].name.toLowerCase();
      return 'You ran out of ' + itemName + ' at ' + SS.clockText(rt.soldOutAt) + ', so buy more ' + itemName + ' tomorrow.';
    }
    switch (top) {
      case 'pricey':
        return (m.pricey > 0 ? SS.fmtInt(m.pricey) + ' people walked away at ' + money(price) : 'People winced at ' + money(price)) +
          ': try about ' + money(Math.max(D.price.min, r05(price * 0.88))) + ' tomorrow.';
      case 'cheap': return 'People called ' + money(price) + ' a bargain: they would happily pay about ' + money(r05(price * 1.15)) + '.';
      case 'slow':
        return SS.fmtInt(m.wait + m.quit) + ' people gave up on the line: a bigger pitcher, a faster juicer or a helper keeps it moving, and a higher price thins it out.';
      case 'quiet':
        if (wxId === 'rainy' || wxId === 'storm') return 'Hardly anyone was out in that weather: buy less on wet days and save your cash.';
        if (res.cups < 1 && m.pricey > 0) return 'Nobody would pay ' + money(price) + ': drop the price and people will stop.';
        return loc.name + ' was quiet today: ring the bell, put up a sign, or try a busier spot.';
    }
    // up to about half walking away on price still earns the most, so the red $$ get explained, not "fixed"
    var walked = m.pricey > 0 && m.pricey >= 0.2 * (rt.served + m.pricey), prev = st.lastResult;
    var fair = SS.fmtInt(m.pricey) + (m.pricey === 1 ? ' person' : ' people') + ' walked away at ' + money(price) + ', but most still paid, so your price is about right.';
    var ignored = tweak && prev && prev.recipe && prev.advice.indexOf(tweak) >= 0 && prev.recipe.lemons === st.recipe.lemons && prev.recipe.sugar === st.recipe.sugar;
    if (tweak && !ignored) return walked ? fair + ' To make it perfect, ' + tweak + '.' : 'Customers loved it: to make it perfect, ' + tweak + '.';
    if (walked) return 'Customers loved it. ' + fair;
    return 'Customers loved it: ' + (ignored ? '' : 'keep the recipe, and ') + 'see if they will pay a little more than ' + money(price) + '.';
  }

  function pickReviews(top) {
    var out = [], byKind = {}, kinds = [], i, k, r, guard = 0, rng = rt.rng, shown = {};
    if (rt.vipReview) { out.push(rt.vipReview); shown[rt.vipReview.text] = true; }
    rt.reviews.forEach(function (r) { if (r !== rt.vipReview) { if (!byKind[r.kind]) { byKind[r.kind] = []; kinds.push(r.kind); } byKind[r.kind].push(r); } });
    kinds.sort(function (a, b) { return (a === top ? -1 : 0) - (b === top ? -1 : 0) || byKind[b].length - byKind[a].length; });
    while (out.length < 6 && kinds.length && guard++ < 200) {             // round-robin, most common first
      for (i = 0; i < kinds.length && out.length < 6; i++) {
        k = byKind[kinds[i]];
        r = k.splice(Math.floor(rng() * k.length) % k.length, 1)[0];
        if (!shown[r.text]) { shown[r.text] = true; out.push(r); }          // a busy day repeats lines: the card shows each one once
        if (!k.length) kinds.splice(i--, 1);
      }
    }
    if (!out.length && top === 'quiet') out.push({ text: line('quiet'), mood: 0, kind: 'quiet', who: 'elder' });
    return out;
  }

  function finalize() {
    var st = SS.state, td = st && st.today, i, c;
    if (!st || !td || !rt || rt.today !== td) return;
    rt.wantClose = false;
    // settle whatever is still in flight
    if (td.serving) { c = rt.map.get(td.serving.id); td.serving = null; if (c && c.state !== 'leave') sendAway(c); }
    for (i = 0; i < td.customers.length; i++) if (td.customers[i]._rev) deliverReview(td.customers[i], true);
    if (rt.ev.critic && !rt.vipServed && rt.vipSeen) {
      nudgeRep(-0.1);
      toast('The food critic left without a drink.', 'bad', 'newspaper');
    }
    while (td.tips.length) collect(td.tips.pop(), true, true);
    chaseSnatcher(td, 'close');                                // the day never waits for a Snatcher: loot in flight comes back
    endTrick(td, 'close');
    var tips = bankTips(st, td), stolen = r2(td.tipsStolen);   // before truckEnd, which buys the truck's supplies from cash
    hold = false;
    flushRep();
    var P = td.parade;
    if (P && P.state === 'on') endParade(st, P);               // closed in the middle of it
    var parade = P && P.state === 'done' ? { groups: P.sizes.length, served: P.served, bonus: r2(P.bonus), item: P.item } : null;
    for (var fx in rt.fx) if (rt.fx[fx] > 0) { rt.fx[fx] = 0; emit('ring:end', { id: fx }); }

    var m = td.missed, considered = rt.served + m.pricey + m.wait + m.soldout + m.quit;
    var revenue = r2(td.revenue), cost = r2(rt.cost + rt.flavorCost);      // tips = what was banked; stolen tips are simply missing from the profit
    var loyalty = r2(td.loyalty), boostCost = r2(st.boostCost || 0);
    var standProfit = r2(revenue + tips + loyalty + (parade ? parade.bonus : 0) - cost - rt.rent - boostCost);
    var truckRes = truckEnd(st);
    var profit = r2(standProfit + (truckRes ? truckRes.profit : 0));
    var bags = td.groceries && td.groceries.done ? cleanBags(td.groceries.items) : null;
    // regulars still on their way in or in line at closing came by (streak kept);
    // those who stayed away are listed when they had a streak worth noticing
    st.regulars.forEach(function (g) {
      var listed = false, e = schedFor(g.id);
      rt.regRows.forEach(function (r) { if (r.id === g.id) listed = true; });
      if (listed) return;
      if (e && !e.done && e.cid > 0) { e.done = true; g.visits++; g.lastDay = st.day; regRow(g, 'closed', '', null); }
      else if (g.streak >= 3) regRow(g, 'away', '', null);
    });
    var top = topFeedback(td, considered);
    var res = {
      day: st.day, location: st.location, weather: { type: st.weather.type, temp: st.weather.temp }, event: st.event,
      cups: td.sold, revenue: revenue, tips: tips, tipsStolen: stolen, ingredientCost: cost, rent: rt.rent, profit: profit,
      people: { passed: rt.passed, served: rt.served, pricey: m.pricey, wait: m.wait, soldout: m.soldout, quit: m.quit },
      satisfaction: rt.satN ? clamp(rt.satSum / rt.satN, 0, 1) : clamp(st.reputation / 5, 0, 1),
      repBefore: rt.repBefore, repAfter: st.reputation,
      reviews: pickReviews(top), topFeedback: top, advice: '',
      hourly: td.hourly.slice(), spoiled: spoilage(st), milestones: [],
      bestDay: st.stats.days > 0 && standProfit > 0 && standProfit > st.stats.bestProfit, cashAfter: 0, open: r2(td.t), recipe: { lemons: st.recipe.lemons, sugar: st.recipe.sugar, ice: st.recipe.ice },
      standProfit: standProfit, truck: truckRes, groceries: bags,
      loyalty: loyalty, boostCost: boostCost, parade: parade, boosts: st.boosts.slice(), regulars: rt.regRows, sam: null
    };
    res.advice = adviceFor(top, st, td, res);
    st.boosts = [];
    st.boostCost = 0;

    st.stats.days++;
    st.stats.bestProfit = Math.max(st.stats.bestProfit, standProfit);       // "one day" goals stay about the stand
    st.stats.bestCups = Math.max(st.stats.bestCups, td.sold);
    st.stats.tips = r2(st.stats.tips + tips);
    st.stats.served += rt.served;
    if (st.dog) st.dog.days++;                                 // business days at your side
    var samDay = res.sam = samNight(st, td), fin7 = samDay && samDay.final;   // the week's cups, and on its last day the Showdown (its prize is no part of the day's profit)
    var done = payMilestones(null);
    res.milestones = pendingMilestones.concat(done.map(function (x) { return x.id; }));
    pendingMilestones = [];
    res.cashAfter = st.cash;
    st.history.push({ day: st.day, profit: profit, revenue: revenue, cups: td.sold, weather: st.weather.type, location: st.location, want: r2(dayWant(res)) });
    if (st.history.length > 30) st.history.splice(0, st.history.length - 30);
    st.lastResult = res;
    st.today = null;
    rt = null;
    st.phase = 'results';
    emit('day:end', { result: res });
    emit('phase', { from: 'day', to: 'results' });
    if (truckRes) {
      if (truckRes.status === 'arrived') emit('truck:arrive', { city: truckRes.city });
      emit('truck:day', { result: truckRes });
    }
    announceMilestones(done);        // after the phase change, so banners land on the results screen
    if (samDay) emit('showdown:day', { n: samDay.week.n, day: samDay.week.day, you: samDay.week.you, sam: samDay.week.sam });
    if (fin7) {
      emit('showdown:end', { n: samDay.week.n, winner: fin7.winner, you: fin7.you, sam: fin7.sam, wins: fin7.wins, losses: fin7.losses, prize: fin7.prize });
      if (fin7.prize) emit('cash', { amount: st.cash, delta: fin7.prize, reason: 'showdown' });
      if (fin7.joined) emit('sam:join', {});
    }
    persist(true);
  }

  function closeEarly() {
    var st = SS.state;
    if (!st || st.phase !== 'day' || !st.today || !rt || rt.today !== st.today) return false;
    if (rt.busy) { rt.wantClose = true; return true; }      // called from inside a bus handler: finish the step first
    finalize();
    return true;
  }

  /** ringId: optional special ring to use with it (refused when not charged, so a ring is never wasted) */
  function ringBell(ringId) {
    var st = SS.state, td = st && st.today, P = td && td.parade;
    if (!st || st.phase !== 'day' || !td || !rt || rt.today !== td || rt.closing || td.bell.cd > 0) return false;
    if (ringId && !(isItem(ringId) && bag(st, 'rings')[ringId] > 0)) return false;
    td.bell.cd = td.bell.max = TUNE.bellCd;
    td.bell.active = TUNE.bellActive;
    st.stats.bells = (st.stats.bells || 0) + 1;
    emit('bell', {});
    if (ringId) special(st, td, ringId);
    var startled = endTrick(td, 'bell');               // your bell cuts Sam's stunt short
    if (P && P.state === 'ready') {
      P.state = 'on'; P.start = td.clock; startled = true;
      emit('parade:start', { len: D.parade.len, groups: P.sizes.length });
    }
    if (startled) samShock(st, td);
    liveMilestones(['bells']);
    return true;
  }
  function tapStand() {
    var st = SS.state, td = st && st.today;
    if (!st || st.phase !== 'day' || !td || !rt || rt.today !== td) return false;
    if (td.pitcher.brew == null && !td.serving) return false;
    if (rt.tapT >= 0 && td.clock - rt.tapT < TUNE.tapGap) return false;
    rt.tapT = td.clock;
    var judging = td.pitcher.brew != null && td.squeeze && !td.squeeze.judged;
    if (judging) judgeSqueeze(st, td, td.squeeze);
    if (td.pitcher.brew != null) td.pitcher.brew = Math.min(1, td.pitcher.brew + TUNE.tapBoost);
    else if (td.serving) td.serving.p = Math.min(1, td.serving.p + TUNE.tapPour);   // nothing to mix: help pour instead, so a tap always does something
    emit('brew:tap', {});
    return true;
  }
  function collectTip(id) {
    var st = SS.state, td = st && st.today, i;
    if (!st || st.phase !== 'day' || !td || !rt || rt.today !== td) return false;
    for (i = 0; i < td.tips.length; i++) {
      if (td.tips[i].id === id) { collect(td.tips.splice(i, 1)[0], false); return true; }
    }
    return false;
  }

  function nextDay() {
    var st = SS.state;
    if (!st || st.phase !== 'results') return false;
    var sp = spoilage(st);
    st.stock.lemons = Math.max(0, st.stock.lemons - sp.lemons);
    st.stock.ice = Math.max(0, st.stock.ice - sp.ice);
    if (st.lastResult) st.lastResult.spoiled = sp;
    st.day++;
    startPrep();
    return true;
  }

  /* ------------------------------------------------------------------ *
   * Shop
   * ------------------------------------------------------------------ */
  function upgradeInfo(id) {
    var st = SS.state, d = upDef(id);
    if (!st || !d) return { level: 0, max: 0, next: null, canAfford: false };
    var l = upLevel(id), nx = l < d.levels.length ? d.levels[l] : null;
    return { level: l, max: d.levels.length, next: nx ? { cost: nx.cost, label: nx.label, value: nx.value } : null, canAfford: !!nx && st.cash + 1e-9 >= nx.cost };
  }
  function buyUpgrade(id) {
    var st = SS.state, d = upDef(id);
    if (!st || !d) return { ok: false, reason: 'That upgrade does not exist.' };
    if (!shopOpen(st)) return { ok: false, reason: SHOP_CLOSED };
    var l = upLevel(id), nx = d.levels[l];
    if (!nx) return { ok: false, reason: 'Your ' + d.name.toLowerCase() + ' is already the best there is.' };
    if (st.cash + 1e-9 < nx.cost) return { ok: false, reason: 'You need ' + money(nx.cost - st.cash) + ' more for that.' };
    st.cash = r2(st.cash - nx.cost);
    st.upgrades[id] = l + 1;
    if (id === 'cooler' && st.phase === 'results' && st.lastResult) st.lastResult.spoiled = spoilage(st);   // it saves tonight's ice too
    emit('upgrade:buy', { id: id, level: l + 1 });
    emit('cash', { amount: st.cash, delta: -nx.cost, reason: 'upgrade' });
    shopMilestones();
    afterPrepSpend(st);
    persist(true);
    return { ok: true, reason: '' };
  }

  function locationInfo(id) {
    var st = SS.state, d = D.byId(D.locations, id);
    if (!st || !d) return { unlocked: false, current: false, canUnlock: false, reason: 'That place does not exist.' };
    var unlocked = st.unlockedLocations.indexOf(id) >= 0, reason = '';
    if (!unlocked) {
      if (st.reputation + 1e-9 < d.repReq) reason = d.name + ' needs ' + stars(d.repReq) + ' stars. You have ' + stars(Math.floor(st.reputation * 10) / 10) + '.';
      else if (st.cash + 1e-9 < d.unlockCost) reason = 'You need ' + money(d.unlockCost - st.cash) + ' more to set up at ' + d.name + '.';
    }
    return { unlocked: unlocked, current: st.location === id, canUnlock: !unlocked && !reason, reason: reason };
  }
  function unlockLocation(id) {
    var st = SS.state, d = D.byId(D.locations, id);
    if (!st || !d) return { ok: false, reason: 'That place does not exist.' };
    if (!shopOpen(st)) return { ok: false, reason: SHOP_CLOSED };
    var info = locationInfo(id);
    if (info.unlocked) return { ok: false, reason: 'You can already set up at ' + d.name + '.' };
    if (!info.canUnlock) return { ok: false, reason: info.reason };
    st.cash = r2(st.cash - d.unlockCost);
    st.unlockedLocations.push(id);
    emit('location:unlock', { id: id });
    if (d.unlockCost > 0) emit('cash', { amount: st.cash, delta: -d.unlockCost, reason: 'location' });
    shopMilestones();
    afterPrepSpend(st);
    persist(true);
    return { ok: true, reason: '' };
  }
  function setLocation(id) {
    var st = SS.state, d = D.byId(D.locations, id);
    if (!st || !d) return { ok: false, reason: 'That place does not exist.' };
    if (!shopOpen(st)) return { ok: false, reason: 'You can move the stand before you open, not while it is open.' };
    if (st.unlockedLocations.indexOf(id) < 0) return { ok: false, reason: 'Unlock ' + d.name + ' first.' };
    // boosts are priced by spot: moving to a pricier one would be a bargain, moving to a cheaper one (Maple Street) is always fine
    var paid = (st.dealer && st.dealer.paidAt) || st.location;     // the priciest spot the boosts were bought at today
    if (st.location !== id && st.phase === 'prep' && st.boosts && st.boosts.length && dexScale(id) > dexScale(paid)) {
      return { ok: false, reason: 'Dex priced your boosts for ' + locDef(paid).name + ', so you can only move somewhere they cost the same or less.' };
    }
    if (st.location !== id) {
      st.location = id;
      emit('location:set', { id: id });
      afterPrepSpend(st, true);
      persist(false);
    }
    return { ok: true, reason: '' };
  }

  function flavorInfo(id) {
    var st = SS.state, f = D.byId(D.flavors, id);
    if (!st || !f) return { owned: false, current: false, canBuy: false, reason: 'That flavor does not exist.' };
    var owned = st.flavors.indexOf(id) >= 0, reason = '';
    if (!owned) {
      if (f.limited) reason = 'Only Dex the Dealer sells this, and only on some days.';
      else if (st.reputation + 1e-9 < f.repReq) reason = f.name + ' needs ' + stars(f.repReq) + ' stars. You have ' + stars(Math.floor(st.reputation * 10) / 10) + '.';
      else if (st.cash + 1e-9 < f.cost) reason = 'You need ' + money(f.cost - st.cash) + ' more for ' + f.name + '.';
    }
    return { owned: owned, current: st.flavor === id, canBuy: !owned && !reason, reason: reason };
  }
  function buyFlavor(id) {
    var st = SS.state, f = D.byId(D.flavors, id);
    if (!st || !f) return { ok: false, reason: 'That flavor does not exist.' };
    if (!shopOpen(st)) return { ok: false, reason: SHOP_CLOSED };
    var info = flavorInfo(id);
    if (info.owned) return { ok: false, reason: 'You already have ' + f.name + '.' };
    if (!info.canBuy) return { ok: false, reason: info.reason };
    st.cash = r2(st.cash - f.cost);
    st.flavors.push(id);
    st.flavor = id;                                   // you bought it to pour it
    emit('flavor:buy', { id: id });
    if (f.cost > 0) emit('cash', { amount: st.cash, delta: -f.cost, reason: 'flavor' });
    emit('flavor:set', { id: id });
    shopMilestones();
    afterPrepSpend(st);
    persist(true);
    return { ok: true, reason: '' };
  }

  /* ------------------------------------------------------------------ *
   * Regulars and Dex the Dealer
   * ------------------------------------------------------------------ */
  function regularsInfo() {
    var st = SS.state;
    if (!st || !Array.isArray(st.regulars)) return [];
    return st.regulars.map(function (g) {
      return { id: g.id, name: g.name, kind: g.kind, seed: g.seed, streak: g.streak, best: g.best, visits: g.visits,
        mult: SS.loyaltyMult(g.streak), since: g.since, lastDay: g.lastDay };
    }).sort(function (a, b) { return b.streak - a.streak || b.best - a.best || a.since - b.since; });
  }

  /** Dex's calendar, pure (seed, day): 0 he stays away, 1 he visits, 2 he visits with a limited flavor.
   *  Day 1 never, day 2 always (the first meeting), then dexChance / dexGap; a limited flavor on his visits from day 3 by
   *  limitedChance / limitedGap. Chained from up to 400 days back, like the weather, so the gap rules hold. */
  var dexMemo = { seed: NaN, at: {} };
  function dexCalendar(seed, day) {
    if (!(day >= 2)) return 0;
    if (dexMemo.seed !== seed) dexMemo = { seed: seed, at: {} };
    if (dexMemo.at[day] !== undefined) return dexMemo.at[day];
    var from = Math.max(2, day - 400), last = from, dry = 0, out = 0, d;
    for (d = from; d <= day; d++) {
      out = 0;
      if (d !== 2 && d - last <= TUNE.dexGap && dayRng(seed, d, 53)() >= TUNE.dexChance) continue;
      last = d; out = 1;
      if (d < 3) continue;
      if (dry >= TUNE.limitedGap || dayRng(seed, d, 37)() < TUNE.limitedChance) { dry = 0; out = 2; } else dry++;
    }
    return (dexMemo.at[day] = out);
  }
  /** '' or why a boost would do nothing for this player right now */
  function boostUseless(id, st) {
    if ((id === 'shield' || id === 'hype') && !(st.regulars && st.regulars.length)) return 'You do not have any regulars yet, so this would do nothing.';
    if (id === 'frost' && upVal('cooler') >= 1) return 'Your mini freezer already keeps every cube frozen.';
    if (id === 'hype' && st.phase === 'day' && rt && rt.today && rt.today.t > TUNE.regLast - 0.05) return 'Too late in the day. Your regulars could not get here before closing.';
    if (id === 'hype' && st.phase === 'day' && rt && rt.sched && st.regulars.every(function (g) { return !!schedFor(g.id); })) return 'All your regulars are already coming by today.';
    return '';
  }
  /** Dex restocks on the mornings he visits; a reload never changes whether he came or what he brought. */
  function rollDealer(st) {
    if (st.day >= 2 && st.dealer && st.dealer.day === st.day) return;
    var cal = dexCalendar(st.seed, st.day);
    st.dealer = null;
    if (!cal) return;
    var r = dayRng(st.seed, st.day, 31), pool = [], offers = [], i;
    D.boosts.forEach(function (b) { if (!boostUseless(b.id, st)) pool.push(b.id); });
    for (i = 0; i < 3 && pool.length; i++) offers.push({ id: pool.splice(Math.floor(r() * pool.length) % pool.length, 1)[0], kind: 'boost', sold: false });
    if (cal === 2) {
      var lim = D.flavors.filter(function (f) { return f.limited && st.flavors.indexOf(f.id) < 0; }).sort(function (a, b) { return a.cost - b.cost; });
      var u = r(), k = Math.min(lim.length - 1, u < 0.6 ? 0 : u < 0.88 ? 1 : 2);      // usually the cheapest you do not have yet
      if (lim.length) offers.push({ id: lim[k].id, kind: 'limited', sold: false });
    }
    var item = st.day >= IR.dexFrom ? rollDexItem(st, offers) : null;
    if (item) offers.push({ id: item, kind: 'item', sold: false });
    st.dealer = { day: st.day, offers: offers };
  }
  /** Some visits carry one limited item: a rarity by dexWeights, then one of its items you can still carry.
   *  Never an id already offered today ('golden' is a boost too, 'rainbow' a flavor), so buyDeal(id) stays unambiguous. */
  function rollDexItem(st, offers) {
    var r = dayRng(st.seed, st.day, 47), have = bag(st, 'items'), by = {}, w = 0, u, k;
    if (r() >= IR.dexChance) return null;
    ITEM5.forEach(function (id) {
      var ra = D.items5[id].rarity;
      if (have[id] < IR.maxEach && !offers.some(function (o) { return o.id === id; })) (by[ra] = by[ra] || []).push(id);
    });
    for (k in by) w += IR.dexWeights[k] || 0;
    u = r() * w;
    for (k in by) { u -= IR.dexWeights[k] || 0; if (u < 0) return by[k][Math.floor(r() * by[k].length) % by[k].length]; }
    return null;
  }
  function dealerHere(st) {
    return !!st && (st.phase === 'prep' || st.phase === 'day') && st.day >= 2 && !!st.dealer && st.dealer.day === st.day && Array.isArray(st.dealer.offers);
  }
  function dexScale(locId) { return TUNE.dealerScale[locIndex(locId)] || 1; }
  function dealCost(st, o) {
    if (o.kind === 'limited') return flavorDef(o.id).cost;
    if (o.kind === 'item') return D.items5[o.id].dexCost;
    var s = dexScale(st.location);
    return Math.max(0.5, Math.round(boostDef(o.id).cost * s * 2) / 2);
  }
  function dealReason(st, o) {
    if (!dealerHere(st)) return 'Dex is not around right now.';
    if (st.phase === 'day' && (!rt || rt.closing)) return 'The stand is closing, and Dex is packing up.';
    if (o.sold) return 'Sold out. Dex brings fresh stock on his next visit.';
    if (o.kind === 'boost') {
      if (boostOn(o.id)) return 'Already working for you today.';
      var why = boostUseless(o.id, st);
      if (why) return why;
    } else if (o.kind === 'item') {
      if (bag(st, 'items')[o.id] >= IR.maxEach) return 'You already hold ' + itemsText(o.id, IR.maxEach) + ', the most you can carry.';
    } else if (st.flavors.indexOf(o.id) >= 0) return 'You already have ' + flavorDef(o.id).name + '.';
    return dexCash(st, dealCost(st, o));
  }
  /** '' or why Dex will not take this much right now: not enough cash, or (in the morning) it would eat the money for supplies and rent */
  function dexCash(st, cost) {
    var need = st.phase === 'prep' ? loanNeed(st) : 0, keep = st.phase === 'day' ? 0 : need + rent();   // during the day both are paid already; at night (the dog) tomorrow's rent is kept
    var what = need > 0 && rent() > 0 ? 'supplies and rent' : need > 0 ? 'supplies' : 'rent';
    if (st.cash + 1e-9 < cost) return 'You need ' + money(cost - st.cash) + ' more for that.';
    return st.cash - cost + 1e-9 < keep ? 'Keep ' + money(keep) + ' for ' + what + ' first. You would have ' + money(st.cash - cost) + ' left.' : '';
  }
  function dexAway(st) { return st.phase === 'results' ? 'Dex has packed up for the night.' : st.phase === 'prep' || st.phase === 'day' ? 'Dex is not in town today.' : 'Dex is not around right now.'; }
  function dexLine(st) {
    var left = 0, lim = null, item = null, pool;
    st.dealer.offers.forEach(function (o) { if (!o.sold) { left++; if (o.kind === 'limited') lim = flavorDef(o.id).name; if (o.kind === 'item') item = D.items5[o.id].name; } });
    pool = !left && st.dealer.offers.length ? DEX.sold : lim ? DEX.limited : item ? DEX.item : DEX.any;
    lim = lim || item;
    return pool[Math.floor(dayRng(st.seed, st.day, 41)() * pool.length) % pool.length].replace('{name}', lim || '');
  }
  function dealerInfo() {
    var st = SS.state, active = st && Array.isArray(st.boosts) ? st.boosts.slice() : [];
    if (!dealerHere(st)) return { present: false, line: '', offers: [], active: active, training: trainingInfo(st) };
    return {
      present: true, line: dexLine(st), active: active, training: trainingInfo(st),
      offers: st.dealer.offers.map(function (o) {
        var lim = o.kind === 'limited', d = lim ? flavorDef(o.id) : o.kind === 'item' ? D.items5[o.id] : boostDef(o.id), why = dealReason(st, o);
        var out = { id: o.id, kind: o.kind, name: d.name, icon: lim ? 'drink' : d.icon, color: d.color, cost: dealCost(st, o), sold: o.sold, canBuy: !why, reason: why,
          desc: lim ? d.blurb + ' People pay about ' + Math.round(d.wtp * 100) + '% more for it, and it is yours to keep.' : d.desc };
        if (o.kind === 'item') {
          out.rarity = d.rarity; out.color = IR.rarity[d.rarity].color;
          out.desc = d.desc + ' Keep it, or trade it at the bell for ' + ringsText(o.id, d.charges) + '.';
        }
        return out;
      })
    };
  }
  /** opts.confirmed must be true: anything else only checks (a deal is never bought without the player's confirm step) */
  function buyDeal(id, opts) {
    var st = SS.state, o = null;
    if (!st) return { ok: false, reason: 'Start a game first.' };
    if (!dealerHere(st)) return { ok: false, reason: dexAway(st) };
    st.dealer.offers.forEach(function (x) { if (x.id === id) o = x; });
    if (!o) return { ok: false, reason: 'Dex does not have that today.' };
    var why = dealReason(st, o), cost = dealCost(st, o);
    if (why) return { ok: false, reason: why };
    if (!confirmed(opts)) return { ok: false, reason: CONFIRM };
    st.cash = r2(st.cash - cost);
    o.sold = true;
    emit('dealer:buy', { id: id, kind: o.kind, cost: cost });
    if (o.kind === 'boost') {
      if (!Array.isArray(st.boosts)) st.boosts = [];
      st.boosts.push(id);
      if (!st.dealer.paidAt || dexScale(st.location) > dexScale(st.dealer.paidAt)) st.dealer.paidAt = st.location;
      st.boostCost = r2((st.boostCost || 0) + cost);
      if (id === 'hype' && st.phase === 'day') hypeRest(st);
      emit('boost:on', { id: id });
    } else if (o.kind === 'item') {
      bag(st, 'items')[id]++;
      emit('item:get', { id: id, n: 1, from: 'dex' });
    } else {
      st.flavors.push(id);
      emit('flavor:buy', { id: id });
      if (st.phase === 'prep') { st.flavor = id; emit('flavor:set', { id: id }); }     // you bought it to pour it
    }
    emit('cash', { amount: st.cash, delta: -cost, reason: 'dealer' });
    shopMilestones();
    afterPrepSpend(st);
    persist(true);
    return { ok: true, reason: '' };
  }
  function boostActive(id) { return boostOn(id); }

  /* ------------------------------------------------------------------ *
   * The little guard dog: bought once in the Shop, named by the player, kept through every franchise. All it ever changes is a
   * Snatcher's grab roll (DATA.dog.success by training level: 90% untrained ... 0% for a graduate). It never touches customers.
   * Dex teaches it one trick a visit, five in all; a lesson never fails. Lessons are their own block on Dex's card, not an offer.
   * ------------------------------------------------------------------ */
  function dogBuyReason(st) {
    var Q = D.dog;
    if (st.dog) return 'You already have ' + st.dog.name + '.';
    if (!shopOpen(st)) return SHOP_CLOSED;
    if (st.day < Q.firstDay) return 'The little guard dog arrives on day ' + Q.firstDay + '.';
    return st.cash + 1e-9 < Q.cost ? 'You need ' + money(Q.cost - st.cash) + ' more for the little guard dog.' : dexCash(st, Q.cost);   // and never with the money for supplies and rent
  }
  /** Tricks learned, 0..5, whatever a hand-built state holds. */
  function dogLevel(d) { return cnt(d.train, D.dog.train.length); }
  function dogInfo() {
    var st = SS.state, Q = D.dog, d = st && st.dog, lv = d ? dogLevel(d) : 0, why = st ? dogBuyReason(st) : 'Start a game first.';
    return { owned: !!d, name: d ? d.name : '', train: lv, max: Q.train.length, trick: lv > 0 ? Q.train[lv - 1].id : null,
      chance: d ? Q.success[lv] : 1, days: d ? d.days : 0, saves: d ? d.saves : 0, cost: Q.cost, canBuy: !why, reason: why };
  }
  function buyDog(name, opts) {
    var st = SS.state, Q = D.dog;
    if (!st) return { ok: false, reason: 'Start a game first.' };
    var why = dogBuyReason(st);
    if (why) return { ok: false, reason: why };
    if (!confirmed(opts)) return { ok: false, reason: CONFIRM };
    st.cash = r2(st.cash - Q.cost);
    st.dog = { name: cleanDogName(name, st.seed), train: 0, days: 0, saves: 0 };
    emit('dog:adopt', { name: st.dog.name });
    emit('cash', { amount: st.cash, delta: -Q.cost, reason: 'dog' });
    afterPrepSpend(st);
    persist(true);
    return { ok: true, reason: '', name: st.dog.name };        // the name as kept (cleaned, or a default)
  }
  /** Free, any time a game is running. */
  function nameDog(name) {
    var st = SS.state, d = st && st.phase !== 'title' ? st.dog : null;
    if (!d) return { ok: false, reason: st && st.phase !== 'title' ? 'Adopt a dog first.' : 'Start a game first.', name: '' };
    d.name = cleanDogName(name, st.seed);
    emit('dog:name', { name: d.name });
    persist(false);
    return { ok: true, reason: '', name: d.name };
  }
  /** '' or why Dex cannot teach the dog its next trick right now */
  function trainReason(st) {
    var d = st.dog, Q = D.dog;
    if (!d) return 'Adopt a dog first.';
    if (!dealerHere(st)) return dexAway(st);
    if (st.phase === 'day' && (!rt || rt.closing)) return 'The stand is closing, and Dex is packing up.';
    if (dogLevel(d) >= Q.train.length) return d.name + ' has graduated. Nothing left to teach.';
    if (st.dealer.trained) return 'One lesson a visit. Dex is back another day.';
    if (st.today && st.today.snatch && st.today.snatch.cur) return d.name + ' is busy right now.';
    return dexCash(st, Q.train[dogLevel(d)].cost);
  }
  /** Dex's card: progress, the chance a Snatcher has now and after the next lesson, the next price. null with no dog. */
  function trainingInfo(st) {
    var d = st && st.dog, Q = D.dog;
    if (!d) return null;
    var lv = dogLevel(d), nx = Q.train[lv] || null, last = lv > 0 ? Q.train[lv - 1] : null, why = trainReason(st);
    return { level: lv, max: Q.train.length, done: !nx, trick: last ? { id: last.id, name: last.name } : null,
      next: nx ? { id: nx.id, name: nx.name, cost: nx.cost } : null, chance: Q.success[lv], chanceNext: Q.success[lv + (nx ? 1 : 0)],
      trainedToday: dealerHere(st) && st.dealer.trained === true, canTrain: !why, reason: why };
  }
  /** One lesson: the next trick, at its fixed price (not scaled by spot, not a boost, so not on the day's profit). */
  function trainDog(opts) {
    var st = SS.state;
    if (!st) return { ok: false, reason: 'Start a game first.', level: 0 };
    var why = trainReason(st), d = st.dog, Q = D.dog;
    if (why) return { ok: false, reason: why, level: d ? d.train : 0 };
    if (!confirmed(opts)) return { ok: false, reason: CONFIRM, level: d.train };
    var step = Q.train[dogLevel(d)];
    st.cash = r2(st.cash - step.cost);
    d.train = dogLevel(d) + 1;
    st.dealer.trained = true;
    emit('dog:train', { level: d.train, trick: step.id, chance: Q.success[d.train] });
    if (d.train >= Q.train.length) emit('dog:graduate', { name: d.name });
    emit('cash', { amount: st.cash, delta: -step.cost, reason: 'dealer' });
    afterPrepSpend(st);
    persist(true);
    return { ok: true, reason: '', level: d.train };
  }

  /* ------------------------------------------------------------------ *
   * Limited items: the Shop sells the two commons, swaps trade up, the bell turns an item into special rings.
   * Every purchase, swap and trade-in needs opts.confirmed === true; without it nothing changes.
   * ------------------------------------------------------------------ */
  var CONFIRM = 'Please confirm first.';
  function confirmed(opts) { return !!opts && typeof opts === 'object' && opts.confirmed === true; }
  function itemsText(id, n) { return n + ' ' + D.items5[id].name + (n === 1 ? '' : 's'); }
  function ringsText(id, n) { return n + ' ' + D.items5[id].ring.name + (n === 1 ? '' : 's'); }
  /** '' or why the Shop cannot sell this item right now */
  function itemReason(st, id) {
    var d = D.items5[id];
    if (!(d.cash > 0)) return 'The Shop does not sell the ' + d.name + '. Look for it at Dex\'s Deals, or swap for it.';
    if (bag(st, 'items')[id] >= IR.maxEach) return 'You already hold ' + itemsText(id, IR.maxEach) + ', the most you can carry.';
    if (!shopOpen(st)) return SHOP_CLOSED;
    return st.cash + 1e-9 < d.cash ? 'You need ' + money(d.cash - st.cash) + ' more for that.' : '';
  }
  function exchangeReason(st, id) {
    var d = D.items5[id];
    if (!(bag(st, 'items')[id] > 0)) return 'You do not have a ' + d.name + ' to trade in.';
    if (!shopOpen(st)) return 'You can trade at the bell before you open or after you close.';
    return bag(st, 'rings')[id] + d.charges > IR.maxRings ? 'Your bell holds ' + ringsText(id, IR.maxRings) + ' at most. Ring some first.' : '';
  }
  function itemInfo() {
    var st = SS.state, it = st ? bag(st, 'items') : zeroItems(), rings = st ? bag(st, 'rings') : zeroItems();
    return ITEM5.map(function (id) {
      var d = D.items5[id], why = st ? itemReason(st, id) : 'Start a game first.', ex = st ? exchangeReason(st, id) : 'Start a game first.';
      return { id: id, name: d.name, rarity: d.rarity, icon: d.icon, desc: d.desc, ring: { id: id, name: d.ring.name, desc: d.ring.desc }, charges: d.charges,
        held: it[id], rings: rings[id], cash: d.cash, canBuy: !why, reason: why, canExchange: !ex, exchangeReason: ex };
    });
  }
  function buyItem(id, opts) {
    var st = SS.state;
    if (!st || !isItem(id)) return { ok: false, reason: !st ? 'Start a game first.' : 'That item does not exist.' };
    var why = itemReason(st, id), cost = D.items5[id].cash;
    if (why) return { ok: false, reason: why };
    if (!confirmed(opts)) return { ok: false, reason: CONFIRM };
    st.cash = r2(st.cash - cost);
    st.items[id]++;
    emit('item:get', { id: id, n: 1, from: 'shop' });
    emit('cash', { amount: st.cash, delta: -cost, reason: 'item' });
    shopMilestones();
    afterPrepSpend(st);
    persist(true);
    return { ok: true, reason: '' };
  }
  function swapReason(st, sw) {
    var it = bag(st, 'items'), k;
    for (k in sw.give) if (it[k] < sw.give[k]) return 'You need ' + itemsText(k, sw.give[k]) + ' for this swap.';
    for (k in sw.get) if (it[k] - (sw.give[k] || 0) + sw.get[k] > IR.maxEach) return 'You already hold ' + itemsText(k, it[k]) + ', the most you can carry.';
    return shopOpen(st) ? '' : 'You can swap before you open or after you close.';
  }
  function swapCopy(sw) { return { id: sw.id, give: Object.assign({}, sw.give), get: Object.assign({}, sw.get) }; }
  function swapInfo() {
    var st = SS.state;
    return IR.swaps.map(function (sw) {
      var o = swapCopy(sw), why = st ? swapReason(st, sw) : 'Start a game first.';
      o.can = !why; o.reason = why;
      return o;
    });
  }
  /** Takes exactly `give` and adds exactly `get`, or changes nothing. */
  function swapItems(swapId, opts) {
    var st = SS.state, sw = D.byId(IR.swaps, swapId), k;
    if (!st || !sw) return { ok: false, reason: !st ? 'Start a game first.' : 'That swap does not exist.' };
    var why = swapReason(st, sw);
    if (why) return { ok: false, reason: why };
    if (!confirmed(opts)) return { ok: false, reason: CONFIRM };
    for (k in sw.give) st.items[k] -= sw.give[k];
    for (k in sw.get) st.items[k] += sw.get[k];
    emit('item:swap', { swap: swapCopy(sw) });
    for (k in sw.get) emit('item:get', { id: k, n: sw.get[k], from: 'swap' });
    shopMilestones();
    persist(true);
    return { ok: true, reason: '' };
  }
  /** One item becomes its `charges` special rings. */
  function exchangeItem(id, opts) {
    var st = SS.state;
    if (!st || !isItem(id)) return { ok: false, reason: !st ? 'Start a game first.' : 'That item does not exist.' };
    var why = exchangeReason(st, id), d = D.items5[id];
    if (why) return { ok: false, reason: why };
    if (!confirmed(opts)) return { ok: false, reason: CONFIRM };
    st.items[id]--;
    st.rings[id] += d.charges;
    emit('item:exchange', { id: id, rings: d.charges });
    persist(true);
    return { ok: true, reason: '' };
  }

  function milestoneProgress(id) {
    var st = SS.state, m = D.byId(D.milestones, id);
    if (!st || !m) return { value: 0, target: 1, pct: 0, done: false };
    var done = st.milestonesDone.indexOf(id) >= 0, target = milestoneTarget(m), value = milestoneValue(m, st);
    if (m.kind === 'dayCups' && st.today) value = Math.max(value, st.today.sold);
    if (done) value = Math.max(value, target);
    return { value: value, target: target, pct: done ? 100 : clamp(value / target, 0, 1) * 100, done: done };
  }

  /* ------------------------------------------------------------------ *
   * Food truck and the nationwide campaign. The truck's day is not simulated
   * customer by customer: it is resolved in one go when the stand's day ends.
   * ------------------------------------------------------------------ */
  var CLIMATE = {
    mild: WX_WEIGHT,
    hot: { storm: 3, rainy: 6, cloudy: 14, sunny: 45, heatwave: 32 },
    cool: { storm: 6, rainy: 20, cloudy: 32, sunny: 36, heatwave: 6 }
  };
  var CLIMATE_T = { mild: 0, hot: 3, cool: -4 };
  function cityIdx(id) { for (var i = 0; i < D.cities.length; i++) if (D.cities[i].id === id) return i; return 0; }
  /** Fuel and travel days between two map points (0 / 0 for staying put). */
  function trip(from, to) {
    var A = cityDef(from), B = cityDef(to);
    if (!A || !B || from === to) return { fuel: 0, days: 0 };
    var d = Math.sqrt(sq(A.x - B.x) + sq(A.y - B.y));
    return { fuel: r2(d * D.truck.fuelPerMap), days: Math.max(1, Math.ceil(d / D.truck.mapPerDay - 1e-9)) };
  }
  function cityWeather(id, day) {
    var st = SS.state, c = cityDef(id), seed = st ? st.seed : 1;
    day = Math.max(1, Math.floor(fin(Number(day), st ? st.day : 1)));
    if (!c || id === 'home') { var ht = actualType(seed, day); return { type: ht, temp: tempIn(ht, 0.5) }; }
    var r = dayRng(seed, day, 500 + cityIdx(id)), w = CLIMATE[c.climate] || WX_WEIGHT, total = 0, acc = 0, u = r(), type = 'sunny', i;
    for (i = 0; i < WX_ORDER.length; i++) total += w[WX_ORDER[i]];
    for (i = 0; i < WX_ORDER.length; i++) { acc += w[WX_ORDER[i]] / total; if (u < acc) { type = WX_ORDER[i]; break; } }
    return { type: type, temp: tempIn(type, r()) + (CLIMATE_T[c.climate] || 0) };
  }
  /** What the campaign map and the estimate go by: like the stand's forecast it is off by one weather step now and then,
   *  more often further ahead. Today once the stand is open, and any day already gone, it is the real weather. */
  function cityForecast(id, day) {
    var st = SS.state, now = st ? st.day : 1, w = cityWeather(id, day), c = cityDef(id);
    day = Math.max(1, Math.floor(fin(Number(day), now)));
    var ahead = day - now;
    if (!c || ahead < 0 || (ahead === 0 && st && st.phase !== 'prep')) return { type: w.type, temp: w.temp, confidence: 1 };
    var r = dayRng(st ? st.seed : 1, day, 900 + cityIdx(id)), conf = Math.max(0.3, 0.5 + 0.45 * Math.sqrt(r()) - 0.1 * ahead);
    var miss = r(), side = r(), tempRoll = r(), f = { type: w.type, temp: w.temp, confidence: Math.round(conf * 20) / 20 };
    if (miss > conf) {                                    // the same roll each time you look, so a forecast only firms up as the day nears
      var idx = WX_ORDER.indexOf(w.type), to = idx + (side < 0.5 ? -1 : 1);
      if (to < 0 || to >= WX_ORDER.length) to = idx + (to < 0 ? 1 : -1);
      f.type = WX_ORDER[to];
      f.temp = tempIn(f.type, tempRoll) + (CLIMATE_T[c.climate] || 0);
    } else f.temp = w.temp + Math.round((tempRoll - 0.5) * 4);
    return f;
  }
  /** Share of people whose limit is at least price / normal: the same spread the stand's customers have. */
  function accept(ratio) {
    var s = (ratio - 0.62) / 0.45;
    return s <= 0 ? 1 : s <= 1 ? 1 - s * s / 2 : s < 2 ? sq(2 - s) / 2 : 0;
  }
  /** A trading day at city `id` on `day`, before noise (u = 0.5 is the middle). */
  function truckSales(st, id, day, daysAt, u, wxo) {
    var c = cityDef(id); wxo = wxo || cityWeather(id, day);
    var wx = D.weather[wxo.type] || D.weather.sunny, fl = flavorDef(st.flavor);
    var price = st.truck ? st.truck.price : D.truck.priceStart, rep = st.reputation, flw = fl.wtp * TUNE.truckFlavor;
    var wxWtp = wx.thirst >= 1 ? 1 + 0.4 * (wx.thirst - 1) : 1 - 0.3 * (1 - wx.thirst);
    var normal = TUNE.truckWtp * c.tolerance * (1 + flw) * (0.85 + 0.075 * rep) * wxWtp * (1 + perkVal('premium'));
    var quality = lerp(0.3, 1, taste(0, wxo.temp).score);
    var fade = Math.max(TUNE.truckFatFloor, 1 - D.truck.fatigue * daysAt);
    var base = c.traffic * TUNE.interest * TUNE.truckCrowd * c.demand * wx.traffic * (0.35 + 0.65 * wx.thirst) * accept(price / normal) * quality *
      (0.75 + 0.1 * rep) * (1 + 0.4 * flw) * (1 + customAppeal('truck')) * fade;
    var cups = Math.min(D.truck.capacity, Math.max(0, Math.round(base * lerp(1 - TUNE.truckNoise, 1 + TUNE.truckNoise, u))));
    var per = st.market ? cupCost(st) * c.supply : 0;
    return { cups: cups, revenue: r2(cups * price), supplies: r2(cups * per), weather: wxo, price: price, per: per };
  }
  function truckUnlocked() {
    var st = SS.state;
    return !!st && (!!st.truck || st.unlockedLocations.indexOf(D.truck.unlockLocation) >= 0 || st.lifetimeEarnings + 1e-9 >= D.truck.unlockLifetime);
  }
  function buyTruck() {
    var st = SS.state;
    if (!st) return { ok: false, reason: 'Start a game first.' };
    if (st.truck) return { ok: false, reason: 'You already own the food truck.' };
    if (!shopOpen(st)) return { ok: false, reason: SHOP_CLOSED };
    if (!truckUnlocked()) return { ok: false, reason: 'The food truck goes on sale once you open at ' + locDef(D.truck.unlockLocation).name + ' or sell ' + money(D.truck.unlockLifetime) + ' in total.' };
    if (st.cash + 1e-9 < D.truck.cost) return { ok: false, reason: 'You need ' + money(D.truck.cost - st.cash) + ' more for the food truck.' };
    st.cash = r2(st.cash - D.truck.cost);
    st.truck = freshTruck();
    emit('truck:buy', {});
    emit('cash', { amount: st.cash, delta: -D.truck.cost, reason: 'truck' });
    afterPrepSpend(st);
    persist(true);
    return { ok: true, reason: '' };
  }
  /** Plan where the truck goes today. Fuel is paid now; it leaves when the day starts. A plan that has
   *  not left yet can be changed (its fuel comes back), and choosing where it already is cancels it. */
  function truckGo(id) {
    var st = SS.state, T = st && st.truck, c = cityDef(id), R = T && T.route;
    if (!T) return { ok: false, reason: 'Buy the food truck first.', days: 0, fuel: 0 };
    if (!c) return { ok: false, reason: 'That place is not on the map.', days: 0, fuel: 0 };
    if (st.phase !== 'prep') return { ok: false, reason: 'Plan the trip in the morning, before you open.', days: 0, fuel: 0 };
    if (R && R.left < R.total) return { ok: false, reason: 'The truck is on the road to ' + cityDef(R.to).name + '. It gets there in ' + R.left + (R.left === 1 ? ' day.' : ' days.'), days: 0, fuel: 0 };
    var tr = trip(T.at, id), back = R ? R.fuel : 0;
    if (R && R.to === id) return { ok: true, reason: '', days: R.total, fuel: R.fuel };
    if (st.cash + back + 1e-9 < tr.fuel) return { ok: false, reason: 'Fuel to ' + c.name + ' costs ' + money(tr.fuel) + '. You have ' + money(st.cash + back) + '.', days: tr.days, fuel: tr.fuel };
    if (R) {
      T.route = null;
      st.cash = r2(st.cash + back);
      emit('cash', { amount: st.cash, delta: back, reason: 'fuel' });
    }
    if (tr.days) {
      T.route = { from: T.at, to: id, left: tr.days, total: tr.days, fuel: tr.fuel };
      st.cash = r2(st.cash - tr.fuel);
      emit('cash', { amount: st.cash, delta: -tr.fuel, reason: 'fuel' });
    }
    emit('truck:set', {});
    afterPrepSpend(st);
    persist(true);
    return { ok: true, reason: '', days: tr.days, fuel: tr.fuel };
  }
  function truckSetOpen(on) {
    var st = SS.state;
    if (!st || !st.truck) return { ok: false, reason: 'Buy the food truck first.' };
    st.truck.open = !!on;
    emit('truck:set', {});
    persist(false);
    return { ok: true, reason: '' };
  }
  function truckSetPrice(p) {
    var st = SS.state, T = st && st.truck;
    if (!T) return D.truck.priceStart;
    T.price = r2(clamp(r05(fin(Number(p), T.price)), D.price.min, D.price.max));
    emit('truck:set', {});
    persist(false);
    return T.price;
  }
  /** Daily profit range for trading at `id` on the first day the truck could be there. */
  function truckEstimate(id) {
    var st = SS.state, c = cityDef(id), T = st && st.truck;
    var out = { cupsLo: 0, cupsHi: 0, lo: 0, hi: 0, rent: c && c.traffic > 0 ? c.rent : 0, fuel: 0, days: 0, sure: 1 };
    if (!st || !c) return out;
    var day = st.phase === 'prep' ? st.day : st.day + 1, from = T ? T.at : 'home', wait = 0, daysAt = 0;
    if (T && T.route && (T.route.left < T.route.total || st.phase === 'day')) { from = T.route.to; wait = T.route.left - (st.phase === 'day' ? 1 : 0); }
    else if (T && T.at === id) daysAt = T.daysAt;
    // shortcut: a trip planned this morning still counts from where the truck stands, which is what truckGo would charge
    var tr = trip(from, id);
    out.fuel = tr.fuel; out.days = tr.days + wait;
    if (!(c.traffic > 0)) return out;
    var fc = cityForecast(id, day + out.days), lo = truckSales(st, id, day + out.days, daysAt, 0, fc), hi = truckSales(st, id, day + out.days, daysAt, 1, fc);
    var a = r2(lo.revenue - lo.supplies - c.rent), b = r2(hi.revenue - hi.supplies - c.rent);
    out.cupsLo = lo.cups; out.cupsHi = hi.cups;
    out.lo = Math.min(a, b); out.hi = Math.max(a, b);   // below cost, more cups lose more
    out.sure = fc.confidence;
    return out;
  }
  /** Day start: the truck leaves, keeps driving, pays the day's rent where it trades, or stays parked. */
  function truckStart(st) {
    var T = st.truck, R = T && T.route;
    if (!T) return null;
    var o = { status: 'parked', city: T.at, rent: 0, fuel: 0 }, c = cityDef(T.at);
    if (R) {
      o.status = 'travelling'; o.city = R.to;
      if (R.left === R.total) { o.fuel = R.fuel; emit('truck:depart', { from: R.from, to: R.to, days: R.total }); }
      return o;
    }
    if (!T.open || !c || !(c.traffic > 0)) return o;
    if (st.cash + 1e-9 < c.rent) {
      toast('Rent in ' + c.name + ' is ' + money(c.rent) + ', so the truck stays shut today.', 'bad', 'coin');
      return o;
    }
    st.cash = r2(st.cash - c.rent);
    o.status = 'trading'; o.rent = c.rent;
    if (c.rent > 0) emit('cash', { amount: st.cash, delta: -c.rent, reason: 'rent' });
    return o;
  }
  /** Day end: drive on (and maybe arrive), or sell. -> DayResult.truck */
  function truckEnd(st) {
    var T = st.truck, o = rt.truck;
    if (!T || !o) return null;
    var res = { city: o.city, status: o.status, cups: 0, revenue: 0, supplies: 0, rent: o.rent, fuel: o.fuel, profit: 0, weather: cityWeather(o.city, st.day) };
    if (o.status === 'travelling' && T.route) {
      if (--T.route.left <= 0) {
        T.at = T.route.to; T.route = null; T.daysAt = 0;
        if (T.visited.indexOf(T.at) < 0) T.visited.push(T.at);
        res.status = 'arrived';
      }
    } else if (o.status === 'trading') {
      var s = truckSales(st, o.city, st.day, T.daysAt, dayRng(st.seed, st.day, 700 + cityIdx(o.city))());
      if (s.cups * (s.per - s.price) > st.cash + 1e-9) {          // selling below cost: supplies are bought as it goes, so it stops when the cash runs out
        s.cups = Math.floor(st.cash / (s.per - s.price) + 1e-9);
        s.revenue = r2(s.cups * s.price); s.supplies = r2(s.cups * s.per);
      }
      res.cups = s.cups; res.revenue = s.revenue; res.supplies = s.supplies; res.weather = s.weather;
      T.daysAt++;
      T.total.days++;
    } else T.daysAt = Math.max(0, T.daysAt - 1);                 // a day off lets the crowd miss you a little
    res.profit = r2(res.revenue - res.supplies - res.rent - res.fuel);
    var before = st.cash;
    st.cash = r2(Math.max(0, st.cash + res.revenue - res.supplies));   // max: only a cent of rounding, the cups above stop at the cash
    if (st.cash !== before) emit('cash', { amount: st.cash, delta: r2(st.cash - before), reason: 'truck' });
    st.lifetimeEarnings = r2(st.lifetimeEarnings + res.revenue);
    T.total.cups += res.cups;
    T.total.revenue = r2(T.total.revenue + res.revenue);
    T.total.costs = r2(T.total.costs + res.supplies + res.rent + res.fuel);
    T.total.profit = r2(T.total.profit + res.profit);
    return res;
  }

  /* ------------------------------------------------------------------ *
   * Customisation
   * ------------------------------------------------------------------ */
  function customOwned(target, slot, id) {
    if (slot === 'name') return !!D.custom[target];
    return hasLook(SS.state && SS.state.custom, target, slot, id);
  }
  function customBuy(target, slot, id) {
    var st = SS.state, d = cdef(target, slot, id);
    if (!st) return { ok: false, reason: 'Start a game first.' };
    if (!d) return { ok: false, reason: 'That is not in the catalogue.' };
    if (!st.custom) st.custom = D.customDefaults();
    if (customOwned(target, slot, id)) return { ok: false, reason: 'You already own ' + d.label + '.' };
    if (!shopOpen(st)) return { ok: false, reason: SHOP_CLOSED };
    if ((target === 'truck' || d.req === 'truck') && !st.truck) return { ok: false, reason: 'Buy the food truck first.' };
    var m = d.req && d.req !== 'truck' ? D.byId(D.milestones, d.req) : null;
    if (m && st.milestonesDone.indexOf(m.id) < 0) return { ok: false, reason: d.label + ' unlocks with the "' + m.title + '" goal.' };
    if (st.cash + 1e-9 < d.cost) return { ok: false, reason: 'You need ' + money(d.cost - st.cash) + ' more for ' + d.label + '.' };
    st.cash = r2(st.cash - d.cost);
    st.custom.owned.push(ckey(target, slot, id));
    emit('custom:buy', { target: target, slot: slot, id: id });
    emit('cash', { amount: st.cash, delta: -d.cost, reason: 'custom' });
    shopMilestones();
    afterPrepSpend(st);
    persist(true);
    return { ok: true, reason: '' };
  }
  /** Equip an owned option; 'decor' toggles one decoration (four at most); 'name' takes a string. */
  function customSet(target, slot, value) {
    var st = SS.state, slots = D.customSlots[target];
    if (!st) return { ok: false, reason: 'Start a game first.' };
    if (!slots || slots.indexOf(slot) < 0) return { ok: false, reason: 'That cannot be changed.' };
    if (!st.custom) st.custom = D.customDefaults();
    var look = st.custom[target];
    if (slot === 'name') value = look.name = cleanName(target, value);
    else {
      var d = cdef(target, slot, value);
      if (!d) return { ok: false, reason: 'That is not in the catalogue.' };
      if (!customOwned(target, slot, value)) return { ok: false, reason: 'Buy ' + d.label + ' first.' };
      if (slot === 'decor') {
        var i = look.decor.indexOf(value);
        if (i >= 0) look.decor.splice(i, 1);
        else if (look.decor.length >= 4) return { ok: false, reason: 'Four decorations at most. Take one down first.' };
        else look.decor.push(value);
      } else look[slot] = value;
    }
    emit('custom:set', { target: target, slot: slot, value: value });
    persist(false);
    return { ok: true, reason: '' };
  }
  function customAppeal(target) {
    var st = SS.state, look = st && st.custom && st.custom[target], slots = D.customSlots[target], sum = 0;
    if (!look || !slots) return 0;
    slots.forEach(function (slot) {
      if (slot === 'name') return;
      (slot === 'decor' ? look.decor || [] : [look[slot]]).forEach(function (id) { var d = cdef(target, slot, id); if (d && d.appeal) sum += d.appeal; });
    });
    return Math.min(D.custom.appealCap, r2(sum));
  }

  /* ------------------------------------------------------------------ *
   * "Mom Got Groceries!": rolled with the day, delivered on the sim clock
   * ------------------------------------------------------------------ */
  function rollGroceries(st) {
    var G = D.groceries, r = dayRng(st.seed, st.day, 61), last = fin(st.groceriesLast, 0), sure = st.day === D.script.groceriesDay && firstRun(st);
    if (!G || st.day < G.firstDay || (last > 0 && st.day - last < G.gap) || (r() >= G.chance && !sure)) return null;
    var keys = ITEMS.filter(function (it) { return !!G.items[it]; }), kept = [], items = zeros();
    var at = Math.round(lerp(0.2, 0.7, r()) * SS.DAY_LENGTH * 10) / 10;
    if (sure) at = Math.round(D.script.groceriesAt * SS.DAY_LENGTH * 10) / 10;
    keys.forEach(function (it) { if (r() < G.keep) kept.push(it); });
    while (kept.length < Math.min(2, keys.length)) { var k = keys[Math.floor(r() * keys.length) % keys.length]; if (kept.indexOf(k) < 0) kept.push(k); }
    kept.forEach(function (it) { var g = G.items[it]; items[it] = Math.min(g[1], Math.floor(g[0] + (g[1] - g[0] + 1) * r())); });
    return { at: at, eta: G.eta, done: false, items: items };
  }
  function deliverGroceries(st, td, bags) {
    bags.done = true;
    ITEMS.forEach(function (it) { st.stock[it] += bags.items[it] || 0; });
    st.groceriesLast = st.day;
    if (td.soldOut && cupsFrom(st, st.stock).cups >= 1) { td.soldOut = null; rt.soldOutAt = null; samShock(st, td); }   // back in business (Sam did not see that coming)
    emit('groceries', { items: cleanBags(bags.items) });
  }

  /* ------------------------------------------------------------------ *
   * Franchising: hand the stand over after Lemonade mogul, start again in a fresh town with Golden Zest
   * ------------------------------------------------------------------ */
  /** Career totals: finished runs plus the one being played. */
  function careerOf(st) {
    var C = fr(st).career;
    return { earnings: r2(C.earnings + st.lifetimeEarnings), cups: C.cups + st.lifetimeCups, days: C.days + st.stats.days, perfect: C.perfect + (st.stats.perfect || 0) };
  }
  function careerEarnings() { return SS.state ? careerOf(SS.state).earnings : 0; }
  /** Zest for franchising now: more the further past $10,000 this run went. */
  function zestFor(st) { var Z = D.franchise; return Math.floor(Z.zestK * Math.sqrt(Math.max(0, st.lifetimeEarnings) / Z.zestPer) + 1e-9); }
  function franchiseReady(st) { return shopOpen(st) && st.milestonesDone.indexOf(FINAL.id) >= 0; }
  function franchiseInfo() {
    var st = SS.state;
    if (!st) return { ready: false, level: 0, number: 1, ch2: false, zest: 0, zestTotal: 0, zestNow: 0, nextAt: FINAL.target, career: { earnings: 0, cups: 0, days: 0, perfect: 0 }, history: [] };
    // zestNow / nextAt follow this run's sales from mogul on, also mid-day; `ready` says whether you can act on them now
    var F = fr(st), won = st.milestonesDone.indexOf(FINAL.id) >= 0, z = won ? zestFor(st) : 0, Z = D.franchise;
    return { ready: franchiseReady(st), level: F.level, number: F.level + 1, ch2: F.ch2, zest: F.zest, zestTotal: F.zestTotal, zestNow: z,
      nextAt: won ? Math.ceil(Z.zestPer * sq((z + 1) / Z.zestK) * 100) / 100 : FINAL.target,
      career: careerOf(st), history: F.history.map(function (h) { return Object.assign({}, h); }) };
  }
  /** Hand this town's stand to a franchisee and open Franchise #N+1: day 1 in a fresh town, with every look, Zest, perk and
   *  Chapter 2 goal kept. seed: optional, for tests (a new random town otherwise). */
  function franchise(seed) {
    var st = SS.state;
    if (!st) return { ok: false, reason: 'Start a game first.', zest: 0, number: 0 };
    var F = fr(st);
    if (!shopOpen(st)) return { ok: false, reason: 'You can franchise before you open or after you close, not while the stand is open.', zest: 0, number: F.level + 1 };
    if (!franchiseReady(st)) return { ok: false, reason: 'Reach "' + FINAL.title + '" first: ' + money(FINAL.target) + ' in sales in this town. You have ' + money(st.lifetimeEarnings) + '.', zest: 0, number: F.level + 1 };
    var z = zestFor(st), C = F.career, from = st.phase;
    C.earnings = r2(C.earnings + st.lifetimeEarnings); C.cups += st.lifetimeCups; C.days += st.stats.days; C.perfect += st.stats.perfect || 0;
    // day = the last day played: a morning hand-over has not played that day yet
    F.history.push({ n: F.level + 1, day: Math.max(1, st.phase === 'prep' ? st.day - 1 : st.day), earnings: r2(st.lifetimeEarnings), cups: st.lifetimeCups, zest: z });
    if (F.history.length > D.franchise.historyMax) F.history.splice(0, F.history.length - D.franchise.historyMax);
    F.level++; F.zest += z; F.zestTotal += z;
    var ns = freshState(typeof seed === 'number' && isFinite(seed) ? seed : newSeed(), st.settings);
    ns.franchise = F; ns.custom = st.custom; ns.daily = st.daily; ns.seen = st.seen; ns.items = bag(st, 'items'); ns.rings = bag(st, 'rings');
    ns.dog = st.dog || null;                            // the dog comes along: name, training, days and saves (Sour Sam does not: each new town is a fresh rivalry)
    ns.tutorial = st.tutorial; ns.tutorial.done = true;
    // chapter 2 is kept, and so is the Full set: the items it counts come along too
    ns.milestonesDone = st.milestonesDone.filter(function (id) { var m = D.byId(D.milestones, id); return !!m && (m.chapter === 2 || m.kind === 'itemKinds'); });
    ns.phase = from;                                    // so the 'phase' event reports where we came from
    rt = null; pendingMilestones = [];
    SS.state = ns;
    // the perks that shape a new franchise
    ns.cash = r2(ns.cash + perkVal('seed'));
    ns.reputation = clamp(ns.reputation + perkVal('fame'), 0, 5);
    (perkDef('scout').unlocks || []).slice(0, perkLevel('scout')).forEach(function (id) { if (ns.unlockedLocations.indexOf(id) < 0) ns.unlockedLocations.push(id); });
    var done = payMilestones(['franchises', 'location']);   // 'Going national', and the spots the scout opened
    done.forEach(function (m) { pendingMilestones.push(m.id); });
    emit('franchise', { number: F.level + 1, zest: z, perks: Object.assign({}, F.perks) });
    startPrep();                                         // saves, with those goals already paid
    announceMilestones(done);
    return { ok: true, reason: '', zest: z, number: F.level + 1 };
  }

  function pct(x) { return Math.round(x * 100) + '%'; }
  /** What a perk does at a level, in plain words. */
  function perkText(d, l) {
    if (l <= 0) return 'No bonus yet';
    var v = (d.per || 0) * l;
    switch (d.id) {
      case 'brand': return '+' + pct(v) + ' more walkers';
      case 'premium': return 'Customers pay up to ' + pct(v) + ' more';
      case 'seed': return 'Start with ' + money(D.startCash + v) + ' cash';
      case 'fame': return 'Start with ' + stars(D.startReputation + v) + ' stars';
      case 'crew': return pct(v) + ' faster mixing and pouring';
      case 'tips': return '+' + pct(v) + ' more tips';
      case 'scout': return (d.unlocks || []).slice(0, l).map(function (id) { return locDef(id).name; }).join(' and ') + ' open from day 1';
      case 'wholesale': return 'Supplies ' + pct(v) + ' cheaper';
    }
    return 'Level ' + l;
  }
  function perkReason(st, d, l) {
    if (!st || st.phase === 'title') return 'Start or continue a game first.';
    if (l >= d.max) return d.name + ' is already at the top level.';
    if (st.phase === 'day') return 'You can buy perks before you open or after you close.';
    var F = fr(st), cost = d.cost[l];
    return F.zest < cost ? 'You need ' + (cost - F.zest) + ' more Golden Zest.' : '';
  }
  function perkInfo() {
    var st = SS.state;
    return D.perks.map(function (d) {
      var l = perkLevel(d.id), why = perkReason(st, d, l);
      return { id: d.id, name: d.name, desc: d.desc, icon: d.icon, level: l, max: d.max, cost: l < d.max ? d.cost[l] : null,
        canBuy: !why, reason: why, now: perkText(d, l), next: l < d.max ? perkText(d, l + 1) : '' };
    });
  }
  function buyPerk(id) {
    var st = SS.state, d = perkDef(id);
    if (!d) return { ok: false, reason: 'That perk does not exist.' };
    var l = perkLevel(id), why = perkReason(st, d, l), F = st && fr(st);
    if (why) return { ok: false, reason: why };
    F.zest -= d.cost[l];
    F.perks[id] = l + 1;
    emit('perk:buy', { id: id, level: l + 1 });
    if (id === 'wholesale' && st.phase === 'prep' && st.market) { st.market = rollMorning(st).market; emit('cart', {}); }   // this morning's prices drop too (same roll, so only cheaper)
    persist(true);
    return { ok: true, reason: '' };
  }
  /** Pay every goal already reached (debug tools); only in the shop phases, like the shop's goals. */
  function checkGoals() {
    var st = SS.state;
    if (!shopOpen(st)) return [];
    var done = payMilestones(null);
    done.forEach(function (m) { pendingMilestones.push(m.id); });
    announceMilestones(done);
    persist(true);
    return done.map(function (m) { return m.id; });
  }

  /* ------------------------------------------------------------------ *
   * Welcome back and the daily streak. Real time comes from SS.now() (tests replace it).
   * ------------------------------------------------------------------ */
  var HOUR = 3600000;
  function avgDayProfit(st) {
    var h = st.history.slice(-3);
    return h.length ? h.reduce(function (a, x) { return a + x.profit; }, 0) / h.length : 0;
  }
  function dayKeyBefore(ms) { var d = new Date(ms); d.setDate(d.getDate() - 1); return SS.dayKey(d.getTime()); }   // calendar days, safe across clock changes
  function dailyReward(st, day) { var Q = D.daily; return Math.max(Q.cash[day - 1], Math.round(avgDayProfit(st) * Q.profitShare[day - 1])); }
  function dailyInfo() {
    var st = SS.state, dl = st && st.daily, live = !!dl && st.phase !== 'title', now = SS.now(), rewards = [], i;
    for (i = 1; i <= 7; i++) rewards.push(live ? dailyReward(st, i) : D.daily.cash[i - 1]);
    if (!live) return { pending: false, day: 0, reward: 0, rewards: rewards, streak: 0 };
    var pending = dl.last < SS.dayKey(now), day = !pending ? dl.streak : dl.last === dayKeyBefore(now) ? dl.streak % 7 + 1 : 1;
    return { pending: pending, day: day, reward: day ? rewards[day - 1] : 0, rewards: rewards, streak: dl.streak };
  }
  function claimDaily() {
    var st = SS.state, info = dailyInfo();
    if (!info.pending) return { ok: false, reason: st && st.phase !== 'title' ? 'You already collected today\'s reward. Come back tomorrow!' : 'Start or continue a game first.', day: info.day, amount: 0 };
    st.cash = r2(st.cash + info.reward);
    st.daily = { last: SS.dayKey(SS.now()), streak: info.day };
    emit('daily:claim', { day: info.day, amount: info.reward });
    emit('cash', { amount: st.cash, delta: info.reward, reason: 'daily' });
    persist(true);
    return { ok: true, reason: '', day: info.day, amount: info.reward };
  }
  /** What Squeezy kept the stand earning while the player was away (0 under DATA.welcome.minHours, or with no save time). */
  function welcomeGift(st, hours) {
    var Q = D.welcome;
    return st.seen > 0 && hours >= Q.minHours ? r2(Math.max(Q.min, avgDayProfit(st) * Q.share * Math.min(hours, Q.fullHours) / Q.fullHours)) : 0;
  }

  /* ------------------------------------------------------------------ *
   * Game lifecycle and settings
   * ------------------------------------------------------------------ */
  function init() {
    var raw = readRaw();
    rt = null; pendingMilestones = []; hold = false;
    SS.state = freshState(newSeed(), raw ? raw.settings : null);
  }
  function hasSave() { return isGame(readRaw()); }
  function saveSummary() {
    var raw = readRaw(), st = isGame(raw) ? repair(raw) : null;
    return st ? { day: st.day, cash: st.cash, reputation: st.reputation, location: st.location } : null;
  }
  function newGame(seed) {
    var old = SS.state, from = old ? old.phase : 'title';
    rt = null; pendingMilestones = [];
    SS.state = freshState(typeof seed === 'number' && isFinite(seed) ? seed : newSeed(), old ? old.settings : null);
    SS.state.phase = from === 'day' ? 'title' : from;      // so the 'phase' event reports where we came from
    SS.state.daily = { last: SS.dayKey(SS.now()), streak: 0 };   // no daily reward in a player's first session
    startPrep();
  }
  function continueGame() {
    var raw = readRaw(), st = isGame(raw) ? repair(raw) : null;
    if (!st) return false;
    var from = SS.state ? SS.state.phase : 'title';
    rt = null; pendingMilestones = [];
    st.phase = raw.phase === 'results' && st.lastResult ? 'results' : 'prep';
    SS.state = st;
    if (!st.market || !st.forecast) {                       // older save: the morning is rolled again, identically
      var m = rollMorning(st);
      st.market = m.market; st.forecast = m.forecast;
      st.event = samEvent(st, m.event && m.event.known ? m.event : null);
      if (st.phase === 'prep') st.weather = { type: m.forecast.type, temp: m.forecast.temp };
    }
    if (st.phase === 'prep') {
      if (!(raw.v >= 2) && cartCost() === 0) { var cash0 = st.cash; prefillCart(st); grandma(st, true); if (st.cash > cash0) prefillCart(st); }    // a morning saved before the filled cart gets one; a newer empty cart was the player's choice
      trimCart(st); rollDealer(st);       // older saves have no dealer yet
    }
    var hours = st.seen > 0 ? Math.max(0, (SS.now() - st.seen) / HOUR) : 0, gift = welcomeGift(st, hours);
    if (gift > 0) { st.cash = r2(st.cash + gift); persist(false); }    // saved at once, so a reload never pays it twice
    emit('phase', { from: from, to: st.phase });
    var daily = dailyInfo();
    if (gift > 0 || daily.pending) {
      emit('greet', { welcome: gift, hours: Math.round(hours * 10) / 10, daily: daily.pending ? { day: daily.day, reward: daily.reward, rewards: daily.rewards } : null });
    }
    if (gift > 0) emit('cash', { amount: st.cash, delta: gift, reason: 'welcome' });
    return true;
  }
  function wipeSave() {
    try { var s = store(); if (s) s.removeItem(SS.SAVE_KEY); } catch (e) { /* nothing to wipe */ }
  }
  function setSetting(key, value) {
    var st = SS.state;
    if (!st) return false;
    if (key === 'speed') { value = Number(value); if (value !== 1 && value !== 2 && value !== 3) return false; }
    else if (key === 'sfx' || key === 'music' || key === 'reducedMotion') value = !!value;
    else if (key === 'squeezer') { if (value !== 'female' && value !== 'male') return false; }
    else return false;
    st.settings[key] = value;
    emit('settings', { key: key, value: value });
    persist(false);
    return true;
  }
  function setBounds(minX, maxX) {
    minX = Number(minX); maxX = Number(maxX);
    if (!isFinite(minX) || !isFinite(maxX) || maxX - minX < 200) return;
    bounds.min = minX; bounds.max = maxX;
  }

  SS.Sim = {
    init: init, hasSave: hasSave, saveSummary: saveSummary, newGame: newGame, continueGame: continueGame,
    save: function () { return persist(true); }, wipeSave: wipeSave, setSetting: setSetting, setBounds: setBounds,
    startPrep: startPrep, setCart: setCart, restock: restock, cartCost: cartCost, prepInfo: prepInfo, setRecipe: setRecipe, setPrice: setPrice,
    setFlavor: setFlavor, canStartDay: canStartDay, startDay: startDay,
    update: update, ringBell: ringBell, tapStand: tapStand, collectTip: collectTip, closeEarly: closeEarly,
    nextDay: nextDay,
    upgradeInfo: upgradeInfo, buyUpgrade: buyUpgrade, locationInfo: locationInfo, unlockLocation: unlockLocation, setLocation: setLocation,
    flavorInfo: flavorInfo, buyFlavor: buyFlavor, milestoneProgress: milestoneProgress,
    regularsInfo: regularsInfo, dealerInfo: dealerInfo, buyDeal: buyDeal, boostActive: boostActive,
    cupsPerPitcher: cupsPerPitcher, brewTime: brewTime, serveTime: serveTime, rent: rent,
    truckUnlocked: truckUnlocked, buyTruck: buyTruck, truckGo: truckGo, truckSetOpen: truckSetOpen, truckSetPrice: truckSetPrice,
    truckEstimate: truckEstimate, cityWeather: cityWeather, cityForecast: cityForecast,
    customOwned: customOwned, customBuy: customBuy, customSet: customSet, customAppeal: customAppeal,
    franchiseInfo: franchiseInfo, franchise: franchise, perkInfo: perkInfo, buyPerk: buyPerk, perkLevel: perkLevel,
    careerEarnings: careerEarnings, squeezeInfo: squeezeInfo, checkGoals: checkGoals,
    dailyInfo: dailyInfo, claimDaily: claimDaily,
    itemInfo: itemInfo, buyItem: buyItem, swapInfo: swapInfo, swapItems: swapItems, exchangeItem: exchangeItem, ringInfo: ringInfo, paradeInfo: paradeInfo,
    setHold: setHold, tapSnatcher: tapSnatcher, snatcherInfo: snatcherInfo, dogInfo: dogInfo, buyDog: buyDog, nameDog: nameDog, trainDog: trainDog,
    samInfo: samInfo,
    TUNE: TUNE
  };
})();
