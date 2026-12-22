/* Squeeze Street — ui.js
 * The interface shell (DOM only): HUD, title screen, day bar, pause card, modals, toasts,
 * banners, coach tips, settings, how to play and the win screen.
 * Builds SS.UI exactly as the contract in core.js describes. Styles live in css/ui.css.
 * Everything that talks over the street (banners, toasts, hint pills, coach tips) goes through calm(): one banner in
 * the sky, one small hint over the day bar, and on a phone only one of the two.
 */
(function () {
  'use strict';
  var SS = window.SS;
  if (!SS || !SS.h || !SS.DATA) return;
  var h = SS.h, D = SS.DATA, clamp = SS.clamp, ITEMS = D.itemOrder;
  var LOC_ICON = { street: 'locStreet', park: 'locPark', beach: 'locBeach', downtown: 'locDowntown', carnival: 'locCarnival' };
  var WX_NOTE = {
    sunny: 'Clear skies again.', heatwave: 'Thirsty crowds, and they want ice.', cloudy: 'Fewer people feel thirsty.',
    rainy: 'The street is emptying out.', storm: 'Hardly anyone is about.'
  };
  // starter goals (core.js contract): an icon per kind, and a short how-to for the next-goal chip
  var GOAL_ICON = { bells: 'bell', tipsTaken: 'tipjar', perfectRun: 'squeeze', paradeGroups: 'goldBell', upgrades: 'shop', regulars: 'regular', cups: 'cup', dayCups: 'cup' };
  var GOAL_HOW = { tipsTaken: 'Tap a coin for a tip', perfectRun: 'Squeeze in the gold zone', paradeGroups: 'Ring the golden bell' };
  var ITEMS5 = D.items5 || {}, IR = D.itemRules || { rarity: {} };
  function rarityOf(id) { var it = ITEMS5[id]; return (it && IR.rarity && IR.rarity[it.rarity]) || { name: '', color: '#ffd83d' }; }
  function goalIcon(m) { return (m && m.starter && GOAL_ICON[m.kind]) || ''; }
  var BUMP = [{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.4 }, { transform: 'scale(1)' }];
  var SHAKE = [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }];

  var R = {};                                   // root elements
  var hud = {}, bar = {}, ttl = {}, pause = {}; // element refs per area
  var dv = {};                                  // last values written to the day bar
  var phase = 'title', inited = false, warned = {};

  /* ------------------------------------------------------------------ *
   * Small helpers
   * ------------------------------------------------------------------ */
  function $(id) { return document.getElementById(id); }
  function ico(name, cls) { return SS.iconEl(name, cls); }
  function warn(tag, e) { if (!warned[tag]) { warned[tag] = 1; console.error('[SS.UI] ' + tag, e); } }
  /** guarded SS.Sim call: sim('setPrice', 1.5) */
  function sim(name) {
    var S = SS.Sim;
    if (!S || typeof S[name] !== 'function') return undefined;
    try { return S[name].apply(S, Array.prototype.slice.call(arguments, 1)); } catch (e) { warn('Sim.' + name, e); return undefined; }
  }
  /** a real <button> that clicks audibly */
  function btn(cls, kids, fn, attrs) {
    var p = { class: cls, type: 'button' }, k;
    if (attrs) for (k in attrs) p[k] = attrs[k];
    var b = h('button', p, kids);
    b.addEventListener('click', function (e) { SS.sfx('click'); if (fn) fn(e, b); });
    return b;
  }
  function put(el, v) { if (el && el._v !== v) { el._v = v; el.textContent = v; return true; } return false; }
  function setIcon(holder, name) { if (holder && holder._n !== name) { holder._n = name; holder.innerHTML = SS.icon(name); return true; } return false; }
  /** one-shot flourish; skipped entirely when motion is reduced */
  function anim(el, frames, ms, easing) {
    if (!el || !el.animate || SS.reduced()) return;
    try { el.animate(frames, { duration: ms, easing: easing || 'ease-out' }); } catch (e) { /* cosmetic only */ }
  }
  /** show or hide a piece of the shell with a goodbye: .is-leaving plays the exit (css), then `hidden` takes it off the page */
  function show(el, on) {
    if (!el || on !== !!(el.hidden || el._bye)) return;     // it is so already (or already on its way out)
    clearTimeout(el._bye); el._bye = 0;
    el.classList.toggle('is-leaving', !on && !SS.reduced());
    if (on || SS.reduced()) { el.hidden = !on; return; }
    el._bye = setTimeout(function () { el._bye = 0; el.hidden = true; el.classList.remove('is-leaving'); }, 130);
  }
  function stars1(v) { return (Math.round((Number(v) || 0) * 10) / 10).toFixed(1); }
  function itemName(id) { var it = D.items[id]; return it ? it.name.toLowerCase() : 'supplies'; }
  function refuse(el, text, icon) { SS.sfx('error'); anim(el, SHAKE, 300); if (text) toast(text, 'info', icon || 'info', true); }
  function soundOn() { var s = SS.state && SS.state.settings; return !!s && !!(s.sfx || s.music); }
  function toggleSound() { var on = !soundOn(); sim('setSetting', 'sfx', on); sim('setSetting', 'music', on); }
  function openScreen(name) {
    if (SS.Screens && SS.Screens.open) { try { SS.Screens.open(name); } catch (e) { warn('Screens.open', e); } }
    else refuse(null, 'That screen is still being set up.');
  }
  /* Squeezy, the mascot, as a little sticker in the UI: an <img> of his art for the pose (its SVG ids stay out of the page).
   * Poses (js/mascot.js draws them, css/ui.css moves the sticker): talk wave cheer wow think wink worried proud sleepy point. */
  function sqSrc(pose) {
    var M = SS.Mascot;
    return !M ? '' : M.src ? M.src(pose) : M.svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(M.svg) : '';
  }
  function squeezy(pose) {
    pose = pose || 'talk';
    var src = sqSrc(pose);
    return h('span', { class: 'sq sq--' + pose, 'data-sq': pose, 'aria-hidden': 'true' }, src ? h('img', { src: src, alt: '', draggable: 'false' }) : ico('lemon'));
  }
  function oneOf(a) { return a[Math.floor(Math.random() * a.length)]; }
  var PAUSE_LINES = ['Squeezy is taking a juice break too.', 'Even lemons need a breather.', 'Ahh, a little shade. Take your time.', 'Squeezy is guarding the pitcher. Nobody sips.'];
  var GROC_LINES = ['A big restock just landed at the stand.', 'She said she was just popping out. Look at all this!', 'Mom always knows what we need.'];
  /** the food truck button appears once the truck is for sale or owned */
  function truckShown() { var s = SS.state; return !!(s && (s.truck || sim('truckUnlocked'))); }
  /* franchising (the contract in core.js): the sim's numbers when it has them, else what the state holds */
  function frInfo() { var f = sim('franchiseInfo'); return f && typeof f === 'object' ? f : null; }
  function frState() { var f = SS.state && SS.state.franchise; return f && typeof f === 'object' ? f : {}; }
  function frLevel() { var f = frInfo(); return Math.max(0, Math.floor(Number(f ? f.level : frState().level) || 0)); }
  function frCh2() { var f = frInfo(); return !!(f ? f.ch2 : frState().ch2); }
  /** Franchise HQ shows in the HUD once Chapter 2 is open or a franchise has been handed over */
  function frShown() { return !!(SS.Screens && (frCh2() || frLevel() > 0)); }
  function openGoals(ch) { if (SS.Screens && SS.Screens.open) { try { SS.Screens.open('goals', { chapter: ch }); } catch (e) { warn('Screens.open', e); } } }
  function squeezeOn() { return !!(SS.Sim && typeof SS.Sim.squeezeInfo === 'function'); }

  /* ------------------------------------------------------------------ *
   * HUD
   * ------------------------------------------------------------------ */
  var pendDelta = 0, deltaTimer = 0;
  var NARROW = window.matchMedia ? window.matchMedia('(max-width: 520px)') : { matches: false };

  function buildHud() {
    hud.dayNum = h('b', { class: 'hud-day-num display num' }, '1');
    hud.frBadge = h('span', { class: 'hud-fr num', hidden: true });                       // "#2": which franchise this is
    hud.day = h('div', { class: 'hud-bar hud-day' }, h('span', { class: 'label' }, 'Day'), hud.dayNum, hud.frBadge);

    hud.locIco = h('span', { class: 'hud-ico' });
    hud.locName = h('span', { class: 'hud-loc-name' });
    hud.loc = btn('hud-seg hud-loc', [hud.locIco, hud.locName], onLoc);
    hud.wxIco = h('span', { class: 'hud-ico' });
    hud.wxTemp = h('b', { class: 'num' });
    hud.wxName = h('span', { class: 'hud-sr' });
    hud.wxTag = h('span', { class: 'hud-wx-tag label' }, 'Forecast');
    hud.wx = h('div', { class: 'hud-seg hud-wx' }, hud.wxIco, hud.wxTemp, hud.wxName, hud.wxTag);
    hud.clockText = h('b', { class: 'hud-clock-text num' }, SS.clockText(0));
    hud.track = h('div', { class: 'hud-clock-track', 'aria-hidden': 'true' }, h('i', { class: 'hud-clock-fill' }), h('i', { class: 'hud-clock-sun' }));
    hud.clock = h('div', { class: 'hud-bar hud-clock', hidden: true }, h('span', { class: 'hud-sr' }, 'Time '), hud.clockText, hud.track);
    hud.subBoosts = h('span', { class: 'hud-sub-boosts', 'aria-hidden': 'true' });       // today's boosts, on narrow phones only
    hud.sub = h('div', { class: 'hud-sub' }, h('div', { class: 'hud-bar hud-ctx' }, hud.loc, hud.wx), hud.clock, hud.subBoosts);

    hud.repStars = h('span', { class: 'hud-rep-full', html: SS.starsHTML(0) });
    hud.repOn = hud.repStars.querySelector('.stars-on');
    hud.repNum = h('b', { class: 'num' }, '0.0');
    hud.rep = h('div', { class: 'hud-seg hud-rep', id: 'hud-rep', role: 'img', title: 'Your reputation' },
      hud.repStars, h('span', { class: 'hud-rep-one', html: SS.icon('star') }), hud.repNum);
    hud.cash = h('span', { class: 'hud-cash-num display num', id: 'hud-cash' }, SS.fmtMoney(0));
    hud.cashSeg = h('div', { class: 'hud-seg hud-cash', title: 'Cash' }, ico('coin'), h('span', { class: 'hud-sr' }, 'Cash '), hud.cash);
    hud.stats = h('div', { class: 'hud-bar hud-stats' }, hud.rep, hud.cashSeg);

    // Dex's deals during the day: his face, today's boosts as a little stack, a dot while a limited edition is in
    hud.dealsStack = h('span', { class: 'hud-deals-stack', 'aria-hidden': 'true' });
    hud.deals = btn('hud-bar hud-deals', [h('span', { class: 'hud-deals-face' }, ico('dealer')), hud.dealsStack, h('i', { class: 'hud-deals-dot', 'aria-hidden': 'true' })],
      function () { openScreen('dealer'); }, { hidden: true });

    hud.snd = btn('btn btn--icon', null, toggleSound);
    hud.truck = btn('btn btn--icon hud-truck', ico('truck'), function () { openScreen('campaign'); }, { 'aria-label': 'Food Truck', title: 'Food Truck', hidden: !truckShown() });
    hud.fr = btn('btn btn--icon hud-frbtn', ico('franchise'), function () { openScreen('franchise'); }, { 'aria-label': 'Franchise HQ', title: 'Franchise HQ', hidden: !frShown() });
    hud.btns = h('div', { class: 'hud-btns' },
      hud.fr, hud.truck,
      btn('btn btn--icon', ico('brush'), function () { openScreen('custom'); }, { 'aria-label': 'Customise', title: 'Customise' }),
      btn('btn btn--icon', ico('trophy'), function () { openScreen('goals'); }, { 'aria-label': 'Goals', title: 'Goals' }),
      hud.snd,
      btn('btn btn--icon', ico('gear'), openSettings, { 'aria-label': 'Settings', title: 'Settings' }));
    hud.menuBtn = btn('btn btn--icon hud-menu-btn', ico('menu'), function () { toggleMenu(); },
      { 'aria-label': 'Menu', 'aria-haspopup': 'true', 'aria-expanded': 'false' });
    hud.menu = h('div', { class: 'hud-menu panel', role: 'menu', hidden: true });
    R.hud.replaceChildren(hud.day, hud.sub, hud.deals, hud.stats, hud.btns, hud.menuBtn, hud.menu);
    stationery();
  }

  /** Show the deals button while Dex is open for business during the day. Cheap: runs on events, not per frame. */
  function refreshDeals() {
    if (!hud.deals) return;
    var s = SS.state, info = s && s.phase === 'day' ? sim('dealerInfo') : null;
    var on = !!(info && info.present && Array.isArray(info.offers));
    show(hud.deals, on);
    R.hud.classList.toggle('has-deals', on);
    if (!on) { if (hud.dealsKey) { hud.dealsKey = null; hud.dealsStack.replaceChildren(); hud.subBoosts.replaceChildren(); } fitHud(); return; }
    var act = (info.active || []).filter(function (id) { return D.boosts && D.byId(D.boosts, id); }), key = act.join(',');
    var lim = info.offers.some(function (o) { return (o.kind === 'limited' || o.kind === 'item') && !o.sold; });
    if (hud.dealsKey !== key) {
      var grew = hud.dealsKey != null && key.length > hud.dealsKey.length;
      hud.dealsKey = key;
      var dots = act.slice(0, 3).map(function (id, i) {
        var b = D.byId(D.boosts, id);
        return h('span', { class: 'hud-deals-boost' + (grew && i === Math.min(act.length, 3) - 1 ? ' is-new' : ''), style: '--bc:' + b.color }, ico(b.icon));
      });
      if (act.length > 3) dots.push(h('span', { class: 'hud-deals-more num' }, '+' + (act.length - 3)));
      hud.dealsStack.replaceChildren.apply(hud.dealsStack, dots);
      hud.subBoosts.replaceChildren.apply(hud.subBoosts, dots.map(function (d) { return d.cloneNode(true); }));
    }
    hud.deals.classList.toggle('has-boosts', act.length > 0);
    hud.deals.classList.toggle('has-limited', lim);
    var names = act.map(function (id) { return D.byId(D.boosts, id).name; });
    var label = 'Dex\'s deals' + (names.length ? '. Active today: ' + names.join(', ') : '') + (lim ? '. Something limited is in today' : '');
    hud.deals.setAttribute('aria-label', label);
    hud.deals.title = label;
    fitHud();
  }

  function onLoc() {
    if (phase === 'day') refuse(hud.loc, 'The stand stays put while it is open.', 'map');
    else openScreen('map');
  }

  function menuItem(icon, label, fn) {
    return btn('hud-menu-item', [ico(icon), label], function () { toggleMenu(false); fn(); }, { role: 'menuitem' });
  }
  function toggleMenu(force) {
    if (!hud.menu) return;
    var open = typeof force === 'boolean' ? force : !hud.menuOn;
    if (open === !!hud.menuOn) return;
    hud.menuOn = open;
    if (open) {
      var items = [menuItem('trophy', 'Goals', function () { openScreen('goals'); })];
      if (frShown()) items.push(menuItem('franchise', 'Franchise HQ', function () { openScreen('franchise'); }));
      if (phase === 'day') items.push(menuItem('pause', 'Pause', function () { SS.setPaused(true); }));
      else items.push(menuItem('map', 'Map', function () { openScreen('map'); }));
      items.push(menuItem('brush', 'Customise', function () { openScreen('custom'); }));
      if (truckShown()) items.push(menuItem('truck', 'Food Truck', function () { openScreen('campaign'); }));
      items.push(menuItem(soundOn() ? 'sound' : 'mute', soundOn() ? 'Sound is on' : 'Sound is off', toggleSound));
      items.push(menuItem('gear', 'Settings', openSettings));
      if (phase === 'day') items.push(h('p', { class: 'hud-menu-note', role: 'none' }, 'The day waits while this is open.'));
      hud.menu.replaceChildren.apply(hud.menu, items);
    }
    show(hud.menu, open);
    hud.menuBtn.setAttribute('aria-expanded', String(open));
    R.hud.classList.toggle('is-menu-open', open);
    if (open && hud.menu.firstChild) hud.menu.firstChild.focus();
    // The day stands still while the menu covers the street: Sim.setHold alone froze the Snatchers but not the stand, which
    // made a held menu a free guard. A full pause needs no hold (main.js does not tick the sim). Closing lets the day go on;
    // onPause() keeps the pause card away while the flag is up.
    if (open && phase === 'day' && !SS.paused) { hud.menuHeld = true; SS.setPaused(true); }
    else if (!open && hud.menuHeld) { hud.menuHeld = false; if (phase === 'day') SS.setPaused(false); }
  }

  function refreshSound() {
    var on = soundOn(), label = on ? 'Turn sound off' : 'Turn sound on';
    [hud.snd, ttl.snd].forEach(function (b) {
      if (!b) return;
      setIcon(b, on ? 'sound' : 'mute');
      b.setAttribute('aria-label', label); b.title = label + ' (M)';
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function refreshWeather() {
    var s = SS.state;
    if (!s || !hud.wx) return;
    var fc = s.phase === 'prep';
    var wx = (s.phase === 'day' && s.today && s.today.weatherNow) || (fc ? s.forecast : s.weather) || s.forecast;
    if (!wx) return;
    var def = D.weather[wx.type] || D.weather.sunny, temp = SS.fmtTemp(wx.temp);
    if (setIcon(hud.wxIco, def.icon)) anim(hud.wxIco, BUMP, 300);       // the sky changed: the icon pops
    put(hud.wxTemp, temp);
    put(hud.wxName, ' ' + def.name + (fc ? ' forecast' : ''));
    hud.wxTag.hidden = !fc;
    hud.wx.title = (fc ? 'Forecast: ' : '') + def.name + ', ' + temp;
  }

  function setRep(v) {
    v = clamp(Number(v) || 0, 0, 5);
    put(hud.repNum, stars1(v));
    if (hud.repOn) hud.repOn.style.width = (v / 5 * 100).toFixed(1) + '%';
    hud.rep.setAttribute('aria-label', 'Reputation: ' + stars1(v) + ' out of 5 stars');
  }
  /** a phone has no room for the cents of a four-figure sum (rounded down: never more than there is) */
  function cashFmt(v) { var m = SS.fmtMoney(v); return NARROW.matches && Math.abs(v) >= 1000 ? SS.fmtMoney(Math.floor(v)).replace(/\.\d\d$/, '') : m; }
  function setCash(amount, tick) {
    amount = Number(amount) || 0;
    var len = cashFmt(amount).length;
    hud.cashSeg.classList.toggle('is-long', len > 9);
    SS.countTo(hud.cash, amount, { ms: tick ? 500 : 0, fmt: cashFmt });
    if (hud.cashLen !== len) { hud.cashLen = len; fitHud(); }
  }
  /** the stats bar must never run off its edge: when it would (the smallest phones), the day pill gives up its word.
   *  Measured only when something that sets the widths changed, never per frame. */
  function fitHud() {
    if (!hud.stats || R.hud.hidden) return;
    R.hud.classList.remove('is-tight');
    if (hud.stats.scrollWidth > hud.stats.clientWidth + 1) R.hud.classList.add('is-tight');
  }

  function refreshHud() {
    var s = SS.state;
    if (!s || !hud.day) return;
    var inDay = s.phase === 'day', loc = D.byId(D.locations, s.location) || D.locations[0];
    if (put(hud.dayNum, String(s.day || 1))) anim(hud.dayNum, BUMP, 300);
    setIcon(hud.locIco, LOC_ICON[loc.id] || 'map');
    put(hud.locName, loc.name);
    hud.loc.title = inDay ? loc.name : 'Open the map';
    hud.loc.setAttribute('aria-label', inDay ? 'Your stand is at ' + loc.name : loc.name + '. Open the map');
    hud.loc.classList.toggle('is-fixed', inDay);
    show(hud.clock, inDay);
    R.hud.classList.toggle('is-day', inDay);
    refreshWeather();
    setRep(s.reputation);
    setCash(s.cash, false);
    refreshSound();
    refreshFranchise();
    fitHud();
  }
  function refreshFranchise() {
    if (!hud.frBadge) return;
    var lvl = frLevel();
    hud.frBadge.hidden = lvl < 1;
    put(hud.frBadge, '#' + (lvl + 1));
    hud.frBadge.title = 'Franchise #' + (lvl + 1);
    hud.day.setAttribute('aria-label', 'Day ' + (SS.state && SS.state.day || 1) + (lvl > 0 ? ', franchise number ' + (lvl + 1) : ''));
    hud.fr.hidden = !frShown();
  }

  /** the little tag under the cash: what just came in or went out. tips: the pot being poured in at closing, named and held longer */
  function deltaChip(d, tips) {
    if (!d || !hud.stats || R.hud.hidden) return;
    var old = hud.stats.querySelectorAll('.hud-delta');
    if (old.length > 1) old[0].remove();
    var el = h('span', { class: 'hud-delta chip num ' + (d > 0 ? 'chip--good' : 'chip--bad') + (tips ? ' hud-delta--tips' : ''), 'aria-hidden': 'true' },
      tips ? ico('tipjar') : null, (tips ? 'Tips ' : '') + (d > 0 ? '+' : '') + SS.fmtMoney(d));
    hud.stats.append(el);
    setTimeout(function () { el.remove(); }, tips ? 2300 : 1250);
  }
  function flushDelta() {
    deltaTimer = 0;
    var d = Math.round(pendDelta * 100) / 100;
    pendDelta = 0;
    deltaChip(d, false);
  }
  function onCash(p) {
    var s = SS.state;
    if (!s || !hud.cash) return;
    var delta = (p && Number(p.delta)) || 0;
    setCash(p && typeof p.amount === 'number' ? p.amount : s.cash, true);
    if (!delta) return;
    var A = SS.ART, wash = A && A.tint ? A.tint(delta > 0 ? A.pal.leaf : A.pal.coral, 0.72) : 'transparent';     // the pale tint of base.css (--leaf-pale, --coral-pale)
    anim(hud.cashSeg, [{ backgroundColor: wash }, { backgroundColor: 'transparent' }], 600);
    if (delta > 0) anim(hud.cash, [{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: 0.4 }, { transform: 'scale(1)' }], 260);     // (a small one: the coin sits right beside it)
    if (p.reason === 'tip') { deltaChip(delta, true); return; }      // closing time: the tip pot is poured into the till (sim.js bankTips), once
    pendDelta += delta;
    if (!deltaTimer) deltaTimer = setTimeout(flushDelta, 170);   // a burst of sales shows as one number
  }
  function onRep(p) {
    var s = SS.state;
    if (!s || !hud.rep) return;
    setRep(p && typeof p.value === 'number' ? p.value : s.reputation);
    if (p && p.delta) anim(hud.repNum, BUMP, 300);
  }

  /* ------------------------------------------------------------------ *
   * Day bar
   * ------------------------------------------------------------------ */
  function stat(icon, label, cls) {
    var num = h('b', { class: 'num' }, '0');
    return { num: num, n: -1, lvl: -1, el: h('div', { class: 'daybar-stat' + (cls ? ' ' + cls : ''), title: label }, ico(icon), num, h('span', { class: 'hud-sr' }, ' ' + label)) };
  }
  function buildDaybar() {
    var P = D.price;
    bar.bellCd = h('span', { class: 'daybar-bell-cd num', 'aria-hidden': 'true' });
    // the special ring at work: its icon and the seconds it has left
    bar.bellFxIco = h('span', { class: 'daybar-bell-fx-ico' });
    bar.bellFxN = h('b', { class: 'num' });
    bar.bellFx = h('span', { class: 'daybar-bell-fx', 'aria-hidden': 'true', hidden: true }, bar.bellFxIco, bar.bellFxN);
    bar.bell = btn('daybar-bell', [h('span', { class: 'daybar-bell-face' }, ico('bell')), bar.bellCd, bar.bellFx], onBell,
      { 'data-tut': 'bell', 'aria-label': 'Ring the bell', title: 'Ring the bell to call people over (B)' });
    // the charged special rings: tap one to ring the bell with it
    bar.rings = h('div', { class: 'daybar-rings', role: 'group', 'aria-label': 'Special rings', hidden: true });
    bar.price = SS.stepper({ value: P.start, min: P.min, max: P.max, step: P.step, fmt: SS.fmtMoney, label: 'price', onChange: function (v) { sim('setPrice', v); } });
    bar.speedBtns = [1, 2, 3].map(function (n) {
      return btn('daybar-speed-btn', n + '×', function () { onSpeed(n); },
        { 'aria-pressed': 'false', 'aria-label': 'Speed ' + n + ' times', title: 'Speed ' + n + '× (press ' + n + ')' });
    });
    bar.speed = h('div', { class: 'daybar-speed', 'data-tut': 'speed', role: 'group', 'aria-label': 'Game speed' }, bar.speedBtns);
    var pauseBtn = btn('btn btn--icon daybar-pause', ico('pause'), function () { SS.setPaused(true); }, { 'aria-label': 'Pause', title: 'Pause (Space)' });
    var ctl = h('div', { class: 'daybar-ctl' }, bar.bell,
      h('div', { class: 'daybar-price' }, h('span', { class: 'label' }, 'Price'), bar.price), bar.speed, pauseBtn);

    bar.pitNum = h('b', { class: 'num' }, '0/0');
    bar.pitMeter = h('div', { class: 'meter daybar-pit-meter' }, h('i'));
    bar.pit = h('div', { class: 'daybar-pit', title: 'Cups left in the pitcher' }, ico('pitcher'),
      h('div', { class: 'daybar-pit-col' }, bar.pitNum, bar.pitMeter), h('span', { class: 'hud-sr' }, ' cups in the pitcher'));
    bar.stock = ITEMS.map(function (it) { var c = stat(D.items[it].icon, D.items[it].name + ' left'); c.el.dataset.stock = it; return c; });   // data-stock: fx.js flies groceries here
    bar.line = stat('people', 'in line');
    bar.sold = stat('drink', 'cups sold today', 'daybar-sold');
    bar.take = stat('cash', 'taken today, the tips in the pot included', 'daybar-take');
    bar.take.num.textContent = SS.fmtMoney(0);
    var stats = h('div', { class: 'daybar-stats', role: 'group', 'aria-label': 'Today so far' },
      bar.pit, h('i', { class: 'daybar-sep' }), bar.stock.map(function (c) { return c.el; }),
      h('i', { class: 'daybar-sep' }), bar.line.el, bar.sold.el, bar.take.el);
    // the tip pot: tips wait here all day (a Snatcher takes from it, never from cash) and are poured into cash at closing.
    // A kraft tag tacked to the board's top edge, across from the goal: the ledger slip has no room for a ninth cell on a phone.
    bar.pot = { n: -1, num: h('b', { class: 'num' }, SS.fmtMoney(0)) };
    bar.pot.el = h('div', { class: 'chip daybar-pot is-empty', title: 'The tip pot. It is poured into your cash at closing.' },
      ico('tipjar'), h('span', { class: 'daybar-pot-l' }, 'Tips', h('span', { class: 'hud-sr' }, ' in the pot:')), bar.pot.num);

    bar.floatIco = h('span', { class: 'hud-ico' });
    bar.floatText = h('span', { class: 'daybar-float-text' });
    bar.floatMeter = h('div', { class: 'meter daybar-float-meter' }, h('i'));
    bar.closeBtn = btn('btn btn--sm btn--primary', 'Close Up Early', onCloseEarly);
    bar.hint = h('div', { class: 'daybar-hint', role: 'status', hidden: true }, bar.floatIco, bar.floatMeter, bar.floatText, bar.closeBtn);
    // the Golden Bell Parade: "Ring the golden bell!" and the seconds left while it glows, then a draining bar and the groups
    // served while the band marches (the numbers stay out of the live region)
    bar.parL = h('span', { class: 'daybar-par-l display' });
    bar.parN = h('b', { class: 'daybar-par-n display num', 'aria-hidden': 'true' });
    bar.parFill = h('i', { class: 'daybar-par-fill' });
    bar.parSr = h('span', { class: 'hud-sr' });
    bar.par = h('div', { class: 'daybar-par', role: 'status', hidden: true },
      h('span', { class: 'daybar-par-ico' }, ico('goldBell')),
      h('span', { class: 'daybar-par-main', 'aria-hidden': 'true' }, bar.parL, h('span', { class: 'daybar-par-track' }, bar.parFill)),
      bar.parN, bar.parSr);
    bar.goalText = h('span', { class: 'daybar-goal-text' });
    bar.goalIco = h('span', { class: 'hud-ico' });
    bar.goal = h('div', { class: 'chip daybar-goal', hidden: true }, bar.goalIco, bar.goalText);
    // the shelf over the bar holds one small hint at a time (calm() picks it): the mixing, sold-out or quiet-day pill, the
    // parade pill or a toast. render.js keeps the street clear of it by this class name.
    bar.float = h('div', { class: 'daybar-float' }, bar.hint, bar.par);
    bar.panel = h('div', { class: 'daybar-panel panel' }, bar.float, bar.goal, bar.pot.el, ctl, bar.rings, stats);
    R.daybar.replaceChildren(bar.panel);
    priceTag();
  }
  /* ---- the stand's stationery, made by hand ---- *
   * One mark per bar is painted with the street's own brush (SS.Paint) instead of being set by CSS: the Day tag up in the
   * HUD is a hand-cut kraft tag, and the price on the day bar is the stand's own coral price tag, lettered in the
   * sign-writer's glyphs. A banner's heading sits on one dry lemon brush stroke. All of it is baked once (the price tag again
   * when its box changes size) and blitted; without the kit css/ui.css keeps flat card. */
  /** ONE HAND-CUT TAG, w x h CSS px with its top-left at (x, y), inside a bake. Scissors, not a ruler: no corner is square
   *  and no edge is level. With it: the plum block it throws (dx, dy) and the float edge (css --ring: ink at 55%, mixed into
   *  the tag's own colour and laid under the paint, so the bristles break it). o = { seed, under, dx, dy, ring } */
  function cutTag(g, x, y, w, h, hex, o) {
    var P = SS.Paint, A = SS.ART, k = Math.min(1, h / 34), c = [4.2 * k, 2.4 * k, 3.4 * k, 2 * k], r = o.ring == null ? 1.8 : o.ring, cx = x + w / 2, cy = y + h / 2, i;
    var pts = [x + c[0], y + 0.9, x + w - c[1], y + 0.1, x + w - 0.2, y + c[1] + 0.6, x + w - 0.9, y + h - c[2],
      x + w - c[2] - 0.6, y + h - 0.3, x + c[3] + 0.4, y + h - 1.1, x + 0.7, y + h - c[3] - 0.4, x + 0.1, y + c[0] + 0.5];
    var edge = pts.map(function (v, j) { return v + (v > (j % 2 ? cy : cx) ? r : -r); });
    g.fillStyle = o.shade || 'transparent';                   // (the block: one flat shape of the interface's plum, down and to the right)
    g.save(); g.translate(o.dx || 0, o.dy || 0); P.trace(g, P.wob(edge, 0.5 * P.u, o.seed + 3)); g.fill(); g.restore();
    if (r > 0) { g.fillStyle = A.mix(hex, A.pal.ink, 0.55); P.trace(g, P.wob(edge, 0.6 * P.u, o.seed + 5)); g.fill(); }
    for (i = 0; i < 2; i++) pts = P.paint(g, pts, hex, { seed: o.seed, rag: 0, amp: i ? 0 : 0.7, under: i ? null : o.under, ue: 1.1, tracks: i ? 0 : 0.3, dir: 0.06 }).slice();   // (twice: the second coat closes the first one's dry edge, so text has a calm ground)
    return pts;
  }
  /** the interface's one shadow colour, as css/base.css has it (--shade) */
  function plum() { var v = window.getComputedStyle ? getComputedStyle(document.documentElement).getPropertyValue('--shade').trim() : ''; return v || 'rgba(70, 52, 96, .24)'; }
  var TAG_M = 8;                                             // the Day tag's picture: this much room round the tag for its ring and block (css/ui.css .hud-day::before knows it, and the 68 x 42)
  function stationery() {
    var P = SS.Paint, A = SS.ART, root = document.documentElement;
    if (!P || !P.begin || !P.dry || !A || !A.pal || !A.pal.kraft) return;
    try {
      var dpr = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1))), cv, g, W = 68, H = 42;
      var sheet = function (w, h) { cv = document.createElement('canvas'); cv.width = w * dpr; cv.height = h * dpr; g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g; };
      P.begin(sheet(1, 1), dpr, 0, dpr);
      [0, 0.06, 0.12].forEach(function (dk, i) {             // the Day tag, three times: by day, at dusk and at night (the kraft takes the night as the paper does in css/ui.css)
        var kraft = A.mix(A.pal.kraft, A.pal.indigo, dk);
        sheet(W + TAG_M * 2, H + TAG_M * 2);
        cutTag(g, TAG_M, TAG_M, W, H, kraft, { seed: 71, under: A.mix(A.pal.lemonPale, A.pal.indigo, dk), dx: 2.5, dy: 4, shade: plum() });
        P.dry(g, [TAG_M + 9, TAG_M + H - 5.5, TAG_M + 30, TAG_M + H - 6.4, TAG_M + W - 8, TAG_M + H - 5.2], 1.1, A.shade(kraft, 0.5), { seed: 72, den: 'thin', a: 0.7 });     // one fibre of the kraft, along the foot
        root.style.setProperty('--tag-kraft' + (i ? '-' + (i + 1) : ''), 'url(' + cv.toDataURL('image/png') + ')');
      });
      sheet(180, 30);                                        // the swash: one broad dry stroke of lemon, bristles skipping, not quite level
      P.dry(g, [5, 17, 60, 13.5, 120, 15, 175, 12.5], 17, A.pal.lemon, { seed: 73, den: 'dry' });
      P.dry(g, [14, 21, 90, 19.5, 160, 18], 6, A.pal.lemon, { seed: 74, den: 'thin', a: 0.8 });
      root.style.setProperty('--swash', 'url(' + cv.toDataURL('image/png') + ')');
      P.end();
      root.classList.add('has-hand');
    } catch (e) { warn('stationery', e); }
  }
  /** The price on the day bar is the stand's price tag: a hand-cut coral card between the two steppers, the price lettered
   *  on it in the sign-writer's glyphs (Paint.glyphs, the same sprites the stand's tag uses). The card is the coral's deep tone with coral under it
   *  (the stand's is coral itself): paper figures this small need 5.8:1, and paper is only ever read on a -deep tone. The stepper's own <output> stays in the page for a screen
   *  reader and for the layout; its ink is hidden under the tag by css/ui.css (.has-tag).
   *  A new price: one clear, one blit of the card, one drawImage a character. The card is painted again only when its box changes size. */
  function priceTag() {
    var P = SS.Paint, A = SS.ART, out = bar.price && bar.price.querySelector('.stepper-val');
    if (!out || !P || !P.glyphs || !P.begin || !A || !A.pal || typeof ResizeObserver !== 'function' || typeof MutationObserver !== 'function') return;
    var cv = h('canvas', { class: 'daybar-tag', 'aria-hidden': 'true' }), body = A.pal.coralDeep, dark = A.mix(A.pal.coralDeep, A.pal.ink, 0.6), M = 5;
    var bg = null, W = 0, H = 0, dpr = 1, last = '';
    function draw() {
      var str = String(out.textContent || '').replace(/[^0-9$.,\-]/g, ''), g, z;
      if (!bg || !W) return;
      g = cv.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(bg, 0, 0);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      z = Math.min((H - M * 2) * 0.5, (W - M * 2 - 6) / Math.max(0.1, P.textW(str, 1)));   // (3 px of card each side of the figures; on a 46 px card that keeps them 10 px tall, the size the typed price had)
      P.glyphs(g, str, W / 2 - 0.4, H / 2 - 0.6 + z * 0.5, z, { fill: A.pal.paper, block: dark, align: 'center', z: dpr });
      if (last && last !== str) anim(cv, BUMP, 260);         // it pops, as the tag on the stand does (anim() stands still under reduced motion)
      last = str;
    }
    function bake() {
      var w = cv.clientWidth, hh = cv.clientHeight, d = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1))), g;
      if (!w || !hh || (w === W && hh === H && d === dpr && bg)) return;
      try {
        W = w; H = hh; dpr = d; cv.width = W * dpr; cv.height = H * dpr;
        bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
        P.begin(g, dpr, 0, dpr);
        cutTag(g, M, M - 1, W - M * 2, H - M * 2, body, { seed: 61, under: A.pal.coral, dx: 2, dy: 3, ring: 0, shade: plum() });
        P.dry(g, [M + 6, H - M - 4.6, W / 2, H - M - 5.2, W - M - 6, H - M - 5.8], 1.2, dark, { seed: 62, den: 'dry', a: 0.6 });   // the stand's tag has this stroke along its foot too
        P.end();
        draw();
      } catch (e) { bg = null; warn('priceTag', e); bar.price.classList.remove('has-tag'); }
    }
    bar.price.insertBefore(cv, bar.price.firstChild);
    bar.price.classList.add('has-tag');
    new ResizeObserver(bake).observe(cv);
    new MutationObserver(draw).observe(out, { childList: true, characterData: true, subtree: true });
  }

  /** The first goal not reached yet ('Next: Lunch rush 14/25'), hidden once every goal is done. Runs on sales, not per frame.
   *  Chapter 2 goals wait until Chapter 2 is open; once Chapter 1 is done they come next, in gold. */
  function refreshGoal() {
    if (!bar.goal) return;
    var m = null, p = null, i, ch2 = frCh2(), pi = sim('paradeInfo'), par = pi && (pi.state === 'ready' || pi.state === 'on');
    if (par) {                                               // the golden bell glows or the band is here: its goal is the one to chase
      m = D.milestones.filter(function (x) { return x.kind === 'paradeGroups'; })[0] || null;
      p = m && sim('milestoneProgress', m.id);
      if (!p || p.done || p.value >= p.target) m = null;
    }
    for (i = 0; i < D.milestones.length && !m; i++) {
      if (D.milestones[i].chapter === 2 && !ch2) continue;
      p = sim('milestoneProgress', D.milestones[i].id);
      if (p && !p.done && p.value < p.target) m = D.milestones[i];          // reached goals pay at closing: already behind us
    }
    bar.goal.hidden = !m;
    bar.panel.classList.toggle('has-goal', !!m);
    if (!m) return;
    var gold = m.chapter === 2, lead = gold ? 'Empire: ' : 'Next: ';
    bar.goal.classList.toggle('is-gold', gold);
    setIcon(bar.goalIco, gold ? 'crown' : goalIcon(m) || 'trophy');
    if (m.kind === 'paradeGroups' && pi && pi.state === 'on') { put(bar.goalText, lead + 'Serve a parade group'); return; }
    // a count shows when it means something now: best-day profit only moves at closing, and a yes/no goal ('Fresh air') needs its how
    if (p.target <= 1 || m.kind === 'dayProfit' || m.kind === 'franchises') { put(bar.goalText, lead + (p.target <= 1 && GOAL_HOW[m.kind] || String(m.desc || m.title).replace(/\.$/, ''))); return; }
    var cur = m.kind === 'lifetime' || m.kind === 'career' || m.kind === 'truckProfit' ? SS.CURRENCY : '';
    var f = function (v) { return m.kind === 'rep' ? stars1(v) : cur + SS.fmtInt(Math.floor(Math.max(0, v))); };
    put(bar.goalText, lead + m.title + ' ' + f(p.value) + '/' + f(p.target));
  }

  /** the clock has run out: the line is still being served, but the bell is done for today */
  function closing() { var td = SS.state && SS.state.today; return !!td && td.clock >= SS.DAY_LENGTH; }
  var CLOSING = 'Closing time. The bell rests now.';
  function onBell() {
    if (sim('ringBell') === true) anim(bar.bell, BUMP, 280);
    else refuse(bar.bell, closing() ? CLOSING : '', closing() ? 'clock' : null);
  }
  /** a special ring: only when the bell is ready, so a charge is never spent on a refused ring */
  function onRing(id, b) {
    var td = SS.state && SS.state.today, it = ITEMS5[id];
    if (closing()) { refuse(b, CLOSING, 'clock'); return; }
    if (td && td.bell && td.bell.cd > 0) { refuse(b, 'The bell needs a moment.', 'clock'); return; }
    if (sim('ringBell', id) === true) { anim(bar.bell, BUMP, 280); anim(b, BUMP, 280); }
    else refuse(b, it ? 'The ' + it.ring.name + ' can\'t ring right now.' : '');
  }
  /** the ring row beside the bell, from SS.Sim.ringInfo(): rebuilt only when a count or the active ring changes */
  function refreshRings(cooling) {
    var list = sim('ringInfo'), rows = Array.isArray(list) ? list.filter(function (r) { return r && ITEMS5[r.id] && (r.rings > 0 || r.active > 0); }) : [];
    var key = rows.map(function (r) { return r.id + r.rings + (r.active > 0 ? '*' : ''); }).join(','), top = null, i, kids;
    if (dv.rc !== cooling) {
      dv.rc = cooling;
      for (kids = bar.rings.children, i = 0; i < kids.length; i++) kids[i].setAttribute('aria-disabled', cooling ? 'true' : 'false');
    }
    rows.forEach(function (r) { if (r.active > 0 && (!top || r.active > top.active)) top = r; });
    var n = top ? Math.ceil(top.active - 1e-6) : 0;
    if (dv.fxn !== n || dv.fxi !== (top && top.id)) {
      dv.fxn = n; dv.fxi = top && top.id;
      bar.bellFx.hidden = !top;
      if (top) { setIcon(bar.bellFxIco, ITEMS5[top.id].icon); bar.bellFxN.textContent = n; bar.bellFx.style.setProperty('--rc', rarityOf(top.id).color); }
      bar.bell.classList.toggle('has-fx', !!top);
    }
    if (dv.rk === key) return;
    dv.rk = key;
    var a = document.activeElement, had = a && bar.rings.contains(a) ? a.getAttribute('data-ring') : null;
    bar.rings.hidden = !rows.some(function (r) { return r.rings > 0; });
    bar.panel.classList.toggle('has-rings', !bar.rings.hidden);
    bar.panel.style.setProperty('--rings', rows.filter(function (r) { return r.rings > 0; }).length);     // css/ui.css keeps the shelf clear of the tray
    bar.rings.replaceChildren.apply(bar.rings, rows.filter(function (r) { return r.rings > 0; }).map(function (r) {
      var it = ITEMS5[r.id], label = it.ring.name + ': ' + it.ring.desc + ' ' + r.rings + ' left.';
      return btn('daybar-ring' + (r.active > 0 ? ' is-on' : ''), [ico(it.icon), h('b', { class: 'num' }, r.rings)], function (e, b) { onRing(r.id, b); },
        { 'data-ring': r.id, 'aria-label': 'Ring the bell with the ' + label, title: label, 'aria-disabled': cooling ? 'true' : 'false', style: '--rc:' + rarityOf(r.id).color });
    }));
    if (had) { a = bar.rings.querySelector('[data-ring="' + had + '"]') || bar.bell; try { a.focus({ preventScroll: true }); } catch (e) { /* focus is a nicety */ } }   // a keyboard player keeps their place
  }
  function onSpeed(n) {
    var cur = (SS.state && SS.state.settings && SS.state.settings.speed) || 1;
    if (n === cur && !bar.speedBtns[n % 3].getClientRects().length) n = cur % 3 + 1;     // tight layouts show one button that cycles
    sim('setSetting', 'speed', n);
  }
  function onCloseEarly() {
    var td = SS.state && SS.state.today;
    if (!td) return;
    if (!td.soldOut) { sim('closeEarly'); return; }          // a dead rainy day: nothing to lose, so no question
    confirmBox({
      title: 'Close up early?', icon: 'clock',
      text: 'You are out of ' + itemName(td.soldOut) + ', so nobody else can buy today. Close the stand now and see how the day went?',
      yes: 'Close Up', no: 'Stay Open'
    }).then(function (ok) { if (ok) sim('closeEarly'); });
  }

  function resetDay() {
    dv = { brewLong: true };
    bar.stock.forEach(function (c) { c.n = -1; c.lvl = -1; });
    if (bar.pot) bar.pot.n = -1;                             // a new day's empty pot is not a robbery
    if (SS.state && bar.price) bar.price.set(SS.state.price);
    if (hud.track) hud.track.style.setProperty('--t', 0);
    refreshGoal();
  }
  /** mode 1: mixing a batch, 2: sold out (Close up early asks first), 3: a rainy day gone quiet (Close up early closes).
   *  What it says is set here; whether it shows is calm()'s call. */
  function setFloat(mode, out, sqz) {
    dv.fm = mode; dv.out = out; dv.sqz = sqz;
    if (!mode) return;                                       // on its way out it keeps its last words
    bar.hint.classList.toggle('is-sold', mode === 2);
    bar.hint.classList.toggle('is-wet', mode === 3);
    bar.floatMeter.hidden = mode !== 1;
    bar.closeBtn.hidden = mode < 2;
    if (mode === 1) { setIcon(bar.floatIco, sqz ? 'squeeze' : 'juicer'); put(bar.floatText, sqz ? 'Hit the gold zone for extra cups' : 'Tap the stand to squeeze faster'); }
    else if (mode === 2) { setIcon(bar.floatIco, 'warning'); put(bar.floatText, 'Out of ' + itemName(out)); }
    else if (mode === 3) { setIcon(bar.floatIco, out === 'storm' ? 'storm' : 'rain'); put(bar.floatText, 'Quiet day'); }
  }

  /** Runs every frame during the day. Only writes to the DOM when a shown value changed. */
  function refreshDay() {
    var s = SS.state, td = s && s.today;
    if (!s || !td || !bar.panel) return;
    var t = clamp(td.t || 0, 0, 1), n, i;
    n = Math.round(t * 108);                                  // the clock label moves in 5 minute steps
    if (dv.clk !== n) { dv.clk = n; hud.clockText.textContent = SS.clockText(t); }
    n = Math.round(t * 400) / 400;
    if (dv.t !== n) { dv.t = n; hud.track.style.setProperty('--t', n); }

    var b = td.bell, cd = b && b.cd > 0 ? b.cd : 0, shut = closing();
    n = b && b.max > 0 ? Math.round((1 - cd / b.max) * 200) / 200 : 1;
    if (dv.bp !== n) { dv.bp = n; bar.bell.style.setProperty('--p', n); }
    n = Math.ceil(cd);
    if (dv.bc !== n) {
      dv.bc = n; bar.bellCd.textContent = n > 0 ? n : '';
      bar.bell.classList.toggle('is-cooling', n > 0);
      bar.bell.setAttribute('aria-disabled', n > 0 || shut ? 'true' : 'false');
    }
    if (dv.shut !== shut) { dv.shut = shut; bar.bell.classList.toggle('is-shut', shut); bar.bell.setAttribute('aria-disabled', shut || cd > 0 ? 'true' : 'false'); }
    n = b && b.active > 0 ? 1 : 0;
    if (dv.ring !== n) { dv.ring = n; bar.bell.classList.toggle('is-ringing', n === 1); }
    refreshRings(cd > 0 || shut);

    var P = td.pitcher || dv, brewing = P.brew != null, max = P.max || 0, cups = Math.floor((P.cups || 0) + 1e-6);
    n = brewing ? -1 : cups * 1000 + max;
    if (dv.pit !== n) {
      if (!brewing && dv.pit === -1) anim(bar.pit, BUMP, 280);     // a fresh batch is in
      dv.pit = n; bar.pitNum.textContent = brewing ? 'Mixing' : cups + '/' + max;
      bar.pit.classList.toggle('is-brew', brewing);
      bar.pit.classList.toggle('is-over', !brewing && cups > max);     // a perfect squeeze topped it up past its size
    }
    n = Math.round(clamp(brewing ? P.brew : (max ? P.cups / max : 0), 0, 1) * 100) / 100;
    if (dv.pv !== n) { dv.pv = n; bar.pitMeter.style.setProperty('--v', n); if (brewing) bar.floatMeter.style.setProperty('--v', n); }

    var stock = s.stock || dv, rc = s.recipe || dv;
    for (i = 0; i < ITEMS.length; i++) {
      var it = ITEMS[i], cell = bar.stock[i], have = stock[it] || 0;
      var per = it === 'cups' ? 1 : it === 'ice' ? (rc.ice || 0) : (rc[it] || 0) / 10;
      n = Math.floor(have + 1e-6);
      if (cell.n !== n) { if (n > cell.n && cell.n >= 0) anim(cell.num, BUMP, 260); cell.n = n; cell.num.textContent = n; }     // a restock bumps
      n = !(per > 0) ? 0 : have / per < 1 - 1e-6 ? 2 : have / per < max ? 1 : 0;      // 1 = under one pitcher left, 2 = none
      if (cell.lvl !== n) {
        if (n > cell.lvl && cell.lvl >= 0) anim(cell.el, n === 2 ? SHAKE : BUMP, 300);     // running low nudges, running out shakes
        cell.lvl = n; cell.el.classList.toggle('is-low', n === 1); cell.el.classList.toggle('is-out', n === 2);
      }
    }

    n = td.queue ? td.queue.length : 0;
    if (bar.line.n !== n) { bar.line.n = n; bar.line.num.textContent = n; }
    n = td.sold || 0;
    if (bar.sold.n !== n) { if (n > bar.sold.n && bar.sold.n >= 0) anim(bar.sold.num, BUMP, 240); bar.sold.n = n; bar.sold.num.textContent = n; }
    n = Math.round(((td.revenue || 0) + (td.tipPot || 0)) * 100);    // the pot, not tipsEarned: what a Snatcher got away with was never taken
    if (bar.take.n !== n) { SS.countTo(bar.take.num, n / 100, { ms: n > bar.take.n && bar.take.n >= 0 ? 320 : 0 }); bar.take.n = n; }
    n = Math.round((td.tipPot || 0) * 100);
    if (bar.pot.n !== n) {
      if (bar.pot.n >= 0) anim(n > bar.pot.n ? bar.pot.num : bar.pot.el, n > bar.pot.n ? BUMP : SHAKE, 280);     // a tip drops in; a grab shakes the pot
      SS.countTo(bar.pot.num, n / 100, { ms: bar.pot.n >= 0 ? 320 : 0 });
      bar.pot.el.classList.toggle('is-empty', n === 0);
      bar.pot.n = n;
    }

    // after dusk the street is violet: the stationery steps back with it (css/ui.css tones its paper by #game[data-light]).
    // Paint.light is the scene's own clock, so the bar turns on the frame the town does. 2 = dusk, 3 = night, else no mark.
    n = SS.Paint && SS.Paint.light && SS.env ? SS.Paint.light(SS.env).q : 0;
    if (dv.lq !== n) { dv.lq = n; if (n >= 2) R.game.setAttribute('data-light', n); else R.game.removeAttribute('data-light'); }

    n = (s.settings && s.settings.speed) || 1;
    if (dv.sp !== n) {
      dv.sp = n;
      for (i = 0; i < 3; i++) { bar.speedBtns[i].classList.toggle('is-on', i + 1 === n); bar.speedBtns[i].setAttribute('aria-pressed', String(i + 1 === n)); }
    }
    if (dv.flv !== s.flavor) {
      dv.flv = s.flavor;
      var fl = D.byId(D.flavors, s.flavor);
      bar.sold.el.style.color = fl ? fl.color : '';
    }

    // a rainy or stormy day can be cut short once it is well under way and nobody is waiting (not at t = 1: it is closing already).
    // Once offered it stays for the day, so someone joining the line can't pull it out from under a tap.
    var wx = s.weather && s.weather.type;
    dv.wet = dv.wet || ((wx === 'rainy' || wx === 'storm') && t > 0.4 && !(td.queue && td.queue.length));
    var wet = dv.wet && t < 1;
    // (the mixing hint waits while the stand coach tip says the same thing)
    // the parade pill takes the hint's spot (sold out still wins: nobody can buy, so the parade is moot)
    var pm = td.soldOut ? 0 : refreshParade(td);
    var out = td.soldOut || (wet ? wx : ''), mode = td.soldOut ? 2 : pm ? 0 : wet ? 3 : brewing && dv.brewLong && !tutOn('stand') ? 1 : 0;
    var sq = mode === 1 && squeezeOn() ? sim('squeezeInfo') : null, sqz = sq && !sq.judged ? 1 : 0;     // the first tap of a batch is judged on the meter
    if (dv.fm !== mode || dv.out !== out || dv.sqz !== sqz) setFloat(mode, out, sqz);
    if (!pm && dv.pm) setParade(0);
  }
  /** the Golden Bell Parade pill above the day bar, from SS.Sim.paradeInfo() every frame. -> 1 the bell glows, 2 the band is on, 0 neither */
  function refreshParade(td) {
    var pi = sim('paradeInfo'), mode = pi && pi.state === 'ready' ? 1 : pi && pi.state === 'on' ? 2 : 0, n, len;
    if (dv.pm !== mode) setParade(mode);
    if (mode === 1) {
      n = Math.max(0, Math.ceil((Number(pi.until) || 0) - (td.clock || 0) - 1e-6));
      if (dv.pn !== n) { dv.pn = n; bar.parN.textContent = n; bar.par.classList.toggle('is-last', n <= 3); if (n <= 3 && n > 0) { anim(bar.parN, BUMP, 260); SS.sfx('tick'); } }
    } else if (mode === 2) {
      len = (D.parade && D.parade.len) || 1;
      n = (Math.floor(Number(pi.served) || 0)) + '/' + (Math.floor(Number(pi.groups) || 0));
      if (dv.pn !== n) { if (dv.pn !== -1) anim(bar.parN, BUMP, 260); dv.pn = n; bar.parN.textContent = n; put(bar.parSr, 'Golden Bell Parade. ' + n.replace('/', ' of ') + ' groups served.'); }
      n = Math.round(clamp(Number(pi.left) / Math.max(len, Number(pi.left) || 0), 0, 1) * 200) / 200;
      if (dv.pf !== n) { dv.pf = n; bar.parFill.style.setProperty('--v', n); }
    }
    return mode;
  }
  /** what the pill says is set here; whether it shows is calm()'s call */
  function setParade(mode) {
    dv.pm = mode; dv.pn = -1;
    if (mode) {                                              // on its way out it keeps its last words
      bar.par.classList.toggle('is-ready', mode === 1);
      bar.par.classList.toggle('is-on', mode === 2);
      bar.par.classList.remove('is-last');
      put(bar.parL, mode === 1 ? 'Ring the golden bell!' : 'Golden Bell Parade');
    }
    bar.bell.classList.toggle('is-golden', mode === 1);
    bar.bell.setAttribute('aria-label', mode === 1 ? 'Ring the golden bell to start the parade' : 'Ring the bell');
    R.game.classList.toggle('is-parade', mode === 2);
    put(bar.parSr, mode === 1 ? 'The bell is golden. Ring it to start a parade!' : mode === 2 ? 'The parade is here! Serve the groups for a bonus.' : '');
    if (mode !== 1 && tutIs('parade')) tutNext();            // the gold is gone, and so is the tip that pointed at it
  }

  /* ------------------------------------------------------------------ *
   * Pause card
   * ------------------------------------------------------------------ */
  function key(k) { return h('kbd', { class: 'pause-key' }, k); }
  function buildPause() {
    pause.card = h('div', { class: 'pause-card panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pause-title', tabindex: '-1' },
      h('div', { class: 'pause-sq' }, squeezy('sleep'), pause.sqLine = h('p', { class: 'pause-sq-line' })),
      h('h2', { class: 'pause-title display', id: 'pause-title' }, 'Paused'),
      h('p', { class: 'pause-text' }, 'The whole street is holding still. Nothing moves until you are back.'),
      btn('btn btn--go btn--lg btn--block', [ico('play'), 'Resume'], function () { SS.setPaused(false); }),
      btn('btn btn--block', [ico('gear'), 'Settings'], openSettings),
      btn('btn btn--block', [ico('home'), 'Quit to Title'], onQuit),
      h('p', { class: 'pause-keys' },
        h('span', null, key('Space'), ' pause'), h('span', null, key('1'), key('2'), key('3'), ' speed'),
        h('span', null, key('B'), ' bell'), h('span', null, key('M'), ' mute')));
    pause.el = h('div', { class: 'pause-layer', id: 'pause-root', hidden: true }, pause.card);
    pause.on = false;
    R.ui.insertBefore(pause.el, R.modal);
  }
  function onPause(p) {
    if (!pause.el) return;
    if (hud.menuHeld && !(p && p.paused)) { hud.menuHeld = false; toggleMenu(false); }     // Space or P let the day go on: the menu goes with it
    var on = !!(p && p.paused) && phase === 'day' && !layers.length && !hud.menuHeld;      // (the menu's own pause shows no card)
    if (on === pause.on) return;
    pause.on = on;
    show(pause.el, on);
    if (on) put(pause.sqLine, oneOf(PAUSE_LINES));
    toggleMenu(false);
    // focus the card itself, not a button, so main.js still hears Space and P
    if (on) { try { pause.card.focus({ preventScroll: true }); } catch (e) { /* focus is a nicety */ } }
    else if (pause.el.contains(document.activeElement)) document.activeElement.blur();
  }
  function onQuit() {
    var inDay = phase === 'day';
    confirmBox({
      title: 'Quit to the title screen?', icon: 'home', danger: inDay,
      text: inDay ? 'Today is not over yet, so everything you sold today will be lost. Next time you start again from this morning.'
        : 'Your game is saved. Pick it up again from the title screen whenever you like.',
      yes: 'Quit', no: 'Keep Playing'
    }).then(function (ok) { if (ok) toTitle(false); });
  }
  /** Back to the title screen. The sim has no call for this, so the UI resets it and announces the phase. */
  function toTitle(wipe) {
    var s = SS.state, from = s ? s.phase : 'title', keep = s && s.settings ? Object.assign({}, s.settings) : null, k;
    closeAll();
    if (wipe) sim('wipeSave');
    if (SS.Sim && SS.Sim.init) sim('init');
    else if (s) { s.phase = 'title'; s.today = null; }
    if (wipe && keep) for (k in keep) sim('setSetting', k, keep[k]);     // wiping the save should not forget the volume
    SS.emit('phase', { from: from, to: 'title' });
  }

  /* ------------------------------------------------------------------ *
   * Modals (one at a time; a confirm may sit on top of one)
   * ------------------------------------------------------------------ */
  var layers = [], pausedByModal = false, prevPaused = false, uid = 0;
  var ceremonyOn = false;                                       // the franchise ceremony (screens.js) is on screen

  function focusables(box) {
    var list = box.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'), out = [];
    for (var i = 0; i < list.length; i++) if (!list[i].disabled && list[i].getClientRects().length) out.push(list[i]);
    return out;
  }
  /** While any modal is open during the day the game is paused; closing puts the pause back how it was. */
  function syncModals() {
    var open = layers.length > 0, inDay = !!SS.state && SS.state.phase === 'day';
    if (open && !pausedByModal && inDay) { pausedByModal = true; prevPaused = SS.paused; SS.setPaused(true); }
    else if (!open && pausedByModal) { pausedByModal = false; if (inDay) SS.setPaused(prevPaused); }
    toastHome();
    calm();                                                  // news waits until the modal (or the franchise ceremony) is gone
  }
  function openLayer(o) {
    if (!inited) init();
    if (!R.modal) return function () {};
    var opener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    if (!o.confirm) {
      layers.slice().reverse().forEach(function (old) {
        if (opener && old.el.contains(opener)) opener = old.opener;
        old.close(true);
      });
    }
    toggleMenu(false);
    var L = { id: o.id || 'modal', opener: opener, closed: false, t0: Date.now() }, tid = 'modal-title-' + (++uid);
    L.close = function (quiet) {
      if (L.closed) return;
      L.closed = true;
      var i = layers.indexOf(L);
      if (i >= 0) layers.splice(i, 1);
      if (SS.reduced()) L.el.remove();
      else { L.el.classList.add('is-closing'); setTimeout(function () { L.el.remove(); }, 170); }
      if (o.onClose) { try { o.onClose(quiet === true); } catch (e) { warn('modal onClose', e); } }   // quiet: swept away, not closed by the player
      SS.emit('ui:close', { name: L.id });
      if (quiet === true) return;                             // being replaced or swept away: no sound, no focus move
      SS.sfx('close');
      syncModals();
      var back = L.opener;
      if (back && back.isConnected && back.focus) { try { back.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
    };
    L.card = h('div', {
      class: 'modal-card' + (o.wide ? ' modal-card--wide' : '') + (o.confirm ? ' modal-card--confirm' : ''),
      role: o.confirm ? 'alertdialog' : 'dialog', 'aria-modal': 'true', 'aria-labelledby': tid, tabindex: '-1'
    },
      h('header', { class: 'modal-head' }, o.icon ? ico(o.icon, 'ico--lg') : null,
        h('h2', { class: 'modal-title display', id: tid }, o.title || ''),
        o.confirm ? null : btn('btn btn--icon modal-x', ico('close'), function () { L.close(); }, { 'aria-label': 'Close' })),
      h('div', { class: 'modal-body' }, o.body || null));
    L.el = h('div', { class: 'modal-layer', 'data-modal': L.id }, h('div', { class: 'modal-backdrop', onclick: function () { L.close(); } }), L.card);
    // the tap that opened it can never land on a button inside it (a touch's late click, a double tap)
    L.el.addEventListener('click', function (e) { if (Date.now() - L.t0 < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
    layers.push(L);
    R.modal.append(L.el);
    syncModals();
    SS.sfx('open');
    var first = L.card.querySelector('[data-autofocus]') || L.card;
    try { first.focus({ preventScroll: true }); } catch (e) { /* focus is a nicety */ }
    SS.emit('ui:open', { name: L.id });
    return function () { L.close(); };
  }
  function closeAll() {
    if (!layers.length) return;
    layers.slice().reverse().forEach(function (L) { L.close(true); });
    syncModals();
  }
  function closeModal() {
    while (layers.length > 1) layers[layers.length - 1].close(true);
    if (layers.length) layers[0].close();
  }
  function confirmBox(o) {
    o = o || {};
    return new Promise(function (resolve) {
      var result = false, close = null;
      var yes = btn('btn ' + (o.danger ? 'btn--danger' : o.gold ? 'btn--gold' : 'btn--primary'), o.yes || 'OK', function () { result = true; if (close) close(); });
      var no = btn('btn', o.no || 'Cancel', function () { if (close) close(); });
      (o.danger ? no : yes).setAttribute('data-autofocus', '');
      var body = h('div', { class: 'modal-confirm' }, h('p', { class: 'modal-text' }, o.text || ''), h('div', { class: 'modal-actions' }, no, yes));
      close = openLayer({ id: 'confirm', title: o.title || 'Are you sure?', icon: o.icon, body: body, confirm: true, onClose: function () { resolve(result); } });
    });
  }

  /** Escape and Tab only: every game shortcut belongs to main.js. */
  function onKey(e) {
    var top = layers[layers.length - 1];
    if (e.key === 'Escape') {
      if (hud.menuOn) { e.preventDefault(); toggleMenu(false); hud.menuBtn.focus(); }
      else if (top) { e.preventDefault(); top.close(); }
      else if (pause.on) { e.preventDefault(); SS.setPaused(false); }
      return;
    }
    if (e.key !== 'Tab') return;
    var box = top ? top.card : pause.on ? pause.card : null;
    if (!box) return;
    var f = focusables(box), a = document.activeElement;
    if (!f.length) { e.preventDefault(); box.focus(); return; }
    if (!box.contains(a) || a === box) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    else if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }

  /* ------------------------------------------------------------------ *
   * Settings, how to play, win
   * ------------------------------------------------------------------ */
  function openSettings() {
    var s = (SS.state && SS.state.settings) || {};
    function row(k, icon, name, desc) {
      return btn('set-row', [ico(icon, 'ico--lg'), h('span', { class: 'set-text' }, h('b', null, name), h('span', { class: 'set-desc' }, desc)), h('i', { class: 'set-knob' })],
        function (e, b) { if (sim('setSetting', k, b.getAttribute('aria-checked') !== 'true') !== true) refuse(b); },
        { role: 'switch', 'aria-checked': String(!!s[k]), 'data-set': k });
    }
    var body = h('div', { class: 'set-body' },
      row('sfx', 'sound', 'Sound effects', 'Pours, coins, bells and clicks.'),
      row('music', 'music', 'Music', 'A breezy tune while you work.'),
      row('reducedMotion', 'sparkle', 'Reduced motion', 'No shaking or flashing, and far fewer particles.'),
      h('div', { class: 'set-actions' },
        btn('btn', [ico('info'), 'How to play'], openHowTo),
        phase !== 'title' ? btn('btn', [ico('home'), 'Quit to title'], onQuit) : null,
        btn('btn set-reset', [ico('trash'), 'Reset game'], onReset)),
      h('p', { class: 'set-note' }, 'Your game saves by itself every morning and every evening. Version ' + SS.VERSION + '.'));
    return openLayer({ id: 'settings', title: 'Settings', icon: 'gear', body: body });
  }
  function onReset() {
    confirmBox({
      title: 'Reset the whole game?', icon: 'warning', danger: true,
      text: 'This erases your stand, your cash, every upgrade and every goal. It cannot be undone.',
      yes: 'Erase everything', no: 'Keep my game'
    }).then(function (ok) { if (ok) { toTitle(true); toast('All clear. A fresh stand is waiting.', 'info', 'restart'); } });
  }
  function onSettings() {
    var s = SS.state && SS.state.settings;
    refreshSound();
    // Squeezy's art moves by itself (a blink, a wave): stickers on screen stop or start with the Reduced motion switch
    [].forEach.call(document.querySelectorAll('.sq[data-sq] > img'), function (im) { var u = sqSrc(im.parentNode.getAttribute('data-sq')); if (u && im.src !== u) im.src = u; });
    if (!s || !R.modal) return;
    var rows = R.modal.querySelectorAll('[data-set]');
    for (var i = 0; i < rows.length; i++) rows[i].setAttribute('aria-checked', String(!!s[rows[i].getAttribute('data-set')]));
  }

  var HOW = [
    ['shop', 'Stock up', 'Every morning, buy lemons, sugar, ice and cups. Buy what you expect to sell: some lemons spoil overnight and the ice melts.'],
    ['recipe', 'Mix your recipe', 'Lemons and sugar set the taste, ice keeps it cold. A richer mix costs more per cup but earns better reviews.'],
    ['tag', 'Name your price', 'Charge too much and people walk on by. Charge too little and you work for nothing. You can change it while the stand is open.'],
    ['sun', 'Watch the weather', 'Hot days bring thirsty crowds who want extra ice. Rain keeps people home, so buy less. The forecast is usually right, not always.'],
    ['bell', 'Work the stand', 'Ring the bell to call people over, tap the stand to mix a batch faster, and tap coins on the ground to pick up tips.'],
    ['newspaper', 'Read the reviews', 'Customers say what bothered them: too sour, too sweet, too warm, too pricey or too slow. Fix that one thing tomorrow.'],
    ['regular', 'Regulars and Dex', 'Make someone really happy and they may come back as a regular. Every happy visit in a row, they pay a little more. Dex the Dealer rolls into town some mornings with boosts that last one day, and now and then a flavor you can\'t get anywhere else.'],
    ['juicer', 'Upgrade', 'Spend your profit on a bigger pitcher, a faster juicer, shade, signs and new flavors.'],
    ['map', 'Move up', 'More stars unlock busier spots, from the park to the carnival. The rent is higher and so are the takings.']
  ];
  function openHowTo() {
    var close = null;
    var body = h('div', { class: 'modal-how' },
      h('p', { class: 'modal-how-hi' }, squeezy('wave'), h('span', null, 'Hi, I\'m Squeezy! Here is how to run the best stand in town.')),
      h('ol', { class: 'modal-how-list' }, HOW.map(function (r) {
        return h('li', { class: 'modal-how-item' }, ico(r[0], 'ico--lg'), h('div', null, h('b', null, r[1]), h('p', null, r[2])));
      })),
      h('p', { class: 'modal-how-goal well' }, ico('trophy'), ' Earn $10,000 in total sales and the whole town will call you the lemonade mogul.',
        h('span', { class: 'modal-how-fr' }, ico('franchise'), ' Then franchise: hand the stand over, start fresh in a new town, and spend Golden Zest on perks that last forever.')),
      btn('btn btn--primary btn--block', 'Got it', function () { if (close) close(); }));
    close = openLayer({ id: 'howto', title: 'How to play', icon: 'info', body: body });
    return close;
  }

  /* ------------------------------------------------------------------ *
   * Celebrations: the win (Lemonade mogul, every run), Chapter 2 opening and the legend. They queue, one card at a
   * time, never over another modal or the franchise ceremony; a win that opens Chapter 2 tells both on one card.
   * ------------------------------------------------------------------ */
  var celeQ = [], celeP = {}, celeT = 0;
  function cele(kind, p) {
    if (celeQ.indexOf(kind) < 0) celeQ.push(kind);
    celeP[kind] = p || {};
    clearTimeout(celeT); celeT = setTimeout(nextCele, 1100);
  }
  function nextCele() {
    clearTimeout(celeT); celeT = 0;
    if (!celeQ.length || phase === 'title') return;
    if (layers.length || ceremonyOn) { celeT = setTimeout(nextCele, 700); return; }      // after the open card
    var k = celeQ.indexOf('win') >= 0 ? 'win' : celeQ[0], chap = k === 'win' && celeQ.indexOf('chapter') >= 0;
    celeQ = celeQ.filter(function (x) { return x !== k && !(chap && x === 'chapter'); });
    if (k === 'win') openWin(celeP.win, chap); else if (k === 'chapter') openChapter(); else if (k === 'legend') openLegend();
  }
  function celeClosed(quiet) {
    if (quiet) return;
    if (celeQ.length) { clearTimeout(celeT); celeT = setTimeout(nextCele, 450); }
    else if (readyP) setTimeout(showReady, 350);
  }
  function celeDrop() { celeQ = []; clearTimeout(celeT); celeT = 0; readyP = null; }
  function canFranchise() { return !!(SS.Screens && SS.Screens.franchise && SS.Sim && typeof SS.Sim.franchise === 'function' && frInfo()); }
  function burst(count) {
    var FX = SS.FX;
    if (FX && FX.confetti && !SS.reduced()) { try { FX.confetti({ y: (SS.view && SS.view.h || 600) * 0.16, count: count || 90 }); } catch (e) { warn('FX.confetti', e); } }
  }
  function statTile(label, value, fmt) {
    var v = h('b', { class: 'win-val display num' }, fmt(0));
    setTimeout(function () { SS.countTo(v, Number(value) || 0, { from: 0, fmt: fmt, ms: 1500 }); }, 400);
    return h('div', { class: 'win-stat well' }, h('span', { class: 'label' }, label), v);
  }
  function chapterCount() { return D.milestones.filter(function (m) { return m.chapter === 2; }).length; }

  /** Lemonade mogul. The first time: the full card (and Chapter 2 opening, when it came with it); later runs: a short one. */
  function openWin(p, chap) {
    var s = SS.state;
    if (!s || phase === 'title') return;
    var st = s.stats || {}, close = null, f = frInfo(), can = canFranchise();
    var lvl = Math.max(0, Math.floor(Number(p && p.franchise != null ? p.franchise : f ? f.level : 0) || 0)), n = lvl + 1;
    var z = Math.max(0, Math.floor(Number(f && f.zestNow) || 0)), again = lvl > 0;
    // the buttons stay pinned to the bottom of the card while the stats scroll (on short screens the card is taller than the view)
    var acts = h('div', { class: 'win-acts' }, can ? [
      btn('btn btn--gold btn--lg btn--block win-go', [ico('franchise'), 'Franchise now (+' + z + '\u00a0Zest)'], function () { celeDrop(); if (close) close(); SS.Screens.franchise(); }, { 'data-autofocus': '' }),
      btn('btn btn--block win-keep', 'Keep playing', function () { if (close) close(); })
    ] : [btn('btn btn--go btn--lg btn--block', 'Keep playing', function () { if (close) close(); }, { 'data-autofocus': '' })]);
    var hero = again
      ? h('div', { class: 'win-hero win-hero--gold', 'aria-hidden': 'true' }, h('i', { class: 'win-rays' }), h('span', { class: 'win-seal', html: SS.Screens && SS.Screens.seal ? SS.Screens.seal(n) : '' }), squeezy('proud'))
      : h('div', { class: 'win-hero', 'aria-hidden': 'true' }, h('i', { class: 'win-rays' }), ico('trophy', 'win-trophy'), squeezy('cheer'));
    var ch2 = chap ? h('div', { class: 'win-ch2' }, ico('chapter2', 'win-ch2-ico'),
      h('div', { class: 'win-ch2-text' }, h('span', { class: 'label' }, 'Chapter 2 unlocked'), h('b', { class: 'display' }, 'Empire'),
        h('span', null, chapterCount() + ' golden goals for your whole career.')),
      btn('btn btn--sm win-ch2-go', 'See goals', function () { celeDrop(); if (close) close(); openGoals(2); })) : null;
    var body = again
      ? h('div', { class: 'win-body win-body--again' }, hero,
        h('h3', { class: 'win-title display' }, 'Franchise #' + n + ' made it'),
        h('p', { class: 'win-text' }, can ? 'Another $10,000 stand. Hand it over now for +' + z + ' Golden Zest, or keep selling: every sale past $10,000 makes the hand-over worth more.'
          : 'Another $10,000 stand. The whole town is in your line again.'),
        h('div', { class: 'win-grid win-grid--3' }, statTile('Sales', s.lifetimeEarnings, function (v) { return SS.fmtMoney(v).replace(/\.\d\d$/, ''); }),
          statTile('Days open', st.days, SS.fmtInt), statTile('Stars', s.reputation, stars1)),
        acts)
      : h('div', { class: 'win-body' }, hero,
        h('h3', { class: 'win-title display' }, 'Lemonade mogul'),
        h('p', { class: 'win-text' }, can ? 'From one pitcher on Maple Street to $10,000 in sales. Now franchise it: open Franchise #2 in a fresh town and earn Golden Zest for perks that last forever.'
          : 'From one pitcher on Maple Street to $10,000 in sales. The whole town knows your stand, and most of it is standing in your line.'),
        ch2,                                                    // the news before the numbers: on a short screen the tiles scroll under the buttons
        h('div', { class: 'win-grid' + (can ? ' win-grid--fr' : '') },
          statTile('Total sales', s.lifetimeEarnings, SS.fmtMoney), statTile('Cups poured', s.lifetimeCups, SS.fmtInt), statTile('Days open', st.days, SS.fmtInt),
          statTile('Best day', st.bestProfit, SS.fmtMoney), statTile('Tips', st.tips, SS.fmtMoney), statTile('Stars', s.reputation, stars1)),
        acts);
    close = openLayer({ id: 'win', title: again ? 'Mogul again!' : 'You did it!', icon: 'trophy', body: body, onClose: celeClosed });
  }

  /** Chapter 2 opens on its own (when it did not come with a win card) */
  function openChapter() {
    if (!SS.state || phase === 'title') return;
    var close = null;
    var body = h('div', { class: 'win-body ch2-body' },
      h('div', { class: 'win-hero win-hero--gold', 'aria-hidden': 'true' }, h('i', { class: 'win-rays' }), ico('chapter2', 'win-trophy'), squeezy('wow')),
      h('span', { class: 'label ch2-k' }, 'Chapter 2 unlocked'),
      h('h3', { class: 'win-title display ch2-title' }, 'Empire'),
      h('p', { class: 'win-text' }, chapterCount() + ' golden goals that count your whole career and stay done through every franchise. They pay Golden Zest and unlock solid gold looks.'),
      h('div', { class: 'win-acts' }, btn('btn btn--gold btn--lg btn--block', [ico('crown'), 'See Chapter 2'], function () { if (close) close(); openGoals(2); }, { 'data-autofocus': '' }),
        btn('btn btn--block', 'Later', function () { if (close) close(); })));
    close = openLayer({ id: 'chapter', title: 'New chapter!', icon: 'chapter2', body: body, onClose: celeClosed });
    burst(90);                                              // audio.js already rang the 'chapter' harp on the event
  }

  /** Lemonade legend: the crowning goal. Squeezy is cast in gold. */
  function openLegend() {
    if (!SS.state || phase === 'title') return;
    var m = D.byId(D.milestones, 'legend') || { reward: 0, zest: 0 }, close = null;
    var look = null;
    ['stand', 'truck'].forEach(function (t) { (D.customSlots[t] || []).forEach(function (slot) { var l = D.custom[t][slot]; if (Array.isArray(l)) l.forEach(function (o) { if (o.req === 'legend') look = o; }); }); });
    var cv = h('canvas', { class: 'legend-cv', width: 260, height: 260, 'aria-hidden': 'true' });
    function paint() {
      var M = SS.Mascot, g = cv.getContext('2d');
      if (!M || !M.draw) return;
      g.clearRect(0, 0, 260, 260);
      M.draw(g, 130, 150, 236, { gold: true });             // his base on the canvas floor, so he stands on the plinth
    }
    var chips = h('div', { class: 'legend-chips' },
      m.reward > 0 ? h('span', { class: 'chip chip--lemon num' }, ico('coin'), '+' + SS.fmtMoney(m.reward).replace(/\.00$/, '')) : null,
      m.zest > 0 ? h('span', { class: 'chip chip--gold num' }, ico('zest'), '+' + m.zest + ' Zest') : null,
      look ? h('span', { class: 'chip' }, ico('decor'), look.label) : null);
    var body = h('div', { class: 'win-body legend-body' },
      h('div', { class: 'win-hero win-hero--gold legend-hero', 'aria-hidden': 'true' }, h('i', { class: 'win-rays' }), cv, h('i', { class: 'legend-plinth' }),
        h('i', { class: 'legend-twinkle', style: '--x:18%;--y:22%;--d:0s' }), h('i', { class: 'legend-twinkle', style: '--x:80%;--y:30%;--d:.7s' }), h('i', { class: 'legend-twinkle', style: '--x:72%;--y:70%;--d:1.3s' })),
      h('span', { class: 'label ch2-k' }, 'Chapter 2 crowned'),
      h('h3', { class: 'win-title display ch2-title' }, 'Lemonade legend'),
      h('p', { class: 'win-text' }, '$250,000 in sales over your whole career. The town just unveiled a golden statue of Squeezy in your honour.'),
      chips,
      h('div', { class: 'win-acts' }, look ? btn('btn btn--gold btn--lg btn--block', [ico('brush'), 'Put up the statue'], function () { if (close) close(); openScreen('custom'); }, { 'data-autofocus': '' }) : null,
        btn('btn btn--block' + (look ? '' : ' btn--go btn--lg'), 'Take a bow', function () { if (close) close(); }, look ? null : { 'data-autofocus': '' })));
    close = openLayer({ id: 'legend', title: 'Legend!', icon: 'crown', body: body, onClose: celeClosed });
    paint();
    setTimeout(paint, 300);                                 // the mascot sprite can land a moment later
  }

  /* ------------------------------------------------------------------ *
   * The calm message system. Two places talk over the street: the sky under the HUD shows one banner, and the shelf
   * over the day bar one small hint (a toast, the parade or sold-out pill, the mixing hint; a coach tip counts as the
   * hint too). A phone shows only one of the two. The highest priority wins, the rest wait their turn, and whatever
   * has waited too long is dropped: old news is no news.
   * ------------------------------------------------------------------ */
  // a toast is brief, so it outranks the pills that stay up (sold out, the parade count): they come back when it has gone
  var PRI = { golden: 100, tap: 90, banner: 60, coach: 55, toast: 52, sold: 50, parade: 45, wet: 30, mix: 20 };
  var HINT_PRI = [0, PRI.mix, PRI.sold, PRI.wet];           // by setFloat's mode
  var PHONE = window.matchMedia ? window.matchMedia('(max-width: 520px), (max-height: 480px)') : { matches: false };
  var toasts = [], toastLive = null, bannerQ = [], bannerLive = null, bannerEl = null, bannerGen = 0, calmHeld = false;

  /** Who gets to talk. Runs every frame and whenever a message comes or goes; only touches the page when the answer changed. */
  function calm() {
    if (!R.banner || !bar.hint) return;
    var now = Date.now(), t, i, pri = 0, kind = '', top = layers[layers.length - 1], open = !!top, one = PHONE.matches && !open, day = phase === 'day' && !open;
    var held = open || ceremonyOn || !!pause.on || !!hud.menuOn;     // a card or the menu has the screen: the sky's news waits for it
    function want(k, p) { if (p > pri) { pri = p; kind = k; } }
    while ((t = toasts[0]) && t !== toastLive && now - t.born > t.keep) toasts.shift();
    // over an open card only what was said since it opened (the answer to a tap in it): older words wait for it to close
    for (i = 0, t = null; i < toasts.length && !t; i++) if (!top || toasts[i] === toastLive || toasts[i].born >= top.t0) t = toasts[i];
    if (calmHeld && !held) bannerQ.forEach(function (q) { q.born = now; });     // news is not stale for having waited behind a card
    calmHeld = held;
    while (!held && bannerQ.length && now - bannerQ[0].born > bannerQ[0].keep) bannerQ.shift();
    if (t) want('toast', t.pri);
    if (day && dv.pm) want('par', dv.pm === 1 ? PRI.golden : PRI.parade);
    if (day && dv.fm) want('hint', HINT_PRI[dv.fm]);
    var cs = coach.steps && coach.steps[coach.i];
    if (coach.el && !open && !R.coach.hidden) want('coach', cs && cs.once === 'parade' ? PRI.golden + 1 : PRI.coach);   // the first golden bell: its tip explains the gold pill, so it goes first
    // a phone shows one thing: a banner waits for the golden bell, for the answer to a tap and for a toast already up;
    // everything else waits for the banner, except the pills the player acts on (Close up early, the parade's count and clock)
    var urgent = one && pri > PRI.banner, news = !held && !urgent && (bannerLive || bannerQ.length > 0);
    if (one && news && toastLive && !bannerLive && toastLive === t) news = false;
    if (one && news && kind !== 'par' && !(kind === 'hint' && dv.fm >= 2)) kind = '';
    if (bannerLive && (held || urgent)) benchBanner();
    coach.out = !!coach.el && !held && kind !== 'coach';      // (behind a card or a pause it is simply waiting, not outranked: it is back the moment they close)
    show(bar.hint, kind === 'hint');
    show(bar.par, kind === 'par');
    if (toastLive && (kind !== 'toast' || toastLive !== t)) dropToast(toastLive, now - toastLive.t0 < 1200);     // cut short before it could be read: it gets another turn
    if (kind === 'toast' && !toastLive) {
      toastLive = t; t.t0 = now;
      toastHome();
      t.timer = setTimeout(function () { dropToast(t); }, toasts.length > 1 ? Math.max(1800, t.ms * 0.6) : t.ms);
    }
    if (news && !bannerLive && bannerQ.length) showBanner(bannerQ.shift());
  }

  /* Toasts: one on screen, the rest in line behind it */
  /** the toast on screen sits over an open modal (so it never hides what the player is tapping), on the day bar's shelf
   *  while the stand is open, else in its own corner (css/ui.css places that per phase) */
  function toastHome() {
    if (!R.toast) return;
    var over = layers.length > 0, home = !over && phase === 'day' && bar.float ? bar.float : R.toast;
    R.toast.classList.toggle('is-over-modal', over);
    if (toastLive && toastLive.el.parentNode !== home) home.append(toastLive.el);
  }
  /** keep: it was cut short, so it stays in line (and may show again while it is still news) */
  function dropToast(t, keep) {
    var i = toasts.indexOf(t), el = t.el;
    if (i >= 0 && !keep) toasts.splice(i, 1);
    clearTimeout(t.timer);
    if (toastLive === t) toastLive = null;
    if (keep) t.el = el.cloneNode(true);                     // the copy on screen plays its goodbye
    el.classList.add('is-out');
    setTimeout(function () { el.remove(); }, SS.reduced() ? 0 : 140);
  }
  function queueToast(t) {
    if (!inited) init();
    if (!R.toast) return;
    var i, old = null;
    for (i = 0; i < toasts.length; i++) if (toasts[i].text === t.text) old = toasts[i];
    if (old) {                                               // the same message again: it just stays a little longer
      old.born = Date.now();
      if (old === toastLive) { clearTimeout(old.timer); old.timer = setTimeout(function () { dropToast(old); }, old.ms); anim(old.el, BUMP, 260); }
      return;
    }
    t.born = Date.now();
    // the answer to a tap goes ahead of everything, other answers included; the rest keep their order
    for (i = 0; i < toasts.length && (toasts[i].pri > t.pri || (toasts[i].pri === t.pri && t.pri !== PRI.tap)); i++);
    toasts.splice(i, 0, t);
    if (toasts.length > 4) toasts.pop();
    calm();
  }
  /** tap: the answer to something the player just pressed, so it shows at once */
  function toast(text, kind, icon, tap) {
    if (!text) return;
    text = String(text);
    kind = kind === 'good' || kind === 'bad' ? kind : 'info';
    if (tap !== true) SS.sfx('blip', { kind: kind });        // (a refusal already made its own sound)
    queueToast({ text: text, pri: tap === true ? PRI.tap : PRI.toast, keep: tap === true ? 1500 : kind === 'info' ? 6000 : 15000, ms: clamp(2000 + text.length * 45, 2400, 6000),
      el: h('div', { class: 'toast toast--' + kind + (icon === 'squeezy' ? ' toast--sq' : '') }, icon === 'squeezy' ? squeezy('talk') : icon ? ico(icon) : null, h('span', null, text)) });
  }
  /** a collectible card: the icon on its rarity colour, a label, a title and a line under it */
  function cardToast(icon, color, label, title, sub) {
    queueToast({ text: label + title, pri: PRI.toast, keep: 15000, ms: 4200, el: h('div', { class: 'toast toast--card', style: '--rc:' + color },
      h('span', { class: 'toast-card-art' }, ico(icon)),
      h('span', { class: 'toast-card-text' }, label ? h('span', { class: 'label' }, label) : null, h('b', { class: 'toast-card-title' }, title), sub ? h('span', { class: 'toast-card-sub' }, sub) : null)) });
  }

  /* Banners: one in the sky at a time. Gifts go first, then rewards, then news (and all of them wait for open modals). */
  var BANNER_PRI = { goal: 2, gold: 2, parade: 2, groc: 2, 'groc-ping': 2 };
  /** first: jump the queue (Squeezy's gift explains the Shop tip, so it goes before the morning news).
   *  o.key: the latest word on one subject replaces an older one still waiting; o.keep: ms it may wait before it is old news */
  function banner(o, first) {
    if (!R.banner || phase === 'title' || !o || !o.title) return;
    var i = 0;
    o.pri = first ? 3 : BANNER_PRI[o.kind] || 1;
    o.born = Date.now();
    o.keep = o.keep || (o.pri > 1 ? 40000 : 12000);
    if (o.key) bannerQ = bannerQ.filter(function (q) { return q.key !== o.key; });
    while (i < bannerQ.length && (bannerQ[i].pri > o.pri || (bannerQ[i].pri === o.pri && !first))) i++;
    bannerQ.splice(i, 0, o);
    if (bannerQ.length > 6) bannerQ.pop();
    calm();
  }
  /** the centre of an element in #fx canvas pixels */
  function fxAt(el) {
    var cv = $('fx'), r = el && el.getBoundingClientRect(), c = cv && cv.getBoundingClientRect();
    return r && c && r.width > 0 ? { x: r.left + r.width / 2 - c.left, y: r.top + r.height / 2 - c.top } : null;
  }
  /** coins pop out of a banner and fly to the cash pill, once it has landed */
  function bannerCoins(el, n) {
    setTimeout(function () {
      var FX = SS.FX, p = el.isConnected && fxAt(el.querySelector('.banner-reward, .sq') || el);
      if (!FX || !FX.coinsTo || !p) return;
      try { FX.coinsTo(p.x, p.y, null, n); if (FX.burst) FX.burst('twinkle', p.x, p.y, { count: 6 }); } catch (e) { warn('FX.coinsTo', e); }
    }, SS.reduced() ? 0 : 380);
  }
  function showBanner(o) {
    var gen = ++bannerGen, ms = o.ms || (bannerQ.length > 1 ? 2200 : o.goal ? 4200 : 3400);
    var el = h('div', { class: 'banner banner--' + (o.kind || 'news') + (o.goal ? ' banner--goal' : '') },
      h('span', { class: 'banner-ico' }, ico(o.icon || 'star'), o.badge ? ico(o.badge, 'banner-badge') : null),
      h('span', { class: 'banner-text' },
        o.label ? h('span', { class: 'label' }, o.label) : null,
        h('b', { class: 'banner-title' + (o.goal ? ' display' : '') }, o.title),
        o.desc ? h('span', { class: 'banner-desc' }, o.desc) : null,
        o.chips && o.chips.length ? h('span', { class: 'banner-chips' }, o.chips.map(function (c, i) { return h('span', { class: 'chip num banner-chip', style: '--i:' + i }, ico(c.icon), c.text); })) : null),
      o.reward > 0 ? h('span', { class: 'banner-reward display num' }, '+' + SS.fmtMoney(o.reward)) : null,
      o.pill ? h('span', { class: 'banner-reward banner-pill display num' }, o.pill) : null,
      o.sq ? squeezy(o.sq) : null);
    if (o.sq) el.classList.add('has-sq');
    bannerLive = o; bannerEl = el; o.t0 = Date.now();
    R.banner.append(el);
    if (o.sfx) { SS.sfx(o.sfx); o.sfx = null; }             // news with no sound of its own lands with a soft pop (once, even if it had to step aside)
    if (o.coins) { bannerCoins(el, o.coins); o.coins = 0; }
    setTimeout(function () { if (gen === bannerGen) { hideBanner(); calm(); } }, ms);
  }
  function hideBanner() {
    var el = bannerEl;
    bannerGen++; bannerLive = bannerEl = null;
    if (!el) return;
    el.classList.add('is-out');
    setTimeout(function () { el.remove(); }, SS.reduced() ? 0 : 160);
  }
  /** a card took the screen, or a phone needs its one spot: the banner steps aside and comes back after, unless it had been read */
  function benchBanner() {
    var o = bannerLive;
    hideBanner();
    if (o && Date.now() - o.t0 < 1500) { o.born = Date.now(); bannerQ.unshift(o); }
  }
  function clearBanners() {
    bannerGen++; bannerQ.length = 0; bannerLive = bannerEl = null;
    if (R.banner) R.banner.replaceChildren();
  }

  function onEvent(p) {
    if (!p || !p.title) return;
    var o = { icon: p.icon || 'newspaper', label: phase === 'prep' ? 'Morning news' : 'News flash', title: p.title, desc: p.desc, kind: 'news', sfx: 'pop' };
    if (phase === 'prep') setTimeout(function () { if (phase === 'prep') banner(o); }, 0);    // a 'gift' in the same breath goes first
    else banner(o);
  }
  function onWeather(p) {
    refreshWeather();
    var def = p && D.weather[p.type];
    if (!def) return;
    banner({ icon: def.icon, title: def.name + ', ' + SS.fmtTemp(p.temp), desc: WX_NOTE[p.type], kind: 'sky', key: 'wx', sfx: 'pop' });
  }
  function onSoldOut(p) {
    banner({ icon: 'warning', title: 'Out of ' + itemName(p && p.missing), desc: 'Nobody can buy until you restock tomorrow.', kind: 'bad', key: 'out', sq: 'worried' });
  }
  function onUnlock(p) {
    var loc = p && D.byId(D.locations, p.id);
    if (loc) banner({ icon: LOC_ICON[loc.id] || 'map', label: 'New spot', title: loc.name + ' is yours', desc: 'Pick it on the map to set up there.', kind: 'good', sq: 'proud' });
  }
  function onUpgrade(p) {
    var def = p && D.byId(D.upgrades, p.id), lv = def && def.levels[(p.level || 1) - 1];
    if (!lv) return;
    var parts = String(lv.label).split(' · ');
    banner({ icon: def.icon, label: 'Upgrade', title: parts[0], desc: parts[1] || def.desc, kind: 'good' });
  }
  function onMilestone(p) {
    p = p || {};
    refreshGoal();
    var lr = SS.state && SS.state.lastResult;
    if (phase === 'results' && lr && Array.isArray(lr.milestones) && lr.milestones.indexOf(p.id) >= 0) return;   // the results card lists the day's goals
    var m = D.byId(D.milestones, p.id), cash = Number(p.reward) || 0;
    if (m && m.chapter === 2) {                                 // an Empire goal: gold, with its cash and Zest on one pill
      var pill = [cash > 0 ? '+' + SS.fmtMoney(cash).replace(/\.00$/, '') : '', m.zest > 0 ? '+' + m.zest + ' Zest' : ''].filter(Boolean).join(' · ');
      banner({ icon: 'crown', label: 'Empire goal', title: p.title || m.title, pill: pill || null, kind: 'gold', goal: true });
      return;
    }
    // two goals at once (a starter goal often lands with First sale): one banner for both, not a queue
    for (var i = 0; i < bannerQ.length; i++) {
      var q = bannerQ[i];
      if (!q.ch1) continue;
      q.n++; q.reward += cash; q.label = q.n + ' goals complete'; q.desc = (q.desc ? q.desc + ', ' : 'Also: ') + (p.title || m && m.title || 'one more');
      q.coins = Math.min(12, q.coins + 3); if (q.ms) q.ms = Math.max(q.ms, 3200);
      return;
    }
    // a starter goal is a quick reward: a short banner, coins flying to the cash pill
    banner({ icon: goalIcon(m) || 'trophy', label: 'Goal complete', title: p.title || 'Nicely done', reward: cash, kind: 'goal', goal: true, sq: 'cheer',
      ch1: true, n: 1, coins: cash > 0 ? Math.min(10, 4 + Math.round(cash)) : 0, ms: m && m.starter ? 2600 : 0 });
  }
  /* Squeezy tops the cash up so the first upgrade is a sure thing (DATA.starter) */
  /** broke in the morning: whoever helped out says so (screens.js runs Mr. Patel's car wash as a little tap game) */
  function onRescue(p) {
    var amt = Number(p && p.amount) || 0, m = SS.fmtMoney(amt), got = [];
    if (p && p.kind === 'carwash' && SS.Screens && SS.Screens.carWash) { SS.Screens.carWash(p); return; }
    if (p && p.kind === 'cushions') { banner({ icon: 'coin', label: 'Lucky find', title: 'You found ' + m + ' in the couch cushions!', kind: 'gift', sq: 'wow', coins: 5, ms: 4200 }, true); return; }
    if (p && p.kind === 'tree') {
      D.itemOrder.forEach(function (it) { var n = Math.floor(Number(p.items && p.items[it]) || 0); if (n > 0) got.push(n + ' ' + D.items[it].unit + (n === 1 ? '' : 's')); });
      banner({ icon: 'bag', label: 'A neighbor helps out', title: 'Mrs. Lee next door shared her spare supplies: ' + got.join(', ') + '.', kind: 'gift', sq: 'cheer', ms: 5200 }, true);
      return;
    }
    toast('Grandma slipped you ' + m + ' to keep the stand going.', 'good', 'heart');
  }
  function onGift(p) {
    var amt = Number(p && p.amount) || 0;
    if (!(amt > 0)) return;
    banner({ icon: 'gift', label: 'A gift from Squeezy', title: 'Squeezy chipped in ' + SS.fmtMoney(amt).replace(/\.00$/, '') + ' for your first upgrade!', kind: 'gift', sq: 'cheer', coins: 6, ms: 4200 }, true);
  }
  /* The Golden Bell Parade, limited items and special rings (core.js ITEMS AND BELL contract) */
  function onParadeReady() {
    var t = SS.state && SS.state.tutorial;
    refreshGoal();
    if (phase === 'day' && t && !t.parade) tutBegin('day', PARADE_TIP, 300);       // the first golden bell: point at it
  }
  function onParadeEnd(p) {
    var b = Math.max(0, Number(p && p.bonus) || 0), served = Math.floor(Number(p && p.served) || 0), groups = Math.floor(Number(p && p.groups) || 0);
    refreshGoal();
    if (phase !== 'day') return;                               // ended by closing: the results card has the line
    banner({ icon: 'goldBell', label: b > 0.004 ? 'Parade bonus' : 'Golden Bell Parade', title: served && served >= groups ? 'What a parade!' : 'The band marched on', kind: 'parade', ms: 4600,
      desc: 'You served ' + served + ' of ' + groups + ' ' + (groups === 1 ? 'group' : 'groups') + '.' + (p && p.item && ITEMS5[p.item] ? ' The band leader left you a thank-you gift!' : ''),
      pill: b > 0.004 ? '+' + SS.fmtMoney(b) : null, sq: served ? 'cheer' : 'worried', coins: b > 0.004 ? 6 : 0 });
  }
  /** a limited item arrives: a card-style toast with its icon on its rarity's colour */
  var FROM = { dex: 'From Dex\'s Deals', shop: 'Bought in the Shop', parade: 'A thank-you gift from the band leader', swap: 'Swapped in' };
  function onItemGet(p) {
    var it = p && ITEMS5[p.id], ra = rarityOf(p && p.id), n = Math.max(1, Math.floor(Number(p && p.n) || 1));
    if (!it) return;
    cardToast(it.icon, ra.color, ra.name, (n > 1 ? n + ' x ' : '') + it.name, FROM[p.from] || 'Yours to keep');
  }
  function onRingSpecial(p) {
    var it = p && ITEMS5[p.id];
    if (it) cardToast(it.icon, rarityOf(p.id).color, 'Special ring', it.ring.name, it.ring.desc);
  }
  function onRingEnd(p) {
    var it = p && ITEMS5[p.id];
    if (it && phase === 'day') toast('The ' + it.ring.name + ' wore off.', 'info', it.icon);
  }
  /* 'franchise:ready' comes right after the win: its banner waits until the win card is closed with Keep playing */
  var readyP = null;
  function onFranchiseReady(p) { readyP = p || {}; if (!celeQ.length && !layers.length) showReady(); }
  function showReady() {
    var p = readyP, z = p ? Math.max(0, Math.floor(Number(p.zest) || 0)) : 0;
    readyP = null;
    var f = frInfo();
    if (!p || phase === 'title' || (f && !f.ready)) return;        // "tap Franchise" only while it can be done (not once the day has started)
    banner({ icon: 'franchise', label: 'Franchise HQ is open', title: 'Ready to franchise', desc: 'Tap Franchise to hand this stand over' + (z ? ' for +' + z + ' Golden Zest.' : '.'), kind: 'gold', goal: true, sq: 'wow', ms: 5200 });
  }
  function onPerk(p) {
    var def = p && D.perks && D.byId(D.perks, p.id);
    var info = (sim('perkInfo') || []).filter(function (x) { return x && x.id === p.id; })[0];
    // in Franchise HQ the card stamps "Level N!" and shows the new effect; toasts would stack over its header
    if (def && !layers.some(function (L) { return L.id === 'franchise'; })) toast(def.name + ' level ' + (Math.floor(Number(p.level)) || 1) + (info && info.now ? ': ' + info.now : '') + ', in every franchise.', 'good', def.icon);
  }

  /* "Mom Got Groceries!": a beep-beep heads-up, then the big banner listing what she brought (fx.js flies it to the stock) */
  function onGroceriesIncoming(p) {
    var st = SS.state, sp = (st && st.settings && st.settings.speed) || 1, eta = Number(p && p.eta) || 0;
    // gone before the bags land, so the big banner can follow at once
    banner({ kind: 'groc-ping', icon: 'bag', title: 'Beep beep! Mom is on her way with groceries!', ms: SS.clamp(eta * 1000 / sp - 450, 1000, 2600), keep: 1500 });
  }
  function onGroceries(p) {
    var items = (p && p.items) || {}, chips = [];
    ITEMS.forEach(function (it) { var n = Math.floor(Number(items[it]) || 0); if (n > 0) chips.push({ icon: D.items[it].icon, text: '+' + n + ' ' + itemName(it) }); });
    if (!chips.length) return;
    banner({ kind: 'groc', icon: 'bag', badge: 'heart', label: 'Special delivery', title: 'Mom Got Groceries!', desc: oneOf(GROC_LINES), chips: chips, sq: 'cheer', ms: 5200 });
  }

  /* Regulars and Dex the Dealer */
  function regName(r) { return (r && r.name) || 'A regular'; }
  function onRegNew(p) {
    var r = p && p.regular, k = r && D.kinds[r.kind];
    banner({ icon: 'regular', label: 'New regular', title: regName(r) + (k ? ' the ' + k.name : ''), desc: 'Keep them happy and they pay a little extra every visit.', kind: 'regular' });
  }
  function onRegLost(p) {
    banner({ icon: 'faceSad', label: 'Regular lost', title: regName(p && p.regular) + ' stopped coming', desc: 'Two bad visits in a row.', kind: 'bad', sq: 'worried' });
  }
  function onRegStreak(p) {
    var n = p && Math.floor(Number(p.streak) || 0);
    if (!n || n % 5 || n > 20) return;                         // 5, 10, 15 and 20 only
    banner({ icon: 'flame', label: 'Streak', title: regName(p.regular) + ': ' + n + ' visits in a row!', pill: SS.fmtMult(p.mult || SS.loyaltyMult(n)), kind: 'streak' });
  }
  function onDeal(p) {
    if (!p || layers.length) return;                         // bought in Dex's screen: the card itself says so
    var b = D.boosts && D.byId(D.boosts, p.id), f = D.byId(D.flavors, p.id);
    if (p.kind === 'limited' && f) toast(f.name + ' is yours to keep', 'good', 'drink');
    else if (b) toast(b.name + ' is on for today', 'good', b.icon);
  }
  /* Dex visits some mornings and sets up in the scene first ('dealer:setup' steps). His tip, banner and hello
   * wait for 'ready' so they never cover the show, and never longer than DEX_WAIT after the morning began, counted on
   * the scene's clock: it stops with the frames (hidden tab, slow phone) just as his show does. */
  var DEX_WAIT = 6000, dexDay = 0, dexTimer = 0, dexHeld = false;
  function greetOpen() { return layers.some(function (L) { return L.id === 'greet'; }); }
  function sceneMs() { return SS.env ? SS.env.t * 1000 : Date.now(); }
  function dexSetUp() {
    var A = SS.Actors;
    if (!A || typeof A.dealerReady !== 'function') return true;       // an actors.js without his show: he is simply there
    try { return !!A.dealerReady(); } catch (e) { return true; }
  }
  function dexWait() {                                     // on phase 'prep'; 650 ms first lets the morning news land
    var t0 = sceneMs();
    clearTimeout(dexTimer);
    dexTimer = setTimeout(function look() {
      if (dexSetUp() || sceneMs() - t0 >= DEX_WAIT) onDexReady(); else dexTimer = setTimeout(look, 250);
    }, 650);
  }
  /** once a morning, when Dex is set up: his first-visit tip, then his news */
  function onDexReady() {
    var s = SS.state, t = s && s.tutorial;
    clearTimeout(dexTimer);
    if (greetOpen()) { dexHeld = true; return; }            // after the Welcome back card (its close calls this again)
    if (!s || phase !== 'prep' || dexDay === s.seed + '/' + s.day || !dexHere()) return;
    dexDay = s.seed + '/' + s.day;                         // per game and day: a new game meets him afresh
    var first = !!t && !t.dex;
    if (first) tutBegin('prep', DEX_TIP, 1700);          // the first morning Dex turns up (after his bow, once his button has landed)
    dexMorning(first);
  }
  /** a limited edition gets a banner; any other visit a short hello (the first one is the tip's job) */
  function dexMorning(first) {
    var info = sim('dealerInfo'), lim = null, item = null;
    if (!info || !info.present || !Array.isArray(info.offers)) return;
    info.offers.forEach(function (o) { if (o.kind === 'limited' && !o.sold) lim = o; if (o.kind === 'item' && !o.sold && ITEMS5[o.id]) item = o; });
    if (lim) banner({ icon: 'dealer', label: 'Dex has a limited edition today', title: lim.name, desc: 'Only from Dex. Tap Deals to see it.', kind: 'dex' });
    if (item) banner({ icon: ITEMS5[item.id].icon, badge: 'dealer', label: 'Dex has a ' + rarityOf(item.id).name.toLowerCase() + ' item today', title: ITEMS5[item.id].name, desc: 'Tap Deals to see it.', kind: 'dex' });
    else if (!first && !lim) toast('Psst! Dex rolled into town today with fresh boosts.', 'info', 'squeezy');
  }

  /* ------------------------------------------------------------------ *
   * Coach tips for a first-time player
   * ------------------------------------------------------------------ */
  /* One tip before day 1, three action prompts while it runs, and two more on the day-2 morning (prep2), then the lesson is over.
   * act: no Next button; it goes when the player does the thing (see init), taps the bubble, or after ms. The clock keeps running.
   * stand and coin wait until there is something to tap (tutReady); whichever is ready first goes first. */
  var SQ_TIP = 'Tap the stand when the lemon hits the gold zone for a perfect squeeze and extra cups.';
  var TIPS = {
    prep: [
      { at: 'open', pose: 'wave', text: 'Your stand is stocked. Open up and watch the street come to life.' }
    ],
    day: [
      { at: 'bell', act: true, ms: 8000, text: 'Ring the bell to call people over.' },
      { at: 'stand', act: true, once: 'squeeze', text: 'Tap the stand to squeeze faster.', sq: SQ_TIP },
      { at: 'coin', act: true, ms: 8000, text: 'Tap coins for tips.' }
    ],
    // with Dex's first-visit tip at most three on this morning: the Shop one only while the first upgrade is waiting
    prep2: [
      { at: 'shop', when: firstUpgrade, text: 'You can afford your first upgrade. Tap Shop!' },
      { at: 'market', text: 'We filled your cart from yesterday\'s sales. Change anything you like.' }
    ]
  };
  var SQUEEZE_TIP = [{ at: 'stand', act: true, once: 'squeeze', text: SQ_TIP }];
  var PARADE_TIP = [{ at: 'bell', act: true, once: 'parade', ms: 9000, text: 'The bell turned gold! Ring it now to start a parade.' }];
  /** nothing bought in the Shop yet, and the cheapest upgrade fits beside the morning's cart (from Squeezy's gift day on:
   *  on day 1 the $20 is the supplies money, and an upgrade would shrink the cart) */
  function firstUpgrade() {
    var s = SS.state, pi = s && s.phase === 'prep' ? sim('prepInfo') : null, spare = pi ? Number(pi.cashAfter) || 0 : s && s.cash;
    if (!s || s.day < ((D.starter && D.starter.grantDay) || 1) || D.upgrades.some(function (u) { return (s.upgrades && s.upgrades[u.id]) > 0; })) return false;
    return D.upgrades.some(function (u) { return u.levels[0] && u.levels[0].cost <= spare + 1e-9; });
  }
  var DEX_TIP = [
    { at: 'deals', once: 'dex', pose: 'think', text: 'This is Dex. He turns up some mornings with boosts that last one day, and sometimes a limited-edition flavor you can\'t get anywhere else.' }
  ];
  var coach = { phase: '', steps: null, i: 0, tries: 0, timer: 0, el: null, ring: null, node: null, tip: null, bw: 0, bh: 0, side: '', x: 0, y: 0, ax: 0, ay: 0, l: 0, t: 0, w: 0, h: 0 };

  function tutDrop() {
    [coach.el, coach.ring].forEach(function (el) {
      if (!el) return;
      if (SS.reduced() || el.hidden) { el.remove(); return; }
      el.classList.add('is-leaving');
      setTimeout(function () { el.remove(); }, 130);
    });
    coach.el = coach.ring = coach.node = null;
  }
  function tutClear() {
    clearTimeout(coach.timer);
    tutDrop();
    coach.steps = null; coach.phase = '';
  }
  /** a one-time tip (step.once names its flag in state.tutorial) is remembered once seen or skipped */
  function tutMarkOnce() {
    var s = SS.state, step = coach.steps && coach.steps[coach.i];
    if (step && step.once && s && s.tutorial && !s.tutorial[step.once]) { s.tutorial[step.once] = true; sim('save'); }
  }
  function tutFinish() {
    var s = SS.state;
    tutMarkOnce();
    if (s && s.tutorial && !s.tutorial.done) { s.tutorial.done = true; sim('save'); }
    tutClear();
  }
  function dexHere() { var i = sim('dealerInfo'); return !!(i && i.present); }
  function tutStart(ph) {
    var s = SS.state, t = s && s.tutorial;
    var steps = !s ? null : s.day <= 1 ? TIPS[ph] : s.day === 2 && ph === 'prep' ? TIPS.prep2 : null;
    if (t && !t.done && !steps && s.day > 1) tutFinish();            // past the day-2 morning: lesson over
    if (!t || t.done || !steps) { tutClear(); return; }               // Dex's first-visit tip waits for his show (onDexReady)
    tutBegin(ph, steps, ph === 'day' ? 1300 : 700);
  }
  function tutBegin(ph, steps, ms) {
    if (coach.phase === ph && coach.steps) {                 // tips already running this phase (Dex on the day-2 morning): queue these after them
      if (coach.steps.indexOf(steps[0]) < 0) {
        coach.steps = coach.steps.concat(steps);
        if (!coach.el) { clearTimeout(coach.timer); coach.timer = setTimeout(tutStep, ms); }
      }
      return;
    }
    tutClear();
    coach.phase = ph; coach.steps = steps.slice(); coach.i = 0; coach.tries = 0;     // a copy: tutStep may reorder it
    coach.timer = setTimeout(tutStep, ms);
  }
  function tutAnchor(name) {
    if (name === 'stand' || name === 'coin') return SS.view && SS.view.w > 1 && phase === 'day' ? name : null;
    var el = document.querySelector('[data-tut="' + name + '"]');
    return el && el.getClientRects().length ? el : null;
  }
  /** a batch mixing for the stand tip, a fresh coin on the ground for the coin tip (not one about to blink out after another
   *  tip, nor under a banner: the first coin often lands under the 4 s First sale one, which on a short screen hides the tip) */
  function tutReady(at) {
    var td = SS.state && SS.state.today, tips = td && td.tips;
    if (at === 'stand') return !!(td && td.pitcher && td.pitcher.brew != null);
    if (at === 'coin') return !!(tips && tips.length && tips[tips.length - 1].ttl > 4) && !bannerLive;
    return true;
  }
  function tutNext() { tutMarkOnce(); coach.i++; coach.tries = 0; tutStep(); }
  /** the tip up now (or due next) is the one-time tip with this flag */
  function tutIs(once) { var st = coach.steps && coach.steps[coach.i]; return !!st && st.once === once; }
  function tutStep() {
    clearTimeout(coach.timer);
    tutDrop();
    var steps = coach.steps, step = steps && steps[coach.i];
    if (!steps) return;
    // judged when it is due, not when the morning began (Squeezy's gift lands just after)
    while (step && step.when && !step.when()) { steps.splice(coach.i, 1); step = steps[coach.i]; }
    if (!step) {                                             // this phase is done; after the day-2 morning the lesson is over
      if (SS.state && SS.state.day > 1) tutFinish();
      return;
    }
    if (!tutReady(step.at)) {                                // nothing to tap yet: a later tip that has goes first, else wait (init wakes us)
      for (var j = coach.i + 1; j < steps.length && !tutReady(steps[j].at); j++);
      if (j === steps.length) return;
      step = steps.splice(j, 1)[0];
      steps.splice(coach.i, 0, step);
    }
    var node = tutAnchor(step.at);
    if (!node) {                                             // anchors can show up late: look again, then move on
      if (++coach.tries > 18) { coach.tries = 0; coach.i++; }
      coach.timer = setTimeout(tutStep, 150);
      return;
    }
    coach.tries = 0;
    coach.tip = node === 'coin' ? SS.state.today.tips[SS.state.today.tips.length - 1] : null;     // the newest lasts longest
    if (typeof node !== 'string') {                          // bring it into view inside its own scroller only
      var sc = node.closest('.sheet-body, .modal-body');
      if (sc) {
        var a = node.getBoundingClientRect(), box = sc.getBoundingClientRect();
        if (a.top < box.top || a.bottom > box.bottom) sc.scrollTop += a.top - box.top - 10;
      }
    }
    var last = coach.i === steps.length - 1;
    coach.node = node;
    coach.ring = h('div', { class: 'coach-ring', 'aria-hidden': 'true' });
    coach.el = h('div', { class: 'coach-bubble has-sq' + (step.act ? ' is-act' : ''), role: 'status' },
      squeezy(step.pose || (step.act ? 'point' : 'talk')), h('p', { class: 'coach-text' }, step.sq && squeezeOn() ? step.sq : step.text),
      step.act ? null : h('div', { class: 'coach-foot' }, btn('coach-skip', 'Skip tips', tutFinish), btn('btn btn--primary', last ? 'Got it' : 'Next', tutNext)),
      h('i', { class: 'coach-arrow' }));
    if (step.act) coach.el.addEventListener('click', tutNext);       // nothing to press, so a tap on it puts it away
    R.coach.append(coach.ring, coach.el);
    coach.bw = coach.el.offsetWidth; coach.bh = coach.el.offsetHeight;
    coach.side = '';
    if (step.ms) coach.timer = setTimeout(tutNext, step.ms);     // before trackCoach, which may move on (and clear it) at once
    trackCoach();
  }
  /** Keep the bubble glued to its anchor (sheets scroll, the camera eases). Writes only on change. */
  function trackCoach() {
    var hide = layers.length > 0 || ceremonyOn || !!pause.on;
    if (R.coach.hidden !== hide) R.coach.hidden = hide;
    if (hide || !coach.el) return;
    var node = coach.node, W = R.coach.clientWidth, H = R.coach.clientHeight, l, t, w, ht, bar = null;
    if (node === 'stand' || node === 'coin') {
      var v = SS.view, G = SS.W, tips = SS.state && SS.state.today && SS.state.today.tips, c = coach.tip;
      if (!v || phase !== 'day') { tutNext(); return; }
      if (node === 'coin') {
        if (!tips || tips.indexOf(c) < 0) { tutNext(); return; }      // picked up, or it ran out
        var cs = v.laneScale(c.lane);
        w = 24 * cs; ht = 32 * cs; l = v.toX(c.x) - w / 2; t = v.laneY(c.lane) - 30 * cs;
      } else {
        w = G.STAND_W * v.scale * 1.15; ht = 150 * v.scale;
        l = v.toX(G.STAND_X) - w / 2; t = v.laneY(G.STAND_LANE) - ht;
      }
    } else {
      if (!node.isConnected || !node.getClientRects().length) { tutStep(); return; }
      var r = node.getBoundingClientRect(), o = R.coach.getBoundingClientRect(), f = node.closest('.prep-foot, .res-foot, .daybar-panel');
      var lift = f && f.classList.contains('daybar-panel') ? 60 : 0;      // the day bar's hint pill and goal tab sit above it
      var sc = node.closest('.sheet-body, .modal-body'), top = r.top, bot = r.bottom;
      if (sc) {                                              // ring only the part its scroller shows, never over the footer under it
        var sr = sc.getBoundingClientRect();
        top = Math.max(top, sr.top + 6); bot = Math.max(top, Math.min(bot, sr.bottom - 6));
      }
      l = r.left - o.left; t = top - o.top; w = r.width; ht = bot - top;
      if (f) { f = f.getBoundingClientRect(); bar = { l: f.left - o.left, t: f.top - o.top - lift, w: f.width, h: f.height + lift }; }
    }
    if (!coach.bw) { coach.el.hidden = false; coach.bw = coach.el.offsetWidth; coach.bh = coach.el.offsetHeight; }     // a stepped-out bubble has no size
    var bw = coach.bw, bh = coach.bh, gap = 18, m = 8, top0 = R.hud.hidden ? m : W <= 520 ? 76 : 66;
    var side, x, y, cy = t + Math.min(ht / 2, 70), step = coach.steps && coach.steps[coach.i], covered = false;
    // an anchor in a bottom action bar: keep the whole bar clear (its other buttons and the reason line)
    var k = bar || { l: l, t: t, w: w, h: ht };
    // a tip over the running street goes above its anchor when it can, clear of the stand and the queue beside it
    if (!(step && step.act) && k.w < W * 0.6 && k.l > W * 0.4 && k.l - gap - m >= bw) side = 'left';
    // a prompt while the day runs (bar a stand tip, which sits above the stand) goes in the sky under the HUD: right
    // above the day bar or a coin is the sidewalk and the queue
    else if (step && step.act && node !== 'stand') side = 'over';
    else if (k.t - top0 - gap >= bh) side = 'top';
    else if (H - (k.t + k.h) - gap - m >= bh) side = 'bottom';
    else if (k.l - gap - m >= bw) side = 'left';
    else if (W - (k.l + k.w) - gap - m >= bw) side = 'right';
    else side = 'over';
    if (side === 'left' || side === 'right') {
      x = side === 'left' ? k.l - gap - bw : k.l + k.w + gap;
      y = clamp(cy - bh / 2, top0, Math.max(top0, H - bh - m));
    } else {
      x = clamp(l + w / 2 - bw / 2, m, Math.max(m, W - bw - m));
      y = side === 'top' ? k.t - gap - bh : side === 'bottom' ? k.t + k.h + gap : top0 + 4;
      // news banners share that sky and draw on top: sit under one, unless that would put the tip back over the street
      if (side === 'over' && step && step.act && R.banner.firstElementChild && SS.view) {
        var under = R.banner.getBoundingClientRect().bottom - R.coach.getBoundingClientRect().top + 8;
        if (under + bh <= SS.view.laneY(SS.W.STAND_LANE) - 150 * SS.view.scale) y = Math.max(y, under);
        else covered = true;
      }
    }
    // a banner right over a morning tip (short screens put them at the bottom too): the bubble steps out until a beat after
    // the last one has gone, so back-to-back news does not make it blink
    var bn = !covered && !(step && step.act) && R.banner.firstElementChild, now = Date.now();
    if (bn) {
      var br = bn.getBoundingClientRect(), oc = R.coach.getBoundingClientRect();
      if (x < br.right - oc.left && x + bw > br.left - oc.left && y < br.bottom - oc.top && y + bh > br.top - oc.top) coach.coverT = now;
    }
    if (coach.out) coach.coverT = now;                       // calm() gave the word to something else: step out the same way
    if (now - (coach.coverT || 0) < 600) covered = true;
    // no room under it (short screens): the bubble steps out while the banner is up (the ring stays), and gets its full time after
    if (covered && step.ms) { clearTimeout(coach.timer); coach.timer = setTimeout(tutNext, step.ms); }
    show(coach.el, !covered);
    x = Math.round(x); y = Math.round(y); l = Math.round(l); t = Math.round(t); w = Math.round(w); ht = Math.round(ht);
    var ax = Math.round(clamp(l + w / 2 - x, 22, bw - 22)), ay = Math.round(clamp(cy - y, 22, bh - 22));
    if (!covered && (side !== coach.side || x !== coach.x || y !== coach.y || ax !== coach.ax || ay !== coach.ay)) {     // (a bubble stepping out stays where it was)
      coach.side = side; coach.x = x; coach.y = y; coach.ax = ax; coach.ay = ay;
      coach.el.setAttribute('data-side', side);
      coach.el.style.cssText = 'left:' + x + 'px;top:' + y + 'px;--ax:' + ax + 'px;--ay:' + ay + 'px';
    }
    if (l !== coach.l || t !== coach.t || w !== coach.w || ht !== coach.h) {
      coach.l = l; coach.t = t; coach.w = w; coach.h = ht;
      coach.ring.style.cssText = 'left:' + (l - 6) + 'px;top:' + (t - 6) + 'px;width:' + (w + 12) + 'px;height:' + (ht + 12) + 'px';
    }
  }
  /** the current tip points at this, shown or still on its way (ringing the bell before its tip lands still counts) */
  function tutOn(at) { return !!coach.steps && !!coach.steps[coach.i] && coach.steps[coach.i].at === at; }

  /* ------------------------------------------------------------------ *
   * Title screen
   * ------------------------------------------------------------------ */
  function buildTitle() {
    // the mascot logo (js/logo.js): both cuts are in the page, css/ui.css shows the wide one on short screens and animates both
    var logo = h('h1', { class: 'title-logo display', 'aria-label': 'Squeeze Street' });
    if (SS.LOGO) logo.innerHTML = SS.LOGO.stacked + SS.LOGO.horizontal; else logo.textContent = 'Squeeze Street';
    logo.prepend(h('i', { class: 'title-rays', 'aria-hidden': 'true' }));     // a slow sunburst behind Squeezy lifts the logo off the street
    logo.addEventListener('click', squeezeLogo);
    // the entrance plays once per showing: when it ends or is cut short (lg-grin is its last beat) css/ui.css drops it,
    // so a layout switch or turning Reduce motion off shows the logo at rest instead of replaying it
    var settle = function (e) { if (e.animationName === 'lg-grin') R.title.classList.add('lg-done'); };
    R.title.addEventListener('animationend', settle);
    R.title.addEventListener('animationcancel', settle);
    ttl.actions = h('div', { class: 'title-actions' });
    ttl.snd = btn('btn btn--icon', null, toggleSound);
    R.title.replaceChildren(
      h('div', { class: 'title-corner' }, ttl.snd, btn('btn btn--icon', ico('gear'), openSettings, { 'aria-label': 'Settings', title: 'Settings' })),
      logo,
      h('p', { class: 'title-tag' }, 'Squeeze one stand into a lemonade empire.'),
      ttl.badge = h('p', { class: 'title-badge', hidden: true }),
      ttl.actions);
  }
  /** tapping the lemon (decorative, so not a button): a squish, a wink, a leaf flick and a spray of juice.
   *  Each targets an outer group that runs only the CSS entrance, never one running an idle loop (see css/ui.css),
   *  so a tap waits until the entrance and the last squeeze are over: starting now would snap those groups back. */
  var SQUISH = [{ transform: 'scale(1, 1)' }, { transform: 'scale(1.2, .78)', offset: 0.2 }, { transform: 'scale(.9, 1.12)', offset: 0.48 },
    { transform: 'scale(1.05, .96)', offset: 0.74 }, { transform: 'scale(1, 1)' }];
  var FLICK = [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-16deg)', offset: 0.22 }, { transform: 'rotate(11deg)', offset: 0.5 }, { transform: 'rotate(-4deg)', offset: 0.76 }, { transform: 'rotate(0deg)' }];
  var WINK = [{ transform: 'scale(1, 1)' }, { transform: 'scale(1, .06)', offset: 0.16 }, { transform: 'scale(1, .06)', offset: 0.62 }, { transform: 'scale(1, 1)' }];
  var LID = [{ opacity: 0 }, { opacity: 0, offset: 0.1 }, { opacity: 1, offset: 0.16 }, { opacity: 1, offset: 0.62 }, { opacity: 0, offset: 0.7 }, { opacity: 0 }];   // the closed lid, in step with WINK
  var BROW_DIP = [{ transform: 'translateY(0)' }, { transform: 'translateY(9px)', offset: 0.16 }, { transform: 'translateY(9px)', offset: 0.62 }, { transform: 'translateY(0)' }];
  var GRIN = [{ transform: 'scale(1)' }, { transform: 'scale(1.16)', offset: 0.3 }, { transform: 'scale(1)' }];
  function squeezeLogo(e) {
    var mark = e.target && e.target.closest ? e.target.closest('.lg-mark') : null, svg = mark && mark.ownerSVGElement;
    if (!svg) return;
    var q = function (s) { return svg.querySelector(s); }, leaves = [].slice.call(svg.querySelectorAll('.lg-leaf'));
    var eye = q('.lg-eye--r'), brow = q('.lg-brow--r'), grin = q('.lg-grin');
    if ([mark, eye, brow, grin].concat(leaves).some(function (el) { return el && el.getAnimations && el.getAnimations().length; })) return;
    SS.sfx('squish');
    if (SS.reduced()) return;
    anim(mark, SQUISH, 560);
    leaves.forEach(function (el) { anim(el, FLICK, 760); });
    anim(eye, WINK, 640);
    anim(q('.lg-wink'), LID, 640);
    anim(brow, BROW_DIP, 640);
    anim(grin, GRIN, 560);
    var FX = SS.FX, cv = document.getElementById('fx'), body = q('.lg-body');
    if (!FX || !FX.burst || !cv || !body) return;
    var r = body.getBoundingClientRect(), c = cv.getBoundingClientRect(), x = r.left + r.width / 2 - c.left, y = r.top + r.height * 0.4 - c.top;
    try { FX.burst('drop', x, y, { count: 12, power: 1.2 }); FX.burst('slice', x, y, { count: 3 }); FX.burst('spark', x, y, { count: 6 }); } catch (err) { warn('FX.burst', err); }
  }
  function refreshTitle() {
    if (!ttl.actions) return;
    var has = sim('hasSave') === true, sum = has ? sim('saveSummary') : null, kids = [], lvl = has ? savedLevel(sum) : 0;
    ttl.badge.hidden = lvl < 1;
    if (lvl > 0) ttl.badge.replaceChildren(ico('crown'), h('span', null, lvl + ' ' + (lvl === 1 ? 'franchise' : 'franchises') + ' opened'));
    if (has) {
      kids.push(btn('btn btn--go btn--lg title-play title-continue', [
        h('span', { class: 'title-play-l' }, ico('play'), 'Continue'),
        lvl > 0 ? h('small', { class: 'title-fr' }, ico('franchise'), 'Franchise #' + (lvl + 1)) : null,
        sum ? h('small', { class: 'title-save num' }, 'Day ' + sum.day + ' · ' + SS.fmtMoney(sum.cash) + ' · ' + stars1(sum.reputation) + ' stars') : null
      ], function (e, b) {
        if (sim('continueGame') === false) { refuse(b, 'That save could not be opened. Start a new game instead.', 'warning'); refreshTitle(); }
      }));
    }
    // one clear way in (Play, or Continue once there is a save); the rest sit quietly under it
    else kids.push(btn('btn btn--go btn--lg title-play', h('span', { class: 'title-play-l' }, ico('play'), 'Play'), onNewGame));
    kids.push(h('div', { class: 'title-row' }, has ? btn('btn', [ico('restart'), 'New game'], onNewGame) : null, btn('btn title-how', [ico('info'), 'How to play'], openHowTo)));
    ttl.actions.replaceChildren.apply(ttl.actions, kids);
    refreshSound();
  }
  /** which franchise the saved game is on: saveSummary() may say; else the save itself (the title has no game loaded) */
  function savedLevel(sum) {
    var v = sum && sum.franchise;
    if (v != null) return Math.max(0, Math.floor(Number(typeof v === 'object' ? v.level : v) || 0));
    try { var raw = JSON.parse(window.localStorage.getItem(SS.SAVE_KEY) || 'null'); return Math.max(0, Math.floor(Number(raw && raw.franchise && raw.franchise.level) || 0)); } catch (e) { return 0; }
  }
  function onNewGame() {
    if (sim('hasSave') !== true) { sim('newGame'); return; }
    var sum = sim('saveSummary');
    confirmBox({
      title: 'Start a new game?', icon: 'restart', danger: true,
      text: 'Your saved stand' + (sum ? ' (day ' + sum.day + ', ' + SS.fmtMoney(sum.cash) + ')' : '') + ' will be replaced. This cannot be undone.',
      yes: 'Start over', no: 'Keep my stand'
    }).then(function (ok) { if (ok) sim('newGame'); });
  }
  function showTitle(on) {
    var el = R.title;
    clearTimeout(ttl.timer);
    if (on) { el.classList.remove('is-leaving'); if (el.hidden) { el.hidden = false; el.classList.toggle('lg-done', SS.reduced()); } refreshTitle(); return; }
    if (el.hidden) return;
    if (SS.reduced()) { el.hidden = true; return; }
    el.classList.add('is-leaving');                          // a quick fade so the scene is not uncovered with a snap
    ttl.timer = setTimeout(function () { el.hidden = true; el.classList.remove('is-leaving'); }, 240);
  }

  /* ------------------------------------------------------------------ *
   * Phase handling and boot
   * ------------------------------------------------------------------ */
  function onPhase(p) {
    var s = SS.state, to = (p && p.to) || (s && s.phase) || 'title';
    phase = to;
    closeAll();                                              // no modal outlives a phase change
    pausedByModal = false;
    toggleMenu(false);
    showTitle(to === 'title');
    show(R.hud, to !== 'title');
    show(R.daybar, to === 'day');
    if (pause.el) { pause.on = false; show(pause.el, false); }
    // the results card lists the day's goals and news itself: a banner left over from the last seconds would sit on its title
    if (to === 'title' || to === 'results' || (p && p.from === 'results')) clearBanners();
    if (to === 'day') resetDay();
    else if (bar.par) setParade(0);
    refreshHud();
    refreshDeals();
    toastHome();
    tutStart(to);
    if (to === 'prep') dexWait(); else clearTimeout(dexTimer);
  }

  function frame() {
    requestAnimationFrame(frame);
    try {
      if (phase === 'day') refreshDay();
      calm();
      if (coach.el) trackCoach();
    } catch (e) { warn('frame', e); }
  }

  function init() {
    if (inited) return;
    inited = true;
    ['game', 'ui', 'hud', 'daybar', 'title'].forEach(function (id) { R[id] = $(id); });
    R.modal = $('modal-root'); R.toast = $('toast-root'); R.banner = $('banner-root'); R.coach = $('coach-root');
    if (!R.ui || !R.hud || !R.daybar || !R.title || !R.modal || !R.coach) { warn('init', 'the page is missing its UI containers'); return; }
    R.game = R.game || document.body;
    buildHud(); buildDaybar(); buildPause(); buildTitle();
    // the loading splash (index.html) leaves once the type has loaded, or after a moment; the title's entrance waits for it (css/ui.css)
    var boot = $('boot'), bye = function () {
      if (!boot) return;
      var b = boot; boot = null;
      b.classList.add('is-leaving');
      setTimeout(function () { b.remove(); }, SS.reduced() ? 0 : 260);
    };
    if (boot && document.fonts && document.fonts.ready) document.fonts.ready.then(bye, bye);
    setTimeout(bye, 1200);

    SS.on('phase', onPhase);
    SS.on('cash', onCash);
    SS.on('reputation', onRep);
    SS.on('weather:change', onWeather);
    SS.on('day:start', refreshHud);
    SS.on('location:set', refreshHud);
    SS.on('settings', onSettings);
    SS.on('price', function () { if (SS.state && bar.price) bar.price.set(SS.state.price); });
    SS.on('pause', onPause);
    SS.on('toast', function (p) { if (p) toast(p.text, p.kind, p.icon); });
    SS.on('event:trigger', onEvent);
    SS.on('soldout', onSoldOut);
    SS.on('location:unlock', onUnlock);
    ['phase', 'location:unlock', 'truck:buy'].forEach(function (e) { SS.on(e, function () { if (hud.truck) hud.truck.hidden = !truckShown(); }); });
    SS.on('upgrade:buy', onUpgrade);
    SS.on('milestone', onMilestone);
    SS.on('groceries:incoming', onGroceriesIncoming);
    SS.on('groceries', onGroceries);
    SS.on('regular:new', onRegNew);
    SS.on('regular:lost', onRegLost);
    SS.on('regular:streak', onRegStreak);
    SS.on('dealer:buy', function (p) { onDeal(p); refreshDeals(); });
    SS.on('boost:on', refreshDeals);
    SS.on('day:start', refreshDeals);
    SS.on('ui:open', function (p) { if (p && p.name === 'dealer' && tutOn('deals')) tutNext(); });
    SS.on('dealer:setup', function (p) { if (p && p.step === 'ready') onDexReady(); });
    SS.on('win', function (p) { cele('win', p); });
    SS.on('chapter', function (p) { cele('chapter', p); refreshFranchise(); refreshGoal(); });
    SS.on('legend', function (p) { cele('legend', p); });
    SS.on('franchise:ready', function (p) { onFranchiseReady(p); refreshFranchise(); });
    SS.on('perk:buy', onPerk);
    SS.on('franchise', function () { celeDrop(); clearBanners(); refreshHud(); });     // a new town: the old run's news and cards are moot
    SS.on('ui:open', function (p) { if (p && p.name === 'ceremony') { ceremonyOn = true; toggleMenu(false); syncModals(); } });
    SS.on('ui:close', function (p) { if (p && p.name === 'ceremony') { ceremonyOn = false; syncModals(); } });
    SS.on('squeeze:start', function () {                       // a player who already knows the stand meets the meter once
      var t = SS.state && SS.state.tutorial;
      if (phase === 'day' && t && t.done && !t.squeeze && !coach.steps) tutBegin('day', SQUEEZE_TIP, 250);
    });
    SS.on('brew:start', function (p) {
      var sp = (SS.state && SS.state.settings && SS.state.settings.speed) || 1;
      dv.brewLong = !p || !(p.duration > 0) || p.duration / sp >= 1.2;     // a blink-and-miss-it batch needs no hint
    });
    SS.on('bell', function () { if (tutOn('bell')) tutNext(); });
    SS.on('brew:tap', function () { if (tutOn('stand')) tutNext(); });
    SS.on('brew:done', function () { if (coach.el && tutOn('stand')) tutNext(); });       // mixed: nothing left to squeeze
    SS.on('tip:collect', function (p) { if (tutOn('coin') && !(p && p.auto)) tutNext(); });
    ['brew:start', 'tip:drop'].forEach(function (e) {             // a stand or coin tip waiting for this can show now
      // (only those: the opening brew:start would cut the bell tip's lead-in short)
      SS.on(e, function () { if (phase === 'day' && !coach.el && (tutOn('stand') || tutOn('coin'))) tutStep(); });
    });
    SS.on('sale', refreshGoal);
    // the first five minutes: Squeezy's gift, the Welcome back card
    SS.on('gift', onGift);
    SS.on('rescue', onRescue);
    // the Golden Bell Parade, limited items and special rings
    SS.on('parade:ready', onParadeReady);
    SS.on('parade:missed', function () { refreshGoal(); if (phase === 'day') toast('The golden bell faded. Maybe next time!', 'info', 'goldBell', true); });     // it takes the pill's place at once
    ['parade:start', 'parade:serve'].forEach(function (e) { SS.on(e, refreshGoal); });
    SS.on('parade:end', onParadeEnd);
    SS.on('item:get', onItemGet);
    SS.on('ring:special', onRingSpecial);
    SS.on('ring:end', onRingEnd);
    SS.on('ui:open', function (p) { if (p && p.name === 'shop' && tutOn('shop')) tutNext(); });
    SS.on('ui:close', function (p) { if (p && p.name === 'greet' && dexHeld) { dexHeld = false; setTimeout(onDexReady, 400); } });

    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', function (e) {
      if (hud.menuOn && !hud.menu.contains(e.target) && !hud.menuBtn.contains(e.target)) toggleMenu(false);
    }, true);
    window.addEventListener('resize', function () { toggleMenu(false); coach.bw = 0; fitHud(); });

    onPhase({ from: null, to: SS.state ? SS.state.phase : 'title' });
    requestAnimationFrame(frame);
  }

  SS.UI = {
    init: init,
    openModal: function (o) { return openLayer({ id: o && o.id, title: o && o.title, icon: o && o.icon, body: o && o.body, wide: !!(o && o.wide), onClose: o && o.onClose }); },
    closeModal: closeModal,
    toast: toast,
    confirm: confirmBox,
    openSettings: openSettings,
    openHowTo: openHowTo,
    squeezy: squeezy,
    goalIcon: goalIcon,                                     // a starter goal's icon by its kind ('' for the others)
    firstUpgrade: firstUpgrade                              // nothing bought in the Shop yet, and the cheapest upgrade is affordable
  };
})();
