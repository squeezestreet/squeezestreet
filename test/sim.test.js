/* Squeeze Street — sim.test.js
 * Plain node, no dependencies:   node test/sim.test.js      (exit 0 = all good)
 *   --quick   the same checks on one seed, with the long scripted loops cut short: seconds instead of minutes. For everyone who did
 *             not touch the rules (art, interface, sound). Whoever changes js/core.js, js/sim.js or this file runs the full test.
 *   VERBOSE=1 prints one line per simulated day for the first seed (VERBOSE=<seed> for another).
 *   SEEDS=3,4,5 plays other seeds.
 * Three bots play full games on several seeds while every invariant is checked,
 * then the balance targets are asserted and a short balance table is printed.
 */
'use strict';
const path = require('path');

/* in-memory localStorage, installed before the game scripts load */
const disk = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true, writable: true,
  value: { getItem: (k) => (disk.has(k) ? disk.get(k) : null), setItem: (k, v) => { disk.set(k, String(v)); }, removeItem: (k) => { disk.delete(k); } }
});
require(path.join(__dirname, '..', 'js', 'core.js'));
require(path.join(__dirname, '..', 'js', 'sim.js'));
const SS = globalThis.SS, D = SS.DATA, Sim = SS.Sim;
/* real time is ours: welcome gifts and the daily streak read SS.now() */
const NOON0 = new Date(2026, 5, 10, 12).getTime();
let NOW = NOON0;
SS.now = () => NOW;

const QUICK = process.argv.includes('--quick');
const ALL_SEEDS = [11, 2024, 77123, 5150];
// the quick seed is the one town that meets every target by itself (on 11 and 77123 Sam never wins a week, on 5150 the second franchise is no sooner)
const SEEDS = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : QUICK ? [2024] : ALL_SEEDS;
const SCAN_EVERY = QUICK ? 200 : 40;               // steps between two full scans of the state while a bot plays a day
const DAYS = 60;
const VERBOSE = process.env.VERBOSE ? Number(process.env.VERBOSE) || 1 : 0;      // 1 = first seed, or a seed number
const failures = [];
let checks = 0;
function ok(cond, msg) { checks++; if (!cond) { if (failures.length < 40) failures.push(typeof msg === 'function' ? msg() : msg); } return !!cond; }
const isNum = (v) => typeof v === 'number' && isFinite(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
const isObj = (v) => !!v && typeof v === 'object';
const PHASES = ['title', 'prep', 'day', 'results'];
const BUBBLES = ['thirsty', 'pricey', 'wait', 'soldout', 'happy', 'love', 'meh', 'angry', 'sour', 'sweet', 'watery', 'warm', 'tip', 'star'];
const STATES = ['walk', 'approach', 'queue', 'order', 'leave', 'rival'];
const FEEDBACK = ['great', 'sour', 'sweet', 'watery', 'warm', 'pricey', 'slow', 'cheap', 'quiet'];
const ITEMS = D.itemOrder;
const OUTCOMES = ['new', 'streak', 'broken', 'saved', 'lost', 'closed', 'away'];
const BREAKS = ['taste', 'pricey', 'slow', 'wait', 'soldout', 'quit'];
const isCount = (v) => Number.isInteger(v) && v >= 0;
const GRADES = ['perfect', 'good', 'miss'];
const r2 = (n) => Math.round(n * 100) / 100;
const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const deq = (a, b) => { try { require('assert').deepStrictEqual(a, b); return true; } catch (e) { return false; } };
const CH1 = D.milestones.filter((m) => !m.chapter), CH2 = D.milestones.filter((m) => m.chapter === 2);
const SQ = D.squeeze, PA = D.parade, IR = D.itemRules, I5 = D.itemOrder5;
const PARADE_STATES = ['later', 'ready', 'on', 'done', 'missed'];
const CONF = { confirmed: true };                  // every purchase, swap and trade-in needs it
const paradeOf = () => SS.state.today && SS.state.today.parade;
const SN = D.snatch, DOG = D.dog, SN_KINDS = Object.keys(SN.kinds), SN_PHASES = ['warn', 'sneak', 'flee', 'run'];
const curSnatch = () => (SS.state.today && SS.state.today.snatch && SS.state.today.snatch.cur) || null;
const isSnId = (p) => Number.isInteger(p.id) && p.id >= 1 && SN_KINDS.includes(p.kind);
const SAM = D.sam, SAM_TRICKS = Object.keys(SAM.tricks), SAM_DOING = ['away', 'waiting', 'pouring', 'stunt', 'resting', 'packing', 'helping'], LAST_LOC = D.locations.length - 1;
const samNow = () => (SS.state.today && SS.state.today.sam) || null;
const locIdx = (id) => D.locations.findIndex((l) => l.id === id);
const r05 = (n) => Math.round(n * 20) / 20;
/** his list price for yours, as the contract words it */
const samPrice = (tier, yours, ease) => { const T = SAM.tiers[tier]; return r2(r05(SS.clamp(yours * Math.min(1, T.undercut + SAM.ease.undercut * (ease || 0)), SAM.floor * T.fair, SAM.ceil * T.fair))); };
const samKnows = (tier) => SAM.tiers.slice(1, tier + 1).map((t) => t.trick);
const isSamDay = (s) => isObj(s) && Number.isInteger(s.tier) && s.tier >= 0 && s.tier < SAM.tiers.length && isNum(s.price) && s.price > 0 && isCount(s.cups) && isObj(s.week) &&
  Number.isInteger(s.week.n) && s.week.n >= 1 && Number.isInteger(s.week.day) && s.week.day >= 1 && s.week.day <= SAM.week && isCount(s.week.you) && isCount(s.week.sam) && s.week.sam >= s.cups &&
  (s.week.day < SAM.week ? s.final === null : isObj(s.final) && ['you', 'sam', 'none'].includes(s.final.winner) && (s.final.winner === 'you') === (s.final.you >= s.final.sam && s.final.you > 0) &&
    (s.final.winner === 'none') === (s.final.you === 0 && s.final.sam === 0) &&
    s.final.you === s.week.you && s.final.sam === s.week.sam && isCount(s.final.wins) && isCount(s.final.losses) && s.final.wins + s.final.losses <= s.week.n && typeof s.final.joined === 'boolean' &&
    (!s.final.joined || s.final.winner === 'you') && isNum(s.final.prize) && s.final.prize === (s.final.winner === 'you' ? SAM.tiers[s.tier].prize : 0));
const isDog = (d) => isObj(d) && isStr(d.name) && Array.from(d.name).length <= DOG.nameMax && /^[\p{L}\p{M}\p{N} '\-]+$/u.test(d.name) && d.name === d.name.trim() &&
  isCount(d.train) && d.train <= DOG.train.length && isCount(d.days) && isCount(d.saves);

/* ---------------------------------------------------------------- *
 * Shape checks
 * ---------------------------------------------------------------- */
function isCustomer(c) {
  return isObj(c) && isNum(c.id) && !!D.kinds[c.kind] && isNum(c.seed) && isNum(c.x) && isNum(c.lane) && c.lane >= 0 && c.lane <= 1 &&
    (c.dir === 1 || c.dir === -1) && isNum(c.speed) && c.speed >= 0 && STATES.includes(c.state) && isNum(c.stateT) &&
    typeof c.hasDrink === 'boolean' && isNum(c.mood) && c.mood >= -1 && c.mood <= 1 && isNum(c.patience) && c.patience >= 0 && c.patience <= 1 &&
    (c.bubble === null || (isObj(c.bubble) && BUBBLES.includes(c.bubble.type) && isNum(c.bubble.ttl) && c.bubble.ttl > 0 && isNum(c.bubble.max))) &&
    Number.isInteger(c.qty) && c.qty >= 1 && c.qty <= (c.group ? PA.groupSize[1] : 4) && typeof c.group === 'boolean' &&
    (c.regularId === null ? c.streak === 0 && c.mult === 1 : isStr(c.regularId) && isCount(c.streak) && c.mult === SS.loyaltyMult(c.streak));
}
/** strict = as stored in state.regulars (a removed regular's last payload may carry 2 strikes) */
function isRegular(g, strict) {
  return isObj(g) && /^r\d+$/.test(g.id) && isStr(g.name) && !!D.regularNames[g.kind] && isCount(g.seed) &&
    isCount(g.streak) && isCount(g.best) && g.best >= g.streak && isCount(g.visits) && g.visits >= 1 &&
    isCount(g.strikes) && g.strikes <= (strict ? 1 : 2) && isCount(g.since) && isCount(g.lastDay) && g.since >= 1 && g.lastDay >= g.since;
}
const isWx = (w) => isObj(w) && !!D.weather[w.type] && isNum(w.temp);
const isTip = (t) => isObj(t) && isNum(t.id) && isNum(t.x) && isNum(t.lane) && isNum(t.amount) && t.amount > 0 && isNum(t.ttl);
const isEvent = (e) => e === null || (isObj(e) && !!D.byId(D.events, e.id) && isStr(e.title) && isStr(e.desc) && isStr(e.icon) && typeof e.known === 'boolean' &&
  (e.sam === undefined ? e.title === D.byId(D.events, e.id).title : e.sam === true && e.id === 'rival' && e.title === SAM.sale.title && e.desc === SAM.sale.desc));

function isResult(r) {
  if (!isObj(r)) return 'not an object';
  const nums = ['day', 'cups', 'revenue', 'tips', 'ingredientCost', 'rent', 'profit', 'satisfaction', 'repBefore', 'repAfter', 'cashAfter'];
  for (const k of nums) if (!isNum(r[k])) return 'bad number ' + k;
  if (!D.byId(D.locations, r.location)) return 'location';
  if (!isWx(r.weather)) return 'weather';
  if (!isEvent(r.event)) return 'event';
  if (!isObj(r.people) || !['passed', 'served', 'pricey', 'wait', 'soldout', 'quit'].every((k) => isNum(r.people[k]) && r.people[k] >= 0)) return 'people';
  if (r.satisfaction < 0 || r.satisfaction > 1) return 'satisfaction range';
  if (!Array.isArray(r.reviews) || r.reviews.length > 6) return 'reviews';
  for (const v of r.reviews) if (!isStr(v.text) || !isNum(v.mood) || !FEEDBACK.includes(v.kind) || !D.kinds[v.who]) return 'review entry';
  if (!FEEDBACK.includes(r.topFeedback)) return 'topFeedback ' + r.topFeedback;
  if (!isStr(r.advice) || r.advice.length < 20) return 'advice';
  if (!Array.isArray(r.hourly) || r.hourly.length !== 9 || !r.hourly.every(isNum)) return 'hourly';
  if (r.hourly.reduce((a, b) => a + b, 0) !== r.cups) return 'hourly does not add up to cups';
  if (!isObj(r.spoiled) || !isNum(r.spoiled.lemons) || !isNum(r.spoiled.ice)) return 'spoiled';
  if (!Array.isArray(r.milestones) || !r.milestones.every((id) => !!D.byId(D.milestones, id))) return 'milestones';
  if (typeof r.bestDay !== 'boolean') return 'bestDay';
  if (!isNum(r.loyalty) || r.loyalty < 0 || !isNum(r.boostCost) || r.boostCost < 0) return 'loyalty / boostCost';
  if (!isNum(r.tipsStolen) || r.tipsStolen < 0 || r.tips < 0) return 'tips / tipsStolen';
  if (r.tipsStolen > SN.maxLoss * (r.tips + r.tipsStolen) + 0.0051) return 'Snatchers took more than ' + SN.maxLoss + ' of the day\'s tips: ' + r.tipsStolen + ' of ' + r2(r.tips + r.tipsStolen);
  if (!Array.isArray(r.boosts) || !r.boosts.every((id) => !!D.byId(D.boosts, id)) || new Set(r.boosts).size !== r.boosts.length) return 'boosts';
  if (!Array.isArray(r.regulars) || new Set(r.regulars.map((g) => g && g.id)).size !== r.regulars.length) return 'regulars';
  for (const g of r.regulars) {
    if (!isObj(g) || !isStr(g.id) || !isStr(g.name) || !D.regularNames[g.kind] || !OUTCOMES.includes(g.outcome) || !isCount(g.streak) ||
      g.mult !== SS.loyaltyMult(g.streak) || !isNum(g.bonus) || g.bonus < 0 || typeof g.reason !== 'string' ||
      (['broken', 'saved', 'lost'].includes(g.outcome) ? !BREAKS.includes(g.reason) : g.reason !== '')) return 'regular row ' + JSON.stringify(g);
    if (g.outcome === 'away' && g.streak < 3) return 'away row with a short streak';
  }
  if (r.parade !== null && !(isObj(r.parade) && isCount(r.parade.groups) && isCount(r.parade.served) && r.parade.served <= r.parade.groups && isNum(r.parade.bonus) && r.parade.bonus >= 0 &&
    (r.parade.item === null || I5.includes(r.parade.item)))) return 'parade ' + JSON.stringify(r.parade);
  if (!isNum(r.standProfit) || Math.abs(r.standProfit - (r.revenue + r.tips + r.loyalty + (r.parade ? r.parade.bonus : 0) - r.ingredientCost - r.rent - r.boostCost)) > 0.011) return 'stand profit does not add up';
  if (r.truck !== null && isTruckDay(r.truck) !== '') return 'truck ' + isTruckDay(r.truck);
  if (Math.abs(r.profit - r.standProfit - (r.truck ? r.truck.profit : 0)) > 0.011) return 'profit is not stand + truck';
  if (r.groceries !== null && !(isObj(r.groceries) && ITEMS.every((it) => isCount(r.groceries[it])))) return 'groceries';
  if (r.sam !== null && !(isSamDay(r.sam) && r.sam.tier === locIdx(r.location) && r.sam.week.you >= r.cups)) return 'sam ' + JSON.stringify(r.sam);
  return '';
}
const TRUCK_STATUS = ['trading', 'travelling', 'arrived', 'parked'];
function isTruckDay(t) {
  if (!isObj(t) || !D.byId(D.cities, t.city) || !TRUCK_STATUS.includes(t.status) || !isCount(t.cups) || !isWx(t.weather)) return 'shape ' + JSON.stringify(t);
  if (!['revenue', 'supplies', 'rent', 'fuel'].every((k) => isNum(t[k]) && t[k] >= 0)) return 'money';
  if (Math.abs(t.profit - (t.revenue - t.supplies - t.rent - t.fuel)) > 0.011) return 'profit does not add up';
  if (t.status !== 'trading' && (t.cups || t.revenue || t.supplies || t.rent)) return t.status + ' with sales or rent';
  if (t.status === 'trading' && t.fuel) return 'fuel on a trading day';
  return '';
}
const lookDef = (target, slot, id) => { const l = D.custom[target] && D.custom[target][slot]; return Array.isArray(l) ? D.byId(l, id) : null; };

/* every documented Sim event, with a validator for its payload */
const SPEC = {
  'phase': (p) => (p.from === null || PHASES.includes(p.from)) && PHASES.includes(p.to),
  'day:start': (p) => isNum(p.day) && isWx(p.weather) && isEvent(p.event),
  'day:end': (p) => isResult(p.result) === '',
  'customer:spawn': (p) => isCustomer(p.c),
  'customer:join': (p) => isCustomer(p.c) && p.c.state === 'queue',
  'customer:balk': (p) => isCustomer(p.c) && ['pricey', 'wait', 'soldout'].includes(p.reason),
  'customer:quit': (p) => isCustomer(p.c),
  'pour': (p) => isCustomer(p.c) && isNum(p.duration) && p.duration > 0,
  'sale': (p) => isCustomer(p.c) && isNum(p.price) && Number.isInteger(p.qty) && p.qty >= 1 && isNum(p.x) && isNum(p.lane),
  'review': (p) => isCustomer(p.c) && isStr(p.text) && isNum(p.mood) && p.mood >= -1 && p.mood <= 1 && FEEDBACK.includes(p.kind),
  'tip:drop': (p) => isTip(p.tip),
  'tip:collect': (p) => isTip(p.tip) && typeof p.auto === 'boolean',
  'brew:start': (p) => isNum(p.duration) && p.duration > 0,
  'brew:done': (p) => isNum(p.cups) && p.cups >= 1,
  'brew:tap': (p) => isObj(p),
  'soldout': (p) => ITEMS.includes(p.missing),
  'bell': (p) => isObj(p),
  'weather:change': (p) => !!D.weather[p.type] && isNum(p.temp),
  'event:trigger': (p) => !!D.byId(D.events, p.id) && isStr(p.title) && isStr(p.desc) && isStr(p.icon),
  'cash': (p) => isNum(p.amount) && p.amount >= 0 && isNum(p.delta) && isStr(p.reason),
  'reputation': (p) => isNum(p.value) && p.value >= 0 && p.value <= 5 && isNum(p.delta),
  'milestone': (p) => !!D.byId(D.milestones, p.id) && isStr(p.title) && isNum(p.reward) && p.zest === (D.byId(D.milestones, p.id).zest || 0) &&
    (!D.byId(D.milestones, p.id).chapter || SS.state.franchise.ch2),
  'win': (p) => isCount(p.franchise) && p.franchise === SS.state.franchise.level,
  'franchise:ready': (p) => isCount(p.zest) && p.zest >= 4 && Sim.franchiseInfo().ready,
  'franchise': (p) => Number.isInteger(p.number) && p.number >= 2 && p.number === SS.state.franchise.level + 1 && isCount(p.zest) && deq(p.perks, SS.state.franchise.perks),
  'perk:buy': (p) => !!D.byId(D.perks, p.id) && Number.isInteger(p.level) && p.level >= 1 && p.level <= D.byId(D.perks, p.id).max && Sim.perkLevel(p.id) === p.level,
  'chapter': (p) => p.n === 2 && SS.state.franchise.ch2 === true,
  'legend': (p) => isObj(p) && SS.state.milestonesDone.includes('legend'),
  'squeeze:start': (p) => isObj(p) && !!SS.state.today && isObj(SS.state.today.squeeze) && SS.state.today.squeeze.judged === false,
  'squeeze': (p) => GRADES.includes(p.grade) && isCount(p.bonus) && isCount(p.combo) && (p.grade === 'perfect' ? p.bonus >= (SQ.bonus > 0 ? 1 : 0) && p.combo >= 1 : p.bonus === 0 && p.combo === 0),
  'upgrade:buy': (p) => !!D.byId(D.upgrades, p.id) && isNum(p.level) && p.level >= 1,
  'flavor:buy': (p) => !!D.byId(D.flavors, p.id),
  'flavor:set': (p) => !!D.byId(D.flavors, p.id),
  'location:unlock': (p) => !!D.byId(D.locations, p.id),
  'location:set': (p) => !!D.byId(D.locations, p.id),
  'cart': (p) => isObj(p), 'recipe': (p) => isObj(p), 'price': (p) => isObj(p),
  'settings': (p) => isStr(p.key) && p.value !== undefined,
  'toast': (p) => isStr(p.text) && ['info', 'good', 'bad'].includes(p.kind) && isStr(p.icon),
  'save': (p) => isObj(p),
  'regular:new': (p) => isRegular(p.regular, true) && isCustomer(p.c) && p.c.regularId === p.regular.id && p.regular.streak === 1 && p.c.seed === p.regular.seed,
  'regular:visit': (p) => isRegular(p.regular, true) && isCustomer(p.c) && p.c.regularId === p.regular.id && p.c.kind === p.regular.kind && p.c.seed === p.regular.seed,
  'regular:streak': (p) => isRegular(p.regular, true) && isCustomer(p.c) && p.streak >= 1 && p.streak === p.regular.streak && p.mult === SS.loyaltyMult(p.streak),
  'regular:broken': (p) => isRegular(p.regular, false) && isCustomer(p.c) && BREAKS.includes(p.reason) && typeof p.shielded === 'boolean' && (p.shielded || p.regular.streak === 0),
  'regular:lost': (p) => isRegular(p.regular, false) && p.regular.strikes === 2,
  'loyalty': (p) => isCustomer(p.c) && isStr(p.c.regularId) && isNum(p.amount) && p.amount > 0 && p.mult > 1 && p.mult === p.c.mult,
  'dealer:buy': (p) => (p.kind === 'boost' ? !!D.byId(D.boosts, p.id) : p.kind === 'item' ? I5.includes(p.id) : p.kind === 'limited' && !!(D.byId(D.flavors, p.id) || {}).limited) && isNum(p.cost) && p.cost > 0 &&
    !!SS.state.dealer && SS.state.dealer.day === SS.state.day,          // only ever bought on a day Dex is in town
  'boost:on': (p) => !!D.byId(D.boosts, p.id),
  'truck:buy': (p) => isObj(p) && isObj(SS.state.truck),
  'truck:set': (p) => isObj(p),
  'truck:depart': (p) => !!D.byId(D.cities, p.from) && !!D.byId(D.cities, p.to) && p.from !== p.to && Number.isInteger(p.days) && p.days >= 1,
  'truck:arrive': (p) => !!D.byId(D.cities, p.city) && SS.state.truck.at === p.city,
  'truck:day': (p) => isTruckDay(p.result) === '',
  'custom:buy': (p) => !!lookDef(p.target, p.slot, p.id),
  'custom:set': (p) => !!D.customSlots[p.target] && D.customSlots[p.target].includes(p.slot) && p.value !== undefined,
  'groceries:incoming': (p) => isNum(p.eta) && p.eta >= 0,
  'groceries': (p) => isObj(p.items) && ITEMS.every((it) => isCount(p.items[it])) && ITEMS.filter((it) => p.items[it] > 0).length >= 2,
  // the first five minutes
  'gift': (p) => isNum(p.amount) && p.amount > 0 && p.why === 'upgrade' && SS.state.phase === 'prep' && SS.state.day === D.starter.grantDay,
  // items, rings and the Golden Bell Parade
  'parade:ready': (p) => isNum(p.until) && Sim.paradeInfo().state === 'ready' && SS.state.today.bell.cd === 0,
  'parade:missed': (p) => isObj(p) && paradeOf().state === 'missed',
  'parade:start': (p) => p.len === PA.len && Number.isInteger(p.groups) && p.groups >= PA.groups[0] && p.groups <= PA.groups[1] && Sim.paradeInfo().state === 'on',
  'parade:group': (p) => isCustomer(p.c) && p.c.group === true && p.size === p.c.qty && p.size >= PA.groupSize[0] && p.size <= PA.groupSize[1],
  'parade:serve': (p) => isCustomer(p.c) && p.c.group === true && Number.isInteger(p.size) && p.size >= PA.groupSize[0] && isNum(p.paid) && p.paid > 0,
  'parade:end': (p) => isCount(p.groups) && isCount(p.served) && p.served <= p.groups && isNum(p.bonus) && p.bonus >= 0 && (p.item === null || I5.includes(p.item)) && paradeOf().state === 'done',
  'item:get': (p) => I5.includes(p.id) && Number.isInteger(p.n) && p.n >= 1 && ['dex', 'shop', 'parade', 'swap'].includes(p.from) && SS.state.items[p.id] <= IR.maxEach,
  'item:swap': (p) => isObj(p.swap) && !!D.byId(IR.swaps, p.swap.id),
  'item:exchange': (p) => I5.includes(p.id) && p.rings === D.items5[p.id].charges && SS.state.rings[p.id] <= IR.maxRings,
  'ring:special': (p) => I5.includes(p.id) && isNum(p.len) && p.len >= 0,
  'ring:end': (p) => I5.includes(p.id),
  'greet': (p) => isNum(p.welcome) && p.welcome >= 0 && isNum(p.hours) && p.hours >= 0 && (p.welcome > 0 || p.daily !== null) &&
    (p.daily === null || (Number.isInteger(p.daily.day) && p.daily.day >= 1 && p.daily.day <= 7 && Array.isArray(p.daily.rewards) && p.daily.rewards.length === 7 &&
      p.daily.reward === p.daily.rewards[p.daily.day - 1] && p.daily.rewards.every((x, i) => isNum(x) && x >= D.daily.cash[i]))),
  'daily:claim': (p) => Number.isInteger(p.day) && p.day >= 1 && p.day <= 7 && isNum(p.amount) && p.amount >= D.daily.cash[p.day - 1] && SS.state.daily.streak === p.day,
  // the tip pot, Snatchers and the little guard dog
  'tips': (p) => isNum(p.pot) && p.pot >= 0 && isNum(p.delta) && ['tip', 'snatch', 'return', 'bank'].includes(p.reason) &&
    (p.reason === 'tip' || p.reason === 'return' ? p.delta > 0 : p.delta <= 0) && (p.reason !== 'bank' || p.pot === 0) && p.pot === SS.state.today.tipPot,
  'tips:bank': (p) => isNum(p.amount) && p.amount >= 0 && isNum(p.stolen) && p.stolen >= 0 && SS.state.phase === 'day' && SS.state.today.tipPot === 0,
  'snatcher:warn': (p) => isSnId(p) && (p.side === 1 || p.side === -1) && p.eta === SN.warn && curSnatch().id === p.id && curSnatch().phase === 'warn',
  'snatcher:sneak': (p) => isSnId(p) && curSnatch().id === p.id && curSnatch().phase === 'sneak',
  'snatcher:grab': (p) => isSnId(p) && isNum(p.loot) && p.loot > 0 && p.pot === SS.state.today.tipPot && curSnatch().phase === 'flee' && curSnatch().loot === p.loot,
  'snatcher:escape': (p) => isSnId(p) && isNum(p.loot) && p.loot > 0 && curSnatch() === null,
  'snatcher:caught': (p) => isSnId(p) && ['tap', 'close'].includes(p.by) && isNum(p.returned) && p.returned > 0 && curSnatch().phase === 'run' && curSnatch().loot === 0,
  'snatcher:chased': (p) => isSnId(p) && ['tap', 'dog', 'parade', 'close'].includes(p.by) && ['warn', 'sneak'].includes(p.phase) && curSnatch().phase === 'run' && curSnatch().loot === 0,
  'dog:miss': (p) => isSnId(p) && isDog(SS.state.dog) && curSnatch().phase === 'flee',
  'dog:adopt': (p) => isDog(SS.state.dog) && p.name === SS.state.dog.name && SS.state.dog.train === 0,
  'dog:name': (p) => isDog(SS.state.dog) && p.name === SS.state.dog.name,
  'dog:train': (p) => Number.isInteger(p.level) && p.level >= 1 && p.level <= DOG.train.length && p.level === SS.state.dog.train && p.trick === DOG.train[p.level - 1].id &&
    p.chance === DOG.success[p.level] && SS.state.dealer.trained === true,
  'dog:graduate': (p) => p.name === SS.state.dog.name && SS.state.dog.train === DOG.train.length,
  // Sour Sam and the Street Showdown
  'sam:arrive': () => SS.state.phase === 'prep' && SS.state.sam.met && !SS.state.sam.joined && SS.state.day >= SAM.firstDay && Sim.samInfo().present,
  'sam:price': (p) => isNum(p.price) && p.price > 0 && isNum(p.from) && p.from > 0 && p.from !== p.price && samNow().price === p.price && p.price === samPrice(samNow().tier, SS.state.price, SS.state.sam.ease),
  'sam:mood': (p) => SAM.moods.includes(p.mood) && samNow().mood === p.mood && Sim.samInfo().mood === p.mood,
  'sam:trick': (p) => SAM_TRICKS.includes(p.id) && samKnows(samNow().tier).includes(p.id) && (p.on === true ? p.len === SAM.tricks[p.id].len && samNow().trick.id === p.id && curSnatch() === null && SS.state.today.bell.active === 0
    : p.on === false && ['time', 'bell', 'parade', 'close'].includes(p.by) && samNow().trick === null),
  'sam:queue': (p) => isCustomer(p.c) && p.c.state === 'rival' && p.c.sam === true && ['spill', 'choice', 'jingle'].includes(p.why) && samNow().queue.includes(p.c.id) && samNow().queue.length <= SAM.queueMax &&
    !p.c.regularId && !p.c.group && p.c.kind !== 'vip' && !p.c._eager && !SS.state.today.queue.includes(p.c.id) && SS.state.today.clock < SS.DAY_LENGTH,
  'sam:sale': (p) => isNum(p.price) && p.price > 0 && p.price === Sim.samInfo().price && Number.isInteger(p.qty) && p.qty >= 1 &&
    (p.own === true ? p.c === null : p.own === undefined && isCustomer(p.c) && p.c.sam === true && p.c.samDrink === true && p.c.hasDrink === true && p.qty === p.c.qty),
  'sam:join': () => SS.state.sam.joined === true && SS.state.sam.trophy === 'you' && SS.state.phase === 'results' && SS.state.lastResult.sam.final.joined === true,
  'showdown:day': (p) => SS.state.phase === 'results' && isSamDay(SS.state.lastResult.sam) && deq(p, SS.state.lastResult.sam.week),
  'showdown:end': (p) => { const f = SS.state.lastResult.sam.final, Z = SS.state.sam; return SS.state.phase === 'results' && isObj(f) && p.n === SS.state.lastResult.sam.week.n && p.winner === f.winner && p.you === f.you && p.sam === f.sam &&
    p.wins === f.wins && p.losses === f.losses && p.prize === f.prize && Z.wins === p.wins && Z.losses === p.losses && (p.winner === 'none' ? p.prize === 0 : Z.trophy === p.winner) && Z.week.n === p.n + 1 && Z.week.days === 0 && Z.week.you === 0 && Z.week.sam === 0 &&
    (p.winner === 'you' ? Z.ease < SAM.easeMax : p.winner === 'sam' ? Z.ease >= 1 : true); }
};
const seen = {};
const phaseLog = [];
Object.keys(SPEC).forEach((name) => {
  seen[name] = 0;
  SS.on(name, (p) => {
    seen[name]++;
    let good = false;
    try { good = isObj(p) && SPEC[name](p); } catch (e) { good = false; }
    ok(good, good ? '' : 'bad payload for "' + name + '": ' + safeJSON(p));      // built only on a failure: events come by the million
    if (name === 'phase') phaseLog.push(p.from + '>' + p.to);
  });
});
function safeJSON(v) { try { return JSON.stringify(v, (k, x) => (k === 'c' && x ? { id: x.id, state: x.state, qty: x.qty, mood: x.mood, lane: x.lane, bubble: x.bubble } : x)).slice(0, 220); } catch (e) { return String(v); } }

/** no NaN / undefined anywhere in the state, nothing negative that should not be */
function scan(v, where) {
  if (v === undefined) return ok(false, 'undefined at ' + where);
  if (typeof v === 'number') return ok(isFinite(v), 'non-finite number at ' + where);
  if (!isObj(v)) return true;
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) scan(v[i], where + '[' + i + ']'); return true; }
  for (const k in v) scan(v[k], where + '.' + k);
  return true;
}
function checkState(tag) {
  const st = SS.state;
  scan(st, tag);
  ok(st.cash >= 0, tag + ': cash negative ' + st.cash);
  ITEMS.forEach((it) => ok(st.stock[it] >= 0, tag + ': stock.' + it + ' negative'));
  ok(st.reputation >= 0 && st.reputation <= 5, tag + ': reputation out of range');
  ok(PHASES.includes(st.phase), tag + ': phase');
  // regulars, boosts and Dex
  ok(Array.isArray(st.regulars) && st.regulars.length <= 12, tag + ': at most 12 regulars');
  ok(new Set(st.regulars.map((g) => g.id)).size === st.regulars.length, tag + ': duplicate regular ids');
  st.regulars.forEach((g) => {
    ok(isRegular(g, true), () => tag + ': malformed regular ' + JSON.stringify(g));
    ok(Number(g.id.slice(1)) < st.nextRegular, tag + ': nextRegular would reuse ' + g.id);
    ok(st.stats.bestStreak >= g.best, tag + ': stats.bestStreak below a regular\'s best');
  });
  ok(isCount(st.stats.bestStreak), tag + ': bestStreak');
  ok(Array.isArray(st.boosts) && st.boosts.every((id) => !!D.byId(D.boosts, id)) && new Set(st.boosts).size === st.boosts.length, tag + ': boosts');
  ok(isNum(st.boostCost) && st.boostCost >= 0 && (st.boosts.length > 0 || st.boostCost === 0), tag + ': boostCost');
  if (st.phase === 'results') ok(st.boosts.length === 0, tag + ': boosts must clear when the day ends');
  if (st.phase === 'prep' || st.phase === 'day') {
    if (st.day < 2) ok(st.dealer === null && Sim.dealerInfo().present === false, tag + ': no Dex on day 1');
    else if (st.dealer === null) {                        // a day Dex stays away
      const info = Sim.dealerInfo(), no = Sim.buyDeal('flyers', CONF);
      ok(info.present === false && info.line === '' && info.offers.length === 0 && Array.isArray(info.active), tag + ': dealerInfo on a day Dex stays away');
      ok(!no.ok && no.reason === 'Dex is not in town today.', tag + ': buyDeal on a day Dex stays away: ' + JSON.stringify(no));
    } else {
      const dl = st.dealer, info = Sim.dealerInfo();
      ok(isObj(dl) && dl.day === st.day && Array.isArray(dl.offers) && dl.offers.length <= 5 && dl.offers.filter((o) => o.kind === 'boost').length <= 3 && dl.offers.filter((o) => o.kind === 'item').length <= 1, tag + ': dealer stock');
      ok(new Set(dl.offers.map((o) => o.id)).size === dl.offers.length && dl.offers.every((o) => typeof o.sold === 'boolean' &&
        (o.kind === 'boost' ? !!D.byId(D.boosts, o.id) : o.kind === 'item' ? I5.includes(o.id) : o.kind === 'limited' && !!(D.byId(D.flavors, o.id) || {}).limited)), tag + ': dealer offers');
      ok(info.present && isStr(info.line) && info.offers.length === dl.offers.length && info.offers.every((o) => isStr(o.name) && isStr(o.desc) && isStr(o.icon) &&
        /^#[0-9A-Fa-f]{6}$/.test(o.color) && isNum(o.cost) && o.cost > 0 && typeof o.sold === 'boolean' && typeof o.canBuy === 'boolean' &&
        typeof o.reason === 'string' && o.canBuy === (o.reason === '')), tag + ': dealerInfo shape');
    }
  }
  // food truck, looks, Mom
  const T = st.truck;
  ok(T === null || (isObj(T) && !!D.byId(D.cities, T.at) && typeof T.open === 'boolean' && isNum(T.price) && T.price >= D.price.min && T.price <= D.price.max &&
    isCount(T.daysAt) && Array.isArray(T.visited) && T.visited.includes(T.at) && T.visited.every((id) => !!D.byId(D.cities, id)) && new Set(T.visited).size === T.visited.length &&
    (T.route === null || (T.route.from === T.at && T.route.to !== T.at && !!D.byId(D.cities, T.route.to) && Number.isInteger(T.route.left) && T.route.left >= 1 && T.route.left <= T.route.total && T.route.fuel >= 0)) &&
    ['days', 'cups'].every((k) => isCount(T.total[k])) && isNum(T.total.revenue) && isNum(T.total.costs) && isNum(T.total.profit)), () => tag + ': truck ' + JSON.stringify(T));
  const C = st.custom;
  ok(isObj(C) && Array.isArray(C.owned) && C.owned.every((k) => { const p = k.split('.'); const d = lookDef(p[0], p[1], p[2]); return !!d && d.cost > 0; }) &&
    ['stand', 'truck'].every((t) => D.customSlots[t].every((slot) => {
      const v = C[t][slot], has = (id) => !!lookDef(t, slot, id) && (!(lookDef(t, slot, id).cost > 0) || C.owned.includes(t + '.' + slot + '.' + id));
      if (slot === 'name') return typeof v === 'string' && /^[A-Z0-9 &'!.\-]+$/.test(v) && v === v.trim() && v.length <= D.custom.nameMax[t];
      if (slot === 'decor') return Array.isArray(v) && v.length <= 4 && new Set(v).size === v.length && v.every(has);
      return has(v);
    })), () => tag + ': custom ' + JSON.stringify(C));
  ok(isCount(st.groceriesLast) && st.groceriesLast <= st.day, tag + ': groceriesLast');
  // franchise, chapter 2 and the squeeze
  const F = st.franchise;
  ok(isObj(F) && isCount(F.level) && typeof F.ch2 === 'boolean' && isCount(F.zest) && isCount(F.zestTotal) && F.zest <= F.zestTotal &&
    isObj(F.perks) && Object.keys(F.perks).length === D.perks.length && D.perks.every((p) => Number.isInteger(F.perks[p.id]) && F.perks[p.id] >= 0 && F.perks[p.id] <= p.max) &&
    isObj(F.career) && isNum(F.career.earnings) && F.career.earnings >= 0 && ['cups', 'days', 'perfect'].every((k) => isCount(F.career[k])) &&
    Array.isArray(F.history) && F.history.length <= D.franchise.historyMax && F.history.every((h) => isCount(h.n) && h.n >= 1 && isCount(h.day) && isNum(h.earnings) && isCount(h.cups) && isCount(h.zest)), () => tag + ': franchise ' + JSON.stringify(F));
  ok(isCount(st.stats.perfect), tag + ': stats.perfect');
  // the first five minutes
  ok(['bells', 'tipsTaken', 'bestParade'].every((k) => isCount(st.stats[k])), () => tag + ': starter stats ' + JSON.stringify(st.stats));
  ok(isObj(st.items) && isObj(st.rings) && Object.keys(st.items).length === I5.length && Object.keys(st.rings).length === I5.length &&
    I5.every((id) => isCount(st.items[id]) && st.items[id] <= IR.maxEach && isCount(st.rings[id]) && st.rings[id] <= IR.maxRings), () => tag + ': items / rings ' + JSON.stringify([st.items, st.rings]));
  ok(isNum(st.seen) && st.seen >= 0 && isObj(st.daily) && (st.daily.last === '' || /^\d{4}-\d\d-\d\d$/.test(st.daily.last)) && isCount(st.daily.streak) && st.daily.streak <= 7, tag + ': seen / daily');
  const di = Sim.dailyInfo();
  ok(typeof di.pending === 'boolean' && Number.isInteger(di.day) && di.day >= (di.pending ? 1 : 0) && di.day <= 7 && di.rewards.length === 7 && di.rewards.every((x, i) => isNum(x) && x >= D.daily.cash[i]) &&
    di.reward === (di.day ? di.rewards[di.day - 1] : 0) && di.streak === st.daily.streak, () => tag + ': dailyInfo ' + JSON.stringify(di));
  const PD = st.today && st.today.parade, pa = Sim.paradeInfo();
  ok(pa === null ? !(st.phase === 'day' && PD)
    : st.phase === 'day' && PARADE_STATES.includes(pa.state) && pa.state === PD.state && pa.at === PD.at && isNum(pa.left) && pa.left >= 0 && pa.groups === PD.sizes.length &&
      isCount(pa.served) && pa.served <= pa.groups && isNum(pa.bonus) && pa.bonus >= 0 && (pa.state === 'on' || pa.state === 'done' ? true : pa.served === 0 && pa.bonus === 0), () => tag + ': paradeInfo ' + JSON.stringify(pa));
  if (st.phase === 'day') ok(st.day >= PA.firstDay ? isObj(PD) : PD === null, tag + ': a golden bell every day from day ' + PA.firstDay);
  ok(F.ch2 || st.milestonesDone.every((id) => !D.byId(D.milestones, id).chapter), tag + ': a chapter-2 goal done while chapter 2 is locked');
  ok(!st.milestonesDone.includes(D.milestones.find((m) => m.final).id) || F.ch2, tag + ': mogul done but chapter 2 locked');
  const fi = Sim.franchiseInfo();
  ok(fi.ready === ((st.phase === 'prep' || st.phase === 'results') && st.milestonesDone.includes('mogul')) && fi.number === F.level + 1 &&
    fi.career.earnings === r2(F.career.earnings + st.lifetimeEarnings) && fi.career.perfect === F.career.perfect + st.stats.perfect &&
    fi.zestNow === (st.milestonesDone.includes('mogul') ? Math.floor(D.franchise.zestK * Math.sqrt(st.lifetimeEarnings / D.franchise.zestPer) + 1e-9) : 0), () => tag + ': franchiseInfo ' + JSON.stringify(fi));
  const sqi = Sim.squeezeInfo();
  ok(sqi === null ? !(st.phase === 'day' && st.today.squeeze && st.today.pitcher.brew !== null)
    : st.phase === 'day' && st.today.pitcher.brew !== null && isNum(sqi.pos) && sqi.pos >= 0 && sqi.pos <= 1 && isCount(sqi.combo) && typeof sqi.judged === 'boolean' &&
      (sqi.judged ? GRADES.includes(sqi.grade) : sqi.grade === null) && sqi.perfect[0] < sqi.perfect[1] && sqi.good[0] <= sqi.perfect[0] && sqi.good[1] >= sqi.perfect[1], () => tag + ': squeezeInfo ' + JSON.stringify(sqi));
  // the Squeezer, the dog and its lessons
  ok(st.settings.squeezer === 'female' || st.settings.squeezer === 'male', tag + ': settings.squeezer ' + st.settings.squeezer);
  const dog = st.dog, dgi = Sim.dogInfo(), tr = Sim.dealerInfo().training;
  ok(dog === null || isDog(dog), () => tag + ': dog ' + JSON.stringify(dog));
  ok(dgi.owned === !!dog && dgi.max === DOG.train.length && dgi.cost === DOG.cost && dgi.canBuy === (dgi.reason === '') && (dog ? !dgi.canBuy && dgi.name === dog.name && dgi.train === dog.train &&
    dgi.chance === DOG.success[dog.train] && dgi.trick === (dog.train ? DOG.train[dog.train - 1].id : null) && dgi.days === dog.days && dgi.saves === dog.saves
    : dgi.name === '' && dgi.train === 0 && dgi.chance === 1 && dgi.trick === null), () => tag + ': dogInfo ' + JSON.stringify(dgi));
  ok(dog ? isObj(tr) && tr.level === dog.train && tr.max === DOG.train.length && tr.done === (dog.train === tr.max) && tr.chance === DOG.success[dog.train] &&
    (tr.done ? tr.next === null && tr.chanceNext === 0 : tr.next.id === DOG.train[dog.train].id && tr.next.cost === DOG.train[dog.train].cost && tr.chanceNext === DOG.success[dog.train + 1]) &&
    (dog.train ? tr.trick.id === DOG.train[dog.train - 1].id : tr.trick === null) && typeof tr.trainedToday === 'boolean' && tr.canTrain === (tr.reason === '') && !(tr.canTrain && (tr.done || tr.trainedToday))
    : tr === null, () => tag + ': dealerInfo().training ' + JSON.stringify(tr));
  ok(!st.dealer || st.dealer.trained === undefined || (st.dealer.trained === true && !!dog && dog.train >= 1), tag + ': dealer.trained');
  // Sour Sam: the rivalry as saved, and what samInfo() says about it
  const Z = st.sam, smi = Sim.samInfo(), tierNow = Math.min(locIdx(st.location), SAM.tiers.length - 1);
  ok(isObj(Z) && typeof Z.met === 'boolean' && typeof Z.joined === 'boolean' && (!Z.joined || (Z.met && Z.trophy === 'you')) && isCount(Z.wins) && isCount(Z.losses) && [null, 'you', 'sam'].includes(Z.trophy) &&
    isCount(Z.ease) && Z.ease <= SAM.easeMax && isObj(Z.week) && Number.isInteger(Z.week.n) && Z.week.n >= 1 && isCount(Z.week.days) && Z.week.days < SAM.week && isCount(Z.week.you) && isCount(Z.week.sam) &&
    isCount(Z.week.top) && Z.week.top <= Z.week.days && Object.keys(Z).length === 7 && Object.keys(Z.week).length === 5, () => tag + ': state.sam ' + JSON.stringify(Z));
  const hisDay = st.today ? st.today.sam : null, onStreet = st.phase === 'day' ? !!hisDay : st.phase !== 'title' && Z.met && !Z.joined;
  ok(isObj(smi) && smi.present === onStreet && smi.joined === Z.joined && smi.met === Z.met && smi.tier === (hisDay ? hisDay.tier : tierNow) && isNum(smi.price) && isNum(smi.list) &&
    (onStreet ? smi.price > 0 && smi.list === (hisDay ? hisDay.price : samPrice(tierNow, st.price, Z.ease)) && smi.price <= smi.list && smi.prize === SAM.tiers[smi.tier].prize && deq(smi.tricks, samKnows(smi.tier))
      : smi.price === 0 && smi.list === 0 && smi.prize === 0 && smi.tricks.length === 0 && smi.doing === (Z.joined ? 'helping' : 'away')) &&
    SAM.moods.includes(smi.mood) && (smi.mood === 'happy') === Z.joined && SAM_DOING.includes(smi.doing) && typeof smi.resting === 'boolean' && typeof smi.sale === 'boolean' &&
    (smi.trick === null || (hisDay && smi.trick.id === hisDay.trick.id)) && smi.queue === (hisDay ? hisDay.queue.length : 0) && smi.cups === (hisDay ? hisDay.cups : 0) && smi.served === (hisDay ? hisDay.served : 0) &&
    isObj(smi.week) && smi.week.n === Z.week.n && smi.week.day === Z.week.days && smi.week.left === SAM.week - Z.week.days && smi.week.you === Z.week.you + (hisDay ? st.today.sold : 0) &&
    smi.week.sam === Z.week.sam + (hisDay ? hisDay.cups : 0) && smi.wins === Z.wins && smi.losses === Z.losses && smi.trophy === Z.trophy && smi.ease === Z.ease &&
    smi.arrives === (Z.met ? 0 : Math.max(SAM.firstDay, st.day + 1)), () => tag + ': samInfo ' + JSON.stringify(smi));
  ok(Sim.serveTime() === Sim.TUNE.serve / (1 + Sim.TUNE.helper * st.upgrades.helper + (Z.joined ? SAM.helper : 0)) / (1 + D.byId(D.perks, 'crew').per * st.franchise.perks.crew), tag + ': serveTime with Sam ' + (Z.joined ? 'helping' : 'away'));
  ok((st.phase === 'day') === !!st.today, tag + ': today must exist only during the day');
  ok(st.phase === 'day' || Sim.snatcherInfo() === null, tag + ': snatcherInfo outside the day');
  const td = st.today;
  if (!td) return;
  // the tip pot and the Snatchers: every cent of today's tips is in the pot, in a Snatcher's paws or gone
  const S = td.snatch, sc = S && S.cur, si = Sim.snatcherInfo();
  ok(isNum(td.tipPot) && td.tipPot >= 0 && isNum(td.tipsStolen) && td.tipsStolen >= 0 && isNum(td.tipsEarned), tag + ': tip pot ' + td.tipPot + ' / stolen ' + td.tipsStolen);
  ok(r2(td.tipPot + (sc ? sc.loot : 0) + td.tipsStolen) === r2(td.tipsEarned), () => tag + ': the pot does not add up: ' + JSON.stringify([td.tipPot, sc && sc.loot, td.tipsStolen, td.tipsEarned]));
  ok(td.tipsStolen + (sc ? sc.loot : 0) <= SN.maxLoss * td.tipsEarned + 0.0051, tag + ': Snatchers hold more than ' + SN.maxLoss + ' of today\'s tips');
  ok(st.day < SN.firstDay ? S === null : isObj(S) && Array.isArray(S.plan) && S.plan.length <= 2 && isCount(S.done) && S.done <= S.plan.length &&
    S.plan.every((r) => isNum(r.at) && r.at >= 0 && r.at <= SN.window[1] * SS.DAY_LENGTH && SN_KINDS.includes(r.kind) && (r.side === 1 || r.side === -1) &&
      (SN.kinds[r.kind].fromLoc || 0) <= D.locations.findIndex((l) => l.id === st.location)), () => tag + ': today.snatch ' + JSON.stringify(S));
  ok(!sc || (Number.isInteger(sc.id) && SN_KINDS.includes(sc.kind) && (sc.side === 1 || sc.side === -1) && SN_PHASES.includes(sc.phase) && isNum(sc.t) && sc.t >= 0 &&
    sc.p >= 0 && sc.p <= 1 && isNum(sc.x) && isNum(sc.loot) && sc.loot >= 0 && (sc.phase === 'flee' ? sc.loot > 0 : sc.loot === 0) && sc.flies === !!SN.kinds[sc.kind].flies), () => tag + ': snatcher ' + JSON.stringify(sc));
  ok(sc ? isObj(si) && si.id === sc.id && si.kind === sc.kind && si.phase === sc.phase && si.x === sc.x && si.p === sc.p && si.side === sc.side && si.loot === sc.loot &&
    si.flies === sc.flies && si.tappable === (sc.phase !== 'run') : si === null, () => tag + ': snatcherInfo ' + JSON.stringify(si));
  // today's Sam: his line is real people, never more than fit, never a regular, the critic, a parade group or an opening customer
  const SD = td.sam, PS = td.parade;
  if (SD) {
    const T = SAM.tiers[SD.tier], knows = samKnows(SD.tier);
    ok(SD.tier === tierNow && SD.price === r2(r05(SD.price)) && SD.price > 0 && Array.isArray(SD.queue) && SD.queue.length <= SAM.queueMax && new Set(SD.queue).size === SD.queue.length &&
      (SD.serving === null || (SD.serving.id === SD.queue[0] && SD.serving.p >= 0 && SD.serving.p <= 1)) && isCount(SD.cups) && isCount(SD.served) && SD.cups >= SD.served + SD.ownSold + SD.stuntCups &&
      isCount(SD.own) && isCount(SD.ownSold) && SD.ownSold <= SD.own && isCount(SD.stuntCups) && SD.own <= Math.ceil(T.par * 1.3 * SAM.own[1]) &&
      (st.sam.ease < SAM.easeMax || (SD.ownSold === 0 && SD.stuntCups === 0)) &&
      SD.served <= Math.ceil(T.cap * (SD.sale ? SAM.sale.trade : 1)) && SAM.moods.includes(SD.mood) && isNum(SD.shockT) && SD.shockT >= 0 && SD.shockT <= SAM.shock &&
      (SD.mood === 'shocked') === (SD.shockT > 0) && typeof SD.sale === 'boolean' && SD.sale === !!(st.event && st.event.id === 'rival') && typeof SD.shut === 'boolean' && (!SD.shut || (SD.queue.length === 0 && SD.trick === null)) &&
      (SD.want === null || (isNum(SD.want.price) && SD.want.price !== SD.price && isNum(SD.want.at) && SD.want.at >= SD.lastChange + SAM.reactGap - 1e-9)) &&
      Array.isArray(SD.stunts) && SD.stunts.length <= Math.min(SAM.stunts.max, knows.length) && SD.stunts.every((s, i) => knows.includes(s.id) && isNum(s.at) && s.at >= SAM.stunts.window[0] * SS.DAY_LENGTH - 0.06 &&
        s.at <= SAM.stunts.window[1] * SS.DAY_LENGTH + 0.06 && (!i || s.at >= SD.stunts[i - 1].at + SAM.stunts.gap * SS.DAY_LENGTH - 0.11)) &&
      (SD.trick === null || (knows.includes(SD.trick.id) && SD.trick.left > 0 && SD.trick.left <= SAM.tricks[SD.trick.id].len)), () => tag + ': today.sam ' + JSON.stringify(SD));
    ok(!(SD.trick && ((td.snatch && td.snatch.cur) || (PS && (PS.state === 'ready' || PS.state === 'on')))), tag + ': one of Sam\'s stunts shares the street with a Snatcher or the parade');
    ok(Sim.samInfo().price === (SD.trick && SD.trick.id === 'sale' ? Math.max(0.05, r2(r05(SD.price * SAM.tricks.sale.price))) : SD.price), tag + ': his sign ' + Sim.samInfo().price + ' against his list price ' + SD.price);
  }
  td.customers.forEach((c) => {
    if (c.state === 'rival') ok(!!SD && SD.queue.includes(c.id) && c.sam === true && !c.regularId && !c.group && c.kind !== 'vip' && !c._eager && !td.queue.includes(c.id), () => tag + ': ' + safeJSON({ c }) + ' should not be at Sam\'s');
    else ok(!c.sam ? !c.samDrink && !(SD && SD.queue.includes(c.id)) : c.state === 'leave' && c.samDrink === c.hasDrink, () => tag + ': a customer of Sam\'s is back on your side: ' + safeJSON({ c }) + ' ' + c.sam + ' ' + c.samDrink);
  });
  const ids = new Set(td.customers.map((c) => c.id));
  ok(ids.size === td.customers.length, tag + ': duplicate customer ids');
  ok(td.customers.length <= 80, tag + ': crowd over the cap (' + td.customers.length + ')');
  td.queue.forEach((id, i) => {
    const c = td.customers.find((x) => x.id === id);
    if (ok(!!c, tag + ': queue id ' + id + ' has no customer')) ok(c.state === 'queue' || c.state === 'order', tag + ': queued customer in state ' + c.state + ' at slot ' + i);
  });
  td.customers.forEach((c) => {
    ok(isCustomer(c), () => tag + ': malformed customer ' + safeJSON({ c }));
    if (c.state === 'queue' || c.state === 'order') ok(td.queue.includes(c.id), tag + ': ' + c.state + ' customer missing from queue');
    if (c.state === 'order') ok(td.queue[0] === c.id, tag + ': order customer not at the front');
  });
  ok(td.serving === null || (ids.has(td.serving.id) && td.serving.p >= 0 && td.serving.p <= 1 && td.queue[0] === td.serving.id), tag + ': serving is inconsistent');
  ok(td.pitcher.cups >= 0 && td.pitcher.cups <= td.pitcher.max + Math.ceil(td.pitcher.max * (SQ.bonus + SQ.comboMax * SQ.comboStep)) &&      // a perfect squeeze overfills it
    (td.pitcher.brew === null || (td.pitcher.brew >= 0 && td.pitcher.brew <= 1.2)), tag + ': pitcher');
  ok(td.squeeze === null || (isObj(td.squeeze) && td.pitcher.brew !== null && isNum(td.squeeze.t0) && td.squeeze.t0 <= td.clock && typeof td.squeeze.judged === 'boolean' && isCount(td.squeeze.bonus)), tag + ': today.squeeze');
  ok(td.t >= 0 && td.t <= 1 && td.clock >= 0 && td.clock <= SS.DAY_LENGTH + 1e-6, tag + ': clock');
  ok(td.bell.cd >= 0 && td.bell.active >= 0, tag + ': bell');
  ok(td.tips.every(isTip), tag + ': tips');
  ok(td.hourly.length === 9 && isWx(td.weatherNow), tag + ': hourly / weatherNow');
  const g = td.groceries;
  ok(g === null || (isNum(g.at) && isNum(g.eta) && typeof g.done === 'boolean' && ITEMS.every((it) => isCount(g.items[it]))), tag + ': today.groceries');
}

/* ---------------------------------------------------------------- *
 * Bots
 * ---------------------------------------------------------------- */
function naiveBot(price) {
  return {
    name: price > 2 ? 'greedy' : 'naive', log: {},
    prep(st) {
      Sim.setPrice(price);                  // and takes the cart the morning fills in, as it is
      if (!Sim.canStartDay().ok) {          // short of cash: buy only what is actually missing
        ITEMS.forEach((it) => Sim.setCart(it, 0));
        for (let i = 0; i < 4 && !Sim.canStartDay().ok; i++) { const it = Sim.prepInfo().limiting; Sim.setCart(it, st.cart[it] + 1); }
      }
    },
    tick() {}
  };
}

/** opts.tap false = never taps a Snatcher; opts.dog = adopts the little guard dog and buys every lesson as early as it can */
function competentBot(opts) {
  const tap = !opts || opts.tap !== false, wantDog = !!(opts && opts.dog);
  const log = { firstUpgrade: null, canAfford: null, loc: {}, mogul: null, deals: {}, dog: null, grad: null };
  let polishFloor = 0, golden = false;
  let tapAcc = 0, boost = 1;
  const wxPull = (type) => D.weather[type].traffic * D.weather[type].thirst;
  const FLOW = ['pitcher', 'juicer', 'helper', 'speaker', 'awning'];      // things that move the line
  function cheapest(st, only) {
    let best = null;
    D.upgrades.forEach((u) => {
      if (only && !only.includes(u.id)) return;
      const info = Sim.upgradeInfo(u.id);
      if (info.next && (!best || info.next.cost < best.cost)) best = { id: u.id, cost: info.next.cost };
    });
    return best;
  }
  function shop(st) {
    const lr = st.lastResult;
    const reserve = Math.max(10, (lr ? lr.ingredientCost : 8) * 1.3) + Sim.rent();
    const idx = D.locations.findIndex((l) => l.id === st.location), next = D.locations[idx + 1];
    let saving = false;
    if (next && st.reputation >= next.repReq) {
      const from = D.locations[idx];
      if (st.cash >= next.unlockCost + next.rent + reserve * 1.5 && Sim.unlockLocation(next.id).ok && Sim.setLocation(next.id).ok) {
        log.loc[next.id] = st.day;
        Sim.setPrice(st.price * Math.pow(next.wtp / from.wtp, 0.9));
        boost = next.traffic / from.traffic;
      } else saving = true;                 // the next spot is within reach: put money aside for it
    }
    const jammed = !!lr && lr.people.wait + lr.people.quit > lr.people.served * 0.4;
    const cap = saving ? Math.max(30, next.unlockCost * 0.15) : Infinity;
    const any = cheapest(st, null);
    if (log.canAfford === null && any && st.cash - reserve >= any.cost) log.canAfford = st.day;
    for (const f of D.flavors) {
      const info = Sim.flavorInfo(f.id), old = D.byId(D.flavors, st.flavor);
      if (!info.owned && info.canBuy && f.cost <= Math.min(cap, (st.cash - reserve) * 0.6) && Sim.buyFlavor(f.id).ok) Sim.setPrice(st.price * (1 + f.wtp) / (1 + old.wtp));
    }
    for (let guard = 0; guard < (saving ? 1 : 30); guard++) {
      const best = (jammed && cheapest(st, FLOW)) || cheapest(st, null);
      if (!best || best.cost > Math.min(cap, (st.cash - reserve) * 0.8) || !Sim.buyUpgrade(best.id).ok) break;
      if (log.firstUpgrade === null) log.firstUpgrade = st.day;
    }
    if (wantDog) {                                    // like every purchase here: never with the money for today's supplies and rent
      const school = st.dog && Sim.dealerInfo().training;
      if (!st.dog && Sim.dogInfo().canBuy && st.cash - DOG.cost >= reserve && Sim.buyDog('', CONF).ok) log.dog = st.day;
      else if (school && school.canTrain && st.cash - school.next.cost >= reserve && Sim.trainDog(CONF).ok && st.dog.train === DOG.train.length) log.grad = st.day;
    }
    // Dex: a boost when it should pay for itself, a limited flavor when it beats the one we pour
    const deal = Sim.dealerInfo();
    if (!deal.present) return;
    const recent = st.history.slice(-3), profit = recent.length ? avg(recent.map((h) => h.profit)) : 10;
    const fine = wxPull(st.forecast.type) >= 0.6, streak = Math.max(0, ...st.regulars.map((g) => g.streak));
    const spare = !!lr && lr.people.wait + lr.people.quit < lr.people.served * 0.1;              // the line kept up yesterday
    const shaky = !!lr && lr.regulars.some((g) => g.outcome !== 'streak' && g.outcome !== 'new' && g.outcome !== 'closed' && g.outcome !== 'away');
    for (const o of deal.offers) {
      if (!o.canBuy || o.kind === 'item' || st.cash - o.cost < reserve) continue;      // items: their own tests
      const fl = D.byId(D.flavors, o.id), cur = D.byId(D.flavors, st.flavor);
      const want = o.kind === 'limited' ? fl.wtp > cur.wtp && o.cost <= Math.min(cap, (st.cash - reserve) * 0.5)
        : o.id === 'golden' ? fine && o.cost <= profit * 0.2
          : o.id === 'flyers' ? fine && spare && o.cost <= profit * 0.15
            : o.id === 'shield' ? streak >= 6 && shaky && o.cost <= profit * 0.15
              : o.id === 'hype' ? st.regulars.length >= 6 && o.cost <= profit * 0.12 : false;
      if (!want || !Sim.buyDeal(o.id, CONF).ok) continue;
      log.deals[o.id] = (log.deals[o.id] || 0) + 1;
      if (o.kind === 'limited') Sim.setPrice(st.price * (1 + fl.wtp) / (1 + cur.wtp));
      if (o.id === 'golden') { Sim.setPrice(st.price * 1.2); golden = true; }
    }
  }
  return {
    name: 'competent', log,
    prep(st) {
      const lr = st.lastResult && st.lastResult.day === st.day - 1 ? st.lastResult : null, r = st.recipe;
      boost = 1;
      if (golden) { Sim.setPrice(st.price / 1.2); golden = false; }      // yesterday's Golden Lemons price was a one-off
      shop(st);
      if (lr) {
        const a = lr.advice;               // the results screen says what to change
        if (/one less lemon/.test(a)) Sim.setRecipe('lemons', r.lemons - 1);
        if (/add a lemon/.test(a)) Sim.setRecipe('lemons', r.lemons + 1);
        if (/add a scoop of sugar/.test(a)) Sim.setRecipe('sugar', r.sugar + 1);
        if (/scoop of sugar out/.test(a)) Sim.setRecipe('sugar', r.sugar - 1);
        // endgame: once the big goal is done, chase five stars by giving people a better deal
        const polishing = st.won && !st.milestonesDone.includes('rep5');
        if (polishing) {
          if (!polishFloor) polishFloor = st.price * 0.55;
          if (lr.topFeedback === 'pricey') Sim.setPrice(st.price * 0.9);
          else if (lr.satisfaction < 0.9 && lr.topFeedback !== 'quiet') Sim.setPrice(Math.max(polishFloor, st.price * 0.95));
        } else {
          switch (lr.topFeedback) {
            case 'pricey': Sim.setPrice(st.price * 0.9); break;
            case 'cheap': Sim.setPrice(st.price * 1.12); break;
            case 'great': Sim.setPrice(st.price * 1.05); break;
            case 'slow': Sim.setPrice(st.price * (lr.people.wait > lr.people.served * 1.5 ? 1.18 : 1.08)); break;
          }
        }
      }
      // dress the drink for the weather: nobody wants a warm cup in a heat wave or a slushie in the rain
      Sim.setRecipe('ice', st.forecast.type === 'heatwave' ? 3 : 2);     // forecasts miss sometimes: stay near the middle
      let want = 26;
      if (lr) {
        want = Math.max(20, (lr.cups + lr.people.soldout + 0.5 * lr.people.wait) * 1.25 + 6);
        want *= SS.clamp(wxPull(st.forecast.type) / wxPull(lr.weather.type), 0.45, 2.2) * boost;
        if (wxPull(st.forecast.type) >= 0.6) want = Math.max(want, 0.9 * st.stats.bestCups * (st.history.length && st.history[st.history.length - 1].location === st.location ? 1 : 0));
      }
      const capacity = SS.DAY_LENGTH / (Sim.serveTime() + Sim.brewTime() / Sim.cupsPerPitcher()) * 1.5;
      Sim.restock(Math.min(want, capacity));
    },
    tick(st, dt) {
      const td = st.today;
      if (!td) return;
      for (let i = td.tips.length - 1; i >= 0; i--) if (td.tips[i].ttl < 6) Sim.collectTip(td.tips[i].id);
      if (td.bell.cd <= 0) Sim.ringBell();               // the golden bell too, the moment it glows (its ready sets the cooldown to 0)
      if (td.pitcher.brew !== null) { tapAcc += dt; if (tapAcc >= 0.5) { tapAcc = 0; Sim.tapStand(); } }
      // a Snatcher is tapped like a coin: every other one at once, the rest in the getaway, so both ways are played (nothing is ever lost)
      const sn = tap && Sim.snatcherInfo();
      if (sn && sn.tappable && ((st.day + sn.id) % 2 || sn.phase === 'flee')) ok(Sim.tapSnatcher(sn.id).ok, 'the bot\'s tap on a ' + sn.phase + ' Snatcher was refused');
    },
    after(st) {
      if (log.mogul === null && st.won) log.mogul = st.day;
    }
  };
}

/* ---------------------------------------------------------------- *
 * One full game
 * ---------------------------------------------------------------- */
const DTS = [1 / 30, 1 / 30, 1 / 60, 0.1, 0, 1 / 30, 0.05, 1 / 30];

function roundTrip(tag) {
  const before = JSON.parse(JSON.stringify(SS.state));
  ok(Sim.hasSave(), tag + ': hasSave() false after a save');
  const sum = Sim.saveSummary();
  ok(isObj(sum) && sum.day === before.day && sum.cash === before.cash && sum.location === before.location && isNum(sum.reputation), tag + ': saveSummary is off');
  SS.state = null;                       // wipe memory, as a page reload would
  Sim.init();
  ok(SS.state.phase === 'title', tag + ': init() must land on the title');
  ok(Sim.continueGame() === true, tag + ': continueGame() failed');
  const after = JSON.parse(JSON.stringify(SS.state));
  try { require('assert').deepStrictEqual(after, before); checks++; } catch (e) { ok(false, tag + ': save -> load changed the state: ' + String(e.message).slice(0, 300)); }
}

/* what happened to regulars, per bot (for the balance report) */
let regTally = null;
const tally = (k) => { if (regTally) regTally[k] = (regTally[k] || 0) + 1; };
SS.on('regular:new', () => tally('new'));
SS.on('regular:visit', () => tally('visit'));
SS.on('regular:streak', () => tally('streak'));
SS.on('regular:broken', (p) => tally(p.shielded ? 'saved' : p.reason));
SS.on('regular:lost', () => tally('lost'));
/* a new regular's name fits the face the art gives that seed (DATA.regularNameFits), unless every fitting name of the kind is taken */
let regNames = null;
const faceOf = (seed) => (SS.hash((seed | 0) * 37 + 10) < 0.5 ? 'f' : 'm');          // lookOf() in js/actors-people.js flips this coin
const nameFits = (kind, name, face) => { const t = D.regularNameFits[kind][D.regularNames[kind].indexOf(name)]; return t === face || t === 'a'; };
SS.on('regular:new', (p) => {
  const g = p.regular, taken = SS.state.regulars.filter((x) => x !== g).map((x) => x.name);
  if (regNames) regNames.push(g.name);
  if (!D.regularNameFits) return;                  // switched off by the test below
  ok(nameFits(g.kind, g.name, faceOf(g.seed)) || !D.regularNames[g.kind].some((n) => !taken.includes(n) && nameFits(g.kind, n, faceOf(g.seed))),
    () => 'a new regular got a name that does not fit the face while one that fits was free: ' + g.name + ' (' + g.kind + ', ' + faceOf(g.seed) + ')');
});

/* goals paid by finalize (between 'day:end' and its save) waited for the results; starter goals never should */
let nightPay = false;
SS.on('day:end', () => { nightPay = true; });
SS.on('save', () => { nightPay = false; });

/* Sour Sam's customers are his: once someone heads for his line they never join yours, buy from you, review you or become a regular; a turned-away
 * customer is counted and announced exactly as before, whether or not they then try Sam */
['customer:join', 'pour', 'sale', 'review', 'regular:new', 'customer:quit'].forEach((name) => SS.on(name, (p) => ok(!p.c.sam, () => '"' + name + '" for a customer who went to Sam: ' + safeJSON(p))));
let samLog = null;
SS.on('day:start', () => { const S = SS.state.today.sam; samLog = { qty: 0, n: 0, own: 0, plan: S ? S.own : 0, ownSold: 0, stunt: 0, timed: 0, why: { spill: 0, choice: 0, jingle: 0 }, balks: { pricey: 0, wait: 0, soldout: 0 }, joins: 0, tricks: 0, bells: 0 }; });
SS.on('customer:balk', (p) => { if (samLog) samLog.balks[p.reason]++; });
SS.on('customer:join', () => { if (samLog) samLog.joins++; });
SS.on('sam:sale', (p) => {
  const S = SS.state.today.sam;
  samLog.qty += p.qty; if (p.own) samLog.own += p.qty; else samLog.n++;
  samLog.ownSold = S.ownSold; samLog.stunt = S.stuntCups;
  ok(S.cups === samLog.qty && S.served === samLog.n, 'Sam\'s cups are not the sum of his sales');
});
SS.on('sam:trick', (p) => { if (samLog && !p.on && p.by === 'time') samLog.timed++; });
/* closing time settles a Snatcher: nothing is grabbed and nobody gets away once the clock has run out */
['snatcher:grab', 'snatcher:escape'].forEach((name) => SS.on(name, () => ok(SS.state.today.clock < SS.DAY_LENGTH, '"' + name + '" after closing time')));
SS.on('sam:queue', (p) => {
  samLog.why[p.why]++;
  const td = SS.state.today, tr = td.sam.trick;
  if (p.why === 'jingle') ok(!!tr && tr.id === 'jingle', 'a walker who was not thirsty went to Sam with no jingle playing');
  if (p.why === 'choice') ok(td.bell.active === 0, 'Sam took a walker by choice while your bell was ringing');
  ok(Sim.samInfo().price <= Math.max(p.c._wtp, p.c._samWtp || 0) + 1e-9, () => 'a walker went to Sam who cannot afford him: ' + Sim.samInfo().price + ' ' + p.c._wtp + ' ' + p.c._samWtp);
});
SS.on('sam:trick', (p) => {
  const td = SS.state.today, P = td.parade, g = td.groceries;
  if (!p.on) { if (p.by === 'bell') samLog.bells++; return; }
  samLog.tricks++;
  ok(!(P && (P.state === 'ready' || P.state === 'on')) && !(g && !g.done && td.clock >= g.at - g.eta) && td.clock < SS.DAY_LENGTH, 'a stunt started on a street that was taken');
});

/* the pot: tip money reaches cash once, at closing, and it is exactly what the result calls tips; a Snatcher only comes to a free street */
let bank = null, warns = 0;
SS.on('day:start', () => { bank = null; warns = 0; });
SS.on('tips:bank', (p) => { ok(bank === null, 'the pot was banked twice in one day'); bank = { amount: p.amount, stolen: p.stolen, paid: false }; });
SS.on('cash', (p) => {
  if (p.reason !== 'tip') return;
  ok(!!bank && !bank.paid && p.delta === bank.amount && p.delta > 0, 'tip money reached cash outside the closing-time bank: ' + JSON.stringify(p));
  if (bank) bank.paid = true;
});
SS.on('day:end', (p) => {
  ok(!!bank && (bank.paid || bank.amount === 0) && p.result.tips === bank.amount && p.result.tipsStolen === bank.stolen, 'DayResult tips do not match the bank: ' + JSON.stringify([bank, p.result.tips, p.result.tipsStolen]));
  bank = null;
});
SS.on('snatcher:warn', () => {
  const st = SS.state, td = st.today, P = td.parade, g = td.groceries;
  warns++;
  const row = td.snatch.plan[td.snatch.done - 1] || {}, K = SN.kinds[td.snatch.cur.kind], floor = isNum(row.minPot) ? row.minPot : SN.minPot;
  ok(!(P && (P.state === 'ready' || P.state === 'on')) && !(g && !g.done && td.clock >= g.at - g.eta) && td.clock < SS.DAY_LENGTH && td.t <= SN.giveUp + 1e-9 &&
    td.clock + SN.warn + SN.enter / K.speed * (1 + 1 / SN.flee) <= SS.DAY_LENGTH + 1e-6,
    () => 'a Snatcher showed up on a street that was taken, or too late to get away before closing: ' + JSON.stringify([P && P.state, g && [g.at, g.done], td.clock, st.settings.speed]));
  ok(td.tipPot + 1e-9 >= floor * st.price && r2(SN.maxLoss * td.tipsEarned - td.tipsStolen) >= SN.minLoot && (floor === SN.minPot || (floor === SN.first.minPot && st.day === SN.first.day && st.franchise.level === 0)),
    'a Snatcher came for a pot not worth the trip: ' + td.tipPot + ' at ' + st.price);
});

function playGame(seed, bot, days) {
  disk.clear();
  regTally = {};
  const names = regNames = [];
  const paid = [], onGoal = SS.on('milestone', (p) => paid.push([p.id, nightPay]));
  Sim.init();
  ok(SS.state.phase === 'title' && !Sim.hasSave(), 'fresh init should be on the title with no save');
  Sim.newGame(seed);
  const st0 = SS.state;
  ok(st0.phase === 'prep' && st0.day === 1 && st0.seed === seed, 'newGame should land in prep on day 1');
  const rows = [], wk = { n: 1, days: 0, you: 0, sam: 0 };
  let joinedOn = null;
  for (let d = 1; d <= days; d++) {
    let st = SS.state;
    const tag = bot.name + '/' + seed + '/day' + d;
    if (isFinite(SAM.firstDay)) ok(st.sam.met === (d >= SAM.firstDay) && Sim.samInfo().present === (d >= SAM.firstDay && !st.sam.joined), tag + ': Sam is on the street from day ' + SAM.firstDay + ' until he joins');
    const samToday = st.sam.met && !st.sam.joined, ease0 = st.sam.ease;
    ok(st.phase === 'prep' && st.day === d, tag + ': expected prep');
    checkState(tag + ' prep');
    ok(isWx(st.forecast) && isNum(st.forecast.confidence) && st.forecast.confidence >= 0 && st.forecast.confidence <= 1, tag + ': forecast');
    ok(isEvent(st.event) && (!st.event || st.event.known === true), tag + ': morning event must be a known one');
    ITEMS.forEach((it) => ok(isNum(st.market[it]) && st.market[it] > 0, tag + ': market.' + it));
    if (st.dealer) ok(st.dealer.offers.filter((o) => o.kind === 'boost' && !o.sold).length === 3, tag + ': Dex should open with 3 different boosts');
    if (d % 9 === 2) { roundTrip(tag + ' morning'); st = SS.state; }
    const morning = { market: Object.assign({}, st.market), forecast: Object.assign({}, st.forecast), event: st.event ? st.event.id : null, dex: !!st.dealer };

    bot.prep(st);
    const info = Sim.prepInfo();
    ok(isNum(info.cost) && isNum(info.cashAfter) && info.cashAfter >= -1e-9 && isNum(info.maxCups) && isNum(info.costPerCup) && ITEMS.includes(info.limiting) && typeof info.canStart === 'boolean' && typeof info.reason === 'string', tag + ': prepInfo shape');
    ok(Sim.cartCost() <= st.cash - Sim.rent() + 1e-6 || Sim.cartCost() === 0, tag + ': cart costs more than cash allows');
    const cashBefore = st.cash, paidAtOpen = capture(['cash']);
    let ledger = st.cash, potMax = 0;
    const onCash = SS.on('cash', (p) => { ledger = r2(ledger + p.delta); });
    const first = st.franchise.level === 0 && d === SN.first.day;
    const res0 = Sim.startDay();
    paidAtOpen.stop();
    const flavorPaid = -paidAtOpen.of('cash').filter((p) => p.reason === 'flavor').reduce((a, p) => a + p.delta, 0);   // the first pitcher is mixed at opening
    if (!ok(res0 && res0.ok && st.phase === 'day', tag + ': could not start the day: ' + (res0 && res0.reason))) break;
    ok(isWx(st.weather), tag + ': weather not fixed at day start');
    morning.weather = Object.assign({}, st.weather);
    ok(Math.abs(st.cash - (cashBefore - info.cost - info.rent - flavorPaid)) < 0.011, tag + ': cart + rent were not paid correctly');

    let steps = 0;
    while (SS.state.phase === 'day') {
      const dt = DTS[steps % DTS.length];
      Sim.update(dt);
      if (SS.state.phase !== 'day') break;
      bot.tick(SS.state, dt);
      potMax = Math.max(potMax, SS.state.today.tipPot);
      if (steps % SCAN_EVERY === 0) checkState(tag + ' t=' + SS.state.today.clock.toFixed(1));
      if (++steps > 100000) { ok(false, tag + ': the day never ended'); break; }
    }
    st = SS.state;
    ok(st.phase === 'results' && st.today === null, tag + ': expected results');
    checkState(tag + ' results');
    const res = st.lastResult, bad = isResult(res);
    ok(bad === '', tag + ': DayResult ' + bad);
    ok(res.day === d && res.cashAfter === st.cash && res.repAfter === st.reputation, tag + ': DayResult does not match the state');
    // the day adds up to the cent: every change to cash was announced, the pot was banked whole, and no Snatcher broke the rules
    SS.off('cash', onCash);
    ok(ledger === st.cash, tag + ': cash ' + st.cash + ' is not the morning\'s cash plus every announced change (' + ledger + ')');
    ok(warns <= (res.location === 'street' ? 1 : 2) && (d >= SN.firstDay || warns === 0) && (morning.weather.type !== 'storm' || first || warns === 0), tag + ': ' + warns + ' Snatcher visits');
    ok(res.tipsStolen === 0 || (potMax > 0 && res.tips + res.tipsStolen > 0), tag + ': tips were stolen from an empty pot');
    // Sam's day: his cups are his sales, he never pours past his capacity, a turned-away customer is still counted, and the week is the sum of its days
    const sd = res.sam, people = res.people;
    ok(samToday ? isObj(sd) : sd === null, tag + ': DayResult.sam ' + JSON.stringify(sd));
    ok(samLog.balks.pricey === people.pricey && samLog.balks.wait === people.wait && samLog.balks.soldout === people.soldout, tag + ': a turned-away customer was not counted: ' + JSON.stringify([samLog.balks, people]));
    if (sd) {
      wk.days++; wk.you += res.cups; wk.sam += sd.cups;
      const cap = SAM.tiers[sd.tier].cap * (1 - SAM.ease.cap * ease0) * (res.event && res.event.id === 'rival' ? SAM.sale.trade : 1);
      ok(sd.cups === samLog.qty && samLog.n <= Math.ceil(cap) && sd.price === samPrice(sd.tier, st.price, ease0), tag + ': Sam sold ' + sd.cups + ' cups to ' + samLog.n + ' customers (announced ' + samLog.qty + ', capacity ' + cap + ') at ' + sd.price);
      // his own trade: fixed in the morning by the spot, the weather and the rematch ease; all of it is sold in a full day, none while he takes it easy
      const TS = SAM.tiers[sd.tier], wxS = D.weather[res.weather.type], ownBase = TS.par * wxS.traffic * (0.5 + 0.5 * wxS.thirst) * (1 - SAM.ease.cap * ease0);
      ok(ease0 >= SAM.easeMax ? samLog.plan === 0 && samLog.own === 0 : samLog.plan >= Math.floor(ownBase * SAM.own[0]) && samLog.plan <= Math.ceil(ownBase * SAM.own[1]),
        tag + ': Sam\'s own trade of ' + samLog.plan + ' cups against ' + ownBase.toFixed(1) + ' for the spot and weather (ease ' + ease0 + ')');
      ok(samLog.ownSold + samLog.stunt === samLog.own && samLog.ownSold <= samLog.plan && samLog.ownSold >= Math.floor(samLog.plan * (res.open - 0.005)) &&
        samLog.stunt === (ease0 >= SAM.easeMax ? 0 : samLog.timed * Math.round(TS.stunt * (1 - SAM.ease.cap * ease0))),
        tag + ': his own trade and stunt cups do not add up: ' + JSON.stringify(samLog));
      ok(samLog.why.spill <= people.pricey + people.wait + people.soldout && samLog.n <= samLog.why.spill + samLog.why.choice + samLog.why.jingle, tag + ': more customers at Sam\'s than walked over: ' + JSON.stringify(samLog));
      ok(samLog.why.choice <= Math.ceil(SAM.shareMax * (samLog.why.choice + samLog.joins)) + 2, tag + ': Sam took more than ' + SAM.shareMax + ' of the walkers who could buy from you: ' + samLog.why.choice + ' of ' + (samLog.why.choice + samLog.joins));
      ok(samLog.tricks <= Math.min(SAM.stunts.max, sd.tier) && (sd.tier > 0 || samLog.why.jingle === 0), tag + ': ' + samLog.tricks + ' stunts at tier ' + sd.tier);
      ok(sd.week.n === wk.n && sd.week.day === wk.days && sd.week.you === wk.you && sd.week.sam === wk.sam, tag + ': the Showdown week is not the sum of its days: ' + JSON.stringify([sd.week, wk]));
      if (sd.final) {
        ok(wk.days === SAM.week && st.sam.ease === (sd.final.winner === 'you' ? Math.max(0, ease0 - 1) : sd.final.winner === 'sam' ? Math.min(SAM.easeMax, ease0 + 1) : ease0),
          tag + ': a Showdown is ' + SAM.week + ' trading days, a loss eases the rematch and a win brings him back one step: ' + JSON.stringify([wk, ease0, st.sam.ease]));
        ok(ease0 < SAM.easeMax || sd.final.you === 0 || sd.final.winner === 'you', tag + ': after ' + SAM.easeMax + ' losses in a row a week with a cup sold must be yours: ' + JSON.stringify(sd.final));
        if (sd.final.joined) joinedOn = d;
        wk.n++; wk.days = 0; wk.you = 0; wk.sam = 0;
      }
    } else ok(samLog.n === 0 && samLog.why.spill + samLog.why.choice + samLog.why.jingle === 0, tag + ': Sam sold on a day he was not there');
    ok(st.history.length <= 30 && st.history[st.history.length - 1].day === d, tag + ': history');
    if (bot.after) bot.after(st);
    rows.push(Object.assign(morning, { cups: res.cups, profit: res.profit, cash: st.cash, rep: st.reputation, top: res.topFeedback, loc: res.location, price: st.price, served: res.people.served,
      revenue: res.revenue, loyalty: res.loyalty, boostCost: res.boostCost, regs: st.regulars.length, best: st.stats.bestStreak, tips: res.tips, stolen: res.tipsStolen, warns, sam: sd, why: samLog.why, joins: samLog.joins }));
    if (VERBOSE && seed === (VERBOSE === 1 ? SEEDS[0] : VERBOSE)) {
      console.log([bot.name, 'd' + d, res.location, res.weather.type, res.event ? res.event.id : '-', 'cups ' + res.cups, 'price ' + st.price.toFixed(2),
        'profit ' + res.profit.toFixed(0), 'cash ' + st.cash.toFixed(0), 'rep ' + st.reputation.toFixed(2), res.topFeedback,
        'p/w/s/q ' + [res.people.pricey, res.people.wait, res.people.soldout, res.people.quit].join('/'), 'passed ' + res.people.passed,
        'recipe ' + [st.recipe.lemons, st.recipe.sugar, st.recipe.ice].join('-'), 'sat ' + res.satisfaction.toFixed(2), 'up ' + Object.values(st.upgrades).join(''),
        'regs ' + st.regulars.length + ' best ' + st.stats.bestStreak + ' loyal ' + res.loyalty.toFixed(0) + ' boosts ' + (res.boosts.join('+') || '-') + ' ' + res.boostCost].join('  '));
    }
    if (d % 9 === 5) roundTrip(tag + ' results');
    ok(Sim.nextDay() === true, tag + ': nextDay() refused');
  }
  SS.off('milestone', onGoal);
  ok(new Set(paid.map((x) => x[0])).size === paid.length, bot.name + '/' + seed + ': a goal paid twice: ' + paid.map((x) => x[0]).join(' '));
  paid.forEach(([id, night]) => ok(!(D.byId(D.milestones, id).starter && night), bot.name + '/' + seed + ': starter goal "' + id + '" waited for the results instead of paying live'));
  const st = SS.state;
  return { bot: bot.name, seed, rows, log: bot.log, cash: st.cash, lifetime: st.lifetimeEarnings, rep: st.reputation, bestCups: st.stats.bestCups,
    done: st.milestonesDone.slice(), won: st.won, upgrades: Object.assign({}, st.upgrades), cups: st.lifetimeCups,
    regs: st.regulars.length, bestStreak: st.stats.bestStreak, tally: regTally, names, joinedOn, sam: JSON.parse(JSON.stringify(st.sam)) };
}

/* ---------------------------------------------------------------- *
 * Run
 * ---------------------------------------------------------------- */
const t0 = Date.now();
const games = { naive: [], competent: [], greedy: [] };
SEEDS.forEach((seed) => {
  games.naive.push(playGame(seed, naiveBot(1.0), DAYS));
  games.competent.push(playGame(seed, competentBot(), DAYS));
  games.greedy.push(playGame(seed, naiveBot(5.0), DAYS));
});

/* phases only ever flow title -> prep -> day -> results -> prep */
const LEGAL = { 'title>prep': 1, 'prep>day': 1, 'day>results': 1, 'results>prep': 1, 'title>results': 1, 'prep>prep': 1 };
phaseLog.forEach((p) => ok(LEGAL[p] === 1, 'illegal phase change ' + p));
ok(phaseLog.filter((p) => p === 'prep>day').length === phaseLog.filter((p) => p === 'day>results').length, 'every day that started must end');

/* same seed, same mornings (and, with the same bot, the same game) */
const again = playGame(SEEDS[0], competentBot(), QUICK ? 20 : DAYS);
const strip = (rows) => rows.map((r) => ({ forecast: r.forecast, weather: r.weather, dex: r.dex }));     // Dex's visits depend on (seed, day) only
const plainMarket = (a, b) => a.map((r, i) => (r.event || b[i].event ? null : r.market));   // events move prices and depend on how you play
try { require('assert').deepStrictEqual(again.rows, games.competent[0].rows.slice(0, again.rows.length)); checks++; } catch (e) { ok(false, 'same seed + same bot gave a different game: ' + String(e.message).slice(0, 300)); }
/* names for new regulars: every kind has a letter for each name and a name for either face; and the filter moves nothing but the names
 * (it takes the one draw the plain pick took): the same game without it sells the same cups for the same cash, day for day */
Object.keys(D.regularNames).forEach((k) => ok(new RegExp('^[mfa]{' + D.regularNames[k].length + '}$').test(D.regularNameFits[k]) && /[ma]/.test(D.regularNameFits[k]) && /[fa]/.test(D.regularNameFits[k]),
  'regular names: ' + k + ' needs one letter (m, f or a) for each name, and a name for either face: ' + D.regularNameFits[k]));
{
  const fits = D.regularNameFits;
  D.regularNameFits = null;
  const blind = playGame(SEEDS[0], competentBot(), QUICK ? 20 : DAYS), mine = games.competent[0];
  D.regularNameFits = fits;
  try { require('assert').deepStrictEqual(blind.rows, mine.rows.slice(0, blind.rows.length)); checks++; } catch (e) { ok(false, 'regular names: the filter changed the game, not only the names: ' + String(e.message).slice(0, 300)); }
  ok(blind.names.length >= 3 && blind.names.join() !== mine.names.slice(0, blind.names.length).join(), 'regular names: the game without the filter should name someone differently: ' + blind.names.join(' ') + ' / ' + mine.names.join(' '));
}
SEEDS.forEach((seed, i) => {
  try {
    require('assert').deepStrictEqual(strip(games.naive[i].rows), strip(games.competent[i].rows));
    require('assert').deepStrictEqual(strip(games.greedy[i].rows), strip(games.competent[i].rows));
    require('assert').deepStrictEqual(plainMarket(games.naive[i].rows, games.competent[i].rows), plainMarket(games.competent[i].rows, games.naive[i].rows)); checks++;
  } catch (e) { ok(false, 'seed ' + seed + ': market / forecast / weather / Dex\'s visits differ between bots: ' + String(e.message).slice(0, 200)); }
});
// (with one seed in the list a second town is played here: it stands in where a check needs two, these mornings and the Showdown record at the end)
const town2 = games.competent[1] || playGame(ALL_SEEDS.find((s) => s !== SEEDS[0]), competentBot(), DAYS);
const m1 = games.competent[0].rows, m2 = town2.rows;
ok(JSON.stringify(strip(m1)) !== JSON.stringify(strip(m2)), 'different seeds should give different mornings');
/* forecasts are right most of the time, and weather varies */
let right = 0, total = 0; const wxSeen = {}; const evSeen = {};
games.competent.forEach((g) => g.rows.forEach((r) => { total++; if (r.forecast.type === r.weather.type) right++; wxSeen[r.weather.type] = 1; if (r.event) evSeen[r.event] = 1; }));
ok(right / total > 0.7 && right / total < 0.93, 'forecast accuracy should be about 80%, got ' + (right / total).toFixed(2));
ok(Object.keys(wxSeen).length >= 4, 'weather barely varies: ' + Object.keys(wxSeen));
ok(Object.keys(evSeen).length >= 6, 'too few different events: ' + Object.keys(evSeen));

/* settings survive a new game; an unreadable save counts as no save; a partial one is repaired */
Sim.setSetting('music', false); Sim.setSetting('speed', 2);
Sim.newGame(5);
ok(SS.state.settings.music === false && SS.state.settings.speed === 2, 'settings must survive newGame');
disk.set(SS.SAVE_KEY, '{not json');
ok(Sim.hasSave() === false && Sim.saveSummary() === null && Sim.continueGame() === false, 'an unreadable save must count as no save');
disk.set(SS.SAVE_KEY, JSON.stringify({ v: 0, seed: 5, phase: 'prep', day: 7, cash: 'lots', upgrades: { pitcher: 99, bogus: 3 }, flavor: 'galaxy', stock: { lemons: -4 }, settings: { speed: 9, sfx: false } }));
Sim.init();
ok(SS.state.settings.sfx === false && SS.state.settings.speed === 1, 'init() should read valid settings from a save and ignore bad ones');
ok(Sim.continueGame() === true && SS.state.seed === 5, 'a partial save should load, on the seed it carries (a save without one gets a random seed, and every check after it would differ from run to run)');
checkState('repaired save');
ok(SS.state.day === 7 && SS.state.cash === D.startCash && SS.state.upgrades.pitcher === 3 && SS.state.flavor === 'classic' && SS.state.stock.lemons === 0 && SS.state.phase === 'prep', 'partial save was not repaired onto defaults');
ok(isNum(SS.state.market.lemons) && isWx(SS.state.forecast), 'repaired save needs a market and a forecast');
/* failures come back as plain sentences */
[Sim.buyUpgrade('helper'), Sim.buyUpgrade('nope'), Sim.unlockLocation('carnival'), Sim.setLocation('beach'), Sim.buyFlavor('galaxy'), Sim.setFlavor('mint')].forEach((r, i) => {
  ok(r && r.ok === false && isStr(r.reason) && r.reason.length > 12, 'shop failure #' + i + ' needs a readable reason');
});
ok(Sim.ringBell() === false && Sim.tapStand() === false && Sim.collectTip(1) === false, 'day actions must return false outside the day');
/* a broke player gets a hand, never a dead end */
Sim.newGame(9); SS.state.cash = 0; SS.state.stock = { lemons: 0, sugar: 0, ice: 0, cups: 0 };
SS.state.phase = 'results'; SS.state.lastResult = null; Sim.nextDay();
ok(SS.state.cash > 0, 'Grandma should help a broke player');
ITEMS.forEach((it) => Sim.setCart(it, 1));
ok(Sim.canStartDay().ok, 'after the loan the player must be able to open: ' + Sim.canStartDay().reason);
/* closing early and odd time steps */
Sim.startDay();
[NaN, -1, 0, 5, Infinity, undefined].forEach((dt) => Sim.update(dt));
checkState('odd dt');
for (let i = 0; i < 300; i++) Sim.update(0.1);
ok(Sim.closeEarly() === true && SS.state.phase === 'results' && isResult(SS.state.lastResult) === '', 'closeEarly() should end the day with a full result');
Sim.wipeSave();
ok(Sim.hasSave() === false, 'wipeSave() should remove the save');

/* ---------------------------------------------------------------- *
 * Regulars, boosts and Dex the Dealer, scripted
 * ---------------------------------------------------------------- */
function capture(names) {
  const log = [], fns = names.map((n) => SS.on(n, (p) => log.push([n, p])));
  return { of: (n) => log.filter((e) => e[0] === n).map((e) => e[1]), stop: () => names.forEach((n, i) => SS.off(n, fns[i])), all: () => log.slice() };
}
function mkReg(n, kind, streak) {
  return { id: 'r' + n, name: D.regularNames[kind][n % 8], kind, seed: 1000 + n, streak, best: streak, visits: Math.max(1, streak), strikes: 0, since: 1, lastDay: 1 };
}
/** jump a fresh game to the morning of `day` */
function morningOf(seed, day) {
  disk.clear(); Sim.newGame(seed);
  const st = SS.state;
  st.day = day - 1; st.phase = 'results'; st.lastResult = null;
  Sim.nextDay();
  ITEMS.forEach((it) => Sim.setCart(it, 0));          // scripted mornings set their own pantry; the pre-filled cart has its own test
  return SS.state;
}
/** set up a well-run stand: a recipe everyone likes, a full pantry and a fast counter */
function wellRun(st, regs, price) {
  if (regs) { st.regulars = regs; st.nextRegular = regs.length + 1; st.stats.bestStreak = Math.max(0, ...regs.map((g) => g.best)); }
  st.stock = { lemons: 300, sugar: 300, ice: 3000, cups: 600 };
  ITEMS.forEach((it) => Sim.setCart(it, 0));
  Object.assign(st.upgrades, { pitcher: 3, juicer: 3, helper: 2, speaker: 2, awning: 2, cooler: 0 });
  st.recipe = { lemons: 6, sugar: 5, ice: 2 };
  st.price = price; st.cash = Math.max(st.cash, 500);
}
/** run the day on a plain sunny 26C day; until(st) can stop it early (returns true) */
function runDay(until) {
  const start = Sim.startDay();
  ok(start.ok, 'scripted day should start: ' + start.reason);
  const st = SS.state;
  st.weather = { type: 'sunny', temp: 26 }; st.today.weatherNow = { type: 'sunny', temp: 26 };
  for (let i = 0; i < 20000 && SS.state.phase === 'day'; i++) {
    Sim.update(1 / 30);
    if (i % 10 === 0 && SS.state.phase === 'day') checkState('scripted t=' + SS.state.today.clock.toFixed(1));
    if (until && SS.state.phase === 'day' && until(SS.state)) return;
  }
  ok(SS.state.phase === 'results' && isResult(SS.state.lastResult) === '', 'scripted day should end with a full result: ' + isResult(SS.state.lastResult));
}
const rowOf = (id) => (SS.state.lastResult.regulars || []).find((r) => r.id === id);

/* a happy regular's streak grows day after day, and the bonus is exactly price x qty x (mult - 1) */
{
  let st = morningOf(4242, 4);
  wellRun(st, [mkReg(1, 'parent', 4)], 0.8);
  for (let n = 0; n < 3; n++) {
    st = SS.state;
    if (n) wellRun(st, null, 0.8);                 // restock: without a cooler the ice is gone by morning
    st.boosts = ['hype']; st.boostCost = 0;
    const cap = capture(['sale', 'loyalty', 'regular:streak', 'regular:visit']), before = st.regulars[0].streak, cashBefore = st.cash;
    runDay();
    cap.stop();
    const mine = (p) => p.c.regularId === 'r1';
    const sale = cap.of('sale').find(mine), bonus = cap.of('loyalty').find(mine), up = cap.of('regular:streak').find(mine);
    ok(cap.of('regular:visit').filter(mine).length === 1, 'hype: r1 should visit exactly once');
    if (ok(!!sale && !!bonus && !!up, 'a happy regular should buy, pay a bonus and grow the streak (day ' + n + ')')) {
      ok(bonus.mult === SS.loyaltyMult(before) && bonus.amount === r2(sale.price * sale.qty * (bonus.mult - 1)), 'loyalty bonus should be price x qty x (mult - 1): ' + JSON.stringify({ price: sale.price, qty: sale.qty, mult: bonus.mult, amount: bonus.amount }));
      ok(up.streak === before + 1 && up.mult === SS.loyaltyMult(before + 1), 'regular:streak should carry the new streak and multiplier');
      const row = rowOf('r1');
      ok(!!row && row.outcome === 'streak' && row.streak === before + 1 && row.bonus === bonus.amount, 'DayResult row for a happy regular: ' + JSON.stringify(row));
      ok(SS.state.lastResult.loyalty >= bonus.amount && SS.state.cash > cashBefore, 'the bonus should land in DayResult.loyalty and in cash');
    }
    const g = SS.state.regulars.find((x) => x.id === 'r1');
    ok(!!g && g.streak === before + 1 && g.best === before + 1 && g.strikes === 0 && g.lastDay === SS.state.day, 'r1 should be one step further: ' + JSON.stringify(g));
    ok(SS.state.boosts.length === 0 && SS.state.lastResult.boosts.includes('hype'), 'boosts clear at the end of the day and are listed on the result');
    Sim.nextDay();
  }
  ok(SS.state.regulars.find((x) => x.id === 'r1').streak === 7, 'three happy visits should take a streak of 4 to 7');
}

/* a bad visit breaks the streak, a second one in a row loses the regular */
{
  const st = morningOf(4242, 4);
  wellRun(st, [mkReg(1, 'parent', 6)], 9);
  st.boosts = ['hype'];
  let cap = capture(['regular:broken', 'regular:lost']);
  runDay(); cap.stop();
  let g = SS.state.regulars.find((x) => x.id === 'r1');
  ok(cap.of('regular:broken').length === 1 && cap.of('regular:broken')[0].reason === 'pricey' && cap.of('regular:broken')[0].shielded === false, 'a $9 cup should break the streak (pricey)');
  ok(!!g && g.streak === 0 && g.best === 6 && g.strikes === 1, 'one bad visit: streak 0, one strike: ' + JSON.stringify(g));
  ok(rowOf('r1') && rowOf('r1').outcome === 'broken' && rowOf('r1').reason === 'pricey', 'DayResult row should say broken');
  Sim.nextDay();
  wellRun(SS.state, null, 9);
  SS.state.boosts = ['hype'];
  cap = capture(['regular:broken', 'regular:lost']);
  runDay(); cap.stop();
  ok(cap.of('regular:lost').length === 1 && !SS.state.regulars.some((x) => x.id === 'r1'), 'two bad visits in a row should lose the regular');
  ok(rowOf('r1') && rowOf('r1').outcome === 'lost', 'DayResult row should say lost');
  ok(SS.state.stats.bestStreak === 6, 'the best streak is remembered after the regular is gone');
}

/* the Streak Shield saves exactly one regular */
{
  const st = morningOf(99, 5);
  wellRun(st, [mkReg(1, 'parent', 5), mkReg(2, 'elder', 5), mkReg(3, 'teen', 5)], 9);
  st.boosts = ['hype', 'shield'];
  const cap = capture(['regular:broken']);
  runDay(); cap.stop();
  const br = cap.of('regular:broken'), saved = br.filter((p) => p.shielded);
  ok(br.length === 3 && saved.length === 1, 'shield should save exactly one of three breaks (' + br.length + ' breaks, ' + saved.length + ' saved)');
  if (saved.length === 1) {
    const g = SS.state.regulars.find((x) => x.id === saved[0].regular.id);
    ok(g.streak === 5 && g.strikes === 0 && rowOf(g.id).outcome === 'saved', 'the shielded regular keeps streak and strikes');
  }
  ok(SS.state.regulars.filter((x) => x.streak === 0 && x.strikes === 1).length === 2, 'the other two lose their streak');
}

/* hype brings every regular, bought in the morning or in the middle of the day */
{
  const twelve = () => ['kid', 'teen', 'parent', 'jogger', 'elder', 'tourist', 'office', 'skater', 'kid', 'teen', 'parent', 'elder'].map((k, i) => mkReg(i + 1, k, 3));
  let st = morningOf(31337, 6);
  wellRun(st, twelve(), 0.8);
  let cap = capture(['regular:visit']);
  runDay(); cap.stop();
  const plain = new Set(cap.of('regular:visit').map((p) => p.regular.id)).size;
  ok(plain >= 4 && plain < 12, 'without hype only some regulars come by (' + plain + ' of 12)');

  st = morningOf(31337, 6);
  wellRun(st, twelve(), 0.8);
  st.boosts = ['hype'];
  cap = capture(['regular:visit', 'regular:streak', 'boost:on']);
  runDay(); cap.stop();
  ok(new Set(cap.of('regular:visit').map((p) => p.regular.id)).size === 12, 'hype: all 12 regulars should come by');
  ok(cap.of('regular:streak').length >= 10, 'regulars skip the interest roll: nearly all of them should be served (' + cap.of('regular:streak').length + ')');
  ok(cap.of('boost:on').some((p) => p.id === 'hype'), 'a boost carried in from the morning announces itself at the start of the day');

  // bought in the middle of the day: everyone not already coming turns up later
  st = morningOf(31337, 6);
  wellRun(st, twelve(), 0.8);
  st.dealer = { day: st.day, offers: [{ id: 'hype', kind: 'boost', sold: false }, { id: 'flyers', kind: 'boost', sold: false }, { id: 'lucky', kind: 'boost', sold: false }] };
  cap = capture(['regular:visit', 'boost:on', 'dealer:buy']);
  let early = 0, bought = null;
  runDay((s) => {
    if (bought || s.today.t < 0.3) return false;
    early = new Set(cap.of('regular:visit').map((p) => p.regular.id)).size;
    bought = Sim.buyDeal('hype', CONF);
    ok(!Sim.buyDeal('hype', CONF).ok, 'the same boost cannot be bought twice');
    return false;
  });
  cap.stop();
  ok(bought && bought.ok && cap.of('boost:on').length === 1 && cap.of('dealer:buy').length === 1, 'hype can be bought mid-day: ' + JSON.stringify(bought));
  ok(early < 12 && new Set(cap.of('regular:visit').map((p) => p.regular.id)).size === 12, 'mid-day hype: everyone not already coming turns up later (' + early + ' before)');
  ok(early < 12 && new Set(cap.of('regular:visit').map((p) => p.regular.id)).size === 12, 'mid-day hype: everyone not already coming turns up later (' + early + ' before)');
  const lrh = SS.state.lastResult;
  ok(lrh.boostCost > 0 && Math.abs(lrh.profit - (lrh.revenue + lrh.tips + lrh.loyalty + (lrh.parade ? lrh.parade.bonus : 0) - lrh.ingredientCost - lrh.rent - lrh.boostCost)) < 0.011, 'boost cost is taken out of the day\'s profit');
}

/* Dex: boosts are priced for where you open, he never takes Grandma's money, and Hype is not sold too late */
{
  let st = morningOf(4242, 5);
  wellRun(st, [mkReg(1, 'elder', 4)], 0.8);
  st.unlockedLocations.push('carnival'); st.cash = 3000;
  st.dealer = { day: st.day, offers: [{ id: 'golden', kind: 'boost', sold: false }, { id: 'hype', kind: 'boost', sold: false }] };
  ok(Sim.buyDeal('golden', CONF).ok && !Sim.setLocation('carnival').ok && st.location === 'street', 'no moving the stand after buying a boost priced for this spot');

  st = morningOf(4243, 5);
  st.stock = { lemons: 0, sugar: 0, ice: 0, cups: 0 }; st.cash = 10;
  st.dealer = { day: st.day, offers: [{ id: 'turbo', kind: 'boost', sold: false }, { id: 'lucky', kind: 'boost', sold: false }] };
  const loans = capture(['cash']);
  Sim.buyDeal('turbo', CONF); Sim.buyDeal('lucky', CONF);
  loans.stop();
  ok(!loans.of('cash').some((p) => p.reason === 'loan') && st.cash >= 0 && Sim.dealerInfo().offers.some((o) => !o.canBuy && /supplies/.test(o.reason)),
    'Dex should not sell what Grandma would have to pay back: cash ' + st.cash + ' ' + JSON.stringify(Sim.dealerInfo().offers.map((o) => o.reason)));

  st = morningOf(4244, 5);
  wellRun(st, [mkReg(1, 'elder', 4), mkReg(2, 'kid', 2)], 0.8);
  st.dealer = { day: st.day, offers: [{ id: 'hype', kind: 'boost', sold: false }] };
  let late = null;
  runDay((s) => { if (!late && s.today.t > 0.9) late = Sim.buyDeal('hype', CONF); return false; });
  ok(late && !late.ok && SS.state.lastResult.boostCost === 0, 'Hype is not sold when regulars could no longer make it: ' + JSON.stringify(late));
}

/* a regular still walking up when the stand closes is not penalised */
{
  const st = morningOf(31337, 6);
  wellRun(st, [mkReg(1, 'elder', 4)], 0.8);
  st.boosts = ['hype'];
  let seenAt = -1;
  const fn = SS.on('regular:visit', () => { seenAt = 1; });
  runDay(() => seenAt > 0 && Sim.closeEarly());
  SS.off('regular:visit', fn);
  const g = SS.state.regulars[0];
  ok(SS.state.phase === 'results' && g.streak === 4 && g.strikes === 0 && rowOf('r1').outcome === 'closed' && g.lastDay === SS.state.day, 'closing on a regular should not cost them their streak, and they came: ' + JSON.stringify(g));
}

/* The first minute: a filled cart, a full pitcher, a quick first sale that pays its goal on the spot, and a tap that always helps */
{
  disk.clear(); Sim.newGame(31);
  let st = SS.state;
  ok(ITEMS.every((it) => st.cart[it] === 2) && Sim.prepInfo().canStart, 'day 1 opens with two packs of each in the cart: ' + JSON.stringify(st.cart));
  const cap = capture(['milestone']);
  let firstAt = -1, goalPhase = null, tapped = false;
  const fs = SS.on('sale', () => { if (firstAt < 0) firstAt = SS.state.today.clock; });
  const fm = SS.on('milestone', (p) => { if (p.id === 'first') goalPhase = SS.state.phase; });
  ok(Sim.startDay().ok && SS.state.today.pitcher.brew === null && SS.state.today.pitcher.cups === SS.state.today.pitcher.max, 'the stand opens with a full pitcher');
  while (SS.state.phase === 'day') {
    const td = SS.state.today;
    if (!tapped && td.serving && td.pitcher.brew === null && td.serving.p < 0.5) { const p0 = td.serving.p; tapped = Sim.tapStand() && td.serving.p > p0; }
    Sim.update(1 / 30);
  }
  SS.off('sale', fs); SS.off('milestone', fm); cap.stop();
  const res = SS.state.lastResult, texts = res.reviews.map((r) => r.text);
  ok(firstAt >= 0 && firstAt < 8, 'the first sale comes seconds after opening (' + firstAt.toFixed(1) + ' s)');
  ok(goalPhase === 'day' && res.milestones.filter((id) => id === 'first').length === 1 && cap.of('milestone').filter((p) => p.id === 'first').length === 1, 'First sale pays during the day, once, and is still on the results');
  ok(tapped, 'tapping the stand while a cup is poured speeds up the pour');
  ok(new Set(texts).size === texts.length, 'no quote twice on one results card: ' + JSON.stringify(texts));
  Sim.nextDay();
  st = SS.state;
  ok(Sim.prepInfo().maxCups >= 12 && Sim.cartCost() <= st.cash - Sim.rent() + 1e-9, 'the next morning the cart covers about yesterday\'s crowd: ' + JSON.stringify([st.cart, Sim.prepInfo().maxCups, res.cups]));
  Sim.startDay(); Sim.closeEarly();
  ok(Sim.restock(10) === null, 'restock only in the morning');
}

/* The morning cart leaves an open truck its rent, Grandma's loan goes into it, and the first pitcher's flavor cost waits for the truck's rent */
{
  const morning = (cash, truck) => {
    disk.clear(); Sim.newGame(9);
    const st = SS.state;
    st.day = 4; st.phase = 'results'; st.cash = cash; st.stock = { lemons: 0, sugar: 0, ice: 0, cups: 0 };
    if (truck) st.truck = { at: 'maple', route: null, open: true, price: 2, daysAt: 0, visited: ['home', 'maple'], total: { days: 0, cups: 0, revenue: 0, costs: 0, profit: 0 } };
    st.lastResult = { cups: 120, people: { soldout: 0, wait: 0, quit: 0 }, weather: { type: 'sunny', temp: 26 }, day: 4 };
    Sim.nextDay();
    return Sim.prepInfo();
  };
  let pi = morning(40, true);
  ok(pi.canStart && !pi.truckShut && pi.truckRent === 20, 'the pre-filled cart leaves the truck its rent: ' + JSON.stringify(pi));
  pi = morning(22, true);
  ok(pi.canStart && pi.truckShut, 'when the rent would leave the stand nothing, the stand still gets a cart: ' + JSON.stringify(pi));
  pi = morning(3, false);
  ok(SS.state.cash > 3 && pi.canStart, 'a morning Grandma helps out opens with a cart that can start: ' + JSON.stringify([SS.state.cart, pi.reason]));

  morning(500, true);
  const st = SS.state, pink = D.byId(D.flavors, 'pink');
  st.flavors.push(pink.id); st.flavor = pink.id;
  ITEMS.forEach((it) => Sim.setCart(it, 2));
  st.cash = r2(Sim.cartCost() + Sim.rent() + 20 + 0.3);
  ok(!Sim.prepInfo().truckShut, 'prep says the truck opens');
  Sim.startDay(); Sim.closeEarly();
  ok(SS.state.lastResult.truck.status === 'trading', 'the first pitcher\'s flavor cost does not shut a truck prep said would open: ' + JSON.stringify(SS.state.lastResult.truck));
}

/* Trust the cart: a player who opens every day with the morning cart as it comes, at the starting price, and never changes the recipe.
 * A wet day, even one closed early, must not leave the next dry day short; the tip explains price walkaways and does not nag. */
{
  let outAt = null;
  const onOut = SS.on('soldout', () => { if (outAt === null) outAt = SS.state.today.t; });
  const wet = (w) => w === 'rainy' || w === 'storm', quiet = [], nags = [];
  for (const closeWet of [false, true]) {
    const after = { days: 0, out: 0, t: 0 }, other = { days: 0, out: 0, t: 0 };
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 11, 2024].slice(0, QUICK ? 7 : 10)) {      // (7 seeds still give the 10 dry days after a wet one that the target asks for)
      disk.clear(); Sim.newGame(seed);
      let prevWx = null, prevAdvice = null;
      for (let d = 1; d <= 30; d++) {
        if (!ok(Sim.startDay().ok, 'trust the cart ' + seed + '/' + d + ': the morning cart should open: ' + Sim.canStartDay().reason)) break;
        const wx = SS.state.weather.type;
        outAt = null;
        for (let i = 0; i < 20000 && SS.state.phase === 'day'; i++) {
          Sim.update(1 / 30);
          const td = SS.state.today;
          if (closeWet && td && wet(wx) && td.t > 0.45 && !td.queue.length) Sim.closeEarly();
        }
        const r = SS.state.lastResult, p = r.people;
        if (d > 1 && (wx === 'sunny' || wx === 'heatwave')) { const a = wet(prevWx) ? after : other; a.days++; a.t += outAt === null ? 1 : outAt; if (outAt !== null) a.out++; }
        if (r.topFeedback === 'great' && p.pricey > 0 && p.pricey >= 0.2 * (p.served + p.pricey) && !/walked away|ran out/.test(r.advice)) quiet.push(seed + '/' + d + ': ' + r.advice);
        if (/to make it perfect/.test(r.advice) && r.advice === prevAdvice) nags.push(seed + '/' + d + ': ' + r.advice);
        prevWx = wx; prevAdvice = r.advice;
        Sim.nextDay();
      }
    }
    const share = (a) => a.out / Math.max(1, a.days), when = (a) => a.t / Math.max(1, a.days);
    ok(after.days >= 10 && share(after) <= share(other) + 0.15 && when(after) >= when(other) - 0.04,
      'trust the cart' + (closeWet ? ', wet days closed early' : '') + ': a dry day after a wet one sells out about as often as other dry days: ' + JSON.stringify([after, other]));
    console.log('trust the cart' + (closeWet ? ' (wet days closed early)' : '') + ': dry days after a wet day sold out ' + after.out + '/' + after.days + ', other dry days ' + other.out + '/' + other.days);
  }
  SS.off('soldout', onOut);
  ok(!quiet.length, 'a happy day where 20%+ walked away on price says so: ' + quiet.slice(0, 3).join(' | '));
  ok(!nags.length, 'the same recipe tip is not repeated the day after it was ignored: ' + nags.slice(0, 3).join(' | '));
}

/* A broke morning at a spot with rent: Grandma covers the rent too; cash that pays the rent but not a cup points at the free spot, and moving there refills the cart */
{
  disk.clear(); Sim.newGame(9);
  let st = SS.state;
  st.unlockedLocations.push('park'); st.location = 'park';
  st.day = 4; st.phase = 'results'; st.cash = 0.4; st.stock = { lemons: 0, sugar: 0, ice: 0, cups: 0 }; st.lastResult = null;
  Sim.nextDay();
  st = SS.state;
  let pi = Sim.prepInfo();
  ok(Sim.rent() > 0 && pi.canStart && pi.maxCups >= 1, 'Grandma\'s loan pays the park\'s rent and a cup: ' + JSON.stringify([st.cash, st.cart, pi.reason]));
  ITEMS.forEach((it) => Sim.setCart(it, 0));
  st.cash = r2(Sim.rent() + 0.3);
  pi = Sim.prepInfo();
  ok(!pi.canStart && /Maple Street today, it is free/.test(pi.reason), 'rent leaves too little for a cup: prep says where it is free: ' + pi.reason);
  ok(Sim.setLocation('street').ok && Sim.prepInfo().canStart, 'moving to Maple Street refills the cart so the stand can open: ' + JSON.stringify([st.cart, st.cash, Sim.prepInfo().reason]));
  const cash1 = st.cash;
  Sim.setLocation('park'); Sim.setLocation('street');
  ok(st.cash === cash1, 'Grandma pays the rent only at dawn, so moving to a spot with rent and back is no free money: ' + cash1 + ' -> ' + st.cash);
}

/* A morning saved before the filled cart (v1, empty cart) gets one on Continue, with Grandma's help when broke; a newer save keeps an empty cart as it was */
{
  for (const cash of [20, 0.5]) {
    disk.clear();
    disk.set(SS.SAVE_KEY, JSON.stringify({ v: 1, phase: 'prep', day: 2, cash, seed: 5, recipe: { lemons: 4, sugar: 4, ice: 2 }, cart: { lemons: 0, sugar: 0, ice: 0, cups: 0 }, tutorial: { done: false } }));
    SS.state = null; Sim.init();
    ok(Sim.continueGame() === true && Sim.cartCost() > 0 && Sim.prepInfo().canStart && SS.state.recipe.lemons === 4,
      'an old morning with $' + cash + ' gets a cart that opens: ' + JSON.stringify([SS.state.cart, SS.state.cash, Sim.prepInfo().reason]));
    checkState('old morning, $' + cash);
  }
  disk.clear(); Sim.newGame(5);
  ITEMS.forEach((it) => Sim.setCart(it, 0));
  Sim.save(); SS.state = null; Sim.init(); Sim.continueGame();
  ok(Sim.cartCost() === 0, 'a save from this version keeps the empty cart the player chose: ' + JSON.stringify(SS.state.cart));
}

/* Frost Pack: no ice melts in the day, none spoils overnight */
{
  for (const frost of [true, false]) {
    const st = morningOf(777, 5);
    wellRun(st, [], 20);                   // nobody buys at $20, so only melt touches the ice
    st.stock.ice = 600;
    if (frost) st.boosts = ['frost'];
    runDay();
    const iceEnd = SS.state.stock.ice, spoiled = SS.state.lastResult.spoiled.ice;
    Sim.nextDay();
    if (frost) ok(iceEnd === 600 && spoiled === 0 && SS.state.stock.ice === 600, 'frost: ice should not melt or spoil (' + iceEnd + ', ' + spoiled + ', ' + SS.state.stock.ice + ')');
    else ok(iceEnd < 600 && spoiled > 0 && SS.state.stock.ice < iceEnd, 'without frost the ice melts and spoils');
  }
}

/* Turbo halves brew time, Golden Lemons and Flyer Blast change the crowd, Lucky Coin doubles tips */
{
  const st = morningOf(55, 4);
  wellRun(st, [], 1.0);
  const plain = Sim.brewTime();
  st.boosts = ['turbo'];
  ok(Sim.brewTime() === plain / 2, 'turbo should halve the brew time');
  st.boosts = [];
}
{
  const stats = {};
  for (const b of ['', 'flyers', 'golden', 'lucky']) {
    const s = stats[b || 'plain'] = { passed: 0, pricey: 0, tips: 0, served: 0 };
    for (const seed of [2468, 2469, 2470]) {           // a few days, so one lucky crowd cannot decide it
      const st = morningOf(seed, 8);
      wellRun(st, [], 1.6);
      st.upgrades.tipjar = 1;
      if (b) st.boosts = [b];
      runDay();
      const r = SS.state.lastResult;
      s.passed += r.people.passed; s.pricey += r.people.pricey; s.tips = r2(s.tips + r.tips); s.served += r.people.served;
    }
  }
  ok(stats.flyers.passed > stats.plain.passed * 1.15, 'flyers should bring more people past: ' + JSON.stringify(stats));
  ok(stats.golden.pricey < stats.plain.pricey * 0.8, 'golden lemons should turn fewer people away on price: ' + JSON.stringify(stats));
  ok(stats.lucky.tips / Math.max(1, stats.lucky.served) > 1.5 * stats.plain.tips / Math.max(1, stats.plain.served), 'lucky coin should double tips: ' + JSON.stringify(stats));
}

/* limited flavors: only Dex sells them */
{
  const st = morningOf(12, 3);
  const info = Sim.flavorInfo('cotton');
  ok(info.owned === false && info.canBuy === false && /Dex/.test(info.reason), 'the shop must not sell a limited flavor: ' + JSON.stringify(info));
  st.cash = 300;
  ok(!Sim.buyFlavor('cotton').ok && !st.flavors.includes('cotton'), 'buyFlavor must refuse a limited flavor');
  ok(!Sim.setFlavor('cotton').ok, 'setFlavor must refuse a limited flavor you do not own');
  st.dealer = { day: st.day, offers: [{ id: 'flyers', kind: 'boost', sold: false }, { id: 'golden', kind: 'boost', sold: false }, { id: 'turbo', kind: 'boost', sold: false }, { id: 'cotton', kind: 'limited', sold: false }] };
  const cap = capture(['dealer:buy', 'flavor:buy', 'flavor:set', 'milestone']);
  const offer = Sim.dealerInfo().offers.find((o) => o.id === 'cotton');
  ok(offer && offer.kind === 'limited' && offer.cost === D.byId(D.flavors, 'cotton').cost && offer.color === D.byId(D.flavors, 'cotton').color && offer.canBuy, 'Dex offers the limited flavor at its price, in its colour');
  ok(Sim.buyDeal('cotton', CONF).ok && st.flavors.includes('cotton') && st.flavor === 'cotton', 'buying a limited flavor from Dex in the morning makes it yours and pours it');
  ok(cap.of('dealer:buy').length === 1 && cap.of('dealer:buy')[0].kind === 'limited' && cap.of('flavor:buy').length === 1 && cap.of('flavor:set').length === 1, 'dealer:buy, flavor:buy and flavor:set fire');
  ok(cap.of('milestone').some((m) => m.id === 'flavor'), 'a limited flavor counts for the Mixologist goal');
  cap.stop();
  ok(Sim.setFlavor('classic').ok && Sim.setFlavor('cotton').ok && Sim.flavorInfo('cotton').owned, 'an owned limited flavor can be switched to and from');
  ok(!Sim.buyDeal('cotton', CONF).ok, 'a limited flavor cannot be bought twice');
}

/* Dex: never on day 1, never re-rolled by a reload, deterministic */
{
  let st = morningOf(8080, 1);
  ok(st.dealer === null && !Sim.dealerInfo().present, 'no Dex on day 1');
  const r1 = Sim.buyDeal('flyers', CONF);
  ok(!r1.ok && isStr(r1.reason), 'buyDeal on day 1 explains why not');
  let visitDay = 0, awayDay = 0;                         // a day he comes and a day he stays away, after day 3
  for (let d = 4; d < 40 && !(visitDay && awayDay); d++) { st = morningOf(8080, d); if (st.dealer && !visitDay) visitDay = d; if (!st.dealer && !awayDay) awayDay = d; }
  ok(visitDay > 0 && awayDay > 0, 'seed 8080 needs a day with Dex and a day without him (' + visitDay + ', ' + awayDay + ')');
  st = morningOf(8080, visitDay);
  const first = JSON.stringify(st.dealer);
  st = morningOf(8080, visitDay);
  ok(JSON.stringify(st.dealer) === first, 'the same seed and day give the same stock');
  st.cash = 500;
  const pick = st.dealer.offers.find((o) => o.kind === 'boost' && Sim.dealerInfo().offers.find((x) => x.id === o.id).canBuy);
  ok(!!pick && Sim.buyDeal(pick.id, CONF).ok && Sim.boostActive(pick.id), 'buy a boost in the morning');
  const afterBuy = JSON.parse(JSON.stringify(SS.state));
  SS.state = null; Sim.init(); Sim.continueGame();
  ok(JSON.stringify(SS.state.dealer) === JSON.stringify(afterBuy.dealer) && SS.state.cash === afterBuy.cash && SS.state.boosts.includes(pick.id) &&
    SS.state.boostCost === afterBuy.boostCost, 'a reload must keep Dex\'s stock, what was sold, and the active boost');
  checkState('reloaded with a boost');
  // failure paths come back as plain sentences that say what is wrong
  const s = SS.state, fails = {};
  s.dealer.offers = [{ id: 'flyers', kind: 'boost', sold: true }, { id: 'golden', kind: 'boost', sold: false }, { id: 'shield', kind: 'boost', sold: false }, { id: 'turbo', kind: 'boost', sold: false }];
  s.boosts = ['golden']; s.boostCost = 8; s.regulars = [];
  fails.unknown = Sim.buyDeal('nope', CONF);
  fails.notToday = Sim.buyDeal('lucky', CONF);
  fails.sold = Sim.buyDeal('flyers', CONF);
  fails.active = Sim.buyDeal('golden', CONF);
  fails.useless = Sim.buyDeal('shield', CONF);
  s.cash = 0; fails.cash = Sim.buyDeal('turbo', CONF);
  s.cash = 500; s.phase = 'results'; fails.results = Sim.buyDeal('turbo', CONF);
  s.phase = 'prep';
  const want = { unknown: /Dex/, notToday: /Dex/, sold: /Sold out/, active: /Already/, useless: /regulars/, cash: /more/, results: /packed up/ };
  Object.keys(want).forEach((k) => ok(fails[k] && fails[k].ok === false && want[k].test(fails[k].reason), 'buyDeal failure "' + k + '" needs a reason that says what is wrong: ' + JSON.stringify(fails[k])));
  ok(s.cash === 500 && s.boosts.length === 1, 'failed deals must not touch cash or boosts');
  // a day he stays away: nothing for sale, all day, and a reload does not bring him
  st = morningOf(8080, awayDay);
  checkState('a day without Dex');
  const away = Sim.buyDeal('flyers', CONF);
  ok(st.dealer === null && !away.ok && away.reason === 'Dex is not in town today.', 'no deals on a day Dex stays away: ' + JSON.stringify(away));
  SS.state = null; Sim.init(); Sim.continueGame();
  ok(SS.state.day === awayDay && SS.state.dealer === null && !Sim.dealerInfo().present, 'a reload on a day Dex stays away does not bring him');
  Sim.restock(12);
  const open = Sim.startDay();
  ok(open.ok, 'a day without Dex opens as usual: ' + open.reason);
  for (let i = 0; i < 200; i++) Sim.update(0.1);
  checkState('a day without Dex, open');
  Sim.closeEarly();
  ok(SS.state.phase === 'results' && SS.state.dealer === null, 'and closes as usual');
  Sim.init();
  ok(!Sim.buyDeal('flyers', CONF).ok && !Sim.dealerInfo().present && Sim.regularsInfo().length === 0 && Sim.boostActive('flyers') === false, 'title screen: no Dex, no regulars');
}

/* Dex's calendar over many seeds x 200 days: always day 2, about 45% of days, never more than 3 days in a row away;
 * a limited flavor only when he comes, on about half his visits from day 3, never more than 3 visits in a row without one */
{
  const N = 30, LAST = 200;
  let days = 0, visits = 0, day2 = 0, worstAway = 0, visits3 = 0, limVisits = 0, worstDry = 0, reloads = 0;
  for (let k = 0; k < N; k++) {
    const seed = 1000 + 7919 * k;
    let st = morningOf(seed, 2), away = 0, dry = 0;
    if (st.dealer) day2++;
    for (let d = 2; d <= LAST; d++) {
      if (d > 2) { st.phase = 'results'; st.lastResult = null; Sim.nextDay(); st = SS.state; }
      const tag = 'dex ' + seed + '/day' + d;
      checkState(tag);                                   // away days: dealer null, nothing offered, buyDeal refused
      if (k < 3 && d % 17 === 0) {                       // a reload never changes whether he came or what he brought
        const before = JSON.stringify(st.dealer);
        SS.state = null; Sim.init(); Sim.continueGame(); st = SS.state; reloads++;
        ok(JSON.stringify(st.dealer) === before && st.day === d, tag + ': a reload changed Dex');
      }
      days++;
      if (!st.dealer) { away++; worstAway = Math.max(worstAway, away); continue; }
      visits++; away = 0;
      const boosts = st.dealer.offers.filter((o) => o.kind === 'boost'), lim = st.dealer.offers.some((o) => o.kind === 'limited');
      ok(st.dealer.day === d && boosts.length === 3 && new Set(boosts.map((o) => o.id)).size === 3, tag + ': Dex needs 3 different boosts');
      if (d < 3) { ok(!lim, tag + ': no limited flavor on day 2'); continue; }
      visits3++;
      if (lim) { limVisits++; dry = 0; } else worstDry = Math.max(worstDry, ++dry);
    }
  }
  ok(day2 === N, 'Dex always comes on day 2 (' + day2 + ' of ' + N + ' games)');
  ok(visits / days >= 0.35 && visits / days <= 0.6, 'Dex should come on about 45% of days, got ' + (100 * visits / days).toFixed(1) + '%');
  ok(worstAway <= 3, 'never more than 3 days in a row without Dex, got ' + worstAway);
  ok(worstDry <= 3 && limVisits / visits3 > 0.38 && limVisits / visits3 < 0.62, 'limited flavors: ' + limVisits + ' of ' + visits3 + ' visits, longest run without one ' + worstDry);
  console.log('\nDex over days 2-' + LAST + ' (' + N + ' seeds, ' + reloads + ' reloads): in town ' + (100 * visits / days).toFixed(1) + '% of days, longest time away ' + worstAway +
    ' days; a limited flavor on ' + (100 * limVisits / visits3).toFixed(0) + '% of visits from day 3, longest run without one ' + worstDry + ' visits');
}

/* old saves without the new fields load; broken new fields are cleaned up */
{
  disk.set(SS.SAVE_KEY, JSON.stringify({ v: 1, phase: 'prep', day: 9, cash: 50, seed: 4, tutorial: { done: true } }));
  ok(Sim.continueGame() === true, 'an old save without regulars / boosts / dealer should load');
  checkState('old save');
  ok(SS.state.regulars.length === 0 && SS.state.boosts.length === 0 && SS.state.boostCost === 0 &&
    SS.state.stats.bestStreak === 0 && SS.state.nextRegular === 1, 'old save gets empty regulars and no boosts');
  // ...and today's Dex, exactly as a fresh game on that seed and day would have him (or not)
  const dexOn = (seed, day) => JSON.stringify(morningOf(seed, day).dealer);
  for (let day = 3; day <= 12; day++) {
    const wantDex = dexOn(4, day);
    disk.set(SS.SAVE_KEY, JSON.stringify({ v: 1, phase: 'prep', day, cash: 50, seed: 4 }));
    ok(Sim.continueGame() === true && JSON.stringify(SS.state.dealer) === wantDex, 'old save on day ' + day + ' gets today\'s Dex: ' + JSON.stringify(SS.state.dealer) + ' vs ' + wantDex);
    disk.set(SS.SAVE_KEY, JSON.stringify({ v: 1, phase: 'prep', day, cash: 50, seed: 4, dealer: { day: day - 1, offers: [{ id: 'golden', kind: 'boost', sold: true }] } }));
    ok(Sim.continueGame() === true && JSON.stringify(SS.state.dealer) === wantDex, 'a save with yesterday\'s Dex gets today\'s on day ' + day);
    checkState('old save day ' + day);
    if (wantDex !== 'null') continue;
    // a save that already holds Dex for today keeps him, even on a day the calendar would leave him away
    const kept = { day, offers: [{ id: 'golden', kind: 'boost', sold: true }, { id: 'lucky', kind: 'boost', sold: false }] };
    disk.set(SS.SAVE_KEY, JSON.stringify({ v: 1, phase: 'prep', day, cash: 50, seed: 4, dealer: kept }));
    ok(Sim.continueGame() === true && JSON.stringify(SS.state.dealer) === JSON.stringify(kept) && Sim.dealerInfo().present, 'a save holding today\'s Dex keeps him on day ' + day);
  }
  const junkRegs = [];
  for (let i = 0; i < 16; i++) junkRegs.push({ id: 'r' + (i % 14 + 1), name: i === 3 ? 42 : 'X' + i, kind: i === 2 ? 'vip' : i === 5 ? 'ghost' : 'kid', seed: i === 4 ? 'abc' : 7 * i,
    streak: i === 6 ? NaN : i === 7 ? -3 : i + 0.5, best: 2, visits: i === 8 ? Infinity : 3, strikes: i === 9 ? 7 : 0, since: 99, lastDay: -1 });
  junkRegs.push({ id: 'x9', kind: 'kid' }, null, 'r3', { id: 'r99', kind: 'teen', name: 'Sky', streak: 4, best: 9 });
  disk.set(SS.SAVE_KEY, JSON.stringify({ v: 1, phase: 'prep', day: 9, cash: 50, seed: 4, regulars: junkRegs, nextRegular: 'abc', boosts: ['golden', 'bogus', 'golden'], boostCost: -5,
    dealer: { day: 9, offers: [{ id: 'golden', kind: 'boost', sold: 1 }, { id: 'galaxy', kind: 'limited' }, { id: 'bogus', kind: 'boost' }, { id: 'golden', kind: 'boost' }, { id: 'rainbow', kind: 'limited' }] },
    tutorial: { done: true, dex: true, junk: 'x' }, stats: { bestStreak: 3.7 },
    lastResult: { day: 8, regulars: [{ id: 'r1', name: 'Milo', kind: 'kid', outcome: 'streak', streak: 3, mult: 9, bonus: 1.5, reason: 'nope' }, { id: 'r2', kind: 'kid', outcome: 'bogus' }], boosts: ['lucky', 'zzz'], loyalty: 'x' } }));
  ok(Sim.continueGame() === true, 'a save with broken regulars / dealer should still load');
  checkState('junk save');
  const s2 = SS.state;
  ok(s2.regulars.length === 12 && new Set(s2.regulars.map((g) => g.id)).size === 12 && s2.regulars.every((g) => isRegular(g, true)), 'regulars repaired: 12 valid and unique (' + s2.regulars.length + ')');
  ok(s2.nextRegular > Math.max(...s2.regulars.map((g) => Number(g.id.slice(1)))), 'nextRegular never reuses an id');
  ok(JSON.stringify(s2.boosts) === '["golden"]' && s2.boostCost === 0, 'boosts repaired: ' + JSON.stringify(s2.boosts) + ' ' + s2.boostCost);
  ok(JSON.stringify(s2.dealer && s2.dealer.offers) === JSON.stringify([{ id: 'golden', kind: 'boost', sold: true }, { id: 'rainbow', kind: 'limited', sold: false }]), 'dealer repaired: ' + JSON.stringify(s2.dealer));
  ok(s2.tutorial.done === true && s2.tutorial.dex === true && !('junk' in s2.tutorial), 'every boolean tutorial flag survives a repair');
  ok(Number.isInteger(s2.stats.bestStreak) && s2.stats.bestStreak >= 9, 'bestStreak repaired');
  const lr = s2.lastResult;
  ok(lr.regulars.length === 1 && lr.regulars[0].mult === SS.loyaltyMult(3) && lr.regulars[0].reason === '' && JSON.stringify(lr.boosts) === '["lucky"]' && lr.loyalty === 0, 'old DayResult rows repaired');
  roundTrip('junk save');
}

/* ---------------------------------------------------------------- *
 * Expansion: food truck, customisation, Mom's groceries
 * ---------------------------------------------------------------- */
const sumDelta = (cap) => r2(cap.of('cash').reduce((a, p) => a + p.delta, 0));
const dist = (a, b) => { const A = D.byId(D.cities, a), B = D.byId(D.cities, b); return Math.sqrt((A.x - B.x) ** 2 + (A.y - B.y) ** 2); };
const cupCostOf = (st) => D.byId(D.flavors, st.flavor).extraCost / 10 + ITEMS.reduce((a, it) => a + (it === 'cups' ? 1 : it === 'ice' ? st.recipe.ice : st.recipe[it] / 10) * st.market[it] / D.items[it].pack, 0);

/* an old save (before the expansion) loads unchanged and plays a full day */
{
  disk.clear();
  const old = { v: 1, phase: 'prep', day: 14, cash: 300, seed: 31, reputation: 3.8, lifetimeEarnings: 900, lifetimeCups: 700, location: 'beach',
    unlockedLocations: ['street', 'park', 'beach'], flavor: 'mint', flavors: ['classic', 'pink', 'mint'], upgrades: { pitcher: 2, juicer: 2, helper: 1 },
    stock: { lemons: 30, sugar: 30, ice: 200, cups: 90 }, recipe: { lemons: 6, sugar: 5, ice: 2 }, price: 2.2, milestonesDone: ['first', 'park'],
    stats: { days: 13, bestProfit: 80, bestCups: 50, tips: 10, served: 400, bestStreak: 0 }, tutorial: { done: true } };
  disk.set(SS.SAVE_KEY, JSON.stringify(old));
  ok(Sim.continueGame() === true, 'an old save without truck / custom / groceriesLast should load');
  const st = SS.state;
  checkState('pre-expansion save');
  ok(st.truck === null && deq(st.custom, D.customDefaults()) && st.groceriesLast === 0, 'old save gets no truck, default looks and no grocery run: ' + JSON.stringify([st.truck, st.custom, st.groceriesLast]));
  ok(st.day === 14 && st.cash === 300 && st.reputation === 3.8 && st.location === 'beach' && st.flavor === 'mint' && st.upgrades.pitcher === 2 && st.price === 2.2 &&
    deq(st.recipe, old.recipe) && deq(st.stock, old.stock) && deq(st.milestonesDone, old.milestonesDone), 'old save otherwise unchanged');
  ok(Sim.customAppeal('stand') === 0 && Sim.customAppeal('truck') === 0 && !Sim.truckUnlocked(), 'old save: no appeal, no truck yet');
  ITEMS.forEach((it) => Sim.setCart(it, 1));
  runDay();
  const res = st.lastResult;
  ok(res.truck === null && res.standProfit === res.profit, 'no truck: DayResult.truck is null and profit is the stand\'s');
  roundTrip('pre-expansion save results');
  ok(Sim.nextDay() === true && SS.state.phase === 'prep', 'old save plays on');
}

/* broken expansion fields are cleaned up */
{
  disk.set(SS.SAVE_KEY, JSON.stringify({ v: 1, phase: 'prep', day: 9, cash: 50, seed: 4,
    truck: { at: 'atlantis', route: { from: 'home', to: 'neon', left: 99, total: 2, fuel: -5 }, open: 'yes', price: 999, daysAt: -2, visited: ['neon', 'bogus', 'neon'], total: { days: 'x', profit: -40 } },
    custom: { owned: ['stand.decor.flowers', 'stand.decor.flowers', 'stand.paint.bogus', 'truck.wrap.squeezy', 'stand.paint.classic', 42, 'a.b'],
      stand: { paint: 'mint', trim: 'nope', decor: ['flowers', 'balloons', 'flowers', 'nope'], layout: 'flipped', name: '  hello <b>world</b>!! 123456789 ' },
      truck: { wrap: 'squeezy', name: '', bogus: 1 } },
    groceriesLast: 50, lastResult: { day: 8, profit: 12, truck: { city: 'maple', status: 'zoom', cups: 3.7, revenue: 9, supplies: 2, rent: 35, fuel: 0 }, groceries: { lemons: 40.6, ice: -3 } } }));
  ok(Sim.continueGame() === true, 'a save with broken truck / custom should load');
  checkState('junk expansion save');
  const st = SS.state, T = st.truck;
  ok(T.at === 'home' && deq(T.route, { from: 'home', to: 'neon', left: 2, total: 2, fuel: 0 }) && T.open === true && T.price === D.price.max && T.daysAt === 0 &&
    deq(T.visited, ['home', 'neon']) && T.total.days === 0 && T.total.profit === -40, 'truck repaired: ' + JSON.stringify(T));
  ok(deq(st.custom.owned, ['stand.decor.flowers', 'truck.wrap.squeezy']) && st.custom.stand.paint === 'classic' && st.custom.stand.trim === 'classic' &&
    deq(st.custom.stand.decor, ['flowers']) && st.custom.stand.layout === 'flipped' && st.custom.stand.name === 'HELLO BWORLDB!' &&
    st.custom.truck.wrap === 'squeezy' && st.custom.truck.name === 'SQUEEZE STREET' && !('bogus' in st.custom.truck), 'custom repaired: ' + JSON.stringify(st.custom));
  ok(st.groceriesLast === 9, 'groceriesLast is never after today');
  const lt = st.lastResult.truck;
  ok(lt.status === 'parked' && lt.cups === 3 && lt.profit === r2(9 - 2 - 35) && deq(st.lastResult.groceries, { lemons: 40, sugar: 0, ice: 0, cups: 0 }) && st.lastResult.standProfit === 12, 'old DayResult truck / groceries repaired');
  roundTrip('junk expansion save');
}

/* food truck: unlock, buy, plan a trip, travel, arrive, trade */
{
  let st = morningOf(77, 20);
  st.cash = 100;
  ok(!Sim.truckUnlocked() && !Sim.buyTruck().ok && st.truck === null, 'the truck is locked at first');
  ok(!Sim.truckGo('maple').ok && !Sim.truckSetOpen(true).ok, 'no truck, no trips');
  st.lifetimeEarnings = D.truck.unlockLifetime;
  ok(Sim.truckUnlocked(), 'lifetime sales unlock the truck');
  st.lifetimeEarnings = 0; st.unlockedLocations.push(D.truck.unlockLocation);
  ok(Sim.truckUnlocked(), D.truck.unlockLocation + ' unlocks the truck');
  const poor = Sim.buyTruck();
  ok(!poor.ok && /more/.test(poor.reason) && st.truck === null && st.cash === 100, 'the truck costs money: ' + poor.reason);
  st.cash = D.truck.cost + 1000;
  let cap = capture(['truck:buy', 'cash', 'truck:set']);
  ok(Sim.buyTruck().ok && isObj(st.truck) && st.truck.at === 'home' && st.cash === 1000 && st.truck.price === D.truck.priceStart, 'buying the truck');
  ok(cap.of('truck:buy').length === 1 && cap.of('cash').some((p) => p.reason === 'truck' && p.delta === -D.truck.cost), 'truck:buy and a cash event with reason truck');
  ok(!Sim.buyTruck().ok, 'only one truck');
  // fuel and days follow the map
  const days = (to) => Math.ceil(dist('home', to) / D.truck.mapPerDay - 1e-9), fuel = (to) => r2(dist('home', to) * D.truck.fuelPerMap);
  const est = Sim.truckEstimate('harbor');
  ok(est.days === days('harbor') && est.fuel === fuel('harbor') && est.rent === D.byId(D.cities, 'harbor').rent && est.cupsLo <= est.cupsHi && est.lo <= est.hi, 'truckEstimate: ' + JSON.stringify(est));
  ok(deq(Sim.truckEstimate('home'), { cupsLo: 0, cupsHi: 0, lo: 0, hi: 0, rent: 0, fuel: 0, days: 0, sure: 1 }), 'home: nothing to sell, nothing to pay');
  let go = Sim.truckGo('maple');
  ok(go.ok && go.fuel === fuel('maple') && st.cash === r2(1000 - fuel('maple')) && st.truck.route.to === 'maple', 'fuel is paid when the trip is planned');
  go = Sim.truckGo('harbor');
  ok(go.ok && go.days === days('harbor') && go.fuel === fuel('harbor') && st.cash === r2(1000 - fuel('harbor')) && deq(st.truck.route, { from: 'home', to: 'harbor', left: go.days, total: go.days, fuel: go.fuel }), 'a new plan refunds the old fuel: ' + JSON.stringify(st.truck.route));
  ok(Sim.truckGo('home').ok && st.truck.route === null && st.cash === 1000, 'choosing where it stands cancels the trip');
  ok(Sim.truckGo('nowhere').ok === false, 'unknown city');
  go = Sim.truckGo('harbor');
  cap.stop();
  ok(sumDelta(cap) === r2(st.cash - D.truck.cost - 1000), 'every truck cash change has a cash event: ' + sumDelta(cap) + ' vs ' + r2(st.cash - D.truck.cost - 1000));
  ok(go.days >= 2, 'harbor is at least two days from home');
  // on the road: no sales, no rent; it arrives at a day end
  for (let d = 1; d <= go.days; d++) {
    st = SS.state;
    wellRun(st, null, 1.2);
    st.cash = 600;
    if (d > 1) { const no = Sim.truckGo('maple'); ok(!no.ok && /on the road/.test(no.reason), 'no new plans on the road: ' + no.reason); }
    cap = capture(['truck:depart', 'truck:arrive', 'truck:day', 'cash']);
    const c0 = st.cash;
    runDay((s) => { if (s.today.clock > 1 && !s._probe) { s._probe = 1; ok(!Sim.truckGo('maple').ok, 'trips are planned in the morning only'); } return false; });
    delete SS.state._probe;
    cap.stop();
    const t = SS.state.lastResult.truck, last = d === go.days;
    ok(t.status === (last ? 'arrived' : 'travelling') && t.city === 'harbor' && t.cups === 0 && t.rent === 0 && t.fuel === (d === 1 ? go.fuel : 0), 'travel day ' + d + ': ' + JSON.stringify(t));
    ok(cap.of('truck:depart').length === (d === 1 ? 1 : 0) && cap.of('truck:arrive').length === (last ? 1 : 0) && cap.of('truck:day').length === 1, 'depart once, arrive once');
    ok(Math.abs(SS.state.cash - c0 - sumDelta(cap)) < 0.011, 'travel day cash events add up');
    ok(SS.state.truck.route === null ? last : SS.state.truck.route.left === go.days - d, 'route counts down');
    Sim.nextDay();
  }
  st = SS.state;
  ok(st.truck.at === 'harbor' && st.truck.visited.includes('harbor') && st.truck.daysAt === 0, 'arrived in Harbor City');
  // prices: same bounds as the stand
  ok(Sim.truckSetPrice(3.333) === 3.35 && Sim.truckSetPrice(999) === D.price.max && Sim.truckSetPrice(-1) === D.price.min && Sim.truckSetPrice(3.5) === 3.5, 'truck price bounds');
  // a trading day: rent at the start, sales at the end, all of it in DayResult and lifetime sales
  const harbor = D.byId(D.cities, 'harbor');
  let tradeDays = 0;
  for (let n = 0; n < 3; n++) {
    st = SS.state;
    wellRun(st, null, 1.2);
    st.cash = 800; st.reputation = 4;          // a truck owner is well known by now
    const e = Sim.truckEstimate('harbor'), life0 = st.lifetimeEarnings, best0 = st.stats.bestProfit, daysAt0 = st.truck.daysAt, per = cupCostOf(st) * harbor.supply;
    ok(e.fuel === 0 && e.days === 0 && Sim.prepInfo().truckRent === harbor.rent, 'estimate where the truck stands');
    cap = capture(['cash', 'truck:day']);
    const c0 = st.cash;
    ok(Sim.startDay().ok && SS.state.cash === r2(c0 - harbor.rent) && cap.of('cash').some((p) => p.reason === 'rent' && p.delta === -harbor.rent), 'truck rent is paid when the day starts');
    for (let i = 0; i < 20000 && SS.state.phase === 'day'; i++) Sim.update(1 / 30);
    cap.stop();
    st = SS.state;
    const res = st.lastResult, t = res.truck;
    ok(t.status === 'trading' && t.rent === harbor.rent && t.fuel === 0 && t.revenue === r2(t.cups * 3.5) && Math.abs(t.supplies - t.cups * per) < 0.011 + t.cups * 0.0001 &&
      t.cups <= D.truck.capacity, 'trading day: ' + JSON.stringify(t));
    ok(t.cups >= Math.floor(e.cupsLo * 0.9) - 1 && t.cups <= Math.ceil(e.cupsHi * 1.1) + 1, 'the estimate brackets the day: ' + t.cups + ' in ' + e.cupsLo + '-' + e.cupsHi);
    ok(res.profit === r2(res.standProfit + t.profit) && deq(cap.of('truck:day')[0].result, t), 'DayResult.profit includes the truck, truck:day carries the row');
    ok(Math.abs(st.lifetimeEarnings - life0 - (res.revenue + res.loyalty + t.revenue)) < 0.05, 'lifetime sales include the truck');
    ok(st.stats.bestProfit === Math.max(best0, res.standProfit), 'best-day stats stay about the stand');
    ok(Math.abs(st.cash - c0 - sumDelta(cap)) < 0.011 && res.cashAfter === st.cash, 'trading day cash events add up');
    ok(st.truck.daysAt === daysAt0 + 1 && st.truck.total.days === ++tradeDays, 'daysAt and total.days count trading days');
    Sim.nextDay();
  }
  st = SS.state;
  ok(st.truck.total.revenue > 0 && Math.abs(st.truck.total.profit - (st.truck.total.revenue - st.truck.total.costs)) < 0.05, 'truck totals: ' + JSON.stringify(st.truck.total));
  // crowds thin out the longer it stays, overpricing scares people off
  Sim.truckSetPrice(1.5);                    // a price the crowd takes in any forecast, so the counts are big enough to compare
  const e3 = Sim.truckEstimate('harbor');
  st.truck.daysAt = 0;
  const e0 = Sim.truckEstimate('harbor');
  st.truck.daysAt = 20;
  const eFloor = Sim.truckEstimate('harbor');
  st.truck.daysAt = 3;
  ok(e3.cupsHi < e0.cupsHi && Math.abs(eFloor.cupsHi / e0.cupsHi - Sim.TUNE.truckFatFloor) < 0.03, 'fatigue: ' + [e0.cupsHi, e3.cupsHi, eFloor.cupsHi]);
  Sim.truckSetPrice(12);
  ok(Sim.truckEstimate('harbor').cupsHi < e3.cupsHi * 0.3, 'a $12 cup barely sells');
  Sim.truckSetPrice(3.5);
  // parked: no rent, no sales, the crowd forgets a little
  ok(Sim.truckSetOpen(false).ok && st.truck.open === false && Sim.prepInfo().truckRent === 0, 'close the truck');
  wellRun(st, null, 1.2);
  runDay();
  ok(SS.state.lastResult.truck.status === 'parked' && SS.state.lastResult.truck.rent === 0 && SS.state.truck.daysAt === 2, 'a parked day: ' + JSON.stringify(SS.state.lastResult.truck));
  Sim.nextDay();
  // too poor for the rent: it stays shut, with a toast
  st = SS.state;
  Sim.truckSetOpen(true);
  wellRun(st, null, 1.2);
  st.cash = harbor.rent - 1;
  cap = capture(['toast']);
  runDay();
  cap.stop();
  ok(SS.state.lastResult.truck.status === 'parked' && cap.of('toast').some((p) => /stays shut/.test(p.text)), 'no rent money: the truck stays shut');
  roundTrip('truck results');
  Sim.nextDay();
  roundTrip('truck morning');
  // going home parks it
  st = SS.state;
  go = Sim.truckGo('home');
  ok(go.ok && go.days >= 1 && st.truck.route.to === 'home', 'heading home');
  for (let d = 1; d <= go.days; d++) { wellRun(SS.state, null, 1.2); runDay(); Sim.nextDay(); }
  ok(SS.state.truck.at === 'home' && SS.state.truck.route === null, 'back home');
  wellRun(SS.state, null, 1.2); runDay();
  ok(SS.state.lastResult.truck.status === 'parked' && SS.state.lastResult.truck.city === 'home', 'parked at home');
}

/* review fixes: the city forecast can miss, truck rent shows in prep, a below-cost day is paid in full, a cancelled trip is no gift, appeal works on full days */
{
  let st = morningOf(9, 30);
  st.unlockedLocations.push('downtown'); st.cash = 5000; Sim.buyTruck();
  // forecasts: the real weather once the day is under way; before that it misses now and then, more often further ahead, never by more than one step
  let miss0 = 0, miss3 = 0, far = 0, n = 0;
  const ORDER = ['storm', 'rainy', 'cloudy', 'sunny', 'heatwave'];
  for (let d = 30; d < 630; d++) {
    st.day = d - 3; n++;
    const f3 = Sim.cityForecast('harbor', d);                 // seen three days ahead
    st.day = d;
    const a = Sim.cityWeather('harbor', d), f = Sim.cityForecast('harbor', d);
    if (a.type !== f.type) miss0++;
    if (a.type !== f3.type) miss3++;
    if (Math.abs(ORDER.indexOf(a.type) - ORDER.indexOf(f.type)) > 1) far++;
    if (!(f.confidence > 0 && f.confidence <= 1 && f3.confidence <= f.confidence + 1e-9) || (a.type !== f.type && f3.type !== f.type)) far += 100;   // it only firms up
  }
  ok(miss0 / n > 0.08 && miss0 / n < 0.3 && miss3 > miss0 && far === 0, 'city forecasts miss sometimes: today ' + miss0 + ', 3 days out ' + miss3 + ' of ' + n + ', far ' + far);
  st.day = 30; st.phase = 'day';
  ok(deq(Sim.cityForecast('neon', 30), Object.assign({ confidence: 1 }, Sim.cityWeather('neon', 30))), 'once open, today is the real weather');
  st.phase = 'prep';
  // the estimate runs on the forecast and its range is in order even below cost
  st.truck.at = 'sunport'; st.truck.visited.push('sunport'); st.reputation = 4.5; st.recipe = { lemons: 12, sugar: 12, ice: 5 };
  Sim.truckSetPrice(0.25);
  let e = Sim.truckEstimate('sunport');
  ok(e.lo <= e.hi && e.hi < 0 && e.sure === Sim.cityForecast('sunport', 30).confidence, 'below cost: lo <= hi: ' + JSON.stringify(e));
  // ... and the day is paid in full: it stops selling when the cash for supplies runs out
  st.stock = { lemons: 20, sugar: 20, ice: 100, cups: 20 }; st.price = 1;
  st.cash = D.byId(D.cities, 'sunport').rent;
  let cap = capture(['cash']);
  const c0 = st.cash;
  runDay();
  cap.stop();
  let t = SS.state.lastResult.truck;
  ok(t.status === 'trading' && SS.state.cash >= 0 && Math.abs(SS.state.cash - c0 - sumDelta(cap)) < 0.011 && t.supplies - t.revenue <= c0 - t.rent + SS.state.lastResult.standProfit + 1000,
    'a below-cost truck day: cash events add up, nothing forgiven: ' + JSON.stringify(t));
  const rw = SS.state.lastResult.milestones.reduce((a, id) => a + (D.byId(D.milestones, id).reward || 0), 0);
  ok(Math.abs(SS.state.cash - (c0 + SS.state.lastResult.profit + rw)) < 0.02, 'cash moved by exactly the profit: ' + [c0, SS.state.lastResult.profit, rw, SS.state.cash]);
  Sim.nextDay();
  // prep counts the truck's rent, and says when the cart leaves too little for it
  st = SS.state; st.truck.at = 'neon'; st.truck.visited.push('neon'); st.truck.open = true; Sim.truckSetPrice(5);
  st.stock = { lemons: 0, sugar: 0, ice: 0, cups: 0 }; st.cash = 1000;
  ITEMS.forEach((it) => Sim.setCart(it, 0));
  let pi = Sim.prepInfo();
  ok(pi.truckRent === 900 && !pi.truckShut && pi.cashAfter === r2(1000 - pi.rent - 900), 'cash left takes off the truck rent: ' + JSON.stringify(pi));
  ['lemons', 'sugar', 'ice', 'cups'].forEach((it) => Sim.setCart(it, 30));
  pi = Sim.prepInfo();
  ok(pi.truckShut && pi.cashAfter === r2(1000 - pi.cost - pi.rent) && pi.canStart, 'a cart that leaves too little: the truck will stay shut: ' + JSON.stringify(pi));
  // Grandma does not pay for fuel you can get back
  st.cart = { lemons: 0, sugar: 0, ice: 0, cups: 0 }; st.truck.at = 'home'; st.truck.route = null; st.cash = 52;
  let loans = 0; cap = capture(['cash']);
  Sim.truckGo('maple'); Sim.truckGo('home');
  cap.stop();
  ok(st.cash === 52 && !cap.of('cash').some((p) => p.reason === 'loan'), 'planning and cancelling a trip gives nothing: ' + st.cash);
  Sim.truckGo('maple');
  ok(/fuel back/.test(Sim.canStartDay().reason), 'stuck with fuel paid: the reason says cancelling gives it back: ' + Sim.canStartDay().reason);
  Sim.truckGo('home');
}
/* stand appeal still counts on a full, busy day (the interest roll is capped at 95%) */
{
  const dayAt = (dressed, price) => {
    let sum = 0;
    for (const seed of [1, 2, 3, 4]) {
      const st = morningOf(seed, 40);
      st.unlockedLocations = D.locations.map((l) => l.id); st.location = 'carnival';
      st.stock = { lemons: 400, sugar: 400, ice: 4000, cups: 800 }; st.flavors.push('mango'); st.flavor = 'mango';
      Object.assign(st.upgrades, { pitcher: 3, juicer: 3, helper: 2, speaker: 2, awning: 2, stand: 3, sign: 3 });
      st.recipe = { lemons: 6, sugar: 5, ice: 2 }; st.price = price; st.cash = 5000; st.reputation = 4.9;
      if (dressed) { st.custom.owned = ['stand.decor.costume', 'stand.decor.cutout', 'stand.sign.squeezy', 'stand.decor.lights']; st.custom.stand.decor = ['costume', 'cutout', 'lights']; st.custom.stand.sign = 'squeezy'; }
      Sim.startDay();
      SS.state.weather = { type: 'cloudy', temp: 20 }; SS.state.today.weatherNow = { type: 'cloudy', temp: 20 };
      for (let i = 0; i < 20000 && SS.state.phase === 'day'; i++) Sim.update(1 / 30);
      sum += SS.state.lastResult.standProfit;
    }
    return sum / 4;
  };
  const plain = dayAt(false, 4.6), dressed = dayAt(true, 4.95);
  ok(dressed > plain + 20, 'a dressed stand earns more on a busy carnival day: ' + plain.toFixed(0) + ' -> ' + dressed.toFixed(0));
}

/* city weather: deterministic, leaning to each climate */
{
  morningOf(321, 5);
  const share = (id, types) => { let n = 0; for (let d = 1; d <= 600; d++) if (types.includes(Sim.cityWeather(id, d).type)) n++; return n / 600; };
  const avgT = (id) => { let s = 0; for (let d = 1; d <= 600; d++) s += Sim.cityWeather(id, d).temp; return s / 600; };
  ok(deq(Sim.cityWeather('neon', 17), Sim.cityWeather('neon', 17)) && isWx(Sim.cityWeather('neon', 17)), 'cityWeather is deterministic');
  let differ = 0;
  for (let d = 1; d <= 30; d++) if (Sim.cityWeather('harbor', d).type !== Sim.cityWeather('capitol', d).type) differ++;
  ok(differ >= 5, 'cities have their own weather');
  ok(share('dust', ['heatwave']) > share('pines', ['heatwave']) + 0.15 && share('pines', ['rainy', 'storm']) > share('dust', ['rainy', 'storm']) + 0.1 && avgT('dust') > avgT('pines') + 5,
    'climates lean: dust hot, pines cool');
}

/* customisation: buy, equip, decor limit, names, appeal */
{
  let st = morningOf(5, 6);
  st.cash = 1000;
  ok(Sim.customOwned('stand', 'paint', 'classic') && Sim.customOwned('stand', 'layout', 'flipped') && !Sim.customOwned('stand', 'paint', 'mint'), 'free options are owned');
  ok(!Sim.customSet('stand', 'paint', 'mint').ok && st.custom.stand.paint === 'classic', 'cannot wear what you do not own');
  ok(!Sim.customBuy('stand', 'paint', 'bogus').ok && !Sim.customSet('stand', 'bogus', 'x').ok, 'unknown options');
  let cap = capture(['custom:buy', 'custom:set', 'cash']);
  const mint = lookDef('stand', 'paint', 'mint').cost;
  ok(Sim.customBuy('stand', 'paint', 'mint').ok && st.cash === 1000 - mint && st.custom.owned.includes('stand.paint.mint'), 'buy a paint');
  ok(deq(cap.of('custom:buy')[0], { target: 'stand', slot: 'paint', id: 'mint' }) && cap.of('cash').some((p) => p.reason === 'custom' && p.delta === -mint), 'custom:buy and a cash event');
  ok(st.custom.stand.paint === 'classic', 'buying does not equip by itself');
  ok(!Sim.customBuy('stand', 'paint', 'mint').ok, 'no buying twice');
  ok(Sim.customSet('stand', 'paint', 'mint').ok && st.custom.stand.paint === 'mint' && deq(cap.of('custom:set')[0], { target: 'stand', slot: 'paint', value: 'mint' }), 'equip a paint');
  cap.stop();
  let r = Sim.customBuy('stand', 'decor', 'costume');
  ok(!r.ok && /goal/.test(r.reason), 'the mascot suit needs a goal first: ' + r.reason);
  st.milestonesDone.push('rep3');
  ok(Sim.customBuy('stand', 'decor', 'costume').ok, 'the goal unlocks it');
  r = Sim.customBuy('truck', 'wrap', 'stripes');
  ok(!r.ok && /truck/.test(r.reason), 'truck looks need the truck: ' + r.reason);
  st.cash = 5;
  r = Sim.customBuy('stand', 'decor', 'lights');
  ok(!r.ok && /more/.test(r.reason) && st.cash === 5, 'too poor: ' + r.reason);
  st.cash = 1000;
  ['flowers', 'bunting', 'lights', 'balloons', 'plant'].forEach((id) => ok(Sim.customBuy('stand', 'decor', id).ok, 'buy decor ' + id));
  ['flowers', 'bunting', 'lights', 'balloons'].forEach((id) => ok(Sim.customSet('stand', 'decor', id).ok, 'hang ' + id));
  r = Sim.customSet('stand', 'decor', 'plant');
  ok(!r.ok && deq(st.custom.stand.decor, ['flowers', 'bunting', 'lights', 'balloons']), 'four decorations at most');
  ok(Sim.customSet('stand', 'decor', 'flowers').ok && Sim.customSet('stand', 'decor', 'plant').ok && deq(st.custom.stand.decor, ['bunting', 'lights', 'balloons', 'plant']), 'decor toggles');
  ok(Sim.customAppeal('stand') === 0.1, 'appeal adds up: ' + Sim.customAppeal('stand'));
  ['sign.squeezy', 'layout.showcase'].forEach((k) => { const [slot, id] = k.split('.'); Sim.customBuy('stand', slot, id); Sim.customSet('stand', slot, id); });
  ok(Sim.customAppeal('stand') === 0.15, 'appeal ' + Sim.customAppeal('stand'));
  Sim.customSet('stand', 'decor', 'plant'); Sim.customSet('stand', 'decor', 'costume');
  ok(Sim.customAppeal('stand') === D.custom.appealCap, 'appeal is capped');
  // names
  const name = (t, v) => { Sim.customSet(t, 'name', v); return SS.state.custom[t].name; };
  ok(name('stand', "  joe's  <lemon> stand!!! ") === "JOE'S LEMON ST" && name('stand', '@@@') === 'LEMONADE' && name('truck', 'émile ✓  truck') === 'MILE TRUCK' &&
    name('truck', 'x'.repeat(40)) === 'X'.repeat(D.custom.nameMax.truck), 'names are cleaned: ' + JSON.stringify(SS.state.custom));
  roundTrip('custom morning');
  st = SS.state;
  // shop rules: buying waits for the shop, wearing does not
  wellRun(st, null, 1.2);
  runDay((s) => {
    if (s.today.clock > 2 && !s._probe) {
      s._probe = 1;
      ok(!Sim.customBuy('stand', 'paint', 'sky').ok && Sim.customSet('stand', 'decor', 'lights').ok, 'no shopping mid-day, but the look can change');
    }
    return false;
  });
  delete SS.state._probe;
  // the look brings people in the way stand upgrades do
  const interested = (seed, look) => {
    let n = 0;
    for (let day = 4; day <= 9; day++) {
      const s = morningOf(seed, day);
      wellRun(s, null, 1.2);
      if (look) { s.custom.owned = ['stand.decor.costume', 'stand.decor.cutout', 'stand.sign.squeezy', 'stand.paint.squeezy']; s.custom.stand.decor = ['costume', 'cutout']; s.custom.stand.sign = 'squeezy'; s.custom.stand.paint = 'squeezy'; }
      runDay();
      const p = SS.state.lastResult.people;
      n += p.served + p.pricey + p.wait + p.soldout + p.quit;
    }
    return n;
  };
  let plain = 0, dressed = 0;
  [3, 8, 13].forEach((seed) => { plain += interested(seed, false); dressed += interested(seed, true); });
  ok(dressed > plain * 1.05, 'a dressed-up stand draws more customers: ' + plain + ' -> ' + dressed);
}

/* "Mom Got Groceries!" */
{
  const G = D.groceries;
  // how often she comes, over long chains (her gap depends on her last run)
  let hits = 0, days = 0, worstGap = 99;
  for (let seed = 1; seed <= 25; seed++) {
    disk.clear(); Sim.newGame(seed);
    let last = 0;
    for (let d = 1; d <= 60; d++) {
      const st = SS.state;
      st.stock = { lemons: 50, sugar: 50, ice: 300, cups: 100 };
      ok(Sim.startDay().ok, 'grocery chain day');
      const g = st.today.groceries;
      days++;
      if (g) {
        hits++;
        ok(d >= G.firstDay && (!last || d - last >= G.gap), 'Mom too soon: day ' + d + ' after ' + last);
        if (last) worstGap = Math.min(worstGap, d - last);
        ok(g.at >= 0.2 * SS.DAY_LENGTH && g.at <= 0.7 * SS.DAY_LENGTH && g.eta === G.eta && g.done === false, 'grocery timing ' + JSON.stringify(g));
        const kinds = ITEMS.filter((it) => g.items[it] > 0);
        ok(kinds.length >= 2 && kinds.every((it) => Number.isInteger(g.items[it]) && g.items[it] >= G.items[it][0] && g.items[it] <= G.items[it][1]), 'grocery bags ' + JSON.stringify(g.items));
        st.today.clock = g.at - 0.01;
        Sim.update(0.05);
        ok(g.done && st.groceriesLast === d, 'delivered on the clock');
        last = d;
      }
      Sim.closeEarly();
      ok(deq(SS.state.lastResult.groceries, g ? g.items : null), 'DayResult.groceries');
      Sim.nextDay();
    }
  }
  const rate = hits / days;
  console.log('\nMom Got Groceries: ' + hits + ' runs in ' + days + ' days (' + (100 * rate).toFixed(1) + '%), shortest gap ' + worstGap + ' days');
  ok(rate > 0.06 && rate < 0.13 && worstGap >= G.gap, 'Mom comes about every 8-14 days: ' + rate.toFixed(3));

  // one run in detail: a sold-out stand is back in business, at any speed, never while paused
  let found = null;
  for (let seed = 1; seed < 400 && !found; seed++) {
    const st = morningOf(seed, 6);
    st.stock = { lemons: 3, sugar: 300, ice: 3000, cups: 600 };
    Sim.startDay();
    const g = SS.state.today.groceries;
    if (g && g.items.lemons > 0 && g.at > 25) found = seed;
    Sim.closeEarly();
  }
  ok(!!found, 'some seed brings lemons on day 6');
  [1 / 30, 0.1].forEach((dt) => {
    const st = morningOf(found, 6);
    wellRun(st, null, 1.0);
    st.stock.lemons = 0.6;                     // enough to open
    const cap = capture(['groceries:incoming', 'groceries', 'soldout']);
    let warnAt = -1, landAt = -1, snap = null, before = null;
    const fn = SS.on('groceries', () => { landAt = SS.state.today.clock; snap = { stock: Object.assign({}, SS.state.stock), soldOut: SS.state.today.soldOut }; });
    const fw = SS.on('groceries:incoming', () => { warnAt = SS.state.today.clock; });
    Sim.startDay();
    SS.state.weather = { type: 'sunny', temp: 26 }; SS.state.today.weatherNow = { type: 'sunny', temp: 26 };
    SS.state.stock.lemons = 0;                 // the first pitcher finds no lemons: sold out from the start
    const g = SS.state.today.groceries;
    for (let i = 0; i < 20000 && SS.state.phase === 'day'; i++) {
      if (!g.done) {
        before = Object.assign({}, SS.state.stock);
        const c0 = SS.state.today.clock;
        Sim.update(0);
        ok(SS.state.today.clock === c0 && !g.done, 'paused: nothing moves');
      }
      Sim.update(dt);
    }
    SS.off('groceries', fn); SS.off('groceries:incoming', fw);
    cap.stop();
    ok(cap.of('soldout').length >= 1 && cap.of('soldout')[0].missing === 'lemons', 'the stand ran out of lemons first');
    ok(cap.of('groceries:incoming').length === 1 && Math.abs(cap.of('groceries:incoming')[0].eta - g.eta) <= dt + 1e-6 && warnAt >= g.at - g.eta && warnAt < g.at - g.eta + dt + 1e-6, 'incoming ' + g.eta + 's ahead (dt ' + dt + ')');
    ok(cap.of('groceries').length === 1 && landAt >= g.at && landAt < g.at + dt + 1e-6 && deq(cap.of('groceries')[0].items, g.items), 'the bags land on time');
    ok(!!snap && ITEMS.every((it) => Math.abs(snap.stock[it] - before[it] - g.items[it]) < 1e-6) && snap.soldOut === null, 'stock goes up by the bags and sold-out clears');
    ok(SS.state.lastResult.groceries && deq(SS.state.lastResult.groceries, g.items) && SS.state.groceriesLast === 6, 'DayResult.groceries and groceriesLast');
    ok(SS.state.lastResult.cups > 2, 'the stand sold again after Mom came: ' + SS.state.lastResult.cups);
    // her gap: none of the next few mornings
    for (let d = 1; d < G.gap; d++) { Sim.nextDay(); wellRun(SS.state, null, 1.0); Sim.startDay(); ok(SS.state.today.groceries === null, 'no groceries ' + d + ' days after'); Sim.closeEarly(); }
  });
  // a hand-set run (debug 'groceries') is announced and delivered the same way
  const st = morningOf(9, 4);
  wellRun(st, null, 1.0);
  Sim.startDay();
  for (let i = 0; i < 30; i++) Sim.update(1 / 30);
  const t0 = SS.state.today.clock, cap = capture(['groceries:incoming', 'groceries']);
  SS.state.today.groceries = { at: t0 + 3, eta: G.eta, done: false, items: { lemons: 50, sugar: 0, ice: 100, cups: 0 } };
  for (let i = 0; i < 120; i++) Sim.update(1 / 30);
  cap.stop();
  ok(cap.of('groceries:incoming').length === 1 && Math.abs(cap.of('groceries:incoming')[0].eta - 3) < 0.05 && cap.of('groceries').length === 1, 'a forced run 3 s out');
  Sim.closeEarly();
}

/* ---------------------------------------------------------------- *
 * Franchise, Chapter 2 "Empire" and the perfect squeeze
 * ---------------------------------------------------------------- */
const MOGUL = D.milestones.find((m) => m.final);
const perkDef = (id) => D.byId(D.perks, id);
const zestOf = (life) => Math.floor(D.franchise.zestK * Math.sqrt(life / D.franchise.zestPer) + 1e-9);
const isCh2 = (id) => D.byId(D.milestones, id).chapter === 2;
/** from a morning: one well-run day that takes this run's sales past $10,000 */
function reachMogul() {
  const st = SS.state;
  wellRun(st, null, 1.2);
  st.lifetimeEarnings = Math.max(st.lifetimeEarnings, MOGUL.target - 0.01);
  runDay();
}
/** play mornings and days with a bot until this run reaches Lemonade mogul -> that day, or null */
function playRun(bot, maxDays, tag) {
  for (let n = 0; n < maxDays; n++) {
    const st = SS.state;
    bot.prep(st);
    if (!ok(Sim.startDay().ok, tag + ': could not start day ' + st.day)) return null;
    for (let i = 0; SS.state.phase === 'day'; i++) {
      Sim.update(1 / 30);
      if (SS.state.phase !== 'day') break;
      bot.tick(SS.state, 1 / 30);
      if (i % 60 === 0) checkState(tag + ' day ' + SS.state.day);
    }
    if (bot.after) bot.after(SS.state);
    if (SS.state.won) return SS.state.day;
    Sim.nextDay();
  }
  return null;
}

/* chapter 2 stays locked until Lemonade mogul, opens once for good, and pays Zest on top of cash */
{
  let st = morningOf(606, 30);
  wellRun(st, null, 1.2);
  st.stats.bestProfit = 400; st.stats.bestStreak = 30;
  ok(Sim.buyUpgrade('sign').ok, 'a shop purchase checks the goals');
  ok(CH2.every((m) => !Sim.milestoneProgress(m.id).done) && !st.milestonesDone.some(isCh2) && Sim.milestoneProgress('profit300').value === 400, 'chapter 2 is locked before mogul, while its progress still shows');
  ok(!Sim.franchiseInfo().ready && !Sim.franchise().ok, 'no franchise before mogul');
  st.lifetimeEarnings = MOGUL.target - 0.01;
  const z0 = st.franchise.zestTotal, cap = capture(['milestone', 'win', 'franchise:ready', 'chapter']);
  runDay();
  cap.stop();
  st = SS.state;
  const seq = cap.all().map(([n, p]) => (n === 'milestone' ? 'milestone:' + p.id : n)), at = (x) => seq.indexOf(x);
  ok(at('milestone:mogul') >= 0 && at('win') === at('milestone:mogul') + 1 && at('franchise:ready') === at('win') + 1 && at('chapter') === at('franchise:ready') + 1, 'mogul, win, franchise:ready, chapter, in that order: ' + seq.join(' '));
  ok(cap.of('chapter').length === 1 && deq(cap.of('chapter')[0], { n: 2 }) && st.franchise.ch2 && cap.of('win')[0].franchise === 0 && cap.of('franchise:ready')[0].zest === zestOf(st.lifetimeEarnings), 'chapter 2 opens with the win');
  ok(['profit300', 'streak25'].every((id) => st.milestonesDone.includes(id) && at('milestone:' + id) > at('chapter') && st.lastResult.milestones.includes(id)), 'chapter-2 goals already met pay the same night: ' + seq.join(' '));
  const ch2Done = st.milestonesDone.filter(isCh2);
  ok(st.franchise.zestTotal - z0 === ch2Done.reduce((a, id) => a + D.byId(D.milestones, id).zest, 0) && st.franchise.zest === st.franchise.zestTotal, 'each chapter-2 goal adds its Zest');
  ok(ch2Done.every((id) => Sim.milestoneProgress(id).done), 'done chapter-2 goals show as done');
  ok(Sim.franchiseInfo().ready && Sim.franchiseInfo().zestNow === zestOf(st.lifetimeEarnings), 'franchise is ready on the results screen');
  roundTrip('chapter 2 open');
  Sim.nextDay();
  ok(Sim.franchiseInfo().ready, 'still ready the next morning');
}

/* chapter-2 goals pay live during the day, like the other live goals; 'legend' gets its own event */
{
  let st = morningOf(1313, 12);
  wellRun(st, null, 1.2);
  const F = st.franchise;
  F.ch2 = true; F.career.earnings = 250000 - 5;
  let r = Sim.customBuy('stand', 'decor', 'statue');
  ok(!r.ok && /Lemonade legend/.test(r.reason), 'the statue waits for the legend goal: ' + r.reason);
  const cap = capture(['milestone', 'legend']);
  let legendPhase = null;
  const fl = SS.on('legend', () => { legendPhase = SS.state.phase; });
  runDay();
  SS.off('legend', fl); cap.stop();
  st = SS.state;
  ok(legendPhase === 'day' && cap.of('legend').length === 1, 'legend fires once, at the sale that crosses $250,000 career');
  ok(['empire25k', 'empire100k', 'legend'].every((id) => st.milestonesDone.includes(id) && cap.of('milestone').filter((m) => m.id === id).length === 1 && st.lastResult.milestones.filter((x) => x === id).length === 1),
    'career goals pay once, live, and are listed on the results: ' + JSON.stringify(st.lastResult.milestones));
  ok(Math.abs(Sim.careerEarnings() - (F.career.earnings + st.lifetimeEarnings)) < 0.011 && Sim.milestoneProgress('legend').done, 'careerEarnings is finished runs plus this one');
  Sim.nextDay();
  st = SS.state; st.cash = 50000;
  ok(Sim.customBuy('stand', 'decor', 'statue').ok, 'the legend goal unlocks the golden statue');
  // 'Style icon' counts owned looks and pays in the shop
  const paid = [];                       // looks with no goal attached: the truck's first, then the stand's
  ['truck', 'stand'].forEach((t) => D.customSlots[t].forEach((slot) => (Array.isArray(D.custom[t][slot]) ? D.custom[t][slot] : []).forEach((d) => { if (d.cost > 0 && !d.req) paid.push(t + '.' + slot + '.' + d.id); })));
  st.custom.owned = st.custom.owned.concat(paid.slice(0, 38));          // the statue + 38 = 39
  ok(Sim.milestoneProgress('collector').value === 39 && !Sim.milestoneProgress('collector').done, 'looks counted: ' + Sim.milestoneProgress('collector').value);
  const last = paid[38].split('.'), cash0 = st.cash, zest0 = F.zest, c2 = capture(['milestone']);
  ok(last[0] === 'stand' && Sim.customBuy(last[0], last[1], last[2]).ok && c2.of('milestone').some((m) => m.id === 'collector'), 'the 40th look pays "Style icon" on the spot');
  c2.stop();
  ok(st.cash === r2(cash0 - lookDef(last[0], last[1], last[2]).cost + c2.of('milestone').reduce((a, m) => a + m.reward, 0)) &&
    F.zest === zest0 + c2.of('milestone').reduce((a, m) => a + m.zest, 0) && c2.of('milestone').find((m) => m.id === 'collector').zest === 2, 'Style icon: cash and Zest');
  // cities and truck profit count this franchise's truck, and pay at the end of the day
  st.unlockedLocations.push(D.truck.unlockLocation);
  ok(Sim.buyTruck().ok, 'truck for the chapter-2 truck goals');
  r = Sim.customBuy('truck', 'topper', 'crown');
  ok(!r.ok && /Coast to coast/.test(r.reason), 'the crown waits for the road trip: ' + r.reason);
  st.truck.visited = D.cities.map((c) => c.id).slice(0, 8);
  ok(Sim.milestoneProgress('roadtrip').value === 7, 'cities do not count home: ' + Sim.milestoneProgress('roadtrip').value);
  st.truck.visited = D.cities.map((c) => c.id); st.truck.total.profit = 2000;
  ok(Sim.milestoneProgress('truck2k').value === 2000, 'truck profit');
  wellRun(st, null, 1.2);
  runDay();
  ok(['roadtrip', 'truck2k'].every((id) => SS.state.lastResult.milestones.includes(id)), 'truck goals pay at the end of the day: ' + SS.state.lastResult.milestones);
  ok(Sim.customBuy('truck', 'topper', 'crown').ok, 'the crown unlocks');
}

/* Golden Zest for franchising: floor(4 * sqrt(sales / $10,000)), and nextAt is exactly where one more comes */
{
  const st = morningOf(808, 5);
  st.milestonesDone.push('mogul'); st.franchise.ch2 = true;
  [[10000, 4], [15624.99, 4], [15625, 5], [25000, 6], [64000, 10], [100000, 12], [250000, 20]].forEach(([life, z]) => {
    st.lifetimeEarnings = life;
    const fi = Sim.franchiseInfo();
    ok(fi.ready && fi.zestNow === z && zestOf(life) === z, 'Zest at ' + life + ': ' + fi.zestNow + ' (want ' + z + ')');
    st.lifetimeEarnings = fi.nextAt;
    const up = Sim.franchiseInfo().zestNow;
    st.lifetimeEarnings = fi.nextAt - 0.01;
    ok(up === z + 1 && Sim.franchiseInfo().zestNow === z, 'nextAt ' + fi.nextAt + ' is the step to ' + (z + 1));
  });
  st.lifetimeEarnings = 30000; wellRun(st, null, 1.2);
  ok(Sim.startDay().ok, 'a day after mogul');
  const mid = Sim.franchiseInfo();
  ok(!mid.ready && mid.zestNow === zestOf(30000) && mid.nextAt === 30625, 'mid-day: not ready, but the Zest and the next step still follow the sales: ' + JSON.stringify(mid));
  Sim.closeEarly(); Sim.nextDay();
  const day = SS.state.day;
  ok(Sim.franchise(808).ok && SS.state.franchise.history[0].day === day - 1, 'a morning hand-over lists the last day played: ' + JSON.stringify(SS.state.franchise.history));
  Sim.newGame(808);
  SS.state.milestonesDone.push('first');
  const fi = Sim.franchiseInfo();
  ok(!fi.ready && fi.zestNow === 0 && fi.nextAt === MOGUL.target, 'before mogul: nothing yet, and the next Zest is at $10,000');
}

/* franchising: exactly what is kept and what starts over */
{
  let st = morningOf(707, 40);
  wellRun(st, [mkReg(1, 'parent', 5), mkReg(2, 'elder', 3)], 1.2);
  st.unlockedLocations = ['street', 'park', 'beach']; st.location = 'beach';
  st.flavors.push('pink'); st.flavor = 'pink';
  st.lifetimeEarnings = MOGUL.target - 0.01; st.lifetimeCups = 7000; st.stats.perfect = 7;
  st.cash = 4000; ok(Sim.buyTruck().ok, 'run 1 has a truck');
  st.custom.owned.push('stand.paint.mint', 'truck.wrap.stripes'); st.custom.stand.paint = 'mint'; st.custom.truck.wrap = 'stripes'; st.custom.stand.name = 'ZEST HQ';
  st.tutorial = { done: true, dex: true, truck: true };
  const F = st.franchise;
  F.zest = 3; F.zestTotal = 3; F.career = { earnings: 5000, cups: 4000, days: 30, perfect: 3 };
  Object.assign(F.perks, { seed: 2, fame: 1, scout: 1, brand: 1 });
  runDay();
  st = SS.state;
  ok(st.milestonesDone.includes('mogul') && Sim.franchiseInfo().ready, 'mogul night');
  const before = JSON.parse(JSON.stringify(st)), life = st.lifetimeEarnings, z = zestOf(life);
  const cap = capture(['franchise', 'phase', 'milestone', 'chapter', 'save']);
  const r = Sim.franchise(9090);
  cap.stop();
  const ns = SS.state, NF = ns.franchise;
  ok(r.ok && r.reason === '' && r.zest === z && r.number === 2, 'franchise() result: ' + JSON.stringify(r));
  checkState('new franchise');
  // kept
  ok(deq(ns.custom, before.custom) && deq(ns.settings, before.settings), 'looks (owned and worn) and settings are kept');
  ok(deq(ns.tutorial, { done: true, dex: true, truck: true }), 'the tutorial stays done');
  ok(NF.level === 1 && NF.ch2 && deq(NF.perks, before.franchise.perks), 'level, chapter 2 and perks are kept');
  ok(NF.zest === before.franchise.zest + z + D.byId(D.milestones, 'franchise1').zest && NF.zestTotal === before.franchise.zestTotal + z + D.byId(D.milestones, 'franchise1').zest, 'Zest: franchising pays ' + z + ', "Going national" ' + D.byId(D.milestones, 'franchise1').zest);
  ok(deq(NF.career, { earnings: r2(5000 + life), cups: 4000 + before.lifetimeCups, days: 30 + before.stats.days, perfect: 3 + 7 }), 'career totals take in the finished run: ' + JSON.stringify(NF.career));
  ok(deq(NF.history, [{ n: 1, day: before.day, earnings: r2(life), cups: before.lifetimeCups, zest: z }]), 'one history row: ' + JSON.stringify(NF.history));
  ok(before.milestonesDone.filter(isCh2).every((id) => ns.milestonesDone.includes(id)) && ns.milestonesDone.includes('franchise1') &&
    deq(ns.milestonesDone.filter((id) => !isCh2(id)), ['park']), 'chapter-2 goals are kept, chapter 1 starts over (the scout\'s park pays again): ' + ns.milestonesDone);
  // reset
  ok(ns.day === 1 && ns.phase === 'prep' && ns.seed === 9090 && ns.v === 3 && ns.lifetimeEarnings === 0 && ns.lifetimeCups === 0 && ns.won === false && ns.truck === null &&
    ns.regulars.length === 0 && ns.nextRegular === 1 && ns.history.length === 0 && ns.lastResult === null && deq(ns.flavors, ['classic']) && ns.flavor === 'classic' &&
    D.upgrades.every((u) => ns.upgrades[u.id] === 0) && ns.location === 'street' && ns.boosts.length === 0 && ns.groceriesLast === 0 && ITEMS.every((it) => ns.stock[it] === 0) &&
    deq(ns.stats, { days: 0, bestProfit: 0, bestCups: 0, tips: 0, served: 0, bestStreak: 0, perfect: 0, bells: 0, tipsTaken: 0, bestParade: 0 }) && deq(ns.recipe, { lemons: D.recipe.lemons.start, sugar: D.recipe.sugar.start, ice: D.recipe.ice.start }) &&
    ns.price === D.price.start, 'everything else starts over: ' + JSON.stringify({ day: ns.day, truck: ns.truck, stats: ns.stats, flavors: ns.flavors }));
  // perks shape the new franchise
  ok(deq(ns.unlockedLocations, ['street', 'park']), 'Location scout 1 opens Meadow Park: ' + ns.unlockedLocations);
  ok(ns.cash === r2(D.startCash + 2 * perkDef('seed').per + D.byId(D.milestones, 'park').reward), 'seed money 2 + the park goal: ' + ns.cash);
  ok(ns.reputation === D.startReputation + perkDef('fame').per, 'Head start 1: ' + ns.reputation);
  // events and the save
  const seq = cap.all().map((e) => e[0]);
  ok(seq.indexOf('franchise') >= 0 && seq.indexOf('franchise') < seq.indexOf('phase') && deq(cap.of('phase')[0], { from: 'results', to: 'prep' }) && cap.of('chapter').length === 0 &&
    seq.lastIndexOf('milestone') > seq.indexOf('phase') && deq(cap.of('milestone').map((m) => m.id).sort(), ['franchise1', 'park']) && cap.of('save').length >= 1, 'events: ' + seq.join(' '));
  ok(deq(cap.of('franchise')[0], { number: 2, zest: z, perks: NF.perks }), 'franchise payload');
  ok(Sim.hasSave() && JSON.parse(disk.get(SS.SAVE_KEY)).franchise.level === 1, 'the new franchise is saved');
  roundTrip('new franchise');
  const fi = Sim.franchiseInfo();
  ok(!fi.ready && fi.level === 1 && fi.number === 2 && fi.zestNow === 0 && deq(fi.history, NF.history) && fi.career.earnings === NF.career.earnings, 'franchiseInfo after: ' + JSON.stringify(fi));
  // refusals
  let no = Sim.franchise();
  ok(!no.ok && /Lemonade mogul/.test(no.reason) && SS.state.day === 1, 'not ready: ' + no.reason);
  ok(Sim.startDay().ok, 'franchise #2 opens');
  SS.state.milestonesDone.push('mogul');
  no = Sim.franchise();
  ok(!no.ok && /not while/.test(no.reason) && SS.state.phase === 'day', 'never mid-day: ' + no.reason);
  SS.state.milestonesDone.pop();
  Sim.closeEarly(); Sim.nextDay();
  // two more: 'Chain reaction' at three, the chapter opens only once, a history row per hand-over
  const capC = capture(['chapter', 'win']);
  for (let k = 2; k <= 3; k++) { reachMogul(); ok(Sim.franchise(9090 + k).ok, 'franchise #' + (k + 1)); }
  capC.stop();
  const H = SS.state.franchise.history;
  ok(capC.of('chapter').length === 0 && deq(capC.of('win').map((p) => p.franchise), [1, 2]), 'win carries the franchise level; chapter 2 opens only once');
  ok(SS.state.franchise.level === 3 && SS.state.milestonesDone.includes('franchise3') && deq(H.map((h) => h.n), [1, 2, 3]) && H.every((h) => h.earnings >= MOGUL.target), 'three franchises: ' + JSON.stringify(H));
  checkState('franchise #4');
}

/* perks: prices, texts, levels, and effects that are applied and bounded */
{
  let st = morningOf(909, 6);
  const F = st.franchise;
  let info = Sim.perkInfo();
  ok(info.length === D.perks.length && info.every((p, i) => p.id === D.perks[i].id && p.name === D.perks[i].name && isStr(p.desc) && isStr(p.icon) && p.level === 0 && p.max === D.perks[i].max &&
    p.cost === D.perks[i].cost[0] && p.now === 'No bonus yet' && isStr(p.next) && p.canBuy === false && /more Golden Zest/.test(p.reason)), 'perkInfo with no Zest: ' + JSON.stringify(info[0]));
  ok(!Sim.buyPerk('brand').ok && !Sim.buyPerk('bogus').ok && Sim.perkLevel('brand') === 0 && Sim.perkLevel('bogus') === 0, 'no Zest, no perks');
  const m0 = Object.assign({}, st.market), brew0 = Sim.brewTime(), serve0 = Sim.serveTime();
  F.zest = F.zestTotal = 200;
  const cap = capture(['perk:buy', 'cart']);
  ok(Sim.buyPerk('brand').ok && F.zest === 198 && Sim.perkLevel('brand') === 1 && deq(cap.of('perk:buy')[0], { id: 'brand', level: 1 }), 'buy a perk with Zest');
  ok(Sim.buyPerk('brand').ok && Sim.perkInfo()[0].now === '+16% more walkers' && Sim.perkInfo()[0].next === '+24% more walkers' && Sim.perkInfo()[0].cost === perkDef('brand').cost[2], 'perk texts in plain words: ' + JSON.stringify(Sim.perkInfo()[0]));
  let spent = 2 + 3;
  D.perks.forEach((d) => { while (Sim.perkLevel(d.id) < d.max) { spent += d.cost[Sim.perkLevel(d.id)]; ok(Sim.buyPerk(d.id).ok, 'buy ' + d.id); } });
  cap.stop();
  ok(F.zest === 200 - spent && F.zestTotal === 200 && cap.of('perk:buy').length === D.perks.reduce((a, d) => a + d.max, 0), 'Zest spent: ' + spent);
  info = Sim.perkInfo();
  ok(info.every((p) => p.level === p.max && p.cost === null && p.next === '' && !p.canBuy && /top level/.test(p.reason)) && !Sim.buyPerk('brand').ok && Sim.perkLevel('brand') === 5, 'every perk maxed: ' + JSON.stringify(info[0]));
  const texts = {};
  info.forEach((p) => { texts[p.id] = p.now; });
  ok(deq(texts, { brand: '+40% more walkers', premium: 'Customers pay up to 25% more', seed: 'Start with ' + SS.fmtMoney(D.startCash + 200) + ' cash', fame: 'Start with 2.9 stars',
    crew: '40% faster mixing and pouring', tips: '+60% more tips', scout: 'Meadow Park and Driftwood Beach open from day 1', wholesale: 'Supplies 20% cheaper' }), 'perk texts at the top: ' + JSON.stringify(texts));
  // Trained crew: exactly 40% faster; Wholesale: this morning's market re-priced at once
  ok(Math.abs(brew0 / Sim.brewTime() - 1.4) < 1e-9 && Math.abs(serve0 / Sim.serveTime() - 1.4) < 1e-9, 'crew: brew ' + brew0 + ' -> ' + Sim.brewTime());
  ok(cap.of('cart').length >= 4 && ITEMS.every((it) => st.market[it] <= m0[it] && Math.abs(st.market[it] - m0[it] * 0.8) <= 0.05 + 1e-9), 'wholesale 4: 20% off this morning: ' + JSON.stringify([m0, st.market]));
  st.day++; Sim.startPrep();
  const mW = Object.assign({}, st.market);
  F.perks.wholesale = 0; Sim.startPrep();
  const mP = Object.assign({}, st.market);
  F.perks.wholesale = 4; Sim.startPrep();
  ok(deq(st.market, mW) && ITEMS.every((it) => mW[it] <= mP[it] && Math.abs(mW[it] - mP[it] * 0.8) <= 0.05 + 1e-9), 'later mornings roll with the discount too: ' + JSON.stringify([mP, mW]));
  // perks in the shop phases only
  wellRun(st, null, 1.2);
  ok(Sim.startDay().ok, 'perk test day');
  F.perks.brand = 4; F.zest = 99;
  const midDay = Sim.buyPerk('brand');
  ok(!midDay.ok && /before you open/.test(midDay.reason) && Sim.perkLevel('brand') === 4, 'no perks mid-day: ' + midDay.reason);
  Sim.closeEarly();
  // brand, premium and tips, measured on the same days with and without
  const measure = (perks, price) => {
    let passed = 0, served = 0, pricey = 0, tips = 0;
    for (const seed of [21, 22, 23, 24]) {
      for (const day of [9, 10]) {
        const s = morningOf(seed, day);
        Object.assign(s.franchise.perks, { brand: 0, premium: 0, tips: 0, crew: 0, wholesale: 0 }, perks);
        wellRun(s, null, price);
        const ids = new Set(), c = capture(['tip:drop', 'tip:collect']);
        runDay();
        c.stop();
        c.of('tip:drop').concat(c.of('tip:collect')).forEach((p) => ids.add(p.tip.id));
        const p = SS.state.lastResult.people;
        passed += p.passed; served += p.served; pricey += p.pricey; tips += ids.size;
      }
    }
    return { passed, served, pricey, tips };
  };
  const base = measure({}, 1.9), brand = measure({ brand: 5 }, 1.9), premium = measure({ premium: 5 }, 1.9), base1 = measure({}, 0.9), lucky = measure({ tips: 3 }, 0.9);
  console.log('\nPerks at the top vs none (4 seeds x 2 days): walkers ' + base.passed + ' -> ' + brand.passed + ', served at $1.90 ' + base.served + ' -> ' + premium.served +
    ' (walked off on price ' + base.pricey + ' -> ' + premium.pricey + '), tips at $0.90 ' + base1.tips + ' -> ' + lucky.tips);
  ok(brand.passed / base.passed > 1.25 && brand.passed / base.passed < 1.55, 'Famous brand 5: about 40% more walkers');
  ok(premium.served > base.served * 1.1 && premium.pricey < base.pricey * 0.8, 'Premium name 5: more people pay a high price');
  ok(base1.tips >= 20 && lucky.tips / base1.tips > 1.2 && lucky.tips / base1.tips < 2.2, 'Lucky jar 3: more tips');
}

/* the perfect squeeze: judging, combo and bonus maths, and the meter */
{
  const st = morningOf(1212, 8);
  wellRun(st, null, 1.0);
  st.settings.speed = 1;
  st.franchise.ch2 = true; st.franchise.career.perfect = 20;
  ok(Sim.squeezeInfo() === null, 'no meter in the morning');
  const startCap = capture(['squeeze:start']);
  Sim.startDay();
  const td = SS.state.today, n = Sim.cupsPerPitcher();
  ok(td.squeeze === null && Sim.squeezeInfo() === null && startCap.of('squeeze:start').length === 0, 'the opening pitcher, ready at once, has no meter');
  startCap.stop();
  const cap = capture(['squeeze', 'squeeze:start', 'milestone']);
  let batches = 0;
  const nextBatch = () => { td.pitcher.cups = 0; for (let i = 0; i < 10 && td.pitcher.brew === null; i++) Sim.update(1 / 60); batches++; ok(td.pitcher.brew !== null && !!td.squeeze, 'a batch is mixing'); };
  const aim = (pos) => { td.squeeze.t0 = td.clock - pos / 2 * SQ.period; };        // the lemon at `pos`, on its way across
  const lastSq = () => { const a = cap.of('squeeze'); return a[a.length - 1]; };
  const finish = (first) => {           // run the batch to the end -> the cups it poured into the pitcher
    const c = capture(['brew:done']);
    if (first) first();
    for (let i = 0; i < 2000 && td.pitcher.brew !== null; i++) Sim.update(1 / 60);
    c.stop();
    return c.of('brew:done').length === 1 ? c.of('brew:done')[0].cups : -1;
  };
  const want = (combo) => Math.ceil(n * (SQ.bonus + Math.min(combo, SQ.comboMax) * SQ.comboStep) - 1e-9);
  const tapAt = (pos) => { aim(pos); const b0 = td.pitcher.brew, k = cap.of('squeeze').length, done = Sim.tapStand(); return { done, b0, b1: td.pitcher.brew, judged: cap.of('squeeze').length - k }; };
  for (let k = 0; k < 7; k++) {
    nextBatch();
    const i0 = Sim.squeezeInfo();
    ok(!!i0 && !i0.judged && i0.grade === null && i0.combo === k, 'meter before the tap: ' + JSON.stringify(i0));
    const t = tapAt(0.5), ev = lastSq();
    ok(t.done && t.judged === 1 && ev.grade === 'perfect' && ev.bonus === want(k) && ev.combo === k + 1, 'perfect #' + (k + 1) + ': ' + JSON.stringify(ev) + ' want ' + want(k));
    ok(Math.abs(t.b1 - Math.min(1, t.b0 + Sim.TUNE.tapBoost)) < 1e-9 && Sim.squeezeInfo().judged && Sim.squeezeInfo().grade === 'perfect', 'the judged tap still speeds the mix');
    const cups = finish(() => {
      Sim.update(0.07); Sim.update(0.07);
      if (td.pitcher.brew !== null) { const t2 = tapAt(0.5); ok(t2.done && t2.judged === 0, 'only the first tap of a batch is judged'); }
    });
    ok(cups === n + want(k), 'a perfect squeeze tops the pitcher up: ' + cups + ' want ' + (n + want(k)));
  }
  ok(want(6) === Math.ceil(n * (SQ.bonus + SQ.comboMax * SQ.comboStep) - 1e-9) && want(6) === want(5), 'the combo counts up to ' + SQ.comboMax);
  ok(SS.state.stats.perfect === 7 && Sim.franchiseInfo().career.perfect === 27, 'perfect squeezes counted');
  ok(cap.of('milestone').filter((m) => m.id === 'perfect25').length === 1 && SS.state.milestonesDone.includes('perfect25'), '"Squeeze master" pays live at the 25th');
  const grade = (pos) => { nextBatch(); tapAt(pos); const ev = lastSq(); const cups = finish(); return { ev, cups }; };
  let g = grade(0.35);
  ok(g.ev.grade === 'good' && g.ev.bonus === 0 && g.ev.combo === 0 && g.cups === n, 'good: an ordinary tap, and the combo is gone');
  g = grade(0.5);
  ok(g.ev.combo === 1 && g.ev.bonus === want(0) && g.cups === n + want(0), 'perfect again starts from the base bonus');
  nextBatch(); ok(finish() === n, 'a batch left alone');
  g = grade(0.5);
  ok(g.ev.combo === 1 && g.ev.bonus === want(0), 'an untouched batch breaks the run of perfects');
  g = grade(0.1);
  ok(g.ev.grade === 'miss' && g.ev.combo === 0 && g.cups === n, 'miss');
  ok(grade(SQ.perfect[0]).ev.grade === 'perfect' && grade(SQ.perfect[1]).ev.grade === 'perfect' && grade(SQ.perfect[0] - 0.01).ev.grade === 'good' &&
    grade(SQ.good[1]).ev.grade === 'good' && grade(SQ.good[1] + 0.01).ev.grade === 'miss', 'zone edges');
  // the meter is a triangle wave, at the same real speed at any game speed
  nextBatch();
  const s = td.squeeze;
  [[0, 0], [0.25, 0.5], [0.5, 1], [0.75, 0.5], [1, 0], [1.125, 0.25]].forEach(([u, pos]) => { s.t0 = td.clock - u * SQ.period; ok(Math.abs(Sim.squeezeInfo().pos - pos) < 1e-9, 'pos at ' + u + ' of a period: ' + Sim.squeezeInfo().pos); });
  SS.state.settings.speed = 2; s.t0 = td.clock - 0.5 * SQ.period;
  ok(Math.abs(Sim.squeezeInfo().pos - 0.5) < 1e-9, 'at 2x the lemon still crosses in real seconds');
  SS.state.settings.speed = 1;
  finish();
  ok(Sim.squeezeInfo() === null && cap.of('squeeze:start').length === batches, 'one squeeze:start per mixed batch, no meter once it is done');
  cap.stop();
  Sim.closeEarly();
  ok(SS.state.stats.perfect === 11, 'perfects this run: ' + SS.state.stats.perfect);
  roundTrip('after squeezing');
}

/* a v2 save (before franchising) loads as v3 with defaults; junk franchise data is cleaned */
{
  const v2 = { v: 2, phase: 'results', day: 50, cash: 900, seed: 41, lifetimeEarnings: 12000, lifetimeCups: 9000, reputation: 4.6, location: 'street',
    milestonesDone: ['first', 'mogul'], stats: { days: 49, bestProfit: 300, bestCups: 140, tips: 50, served: 8000, bestStreak: 12 }, tutorial: { done: true }, won: true,
    lastResult: { day: 50, profit: 200, cups: 120 } };
  disk.set(SS.SAVE_KEY, JSON.stringify(v2));
  ok(Sim.continueGame() === true && SS.state.phase === 'results', 'a v2 save loads');
  checkState('v2 save');
  const def = { level: 0, ch2: true, zest: 0, zestTotal: 0, perks: {}, career: { earnings: 0, cups: 0, days: 0, perfect: 0 }, history: [] };
  D.perks.forEach((p) => { def.perks[p.id] = 0; });
  ok(deq(SS.state.franchise, def) && SS.state.stats.perfect === 0 && SS.state.v === 3, 'v2 save after mogul: default franchise with chapter 2 open: ' + JSON.stringify(SS.state.franchise));
  ok(Sim.franchiseInfo().ready && Sim.franchiseInfo().zestNow === zestOf(12000), 'and it can franchise');
  Sim.save();
  ok(JSON.parse(disk.get(SS.SAVE_KEY)).v === 3, 'saved back as v3');
  roundTrip('v2 save');
  disk.set(SS.SAVE_KEY, JSON.stringify(Object.assign({}, v2, { milestonesDone: ['first'], won: false, lifetimeEarnings: 900 })));
  ok(Sim.continueGame() && SS.state.franchise.ch2 === false && !Sim.franchiseInfo().ready, 'v2 save before mogul: chapter 2 locked');
  const hist = [null, 'x', { n: 0, day: 3, earnings: 100.5, cups: 7.9, zest: -2 }];
  for (let i = 0; i < 40; i++) hist.push({ n: i + 2, day: 30, earnings: 12000, cups: 9000, zest: 4 });
  disk.set(SS.SAVE_KEY, JSON.stringify(Object.assign({}, v2, { milestonesDone: ['first'], v: 3,
    franchise: { level: -3, ch2: 'yes', zest: 50, zestTotal: 10, perks: { brand: 99, premium: 2.7, bogus: 4, scout: -1 }, career: { earnings: -5, cups: 'x', days: 12.9, perfect: 3 }, history: hist } })));
  ok(Sim.continueGame(), 'a junk franchise loads');
  checkState('junk franchise');
  const J = SS.state.franchise;
  ok(J.level === 0 && J.ch2 === false && J.zestTotal === 10 && J.zest === 10 && J.perks.brand === 5 && J.perks.premium === 2 && J.perks.scout === 0 && !('bogus' in J.perks) &&
    deq(J.career, { earnings: 0, cups: 0, days: 12, perfect: 3 }) && J.history.length === D.franchise.historyMax && J.history[J.history.length - 1].n === 41, 'junk franchise cleaned: ' + JSON.stringify(Object.assign({}, J, { history: J.history.length })));
  roundTrip('junk franchise');
  // a save that says chapter 2 is shut although its goals or franchises say otherwise opens it
  [{ milestonesDone: ['first', 'legend'], franchise: { ch2: false } }, { milestonesDone: ['first'], franchise: { level: 2, ch2: false } }].forEach((o, i) => {
    disk.set(SS.SAVE_KEY, JSON.stringify(Object.assign({}, v2, { v: 3, won: false }, o)));
    ok(Sim.continueGame() && SS.state.franchise.ch2 === true, 'chapter 2 opened from the save #' + i);
    checkState('ch2 from save #' + i);
  });
}

/* several franchises in a row: with its perks, the same town is quicker to Lemonade mogul */
{
  const PRIORITY = ['brand', 'premium', 'crew', 'wholesale', 'tips'];      // perks that work at once (seed money, head start and the scout wait for the next franchise)
  const rows = [];
  for (const seed of [...new Set([SEEDS[0], SEEDS[SEEDS.length - 1]])]) {
    disk.clear(); Sim.newGame(seed);
    const days = [], cap = capture(['chapter', 'franchise:ready', 'franchise']);
    let zest = 0;
    for (let run = 0; run < 2; run++) {
      days.push(playRun(competentBot(), 90, 'franchise ' + seed + '/run' + (run + 1)));
      if (!ok(days[run] !== null, 'run ' + (run + 1) + ' should reach mogul (seed ' + seed + ')')) break;
      if (run) break;
      ok(Sim.franchise(seed).ok, 'franchise after run 1');           // the same town again, so only the perks and the Zest goals differ
      zest = SS.state.franchise.zest;
      for (let guard = 0; guard < 50; guard++) {
        const pick = Sim.perkInfo().filter((p) => p.canBuy && PRIORITY.includes(p.id)).sort((a, b) => a.cost - b.cost || PRIORITY.indexOf(a.id) - PRIORITY.indexOf(b.id))[0];
        if (!pick || !Sim.buyPerk(pick.id).ok) break;
      }
    }
    cap.stop();
    ok(cap.of('chapter').length === 1 && cap.of('franchise:ready').length === 2 && cap.of('franchise').length === 1, 'chapter opens once, ready once per run');
    rows.push({ seed, days, zest, perks: Object.assign({}, SS.state.franchise.perks), ch2: SS.state.milestonesDone.filter(isCh2).length });
  }
  console.log('\nFranchises (competent): ' + rows.map((r) => 'seed ' + r.seed + ' mogul day ' + r.days.join(' -> ') + ' (' + r.zest + ' Zest: ' +
    Object.keys(r.perks).filter((k) => r.perks[k]).map((k) => k + ' ' + r.perks[k]).join(', ') + '; ' + r.ch2 + ' empire goals)').join('; '));
  // never later, and sooner over the seeds together: one seed can end its first run a Zest short of a perk (its best day one cup under the 150-cup goal)
  rows.forEach((r) => ok(r.days.length === 2 && r.days[1] <= r.days[0], 'seed ' + r.seed + ': franchise #2 should not reach mogul later than #1: ' + r.days.join(' -> ')));
  ok(rows.reduce((a, r) => a + r.days[1] - r.days[0], 0) < 0, 'franchise #2 should reach mogul sooner than #1 over the seeds together: ' + rows.map((r) => r.days.join(' -> ')).join(', '));
}

/* ---------------------------------------------------------------- *
 * The first five minutes: starter goals, a sure first upgrade, scripted first days, welcome back + daily streak (Rush hour is gone)
 * ---------------------------------------------------------------- */
const STARTER = D.milestones.filter((m) => m.starter);
const goal = (id) => D.byId(D.milestones, id);
/** run fn and return the 'milestone' payloads for id it caused, and how the cash moved */
function paysNow(id, fn) {
  const c = capture(['milestone']), c0 = SS.state.cash, r = fn();
  c.stop();
  return { r, n: c.of('milestone').filter((p) => p.id === id).length, cash: r2(SS.state.cash - c0), phase: SS.state.phase };
}
/** empty the pitcher so the next batch mixes with a meter, and put the lemon in the gold zone */
function aimPerfect() {
  const td = SS.state.today;
  for (let i = 0; i < 2000 && td.pitcher.brew !== null; i++) Sim.update(1 / 60);     // let a batch already mixing finish
  td.pitcher.cups = 0;
  for (let i = 0; i < 10 && td.pitcher.brew === null; i++) Sim.update(1 / 60);
  if (td.squeeze) td.squeeze.t0 = td.clock - 0.25 * SQ.period * (SS.state.settings.speed || 1);
  return !!td.squeeze;
}

/* starter goals pay the moment they happen, once, and are still listed on the results */
{
  ok(STARTER.length === 7 && STARTER.every((m) => !m.chapter && m.reward > 0), 'seven chapter-1 starter goals');
  disk.clear(); Sim.newGame(4321);
  ok(Sim.startDay().ok, 'starter day');
  const td = SS.state.today;
  let p = paysNow('bell1', () => Sim.ringBell());
  ok(p.r === true && p.n === 1 && p.phase === 'day' && p.cash === goal('bell1').reward && SS.state.stats.bells === 1, 'Ding ding pays when the bell rings: ' + JSON.stringify(p));
  td.bell.cd = 0;
  p = paysNow('bell1', () => Sim.ringBell());
  ok(p.r === true && p.n === 0 && p.cash === 0 && SS.state.stats.bells === 2, 'and only once');
  td.tips.push({ id: 9001, x: 300, lane: 0.8, amount: 0.5, ttl: 5 });
  p = paysNow('tip1', () => Sim.collectTip(9001));
  ok(p.r === true && p.n === 1 && p.cash === goal('tip1').reward && td.tipPot === 0.5 && td.tipsEarned === 0.5 && SS.state.stats.tipsTaken === 1, 'Keep the change pays on the tap that picks up a coin, and the coin goes into the pot: ' + JSON.stringify(p));
  ok(aimPerfect(), 'a batch with a meter');
  p = paysNow('perfect1', () => Sim.tapStand());
  ok(p.n === 1 && p.phase === 'day' && SS.state.stats.perfect === 1 && SS.state.milestonesDone.includes('perfect1'), 'Perfect squeeze pays on the perfect tap: ' + JSON.stringify(p));
  for (let i = 0; i < 30; i++) Sim.update(1 / 30);
  ok(aimPerfect(), 'another batch');
  ok(paysNow('perfect1', () => Sim.tapStand()).n === 0 && SS.state.stats.perfect === 2, 'Perfect squeeze pays once');
  const taken = SS.state.stats.tipsTaken;
  SS.state.today.tips.push({ id: 9002, x: 300, lane: 0.8, amount: 0.5, ttl: 5 });
  Sim.closeEarly();
  ok(SS.state.stats.tipsTaken === taken, 'a coin swept up at closing is not one the player collected');
  const res = SS.state.lastResult;
  ok(['bell1', 'tip1', 'perfect1'].every((id) => res.milestones.filter((x) => x === id).length === 1), 'paid live, listed once on the results: ' + res.milestones);
  ok(SS.state.stats.bells === 2 && SS.state.stats.perfect === 2, 'the counters keep counting after the goal');
  roundTrip('starter counters');
  Sim.nextDay();
  SS.state.cash = Math.max(SS.state.cash, 60);
  p = paysNow('upgrade1', () => Sim.buyUpgrade('sign'));
  ok(p.r.ok && p.n === 1 && p.phase === 'prep' && p.cash === r2(goal('upgrade1').reward - D.byId(D.upgrades, 'sign').levels[0].cost), 'Spruce it up pays in the shop: ' + JSON.stringify(p));
  // the first regular: paid on the spot, right after 'regular:new'
  let seq = [];
  for (let seed = 1; seed < 30 && !seq.includes('regular:new'); seed++) {
    const st = morningOf(seed, 3);
    wellRun(st, [], 0.8);
    const c = capture(['regular:new', 'milestone']);
    runDay((s) => s.regulars.length > 0);
    c.stop();
    seq = c.all().map(([n, x]) => (n === 'milestone' ? x.id : n));
    if (SS.state.phase === 'day') Sim.closeEarly();
  }
  ok(seq.indexOf('regular:new') >= 0 && seq[seq.indexOf('regular:new') + 1] === 'regular1', 'A familiar face pays the moment the first regular signs up: ' + seq.join(' '));
}

/* old saves without the new fields load; junk in them is cleaned */
{
  NOW = NOON0;
  disk.set(SS.SAVE_KEY, JSON.stringify({ v: 3, phase: 'results', day: 6, cash: 40, seed: 8, stats: { days: 5, perfect: 2 }, milestonesDone: ['first'],
    history: [{ day: 5, profit: 20, revenue: 30, cups: 30 }], lastResult: { day: 6, profit: 10, cups: 20 } }));
  const cap = capture(['greet', 'cash']);
  ok(Sim.continueGame() === true, 'a save from before the first-five-minutes update loads');
  cap.stop();
  checkState('pre-five save');
  const st = SS.state;
  ok(st.stats.bells === 0 && st.stats.tipsTaken === 0 && st.stats.bestParade === 0 && st.stats.perfect === 2 && st.seen === 0 && deq(st.daily, { last: '', streak: 0 }) &&
    st.lastResult.parade === null && st.cash === 40 && I5.every((id) => st.items[id] === 0 && st.rings[id] === 0),
    'new fields start at zero: ' + JSON.stringify([st.stats, st.seen, st.daily, st.lastResult.parade, st.items, st.rings]));
  const g = cap.of('greet');
  ok(!cap.of('cash').length && g.length === 1 && g[0].welcome === 0 && g[0].daily && g[0].daily.day === 1,
    'no welcome gift (the old save never said when it was saved), but day 1 of the streak is waiting: ' + JSON.stringify(g));
  ok(STARTER.every((m) => !Sim.milestoneProgress(m.id).done && (m.kind === 'perfectRun' ? Sim.milestoneProgress(m.id).value === 2 : true)), 'starter goals are earned from here on, no back-pay');
  roundTrip('pre-five save');
  Sim.nextDay();
  ok(Sim.startDay().ok && paysNow('bell1', () => Sim.ringBell()).n === 1, 'an old save earns Ding ding as it plays');
  Sim.closeEarly();
  disk.set(SS.SAVE_KEY, JSON.stringify({ v: 3, phase: 'prep', day: 4, cash: 40, seed: 8, seen: -5, daily: { last: 'yesterday', streak: 99 },
    stats: { bells: 'x', tipsTaken: 2.7, bestParade: -3 }, items: { megaphone: 99, chime: -2, golden: 'x', bogus: 5 }, rings: { rainbow: 4.8, friend: 1e9 },
    lastResult: { day: 3, rush: { served: 4.6, bonus: 2, best: 9 }, parade: { groups: 3.7, served: 9, bonus: -2, item: 'nope' } } }));
  ok(Sim.continueGame(), 'a junk save loads');
  checkState('junk five save');
  ok(SS.state.stats.bells === 0 && SS.state.stats.tipsTaken === 2 && SS.state.stats.bestParade === 0 && SS.state.seen === 0 && deq(SS.state.daily, { last: '', streak: 7 }) &&
    deq(SS.state.lastResult.parade, { groups: 3, served: 3, bonus: 0, item: null }) && !('rush' in SS.state.lastResult) &&
    deq(SS.state.items, { megaphone: IR.maxEach, chime: 0, rainbow: 0, friend: 0, golden: 0 }) && deq(SS.state.rings, { megaphone: 0, chime: 0, rainbow: 4, friend: IR.maxRings, golden: 0 }),
    'junk cleaned (an old Rush hour result line is dropped): ' + JSON.stringify([SS.state.stats, SS.state.seen, SS.state.daily, SS.state.lastResult.parade, SS.state.items, SS.state.rings]));
  disk.set(SS.SAVE_KEY, JSON.stringify({ v: 3, phase: 'prep', day: 4, cash: 40, seed: 8, seen: NOW - 1000, daily: { last: '2020-02-30', streak: 3.9 } }));
  ok(Sim.continueGame() && SS.state.seen === NOW - 1000 && deq(SS.state.daily, { last: '2020-02-30', streak: 3 }), 'well-formed fields are kept: ' + JSON.stringify([SS.state.seen, SS.state.daily]));
}

/* scripted first days, in the first run only: the fair on day 2, Mom on day 3 at groceriesAt; a reload of the morning shows the same */
{
  const momAt = Math.round(D.script.groceriesAt * SS.DAY_LENGTH * 10) / 10;
  let later = { fair: 0, mom: 0, n: 0 };
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    for (const level of [0, 1]) {
      disk.clear(); Sim.newGame(seed);
      SS.state.franchise.level = level;
      Sim.startDay(); Sim.closeEarly(); Sim.nextDay();
      const fair = !!SS.state.event && SS.state.event.id === 'fair';
      SS.state = null; Sim.init(); Sim.continueGame();
      ok(fair === (!!SS.state.event && SS.state.event.id === 'fair'), 'a reload of the day-2 morning keeps its news');
      ok(Sim.startDay().ok && SS.state.today.groceries === null, 'no Mom before day 3');
      if (fair) ok(SS.state.today && eventLike(SS.state.event), 'the fair runs all day 2');
      Sim.closeEarly(); Sim.nextDay();
      ok(Sim.startDay().ok, 'day 3 opens');
      const bags = SS.state.today.groceries;
      Sim.closeEarly();
      SS.state = null; Sim.init(); Sim.continueGame();        // the day-3 morning again (its save is from before Mom came)
      Sim.nextDay !== null && SS.state.phase === 'results' && Sim.nextDay();
      if (level === 0) {
        ok(fair, 'run 1, seed ' + seed + ': day 2 is the street fair');
        ok(!!bags && bags.at === momAt && ITEMS.filter((it) => bags.items[it] > 0).length >= 2, 'run 1, seed ' + seed + ': Mom comes on day 3 at ' + momAt + ' s: ' + JSON.stringify(bags));
      } else { later.n++; if (fair) later.fair++; if (bags) later.mom++; }
    }
  }
  ok(later.fair === 0 && later.mom < later.n, 'a franchise rolls its news and Mom as before: ' + JSON.stringify(later));
  // the same day-3 run after a reload of that morning
  disk.clear(); Sim.newGame(3); Sim.startDay(); Sim.closeEarly(); Sim.nextDay(); Sim.startDay(); Sim.closeEarly(); Sim.nextDay();
  Sim.startDay(); const a = JSON.stringify(SS.state.today.groceries); Sim.closeEarly();
  disk.clear(); Sim.newGame(3); Sim.startDay(); Sim.closeEarly(); Sim.nextDay(); Sim.startDay(); Sim.closeEarly(); Sim.nextDay();
  SS.state = null; Sim.init(); Sim.continueGame(); Sim.startDay();
  ok(JSON.stringify(SS.state.today.groceries) === a, 'Mom\'s day-3 run is the same after a reload: ' + a);
  Sim.closeEarly();
}
function eventLike(e) { return isEvent(e) && e !== null; }

/* a sure first upgrade: on day 2 with no upgrade, Squeezy tops the cash up to exactly the cheapest upgrade beside the cart, only when needed */
{
  const cheap = Math.min(...D.upgrades.map((u) => u.levels[0].cost));
  const toDay2 = (cash, up) => {
    disk.clear(); Sim.newGame(77);
    Sim.startDay(); Sim.closeEarly();
    SS.state.cash = cash;
    if (up) SS.state.upgrades[up] = 1;
    const c = capture(['phase', 'gift', 'cash', 'save']);
    Sim.nextDay();
    c.stop();
    return c;
  };
  let c = toDay2(3);
  const st = SS.state, gift = c.of('gift'), seq = c.all().map((e) => e[0]);
  ok(gift.length === 1 && gift[0].why === 'upgrade' && Math.abs(st.cash - Sim.cartCost() - Sim.rent() - cheap) < 0.006, 'the gift leaves exactly the cheapest upgrade beside the cart: ' + JSON.stringify([gift, st.cash, Sim.cartCost()]));
  ok(seq.indexOf('gift') > seq.indexOf('phase') && seq.lastIndexOf('save') > seq.indexOf('gift') && c.of('cash').some((p) => p.reason === 'gift' && p.delta === gift[0].amount), 'gift after the phase, saved with the morning: ' + seq.join(' '));
  ok(JSON.parse(disk.get(SS.SAVE_KEY)).cash === st.cash, 'the save holds the gift');
  const cart0 = Sim.cartCost(), sign = D.upgrades.find((u) => u.levels[0].cost === cheap).id;
  ok(Sim.buyUpgrade(sign).ok && Sim.cartCost() === cart0 && Sim.prepInfo().canStart, 'the cheapest upgrade can be bought and the stand still opens with its cart');
  SS.state = null; Sim.init();
  c = capture(['gift']); Sim.continueGame(); c.stop();
  ok(c.of('gift').length === 0, 'a reload of that morning gives nothing more');
  c = toDay2(200);
  ok(c.of('gift').length === 0 && SS.state.cash === 200, 'enough cash already: no gift');
  c = toDay2(3, 'cooler');
  ok(c.of('gift').length === 0, 'an upgrade already owned: no gift');
  disk.clear(); Sim.newGame(77);
  for (let d = 1; d < 3; d++) { Sim.startDay(); Sim.closeEarly(); SS.state.upgrades.sign = 0; SS.state.cash = 3; c = capture(['gift']); Sim.nextDay(); c.stop(); }
  ok(SS.state.day === 3 && c.of('gift').length === 0, 'only on day ' + D.starter.grantDay);
}

/* Limited items, special rings, the Golden Bell Parade, closing time, rain, and purchase safety */
{
  const zero = () => ({ megaphone: 0, chime: 0, rainbow: 0, friend: 0, golden: 0 });
  // --- purchase safety (a player's report: a Dex deal bought itself): nothing changes without confirmed: true
  let st = morningOf(31, 4);
  st.cash = 2000; st.items = zero(); st.items.megaphone = 2; st.items.chime = 1;
  st.dealer = { day: st.day, offers: [{ id: 'flyers', kind: 'boost', sold: false }, { id: 'cotton', kind: 'limited', sold: false }, { id: 'friend', kind: 'item', sold: false }] };
  const snap = () => JSON.stringify([st.cash, st.items, st.rings, st.dealer, st.boosts, st.flavors, st.flavor]);
  const before = snap();
  const refused = [Sim.buyDeal('flyers'), Sim.buyDeal('cotton', {}), Sim.buyDeal('friend', { confirmed: 'yes' }), Sim.buyItem('megaphone'),
    Sim.buyItem('chime', { confirmed: 1 }), Sim.swapItems('m2c'), Sim.exchangeItem('chime', null)];
  ok(refused.every((r) => r && r.ok === false && isStr(r.reason)) && snap() === before, 'purchase safety: nothing is bought, swapped or traded in without confirmed: true: ' + JSON.stringify(refused));
  const cash0 = st.cash, dexCost = D.items5.friend.dexCost;
  ok(Sim.buyDeal('friend', CONF).ok && st.items.friend === 1 && st.cash === r2(cash0 - dexCost), 'Dex sells an item once it is confirmed');
  const again = [Sim.buyDeal('friend', CONF), Sim.buyDeal('friend', CONF)];
  ok(again.every((r) => !r.ok) && st.items.friend === 1 && st.cash === r2(cash0 - dexCost), 'repeated confirmed buys of one offer buy it once: ' + JSON.stringify(again));
  ok(Sim.dealerInfo().offers.some((o) => o.kind === 'item' && o.id === 'friend' && o.sold && o.rarity === 'epic'), 'dealerInfo shows the item offer, sold, with its rarity');

  // --- the Shop sells the two commons for cash, nothing else; caps
  ok(Sim.buyItem('megaphone', CONF).ok && st.items.megaphone === 3, 'the Shop sells a Brass Megaphone');
  ok(!Sim.buyItem('megaphone', CONF).ok && st.items.megaphone === IR.maxEach, 'items stop at maxEach');
  ok(['rainbow', 'friend', 'golden'].every((id) => !Sim.buyItem(id, CONF).ok), 'the Shop sells only the commons');
  const info = Sim.itemInfo();
  ok(info.length === 5 && info.every((x) => I5.includes(x.id) && isStr(x.name) && isStr(x.rarity) && isStr(x.ring.name) && x.held === st.items[x.id] && typeof x.canBuy === 'boolean' &&
    (x.canBuy || isStr(x.reason)) && typeof x.canExchange === 'boolean' && (x.canExchange || isStr(x.exchangeReason))), 'itemInfo: ' + JSON.stringify(info[0]));

  // --- swaps and trade-ins conserve items and rings exactly
  const total = () => I5.reduce((a, id) => a + st.items[id], 0);
  const t0 = total();
  ok(Sim.swapItems('m2c', CONF).ok && st.items.megaphone === 2 && st.items.chime === 2 && total() === t0, 'a same-rarity swap trades one for one');
  ok(Sim.swapItems('up-rainbow', CONF).ok && st.items.megaphone === 1 && st.items.chime === 1 && st.items.rainbow === 1 && total() === t0 - 1, 'a trade-up takes two and gives one');
  ok(Sim.exchangeItem('rainbow', CONF).ok && st.items.rainbow === 0 && st.rings.rainbow === D.items5.rainbow.charges, 'a trade-in at the bell turns one item into its rings');
  let fuzzOk = true, why = '';
  for (let i = 0; i < 4000; i++) {
    const it0 = Object.assign({}, st.items), rg0 = Object.assign({}, st.rings), c0 = st.cash, k = i % 3;
    if (k === 0) {
      const sw = IR.swaps[(i * 7) % IR.swaps.length], r = Sim.swapItems(sw.id, CONF);
      I5.forEach((id) => { if (st.items[id] !== (r.ok ? it0[id] - (sw.give[id] || 0) + (sw.get[id] || 0) : it0[id])) { fuzzOk = false; why = 'swap ' + sw.id; } });
    } else if (k === 1) {
      const id = I5[(i * 3) % 5], r = Sim.exchangeItem(id, CONF);
      if (st.items[id] !== it0[id] - (r.ok ? 1 : 0) || st.rings[id] !== rg0[id] + (r.ok ? D.items5[id].charges : 0)) { fuzzOk = false; why = 'exchange ' + id; }
    } else {
      const id = I5[i % 2], r = Sim.buyItem(id, CONF);
      if (st.items[id] !== it0[id] + (r.ok ? 1 : 0) || st.cash !== (r.ok ? r2(c0 - D.items5[id].cash) : c0)) { fuzzOk = false; why = 'buy ' + id; }
    }
    if (I5.some((id) => !isCount(st.items[id]) || st.items[id] > IR.maxEach || !isCount(st.rings[id]) || st.rings[id] > IR.maxRings)) { fuzzOk = false; why = 'caps'; }
    if (i % 60 === 59) { st.rings = zero(); st.cash = 2000; }          // keep trading in and buying possible
  }
  ok(fuzzOk, 'items fuzz: swaps, trade-ins and buys never create or lose an item or a ring (' + why + ')');
  roundTrip('items');
  st = SS.state;

  // --- franchising keeps items and rings, like looks
  st.items = { megaphone: 1, chime: 2, rainbow: 0, friend: 1, golden: 1 }; st.rings = { megaphone: 3, chime: 0, rainbow: 2, friend: 0, golden: 1 };
  const keptI = Object.assign({}, st.items), keptR = Object.assign({}, st.rings);
  st.milestonesDone.push('mogul'); st.lifetimeEarnings = 10000; st.phase = 'prep';
  const fr = Sim.franchise();
  ok(fr.ok && deq(SS.state.items, keptI) && deq(SS.state.rings, keptR), 'franchising keeps items and rings: ' + JSON.stringify([fr, SS.state.items, SS.state.rings]));
  ok(Sim.milestoneProgress('itemset').value === 4, 'the Full set goal counts the kinds you hold');

  // --- special rings: each one really changes the day
  function ringDay(id, opts) {
    opts = opts || {};
    const s = morningOf(opts.seed || 55, 5);
    wellRun(s, opts.regs || null, 1.0);
    s.rings = zero(); s.rings[id] = opts.charges === 0 ? 0 : 2;
    const cap = capture(['sale', 'ring:special', 'ring:end', 'regular:visit', 'regular:new', 'customer:spawn']);
    let at = -1, refusedOk = null, coldBefore = 0, rethink = 0;
    runDay((x) => {
      const td = x.today;
      if (opts.rain) td.weatherNow = { type: 'rainy', temp: opts.rain };
      if (at < 0 && td.clock >= (opts.at || 6) && td.bell.cd <= 0) {
        if (id === 'megaphone') coldBefore = td.customers.filter((c) => c.state === 'walk' && c._cold).length;
        const r = Sim.ringBell(id);
        at = td.clock;
        if (opts.charges === 0) refusedOk = r === false && td.bell.cd === 0;
        if (id === 'megaphone') rethink = td.customers.filter((c) => c.state === 'walk' && c._cold && !c._decided).length;
      }
      return opts.until ? td.clock >= opts.until : false;
    });
    if (SS.state.phase === 'day') Sim.closeEarly();
    cap.stop();
    return { cap, at, refusedOk, coldBefore, rethink, st: SS.state };
  }
  const priceIn = (d, from, to) => d.cap.all().filter(([n]) => n === 'sale').map(([, p]) => p).filter((p) => p._t >= from && p._t < to);
  // sales carry no clock: stamp each one as it happens
  const stamp = (fn) => { const f = SS.on('sale', (p) => { p._t = SS.state.today ? SS.state.today.clock : 99; }); try { return fn(); } finally { SS.off('sale', f); } };
  let d = stamp(() => ringDay('golden', { until: 40 }));
  let inside = priceIn(d, d.at, d.at + IR.golden.len - 0.05), after = priceIn(d, d.at + IR.golden.len + 0.1, 99);
  ok(d.at >= 0 && inside.length > 0 && inside.every((p) => p.price === 2) && after.every((p) => p.price === 1) && d.st.rings.golden === 1, 'Golden ring: every cup sells for double, for its length: ' + JSON.stringify([inside.length, after.length]));
  d = stamp(() => ringDay('chime', { until: 40 }));
  inside = priceIn(d, d.at, d.at + IR.chime.len - 0.05);
  ok(inside.length > 0 && inside.every((p) => p.price === r2(1 + IR.chime.wtp)), 'Sweet ring: buyers pay 30% more for its length');
  d = ringDay('megaphone', { until: 20 });
  ok(d.coldBefore > 0 && d.rethink === d.coldBefore, 'Megaphone ring: everyone who said no thinks again: ' + JSON.stringify([d.coldBefore, d.rethink]));
  d = ringDay('chime', { charges: 0, until: 12 });
  ok(d.refusedOk === true && d.cap.of('ring:special').length === 0, 'a ring that is not charged is refused, and the bell stays ready');
  const spawnsAfter = (x, t0, t1) => x.cap.of('customer:spawn').filter((p) => p.c && p.c._t0 >= t0 && p.c._t0 < t1).length;
  const tagSpawn = (fn) => { const f = SS.on('customer:spawn', (p) => { p.c._t0 = SS.state.today ? SS.state.today.clock : 0; }); try { return fn(); } finally { SS.off('customer:spawn', f); } };
  let wet = 0, rainbow = 0;
  for (const seed of [61, 62, 63]) {
    const a = tagSpawn(() => ringDay('rainbow', { seed, rain: 13, at: 8, until: 40 })), b = tagSpawn(() => ringDay('rainbow', { seed, rain: 13, at: 8, until: 40, charges: 0 }));
    rainbow += spawnsAfter(a, a.at, a.at + IR.rainbow.len); wet += spawnsAfter(b, b.at, b.at + IR.rainbow.len);
  }
  ok(rainbow > wet * 2.5, 'Rainbow ring: the street fills like a sunny day in the rain: ' + rainbow + ' arrivals vs ' + wet + ' without it');
  const regs = [1, 2, 3, 4, 5, 6].map((n) => mkReg(n, n % 2 ? 'parent' : 'kid', 3));
  let newRegs = 0, newCtl = 0;
  for (const seed of [71, 72, 73]) {
    const a = ringDay('friend', { seed, regs: regs.map((g) => Object.assign({}, g)), at: 3 }), b = ringDay('friend', { seed, regs: regs.map((g) => Object.assign({}, g)), at: 3, charges: 0 });
    newRegs += a.cap.of('regular:new').length; newCtl += b.cap.of('regular:new').length;
  }
  ok(newRegs > newCtl && newRegs >= 3, 'Friendly ring: delighted customers become regulars: ' + newRegs + ' vs ' + newCtl + ' without it');

  // --- the Golden Bell Parade
  function paradeDay(seed, ring, until) {
    const s = morningOf(seed, 4);
    wellRun(s, null, 1.0);
    s.items = zero();
    const cap = capture(['parade:ready', 'parade:missed', 'parade:start', 'parade:group', 'parade:serve', 'parade:end', 'sale', 'item:get']);
    const sizes = {};
    const f = SS.on('parade:group', (p) => { sizes[p.c.id] = p.size; });
    runDay((x) => { const pa = Sim.paradeInfo(); if (ring && pa && pa.state === 'ready' && x.today.bell.cd <= 0) Sim.ringBell(); return until ? until(x) : false; });
    if (SS.state.phase === 'day') Sim.closeEarly();
    SS.off('parade:group', f); cap.stop();
    return { cap, sizes, res: SS.state.lastResult, st: SS.state };
  }
  let groups = 0, served = 0, items = 0, partial = 0, bonusOff = 0, readyOk = true;
  for (const seed of [81, 82, 83, 84, 85, 86]) {
    const p = paradeDay(seed, true);
    const rd = p.cap.of('parade:ready')[0];
    if (!rd || p.cap.of('parade:start').length !== 1) readyOk = false;
    groups += p.res.parade ? p.res.parade.groups : 0; served += p.res.parade ? p.res.parade.served : 0;
    p.cap.of('sale').filter((x) => x.c.group).forEach((x) => { if (x.qty !== p.sizes[x.c.id]) partial++; });
    p.cap.of('parade:serve').forEach((x) => { if (Math.abs(x.paid - r2(r2(x.size * 1.0) * (1 + PA.bonus))) > 0.011) bonusOff++; });
    if (p.res.parade && p.res.parade.served === p.res.parade.groups && p.res.parade.item) items++;
    ok(isResult(p.res) === '' && p.res.parade && Math.abs(p.res.parade.bonus - r2(p.cap.of('parade:serve').reduce((a, x) => a + x.paid - x.size * 1.0, 0))) < 0.02,
      'parade ' + seed + ': the result carries the parade and its bonus: ' + JSON.stringify(p.res.parade));
  }
  ok(readyOk, 'the golden bell glows once a day from day 2, and ringing it starts the parade');
  ok(groups >= 12 && served >= groups * 0.7, 'parade groups come to the stand and get served: ' + served + ' of ' + groups);
  ok(partial === 0, 'a parade group never buys a partial order');
  ok(bonusOff === 0, 'a parade group pays the group bonus on top');
  ok(items > 0, 'serving every group earns the band leader\'s item');
  const miss = paradeDay(87, false);
  ok(miss.cap.of('parade:missed').length === 1 && miss.cap.of('parade:start').length === 0 && miss.res.parade === null, 'an unrung golden bell fades and nothing more happens');
  const d1 = morningOf(88, 1); wellRun(d1, null, 1.0); Sim.startDay();
  ok(SS.state.today.parade === null && Sim.paradeInfo() === null, 'no golden bell on day 1');
  Sim.closeEarly();
  const ats = [], ats2 = [];
  for (const seed of [5, 6, 7]) for (const day of [2, 3, 9]) { wellRun(morningOf(seed, day), null, 1.0); Sim.startDay(); ats.push(SS.state.today.parade.at); Sim.closeEarly(); }
  for (const seed of [5, 6, 7]) for (const day of [2, 3, 9]) { wellRun(morningOf(seed, day), null, 1.0); Sim.startDay(); ats2.push(SS.state.today.parade.at); Sim.closeEarly(); }
  ok(deq(ats, ats2) && ats.every((t) => t >= PA.window[0] * SS.DAY_LENGTH - 0.05 && t <= PA.window[1] * SS.DAY_LENGTH + 0.05), 'the golden bell time is fixed by seed and day, inside its window: ' + ats.join(' '));
  const cut = paradeDay(89, true, (x) => Sim.paradeInfo() && Sim.paradeInfo().state === 'on' && x.today.clock > (paradeOf().start || 0) + 2);
  ok(cut.cap.of('parade:end').length === 1 && cut.res.parade !== null, 'closing in the middle of the parade ends it');

  // --- closing time: everyone already in line is served (a player's report: it closed with people waiting)
  {
    let lines = 0, served2 = 0, joinedLate = 0, dropped = 0;
    for (const seed of [91, 92, 93, 94]) {
      const s = morningOf(seed, 6);
      wellRun(s, null, 0.5);                                   // cheap lemonade and a slow counter: a line at closing time
      Object.assign(s.upgrades, { helper: 0, juicer: 0, pitcher: 0 });
      let atClose = null, coming = null;
      const done = new Set(), gone = new Set();
      const fs = [SS.on('sale', (p) => done.add(p.c.id)), SS.on('customer:balk', (p) => gone.add(p.c.id)), SS.on('customer:quit', (p) => gone.add(p.c && p.c.id)),
        SS.on('customer:join', (p) => { if (coming && !coming.has(p.c && p.c.id)) joinedLate++; })];
      runDay((x) => {
        if (!atClose && x.today.clock >= SS.DAY_LENGTH) {         // who is in line, and who was already walking over, when the clock runs out
          atClose = x.today.queue.slice();
          coming = new Set(x.today.customers.filter((c) => c.state === 'approach' || c.state === 'queue' || c.state === 'order').map((c) => c.id));
        }
        return false;
      });
      ['sale', 'customer:balk', 'customer:quit', 'customer:join'].forEach((n, i) => SS.off(n, fs[i]));
      if (atClose) { lines += atClose.length; atClose.forEach((id) => { if (done.has(id)) served2++; else if (!gone.has(id)) dropped++; }); }
    }
    ok(lines >= 6, 'closing test: there was a line at closing time (' + lines + ')');
    ok(dropped === 0 && served2 >= lines * 0.8, 'everyone in line at closing time is served or leaves on their own: ' + served2 + ' served of ' + lines + ', ' + dropped + ' sent off');
    ok(joinedLate === 0, 'nobody new joins the line after closing time');
    const keepMax = Sim.TUNE.closeMax;
    Sim.TUNE.closeMax = 0.3;                                   // the safety cap: the rest walk off politely, not counted as lost sales
    const s = morningOf(95, 6); wellRun(s, null, 0.5); Object.assign(s.upgrades, { helper: 0, juicer: 0, pitcher: 0 });
    const cap = capture(['toast']);
    runDay();
    cap.stop(); Sim.TUNE.closeMax = keepMax;
    ok(SS.state.phase === 'results' && cap.of('toast').some((t) => /closing for today/.test(t.text)), 'closeMax: the day still ends, with a friendly goodbye');
  }

  // --- rain thins new arrivals by temperature (17°C 50% ... 14°C 80%), only while it rains
  {
    ok([[19, 0.5], [17, 0.5], [16, 0.6], [15.5, 0.65], [15, 0.7], [14, 0.8], [12, 0.8]].every(([t, c]) => Math.abs(D.rain.cut(t) - c) < 1e-9), 'the rain table: 50% at 17°C, 60% at 16, 70% at 15, 80% at 14, linear between');
    const arrivals = (wx, temp) => {
      let n = 0;
      for (const seed of [101, 102, 103, 104, 105, 106]) {
        const s = morningOf(seed, 5); wellRun(s, null, 1.0);
        Sim.startDay();
        const f = SS.on('customer:spawn', () => { n++; });
        for (let i = 0; i < 30 * 40 && SS.state.phase === 'day'; i++) { SS.state.today.weatherNow = { type: wx, temp }; Sim.update(1 / 30); }
        SS.off('customer:spawn', f);
        Sim.closeEarly();
      }
      return n;
    };
    const dry = arrivals('sunny', 16), r17 = arrivals('rainy', 17), r15 = arrivals('rainy', 15), r13 = arrivals('rainy', 13);
    const near = (x, want) => Math.abs(x / dry - want) < 0.09;
    ok(near(r17, 0.5) && near(r15, 0.3) && near(r13, 0.2), 'rain arrivals follow the table: ' + JSON.stringify({ dry, r17: r2(r17 / dry), r15: r2(r15 / dry), r13: r2(r13 / dry) }));
    console.log('\nRain arrivals against a dry day: 17°C ' + r2(r17 / dry) + ', 15°C ' + r2(r15 / dry) + ', 13°C ' + r2(r13 / dry));
  }
}

/* welcome back and the daily streak, with SS.now() in our hands */
{
  const at = (days, hours) => { const d = new Date(NOON0); d.setDate(d.getDate() + days); return d.getTime() + (hours || 0) * 3600000; };
  const reload = () => { SS.state = null; Sim.init(); const c = capture(['phase', 'greet', 'cash', 'daily:claim']); Sim.continueGame(); c.stop(); return c; };
  NOW = at(0);
  disk.clear(); Sim.newGame(515);
  let info = Sim.dailyInfo();
  ok(!info.pending && info.day === 0 && info.reward === 0 && deq(SS.state.daily, { last: SS.dayKey(NOW), streak: 0 }), 'a new player gets no daily reward in the first session: ' + JSON.stringify(info));
  ok(!Sim.claimDaily().ok && SS.state.cash === D.startCash, 'nothing to claim');
  for (let d = 0; d < 3; d++) { wellRun(SS.state, null, 1.0); runDay(); Sim.nextDay(); }
  const avgP = avg(SS.state.history.slice(-3).map((h) => h.profit));
  ok(avgP > 10 && SS.state.seen === NOW, 'three days played, saved at ' + NOW);
  const cash0 = SS.state.cash;
  NOW = at(0, 0.5);
  let c = reload();
  ok(c.of('greet').length === 0 && SS.state.cash === cash0, 'half an hour later: no greeting');
  NOW = at(0, 6);
  c = reload();
  let g = c.of('greet')[0], want = r2(Math.max(D.welcome.min, avgP * D.welcome.share * 6 / D.welcome.fullHours));
  ok(!!g && g.welcome === want && g.hours === 6 && g.daily === null && SS.state.cash === r2(cash0 + want), '6 hours later, the same day: half a welcome gift, no daily: ' + JSON.stringify([g, want]));
  ok(deq(c.all().map((e) => e[0]), ['phase', 'greet', 'cash']) && c.of('cash')[0].reason === 'welcome' && c.of('cash')[0].delta === want, 'greet right after the phase, then the cash: ' + c.all().map((e) => e[0]));
  ok(JSON.parse(disk.get(SS.SAVE_KEY)).seen === NOW && JSON.parse(disk.get(SS.SAVE_KEY)).cash === SS.state.cash, 'the gift is saved at once');
  c = reload();
  ok(c.of('greet').length === 0 && c.of('cash').length === 0, 'a reload right after pays nothing more');
  // the next day: a full welcome gift (capped at fullHours) and day 1 of the streak
  NOW = at(1, 2);
  const cash1 = SS.state.cash;
  c = reload();
  g = c.of('greet')[0]; want = r2(Math.max(D.welcome.min, avgP * D.welcome.share));
  ok(!!g && g.welcome === want && g.hours === 20 && g.daily && g.daily.day === 1 && g.daily.reward === Math.max(D.daily.cash[0], Math.round(avgP * D.daily.profitShare[0])), 'the next day: a full welcome gift and day 1: ' + JSON.stringify(g));
  ok(SS.state.cash === r2(cash1 + want) && Sim.dailyInfo().pending, 'the daily reward waits for the Collect button');
  let r = Sim.claimDaily();
  ok(r.ok && r.day === 1 && r.amount === g.daily.reward && SS.state.cash === r2(cash1 + want + r.amount) && deq(SS.state.daily, { last: SS.dayKey(NOW), streak: 1 }), 'claim day 1: ' + JSON.stringify(r));
  ok(deq(JSON.parse(disk.get(SS.SAVE_KEY)).daily, SS.state.daily), 'claiming saves at once');
  const twice = Sim.claimDaily();
  ok(!twice.ok && isStr(twice.reason) && SS.state.daily.streak === 1, 'one claim a day: ' + twice.reason);
  ok(reload().of('greet').length === 0, 'and the same day it is not offered again');
  // day after day: 2, 3 ... 7, then 1 again
  const days = [];
  for (let k = 2; k <= 9; k++) {
    NOW = at(k, 1);
    g = reload().of('greet')[0];
    days.push(g && g.daily ? g.daily.day : 0);
    r = Sim.claimDaily();
    ok(r.ok && r.day === days[days.length - 1] && r.amount === g.daily.rewards[r.day - 1], 'claim day ' + r.day);
  }
  ok(deq(days, [2, 3, 4, 5, 6, 7, 1, 2]) && deq(g.daily.rewards.map((x, i) => x >= D.daily.cash[i]), [true, true, true, true, true, true, true]), 'consecutive days count up to 7, then start again: ' + days.join(','));
  // a missed day starts over
  NOW = at(11, 1);
  g = reload().of('greet')[0];
  ok(g && g.daily.day === 1, 'a missed day starts the streak again at 1: ' + JSON.stringify(g && g.daily));
  // a clock turned back: nothing pending
  NOW = at(5);
  ok(!Sim.dailyInfo().pending, 'a clock turned back is not a new day');
  NOW = at(11, 1);
  Sim.claimDaily();
  // franchising keeps the streak (and the last save time)
  const st = SS.state, keep = JSON.parse(JSON.stringify(st.daily));
  st.milestonesDone.push('mogul'); st.franchise.ch2 = true;
  ok(Sim.franchise(616).ok && deq(SS.state.daily, keep) && SS.state.seen === NOW, 'a new franchise keeps the daily streak: ' + JSON.stringify(SS.state.daily));
  NOW = at(12, 1);
  g = reload().of('greet')[0];
  ok(g && g.daily.day === 2 && g.welcome === D.welcome.min, 'and the next day it carries on (day 2); a fresh franchise has no profit yet, so the welcome is the minimum: ' + JSON.stringify(g));
  roundTrip('daily streak');
  // under minHours: nothing; a save with no time on it: no welcome
  NOW = at(12, 1 + D.welcome.minHours * 0.9);
  ok(reload().of('cash').filter((p) => p.reason === 'welcome').length === 0, 'back within ' + D.welcome.minHours + ' h: no welcome gift');
  NOW = NOON0;
}

/* ---------------------------------------------------------------- *
 * The tip pot, Snatchers, the little guard dog and the Squeezer, scripted
 * ---------------------------------------------------------------- */
const tickN = (n) => { for (let i = 0; i < n && SS.state.phase === 'day'; i++) Sim.update(1 / 30); };
/** step until fn() is true -> sim seconds it took, or -1 after `max` steps */
function until(fn, max) {
  if (!ok(SS.state.phase === 'day', 'until(): the day is already over')) return -1;
  const td = SS.state.today, t0 = td.clock;
  for (let i = 0; i < (max || 3000) && SS.state.phase === 'day'; i++) { if (fn()) return td.clock - t0; Sim.update(1 / 30); }
  return SS.state.phase === 'day' && fn() ? td.clock - t0 : -1;
}
/** a quiet open stand on the morning of `day` (speed 1, no parade, no Mom, no planned Snatcher): at $20 nobody buys,
 *  so cash and the pot move only when the test moves them */
function quietDay(seed, day, loc, price) {
  const st = morningOf(seed, day);
  st.settings.speed = 1;
  if (loc && loc !== 'street') { st.unlockedLocations.push(loc); st.location = loc; }
  wellRun(st, null, price || 20);
  ok(Sim.startDay().ok, 'a quiet day should start');
  const td = st.today;
  st.weather = { type: 'sunny', temp: 26 }; td.weatherNow = { type: 'sunny', temp: 26 };
  if (td.parade) td.parade.state = 'missed'; td.groceries = null;
  td.snatch.plan = []; td.snatch.done = 0;
  return td;
}
/** a slow stand at a fair price: people are still at the counter when the clock runs out, so the day stays open a while after closing time */
function busyDay(seed, day, loc, price) {
  const st = morningOf(seed, day);
  st.settings.speed = 1;
  if (loc && loc !== 'street') { st.unlockedLocations.push(loc); st.location = loc; }
  wellRun(st, null, price);
  Object.assign(st.upgrades, { helper: 0, pitcher: 1, juicer: 1 });
  ok(Sim.startDay().ok, 'a busy day should start');
  const td = st.today;
  if (td.parade) td.parade.state = 'missed'; td.groceries = null;
  td.snatch.plan = []; td.snatch.done = 0;
  if (td.sam) td.sam.stunts = [];
  return td;
}
/** put `n` dollars in today's pot, keeping the books straight */
function setPot(n) { const td = SS.state.today, c = curSnatch(); td.tipPot = n; td.tipsEarned = r2(n + td.tipsStolen + (c ? c.loot : 0)); }
/** a Snatcher is due now */
function send(kind, side) { const S = SS.state.today.snatch; S.plan = [{ at: 0, kind: kind || 'raccoon', side: side || 1 }]; S.done = 0; }
const phaseIs = (p) => () => { const c = curSnatch(); return !!c && c.phase === p; };
const snGone = () => curSnatch() === null;
const withDog = (train, name) => { SS.state.dog = { name: name || 'Pip', train: train, days: 0, saves: 0 }; return SS.state.dog; };
const SN_EV = ['tips', 'tips:bank', 'cash', 'toast', 'snatcher:warn', 'snatcher:sneak', 'snatcher:grab', 'snatcher:escape', 'snatcher:caught', 'snatcher:chased', 'dog:miss'];
const leadOf = (kind) => SN.warn + SN.enter / SN.kinds[kind].speed;        // seconds from the warning to the grab, at speed 1

/* the pot: a tip jar fills it by itself, nothing reaches cash before closing, and closing banks it whole */
{
  let st = morningOf(8181, 5);
  st.settings.speed = 1;
  wellRun(st, null, 0.9);
  st.upgrades.tipjar = 1;
  const cap = capture(['tip:collect', 'tip:drop', 'tips', 'tips:bank', 'cash']), tips0 = st.stats.tips;
  let moved = 0, cashWas = st.cash;
  const before = SS.on('tip:collect', () => { cashWas = SS.state.cash; }), after = SS.on('tips', (p) => { if (p.reason === 'tip' && SS.state.cash !== cashWas) moved++; });
  runDay((s) => { s.today.snatch.plan = []; return false; });
  SS.off('tip:collect', before); SS.off('tips', after); cap.stop();
  st = SS.state;
  const got = cap.of('tip:collect'), gross = r2(got.reduce((a, p) => a + p.tip.amount, 0)), res = st.lastResult, tipCash = cap.of('cash').filter((p) => p.reason === 'tip');
  ok(got.length >= 5 && got.every((p) => p.auto === true) && cap.of('tip:drop').length === 0 && moved === 0, 'with a tip jar every tip goes straight into the pot, and cash does not move (' + got.length + ' tips)');
  ok(cap.of('tips').filter((p) => p.reason === 'tip').length === got.length && r2(cap.of('tips').filter((p) => p.reason === 'tip').reduce((a, p) => a + p.delta, 0)) === gross, 'one tips event per tip, adding up to the day\'s tips');
  ok(cap.of('tips:bank').length === 1 && cap.of('tips:bank')[0].amount === gross && cap.of('tips:bank')[0].stolen === 0 && tipCash.length === 1 && tipCash[0].delta === gross,
    'closing banks the pot once: ' + JSON.stringify([cap.of('tips:bank'), tipCash, gross]));
  const all = cap.all().map((e) => e[0] + (e[0] === 'cash' ? ':' + e[1].reason : '')), bankAt = all.indexOf('tips:bank');
  ok(bankAt > 0 && all.indexOf('cash:tip') === bankAt + 1 && all.lastIndexOf('cash:sale') < bankAt, 'the tip cash comes right after tips:bank, after the last sale');
  ok(res.tips === gross && res.tipsStolen === 0 && st.stats.tips === r2(tips0 + gross), 'DayResult.tips and stats.tips are what was banked: ' + JSON.stringify([res.tips, gross, st.stats.tips]));
  ok(Math.abs(res.standProfit - (res.revenue + res.tips + res.loyalty + (res.parade ? res.parade.bonus : 0) - res.ingredientCost - res.rent - res.boostCost)) < 0.011, 'banked tips are inside the profit, as before');
  roundTrip('after a banked pot');
  // an old result, saved before the pot existed, loads with nothing stolen
  const raw = JSON.parse(localStorage.getItem(SS.SAVE_KEY));
  delete raw.lastResult.tipsStolen;
  disk.set(SS.SAVE_KEY, JSON.stringify(raw));
  Sim.init(); Sim.continueGame();
  ok(SS.state.lastResult.tipsStolen === 0 && SS.state.lastResult.tips === gross && isResult(SS.state.lastResult) === '', 'an old DayResult loads with tipsStolen 0');
  raw.lastResult.tipsStolen = -5; disk.set(SS.SAVE_KEY, JSON.stringify(raw));
  Sim.init(); Sim.continueGame();
  ok(SS.state.lastResult.tipsStolen === 0, 'a hand-edited negative tipsStolen is repaired');
}
/* the pot is banked before the food truck settles its day (the truck buys its supplies from cash) */
{
  const st = morningOf(8282, 6);
  st.settings.speed = 1;
  wellRun(st, null, 0.9);
  st.upgrades.tipjar = 1; st.cash = 5000;
  st.truck = { at: 'maple', route: null, open: true, price: 2, daysAt: 0, visited: ['home', 'maple'], total: { days: 0, cups: 0, revenue: 0, costs: 0, profit: 0 } };
  const cap = capture(['tips:bank', 'cash']);
  runDay((s) => { s.today.snatch.plan = []; return false; });
  cap.stop();
  const all = cap.all().map((e) => e[0] + (e[0] === 'cash' ? ':' + e[1].reason : ''));
  ok(SS.state.lastResult.truck && SS.state.lastResult.truck.status === 'trading' && all.indexOf('cash:truck') > all.indexOf('cash:tip') && all.indexOf('cash:tip') > 0,
    'the pot reaches cash before the truck\'s day is settled: ' + all.filter((x) => x !== 'cash:sale' && x !== 'cash:loyalty').join(' '));
}

/* Snatchers: none before their day, a fixed plan per (seed, day), the scripted first meeting, the right animals in the right places */
{
  for (let d = 1; d < SN.firstDay; d++) {
    const st = morningOf(9090, d);
    wellRun(st, null, 1);
    Sim.startDay();
    ok(st.today.snatch === null && Sim.snatcherInfo() === null && !Sim.tapSnatcher().ok, 'no Snatchers on day ' + d);
    Sim.closeEarly();
  }
  const planOf = (seed, day, loc, level) => {
    const st = morningOf(seed, day);
    if (loc !== 'street') { st.unlockedLocations.push(loc); st.location = loc; }
    wellRun(st, null, 1);
    st.franchise.level = level;
    Sim.startDay();
    const out = { plan: JSON.parse(JSON.stringify(SS.state.today.snatch.plan)), wx: SS.state.weather.type };
    Sim.closeEarly();
    return out;
  };
  const a = planOf(4040, 9, 'park', 0), b = planOf(4040, 9, 'park', 0), c = planOf(4040, 10, 'park', 0);
  ok(deq(a, b), 'the same morning gives the same Snatcher plan: ' + JSON.stringify([a, b]));
  const first = planOf(4040, SN.first.day, 'street', 0).plan, lead = leadOf(SN.first.kind);
  ok(first.length === 1 && first[0].kind === SN.first.kind && first[0].side === SN.first.side && Math.abs(first[0].at - (SN.first.at * SS.DAY_LENGTH - lead)) < 0.06 && first[0].minPot === SN.first.minPot,
    'a first run meets its first Snatcher on day ' + SN.first.day + ': ' + JSON.stringify(first));
  ok(SN.first.minPot < SN.minPot && (SN.first.at * SS.DAY_LENGTH + SN.enter / (SN.kinds[SN.first.kind].speed * SN.flee)) / SS.DAY_LENGTH < PA.window[0] + 0.03 && a.plan.every((r) => r.minPot === undefined),
    'the first meeting has a smaller pot floor of its own and is over before the earliest golden bell; ordinary visits carry none');
  {
    // it comes for a quarter of the price in the pot (a slow first morning still gets the meeting); any other visit wants the whole price
    const st = morningOf(4041, SN.first.day);
    st.settings.speed = 1; wellRun(st, null, 20);
    Sim.startDay();
    const td = st.today, row = td.snatch.plan[0], floor = SN.first.minPot * 20, starts = capture(['snatcher:warn', 'snatcher:grab', 'snatcher:escape']);
    if (td.parade) td.parade.state = 'missed'; td.groceries = null;
    setPot(r2(floor - 0.05));
    until(() => td.clock >= row.at + 1, 3000);
    ok(curSnatch() === null && td.snatch.done === 0 && td.clock < row.at + 1.1, 'the first Snatcher waits while the pot is under ' + SN.first.minPot + 'x the price');
    setPot(floor);
    ok(until(phaseIs('warn'), 5) >= 0, 'and comes for a pot of ' + SN.first.minPot + 'x the price');
    until(snGone, 2000);
    ok(starts.of('snatcher:escape').length === 1 && td.tipsStolen >= SN.minLoot && td.tipsStolen <= SN.maxLoss * floor + 0.0051 && r2(td.tipPot + td.tipsStolen) === floor, 'nobody tapped: it took a little of the small pot: ' + td.tipsStolen);
    td.tipsStolen = 0; setPot(floor); send('raccoon', 1);
    tickN(60);
    ok(curSnatch() === null && td.snatch.done === 0 && starts.of('snatcher:warn').length === 1, 'an ordinary visit leaves the same small pot alone');
    starts.stop(); Sim.closeEarly();
  }
  // many mornings: how often they come, who comes where, and when
  const tallyOf = (loc) => {
    const t = { n: [0, 0, 0], kinds: {}, dry: 0, wetDays: 0, wetVisits: 0, storms: 0, stormVisits: 0, bad: 0, sides: 0, rows: 0, differ: 0 };
    let prev = '';
    for (let seed = 1; seed <= 30; seed++) for (let day = 5; day <= 24; day++) {
      const o = planOf(seed * 7919, day, loc, 1), p = o.plan, key = JSON.stringify(p);
      if (key !== prev) t.differ++;
      prev = key;
      if (o.wx === 'storm') { t.storms++; t.stormVisits += p.length; continue; }
      if (o.wx === 'rainy') { t.wetDays++; t.wetVisits += p.length; continue; }
      t.dry++; t.n[p.length]++;
      p.forEach((r, i) => {
        t.kinds[r.kind] = (t.kinds[r.kind] || 0) + 1; t.rows++; if (r.side < 0) t.sides++;
        const grab = (r.at + leadOf(r.kind)) / SS.DAY_LENGTH;
        if (grab < SN.window[0] - 0.002 || grab > SN.window[1] + 0.002 || (i && grab - (p[0].at + leadOf(p[0].kind)) / SS.DAY_LENGTH < SN.gap - 0.004)) t.bad++;
      });
    }
    return t;
  };
  const street = tallyOf('street'), park = tallyOf('park');
  console.log('\nSnatcher mornings (600 each): Maple Street 0/1/2 visits on dry days ' + street.n.join('/') + ', Meadow Park ' + park.n.join('/') + ' ' + JSON.stringify(park.kinds) +
    '; rainy ' + park.wetVisits + ' visits on ' + park.wetDays + ' days, storm ' + park.stormVisits + ' on ' + park.storms);
  ok(street.n[2] === 0 && !street.kinds.fox && street.kinds.raccoon > street.kinds.gull, 'Maple Street: one visit a day at most, never the fox: ' + JSON.stringify(street));
  const share = (t, i) => t.n[i] / t.dry;
  ok(Math.abs(share(park, 0) - SN.visits[0]) < 0.06 && Math.abs(share(park, 1) - SN.visits[1]) < 0.07 && Math.abs(share(park, 2) - SN.visits[2]) < 0.07, 'from the park on: about ' + SN.visits.join(' / ') + ' of dry days have 0 / 1 / 2 visits: ' + park.n.join('/'));
  ok(Math.abs(share(street, 0) - SN.visits[0]) < 0.06 && street.n[1] === street.dry - street.n[0], 'Maple Street: two become one');
  ok(park.kinds.raccoon > park.kinds.gull && park.kinds.gull > park.kinds.fox && park.kinds.fox > 0, 'raccoons are common, gulls less, foxes rare: ' + JSON.stringify(park.kinds));
  ok(park.storms > 0 ? park.stormVisits === 0 : true, 'nobody comes out in a storm');
  ok(park.wetDays >= 20 && park.wetVisits / park.wetDays < 0.75 * (park.n[1] + 2 * park.n[2]) / park.dry, 'rain keeps about half of them in: ' + park.wetVisits + ' on ' + park.wetDays + ' rainy days');
  ok(park.bad === 0 && street.bad === 0, 'every grab is planned inside the window, two at least ' + SN.gap + ' of a day apart');
  ok(park.sides > park.rows * 0.35 && park.sides < park.rows * 0.65 && park.differ > 400, 'they come from both sides, and the days differ');
}

/* a Snatcher's visit, left alone with no dog: warning, sneak, grab, getaway; only the pot is touched */
SN_KINDS.forEach((kind) => {
  const td = quietDay(7001, 6, 'park'), st = SS.state, K = SN.kinds[kind];
  setPot(40); send(kind, -1);
  const cash0 = st.cash, cap = capture(SN_EV);
  const tWarn = until(phaseIs('warn')), x0 = curSnatch() && curSnatch().x;
  ok(tWarn >= 0 && x0 === SS.W.STAND_X - SN.enter && Sim.snatcherInfo().tappable && curSnatch().flies === !!K.flies, kind + ': it shows up at the edge of the street: ' + x0);
  const tSneak = until(phaseIs('sneak')), tGrab = until(phaseIs('flee'));
  ok(Math.abs(tSneak - SN.warn) < 0.07 && Math.abs(tGrab - SN.enter / K.speed) < 0.07, kind + ': ' + SN.warn + ' s of warning, then ' + (SN.enter / K.speed).toFixed(1) + ' s to the pot: ' + [tSneak, tGrab].map((x) => x.toFixed(2)));
  const c = curSnatch(), loot = c.loot;
  ok(Math.abs(c.x - SS.W.STAND_X) < 1e-6 && loot >= r2(Math.floor(40 * K.share[0] * 20) / 20) && loot <= r2(Math.ceil(40 * K.share[1] * 20) / 20) && td.tipPot === r2(40 - loot) && td.tipsStolen === 0,
    kind + ': it takes its share of the pot: ' + loot + ' of 40');
  checkState(kind + ' mid-getaway');
  const tOut = until(snGone);
  cap.stop();
  ok(Math.abs(tOut - SN.enter / (K.speed * SN.flee)) < 0.07 && td.tipsStolen === loot && td.tipPot === r2(40 - loot), kind + ': it gets away in ' + tOut.toFixed(2) + ' s and the loot is gone');
  ok(st.cash === cash0 && cap.of('cash').length === 0, kind + ': cash is never touched by a Snatcher');
  ok(deq(cap.all().filter((e) => e[0] !== 'toast').map((e) => e[0]), ['snatcher:warn', 'snatcher:sneak', 'tips', 'snatcher:grab', 'snatcher:escape']) && cap.of('dog:miss').length === 0 &&
    deq(cap.of('tips')[0], { pot: r2(40 - loot), delta: -loot, reason: 'snatch' }) && cap.of('snatcher:escape')[0].loot === loot, kind + ': events in order: ' + cap.all().map((e) => e[0]).join(' '));
  const said = cap.of('toast');
  ok(said.length === 1 && said[0].kind === 'bad' && said[0].icon === 'coin' && said[0].text === 'A ' + kind + ' ran off with ' + SS.fmtMoney(loot) + ' from the tip pot.', kind + ': the escape toast: ' + JSON.stringify(said));
  // closing: what is left is banked, the loss is on the result and in no sum
  const bankCap = capture(['tips:bank', 'cash']);
  Sim.closeEarly();
  bankCap.stop();
  const res = SS.state.lastResult, goals = r2(bankCap.of('cash').filter((p) => p.reason === 'milestone').reduce((a, p) => a + p.delta, 0));      // a pot this size is a goal's worth of profit
  ok(res.tips === r2(40 - loot) && res.tipsStolen === loot && deq(bankCap.of('tips:bank'), [{ amount: r2(40 - loot), stolen: loot }]) && SS.state.cash === r2(cash0 + 40 - loot + goals) && isResult(res) === '',
    kind + ': the result shows ' + res.tips + ' banked and ' + res.tipsStolen + ' stolen');
  roundTrip(kind + ' stolen tips');
});

/* one tap stops it: before the grab nothing is taken, in the getaway the loot comes back to the cent */
{
  const td = quietDay(7002, 7, 'park'), st = SS.state;
  const cash0 = st.cash;
  ['warn', 'sneak'].forEach((ph) => {
    setPot(22.35); send('fox', 1);
    until(phaseIs(ph)); if (ph === 'sneak') tickN(20);
    const id = curSnatch().id, cap = capture(SN_EV);
    ok(!Sim.tapSnatcher(id + 1).ok && curSnatch().phase === ph, 'a tap with the wrong id does nothing');
    const r = Sim.tapSnatcher(id);
    cap.stop();
    ok(deq(r, { ok: true, phase: ph, returned: 0 }) && td.tipPot === 22.35 && td.tipsStolen === 0 && curSnatch().phase === 'run' && !Sim.snatcherInfo().tappable, 'tapped in ' + ph + ': chased, the pot untouched: ' + JSON.stringify(r));
    ok(deq(cap.all().map((e) => e[0]), ['snatcher:chased']) && deq(cap.of('snatcher:chased')[0], { id: id, kind: 'fox', by: 'tap', phase: ph }), 'tapped in ' + ph + ': one event, no toast: ' + JSON.stringify(cap.all()));
    ok(deq(Sim.tapSnatcher(id), { ok: false, phase: 'run', returned: 0 }) && deq(Sim.tapSnatcher(), { ok: false, phase: 'run', returned: 0 }), 'one running away cannot be tapped again');
    const x1 = curSnatch().x, c0 = td.clock;
    tickN(30);
    ok(curSnatch().x > x1 && until(snGone) >= 0 && Math.abs(td.clock - c0 - SN.runOff) < 0.07, 'it runs back the way it came and is gone ' + SN.runOff + ' s later: ' + (td.clock - c0).toFixed(2));
  });
  setPot(22.35); send('raccoon', 1);
  until(phaseIs('flee')); tickN(15);
  const c = curSnatch(), loot = c.loot, cap = capture(SN_EV);
  ok(loot > 0 && td.tipPot === r2(22.35 - loot), 'the raccoon has ' + loot);
  const r = Sim.tapSnatcher();                              // no id: whoever is there
  cap.stop();
  ok(deq(r, { ok: true, phase: 'flee', returned: loot }) && td.tipPot === 22.35 && td.tipsStolen === 0 && curSnatch().loot === 0, 'tapped in the getaway: the pot is whole again: ' + JSON.stringify([r, td.tipPot]));
  ok(deq(cap.all().map((e) => e[0]), ['tips', 'snatcher:caught']) && deq(cap.of('tips')[0], { pot: 22.35, delta: loot, reason: 'return' }) && deq(cap.of('snatcher:caught')[0], { id: c.id, kind: 'raccoon', by: 'tap', returned: loot }),
    'caught: ' + JSON.stringify(cap.all()));
  until(snGone);
  ok(deq(Sim.tapSnatcher(), { ok: false, phase: null, returned: 0 }), 'nobody to tap');
  const goals = capture(['cash']);
  Sim.closeEarly();
  goals.stop();
  ok(SS.state.lastResult.tips === 22.35 && SS.state.lastResult.tipsStolen === 0 && SS.state.cash === r2(cash0 + 22.35 + goals.of('cash').filter((p) => p.reason === 'milestone').reduce((a, p) => a + p.delta, 0)), 'three visits, three taps, nothing lost');
}

/* it waits for a free street and a pot worth the trip, and gives up late in the day */
{
  let td = quietDay(7003, 8, 'park', 1.5), st = SS.state;
  const starts = capture(['snatcher:warn']);
  const blocked = (why) => { const n = starts.of('snatcher:warn').length; tickN(60); ok(curSnatch() === null && td.snatch.done === 0 && starts.of('snatcher:warn').length === n, 'no Snatcher while ' + why); };
  st.price = 20; setPot(19.95); send('gull', 1);
  blocked('the pot is under ' + SN.minPot + 'x the price');
  setPot(50);
  td.tipsStolen = 39.95; td.tipPot = 60.05; td.tipsEarned = 100;      // 40% of 100 may go and 39.95 has: the 5 cents left are not worth a visit
  blocked('the day\'s loss limit is used up');
  td.tipsStolen = 0; setPot(50);
  td.parade = { at: 0, until: td.clock + 3, state: 'later', start: 0, sizes: [3], ids: [], served: 0, bonus: 0, item: null };
  tickN(2);
  ok(td.parade.state === 'ready', 'the golden bell is ready');
  blocked('the golden bell is ready');
  until(() => td.parade.state === 'missed');
  td.parade.state = 'missed';
  td.groceries = { at: td.clock + 4, eta: 3, done: false, items: { lemons: 5, sugar: 5, ice: 0, cups: 0 } };
  ok(until(phaseIs('warn'), 5) >= 0 && Sim.tapSnatcher().ok && until(snGone) >= 0, 'the bell went unrung and Mom is still far off: the waiting Snatcher comes');
  send('gull', 1);
  blocked('Mom is driving up');
  ok(Sim.setHold(true) === true, 'setHold says what it set');
  until(() => td.groceries.done);
  blocked('a menu covers the street');
  ok(Sim.setHold(false) === false && until(phaseIs('warn'), 5) >= 0 && starts.of('snatcher:warn').length === 2, 'once the street is free and the pot is worth it, it comes');
  // a held visit freezes where it is
  until(phaseIs('sneak')); tickN(10);
  const frozen = JSON.stringify(curSnatch());
  Sim.setHold(true); tickN(90);
  ok(JSON.stringify(curSnatch()) === frozen, 'held: the Snatcher does not move');
  Sim.setHold(false); tickN(3);
  ok(JSON.stringify(curSnatch()) !== frozen, 'released: it carries on');
  // a parade that turns ready sends a sneaking one away, with nothing; one already fleeing keeps its loot
  const cap = capture(SN_EV);
  td.parade = { at: 0, until: td.clock + 30, state: 'later', start: 0, sizes: [3], ids: [], served: 0, bonus: 0, item: null };
  tickN(2);
  ok(deq(cap.of('snatcher:chased').map((p) => [p.by, p.phase]), [['parade', 'sneak']]) && td.tipPot === 50 && curSnatch().phase === 'run', 'the parade chases a sneaking Snatcher off: ' + JSON.stringify(cap.all()));
  td.parade.state = 'missed'; until(snGone);
  send('fox', -1); until(phaseIs('flee'));
  const loot = curSnatch().loot;
  td.parade = { at: 0, until: td.clock + 30, state: 'later', start: 0, sizes: [3], ids: [], served: 0, bonus: 0, item: null };
  tickN(2);
  ok(td.parade.state === 'ready' && curSnatch().phase === 'flee' && curSnatch().loot === loot, 'one already running with the loot keeps running through the parade');
  ok(Sim.tapSnatcher().returned === loot && td.tipPot === 50, 'and can still be tapped');
  cap.stop(); starts.stop();
  // the next day starts unheld
  Sim.setHold(true); Sim.closeEarly(); Sim.nextDay();
  td = quietDay(7003, 9, 'park'); st = SS.state;
  setPot(50); send('gull', 1);
  ok(until(phaseIs('warn'), 5) >= 0, 'a hold never leaks into the next day');
  Sim.tapSnatcher(); until(snGone);
  // an empty pot: it waits all day and is dropped after giveUp; nothing starts after closing time
  setPot(0); send('gull', 1);
  const cap2 = capture(['snatcher:warn']);
  until(() => td.t > SN.giveUp - 0.01, 4000);
  ok(td.snatch.done === 0 && curSnatch() === null, 'an empty pot is left alone: the visit waits');
  until(() => td.t > SN.giveUp, 100); tickN(1);
  ok(td.snatch.done === 1 && curSnatch() === null && cap2.of('snatcher:warn').length === 0, 'and is dropped once the day is past ' + SN.giveUp);
  setPot(50); send('gull', 1);
  tickN(5);
  ok(curSnatch() === null && td.snatch.done === 1, 'too late in the day for a new visit, however full the pot');
  until(() => td.clock >= SS.DAY_LENGTH, 3000);
  td.snatch.plan = [{ at: 0, kind: 'gull', side: 1 }]; td.snatch.done = 0;
  for (let i = 0; i < 60 && SS.state.phase === 'day'; i++) Sim.update(1 / 30);
  cap2.stop();
  ok(cap2.of('snatcher:warn').length === 0, 'nothing starts after closing time');
  if (SS.state.phase === 'day') Sim.closeEarly();
  ok(SS.state.lastResult.tips === 50 && SS.state.lastResult.tipsStolen === 0, 'the full pot was banked');
  // none ever starts that could not get away before closing: a slow raccoon is dropped a little before giveUp, at every game speed
  const need = (kind) => leadOf(kind) + SN.enter / (SN.kinds[kind].speed * SN.flee);        // seconds for a whole untapped visit
  [1, 3].forEach((speed) => {
    td = quietDay(7003, 10, 'park');
    if (td.sam) td.sam.stunts = [];
    SS.state.settings.speed = speed;
    const lastStart = SS.DAY_LENGTH - need('raccoon'), warned = capture(['snatcher:warn']);
    setPot(0); td.snatch.plan = [{ at: lastStart - 5, kind: 'raccoon', side: 1 }]; td.snatch.done = 0;
    until(() => td.clock > lastStart - 0.15, 4000);
    ok(td.snatch.done === 0 && curSnatch() === null && td.t < SN.giveUp, speed + 'x: with time to get away it still waits for the pot');
    until(() => td.clock > lastStart, 30); tickN(1);
    setPot(50); tickN(5);
    ok(td.snatch.done === 1 && curSnatch() === null && warned.of('snatcher:warn').length === 0 && td.t < SN.giveUp, speed + 'x: a raccoon that could no longer get away before closing never comes (dropped at ' + td.t.toFixed(3) + ' of the day)');
    warned.stop();
    SS.state.settings.speed = 1; Sim.closeEarly();
  });
}

/* closing never waits for a Snatcher: loot in flight comes back, one still coming just leaves */
{
  let td = quietDay(7004, 6, 'park'), cap = capture(SN_EV);
  setPot(30); send('raccoon', 1);
  until(phaseIs('flee')); tickN(5);
  const loot = curSnatch().loot, id = curSnatch().id;
  Sim.closeEarly();
  cap.stop();
  ok(deq(cap.of('snatcher:caught'), [{ id: id, kind: 'raccoon', by: 'close', returned: loot }]) && SS.state.lastResult.tips === 30 && SS.state.lastResult.tipsStolen === 0 &&
    deq(cap.of('tips:bank'), [{ amount: 30, stolen: 0 }]), 'closing mid-getaway returns the loot before the pot is banked: ' + JSON.stringify(cap.of('snatcher:caught')));
  td = quietDay(7004, 7, 'park'); cap = capture(SN_EV);
  setPot(30); send('gull', -1);
  until(phaseIs('sneak')); tickN(5);
  Sim.closeEarly();
  cap.stop();
  ok(deq(cap.of('snatcher:chased').map((p) => [p.by, p.phase]), [['close', 'sneak']]) && cap.of('snatcher:grab').length === 0 && SS.state.lastResult.tips === 30, 'closing mid-sneak: it leaves with nothing');
  // closing time itself (not the button), with people still in line holding the day open: the Snatcher is settled the moment the clock
  // runs out, not when the last customer has gone. It sets off in time; a menu over the street then holds it up, so closing time finds it mid-visit.
  ['flee', 'sneak'].forEach((at) => {
    td = busyDay(7004, 8, 'park', 1.2); cap = capture(SN_EV);
    until(() => td.clock >= SS.DAY_LENGTH - 12, 4000);
    setPot(30); send('raccoon', 1);
    until(phaseIs(at), 600);
    const sn = curSnatch(), id = sn.id, loot = sn.loot;
    Sim.setHold(true);
    until(() => td.clock >= SS.DAY_LENGTH - 0.2, 600);
    ok(curSnatch() === sn && sn.phase === at, 'a menu over the street holds the Snatcher mid-' + at + ' until closing time');
    Sim.setHold(false);
    until(() => td.clock >= SS.DAY_LENGTH, 60);
    ok(SS.state.phase === 'day' && td.queue.length + (td.serving ? 1 : 0) > 0, 'closing time with a line: the day stays open for the ' + td.queue.length + ' people waiting');
    ok(at === 'flee' ? loot > 0 && deq(cap.of('snatcher:caught'), [{ id, kind: 'raccoon', by: 'close', returned: loot }]) && td.tipPot === 30
      : deq(cap.of('snatcher:chased'), [{ id, kind: 'raccoon', by: 'close', phase: 'sneak' }]) && cap.of('snatcher:grab').length === 0 && td.tipPot === 30,
      'closing time with a line, Snatcher mid-' + at + ': settled in the player\'s favour at once: ' + JSON.stringify(cap.all().filter((e) => /^snatcher/.test(e[0]))));
    ok(curSnatch() && curSnatch().phase === 'run' && !Sim.tapSnatcher().ok, 'it runs off empty-handed');
    let waited = 0;
    for (let i = 0; i < 3000 && SS.state.phase === 'day'; i++) { Sim.update(0.1); waited += 0.1; }
    cap.stop();
    ok(waited > 3 && SS.state.phase === 'results' && cap.of('snatcher:escape').length === 0 && cap.of('snatcher:grab').length === (at === 'flee' ? 1 : 0) && SS.state.lastResult.tipsStolen === 0 && SS.state.lastResult.tips >= 30,
      'the line was served for ' + waited.toFixed(1) + ' s after closing time and nothing was lost: ' + JSON.stringify([SS.state.lastResult.tips, SS.state.lastResult.tipsStolen]));
  });
}

/* the same visit at every game speed: while a Snatcher is about the day runs at 1x, so the time to react, the moment of the grab
 * and what it takes are the same at 1x, 2x and 3x */
{
  const lead = leadOf('raccoon'), away = SN.enter / (SN.kinds.raccoon.speed * SN.flee);
  const visit = (speed, grab) => {
    const td = quietDay(7005, 7, 'park'), at = { warn: -1, grab: -1, escape: -1 }, step = {};
    if (td.sam) td.sam.stunts = [];
    SS.state.settings.speed = speed;
    setPot(30);
    td.snatch.plan = [{ at: Math.round((grab * SS.DAY_LENGTH - lead) * 10) / 10, kind: 'raccoon', side: 1 }]; td.snatch.done = 0;
    let n = 0;
    const fns = Object.keys(at).map((k) => SS.on('snatcher:' + k, () => { at[k] = td.clock; step[k] = n; }));
    for (; n < 60000 && SS.state.phase === 'day'; n++) Sim.update(1 / 60);          // the game loop: `speed` steps of 1/60 s a frame
    Object.keys(at).forEach((k, i) => SS.off('snatcher:' + k, fns[i]));
    SS.state.settings.speed = 1;
    const real = (a, b) => (step[b] - step[a]) / 60 / speed;                         // real seconds between two events
    return Object.assign(at, { react: real('warn', 'grab'), away: real('grab', 'escape'), stolen: SS.state.lastResult.tipsStolen, plan: td.snatch.plan[0].at });
  };
  [SN.window[0], 0.5, SN.window[1]].forEach((grab) => {
    const runs = [1, 2, 3].map((speed) => visit(speed, grab));
    ok(runs.every((r) => r.stolen > 0 && r.stolen === runs[0].stolen && Math.abs(r.warn - r.plan) < 0.05 && Math.abs(r.grab - (r.plan + lead)) < 0.05 && Math.abs(r.escape - (r.plan + lead + away)) < 0.08 && r.escape < SS.DAY_LENGTH),
      'a grab planned at ' + grab + ' of the day lands there and gets away with the same loot at 1x, 2x and 3x: ' + JSON.stringify(runs));
    ok(runs.every((r) => Math.abs(r.react - lead) < 0.05 && Math.abs(r.away - away) < 0.05), 'and the player has the same real seconds to tap at every speed (' + lead.toFixed(2) + ' s to the pot, ' + away.toFixed(2) + ' s of getaway): ' + JSON.stringify(runs.map((r) => [r.react, r.away])));
  });
  // the day itself slows to 1x for as long as it is about, and picks its speed up again the moment it has gone
  const td = quietDay(7005, 6, 'park');
  SS.state.settings.speed = 3;
  setPot(30); send('raccoon', 1);
  let c0 = td.clock; Sim.update(0.09);
  ok(Math.abs(td.clock - c0 - 0.09) < 1e-9 && until(phaseIs('warn'), 60) >= 0, 'at 3x the day runs at 3x until a Snatcher shows up');
  c0 = td.clock; Sim.update(0.09);
  ok(Math.abs(td.clock - c0 - 0.03) < 1e-9, 'at 3x the day runs at 1x while a Snatcher is about: ' + (td.clock - c0));
  Sim.tapSnatcher(); until(snGone);
  c0 = td.clock; Sim.update(0.09);
  ok(Math.abs(td.clock - c0 - 0.09) < 1e-9, 'and at 3x again once it has gone: ' + (td.clock - c0));
  SS.state.settings.speed = 1; Sim.closeEarly();
}

/* a Snatcher never moves a customer: the same day with no visit, with an escape and with a dog is the same day */
{
  const play = (mode, seed, day, train) => {
    const st = morningOf(seed || 7006, day || 9);
    st.settings.speed = 1;
    st.unlockedLocations.push('park'); st.location = 'park';
    wellRun(st, null, 1.6);
    st.upgrades.tipjar = 1;
    if (mode === 'dog') withDog(train === undefined ? 3 : train);
    ok(Sim.startDay().ok, 'same-day start');
    const td = st.today;
    td.snatch.plan = mode === 'visit' ? [{ at: 20, kind: 'fox', side: 1 }, { at: 45, kind: 'raccoon', side: -1 }] : [];
    const sales = capture(['sale', 'review', 'customer:balk', 'tip:collect']);
    for (let i = 0; i < 20000 && SS.state.phase === 'day'; i++) { Sim.update(1 / 30); if (i % 50 === 0 && SS.state.phase === 'day') checkState('same day ' + mode); }
    sales.stop();
    const r = JSON.parse(JSON.stringify(SS.state.lastResult));
    return { r, log: sales.all().map((e) => e[0] + ':' + (e[1].c ? e[1].c.id : e[1].tip.id + '=' + e[1].tip.amount)), cash: SS.state.cash, dog: SS.state.dog };
  };
  const plain = play('plain'), visit = play('visit'), dog = play('dog');
  ok(visit.r.tipsStolen > 0 && r2(visit.r.tips + visit.r.tipsStolen) === plain.r.tips, 'two escapes: the same tips came in, some of them left: ' + JSON.stringify([plain.r.tips, visit.r.tips, visit.r.tipsStolen]));
  ok(r2(plain.cash - visit.cash) === visit.r.tipsStolen && r2(plain.r.profit - visit.r.profit) === visit.r.tipsStolen, 'the loss is exactly the stolen tips, in cash and in profit');
  const same = (a, b) => { const x = Object.assign({}, a), y = Object.assign({}, b); ['tips', 'tipsStolen', 'profit', 'standProfit', 'cashAfter', 'bestDay'].forEach((k) => { delete x[k]; delete y[k]; }); return deq(x, y); };
  ok(same(plain.r, visit.r) && deq(plain.log, visit.log), 'customers, sales, reviews and tips given are identical with and without Snatchers');
  ok(deq(plain.r, dog.r) && deq(plain.log, dog.log) && plain.cash === dog.cash, 'a dog changes nothing about a day without a Snatcher: it never scares or pleases a customer');
  ok(dog.dog.days === 1 && dog.dog.saves === 0 && dog.dog.train === 3, 'the dog was at your side for a day: ' + JSON.stringify(dog.dog));
  // and not on one lucky day only: twenty more towns and days with a tip jar, dogs of every training level. A dog that moved the
  // tips by a few percent would show in one of them.
  let tipsSeen = 0, differ = [];
  for (let n = 0; n < 20; n++) {
    const seed = 7600 + n * 37, day = 6 + n, a = play('plain', seed, day), b = play('dog', seed, day, n % 6);
    tipsSeen += a.log.filter((e) => e.startsWith('tip:collect')).length;
    if (!(deq(a.r, b.r) && deq(a.log, b.log) && a.cash === b.cash)) differ.push(seed + '/' + day + ': tips ' + a.r.tips + ' v ' + b.r.tips + ', cups ' + a.r.cups + ' v ' + b.r.cups);
  }
  ok(tipsSeen >= 200 && differ.length === 0, 'on 20 days with ' + tipsSeen + ' tips a dog of any training changes no customer, sale, review or tip: ' + differ.join('; '));
}

/* the day's loss limit, on real days: nobody taps, the pot fills from a tip jar, Snatchers keep coming */
{
  let worst = 0, visits = 0, days = 0;
  for (let n = 0; n < 12; n++) {
    const st = morningOf(7100 + n, 6 + n);
    st.settings.speed = 1;
    st.unlockedLocations.push('beach'); st.location = 'beach';
    wellRun(st, null, 2);
    st.upgrades.tipjar = 2;
    ok(Sim.startDay().ok, 'loss-limit day');
    const td = st.today, onWarn = SS.on('snatcher:warn', () => visits++);
    if (td.parade) td.parade.state = 'missed'; td.groceries = null;
    for (let i = 0; i < 20000 && SS.state.phase === 'day'; i++) {
      if (!curSnatch() && td.snatch.done >= td.snatch.plan.length && td.t < 0.8) { td.snatch.plan = [{ at: 0, kind: SN_KINDS[(i + n) % 3], side: n % 2 ? 1 : -1 }]; td.snatch.done = 0; }   // a new one the moment the last has gone
      Sim.update(1 / 30);
      if (i % 30 === 0 && SS.state.phase === 'day') checkState('loss limit ' + n);
    }
    SS.off('snatcher:warn', onWarn);
    const r = SS.state.lastResult, gross = r2(r.tips + r.tipsStolen);
    if (gross > 0) { worst = Math.max(worst, r.tipsStolen / gross); days++; }
    ok(r.tipsStolen <= SN.maxLoss * gross + 0.0051 && r.tips >= (1 - SN.maxLoss) * gross - 0.0051, 'day ' + n + ': lost ' + r.tipsStolen + ' of ' + gross);
  }
  console.log('Snatchers back to back, nobody tapping: ' + visits + ' visits on ' + days + ' days, worst day lost ' + (100 * worst).toFixed(1) + '% of its tips (limit ' + 100 * SN.maxLoss + '%)');
  ok(visits >= 25 && days >= 8 && worst > SN.maxLoss - 0.1 && worst <= SN.maxLoss + 1e-9, 'the limit is reached and never passed: ' + worst.toFixed(3));
}

/* the little guard dog: bought once, with a confirm, in the Shop; named by the player */
{
  let st = morningOf(7200, DOG.firstDay - 1);
  st.cash = 500;
  let info = Sim.dogInfo();
  ok(!info.owned && !info.canBuy && info.reason === 'The little guard dog arrives on day ' + DOG.firstDay + '.' && info.cost === DOG.cost && info.chance === 1, 'not before day ' + DOG.firstDay + ': ' + JSON.stringify(info));
  ok(!Sim.buyDog('Rex', CONF).ok && st.dog === null && st.cash === 500, 'buyDog is refused before its day');
  st = morningOf(7200, DOG.firstDay);
  st.cash = DOG.cost - 0.01;
  let r = Sim.buyDog('Rex', CONF);
  ok(!r.ok && r.reason === 'You need $0.01 more for the little guard dog.' && st.dog === null, 'not without the cash: ' + r.reason);
  st.cash = 500;
  ok(Sim.dogInfo().canBuy, 'day ' + DOG.firstDay + ', cash in hand: the dog can be adopted');
  const before = JSON.stringify(st);
  let cap = capture(['dog:adopt', 'cash', 'save', 'toast']);
  [undefined, {}, { confirmed: 'yes' }, { confirmed: 1 }, true, null].forEach((o) => { r = Sim.buyDog('Rex', o); ok(!r.ok && r.reason === 'Please confirm first.', 'buyDog without the confirm: ' + JSON.stringify(r)); });
  ok(JSON.stringify(st) === before && cap.all().length === 0, 'without {confirmed: true} nothing changes and nothing is announced');
  r = Sim.buyDog('  rex   the 2nd!!  ', CONF);
  cap.stop();
  ok(deq(r, { ok: true, reason: '', name: 'rex the 2nd' }) && deq(st.dog, { name: 'rex the 2nd', train: 0, days: 0, saves: 0 }) && st.cash === 500 - DOG.cost, 'adopted, named as typed (cleaned), paid once, and the caller is told the name that was kept: ' + JSON.stringify([r, st.dog, st.cash]));
  ok(deq(cap.of('dog:adopt'), [{ name: 'rex the 2nd' }]) && deq(cap.of('cash'), [{ amount: 500 - DOG.cost, delta: -DOG.cost, reason: 'dog' }]) && cap.of('save').length === 1 && cap.of('toast').length === 0, 'dog:adopt, one cash event, saved: ' + JSON.stringify(cap.all()));
  r = Sim.buyDog('Second', CONF);
  ok(!r.ok && r.reason === 'You already have rex the 2nd.' && st.cash === 500 - DOG.cost && st.dog.name === 'rex the 2nd', 'the same action twice buys one dog: ' + r.reason);
  info = Sim.dogInfo();
  ok(info.owned && info.name === 'rex the 2nd' && info.train === 0 && info.max === 5 && info.trick === null && info.chance === 0.9 && !info.canBuy, 'dogInfo after adopting: ' + JSON.stringify(info));
  roundTrip('with a puppy'); st = SS.state;
  // names: free to change, cleaned, case kept, never empty
  const names = [['Mr. Wiggles-O\'Hara the Third', 'Mr Wiggles-O'], ['<b>Bo</b>', 'bBob'], ['   ', DOG.names[Math.abs(st.seed) % DOG.names.length]], [42, DOG.names[Math.abs(st.seed) % DOG.names.length]], ['ÉMILE 🐶 x', 'ÉMILE x'], ['José', 'José'], ['Ёжик', 'Ёжик'], ['ポチ', 'ポチ'], ['Žofie-Šárka Nováková', 'Žofie-Šárka'], ['🐶', DOG.names[Math.abs(st.seed) % DOG.names.length]],
    ['a&b "c" <d>', 'ab c d'], ['𠮷'.repeat(20), '𠮷'.repeat(DOG.nameMax)], ['Pip', 'Pip']];
  names.forEach(([typed, want]) => {
    const c0 = st.cash, nc = capture(['dog:name', 'cash']);
    r = Sim.nameDog(typed);
    nc.stop();
    ok(r.ok && r.name === want && st.dog.name === want && st.cash === c0 && deq(nc.of('dog:name'), [{ name: want }]) && nc.of('cash').length === 0, 'nameDog(' + JSON.stringify(typed) + ') -> ' + JSON.stringify(r.name) + ', wanted ' + JSON.stringify(want));
  });
  ok(JSON.parse(localStorage.getItem(SS.SAVE_KEY)).dog.name === 'Pip', 'a new name is saved');
  // an empty name at the shop gets a default too; the day phase and the title sell nothing
  st = morningOf(7201, 6); st.cash = 500;
  r = Sim.buyDog('🐶', CONF);
  ok(r.ok && DOG.names.includes(st.dog.name) && r.name === st.dog.name, 'no usable name typed: one of the default names, and buyDog says which: ' + JSON.stringify(r));
  st = morningOf(7202, 6); st.cash = 500;
  wellRun(st, null, 1); Sim.startDay();
  r = Sim.buyDog('Rex', CONF);
  ok(!r.ok && /not while the stand is open/.test(r.reason) && SS.state.dog === null && !Sim.dogInfo().canBuy && !Sim.nameDog('Rex').ok, 'no adopting while the stand is open: ' + r.reason);
  Sim.closeEarly();
  ok(Sim.buyDog('Rex', CONF).ok && SS.state.dog.name === 'Rex', 'after closing the Shop is open again');
  Sim.init();
  ok(!Sim.buyDog('Rex', CONF).ok && !Sim.nameDog('Rex').ok && !Sim.trainDog(CONF).ok && Sim.dogInfo().owned === false && Sim.dealerInfo().training === null && Sim.snatcherInfo() === null && !Sim.tapSnatcher().ok, 'on the title screen there is no dog to buy, name or train');
  // buying in the morning never leaves the player stuck: the cart is trimmed like after any purchase
  st = morningOf(7203, 6); st.cash = DOG.cost + 12;
  ITEMS.forEach((it) => Sim.setCart(it, 3));
  ok(Sim.cartCost() > 12 && Sim.buyDog('Rex', CONF).ok && st.cash === 12 && Sim.cartCost() <= st.cash + 1e-9 && Sim.canStartDay().ok, 'a morning adoption trims the cart to what is left, and the stand still opens');
  checkState('after a morning adoption');
  // and it never takes the money for supplies and rent (the guard Dex's lessons have): an impulse buy cannot send the stand back to Maple Street
  st = morningOf(7204, 6);
  st.unlockedLocations.push('park'); Sim.setLocation('park');
  const parkRent = Sim.rent();
  ITEMS.forEach((it) => { st.stock[it] = 500; st.cart[it] = 0; });
  st.cash = DOG.cost + parkRent - 0.5;
  r = Sim.buyDog('Rex', CONF);
  ok(parkRent > 0 && !r.ok && /^Keep .* for rent first\. You would have /.test(r.reason) && st.dog === null && st.cash === DOG.cost + parkRent - 0.5 && !Sim.dogInfo().canBuy && Sim.dogInfo().reason === r.reason, 'in the morning the dog is not sold out of the rent: ' + r.reason);
  ITEMS.forEach((it) => { st.stock[it] = 0; });
  st.cash = DOG.cost + parkRent + 0.5;
  r = Sim.buyDog('Rex', CONF);
  ok(!r.ok && /^Keep .* for supplies and rent first/.test(r.reason) && st.dog === null, 'nor out of the money for the day\'s supplies: ' + r.reason);
  ITEMS.forEach((it) => { st.stock[it] = 500; });
  st.cash = DOG.cost + parkRent;
  ok(Sim.buyDog('Rex', CONF).ok && st.cash === parkRent && Sim.canStartDay().ok, 'with the rent covered the dog is sold, and the stand still opens at the park');
  st.dog = null; st.cash = 500;
  wellRun(st, null, 20); Sim.startDay(); Sim.closeEarly(); st = SS.state;
  st.cash = DOG.cost + parkRent - 0.5;
  r = Sim.buyDog('Rex', CONF);
  ok(st.phase === 'results' && !r.ok && /^Keep .* for rent first/.test(r.reason) && st.dog === null, 'at night tomorrow\'s rent is kept back too: ' + r.reason);
  st.cash = DOG.cost + parkRent;
  ok(Sim.buyDog('Rex', CONF).ok && st.cash === parkRent, 'and with it covered the dog is sold at night');
  Sim.setLocation('street'); st.dog = null; st.cash = DOG.cost;
  ok(Sim.buyDog('Rex', CONF).ok && st.cash === 0, 'on free Maple Street, at night, the last dollar may go on the dog (Grandma covers the supplies, as after any purchase)');
}

/* the ladder: a Snatcher's success against the dog, measured (the owner's rule: 90 / 72 / 54 / 36 / 18 / 0, and 100 with no dog) */
{
  const keep = [SN.warn, SN_KINDS.map((k) => SN.kinds[k].speed)];
  SN.warn = 0; SN_KINDS.forEach((k) => { SN.kinds[k].speed = 1e6; });     // straight to the grab: the roll is what is measured
  const TRIALS = 4000, rates = [];
  try {
    [null, 0, 1, 2, 3, 4, 5].forEach((level) => {
      let grabs = 0, saves = 0, misses = 0, done = 0, toasts = 0, savedBefore = 0;
      const onGrab = SS.on('snatcher:grab', () => grabs++), onMiss = SS.on('dog:miss', () => misses++);
      const onChase = SS.on('snatcher:chased', (p) => { if (p.by === 'dog' && p.phase === 'sneak') saves++; });
      const onToast = SS.on('toast', (p) => { if (/chased the (raccoon|gull|fox) off!$/.test(p.text) && p.kind === 'good') toasts++; });
      for (let n = 0; done < TRIALS; n++) {
        const td = quietDay(31000 + n * 17 + (level || 0), 5 + (n % 20), 'park'), st = SS.state;
        if (level !== null) withDog(level, 'Biscuit');
        for (let i = 0; i < 500 && done < TRIALS && td.t < 0.8; i++) {
          td.tipsStolen = 0; setPot(50);
          send(SN_KINDS[i % 3], i % 2 ? 1 : -1);
          const was = grabs + saves;
          tickN(3);
          if (grabs + saves !== was + 1) { ok(false, 'ladder: a forced visit did not reach its roll (level ' + level + ')'); done = TRIALS; break; }
          td.snatch.cur = null; done++;
        }
        if (st.dog) savedBefore += st.dog.saves;
        Sim.closeEarly();
      }
      [onGrab, onMiss, onChase, onToast].forEach((fn, i) => SS.off(['snatcher:grab', 'dog:miss', 'snatcher:chased', 'toast'][i], fn));
      const rate = grabs / TRIALS, want = level === null ? 1 : DOG.success[level];
      rates.push((level === null ? 'no dog' : 'level ' + level) + ' ' + (100 * rate).toFixed(1) + '%');
      ok(grabs + saves === TRIALS, 'ladder: every visit ends in a grab or a save');
      if (level === null) ok(grabs === TRIALS && saves === 0 && misses === 0, 'no dog: every untapped Snatcher gets the pot');
      else if (level === 5) ok(grabs === 0 && saves === TRIALS, 'a graduate stops every single Snatcher: ' + grabs + ' got through');
      else ok(Math.abs(rate - want) <= 0.03 && grabs > 0 && saves > 0, 'training level ' + level + ': Snatchers should succeed ' + 100 * want + '% of the time, got ' + (100 * rate).toFixed(1) + '%');
      if (level !== null) ok(misses === grabs && toasts === saves && savedBefore === saves, 'level ' + level + ': dog:miss with every grab, a toast and saves++ with every save: ' + JSON.stringify([misses, grabs, toasts, saves, savedBefore]));
    });
    // no guaranteed first save (the owner: the dog never guarantees anything): the very first Snatcher a new, untrained dog
    // meets is rolled like every later one. One visit a day, each to a dog that has never saved anything.
    const FIRSTS = 300;
    let away = 0, stopped = 0;
    for (let n = 0; n < FIRSTS; n++) {
      quietDay(52000 + n * 13, 5 + (n % 20), 'park');
      const pup = withDog(0, 'Biscuit');
      setPot(50); send(SN_KINDS[n % 3], n % 2 ? 1 : -1); tickN(3);
      const c = curSnatch();
      if (c && c.phase === 'flee' && pup.saves === 0) away++; else if (c && c.phase === 'run' && pup.saves === 1) stopped++;
      Sim.closeEarly();
    }
    ok(away + stopped === FIRSTS && away >= 0.8 * FIRSTS && stopped >= 0.03 * FIRSTS, 'the first Snatcher a new, untrained dog meets gets away about 90% of the time, like every later one: ' + away + ' of ' + FIRSTS + ' got away, ' + stopped + ' were stopped');
  } finally { SN.warn = keep[0]; SN_KINDS.forEach((k, i) => { SN.kinds[k].speed = keep[1][i]; }); }
  console.log('Guard dog ladder, ' + TRIALS + ' untapped visits each: ' + rates.join(', '));
  ok(deq(DOG.success, [0.9, 0.72, 0.54, 0.36, 0.18, 0]) && DOG.train.length === 5, 'the owner\'s ladder is in DATA exactly');
  ok(DOG.cost === 40 && deq(DOG.train.map((t) => t.cost), [10, 15, 20, 30, 35]), 'the dog and its five lessons cost $150 in all: ' + DOG.cost + ' + ' + DOG.train.map((t) => t.cost));
  // an untrained dog is no guarantee, and after a miss the player can still tap
  const td = quietDay(7300, 6, 'park');
  withDog(0);
  let missed = false;
  for (let i = 0; i < 40 && !missed; i++) {
    td.tipsStolen = 0; setPot(20); send('gull', 1);
    until(() => { const c = curSnatch(); return !!c && (c.phase === 'flee' || c.phase === 'run'); });
    if (curSnatch().phase === 'flee') {
      missed = true;
      const loot = curSnatch().loot;
      ok(deq(Sim.tapSnatcher(), { ok: true, phase: 'flee', returned: loot }) && td.tipPot === 20, 'the dog missed, the tap still saves the pot');
    }
    until(snGone);
  }
  ok(missed, 'an untrained dog lets most of them through');
  Sim.closeEarly();
}

/* lessons from Dex: one a visit, five in all, fixed prices, with a confirm; never the supply money */
{
  const dexDay = (seed, from) => { for (let d = from; d < from + 12; d++) { const st = morningOf(seed, d); if (st.dealer) return st; } return null; };
  let st = dexDay(7400, 5);
  ok(!!st && Sim.dealerInfo().present && Sim.dealerInfo().training === null, 'no dog: Dex has no lessons on his card');
  let r = Sim.trainDog(CONF);
  ok(!r.ok && r.reason === 'Adopt a dog first.' && r.level === 0, 'no dog, no lesson: ' + r.reason);
  st.cash = 1000; st.stock = { lemons: 300, sugar: 300, ice: 3000, cups: 600 };
  ok(Sim.buyDog('Waffles', CONF).ok, 'a dog for school');
  const boosts = () => SS.state.dealer.offers.filter((o) => o.kind === 'boost' && !o.sold).length;
  ok(boosts() === 3 && Sim.dealerInfo().offers.every((o) => ['boost', 'limited', 'item'].includes(o.kind)), 'lessons are not an offer: Dex still opens with 3 boosts');
  let t = Sim.dealerInfo().training;
  ok(deq(t, { level: 0, max: 5, done: false, trick: null, next: { id: 'sit', name: 'Sit', cost: 10 }, chance: 0.9, chanceNext: 0.72, trainedToday: false, canTrain: true, reason: '' }), 'the card before the first lesson: ' + JSON.stringify(t));
  const before = JSON.stringify(st), quiet = capture(['dog:train', 'cash', 'save']);
  [undefined, {}, { confirmed: false }, 1].forEach((o) => { r = Sim.trainDog(o); ok(!r.ok && r.reason === 'Please confirm first.' && r.level === 0, 'trainDog without the confirm: ' + JSON.stringify(r)); });
  quiet.stop();
  ok(JSON.stringify(st) === before && quiet.all().length === 0, 'without {confirmed: true} no lesson, no charge, no event');
  const paid = [], seenDays = [];
  for (let lesson = 1; lesson <= 5; lesson++) {
    st = SS.state;
    const c0 = st.cash, step = DOG.train[lesson - 1], cap = capture(['dog:train', 'dog:graduate', 'cash', 'toast']);
    r = Sim.trainDog(CONF);
    cap.stop();
    ok(r.ok && r.level === lesson && st.dog.train === lesson && st.cash === r2(c0 - step.cost) && st.dealer.trained === true, 'lesson ' + lesson + ' (' + step.name + ') for ' + step.cost + ': ' + JSON.stringify(r));
    ok(deq(cap.of('dog:train'), [{ level: lesson, trick: step.id, chance: DOG.success[lesson] }]) && deq(cap.of('cash'), [{ amount: st.cash, delta: -step.cost, reason: 'dealer' }]) &&
      cap.of('dog:graduate').length === (lesson === 5 ? 1 : 0) && cap.of('toast').length === 0, 'lesson ' + lesson + ' events: ' + JSON.stringify(cap.all()));
    paid.push(step.cost); seenDays.push(st.day);
    t = Sim.dealerInfo().training;
    ok(t.level === lesson && t.trick.id === step.id && t.trick.name === step.name && t.chance === DOG.success[lesson] && t.trainedToday && !t.canTrain && Sim.dogInfo().trick === step.id && Sim.dogInfo().chance === DOG.success[lesson], 'the card after lesson ' + lesson + ': ' + JSON.stringify(t));
    // the same visit: no second lesson, however often it is asked, also after a save and reload and during the day
    const c1 = st.cash;
    r = Sim.trainDog(CONF);
    ok(!r.ok && r.level === lesson && st.cash === c1 && r.reason === (lesson === 5 ? 'Waffles has graduated. Nothing left to teach.' : 'One lesson a visit. Dex is back another day.'), 'a second lesson on one visit is refused: ' + r.reason);
    roundTrip('after lesson ' + lesson); st = SS.state;
    ok(st.dealer.trained === true && !Sim.trainDog(CONF).ok && st.dog.train === lesson && boosts() === 3, 'still refused after a reload, and Dex\'s boosts are untouched');
    Sim.startDay();
    ok(!Sim.trainDog(CONF).ok && SS.state.dog.train === lesson, 'and during that day');
    Sim.closeEarly();
    r = Sim.trainDog(CONF);
    ok(!r.ok && r.reason === 'Dex has packed up for the night.' && Sim.dealerInfo().training.canTrain === false && Sim.dealerInfo().training.trainedToday === false, 'no lessons at night: ' + r.reason);
    // on to his next visit; on the days between he is away and so is school
    for (let guard = 0; guard < 12; guard++) {
      Sim.nextDay(); st = SS.state;
      st.cash = 1000; st.stock = { lemons: 300, sugar: 300, ice: 3000, cups: 600 };
      if (st.dealer) break;
      r = Sim.trainDog(CONF); t = Sim.dealerInfo().training;
      ok(!r.ok && r.reason === 'Dex is not in town today.' && t !== null && t.canTrain === false && t.level === lesson, 'Dex away: no lesson, the card still shows progress: ' + r.reason);
      Sim.startDay(); Sim.closeEarly();
    }
    ok(!!st.dealer && st.dealer.trained === undefined, 'a new visit, a new lesson to sell');
  }
  ok(deq(paid, [10, 15, 20, 30, 35]) && new Set(seenDays).size === 5, 'five lessons on five visits for ' + paid.join(' / '));
  t = Sim.dealerInfo().training;
  ok(deq(t, { level: 5, max: 5, done: true, trick: { id: 'grad', name: 'Graduation' }, next: null, chance: 0, chanceNext: 0, trainedToday: false, canTrain: false, reason: 'Waffles has graduated. Nothing left to teach.' }), 'a graduate: ' + JSON.stringify(t));
  r = Sim.trainDog(CONF);
  ok(!r.ok && r.level === 5 && SS.state.dog.train === 5 && SS.state.cash === 1000, 'there is no sixth lesson: ' + r.reason);
  ok(SS.state.dog.days === SS.state.day - seenDays[0], 'every day played since the adoption counts as a day at your side: ' + SS.state.dog.days);

  // cash and the morning's supplies: Dex never takes the money the stand needs to open
  st = dexDay(7401, 5);
  st.unlockedLocations.push('park'); Sim.setLocation('park');
  const rent = Sim.rent();
  st.dog = { name: 'Pip', train: 2, days: 0, saves: 0 };
  ITEMS.forEach((it) => { st.stock[it] = 500; st.cart[it] = 0; });
  const third = DOG.train[2].cost;
  st.cash = third - 0.01;
  r = Sim.trainDog(CONF);
  ok(!r.ok && r.reason === 'You need $0.01 more for that.' && st.dog.train === 2, 'not without the cash: ' + r.reason);
  st.cash = rent + third - 0.5;
  r = Sim.trainDog(CONF);
  ok(rent > 0 && !r.ok && /^Keep .* for rent first/.test(r.reason) && st.dog.train === 2 && st.cash === rent + third - 0.5 && !Sim.dealerInfo().training.canTrain, 'in the morning Dex keeps back the rent: ' + r.reason);
  st.cash = rent + third;
  ok(Sim.trainDog(CONF).ok && st.dog.train === 3 && st.cash === rent && Sim.canStartDay().ok, 'with the rent covered the lesson is sold, and the stand still opens');
  // during the day: sold from the till, never while a Snatcher is about, never at closing; it is not a boost
  st = dexDay(7402, 6);
  st.settings.speed = 1;
  st.dog = { name: 'Pip', train: 0, days: 0, saves: 0 };
  wellRun(st, null, 20);
  Sim.save();
  Sim.startDay();
  const td = st.today, savedDog = () => JSON.parse(localStorage.getItem(SS.SAVE_KEY)).dog;
  if (td.parade) td.parade.state = 'missed'; td.groceries = null;
  setPot(30); send('raccoon', 1); until(phaseIs('warn'));
  r = Sim.trainDog(CONF);
  ok(!r.ok && r.reason === 'Pip is busy right now.' && st.dog.train === 0, 'no lesson while a Snatcher is about: ' + r.reason);
  Sim.tapSnatcher(); until(snGone);
  const c0 = st.cash;
  ok(Sim.trainDog(CONF).ok && st.dog.train === 1 && st.cash === r2(c0 - DOG.train[0].cost) && st.boosts.length === 0 && st.boostCost === 0, 'a lesson during the day, paid from the till');
  // nothing of a running day is written: a reload goes back to that morning, so the lesson and a new name are in the save from closing on
  ok(Sim.nameDog('Rex').ok && st.dog.name === 'Rex' && deq(savedDog(), { name: 'Pip', train: 0, days: 0, saves: 0 }), 'a lesson and a new name in the middle of the day are not saved yet: ' + JSON.stringify(savedDog()));
  Sim.closeEarly();
  ok(savedDog().name === 'Rex' && savedDog().train === 1, 'closing saves them: ' + JSON.stringify(savedDog()));
  ok(SS.state.lastResult.boostCost === 0 && SS.state.dog.train === 1, 'a lesson is not a boost: it is not on the day\'s result');
  // closing time with a customer still at the counter: the day is still open, Dex is not
  st = dexDay(7403, 6);
  st.settings.speed = 1;
  st.dog = { name: 'Pip', train: 0, days: 0, saves: 0 };
  wellRun(st, null, 1);
  Object.assign(st.upgrades, { helper: 0, pitcher: 1, juicer: 1 });          // a slow stand at a fair price: someone is still being served when the clock runs out
  Sim.startDay();
  const late = st.today;
  if (late.parade) late.parade.state = 'missed'; late.groceries = null; late.snatch.plan = [];
  ok(Sim.dealerInfo().training.canTrain, 'while the stand is open the lesson is on offer');
  until(() => late.clock >= SS.DAY_LENGTH, 4000); tickN(1);
  const cashLate = st.cash;
  ok(SS.state.phase === 'day' && late.clock >= SS.DAY_LENGTH, 'closing time, and the day is still open for the last customers');
  r = Sim.trainDog(CONF);
  ok(!r.ok && r.reason === 'The stand is closing, and Dex is packing up.' && r.level === 0 && st.dog.train === 0 && st.cash === cashLate && st.dealer.trained === undefined && !Sim.dealerInfo().training.canTrain, 'no lesson at closing time: ' + JSON.stringify(r));
  Sim.closeEarly();
  // a training level out of range in memory (a hand-built state) reads as a graduate, never throws, and the dog stops every Snatcher
  const over = quietDay(7404, 6, 'park');
  withDog(9);
  const oi = Sim.dogInfo(), ot = Sim.dealerInfo().training, grabbed = capture(['snatcher:grab', 'snatcher:chased']);
  ok(oi.train === 5 && oi.chance === 0 && oi.trick === 'grad' && ot.level === 5 && ot.done && ot.next === null && ot.chance === 0 && !Sim.trainDog(CONF).ok && SS.state.dog.train === 9, 'a training level of 9 reads as 5: ' + JSON.stringify([oi, ot]));
  setPot(50); send('gull', 1);
  until(() => { const c = curSnatch(); return !!c && (c.phase === 'flee' || c.phase === 'run'); });
  grabbed.stop();
  ok(grabbed.of('snatcher:grab').length === 0 && deq(grabbed.of('snatcher:chased').map((p) => p.by), ['dog']) && over.tipPot === 50, 'and the over-trained dog still stops the Snatcher');
  SS.state.dog.train = 5; Sim.closeEarly();
}

/* the dog and the Squeezer survive a save, a hand-edited save, an old save and franchising */
{
  let st = morningOf(7500, 12);
  ok(st.dog === null && st.settings.squeezer === 'female' && Sim.setSetting('squeezer', 'male'), 'a new game: no dog, the Squeezer set to male');
  st.dog = { name: 'Mango', train: 4, days: 31, saves: 9 };
  wellRun(st, null, 1.2);
  st.lifetimeEarnings = MOGUL.target - 0.01;
  runDay();
  st = SS.state;
  ok(st.dog.days === 32 && st.won, 'a day played: 32 days at your side');
  roundTrip('dog before franchising');
  const dog = JSON.parse(JSON.stringify(SS.state.dog));
  ok(Sim.franchise(7501).ok, 'franchise with a dog');
  st = SS.state;
  ok(deq(st.dog, dog) && st.settings.squeezer === 'male' && st.day === 1 && st.franchise.level === 1, 'the dog (name, training, days, saves) and the Squeezer come along to the new town: ' + JSON.stringify([st.dog, st.settings]));
  ok(!Sim.buyDog('Two', CONF).ok && Sim.dogInfo().chance === DOG.success[4], 'still one dog, still as well trained');
  roundTrip('dog after franchising'); st = SS.state;
  // day 4 of a later run is no scripted meeting, and the dog is on duty from day 1 of it
  wellRun(st, null, 1); Sim.startDay();
  ok(SS.state.today.snatch === null, 'a new town: no Snatchers before day ' + SN.firstDay + ' there either');
  Sim.closeEarly();
  ok(SS.state.dog.days === 33, 'and the days keep counting');
  // a franchise without a dog stays without one
  st = morningOf(7502, 10);
  st.milestonesDone.push('mogul'); st.franchise.ch2 = true;
  ok(Sim.franchise(7503).ok && SS.state.dog === null && Sim.dogInfo().reason === 'The little guard dog arrives on day ' + DOG.firstDay + '.', 'no dog before, no dog after');
  // hand-edited and broken saves are repaired
  const load = (patch) => {
    morningOf(7504, 9);
    const raw = JSON.parse(localStorage.getItem(SS.SAVE_KEY));
    patch(raw);
    disk.set(SS.SAVE_KEY, JSON.stringify(raw));
    Sim.init();
    const title = JSON.parse(JSON.stringify(SS.state.settings));
    ok(Sim.continueGame(), 'a patched save loads');
    checkState('patched save');
    return title;
  };
  load((raw) => { raw.dog = { name: 5, train: 99, days: -3, saves: 2.9 }; });
  ok(deq(SS.state.dog, { name: DOG.names[7504 % DOG.names.length], train: 5, days: 0, saves: 2 }), 'a hand-edited dog is repaired: ' + JSON.stringify(SS.state.dog));
  load((raw) => { raw.dog = { name: '<script>alert(1)</script> Biscuit the Magnificent', train: 'x' }; });
  ok(deq(SS.state.dog, { name: 'scriptalert1', train: 0, days: 0, saves: 0 }), 'a hostile name is cleaned: ' + JSON.stringify(SS.state.dog));
  [[], 'dog', 7, true].forEach((bad) => { load((raw) => { raw.dog = bad; }); ok(SS.state.dog === null, 'dog: ' + JSON.stringify(bad) + ' loads as no dog'); });
  load((raw) => { raw.dealer = { day: raw.day, offers: [{ id: 'flyers', kind: 'boost', sold: false }], trained: 'yes' }; });
  ok(SS.state.dealer && SS.state.dealer.trained === undefined, 'dealer.trained must be exactly true to count');
  load((raw) => { raw.dealer = { day: raw.day, offers: [{ id: 'flyers', kind: 'boost', sold: false }], trained: true }; raw.dog = { name: 'Pip', train: 1, days: 1, saves: 0 }; });
  ok(SS.state.dealer.trained === true && !Sim.trainDog(CONF).ok, 'a saved lesson stays taken');
  // an old save (before any of this): no dog, the ponytail Squeezer, nothing stolen; it plays on and saves the new fields
  let title = load((raw) => { delete raw.dog; delete raw.settings.squeezer; if (raw.dealer) delete raw.dealer.trained; raw.lastResult = { day: 8, location: 'street', cups: 30, revenue: 30, tips: 2.5, profit: 20, people: {}, weather: { type: 'sunny', temp: 25 } }; });
  st = SS.state;
  ok(title.squeezer === 'female' && st.dog === null && st.settings.squeezer === 'female' && st.lastResult.tipsStolen === 0 && st.lastResult.tips === 2.5 && st.v === 3 && st.day === 9, 'an old save loads as it was, with safe defaults: ' + JSON.stringify([st.dog, st.settings, st.lastResult.tipsStolen]));
  wellRun(st, null, 1);
  runDay();
  ok(isNum(SS.state.lastResult.tipsStolen) && SS.state.dog === null, 'and plays a day');
  roundTrip('old save, a day later');
  const saved = JSON.parse(localStorage.getItem(SS.SAVE_KEY));
  ok(saved.dog === null && saved.settings.squeezer === 'female' && saved.lastResult.tipsStolen >= 0 && saved.today === null && !('tipPot' in saved), 'the new fields are in the save; the pot never is');
  // the Squeezer: two values, any phase, kept by a new game and a wipe
  title = load((raw) => { raw.settings.squeezer = 'robot'; });
  ok(title.squeezer === 'female' && SS.state.settings.squeezer === 'female', 'a bad Squeezer value falls back to female');
  const cap = capture(['settings']);
  ok(!Sim.setSetting('squeezer', 'robot') && !Sim.setSetting('squeezer', true) && !Sim.setSetting('squeezer') && SS.state.settings.squeezer === 'female' && cap.all().length === 0, 'only female and male are accepted');
  ok(Sim.setSetting('squeezer', 'male') && SS.state.settings.squeezer === 'male' && deq(cap.of('settings'), [{ key: 'squeezer', value: 'male' }]), 'prep: male');
  wellRun(SS.state, null, 1); Sim.startDay();
  ok(Sim.setSetting('squeezer', 'female') && SS.state.settings.squeezer === 'female' && JSON.parse(localStorage.getItem(SS.SAVE_KEY)).settings.squeezer === 'female', 'day: changed and saved at once');
  ok(Sim.setSetting('squeezer', 'male'), 'day: and back');
  Sim.closeEarly();
  ok(SS.state.settings.squeezer === 'male' && Sim.setSetting('squeezer', 'male') && cap.of('settings').length === 4, 'results: setting the same value again is fine');
  cap.stop();
  roundTrip('squeezer male');
  Sim.newGame(7505);
  ok(SS.state.settings.squeezer === 'male', 'a new game keeps the Squeezer');
  Sim.wipeSave(); Sim.init();
  ok(SS.state.phase === 'title' && SS.state.settings.squeezer === 'female', 'after a wipe a fresh start is back on the default');
  ok(Sim.setSetting('squeezer', 'male') && SS.state.settings.squeezer === 'male', 'title: the chooser can set it before a game exists');
  Sim.newGame(7506);
  ok(SS.state.settings.squeezer === 'male' && JSON.parse(localStorage.getItem(SS.SAVE_KEY)).settings.squeezer === 'male', 'and the new game starts with it');
  // it is a look only: the same day plays the same with either
  const dayWith = (who) => { const s = morningOf(7507, 7); Sim.setSetting('squeezer', who); s.settings.speed = 1; wellRun(s, null, 1.1); runDay(); return JSON.parse(JSON.stringify(SS.state.lastResult)); };
  ok(deq(dayWith('female'), dayWith('male')), 'the Squeezer never changes the game');
  Sim.setSetting('squeezer', 'female');
}

/* ---------------------------------------------------------------- *
 * Sour Sam and the Street Showdown, scripted
 * ---------------------------------------------------------------- */
const SAM_FRESH = { met: false, joined: false, wins: 0, losses: 0, trophy: null, ease: 0, week: { n: 1, days: 0, you: 0, sam: 0, top: 0 } };
const SAM_EV = ['sam:arrive', 'sam:price', 'sam:mood', 'sam:trick', 'sam:queue', 'sam:sale', 'sam:join', 'showdown:day', 'showdown:end', 'cash', 'tips:bank'];
const plain = (v) => JSON.parse(JSON.stringify(v));
/** the morning of `day` at `loc` (Sam moved in on day SAM.firstDay) */
function samMorning(seed, day, loc) {
  const st = morningOf(seed, day);
  st.settings.speed = 1;
  if (loc && loc !== 'street') { st.unlockedLocations.push(loc); st.location = loc; }
  return st;
}
/** an open stand with Sam across the way on a plain sunny day: no Mom, no Snatcher, no planned stunt, and no parade unless opts.parade.
 *  opts.setup(st) arranges the morning after the stand is made well-run. */
function samOpen(seed, day, loc, price, opts) {
  const st = samMorning(seed, day, loc);
  wellRun(st, null, price);
  if (opts && opts.setup) opts.setup(st);
  ok(Sim.startDay().ok, 'a day with Sam should start');
  const td = st.today;
  st.weather = { type: 'sunny', temp: 26 }; td.weatherNow = { type: 'sunny', temp: 26 };
  td.groceries = null; td.snatch.plan = []; td.snatch.done = 0;
  if (td.parade && !(opts && opts.parade)) td.parade.state = 'missed';
  if (ok(isObj(td.sam), 'Sam should be on the street on day ' + day)) td.sam.stunts = [];
  return td;
}
/** play the day out, checking the whole state as it goes; each(td) runs before every step -> the DayResult */
function playOut(each) {
  for (let i = 0; i < 20000 && SS.state.phase === 'day'; i++) {
    if (each) each(SS.state.today);
    Sim.update(1 / 30);
    if (i % 10 === 0 && SS.state.phase === 'day') checkState('sam scripted t=' + SS.state.today.clock.toFixed(1));
  }
  ok(SS.state.phase === 'results' && isResult(SS.state.lastResult) === '', 'a day with Sam should end with a full result: ' + isResult(SS.state.lastResult));
  checkState('sam scripted results');
  return SS.state.lastResult;
}
/** a night's score without playing it: open, write both counts on the board, close early -> DayResult.sam */
function samNight(you, his) {
  const st = SS.state;
  if (st.phase === 'results') Sim.nextDay();
  wellRun(SS.state, null, 1);
  ok(Sim.startDay().ok, 'a Showdown night should start');
  const td = SS.state.today;
  td.sold = you; td.hourly[0] = you;
  if (td.sam) { td.sam.cups = his; td.sam.served = his; }
  Sim.closeEarly();
  return SS.state.lastResult.sam;
}
const holdTrick = (id) => (td) => { const S = td.sam; if (S && !S.shut) { S.trick = S.trick || { id, left: SAM.tricks[id].len }; S.trick.left = SAM.tricks[id].len; } };
const whyCount = (cap, why) => cap.of('sam:queue').filter((p) => p.why === why).length;

/* he is not there before his day, arrives once, and from then on every day counts for the Showdown */
{
  disk.clear(); Sim.init(); Sim.newGame(8101);
  const cap = capture(SAM_EV);
  ok(deq(SS.state.sam, SAM_FRESH) && Sim.samInfo().doing === 'away' && Sim.samInfo().arrives === SAM.firstDay, 'sam: a new game starts with no rival: ' + JSON.stringify(SS.state.sam));
  for (let d = 1; d < SAM.firstDay; d++) {
    ok(!Sim.samInfo().present && SS.state.day === d, 'sam: not on the street on the morning of day ' + d);
    wellRun(SS.state, null, 1);
    ok(Sim.startDay().ok && SS.state.today.sam === null && !Sim.samInfo().present, 'sam: no rival stand on day ' + d);
    tickN(90); checkState('sam before his day');
    Sim.closeEarly();
    ok(SS.state.lastResult.sam === null, 'sam: no Showdown line on the result of day ' + d);
    Sim.nextDay();
  }
  let st = SS.state, info = Sim.samInfo();
  ok(cap.of('sam:arrive').length === 1 && st.day === SAM.firstDay && st.sam.met && info.present && info.doing === 'waiting' && info.mood === 'sour' && info.arrives === 0 && info.tier === 0 &&
    info.price === samPrice(0, st.price, 0) && info.prize === SAM.tiers[0].prize && info.week.left === SAM.week && info.trophy === null, 'sam: he moves in on the morning of day ' + SAM.firstDay + ': ' + JSON.stringify(info));
  ok(cap.of('showdown:day').length === 0 && cap.of('sam:queue').length === 0 && cap.of('sam:mood').length === 0, 'sam: nothing of his happened before he arrived');
  roundTrip('sam: the morning he arrives');
  ok(SS.state.sam.met && Sim.samInfo().present, 'sam: his arrival is saved at once');
  const s1 = samNight(12, 5);
  ok(deq(s1, { tier: 0, price: samPrice(0, 1, 0), cups: 5, week: { n: 1, day: 1, you: 12, sam: 5 }, final: null }) && deq(cap.of('showdown:day'), [{ n: 1, day: 1, you: 12, sam: 5 }]),
    'sam: closing early still counts a trading day: ' + JSON.stringify(s1));
  ok(Sim.samInfo().doing === 'packing' && Sim.samInfo().mood === 'sulking', 'sam: after closing he packs up, and sulks when you lead by more than a fifth: ' + JSON.stringify(Sim.samInfo()));
  Sim.nextDay();
  ok(cap.of('sam:arrive').length === 1, 'sam: he arrives once');
  cap.stop();
}

/* old saves: no `sam` at all, garbage in it, and a result from before him */
{
  morningOf(8102, 20);
  ok(SS.state.sam.met && Sim.samInfo().present, 'sam: a run that jumps to day 20 has him on the street');
  const raw = JSON.parse(localStorage.getItem(SS.SAVE_KEY));
  ok(isObj(raw.sam) && raw.v === 3, 'sam: the rivalry is in the save, and the save version did not move');
  const load = (edit) => { const r = plain(raw); edit(r); localStorage.setItem(SS.SAVE_KEY, JSON.stringify(r)); SS.state = null; Sim.init(); ok(Sim.continueGame(), 'sam: an edited save still loads'); checkState('sam edited save'); return SS.state; };
  const cap = capture(['sam:arrive', 'showdown:day']);
  let st = load((r) => { delete r.sam; if (r.lastResult) delete r.lastResult.sam; });
  ok(deq(st.sam, SAM_FRESH) && !Sim.samInfo().present && Sim.samInfo().arrives === 21 && st.day === 20, 'sam: an old save has no rival yet, and he is due tomorrow: ' + JSON.stringify(Sim.samInfo()));
  wellRun(st, null, 1);
  ok(Sim.startDay().ok && st.today.sam === null, 'sam: an old save plays its first day back without him');
  tickN(60); Sim.closeEarly();
  ok(SS.state.lastResult.sam === null && cap.of('showdown:day').length === 0, 'sam: no Showdown day without him');
  Sim.nextDay();
  ok(cap.of('sam:arrive').length === 1 && SS.state.sam.met && Sim.samInfo().present && deq(SS.state.sam.week, SAM_FRESH.week), 'sam: he moves in overnight, with a fresh week');
  roundTrip('sam: old save, the morning after');
  cap.stop();
  [5, 'sam', [1, 2], null, true].forEach((junk) => ok(deq(load((r) => { r.sam = junk; }).sam, SAM_FRESH), 'sam: junk in the save (' + JSON.stringify(junk) + ') is a fresh rivalry'));
  st = load((r) => { r.sam = { met: 'yes', joined: 1, wins: -4, losses: 'x', trophy: 'me', ease: 99, week: { n: 0, days: 50, you: -3, sam: 1e99, top: 9 }, extra: 1 }; });
  ok(deq(st.sam, { met: false, joined: false, wins: 0, losses: 0, trophy: null, ease: SAM.easeMax, week: { n: 1, days: SAM.week - 1, you: 0, sam: 1e7, top: SAM.week - 1 } }), 'sam: a hand-edited rivalry is repaired: ' + JSON.stringify(st.sam));
  st = load((r) => { r.sam = { joined: true, wins: 3.7, losses: 2, trophy: 'sam', ease: 1, week: null }; });
  ok(deq(st.sam, { met: true, joined: true, wins: 3, losses: 2, trophy: 'you', ease: 1, week: SAM_FRESH.week }) && !Sim.samInfo().present && Sim.samInfo().doing === 'helping', 'sam: a partner is always met and you hold the trophy: ' + JSON.stringify(st.sam));
  st = load((r) => { r.phase = 'results'; r.lastResult = Object.assign({ day: 19 }, r.lastResult || {}, { sam: { tier: 99, price: 'x', week: null, final: { winner: 'me', prize: -5 } } }); });
  ok(st.lastResult && deq(st.lastResult.sam, { tier: LAST_LOC, price: 0, cups: 0, week: { n: 1, day: 1, you: 0, sam: 0 }, final: { winner: 'you', you: 0, sam: 0, wins: 0, losses: 0, joined: false, prize: 0 } }),
    'sam: a hand-edited result is cleaned: ' + JSON.stringify(st.lastResult && st.lastResult.sam));
  st = load((r) => { r.phase = 'results'; r.lastResult = Object.assign({ day: 19 }, r.lastResult || {}); delete r.lastResult.sam; });
  ok(st.lastResult && st.lastResult.sam === null, 'sam: a result from before him has no Showdown line');
}

/* inert before his day: the same first days with him due on day 6 and with him never coming */
{
  const firstDays = (seed, from) => {
    const keep = SAM.firstDay, out = [];
    SAM.firstDay = from;
    try {
      disk.clear(); Sim.init(); Sim.newGame(seed);
      const bot = competentBot();
      for (let d = 1; d < keep; d++) {
        bot.prep(SS.state); Sim.startDay();
        for (let i = 0; SS.state.phase === 'day' && i < 100000; i++) { Sim.update(DTS[i % DTS.length]); if (SS.state.phase === 'day') bot.tick(SS.state, DTS[i % DTS.length]); }
        out.push(plain([SS.state.lastResult, SS.state.cash, SS.state.reputation, SS.state.regulars, SS.state.stock]));
        Sim.nextDay();
      }
    } finally { SAM.firstDay = keep; }
    return out;
  };
  SEEDS.forEach((seed) => ok(deq(firstDays(seed, SAM.firstDay), firstDays(seed, 999)), 'sam: nothing moves before his first morning (seed ' + seed + ')'));
}

/* his price: a little under yours, inside his floor and ceiling, and he answers a change in his own time */
{
  D.locations.forEach((loc, tier) => {
    const st = samMorning(8110 + tier, 9, loc.id), T = SAM.tiers[tier], lo = r05(SAM.floor * T.fair), hi = r05(SAM.ceil * T.fair);
    [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4.5, 6, 9, 20].forEach((p) => {
      Sim.setPrice(p);
      const his = Sim.samInfo().price;
      ok(his === samPrice(tier, st.price, 0) && his >= lo - 1e-9 && his <= hi + 1e-9 && (his < st.price || his === lo), 'sam price: ' + loc.id + ' at your $' + st.price + ' his sign says $' + his + ' (floor ' + lo + ', ceiling ' + hi + ')');
    });
    Sim.setPrice(T.fair);
    const full = Sim.samInfo().price;
    st.sam.ease = SAM.easeMax;
    ok(Sim.samInfo().price === samPrice(tier, st.price, SAM.easeMax) && Sim.samInfo().price > full, 'sam price: after ' + SAM.easeMax + ' lost Showdowns he undercuts less at ' + loc.id + ': ' + full + ' -> ' + Sim.samInfo().price);
    checkState('sam price ' + loc.id);
  });
  const td = samOpen(8120, 8, 'park', 1.5), S = td.sam, cap = capture(['sam:price', 'sam:mood']), p0 = S.price;
  ok(p0 === samPrice(1, 1.5, 0) && Sim.samInfo().price === p0, 'sam price: the day opens at the morning\'s sign');
  tickN(45);
  ok(cap.of('sam:price').length === 0 && S.want === null, 'sam price: he leaves his sign alone while you leave yours');
  Sim.setPrice(1.2);
  let took = until(() => cap.of('sam:price').length === 1, 600);
  ok(Math.abs(took - SAM.react) < 0.08 && S.price === samPrice(1, 1.2, 0) && deq(cap.of('sam:price')[0], { price: S.price, from: p0 }), 'sam price: he answers ' + SAM.react + ' s after your change: ' + took + ' ' + JSON.stringify(cap.of('sam:price')));
  Sim.setPrice(1.05);
  took = until(() => cap.of('sam:price').length === 2, 900);
  ok(Math.abs(took - SAM.reactGap) < 0.08 && S.price === samPrice(1, 1.05, 0), 'sam price: never twice within ' + SAM.reactGap + ' s: ' + took);
  tickN(Math.ceil(SAM.reactGap * 30) + 5);
  Sim.setPrice(1.6); tickN(30); Sim.setPrice(1.3); tickN(30); Sim.setPrice(1.25);
  took = until(() => cap.of('sam:price').length === 3, 900);
  ok(Math.abs(took - (SAM.react - 2)) < 0.12 && S.price === samPrice(1, 1.25, 0), 'sam price: three changes before he answers get one answer, to the newest price: ' + took + ' ' + S.price);
  tickN(Math.ceil(SAM.reactGap * 30) + 5);
  const yours = SS.state.price;
  Sim.setPrice(2); tickN(30); Sim.setPrice(yours); tickN(Math.ceil(SAM.react * 30) + 30);
  ok(cap.of('sam:price').length === 3 && S.want === null, 'sam price: back at your old price before he answered, he does nothing');
  // pricing at or under him shocks him, for `shock` seconds
  until(() => S.mood !== 'shocked', 400);
  ok(S.price < SS.state.price && S.want === null && cap.of('sam:mood').some((p) => p.mood === 'shocked'), 'sam price: he is the cheaper one again (and your cut under his sign startled him on the way)');
  Sim.setPrice(S.price); tickN(1);
  ok(S.mood === 'shocked' && Sim.samInfo().mood === 'shocked' && cap.of('sam:mood').slice(-1)[0].mood === 'shocked', 'sam price: matching his price shocks him: ' + S.mood);
  took = until(() => S.mood !== 'shocked', 400);
  ok(Math.abs(took - SAM.shock) < 0.08, 'sam price: he is shocked for ' + SAM.shock + ' s: ' + took);
  ok(cap.of('sam:mood').every((p, i, a) => !i || a[i - 1].mood !== p.mood), 'sam: a mood is announced on change only: ' + cap.of('sam:mood').map((p) => p.mood));
  cap.stop();
  Sim.closeEarly();
}

/* who goes to him: the people you turn away, never a regular, the critic, a parade group or the opening pair */
{
  const critic = Object.assign({}, D.byId(D.events, 'critic'));
  const td = samOpen(8130, 8, 'park', 20, { parade: true, setup: (st) => {
    st.regulars = ['kid', 'teen', 'parent', 'jogger', 'elder', 'parent'].map((k, i) => mkReg(i + 1, k, 3)); st.nextRegular = 7; st.stats.bestStreak = 3;
    st.boosts = ['hype']; st.event = critic;
  } });
  const cap = capture(['sam:queue', 'sam:sale', 'customer:balk', 'review', 'tip:drop', 'regular:new', 'sale']);
  const res = playOut((t) => { if (t.parade && t.parade.state === 'ready') Sim.ringBell(); });
  const went = new Set(cap.of('sam:queue').map((p) => p.c.id)), balks = cap.of('customer:balk'), special = (c) => !!c.regularId || c.kind === 'vip' || c.group || !!c._eager;
  ok(went.size >= 8 && cap.of('sam:queue').every((p) => p.why === 'spill'), 'sam: at $20 the people you price out try his stand: ' + went.size);
  ok(balks.filter((p) => p.c.regularId).length >= 3 && balks.some((p) => p.c.kind === 'vip') && balks.some((p) => p.c.group) && balks.filter((p) => p.c._eager && !p.c.group).length === 2,
    'sam: the day turned away regulars, the critic, a parade group and the opening pair: ' + JSON.stringify([balks.filter((p) => p.c.regularId).length, balks.some((p) => p.c.kind === 'vip'), balks.filter((p) => p.c.group).length]));
  ok(balks.every((p) => !special(p.c) || !went.has(p.c.id)) && SS.state.regulars.length + res.regulars.filter((g) => g.outcome === 'lost').length === 6, 'sam: none of them ever goes to Sam');
  ok(res.people.pricey === balks.filter((p) => p.reason === 'pricey').length && res.people.pricey >= went.size && res.cups === 0 && cap.of('sale').length === 0, 'sam: everyone you turned away is still counted: ' + JSON.stringify(res.people));
  ok(res.sam.cups === cap.of('sam:sale').reduce((a, p) => a + p.qty, 0) && res.sam.cups >= 5 && cap.of('sam:sale').filter((p) => !p.own).length <= went.size, 'sam: his cups are his sales: ' + res.sam.cups);
  ok(cap.of('review').length === 0 && cap.of('tip:drop').length === 0 && cap.of('regular:new').length === 0 && res.tips === 0, 'sam: his customers leave you no review, tip or regular');
  cap.stop();
}

/* choice: a clearly better stand loses nobody; a worse and dearer one loses some, never past the cap, and fewer after lost Showdowns */
{
  let cap = capture(['sam:queue', 'customer:join']);
  samOpen(8140, 8, 'street', 1, { setup: (st) => { st.reputation = 5; } });
  playOut();
  ok(whyCount(cap, 'choice') === 0 && cap.of('customer:join').length >= 20, 'sam choice: a better stand at a fair price loses nobody by choice (' + cap.of('customer:join').length + ' joined your line)');
  cap.stop();
  const poor = (ease, each) => {
    const c = capture(['sam:queue', 'customer:join']);
    samOpen(8141, 9, 'carnival', 3.5, { setup: (st) => { st.reputation = 3; Sim.setRecipe('lemons', 1); Sim.setRecipe('sugar', 10); st.sam.ease = ease; st.sam.week.you = 90000; } });
    playOut(each);
    c.stop();
    return { choice: whyCount(c, 'choice'), joins: c.of('customer:join').length };
  };
  const full = poor(0), eased = poor(SAM.easeMax), pull = SAM.tiers[LAST_LOC].pull;
  ok(full.choice >= 4 && full.choice / (full.choice + full.joins) <= pull + 0.08, 'sam choice: a worse and dearer stand loses some, inside his cap of ' + pull + ': ' + JSON.stringify(full));
  ok(eased.choice < full.choice, 'sam choice: after ' + SAM.easeMax + ' lost Showdowns he pulls fewer: ' + full.choice + ' -> ' + eased.choice);
  const belled = poor(0, () => { if (SS.state.today.bell.cd <= 0) Sim.ringBell(); });
  ok(belled.joins > 0, 'sam choice: ringing all day still sells (and nobody is taken while it rings: checked on every sam:queue)');
  // the mascot doubles his cap for as long as it dances (never past shareMax)
  const mascot = poor(0, holdTrick('mascot'));
  ok(mascot.choice > full.choice && mascot.choice / (mascot.choice + mascot.joins) <= SAM.shareMax + 0.05, 'sam stunt: the mascot pulls more walkers, inside shareMax: ' + JSON.stringify([full, mascot]));
}

/* his counter: one customer at a time, tier.cap in a full day at most, slower after a lost Showdown, faster on his sale day */
{
  const pourTime = (ease, sale) => {
    const td = samOpen(8150, 8, 'carnival', 20, { setup: (st) => { st.sam.ease = ease; st.sam.week.you = 90000; if (sale) st.event = { id: 'rival', title: SAM.sale.title, desc: SAM.sale.desc, icon: 'tag', known: true, sam: true }; } });
    const S = td.sam, times = [];
    let t0 = -1;
    for (let i = 0; i < 1500 && times.length < 6; i++) {
      const was = !!S.serving, n = S.served;
      Sim.update(1 / 60);
      ok(S.queue.length <= SAM.queueMax, 'sam: his line never passes ' + SAM.queueMax);
      if (!was && S.serving) t0 = td.clock;
      if (S.served > n && t0 >= 0) { times.push(td.clock - t0); t0 = S.serving ? td.clock : -1; }
    }
    ok(S.sale === !!sale, 'sam: today.sam.sale follows the rival news day');
    Sim.closeEarly();
    return avg(times);
  };
  const T = SAM.tiers[LAST_LOC], base = SS.DAY_LENGTH / T.cap, p0 = pourTime(0), p2 = pourTime(2), ps = pourTime(0, true);
  ok(Math.abs(p0 - base) < 0.04 && Math.abs(p2 - base / (1 - 2 * SAM.ease.cap)) < 0.05 && Math.abs(ps - base / SAM.sale.trade) < 0.04, 'sam: he pours one customer in ' + base.toFixed(2) + ' s, slower after losses, faster on his sale day: ' + [p0, p2, ps].map((x) => x.toFixed(2)));
  // a whole day with the street at his door: never more than his capacity, and at closing time his line walks off
  const td = samOpen(8151, 8, 'carnival', 20), S = td.sam, cap = capture(['sam:queue', 'sam:sale']);
  let last = null;
  const res = playOut((t) => { last = { sales: cap.of('sam:sale').length, went: cap.of('sam:queue').length, line: t.sam.queue.length, clock: t.clock }; });
  ok(res.sam.cups >= 15 && S.served >= 15 && S.served <= T.cap && S.served === cap.of('sam:sale').filter((p) => !p.own).length && res.people.pricey > cap.of('sam:queue').length, 'sam: a full day at his door stays inside his capacity of ' + T.cap + ': ' + S.served + ' customers, ' + res.sam.cups + ' cups');
  ok(last.line > 0 && last.clock < SS.DAY_LENGTH && cap.of('sam:sale').length <= last.sales + 1 && cap.of('sam:queue').length <= last.went + 1 && S.shut && S.queue.length === 0 && S.serving === null && td.clock < SS.DAY_LENGTH + 0.2,
    'sam: when you close he closes: his line of ' + last.line + ' walks off and the day does not wait for it: ' + JSON.stringify([last, td.clock, S.shut, S.queue]));
  cap.stop();
}

/* his own trade: people who never looked at your stand. Fixed at opening by the spot, the weather and the rematch ease; it comes
 * evenly with the clock, stops when you close, and never touches your own day. It is what makes the Showdown a contest. */
{
  ok(deq(SAM.tiers.map((t) => t.par), [24, 36, 60, 64, 98]) && deq(SAM.tiers.map((t) => t.stunt), [0, 5, 5, 5, 8]) && deq(SAM.own, [0.9, 1.1]) && SAM.ease.cap === 0.15, 'sam own: par, stunt cups, the day\'s luck and the ease step are the ruling\'s numbers');
  const opening = (seed, day, loc, ease) => {
    const st = samMorning(seed, day, loc);
    st.sam.ease = ease; wellRun(st, null, 1);
    ok(Sim.startDay().ok, 'sam own: the day should start');
    const S = st.today.sam, wx = D.weather[st.weather.type], out = { own: S.own, sold: S.ownSold, base: SAM.tiers[S.tier].par * wx.traffic * (0.5 + 0.5 * wx.thirst), wx: st.weather.type };
    checkState('sam own: opening'); Sim.closeEarly();
    return out;
  };
  const tot = [0, 0], skies = new Set();
  D.locations.forEach((loc) => {
    for (let k = 0; k < 10; k++) {
      const a = opening(8400 + k, 7 + k, loc.id, 0), b = opening(8400 + k, 7 + k, loc.id, 0), eased = [1, 2].map((e) => opening(8400 + k, 7 + k, loc.id, e).own);
      skies.add(a.wx);
      ok(a.own === b.own && a.sold === 0 && a.own >= 1 && a.own >= Math.floor(a.base * SAM.own[0]) && a.own <= Math.ceil(a.base * SAM.own[1]), 'sam own: ' + loc.id + ' on a ' + a.wx + ' day: ' + a.own + ' cups against ' + a.base.toFixed(1) + ' for the spot and weather, the same on a replay (' + b.own + ')');
      // the same morning after lost Showdowns: 15% less a step on the same roll, and none at all at the top step
      ok(eased[1] === 0 && eased[0] <= a.own && Math.abs(eased[0] - a.own * (1 - SAM.ease.cap)) <= 1, 'sam own: ' + loc.id + ': each lost Showdown takes ' + SAM.ease.cap + ' off his own trade, the top step all of it: ' + [a.own].concat(eased));
      tot[0] += a.own; tot[1] += eased[0];
    }
  });
  ok(skies.size >= 3 && Math.abs(tot[1] / tot[0] - 0.85) < 0.01, 'sam own: over ' + skies.size + ' kinds of weather a loss makes the rematch easier: ' + tot.join(' -> ') + ' cups');
  // a whole day: one cup at a time with the clock, all of it by closing time, announced with no customer of yours in it
  const fullDay = (par) => {
    const T = SAM.tiers[2], keep = T.par;
    T.par = par;
    try {
      const td = samOpen(8410, 8, 'beach', 2.5), S = td.sam, cap = capture(['sam:sale', 'sam:queue', 'sale', 'customer:join', 'customer:balk', 'tip:drop', 'review']);
      const res = playOut((t) => ok(t.sam.ownSold === Math.floor(t.sam.own * t.t + 1e-9), 'sam own: it comes evenly with the clock: ' + t.sam.ownSold + ' of ' + t.sam.own + ' at ' + t.t.toFixed(3)));
      cap.stop();
      const sales = cap.of('sam:sale'), mine = plain(res);
      delete mine.sam;
      return { S, res, mine, own: sales.filter((p) => p.own), line: sales.filter((p) => !p.own), n: ['sam:queue', 'sale', 'customer:join', 'customer:balk', 'tip:drop', 'review'].map((k) => cap.of(k).length) };
    } finally { T.par = keep; }
  };
  const withOwn = fullDay(SAM.tiers[2].par), without = fullDay(0), qty = (a) => a.reduce((n, p) => n + p.qty, 0);
  ok(withOwn.S.own >= 20 && withOwn.S.ownSold === withOwn.S.own && qty(withOwn.own) === withOwn.S.own && withOwn.own.every((p) => p.c === null && p.qty === 1) && withOwn.S.stuntCups === 0,
    'sam own: a full day at the beach brings him all ' + withOwn.S.own + ' cups of his own, every one announced');
  ok(withOwn.res.sam.cups === withOwn.S.own + qty(withOwn.line) && withOwn.line.length === withOwn.S.served && withOwn.line.length >= 1, 'sam own: his cups are his line plus his own trade: ' + withOwn.res.sam.cups + ' = ' + qty(withOwn.line) + ' + ' + withOwn.S.own);
  ok(without.S.own === 0 && without.own.length === 0 && without.res.sam.cups === qty(without.line) && without.res.sam.cups === withOwn.res.sam.cups - withOwn.S.own, 'sam own: without it he has only the people you turn away: ' + without.res.sam.cups);
  ok(deq(withOwn.mine, without.mine) && deq(withOwn.n, without.n) && withOwn.res.cups >= 20, 'sam own: it never touches your stand: the same day with and without it, to the cent: ' + JSON.stringify([withOwn.n, without.n]));
  // closing early stops it where the clock stood
  const td = samOpen(8410, 8, 'beach', 2.5), S = td.sam;
  until(() => td.t >= 0.4, 4000);
  const sold = S.ownSold;
  Sim.closeEarly();
  ok(sold === Math.floor(S.own * td.t + 1e-9) && sold > 0 && sold < S.own * 0.45 && S.ownSold === sold && SS.state.lastResult.sam.cups === S.cups && S.cups === sold + S.served, 'sam own: it stops when you close: ' + sold + ' of ' + S.own + ' cups by ' + td.t.toFixed(2) + ' of the day');
}

/* his line: a place is kept from the moment they turn to him, and someone still walking over from far off lets a nearer walker in ahead */
{
  const td = samOpen(8152, 8, 'carnival', 4.5), S = td.sam;
  let jumps = 0, n = 0;
  const off = SS.on('sam:queue', (p) => {
    const j = S.queue.indexOf(p.c.id), d = (c) => Math.abs(c.x - SS.W.SAM_SERVE_X), at = (id) => td.customers.find((c) => c.id === id);
    n++; if (j < S.queue.length - 1) jumps++;
    ok(S.queue.slice(j + 1).every((id) => d(at(id)) > d(p.c)) && (!S.serving || j > 0), 'sam line: a newcomer only goes ahead of people who are further away, never ahead of the one being served');
    ok(j === 0 || d(at(S.queue[j - 1])) <= d(p.c) || Math.abs(at(S.queue[j - 1]).x - (SS.W.SAM_SERVE_X + (j - 1) * SS.W.SAM_GAP)) <= 1, 'sam line: nobody nearer is left behind someone still walking');
  });
  playOut(); SS.off('sam:queue', off);
  ok(n >= 15 && jumps >= 1, 'sam line: ' + n + ' customers, ' + jumps + ' let in ahead of a far walker');
}

/* stunts: seeded, newest trick first, one at a time with everything else on the street, and your bell ends one */
{
  D.locations.forEach((loc, tier) => {
    const want = samKnows(tier).reverse().slice(0, SAM.stunts.max);
    for (let k = 0; k < 12; k++) {
      const plan = () => { const st = samMorning(8200 + k, 7 + (k % 5), loc.id); wellRun(st, null, 1); Sim.startDay(); const p = plain(st.today.sam.stunts); checkState('sam stunt plan'); Sim.closeEarly(); return p; };
      const a = plan(), b = plan();
      ok(deq(a, b) && deq(a.map((s) => s.id), want), 'sam stunts: ' + loc.id + ' has ' + want.join(', ') + ' in that order, the same on a replay: ' + JSON.stringify(a));
    }
  });
  let td = samOpen(8210, 8, 'park', 20), S = td.sam, cap = capture(['sam:trick', 'sam:mood', 'snatcher:warn']);
  S.stunts = [{ at: td.clock + 1, id: 'mascot' }];
  let took = until(() => !!S.trick, 200);
  ok(Math.abs(took - 1) < 0.08 && deq(cap.of('sam:trick'), [{ id: 'mascot', on: true, len: SAM.tricks.mascot.len }]) && S.stunts.length === 0 && Sim.samInfo().doing === 'stunt' && Sim.samInfo().trick.id === 'mascot', 'sam stunt: it starts on time on a free street: ' + took);
  Sim.setHold(true);
  const left = S.trick.left; tickN(60);
  ok(S.trick && S.trick.left === left, 'sam stunt: a menu over the street freezes it');
  Sim.setHold(false);
  setPot(50); send('raccoon'); tickN(30);
  ok(curSnatch() === null && cap.of('snatcher:warn').length === 0, 'sam stunt: no Snatcher comes while it runs');
  ok(Sim.ringBell() && S.trick === null && deq(cap.of('sam:trick')[1], { id: 'mascot', on: false, by: 'bell' }) && S.mood === 'shocked' && cap.of('sam:mood').slice(-1)[0].mood === 'shocked', 'sam stunt: your bell ends it and shocks him: ' + JSON.stringify(cap.of('sam:trick')));
  tickN(3);
  ok(curSnatch() !== null, 'sam stunt: the Snatcher comes once the street is free again');
  S.stunts = [{ at: td.clock, id: 'mascot' }];
  took = until(() => S.stunts.length === 0, 400);
  ok(Math.abs(took - SAM.stunts.late) < 0.1 && S.trick === null && cap.of('sam:trick').length === 2 && curSnatch() !== null, 'sam stunt: one that cannot start within ' + SAM.stunts.late + ' s (a Snatcher has the street) is dropped: ' + took);
  Sim.tapSnatcher(); until(snGone, 200);
  Sim.setHold(true);
  S.stunts = [{ at: td.clock, id: 'mascot' }]; tickN(30);
  ok(S.trick === null && S.stunts.length === 1, 'sam stunt: none starts under a menu');
  Sim.setHold(false); tickN(2);
  ok(!!S.trick, 'sam stunt: it starts when the menu closes (inside its ' + SAM.stunts.late + ' s)');
  took = until(() => !S.trick, 600);
  ok(Math.abs(took - SAM.tricks.mascot.len) < 0.1 && deq(cap.of('sam:trick').slice(-1)[0], { id: 'mascot', on: false, by: 'time' }), 'sam stunt: left alone it runs its ' + SAM.tricks.mascot.len + ' s: ' + took);
  S.stunts = [{ at: td.clock, id: 'mascot' }]; tickN(2);
  const order = capture(['sam:trick', 'tips:bank']);
  Sim.closeEarly();
  ok(deq(order.all().map((e) => e[0]), ['sam:trick', 'tips:bank']) && order.of('sam:trick')[0].by === 'close', 'sam stunt: closing ends it, before the pot is banked');
  order.stop(); cap.stop();
  // the golden bell takes the street: a running stunt ends, and none starts while it is ready
  td = samOpen(8211, 8, 'park', 20, { parade: true }); S = td.sam; cap = capture(['sam:trick', 'parade:ready', 'sam:mood']);
  td.parade.state = 'later'; td.parade.at = td.clock + 3; td.parade.until = td.clock + 3 + PA.ready;
  S.stunts = [{ at: td.clock + 0.5, id: 'mascot' }, { at: td.clock + 4, id: 'mascot' }];
  until(() => cap.of('parade:ready').length === 1, 400);
  ok(deq(cap.of('sam:trick').map((p) => p.by || 'on'), ['on', 'parade']) && S.trick === null, 'sam stunt: a golden bell that turns ready ends it: ' + JSON.stringify(cap.of('sam:trick')));
  until(() => S.stunts.length === 0, 400);
  ok(cap.of('sam:trick').length === 2 && td.parade.state === 'ready', 'sam stunt: none starts while the bell is gold');
  ok(Sim.ringBell() && td.parade.state === 'on' && S.mood === 'shocked', 'sam: a parade starting shocks him');
  cap.stop(); Sim.closeEarly();
  // flash sale: his sign drops to 70% for the length of the stunt, and that is what his customers pay
  td = samOpen(8212, 8, 'beach', 20); S = td.sam; cap = capture(['sam:trick', 'sam:sale', 'sam:price']);
  const list = S.price, cut = Math.max(0.05, r2(r05(list * SAM.tricks.sale.price)));
  S.stunts = [{ at: td.clock + 0.5, id: 'sale' }];
  until(() => !!S.trick, 100);
  ok(Sim.samInfo().price === cut && Sim.samInfo().list === list && cut < list, 'sam stunt: the flash sale cuts his sign from ' + list + ' to ' + cut);
  took = until(() => !S.trick, 600);
  ok(Math.abs(took - SAM.tricks.sale.len) < 0.1 && Sim.samInfo().price === list && cap.of('sam:price').length === 0, 'sam stunt: for ' + SAM.tricks.sale.len + ' s only, and his list price never moved: ' + took);
  cap.stop(); Sim.closeEarly();
  td = samOpen(8215, 8, 'carnival', 4.5); cap = capture(['sam:sale']);
  const cut2 = Math.max(0.05, r2(r05(td.sam.price * SAM.tricks.sale.price)));
  playOut(holdTrick('sale')); cap.stop();
  ok(cap.of('sam:sale').length >= 8 && cap.of('sam:sale').every((p) => p.price === cut2), 'sam stunt: while the sale runs his customers pay the sale price: ' + cap.of('sam:sale').length + ' at ' + cut2);
  // he never starts one while your bell is still ringing: it waits for the ringing to end (and is not dropped for that). Every stunt is
  // longer than the rest of the bell's cooldown, so a player who rings the moment the bell is ready answers every stunt in time.
  td = samOpen(8217, 8, 'carnival', 20); S = td.sam; cap = capture(['sam:trick']);
  ok(Sim.ringBell() && td.bell.active === Sim.TUNE.bellActive, 'sam stunt: your bell is ringing');
  S.stunts = [{ at: td.clock + 0.5, id: 'jingle' }];
  took = until(() => !!S.trick, 400);
  ok(Math.abs(took - Sim.TUNE.bellActive) < 0.08 && td.bell.active === 0 && deq(cap.of('sam:trick'), [{ id: 'jingle', on: true, len: SAM.tricks.jingle.len }]), 'sam stunt: it waits until your bell has stopped ringing: ' + took);
  took = until(() => td.bell.cd <= 0, 600);
  ok(took >= 0 && !!S.trick && S.trick.left > 0 && Sim.ringBell() && S.trick === null && cap.of('sam:trick')[1].by === 'bell' && S.stuntCups === 0, 'sam stunt: and the bell is ready again before the stunt is over: ' + took);
  ok(Math.min(...SAM_TRICKS.map((id) => SAM.tricks[id].len)) > Sim.TUNE.bellCd - Sim.TUNE.bellActive && Sim.TUNE.bellActive < SAM.stunts.late, 'sam stunt: the shortest stunt outlasts the bell\'s cooldown, and the ringing is shorter than a stunt may wait');
  cap.stop(); Sim.closeEarly();
  // a stunt nobody answers pays off: the crowd it drew buys from him (5 cups, 8 at the carnival, fewer after lost Showdowns).
  // Your bell, a golden bell or closing time cancels that: the bell is worth ringing.
  const stuntPay = (loc, id, ease, end) => {
    const t = samOpen(8216, 8, loc, 20, { parade: end === 'parade', setup: (st) => { st.sam.ease = ease; st.sam.week.you = 90000; } }), Z = t.sam, c = capture(['sam:sale', 'sam:trick']);
    Z.own = 0;                                                           // no other trade of his today: every own sale below is the stunt's
    if (end === 'parade' && ok(!!t.parade, 'sam stunt: this day should have a golden bell')) { t.parade.state = 'later'; t.parade.at = t.clock + 4; t.parade.until = t.clock + 4 + PA.ready; }
    Z.stunts = [{ at: t.clock + 0.5, id }];
    until(() => !!Z.trick, 100);
    const before = Z.cups;
    if (end === 'bell') { tickN(60); Sim.ringBell(); } else if (end === 'close') { tickN(60); Sim.closeEarly(); } else until(() => !Z.trick, 900);
    if (SS.state.phase === 'day') { tickN(3); checkState('sam stunt: paid'); }
    c.stop();
    const own = c.of('sam:sale').filter((p) => p.own), line = c.of('sam:sale').filter((p) => !p.own).reduce((n, p) => n + p.qty, 0);
    if (SS.state.phase === 'day') Sim.closeEarly();
    ok(Z.cups === line + Z.stuntCups && SS.state.lastResult.sam.cups === Z.cups && before <= Z.cups, 'sam stunt: his cups are his line plus what the stunt brought: ' + JSON.stringify([Z.cups, line, Z.stuntCups]));
    return { by: c.of('sam:trick').slice(-1)[0].by, cups: Z.stuntCups, own: own.map((p) => [p.c, p.qty, p.price === Z.price]) };
  };
  [['park', 'mascot', 5], ['beach', 'sale', 5], ['downtown', 'sign', 5], ['carnival', 'jingle', 8]].forEach(([loc, id, n]) => {
    const paid = stuntPay(loc, id, 0, 'time');
    ok(SAM.tiers[D.locations.findIndex((l) => l.id === loc)].stunt === n && deq(paid, { by: 'time', cups: n, own: [[null, n, true]] }), 'sam stunt: ' + id + ' at the ' + loc + ', left alone, sells him ' + n + ' cups: ' + JSON.stringify(paid));
  });
  ['bell', 'parade', 'close'].forEach((end) => {
    const paid = stuntPay('carnival', 'jingle', 0, end);
    ok(deq(paid, { by: end, cups: 0, own: [] }), 'sam stunt: ended by ' + end + ' it sells him nothing: ' + JSON.stringify(paid));
  });
  ok(deq([1, 2].map((e) => stuntPay('carnival', 'jingle', e, 'time').cups), [7, 0]) && deq([1, 2].map((e) => stuntPay('park', 'mascot', e, 'time').cups), [4, 0]), 'sam stunt: after lost Showdowns a stunt pays less, and nothing while he takes it easy');
  // the arrow sign sends him nearly everyone you turn away; the jingle a few who were not thirsty for you (and only while it plays)
  const waits = (each) => {
    const c = capture(['sam:queue']);
    samOpen(8213, 8, 'carnival', 2.5, { setup: (st) => { st.reputation = 5; Object.assign(st.upgrades, { helper: 0, pitcher: 0, juicer: 0 }); } });
    playOut(each); c.stop();
    return { spill: whyCount(c, 'spill'), jingle: whyCount(c, 'jingle') };
  };
  const quiet = waits(), sign = waits(holdTrick('sign'));
  ok(quiet.spill > 0 && sign.spill > quiet.spill && quiet.jingle === 0 && sign.jingle === 0, 'sam stunt: the arrow sign fills his line faster: ' + JSON.stringify([quiet, sign]));
  cap = capture(['sam:queue']);
  samOpen(8214, 8, 'carnival', 2.5, { setup: (st) => { st.reputation = 1; } });
  playOut(holdTrick('jingle')); cap.stop();
  ok(whyCount(cap, 'jingle') >= 3 && cap.of('sam:queue').filter((p) => p.why === 'jingle').every((p) => p.c._cold === true && !(p.c._wtp > 0)), 'sam stunt: the jingle draws people who were not thirsty for you: ' + whyCount(cap, 'jingle'));
}

/* the Street Showdown: seven trading days, the sum of its days, a tie is yours, a win pays the prize, a loss eases the rematch */
{
  let st = samMorning(8300, SAM.firstDay);
  const cap = capture(['showdown:day', 'showdown:end', 'cash', 'sam:join']);
  const week = (rows) => rows.map((r) => samNight(r[0], r[1]));
  const prizeCash = () => cap.of('cash').filter((p) => p.reason === 'showdown');
  let you = 0, his = 0;
  const w1 = [[30, 10], [25, 12], [0, 15], [41, 3], [18, 18], [22, 9], [35, 20]];
  w1.forEach((r, i) => {
    const cash0 = SS.state.cash + 0, s = samNight(r[0], r[1]);
    you += r[0]; his += r[1];
    ok(deq(s.week, { n: 1, day: i + 1, you, sam: his }) && (i < 6) === (s.final === null) && deq(cap.of('showdown:day').slice(-1)[0], s.week), 'showdown: night ' + (i + 1) + ' is the sum of the days so far: ' + JSON.stringify(s));
    if (i === 2) { Sim.nextDay(); roundTrip('showdown: mid-week'); ok(deq(SS.state.sam.week, { n: 1, days: 3, you, sam: his, top: 0 }), 'showdown: a reload keeps the week: ' + JSON.stringify(SS.state.sam.week)); }
    if (i < 6) ok(cap.of('showdown:end').length === 0 && prizeCash().length === 0 && SS.state.sam.week.days === i + 1, 'showdown: nothing is settled before night ' + SAM.week);
    else {
      const prize = SAM.tiers[0].prize, res = SS.state.lastResult;
      ok(deq(s.final, { winner: 'you', you, sam: his, wins: 1, losses: 0, joined: false, prize }) && deq(cap.of('showdown:end'), [{ n: 1, winner: 'you', you, sam: his, wins: 1, losses: 0, prize }]), 'showdown: the week is yours: ' + JSON.stringify(s.final));
      ok(deq(prizeCash(), [{ amount: SS.state.cash, delta: prize, reason: 'showdown' }]) && res.cashAfter === SS.state.cash && isResult(res) === '' && res.profit <= 0, 'showdown: the prize is paid once, in cash, outside the day\'s profit: ' + JSON.stringify([prizeCash(), res.profit]));
      ok(cash0 > 0 && deq(SS.state.sam, { met: true, joined: false, wins: 1, losses: 0, trophy: 'you', ease: 0, week: { n: 2, days: 0, you: 0, sam: 0, top: 0 } }), 'showdown: you hold the trophy and a new week starts: ' + JSON.stringify(SS.state.sam));
    }
  });
  ok(Sim.samInfo().mood === 'sulking' && Sim.samInfo().trophy === 'you' && Sim.samInfo().wins === 1, 'showdown: at 0-0 the trophy decides his mood (yours: sulking)');
  roundTrip('showdown: the morning... results after a win');
  let s = week([[10, 10], [10, 10], [10, 10], [10, 10], [10, 10], [10, 10], [10, 10]])[6];
  ok(s.final.winner === 'you' && s.final.you === 70 && s.final.sam === 70 && SS.state.sam.wins === 2 && prizeCash().length === 2, 'showdown: a tie is yours');
  // a week in which nobody sold a cup is no contest: no trophy, prize, win, loss or ease changes hands
  const zeros = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
  s = week(zeros)[6];
  ok(deq(s.final, { winner: 'none', you: 0, sam: 0, wins: 2, losses: 0, joined: false, prize: 0 }) && deq(cap.of('showdown:end').slice(-1)[0], { n: 3, winner: 'none', you: 0, sam: 0, wins: 2, losses: 0, prize: 0 }) && prizeCash().length === 2 &&
    deq(plain(SS.state.sam), { met: true, joined: false, wins: 2, losses: 0, trophy: 'you', ease: 0, week: { n: 4, days: 0, you: 0, sam: 0, top: 0 } }), 'showdown: a 0-0 week is no contest, and a new week starts: ' + JSON.stringify([s.final, SS.state.sam]));
  roundTrip('showdown: no contest');
  ok(SS.state.lastResult.sam.final.winner === 'none' && Sim.samInfo().mood === 'sulking' && Sim.samInfo().trophy === 'you', 'showdown: the no-contest night survives a reload, and the trophy stays where it was');
  s = week([[0, 0], [0, 0], [0, 1], [0, 0], [0, 0], [0, 0], [0, 0]])[6];
  ok(s.final.winner === 'sam' && s.final.prize === 0 && prizeCash().length === 2 && deq(plain(SS.state.sam), { met: true, joined: false, wins: 2, losses: 1, trophy: 'sam', ease: 1, week: { n: 5, days: 0, you: 0, sam: 0, top: 0 } }),
    'showdown: he sold one cup and you none: his week, and a loss eases the rematch: ' + JSON.stringify(SS.state.sam));
  ok(Sim.samInfo().mood === 'smug', 'showdown: he holds the trophy at 0-0: smug');
  const lose = [[5, 9], [5, 9], [5, 9], [5, 9], [5, 9], [5, 9], [5, 9]], win = [[9, 5], [9, 5], [9, 5], [9, 5], [9, 5], [9, 5], [9, 5]];
  ok(SAM.easeMax === 2, 'showdown: the ruling is two lost weeks in a row at most, so the second loss must reach the top ease step: easeMax ' + SAM.easeMax);
  week(lose); ok(SS.state.sam.ease === 2 && SS.state.sam.losses === 2, 'showdown: a second loss, ease 2, the top step');
  week(lose); ok(SS.state.sam.ease === 2 && SS.state.sam.losses === 3, 'showdown: a third loss (scripted: in play he would be taking it easy) stays at ease 2');
  week(lose); ok(SS.state.sam.ease === SAM.easeMax && SS.state.sam.losses === 4, 'showdown: ease never passes ' + SAM.easeMax);
  week(zeros); ok(SS.state.sam.ease === SAM.easeMax && SS.state.sam.losses === 4 && SS.state.sam.wins === 2 && SS.state.sam.trophy === 'sam', 'showdown: no contest leaves the ease and his trophy alone too');
  Sim.nextDay(); roundTrip('showdown: eased');
  s = week(win)[6];
  ok(s.final.winner === 'you' && SS.state.sam.ease === SAM.easeMax - 1 && SS.state.sam.trophy === 'you' && cap.of('sam:join').length === 0, 'showdown: a win brings him back one step, not to full strength (and nobody joins on Maple Street): ' + JSON.stringify(SS.state.sam));
  const back = [0, 1, 2].map(() => { week(win); return SS.state.sam.ease; });
  ok(deq(back, [0, 0, 0]) && SS.state.sam.wins === 6, 'showdown: one step a win, down to full strength and no further: ' + back);
  ok(deq(cap.of('showdown:end').map((p) => p.winner), ['you', 'you', 'none', 'sam', 'sam', 'sam', 'sam', 'none', 'you', 'you', 'you', 'you']) && cap.of('showdown:day').length === 12 * SAM.week && SS.state.sam.week.n === 13, 'showdown: twelve weeks of seven trading days');
  // moods from the board, in the morning
  Sim.nextDay(); st = SS.state;
  const moodAt = (y, h, trophy) => { st.sam.week.you = y; st.sam.week.sam = h; st.sam.week.days = y || h ? 2 : 0; st.sam.trophy = trophy; return Sim.samInfo().mood; };
  ok(moodAt(50, 60, 'you') === 'smug' && moodAt(100, 90, 'sam') === 'sour' && moodAt(100, 80, 'sam') === 'sour' && moodAt(100, 79, 'sam') === 'sulking' && moodAt(0, 0, null) === 'sour' && moodAt(0, 0, 'sam') === 'smug' && moodAt(0, 0, 'you') === 'sulking',
    'sam moods: smug when he leads, sulking when you lead by more than a fifth, sour in between');
  cap.stop();
}

/* taking it easy: after easeMax losses in a row he only serves while he is behind you, so a week with one cup sold is yours */
{
  const day = (you, his) => {
    const td = samOpen(8310, 8, 'carnival', 20, { setup: (st) => { st.sam.ease = SAM.easeMax; st.sam.losses = SAM.easeMax; st.sam.trophy = 'sam'; st.sam.week = { n: 4, days: 3, you, sam: his, top: 3 }; } });
    const cap = capture(['sam:queue']), seen = { resting: 0, ahead: 0 };
    const res = playOut((t) => { const i = Sim.samInfo(); if (i.resting) { seen.resting++; ok(i.doing === 'resting' || i.doing === 'pouring' || i.doing === 'packing', 'sam: resting shows in what he is doing: ' + i.doing); } if (i.week.sam > i.week.you) seen.ahead++; });
    cap.stop();
    return { res, went: cap.of('sam:queue').length, seen, td };
  };
  let r = day(0, 0);
  ok(r.went === 0 && r.res.sam.cups === 0 && r.seen.resting > 1000 && r.res.people.pricey > 50, 'sam easy: level with you at 0-0 he serves nobody, whatever you turn away: ' + JSON.stringify([r.went, r.res.people.pricey]));
  r = day(12, 4);
  ok(r.went > 0 && r.res.sam.week.sam <= 12 && r.res.sam.week.sam >= 9 && r.seen.ahead === 0, 'sam easy: he serves while he is behind and stops before he would pass you: ' + JSON.stringify(r.res.sam.week));
  r = day(3, 40);
  ok(r.went === 0 && r.res.sam.cups === 0, 'sam easy: already ahead, he takes the day off');
  // and with one step less he does not hold back
  const td = samOpen(8310, 8, 'carnival', 20, { setup: (st) => { st.sam.ease = SAM.easeMax - 1; st.sam.week = { n: 3, days: 3, you: 0, sam: 0, top: 3 }; } });
  const res = playOut();
  ok(res.sam.cups > 10 && td.sam.cups === res.sam.cups, 'sam easy: one loss fewer and he sells as usual: ' + res.sam.cups);
}

/* he joins: a won Showdown played all week at the last location; then no rival stand and a faster counter */
{
  const top = D.locations[LAST_LOC].id;
  const lastNight = (seed, loc, wkTop, you, his) => {
    const st = samMorning(seed, 30, loc);
    st.sam.wins = 3; st.sam.trophy = 'you'; st.sam.week = { n: 4, days: SAM.week - 1, you: 600, sam: 300, top: wkTop };
    return samNight(you, his);
  };
  const cap = capture(['sam:join', 'showdown:end', 'sam:arrive']);
  ok(!lastNight(8320, 'street', 0, 50, 10).final.joined && !SS.state.sam.joined, 'sam join: a win on Maple Street is only a win');
  ok(!lastNight(8321, top, SAM.week - 2, 50, 10).final.joined && SS.state.sam.wins === 4, 'sam join: a week with one day away from the ' + top + ' is only a win');
  ok(!lastNight(8322, top, SAM.week - 1, 50, 500).final.joined && SS.state.sam.trophy === 'sam', 'sam join: a lost week at the ' + top + ' is a loss');
  ok(cap.of('sam:join').length === 0, 'sam join: not yet');
  const s = lastNight(8323, top, SAM.week - 1, 50, 10), st = SS.state;
  ok(s.final.joined && s.final.winner === 'you' && s.final.prize === SAM.tiers[LAST_LOC].prize && cap.of('sam:join').length === 1 && deq(plain(st.sam), { met: true, joined: true, wins: 4, losses: 0, trophy: 'you', ease: 0, week: { n: 5, days: 0, you: 0, sam: 0, top: 0 } }),
    'sam join: the whole week at the ' + top + ', and won: he is your partner: ' + JSON.stringify(st.sam));
  const info = Sim.samInfo(), T = Sim.TUNE;
  ok(!info.present && info.joined && info.mood === 'happy' && info.doing === 'helping' && info.price === 0, 'sam join: samInfo says so: ' + JSON.stringify(info));
  ok(Sim.serveTime() === T.serve / (1 + T.helper * st.upgrades.helper + SAM.helper) && st.upgrades.helper > 0 && st.franchise.perks.crew === 0, 'sam join: his hands are added to the helper\'s: ' + Sim.serveTime());
  roundTrip('sam join: results');
  Sim.nextDay(); roundTrip('sam join: the morning after');
  ok(SS.state.sam.joined && !Sim.samInfo().present, 'sam join: saved');
  const ev = capture(['sam:queue', 'sam:sale', 'sam:mood', 'sam:trick', 'showdown:day', 'showdown:end']);
  wellRun(SS.state, null, 20);
  const res = (() => { ok(Sim.startDay().ok && SS.state.today.sam === null, 'sam join: no rival stand the next day'); return playOut(); })();
  ok(res.sam === null && ev.all().length === 0 && res.people.pricey >= 5, 'sam join: nobody you turn away has a Sam to go to, and there is no more Showdown: ' + JSON.stringify([res.sam, ev.all().map((e) => e[0]), res.people]));
  ev.stop();
  ok(cap.of('sam:join').length === 1 && cap.of('sam:arrive').length === 4, 'sam join: once, and he does not arrive again: ' + cap.of('sam:arrive').length);
  cap.stop();
  // days at the last location are what the week counts
  samMorning(8324, 12, top);
  samNight(5, 1); ok(SS.state.sam.week.top === 1, 'sam join: a day at the ' + top + ' counts');
  Sim.nextDay(); SS.state.location = 'beach'; SS.state.unlockedLocations.push('beach');
  samNight(5, 1); ok(SS.state.sam.week.top === 1 && SS.state.sam.week.days === 2 && SS.state.lastResult.sam.tier === 2, 'sam join: a day at the beach does not, and he followed you there');
}

/* franchising: a fresh rivalry in the new town, whatever the old one was (the dog still comes along) */
{
  [false, true].forEach((joined) => {
    const st = samMorning(8330, 31, 'carnival');
    st.sam = { met: true, joined, wins: 5, losses: 2, trophy: joined ? 'you' : 'sam', ease: joined ? 0 : 2, week: { n: 8, days: joined ? 0 : 4, you: joined ? 0 : 300, sam: joined ? 0 : 280, top: joined ? 0 : 4 } };
    st.dog = { name: 'Pip', train: 2, days: 9, saves: 1 };
    reachMogul();
    ok(SS.state.milestonesDone.includes('mogul') && (joined ? SS.state.lastResult.sam === null : SS.state.lastResult.sam.week.day === 5), 'sam franchise: the last day of the old town was played ' + (joined ? 'with his help' : 'against him'));
    const cap = capture(['sam:arrive']), fr = Sim.franchise(8331);
    ok(fr.ok && deq(SS.state.sam, SAM_FRESH) && SS.state.dog.name === 'Pip' && SS.state.dog.train === 2 && SS.state.day === 1, 'sam franchise: a new town is a fresh rivalry (joined before: ' + joined + '): ' + JSON.stringify(SS.state.sam));
    const info = Sim.samInfo(), T = Sim.TUNE;
    ok(!info.present && !info.joined && info.arrives === SAM.firstDay && info.trophy === null && Sim.serveTime() === T.serve / (1 + T.helper * SS.state.upgrades.helper) / (1 + D.byId(D.perks, 'crew').per * SS.state.franchise.perks.crew),
      'sam franchise: he is away until day ' + SAM.firstDay + ' and no longer at your counter');
    checkState('sam franchise'); roundTrip('sam franchise');
    for (let d = 1; d < SAM.firstDay; d++) { samNight(3, 0); ok(SS.state.lastResult.sam === null, 'sam franchise: no rival on day ' + d + ' of the new town'); }
    Sim.nextDay();
    ok(cap.of('sam:arrive').length === 1 && SS.state.day === SAM.firstDay && Sim.samInfo().present, 'sam franchise: he turns up again on day ' + SAM.firstDay);
    cap.stop();
  });
}

/* the 'rival' news day is his Big Sale while he is on the street: same id, his title; before him it is the plain event */
{
  const find = (day) => { for (let seed = 9000; seed < 9800; seed++) { const st = morningOf(seed, day); if (st.event && st.event.id === 'rival') return seed; } return -1; };
  const late = find(9), early = find(4), base = D.byId(D.events, 'rival');
  if (ok(late > 0 && early > 0, 'sam sale: a rival news day exists on day 9 and on day 4 among 800 seeds')) {
    const cap = capture(['event:trigger']);
    let st = morningOf(late, 9);
    ok(deq(st.event, { id: 'rival', title: SAM.sale.title, desc: SAM.sale.desc, icon: base.icon, known: true, sam: true }) && cap.of('event:trigger').slice(-1)[0].title === SAM.sale.title && Sim.samInfo().sale,
      'sam sale: with Sam on the street the news is his Big Sale: ' + JSON.stringify(st.event));
    roundTrip('sam sale: morning');
    ok(SS.state.event.sam === true && SS.state.event.title === SAM.sale.title, 'sam sale: a reload keeps the headline');
    wellRun(SS.state, null, 1);
    Sim.startDay();
    ok(SS.state.today.sam.sale === true && Sim.samInfo().sale, 'sam sale: his stand knows');
    const res = playOut();
    ok(res.event.sam === true && res.event.id === 'rival', 'sam sale: the result names it too');
    Sim.nextDay(); roundTrip('sam sale: the morning after');
    const keep = SAM.firstDay;
    SAM.firstDay = Infinity;
    try { st = morningOf(late, 9); ok(deq(st.event, { id: base.id, title: base.title, desc: base.desc, icon: base.icon, known: base.known }), 'sam sale: the same morning without him is the plain rival stand, so the news pool never moved: ' + JSON.stringify(st.event)); } finally { SAM.firstDay = keep; }
    st = morningOf(early, 4);
    ok(st.event.title === base.title && st.event.sam === undefined && !Sim.samInfo().sale, 'sam sale: before he arrives it is the plain rival stand');
    cap.stop();
  }
}

/* moods during a day: on change only, and Mom's bags reopening a sold-out stand startle him */
{
  const td = samOpen(8340, 8, 'park', 20), S = td.sam, cap = capture(['sam:mood', 'sam:sale']);
  ok(S.mood === 'sour', 'sam moods: a level week: sour');
  until(() => cap.of('sam:sale').length >= 1, 2500);
  ok(S.mood === 'smug' && deq(cap.of('sam:mood'), [{ mood: 'smug' }]), 'sam moods: his first cup against none of yours and he is smug: ' + JSON.stringify([cap.of('sam:mood'), S.mood, S.cups, td.clock, td.sold]));
  td.soldOut = 'ice'; SS.state.stock.ice = 0;
  td.groceries = { at: td.clock + 0.2, eta: 0, done: false, items: { lemons: 0, sugar: 0, ice: 900, cups: 10 } };
  until(() => td.groceries.done, 100);
  ok(td.soldOut === null && S.mood === 'shocked', 'sam moods: Mom\'s bags reopen a sold-out stand and he did not see that coming: ' + S.mood + ' ' + td.soldOut);
  until(() => S.mood !== 'shocked', 400);
  ok(S.mood === 'smug' && cap.of('sam:mood').every((p, i, a) => !i || a[i - 1].mood !== p.mood), 'sam moods: then back to what the board says');
  cap.stop(); Sim.closeEarly();
}

/* every documented event fired at least once somewhere */
Object.keys(SPEC).forEach((name) => ok(seen[name] > 0, 'event "' + name + '" was never emitted'));

/* ---------------------------------------------------------------- *
 * Balance
 * ---------------------------------------------------------------- */
const col = (v, n) => String(v).padStart(n);
console.log('\nBalance after ' + DAYS + ' days (DAY_LENGTH ' + SS.DAY_LENGTH + 's)');
console.log('bot        seed   1st-up  park  beach  downtown  carnival  mogul   cash@' + DAYS + '  sales@' + DAYS + '   rep  bestCups  goals ch1 +ch2');
['naive', 'competent', 'greedy'].forEach((name) => games[name].forEach((g) => {
  const L = g.log.loc || {};
  console.log(name.padEnd(10) + col(g.seed, 5) + col((g.log.canAfford || '-') + '/' + (g.log.firstUpgrade || '-'), 8) + col(L.park || '-', 6) + col(L.beach || '-', 7) + col(L.downtown || '-', 10) +
    col(L.carnival || '-', 10) + col(g.log.mogul || '-', 7) + col(Math.round(g.cash), 10) + col(Math.round(g.lifetime), 10) + col(g.rep.toFixed(2), 6) + col(g.bestCups, 10) +
    col(g.done.filter((id) => !D.byId(D.milestones, id).chapter).length + '/' + CH1.length + ' +' + g.done.filter((id) => D.byId(D.milestones, id).chapter === 2).length, 10));
}));

games.naive.forEach((g) => {
  const first10 = avg(g.rows.slice(0, 10).map((r) => r.profit)), last = g.rows[g.rows.length - 1];
  ok(g.cash > D.startCash * 2, 'naive/' + g.seed + ': should stay solvent and grow (cash ' + g.cash + ')');
  ok(g.cash < 2500, 'naive/' + g.seed + ': grows too fast for someone who never changes anything (cash ' + g.cash + ')');
  ok(first10 > 0, 'naive/' + g.seed + ': the first ten days should turn a profit on average (' + first10.toFixed(1) + ')');
  ok(avg(g.rows.map((r) => r.cups)) >= 10, 'naive/' + g.seed + ': sells too little at $1.00 (' + avg(g.rows.map((r) => r.cups)).toFixed(1) + ' cups a day)');
  ok(last.loc === 'street', 'naive stays on Maple Street');
});
games.competent.forEach((g, i) => {
  const L = g.log.loc, tag = 'competent/' + g.seed + ': ';
  ok(g.log.canAfford !== null && g.log.canAfford <= 3, tag + 'first upgrade should be affordable by day 2-3 (got ' + g.log.canAfford + ')');
  // the starter goals pay about $27 in the first two days, on purpose: a competent player opens in the park a day or two sooner (day 3-4, was 5-6)
  ok(L.park >= 3 && L.park <= 10, tag + 'Meadow Park around day 3-9 (got ' + L.park + ')');
  // this bot rings the golden bell every day the moment it glows and serves every parade group (2-3 orders of 3-6 cups with a 25% bonus):
  // mogul comes 3-6 days sooner than without the parade (31-35), about what Rush hour did
  ok(g.log.mogul !== null && g.log.mogul >= 25 && g.log.mogul <= 58, tag + 'mogul around day 25-55 (got ' + g.log.mogul + ')');
  ok(L.beach > L.park && L.downtown > L.beach && L.carnival > L.downtown, tag + 'locations should unlock in order');
  CH1.filter((m) => m.kind !== 'itemKinds').forEach((m) => ok(g.done.includes(m.id), tag + 'milestone "' + m.id + '" was never reached'));      // chapter 2 is the post-game; the Full set has its own test
  ok(g.bestCups >= 120, tag + 'top-end throughput must allow 120+ cups (best ' + g.bestCups + ')');
  ok(g.cash > games.naive[i].cash * 3, tag + 'should far out-earn the naive bot');
});
games.greedy.forEach((g, i) => {
  ok(g.cups <= games.naive[i].cups * 0.05, 'greedy/' + g.seed + ': $5 lemonade on Maple Street should not sell (' + g.cups + ' cups vs ' + games.naive[i].cups + ')');
  ok(g.rows.filter((r) => r.top === 'pricey').length >= DAYS * 0.5, 'greedy/' + g.seed + ': the feedback should say it is too pricey');
});
/* a first run plays exactly as it did before franchising existed (numbers from commit 2027d10): no perks, chapter 2 locked until
 * mogul. The bots who never tap match for all 60 days; the competent bot matches up to mogul once perfect squeezes pour no free cups.
 * With the first-five-minutes features switched off (no golden bell, no gift, no scripted days, starter goals worth $0) nothing else moved. */
function withoutFive(fn) {
  const keep = [PA.firstDay, D.starter.grantDay, D.script.fairDay, D.script.groceriesDay, D.milestones.map((m) => m.reward)];
  PA.firstDay = Infinity; D.starter.grantDay = -1; D.script.fairDay = -1; D.script.groceriesDay = -1;
  D.milestones.forEach((m) => { if (m.starter) m.reward = 0; });
  const snatchFrom = SN.firstDay, samFrom = SAM.firstDay;
  SAM.firstDay = Infinity;                         // and no Sour Sam: he changes who walks up from day 6
  SN.firstDay = Infinity;                          // no Snatchers: the pot alone must leave every number where it was (tips reach cash at closing instead of coin by coin)
  try { return fn(); } finally {
    SN.firstDay = snatchFrom; SAM.firstDay = samFrom;
    [PA.firstDay, D.starter.grantDay, D.script.fairDay, D.script.groceriesDay] = keep;
    D.milestones.forEach((m, i) => { m.reward = keep[4][i]; });
  }
}
withoutFive(() => {
  const BASE = {   // [seed, cash@60, sales@60, rep, bestCups, cups]   competent: [seed, afford, 1st upgrade, park, beach, downtown, carnival, mogul, cash the night before, revenue to mogul]
    // the line is served after closing time and rain thins the crowd by temperature (the items and bell update): every day sells a few more cups
    naive: [[11, 1896.15, 2232.3, 4.33111660644849, 47, 1910], [2024, 1899.6, 2335.4, 4.533017574444891, 47, 1953], [77123, 1853.85, 2203, 4.4720517404290225, 46, 1897], [5150, 1991.75, 2353.7, 4.313727293439581, 44, 1980]],
    // greedy is broke every morning: since the rescues rotate (Grandma, couch cushions, Mrs. Lee's supplies, the car wash) its cash moved
    greedy: [[11, 6.2, 0, 2, 0, 0], [2024, 2.7, 0, 2, 0, 0], [77123, 0.95, 0, 2, 0, 0], [5150, 0.45, 0, 2, 0, 0]],
    competent: [[11, 2, 2, 5, 8, 13, 23, 32, 2329.67, 10104.65], [2024, 2, 2, 6, 11, 19, 28, 36, 2585.3, 10059.95], [77123, 2, 2, 5, 11, 17, 25, 35, 2325.11, 10209.9], [5150, 2, 2, 5, 9, 14, 22, 30, 1969.37, 10179.65]]
  };
  const plain = { naive: SEEDS.map((seed) => playGame(seed, naiveBot(1.0), DAYS)), greedy: SEEDS.map((seed) => playGame(seed, naiveBot(5.0), DAYS)) };
  ['naive', 'greedy'].forEach((name) => plain[name].forEach((g) => {
    const b = BASE[name].find((x) => x[0] === g.seed), row = [g.seed, r2(g.cash), g.lifetime, g.rep, g.bestCups, g.cups];
    if (b) ok(deq(row, b), name + '/' + g.seed + ': a first run changed: ' + JSON.stringify(row) + ' was ' + JSON.stringify(b));
  }));
  const keep = [SQ.bonus, SQ.comboStep];
  let same = 0, perfects = 0;
  SQ.bonus = 0; SQ.comboStep = 0;                  // perfects are still judged and counted, they just pour no free cups
  BASE.competent.filter((b) => SEEDS.includes(b[0])).forEach((b) => {
    const g = playGame(b[0], competentBot(), DAYS), m = g.log.mogul, L = g.log.loc;      // the whole run: the row only reads up to mogul
    const row = [g.seed, g.log.canAfford, g.log.firstUpgrade, L.park, L.beach, L.downtown, L.carnival, m, m ? g.rows[m - 2].cash : null, m ? r2(g.rows.slice(0, m).reduce((a, x) => a + x.revenue, 0)) : null];
    if (ok(deq(row, b), 'competent/' + g.seed + ': a first run changed: ' + JSON.stringify(row) + ' was ' + JSON.stringify(b))) same++;
    perfects += SS.state.stats.perfect;
  });
  SQ.bonus = keep[0]; SQ.comboStep = keep[1];
  console.log('\nFirst runs, with the first-five-minutes features off, match the numbers from before franchising: ' + same + ' competent games to mogul (' + perfects + ' blind perfect squeezes, no free cups), ' +
    (plain.naive.length + plain.greedy.length) + ' naive / greedy games over ' + DAYS + ' days');
});
/* Snatchers and the dog against the balance: the same competent player who never taps, and one who also adopts the dog and buys every lesson as early as possible */
{
  const passive = SEEDS.map((seed) => playGame(seed, competentBot({ tap: false }), DAYS)), owners = SEEDS.map((seed) => playGame(seed, competentBot({ tap: false, dog: true }), DAYS));
  const tot = (g, k, from) => r2(g.rows.slice(from || 0).reduce((a, r) => a + r[k], 0));
  console.log('\nSnatchers and the guard dog over ' + DAYS + ' days (competent)');
  console.log('seed   taps: visits stolen  mogul | never taps: visits  stolen  of tips  of profit  worst day  mogul | + dog asap: adopted  graduated  stolen  mogul');
  games.competent.forEach((g, i) => {
    const p = passive[i], o = owners[i], tag = 'snatchers/' + g.seed + ': ';
    const gross = r2(tot(p, 'tips') + tot(p, 'stolen')), lost = tot(p, 'stolen'), worst = Math.max(...p.rows.map((r) => (r.tips + r.stolen > 0 ? r.stolen / (r.tips + r.stolen) : 0)));
    console.log(col(g.seed, 5) + col(tot(g, 'warns'), 14) + col(tot(g, 'stolen'), 7) + col(g.log.mogul, 7) + col(tot(p, 'warns'), 21) + col(lost.toFixed(2), 8) + col((100 * lost / gross).toFixed(1) + '%', 9) +
      col((100 * lost / tot(p, 'profit')).toFixed(2) + '%', 11) + col((100 * worst).toFixed(0) + '%', 11) + col(p.log.mogul, 7) + col(o.log.dog, 21) + col(o.log.grad || '-', 11) + col(tot(o, 'stolen').toFixed(2), 8) + col(o.log.mogul, 7));
    ok(tot(g, 'stolen') === 0 && tot(g, 'warns') >= 10, tag + 'a player who taps every Snatcher loses nothing (' + tot(g, 'warns') + ' visits, ' + tot(g, 'stolen') + ' stolen)');
    ok(tot(games.naive[i], 'stolen') < 5, tag + 'the naive player\'s pot is too small to rob: ' + tot(games.naive[i], 'stolen'));
    ok(tot(games.greedy[i], 'warns') === 0, tag + 'no tips, no Snatchers');
    ok(lost > 0 && lost / gross > 0.03 && lost / gross < 0.15 && lost / tot(p, 'profit') < 0.025 && worst <= SN.maxLoss + 1e-9, tag + 'never tapping costs a few percent of the tips, never the game: ' + lost + ' of ' + gross);
    ok(p.log.mogul !== null && Math.abs(p.log.mogul - g.log.mogul) <= 2, tag + 'never tapping moves mogul by at most 2 days: ' + g.log.mogul + ' -> ' + p.log.mogul);
    // (graduation within 22 days of adoption, was 20: with Sour Sam on the street one seed's cash is a lesson short on one of Dex's visits and it waits for the next)
    // the dog is a companion, not an investment: buying it and all five lessons at once slows the run a little and breaks no target
    const L = o.log.loc;
    ok(o.log.dog !== null && o.log.dog >= DOG.firstDay && o.log.dog <= DOG.firstDay + 6 && o.log.grad !== null && o.log.grad > o.log.dog && o.log.grad <= o.log.dog + 22, tag + 'the dog is adopted early and graduates: ' + o.log.dog + ' / ' + o.log.grad);
    ok(o.log.mogul !== null && o.log.mogul >= 25 && o.log.mogul <= g.log.mogul + 4, tag + 'dog + school as early as possible moves mogul by at most 4 days: ' + g.log.mogul + ' -> ' + o.log.mogul);
    ok(L.park >= 3 && L.park <= 10 && L.beach > L.park && L.downtown > L.beach && L.carnival > L.downtown && o.bestCups >= 120 && o.cash > games.naive[i].cash * 3 &&
      CH1.filter((m) => m.kind !== 'itemKinds').every((m) => o.done.includes(m.id)), tag + 'the dog owner still meets every competent target');
    ok(o.log.grad === null || tot(o, 'stolen', o.log.grad) === 0, tag + 'nothing is ever stolen once the dog has graduated: ' + tot(o, 'stolen', o.log.grad || 0));
    ok(tot(o, 'stolen') < lost, tag + 'the dog owner loses less than the player with no dog: ' + tot(o, 'stolen') + ' vs ' + lost);
  });
}
const cg = games.competent;
console.log('\ncompetent averages: first upgrade affordable day ' + avg(cg.map((g) => g.log.canAfford || 99)).toFixed(1) + ', park day ' + avg(cg.map((g) => g.log.loc.park || 99)).toFixed(1) +
  ', mogul day ' + avg(cg.map((g) => g.log.mogul || 99)).toFixed(1) + '; naive cups/day ' + avg(games.naive.map((g) => g.cups / DAYS)).toFixed(1) +
  ', greedy cups/day ' + avg(games.greedy.map((g) => g.cups / DAYS)).toFixed(2));
console.log('forecast accuracy ' + (100 * right / total).toFixed(0) + '%, events seen: ' + Object.keys(evSeen).sort().join(' '));

/* regulars, loyalty and Dex */
const sum = (a) => a.reduce((x, y) => x + y, 0);
const firstDay = (g, f) => { const i = g.rows.findIndex(f); return i < 0 ? 99 : i + 1; };
const share = (g, from, to) => { const rs = g.rows.slice(from, to); return sum(rs.map((r) => r.loyalty)) / Math.max(1, sum(rs.map((r) => r.revenue))); };
const tallyOf = (gs) => { const t = {}; gs.forEach((g) => Object.keys(g.tally).forEach((k) => { t[k] = (t[k] || 0) + g.tally[k]; })); return t; };
const dealsOf = (gs) => { const t = {}; gs.forEach((g) => Object.keys(g.log.deals || {}).forEach((k) => { t[k] = (t[k] || 0) + g.log.deals[k]; })); return t; };
console.log('\nRegulars and Dex (competent)');
console.log('seed   5 regs  streak10  regs@' + DAYS + '  best  loyalty/revenue d1-30  d31-' + DAYS + '  boosts/day  boost cost/profit');
cg.forEach((g) => {
  console.log(col(g.seed, 5) + col(firstDay(g, (r) => r.regs >= 5), 8) + col(firstDay(g, (r) => r.best >= 10), 10) + col(g.regs, 9) + col(g.bestStreak, 6) +
    col((100 * share(g, 0, 30)).toFixed(1) + '%', 21) + col((100 * share(g, 30, DAYS)).toFixed(1) + '%', 8) +
    col((sum(Object.values(g.log.deals)) / DAYS).toFixed(2), 12) + col((100 * sum(g.rows.map((r) => r.boostCost)) / Math.max(1, sum(g.rows.map((r) => r.profit)))).toFixed(1) + '%', 19));
});
console.log('outcomes (all competent games): ' + JSON.stringify(tallyOf(cg)));
console.log('Dex deals bought: ' + JSON.stringify(dealsOf(cg)) + '; naive regulars@' + DAYS + ' ' + avg(games.naive.map((g) => g.regs)).toFixed(1) +
  ', naive loyalty share ' + (100 * avg(games.naive.map((g) => share(g, 0, DAYS)))).toFixed(1) + '%');

/* Never stuck in the morning (a player's report: Dex boosts bought in Meadow Park, then no money for its rent, and the
 * boosts would not let the stand move to free Maple Street, so the only way out was a new game). */
(() => {
  Sim.newGame(9001);
  const st = SS.state, park = D.byId(D.locations, 'park');
  st.day = 4; st.unlockedLocations.push('park', 'beach'); Sim.setLocation('park');
  ITEMS.forEach((it) => { st.stock[it] = 500; st.cart[it] = 0; });
  st.dealer = { day: st.day, offers: [{ id: 'flyers', kind: 'boost', sold: false }] };
  const offer = () => Sim.dealerInfo().offers[0], cost = offer().cost;
  st.cash = park.rent + cost - 0.5;                                       // the deal would eat the rent
  ok(!offer().canBuy && /rent/.test(offer().reason), 'stuck: Dex keeps back the rent: ' + offer().reason);
  st.cash = park.rent + cost + 0.5;
  ok(offer().canBuy && Sim.buyDeal('flyers', CONF).ok, 'stuck: Dex sells when the rent is still covered');
  st.cash = 1;                                                            // an old save already in the trap
  const pi = Sim.prepInfo();
  ok(!pi.canStart && pi.move === 'street', 'stuck: the morning card offers the free spot: ' + JSON.stringify([pi.canStart, pi.move, pi.reason]));
  ok(Sim.setLocation('street').ok && st.location === 'street', 'stuck: boosts bought at a pricier spot still let the stand move to Maple Street');
  ok(Sim.canStartDay().ok, 'stuck: on Maple Street the stand opens: ' + Sim.canStartDay().reason);
  ok(!Sim.setLocation('beach').ok, 'stuck: boosts never move to a spot where Dex charges more');
  ok(Sim.setLocation('park').ok && Sim.setLocation('street').ok, 'stuck: the stand can go back to the spot the boosts were bought at');
  const saved = JSON.parse(localStorage.getItem(SS.SAVE_KEY));
  ok(saved.dealer && saved.dealer.paidAt === 'park', 'stuck: the spot the boosts were priced at is saved: ' + JSON.stringify(saved.dealer));

  // broke after spending in the morning: a helper steps in each time, the helpers take turns, and Maple Street can always open
  Sim.newGame(4321);
  const s2 = SS.state, kinds = [];
  s2.unlockedLocations.push('park');
  const on = (p) => kinds.push(p);
  SS.on('rescue', on);
  for (let k = 0; k < 8; k++) {
    ITEMS.forEach((it) => { s2.stock[it] = 0; s2.cart[it] = 0; });
    s2.cash = 0;
    const cash0 = s2.cash, n0 = kinds.length;
    if (k === 5) { s2.rescues = 6; Sim.setLocation('park'); }            // Mrs. Lee's turn, at a spot whose rent is not covered: she is skipped
    else Sim.startPrep();                                                // the morning check
    const p = kinds[n0];
    if (!ok(!!p, 'rescue: someone helps a broke player (' + k + ')')) break;
    if (k === 5) ok(p.kind === 'carwash' && s2.rescues === 8, 'rescue: no supplies when the rent is not covered, the next helper comes: ' + p.kind);
    ok(p.kind === 'tree' ? p.amount === 0 && ITEMS.some((it) => p.items[it] > 0) && s2.cash === cash0 : p.amount > 0 && s2.cash === r2(cash0 + p.amount),
      'rescue: ' + p.kind + ' pays as it says: ' + JSON.stringify(p));
    if (s2.location !== 'street') Sim.setLocation('street');
    if (Sim.prepInfo().maxCups < 1) Sim.setCart(Sim.prepInfo().limiting, 1);
    ok(Sim.canStartDay().ok, 'rescue: after ' + p.kind + ' the stand can open on Maple Street: ' + Sim.canStartDay().reason);
  }
  SS.off('rescue', on);
  ok(['grandma', 'cushions', 'tree', 'carwash'].every((k) => kinds.some((p) => p.kind === k)), 'rescue: every helper takes a turn: ' + kinds.map((p) => p.kind));
  ok(kinds.every((p, i) => !i || p.kind !== kinds[i - 1].kind), 'rescue: never the same helper twice in a row: ' + kinds.map((p) => p.kind));
  ok(kinds.filter((p) => p.kind === 'tree').length > 0 && JSON.parse(localStorage.getItem(SS.SAVE_KEY)).rescues === SS.state.rescues, 'rescue: the turn is saved in state.rescues');
  // a recipe that now needs a supply the player cannot afford (an ice-free recipe, then ice) gets the morning's help too
  Sim.newGame(77);
  const s3 = SS.state;
  Sim.setRecipe('ice', 0); ITEMS.forEach((it) => { s3.stock[it] = it === 'ice' ? 0 : 200; s3.cart[it] = 0; }); s3.cash = 0.5;
  Sim.setRecipe('ice', 2);
  if (Sim.prepInfo().maxCups < 1) Sim.setCart('ice', 1);
  ok(Sim.canStartDay().ok, 'rescue: raising the recipe while broke still lets the stand open: ' + Sim.canStartDay().reason);
})();

/* ---------------------------------------------------------------- *
 * Sour Sam: balance. He is a rival to beat, never a wall: the same bots with him and without him, and the Showdown records.
 * ---------------------------------------------------------------- */
{
  const noSam = (fn) => { const keep = SAM.firstDay; SAM.firstDay = Infinity; try { return fn(); } finally { SAM.firstDay = keep; } };
  const finals = (g) => g.rows.filter((r) => r.sam && r.sam.final).map((r) => r.sam.final);
  const record = (gs) => {
    const R = { w: 0, l: 0, none: 0, worst: 0, prize: 0 };
    gs.forEach((g) => { let run = 0; finals(g).forEach((f) => { if (f.winner === 'you') { R.w++; run = 0; } else if (f.winner === 'sam') { R.l++; run++; R.worst = Math.max(R.worst, run); } else R.none++; R.prize += f.prize; }); });
    return R;
  };
  const at = (gs, loc) => [].concat(...gs.map((g) => g.rows.filter((r, i) => r.loc === loc && i + 1 >= SAM.firstDay)));
  const share = (g) => { const rs = g.rows.filter((r) => r.sam), c = rs.reduce((a, r) => a + r.why.choice, 0); return c / Math.max(1, c + rs.reduce((a, r) => a + r.joins, 0)); };
  const careless = SEEDS.map((seed) => playGame(seed, naiveBot(2.0), DAYS));
  const calm = noSam(() => ({ naive: SEEDS.map((seed) => playGame(seed, naiveBot(1.0), DAYS)), competent: SEEDS.map((seed) => playGame(seed, competentBot(), DAYS)) }));
  ok(calm.competent.concat(calm.naive).every((g) => g.rows.every((r) => r.sam === null) && g.joinedOn === null && deq(g.sam, SAM_FRESH)), 'sam balance: the runs without him really had no Sam');

  console.log('\nSour Sam over ' + DAYS + ' days, days ' + SAM.firstDay + '+ (' + SEEDS.length + ' seeds)');
  console.log('player      spot        days   cups/day without -> with   profit/day without -> with          your price  his price  his cups/day  came by choice');
  [['competent', games.competent, calm.competent], ['naive $1', games.naive, calm.naive]].forEach(([name, on, off]) => D.locations.forEach((loc) => {
    const a = at(on, loc.id), b = at(off, loc.id), s = a.filter((r) => r.sam);
    if (!a.length || !b.length) return;
    const pa = avg(a.map((r) => r.profit)), pb = avg(b.map((r) => r.profit));
    console.log(name.padEnd(12) + loc.id.padEnd(10) + col(a.length, 6) + col(avg(b.map((r) => r.cups)).toFixed(1), 14) + ' -> ' + col(avg(a.map((r) => r.cups)).toFixed(1), 6) + col('$' + pb.toFixed(0), 16) + ' -> ' + col('$' + pa.toFixed(0), 6) +
      col((100 * (pa / pb - 1)).toFixed(1) + '%', 8) + col('$' + avg(a.map((r) => r.price)).toFixed(2), 14) + col(s.length ? '$' + avg(s.map((r) => r.sam.price)).toFixed(2) : '-', 11) +
      col(s.length ? avg(s.map((r) => r.sam.cups)).toFixed(1) : '-', 14) + col(s.length ? avg(s.map((r) => r.why.choice)).toFixed(1) : '-', 16));
    // he takes the customers you turn away, so a day with him across the street pays about what it paid before
    if (a.length >= 8 && b.length >= 8) ok(pa >= pb * 0.9, 'sam balance: ' + name + ' at ' + loc.id + ' earns $' + pa.toFixed(0) + ' a day with Sam against $' + pb.toFixed(0) + ' without');
  }));
  const careful = SEEDS.length > 1 ? games.competent : [games.competent[0], town2];      // four weeks are too few to hold a win rate to
  const recs = { competent: record(careful), naive: record(games.naive), careless: record(careless), greedy: record(games.greedy) };
  console.log('Showdowns won-lost (longest losing run): competent ' + recs.competent.w + '-' + recs.competent.l + ' (' + recs.competent.worst + '), naive $1.00 ' + recs.naive.w + '-' + recs.naive.l + ' (' + recs.naive.worst +
    '), careless $2.00 ' + recs.careless.w + '-' + recs.careless.l + ' (' + recs.careless.worst + '), greedy $5.00 ' + recs.greedy.w + '-' + recs.greedy.l + ' (' + recs.greedy.worst + ') and ' + recs.greedy.none + ' weeks of no contest');
  console.log('competent: mogul day with Sam ' + games.competent.map((g) => g.log.mogul).join(' / ') + ', without ' + calm.competent.map((g) => g.log.mogul).join(' / ') + '; he joined on day ' + games.competent.map((g) => g.joinedOn || '-').join(' / ') +
    '; prizes $' + games.competent.map((g) => finals(g).reduce((a, f) => a + f.prize, 0)).join(' / ') + '; walkers lost by choice ' + games.competent.map((g) => (100 * share(g)).toFixed(1) + '%').join(' / '));

  ok(recs.competent.w >= 0.8 * (recs.competent.w + recs.competent.l) && recs.competent.worst <= 2 && recs.competent.w >= 2 * careful.length, 'sam balance: a careful player wins at least 80% of Showdowns and never loses more than two in a row: ' + JSON.stringify(recs.competent));
  ok(recs.competent.l >= 1, 'sam balance: he is a contest: with a trade of his own he takes a week off a careful player now and then: ' + JSON.stringify(recs.competent));
  ok(recs.naive.w >= 0.9 * (recs.naive.w + recs.naive.l), 'sam balance: a fair $1.00 on Maple Street wins nearly every week: ' + JSON.stringify(recs.naive));
  ok(recs.careless.w >= 1 && recs.careless.l >= 1, 'sam balance: a careless $2.00 loses weeks and wins weeks: ' + JSON.stringify(recs.careless));
  ok(Object.keys(recs).every((k) => recs[k].worst <= 2), 'sam balance: nobody loses more than two Showdowns in a row, whatever the price on the sign: ' + JSON.stringify(recs));
  ok(recs.greedy.w === 0 && recs.greedy.prize === 0 && recs.greedy.l >= 1 && recs.greedy.none > recs.greedy.l, 'sam balance: a stand that sells nothing wins nothing, and after two lost weeks its weeks are no contest: ' + JSON.stringify(recs.greedy));
  games.naive.forEach((g, i) => {
    const mine = avg(g.rows.map((r) => r.cups));
    ok(mine >= 26 && share(g) < 0.18, 'sam balance: naive/' + g.seed + ' still sells ' + mine.toFixed(1) + ' cups a day, and lost ' + (100 * share(g)).toFixed(1) + '% of its walkers by choice');
    ok(g.cash >= calm.naive[i].cash * 0.9, 'sam balance: naive/' + g.seed + ' ends with $' + g.cash + ' against $' + calm.naive[i].cash + ' without Sam');
  });
  games.competent.forEach((g, i) => {
    const tag = 'sam balance: competent/' + g.seed + ' ', prizes = finals(g).reduce((a, f) => a + f.prize, 0);
    ok(g.log.mogul <= calm.competent[i].log.mogul + 3, tag + 'reaches mogul on day ' + g.log.mogul + ' with Sam, ' + calm.competent[i].log.mogul + ' without');
    ok(share(g) < 0.12, tag + 'lost ' + (100 * share(g)).toFixed(1) + '% of its walkers by choice');
    ok(prizes > 0 && prizes < 0.03 * g.lifetime, tag + 'won $' + prizes + ' in prizes on $' + g.lifetime + ' of sales: a trophy, not an income');
    ok(g.joinedOn === null ? !g.sam.joined : g.joinedOn >= 26 && g.joinedOn >= g.log.loc.carnival + SAM.week - 1 && g.sam.joined, tag + 'Sam joined on day ' + g.joinedOn + ' (the ' + D.locations[LAST_LOC].id + ' opened on day ' + g.log.loc.carnival + ')');
    ok(g.bestCups <= 230, tag + 'best day ' + g.bestCups + ' cups with Sam at the counter');
  });
  ok(games.competent.some((g) => g.joinedOn !== null), 'sam balance: a careful player gets Sam to join inside ' + DAYS + ' days');
  careless.concat(games.greedy).forEach((g) => ok(!g.sam.joined && g.sam.met, 'sam balance: he never joins a stand on Maple Street'));
}

if (QUICK) console.log('\n--quick: town ' + SEEDS.join(', ') + ' only, and shorter loops. The full test is the gate for whoever changed js/core.js, js/sim.js or this file.');
console.log('\n' + checks + ' checks in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
if (failures.length) {
  console.log('\nFAILED (' + failures.length + (failures.length >= 40 ? '+' : '') + '):');
  failures.forEach((f) => console.log('  - ' + f));
  process.exit(1);
}
console.log('all good');
