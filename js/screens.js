/* Squeeze Street — screens.js
 * The sheet (#sheet) and the end-of-day results rendered into it, and the shop / map / goals modals.
 * The other phase screen, morning prep, is in js/screens-prep.js. Reads SS.state, calls SS.Sim, never owns game rules.
 *
 * SS.Screens = { init(), open(name, opt), franchise(), seal(n, top, bottom), kit }
 *   name: 'shop' | 'map' | 'goals' (opt.chapter 1 | 2) | 'dealer' (Dex the Dealer) | 'campaign' | 'custom' | 'franchise' (Franchise HQ) | 'legal'
 *   franchise(): ask, then SS.Sim.franchise(); the opening ceremony runs on the 'franchise' event (an overlay in #ui)
 * The goals modal also has a Regulars tab and the two goal chapters; the results card links to it.
 *   kit: the helpers and the sheet shared with js/screens-prep.js, which loads right after this file (the list is at the bottom)
 */
(function () {
  'use strict';
  var SS = window.SS;
  if (!SS || !SS.DATA) return;
  var D = SS.DATA, h = SS.h;

  var sheet = null, body = null, foot = null;
  var res = null;         // live references and reveal state for the results screen
  var modal = null;       // { name, close, refresh }
  var shopTab = 'upgrades';

  /* ------------------------------------------------------------------ *
   * Small helpers
   * ------------------------------------------------------------------ */
  function sim() { return SS.Sim || null; }
  function I(name, cls) { return SS.iconEl(name, cls); }
  function money(n) { return SS.fmtMoney(n); }
  function moneyShort(n) { return money(n).replace(/\.00$/, ''); }
  function int(n) { return SS.fmtInt(n); }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function stars1(n) { return (Math.round(num(n) * 10) / 10).toFixed(1); }
  function plural(n, one, many) { return n === 1 ? one : (many || one + 's'); }
  function txt(el, s) { s = String(s); if (el && el._t !== s) { el._t = s; el.textContent = s; } }
  /** a buy button's words with the price on the stand's coral tag: 'Buy for $15' -> Buy [$15], 'Confirm $15' -> Confirm [$15]; other text is set as it is */
  function buyText(el, s) {
    s = String(s);
    if (!el || el._t === s) return;
    el._t = s;
    var m = /^(.*?)(?: for)? (\$[\d.,]+[a-z]?)$/i.exec(s);
    if (m) el.replaceChildren(m[1] + ' ', h('b', { class: 'buy-tag num' }, m[2])); else el.textContent = s;
  }
  function cls(el, name, on) { if (el) el.classList.toggle(name, !!on); }
  function restart(el, name) { if (!el) return; el.classList.remove(name); void el.offsetWidth; el.classList.add(name); }
  function safe(what, fn) { try { return fn(); } catch (e) { if (window.console) console.error('[SS.Screens] ' + what + ' failed', e); } }
  function listJoin(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function tinted(icon, color, c) { return h('span', { class: c, style: 'color:' + color, html: SS.icon(icon) }); }
  /** a small burst on the FX layer at the middle of an element: the sparkle on every purchase, scrub and arrival */
  function burstAt(el, kind, count, power) {
    var FX = SS.FX, cv = document.getElementById('fx'), r = el && el.getBoundingClientRect(), c = cv && cv.getBoundingClientRect();
    if (!FX || !FX.burst || !c || !r || !r.width || SS.reduced()) return;
    safe('burst', function () { FX.burst(kind, r.left + r.width / 2 - c.left, r.top + r.height / 2 - c.top, { count: count, power: power || 1 }); });
  }
  /** today's Dex the Dealer info, or null when the sim cannot say */
  function dex() { var S = sim(); var d = S && S.dealerInfo ? safe('dealerInfo', S.dealerInfo) : null; return d && Array.isArray(d.offers) ? d : null; }
  function boostDef(id) { return (D.boosts && D.byId(D.boosts, id)) || null; }
  function kindName(k) { return D.kinds[k] ? D.kinds[k].name : 'Customer'; }
  /** a boost's icon on a disc of its own colour */
  function boostDot(b, c) { return h('span', { class: 'boost-dot' + (c ? ' ' + c : ''), style: 'background:' + mixHex(b.color, '#ffffff', 0.45), html: SS.icon(b.icon) }); }

  var HOURS = ['9am', '10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm', '5pm'];

  /* ------------------------------------------------------------------ *
   * Sheet plumbing
   * ------------------------------------------------------------------ */
  function showSheet(mode) {
    var was = sheet.hidden || sheet.dataset.mode !== mode;
    sheet.dataset.mode = mode;
    sheet.hidden = false;
    toTop();
    if (was) restart(sheet, mode === 'center' ? 'res-sheet-in' : 'prep-sheet-in');
  }
  function toTop() {
    body.scrollTop = 0;
    // a results-reveal smooth scroll still running on the compositor hands its progress back on the next frame
    requestAnimationFrame(function () { body.scrollTop = 0; });
  }
  function hideSheet() {
    stopReveal();
    K.dropPrep(); res = null;
    if (!sheet) return;
    sheet.hidden = true;
    sheet.classList.remove('prep-sheet-in', 'res-sheet-in');
    body.textContent = ''; foot.textContent = '';
  }
  function navBtn(name, label, icon) {
    return h('button', { class: 'btn prep-nav', type: 'button', 'aria-label': label, onclick: function () { SS.sfx('click'); open(name); } },
      I(icon), h('span', { class: 'prep-nav-l' }, label));
  }
  function secHead(title, icon, aside) {
    return h('div', { class: 'prep-sec-head' }, h('h3', { class: 'display prep-sec-title' }, I(icon), title), aside);
  }

  /* ------------------------------------------------------------------ *
   * PREP is in screens-prep.js. These three stay: other screens use them too.
   * ------------------------------------------------------------------ */
  function mixHex(hex, to, t) {
    var a = parseInt(String(hex).replace('#', ''), 16), b = parseInt(to.replace('#', ''), 16);
    if (!isFinite(a)) a = 0xffe14d;
    var r = Math.round(SS.lerp(a >> 16 & 255, b >> 16 & 255, t)), g = Math.round(SS.lerp(a >> 8 & 255, b >> 8 & 255, t)), bl = Math.round(SS.lerp(a & 255, b & 255, t));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  /** the Shop button glows gently until the first upgrade is bought (while one is affordable) */
  function firstUp() { var U = SS.UI; return !!(U && U.firstUpgrade && safe('firstUpgrade', U.firstUpgrade)); }
  function shopGlow(b) { if (b) { var on = firstUp(); cls(b, 'is-glow', on); b.setAttribute('aria-label', on ? 'Shop. You can afford your first upgrade' : 'Shop'); } }

  /* ------------------------------------------------------------------ *
   * RESULTS
   * ------------------------------------------------------------------ */
  function safeResult(r, st) {
    r = r || {};
    var p = r.people || {}, wx = r.weather || st.weather || {}, sp = r.spoiled || {}, hourly = [], i;
    for (i = 0; i < 9; i++) hourly.push(Math.max(0, num(r.hourly && r.hourly[i])));
    return {
      day: num(r.day) || num(st.day) || 1, location: r.location || st.location || 'street',
      weather: { type: D.weather[wx.type] ? wx.type : 'sunny', temp: num(wx.temp) || 24 }, event: r.event || null,
      cups: num(r.cups), revenue: num(r.revenue), tips: num(r.tips), ingredientCost: num(r.ingredientCost), rent: num(r.rent), profit: num(r.profit),
      people: { passed: num(p.passed), served: num(p.served), pricey: num(p.pricey), wait: num(p.wait), soldout: num(p.soldout), quit: num(p.quit) },
      satisfaction: SS.clamp(num(r.satisfaction), 0, 1), repBefore: SS.clamp(num(r.repBefore), 0, 5), repAfter: SS.clamp(num(r.repAfter), 0, 5),
      reviews: Array.isArray(r.reviews) ? r.reviews.filter(Boolean).slice(0, 6) : [], advice: r.advice || '',
      hourly: hourly, spoiled: { lemons: num(sp.lemons), ice: num(sp.ice) }, milestones: Array.isArray(r.milestones) ? r.milestones : [],
      bestDay: !!r.bestDay,
      parade: r.parade && typeof r.parade === 'object' ? { groups: Math.max(0, Math.floor(num(r.parade.groups))), served: Math.max(0, Math.floor(num(r.parade.served))), bonus: Math.max(0, num(r.parade.bonus)) } : null,
      loyalty: Math.max(0, num(r.loyalty)), boostCost: Math.max(0, num(r.boostCost)),
      boosts: (Array.isArray(r.boosts) ? r.boosts : []).filter(boostDef),
      regulars: (Array.isArray(r.regulars) ? r.regulars : []).filter(function (g) { return g && REG_OUT[g.outcome]; }).map(function (g) {
        return { id: g.id, name: String(g.name || 'A regular'), kind: g.kind, outcome: g.outcome, streak: Math.max(0, Math.floor(num(g.streak))),
          mult: num(g.mult) || SS.loyaltyMult(g.streak), bonus: Math.max(0, num(g.bonus)), reason: g.reason || '' };
      }).sort(function (a, b) { return REG_OUT[a.outcome] - REG_OUT[b.outcome] || b.streak - a.streak; })
    };
  }
  /* regulars on the results card: display order, and why a streak broke, in words */
  var REG_OUT = { streak: 1, 'new': 2, saved: 3, broken: 4, lost: 5, closed: 6, away: 7 };
  var REG_WHY = {
    taste: 'they did not like the taste', pricey: 'it cost too much for them', slow: 'they waited too long for their cup',
    wait: 'the line was too long', soldout: 'you had sold out', quit: 'they gave up waiting in line'
  };
  var REG_FACE = { streak: 'faceHappy', 'new': 'faceLove', saved: 'shield', broken: 'faceSad', lost: 'faceSad', closed: 'clock', away: 'regular' };
  function regLine(g) {
    switch (g.outcome) {
      case 'new': return 'New regular! Back tomorrow for a loyalty bonus';
      case 'streak': return g.bonus > 0.004 ? 'Streak ' + int(g.streak) + ' · paid ' + SS.fmtMult(SS.loyaltyMult(g.streak - 1)) + ' (+' + money(g.bonus) + ')'
        : 'Streak ' + int(g.streak) + ' · pays ' + SS.fmtMult(g.mult) + ' next visit';
      case 'broken': return 'Streak lost: ' + (REG_WHY[g.reason] || 'they left unhappy') + '. One more bad visit and they stop coming';
      case 'saved': return 'Your Streak Shield saved this streak';
      case 'lost': return 'Stopped coming after two bad visits';
      case 'closed': return 'Came by just as you closed. Streak kept';
      default: return 'Didn\'t come today. Streak kept';
    }
  }
  /** flame + streak number, cold when the streak is gone */
  function streakBadge(n, c) {
    return h('span', { class: 'reg-streak' + (n > 0 ? '' : ' is-cold') + (c ? ' ' + c : ''), title: 'Streak: ' + int(n) + ' happy ' + plural(n, 'visit') + ' in a row' },
      I('flame'), h('b', { class: 'num' }, int(n)), h('span', { class: 'hud-sr' }, ' visit streak'));
  }
  /** next = label it as the next visit's multiplier (results rows also mention what was paid today) */
  function multChip(m, next) {
    return h('span', { class: 'chip reg-mult num' + (m > 1.001 ? '' : ' is-flat'), title: (next ? 'Next visit: ' : 'Loyalty bonus: ') + 'pays ' + SS.fmtMult(m) + ' the price' },
      next ? h('span', { class: 'reg-mult-next' }, 'next ') : null, SS.fmtMult(m));
  }
  function moodFace(m) { return m > 0.6 ? 'faceLove' : m > 0.15 ? 'faceHappy' : m > -0.25 ? 'faceMeh' : m > -0.65 ? 'faceSad' : 'faceAngry'; }
  function signed(n) { return (n > 0.004 ? '+' : '') + money(n); }

  function stopReveal() {
    if (!res) return;
    res.timers.forEach(clearTimeout);
    res.timers = [];
  }
  function runStep(s, instant) {
    if (s.ran) return;
    s.ran = true;
    safe('results reveal', function () { s.fn(instant); });
    // a closed "Day details" still reports layout boxes for what is inside it: never scroll after those
    if (!instant && s.el && res && res.follow && !s.el.closest('details:not([open])')) {
      var b = body.getBoundingClientRect(), r = s.el.getBoundingClientRect();
      if (r.bottom > b.bottom - 8) body.scrollTo({ top: body.scrollTop + Math.min(r.bottom - b.bottom + 20, r.top - b.top - 8), behavior: 'smooth' });
    }
  }
  function revealDone() {
    res.done = true;
    res.root.classList.add('is-done');
    if (res.skip) res.skip.remove();
  }
  function finishReveal() {
    if (!res || res.done) return;
    stopReveal();
    res.root.classList.add('res--instant');
    // every step again, instantly: steps are idempotent, and this snaps counters that were still ticking
    res.steps.forEach(function (s) { s.ran = true; safe('results reveal', function () { s.fn(true); }); });
    revealDone();
    toTop();                                                // land on "Day N done" and the profit, not where the reveal had scrolled
  }
  function playReveal() {
    if (SS.reduced()) { finishReveal(); return; }
    var lastAt = 0;
    res.steps.forEach(function (s) {
      lastAt = Math.max(lastAt, s.at);
      res.timers.push(setTimeout(function () { if (res) runStep(s, false); }, s.at));
    });
    res.timers.push(setTimeout(function () {
      if (!res) return;
      revealDone();
      if (res.follow) body.scrollTo({ top: 0, behavior: 'smooth' });   // back up to the headline, unless the player took over the scrolling
    }, lastAt + 700));
  }

  function spoilText(sp, st) {
    var parts = [];
    if (sp.lemons > 0) parts.push(int(sp.lemons) + ' ' + plural(sp.lemons, 'lemon') + ' will go soft');
    if (sp.ice > 0) parts.push(int(sp.ice) + ' ice ' + plural(sp.ice, 'cube') + ' will melt');
    if (!parts.length) return 'Nothing in the pantry will spoil overnight.';
    var cooler = st.upgrades && st.upgrades.cooler | 0;
    return 'Overnight, ' + parts.join(' and ') + '.' + (sp.ice > 0 && cooler < 1 ? ' A cooler from the shop saves ice.' : '');
  }

  function buildResults(st) {
    stopReveal();
    var raw = st.lastResult, r = safeResult(raw, st), S = sim();
    res = { st: st, raw: raw, r: r, timers: [], steps: [], done: false, follow: true, root: null };
    body.textContent = ''; foot.textContent = '';
    var at = 0;
    /** reveal `el` at the running clock, then advance the clock by `gap` */
    function step(el, gap, fn, followEl) {
      if (el) el.classList.add('res-step');
      res.steps.push({ at: at, el: followEl || el, ran: false, fn: function (instant) { if (el) el.classList.add('is-in'); if (fn) fn(instant); } });
      at += gap;
    }

    /* header */
    var wx = D.weather[r.weather.type], loc = D.byId(D.locations, r.location) || D.locations[0];
    var head = h('header', { class: 'res-head' },
      h('div', { class: 'res-head-main' }, h('span', { class: 'label' }, loc.name), h('h2', { class: 'display res-title' }, 'Day ' + int(r.day) + ' done')),
      h('div', { class: 'res-head-chips' },
        h('span', { class: 'chip chip--sky' }, I(wx.icon), wx.name + ' ' + SS.fmtTemp(r.weather.temp)),
        r.event && r.event.title ? h('span', { class: 'chip' }, I(r.event.icon || 'newspaper'), r.event.title) : null));
    step(head, 260);                 // a short beat for the title before the numbers roll
    // once this stand made Lemonade mogul: a gold way into Franchise HQ under the title (patchResults shows it)
    res.frT = h('span', { class: 'res-fr-t' });
    res.fr = h('section', { class: 'res-fr', hidden: true }, h('span', { class: 'res-fr-ico' }, I('franchise')),
      h('div', { class: 'res-fr-text' }, h('b', { class: 'display' }, 'Ready to Franchise'), res.frT),
      h('button', { class: 'btn btn--gold res-fr-go', type: 'button', onclick: function () { SS.sfx('click'); open('franchise'); } }, 'Franchise'));
    step(res.fr, 0);

    /* hero + tally */
    var profit = r.profit, tone = profit > 0.004 ? 'good' : profit < -0.004 ? 'bad' : '';
    var heroN = h('strong', { class: 'display num res-hero-n ' + tone + (money(profit).length > 8 ? ' is-long' : '') }, money(0));
    var ribbon = r.bestDay && profit > 0.004 ? h('span', { class: 'res-ribbon' }, I('medal'), 'Best day yet') : null;
    var hero = h('div', { class: 'res-hero-top' }, h('span', { class: 'label' }, tone === 'bad' ? 'Today\'s loss' : tone === 'good' ? 'Today\'s profit' : 'You broke even'), heroN, ribbon);
    var tally = h('dl', { class: 'res-tally' });
    var rows = [
      ['cup', 'Cups sold', int(r.cups), ''],
      ['coin', 'Sales', signed(r.revenue), r.revenue > 0 ? 'good' : ''],
      ['tipjar', 'Tips', signed(r.tips), r.tips > 0 ? 'good' : ''],
      r.loyalty > 0.004 ? ['regular', 'Loyalty bonus', signed(r.loyalty), 'good'] : null,
      r.parade && r.parade.groups > 0 ? ['goldBell', 'Parade bonus', signed(r.parade.bonus), r.parade.bonus > 0.004 ? 'good' : '', null,
        int(r.parade.served) + '/' + int(r.parade.groups) + ' ' + plural(r.parade.groups, 'group')] : null,
      ['lemon', 'Ingredients', r.ingredientCost > 0 ? '-' + money(r.ingredientCost) : money(0), r.ingredientCost > 0 ? 'bad' : ''],
      ['locStreet', 'Rent', r.rent > 0 ? '-' + money(r.rent) : 'Free', r.rent > 0 ? 'bad' : ''],
      r.boostCost > 0.004 ? ['dealer', 'Dex\'s deals', '-' + money(r.boostCost), 'bad', r.boosts] : null
    ].filter(Boolean).map(function (d) {
      var dots = d[4] && d[4].length ? h('span', { class: 'res-row-dots', 'aria-hidden': 'true' }, d[4].map(function (id) { return boostDot(boostDef(id)); })) : null;
      var note = d[5] ? h('span', { class: 'chip res-row-note num' }, d[5]) : null;
      return h('div', { class: 'res-row' + (d[5] ? ' res-row--chip' : '') }, h('dt', null, I(d[0]), d[1], dots, note), h('dd', { class: 'num ' + d[3] }, d[2]));
    });
    var totalRow = h('div', { class: 'res-row res-row--total' }, h('dt', null, tone === 'bad' ? 'Loss' : 'Profit'), h('dd', { class: 'num ' + tone }, money(profit)));
    var truckRows = safe('truck results', function () { return truckResultRows(raw, st); }) || [];
    if (truckRows.length) { rows = rows.concat(truckRows); totalRow.firstChild.textContent = tone === 'bad' ? 'Total loss' : 'Total profit'; }
    res.cash = h('b', { class: 'num' }, money(st.cash));
    var cashLine = h('p', { class: 'res-cash' }, I('cash'), 'Cash on hand ', res.cash);
    rows.concat([totalRow]).forEach(function (el) { tally.append(el); });
    var heroBox = h('section', { class: 'panel res-hero res-hero--' + (tone || 'even') }, hero, tally, cashLine);
    hero.append(squeezyReact(r, raw));
    step(heroBox, 260, function (instant) {
      SS.countTo(heroN, profit, { from: 0, ms: instant ? 0 : 1000 });
      if (!instant) SS.sfx('whoosh');
    }, hero);
    rows.forEach(function (el) { step(el, 190, function (instant) { if (!instant) SS.sfx('tally'); if (el._in) el._in(instant); }); });
    step(totalRow, 240, function (instant) { if (!instant) { SS.sfx('tally'); restart(heroN, 'res-pop'); if (profit > 0.004) burstAt(heroN, 'twinkle', 8, 1.3); } });
    if (ribbon) step(ribbon, 200, function (instant) { if (!instant) burstAt(ribbon, 'star', 6, 1.2); });
    step(cashLine, 260);

    /* hourly chart */
    var peak = Math.max.apply(null, r.hourly), topAt = r.hourly.indexOf(peak);
    var chart = h('div', { class: 'res-chart', role: 'img', 'aria-label': 'Cups sold each hour: ' + r.hourly.map(function (n, i) { return HOURS[i] + ' ' + int(n); }).join(', ') });
    r.hourly.forEach(function (n, i) {
      chart.append(h('div', { class: 'res-bar' + (peak > 0 && i === topAt ? ' is-top' : '') + (n > 0 ? '' : ' is-empty'), style: '--v:' + (peak > 0 && n > 0 ? Math.max(0.07, n / peak).toFixed(3) : 0) + ';--i:' + i },
        h('span', { class: 'res-bar-col' }, h('b', { class: 'num res-bar-n' }, n > 0 ? int(n) : ''), h('i')),
        h('span', { class: 'res-bar-l' }, HOURS[i])));
    });
    var hours = h('section', { class: 'res-sec res-hours' }, h('h3', { class: 'display res-sec-title' }, I('chart'), 'Cups by the Hour'),
      h('div', { class: 'well res-chart-box' }, chart, peak > 0 ? null : h('p', { class: 'res-empty' }, 'No cups sold today.')),
      peak > 0 ? h('p', { class: 'res-note' }, 'Your busiest hour was ' + HOURS[topAt] + ' with ' + int(peak) + ' ' + plural(peak, 'cup') + '.') : null);
    // hours, crowd, rep and regulars sit in the closed "Day details": they get set up with no wait and no sound
    step(hours, 0);

    /* the crowd */
    var p = r.people, lost = p.pricey + p.wait + p.soldout + p.quit, passed = Math.max(p.passed, p.served + lost), rest = passed - p.served - lost;
    var segs = [
      ['served', 'Bought a drink', p.served], ['pricey', 'Thought it cost too much', p.pricey], ['wait', 'Saw the line and walked on', p.wait],
      ['quit', 'Gave up waiting in line', p.quit], ['soldout', 'Came by after you sold out', p.soldout], ['rest', 'Were not thirsty', rest]
    ].filter(function (s, i) { return s[2] > 0 || i === 0; });
    var bar = h('div', { class: 'res-crowd-bar', role: 'img', 'aria-label': segs.map(function (s) { return int(s[2]) + ' ' + s[1].toLowerCase(); }).join(', ') });
    var legend = h('ul', { class: 'res-legend' });
    segs.forEach(function (s) {
      if (s[2] > 0) bar.append(h('i', { class: 'res-seg res-seg--' + s[0], style: 'flex-grow:' + s[2] }));
      legend.append(h('li', null, h('i', { class: 'res-dot res-seg--' + s[0] }), h('span', null, s[1]), h('b', { class: 'num' }, int(s[2]))));
    });
    var crowd = h('section', { class: 'res-sec res-crowd' }, h('h3', { class: 'display res-sec-title' }, I('people'), 'The Crowd'),
      h('p', { class: 'res-crowd-line' }, passed > 0
        ? [h('b', { class: 'num' }, int(passed)), ' ' + plural(passed, 'person', 'people') + ' walked by and ', h('b', { class: 'num' }, int(p.served)), ' bought a drink' +
          (lost > 0 ? '. You lost ' + int(lost) + ' who wanted one.' : '.')]
        : 'Nobody walked by today.'),
      h('div', { class: 'res-crowd-track' }, bar), legend);
    step(crowd, 0);

    /* satisfaction + reputation */
    var sat = r.satisfaction, asked = p.served > 0;
    var meter = h('div', { class: 'meter res-sat-meter', style: '--v:0;--meter-fill:' + (sat >= 0.7 ? 'var(--leaf)' : sat >= 0.45 ? 'var(--lemon)' : 'var(--coral)') }, h('i'));
    var satN = h('b', { class: 'num res-sat-n' }, asked ? '0%' : 'Nobody to ask');
    var starsBox = h('span', { class: 'res-stars-row', html: SS.starsHTML(r.repBefore) });
    var starsN = h('b', { class: 'display num res-stars-n' }, stars1(r.repBefore));
    var d = r.repAfter - r.repBefore, flat = Math.abs(d) < 0.005;
    var delta = h('span', { class: 'chip res-stars-delta ' + (flat ? '' : d > 0 ? 'chip--good' : 'chip--bad') },
      flat ? 'No change' : [I(d > 0 ? 'arrowUp' : 'arrowDown'), (d > 0 ? '+' : '-') + (Math.abs(d) < 0.095 ? Math.abs(d).toFixed(2) : Math.abs(d).toFixed(1))]);
    var rep = h('section', { class: 'res-sec res-rep' },
      h('div', { class: 'well res-rep-box' },
        h('div', { class: 'res-sat' }, h('div', { class: 'res-rep-top' }, h('span', { class: 'label' }, 'Happy customers'), satN),
          h('div', { class: 'res-sat-row' }, I(asked ? moodFace(sat * 2 - 1.05) : 'faceMeh', 'res-sat-face'), meter)),
        h('div', { class: 'res-stars' }, h('div', { class: 'res-rep-top' }, h('span', { class: 'label' }, 'Reputation'), delta),
          h('div', { class: 'res-stars-line' }, starsBox, starsN))));
    step(rep, 0, function (instant) {
      if (asked) { meter.style.setProperty('--v', sat.toFixed(3)); SS.countTo(satN, sat * 100, { from: 0, ms: instant ? 0 : 700, fmt: function (v) { return Math.round(v) + '%'; } }); }
      var on = starsBox.querySelector('.stars-on'), wrap = starsBox.querySelector('.stars');
      if (on) on.style.width = (r.repAfter / 5 * 100).toFixed(1) + '%';
      if (wrap) wrap.setAttribute('aria-label', stars1(r.repAfter) + ' out of 5 stars');
      SS.countTo(starsN, r.repAfter, { from: r.repBefore, ms: instant ? 0 : 700, fmt: stars1 });
      delta.classList.add('is-in');
    });

    /* regulars */
    var regsNow = Array.isArray(st.regulars) ? st.regulars.length : 0, regEls = [];
    var regsHead = h('div', { class: 'res-regs-head' }, h('h3', { class: 'display res-sec-title' }, I('regular'), 'Regulars'),
      regsNow > 0 ? h('button', { class: 'btn btn--sm res-regs-all', type: 'button', onclick: function () { SS.sfx('click'); openRegulars(); } },
        'See all ' + int(regsNow)) : null);
    var regsGrid = h('div', { class: 'res-regs-grid' });
    r.regulars.forEach(function (g, i) {
      var el = h('article', { class: 'res-reg res-reg--' + g.outcome, style: '--i:' + i },
        h('span', { class: 'res-reg-face' }, I(REG_FACE[g.outcome] || 'regular')),
        h('div', { class: 'res-reg-main' },
          h('div', { class: 'res-reg-top' },
            h('strong', { class: 'res-reg-name' }, g.name), h('span', { class: 'label res-reg-kind' }, kindName(g.kind)),
            g.outcome === 'new' ? h('span', { class: 'chip res-reg-new' }, 'New') : null),
          h('p', { class: 'res-reg-line' }, regLine(g))),
        g.outcome === 'lost' ? null : h('div', { class: 'res-reg-side' }, streakBadge(g.streak), multChip(g.mult, true)));
      regEls.push(el); regsGrid.append(el);
    });
    var regsEmpty = r.regulars.length ? null : h('p', { class: 'well res-regs-empty' }, I(regsNow ? 'calendar' : 'regular'),
      h('span', null, regsNow ? 'Your regulars took the day off. Their streaks are safe.' : 'Make someone really happy and they might come back tomorrow.'));
    var regs = h('section', { class: 'res-sec res-regs' }, regsHead, r.regulars.length ? regsGrid : regsEmpty);
    step(regsHead, 0);
    if (regEls.length) regEls.forEach(function (el) { step(el, 0); }); else step(regsEmpty, 0);

    /* reviews: three cards are plenty to read */
    var cards = h('div', { class: 'res-reviews-grid' }), reviewEls = [];
    r.reviews.slice(0, 3).forEach(function (rv) {
      var mood = SS.clamp(num(rv.mood), -1, 1), kind = D.kinds[rv.who];
      if (rv.kind !== 'great' && rv.kind !== 'cheap') mood = Math.min(mood, 0.1);   // a complaint never gets a smiling face
      var el = h('article', { class: 'res-review res-review--' + (mood > 0.15 ? 'good' : mood > -0.25 ? 'meh' : 'bad') },
        I(moodFace(mood), 'res-review-face'),
        h('div', { class: 'res-review-main' }, h('p', { class: 'res-review-text' }, '“' + (rv.text || '...') + '”'), h('span', { class: 'label res-review-who' }, kind ? kind.name : 'Customer')));
      reviewEls.push(el); cards.append(el);
    });
    var reviewsHead = h('h3', { class: 'display res-sec-title' }, I('heart'), 'What People Said');
    var advice = r.advice ? h('div', { class: 'res-advice' }, h('span', { class: 'res-advice-ico', html: SS.icon('sparkle') }),
      h('div', null, h('span', { class: 'label' }, 'Tip for tomorrow'), h('p', null, r.advice))) : null;
    var reviews = h('section', { class: 'res-sec res-reviews' }, reviewsHead,
      r.reviews.length ? cards : h('p', { class: 'well res-empty' }, 'No reviews today. Nobody stopped for a cup.'), advice);
    step(reviewsHead, 160);
    if (r.reviews.length) reviewEls.forEach(function (el) { step(el, 110); }); else step(reviews.querySelector('.res-empty'), 160);
    if (advice) step(advice, 360);

    /* overnight + milestones */
    res.spoil = h('span');
    var badges = r.milestones.map(function (id) { return D.byId(D.milestones, id); }).filter(Boolean).map(function (m) {
      return h('span', { class: 'res-badge' + (chapterOf(m) === 2 ? ' res-badge--gold' : '') }, I(m.legend ? 'crown' : 'medal'), h('b', null, m.title),
        m.reward > 0 ? h('span', { class: 'num res-badge-r' }, '+' + moneyShort(m.reward)) : null, m.zest > 0 ? h('span', { class: 'num res-badge-z' }, '+' + int(m.zest) + ' Zest') : null);
    });
    var after = h('section', { class: 'res-sec res-after' },
      badges.length ? h('div', { class: 'res-badges' }, h('span', { class: 'label' }, plural(badges.length, 'Goal') + ' reached today'), h('div', { class: 'res-badges-row' }, badges)) : null,
      h('p', { class: 'res-spoil' }, I('ice'), res.spoil));
    step(after, 300, function (instant) { if (!instant && badges.length) SS.sfx('tally'); });
    var more = h('details', { class: 'res-sec res-more', ontoggle: function () { SS.sfx('click'); } },
      h('summary', { class: 'res-more-sum' }, I('chart'), 'Day details'), hours, crowd, rep, regs);
    step(more, 0);

    res.root = h('div', { class: 'res', onclick: function (e) { if (!e.target.closest('button, a')) finishReveal(); } },
      head, res.fr, h('div', { class: 'res-grid' }, heroBox, reviews, after, more));
    body.append(res.root);
    ['wheel', 'touchmove'].forEach(function (n) { res.root.addEventListener(n, function () { if (res) res.follow = false; }, { passive: true }); });

    /* footer: the skip hint lives here, off the card, until the reveal ends */
    res.skip = h('button', { class: 'res-skip', type: 'button', onclick: finishReveal }, 'Tap to skip');
    res.shop = navBtn('shop', 'Shop', 'shop');
    foot.append(res.skip, h('div', { class: 'res-foot' }, res.shop, navBtn('map', 'Map', 'map'), navBtn('goals', 'Goals', 'trophy'),
      h('button', { class: 'btn btn--go btn--lg res-next', type: 'button', 'data-tut': 'next', onclick: function () { if (S && S.nextDay) S.nextDay(); } }, 'Next day', I('arrowRight'))));

    patchResults();
    showSheet('center');
    playReveal();
  }

  function patchResults() {
    var st = SS.state;
    if (!res || !st || st.phase !== 'results') return;
    SS.countTo(res.cash, num(st.cash), { ms: 400 });
    var f = frInfo(), show = !!(f && f.ready);
    res.fr.hidden = !show;
    if (show) txt(res.frT, 'Hand it over for +' + int(f.zestNow) + ' Golden Zest.');
    var sp = (st.lastResult && st.lastResult.spoiled) || res.r.spoiled;      // a cooler bought tonight changes this
    txt(res.spoil, spoilText({ lemons: num(sp.lemons), ice: num(sp.ice) }, st));
    shopGlow(res.shop);
  }

  /* ------------------------------------------------------------------ *
   * Bus wiring
   * ------------------------------------------------------------------ */
  function onPhase() {
    var st = SS.state, to = st ? st.phase : 'title';
    if (!sheet) return;
    if (st && to === 'prep' && st.market) {
      if (K.prepIs(st) && !sheet.hidden) K.patchPrep();
      else { res = (stopReveal(), null); safe('prep screen', function () { K.buildPrep(st); }); }
    } else if (st && to === 'results') {
      if (!(res && res.st === st && res.raw === st.lastResult && !sheet.hidden)) { K.dropPrep(); safe('results screen', function () { buildResults(st); }); }
    } else hideSheet();
    if (modal) safe('modal refresh', modal.refresh);
  }
  function onChange() {
    var st = SS.state;
    if (!st) return;
    if (st.phase === 'prep') safe('prep patch', K.patchPrep);
    else if (st.phase === 'results') safe('results patch', patchResults);
    if (modal) safe('modal refresh', modal.refresh);
  }

  /* ------------------------------------------------------------------ *
   * MODALS: shared bits
   * ------------------------------------------------------------------ */
  /** cash and stars, kept current while the modal is open */
  function cashStrip() {
    var cash = h('b', { class: 'display num shop-cash-n' });
    var starsBox = h('span', { class: 'shop-cash-stars' }), repN = h('b', { class: 'num' }), lastRep = null;
    var el = h('div', { class: 'shop-cash' },
      h('div', { class: 'shop-cash-box' }, I('coin', 'shop-cash-ico'), h('div', { class: 'shop-cash-text' }, h('span', { class: 'label' }, 'Cash on hand'), cash)),
      h('div', { class: 'shop-cash-box shop-cash-rep' }, h('div', { class: 'shop-cash-text' }, h('span', { class: 'label' }, 'Reputation'), h('span', { class: 'shop-cash-row' }, starsBox, repN))));
    return { el: el, refresh: function () {
      var st = SS.state;
      if (!st) return;
      SS.countTo(cash, num(st.cash), { ms: 450 });
      var rep = stars1(st.reputation);
      if (rep !== lastRep) { lastRep = rep; starsBox.innerHTML = SS.starsHTML(num(st.reputation)); txt(repN, rep); }
    } };
  }
  function refuse(card, why, reason) {
    SS.sfx('error');
    restart(card, 'shop-shake');
    if (why) { txt(why, reason || 'That did not work. Try again in a moment.'); why.hidden = false; }
  }
  function stamp(card, text) {
    var el = card.querySelector('.shop-stamp');
    if (el) el.textContent = text;
    restart(card, 'shop-stamped');
    burstAt(card.querySelector('.shop-art, .map-art, .dex-art, .dex-lim-glass, .item-swap-arrow') || card, 'twinkle', 8, 1.3);
    clearTimeout(card._stampT);
    card._stampT = setTimeout(function () { card.classList.remove('shop-stamped'); }, 1250);
  }
  function stampEl() { return h('span', { class: 'shop-stamp', 'aria-hidden': 'true' }); }
  function reqChip(icon, text) { var t = h('span'); var el = h('span', { class: 'chip shop-reqchip' }, h('span', { class: 'shop-reqchip-ico' }), t); el.set = function (met, s) { txt(t, s || text); cls(el, 'is-met', met); var k = met ? 'check' : icon; if (el._k !== k) { el._k = k; el.firstChild.innerHTML = SS.icon(k); } }; return el; }
  /** Spending takes two deliberate taps (core.js ITEMS AND BELL contract, 4): the first arms the button ("Confirm $30") for
   *  3 s, the second does it. A second tap under 300 ms is a double-click's echo and only keeps it armed. */
  function twoTap(btn, textEl, host) {
    var c = { at: 0, lock: 0, base: '', conf: '', label: '', timer: 0 };
    function show() {
      buyText(textEl, c.at ? c.conf : c.base);
      cls(btn, 'is-confirm', !!c.at); cls(host, 'is-confirm', !!c.at);
      if (c.label) btn.setAttribute('aria-label', c.at ? c.conf + '. ' + c.label : c.label);
    }
    c.set = function (base, conf, label) { c.base = base; c.conf = conf; c.label = label || ''; show(); };
    c.reset = function () { clearTimeout(c.timer); if (c.at) { c.at = 0; show(); } };
    c.tap = function () {                                   // -> true when this tap is the confirm
      var now = Date.now();
      if (now < c.lock) return false;                       // just done: the rest of a burst never buys again
      if (c.at) {
        // a confirm is a deliberate tap on "Confirm" after seeing it: a tap too soon after arming (steady tapping on Dex, a held-down
        // key) cancels the arm instead, so repeated taps only ever flip between Buy and Confirm and never buy
        if (now - c.at < 600) { c.reset(); return false; }
        c.reset(); c.lock = now + 800;
        return true;
      }
      c.at = now; show(); SS.sfx('click');
      restart(btn, 'is-arming');
      c.timer = setTimeout(c.reset, 3000);
      return false;
    };
    return c;
  }
  var ITEMS5 = D.items5 || {}, IR = D.itemRules || { rarity: {}, swaps: [], maxEach: 3, maxRings: 9 };
  function rarityOf(id) { var it = ITEMS5[id]; return (it && IR.rarity[it.rarity]) || { name: '', color: '#ffd83d' }; }
  function itemArt(id, c) { return h('span', { class: 'item-art' + (c ? ' ' + c : ''), style: '--rc:' + rarityOf(id).color, html: SS.icon(ITEMS5[id].icon) }); }
  function rarityChip(id) { return h('span', { class: 'chip item-rarity', style: '--rc:' + rarityOf(id).color }, rarityOf(id).name); }
  function itemsText(id, n) { return n + ' ' + ITEMS5[id].name + (n === 1 ? '' : 's'); }
  /** the item's icon flies from `from` into the bell icon `to`, which then rings (a trade-in at the bell) */
  function flyToBell(id, from, to) {
    var a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    restart(to, 'item-bell-ring');
    if (SS.reduced() || !a.width || !b.width) return;
    var el = h('span', { class: 'item-fly', 'aria-hidden': 'true', html: SS.icon(ITEMS5[id].icon) });
    el.style.left = a.left + a.width / 2 + 'px'; el.style.top = a.top + a.height / 2 + 'px';
    document.body.append(el);
    var dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
    var an = el.animate([{ transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1 },
      { transform: 'translate(calc(-50% + ' + dx * 0.5 + 'px), calc(-50% + ' + (dy * 0.5 - 70) + 'px)) scale(1) rotate(-20deg)', opacity: 1, offset: 0.55 },
      { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.25) rotate(20deg)', opacity: 0.3 }], { duration: 620, easing: 'ease-in' });
    an.onfinish = function () { el.remove(); burstAt(to, 'twinkle', 10, 1.4); };
  }

  /* ------------------------------------------------------------------ *
   * SHOP
   * ------------------------------------------------------------------ */
  function upgradeCard(u) {
    var S = sim(), pips = h('div', { class: 'shop-pips', role: 'img' });
    var pipEls = u.levels.map(function () { return pips.appendChild(h('i')); });
    var nowT = h('span'), nextT = h('span');
    var now = h('p', { class: 'shop-line' }, h('span', { class: 'label' }, 'You have'), nowT);
    var next = h('p', { class: 'shop-line shop-line--next' }, h('span', { class: 'label' }, 'Next'), nextT);
    var why = h('p', { class: 'shop-why', role: 'alert', hidden: true }), cost = h('span', { class: 'num' });
    var btn = h('button', { class: 'btn btn--primary shop-buy', type: 'button', onclick: buy }, I('coin'), cost);
    var maxed = h('span', { class: 'chip chip--good shop-maxed' }, I('check'), 'Maxed');
    var start = h('span', { class: 'shop-start display', hidden: true }, I('sparkle'), 'Start here');
    var card = h('article', { class: 'panel shop-card' }, start,
      h('div', { class: 'shop-art', html: SS.icon(u.icon) }),
      h('div', { class: 'shop-main' }, h('div', { class: 'shop-top' }, h('h4', { class: 'display shop-name' }, u.name), pips), h('p', { class: 'shop-desc' }, u.desc), now, next),
      h('div', { class: 'shop-act' }, btn, maxed, why), stampEl());
    var seen = -1;
    function buy() {
      var r = S && S.buyUpgrade ? S.buyUpgrade(u.id) : null;
      if (r && r.ok) { why.hidden = true; stamp(card, 'Bought!'); } else refuse(card, why, r && r.reason);
      refresh();
    }
    function refresh() {
      var info = (S && S.upgradeInfo && S.upgradeInfo(u.id)) || { level: 0, max: u.levels.length, next: null, canAfford: false };
      var lvl = SS.clamp(info.level | 0, 0, u.levels.length);
      pipEls.forEach(function (e, i) { var on = i < lvl; if (on && seen >= 0 && i >= seen) restart(e, 'shop-pip-pop'); cls(e, 'is-on', on); });
      pips.setAttribute('aria-label', 'Level ' + lvl + ' of ' + u.levels.length);
      now.hidden = lvl < 1;
      if (lvl > 0) txt(nowT, u.levels[lvl - 1].label);
      next.hidden = !info.next;
      btn.hidden = !info.next; maxed.hidden = !!info.next;
      if (info.next) {
        txt(nextT, info.next.label);
        buyText(cost, 'Buy for ' + moneyShort(info.next.cost));
        btn.setAttribute('aria-disabled', info.canAfford ? 'false' : 'true');
        btn.setAttribute('aria-label', 'Buy ' + info.next.label + ' for ' + money(info.next.cost));
        if (info.canAfford) why.hidden = true;
      } else why.hidden = true;
      cls(card, 'is-max', !info.next);
      cls(card, 'is-owned', lvl > 0);
      seen = lvl;
    }
    refresh();
    // the cheapest upgrade while nothing is bought yet: first in the grid, with a ribbon
    function setStart(on) { start.hidden = !on; cls(card, 'is-start', on); card.style.order = on ? '-1' : ''; }
    return { el: card, refresh: refresh, setStart: setStart, cost: u.levels[0] ? u.levels[0].cost : 1e9, id: u.id };
  }

  function flavorCard(f) {
    var S = sim(), why = h('p', { class: 'shop-why', role: 'alert', hidden: true });
    var btnT = h('span'), btnI = h('span', { class: 'shop-buy-ico' });
    var btn = h('button', { class: 'btn btn--primary shop-buy', type: 'button', onclick: act }, btnI, btnT);
    var inUse = h('span', { class: 'chip chip--lemon shop-maxed' }, I('check'), 'Pouring now');
    var req = reqChip('star', stars1(f.repReq) + ' stars');
    var facts = h('ul', { class: 'shop-facts' },
      h('li', null, I(f.wtp > 0 ? 'arrowUp' : 'tag'), f.wtp > 0 ? 'People pay about ' + Math.round(f.wtp * 100) + '% more' : 'The regular price'),
      h('li', null, I('coin'), f.extraCost > 0 ? money(f.extraCost / 10) + ' more a cup to make' : 'No extra cost to make'));
    var only = f.limited ? h('p', { class: 'shop-only' }, I('dealer'), h('span', null, 'Limited edition · only from Dex the Dealer')) : null;
    var card = h('article', { class: 'panel shop-card shop-card--flavor' + (f.limited ? ' shop-card--limited' : '') },
      tinted('drink', f.color, 'shop-art shop-art--drink'),
      h('div', { class: 'shop-main' }, h('div', { class: 'shop-top' }, h('h4', { class: 'display shop-name' }, f.name),
        f.limited ? h('span', { class: 'chip shop-lim-chip' }, I('sparkle'), 'Limited') : f.repReq > 0 ? req : null), h('p', { class: 'shop-desc' }, f.blurb), facts),
      h('div', { class: 'shop-act' }, btn, inUse, only, why), stampEl());
    function act() {
      var info = S && S.flavorInfo ? S.flavorInfo(f.id) : null, r = null;
      if (f.limited && info && !info.owned) { refuse(card, why, info.reason); return; }
      if (info && info.owned) { r = S.setFlavor(f.id); if (r && r.ok) stamp(card, 'Pouring!'); }
      else if (info) { r = S.buyFlavor(f.id); if (r && r.ok) stamp(card, 'Unlocked!'); }
      if (r && r.ok) why.hidden = true; else refuse(card, why, r && r.reason);
      refresh();
    }
    function refresh() {
      var st = SS.state, info = (S && S.flavorInfo && S.flavorInfo(f.id)) || { owned: false, current: false, canBuy: false, reason: '' };
      var mode = info.current ? 'on' : info.owned ? 'own' : 'buy', locked = !!f.limited && !info.owned;
      btn.hidden = info.current || locked; inUse.hidden = !info.current;
      if (only) only.hidden = !locked;
      cls(card, 'is-locked', locked);
      req.hidden = info.owned;
      req.set(!!st && st.reputation + 1e-9 >= f.repReq, 'Needs ' + stars1(f.repReq) + ' stars');
      if (card._mode !== mode) {
        card._mode = mode;
        btnI.innerHTML = mode === 'buy' ? SS.icon('coin') : '';
        btn.classList.toggle('btn--primary', mode === 'buy'); btn.classList.toggle('btn--sky', mode === 'own');
      }
      buyText(btnT, mode === 'buy' ? (f.cost > 0 ? 'Unlock for ' + moneyShort(f.cost) : 'Unlock') : 'Pour this');
      btn.setAttribute('aria-label', mode === 'buy' ? 'Unlock ' + f.name + ' for ' + money(f.cost) : 'Pour ' + f.name);
      btn.setAttribute('aria-disabled', mode === 'buy' && !info.canBuy ? 'true' : 'false');
      if (mode !== 'buy' || info.canBuy) why.hidden = true;
      cls(card, 'is-on', info.current); cls(card, 'is-owned', info.owned);
    }
    refresh();
    return { el: card, refresh: refresh };
  }

  /* the Items tab: the five limited items (core.js ITEMS AND BELL contract), each with Buy (the cash ones) and Trade in at the
     bell, then the swaps. Every action is two taps, and the Sim gets {confirmed: true} only on the second. */
  /** a disabled button's reason, soft until a tap on it turns it red */
  function softWhy(why, r) { if (why._r !== r) { why._r = r; why.classList.remove('is-alert'); } txt(why, r || ''); why.hidden = !r; }
  function itemCard(id) {
    var S = sim(), d = ITEMS5[id], why = h('p', { class: 'shop-why dex-why', role: 'alert', hidden: true });
    var heldN = h('b', { class: 'num' }), ringsN = h('b', { class: 'num' }), bellI = I('bell', 'item-bell');
    var buyT = h('span', { class: 'num' }), tradeT = h('span');
    var buyB = d.cash > 0 ? h('button', { class: 'btn btn--primary shop-buy', type: 'button', onclick: buy }, I('coin'), buyT) : null;
    var tradeB = h('button', { class: 'btn btn--sky shop-buy item-trade', type: 'button', onclick: trade }, I('bell'), tradeT);
    var armBuy = buyB ? twoTap(buyB, buyT) : null, armTrade = twoTap(tradeB, tradeT), art = itemArt(id, 'shop-art');
    var only = d.cash > 0 ? null : h('p', { class: 'item-only' }, I('dealer'), h('span', null, 'Only from Dex\'s Deals or a swap'));
    var card = h('article', { class: 'panel shop-card item-card item-card--' + d.rarity, style: '--rc:' + rarityOf(id).color }, art,
      h('div', { class: 'shop-main' },
        h('div', { class: 'shop-top' }, h('h4', { class: 'display shop-name' }, d.name), rarityChip(id)),
        h('p', { class: 'shop-desc' }, d.desc),
        h('ul', { class: 'shop-facts item-facts' },
          h('li', null, I('bag'), h('span', null, 'You hold ', heldN, ' of ' + IR.maxEach)),
          h('li', { class: 'item-ring' }, bellI, h('span', null, h('b', null, d.ring.name + ': '), d.ring.desc, ' ', h('span', { class: 'item-ring-n' }, ringsN, ' on your bell'))))),
      h('div', { class: 'shop-act' }, buyB, tradeB, only, why), stampEl());
    var last = null;
    function done(r, text) {
      if (r && r.ok) { why.hidden = true; stamp(card, text); return true; }
      refuse(card, why, r && r.reason); restart(why, 'is-alert');
      return false;
    }
    function buy() {
      if (buyB.getAttribute('aria-disabled') === 'true') { done(last && { reason: last.reason }); return; }
      if (!armBuy.tap()) return;
      done(S && S.buyItem ? safe('buyItem', function () { return S.buyItem(id, { confirmed: true }); }) : null, 'Yours!');
    }
    function trade() {
      if (tradeB.getAttribute('aria-disabled') === 'true') { done(last && { reason: last.exchangeReason }); return; }
      if (!armTrade.tap()) return;
      var r = S && S.exchangeItem ? safe('exchangeItem', function () { return S.exchangeItem(id, { confirmed: true }); }) : null;
      if (done(r, '+' + d.charges + ' ' + plural(d.charges, 'ring') + '!')) flyToBell(id, art, bellI);
    }
    function refresh(info) {
      if (!info) return;
      last = info;
      txt(heldN, int(info.held)); txt(ringsN, int(info.rings));
      cls(card, 'is-owned', info.held > 0);
      if (buyB) {
        armBuy.set('Buy for ' + moneyShort(d.cash), 'Confirm ' + moneyShort(d.cash), 'Buy a ' + d.name + ' for ' + money(d.cash));
        buyB.setAttribute('aria-disabled', info.canBuy ? 'false' : 'true');
        if (!info.canBuy) armBuy.reset();
      }
      armTrade.set('Trade in at the bell: +' + d.charges + ' ' + plural(d.charges, 'ring'), 'Confirm trade-in',
        'Trade a ' + d.name + ' in at the bell for ' + d.charges + ' ' + d.ring.name + (d.charges === 1 ? '' : 's'));
      tradeB.setAttribute('aria-disabled', info.canExchange ? 'false' : 'true');
      if (!info.canExchange) armTrade.reset();
      softWhy(why, buyB && !info.canBuy ? info.reason : info.canExchange ? '' : info.exchangeReason);
    }
    return { el: card, refresh: refresh, id: id };
  }
  /** one row per swap: what you give and what you get, with icons and counts, and a two-tap Swap */
  function swapRow(sw) {
    var S = sim(), why = h('p', { class: 'shop-why dex-why', role: 'alert', hidden: true }), t = h('span');
    var b = h('button', { class: 'btn btn--sky item-swap-btn', type: 'button', onclick: go }, I('restart'), t), arm;
    function side(label, bag, k) {
      return h('div', { class: 'item-swap-side item-swap-side--' + k }, h('span', { class: 'label' }, label),
        h('div', { class: 'item-swap-list' }, Object.keys(bag).filter(function (k) { return ITEMS5[k]; }).map(function (k) {
          return h('span', { class: 'item-swap-one', title: ITEMS5[k].name }, itemArt(k, 'item-art--sm'), h('b', { class: 'num' }, 'x' + bag[k]));
        })));
    }
    function words(bag) { return listJoin(Object.keys(bag).filter(function (k) { return ITEMS5[k]; }).map(function (k) { return itemsText(k, bag[k]); })); }
    var say = 'You give ' + words(sw.give) + ' and get ' + words(sw.get) + '.';
    var row = h('article', { class: 'panel item-swap' },
      side('You give', sw.give, 'give'), h('span', { class: 'item-swap-arrow', 'aria-hidden': 'true' }, I('arrowRight')), side('You get', sw.get, 'get'),
      h('div', { class: 'item-swap-act' }, b, h('p', { class: 'item-swap-say' }, say), why), stampEl());
    var last = null;
    arm = twoTap(b, t, row);
    function go() {
      var r = null;
      if (b.getAttribute('aria-disabled') !== 'true') {
        if (!arm.tap()) return;
        r = S && S.swapItems ? safe('swapItems', function () { return S.swapItems(sw.id, { confirmed: true }); }) : null;
        if (r && r.ok) { why.hidden = true; stamp(row, 'Swapped!'); restart(row, 'is-swapped'); return; }
      }
      refuse(row, why, (r || last || {}).reason); restart(why, 'is-alert');
    }
    function refresh(info) {
      if (!info) return;
      last = info;
      arm.set('Swap', 'Confirm swap', 'Swap. ' + say);
      b.setAttribute('aria-disabled', info.can ? 'false' : 'true');
      if (!info.can) arm.reset();
      cls(row, 'is-can', info.can);
      softWhy(why, info.can ? '' : info.reason);
    }
    return { el: row, refresh: refresh, id: sw.id };
  }
  function buildItems() {
    var S = sim(), cards = (D.itemOrder5 || Object.keys(ITEMS5)).filter(function (id) { return ITEMS5[id]; }).map(itemCard);
    var swaps = (IR.swaps || []).map(swapRow);
    cards.forEach(function (c, i) { c.el.style.setProperty('--i', i); });
    var el = h('div', { class: 'items', role: 'tabpanel', 'aria-label': 'Items' },
      h('p', { class: 'items-note' }, I('goldBell'), h('span', null, 'Limited items are yours to keep. Trade one in at the bell for special rings, then tap a ring beside the bell on a busy day.')),
      h('div', { class: 'shop-grid items-grid' }, cards.map(function (c) { return c.el; })),
      swaps.length ? secHead('Swaps', 'restart', h('span', { class: 'items-sub' }, 'You get exactly what you see.')) : null,
      swaps.length ? h('div', { class: 'items-swaps' }, swaps.map(function (s) { return s.el; })) : null);
    function refresh() {
      var info = S && S.itemInfo ? safe('itemInfo', S.itemInfo) : null, si = S && S.swapInfo ? safe('swapInfo', S.swapInfo) : null, held = 0;
      (Array.isArray(info) ? info : []).forEach(function (x) { held += num(x.held); cards.forEach(function (c) { if (c.id === x.id) c.refresh(x); }); });
      (Array.isArray(si) ? si : []).forEach(function (x) { swaps.forEach(function (s) { if (s.id === x.id) s.refresh(x); }); });
      return held;
    }
    return { el: el, refresh: refresh };
  }

  function buildShop() {
    var strip = cashStrip(), cards = [], tabs = {}, counts = {};
    var grids = { upgrades: h('div', { class: 'shop-grid', role: 'tabpanel', 'aria-label': 'Upgrades' }), flavors: h('div', { class: 'shop-grid', role: 'tabpanel', 'aria-label': 'Flavors' }) };
    D.upgrades.forEach(function (u, i) { var c = upgradeCard(u); c.el.style.setProperty('--i', i); cards.push(c); grids.upgrades.append(c.el); });
    D.flavors.forEach(function (f, i) { var c = flavorCard(f); c.el.style.setProperty('--i', i); cards.push(c); grids.flavors.append(c.el); });
    var items = buildItems();
    grids.items = items.el;
    function setTab(t) {
      shopTab = t = grids[t] ? t : 'upgrades';
      cards.forEach(function (c) { c.el.classList.remove('shop-shake'); });
      ['upgrades', 'flavors', 'items'].forEach(function (k) { var on = k === t; cls(tabs[k], 'is-on', on); tabs[k].setAttribute('aria-selected', on ? 'true' : 'false'); grids[k].hidden = !on; });
    }
    function tab(k, label, icon) {
      counts[k] = h('span', { class: 'num shop-tab-n' });
      return (tabs[k] = h('button', { class: 'tab shop-tab', type: 'button', role: 'tab', onclick: function () { if (shopTab !== k) { SS.sfx('tab'); setTab(k); } } }, icon, h('span', null, label), counts[k]));
    }
    var el = h('div', { class: 'shop' },
      h('div', { class: 'shop-bar' }, strip.el,
        h('div', { class: 'tabs shop-tabs', role: 'tablist' }, tab('upgrades', 'Upgrades', I('juicer')), tab('flavors', 'Flavors', tinted('drink', '#ff8fb3', 'shop-tab-drink')), tab('items', 'Items', I('goldenClapper')))),
      grids.upgrades, grids.flavors, grids.items);
    function refresh() {
      var st = SS.state;
      if (!st) return;
      strip.refresh();
      cards.forEach(function (c) { c.refresh(); });
      var got = 0, all = 0, first = null;
      D.upgrades.forEach(function (u) { all += u.levels.length; got += SS.clamp(num(st.upgrades && st.upgrades[u.id]), 0, u.levels.length); });
      cards.forEach(function (c) { if (c.setStart && !got && (!first || c.cost < first.cost)) first = c; });
      cards.forEach(function (c) { if (c.setStart) c.setStart(c === first); });
      txt(counts.upgrades, got + '/' + all);
      txt(counts.flavors, (st.flavors ? st.flavors.length : 1) + '/' + D.flavors.length);
      txt(counts.items, int(items.refresh()));
    }
    if (firstUp()) shopTab = 'upgrades';                   // the first upgrade is what the Shop glow was about
    setTab(shopTab);
    refresh();
    return { el: el, refresh: refresh };
  }

  /* ------------------------------------------------------------------ *
   * MAP
   * ------------------------------------------------------------------ */
  function buildMap() {
    var S = sim(), strip = cashStrip(), stops = [];
    var maxT = 1, maxW = 1;
    D.locations.forEach(function (l) { maxT = Math.max(maxT, l.traffic); maxW = Math.max(maxW, l.wtp); });
    var list = h('ol', { class: 'map-route' });
    D.locations.forEach(function (loc, i) {
      var who = Object.keys(loc.mix || {}).filter(function (k) { return D.kinds[k]; }).sort(function (a, b) { return loc.mix[b] - loc.mix[a]; }).slice(0, 3)
        .map(function (k) { return D.kinds[k].name + 's'; });
      var pin = h('span', { class: 'map-pin' }), why = h('p', { class: 'shop-why', role: 'alert', hidden: true });
      var here = h('span', { class: 'chip chip--lemon map-here' }, I('stand'), 'You are here');
      var reqCost = reqChip('lock', ''), reqRep = reqChip('lock', '');
      var reqs = h('div', { class: 'map-reqs' }, loc.unlockCost > 0 ? reqCost : null, loc.repReq > 0 ? reqRep : null);
      var btnT = h('span'), btn = h('button', { class: 'btn map-btn', type: 'button', onclick: act }, btnT);
      function meter(label, v, max, fill) {
        return h('div', { class: 'map-meter' }, h('span', { class: 'label' }, label),
          h('div', { class: 'meter', style: '--v:' + SS.clamp(v / max, 0.04, 1).toFixed(3) + ';--meter-fill:' + fill, role: 'img', 'aria-label': label + ' ' + Math.round(v / max * 100) + ' percent of the busiest spot' }, h('i')));
      }
      var card = h('article', { class: 'panel map-card' },
        h('div', { class: 'map-art map-art--' + loc.id, html: SS.icon('loc' + loc.id.charAt(0).toUpperCase() + loc.id.slice(1)) }),
        h('div', { class: 'map-main' },
          h('div', { class: 'map-top' }, h('h4', { class: 'display map-name' }, loc.name), here),
          h('p', { class: 'map-blurb' }, loc.blurb),
          h('div', { class: 'map-meters' }, meter('Foot traffic', loc.traffic, maxT, 'var(--sky)'), meter('Spending', loc.wtp, maxW, 'var(--lemon)')),
          h('p', { class: 'map-who' }, I('people'), h('span', null, 'You will meet ' + listJoin(who).toLowerCase() + '.'))),
        h('div', { class: 'map-side' },
          h('div', { class: 'map-rent' }, h('span', { class: 'label' }, 'Rent'), h('b', { class: 'num' }, loc.rent > 0 ? moneyShort(loc.rent) : 'Free'), loc.rent > 0 ? h('span', { class: 'map-rent-per' }, 'a day') : null),
          reqs, btn, why), stampEl());
      var li = h('li', { class: 'map-stop', style: '--i:' + i }, h('div', { class: 'map-rail' }, pin), card);
      list.append(li);
      function act() {
        var info = S && S.locationInfo ? S.locationInfo(loc.id) : null, r = null;
        if (info && info.unlocked) { r = S.setLocation(loc.id); if (r && r.ok) stamp(card, 'Moved in!'); }
        else if (info) { r = S.unlockLocation(loc.id); if (r && r.ok) stamp(card, 'Unlocked!'); }
        if (r && r.ok) why.hidden = true;
        refreshAll();
        if (!(r && r.ok)) refuse(card, why, r && r.reason);
      }
      stops.push(function (st) {
        var info = (S && S.locationInfo && S.locationInfo(loc.id)) || { unlocked: false, current: false, canUnlock: false, reason: '' };
        var mode = info.current ? 'here' : info.unlocked ? 'open' : 'locked';
        cls(li, 'is-here', info.current); cls(li, 'is-locked', !info.unlocked);
        if (li._mode !== mode) {
          li._mode = mode;
          pin.innerHTML = mode === 'locked' ? SS.icon('lock') : mode === 'here' ? SS.icon('stand') : '<b class="num">' + (i + 1) + '</b>';
          btn.classList.toggle('btn--go', mode === 'open'); btn.classList.toggle('btn--primary', mode === 'locked');
        }
        here.hidden = !info.current; btn.hidden = info.current; reqs.hidden = info.unlocked;
        reqCost.set(st.cash + 1e-9 >= loc.unlockCost, moneyShort(loc.unlockCost) + ' to unlock');
        reqRep.set(st.reputation + 1e-9 >= loc.repReq, 'Needs ' + stars1(loc.repReq) + ' stars');
        buyText(btnT, mode === 'locked' ? (loc.unlockCost > 0 ? 'Unlock for ' + moneyShort(loc.unlockCost) : 'Unlock') : 'Set up here');
        btn.setAttribute('aria-disabled', mode === 'locked' && !info.canUnlock ? 'true' : 'false');
        if (mode !== 'locked' || info.canUnlock) { if (mode !== 'open' || shopOpen(st)) why.hidden = true; }
      });
    });
    var note = h('p', { class: 'map-note', hidden: true }, I('info'), 'You can move the stand before you open, not while it is open.');
    function refreshAll() {
      var st = SS.state;
      if (!st) return;
      strip.refresh();
      note.hidden = shopOpen(st);
      stops.forEach(function (fn) { fn(st); });
    }
    refreshAll();
    return { el: h('div', { class: 'map' }, h('div', { class: 'shop-bar' }, strip.el), note, list), refresh: refreshAll };
  }
  function shopOpen(st) { return st.phase === 'prep' || st.phase === 'results'; }

  /* ------------------------------------------------------------------ *
   * GOALS: Chapter 1 (one run; starts over with each franchise) and Chapter 2 "Empire" (the whole career,
   * shown once Lemonade mogul is reached). Rewards show the cash, the Golden Zest and any look a goal unlocks.
   * ------------------------------------------------------------------ */
  var goalsCh = 0;        // the chapter the player picked; 0 shows the one with the next goal
  function chapterOf(m) { return m && m.chapter === 2 ? 2 : 1; }
  function goalsOf(ch) { return D.milestones.filter(function (m) { return chapterOf(m) === ch; }); }
  function goalValue(m, pr) {
    if (pr.done) return 'Done';
    var v = Math.max(0, num(pr.value)), t = num(pr.target);
    switch (m.kind) {
      case 'dayProfit': case 'lifetime': case 'career': case 'truckProfit': return moneyShort(v) + ' of ' + moneyShort(t);
      case 'rep': return stars1(v) + ' of ' + stars1(t) + ' stars';
      case 'location': return 'Not unlocked yet';
      case 'franchises': return int(v) + ' of ' + int(t) + ' ' + plural(t, 'franchise');
      case 'cities': return int(v) + ' of ' + int(t) + ' cities';
      case 'looks': return int(v) + ' of ' + int(t) + ' looks';
      default: return int(v) + ' of ' + int(t);
    }
  }
  /** the looks a goal unlocks: [{ target, slot, o }] */
  function looksFor(id) {
    var out = [];
    ['stand', 'truck'].forEach(function (t) {
      (D.customSlots[t] || []).forEach(function (slot) {
        var list = D.custom[t] && D.custom[t][slot];
        if (Array.isArray(list)) list.forEach(function (o) { if (o.req === id) out.push({ target: t, slot: slot, o: o }); });
      });
    });
    return out;
  }
  function lookName(l) {
    if (SWATCH[l.slot]) return l.o.label + ' ' + (l.target === 'truck' ? 'truck ' : '') + SLOT[l.slot][0].toLowerCase();
    return l.o.label + (l.target === 'truck' ? ' for the truck' : '');
  }
  /** a starter goal's mark shows what to do (ui.js holds the icons by kind) */
  function starterIcon(m) { var U = SS.UI; return U && U.goalIcon ? U.goalIcon(m) : ''; }
  function zestChip(n, c) { return h('span', { class: 'chip chip--gold num ' + (c || '') }, I('zest'), '+' + int(n) + ' Zest'); }
  function goalRow(m, i) {
    var mark = h('span', { class: 'goal-mark' }), val = h('span', { class: 'num goal-val' });
    var meter = h('div', { class: 'meter goal-meter', style: '--v:0' }, h('i'));
    var up = h('span', { class: 'chip chip--sky goal-next' }, 'Up next');
    var reward = m.reward > 0 ? h('span', { class: 'chip chip--lemon goal-reward num' }, I('coin'), '+' + moneyShort(m.reward))
      : m.final && !canFranchise() ? h('span', { class: 'chip chip--lemon goal-reward' }, I('trophy'), 'You win') : null;
    var extra = [];
    if (m.final && canFranchise()) extra.push(h('span', { class: 'chip chip--gold' }, I('franchise'), 'Unlocks franchising'), h('span', { class: 'chip goal-look' }, I('chapter2'), 'Opens Chapter 2'));
    if (m.legend) extra.push(h('span', { class: 'chip chip--gold' }, I('crown'), 'Legend'));
    if (m.zest > 0) extra.push(zestChip(m.zest));
    looksFor(m.id).forEach(function (l) { extra.push(h('span', { class: 'chip goal-look' }, I(SLOT[l.slot] ? SLOT[l.slot][1] : 'brush'), lookName(l))); });
    var li = h('li', { class: 'goal-item' + (m.legend ? ' goal-item--legend' : '') + (m.starter ? ' goal-item--starter' : ''), style: '--i:' + i }, mark,
      h('div', { class: 'goal-main' },
        h('div', { class: 'goal-top' }, h('strong', { class: 'goal-title' }, m.title), up, reward),
        h('p', { class: 'goal-desc' }, m.desc),
        h('div', { class: 'goal-prog' }, meter, val),
        extra.length ? h('div', { class: 'goal-extra' }, extra) : null));
    return { el: li, refresh: function (S, isNext) {
      var pr = (S && S.milestoneProgress && safe('milestoneProgress', function () { return S.milestoneProgress(m.id); })) || { value: 0, target: 1, pct: 0, done: false };
      var key = pr.done ? 'check' : m.final ? 'trophy' : m.legend ? 'crown' : starterIcon(m) || 'medal';
      if (li._k !== key) { li._k = key; mark.innerHTML = SS.icon(key); }
      cls(li, 'is-done', pr.done); cls(li, 'is-next', isNext);
      up.hidden = !isNext;
      meter.style.setProperty('--v', (SS.clamp(num(pr.pct), 0, 100) / 100).toFixed(3));
      cls(meter, 'is-zero', !(pr.pct > 0));
      txt(val, goalValue(m, pr));
      return !!pr.done;
    } };
  }
  /** one chapter's list with its count; refresh() -> how many are done */
  function goalChapter(ch) {
    var goals = goalsOf(ch), rows = goals.map(goalRow);
    var doneN = h('b', { class: 'num' }), allMeter = h('div', { class: 'meter goal-all-meter', style: '--v:0;--meter-fill:' + (ch === 2 ? 'var(--gold)' : 'var(--lemon)') }, h('i'));
    var el = h('div', { class: 'goal-chapter' },
      h('div', { class: 'goal-all' }, h('span', { class: 'goal-all-text' }, I(ch === 2 ? 'crown' : 'trophy'), doneN, ch === 2 ? ' Empire goals reached' : ' goals reached'), allMeter),
      h('ol', { class: 'goal-list' + (ch === 2 ? ' goal-list--gold' : '') }, rows.map(function (r) { return r.el; })));
    return { el: el, goals: goals, refresh: function () {
      var S = sim(), done = (SS.state && SS.state.milestonesDone) || [], next = null, n = 0;
      goals.forEach(function (m) { if (!next && done.indexOf(m.id) < 0) next = m.id; });
      rows.forEach(function (r, i) { if (r.refresh(S, goals[i].id === next)) n++; });
      txt(doneN, n + ' of ' + goals.length);
      allMeter.style.setProperty('--v', (n / Math.max(1, goals.length)).toFixed(3));
      cls(allMeter, 'is-zero', n < 1);
      return n;
    } };
  }
  /** Chapter 2 before Lemonade mogul: what is waiting, and how close the player is */
  function ch2Teaser() {
    var meter = h('div', { class: 'meter goal-lock-meter', style: '--v:0;--meter-fill:var(--gold)' }, h('i')), val = h('span', { class: 'num goal-lock-val' });
    var looks = goalsOf(2).reduce(function (a, m) { return a.concat(looksFor(m.id)); }, []).slice(-3).reverse();
    var el = h('div', { class: 'goal-lock' },
      h('div', { class: 'goal-lock-badge', 'aria-hidden': 'true' }, I('chapter2'), h('span', { class: 'goal-lock-pad' }, I('lock'))),
      h('span', { class: 'label goal-lock-k' }, 'Chapter 2'),
      h('h3', { class: 'display goal-lock-title' }, 'Empire'),
      h('p', { class: 'goal-lock-text' }, 'Reach Lemonade mogul to open ' + goalsOf(2).length + ' golden goals that stay done through every franchise, pay Golden Zest and unlock solid gold looks.'),
      h('div', { class: 'goal-lock-prog' }, meter, val),
      h('div', { class: 'goal-lock-chips' }, zestChip(goalsOf(2).reduce(function (a, m) { return a + num(m.zest); }, 0)),
        looks.map(function (l) { return h('span', { class: 'chip goal-look' }, I('lock'), lookName(l)); })));
    return { el: el, refresh: function () {
      var S = sim(), pr = (S && S.milestoneProgress && safe('milestoneProgress', function () { return S.milestoneProgress('mogul'); })) || { value: 0, target: 10000, pct: 0 };
      meter.style.setProperty('--v', (SS.clamp(num(pr.pct), 0, 100) / 100).toFixed(3));
      cls(meter, 'is-zero', !(pr.pct > 0));
      txt(val, moneyShort(Math.max(0, num(pr.value))) + ' of ' + moneyShort(num(pr.target) || 10000));
    } };
  }
  function buildGoals() {
    var stat = {}, tabs = {}, counts = {}, chBtns = {}, chN = {};
    function tile(key, icon, label) {
      stat[key] = h('b', { class: 'display num goal-stat-n' });
      return h('div', { class: 'goal-stat' }, I(icon, 'goal-stat-ico'), h('div', { class: 'goal-stat-text' }, stat[key], h('span', { class: 'label' }, label)));
    }
    var c1 = goalChapter(1), c2 = goalChapter(2), lock = ch2Teaser();
    var p1 = h('div', { class: 'goal-chpane' },
      h('div', { class: 'goal-stats' }, tile('days', 'calendar', 'Days played'), tile('best', 'cash', 'Best day profit'), tile('cups', 'cup', 'Most cups in a day'), tile('life', 'chart', 'Sales this run')), c1.el);
    var tiles2 = h('div', { class: 'goal-stats goal-stats--gold' }, tile('career', 'chart', 'Career sales'), tile('fr', 'franchise', 'Franchises opened'), tile('zest', 'zest', 'Golden Zest'), tile('perfect', 'squeeze', 'Perfect squeezes'));
    var p2 = h('div', { class: 'goal-chpane goal-chpane--gold' }, lock.el, tiles2, c2.el);
    function chBtn(ch, label, sub) {
      chN[ch] = h('span', { class: 'num goal-ch-n' });
      return (chBtns[ch] = h('button', { class: 'goal-ch goal-ch--' + ch, type: 'button', 'aria-pressed': 'false',
        onclick: function () { if (!chBtns[ch].classList.contains('is-on')) { SS.sfx('click'); goalsCh = ch; setCh(ch); } } },
      h('span', { class: 'goal-ch-ico' }, I(ch === 2 ? 'chapter2' : 'stand')),
      h('span', { class: 'goal-ch-text' }, h('span', { class: 'goal-ch-top' }, h('span', { class: 'label' }, label), chN[ch]), h('b', { class: 'display' }, sub))));
    }
    function setCh(ch) {
      [1, 2].forEach(function (k) { cls(chBtns[k], 'is-on', k === ch); chBtns[k].setAttribute('aria-pressed', String(k === ch)); });
      p1.hidden = ch !== 1; p2.hidden = ch !== 2;
    }
    var pane = h('div', { class: 'goal-pane', role: 'tabpanel', 'aria-label': 'Goals' },
      h('div', { class: 'goal-chs', role: 'group', 'aria-label': 'Chapter' }, chBtn(1, 'Chapter 1', 'Main Street'), chBtn(2, 'Chapter 2', 'Empire')), p1, p2);
    var regs = buildRegsPane();
    function setTab(t) {
      goalsTab = t;
      ['goals', 'regulars'].forEach(function (k) { var on = k === t; cls(tabs[k], 'is-on', on); tabs[k].setAttribute('aria-selected', on ? 'true' : 'false'); });
      pane.hidden = t !== 'goals'; regs.el.hidden = t !== 'regulars';
    }
    function tab(k, label, icon) {
      counts[k] = h('span', { class: 'num shop-tab-n' });
      return (tabs[k] = h('button', { class: 'tab shop-tab', type: 'button', role: 'tab', onclick: function () { if (goalsTab !== k) { SS.sfx('tab'); setTab(k); } } }, icon, h('span', null, label), counts[k]));
    }
    var el = h('div', { class: 'goal' }, h('div', { class: 'tabs shop-tabs goal-tabs', role: 'tablist' }, tab('goals', 'Goals', I('trophy')), tab('regulars', 'Regulars', I('regular'))), pane, regs.el);
    function refreshAll() {
      var st = SS.state;
      if (!st) return;
      var s = st.stats || {}, f = frInfo() || {}, fs = frState(), open2 = ch2On(), car = f.career || {};
      txt(stat.days, int(s.days)); txt(stat.best, moneyShort(num(s.bestProfit))); txt(stat.cups, int(s.bestCups)); txt(stat.life, moneyShort(num(st.lifetimeEarnings)));
      var career = num(call('careerEarnings')) || num(car.earnings) || num(fs.career && fs.career.earnings) + num(st.lifetimeEarnings);
      txt(stat.career, moneyShort(career)); txt(stat.fr, int(frLevel())); txt(stat.zest, int(f.zest != null ? f.zest : fs.zest));
      txt(stat.perfect, int(num(car.perfect) || num(fs.career && fs.career.perfect) + num(s.perfect)));
      var n1 = c1.refresh(), n2 = open2 ? c2.refresh() : 0;
      if (!open2) lock.refresh();
      lock.el.hidden = open2; tiles2.hidden = c2.el.hidden = !open2;
      cls(chBtns[2], 'is-locked', !open2);
      txt(chN[1], n1 + '/' + c1.goals.length);
      if (open2) txt(chN[2], n2 + '/' + c2.goals.length); else chN[2].innerHTML = SS.icon('lock');
      txt(counts.goals, open2 ? (n1 + n2) + '/' + (c1.goals.length + c2.goals.length) : n1 + '/' + c1.goals.length);
      txt(counts.regulars, int(Array.isArray(st.regulars) ? st.regulars.length : 0));
      auto = open2 && n1 >= c1.goals.length ? 2 : 1;
    }
    var auto = 1;
    refreshAll();
    setTab(goalsTab);
    setCh(goalsCh || auto);
    return { el: el, refresh: refreshAll };
  }

  /* ------------------------------------------------------------------ *
   * REGULARS (a tab in the goals modal)
   * ------------------------------------------------------------------ */
  var goalsTab = 'goals';
  function openRegulars() { goalsTab = 'regulars'; open('goals'); }
  function buildRegsPane() {
    var S = sim(), list = h('ol', { class: 'regs-list' }), key = null, L = SS.LOYALTY || { step: 0.1, max: 2 };
    var nN = h('b', { class: 'display num regs-tile-n' }), bestN = h('b', { class: 'display num regs-tile-n' }), topN = h('b', { class: 'display num regs-tile-n' });
    function tile(icon, n, label) { return h('div', { class: 'goal-stat' }, I(icon, 'goal-stat-ico'), h('div', { class: 'goal-stat-text' }, n, h('span', { class: 'label' }, label))); }
    var tiles = h('div', { class: 'regs-tiles' }, tile('regular', nN, 'Regulars'), tile('flame', bestN, 'Longest streak ever'), tile('coin', topN, 'Top loyalty bonus'));
    var empty = h('div', { class: 'well regs-empty' }, I('regular', 'regs-empty-ico'),
      h('strong', { class: 'display regs-empty-title' }, 'No Regulars Yet'),
      h('p', null, 'Make someone really happy and they might come back tomorrow.'));
    var note = h('p', { class: 'regs-note' }, I('info'), h('span', null, 'Every happy visit in a row adds ' + Math.round(L.step * 100) + '% to what a regular pays, up to ' +
      SS.fmtMult(L.max) + '. One bad visit resets the streak. Two in a row and they stop coming.'));
    function stat(label, v) { return h('div', null, h('dt', { class: 'label' }, label), h('dd', { class: 'num' }, int(v))); }
    function refresh() {
      var st = SS.state, rs = (S && S.regularsInfo && safe('regularsInfo', S.regularsInfo)) || [];
      var k = rs.map(function (g) { return g.id + ':' + g.streak + ':' + g.visits + ':' + g.best; }).join('|');
      if (k === key) return;
      key = k;
      list.textContent = '';
      var top = 1;
      rs.forEach(function (g, i) {
        var m = num(g.mult) || SS.loyaltyMult(g.streak);
        top = Math.max(top, m);
        list.append(h('li', { class: 'regs-item' + (g.streak > 0 ? '' : ' is-cold'), style: '--i:' + i },
          h('span', { class: 'regs-face' }, I(g.streak >= 5 ? 'faceLove' : g.streak > 0 ? 'faceHappy' : 'faceMeh')),
          h('div', { class: 'regs-main' }, h('strong', { class: 'regs-name' }, String(g.name || 'A regular')),
            h('span', { class: 'regs-meta' }, kindName(g.kind) + (num(g.since) ? ' · since day ' + int(g.since) : ''))),
          h('dl', { class: 'regs-stats' }, stat('Best', num(g.best)), stat('Visits', num(g.visits))),
          h('div', { class: 'regs-side' }, streakBadge(num(g.streak)), multChip(m))));
      });
      txt(nN, int(rs.length));
      txt(bestN, int(Math.max(num(st && st.stats && st.stats.bestStreak), rs.reduce(function (a, g) { return Math.max(a, num(g.best)); }, 0))));
      txt(topN, SS.fmtMult(top));
      empty.hidden = rs.length > 0; list.hidden = tiles.hidden = !rs.length;
    }
    refresh();
    return { el: h('div', { class: 'regs', role: 'tabpanel', 'aria-label': 'Regulars' }, tiles, list, empty, note), refresh: refresh };
  }

  /* ------------------------------------------------------------------ *
   * DEX THE DEALER
   * ------------------------------------------------------------------ */
  function dealCard(o, onBuy) {
    var S = sim(), lim = o.kind === 'limited', fl = lim ? D.byId(D.flavors, o.id) : null, it = o.kind === 'item' ? ITEMS5[o.id] || null : null;
    var why = h('p', { class: 'shop-why dex-why', role: 'alert', hidden: true }), cost = h('span', { class: 'num' });
    var btn = h('button', { class: 'btn ' + (lim || it ? 'btn--go' : 'btn--primary') + ' shop-buy dex-buy', type: 'button', onclick: buy }, I('coin'), cost);
    var arm = twoTap(btn, cost);
    var doneT = h('span'), done = h('span', { class: 'chip chip--good shop-maxed dex-done', hidden: true }, I('check'), doneT);
    var card;
    if (it) {                                              // a limited item: the big card, on its rarity's colour
      var rc = rarityOf(o.id).color, isp = [];
      for (var j = 0; j < 4; j++) isp.push(h('span', { class: 'dex-lim-spark', style: '--i:' + j, html: SS.icon('sparkle') }));
      card = h('article', { class: 'panel dex-card dex-card--limited dex-card--item', style: '--fc:' + rc + ';--fc-pale:' + mixHex(rc, '#ffffff', 0.72) + ';--fc-mid:' + mixHex(rc, '#ffffff', 0.35) },
        h('span', { class: 'dex-ribbon', 'aria-hidden': 'true' }, h('span', null, rarityOf(o.id).name + ' item')),
        h('div', { class: 'dex-lim-art', 'aria-hidden': 'true' }, h('i', { class: 'dex-lim-rays' }), h('span', { class: 'dex-lim-glass', html: SS.icon(it.icon) }), isp),
        h('div', { class: 'dex-lim-main' },
          h('span', { class: 'label dex-lim-kicker' }, 'Limited item'),
          h('h4', { class: 'display dex-lim-name' }, o.name),
          h('div', { class: 'dex-lim-chips' }, rarityChip(o.id), h('span', { class: 'chip dex-chip-today' }, I('clock'), 'Today only'),
            h('span', { class: 'chip' }, I('bell'), '+' + it.charges + ' ' + plural(it.charges, 'ring') + ' at the bell')),
          h('p', { class: 'shop-desc dex-lim-blurb' }, o.desc || it.desc)),
        h('div', { class: 'shop-act dex-lim-act' }, btn, done, why), stampEl());
    } else if (lim) {
      var pct = fl ? Math.round(num(fl.wtp) * 100) : 0, extra = fl ? num(fl.extraCost) / 10 : 0, i, sparks = [];
      for (i = 0; i < 4; i++) sparks.push(h('span', { class: 'dex-lim-spark', style: '--i:' + i, html: SS.icon('sparkle') }));
      card = h('article', { class: 'panel dex-card dex-card--limited', style: '--fc:' + o.color + ';--fc-pale:' + mixHex(o.color, '#ffffff', 0.72) + ';--fc-mid:' + mixHex(o.color, '#ffffff', 0.35) },
        h('span', { class: 'dex-ribbon', 'aria-hidden': 'true' }, h('span', null, 'Limited edition')),
        h('div', { class: 'dex-lim-art', 'aria-hidden': 'true' }, h('i', { class: 'dex-lim-rays' }), h('span', { class: 'dex-lim-glass', style: 'color:' + o.color, html: SS.icon('drink') }), sparks),
        h('div', { class: 'dex-lim-main' },
          h('span', { class: 'label dex-lim-kicker' }, 'Limited edition flavor'),
          h('h4', { class: 'display dex-lim-name' }, o.name),
          h('div', { class: 'dex-lim-chips' },
            h('span', { class: 'chip dex-chip-today' }, I('clock'), 'Today only'),
            pct > 0 ? h('span', { class: 'chip chip--good num' }, I('arrowUp'), '+' + pct + '% price') : null),
          h('p', { class: 'shop-desc dex-lim-blurb' }, (fl ? fl.blurb + ' ' : '') + 'Once it is yours, you keep it for good.' +
            (extra > 0 ? ' Costs ' + money(extra) + ' more a cup to make.' : ''))),
        h('div', { class: 'shop-act dex-lim-act' }, btn, done, why), stampEl());
    } else {
      card = h('article', { class: 'panel dex-card', style: '--bc:' + o.color + ';--bc-pale:' + mixHex(o.color, '#ffffff', 0.78) + ';--bc-mid:' + mixHex(o.color, '#ffffff', 0.45) },
        h('div', { class: 'dex-art', html: SS.icon(o.icon || 'sparkle') }),
        h('div', { class: 'shop-main' }, h('h4', { class: 'display shop-name' }, o.name), h('p', { class: 'shop-desc' }, o.desc)),
        h('div', { class: 'shop-act' }, btn, done, why), stampEl());
    }
    function buy() {
      if (btn.getAttribute('aria-disabled') === 'true') { refuse(card, why, card._reason); restart(why, 'is-alert'); return; }
      if (!arm.tap()) return;                              // the first tap only asks; the Sim refuses anything unconfirmed too
      var r = S && S.buyDeal ? safe('buyDeal', function () { return S.buyDeal(o.id, { confirmed: true }); }) : null;
      if (r && r.ok) { why.hidden = true; stamp(card, lim || it ? 'Yours!' : 'Bought!'); }
      else { refuse(card, why, (r && r.reason) || card._reason); restart(why, 'is-alert'); }
      onBuy();
    }
    function refresh(info) {
      var st = SS.state, on = !lim && (info.sold || (st && st.boosts && st.boosts.indexOf(info.id) >= 0));
      var finished = info.sold || on;
      btn.hidden = finished; done.hidden = !finished;
      txt(doneT, lim || it ? 'Yours to keep' : on ? 'Active today' : 'Sold');
      arm.set('Buy for ' + moneyShort(info.cost), 'Confirm ' + moneyShort(info.cost), 'Buy ' + info.name + ' for ' + money(info.cost));
      btn.setAttribute('aria-disabled', info.canBuy ? 'false' : 'true');
      if (finished || !info.canBuy) arm.reset();
      card._reason = info.reason;
      if (finished || info.canBuy) { why.hidden = true; why.classList.remove('is-alert'); }
      else { txt(why, info.reason || 'Dex cannot sell you this right now.'); why.hidden = false; }
      cls(card, 'is-on', finished);
    }
    return { el: card, refresh: refresh };
  }

  function buildDealer() {
    var strip = cashStrip(), cards = {}, order = null;
    var line = h('p', { class: 'dex-line' });
    var hero = h('div', { class: 'dex-hero' },
      h('div', { class: 'dex-avatar', 'aria-hidden': 'true' }, h('i', { class: 'dex-rays' }), I('dealer', 'dex-face')),
      h('div', { class: 'dex-bubble' }, h('span', { class: 'label' }, 'Dex says'), line));
    var activeRow = h('div', { class: 'dex-active-row', role: 'list' });
    var active = h('section', { class: 'dex-active', 'aria-label': 'Boosts active today' }, h('span', { class: 'label' }, 'Active today'), activeRow);
    var grid = h('div', { class: 'dex-grid' });
    var note = h('p', { class: 'dex-note' }, I('info'), h('span'));
    var emptyT = h('strong', { class: 'display dex-empty-title' }), emptyP = h('p');
    var empty = h('div', { class: 'well dex-empty' }, I('dealer', 'dex-empty-face'), emptyT, emptyP);
    var activeKey = null;
    function refresh() {
      var st = SS.state, d = dex();
      if (!st) return;
      strip.refresh();
      var here = !!(d && d.present);
      hero.hidden = active.hidden = grid.hidden = note.hidden = !here;
      empty.hidden = here;
      if (!here) {
        var res = st.phase === 'results', first = (st.day | 0) < 2 && !res;
        txt(emptyT, res ? 'Dex has packed up for the night' : first ? 'Dex rolls into town tomorrow' : 'Dex is out of town today');
        txt(emptyP, res ? 'He turns up some mornings, so keep an eye out for his trunk.' : first ? 'He sells boosts that last one day, and sometimes a limited-edition flavor you can\'t get anywhere else.'
          : 'He turns up some mornings with boosts and, now and then, a limited-edition flavor.');
        return;
      }
      txt(line, '“' + (d.line || 'Step right up! Fresh deals, today only.') + '”');
      txt(note.lastChild, st.phase === 'day' ? 'A boost you buy now works for the rest of today.' : 'A boost you buy now works for the whole day ahead. Dex brings new stock every time he visits.');
      var offers = d.offers.slice().sort(function (a, b) { return (b.kind !== 'boost') - (a.kind !== 'boost'); });
      var k = offers.map(function (o) { return o.id; }).join(',');
      if (k !== order) {
        order = k; cards = {}; grid.textContent = '';
        offers.forEach(function (o, i) {
          var c = dealCard(o, refresh);
          c.el.style.setProperty('--i', i);
          cards[o.id] = c; grid.append(c.el);
        });
      }
      offers.forEach(function (o) { if (cards[o.id]) cards[o.id].refresh(o); });
      var act = (d.active || []).filter(boostDef), ak = act.join(',');
      if (ak !== activeKey) {
        var grew = activeKey !== null && ak.length > activeKey.length;
        activeKey = ak; activeRow.textContent = '';
        act.forEach(function (id, i) {
          var b = boostDef(id), chip = h('span', { class: 'chip dex-active-chip', role: 'listitem', title: b.desc }, boostDot(b), b.name);
          if (grew && i === act.length - 1) chip.classList.add('is-new');
          activeRow.append(chip);
        });
        if (!act.length) activeRow.append(h('span', { class: 'dex-active-none' }, 'No boosts yet. Pick one below and it starts working right away.'));
      }
    }
    refresh();
    return { el: h('div', { class: 'dex' }, h('div', { class: 'shop-bar' }, strip.el), hero, active, grid, note, empty), refresh: refresh };
  }

  /* ------------------------------------------------------------------ *
   * PRIVACY & TERMS (plain language; opened from the title screen)
   * ------------------------------------------------------------------ */
  var LEGAL_DATE = '25 November 2026';
  var LEGAL = [
    ['Privacy Policy', [
      'Squeeze Street does not collect, sell or share any personal information. There are no accounts, ads, analytics or trackers in the game.',
      'Your progress and settings are saved only in your browser\'s local storage, on your own device. Starting a new game or clearing your browser data deletes them.',
      'The game does not send anything over the internet. Everything it needs, including its fonts, comes with the game.',
      'If you play on a game website, that website\'s own privacy policy covers what it collects, such as accounts, ads and cloud saves.',
      'If this policy changes, the new version and its date will appear here.'
    ]],
    ['Terms & Conditions', [
      'Squeeze Street is free to play for your personal entertainment. By playing, you agree to these terms.',
      'The game, its code and its art are \u00a9 2026 Squeeze Street. Please do not copy, sell or re-host it without permission.',
      'Money, boosts, flavors and other items in the game are pretend: they have no real-world value and cannot be exchanged for money.',
      'The game is provided as it is, without warranties. We are not responsible for any loss, including lost save data.',
      'Fonts: Bagel Fat One and Figtree, used under the SIL Open Font License 1.1.'
    ]]
  ];
  function buildLegal() {
    var el = h('div', { class: 'legal' },
      h('p', { class: 'legal-date' }, 'Last updated ' + LEGAL_DATE));
    LEGAL.forEach(function (sec) {
      el.append(h('section', { class: 'legal-sec' },
        h('h3', { class: 'display legal-h' }, sec[0]),
        h('ul', { class: 'legal-list' }, sec[1].map(function (t) { return h('li', null, t); }))));
    });
    return { el: el, refresh: function () {} };
  }

  /* ------------------------------------------------------------------ *
   * FOOD TRUCK: showroom, campaign map, the prep card and the results lines.
   * Talks to the truck API in the core.js contract; every call is guarded so these screens
   * still open (with dashes) while that API is missing.
   * ------------------------------------------------------------------ */
  var MAP_W = 400, MAP_H = 260;
  var LAND = 'M30 40C60 18 130 22 170 14S280 20 320 26 385 50 372 80 382 120 372 150 350 205 330 222 250 246 210 240 130 250 95 240 30 214 26 180 34 130 26 104 12 58 30 40Z';
  var TRUCK_SAYS = { trading: 'Trading', travelling: 'On the road', arrived: 'Arrived', parked: 'Parked' };
  var campSel = null;     // the city picked on the campaign map; kept between visits

  function initials(name) { return String(name).split(' ').map(function (w) { return w.charAt(0); }).join('').slice(0, 2); }
  function truckOf(st) { return st && st.truck && typeof st.truck === 'object' ? st.truck : null; }
  function cityOf(id) { return (D.cities && D.byId(D.cities, id)) || null; }
  function call(name) {
    var S = sim(), args = Array.prototype.slice.call(arguments, 1);
    return S && typeof S[name] === 'function' ? safe(name, function () { return S[name].apply(S, args); }) : undefined;
  }
  function truckLook(st) { var c = st && st.custom; return (c && c.truck) || (D.customDefaults ? D.customDefaults().truck : {}); }
  /** the forecast for a town (it can miss, like the stand's); the real weather once the day is under way */
  function cityWx(id, day) {
    var w = call('cityForecast', id, day) || call('cityWeather', id, day), type = w && D.weather[w.type] ? w.type : null;
    return type ? { type: type, temp: num(w.temp) || D.weather[type].temp[0], sure: w.confidence != null ? SS.clamp(num(w.confidence), 0, 1) : 1 } : null;
  }
  /** the trip to `id` plus a day of trading there; days and fuel fall back to the contract formula while truckEstimate is missing */
  function tripTo(id) {
    var e = call('truckEstimate', id);
    if (e && typeof e === 'object') return e;
    var tr = truckOf(SS.state), a = cityOf((tr && tr.at) || 'home'), b = cityOf(id), T = D.truck || {};
    if (!a || !b) return null;
    var dist = Math.hypot(a.x - b.x, a.y - b.y);
    return { days: dist ? Math.max(1, Math.ceil(dist / (T.mapPerDay || 0.32))) : 0, fuel: dist * (T.fuelPerMap || 180), rent: b.rent };
  }
  function travelling(tr) { return !!(tr && tr.route && cityOf(tr.route.to)); }
  /** where the truck is, in words (prep card, campaign bar, screen readers) */
  function truckLine(st, tr) {
    var r = tr.route, to = travelling(tr) && cityOf(r.to), at = cityOf(tr.at) || cityOf('home');
    if (to) {
      var left = Math.max(0, Math.round(num(r.left)));
      if (st.phase === 'prep' && left >= num(r.total)) return 'Leaves for ' + to.name + ' when you open';
      return 'On the road to ' + to.name + ', ' + left + ' ' + plural(left, 'day') + ' left';
    }
    if (!at || at.id === 'home') return 'Parked next to your stand';
    return (tr.open ? 'Trading at ' : 'Parked at ') + at.name;
  }
  /** the truck's spot on the map (0..1) and which way it faces; moves along the route through the day while travelling */
  function truckSpot(st, tr) {
    var at = cityOf(tr.at) || cityOf('home');
    if (!travelling(tr)) return { x: at.x, y: at.y, flip: false, parked: true };
    var r = tr.route, a = cityOf(r.from) || at, b = cityOf(r.to), tot = Math.max(1, num(r.total));
    var done = tot - SS.clamp(num(r.left), 0, tot) + (st.phase === 'day' && st.today ? SS.clamp(num(st.today.t), 0, 1) : 0);
    var p = arcPt(a, b, SS.clamp(done / tot, 0, 1));
    return { x: p.x, y: p.y, flip: b.x < a.x, parked: false };
  }
  /** a gentle bow between two cities, so routes read as roads rather than rulers */
  function arcCtl(a, b) { return { x: (a.x + b.x) / 2 - (b.y - a.y) * 0.16, y: (a.y + b.y) / 2 + (b.x - a.x) * 0.16 }; }
  function arcPt(a, b, k) {
    var c = arcCtl(a, b), u = 1 - k;
    return { x: u * u * a.x + 2 * u * k * c.x + k * k * b.x, y: u * u * a.y + 2 * u * k * c.y + k * k * b.y };
  }
  function arcD(a, b) {
    var c = arcCtl(a, b);
    return 'M' + (a.x * MAP_W).toFixed(1) + ' ' + (a.y * MAP_H).toFixed(1) + 'Q' + (c.x * MAP_W).toFixed(1) + ' ' + (c.y * MAP_H).toFixed(1) + ' ' + (b.x * MAP_W).toFixed(1) + ' ' + (b.y * MAP_H).toFixed(1);
  }
  /** the map's live lines (the trip under way, the plan being looked at); the island itself is painted by mapArt() under them */
  function mapSvg() {
    var P = SS.ART.pal;
    return '<svg class="camp-svg" viewBox="0 0 ' + MAP_W + ' ' + MAP_H + '" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round" fill="none">' +
      '<path class="camp-trip" d="" stroke="' + P.paper + '" stroke-width="6.5"/><path class="camp-trip camp-trip-in" d="" stroke="' + P.coral + '" stroke-width="3.5"/>' +
      '<path class="camp-plan" d="" stroke="' + P.coralDeep + '" stroke-width="3" stroke-dasharray="8 7"/></svg>';
  }
  /** THE ISLAND, in gouache (baked once, 3 px a map unit): a sea with dry-brush swells, the shallows, a sand shore, the green country
   *  with its desert, mountains, fields and lake, a dotted road from each town to its two nearest neighbours, and a small painted
   *  landmark beside every town's pin. Light from the upper left, one violet shade, no outline. Town names are lettered by paintMap() */
  var LANDP = [30, 40, 70, 23, 130, 20, 170, 14, 230, 15, 280, 20, 322, 26, 362, 40, 375, 62, 371, 82, 379, 114, 372, 150, 358, 190, 330, 222, 290, 238, 250, 245, 210, 240, 165, 247, 130, 249, 95, 240, 55, 229, 31, 206, 26, 180, 33, 150, 31, 126, 25, 104, 17, 72];
  var campArt = null;
  function mapArt() {
    if (campArt) return campArt;
    var c = campArt = document.createElement('canvas'), P = SS.Paint, A = SS.ART, Z = 3, g, i, j, w, x, y, l, seen = {};
    c.width = MAP_W * Z; c.height = MAP_H * Z;
    if (!P || !P.begin || !A || !A.tones || !c.getContext) return c;
    var PAL = A.pal, mix = A.mix, SAP = A.tones('sap'), VIR = A.tones('viridian'), CR = A.tones('cream'), ST = A.tones('stone'), SI = A.tones('sienna'),
      WD = A.tones('wood'), CB = A.tones('cobalt'), OC = A.tones('ochre'), RO = A.tones('rose'), CO = A.tones('coral'), SH = A.tones('shade');
    var sea = mix(PAL.sky, CB[0], 0.3), seaDeep = mix(PAL.sky, PAL.skyDeep, 0.4), foam = A.pig.cerulean.c, grass = mix(SAP[0], VIR[0], 0.3), pineC = mix(VIR[1], VIR[2], 0.3);
    var rock = mix(ST[0], WD[0], 0.3), brick = [mix(SI[0], PAL.coral, 0.4), mix(SI[1], PAL.coralDeep, 0.3), SI[2]], roadC = PAL.paper, roadSh = mix(WD[1], grass, 0.35);
    function hh(n) { var v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }
    function grow(f, dx, dy) { return LANDP.map(function (v, k) { return k % 2 ? 130 + (v - 130) * f + (dy || 0) : 200 + (v - 200) * f + (dx || 0); }); }
    function cut(pts, col, seed, tracks, dir) { return P.paint(g, pts, col, { seed: seed, ragPx: 0.7, amp: 0.4, tracks: tracks == null ? 0.25 : tracks, dir: dir || 0 }); }
    function shad(pts, seed) { P.cast(g, pts, 0.5, { seed: seed, rag: 1.2, amp: 0.6, mul: true }); }
    function big(x, y, k, fn) { g.save(); g.translate(x, y); g.scale(k, k); g.translate(-x, -y); fn(); g.restore(); }   // a landmark painted larger, standing on the same spot
    function post(x0, y0, x1, y1, wd, col, seed) { P.dry(g, [x0, y0, x1, y1], wd, col, { seed: seed || 1, den: 'full', amp: 0.2 }); }
    function house(x, y, w, ht, T, R, seed) {
      var e = y - ht, m = x + w * 0.46, top = e - ht * 0.72;
      shad([x + w * 0.5, y + 1.6, x + w, y - 1, x + w + ht * 0.7, y - 3, x + w + ht * 0.6, y + 1.8], seed);
      cut([x, y, x + 0.5, e, x + w, e - 0.4, x + w - 0.3, y], T[0], seed);
      cut([x + w * 0.66, y, x + w * 0.66, e, x + w, e - 0.4, x + w - 0.3, y], T[1], seed + 1);
      cut([x + w * 0.2, y, x + w * 0.2, y - ht * 0.58, x + w * 0.42, y - ht * 0.58, x + w * 0.42, y], T[2], seed + 2, 0);
      P.mark(g, x + w * 0.76, y - ht * 0.56, w * 0.2, ht * 0.2, 1.57, CB[0]);
      cut([x - 1.8, e + 0.6, m, top, x + w + 1.8, e + 0.4], R[0], seed + 3, 0.4, 1);
      cut([m, top, x + w + 1.8, e + 0.4, x + w * 0.62, e + 0.5], R[1], seed + 4, 0.4, 1);
    }
    function block(x, y, w, ht, T, seed, win) {
      var r, k, rows = Math.max(1, Math.floor(ht / 4.2)), cols = Math.max(1, Math.floor(w / 3.4));
      shad([x + w * 0.5, y + 1.4, x + w, y - 1, x + w + ht * 0.5, y - 3, x + w + ht * 0.45, y + 1.6], seed);
      cut([x, y, x + 0.4, y - ht, x + w, y - ht + 0.4, x + w - 0.2, y], T[0], seed, 0.35, 1.5);
      cut([x + w * 0.64, y, x + w * 0.64, y - ht + 0.2, x + w, y - ht + 0.4, x + w - 0.2, y], T[1], seed + 1, 0.35, 1.5);
      for (r = 0; r < rows; r++) for (k = 0; k < cols; k++) if (hh(seed + r * 7 + k * 3) > 0.25)
        P.mark(g, x + (k + 0.6) * w / (cols + 0.2), y - ht + 2.6 + r * 4.1 + (hh(seed + k) - 0.5), 2.1, 1.1, 1.57, win[(r + k) % win.length]);
    }
    function tree(x, y, seed, mid, lit, r) {
      r = r || 5.6;
      post(x, y, x + 0.4, y - r, 1.5, WD[1], seed);
      P.paint(g, P.blobPts(x, y - r * 1.5, r, r * 0.92, seed, 9, 0.2), mid, { seed: seed, rag: 1, tracks: 0.3, turn: 0.4, soft: true, amp: 0.5 });
      P.mark(g, x - r * 0.35, y - r * 1.85, r * 0.8, r * 0.3, -0.5, lit); P.mark(g, x - r * 0.05, y - r * 1.35, r * 0.6, r * 0.24, -0.3, lit);
    }
    function pine(x, y, seed, s) {
      s = s || 1;
      post(x, y, x, y - 3, 1.3, WD[1], seed);
      cut([x - 5 * s, y - 2, x - 0.4, y - 17 * s, x + 5.5 * s, y - 2], pineC, seed, 0.4, 1.2);
      P.mark(g, x - 1.7 * s, y - 8 * s, 8 * s, 1.5 * s, -1.2, VIR[0]);
    }
    function peak(x, y, s, seed) {
      var a = x + 16 * s, t = y - 27 * s;
      cut([x, y, a, t, x + 33 * s, y], rock, seed, 0.5, 1.1);
      cut([a, t, x + 33 * s, y, x + 21 * s, y, x + 18 * s, y - 11 * s], ST[1], seed + 1, 0.6, 1.1);
      cut([x + 9.5 * s, y - 16 * s, a, t, x + 22 * s, y - 17 * s, x + 19 * s, y - 19 * s, x + 16 * s, y - 14.5 * s, x + 13 * s, y - 18.5 * s], PAL.paper, seed + 2, 0);
    }
    function cactus(x, y, seed) {
      post(x, y, x, y - 11, 2.6, VIR[1], seed); post(x - 4.5, y - 8, x - 4.5, y - 4.5, 2, VIR[1], seed + 1); post(x - 4.5, y - 4.5, x, y - 4.5, 2, VIR[1], seed + 2);
      post(x + 4.5, y - 10, x + 4.5, y - 6.5, 2, VIR[1], seed + 3); post(x + 4.5, y - 6.5, x, y - 6.5, 2, VIR[1], seed + 4);
      P.mark(g, x - 0.6, y - 6, 8, 0.8, 1.57, SAP[0]);
    }
    function palm(x, y, seed) {
      P.dry(g, [x, y, x - 1.2, y - 7, x + 1.5, y - 13], 1.6, WD[0], { seed: seed, den: 'full', amp: 0.2 });
      [[-7, 1, 2.9], [7, 1.5, 0.3], [-5, -5, 3.8], [5.5, -4.5, -0.75], [0.5, -7, -1.5]].forEach(function (f, k) { P.mark(g, x + 1.5 + f[0] * 0.55, y - 13 + f[1] * 0.55, 9, 2.4, f[2], k % 2 ? VIR[1] : mix(VIR[0], SAP[0], 0.4)); });
    }
    function tent(x, y, w, ht, col, seed) {
      var p;
      shad([x, y + 1.4, x + w / 2, y - 0.6, x + w / 2 + ht * 0.5, y - 2, x + w / 2 + ht * 0.4, y + 1.6], seed);
      p = cut([x - w / 2, y, x - w / 2 + 0.6, y - ht * 0.42, x, y - ht, x + w / 2 - 0.6, y - ht * 0.42, x + w / 2, y], PAL.paper, seed, 0);
      P.inside(g, p, function () {
        for (var k = 0; k < 3; k++) cut([x, y - ht - 1, x - w * 0.62 + k * w * 0.42, y + 1, x - w * 0.42 + k * w * 0.42, y + 1], col, seed + k, 0);
        P.cast(g, [x + w * 0.22, y + 1, x + w * 0.08, y - ht, x + w, y - ht, x + w, y + 1], 0.4, { seed: seed, rag: 1, amp: 0.4, mul: true });
      });
      post(x, y - ht, x, y - ht - 4, 0.8, WD[1], seed); P.mark(g, x + 2.2, y - ht - 3.2, 4.4, 1.5, 0.1, col);
    }
    function wheel(x, y, r) {
      var ring = [], k, a;
      post(x - r * 0.72, y + r + 2, x, y, 1.4, WD[1], 31); post(x + r * 0.72, y + r + 2, x, y, 1.4, WD[1], 32);
      for (k = 0; k < 8; k++) { a = k * Math.PI / 4 + 0.2; post(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.7, PAL.paper, 40 + k); }
      for (k = 0; k <= 20; k++) { a = k / 20 * Math.PI * 2; ring.push(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      P.dry(g, ring, 1.7, PAL.coral, { seed: 39, den: 'full', amp: 0.3, dir: 0.4 });
      for (k = 0; k < 8; k++) { a = k * Math.PI / 4 + 0.2; P.mark(g, x + Math.cos(a) * r, y + Math.sin(a) * r + 1, 3.2, 1.6, 0, [CB[1], PAL.mustard, RO[0], PAL.paper][k % 4]); }
    }
    function boat(x, y, seed) {
      cut([x - 7, y - 4, x + 8, y - 4.4, x + 5.5, y, x - 5, y], PAL.coral, seed, 0.2);
      cut([x - 0.5, y - 5, x - 0.2, y - 19, x + 7.5, y - 6], PAL.paper, seed + 1, 0); cut([x - 1.6, y - 5.5, x - 1.4, y - 15, x - 6, y - 6], CR[1], seed + 2, 0);
      P.dry(g, [x - 10, y + 1.6, x - 2, y + 0.6, x + 9, y + 1.8], 1.2, PAL.paper, { seed: seed, den: 'dry' });
    }
    g = c.getContext('2d'); g.setTransform(Z, 0, 0, Z, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round';
    P.begin(g, Z, 0, 2);
    /* the sea: one flat blue, deeper water off three corners, swells dragged with a dry brush */
    P.paint(g, [-8, -8, 408, -8, 408, 268, -8, 268], sea, { seed: 2, ragPx: 0, amp: 0, tracks: 0.7, dir: 0.1 });
    P.scum(g, [-10, 150, 30, 190, 20, 270, -10, 270], seaDeep, { seed: 3, den: 'thin', dir: 0.2 });
    P.scum(g, [300, -10, 410, -10, 410, 70, 380, 30], seaDeep, { seed: 4, den: 'thin', dir: 0.1 });
    P.scum(g, [180, 246, 410, 212, 410, 270, 180, 270], seaDeep, { seed: 5, den: 'thin', dir: -0.1 });
    for (i = 0; i < 80; i++) {
      x = hh(i) * 420 - 10; y = hh(i + 60) * 270 - 5; l = 9 + hh(i + 120) * 13;
      P.dry(g, [x, y, x + l * 0.5, y - 1.4 - hh(i + 9), x + l, y + 0.4], 1 + hh(i + 30) * 1.3, i % 4 ? foam : PAL.paper, { seed: 100 + i, den: i % 3 ? 'dry' : 'thin' });
    }
    /* shallows, the island's shade on the water, the sand, the green country */
    P.paint(g, grow(1.075), mix(sea, foam, 0.6), { seed: 6, rag: 2, tracks: 0.3, soft: true, amp: 2 });
    P.cast(g, grow(1.03, 3, 4.5), 0.4, { seed: 7, soft: true, mul: true });
    P.paint(g, grow(1.035), mix(OC[0], PAL.paper, 0.35), { seed: 8, rag: 1, tracks: 0.2, soft: true, amp: 1.2 });
    w = P.paint(g, LANDP, grass, { seed: 9, rag: 1, under: OC[0], ue: 1.2, tracks: 0.5, dir: 0.3, soft: true, amp: 1.4 });
    P.inside(g, w, function () {
      P.scum(g, P.blobPts(160, 118, 64, 34, 12, 12, 0.25), mix(SAP[0], PAL.lemonPale, 0.4), { seed: 12, den: 'dry', dir: 0.4 });
      P.scum(g, P.blobPts(268, 78, 52, 24, 13, 12, 0.25), mix(SAP[0], PAL.lemonPale, 0.4), { seed: 13, den: 'dry', dir: 0.2 });
      P.scum(g, [300, 240, 345, 205, 366, 150, 382, 110, 384, 250], VIR[0], { seed: 14, den: 'thin', dir: 1, a: 0.85 });
      P.scum(g, P.blobPts(92, 106, 40, 22, 15, 11, 0.25), VIR[0], { seed: 15, den: 'dry', dir: 0.6 });
      P.scum(g, P.blobPts(215, 205, 44, 20, 16, 11, 0.25), VIR[0], { seed: 16, den: 'thin', dir: 0.3, a: 0.7 });
      P.paint(g, P.blobPts(92, 186, 56, 37, 17, 13, 0.2), OC[0], { seed: 17, rag: 2, tracks: 0.5, dir: 0.2, soft: true, under: SI[0] });
      P.scum(g, P.blobPts(104, 196, 34, 16, 18, 10, 0.25), mix(OC[0], SI[0], 0.35), { seed: 18, den: 'thin', dir: 0.2 });
      [[52, 192], [100, 210], [118, 180], [70, 206]].forEach(function (d, k) { P.dry(g, [d[0], d[1], d[0] + 8, d[1] - 3, d[0] + 17, d[1]], 1.3, mix(SI[0], OC[0], 0.3), { seed: 20 + k, den: 'dry' }); });
    }, true);
    /* fields south-east of home, the park's pond with its river to the sea, blossom trees on its bank */
    [mix(OC[0], PAL.paper, 0.2), mix(SAP[0], PAL.paper, 0.15), OC[1], SAP[0]].forEach(function (col, k) {
      cut([226 + k * 2.2, 172 + k * 5.6, 254 + k * 2.2, 165.5 + k * 5.6, 256.4 + k * 2.2, 170.6 + k * 5.6, 228.4 + k * 2.2, 177.2 + k * 5.6], col, 24 + k, 0.5, -0.23);
    });
    P.dry(g, [318, 150, 336, 154, 356, 150, 378, 143], 3.6, sea, { seed: 28, den: 'full', amp: 0.6 });
    P.paint(g, P.blobPts(300, 150, 21, 11, 29, 11, 0.16), sea, { seed: 29, rag: 1, under: PAL.paper, ue: 1, tracks: 0.3, soft: true });
    P.dry(g, [288, 147, 296, 145, 305, 147], 1.3, PAL.paper, { seed: 30, den: 'dry' }); P.dry(g, [298, 154, 307, 153, 314, 155], 1, foam, { seed: 31, den: 'dry' });
    /* the roads: dabs of paper, each with its shade, from every town to its two nearest neighbours */
    D.cities.forEach(function (a) {
      D.cities.filter(function (b) { return b !== a; }).sort(function (p, q) { return Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y); })
        .slice(0, 2).forEach(function (b) {
          var key = [a.id, b.id].sort().join('-'), n, k, p, q, ang, s;
          if (seen[key]) return;
          seen[key] = 1; n = Math.max(5, Math.round(Math.hypot((b.x - a.x) * MAP_W, (b.y - a.y) * MAP_H) / 6.4));
          for (k = 2; k < n - 1; k++) {
            p = arcPt(a, b, k / n); q = arcPt(a, b, (k + 0.3) / n); s = hh(k * 3 + n);
            ang = Math.atan2((q.y - p.y) * MAP_H, (q.x - p.x) * MAP_W);
            P.mark(g, p.x * MAP_W + 0.5, p.y * MAP_H + 0.8, 3.6 + s * 1.4, 1.6 + s * 0.5, ang, roadSh);
            P.mark(g, p.x * MAP_W, p.y * MAP_H, 3.4 + s * 1.4, 1.4 + s * 0.5, ang, roadC);
          }
        });
    });
    /* the high country round Pinecrest: three peaks, a cabin, pines */
    peak(66, 82, 0.95, 50); peak(92, 72, 1.2, 53); peak(170, 70, 0.9, 56);
    [[60, 98, 0.8], [74, 104, 1], [112, 100, 0.9], [122, 108, 0.75], [184, 84, 0.85], [196, 78, 0.7]].forEach(function (d, k) { pine(d[0], d[1], 60 + k, d[2]); });
    big(160, 83, 1.3, function () { house(153, 83, 13, 7, WD, [pineC, VIR[2]], 70); pine(172, 86, 75, 0.95); });
    /* Neon Bay: towers */
    big(66, 57, 1.3, function () {
    block(57, 55, 8, 19, [mix(CB[0], PAL.grape, 0.35), mix(CB[1], PAL.grape, 0.4), CB[2]], 80, [PAL.warmLight, RO[0], PAL.paper]);
    block(66, 56, 9, 25, [mix(SH[0], PAL.berry, 0.2), SH[1], SH[2]], 84, [PAL.warmLight, PAL.paper, RO[0]]);
    block(76, 57, 7, 13, [RO[0], RO[1], RO[2]], 88, [PAL.paper, PAL.warmLight]);
    });
    /* Capitol Heights: the dome on its columns, a brick shop beside it */
    big(314, 46, 1.15, function () {
    shad([312, 46.5, 324, 44, 331, 41, 330, 46.6], 90);
    cut([300, 45, 300.4, 36, 323, 36.3, 323, 45], ST[0], 90, 0.2); cut([316, 45, 316, 36.2, 323, 36.3, 323, 45], ST[1], 91, 0.2);
    for (i = 0; i < 5; i++) post(302.4 + i * 3.1, 44.4, 302.4 + i * 3.1, 37.6, 0.9, i > 3 ? ST[2] : ST[1], 92 + i);
    cut([298.6, 36.6, 324.4, 36.8, 323.6, 34.4, 299.4, 34.2], PAL.paper, 97, 0);
    cut([304, 34.4, 305, 29.6, 308.4, 26.8, 312, 26.2, 315.6, 27, 318.4, 29.8, 319.2, 34.5], CB[0], 98, 0.3, 1); cut([312.6, 26.3, 315.6, 27, 318.4, 29.8, 319.2, 34.5, 314.6, 34.5], CB[1], 99, 0.3, 1);
    post(311.8, 26.4, 311.8, 21.6, 0.7, WD[1], 99); P.mark(g, 314, 22.6, 4.2, 1.5, 0.1, PAL.coral);
    block(327, 46, 9, 10, brick, 102, [PAL.paper, CB[0]]);
    });
    /* Harbor City: brick warehouses, a pier, a crane */
    big(328, 87.6, 1.3, function () { block(316, 87, 11, 14, brick, 106, [PAL.paper, CB[0]]); block(328, 87.6, 10, 9.5, [CR[0], CR[1], CR[2]], 110, [CB[1], SI[0]]); });
    /* (the pier and its crane lie north of the pin, the boat south of the boardwalk: the town's name is lettered between them) */
    cut([371, 66.5, 395, 69, 395, 72.4, 371, 70], WD[0], 112, 0.5, 0.1);
    for (i = 0; i < 4; i++) post(378 + i * 5.4, 71.6 + i * 0.3, 378 + i * 5.4, 75.6 + i * 0.3, 1.1, WD[2], 113 + i);
    post(388, 68, 388, 54, 1.3, PAL.coral, 117); post(381.6, 56.4, 395, 54.6, 1.2, PAL.coral, 118); post(383, 56.4, 383, 61, 0.6, WD[2], 119);
    boat(383, 250, 120);
    /* Maple Falls: a house under two maples */
    big(220, 107, 1.3, function () {
    tree(206, 105, 124, mix(PAL.coral, PAL.mustard, 0.35), PAL.mustard, 5.2); house(213, 106, 13, 8, CR, [SI[0], SI[1]], 126); tree(231, 108, 131, PAL.coral, mix(PAL.coral, PAL.mustard, 0.6), 4.6);
    });
    /* home: Maple Street, two houses and a street tree */
    big(236, 153, 1.3, function () {
    house(219, 153, 13, 8.5, CR, [mix(SI[0], PAL.coral, 0.5), SI[1]], 134); house(235, 151, 12, 9.5, CB, [SI[0], SI[1]], 140);
    tree(253, 152, 146, mix(SAP[0], VIR[0], 0.6), SAP[0], 6);
    });
    /* the park by the pond: blossom, and green trees through the middle country */
    tree(281, 147, 148, RO[0], mix(RO[0], PAL.paper, 0.5), 5.2); tree(322, 146, 150, mix(RO[0], PAL.berry, 0.3), mix(RO[0], PAL.paper, 0.5), 4.6); tree(290, 166, 152, RO[0], PAL.paper, 4.2);
    [[176, 122], [152, 150], [262, 128], [228, 72], [240, 78], [142, 196], [272, 212], [196, 186]].forEach(function (d, k) { tree(d[0], d[1], 154 + k * 2, mix(SAP[0], VIR[0], 0.55 + 0.3 * hh(k)), SAP[0], 4.6 + hh(k + 5) * 1.6); });
    /* Dustwater Springs: a mesa, a water tower, cacti */
    big(58, 172, 1.3, function () {
    shad([62, 173.6, 72, 171, 82, 168.6, 80, 173.8], 170);
    cut([46, 172, 50, 160.6, 66, 159.6, 71.4, 172], SI[0], 170, 0.5, 0.05); cut([61, 172, 60, 160, 66, 159.6, 71.4, 172], SI[1], 171, 0.5, 0.05);
    P.dry(g, [48.4, 166, 55, 165.4, 60, 166.2], 0.8, mix(SI[0], PAL.paper, 0.4), { seed: 172, den: 'dry' });
    });
    big(108, 171, 1.3, function () {
    post(105, 171, 106, 162, 0.9, WD[2], 173); post(112, 171, 111, 162, 0.9, WD[2], 174);
    cut([102.6, 162.4, 103, 154.6, 114, 154.4, 114.2, 162.4], WD[0], 175, 0.4, 1.57); cut([110, 162.4, 110, 154.5, 114, 154.4, 114.2, 162.4], WD[1], 176, 0.4, 1.57);
    cut([101.6, 155, 108.4, 150.6, 115.2, 155], SI[1], 177, 0.2);
    });
    cactus(60, 212, 178); cactus(124, 203, 183); cactus(134, 168, 188);
    /* Bloomfield Fair: the wheel and striped tents */
    big(190, 220, 1.25, function () { wheel(190, 204, 10.5); tent(207, 220, 15, 13, PAL.coral, 192); tent(140, 219, 13, 11, CB[1], 196); tent(176, 221, 9, 8, PAL.mustard, 200); });
    /* Sunport Beach: the lighthouse, the boardwalk out over the water, palms */
    cut([348, 194.4, 387, 198.4, 387, 201.6, 348, 198], WD[0], 204, 0.5, 0.1);
    for (i = 0; i < 5; i++) { post(361 + i * 5.6, 200.2 + i * 0.5, 361 + i * 5.6, 204.4 + i * 0.5, 1.1, WD[2], 205 + i); P.line(g, [355 + i * 6.6, 195.4 + i * 0.66, 354.8 + i * 6.6, 198.6 + i * 0.66], WD[1], 0.9, 0.7, 210 + i); }
    big(344, 194, 1.2, function () {
    shad([344, 195.4, 348, 193, 362, 187.4, 361, 191.6], 215);
    cut([339.6, 194, 341.2, 173, 346.6, 173, 348.2, 194], CR[0], 216, 0.15); cut([344.6, 194, 344.6, 173, 346.6, 173, 348.2, 194], CR[1], 217, 0.15);
    cut([340.1, 188, 348, 188, 347.6, 183.4, 340.5, 183.4], PAL.coral, 218, 0); cut([340.9, 178.6, 347.1, 178.6, 346.8, 175, 341.1, 175], PAL.coral, 219, 0);
    cut([341.2, 173.2, 346.8, 173.2, 346.6, 168.8, 341.4, 168.8], PAL.warmLight, 220, 0); cut([340, 169.2, 344, 164.6, 348, 169.2], PAL.coralDeep, 221, 0);
    });
    palm(300, 200, 222); palm(336, 216, 226);
    /* the other boat, and the compass in the top right corner, clear of every town's name */
    boat(22, 240, 230);
    P.paint(g, P.blobPts(384, 27, 11.5, 11.5, 234, 12, 0.06), PAL.paper, { seed: 234, rag: 0, under: OC[0], ue: 1, tracks: 0.1, soft: true, amp: 0.4 });
    cut([384, 18.4, 387.4, 27, 380.6, 27], PAL.coral, 235, 0); cut([384, 35.6, 387.4, 27, 380.6, 27], PAL.inkFaint, 236, 0);
    P.text(g, 'N', 384, 13.6, { size: 8, fill: PAL.ink, block: 0, align: 'center', seed: 4 });
    P.tooth(g, 0.5, true);
    P.end();
    return c;
  }
  /** the map's own little pictures in the island's gouache: a town's pin (30 x 34, its point at the bottom), the home stand and the
   *  truck (32 x 32). Each is painted once and handed out as an <img class="ico">; the old drawn icon if paint is missing */
  var pinUrl = {};
  function pinArt(kind) {
    var P = SS.Paint, A = SS.ART, u = pinUrl[kind], c, pts = [15, 31], i, a;
    if (!u) {
      if (!P || !P.begin || !A || !A.tones) return SS.icon(kind);
      c = cerBake(kind === 'pin' ? 30 : 32, kind === 'pin' ? 34 : 32, 0, 0, function (b) {
        var L = A.pal, WD = A.tones('wood'), red = L.coral, redD = A.mix(L.coral, L.coralDeep, 0.6);
        function cut(q, col, seed, tr) { return P.paint(b, q, col, { seed: seed, ragPx: 0.5, amp: 0.25, tracks: tr == null ? 0.25 : tr }); }
        function round(x, y, rx, ry, col, seed, turn, sh) { P.paint(b, P.blobPts(x, y, rx, ry, seed, 10, 0.04), col, { seed: seed, soft: true, ragPx: 0.5, amp: 0.2, tracks: 0.15, turn: turn || 0, shade: sh }); }
        if (kind === 'pin') {
          P.cast(b, P.blobPts(17.5, 31, 6.5, 1.8, 3, 8, 0.1), 0.6, { seed: 3, soft: true, rag: 0.8, amp: 0.3 });
          for (i = 0; i <= 12; i++) { a = (130 + i * 23.33) * Math.PI / 180; pts.push(15 + Math.cos(a) * 10, 12.5 + Math.sin(a) * 10); }
          P.paint(b, pts, red, { seed: 4, ragPx: 0.6, amp: 0.25, tracks: 0.3, turn: 0.42, shade: redD });
          round(15, 12.5, 4, 4, L.paper, 5);
          P.mark(b, 10.5, 7.5, 7, 1.6, -0.9, A.mix(red, L.paper, 0.5));
        } else if (kind === 'stand') {
          P.cast(b, P.blobPts(18, 29.5, 13, 2, 3, 8, 0.1), 0.6, { seed: 3, soft: true, rag: 0.8, amp: 0.3 });
          P.dry(b, [6.5, 12, 6.5, 21], 1.8, WD[1], { seed: 4, den: 'full', amp: 0.2 }); P.dry(b, [25.5, 12, 25.5, 21], 1.8, WD[1], { seed: 5, den: 'full', amp: 0.2 });
          cut([4.5, 29, 4.5, 19.5, 27.5, 19.5, 27.5, 29], WD[0], 6); cut([20, 29, 20, 19.5, 27.5, 19.5, 27.5, 29], WD[1], 7);
          P.mark(b, 12, 21.2, 14, 1, 0, L.paper);
          round(12, 17, 3, 2.7, L.lemon, 8, 0.4); round(18.5, 17.2, 2.7, 2.5, L.lemon, 9, 0.4);
          cut([2.5, 13.5, 5.5, 4.5, 26.5, 4.5, 29.5, 13.5], L.paper, 10, 0.1);
          [0, 2, 4].forEach(function (k) { cut([2.5 + k * 5.4, 13.5, 5.5 + k * 4.2, 4.5, 9.7 + k * 4.2, 4.5, 7.9 + k * 5.4, 13.5], k === 4 ? redD : red, 11 + k, 0.2); });
        } else {
          P.cast(b, P.blobPts(17, 26.5, 13.5, 2, 3, 8, 0.1), 0.6, { seed: 3, soft: true, rag: 0.8, amp: 0.3 });
          cut([3, 23, 3, 9.5, 20, 9.5, 20, 23], L.lemon, 4); cut([20, 23, 20, 13, 25, 13, 29, 17.5, 29, 23], A.mix(L.lemon, L.lemonDeep, 0.45), 5);
          cut([21.3, 14.5, 24.4, 14.5, 27, 17.6, 21.3, 17.6], L.sky, 6, 0);
          cut([5.5, 19, 5.5, 13.5, 17, 13.5, 17, 19], L.paper, 7, 0); cut([5.5, 19, 5.5, 17, 17, 17, 17, 19], WD[0], 8, 0);
          cut([2, 12.5, 2.6, 8, 21, 8, 21, 12.5], L.paper, 9, 0);
          [0, 2, 4].forEach(function (k) { cut([2.3 + k * 3.8, 12.5, 2.8 + k * 3.8, 8, 6.6 + k * 3.8, 8, 6.1 + k * 3.8, 12.5], red, 10 + k, 0.1); });
          [9, 23].forEach(function (x, k) { round(x, 23.5, 3.6, 3.6, L.umber, 15 + k); round(x, 23.5, 1.4, 1.4, L.stone, 17 + k); });
        }
      }, 3);
      try { u = pinUrl[kind] = c.toDataURL('image/png'); } catch (e) { return SS.icon(kind); }
    }
    return '<img class="ico" alt="" draggable="false" src="' + u + '">';
  }
  /** fit the map's canvas to its box and lay the baked island in it. On a map wide enough to read them, the town names are lettered
   *  by hand where the pins' labels sit, but for the towns in cv._show (',id,id,': the picked, current and destination towns, whose
   *  pins show their own label). cv._names says whether names were lettered. Returns true when it repainted */
  function paintMap(cv) {
    var w = cv.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1), P = SS.Paint, g, k, s;
    if (!w || (cv._w === w && cv._d === dpr && cv._k === cv._show)) return false;
    cv._w = w; cv._d = dpr; cv._k = cv._show; cv.width = Math.round(w * dpr); cv.height = Math.round(w * dpr * MAP_H / MAP_W);
    g = cv.getContext('2d'); k = cv.width / MAP_W; s = w / MAP_W;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(mapArt(), 0, 0, cv.width, cv.height);
    cv._names = w >= 430 && !!(P && P.text);
    if (cv._names) {
      g.setTransform(k, 0, 0, k, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round';
      P.begin(g, k, 0, dpr);
      D.cities.forEach(function (c, i) {
        if (String(cv._show).indexOf(',' + c.id + ',') >= 0) return;   // this pin shows its own label
        var size = 10.5 / s, tw = P.textW(c.name, size), x = SS.clamp(c.x * MAP_W, tw / 2 + 9 / s, MAP_W - tw / 2 - 9 / s), y = c.y * MAP_H + ((c.id === 'home' ? 14 : 4) + 17) / s;
        P.dry(g, [x - tw / 2 - 2 / s, y - size * 0.36, x, y - size * 0.44, x + tw / 2 + 2 / s, y - size * 0.32], size * 1.35, SS.ART.pal.paper, { seed: 300 + i, den: 'full', a: 0.85 });
        P.text(g, c.name, x, y, { size: size, fill: SS.ART.pal.ink, block: 0, bold: 0.2, align: 'center', seed: 310 + i });
      });
      P.end();
    }
    return true;
  }

  /** size the canvas backing store to its CSS box (only when that changes) and return a cleared, dpr-scaled context */
  function fitCanvas(cv) {
    var w = cv.clientWidth, hh = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !hh) return null;
    if (cv._w !== w || cv._h !== hh || cv._d !== dpr) { cv._w = w; cv._h = hh; cv._d = dpr; cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); }
    var ctx = cv._ctx || (cv._ctx = cv.getContext('2d'));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hh);
    return ctx;
  }
  function paintPostcard(cv, cityId, t, wx) {
    var ctx = fitCanvas(cv), V = SS.Vehicles, look = truckLook(SS.state);
    if (!ctx) return;
    if (V && V.drawPostcard) V.drawPostcard(ctx, cv._w, cv._h, cityId, t, look, { weather: wx, reduced: SS.reduced() });
  }
  /** one rAF loop per open campaign modal; it ends by itself once the modal leaves the page, and runs a single frame when motion is reduced */
  function campLoop(root, paint) {
    var still = SS.reduced();
    function frame(now) {
      if (!root.isConnected) return;
      safe('campaign frame', function () { paint(still ? 0 : now / 1000); });
      if (!still) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /** Open / Park: a switch that shows its state in words */
  function openSwitch() {
    var t = h('span', { class: 'camp-switch-t' });
    var b = h('button', { class: 'camp-switch', type: 'button', role: 'switch', 'aria-label': 'Truck open for trade', onclick: function () {
      var tr = truckOf(SS.state);
      if (!tr || b.disabled) return;
      SS.sfx('click');
      var r = call('truckSetOpen', !tr.open);
      if (r && r.ok === false) { SS.sfx('error'); if (r.reason && SS.UI && SS.UI.toast) SS.UI.toast(r.reason, 'info', 'truck'); }
      onChange();
    } }, h('i', { class: 'camp-switch-knob', 'aria-hidden': 'true' }), t);
    b.set = function (tr, can) { var on = !!tr.open; b.setAttribute('aria-checked', String(on)); txt(t, on ? 'Open for trade' : 'Parked'); b.disabled = !can; };
    return b;
  }
  /** the truck's own cup price, with the stand price's hold-to-repeat stepper; a disabled fieldset locks it outside prep */
  function truckPriceBox(tr) {
    var P = D.price, s = SS.stepper({ value: num(tr.price) || (D.truck && D.truck.priceStart) || P.start, min: P.min, max: P.max, step: P.step, fmt: money, label: 'truck price per cup',
      onChange: function (v) { call('truckSetPrice', v); onChange(); } });
    var fs = h('fieldset', { class: 'camp-fs' }, s);
    fs.set = function (tr2, can) { fs.disabled = !can; if (num(tr2.price) && Math.abs(s.get() - num(tr2.price)) > 1e-9) s.set(num(tr2.price)); };
    return fs;
  }
  function planNote(st) {
    return st.phase === 'prep' ? '' : st.phase === 'day' ? 'The truck\'s plans are set for today. Pick a new town, price or open and park it tomorrow morning, before you open.'
      : 'Plan the truck\'s next move in the morning, before you open the stand.';
  }

  /* ---- showroom (before you own it) ---- */
  function buildShowroom(onBought) {
    var T = D.truck || {}, cost = num(T.cost), loc = D.byId(D.locations, T.unlockLocation);
    var cv = h('canvas', { class: 'camp-cv' });
    var why = h('p', { class: 'shop-why', role: 'alert', hidden: true });
    var reqU = reqChip('lock', ''), reqC = reqChip('coin', '');
    reqU.classList.add('camp-req'); reqC.classList.add('camp-req');
    var buyT = h('span'); buyText(buyT, 'Buy for ' + moneyShort(cost));
    var btn = h('button', { class: 'btn btn--go btn--lg camp-buy', type: 'button', onclick: buy }, buyT);
    var card = h('article', { class: 'panel camp-show' },
      h('div', { class: 'camp-show-art' }, cv),
      h('div', { class: 'camp-show-main' },
        h('span', { class: 'label' }, 'For sale'),
        h('h3', { class: 'display camp-show-title' }, 'A Food Truck of Your Own'),
        h('p', { class: 'camp-show-p' }, 'A second business on wheels. Drive it from town to town, sell where people are thirsty, and pay each town\'s rent on the days you trade.'),
        h('ul', { class: 'camp-show-facts' },
          h('li', null, I('cup'), 'Sells up to ' + int(T.capacity || 0) + ' cups a day with your recipe and flavor'),
          h('li', null, I('pin'), int(D.cities.length - 1) + ' towns, from quiet Maple Falls to glittering Neon Bay'),
          h('li', null, I('tag'), 'Its own cup price: crowds in big cities pay more')),
        h('div', { class: 'camp-show-buy' },
          h('div', { class: 'camp-show-price' }, h('span', { class: 'label' }, 'Price'), h('b', { class: 'display num' }, moneyShort(cost))),
          h('div', { class: 'camp-show-reqs' }, reqU, reqC), btn),
        why),
      stampEl());
    function buy() {
      var st = SS.state;
      if (!call('truckUnlocked')) { refuse(card, why, 'Unlock ' + (loc ? loc.name : 'a bigger spot') + ' or sell ' + moneyShort(T.unlockLifetime) + ' in total first.'); return; }
      if (num(st.cash) + 1e-9 < cost) { refuse(card, why, 'You need ' + money(cost - num(st.cash)) + ' more.'); return; }
      var ask = SS.UI && SS.UI.confirm ? SS.UI.confirm({ title: 'Buy The Food Truck?', text: 'It costs ' + money(cost) + '. You will have ' + money(num(st.cash) - cost) + ' left for the stand.', yes: 'Buy it', no: 'Not yet' }) : Promise.resolve(true);
      Promise.resolve(ask).then(function (yes) {
        if (!yes) return;
        var r = call('buyTruck');
        if (r && r.ok) { why.hidden = true; stamp(card, 'Yours!'); onBought(); } else refuse(card, why, (r && r.reason) || 'The truck is not for sale right now.');
        onChange();
      });
    }
    return {
      el: h('div', { class: 'camp-shop' }, card),
      refresh: function (st) {
        var un = !!call('truckUnlocked');
        reqU.set(un, un ? 'Unlocked' : 'Unlock ' + (loc ? loc.name : 'a bigger spot') + ' or sell ' + moneyShort(T.unlockLifetime) + ' in total');
        reqC.set(num(st.cash) + 1e-9 >= cost, moneyShort(cost) + ' in cash');
        btn.setAttribute('aria-disabled', un && num(st.cash) + 1e-9 >= cost ? 'false' : 'true');
      },
      frame: function (t) { paintPostcard(cv, 'home', t, null); }
    };
  }

  /* ---- the campaign (once you own it) ---- */
  function campaignView() {
    var st0 = SS.state, tr0 = truckOf(st0);
    if (!cityOf(campSel)) campSel = (travelling(tr0) && tr0.route.to) || tr0.at || 'home';
    var maxT = 1, maxD = 1, maxP = 1;
    D.cities.forEach(function (c) { maxT = Math.max(maxT, c.traffic); maxD = Math.max(maxD, c.demand); maxP = Math.max(maxP, c.tolerance); });

    /* status bar */
    var statusT = h('strong', { class: 'camp-status-t' }), statusS = h('span', { class: 'camp-status-s' });
    var sw = openSwitch(), price = truckPriceBox(tr0);
    var homeT = h('span'), homeBtn = h('button', { class: 'btn btn--sm camp-home', type: 'button', onclick: function () { campSel = 'home'; go('home'); } }, I('home'), homeT);
    var note = h('p', { class: 'camp-note', hidden: true }, I('info'), h('span'));
    var bar = h('section', { class: 'panel camp-bar' },
      h('div', { class: 'camp-status' }, h('span', { class: 'camp-status-ico', html: SS.icon('truck') }), h('div', { class: 'camp-status-text' }, statusT, statusS)),
      h('div', { class: 'camp-ctl' }, sw, h('div', { class: 'camp-price' }, h('span', { class: 'label' }, 'Cup price'), price), homeBtn));

    /* map */
    var map = h('div', { class: 'camp-map', role: 'group', 'aria-label': 'Map of the country. Pick a town to see what trading there is like.', html: mapSvg() });
    var art = h('canvas', { class: 'camp-art', 'aria-hidden': 'true', style: 'position:absolute;inset:0;width:100%;height:100%;display:block' });
    map.prepend(art);
    var plan = map.querySelector('.camp-plan'), trips = map.querySelectorAll('.camp-trip');
    var marker = h('span', { class: 'camp-marker', 'aria-hidden': 'true' }, h('span', { class: 'camp-marker-in', html: pinArt('truck') }));
    var pins = {};
    D.cities.forEach(function (c) {
      var b = h('button', { class: 'camp-pin' + (c.id === 'home' ? ' is-home' : ''), type: 'button', style: 'left:' + (c.x * 100).toFixed(2) + '%;top:' + (c.y * 100).toFixed(2) + '%',
        onclick: function () { if (campSel !== c.id) { SS.sfx('click'); campSel = c.id; refresh(); } } },
        h('span', { class: 'camp-pin-dot', html: pinArt(c.id === 'home' ? 'stand' : 'pin') }), h('span', { class: 'camp-pin-l' }, c.name),
        h('span', { class: 'camp-pin-s', 'aria-hidden': 'true' }, initials(c.name)));   // the short tag a narrow map shows instead
      pins[c.id] = b; map.append(b);
    });
    map.append(marker);

    /* the picked town */
    var cv = h('canvas', { class: 'camp-cv' });
    var dTag = h('span', { class: 'chip camp-city-tag', hidden: true });
    var dName = h('h3', { class: 'display camp-city-name' }), dBlurb = h('p', { class: 'camp-city-blurb' });
    var dStats = h('dl', { class: 'camp-stats' }), dWx = h('div', { class: 'camp-wx' }), dEst = h('div', { class: 'camp-est' });
    var goT = h('span'), goBtn = h('button', { class: 'btn btn--go camp-go', type: 'button', onclick: function () { go(campSel); } }, I('truck'), goT);
    var why = h('p', { class: 'shop-why', role: 'alert', hidden: true });
    var detail = h('section', { class: 'panel camp-city', 'aria-label': 'Town details' },
      h('div', { class: 'camp-postcard' }, cv, dTag),
      h('div', { class: 'camp-city-body' }, dName, dBlurb, dStats, dWx, dEst, goBtn, why), stampEl());

    /* campaign book */
    var totals = h('dl', { class: 'camp-totals' }), stamps = h('ul', { class: 'camp-stamps' });
    var book = h('section', { class: 'camp-book' },
      h('div', { class: 'camp-book-part' }, h('h3', { class: 'display res-sec-title' }, I('chart'), 'Campaign So Far'), totals),
      h('div', { class: 'camp-book-part' }, h('h3', { class: 'display res-sec-title' }, I('pin'), 'Towns Visited'), stamps));

    function go(id) {
      var r = call('truckGo', id);
      if (r && r.ok) { why.hidden = true; stamp(detail, id === 'home' ? 'Heading home!' : 'Road trip!'); }
      else refuse(detail, why, (r && r.reason) || 'The truck cannot set off right now.');
      onChange();
    }
    var keys = {};
    function refresh(st) {
      st = st || SS.state;
      var tr = truckOf(st);
      if (!st || !tr) return;
      var prepNow = st.phase === 'prep', moving = travelling(tr), at = cityOf(tr.at) || cityOf('home'), dest = moving ? tr.route.to : null;
      var plan0 = moving && prepNow && num(tr.route.left) >= num(tr.route.total), away = moving && !plan0;   // plan0: planned this morning, still parked
      var sell = !moving && at.id !== 'home';
      txt(statusT, truckLine(st, tr));
      txt(statusS, sell && tr.open ? 'Rent ' + money(at.rent) + ' a day while it trades. Park it to pay nothing.' : moving ? 'No sales and no rent while it is on the road.' : at.id === 'home' ? 'Pick a town on the map to start a road trip.' : 'Parked: no rent, no sales.');
      sw.set(tr, prepNow && sell); sw.hidden = !sell;
      price.set(tr, prepNow);
      homeBtn.hidden = (at.id === 'home' && !moving) || dest === 'home' || away;
      txt(homeT, plan0 && at.id === 'home' ? 'Cancel the trip' : 'Bring it home');
      homeBtn.disabled = !prepNow;
      var nt = planNote(st);
      note.hidden = !nt; txt(note.lastChild, nt);

      /* pins and lines */
      art._show = ',' + [campSel, away ? '' : at.id, dest || ''].join(',') + ',';
      paintMap(art);
      D.cities.forEach(function (c) {
        var b = pins[c.id], visited = (tr.visited || []).indexOf(c.id) >= 0;
        cls(b, 'is-sel', c.id === campSel); cls(b, 'is-here', !away && c.id === at.id); cls(b, 'is-dest', c.id === dest); cls(b, 'is-visited', visited);
        b.children[1].style.display = art._names && art._show.indexOf(',' + c.id + ',') < 0 ? 'none' : '';   // its name is lettered on the map
        b.setAttribute('aria-pressed', String(c.id === campSel));
        b.setAttribute('aria-label', c.name + (!away && c.id === at.id ? ', the truck is here' : c.id === dest ? ', the truck is heading here' : '') +
          (c.rent > 0 ? ', rent ' + moneyShort(c.rent) + ' a day' : '') + (visited && c.id !== 'home' ? ', visited' : ''));
      });
      var tripD = moving && cityOf(tr.route.from) ? arcD(cityOf(tr.route.from), cityOf(dest)) : '';
      trips.forEach(function (p) { p.setAttribute('d', tripD); });
      var sel = cityOf(campSel) || at, from = moving ? truckSpot(st, tr) : at;
      plan.setAttribute('d', sel.id === (dest || at.id) ? '' : arcD(from, sel));

      /* details: rebuilt only when something they show changed */
      var e = tripTo(sel.id) || {}, here = !away && sel.id === at.id, isDest = sel.id === dest, days = here ? 0 : Math.max(0, Math.round(num(e.days)));
      var day = num(st.day) + (prepNow ? 0 : 1) + days, wx = sel.id === 'home' ? null : cityWx(sel.id, day);
      var k = [sel.id, st.phase, st.day, tr.at, dest, tr.open, tr.price, Math.round(num(st.cash)), JSON.stringify(e), wx && wx.type].join('|');
      if (keys.detail !== k) { keys.detail = k; paintDetail(st, tr, sel, e, here, isDest, days, day, wx, prepNow, plan0, away); }

      var tot = tr.total || {}, tk = JSON.stringify(tot);
      if (keys.tot !== tk) {
        keys.tot = tk;
        var pr = num(tot.profit), costs = num(tot.costs);
        totals.replaceChildren.apply(totals, [['calendar', 'Days traded', int(num(tot.days)), ''], ['cup', 'Cups sold', int(num(tot.cups)), ''], ['coin', 'Sales', money(num(tot.revenue)), ''],
          ['fuel', 'Costs', costs > 0 ? '-' + money(costs) : money(0), costs > 0 ? 'bad' : ''], ['trophy', 'Profit', money(pr), pr > 0.004 ? 'good' : pr < -0.004 ? 'bad' : '']].map(function (d) {
          return h('div', { class: 'camp-total' }, h('dt', null, I(d[0]), d[1]), h('dd', { class: 'display num ' + d[3] }, d[2]));
        }));
      }
      var vk = (tr.visited || []).join(',');
      if (keys.vis !== vk) {
        keys.vis = vk;
        stamps.replaceChildren.apply(stamps, D.cities.filter(function (c) { return c.id !== 'home'; }).map(function (c, i) {
          var on = (tr.visited || []).indexOf(c.id) >= 0;
          return h('li', { class: 'camp-stamp' + (on ? ' is-on' : ''), style: '--i:' + i + ';--r:' + ((i * 37) % 17 - 8) + 'deg' },
            h('span', { class: 'camp-stamp-ring', 'aria-hidden': 'true' }, h('b', { class: 'display' }, initials(c.name))),
            h('span', { class: 'camp-stamp-l' }, c.name, h('span', { class: 'hud-sr' }, on ? ', visited' : ', not yet visited')));
        }));
      }
    }
    function paintDetail(st, tr, sel, e, here, isDest, days, day, wx, prepNow, plan0, away) {
      var home = sel.id === 'home', fuel = num(e.fuel), rent = num(e.rent != null ? e.rent : sel.rent);
      txt(dName, sel.name);
      txt(dBlurb, sel.blurb || '');
      dTag.hidden = !(here || isDest || (tr.visited || []).indexOf(sel.id) >= 0);
      txt(dTag, here ? 'The truck is here' : isDest ? 'On the way' : 'Visited');
      cls(dTag, 'chip--lemon', here || isDest);
      function stat(icon, label, value, meter) {
        return h('div', { class: 'camp-stat' }, h('dt', null, I(icon), label), h('dd', null, h('b', { class: 'num' }, value),
          meter ? h('span', { class: 'meter camp-meter', style: '--v:' + SS.clamp(meter[0], 0.04, 1).toFixed(3) + ';--meter-fill:' + meter[1], 'aria-hidden': 'true' }, h('i')) : null));
      }
      var thirst = sel.demand >= 1.5 ? 'Parched' : sel.demand >= 1.15 ? 'Thirsty' : sel.demand >= 0.95 ? 'Normal' : 'Low';
      var tol = Math.round((sel.tolerance - 1) * 100);
      dStats.replaceChildren.apply(dStats, (home ? [] : [
        stat('people', 'Foot traffic', int(sel.traffic) + ' a day', [sel.traffic / maxT, 'var(--sky)']),
        stat('drop', 'Thirst', thirst, [sel.demand / maxD, 'var(--coral)']),
        stat('tag', 'Spending', tol > 0 ? 'Pays ' + tol + '% more' : 'Usual prices', [sel.tolerance / maxP, 'var(--lemon)']),
        stat('pin', 'Rent', money(rent) + ' a day')
      ]).concat([
        stat('fuel', 'Fuel from here', isDest ? 'Paid' : here ? 'None' : money(fuel)),
        stat('road', 'Travel', here ? 'Already here' : isDest ? int(Math.max(0, num(tr.route.left))) + ' ' + plural(num(tr.route.left), 'day') + ' left' : int(days) + ' ' + plural(days, 'day'))
      ]));

      dWx.replaceChildren();
      if (wx) {
        var wd = D.weather[wx.type];
        dWx.append(h('span', { class: 'camp-wx-ico', html: SS.icon(wd.icon) }),
          h('div', null, h('span', { class: 'label' }, (days === 0 && prepNow ? 'Today' : 'Day ' + int(day)) + (wx.sure < 1 ? ' forecast' : ' weather')),
            h('strong', null, wd.name + ' · ' + SS.fmtTemp(wx.temp))),
          wx.sure < 1 ? h('span', { class: 'chip camp-wx-sure' }, 'about ' + Math.round(wx.sure * 100) + '% sure') : null);
      }
      dWx.hidden = !wx;

      dEst.replaceChildren();
      dEst.className = 'camp-est';
      var lo = e.lo, hi = e.hi;
      if (home) dEst.append(h('p', null, 'Parked at home the truck pays no rent and sells nothing. Handy between road trips.'));
      else if (typeof lo !== 'number' || typeof hi !== 'number') dEst.append(h('p', null, 'No estimate yet for ' + sel.name + '.'));
      else {
        var tone = hi < 0 ? 'bad' : lo < 0 ? 'meh' : 'good', mid = (lo + hi) / 2;
        dEst.classList.add('is-' + tone);
        dEst.append(
          h('div', { class: 'camp-est-top' }, h('span', { class: 'label' }, 'A day of trading'),
            h('span', { class: 'chip camp-verdict' }, I(tone === 'good' ? 'faceHappy' : tone === 'meh' ? 'faceMeh' : 'faceSad'), tone === 'good' ? 'Worth it' : tone === 'meh' ? 'Risky' : 'Losing money')),
          h('strong', { class: 'display num camp-est-range' }, signed(lo) === signed(hi) ? signed(lo) : signed(lo) + ' to ' + signed(hi)),   // a sold-out day has one answer, not a range
          h('p', null, (typeof e.cupsLo === 'number' ? (int(e.cupsLo) === int(e.cupsHi) ? int(e.cupsLo) : int(e.cupsLo) + ' to ' + int(e.cupsHi)) + ' cups at ' + money(num(tr.price)) + ', after ' + money(rent) + ' rent and supplies. ' : 'After rent and supplies. ') +
            (tone === 'bad' ? 'Even a good day here loses money: try a lower price or a cheaper town.' : tone === 'meh' ? 'A good day pays the rent, a slow one does not.' : 'It should beat the rent even on a slow day.') +
            (num(e.sure) > 0 && num(e.sure) < 0.7 ? ' The forecast is shaky, so the weather may not play along.' : '') +
            (!here && !isDest && fuel > 0 && mid > 0 ? ' The fuel pays for itself in about ' + int(Math.max(1, Math.ceil(fuel / mid))) + ' ' + plural(Math.max(1, Math.ceil(fuel / mid)), 'day') + '.' : '')));
      }

      var can = prepNow && !away && !isDest && (!here || plan0);
      txt(goT, !prepNow ? 'Plan trips in the morning' : away ? 'On the road' : isDest ? (plan0 ? 'Leaves when you open' : 'On its way') : here ? (plan0 ? 'Stay here, cancel the trip' : 'The truck is here')
        : (home ? 'Bring it home' : plan0 ? 'Drive here instead' : 'Drive here') + (fuel > 0 ? ' · ' + money(fuel) + ' fuel' : ''));
      goBtn.disabled = !can;
      if (can) why.hidden = true;
    }

    var el = h('div', { class: 'camp-own' }, bar, note, h('div', { class: 'camp-main' }, h('section', { class: 'camp-map-box' }, map), detail, book));
    var lastSpot = '';
    return {
      el: el, refresh: refresh,
      frame: function (t) {
        var st = SS.state, tr = truckOf(st);
        if (!tr) return;
        if (paintMap(art)) refresh(st);
        var sel = cityOf(campSel) || cityOf('home');
        paintPostcard(cv, sel.id, t, sel.id === 'home' ? null : cityWx(sel.id, num(st.day)));
        var s = truckSpot(st, tr), k = (s.x * 100).toFixed(2) + '|' + (s.y * 100).toFixed(2) + '|' + s.flip + '|' + s.parked;
        if (k !== lastSpot) {
          lastSpot = k;
          marker.style.left = (s.x * 100).toFixed(2) + '%'; marker.style.top = (s.y * 100).toFixed(2) + '%';
          cls(marker, 'is-flip', s.flip); cls(marker, 'is-parked', s.parked); cls(marker, 'is-moving', !s.parked);
        }
      }
    };
  }

  function buildCampaign() {
    var strip = cashStrip(), root = h('div', { class: 'camp' }), view = null, owned = null, hold = false;
    function swap() {
      owned = !!truckOf(SS.state);
      view = owned ? campaignView() : buildShowroom(function () { hold = true; setTimeout(function () { hold = false; refresh(); }, 1100); });
      root.replaceChildren(h('div', { class: 'shop-bar' }, strip.el), view.el);
    }
    function refresh() {
      var st = SS.state;
      if (!st) return;
      strip.refresh();
      if (!hold && !!truckOf(st) !== owned) swap();
      view.refresh(st);
      if (SS.reduced() && view.frame) view.frame(0);
    }
    swap(); refresh();
    campLoop(root, function (t) { if (view.frame) view.frame(t); });
    return { el: root, refresh: refresh };
  }

  /* ---- prep card: where the truck is, today's weather there, open / park, price, the campaign button ---- */
  function truckPrepSlot() {
    var el = h('div', { class: 'prep-truck-slot prep-in', style: '--i:2', hidden: true }), kind = null, card = null;
    function mapBtn(label) { return h('button', { class: 'btn btn--sm btn--sky prep-truck-btn', type: 'button', onclick: function () { SS.sfx('click'); open('campaign'); } }, I('map'), label); }
    function saleCard() {
      var T = D.truck || {};
      return { el: h('section', { class: 'panel prep-truck prep-truck--sale' },
        h('span', { class: 'prep-truck-ico', html: SS.icon('truck') }),
        h('div', { class: 'prep-truck-main' }, h('span', { class: 'label' }, 'For sale'), h('strong', { class: 'prep-truck-title' }, 'A Food Truck of Your Own'),
          h('p', { class: 'prep-truck-line' }, 'Take your lemonade on a road trip for ' + moneyShort(num(T.cost)) + '.')),
        mapBtn('Take a look')) };
    }
    function ownCard() {
      var tr0 = truckOf(SS.state), line = h('strong', { class: 'prep-truck-title' }), sub = h('p', { class: 'prep-truck-line' });
      var wx = h('span', { class: 'chip chip--sky prep-truck-wx', hidden: true }), sw = openSwitch(), price = truckPriceBox(tr0);
      var ctl = h('div', { class: 'prep-truck-ctl' }, sw, h('div', { class: 'camp-price' }, h('span', { class: 'label' }, 'Cup price'), price));
      var el2 = h('section', { class: 'panel prep-truck' },
        h('div', { class: 'prep-truck-top' }, h('span', { class: 'prep-truck-ico', html: SS.icon('truck') }),
          h('div', { class: 'prep-truck-main' }, h('span', { class: 'label' }, 'Food truck'), line, sub), mapBtn('Campaign')),
        ctl);
      return { el: el2, refresh: function (st, tr) {
        var moving = travelling(tr), at = cityOf(tr.at) || cityOf('home'), sell = !moving && at.id !== 'home', w = sell ? cityWx(at.id, num(st.day)) : null;
        txt(line, truckLine(st, tr));
        var pi = sell && tr.open && st.phase === 'prep' ? call('prepInfo') : null, short = !!(pi && pi.truckShut);
        txt(sub, sell ? (tr.open ? 'Rent ' + money(at.rent) + ' today. ' + (short ? 'After your shopping you cannot pay it, so it stays shut.' : '') : 'Parked today: no rent. ') + (short ? '' : 'Same recipe as the stand.') : moving ? 'No sales or rent until it arrives.' : 'Pick a town on the campaign map.');
        cls(sub, 'is-bad', short);
        wx.hidden = !w;
        if (w && wx._k !== w.type + w.temp) { wx._k = w.type + w.temp; wx.replaceChildren(I(D.weather[w.type].icon), D.weather[w.type].name + ' ' + SS.fmtTemp(w.temp)); }
        if (wx.parentNode !== sub.parentNode) sub.parentNode.insertBefore(wx, sub);
        ctl.hidden = !sell;
        sw.set(tr, st.phase === 'prep'); price.set(tr, st.phase === 'prep');
      } };
    }
    function refresh() {
      var st = SS.state, tr = truckOf(st), k = tr ? 'own' : call('truckUnlocked') ? 'sale' : '';
      if (k !== kind) {
        kind = k; card = k === 'own' ? ownCard() : k === 'sale' ? saleCard() : null;
        if (card) el.replaceChildren(card.el); else el.replaceChildren();
        el.hidden = !card;
      }
      if (card && card.refresh) card.refresh(st, tr);
    }
    refresh();
    return { el: el, refresh: refresh };
  }

  /* ---- results: the truck's day as extra tally rows (stand subtotal, truck lines, truck profit); the existing total becomes the combined one ---- */
  function truckResultRows(raw, st) {
    var t = raw && raw.truck;
    if (!t || typeof t !== 'object') return [];
    var c = cityOf(t.city) || cityOf('home'), status = TRUCK_SAYS[t.status] ? t.status : 'parked', rows = [];
    var tp = num(t.profit), sp = raw.standProfit != null ? num(raw.standProfit) : num(raw.profit) - tp;
    function tone(v) { return v > 0.004 ? 'good' : v < -0.004 ? 'bad' : ''; }
    function row(icon, label, value, tn, extra) { return h('div', { class: 'res-row' + (extra ? ' ' + extra : '') }, h('dt', null, icon ? I(icon) : null, label), h('dd', { class: 'num ' + (tn || '') }, value)); }
    function counted(el, v) { var dd = el.lastChild; el._in = function (instant) { SS.countTo(dd, v, { from: 0, ms: instant ? 0 : 700 }); }; return el; }
    rows.push(counted(row('stand', 'Stand profit', money(sp), tone(sp), 'res-row--sub'), sp));
    var wx = t.weather && D.weather[t.weather.type];
    rows.push(h('div', { class: 'res-row res-row--truck' }, h('dt', null, I('truck'), h('span', null, 'Food truck · ' + c.name)),
      h('dd', null, h('span', { class: 'chip res-truck-chip res-truck-chip--' + status }, wx ? I(wx.icon) : null, TRUCK_SAYS[status]))));
    var r = truckOf(st) && truckOf(st).route, left = r ? Math.max(0, Math.round(num(r.left))) : 0, to = r && cityOf(r.to);
    var news = status === 'arrived' ? (c.id === 'home' ? 'Back home, parked next to your stand.' : 'Rolled into ' + c.name + (num(t.cups) > 0 ? ' and opened straight away.' : '. Ready to trade tomorrow.'))
      : status === 'travelling' ? 'On the road' + (to ? ' to ' + to.name : '') + (left > 0 ? ', ' + left + ' ' + plural(left, 'day') + ' to go.' : '.')
      : status === 'parked' ? (c.id === 'home' ? 'Parked next to your stand.' : 'Parked in ' + c.name + ': no rent, no sales.') : '';
    if (news) rows.push(h('div', { class: 'res-row res-row--note' }, h('dt', null, news)));
    if (num(t.cups) > 0 || status === 'trading') rows.push(row('cup', 'Truck cups', int(num(t.cups))), row('coin', 'Truck sales', signed(num(t.revenue)), num(t.revenue) > 0 ? 'good' : ''));
    if (num(t.supplies) > 0) rows.push(row('lemon', 'Truck supplies', '-' + money(num(t.supplies)), 'bad'));
    if (num(t.rent) > 0) rows.push(row('pin', 'Rent in ' + c.name, '-' + money(num(t.rent)), 'bad'));
    if (num(t.fuel) > 0) rows.push(row('fuel', 'Fuel', '-' + money(num(t.fuel)), 'bad'));
    rows.push(counted(row('truck', 'Truck profit', money(tp), tone(tp), 'res-row--sub'), tp));
    return rows;
  }

  /* truck events refresh the prep card and an open modal like the other sim events (registered here to keep this section self-contained) */
  var coachSeen = { st: null, on: false };
  /** a coach toast the moment the truck first goes on sale in this session */
  function truckCoach() {
    var st = SS.state;
    if (!st || !st.stats || st.phase === 'title') return;
    var on = !truckOf(st) && !!call('truckUnlocked');
    if (coachSeen.st === st && on && !coachSeen.on && SS.UI && SS.UI.toast) SS.UI.toast('A food truck is for sale! Find it on your morning prep card.', 'good', 'truck');
    coachSeen.st = st; coachSeen.on = on;
  }
  if (SS.on) {
    ['truck:buy', 'truck:set', 'truck:depart', 'truck:arrive'].forEach(function (e) { SS.on(e, function () { onChange(); }); });
    ['phase', 'location:unlock', 'truck:buy'].forEach(function (e) { SS.on(e, truckCoach); });
  }

  /* ------------------------------------------------------------------ *
   * CUSTOMISE: the stand's and the food truck's looks. Rules live in sim.js (customBuy / customSet / customAppeal);
   * this screen lets the player try a look on a live preview before paying for it.
   * ------------------------------------------------------------------ */
  var cusTab = 'stand', DECOR_MAX = 4;
  var NAME_OK = /^[A-Z0-9 &'!.\-]*$/;                     // what sim.js keeps on a sign
  var SLOT = {
    paint: ['Paint', 'paint'], trim: ['Trim', 'brush'], accent: ['Accent', 'brush'], awning: ['Awning', 'awning'], sign: ['Sign', 'sign'],
    layout: ['Layout', 'stand'], decor: ['Decorations', 'decor'], wrap: ['Wrap', 'gift'], topper: ['Roof topper', 'star'], lights: ['Lights', 'sparkle'], name: ['Name', 'tag']
  };
  var SWATCH = { paint: 1, trim: 1, accent: 1, awning: 1, wrap: 1 };
  var OPT_ICON = {
    sign: { classic: 'sign', chalk: 'recipe', wood: 'sign', marquee: 'sparkle', neon: 'sun', gold: 'crown' },
    layout: { classic: 'stand', flipped: 'stand', showcase: 'lemon' },
    decor: { flowers: 'locPark', bunting: 'decor', lights: 'sparkle', balloons: 'gift', plant: 'lemon', menu: 'recipe', fountain: 'drink' },
    topper: { none: 'close', lemon: 'lemon', cup: 'drink', horn: 'speaker', crown: 'crown' },
    lights: { none: 'close', bulbs: 'sparkle', neon: 'sun' }
  };
  var CHEER = ['Looking zesty!', 'Now that is a-peel-ing.', 'Fresh look, fresh lemons!', 'Ooh, fancy!', 'Main-squeeze material.', 'Customers will stop and stare.'];
  function squeezy(pose) { var U = SS.UI; return U && U.squeezy ? U.squeezy(pose) : h('span'); }
  function pick1(a) { return a[Math.floor(Math.random() * a.length)]; }
  function lookOf(st, target) { var c = st && st.custom; return (c && c[target]) || D.customDefaults()[target]; }
  function cusOwned(st, target, slot, o) {
    var S = sim(), v = S && S.customOwned ? safe('customOwned', function () { return S.customOwned(target, slot, o.id); }) : undefined;
    if (typeof v === 'boolean') return v;
    return !(o.cost > 0) || ((st.custom && st.custom.owned) || []).indexOf(target + '.' + slot + '.' + o.id) >= 0;
  }
  /** why an option is still locked, or '' */
  function cusLock(st, o) {
    if (!o.req) return '';
    if (o.req === 'truck') return st.truck ? '' : 'Buy the food truck first.';
    if ((st.milestonesDone || []).indexOf(o.req) >= 0) return '';
    var m = D.byId(D.milestones, o.req);
    if (m && chapterOf(m) === 2) return 'Unlocks with "' + m.title + '" (Chapter 2)' + (ch2On() ? ': ' + m.desc : '.');
    return m ? 'Unlocks with the goal "' + m.title + '": ' + m.desc : 'Not unlocked yet.';
  }
  /** sim.js sells looks only while the stand is closed (equipping works any time) */
  function cusClosed(st) { return st.phase === 'day' ? 'You can buy it after you close for the day. Try it on now!' : ''; }
  /** the style bonus of a look: option appeal summed and capped, the same sum sim.js makes */
  function cusAppeal(target, look) {
    var cat = D.custom[target], a = 0;
    D.customSlots[target].forEach(function (slot) {
      if (!Array.isArray(cat[slot])) return;
      (slot === 'decor' ? look.decor || [] : [look[slot]]).forEach(function (id) { var o = D.byId(cat[slot], id); if (o && o.appeal) a += o.appeal; });
    });
    return Math.min(a, D.custom.appealCap);
  }
  function plusPct(a) { return '+' + Math.round(num(a) * 100) + '%'; }
  function truckPaint(look) { var o = D.byId(D.custom.truck.paint, look.paint); return (o && o.color) || '#ffd83d'; }
  /** a reward look from a Chapter 2 goal: it gets a gold frame */
  function cusGold(o) { var m = o.req && D.byId(D.milestones, o.req); return !!m && chapterOf(m) === 2; }
  /** the little picture on an option: a colour swatch (with its pattern), an icon, or Squeezy */
  /* the looks that show Squeezy, each in the pose it wears in the scene: [pose, finish and outfit] (the statue is the mascot's own gold) */
  var SQ_LOOK = { squeezy: ['talk'], cutout: ['wave'], costume: ['cheer'], statue: ['proud', { gold: true, outfit: 'ceo' }] };
  function sqArt(look) {
    var M = SS.Mascot, src = look[1] && M && M.src ? safe('mascot art', function () { return M.src(look[0], look[1]); }) : '';
    return src ? h('span', { class: 'sq', 'aria-hidden': 'true' }, h('img', { src: src, alt: '', draggable: 'false' })) : squeezy(look[0]);
  }
  function optArt(slot, o, look) {
    var art = h('span', { class: 'cus-art' }), sq = SQ_LOOK[o.id];
    if (SWATCH[slot]) {
      art.className = 'cus-art cus-sw' + (o.pattern ? ' cus-pat--' + o.pattern : '') + (slot === 'wrap' ? ' cus-pat--' + o.id : '') + (!o.color && !o.colors && slot !== 'wrap' ? ' cus-sw--classic' : '');
      if (o.colors) {
        var n = o.colors.length < 3 ? 4 : o.colors.length, s = [], i;
        for (i = 0; i < n; i++) s.push(o.colors[i % o.colors.length] + ' ' + (i * 100 / n) + '% ' + ((i + 1) * 100 / n) + '%');
        art.style.background = 'linear-gradient(90deg,' + s.join(',') + ')';
      } else if (o.color || slot === 'wrap') art.style.setProperty('--c', o.color || truckPaint(look));
      if (sq) art.append(sqArt(sq));
    } else if (sq) art.append(sqArt(sq));
    else art.innerHTML = SS.icon((OPT_ICON[slot] && OPT_ICON[slot][o.id]) || SLOT[slot][1]);
    if (o.id === 'flipped') art.classList.add('is-flip');
    return art;
  }

  function buildCustom() {
    var strip = cashStrip(), raf = 0, seen = false, frames = 0, failed = {}, tabs = {};
    var v = { target: cusTab, trial: null, name: null, opts: [], decorN: null, tryKey: '' };
    var canvas = h('canvas', { class: 'cus-canvas', 'aria-hidden': 'true' });
    var bonus = h('b', { class: 'num' }), bonusNote = h('span', { class: 'cus-bonus-note num' });
    var stage = h('div', { class: 'cus-stage' }, canvas,
      h('span', { class: 'chip chip--lemon cus-bonus', title: 'A good-looking business pulls in more customers' }, I('people'), h('span', null, bonus, ' customers'), bonusNote));
    var tryArt = h('span', { class: 'cus-try-art' }), tryName = h('b', { class: 'cus-try-name' }), tryNote = h('span', { class: 'cus-try-note' });
    var buyT = h('span'), buyBtn = h('button', { class: 'btn btn--primary btn--sm cus-buy', type: 'button', onclick: buy }, I('coin'), buyT);
    var tryBar = h('div', { class: 'cus-try', hidden: true }, tryArt, h('div', { class: 'cus-try-text' }, tryName, tryNote), buyBtn,
      h('button', { class: 'btn btn--icon btn--sm cus-try-x', type: 'button', 'aria-label': 'Stop trying this on', onclick: function () { SS.sfx('click'); v.trial = null; refresh(); } }, I('close')));
    var sayT = h('span', { class: 'cus-say-text' }), say = h('p', { class: 'cus-say', role: 'status' }, squeezy('talk'), sayT);
    var list = h('div', { class: 'cus-list' });
    function tab(k, label, icon) {
      return (tabs[k] = h('button', { class: 'tab shop-tab cus-tab', type: 'button', role: 'tab', onclick: function () { if (v.target !== k) { SS.sfx('tab'); setTab(k); } } }, I(icon), h('span', null, label)));
    }
    var root = h('div', { class: 'cus' },
      h('div', { class: 'cus-side' }, h('div', { class: 'tabs shop-tabs cus-tabs', role: 'tablist' }, tab('stand', 'Stand', 'stand'), tab('truck', 'Truck', 'truck')), stage, tryBar, say),
      h('div', { class: 'cus-main' }, strip.el, list));

    function tell(text, bad) { txt(sayT, text); cls(say, 'is-bad', !!bad); restart(say, 'cus-say-pop'); }
    function nope(text) { SS.sfx('error'); restart(v.trial ? tryBar : say, 'shop-shake'); tell(text, true); }
    function preview(st) {
      var base = lookOf(st, v.target), pv = Object.assign({}, base, { decor: (base.decor || []).slice() }), t = v.trial;
      if (t && t.slot === 'decor') { if (pv.decor.indexOf(t.o.id) < 0 && pv.decor.length < DECOR_MAX) pv.decor.push(t.o.id); }
      else if (t) pv[t.slot] = t.o.id;
      if (v.name) pv.name = v.name;
      return pv;
    }
    function isOn(look, slot, id) { return slot === 'decor' ? (look.decor || []).indexOf(id) >= 0 : look[slot] === id; }

    /* picking: an owned option goes on at once; anything else is tried on first, and the bar under the preview sells it */
    function pick(slot, o) {
      var st = SS.state, look = lookOf(st, v.target);
      if (!st) return;
      if (!cusOwned(st, v.target, slot, o)) { SS.sfx('click'); v.trial = v.trial && v.trial.o === o ? null : { slot: slot, o: o }; refresh(); return; }
      v.trial = null;
      if (slot !== 'decor' && look[slot] === o.id) { refresh(); return; }
      if (slot === 'decor' && !isOn(look, slot, o.id) && (look.decor || []).length >= DECOR_MAX) { nope('The stand fits ' + DECOR_MAX + ' decorations. Take one down first.'); refresh(); return; }
      equip(slot, o);
    }
    function equip(slot, o) {
      var S = sim(), target = v.target, r = S && S.customSet ? safe('customSet', function () { return S.customSet(target, slot, o.id); }) : null;
      if (!r || !r.ok) { nope((r && r.reason) || 'Customising is still being set up.'); return; }
      tell(isOn(lookOf(SS.state, target), slot, o.id) ? o.label + ' on. ' + pick1(CHEER) : o.label + ' taken down.');
      refresh();
    }
    function buy() {
      var st = SS.state, t = v.trial, S = sim();
      if (!st || !t) return;
      var lock = cusLock(st, t.o) || cusClosed(st);
      if (lock) { nope(lock); return; }
      if (num(st.cash) + 1e-9 < t.o.cost) { nope('You need ' + money(t.o.cost - num(st.cash)) + ' more for ' + t.o.label + '.'); return; }
      var r = S && S.customBuy ? safe('customBuy', function () { return S.customBuy(v.target, t.slot, t.o.id); }) : null;
      if (!r || !r.ok) { nope((r && r.reason) || 'Customising is still being set up.'); return; }
      v.trial = null;
      restart(stage, 'cus-stage-pop');
      var look = lookOf(SS.state, v.target);
      if (isOn(look, t.slot, t.o.id)) { tell(t.o.label + ' is yours. ' + pick1(CHEER)); refresh(); }
      else if (t.slot === 'decor' && (look.decor || []).length >= DECOR_MAX) { tell(t.o.label + ' is yours. Take a decoration down to put it up.'); refresh(); }
      else equip(t.slot, t.o);
    }

    function nameField(target) {
      var max = (D.custom.nameMax && D.custom.nameMax[target]) || 14, id = 'cus-name-' + target, timer = 0;
      var count = h('span', { class: 'cus-name-n num', 'aria-hidden': 'true' }), msg = h('span', { class: 'cus-name-msg', id: id + '-msg' });
      var inp = h('input', { class: 'cus-name-in display', id: id, type: 'text', maxlength: String(max), autocomplete: 'off', autocapitalize: 'characters',
        spellcheck: 'false', enterkeyhint: 'done', 'aria-label': target === 'truck' ? 'Truck name' : 'Stand name', 'aria-describedby': id + '-msg' });
      inp.value = lookOf(SS.state, target).name || '';
      function check() {
        var raw = inp.value.toUpperCase(), t = raw.replace(/\s+/g, ' ').trim();
        var bad = !t ? 'Give it a name.' : !NAME_OK.test(raw) ? 'Letters, numbers, spaces and & \' ! . - only.' : '';
        txt(count, raw.length + '/' + max);
        txt(msg, bad || (t === lookOf(SS.state, target).name ? 'This is on your sign.' : 'Looks great. It goes on the sign as you type.'));
        cls(msg, 'is-bad', !!bad); inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
        v.name = bad ? null : t; kick();
        return bad ? '' : t;
      }
      function commit() {
        clearTimeout(timer);
        var t = check(), S = sim();
        if (!t || t === lookOf(SS.state, target).name || !S || !S.customSet) return;
        var r = safe('customSet', function () { return S.customSet(target, 'name', t); });
        if (r && r.ok) check(); else if (r) tell(r.reason, true);
      }
      inp.addEventListener('input', function () { check(); clearTimeout(timer); timer = setTimeout(commit, 700); });
      inp.addEventListener('change', commit);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); commit(); } });
      check();
      return h('div', { class: 'cus-name' }, h('div', { class: 'cus-name-row' }, inp, count), msg);
    }
    function teaser() {
      var S = sim(), T = D.truck, loc = D.byId(D.locations, T.unlockLocation);
      var can = S && S.truckUnlocked ? !!safe('truckUnlocked', S.truckUnlocked) : false;
      return h('div', { class: 'panel cus-teaser' }, squeezy('wow'),
        h('h3', { class: 'display cus-teaser-title' }, 'Your Own Food Truck'),
        h('p', null, 'Paint it, wrap it, string up lights and crown it with a giant lemon. Then take it on the road.'),
        h('p', { class: 'cus-hint' }, can ? 'It is ready to buy for ' + moneyShort(T.cost) + '.' : 'Unlocks when you open at ' + (loc ? loc.name : 'Downtown') + ' or reach ' + moneyShort(T.unlockLifetime) + ' in sales.'),
        MODALS.campaign ? h('button', { class: 'btn btn--go', type: 'button', onclick: function () { SS.sfx('click'); open('campaign'); } }, I('truck'), can ? 'Get the truck' : 'See the truck') : null);
    }
    function buildList() {
      var st = SS.state, target = v.target, cat = D.custom[target];
      v.opts = []; v.decorN = null; list.textContent = '';
      if (target === 'truck' && !(st && st.truck)) { list.append(teaser()); return; }
      D.customSlots[target].forEach(function (slot) {
        var head = h('h3', { class: 'cus-sec-title' }, I(SLOT[slot][1]), h('span', null, slot === 'name' ? (target === 'truck' ? 'Truck name' : 'Stand name') : SLOT[slot][0]));
        var sec = h('section', { class: 'cus-sec cus-sec--' + slot }, head);
        if (slot === 'name') { sec.append(nameField(target)); list.append(sec); return; }
        if (!Array.isArray(cat[slot])) return;
        if (slot === 'decor') { head.append(v.decorN = h('span', { class: 'chip num cus-decor-n' })); sec.append(h('p', { class: 'cus-hint' }, 'Up to ' + DECOR_MAX + ' fit on the stand at once. Tap one you own to put it up or take it down.')); }
        var grid = h('div', { class: 'cus-grid' + (SWATCH[slot] ? ' cus-grid--sw' : ''), role: 'group', 'aria-label': SLOT[slot][0] });
        cat[slot].forEach(function (o) {
          var art = optArt(slot, o, lookOf(st, target)), price = h('span', { class: 'cus-price num' });
          var b = h('button', { class: 'cus-opt ' + (SWATCH[slot] ? 'cus-opt--sw' : 'cus-opt--card') + (cusGold(o) ? ' cus-opt--gold' : ''), type: 'button', title: o.label, onclick: function () { pick(slot, o); } },
            art, SWATCH[slot] ? null : h('span', { class: 'cus-opt-name' }, o.label), price, o.appeal ? h('span', { class: 'cus-opt-ap num', 'aria-hidden': 'true' }, plusPct(o.appeal)) : null);
          v.opts.push({ slot: slot, o: o, el: b, art: art, price: price, k: '' });
          grid.append(b);
        });
        sec.append(grid);
        list.append(sec);
      });
    }
    function setTab(k) {
      var st = SS.state;
      cusTab = v.target = k; v.trial = null; v.name = null;
      ['stand', 'truck'].forEach(function (t) { var on = t === k; cls(tabs[t], 'is-on', on); tabs[t].setAttribute('aria-selected', on ? 'true' : 'false'); });
      buildList(); refresh();
      tell(k === 'stand' ? 'Tap anything to try it on. You only pay if you keep it.'
        : st && st.truck ? 'Let\'s make this truck the talk of the nation!' : 'A truck of our own? That would be zest-tastic.');
    }
    function refresh() {
      var st = SS.state, target = v.target, S = sim();
      if (!st) return;
      strip.refresh();
      cls(tabs.truck, 'is-locked', !st.truck);
      var look = lookOf(st, target), pv = preview(st), cash = num(st.cash);
      v.opts.forEach(function (r) {
        var o = r.o, own = cusOwned(st, target, r.slot, o), lock = own ? '' : cusLock(st, o), on = isOn(look, r.slot, o.id), card = !SWATCH[r.slot];
        var k = on ? 'on' : own ? 'own' : lock ? 'lock' : 'buy';
        cls(r.el, 'is-on', on); cls(r.el, 'is-owned', own); cls(r.el, 'is-locked', !!lock);
        cls(r.el, 'is-trial', !!v.trial && v.trial.o === o);
        cls(r.el, 'is-dear', k === 'buy' && cash + 1e-9 < o.cost);
        r.el.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (r.k !== k) {
          r.k = k;
          r.price.replaceChildren.apply(r.price, k === 'on' ? [I('check'), card ? (r.slot === 'decor' ? 'Up' : 'On') : ''] : k === 'own' ? ['Yours'] : k === 'lock' ? [I('lock')] : [o.cost > 0 ? moneyShort(o.cost) : 'Free']);
          r.el.setAttribute('aria-label', o.label + ', ' + (k === 'on' ? 'in use' : k === 'own' ? 'yours, tap to use' : k === 'lock' ? 'locked' : o.cost > 0 ? money(o.cost) + ', tap to try it on' : 'free'));
        }
        if (r.slot === 'wrap') r.art.style.setProperty('--c', truckPaint(pv));
      });
      if (v.decorN) txt(v.decorN, (look.decor || []).length + '/' + DECOR_MAX + ' up');
      var now = S && S.customAppeal ? num(safe('customAppeal', function () { return S.customAppeal(target); })) : cusAppeal(target, look);
      var next = now + cusAppeal(target, pv) - cusAppeal(target, look);
      txt(bonus, plusPct(now));
      txt(bonusNote, v.trial && Math.abs(next - now) > 0.004 ? '→ ' + plusPct(next) : '');
      var t = v.trial;
      tryBar.hidden = !t;
      if (t) {
        var locked = cusLock(st, t.o), lock = locked || cusClosed(st), short = cash + 1e-9 < t.o.cost, key = t.slot + '.' + t.o.id;
        if (v.tryKey !== key) { v.tryKey = key; tryArt.replaceChildren(optArt(t.slot, t.o, pv)); restart(tryBar, 'cus-try-in'); }
        txt(tryName, t.o.label + (SWATCH[t.slot] && t.slot !== 'wrap' ? ' ' + SLOT[t.slot][0].toLowerCase() : ''));
        txt(tryNote, lock || (short ? 'You have ' + money(cash) + '. Keep selling!' : 'Cash ' + money(cash) + ' → ' + money(cash - t.o.cost)));
        buyText(buyT, locked ? 'Locked' : lock ? 'Later' : 'Buy for ' + moneyShort(t.o.cost));
        buyBtn.setAttribute('aria-disabled', lock || short ? 'true' : 'false');
        buyBtn.setAttribute('aria-label', 'Buy ' + t.o.label + ' for ' + money(t.o.cost));
        cls(tryBar, 'is-locked', !!lock);
      } else v.tryKey = '';
      cls(stage, 'is-truckless', target === 'truck' && !st.truck);
      kick();
    }

    /* the live preview: one canvas, drawn only while the screen is open (once per change with reduced motion) */
    function draw(t) {
      var st = SS.state, w = canvas.clientWidth, ht = canvas.clientHeight, key = v.target, drew = false;
      if (!st || !w || !ht) return;
      var dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(w * dpr), ch = Math.round(ht * dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      var g = canvas.getContext('2d'), look = preview(st), A = SS.Actors, V = SS.Vehicles;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, ht);
      g.save();
      try {
        if (key === 'stand' && A && typeof A.drawStandPreview === 'function') { A.drawStandPreview(g, w, ht, look, t); drew = true; }
        else if (key === 'truck' && V && typeof V.drawTruck === 'function') {
          var s = Math.min(w / 400, ht / 345);                     // ~360 long; the tallest roof topper reaches ~330 up
          g.translate(w / 2, ht - 6); g.scale(s, s);
          if (!st.truck) g.globalAlpha = 0.5;
          V.drawTruck(g, look, { t: t, reduced: SS.reduced() }); drew = true;
        }
      } catch (e) { if (!failed[key]) { failed[key] = 1; if (window.console) console.error('[SS.Screens] customise preview failed', e); } }
      g.restore();
      if (!drew && SS.Mascot && SS.Mascot.draw) { g.clearRect(0, 0, w, ht); SS.Mascot.draw(g, w / 2, ht / 2, Math.min(w, ht) * 0.62, { rot: Math.sin(t * 2) * 0.08 }); }
    }
    function frame(now) {
      raf = 0;
      if (root.isConnected) seen = true; else if (seen || ++frames > 240) return;     // closed (or never shown): stop
      draw(SS.reduced() ? 0 : now / 1000);
      if (!SS.reduced()) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    if (window.ResizeObserver) new ResizeObserver(function () { kick(); }).observe(canvas);

    setTab(SS.state && SS.state.truck ? cusTab : 'stand');
    return { el: root, refresh: refresh };
  }

  /* Squeezy's take on the day, for the results card: a pose and a pun picked by how it went */
  function squeezyReact(r, raw) {
    var said, pose, p = num(r.profit), wet = r.weather && (r.weather.type === 'rainy' || r.weather.type === 'storm');
    if (r.bestDay && num(r.profit) > 0) { pose = 'cheer'; said = ['Best day yet! I\'m bursting with zest!', 'Record day! Somebody pinch my peel.']; }
    else if (raw && raw.groceries && p > -0.004) { pose = 'cheer'; said = ['Thanks, Mom! Free lemons are the best lemons.', 'Mom saved the day. Again.']; }
    else if (r.people && r.people.soldout > 0) { pose = 'wow'; said = ['We squeezed the pantry dry! Stock up more tomorrow.', 'Sold out! That is a juicy problem to have.']; }
    else if (p < -0.004 && raw && raw.truck && num(raw.truck.profit) < 0 && num(raw.standProfit) > 0) {   // the stand did fine: the truck cost the day
      pose = 'talk'; said = raw.truck.status === 'trading' ? ['The stand did fine. The truck wants a cheaper town or a better price.'] : ['Fuel now, cups later. Road trips pay off once we get there!'];
    }
    else if (wet && p <= 40) { pose = p < 0 ? 'worried' : 'talk'; said = ['Rain, rain, go away. Come back on a lemonade day!']; }
    else if (p > 40) { pose = 'cheer'; said = ['That is what I call a squeeze of success!', 'Cha-ching! We are on a zest streak.']; }
    else if (p > 0.004) { pose = 'talk'; said = ['A tidy little profit. Every cup counts!', 'Not bad at all. Let\'s squeeze out a bit more tomorrow.']; }
    else if (p < -0.004) { pose = 'worried'; said = ['Ouch, a sour one. Tomorrow we turn it into lemonade.', 'When life hands you a loss, make a better recipe.']; }
    else { pose = 'talk'; said = ['Even-steven. Tomorrow we squeeze harder!']; }
    return h('div', { class: 'res-sq res-sq--' + pose }, squeezy(pose), h('p', { class: 'res-sq-line' }, h('b', null, D.mascot.name + ': '), said[num(r.day) % said.length]));
  }

  /* ------------------------------------------------------------------ *
   * FRANCHISE: Franchise HQ (the hand-over, Golden Zest, perks, history, career totals) and the opening
   * ceremony after franchise(). Talks to the franchise API in the core.js contract; every call is guarded.
   * ------------------------------------------------------------------ */
  var sealN = 0;
  function frInfo() { var f = call('franchiseInfo'); return f && typeof f === 'object' ? f : null; }
  function frState() { var s = SS.state && SS.state.franchise; return s && typeof s === 'object' ? s : {}; }
  function frLevel() { var f = frInfo(); return Math.max(0, Math.floor(num(f ? f.level : frState().level))); }
  function ch2On() { var f = frInfo(); return !!(f ? f.ch2 : frState().ch2); }
  function canFranchise() { var S = sim(); return !!S && typeof S.franchise === 'function' && typeof S.franchiseInfo === 'function'; }
  function zestBal(f) { return num(f && f.zest != null ? f.zest : frState().zest); }
  /** the gold seal: a scalloped medal, "#n" in the middle, words round the rim. The rim paths' ids are unique per copy. */
  function sealSvg(n, top, bottom) {
    var id = 'ss-seal' + (++sealN), pts = [], i, a, r, label = '#' + int(n);
    for (i = 0; i < 128; i++) { a = i / 128 * Math.PI * 2; r = 46.5 + 2.4 * Math.cos(a * 18); pts.push((50 + r * Math.cos(a)).toFixed(2) + ',' + (50 + r * Math.sin(a)).toFixed(2)); }
    var fs = label.length > 3 ? 19 : label.length > 2 ? 24 : 29;
    var rim = function (pid, d, s) { return s ? '<path id="' + pid + '" d="' + d + '" fill="none"/><text font-family="Bagel Fat One, sans-serif" font-size="8" letter-spacing=".8" fill="#5b3a2e"><textPath href="#' + pid + '" startOffset="50%" text-anchor="middle">' + s + '</textPath></text>' : ''; };
    /* flat gouache: a gold medal, one deeper gold dragged dry across its lower right, pale dry touches upper left; no gradient, no gloss */
    var L = SS.ART.pal, mx = SS.ART.mix, g0 = L.gold, g1 = mx(L.gold, L.goldDeep, 0.42), g2 = mx(L.gold, L.goldPale, 0.45), sh = [], lit = mx(L.gold, L.goldPale, 0.75);
    for (i = 0; i <= 40; i++) { a = -0.25 + i / 40 * 2.2; r = 46.5 + 2.4 * Math.cos(a * 18); sh.push((50 + r * Math.cos(a)).toFixed(2) + ',' + (50 + r * Math.sin(a)).toFixed(2)); }
    for (i = 40; i >= 0; i--) { a = -0.25 + i / 40 * 2.2; sh.push((46.5 + 41 * Math.cos(a)).toFixed(2) + ',' + (46.5 + 41 * Math.sin(a)).toFixed(2)); }
    var dry = function (d, col, w, dash) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-dasharray="' + dash + '"/>'; };
    return '<svg class="seal" viewBox="0 0 100 100" aria-hidden="true">' +
      '<polygon points="' + pts.join(' ') + '" fill="' + g0 + '"/><polygon points="' + sh.join(' ') + '" fill="' + g1 + '"/>' +
      dry('M88 38A40 40 0 0 1 36 87.5', g1, 2.2, '7 3 13 4 3 5') + dry('M12.5 37A40 40 0 0 1 37 12.5', lit, 2.4, '9 3 4 4') +
      '<circle cx="50" cy="50" r="37.5" fill="' + g2 + '"/>' +
      dry('M84 54A34 34 0 0 1 47 84', g0, 4.5, '11 3 6 2 15 4') + dry('M80 62A31 31 0 0 1 58 80', g0, 3, '5 4 9 3') +
      '<circle cx="50" cy="50" r="35" fill="none" stroke="' + g1 + '" stroke-width=".9" stroke-dasharray="1.6 2.2"/>' +
      rim(id + 't', 'M22 50a28 28 0 0 1 56 0', top) + rim(id + 'u', 'M15.5 50a34.5 34.5 0 0 0 69 0', bottom) +
      '<circle cx="50.8" cy="51" r="23.2" fill="' + g1 + '"/><circle cx="50" cy="50" r="22" fill="' + g0 + '"/>' +
      dry('M68 56A19 19 0 0 1 52 69', g1, 3, '8 3 5 2 9 4') + dry('M33 43A18.5 18.5 0 0 1 44 32.5', lit, 2, '6 3 4 3') +
      '<text x="50" y="51" text-anchor="middle" dominant-baseline="central" font-family="Bagel Fat One, sans-serif" font-size="' + fs + '" fill="' + L.umber + '">' + label + '</text></svg>';
  }
  /** "Franchise now" from anywhere (HQ, the win card): ask first, then franchise; the ceremony follows the 'franchise' event */
  function franchiseNow() {
    var S = sim(), f = frInfo(), U = SS.UI;
    if (!canFranchise() || !f) return false;
    if (!f.ready) { if (U && U.toast) U.toast(SS.state && SS.state.phase === 'day' ? 'Close up for the day first, then franchise.' : 'Reach Lemonade mogul in this town first.', 'info', 'franchise'); return false; }
    var seed = num(call('perkLevel', 'seed')) * num((D.byId(D.perks || [], 'seed') || {}).per);
    var ask = U && U.confirm ? U.confirm({
      title: 'Franchise This Stand?', icon: 'franchise', gold: true,
      text: 'A franchisee takes over here for +' + int(f.zestNow) + ' Golden Zest, and Franchise #' + (num(f.number) + 1) + ' opens on day 1 in a fresh town with ' + moneyShort(D.startCash + seed) +
        '. You keep every look, your Zest and perks, Chapter 2 goals and career totals. Cash, stars, spots, upgrades, the truck and Chapter 1 goals start over.',
      yes: 'Franchise it', no: 'Not yet'
    }) : Promise.resolve(true);
    ask.then(function (ok) {
      if (!ok) return;
      var r = safe('franchise', function () { return S.franchise(); });
      if (!r || !r.ok) { SS.sfx('error'); if (U && U.toast) U.toast((r && r.reason) || 'That did not work. Try again in a moment.', 'bad', 'warning'); }
    });
    return true;
  }

  function perkCard(def, onBuy) {
    var pips = h('div', { class: 'shop-pips fr-pips', role: 'img' }), pipEls = [], i;
    for (i = 0; i < def.max; i++) pipEls.push(pips.appendChild(h('i')));
    var nowT = h('span'), nextT = h('span'), cost = h('span', { class: 'num' });
    var now = h('p', { class: 'shop-line' }, h('span', { class: 'label' }, 'Now'), nowT);
    var next = h('p', { class: 'shop-line shop-line--next' }, h('span', { class: 'label' }, 'Next'), nextT);
    var why = h('p', { class: 'shop-why', role: 'alert', hidden: true });
    var btn = h('button', { class: 'btn btn--gold shop-buy fr-buy', type: 'button', onclick: buy }, I('zest'), cost);
    var maxed = h('span', { class: 'chip chip--gold shop-maxed' }, I('check'), 'Maxed');
    var art = h('div', { class: 'shop-art fr-perk-art', html: SS.icon(def.icon) });
    var card = h('article', { class: 'panel shop-card fr-perk' }, art,
      h('div', { class: 'shop-main' }, h('div', { class: 'shop-top' }, h('h4', { class: 'display shop-name' }, def.name), pips), h('p', { class: 'shop-desc' }, def.desc), now, next),
      h('div', { class: 'shop-act' }, btn, maxed, why), stampEl());
    var seen = -1, info = null;
    function buy() {
      var r = call('buyPerk', def.id);
      if (r && r.ok) {
        why.hidden = true;                                  // audio.js plays its 'perk' sparkle on 'perk:buy'
        onBuy(card, art);
      } else refuse(card, why, (r && r.reason) || (info && info.reason) || 'Perks are still being set up.');
    }
    function refresh(p) {
      info = p || { level: 0, max: def.max, cost: def.cost ? def.cost[0] : null, canBuy: false, reason: 'Perks are still being set up.', now: '', next: '' };
      var lvl = SS.clamp(Math.floor(num(info.level)), 0, def.max), open = info.cost != null && lvl < def.max;
      pipEls.forEach(function (e, k) { var on = k < lvl; if (on && seen >= 0 && k >= seen) restart(e, 'shop-pip-pop'); cls(e, 'is-on', on); });
      pips.setAttribute('aria-label', 'Level ' + lvl + ' of ' + def.max);
      if (seen >= 0 && lvl > seen) stamp(card, 'Level ' + lvl + '!');
      now.hidden = lvl < 1 || !info.now; txt(nowT, info.now || '');
      next.hidden = !open || !info.next; txt(nextT, info.next || '');
      btn.hidden = !open; maxed.hidden = open;
      if (open) {
        txt(cost, int(info.cost) + ' Zest');
        btn.setAttribute('aria-disabled', info.canBuy ? 'false' : 'true');
        btn.setAttribute('aria-label', 'Buy ' + def.name + ' level ' + (lvl + 1) + ' for ' + int(info.cost) + ' Golden Zest');
        if (info.canBuy) why.hidden = true;
      } else why.hidden = true;
      cls(card, 'is-owned', lvl > 0); cls(card, 'is-max', !open);
      seen = lvl;
    }
    return { el: card, id: def.id, refresh: refresh };
  }

  function buildFranchise() {
    /* hero: which franchise this is, and the Zest to spend */
    var seal = h('div', { class: 'fr-hero-seal' }), title = h('h3', { class: 'display fr-hero-title' }), sub = h('p', { class: 'fr-hero-sub' });
    var zestN = h('b', { class: 'display num fr-zest-n' }), zestAll = h('span', { class: 'fr-zest-all num' });
    var hero = h('section', { class: 'fr-hero' }, h('i', { class: 'fr-hero-rays', 'aria-hidden': 'true' }), seal,
      h('div', { class: 'fr-hero-text' }, h('span', { class: 'label' }, 'You are running'), title, sub),
      h('div', { class: 'fr-zest', role: 'group', 'aria-label': 'Golden Zest' }, I('zest', 'fr-zest-ico'),
        h('div', { class: 'fr-zest-text' }, zestN, h('span', { class: 'label' }, 'Golden Zest'), zestAll)));

    /* the hand-over */
    var handT = h('h3', { class: 'display fr-hand-title' }), handP = h('p', { class: 'fr-hand-text' });
    var goT = h('span'), go = h('button', { class: 'btn btn--gold btn--lg btn--block fr-go', type: 'button', onclick: function () { SS.sfx('click'); franchiseNow(); } }, I('franchise'), goT);
    var progM = h('div', { class: 'meter fr-prog-meter', style: '--v:0;--meter-fill:var(--gold)' }, h('i')), progL = h('span', { class: 'fr-prog-l' }), progV = h('span', { class: 'num fr-prog-v' });
    var prog = h('div', { class: 'fr-prog' }, h('div', { class: 'fr-prog-top' }, progL, progV), progM);
    function li(icon, text) { return h('li', null, I(icon), h('span', null, text)); }
    var seedCash = h('span');
    var lists = h('div', { class: 'fr-lists' },
      h('div', { class: 'fr-list fr-list--keep' }, h('span', { class: 'label' }, 'You keep'),
        h('ul', null, li('brush', 'Every look you own'), li('zest', 'Golden Zest and perks'), li('chapter2', 'Chapter 2 goals'), li('chart', 'Career totals'))),
      h('div', { class: 'fr-list fr-list--reset' }, h('span', { class: 'label' }, 'Starts over'),
        h('ul', null, h('li', null, I('cash'), seedCash), li('star', 'Stars and spots'), li('juicer', 'Upgrades, flavors and the truck'), li('trophy', 'Chapter 1 goals'))));
    var hand = h('section', { class: 'panel fr-hand' }, h('div', { class: 'fr-hand-head' }, h('span', { class: 'fr-hand-ico' }, I('franchise')), h('div', null, handT, handP)), go, prog, lists);

    /* perks */
    function bought(card, art) {
      refresh();
      restart(hero, 'fr-hero-ping');
      burstAt(art, 'spark', 8);                              // on top of the stamp's twinkles: a perk is a bigger buy
    }
    var perks = (D.perks || []).map(function (p, i) { var c = perkCard(p, bought); c.el.style.setProperty('--i', i); return c; });
    var perkHead = h('div', { class: 'fr-sec-head' }, h('h3', { class: 'display fr-sec-title' }, I('zest'), 'Perks'), h('span', { class: 'fr-sec-note' }, 'Bought with Golden Zest. Yours for good, in every franchise.'));
    var grid = h('div', { class: 'shop-grid fr-perks' }, perks.map(function (c) { return c.el; }));

    /* history and career totals */
    var hist = h('ol', { class: 'fr-hist' }), histKey = null;
    var car = {};
    function tile(key, icon, label) {
      car[key] = h('b', { class: 'display num goal-stat-n' });
      return h('div', { class: 'goal-stat' }, I(icon, 'goal-stat-ico'), h('div', { class: 'goal-stat-text' }, car[key], h('span', { class: 'label' }, label)));
    }
    var cols = h('div', { class: 'fr-cols' },
      h('section', { class: 'fr-col' }, h('h3', { class: 'display fr-sec-title' }, I('calendar'), 'History'), hist),
      h('section', { class: 'fr-col' }, h('h3', { class: 'display fr-sec-title' }, I('chart'), 'Career'),
        h('div', { class: 'goal-stats fr-career' }, tile('sales', 'cash', 'Career sales'), tile('cups', 'cup', 'Cups poured'), tile('days', 'calendar', 'Days open'),
          tile('perfect', 'squeeze', 'Perfect squeezes'), tile('fr', 'franchise', 'Franchises opened'), tile('zest', 'zest', 'Zest earned'))));
    var missing = canFranchise() ? null : h('p', { class: 'well fr-soon' }, I('info'), h('span', null, 'Franchising is still being set up. Check back soon.'));
    var el = h('div', { class: 'fr' }, missing, hero, hand, perkHead, grid, cols);

    function histRow(n, now, rec) {
      return h('li', { class: 'fr-hist-item' + (now ? ' is-now' : '') },
        h('span', { class: 'fr-hist-seal', html: sealSvg(n) }),
        h('div', { class: 'fr-hist-main' },
          h('div', { class: 'fr-hist-top' }, h('b', null, 'Franchise #' + int(n)), now ? h('span', { class: 'chip chip--sky fr-hist-now' }, 'Now') : rec.zest > 0 ? zestChip(rec.zest, 'fr-hist-z') : null),
          h('span', { class: 'fr-hist-meta num' }, now ? 'Day ' + int(rec.day) + ' · ' + moneyShort(rec.earnings) + ' so far'
            : 'Handed over on day ' + int(rec.day) + ' · ' + moneyShort(rec.earnings) + ' · ' + int(rec.cups) + ' ' + plural(num(rec.cups), 'cup'))));
    }
    function refresh() {
      var st = SS.state, f = frInfo() || {}, fs = frState();
      if (!st) return;
      var lvl = frLevel(), n = lvl + 1, bal = zestBal(f), tot = num(f.zestTotal != null ? f.zestTotal : fs.zestTotal);
      if (seal._n !== n) { seal._n = n; seal.innerHTML = sealSvg(n, 'FRANCHISE', 'SQUEEZE ST'); }
      txt(title, 'Franchise #' + int(n));
      txt(sub, lvl > 0 ? int(lvl) + ' ' + plural(lvl, 'stand') + ' handed over so far' : 'The original stand, where it all began');
      if (zestN._v !== bal) { if (zestN._v != null && bal !== zestN._v) restart(zestN, 'fr-zest-bump'); zestN._v = bal; }
      SS.countTo(zestN, bal, { ms: 450, fmt: int });
      txt(zestAll, int(tot) + ' earned in all');

      /* hand-over: ready, closing up first, or still on the way to Lemonade mogul */
      var mogul = (st.milestonesDone || []).indexOf('mogul') >= 0, ready = !!f.ready;
      var L = num(st.lifetimeEarnings), K = (D.franchise && D.franchise.zestK) || 4, P = (D.franchise && D.franchise.zestPer) || 10000;
      cls(hand, 'is-ready', ready);
      go.hidden = !ready;
      if (ready) {
        txt(handT, 'Ready to Franchise');
        txt(handP, 'This stand made Lemonade mogul. Hand it to a franchisee and open Franchise #' + int(n + 1) + ' in a fresh town.');
        txt(goT, 'Franchise for +' + int(f.zestNow) + '\u00a0Zest');   // a narrow button wraps before the amount, never before "Zest"
        var z = num(f.zestNow), lo = Math.pow(z / K, 2) * P, hi = num(f.nextAt) || Math.pow((z + 1) / K, 2) * P;
        txt(progL, 'Keep selling: ' + moneyShort(hi) + ' this run pays +' + int(z + 1));
        txt(progV, moneyShort(L));
        progM.style.setProperty('--v', SS.clamp((L - lo) / Math.max(1, hi - lo), 0, 1).toFixed(3));
      } else {
        var pr = call('milestoneProgress', 'mogul') || { value: L, target: 10000, pct: 0 };
        txt(handT, mogul && st.phase === 'day' ? 'Close Up First' : !canFranchise() ? 'Coming Soon' : 'On the Way to Mogul');
        txt(handP, mogul && st.phase === 'day' ? 'You can franchise once today\'s stand is closed.'
          : 'Reach Lemonade mogul (' + moneyShort(num(pr.target) || 10000) + ' in sales in this town) to hand the stand to a franchisee for Golden Zest.');
        txt(progL, 'Sales this run');
        txt(progV, moneyShort(Math.max(0, num(pr.value))) + ' of ' + moneyShort(num(pr.target) || 10000));
        progM.style.setProperty('--v', (SS.clamp(num(pr.pct), 0, 100) / 100).toFixed(3));
      }
      var seed = num(call('perkLevel', 'seed')) * num((D.byId(D.perks || [], 'seed') || {}).per);
      txt(seedCash, 'Cash, back to ' + moneyShort(D.startCash + seed));

      /* perks */
      var list = call('perkInfo'), byId = {};
      if (Array.isArray(list)) list.forEach(function (p) { if (p && p.id) byId[p.id] = p; });
      perks.forEach(function (c) { c.refresh(byId[c.id]); });

      /* history (newest first, the stand you run now on top) and career */
      var rows = Array.isArray(f.history) ? f.history : Array.isArray(fs.history) ? fs.history : [];
      var k = n + ':' + st.day + ':' + Math.round(L) + ':' + rows.length;
      if (k !== histKey) {
        histKey = k;
        hist.replaceChildren.apply(hist, [histRow(n, true, { day: st.day, earnings: L })].concat(rows.slice().reverse().map(function (r) {
          return histRow(num(r.n), false, { day: num(r.day), earnings: num(r.earnings), cups: num(r.cups), zest: num(r.zest) });
        })));
      }
      var c = f.career || {}, fc = fs.career || {}, s = st.stats || {};
      txt(car.sales, moneyShort(num(call('careerEarnings')) || num(c.earnings) || num(fc.earnings) + L));
      txt(car.cups, int(num(c.cups) || num(fc.cups) + num(st.lifetimeCups)));
      txt(car.days, int(num(c.days) || num(fc.days) + num(s.days)));
      txt(car.perfect, int(num(c.perfect) || num(fc.perfect) + num(s.perfect)));
      txt(car.fr, int(lvl)); txt(car.zest, int(tot));
    }
    refresh();
    return { el: el, refresh: refresh };
  }

  /* ---- the opening ceremony: a full-screen overlay after franchise() (about 5 s; tap to skip) ----
   * The curtains part on a red carpet, Squeezy (in his CEO outfit) snips the ribbon with giant scissors, the franchise
   * certificate rises and a heavy gold seal stamps it, the Golden Zest counts up, and "Open Franchise #N" leads into the
   * day-1 morning. CSS runs the DOM beats (.fc.is-play; the final pose is the plain style, so skipping or reduced motion
   * just drops the class); a small canvas draws Squeezy, the ribbon and the scissors on the same clock. */
  var cer = null;
  var CUT = 1.36;                                          // s: the snip
  var TAILS = '<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M34 0 19 64l11-9 9 13 13-64z" fill="#e9765c"/><path d="M66 0l15 64-11-9-9 13-13-64z" fill="#a63d2a"/>' +
    '<path d="M36 6 26 50" stroke="#fbf4e6" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="12 5 6 8" opacity=".6"/></svg>';
  function ceremony(p) {
    var host = document.getElementById('ui');
    if (!host) return;
    if (cer) cer.close(true);
    var st = SS.state, f = frInfo() || {}, n = num(p && p.number) || frLevel() + 1, zest = Math.max(0, num(p && p.zest)), bal = zestBal(f);
    var play = !SS.reduced(), timers = [], raf = 0, t0 = 0, tNow = play ? 0 : 99, done = !play, fired = {};
    var cv = h('canvas', { class: 'fc-cv', 'aria-hidden': 'true' });
    ['cheer', 'proud'].forEach(function (k) { var M = SS.Mascot; if (M && M.sprite) safe('mascot', function () { M.sprite(150, { pose: k, outfit: 'ceo' }); }); });   // load his later poses while the curtains part
    var zestN = h('b', { class: 'display num fc-zest-n' }, play ? '+0' : '+' + int(zest));
    var go = h('button', { class: 'btn btn--gold btn--lg fc-go', type: 'button', onclick: function () { SS.sfx('click'); close(); } }, 'Open Franchise #' + int(n), I('arrowRight'));
    var canSpend = (call('perkInfo') || []).some(function (x) { return x && x.canBuy; });     // a perk it actually affords
    var spend = bal > 0 && canSpend ? h('button', { class: 'btn btn--sm fc-spend', type: 'button', onclick: function () { SS.sfx('click'); close(); open('franchise'); } },
      I('zest'), 'Spend ' + int(bal) + ' Zest first') : null;
    var skip = h('button', { class: 'fc-skip', type: 'button', onclick: function (e) { e.stopPropagation(); finish(); } }, 'Tap to skip');
    var cash = st ? moneyShort(num(st.cash)) : moneyShort(D.startCash), stars = st ? stars1(st.reputation) : stars1(D.startReputation);
    var cert = h('div', { class: 'fc-cert' },
      h('span', { class: 'fc-seal' }, h('span', { class: 'fc-tails', html: TAILS }), h('span', { class: 'fc-seal-in', html: sealSvg(n, 'FRANCHISE', 'SQUEEZE ST') }),
        h('i', { class: 'fc-glint' }), h('i', { class: 'fc-ring' })),
      h('span', { class: 'label fc-kicker' }, 'Grand Opening'),
      h('h2', { class: 'display fc-title' }, 'Franchise #' + int(n)),
      h('p', { class: 'fc-zest' }, I('zest', 'fc-zest-ico'), zestN, h('span', { class: 'fc-zest-l' }, 'Golden Zest', h('small', { class: 'num' }, int(bal) + ' to spend'))),
      h('p', { class: 'fc-sub' }, 'A fresh town, ' + cash + ' in the till and ' + stars + ' stars. Everything you wear comes along.'));
    var root = h('div', { class: 'fc' + (play ? ' is-play' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Franchise #' + int(n) + ' is open', tabindex: '-1',
      onclick: function (e) { if (!done && !e.target.closest('button')) finish(); } },
      h('i', { class: 'fc-rays', 'aria-hidden': 'true' }), h('i', { class: 'fc-glow', 'aria-hidden': 'true' }),
      [[12, 18, 0], [84, 14, 0.6], [22, 46, 1.2], [78, 42, 0.3], [8, 78, 0.9], [90, 70, 1.5]].map(function (q) {
        return h('i', { class: 'fc-tw', 'aria-hidden': 'true', style: 'left:' + q[0] + '%;top:' + q[1] + '%;animation-delay:' + q[2] + 's' });
      }),
      h('div', { class: 'fc-main' }, h('div', { class: 'fc-stage' }, cv), h('div', { class: 'fc-side' }, cert, h('div', { class: 'fc-actions' }, go, spend))),
      h('i', { class: 'fc-curtain fc-curtain--l', 'aria-hidden': 'true', style: velvet() }), h('i', { class: 'fc-curtain fc-curtain--r', 'aria-hidden': 'true', style: velvet() }),
      h('i', { class: 'fc-valance', 'aria-hidden': 'true' }, velvet() ? h('i', { style: PELMET }) : null), skip);
    host.append(root);
    SS.emit('ui:open', { name: 'ceremony' });
    try { root.focus({ preventScroll: true }); } catch (e) { /* focus is a nicety */ }

    function at(sec, fn) { timers.push(setTimeout(function () { safe('ceremony', fn); }, sec * 1000)); }
    /** a point on the canvas (virtual 400 x 300) in #fx coordinates, for confetti */
    function fxAt(x, y) {
      var r = cv.getBoundingClientRect(), fx = document.getElementById('fx'), c = fx ? fx.getBoundingClientRect() : { left: 0, top: 0 };
      var s = Math.min(r.width / 400, r.height / 300), ox = (r.width - 400 * s) / 2, oy = (r.height - 300 * s) / 2;
      return { x: r.left + ox + x * s - c.left, y: r.top + oy + y * s - c.top };
    }
    function confetti(x, y, count) { var FX = SS.FX, q = fxAt(x, y); if (FX && FX.confetti && !SS.reduced()) safe('confetti', function () { FX.confetti({ x: q.x, y: q.y, count: count }); }); }
    function seal() {                                       // the seal's centre, for its confetti
      var el = cert.querySelector('.fc-seal-in'), r = el.getBoundingClientRect(), fx = document.getElementById('fx'), c = fx ? fx.getBoundingClientRect() : { left: 0, top: 0 };
      var FX = SS.FX;
      burstAt(el, 'twinkle', 14, 2);
      if (FX && FX.confetti && !SS.reduced()) safe('seal confetti', function () { FX.confetti({ x: r.left + r.width / 2 - c.left, y: r.top - c.top, count: 50 }); });
    }
    function count() { if (!fired.count) { fired.count = 1; SS.countTo(zestN, zest, { from: 0, ms: play && !done ? 1100 : 0, fmt: function (v) { return '+' + int(v); } }); } }
    if (play) {
      at(0.12, function () { SS.sfx('whoosh'); });
      at(1.08, function () { SS.sfx('squish'); });
      at(CUT, function () { fired.cut = 1; SS.sfx('pop'); SS.sfx('ting'); confetti(258, 223, 70); });
      at(2.3, function () { SS.sfx('brake'); fired.seal = 1; seal(); });
      at(2.45, function () { SS.sfx('tada'); });
      at(2.75, function () { count(); SS.sfx('chaching'); });
      at(4.7, function () { finish(true); });
    } else count();

    /* the canvas: Squeezy, the ribbon between two gold posts, the giant scissors */
    function sizeCanvas() {
      var w = cv.clientWidth, ht = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!w || !ht) return null;
      var cw = Math.round(w * dpr), ch = Math.round(ht * dpr);
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      return { w: w, h: ht, dpr: dpr };
    }
    function frame(now) {
      raf = 0;
      if (!root.isConnected) return;
      if (!t0) t0 = now;
      tNow = done ? Math.max(tNow, 99) : (now - t0) / 1000;
      var z = sizeCanvas();
      if (z) {
        var g = cv.getContext('2d'), s = Math.min(z.w / 400, z.h / 300);
        g.setTransform(z.dpr, 0, 0, z.dpr, 0, 0); g.clearRect(0, 0, z.w, z.h);
        g.translate((z.w - 400 * s) / 2, (z.h - 300 * s) / 2); g.scale(s, s);
        safe('ceremony frame', function () { drawStage(g, tNow, done ? (now - t0) / 1000 : tNow, n); });
      }
      if (!SS.reduced()) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    var ro = window.ResizeObserver ? new ResizeObserver(function () { if (!raf) raf = requestAnimationFrame(frame); }) : null;
    if (ro) ro.observe(cv);

    /** jump to the end: everything in its final place (auto = the timeline simply ran out) */
    function finish(auto) {
      if (done && !auto) return;
      var was = done;
      done = true;
      timers.forEach(clearTimeout); timers = [];
      root.classList.remove('is-play');
      if (!was && !auto) { if (!fired.cut) confetti(258, 222, 60); SS.sfx('tada'); }
      if (!fired.count) count(); else SS.countTo(zestN, zest, { ms: 0, fmt: function (v) { return '+' + int(v); } });
      if (!raf) raf = requestAnimationFrame(frame);
      try { go.focus({ preventScroll: true }); } catch (e) { /* focus is a nicety */ }
    }
    function close(quick) {
      if (!cer || cer.root !== root) return;
      cer = null;
      timers.forEach(clearTimeout);
      if (raf) cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      document.removeEventListener('keydown', onKey, true);
      if (quick || SS.reduced()) root.remove();
      else { root.classList.add('is-out'); setTimeout(function () { root.remove(); }, 320); }
      SS.emit('ui:close', { name: 'ceremony' });
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (done) close(); else finish(); }
      else if (e.key === 'Tab') {                          // keep focus inside
        var b = [go, spend].filter(Boolean), i = b.indexOf(document.activeElement);
        e.preventDefault(); if (done) b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus();
      }
    }
    document.addEventListener('keydown', onKey, true);
    cer = { root: root, close: close };
  }
  function easeOutBounce(x) {
    var n = 7.5625, d = 2.75;
    if (x < 1 / d) return n * x * x;
    if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
    if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
    return n * (x -= 2.625 / d) * x + 0.984375;
  }
  function seg(t, a, b) { return SS.clamp((t - a) / (b - a), 0, 1); }
  /* THE CEREMONY IN GOUACHE: flat opaque paint, a violet shade, no outline. What stands still (floor, carpet, posts, podium) and
   * what only turns (the bow, one scissor half) is baked once per canvas with SS.Paint at 3 px a unit; a frame only lays those
   * down and strokes the ribbon. */
  function cerPal() {
    var A = SS.ART, L = A.pal, m = A.mix;
    return { r0: L.coral, r1: m(L.coral, L.coralDeep, 0.5), r2: L.coralDeep, rl: m(L.coral, L.paper, 0.45), g0: L.gold, g1: m(L.gold, L.goldDeep, 0.45), gl: L.goldPale,
      floor: m(L.grape, L.goldPale, 0.6), sh: 'rgba(70,52,96,.34)', paper: L.paper };
  }
  function cerBake(w, ht, ox, oy, fn, px) {
    var c = document.createElement('canvas'), P = SS.Paint, Z = 3, b;
    c.width = w * Z; c.height = ht * Z;
    if (!P || !P.begin || !SS.ART || !c.getContext) return c;
    b = c.getContext('2d'); b.setTransform(Z, 0, 0, Z, ox * Z, oy * Z); b.lineJoin = 'round'; b.lineCap = 'round';
    P.begin(b, Z, 0, px || 2); fn(b, P, cerPal()); P.end();
    return c;
  }
  /** the curtains as a background: deep red velvet in painted folds (a lit ridge, the cloth, a shaded valley), a plum hem. The cloth is
   *  drawn ten times too wide, because the parted curtain is squeezed to a tenth; '' (the stylesheet's stripes) if paint is missing */
  var velvetCss = null;
  /* the pelmet in the same velvet, cut to the stylesheet's scallops and laid over its own paint */
  var PELMET_MASK = 'radial-gradient(circle at 50% 0, #000 22px, transparent 22.5px) 0 23px / 46px 23px repeat-x, linear-gradient(#000, #000) 0 0 / 100% 24px no-repeat';
  var PELMET = 'position:absolute;inset:0;background:linear-gradient(180deg, #641a2c 0 9px, #8f2230 9px);-webkit-mask:' + PELMET_MASK + ';mask:' + PELMET_MASK;
  function velvet() {
    if (velvetCss == null) {
      velvetCss = '';
      safe('velvet', function () {
        var W = 300, H = 240, F = 5, fw = W / F, c = cerBake(W, H, 0, 0, function (b, P) {
          var mx = SS.ART.mix, L = SS.ART.pal, mid = '#8f2230', lit = '#b8403c', deep = '#641a2c', hem = mx(deep, L.indigo, 0.3), i, x, k, y, q;
          function fold(x0, x1, col, seed, sway) {          // a band from top to hem whose edges wander like hanging cloth
            var l = [], r = [];
            for (k = 0; k <= 8; k++) { y = -4 + k * (H + 8) / 8; q = Math.sin(seed * 1.7 + k * 0.9) * sway; l.push(x0 + q, y); r.unshift(y); r.unshift(x1 + q * 0.6 + Math.sin(seed + k * 1.3) * sway * 0.5); }
            P.paint(b, l.concat(r), col, { seed: seed, ragPx: 0.6, tracks: 0.45, dir: 1.57, amp: 0.3 });
          }
          P.paint(b, [-4, -4, W + 4, -4, W + 4, H + 4, -4, H + 4], mid, { seed: 60, rag: 0, tracks: 0.5, dir: 1.57, amp: 0.3 });
          for (i = 0; i < F; i++) {
            x = i * fw;
            fold(x + fw * 0.08, x + fw * 0.34, lit, 61 + i * 3, fw * 0.05);
            fold(x + fw * 0.62, x + fw * 1.0, deep, 62 + i * 3, fw * 0.06);
            P.dry(b, [x + fw * 0.2, 10 + i * 7, x + fw * 0.21, H * 0.55, x + fw * 0.19, H - 30], fw * 0.05, mx(lit, L.coral, 0.4), { seed: 63 + i * 3, den: 'dry', amp: 0.3 });
          }
          P.paint(b, [-4, H - 9, W * 0.3, H - 10.5, W * 0.7, H - 8.5, W + 4, H - 10, W + 4, H + 4, -4, H + 4], hem, { seed: 80, rag: 0, tracks: 0, amp: 0.2 });
        });
        velvetCss = 'background:url(' + c.toDataURL('image/png') + ') 0 0/100% 100% no-repeat';
      });
    }
    return velvetCss;
  }
  /** the floor's pool of light, the carpet, the two posts and the podium with "#N" lettered on its front */
  function stageArt(g, n) {
    if (g._stage && g._stage._n === n) return g._stage;
    var A = { x: 58, y: 206 }, B = { x: 342, y: 206 }, floor = 262;
    g._stage = cerBake(400, 300, 0, 0, function (b, P, C) {
      P.paint(b, P.blobPts(200, 260, 190, 38, 5, 28, 0.03), C.floor, { seed: 5, rag: 1, soft: true, tracks: 0.5, dir: 0.05, amp: 0.4 });
      P.paint(b, [160, 236, 240, 236, 300, 300, 100, 300], C.r1, { seed: 7, rag: 1, tracks: 0.35, dir: 1.57, amp: 0.5 });
      P.dry(b, [167, 240, 111, 300], 2.4, C.g0, { seed: 8, den: 'full', amp: 0.3 }); P.dry(b, [233, 240, 289, 300], 2.4, C.g0, { seed: 9, den: 'full', amp: 0.3 });
      [A, B].forEach(function (p, k) {
        P.cast(b, P.blobPts(p.x + 7, floor + 3, 22, 5.5, 11 + k, 10, 0.1), 0.5, { seed: 11 + k, soft: true, mul: true, rag: 1.5 });
        P.paint(b, P.blobPts(p.x, floor - 2, 18, 6, 13 + k, 10, 0.05), C.g0, { seed: 13 + k, soft: true, ragPx: 0.7, tracks: 0.2, turn: 0.5, amp: 0.3 });
        P.paint(b, [p.x - 5.5, floor - 3, p.x - 5.5, p.y + 5, p.x + 5.5, p.y + 5, p.x + 5.5, floor - 3], C.g0, { seed: 15 + k, ragPx: 0.7, tracks: 0.25, dir: 1.57, amp: 0.3 });
        P.paint(b, [p.x + 1.5, floor - 3, p.x + 1.5, p.y + 5, p.x + 5.5, p.y + 5, p.x + 5.5, floor - 3], C.g1, { seed: 17 + k, ragPx: 0.5, tracks: 0, amp: 0.3 });
        P.paint(b, P.blobPts(p.x, p.y, 11, 11, 19 + k, 12, 0.04), C.g0, { seed: 19 + k, soft: true, ragPx: 0.7, tracks: 0.2, turn: 0.5, shade: C.g1, amp: 0.3 });
        P.mark(b, p.x - 3.5, p.y - 4, 8, 2.2, -0.7, C.gl); P.mark(b, p.x - 3, p.y + 40, 30, 1.2, 1.57, C.gl);
      });
      P.paint(b, [130, 254, 130, 213, 246, 213, 246, 254], C.r1, { seed: 23, ragPx: 0.8, tracks: 0.5, dir: 1.57, amp: 0.5 });
      P.paint(b, [212, 254, 212, 213, 246, 213, 246, 254], C.r2, { seed: 24, ragPx: 0.6, tracks: 0.4, dir: 1.57, amp: 0.4 });
      P.paint(b, [126, 216, 126.5, 205, 250, 205, 249.5, 216], C.r0, { seed: 25, ragPx: 0.8, tracks: 0.3, amp: 0.5 });
      P.mark(b, 176, 208, 80, 1.4, 0.01, C.rl);
      P.dry(b, [132, 220.5, 244, 220.5], 3, C.g0, { seed: 26, den: 'full', amp: 0.3 }); P.dry(b, [132, 249, 244, 249], 2.4, C.g0, { seed: 27, den: 'full', amp: 0.3 });
      /* "#N" by hand: the lettering has no hash sign, so it is four strokes of the same brush */
      var str = String(int(n || 1)), sz = 19, hw = sz * 0.62, x = 188 - (hw + sz * 0.2 + P.textW(str, sz)) / 2, y = 243;
      [[C.r2, 1.3, 1.6], [C.gl, 0, 0]].forEach(function (q) {
        [[0.3, 0, 0.14, 1], [0.76, 0, 0.6, 1], [0.04, 0.34, 0.98, 0.34], [0, 0.7, 0.92, 0.7]].forEach(function (l, k) {
          P.dry(b, [x + l[0] * hw + q[1], y - sz + l[1] * sz + q[2], x + l[2] * hw + q[1], y - sz + l[3] * sz + q[2]], sz * 0.17, q[0], { seed: 30 + k, den: 'full', amp: 0.2 });
        });
      });
      P.text(b, str, x + hw + sz * 0.2, y, { size: sz, fill: C.gl, block: C.r2, bold: 0.19, seed: 33 });
    });
    g._stage._n = n;
    return g._stage;
  }
  /** the bow, its knot at (40, 34) of an 80 x 76 sprite */
  function bowArt(g) {
    return g._bow || (g._bow = cerBake(80, 76, 40, 34, function (b, P, C) {
      [-1, 1].forEach(function (s, k) {                     // two tails with a swallow cut, two loops pinched at the knot
        P.paint(b, [s * 1, 3, s * 8, 3, s * 21, 35, s * 14.5, 30, s * 9.5, 38], k ? C.r2 : C.r1, { seed: 40 + k, ragPx: 0.4, tracks: 0.25, dir: 1.2, amp: 0.15 });
        P.paint(b, [0, -3.5, s * 11, -12, s * 24, -15.5, s * 33, -11, s * 35.5, 0, s * 33, 10, s * 24, 13.5, s * 11, 10, 0, 3.5], C.r0, { seed: 42 + k, soft: true, ragPx: 0.4, tracks: 0.3, dir: s * 0.3, amp: 0.12 });
        P.paint(b, [s * 3, 2.5, s * 13, 5.5, s * 25, 7.5, s * 34.5, 4, s * 33, 10, s * 24, 13.5, s * 11, 10, 0, 3.5], C.r1, { seed: 46 + k, soft: true, ragPx: 0.4, tracks: 0.2, amp: 0.1 });
        P.dry(b, [s * 6, -1.5, s * 17, -5.5], 1.5, C.r2, { seed: 48 + k, den: 'full', amp: 0.15 }); P.dry(b, [s * 6, 1.5, s * 15, 3], 1.3, C.r2, { seed: 50 + k, den: 'full', amp: 0.15 });
        P.mark(b, s * 21, -11.5, 12, 1.6, s * 0.12, C.rl);
      });
      P.paint(b, [-5.5, -7, 5.5, -7.5, 6.5, 7, -6, 7.5], C.r0, { seed: 44, soft: true, ragPx: 0.4, tracks: 0.2, dir: 1.57, amp: 0.12 });
      P.paint(b, [1.5, -7.2, 5.5, -7.5, 6.5, 7, 2, 7.3], C.r2, { seed: 45, ragPx: 0.3, tracks: 0, amp: 0.1 });
      P.mark(b, -2.5, -3, 5, 1.5, 1.4, C.rl);
    }));
  }
  /** one half of the scissors (oval finger loop, shank, gold blade), its pivot at (64, 18) of a 164 x 44 sprite */
  function bladeArt(g) {
    return g._blade || (g._blade = cerBake(164, 44, 64, 18, function (b, P, C) {
      P.paint(b, [-3, -4, -3, 4.5, -25, 9.5, -27, 3.5], C.r0, { seed: 50, ragPx: 0.4, tracks: 0.2, amp: 0.15 });   // the shank, widening into the bow
      /* an oval finger loop: a slim ring of paint, shaded along its lower side, the hole cut clean through */
      b.save(); b.translate(-41, 10.5); b.rotate(-0.16);
      P.paint(b, P.blobPts(0, 0, 19.5, 10.6, 51, 16, 0.015), C.r0, { seed: 51, soft: true, ragPx: 0.4, tracks: 0.2, amp: 0.1 });
      b.save(); b.beginPath(); b.rect(-22, 2.5, 44, 12); b.clip(); P.paint(b, P.blobPts(0, 0, 19.5, 10.6, 51, 16, 0.015), C.r2, { seed: 54, soft: true, ragPx: 0.4, tracks: 0.2, amp: 0.1 }); b.restore();
      b.globalCompositeOperation = 'destination-out'; b.beginPath(); b.ellipse(0.5, 0, 14.6, 6.2, 0, 0, Math.PI * 2); b.fill(); b.globalCompositeOperation = 'source-over';
      P.mark(b, -5, -8.4, 15, 1.3, -0.05, C.rl);
      b.restore();
      P.paint(b, [-8, -6.5, 34, -7, 72, -4.4, 97, 0.6, 72, 3.2, 34, 5.4, -8, 6], C.g0, { seed: 52, ragPx: 0.5, tracks: 0.25, amp: 0.2 });
      P.paint(b, [-8, 1.6, 40, 1.4, 97, 0.6, 72, 3.2, 34, 5.4, -8, 6], C.g1, { seed: 53, ragPx: 0.4, tracks: 0, amp: 0.15 });
      P.mark(b, 36, -4.2, 62, 1.4, 0.03, C.gl);
    }));
  }
  /** t: the ceremony clock (99 = the final pose); idle: a clock that keeps running for the little loops after it; n: the franchise number */
  function drawStage(g, t, idle, n) {
    var A = { x: 58, y: 206 }, B = { x: 342, y: 206 }, C = { x: 200, y: 246 }, uc = 0.7;   // ribbon: post tops, sag control, cut point (bezier t)
    var floor = 262, K = cerPal();
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.drawImage(stageArt(g, n), 0, 0, 400, 300);
    /* Squeezy: anticipation squat, a stretchy hop on the snip, a squashy landing, then a happy bob (he stands on the podium) */
    var S = 150, sx = 1, sy = 1, hop = 0, rot = 0, cx = 188, feet = 208;
    if (t < 1.06) { sy = 1 + 0.025 * Math.sin(t * 5); sx = 2 - sy; }
    else if (t < CUT) { var a = SS.ease.inOutCubic(seg(t, 1.06, CUT)); sy = 1 - 0.13 * a; sx = 1 + 0.09 * a; rot = -0.06 * a; }
    else if (t < 1.7) { var b = seg(t, CUT, 1.7); hop = 26 * Math.sin(b * Math.PI); sy = 0.87 + 0.3 * Math.sin(Math.min(1, b * 2.2) * Math.PI * 0.5) - 0.12 * b; sx = 2 - sy; rot = 0.08 * Math.sin(b * Math.PI); }
    else if (t < 2.15) { var c = seg(t, 1.7, 2.15); sy = 1 - 0.14 * Math.sin(c * Math.PI) * (1 - c); sx = 2 - sy; }
    else { var k = idle - 2.15; sy = 1 + 0.02 * Math.sin(k * 4.2); sx = 2 - sy; rot = 0.05 * Math.sin(k * 2.1); }
    g.fillStyle = K.sh; g.beginPath(); g.ellipse(cx, feet + 2, 54 * (1 - hop / 90), 9 * (1 - hop / 90), 0, 0, Math.PI * 2); g.fill();
    /* he talks through the build-up, cheers as the ribbon falls and ends standing proud; a pose still loading keeps the last one */
    var M = SS.Mascot, pose = t < CUT ? 'talk' : t < 2.7 ? 'cheer' : 'proud';
    if (M && M.draw) {
      if (M.sprite && pose !== 'talk' && !M.sprite(S, { pose: pose, outfit: 'ceo' })) pose = g._pose || 'talk';
      g._pose = pose;
      g.save(); g.translate(cx, feet - hop); g.scale(sx, sy); M.draw(g, 0, -0.39 * S, S, { outfit: 'ceo', rot: rot, pose: pose, t: t < 2.15 ? null : idle, seed: 3 }); g.restore();
    }
    /* the ribbon: whole until the snip, then each half drops from its post and settles on the carpet */
    function q(p0, p1, p2, u) { var v = 1 - u; return { x: v * v * p0.x + 2 * v * u * p1.x + u * u * p2.x, y: v * v * p0.y + 2 * v * u * p1.y + u * u * p2.y }; }
    function lerpP(p, r, k) { return { x: SS.lerp(p.x, r.x, k), y: SS.lerp(p.y, r.y, k) }; }
    function ribbon(p0, p1, p2) {                           // the shade below, the red over it, a broken pale touch along the top
      [[12, K.r2, 2, 0], [10.5, K.r0, 0, 0], [1.8, K.rl, -3, 1]].forEach(function (w) {
        g.lineWidth = w[0]; g.strokeStyle = w[1]; g.lineCap = 'butt'; g.setLineDash(w[3] ? [15, 6, 7, 9] : []);
        g.beginPath(); g.moveTo(p0.x, p0.y + w[2]); g.quadraticCurveTo(p1.x, p1.y + w[2], p2.x, p2.y + w[2]); g.stroke();
      });
      g.setLineDash([]);
    }
    function bow(p, spin) { g.save(); g.translate(p.x, p.y); g.rotate(spin); g.drawImage(bowArt(g), -40, -34, 80, 76); g.restore(); }
    var cut = q(A, C, B, uc);
    if (t < CUT) {
      ribbon(A, C, B);
      bow(q(A, C, B, 0.5), 0);
    } else {
      var fl = easeOutBounce(seg(t, CUT, CUT + 0.9));
      var lc = lerpP(lerpP(A, C, uc), { x: A.x + 8, y: floor - 2 }, fl), le = lerpP(cut, { x: A.x + 120, y: floor + 6 }, fl);
      var rc = lerpP(lerpP(C, B, uc), { x: B.x - 3, y: B.y + 40 }, fl), re = lerpP(cut, { x: B.x - 34, y: floor + 4 }, fl);
      ribbon(A, lc, le); ribbon(B, rc, re);
      bow(q(A, lc, le, 0.5 / uc), -0.5 * fl);
    }
    /* the giant scissors: open, wider (anticipation), snap shut on the ribbon, then held up high */
    var open = 0.3, ang = 1.78, px = 266, py = 179;
    if (t < 1.06) open = 0.3 + 0.04 * Math.sin(t * 6);
    else if (t < CUT - 0.1) open = 0.3 + 0.28 * SS.ease.outCubic(seg(t, 1.06, CUT - 0.1));
    else if (t < CUT + 0.04) open = 0.58 * (1 - seg(t, CUT - 0.1, CUT + 0.04));
    else if (t < 1.9) open = 0.05 * seg(t, CUT + 0.04, 1.9);
    else {
      var up = SS.ease.outBack(seg(t, 1.9, 2.35));
      ang = SS.lerp(1.78, -1.15, up); px = SS.lerp(266, 284, up); py = SS.lerp(179, 108, up); open = 0.05 + 0.22 * up;
      if (t >= 2.35) { var w = idle - 2.35; ang += 0.08 * Math.sin(w * 3.1); open += 0.06 * Math.sin(w * 5.3); }
    }
    scissors(g, px, py - hop * 0.6, ang, Math.max(0, open));
    /* the snip: a white star flash where the blades meet */
    var fs = seg(t, CUT, CUT + 0.38);
    if (fs > 0 && fs < 1) {
      var r = 34 * Math.sin(fs * Math.PI);
      g.save(); g.translate(cut.x, cut.y); g.rotate(fs * 0.8);
      g.fillStyle = K.paper;
      g.beginPath();
      for (var i = 0; i < 8; i++) { var rr = i % 2 ? r * 0.28 : r, aa = i / 8 * Math.PI * 2; g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
      g.closePath(); g.fill(); g.restore();
    }
  }
  /** scissors at their pivot, pointing along ang; open = half the angle between the blades */
  function scissors(g, x, y, ang, open) {
    var K = cerPal(), art = bladeArt(g);
    g.save(); g.translate(x, y); g.rotate(ang);
    [1, -1].forEach(function (side) { g.save(); g.scale(1, side); g.rotate(-open); g.drawImage(art, -64, -18, 164, 44); g.restore(); });
    g.fillStyle = K.g1; g.beginPath(); g.arc(0.6, 0.8, 6.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = K.g0; g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = K.gl; g.beginPath(); g.arc(-1.5, -1.8, 1.8, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  /* ------------------------------------------------------------------ *
   * WELCOME BACK (the 'greet' event, core.js contract 5): Squeezy's takings while the player was away (already paid),
   * then the 7-day treat row. Collect claims today's treat (SS.Sim.claimDaily); closing the card any other way claims it too.
   * ------------------------------------------------------------------ */
  var greetP = null;
  function onGreet(p) {
    var g = p || {}, ph = SS.state && SS.state.phase;
    if (!(num(g.welcome) > 0.004 || g.daily)) return;
    // after everything else hears this morning's 'phase' (a phase change closes every modal)
    setTimeout(function () { if (SS.state && SS.state.phase === ph) { greetP = g; open('greet'); } }, 0);
  }
  /** coins out of a spot on the card (screen px) to the cash pill */
  function coinsFrom(r, n) {
    var FX = SS.FX, cv = document.getElementById('fx'), c = cv && cv.getBoundingClientRect();
    if (!FX || !FX.coinsTo || !r || !r.width || !c) return;
    safe('greet coins', function () {
      var x = r.left + r.width / 2 - c.left, y = r.top + r.height / 2 - c.top;
      FX.coinsTo(x, y, null, n);
      if (FX.burst) { FX.burst('twinkle', x, y, { count: 8 }); FX.burst('spark', x, y, { count: 10, power: 1.3 }); }
    });
  }
  function buildGreet() {
    var p = greetP || {}, info = call('dailyInfo') || {}, d = p.daily && typeof p.daily === 'object' ? p.daily : null;
    var welcome = Math.max(0, num(p.welcome)), rewards = (d && d.rewards) || info.rewards || D.daily.cash;
    var today = d ? SS.clamp(Math.floor(num(d.day)) || 1, 1, 7) : 0, streak = today ? today - 1 : SS.clamp(Math.floor(num(info.streak)), 0, 7);
    var next = today ? 0 : streak % 7 + 1, done = !d, close = null, todayEl = null, i;
    var hero = h('div', { class: 'greet-hero', 'aria-hidden': 'true' }, h('i', { class: 'win-rays' }), squeezy('cheer'),
      h('span', { class: 'greet-bag' }, I('moneybag')),
      [0, 1, 2].map(function (k) { return h('span', { class: 'greet-coin', style: '--i:' + k }, I('coin')); }));
    var say = h('div', { class: 'greet-say' },
      welcome > 0.004 ? [h('p', null, 'I kept the stand going while you were away:'), h('b', { class: 'greet-amt display num' }, '+' + money(welcome))]
        : h('p', null, d ? 'You came back! Your treat for today is ready.' : 'Good to see you again!'));
    var row = h('ol', { class: 'greet-days' });
    for (i = 0; i < 7; i++) {
      var n = i + 1, got = n <= streak, now = n === today, nx = n === next, big = n === 7;
      var li = h('li', { class: 'greet-day' + (got ? ' is-got' : now ? ' is-today' : nx ? ' is-next' : ' is-later') + (big ? ' is-big' : '') },
        h('span', { class: 'hud-sr' }, 'Day ' + n + (got ? ', collected: ' : now ? ', ready today: ' : nx ? ', next time: ' : ': ')),
        h('span', { class: 'greet-day-k', 'aria-hidden': 'true' }, h('span', { class: 'greet-day-kl' }, now ? 'Today' : nx ? 'Next' : 'Day ' + n), h('span', { class: 'greet-day-ks' }, String(n))),
        h('span', { class: 'greet-day-ico' }, I(got ? 'check' : big ? 'moneybag' : 'coin')),
        h('b', { class: 'greet-day-v num' }, moneyShort(num(rewards[i]))));
      if (now) todayEl = li;
      row.append(li);
    }
    var later = today ? (today < 7 ? 'Come back tomorrow for ' + moneyShort(num(rewards[today])) + '.' : 'Day 7, the big one! Tomorrow a new week starts.')
      : 'Come back tomorrow for ' + moneyShort(num(rewards[next - 1])) + '.';
    var streakBox = h('section', { class: 'greet-streak well' },
      h('div', { class: 'greet-streak-head' }, h('span', { class: 'label' }, 'Daily treats'), h('b', { class: 'num' }, today ? 'Day ' + today + ' of 7' : int(streak) + ' of 7 collected')),
      row, h('p', { class: 'greet-later' }, I('calendar'), later));
    var go = h('button', { class: 'btn btn--go btn--lg btn--block greet-go', type: 'button', 'data-autofocus': '', onclick: function () {
      SS.sfx('click');
      var r = (todayEl || go).getBoundingClientRect(), amt = claim();
      if (close) close();
      setTimeout(function () { coinsFrom(r, SS.clamp(Math.round(5 + (amt || welcome) / 3), 6, 16)); }, SS.reduced() ? 0 : 120);
    } }, I(d ? 'coin' : 'heart'), d ? 'Collect ' + moneyShort(num(d.reward)) : 'Thanks, Squeezy!');
    function claim() {
      if (done) return 0;
      done = true;
      var r = call('claimDaily');
      return r && r.ok ? num(r.amount) : 0;
    }
    var el = h('div', { class: 'greet' + (d ? '' : ' greet--away') }, h('div', { class: 'greet-top' }, hero, say), streakBox, go);
    return { el: el, refresh: function () {}, setClose: function (c) { close = c; },
      // closed with the X, the backdrop or Escape: the treat is still collected (quietly when swept away by a phase change)
      onClose: function (quiet) { if (done) return; var r = (todayEl || el).getBoundingClientRect(), amt = claim(); if (!quiet && amt > 0) coinsFrom(r, SS.clamp(Math.round(5 + amt / 3), 6, 16)); } };
  }

  /* ------------------------------------------------------------------ *
   * MR. PATEL'S CAR WASH: one of the morning rescues ('rescue' {kind: 'carwash'}). The sim has already paid; scrubbing the
   * mud off is the fun part, and closing early loses nothing.
   * ------------------------------------------------------------------ */
  var washP = null;
  function carWash(p) {
    if (!SS.state || SS.state.phase !== 'prep') return;
    if (modal || document.querySelector('#modal-root > :not(.is-closing)')) { setTimeout(function () { carWash(p); }, 400); return; }   // after Dex or the Shop closes
    washP = p || {}; open('carwash');
  }
  var MUD = [[20, 46], [36, 64], [47, 30], [62, 58], [79, 50], [27, 78], [54, 80], [73, 76]];   // spots, as % of the picture
  /* Mr. Patel's hatchback, drawn to the art contract: ink outline, one highlight up and to the left, one shade below,
     glass with a glint, tyres with bright rims. The film of dust fades as the spots go; the glint sweeps when it is clean. */
  var CAR_BODY = 'M28 124V98q0-14 16-18l40-34q8-8 20-8h76q12 0 20 8l34 34 42 8q20 4 20 20v16q0 8-8 8H36q-8 0-8-8z';
  var CAR = (function () {
    var P = SS.ART.pal, ink = P.ink, deep = SS.ART.mix(P.sky, P.skyDeep, 0.55), glass = SS.ART.tint(P.sky, 0.78), rim = SS.ART.tint(P.inkFaint, 0.5);
    function wheel(x) {
      return '<path d="M' + (x - 27) + ' 132a27 27 0 0 1 54 0z" fill="' + SS.ART.shade(deep, 0.5) + '"/>' +
        '<circle cx="' + x + '" cy="128" r="21" fill="' + P.asphalt + '" stroke="' + ink + '" stroke-width="5"/>' +
        '<circle cx="' + x + '" cy="128" r="10.5" fill="' + rim + '" stroke="' + ink + '" stroke-width="3.5"/>' +
        '<path d="M' + (x - 6) + ' 123a8 8 0 0 1 8-3" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="' + x + '" cy="128" r="3" fill="' + P.inkSoft + '"/>';
    }
    return '<svg viewBox="0 0 320 176" aria-hidden="true"><defs><clipPath id="wash-body"><path d="' + CAR_BODY + '"/></clipPath></defs>' +
      '<ellipse cx="162" cy="152" rx="136" ry="9" fill="' + SS.ART.alpha(ink, 0.17) + '"/>' +
      '<path d="M176 38l10-18" stroke="' + ink + '" stroke-width="3.5" stroke-linecap="round"/><circle cx="187" cy="18" r="4" fill="' + P.coral + '" stroke="' + ink + '" stroke-width="3"/>' +
      '<path d="' + CAR_BODY + '" fill="' + P.sky + '"/>' +
      '<g clip-path="url(#wash-body)"><path d="M20 110h290v30H20z" fill="' + deep + '" opacity=".55"/>' +
      '<path d="M46 90q4-5 14-6h84M214 86l58 10" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"/>' +
      '<path class="wash-film" d="M0 0h320v176H0z" fill="' + P.woodDeep + '"/>' +
      '<path class="wash-glint" d="M-70 20h34l-40 130h-34z" fill="#fff"/></g>' +
      '<path d="' + CAR_BODY + '" fill="none" stroke="' + ink + '" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="M64 78l26-25q5-5 12-5h36v30z" fill="' + glass + '" stroke="' + ink + '" stroke-width="4.5" stroke-linejoin="round"/>' +
      '<path d="M150 48h28q7 0 12 5l26 25h-66z" fill="' + glass + '" stroke="' + ink + '" stroke-width="4.5" stroke-linejoin="round"/>' +
      '<path d="M102 72l18-18M114 73l12-12M160 72l16-17" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/>' +
      '<path d="M144 82v44" stroke="' + ink + '" stroke-width="3.5" stroke-linecap="round"/><rect x="154" y="92" width="18" height="6" rx="3" fill="' + ink + '"/>' +
      '<ellipse cx="226" cy="79" rx="8" ry="6" fill="' + P.sky + '" stroke="' + ink + '" stroke-width="4"/>' +
      '<rect x="276" y="97" width="16" height="11" rx="4.5" fill="' + P.lemon + '" stroke="' + ink + '" stroke-width="3.5"/>' +
      '<rect x="24" y="96" width="10" height="14" rx="4" fill="' + P.coral + '" stroke="' + ink + '" stroke-width="3.5"/>' +
      '<rect x="282" y="116" width="22" height="11" rx="5.5" fill="' + rim + '" stroke="' + ink + '" stroke-width="3.5"/>' +
      '<rect x="18" y="116" width="22" height="11" rx="5.5" fill="' + rim + '" stroke="' + ink + '" stroke-width="3.5"/>' +
      wheel(92) + wheel(236) + '</svg>';
  })();
  /* a splat of mud: a lumpy blob with flung drops, in the scene's wood brown */
  var SPLAT = (function () {
    var P = SS.ART.pal, mud = SS.ART.shade(P.woodDeep, 0.25), ink = P.ink;
    return '<svg viewBox="0 0 60 48" aria-hidden="true"><g fill="' + mud + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round">' +
      '<path d="M14 30C6 30 4 20 11 17 10 9 20 5 26 10 31 3 43 5 44 13 52 12 57 21 51 27 55 34 46 41 39 37 34 44 22 43 20 36 17 38 13 35 14 30z"/>' +
      '<circle cx="6" cy="40" r="3.5"/><circle cx="54" cy="41" r="2.8"/><circle cx="51" cy="6" r="2.8"/></g>' +
      '<path d="M16 20c1-5 7-8 11-6" fill="none" stroke="' + P.wood + '" stroke-width="3.5" stroke-linecap="round"/>' +
      '<circle cx="35" cy="27" r="3" fill="' + SS.ART.alpha(ink, 0.28) + '"/><circle cx="26" cy="31" r="1.8" fill="' + SS.ART.alpha(ink, 0.28) + '"/></svg>';
  })();
  function buildCarWash() {
    var p = washP || {}, amt = Math.max(0, num(p.amount)), left = MUD.length, close = null, el;
    var say = h('p', { class: 'wash-say' }, 'Out of cash? Mr. Patel next door paid you ' + moneyShort(amt) + ' up front to wash his car. Tap the mud off!');
    var count = h('b', { class: 'num' }, '0 of ' + MUD.length), car = h('div', { class: 'wash-car', html: CAR });
    var go = h('button', { class: 'btn btn--go btn--lg btn--block wash-go', type: 'button', hidden: true, onclick: function () {
      var r = go.getBoundingClientRect();
      if (close) close();
      setTimeout(function () { coinsFrom(r, 8); }, SS.reduced() ? 0 : 120);
    } }, I('coin'), 'Thanks, Mr. Patel!');
    MUD.forEach(function (xy, i) {
      var b = h('button', { class: 'wash-mud' + (i % 2 ? ' is-flip' : ''), type: 'button', style: 'left:' + xy[0] + '%;top:' + xy[1] + '%;--r:' + (i * 47 % 70 - 35) + 'deg', 'aria-label': 'Scrub a mud spot', html: SPLAT });
      b.addEventListener('click', function () {
        if (b.disabled) return;
        var next = [].filter.call(car.querySelectorAll('.wash-mud'), function (x) { return x !== b && !x.disabled; })[0];
        if (next && document.activeElement === b) next.focus();       // keyboard players keep scrubbing with Enter
        b.disabled = true; b.classList.add('is-clean'); left--;
        car.style.setProperty('--dirt', (left / MUD.length).toFixed(2));
        SS.sfx('squish', { pitch: 1 + (MUD.length - left) * 0.06 });
        burstAt(b, 'drop', 5, 0.9);
        txt(count, (MUD.length - left) + ' of ' + MUD.length);
        if (left) return;
        el.classList.add('is-done');
        txt(say, 'Sparkling clean! Mr. Patel is thrilled. The ' + moneyShort(amt) + ' is yours.');
        SS.sfx('ding');
        burstAt(car, 'twinkle', 12, 1.6);
        go.hidden = false; go.focus();
      });
      car.append(b);
    });
    [[14, 30], [50, 12], [88, 40], [70, 88]].forEach(function (xy, i) { car.append(h('i', { class: 'wash-tw', style: 'left:' + xy[0] + '%;top:' + xy[1] + '%;--i:' + i, html: SS.icon('sparkle') })); });
    el = h('div', { class: 'wash' }, h('div', { class: 'wash-top' }, squeezy('point'), say), car,
      h('p', { class: 'wash-count' }, I('sparkle'), count, ' spots clean'), go);
    return { el: el, refresh: function () {}, setClose: function (c) { close = c; } };
  }

  /* ------------------------------------------------------------------ *
   * Opening and closing
   * ------------------------------------------------------------------ */
  var MODALS = {
    shop: { title: 'Shop', icon: 'shop', build: buildShop },
    map: { title: 'Town Map', icon: 'map', build: buildMap },
    goals: { title: 'Goals', icon: 'trophy', build: buildGoals },
    dealer: { title: 'Dex\'s Deals', icon: 'dealer', build: buildDealer },
    campaign: { title: 'Food Truck', icon: 'truck', build: buildCampaign },
    custom: { title: 'Customise', icon: 'brush', build: buildCustom },
    franchise: { title: 'Franchise HQ', icon: 'franchise', build: buildFranchise },
    greet: { title: 'Welcome Back!', icon: 'gift', build: buildGreet, narrow: true },
    carwash: { title: 'Odd Job', icon: 'drop', build: buildCarWash, narrow: true },
    legal: { title: 'Privacy & Terms', icon: 'info', build: buildLegal, any: true }   // any: works on the title screen too, with no game loaded
  };
  /** used only when ui.js is not there: a plain panel in #modal-root */
  function fallbackModal(name, def, bodyEl, onClose) {
    var host = document.getElementById('modal-root'), isOpen = true;
    if (!host) return function () {};
    var x = h('button', { class: 'btn btn--icon btn--sm', type: 'button', 'aria-label': 'Close', onclick: close }, SS.ICONS && SS.ICONS.close ? I('close') : '×');
    var wrap = h('div', { class: 'shop-fb', onclick: function (e) { if (e.target === wrap) close(); } },
      h('div', { class: 'panel shop-fb-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': def.title },
        h('header', { class: 'shop-fb-head' }, h('h2', { class: 'display shop-fb-title' }, I(def.icon), def.title), x),
        h('div', { class: 'shop-fb-body' }, bodyEl)));
    function key(e) { if (e.key === 'Escape') close(); }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      document.removeEventListener('keydown', key);
      wrap.remove();
      SS.sfx('close');
      onClose();
      SS.emit('ui:close', { name: name });
    }
    document.addEventListener('keydown', key);
    host.append(wrap);
    SS.sfx('open');
    SS.emit('ui:open', { name: name });
    x.focus({ preventScroll: true });
    return close;
  }
  function closeModal() {
    var m = modal;
    modal = null;
    if (m && m.close) safe('close modal', m.close);
  }
  /** opt (goals only): { chapter: 1 | 2 } */
  function open(name, opt) {
    var def = MODALS[name];
    if (!def || (!def.any && (!SS.state || !SS.state.stats))) return false;
    if (name === 'goals' && opt && (opt.chapter === 1 || opt.chapter === 2)) { goalsTab = 'goals'; goalsCh = opt.chapter; }
    closeModal();
    var view = def.build(), m = { name: name, refresh: view.refresh, close: null };
    function onClose(quiet) { if (modal === m) modal = null; if (view.onClose) safe('close ' + name, function () { view.onClose(quiet === true); }); }
    var UI = SS.UI, viaUI = false;
    if (UI && UI.openModal) {
      try {
        var c = UI.openModal({ id: name, title: def.title, icon: def.icon, body: view.el, wide: !def.narrow, onClose: onClose });
        viaUI = true;
        m.close = typeof c === 'function' ? c : function () { if (UI.closeModal) UI.closeModal(); };
      } catch (e) { if (window.console) console.error('[SS.Screens] SS.UI.openModal failed, using the plain panel', e); }
    }
    if (!viaUI) m.close = fallbackModal(name, def, view.el, onClose);
    if (view.setClose) view.setClose(m.close);
    modal = m;
    return true;
  }

  /* ------------------------------------------------------------------ *
   * THE TITLE'S PAINT AND THE SQUEEZER CHOICE
   * js/ui.js builds the title and owns its buttons; this part only dresses it: it bakes the painted logo (js/logo.js) into
   * the canvases ui.js placed, answers a tap on Squeezy, writes the title's buttons in Title Case, and puts one question in
   * front of a new game: who squeezes, Olivia (state.settings.squeezer 'female', the default) or Oliver ('male'). The pick is
   * a look only; it is written once the new game exists, so backing out of "Start a new game?" leaves the saved stand as it was.
   * Settings gets one row to change it later ('ui:open' of 'settings').
   * ------------------------------------------------------------------ */
  var WHO = { female: 'Olivia', male: 'Oliver' }, TCASE = { 'New game': 'New Game', 'How to play': 'How to Play' }, sqzPass = false, sqzWant = null;
  var SQUISH = [{ transform: 'scale(1, 1)' }, { transform: 'scale(1.08, .9)', offset: 0.2 }, { transform: 'scale(.96, 1.05)', offset: 0.48 }, { transform: 'scale(1.02, .98)', offset: 0.74 }, { transform: 'scale(1, 1)' }];
  function squeezerNow() { var s = SS.state && SS.state.settings; return s && s.squeezer === 'male' ? 'male' : 'female'; }
  function setSqueezer(v) { var s = sim(); return !!(s && s.setSetting && s.setSetting('squeezer', v) === true); }
  /** one Squeezer's portrait: the dark hedge behind the stand, the Squeezer from the waist up in the scene's own paint, the name brushed under */
  function portrait(v) {
    var c = h('canvas', { class: 'sqz-art', 'aria-hidden': 'true' }), P = SS.Paint, A = SS.ART, AK = SS.ActorKit, draw = SS.Actors && SS.Actors.drawPerson;
    var z = 2, W = 168, H = 200, male = v === 'male', g, PAL, G, w;
    c.width = W * z; c.height = H * z;
    if (!P || !P.begin || !A || !AK || !draw || !AK.VENDOR_F || !c.getContext) return c;
    g = c.getContext('2d'); g.setTransform(z, 0, 0, z, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round'; PAL = A.pal; G = A.tones('viridian');
    P.begin(g, z, 0, z);
    w = P.paint(g, [4, 7, 164, 3, 166, 150, 3, 153], G[1], { seed: male ? 71 : 61, rag: 1, amp: 1.2, under: A.pig.ochre.c, ue: 1.2, tracks: 0.7, dir: male ? 0.9 : -0.9 });
    P.inside(g, w, function () {
      P.scum(g, [-6, 20, 40, 4, 70, 30, 44, 70, 0, 78], G[2], { seed: male ? 72 : 62, den: 'dry', dir: 0.8 });
      P.scum(g, [110, 96, 150, 70, 176, 100, 170, 150, 120, 150], G[2], { seed: male ? 73 : 63, den: 'dry', dir: -0.6 });
      P.scum(g, [96, 6, 150, 2, 170, 34, 130, 50], A.pig.sap.c, { seed: male ? 74 : 64, den: 'thin', dir: 0.5, a: 0.7 });
    });
    P.end();
    g.save(); g.beginPath(); g.rect(0, 0, W, 151); g.clip();
    g.translate(male ? 88 : 92, 249); g.scale(male ? -2.1 : 2.1, 2.1);
    draw(g, male ? AK.VENDOR_M : AK.VENDOR_F, { kind: 'vendor', expr: 'smile', lit: male ? 1 : -1 });
    g.restore(); g.setTransform(z, 0, 0, z, 0, 0);
    P.begin(g, z, 0, z);
    P.paint(g, [2, 149, 166, 146, 167, 196, 3, 198], PAL.paper, { seed: male ? 75 : 65, rag: 0, amp: 0.8, under: A.pig.ochre.c, ue: 1.2, tracks: 0.1 });
    P.dry(g, [34, 180, 70, 175, 104, 178, 136, 173], 20, PAL.lemon, { seed: male ? 76 : 66, den: 'full', a: 0.92 });
    P.text(g, WHO[v], 84, 185, { size: 27, fill: PAL.ink, block: PAL.lemonDeep, align: 'center', seed: male ? 9 : 6 });
    P.tooth(g, 0.42);
    P.end();
    return c;
  }
  /** the question before a new game; go() runs once Start is pressed, never when the card is closed another way */
  function chooseSqueezer(go) {
    var pick = sqzWant || squeezerNow(), cards = {}, close = null;
    function choose(v) { var k; pick = v; for (k in cards) cards[k].setAttribute('aria-checked', String(k === v)); SS.sfx('squeezer', { kind: v }); }
    function card(v) {
      return (cards[v] = h('button', { class: 'sqz-card', type: 'button', role: 'radio', 'aria-checked': String(v === pick), 'aria-label': WHO[v], onclick: function () { choose(v); } }, portrait(v)));
    }
    var el = h('div', { class: 'sqz' },
      h('div', { class: 'sqz-pair', role: 'radiogroup', 'aria-label': 'Your Squeezer' }, card('female'), card('male')),
      h('p', { class: 'sqz-note' }, 'A look only. You can change it later in Settings.'),
      h('button', { class: 'btn btn--go btn--lg sqz-go', type: 'button', 'data-autofocus': '', onclick: function () { SS.sfx('click'); sqzWant = pick; if (close) close(); go(); } }, I('play'), 'Start'));
    var UI = SS.UI;
    if (!UI || !UI.openModal) { sqzWant = pick; go(); return; }
    close = UI.openModal({ id: 'squeezer', title: 'Who Squeezes?', icon: 'people', body: el });
  }
  function titleClick(e) {
    var t = e.target && e.target.closest ? e.target : null, b = t && t.closest('.title-actions .btn'), c = t && t.closest('canvas.lg');
    if (c) { safe('squeeze the logo', function () { squeezeLogo(c, e); }); return; }
    if (!b || sqzPass || b.classList.contains('title-how')) return;
    if (b.classList.contains('title-continue')) { sqzWant = null; return; }     // Continue keeps the saved Squeezer
    e.stopPropagation(); e.preventDefault();
    SS.sfx('click');
    chooseSqueezer(function () {
      var again = document.querySelector('#title .title-actions .btn:not(.title-continue):not(.title-how)');
      if (!again) return;
      sqzPass = true; try { again.click(); } finally { sqzPass = false; }       // on to ui.js's own New Game (which asks before replacing a save)
    });
  }
  /** tapping Squeezy: a squish, a spray of juice */
  function squeezeLogo(c, e) {
    var r = c.getBoundingClientRect(), L = SS.LOGO && SS.LOGO.lemon ? SS.LOGO.lemon(c) : null, k, x, y, FX = SS.FX, cv = document.getElementById('fx'), f;
    if (!L || !c.width || !r.width) return;
    k = Math.min(r.width / c.width, r.height / c.height);                       // the picture is fitted inside its box (object-fit: contain)
    x = r.left + r.width / 2 + (L[0] - 0.5) * c.width * k; y = r.top + r.height / 2 + (L[1] - 0.5) * c.height * k;
    if (Math.abs(e.clientX - x) > L[2] * c.width * k || Math.abs(e.clientY - y) > L[2] * c.width * k * 0.8) return;
    if (c.getAnimations && c.getAnimations().length) return;
    SS.sfx('squish');
    if (SS.reduced() || !c.animate) return;
    c.animate(SQUISH, { duration: 560, easing: 'ease-out' });
    f = cv && cv.getBoundingClientRect();
    if (FX && FX.burst && f) { FX.burst('drop', x - f.left, y - f.top, { count: 12, power: 1.2 }); FX.burst('slice', x - f.left, y - f.top, { count: 3 }); FX.burst('spark', x - f.left, y - f.top, { count: 6 }); }
  }
  function titleCase(acts) {
    var n = acts.querySelectorAll('.btn'), i, j, k;
    for (i = 0; i < n.length; i++) for (j = 0; j < n[i].childNodes.length; j++) { k = n[i].childNodes[j]; if (k.nodeType === 3 && TCASE[k.nodeValue]) k.nodeValue = TCASE[k.nodeValue]; }
  }
  function titleSetup() {
    var t = document.getElementById('title'), acts = t && t.querySelector('.title-actions');
    if (!t) return;
    if (SS.LOGO && SS.LOGO.paint) safe('paint the logo', function () { SS.LOGO.paint(t); });
    t.addEventListener('click', titleClick, true);
    if (acts) { titleCase(acts); if (window.MutationObserver) new MutationObserver(function () { titleCase(acts); }).observe(acts, { childList: true }); }
    SS.on('phase', function () {                                                // the new game exists now: write the pick into it
      var st = SS.state;
      if (!sqzWant || !st || st.phase === 'title') return;
      if (squeezerNow() !== sqzWant) setSqueezer(sqzWant);
      sqzWant = null;
    });
    SS.on('ui:open', function (p) { if (p && p.name === 'settings') safe('squeezer setting', settingsRow); });
  }
  /** Settings: one row, two names */
  function settingsRow() {
    var body = document.querySelector('[data-modal="settings"] .set-body'), acts = body && body.querySelector('.set-actions'), bs = {};
    if (!body || body.querySelector('.sqz-set') || !SS.state) return;
    function one(v) {
      return (bs[v] = h('button', { class: 'sqz-opt', type: 'button', 'aria-pressed': String(squeezerNow() === v), onclick: function () {
        var k; SS.sfx('click');
        if (squeezerNow() !== v && !setSqueezer(v)) return;
        for (k in bs) bs[k].setAttribute('aria-pressed', String(k === v));
      } }, WHO[v]));
    }
    body.insertBefore(h('div', { class: 'set-row sqz-set', role: 'group', 'aria-label': 'Squeezer' }, I('people', 'ico--lg'),
      h('span', { class: 'set-text' }, h('b', null, 'Squeezer'), h('span', { class: 'set-desc' }, 'Who runs the stand. A look only.')),
      h('span', { class: 'sqz-opts' }, one('female'), one('male'))), acts);
  }

  /* What this file shares with the screens split out of it (screens-prep.js so far), as SS.Screens.kit.
   * To share one more helper, add its name here and take it at the top of the other file (var x = K.x).
   * body and foot join in init(); the other file hangs its own functions on the kit when it loads
   * (buildPrep, patchPrep, prepIs, dropPrep), and they are only ever called after init(). */
  var K = {
    sim: sim, I: I, money: money, int: int, num: num, plural: plural, txt: txt, cls: cls, restart: restart, safe: safe,
    tinted: tinted, burstAt: burstAt, mixHex: mixHex, dex: dex, boostDef: boostDef, boostDot: boostDot,
    showSheet: showSheet, navBtn: navBtn, secHead: secHead, shopGlow: shopGlow, truckPrepSlot: truckPrepSlot, open: open, onChange: onChange,
    body: null, foot: null
  };

  SS.Screens = {
    kit: K,
    carWash: carWash,
    init: function () {
      sheet = document.getElementById('sheet');
      if (!sheet) return;
      body = sheet.querySelector('.sheet-body') || sheet.appendChild(h('div', { class: 'sheet-body' }));
      foot = sheet.querySelector('.sheet-foot') || sheet.appendChild(h('div', { class: 'sheet-foot' }));
      K.body = body; K.foot = foot;
      SS.on('phase', onPhase);
      ['cart', 'recipe', 'price', 'cash', 'gift', 'rescue', 'daily:claim', 'upgrade:buy', 'flavor:buy', 'flavor:set', 'location:set', 'location:unlock', 'reputation', 'milestone',
        'dealer:buy', 'boost:on', 'regular:new', 'regular:lost', 'perk:buy', 'franchise:ready', 'chapter', 'legend', 'item:get', 'item:swap', 'item:exchange']
        .forEach(function (e) { SS.on(e, onChange); });
      SS.on('dealer:setup', function (p) { if (p && p.step === 'ready') onChange(); });
      SS.on('franchise', function (p) { safe('franchise ceremony', function () { ceremony(p); }); });
      SS.on('greet', function (p) { safe('welcome back', function () { onGreet(p); }); });
      var legal = document.getElementById('legal-link');
      if (legal) legal.addEventListener('click', function () { open('legal'); });
      safe('title', titleSetup);
      onPhase();
    },
    open: function (name, opt) { return safe('open ' + name, function () { return open(name, opt); }); },
    /** confirm, then franchise (the ceremony follows); false when franchising is not possible now */
    franchise: function () { return !!safe('franchise', franchiseNow); },
    /** the gold seal as SVG markup, for ui.js: sealSvg(n, rimTop, rimBottom) */
    seal: function (n, a, b) { return sealSvg(n, a, b); }
  };
})();
