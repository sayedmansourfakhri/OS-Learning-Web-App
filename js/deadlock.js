/* ==========================================================================
   OS-Learning Web App — deadlock.js
   Module 3: Deadlock Avoidance — Banker's Algorithm
   Safety algorithm (step-by-step) + Resource-Request algorithm
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';

  /* ======================================================================
     ENGINE (pure)
     ====================================================================== */
  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const add = (a, b) => a.map((x, i) => x + b[i]);
  const leq = (a, b) => a.every((x, i) => x <= b[i]);

  /**
   * Safety algorithm. Scans P0..Pn-1 repeatedly (continuing from the next
   * index after each grant, wrapping around) until a full pass makes no
   * progress. Returns every check so the UI can replay it.
   */
  function safety(alloc, max, avail) {
    const n = alloc.length;
    const need = max.map((row, i) => sub(row, alloc[i]));
    let work = [...avail];
    const finish = Array(n).fill(false);
    const steps = [];
    const sequence = [];
    let i = 0, sinceProgress = 0;
    while (sequence.length < n && sinceProgress < n) {
      if (!finish[i]) {
        const ok = leq(need[i], work);
        const before = [...work];
        if (ok) {
          work = add(work, alloc[i]);
          finish[i] = true;
          sequence.push(i);
          sinceProgress = 0;
        } else sinceProgress++;
        steps.push({ i, need: need[i], work: before, ok, after: [...work], finish: [...finish] });
      } else sinceProgress++;
      i = (i + 1) % n;
    }
    const safe = sequence.length === n;
    return { need, steps, sequence, safe, finish, work, stuck: finish.map((f, k) => (f ? -1 : k)).filter((k) => k >= 0) };
  }

  /**
   * Resource-request algorithm for process p with request vector req.
   * status: 'error' (exceeds max claim) | 'wait' (not enough available)
   *       | 'unsafe' (would leave system unsafe) | 'granted'
   */
  function request(alloc, max, avail, p, req) {
    const need = sub(max[p], alloc[p]);
    if (!leq(req, need)) return { status: 'error', need };
    if (!leq(req, avail)) return { status: 'wait', need };
    const a2 = alloc.map((r, i) => (i === p ? add(r, req) : [...r]));
    const av2 = sub(avail, req);
    const res = safety(a2, max, av2);
    return { status: res.safe ? 'granted' : 'unsafe', need, alloc: a2, avail: av2, safety: res };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { safety, request }; return; }

  /* ======================================================================
     UI
     ====================================================================== */
  const { $, $$, esc, toInt, toast } = OS;
  const RES = ['A', 'B', 'C', 'D', 'E'];
  const PRESETS = {
    safe: {
      alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]],
      max: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]],
      avail: [3, 3, 2],
    },
    unsafe: {
      alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]],
      max: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]],
      avail: [1, 1, 1],
    },
  };

  let root, st, res = null, player, lastK = 0;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const vec = (v) => `<span class="vec">${v.map((x) => `<b>${x}</b>`).join('')}</span>`;
  const names = () => RES.slice(0, st.m);

  function load(key) {
    const p = PRESETS[key];
    st = { n: p.alloc.length, m: p.avail.length, alloc: clone(p.alloc), max: clone(p.max), avail: [...p.avail] };
    $('#bkN').value = st.n; $('#bkM').value = st.m;
    renderMatrix(); clearRun(); renderReq();
  }

  function resize(n, m) {
    const fit = (row, len) => Array.from({ length: len }, (_, j) => row?.[j] ?? 0);
    st.alloc = Array.from({ length: n }, (_, i) => fit(st.alloc[i], m));
    st.max = Array.from({ length: n }, (_, i) => fit(st.max[i], m));
    st.avail = fit(st.avail, m);
    st.n = n; st.m = m;
    renderMatrix(); clearRun(); renderReq();
  }

  function renderShell() {
    root.innerHTML = `
      <span class="eyebrow"><i class="fa-solid fa-building-columns"></i> Module 3</span>
      <h2 class="page-title mt-1">Deadlock Detection &amp; Banker's Algorithm</h2>
      <p class="page-sub">Edit Allocation, Max and Available. The Need matrix updates instantly. Run the safety algorithm step by step, then test whether a new resource request can be granted safely.</p>

      <div class="card mt-5">
        <div class="flex flex-wrap items-end gap-3">
          <label class="field" style="width:130px"><span>Processes (1–10)</span><input class="input" id="bkN" type="number" min="1" max="10" inputmode="numeric"></label>
          <label class="field" style="width:150px"><span>Resource types (1–5)</span><input class="input" id="bkM" type="number" min="1" max="5" inputmode="numeric"></label>
          <button class="btn btn-sm" id="bkApply"><i class="fa-solid fa-table-cells"></i> Resize</button>
          <div class="ml-auto btn-row">
            <button class="btn btn-sm" id="bkSafe"><i class="fa-solid fa-shield-halved" style="color:var(--run)"></i> Load safe-state preset</button>
            <button class="btn btn-sm" id="bkUnsafe"><i class="fa-solid fa-skull-crossbones" style="color:var(--fault)"></i> Load unsafe / deadlock preset</button>
          </div>
        </div>
        <div class="mat-wrap mt-4"><table class="tbl mat" id="bkMat"></table></div>
        <div class="flex flex-wrap items-center gap-3 mt-3">
          <span class="small muted">Available:</span><span id="bkAvail" class="flex gap-2 flex-wrap"></span>
          <span class="small faint" id="bkTotals"></span>
        </div>
      </div>

      <div class="card mt-4" id="bkSafety">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="card-title"><i class="fa-solid fa-shield-halved"></i> Safety algorithm</div>
          <div class="btn-row"><button class="btn btn-primary btn-sm" id="bkRun"><i class="fa-solid fa-magnifying-glass"></i> Run safety check</button></div>
        </div>
        <div class="mt-3">${OS.playerBar('bkP')}</div>
        <div class="grid gap-4 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));">
          <div>
            <div class="small muted">Work vector</div>
            <div class="mt-1" id="bkWork" style="font-size:18px">—</div>
            <div class="small muted mt-3">Now checking</div>
            <div class="mt-1 mono small" id="bkCheck">Press "Run safety check".</div>
            <div class="small muted mt-3">Safe sequence so far</div>
            <div class="seq mt-1" id="bkSeq">—</div>
          </div>
          <div class="log" id="bkLog" style="height:210px"></div>
        </div>
        <div class="mt-4" id="bkVerdict"></div>
      </div>

      <div class="card mt-4">
        <div class="card-title"><i class="fa-solid fa-hand-holding"></i> Resource-request simulator</div>
        <p class="small muted mt-1">Pick a process and the extra resources it asks for. The OS pretends to grant it and runs the safety check on the result; it only commits if the state stays safe.</p>
        <div class="flex flex-wrap items-end gap-3 mt-3">
          <label class="field" style="width:120px"><span>Process</span><select class="select" id="bkReqP"></select></label>
          <div class="flex gap-2 flex-wrap" id="bkReqV"></div>
          <button class="btn btn-primary btn-sm" id="bkReq"><i class="fa-solid fa-paper-plane"></i> Submit request</button>
        </div>
        <div class="mt-4" id="bkReqOut"></div>
      </div>

      <div class="mt-4">${OS.drawer("Banker's Algorithm", DRAWER)}</div>`;
  }

  function renderMatrix() {
    const N = names();
    const head = `<thead>
      <tr><th rowspan="2">Process</th><th colspan="${st.m}">Allocation</th><th colspan="${st.m}">Max</th><th colspan="${st.m}" style="color:var(--primary)">Need = Max − Alloc</th><th rowspan="2">Finish</th></tr>
      <tr>${[0, 1, 2].map(() => N.map((r) => `<th>${r}</th>`).join('')).join('')}</tr></thead>`;
    const body = st.alloc.map((row, i) => `<tr data-row="${i}"><td style="font-family:var(--sans);font-weight:700">P${i}</td>
      ${row.map((v, j) => `<td><input class="input cell" data-m="alloc" data-i="${i}" data-j="${j}" type="number" min="0" max="99" value="${v}" inputmode="numeric" aria-label="Allocation P${i} ${N[j]}"></td>`).join('')}
      ${st.max[i].map((v, j) => `<td><input class="input cell" data-m="max" data-i="${i}" data-j="${j}" type="number" min="0" max="99" value="${v}" inputmode="numeric" aria-label="Max P${i} ${N[j]}"></td>`).join('')}
      ${st.max[i].map((v, j) => `<td class="need" data-i="${i}" data-j="${j}" style="color:var(--primary);font-weight:700">${v - row[j]}</td>`).join('')}
      <td class="fin" data-i="${i}">—</td></tr>`).join('');
    $('#bkMat').innerHTML = head + `<tbody>${body}</tbody>`;
    $('#bkAvail').innerHTML = st.avail.map((v, j) => `<label class="flex items-center gap-1"><span class="mono small">${N[j]}</span><input class="input cell" style="width:64px" data-m="avail" data-j="${j}" type="number" min="0" max="99" value="${v}" inputmode="numeric" aria-label="Available ${N[j]}"></label>`).join('');
    updateTotals();
  }

  function updateNeed() {
    $$('#bkMat td.need').forEach((td) => {
      const i = +td.dataset.i, j = +td.dataset.j, v = st.max[i][j] - st.alloc[i][j];
      td.textContent = v;
      td.style.color = v < 0 ? 'var(--fault)' : 'var(--primary)';
    });
    updateTotals();
  }
  function updateTotals() {
    const tot = st.avail.map((a, j) => a + st.alloc.reduce((s, r) => s + r[j], 0));
    $('#bkTotals').innerHTML = `Total instances (Available + Σ Allocation): ${names().map((r, j) => `${r}=${tot[j]}`).join(', ')}`;
  }

  /** Validate the whole table; returns true if usable. */
  function validate() {
    let ok = true, first = null;
    $$('#bkMat input, #bkAvail input').forEach((inp) => {
      try {
        const v = toInt(inp.value, { min: 0, max: 99, name: inp.getAttribute('aria-label') });
        if (inp.dataset.m === 'avail') st.avail[+inp.dataset.j] = v;
        else st[inp.dataset.m][+inp.dataset.i][+inp.dataset.j] = v;
        inp.classList.remove('invalid');
      } catch (e) { ok = false; inp.classList.add('invalid'); first = first || e.message; }
    });
    if (!ok) { toast(first); return false; }
    for (let i = 0; i < st.n; i++) for (let j = 0; j < st.m; j++) {
      if (st.alloc[i][j] > st.max[i][j]) {
        toast(`P${i} has Allocation ${names()[j]}=${st.alloc[i][j]} greater than its Max ${st.max[i][j]}. Need cannot be negative.`);
        $(`#bkMat input[data-m="alloc"][data-i="${i}"][data-j="${j}"]`).classList.add('invalid');
        return false;
      }
    }
    return true;
  }

  function clearRun() {
    res = null;
    player && player.setMax(0);
    $('#bkWork').innerHTML = '—'; $('#bkCheck').textContent = 'Press "Run safety check".';
    $('#bkSeq').textContent = '—'; $('#bkLog').innerHTML = ''; $('#bkVerdict').innerHTML = '';
    $$('#bkMat tr[data-row]').forEach((tr) => tr.classList.remove('row-on', 'row-check', 'row-bad'));
    $$('#bkMat td.fin').forEach((td) => (td.textContent = '—'));
  }

  function runSafety() {
    if (!validate()) return;
    res = safety(st.alloc, st.max, st.avail);
    player.setMax(res.steps.length);
    player.play(); // animate each Need ≤ Work check; Pause / Step / Back are available
    $('#bkSafety').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderStep(k) {
    if (!res) return;
    const N = names();
    const done = res.steps.slice(0, k);
    const cur = done[done.length - 1];
    const finish = cur ? cur.finish : Array(st.n).fill(false);
    const work = cur ? cur.after : st.avail;
    $$('#bkMat tr[data-row]').forEach((tr) => {
      const i = +tr.dataset.row;
      tr.classList.toggle('row-on', finish[i]);
      tr.classList.toggle('row-check', !!cur && cur.i === i && !cur.ok);
      tr.classList.toggle('row-bad', k === res.steps.length && !res.safe && !finish[i]);
    });
    $$('#bkMat td.fin').forEach((td) => {
      const i = +td.dataset.i;
      td.innerHTML = finish[i] ? '<span style="color:var(--run)">true</span>' : k === 0 ? '—' : '<span class="faint">false</span>';
    });
    $('#bkWork').innerHTML = vec(work) + `<span class="small faint ml-2">(${N.join(', ')})</span>`;
    $('#bkCheck').innerHTML = cur
      ? `P${cur.i}: Need ${vec(cur.need)} ${cur.ok ? '≤' : '≰'} Work ${vec(cur.work)} → ${cur.ok
        ? `<b style="color:var(--run)">grant</b>, Work = ${vec(cur.work)} + Alloc ${vec(st.alloc[cur.i])} = ${vec(cur.after)}`
        : `<b style="color:var(--wait)">wait</b> (${N.filter((_, j) => cur.need[j] > cur.work[j]).map((r) => `${r}: needs ${cur.need[N.indexOf(r)]}, only ${cur.work[N.indexOf(r)]} free`).join('; ')})`}`
      : `Initial: Work = Available = ${vec(st.avail)}, Finish[i] = false for all i`;
    const seq = done.filter((s) => s.ok).map((s) => s.i);
    $('#bkSeq').innerHTML = seq.length ? seq.map((i) => `<span class="chip">P${i}</span>`).join('<i class="fa-solid fa-angle-right faint"></i>') : '<span class="faint small">empty</span>';
    $('#bkLog').innerHTML = `<div class="inf">Work = Available = [${st.avail.join(', ')}]</div>` + done.map((s, idx) =>
      `<div class="${s.ok ? 'ok' : 'blk'}">${String(idx + 1).padStart(2, ' ')}. P${s.i}: Need [${s.need.join(', ')}] ${s.ok ? '≤' : '>'} Work [${s.work.join(', ')}] → ${s.ok ? `grant, Work = [${s.after.join(', ')}]` : 'skip'}</div>`).join('');
    $('#bkLog').scrollTop = 1e6;
    if (cur && cur.ok && k > lastK) { const w = $('#bkWork .vec'); w && w.classList.add('flash'); }
    const v = $('#bkVerdict');
    if (k < res.steps.length) { v.innerHTML = ''; lastK = k; return; }
    if (res.safe) {
      if (k > lastK) OS.sound.ok();
      v.innerHTML = `<div class="card verdict-safe">
        <b><i class="fa-solid fa-lock"></i> SAFE STATE — safe-sequence lock acquired</b>
        <div class="mt-2">Safe sequence: <span class="mono" style="font-weight:700">&lt;${res.sequence.map((i) => 'P' + i).join(', ')}&gt;</span></div>
        <div class="small muted mt-1">Every process can obtain its maximum demand in this order, so the system cannot deadlock if requests are granted only while it stays safe.</div></div>`;
    } else {
      const lines = res.stuck.map((i) => {
        const short = N.map((r, j) => (res.need[i][j] > res.work[j] ? `${r} (needs ${res.need[i][j]}, has ${res.work[j]})` : null)).filter(Boolean);
        return `<li><b>P${i}</b>: Need [${res.need[i].join(', ')}] exceeds Work [${res.work.join(', ')}] on ${short.join(', ')}</li>`;
      }).join('');
      if (k > lastK) OS.sound.alarm();
      v.innerHTML = `<div class="card verdict-unsafe">
        <b><i class="fa-solid fa-triangle-exclamation"></i> UNSAFE STATE — possible deadlock</b>
        <div class="small mt-2">${res.sequence.length ? `Processes ${res.sequence.map((i) => 'P' + i).join(', ')} can finish, but then the algorithm gets stuck with Work = [${res.work.join(', ')}]:` : `No process can finish even its first step with Work = [${res.work.join(', ')}]:`}</div>
        <ul class="small mt-1" style="padding-left:18px;list-style:disc">${lines}</ul>
        <div class="small mt-2">An unsafe state is not yet a deadlock, but the OS can no longer guarantee that one will not happen. If these processes all request their remaining need, they wait for each other forever.</div></div>`;
    }
    lastK = k;
  }

  function renderReq() {
    $('#bkReqP').innerHTML = st.alloc.map((_, i) => `<option value="${i}">P${i}</option>`).join('');
    $('#bkReqV').innerHTML = names().map((r, j) => `<label class="field" style="width:70px"><span>${r}</span><input class="input cell" data-j="${j}" type="number" min="0" max="99" value="${j === 0 ? 1 : j === 2 ? 2 : 0}" inputmode="numeric" aria-label="Request ${r}"></label>`).join('');
    if (st.n > 1) $('#bkReqP').value = '1';
    $('#bkReqOut').innerHTML = '';
  }

  function submitRequest() {
    if (!validate()) return;
    const p = +$('#bkReqP').value;
    let req;
    try {
      req = $$('#bkReqV input').map((inp) => { inp.classList.remove('invalid'); return toInt(inp.value, { min: 0, max: 99, name: inp.getAttribute('aria-label') }); });
    } catch (e) { toast(e.message); return; }
    if (req.every((x) => x === 0)) { toast('The request vector is all zeros — nothing to request.', 'warn'); return; }
    const r = request(st.alloc, st.max, st.avail, p, req);
    const out = $('#bkReqOut');
    const head = `<div class="small mono">Request<sub>P${p}</sub> = [${req.join(', ')}] · Need<sub>P${p}</sub> = [${r.need.join(', ')}] · Available = [${st.avail.join(', ')}]</div>`;
    if (r.status === 'error') {
      out.innerHTML = head + `<div class="mt-2 card verdict-unsafe"><b><i class="fa-solid fa-ban"></i> Error — request exceeds maximum claim</b><div class="small mt-1">Step 1 fails: Request ≰ Need. P${p} declared it would never need more than its Max, so this request is rejected outright.</div></div>`;
    } else if (r.status === 'wait') {
      out.innerHTML = head + `<div class="mt-2 card" style="background:var(--wait-fill);color:var(--plum)"><b><i class="fa-solid fa-hourglass-half"></i> P${p} must wait</b><div class="small mt-1">Step 1 passes (Request ≤ Need) but step 2 fails: Request ≰ Available. The resources simply are not free yet.</div></div>`;
    } else if (r.status === 'unsafe') {
      out.innerHTML = head + `<div class="mt-2 card verdict-unsafe"><b><i class="fa-solid fa-triangle-exclamation"></i> Denied — granting it would leave the system UNSAFE</b><div class="small mt-1">Pretend allocation: Available → [${r.avail.join(', ')}]. The safety check then gets stuck${r.safety.sequence.length ? ` after <span class="mono">&lt;${r.safety.sequence.map((i) => 'P' + i).join(', ')}&gt;</span>` : ' immediately'}. The OS rolls back and P${p} waits.</div></div>`;
    } else {
      st.alloc = r.alloc; st.avail = r.avail;
      renderMatrix(); clearRun();
      out.innerHTML = head + `<div class="mt-2 card verdict-safe"><b><i class="fa-solid fa-circle-check"></i> Granted — the new state is safe</b><div class="small mt-1">Allocation and Available have been updated above. New safe sequence: <span class="mono" style="font-weight:700">&lt;${r.safety.sequence.map((i) => 'P' + i).join(', ')}&gt;</span>. Load a preset to start over.</div></div>`;
    }
  }

  function wire() {
    $('#bkSafe').onclick = () => { load('safe'); toast('Loaded safe-state preset (Silberschatz example).', 'info'); };
    $('#bkUnsafe').onclick = () => { load('unsafe'); toast('Loaded unsafe preset — Available reduced to [1, 1, 1].', 'info'); };
    $('#bkApply').onclick = () => OS.guard(() => {
      const n = toInt($('#bkN').value, { min: 1, max: 10, name: 'Number of processes' });
      const m = toInt($('#bkM').value, { min: 1, max: 5, name: 'Number of resource types' });
      resize(n, m);
    });
    $('#bkMat').addEventListener('input', (e) => {
      const inp = e.target.closest('input');
      if (!inp) return;
      const v = Number(inp.value);
      if (inp.value !== '' && Number.isInteger(v) && v >= 0 && v <= 99) { st[inp.dataset.m][+inp.dataset.i][+inp.dataset.j] = v; inp.classList.remove('invalid'); updateNeed(); if (res) clearRun(); }
      else inp.classList.add('invalid');
    });
    $('#bkAvail').addEventListener('input', (e) => {
      const inp = e.target.closest('input');
      const v = Number(inp.value);
      if (inp.value !== '' && Number.isInteger(v) && v >= 0 && v <= 99) { st.avail[+inp.dataset.j] = v; inp.classList.remove('invalid'); updateTotals(); if (res) clearRun(); }
      else inp.classList.add('invalid');
    });
    $('#bkRun').onclick = runSafety;
    $('#bkReq').onclick = submitRequest;
    player = new OS.Player({ max: 0, onStep: renderStep, baseMs: 900 });
    OS.wirePlayer('bkP', player, (i, m) => `check ${i} / ${m}`);
  }

  const DRAWER = {
    concept: `<p><b>Deadlock avoidance</b> lets processes declare their <b>maximum</b> demand up front. Before granting any request, the OS checks that the resulting state is <b>safe</b>: there exists an order (a <b>safe sequence</b>) in which every process can get its remaining need, finish, and release everything it holds.</p>
      <ul>
        <li><b>Safety algorithm:</b> set Work = Available. Repeatedly find an unfinished Pi with Need<sub>i</sub> ≤ Work; pretend it runs to completion (Work += Allocation<sub>i</sub>, Finish[i] = true). If every process finishes, the state is safe.</li>
        <li><b>Resource-request algorithm:</b> (1) if Request &gt; Need → error; (2) if Request &gt; Available → wait; (3) pretend to allocate and run the safety algorithm; grant only if safe, otherwise roll back.</li>
      </ul>
      <p class="mt-2">This simulator scans P0…Pn−1 and keeps going from the next process after each grant (wrapping around), which reproduces the textbook answer &lt;P1, P3, P4, P0, P2&gt; for the Silberschatz example. More than one safe sequence can exist; any one proves safety.</p>
      <p class="mt-2"><b>Safe ⇒ no deadlock. Unsafe ⇏ deadlock</b> — it only means deadlock has become possible.</p>`,
    formulas: `Need[i][j]  = Max[i][j] − Allocation[i][j]
Work        = Available;  Finish[i] = false
find i:  Finish[i] == false  AND  Need[i] ≤ Work
         Work = Work + Allocation[i];  Finish[i] = true
safe  ⇔  Finish[i] == true for all i`,
    complexity: `<p>Safety algorithm: <span class="mono">O(m · n²)</span> time for n processes and m resource types, <span class="mono">O(m · n)</span> space for the matrices. The request algorithm adds an <span class="mono">O(m)</span> check before running it.</p>`,
    pros: ['Guarantees the system never enters a deadlock', 'Allows more concurrency than prevention (no fixed ordering or all-at-once rule)', 'Gives an explicit, explainable safe order'],
    cons: ['Every process must declare its maximum need in advance', 'Number of processes and resources must be fixed', 'O(m·n²) on every request is too slow for general-purpose kernels', 'Conservative: refuses some requests that would actually be fine'],
    realWorld: `<p>General-purpose kernels such as <b>Linux</b> and <b>Windows</b> do <i>not</i> run the Banker's algorithm; they mostly ignore deadlock for user resources (the "ostrich" approach) and rely on lock ordering, timeouts and tools like Linux <b>lockdep</b>. Banker-style admission control appears in databases, real-time and embedded systems, and in resource managers that reserve capacity before admitting jobs (e.g. cluster schedulers).</p>`,
  };

  OS.register({
    id: 'deadlock', title: "Banker's Algorithm", icon: 'fa-building-columns',
    blurb: 'Editable matrices, an animated Need ≤ Work safety stepper and a resource-request tester.',
    init(el) { root = el; renderShell(); wire(); load('safe'); },
    reset() { load('safe'); },
    onHide() { player && player.pause(); },
  });
})();
