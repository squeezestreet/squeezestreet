/* Squeeze Street — screens-prep.js
 * The morning prep screen, rendered into #sheet as a painted phone: a Home screen (price, summary, the truck card) with four
 * apps on it, Market, News, Weather and Recipe Book. An app opens inside the phone with a Home button; the footer (Open) stays.
 * Split out of screens.js, which must load first: it owns the sheet, the modals and the helpers, and shares them
 * through one object, SS.Screens.kit. This file takes what it needs from the kit at the top and hands back four functions
 * at the bottom; screens.js calls those and never touches the prep state itself.
 * Prep is built once per morning and then patched in place, so steppers keep focus and hold-to-repeat keeps working
 * while the numbers around them change.
 *
 * kit.buildPrep(st)   build the screen for this morning and show the sheet
 * kit.patchPrep()     bring every number up to date (does nothing when prep is not on screen)
 * kit.prepIs(st)      true while the built screen belongs to this state and day
 * kit.dropPrep()      forget the built screen (the sheet was emptied or handed to the results)
 */
(function () {
  'use strict';
  var SS = window.SS, K = SS && SS.Screens && SS.Screens.kit;
  if (!K || !SS.DATA) return;
  var D = SS.DATA, h = SS.h;
  // from screens.js (see the kit list there)
  var sim = K.sim, I = K.I, money = K.money, int = K.int, num = K.num, plural = K.plural, txt = K.txt, cls = K.cls, restart = K.restart, safe = K.safe;
  var tinted = K.tinted, burstAt = K.burstAt, mixHex = K.mixHex, dex = K.dex, boostDef = K.boostDef, boostDot = K.boostDot;
  var showSheet = K.showSheet, navBtn = K.navBtn, secHead = K.secHead, shopGlow = K.shopGlow, truckPrepSlot = K.truckPrepSlot, open = K.open, onChange = K.onChange;

  var prep = null;        // live references for the prep screen
  function hasLimited(d) { return !!d && d.present && d.offers.some(function (o) { return o.kind !== 'boost' && !o.sold; }); }   // a limited flavor or item
  var DEX_WAIT = 6000;    // ms: his Deals button never waits on his entrance longer than this
  /** ms on the scene's clock: it stops with the frames (hidden tab, slow phone) just as his show does */
  function sceneMs() { return SS.env ? SS.env.t * 1000 : Date.now(); }
  /** Dex has finished setting up in the scene (his 'ready' came, or actors.js cannot say, or his show is running too long) */
  function dexSetUp() {
    var A = SS.Actors;
    if (!A || typeof A.dealerReady !== 'function' || (prep && sceneMs() - prep.t0 >= DEX_WAIT)) return true;
    try { return !!A.dealerReady(); } catch (e) { return true; }
  }

  var WX_NOTE = {
    sunny: 'Good lemonade weather. Expect a steady crowd all day.',
    heatwave: 'Scorching. Everyone will be thirsty, so stock up and pack extra ice.',
    cloudy: 'Grey and mild. Fewer people out, and they are not as thirsty.',
    rainy: 'Wet. Less than half the usual crowd, so buy light.',
    storm: 'Stormy. Hardly anyone will be out. Buy very little today.'
  };
  var SAID = {
    great: 'it was just right', sour: 'a bit sour', sweet: 'a bit too sweet', watery: 'a bit watery', warm: 'not cold enough',
    pricey: 'too pricey', cheap: 'what a bargain', slow: 'the line was too slow', quiet: 'hardly anything. It was a quiet day'
  };
  var RUNS_OUT = { lemons: 'Lemons run out first', sugar: 'Sugar runs out first', ice: 'Ice runs out first', cups: 'Cups run out first' };

  /* ------------------------------------------------------------------ *
   * PREP
   * ------------------------------------------------------------------ */
  /* The little glass: liquid colour follows the flavor, slices follow lemons, cubes follow ice, specks follow sugar. */
  function buildGlass() {
    var INK = '#1b1f3b', s = '', i;
    var cubes = [[34, 44, -12], [56, 40, 8], [74, 47, 20], [44, 62, 14], [65, 63, -9]];
    var slices = [[50, 104], [71, 90], [60, 121], [41, 82]];
    s += '<svg class="prep-glass-svg" viewBox="0 0 120 150" aria-hidden="true">' +
      '<defs><clipPath id="prep-glass-clip"><path d="M23 22 L33 130 Q34 138 42 138 L78 138 Q86 138 87 130 L97 22 Z"/></clipPath></defs>' +
      '<ellipse cx="60" cy="144" rx="38" ry="5" fill="' + INK + '" opacity=".14"/>' +
      '<g transform="rotate(13 78 70)"><rect x="73" y="-2" width="10" height="128" rx="5" fill="#ff6257" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M73 14h10M73 30h10M73 46h10" stroke="#fff" stroke-width="4"/></g>' +
      '<path d="M19 14 L30 131 Q31 142 42 142 L78 142 Q89 142 90 131 L101 14 Z" fill="#f4fbff"/>' +
      '<g clip-path="url(#prep-glass-clip)"><g class="prep-glass-liq">' +
      '<rect class="prep-glass-fill" x="14" y="36" width="92" height="110"/>' +
      '<rect class="prep-glass-deep" x="14" y="112" width="92" height="34" opacity=".5"/>';
    for (i = 0; i < 12; i++) s += '<circle class="prep-glass-bit prep-glass-speck" cx="' + (39 + (i * 17) % 43) + '" cy="' + (133 - (i * 7) % 12) + '" r="2" fill="#fff"/>';
    for (i = 0; i < slices.length; i++) {
      s += '<g transform="translate(' + slices[i][0] + ' ' + slices[i][1] + ')"><g class="prep-glass-bit prep-glass-slice">' +
        '<circle r="11" fill="#ffd83d" stroke="' + INK + '" stroke-width="2.5"/><circle r="7" fill="#fff6b0"/>' +
        '<path d="M0 -7V7M-6 -3.5L6 3.5M-6 3.5L6 -3.5" stroke="#f2ae00" stroke-width="1.6" stroke-linecap="round"/></g></g>';
    }
    for (i = 0; i < cubes.length; i++) {
      s += '<g transform="translate(' + cubes[i][0] + ' ' + cubes[i][1] + ') rotate(' + cubes[i][2] + ')"><g class="prep-glass-bit prep-glass-cube">' +
        '<rect x="-9" y="-9" width="18" height="18" rx="5" fill="#fff" fill-opacity=".8" stroke="' + INK + '" stroke-width="2.5"/>' +
        '<path d="M-4 -4h4" stroke="' + INK + '" stroke-opacity=".3" stroke-width="2.5" stroke-linecap="round"/></g></g>';
    }
    s += '<rect x="14" y="36" width="92" height="5" fill="#fff" opacity=".5"/></g></g>' +
      '<path d="M19 14 L30 131 Q31 142 42 142 L78 142 Q89 142 90 131 L101 14 Z" fill="none" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M31 30 L38 112" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"/>' +
      '<g transform="translate(26 15)"><g class="prep-glass-bit prep-glass-wedge"><path d="M-13 0A13 13 0 0 1 13 0Z" fill="#ffd83d" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M-8 -1A8 8 0 0 1 8 -1Z" fill="#fff6b0"/></g></g></svg>';
    var name = h('span', { class: 'prep-glass-name' });
    var el = h('div', { class: 'prep-glass' }, h('div', { class: 'prep-glass-art', html: s }), name);
    var svg = el.querySelector('svg'), liq = el.querySelector('.prep-glass-liq');
    var qs = function (q) { return Array.prototype.slice.call(el.querySelectorAll(q)); };
    var eCubes = qs('.prep-glass-cube'), eSlices = qs('.prep-glass-slice'), eSpecks = qs('.prep-glass-speck'), eWedge = qs('.prep-glass-wedge')[0];
    var last = '';
    el.update = function (recipe, flavor) {
      var lem = num(recipe.lemons), sug = num(recipe.sugar), ice = num(recipe.ice), key = lem + '|' + sug + '|' + ice + '|' + flavor.id;
      if (key === last) return;
      var t = SS.clamp((lem - D.recipe.lemons.min) / Math.max(1, D.recipe.lemons.max - D.recipe.lemons.min), 0, 1);
      svg.style.setProperty('--liq', mixHex(flavor.color, '#ffffff', 0.6 * (1 - t)));
      svg.style.setProperty('--liq-deep', mixHex(flavor.color, '#7a4a12', 0.08 + 0.3 * t));
      var nSl = SS.clamp(Math.round(lem / 3), 1, eSlices.length);
      eSlices.forEach(function (e, i) { cls(e, 'is-on', i < nSl); });
      eCubes.forEach(function (e, i) { cls(e, 'is-on', i < ice); });
      eSpecks.forEach(function (e, i) { cls(e, 'is-on', i < sug); });
      cls(eWedge, 'is-on', lem >= 8);
      txt(name, flavor.name);
      if (last) restart(liq, 'prep-slosh');
      last = key;
    };
    return el;
  }

  /** one app icon, painted with the street's own brush: a tile of paint with a little picture on it */
  function appArt(id, wx) {
    var c = h('canvas', { class: 'prep-ico-art', 'aria-hidden': 'true' }), P = SS.Paint, A = SS.ART, z = 2, W = 72;
    c.width = c.height = W * z;
    if (!P || !P.begin || !P.paint || !P.blobPts || !A || !A.tones || !c.getContext) return c;
    safe('app icon', function () {
      var g = c.getContext('2d'), PAL = A.pal, PIG = A.pig, G = A.tones('viridian'), B = A.tones('cobalt'), wet = wx === 'rainy' || wx === 'storm', sd = id.length * 13;
      var TILE = { market: G[1], news: PIG.sienna.c, weather: wet ? B[1] : PIG.cobalt.c, recipe: PIG.rose.c };
      function cut(pts, col, seed, o) { o = o || {}; o.seed = seed; if (o.rag == null) o.rag = 0; if (o.tracks == null) o.tracks = 0; if (o.amp == null) o.amp = 0.6; return P.paint(g, pts, col, o); }
      function blob(x, y, rx, ry, col, seed, o) { o = o || {}; o.soft = true; return cut(P.blobPts(x, y, rx, ry, seed, 20, 0.035), col, seed, o); }
      function cloud(x, y, k, col, seed) {
        blob(x - 9 * k, y + 2 * k, 9 * k, 7 * k, col, seed); blob(x + 1 * k, y - 4 * k, 11 * k, 10 * k, col, seed + 1); blob(x + 12 * k, y + 2 * k, 9 * k, 7 * k, col, seed + 2);
        cut([x - 16 * k, y + 1 * k, x + 19 * k, y, x + 19 * k, y + 9 * k, x - 16 * k, y + 9 * k], col, seed + 3, { soft: true });
        P.scum(g, [x - 14 * k, y + 5 * k, x + 18 * k, y + 4 * k, x + 17 * k, y + 9 * k, x - 13 * k, y + 9 * k], PIG.shade.c, { seed: seed + 4, den: 'dry', a: 0.8 });
      }
      g.setTransform(z, 0, 0, z, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round';
      P.begin(g, z, 0, z);
      var w = P.paint(g, [19, 5, 53, 4, 67, 18, 68, 53, 54, 67, 19, 68, 5, 54, 4, 19], TILE[id], { seed: sd, rag: 1, amp: 1.1, soft: true, under: PIG.ochre.c, ue: 1.1, tracks: 0.6, dir: id === 'news' ? 0.7 : -0.6 });
      P.inside(g, w, function () { P.scum(g, [30, 40, 70, 30, 74, 74, 34, 74], A.shade(TILE[id], 0.5), { seed: sd + 1, den: 'thin', dir: -0.6, a: 0.55 }); }, true);
      if (id === 'market') {                                 // the lemon awning over a counter, on the dark hedge
        cut([19, 36, 54, 35, 54, 48, 19, 48], G[2], 3);
        cut([14, 47, 58, 46, 59, 58, 15, 59], PAL.wood, 4, { tracks: 0.4 });
        cut([12, 22, 59, 20, 62, 36, 10, 38], PAL.paper, 5, { under: PIG.ochre.c, rag: 1 });
        cut([12, 22, 21, 21.6, 20, 37.6, 10, 38], PAL.lemon, 6); cut([30, 21.2, 40, 20.8, 40.5, 36.8, 30, 37.2], PAL.lemon, 7); cut([50, 20.4, 59, 20, 62, 36, 51.5, 36.4], PAL.lemon, 8);
        blob(30, 44, 4.6, 4, PAL.lemon, 9, { turn: 0.3 }); blob(40, 44.4, 4.4, 3.8, PAL.lemon, 10, { turn: 0.3 });
      } else if (id === 'news') {                            // a folded paper: a brushed headline, a picture, lines of type
        cut([17, 17, 54, 14, 57, 55, 20, 58], PAL.paper, 3, { under: PIG.ochre.c, rag: 1, ue: 1 });
        P.dry(g, [23, 24.5, 36, 23.5, 49, 22.6], 5, PAL.ink, { seed: 4, den: 'full' });
        cut([23.5, 32, 35, 31.2, 35.6, 43, 24, 43.8], PAL.coral, 5);
        P.dry(g, [39, 32, 50.5, 31.2], 1.8, PAL.inkSoft, { seed: 6, den: 'full' }); P.dry(g, [39.3, 37, 51, 36.2], 1.8, PAL.inkSoft, { seed: 7, den: 'full' }); P.dry(g, [39.6, 42, 47, 41.5], 1.8, PAL.inkSoft, { seed: 8, den: 'full' });
        P.dry(g, [24.5, 48.5, 51.5, 46.6], 1.8, PAL.inkSoft, { seed: 9, den: 'full' }); P.dry(g, [25, 53, 44, 51.7], 1.8, PAL.inkSoft, { seed: 10, den: 'full' });
      } else if (id === 'weather') {                         // this morning's sky
        if (wx === 'sunny' || wx === 'heatwave') {
          blob(30, 30, 15, 15, wx === 'heatwave' ? PAL.gold : PAL.lemon, 3, { turn: 0.25 });
          if (wx === 'heatwave') blob(27, 27, 8, 8, PAL.lemon, 5); else cloud(42, 49, 0.85, PAL.paper, 6);
        } else if (wx === 'cloudy') { blob(24, 24, 9, 9, PAL.lemonPale, 3); cloud(40, 30, 0.7, PIG.stone.c, 4); cloud(31, 44, 1.05, PAL.paper, 9); }
        else {
          cloud(34, 28, 1.05, wx === 'storm' ? PIG.shade.c : PAL.paper, 4);
          P.dry(g, [24, 42, 20, 52], 2.4, PIG.cerulean.c, { seed: 5, den: 'full' }); P.dry(g, [35, 43, 31, 55], 2.4, PIG.cerulean.c, { seed: 6, den: 'full' }); P.dry(g, [47, 42, 43, 52], 2.4, PIG.cerulean.c, { seed: 7, den: 'full' });
          if (wx === 'storm') cut([40, 36, 31, 48, 37, 48, 33, 60, 46, 44, 39, 44, 44, 36], PAL.lemon, 8, { amp: 0.3 });
        }
      } else {                                               // the recipe book: a cover with a lemon on it
        cut([24, 15, 57, 13, 58, 57, 26, 60], PAL.paper2, 3);
        cut([18, 13, 53, 11, 55, 56, 20, 59], PAL.coral, 4, { rag: 1, tracks: 0.3, under: PIG.ochre.c });
        cut([18, 13, 24, 12.6, 26, 58.6, 20, 59], PAL.coralDeep, 5);
        cut([29, 18, 49, 17, 49.4, 26, 29.4, 27], PAL.paper, 6); P.dry(g, [32, 22.6, 46, 21.8], 2.2, PAL.ink, { seed: 7, den: 'full' });
        cut([41, 33, 47, 30, 48, 36], PAL.leaf, 8); blob(38.5, 42, 9, 7.6, PAL.lemon, 9, { turn: 0.3 });
      }
      if (P.tooth) P.tooth(g, 0.42);
      P.end();
    });
    return c;
  }

  /** open an app inside the phone ('' = back to the Home screen); focus follows unless `quiet` */
  function showApp(id, quiet) {
    if (!prep) return;
    var was = prep.app, k, a;
    prep.app = id;
    prep.home.hidden = !!id;
    for (k in prep.apps) {
      a = prep.apps[k]; a.el.hidden = k !== id;
      a.ico.setAttribute('aria-expanded', String(k === id));
      if (a.tut) { (k === id ? a.ico : a.el).removeAttribute('data-tut'); (k === id ? a.el : a.ico).setAttribute('data-tut', a.tut); }   // a coach tip points at the app while it is shut
    }
    if (quiet) return;
    K.body.scrollTop = 0;
    if (id) { restart(prep.apps[id].el, 'prep-app-in'); prep.apps[id].back.focus(); }
    else { restart(prep.home, 'prep-app-in'); if (prep.apps[was]) prep.apps[was].ico.focus(); }
  }
  function buildApp(id, title, wx, sub, tut, aside, kids) {
    var back = h('button', { class: 'btn btn--sm prep-back', type: 'button', 'aria-label': 'Back to the Home screen', onclick: function () { SS.sfx('click'); showApp(''); } }, I('arrowLeft'), h('span', null, 'Home'));
    var el = h('section', { class: 'prep-app prep-app--' + id, 'aria-label': title, hidden: true },
      h('div', { class: 'prep-app-bar' }, back, h('h3', { class: 'display prep-app-title' }, title), aside || null));
    kids.forEach(function (k) { if (k) el.append(k); });
    var a = prep.apps[id] = { el: el, back: back, tut: tut, sub: h('span', { class: 'prep-ico-sub' }, sub || '') };
    a.badge = h('i', { class: 'prep-ico-badge', 'aria-hidden': 'true', hidden: true });
    a.ico = h('button', { class: 'prep-ico prep-ico--' + id, type: 'button', 'aria-expanded': 'false', onclick: function () { SS.sfx('click'); showApp(id); } },
      h('span', { class: 'prep-ico-tile' }, appArt(id, wx), a.badge), h('strong', { class: 'prep-ico-name' }, title), a.sub);
    return a;
  }

  function buildPrep(st) {
    var S = sim();
    var body = K.body, foot = K.foot;                       // the sheet's two halves (screens.js finds them in init)
    prep = { st: st, day: st.day, items: {}, rec: {}, flavorKey: '', t0: sceneMs(), apps: {}, app: '' };
    body.textContent = ''; foot.textContent = '';

    /* header */
    prep.loc = h('button', { class: 'chip prep-loc', type: 'button', title: 'Change where you set up', onclick: function () { SS.sfx('click'); open('map'); } });
    var head = h('header', { class: 'prep-head prep-in', style: '--i:0' },
      h('div', { class: 'prep-head-main' }, h('span', { class: 'label prep-day' }, 'Day ' + int(st.day)), h('h2', { class: 'display prep-title' }, 'Morning Prep')),
      prep.loc);

    /* forecast + news */
    var fc = st.forecast || {}, type = D.weather[fc.type] ? fc.type : 'sunny', wx = D.weather[type], conf = SS.clamp(num(fc.confidence) || 0.8, 0, 1);
    var forecast = h('section', { class: 'panel prep-forecast prep-wx--' + type + ' prep-in', style: '--i:1' },
      h('div', { class: 'prep-forecast-ico', html: SS.icon(wx.icon) }),
      h('div', { class: 'prep-forecast-main' },
        h('span', { class: 'label' }, 'Today\'s forecast'),
        h('div', { class: 'prep-forecast-row' },
          h('strong', { class: 'display prep-forecast-name' }, wx.name),
          h('span', { class: 'display num prep-forecast-temp' }, SS.fmtTemp(num(fc.temp) || wx.temp[0])),
          h('span', { class: 'chip prep-forecast-sure' }, 'about ' + Math.round(conf * 100) + '% sure')),
        h('p', { class: 'prep-forecast-note' }, WX_NOTE[type] + (conf < 0.65 ? ' The forecast is shaky, so keep a little cash back.' : ''))));
    var ev = st.event, news = !ev ? null : h('section', { class: 'panel prep-news prep-in', style: '--i:2' },
      h('div', { class: 'prep-news-ico', html: SS.icon(ev.icon || 'newspaper') }),
      h('div', { class: 'prep-news-main' }, h('span', { class: 'label' }, 'Today\'s news'), h('strong', { class: 'prep-news-title' }, ev.title || 'Something is up'), h('p', { class: 'prep-news-desc' }, ev.desc || '')));

    /* market */
    prep.cartTotal = h('span', { class: 'chip chip--lemon num prep-cart-total' });
    var items = h('div', { class: 'panel prep-items' });
    D.itemOrder.forEach(function (id) {
      var it = D.items[id], row = {}, price = num(st.market && st.market[id]) || it.base, ratio = price / it.base;
      row.price = price;
      row.stepper = SS.stepper({ value: num(st.cart && st.cart[id]), min: 0, max: 99, step: 1, label: 'packs of ' + it.name.toLowerCase(),
        onChange: function (v) { if (S && S.setCart) S.setCart(id, v); patchPrep(); } });
      row.stock = h('b', { class: 'num' });
      row.add = h('span', { class: 'num prep-item-add' });
      row.sub = h('span', { class: 'num prep-item-sub' });
      var chip = ratio <= 0.88 ? h('span', { class: 'chip chip--good prep-item-chip', title: Math.round((1 - ratio) * 100) + '% under the usual price' }, 'Cheap')
        : ratio >= 1.18 ? h('span', { class: 'chip chip--bad prep-item-chip', title: Math.round((ratio - 1) * 100) + '% over the usual price' }, 'Pricey') : null;
      row.el = h('div', { class: 'prep-item' },
        h('div', { class: 'prep-item-info' },
          h('div', { class: 'prep-item-top' }, h('span', { class: 'prep-item-ico', html: SS.icon(it.icon) }), h('strong', { class: 'prep-item-name' }, it.name), chip),
          h('div', { class: 'prep-item-price' }, h('b', { class: 'num' }, money(price)), ' for ' + it.pack + ' ' + plural(it.pack, it.unit)),
          h('div', { class: 'prep-item-stock' }, 'In the pantry ', row.stock, ' ', row.add)),
        h('div', { class: 'prep-item-buy' }, row.stepper, row.sub));
      prep.items[id] = row;
      items.append(row.el);
    });
    items.classList.add('prep-in');

    /* recipe */
    prep.glass = buildGlass();
    var recRows = h('div', { class: 'prep-rec-rows' });
    ['lemons', 'sugar', 'ice'].forEach(function (key) {
      var d = D.recipe[key];
      var stepper = SS.stepper({ value: num(st.recipe && st.recipe[key]), min: d.min, max: d.max, step: d.step, label: d.label.toLowerCase() + ' ' + d.per,
        onChange: function (v) { if (S && S.setRecipe) S.setRecipe(key, v); patchPrep(); } });
      prep.rec[key] = stepper;
      recRows.append(h('div', { class: 'prep-rec-row' },
        h('span', { class: 'prep-rec-ico', html: SS.icon(D.items[key].icon) }),
        h('div', { class: 'prep-rec-text' }, h('strong', null, d.label), h('span', { class: 'prep-rec-per' }, d.per)),
        stepper));
    });
    prep.flavors = h('div', { class: 'prep-flavors', role: 'group', 'aria-label': 'Flavor', hidden: true });
    var last = st.lastResult, top = last && SAID[last.topFeedback] ? last.topFeedback : null, priceHint = top === 'pricey' || top === 'cheap';
    function hint() {
      return h('div', { class: 'prep-hint' }, I(top === 'great' ? 'faceHappy' : 'info'),
        h('p', null, h('strong', null, 'Yesterday people said: ' + SAID[top] + '.'), last.advice ? ' ' + last.advice : ''));
    }
    var recBox = h('div', { class: 'panel prep-rec prep-in' }, prep.glass, recRows);

    /* price */
    prep.price = SS.stepper({ value: num(st.price) || D.price.start, min: D.price.min, max: D.price.max, step: D.price.step, fmt: money, label: 'price per cup',
      onChange: function (v) { if (S && S.setPrice) S.setPrice(v); patchPrep(); } });
    prep.price.classList.add('prep-price-stepper');
    prep.cpc = h('b', { class: 'num' }); prep.ppc = h('b', { class: 'num' });
    var price = h('section', { class: 'prep-sec prep-price prep-in', style: '--i:3', 'data-tut': 'price' }, secHead('Price Per Cup', 'tag'),
      h('div', { class: 'panel prep-price-box' }, prep.price,
        h('dl', { class: 'prep-price-stats' },
          h('div', null, h('dt', null, 'Costs you'), h('dd', null, prep.cpc, ' a cup')),
          h('div', null, h('dt', null, 'You keep'), h('dd', null, prep.ppc, ' a cup')))),
      top && priceHint ? hint() : null);

    /* summary */
    prep.cups = h('strong', { class: 'display num prep-sum-n' }, '0');
    prep.cupsWord = h('strong', null, 'cups you can make');
    prep.limit = h('span', { class: 'prep-sum-limit' });
    prep.sumCost = h('dd', { class: 'num' }); prep.sumRentL = h('dt'); prep.sumRent = h('dd', { class: 'num' }); prep.sumLeft = h('dd', { class: 'num' });
    prep.sumTruckL = h('dt'); prep.sumTruck = h('dd', { class: 'num' }); prep.sumTruckRow = h('div', { hidden: true }, prep.sumTruckL, prep.sumTruck);
    prep.boosts = h('div', { class: 'prep-boosts', role: 'list', 'aria-label': 'Boosts working for you today', hidden: true });
    var sum = h('section', { class: 'well prep-sum prep-in', style: '--i:4' },
      h('div', { class: 'prep-sum-cups' }, h('span', { class: 'prep-sum-ico', html: SS.icon('pitcher') }), prep.cups, h('div', { class: 'prep-sum-text' }, prep.cupsWord, prep.limit)),
      h('dl', { class: 'prep-sum-rows' },
        h('div', null, h('dt', null, 'Shopping'), prep.sumCost),
        h('div', null, prep.sumRentL, prep.sumRent),
        prep.sumTruckRow,
        h('div', { class: 'prep-sum-total' }, h('dt', null, 'Cash left after'), prep.sumLeft)),
      prep.boosts);

    /* the phone: four apps and the Home screen. On day 1 with a cart that can open the stand the coach leaves Market and Recipe Book alone */
    var info0 = S && S.prepInfo ? safe('prepInfo', S.prepInfo) : null, ready = st.day === 1 && info0 && info0.canStart;
    buildApp('market', 'Market', type, '', ready ? null : 'market', prep.cartTotal, [items]);
    buildApp('news', 'News', type, ev ? '1 new story' : 'Nothing new', null, null, [news || h('section', { class: 'panel prep-news prep-news--none prep-in' },
      h('div', { class: 'prep-news-main' }, h('strong', { class: 'prep-news-title' }, 'No news today'), h('p', { class: 'prep-news-desc' }, 'A quiet morning on the street.')))]);
    buildApp('weather', 'Weather', type, wx.name + ' ' + SS.fmtTemp(num(fc.temp) || wx.temp[0]), null, null, [forecast]);
    buildApp('recipe', 'Recipe Book', type, '', ready ? null : 'recipe', null, [recBox, prep.flavors, top && !priceHint ? hint() : null]);
    prep.apps.news.badge.hidden = !ev;
    var grid = h('div', { class: 'prep-icons prep-in', style: '--i:1', role: 'group', 'aria-label': 'Apps' });
    ['market', 'news', 'weather', 'recipe'].forEach(function (id) { grid.append(prep.apps[id].ico); });
    prep.truck = safe('truck card', truckPrepSlot);
    prep.home = h('div', { class: 'prep-home' }, head, grid,
      ready ? h('p', { class: 'prep-ready prep-in', style: '--i:2' }, I('check', 'prep-more-ico'), h('span', null, h('b', null, 'Shopping and recipe: ready'), ' (open Market or Recipe Book to change)')) : null,
      prep.truck ? prep.truck.el : null, price, sum);
    var phone = h('div', { class: 'prep', onkeydown: function (e) { if (e.key === 'Escape' && prep && prep.app) { e.preventDefault(); e.stopPropagation(); showApp(''); } } }, prep.home);
    ['market', 'news', 'weather', 'recipe'].forEach(function (id) { phone.append(prep.apps[id].el); });
    body.append(phone);
    showApp('', true);
    if (body.parentNode) body.parentNode.classList.add('prep-phone');

    /* footer */
    prep.reasonText = h('span', { class: 'prep-reason-text' });
    prep.reasonIco = h('span', { class: 'prep-reason-ico' });
    // broke at a spot with rent: one tap moves the stand to the free spot the sim names
    prep.move = h('button', { class: 'btn btn--go btn--sm prep-move', type: 'button', hidden: true, onclick: function () {
      var r = S && S.setLocation && prep.moveTo ? safe('setLocation', function () { return S.setLocation(prep.moveTo); }) : null;
      if (r && r.ok) { SS.sfx('click'); setTimeout(function () { if (!prep.go.disabled) prep.go.focus(); }, 0); }   // the button hides itself: keep focus on the card
      else if (r && SS.UI && SS.UI.toast) SS.UI.toast(r.reason, 'bad', 'warning');
    } }, I('locStreet'), prep.moveText = h('span'));
    prep.reason = h('p', { class: 'prep-reason', role: 'status' }, prep.reasonIco, prep.reasonText, prep.move);
    prep.go = h('button', { class: 'btn btn--go btn--lg prep-go', type: 'button', 'data-tut': 'open', onclick: function () {
      var r = S && S.startDay ? S.startDay() : null;
      if (r && r.ok === false && prep) { SS.sfx('error'); patchPrep(); prep.reason.classList.add('is-bad'); restart(prep.reason, 'prep-shake'); }
    } }, h('span', { class: 'prep-go-long' }, 'Open for business'), h('span', { class: 'prep-go-short' }, 'Open!'));
    prep.deals = navBtn('dealer', 'Deals', 'dealer');
    prep.deals.classList.add('prep-deals');
    prep.deals.setAttribute('data-tut', 'deals');
    prep.deals.hidden = true;
    prep.deals.append(h('i', { class: 'prep-deals-badge', 'aria-hidden': 'true' }));
    prep.shop = navBtn('shop', 'Shop', 'shop');
    prep.shop.setAttribute('data-tut', 'shop');
    prep.foot = h('div', { class: 'prep-foot' }, h('div', { class: 'prep-foot-in' }, prep.reason,
      h('div', { class: 'prep-foot-row' }, prep.shop, navBtn('map', 'Map', 'map'), navBtn('custom', 'Style', 'brush'), prep.deals, prep.go)));
    foot.append(prep.foot);

    patchPrep();
    prep.live = true;                                       // from here on, Dex's button arrives with a flourish
    dexLate(prep);                                          // in case his 'ready' never comes
    showSheet('dock');
  }

  /** look again every 500 ms until his 'ready' or DEX_WAIT has run on the scene's clock */
  function dexLate(p) { setTimeout(function () { if (prep !== p) return; if (dexSetUp()) onChange(); else dexLate(p); }, 500); }

  function renderFlavors(st) {
    var owned = D.flavors.filter(function (f) { return st.flavors && st.flavors.indexOf(f.id) >= 0; });
    var key = owned.map(function (f) { return f.id; }).join(',') + '|' + st.flavor;
    if (key === prep.flavorKey) return;
    prep.flavorKey = key;
    prep.flavors.textContent = '';
    prep.flavors.hidden = owned.length < 2;
    if (owned.length < 2) return;
    prep.flavors.append(h('span', { class: 'label prep-flavors-l' }, 'Flavor'));
    owned.forEach(function (f) {
      var on = f.id === st.flavor;
      prep.flavors.append(h('button', { class: 'prep-flavor' + (on ? ' is-on' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false',
        onclick: function () { var S = sim(); SS.sfx('click'); if (S && S.setFlavor) S.setFlavor(f.id); patchPrep(); } },
        tinted('drink', f.color, 'prep-flavor-ico'), f.name));
    });
  }

  function patchPrep() {
    var st = SS.state, S = sim();
    if (!prep || !st || st.phase !== 'prep' || !st.market) return;
    var info = (S && S.prepInfo && safe('prepInfo', S.prepInfo)) ||
      { cost: 0, cashAfter: num(st.cash), rent: 0, stockAfter: {}, maxCups: 0, limiting: 'lemons', costPerCup: 0, canStart: false, reason: 'The stand is not ready yet.' };
    var loc = D.byId(D.locations, st.location) || D.locations[0];

    if (prep.locKey !== loc.id) {
      prep.locKey = loc.id;
      prep.loc.textContent = '';
      prep.loc.append(I('loc' + loc.id.charAt(0).toUpperCase() + loc.id.slice(1)), h('span', null, loc.name));
    }

    D.itemOrder.forEach(function (id) {
      // the stand's budget: the truck's rent is not held back, the summary says when the cart leaves it parked
      var row = prep.items[id], it = D.items[id], cart = num(st.cart[id]), more = Math.floor((info.cashAfter + (info.truckShut ? 0 : num(info.truckRent)) + 1e-6) / row.price);
      var max = SS.clamp(cart + more, cart, 99);
      row.stepper.set(cart, max);
      txt(row.stock, int(Math.floor(num(st.stock[id]) + 1e-9)));
      txt(row.add, cart > 0 ? '+' + int(cart * it.pack) : '');
      var broke = max <= cart && cart < 99;
      txt(row.sub, cart > 0 ? int(cart) + ' ' + plural(cart, 'pack') + ' · ' + money(cart * row.price) : broke ? 'Not enough cash' : 'packs to buy');
      cls(row.sub, 'is-on', cart > 0);
      cls(row.sub, 'is-broke', broke && cart === 0);
      cls(row.el, 'is-in-cart', cart > 0);
    });
    txt(prep.cartTotal, info.cost > 0 ? 'Cart ' + money(info.cost) : 'Cart is empty');
    txt(prep.apps.market.sub, info.cost > 0 ? 'Cart ' + money(info.cost) : 'Cart is empty');
    cls(prep.cartTotal, 'chip--lemon', info.cost > 0);

    ['lemons', 'sugar', 'ice'].forEach(function (key) { if (prep.rec[key].get() !== st.recipe[key]) prep.rec[key].set(num(st.recipe[key])); });
    var flavor = D.byId(D.flavors, st.flavor) || D.flavors[0];
    prep.glass.update(st.recipe, flavor);
    txt(prep.apps.recipe.sub, flavor.name);
    renderFlavors(st);

    if (Math.abs(prep.price.get() - st.price) > 1e-9) prep.price.set(num(st.price));
    var keep = Math.round((st.price - info.costPerCup) * 100) / 100;
    txt(prep.cpc, money(info.costPerCup));
    txt(prep.ppc, money(keep));
    cls(prep.ppc, 'good', keep > 0); cls(prep.ppc, 'bad', keep <= 0);

    var item = D.items[info.limiting] || D.items.lemons;
    SS.countTo(prep.cups, info.maxCups, { fmt: int, ms: 260, from: 0 });
    txt(prep.cupsWord, plural(info.maxCups, 'cup') + ' you can make');
    txt(prep.limit, info.maxCups > 0 ? RUNS_OUT[info.limiting] || '' : 'You need ' + item.name.toLowerCase() + ' first');
    cls(prep.cups, 'is-zero', info.maxCups < 1);
    txt(prep.sumCost, info.cost > 0 ? '-' + money(info.cost) : money(0));
    txt(prep.sumRentL, 'Rent at ' + loc.name);
    txt(prep.sumRent, info.rent > 0 ? '-' + money(info.rent) : 'Free');
    prep.sumTruckRow.hidden = !(num(info.truckRent) > 0);
    txt(prep.sumTruckL, 'Truck rent in ' + (info.truckCity || 'town'));
    txt(prep.sumTruck, info.truckShut ? 'Short: it stays shut' : '-' + money(num(info.truckRent)));
    cls(prep.sumTruck, 'bad', !!info.truckShut);
    txt(prep.sumLeft, money(info.cashAfter));
    cls(prep.sumLeft, 'bad', info.cashAfter < -0.004);

    prep.go.disabled = !info.canStart;
    // an empty cart is where every morning starts, not a mistake: a calm nudge. Red is kept for an Open press that fails.
    // "none" only when stock is the one thing missing: short on rent or an over-budget cart keeps the sim's own words (e.g. "set up on Maple Street")
    var why = info.reason || 'Not ready yet.', ly = st.lastResult;
    var ok = !!info.canStart, none = !ok && info.maxCups < 1 && info.cashAfter > -0.005 && why.indexOf('it is free') < 0;   // broke after rent: the sim names the free spot
    var want = ok && ly && ly.day === st.day - 1 ? Math.round(num(ly.cups) + num(ly.people && ly.people.soldout)) : 0;   // yesterday's cups plus sold-out turn-aways
    // judged against today's forecast and spot, so a stormy morning after a sunny day never asks for more stock
    var k = want > 0 ? Math.min(1, pull((st.forecast || {}).type, st.location) / pull(ly.weather && ly.weather.type, ly.location)) : 0;
    var low = want > 0 && info.maxCups < 0.8 * want * k;
    var msg = none ? 'Add ' + item.name.toLowerCase() + ' to your cart to open.' + (why.indexOf('Cancelling') >= 0 ? why.slice(why.indexOf('Cancelling')) : '')   // keep sim's truck fuel hint
      : !ok ? why
      : low ? 'Only ' + int(info.maxCups) + ' ' + plural(info.maxCups, 'cup') + '. About ' + int(want) + ' people wanted one yesterday, so you may sell out early.'
      : int(info.maxCups) + ' ' + plural(info.maxCups, 'cup') + ' ready to sell at ' + money(st.price) + ' each.';
    var ico = none ? item.icon : ok && !low ? 'check' : 'warning';
    if (prep.reasonKey !== ico) { prep.reasonKey = ico; prep.reasonIco.innerHTML = SS.icon(ico); }
    if (prep.reasonText._t !== msg) cls(prep.reason, 'is-bad', false);
    txt(prep.reasonText, msg);
    var mv = !ok && info.move && info.move !== st.location ? D.byId(D.locations, info.move) : null;
    prep.moveTo = mv ? mv.id : ''; prep.move.hidden = !mv;
    if (mv) txt(prep.moveText, 'Move to ' + mv.name);
    cls(prep.reason, 'is-ok', ok && !low);
    cls(prep.reason, 'is-warn', low || (!ok && !none));
    patchPrepDex(st);
    shopGlow(prep.shop);
    if (prep.truck) safe('truck card', prep.truck.refresh);
  }

  /** how many buyers a spot draws in that weather, relative (the sim's crowd scales with traffic, and buying with thirst) */
  function pull(wx, loc) { var w = D.weather[wx], l = D.byId(D.locations, loc); return w && l ? w.traffic * w.thirst * l.traffic : 0; }

  /** the Deals button (with a badge while a limited edition is unsold) and today's boost chips */
  function patchPrepDex(st) {
    var d = dex(), here = !!(d && d.present), lim = hasLimited(d), show = here && (!prep.deals.hidden || dexSetUp());   // once in, it stays in
    if (prep.deals.hidden === show) {
      prep.deals.hidden = !show;
      if (show && prep.live) dealsArrive(prep.deals);
    }
    cls(prep.deals, 'has-limited', lim);
    prep.deals.setAttribute('aria-label', lim ? 'Dex\'s deals. A limited edition is in today' : 'Dex\'s deals');
    cls(prep.foot, 'has-deals', here);
    var act = ((d && d.active) || st.boosts || []).filter(boostDef), key = act.join(',');
    if (prep.boostKey === key) return;
    prep.boostKey = key;
    prep.boosts.textContent = '';
    prep.boosts.hidden = !act.length;
    act.forEach(function (id) {
      var b = boostDef(id);
      prep.boosts.append(h('span', { class: 'chip prep-boost', role: 'listitem', title: b.desc }, boostDot(b), h('span', null, b.name + ' · today')));
    });
  }
  /** Dex is set up: his button springs into the footer with a glow ring (CSS) and a few twinkles on the FX layer */
  function dealsArrive(b) {
    restart(b, 'is-arriving');
    setTimeout(function () { b.classList.remove('is-arriving'); }, 1500);
    if (SS.reduced()) return;
    setTimeout(function () { if (b.isConnected && !b.hidden && !document.querySelector('#modal-root > *')) burstAt(b, 'twinkle', 9, 1.5); }, 330);
  }

  K.buildPrep = buildPrep;
  K.patchPrep = patchPrep;
  K.prepIs = function (st) { return !!prep && prep.st === st && prep.day === st.day; };
  K.dropPrep = function () { prep = null; if (K.body && K.body.parentNode) K.body.parentNode.classList.remove('prep-phone'); };
})();
