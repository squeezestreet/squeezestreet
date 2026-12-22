/* Squeeze Street — audio.js
 * Every sound is synthesised live with the Web Audio API. No audio files.
 *
 * SS.Audio = {
 *   unlock()            call from a user gesture; creates / resumes the AudioContext (cheap to call again).
 *                       audio.js also calls it itself on pointerup / touchend / click / keydown.
 *   play(name, opts)    one-shot effect. opts: { pitch, gain, delay, duration, qty, kind }. Unknown names do nothing.
 *                       names: click tab tick open close error tally whoosh (the interface: a tap, a tab, a slider step,
 *                              a sheet opening and closing, a refusal, a results row, a screen change)
 *                              coin clink tip ting pour ice serve squeeze squish ding bell pop spend blip
 *                              chirp yum sour low pricey sigh aww hm grumble hi (customer moods: happy, delighted, too
 *                              sour, let down, too dear, tired of waiting, nothing left, walking on, storming off, a regular)
 *                              trombone fanfare win chaching jingle chime thunder gust news ready meter
 *                              welcome streak crack shield farewell loyal powerup
 *                              dexroll brake latch plink neon tada rolloff (Dex setting up: 'dealer:setup')
 *                              groceries mom door horn truckbuy travel paint equip rent (truck, customising, Mom's groceries;
 *                              brake with { kind: 'car' } is a car pulling up, door its door shutting)
 *                              perfect nice nope (the squeeze meter; perfect climbs with opts.combo)
 *                              franchise perk legend chapter (franchising, Golden Zest perks, Chapter 2)
 *                              whistle parade goldbell cheer (the Golden Bell Parade: the drum major's whistle, the band
 *                              striking up, the bell turning gold, a group served)
 *                              megaphone windchime rainbow friendly golden ringend (the special rings) itemget swap exchange (items)
 *                              phoneUp appOpen appBack (the morning phone) squeezer ({ kind: 'male' | 'female' }: the Squeezer's whistle)
 *                              toss potcoin potpour potback (the tip pot) bark growl yip pant whine dogsigh dogpet dogtag dogget
 *                              dogsit dogpaw dogroll dogstay doggrad graduate (the dog and its five lessons)
 *                              rac- gull- fox- + warn sneak wind grab away caught shoo (the three Snatchers, seven sounds each)
 *                              samarrive samsour samsmug samsulk samwha samhappy samcoin samchalk samscore sammascot samsale
 *                              samsign samjingle showdown showwin showlose samjoin (Sour Sam and the Street Showdown)
 * }
 * Listens to the bus by itself (sales, bells, weather, phases, settings, pause) and runs the
 * generative music and the location / weather ambience on a lookahead scheduler.
 * The family (core.js ART DIRECTION CONTRACT): soft mallets, plucks, pops and whistles; noise is always filtered and short.
 * Loudness comes in tiers, checked on the offline table (SS.Audio._): interface ticks quietest, everyday street sounds
 * under the coin, notable moments (the bell, a batch, a regular) over it, celebrations on top, and nothing reaches the clip.
 * Sounds landing in the same instant share the room (cue) instead of stacking into a wall.
 * Every graph builder takes a mix made by makeMix(ctx), so the same code renders through an
 * OfflineAudioContext for tests (SS.Audio._).
 *
 * Signal path:  voices -> sfx | music -> tone (closes down at night) -> duck | ambience  ->  master -> compressor -> soft clip -> out
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var SS = (root.SS = root.SS || {});
  var AC = root.AudioContext || root.webkitAudioContext;
  var doc = root.document;
  var rnd = Math.random;

  var LV = { master: 1, music: 0.27, amb: 0.45 };
  var CAP = 32;                        // everyday effects are refused above this many live effect voices
  var HARD = 96;                       // nothing at all (music included) is scheduled above this
  var NONE = {};
  var KEY = 53;                        // MIDI F3: the whole game is in F major
  var PENTA = [0, 2, 4, 7, 9], MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];
  var CLIMB = [0, 3, 5, 8, 10, 12, 15, 17];        // semitones from A: quick sales walk up the F pentatonic

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mtof(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function setting(k) { var s = SS.state && SS.state.settings; return !s || s[k] !== false; }
  function speed() { var s = SS.state && SS.state.settings; return s && s.speed > 0 ? Math.min(3, s.speed) : 1; }

  /* ------------------------------------------------------------------ *
   * Node helpers
   * ------------------------------------------------------------------ */
  function gn(c, v) { var g = c.createGain(); g.gain.value = v; return g; }
  function bq(c, type, f, q) { var b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; }
  function os(c, type, f) { var o = c.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  function nz(m, kind) { var s = m.ctx.createBufferSource(); s.buffer = kind ? noiseBuf(m, kind) : m.noise; s.loop = true; return s; }
  function pan(c, v) { if (!c.createStereoPanner) return gn(c, 1); var p = c.createStereoPanner(); p.pan.value = v; return p; }
  function chain() { for (var i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); }
  function ms() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function ftom(f) { return 69 + 12 * Math.log(f / 440) / Math.LN2; }
  function echo(c, time, fb, wet, out) {
    var inp = gn(c, wet), d = c.createDelay(1), f = gn(c, fb), lp = bq(c, 'lowpass', 2600);
    d.delayTime.value = time;
    chain(inp, d, lp, out); chain(lp, f, d);
    inp.time = d.delayTime;
    return inp;
  }
  /** 'pink' or 'brown' noise for nz(m, kind) and hiss(): 4 s, peak 1, made on first use, its loop seam cross-faded (white is m.noise).
   *  Two sources started at different offsets give a wide bed that still sums to mono. */
  function noiseBuf(m, kind) {
    if (m[kind]) return m[kind];
    var c = m.ctx, n = c.sampleRate * 4, K = Math.round(c.sampleRate * 0.03), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0), pre = new Float32Array(K), b0 = 0, b1 = 0, b2 = 0, pk = 0, i, w, v;
    for (i = -K; i < n; i++) {
      w = rnd() * 2 - 1;
      if (kind === 'brown') v = b0 = (b0 + 0.02 * w) / 1.02;
      else { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; v = b0 + b1 + b2 + w * 0.1848; }
      if (i < 0) pre[i + K] = v; else d[i] = v;
    }
    for (i = 0; i < K; i++) d[n - K + i] += (pre[i] - d[n - K + i]) * i / K;       // the end runs into what came just before the start
    for (i = 0; i < n; i++) if (Math.abs(d[i]) > pk) pk = Math.abs(d[i]);
    for (i = 0; i < n; i++) d[i] /= pk;
    return (m[kind] = buf);
  }

  /* The room, shared by effects, music and far-off ambience: one reverb, built by room() below as a delay network or, if asked,
     as a convolver. The convolver's impulse is made at the context's own rate: 12 ms of nothing, seven sparse early taps inside
     55 ms, then left and right noise (decorrelated) falling 60 dB in 1.5 s while a low-pass closes, so the top dies first as in a
     small wooden room. Always the same room (its own generator) and the same level on every browser (the convolver's own
     normalising is off). Either kind: pink noise sent at 1 comes back as loud as it went in, and since the room is dark, bright
     sounds come back quieter. lite: 0.9 s, mono. */
  var IR = {};
  function impulse(sr, lite) {
    var id = sr + (lite ? 'l' : ''), t60 = lite ? 0.9 : 1.5, n = Math.round(sr * t60 * 1.05), F = Math.round(sr * 0.05), k32 = 32000 / sr, s = 20240607, out = [], ch, b, lp, hp, i, k, t, e;
    function r() { s = (s * 1664525 + 1013904223) | 0; return (s >>> 0) / 4294967296; }
    if (IR[id]) return IR[id];
    for (ch = 0; ch < (lite ? 1 : 2); ch++) {
      b = new Float32Array(n); lp = hp = e = 0;
      for (k = 0; k < 7; k++) b[Math.floor(sr * (0.016 + 0.039 * r()))] += (r() < 0.5 ? -1 : 1) * (0.5 - 0.05 * k);
      for (i = Math.round(sr * 0.032); i < n; i++) {
        t = i / sr;
        lp += Math.min(1, (0.5 * Math.exp(-t * 2.2 / t60) + 0.06) * k32) * (r() * 2 - 1 - lp); hp += 0.02 * k32 * (lp - hp);
        b[i] += (lp - hp) * Math.pow(10, -3 * t / t60) * 0.6 * (i > n - F ? (n - i) / F : 1);
      }
      for (i = 0; i < n; i++) e += b[i] * b[i];
      for (e = 0.58 / Math.sqrt(e), i = 0; i < n; i++) b[i] *= e;
      out.push(b);
    }
    return (IR[id] = out);
  }
  function setRoom(m) {                                 // (called again if lite mode switches on)
    var c = m.ctx, ir = impulse(c.sampleRate, BAKE.lite), buf = c.createBuffer(ir.length, ir[0].length, c.sampleRate), i;
    for (i = 0; i < ir.length; i++) buf.getChannelData(i).set(ir[i]);
    if (BAKE.lite) { m.conv.channelCountMode = 'explicit'; m.conv.channelCount = 1; }
    m.conv.buffer = buf;
  }
  /* The same room as a delay network, at a small part of the convolver's cost: delay lines (the shortest 12.5 ms, so nothing sounds
     for the first 12 ms, then a handful of sparse echoes inside 55 ms) feed each other through a lossless mix. On every pass each
     line loses a little level and, through a one-pole low-pass, more of its top: the echoes thicken into a tail that falls 60 dB in
     1.5 s, the top first. The lines sound left and right in turn. The input filter cuts below 250 Hz and sets the level.
     All lines travel as one many-channel bus, and that bus is the only way round: a browser that works a loop out one block late
     (Chrome: 128 frames, counted into each line's length below) is then late at the same place every time. Wired line to line,
     the lateness fell on different paths from one context to the next and no two renders of the room measured alike. */
  var NET = { lv: 0.53, T: [0.0125, 0.0163, 0.0217, 0.0289, 0.0383] };
  function network(m) {
    var c = m.ctx, T = NET.T, N = T.length, q = 128 / c.sampleRate, a = Math.exp(-6.2832 * 5000 / c.sampleRate), w = 6.2832 * 250 / c.sampleRate, cs = Math.cos(w), a0 = 1 + Math.sin(w) / 1.4142, k = NET.lv * (1 + cs) / 2 / a0,
      inp = c.createIIRFilter([k, -2 * k, k], [1, -2 * cs / a0, (2 - a0) / a0]), bus = c.createChannelMerger(N), split = c.createChannelSplitter(N), all = gn(c, -2 / N), out = c.createChannelMerger(2), i, d, lp;
    inp.channelCount = 1; inp.channelCountMode = 'explicit';
    bus.connect(split);
    for (i = 0; i < N; i++) {
      d = c.createDelay(0.1); d.delayTime.value = T[i];
      lp = c.createIIRFilter([Math.pow(10, -3 * (T[i] + q) / 1.6) * (1 - a)], [1, -a]);   // 1.6 s before the low-pass: 1.5 s at 500 Hz
      inp.connect(d); split.connect(d, i); split.connect(all, i); all.connect(d);   // each line hears the input, itself, and minus 2/N of them all: energy moves between the lines, none is added
      d.connect(lp); lp.connect(bus, 0, i);
      if (2 * i + 1 !== N) split.connect(out, i, (i > N / 2 ? i + 1 : i) & 1);   // left, right, (the middle line of an odd count only feeds the others,) left, right
    }
    out.connect(m.master);
    return inp;
  }
  /* ROOM.ir = true builds the convolver the audio plan drew instead. Measured on the 60 s busy day it makes the whole engine cost
     2.5 times today's (1.6 times with the lite impulse; the limit is 1.3), where the network stays inside. The network is also what
     a browser without a working ConvolverNode gets. */
  var ROOM = { ir: false };
  function room(m) {
    var c = m.ctx, inp;
    m.conv = null;
    if (ROOM.ir) {
      try {
        inp = gn(c, 1); m.conv = c.createConvolver(); m.conv.normalize = false; setRoom(m);
        chain(inp, m.conv, bq(c, 'highpass', 250, 0.7), bq(c, 'lowpass', 7000, 0.7), m.master);
        return inp;
      } catch (e) { m.conv = null; }
    }
    try { return network(m); } catch (e2) { inp = gn(c, 1); inp.connect(echo(c, 0.23, 0.3, 0.5, m.master)); return inp; }   // neither kind of room on this browser: the old slap echo stands in
  }
  /* The band's own room (music only): the near walls of a small wooden room and nothing after them. A convolver with 2048 samples
     (43 ms) of generated impulse: the first sound back after 3 ms, as dense as noise from the start (so nothing flutters or
     rings), gone within a tenth of a second, the top going first, nothing below 250 Hz, one channel. Pink noise sent at 1 comes
     back as loud as it did from the shared room, so a send here means what it meant there. 2048 and no more: one sample over
     costs the convolver another, larger transform. It costs nothing while the music is silent. BAND.lv is the one knob: how loud
     the walls are. (The seed is the flattest of 3000 tried: no sixth-octave band stands more than 1.8 dB above its neighbours.) */
  var BAND = { lv: 0.8, t60: 0.12, n: 2048 };
  function bandRoom(m) {
    var c = m.ctx, sr = c.sampleRate, n = BAND.n, F = Math.round(sr * 0.01), k32 = 32000 / sr, buf = c.createBuffer(1, n, sr), d = buf.getChannelData(0), cv = c.createConvolver(), s = 2510, lp = 0, hp = 0, e = 0, i, t;
    function r() { s = (s * 1664525 + 1013904223) | 0; return (s >>> 0) / 4294967296; }
    for (i = Math.round(sr * 0.003); i < n; i++) {
      t = i / sr;
      lp += Math.min(1, (0.75 * Math.exp(-t * 9) + 0.2) * k32) * (r() + r() + r() - 1.5 - lp); hp += 0.03 * k32 * (lp - hp);
      d[i] = (lp - hp) * Math.pow(10, -3 * t / BAND.t60) * (i > n - F ? (n - i) / F : 1);
      e += d[i] * d[i];
    }
    for (e = BAND.lv / Math.sqrt(e), i = 0; i < n; i++) d[i] *= e;
    cv.normalize = false; cv.channelCount = 1; cv.channelCountMode = 'explicit'; cv.buffer = buf;
    cv.connect(m.master);
    return cv;
  }
  /* The music bus is plain: the fader goes straight on to m.tone. (It once had a tape tone here: a wow and flutter of +-4 cents, a
     saturator and a top shelf. The owner heard the wobble as a synthetic sound, and a null test put what the saturator changed at
     9 to 23 dB below the music and the shelf at 16 to 32 dB: neither was subtle, so all of it went.) */
  function tape(m) { m.music.connect(m.tone); }
  /* A family's reverb send has to follow its fader (settings and pause write m.sfx / m.music / m.amb .gain), or a muted family would
     go on ringing in the room. The fader's .gain is shadowed by a pair that writes both, so one writer keeps moving two gains. */
  function twin(c, node) {
    var a = node.gain, w = gn(c, a.value), b = w.gain, fan = { get value() { return a.value; }, set value(v) { a.value = v; b.value = v; } };
    ['setValueAtTime', 'setTargetAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'cancelScheduledValues'].forEach(function (k) {
      fan[k] = function (x, t, tc) { a[k](x, t, tc); b[k](x, t, tc); return fan; };
    });
    try { Object.defineProperty(node, 'gain', { value: fan }); } catch (e) { /* the send then stays open: a muted family rings out once (new sounds are refused anyway) */ }
    return w;
  }
  /** Send a node into the room: wet(m, node, 'sfx' | 'mus' | 'amb', amount 0..0.35). Returns the send's gain node (its .gain can be moved: more room at night or in rain). */
  function wet(m, node, fam, amt) { var s = gn(m.ctx, amt); chain(node, s, m[fam + 'Send']); return s; }

  /** The whole mixer for one context (live or offline).
   *    music parts -> m.music (fader) -> m.tone (closes at night) -> m.duck -----------+
   *    effect -> its own gain (-> pan) -> m.sfx (fader) -----------------------------+-> m.master -> high-pass 45 Hz -> compressor -> soft clip -> out
   *    ambience -> m.amb (fader) -----------------------------------------------------+
   *    sends -> m.sfxSend | m.ambSend (each follows its fader) -> m.rev -> the room (above) ------------------+
   *    sends -> m.musSend (follows the music fader) -> m.band -> the band's own small room -------------------+ */
  function makeMix(c) {
    var m = { ctx: c, live: 0, fx: 0, hard: HARD, grp: null, lastAt: {}, crowdT: -9, crowdN: 0, key: KEY, chord: TRIAD, minor: false, keyEnd: 0, bufs: {} }, len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0), i, x;
    for (i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
    m.noise = buf;
    var comp = c.createDynamicsCompressor(), clip = c.createWaveShaper(), curve = new Float32Array(1025);
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 2.5; comp.attack.value = 0.01; comp.release.value = 0.25;
    for (i = 0; i < 1025; i++) {       // straight up to 0.66, then eases toward 0.89 (-1 dBFS): the output can never clip
      x = Math.abs(i / 512 - 1);
      curve[i] = (i < 512 ? -1 : 1) * (x < 0.66 ? x : 0.66 + 0.23 * Math.tanh((x - 0.66) / 0.23));
    }
    clip.curve = curve;
    m.master = gn(c, LV.master);
    chain(m.master, bq(c, 'highpass', 45, 0.7), comp, clip, c.destination);
    m.sfx = gn(c, 1); m.music = gn(c, LV.music); m.tone = bq(c, 'lowpass', 16000, 0.4); m.duck = gn(c, 1); m.amb = gn(c, LV.amb);
    m.sfx.connect(m.master); tape(m); chain(m.tone, m.duck, m.master); m.amb.connect(m.master);
    m.rev = room(m);
    m.sfxSend = twin(c, m.sfx); m.musSend = twin(c, m.music); m.ambSend = twin(c, m.amb);
    m.sfxSend.connect(m.rev); m.ambSend.connect(m.rev);
    try { m.musSend.connect(m.band = bandRoom(m)); } catch (e) { /* no convolver on this browser: the band plays dry */ }
    m.sfxEcho = echo(c, 0.23, 0.3, 0.22, m.sfx);        // the audible repeat, for the few cues in REPEAT
    m.musEcho = echo(c, 0.31, 0.32, 0.3, m.music);
    BAKE.on = true; pump();                             // a mixer exists, so there has been a gesture: baking may start
    return m;
  }

  /* The key the band is in. The sequencer calls setKey at each bar; effects read m.key (the tonic as MIDI, C3..B3: F3 = 53 when
     nothing plays) and m.chord (the bar's pitch classes, C = 0). For a minor theme m.key is its relative major, so the major
     pentatonic on m.key always fits, and m.minor says so. A few seconds after the music stops saying, the key lapses back to F. */
  var TRIAD = [5, 9, 0];
  function setKey(m, tonic, chord, t, minor) {
    m.minor = !!minor;
    m.key = 48 + ((tonic + (minor ? 3 : 0)) % 12 + 12) % 12;
    m.chord = chord || [m.key % 12, (m.key + 4) % 12, (m.key + 7) % 12];
    m.keyEnd = t + 6;
  }
  /** The note nearest to midi that belongs to the bar's chord (a tie goes down). */
  function chordNote(m, midi) {
    for (var n = Math.round(midi), k = 0; k < 7; k++) {
      if (m.chord.indexOf(((n - k) % 12 + 12) % 12) >= 0) return n - k;
      if (m.chord.indexOf((n + k) % 12) >= 0) return n + k;
    }
    return n;
  }

  /* Voices: every one ramps in and out (no clicks) and unhooks itself when it ends. A voice's gain starts at 0: left at 1, one
     sample goes out at full level whenever the start falls a hair past a sample frame (the gain's first event lands a frame late). */
  function shape(p, t, a, g, dur, hold) {
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(g, t + a);
    if (hold) p.setValueAtTime(g, t + a + hold);
    p.exponentialRampToValueAtTime(g * 0.001 + 1e-6, t + dur);
    p.linearRampToValueAtTime(0, t + dur + 0.02);
  }
  function track(m, src, amp) {
    var grp = m.grp;
    m.live++;
    if (grp) { grp.n++; m.fx++; }
    src.onended = function () {
      amp.disconnect(); m.live--;
      if (grp) { m.fx--; if (--grp.n === 0) { grp.out.disconnect(); if (grp.wet) grp.wet.disconnect(); } }
    };
  }
  /** o: { to, glide, a, hold, flt: [type, f, q], vib: [hz, depth] } */
  function tone(m, d, type, f, t, dur, g, o) {
    if (m.live > m.hard || !(g > 0)) return;
    var c = m.ctx, osc = c.createOscillator(), amp = gn(c, 0), end = t + dur + 0.03, node = osc, lfo, lg;
    o = o || NONE;
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
    if (o.vib) {
      lfo = os(c, 'sine', o.vib[0]); lg = gn(c, o.vib[1]);
      chain(lfo, lg, osc.frequency); lfo.start(t); lfo.stop(end);
    }
    if (o.flt) { node = bq(c, o.flt[0], o.flt[1], o.flt[2]); osc.connect(node); }
    shape(amp.gain, t, o.a || 0.006, g, dur, o.hold);
    chain(node, amp, d);
    osc.start(t); osc.stop(end);
    track(m, osc, amp);
  }
  /** filtered noise burst. o: { to, q, a, hold, noise: 'pink' | 'brown' (white if left out) } */
  function hiss(m, d, ftype, f, t, dur, g, o) {
    if (m.live > m.hard || !(g > 0)) return;
    o = o || NONE;
    var src = nz(m, o.noise), flt = bq(m.ctx, ftype, f, o.q || 0.7), amp = gn(m.ctx, 0);
    if (o.to) { flt.frequency.setValueAtTime(f, t); flt.frequency.exponentialRampToValueAtTime(o.to, t + dur); }
    shape(amp.gain, t, o.a || 0.004, g, dur, o.hold);
    chain(src, flt, amp, d);
    src.start(t, rnd() * 1.9); src.stop(t + dur + 0.03);
    track(m, src, amp);
  }
  /** n short noise grains scattered over span seconds: rattles, patters, crunches, claps. One voice (a source, a filter, a gain)
   *  plays them all, so grains never overlap; each takes its own pitch and level.
   *  o: { f: [lowest, highest Hz], len: seconds a grain, q, type, noise, bias (over 1 crowds them to the start, under 1 to the end) } */
  function grain(m, d, t, span, n, g, o) {
    if (m.live > m.hard || !(g > 0) || !(n > 0)) return;
    o = o || NONE;
    var f = o.f || [1200, 2600], len = o.len || 0.012, src = nz(m, o.noise), flt = bq(m.ctx, o.type || 'bandpass', f[0], o.q || 2), amp = gn(m.ctx, 0), p = amp.gain, at = [], i, a = t - len;
    for (i = 0; i < n; i++) at.push(t + span * Math.pow(rnd(), o.bias || 1));
    at.sort(function (x, y) { return x - y; });
    for (i = 0; i < n; i++) {
      a = Math.max(at[i], a + len);
      flt.frequency.setValueAtTime(f[0] * Math.pow(f[1] / f[0], rnd()), a);      // steps while the gain is shut
      p.setValueAtTime(0, a);
      p.linearRampToValueAtTime(g * (0.4 + 0.6 * rnd()), a + Math.min(0.0015, len * 0.2));
      p.exponentialRampToValueAtTime(g * 0.001, a + len * 0.9);
      p.linearRampToValueAtTime(0, a + len);
    }
    chain(src, flt, amp, d);
    src.start(t, rnd() * 1.9); src.stop(a + len + 0.01);
    track(m, src, amp);
  }

  /* Baked instruments. Samples are plain Float32Arrays made in JS a little at a time (so no frame pays for them) and kept in BANK
     for every context. Until an instrument is ready smp() returns false and the caller plays its oscillator voice: never silence.
       bake(name, make)   define a set. make(lite) is called when the set is first needed and returns its jobs: functions that each
                          do a small piece of work (about 1 ms on a desktop, so about 6 on a phone), call bank() with what they
                          finish, and may return true to be called again.
       need(name)         queue a set (again is free); true once it is baked.
       bakeAll()          bake every set now, in one go (offline renders and tests); returns the milliseconds it took.
     Slices are at most 6 ms unless one job alone is longer, 18 ms apart, and wait while a screen change is animating. If the first
     set costs over 400 ms the device is slow: BAKE.lite goes true (later sets get make(true)) and a convolver room becomes short and
     mono (the delay network is cheap enough to stay as it is). */
  var BANK = {}, BAKE = { sets: {}, q: [], on: false, timer: 0, hold: 0, lite: false, first: -1, worst: 0, slices: 0 };
  function bake(name, make) { if (!BAKE.sets[name]) BAKE.sets[name] = { make: make, st: 0, ms: 0, inst: {} }; }
  function need(name) {
    var s = BAKE.sets[name];
    if (!s || s.st) return !!s && s.st === 2;
    s.st = 1; s.jobs = s.make(BAKE.lite).slice(); BAKE.q.push(s); pump();
    return false;
  }
  /** bank('guitar', 52, float32, 32000): store one baked note. Several on one pitch are takes, played in turn. */
  function bank(inst, midi, data, sr) {
    var B = BANK[inst] = BANK[inst] || [], s = BAKE.q[0];
    B.push({ n: midi, d: data, sr: sr || 32000, id: inst + ':' + B.length });
    if (s && s.st === 1) s.inst[inst] = 1; else B.ok = true;                     // inside a set: playable once the whole set is in
  }
  function slice(limit) {                               // run jobs for about limit ms; true while work is left
    var t0 = ms(), s, t1, t, k;
    while ((s = BAKE.q[0])) {
      if (!s.jobs.length) {
        s.st = 2; BAKE.q.shift();
        for (k in s.inst) BANK[k].ok = true;
        if (BAKE.first < 0) { BAKE.first = s.ms; if (s.ms > 400) { BAKE.lite = true; if (mix && mix.conv) setRoom(mix); } }
        continue;
      }
      t1 = ms();
      if (s.jobs[0](BAKE.lite) !== true) s.jobs.shift();
      t = ms() - t1; s.ms += t;
      if (t > BAKE.worst) BAKE.worst = t;
      if (ms() - t0 + t >= limit) break;
    }
    return BAKE.q.length > 0;
  }
  function pump() {
    if (!BAKE.on || BAKE.timer || !BAKE.q.length) return;
    BAKE.timer = setTimeout(function () {
      BAKE.timer = 0;
      if (ms() < BAKE.hold || (BAKE.slices++, slice(6))) pump();
    }, 18);
  }
  function bakeAll() {
    var t0 = ms(), k;
    if (BAKE.first < 0) BAKE.first = 0;                 // a forced bake says nothing about the device: it never switches lite on
    for (k in BAKE.sets) need(k);
    while (slice(1e9)) { /* until the queue is empty */ }
    return ms() - t0;
  }
  if (SS.on) SS.on('phase', function () { BAKE.hold = ms() + 700; });   // screens change on a phase: leave those frames alone
  /** Play a baked note with one buffer source and one gain. midi may be fractional (the nearest baked pitch is re-tuned). dur is
   *  when the note is damped; 0 lets it ring out. Returns false when the instrument is not baked yet, so:
   *  smp(m, d, 'kalimba', 72, t, 0.4, 0.2) || pluck(m, d, mtof(72), t, 0.4, 0.2).   o: { a: attack s, rel: release s, rate, off: start s } */
  function smp(m, d, inst, midi, t, dur, g, o) {
    var B = BANK[inst], c = m.ctx, best = [], bd = 99, i, x, e, buf, src, amp, a, rel, rate;
    if (!B || !B.ok) return false;
    if (m.live > m.hard || !(g > 0)) return true;
    o = o || NONE;
    for (i = 0; i < B.length; i++) {
      x = Math.abs(B[i].n - midi);
      if (x < bd - 1e-6) { bd = x; best = [i]; } else if (x < bd + 1e-6) best.push(i);
    }
    e = B[best[(B.turn = (B.turn || 0) + 1) % best.length]];
    buf = m.bufs[e.id];
    if (!buf) { buf = m.bufs[e.id] = c.createBuffer(1, e.d.length, e.sr); buf.getChannelData(0).set(e.d); }
    rate = Math.pow(2, (midi - e.n) / 12) * (o.rate || 1); a = o.a || 0.002; rel = o.rel || 0.06;
    src = c.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
    amp = gn(c, 0);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(g, t + a);
    chain(src, amp, d);
    src.start(t, o.off || 0);
    if (dur > 0 && dur + rel < e.d.length / e.sr / rate - (o.off || 0)) {
      amp.gain.setValueAtTime(g, t + Math.max(a, dur));
      amp.gain.linearRampToValueAtTime(0, t + Math.max(a, dur) + rel);
      src.stop(t + Math.max(a, dur) + rel + 0.01);
    }
    track(m, src, amp);
    return true;
  }
  var CHIME = [[1, 1, 1], [2, 0.4, 0.6], [4.07, 0.12, 0.22]];   // [ratio, gain, decay]: a glockenspiel bar; its short top partial is the mallet's tick
  var METAL = [[1, 1, 1], [2.76, 0.45, 0.7], [5.4, 0.2, 0.45], [8.93, 0.08, 0.25]];   // struck-bell partials
  var TING = METAL.slice(0, 2);
  function bell(m, d, t, f, dur, g, parts) {
    parts = parts || CHIME;
    for (var i = 0; i < parts.length; i++) if (f * parts[i][0] < 12500) tone(m, d, 'sine', f * parts[i][0], t, dur * parts[i][2], g * parts[i][1], { a: 0.003 });
    if (dur >= 1) tone(m, d, 'sine', f * 1.0018, t, dur * 0.9, g * 0.4, { a: 0.02 });   // a long note shimmers: a second bar three cents sharp
  }
  /** A kalimba tine: the baked one once the band has it, until then its two loudest modes live (1 and 6.27, the upper gone in 90 ms). */
  function pluck(m, d, f, t, dur, g) {
    if (smp(m, d, 'kalimba', ftom(f), t, dur * 0.3, g * KAL, { rel: dur * 0.7 })) return;
    tone(m, d, 'triangle', f, t, dur, g, { a: 0.004 });
    if (f < 1900) tone(m, d, 'sine', f * 6.27, t, Math.min(0.09, dur * 0.5), g * 0.2, { a: 0.002 });
  }
  var KAL = 1.15;   // a baked note (peak 0.9) against the live one, matched on the offline table
  /* How much of each effect goes to the room (0..0.35), by name; fire() reads it (the effects fill it in below; a name not there
     gets 0.06). REPEAT: the only cues that still get the audible slap echo. */
  var SEND = {}, REPEAT = { megaphone: 1, whistle: 1 };
  LV.fx = 0.77;   // every effect's level: the one number that moves all 86 against the music (a busy day at -18 LUFS)
  /* What the music file and the tests build on (SS.Audio._.kit). */
  var KIT = { LV: LV, BANK: BANK, BAKE: BAKE, SEND: SEND, REPEAT: REPEAT, gn: gn, bq: bq, os: os, nz: nz, pan: pan, chain: chain, echo: echo, mtof: mtof, ftom: ftom, noiseBuf: noiseBuf, impulse: impulse,
    ROOM: ROOM, NET: NET, BAND: BAND, wet: wet, setKey: setKey, chordNote: chordNote, shape: shape, track: track, tone: tone, hiss: hiss, grain: grain, smp: smp, bell: bell, pluck: pluck, bake: bake, need: need, bank: bank, bakeAll: bakeAll };
  /* ------------------------------------------------------------------ *
   * The effects' own voices
   * ------------------------------------------------------------------ */
  /** One oscillator playing short notes one after another (it never overlaps itself): glugs, twinkles, drips, a whistled tune, a brass line.
   *  notes: [[seconds after t, hz, length, level, glide to hz]...] in time order.
   *  o: { a: attack s, hold: part of each note held before it fades, flt: [type, f, q], vib: [hz, depth in hz] } */
  function run(m, d, type, t, notes, g, o) {
    if (m.live > m.hard || !(g > 0) || !notes.length) return;
    o = o || NONE;
    var c = m.ctx, osc = c.createOscillator(), amp = gn(c, 0), p = amp.gain, fr = osc.frequency, e = t, node = osc, i, n, s, a, lv, lfo;
    osc.type = type;
    for (i = 0; i < notes.length; i++) {
      n = notes[i]; s = Math.max(t + n[0], e); e = s + n[2]; a = Math.min(o.a || 0.004, n[2] * 0.3); lv = g * (n[3] == null ? 1 : n[3]);
      fr.setValueAtTime(n[1], s);   // steps while the gain is shut
      if (n[4]) fr.exponentialRampToValueAtTime(n[4], e);
      p.setValueAtTime(0, s);
      p.linearRampToValueAtTime(lv, s + a);
      if (o.hold) p.setValueAtTime(lv, s + a + (n[2] - a) * o.hold);
      p.exponentialRampToValueAtTime(lv * 0.003, e - 0.003);
      p.linearRampToValueAtTime(0, e);
    }
    if (o.vib) { lfo = os(c, 'sine', o.vib[0]); chain(lfo, gn(c, o.vib[1]), fr); lfo.start(t); lfo.stop(e + 0.02); }
    if (o.flt) { node = bq(c, o.flt[0], o.flt[1], o.flt[2]); osc.connect(node); }
    chain(node, amp, d);
    osc.start(t); osc.stop(e + 0.02);
    track(m, osc, amp);
  }
  var VOW = { m: [280, 1100], a: [800, 1200], o: [500, 900], e: [320, 2300], u: [350, 750], h: [1000, 1650] };   // two formants a vowel; h is "hey" down a megaphone
  /** A hummed voice, never a word: a soft buzz through two formants that glide from vowel to vowel. Syllables follow one another on one voice.
   *  syl: [[seconds after t, length, hz, to hz, vowel, to vowel, level]...]   vib: [hz, depth as a part of the pitch, seconds after t it arrives] */
  function hum(m, d, t, syl, g, vib) {
    if (m.live > m.hard || !(g > 0)) return;
    var c = m.ctx, osc = c.createOscillator(), f1 = bq(c, 'bandpass', 500, 1.8), f2 = bq(c, 'bandpass', 1200, 4), amp = gn(c, 0), p = amp.gain, fr = osc.frequency, e = t, i, y, s, a, b, k, lv, lfo, lg;
    if (!m.glot) { a = new Float32Array(25); for (i = 1; i < 25; i++) a[i] = Math.pow(i, -1.6); m.glot = c.createPeriodicWave(new Float32Array(25), a); }   // softer than a saw: no edge to it
    osc.setPeriodicWave(m.glot);
    for (i = 0; i < syl.length; i++) {
      y = syl[i]; s = Math.max(t + y[0], e); e = s + y[1]; a = VOW[y[4]]; b = VOW[y[5] || y[4]]; k = Math.max(b[0], y[3] || y[2]);
      lv = g * (y[6] || 1) * 1.45 / (0.45 + (y[3] || y[2]) / k);   // the lower the voice, the weaker the harmonics that reach the formant: evened out, so every voice is as loud
      fr.setValueAtTime(y[2], s); fr.exponentialRampToValueAtTime(y[3] || y[2], e);
      f1.frequency.setValueAtTime(Math.max(a[0], y[2]), s); f1.frequency.exponentialRampToValueAtTime(k, s + y[1] * 0.7);   // a high voice lifts the first formant to its own pitch, as a soprano does
      f2.frequency.setValueAtTime(a[1], s); f2.frequency.exponentialRampToValueAtTime(b[1], s + y[1] * 0.7);
      p.setValueAtTime(0, s);
      p.linearRampToValueAtTime(lv, s + Math.min(0.03, y[1] * 0.3));
      p.setValueAtTime(lv, s + y[1] * 0.55);
      p.linearRampToValueAtTime(0, e);
    }
    if (vib) {
      lfo = os(c, 'sine', vib[0]); lg = gn(c, 0);
      lg.gain.setValueAtTime(0, t + vib[2]); lg.gain.linearRampToValueAtTime(syl[0][2] * vib[1], t + vib[2] + 0.08);
      chain(lfo, lg, fr); lfo.start(t); lfo.stop(e + 0.02);
    }
    chain(osc, f1, amp, d); chain(osc, f2, gn(c, 0.5), amp); chain(osc, gn(c, 0.45), amp);   // and a little of the buzz itself: a voice is as loud at any pitch, wherever its harmonics fall among the formants
    osc.start(t); osc.stop(e + 0.02);
    track(m, osc, amp);
  }
  /** How high this customer's voice sits: o.vf when the listener knows who it is, otherwise somebody (a child three times in ten). */
  function vox(o, v) { return (o.vf || (rnd() < 0.3 ? 330 + 110 * rnd() : 150 + 110 * rnd())) * v; }
  /** Toy brass: a saw whose low-pass opens with the note, scooped up into pitch. vib: a late vibrato, for the top of a held chord. */
  function brass(m, d, f, t, dur, g, vib) {
    if (m.live > m.hard || !(g > 0)) return;
    var c = m.ctx, osc = os(c, 'sawtooth', f), lp = bq(c, 'lowpass', 800, 0.8), amp = gn(c, 0), end = t + dur + 0.03, lfo, lg;
    osc.frequency.setValueAtTime(f * 0.983, t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.04);
    lp.frequency.setValueAtTime(800, t); lp.frequency.exponentialRampToValueAtTime(2400, t + Math.min(0.12, dur * 0.6));
    if (vib) {
      lfo = os(c, 'sine', 5.5); lg = gn(c, 0);
      lg.gain.setValueAtTime(0, t + 0.2); lg.gain.linearRampToValueAtTime(f * 0.006, t + 0.4);
      chain(lfo, lg, osc.frequency); lfo.start(t); lfo.stop(end);
    }
    shape(amp.gain, t, 0.018, g * 1.5, dur, dur * 0.45);
    chain(osc, lp, amp, d);
    osc.start(t); osc.stop(end);
    track(m, osc, amp);
  }
  var BR = { a: 0.015, hold: 0.55, flt: ['lowpass', 2300, 0.8] };   // run() as a brass line
  function sparkle(m, d, t, n, span, g) {   // twinkles on the key's pentatonic, all on one voice
    for (var i = 0, L = []; i < n; i++) L.push([(i + rnd() * 0.5) * span / n, mtof(m.key + 36 + PENTA[Math.floor(rnd() * 5)] + 12 * Math.floor(rnd() * 2)), Math.min(0.14, span / n), 0.6 + 0.4 * rnd()]);
    run(m, d, 'sine', t, L, (g || 0.05) * 1.3);
  }
  var BRASS = [[1, 1, 1], [2, 0.3, 0.8], [2.76, 0.4, 0.65], [5.4, 0.18, 0.4], [8.93, 0.07, 0.2]];   // the stand's bell
  var DISC = [[1, 1, 1], [1.62, 0.55, 0.7]], JAR = [[1, 1, 1], [1.74, 0.6, 0.6]];   // a coin's own ring (4.2 and 6.8 kHz); the tip jar's glass (1.9 and 3.3 kHz)
  /** The brass counter bell: the clapper's click, a hum tone an octave under, the bell's partials (a long ring shimmers by itself).
   *  again: the second strike of a pair, on a bell already ringing. gold: an octave on top. */
  function shopbell(m, d, t, f, g, again, gold) {
    hiss(m, d, 'bandpass', 5200, t, 0.02, g * 0.45, { q: 1.5, a: 0.001 });
    if (!again) tone(m, d, 'sine', f * 0.5, t, 1.2, g * 0.12, { a: 0.01 });
    bell(m, d, t, f, (again ? 1.4 : 1.8) + 0.2 * rnd(), g, again ? TING : BRASS);
    if (gold) bell(m, d, t + 0.01, f * 2, 0.9, g * 0.3, TING);
  }

  /* Notes. The band's key is m.key (F when nothing plays) and its chord m.chord. kn: s semitones over the key's low tonic, as written
     (figures that move with the key). pn / cn: the nearest note of the key's pentatonic / of the bar's chord to that, after the cue's
     own pitch v. So nothing an effect plays is off the band's harmony, and a pitch a listener sends walks the scale instead of bending. */
  function st(v) { return v > 0 && v !== 1 ? 12 * Math.log(v) / Math.LN2 : 0; }
  function pent(m, n) {
    n = Math.round(n);
    for (var k = 0; k < 3; k++) {
      if (PENTA.indexOf(((n - k - m.key) % 12 + 12) % 12) >= 0) return n - k;
      if (PENTA.indexOf(((n + k - m.key) % 12 + 12) % 12) >= 0) return n + k;
    }
    return n;
  }
  function kn(m, s) { return mtof(m.key + s); }
  function pn(m, s, v) { return mtof(pent(m, m.key + s + st(v))); }
  function cn(m, s, v) { return mtof(chordNote(m, m.key + s + st(v))); }
  function pstep(m, i) { return mtof(m.key + 12 * Math.floor(i / 5) + PENTA[i % 5]); }   // the i-th step up the key's pentatonic
  /* The Lemon Theme (audio plan 5.1): [semitones over the key, the sixteenth it starts on, sixteenths long]. */
  var CALL = [[19, 0, 6], [16, 6, 2], [21, 8, 2], [19, 10, 4], [24, 14, 2], [21, 16, 6], [19, 22, 2], [16, 24, 8]];
  var ANSWER = [[19, 0, 6], [16, 6, 2], [21, 8, 2], [19, 10, 4], [14, 14, 2], [16, 16, 6], [14, 22, 2], [12, 24, 8]];
  /** A written figure on one voice, u seconds a sixteenth, up semitones higher. */
  function line(m, d, type, t, fig, u, up, g, o) { run(m, d, type, t, fig.map(function (n) { return [n[1] * u, kn(m, n[0] + up), n[2] * u * 0.96]; }), g, o); }

  /* ------------------------------------------------------------------ *
   * Sound effects: fn(mix, dest, time, pitch, opts)
   * Each is a transient, a body and a tail, and a little different every time (a take, a timing, a level; never the tuning).
   * opts the effects read: qty (coins), n (ice cubes; notes of a tip), duration (pour), kind (blip, brake), combo, streak, tier, i (plink), vf (a voice's pitch in Hz).
   * ------------------------------------------------------------------ */
  var SFX = {
    click: function (m, d, t, v) {   // a felt tap on wood, two takes
      var k = rnd() < 0.5 ? 1 : 0.92;
      tone(m, d, 'sine', 520 * v * k, t, 0.035, 0.3, { to: 440 * v * k, a: 0.002 });
      tone(m, d, 'sine', (k < 1 ? 1420 : 1300) * v, t, 0.016, 0.1, { a: 0.001 });
    },
    tick: function (m, d, t, v) { tone(m, d, 'sine', 1600 * v, t, 0.014, 0.2, { to: 1350 * v, a: 0.001 }); },   // a wooden detent
    open: function (m, d, t) {   // paper slides out; a kalimba fourth up
      hiss(m, d, 'bandpass', 1100, t, 0.13, 0.12, { to: 3000, q: 1, a: 0.05, noise: 'pink' });
      run(m, d, 'triangle', t + 0.02, [[0, kn(m, 19), 0.07], [0.07, kn(m, 24), 0.16]], 0.24);
    },
    close: function (m, d, t) {   // and back in; a fourth down
      hiss(m, d, 'bandpass', 2800, t, 0.12, 0.1, { to: 900, q: 1, a: 0.03, noise: 'pink' });
      run(m, d, 'triangle', t, [[0, kn(m, 24), 0.06], [0.06, kn(m, 19), 0.14]], 0.22);
    },
    error: function (m, d, t) {   // two low felt notes a step apart: a gentle "uh-uh", never a buzzer
      run(m, d, 'triangle', t, [[0, kn(m, 21), 0.12], [0.12, kn(m, 19), 0.24]], 0.4, { a: 0.008, flt: ['lowpass', 1500, 0.6] });
      tone(m, d, 'sine', kn(m, 7), t + 0.12, 0.17 + 0.06 * rnd(), 0.12, { a: 0.01 });
    },
    tally: function (m, d, t) {   // an abacus bead; rows counted one after another step up the scale
      var k = t - (m.talT || -9) < 0.8 ? Math.min((m.tal || 0) + 1, 9) : 0, f = pstep(m, 10 + k);
      m.tal = k; m.talT = t;
      tone(m, d, 'sine', f, t, 0.06, 0.18, { a: 0.003 });
      tone(m, d, 'triangle', f / 2, t, 0.03 + 0.012 * rnd(), 0.14, { a: 0.002 });
    },
    whoosh: function (m, d, t, v) {   // cloth swishing past, left then right
      [-0.4, 0.4].forEach(function (x, i) {
        var p = pan(m.ctx, x);
        p.connect(d);
        hiss(m, p, 'bandpass', 380 * v, t + i * 0.035, 0.34, 0.45, { to: 2800 * v, q: 0.9, a: 0.14, noise: 'pink' });
      });
    },
    coin: function (m, d, t, v, o) {   // its note in the key, the next note of the bar's chord over it, the ring of the metal, and it settles
      var q = clamp(o.qty || 1, 1, 4), n = pent(m, m.key + 28 + st(v)), top = chordNote(m, n + 5), k = 0.92 + 0.16 * rnd(), L = [], i;
      tone(m, d, 'triangle', mtof(n), t, 0.09, 0.24);
      pluck(m, d, mtof(top), t + 0.07, 0.42, 0.28);
      bell(m, d, t + 0.07, 4200 * k, 0.16, 0.08, DISC);
      for (i = 0; i < 4; i++) L.push([0.2 + 0.07 * i - 0.012 * i * i + 0.01 * rnd(), 5200 * k, 0.02, 0.6 - 0.13 * i]);
      run(m, d, 'sine', t, L, 0.05);
      for (i = 1; i < q; i++) pluck(m, d, mtof(pent(m, top + [0, 3, 5, 8][i])), t + 0.07 + i * 0.075, 0.36, 0.2);
    },
    tip: function (m, d, t, v, o) {   // one to four notes up the bar's chord by the size of the tip, then the clink of the jar
      var n = clamp(o.n | 0 || 2, 1, 4), a = chordNote(m, m.key + 31 + st(v)), i;
      for (i = 0; i < n; i++) { pluck(m, d, mtof(a), t + i * 0.06, i === n - 1 ? 0.45 : 0.12, 0.2); a = chordNote(m, a + 4); }
      bell(m, d, t + n * 0.06 + 0.03, 1900 * (0.94 + 0.12 * rnd()), 0.2, 0.1, JAR);
    },
    ting: function (m, d, t, v) { bell(m, d, t, pn(m, 45, v), 0.3 + 0.1 * rnd(), 0.2, TING); },
    pour: function (m, d, t, v, o) {   // the stream rings higher as the cup fills, glugging all the way, and a last drip
      var D = clamp(o.duration || 0.8, 0.25, 3), n = Math.min(12, Math.floor(D / 0.09)), L = [], i, f;
      hiss(m, d, 'bandpass', 400 * v, t, D, 0.5, { to: 1100 * v, q: 2.6, a: 0.05, hold: D * 0.72, noise: 'pink' });
      hiss(m, d, 'highpass', 4500, t, D, 0.03, { a: 0.05, hold: D * 0.7 });
      for (i = 0; i < n; i++) { f = (300 + 500 * i / n + 160 * rnd()) * v; L.push([(i + 0.2 + rnd() * 0.5) * D / (n + 1), f, 0.05, 0.6 + 0.4 * rnd(), f * 1.5]); }
      L.push([D + 0.03, 1100 * v, 0.05, 0.5, 1700 * v]);
      run(m, d, 'sine', t, L, 0.13);
    },
    squeeze: function (m, d, t, v) {   // two juicy squelches, the pulp crackling, two drips
      for (var i = 0; i < 2; i++) {
        hiss(m, d, 'bandpass', (390 + 60 * rnd()) * v, t + i * 0.2, 0.2, 0.9, { to: 1500 * v, q: 5, a: 0.03 });
        tone(m, d, 'sine', 190 * v, t + i * 0.2, 0.16, 0.18, { to: 110, a: 0.01 });
      }
      grain(m, d, t + 0.03, 0.36, 7, 0.12, { f: [1800, 4200], len: 0.012 });
      run(m, d, 'sine', t, [[0.42, 900 * v, 0.06, 1, 1500 * v], [0.52 + 0.04 * rnd(), 1050 * v, 0.05, 0.7, 1700 * v]], 0.14);
    },
    squish: function (m, d, t, v) {
      hiss(m, d, 'bandpass', 500 * v, t, 0.14, 0.9, { to: 1700 * v, q: 5, a: 0.02 });
      tone(m, d, 'sine', 200 * v, t, 0.1, 0.18, { to: 120, a: 0.01 });
      tone(m, d, 'sine', 1000 * v, t + 0.1, 0.06, 0.12, { to: 1600 * v });
    },
    ding: function (m, d, t) {   // the batch is ready: a kitchen timer's bell, and the fizz
      hiss(m, d, 'bandpass', 4800, t, 0.015, 0.1, { q: 1.5, a: 0.001 });
      bell(m, d, t, cn(m, 40), 0.95, 0.3, METAL);
      grain(m, d, t + 0.05, 0.6, 9, 0.05, { f: [4500, 9000], len: 0.012, bias: 1.6 });
    },
    bell: function (m, d, t) {   // the stand's bell, on the tonic of the band's key: two strikes
      var f = kn(m, 36);
      shopbell(m, d, t, f, 0.24);
      shopbell(m, d, t + Math.round((0.19 + 0.03 * rnd()) * f) / f, f, 0.29, 1);   // a whole number of the bell's waves later: the second strike adds to the ring, never against it
    },
    pop: function (m, d, t) {   // someone joins the line: a soft bloop onto a note of the bar's chord
      var f = mtof(chordNote(m, m.key + 19 + Math.floor(rnd() * 13)));
      tone(m, d, 'sine', f * 0.5, t, 0.09, 0.3, { to: f, glide: 0.05 });
    },
    hm: function (m, d, t, v, o) { var f = vox(o, v); hum(m, d, t, [[0, 0.17, f, f * 0.8, 'm']], 0.5); },   // walking on
    grumble: function (m, d, t, v, o) {   // storming off: a soft "hmph", no growl
      var f = vox(o, v) * 0.9;
      hum(m, d, t, [[0, 0.1, f, f * 0.94, 'm'], [0.11, 0.16, f * 0.86, f * 0.68, 'u', 'm', 0.8]], 0.5);
      hiss(m, d, 'bandpass', 900, t + 0.1, 0.09, 0.04, { q: 1, a: 0.02, noise: 'pink' });
    },
    chirp: function (m, d, t, v, o) { var f = vox(o, v) * 1.3; hum(m, d, t, [[0, 0.18, f, f * 1.45, 'o', 'e']], 0.5); },   // happy: "ooh!"
    low: function (m, d, t, v, o) { var f = vox(o, v); hum(m, d, t, [[0, 0.26, f * 1.1, f * 0.74, 'o', 'u']], 0.5); },   // let down: "oh."
    trombone: function (m, d, t) {   // sold out (the name is from the sad trombone it once was): the sign flips over, wood on wood,
      [0, 0.07, 0.12].forEach(function (at, i) { hiss(m, d, 'bandpass', 1900 - 300 * i, t + at, 0.018, 0.4 / (1 + i * 1.5), { q: 3, a: 0.001 }); });   // swings and settles,
      tone(m, d, 'sine', 430, t, 0.04, 0.3, { to: 290, a: 0.002 });
      shopbell(m, d, t + 0.24, kn(m, 36), 0.2, 1);   // the shop bell,
      pluck(m, d, kn(m, 31), t + 0.55, 0.2, 0.22);   // and "all gone", up a fourth to the tonic: proud, not sorry
      pluck(m, d, kn(m, 36), t + 0.72, 0.7, 0.26);
    },
    fanfare: function (m, d, t) {   // the Lemon Theme's answer in the brass, and the chord it lands on
      var u = 0.042, e = t + 24 * u;
      line(m, d, 'sawtooth', t, ANSWER, u, 12, 0.2, BR);
      line(m, d, 'triangle', t, ANSWER, u, 0, 0.16, { a: 0.012, hold: 0.5 });
      [28, 31, 36].forEach(function (s, i) { brass(m, d, kn(m, s), e, 0.9, 0.11, i === 2); });
      tone(m, d, 'triangle', kn(m, 0), e, 0.9, 0.2, { a: 0.01, hold: 0.4 });
      sparkle(m, d, e + 0.03, 6, 0.6);
    },
    win: function (m, d, t) {   // the whole Lemon Theme, call and answer, everyone playing
      var u = 0.045, b = 16 * u, T = CALL.concat(ANSWER.map(function (n) { return [n[0], n[1] + 32, n[2]]; })),
        C = [[0, [12, 16, 19], 0.5], [b, [17, 21, 24], 0.3], [b * 1.5, [16, 19, 24], 0.3], [b * 2, [12, 16, 19], 0.5], [b * 3, [16, 19, 24], 0.24], [b * 3.375, [14, 19, 23], 0.08], [b * 3.5, [12, 16, 19, 24, 28], 1.5]];
      line(m, d, 'sawtooth', t, T, u, 12, 0.2, BR);
      line(m, d, 'triangle', t, T, u, 0, 0.16, { a: 0.012, hold: 0.5 });
      C.forEach(function (c, i) { c[1].forEach(function (s, j) { brass(m, d, kn(m, s), t + c[0], c[2], 0.09, i === 6 && j === 4); }); });
      run(m, d, 'sine', t, C.map(function (c) { return [c[0], 150, 0.18, 1, 62]; }), 0.25);
      hiss(m, d, 'highpass', 6000, t + b * 3.5, 1.3, 0.1, { a: 0.01 });
      sparkle(m, d, t + b * 3.5 + 0.05, 14, 1.4);
    },
    chaching: function (m, d, t) {   // a wooden till: the drawer slides and stops, a small bell on the key's fifth, the coins settle
      hiss(m, d, 'bandpass', 500, t, 0.11, 0.3, { to: 1400, q: 1.2, a: 0.03, noise: 'pink' });
      tone(m, d, 'triangle', 190, t + 0.09, 0.06, 0.3, { to: 130 });
      bell(m, d, t + 0.13, kn(m, 43), 0.8, 0.2);
      bell(m, d, t + 0.16, 4200, 0.2, 0.04, DISC);
      grain(m, d, t + 0.2, 0.3, 5, 0.07, { f: [3000, 7000], len: 0.012, bias: 1.5 });
      sparkle(m, d, t + 0.24, 4, 0.3, 0.035);
    },
    jingle: function (m, d, t) {   // the day begins: the Lemon Theme's call, one bar on the kalimba, straight into the band
      CALL.slice(0, 5).forEach(function (n, i) { pluck(m, d, kn(m, n[0] + 12), t + n[1] * 0.065, i === 4 ? 0.6 : 0.24, i === 4 ? 0.26 : 0.22); });
      sparkle(m, d, t + 0.95, 4, 0.4, 0.04);
    },
    chime: function (m, d, t) {   // the day ends: the theme's last three notes, 3 2 1, on bells
      bell(m, d, t, kn(m, 28), 1.2, 0.22);
      bell(m, d, t + 0.36, kn(m, 26), 0.6, 0.2);
      bell(m, d, t + 0.48, kn(m, 24), 1.9, 0.26);
      tone(m, d, 'sine', kn(m, 12), t + 0.48, 1.6, 0.14, { a: 0.1 });
    },
    thunder: function (m, d, t) {   // a crack, the roll a small speaker can still play, and the rumble under it
      hiss(m, d, 'bandpass', 1300, t, 0.22, 0.3, { q: 0.6 });
      grain(m, d, t, 0.3, 7, 0.2, { f: [900, 2600], len: 0.03, noise: 'pink' });
      hiss(m, d, 'bandpass', 620, t + 0.05, 1.9, 0.8, { to: 300, q: 0.7, a: 0.05, noise: 'pink' });
      hiss(m, d, 'bandpass', 220, t + 0.03, 2.6, 0.9, { to: 120, q: 1, a: 0.06, noise: 'brown' });
      hiss(m, d, 'bandpass', 180, t + 0.6 + 0.4 * rnd(), 2.3, 0.6, { to: 110, q: 1, a: 0.25, noise: 'brown' });
    },
    spend: function (m, d, t, v) {   // money going out: two notes down, and the coin leaves the wood
      run(m, d, 'sine', t, [[0, pn(m, 26, v), 0.07], [0.07, pn(m, 21, v), 0.14]], 0.18);
      hiss(m, d, 'highpass', 5000, t, 0.05, 0.04);
    },
    blip: function (m, d, t, v, o) {   // a toast: one kalimba note; good news adds the third over it, bad news steps down
      var bad = o.kind === 'bad';
      pluck(m, d, kn(m, bad ? 28 : 24), t, (bad ? 0.1 : 0.14) * (0.85 + 0.3 * rnd()), 0.2);
      if (bad || o.kind === 'good') pluck(m, d, kn(m, bad ? 26 : 28), t + 0.08, 0.16, 0.17);
    },
    welcome: function (m, d, t) {   // a new regular: a warm two-note chime, a fourth up
      bell(m, d, t, kn(m, 26), 0.9, 0.2);
      bell(m, d, t + 0.14, kn(m, 31), 1.3, 0.24);
      run(m, d, 'triangle', t, [[0, kn(m, 14), 0.14], [0.14, kn(m, 19), 0.8]], 0.1, { a: 0.02 });
    },
    streak: function (m, d, t, v, o) {   // a rising arpeggio; the top note climbs with the streak
      var n = clamp(Math.floor(o.streak) || 1, 1, 20), top = Math.min(11, 3 + n), i, f;
      for (i = 0; i < 4; i++) { f = pstep(m, top + 2 + i); pluck(m, d, f, t + i * 0.065, i === 3 ? 0.6 : 0.2, i === 3 ? 0.24 : 0.18); }
      bell(m, d, t + 0.195, f * 2, 0.5, 0.06, TING);
      if (n === 5 || n === 10 || n === 20) sparkle(m, d, t + 0.25, n >= 10 ? 8 : 5, 0.5);
    },
    crack: function (m, d, t) {   // a streak broke: two kalimba notes falling a fourth, and a snap
      run(m, d, 'triangle', t, [[0, kn(m, 28), 0.09, 1, kn(m, 27)], [0.09, kn(m, 23), 0.22, 1, kn(m, 21)]], 0.26);
      hiss(m, d, 'bandpass', 2600, t + 0.085, 0.04, 0.16, { q: 2.5 });
    },
    shield: function (m, d, t) {   // the Streak Shield saved it: a bright ping
      bell(m, d, t, kn(m, 40), 0.8, 0.2, METAL);
      tone(m, d, 'sine', kn(m, 47), t + 0.04, 0.5, 0.07, { vib: [7, 14] });
      hiss(m, d, 'highpass', 6000, t, 0.25, 0.05, { a: 0.01 });
    },
    farewell: function (m, d, t) {   // a regular stopped coming: two soft notes sinking, with the octave a phone can play
      var L = [[0, kn(m, 16), 0.4, 1, kn(m, 15.6)], [0.4, kn(m, 12), 0.5]];
      run(m, d, 'sine', t, L, 0.22, { a: 0.06, hold: 0.4 });
      run(m, d, 'triangle', t, L.map(function (n) { return [n[0], n[1] * 2, n[2], 1, n[4] && n[4] * 2]; }), 0.07, { a: 0.08, hold: 0.3 });
    },
    loyal: function (m, d, t, v) {   // a loyalty bonus: a brighter, sparklier coin than a sale
      var n = pent(m, m.key + 33 + st(v));
      tone(m, d, 'triangle', mtof(n), t, 0.07, 0.18);
      pluck(m, d, mtof(chordNote(m, n + 7)), t + 0.06, 0.35, 0.22);
      bell(m, d, t + 0.06, 4600, 0.14, 0.04, DISC);
      sparkle(m, d, t + 0.1, 4, 0.25, 0.04);
    },
    powerup: function (m, d, t) {   // a boost switched on: a quick sweep up three octaves to the third
      var f = kn(m, 4);
      tone(m, d, 'square', f, t, 0.28, 0.1, { to: f * 6, glide: 0.24, flt: ['lowpass', 2400, 1] });
      tone(m, d, 'sine', f * 2, t, 0.3, 0.16, { to: f * 8, glide: 0.26 });
      hiss(m, d, 'bandpass', 600, t, 0.3, 0.1, { to: 5000, q: 1.5, a: 0.1 });
      tone(m, d, 'sine', f * 8, t + 0.27, 0.25, 0.12);
    },
    // Dex the Dealer setting up his stall
    dexroll: function (m, d, t, v) {   // wheels rumbling over the slabs, slowing down, and Dex whistling the town's tune (5 3 5 8)
      var L = [], i, at;
      hiss(m, d, 'bandpass', 190, t, 1.35, 0.6, { to: 120, q: 0.8, a: 0.15, hold: 0.6, noise: 'brown' });
      hiss(m, d, 'bandpass', 650, t, 1.2, 0.05, { q: 1.4, a: 0.15, hold: 0.5 });
      for (i = 0, at = 0.08; i < 6; i++, at += 0.13 + i * 0.035) L.push([at, (150 + rnd() * 30) * v, 0.06, 1 - i / 9, 75]);
      run(m, d, 'triangle', t, L, 0.15, { a: 0.003 });
      run(m, d, 'sine', t, [[0.3, kn(m, 31), 0.12], [0.43, kn(m, 28), 0.12], [0.56, kn(m, 31), 0.12], [0.69, kn(m, 36), 0.3]], 0.1, { a: 0.025, hold: 0.4, vib: [6, 14] });
    },
    brake: function (m, d, t, v, o) {   // a heel on the wheel brake: clunk and a metal click
      if (o.kind === 'car') {   // a car pulling up: a short chirp from the tyres, then the body settles
        tone(m, d, 'sine', 980 * v, t, 0.16, 0.1, { to: 760 * v, a: 0.02, vib: [38, 30] });
        tone(m, d, 'triangle', 130 * v, t + 0.14, 0.16, 0.3, { to: 75, glide: 0.1, a: 0.006 });
        return;
      }
      tone(m, d, 'triangle', 170 * v, t, 0.16, 0.45, { to: 70, glide: 0.1, a: 0.003 });
      hiss(m, d, 'bandpass', 1800 * v, t, 0.05, 0.3, { q: 4 });
      tone(m, d, 'sine', 2200 * v, t + 0.01, 0.02, 0.06, { a: 0.001 });
    },
    latch: function (m, d, t, v) {   // the clasp clacks open, the lid creaks up
      run(m, d, 'triangle', t, [[0, 2600 * v, 0.025, 1, 2300 * v], [0.06, 3400 * v, 0.02, 0.8, 3000 * v]], 0.3, { a: 0.001 });
      hiss(m, d, 'bandpass', 3000 * v, t, 0.012, 0.15, { q: 2, a: 0.001 });
      tone(m, d, 'sawtooth', 170 * v, t + 0.08, 0.34, 0.08, { to: 260 * v, a: 0.04, flt: ['bandpass', 700, 5], vib: [22, 14] });
    },
    plink: function (m, d, t, v, o) {   // a bottle pops up; each one a step higher
      var f = pstep(m, 10 + clamp(o.i | 0, 0, 6));
      tone(m, d, 'sine', f * 0.5, t, 0.06, 0.16, { to: f, glide: 0.05 });
      pluck(m, d, f, t + 0.03, 0.22, 0.17);
    },
    neon: function (m, d, t) {   // the pole goes up with a chain rattle, the sign thunks in, the neon buzzes on: ding
      for (var i = 0, L = []; i < 7; i++) L.push([i * 0.035 + rnd() * 0.01, 2600 + rnd() * 2600, 0.025]);
      run(m, d, 'sine', t, L, 0.045, { a: 0.002 });
      tone(m, d, 'triangle', 140, t + 0.3, 0.16, 0.38, { to: 72, glide: 0.1, a: 0.003 });
      hiss(m, d, 'lowpass', 700, t + 0.3, 0.07, 0.25);
      tone(m, d, 'sawtooth', kn(m, -7), t + 0.6, 0.18, 0.06, { flt: ['bandpass', 1400, 3], a: 0.005, hold: 0.12 });
      bell(m, d, t + 0.82, cn(m, 38), 0.5, 0.14);
    },
    tada: function (m, d, t) {   // ta-da!
      pluck(m, d, kn(m, 24), t, 0.14, 0.2);
      pluck(m, d, kn(m, 28), t + 0.07, 0.14, 0.2);
      [31, 36, 40].forEach(function (s) { pluck(m, d, kn(m, s), t + 0.16, 0.55, 0.14); });
      brass(m, d, kn(m, 24), t + 0.16, 0.32, 0.08);
      sparkle(m, d, t + 0.22, 4, 0.3, 0.04);
    },
    rolloff: function (m, d, t, v) {   // packs away (the lid shuts), then the wheels rumble off into the distance
      var L = [], i, at;
      hiss(m, d, 'bandpass', 900, t + 0.05, 0.22, 0.1, { to: 2400, q: 1, a: 0.05 });
      hiss(m, d, 'bandpass', 2400 * v, t + 0.84, 0.03, 0.4, { q: 5 });
      tone(m, d, 'triangle', 130, t + 0.84, 0.12, 0.3, { to: 72, glide: 0.08 });
      hiss(m, d, 'bandpass', 180, t + 1.02, 1.3, 0.55, { to: 110, q: 0.8, a: 0.12, noise: 'brown' });
      for (i = 0, at = 1.08; i < 6; i++, at += Math.max(0.06, 0.2 - i * 0.03)) L.push([at, (150 + rnd() * 30) * v, 0.06, 1 - i / 7, 75]);
      run(m, d, 'triangle', t, L, 0.14, { a: 0.003 });
    }
  };
  // food truck, customising, Mom's groceries
  SFX.groceries = function (m, d, t) {   // "Mom got groceries!": a bouncy shopping-bag jingle that lands on a bright chord
    [[12, 0], [16, 0.1], [19, 0.2], [24, 0.3], [19, 0.45], [24, 0.55]].forEach(function (n) { pluck(m, d, kn(m, n[0]), t + n[1], 0.2, 0.2); });
    [12, 16, 19, 24].forEach(function (s) { brass(m, d, kn(m, s), t + 0.7, 0.6, 0.08); });
    bell(m, d, t + 0.7, kn(m, 36), 0.6, 0.1);
    sparkle(m, d, t + 0.75, 6, 0.5, 0.045);
  };
  SFX.mom = function (m, d, t) {   // a little car: beep beep, a third on the band's chord
    [16, 19].forEach(function (s, i) { run(m, d, 'square', t, [[0, kn(m, s), 0.13], [0.2, kn(m, s), 0.13]], i ? 0.07 : 0.09, { a: 0.008, hold: 0.55, flt: ['lowpass', 1800, 1] }); });
  };
  SFX.horn = function (m, d, t) {   // the truck: a two-tone honk on a soft reed (a square through a low-pass), a fourth apart
    [7, 12].forEach(function (s, i) { run(m, d, 'square', t, [[0, kn(m, s), 0.16], [0.24, kn(m, s), 0.42]], i ? 0.1 : 0.12, { a: 0.03, hold: 0.6, flt: ['lowpass', 1100, 1.2] }); });
  };
  SFX.travel = function (m, d, t, v) {   // the engine catches and putt-putts away, quickening, with the octave a phone can play
    for (var L = [], at = 0; at < 1.15; at += 1 / (14 + 14 * at)) L.push([at, 92 * v, 0.03, (0.7 + 0.3 * rnd()) * (1 - 0.4 * at), 72 * v]);
    run(m, d, 'sawtooth', t, L, 0.3, { a: 0.002, flt: ['lowpass', 700, 1] });
    run(m, d, 'square', t, L.map(function (n) { return [n[0], n[1] * 2, n[2], n[3], n[4] * 2]; }), 0.1, { a: 0.002, flt: ['lowpass', 1400, 1] });
    hiss(m, d, 'bandpass', 300, t, 1.25, 0.2, { to: 520, q: 0.8, a: 0.1, hold: 0.5, noise: 'pink' });
  };
  SFX.truckbuy = function (m, d, t, v) { SFX.fanfare(m, d, t, v); SFX.horn(m, d, t + 1.5, v); };
  SFX.paint = function (m, d, t, v) {   // two quick shakes of a spray can, then the spray
    grain(m, d, t, 0.12, 4, 0.1, { f: [1800, 2600], len: 0.02, q: 6 });
    hiss(m, d, 'bandpass', 2600, t + 0.16, 0.42, 0.5, { to: 3400, q: 0.9, a: 0.04, hold: 0.2 });   // a soft "pssh", not a hiss
    tone(m, d, 'sine', 520 * v, t + 0.5, 0.08, 0.1, { to: 780 * v });
  };
  SFX.equip = function (m, d, t, v) {   // it snaps into place: a pop and a bright pluck
    tone(m, d, 'sine', 300 * v, t, 0.1, 0.3, { to: 900 * v, glide: 0.06 });
    pluck(m, d, cn(m, 31), t + 0.05, 0.2, 0.14);
  };
  SFX.rent = function (m, d, t, v) {   // a soft coin going out: two falling tings
    bell(m, d, t, pn(m, 38, v), 0.25, 0.08, TING);
    bell(m, d, t + 0.08 + 0.02 * rnd(), pn(m, 33, v), 0.3, 0.06, TING);
  };
  /* The perfect squeeze: a juicy pop, a squirt and a chime that runs up the key's pentatonic, a step higher for every
     perfect in a row. A good one is a soft pop; a miss a little dud. */
  SFX.perfect = function (m, d, t, v, o) {
    var c = clamp(Math.floor(o.combo) || 0, 0, 9), i;
    hiss(m, d, 'bandpass', 900 * v, t, 0.13, 0.75, { to: 3600 * v, q: 3, a: 0.004 });
    tone(m, d, 'sine', 260 * v, t, 0.12, 0.42, { to: 1150 * v, glide: 0.055 });
    for (i = 0; i < 4; i++) bell(m, d, t + 0.07 + i * 0.055, pstep(m, 13 + c + [0, 2, 3, 5][i]), i === 3 ? 0.75 : 0.32, i === 3 ? 0.15 : 0.1, i === 3 ? CHIME : TING);
    sparkle(m, d, t + 0.2, 3 + Math.min(c, 5), 0.35, 0.04);
  };
  SFX.nice = function (m, d, t, v) {
    tone(m, d, 'sine', 330 * v, t, 0.1, 0.3, { to: 760 * v, glide: 0.05 });
    bell(m, d, t + 0.05, cn(m, 36), 0.3, 0.08, TING);
  };
  SFX.nope = function (m, d, t, v) {
    tone(m, d, 'sine', 240 * v, t, 0.12, 0.22, { to: 150 * v, glide: 0.1 });
    hiss(m, d, 'lowpass', 700, t, 0.08, 0.12);
  };
  SFX.franchise = function (m, d, t) {   // a short brassy fanfare: ta-ta-ta-DAA, with a drum under the chord
    run(m, d, 'sawtooth', t, [19, 24, 28].map(function (s, i) { return [i * 0.1, kn(m, s), 0.13]; }), 0.24, BR);
    [24, 28, 31, 36].forEach(function (s, i) { brass(m, d, kn(m, s), t + 0.32, 1.05, 0.12, i === 3); });
    tone(m, d, 'triangle', kn(m, 0), t + 0.32, 1, 0.24, { a: 0.01, hold: 0.4 });
    tone(m, d, 'sine', 160, t + 0.32, 0.25, 0.3, { to: 62, glide: 0.12 });
    hiss(m, d, 'highpass', 5500, t + 0.3, 0.9, 0.09, { a: 0.02 });
    sparkle(m, d, t + 0.4, 8, 0.8);
  };
  SFX.perk = function (m, d, t, v) {   // a Golden Zest perk: the till's drawer, two bells that sit higher with the perk's level, a fizz of glints
    var n = pent(m, m.key + 43 + st(v) * 2.4);
    hiss(m, d, 'bandpass', 600, t, 0.07, 0.2, { to: 1500, q: 1.2, a: 0.02, noise: 'pink' });
    tone(m, d, 'triangle', 210, t + 0.05, 0.05, 0.25);
    bell(m, d, t + 0.11, mtof(n), 0.6, 0.18);
    bell(m, d, t + 0.17, mtof(pent(m, n + 4)), 0.7, 0.15);
    sparkle(m, d, t + 0.2, 7, 0.5, 0.045);
  };
  SFX.chapter = function (m, d, t) {   // a curtain of harp running up two octaves, then a bell chord with shimmer
    for (var i = 0; i < 11; i++) pluck(m, d, pstep(m, 5 + i), t + i * 0.045, 0.5, 0.13);
    [[36, 0.2], [40, 0.16], [43, 0.14], [48, 0.12]].forEach(function (b) { bell(m, d, t + 0.52, kn(m, b[0]), 1.6, b[1]); });
    tone(m, d, 'sine', kn(m, 12), t + 0.52, 1.6, 0.14, { a: 0.08 });
    hiss(m, d, 'highpass', 6500, t + 0.45, 1.3, 0.08, { a: 0.1 });
    sparkle(m, d, t + 0.55, 12, 1.2);
  };
  SFX.legend = function (m, d, t) {   // the crowning fanfare: a call up the chord, IV - V - I in the brass, bells ringing out
    var C = [[0.62, 0.34, [17, 21, 24, 29], 5], [0.98, 0.34, [19, 23, 26, 31], 7], [1.34, 2, [24, 28, 31, 36, 40], 0]];
    run(m, d, 'sawtooth', t, [19, 24, 28, 31, 36].map(function (s, i) { return [i * 0.1, kn(m, s), 0.15]; }), 0.24, BR);
    C.forEach(function (c, i) {
      c[2].forEach(function (s, j) { brass(m, d, kn(m, s), t + c[0], c[1], 0.1, i === 2 && j === 4); });
      tone(m, d, 'triangle', kn(m, c[3]), t + c[0], c[1], 0.22, { a: 0.01, hold: c[1] * 0.4 });
    });
    run(m, d, 'sine', t, C.map(function (c) { return [c[0], 160, 0.2, 1, 62]; }), 0.3);
    [36, 40, 43, 48].forEach(function (s, i) { bell(m, d, t + 1.4 + i * 0.12, kn(m, s), 1.4, 0.1, METAL); });
    hiss(m, d, 'highpass', 6000, t + 1.34, 1.6, 0.11, { a: 0.02 });
    sparkle(m, d, t + 1.4, 18, 1.8);
  };
  /* The Golden Bell Parade */
  SFX.whistle = function (m, d, t) {   // a referee's pea whistle on the band's chord: a short blast, then a long one
    var f = cn(m, 41), L = [[0, f, 0.16], [0.24, f, 0.5]];
    run(m, d, 'sine', t, L, 0.13, { a: 0.012, hold: 0.7, vib: [31, f * 0.055] });
    run(m, d, 'sine', t, [[0, f * 2, 0.16], [0.24, f * 2, 0.5]], 0.015, { a: 0.012, hold: 0.7, vib: [31, f * 0.11] });
    L.forEach(function (b) { hiss(m, d, 'bandpass', f, t + b[0], b[2], 0.1, { q: 4, a: 0.01, hold: b[2] * 0.6 }); });
  };
  SFX.goldbell = function (m, d, t) {   // the bell turns gold: a shimmering run up the chord to a bright double strike, an octave on top
    [0, 4, 7, 12, 16].forEach(function (k, i) { bell(m, d, t + i * 0.07, kn(m, 24 + k), 0.6, 0.09, TING); });
    shopbell(m, d, t + 0.4, kn(m, 36), 0.2, 0, 1);
    shopbell(m, d, t + 0.56, kn(m, 36), 0.2, 1, 1);
    sparkle(m, d, t + 0.3, 10, 0.9, 0.05);
  };
  SFX.parade = function (m, d, t, v) {   // the drum major's whistle, a drum roll, and the band strikes up (the chord lands at 1.86 s: the march starts there)
    SFX.whistle(m, d, t, v);
    grain(m, d, t + 0.62, 0.3, 7, 0.14, { f: [1500, 2300], len: 0.04, q: 1.2 });
    grain(m, d, t + 0.94, 0.3, 7, 0.26, { f: [1500, 2300], len: 0.04, q: 1.2 });
    run(m, d, 'sawtooth', t + 1.3, [[0, kn(m, 19), 0.13], [0.14, kn(m, 19), 0.13], [0.28, kn(m, 19), 0.13], [0.42, kn(m, 24), 0.13]], 0.24, BR);
    [24, 28, 31].forEach(function (s, i) { brass(m, d, kn(m, s), t + 1.86, 0.9, 0.12, i === 2); });
    tone(m, d, 'sine', 150, t + 1.86, 0.3, 0.4, { to: 62, glide: 0.12 });
    sparkle(m, d, t + 1.9, 8, 0.7);
  };
  SFX.cheer = function (m, d, t, v) {   // a group got its cups: a few voices going "ey!", hands clapping, the coins
    [1.9, 1, 1.35].forEach(function (k, i) { var f = (200 + 40 * rnd()) * k * v; hum(m, d, t + i * 0.05, [[0, 0.3 + 0.1 * rnd(), f, f * 1.3, 'a', 'e']], 0.3); });
    grain(m, d, t + 0.05, 0.5, 8 + Math.floor(rnd() * 7), 0.12, { f: [1200, 2500], len: 0.02 });
    SFX.coin(m, d, t + 0.05, 1, NONE);
  };
  SFX.megaphone = function (m, d, t, v) {   // through the brass megaphone: "hey!" twice, bouncing down the street, and the bell answers
    var f = 290 * v;
    hum(m, d, t, [[0, 0.2, f, f * 0.84, 'h'], [0.26, 0.2, f * 1.12, f * 0.9, 'h']], 0.5);
    [0, 0.26].forEach(function (at) { hiss(m, d, 'bandpass', 2400, t + at, 0.06, 0.08, { q: 2 }); });
    bell(m, d, t + 0.5, kn(m, 36), 0.7, 0.12, METAL);
  };
  SFX.windchime = function (m, d, t) {   // the sweet wind chime: a tumble of glassy notes from the key
    for (var i = 0; i < 8; i++) bell(m, d, t + i * 0.1 + rnd() * 0.05, pstep(m, 12 + Math.floor(rnd() * 8)), 0.9, 0.07, TING);
    hiss(m, d, 'highpass', 7000, t, 0.9, 0.04, { a: 0.2 });
  };
  SFX.rainbow = function (m, d, t) {   // the clouds part: a harp sweep two octaves up the scale
    for (var i = 0; i < 15; i++) pluck(m, d, kn(m, 12 + MAJOR[i % 7] + 12 * Math.floor(i / 7)), t + i * 0.045, 0.5, 0.12);
    bell(m, d, t + 0.7, kn(m, 43), 1.2, 0.1);
    hiss(m, d, 'highpass', 5000, t + 0.1, 1.2, 0.05, { a: 0.4 });
  };
  SFX.friendly = function (m, d, t, v) {   // friends on their way: a warm major chord, then two heart pops
    [0, 4, 7, 12].forEach(function (k, i) { pluck(m, d, kn(m, 12 + k), t + i * 0.06, 0.8, 0.14); });
    run(m, d, 'sine', t, [[0.35, 420 * v, 0.09, 1, 860 * v], [0.5, 520 * v, 0.09, 1, 1060 * v]], 0.22);
  };
  SFX.golden = function (m, d, t) {   // the golden clapper: the key's chord in gold and a shower of glitter
    [31, 36, 40, 43].forEach(function (s, i) { bell(m, d, t + i * 0.05, kn(m, s), 1.5, 0.11); });
    hiss(m, d, 'highpass', 6000, t + 0.05, 1.3, 0.08, { a: 0.03 });
    sparkle(m, d, t + 0.1, 16, 1.3);
  };
  SFX.ringend = function (m, d, t) { bell(m, d, t, kn(m, 31), 0.5, 0.1, TING); bell(m, d, t + 0.13, kn(m, 28), 0.7, 0.1, TING); };   // a special ring wears off: two tings stepping down
  SFX.itemget = function (m, d, t, v, o) {   // a limited item: a little reveal up the chord, longer and higher for the rarer ones
    var k = clamp(o.tier | 0, 0, 3), A = [0, 4, 7, 12, 16, 19, 24], n = 3 + Math.min(2, k), i;
    for (i = 0; i < n; i++) pluck(m, d, kn(m, 24 + A[i + Math.min(k, 2)]), t + i * 0.07, 0.4, 0.16);
    bell(m, d, t + 0.36, kn(m, 36 + A[Math.min(k, 2)]), 1, 0.12);
    sparkle(m, d, t + 0.4, 4 + k * 3, 0.6);
  };
  SFX.swap = function (m, d, t, v) { hiss(m, d, 'bandpass', 600 * v, t, 0.26, 0.4, { to: 2600 * v, q: 0.9, a: 0.1, noise: 'pink' }); SFX.pop(m, d, t + 0.24); };
  SFX.exchange = function (m, d, t, v) {   // the item flies into the bell, and it rings
    hiss(m, d, 'bandpass', 500 * v, t, 0.4, 0.4, { to: 3000 * v, q: 0.9, a: 0.25, noise: 'pink' });
    SFX.bell(m, d, t + 0.42);
    sparkle(m, d, t + 0.5, 5, 0.4);
  };
  /* The interface, the counter and the customers' moods */
  SFX.tab = function (m, d, t, v) {   // a tab or a chip: a card flicked over, softer than a button's tap
    hiss(m, d, 'bandpass', 1700 * v, t, 0.035, 0.3, { to: 3800 * v, q: 1.4, a: 0.006, noise: 'pink' });
    tone(m, d, 'sine', 560 * v, t + 0.012, 0.03, 0.14, { to: 430 * v, a: 0.002 });
  };
  SFX.clink = function (m, d, t, v) {   // the last coin of a reward drops into the cash pill
    bell(m, d, t, pn(m, 43, v), 0.3, 0.16, TING);
    bell(m, d, t + 0.05, pn(m, 47, v), 0.45, 0.14, TING);
    tone(m, d, 'sine', 300 * v, t, 0.05, 0.12, { to: 180 * v });
  };
  SFX.ice = function (m, d, t, v, o) {   // cubes into the cup: a clink for each (up to three) and a rattle against the side
    for (var i = 0, n = clamp(o.n | 0 || 2, 1, 3), L = []; i < n; i++) L.push([i * 0.055 + rnd() * 0.02, (2900 + 900 * rnd()) * v, 0.07, 0.85 + 0.15 * rnd()]);
    run(m, d, 'sine', t, L, 0.11, { a: 0.002 });
    grain(m, d, t, 0.05 * n + 0.04, n + 1, 0.05, { f: [2500, 6000], len: 0.01 });
    tone(m, d, 'sine', 420 * v, t + 0.02, 0.04, 0.08, { to: 300 * v });
  };
  SFX.serve = function (m, d, t, v) {   // the cup set down on the counter
    tone(m, d, 'sine', 210 * v, t, 0.07, 0.3, { to: 140 * v, a: 0.003 });
    tone(m, d, 'triangle', (600 + 90 * rnd()) * v, t, 0.03, 0.08, { a: 0.002 });
  };
  SFX.yum = function (m, d, t, v, o) {   // delighted: "mm-mm!", two hummed notes going up, and a glint on the bar's chord
    var f = vox(o, v);
    hum(m, d, t, [[0, 0.13, f, f * 1.12, 'm'], [0.16, 0.26, f * 1.33, f * 1.7, 'm', 'a']], 0.5);
    tone(m, d, 'sine', cn(m, 43), t + 0.32, 0.14, 0.02);
  };
  SFX.sour = function (m, d, t, v, o) {   // too sour: a pucker that squeaks up, then a shudder
    var f = vox(o, v);
    hum(m, d, t, [[0, 0.12, f * 1.5, f * 2.4, 'e'], [0.13, 0.22, f * 1.3, f * 1.1, 'e', 'm', 0.9]], 0.5, [24, 0.05, 0.13]);
  };
  SFX.pricey = function (m, d, t, v, o) {   // too dear: "ooh", sliding down on a breath
    var f = vox(o, v);
    hum(m, d, t, [[0, 0.32, f * 1.6, f * 0.9, 'u', 'o']], 0.5, [6, 0.012, 0.12]);
    hiss(m, d, 'bandpass', 1500 * v, t, 0.3, 0.04, { to: 800 * v, q: 3, a: 0.03, noise: 'pink' });
  };
  SFX.sigh = function (m, d, t, v, o) {   // tired of waiting: two ticks of a clock and a breathy sigh
    var f = vox(o, v);
    run(m, d, 'sine', t, [[0, 1500 * v, 0.03], [0.13, 1150 * v, 0.03]], 0.12, { a: 0.002 });
    hiss(m, d, 'bandpass', 900 * v, t + 0.26, 0.4, 0.14, { to: 450 * v, q: 1.6, a: 0.08, noise: 'pink' });
    hum(m, d, t + 0.26, [[0, 0.36, f * 1.2, f * 0.8, 'a', 'u']], 0.12);
  };
  SFX.aww = function (m, d, t, v, o) {   // nothing left for them: "aww", two soft notes falling
    var f = vox(o, v);
    hum(m, d, t, [[0, 0.16, f * 1.3, f * 1.22, 'a', 'o'], [0.17, 0.3, f, f * 0.84, 'o']], 0.5);
  };
  SFX.hi = function (m, d, t, v, o) {   // a regular walks in: a soft two-note hello
    var f = vox(o, v);
    hum(m, d, t, [[0, 0.11, f * 1.3, f * 1.5, 'a'], [0.12, 0.22, f * 1.7, f * 1.55, 'a', 'e']], 0.5);
  };
  SFX.news = function (m, d, t) {   // something is going on in town: a little kalimba "did you hear?"
    [[24, 0], [28, 0.09], [31, 0.18], [28, 0.3], [36, 0.39]].forEach(function (n) { pluck(m, d, kn(m, n[0]), t + n[1], 0.2, 0.16); });
  };
  SFX.ready = function (m, d, t) {   // something big is ready (the franchise offer): three bright steps and a glint
    [0, 7, 12].forEach(function (k, i) { bell(m, d, t + i * 0.09, kn(m, 24 + k), 0.5, 0.14); });
    sparkle(m, d, t + 0.25, 5, 0.4, 0.04);
  };
  SFX.meter = function (m, d, t) {   // the squeeze meter pops up: get ready (two steps up, left hanging on the fifth)
    run(m, d, 'sine', t, [[0, kn(m, 16), 0.07, 1, kn(m, 19)], [0.07, kn(m, 24), 0.08 + 0.03 * rnd(), 1, kn(m, 31)]], 0.16);
  };
  SFX.gust = function (m, d, t, v) {   // the weather turns: a gust through the trees, a few leaves
    hiss(m, d, 'bandpass', 420 * v, t, 1.3, 0.3, { to: 900 * v, q: 0.8, a: 0.5, noise: 'pink' });
    hiss(m, d, 'bandpass', 1400 * v, t + 0.2, 0.9, 0.06, { to: 2200 * v, q: 1.2, a: 0.4, noise: 'pink' });
    grain(m, d, t + 0.35, 0.7, 6, 0.03, { f: [2500, 5500], len: 0.025 });
  };
  SFX.door = function (m, d, t, v) {   // a car door shutting: a soft thump and the latch
    tone(m, d, 'triangle', 150 * v, t, 0.14, 0.5, { to: 78, glide: 0.09, a: 0.004 });
    hiss(m, d, 'bandpass', 420, t, 0.07, 0.3, { q: 0.8 });
    hiss(m, d, 'bandpass', 2200 * v, t + 0.015, 0.02, 0.1, { q: 4 });
  };
  /* Per-effect tables. LEVEL: trim, set from the offline table (tools/audio-check.js) so every effect peaks inside its loudness tier.
     VAR: random spread of the cue's pitch v (default 0.05); it moves the unpitched layers and the voices, never a note (those snap to the key).
     GAP: least seconds between repeats (default 0.04). DUCK: seconds the music steps back; these are also the big cues the crowd rule lets through.
     SEND: how much goes to the room. */
  var LEVEL = { latch: 0.433, tada: 0.886, neon: 0.536, welcome: 0.395, farewell: 0.587, pour: 0.503, error: 0.119, bell: 0.364, ding: 0.564, trombone: 0.538, fanfare: 0.521, win: 0.454, chaching: 0.728, chime: 0.661, thunder: 0.458, grumble: 0.107, low: 0.084, groceries: 0.854, truckbuy: 0.521, travel: 0.295, paint: 0.199, horn: 0.595, rent: 1.02, perfect: 0.397, nice: 0.401, franchise: 0.474, perk: 0.682, legend: 0.471, chapter: 0.385, parade: 0.607, goldbell: 0.393, cheer: 0.16, megaphone: 0.13, golden: 0.439, rainbow: 0.698, exchange: 0.319, click: 0.263, tab: 0.557, tick: 0.39, tally: 0.287, ice: 0.977, yum: 0.0777, pricey: 0.0687, sigh: 0.34, aww: 0.0739, meter: 0.596, open: 0.245, close: 0.283, whoosh: 0.442, coin: 0.397, tip: 0.666, ting: 0.683, squeeze: 0.455, squish: 0.6, pop: 0.409, hm: 0.106, chirp: 0.117, jingle: 1.23, spend: 0.528, blip: 0.332, streak: 0.607, crack: 0.78, shield: 0.78, loyal: 0.57, powerup: 0.933, dexroll: 0.23, brake: 0.284, plink: 0.551, rolloff: 0.314, mom: 0.886, equip: 0.409, nope: 0.548, whistle: 0.834, windchime: 1.09, friendly: 0.686, ringend: 1.26, itemget: 0.875, swap: 0.294, clink: 0.391, serve: 0.386, sour: 0.11, hi: 0.0935, news: 1.02, ready: 0.811, gust: 0.888, door: 0.251 };
  var VAR = { coin: 0.02, perk: 0.02, hm: 0.16, grumble: 0.14, chirp: 0.1, low: 0.1, yum: 0.1, sour: 0.1, pricey: 0.12, sigh: 0.1, aww: 0.12, hi: 0.08, cheer: 0.08 };
  var GAP = { tick: 0.03, tally: 0.035, pop: 0.09, hm: 0.7, grumble: 0.35, chirp: 0.8, low: 0.8, coin: 0.06, tip: 0.07, ting: 0.1, squish: 0.07, blip: 0.2, whoosh: 0.15, pour: 0.12, spend: 0.15, thunder: 2, welcome: 0.3, streak: 0.15, crack: 0.25, shield: 0.3, farewell: 0.6, loyal: 0.08, powerup: 0.25,
    paint: 0.25, equip: 0.08, rent: 0.2, mom: 1, horn: 0.6, travel: 1, perfect: 0.1, nice: 0.1, nope: 0.1, perk: 0.12, franchise: 1, legend: 2, chapter: 1, cheer: 0.3, ringend: 0.3, itemget: 0.2, swap: 0.2, goldbell: 1, parade: 2,
    tab: 0.05, clink: 0.12, ice: 0.12, serve: 0.06, yum: 0.5, sour: 0.5, pricey: 0.7, sigh: 0.9, aww: 0.7, hi: 1.2, news: 1, ready: 1, meter: 0.3, gust: 3, door: 0.2, brake: 0.2 };
  var DUCK = { whistle: 0.6, tada: 0.6, fanfare: 1.6, win: 3.4, jingle: 0.9, chime: 1.1, trombone: 1.5, chaching: 0.5, groceries: 1.4, truckbuy: 2.8, franchise: 1.6, legend: 3.6, chapter: 2, perk: 0.4, parade: 2.4, goldbell: 0.8, golden: 0.8, rainbow: 0.8, ready: 0.6 };
  (function (S) { for (var a in S) S[a].split(' ').forEach(function (k) { SEND[k] = +a; }); })({
    0: 'click tab tick', 0.03: 'error serve nope brake', 0.05: 'open close tally blip whoosh pour ice squeeze squish meter spend paint swap', 0.08: 'pop equip latch door nice',
    0.1: 'coin rent hm grumble chirp low yum sour pricey sigh aww hi travel', 0.14: 'clink tip loyal chaching megaphone gust dexroll rolloff plink',
    0.2: 'ting ding perfect streak crack shield farewell powerup neon tada mom horn whistle cheer friendly ringend news ready welcome itemget perk',
    0.26: 'jingle chime fanfare win franchise legend chapter parade groceries truckbuy trombone', 0.32: 'bell goldbell golden exchange windchime rainbow thunder' });

  /** Build one effect at time t. Shared by play() and the offline tests.
   *  o.pan (-1..1, held inside +-0.45) or o.x (a world x: the screen's edges are +-0.35) places it; SEND[name] sends it to the room. */
  function fire(m, name, t, o, k) {
    var c = m.ctx, out = gn(c, (LEVEL[name] || 1) * (o.gain || 1) * (k || 1) * LV.fx), last = out, vr = VAR[name] == null ? 0.05 : VAR[name], s = SEND[name], p = o.pan, grp;
    if (s == null) s = 0.06;
    if (p == null && o.x != null && SS.view && SS.view.w) p = (SS.view.toX(o.x) / SS.view.w - 0.5) * 0.7;
    if (p) { last = pan(c, clamp(p, -0.45, 0.45)); out.connect(last); }
    last.connect(m.sfx);
    if (REPEAT[name]) last.connect(m.sfxEcho);
    if (m.keyEnd && t > m.keyEnd) { m.key = KEY; m.chord = TRIAD; m.minor = false; m.keyEnd = 0; }   // the band has stopped: back to F
    grp = m.grp = { out: last, wet: s > 0 ? wet(m, last, 'sfx', s) : null, n: 0 };
    try { SFX[name](m, out, t, (o.pitch || 1) * (1 + (rnd() - 0.5) * vr), o); } finally { m.grp = null; }
    if (!grp.n) { last.disconnect(); if (grp.wet) grp.wet.disconnect(); }   // refused by the voice cap: nothing will ever unhook it
    if (DUCK[name]) {                                 // overlapping cues (cha-ching, then a milestone fanfare) keep the music down until the last one ends
      m.duckEnd = Math.max(m.duckEnd || 0, t + DUCK[name]);
      m.duck.gain.cancelScheduledValues(t);
      m.duck.gain.setTargetAtTime(0.42, t, 0.04);
      m.duck.gain.setTargetAtTime(1, m.duckEnd, 0.35);
    }
  }

  /** The guards every live effect passes (the offline tests use them too): a minimum gap per name, the voice cap, and the
   *  crowd rule: from the third effect landing inside the same 70 ms each one is quieter, and past the seventh they are
   *  dropped. The big, rare cues (the ones that duck the music) always get through at full level. Returns true if it played. */
  function cue(m, name, now, o) {
    var big = DUCK[name], k = 1;
    if (!Object.prototype.hasOwnProperty.call(SFX, name) || now - (m.lastAt[name] || -9) < (GAP[name] || 0.04) || (m.fx > CAP && !big)) return false;
    if (now - m.crowdT > 0.07) { m.crowdT = now; m.crowdN = 0; }
    if (!big) { if (++m.crowdN > 7) return false; if (m.crowdN > 2) k = Math.sqrt(2 / m.crowdN); }
    m.lastAt[name] = now;
    o = o || NONE;
    fire(m, name, now + 0.012 + (o.delay > 0 ? o.delay : 0), o, k);
    return true;
  }

  /* ------------------------------------------------------------------ *
   * Music: one sequencer in F major. Moods share the harmony and cross-fade
   * by part (pad, chords, bass, lead, drums); the tempo glides between them.
   * ------------------------------------------------------------------ */
  var MOODS = {
    title:   { bpm: 86,  swing: 0.16, dens: 0.42, busy: 0, strum: 0, pad: 1,   stab: 0,   bass: 0.7, lead: 0.75, drum: 0.4 },
    prep:    { bpm: 96,  swing: 0.14, dens: 0.5,  busy: 0, strum: 2, pad: 0.6, stab: 0.7, bass: 0.8, lead: 0.7,  drum: 0.55 },
    day:     { bpm: 112, swing: 0.1,  dens: 0.72, busy: 1, strum: 1, pad: 0.3, stab: 1,   bass: 1,   lead: 1,    drum: 1 },
    results: { bpm: 74,  swing: 0.18, dens: 0.34, busy: 0, strum: 2, pad: 1,   stab: 0.5, bass: 0.6, lead: 0.6,  drum: 0.2 }
  };
  var PARTS = ['pad', 'stab', 'bass', 'lead', 'drum'];
  var CH = { I: [0, 0], ii: [2, 1], iii: [4, 1], IV: [5, 0], V: [7, 0], vi: [9, 1] };   // [semitones above the tonic, minor]
  var PROGS = [['I', 'vi', 'IV', 'V'], ['I', 'iii', 'IV', 'V'], ['vi', 'IV', 'I', 'V'], ['ii', 'V', 'I', 'vi'], ['IV', 'V', 'iii', 'vi'], ['I', 'IV', 'ii', 'V']];
  var BASS_DAY = [1, 0, 0, 0, 0, 0, 1, 0, 2, 0, 0, 0, 1, 0, 3, 0], BASS_EASY = [1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0];
  var ARP = [0, 1, 2, 3, 2, 1, 2, 1];

  function musicCreate(m, mood, seed) {
    var c = m.ctx, mu = { m: m, mood: mood, bpm: 0, next: 0, step: 0, bar: 0, idx: 4, part: {}, lead: [], leadD: [], night: 0, fair: false, voice: 0, air: false,
      rnd: SS.mulberry32 ? SS.mulberry32(seed || 20240607) : rnd };
    PARTS.forEach(function (k) { mu.part[k] = gn(c, MOODS[mood][k]); });
    chain(mu.part.pad, bq(c, 'lowpass', 1500, 0.5), m.music);
    chain(mu.part.stab, pan(c, -0.3), m.music);
    chain(mu.part.lead, pan(c, 0.25), m.music);
    mu.part.lead.connect(m.musEcho);
    mu.part.bass.connect(m.music); mu.part.drum.connect(m.music);
    return mu;
  }
  /* How the hour and the place colour the day's tune: after dark the drums and strums step back, the pad comes up, the
     tempo eases and the whole band sounds softer (the mixer's tone filter closes); at the carnival an organ doubles the lead. */
  var HOUR = { pad: 0.55, stab: -0.4, bass: -0.1, lead: -0.2, drum: -0.55 };
  function musicMood(mu, mood, t) {
    mu.mood = mood;
    musicTint(mu, mu.night, mu.fair, t);
  }
  function musicTint(mu, night, fair, t) {
    var n = mu.mood === 'day' ? clamp(night || 0, 0, 1) : 0, M = MOODS[mu.mood];
    mu.night = night || 0; mu.fair = !!fair;
    PARTS.forEach(function (k) { mu.part[k].gain.setTargetAtTime(Math.max(0, M[k] + HOUR[k] * n), t, 0.5); });
    mu.m.tone.frequency.setTargetAtTime(16000 - 12800 * n, t, 0.8);
  }
  /** A one-bar idea: w = how eagerly each 16th wants a note (lower plays first), d = melodic step taken there. */
  function motif(r) {
    var w = [], d = [], s;
    for (s = 0; s < 16; s++) {
      w[s] = r() / (s % 4 === 0 ? 1 : s % 2 === 0 ? 0.7 : 0.2);
      d[s] = Math.round((r() + r() - 1) * 3);
    }
    return { w: w, d: d };
  }
  function snap(idx, rootPc, third) {                 // nearest pentatonic note that belongs to the chord
    for (var k = 0, j, rel; k < 5; k++) {
      j = idx + (k & 1 ? (k + 1) >> 1 : -(k >> 1));
      if (j < 0 || j > 9) continue;
      rel = (PENTA[j % 5] - rootPc + 12) % 12;
      if (rel === 0 || rel === third || rel === 7) return j;
    }
    return idx;
  }
  function planBar(mu, M) {
    var r = mu.rnd, b = mu.bar & 3, sec = mu.bar >> 2, c, rootN, third, i, s, idx, mot, last = -1, hit;
    if (b === 0) {                                    // new four-bar phrase: home progression, then a detour, and so on
      mu.prog = PROGS[sec & 1 ? 1 + Math.floor(r() * (PROGS.length - 1)) : 0];
      if (!mu.motA || r() < 0.6) mu.motA = motif(r);
      mu.motB = motif(r);
      mu.rest = sec > 1 && !mu.rest && r() < 0.2;                 // now and then the lead sits a phrase out,
      mu.thin = sec > 2 && r() < 0.15;                //   the drums drop back,
      mu.voice = r() < 0.3 + 0.35 * (mu.night || 0) ? 1 : r() < 0.25 ? 2 : 0;   //   the lead is whistled (more so at night) or played on soft mallets instead of plucked,
      mu.air = sec > 3 && !mu.air && sec - (mu.aired || 0) > 5 && r() < 0.4;     //   and every few minutes the band takes a breather: pad and bass alone
      if (mu.air) { mu.aired = sec; mu.rest = mu.thin = true; }
    }
    c = CH[mu.prog[b]]; rootN = KEY + c[0]; third = c[1] ? 3 : 4;
    mu.bassN = 41 + (rootN - 41) % 12;
    i = 48 + (rootN - 48) % 12;
    mu.padN = [i, i + 7, i + 12 + third, i + (c[1] ? 19 : 14)];
    mu.stabN = [0, third, 7].map(function (x) { return 60 + (rootN + x) % 12; }).sort(function (p, q) { return p - q; });
    mu.stabN.push(mu.stabN[0] + 12);
    mu.pickup = r() < 0.35; mu.kx = r() < 0.3; mu.fill = b === 3 && r() < 0.6;
    mot = b === 2 ? mu.motB : mu.motA; idx = mu.idx;
    for (s = 0; s < 16; s++) {
      mu.lead[s] = 0;
      hit = b === 3 && s >= 8 ? s === 8 : mot.w[s] < M.dens;      // the phrase ends on a held note, then breathes
      if (mu.rest || !hit) continue;
      i = mot.d[s];
      idx = clamp(idx + ((idx > 6 && i > 0) || (idx < 3 && i < 0) ? -i : i), 0, 9);      // turns back toward the middle of its range
      if (s % 8 === 0) idx = snap(idx, c[0], third);
      mu.lead[s] = KEY + 12 + 12 * Math.floor(idx / 5) + PENTA[idx % 5];
      if (last >= 0) mu.leadD[last] = Math.min(6, s - last);
      last = s;
    }
    if (last >= 0) mu.leadD[last] = b === 3 ? 8 : Math.min(6, 16 - last);
    mu.idx = idx;
  }
  function strum(mu, t, up, g) {
    for (var i = 0, n = up ? 3 : 4; i < n; i++) tone(mu.m, mu.part.stab, 'triangle', mtof(mu.stabN[up ? 3 - i : i]), t + i * 0.013, 0.24, g);
  }
  function kick(m, d, t, g) { tone(m, d, 'sine', 150, t, 0.2, g, { to: 52, glide: 0.1, a: 0.004 }); }
  function shaker(m, d, t, g) { hiss(m, d, 'highpass', 6000, t, 0.05, g); }
  function musicStep(mu, t) {
    var m = mu.m, M = MOODS[mu.mood], P = mu.part, s = mu.step, r = mu.rnd, i, n;
    var hot = paradeOn && mu.mood === 'day';                 // the parade: the music marches, with a snare and a looping brass call
    var want = M.bpm * (mu.mood === 'day' ? (1 + 0.07 * (speed() - 1)) * (1 - 0.1 * (mu.night || 0)) : 1) * (hot ? 1.08 : 1);
    mu.bpm = mu.bpm ? mu.bpm + (want - mu.bpm) * 0.12 : want;
    var sd = 15 / mu.bpm, at = t + (s & 1 ? sd * M.swing : 0), bar = sd * 16, vel = 0.85 + 0.3 * r();
    if (s === 0) {
      planBar(mu, M);
      m.musEcho.time.setTargetAtTime(sd * 3, t, 0.2);                                         // echo on the dotted eighth
      if (M.pad > 0.05) for (i = 0; i < 4; i++) tone(m, P.pad, 'triangle', mtof(mu.padN[i]), t, bar + 0.6, 0.09, { a: bar * 0.3, hold: bar * 0.45 });
    }
    n = hot ? (s % 4 ? 0 : s % 8 ? 2 : 1) : (M.busy ? BASS_DAY : BASS_EASY)[s];   // the parade's tuba: root, fifth, root, fifth
    if (s === 14 && !M.busy && mu.pickup) n = 2;
    if (n) {
      i = mtof(mu.bassN + (n === 2 ? 7 : n === 3 ? 12 : 0));
      tone(m, P.bass, 'triangle', i, at, sd * (M.busy ? 2.6 : 5), 0.26 * vel, { a: 0.012 });
      tone(m, P.bass, 'sine', i * 2, at, sd * (M.busy ? 2 : 3.5), 0.1 * vel, { a: 0.012 });   // an octave up, so small speakers still hear the bass line
    }
    if (M.strum === 1 && !(mu.air && !hot)) {         // sunny off-beat strums (the fair's oom-pah keeps every one)
      if (s === 4 || s === 12) strum(mu, at, 0, 0.13);
      else if ((s === 6 || s === 10 || s === 14) && r() < (mu.fair ? 0.9 : 0.55)) strum(mu, at, 1, 0.08);
    } else if (M.strum === 2 && !(s & 1)) tone(m, P.stab, 'triangle', mtof(mu.stabN[ARP[s >> 1]]), at, sd * 3.5, 0.14 * vel);
    n = mu.lead[s];
    if (n) {
      i = Math.max(0.24, mu.leadD[s] * sd * 1.1);
      if (mu.voice === 1) tone(m, P.lead, 'sine', mtof(n), at, i, 0.22 * vel, { a: 0.03, hold: i * 0.45, vib: [5.5, mtof(n) * 0.006] });
      else if (mu.voice === 2) { tone(m, P.lead, 'sine', mtof(n + 12), at, Math.min(i, 0.5), 0.2 * vel, { a: 0.004 }); tone(m, P.lead, 'sine', mtof(n + 24), at, 0.12, 0.05 * vel, { a: 0.004 }); }
      else pluck(m, P.lead, mtof(n), at, i, 0.27 * vel);
      if (mu.fair && mu.mood === 'day') tone(m, P.lead, 'square', mtof(n + 12), at, i * 0.8, 0.03 * vel, { a: 0.03, hold: i * 0.4, flt: ['lowpass', 1700, 0.6], vib: [5.5, 4] });
    }
    if (hot && s === 0 && !(mu.bar & 3)) hiss(m, P.drum, 'highpass', 5200, at, 0.9, 0.09, { a: 0.004 });   // a cymbal opens each phrase of the march
    if (hot && MARCH[s]) tone(m, P.lead, 'sawtooth', mtof(mu.stabN[MARCH[s] - 1] + 12), at, sd * (s === 12 ? 3.4 : 1.4), 0.07 * vel, { a: 0.015, hold: sd * 0.6, flt: ['lowpass', 2000, 0.8] });
    if (M.busy && (!mu.thin || hot)) {
      if (s === 0 || s === 8 || (s === 10 && mu.kx) || (hot && s % 4 === 0)) kick(m, P.drum, at, 0.3);
      if (hot && !(s & 1)) snare(m, P.drum, at, s % 4 ? 0.07 : 0.12);
      if (s === 4 || s === 12) { hiss(m, P.drum, 'bandpass', 1900, at, 0.1, 0.22, { q: 1.2 }); tone(m, P.drum, 'triangle', 330, at, 0.05, 0.1, { to: 200 }); }
      if (!(s & 1)) shaker(m, P.drum, at, s % 4 === 2 ? 0.1 : 0.055);
      else if ((mu.fill && s > 11) || r() < 0.2) shaker(m, P.drum, at, 0.035);
    } else {
      if (s === 0 || (s === 8 && mu.mood === 'prep')) kick(m, P.drum, at, 0.24);
      if (s % 4 === 2) shaker(m, P.drum, at, 0.07);
      if (s === 12 && mu.mood !== 'title') tone(m, P.drum, 'sine', 820, at, 0.06, 0.12);      // wood block
    }
    mu.step = (s + 1) & 15;
    if (!mu.step) mu.bar++;
    mu.next = t + sd;
  }
  function musicRun(mu, until) { while (mu.next < until) musicStep(mu, mu.next); }

  /* ------------------------------------------------------------------ *
   * Ambience: five places, the weather and the hour.
   * Beds are pink or brown noise read at two places in one buffer for left and right (wide, and safe in mono), built only while
   * they are audible and moved by scheduled events (a wave, a gust, a flutter of leaves), never by a sine. The dense textures
   * (rain on the awning, the fair's crowd, crickets, cicadas) are loops baked once. Spots are one to three voices each and at
   * most six are alive. Far-off sounds go through a low-pass and the room. All of it ducks under the effects and the band.
   * Limits (audio plan 10): 10 continuous sources, 6 spot voices. No tune plays here: the carousel organ is the music's now.
   * ------------------------------------------------------------------ */
  function norm(d) { for (var i = 0, pk = 1e-9; i < d.length; i++) if (Math.abs(d[i]) > pk) pk = Math.abs(d[i]); for (i = 0; i < d.length; i++) d[i] *= 0.9 / pk; return d; }
  /** A bake job that calls f(i) for i = 0..n-1, step of them a turn, so no slice is long. */
  function part(n, step, f) { var i = 0; return function () { for (var e = Math.min(n, i + step); i < e; i++) f(i); return i < n; }; }
  bake('amb', function () {                             // the four loops, at 32 kHz; every one wraps round, so its seam is silent
    var sr = 32000, W = 6.2832 / sr, rain = new Float32Array(sr * 4), crowd = new Float32Array(sr * 6), crick = new Float32Array(sr * 2), cic = new Float32Array(sr * 4);
    return [part(600, 50, function (q) {                // rain on taut cloth: 150 drops a second, a tick each, and now and then the cloth's own thud
      for (var n = rain.length, j = rnd() * n | 0, len = q % 8 ? 200 : 1400, f = q % 8 ? 2000 + 3000 * rnd() : 380 + 400 * rnd(), g = (0.4 + 0.6 * rnd()) * (q % 8 ? 1 : 0.5), i = 0; i < len; i++)
        rain[(j + i) % n] += g * Math.sin(W * f * i) * Math.exp(-6 * i / len);
    }), part(84, 8, function () {                       // a crowd: 84 hummed syllables, four or so at a time, each a buzz through a mouth's two resonances (never a word)
      var n = crowd.length, len = 4500 + 9500 * rnd() | 0, j = rnd() * n | 0, f0 = (rnd() < 0.5 ? 105 : 185) * (1 + 0.5 * rnd()) / sr, gl = 0.3 * (rnd() - 0.5) / len,
        a = 1.97 * Math.cos(W * (350 + 450 * rnd())), b = 1.97 * Math.cos(W * (1000 + 1300 * rnd())), g = 0.4 + 0.6 * rnd(), ph = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, i, y, z, w;
      for (i = 0; i < len; i++) {
        ph += f0 * (1 + gl * i); ph -= ph | 0;
        y = ph - 0.5 + a * y1 - 0.9702 * y2; z = ph - 0.5 + b * z1 - 0.9702 * z2;
        w = Math.sin(3.1416 * i / len);
        crowd[(j + i) % n] += g * w * w * (y - y2 + 0.7 * (z - z2));   // each resonance as a band-pass: the mouth, not the chest
        y2 = y1; y1 = y; z2 = z1; z1 = z;
      }
    }), part(crick.length, 16000, function (i) {        // one cricket: three pulses of its note, twice a second
      var u = i / sr * 2 % 1, v = u * 15 % 1;
      if (u < 0.2 && v < 0.5) crick[i] = Math.sin(W * 4300 * i) * Math.pow(Math.sin(6.2832 * v), 2);
    }), part(cic.length, 16000, function (i) {          // cicadas in the heat: a rasp that comes and goes
      cic[i] = (Math.sin(W * 5200 * i) + 0.8 * Math.sin(W * 5650 * i) + 0.6 * Math.sin(W * 6100 * i)) * Math.pow((0.5 + 0.5 * Math.sin(W * 44 * i)) * Math.sin(W * i / 8), 2) / 2.4;
    }), function () { bank('patter', 0, norm(rain)); bank('crowd', 0, norm(crowd)); bank('crickets', 0, crick); bank('cicada', 0, cic); }];
  });
  /** Bed noise: pink, left and right from the two halves of one loop (a stereo buffer made once a context, 1.5 MB: one source a bed
   *  instead of two and two panners). A third of each side leaks across, so mono loses 1 dB and nothing thins. */
  function wide(m, l, t) {
    var c = m.ctx, s = c.createBufferSource(), d, n, h, L, R, i;
    if (!m.pink2) {
      d = noiseBuf(m, 'pink').getChannelData(0); n = d.length; h = n >> 1;
      m.pink2 = c.createBuffer(2, n, c.sampleRate); L = m.pink2.getChannelData(0); R = m.pink2.getChannelData(1);
      for (i = 0; i < n; i++) { L[i] = 0.75 * d[i] + 0.25 * d[(i + h) % n]; R[i] = 0.25 * d[i] + 0.75 * d[(i + h) % n]; }
    }
    s.buffer = m.pink2; s.loop = true; s.start(t, rnd() * 3.9); l.src.push(s);
    return s;
  }
  /** A baked loop as a bed: n copies (1 or 2) spread width apart, the second from another place in the loop and a little lower. Waits (false) until the loop is baked. */
  function looped(name, n, width) {
    return function (m, l, t) {
      var c = m.ctx, B = BANK[name], e = B && B.ok && B[0], i, s;
      if (!e) return false;
      if (!m.bufs[e.id]) (m.bufs[e.id] = c.createBuffer(1, e.d.length, e.sr)).getChannelData(0).set(e.d);
      for (i = 0; i < n; i++) {
        s = c.createBufferSource(); s.buffer = m.bufs[e.id]; s.loop = true; s.playbackRate.value = 1 - 0.065 * i;
        chain(s, pan(c, (i * 2 - n + 1) * width), l.g); s.start(t, i * 1.3); l.src.push(s);
      }
    };
  }
  /* Each builder plays into l.g and lists what it started in l.src. The events in ambRun move gains only (l.sw, l.hi): a filter
     that is always gliding costs a new set of coefficients every sample. */
  var LAYER = {
    wind: function (m, l, t) {                          // the air of a place: a low body that swells in gusts, and leaves over it
      var c = m.ctx, n = wide(m, l, t);
      l.sw = gn(c, 0.4); l.hi = gn(c, 0.1);
      chain(n, bq(c, 'bandpass', 330, 0.5), l.sw, l.g); chain(n, bq(c, 'bandpass', 3400, 0.6), l.hi, l.g);
    },
    surf: function (m, l, t) {                          // the sea: the swell underneath, and the crash of each wave over it
      var c = m.ctx, n = wide(m, l, t);
      l.sw = gn(c, 0.25); l.hi = gn(c, 0);
      chain(n, bq(c, 'highpass', 90, 0.5), bq(c, 'lowpass', 340, 0.5), l.sw, l.g); chain(n, bq(c, 'bandpass', 1300, 0.5), l.hi, l.g);
    },
    city: function (m, l, t) {                          // traffic far off, and an air-conditioner's hum (120 Hz, its octave and a trace above for small speakers)
      var c = m.ctx, h = c.createOscillator();
      h.setPeriodicWave(c.createPeriodicWave(new Float32Array(5), new Float32Array([0, 1, 0.5, 0.15, 0.1]))); h.frequency.value = 120;
      l.sw = gn(c, 0.6);
      chain(wide(m, l, t), bq(c, 'bandpass', 380, 0.45), bq(c, 'highpass', 110, 0.5), l.sw, l.g);
      chain(h, gn(c, 0.024), l.g); h.start(t); l.src.push(h);
    },
    fair: function (m, l, t) {                          // a ride going round, side to side
      var c = m.ctx, n = nz(m, 'pink'), lfo = os(c, 'sine', 0.3), p = pan(c, 0);
      chain(n, bq(c, 'bandpass', 560, 1.2), p, l.g);
      if (p.pan) chain(lfo, gn(c, 0.7), p.pan);
      n.start(t, rnd()); lfo.start(t); l.src.push(n, lfo);
    },
    crowd: looped('crowd', 2, 0.5),
    rain: function (m, l, t) {                          // the wash on the pavement, and the gutter running to one side
      var c = m.ctx, n = nz(m, 'pink');
      l.fq = bq(c, 'bandpass', 1900, 7);
      chain(wide(m, l, t), bq(c, 'highpass', 1200, 0.5), bq(c, 'lowpass', 5200, 0.5), l.g);
      chain(n, l.fq, gn(c, 1.1), pan(c, -0.5), l.g); n.start(t, rnd()); l.src.push(n);
    },
    patter: looped('patter', 1, 0),                     // on the awning, overhead
    water: function (m, l, t) {                         // the park's fountain, to the right
      var c = m.ctx, n = nz(m, 'pink');
      l.fq = bq(c, 'bandpass', 2300, 3);
      chain(n, bq(c, 'highpass', 900, 0.5), l.fq, pan(c, 0.5), l.g); n.start(t, rnd()); l.src.push(n);
    },
    crickets: looped('crickets', 2, 0.6),
    cicada: looped('cicada', 2, 0.4)
  };
  var AMBLV = { wind: 0.76, surf: 0.47, city: 0.34, fair: 0.24, crowd: 0.165, rain: 0.19, patter: 0.2, water: 0.18, crickets: 0.06, cicada: 0.04 };
  var FROM = { crowd: 'fair', patter: 'rain' };         // these beds follow another's level
  var LEAF = { street: 0.65, park: 1, beach: 0.12 };     // how much foliage the wind finds

  function ambCreate(m) {
    var c = m.ctx, f = bq(c, 'lowpass', 1500, 0.5), a = { m: m, lay: {}, tg: NONE, at: {}, sp: [], p: -1, dv: 1, wasWet: false,
      L: pan(c, -0.6), R: pan(c, 0.6), far: gn(c, 0.5), bus: gn(c, 1) };   // bus: everything meets here, and it is the gain that ducks
    a.bus.connect(m.amb); a.L.connect(a.bus); a.R.connect(a.bus); chain(a.far, f, a.bus);
    a.send = wet(m, f, 'amb', 0.3);                     // far off: dull, and in the room
    need('amb');
    return a;
  }
  /** T: what ambTargets() returns. Each bed 0..1 (wind surf city fair rain water crickets cicada), birds / gulls / far (how busy the
   *  spots are), and the facts the events read: place, night, storm, heat, cloud, gust, p (the day so far, -1 outside one), fire.
   *  Anything left out is 0. snapTo = new beds come up at once instead of fading in (offline tests). */
  function ambSet(a, T, now, snapTo) {
    var m = a.m, k, l, v;
    a.tg = T;
    a.send.gain.value = 0.3 + 0.15 * (T.cloud || 0) + 0.2 * (T.night || 0);   // under cloud and at night far sounds carry
    for (k in LAYER) {
      v = T[FROM[k] || k] || 0; l = a.lay[k];
      if (v > 0.02 && !l) {
        l = { g: gn(m.ctx, 0), src: [], off: 0, snap: snapTo };
        if (LAYER[k](m, l, now) === false) continue;    // its loop is not baked yet: next time
        l.g.connect(a.bus); a.lay[k] = l;
      }
      if (!l) continue;
      if (v !== l.v) l.g.gain.setTargetAtTime((l.v = v) * AMBLV[k], now, l.snap ? 0.02 : 1.5);   // only when it moves: a gain left alone costs nothing
      l.snap = 0;
      if (v > 0.02) l.off = 0;
      else if (!l.off) l.off = now;
      else if (now - l.off > 8) {                       // faded out a while ago: free the nodes
        l.src.forEach(function (s) { try { s.stop(); } catch (e) { /* already stopped */ } });
        l.g.disconnect();
        delete a.lay[k];
      }
    }
  }

  /* Spots. One voice each where it can be (run() plays a whole phrase on one oscillator), three at most. */
  var SOFT = { a: 0.012 }, TG = { a: 0.003 };
  function side(a) { return rnd() < 0.5 ? a.L : a.R; }
  /** A small struck bell on two voices: n strikes gap apart, the last ringing for ring seconds. */
  function ting(m, d, t, f, g, n, gap, ring) {
    for (var i = 0, A = [], B = []; i < n; i++) { A.push([i * gap, f, i < n - 1 ? gap : ring]); B.push([i * gap, f * 2.76, Math.min(i < n - 1 ? gap : ring, 0.25), 0.35]); }
    run(m, d, 'sine', t, A, g, TG); run(m, d, 'sine', t, B, g, TG);
  }
  function phrase(n, gap, len, f, to, jit) {            // n notes for run(): gap apart, each from about f (a number, or a function that picks) toward f * to
    for (var i = 0, L = [], x; i < n; i++) { x = f.call ? f() : f * (1 + (jit || 0) * (rnd() - 0.5)); L.push([i * gap * (1 + 0.2 * rnd()), x, len, 0.6 + 0.4 * rnd(), x * to]); }
    return L;
  }
  var BIRD = [
    function (m, d, t, g) { run(m, d, 'sine', t, phrase(4 + (rnd() * 5 | 0), 0.14, 0.1, 2900, 0.8 + 0.5 * rnd(), 0.6), g, SOFT); },   // robin: a liquid phrase, every note bending
    function (m, d, t, g) { run(m, d, 'sine', t, phrase(3 + (rnd() * 5 | 0), 0.085, 0.04, 4700, 0.74, 0.1), g); },           // sparrow: chips
    function (m, d, t, g) { var n = pent(m, 105); run(m, d, 'sine', t, [[0, mtof(n), 0.3], [0.38, mtof(pent(m, n - 3)), 0.36, 0.8]], g * 0.4, { a: 0.03, hold: 0.6 }); },   // chickadee: two notes, in the band's key
    function (m, d, t, g) { run(m, d, 'sine', t, [[0, 470, 0.22, 0.6, 500], [0.3, 520, 0.42, 1, 480], [0.85, 470, 0.3, 0.7, 440]], g * 0.55, { a: 0.06, hold: 0.5, vib: [19, 9] }); }   // dove
  ];
  function gull(m, d, t, g) {                           // falling cries, or a laughing run
    var lg = rnd() < 0.3, f = 1500 + 400 * rnd();
    run(m, d, 'triangle', t, phrase(lg ? 7 : 2 + (rnd() * 3 | 0), lg ? 0.13 : 0.27, lg ? 0.1 : 0.22, f, 0.62, 0.06), g * 1.8, { a: 0.03, hold: 0.25, flt: ['bandpass', 1800, 2] });
  }
  /* What belongs to each place, now and then: (m, a, t, level, T). Quiet, to one side or far off, never on a beat. Bells are in the band's key. */
  var SPOT = {
    chime: function (m, a, t, g, T) { if (T.gust > 0.3) run(m, side(a), 'sine', t, phrase(3 + (rnd() * 3 | 0), 0.24, 0.6, function () { return pstep(m, 15 + (rnd() * 5 | 0)); }, 1), g * 0.75, TG); },   // the porch wind chime, on the band's scale
    bike: function (m, a, t, g) { ting(m, side(a), t, pn(m, 41), g * 0.75, 2, 0.16, 0.5); },
    door: function (m, a, t, g) {                       // a screen door: its spring, and the clack
      var d = side(a);
      tone(m, d, 'sawtooth', 310, t, 0.32, g * 2.4, { to: 430, a: 0.05, flt: ['bandpass', 950, 4] });
      grain(m, d, t + 0.45, 0.16, 2, g * 7, { f: [350, 800], len: 0.03, noise: 'pink' });
    },
    dog: function (m, a, t, g) { run(m, a.far, 'sawtooth', t, phrase(2 + (rnd() * 2 | 0), 0.28, 0.1, 300, 0.63, 0.05), g * 2.5, { a: 0.01, flt: ['bandpass', 520, 1.6] }); },
    sprinkler: function (m, a, t, g, T) { if (T.heat > 0.4) grain(m, side(a), t, 1.8, 16, g * 1.1, { f: [2800, 4600], len: 0.02 }); },
    pecker: function (m, a, t, g) { run(m, side(a), 'triangle', t, phrase(6 + (rnd() * 4 | 0), 0.062, 0.03, 980, 0.7, 0), g * 0.9, TG); },
    cuckoo: function (m, a, t, g) { run(m, a.far, 'triangle', t, [[0, kn(m, 19), 0.22], [0.3, kn(m, 16), 0.36]], g * 1.1, { a: 0.03, hold: 0.5 }); },
    duck: function (m, a, t, g) { run(m, side(a), 'sawtooth', t, phrase(2 + (rnd() * 3 | 0), 0.19, 0.13, 420, 0.78, 0.05), g * 1.6, { a: 0.012, hold: 0.4, flt: ['bandpass', 1400, 2.5] }); },
    wheel: function (m, a, t, g) { grain(m, side(a), t, 1.4, 30, g, { f: [2600, 3400], len: 0.008 }); },   // a bicycle coasting by
    ball: function (m, a, t, g) { run(m, side(a), 'triangle', t, [0, 0.42, 0.76, 1.02, 1.21, 1.34].map(function (x, i) { return [x, 330, 0.07, 1 - i * 0.14, 170]; }), g * 1.2, TG); },
    bees: function (m, a, t, g, T) { if (T.heat > 0.4) tone(m, side(a), 'sawtooth', 205, t, 1.9, g * 0.35, { to: 190, a: 0.6, hold: 0.8, flt: ['lowpass', 900, 0.7], vib: [6, 14] }); },
    buoy: function (m, a, t, g) { ting(m, a.far, t, kn(m, 19), g * 1.4, 1 + (rnd() * 2 | 0), 0.9, 0.9); },   // on the key's fifth
    mast: function (m, a, t, g, T) { if (T.gust > 0.25) run(m, side(a), 'sine', t, phrase(3 + (rnd() * 4 | 0), 0.23, 0.07, 3100, 1, 0.02), g * 0.6, TG); },
    flag: function (m, a, t, g, T) { if (T.gust > 0.25) grain(m, side(a), t, 0.7, 5, g * 3.8, { f: [250, 800], len: 0.05, noise: 'pink' }); },
    ferry: function (m, a, t, g) {
      if (rnd() < 0.5) return;
      tone(m, a.far, 'triangle', kn(m, 0), t, 1.7, g * 0.7, { a: 0.15, hold: 1.1 }); tone(m, a.far, 'triangle', kn(m, 7), t, 1.7, g * 0.5, { a: 0.15, hold: 1.1 });
    },
    car: function (m, a, t, g, T) {                     // a car passing; on a wet road its tyres hiss
      var d = side(a);
      hiss(m, d, 'bandpass', 240 + 200 * rnd(), t, 3.2, g * 3.6, { to: 560, q: 0.8, a: 1.3, noise: 'pink' });
      if (T.rain > 0.3) hiss(m, d, 'bandpass', 2600, t + 0.3, 2.6, g * 0.9, { q: 0.7, a: 1, noise: 'pink' });
    },
    tram: function (m, a, t, g) { ting(m, a.far, t, kn(m, 31), g, 2, 0.22, 0.7); },
    walk: function (m, a, t, g) { run(m, side(a), 'sine', t, phrase(8, 0.25, 0.07, 2500, 0.72, 0), g * 0.5, TG); },   // the crossing's chirps
    heels: function (m, a, t, g) { grain(m, side(a), t, 1.7, 8, g * 1.6, { f: [1500, 2600], len: 0.012 }); },
    pigeon: function (m, a, t, g) {
      var d = side(a);
      run(m, d, 'sine', t, [[0, 380, 0.2, 0.7, 410], [0.26, 420, 0.4, 1, 370]], g * 0.55, { a: 0.05, hold: 0.5, vib: [22, 9] });
      if (rnd() < 0.5) grain(m, d, t + 0.9, 0.5, 9, g * 2, { f: [500, 1400], len: 0.03, noise: 'pink' });   // and off it flies
    },
    cups: function (m, a, t, g) { run(m, side(a), 'sine', t, [[0, 2300 + 400 * rnd(), 0.05], [0.11 + 0.1 * rnd(), 2900, 0.09, 0.7]], g * 0.63, TG); },
    horn: function (m, a, t, g) {
      tone(m, a.far, 'sawtooth', kn(m, 16), t, 0.5, g * 0.7, { a: 0.03, hold: 0.3, flt: ['lowpass', 800, 0.8] }); tone(m, a.far, 'sawtooth', kn(m, 19), t, 0.5, g * 0.53, { a: 0.03, hold: 0.3, flt: ['lowpass', 800, 0.8] });
    },
    clock: function (m, a, t, g) {                      // the tower strikes three as the afternoon begins
      ting(m, a.far, t, kn(m, 12), g * 1.6, 3, 1.5, 3); run(m, a.far, 'sine', t, [[0, kn(m, 0), 1.5], [1.5, kn(m, 0), 1.5], [3, kn(m, 0), 3]], g * 0.8, { a: 0.01 });
      return 6.5;
    },
    prize: function (m, a, t, g) { ting(m, side(a), t, kn(m, 43), g * 0.6, 1, 0, 0.8); },
    slide: function (m, a, t, g) { var up = rnd() < 0.7; tone(m, side(a), 'sine', up ? 600 : 1500, t, 0.7, g * 0.5, { to: up ? 1500 : 600, glide: 0.5, a: 0.05, hold: 0.2, vib: [7, 12] }); },
    popcorn: function (m, a, t, g) { grain(m, side(a), t, 1.8, 14, g * 1.6, { f: [900, 2200], len: 0.018, bias: 0.8 }); },
    strong: function (m, a, t, g) {                     // the strongman's hammer: up the pole, and the bell
      var d = side(a);
      tone(m, d, 'sine', 280, t, 0.4, g * 0.4, { to: kn(m, 36), a: 0.02, hold: 0.3 }); ting(m, d, t + 0.42, kn(m, 36), g * 0.7, 1, 0, 0.9);
    },
    whee: function (m, a, t, g) { for (var i = 0, f; i < 3; i++) { f = 700 + 260 * rnd(); tone(m, a.far, 'sine', f, t + 0.12 * i, 0.9, g * 0.3, { to: f * 1.5, glide: 0.35, a: 0.08, hold: 0.3 }); } },   // somebody on the big ride
    toss: function (m, a, t, g) { var d = side(a); grain(m, d, t, 0.35, 5, g * 1.2, { f: [1800, 3600], len: 0.02 }); tone(m, d, 'triangle', 240, t + 0.05, 0.06, g * 0.8, { to: 180 }); },
    thunder: function (m, a, t, g) {                    // a long way off: the roll a small speaker can still play
      hiss(m, a.far, 'bandpass', 520, t, 2.4, 1.1 * g, { to: 280, q: 0.7, a: 0.12, noise: 'pink' }); hiss(m, a.far, 'bandpass', 300, t + 0.3 + 0.5 * rnd(), 2.6, 1.2 * g, { to: 190, q: 1, a: 0.3, noise: 'brown' });
      return 3.4;
    },
    firework: function (m, a, t, g) {                   // over a good day at the fair
      hiss(m, a.far, 'bandpass', 230, t, 0.9, 0.9 * g, { to: 140, q: 1, a: 0.01, noise: 'brown' }); grain(m, a.far, t + 0.2, 1.1, 18, 0.25 * g, { f: [2500, 6000], len: 0.012, bias: 1.6 });
    },
    pop: function (m, a, t, g) {                        // a balloon, rarely
      if (rnd() < 0.6) return;
      var d = side(a);
      hiss(m, d, 'bandpass', 1500, t, 0.09, g * 1.5, { q: 0.5, a: 0.001 }); tone(m, d, 'triangle', 260, t, 0.08, g, { to: 130 });
    }
  };
  var PLACE = { street: 'chime bike door dog sprinkler chime dog', park: 'pecker cuckoo duck wheel ball bees duck pecker', beach: 'buoy mast flag ferry buoy mast',
    downtown: 'car car car tram walk heels pigeon cups horn', carnival: 'prize slide popcorn strong whee toss pop popcorn' };
  /** Play a spot unless four spot voices are already alive (each is at most three: never more than six). f(t) returns how long it lasts if over 3 s. */
  function spot(a, t, f) {
    for (var m = a.m, n0 = m.live, n = 0, i = a.sp.length; i--;) { if (a.sp[i][0] < t) a.sp.splice(i, 1); else n += a.sp[i][1]; }
    if (n < 4) a.sp.push([t + (f(t) || 3), m.live - n0]);
  }
  /** True when clock k falls inside this slice. A clock left behind (a new one, or after the tab slept) starts over, about first seconds ahead. */
  function due(a, k, now, until, first) {
    if (!(a.at[k] >= now)) a.at[k] = now + first * (0.3 + rnd());
    return a.at[k] < until;
  }
  function ambRun(a, now, until) {
    var m = a.m, T = a.tg, lay = a.lay, at = a.at, w = lay.wind, W = T.gust || 0, t, s, l, k, v, lf;
    // under the effects and the band: down fast, back slowly, so it never pumps
    v = Math.round(20 * m.duck.gain.value * (now < m.keyEnd ? 0.8 : 1) / (1 + 0.12 * Math.min(m.fx, 8))) / 20;
    if (v !== a.dv) { a.bus.gain.setTargetAtTime(v, now, v < a.dv ? 0.08 : 0.6); a.dv = v; }
    if (due(a, 'bird', now, until, 1)) {
      t = at.bird; v = T.birds || 0;
      if (T.gulls > 0.05 && rnd() < 0.3) spot(a, t, function () { gull(m, side(a), t, 0.06 * T.gulls); });
      else if (v > 0.05) spot(a, t, function () { BIRD[rnd() * (T.place === 'park' ? 4 : 3.4) | 0](m, side(a), t, (0.05 + 0.055 * rnd()) * Math.min(1, v + 0.4)); });
      at.bird += 0.35 + rnd() * 2.6 / (0.3 + v);
    }
    if (T.rain > 0.5) a.wasWet = true;
    else if (a.wasWet && !(T.rain > 0.2)) { a.wasWet = false; if (T.birds > 0.05) spot(a, now + 1.5, function (t) { BIRD[0](m, side(a), t, 0.07); }); }   // the rain stops: one brave bird
    if (due(a, 'far', now, until, 4)) {
      t = at.far; k = (PLACE[T.place] || '').split(' ');
      if (T.far > 0.05 && k[0]) spot(a, t, function () { return SPOT[k[rnd() * k.length | 0]](m, a, t, 0.1 * T.far, T); });
      at.far += (T.place === 'downtown' ? 3 : 6) * (0.6 + rnd());
    }
    if (T.place === 'downtown' && a.p > 0.3 && a.p < 0.5 && T.p >= 0.5) spot(a, now + 0.3, function (t) { return SPOT.clock(m, a, t, 0.1, T); });
    a.p = T.p == null ? -1 : T.p;
    if (w && due(a, 'gust', now, until, 2)) {           // a gust: the air swells, the leaves answer
      t = at.gust; s = 0.3 + 0.7 * rnd(); lf = (LEAF[T.place] || 0.07) * (1 - 0.5 * (T.rain || 0));
      w.sw.gain.setTargetAtTime(0.4 + s * (0.25 + 0.5 * W), t, 0.7); w.sw.gain.setTargetAtTime(0.4, t + 1.2 + s, 1.1);
      w.hi.gain.setTargetAtTime(lf * (0.25 + s * (0.5 + W)), t + 0.2, 0.5); w.hi.gain.setTargetAtTime(lf * 0.25, t + 1.2 + s, 0.9);
      if (lay.city) lay.city.sw.gain.setTargetAtTime(0.45 + 0.55 * rnd(), t, 2);   // and the traffic comes and goes
      if (T.storm > 0.5 && s * W > 0.45) spot(a, t + 0.8, function (t) {         // a storm gust: the awning flaps, the stand's own bell tings
        grain(m, a.bus, t, 0.6, 4, 0.12, { f: [200, 700], len: 0.06, noise: 'pink' });
        if (rnd() < 0.4) ting(m, a.bus, t + 0.3, kn(m, 36), 0.02, 1, 0, 0.8);
      });
      at.gust += 2.5 + 4.5 * rnd();
    }
    if ((l = lay.surf) && due(a, 'wave', now, until, 1.5)) {   // a wave: the swell, the crash, the fizz running back over the pebbles
      t = at.wave; s = (0.5 + 0.5 * rnd()) * (T.p > 0.78 ? 0.7 : 1) * (1 + 0.2 * (T.storm || 0));
      l.sw.gain.setTargetAtTime(0.25 + 0.45 * s, t, 0.9); l.sw.gain.setTargetAtTime(0.25, t + 2.9, 1.6);
      l.hi.gain.setTargetAtTime(0.5 * s, t + 2.3, 0.1); l.hi.gain.setTargetAtTime(0, t + 2.7, 0.9);
      spot(a, t + 2.8, function (t) {
        var d = side(a);
        hiss(m, d, 'highpass', 4200, t, 2.6, 0.05 * s, { a: 0.5, noise: 'pink' }); grain(m, d, t + 0.5, 1.8, 10, 0.05 * s, { f: [3000, 7000], len: 0.01, bias: 0.7 });
      });
      at.wave += 7 + 4 * rnd();
    }
    if (lay.water) lay.water.fq.frequency.value = 2300 * (0.75 + 0.6 * rnd());   // running water never holds one note
    if (lay.rain) lay.rain.fq.frequency.value = 1900 * (0.75 + 0.6 * rnd());
    if (T.rain > 0.1 && due(a, 'drip', now, until, 1)) {  // drips off the awning's edge, on the band's scale
      spot(a, at.drip, function (t) { run(m, side(a), 'sine', t, phrase(1, 0, 0.06, function () { return pstep(m, 15 + (rnd() * 5 | 0)); }, 0.6), 0.03 + 0.03 * rnd(), TG); });
      at.drip += (1 + 2.3 * rnd()) / (0.5 + T.rain);
    }
    if (T.storm > 0.5 && due(a, 'boom', now, until, 6)) {
      spot(a, at.boom, function (t) { return SPOT.thunder(m, a, t, 0.35 + 0.35 * rnd()); });
      at.boom += 10 + 16 * rnd();
    }
    if (T.fire && due(a, 'fw', now, until, 2)) {
      spot(a, at.fw, function (t) { SPOT.firework(m, a, t, 1.4); });
      at.fw += 1.8 + 2.7 * rnd();
    }
  }
  /** What the place, the weather and the hour ask for (see ambSet). Live it reads SS.env and the state; a test may name the place,
   *  the weather { wet, storm, heat, cloud } and o: { wind, night, p (the day so far, 0..1), fire }. */
  function ambTargets(loc, wx, o) {
    var e = SS.env || NONE, st = SS.state || NONE, day = st.phase === 'day' && st.today, wet, heat, cloud, night, p, wind, dusk;
    o = o || NONE; loc = loc || e.loc || st.location || 'street'; wx = wx || e.weather || NONE;
    wet = clamp(wx.wet || 0, 0, 1); heat = wx.heat || 0; cloud = wx.cloud || 0;
    night = o.night != null ? o.night : SS.light && typeof e.dayT === 'number' ? SS.light(e.dayT).night : 0;
    p = o.p != null ? o.p : day ? clamp(day.t || 0, 0, 1) : -1;
    wind = Math.abs(o.wind != null ? o.wind : e.wind || 0);
    dusk = Math.max(night, p > 0.9 ? 0.3 : 0);          // the first cricket before the day is out
    return {
      place: loc, night: night, p: p, storm: wx.storm || 0, heat: heat, cloud: cloud, gust: clamp(wind * (heat > 0.8 ? 0.4 : 1), 0, 1),
      birds: clamp(({ street: 0.8, park: 1, beach: 0.25 }[loc] || 0) * (1 - wet) * (1 - night) * (1 - 0.6 * heat) * (1 - 0.9 * Math.max(0, cloud - 0.3)) * (p >= 0 && p < 0.1 ? 1.6 : p > 0.78 ? 0.6 : 1), 0, 1),   // a dawn chorus; fewer toward evening
      gulls: loc === 'beach' ? (1 - wet) * (1 - night) : 0,
      far: (1 - 0.8 * wet) * (1 - 0.5 * night),
      wind: clamp((({ park: 0.4, beach: 0.4, downtown: 0.3, carnival: 0.2 }[loc] || 0.36) + Math.max(0, wind - 0.25) * 1.2 + 0.2 * Math.max(0, cloud - 0.4)) * (heat > 0.8 ? 0.75 : 1) * (1 - 0.5 * wet), 0, 1),   // still air in a heat wave; under rain the wind is half heard
      surf: loc === 'beach' ? 1 : 0, city: loc === 'downtown' ? 1 : 0, fair: loc === 'carnival' ? 1 : 0, water: loc === 'park' ? 1 : 0,
      rain: wet,                                        // a storm's is already 1.4 times a rainy day's
      crickets: wet > 0.5 ? 0 : dusk * (1 - 0.6 * wet) * ({ downtown: 0.3, carnival: 0.25, beach: 0.6 }[loc] || 1),
      cicada: { street: 1, park: 1, beach: 1 }[loc] ? clamp((heat - 0.5) * 2, 0, 1) * (1 - night) * (1 - wet) : 0,
      fire: o.fire != null ? o.fire : loc === 'carnival' && st.phase === 'results' && !!st.lastResult && st.lastResult.profit > 0
    };
  }

  /* ------------------------------------------------------------------ *
   * Live engine
   * ------------------------------------------------------------------ */
  var ctx = null, mix = null, mus = null, amb = null;
  var paradeOn = false, rings = {};
  var MARCH = [1, 0, 0, 1, 2, 0, 3, 0, 0, 0, 0, 0, 4, 0, 0, 0];      // the band's call each bar: chord notes (1 = lowest), dotted like a march
  var mood = 'title', tabAt = 0, combo = 0, lastSale = -9, lastDeal = -9, ticks = 0, warned = false;

  function levels() {
    if (!mix) return;
    var t = ctx.currentTime, p = !!SS.paused, fx = setting('sfx');
    mix.music.gain.setTargetAtTime(setting('music') ? LV.music * (p ? 0.3 : 1) : 0, t, 0.15);   // paused: dim, do not cut
    mix.sfx.gain.setTargetAtTime(fx ? 1 : 0, t, 0.03);
    mix.amb.gain.setTargetAtTime(fx ? LV.amb * (p ? 0.4 : 1) : 0, t, 0.2);
  }
  function tick() {                                     // lookahead scheduler: the timer only wakes us, the audio clock places every note
    if (!mix || ctx.state !== 'running') return;
    try {
      var now = ctx.currentTime, on = setting('sfx');
      if (setting('music')) {
        if (mus.next < now) mus.next = now + 0.05;
        musicRun(mus, now + 0.25);
      }
      if (ticks++ % 6 === 0) {
        var T = ambTargets();
        ambSet(amb, on ? T : NONE, now);
        musicTint(mus, T.night, T.place === 'carnival', now);
      }
      if (on) ambRun(amb, now, now + 0.25);
    } catch (e) {
      if (!warned) { warned = true; if (root.console) console.error('[SS.Audio] scheduler', e); }
    }
  }
  function wake() { var p = ctx.resume && ctx.resume(); if (p && p.catch) p.catch(function () { /* needs a gesture; the next one retries */ }); }
  function unlock() {
    if (!AC) return;
    if (!ctx) {
      try {
        ctx = new AC(); mix = makeMix(ctx);
        if (SS.state && MOODS[SS.state.phase]) mood = SS.state.phase;
        mus = musicCreate(mix, mood, Date.now() & 0xffffff);
        amb = ambCreate(mix);
        mix.music.gain.value = setting('music') ? LV.music : 0;
        mix.sfx.gain.value = setting('sfx') ? 1 : 0;
        mix.amb.gain.value = setting('sfx') ? LV.amb : 0;
      } catch (e) {                                     // a broken Web Audio build: stay silent for good
        try { ctx.close(); } catch (e2) { /* never opened */ }
        ctx = mix = mus = amb = null; AC = null; return;
      }
      setInterval(tick, 80);
    }
    if (ctx.state !== 'running' && !(doc && doc.hidden)) wake();
  }
  function play(name, o) {
    if (!mix || ctx.state !== 'running' || !setting('sfx')) return;
    if (name === 'click' && Date.now() - tabAt < 90) name = 'tab';   // the interface clicks every button alike: tabs and chips get their own softer tock
    cue(mix, name, ctx.currentTime, o);
  }

  if (doc && doc.addEventListener) {
    // main.js unlocks on pointerdown, which touch browsers do not count as a gesture: pointerup, touchend and click do.
    // Kept for good, because a phone call or the lock screen can interrupt the context later.
    ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (e) { doc.addEventListener(e, unlock, { capture: true, passive: true }); });
    doc.addEventListener('click', function (e) {        // runs before the control's own handler plays its 'click'
      if (e.target && e.target.closest && e.target.closest('[role="tab"], .chip')) tabAt = Date.now();
    }, { capture: true, passive: true });
    doc.addEventListener('visibilitychange', function () {
      if (!ctx) return;
      if (doc.hidden) {                                 // fade, then stop the clock so nothing plays to an empty room
        mix.master.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
        setTimeout(function () { if (doc.hidden && ctx.state === 'running') ctx.suspend(); }, 120);
      } else {
        wake();
        mix.master.gain.setTargetAtTime(LV.master, ctx.currentTime, 0.1);
      }
    });
  }

  /* Bus -> sounds. Payloads can be empty (debug emits {}), so everything is read defensively. */
  function on(evt, fn) { if (SS.on) SS.on(evt, function (p) { fn(p || NONE); }); }
  function say(evt, name, o) { on(evt, function () { play(name, o); }); }
  /** Options for a sound a customer makes: where they stand (the pan) and how high their voice sits (a child's, a teenager's, a grown-up's; the same person every time). */
  function who(p, o) {
    var c = p && p.c, k;
    o = o || {};
    if (c) { o.x = c.x; k = (c.seed % 97) / 97; o.vf = c.kind === 'kid' ? 330 + 110 * k : c.kind === 'teen' || c.kind === 'skater' ? 230 + 70 * k : 150 + 110 * k; }
    return o;
  }
  on('sale', function (p) {
    if (!mix) return;
    var now = ctx.currentTime;
    combo = now - lastSale < 1.4 ? Math.min(combo + 1, 7) : 0;
    lastSale = now;
    play('serve', { x: p.x });
    play('coin', { pitch: Math.pow(2, CLIMB[combo] / 12), qty: p.qty, delay: 0.04, x: p.x });   // the cup lands, then the coins
    if (rings.chime || rings.golden) play('ting', { pitch: rings.golden ? 1.25 : 1, delay: 0.08, x: p.x });   // a sweet or golden sale sparkles
  });
  on('tip:collect', function (p) { var a = p.tip ? p.tip.amount : 0; play('tip', { gain: p.auto ? 0.6 : 1, n: a < 0.1 ? 1 : a < 0.25 ? 2 : a < 0.6 ? 3 : 4, x: p.tip && p.tip.x }); });   // a bigger tip, more notes
  on('tip:drop', function (p) { play('ting', { x: p && p.tip && p.tip.x }); });
  on('pour', function (p) {
    var ice = SS.state && SS.state.recipe ? SS.state.recipe.ice | 0 : 0;
    if (ice > 0) play('ice', { n: ice, x: p.c && p.c.x });
    play('pour', { duration: (p.duration > 0 ? p.duration : 0.8) / speed(), delay: ice > 0 ? 0.1 : 0, x: p.c && p.c.x });
  });
  say('brew:start', 'squeeze');
  say('brew:tap', 'squish');
  say('brew:done', 'ding');
  say('bell', 'bell');
  on('customer:join', function (p) { play('pop', who(p)); });
  var BALK = { pricey: 'pricey', wait: 'sigh', soldout: 'aww' };
  on('customer:balk', function (p) { play(BALK[p.reason] || 'hm', who(p)); });
  on('customer:quit', function (p) { play('grumble', who(p)); });
  on('review', function (p) {                           // delighted, happy, too sour, let down (lower the worse it was); a shrug is silent
    if (p.mood > 0.7) play('yum', who(p));
    else if (p.mood > 0.3) play('chirp', who(p, { gain: 0.6 + 0.4 * Math.min(1, p.mood) }));
    else if (p.mood < -0.2) play(p.kind === 'sour' ? 'sour' : 'low', who(p, { pitch: p.kind === 'sour' ? 1 : 1 + 0.25 * clamp(p.mood + 0.6, -0.4, 0.4) }));
  });
  on('regular:visit', function (p) { play('hi', who(p)); });
  say('squeeze:start', 'meter');
  say('event:trigger', 'news', { delay: 0.15 });
  say('franchise:ready', 'ready');
  say('rescue', 'welcome', { delay: 0.2 });
  say('soldout', 'trombone');
  on('milestone', function (p) {                        // the last milestone gets the big 'win' fanfare instead, the legend its own
    var d = SS.DATA && SS.DATA.byId && SS.DATA.byId(SS.DATA.milestones, p.id);
    if (!(d && (d.final || d.legend))) play('fanfare');
  });
  var lastWin = -9;
  on('win', function () { lastWin = ctx ? ctx.currentTime : 0; play('win'); });
  // the perfect squeeze, franchising, Golden Zest perks, Chapter 2
  on('squeeze', function (p) {
    if (p.grade === 'perfect') play('perfect', { combo: p.combo });
    else if (p.grade === 'good') play('nice');
    else if (p.grade === 'miss') play('nope');
  });
  say('franchise', 'franchise');
  on('perk:buy', function (p) { play('perk', { pitch: 1 + Math.min(5, p.level | 0) * 0.025 }); });
  say('legend', 'legend', { delay: 0.15 });
  on('chapter', function () { play('chapter', { delay: ctx && ctx.currentTime - lastWin < 1 ? 2.6 : 0.1 }); });   // after the win fanfare when they land together
  say('upgrade:buy', 'chaching');
  say('flavor:buy', 'chaching');
  say('location:unlock', 'chaching');
  say('day:start', 'jingle', { delay: 0.25 });          // lets the phase whoosh go first
  say('day:end', 'chime', { delay: 0.1 });
  on('weather:change', function (p) { play(p.type === 'storm' ? 'thunder' : 'gust', { gain: p.type === 'rainy' || p.type === 'cloudy' ? 1 : 0.5 }); });
  on('cash', function (p) {
    if (!(p.delta < 0)) return;
    if (p.reason === 'rent' || p.reason === 'fuel') play('rent');
    else if (!/^(upgrade|location|flavor|dealer|deal|boost|limited|truck|fuel|custom)$/.test(p.reason)) play('spend');   // those already have their own cue
  });
  // regulars and Dex the Dealer
  say('regular:new', 'welcome');
  on('regular:streak', function (p) { play('streak', { streak: p.streak }); });
  on('regular:broken', function (p) { play(p.shielded ? 'shield' : 'crack'); });
  say('regular:lost', 'farewell', { delay: 0.3 });     // usually lands right after the streak broke
  say('loyalty', 'loyal', { delay: 0.1 });             // just after the sale's coin
  on('dealer:buy', function () { lastDeal = ctx ? ctx.currentTime : 0; play('chaching'); });
  on('boost:on', function () { play('powerup', { delay: ctx && ctx.currentTime - lastDeal < 0.2 ? 0.3 : 0 }); });   // after the ka-ching
  on('dealer:setup', function (p) {                     // Dex's show; snapped into place (quiet) has no sound
    if (p.quiet) return;
    var red = SS.reduced && SS.reduced();
    if (p.step === 'arrive') { if (!red) play('dexroll'); }
    else if (p.step === 'park') play('brake');
    else if (p.step === 'open') play('latch');
    else if (p.step === 'bottle') play('plink', { i: p.i });
    else if (p.step === 'sign') play('neon');
    else if (p.step === 'ready') play('tada');
    else if (p.step === 'leave' && !red) play('rolloff');
  });
  // food truck, customising, Mom's groceries
  var lastPaint = -9;
  on('truck:buy', function () { play('truckbuy'); });
  on('truck:depart', function () { play('travel'); });
  on('truck:arrive', function () { play('horn'); });
  on('custom:buy', function () { lastPaint = ctx ? ctx.currentTime : 0; play('paint'); });
  on('custom:set', function () { play('equip', { delay: ctx && ctx.currentTime - lastPaint < 0.2 ? 0.3 : 0 }); });   // after the spray when bought and put on at once
  // the Golden Bell Parade, the special rings and the limited items
  say('parade:ready', 'goldbell');
  on('parade:missed', function () { play('low'); });
  on('parade:start', function () { paradeOn = true; play('parade'); });
  on('parade:group', function (p) { play('chirp', who(p)); });
  on('parade:serve', function (p) { play('cheer', { x: p && p.c && p.c.x }); });
  on('parade:end', function () { paradeOn = false; play('fanfare'); });
  var RING_SFX = { megaphone: 'megaphone', chime: 'windchime', rainbow: 'rainbow', friend: 'friendly', golden: 'golden' };
  on('ring:special', function (p) { rings[p.id] = true; if (RING_SFX[p.id]) play(RING_SFX[p.id], { delay: 0.35 }); });   // after the bell itself
  on('ring:end', function (p) { rings[p.id] = false; play('ringend'); });
  on('item:get', function (p) {
    var it = SS.DATA && SS.DATA.items5 && SS.DATA.items5[p.id];
    play('itemget', { tier: it ? ['common', 'rare', 'epic', 'legendary'].indexOf(it.rarity) : 0 });
  });
  say('item:swap', 'swap');
  say('item:exchange', 'exchange');
  // Squeezy's gift, the Welcome back card
  say('gift', 'loyal');
  say('greet', 'welcome', { delay: 0.2 });
  say('daily:claim', 'chaching');
  say('groceries:incoming', 'mom');
  say('groceries', 'groceries');
  on('toast', function (p) { play('blip', { kind: p.kind }); });
  on('phase', function (p) {
    if (p.to !== 'day') { paradeOn = false; rings = {}; }
    if (!MOODS[p.to] || p.to === mood) return;
    mood = p.to;
    play('whoosh');
    if (mus) musicMood(mus, mood, ctx.currentTime);
  });
  on('settings', levels);
  on('pause', levels);

  /* ------------------------------------------------------------------ *
   * The new cast: the tip pot, the three Snatchers, the dog and its lessons, Sour Sam and the Street Showdown, the phone, the
   * Squeezer's whistle. Same rules as the effects above: fn(mix, dest, time, pitch, opts), notes from the band's key, a little
   * different every time, little room. Each animal has one voice nobody else has, so it is known without looking: the raccoon
   * chitters (dry chirps, 25 a second) and scuffs its cardboard box; the gull cries, long and falling, and beats its wings; the fox
   * yips, three high and sharp, hums "mm-hm" and tiptoes; the dog barks low and never changes key. Sam is a kazoo.
   * ------------------------------------------------------------------ */
  /** Noise struck at set times on one voice: steps, flaps, knocks, puffs, a drum roll.
   *  hits: [[seconds after t, level, hz, length, hz it sweeps to]...] in time order.   o: { f, len, q, type, noise, a } for what a hit leaves out */
  function pats(m, d, t, hits, g, o) {
    if (m.live > m.hard || !(g > 0) || !hits.length) return;
    o = o || NONE;
    var src = nz(m, o.noise), flt = bq(m.ctx, o.type || 'bandpass', o.f || 900, o.q || 1.2), amp = gn(m.ctx, 0), p = amp.gain, e = t, i, h, s, len, lv;
    for (i = 0; i < hits.length; i++) {
      h = hits[i]; s = Math.max(t + h[0], e); len = h[3] || o.len || 0.05; e = s + len; lv = g * (h[1] == null ? 1 : h[1]);
      flt.frequency.setValueAtTime(h[2] || o.f || 900, s);   // steps while the gain is shut
      if (h[4]) flt.frequency.exponentialRampToValueAtTime(h[4], e);
      p.setValueAtTime(0, s);
      p.linearRampToValueAtTime(lv, s + Math.min(o.a || 0.004, len * 0.3));
      p.exponentialRampToValueAtTime(lv * 0.003 + 1e-6, e - len * 0.1);
      p.linearRampToValueAtTime(0, e);
    }
    chain(src, flt, amp, d);
    src.start(t, rnd() * 1.9); src.stop(e + 0.01);
    track(m, src, amp);
  }
  /** A voice with a buzz in it (a bark, a yip, a gull's cry, Sam's kazoo): one oscillator through two resonances, every note bending.
   *  notes: [[seconds after t, hz, length, level, hz it reaches a quarter of the way in, hz it ends on]...] in time order.
   *  F: [hz, q, hz, q]   o: { w: 'kz' (a kazoo's quarter pulse; a soft buzz if left out), a, hold, vib: [hz, depth in hz] } */
  function buzz(m, d, t, notes, g, F, o) {
    if (m.live > m.hard || !(g > 0) || !notes.length) return;
    o = o || NONE;
    var c = m.ctx, osc = c.createOscillator(), amp = gn(c, 0), p = amp.gain, fr = osc.frequency, k = o.w || 'glot', e = t, i, n, s, a, lv, w;
    if (!m[k]) { w = new Float32Array(25); for (i = 1; i < 25; i++) w[i] = k === 'kz' ? Math.sin(Math.PI * i / 4) / i : Math.pow(i, -1.6); m[k] = c.createPeriodicWave(new Float32Array(25), w); }
    osc.setPeriodicWave(m[k]);
    for (i = 0; i < notes.length; i++) {
      n = notes[i]; s = Math.max(t + n[0], e); e = s + n[2]; a = Math.min(o.a || 0.008, n[2] * 0.3); lv = g * (n[3] == null ? 1 : n[3]);
      fr.setValueAtTime(n[1], s);
      if (n[4]) { fr.exponentialRampToValueAtTime(n[4], s + n[2] * 0.25); fr.exponentialRampToValueAtTime(n[5] || n[4], e); }
      p.setValueAtTime(0, s);
      p.linearRampToValueAtTime(lv, s + a);
      p.setValueAtTime(lv, s + a + (n[2] - a) * (o.hold || 0.4));
      p.linearRampToValueAtTime(0, e);
    }
    if (o.vib) { w = os(c, 'sine', o.vib[0]); chain(w, gn(c, o.vib[1]), fr); w.start(t); w.stop(e + 0.02); }
    chain(osc, bq(c, 'bandpass', F[0], F[1]), amp, d); chain(osc, bq(c, 'bandpass', F[2], F[3]), gn(c, 0.6), amp);
    osc.start(t); osc.stop(e + 0.02);
    track(m, osc, amp);
  }
  /** Somebody whistling, not a machine: each note is scooped up into, the pitch wavers unevenly once the note is held (no two
   *  wavers alike), and the breath is heard in it.   notes: [[seconds after t, hz, length, level]...]   air: how breathy, 0..1 */
  function whis(m, d, t, notes, g, air) {
    if (m.live > m.hard || !(g > 0) || !notes.length) return;
    var c = m.ctx, osc = os(c, 'sine', 880), src = nz(m), bp = bq(c, 'bandpass', 880, 6), amp = gn(c, 0), p = amp.gain, fr = osc.frequency, e = t, up = 1, i, n, s, f, x, lv;
    for (i = 0; i < notes.length; i++) {
      n = notes[i]; s = Math.max(t + n[0], e); e = s + n[2]; f = n[1]; lv = g * (n[3] == null ? 1 : n[3]) * (0.85 + 0.15 * rnd());
      fr.setValueAtTime(f * (0.965 + 0.015 * rnd()), s); fr.exponentialRampToValueAtTime(f, s + 0.05);
      for (x = s + 0.15; x < e - 0.04; x += 0.075 + 0.04 * rnd()) fr.linearRampToValueAtTime(f * (1 + (up = -up) * (0.002 + 0.007 * rnd())), x);
      bp.frequency.setValueAtTime(f, s);
      p.setValueAtTime(0, s);
      p.linearRampToValueAtTime(lv, s + Math.min(0.04, n[2] * 0.3));
      p.linearRampToValueAtTime(lv * 0.9, s + n[2] * 0.6);
      p.linearRampToValueAtTime(0, e);
    }
    chain(osc, amp, d); chain(src, bp, gn(c, 6 * air), amp);
    osc.start(t); osc.stop(e + 0.02); src.start(t, rnd() * 1.9); src.stop(e + 0.02);
    track(m, osc, amp);
  }
  function coins(m, d, t, n, span, g, fall) {   // loose coins on one voice: n small rings over span seconds, thinning (fall under 1: each lower than the last)
    for (var i = 0, L = [], f = 3200 + 900 * rnd(); i < n; i++) L.push([span * i / n + 0.012 * rnd(), f * (1 + 0.3 * rnd()) * Math.pow(fall || 1, i), Math.min(0.06, span / n), 1 - 0.6 * i / n]);
    run(m, d, 'sine', t, L, g, TG);
  }

  /* The tip pot */
  SFX.toss = function (m, d, t, v) {   // a coin flicked off a thumb, ringing as it turns over in the air
    hiss(m, d, 'bandpass', 2400, t, 0.07, 0.3, { to: 5000, q: 1.5, a: 0.015 });
    run(m, d, 'sine', t + 0.03, [[0, 3100 * v, 0.3, 1, 4400 * v]], 0.1, { a: 0.02, vib: [34, 240] });
  };
  SFX.potcoin = function (m, d, t, v, o) {   // it lands in the pot: the pot's own ring, lower and duller the fuller it is (o.fill 0..1), and the coins in it shift
    var k = clamp(o.fill || 0, 0, 1), f = 1900 * (1 - 0.2 * k) * v;
    bell(m, d, t, f, 0.24 - 0.1 * k, 0.2, [[1, 1, 1], [1.74, 0.6 - 0.45 * k, 0.6]]);
    tone(m, d, 'triangle', f * 0.25, t, 0.05, 0.1 + 0.1 * k, { a: 0.002 });
    grain(m, d, t + 0.025, 0.1, 1 + Math.round(3 * k), 0.07, { f: [2400 - 600 * k, 5600 - 2400 * k], len: 0.014, bias: 1.4 });
  };
  SFX.potpour = function (m, d, t, v, o) {   // closing time: the pot knocks on the till and o.n coins (12 to 24) pour out, thinning, to the till's bell. n 0: it is empty, only the knock
    var n = clamp(o.n | 0, 0, 24), L = [], i;
    tone(m, d, 'triangle', 330, t, 0.06, 0.25, { to: 210, a: 0.003 });
    hiss(m, d, 'bandpass', 900, t, 0.03, 0.12, { q: 2, a: 0.002 });
    if (!n) return;
    for (i = 0; i < n; i++) L.push([0.1 + 0.85 * Math.pow(i / n, 1.3) + 0.01 * rnd(), pstep(m, 12 + (i * 2 + (rnd() * 3 | 0)) % 8), 0.035, 0.45 + 0.55 * rnd()]);
    run(m, d, 'sine', t, L, 0.16, TG);
    run(m, d, 'sine', t, L.map(function (x) { return [x[0], 4200 + 1400 * rnd(), 0.03, x[3]]; }), 0.035, TG);
    grain(m, d, t + 0.1, 0.9, n, 0.06, { f: [3000, 7000], len: 0.012, bias: 1.2 });
    bell(m, d, t + 1.08, kn(m, 43), 0.7, 0.14);
  };
  SFX.potback = function (m, d, t, v) {   // the coins come back: one, two, three into the pot, and two notes up. Safe
    [0, 0.09, 0.17].forEach(function (at, i) { SFX.potcoin(m, d, t + at, v * (1 - 0.04 * i), { fill: 0.3 + 0.2 * i }); });
    pluck(m, d, kn(m, 31), t + 0.3, 0.15, 0.2); pluck(m, d, kn(m, 36), t + 0.42, 0.5, 0.24);
  };

  /* The Snatchers. Each kind has seven sounds: warn (it shows up), sneak (o.duration long; stops when the sneak does), wind (the
     tell before the grab, o.duration long), grab (o.n coins), away (it got off with them), caught (tapped with its arms full), shoo
     (chased off with nothing). */
  var MUTE = { a: 0.004, flt: ['lowpass', 1500, 0.7] }, SQK = [2000, 2, 3400, 3], GUL = [1700, 3, 3100, 4], FOX = [1300, 2.5, 2700, 3.5], DOG = [900, 2, 1500, 3];
  function chit(m, d, t, n, f, to, g) { run(m, d, 'triangle', t, phrase(n, 0.04, 0.026, f, to, 0.3), g, TG); }   // the raccoon's chitter
  function box(m, d, t, hits, g) { pats(m, d, t, hits, g * 2, { f: 420, q: 1.1, len: 0.05, noise: 'pink' }); }       // and its cardboard box
  SFX.racwarn = function (m, d, t, v) {   // a box that was not there scuffs down; something inside chitters; muted plucks tiptoe down by half steps
    box(m, d, t, [[0, 1, 300, 0.09], [0.13, 0.5, 520]], 0.5);
    chit(m, d, t + 0.32, 5 + (rnd() * 3 | 0), 2300 * v, 0.72, 0.14);
    run(m, d, 'triangle', t + 0.75, [0, 1, 2, 3].map(function (i) { return [i * 0.19, kn(m, 22 - i), 0.08]; }), 0.3, MUTE);
  };
  SFX.racsneak = function (m, d, t, v, o) {   // the box shuffles in bursts, three quick steps and a freeze, a pluck lower each time; once it cannot help chittering
    var D = clamp(o.duration || 4.6, 1, 6), n = Math.floor(D / 0.55), H = [], L = [], i, k;
    for (i = 0; i < n; i++) { for (k = 0; k < 3; k++) H.push([i * 0.55 + k * 0.1, 0.5 + 0.5 * rnd(), 380 + 120 * rnd()]); L.push([i * 0.55 + 0.3, kn(m, 22 - i % 4), 0.07]); }
    box(m, d, t, H, 0.3);
    run(m, d, 'triangle', t, L, 0.14, MUTE);
    chit(m, d, t + 0.55 * (n >> 1) + 0.38, 4, 2100 * v, 0.75, 0.1);
    m.held = d;
  };
  SFX.racwind = function (m, d, t, v, o) {   // the tell: off comes the box, ten fingers wiggle, the chitter climbs
    var D = clamp(o.duration || 0.65, 0.2, 1.2), n = Math.max(3, Math.round(D / 0.04) - 1), L = [], i, f;
    box(m, d, t, [[0, 1, 520, 0.035]], 0.4);
    for (i = 0; i < n; i++) { f = 1700 * v * Math.pow(1.9, i / n); L.push([0.04 + i * 0.04, f, 0.027, 0.5 + 0.5 * i / n, f * 0.8]); }
    run(m, d, 'triangle', t, L, 0.2, TG);
  };
  SFX.racgrab = function (m, d, t, v, o) {   // both arms scoop: the coins scrape out of the pot, a swipe, a pleased chirrup
    coins(m, d, t, 3 + 2 * clamp(o.n | 0 || 2, 1, 3), 0.3, 0.2, 0.93);
    hiss(m, d, 'bandpass', 900, t, 0.16, 0.25, { to: 2600, q: 1, a: 0.05, noise: 'pink' });
    chit(m, d, t + 0.32, 3, 2500 * v, 0.8, 0.1);
  };
  SFX.racaway = function (m, d, t, v) {   // gone under its box: a cheeky rising trill, the coins jingling off
    chit(m, d, t, 9, 2000 * v, 1.25, 0.14);
    coins(m, d, t + 0.3, 7, 0.8, 0.12);
    box(m, d, t + 0.25, [[0, 0.6], [0.14, 0.5], [0.28, 0.35], [0.42, 0.2]], 0.3);
  };
  SFX.raccaught = function (m, d, t, v) {   // caught with its arms full: the coins go back one at a time, three small sorry notes, and it slinks off under the box
    coins(m, d, t + 0.1, 3, 0.36, 0.2);
    run(m, d, 'triangle', t + 0.55, [[0, 1500 * v, 0.09, 1, 1150 * v], [0.14, 1300 * v, 0.1, 0.8, 950 * v], [0.3, 1100 * v, 0.14, 0.6, 780 * v]], 0.16, SOFT);
    box(m, d, t + 0.95, [[0, 0.6], [0.12, 0.5], [0.24, 0.35]], 0.3);
  };
  SFX.racshoo = function (m, d, t, v) {   // it jumps out of its skin: a squeak, the box flies off, a scurry
    buzz(m, d, t, [[0, 1400 * v, 0.13, 1, 2200 * v, 900 * v]], 0.3, SQK);
    box(m, d, t + 0.14, [[0, 1, 300, 0.08], [0.2, 0.5, 520]], 0.45);
    grain(m, d, t + 0.2, 0.5, 8, 0.45, { f: [1500, 3200], len: 0.016, bias: 0.8 });
  };
  /** The gull: n cries, each jumping up and falling away. up over 1: a laughing run that climbs. */
  function kyow(m, d, t, n, f, g, gap, up) {
    for (var i = 0, L = [], x; i < n; i++) { x = f * Math.pow(up || 1, i) * (0.96 + 0.08 * rnd()); L.push([i * gap, x * 0.7, gap * 0.82, 0.7 + 0.3 * rnd(), x, x * 0.62]); }
    buzz(m, d, t, L, g, GUL, { a: 0.02, hold: 0.3 });
  }
  function flap(m, d, t, n, hz, g, fade) {   // wing beats: thumps of air, and the feathers over them (which a phone can play)
    for (var i = 0, H = [], F = [], lv; i < n; i++) { lv = (0.8 + 0.2 * rnd()) * Math.pow(fade || 1, i); H.push([i / hz, lv, 260 + 80 * rnd(), 0.6 / hz]); F.push([i / hz, lv, 1100, 0.4 / hz]); }
    pats(m, d, t, H, g * 2.5, { q: 0.7, a: 0.03, noise: 'pink' });
    pats(m, d, t + 0.01, F, g * 0.75, { q: 1, a: 0.02 });
  }
  SFX.gullwarn = function (m, d, t, v) {   // a gull flaps down, folds its wings, and cries once at the sky
    flap(m, d, t, 4, 7, 0.5, 0.9);
    kyow(m, d, t + 0.72, 1, 1500 * v, 0.14, 0.36);
  };
  SFX.gullsneak = function (m, d, t, v, o) {   // it does not sneak, it loiters: flat feet slapping sideways, a muttering in its throat
    var D = clamp(o.duration || 2.5, 0.8, 4), H = [], L = [], i;
    for (i = 0; i * 0.25 < D - 0.1; i++) { H.push([i * 0.25, 0.5 + 0.5 * rnd(), 1500 + 300 * (i & 1), 0.03]); if (i % 3 === 1) L.push([i * 0.25 + 0.1, 620 * v, 0.07, 0.6 + 0.4 * rnd(), 700 * v, 560 * v]); }
    pats(m, d, t, H, 0.7, { q: 1.5 });
    buzz(m, d, t, L, 0.14, GUL);
    m.held = d;
  };
  SFX.gullwind = function (m, d, t, v, o) {   // the tell: up onto the counter, the neck stretches, the beak opens: a swoop of air and a squawk that climbs
    var D = clamp(o.duration || 0.35, 0.15, 1);
    hiss(m, d, 'bandpass', 3000, t, D * 0.6, 0.3, { to: 600, q: 1.2, a: 0.03 });
    buzz(m, d, t + D * 0.3, [[0, 800 * v, D * 0.7, 1, 1100 * v, 1900 * v]], 0.3, GUL, { a: 0.03, hold: 0.7 });
  };
  SFX.gullgrab = function (m, d, t, v, o) {   // one peck: the beak clacks twice, the coin clinks in it
    pats(m, d, t, [[0, 1, 1900, 0.025], [0.07, 0.7, 2100, 0.025]], 0.5, { q: 6, a: 0.001 });
    coins(m, d, t + 0.05, 1 + clamp(o.n | 0 || 1, 1, 3), 0.15, 0.2);
  };
  SFX.gullaway = function (m, d, t, v) {   // off over the rooftops, laughing
    kyow(m, d, t, 6, 1150 * v, 0.2, 0.15, 1.05);
    flap(m, d, t + 0.1, 6, 6, 0.3, 0.8);
  };
  SFX.gullcaught = function (m, d, t, v) {   // an outraged squawk, the coin pops out of its beak, every feather stands on end
    buzz(m, d, t, [[0, 950 * v, 0.28, 1, 1000 * v, 720 * v]], 0.3, GUL, { a: 0.01, hold: 0.6, vib: [42, 90] });
    tone(m, d, 'sine', 500, t + 0.3, 0.07, 0.2, { to: 1100 });
    coins(m, d, t + 0.36, 2, 0.14, 0.2);
    hiss(m, d, 'bandpass', 2600, t + 0.45, 0.25, 0.12, { q: 0.8, a: 0.08, noise: 'pink' });
  };
  SFX.gullshoo = function (m, d, t, v) {   // straight up in a burst of feathers, squawking
    buzz(m, d, t, [[0, 900 * v, 0.24, 1, 980 * v, 700 * v]], 0.3, GUL, { a: 0.01, hold: 0.6, vib: [42, 90] });
    flap(m, d, t + 0.12, 7, 9, 0.5, 0.82);
  };
  function yips(m, d, t, n, f, g, gap) {   // the fox: n sharp yips, each a little higher
    for (var i = 0, L = []; i < n; i++) L.push([i * gap, f * 0.75, 0.05, 0.7 + 0.3 * rnd(), f * (1 + 0.12 * i), f * 0.8]);
    buzz(m, d, t, L, g, FOX, { a: 0.004, hold: 0.3 });
  }
  function rustle(m, d, t, g) { grain(m, d, t, 0.45, 10, g, { f: [2500, 5400], len: 0.03, noise: 'pink', bias: 0.75 }); }   // leaves
  SFX.foxwarn = function (m, d, t, v) {   // a leafy branch rises from nowhere; behind it a sly "mm-hm"; the tail tip flicks twice
    rustle(m, d, t, 0.35);
    hum(m, d, t + 0.5, [[0, 0.16, 300 * v, 290 * v, 'm'], [0.2, 0.3, 357 * v, 380 * v, 'm']], 0.06);
    pats(m, d, t + 1.1, [[0, 0.7, 4000, 0.06, 7000], [0.16, 1, 4000, 0.06, 7000]], 0.3, { q: 1.5, a: 0.02 });
  };
  SFX.foxsneak = function (m, d, t, v, o) {   // tiptoe on the pads, four at a time, and a sly note that never settles (the tonic, then a minor third over it)
    var D = clamp(o.duration || 3.2, 1, 5), H = [], L = [], i;
    for (i = 0; i * 0.16 < D - 0.1; i++) { if (i % 6 < 4) H.push([i * 0.16, 0.85 + 0.15 * rnd(), 650 + 150 * rnd(), 0.035]); else if (i % 6 === 4) L.push([i * 0.16, kn(m, i % 12 === 4 ? 24 : 27), 0.12]); }
    pats(m, d, t, H, 0.55, { q: 0.9, noise: 'pink' });
    run(m, d, 'sine', t, L, 0.2, TG);
    m.held = d;
  };
  SFX.foxwind = function (m, d, t, v, o) {   // the tell, the quietest of the three: the branch drops, the rear wiggles twice, and a music box glints a tritone
    var D = clamp(o.duration || 0.45, 0.15, 1);
    bell(m, d, t, kn(m, 36), D + 0.2, 0.2); bell(m, d, t + D * 0.45, kn(m, 42), D * 0.55 + 0.25, 0.22);
    pats(m, d, t, [[0, 0.6, 3500, 0.06, 6000], [D * 0.4, 0.8, 3500, 0.06, 6000]], 0.3, { q: 1.5, a: 0.02 });
  };
  SFX.foxgrab = function (m, d, t, v, o) {   // a snap of teeth, a swish of silk, a coin
    pats(m, d, t, [[0, 1, 2600, 0.02], [0.03, 0.5, 4000, 0.09, 8000]], 0.4, { q: 2, a: 0.002 });
    coins(m, d, t + 0.06, clamp(o.n | 0 || 1, 1, 3), 0.12, 0.2);
  };
  SFX.foxaway = function (m, d, t, v) {   // a last flick of the tail, one sour note hummed, and a yip from far off
    hiss(m, d, 'bandpass', 4000, t, 0.12, 0.3, { to: 7500, q: 1.5, a: 0.03 });
    hum(m, d, t + 0.1, [[0, 0.34, kn(m, 18), kn(m, 18) * 0.97, 'm', 'u']], 0.06);
    yips(m, d, t + 0.55, 2, 1150 * v, 0.14, 0.13);
  };
  SFX.foxcaught = function (m, d, t) {   // it drops the pouch, sits, looks away and pretends to whistle
    tone(m, d, 'sine', 240, t, 0.08, 0.3, { to: 140, a: 0.004 });
    coins(m, d, t + 0.03, 3, 0.18, 0.16);
    whis(m, d, t + 0.4, [[0, kn(m, 36), 0.2], [0.24, kn(m, 31), 0.16], [0.44, kn(m, 33), 0.34]], 0.12, 0.25);
  };
  SFX.foxshoo = function (m, d, t, v) {   // a four-legged spring, three sharp yips, and the bushes close behind it
    yips(m, d, t, 3, 1000 * v, 0.3, 0.085);
    rustle(m, d, t + 0.25, 0.45);
  };

  /* The dog. One dog, one voice: it does not follow the band's key. */
  /** n barks. k: how high (1 the bark, 1.55 a yip); up: each one that much higher than the last. */
  function arf(m, d, t, n, g, k, gap, up) {
    for (var i = 0, L = [], H = [], x = k; i < n; i++, x *= up || 1) { L.push([i * gap, 300 * x, 0.11 / Math.sqrt(x), 0.8 + 0.2 * rnd(), 430 * x * (1 + 0.04 * rnd()), 250 * x]); H.push([i * gap, 1, 1800, 0.03]); }
    buzz(m, d, t, L, g, DOG, { a: 0.006, hold: 0.35 });
    pats(m, d, t, H, g * 0.3, { q: 0.8, a: 0.002 });   // the breath on the front of each
  }
  function tag(m, d, t, g) { run(m, d, 'sine', t, phrase(3 + (rnd() * 2 | 0), 0.055, 0.05, 3600, 1, 0.25), g, TG); }   // the tag on its collar
  SFX.bark = function (m, d, t, v, o) { arf(m, d, t, clamp(o.n | 0 || 1, 1, 3), 0.4, 1, 0.33); };
  SFX.growl = function (m, d, t) {   // it has seen something: a rumble in the chest, soft and funny, and a "wuf"
    buzz(m, d, t, [[0, 104, 0.5, 1, 112, 98]], 0.4, [420, 1.5, 840, 2], { a: 0.08, hold: 0.6, vib: [27, 9] });
    arf(m, d, t + 0.56, 1, 0.22, 0.85, 1);
  };
  SFX.yip = function (m, d, t) { arf(m, d, t, 2, 0.3, 1.55, 0.13, 1.335); tag(m, d, t + 0.05, 0.04); };   // happy: two yips, the second a fourth up, and the collar jingles
  SFX.pant = function (m, d, t, v) {   // tongue out: quick breaths, out and in, five a second
    for (var H = [], i = 0; i < 12; i++) H.push([i * 0.1, i & 1 ? 0.45 : 1, (i & 1 ? 1700 : 2300) * v, 0.085]);
    pats(m, d, t, H, 0.3, { q: 1.4, a: 0.03 });
  };
  SFX.whine = function (m, d, t, v) { buzz(m, d, t, [[0, 850 * v, 0.5, 1, 1250 * v, 780 * v]], 0.3, [1100, 2, 2300, 3], { a: 0.06, hold: 0.5, vib: [9, 22] }); };   // sorry: up, and sadly down
  SFX.dogsigh = function (m, d, t, v) {   // asleep: one long breath out through the nose, with a little whistle in it
    hiss(m, d, 'bandpass', 1500, t, 0.9, 0.3, { to: 800, q: 0.9, a: 0.3, noise: 'pink' });
    tone(m, d, 'sine', 1250 * v, t + 0.15, 0.6, 0.05, { to: 900 * v, a: 0.2 });
  };
  SFX.dogpet = function (m, d, t) {   // petted: it leans in with a happy grumble, a back leg drums the ground, and a yip
    buzz(m, d, t, [[0, 210, 0.36, 1, 250, 300]], 0.3, DOG, { a: 0.05, hold: 0.6, vib: [21, 7] });
    for (var H = [], i = 0; i < 6; i++) H.push([i / 9, 0.6 + 0.4 * rnd(), 520, 0.04]);
    pats(m, d, t + 0.25, H, 0.9, { q: 1, noise: 'pink' });
    arf(m, d, t + 0.98, 1, 0.22, 1.55, 1);
  };
  SFX.dogtag = function (m, d, t) { tag(m, d, t, 0.2); tag(m, d, t + 0.22, 0.14); };   // a new name on the collar
  SFX.dogget = function (m, d, t) {   // adopted: the collar goes on, two yips, the first notes of the Lemon Theme, and a bark to seal it
    tag(m, d, t, 0.1);
    arf(m, d, t + 0.15, 2, 0.25, 1.55, 0.13, 1.335);
    CALL.slice(0, 5).forEach(function (n) { pluck(m, d, kn(m, n[0] + 12), t + 0.5 + n[1] * 0.045, n[2] * 0.09 + 0.1, 0.2); });
    arf(m, d, t + 1.35, 1, 0.3, 1, 1);
  };
  /* Dex's lessons: the trainer's clicker, the trick, then the more notes up the scale (and the higher) the further the dog has come, and a yip. A lesson never fails. */
  function click2(m, d, t) { run(m, d, 'triangle', t, [[0, 2400, 0.012], [0.04, 3100, 0.012, 0.8]], 0.3, { a: 0.001 }); }
  function learnt(m, d, t, k) {
    for (var i = 0; i < k + 2; i++) pluck(m, d, pstep(m, 9 + k + i), t + i * 0.075, i === k + 1 ? 0.5 : 0.14, 0.2);
    arf(m, d, t + (k + 2) * 0.075 + 0.06, 1, 0.25, 1.55, 1);
  }
  SFX.dogsit = function (m, d, t) {   // sit: the rear drops to the ground
    click2(m, d, t);
    tone(m, d, 'sine', 260, t + 0.14, 0.1, 0.4, { to: 150, a: 0.006 });
    box(m, d, t + 0.14, [[0, 1, 600, 0.06]], 0.3);
    learnt(m, d, t + 0.4, 1);
  };
  SFX.dogpaw = function (m, d, t) {   // paw: up it comes, and a hand meets it
    click2(m, d, t);
    tone(m, d, 'sine', 420, t + 0.14, 0.12, 0.3, { to: 760, a: 0.01 });
    pats(m, d, t + 0.3, [[0, 1, 1500, 0.03]], 0.3, { q: 1.5 });
    learnt(m, d, t + 0.42, 2);
  };
  SFX.dogroll = function (m, d, t) {   // roll over: a tumble down the scale and up again, and the shake afterwards
    click2(m, d, t);
    run(m, d, 'triangle', t + 0.14, [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return [i * 0.065, pstep(m, 13 - (i < 4 ? i : 7 - i)), 0.06]; }), 0.25);
    tag(m, d, t + 0.68, 0.1);
    learnt(m, d, t + 0.9, 3);
  };
  SFX.dogstay = function (m, d, t) {   // stay: a held breath, quivering, a lemon slice on its nose... then the flip, and the snap
    click2(m, d, t);
    tone(m, d, 'sine', kn(m, 31), t + 0.14, 0.7, 0.12, { a: 0.05, hold: 0.5, vib: [12, 7] });
    tone(m, d, 'sine', 500, t + 0.9, 0.09, 0.2, { to: 1300 });
    pats(m, d, t + 1.02, [[0, 1, 2200, 0.02]], 0.3, { q: 3, a: 0.001 });
    learnt(m, d, t + 1.12, 4);
  };
  SFX.doggrad = function (m, d, t) {   // the fifth lesson: the clicker and a drum roll (the graduation follows it)
    click2(m, d, t);
    for (var H = [], i = 0; i < 14; i++) H.push([0.12 + i * 0.034, 0.3 + 0.7 * i / 14, 1700 + 400 * (i & 1), 0.03]);
    pats(m, d, t, H, 1.2, { q: 1.2, a: 0.002 });
  };
  SFX.graduate = function (m, d, t) {   // graduation: up goes the cap, down over one ear, every trick in a blur, then chest out: the dog's own fanfare (up a fourth and back) and two proud barks
    tone(m, d, 'sine', 500, t, 0.42, 0.2, { to: 1700, a: 0.03 });
    tone(m, d, 'sine', 1300, t + 0.48, 0.2, 0.2, { to: 520, a: 0.01 });
    pats(m, d, t + 0.69, [[0, 1, 1400, 0.03]], 0.3, { q: 3 });
    for (var i = 0; i < 8; i++) pluck(m, d, pstep(m, 10 + i), t + 0.78 + i * 0.055, 0.2, 0.16);
    run(m, d, 'sawtooth', t + 1.26, [[0, kn(m, 31), 0.1], [0.11, kn(m, 36), 0.1], [0.22, kn(m, 31), 0.1]], 0.2, BR);
    [24, 28, 31].forEach(function (s, j) { brass(m, d, kn(m, s), t + 1.62, 0.9, 0.11, j === 2); });
    tone(m, d, 'triangle', kn(m, 0), t + 1.62, 0.9, 0.2, { a: 0.01, hold: 0.4 });
    sparkle(m, d, t + 1.66, 8, 0.7);
    arf(m, d, t + 1.78, 2, 0.4, 1, 0.3);
  };

  /* Sour Sam: a kazoo-bassoon. His tune is the Sour Note (audio plan 5.1): 1 b3 7 1 #4 where the Lemon Theme has its sweet octave. */
  var NY = { w: 'kz', a: 0.012, hold: 0.55 }, TIN = [[1, 1, 1], [2.41, 0.5, 0.5]];   // TIN: his tin cup and his cheap little bell
  var SOUR = [[12, 0, 3], [15, 4, 2], [11, 8, 2], [12, 10, 2], [18, 14, 2]], SOUR2 = [[19, 0, 6], [17, 6, 2], [14, 8, 2], [11, 10, 2], [7, 12, 4]], SWEET = [[12, 0, 3], [16, 4, 2], [11, 8, 2], [12, 10, 2], [19, 14, 4]];
  function KZ(m) { var r = kn(m, 0) / 174.6; return [900 * r, 1.5, 1800 * r, 2]; }   // its two resonances move with the key: as loud in C as in F
  /** A written figure (as line() takes it) on the kazoo, every note scooped into. */
  function kz(m, d, t, fig, u, g) { buzz(m, d, t, fig.map(function (n) { var f = kn(m, n[0]); return [n[1] * u, f * 0.94, n[2] * u * 0.82, 1, f]; }), g, KZ(m), NY); }
  function nyeh(m, d, t, notes, o) { buzz(m, d, t, notes, 0.3, KZ(m), o || NY); }
  function oom(m, d, t, notes) { run(m, d, 'triangle', t, notes, 0.12, { a: 0.012, hold: 0.5, flt: ['lowpass', 900, 0.7] }); }   // his tuba
  SFX.samarrive = function (m, d, t) {   // Sour Sam sets up across the street: his crate thumps down, the slate clacks against it, and the kazoo says who is here
    tone(m, d, 'triangle', 150, t, 0.12, 0.5, { to: 80, a: 0.004 });
    pats(m, d, t, [[0, 1, 500, 0.06], [0.28, 0.7, 1900, 0.03]], 0.4, { q: 2 });
    kz(m, d, t + 0.5, SOUR, 0.1, 0.3);
  };
  SFX.samsour = function (m, d, t, v) { nyeh(m, d, t, [[0, kn(m, 5) * v, 0.2, 1, kn(m, 4) * v, kn(m, 0) * v]]); };   // his everyday face: a low "hmph"
  SFX.samsmug = function (m, d, t, v, o) {   // "heh-heh" (o.n 1: one "heh", when somebody picks his stand over yours)
    for (var L = [], i = 0, n = o.n || 2; i < n; i++) L.push([i * 0.15, kn(m, 16 - 2 * i) * v, 0.1, 1 - 0.2 * i, kn(m, 17 - 2 * i) * v, kn(m, 12 - 2 * i) * v]);
    nyeh(m, d, t, L);
  };
  SFX.samsulk = function (m, d, t, v) { nyeh(m, d, t, [[0, kn(m, 12) * v, 0.75, 1, kn(m, 12) * v, kn(m, 5) * v]], { w: 'kz', a: 0.05, hold: 0.6, vib: [6, 5] }); };   // sulking: one long falling whine
  SFX.samwha = function (m, d, t, v) { nyeh(m, d, t, [[0, kn(m, 7) * v, 0.3, 1, kn(m, 9) * v, kn(m, 19) * v]]); };   // shocked (your bell): "wha?"
  SFX.samhappy = function (m, d, t) { pluck(m, d, kn(m, 24), t, 0.5, 0.2); pluck(m, d, kn(m, 28), t + 0.02, 0.6, 0.2); };   // the smallest smile in the game: one warm third
  SFX.samcoin = function (m, d, t, v) { bell(m, d, t, 1250 * v, 0.1, 0.2, TIN); tone(m, d, 'triangle', 310, t, 0.04, 0.1, { a: 0.002 }); };   // a sale at his stand: a coin in a tin cup
  SFX.samchalk = function (m, d, t) {   // he rubs out his price and chalks up another
    pats(m, d, t, [[0, 0.5, 2000, 0.12, 2600], [0.2, 1, 3600, 0.07], [0.3, 0.9, 4200, 0.06], [0.4, 1, 3800, 0.09]], 0.3, { q: 3, a: 0.01 });
    tone(m, d, 'sine', 2700, t + 0.42, 0.05, 0.05, { to: 3300 });
  };
  SFX.samscore = function (m, d, t, v, o) {   // the Showdown board at closing: two chalk taps and a note: up if you lead (o.lead), down if he does
    pats(m, d, t, [[0, 1, 3400, 0.04], [0.09, 0.8, 3900, 0.04]], 0.3, { q: 3 });
    run(m, d, 'triangle', t + 0.2, [[0, kn(m, 24), 0.08], [0.09, kn(m, o.lead > 0 ? 28 : o.lead < 0 ? 21 : 24), 0.2]], 0.2);
  };
  /* his stunts ('sam:trick'); your bell ends them */
  SFX.sammascot = function (m, d, t, v) {   // his lemon mascot waddles out: a toy horn, twice, on squeaky shoes
    nyeh(m, d, t, [[0, kn(m, 19), 0.13], [0.18, kn(m, 19), 0.22, 1, kn(m, 19), kn(m, 18)]], { w: 'kz', a: 0.01, hold: 0.7 });
    run(m, d, 'sine', t + 0.5, [0, 1, 2, 3].map(function (i) { return [i * 0.17, (i & 1 ? 1500 : 1250) * v, 0.07, 0.8, (i & 1 ? 2100 : 1800) * v]; }), 0.14, SOFT);
  };
  SFX.samsale = function (m, d, t) {   // "SALE!": a cheap hand bell rattled, and a kazoo ta-da that lands on the sour note
    ting(m, d, t, 2100, 0.14, 6, 0.07, 0.2);
    kz(m, d, t + 0.5, [[12, 0, 2], [18, 2, 5]], 0.07, 0.3);
  };
  SFX.samsign = function (m, d, t, v) {   // his arrow sign spins, round, round, round, and stops with a clack, pointing his way
    pats(m, d, t, [0, 1, 2, 3].map(function (i) { return [i * 0.2 - 0.02 * i * i, 0.5 + 0.15 * i, 700 * v, 0.14, 2200 * v]; }), 0.8, { q: 1.2, a: 0.05, noise: 'pink' });
    pats(m, d, t + 0.8, [[0, 1, 1700, 0.03]], 0.4, { q: 3 });
    bell(m, d, t + 0.84, kn(m, 30), 0.3, 0.15, TIN);
  };
  SFX.samjingle = function (m, d, t, v, o) {   // his jingle, for as long as the stunt lasts (o.duration; your bell cuts it off): the Sour Note round and round, a tuba under it, a wood block ticking
    var D = clamp(o.duration || 8, 2, 12), n = Math.max(1, Math.round(D / 4.2)), u = D / n / 32, T = SOUR.concat(SOUR2.map(function (x) { return [x[0], x[1] + 16, x[2]]; })), i, at, H;
    for (i = 0; i < n; i++) {
      at = t + i * 32 * u;
      kz(m, d, at, T, u, 0.3);
      oom(m, d, at, [[0, kn(m, 0), 2 * u], [8 * u, kn(m, 0), 2 * u], [16 * u, kn(m, -5), 2 * u], [24 * u, kn(m, -5), 2 * u]]);
      for (H = [], at += 4 * u; H.length < 8; ) H.push([H.length * 4 * u, 0.6, H.length & 1 ? 900 : 1250, 0.03]);
      pats(m, d, at, H, 0.8, { q: 6, a: 0.001 });
    }
    m.held = d;
  };
  SFX.showdown = function (m, d, t) {   // Showdown week begins: a drum roll swells, the brass plays the Lemon call, the kazoo answers with the Sour Note, and the chord hangs, unresolved
    for (var H = [], i = 0; i < 44; i++) H.push([i * 0.034, (0.15 + 0.85 * i / 44) * (0.9 + 0.1 * rnd()), 1700 + 500 * (i & 1), 0.03]);
    pats(m, d, t, H, 1.1, { q: 1.2, a: 0.002 });
    line(m, d, 'sawtooth', t + 0.5, CALL.slice(0, 5), 0.05, 12, 0.1, BR);
    line(m, d, 'triangle', t + 0.5, CALL.slice(0, 5), 0.05, 0, 0.12, { a: 0.012, hold: 0.5 });
    kz(m, d, t + 1.42, SOUR, 0.045, 0.22);
    [24, 29, 31].forEach(function (s, j) { brass(m, d, kn(m, s), t + 2.2, 1, 0.11, j === 2); });
    tone(m, d, 'triangle', kn(m, 0), t + 2.2, 0.9, 0.2, { a: 0.01, hold: 0.4 });
    tone(m, d, 'sine', 150, t + 2.2, 0.3, 0.3, { to: 62, glide: 0.12 });
  };
  SFX.showwin = function (m, d, t, v) {   // you won the week: the Lemon Theme's answer with everyone playing, the glockenspiel on top, and the street cheers
    SFX.fanfare(m, d, t, v);
    line(m, d, 'sine', t, ANSWER, 0.042, 24, 0.08, TG);
    var q = gn(m.ctx, 0.35);
    q.connect(d);
    SFX.cheer(m, q, t + 1.02, v);
  };
  SFX.showlose = function (m, d, t) {   // Sam took the week: the second bar of his tune on kazoo and tuba, and then one kind third. Next week
    kz(m, d, t, SOUR2, 0.075, 0.3);
    oom(m, d, t, [[0, kn(m, 7), 0.3], [0.6, kn(m, 7), 0.25], [0.9, kn(m, 0), 0.4]]);
    pluck(m, d, kn(m, 24), t + 1.5, 0.6, 0.22); pluck(m, d, kn(m, 28), t + 1.53, 0.8, 0.22);
  };
  SFX.samjoin = function (m, d, t) {   // Sam joins your stand: his own tune turned sweet (the sour fourth is gone) under the Lemon call, and a chord for two
    var u = 0.07, e = t + 19 * u;
    kz(m, d, t, SWEET, u, 0.22);
    CALL.slice(0, 5).forEach(function (n) { pluck(m, d, kn(m, n[0] + 12), t + n[1] * u, n[2] * u + 0.15, 0.2); });
    [24, 28, 31].forEach(function (s, j) { brass(m, d, kn(m, s), e, 0.9, 0.11, j === 2); });
    tone(m, d, 'triangle', kn(m, 0), e, 0.9, 0.2, { a: 0.01, hold: 0.4 });
    sparkle(m, d, e + 0.04, 8, 0.7);
  };

  /* The phone (morning prep; the interface calls these by name), and the Squeezer */
  SFX.phoneUp = function (m, d, t) {   // the phone comes up: glass, two notes rising a fifth
    hiss(m, d, 'bandpass', 700, t, 0.12, 0.08, { to: 1800, q: 1, a: 0.05, noise: 'pink' });
    bell(m, d, t + 0.04, kn(m, 36), 0.25, 0.2, TING); bell(m, d, t + 0.13, kn(m, 43), 0.4, 0.2, TING);
  };
  SFX.appOpen = function (m, d, t) {   // an app opens: a soft pop and a third up
    tone(m, d, 'sine', 300, t, 0.05, 0.2, { to: 620, a: 0.003 });
    run(m, d, 'triangle', t + 0.03, [[0, kn(m, 24), 0.05], [0.05, kn(m, 28), 0.13]], 0.2);
  };
  SFX.appBack = function (m, d, t) {   // and closes: the pop falls, a third down
    tone(m, d, 'sine', 560, t, 0.05, 0.2, { to: 280, a: 0.003 });
    run(m, d, 'triangle', t + 0.03, [[0, kn(m, 28), 0.05], [0.05, kn(m, 24), 0.13]], 0.2);
  };
  SFX.squeezer = function (m, d, t, v, o) {   // the Squeezer whistles the start of the Lemon Theme (o.n notes of it): Reka high, Meyer (o.kind 'male') an octave under her and breathier
    var lo = o.kind === 'male', u = 0.075;
    whis(m, d, t, CALL.slice(0, clamp(o.n | 0 || 5, 2, 8)).map(function (n) { return [n[1] * u, kn(m, n[0] + (lo ? 0 : 12)), n[2] * u * 0.95]; }), 0.2, lo ? 0.5 : 0.3);
  };

  /* Their rows in the per-effect tables. NEWLEVEL is set from the offline table like LEVEL (a name already in LEVEL keeps the value there). */
  var NEWLEVEL = { phoneUp: 0.189, appOpen: 0.3, appBack: 0.3, toss: 0.784, pant: 0.525, whine: 0.21, yip: 0.241, dogsigh: 0.762, dogpet: 0.375, dogtag: 0.54, racsneak: 0.634, gullsneak: 0.367, foxsneak: 0.434, samsour: 0.921, samsmug: 0.594, samsulk: 0.577, samwha: 0.548, samhappy: 0.318, samcoin: 0.411, samchalk: 0.623, samscore: 0.444, squeezer: 0.337, potcoin: 0.52, potpour: 0.767, potback: 0.395, racwarn: 0.476, gullwarn: 0.461, foxwarn: 0.791, racaway: 1.04, gullaway: 0.613, foxaway: 0.832, growl: 0.393, racwind: 1.1, gullwind: 0.546, foxwind: 0.579, racgrab: 1.07, gullgrab: 1.09, foxgrab: 1.06, racshoo: 0.551, gullshoo: 0.501, foxshoo: 0.646, raccaught: 1.01, gullcaught: 0.892, foxcaught: 0.927, bark: 0.686, dogsit: 0.462, dogpaw: 0.655, dogroll: 0.742, dogstay: 0.801, doggrad: 0.429, dogget: 0.609, samarrive: 0.555, sammascot: 1.11, samsale: 1.04, samsign: 0.901, samjingle: 0.681, graduate: 0.548, showdown: 0.575, showwin: 0.447, showlose: 0.94, samjoin: 0.546 };
  (function (add, k) {
    for (k in NEWLEVEL) if (LEVEL[k] == null) LEVEL[k] = NEWLEVEL[k];
    add(VAR, { pant: 0.1, whine: 0.08, dogsigh: 0.1, samsour: 0.03, samsmug: 0.03, samsulk: 0.03, samwha: 0.03, samcoin: 0.08, toss: 0.1 });
    add(GAP, { toss: 0.1, potcoin: 0.5, potpour: 2, potback: 0.5, bark: 0.2, growl: 2, yip: 0.5, pant: 2, whine: 1.5, dogsigh: 4, dogpet: 1.2, dogtag: 0.5, dogget: 2, graduate: 2, samarrive: 3, samsour: 0.8, samsmug: 0.4, samsulk: 0.8, samwha: 0.8, samhappy: 0.8, samcoin: 0.5, samchalk: 1, samscore: 1, showdown: 5, showwin: 3, showlose: 3, samjoin: 3, phoneUp: 0.2, appOpen: 0.08, appBack: 0.08, squeezer: 0.6 });
    'rac gull fox'.split(' ').forEach(function (a) { 'warn sneak wind grab away caught shoo'.split(' ').forEach(function (b) { GAP[a + b] = 0.5; VAR[a + b] = 0.09; }); DUCK[a + 'wind'] = 0.5; DUCK[a + 'grab'] = 0.4; });   // the tell and the grab always get through, and the band steps back for them
    'dogsit dogpaw dogroll dogstay doggrad sammascot samsale samsign samjingle'.split(' ').forEach(function (a) { GAP[a] = 1; });
    add(DUCK, { dogget: 1.6, graduate: 2.5, samarrive: 1.4, showdown: 3.1, showwin: 2.3, showlose: 2.2, samjoin: 2.3 });
    (function (S) { for (var a in S) S[a].split(' ').forEach(function (n) { SEND[n] = +a; }); })({
      0: 'phoneUp appOpen appBack samchalk samscore', 0.03: 'toss pant dogtag samcoin potcoin potpour potback racsneak gullsneak foxsneak',
      0.1: 'racwarn gullwarn foxwarn bark growl whine dogsigh dogget squeezer foxcaught', 0.14: 'racaway gullaway foxaway samarrive graduate showdown showwin showlose samjoin' });
  })(function (T, S) { for (var k in S) T[k] = S[k]; });

  /* The new cast on the bus. Sim events as the rules name them (core.js); the art's own (snatcher:windup, tip:toss, tip:land,
     dog:bark, dog:idle, dog:pet) never reach the sim. A sound that follows something on screen (a sneak, Sam's jingle) is kept in
     mix.held, and hush() stops it when the thing on screen stops. */
  var SNK = { raccoon: 'rac', gull: 'gull', fox: 'fox' }, snSide = 0, samAt = -9e9, hehAt = -9e9, endAt = -9e9, idle = 0, whAt = 0, potArt = 0, potFill = 0;
  function still() { return !!(SS.reduced && SS.reduced()); }
  function near(dx) { return SS.W && SS.W.STAND_X != null ? SS.W.STAND_X + dx : null; }   // a spot at the stand (the pot +81, the dog's bed +104), for the pan
  function hush() { if (mix && mix.held) { mix.held.gain.setTargetAtTime(0, ctx.currentTime, 0.05); mix.held = null; } }
  function sn(p, what, o) {                             // a Snatcher's sound, from where it is
    var s = SS.Sim && SS.Sim.snatcherInfo && SS.Sim.snatcherInfo();
    o = o || {};
    if (s && s.x != null) o.x = s.x; else o.pan = 0.4 * snSide;
    play((SNK[p.kind] || 'rac') + what, o);
  }
  on('tip:toss', function (p) { if (!still()) play('toss', { x: p.x != null ? p.x : p.c && p.c.x }); });
  on('tip:land', function (p) { potArt = 1; play('potcoin', { fill: p.fill != null ? p.fill : potFill, x: near(81) }); });   // the coin is seen to land: the clink belongs to that moment
  on('tips', function (p) {                             // the sim's word that money went into the pot or came back. It clinks for itself only until the art has ever landed a coin
    potFill = p.pot / (10 * (SS.state && SS.state.price || 1));
    if (p.reason === 'tip') { if (!potArt) play('potcoin', { fill: potFill, delay: 0.28, gain: 0.8, x: near(81) }); }
    else if (p.reason === 'return' && p.delta > 0) play('potback', { x: near(81) });
  });
  on('tips:bank', function (p) { if (p.amount > 0 || p.stolen > 0) play('potpour', { n: p.amount > 0 ? 12 + Math.min(12, Math.round(p.amount)) : 0, delay: 0.9 }); });   // after the closing chime
  on('snatcher:warn', function (p) {
    snSide = p.side < 0 ? -1 : 1;
    sn(p, 'warn');
    if (SS.state && SS.state.dog) play('growl', { delay: 0.5, x: near(104) });   // the dog has noticed too: a fair tell, it changes no odds
  });
  on('snatcher:sneak', function (p) {
    var Q = SS.DATA && SS.DATA.snatch, K = Q && Q.kinds && Q.kinds[p.kind];
    if (!still()) sn(p, 'sneak', { duration: K ? Q.enter / K.speed * 0.86 : 0 });   // the last stretch belongs to the wind-up
  });
  on('snatcher:windup', function (p) { hush(); sn(p, 'wind', { duration: p.len }); });
  on('snatcher:grab', function (p) { var k = p.loot / (SS.state && SS.state.price || 1); hush(); sn(p, 'grab', { n: k > 3 ? 3 : k > 1 ? 2 : 1 }); });
  on('snatcher:escape', function (p) { sn(p, 'away'); });
  on('snatcher:caught', function (p) { sn(p, 'caught', { gain: p.by === 'close' ? 0.6 : 1 }); });
  on('snatcher:chased', function (p) {
    var dog = p.by === 'dog';
    hush();
    if (dog) play('bark', { n: 2, x: near(104) });
    sn(p, 'shoo', { delay: dog ? 0.3 : 0, gain: dog || p.by === 'tap' ? 1 : 0.6 });
  });
  var DOGMOOD = { happy: 'yip', yip: 'yip', play: 'yip', wag: 'yip', pant: 'pant', hot: 'pant', whine: 'whine', sad: 'whine', sorry: 'whine', sleep: 'dogsigh', sigh: 'dogsigh', alert: 'growl', growl: 'growl', bark: 'bark', shake: 'dogtag', tag: 'dogtag' };
  on('dog:bark', function (p) { play('bark', { n: p.n, x: near(104) }); });
  on('dog:idle', function (p) { if (DOGMOOD[p.mood]) play(DOGMOOD[p.mood], { x: near(104) }); });
  on('dog:pet', function () { play('dogpet', { x: near(104) }); });
  on('dog:miss', function () { play('whine', { delay: 0.7, x: near(104) }); });   // after the grab: sorry
  on('dog:adopt', function () { play('dogget', { delay: 0.2 }); });
  on('dog:name', function () { play('dogtag'); });
  on('dog:train', function (p) { play(SFX['dog' + p.trick] ? 'dog' + p.trick : ['dogsit', 'dogpaw', 'dogroll', 'dogstay', 'doggrad'][(p.level | 0) - 1] || 'dogsit'); });
  on('dog:graduate', function () { play('graduate', { delay: 0.62 }); });   // after the fifth lesson's drum roll
  var SAMMOOD = { sour: 'samsour', smug: 'samsmug', sulking: 'samsulk', shocked: 'samwha', happy: 'samhappy' };
  function sam(name, o) { o = o || {}; o.x = SS.W && SS.W.SAM_X; play(name, o); }   // from his side of the street
  on('sam:arrive', function () { samAt = ms(); sam('samarrive', { delay: 0.5 }); });
  on('sam:mood', function (p) { if (SAMMOOD[p.mood]) sam(SAMMOOD[p.mood]); });
  on('sam:price', function () { sam('samchalk'); });
  on('sam:sale', function () { sam('samcoin'); });
  on('sam:queue', function (p) { if (p.why === 'choice' && ms() - hehAt > 2000) { hehAt = ms(); sam('samsmug', { n: 1, gain: 0.6 }); } });
  on('sam:trick', function (p) { hush(); if (p.on) sam('sam' + p.id, { duration: p.len / speed() }); });
  on('phase', function (p) {
    hush();
    if (p.to === 'prep') setTimeout(function () {       // 'sam:arrive' follows its morning's 'phase': on that day his arrival goes first
      var s = SS.Sim && SS.Sim.samInfo && SS.Sim.samInfo();
      if (s && s.present && s.week && s.week.day === 0) play('showdown', { delay: ms() - samAt < 500 ? 2.6 : 0.6 });
    }, 0);
  });
  on('showdown:day', function (p) { if (p.day < (SS.DATA && SS.DATA.sam && SS.DATA.sam.week || 7)) sam('samscore', { delay: 2.8, lead: p.you - p.sam }); });
  on('showdown:end', function (p) { endAt = ms(); if (p.winner === 'you' || p.winner === 'sam') play(p.winner === 'you' ? 'showwin' : 'showlose', { delay: 2.8 }); });   // after the pot is poured. Nobody sold a cup: no contest, no sound
  on('sam:join', function () { play('samjoin', { delay: ms() - endAt < 500 ? 5.4 : 0.3 }); });
  on('settings', function (p) { if (p.key === 'squeezer') play('squeezer', { kind: p.value }); });
  if (doc) setInterval(function () {                    // nobody in line for a while: the Squeezer whistles a few notes of the tune
    var st = SS.state, td = st && st.phase === 'day' && st.today, now;
    if (!mix || !td || SS.paused || td.closing || (td.queue && td.queue.length) || td.serving != null) { idle = 0; return; }
    now = ctx.currentTime;
    if (++idle > 3 && now > whAt && !(mix.duckEnd > now)) { whAt = now + 26 + 20 * rnd(); play('squeezer', { kind: st.settings && st.settings.squeezer, n: 3 + (rnd() * 3 | 0), gain: 0.6, x: near(0) }); }
  }, 2000);

  SS.Audio = {
    unlock: unlock,
    play: play,
    /* test hooks: render any of this through an OfflineAudioContext */
    _: { makeMix: makeMix, fire: fire, cue: cue, names: Object.keys(SFX), moods: Object.keys(MOODS), musicCreate: musicCreate, musicMood: musicMood, musicTint: musicTint, parade: function (on) { paradeOn = !!on; },
      musicRun: musicRun, ambCreate: ambCreate, ambSet: ambSet, ambRun: ambRun, ambTargets: ambTargets, layers: Object.keys(LAYER), state: function () { return { ctx: ctx, mix: mix, mus: mus, amb: amb }; },
      kit: KIT, bakeAll: bakeAll }
  };
})();
