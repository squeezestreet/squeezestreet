#!/usr/bin/env node
/* One palette for the canvas and the page: fails (exit 1) if a colour in SS.ART.pal (js/paint.js) and its token in the
 * :root block of css/base.css differ, or if the token is missing, or if a tube or a pigment is pure black or pure white.
 * pal.lemonDeep is --lemon-deep, pal.paper2 is --paper-2.
 *   node tools/check-palette.js
 */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
require(path.join(root, 'js', 'core.js')); require(path.join(root, 'js', 'paint.js'));
const pal = globalThis.SS.ART.pal, css = fs.readFileSync(path.join(root, 'css', 'base.css'), 'utf8');
const bad = Object.keys(pal).filter((k) => {
  const token = '--' + k.replace(/[A-Z0-9]/g, (c) => '-' + c.toLowerCase());
  const m = new RegExp('^\\s*' + token + ':\\s*(#[0-9a-fA-F]{6})\\b', 'm').exec(css);
  if (m && m[1].toLowerCase() === pal[k].toLowerCase()) return false;
  console.error(`${token}: css/base.css has ${m ? m[1] : 'no such token'}, SS.ART.pal.${k} is ${pal[k]}`);
  return true;
});
// the look has no pure black and no pure white: paper is the lightest colour, indigo and ink the darkest
const pig = globalThis.SS.ART.pig, all = Object.keys(pal).map((k) => ['pal.' + k, pal[k]]).concat(...Object.keys(pig).map((k) => [['pig.' + k + '.c', pig[k].c], ['pig.' + k + '.d', pig[k].d]]));
all.filter((e) => /^#(000000|ffffff|000|fff)$/i.test(e[1])).forEach((e) => { console.error(`SS.ART.${e[0]} is ${e[1]}: pure black and pure white are not in the palette`); bad.push(e[0]); });
console.log(bad.length ? `palette check FAILED: ${bad.length} of ${Object.keys(pal).length}` : `palette check: ${Object.keys(pal).length} colours agree`);
process.exit(bad.length ? 1 : 0);
