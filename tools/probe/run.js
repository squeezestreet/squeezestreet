#!/usr/bin/env node
/* The measuring probes, one command each. Run them before and after a change and compare.
 *   node tools/probe/run.js frames  [outdir]   frame time per scene and screen size, by layer        (frames.js, about 4 minutes)
 *   node tools/probe/run.js calls   [outdir]   canvas calls per frame, a slowed CPU, build and bake  (calls.js, about 3 minutes)
 *   node tools/probe/run.js memory  [outdir]   megabytes of canvas alive                             (memory.js, about 3 minutes;
 *                                              --quick = only the two big screens on the heaviest night)
 *   node tools/probe/run.js gate    [outdir]   a place baked, a sign changed, the people lit again at nightfall      (gate.js, about 1 minute)
 *   node tools/probe/run.js gallery [outdir]   shoots tools/gallery.html at 1x and 2x and prints what each SS.Paint function costs
 *   --src <dir>   measure another copy of the game instead of this work copy (for a before and after)
 * Each prints one JSON line per measurement and ends with the console check of tools/play.js.
 * ONE CHROME AT A TIME when timing: numbers taken while another browser runs are worthless. All of it is software raster
 * in headless Chrome on this machine: compare the numbers with each other, do not read them as a phone's.
 * Also here: node tools/probe/paint-node.js (js/paint.js loads without a document and keeps its frozen names).
 */
'use strict';
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), { pathToFileURL } = require('url');
const args = process.argv.slice(2), take = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const src = take('--src'), quick = args.indexOf('--quick') >= 0 && !!args.splice(args.indexOf('--quick'), 1), what = args[0];
const ROOT = path.join(__dirname, '..', '..'), page = pathToFileURL(path.join(src ? path.resolve(src) : ROOT, 'index.html')).href;
const out = args[1] ? path.resolve(args[1]) : fs.mkdtempSync(path.join(os.tmpdir(), 'ss-probe-'));
let steps;
if (what === 'frames' || what === 'calls' || what === 'memory' || what === 'gate') steps = require('./' + what + '.js').steps(page, quick);
else if (what === 'gallery') {
  const g = pathToFileURL(path.join(ROOT, 'tools', 'gallery.html')).href, rows = "JSON.stringify(window.__gallery)";
  steps = [{ view: [800, 4700], dpr: 1 }, { nav: g + '?d=1' }, { wait: 2500 }, { shot: 'gallery-1x' }, { view: [800, 4700], dpr: 2 }, { nav: g + '?d=2' }, { wait: 3500 }, { log: rows }, { shot: 'gallery-2x' }];
} else { console.error('usage: node tools/probe/run.js frames|calls|memory|gate|gallery [outdir] [--src <dir>] [--quick]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const file = path.join(out, what + '-steps.json');
fs.writeFileSync(file, JSON.stringify(steps));
const r = spawnSync('node', [path.join(__dirname, 'play.js'), file, out], { encoding: 'utf8', maxBuffer: 1 << 26 });
let text = r.stdout + r.stderr;
if (what === 'gallery') {                                  // the cost table, from the page's own numbers (taken at the page's 2x pass)
  text = text.replace(/^ {2}"(\{.*\})"$/m, (line, j) => {
    const g = JSON.parse(JSON.parse('"' + j + '"')), pad = (s, n) => (s + ' '.repeat(n)).slice(0, n);
    return pad('function', 34) + pad('kind', 7) + pad('1x ms', 9) + pad('2x ms', 9) + pad('first 1x', 10) + pad('first 2x', 10) + 'a call, 1x / 2x\n' +
      g.rows.map((x) => pad(x.name, 34) + pad(x.kind, 7) + pad(x.ms1, 9) + pad(x.ms2, 9) + pad(x.first1, 10) + pad(x.first2, 10) + (x.call1 == null ? '' : x.call1 + ' / ' + x.call2)).join('\n') +
      '\n\n' + pad('one call, inside a bake', 50) + pad('1x ms', 9) + '2x ms\n' + g.one.map((x) => pad(x.name, 50) + pad(x.ms1, 9) + x.ms2).join('\n') +
      `\ntiles built in ${g.tiles[0]} ms (1x) and ${g.tiles[1]} ms (2x); the kit holds ${g.stats.MB} MB (${g.stats.tiles} tiles, ${g.stats.dabs} dabs, ${g.stats.glyphs} glyph sprites); bake-only warnings: ${g.warnings}`;
  });
}
process.stdout.write(text);
fs.writeFileSync(path.join(out, what + '.txt'), text);
console.log('saved ' + path.join(out, what + '.txt'));
process.exit(r.status || 0);
