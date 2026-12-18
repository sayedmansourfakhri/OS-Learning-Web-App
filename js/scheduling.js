/* ==========================================================================
   OS-Learning Web App — scheduling.js
   Module 1: Process Management & CPU Scheduling Simulator
   Algorithms: FCFS, SJF (NP), SRTF, Priority (NP), Priority (P), Round Robin
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';

  /* ======================================================================
     ENGINE (pure, DOM-free — unit-tested in Node)
     A single tick-based simulator handles all six algorithms so that
     simultaneous arrivals and preemptions happen at exact integer ticks.
     ====================================================================== */

  const ALGOS = {
    FCFS: { name: 'FCFS', long: 'First-Come, First-Served', preemptive: false },
    SJF: { name: 'SJF', long: 'Shortest Job First (Non-Preemptive)', preemptive: false },
    SRTF: { name: 'SRTF', long: 'Shortest Remaining Time First (Preemptive)', preemptive: true },
    PNP: { name: 'Priority (NP)', long: 'Priority Scheduling (Non-Preemptive)', preemptive: false },
    PP: { name: 'Priority (P)', long: 'Priority Scheduling (Preemptive)', preemptive: true },
    RR: { name: 'Round Robin', long: 'Round Robin', preemptive: true },
  };

  /**
   * @param {Array<{pid:string, at:number, bt:number, pr:number}>} input
   * @param {'FCFS'|'SJF'|'SRTF'|'PNP'|'PP'|'RR'} algo
   * @param {number} tq  time quantum for RR (>=1)
   * Tie-breaking everywhere: earlier arrival time, then lower input order.
   * Priority: smaller number = higher priority.
   * RR convention: processes arriving at time t join the ready queue BEFORE
   * the process whose quantum expired at t.
   */
  function simulate(input, algo, tq = 2) {
    if (!ALGOS[algo]) throw new Error('Unknown algorithm ' + algo);
    if (!Array.isArray(input) || input.length === 0) throw new Error('No processes');
    tq = Math.max(1, tq | 0);

    const ps = input.map((p, idx) => ({ ...p, idx, rem: p.bt, start: -1, ct: -1 }));
    const order = [...ps].sort((a, b) => a.at - b.at || a.idx - b.idx); // arrival order
    const n = ps.length;
    const ready = [];
    const segments = []; // {pid, start, end, color idx}
    const ticks = []; // state during [t, t+1)
    let t = 0, next = 0, done = 0, cur = null, slice = 0;
    const totalBurst = ps.reduce((s, p) => s + p.bt, 0);
    const guard = order[n - 1].at + totalBurst + 5; // hard upper bound: no infinite loops

    const better = (a, b) => {
      // returns true if a should run before b
      if (algo === 'SJF' || algo === 'SRTF') return a.rem !== b.rem ? a.rem < b.rem : a.at !== b.at ? a.at < b.at : a.idx < b.idx;
      if (algo === 'PNP' || algo === 'PP') return a.pr !== b.pr ? a.pr < b.pr : a.at !== b.at ? a.at < b.at : a.idx < b.idx;
      return false;
    };
    const pickBest = () => {
      let bi = 0;
      for (let i = 1; i < ready.length; i++) if (better(ready[i], ready[bi])) bi = i;
      return ready.splice(bi, 1)[0];
    };

    while (done < n) {
      if (t > guard) throw new Error('Simulation guard tripped'); // defensive
      const events = [];
      // 1) admit arrivals at time t
      while (next < n && order[next].at <= t) {
        ready.push(order[next]);
        events.push({ type: 'arrive', pid: order[next].pid });
        next++;
      }
      // 2) preemption / quantum expiry checks for the running process
      if (cur) {
        if (algo === 'RR' && slice >= tq) {
          if (ready.length) { events.push({ type: 'quantum', pid: cur.pid }); ready.push(cur); cur = null; }
          else slice = 0; // nobody waiting → same process continues with a fresh quantum
        } else if (algo === 'SRTF' || algo === 'PP') {
          const challenger = ready.reduce((best, p) => (best === null || better(p, best) ? p : best), null);
          const key = algo === 'SRTF' ? 'rem' : 'pr';
          // strictly better only — ties never cause a context switch
          if (challenger && challenger[key] < cur[key]) {
            events.push({ type: 'preempt', pid: cur.pid, by: challenger.pid });
            ready.push(cur); cur = null;
          }
        }
      }
      // 3) dispatch if the CPU is free
      if (!cur && ready.length) {
        cur = algo === 'FCFS' || algo === 'RR' ? ready.shift() : pickBest();
        slice = 0;
        if (cur.start < 0) { cur.start = t; events.push({ type: 'start', pid: cur.pid }); }
        else events.push({ type: 'resume', pid: cur.pid });
      }
      ticks.push({ t, running: cur ? cur.pid : null, ready: ready.map((p) => p.pid), events });

      // 4) execute one time unit (or idle)
      const pid = cur ? cur.pid : 'IDLE';
      const last = segments[segments.length - 1];
      if (last && last.pid === pid && last.end === t) last.end = t + 1;
      else segments.push({ pid, start: t, end: t + 1, idx: cur ? cur.idx : -1 });

      if (cur) {
        cur.rem--; slice++;
        if (cur.rem === 0) { cur.ct = t + 1; done++; cur = null; slice = 0; }
      }
      t++;
    }

    const makespan = t;
    const firstArrival = order[0].at;
    const results = ps.map((p) => {
      const tat = p.ct - p.at;
      return { pid: p.pid, idx: p.idx, at: p.at, bt: p.bt, pr: p.pr, start: p.start, ct: p.ct, tat, wt: tat - p.bt, rt: p.start - p.at };
    });
    const avg = (k) => results.reduce((s, r) => s + r[k], 0) / n;
    const busy = totalBurst;
    const span = makespan - firstArrival;
    let switches = 0;
    const busySegs = segments.filter((s) => s.pid !== 'IDLE');
    for (let i = 1; i < busySegs.length; i++) if (busySegs[i].pid !== busySegs[i - 1].pid) switches++;

    // completion events land on the tick where the process is already gone
    results.forEach((r) => { if (r.ct < ticks.length) ticks[r.ct].events.unshift({ type: 'done', pid: r.pid }); });

    return {
      algo, tq, segments, ticks, results, makespan,
      summary: {
        avgWT: avg('wt'), avgTAT: avg('tat'), avgRT: avg('rt'),
        util: span > 0 ? (busy / span) * 100 : 100,
        throughput: span > 0 ? n / span : 0,
        switches, makespan,
      },
    };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { simulate, ALGOS }; return; }

  /* ======================================================================
     UI
     ====================================================================== */
  const { $, $$, esc, toInt, toast, fmt, color } = OS;

  const PRESETS = {
    classic: { label: 'Silberschatz mixed arrivals', tq: 2, rows: [[0, 8, 3], [1, 4, 1], [2, 9, 4], [3, 5, 2]] },
    ai: { label: 'Real-Time AI Inference Workload', tq: 2, note: 'P1 is a long low-priority training batch; P2–P7 are short, latency-critical inference requests. Compare FCFS with SRTF and Priority (P).', rows: [[0, 18, 5], [1, 2, 1], [2, 2, 1], [4, 3, 2], [6, 2, 1], [9, 4, 3], [10, 1, 1]] },
    convoy: { label: 'Convoy Effect Trap', tq: 4, note: 'One 24-unit CPU hog arrives with two 3-unit jobs. FCFS makes the short jobs wait behind it; SJF or RR rescues them.', rows: [[0, 24, 2], [0, 3, 1], [0, 3, 3]] },
    desktop: { label: 'Interactive Desktop Mix', tq: 2, note: 'A compile job (P1) and a browser tab (P4) share the CPU with tiny UI events (P3, P5). Round Robin keeps response time low.', rows: [[0, 12, 4], [1, 2, 2], [2, 1, 1], [3, 6, 3], [5, 1, 1], [8, 3, 2]] },
    idle: { label: 'CPU idle gaps', tq: 2, rows: [[0, 3, 2], [6, 2, 1], [7, 4, 3], [15, 2, 1]] },
    priority: { label: 'Priority & starvation', tq: 3, rows: [[0, 10, 3], [2, 1, 1], [3, 2, 4], [5, 1, 5], [6, 5, 2]] },
    same: { label: 'Simultaneous arrivals', tq: 2, rows: [[0, 5, 2], [0, 3, 1], [0, 1, 3], [0, 4, 2], [2, 2, 1]] },
  };

  let rows = []; // {pid, at, bt, pr}
  let algo = 'FCFS';
  let tq = 2;
  let result = null;
  let player = null;
  let root;

  const renumber = () => { rows.forEach((r, i) => (r.pid = 'P' + (i + 1))); const n = document.getElementById('cpuPresetNote'); if (n) n.textContent = ''; };
  const syncState = () => (OS.state.procs = rows);

  function loadPreset(key) {
    const p = PRESETS[key];
    rows = p.rows.map(([at, bt, pr], i) => ({ pid: 'P' + (i + 1), at, bt, pr }));
    tq = p.tq;
    $('#cpuTq').value = tq;
    $('#cpuPresetNote').textContent = p.note || '';
    syncState(); renderRows(); clearResult();
  }

  function renderShell() {
    root.innerHTML = `
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span class="eyebrow"><i class="fa-solid fa-microchip"></i> Module 1</span>
          <h2 class="page-title mt-1">Process Management &amp; CPU Scheduling Studio</h2>
          <p class="page-sub">Enter processes or load a real-world workload, pick an algorithm, then step the clock. Process tokens fly between the ready queue and the CPU core while the Gantt chart grows tick by tick.</p>
        </div>
      </div>

      <div class="grid gap-4 mt-5" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr));">
        <div class="card">
          <div class="card-title"><i class="fa-solid fa-sliders"></i> Algorithm</div>
          <div class="seg mt-3" id="cpuAlgo" role="group" aria-label="Algorithm">
            ${Object.entries(ALGOS).map(([k, a]) => `<button data-a="${k}" class="${k === algo ? 'on' : ''}">${a.name}</button>`).join('')}
          </div>
          <p class="small muted mt-2" id="cpuAlgoLong"></p>
          <div class="grid grid-cols-2 gap-3 mt-4">
            <label class="field"><span>Time quantum (Round Robin)</span><input class="input" id="cpuTq" type="number" min="1" max="20" value="${tq}" inputmode="numeric"></label>
            <label class="field"><span>Load preset scenario</span>
              <select class="select" id="cpuPreset">
                <option value="">Choose…</option>
                ${Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${p.label}</option>`).join('')}
              </select>
            </label>
          </div>
          <p class="small muted mt-2" id="cpuPresetNote"></p>
          <div class="btn-row mt-4">
            <button class="btn btn-primary" id="cpuRun"><i class="fa-solid fa-play"></i> Run simulation</button>
            <button class="btn" id="cpuCompare"><i class="fa-solid fa-chart-column"></i> Compare all 6 algorithms</button>
          </div>
        </div>

        <div class="card">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="card-title"><i class="fa-solid fa-list"></i> Processes <span class="pill" id="cpuCount"></span></div>
            <div class="btn-row">
              <button class="btn btn-sm" id="cpuAdd"><i class="fa-solid fa-plus"></i> Add</button>
              <button class="btn btn-sm" id="cpuRand"><i class="fa-solid fa-shuffle"></i> Randomize</button>
            </div>
          </div>
          <div class="scroll mt-3">
            <table class="tbl" id="cpuTable">
              <thead><tr><th>PID</th><th>Arrival (AT)</th><th>Burst (BT)</th><th>Priority</th><th></th></tr></thead>
              <tbody></tbody>
            </table>
          </div>
          <p class="small faint mt-2">AT 0–100 · BT 1–50 · Priority 1–20 (1 = highest) · up to 12 processes</p>
        </div>
      </div>

      <div class="card mt-4" id="cpuSim">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="card-title"><i class="fa-solid fa-chart-gantt"></i> Gantt chart <span class="pill info" id="cpuAlgoTag">—</span></div>
          ${OS.playerBar('cpuP')}
        </div>
        <div id="cpuEmpty" class="muted mt-4 small">Press <b>Run simulation</b> to generate the schedule.</div>
        <div id="cpuBody" style="display:none">
          <div class="gantt-wrap mt-4" id="cpuGanttWrap">
            <div id="cpuGanttInner" style="position:relative">
              <div class="gantt" id="cpuGantt"></div>
              <div class="gaxis" id="cpuAxis"></div>
            </div>
          </div>
          <div class="small muted mt-4 mb-2">Process stage at <b class="mono" id="cpuNow" style="color:var(--ink)">t = 0</b> <span class="faint">· tokens animate between states on every tick</span></div>
          <div class="stage" id="cpuStage">
            <div class="lane new"><div class="lane-h"><span><i class="fa-regular fa-clock"></i> Not arrived</span><span class="mono" data-n></span></div><div class="lane-body" data-lane="new"></div></div>
            <div class="lane ready"><div class="lane-h"><span style="color:var(--wait)"><i class="fa-solid fa-hourglass-half"></i> Ready queue · front → back</span><span class="mono" data-n></span></div><div class="lane-body" data-lane="ready"></div></div>
            <div class="lane cpu" id="cpuCore"><div class="lane-h" style="align-self:stretch"><span style="color:var(--run)"><i class="fa-solid fa-microchip"></i> CPU core</span></div><div class="lane-body" data-lane="cpu"></div><div class="small mono muted" id="cpuCoreInfo">idle</div></div>
            <div class="lane done"><div class="lane-h"><span><i class="fa-solid fa-flag-checkered"></i> Terminated</span><span class="mono" data-n></span></div><div class="lane-body" data-lane="done"></div></div>
          </div>
          <div>
              <div class="small mt-3 mono" id="cpuEvents" style="min-height:22px"></div>
          </div>
        </div>
      </div>

      <div class="grid gap-3 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));" id="cpuStats"></div>

      <div class="card mt-4" id="cpuMetricsCard" style="display:none">
        <div class="card-title"><i class="fa-solid fa-table"></i> Metrics per process</div>
        <div class="scroll mt-3"><table class="tbl" id="cpuMetrics"></table></div>
        <p class="small faint mt-2 mono">TAT = CT − AT · WT = TAT − BT · RT = first CPU time − AT</p>
      </div>

      <div class="card mt-4" id="cpuCmpCard" style="display:none">
        <div class="card-title"><i class="fa-solid fa-trophy"></i> Algorithm comparison (same dataset)</div>
        <div class="scroll mt-3"><table class="tbl" id="cpuCmp"></table></div>
        <div class="flex flex-wrap items-center gap-4 mt-4 small"><span class="card-title" style="font-size:14px"><i class="fa-solid fa-chart-column"></i> Grouped benchmark</span>
          <span><span class="dot" style="color:var(--teal)"></span> Avg WT</span><span><span class="dot" style="color:var(--persimmon)"></span> Avg TAT</span><span><span class="dot" style="color:var(--wasabi-deep)"></span> Avg RT</span></div>
        <svg class="chart-svg mt-2" id="cpuCmpChart" height="260" role="img" aria-label="Grouped bar chart of average waiting, turnaround and response time per algorithm"></svg>
        <div class="mt-4 grid gap-2" id="cpuCmpBars"></div>
      </div>

      <div class="mt-4">${OS.drawer('CPU Scheduling', DRAWER)}</div>`;
  }

  function renderRows() {
    const tb = $('#cpuTable tbody');
    tb.innerHTML = rows.map((r, i) => `
      <tr>
        <td><span class="chip" style="background:${color(i)}">${esc(r.pid)}</span></td>
        <td><input class="input cell" data-i="${i}" data-k="at" type="number" min="0" max="100" value="${r.at}" inputmode="numeric" aria-label="${esc(r.pid)} arrival"></td>
        <td><input class="input cell" data-i="${i}" data-k="bt" type="number" min="1" max="50" value="${r.bt}" inputmode="numeric" aria-label="${esc(r.pid)} burst"></td>
        <td><input class="input cell" data-i="${i}" data-k="pr" type="number" min="1" max="20" value="${r.pr}" inputmode="numeric" aria-label="${esc(r.pid)} priority"></td>
        <td><button class="btn btn-sm btn-icon btn-ghost" data-del="${i}" title="Delete ${esc(r.pid)}" aria-label="Delete ${esc(r.pid)}"><i class="fa-solid fa-trash" style="color:var(--fault)"></i></button></td>
      </tr>`).join('');
    $('#cpuCount').textContent = rows.length + ' / 12';
  }

  const LIMITS = { at: { min: 0, max: 100, name: 'Arrival time' }, bt: { min: 1, max: 50, name: 'Burst time' }, pr: { min: 1, max: 20, name: 'Priority' } };

  /** Validate every cell; returns clean rows or null (with toasts + red cells). */
  function readRows() {
    let ok = true;
    $$('#cpuTable input').forEach((inp) => {
      const r = rows[+inp.dataset.i], k = inp.dataset.k;
      try {
        r[k] = toInt(inp.value, { ...LIMITS[k], name: `${r.pid} ${LIMITS[k].name}` });
        inp.classList.remove('invalid');
      } catch (e) {
        inp.classList.add('invalid');
        if (ok) toast(e.message);
        ok = false;
      }
    });
    if (!rows.length) { toast('Add at least one process.'); return null; }
    let q;
    try { q = toInt($('#cpuTq').value, { min: 1, max: 20, name: 'Time quantum' }); $('#cpuTq').classList.remove('invalid'); }
    catch (e) { $('#cpuTq').classList.add('invalid'); toast(e.message); return null; }
    tq = q;
    syncState();
    return ok ? rows.map((r) => ({ ...r })) : null;
  }

  function clearResult() {
    result = null;
    player && player.setMax(0);
    $('#cpuEmpty').style.display = '';
    $('#cpuBody').style.display = 'none';
    $('#cpuMetricsCard').style.display = 'none';
    $('#cpuStats').innerHTML = '';
    $('#cpuAlgoTag').textContent = '—';
  }

  function run() {
    const data = readRows();
    if (!data) return;
    result = simulate(data, algo, tq);
    $('#cpuEmpty').style.display = 'none';
    $('#cpuBody').style.display = '';
    $('#cpuMetricsCard').style.display = '';
    $('#cpuAlgoTag').textContent = ALGOS[algo].name + (algo === 'RR' ? ` · q=${tq}` : '');
    buildGantt();
    renderMetrics();
    renderStats();
    player.setMax(result.makespan);
    $('#cpuSim').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  let unit = 34;
  let lastT = 0;
  const tokenCache = new Map();
  /** One persistent DOM token per process so FLIP can animate it between lanes. */
  function tokenEl(r) {
    let el = tokenCache.get(r.pid);
    if (!el) {
      el = document.createElement('span');
      el.className = 'token';
      el.textContent = r.pid;
      tokenCache.set(r.pid, el);
    }
    el.style.background = color(r.idx);
    el.title = `${r.pid} · AT ${r.at} · BT ${r.bt} · priority ${r.pr}`;
    return el;
  }
  function buildGantt() {
    tokenCache.clear();
    $$('#cpuStage .lane-body').forEach((b) => (b.innerHTML = ''));
    const ms = result.makespan;
    const wrapW = $('#cpuGanttWrap').clientWidth || 600;
    unit = Math.max(ms > 60 ? 16 : 30, Math.floor((wrapW - 40) / ms));
    unit = Math.min(unit, 80);
    const inner = $('#cpuGanttInner');
    inner.style.width = ms * unit + 'px';
    $('#cpuGantt').innerHTML = result.segments.map((s, i) => `
      <div class="gblock ${s.pid === 'IDLE' ? 'idle' : ''}" data-s="${i}" title="${esc(s.pid)}: ${s.start} → ${s.end}"
        style="left:${s.start * unit}px;width:0;${s.pid === 'IDLE' ? '' : `background:${color(s.idx)}`}">${esc(s.pid)}</div>`).join('') +
      `<div class="gcursor" id="cpuCursor"></div>`;
    const marks = new Set([0]);
    result.segments.forEach((s) => { marks.add(s.start); marks.add(s.end); });
    $('#cpuAxis').innerHTML = [...marks].sort((a, b) => a - b).map((m) => `<span data-m="${m}" style="left:${m * unit}px">${m}</span>`).join('');
  }

  function renderStep(t) {
    if (!result) return;
    // Gantt reveal up to time t
    $$('#cpuGantt .gblock').forEach((el) => {
      const s = result.segments[+el.dataset.s];
      const w = Math.max(0, Math.min(s.end, t) - s.start) * unit;
      el.style.width = w + 'px';
      el.textContent = w >= 22 ? s.pid : '';
    });
    $$('#cpuAxis span').forEach((el) => (el.style.opacity = +el.dataset.m <= t ? 1 : 0.25));
    const cursor = $('#cpuCursor');
    cursor.style.left = t * unit - 1 + 'px';
    const wrap = $('#cpuGanttWrap');
    const x = t * unit;
    if (x < wrap.scrollLeft + 40 || x > wrap.scrollLeft + wrap.clientWidth - 40) wrap.scrollLeft = Math.max(0, x - wrap.clientWidth / 2);

    const tick = result.ticks[t];
    const finished = result.results.filter((r) => r.ct <= t);
    const notArrived = result.results.filter((r) => r.at > t);
    const idxOf = (pid) => result.results.find((r) => r.pid === pid).idx;
    $('#cpuNow').textContent = `t = ${t}`;

    // ---- animated process stage (FLIP: measure → move tokens → animate from old spot)
    const tokens = $$('#cpuStage .token');
    const play = OS.flipStart(tokens);
    const laneOf = (r) => (r.ct <= t ? 'done' : tick && tick.running === r.pid ? 'cpu' : r.at > t ? 'new' : 'ready');
    const order = { new: [], ready: [], cpu: [], done: [] };
    result.results.forEach((r) => order[laneOf(r)].push(r));
    order.new.sort((a, b) => a.at - b.at);
    order.done.sort((a, b) => a.ct - b.ct);
    const readyIds = tick ? tick.ready : [];
    order.ready.sort((a, b) => readyIds.indexOf(a.pid) - readyIds.indexOf(b.pid));
    Object.entries(order).forEach(([lane, list]) => {
      const body = $(`#cpuStage [data-lane="${lane}"]`);
      list.forEach((r) => body.appendChild(tokenEl(r)));
      const n = body.parentElement.querySelector('[data-n]');
      if (n) n.textContent = list.length;
    });
    play();
    const core = $('#cpuCore');
    if (tick && tick.running) {
      const r = result.results.find((x) => x.pid === tick.running);
      const doneUnits = result.ticks.slice(0, t).filter((k) => k.running === r.pid).length;
      core.classList.add('busy');
      $('#cpuCoreInfo').textContent = `RUNNING · ${r.bt - doneUnits} of ${r.bt} left`;
    } else {
      core.classList.remove('busy');
      $('#cpuCoreInfo').textContent = t >= result.makespan ? `all done · makespan ${result.makespan}` : 'IDLE · nothing ready';
    }
    if (tick && tick.events.some((e) => e.type === 'preempt' || e.type === 'quantum') && player && player.playing !== undefined && t > lastT) OS.sound.fault();
    lastT = t;

    const ev = tick ? tick.events : t >= result.makespan ? [{ type: 'end' }] : [];
    const words = {
      arrive: (e) => `<span style="color:var(--primary)">${esc(e.pid)} arrives</span>`,
      start: (e) => `<span style="color:var(--run)">${esc(e.pid)} dispatched (first run)</span>`,
      resume: (e) => `<span style="color:var(--run)">${esc(e.pid)} resumes</span>`,
      preempt: (e) => `<span style="color:var(--fault)">${esc(e.pid)} preempted by ${esc(e.by)}</span>`,
      quantum: (e) => `<span style="color:var(--wait)">${esc(e.pid)} quantum expired → back of queue</span>`,
      done: (e) => `<span style="color:var(--run)">${esc(e.pid)} completes</span>`,
      end: () => `<span style="color:var(--run)">Schedule finished</span>`,
    };
    $('#cpuEvents').innerHTML = ev.length ? `t=${t}: ` + ev.map((e) => words[e.type](e)).join(' · ') : `<span class="faint">t=${t}: no events</span>`;

    $$('#cpuMetrics tbody tr').forEach((tr) => tr.classList.toggle('row-on', tick && tr.dataset.pid === tick.running));
  }

  function renderMetrics() {
    const R = result.results, S = result.summary;
    $('#cpuMetrics').innerHTML = `
      <thead><tr><th>PID</th><th>AT</th><th>BT</th><th>Priority</th><th>Start</th><th>CT</th><th>TAT</th><th>WT</th><th>RT</th></tr></thead>
      <tbody>${R.map((r) => `<tr data-pid="${esc(r.pid)}"><td><span class="chip" style="background:${color(r.idx)}">${esc(r.pid)}</span></td>
        <td>${r.at}</td><td>${r.bt}</td><td>${r.pr}</td><td>${r.start}</td><td>${r.ct}</td><td>${r.tat}</td><td>${r.wt}</td><td>${r.rt}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="6" style="text-align:right;font-family:var(--sans)">Average</td><td>${fmt(S.avgTAT)}</td><td>${fmt(S.avgWT)}</td><td>${fmt(S.avgRT)}</td></tr></tfoot>`;
  }

  function renderStats() {
    const S = result.summary;
    const cards = [
      ['Avg waiting time', fmt(S.avgWT), 'fa-hourglass-half', 'var(--wait)'],
      ['Avg turnaround', fmt(S.avgTAT), 'fa-rotate', 'var(--primary)'],
      ['Avg response time', fmt(S.avgRT), 'fa-bolt', 'var(--primary)'],
      ['CPU utilization', fmt(S.util, 1) + '%', 'fa-microchip', 'var(--run)'],
      ['Throughput (proc / unit)', fmt(S.throughput, 3), 'fa-gauge-high', 'var(--run)'],
      ['Context switches', String(S.switches), 'fa-right-left', 'var(--ink-2)'],
    ];
    $('#cpuStats').innerHTML = cards.map(([l, v, ic, c]) => `
      <div class="stat"><div class="label"><i class="fa-solid ${ic}" style="color:${c}"></i> ${l}</div><div class="value">${v}</div></div>`).join('');
  }

  function compareAll() {
    const data = readRows();
    if (!data) return;
    const all = Object.keys(ALGOS).map((k) => ({ k, r: simulate(data, k, tq) }));
    const best = all.reduce((b, x) => (x.r.summary.avgWT < b.r.summary.avgWT - 1e-9 || (Math.abs(x.r.summary.avgWT - b.r.summary.avgWT) < 1e-9 && x.r.summary.avgTAT < b.r.summary.avgTAT) ? x : b));
    const minOf = (key) => Math.min(...all.map((x) => x.r.summary[key]));
    const mark = (x, key) => (Math.abs(x.r.summary[key] - minOf(key)) < 1e-9 ? ' style="color:var(--run);font-weight:800"' : '');
    $('#cpuCmp').innerHTML = `
      <thead><tr><th>Algorithm</th><th>Avg WT</th><th>Avg TAT</th><th>Avg RT</th><th>CPU util</th><th>Throughput</th><th>Switches</th><th>Makespan</th></tr></thead>
      <tbody>${all.map((x) => `<tr class="${x === best ? 'best' : ''}">
        <td style="font-family:var(--sans);font-weight:600">${ALGOS[x.k].name}${x.k === 'RR' ? ` (q=${tq})` : ''}${x === best ? ' <i class="fa-solid fa-trophy" style="color:var(--wait)"></i>' : ''}</td>
        <td${mark(x, 'avgWT')}>${fmt(x.r.summary.avgWT)}</td><td${mark(x, 'avgTAT')}>${fmt(x.r.summary.avgTAT)}</td><td${mark(x, 'avgRT')}>${fmt(x.r.summary.avgRT)}</td>
        <td>${fmt(x.r.summary.util, 1)}%</td><td>${fmt(x.r.summary.throughput, 3)}</td><td${mark(x, 'switches')}>${x.r.summary.switches}</td><td>${x.r.summary.makespan}</td></tr>`).join('')}</tbody>`;
    const maxWT = Math.max(...all.map((x) => x.r.summary.avgWT), 0.0001);
    $('#cpuCmpBars').innerHTML = `<div class="small muted">Average waiting time (lower is better)</div>` + all.map((x) => `
      <div class="bar-row"><span class="small">${ALGOS[x.k].name}</span>
        <div class="bar-track"><div class="bar-fill ${x === best ? 'best' : ''}" style="width:${(x.r.summary.avgWT / maxWT) * 100}%"></div></div>
        <span class="mono small" style="text-align:right">${fmt(x.r.summary.avgWT)}</span></div>`).join('') +
      `<p class="small mt-2"><i class="fa-solid fa-trophy" style="color:var(--wait)"></i> Best performer on this dataset: <b>${ALGOS[best.k].long}</b> (lowest average waiting time${all.filter((x) => Math.abs(x.r.summary.avgWT - best.r.summary.avgWT) < 1e-9).length > 1 ? '; ties broken by turnaround time' : ''}).</p>`;
    $('#cpuCmpCard').style.display = '';
    cmpData = all;
    drawCmpChart();
    OS.sound.ok();
    $('#cpuCmpCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  let cmpData = null;
  /** Grouped bars (WT / TAT / RT) per algorithm, drawn at the SVG's real width. */
  function drawCmpChart() {
    const svg = $('#cpuCmpChart');
    if (!cmpData || !svg) return;
    const W = Math.max(300, svg.clientWidth || 600), H = 260, L = 38, R = 8, T = 14, B = 44;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const keys = [['avgWT', 'var(--teal)'], ['avgTAT', 'var(--persimmon)'], ['avgRT', 'var(--wasabi-deep)']];
    const maxV = Math.max(1, ...cmpData.flatMap((x) => keys.map(([k]) => x.r.summary[k])));
    const nice = Math.ceil(maxV / 5) * 5 || 5;
    const gw = (W - L - R) / cmpData.length, bw = Math.min(22, (gw - 14) / 3);
    const y = (v) => T + (H - T - B) * (1 - v / nice);
    let out = '';
    for (let g = 0; g <= 5; g++) { const v = (nice * g) / 5; out += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${+v.toFixed(1)}</text>`; }
    cmpData.forEach((x, i) => {
      const gx = L + i * gw + (gw - bw * 3 - 4) / 2;
      keys.forEach(([k, c], j) => {
        const v = x.r.summary[k], h = (H - T - B) - (y(v) - T);
        out += `<rect x="${gx + j * (bw + 2)}" y="${y(v)}" width="${bw}" height="${Math.max(0, h)}" rx="3" fill="${c}" style="transform-box:fill-box;transform-origin:bottom;animation:grow-y .8s ${0.05 * i}s cubic-bezier(.2,1.35,.35,1) both"><title>${ALGOS[x.k].name} — ${k}: ${fmt(v)}</title></rect>`;
      });
      out += `<text x="${L + i * gw + gw / 2}" y="${H - B + 18}" text-anchor="middle" style="font-weight:600;fill:var(--ink)">${ALGOS[x.k].name.replace(' Robin', '')}</text>`;
    });
    svg.innerHTML = `<style>@keyframes grow-y{from{transform:scaleY(0)}to{transform:none}}</style>` + out;
  }

  function setAlgo(k) {
    algo = k;
    $$('#cpuAlgo button').forEach((b) => b.classList.toggle('on', b.dataset.a === k));
    $('#cpuAlgoLong').textContent = ALGOS[k].long + (ALGOS[k].preemptive ? ' — preemptive' : ' — non-preemptive') + (k === 'RR' ? `. Uses the time quantum below.` : '.');
    $('#cpuTq').closest('label').style.opacity = k === 'RR' ? 1 : 0.55;
    if (result) run();
  }

  function wire() {
    $('#cpuAlgo').onclick = (e) => { const b = e.target.closest('button[data-a]'); if (b) setAlgo(b.dataset.a); };
    $('#cpuPreset').onchange = (e) => { if (e.target.value) { loadPreset(e.target.value); toast('Loaded preset: ' + PRESETS[e.target.value].label, 'info'); e.target.value = ''; } };
    $('#cpuAdd').onclick = () => {
      if (rows.length >= 12) return toast('Maximum of 12 processes.');
      const lastAt = rows.length ? rows[rows.length - 1].at : 0;
      rows.push({ pid: '', at: lastAt + 1, bt: OS.randInt(1, 8), pr: OS.randInt(1, 5) });
      renumber(); syncState(); renderRows(); clearResult();
    };
    $('#cpuRand').onclick = () => {
      const n = OS.randInt(4, 6);
      rows = Array.from({ length: n }, (_, i) => ({ pid: 'P' + (i + 1), at: i === 0 ? 0 : OS.randInt(0, 10), bt: OS.randInt(1, 10), pr: OS.randInt(1, 5) }));
      $('#cpuPresetNote').textContent = '';
      syncState(); renderRows(); clearResult(); toast('Generated ' + n + ' random processes.', 'info');
    };
    $('#cpuTable').addEventListener('click', (e) => {
      const b = e.target.closest('[data-del]');
      if (!b) return;
      rows.splice(+b.dataset.del, 1);
      renumber(); syncState(); renderRows(); clearResult();
    });
    $('#cpuTable').addEventListener('change', (e) => {
      const inp = e.target.closest('input');
      if (!inp) return;
      const r = rows[+inp.dataset.i], k = inp.dataset.k;
      try { r[k] = toInt(inp.value, { ...LIMITS[k], name: `${r.pid} ${LIMITS[k].name}` }); inp.classList.remove('invalid'); syncState(); if (result) run(); }
      catch (err) { inp.classList.add('invalid'); toast(err.message); }
    });
    $('#cpuTq').onchange = () => { if (result && algo === 'RR') run(); };
    $('#cpuRun').onclick = run;
    $('#cpuCompare').onclick = compareAll;
    player = new OS.Player({ max: 0, onStep: renderStep, baseMs: 750 });
    OS.wirePlayer('cpuP', player, (i, m) => `t = ${i} / ${m}`);
    window.addEventListener('resize', () => { if (result) { buildGantt(); renderStep(player.i); } });
    const ro = new ResizeObserver(() => drawCmpChart());
    ro.observe($('#cpuCmpChart'));
  }

  /** Read-only snapshot for the terminal module (ps / top / kill). */
  OS.cpu = {
    snapshot() {
      if (!result) return null;
      const t = player.i, tick = result.ticks[t];
      return {
        t, algo: ALGOS[algo].name,
        status: Object.fromEntries(result.results.map((r) => [r.pid,
          r.ct <= t ? 'TERMINATED' : tick && tick.running === r.pid ? 'RUNNING' : r.at > t ? 'NEW' : 'READY'])),
        results: result.results,
      };
    },
    kill(pid) {
      const i = rows.findIndex((r) => r.pid.toLowerCase() === String(pid).toLowerCase());
      if (i < 0) return false;
      rows.splice(i, 1); renumber(); syncState(); renderRows(); clearResult();
      return true;
    },
  };

  const DRAWER = {
    concept: `<p>The <b>short-term scheduler</b> (CPU scheduler) chooses which process in the <b>ready queue</b> gets the CPU next. The <b>dispatcher</b> then performs the context switch. A <b>non-preemptive</b> scheduler only decides when the running process finishes or blocks; a <b>preemptive</b> one may take the CPU away when a better candidate arrives (SRTF, Preemptive Priority) or when a time slice ends (Round Robin).</p>
      <ul>
        <li><b>FCFS</b> — run in arrival order (a FIFO queue).</li>
        <li><b>SJF</b> — pick the smallest burst; provably optimal average waiting time among non-preemptive policies.</li>
        <li><b>SRTF</b> — preemptive SJF: a newly arrived job with less remaining time preempts the current one.</li>
        <li><b>Priority</b> — smallest priority number wins (1 = highest). Preemptive version preempts on a higher-priority arrival.</li>
        <li><b>Round Robin</b> — each process runs for at most <i>q</i> time units, then goes to the back of the queue. In this simulator, processes that arrive at the same instant a quantum expires are queued <i>before</i> the preempted process (the common textbook convention).</li>
      </ul>
      <p class="mt-2">Ties are broken by earlier arrival time, then by lower process number.</p>`,
    formulas: `Turnaround Time  TAT = CT − AT
Waiting Time     WT  = TAT − BT
Response Time    RT  = (first time on CPU) − AT
Avg WT           = Σ WT / n
CPU Utilization  = (Σ BT / (last CT − first AT)) × 100 %
Throughput       = n / (last CT − first AT)   processes per time unit`,
    complexity: `<p>FCFS and RR: <span class="mono">O(1)</span> per dispatch with a queue. SJF / SRTF / Priority: <span class="mono">O(n)</span> per decision with a linear scan, or <span class="mono">O(log n)</span> with a min-heap. This simulator steps tick-by-tick, so the full run is <span class="mono">O(T · n)</span> time and <span class="mono">O(T + n)</span> space, where T is the makespan.</p>`,
    pros: ['FCFS: simple, no starvation', 'SJF/SRTF: minimum average waiting time', 'Priority: expresses importance (e.g. real-time tasks)', 'RR: fair, good response time for interactive users'],
    cons: ['FCFS: convoy effect — short jobs stuck behind long ones', 'SJF/SRTF: burst length must be predicted; long jobs can starve', 'Priority: starvation of low priority (fixed with aging)', 'RR: too small q → many context switches; too large q → FCFS'],
    realWorld: `<p><b>Linux</b> used the O(1) scheduler, then the <b>Completely Fair Scheduler (CFS)</b> (a red-black tree keyed by virtual runtime — a weighted, fair cousin of RR), and since kernel 6.6 the <b>EEVDF</b> scheduler. Real-time tasks use <span class="mono">SCHED_FIFO</span> and <span class="mono">SCHED_RR</span>. <b>Windows</b> uses a preemptive, priority-based scheduler with 32 priority levels, round robin within a level, and temporary priority boosts for interactive threads.</p>`,
  };

  OS.register({
    id: 'cpu', title: 'CPU Scheduling', icon: 'fa-microchip',
    blurb: 'Six algorithms, real-world workloads, flying process tokens and a grouped benchmark of all six.',
    init(el) { root = el; renderShell(); wire(); loadPreset('classic'); setAlgo('FCFS'); },
    reset() { player && player.pause(); $('#cpuCmpCard').style.display = 'none'; loadPreset('classic'); setAlgo('FCFS'); },
    onHide() { player && player.pause(); },
  });
})();
