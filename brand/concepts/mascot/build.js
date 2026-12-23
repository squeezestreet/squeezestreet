#!/usr/bin/env node
/* Squeeze Street logo, mascot concept: a cocky lemon in shades with a leaf quiff.
 *   node brand/concepts/mascot/build.js            -> mark.svg, mark-small.svg, logo.svg, logo-horizontal.svg, preview.html,
 *                                                     copies of the four SVGs in brand/, favicon.svg (= mark-small) and js/logo.js
 *   node brand/concepts/mascot/build.js --preview  -> also renders preview.png (headless Chrome via tools/play.js)
 *   node brand/concepts/mascot/build.js --png      -> also renders brand/png/*.png (transparent, plus logo-sky-2048 on the
 *                                                     brand sky) and favicon-32.png
 *   node brand/concepts/mascot/build.js --png --scene -> and brand/png/logo-scene-3840.png, the logo over the game's
 *                                                     title-screen street (run it again whenever the scene art changes)
 * The lemon is not drawn here: it comes from js/mascot.js (the model sheet), the colours from SS.ART.pal in js/core.js.
 * Every outline is the same visible ink weight: shapes get a centred stroke of width t drawn on top of their fill,
 * lettering gets an ink copy stroked at 2t underneath its fill (so counters stay open). Drop shadows are solid
 * ink copies moved straight down. No <text>, filters, gradients or external references.
 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');
const T = require(path.join(ROOT, 'tools', 'ttf2svg.js'));
const FONT = T.load(path.join(ROOT, 'brand', 'fonts', 'BagelFatOne-Regular.ttf'));
const OUT = __dirname;

/* one palette and one lemon for the game and the brand: js/core.js (SS.ART.pal) and js/mascot.js (the model sheet) */
globalThis.window = globalThis;
require(path.join(ROOT, 'js', 'core.js')); require(path.join(ROOT, 'js', 'paint.js')); require(path.join(ROOT, 'js', 'mascot.js'));
const ART = globalThis.SS.ART, P = ART.pal, MASCOT = globalThis.SS.Mascot;
const C = {
  ink: P.ink, lemon: P.lemon, lemonDeep: P.lemonDeep, lemonPale: P.lemonPale, cream: ART.tint(P.lemonPale, 0.8), creamDeep: ART.mix(P.inkFaint, P.lemonPale, 0.3),
  leaf: P.leaf, leafDeep: P.leafDeep, leafShade: ART.mix(P.leaf, P.leafDeep, 0.5), coral: P.coral, sky: P.sky, skyDeep: P.skyDeep, white: P.paper, night: P.night,
};
const r1 = (v) => Math.round(v * 10) / 10;
const fix = (d) => d.replace(/-?\d+\.\d+/g, (m) => String(r1(+m)));        // round path data to 0.1
const { BODY, BODY_ROT, SHADE, SHINE, PORES, LEAF, LEAF_VEIN, LEAF_SHADE, EYE_L, EYE_R, LID_L, SHUT_L, SHUT_R, PUPILS, BROW_L, BROW_R,
  LENS_L, LENS_R, BRIDGE, ARMS, GLINT, MOUTH, TEETH, TONGUE } = MASCOT.model;
/** the character in its own frame (centre 0,0, about 470 x 470 with the leaf): t = visible outline, s = shadow drop,
 *  small = the favicon cut, only what survives at 16-32 px */
const lemonChar = (t, s, small) => MASCOT.chr('talk', { t, s, small });

/* ---- lettering ------------------------------------------------------------------------------ */
function bbox(d) {
  const n = d.match(/-?[\d.]+/g).map(Number), b = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0; i < n.length; i += 2) { b[0] = Math.min(b[0], n[i]); b[1] = Math.min(b[1], n[i + 1]); b[2] = Math.max(b[2], n[i]); b[3] = Math.max(b[3], n[i + 1]); }
  return b;
}
/** a word as outlined paths, centred on (cx, baseline y) */
function word(text, size, cx, y, kern) {
  const w = T.textPath(FONT, text, { size, x: 0, y, tracking: -size * 0.02, kern }).width;
  return fix(T.textPath(FONT, text, { size, x: cx - w / 2, y, tracking: -size * 0.02, kern }).d);
}
/* Letters are cut like thick stickers, with no clipping: an ink copy stroked at 2o, a deep copy moved DOWN by LIP (the
 * side of the letter, showing under every bottom edge), a pale copy moved UP by RIM (light catching every top edge), then
 * the face. Light comes from the top left, like everything else in the game. */
