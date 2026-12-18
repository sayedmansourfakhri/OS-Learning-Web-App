/* Engine tests — run with:  node tests/engine.test.js
   Checks every algorithm against published textbook answers. */
const assert = require('assert');
const { simulate } = require('../js/scheduling.js');
const { safety, request } = require('../js/deadlock.js');
const { allocate, memStats, free, compact, normalize, pageReplace } = require('../js/memory.js');
const { diskSchedule } = require('../js/disk.js');
const { QUESTIONS, pickNext } = require('../js/quiz.js');
const { ioModel, latencyBucket } = require('../js/iouring.js');
const { DOCS, renderMarkdown, TEST_COUNT } = require('../js/docs.js');

let passed = 0, total = 0;
const t = (name, fn) => { total++; try { fn(); passed++; console.log('  ✓ ' + name); } catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1; } };
const P = (rows) => rows.map(([at, bt, pr = 1], i) => ({ pid: 'P' + (i + 1), at, bt, pr }));

console.log('CPU scheduling');
const silb = P([[0, 24], [0, 3], [0, 3]]);
t('FCFS convoy: avg WT 17', () => assert.strictEqual(simulate(silb, 'FCFS').summary.avgWT, 17));
t('RR q=4 convoy: avg WT 17/3', () => assert.ok(Math.abs(simulate(silb, 'RR', 4).summary.avgWT - 17 / 3) < 1e-9));
const mixed = P([[0, 8], [1, 4], [2, 9], [3, 5]]);
t('SRTF Silberschatz: avg WT 6.5', () => assert.strictEqual(simulate(mixed, 'SRTF').summary.avgWT, 6.5));
t('SJF NP same data: avg WT 7.75', () => assert.strictEqual(simulate(mixed, 'SJF').summary.avgWT, 7.75));
const sjf = P([[0, 6], [0, 8], [0, 7], [0, 3]]);
t('SJF all at 0: avg WT 7', () => assert.strictEqual(simulate(sjf, 'SJF').summary.avgWT, 7));
const prio = P([[0, 10, 3], [0, 1, 1], [0, 2, 4], [0, 1, 5], [0, 5, 2]]);
t('Priority NP Silberschatz: avg WT 8.2', () => assert.ok(Math.abs(simulate(prio, 'PNP').summary.avgWT - 8.2) < 1e-9));
t('Priority NP order P2 P5 P1 P3 P4', () => assert.deepStrictEqual(simulate(prio, 'PNP').segments.map((s) => s.pid), ['P2', 'P5', 'P1', 'P3', 'P4']));
const pp = P([[0, 4, 2], [1, 3, 1], [2, 1, 4], [3, 5, 3]]);
t('Preemptive priority: P1 preempted at 1 by P2', () => assert.deepStrictEqual(simulate(pp, 'PP').segments.map((s) => `${s.pid}:${s.start}-${s.end}`), ['P1:0-1', 'P2:1-4', 'P1:4-7', 'P4:7-12', 'P3:12-13']));
const rr = P([[0, 5], [1, 3], [2, 1], [3, 2], [4, 3]]);
t('RR q=2 arrivals before preempted process', () => assert.deepStrictEqual(simulate(rr, 'RR', 2).segments.map((s) => s.pid).join(' '), 'P1 P2 P3 P1 P4 P5 P2 P1 P5'));
t('RR q=2 CT values', () => assert.deepStrictEqual(simulate(rr, 'RR', 2).results.map((r) => r.ct), [13, 12, 5, 9, 14]));
const idle = P([[2, 3], [10, 2]]);
t('Idle gaps recorded & utilization', () => { const r = simulate(idle, 'FCFS'); assert.deepStrictEqual(r.segments.map((s) => s.pid), ['IDLE', 'P1', 'IDLE', 'P2']); assert.ok(Math.abs(r.summary.util - 50) < 1e-9); });
t('Every algorithm conserves burst time & has no NaN', () => {
  for (let k = 0; k < 200; k++) {
    const ps = P(Array.from({ length: 1 + (k % 8) }, () => [Math.floor(Math.random() * 15), 1 + Math.floor(Math.random() * 9), 1 + Math.floor(Math.random() * 5)]));
    for (const a of ['FCFS', 'SJF', 'SRTF', 'PNP', 'PP', 'RR']) {
      const r = simulate(ps, a, 1 + (k % 4));
      const busy = r.segments.filter((s) => s.pid !== 'IDLE').reduce((s, x) => s + x.end - x.start, 0);
      assert.strictEqual(busy, ps.reduce((s, p) => s + p.bt, 0));
      r.results.forEach((x) => { assert.ok(x.wt >= 0 && x.rt >= 0 && x.rt <= x.wt); });
      Object.values(r.summary).forEach((v) => assert.ok(Number.isFinite(v)));
    }
  }
});

