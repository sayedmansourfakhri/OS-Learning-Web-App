/* ==========================================================================
   OS-Learning Web App v2 — iouring.js
   Module 2 spotlight: blocking syscalls vs Linux io_uring (SQ/CQ rings),
   with an eBPF latency probe. Mounted inside the Concurrency Lab view.
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';

  /* ======================================================================
     ENGINE (pure) — an illustrative cost model, not a benchmark.
       s  = cost of one syscall round trip (user→kernel→user), µs
       c  = cost of one context switch (sleep or wake), µs
       d  = device latency per request, µs
     Blocking loop: each read() = 1 syscall + sleep + wake + device time, serially.
     io_uring: requests are written into the shared Submission Queue ring and
     submitted ceil(n / batch) at a time with io_uring_enter() (0 with SQPOLL,
     where a kernel thread polls the ring). Up to `qd` requests are in flight
     at once. The app sleeps once per wave of qd requests and reaps the
     Completion Queue. SQEs and CQEs live in memory shared by user space and
     the kernel, so no request or completion metadata is copied.
     ====================================================================== */
  const jitter = (j) => ((j * 37) % 11) / 36; // deterministic 0 … 0.28 spread → out-of-order completions

  function ioModel({ n = 16, batch = 8, qd = 16, sqpoll = false, s = 1, c = 3, d = 80 } = {}) {
    n = Math.max(1, n | 0); batch = Math.max(1, batch | 0); qd = Math.max(1, qd | 0);
    // ---- blocking
    const per = s + 2 * c + d;
    const blocking = {
      syscalls: n, modeSwitches: 2 * n, ctxSwitches: 2 * n, time: n * per, per,
      reqs: Array.from({ length: n }, (_, j) => ({ start: j * per, end: (j + 1) * per })),
    };
    // ---- io_uring
    const batches = Math.ceil(n / batch);
    const submitAt = (k) => (sqpoll ? 0.2 * k : (k + 1) * s); // SQPOLL thread picks entries up almost immediately
    const reqs = [];
    for (let j = 0; j < n; j++) {
      const sub = submitAt(Math.floor(j / batch));
      const slotFree = j >= qd ? reqs[j - qd].end : 0;
      const start = Math.max(sub, slotFree);
      reqs.push({ sub, start, end: start + d * (1 + jitter(j)), wave: Math.floor(j / qd) });
    }
    const waves = Math.ceil(n / qd);
    const waveEnd = Array.from({ length: waves }, (_, w) => Math.max(...reqs.filter((r) => r.wave === w).map((r) => r.end)) + (sqpoll ? 0 : c));
    reqs.forEach((r) => (r.reap = waveEnd[r.wave]));
    const syscalls = sqpoll ? 0 : batches;
    const uring = {
      syscalls, modeSwitches: 2 * syscalls, ctxSwitches: sqpoll ? 0 : 2 * waves,
      time: Math.max(...waveEnd), batches, waves, reqs, submitTimes: Array.from({ length: batches }, (_, k) => submitAt(k)),
    };
    return { blocking, uring, speedup: blocking.time / uring.time };
  }

  /** eBPF histogram: latency buckets (µs above device latency d). */
  function latencyBucket(lat, d) {
    const x = (lat / d - 1) * 100; // % over nominal
    return Math.min(4, Math.max(0, Math.floor(x / 6)));
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { ioModel, latencyBucket }; return; }

  /* ======================================================================
     UI
     ====================================================================== */
  const { $, $$, toInt, toast, fmt } = OS;
  let root, model = null, raf = 0, t0 = 0, cfg = null, bpf = false, hist = [0, 0, 0, 0, 0], seen = new Set();
  const DEVICES = { nvme: ['NVMe SSD', 20], sata: ['SATA SSD', 80], net: ['Network socket', 150] };
  const DURATION = 6000; // ms for the blocking lane; io_uring lane runs on the same clock

  function mount(el) {
    root = el;
    root.innerHTML = `
      <div class="card">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="pill info"><i class="fa-solid fa-star"></i> 2026 Modern OS Spotlight</span>
            <div class="card-title mt-2" style="font-size:18px"><i class="fa-brands fa-linux"></i> Linux io_uring &amp; eBPF event loop</div>
            <p class="small muted mt-1" style="max-width:70ch">The same <b>n</b> reads done two ways. On the left a classic loop of blocking <span class="mono">read()</span> calls: one syscall and a sleep/wake pair per request. On the right <b>io_uring</b>: requests go into a shared <b>Submission Queue</b> ring, the kernel posts results to a <b>Completion Queue</b> ring, and many I/Os share one syscall.</p>
          </div>
        </div>
        <div class="grid gap-3 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));">
          <label class="field"><span>Requests n (1–64)</span><input class="input" id="ioN" type="number" min="1" max="64" value="16" inputmode="numeric"></label>
          <label class="field"><span>Batch per io_uring_enter (1–64)</span><input class="input" id="ioB" type="number" min="1" max="64" value="8" inputmode="numeric"></label>
          <label class="field"><span>Queue depth in flight (1–64)</span><input class="input" id="ioQ" type="number" min="1" max="64" value="16" inputmode="numeric"></label>
          <label class="field"><span>Device</span><select class="select" id="ioDev">${Object.entries(DEVICES).map(([k, [l, v]]) => `<option value="${k}" ${k === 'sata' ? 'selected' : ''}>${l} (~${v} µs)</option>`).join('')}</select></label>
        </div>
        <div class="flex flex-wrap items-center gap-4 mt-3">
          <label class="small" style="display:block;overflow-wrap:anywhere"><input type="checkbox" id="ioPoll" style="width:18px;height:18px;vertical-align:middle;margin-right:6px">SQPOLL (kernel thread polls the SQ — zero syscalls)</label>
          <label class="small" style="display:block;overflow-wrap:anywhere"><input type="checkbox" id="ioBpf" style="width:18px;height:18px;vertical-align:middle;margin-right:6px">Attach eBPF probe to <span class="mono" style="overflow-wrap:anywhere">io_uring:io_uring_complete</span></label>
          <button class="btn btn-primary btn-sm" id="ioRun"><i class="fa-solid fa-play"></i> Run both</button>
        </div>

        <div class="grid gap-4 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));">
          <div class="lane-io">
            <div class="flex justify-between items-center gap-2"><b style="font-family:var(--display)"><i class="fa-solid fa-hand" style="color:var(--fault)"></i> Blocking read() loop</b><span class="pill" id="ioBDone">0 / 0</span></div>
            <div class="io-track mt-3" id="ioBTrack" aria-label="Blocking timeline"></div>
            <div class="flex flex-wrap gap-3 small mt-2"><span><span class="dot" style="color:var(--teal)"></span> syscall</span><span><span class="dot" style="color:var(--fault-fill)"></span> sleep / wake</span><span><span class="dot" style="color:var(--wait-fill)"></span> waiting on device</span></div>
            <div class="grid gap-2 mt-3" style="grid-template-columns: repeat(3, minmax(0,1fr));" id="ioBStats"></div>
          </div>
          <div class="lane-io">
            <div class="flex justify-between items-center gap-2"><b style="font-family:var(--display)"><i class="fa-solid fa-circle-nodes" style="color:var(--run)"></i> io_uring (SQ / CQ rings)</b><span class="pill" id="ioUDone">0 / 0</span></div>
            <div class="io-track mt-3" id="ioUTrack" aria-label="io_uring timeline"></div>
            <div class="flex flex-wrap gap-3 small mt-2"><span><span class="dot" style="color:var(--teal)"></span> io_uring_enter</span><span><span class="dot" style="color:var(--wasabi-deep)"></span> completion</span><span><span class="dot" style="color:var(--wait-fill)"></span> I/O in flight</span></div>
            <div class="grid gap-2 mt-3" style="grid-template-columns: repeat(3, minmax(0,1fr));" id="ioUStats"></div>
            <div class="grid gap-2 mt-3" style="grid-template-columns: repeat(2, minmax(0,1fr));">
              <div><div class="small muted text-center">Submission Queue</div><svg class="ring-svg" id="ioSQ" viewBox="0 0 200 200" role="img" aria-label="Submission queue ring"></svg></div>
              <div><div class="small muted text-center">Completion Queue</div><svg class="ring-svg" id="ioCQ" viewBox="0 0 200 200" role="img" aria-label="Completion queue ring"></svg></div>
            </div>
          </div>
        </div>

        <div class="grid gap-4 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));">
          <div class="lane-io">
            <b style="font-family:var(--display)"><i class="fa-solid fa-bolt" style="color:var(--primary)"></i> Result</b>
            <div class="mt-2" id="ioVerdict"><span class="small faint">Press <b>Run both</b>.</span></div>
          </div>
          <div class="lane-io">
            <b style="font-family:var(--display)"><i class="fa-solid fa-magnifying-glass-chart" style="color:var(--primary)"></i> eBPF latency map <span class="small faint" id="ioBpfState">(probe detached)</span></b>
            <div class="hist mt-3" id="ioHist"></div>
            <div class="flex justify-between mono small faint mt-1"><span>+0%</span><span>+6%</span><span>+12%</span><span>+18%</span><span>+24%+</span></div>
            <p class="small muted mt-2" id="ioBpfNote">An eBPF program runs inside the kernel at each completion event and updates a BPF map. User space reads the map once at the end, so tracing adds no per-event context switches.</p>
          </div>
        </div>
        <p class="small faint mt-3">Illustrative cost model: syscall round trip 1 µs, context switch 3 µs, device latency as selected. Real numbers depend on CPU, kernel version and mitigations; the ratios are what matter.</p>
      </div>`;
    $('#ioRun').onclick = run;
    $('#ioBpf').onchange = (e) => { bpf = e.target.checked; $('#ioBpfState').textContent = bpf ? '(probe attached)' : '(probe detached)'; };
    reset();
  }

  function read() {
    try {
      const n = toInt($('#ioN').value, { min: 1, max: 64, name: 'Requests' });
      const batch = toInt($('#ioB').value, { min: 1, max: 64, name: 'Batch size' });
      const qd = toInt($('#ioQ').value, { min: 1, max: 64, name: 'Queue depth' });
      $$('#ioN,#ioB,#ioQ').forEach((x) => x.classList.remove('invalid'));
      return { n, batch, qd, sqpoll: $('#ioPoll').checked, d: DEVICES[$('#ioDev').value][1] };
    } catch (e) { toast(e.message); return null; }
  }

  function seg(w, color) { return `<span style="width:${w}%;background:${color}"></span>`; }

  function buildTracks() {
    const T = model.blocking.time;
    const { s, c } = { s: 1, c: 3 };
    const b = model.blocking.reqs.map(() => seg((s / T) * 100, 'var(--teal)') + seg((c / T) * 100, 'var(--fault-fill)') + seg(((model.blocking.per - s - 2 * c) / T) * 100, 'var(--wait-fill)') + seg((c / T) * 100, 'var(--fault-fill)')).join('');
    $('#ioBTrack').innerHTML = `<div id="ioBClip" style="display:flex;height:100%;width:0;overflow:hidden"><div style="display:flex;height:100%;width:${$('#ioBTrack').clientWidth}px;flex:none">${b}</div></div>`;
    // io_uring track drawn as absolutely-positioned marks on the same time scale
    const U = model.uring;
    let u = `<div style="position:absolute;left:0;top:0;bottom:0;width:${(U.time / T) * 100}%;background:var(--wait-soft)"></div>`;
    U.submitTimes.forEach((t) => (u += `<div style="position:absolute;top:0;bottom:0;width:3px;left:${(t / T) * 100}%;background:var(--teal)"></div>`));
    U.reqs.forEach((r) => (u += `<div style="position:absolute;bottom:0;height:45%;width:2px;left:${(r.end / T) * 100}%;background:var(--wasabi-deep)"></div>`));
    $('#ioUTrack').innerHTML = `<div id="ioUClip" style="position:relative;height:100%;width:0;overflow:hidden"><div style="position:relative;height:100%;width:${$('#ioUTrack').clientWidth}px">${u}</div></div>`;
  }

  function ring(svg, entries, head, tail, label) {
    const N = Math.min(16, Math.max(4, cfg.qd));
    const cx = 100, cy = 100, R = 78, r0 = 50;
    let out = '';
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / N) * Math.PI * 2 - Math.PI / 2 - 0.04;
      const p = (rr, a) => `${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`;
      const e = entries[i];
      const fill = e ? (label === 'SQ' ? 'var(--teal-2)' : 'var(--wasabi)') : 'var(--card-2)';
      out += `<path d="M ${p(R, a0)} A ${R} ${R} 0 0 1 ${p(R, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 0 0 ${p(r0, a0)} Z" fill="${fill}" stroke="var(--line-2)" stroke-width="1"><title>slot ${i}${e ? ': req #' + e : ': empty'}</title></path>`;
      if (e) { const am = (a0 + a1) / 2; out += `<text x="${(cx + 64 * Math.cos(am)).toFixed(1)}" y="${(cy + 64 * Math.sin(am) + 4).toFixed(1)}" text-anchor="middle" style="fill:${label === 'SQ' ? '#fff' : 'var(--plum)'};font-size:9px">${e}</text>`; }
    }
    out += `<text x="100" y="96" text-anchor="middle" style="fill:var(--ink);font-size:16px">${label}</text><text x="100" y="114" text-anchor="middle" style="fill:var(--ink-2);font-weight:500">head ${head % N} · tail ${tail % N}</text>`;
    svg.innerHTML = out;
  }

  function stat(l, v, c) { return `<div class="stat" style="padding:9px 11px"><div class="label">${l}</div><div class="value" style="font-size:18px;color:${c || 'var(--ink)'}">${v}</div></div>`; }

  function frame(now) {
    const p = Math.min(1, (now - t0) / DURATION);
    const T = model.blocking.time * p; // simulated µs on the shared clock
    const B = model.blocking, U = model.uring;
    const bDone = Math.min(cfg.n, Math.floor(T / B.per));
    const bInFlightSys = bDone < cfg.n ? 1 : 0;
    $('#ioBClip').style.width = p * 100 + '%';
    $('#ioUClip').style.width = Math.min(1, T / B.time) * 100 + '%';
    $('#ioBDone').textContent = `${bDone} / ${cfg.n} done`;
    $('#ioBStats').innerHTML = stat('syscalls', Math.min(cfg.n, bDone + bInFlightSys)) + stat('context switches', 2 * bDone + (T % B.per > 4 && bDone < cfg.n ? 1 : 0), 'var(--fault)') + stat('elapsed', fmt(Math.min(T, B.time), 0) + ' µs');
    const subK = U.submitTimes.filter((t) => t <= T).length;
    const submitted = U.reqs.filter((r) => r.sub <= T);
    const done = U.reqs.filter((r) => r.end <= T);
    const reaped = U.reqs.filter((r) => r.reap <= T);
    const wavesDone = cfg.sqpoll ? 0 : new Set(reaped.map((r) => r.wave)).size;
    $('#ioUDone').textContent = `${reaped.length} / ${cfg.n} reaped`;
    $('#ioUStats').innerHTML = stat('syscalls', cfg.sqpoll ? 0 : subK) + stat('context switches', cfg.sqpoll ? 0 : 2 * wavesDone, 'var(--run)') + stat('elapsed', fmt(Math.min(T, U.time), 0) + ' µs');
    // SQ: entries waiting to be picked up by the kernel (submitted, not yet started on device)
    const sq = Array(16).fill(null), cq = Array(16).fill(null);
    const N = Math.min(16, Math.max(4, cfg.qd));
    U.reqs.forEach((r, j) => { if (r.sub <= T && r.start > T) sq[j % N] = j + 1; if (r.end <= T && r.reap > T) cq[j % N] = j + 1; });
    if (T < (U.submitTimes[0] || 0)) U.reqs.slice(0, cfg.batch).forEach((r, j) => (sq[j % N] = j + 1)); // app writing the first SQEs
    ring($('#ioSQ'), sq, U.reqs.filter((r) => r.start <= T).length, submitted.length, 'SQ');
    ring($('#ioCQ'), cq, reaped.length, done.length, 'CQ');
    if (bpf) {
      done.forEach((r, j) => { if (!seen.has(j)) { seen.add(j); hist[latencyBucket(r.end - r.start, cfg.d)]++; } });
      const mx = Math.max(1, ...hist);
      $('#ioHist').innerHTML = hist.map((h) => `<div style="height:${(h / mx) * 100}%" title="${h} events"></div>`).join('');
      $('#ioBpfNote').innerHTML = `Probe fired <b>${seen.size}</b> times inside the kernel. Extra context switches caused: <b style="color:var(--run)">0</b>. Reading the map from user space at the end: <b>1</b> <span class="mono">bpf()</span> syscall.`;
    }
    if (p < 1) raf = requestAnimationFrame(frame);
    else {
      $('#ioVerdict').innerHTML = `<div class="verdict-safe card" style="padding:12px 14px"><b>io_uring finished ${fmt(model.speedup, 1)}× sooner</b><div class="small mt-1">${cfg.n} reads: <b>${B.syscalls}</b> → <b>${U.syscalls}</b> syscalls and <b>${B.ctxSwitches}</b> → <b>${U.ctxSwitches}</b> context switches. Requests overlapped on the device (queue depth ${cfg.qd}) instead of waiting one at a time.</div></div>`;
      OS.sound.ok();
      raf = 0;
    }
  }

  function run() {
    const c = read();
    if (!c) return;
    stop();
    cfg = c;
    model = ioModel(cfg);
    hist = [0, 0, 0, 0, 0]; seen = new Set();
    $('#ioHist').innerHTML = hist.map(() => '<div style="height:2%"></div>').join('');
    $('#ioVerdict').innerHTML = '<span class="small faint">Running…</span>';
    buildTracks();
    if (OS.reduced()) { t0 = performance.now() - DURATION; frame(performance.now()); return; }
    t0 = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function reset() {
    stop();
    if (!root) return;
    $('#ioN').value = 16; $('#ioB').value = 8; $('#ioQ').value = 16; $('#ioDev').value = 'sata'; $('#ioPoll').checked = false; $('#ioBpf').checked = false; bpf = false;
    $('#ioBpfState').textContent = '(probe detached)';
    cfg = read(); model = ioModel(cfg); hist = [0, 0, 0, 0, 0]; seen = new Set();
    $('#ioHist').innerHTML = hist.map(() => '<div style="height:2%"></div>').join('');
    $('#ioBTrack').innerHTML = ''; $('#ioUTrack').innerHTML = '';
    $('#ioBStats').innerHTML = stat('syscalls', 0) + stat('context switches', 0) + stat('elapsed', '0 µs');
    $('#ioUStats').innerHTML = stat('syscalls', 0) + stat('context switches', 0) + stat('elapsed', '0 µs');
    $('#ioBDone').textContent = `0 / ${cfg.n}`; $('#ioUDone').textContent = `0 / ${cfg.n}`;
    ring($('#ioSQ'), [], 0, 0, 'SQ'); ring($('#ioCQ'), [], 0, 0, 'CQ');
    $('#ioVerdict').innerHTML = '<span class="small faint">Press <b>Run both</b>.</span>';
  }

  OS.iouring = { mount, run, stop, reset };
})();
