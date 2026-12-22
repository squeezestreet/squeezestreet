#!/usr/bin/env node
/* The judges' copies of a folder of frames (master plan 7.1, line 4). Needs only sips and Google Chrome.
 *   node tools/matrix/copies.js <dir> [--before <dir>]
 * For every <dir>/*.png it writes
 *   <dir>/grey/<name>.png      the frame in grey (values only)
 *   <dir>/quarter/<name>.png   the frame at 25% (does it read small?)
 *   <dir>/pair/<name>.png      BEFORE on the left, this frame on the right, if <before>/<name>.png exists
 * A frame named a.png may carry its own before picture as <before>/a.png only: the caller copies or shoots them there.
 */
'use strict';
const { execFileSync, spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const args = process.argv.slice(2), bi = args.indexOf('--before'), before = bi < 0 ? null : path.resolve(args.splice(bi, 2)[1]), DIR = args[0] && path.resolve(args[0]);
if (!DIR) { console.error('usage: node tools/matrix/copies.js <dir> [--before <dir>]'); process.exit(2); }
const GREY = '/System/Library/ColorSync/Profiles/Generic Gray Gamma 2.2 Profile.icc';
const size = (f) => execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', f]).toString().match(/: (\d+)/g).map((m) => +m.slice(2));
const names = fs.readdirSync(DIR).filter((f) => /\.png$/.test(f)).map((f) => f.slice(0, -4));
['grey', 'quarter', 'pair'].forEach((d) => fs.mkdirSync(path.join(DIR, d), { recursive: true }));
const steps = [];
names.forEach((n) => {
  const f = path.join(DIR, n + '.png'), [w, h] = size(f), b = before && path.join(before, n + '.png');
  execFileSync('sips', ['-m', GREY, f, '--out', path.join(DIR, 'grey', n + '.png')], { stdio: 'ignore' });
  execFileSync('sips', ['-z', String(Math.round(h / 4)), String(Math.round(w / 4)), f, '--out', path.join(DIR, 'quarter', n + '.png')], { stdio: 'ignore' });
  if (!b || !fs.existsSync(b)) return;
  // both at this frame's height, a 12 px ink gap, a caption strip: one screenshot of a page that holds the two pictures
  const [bw, bh] = size(b), W2 = Math.round(bw * h / bh), html = path.join(DIR, 'pair', n + '.html');
  fs.writeFileSync(html, `<!doctype html><body style="margin:0;background:#3b2c35;font:600 20px system-ui;color:#fbf4e6"><div style="display:flex;gap:12px">` +
    `<div><div style="padding:6px 10px">BEFORE</div><img src="${pathToFileURL(b).href}" width="${W2}" height="${h}" style="display:block"></div>` +
    `<div><div style="padding:6px 10px">KEY FRAME 2: ${n}</div><img src="${pathToFileURL(f).href}" width="${w}" height="${h}" style="display:block"></div></div>`);
  steps.push({ view: [W2 + w + 12, h + 36], dpr: 1 }, { nav: pathToFileURL(html).href }, { wait: 400, shot: n });
});
if (steps.length) {
  const file = path.join(DIR, 'pair', 'steps.json');
  fs.writeFileSync(file, JSON.stringify(steps));
  const r = spawnSync('node', [path.join(__dirname, '..', 'play.js'), file, path.join(DIR, 'pair')], { encoding: 'utf8', maxBuffer: 1 << 26 });
  fs.readdirSync(path.join(DIR, 'pair')).filter((f) => /\.(html|json)$/.test(f)).forEach((f) => fs.unlinkSync(path.join(DIR, 'pair', f)));
  if (!/no console errors or warnings/.test(r.stdout)) { process.stdout.write(r.stdout + r.stderr); process.exit(1); }
}
console.log(`${names.length} frames: grey and quarter copies written, ${steps.length / 3} pairs`);
