#!/usr/bin/env node
/* tools/play.js with two more steps, for measuring:
 *   {cpu: 4}     slow the CPU four times (1 = full speed again)      {gc: true}   collect garbage now
 *   node tools/probe/play.js steps.json outdir
 * shortcut: the two steps are spliced into the source of tools/play.js as it is loaded, and this stops with a message if
 * that file changes shape. Upgrade when someone next edits tools/play.js: put the two lines there and delete this file.
 */
'use strict';
const fs = require('fs'), path = require('path'), Module = require('module');
const file = path.join(__dirname, '..', 'play.js'), at = 'if (s.eval) await evalJS(s.eval);';
let src = fs.readFileSync(file, 'utf8').replace(/^#!.*/, '');
if (src.split(at).length !== 2) throw new Error('tools/probe/play.js: tools/play.js no longer has the line "' + at + '"; add the cpu and gc steps there instead');
src = src.replace(at, () => "if (s.cpu) await send('Emulation.setCPUThrottlingRate', { rate: s.cpu });\n" +
  "      if (s.gc) { await send('HeapProfiler.collectGarbage'); await sleep(300); await send('HeapProfiler.collectGarbage'); }\n      " + at);
const m = new Module(file, module); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
m._compile(src, file);
