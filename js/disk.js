/* ==========================================================================
   OS-Learning Web App — disk.js
   Module 5: Disk Scheduling Visualizer
   Algorithms: FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';

  /* ======================================================================
     ENGINE (pure)
     path: every cylinder the head visits, in order, starting at the head.
     Each hop is tagged: 'serve' (a request), 'edge' (disk end touched by
     SCAN / C-SCAN) or 'jump' (C-SCAN / C-LOOK return sweep).
     ====================================================================== */
  function diskSchedule(head, reqs, dir, algo, size = 200, countJump = true) {
    const last = size - 1;
    const hops = [{ cyl: head, kind: 'start' }];
    const serve = (c) => hops.push({ cyl: c, kind: 'serve' });
    const asc = (a) => [...a].sort((x, y) => x - y);
    const desc = (a) => [...a].sort((x, y) => y - x);
    // requests on the side we sweep first include the head's own cylinder
    const right = reqs.filter((r) => (dir === 'right' ? r >= head : r > head));
    const left = reqs.filter((r) => (dir === 'right' ? r < head : r <= head));

    if (algo === 'FCFS') reqs.forEach(serve);
    else if (algo === 'SSTF') {
      const pending = [...reqs];
      let pos = head;
      while (pending.length) {
        let bi = 0;
        for (let i = 1; i < pending.length; i++) {
          const d = Math.abs(pending[i] - pos), bd = Math.abs(pending[bi] - pos);
          if (d < bd || (d === bd && pending[i] < pending[bi])) bi = i; // tie → lower cylinder
        }
        pos = pending.splice(bi, 1)[0];
        serve(pos);
      }
    } else if (algo === 'SCAN') {
      if (dir === 'right') { asc(right).forEach(serve); if (left.length) { if (hops[hops.length - 1].cyl !== last) hops.push({ cyl: last, kind: 'edge' }); desc(left).forEach(serve); } }
      else { desc(left).forEach(serve); if (right.length) { if (hops[hops.length - 1].cyl !== 0) hops.push({ cyl: 0, kind: 'edge' }); asc(right).forEach(serve); } }
    } else if (algo === 'CSCAN') {
      if (dir === 'right') {
        asc(right).forEach(serve);
        if (left.length) { if (hops[hops.length - 1].cyl !== last) hops.push({ cyl: last, kind: 'edge' }); hops.push({ cyl: 0, kind: 'jump' }); asc(left).forEach(serve); }
      } else {
        desc(left).forEach(serve);
        if (right.length) { if (hops[hops.length - 1].cyl !== 0) hops.push({ cyl: 0, kind: 'edge' }); hops.push({ cyl: last, kind: 'jump' }); desc(right).forEach(serve); }
      }
    } else if (algo === 'LOOK') {
      if (dir === 'right') { asc(right).forEach(serve); desc(left).forEach(serve); }
      else { desc(left).forEach(serve); asc(right).forEach(serve); }
    } else if (algo === 'CLOOK') {
      if (dir === 'right') { asc(right).forEach(serve); if (left.length) { const l = asc(left); hops.push({ cyl: l[0], kind: 'jump' }); l.slice(1).forEach(serve); } }
      else { desc(left).forEach(serve); if (right.length) { const r = desc(right); hops.push({ cyl: r[0], kind: 'jump' }); r.slice(1).forEach(serve); } }
    } else throw new Error('Unknown disk algorithm ' + algo);

    // C-LOOK's jump lands on a request: it is served there
    let total = 0, jump = 0;
    for (let i = 1; i < hops.length; i++) {
      const d = Math.abs(hops[i].cyl - hops[i - 1].cyl);
      if (hops[i].kind === 'jump') jump += d;
      total += d;
    }
    const counted = countJump ? total : total - jump;
    const order = hops.filter((h) => h.kind === 'serve' || (h.kind === 'jump' && algo === 'CLOOK')).map((h) => h.cyl);
    return { hops, order, total: counted, jump, avg: reqs.length ? counted / reqs.length : 0 };
  }

  const DALGOS = { FCFS: 'FCFS', SSTF: 'SSTF', SCAN: 'SCAN', CSCAN: 'C-SCAN', LOOK: 'LOOK', CLOOK: 'C-LOOK' };

  if (typeof module !== 'undefined' && module.exports) { module.exports = { diskSchedule, DALGOS }; return; }

  /* ======================================================================
     UI
     ====================================================================== */
  const { $, $$, esc, toInt, toIntList, toast, fmt } = OS;
  let root, algo = 'FCFS', dir = 'right', res = null, cfg = null, player, lastK = 0;

  function renderShell() {
    root.innerHTML = `
      <span class="eyebrow"><i class="fa-solid fa-hard-drive"></i> Module 5</span>
      <h2 class="page-title mt-1">Disk &amp; NVMe I/O Scheduling Visualizer</h2>
      <p class="page-sub">Watch the read/write head trace its seek path across the cylinders, with a live movement counter. Every algorithm serves the same queue, so the totals show which one travels least.</p>

      <div class="card mt-5">
        <div class="grid gap-3" style="grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));">
          <label class="field"><span>Initial head position</span><input class="input" id="dkHead" type="number" min="0" max="199" value="50" inputmode="numeric"></label>
          <label class="field"><span>Disk size (cylinders)</span><input class="input" id="dkSize" type="number" min="10" max="10000" value="200" inputmode="numeric"></label>
          <div class="field"><span>Direction (SCAN / LOOK family)</span><div class="seg" id="dkDir"><button data-d="left"><i class="fa-solid fa-arrow-left"></i> Left (→0)</button><button data-d="right" class="on">Right (→max) <i class="fa-solid fa-arrow-right"></i></button></div></div>
        </div>
        <label class="field mt-3"><span>Request queue (cylinder numbers, comma or space separated)</span><input class="input" id="dkQueue" value="82, 170, 43, 140, 24, 16, 190"></label>
        <div class="flex flex-wrap items-center gap-3 mt-3">
          <div class="seg" id="dkAlgo" role="group" aria-label="Algorithm">${Object.entries(DALGOS).map(([k, v]) => `<button data-a="${k}" class="${k === algo ? 'on' : ''}">${v}</button>`).join('')}</div>
          <label class="flex items-center gap-2 small muted"><input type="checkbox" id="dkJump" checked style="width:18px;height:18px;accent-color:var(--primary)"> Count C-SCAN / C-LOOK return jump</label>
          <select class="select" id="dkPreset" style="max-width:260px"><option value="">Load preset…</option><option value="a">Head 50 · 82,170,43,140,24,16,190</option><option value="b">Silberschatz: head 53 · 98,183,37,122,14,124,65,67</option><option value="c">Random queue</option></select>
          <button class="btn btn-primary" id="dkRun"><i class="fa-solid fa-play"></i> Run</button>
        </div>
      </div>

      <div class="card mt-4" id="dkOut" style="display:none">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="card-title"><i class="fa-solid fa-chart-line"></i> Head movement <span class="pill info" id="dkTag"></span></div>
          ${OS.playerBar('dkP')}
        </div>
        <svg class="disk-svg mt-3" id="dkSvg" role="img" aria-label="Disk head movement chart"></svg>
        <div class="grid gap-3 mt-3" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));" id="dkStats"></div>
        <div class="mt-3 small"><span class="muted">Seek sequence:</span> <span class="mono" id="dkSeq"></span></div>
        <div class="mt-1 small mono faint" id="dkCalc" style="overflow-wrap:anywhere"></div>
      </div>

      <div class="card mt-4" id="dkCmpCard" style="display:none">
        <div class="card-title"><i class="fa-solid fa-ranking-star"></i> All six on the same queue</div>
        <div class="grid gap-2 mt-3" id="dkCmp"></div>
      </div>

      <div class="mt-4">${OS.drawer('Disk Scheduling', DRAWER)}</div>`;
  }

  function readCfg() {
    try {
      const size = toInt($('#dkSize').value, { min: 10, max: 10000, name: 'Disk size' });
      const head = toInt($('#dkHead').value, { min: 0, max: size - 1, name: 'Head position' });
      const reqs = toIntList($('#dkQueue').value, { min: 0, max: size - 1, name: 'Request queue', maxLen: 50 });
      $$('#dkSize,#dkHead,#dkQueue').forEach((x) => x.classList.remove('invalid'));
      return { size, head, reqs, countJump: $('#dkJump').checked };
    } catch (e) {
      const m = e.message;
      const el = m.startsWith('Disk') ? '#dkSize' : m.startsWith('Head') ? '#dkHead' : '#dkQueue';
      $(el).classList.add('invalid');
      toast(m + (el === '#dkQueue' ? ` Cylinders must be between 0 and ${Math.max(0, (+$('#dkSize').value || 200) - 1)}.` : ''));
      return null;
    }
  }

  function run() {
    cfg = readCfg();
    if (!cfg) return;
    res = diskSchedule(cfg.head, cfg.reqs, dir, algo, cfg.size, cfg.countJump);
    $('#dkOut').style.display = '';
    $('#dkTag').textContent = `${DALGOS[algo]}${['SCAN', 'CSCAN', 'LOOK', 'CLOOK'].includes(algo) ? ' · ' + (dir === 'right' ? 'toward ' + (cfg.size - 1) : 'toward 0') : ''}`;
    player.setMax(res.hops.length - 1);
    player.play();
    renderCompare();
  }

  function draw(k = player ? player.i : 0) {
    if (!res) return;
    const svg = $('#dkSvg');
    const W = Math.max(300, svg.clientWidth || 600);
    const rows = res.hops.length;
    const T = 34, B = 16, L = 16, R = 16, rowH = rows > 20 ? 22 : 34;
    const H = T + B + (rows - 1) * rowH;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', H);
    const x = (c) => L + (c / (cfg.size - 1)) * (W - L - R);
    const y = (i) => T + i * rowH;
    let s = `<line x1="${L}" x2="${W - R}" y1="${T - 14}" y2="${T - 14}" stroke="var(--line-2)"/>`;
    const ticks = new Set([0, cfg.size - 1, cfg.head, ...cfg.reqs]);
    const placed = [];
    [...ticks].sort((a, b) => a - b).forEach((c) => {
      const px = x(c);
      s += `<line x1="${px}" x2="${px}" y1="${T - 18}" y2="${H - B}" stroke="var(--line)" stroke-dasharray="2 4"/>`;
      if (placed.every((p) => Math.abs(p - px) > 22)) { s += `<text x="${px}" y="${T - 22}" text-anchor="middle">${c}</text>`; placed.push(px); }
    });
    for (let i = 1; i <= k; i++) {
      const a = res.hops[i - 1], b = res.hops[i];
      const isJump = b.kind === 'jump';
      const fresh = i === k && k > lastK && !isJump;
      s += `<line x1="${x(a.cyl)}" y1="${y(i - 1)}" x2="${x(b.cyl)}" y2="${y(i)}" stroke="${isJump ? 'var(--wait-fill)' : 'var(--primary)'}" stroke-width="3" stroke-linecap="round" ${isJump ? 'stroke-dasharray="6 5"' : ''} ${fresh ? 'pathLength="1" class="seg-draw"' : ''}><title>${a.cyl} → ${b.cyl}: ${Math.abs(b.cyl - a.cyl)} cylinders${isJump ? ' (return jump)' : ''}</title></line>`;
    }
    res.hops.forEach((h, i) => {
      if (i > k) return;
      const fill = h.kind === 'start' ? 'var(--fault-fill)' : h.kind === 'serve' || (h.kind === 'jump' && algo === 'CLOOK') ? 'var(--wasabi-deep)' : 'var(--ink-3)';
      if (i === k) s += `<circle cx="${x(h.cyl)}" cy="${y(i)}" r="13" fill="none" stroke="var(--wasabi-deep)" stroke-width="2" class="head-pulse"><title>Read/write head</title></circle>`;
      s += `<circle cx="${x(h.cyl)}" cy="${y(i)}" r="${i === k ? 7 : 5}" fill="${fill}" stroke="var(--card)" stroke-width="2"><title>${h.kind === 'start' ? 'Start' : h.kind === 'serve' ? 'Serve' : h.kind === 'edge' ? 'Disk end' : 'Jump to'} ${h.cyl}</title></circle>`;
      const lx = x(h.cyl) + (x(h.cyl) > W - 60 ? -10 : 10);
      s += `<text x="${lx}" y="${y(i) + 4}" text-anchor="${x(h.cyl) > W - 60 ? 'end' : 'start'}" style="fill:var(--ink);font-weight:600">${h.cyl}</text>`;
    });
    svg.innerHTML = s;
    lastK = k;
    // stats for progress so far
    let moved = 0;
    for (let i = 1; i <= k; i++) if (!(res.hops[i].kind === 'jump' && !cfg.countJump)) moved += Math.abs(res.hops[i].cyl - res.hops[i - 1].cyl);
    const served = res.hops.slice(1, k + 1).filter((h) => h.kind === 'serve' || (h.kind === 'jump' && algo === 'CLOOK')).length;
    $('#dkStats').innerHTML = [
      ['Total head movement', `${res.total} cyl`, 'var(--primary)'],
      ['Moved so far', `${moved} cyl`, 'var(--wait)'],
      ['Requests served', `${served} / ${cfg.reqs.length}`, 'var(--run)'],
      ['Avg seek / request', fmt(res.avg) + ' cyl', 'var(--ink-2)'],
      ['Same queue on NVMe', '0 seek', 'var(--run)'],
    ].map(([l, v, c]) => `<div class="stat"><div class="label"><span class="dot" style="color:${c}"></span> ${l}</div><div class="value">${v}</div></div>`).join('');
    $('#dkSeq').innerHTML = res.hops.map((h, i) => `<span style="${i <= k ? '' : 'opacity:.3'};${h.kind === 'edge' || (h.kind === 'jump' && algo !== 'CLOOK') ? 'color:var(--wait)' : ''}">${h.cyl}</span>`).join(' → ');
    $('#dkCalc').textContent = 'Σ = ' + res.hops.slice(1).map((h, i) => `|${h.cyl}−${res.hops[i].cyl}|`).join(' + ') + ` = ${res.total + (cfg.countJump ? 0 : res.jump)}` + (!cfg.countJump && res.jump ? ` − jump ${res.jump} = ${res.total}` : '');
  }

  function renderCompare() {
    const all = Object.keys(DALGOS).map((k) => ({ k, r: diskSchedule(cfg.head, cfg.reqs, dir, k, cfg.size, cfg.countJump) }));
    const mx = Math.max(...all.map((x) => x.r.total), 1), best = Math.min(...all.map((x) => x.r.total));
    $('#dkCmp').innerHTML = `<div class="small muted">Total head movement in cylinders (lower is better) · direction ${dir}</div>` + all.map((x) => `
      <div class="bar-row"><span class="small">${DALGOS[x.k]}${x.r.total === best ? ' <i class="fa-solid fa-trophy" style="color:var(--wait)"></i>' : ''}</span>
      <div class="bar-track"><div class="bar-fill ${x.r.total === best ? 'best' : ''}" style="width:${(x.r.total / mx) * 100}%"></div></div>
      <span class="mono small" style="text-align:right">${x.r.total}</span></div>`).join('');
    $('#dkCmpCard').style.display = '';
  }

  function wire() {
    $('#dkAlgo').onclick = (e) => { const b = e.target.closest('button[data-a]'); if (!b) return; algo = b.dataset.a; $$('#dkAlgo button').forEach((x) => x.classList.toggle('on', x === b)); run(); };
    $('#dkDir').onclick = (e) => { const b = e.target.closest('button[data-d]'); if (!b) return; dir = b.dataset.d; $$('#dkDir button').forEach((x) => x.classList.toggle('on', x === b)); run(); };
    $('#dkJump').onchange = run;
    $('#dkRun').onclick = run;
    $('#dkSize').onchange = () => { const v = Number($('#dkSize').value); if (Number.isInteger(v) && v >= 10) $('#dkHead').max = v - 1; };
    $('#dkPreset').onchange = (e) => {
      const v = e.target.value; e.target.value = '';
      if (v === 'a') { $('#dkHead').value = 50; $('#dkQueue').value = '82, 170, 43, 140, 24, 16, 190'; $('#dkSize').value = 200; }
      if (v === 'b') { $('#dkHead').value = 53; $('#dkQueue').value = '98, 183, 37, 122, 14, 124, 65, 67'; $('#dkSize').value = 200; }
      if (v === 'c') { const size = 200; $('#dkSize').value = size; $('#dkHead').value = OS.randInt(0, size - 1); $('#dkQueue').value = Array.from({ length: OS.randInt(6, 10) }, () => OS.randInt(0, size - 1)).join(', '); }
      if (v) run();
    };
    player = new OS.Player({ max: 0, onStep: (i) => draw(i), baseMs: 650 });
    OS.wirePlayer('dkP', player, (i, m) => `move ${i} / ${m}`);
    const ro = new ResizeObserver(() => draw());
    ro.observe($('#dkSvg'));
  }

  const DRAWER = {
    concept: `<p>On a hard disk, the slowest part of an I/O is the <b>seek</b>: moving the arm to the right cylinder. The disk scheduler reorders pending requests to cut total head movement.</p>
      <ul>
        <li><b>FCFS</b> — serve in arrival order. Fair, but the head zig-zags.</li>
        <li><b>SSTF</b> — always go to the nearest request. Low seek time but can <b>starve</b> far requests.</li>
        <li><b>SCAN</b> (elevator) — sweep to one <b>end of the disk</b>, then reverse.</li>
        <li><b>C-SCAN</b> — sweep to the end, <b>jump back</b> to the other end, sweep again in the same direction. More uniform waiting time.</li>
        <li><b>LOOK / C-LOOK</b> — like SCAN / C-SCAN but turn around at the <b>last request</b> instead of the disk edge.</li>
      </ul>
      <p class="mt-2"><b>NVMe SSDs</b> have no moving head: any block costs about the same to reach, so seek-ordering algorithms bring no gain. Linux uses the <span class="mono">none</span> scheduler for them and relies on many deep hardware queues instead (up to 64K queues × 64K commands).</p>
      <p class="mt-2">Textbooks differ on whether the C-SCAN/C-LOOK return jump counts toward head movement; use the checkbox to match your course. With it on, the example queue from head 50 gives FCFS 642, SSTF 208, SCAN 332, C-SCAN 391, LOOK 314 and C-LOOK 341 cylinders (direction right).</p>`,
    formulas: `Total head movement = Σ |cylinder(i) − cylinder(i−1)|
Average seek length  = total head movement / number of requests
Seek time ≈ movement × time per cylinder;   Access time = seek + rotational latency + transfer`,
    complexity: `<p>FCFS <span class="mono">O(n)</span>; SSTF <span class="mono">O(n²)</span> with a scan (or <span class="mono">O(n log n)</span> with a balanced tree); SCAN/C-SCAN/LOOK/C-LOOK <span class="mono">O(n log n)</span> for the sort, then one linear sweep. All use <span class="mono">O(n)</span> space.</p>`,
    pros: ['SSTF: much less movement than FCFS', 'SCAN/LOOK: no starvation, good under heavy load', 'C-SCAN/C-LOOK: most uniform waiting time'],
    cons: ['FCFS: wild swings under load', 'SSTF: starvation of requests at the edges', 'SCAN: travels to the edge even with nothing there', 'C-SCAN: the return sweep is pure overhead'],
    realWorld: `<p><b>Linux</b> exposes I/O schedulers per block device (<span class="mono">/sys/block/sda/queue/scheduler</span>): <b>mq-deadline</b> (sorted elevator plus deadlines to prevent starvation), <b>BFQ</b> (fair, budget-based) and <b>none</b> for NVMe SSDs, where there is no head to move. <b>Windows</b> relies mainly on the drive's own <b>Native Command Queuing (NCQ)</b>, which reorders requests inside the disk firmware with elevator-like logic, plus I/O priorities.</p>`,
  };

  OS.register({
    id: 'disk', title: 'Disk & NVMe I/O', icon: 'fa-hard-drive',
    blurb: 'FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK with an animated seek chart and totals.',
    init(el) { root = el; renderShell(); wire(); },
    onShow() { if (!res) run(); else draw(); },
    reset() { algo = 'FCFS'; dir = 'right'; $('#dkHead').value = 50; $('#dkSize').value = 200; $('#dkQueue').value = '82, 170, 43, 140, 24, 16, 190'; $('#dkJump').checked = true; $$('#dkAlgo button').forEach((x) => x.classList.toggle('on', x.dataset.a === 'FCFS')); $$('#dkDir button').forEach((x) => x.classList.toggle('on', x.dataset.d === 'right')); res = null; if (root.closest('.view.active')) run(); else { $('#dkOut').style.display = 'none'; $('#dkCmpCard').style.display = 'none'; } },
    onHide() { player && player.pause(); },
  });
})();
