#!/usr/bin/env node
/* Run tools/audio-check.html in headless Chrome and print its tables: every effect, music theme and ambience bed and one
 * recorded busy day, rendered offline and measured (loudness, tiers, clicks, phone speaker, mono, spectrum, CPU).
 *   node tools/audio-check.js                      the tables as Markdown on stdout (about a minute)
 *   node tools/audio-check.js --out=DIR            also writes DIR/audio-check.md, DIR/audio-check.json and WAV files
 *     --wav=some|all|none     some (default): the effects reel, every theme, the busy day's mix; all: also every single effect,
 *                             every ambience bed and the busy day's three stems (about 250 MB)
 *     --only=effects,themes,ambience,busy          render only these parts
 *     --runs=3                how many times the busy day is rendered for the CPU row
 *     --compare=FILE          an earlier audio-check.json: adds a table of what changed and what went silent
 *   node tools/audio-check.js --ab=COMMIT          only the CPU comparison: renders the busy day on this engine and on the one at
 *     (or --ab=FOLDER with a js folder)            that commit, turn about in one browser, and prints the cost ratio (limit 1.3x).
 *                                                  --ab=HEAD compares the engine with itself: the ratio it prints is the noise.
 * Exit code 1 if the meters fail their self test or the page throws. Flags in the tables never fail the run.
 * The millisecond rows of the full run are only a rough guide (they swing with whatever else the machine is doing): judge cost with --ab. */
