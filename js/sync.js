/* ==========================================================================
   OS-Learning Web App — sync.js
   Module 2: Process Synchronization & Concurrency Lab
   Part A: Bounded-buffer Producer–Consumer with mutex + counting semaphores
   Part B: Dining Philosophers — naive (deadlock) vs resource hierarchy
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const { $, $$, esc, toInt, toast, sleep, randInt } = OS;

  let root;
  let gen = 0; // generation counter: bumping it cancels every pending async step

  /* ======================================================================
     PART A — Producer / Consumer
     Semaphores are real objects with a value and a FIFO wait queue:
       wait(S):   if S.v > 0 then S.v-- else block (enqueue)
       signal(S): if someone is blocked then wake the first one else S.v++
     ====================================================================== */
  let pc;
  const CS_MS = 750;

  function pcInit(N) {
    gen++;
    pc = {
      N, buf: Array(N).fill(null), in: 0, out: 0, item: 0,
      mutex: { v: 1, q: [], holder: null },
      empty: { v: N, q: [] },
      full: { v: 0, q: [] },
      actors: { P: { state: 'idle', busy: false, count: 0 }, C: { state: 'idle', busy: false, count: 0 } },
      auto: { P: false, C: false },
      rate: { P: 3, C: 2 },
      log: [],
      t0: performance.now(),
    };
  }

  function log(msg, cls = '') {
    const ts = ((performance.now() - pc.t0) / 1000).toFixed(1).padStart(5, ' ');
    pc.log.push({ ts, msg, cls });
    if (pc.log.length > 250) pc.log.shift();
    const box = $('#pcLog');
    if (!box) return;
    const d = document.createElement('div');
    d.innerHTML = `<span class="t">[${ts}s]</span> <span class="${cls}"></span>`;
    d.lastChild.textContent = msg;
    box.appendChild(d);
    while (box.children.length > 250) box.firstChild.remove();
    box.scrollTop = box.scrollHeight;
  }

  const REASON = {
    empty: 'buffer is FULL — no empty slot to fill',
    full: 'buffer is EMPTY — nothing to consume',
    mutex: 'the other thread holds the mutex (inside its critical section)',
  };

  function semWait(s, name, who) {
    if (s.v > 0) {
      s.v--;
      log(`${who}: wait(${name}) → ${name} = ${s.v}, proceeds`, 'ok');
      return Promise.resolve();
    }
    log(`${who}: wait(${name}) → BLOCKED because ${REASON[name]}`, 'blk');
    OS.sound.fault();
    return new Promise((res) => s.q.push({ who, res }));
  }
  function semSignal(s, name, who) {
    if (s.q.length) {
      const w = s.q.shift();
      log(`${who}: signal(${name}) → wakes up blocked ${w.who}`, 'inf');
      w.res();
    } else {
      s.v++;
      log(`${who}: signal(${name}) → ${name} = ${s.v}`, 'inf');
    }
  }

  /** One complete produce() or consume() call; returns false if that thread is already mid-call. */
  async function step(kind) {
    const g = gen;
    const isP = kind === 'P';
    const who = isP ? 'Producer' : 'Consumer';
    const A = pc.actors[kind];
    if (A.busy) return false;
    A.busy = true;
    A.state = isP ? 'wait(empty)' : 'wait(full)'; render();
    await semWait(isP ? pc.empty : pc.full, isP ? 'empty' : 'full', who);
    if (g !== gen) return true;
    A.state = 'wait(mutex)'; render();
    await semWait(pc.mutex, 'mutex', who);
    if (g !== gen) return true;
    pc.mutex.holder = who;
    A.state = 'critical section'; render();
    log(`${who} enters CRITICAL SECTION (mutex locked)`, 'ok');
    await sleep(CS_MS);
    if (g !== gen) return true;
    if (isP) {
      // animated data packet: producer → its buffer slot
      await OS.flyPacket($('#pcActors [data-step="P"]'), $('#pcBuf').children[pc.in], '#' + (pc.item + 1), { color: 'var(--wasabi)', ink: 'var(--plum)' });
      if (g !== gen) return true;
      const item = ++pc.item;
      pc.buf[pc.in] = item;
      log(`Producer inserts item #${item} into slot ${pc.in}`, 'ok');
      pc.in = (pc.in + 1) % pc.N;
    } else {
      const item = pc.buf[pc.out];
      OS.flyPacket($('#pcBuf').children[pc.out], $('#pcActors [data-step="C"]'), '#' + item, { color: 'var(--teal-2)', ink: '#fff' });
      pc.buf[pc.out] = null;
      log(`Consumer removes item #${item} from slot ${pc.out}`, 'ok');
      pc.out = (pc.out + 1) % pc.N;
    }
    pc.mutex.holder = null;
    semSignal(pc.mutex, 'mutex', who);
    semSignal(isP ? pc.full : pc.empty, isP ? 'full' : 'empty', who);
    A.count++;
    A.state = 'idle'; A.busy = false; render();
    return true;
  }

  async function autoLoop(kind) {
    const g = gen;
    while (pc.auto[kind] && g === gen) {
      const started = await step(kind);
      if (g !== gen) return;
      await sleep(started ? 2600 / pc.rate[kind] : 250);
    }
  }

  function setAuto(kind, on) {
    if (pc.auto[kind] === on) return;
    pc.auto[kind] = on;
    log(`${kind === 'P' ? 'Producer' : 'Consumer'} auto-run ${on ? 'ON' : 'OFF'}`, 'inf');
    render();
    if (on) autoLoop(kind);
  }

  function semCard(label, s, kind) {
    const locked = kind === 'mutex' && s.v === 0;
    const valColor = kind === 'mutex' ? (locked ? 'var(--fault)' : 'var(--run)') : 'var(--ink)';
    return `<div class="sem">
      <div class="small muted">${label}</div>
      <div class="v" style="color:${valColor}">${kind === 'mutex' ? (locked ? '<i class="fa-solid fa-lock"></i> 0' : '<i class="fa-solid fa-lock-open"></i> 1') : s.v}</div>
      <div class="small">${kind === 'mutex' ? (locked ? `<span class="pill fault">Locked${s.holder ? ' by ' + s.holder : ''}</span>` : '<span class="pill run">Unlocked</span>') : ''}</div>
      <div class="small faint mt-1">blocked: ${s.q.length ? s.q.map((w) => `<b style="color:var(--wait)">${w.who}</b>`).join(', ') : 'none'}</div>
    </div>`;
  }

  function actorCard(kind) {
    const A = pc.actors[kind];
    const name = kind === 'P' ? 'Producer' : 'Consumer';
    const blocked = A.state.startsWith('wait') && (kind === 'P' ? (A.state === 'wait(empty)' ? pc.empty.q.length : pc.mutex.q.some((w) => w.who === name)) : (A.state === 'wait(full)' ? pc.full.q.length : pc.mutex.q.some((w) => w.who === name)));
    const pill = A.state === 'idle' ? '<span class="pill">idle</span>'
      : A.state === 'critical section' ? '<span class="pill run"><span class="dot"></span> in critical section</span>'
      : blocked ? `<span class="pill wait"><i class="fa-solid fa-hand"></i> blocked on ${A.state}</span>` : `<span class="pill info">${A.state}</span>`;
    return `<div class="actor">
      <div class="flex items-center justify-between gap-2"><b><i class="fa-solid ${kind === 'P' ? 'fa-industry' : 'fa-cart-shopping'}" style="color:${kind === 'P' ? 'var(--primary)' : 'var(--run)'}"></i> ${name}</b>${pill}</div>
      <div class="small muted mono">${kind === 'P' ? 'produced' : 'consumed'}: ${A.count}</div>
      <div class="btn-row">
        <button class="btn btn-sm ${kind === 'P' ? 'btn-primary' : 'btn-run'}" data-step="${kind}" ${A.busy ? 'disabled' : ''}><i class="fa-solid fa-hand-pointer"></i> ${kind === 'P' ? 'Produce' : 'Consume'} once</button>
        <button class="btn btn-sm" data-auto="${kind}"><i class="fa-solid ${pc.auto[kind] ? 'fa-pause' : 'fa-repeat'}"></i> Auto ${pc.auto[kind] ? 'on' : 'off'}</button>
      </div>
      <label class="field"><span>Speed: ${pc.rate[kind]} (1 slow – 5 fast)</span><input type="range" min="1" max="5" value="${pc.rate[kind]}" data-rate="${kind}" aria-label="${name} speed"></label>
    </div>`;
  }

  function render() {
    if (!$('#pcBuf')) return;
    $('#pcBuf').innerHTML = pc.buf.map((v, i) => `<div class="slot ${v !== null ? 'full' : ''}">${v !== null ? '#' + v : '·'}
      <span class="ptr">${[i === pc.in ? 'in' : '', i === pc.out ? 'out' : ''].filter(Boolean).join('/')}</span></div>`).join('');
    $('#pcSems').innerHTML = semCard('Mutex lock', pc.mutex, 'mutex') + semCard('Empty semaphore', pc.empty, 'empty') + semCard('Full semaphore', pc.full, 'full');
    $('#pcActors').innerHTML = actorCard('P') + actorCard('C');
    $('#pcInv').textContent = `empty + full = ${pc.empty.v} + ${pc.full.v} = ${pc.empty.v + pc.full.v}  (≤ N = ${pc.N}; the gap is a thread mid-operation)`;
  }

  /* ======================================================================
     PART B — Dining Philosophers
     Philosopher i uses chopstick i (left) and (i+1) mod 5 (right).
     Naive: pick left then right  → circular wait possible.
     Hierarchy: pick the LOWER-numbered chopstick first → breaks circular wait
     (philosopher 4 reaches for chopstick 0 before chopstick 4).
     ====================================================================== */
  let dp, dpTimer = null;
  const N_PH = 5;

  function dpInit() {
    dpStop();
    dp = {
      mode: dp ? dp.mode : 'naive',
      ph: Array.from({ length: N_PH }, () => ({ state: 'thinking', timer: randInt(1, 4), holds: [], meals: 0, waitingFor: null })),
      ch: Array(N_PH).fill(null),
      deadlock: false, tick: 0, log: [],
    };
  }
  const order = (i) => {
    const l = i, r = (i + 1) % N_PH;
    return dp.mode === 'naive' ? [l, r] : [Math.min(l, r), Math.max(l, r)];
  };
  function dpLog(msg, cls = '') {
    dp.log.push({ msg: `t=${String(dp.tick).padStart(3, ' ')}  ${msg}`, cls });
    if (dp.log.length > 200) dp.log.shift();
  }

  function dpStep() {
    if (dp.deadlock) return;
    dp.tick++;
    dp.ph.forEach((p, i) => {
      if (p.state === 'thinking') {
        if (--p.timer <= 0) { p.state = 'hungry'; dpLog(`P${i} is hungry`, 'blk'); }
      } else if (p.state === 'hungry') {
        const [a, b] = order(i);
        const need = !p.holds.includes(a) ? a : b;
        if (dp.ch[need] === null) {
          dp.ch[need] = i; p.holds.push(need); p.waitingFor = null;
          dpLog(`P${i} picks up chopstick C${need}`, 'inf');
          if (p.holds.length === 2) { p.state = 'eating'; p.timer = randInt(2, 4); dpLog(`P${i} starts EATING`, 'ok'); }
        } else if (p.waitingFor !== need) {
          p.waitingFor = need;
          dpLog(`P${i} waits for C${need} (held by P${dp.ch[need]})`, 'blk');
        }
      } else if (p.state === 'eating') {
        if (--p.timer <= 0) {
          p.holds.forEach((c) => (dp.ch[c] = null));
          dpLog(`P${i} puts down C${p.holds.join(' & C')} and thinks`, '');
          p.holds = []; p.meals++; p.state = 'thinking'; p.timer = randInt(1, dp.mode === 'naive' ? 2 : 4);
        }
      }
    });
    // Deadlock detection: every philosopher holds exactly one chopstick and waits for another
    if (dp.ph.every((p) => p.state === 'hungry' && p.holds.length === 1 && p.waitingFor !== null)) {
      dp.deadlock = true;
      dpLog('DEADLOCK: circular wait P0→P1→P2→P3→P4→P0. Every philosopher holds one chopstick and waits forever.', 'bad');
      dpStop();
      OS.sound.alarm();
      toast('Deadlock detected — circular wait among all five philosophers.', 'error');
    }
    dpRender();
  }

  function dpStart() { if (dp.deadlock) return toast('System is deadlocked. Break the deadlock or reset first.', 'warn'); if (!dpTimer) dpTimer = setInterval(dpStep, 650); dpRender(); }
  function dpStop() { if (dpTimer) clearInterval(dpTimer); dpTimer = null; }

  function dpForceHungry() {
    if (dp.deadlock) return toast('Already deadlocked.', 'warn');
    dp.ph.forEach((p, i) => { if (p.state === 'thinking') { p.state = 'hungry'; p.timer = 0; } });
    dpLog('All thinking philosophers become hungry at the same instant', 'blk');
    dpRender();
  }

  function dpBreak() {
    if (!dp.deadlock) return toast('No deadlock to break right now.', 'info');
    const p = dp.ph[0];
    p.holds.forEach((c) => (dp.ch[c] = null));
    dpLog(`Recovery: preempt P0 — it releases C${p.holds.join(', C')} and goes back to thinking`, 'inf');
    p.holds = []; p.state = 'thinking'; p.timer = 3; p.waitingFor = null;
    dp.deadlock = false;
    dpRender();
  }

  function dpRender() {
    const svg = $('#dpSvg');
    if (!svg) return;
    const cx = 200, cy = 200;
    const col = (p) => (dp.deadlock ? 'var(--fault)' : p.state === 'eating' ? 'var(--run)' : p.state === 'hungry' ? 'var(--wait)' : 'var(--ink-3)');
    const ang = (deg) => (deg * Math.PI) / 180;
    let s = `<circle cx="${cx}" cy="${cy}" r="92" fill="var(--card-2)" stroke="var(--line-2)" stroke-width="2"/>
      <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--ink-2)">${dp.deadlock ? 'DEADLOCK' : 'Table'}</text>
      <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="11" fill="var(--ink-3)">${dp.mode === 'naive' ? 'naive: left → right' : 'hierarchy: low → high'}</text>`;
    dp.ch.forEach((h, j) => {
      let a = -90 + j * 72 - 36;
      if (h !== null) a += h === j ? 16 : -16; // lean toward the holder
      const r1 = 58, r2 = 112;
      const x1 = cx + r1 * Math.cos(ang(a)), y1 = cy + r1 * Math.sin(ang(a));
      const x2 = cx + r2 * Math.cos(ang(a)), y2 = cy + r2 * Math.sin(ang(a));
      const c = h === null ? 'var(--ink-2)' : col(dp.ph[h]);
      const lx = cx + 128 * Math.cos(ang(-90 + j * 72 - 36)), ly = cy + 128 * Math.sin(ang(-90 + j * 72 - 36));
      s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="7" stroke-linecap="round"><title>Chopstick C${j}${h !== null ? ' held by P' + h : ' (free)'}</title></line>
        <text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--ink-3)" font-family="JetBrains Mono, monospace">C${j}</text>`;
    });
    dp.ph.forEach((p, i) => {
      const a = ang(-90 + i * 72);
      const x = cx + 160 * Math.cos(a), y = cy + 160 * Math.sin(a);
      s += `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="31" fill="${col(p)}" opacity="0.18"/>
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="31" fill="none" stroke="${col(p)}" stroke-width="3"/>
        <text x="${x.toFixed(1)}" y="${(y - 2).toFixed(1)}" text-anchor="middle" font-size="15" font-weight="800" fill="var(--ink)" font-family="JetBrains Mono, monospace">P${i}</text>
        <text x="${x.toFixed(1)}" y="${(y + 14).toFixed(1)}" text-anchor="middle" font-size="10" fill="var(--ink-2)">${dp.deadlock ? 'stuck' : p.state}</text>
        <title>P${i}: ${p.state}, meals ${p.meals}</title></g>`;
    });
    svg.innerHTML = s;
    $('#dpTable').innerHTML = dp.ph.map((p, i) => `<tr><td>P${i}</td>
      <td><span class="pill ${dp.deadlock ? 'fault' : p.state === 'eating' ? 'run' : p.state === 'hungry' ? 'wait' : ''}">${dp.deadlock ? 'deadlocked' : p.state}</span></td>
      <td>${p.holds.length ? p.holds.map((c) => 'C' + c).join(', ') : '—'}</td><td>${order(i).map((c) => 'C' + c).join(' → ')}</td><td>${p.meals}</td></tr>`).join('');
    const lb = $('#dpLog');
    lb.innerHTML = dp.log.slice(-120).map((l) => `<div class="${l.cls}">${esc(l.msg)}</div>`).join('');
    lb.scrollTop = lb.scrollHeight;
    $('#dpRun').innerHTML = dpTimer ? '<i class="fa-solid fa-pause"></i> Pause' : '<i class="fa-solid fa-play"></i> Run';
    $('#dpStatus').innerHTML = dp.deadlock
      ? '<span class="pill fault"><i class="fa-solid fa-skull-crossbones"></i> Deadlock — circular wait</span>'
      : `<span class="pill run"><span class="dot"></span> ${dpTimer ? 'Running' : 'Paused'} · tick ${dp.tick}</span>`;
    $$('#dpMode button').forEach((b) => b.classList.toggle('on', b.dataset.m === dp.mode));
  }

  /* ======================================================================
     Shell
     ====================================================================== */
  function renderShell() {
    root.innerHTML = `
      <span class="eyebrow"><i class="fa-solid fa-people-arrows"></i> Module 2</span>
      <h2 class="page-title mt-1">Concurrency, Synchronization &amp; io_uring / eBPF Lab</h2>
      <p class="page-sub">Two classic problems with live semaphores and data packets you can watch slide into the buffer, plus a 2026 spotlight on how modern Linux avoids syscall and context-switch overhead.</p>

      <div class="card mt-5">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="card-title"><i class="fa-solid fa-boxes-stacked"></i> Producer–Consumer (bounded buffer)</div>
          <div class="btn-row">
            <label class="field" style="width:130px"><span>Buffer size (3–10)</span><input class="input" id="pcN" type="number" min="3" max="10" value="5" inputmode="numeric"></label>
            <button class="btn btn-sm" id="pcApply" style="align-self:flex-end"><i class="fa-solid fa-check"></i> Apply</button>
            <button class="btn btn-sm btn-danger" id="pcReset" style="align-self:flex-end"><i class="fa-solid fa-rotate-left"></i> Reset</button>
          </div>
        </div>
        <div class="grid gap-4 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));">
          <div>
            <div class="small muted mb-2">Shared buffer (circular)</div>
            <div class="buffer" id="pcBuf" style="padding-bottom:20px"></div>
            <div class="grid gap-2 mt-3" style="grid-template-columns: repeat(3, minmax(0,1fr));" id="pcSems"></div>
            <p class="small faint mono mt-2" id="pcInv"></p>
          </div>
          <div class="grid gap-3" id="pcActors"></div>
        </div>
        <div class="flex items-center justify-between mt-4 mb-2 gap-2"><div class="small muted"><i class="fa-solid fa-terminal"></i> Execution log</div><button class="btn btn-sm btn-ghost" id="pcClear">Clear log</button></div>
        <div class="log" id="pcLog" aria-live="off"></div>
        <details class="mt-3"><summary class="small muted" style="cursor:pointer">Show the pseudocode being executed</summary>
<pre class="formula mt-2">semaphore mutex = 1, empty = N, full = 0;

producer() {                    consumer() {
  item = produce_item();          wait(full);    // block if buffer empty
  wait(empty);  // block if full  wait(mutex);   // enter critical section
  wait(mutex);  // enter CS         item = buffer[out]; out = (out+1) % N;
    buffer[in] = item;            signal(mutex);
    in = (in+1) % N;              signal(empty); // one more free slot
  signal(mutex);                  consume_item(item);
  signal(full); // one more item }
}</pre></details>
      </div>

      <div class="card mt-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="card-title"><i class="fa-solid fa-utensils"></i> Dining Philosophers</div>
          <div class="seg" id="dpMode" role="group" aria-label="Strategy">
            <button data-m="naive">Naive (can deadlock)</button>
            <button data-m="ordered">Resource hierarchy (deadlock-free)</button>
          </div>
        </div>
        <div class="grid gap-4 mt-4" style="grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));">
          <div>
            <svg class="dp-svg" id="dpSvg" viewBox="0 0 400 400" role="img" aria-label="Five philosophers around a table with five chopsticks"></svg>
            <div class="flex flex-wrap gap-3 justify-center small mt-2">
              <span><span class="dot" style="color:var(--ink-3)"></span> thinking</span>
              <span><span class="dot" style="color:var(--wait)"></span> hungry / waiting</span>
              <span><span class="dot" style="color:var(--run)"></span> eating</span>
              <span><span class="dot" style="color:var(--fault)"></span> deadlocked</span>
            </div>
          </div>
          <div>
            <div class="btn-row">
              <button class="btn btn-primary btn-sm" id="dpRun"><i class="fa-solid fa-play"></i> Run</button>
              <button class="btn btn-sm" id="dpStepBtn"><i class="fa-solid fa-forward-step"></i> Step</button>
              <button class="btn btn-sm" id="dpHungry"><i class="fa-solid fa-bolt"></i> Everyone hungry now</button>
              <button class="btn btn-sm" id="dpBreak"><i class="fa-solid fa-unlock"></i> Break deadlock</button>
              <button class="btn btn-sm btn-danger" id="dpReset"><i class="fa-solid fa-rotate-left"></i> Reset</button>
            </div>
            <div class="mt-3" id="dpStatus"></div>
            <p class="small muted mt-2">Tip: in <b>Naive</b> mode press <b>Everyone hungry now</b>, then <b>Step</b> twice — every philosopher grabs the left chopstick and then waits forever for the right one. Switch to <b>Resource hierarchy</b> and repeat: P4 reaches for C0 first, so the cycle can never close.</p>
            <div class="scroll mt-3"><table class="tbl"><thead><tr><th>Phil.</th><th>State</th><th>Holding</th><th>Pick order</th><th>Meals</th></tr></thead><tbody id="dpTable"></tbody></table></div>
            <div class="log mt-3" id="dpLog" style="height:150px"></div>
          </div>
        </div>
      </div>

      <div class="mt-4" id="ioLab"></div>
      <div class="mt-4">${OS.drawer('Synchronization', DRAWER)}</div>`;
  }

  function wire() {
    $('#pcApply').onclick = () => OS.guard(() => {
      const n = toInt($('#pcN').value, { min: 3, max: 10, name: 'Buffer size' });
      $('#pcN').classList.remove('invalid');
      pcInit(n); $('#pcLog').innerHTML = ''; log(`Buffer reset with N = ${n} slots (empty = ${n}, full = 0, mutex = 1)`, 'inf'); render();
    }, $('#pcN'));
    $('#pcReset').onclick = () => { pcInit(pc.N); $('#pcLog').innerHTML = ''; log(`Reset: empty = ${pc.N}, full = 0, mutex = 1`, 'inf'); render(); };
    $('#pcClear').onclick = () => { $('#pcLog').innerHTML = ''; };
    $('#pcActors').addEventListener('click', (e) => {
      const s = e.target.closest('[data-step]'), a = e.target.closest('[data-auto]');
      if (s) step(s.dataset.step);
      if (a) setAuto(a.dataset.auto, !pc.auto[a.dataset.auto]);
    });
    $('#pcActors').addEventListener('input', (e) => {
      const r = e.target.closest('[data-rate]');
      if (r) { pc.rate[r.dataset.rate] = +r.value; r.previousElementSibling.textContent = `Speed: ${r.value} (1 slow – 5 fast)`; }
    });

    $('#dpMode').onclick = (e) => {
      const b = e.target.closest('button[data-m]');
      if (!b) return;
      dp.mode = b.dataset.m; dpInit(); dpLog(`Strategy: ${dp.mode === 'naive' ? 'naive (left then right)' : 'resource hierarchy (lower-numbered chopstick first)'}`, 'inf'); dpRender();
    };
    $('#dpRun').onclick = () => { dpTimer ? dpStop() : dpStart(); dpRender(); };
    $('#dpStepBtn').onclick = () => { dpStop(); dp.deadlock ? toast('Deadlocked — nobody can move.', 'warn') : dpStep(); dpRender(); };
    $('#dpHungry').onclick = dpForceHungry;
    $('#dpBreak').onclick = dpBreak;
    $('#dpReset').onclick = () => { dpInit(); dpLog('Reset — all philosophers thinking', 'inf'); dpRender(); };
  }

  const DRAWER = {
    concept: `<p>When threads share data, the order in which their instructions interleave can corrupt it — a <b>race condition</b>. The code that touches shared data is the <b>critical section</b>; a correct solution must give <b>mutual exclusion</b>, <b>progress</b> and <b>bounded waiting</b>.</p>
      <p class="mt-2">A <b>semaphore</b> is an integer with two atomic operations. <span class="mono">wait()</span> (P) decrements it or blocks the caller; <span class="mono">signal()</span> (V) wakes one blocked thread or increments it. A <b>mutex</b> is a binary semaphore used as a lock. In the bounded buffer, <span class="mono">empty</span> counts free slots, <span class="mono">full</span> counts filled slots, and <span class="mono">mutex</span> protects the buffer pointers.</p>
      <p class="mt-2"><b>Why the order matters:</b> if a producer did <span class="mono">wait(mutex)</span> <i>before</i> <span class="mono">wait(empty)</span> on a full buffer, it would sleep while holding the lock and the consumer could never get in — a deadlock.</p>
      <p class="mt-2"><b>Dining Philosophers.</b> Deadlock needs all four <b>Coffman conditions</b>: mutual exclusion, hold-and-wait, no preemption and <b>circular wait</b>. The naive "left then right" order allows a cycle. The <b>resource-hierarchy</b> fix numbers the chopsticks and always takes the lower number first, so a cycle of waits is impossible. Other fixes: allow at most 4 philosophers at the table, an asymmetric odd/even rule, or pick up both chopsticks atomically (a monitor).</p>`,
    formulas: `wait(S):   while S <= 0 → block;   S = S − 1
signal(S): S = S + 1;  wake one blocked thread (if any)

Bounded buffer invariant:  empty + full = N   (between operations)
Resource hierarchy:        philosopher i takes min(i, (i+1) mod 5) first`,
    complexity: `<p><span class="mono">wait</span>/<span class="mono">signal</span> are <span class="mono">O(1)</span>; a blocking semaphore keeps an <span class="mono">O(k)</span> queue of k sleeping threads instead of busy-waiting. Deadlock detection over a wait-for graph is <span class="mono">O(V + E)</span>.</p>`,
    pros: ['Semaphores solve both mutual exclusion and ordering (counting)', 'Blocking semaphores waste no CPU on spinning', 'Resource ordering is simple and provably deadlock-free'],
    cons: ['Easy to misuse: a swapped wait() order deadlocks silently', 'Forgetting signal() leaks a permit forever', 'Priority inversion can occur (fixed with priority inheritance)'],
    realWorld: `<p><b>Linux</b>: <span class="mono">pthread_mutex_t</span>, <span class="mono">sem_t</span> (POSIX semaphores), futexes in user space, and spinlocks/<span class="mono">struct mutex</span> in the kernel. The kernel's <b>lockdep</b> tool checks lock ordering at run time to catch potential deadlocks. <b>Windows</b>: <span class="mono">CRITICAL_SECTION</span>, <span class="mono">SRWLOCK</span>, <span class="mono">CreateSemaphore</span> and <span class="mono">WaitForSingleObject</span>.</p>`,
  };

  OS.register({
    id: 'sync', title: 'Concurrency Lab', icon: 'fa-people-arrows',
    blurb: 'Producer–Consumer packets, Dining Philosophers deadlock vs fix, and an io_uring / eBPF visualizer.',
    init(el) {
      root = el; renderShell();
      pcInit(5); dpInit(); wire();
      log('Ready. empty = 5, full = 0, mutex = 1. Click Produce or turn on Auto.', 'inf');
      dpLog('All philosophers are thinking. Press Run.', 'inf');
      render(); dpRender();
      if (OS.iouring) OS.iouring.mount($('#ioLab'));
    },
    reset() { pcInit(5); $('#pcN').value = 5; $('#pcLog').innerHTML = ''; log('Reset.', 'inf'); render(); dp.mode = 'naive'; dpInit(); dpRender(); if (OS.iouring) OS.iouring.reset(); },
    onHide() { if (OS.iouring) OS.iouring.stop(); if (pc) { pc.auto.P = false; pc.auto.C = false; render(); } dpStop(); if (dp) dpRender(); },
  });
})();
