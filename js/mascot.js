/* Squeeze Street — mascot.js: Squeezy, the lemon mascot. ONE model (the parts below) for every place he shows up:
 * the canvas scene (stand signs, the statue, the truck), the DOM (stickers in tips, toasts, banners and cards) and
 * the brand files (brand/concepts/mascot/build.js builds the mark, the logo and the favicon from these same parts).
 *
 * THE MODEL SHEET
 *   Body   a chubby lemon lying on its side, tilted 20 degrees so the stem end points up and right. Lemon yellow, one
 *          amber shade crescent lower right, one pale shine upper left, a few peel pores. Hero ink outline.
 *   Leaf   one green leaf quiff sweeping up and back from the stem nub: lit half, shaded half, one vein.
 *   Face   sunglasses slid down the nose with the eyes peering over them (left eye heavy lidded, right eye wide, right
 *          brow up), and a big grin with teeth and a coral tongue. The face barely tilts, so it always reads.
 *   Hands  white mitten gloves on short ink arms. They only come out to gesture: one up in the top left, one down in the
 *          bottom right (the two corners the tilted lemon leaves free). No legs: he is a sticker, he sits or floats.
 *   Poses  talk (the mark), wave, cheer, wow, think, wink, worried (= sad), proud, sleepy (= sleep), point.
 *   Outfit 'ceo' = top hat and bow tie. Finish gold = the same drawing cast in gold (ink outlines stay ink).
 *   Small  under about 40 px the face is cut down to the shades and the grin (the favicon cut).
 *
 *   SS.Mascot.name                 "Squeezy"
 *   SS.Mascot.poses                the pose names
 *   SS.Mascot.svg                  the mark as an SVG string (512x512 viewBox, no ids), for innerHTML
 *   SS.Mascot.svgFor(pose, opts)   any pose as an SVG string. opts {outfit: 'ceo', gold, small, anim: true (he blinks, his
 *                                  leaf sways, a waving hand waves; for <img> only: it carries its own <style>)}
 *   SS.Mascot.src(pose, opts)      the same as a data: URI for an <img>; animated unless reduced motion is on or opts.still
 *   SS.Mascot.sprite(px, opts) -> canvas|null   rasterised at px x px (cached per size and look); null until its image has loaded
 *   SS.Mascot.draw(ctx, x, y, size, opts)       centred at (x, y), size px wide; a no-op until loaded
 *       opts {rot, alpha, outfit: 'ceo', gold: true, pose: 'cheer' ...,
 *             t: seconds (idle life: he breathes and blinks; leave it out for reduced motion), seed: offsets the loop}
 *   Any <span class="sq sq--POSE"><img></span> sticker (SS.UI.squeezy) is given the art for its pose as it enters the page.
 *   SS.ICONS.squeezy               the small cut as an icon: SS.icon('squeezy') works wherever an icon name does
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis, SS = (root.SS = root.SS || {});
  var ART = SS.ART, P = ART.pal;

  /* ---- the parts, in the character frame: centre (0,0), about 470 x 470 with the leaf ---- */
  var M = {
    BODY_ROT: -20,   // the body leans; the face (rotate -4, up 6) barely does
    BODY: 'M-234 0C-234 -24 -196 -30 -178 -34.5C-184 -93 -99.7 -150 0 -150C99.7 -150 184 -93 178 -34.5C196 -30 234 -24 234 0C234 24 196 30 178 34.5C184 93 99.7 150 0 150C-99.7 150 -184 93 -178 34.5C-196 30 -234 24 -234 0Z',
    SHADE: 'M-178 34.5C-184 93 -99.7 150 0 150C99.7 150 184 93 178 34.5C158 93 89 120 0 120C-89 120 -148 99 -178 34.5Z',
    SHINE: 'M-140 -70C-116 -106 -72 -124 -30 -127',
    RIM: 'M-157 -28C-152 -88 -88 -127 4 -129',   // gold only: the lit edge of cast metal
    PORES: [[-150, 34], [-132, 62], [150, 50], [126, 84], [160, 18]],
    LEAF: 'M176 -70C256 -136 216 -268 34 -264C104 -238 108 -150 150 -90Z',
    LEAF_VEIN: 'M162 -104C178 -180 142 -232 78 -252',
    LEAF_SHADE: 'M176 -70C256 -136 216 -268 34 -264L78 -252C142 -232 178 -180 162 -104Z',   // the half away from the light
    LEAF_PIVOT: [163, -80],
    EYE_L: 'M-110 4V-28Q-78 -46 -42 -30V4Z',
    EYE_R: 'M44 4V-36C44 -58 60 -68 78 -68C96 -68 112 -58 112 -36V4Z',
    LID_L: 'M-110 -28Q-78 -46 -42 -30',
    SHUT_L: 'M-102 -12Q-76 -30 -50 -12', SHUT_R: 'M52 -12Q78 -30 104 -12',
    PUPILS: [[-66, -16, 13], [84, -22, 14]],
    BROW_L: 'M-110 -78Q-78 -88 -44 -76',
    BROW_R: 'M40 -94Q74 -118 110 -96',
    LENS_L: 'M-128 0H-22C-20 34 -38 50 -75 50C-112 50 -130 34 -128 0Z',
    LENS_R: 'M22 0H128C130 34 112 50 75 50C38 50 20 34 22 0Z',
    BRIDGE: 'M-26 4Q0 -6 26 4',
    ARMS: 'M-128 2L-158 -6M128 2L160 -8',
    GLINT: 'M-106 16l14 -9M-100 33l30 -20M44 16l14 -9M50 33l30 -20',
    MOUTH: 'M-64 74C-26 90 38 86 84 58C82 104 44 128 6 126C-32 124 -60 104 -64 74Z',
    TEETH: 'M-56 80C-22 94 38 90 78 66C78 72 76 78 73 84C38 102 -24 104 -52 92C-54 88 -56 84 -56 80Z',
    TONGUE: 'M-26 116C-12 100 28 96 46 108C30 124 -2 128 -26 116Z'
  };
  /* eyes per look: [white, pupil [x, y, r], line] for the left and the right eye (a line alone = a shut eye) */
  var ROUND_L = 'M-110 -26C-110 -50 -96 -64 -77 -64C-58 -64 -44 -50 -44 -26C-44 -2 -58 12 -77 12C-96 12 -110 -2 -110 -26Z',
    ROUND_R = 'M44 -28C44 -54 59 -70 78 -70C97 -70 112 -54 112 -28C112 -2 97 14 78 14C59 14 44 -2 44 -28Z';
  var EYES = {
    open: [[M.EYE_L, M.PUPILS[0], M.LID_L], [M.EYE_R, M.PUPILS[1]]],
    up: [[M.EYE_L, [-74, -18, 12], M.LID_L], [M.EYE_R, [70, -42, 13]]],
    side: [[M.EYE_L, [-58, -14, 13], M.LID_L], [M.EYE_R, [93, -24, 13]]],
    wide: [[ROUND_L, [-77, -28, 11]], [ROUND_R, [78, -30, 11]]],
    worry: [[ROUND_L, [-68, -12, 12]], [ROUND_R, [68, -12, 12]]],
    wink: [[M.EYE_L, M.PUPILS[0], M.LID_L], [null, null, M.SHUT_R]],
    happy: [[null, null, M.SHUT_L], [null, null, M.SHUT_R]],
    sleep: [[null, null, 'M-102 -24Q-76 -2 -50 -24'], [null, null, 'M52 -24Q78 -2 104 -24']],
    none: [[], []]
  };
  var BROWS = {
    cool: [M.BROW_L, M.BROW_R],
    up: ['M-112 -90Q-80 -112 -46 -94', M.BROW_R],
    high: ['M-114 -98Q-80 -120 -46 -102', 'M42 -104Q76 -126 112 -106'],
    worry: ['M-114 -84Q-84 -100 -48 -106', 'M44 -112Q78 -108 114 -90'],
    flat: [M.BROW_L, 'M42 -84Q76 -94 110 -82'],
    think: ['M-110 -68Q-78 -74 -44 -62', M.BROW_R]
  };
  /* mouths: [ink shape, teeth, tongue] or [line] */
  var MOUTHS = {
    grin: [M.MOUTH, M.TEETH, M.TONGUE],
    laugh: ['M-72 66C-30 84 42 80 92 48C96 108 54 138 8 136C-38 134 -72 110 -72 66Z',
      'M-64 72C-28 88 42 84 86 56C86 64 84 70 81 76C42 96 -26 98 -60 86C-62 82 -64 76 -64 72Z',
      'M-36 120C-16 98 38 94 60 110C38 134 -10 138 -36 120Z'],
    oh: ['M10 64C30 64 40 80 40 98C40 116 30 132 10 132C-10 132 -20 116 -20 98C-20 80 -10 64 10 64Z', null,
      'M-10 114C0 102 20 102 30 114C22 128 -2 128 -10 114Z'],
    snore: ['M14 86C23 86 28 93 28 101C28 109 23 116 14 116C5 116 0 109 0 101C0 93 5 86 14 86Z'],
    smirk: ['M-34 92Q14 108 62 76M62 76q10 -6 10 -18'],
    smug: ['M-60 76C-20 104 46 100 88 60M-60 76q-10 -4 -14 -14M88 60q10 -6 10 -18'],
    frown: ['M-50 106q17 -20 34 -3t34 -3t34 -5']
  };
  /* gloves, in their own frame (palm at 0,0, fingers up, about 110 across): [outline, finger lines] */
  var HANDS = {
    open: ['M-22 52C-36 42 -42 28 -42 14C-56 12 -68 0 -64 -14C-60 -26 -46 -24 -42 -14V-34a14 14 0 0 1 28 0v-8a14 14 0 0 1 28 0v10a14 14 0 0 1 28 0V14C42 30 36 44 22 52Z', 'M-14 -34V-12M14 -32V-10'],
    fist: ['M-26 48C-40 38 -44 22 -44 4V-14a15 14 0 0 1 30 -6a15 14 0 0 1 30 -2a14 14 0 0 1 28 6V4C44 22 40 38 26 48Z', 'M-14 -20V-6M16 -22V-8M-42 12Q-10 2 12 20'],
    thumb: ['M-40 -6C-42 -30 -36 -64 -20 -64C-4 -64 0 -44 0 -26C22 -30 46 -24 46 -2C48 22 40 42 14 44C-14 48 -40 40 -40 14Z', 'M12 0H44M12 20H42'],
    point: ['M-42 0C-44 -28 -30 -46 -6 -46L78 -46C100 -46 100 -12 78 -12L40 -12C48 6 46 30 30 40C10 50 -20 48 -34 36C-42 28 -42 14 -42 0Z', 'M8 8H42M6 26H36']
  };
  var DROP = 'M0 -30C-14 -8 -22 4 -22 14a22 22 0 0 0 44 0C22 4 14 -8 0 -30Z',
    STAR = 'M0 -26C3 -7 7 -3 26 0C7 3 3 7 0 26C-3 7 -7 3 -26 0C-7 -3 -3 -7 0 -26Z';
  /* poses. hands: {k: glove, x, y, r: degrees, s: size, f: -1 mirrors it, arm: the ink arm behind the body, an: [class, pivot x, y]}
     Everything stays inside x -240..240, y -285..190 (the 512 box less the outline and the drop), so nothing is ever cut off. */
  var UP = 'M-124 -58Q-166 -84 -156 -132';
  var POSES = {
    talk: {},
    wave: { hands: [{ k: 'open', x: -160, y: -196, r: -12, s: 1.22, f: -1, arm: UP, an: ['wv', -132, -66] }], ticks: 'M-74 -236q14 -14 12 -36M-52 -208q24 -12 28 -36' },
    cheer: { eyes: 'happy', brows: 'up', mouth: 'laugh', hands: [{ k: 'fist', x: -160, y: -196, r: -8, s: 1.22, arm: UP, an: ['pm', 0, 0] }, { k: 'open', x: 178, y: 108, r: 22, s: 1.0 }], ticks: 'M-222 -146l-12 -8M-228 -196h-10M-92 -236l8 -12M-84 -196l14 -6' },
    wow: { eyes: 'wide', brows: 'high', mouth: 'oh', shades: 'translate(0 24) rotate(4)', hands: [{ k: 'open', x: -152, y: 96, r: 20, s: 1.0 }, { k: 'open', x: 164, y: 70, r: -24, s: 1.0, f: -1 }] },
    think: { eyes: 'up', brows: 'think', mouth: 'smirk', hands: [{ k: 'point', x: 112, y: 116, r: -76, s: 1.0 }] },
    wink: { eyes: 'wink', hands: [{ k: 'point', x: 128, y: 128, r: -20, s: 1.0 }], star: [146, -44, 0.9] },
    worried: { eyes: 'worry', brows: 'worry', mouth: 'frown', shades: 'translate(0 12) rotate(5)', sweat: [-176, -132] },
    proud: { eyes: 'none', mouth: 'smug', shades: 'translate(0 -42)', spark: [120, -36], hands: [{ k: 'thumb', x: 178, y: 110, r: 8, s: 1.1 }] },
    sleepy: { eyes: 'sleep', brows: 'flat', mouth: 'snore', shades: 'translate(-2 16) rotate(-5)', bubble: [64, 92] },
    point: { eyes: 'side', hands: [{ k: 'point', x: 124, y: 130, r: -6, s: 1.0 }] }
  };
  POSES.sad = POSES.worried; POSES.sleep = POSES.sleepy;

  function r1(v) { return Math.round(v * 10) / 10; }
  /** the colours of a finish: paint, or the same drawing cast in gold */
  function tones(gold) {
    var mix = ART.mix;
    var au = mix(P.gold, P.goldDeep, 0.3), dk = ART.shade(P.goldDeep, 0.75);   // cast gold sits deeper than lemon peel, so the two never look alike
    return gold ? {
      body: au, shade: P.goldDeep, shine: P.goldPale, leaf: au, leafSh: P.goldDeep, vein: P.goldDeep,
      white: P.goldPale, pupil: dk, lens: dk, glint: P.goldPale, mouth: dk, tongue: au,
      glove: P.goldPale, gloveSh: P.gold, hat: P.goldDeep, hatHi: au, band: P.goldPale, bandSh: P.gold, bow: au, bowSh: P.goldDeep,
      drop: P.goldPale, bubble: P.goldPale
    } : {
      body: P.lemon, shade: P.lemonDeep, shine: P.lemonPale, leaf: P.leaf, leafSh: mix(P.leaf, P.leafDeep, 0.5), vein: P.leafDeep,
      white: P.paper, pupil: P.ink, lens: P.ink, glint: P.paper, mouth: P.ink, tongue: P.coral,
      glove: P.paper, gloveSh: mix(P.paper, P.inkFaint, 0.7), hat: mix(P.ink, P.inkSoft, 0.25), hatHi: mix(P.ink, P.inkSoft, 0.6), band: P.lemon, bandSh: P.lemonDeep, bow: P.coral, bowSh: P.coralDeep,
      drop: P.sky, bubble: ART.tint(P.sky, 0.6)
    };
  }
  /** a group that CSS can turn about (x, y): its pivot is its own origin, so transform-origin 0 0 works in every browser */
  function piv(cls, x, y, inner) {
    return '<g transform="translate(' + x + ' ' + y + ')"><g class="' + cls + '"><g transform="translate(' + (-x) + ' ' + (-y) + ')">' + inner + '</g></g></g>';
  }
  /** the character in its own frame -> {shadow, art}. o: t (visible outline), s (shadow drop), small, gold, outfit, anim, blink */
  function chr(pose, o) {
    var p = POSES[pose] || POSES.talk, t = r1(o.t), s = r1(o.s), ti = r1(t * 0.62), c = tones(o.gold), INK = P.ink, anim = !!o.anim;
    function rot(b) { return '<g transform="rotate(' + M.BODY_ROT + ')">' + b + '</g>'; }
    function line(d, w, col) { return '<path d="' + d + '" fill="none" stroke="' + (col || INK) + '" stroke-width="' + r1(w) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
    function fill(d, col) { return '<path d="' + d + '" fill="' + col + '"/>'; }
    function wrap(an, inner) { return anim && an ? piv(an[0], an[1], an[2], inner) : inner; }
    var LP = M.LEAF_PIVOT, sil = '', back = '', front = '', i, h, G, tf;

    /* hands: an arm goes behind the body with its glove; a glove with no arm rests on the body, in front */
    for (i = 0; p.hands && i < p.hands.length; i++) {
      h = p.hands[i]; G = HANDS[h.k]; var hs = h.s || 1, tg = t * 0.85 / hs;
      tf = '<g transform="translate(' + h.x + ' ' + h.y + ') rotate(' + h.r + ') scale(' + (h.f === -1 ? -hs : hs) + ' ' + hs + ')">';
      var glove = tf + fill(G[0], c.glove) + line('M32 6Q32 30 14 42', tg * 0.55, c.gloveSh) + line(G[1], tg * 0.6) + line(G[0], tg) + '</g>',
        arm = h.arm ? line(h.arm, t * 1.1) : '';
      sil += wrap(h.an, (h.arm ? '<path d="' + h.arm + '" fill="none" stroke-linecap="round"/>' : '') + tf + '<path d="' + G[0] + '" stroke-width="' + r1(tg) + '"/></g>');
      if (h.arm && o.outfit === 'ceo') { back += wrap(h.an, arm); front += wrap(h.an, glove); }   // the hand comes round to the brim: he tips his hat
      else if (h.arm) back += wrap(h.an, arm + glove);
      else front += wrap(h.an, glove);
    }
    if (p.ticks) back += line(p.ticks, ti);

    var leafArt = fill(M.LEAF, c.leaf) + '<path d="' + M.LEAF_SHADE + '" fill="' + c.leafSh + '"/>' + line(M.LEAF_VEIN, t * 0.7, c.vein) + line(M.LEAF, t),
      leaf = anim ? piv('lf', LP[0], LP[1], leafArt) : leafArt,
      leafSil = anim ? piv('lf', LP[0], LP[1], '<path d="' + M.LEAF + '"/>') : '<path d="' + M.LEAF + '"/>';
    var body = rot(fill(M.BODY, c.body) + fill(M.SHADE, c.shade) +
      (o.gold ? line(M.RIM, t * (o.small ? 1 : 0.8), c.shine) + (o.small ? '' : line('M96 112C136 96 160 70 170 40', t * 0.5, c.shine)) : '') +   // cast metal: a bright rim, a bounce light inside the shade
      (o.small || o.gold ? '' : line(M.SHINE, t * 1.1, c.shine)) +
      (o.small ? '' : M.PORES.map(function (q) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + r1(t * 0.32) + '" fill="' + c.shade + '"/>'; }).join('')) +
      line(M.BODY, t));

    /* outfit: top hat on the crown, bow tie at the chin */
    var hat = '', bow = '', HAT = 'M-58 -2L-50 -118Q0 -132 50 -118L58 -2Z', BRIM = 'M-100 0a100 22 0 1 0 200 0a100 22 0 1 0 -200 0Z',
      BOW = 'M-8 -6L-66 -38Q-80 0 -66 38L-8 6ZM8 -6L66 -38Q80 0 66 38L8 6Z', KNOT = 'M-21 0a21 25 0 1 0 42 0a21 25 0 1 0 -42 0Z',
      HAT_AT = '<g transform="translate(-59 -132) rotate(-15)">', BOW_AT = '<g transform="translate(52 145) rotate(-17) scale(.82)">';
    if (o.outfit === 'ceo') {
      hat = HAT_AT + fill(HAT, c.hat) + fill('M-44 -10L-38 -112Q-22 -118 -6 -120L-10 -10Z', c.hatHi) +
        fill('M-56 -26L56 -26L54 -54Q0 -62 -54 -54Z', c.band) + fill('M-55.5 -36h111l.5 10h-112Z', c.bandSh) + line(HAT, t) +
        line('M-56 -26H56M-54 -54Q0 -62 54 -54', t * 0.5) + fill(BRIM, c.hat) + line(BRIM, t) +
        line('M-74 -6Q-50 -14 -24 -15', t * 0.36, c.hatHi) + '</g>';
      bow = BOW_AT + fill(BOW, c.bow) + fill('M-14 10L-62 30Q-66 20 -66 14ZM14 10L62 30Q66 20 66 14Z', c.bowSh) +
        line('M-54 -22L-30 -10M30 -10L54 -22', t * 0.36, o.gold ? c.shine : P.paper) + line(BOW, t * 0.85) + fill(KNOT, c.bow) + line(KNOT, t * 0.85) + '</g>';
      sil += HAT_AT + '<path d="' + HAT + BRIM + '"/></g>' + BOW_AT + '<path d="' + BOW + '"/></g>';
    }

    /* face */
    var face = '<g transform="rotate(-4) translate(0 -6)">', E = EYES[o.blink ? 'happy' : p.eyes || 'open'], B = BROWS[p.brows || 'cool'], mo = MOUTHS[p.mouth || 'grin'];
    function eyes(set) {
      return set.map(function (e) {
        return (e[0] ? fill(e[0], c.white) + line(e[0], ti) : '') + (e[1] ? '<circle cx="' + e[1][0] + '" cy="' + e[1][1] + '" r="' + e[1][2] + '" fill="' + c.pupil + '"/>' : '') + (e[2] ? line(e[2], t) : '');
      }).join('');
    }
    var spark = p.spark || (o.gold ? [120, -36] : null);   // gold always catches the light on the corner of his shades
    var lenses = '<path d="' + M.LENS_L + '" fill="' + c.lens + '"/><path d="' + M.LENS_R + '" fill="' + c.lens + '"/>' + line(M.LENS_L + M.LENS_R, ti);
    if (o.small) {      // shades as one bold band and a white grin: eyes, brows, glints and pores would only be grey noise
      face += '<path d="' + M.LENS_L + 'M-24 4H24' + M.LENS_R + '" fill="' + c.lens + '" stroke="' + INK + '" stroke-width="' + t + '" stroke-linejoin="round"/>' +
        fill(M.MOUTH, c.mouth) + line(M.MOUTH, ti) + fill(M.TEETH, c.white);
    } else {
      if (anim && E === EYES[p.eyes || 'open'] && E[0][0] && E[1][0]) face += '<g class="ey">' + eyes(E) + '</g><g class="ld" opacity="0">' + eyes(EYES.happy) + '</g>';
      else face += eyes(E);
      face += line(B[0], t) + line(B[1], t) +
        (p.shades ? '<g transform="' + p.shades + '">' : '') + line(M.ARMS, t * 0.8) + line(M.BRIDGE, t * 0.8) + lenses + line(M.GLINT, t * 0.42, c.glint) +
        (spark ? '<g transform="translate(' + spark[0] + ' ' + (spark[1] + 42) + ') scale(1.5)">' + fill(STAR, P.paper) + line(STAR, ti * 0.6) + '</g>' : '') +
        (p.shades ? '</g>' : '') +
        (mo.length === 1 && mo[0].indexOf('Z') < 0 ? line(mo[0], t) :
          fill(mo[0], c.mouth) + (mo[1] ? fill(mo[1], c.white) : '') + (mo[2] ? fill(mo[2], c.tongue) : '') + line(mo[0], ti));
      if (p.bubble) face += wrap(['bb', p.bubble[0] - 26, p.bubble[1] - 4], '<circle cx="' + p.bubble[0] + '" cy="' + p.bubble[1] + '" r="30" fill="' + c.bubble + '" stroke="' + INK + '" stroke-width="' + ti + '"/>' +
        line('M' + (p.bubble[0] - 14) + ' ' + (p.bubble[1] - 6) + 'q2 -10 12 -14', t * 0.36, P.paper));
    }
    face += '</g>';
    var extra = '';
    if (p.star && !o.small) extra += '<g transform="translate(' + p.star[0] + ' ' + p.star[1] + ') scale(' + p.star[2] + ')">' + fill(STAR, c.glint) + line(STAR, ti * 0.6 / p.star[2]) + '</g>';
    if (p.sweat && !o.small) extra += wrap(['sw', 0, 0], '<g transform="translate(' + p.sweat[0] + ' ' + p.sweat[1] + ') rotate(-24)">' + fill(DROP, c.drop) + line('M-9 12q0 8 7 11', t * 0.36, P.paper) + line(DROP, t * 0.8) + '</g>');

    return {
      shadow: '<g transform="translate(0 ' + s + ')" fill="' + INK + '" stroke="' + INK + '" stroke-width="' + t + '" stroke-linejoin="round">' + rot('<path d="' + M.BODY + '"/>') + leafSil + sil + '</g>',
      art: back + leaf + body + face + hat + bow + front + extra
    };
  }
  var CSS = '<style>' +
    '.lf{animation:lf 3.2s ease-in-out infinite alternate}@keyframes lf{from{transform:rotate(-3deg)}to{transform:rotate(4deg)}}' +
    '.ey{animation:ey 4.6s linear infinite}@keyframes ey{0%,93.9%{opacity:1}94%,97%{opacity:0}97.1%,100%{opacity:1}}' +
    '.ld{animation:ld 4.6s linear infinite}@keyframes ld{0%,93.9%{opacity:0}94%,97%{opacity:1}97.1%,100%{opacity:0}}' +
    '.wv{animation:wv .46s ease-in-out infinite alternate}@keyframes wv{from{transform:rotate(-9deg)}to{transform:rotate(13deg)}}' +
    '.pm{animation:pm .38s ease-in-out infinite alternate}@keyframes pm{from{transform:translateY(12px)}to{transform:translateY(-14px)}}' +
    '.bb{animation:bb 3.2s ease-in-out infinite}@keyframes bb{0%,100%{transform:scale(.5)}55%{transform:scale(1.06)}}' +
    '.sw{animation:sw 1.9s ease-in infinite}@keyframes sw{0%{transform:translateY(-12px);opacity:0}25%{opacity:1}100%{transform:translateY(30px);opacity:0}}' +
    '@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>';
  function svgFor(pose, o) {
    o = o || {};
    var small = !!o.small, k = small ? 1 : 1.02, L = chr(pose, { t: (small ? 30 : 24) / k, s: (small ? 16 : 14) / k, small: small, gold: o.gold, outfit: o.outfit, anim: o.anim, blink: o.blink });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">' + (o.anim ? CSS : '') +
      '<g transform="translate(256 ' + ((small ? 301 : 303) - (o.outfit === 'ceo' ? 14 : 0)) + ') scale(' + k + ')">' + L.shadow + L.art + '</g></svg>';   // the bow tie hangs below the lemon: lift him so it is never cut off
  }
  var uris = {};
  function src(pose, o) {
    o = o || {};
    var still = o.still || SS.reduced && SS.reduced(), k = key(pose, o) + (still ? '' : 'a');
    return uris[k] || (uris[k] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgFor(pose, { outfit: o.outfit, gold: o.gold, small: o.small, blink: o.blink, anim: !still })));
  }
  function key(pose, o) { return (POSES[pose] ? pose : 'talk') + (o.outfit === 'ceo' ? 'c' : '') + (o.gold ? 'g' : '') + (o.small ? 's' : '') + (o.blink ? 'b' : ''); }

  /* ---- canvas: each look is one still SVG image, rasterised once per size bucket ---- */
  var imgs = {}, cache = {};
  function image(pose, o) {
    var k = key(pose, o), im = imgs[k];
    if (!im) {
      if (typeof Image === 'undefined') return null;
      im = imgs[k] = new Image();
      im.src = src(pose, { outfit: o.outfit, gold: o.gold, small: o.small, blink: o.blink, still: true });
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  function look(px, opts) {   // which drawing a request means: the small cut takes over when the plain mark would be mud
    var dpr = (SS.view && SS.view.dpr) || 1, pose = opts && POSES[opts.pose] ? opts.pose : 'talk';
    return { pose: pose, outfit: opts && opts.outfit, gold: !!(opts && opts.gold), small: pose === 'talk' && px / dpr < 40, blink: !!(opts && opts.blink) };
  }
  function sprite(px, opts) {
    var k = Math.max(16, Math.min(1024, Math.ceil(px / 16) * 16)), o = look(px, opts), id = k + key(o.pose, o);   // size buckets keep the cache small
    if (cache[id]) return cache[id];
    var im = image(o.pose, o);
    if (!im) return null;
    var c = document.createElement('canvas'); c.width = c.height = k;
    c.getContext('2d').drawImage(im, 0, 0, k, k);
    return (cache[id] = c);
  }
  var BLINK = { open: 1, up: 1, side: 1, wide: 1, worry: 1 };
  function draw(ctx, x, y, size, opts) {
    var m = ctx.getTransform ? ctx.getTransform() : null, sc = m ? Math.hypot(m.a, m.b) : (SS.view && SS.view.dpr) || 1;
    var t = opts && opts.t, o = opts, ph, b = 0;
    if (t != null) {      // idle life: a slow breath, and a blink every few seconds (never in step with a neighbour)
      ph = t + (opts.seed || 0) * 1.7; b = Math.sin(ph * 1.96) * 0.02;
      if (ph % 4.6 > 4.46 && BLINK[(POSES[opts.pose] || POSES.talk).eyes || 'open']) { o = { pose: opts.pose, outfit: opts.outfit, gold: opts.gold, blink: true }; if (!sprite(size * Math.max(1, sc), o)) o = opts; }
    }
    var s = sprite(size * Math.max(1, sc), o);
    if (!s) return;
    ctx.save(); ctx.translate(x, y);
    if (opts && opts.rot) ctx.rotate(opts.rot);
    if (opts && opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    if (b) { ctx.translate(0, size * 0.46); ctx.scale(1 + b, 1 - b); ctx.translate(0, -size * 0.46); }   // he breathes from where he sits
    ctx.drawImage(s, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  /* ---- DOM: a sticker <span class="sq sq--POSE"><img></span> gets the art for its pose as it enters the page ---- */
  function dress(node) {
    if (node.nodeType !== 1) return;
    var list = node.querySelectorAll('.sq > img'), i, m;
    for (i = 0; i < list.length; i++) {
      m = /(?:^|\s)sq--([a-z]+)/.exec(list[i].parentNode.className);
      if (m && POSES[m[1]]) list[i].src = src(m[1]);
    }
  }
  if (typeof MutationObserver !== 'undefined' && root.document) {
    new MutationObserver(function (recs) {
      for (var i = 0, j; i < recs.length; i++) for (j = 0; j < recs[i].addedNodes.length; j++) dress(recs[i].addedNodes[j]);
    }).observe(root.document.documentElement, { childList: true, subtree: true });
    if (SS.on) SS.on('settings', function (e) { if (e && e.key === 'reducedMotion') dress(root.document.documentElement); });   // stickers on screen stop or start moving with the setting
  }

  /* Squeezy in the icon family too: the small cut on the 48 grid, where its outline comes out at the icons' 3 px */
  if (SS.ICONS) SS.ICONS.squeezy = '<svg viewBox="0 0 48 48"><g transform="translate(24 27.6) scale(.0915)">' + chr('talk', { t: 32, s: 0, small: true }).art + '</g></svg>';

  SS.Mascot = {
    name: 'Squeezy', poses: ['talk', 'wave', 'cheer', 'wow', 'think', 'wink', 'worried', 'proud', 'sleepy', 'point'],
    svg: svgFor('talk'), svgFor: svgFor, src: src, sprite: sprite, draw: draw,
    model: M, chr: chr   // for brand/concepts/mascot/build.js
  };
  /* the looks the scene asks for, loaded up front so a statue or a badge never pops in a frame late */
  [{}, { small: true }, { outfit: 'ceo' }, { gold: true }, { gold: true, outfit: 'ceo' }].forEach(function (o) { image('talk', o); });
})();