console.log("Banker's algorithm");
const A = [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]], M = [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]];
t('Safe sequence <P1, P3, P4, P0, P2>', () => { const r = safety(A, M, [3, 3, 2]); assert.ok(r.safe); assert.deepStrictEqual(r.sequence, [1, 3, 4, 0, 2]); });
t('Need matrix', () => assert.deepStrictEqual(safety(A, M, [3, 3, 2]).need, [[7, 4, 3], [1, 2, 2], [6, 0, 0], [0, 1, 1], [4, 3, 1]]));
t('Unsafe preset stuck on P0, P2, P4', () => { const r = safety(A, M, [1, 1, 1]); assert.ok(!r.safe); assert.deepStrictEqual(r.stuck, [0, 2, 4]); });
t('P1 request (1,0,2) granted', () => { const r = request(A, M, [3, 3, 2], 1, [1, 0, 2]); assert.strictEqual(r.status, 'granted'); assert.deepStrictEqual(r.avail, [2, 3, 0]); });
t('P4 request (3,3,0) must wait', () => assert.strictEqual(request(A, M, [2, 3, 0], 4, [3, 3, 0]).status, 'wait'));
t('P0 request (0,2,0) after P1 grant is unsafe', () => { const a1 = request(A, M, [3, 3, 2], 1, [1, 0, 2]); assert.strictEqual(request(a1.alloc, M, a1.avail, 0, [0, 2, 0]).status, 'unsafe'); });
t('Request beyond need → error', () => assert.strictEqual(request(A, M, [3, 3, 2], 3, [1, 0, 0]).status, 'error'));

console.log('Memory allocation');
const layout = normalize([{ kind: 'os', size: 100 }, { kind: 'hole', size: 100 }, { kind: 'ext', size: 50 }, { kind: 'hole', size: 500 }, { kind: 'ext', size: 50 }, { kind: 'hole', size: 200 }, { kind: 'ext', size: 50 }, { kind: 'hole', size: 300 }, { kind: 'ext', size: 50 }, { kind: 'hole', size: 600 }]);
const place = (strategy) => { let b = layout; const placed = []; [212, 417, 112, 426].forEach((r, i) => { const x = allocate(b, 'R' + i, r, strategy); if (x.ok) { b = x.blocks; placed.push(x.holeSize); } else placed.push('wait'); }); return placed; };
t('First fit: 500, 600, 288, wait', () => assert.deepStrictEqual(place('first'), [500, 600, 288, 'wait']));
t('Best fit: 300, 500, 200, 600', () => assert.deepStrictEqual(place('best'), [300, 500, 200, 600]));
t('Worst fit: 600, 500, 388, wait', () => assert.deepStrictEqual(place('worst'), [600, 500, 388, 'wait']));
t('Internal fragmentation with 16 KB unit', () => { const x = allocate(normalize([{ kind: 'hole', size: 1000 }]), 'P1', 212, 'first', 16); assert.strictEqual(memStats(x.blocks).internal, 12); });
t('Free merges neighbouring holes', () => { let b = normalize([{ kind: 'hole', size: 300 }]); b = allocate(b, 'A', 100, 'first').blocks; b = allocate(b, 'B', 100, 'first').blocks; b = free(b, 'A'); b = free(b, 'B'); assert.strictEqual(b.length, 1); assert.strictEqual(b[0].size, 300); });
t('Compaction removes external fragmentation', () => { const s = memStats(compact(layout)); assert.strictEqual(s.external, 0); assert.strictEqual(s.holes, 1); });

console.log('Page replacement');
const s20 = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
t('FIFO 20 refs / 3 frames = 15 faults', () => assert.strictEqual(pageReplace(s20, 3, 'FIFO').faults, 15));
t('LRU 20 refs / 3 frames = 12 faults', () => assert.strictEqual(pageReplace(s20, 3, 'LRU').faults, 12));
t('OPT 20 refs / 3 frames = 9 faults', () => assert.strictEqual(pageReplace(s20, 3, 'OPT').faults, 9));
const bel = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
t("Belady: FIFO 3 frames = 9, 4 frames = 10", () => { assert.strictEqual(pageReplace(bel, 3, 'FIFO').faults, 9); assert.strictEqual(pageReplace(bel, 4, 'FIFO').faults, 10); });
const s13 = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2];
console.log('    (13-ref course example, 3 frames: FIFO ' + pageReplace(s13, 3, 'FIFO').faults + ', LRU ' + pageReplace(s13, 3, 'LRU').faults + ', OPT ' + pageReplace(s13, 3, 'OPT').faults + ')');