const { spawn, execSync, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const out = arg('out'), wavs = arg('wav', 'some'), only = arg('only'), cmp = arg('compare'), abArg = arg('ab'), runs = +arg('runs', abArg ? 5 : 3);
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-audio-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--disable-gpu', '--mute-audio', '--no-first-run', '--remote-debugging-port=0', '--disable-background-networking', '--disable-component-update',
  '--user-data-dir=' + DIR, 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => {
  try { chrome.kill('SIGKILL'); } catch (e) { /* gone */ }
  try { fs.rmSync(DIR, { recursive: true, force: true, maxRetries: 3 }); } catch (e) { /* the system clears temp folders in time */ }
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0;
const pending = new Map(), errors = [];
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
async function evalJS(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
  return r.result.value;
}
const f1 = (v) => (v == null ? '' : v <= -199 ? '-inf' : v.toFixed(1));

/** What changed against an earlier run (the baseline): lost hooks and names, effects gone silent, level moves, CPU ratio. */
function compare(base, now) {
  const L = ['', '## Against ' + path.basename(cmp) + ' (' + base.meta.date + (base.meta.commit ? ', commit ' + base.meta.commit : '') + ')', ''];
  const lostKeys = base.meta.keys.filter((k) => !now.meta.keys.includes(k)), lostNames = base.meta.names.filter((k) => !now.meta.names.includes(k));
  const by = (rows) => Object.fromEntries((rows || []).map((r) => [r.name, r]));
  L.push('- `SS.Audio._` keys lost: ' + (lostKeys.join(', ') || 'none') + '. New: ' + (now.meta.keys.filter((k) => !base.meta.keys.includes(k)).join(', ') || 'none') + '.');
  if (base.meta.events) L.push('- Bus events that lost their sound listener: ' + (base.meta.events.filter((k) => !now.meta.events.includes(k)).map((k) => '**' + k + '**').join(', ') || 'none') + '. New: ' + (now.meta.events.filter((k) => !base.meta.events.includes(k)).join(', ') || 'none') + '.');
  L.push('- Effect names lost: ' + (lostNames.join(', ') || 'none') + '. New: ' + (now.meta.names.filter((k) => !base.meta.names.includes(k)).join(', ') || 'none') + '.');
  for (const part of ['effects', 'themes', 'ambience', 'busy']) {
    const b = by(base[part]), n = by(now[part]), names = Object.keys(b).filter((k) => n[k]);
    if (!names.length) continue;
    const silent = names.filter((k) => n[k].silent && !b[k].silent);
    L.push('- ' + part + ': silent now but not before: ' + (silent.length ? '**' + silent.join(', ') + '**' : 'none') + '.');
    L.push('', '| ' + part + ' | peak before | now | change | LUFS before | now | change | length before | now |', '|---|---|---|---|---|---|---|---|---|');
    const lu = (r) => (part === 'effects' ? r.lufsM : r.lufsI), d = (a, c) => (a == null || c == null ? '' : (c - a >= 0 ? '+' : '') + (c - a).toFixed(1));
    for (const k of names) L.push('| ' + [k, f1(b[k].peak), f1(n[k].peak), d(b[k].peak, n[k].peak), f1(lu(b[k])), f1(lu(n[k])), d(lu(b[k]), lu(n[k])), b[k].len == null ? '' : b[k].len.toFixed(2), n[k].len == null ? '' : n[k].len.toFixed(2)].join(' | ') + ' |');
    L.push('');
  }
  if (base.cpu && now.cpu) {
    const r = now.cpu.net / base.cpu.net;
    L.push('- Offline cost of the busy day: ' + base.cpu.net.toFixed(0) + ' ms before, ' + now.cpu.net.toFixed(0) + ' ms now = ' + r.toFixed(2) + 'x. Two separate runs are NOT a fair comparison (the same engine has measured 1.6x apart on a busy machine): use `--ab=' + (base.meta.commit || 'COMMIT').split(' ')[0] + '` for the 1.3x limit.');
    L.push('- Voices alive on average ' + base.cpu.liveAvg.toFixed(1) + ' -> ' + now.cpu.liveAvg.toFixed(1) + ' (the load figure that does not depend on the machine), peak ' + base.cpu.live + ' -> ' + now.cpu.live + ', nodes made ' + base.cpu.nodes + ' -> ' + now.cpu.nodes + ', tick average ' + base.cpu.tickAvg.toFixed(3) + ' -> ' + now.cpu.tickAvg.toFixed(3) + ' ms.');
  }
  return L.join('\n') + '\n';
}

(async () => {
  let target, port;
  for (let i = 0; i < 600 && !target; i++) {            // an overloaded machine can take Chrome a minute to open its port
    try {
      port = port || fs.readFileSync(path.join(DIR, 'DevToolsActivePort'), 'utf8').split('\n')[0];
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
    } catch (e) { /* not up yet */ }
    if (!target) await sleep(200);
  }
  if (!target) throw new Error('Chrome did not open a page within 2 minutes' + (port ? ' (port ' + port + ' answered, no page)' : ' (no debugging port)'));
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); }
    if (d.method === 'Runtime.exceptionThrown') errors.push('EXCEPTION ' + String((d.params.exceptionDetails.exception && d.params.exceptionDetails.exception.description) || d.params.exceptionDetails.text).slice(0, 500));
    if (d.method === 'Runtime.consoleAPICalled') {
      const text = d.params.args.map((a) => a.value || a.description || '').join(' ');
      if (d.params.type === 'error' || d.params.type === 'warning') errors.push(d.params.type.toUpperCase() + ' ' + text.slice(0, 500));
      else if (text.startsWith('[audio-check]')) process.stderr.write(text + '\n');
    }
  };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: 'file://' + path.join(__dirname, 'audio-check.html') });
  let ready = false;
  for (let i = 0; i < 300 && !(ready = await evalJS('typeof AudioCheck === "object"').catch(() => false)); i++) await sleep(200);
  if (!ready) throw new Error('tools/audio-check.html did not load:\n' + errors.join('\n'));
  if (abArg) {
    let dir = abArg;
    if (!(fs.existsSync(dir) && fs.statSync(dir).isDirectory())) {   // a commit: take its engine out of git
      dir = path.join(DIR, 'ab'); fs.mkdirSync(dir);
      for (const f of ['core.js', 'audio.js', 'music.js']) try { fs.writeFileSync(path.join(dir, f), execFileSync('git', ['show', abArg + ':js/' + f], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })); } catch (e) { if (f !== 'music.js') throw new Error('no js/' + f + ' at ' + abArg); }
    }
    await send('Performance.enable');
    await evalJS(`AudioCheck.abInit(${JSON.stringify('file://' + path.resolve(dir))})`);
    // processor seconds this page's process has used so far (render threads included): steadier than the clock on a busy machine
    const cpu = async () => (await send('Performance.getMetrics')).metrics.find((m) => m.name === 'ProcessTime').value * 1000;
    const turns = { now: [], before: [] };
    for (let k = 0; k < runs; k++) {
      process.stderr.write(`[audio-check] A/B turn ${k + 1} of ${runs}\n`);
      for (const side of k % 2 ? ['before', 'now'] : ['now', 'before']) {   // who goes first alternates
        const c0 = await cpu(), full = await evalJS(`AudioCheck.abTurn('${side}', 'max')`), c1 = await cpu(), idle = await evalJS(`AudioCheck.abTurn('${side}', '')`), c2 = await cpu();
        turns[side].push({ cpu: c1 - c0, cpuIdle: c2 - c1, wall: full.wall, wallIdle: idle.wall, liveAvg: full.liveAvg, live: full.live, nodes: full.nodes });
      }
    }
    const min = (list, k) => Math.min(...list.map((t) => t[k])), ms = (v) => v.toFixed(0) + ' ms';
    const S = (side) => ({ cpu: min(turns[side], 'cpu'), cpuIdle: min(turns[side], 'cpuIdle'), wall: min(turns[side], 'wall'), wallIdle: min(turns[side], 'wallIdle'), t: turns[side][0] });
    const b = S('before'), n = S('now'), ratio = (n.cpu - n.cpuIdle) / (b.cpu - b.cpuIdle), wr = (n.wall - n.wallIdle) / (b.wall - b.wallIdle);
    process.stdout.write(['## Offline cost of the 60 s busy day: now against ' + abArg + ' (turn about, best of ' + runs + ' each)', '', '| | before | now |', '|---|---|---|',
      '| processor time, render | ' + ms(b.cpu) + ' | ' + ms(n.cpu) + ' |', '| processor time, the same with nothing playing | ' + ms(b.cpuIdle) + ' | ' + ms(n.cpuIdle) + ' |', '| **processor time, net engine cost** | ' + ms(b.cpu - b.cpuIdle) + ' | ' + ms(n.cpu - n.cpuIdle) + ' |',
      '| clock time, net engine cost | ' + ms(b.wall - b.wallIdle) + ' | ' + ms(n.wall - n.wallIdle) + ' |',
      '| voices alive on average | ' + b.t.liveAvg.toFixed(1) + ' | ' + n.t.liveAvg.toFixed(1) + ' |', '| voices alive, peak | ' + b.t.live + ' | ' + n.t.live + ' |', '| audio nodes made | ' + b.t.nodes + ' | ' + n.t.nodes + ' |', '',
      'Now costs **' + ratio.toFixed(2) + 'x** the processor time it did (limit 1.3x): ' + (ratio <= 1.3 ? 'inside' : '**OVER**') + '. By the clock: ' + wr.toFixed(2) + 'x. Machine load ' + os.loadavg()[0].toFixed(1) + ' on ' + os.cpus().length + ' cores.',
      'Check the meter first: `--ab=HEAD` compares the engine with itself and should print 1.00x; how far off it is, is how far to trust this.', ''].join('\n'));
    if (errors.length) process.stdout.write('\nConsole errors:\n' + [...new Set(errors)].map((e) => '- ' + e).join('\n') + '\n');
    ws.close(); chrome.kill(); process.exit(0);
  }
  const res = JSON.parse(await evalJS(`AudioCheck.run(${JSON.stringify({ only: only ? only.split(',') : null, runs })}).then(function (r) { window.__res = r; return JSON.stringify(r); })`));
  try { res.meta.commit = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() + (execSync('git status --porcelain js', { cwd: ROOT }).toString().trim() ? ' + uncommitted changes in js/' : ''); } catch (e) { /* not a checkout */ }
  const size = (f) => { try { return fs.statSync(path.join(ROOT, 'js', f)).size; } catch (e) { return 0; } };
  res.meta.sourceBytes = size('audio.js') + size('music.js');
  res.meta.load = os.loadavg()[0]; res.meta.cores = os.cpus().length;
  let md = await evalJS('AudioCheck.md(window.__res)');
  md += `\n## Source\n\n- Commit: ${res.meta.commit || 'unknown'}.\n- \`js/audio.js\` + \`js/music.js\`: ${(res.meta.sourceBytes / 1024).toFixed(1)} KB (limit 130 KB).\n`;
  md += `- Machine load when this ran: ${res.meta.load.toFixed(1)} on ${res.meta.cores} cores.${res.meta.load > res.meta.cores ? ' **The machine was overloaded: the millisecond rows of the CPU table are not trustworthy** (everything else is unaffected).' : ''}\n`;
  if (errors.length) md += '\n## Console errors while rendering\n\n' + [...new Set(errors)].map((e) => '- ' + e).join('\n') + '\n';
  if (cmp) md += compare(JSON.parse(fs.readFileSync(cmp, 'utf8')), res);
  if (out) {
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'audio-check.md'), md);
    fs.writeFileSync(path.join(out, 'audio-check.json'), JSON.stringify(res));
    const keys = wavs === 'none' ? [] : (await evalJS('AudioCheck.keys()')).filter((k) => wavs === 'all' || /^(effects-reel|theme-|busy-full)/.test(k));
    for (const k of keys) fs.writeFileSync(path.join(out, k.replace(/[^\w-]+/g, '_') + '.wav'), Buffer.from(await evalJS(`AudioCheck.wav(${JSON.stringify(k)})`), 'base64'));
    process.stderr.write(`wrote ${path.join(out, 'audio-check.md')}, audio-check.json and ${keys.length} WAV files\n`);
  }
  process.stdout.write(md);
  const failed = res.meta.selftest.filter((s) => !s.ok);
  if (failed.length) process.stderr.write('METER SELF TEST FAILED: ' + failed.map((s) => s.what).join('; ') + '\n');
  ws.close(); chrome.kill(); process.exit(failed.length || errors.some((e) => e.startsWith('EXCEPTION')) ? 1 : 0);
})().catch((e) => { console.error(e); chrome.kill(); process.exit(1); });
