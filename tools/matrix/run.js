#!/usr/bin/env node
/* The byte-identical screenshot gate, in one command.
 *   node tools/matrix/run.js <outdir> --against revamp   shoot that commit and this work copy, compare every frame
 *   node tools/matrix/run.js <outdir>                    shoot this work copy only (into <outdir>/new)
 * Options:
 *   --only '<regex>'   frames whose "<view>-<name>" matches (e.g. --only '^p-street')      --views wp   w p s t (see gen.js)
 *   --chunks 4         browsers side by side                                                --twice      shoot this work copy
 *   --reuse            keep <outdir>/base if it is already there                                         twice (proves the
 *                                                                                                        frames are stable)
 * Writes <outdir>/<side>/{*.png, hashes.txt, canvas.txt, log-*.txt} and <outdir>/proof.txt (frame, same or DIFFERENT).
 * Exit code 0 only if every frame was shot on both sides, every PNG and every canvas read-back is the same, and every
 * browser ended with a clean console. The frames and what makes them reproducible are in gen.js.
 * `--against` reads the commit with `git archive` into <outdir>/base-src: it never touches a branch or a work copy.
 * Needs Google Chrome (tools/play.js drives it). About 15 minutes a side for the whole matrix on a quiet machine.
 */
'use strict';
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { pathToFileURL } = require('url');
const gen = require('./gen.js');
const ROOT = path.join(__dirname, '..', '..'), PLAY = path.join(ROOT, 'tools', 'play.js');
const args = process.argv.slice(2), flag = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const has = (n) => { const i = args.indexOf(n); if (i >= 0) args.splice(i, 1); return i >= 0; };
const against = flag('--against'), only = flag('--only'), views = flag('--views'), N = +flag('--chunks') || 4, twice = has('--twice'), reuse = has('--reuse');
const OUT = args[0] && path.resolve(args[0]);
if (!OUT || args.length > 1) { console.error('usage: node tools/matrix/run.js <outdir> [--against <commit>] [--only <regex>] [--views wp] [--chunks 4] [--twice] [--reuse]'); process.exit(2); }

/* one browser plays one list of steps; a browser that prints nothing for 90 s is stuck (it happens when several agents
   start Chrome at once) and is started again, twice at most */