console.log('Disk scheduling');
const q = [82, 170, 43, 140, 24, 16, 190];
const exp = { FCFS: 642, SSTF: 208, SCAN: 332, CSCAN: 391, LOOK: 314, CLOOK: 341 };
Object.entries(exp).forEach(([a, v]) => t(`${a} head 50 right = ${v}`, () => assert.strictEqual(diskSchedule(50, q, 'right', a).total, v)));
const q2 = [98, 183, 37, 122, 14, 124, 65, 67];
t('Silberschatz FCFS head 53 = 640', () => assert.strictEqual(diskSchedule(53, q2, 'right', 'FCFS').total, 640));
t('Silberschatz SSTF head 53 = 236', () => assert.strictEqual(diskSchedule(53, q2, 'right', 'SSTF').total, 236));
t('Silberschatz SCAN head 53 toward 0 = 236', () => assert.strictEqual(diskSchedule(53, q2, 'left', 'SCAN').total, 236));
t('All algorithms serve every request exactly once', () => {
  for (let k = 0; k < 300; k++) {
    const head = Math.floor(Math.random() * 200);
    const rq = Array.from({ length: 1 + (k % 10) }, () => Math.floor(Math.random() * 200));
    for (const a of Object.keys(exp)) for (const d of ['left', 'right']) {
      const r = diskSchedule(head, rq, d, a);
      assert.deepStrictEqual([...r.order].sort((x, y) => x - y), [...rq].sort((x, y) => x - y), `${a} ${d} head ${head} q ${rq}`);
      assert.ok(Number.isFinite(r.total) && r.total >= 0);
    }
  }
});

t('v2 workload presets (AI inference, convoy, desktop) run under all six policies', () => {
  const presets = [[[0, 18, 5], [1, 2, 1], [2, 2, 1], [4, 3, 2], [6, 2, 1], [9, 4, 3], [10, 1, 1]], [[0, 24, 2], [0, 3, 1], [0, 3, 3]], [[0, 12, 4], [1, 2, 2], [2, 1, 1], [3, 6, 3], [5, 1, 1], [8, 3, 2]]];
  presets.forEach((rows) => ['FCFS', 'SJF', 'SRTF', 'PNP', 'PP', 'RR'].forEach((a) => {
    const ps = P(rows), r = simulate(ps, a, 2);
    assert.strictEqual(r.segments.filter((x) => x.pid !== 'IDLE').reduce((n, x) => n + x.end - x.start, 0), ps.reduce((n, p) => n + p.bt, 0));
    assert.ok(r.results.every((x) => x.ct > x.at));
  }));
  // short inference jobs must wait far less under SRTF than under FCFS
  const ai = P(presets[0]);
  assert.ok(simulate(ai, 'SRTF').summary.avgWT < simulate(ai, 'FCFS').summary.avgWT / 2);
});

console.log('io_uring / eBPF model');
t('Blocking loop: 1 syscall and 2 context switches per request', () => { const m = ioModel({ n: 16, batch: 8, qd: 16, d: 80 }); assert.strictEqual(m.blocking.syscalls, 16); assert.strictEqual(m.blocking.ctxSwitches, 32); assert.strictEqual(m.blocking.time, 16 * 87); });
t('io_uring batches submissions and overlaps I/O', () => { const m = ioModel({ n: 16, batch: 8, qd: 16, d: 80 }); assert.strictEqual(m.uring.syscalls, 2); assert.strictEqual(m.uring.ctxSwitches, 2); assert.ok(m.speedup > 10); });
t('SQPOLL needs zero syscalls; small queue depth forces waves', () => { assert.strictEqual(ioModel({ n: 16, sqpoll: true }).uring.syscalls, 0); const q = ioModel({ n: 16, batch: 4, qd: 4 }); assert.strictEqual(q.uring.waves, 4); assert.strictEqual(q.uring.ctxSwitches, 8); assert.ok(q.uring.reqs.every((r, j) => j < 4 || r.start >= q.uring.reqs[j - 4].end)); });
t('eBPF latency buckets stay within 0–4', () => { for (let lat = 80; lat < 200; lat += 3) { const b = latencyBucket(lat, 80); assert.ok(b >= 0 && b <= 4); } assert.strictEqual(latencyBucket(80, 80), 0); });

