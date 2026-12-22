/* Squeeze Street — core.js
 * Namespace, event bus, helpers, data tables and the state shape.
 * THIS FILE IS THE CONTRACT every other module builds against.
 * Classic script (no ES modules) so the game runs from file:// and loads in node for tests.
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var SS = (root.SS = root.SS || {});

  SS.VERSION = '1.0.0';
  SS.CURRENCY = '$';
  SS.SAVE_KEY = 'squeeze-street-save-v1';

  /* ------------------------------------------------------------------ *
   * World geometry (world units; the renderer maps them to pixels)
   * x grows to the right. "lane" is depth on the sidewalk: 0 = back (by the
   * buildings), 1 = front (by the curb, nearest the camera).
   * ------------------------------------------------------------------ */
  SS.W = {
    STAND_X: 500,        // centre of the stand counter
    STAND_W: 180,        // counter width (410..590)
    STAND_LANE: 0.3,     // depth of the stand's base; lower lanes pass behind it
    SERVE_X: 372,        // where the customer being served stands (queue slot 0)
    QUEUE_GAP: 44,       // slot i stands at SERVE_X - i * QUEUE_GAP
    QUEUE_LANE: 0.55,    // everyone in line stands on this lane
    SIDEWALK_H: 90,      // depth of the walkable band, world units
    CHAR_H: 110,         // an adult is about this tall, world units
    // Passers-by keep to these lanes so nobody walks through the line:
    PASS_LANES: [[0.04, 0.2], [0.72, 1.0]],
    // Dex the Dealer stands here, beside the stand, between the back lanes and the line
    DEALER_X: 735,
    DEALER_LANE: 0.3
  };

  /* Regulars ----------------------------------------------------------
   * A regular's loyalty multiplier from their streak (happy visits in a row).
   * Shared so the sim, the art and the screens always show the same number. */
  SS.LOYALTY = { step: 0.1, max: 2 };        // x1.1 per happy visit in a row, topping out at x2.0 (a 10-visit streak)
  // The multiplier is a bonus paid on top of the price; it does not raise the most a regular will pay per cup.
  SS.loyaltyMult = function (streak) {
    return Math.min(SS.LOYALTY.max, 1 + SS.LOYALTY.step * Math.max(0, Math.floor(Number(streak) || 0)));
  };
  /** "x1.4" style label for a multiplier */
  SS.fmtMult = function (m) { return 'x' + (Math.round((Number(m) || 1) * 10) / 10).toFixed(1); };

  /* Sim time ---------------------------------------------------------- */
  SS.DAY_LENGTH = 75;    // seconds of sim time in one business day (speed 1x)
  SS.OPEN_HOUR = 9;
  SS.CLOSE_HOUR = 18;
  /** "9:00 AM" style clock label for day progress t in 0..1 */
  SS.clockText = function (t) {
    var mins = Math.round((SS.OPEN_HOUR + (SS.CLOSE_HOUR - SS.OPEN_HOUR) * SS.clamp(t, 0, 1)) * 60 / 5) * 5;
    var h = Math.floor(mins / 60), m = mins % 60;
    return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM' : ' PM');
  };

  /* ------------------------------------------------------------------ *
   * Math helpers
   * ------------------------------------------------------------------ */
  SS.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  SS.lerp = function (a, b, t) { return a + (b - a) * t; };
  SS.remap = function (v, a, b, c, d) { return c + (d - c) * SS.clamp((v - a) / (b - a), 0, 1); };
  SS.smooth = function (t) { t = SS.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  /** frame-rate independent approach: value moves toward target */
  SS.damp = function (v, target, rate, dt) { return SS.lerp(v, target, 1 - Math.exp(-rate * dt)); };
  SS.ease = {
    inCubic: function (t) { return t * t * t; },
    outCubic: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOutCubic: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    outQuint: function (t) { return 1 - Math.pow(1 - t, 5); },
    inOutSine: function (t) { return -(Math.cos(Math.PI * t) - 1) / 2; },
    outBack: function (t) { var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    outElastic: function (t) {
      if (t === 0 || t === 1) return t;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1;
    },
    outBounce: function (t) {
      var n = 7.5625, d = 2.75;
      if (t < 1 / d) return n * t * t;
      if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
      if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
      return n * (t -= 2.625 / d) * t + 0.984375;
    }
  };
  /** deterministic 0..1 hash of an integer (visual variety that never flickers) */
  SS.hash = function (n) {
    n = (n | 0) + 0x6D2B79F5 | 0;
    var t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** seeded PRNG: const rnd = SS.mulberry32(seed); rnd() -> 0..1 */
  SS.mulberry32 = function (a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /** Shared lighting curve so every art layer agrees on when it is dark.
   *  dayT is cyclic 0..1.6 (0 sunrise, 0.5 noon, 1.0 sunset, 1.3 deep night).
   *  -> { night: 0..1 (lamps and windows switch on above ~0.3),
   *       warm: 0..1 (golden-hour glow, peaks at sunrise and sunset),
   *       sun: 0..1 (sun height, 0 below the horizon) } */
  SS.light = function (dayT) {
    var d = ((dayT % 1.6) + 1.6) % 1.6, night, warm;
    if (d < 0.06) night = SS.lerp(0.35, 0, SS.smooth(d / 0.06));
    else if (d < 0.96) night = 0;
    else if (d < 1.3) night = SS.smooth((d - 0.96) / 0.34);
    else if (d < 1.5) night = 1;
    else night = SS.lerp(1, 0.35, SS.smooth((d - 1.5) / 0.1));
    var set = Math.max(0, 1 - Math.abs(d - 1.0) / 0.24), rise = Math.max(0, 1 - Math.min(d, 1.6 - d) / 0.13);
    warm = Math.max(SS.smooth(set), 0.8 * SS.smooth(rise));
    return { night: night, warm: warm, sun: d <= 1 ? Math.sin(Math.PI * d) : 0 };
  };

  /* ------------------------------------------------------------------ *
   * ART DIRECTION CONTRACT: one look for the whole game. Every art, UI and sound module follows it.
   * The identity (keep it, level it up): a sunny sticker-book cartoon. Chunky navy ink outlines, flat bright fills with ONE soft
   * highlight and ONE soft shade per form, rounded friendly shapes, lemon yellow as the hero colour, Squeezy the lemon mascot
   * as the brand's face. Nothing photoreal, no thin grey lines, no pure black, no unoutlined floating shapes.
   *
   * COLOUR: SS.ART.pal is the palette (the same values as the CSS tokens in css/base.css). New colours are tints or shades of
   *   these made with SS.ART.tint / shade / mix, so every screen and scene stays in one family. Skin and hair tables stay varied.
   * LINE: SS.ART.ink for every outline. Weight at scale 1: 3 px for characters, props and UI cards, 2.5 px for small details,
   *   4 px for hero objects (the stand, the truck, the mascot). Round caps and joins. Outlines scale with the object.
   * LIGHT: by day the sun is up and to the LEFT: highlights sit top-left, shades bottom-right, on every object and character.
   *   SS.light(dayT) says how dark it is; at night (night > 0.3) lamps, windows, the stand and vehicles glow warm and the
   *   scene takes a cool blue grade. Golden hour (warm > 0.4) warms highlights. All layers use SS.light, never their own clock.
   * SHADOW: everything that stands on the ground has a contact shadow: SS.ART.shadow(ctx, x, y, w, env) (a soft flat ellipse,
   *   stretched and faded by the sun's height, gone in rain's flat light, replaced by lamp pools at night). No hard black blobs.
   * MATERIALS: wood shows grain lines, glass a diagonal glint, metal a bright rim, fabric a fold or two, liquid a meniscus and
   *   bubbles, wet ground (rain) mirrors lights and colours as soft vertical smears. Each material is drawn the same way
   *   everywhere (the stand's wood = a bench's wood = a cart's wood).
   * MOTION: nothing snaps and nothing slides stiffly. Use SS.ease and SS.damp. Characters: weight shift, arm swing opposite the
   *   legs, a head bob, hair and props that follow through a beat late, an anticipation before a jump or a pour, squash and
   *   stretch up to ~12%. Idle things breathe (2-4 s loops, offset by SS.hash so a crowd never moves in sync).
   *   SS.ART.time: ui 0.12 s (press), base 0.22 s (most transitions), slow 0.42 s (screens, big reveals), with ease-out entrances
   *   and ease-in exits. #game.reduced / env.reduced: no loops, shakes or parallax; state changes cross-fade or cut.
   * FEEDBACK: every tap answers within one frame (press squash + sound). Rewards build: anticipation, a burst, coins or stars
   *   flying to where they count, then a settle. Small wins small, big wins big; never two full-screen celebrations at once.
   * SOUND: one family too: soft mallets, plucks, pops and whistles, no harsh noise; every UI action and every reward has a sound,
   *   scaled like the visuals; nothing clips or stacks into a wall when many things happen in one frame.
   * UI: sticker cards (paper fill, 3 px ink border, hard ink drop shadow, 12-16 px radius), one primary action per card in
   *   green or lemon, generous touch targets (44 px+), text never under 12 px, numbers in the tabular face, and the same
   *   component for the same job on every screen. On a phone only one banner or toast shows at a time.
   * PERFORMANCE BUDGET (measure with the probe in tools/play.js: N x { SS.Sim.update(1/60); SS.Render.frame(1/60) } in headless
   *   Chrome, software rendering): a busy sunny day stays under 4 ms a frame at 1280x720@1x and 6 ms at 390x844@2x; rain, the
   *   parade, the carnival at night and any celebration stay under 8 ms and 12 ms. Baseline before this overhaul: sunny 2.7 / 3.6,
   *   rain on a phone 55 (!), parade 22 / 35 (!). Rules: paint static or slow-changing art once into offscreen canvases (keyed by
   *   look, size bucket and light bucket) and blit; no createLinearGradient/createRadialGradient, shadowBlur, getImageData or
   *   text measuring inside per-frame loops; pool particles with hard caps; skip what is off screen or covered.
   * SAVES: looks are seeded. A saved regular must keep their face, hair and clothes: the meaning of every existing SS.hash index
   *   in a look never changes; new variety comes from new indices. No save field changes for art.
   * ------------------------------------------------------------------ */
  SS.ART = (function () {
    function rgb(hex) { var n = parseInt(String(hex).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    function hex(r, g, b) { return '#' + ((1 << 24) + (Math.round(r) << 16) + (Math.round(g) << 8) + Math.round(b)).toString(16).slice(1); }
    var memo = {}, deep = {};
    /** a blend of two #rrggbb colours, t 0..1 (memoised: safe to call per frame) */
    function mix(a, b, t) {
      var k = a + b + (Math.round(SS.clamp(t, 0, 1) * 64) / 64), v = memo[k];
      if (v) return v;
      var x = rgb(a), y = rgb(b); t = Math.round(SS.clamp(t, 0, 1) * 64) / 64;
      return (memo[k] = hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t));
    }
    var pal = {
      ink: '#1b1f3b', inkSoft: '#5a5f85', inkFaint: '#c9cde6', paper: '#ffffff', paper2: '#f1f4ff',
      lemon: '#ffd83d', lemonDeep: '#f2ae00', lemonPale: '#fff4b8', leaf: '#35c977', leafDeep: '#1c9655',
      coral: '#ff6257', coralDeep: '#d83a30', berry: '#ff5d8f', sky: '#4cc3f0', skyDeep: '#2487d1', grape: '#7a5cff',
      night: '#131a3a', gold: '#f2c230', goldDeep: '#b07a00', goldPale: '#fff3c4', royal: '#4b2378',
      wood: '#c98f55', woodDeep: '#96633a', stone: '#cfd6c4', asphalt: '#4a4f66', warmLight: '#ffd27a', coolShade: '#2a3566'
    };
    return {
      pal: pal, ink: pal.ink,
      line: { detail: 2.5, base: 3, hero: 4 },
      time: { ui: 0.12, base: 0.22, slow: 0.42 },
      mix: mix,
      /** lighter (toward white) / darker (the same hue, deepened a touch cool: yellow shades to amber, never to olive), amt 0..1 */
      tint: function (c, amt) { return mix(c, '#ffffff', amt); },
      shade: function (c, amt) { var d = deep[c]; if (!d) { var x = rgb(c); d = deep[c] = hex(x[0] * 0.5, x[1] * 0.46, x[2] * 0.6); } return mix(c, d, amt); },
      /** 'rgba(r,g,b,a)' of a #rrggbb colour */
      alpha: function (c, a) { var x = rgb(c); return 'rgba(' + x[0] + ',' + x[1] + ',' + x[2] + ',' + a + ')'; },
      /** the contact shadow under anything standing on the ground: x, y = where it touches (screen px), w = its width.
       *  env = SS.env (dayT and weather decide the stretch and strength). Cheap: one ellipse fill, no blur. */
      shadow: function (ctx, x, y, w, env) {
        var L = SS.light(env ? env.dayT : 0.5), wet = env && env.weather ? (env.weather.wet || 0) : 0;
        var a = (0.2 - 0.08 * L.night) * (1 - 0.6 * wet), lean = (1 - L.sun) * 0.35 * (1 - L.night);
        if (a <= 0.01) return;
        ctx.save();
        ctx.fillStyle = 'rgba(27,31,59,' + a.toFixed(3) + ')';
        ctx.beginPath(); ctx.ellipse(x + w * lean * 0.5, y, w * (0.5 + lean * 0.3), Math.max(2, w * 0.13), 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    };
  })();

  /* Formatting -------------------------------------------------------- */
  SS.fmtMoney = function (n) {
    n = Number(n) || 0;
    var neg = n < -0.004, a = Math.abs(n);
    var s = a.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + SS.CURRENCY + s;
  };
  SS.fmtInt = function (n) { return Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  SS.fmtTemp = function (c) { return Math.round(c) + '°C'; };

  /* ------------------------------------------------------------------ *
   * Event bus. Handlers are isolated: one throwing never breaks the rest.
   * ------------------------------------------------------------------ */
  var handlers = {};
  SS.on = function (evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); return fn; };
  SS.off = function (evt, fn) { var l = handlers[evt]; if (l) { var i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } };
  SS.emit = function (evt, payload) {
    var l = handlers[evt];
    if (!l) return;
    l = l.slice();
    for (var i = 0; i < l.length; i++) {
      try { l[i](payload); } catch (e) { if (root.console) console.error('[SS] handler for "' + evt + '" threw', e); }
    }
  };

  /* Bus events (payloads) ----------------------------------------------
   * Sim -> everyone
   *   'phase'            {from, to}            to: 'title'|'prep'|'day'|'results'
   *   'day:start'        {day, weather, event}
   *   'day:end'          {result}              result is a DayResult (see below)
   *   'customer:spawn'   {c}
   *   'customer:join'    {c}                   joined the line
   *   'customer:balk'    {c, reason}           'pricey'|'wait'|'soldout'  (walked on without buying)
   *   'customer:quit'    {c}                   ran out of patience in line
   *   'pour'             {c, duration}         vendor starts pouring for c
   *   'sale'             {c, price, qty, x, lane}
   *   'review'           {c, text, mood, kind} mood -1..1, kind = feedback key
   *   'tip:drop'         {tip}                 tip = {id, x, lane, amount, ttl}
   *   'tip:collect'      {tip, auto}
   *   'brew:start'       {duration}
   *   'brew:done'        {cups}
   *   'brew:tap'         {}                    player tapped the stand to squeeze faster
   *   'soldout'          {missing}             'lemons'|'sugar'|'ice'|'cups'
   *   'bell'             {}
   *   'weather:change'   {type, temp}
   *   'event:trigger'    {id, title, desc, icon}   mid-day surprise or morning news
   *   'cash'             {amount, delta, reason}   reason: 'sale'|'tip'|'loyalty'|'milestone'|'loan' (money in)
   *                                            'supplies'|'flavor'|'upgrade'|'location'|'dealer' (money out)
   *   'reputation'       {value, delta}
   *   'milestone'        {id, title, reward}
   *   'win'              {}                    final milestone reached
   *   'upgrade:buy'      {id, level}
   *   'flavor:buy'       {id}        'flavor:set' {id}
   *   'location:unlock'  {id}        'location:set' {id}
   *   'cart'  'recipe'  'price'      {}        prep values changed (re-read state)
   *   'settings'         {key, value}
   *   'toast'            {text, kind, icon}    kind: 'info'|'good'|'bad'
   *   'save'             {}
   *   -- regulars --
   *   'regular:new'      {regular, c}          a happy customer decided to come back (c = that customer)
   *   'regular:visit'    {regular, c}          a regular has turned up today and is walking in
   *   'regular:streak'   {regular, c, streak, mult}   served and happy: streak went up (streak/mult are the NEW values)
   *   'regular:broken'   {regular, c, reason, shielded}   reason: 'taste'|'pricey'|'slow'|'wait'|'soldout'|'quit'
   *                                            shielded true = a Streak Shield boost saved it (streak unchanged)
   *   'regular:lost'     {regular}             two bad visits in a row: they stopped coming
   *   'loyalty'          {c, amount, mult}     a regular paid a loyalty bonus on top of the price
   *   -- Dex the Dealer --
   *   'dealer:buy'       {id, kind, cost}      kind 'boost' | 'limited'
   *   'boost:on'         {id}                  a boost became active (bought, or carried into the day)
   * Actors -> everyone (Dex's show; purely visual, the sim never listens)
   *   'dealer:setup'     {step, i?, quiet?}    Dex setting up / packing up in the scene, in this order:
   *       'arrive'  he starts rolling his trunk in from off the right edge (morning prep on a day he visits)
   *       'park'    he reaches his spot and kicks the wheel brake
   *       'open'    the trunk lid swings open
   *       'bottle'  one bottle pops up onto the display, i = 0.. in offer order
   *       'sign'    the pole shoots up and the DEX'S DEALS sign drops in on its chains
   *       'ready'   fully set up: tappable, Deals button may show, banners and tips may run
   *       'leave'   closing time: he packs up and rolls off to the right (in the day's last seconds; at 'results' if he could not)
   *       'gone'    off screen
   *     Reduced motion goes from 'arrive' straight to 'ready' in the same frame. 'ready' listeners already see dealerReady()
   *     true and his parked dealerPos(). quiet: true = he snapped in or out with no show (loading into phase 'day', opening
   *     for business mid-show, the game moving on): 'ready', or 'leave' then 'gone', with no fanfare.
   * UI -> everyone
   *   'pause'            {paused}
   *   'ui:open' / 'ui:close' {name}
   */

  /* Pause flag (UI owns it, main loop obeys it) ----------------------- */
  SS.paused = false;
  SS.setPaused = function (p) {
    p = !!p;
    if (p === SS.paused) return;
    SS.paused = p;
    SS.emit('pause', { paused: p });
  };

  /** Play a named sound if the audio module is present. UI modules call this for
   *  pure-UI sounds only: click, tick, open, close, error, tally, whoosh.
   *  Sim-driven sounds (coin, pour, bell, ...) are played by audio.js from bus events. */
  SS.sfx = function (name, opts) { if (SS.Audio && SS.Audio.play) { try { SS.Audio.play(name, opts); } catch (e) { /* audio is optional */ } } };

  /** true when animation should be toned down (setting or OS preference) */
  SS.reduced = function () {
    if (SS.state && SS.state.settings && SS.state.settings.reducedMotion) return true;
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  /* ------------------------------------------------------------------ *
   * DATA TABLES
   * ids, field names and structure are frozen. Only the sim author may tune
   * the numbers (costs, multipliers, targets).
   * ------------------------------------------------------------------ */
  var DATA = (SS.DATA = {});

  // Ingredients are bought in packs each morning. base = pack price on a normal day.
  DATA.items = {
    lemons: { name: 'Lemons', unit: 'lemon', pack: 12, base: 2.6, icon: 'lemon' },
    sugar: { name: 'Sugar', unit: 'scoop', pack: 12, base: 1.8, icon: 'sugar' },
    ice: { name: 'Ice', unit: 'cube', pack: 60, base: 1.2, icon: 'ice' },
    cups: { name: 'Cups', unit: 'cup', pack: 30, base: 1.5, icon: 'cup' }
  };
  DATA.itemOrder = ['lemons', 'sugar', 'ice', 'cups'];

  // Recipe: lemons and sugar are "per 10 cups"; ice is cubes per cup.
  DATA.recipe = {
    lemons: { min: 1, max: 12, step: 1, start: 5, label: 'Lemons', per: 'per 10 cups' },
    sugar: { min: 0, max: 12, step: 1, start: 5, label: 'Sugar', per: 'per 10 cups' },
    ice: { min: 0, max: 5, step: 1, start: 2, label: 'Ice', per: 'per cup' }
  };
  DATA.price = { min: 0.25, max: 20, step: 0.05, start: 1.0 };
  DATA.startCash = 20;
  DATA.startReputation = 2.0;      // 0..5 stars

  DATA.weather = {
    sunny: { name: 'Sunny', icon: 'sun', traffic: 1.0, thirst: 1.0, temp: [22, 30] },
    heatwave: { name: 'Heat wave', icon: 'heat', traffic: 0.95, thirst: 1.6, temp: [33, 39] },
    cloudy: { name: 'Cloudy', icon: 'cloud', traffic: 0.85, thirst: 0.72, temp: [16, 23] },
    rainy: { name: 'Rainy', icon: 'rain', traffic: 0.45, thirst: 0.42, temp: [13, 19] },
    storm: { name: 'Thunderstorm', icon: 'storm', traffic: 0.25, thirst: 0.3, temp: [14, 20] }
  };

  // Who walks by. wtp = willingness-to-pay multiplier, sweet = recipe taste lean (-1 tart .. +1 sweet).
  DATA.kinds = {
    kid: { name: 'Kid', wtp: 0.7, patience: 0.8, speed: 1.1, sweet: 1.0, tip: 0.04, thirst: 1.1 },
    teen: { name: 'Teen', wtp: 0.9, patience: 0.7, speed: 1.05, sweet: 0.4, tip: 0.07, thirst: 1.0 },
    parent: { name: 'Parent', wtp: 1.1, patience: 1.0, speed: 0.9, sweet: 0.0, tip: 0.15, thirst: 1.0 },
    jogger: { name: 'Jogger', wtp: 1.2, patience: 0.5, speed: 1.75, sweet: -0.5, tip: 0.1, thirst: 1.5 },
    elder: { name: 'Neighbor', wtp: 1.0, patience: 1.5, speed: 0.6, sweet: -0.2, tip: 0.25, thirst: 0.9 },
    tourist: { name: 'Tourist', wtp: 1.5, patience: 0.9, speed: 0.8, sweet: 0.2, tip: 0.3, thirst: 1.1 },
    office: { name: 'Office worker', wtp: 1.7, patience: 0.45, speed: 1.3, sweet: -0.6, tip: 0.2, thirst: 1.0 },
    skater: { name: 'Skater', wtp: 0.85, patience: 0.6, speed: 2.0, sweet: 0.3, tip: 0.05, thirst: 1.2 },
    vip: { name: 'Food critic', wtp: 3.0, patience: 1.2, speed: 0.8, sweet: 0.0, tip: 0.9, thirst: 2.0 }
  };

  DATA.locations = [
    { id: 'street', name: 'Maple Street', blurb: 'Your own front yard. Quiet, friendly and free.',
      rent: 0, unlockCost: 0, repReq: 0, traffic: 1.0, wtp: 1.0,
      mix: { kid: 4, parent: 3, elder: 2, teen: 2, jogger: 1 } },
    { id: 'park', name: 'Meadow Park', blurb: 'Joggers, picnics and a steady stream of families.',
      rent: 6, unlockCost: 60, repReq: 2.2, traffic: 1.5, wtp: 1.15,
      mix: { jogger: 4, parent: 3, kid: 3, teen: 2, elder: 1, skater: 2 } },
    { id: 'beach', name: 'Driftwood Beach', blurb: 'Packed when it is hot. Empty when it rains.',
      rent: 15, unlockCost: 220, repReq: 3.0, traffic: 2.1, wtp: 1.35,
      mix: { tourist: 5, teen: 3, kid: 2, parent: 2, skater: 1 } },
    { id: 'downtown', name: 'Downtown Plaza', blurb: 'Busy people with deep pockets and no time to wait.',
      rent: 32, unlockCost: 600, repReq: 3.6, traffic: 2.8, wtp: 1.7,
      mix: { office: 6, tourist: 2, teen: 1, elder: 1, jogger: 1 } },
    { id: 'carnival', name: 'Starlight Carnival', blurb: 'Lights, music and the longest lines in town.',
      rent: 60, unlockCost: 1500, repReq: 4.2, traffic: 3.8, wtp: 2.1,
      mix: { tourist: 4, kid: 4, teen: 4, parent: 3, office: 1 } }
  ];

  // Upgrade level 0 = not bought ("base" value applies). levels[i] is level i+1.
  DATA.upgrades = [
    { id: 'pitcher', name: 'Pitcher', icon: 'pitcher', desc: 'Holds more cups, so you stop to mix less often.', base: 8,
      levels: [{ cost: 25, value: 12, label: 'Glass jug · 12 cups' }, { cost: 90, value: 18, label: 'Party dispenser · 18 cups' }, { cost: 260, value: 26, label: 'Mega tank · 26 cups' }] },
    { id: 'juicer', name: 'Juicer', icon: 'juicer', desc: 'Mixes each new batch faster.', base: 6,
      levels: [{ cost: 30, value: 4.2, label: 'Hand press · 4.2s a batch' }, { cost: 110, value: 2.8, label: 'Electric juicer · 2.8s' }, { cost: 320, value: 1.4, label: 'Turbo squeezer · 1.4s' }] },
    { id: 'cooler', name: 'Cooler', icon: 'cooler', desc: 'Stops ice melting in the sun and overnight.', base: 0,
      levels: [{ cost: 20, value: 0.4, label: 'Picnic cooler · saves 40% of ice' }, { cost: 85, value: 0.75, label: 'Ice chest · saves 75%' }, { cost: 240, value: 1, label: 'Mini freezer · ice never melts' }] },
    { id: 'stand', name: 'Stand', icon: 'stand', desc: 'A better-looking stand turns more heads.', base: 0,
      levels: [{ cost: 45, value: 0.15, label: 'Wooden stand · +15% customers' }, { cost: 180, value: 0.32, label: 'Painted kiosk · +32%' }, { cost: 520, value: 0.55, label: 'Deluxe cart · +55%' }] },
    { id: 'awning', name: 'Shade', icon: 'awning', desc: 'Keeps the line comfortable in heat and rain.', base: 0,
      levels: [{ cost: 35, value: 0.35, label: 'Beach umbrella' }, { cost: 140, value: 0.7, label: 'Striped awning' }] },
    { id: 'sign', name: 'Signs', icon: 'sign', desc: 'People notice you from further away.', base: 0,
      levels: [{ cost: 15, value: 0.1, label: 'Hand-painted sign · +10% notice' }, { cost: 70, value: 0.22, label: 'Sandwich board · +22%' }, { cost: 230, value: 0.4, label: 'Neon sign · +40%' }] },
    { id: 'tipjar', name: 'Tip jar', icon: 'tipjar', desc: 'Happy customers leave a little extra.', base: 0,
      levels: [{ cost: 25, value: 1, label: 'Tip jar · tips collect themselves' }, { cost: 120, value: 2, label: 'Golden jar · bigger tips' }] },
    { id: 'helper', name: 'Helper', icon: 'helper', desc: 'An extra pair of hands at the counter.', base: 0,
      levels: [{ cost: 150, value: 1, label: 'Little sibling · serve 40% faster' }, { cost: 480, value: 2, label: 'Best friend · serve 80% faster' }] },
    { id: 'speaker', name: 'Music', icon: 'speaker', desc: 'Good tunes keep the line waiting longer.', base: 0,
      levels: [{ cost: 55, value: 0.25, label: 'Pocket radio · +25% patience' }, { cost: 210, value: 0.5, label: 'Boombox · +50% patience' }] }
  ];

  // wtp = extra willingness to pay (fraction). extraCost = added cost per 10 cups.
  DATA.flavors = [
    { id: 'classic', name: 'Classic Lemon', color: '#FFE14D', cost: 0, repReq: 0, wtp: 0, extraCost: 0, blurb: 'The one that started it all.' },
    { id: 'pink', name: 'Pink Berry', color: '#FF8FB3', cost: 80, repReq: 2.4, wtp: 0.15, extraCost: 0.4, blurb: 'A swirl of strawberry.' },
    { id: 'mint', name: 'Cool Mint', color: '#9DEBA5', cost: 200, repReq: 3.0, wtp: 0.25, extraCost: 0.6, blurb: 'Extra refreshing on hot days.' },
    { id: 'mango', name: 'Mango Sunset', color: '#FFAE42', cost: 450, repReq: 3.7, wtp: 0.4, extraCost: 0.9, blurb: 'Tropical and golden.' },
    { id: 'galaxy', name: 'Blue Galaxy', color: '#7FB8FF', cost: 1000, repReq: 4.4, wtp: 0.6, extraCost: 1.3, blurb: 'Nobody knows what is in it. Everybody wants it.' },
    // limited: true = never sold in the shop. Only Dex the Dealer offers them, one day at a time; once bought they are yours.
    { id: 'cotton', name: 'Cotton Candy Fizz', color: '#FFB3E6', cost: 70, repReq: 0, wtp: 0.2, extraCost: 0.5, limited: true, blurb: 'Pink, fizzy and gone before you know it.' },
    { id: 'watermelon', name: 'Watermelon Wave', color: '#FF6F7D', cost: 140, repReq: 0, wtp: 0.3, extraCost: 0.6, limited: true, blurb: 'Tastes like the best day of summer.' },
    { id: 'sunrise', name: 'Sunrise Punch', color: '#FF9A3C', cost: 260, repReq: 0, wtp: 0.4, extraCost: 0.8, limited: true, blurb: 'Orange, peach and a little bit of magic.' },
    { id: 'midnight', name: 'Midnight Grape', color: '#9B6BFF', cost: 480, repReq: 0, wtp: 0.55, extraCost: 1.0, limited: true, blurb: 'Dark, sparkly and very mysterious.' },
    { id: 'rainbow', name: 'Rainbow Swirl', color: '#7CE0C3', cost: 900, repReq: 0, wtp: 0.75, extraCost: 1.4, limited: true, blurb: 'Every sip is a different colour.' }
  ];

  /* Dex the Dealer's boosts. A boost lasts for one business day: bought in the morning it
   * covers the day ahead, bought during the day it covers the rest of that day.
   * cost = base price at Maple Street; the sim scales it up at richer locations. color = accent for cards and chips. */
  DATA.boosts = [
    { id: 'flyers', color: '#FF7A59', name: 'Flyer Blast', icon: 'newspaper', cost: 6, desc: '35% more people walk past today.' },
    { id: 'golden', color: '#FFC83D', name: 'Golden Lemons', icon: 'lemon', cost: 8, desc: 'People will pay up to 25% more today.' },
    { id: 'turbo', color: '#4CC3F0', name: 'Turbo Gloves', icon: 'juicer', cost: 5, desc: 'Every batch mixes twice as fast today.' },
    { id: 'frost', color: '#9FE7FF', name: 'Frost Pack', icon: 'ice', cost: 4, desc: 'No ice melts today, not even overnight.' },
    { id: 'lucky', color: '#35C977', name: 'Lucky Coin', icon: 'coin', cost: 6, desc: 'Every tip is doubled today.' },
    { id: 'shield', color: '#FF5D8F', name: 'Streak Shield', icon: 'shield', cost: 7, desc: 'The first regular who leaves unhappy today keeps their streak.' },
    { id: 'hype', color: '#7A5CFF', name: 'Hype Squad', icon: 'people', cost: 9, desc: 'Every one of your regulars shows up today.' }
  ];

  /* Names for regulars, by kind (the vip food critic never becomes a regular). */
  DATA.regularNames = {
    kid: ['Milo', 'Ruby', 'Theo', 'Zoe', 'Leo', 'Ivy', 'Finn', 'Nora'],
    teen: ['Jaden', 'Priya', 'Max', 'Luna', 'Kai', 'Ava', 'Rico', 'Sky'],
    parent: ['Dana', 'Marcus', 'Elena', 'Tom', 'Grace', 'Omar', 'Hana', 'Ben'],
    jogger: ['Speedy Sal', 'Tess', 'Andre', 'Mia', 'Jo', 'Rafael', 'Kim', 'Lars'],
    elder: ['Mr. Patel', 'Mrs. Rossi', 'Grandpa Joe', 'Miss Ada', 'Mr. Okafor', 'Aunt May', 'Mr. Lin', 'Mrs. Bell'],
    tourist: ['Hiro', 'Ingrid', 'Paolo', 'Amara', 'Sven', 'Lucia', 'Yuki', 'Pierre'],
    office: ['Ms. Grant', 'Raj', 'Chloe', 'Mr. Harris', 'Nadia', 'Victor', 'Jess', 'Mr. Chen'],
    skater: ['Ollie', 'Dash', 'Rae', 'Zed', 'Kit', 'Bo', 'Juno', 'Flip']
  };

  // Daily specials. known:true shows in the morning news, false is a mid-day surprise.
  DATA.events = [
    { id: 'fair', title: 'Street fair', desc: 'Crowds everywhere today.', icon: 'people', known: true },
    { id: 'lemonSale', title: 'Lemon truck spill', desc: 'Lemons are half price this morning.', icon: 'lemon', known: true },
    { id: 'sugarShort', title: 'Sugar shortage', desc: 'Sugar costs nearly double today.', icon: 'sugar', known: true },
    { id: 'iceTruck', title: 'Ice truck broke down', desc: 'Ice costs double today.', icon: 'ice', known: true },
    { id: 'marathon', title: 'Fun run', desc: 'Thirsty joggers all day long.', icon: 'heart', known: true },
    { id: 'school', title: 'School trip', desc: 'A busload of kids arrives around noon.', icon: 'people', known: true },
    { id: 'critic', title: 'Food critic in town', desc: 'Impress them and the whole town hears about it.', icon: 'newspaper', known: true },
    { id: 'rival', title: 'Rival stand', desc: 'A competitor set up nearby. People are pickier about price.', icon: 'tag', known: true },
    { id: 'payday', title: 'Payday', desc: 'Everyone feels generous today.', icon: 'coin', known: true },
    { id: 'viral', title: 'You went viral', desc: 'Yesterday\'s fans brought their friends.', icon: 'star', known: true },
    { id: 'shower', title: 'Pop-up shower', desc: 'Rain rolls through. Hang in there.', icon: 'rain', known: false },
    { id: 'heatSpike', title: 'Scorcher', desc: 'The afternoon turns blazing hot.', icon: 'heat', known: false }
  ];

  // kind + target let both sim and UI compute progress (SS.Sim.milestoneProgress).
  DATA.milestones = [
    { id: 'first', title: 'First sale', desc: 'Sell your first cup.', kind: 'cups', target: 1, reward: 2 },
    // STARTER goals (see the FIRST FIVE MINUTES contract): small, quick, one about every minute for a new player
    { id: 'bell1', starter: true, title: 'Ding ding', desc: 'Ring the bell to call people over.', kind: 'bells', target: 1, reward: 1 },
    { id: 'tip1', starter: true, title: 'Keep the change', desc: 'Collect a tip.', kind: 'tipsTaken', target: 1, reward: 2 },
    { id: 'perfect1', starter: true, title: 'Perfect squeeze', desc: 'Tap the stand when the lemon hits the gold zone.', kind: 'perfectRun', target: 1, reward: 3 },
    { id: 'cups25', title: 'Lunch rush', desc: 'Sell 20 cups in one day.', kind: 'dayCups', target: 20, reward: 8 },
    { id: 'upgrade1', starter: true, title: 'Spruce it up', desc: 'Buy your first upgrade in the Shop.', kind: 'upgrades', target: 1, reward: 5 },
    { id: 'regular1', starter: true, title: 'A familiar face', desc: 'Win your first regular customer.', kind: 'regulars', target: 1, reward: 5 },
    { id: 'rush1', starter: true, title: 'Parade hero', desc: 'Ring the golden bell and serve a parade group.', kind: 'paradeGroups', target: 1, reward: 6 },   // id kept from Rush hour so old saves keep it
    { id: 'cups50', starter: true, title: 'Fifty cups', desc: 'Sell 50 cups in all.', kind: 'cups', target: 50, reward: 5 },
    { id: 'profit20', title: 'In the black', desc: 'Make $12 profit in one day.', kind: 'dayProfit', target: 12, reward: 10 },
    { id: 'rep3', title: 'Neighborhood favorite', desc: 'Reach 3 stars.', kind: 'rep', target: 3, reward: 15 },
    { id: 'tinker', title: 'Tinkerer', desc: 'Buy 3 upgrades.', kind: 'upgrades', target: 3, reward: 15 },
    { id: 'park', title: 'Fresh air', desc: 'Open your stand in Meadow Park.', kind: 'location', target: 'park', reward: 25 },
    { id: 'cups60', title: 'Squeeze machine', desc: 'Sell 60 cups in one day.', kind: 'dayCups', target: 60, reward: 30 },
    { id: 'flavor', title: 'Mixologist', desc: 'Unlock a new flavor.', kind: 'flavors', target: 2, reward: 25 },
    { id: 'profit100', title: 'Big day', desc: 'Make $100 profit in one day.', kind: 'dayProfit', target: 100, reward: 50 },
    { id: 'beach', title: 'Sand between your toes', desc: 'Open your stand at Driftwood Beach.', kind: 'location', target: 'beach', reward: 40 },
    { id: 'rep4', title: 'Local legend', desc: 'Reach 4 stars.', kind: 'rep', target: 4, reward: 60 },
    { id: 'life1000', title: 'Four figures', desc: 'Earn $1,000 in total sales.', kind: 'lifetime', target: 1000, reward: 100 },
    { id: 'downtown', title: 'Big city', desc: 'Open your stand in Downtown Plaza.', kind: 'location', target: 'downtown', reward: 80 },
    { id: 'cups120', title: 'Line around the block', desc: 'Sell 120 cups in one day.', kind: 'dayCups', target: 120, reward: 120 },
    { id: 'carnival', title: 'Under the lights', desc: 'Open your stand at Starlight Carnival.', kind: 'location', target: 'carnival', reward: 150 },
    { id: 'rep5', title: 'Five-star stand', desc: 'Reach 4.8 stars.', kind: 'rep', target: 4.8, reward: 200 },
    { id: 'regulars5', title: 'Familiar faces', desc: 'Have 5 regulars at once.', kind: 'regulars', target: 5, reward: 20 },
    { id: 'streak10', title: 'On a roll', desc: 'Get a regular to a 10-visit streak.', kind: 'streak', target: 10, reward: 60 },
    { id: 'itemset', title: 'Full set', desc: 'Hold all five limited items at once.', kind: 'itemKinds', target: 5, reward: 150 },
    { id: 'mogul', title: 'Lemonade mogul', desc: 'Earn $10,000 in total sales.', kind: 'lifetime', target: 10000, reward: 0, final: true },
    // CHAPTER 2 "Empire": shown and paid only once the player has reached Lemonade mogul in any run (state.franchise.ch2).
    // Done chapter-2 goals are kept through every franchise; chapter-1 goals start over in each new franchise.
    // zest = Golden Zest paid on top of the cash reward. legend = the chapter's crowning goal (its own celebration).
    { id: 'empire25k', chapter: 2, title: 'Corner empire', desc: 'Earn $25,000 in sales over your whole career.', kind: 'career', target: 25000, reward: 500, zest: 2 },
    { id: 'cups150', chapter: 2, title: 'Pouring machine', desc: 'Sell 150 cups in one day.', kind: 'dayCups', target: 150, reward: 300, zest: 1 },
    { id: 'profit300', chapter: 2, title: 'Payday', desc: 'Make $300 profit in one day.', kind: 'dayProfit', target: 300, reward: 300, zest: 1 },
    { id: 'franchise1', chapter: 2, title: 'Going national', desc: 'Open your first franchise.', kind: 'franchises', target: 1, reward: 0, zest: 2 },
    { id: 'rep50', chapter: 2, title: 'Flawless', desc: 'Reach a perfect 5.0 stars.', kind: 'rep', target: 5, reward: 400, zest: 2 },
    { id: 'perfect25', chapter: 2, title: 'Squeeze master', desc: 'Land 25 perfect squeezes over your career.', kind: 'perfect', target: 25, reward: 200, zest: 1 },
    { id: 'regulars12', chapter: 2, title: 'Fan club', desc: 'Have 12 regulars at once.', kind: 'regulars', target: 12, reward: 300, zest: 2 },
    { id: 'streak25', chapter: 2, title: 'Ride or die', desc: 'Get a regular to a 25-visit streak.', kind: 'streak', target: 25, reward: 300, zest: 2 },
    { id: 'roadtrip', chapter: 2, title: 'Coast to coast', desc: 'Take the food truck to all 8 cities in one franchise.', kind: 'cities', target: 8, reward: 600, zest: 3 },
    { id: 'truck2k', chapter: 2, title: 'Truck tycoon', desc: 'Make $2,000 profit with the food truck in one franchise.', kind: 'truckProfit', target: 2000, reward: 500, zest: 2 },
    { id: 'collector', chapter: 2, title: 'Style icon', desc: 'Own 40 looks for your stand and truck.', kind: 'looks', target: 40, reward: 300, zest: 2 },
    { id: 'empire100k', chapter: 2, title: 'Lemonade empire', desc: 'Earn $100,000 in sales over your whole career.', kind: 'career', target: 100000, reward: 1000, zest: 4 },
    { id: 'franchise3', chapter: 2, title: 'Chain reaction', desc: 'Open 3 franchises.', kind: 'franchises', target: 3, reward: 0, zest: 4 },
    { id: 'legend', chapter: 2, title: 'Lemonade legend', desc: 'Earn $250,000 in sales over your whole career.', kind: 'career', target: 250000, reward: 2500, zest: 8, legend: true }
  ];

  DATA.byId = function (list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; };

  /* ------------------------------------------------------------------ *
   * EXPANSION CONTRACT: food truck + nationwide campaign, customisation, "Mom Got Groceries!", Squeezy the mascot.
   * Data lives here; rules live in sim.js; art in actors.js (stand, people), vehicles.js (truck, Mom's car), mascot.js;
   * screens in screens.js / ui.js. Numbers below are starting points: sim.js tuning may change values, never ids.
   *
   * NEW STATE (all optional in old saves; sim.js load() fills defaults so every existing save keeps working)
   *   state.truck: null | {                     // null until bought
   *     at: cityId,                             // where the truck is ('home' = parked next to your stand)
   *     route: null | { from, to, left, total, fuel },// travelling: days left (no sales, no rent while travelling); fuel = paid for this trip
   *                                             // (while left === total in 'prep' it has not left yet: truckGo again changes the plan and refunds it)
   *     open: true,                             // true = trading at `at` each day (pays that city's rent); false = parked, free
   *     price: 2.00,                            // the truck's own cup price (flavor and recipe are the stand's)
   *     daysAt: 0,                              // trading days at `at` (crowds thin out the longer you stay; a day parked there takes one off)
   *     visited: [cityIds],
   *     total: { days, cups, revenue, costs, profit }
   *   }
   *   state.custom: {
   *     owned: ['stand.decor.flowers', ...],    // bought keys 'target.slot.id'; anything with cost 0 counts as owned
   *     stand: { paint, trim, awning, sign, layout, decor: [ids, at most 4], name: 'LEMONADE' },
   *     truck: { paint, accent, wrap, topper, awning, lights, name: 'SQUEEZE STREET' }
   *   }
   *   state.groceriesLast: 0                    // day of Mom's last grocery run
   *   state.today.groceries: null | { at, eta, done, items }   // rolled at day start: Mom arrives at clock `at` (seconds)
   *   DayResult.truck: null | { city, status: 'trading'|'travelling'|'arrived'|'parked', cups, revenue, supplies, rent, fuel, profit, weather }
   *   DayResult.groceries: null | { lemons, sugar, ice, cups }     // what Mom brought today
   *   DayResult.profit now includes truck profit; DayResult.standProfit is the stand alone (milestones about "one day"
   *   keep using the stand's own numbers so old progression is unchanged).
   *
   * NEW SIM API (SS.Sim)
   *   truckUnlocked() -> bool                   buyTruck() -> {ok, reason}
   *   truckGo(cityId) -> {ok, reason, days, fuel}   prep only; pays fuel now, leaves when the day starts ('home' brings it back)
   *   truckSetOpen(bool)   truckSetPrice(n)     truckEstimate(cityId) -> { cupsLo, cupsHi, lo, hi, rent, fuel, days }  (daily profit range)
   *   cityWeather(cityId, day) -> { type, temp }   the real weather, deterministic per seed/day/city (the truck's day resolves with it)
   *   cityForecast(cityId, day) -> { type, temp, confidence }   what the map and truckEstimate go by: off by one step now and then, more often
   *                                             further ahead; the real weather for today once open and for past days. truckEstimate also returns sure.
   *   customOwned(target, slot, id) -> bool     customBuy(target, slot, id) -> {ok, reason}
   *   customSet(target, slot, value) -> {ok, reason}   value: an option id; for 'decor' toggles that id; for 'name' a string
   *   customAppeal(target) -> 0..DATA.custom.appealCap   extra customers from the look ('stand': more people come by and they pay a little
   *                                             more, so it still counts on full, busy days; 'truck': more truck sales)
   *
   * NEW BUS EVENTS
   *   'truck:buy' {}   'truck:set' {}   'truck:depart' {from, to, days}   'truck:arrive' {city}   'truck:day' {result}
   *   'custom:buy' {target, slot, id}   'custom:set' {target, slot, value}
   *   'groceries:incoming' {eta}                Mom's car is on its way: the bags reach the stand `eta` game seconds later
   *   'groceries' {items: {lemons, sugar, ice, cups}}   the bags land: stock already increased, sold-out cleared
   * 'cash' reasons added: 'truck' (truck profit in, or loss out), 'rent', 'fuel', 'custom'
   * ------------------------------------------------------------------ */
  DATA.mascot = { name: 'Squeezy', tagline: 'Stay zesty!' };

  DATA.truck = {
    cost: 2200,                 // buy price
    unlockLocation: 'downtown', // available once this location is unlocked (or lifetime sales reach unlockLifetime)
    unlockLifetime: 2500,
    capacity: 300,              // most cups it can sell in a day
    priceStart: 2.0,
    fuelPerMap: 260,            // fuel cost per 1.0 of map distance
    mapPerDay: 0.32,            // map distance covered per travel day
    fatigue: 0.08               // demand lost per trading day at the same city (floored at 55%; each day parked there gives one day back)
  };
  // x, y: position on the campaign map (0..1, x east, y south). traffic: passers-by a day; demand: thirst (1 = normal);
  // tolerance: what prices they accept relative to normal; rent: per trading day; supply: local cost of supplies (x market);
  // climate: which weather it leans to.
  DATA.cities = [
    { id: 'home',     name: 'Home',             x: 0.50, y: 0.55, traffic: 0,   demand: 0,    tolerance: 1,    rent: 0,   supply: 1,    climate: 'mild',  blurb: 'Parked next to your stand.' },
    { id: 'maple',    name: 'Maple Falls',      x: 0.62, y: 0.40, traffic: 60,  demand: 1.0,  tolerance: 1.0,  rent: 20,  supply: 1.0,  climate: 'mild',  blurb: 'A friendly little town. Cheap, but quiet.' },
    { id: 'pines',    name: 'Pinecrest',        x: 0.34, y: 0.30, traffic: 90,  demand: 0.75, tolerance: 1.2,  rent: 25,  supply: 1.1,  climate: 'cool',  blurb: 'Mountain hikers. Cool air, low thirst.' },
    { id: 'dust',     name: 'Dustwater Springs',x: 0.22, y: 0.66, traffic: 80,  demand: 1.2,  tolerance: 1.5,  rent: 90,  supply: 1.35, climate: 'hot',   blurb: 'Desert town. Few people, all of them parched.' },
    { id: 'sunport',  name: 'Sunport Beach',    x: 0.80, y: 0.78, traffic: 160, demand: 1.25, tolerance: 1.2,  rent: 170, supply: 1.05, climate: 'hot',   blurb: 'Boardwalk crowds and sunshine.' },
    { id: 'harbor',   name: 'Harbor City',      x: 0.88, y: 0.32, traffic: 260, demand: 1.0,  tolerance: 1.4,  rent: 240, supply: 1.0,  climate: 'mild',  blurb: 'Busy docks and office towers.' },
    { id: 'capitol',  name: 'Capitol Heights',  x: 0.70, y: 0.16, traffic: 300, demand: 0.9,  tolerance: 1.65, rent: 300, supply: 1.1,  climate: 'mild',  blurb: 'Big spenders, big rent.' },
    { id: 'bloom',    name: 'Bloomfield Fair',  x: 0.40, y: 0.84, traffic: 300, demand: 1.25, tolerance: 1.5,  rent: 450, supply: 1.2,  climate: 'hot',   blurb: 'The state fair. Huge crowds, huge rent.' },
    { id: 'neon',     name: 'Neon Bay',         x: 0.10, y: 0.20, traffic: 420, demand: 1.05, tolerance: 2.15, rent: 900, supply: 1.25, climate: 'mild',  blurb: 'The glittering metropolis. Only for the bold.' }
  ];

  // Customisation. cost 0 = free; appeal = extra customers (summed per target, capped at appealCap);
  // req = a milestone id or 'truck' that must be done/owned first. Colours are hex; awnings are [stripe, gap].
  DATA.custom = {
    appealCap: 0.15,
    nameMax: { stand: 14, truck: 16 },
    stand: {
      paint: [
        { id: 'classic', label: 'Classic', cost: 0 },   // the stand tier's own colours
        { id: 'sunshine', label: 'Sunshine', cost: 15, color: '#ffd83d' },
        { id: 'mint', label: 'Mint', cost: 15, color: '#7fe0b4' },
        { id: 'bubblegum', label: 'Bubblegum', cost: 15, color: '#ff9ec4' },
        { id: 'sky', label: 'Sky', cost: 15, color: '#8fd3ff' },
        { id: 'grape', label: 'Grape', cost: 25, color: '#b9a2ff' },
        { id: 'tangerine', label: 'Tangerine', cost: 25, color: '#ffb366' },
        { id: 'charcoal', label: 'Charcoal', cost: 40, color: '#3d4a5c' },
        { id: 'candy', label: 'Candy stripes', cost: 90, color: '#ff6257', pattern: 'stripes' },
        { id: 'wood', label: 'Driftwood', cost: 90, color: '#c98b55', pattern: 'wood' },
        { id: 'squeezy', label: 'Squeezy yellow', cost: 160, color: '#ffd83d', pattern: 'slices', appeal: 0.02 },
        { id: 'gold', label: 'Gold leaf', cost: 900, color: '#f2c230', pattern: 'gold', req: 'rep50', appeal: 0.03 }     // chapter-2 reward look
      ],
      trim: [
        { id: 'classic', label: 'Classic', cost: 0 },
        { id: 'white', label: 'White', cost: 10, color: '#ffffff' },
        { id: 'ink', label: 'Ink', cost: 10, color: '#1b1f3b' },
        { id: 'red', label: 'Cherry', cost: 10, color: '#ff6257' },
        { id: 'green', label: 'Leaf', cost: 10, color: '#35c977' },
        { id: 'gold', label: 'Gold', cost: 60, color: '#f2ae00' }
      ],
      awning: [
        { id: 'classic', label: 'Classic', cost: 0 },   // the upgrade's own colours
        { id: 'lemon', label: 'Lemon', cost: 20, colors: ['#ffd83d', '#ffffff'] },
        { id: 'mint', label: 'Mint', cost: 20, colors: ['#35c977', '#ffffff'] },
        { id: 'berry', label: 'Berry', cost: 20, colors: ['#ff5d8f', '#ffffff'] },
        { id: 'ocean', label: 'Ocean', cost: 20, colors: ['#4cc3f0', '#ffffff'] },
        { id: 'sunset', label: 'Sunset', cost: 45, colors: ['#ff9f43', '#ff6257'] },
        { id: 'night', label: 'Midnight', cost: 45, colors: ['#2f3a6b', '#7a5cff'] },
        { id: 'rainbow', label: 'Rainbow', cost: 120, colors: ['#ff6257', '#ffd83d', '#35c977', '#4cc3f0', '#7a5cff'], req: 'rep4', appeal: 0.02 },
        { id: 'royal', label: 'Royal velvet', cost: 600, colors: ['#5b2a86', '#f2c230'], req: 'franchise1', appeal: 0.03 }
      ],
      sign: [
        { id: 'classic', label: 'Painted', cost: 0 },
        { id: 'chalk', label: 'Chalkboard', cost: 30 },
        { id: 'wood', label: 'Carved wood', cost: 40 },
        { id: 'marquee', label: 'Marquee bulbs', cost: 110, appeal: 0.02 },
        { id: 'neon', label: 'Neon script', cost: 160, appeal: 0.02 },
        { id: 'squeezy', label: 'Squeezy badge', cost: 140, appeal: 0.03 },
        { id: 'gold', label: 'Golden marquee', cost: 800, req: 'empire25k', appeal: 0.04 }
      ],
      layout: [
        { id: 'classic', label: 'Classic', cost: 0 },
        { id: 'flipped', label: 'Flipped', cost: 0 },          // pitcher and tip jar on the other side
        { id: 'showcase', label: 'Lemon showcase', cost: 70, appeal: 0.02 }   // a crate of lemons out front
      ],
      decor: [
        { id: 'flowers', label: 'Flower boxes', cost: 35, appeal: 0.02 },
        { id: 'bunting', label: 'Bunting flags', cost: 40, appeal: 0.02 },
        { id: 'lights', label: 'Fairy lights', cost: 70, appeal: 0.03 },   // glow after dark
        { id: 'balloons', label: 'Balloons', cost: 50, appeal: 0.03 },
        { id: 'plant', label: 'Lemon tree', cost: 80, appeal: 0.02 },
        { id: 'menu', label: 'Menu board', cost: 45, appeal: 0.02 },
        { id: 'cutout', label: 'Squeezy cut-out', cost: 120, appeal: 0.04 },
        { id: 'costume', label: 'Squeezy mascot suit', cost: 420, appeal: 0.07, req: 'rep3' },   // a helper in a lemon suit dances and waves
        { id: 'fountain', label: 'Lemonade fountain', cost: 700, appeal: 0.04, req: 'perfect25' },
        { id: 'statue', label: 'Golden Squeezy statue', cost: 3000, appeal: 0.08, req: 'legend' }
      ]
    },
    truck: {
      paint: [
        { id: 'lemon', label: 'Lemon', cost: 0, color: '#ffd83d' },
        { id: 'mint', label: 'Mint', cost: 40, color: '#7fe0b4' },
        { id: 'sky', label: 'Sky', cost: 40, color: '#8fd3ff' },
        { id: 'cherry', label: 'Cherry', cost: 40, color: '#ff6257' },
        { id: 'grape', label: 'Grape', cost: 60, color: '#9d7bff' },
        { id: 'charcoal', label: 'Charcoal', cost: 80, color: '#3d4a5c' },
        { id: 'cream', label: 'Retro cream', cost: 80, color: '#fff4d6' },
        { id: 'gold', label: 'Solid gold', cost: 1500, color: '#f2c230', req: 'empire100k' }
      ],
      accent: [
        { id: 'white', label: 'White', cost: 0, color: '#ffffff' },
        { id: 'ink', label: 'Ink', cost: 15, color: '#1b1f3b' },
        { id: 'red', label: 'Cherry', cost: 15, color: '#ff6257' },
        { id: 'green', label: 'Leaf', cost: 15, color: '#35c977' },
        { id: 'blue', label: 'Ocean', cost: 15, color: '#4cc3f0' },
        { id: 'gold', label: 'Gold', cost: 90, color: '#f2ae00' }
      ],
      wrap: [
        { id: 'none', label: 'Plain', cost: 0 },
        { id: 'stripes', label: 'Racing stripes', cost: 90, appeal: 0.01 },
        { id: 'dots', label: 'Polka dots', cost: 90, appeal: 0.01 },
        { id: 'slices', label: 'Lemon slices', cost: 150, appeal: 0.02 },
        { id: 'checker', label: 'Checkerboard', cost: 150, appeal: 0.02 },
        { id: 'squeezy', label: 'Squeezy wrap', cost: 320, appeal: 0.04 },
        { id: 'gold', label: 'Gold flames', cost: 900, appeal: 0.04, req: 'truck2k' }
      ],
      topper: [
        { id: 'none', label: 'None', cost: 0 },
        { id: 'lemon', label: 'Giant lemon', cost: 180, appeal: 0.03 },
        { id: 'cup', label: 'Giant cup', cost: 180, appeal: 0.03 },
        { id: 'squeezy', label: 'Squeezy head', cost: 450, appeal: 0.06 },
        { id: 'horn', label: 'Loudspeaker', cost: 120, appeal: 0.02 },
        { id: 'crown', label: 'Golden crown', cost: 1200, appeal: 0.06, req: 'roadtrip' }
      ],
      awning: [
        { id: 'classic', label: 'Classic', cost: 0, colors: ['#ff6257', '#ffffff'] },
        { id: 'lemon', label: 'Lemon', cost: 25, colors: ['#ffd83d', '#ffffff'] },
        { id: 'mint', label: 'Mint', cost: 25, colors: ['#35c977', '#ffffff'] },
        { id: 'ocean', label: 'Ocean', cost: 25, colors: ['#4cc3f0', '#ffffff'] },
        { id: 'night', label: 'Midnight', cost: 50, colors: ['#2f3a6b', '#7a5cff'] }
      ],
      lights: [
        { id: 'none', label: 'None', cost: 0 },
        { id: 'bulbs', label: 'Bulb string', cost: 90, appeal: 0.02 },
        { id: 'neon', label: 'Neon trim', cost: 160, appeal: 0.03 }
      ]
    }
  };
  DATA.customSlots = { stand: ['paint', 'trim', 'awning', 'sign', 'layout', 'decor', 'name'], truck: ['paint', 'accent', 'wrap', 'topper', 'awning', 'lights', 'name'] };
  DATA.customDefaults = function () {
    return { owned: [], stand: { paint: 'classic', trim: 'classic', awning: 'classic', sign: 'classic', layout: 'classic', decor: [], name: 'LEMONADE' },
      truck: { paint: 'lemon', accent: 'white', wrap: 'none', topper: 'none', awning: 'classic', lights: 'none', name: 'SQUEEZE STREET' } };
  };

  // "Mom Got Groceries!": a rare mid-day surprise. Each item rolls in or out (at least two come), with a big random amount (units).
  DATA.groceries = {
    chance: 0.13, firstDay: 3, gap: 4, eta: 4.5,
    items: { lemons: [40, 110], sugar: [30, 90], ice: [90, 300], cups: [60, 180] },
    keep: 0.7                   // chance each item type is in the bags
  };

  /* ------------------------------------------------------------------ *
   * FRANCHISE CONTRACT: franchising (prestige), Chapter 2 "Empire" goals, the perfect-squeeze mini-game.
   * Data here; rules in sim.js; screens in screens.js / ui.js (+ css); art in actors.js, vehicles.js, fx.js, icons.js,
   * mascot.js, audio.js. Numbers may be tuned in sim.js tests; ids never change.
   *
   * THE LOOP: reach Lemonade mogul ($10,000 in one run) -> Chapter 2 unlocks for good and "Franchise" becomes available.
   * Franchising hands this town's stand to a franchisee and opens Franchise #N+1 in a fresh town: day 1, $20 + perks,
   * 2 stars + perks, nothing unlocked, no truck, chapter-1 goals start over. You keep: every look you own and wear,
   * Golden Zest and perks, chapter-2 goals done, career totals, settings, the tutorial as done. Zest is paid at the
   * moment you franchise (more the further past $10,000 you push that run) and by chapter-2 goals; it buys permanent perks.
   *
   * NEW STATE (optional in old saves; sim.js repair() fills defaults; freshState writes v: 3)
   *   state.franchise: {
   *     level: 0,                 // franchises opened so far; the stand you play is "Franchise #level+1" (#1 = the original)
   *     ch2: false,               // Chapter 2 unlocked (set the first time Lemonade mogul is reached; old saves: true if 'mogul' is done)
   *     zest: 0, zestTotal: 0,    // unspent Golden Zest / all ever earned
   *     perks: { brand: 0, ... }, // perk levels, 0..DATA.perks[i].max
   *     career: { earnings: 0, cups: 0, days: 0, perfect: 0 },   // totals of FINISHED runs (add the live run for career figures)
   *     history: [ { n, day, earnings, cups, zest } ]             // one row per franchise handed over (n = the run's number), newest last, at most 30
   *   }
   *   state.stats.perfect: 0       // perfect squeezes this run (career = franchise.career.perfect + this)
   *   state.today.squeeze: null | { t0, judged, grade }   // runtime only (today is never saved): the meter for the batch being mixed
   *
   * MILESTONE KINDS ADDED (sim.js milestoneValue): 'career' (franchise.career.earnings + lifetimeEarnings), 'franchises'
   * (franchise.level), 'perfect' (career perfect squeezes), 'cities' (truck.visited minus home, this run), 'truckProfit'
   * (truck.total.profit, this run), 'looks' (custom.owned.length). A milestone without `chapter` is chapter 1.
   * Chapter-2 goals never complete or pay while franchise.ch2 is false. Their `zest` adds to franchise.zest/zestTotal.
   * The chapter-1 'final' goal (mogul) still emits 'win' (now with {franchise: level}); 'legend' emits 'legend'.
   *
   * NEW SIM API (SS.Sim)
   *   franchiseInfo() -> { ready: bool (mogul done THIS run and phase prep|results), level, number (level+1), ch2, zest, zestTotal,
   *                        zestNow (Zest you would get by franchising now), nextAt (this run's lifetime sales for +1 more Zest),
   *                        career: {earnings, cups, days, perfect} (live totals), history }
   *   franchise() -> { ok, reason, zest, number }   prep or results only, needs ready; resets as above, pays zest, emits, saves
   *   perkInfo() -> [ { id, name, desc, icon, level, max, cost (next level, null at max), canBuy, reason, now, next } ]   now/next: effect text
   *   buyPerk(id) -> { ok, reason }                 any phase but 'day'; spends Zest
   *   perkLevel(id) -> int
   *   careerEarnings() -> number
   *   squeezeInfo() -> null | { pos 0..1 (the lemon on the meter), perfect: [a, b], good: [a, b], combo, judged, grade }
   *                    non-null only while a batch is mixing in the day phase (the art draws the meter from it every frame)
   *   tapStand() (existing): the FIRST tap while a batch mixes is judged on the meter: 'perfect' adds DATA.squeeze.bonus of the
   *                    batch as free cups (+comboStep per perfect in a row, up to comboMax) and counts stats.perfect;
   *                    'good' / 'miss' play as an ordinary tap. Later taps that batch only speed the mix, as before.
   *
   * NEW BUS EVENTS
   *   'squeeze:start' {}                                     a batch started mixing: the meter appears
   *   'squeeze' {grade: 'perfect'|'good'|'miss', bonus (cups added), combo}
   *   'franchise:ready' {zest}                               mogul reached this run (fires once per run, after 'win')
   *   'franchise' {number, zest, perks}                      a new franchise opened (after the reset, before the 'phase' to prep)
   *   'perk:buy' {id, level}
   *   'chapter' {n: 2}                                       Chapter 2 unlocked (the first time only)
   *   'legend' {}                                            the 'legend' goal was reached
   *   'win' {franchise}                                      unchanged otherwise
   *
   * ART HOOKS (contract between builders)
   *   SS.Mascot.draw(ctx, x, y, size, opts): opts.outfit 'ceo' = top hat + bow tie, opts.gold true = golden statue finish.
   *   SS.Actors: the stand shows a gold franchise plaque "#N" when franchise.level >= 1 (more gold trim at 3+), and draws the
   *     squeeze meter above the pitcher from SS.Sim.squeezeInfo(). fx.js reacts to 'squeeze' (perfect: juice burst + "PERFECT!"
   *     + combo text; good: small splash) and to 'franchise' / 'legend' (fireworks over the street).
   *   Icons (icons.js, SS.icon names): zest, franchise, chapter2, crown, perkBrand, perkPremium, perkSeed, perkFame, perkCrew,
   *     perkTips, perkScout, perkWholesale, squeeze.
   *   SS.Screens.open('franchise') = Franchise HQ (hand-over action, Zest, perks, history). The ceremony after franchising is
   *     a full-screen DOM overlay owned by screens.js, which may draw SS.Mascot (outfit 'ceo') on its own canvas.
   * ------------------------------------------------------------------ */
  DATA.franchise = {
    zestK: 4, zestPer: 10000,    // Zest for franchising = floor(zestK * sqrt(lifetimeEarnings / zestPer)): $10k -> 4, $25k -> 6, $64k -> 10
    historyMax: 30
  };
  // Permanent perks bought with Golden Zest. per = effect per level; cost[i] = Zest for level i+1.
  DATA.perks = [
    { id: 'brand', name: 'Famous brand', icon: 'perkBrand', desc: 'More people walk past your stand.', per: 0.08, max: 5, cost: [2, 3, 5, 7, 10] },
    { id: 'premium', name: 'Premium name', icon: 'perkPremium', desc: 'Customers happily pay a little more.', per: 0.05, max: 5, cost: [2, 3, 5, 7, 10] },
    { id: 'seed', name: 'Seed money', icon: 'perkSeed', desc: 'Every new franchise starts with extra cash.', per: 40, max: 5, cost: [1, 2, 3, 4, 6] },
    { id: 'fame', name: 'Head start', icon: 'perkFame', desc: 'Every new franchise starts with more stars.', per: 0.3, max: 3, cost: [2, 4, 6] },
    { id: 'crew', name: 'Trained crew', icon: 'perkCrew', desc: 'Mix and pour faster.', per: 0.08, max: 5, cost: [2, 3, 5, 7, 10] },
    { id: 'tips', name: 'Lucky jar', icon: 'perkTips', desc: 'Happy customers tip more often.', per: 0.2, max: 3, cost: [1, 3, 5] },
    { id: 'scout', name: 'Location scout', icon: 'perkScout', desc: 'Start with Meadow Park, then Driftwood Beach, already open.', max: 2, cost: [3, 6], unlocks: ['park', 'beach'] },
    { id: 'wholesale', name: 'Wholesale deals', icon: 'perkWholesale', desc: 'Supplies cost less at the market.', per: 0.05, max: 4, cost: [2, 3, 5, 7] }
  ];
  // The perfect-squeeze mini-game: a lemon slides back and forth on a meter over the stand while a batch mixes.
  DATA.squeeze = {
    period: 1.2,                 // seconds for the lemon to cross and come back
    perfect: [0.43, 0.57], good: [0.3, 0.7],
    bonus: 0.25,                 // free cups on a perfect squeeze, as a share of the batch (at least 1)
    comboStep: 0.05, comboMax: 5 // +5% more per perfect in a row, counting up to 5
  };

  /* ------------------------------------------------------------------ *
   * FIRST FIVE MINUTES CONTRACT: starter goals, a sure first upgrade, scripted first days, welcome back + daily streak (Rush hour: removed).
   * Goal: a new player gets something rewarding about every minute, and a returning player gets a reason to come back.
   * Data here; rules in sim.js (+ debug.js, test/sim.test.js); screens in ui.js / screens.js (+ css); art and sound in fx.js,
   * actors.js, icons.js, mascot.js, audio.js. Numbers may be tuned by the rules side; ids, events and API names never change.
   *
   * 1. STARTER GOALS: the chapter-1 milestones marked `starter: true` (list order = the order the next-goal chip shows them).
   *    Every starter goal pays LIVE, the moment it happens (sim.js liveMilestones), never only at closing.
   *    New milestone kinds (sim.js milestoneValue), all counting THIS run (they start over in a new franchise, like chapter 1):
   *      'bells'      state.stats.bells       bells rung (ringBell)
   *      'tipsTaken'  state.stats.tipsTaken   tips collected, by tap or by the tip jar (collect)
   *      'perfectRun' state.stats.perfect     perfect squeezes this run (the chapter-2 'perfect' kind stays career-wide)
   *      'paradeGroups' state.stats.bestParade  most Golden Bell Parade groups served in one day (was 'rushServed')
   *    Old saves load with these stats at 0 and simply earn the starter goals as they play (no back-pay needed).
   *
   * 2. A SURE FIRST UPGRADE (DATA.starter): on the morning of day `grantDay` in any run where no upgrade is owned yet, if
   *    cash minus the prefilled cart's cost is below the cheapest upgrade's price, Squeezy tops the cash up to exactly that:
   *    bus 'gift' {amount, why: 'upgrade'} (after the 'phase' to prep; the morning is saved with it). The day-2 morning
   *    coach tips point at the Shop first; the Shop marks the cheapest upgrade "Start here" until the first one is bought.
   *
   * 3. SCRIPTED FIRST DAYS (DATA.script), first run only (franchise.level 0): day `fairDay` always brings the 'fair' news
   *    (Dex already always comes on day 2); on day `groceriesDay` Mom Got Groceries always arrives, at `groceriesAt` of the
   *    day. From then on news and Mom are random again, as before. Both use the existing events and art.
   *
   * 4. RUSH HOUR: REMOVED. The Golden Bell Parade replaced it (see the ITEMS AND BELL contract below). The 'rush1' starter goal
   *    keeps its id (old saves keep it done) and now counts parade groups served.
   *
   * 5. WELCOME BACK + DAILY STREAK (DATA.welcome, DATA.daily). Real time comes from SS.now() (tests replace it).
   *    state.seen: ms timestamp of the last save (persist writes it)
   *    state.daily: { last: 'YYYY-MM-DD' (local date, SS.dayKey) of the last reward claimed or of the first session, streak: 0..7 }
   *    WELCOME: continueGame() with state.seen at least `minHours` ago pays a gift at once:
   *      max(min, avgDayProfit * share * min(hours, fullHours) / fullHours), avgDayProfit = mean profit of the last 3 days
   *      (0 with no days played). Rounded to cents.
   *    DAILY: newGame() sets daily = {last: today, streak: 0}: no reward in a player's first session. A later session on a new
   *      calendar day makes a reward pending: day = streak + 1 if `last` was yesterday (after day 7 it starts again at 1),
   *      else 1. reward(day) = max(cash[day-1], round(avgDayProfit * profitShare[day-1])). claimDaily() pays it and sets
   *      daily = {last: today, streak: day}. Franchising keeps state.daily and state.seen.
   *    Bus: 'greet' {welcome: amount or 0, hours, daily: null | {day, reward, rewards: [7 amounts]}}   right after continueGame's
   *         'phase' event, only when there is a welcome gift or a pending daily reward
   *         'daily:claim' {day, amount}
   *    Sim API: dailyInfo() -> { pending, day, reward, rewards: [7], streak }   claimDaily() -> { ok, reason, day, amount }
   *    The screens show ONE "Welcome back" card for both (Squeezy: "I kept the stand going: here's $X!", then the 7-day
   *    row with today's reward and a Collect button). Closing the card collects too, so a reward is never lost.
   * ------------------------------------------------------------------ */
  DATA.starter = { grantDay: 2 };
  DATA.script = { fairDay: 2, groceriesDay: 3, groceriesAt: 0.2 };
  DATA.welcome = { minHours: 1, fullHours: 12, share: 0.6, min: 5 };

  /* ------------------------------------------------------------------ *
   * ITEMS AND BELL CONTRACT: five limited items, special bell rings, the Golden Bell Parade, and fixes (closing, rain, Dex).
   * Data here; rules in sim.js (+ debug.js, test/sim.test.js); screens in ui.js / screens.js (+ css); art and sound in fx.js,
   * actors.js, icons.js, mascot.js, audio.js. Numbers may be tuned by the rules side; ids, events and API names never change.
   *
   * THE IDEA: the bell is the player's power. Limited items are collectibles you can keep, swap, or TRADE IN AT THE BELL for
   * special rings. Ringing the bell with a special ring does a normal ring plus that ring's effect. Rush hour is gone; once a
   * day the bell turns gold, and ringing it then starts the Golden Bell Parade.
   *
   * 1. ITEMS (DATA.items5, by id). rarity: common | rare | epic | legendary. cash: Shop price, or 0 = not sold in the Shop
   *    (Dex, the parade and swaps only). ring: the ring it trades in for; charges: how many rings one item gives.
   *    state.items: { megaphone: n, chime: n, rainbow: n, friend: n, golden: n }   how many you hold (0..DATA.itemRules.maxEach)
   *    state.rings: { megaphone: n, ... }                                         special rings charged (0..DATA.itemRules.maxRings)
   *    Both are kept for ever: through days, reloads and franchising (like looks). Old saves load with all zeros.
   *    Getting items: Dex (one item offer on some visits, see 4), the Shop for items with cash > 0, the parade's reward, swaps.
   *    'itemKinds' milestone kind = how many of the five you hold at least one of (the 'itemset' goal).
   *
   * 2. SWAPS (Shop, Items tab; prep or results only). DATA.itemRules.swaps lists every swap the game offers:
   *    {id, give: {itemId: n, ...}, get: {itemId: n}} e.g. 1 megaphone -> 1 chime (same rarity), 2 commons -> 1 rainbow.
   *    A swap takes exactly `give` and adds exactly `get`, atomically, or does nothing (no item is ever lost or duplicated).
   *    Refused when you lack an item or `get` would pass maxEach.
   *
   * 3. BELL EXCHANGE AND SPECIAL RINGS. exchangeItem(id): 1 item -> its `charges` rings (prep or results; refused past maxRings).
   *    ringBell(ringId?) (existing, now with an optional ring): a normal ring, and if ringId is given and charged, that ring is
   *    used up and its effect starts. Ring effects (TUNE them in sim.js; durations in sim seconds):
   *      megaphone: everyone on the street right now gets a fresh "do I want a drink?" roll (people who said no think again), and
   *                 the bell's reach covers the whole street for this ring.
   *      chime:     `chime.len` s: every sale pays price * (1 + chime.wtp) and tips are `chime.tips` times as likely.
   *      rainbow:   `rainbow.len` s: crowds come as if it were sunny (rain, cloud and storm traffic penalties lifted; the sky art
   *                 shows a rainbow), and passers-by are `rainbow.interest` times as keen.
   *      friend:    every regular scheduled for later today arrives now, and the next `friend.regs` delighted customers each
   *                 become a regular (if there is room).
   *      golden:    `golden.len` s: every cup sells for double; the batch being mixed (or the next one) counts as a perfect squeeze.
   *    Only one special ring effect of each kind runs at a time (a second ring of the same kind restarts its timer).
   *
   * 4. DEX'S DEALS. From day `DATA.itemRules.dexFrom`, a Dex visit carries one item offer with chance `dexChance` (rarity by
   *    `dexWeights`), as an offer {id, kind: 'item', sold}. Price: DATA.items5[id].dexCost (fixed, not scaled by spot).
   *    PURCHASE SAFETY (the reported bug: a deal bought without a click): buyDeal(id, {confirmed: true}), buyItem(id, {confirmed:
   *    true}), swapItems(swapId, {confirmed: true}) and exchangeItem(id, {confirmed: true}) REFUSE without confirmed: true and
   *    change nothing. The screens ask for a second tap ("Confirm $X") before passing it. Money and items change only on
   *    success, once (a sold offer cannot sell again). The ghost click is fixed too: a tap that opens a screen must never land
   *    on a button inside it (main.js opens Dex on pointerup/click, and a freshly opened modal ignores clicks for ~350 ms).
   *
   * 5. GOLDEN BELL PARADE (DATA.parade), replaces Rush hour, from day `firstDay`, seeded by (seed, day) like Rush hour was:
   *    at a share of the day in `window` the bell turns gold for `ready` sim seconds. Ringing it then (any ring) starts the parade;
   *    missing it fades the gold and nothing more happens today. The parade: a marching band crosses the street over `len` s;
   *    `groups` groups break off one by one and walk to the line. A group is ONE customer with qty = groupSize (3..6, bigger than
   *    a normal order's 1..4) and c.group = true; it pays price * qty * (1 + bonus) and waits a bit longer (patience x `patience`).
   *    If the pitcher holds fewer cups than the group wants, the group waits for the next batch (they do not buy a partial order).
   *    Serving every group earns the band leader's thank-you: one random common item (if it fits under maxEach).
   *    Bus events:
   *      'parade:ready' {until}           the bell glows gold (until = sim seconds into the day)
   *      'parade:missed' {}               the gold faded unrung
   *      'parade:start' {len, groups}     the band appears
   *      'parade:group' {c, size}         a group leaves the band for the stand
   *      'parade:serve' {c, size, paid}   a group got its cups (paid includes the bonus)
   *      'parade:end' {groups, served, bonus, item}   the band has gone (item = id or null); also on closing mid-parade
   *    Sim API: paradeInfo() -> null | { state: 'later'|'ready'|'on'|'done'|'missed', at, until, left, groups, served, bonus }
   *    DayResult.parade: null | { groups, served, bonus, item }   (bonus is inside profit)
   *    'paradeGroups' milestone kind = most parade groups served in one day (state.stats.bestParade).
   *
   * 6. CLOSING TIME FIX (the reported bug: the stand closes with customers still in line). When the day clock ends, the stand
   *    stops taking NEW customers (no spawns, walkers no longer decide to buy, the bell cannot ring), but everyone already
   *    approaching, in line, ordering or being poured for is served (batches keep mixing for them) or leaves the normal way
   *    (patience, sold out). The day ends when nobody is left to serve and the last reviews are in, with a safety cap of
   *    TUNE closeMax sim seconds, after which anyone left walks off with a friendly "we're closing" (not counted as a lost sale).
   *
   * 7. RAIN THINS THE CROWD (temperature based). While it is raining now (weather 'rainy' or 'storm', including a pop-up
   *    shower), new arrivals are cut by DATA.rain.cut(temp): 50% at 17°C or warmer, 60% at 16, 70% at 15, 80% at 14 or colder,
   *    linear in between (e.g. 15.5°C -> 65%). This REPLACES the rainy/storm weather's own traffic factor for spawning (relative
   *    to a dry day); thirst still applies. When the rain stops, spawning is normal again. Nobody already on the street, in line
   *    or being served is removed.
   *
   * NEW SIM API (SS.Sim): itemInfo() -> [ { id, name, rarity, icon, desc, ring: {id, name, desc}, charges, held, rings,
   *    cash, canBuy, reason, canExchange, exchangeReason } ], buyItem(id, opts), swapInfo() -> [ { id, give, get, can, reason } ],
   *    swapItems(swapId, opts), exchangeItem(id, opts), ringInfo() -> [ { id, name, rings, active (sim s left, 0 if off) } ],
   *    ringBell(ringId?), paradeInfo(). Bus: 'item:get' {id, n, from: 'dex'|'shop'|'parade'|'swap'}, 'item:swap' {swap},
   *    'item:exchange' {id, rings}, 'ring:special' {id, len}, 'ring:end' {id}.
   * ------------------------------------------------------------------ */
  DATA.items5 = {
    megaphone: { name: 'Brass Megaphone', rarity: 'common', icon: 'megaphone', cash: 35, dexCost: 30, charges: 3,
      desc: 'A shiny megaphone that gets the whole street listening.', ring: { name: 'Megaphone ring', desc: 'Everyone on the street takes a second look.' } },
    chime: { name: 'Sweet Wind Chime', rarity: 'common', icon: 'chime', cash: 35, dexCost: 30, charges: 3,
      desc: 'Its tinkle puts people in a generous mood.', ring: { name: 'Sweet ring', desc: 'For 20 seconds, buyers pay 30% more and tip more often.' } },
    rainbow: { name: 'Rainbow Umbrella', rarity: 'rare', icon: 'rainbowUmbrella', cash: 0, dexCost: 75, charges: 2,
      desc: 'Open it and the clouds part.', ring: { name: 'Rainbow ring', desc: 'For 30 seconds the street fills like a sunny day, even in the rain.' } },
    friend: { name: 'Friendship Bracelet', rarity: 'epic', icon: 'bracelet', cash: 0, dexCost: 160, charges: 2,
      desc: 'Woven by your very first regular.', ring: { name: 'Friendly ring', desc: 'Today\'s regulars come by right away, and the next 3 happy customers become regulars.' } },
    golden: { name: 'Golden Clapper', rarity: 'legendary', icon: 'goldenClapper', cash: 0, dexCost: 350, charges: 1,
      desc: 'The clapper from a bell of solid gold.', ring: { name: 'Golden ring', desc: 'For 15 seconds every cup sells for double, with a perfect squeeze.' } }
  };
  DATA.itemOrder5 = ['megaphone', 'chime', 'rainbow', 'friend', 'golden'];
  DATA.itemRules = {
    maxEach: 3, maxRings: 9, dexFrom: 3, dexChance: 0.5,
    dexWeights: { common: 50, rare: 30, epic: 15, legendary: 5 },
    rarity: { common: { name: 'Common', color: '#7bc96f' }, rare: { name: 'Rare', color: '#5ec6e8' }, epic: { name: 'Epic', color: '#a77bff' }, legendary: { name: 'Legendary', color: '#ffc531' } },
    swaps: [
      { id: 'm2c', give: { megaphone: 1 }, get: { chime: 1 } },
      { id: 'c2m', give: { chime: 1 }, get: { megaphone: 1 } },
      { id: 'up-rainbow', give: { megaphone: 1, chime: 1 }, get: { rainbow: 1 } },
      { id: 'up-rainbow-m', give: { megaphone: 2 }, get: { rainbow: 1 } },
      { id: 'up-rainbow-c', give: { chime: 2 }, get: { rainbow: 1 } },
      { id: 'up-friend', give: { rainbow: 2 }, get: { friend: 1 } },
      { id: 'up-golden', give: { friend: 2 }, get: { golden: 1 } }
    ],
    chime: { len: 20, wtp: 0.3, tips: 1.6 }, rainbow: { len: 30, interest: 1.25 }, friend: { regs: 3 }, golden: { len: 15 }
  };
  DATA.parade = {
    firstDay: 2, window: [0.3, 0.55], ready: 12, len: 14,
    groups: [2, 3], groupSize: [3, 6], bonus: 0.25, patience: 1.6
  };
  DATA.rain = {
    cut: function (temp) { return Math.max(0.5, Math.min(0.8, 0.5 + (17 - temp) * 0.1)); }   // 17°C+ 50% ... 14°C- 80%, linear
  };
  DATA.daily = { cash: [10, 15, 20, 30, 40, 50, 100], profitShare: [0.3, 0.4, 0.5, 0.6, 0.8, 1, 2] };
  SS.now = function () { return Date.now(); };
  SS.dayKey = function (ms) {
    var d = new Date(ms), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };

  /* ------------------------------------------------------------------ *
   * THE TIP POT, SNATCHERS, THE LITTLE GUARD DOG, THE SQUEEZER (rules contract; sim.js owns all of it)
   * ------------------------------------------------------------------
   * TIP POT. A collected tip goes into today's pot, not into cash. The pot is shown all day and poured into cash once, at
   *   closing (before the food truck's day is settled). What a Snatcher takes leaves the pot, never cash.
   *   today.tipPot      the pot right now             today.tipsStolen  what Snatchers got away with today
   *   today.tipsEarned  every tip collected today (gross). Always: tipPot + loot being carried + tipsStolen === tipsEarned
   *   DayResult.tips = what was banked (it is inside profit, as before); DayResult.tipsStolen = what was lost (it is in no sum).
   *   The pot is never saved: like the rest of a running day, a reload goes back to that morning.
   *
   * SNATCHERS (raccoon, gull, fox) come for the pot from day DATA.snatch.firstDay. Visits are fixed by (seed, day):
   *   today.snatch = null (before firstDay) | {
   *     plan: [ { at, kind, side } ],     // at = sim seconds into the day the warning starts; side -1 from the left, +1 from the right;
   *                                       // 0..2 rows. The scripted first visit also carries minPot (its own, smaller pot floor)
   *     done,                             // rows used up (started or dropped)
   *     cur: null | { id, kind, side, phase, t, p, x, loot, flies } }
   *   phase 'warn'  it shows itself at the edge (x = STAND_X + side * enter) for `warn` seconds
   *         'sneak' it comes for the pot: p 0..1, x toward STAND_X; at p 1 the grab is rolled (the dog's one job)
   *         'flee'  it has `loot` and runs back out (p 1..0); at p 0 the loot is gone for good
   *         'run'   it leaves empty-handed for `runOff` seconds (chased, or caught and the loot dropped); not tappable
   *   t = seconds in the phase. WHILE A SNATCHER IS ABOUT (today.snatch.cur, any phase) THE DAY RUNS AT 1x whatever
   *   settings.speed says: Sim.update divides its dt by the speed. So the time to react, the moment of the grab and everything
   *   that can happen meanwhile are the same at 1x, 2x and 3x, and game speed does not change how often a Snatcher gets away.
   *   One tap (Sim.tapSnatcher) stops it in 'warn', 'sneak' or 'flee'; in 'flee' the loot goes back into the pot, to the cent.
   *   A visit waits while the street is taken (a golden bell that is ready or its parade, Mom driving up, one of Sam's stunts, a
   *   menu over the scene via Sim.setHold) or the pot is under minPot x price, and is dropped once the day is past `giveUp` or
   *   it could no longer get away before closing time (so none ever starts that cannot finish).
   *   A parade that turns ready sends a 'warn' / 'sneak' Snatcher away. Closing time (the moment the clock runs out, even while
   *   a line still holds the day open, and Close up early) settles a running one in the player's favour: loot in flight returns.
   *   The day's loss can never pass maxLoss of the day's tips. No Snatcher ever changes a customer.
   *   Sim.setHold freezes Snatchers and Sam's stunts but NOT the stand: a menu that covers the street must pause the day like
   *   a modal does, or keeping it open is a free guard.
   *
   * THE LITTLE GUARD DOG is bought once in the Shop (DATA.dog.cost, from day firstDay), named by the player, and kept through
   *   every franchise. state.dog = null | { name, train: 0..5, days, saves }   (days = business days at your side, saves = Snatchers stopped)
   *   It changes ONE thing: at the grab, the Snatcher succeeds with chance DATA.dog.success[train] (no dog: always).
   *   90 / 72 / 54 / 36 / 18 / 0 percent: an untrained dog is no guarantee, a graduate stops every one. It never scares, slows
   *   or pleases a customer and never changes tips; petting it is art only and must never change the odds.
   *   Dex teaches one trick a visit (state.dealer.trained marks the visit), five in all, at fixed prices; a lesson never fails.
   *
   * THE SQUEEZER: state.settings.squeezer = 'female' | 'male' (default and old saves: 'female', today's ponytail girl).
   *   Looks only. Set with Sim.setSetting('squeezer', v); kept by a new game, franchising and a wipe like every setting.
   *
   * Bus events
   *   'tips'             {pot, delta, reason}  the pot changed. reason 'tip' (+) | 'snatch' (-) | 'return' (+) | 'bank' (-, pot 0)
   *   'tips:bank'        {amount, stolen}      closing: the pot went into cash (a 'cash' with reason 'tip' follows when amount > 0;
   *                                            'cash' reason 'tip' is no longer sent per coin)
   *   'snatcher:warn'    {id, kind, side, eta} one has shown up; it starts moving in eta seconds (real seconds at every speed)
   *   'snatcher:sneak'   {id, kind}
   *   'snatcher:grab'    {id, kind, loot, pot} it took `loot`; pot = what is left
   *   'snatcher:escape'  {id, kind, loot}      it got away with it
   *   'snatcher:caught'  {id, kind, by, returned}   after the grab: the loot is back. by 'tap' | 'close'
   *   'snatcher:chased'  {id, kind, by, phase}      before the grab: nothing taken. by 'tap' | 'dog' | 'parade' | 'close'; phase 'warn' | 'sneak'
   *   'dog:miss'         {id, kind}            the dog did not stop this one (sent with the grab, only when a dog is owned)
   *   'dog:adopt'        {name}      'dog:name' {name}
   *   'dog:train'        {level, trick, chance}     level 1..5 = the new level, trick = its id, chance = a Snatcher's success from now on
   *   'dog:graduate'     {name}                the fifth lesson
   *   'cash' reasons added: 'dog' (adoption). A lesson uses 'dealer'.   'settings' now also carries key 'squeezer'.
   *   The sim sends two toasts of its own: the dog chasing one off, and an escape.
   *
   * SS.Sim
   *   setHold(on) -> bool          the interface covers the street (a menu that does not pause): nothing new starts, running ones freeze
   *   tapSnatcher(id?) -> { ok, phase, returned }   phase = the phase it was in; returned = money back in the pot (0 before the grab)
   *   snatcherInfo() -> null | { id, kind, phase, x, p, side, loot, flies, tappable }
   *   dogInfo() -> { owned, name, train, max, trick (id of the last trick learned, or null), chance (a Snatcher's success now; 1 with no dog),
   *                  days, saves, cost, canBuy, reason }
   *   buyDog(name, {confirmed: true}) -> { ok, reason, name }   shop phases only; without the confirm nothing changes ('Please confirm
   *                                                        first.'); never with the money for supplies and rent (the same guard as Dex's
   *                                                        lessons: 'Keep $X for supplies and rent first.'); name = the name as kept
   *   nameDog(name) -> { ok, reason, name }                free; letters and digits of any alphabet, spaces, ' and -, 12 at most, case
   *                                                        kept; empty (or nothing usable, like an emoji) = a default name: show `name`
   *   trainDog({confirmed: true}) -> { ok, reason, level } Dex must be in town (morning or day), one lesson a visit; in the morning he never
   *                                                        takes the money for supplies and rent
   *   dealerInfo().training -> null (no dog) | { level, max, done, trick: {id, name} | null, next: {id, name, cost} | null, chance, chanceNext,
   *                                              trainedToday, canTrain, reason }   also when Dex is away (canTrain false)
   */
  DATA.snatch = {
    firstDay: 4,
    window: [0.25, 0.8],                 // when the grab would land, as a share of the day at speed 1 (the warning starts earlier)
    giveUp: 0.86, gap: 0.18,             // a visit still waiting at this point of the day is dropped; least time between two grabs
    visits: [0.2, 0.5, 0.3],             // chance of 0 / 1 / 2 visits a day (2 only from the second location on)
    wet: { rainy: 0.5, storm: 0 },       // chance the day's visits happen at all in that weather
    warn: 1.8, enter: 280, flee: 1.3, runOff: 1.2,   // real seconds; world units from the stand; getaway speed factor; real seconds
    minPot: 1, minLoot: 0.1,             // no visit to a pot under minPot x today's price; never for less than minLoot dollars
    maxLoss: 0.4,                        // most of the day's tips so far that can be gone
    kinds: {
      raccoon: { weight: 55, speed: 52, share: [0.2, 0.3] },
      gull: { weight: 30, speed: 95, share: [0.1, 0.18], flies: true },
      fox: { weight: 15, speed: 74, share: [0.35, 0.5], fromLoc: 1 }     // from Meadow Park on
    },
    // first run only: a sure first meeting (at = grab time, like window: its paw lands before the earliest golden bell;
    // minPot = its own, smaller pot floor, so a slow first morning still gets the meeting)
    first: { day: 4, kind: 'raccoon', at: 0.27, side: -1, minPot: 0.25 }
  };
  DATA.dog = {
    firstDay: 4, cost: 40, nameMax: 12,
    names: ['Biscuit', 'Pip', 'Waffles', 'Sunny', 'Mango', 'Pickle'],    // by seed, when the player leaves the name empty
    success: [0.9, 0.72, 0.54, 0.36, 0.18, 0],                           // a Snatcher's success by tricks learned 0..5 (the owner's ladder; no dog = 1)
    train: [{ id: 'sit', name: 'Sit', cost: 10 }, { id: 'paw', name: 'Paw', cost: 15 }, { id: 'roll', name: 'Roll over', cost: 20 },
      { id: 'stay', name: 'Stay', cost: 30 }, { id: 'grad', name: 'Graduation', cost: 35 }]
  };

  /* ------------------------------------------------------------------ *
   * SOUR SAM, THE RIVAL, AND THE STREET SHOWDOWN (rules contract; sim.js owns all of it; numbers in DATA.sam below)
   * ------------------------------------------------------------------
   * WHO HE IS. From the morning of day DATA.sam.firstDay Sour Sam sets up his own stand at SS.W.SAM_X, on whatever spot you
   *   trade at (his tier = today's location index). An old save already past that day meets him on its next morning.
   *   HIS OWN TRADE: people who never looked at your stand buy from him through the day (no bodies are spawned for them: they
   *   come from his side of the street). today.sam.own cups, fixed at opening: tier.par x the weather's traffic x (0.5 + 0.5 x
   *   thirst) x a roll in DATA.sam.own, less ease.cap per ease step, none at easeMax. They arrive evenly with the clock and
   *   stop when you close. It costs you nothing; it is what makes the Showdown a contest.
   *   He also lives off your mistakes. Three kinds of walker end up in his line:
   *     'spill'   someone you turned away (too pricey, line too long, sold out) who can afford his price
   *     'choice'  someone who could buy from you, when he is clearly the better offer (never past a small cap, never while your
   *               bell is ringing)
   *     'jingle'  someone who was not thirsty for you, only while his 'jingle' stunt plays
   *   NEVER: regulars, the food critic, parade groups, the two opening customers, anyone after closing time.
   *   How good he looks to a walker:  edge = w.price * (yours - his) / yours + w.taste * (tier.taste - your taste for them)
   *                                         + w.rep * (tier.rep - your stars) / 5       (positive = Sam looks better)
   *     spill chance  = clamp(spill.base + swing * edge, spill.min, spill.max)
   *     choice chance = clamp(swing * edge, 0, tier.pull), never above shareMax
   *   His line holds queueMax people (SS.W.SAM_SERVE_X + i * SAM_GAP on SAM_QUEUE_LANE); a full line turns the rest away.
   *   A place is theirs from the moment they turn to him (today.sam.queue, so they may still be walking over); someone still on
   *   the way from further off lets a nearer walker in ahead, so draw each customer at its own x, never by queue index.
   *   He pours tier.cap of these customers in a full day at most (his own trade is on top). His customers leave no review, tip,
   *   regular or reputation change.
   *   When you close he closes: his line walks off, the day never waits for him.
   *
   * HIS PRICE follows yours: yours x tier.undercut, held between floor x tier.fair and ceil x tier.fair (so an overpriced stand
   *   leaves him the cheap one, and you only undercut him at his floor). In the morning and after closing it follows the price
   *   buttons at once (Sim.samInfo().price). During the day he answers a price change after `react` sim seconds, never twice
   *   within `reactGap`; pricing at or under him shocks him for `shock` seconds.
   *
   * STUNTS. Each location past the first teaches him one trick (tier.trick); a day has one stunt per unlocked trick, at most
   *   stunts.max, newest first, at times fixed by (seed, day). A stunt waits for a free street (no parade, Snatcher, Mom or menu)
   *   and for your bell to stop ringing, and is dropped if it cannot start within stunts.late seconds. Every stunt is longer
   *   than the rest of the bell's cooldown, so whoever rings the moment the bell is ready answers every stunt in time.
   *     mascot  choice cap x2 and +5 points      sale    his price x0.7
   *     sign    nearly everyone you turn away goes to him      jingle  people who were not thirsty for you may wander to him
   *   YOUR ANSWER: ring the bell. A running stunt ends at once ('sam:trick' by 'bell') and Sam is shocked. A golden bell that
   *   turns ready ends it too (by 'parade'). A stunt nobody answers runs its full length (by 'time') and pays off: the crowd it
   *   drew buys tier.stunt cups from him (less ease.cap per ease step, none at easeMax). The bell is worth ringing.
   *
   * THE 'rival' NEWS DAY becomes Sam's Big Sale while he is on the street: same id and same numbers for your customers; the
   *   event carries sam: true with DATA.sam.sale's title and text, today.sam.sale is true and he pours sale.trade times faster.
   *
   * THE STREET SHOWDOWN. Every `week` trading days (days your stand opened with Sam on the street; closing early counts)
   *   the cups are compared: yours against his (his line, his own trade and his stunts). You win on yours >= his (a tie is
   *   yours). A week in which nobody sold a single cup is no contest (winner 'none'): no trophy, prize, win, loss or ease changes.
   *   The winner holds the trophy (state.sam.trophy). A win pays tier.prize of the last day's spot in cash ('cash' reason
   *   'showdown'; it is in no DayResult profit, like a goal) and brings him back one ease step.
   *   A LOSS GIVES AN EASIER REMATCH: state.sam.ease goes up one step (at most easeMax). Each step: his capacity, his own trade
   *   and his stunt cups -ease.cap, his choice cap -ease.pull, his undercut +ease.undercut. At easeMax he also takes it easy: no
   *   trade of his own, no stunt cups, and he only serves while he is behind you, so any week in which you sell one cup is
   *   yours. Nobody can lose more than easeMax weeks in a row.
   *   Sam never touches cash, stock, stars or regulars: he can never make a run unwinnable.
   *
   * HE JOINS. Win a Showdown whose `week` days were all at the last location and Sam becomes your partner (state.sam.joined):
   *   no rival stand from the next morning, and Sim.serveTime() gains DATA.sam.helper, added to the helper upgrade's speed.
   *   A new franchise starts a fresh rivalry (state.sam is per run; the dog is not).
   *
   * MOODS (Sim.samInfo().mood, today.sam.mood): 'happy' he is your partner; 'shocked' for `shock` seconds (you priced at or
   *   under him, your bell ended his stunt, a parade started, Mom's bags reopened a sold-out stand); 'smug' he leads the week;
   *   'sulking' you lead by more than a fifth of your cups; otherwise 'sour'. At 0-0 the trophy decides: his = smug, yours = sulking.
   *
   * STATE
   *   state.sam = { met, joined, wins, losses, trophy: null | 'you' | 'sam', ease: 0..easeMax,
   *                 week: { n, days, you, sam, top } }      saved; n = Showdown number, days = trading days done (0..week-1),
   *                                                         you / sam = cups so far, top = days of it at the last location
   *   state.today.sam = null (no rival today) | {
   *     tier, price,                    // his list price right now (the sign shows samInfo().price: it includes a running sale)
   *     yours, want: null | { price, at }, lastChange,       // his answer to your price: what he will switch to, and when (clock)
   *     queue: [customerId], serving: null | { id, p },      // his line, index 0 at the counter; p = pour progress 0..1
   *     cups, served,                   // cups today (everything), and customers from your street served
   *     own, ownSold, stuntCups,        // his own trade: the day's cups, how many of them are sold so far, and cups his stunts brought
   *                                     // always: cups = cups poured for his line + ownSold + stuntCups
   *     mood, shockT,                   // shockT = seconds of 'shocked' left
   *     stunts: [ { at, id } ],         // still to come today (at = sim seconds)
   *     trick: null | { id, left },     // the stunt running now
   *     sale, shut }                    // sale = the 'rival' news day; shut = closing time, he has packed up
   *   DayResult.sam = null | { tier, price, cups, week: { n, day, you, sam }, final: null | { winner, you, sam, wins, losses, joined, prize } }
   *     final.winner: 'you' | 'sam' | 'none' (no contest)
   *   Nothing of today.sam is saved (a reload goes back to that morning); week totals only change at closing.
   *
   * Bus events
   *   'sam:arrive'    {}                       his first morning on the street (once per run): the intro beat
   *   'sam:price'     {price, from}            his sign changed during the day (in the morning read samInfo() on 'price')
   *   'sam:mood'      {mood}                   on change only, during the day
   *   'sam:trick'     {id, on, len?, by?}      a stunt starts (on true, len seconds) or ends (by 'time' | 'bell' | 'parade' | 'close')
   *   'sam:queue'     {c, why}                 a customer heads for HIS line. why 'spill' | 'choice' | 'jingle'
   *   'sam:sale'      {c, qty, price, own?}    he sold qty cups to c. Own trade and stunt cups: c is null and own is true
   *   'showdown:day'  {n, day, you, sam}       closing: day 1..week of Showdown n, totals so far (after the phase change)
   *   'showdown:end'  {n, winner, you, sam, wins, losses, prize}   the week is settled. winner 'you' | 'sam' | 'none'
   *   'sam:join'      {}                       Sam becomes your partner
   *   'cash' reasons added: 'showdown' (the prize).
   *
   * SS.Sim
   *   samInfo() -> { present, joined, met, tier, price, list, sale, mood, doing, resting, trick: null | {id, left}, tricks: [ids],
   *                  queue, serving: null | {id, p}, cups, served, week: {n, day, you, sam, left}, wins, losses, trophy, ease, prize,
   *                  arrives }
   *     any phase. present = his stand is on the street now. price = what his sign says (list = without a running sale stunt).
   *     doing: 'away' | 'waiting' | 'pouring' | 'stunt' | 'resting' | 'packing' | 'helping' (he is your partner).
   *     week.you / week.sam include today's running cups during the day; week.day = trading days done, left = days to go.
   *     prize = what winning this week at today's spot pays. arrives = the day he first shows up (0 once he has).
   */
  SS.W.SAM_X = 205; SS.W.SAM_LANE = 0.24;          // Sour Sam's stand; his price sign must stand above head height (CHAR_H)
  SS.W.SAM_SERVE_X = 262; SS.W.SAM_GAP = 40;       // his line runs to the RIGHT of him: 262, 302, 342
  SS.W.SAM_QUEUE_LANE = 0.28;                      // one lane-step behind your line
  DATA.sam = {
    firstDay: 6, week: 7, easeMax: 3, helper: 0.6,
    queueMax: 3,                                   // people at his stand, counting the one being served
    react: 5, reactGap: 10, shock: 4,              // sim seconds
    floor: 0.7, ceil: 1.2,                         // his price limits, x tier.fair
    w: { price: 0.5, taste: 0.35, rep: 0.15 }, swing: 1.5,
    shareMax: 0.25,                                // no choice chance ever passes this, stunt or not
    spill: { min: 0.15, base: 0.5, max: 0.9 },
    ease: { cap: 0.15, pull: 0.25, undercut: 0.03 },                     // per ease step
    // by today's location index. cap = customers from YOUR street he can pour in a day; par = cups of his own trade on a fair
    // day (people who never looked at your stand); stunt = cups a stunt brings him when it runs its full length
    tiers: [
      { fair: 1.0, cap: 18, par: 24, stunt: 0, taste: 0.55, rep: 2.4, undercut: 0.95, pull: 0.06, prize: 10 },                     // Maple Street
      { fair: 1.15, cap: 30, par: 36, stunt: 5, taste: 0.62, rep: 3.0, undercut: 0.92, pull: 0.08, prize: 20, trick: 'mascot' },   // Meadow Park
      { fair: 1.6, cap: 40, par: 60, stunt: 5, taste: 0.7, rep: 3.5, undercut: 0.9, pull: 0.1, prize: 40, trick: 'sale' },         // Driftwood Beach
      { fair: 2.6, cap: 46, par: 64, stunt: 5, taste: 0.78, rep: 4.0, undercut: 0.88, pull: 0.12, prize: 90, trick: 'sign' },      // Downtown Plaza
      { fair: 2.4, cap: 70, par: 98, stunt: 8, taste: 0.86, rep: 4.5, undercut: 0.85, pull: 0.15, prize: 180, trick: 'jingle' }    // Starlight Carnival
    ],
    own: [0.9, 1.1],                               // the day's luck on his own trade
    tricks: {
      mascot: { name: 'Dancing pickle', len: 10, pull: 2, add: 0.05 },
      sale: { name: 'Flash sale', len: 12, price: 0.7 },
      sign: { name: 'Giant arrow sign', len: 10, spill: 0.95 },
      jingle: { name: 'Jingle', len: 8, cold: 0.25 }
    },
    stunts: { window: [0.15, 0.85], gap: 0.2, max: 3, late: 6 },
    sale: { title: 'Sour Sam\'s Big Sale', desc: 'Sam is selling cheap today. People are pickier about price.', trade: 1.25 },
    moods: ['sour', 'smug', 'sulking', 'shocked', 'happy']
  };

  /* ------------------------------------------------------------------ *
   * STATE SHAPE (SS.state). Created and owned by sim.js; everyone else reads.
   * ------------------------------------------------------------------
   * SS.state = {
   *   v: 1, seed: int,
   *   phase: 'title'|'prep'|'day'|'results',
   *   day: 1,
   *   cash: 20, lifetimeEarnings: 0, lifetimeCups: 0,
   *   reputation: 2.0,                          // 0..5
   *   location: 'street', unlockedLocations: ['street'],
   *   upgrades: { pitcher:0, juicer:0, cooler:0, stand:0, awning:0, sign:0, tipjar:0, helper:0, speaker:0 },
   *   flavor: 'classic', flavors: ['classic'],
   *   stock: { lemons, sugar, ice, cups },      // units (may be fractional inside; UI shows Math.floor)
   *   cart:  { lemons, sugar, ice, cups },      // PACKS to buy this morning; paid when the day starts
   *   recipe: { lemons: 4, sugar: 4, ice: 2 },
   *   price: 1.00,
   *   market: { lemons, sugar, ice, cups },     // today's PACK prices
   *   forecast: { type, temp, confidence },     // morning forecast (confidence 0..1); actual weather may differ
   *   weather: { type, temp },                  // actual; valid from day start
   *   event: null | { id, title, desc, icon, known },
   *   milestonesDone: [ids],
   *   stats: { days, bestProfit, bestCups, tips, served },
   *   history: [ { day, profit, revenue, cups, weather, location } ],   // most recent 30
   *   today: null | DayRuntime,                 // only during phase 'day'
   *   lastResult: null | DayResult,             // set when the day ends
   *   settings: { sfx: true, music: true, speed: 1, reducedMotion: false },
   *   tutorial: { done: false },
   *   won: false,
   *   regulars: [Regular],                      // at most 12, oldest first
   *   boosts: [boostId],                        // Dex's boosts active for the coming day (prep) or the current day (day); cleared when the day ends
   *   dealer: null | { day, offers: [ { id, kind, sold } ] },  // Dex's stock for state.day (kind 'boost' | 'limited'); null on day 1 and on days he does not visit
   *   boostCost: 0,                             // what the boosts in state.boosts cost (goes on that day's DayResult)
   *   dog: null | { name, train, days, saves }, // the little guard dog (see THE TIP POT ... above)
   *   sam: { met, joined, wins, losses, trophy, ease, week: { n, days, you, sam, top } },   // Sour Sam and the Street Showdown (see SOUR SAM above)
   *   nextRegular: 1                            // number for the next regular's id ('r' + n)
   * }
   * stats also holds bestStreak: the longest streak any regular ever reached (for the 'streak' milestone).
   *
   * Regular -------------------------------------------------------------
   * {
   *   id,                       // 'r1', 'r2', ... never reused
   *   name, kind, seed,         // kind and seed are fixed, so a regular looks the same every visit
   *   streak,                   // happy visits in a row; multiplier = SS.loyaltyMult(streak)
   *   best,                     // longest streak they ever had
   *   visits,                   // total visits
   *   strikes,                  // unhappy visits in a row; two and they stop coming
   *   since, lastDay            // day they became a regular, last day they visited
   * }
   *
   * DayRuntime (state.today) -------------------------------------------
   * {
   *   clock, t,                 // seconds elapsed, and clock / SS.DAY_LENGTH in 0..1
   *   customers: [Customer],
   *   queue: [customerId],      // index 0 is being served
   *   serving: null | { id, p },            // p = pour progress 0..1
   *   pitcher: { cups, max, brew },         // brew = null, or 0..1 progress of the batch being mixed
   *   sold, revenue, tipsEarned,
   *   tips: [ { id, x, lane, amount, ttl } ],   // coins on the ground waiting to be collected
   *   bell: { cd, max, active },            // cd = cooldown seconds left; active = seconds of effect left
   *   soldOut: null | 'lemons'|'sugar'|'ice'|'cups',
   *   weatherNow: { type, temp },           // can change mid-day
   *   missed: { pricey, wait, soldout, quit },
   *   hourly: [9 numbers],                  // cups sold per hour bucket
   *   loyalty                               // loyalty bonus money regulars have paid today
   * }
   *
   * Customer ------------------------------------------------------------
   * {
   *   id, kind, seed,           // seed drives the look (renderer derives colours/hair/outfit from it)
   *   x, lane, dir,             // dir: 1 walking right, -1 walking left
   *   speed,                    // world units / second right now (0 when standing)
   *   state: 'walk'|'approach'|'queue'|'order'|'leave'|'rival',   // 'rival' = walking to, or standing in, Sour Sam's line
   *   sam, samDrink,            // sam: this customer went to Sour Sam; samDrink: the cup in their hand is his
   *   stateT,                   // seconds in the current state
   *   hasDrink,                 // carrying a cup (after buying)
   *   mood,                     // -1..1
   *   patience,                 // 0..1 left while waiting in line
   *   bubble: null | { type, ttl, max },
   *     // bubble types: thirsty pricey wait soldout happy love meh angry sour sweet watery warm tip star
   *   qty,                      // cups this customer orders (1..4)
   *   regularId,                // null, or the Regular id this customer is
   *   streak, mult              // for regulars: streak and SS.loyaltyMult(streak) as they walk in (0 and 1 otherwise)
   * }
   *
   * DayResult (state.lastResult) ---------------------------------------
   * {
   *   day, location, weather: {type, temp}, event,
   *   cups, revenue, tips, ingredientCost, rent, profit,
   *   people: { passed, served, pricey, wait, soldout, quit },
   *   satisfaction,             // 0..1
   *   repBefore, repAfter,
   *   reviews: [ { text, mood, kind, who } ],   // up to 6, who = customer kind
   *   topFeedback,              // 'great'|'sour'|'sweet'|'watery'|'warm'|'pricey'|'slow'|'cheap'|'quiet'
   *   advice,                   // one plain sentence the player can act on tomorrow
   *   hourly: [9 numbers],
   *   spoiled: { lemons, ice }, // lost overnight
   *   milestones: [ids],        // completed today
   *   bestDay: bool, cashAfter,
   *   loyalty,                  // loyalty bonus regulars paid today (included in profit)
   *   boostCost,                // what Dex's boosts for this day cost (included in profit)
   *   boosts: [boostId],        // boosts that were active
   *   regulars: [ { id, name, kind, outcome, streak, mult, bonus, reason } ]
   *     // everyone who was or became a regular today. outcome: 'new' | 'streak' | 'broken' | 'saved' | 'lost' | 'closed' | 'away'
   *     // ('closed' = came by but the stand closed before they were served: streak kept, the visit counts)
   *     // ('away' = a regular who did not come today; listed only when they had a streak of 3 or more, so the player notices)
   * }
   */

  /* ------------------------------------------------------------------ *
   * MODULE APIS
   * ------------------------------------------------------------------
   * SS.Sim  (js/sim.js — pure logic, no DOM)
   *   init()                      create SS.state (phase 'title'); read settings from any save
   *   hasSave() -> bool           saveSummary() -> {day, cash, reputation, location} | null
   *   newGame()                   fresh state, then startPrep()
   *   continueGame()              restore the save into phase 'prep'
   *   save()  wipeSave()
   *   setSetting(key, value)      'sfx'|'music'|'speed'|'reducedMotion'; emits 'settings'
   *   setBounds(minX, maxX)       visible world range, used for spawn / despawn
   *   -- prep --
   *   startPrep()                 roll market, forecast and event for state.day, pre-fill the cart; phase 'prep'
   *   setCart(item, packs)        clamps to what cash allows; emits 'cart'
   *   restock(cups) -> cart       fill the cart for that many cups on top of the pantry, within budget; emits 'cart'
   *   cartCost() -> number
   *   prepInfo() -> { cost, cashAfter, rent, stockAfter:{...units}, maxCups, limiting, costPerCup, canStart, reason,
   *                   truckRent, truckShut, truckCity }   cashAfter also takes off the truck's rent unless the cart leaves too little for it (truckShut)
   *   setRecipe(key, value)       emits 'recipe'
   *   setPrice(p)                 allowed in prep and during the day; emits 'price'
   *   setFlavor(id)
   *   canStartDay() -> {ok, reason}
   *   startDay()                  pays cart + rent, fixes the weather, mixes the first pitcher, phase 'day'
   *   -- day --
   *   update(dt)                  advance the day by dt sim-seconds; ends the day itself
   *   ringBell() -> bool          pulls in passers-by for a few seconds (cooldown)
   *   tapStand() -> bool          speeds up the batch being mixed, or the cup being poured when nothing is mixing
   *   collectTip(id) -> bool
   *   closeEarly()                end the day now
   *   -- results --
   *   nextDay()                   overnight spoilage, day + 1, startPrep()
   *   -- shop (prep or results) --
   *   upgradeInfo(id) -> { level, max, next: {cost,label,value}|null, canAfford }
   *   buyUpgrade(id) -> { ok, reason }
   *   locationInfo(id) -> { unlocked, current, canUnlock, reason }
   *   unlockLocation(id) -> { ok, reason }      setLocation(id) -> { ok, reason }   (refused in prep once Dex's boosts are bought: they are priced for this spot)
   *   flavorInfo(id) -> { owned, current, canBuy, reason }
   *   buyFlavor(id) -> { ok, reason }
   *   milestoneProgress(id) -> { value, target, pct, done }
   *   cupsPerPitcher()  brewTime()  serveTime()  rent()      (serveTime: the helper upgrade, plus Sour Sam once he is your partner)
   *   -- regulars --
   *   regularsInfo() -> [ { id, name, kind, seed, streak, best, visits, mult, since, lastDay } ]   best streaks first
   *   -- Dex the Dealer: he visits SOME days only (never day 1, always day 2, then about 45% of days and never more than
   *      3 days in a row away; TUNE.dexChance / dexGap in sim.js). A limited flavor comes on about half his visits from day 3
   *      (never more than 3 visits in a row without one, while you still lack some; TUNE.limitedChance / limitedGap).
   *      On a visit day he is open in 'prep' and 'day'; gone in 'results', on day 1 and on days he stays away.
   *      Whether he comes is fixed by (seed, day): a reload never changes it. --
   *   dealerInfo() -> { present, line, offers: [ { id, kind, name, desc, icon, color, cost, sold, canBuy, reason } ], active: [boostId] }
   *       line = one short thing Dex says today (changes daily). kind 'limited' offers carry the flavor's color.
   *       On a day he stays away: present false, line '', offers [] (active still lists boosts already working).
   *   buyDeal(id) -> { ok, reason }   id is a boost id or a limited flavor id from today's offers ('Dex is not in town today.' when he stays away)
   *       In the morning Dex never takes the cash Grandma would have to replace (keep enough for a few cups of supplies).
   *       Hype Squad is not sold late in the day, when regulars could no longer reach the stand.
   *   boostActive(id) -> bool
   *
   * SS.Render (js/render.js)  owns both canvases, SS.view and SS.env, and calls, in order:
   *   SS.Sky.draw(ctx, view, env)            full-canvas sky: gradient, stars, sun, moon, clouds
   *   SS.Backdrops.drawBack(ctx, view, env)  everything behind the actors, including the ground
   *   SS.Actors.draw(ctx, view, env)         stand, vendor, customers, tips, speech bubbles
   *   SS.Backdrops.drawFront(ctx, view, env) props in front of the actors
   *   SS.Sky.drawWeather(ctx, view, env)     rain, wind, heat haze, light grade, lightning, vignette
   *   SS.FX.draw(fxCtx, view, env)           particles on the overlay canvas ABOVE the DOM UI
   * Each module may also expose update(dt, view, env); Render calls it once per frame before drawing.
   *
   * SS.view = {
   *   w, h, dpr,                 // canvas size in CSS px; contexts are pre-scaled by dpr
   *   scale,                     // px per world unit
   *   camX,                      // world x at the centre of the free area
   *   x0, x1,                    // world x at the left / right canvas edge (draw at least this range)
   *   groundY,                   // px y of the BACK edge of the sidewalk (where walls meet the ground)
   *   sidewalkH,                 // px depth of the sidewalk band (SS.W.SIDEWALK_H * scale)
   *   toX(wx) -> px,  toWorldX(px) -> wx,
   *   laneY(lane) -> px          // feet position for that lane
   *   laneScale(lane) -> px per world unit for something standing on that lane (fake perspective)
   * }
   * SS.env = {
   *   loc,                       // location id
   *   phase,
   *   dayT,                      // cyclic 0..1.6 : 0 sunrise, 0.5 noon, 1.0 sunset, 1.12 dusk, 1.3 deep night, 1.6 = 0
   *   weather: { type, temp, wet, heat, cloud, storm },  // wet/heat/cloud/storm are smoothed 0..1 intensities
   *   wind,                      // -1..1
   *   t, dt,                     // visual clock seconds and frame delta (both 0-safe; frozen while paused)
   *   reduced                    // true = tone motion down
   * }
   *
   * SS.Actors.hit(sx, sy) -> null | {type:'tip', id} | {type:'dealer'} | {type:'stand'}   // screen-space hit test, in that priority
   *   ('dealer' only once he is set up, from 'ready': not while he is rolling in or setting up, not while packing up)
   * SS.Actors.dealerPos() -> null | {x, y, h, tx, ty}   where Dex and his trunk are drawn right now (moves during his entrance/exit)
   * SS.Actors.dealerReady() -> bool   true once Dex is fully set up today (after 'dealer:setup' 'ready'); false while absent or mid-show
   *
   * SS.FX   (js/fx.js)   listens to the bus by itself. Also:
   *   shake(magPx, seconds)  shakeOffset() -> {x, y}
   *   floatText(text, sx, sy, {color, size})   confetti({x, y, count})   burst(kind, sx, sy, opts)
   *   coinsTo(sx, sy, target, count)           target = DOM element or {x, y}
   *
   * SS.Audio (js/audio.js)  listens to the bus by itself. Also:
   *   unlock()  call from the first user gesture     play(name, opts)
   *
   * SS.UI   (js/ui.js)  shell: HUD, title, day bar, modals, toasts, banners, tutorial, settings, win screen
   *   init()
   *   openModal({ id, title, icon, body: HTMLElement, wide: bool, onClose }) -> close()
   *   closeModal()
   *   toast(text, kind, icon)
   *   confirm({ title, text, yes, no }) -> Promise<bool>
   *
   * SS.Screens (js/screens.js)  renders prep and results into #sheet, plus shop / map / goals modals
   *   init()
   *   open(name)                 'shop' | 'map' | 'goals' | 'dealer' | 'legal' | 'campaign' (food truck) | 'custom' (customise)
   *
   * SS.Vehicles (js/vehicles.js)  the food truck and Mom's car; see the expansion contract above.
   *   drawTruck(ctx, look, opts)            side view, origin at the ground under the middle of the truck, facing +x, in world-ish units (1 = 1px at scale 1)
   *   drawPostcard(ctx, w, h, cityId, t, look, opts)   a little live scene of the truck trading in that city (campaign screen)
   * SS.Actors.drawStandPreview(ctx, w, h, look, t)    the stand with a given stand look (customise screen)
   * SS.Mascot (js/mascot.js)  name, svg, sprite(px), draw(ctx, x, y, size, opts)
   *
   * SS.ICONS (js/icons.js)  { name: '<svg viewBox="0 0 48 48" ...>...</svg>' }
   *
   * DOM contract (index.html holds the containers; `hidden` attribute shows / hides them)
   *   #hud #daybar #title #modal-root #toast-root #banner-root #coach-root   -> ui.js
   *   #sheet (data-mode "dock" | "center"; children .sheet-body + .sheet-foot) -> screens.js
   *   #hud-cash, #hud-rep     ids ui.js gives the cash and reputation readouts (FX flies coins / stars to them)
   *   #game[data-phase]       set by main.js on every phase change, for CSS
   *   data-tut="market|recipe|price|open|next"  anchors screens.js puts on prep / results sections,
   *   data-tut="bell|speed"                     anchors ui.js puts on day-bar controls (tutorial bubbles point at them)
   */

  /* ------------------------------------------------------------------ *
   * DOM helpers (only touch `document` when called, so node can load this file)
   * ------------------------------------------------------------------ */
  /** hyperscript: SS.h('button', {class:'btn', onclick: fn}, 'Label', childEl) */
  SS.h = function (tag, props) {
    var el = document.createElement(tag), k, v;
    if (props) {
      for (k in props) {
        v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;            // trusted markup only (icons)
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    var kids = Array.prototype.slice.call(arguments, 2).flat(Infinity);
    for (var i = 0; i < kids.length; i++) {
      var kid = kids[i];
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  };

  /** icon markup: SS.icon('lemon') -> '<span class="ico" aria-hidden="true"><svg…></span>' */
  SS.icon = function (name, cls) {
    var svg = (SS.ICONS && SS.ICONS[name]) ||
      '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="14" fill="currentColor" opacity=".35"/></svg>';
    return '<span class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + svg + '</span>';
  };
  SS.iconEl = function (name, cls) { var t = document.createElement('template'); t.innerHTML = SS.icon(name, cls); return t.content.firstChild; };

  /** five-star rating markup with partial fill; value 0..5 */
  SS.starsHTML = function (value) {
    var pct = SS.clamp(value / 5, 0, 1) * 100, row = '';
    for (var i = 0; i < 5; i++) row += SS.icon('star');
    return '<span class="stars" role="img" aria-label="' + (Math.round(value * 10) / 10) + ' out of 5 stars">' +
      '<span class="stars-off">' + row + '</span><span class="stars-on" style="width:' + pct.toFixed(1) + '%">' + row + '</span></span>';
  };

  /** animate a number inside el toward `to`. fmt defaults to SS.fmtMoney. */
  SS.countTo = function (el, to, opts) {
    opts = opts || {};
    var fmt = opts.fmt || SS.fmtMoney, ms = opts.ms == null ? 600 : opts.ms;
    var from = typeof el._ssv === 'number' ? el._ssv : (opts.from == null ? to : opts.from);
    if (el._ssRaf) cancelAnimationFrame(el._ssRaf);
    if (SS.reduced() || ms <= 0 || from === to) { el._ssv = to; el.textContent = fmt(to); return; }
    var t0 = performance.now();
    (function tick(now) {
      var p = SS.clamp((now - t0) / ms, 0, 1), v = SS.lerp(from, to, SS.ease.outCubic(p));
      el._ssv = v; el.textContent = fmt(v);
      if (p < 1) el._ssRaf = requestAnimationFrame(tick); else { el._ssv = to; el.textContent = fmt(to); el._ssRaf = 0; }
    })(t0);
  };

  /** − value + control. Returns the element; el.set(v) updates it silently.
   *  SS.stepper({ value, min, max, step, fmt, label, onChange(v) }) */
  SS.stepper = function (o) {
    var step = o.step || 1, fmt = o.fmt || String, v = o.value;
    var out = SS.h('output', { class: 'stepper-val', 'aria-live': 'polite' }, fmt(v));
    var timer = 0;
    function snap(n) { return SS.clamp(Math.round(n / step) * step, o.min, o.max); }
    function bump(d) {
      var n = snap(v + d * step);
      if (n === v) return false;
      v = n; out.textContent = fmt(v); sync();
      out.classList.remove('bump'); void out.offsetWidth; out.classList.add('bump');
      SS.sfx('tick');
      if (o.onChange) o.onChange(v);
      return true;
    }
    // A tap bumps once, on click, so a thumb swipe that starts on a button scrolls the sheet instead.
    // Only a still press repeats, after a moment; the click that ends a repeat or a drag is swallowed.
    var press = null;
    function hold(d) {
      return function (e) {
        if (e.button > 0) return;
        e.preventDefault();
        stop();
        var delay = 340, p = press = { x: e.clientX, y: e.clientY, skip: false };
        timer = setTimeout(function again() {
          if (!bump(d)) return;
          p.skip = true; delay = Math.max(45, delay * 0.78);
          timer = setTimeout(again, delay);
        }, 400);
      };
    }
    function stop() { clearTimeout(timer); timer = 0; }
    function moved(e) { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { press.skip = true; stop(); } }
    function tap(d) { return function () { var p = press; press = null; if (!p || !p.skip) bump(d); }; }
    // keys bump on keydown (and repeat while held); cancelling keyup too keeps Space from also firing a click
    function key(d) { return function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (e.type === 'keydown') bump(d); } }; }
    var minus = SS.h('button', { class: 'stepper-btn', type: 'button', 'aria-label': 'Less ' + (o.label || ''), onpointerdown: hold(-1), onclick: tap(-1), onkeydown: key(-1), onkeyup: key(-1) }, '−');
    var plus = SS.h('button', { class: 'stepper-btn', type: 'button', 'aria-label': 'More ' + (o.label || ''), onpointerdown: hold(1), onclick: tap(1), onkeydown: key(1), onkeyup: key(1) }, '+');
    function sync() { minus.disabled = v <= o.min; plus.disabled = v >= o.max; }
    var el = SS.h('div', { class: 'stepper', role: 'group', 'aria-label': o.label || '' }, minus, out, plus);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { minus.addEventListener(n, stop); plus.addEventListener(n, stop); });
    [minus, plus].forEach(function (b) { b.addEventListener('pointermove', moved); });
    el.set = function (n, max) { if (max != null) o.max = max; v = SS.clamp(n, o.min, o.max); out.textContent = fmt(v); sync(); };
    el.get = function () { return v; };
    sync();
    return el;
  };

  SS.state = SS.state || null;
})();