function chunk(dir, i, tries) {
  return new Promise((res) => {
    const file = path.join(dir, `log-${i}.txt`), log = fs.openSync(file, 'w');
    const p = spawn('node', [PLAY, path.join(dir, 'steps', `steps-${i}.json`), dir], { stdio: ['ignore', log, log], detached: true });
    let last = 0, at = Date.now();
    const w = setInterval(() => {
      const sz = fs.statSync(file).size;
      if (sz !== last) { last = sz; at = Date.now(); } else if (Date.now() - at > 90000) { try { process.kill(-p.pid, 'SIGKILL'); } catch (e) { /* gone */ } }
    }, 3000);
    p.on('exit', (code, sig) => {
      clearInterval(w); fs.closeSync(log);
      if (sig && tries > 0) { console.log(`  browser ${i} stuck, starting it again`); res(chunk(dir, i, tries - 1)); } else res(sig ? 'STUCK' : 'ok');
    });
  });
}
/** shoot the matrix of the game at `src` into `dir`; returns { png: {name: sha256}, canvas: {name: line}, bad: [..] } */
async function shoot(src, dir) {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(path.join(dir, 'steps'), { recursive: true });
  const m = gen.steps(pathToFileURL(path.join(src, 'index.html')).href, N, only ? new RegExp(only) : null, views);
  if (!m.names.length) throw new Error('no frame matches');
  m.chunks.forEach((c, i) => fs.writeFileSync(path.join(dir, 'steps', `steps-${i}.json`), JSON.stringify(c)));
  console.log(`${path.basename(dir)}: ${m.names.length} frames of ${src} in ${N} browsers`);
  const ends = await Promise.all(m.chunks.map((c, i) => chunk(dir, i, 2)));
  const r = { png: {}, canvas: {}, bad: [] };
  m.names.forEach((n) => { const f = path.join(dir, n + '.png'); if (fs.existsSync(f)) r.png[n] = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); else r.bad.push('no shot: ' + n); });
  for (let i = 0; i < N; i++) {
    const t = fs.readFileSync(path.join(dir, `log-${i}.txt`), 'utf8');
    t.split('\n').forEach((l) => {
      const c = /CANVAS (\S+) (.*?)"?$/.exec(l);
      if (c) r.canvas[c[1]] = c[2]; else if (/^\s+! |^CONSOLE|^EXCEPTION|^WARNING|^ERROR/.test(l)) r.bad.push(`browser ${i}: ${l.trim().slice(0, 300)}`);
    });
    if (ends[i] !== 'ok') r.bad.push(`browser ${i} never finished`);
    else if (!t.includes('no console errors or warnings')) r.bad.push(`browser ${i}: console not clean (see ${path.join(dir, `log-${i}.txt`)})`);
  }
  fs.writeFileSync(path.join(dir, 'hashes.txt'), m.names.map((n) => (r.png[n] || 'MISSING') + '  ' + n + '.png').join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'canvas.txt'), m.names.map((n) => n + ' ' + (r.canvas[n] || 'MISSING')).join('\n') + '\n');
  r.names = m.names;
  console.log(`  ${Object.keys(r.png).length} shots, ${new Set(Object.values(r.png)).size} different pictures, ${r.bad.length} problems`);
  return r;
}
function compare(a, b, la, lb) {
  let same = 0; const lines = [], diff = [];
  a.names.forEach((n) => {
    const ok = a.png[n] && a.png[n] === b.png[n] && a.canvas[n] && a.canvas[n] === b.canvas[n];
    if (ok) same++; else diff.push(n + (a.png[n] !== b.png[n] ? ' (picture)' : '') + (a.canvas[n] !== b.canvas[n] ? ' (canvas)' : ''));
    lines.push(`${ok ? 'same     ' : 'DIFFERENT'}  ${n}  ${(a.png[n] || 'MISSING').slice(0, 16)}  ${(b.png[n] || 'MISSING').slice(0, 16)}`);
  });
  console.log(`${la} against ${lb}: ${same} of ${a.names.length} frames the same bytes (PNG and canvas read-back)`);
  diff.slice(0, 40).forEach((d) => console.log('  DIFFERENT ' + d));
  return { same, total: a.names.length, text: `${la} against ${lb}: ${same} of ${a.names.length} the same\n` + lines.join('\n') + '\n' };
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let fail = 0, proof = '';
  const note = (r, tag) => r.bad.forEach((b) => { fail++; console.log(`  ! ${tag}: ${b}`); });
  const fresh = await shoot(ROOT, path.join(OUT, 'new')); note(fresh, 'new');
  if (twice) {
    const again = await shoot(ROOT, path.join(OUT, 'new-again')); note(again, 'new-again');
    const c = compare(fresh, again, 'new', 'new-again'); proof += c.text; fail += c.total - c.same;
  }
  if (against) {
    if (!/^[\w./~^@-]+$/.test(against)) throw new Error('not a commit name: ' + against);
    const src = path.join(OUT, 'base-src'), dir = path.join(OUT, 'base');
    let base = null;
    if (reuse && fs.existsSync(path.join(dir, 'result.json'))) { base = JSON.parse(fs.readFileSync(path.join(dir, 'result.json'), 'utf8')); console.log('base: kept from the last run'); }
    if (!base || base.names.join() !== fresh.names.join() || base.commit !== execFileSync('git', ['-C', ROOT, 'rev-parse', against]).toString().trim()) {
      fs.rmSync(src, { recursive: true, force: true }); fs.mkdirSync(src, { recursive: true });
      execFileSync('sh', ['-c', 'git -C "$1" archive "$2" | tar -x -C "$3"', 'sh', ROOT, against, src]);
      base = await shoot(src, dir);
      base.commit = execFileSync('git', ['-C', ROOT, 'rev-parse', against]).toString().trim();
      fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(base));
    }
    note(base, 'base');
    const c = compare(base, fresh, against + ' (' + base.commit.slice(0, 7) + ')', 'this work copy'); proof += c.text; fail += c.total - c.same;
  }
  if (proof) fs.writeFileSync(path.join(OUT, 'proof.txt'), proof);
  console.log(fail ? `NOT MET: ${fail} problems` : against || twice ? 'MET: byte-identical' : 'shot; nothing to compare with (use --against <commit>)');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
