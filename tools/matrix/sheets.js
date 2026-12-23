#!/usr/bin/env node
/* The gallery as separate pictures for the judges (master plan 7.1, line 3): each of the seven swatches, the
 * sign-writer's proof and the look-dev sheet at 1x and at 2x, cut out of tools/gallery.html at density 2.
 *   node tools/matrix/sheets.js <outdir> [more.html ...]
 * Any further page is shot whole at 1280 wide and at 390 wide (density 2), as <outdir>/<its name>-w.png and -p.png.
 * Two browser runs: the first measures where the parts are, the second shoots them.
 */
'use strict';
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const OUT = process.argv[2] && path.resolve(process.argv[2]), more = process.argv.slice(3);
if (!OUT) { console.error('usage: node tools/matrix/sheets.js <outdir> [more.html ...]'); process.exit(2); }
const ROOT = path.join(__dirname, '..', '..'), page = pathToFileURL(path.join(ROOT, 'tools', 'gallery.html')).href;
fs.mkdirSync(OUT, { recursive: true });
const play = (steps) => {
  const f = path.join(OUT, 'sheets-steps.json'); fs.writeFileSync(f, JSON.stringify(steps));
  const r = spawnSync('node', [path.join(ROOT, 'tools', 'play.js'), f, OUT], { encoding: 'utf8', maxBuffer: 1 << 26 }); fs.unlinkSync(f);
  return r.stdout + r.stderr;
};
const PARTS = "[['swatch', '#swatches > *'], ['proof', '#proof'], ['lookdev', '#look canvas']]";
const rects = `JSON.stringify([].concat.apply([], ${PARTS}.map(function (p) { return [].map.call(document.querySelectorAll(p[1]), function (e, i) { var r = e.getBoundingClientRect(); return [p[0] + '-' + (i + 1), Math.floor(r.top + scrollY) - 6, Math.ceil(r.height) + 12]; }); })).concat([['ok', window.__gallery.lookdev ? 1 : 0, 0]]))`;
const first = play([{ view: [800, 1200], dpr: 2 }, { nav: page + '?s=1' }, { wait: 9000 }, { log: rects }]);
const m = /^ {2}"(\[.*\])"$/m.exec(first);
if (!m) { process.stdout.write(first); console.error('the gallery did not report its parts'); process.exit(1); }
const list = JSON.parse(JSON.parse('"' + m[1] + '"')), ok = list.pop();
const steps = [{ view: [800, 1200], dpr: 2 }, { nav: page + '?s=2' }, { wait: 9000 }];
list.forEach((r) => steps.push({ view: [800, r[2]], dpr: 2 }, { eval: `scrollTo(0, ${r[1]})` }, { wait: 500, shot: 'gallery-' + r[0] }));
more.forEach((f, i) => [['w', 1280, 1], ['p', 390, 2]].forEach((v) => {
  const u = pathToFileURL(path.resolve(f)).href + '?s=' + (3 + i) + v[0];
  steps.push({ view: [v[1], 800], dpr: v[2] }, { nav: u }, { wait: 2500 }, { log: 'document.documentElement.scrollHeight' });   // then at its own height
}));
let text = play(steps);
if (more.length) {                                            // a third run, now that each page's height is known
  const hs = (text.match(/^ {2}\d+$/gm) || []).map(Number), s2 = [];
  more.forEach((f, i) => [['w', 1280, 1], ['p', 390, 2]].forEach((v, j) => {
    s2.push({ view: [v[1], hs[i * 2 + j] || 800], dpr: v[2] }, { nav: pathToFileURL(path.resolve(f)).href + '?t=' + i + v[0] }, { wait: 2500, shot: path.basename(f, '.html') + '-' + v[0] });
  }));
  text += play(s2);
}
process.stdout.write(text);
console.log(ok[1] ? 'the look-dev sheet drew' : 'THE LOOK-DEV SHEET DID NOT DRAW');
process.exit(ok[1] && !/CONSOLE:|step failed/.test(text) ? 0 : 1);