const LIP = 7, RIM = 3;
/** stacked "Squeeze / Street" sticker: shadow, ink, lip, rim, faces. o = visible outline, s = shadow drop */
function wordmark(sq, st, o, s) {
  const ink = (d) => `<path d="${d}"/>`;
  return `<g id="wordmark-shadow" transform="translate(0 ${s})" fill="${C.ink}" stroke="${C.ink}" stroke-width="${o * 2}" stroke-linejoin="round">${ink(sq)}${ink(st)}</g>` +
    `<g id="wordmark-ink" fill="${C.ink}" stroke="${C.ink}" stroke-width="${o * 2}" stroke-linejoin="round">${ink(sq)}${ink(st)}</g>` +
    `<g id="wordmark-lip" transform="translate(0 ${LIP})"><path d="${sq}" fill="${C.lemonDeep}"/><path d="${st}" fill="${C.creamDeep}"/></g>` +
    `<g id="wordmark-rim" transform="translate(0 ${-RIM})"><path d="${sq}" fill="${C.lemonPale}"/><path d="${st}" fill="${C.white}"/></g>` +
    `<path id="squeeze" d="${sq}" fill="${C.lemon}"/><path id="street" d="${st}" fill="${C.cream}"/>`;
}
const svg = (w, h, body, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">` +
  `<title>${title}</title>${body.replace(/\d+\.\d{3,}/g, (m) => String(Math.round(m * 100) / 100))}</svg>\n`;

/* ---- mark.svg (square, heavy outline, 64 px and up) and mark-small.svg (the favicon cut, 32 px and below): exactly
 * what the game draws, SS.Mascot.svgFor ------------------------------------------------------------------------- */
const titled = (v) => v.replace(/(<svg[^>]*>)/, '$1<title>Squeeze Street</title>') + '\n';
fs.writeFileSync(path.join(OUT, 'mark.svg'), titled(MASCOT.svgFor('talk')));
fs.writeFileSync(path.join(OUT, 'mark-small.svg'), titled(MASCOT.svgFor('talk', { small: true })));

/* ---- logo.svg: lemon peeking over the stacked words, which tilt like the game's title ----------- */
const SIZE = 200, O = 17, S = 16;                 // letter em size, visible outline, drop (logo units)
const KS = { Sq: 2, ue: -2, ee: -4, ez: -2, ze: -2 }, KT = { St: -4, tr: -2, re: -4, ee: -4, et: -2 };
{
  const W = 818, Hh = 856, k = 1.08;
  const L = lemonChar(O / k, S / k);
  const sq = word('Squeeze', SIZE, 0, 0, KS), st = word('Street', SIZE, 40, 168, KT);
  const words = `<g id="words" transform="translate(410 616) rotate(-4)">${wordmark(sq, st, O, S)}</g>`;
  const mark = `<g id="mark" transform="translate(426 318) scale(${k})">${L.shadow}${L.art}</g>`;
  fs.writeFileSync(path.join(OUT, 'logo.svg'), svg(W, Hh, mark + words, 'Squeeze Street'));
}

/* ---- logo-horizontal.svg: mark left, stacked words right (wide banners, landscape covers) ------- */
{
  const W = 1282, Hh = 507, k = 0.98;
  const L = lemonChar(O / k, S / k);
  const sq = word('Squeeze', SIZE, 0, 0, KS), st = word('Street', SIZE, 40, 168, KT);
  const words = `<g id="words" transform="translate(875 268) rotate(-4)">${wordmark(sq, st, O, S)}</g>`;
  const mark = `<g id="mark" transform="translate(250 292) scale(${k})">${L.shadow}${L.art}</g>`;
  fs.writeFileSync(path.join(OUT, 'logo-horizontal.svg'), svg(W, Hh, mark + words, 'Squeeze Street'));
}

/* ---- js/logo.js: the same two logos cut into named groups the title screen animates (css/ui.css) ---------------
 * Paint and geometry are exactly the logo's; only grouping changes (+ a parked lens glint, a hidden sparkle and
 * pathLength on the shine). Each animated group is wrapped so its pivot is its own origin: CSS animates it with
 * transform-origin 0 0 and needs no transform-box tricks. A group gets ONE transform animation; a second motion gets a
 * nested group on the same pivot (Chrome stops repainting SVG groups that run two transform animations at once). Letters sit in three layers (shadow, ink, fill) like the
 * logo, so neighbours never paint over each other; the copies of a letter share a class and --i and move together.
 */
const piv = (cls, x, y, inner, style) => {
  const open = [].concat(cls).map((c, i) => `<g class="${c}"${i === 0 && style ? ` style="${style}"` : ''}>`).join('');
  const close = '</g>'.repeat([].concat(cls).length);
  return x || y ? `<g transform="translate(${x} ${y})">${open}<g transform="translate(${-x} ${-y})">${inner}</g>${close}</g>` : open + inner + close;
};
/** a word as one outlined path per letter: [{d, cx}] (cx = the letter's advance centre); joined they equal word() */
function letters(text, size, cx, y, kern) {
  const w = T.textPath(FONT, text, { size, x: 0, y, tracking: -size * 0.02, kern }).width, k = size / FONT.upm, ch = Array.from(text);
  let x = cx - w / 2;
  return ch.map((c, i) => {
    const adv = FONT.adv(FONT.gid(c.codePointAt(0))) * k, out = { d: fix(T.textPath(FONT, c, { size, x, y }).d), cx: r1(x + adv / 2) };
    x += adv;
    if (i < ch.length - 1) x += -size * 0.02 + (kern[c + ch[i + 1]] || 0);
    return out;
  });
}
function lemonTitle(t, s) {
  t = r1(t); s = r1(s);
  const ti = r1(t * 0.62), rot = (b) => `<g transform="rotate(${BODY_ROT})">${b}</g>`;
  const outline = (d) => `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="${t}" stroke-linejoin="round"/>`;
  const leafPiv = (inner) => piv(['lg-leaf', 'lg-sway'], 163, -80, inner);                 // pivot: where the leaf grows out of the nub
  const shadow = `<g transform="translate(0 ${s})" fill="${C.ink}" stroke="${C.ink}" stroke-width="${t}" stroke-linejoin="round">` +
    rot(`<path d="${BODY}"/>`) + leafPiv(`<path d="${LEAF}"/>`) + '</g>';
  const leaf = leafPiv(`<path d="${LEAF}" fill="${C.leaf}"/><path d="${LEAF_SHADE}" fill="${C.leafShade}"/><path d="${LEAF_VEIN}" fill="none" stroke="${C.leafDeep}" stroke-width="${t * 0.7}" stroke-linecap="round"/>${outline(LEAF)}`);
  const body = rot(`<g class="lg-body"><path d="${BODY}" fill="${C.lemon}"/><path d="${SHADE}" fill="${C.lemonDeep}"/>` +
    `<path class="lg-shine" d="${SHINE}" pathLength="1" fill="none" stroke="${C.lemonPale}" stroke-width="${t * 1.1}" stroke-linecap="round"/>` +
    PORES.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r1(t * 0.32)}" fill="${C.lemonDeep}"/>`).join('') + outline(BODY) + '</g>');
  const pupil = ([x, y, rr]) => `<g class="lg-pupil"><circle cx="${x}" cy="${y}" r="${rr}" fill="${C.ink}" stroke="none"/></g>`;
  // eyes pivot on their bottom edge, which hides behind the lens: they open, blink and widen out of the shades.
  // A shut eye is a hidden lg-lid line beside the eye group (so a blink never squashes it), shown while it is shut. The tap wink
  // shows its own lg-wink copy: Chrome does not repaint an SVG element that runs a CSS and a script opacity animation at once
  const face = `<g transform="rotate(-4) translate(0 -6)" stroke="${C.ink}" stroke-width="${ti}" stroke-linecap="round" stroke-linejoin="round">` +
    piv(['lg-eye lg-eye--l', 'lg-peek', 'lg-blink'], -76, 4, `<path d="${EYE_L}" fill="${C.white}"/>${pupil(PUPILS[0])}<path d="${LID_L}" fill="none" stroke-width="${t}"/>`) +
    `<path class="lg-lid" d="${SHUT_L}" fill="none" stroke-width="${t}" opacity="0"/>` +
    piv(['lg-eye lg-eye--r', 'lg-peek', 'lg-blink'], 78, 4, `<path d="${EYE_R}" fill="${C.white}"/>${pupil(PUPILS[1])}`) +
    `<path class="lg-lid" d="${SHUT_R}" fill="none" stroke-width="${t}" opacity="0"/><path class="lg-wink" d="${SHUT_R}" fill="none" stroke-width="${t}" opacity="0"/>` +
    piv(['lg-brow lg-brow--l', 'lg-browp'], -77, -80, `<path d="${BROW_L}" fill="none" stroke-width="${t}"/>`) +
    piv(['lg-brow lg-brow--r', 'lg-browp'], 75, -102, `<path d="${BROW_R}" fill="none" stroke-width="${t}"/>`) +
    piv(['lg-shades', 'lg-shadesp'], 0, 25, `<path d="${ARMS}" fill="none" stroke-width="${t * 0.8}"/><path d="${BRIDGE}" fill="none" stroke-width="${t * 0.8}"/>` +
      `<path d="${LENS_L}" fill="${C.ink}"/><path d="${LENS_R}" fill="${C.ink}"/><path d="${GLINT}" stroke="${C.white}" stroke-width="${r1(t * 0.42)}"/>` +
      // a glint band parked left of the lenses (clipped to them) that CSS sweeps across, and a sparkle hidden at rest
      `<g clip-path="url(#ID-lens)"><path class="lg-sweep" d="M-200 -8h20l-41 68h-20ZM-168 -8h8l-41 68h-8Z" fill="${C.white}" opacity=".85" stroke="none"/></g>` +
      `<g transform="translate(108 10)"><g class="lg-twinkle" transform="scale(.001)" opacity="0"><path d="M0 -26C3 -7 7 -3 26 0C7 3 3 7 0 26C-3 7 -7 3 -26 0C-7 -3 -3 -7 0 -26Z" fill="${C.white}" stroke-width="${r1(t * 0.4)}"/></g></g>`) +
    piv('lg-grin', 10, 80, `<path d="${MOUTH}" fill="${C.ink}"/><path d="${TEETH}" fill="${C.white}" stroke="none"/><path d="${TONGUE}" fill="${C.coral}" stroke="none"/><path d="${MOUTH}" fill="none"/>`) +
    '</g>';
  return piv('lg-mark', 0, 168, piv(['lg-bob', 'lg-tilt'], 0, 0, shadow + leaf + body + face));   // lg-mark pivots on the lemon's bottom
}
/** one title variant; W x H is the logo's canvas less a 14 unit crop of its 24 unit margin */
function titleSvg(id, W, Hh, k, markAt, wordsAt) {
  const sq = letters('Squeeze', SIZE, 0, 0, KS), st = letters('Street', SIZE, 40, 168, KT);
  if (sq.map((l) => l.d).join('') !== word('Squeeze', SIZE, 0, 0, KS) || st.map((l) => l.d).join('') !== word('Street', SIZE, 40, 168, KT))
    throw new Error('per-letter outlines drifted from the logo');
  const all = sq.map((l) => [l, 0]).concat(st.map((l) => [l, 168]));
  const word2 = (from, to) => all.slice(from, to).map(([l, y], j) => piv(['lg-ch', 'lg-chw'], l.cx, y, `<use href="#ID-c${from + j}"/>`, `--i:${from + j}`)).join('');
  const words = (attrs) => `<g class="lg-w1"${attrs[0]}>${word2(0, 7)}</g><g class="lg-w2"${attrs[1]}>${word2(7, 13)}</g>`;
  const ink = `fill="${C.ink}" stroke="${C.ink}" stroke-width="${O * 2}" stroke-linejoin="round"`;
  const defs = `<defs><clipPath id="ID-lens"><path d="${LENS_L}"/><path d="${LENS_R}"/></clipPath>${all.map(([l], n) => `<path id="ID-c${n}" d="${l.d}"/>`).join('')}</defs>`;
  const body = `<g transform="translate(-14 -14)"><g transform="translate(${markAt}) scale(${k})">${lemonTitle(O / k, S / k)}</g>` +
    `<g transform="translate(${wordsAt}) rotate(-4)"><g class="lg-shadow" transform="translate(0 ${S})" ${ink}>${words(['', ''])}</g>` +
    `<g class="lg-ink" ${ink}>${words(['', ''])}</g>` +
    `<g transform="translate(0 ${LIP})">${words([` fill="${C.lemonDeep}"`, ` fill="${C.creamDeep}"`])}</g>` +
    `<g transform="translate(0 ${-RIM})">${words([` fill="${C.lemonPale}"`, ` fill="${C.white}"`])}</g>` +
    `${words([` fill="${C.lemon}"`, ` fill="${C.cream}"`])}</g></g>`;
  return (`<svg xmlns="http://www.w3.org/2000/svg" class="lg lg--${id}" viewBox="0 0 ${W - 28} ${Hh - 28}" aria-hidden="true" focusable="false">` +
    defs + body + '</svg>').replace(/\d+\.\d{3,}/g, (m) => String(Math.round(m * 100) / 100)).replace(/ID-/g, `lg${id}-`);
}
{
  const LOGO = { stacked: titleSvg('s', 818, 856, 1.08, '426 318', '410 616'), horizontal: titleSvg('h', 1282, 507, 0.98, '250 292', '875 268') };
  for (const v of Object.values(LOGO)) {
    if (/<text|<filter|<image|<style|NaN|undefined|'|\\|\n/.test(v) || /href="(?!#)|url\((?!#)/.test(v)) throw new Error('title logo is not self-contained');
  }
  fs.writeFileSync(path.join(ROOT, 'js', 'logo.js'), `/* Squeeze Street — logo.js: generated by brand/concepts/mascot/build.js; do not edit.
 * SS.LOGO.stacked / .horizontal: the mascot logo as inline SVG, cut into named groups (lg-mark, lg-leaf, lg-eye, lg-brow,
 * lg-shades, lg-grin, lg-ch per letter, ...) that css/ui.css animates on the title screen. At rest it draws exactly brand/logo.svg.
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis, SS = (root.SS = root.SS || {});
  SS.LOGO = {
    stacked: '${LOGO.stacked}',
    horizontal: '${LOGO.horizontal}'
  };
})();
`);
}

/* ---- brand finals: brand/*.svg and the site favicon are copies of these ---------------------------------------- */
for (const f of ['logo.svg', 'logo-horizontal.svg', 'mark.svg', 'mark-small.svg']) fs.copyFileSync(path.join(OUT, f), path.join(ROOT, 'brand', f));
fs.copyFileSync(path.join(OUT, 'mark-small.svg'), path.join(ROOT, 'favicon.svg'));

/* ---- preview.html -> preview.png ------------------------------------------------------------ */
const panel = (bg, src, w) => `<div class="p" style="background:${bg}"><img src="${src}" style="width:${w}px"></div>`;
const img = (src, n) => `<img src="${src}" width="${n}" height="${n}">`;
const sizes = (bg, fg) => `<div class="sz" style="background:${bg};color:${fg}"><div class="row">${[128, 64, 32, 16].map((n) => img('mark.svg', n)).join('')}` +
  `<i></i>${img('mark-small.svg', 32)}${img('mark-small.svg', 16)}</div><p>mark.svg 128 / 64 / 32 / 16 &nbsp; | &nbsp; mark-small.svg 32 / 16</p></div>`;
fs.writeFileSync(path.join(OUT, 'preview.html'), `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1600px;height:1040px;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:500px 540px;background:#fff}
.p{display:grid;place-items:center;overflow:hidden}.p img{display:block}
.marks{grid-column:1/4;display:grid;grid-template-columns:552px 552px 1fr}
.m{display:grid;place-items:center}.sz{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;height:50%;font:600 12px system-ui}
.row{display:flex;align-items:center;gap:22px}.row i{width:2px;height:64px;background:currentColor;opacity:.25}
</style>
${panel(C.lemonPale, "logo.svg", 430)}${panel(C.night, "logo.svg", 430)}${panel(`linear-gradient(${C.skyDeep},${C.sky} 65%,#c8ecfb)`, "logo.svg", 430)}
<div class="marks"><div class="m" style="background:${C.cream}"><img src="mark.svg" width="512" height="512"></div>
<div class="m" style="background:${C.night}"><img src="mark.svg" width="512" height="512"></div>
<div>${sizes(C.cream, C.ink)}${sizes(C.night, C.cream)}</div></div>
`);

/* ---- sheet.html -> brand/png/model-sheet.png: every pose, outfit, finish and size of the one model ------------------- */
{
  const uri = (pose, o) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(MASCOT.svgFor(pose, o));
  const cell = (pose, o, n, label, bg) => `<figure style="background:${bg || C.white}"><img src="${uri(pose, o)}" width="${n}" height="${n}"><figcaption>${label}</figcaption></figure>`;
  fs.writeFileSync(path.join(OUT, 'sheet.html'), `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1600px;height:1000px;padding:28px 32px;background:${P.paper2};color:${C.ink};font:700 15px/1.2 system-ui}
h1{font:800 26px system-ui;margin-bottom:4px}p{font-weight:500;margin-bottom:16px;max-width:1500px}
.r{display:flex;gap:12px;align-items:flex-end;margin-bottom:12px}
figure{border:3px solid ${C.ink};border-radius:14px;padding:10px 10px 8px;display:flex;flex-direction:column;align-items:center;gap:6px;box-shadow:0 4px 0 ${C.ink}}
img{display:block}
</style>
<h1>Squeezy, the model sheet</h1>
<p>One lemon, one drawing: a chubby lemon tilted 20 degrees, a leaf quiff, shades slid down the nose, a big grin. Glove hands come out only to gesture. Ink outline, one shine top left, one shade lower right.</p>
<div class="r">${MASCOT.poses.slice(0, 5).map((q) => cell(q, {}, 268, q)).join('')}</div>
<div class="r">${MASCOT.poses.slice(5).map((q) => cell(q, {}, 268, q)).join('')}</div>
<div class="r">${cell('talk', { outfit: 'ceo' }, 150, 'outfit: ceo')}${cell('talk', { gold: true }, 150, 'gold', C.sky)}${cell('talk', { gold: true, outfit: 'ceo' }, 150, 'gold + ceo', C.sky)}` +
    `${cell('talk', {}, 96, '96')}${cell('talk', {}, 48, '48')}${cell('talk', { small: true }, 32, 'small cut 32')}${cell('talk', { small: true }, 16, '16')}${cell('talk', { small: true }, 32, '32', C.night).replace('<figcaption>', '<figcaption style="color:#fff">')}` +
    `${cell('wave', { outfit: 'ceo' }, 150, 'ceo tips his hat')}${cell('proud', { gold: true }, 150, 'gold, proud', C.lemonPale)}</div>
`);
}

if (process.argv.includes('--preview')) {
  const os = require('os'), steps = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ssprev-')), 'steps.json');
  fs.writeFileSync(steps, JSON.stringify([{ view: [1600, 1040], dpr: 1 }, { nav: 'file://' + path.join(OUT, 'preview.html') }, { wait: 400 }, { shot: 'preview' }]));
  require('child_process').execFileSync('node', [path.join(ROOT, 'tools', 'play.js'), steps, OUT], { stdio: 'inherit' });
}
// self-check: every pose in every outfit and finish builds clean (the game inlines these: no ids, no broken numbers)
for (const pose of MASCOT.poses) for (const o of [{}, { outfit: 'ceo' }, { gold: true }, { gold: true, outfit: 'ceo' }, { small: true }, { anim: true }, { blink: true }]) {
  if (/NaN|undefined|null| id=/.test(MASCOT.svgFor(pose, o))) throw new Error('mascot ' + pose + ' ' + JSON.stringify(o) + ' is broken');
}
// self-check: the deliverables are self-contained SVG (no text, filters, rasters or outside links)
for (const f of ['mark.svg', 'mark-small.svg', 'logo.svg', 'logo-horizontal.svg']) {
  const s = fs.readFileSync(path.join(OUT, f), 'utf8');
  if (/<text|<filter|<image|href=|NaN|undefined/.test(s)) throw new Error(f + ' is not self-contained');
}

/* ---- brand/png and the 32 px site favicon (--png) ------------------------------------------------------------- */
if (process.argv.includes('--png')) {
  const os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-png-')), BR = path.join(ROOT, 'brand');
  const steps = [{ transparent: true }];
  const shot = (name, f, w, h) => {
    const page = path.join(tmp, name.replace(/\W/g, '_') + '.html');
    fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{margin:0}html,body{width:${w}px;height:${h}px;overflow:hidden;background:transparent}` +
      `img{display:block;width:${w}px;height:${h}px}</style><img src="file://${path.join(BR, f)}">`);
    steps.push({ view: [w, h], dpr: 1 }, { nav: 'file://' + page }, { wait: 200 }, { shot: name });
  };
  fs.mkdirSync(path.join(BR, 'png'), { recursive: true });
  shot('png/logo-2048', 'logo.svg', 2048, Math.round(2048 * 856 / 818));
  for (const w of [1024, 512]) shot(`png/mark-${w}`, 'mark.svg', w, w);
  for (const w of [32, 16]) shot(`png/favicon-${w}`, 'mark-small.svg', w, w);
  steps.push({ view: [1600, 1000], dpr: 1 }, { nav: 'file://' + path.join(OUT, 'sheet.html') }, { wait: 400 }, { shot: 'png/model-sheet' });   // has its own background
  // two backed renders: the logo on the brand sky (as in preview.png) and over the game's title-screen scene (3840 x 2160)
  const sky = path.join(tmp, 'sky.html');
  fs.writeFileSync(sky, `<!doctype html><meta charset="utf-8"><style>*{margin:0}html,body{width:2048px;height:2048px;overflow:hidden}` +
    `body{display:grid;place-items:center;background:linear-gradient(${C.skyDeep},${C.sky} 65%,#c8ecfb)}img{display:block;width:1640px}</style><img src="file://${path.join(BR, 'logo.svg')}">`);
  steps.push({ view: [2048, 2048], dpr: 1 }, { nav: 'file://' + sky }, { wait: 200 }, { shot: 'png/logo-sky-2048' });
  if (process.argv.includes('--scene')) steps.push({ view: [1920, 1080], dpr: 2 }, { nav: 'index.html' }, { wait: 1500 }, { eval: "document.getElementById('ui').style.visibility = 'hidden';" +
    "document.getElementById('game').insertAdjacentHTML('beforeend', '<img src=\"brand/logo.svg\" style=\"position:absolute;z-index:9;left:50%;top:6%;height:74%;transform:translateX(-50%)\">')" },
    { wait: 500 }, { shot: 'png/logo-scene-3840' });
  const sf = path.join(tmp, 'steps.json');
  fs.writeFileSync(sf, JSON.stringify(steps));
  const log = require('child_process').execFileSync('node', [path.join(ROOT, 'tools', 'play.js'), sf, BR], { encoding: 'utf8' });
  process.stdout.write(log);
  if (!/no console errors/.test(log)) throw new Error('console errors while rendering');
  fs.copyFileSync(path.join(BR, 'png', 'favicon-32.png'), path.join(ROOT, 'favicon-32.png'));
}