console.log('Quiz');
t(`${QUESTIONS.length} questions, each with 4 options and a valid answer`, () => { assert.ok(QUESTIONS.length >= 15); QUESTIONS.forEach((x) => { assert.strictEqual(x.o.length, 4); assert.ok(x.a >= 0 && x.a < 4); x.o.forEach((o) => assert.ok(o[1].length > 10)); }); });

t('Adaptive picker starts at question 1 and targets the weakest topic', () => {
  assert.strictEqual(pickNext(QUESTIONS, new Map()), 0);
  const a = new Map([[0, (QUESTIONS[0].a + 1) % 4]]); // wrong on a Process States question
  assert.strictEqual(QUESTIONS[pickNext(QUESTIONS, a)].topic, QUESTIONS[0].topic);
});
t('Adaptive picker visits every question exactly once, then returns -1', () => {
  const a = new Map(); const seen = new Set();
  for (let k = 0; k < QUESTIONS.length; k++) { const q = pickNext(QUESTIONS, a); assert.ok(q >= 0 && !seen.has(q)); seen.add(q); a.set(q, k % 3 === 0 ? QUESTIONS[q].a : (QUESTIONS[q].a + 1) % 4); }
  assert.strictEqual(pickNext(QUESTIONS, a), -1);
});

console.log('Document studio');
t('Markdown renderer: headings, lists, tables, code', () => {
  const h = renderMarkdown('# T\n\n## Sec one\n\n- a **b**\n- `c`\n\n1. x\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```\nx < y\n```');
  ['<h1 id="t">T</h1>', '<h2 id="sec-one">', '<ul><li>a <strong>b</strong></li><li><code>c</code></li></ul>', '<ol><li>x</li></ol>', '<th>A</th>', '<td>2</td>', '<pre><code>x &lt; y</code></pre>'].forEach((frag) => assert.ok(h.includes(frag), frag));
});
t('Markdown renderer escapes HTML', () => { const h = renderMarkdown('<script>alert(1)</script> & "q"'); assert.ok(!h.includes('<script>')); assert.ok(h.includes('&lt;script&gt;') && h.includes('&amp;')); });
t('Proposal names both authors and all 7 required sections', () => {
  const md = DOCS.proposal.md;
  assert.ok(md.includes('OS-Learning Web App: An Interactive Visual Simulation Platform for Modern Operating Systems Concepts'));
  assert.ok(md.includes('Mansour Fakhri & Usman Tariq'));
  ['Abstract', 'Problem Statement', 'Project Objectives', 'Proposed System Architecture', 'Scope & Core OS Modules', '2026 UI/UX Design & Technology Stack', 'Development Milestones & Expected Outcomes'].forEach((sec, i) => assert.ok(md.includes(`## ${i + 1}. ${sec}`), sec));
});
t('Technical report names both authors and all 6 required sections', () => {
  const md = DOCS.report.md;
  assert.ok(md.includes('Design, Algorithmic Implementation, and Verification of the OS-Learning Web App v2'));
  assert.ok(md.includes('Mansour Fakhri & Usman Tariq'));
  ['Executive Summary', 'System Architecture & Modular File Structure', 'Algorithmic Design & Complexity Analysis', '2026 Spatial UI/UX Design Rationale', 'Automated Testing & Edge-Case Verification Matrix', 'Limitations & Future Work'].forEach((sec, i) => assert.ok(md.includes(`## ${i + 1}. ${sec}`), sec));
});
t('Report test count matches this suite', () => {
  // this is the last test, so `total` now counts every test in the suite, including itself
  assert.strictEqual(TEST_COUNT, total, `docs.js says ${TEST_COUNT}, suite has ${total}`);
  const matrix = DOCS.report.md.split('## 5.')[1].split('## 6.')[0].split('\n').filter((l) => /^\| [A-Za-z]/.test(l) && !l.startsWith('| Area')).map((l) => +l.trim().split('|').slice(-2, -1)[0]);
  assert.strictEqual(matrix.reduce((a, b) => a + b, 0), TEST_COUNT, 'verification matrix rows must add up to the total');
});

console.log(`\n${passed} tests passed${process.exitCode ? ' — SOME FAILED' : ''}.`);
