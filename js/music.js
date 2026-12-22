/* Squeeze Street — music.js   (loads right after audio.js)
 * The band: written tunes played on instruments baked in code. No audio files.
 *
 * What it is
 *   Instruments  a few people in a small wooden room. Porch guitar, ukulele, small harp and soft bass (plucked strings), felt
 *                piano, kalimba, music box, glockenspiel and a brush kit are computed once into samples, a few milliseconds at a
 *                time after the first gesture (kit.bake); until one is ready a plain stand-in plays, so there is never a silent
 *                note. The blown ones are played live, one breath a note (blow): wooden flute, the low flutes that
 *                hold a chord, and the carnival's accordion and calliope, the tuba and Sour Sam's kazoo.
 *   The score    13 themes written out below (TH), around one tune, the Lemon Theme (CALL / ANS). Notation: 'pitch/length',
 *                length in sixteenths, '-' a rest, '|' a bar line; one chord a bar, two split it in half.
 *   The player   one sequencer. Each bar it reads the tune, the chords and that theme's arrangement and writes the bar for the
 *                whole band (lead, colour, comp, bass, percussion, pad); a lookahead scheduler places the notes.
 *
 * How the game drives it (nothing to call: it listens to the bus and reads SS.state / SS.env, as audio.js does)
 *   phase            title -> 'title', prep -> 'prep', day -> the place's theme, results -> good or bad day, then 'night'
 *   the day          one song: dawn (tune and comp), morning (A), midday (B), golden hour (A, softer and slower), by today.t
 *   weather          rain swaps in 'rain' in the place's key at a phrase end; a storm thins it; heat and cloud colour the day
 *   parade:start/end the march in the place's key, landing on the band's chord; then the place's theme again
 *   sam:arrive       the band steps aside for two bars of Sour Sam's tune;  sam:join  his tune in the major under the Lemon call
 *   day:end          remembers the day's profit for the results
 *   The music fader, mute, pause dim and ducking stay in audio.js (mix.music, mix.duck); this file only plays into mix.music.
 *
 * Test hooks: replaces musicCreate / musicMood / musicTint / musicRun / parade on SS.Audio._ and adds themes, musicTheme(mu, id, t)
 * (loop one written theme) and band (the tables). SS.Music = { themes, score } is there without audio too (node, the validator).
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var SS = (root.SS = root.SS || {});
  var NONE = {}, PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var QUAL = { '': [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], 6: [0, 4, 7, 9], add9: [0, 4, 7, 14], m9: [0, 3, 7, 10, 14],
    '9sus4': [0, 5, 7, 10, 14], '7sus4': [0, 5, 7, 10], sus4: [0, 5, 7], dim7: [0, 3, 6, 9], m6: [0, 3, 7, 9] };
  var SCALE = [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10]];

  /* ------------------------------------------------------------------ *
   * The score
   * ------------------------------------------------------------------ */
  var CALL = 'C5/6 A4/2 D5/2 C5/4 F5/2 | D5/6 C5/2 A4/8', ANS = 'C5/6 A4/2 D5/2 C5/4 G4/2 | A4/6 G4/2 F4/8';
  /* Percussion: one character a sixteenth, 1 (a ghost) to 9 (an accent). */
  var P = {
    title: { shaker: '....2.......2...' },
    prep: { swirl: '3.......3.......', tap: '....3.......3..2' },
    street: { kick: '6.......5.......', tap: '....5.......5...', shaker: '3.2.3.2.3.2.3.2.' },
    park: { shaker: '5.2.2.4.2.2.', kick: '5...........' },
    beach: { shaker: '3121312131213121', rim: '......5.....5...' },
    downtown: { swirl: '4.......4.......', tap: '....5.......5...', shaker: '2.3.2.3.2.3.2.3.' },
    carnival: { kick: '6...........', tamb: '....4...4...' },
    parade: { snare: '7..46.4.7..46.44', kick: '7.......6.......' },
    good: { swirl: '3.......3.......', tap: '....4.......4...' },
    sam: { rim: '5...3...5...3...' },
    gold: { 16: { swirl: '4.......3.......' }, 12: { swirl: '4.....3.....' } }
  };
  var RAINLEAD = { street: 'piano', park: 'kalimba', beach: 'guitar', downtown: 'harp', carnival: 'mbox' };
  var TH = {
    title: { name: 'Squeeze Street (the Lemon Theme)', key: 'F', bpm: 72, bar: 16, lv: 0.67, dyn: '6666677666666766',
      ch: 'Fmaj7 | Bbmaj7 | Dm7 Gm7 | C9sus4 F | Bbmaj7 | Am7 Dm7 | Gm7 | C7sus4 C7 | Dm7 | Bbmaj7 | F/A | C/E | Dm7 | Bbmaj7 | Gm7 C7 | Fadd9',
      mel: 'C5/6 A4/2 D5/2 C5/4 F5/2 | D5/6 C5/2 A4/8 | C5/6 A4/2 D5/2 C5/4 G4/2 | A4/6 G4/2 F4/8 | F5/6 D5/2 G5/2 F5/4 Bb5/2 | G5/6 E5/2 D5/8 | Bb4/2 D5/2 F5/4 E5/2 D5/2 C5/4 | G4/6 A4/2 C5/6 -/2 | ' +
        'A4/4 D5/8 C5/4 | A4/4 Bb4/2 A4/2 F4/8 | A4/4 C5/8 A4/4 | G4/12 -/4 | A4/4 D5/8 F5/4 | F5/4 E5/2 D5/2 C5/8 | Bb4/4 D5/4 C5/4 G4/4 | A4/2 G4/2 F4/12',
      arr: function (b) { return { lead: b < 8 ? 'piano' : 'guitar', comp: 'arp', ci: 'guitar', bass: b >= 2 && 'half', bv: 2.3, perc: b >= 8 && P.title, harp: b >= 8 && ROLL, dbl: b >= 4 && b < 8 && ['mbox', 12, 0.5] }; } },
    prep: { name: 'Kettle On', key: 'C', bpm: 88, bar: 16, lv: 0.84, dyn: '6666667656667876', sw: 0.12,
      ch: 'Cmaj7 | Am7 | Fmaj7 | G7sus4 G7 | Cmaj7 | Am7 | Dm7 G7 | C6 | Fmaj7 | Em7 | Dm7 | G7 | Fmaj7 | Em7 A7 | Dm7 G7sus4 | C',
      mel: '-/4 E5/2 G5/2 E5/4 D5/2 C5/2 | E5/8 -/4 C5/2 D5/2 | -/4 E5/2 F5/2 E5/4 C5/2 A4/2 | D5/8 B4/4 -/4 | -/4 E5/2 G5/2 E5/4 D5/2 E5/2 | G5/6 E5/2 C5/8 | D5/2 E5/2 F5/4 G5/2 F5/2 D5/4 | E5/4 C5/8 -/4 | ' +
        'A4/2 C5/2 F5/4 -/8 | G4/2 B4/2 E5/4 -/8 | F4/2 A4/2 D5/4 C5/2 A4/2 -/4 | G4/4 B4/4 D5/8 | A4/2 C5/2 F5/4 E5/2 F5/2 A5/4 | G5/4 E5/4 C#5/4 E5/4 | D5/6 F5/2 E5/4 D5/4 | C5/8 -/8',
      ctr: '-/16 | -/16 | -/16 | -/16 | -/16 | -/16 | -/16 | -/16 | -/8 E5/2 C5/2 A4/4 | -/8 D5/2 B4/2 G4/4 | -/12 F5/2 D5/2 | -/16 | -/16 | -/16 | -/16 | -/16',
      arr: function (b) { return { lead: b >= 8 && b < 12 ? 'piano' : 'kalimba', comp: 'shell', ci: 'piano', bass: 'two', bv: 1.4, perc: P.prep, auto: 1 }; } },
    street: { name: 'Front Yard', key: 'F', bpm: 100, bar: 16, lv: 0.93, dyn: '6767787767677776', sw: 0.14,
      ch: 'F | F/A | Bb | C7 | F | Dm7 | Gm7 C7 | F | Bb | F | Gm7 | C7 | Dm | Bb | G7 | C7sus4 C7',
      mel: 'A4/2 C5/2 F5/4 D5/2 C5/2 A4/4 | C5/2 D5/2 C5/4 -/8 | Bb4/2 D5/2 F5/4 G5/2 F5/2 D5/4 | E5/2 D5/2 C5/4 -/8 | A4/2 C5/2 F5/4 A5/4 G5/2 F5/2 | A5/4 F5/4 D5/4 F5/4 | G5/2 F5/2 D5/2 Bb4/2 C5/4 E5/4 | F5/8 -/8 | ' +
        'D5/6 F5/2 D5/4 Bb4/4 | C5/6 F5/2 C5/4 A4/4 | Bb4/2 C5/2 D5/2 Bb4/2 G4/4 Bb4/4 | C5/2 D5/2 E5/2 G5/2 E5/4 -/4 | F5/6 E5/2 D5/8 | D5/6 C5/2 Bb4/8 | B4/2 D5/2 G5/4 F5/4 D5/4 | F5/4 E5/4 C5/4 -/4',
      ctr: '-/16 | -/8 F5/2 A5/2 C6/4 | -/16 | -/8 G5/2 Bb5/2 C6/4 | -/16 | -/16 | -/16 | -/8 C5/2 F5/2 A5/4 | -/16 | -/16 | -/16 | -/16 | -/16 | -/16 | -/16 | -/16',
      arr: function (b) { return { lead: b < 8 ? 'flute' : 'guitar', comp: 'thumb', ci: 'guitar', bass: 'two', bv: 1.3, perc: P.street, auto: 1 }; } },
    park: { name: 'Picnic Blanket', key: 'G', bpm: 63, beat: 6, bar: 12, lv: 1.02, dyn: '6667678766767776',          // 6/8: bpm counts dotted quarters
      ch: 'G | Em | C | D | G | Em | C D | G | Em | Bm7 | C | G | Am7 | D7 | G C/G | G',
      mel: 'D5/4 B4/2 E5/4 D5/2 | G5/6 E5/4 -/2 | E5/4 D5/2 C5/4 E5/2 | D5/6 A4/4 -/2 | D5/4 B4/2 E5/4 D5/2 | G5/4 A5/2 B5/6 | G5/4 E5/2 F#5/4 D5/2 | G5/8 -/4 | ' +
        'B4/4 E5/2 G5/6 | F#5/4 D5/2 B4/6 | C5/4 E5/2 G5/4 E5/2 | D5/6 B4/6 | C5/4 E5/2 A5/6 | F#5/2 E5/2 D5/2 C5/2 A4/2 C5/2 | B4/4 D5/2 E5/4 G5/2 | G5/2 D5/2 B4/2 G4/4 -/2',
      arr: function (b) { return { lead: b < 8 ? 'kalimba' : 'flute', dbl: b % 8 === 7 ? ['glk', 12, 0.5] : b >= 8 && ['kalimba', 12, 0.45], comp: 'broken', ci: 'uke', bass: 'dot', bv: 1.3, perc: P.park }; } },
    beach: { name: 'Salt and Sugar', key: 'D', bpm: 92, bar: 16, lv: 1.15, dyn: '6767677766677876',
      ch: 'D | Gmaj7 | D | A7 | D | G | Em7 A7 | D | C | G | D | D | C | G | Em7 | A7sus4 A7',
      mel: 'A4/3 D5/3 F#5/2 E5/3 D5/3 A4/2 | B4/8 -/4 A4/2 B4/2 | A4/3 D5/3 F#5/2 G5/3 F#5/3 E5/2 | E5/6 D5/2 C#5/4 -/4 | A4/3 D5/3 F#5/2 E5/3 D5/3 F#5/2 | G5/6 E5/2 D5/4 B4/4 | B4/2 D5/2 E5/4 C#5/2 B4/2 A4/4 | D5/6 E5/2 D5/4 -/4 | ' +
        'E5/4 G5/4 E5/2 C5/2 E5/4 | D5/4 G5/4 D5/2 B4/2 D5/4 | F#5/6 E5/2 D5/4 A4/4 | D5/8 -/8 | E5/3 G5/3 E5/2 C5/4 G5/4 | A5/3 G5/3 D5/2 B4/4 D5/4 | E5/4 F#5/4 G5/4 E5/4 | D5/8 C#5/4 -/4',
      arr: function () { return { lead: 'guitar', harm: 5, comp: 'strum', ci: 'uke', bass: 'tumbao', perc: P.beach, mar: 1 }; } },
    downtown: { name: 'Lunch Rush Shuffle', key: 'Bb', bpm: 108, bar: 16, lv: 0.66, dyn: '6767877667677776', sw: 0.2,
      ch: 'Bbmaj7 | G7 | Cm7 | F7 | Dm7 | G7 | Cm7 F7 | Bb6 | Ebmaj7 | Edim7 | Bb/F | G7 | Cm7 | F7 | Dm7 G7 | Cm7 F7',
      mel: '-/2 D5/2 F5/2 A5/4 G5/2 F5/4 | D5/2 F5/4 D5/2 B4/4 -/4 | -/2 Eb5/2 G5/2 Bb5/4 G5/2 Eb5/4 | C5/2 Eb5/4 C5/2 A4/4 -/4 | -/2 D5/2 F5/2 A5/4 C6/2 A5/4 | Ab5/2 G5/2 F5/2 D5/2 B4/4 D5/4 | Eb5/4 G5/4 F5/2 Eb5/2 C5/2 A4/2 | Bb4/8 -/8 | ' +
        'G5/4 Bb5/4 G5/2 Eb5/2 G5/4 | G5/4 Bb5/4 G5/2 E5/2 G5/4 | F5/6 D5/2 Bb4/8 | B4/2 D5/2 G5/4 F5/4 -/4 | Eb5/6 D5/2 C5/4 G4/4 | A4/2 C5/2 Eb5/4 D5/2 C5/2 Eb5/4 | F5/4 A5/4 G5/4 F5/4 | Eb5/4 G5/4 F5/4 -/4',
      ctr: '-/16 | -/12 D5/2 G5/2 | -/16 | -/12 C5/2 F5/2 | -/16 | -/16 | -/16 | -/8 F5/2 G5/2 Bb5/4 | -/16 | -/16 | -/16 | -/16 | -/16 | -/16 | -/16 | -/16',
      arr: function (b) { return { lead: b < 8 ? 'guitar' : 'piano', lg: b < 8 ? 1 : 1.25, comp: 'shellsw', ci: 'piano', bass: b < 8 ? 'two' : 'walk', bv: 1.4, perc: P.downtown }; } },
    carnival: { name: 'Starlight Waltz', key: 'C', bpm: 138, bar: 12, lv: 1.42, dyn: '67676776676877766767787667787776', ph: 8, gold: 'mbox',            // 3/4
      ch: 'C | C | G7 | G7 | G7 | G7 | C | C | C | C7 | F | F | C/G | G7 | C | C | F | F | Bb | F | C7 | C7 | F | F | Dm | Dm | Gm | Gm | C7 | C7 | F | G7',
      mel: 'G5/8 E5/4 | A5/6 G5/2 E5/4 | F5/8 D5/4 | G5/6 F5/2 D5/4 | B4/4 D5/4 F5/4 | A5/8 G5/4 | E5/6 F5/2 G5/4 | E5/8 -/4 | E5/8 G5/4 | Bb5/6 A5/2 G5/4 | A5/8 F5/4 | C6/6 Bb5/2 A5/4 | G5/4 E5/4 C5/4 | F5/4 E5/4 D5/4 | C5/12 | -/8 G5/4 | ' +
        'A5/4 C6/8 | A5/6 G5/2 F5/4 | Bb5/8 C6/4 | C6/12 | Bb5/6 A5/2 G5/4 | E5/8 G5/4 | F5/4 A5/4 C6/4 | A5/8 -/4 | D5/4 F5/4 A5/4 | A5/6 G5/2 F5/4 | G5/4 Bb5/4 D6/4 | D6/6 C6/2 Bb5/4 | G5/4 Bb5/4 G5/4 | A5/4 G5/4 E5/4 | F5/12 | G5/4 F5/4 D5/4',
      arr: function (b) { return { lead: b < 16 ? 'calliope' : 'accordion', dbl: b >= 16 && ['glk', 12, 0.45], comp: 'pah', ci: 'accordion', bass: 'oom', bi: 'tuba', bv: 0.8, perc: b % 8 ? P.carnival : { kick: P.carnival.kick, tamb: P.carnival.tamb, cym: '5...........' } }; } },
    rain: { name: 'Rain on the Awning', key: 'Dm', bpm: 66, bar: 16, lv: 0.78, dyn: '5565676556766655', tp: 1,
      ch: 'Dm9 | Bbmaj7 | F/A | C6 | Dm9 | Bbmaj7 | Gm7 | A7sus4 | Fmaj7 | C/E | Dm7 | Bbmaj7 | Fmaj7 | C/E | Bb | C7sus4',
      mel: 'A4/6 F4/2 Bb4/2 A4/4 D5/2 | Bb4/6 A4/2 F4/8 | A4/6 F4/2 Bb4/2 A4/4 C5/2 | G4/8 E4/4 -/4 | D5/6 A4/2 E5/2 D5/4 F5/2 | D5/6 C5/2 A4/8 | Bb4/4 D5/4 C5/4 Bb4/4 | A4/12 -/4 | ' +
        'C5/8 A4/4 D5/4 | C5/4 E5/4 G5/8 | D5/4 F5/4 A5/4 F5/4 | D5/8 Bb4/4 -/4 | C5/8 A4/4 D5/4 | C5/8 G4/8 | D5/4 C5/4 Bb4/4 G4/4 | F4/8 G4/4 -/4',
      arr: function (b, v, mu) { return { lead: RAINLEAD[place(mu)], comp: 'half', ci: 'piano', bass: 'half', bv: 1.8, pad: 1, drip: 1 }; } },
    night: { name: 'Porch Light', key: 'F', bpm: 60, bar: 12, lv: 0.89, dyn: '5566676555665554', tp: 1,               // 3/4 lullaby: the Lemon Theme slowed into a waltz
      ch: 'F | F | Bb | F/A | Gm7 | C7 | F | F | Dm | Dm/C | Bb | F/A | Gm7 | C7sus4 | F | F',
      mel: 'C5/8 A4/4 | D5/4 C5/8 | F5/8 D5/4 | C5/12 | Bb4/4 D5/4 G5/4 | E5/8 C5/4 | A4/4 C5/4 F5/4 | C5/8 -/4 | A4/4 D5/8 | F5/6 E5/2 D5/4 | D5/8 Bb4/4 | C5/12 | Bb4/4 A4/4 G4/4 | F4/4 G4/4 C5/4 | A4/8 G4/4 | F4/12',
      arr: function () { return { lead: 'mbox', oct: 12, lg: 1.4, comp: 'bar', ci: 'piano', bass: 'half', bv: 1.45, harp: [4, 8] }; } },
    parade: { name: 'Golden Bell March', key: 'F', bpm: 120, bar: 16, lv: 1.1, dyn: '7777777866777788', tp: 1,
      ch: 'F | F | C7 | C7 | C7 | C7 | F | F C7 | Bb | Bb | F | F | G7 | C7 | F Bb | F C7',
      mel: 'C5/3 C5/1 F5/4 A5/4 F5/4 | A5/3 A5/1 A5/4 F5/8 | G5/3 G5/1 G5/4 Bb5/4 G5/4 | E5/8 C5/4 -/4 | C5/3 D5/1 E5/4 G5/4 Bb5/4 | A5/4 G5/4 E5/4 C5/4 | F5/3 F5/1 A5/4 C6/8 | A5/4 F5/4 G5/4 C5/4 | ' +
        'D5/8 F5/4 Bb5/4 | A5/4 G5/4 F5/8 | C5/8 F5/4 A5/4 | G5/4 F5/4 C5/8 | B4/4 D5/4 G5/4 F5/4 | E5/4 G5/4 Bb5/4 G5/4 | A5/4 F5/4 Bb5/4 G5/4 | F5/8 -/4 C5/3 C5/1',
      arr: function (b) { return { lead: 'flute', lg: 0.7, harm: 2, dbl: ['glk', 12, 0.4], comp: 'off', ci: 'guitar', bass: 'r5', bi: 'tuba', perc: b % 4 ? P.parade : { snare: P.parade.snare, kick: P.parade.kick, cym: '5...............' } }; } },
    good: { name: 'Coins in the Jar', key: 'F', bpm: 80, bar: 16, lv: 0.58, dyn: '66677787', sw: 0.1, once: 1,
      ch: 'F | Am7 | Bb | C7sus4 | Dm7 | Bb | Gm7 C7 | F',
      mel: 'C5/6 A4/2 D5/2 C5/4 F5/2 | E5/6 C5/2 A4/8 | D5/6 Bb4/2 F5/2 D5/4 G5/2 | F5/6 D5/2 C5/8 | A4/4 D5/4 F5/4 A5/4 | G5/6 F5/2 D5/8 | Bb4/4 D5/4 E5/4 G5/4 | F5/12 -/4',
      arr: function (b, v, mu) { var best = mu.ctl.best; return { lead: 'guitar', lg: 1.7, dbl: best && b >= 4 ? ['flute', 12, 0.5] : ['kalimba', 12, 0.5], comp: 'shell', ci: 'piano', bass: 'two', bv: 1.5, perc: P.good, run: (b === 6 || (best && b === 2)) && 89, bell: b === 7 && 89 }; } },
    bad: { name: "Tomorrow's Lemons", key: 'Dm', bpm: 63, bar: 16, lv: 0.71, dyn: '66667766', once: 1,
      ch: 'Dm | Bb | Gm7 | A7 | Dm | Bb | C7sus4 | F',
      mel: 'A4/6 F4/2 Bb4/2 A4/4 F4/2 | G4/6 F4/2 D4/4 -/4 | G4/4 Bb4/4 D5/4 C5/4 | A4/4 C#5/4 E5/8 | D5/6 A4/2 F5/2 E5/4 D5/2 | D5/6 C5/2 Bb4/4 -/4 | Bb4/4 G4/4 C5/8 | A4/6 G4/2 F4/8',
      arr: function (b) { return { lead: 'piano', comp: 'lh', ci: 'piano', bass: b >= 2 && 'half', bv: 2.3, pad: b >= 4 && 0.8 }; } },
    sam: { name: 'Sour Note (Sour Sam)', key: 'Fm', bpm: 96, bar: 16, lv: 1.7, sw: 0.22, tp: 1,
      ch: 'Fm | C7 | Fm | C7 F',
      mel: 'F4/3 -/1 Ab4/2 -/2 E4/2 F4/2 -/2 B4/2 | C5/6 Bb4/2 G4/2 E4/2 C4/4 | F4/3 -/1 Ab4/2 -/2 E4/2 F4/2 -/2 Db5/2 | C5/4 E4/4 F4/4 A4/4',
      arr: function () { return { lead: 'kazoo', comp: 'mute', ci: 'guitar', bass: 'stac', bi: 'tuba', perc: P.sam }; } },
    /* not one of the 13: the two-bar tag for the day Sam joins. His tune in the major, on guitar, under the Lemon call. */
    join: { name: 'Sweet and Sour', key: 'F', bpm: 92, bar: 16, sw: 0.14, tp: 1, hide: 1,
      ch: 'F | Bb F', mel: CALL, ctr: 'F4/3 -/1 A4/2 -/2 E4/2 F4/2 -/2 C5/2 | D5/4 Bb4/4 A4/8',
      arr: function () { return { lead: 'kalimba', ans: 'guitar', comp: 'shell', ci: 'piano', bass: 'two', bv: 1.2, perc: P.good }; } }
  };
  var LOCS = ['street', 'park', 'beach', 'downtown', 'carnival'], ROLL = [0, 0, 0, 0];
  /* What each lead can play, at the pitch it sounds. A tune is taken up or down whole octaves to sit inside it, as a player would. */
  var RANGE = { piano: [48, 88], guitar: [45, 81], harp: [48, 84], kalimba: [60, 91], mbox: [67, 96], flute: [65, 91], accordion: [55, 89], calliope: [60, 96], kazoo: [48, 79] };
  function fit(th, inst, o, tr) { var R = RANGE[inst]; if (R) { while (th.lo + o + tr < R[0]) o += 12; while (th.hi + o + tr > R[1]) o -= 12; } return o; }

  function pc(s) { return (PC[s.charAt(0)] + (s.charAt(1) === '#' ? 1 : s.charAt(1) === 'b' ? -1 : 0) + 12) % 12; }
  function midi(p) { return 12 * (+p.slice(-1) + 1) + PC[p.charAt(0)] + (p.charAt(1) === '#' ? 1 : p.charAt(1) === 'b' ? -1 : 0); }
  function line(s) {                                    // -> one list of [unit, midi, length] a bar
    return s.split('|').map(function (b) {
      var u = 0, out = [];
      b.trim().split(/\s+/).forEach(function (tok) { var x = tok.split('/'); if (x[0] !== '-') out.push([u, midi(x[0]), +x[1]]); u += +x[1]; });
      out.len = u;
      return out;
    });
  }
  /* A chord and the scale that fits it: the key's scale with the chord's own notes bent in (C in D major gives C natural, A7 in D minor C sharp). */
  function chord(th, s, at) {
    var x = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s), c = { at: at, sym: s, root: pc(x[1]), iv: QUAL[x[2]], bass: pc(x[3] || x[1]), slash: !!x[3] };
    c.pcs = c.iv.map(function (i) { return (c.root + i) % 12; });
    c.S = SCALE[th.minor ? 1 : 0].map(function (i) { return (th.tonic + i) % 12; });
    c.iv.forEach(function (iv) {
      var p = (c.root + iv) % 12, f = ((p - th.tonic) * 7 % 12 + 12) % 12, k = iv % 12, up = k === 4 || k === 11 || (k !== 3 && k !== 10 && (f === 6 || f === 7)), i;
      if (c.S.indexOf(p) >= 0) return;
      i = c.S.indexOf((p + (up ? 11 : 1)) % 12);
      if (i < 0) i = c.S.indexOf((p + (up ? 1 : 11)) % 12);
      if (i >= 0) c.S[i] = p;
    });
    return c;
  }
  function score(id) {
    var th = TH[id], k;
    if (!th || th.M) return th;
    k = /^([A-G][#b]?)(m?)$/.exec(th.key);
    th.id = id; th.tonic = pc(k[1]); th.minor = !!k[2]; th.beat = th.beat || 4; th.sw = th.sw || 0;
    th.M = line(th.mel); th.C = th.ctr ? line(th.ctr) : []; th.n = th.M.length; th.lo = 127; th.hi = 0;
    th.M.forEach(function (b) { b.forEach(function (e) { th.lo = Math.min(th.lo, e[1]); th.hi = Math.max(th.hi, e[1]); }); });
    th.H = th.ch.split('|').map(function (s) { var cs = s.trim().split(/\s+/); return cs.map(function (x, i) { return chord(th, x, i * th.bar / cs.length); }); });
    return th;
  }
  SS.Music = { themes: TH, score: score, perc: P, range: RANGE, fit: fit };

  var A = SS.Audio && SS.Audio._, K = A && A.kit;
  if (!K) return;                                       // no audio engine (node, or a broken build): the score is still there to read
  var mtof = K.mtof, SR = 32000;
  function rng(a) { return SS.mulberry32 ? SS.mulberry32(a) : function () { a = (a * 1664525 + 1013904223) | 0; return (a >>> 0) / 4294967296; }; }
  function setting(k) { var s = SS.state && SS.state.settings; return !s || s[k] !== false; }

  /* ------------------------------------------------------------------ *
   * Baked instruments. Every job does a small piece and returns true while it has more to do (kit.bake runs them in 6 ms slices).
   * ------------------------------------------------------------------ */
  function job(setup) { var st; return function () { return (st = st || setup())(); }; }
  function keep(inst, n, d, fade) {                     // fade the tail out, bring the peak to 0.9, hand it to the bank
    var i, p = 1e-9, f = Math.min(d.length, fade * SR | 0), v;
    for (i = 0; i < f; i++) d[d.length - 1 - i] *= i / f;
    for (i = 0; i < d.length; i++) { v = d[i] < 0 ? -d[i] : d[i]; if (v > p) p = v; }
    for (i = 0; i < d.length; i++) d[i] *= 0.9 / p;
    K.bank(inst, n, d, SR);
  }
  /* Plucked string (extended Karplus-Strong): a burst shaped by where the finger plucks, a loop with a loss filter and an allpass
     for exact tuning, two polarisations a hair apart that share one pluck (so they start in phase), then the body's resonances. */
  var STR = {
    guitar: { br: 0.55, pick: 0.18, t60: 3.2, nail: 0.25, dur: 2.6, lo: 40, hi: 79, body: [[105, 0.9, 12], [205, 0.7, 14], [410, 0.35, 10]] },
    uke: { br: 0.7, pick: 0.25, t60: 1.3, nail: 0.4, dur: 1.3, lo: 60, hi: 81, body: [[290, 0.8, 9], [560, 0.5, 10], [980, 0.25, 8]] },
    harp: { br: 0.5, pick: 0.42, t60: 2.6, nail: 0.08, dur: 2.2, lo: 48, hi: 84, body: [[190, 0.6, 8], [350, 0.5, 9], [720, 0.25, 8]] },      // a small lap harp: gut strings plucked near the middle with the finger's pad
    bass: { br: 0.75, pick: 0.2, t60: 2.2, nail: 0.05, dur: 2.2, lo: 34, hi: 52, tri: 1, oct: 2.6, dull: 0.45, body: [[110, 0.5, 6], [220, 1.1, 5], [390, 0.9, 4]] }   // a body that sings at 220 and 390 Hz keeps it alive on a phone
  };
  function string(inst, n0, seed, lite) {
    var o = STR[inst];
    return job(function () {
      var r = rng(seed), f0 = mtof(n0), n = SR * (o.dur - (n0 - o.lo) * 0.02) * (lite ? 0.7 : 1) | 0, out = new Float32Array(n), len = Math.ceil(SR / f0) + 2, raw = new Float32Array(len), pk = Math.max(1, Math.round(len * o.pick)), Q = [], i = 0, stage = 0, dry = null, dc = 0, k;
      for (k = 0; k < len; k++) { raw[k] = o.tri ? (k < pk ? k / pk : (len - k) / (len - pk)) : r() * 2 - 1; dc += raw[k] / len; }   // the bass is plucked with a triangle: noise can lose a low fundamental
      for (k = 0; k < len; k++) raw[k] -= dc;             // a loop holds on to any offset for seconds
      (o.oct ? [1, 2, 1, 2] : [1, 1]).forEach(function (mul, pol) {   // the bass carries a second, quieter string an octave up: what a small speaker plays of it
        var f = f0 * mul * Math.pow(2, (pol & 1 ? 0.9 : -0.9) * (pol > 1 ? -1 : 1) / 1200), s = 0.5 - 0.42 * o.br, w = 2 * Math.PI * f / SR, pd = Math.atan2(s * Math.sin(w), 1 - s + s * Math.cos(w)) / w, tot = SR / f - pd, N = Math.floor(tot - 0.1), fr = tot - N,
          ln = new Float32Array(N), e = 0, cut = 0.25 + 0.7 * o.br, p2 = Math.max(1, Math.round(N * o.pick)), j;
        for (j = 0; j < N; j++) { e += cut * (raw[j] - e); ln[j] = e; }
        if (!o.tri) for (j = N - 1; j > 0; j--) ln[j] = 0.5 * (ln[j] + ln[j - 1]);   // nothing at the very top of the band: one sample that leaps there goes round the string for a dozen periods, and each pass is a tick
        if (!o.tri) for (j = N - 1; j >= p2; j--) ln[j] -= ln[j - p2];
        Q.push({ ln: ln, N: N, s: s, eta: Math.sin((1 - fr) * w / 2) / Math.sin((1 + fr) * w / 2), g: Math.pow(0.001, 1 / (o.t60 * (pol & 1 ? 0.86 : 1) * f)), k: 0, x1: 0, ap: 0, amp: mul > 1 ? o.oct * 0.5 : 0.5 });
      });
      return function () {
        var end = Math.min(n, i + (o.oct ? 2000 : 4000)), p, q, ln, N, s, eta, g, kk, x1, ap, y, lp, v, j, m, w, rr, a1, a2, y1, y2, amp;
        for (p = 0; p < Q.length; p++) {
          q = Q[p]; amp = q.amp; ln = q.ln; N = q.N; s = q.s; eta = q.eta; g = q.g; kk = q.k; x1 = q.x1; ap = q.ap;
          for (j = i; j < end; j++) { y = ln[kk]; lp = (1 - s) * y + s * x1; x1 = y; v = eta * lp + ap; ap = lp - eta * v; ln[kk] = v * g; if (++kk === N) kk = 0; out[j] += y * amp; }
          q.k = kk; q.x1 = x1; q.ap = ap;
        }
        if ((i = end) < n) return true;
        if (!dry) { for (j = 0; j < SR * 0.012; j++) out[j] += o.nail * 0.25 * (r() * 2 - 1) * Math.exp(-j / (SR * 0.003)); dry = new Float32Array(out); return true; }
        if ((m = stage++) < o.body.length) {              // one body resonance a call
          w = 2 * Math.PI * o.body[m][0] / SR; rr = 1 - Math.PI * o.body[m][0] / o.body[m][2] / SR; a1 = -2 * rr * Math.cos(w); a2 = rr * rr; g = o.body[m][1] * (1 - rr); y1 = y2 = 0;
          for (j = 0; j < n; j++) { v = dry[j] * g - a1 * y1 - a2 * y2; y2 = y1; y1 = v; out[j] += v; }
          return true;
        }
        if (o.dull) for (j = 0, v = 0; j < n; j++) out[j] = v += o.dull * (out[j] - v);   // a finger's flesh rounds the string's corners (left sharp, each one is a tick)
        keep(inst, n0, out, 0.03);
      };
    });
  }
  /* Felt piano: stretched partials as damped resonators (two multiplies a sample), two strings a hair apart leaving the hammer
     in phase, a fast and a slow decay, a soft 7 ms attack and the felt's thump. */
  function felt(n0, seed, lite) {
    return job(function () {
      var r = rng(seed), f0 = mtof(n0), n = SR * (2.7 - (n0 - 36) * 0.022) * (lite ? 0.7 : 1) | 0, out = new Float32Array(n), vel = 0.5, B = 0.00035 * Math.pow(2, (n0 - 60) / 14),
        np = Math.min(lite ? 8 : 14, Math.floor(0.45 * SR / f0)), tau1 = 2.6 * Math.pow(2, -(n0 - 48) / 20), R = [], i = 2, p, s, fp, amp, tau, ph, w, rr, g;
      for (p = 1; p <= np; p++) {
        fp = f0 * p * Math.sqrt(1 + B * p * p); amp = Math.pow(p, -(2.3 - 0.7 * vel)) * Math.abs(Math.sin(Math.PI * p * 0.12)) / Math.sin(Math.PI * 0.12); tau = tau1 / (1 + 0.45 * (p - 1)); ph = r() * 6.283;
        for (s = 0; s < 4; s++) {
          w = 2 * Math.PI * fp * Math.pow(2, (s & 1 ? 0.7 : -0.7) / 1200) / SR; rr = Math.exp(-1 / ((s & 2 ? 3.5 : 1) * tau * SR)); g = amp * 0.5 * (s & 2 ? 0.25 : 0.75);
          out[0] += g * Math.sin(ph); out[1] += g * rr * Math.sin(w + ph);
          R.push([2 * rr * Math.cos(w), rr * rr, g, rr * Math.sin(w + ph), Math.sin(ph)]);
        }
      }
      return function () {
        var end = Math.min(n, i + 1200), q, j, c, r2, y1, y2, y, lp = 0, lp2 = 0;
        for (q = 0; q < R.length; q++) {
          c = R[q][0]; r2 = R[q][1]; g = R[q][2]; y1 = R[q][3]; y2 = R[q][4];
          for (j = i; j < end; j++) { y = c * y1 - r2 * y2; y2 = y1; y1 = y; out[j] += g * y; }
          R[q][3] = y1; R[q][4] = y2;
        }
        if ((i = end) < n) return true;
        for (j = 0; j < SR * 0.007; j++) out[j] *= 0.5 - 0.5 * Math.cos(Math.PI * j / (SR * 0.007));
        for (j = 0; j < SR * 0.06; j++) { lp += 0.03 * (r() * 2 - 1 - lp); lp2 += 0.3 * (r() * 2 - 1 - lp2); out[j] += (1.1 * lp + 0.02 * lp2) * Math.exp(-j / (SR * 0.014)) * (0.5 + vel); }
        keep('piano', n0, out, 0.04);
      };
    });
  }
  /* Kalimba and music box: a clamped bar. Partials 1 : 6.27 : 17.55, the upper ones gone in tens of milliseconds, a nail's tick,
     and the knock of the wooden box it sits on (box: [Hz, level, Q]). No tine swings in one plane only: a second mode a cent or
     two away makes each note beat slowly, every note at its own rate. The glockenspiel is a free bar (1 : 2.76 : 5.4) under a
     hard little mallet.
     The first tenth of a second is computed exactly (the pitch settles 2.6 cents); after that each partial runs on as a resonator. */
  var TINE = { kalimba: { t60: 1.6, over: 0.22, tick: 0.18, dur: 1.7, lo: 60, hi: 88, box: [[310, 1, 6], [620, 0.6, 8]] }, mbox: { t60: 2.4, over: 0.4, tick: 0.08, dur: 2.5, lo: 72, hi: 92, box: [[450, 0.5, 6], [1100, 0.3, 8]] },
    glk: { t60: 1.5, over: 0.3, tick: 0.12, dur: 1.5, lo: 76, hi: 100, P: [2.76, 5.4] } };
  function tine(inst, n0, seed, lite) {
    var o = TINE[inst];
    return job(function () {
      var r = rng(seed), f0 = mtof(n0), n = SR * o.dur * (lite ? 0.7 : 1) | 0, out = new Float32Array(n), H = 3200, R = [], i = H, hp = 0, Q = o.P || [6.27, 17.55], j, x;
      [[1, 1, o.t60], [1.0007 + 0.0006 * r(), 0.22, o.t60 * 0.8], [Q[0], o.over, 0.09], [Q[1], o.over * 0.25, 0.03], [2, 0.06, o.t60 * 0.5]].forEach(function (p) {
        var f = f0 * p[0], w = 2 * Math.PI * f / SR, d = 6.91 / (p[2] * SR), y = 0, y1 = 0, k;
        if (f > SR * 0.45) return;
        for (k = 0; k < H; k++) { y1 = y; y = p[1] * Math.exp(-k * d) * Math.sin(w * k * (1 + 0.0015 * Math.exp(-k / 640))); out[k] += y; }
        if (p[2] > 0.2) R.push([2 * Math.exp(-d) * Math.cos(w), Math.exp(-2 * d), y, y1]);
      });
      for (j = 0; j < SR * 0.008; j++) { x = r() * 2 - 1; hp = x - hp * 0.5; out[j] += o.tick * hp * Math.exp(-j / (SR * 0.0015)); }
      return function () {
        var end = Math.min(n, i + 5000), q, k, c, r2, y1, y2, y;
        for (q = 0; q < R.length; q++) {
          c = R[q][0]; r2 = R[q][1]; y1 = R[q][2]; y2 = R[q][3];
          for (k = i; k < end; k++) { y = c * y1 - r2 * y2; y2 = y1; y1 = y; out[k] += y; }
          R[q][2] = y1; R[q][3] = y2;
        }
        if ((i = end) < n) return true;
        (o.box || []).forEach(function (b) {
          var w = 2 * Math.PI * b[0] / SR, rr = 1 - Math.PI * b[0] / b[2] / SR, a1 = -2 * rr * Math.cos(w), a2 = rr * rr, v;
          for (y1 = y2 = 0, k = 0; k < 6400; k++) { v = (k < 256 ? (r() * 2 - 1) * (1 - k / 256) : 0) - a1 * y1 - a2 * y2; y2 = y1; y1 = v; out[k] += v * (1 - rr) * b[1]; }
        });
        keep(inst, n0, out, 0.03);
      };
    });
  }
  /* The brush kit: shaped noise and a few damped tones. o: { hp, lp: one-pole corners 0..1, a, d: attack and decay s, grains, spread,
     tones: [[from Hz, to Hz, level, decay s]] } */
  var KIT = {
    kick: [0.26, { tones: [[125, 82, 1, 0.05], [250, 164, 0.4, 0.04]] }],                     // with its octave, for small speakers
    tap: [0.14, { hp: 0.3, lp: 0.63, a: 0.004, d: 0.05 }],
    swirl: [0.6, { hp: 0.06, lp: 0.69, a: 0.18, d: 0.12 }],
    shaker: [0.1, { hp: 0.63, lp: 1, a: 0.002, d: 0.018, grains: 6, spread: 0.03 }],
    rim: [0.12, { hp: 0.3, lp: 0.8, a: 0.001, d: 0.004, tones: [[820, 820, 1, 0.03], [1650, 1650, 0.6, 0.02]] }],
    tamb: [0.2, { hp: 0.7, lp: 1, a: 0.002, d: 0.05, tones: [[6200, 6200, 0.12, 0.07], [7300, 7300, 0.1, 0.06], [8700, 8700, 0.1, 0.06], [9900, 9900, 0.08, 0.05], [11000, 11000, 0.06, 0.05]] }],
    snare: [0.2, { hp: 0.3, lp: 0.8, a: 0.002, d: 0.06, tones: [[210, 180, 0.5, 0.04]] }],
    cym: [1.1, { hp: 0.6, lp: 1, a: 0.003, d: 0.3 }]
  };
  function hit(dur, o, seed) {
    var r = rng(seed), n = SR * dur | 0, out = new Float32Array(n), lo = 0, hi = 0, T = o.tones || [], tune = 1 + 0.015 * (seed % 3 - 1), g, i, st, amp, e, x, k, ph;
    for (g = 0; g < (o.grains || (o.d ? 1 : 0)); g++) {
      st = g ? r() * SR * o.spread | 0 : 0; amp = g ? 0.4 + 0.6 * r() : 1; e = Math.exp(-1 / (SR * o.d));
      for (i = st; i < n; i++) { x = r() * 2 - 1; lo += o.lp * (x - lo); hi += o.hp * (lo - hi); out[i] += amp * (lo - hi) * Math.min(1, (i - st) / (SR * o.a)); amp *= e; }
    }
    for (k = 0; k < T.length; k++) for (ph = 0, i = 0; i < n; i++) {
      ph += 2 * Math.PI * tune * (T[k][1] + (T[k][0] - T[k][1]) * Math.exp(-i / (SR * 0.03))) / SR;
      out[i] += T[k][2] * Math.sin(ph) * Math.min(1, i / (SR * 0.003)) * Math.exp(-i / (SR * T[k][3]));
    }
    return out;
  }
  function range(lo, hi, by) { for (var a = []; lo <= hi; lo += by) a.push(lo); return a; }
  ['guitar', 'uke', 'bass', 'harp'].forEach(function (inst) {
    K.bake(inst, function (lite) {
      var o = STR[inst], jobs = range(o.lo, o.hi, 3).map(function (n) { return string(inst, n, 40 + n, lite); });
      if (inst === 'guitar' && !lite) range(52, 70, 3).forEach(function (n) { jobs.push(string(inst, n, 140 + n)); });   // a second take of the middle strings
      return jobs;
    });
  });
  K.bake('piano', function (lite) { return range(36, 84, 4).map(function (n) { return felt(n, 200 + n, lite); }); });
  ['kalimba', 'mbox', 'glk'].forEach(function (inst) { K.bake(inst, function (lite) { return range(TINE[inst].lo, TINE[inst].hi, 4).map(function (n) { return tine(inst, n, 300 + n, lite); }); }); });
  K.bake('kit', function () {
    var jobs = [];
    Object.keys(KIT).forEach(function (k, i) { [0, 1, 2].forEach(function (take) { jobs.push(function () { keep('k_' + k, 60, hit(KIT[k][0], KIT[k][1], 500 + i * 3 + take), 0.01); }); }); });
    return jobs;
  });

  /* ------------------------------------------------------------------ *
   * Blown voices, played live: each note is one breath. An oscillator with a few harmonics (two for the accordion's pair of reeds)
   * and the breath's own noise go through one gain that follows the player's breath: it arrives, is never quite steady, and lets go.
   * Loudness, pitch and brightness all hang on that breath, and its numbers are drawn afresh for every note (blow).
   * ------------------------------------------------------------------ */
  var WAVES = {
    flute: [1, 0.36, 0.22, 0.07, 0.05, 0.02],                              // a wooden flute: mostly its fundamental
    reed: [1, 0.5, 0.62, 0.2, 0.36, 0.1, 0.2, 0.06, 0.1, 0.03],            // odd-heavy: a free reed
    pipe: [1, 0.42, 0.16, 0.06, 0.03],                                      // a stopped flute pipe
    brass: [1, 0.8, 0.62, 0.5, 0.4, 0.32, 0.25, 0.2, 0.16, 0.12, 0.1, 0.08],
    kazoo: range(1, 16, 1).map(function (n) { return Math.sin(Math.PI * n * 0.25) / n; })   // a 25 % pulse
  };
  function wave(m, k) {
    var W = m.pw || (m.pw = {}), a = WAVES[k], re, im, i;
    if (!W[k]) { re = new Float32Array(a.length + 1); im = new Float32Array(a.length + 1); for (i = 0; i < a.length; i++) im[i + 1] = a[i]; W[k] = m.ctx.createPeriodicWave(re, im); }
    return W[k];
  }
  /* w: wave, det: cents of a second reed, a / rel: attack and release s, len: share of the written length, air: breath noise,
     chiff: how much more of it as the note speaks, vib: [cents, starts after s, share of loudness], lp: a low-pass at the pitch times
     (lp[0] + lp[1] x breath), so a note brightens as it is blown, bend: cents flat while the breath is low (a reed goes sharp),
     scoop: cents it starts off by, tune: cents a player may be out, bp: the kazoo's two formants, off: cents each calliope pipe is out */
  var LIVE = {
    flute: { w: 'flute', a: 0.045, rel: 0.08, len: 0.9, air: 0.15, chiff: 2.5, vib: [7, 0.32, 0.1], lp: [1.5, 3.5], bend: 10, scoop: 8, tune: 4 },
    accordion: { w: 'reed', det: 9, a: 0.04, rel: 0.08, len: 0.85, air: 0.03, lp: [3, 6], bend: -4 },
    calliope: { w: 'pipe', a: 0.02, rel: 0.07, len: 0.88, air: 0.12, chiff: 4, off: 6 },
    tuba: { w: 'brass', a: 0.03, rel: 0.08, len: 0.8, air: 0.05, chiff: 1, lp: [2, 5], bend: 8, tune: 3 },
    kazoo: { w: 'kazoo', a: 0.014, rel: 0.04, len: 0.55, bp: 1, vib: [14, 0.1, 0.05], scoop: -45, tune: 8 },
    pad: { w: 'flute', a: 0.3, rel: 0.5, len: 1, air: 0.22, vib: [3, 0.8, 0.1], lp: [1.5, 2.5], bend: 6, tune: 5 }     // low flutes holding the chord
  };
  var STILL = [0, 9, 0];
  function blow(m, d, f, t, dur, g, o, r, sl) {
    if (m.live > m.hard || !(g > 0)) return;
    var c = m.ctx, a = o.a * (0.75 + 0.5 * r()), on = Math.max(a, dur * (sl & 2 ? 1 : 0.94 + 0.1 * r())), tot = on + o.rel, n = Math.ceil(tot * 60) + 2, dx = tot / (n - 1), P = new Float32Array(n), D = new Float32Array(n), F = o.lp && new Float32Array(n),
      vib = o.vib || STILL, vd = vib[0] * (0.6 + 0.8 * r()), vr = 4.7 + r(), v0 = vib[1] * (0.8 + 0.5 * r()), sw = 0.03 + 0.05 * r(), sf = 0.5 + r(), ph = 6.28 * r(), tune = (o.tune || 0) * (2 * r() - 1), sc = sl & 1 ? 0 : (o.scoop || 0) * (0.2 + r()), tilt = 0.25 * (r() - 0.45),
      amp = K.gn(c, 0), head = amp, end = t + tot + 0.02, vp = 0, lo = sl & 1 ? 0.55 : 0, i, x, p, v, osc, ng, band;
    if (o.det) g *= 0.65;
    for (i = 0; i < n; i++) {
      x = i * dx;
      p = (x < a ? lo + (1 - lo) * Math.pow(Math.sin(1.5708 * x / a), 2) : 1) * (1 + sw * Math.sin(6.28 * sf * x + ph) + tilt * x / on);   // the breath arrives, and is never quite steady
      if (x > on) p *= Math.pow(Math.cos(1.5708 * Math.min(1, (x - on) / o.rel)), 2);
      vp += 6.28 * vr * dx * (1 + 0.12 * Math.sin(2.9 * x + ph));                                                          // vibrato comes late, and never twice the same
      v = Math.min(1, Math.max(0, (x - v0) / 0.35)) * Math.sin(vp) * (1 + 0.3 * Math.sin(1.7 * x + 2 * ph));
      P[i] = g * p * (1 + vib[2] * v);
      D[i] = tune + (o.bend || 0) * (p - 1) + sc * Math.exp(-x / 0.035) + vd * v;
      if (F) F[i] = f * (o.lp[0] + o.lp[1] * p);
    }
    P[n - 1] = 0;
    if (o.off) f *= Math.pow(2, ((Math.round(f) * 7) % 13 - 6) * o.off / 7200);
    if (F) { head = K.bq(c, 'lowpass', F[0], 0.6); head.frequency.automationRate = 'k-rate'; head.frequency.setValueCurveAtTime(F, t, tot); head.connect(amp); }
    if (o.bp) { head = K.gn(c, 1); K.chain(head, K.bq(c, 'bandpass', 900, 3), amp); K.chain(head, K.bq(c, 'bandpass', 1800, 3), amp); }
    for (i = 0; i < (o.det ? 2 : 1); i++) {
      osc = c.createOscillator(); osc.setPeriodicWave(wave(m, o.w));
      osc.frequency.value = i ? f * Math.pow(2, o.det / 1200) : f;
      osc.detune.automationRate = 'k-rate'; osc.detune.setValueCurveAtTime(D, t, tot);   // stepped every 3 ms: a third of the cost, and under a cent a step
      if (i) K.chain(osc, K.gn(c, 0.6), head); else osc.connect(head);   // the second reed is the weaker: the pair beats, it never cancels
      osc.start(t); osc.stop(end);
    }
    if (o.air) {                                        // the breath itself, loudest as the note speaks
      band = f < 800 ? 0 : f < 1500 ? 1 : 2; ng = K.gn(c, 0);
      if (!m.air) { m.air = K.nz(m); m.air.start(); m.airF = [1800, 2900, 4600].map(function (hz) { var b = K.bq(c, 'bandpass', hz, 0.6); m.air.connect(b); return b; }); }   // one breath for the whole band, in three bands: a note only opens a gain on it
      ng.gain.setValueAtTime(o.chiff && !(sl & 1) ? o.air * (1 + o.chiff * (0.5 + r())) : o.air, t); ng.gain.setTargetAtTime(o.air, t + 0.01, 0.025);
      ng.gain.setValueAtTime(0, end);
      K.chain(m.airF[band], ng, amp);
      osc.addEventListener('ended', function () { ng.disconnect(); });   // (track() unhooks the amp; this takes the gain off the shared breath)
    }
    amp.gain.setValueCurveAtTime(P, t, tot);
    amp.connect(d);
    K.track(m, osc, amp);
  }

  /* ------------------------------------------------------------------ *
   * The player
   * ------------------------------------------------------------------ */
  var PARTS = ['lead', 'col', 'comp', 'bass', 'perc', 'pad'];
  var PANS = { lead: 0.12, col: -0.3, comp: -0.22, perc: 0.2, pad: 0.25 };
  /* How much of each part goes to the band's small room: close and dry, the tune the driest of all. One table for every theme.
     (The shared room's sends were lead 0.2, col 0.26, comp 0.14, perc 0.07, pad 0.25: each is now a quarter of that or less.) */
  var WET = { lead: 0.004, perc: 0.009, comp: 0.03, col: 0.05, pad: 0.05 };
  /* Level of each instrument at full velocity, and how long a struck or plucked note may ring before it is damped (s). */
  var LEV = { piano: 0.5, guitar: 0.42, uke: 0.3, harp: 0.36, bass: 0.56, kalimba: 0.32, mbox: 0.22, glk: 0.1, flute: 0.14, accordion: 0.1, calliope: 0.12, tuba: 0.3,
    kazoo: 0.3, pad: 0.06, k_kick: 0.5, k_tap: 0.22, k_swirl: 0.14, k_shaker: 0.1, k_rim: 0.2, k_tamb: 0.14, k_snare: 0.22, k_cym: 0.12 };
  var LEADG = { guitar: 1.5, kalimba: 1.2, mbox: 1.5, harp: 3.4 };            // a tune must sit over a comp played on the same instrument
  var RING = { guitar: 1.6, uke: 0.9, harp: 2, piano: 2.2, kalimba: 1.5, mbox: 2.2, glk: 1.3, bass: 1.6 };
  var CTR = { guitar: 57, uke: 67, piano: 58, accordion: 62 };      // where each comping instrument sits
  var SHAPE = { arp: [[0, 2, 1, 2, 3, 2, 1, 2], [0, 1, 2, 3, 2, 1, 2, 1]], broken: [[0, 1, 2, 3, 2, 1]] };
  var HITS = { shell: [4, 12], shellsw: [6, 12], pah: [4, 8], off: [2, 6, 10, 14], mute: [2, 6, 10, 14] }, LEN = { shell: 3, shellsw: 3, pah: 2.2, off: 1.4, mute: 0.7 };
  var STRUM = [[0, 0, 0.85], [4, 0, 0.65], [6, 1, 0.5], [10, 1, 0.55], [12, 0, 0.7], [14, 1, 0.5]];   // down, down-up, up-down-up
  var MOODS = ['title', 'prep', 'day', 'results'], PAR = false;

  function musicCreate(m, mood, seed) {
    var c = m.ctx, mu = { m: m, mood: MOODS.indexOf(mood) < 0 ? 'title' : mood, part: {}, gen: {}, wet: {}, next: 0, step: 0, bar: 0, pass: 0, phn: 0, sec: 1, t0: 0, S: null, ev: [], ei: 0, bpm: 0, sd: 0.2,
      rain: 0, fare: false, res: null, force: null, pend: null, back: null, dead: null, night: 0, fair: false, rnd: rng(seed || 20240607),
      ctl: { loc: 'street', p: null, wet: 0, storm: 0, heat: 0, cloud: 0, speed: 1, parade: false, profit: 0, best: false } }, lfo;
    mu.out = K.gn(c, 1); mu.lp = K.bq(c, 'lowpass', 16000, 0.5); mu.hi = K.bq(c, 'highpass', 130, 0.7); mu.lo = K.bq(c, 'highpass', 104, 0.7);
    K.chain(mu.hi, mu.out, mu.lp, m.music); mu.lo.connect(mu.out);   // only the bass and the kick live under 130 Hz, and nothing under 60
    /* A filter that is handed one channel, then two, then one (a panned part falling silent beside a centred one) starts its second
       channel from nothing each time: one wrong sample, a click. These always work in stereo. */
    [mu.hi, mu.lo, mu.out, mu.lp].forEach(function (n) { n.channelCount = 2; n.channelCountMode = 'explicit'; });
    PARTS.forEach(function (k) {
      var g = mu.part[k] = K.gn(c, 1), to = k === 'bass' || k === 'perc' ? mu.lo : mu.hi;
      if (PANS[k]) K.chain(g, K.pan(c, PANS[k]), to); else g.connect(to);
      if (WET[k]) mu.wet[k] = K.wet(m, g, 'mus', WET[k]);
      mu.gen[k] = K.gn(c, 1); mu.gen[k].connect(g);
    });
    lfo = K.os(c, 'sine', 0.7); mu.trem = K.gn(c, 0); K.chain(lfo, mu.trem, mu.part.pad.gain); lfo.start();   // the pad's slow shimmer in a heat wave
    return mu;
  }
  /* Notes play into a set of gains that belongs to the current theme. A change of theme fades that set out and starts a
     fresh one, so a held chord of the old key can never come back under the new tune. */
  function cut(mu, t, gap) {
    var c = mu.m.ctx;
    if (mu.dead) PARTS.forEach(function (k) { mu.dead[k].disconnect(); });
    mu.dead = mu.S ? mu.gen : null;
    if (mu.S) {
      PARTS.forEach(function (k) { mu.gen[k].gain.setTargetAtTime(0, t, 0.14); });
      mu.gen = {};
      PARTS.forEach(function (k) { mu.gen[k] = K.gn(c, 1); mu.gen[k].connect(mu.part[k]); });
    }
    mu.S = null; mu.back = null; mu.next = t + (gap || 0);
  }
  function musicMood(mu, mood, t) {
    if (MOODS.indexOf(mood) < 0 || mood === mu.mood) return;
    mu.mood = mood; mu.force = null; mu.pass = mu.phn = 0; mu.rain = 0; mu.fare = false; mu.t0 = t; mu.ctl.parade = false;
    mu.res = mood === 'results' ? (mu.ctl.profit > 0.004 ? 'good' : mu.ctl.profit < -0.004 ? 'bad' : null) : null;
    cut(mu, t, 0.65);
  }
  function musicTint(mu, night, fair) { mu.night = night || 0; mu.fair = !!fair; }
  function musicTheme(mu, id, t) { mu.force = TH[id] ? id : null; mu.pass = 0; cut(mu, t || 0, mu.S ? 0.65 : 0); }
  function place(mu) { var l = mu.fair ? 'carnival' : mu.ctl.loc; return LOCS.indexOf(l) < 0 ? 'street' : l; }
  function themeFor(mu) {
    var md = mu.mood;
    return mu.force || (md === 'title' || md === 'prep' ? md : md === 'results' ? mu.res || 'night' : PAR || mu.ctl.parade ? 'parade' : mu.rain ? 'rain' : place(mu));
  }
  function section(mu, t) { var p = mu.ctl.p == null ? (t - mu.t0) / 75 : mu.ctl.p; return p < 0.1 ? 0 : p < 0.5 ? 1 : p < 0.78 ? 2 : 3; }
  function enter(mu, t) {                               // start whatever should be playing now; a place's theme starts in the half the hour asks for
    var w = themeFor(mu), day = mu.mood === 'day' && !mu.force;
    mu.sec = day ? section(mu, t) : 1;
    begin(mu, w, day && mu.sec === 2 && LOCS.indexOf(w) >= 0 ? 2 * (TH[w].ph || 4) : 0, t);
  }
  function begin(mu, id, bar, t) {
    var th = mu.S = score(id), base = mu.mood === 'prep' ? 0 : mu.mood === 'title' ? 5 : score(place(mu)).tonic;
    mu.id = id; mu.bar = bar || 0; mu.step = 0; mu.bpm = 0;
    mu.tr = th.tp ? (base + 13) % 12 - 6 : 0;           // themes that travel are written for Maple Street (F) and move with the place's key
    mu.out.gain.setTargetAtTime(th.lv || 1, t, 0.03);
    ['guitar', 'piano', 'bass', 'mbox', 'kalimba', 'kit', 'harp', 'glk'].forEach(K.need);
  }
  /* The end of a bar: what comes next? An insert (Sam) first; then a change of theme at the end of a phrase; inside a place's theme
     the day is a song, and the hour picks the half; otherwise the theme loops. */
  function advance(mu, t) {
    var th = mu.S, c = mu.ctl, n = th.n, ph = th.ph || 4, b = mu.bar + 1, day = mu.mood === 'day' && !mu.force, w, sec, half, sv;
    if (mu.back) {
      if (b < 2) { mu.bar = b; return; }
      sv = mu.back; mu.back = null; begin(mu, sv.id, sv.bar, t); return;
    }
    if (mu.pend && TH[mu.pend]) { sv = { id: mu.id, bar: b % n }; w = mu.pend; mu.pend = null; begin(mu, w, 0, t); mu.back = sv; return; }
    if (!day) mu.rain = 0;
    else if (c.wet > 0.35) { mu.rain = 1; mu.fare = false; } else if (c.wet < 0.25 && mu.rain === 1) mu.rain = mu.id === 'rain' ? 2 : 0;
    if (th.once && b >= n) mu.res = null;
    w = themeFor(mu);
    if (mu.id === 'rain' && mu.rain === 2) {            // the shower has passed: the major last phrase once, then home
      if (b % ph === 0) { if (mu.fare) { mu.rain = 0; mu.fare = false; w = themeFor(mu); } else { mu.fare = true; b = 12; } }
      if (mu.rain) { mu.bar = b; return; }
    }
    sec = day ? section(mu, t) : 1; half = sec === 2 ? 1 : 0;
    if (w !== mu.id || (th.once && b >= n)) {
      if (b % ph === 0 || b >= n || mu.id === 'parade') { mu.pass++; enter(mu, t); return; }
    } else if (day && LOCS.indexOf(mu.id) >= 0) {
      if (b % ph === 0 || (c.speed > 1 && b % (ph / 2) === 0 && sec !== mu.sec)) {
        if (b % ph !== 0 || b >= n || (Math.floor(b / ph) >> 1) !== half) b = half * 2 * ph;
        if (b === half * 2 * ph) mu.pass++;
        mu.sec = sec; mu.phn++;
      }
    }
    if (b >= n) { b = 0; mu.pass++; }
    mu.bar = b;
  }
  /* Tonight's arrangement of this bar: the theme's own, then what the hour and the weather do to it. */
  function arrange(mu, th, b, t) {
    var a = th.arr(b, mu.pass, mu), c = mu.ctl, ph = th.ph || 4, lpf = 16000, heat = 0, k, pc2;
    if (mu.mood === 'day' && !mu.force && LOCS.indexOf(mu.id) >= 0) {
      if (mu.sec === 0 && b % ph < 2) { a.bass = a.perc = a.mar = null; a.auto = 0; }               // dawn: the tune and its comp; the band joins at bar 3
      if (mu.sec === 3) { a.lead = a.lead === 'piano' || th.gold ? 'mbox' : 'piano'; a.oct = a.lead === 'mbox' && th.id !== 'carnival' ? 12 : 0; a.harm = a.dbl = null; a.perc = P.gold[th.bar]; lpf = 7000; }
      if (mu.sec === 1 && mu.phn === 2) a.lead = a.dbl = null;                                         // a breather: the comp carries one phrase
      if (c.heat > 0.5) {
        heat = 0.3; a.pad = a.pad || 0.5; a.mar = null;
        if (a.perc && a.perc.shaker) { pc2 = {}; for (k in a.perc) if (k !== 'shaker') pc2[k] = a.perc[k]; a.perc = pc2; }
      } else if (c.cloud > 0.6 && !mu.rain) { if (a.lead) { a.lead = 'piano'; a.oct = 0; a.harm = null; } a.pad = (a.pad || 0.5) * 1.26; lpf = Math.min(lpf, 9000); }
    } else if (!th.once && !mu.back && mu.pass % 4 === 3 && b < 4) a.lead = a.dbl = null;
    if (mu.back && th.id === 'sam') { a.comp = null; a.bass = 'whole'; }                               // the band steps aside: a bass pedal under his tune
    if (th.id === 'rain') { lpf = 6000; if (c.storm > 0.5) { a.lead = 'piano'; a.bass = null; a.drip = 0; a.lv = 0.7; } }
    mu.lp.frequency.setTargetAtTime(lpf, t, 0.8);
    mu.trem.gain.setTargetAtTime(heat, t, 0.5);
    return a;
  }

  function swing(s, u) { var q = u % 4, b = u - q; return s ? b + (q < 2 ? q * (1 + s) : 2 + 2 * s + (q - 2) * (1 - s)) : u; }
  function accent(th, u) { var x = u % th.bar; return x === 0 ? 1 : (th.bar === 16 && x === 8) || (th.beat === 6 && x === 6) ? 0.9 : x % th.beat === 0 ? 0.84 : 0.75; }
  function near(p, ctr) { return p + 12 * Math.round((ctr - p) / 12); }
  function voic(c, ctr) {                               // four notes of the chord, each in the octave nearest ctr: neighbouring chords move by step
    var v = c.iv.slice(-4).map(function (i) { return near(c.root + i, ctr); }).sort(function (x, y) { return x - y; });
    if (v.length < 4) v.push(v[0] + 12);
    return v;
  }
  function shell(c, ctr) {                              // the third and the seventh (or what stands in for them)
    function has(l) { for (var i = 0; i < l.length; i++) if (c.iv.indexOf(l[i]) >= 0) return l[i]; return 7; }
    return [near(c.root + has([4, 3, 5]), ctr), near(c.root + has([10, 11, 9, 14]), ctr + 4)];
  }
  function stepIn(S, n, dir, k) { while (k > 0) { n += dir; if (S.indexOf((n % 12 + 12) % 12) >= 0) k--; } return n; }
  function chordAt(H, u) { return H.length > 1 && u >= H[1].at ? H[1] : H[0]; }

  /** Write one bar for the whole band into mu.ev: [unit, part, instrument, midi, length in units, velocity, seconds off the grid]. */
  function plan(mu, t) {
    var th = mu.S, b = mu.bar, tr = mu.tr, H = th.H[b], M = th.M[b], C = th.C[b], a = mu.arr = arrange(mu, th, b, t), ev = mu.ev = [], r = mu.rnd, bar = th.bar, hb = bar / H.length,
      sw = th.sw + (mu.ctl.heat > 0.5 && th.sw ? 0.03 : 0), dyn = (a.lv || 1) * (th.dyn ? (+th.dyn.charAt(b) || 6) / 7 : 1), nx = th.H[(b + 1) % th.n][0], i, j, k, e, c, v, n, s, u, x, last;
    function jit(x) { return (r() * 2 - 1) * x; }
    function E(u, part, inst, n, len, vel, dt, sl) { ev.push([swing(sw, u), part, inst, inst.charAt(1) === '_' ? n : n + tr, len, vel * (0.92 + 0.16 * r()), dt || 0, sl || 0]); }
    function tied(p, q) { return p && q && p[0] + p[2] === q[0] && p[1] !== q[1] && Math.abs(p[1] - q[1]) < 3; }   // a step apart with no rest between: a player takes the pair in one breath
    function low(c, iv, ctr) { return near(iv < 0 ? c.bass : c.root + iv, ctr); }
    function bt() { return 0.004 + jit(0.004); }
    mu.ei = 0; mu.lay = 0.7 * (mu.lay || 0) + jit(0.007);   // the tune leans a little behind or ahead of the band, and drifts
    if (mu.log) mu.log.push([t, th.id, b, mu.sec, tr]);     // tests: when each bar began
    K.setKey(mu.m, th.tonic + tr, H[0].pcs.map(function (p) { return (p + tr + 12) % 12; }), t, th.minor);
    // the tune
    if (a.lead) for (i = 0; i < M.length; i++) {
      e = M[i]; c = chordAt(H, e[0]); n = e[1] + fit(th, a.lead, a.oct || 0, tr); v = dyn * accent(th, e[0]) * (1 + 0.012 * (e[1] - 72));
      v *= (LEADG[a.lead] || 1) * (a.lg || 1);
      x = LIVE[a.lead] ? (tied(M[i - 1], e) && !tied(M[i - 2], M[i - 1]) ? 1 : 0) + (tied(e, M[i + 1]) && !tied(M[i - 1], e) ? 2 : 0) : 0;
      E(e[0], 'lead', a.lead, n, e[2], v, mu.lay + jit(0.006), x);
      if (a.harm) E(e[0], 'lead', a.lead, stepIn(c.S, n, -1, a.harm), e[2], v * 0.6, mu.lay + jit(0.009), x);
      if (a.dbl) E(e[0], 'col', a.dbl[0], e[1] + a.dbl[1], e[2], v * a.dbl[2], 0.008 + jit(0.005));
      if (RING[a.lead] && e[2] >= 6 && r() < 0.2) E(e[0], 'lead', a.lead, stepIn(c.S, n, -1, 1), 0.5, v * 0.5, -0.07);   // a grace note from the step below
    }
    // the written answer, or three chord notes after a long note
    last = M[M.length - 1];
    if (C && C.length && a.ans !== 0) for (i = 0; i < C.length; i++) E(C[i][0], 'col', a.ans || 'kalimba', C[i][1], C[i][2], dyn * 0.8 * accent(th, C[i][0]), jit(0.007));
    else if (a.auto && last && last[2] >= 8) {
      v = voic(chordAt(H, last[0]), last[1] + 9); x = b & 1 ? [2, 0, 1] : [0, 1, 2];
      for (j = 0; j < 3; j++) E(last[0] + (last[2] >= 12 ? 4 : 2) + 2 * j, 'col', 'kalimba', v[x[j]], 3, dyn * (0.5 + 0.06 * j), jit(0.007));
    }
    // the comp
    if (a.comp) for (i = 0; i < H.length; i++) {
      c = H[i]; s = a.comp; v = voic(c, CTR[a.ci] || 57);
      if (SHAPE[s]) { x = SHAPE[s][(b + i) % SHAPE[s].length]; for (k = 0; k < hb / 2; k++) E(c.at + 2 * k, 'comp', a.ci, k || s !== 'arp' ? v[x[k % x.length]] : low(c, -1, 45), 4, dyn * (k % (th.beat / 2) ? 0.55 : k ? 0.68 : 0.85), jit(0.005)); }
      else if (s === 'thumb') for (k = 0; k < hb / 2; k++) E(c.at + 2 * k, 'comp', a.ci, k & 1 ? v[k & 2 ? 3 : 2] : low(c, k & 2 ? (c.slash ? 0 : c.iv[2]) : -1, 45), 3, dyn * (k & 1 ? 0.52 : 0.8), jit(0.005));
      else if (HITS[s]) for (k = 0; k < HITS[s].length; k++) {
        u = HITS[s][k]; x = s.charAt(0) === 's' ? shell(c, 60) : v.slice(1, s === 'pah' ? 4 : 3);
        if (u >= c.at && u < c.at + hb) for (j = 0; j < x.length; j++) E(u, 'comp', a.ci, x[j], LEN[s], dyn * (0.62 - 0.05 * j), 0.004 * j + jit(0.004));
      } else if (s === 'strum') for (k = 0; k < STRUM.length; k++) {
        u = STRUM[k][0]; x = STRUM[k][1] ? v.slice(1).reverse() : v;
        if (u >= c.at && u < c.at + hb) for (j = 0; j < x.length; j++) E(u, 'comp', a.ci, x[j], (k + 1 < STRUM.length ? STRUM[k + 1][0] : 16) - u, dyn * STRUM[k][2] * (1 - 0.06 * j), j * (0.014 + 0.008 * r()));
      } else if (s === 'half') for (k = 0; k * 8 < hb; k++) for (j = 0; j < 2; j++) E(c.at + 8 * k, 'comp', a.ci, v[k % 2 + 2 * j], 8, dyn * (0.6 - 0.08 * j), 0.045 * j + jit(0.005));
      else if (s === 'bar') for (j = 0; j < 3; j++) E(c.at, 'comp', a.ci, v[j], hb, dyn * (0.55 - 0.05 * j), 0.05 * j + jit(0.006));
      else if (s === 'lh') for (k = 0; k * 8 < hb; k++) E(c.at + 8 * k, 'comp', a.ci, k ? low(c, c.slash ? 0 : c.iv[2], 50) : low(c, -1, 43), 8, dyn * (k ? 0.5 : 0.6), jit(0.006));
    }
    // the bass
    if (a.bass) for (i = 0; i < H.length; i++) {
      c = H[i]; s = a.bass; x = a.bi || 'bass'; v = dyn * (a.bv || 1);
      var R = low(c, -1, 46), N = low(i + 1 < H.length ? H[i + 1] : nx, -1, 46), F = near(c.slash ? c.root : c.root + c.iv[2], R + 5), T = near(c.root + c.iv[1], R + 3), ap = N + (R > N ? 1 : -1), full = hb === bar;
      if (s === 'half') { E(c.at, 'bass', x, R, full ? 8 : hb, v * 0.85, bt()); if (full) E(c.at + 8, 'bass', x, F, 8, v * 0.7, bt()); }
      else if (s === 'two') { E(c.at, 'bass', x, R, 7, v * 0.9, bt()); if (full) E(c.at + 8, 'bass', x, F, b & 1 ? 5.5 : 7, v * 0.75, bt()); if (b & 1 && i === H.length - 1) E(bar - 2, 'bass', x, ap, 2, v * 0.6, bt()); }
      else if (s === 'dot') { E(c.at, 'bass', x, R, full ? 5.5 : hb, v * 0.9, bt()); if (full) E(c.at + 6, 'bass', x, F, 5.5, v * 0.7, bt()); }
      else if (s === 'tumbao') { E(c.at, 'bass', x, R, 5, v * 0.9, bt()); if (full) { E(c.at + 6, 'bass', x, F, 5, v * 0.7, bt()); E(c.at + 12, 'bass', x, N, 4, v * 0.75, bt()); } else E(c.at + 6, 'bass', x, N, 2, v * 0.7, bt()); }
      else if (s === 'walk') { if (full) [R, T, F, ap].forEach(function (n, q) { E(c.at + 4 * q, 'bass', x, n, 3.8, v * (q ? 0.72 : 0.9), bt()); }); else { E(c.at, 'bass', x, R, 3.8, v * 0.85, bt()); E(c.at + 4, 'bass', x, ap, 3.8, v * 0.7, bt()); } }
      else if (s === 'oom') E(c.at, 'bass', x, b && th.H[b - 1][0].sym === c.sym && b & 1 ? F - 12 : R, 3.5, v * 0.9, bt());
      else if (s === 'whole') E(c.at, 'bass', x, R, hb, v * 0.8, bt());
      else if (s === 'r5') { E(c.at, 'bass', x, R, 3, v * 0.9, bt()); if (full) E(c.at + 8, 'bass', x, F - 12, 3, v * 0.8, bt()); }
      else if (s === 'stac') for (k = 0; k * 4 < hb; k++) E(c.at + 4 * k, 'bass', x, k & 1 ? F - 12 : R, 1.5, v * (k ? 0.7 : 0.9), bt());
    }
    // percussion, pad, and the small colours
    if (a.perc) for (k in a.perc) for (s = a.perc[k], u = 0; u < s.length; u++) if (s.charAt(u) !== '.') E(u, 'perc', 'k_' + k, th.id === 'sam' && u % 8 ? -5 : 0, 1, dyn * s.charAt(u) / 9, jit(0.003));
    if (a.pad) for (i = 0; i < H.length; i++) for (v = voic(H[i], 60), j = 0; j < (a.harm ? 2 : 3); j++) E(H[i].at, 'pad', 'pad', v[j], hb + 1, dyn * a.pad * 0.8, 0.02 + jit(0.02));
    /* the harp, where a pad once sat: a chord rolled upward (ROLL), or single strings on the units named (the waltz's second and third beats) */
    if (a.harp) for (i = 0; i < H.length; i++) for (v = voic(H[i], 65), j = 0; j < a.harp.length; j++) {
      u = a.harp[j];
      if (u < hb) E(H[i].at + u, 'col', 'harp', v[u ? (j + b) % 3 + 1 : j], u ? 6 : hb, dyn * (0.4 + 0.04 * j), (u ? 0 : 0.045 * j) + jit(0.006));
    }
    if (a.drip) for (j = 0, n = 2 + (r() < 0.5 ? 1 : 0); j < n; j++) E(r() * (bar - 1), 'col', 'mbox', near(th.tonic + (th.minor ? 3 : 0) + [7, 9, 12][r() * 3 | 0], 86), 4, dyn * (0.3 + 0.25 * r()), 0);   // drips: the fifth, sixth and octave, off the grid
    if (a.mar && hb === bar) { v = voic(H[0], 62); E(2, 'col', 'kalimba', v[1], 2, dyn * 0.45, jit(0.006)); E(10, 'col', 'kalimba', v[b & 1 ? 2 : 0], 2, dyn * 0.45, jit(0.006)); }   // a low kalimba as a marimba on the off-beats
    if (a.run) for (j = 0; j < 4; j++) E(bar - 4 + j, 'col', 'glk', stepIn(H[H.length - 1].S, a.run, -1, 4 - j), 1, dyn * (0.4 + 0.08 * j), 0);
    if (a.bell) E(0, 'col', 'glk', a.bell, 4, dyn, 0);
    ev.sort(function (p, q) { return p[0] - q[0]; });
  }
  function play(mu, e, at) {
    var m = mu.m, d = mu.gen[e[1]], inst = e[2], n = e[3], dur = e[4] * mu.sd, g = e[5] * (LEV[inst] || 0.2), L = LIVE[inst], f, ring;
    if (at < m.ctx.currentTime) at = m.ctx.currentTime;
    if (L) blow(m, d, mtof(n), at, Math.max(0.06, dur * (e[7] & 2 ? 1 : L.len)), g, L, mu.rnd, e[7]);
    else if (inst.charAt(1) === '_') {
      if (K.smp(m, d, inst, 60 + n, at, 0, g, { rate: 1 + 0.03 * (mu.rnd() - 0.5) })) return;   // no hand hits a drum twice in the same spot
      K.need('kit');
      if (inst === 'k_kick') K.tone(m, d, 'sine', 150, at, 0.2, g * 0.6, { to: 52, glide: 0.1, a: 0.004 });
      else if (inst === 'k_rim') K.tone(m, d, 'sine', 820, at, 0.06, g * 0.6);
      else K.hiss(m, d, inst === 'k_tap' || inst === 'k_snare' || inst === 'k_swirl' ? 'bandpass' : 'highpass', inst === 'k_tap' || inst === 'k_snare' ? 1900 : inst === 'k_swirl' ? 1200 : 6000, at, inst === 'k_swirl' ? 0.3 : 0.06, g * 0.7, { q: 1.2, a: inst === 'k_swirl' ? 0.15 : 0.004 });
    } else {
      ring = inst === 'bass' || e[4] < 1.01 ? dur : Math.min(RING[inst] || 1.5, Math.max(dur * 1.25, 0.25));
      if (K.smp(m, d, inst, n, at, ring, g, { rel: 0.08, rate: 1 + (inst === 'bass' ? 0.005 : 0.0014) * (mu.rnd() - 0.5) })) return;   // a cent either way (four on the bass): no two notes are the same recording
      K.need(inst); f = mtof(n);                        // not baked yet: the old oscillator voice stands in
      if (inst === 'bass') { K.tone(m, d, 'triangle', f, at, dur, g * 0.6, { a: 0.012 }); K.tone(m, d, 'sine', f * 2, at, dur * 0.8, g * 0.25, { a: 0.012 }); }
      else K.pluck(m, d, f, at, Math.min(ring, 0.9), g * 0.6);
    }
  }
  function tempo(mu, th, s) {
    var c = mu.ctl, k = 1, x;
    if (mu.mood === 'day' && !mu.force) k = (1 + 0.05 * (Math.min(3, c.speed || 1) - 1)) * (mu.sec === 3 ? 0.94 : 1) * (c.heat > 0.5 ? 0.95 : 1);
    if (th.id === 'title') { x = ((mu.bar & 3) + s / th.bar) / 4; k *= 1 + 0.03 * Math.sin(2 * Math.PI * x) - ((mu.bar & 3) === 3 ? 0.06 * s / th.bar : 0); }   // the title breathes with each phrase
    if (th.once && mu.bar === th.n - 1) k *= 1 - 0.1 * s / th.bar;                                   // and a statement slows into its last chord
    return th.bpm * k;
  }
  function musicStep(mu, t) {
    var th, s, sd, e, want;
    if (!mu.S) enter(mu, t);
    th = mu.S; s = mu.step;                             // read after enter(): a new theme starts at its own step 0
    if (s === 0) plan(mu, t);
    want = tempo(mu, th, s);
    mu.bpm = mu.bpm ? mu.bpm + (want - mu.bpm) * 0.35 : want;
    sd = mu.sd = 60 / mu.bpm / (th.beat === 6 ? 6 : 4);
    while (mu.ei < mu.ev.length && mu.ev[mu.ei][0] < s + 1) { e = mu.ev[mu.ei++]; play(mu, e, t + (e[0] - s) * sd + e[6]); }
    if (++mu.step >= th.bar) { mu.step = 0; advance(mu, t + sd); }
    mu.next = t + sd;
  }
  function musicRun(mu, until) { while (mu.next < until) musicStep(mu, mu.next); }

  /* ------------------------------------------------------------------ *
   * Live: take the music over from audio.js's old sequencer and follow the game
   * ------------------------------------------------------------------ */
  var live = null, timer = 0, warned = false, profit = 0, best = false;
  function follow(mu) {
    var st = SS.state, e = SS.env, wx = (e && e.weather) || NONE, c = mu.ctl, s = st && st.settings;
    c.loc = (e && e.loc) || (st && st.location) || 'street';
    c.p = st && st.today && typeof st.today.t === 'number' ? st.today.t : null;
    c.wet = wx.wet || 0; c.storm = wx.storm || 0; c.heat = wx.heat || 0; c.cloud = wx.cloud || 0;
    c.speed = s && s.speed > 0 ? s.speed : 1; c.profit = profit; c.best = best;
  }
  function tick() {
    var s = A.state(), now;
    if (!s.mix || !s.ctx || s.ctx.state !== 'running') return;
    try {
      if (s.mus) s.mus.next = Infinity;                 // audio.js's old sequencer never gets a turn again
      if (!live || live.m !== s.mix) {
        live = musicCreate(s.mix, SS.state && MOODS.indexOf(SS.state.phase) >= 0 ? SS.state.phase : 'title', Date.now() & 0xffffff);
        if (s.mus) for (var k in s.mus.part) s.mus.part[k].disconnect();
      }
      if (!setting('music')) { live.off = true; return; }
      now = s.ctx.currentTime;
      if (live.off || live.next < now) { live.off = false; live.next = Math.max(live.next, now + 0.05); }
      follow(live);
      musicRun(live, now + 0.25);
    } catch (e) {
      if (!warned) { warned = true; if (root.console) console.error('[SS.Music] scheduler', e); }
    }
  }
  function grab() { var s = A.state(); if (s.mix) { if (s.mus) s.mus.next = Infinity; if (!timer) { timer = setInterval(tick, 80); tick(); } } }   // (works too once the old sequencer is deleted from audio.js)
  if (root.document && root.document.addEventListener) {
    // audio.js makes its context on a gesture; look right after it has, and before its first tick can play a note
    ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function (e) { root.document.addEventListener(e, function () { if (!timer) setTimeout(grab, 0); }, { capture: true, passive: true }); });
  }
  function on(evt, fn) { if (SS.on) SS.on(evt, function (p) { try { fn(p || NONE); } catch (e) { /* music is optional */ } }); }
  function now() { return live.m.ctx.currentTime; }
  on('phase', function (p) { if (live) { follow(live); musicMood(live, p.to, now()); } });
  on('day:end', function (p) { var r = p.result || NONE; profit = +r.profit || 0; best = !!r.bestDay; });
  on('parade:start', function () {                      // audio.js plays the whistle, the roll and the pickup; the march lands on its chord
    if (!live || live.mood !== 'day') return;
    live.ctl.parade = true; cut(live, now(), setting('sfx') ? 1.872 : 0);   // with effects off there is no pickup to wait for
  });
  on('parade:end', function () { if (live) live.ctl.parade = false; });
  on('sam:arrive', function () { if (live) live.pend = 'sam'; });
  on('sam:join', function () { if (live) live.pend = 'join'; });

  A.musicCreate = musicCreate; A.musicMood = musicMood; A.musicTint = musicTint; A.musicRun = musicRun; A.musicTheme = musicTheme;
  A.parade = function (v) { PAR = !!v; };
  A.themes = Object.keys(TH).filter(function (k) { return !TH[k].hide; });
  A.band = { LEV: LEV, LIVE: LIVE, STR: STR, TINE: TINE, KIT: KIT, WET: WET, cut: cut, live: function () { return live; } };
})();
