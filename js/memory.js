/* ==========================================================================
   OS-Learning Web App — memory.js
   Module 4: Memory Management
   Part A: Contiguous allocation — First Fit, Best Fit, Worst Fit
   Part B: Virtual memory page replacement — FIFO, LRU, Optimal
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';

  /* ======================================================================
     ENGINE (pure)
     ====================================================================== */

  /** Index of the hole chosen by the strategy, or -1. */
  function findHole(blocks, size, strategy) {
    let pick = -1;
    blocks.forEach((b, i) => {
      if (b.kind !== 'hole' || b.size < size) return;
      if (pick < 0) { pick = i; return; }
      if (strategy === 'first') return;
      if (strategy === 'best' && b.size < blocks[pick].size) pick = i;
      if (strategy === 'worst' && b.size > blocks[pick].size) pick = i;
    });
    return pick;
  }

  /** Allocate req KB (rounded up to `unit`) for pid. Returns new blocks + info. */
  function allocate(blocks, pid, req, strategy, unit = 1) {
    const size = Math.ceil(req / unit) * unit;
    const i = findHole(blocks, size, strategy);
    if (i < 0) return { ok: false, blocks, size };
    const h = blocks[i];
    const proc = { kind: 'proc', pid, req, size, start: h.start };
    const out = [...blocks.slice(0, i), proc];
    if (h.size > size) out.push({ kind: 'hole', size: h.size - size, start: h.start + size });
    out.push(...blocks.slice(i + 1));
    return { ok: true, blocks: out, size, holeIndex: i, holeSize: h.size, start: h.start };
  }

  /** Merge neighbouring holes and recompute start addresses. */
  function normalize(blocks) {
    const out = [];
    for (const b of blocks) {
      const last = out[out.length - 1];
      if (b.kind === 'hole' && last && last.kind === 'hole') last.size += b.size;
      else if (b.size > 0) out.push({ ...b });
    }
    let addr = 0;
    out.forEach((b) => { b.start = addr; addr += b.size; });
    return out;
  }

  const free = (blocks, pid) => normalize(blocks.map((b) => (b.kind === 'proc' && b.pid === pid ? { kind: 'hole', size: b.size, start: b.start } : b)));

  /** Compaction: slide every occupied block down, one big hole at the top. */
  function compact(blocks) {
    const used = blocks.filter((b) => b.kind !== 'hole');
    const freeKB = blocks.filter((b) => b.kind === 'hole').reduce((s, b) => s + b.size, 0);
    return normalize([...used, ...(freeKB ? [{ kind: 'hole', size: freeKB }] : [])]);
  }

  function memStats(blocks) {
    const holes = blocks.filter((b) => b.kind === 'hole');
    const totalFree = holes.reduce((s, b) => s + b.size, 0);
    const largest = holes.reduce((m, b) => Math.max(m, b.size), 0);
    const internal = blocks.filter((b) => b.kind === 'proc').reduce((s, b) => s + (b.size - b.req), 0);
    const total = blocks.reduce((s, b) => s + b.size, 0);
    return { totalFree, largest, holes: holes.length, internal, external: totalFree - largest, total, used: total - totalFree };
  }

  /** Page replacement. Returns one step per reference. */
  function pageReplace(refs, nFrames, algo) {
    const frames = Array(nFrames).fill(null);
    const loadedAt = Array(nFrames).fill(-1);
    const lastUsed = new Map();
    const steps = [];
    let faults = 0;
    refs.forEach((p, k) => {
      const at = frames.indexOf(p);
      if (at >= 0) {
        lastUsed.set(p, k);
        steps.push({ page: p, frames: [...frames], hit: true, slot: at, victim: null });
        return;
      }
      faults++;
      let slot = frames.indexOf(null);
      if (slot < 0) {
        const score = (s) => {
          if (algo === 'FIFO') return -loadedAt[s]; // oldest load wins
          if (algo === 'LRU') return -lastUsed.get(frames[s]); // least recently used wins
          const nx = refs.indexOf(frames[s], k + 1); // OPT: farthest next use wins
          return nx < 0 ? Infinity : nx;
        };
        slot = 0;
        for (let s = 1; s < nFrames; s++) {
          const a = score(s), b = score(slot);
          if (a > b || (a === b && loadedAt[s] < loadedAt[slot])) slot = s; // tie → loaded earliest
        }
      }
      const victim = frames[slot];
      frames[slot] = p; loadedAt[slot] = k; lastUsed.set(p, k);
      steps.push({ page: p, frames: [...frames], hit: false, slot, victim });
    });
    return { steps, faults, hits: refs.length - faults };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { findHole, allocate, free, compact, memStats, normalize, pageReplace }; return; }

  /* ======================================================================
     UI
     ====================================================================== */
  const { $, $$, esc, toInt, toIntList, toast, fmt, color } = OS;

  let root;
  let mem; // { blocks, strategy, unit, nextId, log[], colors{} }
  let pr = null, prPlayer, lastPr = 0, freshPid = null;
  let prAlgo = 'FIFO';

  const STRAT = { first: 'First Fit', best: 'Best Fit', worst: 'Worst Fit' };
  const TEXTBOOK_HOLES = [100, 500, 200, 300, 600];
  const TEXTBOOK_REQ = [212, 417, 112, 426];

  function memReset(total, osKB, unit) {
    mem = {
      strategy: mem ? mem.strategy : 'first', unit, nextId: 1, log: [], colors: {},
      blocks: normalize([{ kind: 'os', size: osKB }, { kind: 'hole', size: total - osKB }]),
    };
    publish();
  }

  function textbookLayout() {
    const blocks = [{ kind: 'os', size: 100 }];
    TEXTBOOK_HOLES.forEach((h, i) => { blocks.push({ kind: 'hole', size: h }); if (i < TEXTBOOK_HOLES.length - 1) blocks.push({ kind: 'ext', size: 50, pid: 'X' + (i + 1) }); });
    mem = { strategy: mem ? mem.strategy : 'first', unit: 1, nextId: 1, log: [], colors: {}, blocks: normalize(blocks) };
    $('#mmTotal').value = 2000; $('#mmOs').value = 100; $('#mmUnit').value = '1';
    logMem('Textbook layout: holes of 100, 500, 200, 300, 600 KB (X1–X4 are other programs already in memory).', 'inf');
    publish();
  }

  const publish = () => (OS.state.memory = mem ? { ...memStats(mem.blocks), blocks: mem.blocks, strategy: STRAT[mem.strategy], unit: mem.unit } : null);

  function logMem(msg, cls = '') {
    mem.log.push({ msg, cls });
    if (mem.log.length > 120) mem.log.shift();
  }

  function doAlloc(req, name) {
    const pid = name || 'P' + mem.nextId;
    const s = memStats(mem.blocks);
    const r = allocate(mem.blocks, pid, req, mem.strategy, mem.unit);
    if (!r.ok) {
      const why = r.size <= s.totalFree
        ? `largest hole is only ${s.largest} KB although ${s.totalFree} KB is free in total → EXTERNAL FRAGMENTATION`
        : `only ${s.totalFree} KB free in total`;
      logMem(`✗ ${pid} (${req} KB${r.size !== req ? ` → ${r.size} KB` : ''}) cannot be placed with ${STRAT[mem.strategy]}: ${why}. It must wait.`, 'bad');
      toast(`${pid} (${req} KB) does not fit — ${r.size <= s.totalFree ? 'external fragmentation' : 'not enough memory'}.`, 'warn');
      return false;
    }
    mem.nextId++;
    mem.colors[pid] = color(mem.nextId - 2);
    mem.blocks = r.blocks;
    freshPid = pid;
    logMem(`✓ ${pid} (${req} KB${r.size !== req ? ` → rounded to ${r.size} KB, internal frag ${r.size - req} KB` : ''}) → hole of ${r.holeSize} KB at ${r.start} KB (${STRAT[mem.strategy]}); leftover hole ${r.holeSize - r.size} KB`, 'ok');
    return true;
  }

  function renderMem(pickIdx = -1) {
    const s = memStats(mem.blocks);
    const total = s.total;
    $('#mmRam').innerHTML = mem.blocks.map((b, i) => {
      const pct = (b.size / total) * 100;
      const label = b.kind === 'os' ? 'OS' : b.kind === 'hole' ? 'free' : b.pid;
      const bg = b.kind === 'proc' ? `background:${mem.colors[b.pid] || color(0)}` : '';
      return `<div class="${b.kind === 'proc' ? '' : b.kind} ${i === pickIdx ? 'pick' : ''} ${b.kind === 'proc' && b.pid === freshPid ? 'fresh' : ''}" style="flex:${b.size} 0 0;${bg}" title="${esc(label)} · ${b.size} KB · ${b.start}–${b.start + b.size - 1}">
        ${pct > 3.2 ? `<span>${esc(label)}<br>${b.size}K</span>` : ''}</div>`;
    }).join('');
    freshPid = null;
    $('#mmAddr').innerHTML = mem.blocks.map((b) => `<div style="flex:${b.size} 0 0">${b.start}</div>`).join('') + `<div style="flex:0 0 auto">${total}</div>`;
    const cards = [
      ['Total free memory', s.totalFree + ' KB', 'var(--run)'],
      ['Largest hole', s.largest + ' KB', 'var(--primary)'],
      ['Holes', String(s.holes), 'var(--ink-2)'],
      ['Internal fragmentation', s.internal + ' KB', 'var(--wait)'],
      ['External fragmentation', `${s.external} KB`, 'var(--fault)'],
      ['Memory used', `${fmt((s.used / total) * 100, 1)}%`, 'var(--ink-2)'],
    ];
    $('#mmStats').innerHTML = cards.map(([l, v, c]) => `<div class="stat"><div class="label"><span class="dot" style="color:${c}"></span> ${l}</div><div class="value">${v}</div></div>`).join('');
    const procs = mem.blocks.filter((b) => b.kind === 'proc');
    $('#mmProcs').innerHTML = procs.length
      ? procs.map((b) => `<tr><td><span class="chip" style="background:${mem.colors[b.pid]}">${esc(b.pid)}</span></td><td>${b.req}</td><td>${b.size}</td><td>${b.start}</td><td>${b.start + b.size - 1}</td><td>${b.size - b.req}</td>
        <td><button class="btn btn-sm" data-free="${esc(b.pid)}"><i class="fa-solid fa-eraser"></i> Free</button></td></tr>`).join('')
      : `<tr><td colspan="7" class="faint" style="font-family:var(--sans)">No processes allocated yet.</td></tr>`;
    $('#mmLog').innerHTML = mem.log.map((l) => `<div class="${l.cls}">${esc(l.msg)}</div>`).join('');
    $('#mmLog').scrollTop = 1e6;
    $$('#mmStrat button').forEach((b) => b.classList.toggle('on', b.dataset.s === mem.strategy));
    $('#mmSize').placeholder = 'e.g. 212';
    $('#mmNext').textContent = 'P' + mem.nextId;
    publish();
  }

  function compareStrategies() {
    const startBlocks = mem.blocks;
    const rows = Object.keys(STRAT).map((k) => {
      let b = startBlocks;
      const cells = TEXTBOOK_REQ.map((req, i) => {
        const r = allocate(b, 'R' + i, req, k, 1);
        if (!r.ok) return `<td style="color:var(--fault)">waits</td>`;
        b = r.blocks;
        return `<td>${r.holeSize} → ${r.holeSize - r.size}</td>`;
      }).join('');
      const placed = TEXTBOOK_REQ.filter((req, i) => b.some((x) => x.pid === 'R' + i)).length;
      return `<tr class="${placed === TEXTBOOK_REQ.length ? 'best' : ''}"><td style="font-family:var(--sans);font-weight:600">${STRAT[k]}</td>${cells}<td>${placed} / ${TEXTBOOK_REQ.length}</td></tr>`;
    });
    $('#mmCmp').innerHTML = `<thead><tr><th>Strategy</th>${TEXTBOOK_REQ.map((r) => `<th>${r} KB</th>`).join('')}<th>Placed</th></tr></thead><tbody>${rows.join('')}</tbody>`;
    $('#mmCmpCard').style.display = '';
  }

  /* ---------------- Page replacement UI ---------------- */
  const PR_PRESETS = {
    spec: { label: 'Course example (13 refs)', refs: '7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2', f: 3 },
    silb: { label: 'Silberschatz (20 refs)', refs: '7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1', f: 3 },
    belady: { label: "Belady's Anomaly Demo (FIFO, 3 vs 4 frames)", refs: '1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5', f: 3 },
  };

  function prRun() {
    let refs, f;
    try { refs = toIntList($('#prRefs').value, { min: 0, max: 99, name: 'Reference string', maxLen: 40 }); $('#prRefs').classList.remove('invalid'); }
    catch (e) { $('#prRefs').classList.add('invalid'); toast(e.message); return; }
    try { f = toInt($('#prFrames').value, { min: 1, max: 7, name: 'Number of frames' }); $('#prFrames').classList.remove('invalid'); }
    catch (e) { $('#prFrames').classList.add('invalid'); toast(e.message); return; }
    pr = { refs, f, algo: prAlgo, ...pageReplace(refs, f, prAlgo) };
    OS.state.paging = { algo: prAlgo, frames: f, refs: refs.length, faults: pr.faults, hits: pr.hits };
    $('#prBody').style.display = '';
    prPlayer.setMax(refs.length);
    prPlayer.play();
    renderPrCompare();
  }

  function renderPrStep(k) {
    if (!pr) return;
    const { refs, f, steps } = pr;
    const head = `<thead><tr><th style="text-align:left">Ref →</th>${refs.map((p, i) => `<th class="${i === k - 1 ? 'cur' : ''}" style="${i < k ? 'color:var(--ink)' : ''}">${p}</th>`).join('')}</tr></thead>`;
    let body = '';
    for (let r = 0; r < f; r++) {
      body += `<tr><td style="font-family:var(--sans);text-align:left" class="faint">Frame ${r + 1}</td>` + steps.map((s, i) => {
        if (i >= k) return `<td class="future"></td>`;
        const v = s.frames[r];
        const cls = [i === k - 1 ? 'cur' : '', !s.hit && s.slot === r ? 'new' : '', s.hit && s.slot === r ? 'hitcell' : ''].join(' ');
        return `<td class="${cls}">${v === null ? '' : v}</td>`;
      }).join('') + '</tr>';
    }
    body += `<tr><td style="font-family:var(--sans);text-align:left" class="faint">Result</td>${steps.map((s, i) => (i >= k ? '<td class="future"></td>' : `<td class="${s.hit ? 'hit' : 'miss'}">${s.hit ? 'HIT' : 'MISS'}</td>`)).join('')}</tr>`;
    body += `<tr><td style="font-family:var(--sans);text-align:left" class="faint">Evicted</td>${steps.map((s, i) => (i >= k ? '<td class="future"></td>' : s.victim === null ? '<td class="faint">—</td>' : `<td class="${i === k - 1 ? 'evict' : 'faint'}" title="page ${s.victim} evicted">${i === k - 1 ? '<i class="fa-solid fa-arrow-right-from-bracket"></i> ' : ''}${s.victim}</td>`)).join('')}</tr>`;
    $('#prTable').innerHTML = head + `<tbody>${body}</tbody>`;
    const cur = steps.slice(0, k);
    const faults = cur.filter((s) => !s.hit).length, hits = k - faults;
    $('#prStats').innerHTML = [
      ['References processed', `${k} / ${refs.length}`, 'var(--ink-2)'],
      ['Page faults (MISS)', String(faults), 'var(--fault)'],
      ['Hits', String(hits), 'var(--run)'],
      ['Hit ratio', k ? fmt((hits / k) * 100, 1) + '%' : '—', 'var(--run)'],
      ['Miss ratio', k ? fmt((faults / k) * 100, 1) + '%' : '—', 'var(--fault)'],
    ].map(([l, v, c]) => `<div class="stat"><div class="label"><span class="dot" style="color:${c}"></span> ${l}</div><div class="value">${v}</div></div>`).join('');
    const s = steps[k - 1];
    if (s && k > lastPr) (s.hit ? OS.sound.tick : OS.sound.fault)();
    lastPr = k;
    $('#prNow').innerHTML = !s ? `<span class="faint">Frames start empty. Press Step or Play.</span>`
      : s.hit ? `Ref <b>${s.page}</b>: already in frame ${s.slot + 1} → <b style="color:var(--run)">HIT</b>${pr.algo === 'LRU' ? ' (its "last used" time is refreshed)' : ''}`
      : s.victim === null ? `Ref <b>${s.page}</b>: not in memory → <b style="color:var(--fault)">PAGE FAULT</b>; loaded into free frame ${s.slot + 1}`
      : `Ref <b>${s.page}</b>: not in memory → <b style="color:var(--fault)">PAGE FAULT</b>; ${{ FIFO: 'oldest loaded page', LRU: 'least recently used page', OPT: 'page used farthest in the future (or never)' }[pr.algo]} <b>${s.victim}</b> is evicted from frame ${s.slot + 1}`;
    const w = $('#prWrap'), cell = $('#prTable th.cur');
    if (cell) { const x = cell.offsetLeft; if (x < w.scrollLeft + 80 || x > w.scrollLeft + w.clientWidth - 60) w.scrollLeft = x - w.clientWidth / 2; }
  }

  function renderPrCompare() {
    const algos = ['FIFO', 'LRU', 'OPT'];
    const res = algos.map((a) => ({ a, r: pageReplace(pr.refs, pr.f, a) }));
    const mx = Math.max(...res.map((x) => x.r.faults), 1);
    const best = Math.min(...res.map((x) => x.r.faults));
    $('#prCmp').innerHTML = `<div class="small muted">Page faults with ${pr.f} frame${pr.f > 1 ? 's' : ''} (lower is better)</div>` + res.map((x) => `
      <div class="bar-row"><span class="small">${x.a}</span><div class="bar-track"><div class="bar-fill ${x.r.faults === best ? 'best' : ''}" style="width:${(x.r.faults / mx) * 100}%"></div></div>
      <span class="mono small" style="text-align:right">${x.r.faults}</span></div>`).join('');
    // faults vs number of frames (1..7) for all three
    const series = algos.map((a) => Array.from({ length: 7 }, (_, i) => pageReplace(pr.refs, i + 1, a).faults));
    drawCurve(series, algos);
    const fifo = series[0];
    const anomaly = fifo.findIndex((v, i) => i > 0 && v > fifo[i - 1]);
    $('#prBelady').innerHTML = anomaly > 0
      ? `<i class="fa-solid fa-triangle-exclamation" style="color:var(--wait)"></i> <b>Belady's anomaly detected:</b> FIFO has ${fifo[anomaly - 1]} faults with ${anomaly} frames but ${fifo[anomaly]} with ${anomaly + 1} frames — more memory, more faults. LRU and OPT are stack algorithms and never do this.`
      : `<span class="faint">No Belady's anomaly for FIFO on this string (faults never rise as frames increase).</span>`;
  }

  let curveData = null;
  function drawCurve(series, names) {
    curveData = { series, names };
    const svg = $('#prCurve');
    const W = Math.max(280, svg.clientWidth || 500), H = 220, L = 34, R = 12, T = 12, B = 30;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const maxY = Math.max(...series.flat(), 1);
    const x = (i) => L + (i * (W - L - R)) / 6, y = (v) => T + (H - T - B) * (1 - v / maxY);
    const cols = ['var(--fault)', 'var(--primary)', 'var(--run)'];
    let s = '';
    for (let g = 0; g <= 4; g++) { const v = Math.round((maxY * g) / 4); s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`; }
    for (let i = 0; i < 7; i++) s += `<text x="${x(i)}" y="${H - 10}" text-anchor="middle">${i + 1}</text>`;
    series.forEach((ser, k) => {
      s += `<polyline fill="none" stroke="${cols[k]}" stroke-width="2.5" points="${ser.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>`;
      ser.forEach((v, i) => (s += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="${cols[k]}"><title>${names[k]}, ${i + 1} frames: ${v} faults</title></circle>`));
      s += `<rect x="${W - R - 150 + k * 52}" y="${T}" width="10" height="10" rx="2" fill="${cols[k]}"/><text x="${W - R - 136 + k * 52}" y="${T + 9}" style="fill:${cols[k]};font-weight:700">${names[k]}</text>`;
    });
    svg.innerHTML = s;
  }

  function setPrAlgo(a) {
    prAlgo = a;
    $$('#prAlgo button').forEach((b) => b.classList.toggle('on', b.dataset.a === a));
    if (pr) prRun();
  }

  /* ---------------- Shell ---------------- */
  function renderShell() {
    root.innerHTML = `
      <span class="eyebrow"><i class="fa-solid fa-memory"></i> Module 4</span>
      <h2 class="page-title mt-1">Virtual Memory, Paging &amp; Page Replacement</h2>
      <p class="page-sub">Part A places processes into physical memory with First, Best and Worst Fit and measures fragmentation. Part B runs page-replacement algorithms over a reference string, one reference at a time.</p>

      <div class="card mt-5">
        <div class="card-title"><i class="fa-solid fa-memory"></i> Part A — Contiguous memory allocation</div>
        <div class="grid gap-3 mt-3" style="grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));">
          <label class="field"><span>Total memory (KB)</span><input class="input" id="mmTotal" type="number" min="256" max="8192" value="1024" inputmode="numeric"></label>
          <label class="field"><span>OS reserved (KB)</span><input class="input" id="mmOs" type="number" min="0" max="4096" value="128" inputmode="numeric"></label>
          <label class="field"><span>Allocation unit</span><select class="select" id="mmUnit"><option value="1">1 KB (exact)</option><option value="4">4 KB</option><option value="8">8 KB</option><option value="16" selected>16 KB</option><option value="32">32 KB</option></select></label>
          <div class="field"><span>&nbsp;</span><button class="btn" id="mmApply"><i class="fa-solid fa-rotate"></i> Reset memory</button></div>
        </div>
        <div class="flex flex-wrap items-center gap-3 mt-4">
          <div class="seg" id="mmStrat" role="group" aria-label="Placement strategy">${Object.entries(STRAT).map(([k, v]) => `<button data-s="${k}">${v}</button>`).join('')}</div>
          <button class="btn btn-sm" id="mmTextbook"><i class="fa-solid fa-book"></i> Textbook holes</button>
          <button class="btn btn-sm" id="mmTextReq"><i class="fa-solid fa-list-ol"></i> Place 212, 417, 112, 426 KB</button>
          <button class="btn btn-sm" id="mmCompact"><i class="fa-solid fa-compress"></i> Compact</button>
        </div>
        <div class="flex flex-wrap items-end gap-3 mt-4">
          <label class="field" style="width:170px"><span>Next process <b class="mono" id="mmNext">P1</b> — size (KB)</span><input class="input" id="mmSize" type="number" min="1" max="8192" value="120" inputmode="numeric"></label>
          <button class="btn btn-primary" id="mmAlloc"><i class="fa-solid fa-plus"></i> Allocate</button>
          <button class="btn" id="mmRand"><i class="fa-solid fa-dice"></i> Random process</button>
        </div>
        <div class="scroll mt-4" style="padding-bottom:4px">
          <div class="ram" id="mmRam" aria-label="RAM layout"></div>
          <div id="mmAddr" class="flex mono faint" style="font-size:10.5px;min-width:640px;margin-top:3px"></div>
        </div>
        <div class="flex flex-wrap gap-4 small mt-2">
          <span><span class="dot" style="color:#475569"></span> OS reserved</span><span><span class="dot" style="color:#334155"></span> other programs</span>
          <span><span class="dot" style="color:var(--primary)"></span> your processes</span><span><span class="dot" style="color:var(--ink-3)"></span> free hole</span>
        </div>
        <div class="grid gap-3 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));" id="mmStats"></div>
        <div class="grid gap-4 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));">
          <div class="scroll"><table class="tbl"><thead><tr><th>PID</th><th>Requested</th><th>Allocated</th><th>Base</th><th>Limit</th><th>Internal frag</th><th></th></tr></thead><tbody id="mmProcs"></tbody></table></div>
          <div class="log" id="mmLog" style="height:200px"></div>
        </div>
        <div class="mt-4" id="mmCmpCard" style="display:none">
          <div class="small muted mb-2">Same requests on the same starting layout with each strategy (hole size → leftover)</div>
          <div class="scroll"><table class="tbl" id="mmCmp"></table></div>
        </div>
      </div>

      <div class="card mt-4">
        <div class="card-title"><i class="fa-solid fa-file-lines"></i> Part B — Virtual memory page replacement</div>
        <div class="grid gap-3 mt-3" style="grid-template-columns: minmax(0, 3fr) minmax(110px, 1fr);">
          <label class="field"><span>Reference string (comma or space separated, 0–99)</span><input class="input" id="prRefs" value="${PR_PRESETS.spec.refs}"></label>
          <label class="field"><span>Frames (1–7)</span><input class="input" id="prFrames" type="number" min="1" max="7" value="3" inputmode="numeric"></label>
        </div>
        <div class="flex flex-wrap items-center gap-3 mt-3">
          <div class="seg" id="prAlgo" role="group" aria-label="Algorithm"><button data-a="FIFO" class="on">FIFO</button><button data-a="LRU">LRU</button><button data-a="OPT">Optimal (OPT)</button></div>
          <button class="btn btn-sm" id="prBeladyBtn"><i class="fa-solid fa-flask"></i> Belady's Anomaly Demo</button>
          <select class="select" id="prPreset" style="max-width:280px"><option value="">Load preset…</option>${Object.entries(PR_PRESETS).map(([k, p]) => `<option value="${k}">${p.label}</option>`).join('')}</select>
          <button class="btn btn-primary" id="prRun"><i class="fa-solid fa-play"></i> Run</button>
        </div>
        <div id="prBody" style="display:none">
          <div class="mt-4">${OS.playerBar('prP')}</div>
          <div class="mt-3 small" id="prNow"></div>
          <div class="scroll mt-3" id="prWrap"><table class="tbl frames" id="prTable"></table></div>
          <div class="grid gap-3 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));" id="prStats"></div>
          <div class="grid gap-4 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));">
            <div class="grid gap-2 content-start" id="prCmp"></div>
            <div><div class="small muted">Page faults vs number of frames (1–7)</div><svg class="disk-svg" id="prCurve" height="220" role="img" aria-label="Page faults versus frames chart"></svg></div>
          </div>
          <p class="small mt-3" id="prBelady"></p>
        </div>
      </div>

      <div class="mt-4">${OS.drawer('Memory Management', DRAWER)}</div>`;
  }

  function wire() {
    $('#mmApply').onclick = () => OS.guard(() => {
      const total = toInt($('#mmTotal').value, { min: 256, max: 8192, name: 'Total memory' });
      const os = toInt($('#mmOs').value, { min: 0, max: Math.floor(total / 2), name: 'OS reserved size' });
      memReset(total, os, +$('#mmUnit').value);
      logMem(`Memory reset: ${total} KB total, ${os} KB OS, allocation unit ${mem.unit} KB.`, 'inf');
      $('#mmCmpCard').style.display = 'none';
      renderMem();
    });
    $('#mmUnit').onchange = () => { mem.unit = +$('#mmUnit').value; logMem(`Allocation unit set to ${mem.unit} KB (applies to new allocations).`, 'inf'); renderMem(); };
    $('#mmStrat').onclick = (e) => { const b = e.target.closest('button[data-s]'); if (b) { mem.strategy = b.dataset.s; logMem(`Strategy: ${STRAT[mem.strategy]}`, 'inf'); renderMem(); } };
    $('#mmAlloc').onclick = () => OS.guard(() => {
      const total = memStats(mem.blocks).total;
      const req = toInt($('#mmSize').value, { min: 1, max: total, name: 'Process size' });
      const before = mem.blocks;
      const pick = findHole(before, Math.ceil(req / mem.unit) * mem.unit, mem.strategy);
      doAlloc(req);
      renderMem();
      if (pick >= 0) { /* briefly outline the chosen hole position */ const el = $('#mmRam').children[pick]; el && el.animate([{ boxShadow: 'inset 0 0 0 3px var(--wait)' }, { boxShadow: 'none' }], { duration: 900 }); }
    }, $('#mmSize'));
    $('#mmRand').onclick = () => { $('#mmSize').value = OS.randInt(20, 300); $('#mmAlloc').click(); };
    $('#mmProcs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-free]');
      if (!b) return;
      mem.blocks = free(mem.blocks, b.dataset.free);
      logMem(`${b.dataset.free} terminated → its partition becomes a hole (merged with free neighbours).`, 'inf');
      renderMem();
    });
    $('#mmTextbook').onclick = () => { textbookLayout(); $('#mmCmpCard').style.display = 'none'; renderMem(); };
    $('#mmTextReq').onclick = () => {
      if (!mem.blocks.some((b) => b.kind === 'ext')) { textbookLayout(); }
      compareStrategies();
      TEXTBOOK_REQ.forEach((r) => doAlloc(r));
      renderMem();
    };
    $('#mmCompact').onclick = () => {
      const s = memStats(mem.blocks);
      if (s.holes <= 1) return toast('Nothing to compact — there is at most one hole.', 'info');
      mem.blocks = compact(mem.blocks);
      logMem(`Compaction: all processes moved down; ${s.holes} holes merged into one ${s.totalFree} KB hole (external fragmentation → 0).`, 'inf');
      renderMem();
    };

    $('#prAlgo').onclick = (e) => { const b = e.target.closest('button[data-a]'); if (b) setPrAlgo(b.dataset.a); };
    $('#prPreset').onchange = (e) => {
      const p = PR_PRESETS[e.target.value]; if (!p) return;
      $('#prRefs').value = p.refs; $('#prFrames').value = p.f; e.target.value = '';
      if (p === PR_PRESETS.belady) setPrAlgo('FIFO');
      prRun();
    };
    $('#prRun').onclick = prRun;
    $('#prBeladyBtn').onclick = () => { $('#prPreset').value = 'belady'; $('#prPreset').dispatchEvent(new Event('change')); toast('FIFO with 3 frames gives 9 faults; switch Frames to 4 and press Run: 10 faults.', 'info', 6000); };
    prPlayer = new OS.Player({ max: 0, onStep: renderPrStep, baseMs: 650 });
    OS.wirePlayer('prP', prPlayer, (i, m) => `ref ${i} / ${m}`);
    const ro = new ResizeObserver(() => curveData && drawCurve(curveData.series, curveData.names));
    ro.observe($('#prCurve'));
  }

  const DRAWER = {
    concept: `<p><b>Contiguous allocation</b> gives every process one unbroken block of physical memory, described by a <b>base</b> and a <b>limit</b> register. As processes come and go, free memory breaks into <b>holes</b>. Placement policies choose a hole:</p>
      <ul><li><b>First Fit</b> — the first hole big enough (fast).</li><li><b>Best Fit</b> — the smallest hole big enough (leaves tiny slivers).</li><li><b>Worst Fit</b> — the largest hole (leaves big, reusable leftovers).</li></ul>
      <p class="mt-2"><b>Internal fragmentation</b> is waste <i>inside</i> an allocated block (memory is handed out in units, so a 212 KB request with 16 KB units gets 224 KB). <b>External fragmentation</b> is free memory split into pieces too small to use: enough in total, but not in one place. <b>Compaction</b> fixes it by moving processes together; <b>paging</b> avoids it entirely.</p>
      <p class="mt-2"><b>Virtual memory with demand paging</b> keeps only some pages of a process in RAM. Touching a missing page raises a <b>page fault</b>; the OS loads the page and, if every frame is full, evicts a <b>victim</b>:</p>
      <ul><li><b>FIFO</b> — evict the page loaded earliest. Simple, but suffers <b>Belady's anomaly</b>.</li><li><b>LRU</b> — evict the page not used for the longest time; a good approximation of OPT.</li><li><b>OPT</b> — evict the page whose next use is farthest away. Provably minimal faults but needs the future, so it is a benchmark only.</li></ul>`,
    formulas: `Internal fragmentation = allocated − requested       (per block, summed)
External fragmentation = total free − largest hole
Hit ratio  = hits / references × 100 %
Miss ratio = page faults / references × 100 %
EAT (paging) = (1 − p) × memory access + p × page-fault service time`,
    complexity: `<p>First Fit: <span class="mono">O(h)</span> worst case, stops early. Best/Worst Fit: <span class="mono">O(h)</span> full scan of h holes (or <span class="mono">O(log h)</span> with a sorted tree). Page replacement per reference with f frames: FIFO <span class="mono">O(1)</span> with a queue, LRU <span class="mono">O(1)</span> with a hash map + doubly linked list (<span class="mono">O(f)</span> here), OPT <span class="mono">O(f · n)</span> because it looks ahead through the n references.</p>`,
    pros: ['First Fit is fast and usually as good as Best Fit', 'Worst Fit keeps leftover holes large', 'LRU exploits locality of reference', 'OPT gives the lower bound to compare against'],
    cons: ['Every contiguous policy suffers external fragmentation', 'Best Fit leaves many unusable slivers', 'FIFO can evict heavily used pages; Belady\'s anomaly', 'Exact LRU needs hardware support per memory access'],
    realWorld: `<p><b>Linux</b> manages physical pages with the <b>buddy allocator</b> (power-of-two blocks, quick merging) and small kernel objects with the <b>SLAB/SLUB</b> allocator; user-space <span class="mono">malloc</span> (glibc ptmalloc) uses first-fit/best-fit style bins. Page reclaim uses an LRU approximation with <b>active/inactive lists</b> (and the newer <b>Multi-Gen LRU</b>). <b>Windows</b> uses per-process <b>working sets</b> trimmed with a clock-style aging algorithm and a modified/standby page list.</p>`,
  };

  OS.register({
    id: 'memory', title: 'Virtual Memory', icon: 'fa-memory',
    blurb: 'First/Best/Worst Fit with live fragmentation, plus FIFO, LRU and OPT page replacement.',
    init(el) {
      root = el; renderShell(); wire();
      memReset(1024, 128, 16);
      logMem('Memory: 1024 KB total, 128 KB reserved for the OS, 16 KB allocation unit. Allocate some processes, free a few, and watch the holes.', 'inf');
      [180, 90, 240].forEach((r) => doAlloc(r));
      renderMem();
      prRun(); prPlayer.end();
    },
    reset() {
      $('#mmTotal').value = 1024; $('#mmOs').value = 128; $('#mmUnit').value = '16';
      memReset(1024, 128, 16); mem.strategy = 'first'; logMem('Reset.', 'inf'); $('#mmCmpCard').style.display = 'none'; renderMem();
      $('#prRefs').value = PR_PRESETS.spec.refs; $('#prFrames').value = 3; setPrAlgo('FIFO'); prRun(); prPlayer.end();
    },
    onHide() { prPlayer && prPlayer.pause(); },
  });
})();
