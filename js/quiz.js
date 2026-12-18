/* ==========================================================================
   OS-Learning Web App — quiz.js
   Module 6b: Exam-prep Quiz Arena — 18 high-yield OS MCQs with instant
   grading and an explanation for every option.
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';

  // a = index of the correct option; every option carries its own explanation
  const QUESTIONS = [
    { topic: 'Process States', q: 'A running process uses up its time quantum under Round Robin. Which state transition happens?', a: 1, o: [
      ['Running → Waiting', 'Waiting (blocked) is for a process that must wait for an event such as I/O completion. Quantum expiry is not such an event.'],
      ['Running → Ready', 'Correct. The timer interrupt preempts the process; it is still runnable, so it goes back to the ready queue.'],
      ['Ready → Running', 'That is the dispatch of the next process, not what happens to the one whose quantum expired.'],
      ['Running → Terminated', 'The process has not finished its burst; it is only preempted.'],
    ] },
    { topic: 'Process States', q: 'Which item is NOT stored in a Process Control Block (PCB)?', a: 2, o: [
      ['Program counter', 'The PC must be saved in the PCB so the process can resume at the right instruction after a context switch.'],
      ['CPU register values', 'Registers are saved into the PCB on every context switch.'],
      ['The source code of the program', 'Correct. The PCB holds bookkeeping (state, PC, registers, scheduling info, memory limits, open files), not the program\'s source code.'],
      ['List of open files', 'Open-file information (the file-descriptor table) is part of the process\'s PCB.'],
    ] },
    { topic: 'Threads', q: 'Which of these is shared by all threads of the same process?', a: 3, o: [
      ['The stack', 'Each thread has its own stack for its own function calls and local variables.'],
      ['The program counter', 'Each thread executes independently, so each has its own PC.'],
      ['CPU register set', 'Registers are per-thread context that is saved and restored when threads switch.'],
      ['Code section, global data and heap', 'Correct. Threads share the process\'s address space: code, globals, heap and open files. That sharing is why they need synchronization.'],
    ] },
    { topic: 'Threads', q: 'In the many-to-one threading model, what happens when one user thread makes a blocking system call?', a: 0, o: [
      ['The entire process blocks', 'Correct. All user threads map onto a single kernel thread; if it blocks, no other user thread can run.'],
      ['Only that thread blocks; others keep running', 'That describes the one-to-one model, where every user thread has its own kernel thread.'],
      ['The kernel creates a new kernel thread automatically', 'Many-to-one has exactly one kernel thread; the kernel does not know about the user threads.'],
      ['The call fails with an error', 'Blocking calls are allowed; they simply block the whole process.'],
    ] },
    { topic: 'Semaphores', q: 'A counting semaphore S starts at 3. Five processes call wait(S), then two call signal(S). What is the value of S (blocking semaphore, no negatives)?', a: 1, o: [
      ['−2', 'A blocking semaphore never goes negative; extra callers are queued instead. (A "negative counts waiters" variant would give 0 after the signals anyway.)'],
      ['0', 'Correct. Three waits succeed (S = 0) and two callers block. Each signal wakes one blocked process instead of incrementing S, so S stays 0.'],
      ['2', 'That would be true only if the two signals incremented S while nobody was waiting.'],
      ['5', 'S can never exceed its count of free permits here; 5 ignores the waits.'],
    ] },
    { topic: 'Semaphores', q: 'For a bounded buffer of size N, what are the correct initial values of mutex, empty and full?', a: 2, o: [
      ['mutex = 0, empty = 0, full = N', 'mutex = 0 would lock everyone out forever, and the buffer starts with no full slots.'],
      ['mutex = 1, empty = 0, full = N', 'Swapped: initially every slot is empty, so empty must be N and full must be 0.'],
      ['mutex = 1, empty = N, full = 0', 'Correct. The lock starts free, all N slots are empty and nothing is available to consume.'],
      ['mutex = N, empty = N, full = N', 'mutex is binary (1), and empty + full must equal N.'],
    ] },
    { topic: 'Semaphores', q: 'Which of these is NOT one of the three requirements for a correct critical-section solution?', a: 3, o: [
      ['Mutual exclusion', 'Required: at most one process in the critical section at a time.'],
      ['Progress', 'Required: if nobody is inside, the choice of who enters next cannot be postponed forever.'],
      ['Bounded waiting', 'Required: a limit on how many times others can enter before a waiting process gets its turn.'],
      ['Preemption', 'Correct. Preemption is a scheduling property, not a critical-section requirement. (Note: "no preemption" is a deadlock condition, a different list.)'],
    ] },
    { topic: 'Deadlocks', q: 'Numbering all resources and requiring processes to request them in increasing order prevents deadlock by breaking which condition?', a: 2, o: [
      ['Mutual exclusion', 'Resources are still used exclusively; ordering does not change that.'],
      ['Hold and wait', 'Processes may still hold one resource while requesting another.'],
      ['Circular wait', 'Correct. With a global order, a cycle P1 → P2 → … → P1 would need some process to request a lower-numbered resource, which is forbidden.'],
      ['No preemption', 'Resources are still not taken away by force.'],
    ] },
    { topic: 'Deadlocks', q: "In the Banker's algorithm, how is the Need matrix computed?", a: 0, o: [
      ['Need = Max − Allocation', 'Correct. Need is what a process may still request before reaching its declared maximum.'],
      ['Need = Available − Allocation', 'Available is system-wide; it has nothing to do with one process\'s remaining claim.'],
      ['Need = Max + Allocation', 'Adding would overstate the claim; the process already holds its allocation.'],
      ['Need = Allocation − Max', 'Reversed: this would be negative for every process still running.'],
    ] },
    { topic: 'Deadlocks', q: 'Which statement about an UNSAFE state is true?', a: 1, o: [
      ['An unsafe state is always a deadlock', 'Not necessarily. Processes may release resources or not request their full maximum, so deadlock might never happen.'],
      ['It may lead to deadlock, but is not necessarily deadlocked yet', 'Correct. Safe states are deadlock-free; unsafe states only mean the OS can no longer guarantee avoidance.'],
      ['It can never lead to deadlock', 'That describes a safe state.'],
      ['It means Available is all zeros', 'A state can be unsafe with free resources, and safe with zero available if some process can finish.'],
    ] },
    { topic: 'Paging', q: 'A system has 32-bit logical addresses and a 4 KB page size. How many entries does a single-level page table need?', a: 2, o: [
      ['2¹²', '12 bits is the offset inside a 4 KB page, not the number of pages.'],
      ['2³²', 'That is the number of bytes in the address space, not pages.'],
      ['2²⁰', 'Correct. 32 address bits − 12 offset bits = 20 bits of page number, so 2²⁰ ≈ 1 million entries.'],
      ['2¹⁶', 'That would correspond to a 64 KB page size (16 offset bits).'],
    ] },
    { topic: 'Paging', q: 'Pure paging completely eliminates which problem?', a: 0, o: [
      ['External fragmentation', 'Correct. Any free frame can hold any page, so free memory never needs to be contiguous.'],
      ['Internal fragmentation', 'Paging still wastes part of the last page of a process (on average half a page).'],
      ['Page faults', 'Page faults are part of demand paging, not eliminated by it.'],
      ['Thrashing', 'Thrashing is caused by too few frames per process, and paging is where it appears.'],
    ] },
    { topic: 'Paging', q: 'TLB lookup takes 20 ns, a memory access takes 100 ns and the TLB hit ratio is 80%. What is the effective access time (single-level page table)?', a: 1, o: [
      ['120 ns', 'That is the hit time only (20 + 100). It ignores the 20% of misses.'],
      ['140 ns', 'Correct. EAT = 0.8 × (20 + 100) + 0.2 × (20 + 100 + 100) = 96 + 44 = 140 ns.'],
      ['200 ns', 'That assumes every access needs the page-table lookup, ignoring the TLB.'],
      ['220 ns', 'That is the miss time only.'],
    ] },
    { topic: 'Virtual Memory', q: "Which page-replacement algorithm can suffer from Belady's anomaly?", a: 0, o: [
      ['FIFO', 'Correct. With FIFO, adding frames can increase page faults, e.g. 1,2,3,4,1,2,5,1,2,3,4,5 gives 9 faults with 3 frames and 10 with 4.'],
      ['LRU', 'LRU is a stack algorithm: the pages kept with n frames are always a subset of those kept with n + 1, so faults never increase.'],
      ['Optimal (OPT)', 'OPT is also a stack algorithm and is immune to the anomaly.'],
      ['None of these', 'FIFO does suffer from it.'],
    ] },
    { topic: 'Virtual Memory', q: 'What is thrashing?', a: 3, o: [
      ['The CPU switching between too many threads', 'That is context-switch overhead, a different problem.'],
      ['Disk head moving back and forth under FCFS', 'That is a disk-scheduling inefficiency, not thrashing.'],
      ['Running out of swap space', 'Running out of swap causes allocation failures or the OOM killer, not thrashing as such.'],
      ['Processes spending more time paging than executing', 'Correct. When processes have fewer frames than their working set, they fault constantly; CPU utilization collapses while the disk is saturated.'],
    ] },
    { topic: 'Virtual Memory', q: 'In demand paging, when is a page brought into memory?', a: 1, o: [
      ['When the process is created, all pages are loaded', 'That is pure swapping or eager loading, the opposite of demand paging.'],
      ['Only when it is first referenced (on a page fault)', 'Correct. The valid/invalid bit traps the first access, and the OS loads the page lazily.'],
      ['When the TLB is flushed', 'TLB flushes affect translation caching, not which pages are resident.'],
      ['At fixed intervals by the scheduler', 'Loading is driven by references, not by a timer.'],
    ] },
    { topic: 'CPU Scheduling', q: 'Which non-preemptive algorithm gives the minimum average waiting time for a given set of processes?', a: 2, o: [
      ['FCFS', 'FCFS can be far from optimal because of the convoy effect.'],
      ['Round Robin', 'RR is preemptive and optimizes response time and fairness, not waiting time.'],
      ['SJF', 'Correct. Running shorter jobs first provably minimizes average waiting time. Its preemptive version, SRTF, is optimal among preemptive policies.'],
      ['Priority scheduling', 'Priority optimizes importance, not waiting time, unless priority happens to equal burst length.'],
    ] },
    { topic: 'CPU Scheduling', q: 'What does Round Robin degenerate into when the time quantum is larger than every CPU burst?', a: 0, o: [
      ['FCFS', 'Correct. No process is ever preempted, so they simply run in arrival order.'],
      ['SJF', 'RR never looks at burst lengths.'],
      ['Priority scheduling', 'RR ignores priorities.'],
      ['SRTF', 'SRTF preempts based on remaining time, which RR never does.'],
    ] },
  ];

  /**
   * Adaptive picker (pure): choose the next unanswered question from the topic
   * where the learner is weakest. Weakness = wrong answers − right answers in
   * that topic (untouched topics score 0). Ties → fewest attempts, then the
   * lowest question index, so the order is deterministic and testable.
   * @param {Array} questions  QUESTIONS
   * @param {Map<number, number>} answers  question index → chosen option
   * @returns {number} next question index, or -1 when all are answered
   */
  function pickNext(questions, answers) {
    const stats = {};
    questions.forEach((q) => (stats[q.topic] = stats[q.topic] || { right: 0, wrong: 0 }));
    answers.forEach((choice, qi) => { const q = questions[qi]; stats[q.topic][choice === q.a ? 'right' : 'wrong']++; });
    let best = -1, bestKey = null;
    questions.forEach((q, qi) => {
      if (answers.has(qi)) return;
      const st = stats[q.topic];
      const key = [-(st.wrong - st.right), st.wrong + st.right, qi]; // lower is better
      if (!bestKey || key[0] < bestKey[0] || (key[0] === bestKey[0] && (key[1] < bestKey[1] || (key[1] === bestKey[1] && key[2] < bestKey[2])))) { best = qi; bestKey = key; }
    });
    return best;
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { QUESTIONS, pickNext }; return; }

  const { $, esc } = OS;
  const N = QUESTIONS.length;
  let root, order, idx, answers, adaptive = true, finished = false;

  function start(mode = 'adaptive') {
    adaptive = mode === 'adaptive';
    answers = new Map();
    finished = false;
    if (mode === 'shuffle') {
      order = QUESTIONS.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    } else if (mode === 'linear') order = QUESTIONS.map((_, i) => i);
    else order = [0]; // adaptive: the rest is chosen as you answer
    idx = 0;
    render();
  }

  function score() { let n = 0; answers.forEach((c, qi) => { if (c === QUESTIONS[qi].a) n++; }); return n; }

  function render() {
    if (finished) return renderSummary();
    const qi = order[idx], Q = QUESTIONS[qi], my = answers.has(qi) ? answers.get(qi) : null;
    const weak = adaptive && answers.size ? (() => {
      const st = {}; answers.forEach((c, i) => { const t = QUESTIONS[i].topic; st[t] = st[t] || [0, 0]; st[t][c === QUESTIONS[i].a ? 0 : 1]++; });
      return Object.entries(st).filter(([, [r, w]]) => w > r).map(([t]) => t);
    })() : [];
    $('#qzBox').innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="pill info">${esc(Q.topic)}</span>
        <span class="small muted mono">Q ${idx + 1} / ${N} · score ${score()} / ${answers.size}</span>
      </div>
      <div class="progress mt-3"><div style="width:${(answers.size / N) * 100}%"></div></div>
      ${adaptive ? `<p class="small mt-3" style="color:var(--primary)"><i class="fa-solid fa-wand-magic-sparkles"></i> Adaptive mode${weak.length ? ` — focusing on: <b>${weak.map(esc).join(', ')}</b>` : ' — questions are picked from your weakest topic'}</p>` : ''}
      <h3 class="mt-4" style="font-size:20px;line-height:1.4">${esc(Q.q)}</h3>
      <div class="grid gap-2 mt-4">
        ${Q.o.map(([t, why], i) => {
          const cls = my === null ? '' : i === Q.a ? 'right' : i === my ? 'wrong' : '';
          const showWhy = my !== null && (i === Q.a || i === my);
          return `<button class="opt ${cls}" data-o="${i}" ${my !== null ? 'disabled' : ''}>
            <span class="k">${'ABCD'[i]}</span>
            <span><span>${esc(t)}</span>${showWhy ? `<div class="explain">${i === Q.a ? '<b style="color:var(--run)">Why this is right:</b> ' : '<b style="color:var(--fault)">Why this is wrong:</b> '}${esc(why)}</div>` : ''}
            ${my !== null && !showWhy ? `<div class="explain" style="opacity:.75">${esc(why)}</div>` : ''}</span>
            ${cls === 'right' ? '<i class="fa-solid fa-circle-check ml-auto" style="color:var(--run)"></i>' : cls === 'wrong' ? '<i class="fa-solid fa-circle-xmark ml-auto" style="color:var(--fault)"></i>' : ''}
          </button>`;
        }).join('')}
      </div>
      <div class="btn-row mt-4 justify-between">
        <button class="btn" id="qzPrev" ${idx === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-left"></i> Previous</button>
        <button class="btn btn-primary" id="qzNext">${answers.size === N && idx === order.length - 1 ? 'Finish <i class="fa-solid fa-flag-checkered"></i>' : idx === order.length - 1 && order.length === N ? 'Finish <i class="fa-solid fa-flag-checkered"></i>' : 'Next <i class="fa-solid fa-arrow-right"></i>'}</button>
      </div>`;
  }

  function next() {
    if (idx + 1 < order.length) { idx++; return render(); }
    if (order.length < N) {
      const nxt = adaptive ? pickNext(QUESTIONS, answers) : order.length;
      const fallback = QUESTIONS.findIndex((_, i) => !order.includes(i));
      order.push(nxt >= 0 && !order.includes(nxt) ? nxt : fallback);
      idx++;
      return render();
    }
    finished = true;
    render();
  }

  function renderSummary() {
    const sc = score(), pct = Math.round((sc / N) * 100);
    const topics = {};
    QUESTIONS.forEach((q, qi) => {
      topics[q.topic] = topics[q.topic] || { ok: 0, n: 0 };
      topics[q.topic].n++;
      if (answers.get(qi) === q.a) topics[q.topic].ok++;
    });
    const skipped = N - answers.size;
    const grade = pct >= 85 ? ['Excellent — exam ready!', 'var(--run)'] : pct >= 65 ? ['Good — revise the weak topics below.', 'var(--primary)'] : pct >= 40 ? ['Keep going — use the simulators for your weak topics.', 'var(--wait)'] : ['Start with the How It Works drawers, then retry.', 'var(--fault)'];
    if (pct >= 65) OS.sound.ok();
    const reviewOrder = [...order, ...QUESTIONS.map((_, i) => i).filter((i) => !order.includes(i))];
    $('#qzBox').innerHTML = `
      <div class="text-center">
        <div class="small muted">Final score</div>
        <div class="mono" style="font-size:58px;font-weight:800;color:${grade[1]}">${sc} / ${N}</div>
        <div style="font-weight:700">${pct}% · ${grade[0]}</div>
        ${skipped ? `<div class="small faint mt-1">${skipped} unanswered</div>` : ''}
      </div>
      <div class="grid gap-2 mt-5">${Object.entries(topics).map(([t, v]) => `
        <div class="bar-row"><span class="small">${esc(t)}</span><div class="bar-track"><div class="bar-fill ${v.ok === v.n ? 'best' : ''}" style="width:${(v.ok / v.n) * 100}%"></div></div><span class="mono small" style="text-align:right">${v.ok}/${v.n}</span></div>`).join('')}</div>
      <div class="mt-5"><div class="small muted mb-2">Review</div><div class="grid gap-1">${reviewOrder.map((qi, i) => {
        const a = answers.has(qi) ? answers.get(qi) : null, ok = a === QUESTIONS[qi].a;
        return `<button class="btn btn-ghost" data-review="${qi}" style="justify-content:flex-start;white-space:normal;text-align:left;min-height:38px"><i class="fa-solid ${a === null ? 'fa-circle-minus' : ok ? 'fa-circle-check' : 'fa-circle-xmark'}" style="color:${a === null ? 'var(--ink-3)' : ok ? 'var(--run)' : 'var(--fault)'}"></i><span class="small" style="font-weight:500">${i + 1}. ${esc(QUESTIONS[qi].q)}</span></button>`;
      }).join('')}</div></div>
      <div class="btn-row mt-5 justify-center">
        <button class="btn btn-primary" data-mode="adaptive"><i class="fa-solid fa-wand-magic-sparkles"></i> Retry adaptive</button>
        <button class="btn" data-mode="linear"><i class="fa-solid fa-list-ol"></i> In order</button>
        <button class="btn" data-mode="shuffle"><i class="fa-solid fa-shuffle"></i> Shuffled</button>
      </div>`;
  }

  function shell() {
    root.innerHTML = `
      <span class="eyebrow"><i class="fa-solid fa-list-check"></i> Module 6</span>
      <h2 class="page-title mt-1">Exam Prep Arena</h2>
      <p class="page-sub">${N} high-yield questions on process states, threads, semaphores, deadlocks, paging, virtual memory and scheduling. Answers are graded instantly with a conceptual explanation. In adaptive mode the next question comes from your weakest topic.</p>
      <div class="btn-row mt-4"><span class="small muted">Mode:</span><div class="seg" id="qzMode"><button data-mode="adaptive" class="on">Adaptive</button><button data-mode="linear">In order</button><button data-mode="shuffle">Shuffled</button></div></div>
      <div class="card mt-4" style="max-width:880px" id="qzBox"></div>`;
    root.addEventListener('click', (e) => {
      const o = e.target.closest('[data-o]');
      if (o && !o.disabled) {
        const qi = order[idx], c = +o.dataset.o;
        answers.set(qi, c);
        (c === QUESTIONS[qi].a ? OS.sound.ok : OS.sound.fault)();
        return render();
      }
      if (e.target.closest('#qzPrev')) { finished = false; idx = Math.max(0, idx - 1); return render(); }
      if (e.target.closest('#qzNext')) return next();
      const m = e.target.closest('[data-mode]');
      if (m) { OS.$$('#qzMode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m.dataset.mode)); return start(m.dataset.mode); }
      const r = e.target.closest('[data-review]');
      if (r) {
        const qi = +r.dataset.review;
        if (!order.includes(qi)) order.push(qi);
        idx = order.indexOf(qi); finished = false; render();
      }
    });
  }

  OS.register({
    id: 'quiz', title: 'Exam Prep Arena', icon: 'fa-list-check',
    blurb: `${N} MCQs with instant explanations and an adaptive mode that targets your weakest topic.`,
    init(el) { root = el; shell(); start('adaptive'); },
    reset() { OS.$$('#qzMode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === 'adaptive')); start('adaptive'); },
  });
})();
