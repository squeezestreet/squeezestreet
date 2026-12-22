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
  var CHIME = [[1, 1, 1], [2, 0.4, 0.6], [3, 0.15, 0.35]];                        // [ratio, gain, decay]
  var METAL = [[1, 1, 1], [2.76, 0.45, 0.7], [5.4, 0.2, 0.45], [8.93, 0.08, 0.25]];   // struck-bell partials
  var TING = METAL.slice(0, 2);
  function bell(m, d, t, f, dur, g, parts) {
    parts = parts || CHIME;
    for (var i = 0; i < parts.length; i++) tone(m, d, 'sine', f * parts[i][0], t, dur * parts[i][2], g * parts[i][1], { a: 0.003 });
  }
  function pluck(m, d, f, t, dur, g) {
    tone(m, d, 'triangle', f, t, dur, g);
    tone(m, d, 'sine', f * 2, t, dur * 0.5, g * 0.3);
  }
  /* How much of each effect goes to the room (0..0.35), by name; fire() reads it. An effect not listed takes 0.2 if the old ECHO
     table names it and 0.06 otherwise. REPEAT: the only cues that still get the audible slap echo. */
  var SEND = {}, REPEAT = { megaphone: 1, whistle: 1 };
  LV.fx = 0.77;                                         // every effect's level: the one number that moves all 86 against the music (a busy day at -18 LUFS)
  /* What the music file and the tests build on (SS.Audio._.kit). */
  var KIT = { LV: LV, BANK: BANK, BAKE: BAKE, SEND: SEND, REPEAT: REPEAT, gn: gn, bq: bq, os: os, nz: nz, pan: pan, chain: chain, echo: echo, mtof: mtof, ftom: ftom, noiseBuf: noiseBuf, impulse: impulse,
    ROOM: ROOM, NET: NET, BAND: BAND, wet: wet, setKey: setKey, chordNote: chordNote, shape: shape, track: track, tone: tone, hiss: hiss, grain: grain, smp: smp, bell: bell, pluck: pluck, bake: bake, need: need, bank: bank, bakeAll: bakeAll };
  function brass(m, d, f, t, dur, g) {
    tone(m, d, 'sawtooth', f, t, dur, g * 0.6, { a: 0.02, hold: dur * 0.45, flt: ['lowpass', 2100, 0.8] });
    tone(m, d, 'triangle', f, t, dur, g, { a: 0.015, hold: dur * 0.45 });
  }
  function sparkle(m, d, t, n, span, g) {
    for (var i = 0; i < n; i++) tone(m, d, 'sine', mtof(KEY + 36 + PENTA[Math.floor(rnd() * 5)] + 12 * Math.floor(rnd() * 2)), t + (i + rnd() * 0.5) * span / n, 0.16, g || 0.05);
  }

  /* ------------------------------------------------------------------ *
   * Sound effects: fn(mix, dest, time, pitch, opts)
   * ------------------------------------------------------------------ */
  var SFX = {
    click: function (m, d, t, v) {
      tone(m, d, 'triangle', 620 * v, t, 0.07, 0.3, { to: 430 * v });
      hiss(m, d, 'highpass', 3000, t, 0.02, 0.05);
    },
    tick: function (m, d, t, v) { tone(m, d, 'sine', 1250 * v, t, 0.04, 0.2, { to: 1000 * v, a: 0.003 }); },
    open: function (m, d, t, v) {
      tone(m, d, 'triangle', 392 * v, t, 0.17, 0.26, { to: 587 * v, glide: 0.1 });
      hiss(m, d, 'bandpass', 900, t, 0.16, 0.1, { to: 2600, q: 1, a: 0.05 });
    },
    close: function (m, d, t, v) {
      tone(m, d, 'triangle', 560 * v, t, 0.15, 0.24, { to: 370 * v, glide: 0.1 });
      hiss(m, d, 'bandpass', 2400, t, 0.14, 0.08, { to: 800, q: 1, a: 0.03 });
    },
    error: function (m, d, t, v) {
      tone(m, d, 'triangle', 311 * v, t, 0.13, 0.4, { a: 0.01 });
      tone(m, d, 'triangle', 262 * v, t + 0.12, 0.22, 0.4, { a: 0.01 });
    },
    tally: function (m, d, t, v) {
      tone(m, d, 'sine', 1046 * v, t, 0.06, 0.18, { a: 0.003 });
      tone(m, d, 'triangle', 523 * v, t, 0.05, 0.14, { a: 0.003 });
    },
    whoosh: function (m, d, t, v) { hiss(m, d, 'bandpass', 380 * v, t, 0.36, 0.5, { to: 2800 * v, q: 0.9, a: 0.15 }); },
    coin: function (m, d, t, v, o) {
      var q = clamp(o.qty || 1, 1, 4), f = 880 * v, i;
      tone(m, d, 'triangle', f, t, 0.09, 0.26);
      tone(m, d, 'triangle', f * 1.335, t + 0.07, 0.42, 0.28);
      tone(m, d, 'sine', f * 2.67, t + 0.07, 0.25, 0.07);
      for (i = 1; i < q; i++) tone(m, d, 'triangle', f * [1.335, 1.682, 2, 2.67][i], t + 0.07 + i * 0.075, 0.36, 0.2);
    },
    tip: function (m, d, t, v) {
      var f = 1397 * v;
      tone(m, d, 'triangle', f, t, 0.08, 0.2);
      tone(m, d, 'triangle', f * 1.5, t + 0.06, 0.1, 0.2);
      tone(m, d, 'sine', f * 2, t + 0.12, 0.5, 0.24);
      tone(m, d, 'sine', f * 3, t + 0.12, 0.25, 0.05);
    },
    ting: function (m, d, t, v) { bell(m, d, t, 2350 * v, 0.34, 0.2, TING); },
    pour: function (m, d, t, v, o) {
      var D = clamp(o.duration || 0.8, 0.25, 3), n = Math.min(16, Math.floor(D / 0.1)), i, f;
      hiss(m, d, 'bandpass', 700 * v, t, D, 0.5, { to: 1500 * v, q: 2.2, a: 0.05, hold: D * 0.72 });
      hiss(m, d, 'highpass', 4500, t, D, 0.03, { a: 0.05, hold: D * 0.7 });
      for (i = 0; i < n; i++) {                       // glugs that climb as the cup fills
        f = (320 + 520 * i / n + 160 * rnd()) * v;
        tone(m, d, 'sine', f, t + (i + rnd() * 0.6) * D / (n + 1), 0.06, 0.12, { to: f * 1.5 });
      }
    },
    squeeze: function (m, d, t, v) {
      for (var i = 0; i < 2; i++) {
        hiss(m, d, 'bandpass', 420 * v, t + i * 0.2, 0.2, 0.9, { to: 1500 * v, q: 5, a: 0.03 });
        tone(m, d, 'sine', 190 * v, t + i * 0.2, 0.16, 0.18, { to: 110, a: 0.01 });
      }
      tone(m, d, 'sine', 900 * v, t + 0.42, 0.07, 0.14, { to: 1500 * v });
    },
    squish: function (m, d, t, v) {
      hiss(m, d, 'bandpass', 500 * v, t, 0.14, 0.9, { to: 1700 * v, q: 5, a: 0.02 });
      tone(m, d, 'sine', 200 * v, t, 0.1, 0.18, { to: 120, a: 0.01 });
      tone(m, d, 'sine', 1000 * v, t + 0.1, 0.06, 0.12, { to: 1600 * v });
    },
    ding: function (m, d, t, v) {
      bell(m, d, t, 1568 * v, 0.95, 0.3);
      hiss(m, d, 'highpass', 5200, t + 0.02, 0.7, 0.07, { a: 0.05 });
      for (var i = 0; i < 6; i++) tone(m, d, 'sine', 3000 + 3000 * rnd(), t + 0.06 + rnd() * 0.5, 0.04, 0.04);   // fizz
    },
    bell: function (m, d, t) {
      for (var i = 0; i < 2; i++) {
        hiss(m, d, 'highpass', 4000, t + i * 0.2, 0.03, 0.08);
        bell(m, d, t + i * 0.2, 1397, 1.15, i ? 0.3 : 0.24, METAL);
      }
    },
    pop: function (m, d, t, v) { tone(m, d, 'sine', 380 * v, t, 0.09, 0.3, { to: 820 * v, glide: 0.05 }); },
    hm: function (m, d, t, v) { tone(m, d, 'sawtooth', 165 * v, t, 0.17, 0.5, { to: 132 * v, a: 0.03, flt: ['bandpass', 330, 2.5] }); },
    grumble: function (m, d, t, v) {
      tone(m, d, 'sawtooth', 125 * v, t, 0.18, 0.6, { to: 100 * v, a: 0.03, flt: ['bandpass', 380, 2.5], vib: [26, 7] });
      tone(m, d, 'sawtooth', 105 * v, t + 0.17, 0.3, 0.6, { to: 78 * v, a: 0.03, flt: ['bandpass', 300, 2.5], vib: [26, 7] });
    },
    chirp: function (m, d, t, v) {
      tone(m, d, 'sine', 1500 * v, t, 0.08, 0.16, { to: 2300 * v });
      tone(m, d, 'sine', 1900 * v, t + 0.09, 0.11, 0.16, { to: 2900 * v });
    },
    low: function (m, d, t, v) { tone(m, d, 'triangle', 330 * v, t, 0.24, 0.34, { to: 220 * v, a: 0.02, flt: ['lowpass', 900, 0.7] }); },
    trombone: function (m, d, t) {
      [[233, 0, 0.28], [220, 0.3, 0.28], [208, 0.6, 0.28], [196, 0.9, 0.95]].forEach(function (n, i) {
        tone(m, d, 'sawtooth', n[0], t + n[1], n[2], 0.3, { to: n[0] * (i === 3 ? 0.82 : 0.97), a: 0.04, hold: n[2] * 0.5,
          flt: ['lowpass', 1000, 1.2], vib: i === 3 ? [5.5, 5] : null });
      });
    },
    fanfare: function (m, d, t) {
      [523, 698, 880].forEach(function (f, i) { brass(m, d, f, t + i * 0.11, 0.17, 0.2); });
      [698, 880, 1047, 1397].forEach(function (f) { brass(m, d, f, t + 0.34, 0.95, 0.13); });
      sparkle(m, d, t + 0.36, 6, 0.6);
    },
    win: function (m, d, t) {
      [523, 698, 880, 1047].forEach(function (f, i) { brass(m, d, f, t + i * 0.12, 0.18, 0.2); });
      brass(m, d, 1397, t + 0.48, 0.55, 0.22);
      [[1.1, 0.36, [466, 587, 698, 932], 117], [1.5, 0.36, [523, 659, 784, 1047], 131], [1.9, 1.7, [698, 880, 1047, 1397, 1760], 87]].forEach(function (c) {   // IV, V, I
        c[2].forEach(function (f) { brass(m, d, f, t + c[0], c[1], 0.11); });
        tone(m, d, 'triangle', c[3], t + c[0], c[1], 0.2, { a: 0.01, hold: c[1] * 0.4 });
        tone(m, d, 'sine', 150, t + c[0], 0.2, 0.25, { to: 52, glide: 0.1 });
      });
      hiss(m, d, 'highpass', 6000, t + 1.9, 1.3, 0.1, { a: 0.01 });
      sparkle(m, d, t + 1.95, 14, 1.4);
    },
    chaching: function (m, d, t) {
      hiss(m, d, 'highpass', 3500, t, 0.06, 0.16);
      tone(m, d, 'triangle', 190, t, 0.06, 0.3);
      hiss(m, d, 'bandpass', 2500, t + 0.07, 0.05, 0.3, { q: 3 });
      bell(m, d, t + 0.13, 2093, 0.7, 0.2);
      bell(m, d, t + 0.13, 2794, 0.8, 0.16);
      sparkle(m, d, t + 0.22, 6, 0.4);
    },
    jingle: function (m, d, t) {
      [523, 587, 698, 784, 880].forEach(function (f, i) { pluck(m, d, f, t + i * 0.09, 0.22, 0.22); });
      pluck(m, d, 1047, t + 0.45, 0.6, 0.26);
      sparkle(m, d, t + 0.5, 4, 0.4, 0.04);
    },
    chime: function (m, d, t) {
      bell(m, d, t, 1047, 1.4, 0.22);
      bell(m, d, t + 0.24, 880, 1.5, 0.22);
      bell(m, d, t + 0.48, 698, 1.9, 0.26);
      tone(m, d, 'sine', 174.6, t + 0.48, 1.6, 0.14, { a: 0.1 });
    },
    thunder: function (m, d, t) {
      hiss(m, d, 'bandpass', 1300, t, 0.2, 0.2, { q: 0.6 });
      hiss(m, d, 'bandpass', 420, t + 0.05, 1.9, 0.4, { to: 170, q: 0.6, a: 0.05 });              // the roll a small speaker can still play
      hiss(m, d, 'lowpass', 260, t + 0.03, 2.6, 2.2, { to: 70, a: 0.06 });
      hiss(m, d, 'lowpass', 180, t + 0.5, 2.3, 1.6, { to: 60, a: 0.2 });
      hiss(m, d, 'lowpass', 140, t + 1.1, 2.4, 1.2, { to: 50, a: 0.3 });
    },
    spend: function (m, d, t, v) {
      tone(m, d, 'sine', 784 * v, t, 0.08, 0.18);
      tone(m, d, 'sine', 587 * v, t + 0.07, 0.14, 0.18);
      hiss(m, d, 'highpass', 5000, t, 0.05, 0.04);
    },
    blip: function (m, d, t, v, o) {
      if (o.kind === 'bad') tone(m, d, 'sine', 520 * v, t, 0.14, 0.2, { to: 430 * v });
      else tone(m, d, 'sine', 698 * v, t, 0.1, 0.2, { to: 880 * v });
      if (o.kind === 'good') tone(m, d, 'sine', 1047 * v, t + 0.08, 0.14, 0.16);
    },
    welcome: function (m, d, t, v) {                    // a new regular: warm two-note chime, a fourth up
      bell(m, d, t, 784 * v, 0.9, 0.2);
      bell(m, d, t + 0.14, 1047 * v, 1.3, 0.24);
      tone(m, d, 'triangle', 392 * v, t, 0.5, 0.1, { a: 0.02 });
      tone(m, d, 'triangle', 523 * v, t + 0.14, 0.8, 0.1, { a: 0.02 });
    },
    streak: function (m, d, t, v, o) {                  // rising arpeggio; the top note climbs with the streak
      var n = clamp(Math.floor(o.streak) || 1, 1, 20), top = Math.min(11, 3 + n), i, j, f;
      for (i = 0; i < 4; i++) {
        j = top - 3 + i; f = mtof(KEY + 12 + 12 * Math.floor(j / 5) + PENTA[j % 5]) * v;
        pluck(m, d, f, t + i * 0.065, i === 3 ? 0.6 : 0.2, i === 3 ? 0.24 : 0.18);
      }
      bell(m, d, t + 0.195, f * 2, 0.5, 0.06);
      if (n === 5 || n === 10 || n === 20) sparkle(m, d, t + 0.25, n >= 10 ? 8 : 5, 0.5);
    },
    crack: function (m, d, t, v) {                      // a streak broke: short descending blip with a snap
      tone(m, d, 'triangle', 660 * v, t, 0.09, 0.26, { to: 560 * v });
      tone(m, d, 'triangle', 494 * v, t + 0.09, 0.22, 0.26, { to: 370 * v });
      hiss(m, d, 'bandpass', 2600, t + 0.085, 0.04, 0.16, { q: 2.5 });
    },
    shield: function (m, d, t, v) {                     // the Streak Shield saved it: bright ping
      bell(m, d, t, 1760 * v, 0.8, 0.2, METAL);
      tone(m, d, 'sine', 2637 * v, t + 0.04, 0.5, 0.07, { vib: [7, 14] });
      hiss(m, d, 'highpass', 6000, t, 0.25, 0.05, { a: 0.01 });
    },
    farewell: function (m, d, t, v) {                   // a regular stopped coming: soft low tone
      tone(m, d, 'sine', 247 * v, t, 0.9, 0.22, { to: 196 * v, a: 0.08 });
      tone(m, d, 'triangle', 123.5 * v, t, 0.9, 0.08, { a: 0.1 });
    },
    loyal: function (m, d, t, v) {                      // loyalty bonus: a brighter, sparklier coin than a sale
      var f = 1175 * v;
      tone(m, d, 'triangle', f, t, 0.07, 0.18);
      tone(m, d, 'triangle', f * 1.498, t + 0.06, 0.35, 0.2);
      tone(m, d, 'sine', f * 2.997, t + 0.06, 0.2, 0.05);
      sparkle(m, d, t + 0.1, 4, 0.25, 0.04);
    },
    powerup: function (m, d, t, v) {                    // a boost switched on: quick upward sweep
      tone(m, d, 'square', 220 * v, t, 0.28, 0.1, { to: 1320 * v, glide: 0.24, flt: ['lowpass', 2400, 1] });
      tone(m, d, 'sine', 440 * v, t, 0.3, 0.16, { to: 1760 * v, glide: 0.26 });
      hiss(m, d, 'bandpass', 600, t, 0.3, 0.1, { to: 5000, q: 1.5, a: 0.1 });
      tone(m, d, 'sine', 1760 * v, t + 0.27, 0.25, 0.12);
    },
    // Dex the Dealer setting up his stall
    dexroll: function (m, d, t, v) {                    // wheels rumbling over the slabs, slowing down, and a little whistled tune
      var i, at, f, W = [[0.3, 84, 0.11], [0.43, 81, 0.11], [0.56, 84, 0.11], [0.69, 89, 0.3]];
      hiss(m, d, 'lowpass', 230, t, 1.35, 0.55, { to: 110, a: 0.15, hold: 0.6 });
      hiss(m, d, 'bandpass', 650, t, 1.2, 0.05, { q: 1.4, a: 0.15, hold: 0.5 });
      for (i = 0, at = t + 0.08; i < 6; i++, at += 0.13 + i * 0.035) tone(m, d, 'triangle', (150 + rnd() * 30) * v, at, 0.06, 0.15 * (1 - i / 9), { to: 70, a: 0.003 });
      for (i = 0; i < W.length; i++) { f = mtof(W[i][1]) * v; tone(m, d, 'sine', f, t + W[i][0], W[i][2], 0.1, { a: 0.025, hold: W[i][2] * 0.4, vib: [6, f * 0.012] }); }
    },
    brake: function (m, d, t, v, o) {                   // a heel on the wheel brake: clunk and a metal click
      if (o.kind === 'car') {                           // a car pulling up: a short chirp from the tyres, then the body settles
        tone(m, d, 'sine', 980 * v, t, 0.16, 0.1, { to: 760 * v, a: 0.02, vib: [38, 30] });
        tone(m, d, 'sine', 110 * v, t + 0.14, 0.16, 0.3, { to: 62, glide: 0.1, a: 0.006 });
        return;
      }
      tone(m, d, 'sine', 150 * v, t, 0.16, 0.45, { to: 55, glide: 0.1, a: 0.003 });
      hiss(m, d, 'bandpass', 1800 * v, t, 0.05, 0.3, { q: 4 });
      tone(m, d, 'square', 2200 * v, t + 0.01, 0.02, 0.05, { a: 0.001 });
    },
    latch: function (m, d, t, v) {                      // the clasp clacks open, the lid creaks up
      hiss(m, d, 'bandpass', 2600 * v, t, 0.025, 0.45, { q: 5 });
      hiss(m, d, 'bandpass', 3400 * v, t + 0.06, 0.02, 0.35, { q: 5 });
      tone(m, d, 'sawtooth', 170 * v, t + 0.08, 0.34, 0.08, { to: 260 * v, a: 0.04, flt: ['bandpass', 700, 5], vib: [22, 14] });
    },
    plink: function (m, d, t, v, o) {                   // a bottle pops up; each one a step higher
      var f = mtof(KEY + 24 + [0, 2, 4, 7, 9, 12, 14][clamp(o.i | 0, 0, 6)]) * v;
      tone(m, d, 'sine', f * 0.5, t, 0.06, 0.16, { to: f, glide: 0.05 });
      pluck(m, d, f, t + 0.03, 0.22, 0.17);
      tone(m, d, 'sine', f * 3, t + 0.03, 0.1, 0.03);
    },
    neon: function (m, d, t, v) {                       // the pole goes up with a chain rattle, the sign thunks in, the neon buzzes on: ding
      for (var i = 0; i < 7; i++) tone(m, d, 'sine', 2600 + rnd() * 2600, t + i * 0.035 + rnd() * 0.01, 0.025, 0.045, { a: 0.002 });
      tone(m, d, 'sine', 130 * v, t + 0.3, 0.16, 0.38, { to: 70, glide: 0.1, a: 0.003 });
      hiss(m, d, 'lowpass', 700, t + 0.3, 0.07, 0.25);
      tone(m, d, 'sawtooth', 118, t + 0.6, 0.18, 0.06, { flt: ['bandpass', 1400, 3], a: 0.005, hold: 0.12 });
      bell(m, d, t + 0.82, 1568 * v, 0.5, 0.14);
    },
    tada: function (m, d, t, v) {                       // ta-da!
      pluck(m, d, 698 * v, t, 0.14, 0.2);
      pluck(m, d, 880 * v, t + 0.07, 0.14, 0.2);
      [1047, 1397, 1760].forEach(function (f) { pluck(m, d, f * v, t + 0.16, 0.55, 0.14); });
      brass(m, d, 698 * v, t + 0.16, 0.32, 0.08);
      sparkle(m, d, t + 0.22, 4, 0.3, 0.04);
    },
    rolloff: function (m, d, t, v) {                    // packs away (the lid shuts), then the wheels rumble off into the distance
      hiss(m, d, 'bandpass', 900, t + 0.05, 0.22, 0.1, { to: 2400, q: 1, a: 0.05 });
      hiss(m, d, 'bandpass', 2400 * v, t + 0.84, 0.03, 0.4, { q: 5 });
      tone(m, d, 'sine', 120, t + 0.84, 0.12, 0.3, { to: 60, glide: 0.08 });
      hiss(m, d, 'lowpass', 220, t + 1.02, 1.3, 0.5, { to: 90, a: 0.12 });
      for (var i = 0, at = t + 1.08; i < 6; i++, at += Math.max(0.06, 0.2 - i * 0.03)) tone(m, d, 'triangle', (150 + rnd() * 30) * v, at, 0.06, 0.14 * (1 - i / 7), { to: 70, a: 0.003 });
    }
  };
  // food truck, customising, Mom's groceries
  SFX.groceries = function (m, d, t, v) {               // "Mom got groceries!": a bouncy shopping-bag jingle that lands on a bright chord
    [[72, 0], [76, 0.1], [79, 0.2], [84, 0.3], [79, 0.45], [84, 0.55]].forEach(function (n) { pluck(m, d, mtof(n[0] - 7) * v, t + n[1], 0.2, 0.2); });
    [65, 69, 72, 77].forEach(function (n) { brass(m, d, mtof(n) * v, t + 0.7, 0.6, 0.08); });
    bell(m, d, t + 0.7, mtof(89) * v, 0.6, 0.1);
    sparkle(m, d, t + 0.75, 6, 0.5, 0.045);
  };
  SFX.mom = function (m, d, t, v) {                     // a little car: beep beep
    [0, 0.2].forEach(function (at) {
      tone(m, d, 'square', 494 * v, t + at, 0.13, 0.09, { a: 0.008, hold: 0.07, flt: ['lowpass', 1800, 1] });
      tone(m, d, 'square', 622 * v, t + at, 0.13, 0.07, { a: 0.008, hold: 0.07, flt: ['lowpass', 1800, 1] });
    });
  };
  SFX.horn = function (m, d, t, v) {                    // the truck: a deep two-tone honk
    [[0, 0.16], [0.24, 0.42]].forEach(function (h) {
      tone(m, d, 'sawtooth', 233 * v, t + h[0], h[1], 0.12, { a: 0.015, hold: h[1] * 0.6, flt: ['lowpass', 1100, 1.2] });
      tone(m, d, 'sawtooth', 294 * v, t + h[0], h[1], 0.1, { a: 0.015, hold: h[1] * 0.6, flt: ['lowpass', 1100, 1.2] });
    });
  };
  SFX.travel = function (m, d, t, v) {                  // engine turns over, revs up, pulls away
    tone(m, d, 'sawtooth', 55 * v, t, 1.2, 0.2, { to: 150 * v, glide: 0.55, a: 0.05, hold: 0.4, flt: ['lowpass', 600, 2] });
    tone(m, d, 'square', 28 * v, t, 1.2, 0.12, { to: 75 * v, glide: 0.55, a: 0.05, hold: 0.4, flt: ['lowpass', 300, 1] });
    hiss(m, d, 'lowpass', 300, t, 1.3, 0.3, { to: 140, a: 0.1, hold: 0.5 });
  };
  SFX.truckbuy = function (m, d, t, v) { SFX.fanfare(m, d, t, v); SFX.horn(m, d, t + 1.05, v); };
  SFX.paint = function (m, d, t, v) {                   // two quick shakes of a spray can, then the spray
    tone(m, d, 'triangle', 1900 * v, t, 0.03, 0.08, { a: 0.002 });
    tone(m, d, 'triangle', 2300 * v, t + 0.08, 0.03, 0.08, { a: 0.002 });
    hiss(m, d, 'bandpass', 2600, t + 0.16, 0.42, 0.5, { to: 3400, q: 0.9, a: 0.04, hold: 0.2 });   // a soft "pssh", not a hiss
    tone(m, d, 'sine', 520 * v, t + 0.5, 0.08, 0.1, { to: 780 * v });
  };
  SFX.equip = function (m, d, t, v) {                   // it snaps into place: pop and a bright pluck
    tone(m, d, 'sine', 300 * v, t, 0.1, 0.3, { to: 900 * v, glide: 0.06 });
    pluck(m, d, 1047 * v, t + 0.05, 0.2, 0.14);
  };
  SFX.rent = function (m, d, t, v) {                    // a soft coin going out: two falling tings
    bell(m, d, t, 1568 * v, 0.25, 0.08, TING);
    bell(m, d, t + 0.09, 1175 * v, 0.3, 0.06, TING);
  };
  /* The perfect squeeze: a juicy pop, a squirt and a chime that runs up the F pentatonic, a step higher for every
     perfect in a row. A good one is a soft pop; a miss a little dud. */
  SFX.perfect = function (m, d, t, v, o) {
    var c = clamp(Math.floor(o.combo) || 0, 0, 9), base = KEY + 31 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][c], i;
    hiss(m, d, 'bandpass', 900 * v, t, 0.13, 0.75, { to: 3600 * v, q: 3, a: 0.004 });
    tone(m, d, 'sine', 260 * v, t, 0.12, 0.42, { to: 1150 * v, glide: 0.055 });
    tone(m, d, 'triangle', 520 * v, t + 0.01, 0.07, 0.12, { to: 1600 * v });
    for (i = 0; i < 4; i++) bell(m, d, t + 0.07 + i * 0.055, mtof(base + [0, 4, 7, 12][i]) * v, i === 3 ? 0.75 : 0.32, i === 3 ? 0.15 : 0.1);
    sparkle(m, d, t + 0.2, 3 + Math.min(c, 5), 0.35, 0.04);
  };
  SFX.nice = function (m, d, t, v) {
    tone(m, d, 'sine', 330 * v, t, 0.1, 0.3, { to: 760 * v, glide: 0.05 });
    bell(m, d, t + 0.05, 1319 * v, 0.3, 0.08, TING);
  };
  SFX.nope = function (m, d, t, v) {
    tone(m, d, 'sine', 240 * v, t, 0.12, 0.22, { to: 150 * v, glide: 0.1 });
    hiss(m, d, 'lowpass', 700, t, 0.08, 0.12);
  };
  SFX.franchise = function (m, d, t) {                  // a short brassy fanfare: ta-ta-ta-DAA, with a drum under the chord
    [523, 698, 880].forEach(function (f, i) { brass(m, d, f, t + i * 0.1, 0.14, 0.22); });
    [698, 880, 1047, 1397].forEach(function (f) { brass(m, d, f, t + 0.32, 1.05, 0.13); });
    tone(m, d, 'triangle', 87, t + 0.32, 1, 0.24, { a: 0.01, hold: 0.4 });
    tone(m, d, 'sine', 160, t + 0.32, 0.25, 0.3, { to: 50, glide: 0.12 });
    hiss(m, d, 'highpass', 5500, t + 0.3, 0.9, 0.09, { a: 0.02 });
    sparkle(m, d, t + 0.4, 8, 0.8);
  };
  SFX.perk = function (m, d, t, v) {                    // a cash-register sparkle: the drawer, the bell, a fizz of glints
    hiss(m, d, 'highpass', 3800, t, 0.05, 0.14);
    tone(m, d, 'triangle', 210 * v, t, 0.05, 0.25);
    hiss(m, d, 'bandpass', 2600, t + 0.06, 0.05, 0.28, { q: 3 });
    bell(m, d, t + 0.11, 2093 * v, 0.6, 0.18);
    bell(m, d, t + 0.17, 2637 * v, 0.7, 0.15);
    tone(m, d, 'sine', 1047 * v, t + 0.12, 0.3, 0.08, { to: 2093 * v, glide: 0.25 });
    sparkle(m, d, t + 0.2, 7, 0.5, 0.045);
  };
  SFX.chapter = function (m, d, t) {                    // a curtain of harp running up two octaves, then a bell chord with shimmer
    [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24].forEach(function (s, i) { pluck(m, d, mtof(KEY + 12 + s), t + i * 0.045, 0.5, 0.13); });
    [[KEY + 36, 0.2], [KEY + 40, 0.16], [KEY + 43, 0.14], [KEY + 48, 0.12]].forEach(function (b) { bell(m, d, t + 0.52, mtof(b[0]), 1.6, b[1]); });
    tone(m, d, 'sine', mtof(KEY), t + 0.52, 1.6, 0.14, { a: 0.08 });
    hiss(m, d, 'highpass', 6500, t + 0.45, 1.3, 0.08, { a: 0.1 });
    sparkle(m, d, t + 0.55, 12, 1.2);
  };
  SFX.legend = function (m, d, t) {                     // the crowning fanfare: a bigger call, IV - V - I in the brass, bells ringing out
    [523, 698, 880, 1047, 1397].forEach(function (f, i) { brass(m, d, f, t + i * 0.1, 0.16, 0.2); });
    [[0.62, 0.34, [466, 587, 698, 932], 117], [0.98, 0.34, [523, 659, 784, 1047], 131], [1.34, 2, [698, 880, 1047, 1397, 1760], 87]].forEach(function (c) {
      c[2].forEach(function (f) { brass(m, d, f, t + c[0], c[1], 0.11); });
      tone(m, d, 'triangle', c[3], t + c[0], c[1], 0.22, { a: 0.01, hold: c[1] * 0.4 });
      tone(m, d, 'sine', 160, t + c[0], 0.22, 0.3, { to: 50, glide: 0.1 });
    });
    [1397, 1760, 2093, 2794].forEach(function (f, i) { bell(m, d, t + 1.4 + i * 0.12, f, 1.4, 0.1, METAL); });
    hiss(m, d, 'highpass', 6000, t + 1.34, 1.6, 0.11, { a: 0.02 });
    sparkle(m, d, t + 1.4, 18, 1.8);
  };
  /* The Golden Bell Parade */
  SFX.whistle = function (m, d, t, v) {                 // a referee's pea whistle: a short blast, then a long one
    [[0, 0.16], [0.24, 0.5]].forEach(function (b) {
      tone(m, d, 'sine', 2650 * v, t + b[0], b[1], 0.13, { a: 0.012, hold: b[1] * 0.7, vib: [31, 150] });
      tone(m, d, 'sine', 5300 * v, t + b[0], b[1], 0.015, { a: 0.012, hold: b[1] * 0.7, vib: [31, 300] });
      hiss(m, d, 'bandpass', 2700 * v, t + b[0], b[1], 0.1, { q: 4, a: 0.01, hold: b[1] * 0.6 });
    });
  };
  function snare(m, d, t, g) { hiss(m, d, 'bandpass', 1900, t, 0.09, g, { q: 1.2 }); tone(m, d, 'triangle', 330, t, 0.04, g * 0.4, { to: 200 }); }
  SFX.goldbell = function (m, d, t, v) {               // the bell turns gold: a shimmering run up to a bright double strike
    [0, 4, 7, 12, 16].forEach(function (k, i) { bell(m, d, t + i * 0.07, mtof(KEY + 24 + k) * v, 0.6, 0.09); });
    for (var i = 0; i < 2; i++) bell(m, d, t + 0.4 + i * 0.16, 1760 * v, 1.2, 0.2, METAL);
    sparkle(m, d, t + 0.3, 10, 0.9, 0.05);
  };
  SFX.parade = function (m, d, t, v) {                 // the drum major's whistle, a drum roll, and the band strikes up
    SFX.whistle(m, d, t, v);
    for (var i = 0; i < 14; i++) snare(m, d, t + 0.62 + i * 0.045, 0.1 + i * 0.012);
    [[523, 0], [523, 0.14], [523, 0.28], [698, 0.42]].forEach(function (n) { brass(m, d, n[0] * v, t + 1.3 + n[1], 0.14, 0.2); });
    [698, 880, 1047].forEach(function (f) { brass(m, d, f * v, t + 1.86, 0.9, 0.13); });
    tone(m, d, 'sine', 150, t + 1.86, 0.3, 0.4, { to: 50, glide: 0.12 });
    sparkle(m, d, t + 1.9, 8, 0.7);
  };
  SFX.cheer = function (m, d, t, v) {                  // a group got its cups: a happy crowd and a couple of whoops
    for (var i = 0; i < 4; i++) hiss(m, d, 'bandpass', (900 + 500 * rnd()) * v, t + i * 0.05, 0.55, 0.16, { to: (1400 + 600 * rnd()) * v, q: 2.2, a: 0.06 });
    tone(m, d, 'sine', 620 * v, t + 0.08, 0.3, 0.09, { to: 1240 * v, glide: 0.22, a: 0.02 });
    tone(m, d, 'sine', 720 * v, t + 0.22, 0.34, 0.07, { to: 1500 * v, glide: 0.25, a: 0.02 });
    SFX.coin(m, d, t + 0.05, v, NONE);
  };
  SFX.megaphone = function (m, d, t, v) {              // through the brass megaphone: "hey!" twice, bouncing down the street
    [0, 0.26].forEach(function (o, i) {
      tone(m, d, 'sawtooth', (i ? 330 : 294) * v, t + o, 0.2, 0.42, { to: (i ? 262 : 247) * v, a: 0.01, hold: 0.08, flt: ['bandpass', 1300, 2.6], vib: [28, 9] });
      hiss(m, d, 'bandpass', 2400, t + o, 0.08, 0.12, { q: 2 });
    });
    bell(m, d, t + 0.5, 1397 * v, 0.7, 0.12, METAL);
  };
  SFX.windchime = function (m, d, t, v) {              // the sweet wind chime: a tumble of glassy notes
    for (var i = 0; i < 9; i++) bell(m, d, t + i * 0.09 + rnd() * 0.05, mtof(KEY + 31 + PENTA[Math.floor(rnd() * 5)] + 12 * Math.floor(rnd() * 2)) * v, 0.9, 0.07, TING);
    hiss(m, d, 'highpass', 7000, t, 0.9, 0.04, { a: 0.2 });
  };
  SFX.rainbow = function (m, d, t, v) {                // the clouds part: a harp sweep two octaves up the scale
    for (var i = 0; i < 15; i++) pluck(m, d, mtof(KEY + 12 + MAJOR[i % 7] + 12 * Math.floor(i / 7)) * v, t + i * 0.045, 0.5, 0.12);
    bell(m, d, t + 0.7, 2093 * v, 1.2, 0.1);
    hiss(m, d, 'highpass', 5000, t + 0.1, 1.2, 0.05, { a: 0.4 });
  };
  SFX.friendly = function (m, d, t, v) {               // friends on their way: a warm major chord, then two heart pops
    [0, 4, 7, 12].forEach(function (k, i) { pluck(m, d, mtof(KEY + 12 + k) * v, t + i * 0.06, 0.8, 0.14); });
    tone(m, d, 'sine', 420 * v, t + 0.35, 0.09, 0.22, { to: 860 * v, glide: 0.05 });
    tone(m, d, 'sine', 520 * v, t + 0.5, 0.09, 0.22, { to: 1060 * v, glide: 0.05 });
  };
  SFX.golden = function (m, d, t, v) {                 // the golden clapper: a rich gold chord and a shower of glitter
    [1047, 1319, 1568, 2093].forEach(function (f, i) { bell(m, d, t + i * 0.05, f * v, 1.5, 0.11); });
    hiss(m, d, 'highpass', 6000, t + 0.05, 1.3, 0.08, { a: 0.03 });
    sparkle(m, d, t + 0.1, 16, 1.3);
  };
  SFX.ringend = function (m, d, t, v) { bell(m, d, t, 1319 * v, 0.5, 0.1, TING); bell(m, d, t + 0.13, 988 * v, 0.7, 0.1, TING); };
  SFX.itemget = function (m, d, t, v, o) {             // a limited item: a little reveal, brighter for the rarer ones
    var k = clamp(o.tier | 0, 0, 3);
    [0, 4, 7, 12, 16].slice(0, 3 + Math.min(2, k)).forEach(function (n, i) { pluck(m, d, mtof(KEY + 24 + n + k * 2) * v, t + i * 0.07, 0.4, 0.16); });
    bell(m, d, t + 0.36, mtof(KEY + 43 + k * 2) * v, 1, 0.12);
    sparkle(m, d, t + 0.4, 4 + k * 3, 0.6);
  };
  SFX.swap = function (m, d, t, v) { hiss(m, d, 'bandpass', 600 * v, t, 0.26, 0.4, { to: 2600 * v, q: 0.9, a: 0.1 }); SFX.pop(m, d, t + 0.24, v * 1.2); };
  SFX.exchange = function (m, d, t, v) {               // the item flies into the bell, and it rings
    hiss(m, d, 'bandpass', 500 * v, t, 0.4, 0.4, { to: 3000 * v, q: 0.9, a: 0.25 });
    SFX.bell(m, d, t + 0.42);
    sparkle(m, d, t + 0.5, 5, 0.4);
  };
  /* The interface, the counter and the customers' moods */
  SFX.tab = function (m, d, t, v) {                     // a tab or a chip: a soft wooden tock, rounder than a button's click
    tone(m, d, 'sine', 520 * v, t, 0.06, 0.3, { to: 390 * v, a: 0.003 });
    tone(m, d, 'triangle', 1040 * v, t, 0.03, 0.08, { a: 0.002 });
  };
  SFX.clink = function (m, d, t, v) {                   // the last coin of a reward drops into the cash pill
    bell(m, d, t, 2093 * v, 0.3, 0.16, TING);
    bell(m, d, t + 0.05, 2637 * v, 0.45, 0.14, TING);
    tone(m, d, 'sine', 300 * v, t, 0.05, 0.12, { to: 180 * v });
  };
  SFX.ice = function (m, d, t, v, o) {                  // cubes dropping into the cup: a clink for each, up to three
    for (var i = 0, n = clamp(o.n | 0 || 2, 1, 3); i < n; i++) bell(m, d, t + i * 0.055 + rnd() * 0.02, (2900 + 900 * rnd()) * v, 0.12, 0.09, TING);
    tone(m, d, 'sine', 420 * v, t + 0.02, 0.04, 0.08, { to: 300 * v });
  };
  SFX.serve = function (m, d, t, v) {                   // the cup set down on the counter
    tone(m, d, 'sine', 210 * v, t, 0.07, 0.3, { to: 140 * v, a: 0.003 });
    tone(m, d, 'triangle', 640 * v, t, 0.03, 0.07, { a: 0.002 });
  };
  SFX.yum = function (m, d, t, v) {                     // delighted: "mm-mm!", two hummed notes going up and a glint
    tone(m, d, 'triangle', 392 * v, t, 0.13, 0.2, { to: 440 * v, a: 0.02, hold: 0.05, flt: ['lowpass', 1400, 0.7] });
    tone(m, d, 'triangle', 523 * v, t + 0.15, 0.24, 0.22, { to: 660 * v, glide: 0.16, a: 0.02, hold: 0.08, flt: ['lowpass', 1600, 0.7] });
    tone(m, d, 'sine', 2093 * v, t + 0.3, 0.14, 0.05);
  };
  SFX.sour = function (m, d, t, v) {                    // too sour: a pucker that squeaks up, then a shudder
    tone(m, d, 'sine', 700 * v, t, 0.12, 0.2, { to: 1500 * v, glide: 0.1, a: 0.01 });
    tone(m, d, 'triangle', 520 * v, t + 0.13, 0.22, 0.16, { to: 430 * v, a: 0.01, vib: [24, 40] });
  };
  SFX.pricey = function (m, d, t, v) {                  // too dear: a low whistle sliding down, "phew"
    tone(m, d, 'sine', 1250 * v, t, 0.32, 0.16, { to: 620 * v, glide: 0.3, a: 0.03, hold: 0.06, vib: [6, 10] });
    hiss(m, d, 'bandpass', 1500 * v, t, 0.3, 0.05, { to: 800 * v, q: 3, a: 0.03 });
  };
  SFX.sigh = function (m, d, t, v) {                    // tired of waiting: two ticks of a clock and a breathy sigh
    tone(m, d, 'sine', 1500 * v, t, 0.03, 0.12, { a: 0.002 });
    tone(m, d, 'sine', 1150 * v, t + 0.13, 0.03, 0.12, { a: 0.002 });
    hiss(m, d, 'bandpass', 900 * v, t + 0.26, 0.4, 0.14, { to: 450 * v, q: 1.6, a: 0.08 });
  };
  SFX.aww = function (m, d, t, v) {                     // nothing left for them: "aww", two soft notes falling
    tone(m, d, 'triangle', 440 * v, t, 0.16, 0.22, { to: 415 * v, a: 0.03, hold: 0.06, flt: ['lowpass', 1200, 0.7] });
    tone(m, d, 'triangle', 330 * v, t + 0.17, 0.3, 0.22, { to: 277 * v, a: 0.03, hold: 0.08, flt: ['lowpass', 1000, 0.7] });
  };
  SFX.hi = function (m, d, t, v) {                      // a regular walks in: a soft two-note hello
    pluck(m, d, 784 * v, t, 0.14, 0.12);
    pluck(m, d, 988 * v, t + 0.1, 0.24, 0.12);
  };
  SFX.news = function (m, d, t, v) {                    // something is going on in town: a little marimba "did you hear?"
    [[77, 0], [81, 0.09], [84, 0.18], [81, 0.3], [89, 0.39]].forEach(function (n) { pluck(m, d, mtof(n[0]) * v, t + n[1], 0.2, 0.16); });
  };
  SFX.ready = function (m, d, t, v) {                   // something big is ready (the franchise offer): three bright steps and a glint
    [0, 7, 12].forEach(function (k, i) { bell(m, d, t + i * 0.09, mtof(KEY + 24 + k) * v, 0.5, 0.14); });
    sparkle(m, d, t + 0.25, 5, 0.4, 0.04);
  };
  SFX.meter = function (m, d, t, v) {                   // the squeeze meter pops up: get ready
    tone(m, d, 'sine', 440 * v, t, 0.07, 0.16, { to: 660 * v });
    tone(m, d, 'sine', 660 * v, t + 0.07, 0.09, 0.16, { to: 990 * v });
  };
  SFX.gust = function (m, d, t, v) {                    // the weather turns: a gust through the trees
    hiss(m, d, 'bandpass', 420 * v, t, 1.3, 0.3, { to: 900 * v, q: 0.8, a: 0.5 });
    hiss(m, d, 'bandpass', 1400 * v, t + 0.2, 0.9, 0.05, { to: 2200 * v, q: 1.2, a: 0.4 });
  };
  SFX.door = function (m, d, t, v) {                    // a car door shutting: a soft thump and the latch
    tone(m, d, 'sine', 120 * v, t, 0.14, 0.5, { to: 58, glide: 0.09, a: 0.004 });
    hiss(m, d, 'lowpass', 500, t, 0.07, 0.3);
    hiss(m, d, 'bandpass', 2200 * v, t + 0.015, 0.02, 0.1, { q: 4 });
  };
  var LEVEL = { latch: 3, tada: 0.8, neon: 0.85, welcome: 0.7, farewell: 0.6, pour: 0.7, error: 0.6, bell: 0.6, ding: 0.85, trombone: 0.62, fanfare: 0.7, win: 0.7, chaching: 0.9, chime: 0.75, thunder: 0.75, grumble: 0.8, low: 0.75 };                                                                  // per-effect trim, tuned from the offline loudness table
  var VAR = { plink: 0, tada: 0, neon: 0.02, streak: 0, welcome: 0.02, trombone: 0, fanfare: 0, win: 0, chaching: 0, jingle: 0, chime: 0, bell: 0, thunder: 0, coin: 0.02, tally: 0.02, pop: 0.14, hm: 0.16, grumble: 0.14 };   // random pitch spread (default 0.05)
  var GAP = { tick: 0.03, tally: 0.035, pop: 0.09, hm: 0.7, grumble: 0.35, chirp: 0.8, low: 0.8, coin: 0.06, tip: 0.07, ting: 0.1, squish: 0.07, blip: 0.2, whoosh: 0.15, pour: 0.12, spend: 0.15, thunder: 2, welcome: 0.3, streak: 0.15, crack: 0.25, shield: 0.3, farewell: 0.6, loyal: 0.08, powerup: 0.25 };   // min seconds between repeats (default 0.04)
  var ECHO = { tada: 1, neon: 1, welcome: 1, streak: 1, shield: 1, bell: 1, chime: 1, fanfare: 1, win: 1, ding: 1, chaching: 1, jingle: 1, tip: 1, ting: 1 };
  var DUCK = { whistle: 0.6, tada: 0.6, fanfare: 1.3, win: 3.4, jingle: 0.9, chime: 1.1, trombone: 1.5, chaching: 0.5 };   // seconds the music steps back
  LEVEL.groceries = 0.8; LEVEL.truckbuy = 0.7; LEVEL.travel = 0.6; LEVEL.paint = 0.45; LEVEL.horn = 0.85; LEVEL.rent = 1.6;   // paint is frequent and rent routine: kept under the coin
  VAR.groceries = 0; VAR.truckbuy = 0; VAR.horn = 0.02; VAR.mom = 0.02;
  GAP.paint = 0.25; GAP.equip = 0.08; GAP.rent = 0.2; GAP.mom = 1; GAP.horn = 0.6; GAP.travel = 1;
  ECHO.groceries = 1; ECHO.horn = 1; ECHO.truckbuy = 1; ECHO.mom = 1;
  DUCK.groceries = 1.4; DUCK.truckbuy = 2.4;
  LEVEL.perfect = 1; LEVEL.nice = 0.9; LEVEL.franchise = 0.62; LEVEL.perk = 1.15; LEVEL.legend = 0.68; LEVEL.chapter = 0.75;   // from the offline loudness table: perfect just over a coin, the fanfares level with 'win'
  VAR.perfect = 0; VAR.franchise = 0; VAR.legend = 0; VAR.chapter = 0; VAR.perk = 0.02;
  GAP.perfect = 0.1; GAP.nice = 0.1; GAP.nope = 0.1; GAP.perk = 0.12; GAP.franchise = 1; GAP.legend = 2; GAP.chapter = 1;
  ECHO.perfect = 1; ECHO.franchise = 1; ECHO.perk = 1; ECHO.legend = 1; ECHO.chapter = 1;
  DUCK.franchise = 1.6; DUCK.legend = 3.6; DUCK.chapter = 2; DUCK.perk = 0.4;
  LEVEL.parade = 0.7; LEVEL.goldbell = 0.85; LEVEL.cheer = 0.8; LEVEL.megaphone = 1.3; LEVEL.golden = 0.8; LEVEL.rainbow = 0.75; LEVEL.exchange = 0.7;
  VAR.parade = 0; VAR.goldbell = 0; VAR.golden = 0; VAR.rainbow = 0; VAR.itemget = 0;
  GAP.cheer = 0.3; GAP.ringend = 0.3; GAP.itemget = 0.2; GAP.swap = 0.2; GAP.goldbell = 1; GAP.parade = 2;
  ECHO.goldbell = 1; ECHO.parade = 1; ECHO.megaphone = 1; ECHO.windchime = 1; ECHO.rainbow = 1; ECHO.golden = 1; ECHO.itemget = 1; ECHO.exchange = 1;
  DUCK.parade = 2.4; DUCK.goldbell = 0.8; DUCK.golden = 0.8; DUCK.rainbow = 0.8;

  LEVEL.click = 1.35; LEVEL.tab = 1.3; LEVEL.tick = 1.3; LEVEL.tally = 1.2; LEVEL.ice = 1.3; LEVEL.yum = 0.5; LEVEL.pricey = 0.7; LEVEL.sigh = 2.5; LEVEL.aww = 0.45; LEVEL.meter = 1.2;   // the interface a step under the street, the moods under the coin
  GAP.tab = 0.05; GAP.clink = 0.12; GAP.ice = 0.12; GAP.serve = 0.06; GAP.yum = 0.5; GAP.sour = 0.5; GAP.pricey = 0.7; GAP.sigh = 0.9; GAP.aww = 0.7; GAP.hi = 1.2;
  GAP.news = 1; GAP.ready = 1; GAP.meter = 0.3; GAP.gust = 3; GAP.door = 0.2; GAP.brake = 0.2;
  VAR.clink = 0.03; VAR.news = 0; VAR.ready = 0; VAR.yum = 0.1; VAR.sour = 0.1; VAR.pricey = 0.12; VAR.sigh = 0.1; VAR.aww = 0.12; VAR.hi = 0.08;
  ECHO.clink = 1; ECHO.news = 1; ECHO.ready = 1; ECHO.yum = 1; ECHO.hi = 1;
  DUCK.ready = 0.6;

  /** Build one effect at time t. Shared by play() and the offline tests.
   *  o.pan (-1..1, held inside +-0.45) or o.x (a world x: the screen's edges are +-0.35) places it; SEND[name] sends it to the room. */
  function fire(m, name, t, o, k) {
    var c = m.ctx, out = gn(c, (LEVEL[name] || 1) * (o.gain || 1) * (k || 1) * LV.fx), last = out, vr = VAR[name] == null ? 0.05 : VAR[name], s = SEND[name], p = o.pan, grp;
    if (s == null) s = ECHO[name] ? 0.2 : 0.06;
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
   * Ambience: looping beds built only while they are audible, plus
   * scheduled birds, calliope phrases, passing cars and far thunder.
   * ------------------------------------------------------------------ */
  var LAYER = {
    surf: function (m, out) {
      var c = m.ctx, n = nz(m), lp = bq(c, 'lowpass', 520, 0.4), sw = gn(c, 0.5), lfo = os(c, 'sine', 0.11);
      chain(n, lp, sw, out); chain(lfo, gn(c, 0.42), sw.gain); chain(lfo, gn(c, 330), lp.frequency);
      return [n, lfo];
    },
    city: function (m, out) {
      var c = m.ctx, n = nz(m), o1 = os(c, 'sawtooth', 55), o2 = os(c, 'sawtooth', 82.7), lp = bq(c, 'lowpass', 190, 0.5), dg = gn(c, 0.1), lfo = os(c, 'sine', 0.07);
      chain(n, bq(c, 'lowpass', 170, 0.5), out);
      o1.connect(lp); o2.connect(lp); chain(lp, dg, out); chain(lfo, gn(c, 0.05), dg.gain);
      return [n, o1, o2, lfo];
    },
    fair: function (m, out) {                           // crowd murmur; the calliope plays into the same gain
      var c = m.ctx, n = nz(m), mg = gn(c, 0.5), l1 = os(c, 'sine', 0.37), l2 = os(c, 'sine', 0.91);
      chain(n, bq(c, 'bandpass', 850, 0.5), mg, out); chain(l1, gn(c, 0.2), mg.gain); chain(l2, gn(c, 0.12), mg.gain);
      return [n, l1, l2];
    },
    rain: function (m, out) {
      var c = m.ctx, n = nz(m), n2 = nz(m);
      chain(n, bq(c, 'highpass', 900, 0.5), bq(c, 'lowpass', 4800, 0.5), out);
      chain(n2, bq(c, 'bandpass', 420, 0.8), gn(c, 0.5), out);
      return [n, n2];
    },
    wind: function (m, out) {                           // air moving: soft filtered noise that swells and thins in slow gusts
      var c = m.ctx, n = nz(m), bp = bq(c, 'bandpass', 520, 0.7), sw = gn(c, 0.55), l1 = os(c, 'sine', 0.13), l2 = os(c, 'sine', 0.057);
      chain(n, bp, sw, out); chain(l1, gn(c, 0.3), sw.gain); chain(l2, gn(c, 0.15), sw.gain); chain(l2, gn(c, 220), bp.frequency);
      return [n, l1, l2];
    },
    crickets: function (m, out) {
      var c = m.ctx, src = [];
      [[4300, 31, 1.7], [3750, 27, 1.15]].forEach(function (k) {
        var o = os(c, 'sine', k[0]), trill = gn(c, 0.5), pulse = gn(c, 0.5), l1 = os(c, 'sine', k[1]), l2 = os(c, 'sine', k[2]);
        chain(o, trill, pulse, out); chain(l1, gn(c, 0.5), trill.gain); chain(l2, gn(c, 0.5), pulse.gain);
        src.push(o, l1, l2);
      });
      return src;
    }
  };
  var AMBLV = { surf: 0.36, city: 0.25, fair: 0.1, rain: 0.11, wind: 0.34, crickets: 0.035 };

  function ambCreate(m) {
    var c = m.ctx, a = { m: m, lay: {}, tg: {}, bird: 0, call: 0, cal: null, car: 0, boom: 0, gull: 0, farT: 0, L: pan(c, -0.6), R: pan(c, 0.6), far: gn(c, 0.5) };
    a.L.connect(m.amb); a.R.connect(m.amb); a.far.connect(m.amb);
    return a;
  }
  /** T: { birds, surf, city, fair, rain, wind, crickets, storm, gulls, far } each 0..1, place = the location for the far-off sounds.
   *  snapTo = start at level (offline tests). */
  function ambSet(a, T, now, snapTo) {
    var k, l, v;
    a.tg = T;
    for (k in LAYER) {
      v = T[k] || 0; l = a.lay[k];
      if (v > 0.02 && !l) {
        l = a.lay[k] = { g: gn(a.m.ctx, snapTo ? v * AMBLV[k] : 0), off: 0 };
        l.g.connect(a.m.amb);
        l.src = LAYER[k](a.m, l.g);
        l.src.forEach(function (s) { s.start(now); });
      }
      if (!l) continue;
      l.g.gain.setTargetAtTime(v * AMBLV[k], now, 0.6);
      if (v > 0.02) l.off = 0;
      else if (!l.off) l.off = now;
      else if (now - l.off > 4) {                       // faded out a while ago: free the nodes
        l.src.forEach(function (s) { try { s.stop(); } catch (e) { /* already stopped */ } });
        l.g.disconnect();
        delete a.lay[k];
      }
    }
  }
  function bird(m, d, t, lv) {
    var kind = Math.floor(rnd() * 3), f = 2600 + rnd() * 1800, g = (0.05 + 0.06 * rnd()) * lv, i, n;
    if (kind === 0) for (i = 0, n = 2 + Math.floor(rnd() * 3); i < n; i++) tone(m, d, 'sine', f * 1.25, t + i * 0.13, 0.09, g, { to: f * 0.8, a: 0.01 });
    else if (kind === 1) for (i = 0, n = 5 + Math.floor(rnd() * 5); i < n; i++) tone(m, d, 'sine', f * (i & 1 ? 1.12 : 1), t + i * 0.055, 0.045, g * 0.8, { a: 0.008 });
    else {
      tone(m, d, 'sine', f, t, 0.14, g, { to: f * 1.3, a: 0.02 });
      tone(m, d, 'sine', f * 0.85, t + 0.2, 0.22, g, { to: f * 0.7, a: 0.02 });
    }
  }
  function gull(m, d, t, lv) {                          // two to four falling cries
    for (var i = 0, n = 2 + Math.floor(rnd() * 3), f = 1500 + rnd() * 400; i < n; i++)
      tone(m, d, 'triangle', f * (1 - i * 0.04), t + i * 0.27, 0.22, 0.11 * lv, { to: f * 0.62, glide: 0.2, a: 0.03, hold: 0.05, flt: ['bandpass', 1800, 2] });
  }
  /* Now and then, something far off that belongs to the place: a bicycle bell or a dog down the street, a woodpecker in the
     park, a horn across town, a prize bell and a slide whistle at the fair. Quiet, to one side, never on a beat. */
  var FAR = {
    street: function (m, d, t, lv) {
      var i;
      if (rnd() < 0.5) for (i = 0; i < 2; i++) bell(m, d, t + i * 0.16, 2350, 0.5, 0.08 * lv, TING);
      else for (i = 0; i < 2 + Math.floor(rnd() * 2); i++) tone(m, d, 'sawtooth', 300, t + i * 0.28, 0.1, 0.16 * lv, { to: 190, a: 0.01, flt: ['bandpass', 520, 1.6] });
    },
    park: function (m, d, t, lv) { for (var i = 0; i < 6; i++) tone(m, d, 'triangle', 980, t + i * 0.062, 0.03, 0.09 * lv, { to: 700, a: 0.002 }); },
    downtown: function (m, d, t, lv) {
      tone(m, d, 'sawtooth', 311, t, 0.5, 0.07 * lv, { a: 0.03, hold: 0.3, flt: ['lowpass', 800, 0.8] });
      tone(m, d, 'sawtooth', 392, t, 0.5, 0.055 * lv, { a: 0.03, hold: 0.3, flt: ['lowpass', 800, 0.8] });
    },
    carnival: function (m, d, t, lv) {
      if (rnd() < 0.5) bell(m, d, t, 1760, 0.8, 0.06 * lv, METAL);
      else tone(m, d, 'sine', 600, t, 0.7, 0.05 * lv, { to: 1500, glide: 0.5, a: 0.05, hold: 0.2, vib: [7, 12] });
    }
  };
  function organ(m, d, n, t, dur, g) {
    tone(m, d, 'square', mtof(n), t, dur, g, { a: 0.03, hold: dur * 0.6, flt: ['lowpass', 1500, 0.6], vib: [5.5, 3] });
  }
  var WALTZ = [[3], [1, 1, 1], [2, 1], [1, 2]];
  /** One bar of a faint carousel-organ waltz. q = { b, bars, idx } carries the phrase. Returns the bar length. */
  function calliopeBar(m, d, t, q) {
    var beat = 0.34, last = q.b === q.bars - 1, ch = q.b % 4 > 1 && !last ? 7 : 0, rh = last ? WALTZ[0] : WALTZ[Math.floor(rnd() * 4)], k, pos;
    organ(m, d, KEY - 12 + ch, t, beat * 0.9, 0.5);                                         // oom
    for (k = 1; k < 3; k++) { organ(m, d, KEY + ch + 4, t + k * beat, beat * 0.5, 0.2); organ(m, d, KEY + ch + 7, t + k * beat, beat * 0.5, 0.2); }   // pah pah
    for (k = 0, pos = 0; k < rh.length; pos += rh[k++]) {
      q.idx = last ? 7 : clamp(q.idx + Math.round((rnd() + rnd() - 1) * 2.4), 2, 10);       // I I V V, home on the last bar
      organ(m, d, KEY + 12 + 12 * Math.floor(q.idx / 7) + MAJOR[q.idx % 7], t + pos * beat, rh[k] * beat * 0.95, 0.45);
    }
    q.b++;
    return 3 * beat;
  }
  function ambRun(a, now, until) {
    var m = a.m, T = a.tg, v;
    if (a.bird < now) a.bird = now + rnd();
    while (a.bird < until) {
      v = T.birds || 0;
      if (v > 0.05) bird(m, rnd() < 0.5 ? a.L : a.R, a.bird, v);
      a.bird += 0.35 + rnd() * 2.6 / (0.3 + v);
    }
    if (a.call < now) { a.call = now + 1 + rnd() * 2; a.cal = null; }
    while (a.call < until) {
      if (!(a.lay.fair && T.fair > 0.05)) { a.call = until + 1; a.cal = null; break; }
      if (!a.cal) a.cal = { b: 0, bars: 4 + 2 * Math.floor(rnd() * 2), idx: 4 + Math.floor(rnd() * 3) };
      a.call += calliopeBar(m, a.lay.fair.g, a.call, a.cal);
      if (a.cal.b >= a.cal.bars) { a.cal = null; a.call += 2 + rnd() * 5; }      // a breath between phrases
    }
    if (a.car < now) a.car = now + 1 + rnd() * 4;
    if (a.car < until) {
      if (T.city > 0.05) hiss(m, rnd() < 0.5 ? a.L : a.R, 'bandpass', 220 + 200 * rnd(), a.car, 3.2, 0.5 * T.city, { to: 520, q: 0.8, a: 1.3 });
      a.car += 4 + rnd() * 8;
    }
    if (a.gull < now) a.gull = now + 2 + rnd() * 5;
    if (a.gull < until) {
      if (T.gulls > 0.05) gull(m, rnd() < 0.5 ? a.L : a.R, a.gull, T.gulls);
      a.gull += 5 + rnd() * 9;
    }
    if (a.farT < now) a.farT = now + 6 + rnd() * 10;
    if (a.farT < until) {
      if (T.far > 0.05 && FAR[T.place]) FAR[T.place](m, rnd() < 0.5 ? a.L : a.R, a.farT, T.far);
      a.farT += 11 + rnd() * 16;
    }
    if (a.boom < now) a.boom = now + 4 + rnd() * 9;
    if (a.boom < until) {
      if (T.storm > 0.5) SFX.thunder(m, a.far, a.boom, 1, NONE);
      a.boom += 10 + rnd() * 16;
    }
  }
  function ambTargets() {
    var e = SS.env, st = SS.state, loc = (e && e.loc) || (st && st.location) || 'street';
    var wx = (e && e.weather) || NONE, wet = clamp(wx.wet || 0, 0, 1);
    var night = e && SS.light && typeof e.dayT === 'number' ? SS.light(e.dayT).night : 0;
    return {
      birds: ({ street: 0.8, park: 1, beach: 0.25 }[loc] || 0) * (1 - wet) * (1 - night),
      surf: loc === 'beach' ? 1 : 0,
      city: loc === 'downtown' ? 1 : 0,
      fair: loc === 'carnival' ? 1 : 0,
      rain: wet,
      wind: clamp(({ park: 0.45, beach: 0.4, downtown: 0.3, carnival: 0.2 }[loc] || 0.3) + Math.max(0, Math.abs((e && e.wind) || 0) - 0.25) * 1.2, 0, 1),
      gulls: loc === 'beach' ? (1 - wet) * (1 - night) : 0,
      far: (1 - 0.8 * wet) * (1 - 0.5 * night), place: loc,
      crickets: night * (1 - 0.6 * wet) * ({ downtown: 0.3, carnival: 0.25 }[loc] || 1), night: night,
      storm: wx.storm || 0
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
  on('sale', function (p) {
    if (!mix) return;
    var now = ctx.currentTime;
    combo = now - lastSale < 1.4 ? Math.min(combo + 1, 7) : 0;
    lastSale = now;
    play('serve');
    play('coin', { pitch: Math.pow(2, CLIMB[combo] / 12), qty: p.qty, delay: 0.04 });   // the cup lands, then the coins
    if (rings.chime || rings.golden) play('ting', { pitch: rings.golden ? 1.25 : 1, delay: 0.08 });   // a sweet or golden sale sparkles
  });
  on('tip:collect', function (p) { play('tip', { gain: p.auto ? 0.6 : 1 }); });
  say('tip:drop', 'ting');
  on('pour', function (p) {
    var ice = SS.state && SS.state.recipe ? SS.state.recipe.ice | 0 : 0;
    if (ice > 0) play('ice', { n: ice });
    play('pour', { duration: (p.duration > 0 ? p.duration : 0.8) / speed(), delay: ice > 0 ? 0.1 : 0 });
  });
  say('brew:start', 'squeeze');
  say('brew:tap', 'squish');
  say('brew:done', 'ding');
  say('bell', 'bell');
  say('customer:join', 'pop');
  var BALK = { pricey: 'pricey', wait: 'sigh', soldout: 'aww' };
  on('customer:balk', function (p) { play(BALK[p.reason] || 'hm'); });
  say('customer:quit', 'grumble');
  on('review', function (p) {                           // delighted, happy, too sour, let down (lower the worse it was); a shrug is silent
    if (p.mood > 0.7) play('yum');
    else if (p.mood > 0.3) play('chirp', { gain: 0.6 + 0.4 * Math.min(1, p.mood) });
    else if (p.mood < -0.2) play(p.kind === 'sour' ? 'sour' : 'low', { pitch: p.kind === 'sour' ? 1 : 1 + 0.25 * clamp(p.mood + 0.6, -0.4, 0.4) });
  });
  say('regular:visit', 'hi');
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
  say('parade:group', 'chirp');
  say('parade:serve', 'cheer');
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

  SS.Audio = {
    unlock: unlock,
    play: play,
    /* test hooks: render any of this through an OfflineAudioContext */
    _: { makeMix: makeMix, fire: fire, cue: cue, names: Object.keys(SFX), moods: Object.keys(MOODS), musicCreate: musicCreate, musicMood: musicMood, musicTint: musicTint, parade: function (on) { paradeOn = !!on; },
      musicRun: musicRun, ambCreate: ambCreate, ambSet: ambSet, ambRun: ambRun, layers: Object.keys(LAYER), state: function () { return { ctx: ctx, mix: mix, mus: mus, amb: amb }; },
      kit: KIT, bakeAll: bakeAll }
  };
})();
