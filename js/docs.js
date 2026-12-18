/* ==========================================================================
   OS-Learning Web App v2 — docs.js
   Project Proposal & IEEE-style Technical Report Studio.
   Both documents are authored once in Markdown; the same source is rendered
   on screen, copied as Markdown and printed to PDF.
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';

  /** Number of automated checks in tests/engine.test.js (the test suite asserts this matches). */
  const TEST_COUNT = 52;

  const PROPOSAL = `# OS-Learning Web App: An Interactive Visual Simulation Platform for Modern Operating Systems Concepts

**Authors:** Mansour Fakhri & Usman Tariq
**Course:** Operating Systems — BSCS Semester 5
**Document:** Formal Project Proposal

---

## 1. Abstract

Operating Systems is taught largely through static diagrams and hand-worked tables, yet its core ideas — preemption, synchronization, deadlock and virtual memory — are about *behaviour over time*. This project proposes **OS-Learning Web App**, a browser-based platform that turns those ideas into interactive, step-by-step spatial simulations. Students enter their own processes, resource matrices, reference strings and request queues, then watch every scheduling decision, semaphore operation, safety check, page fault and disk seek unfold tick by tick, with the governing formulas beside each view. The platform runs entirely on the client, needs no installation or server, works offline, and adds modern kernel context such as Linux io_uring and eBPF so that classroom theory connects to how current kernels actually work.

## 2. Problem Statement

Textbook figures freeze dynamic processes into a single frame, which leaves several concepts hard to grasp:

- **Preemptive scheduling.** A Gantt chart shows *where* a process ran but not *why* it was preempted at that instant, or how the ready queue looked at each tick.
- **Concurrency.** Race conditions and blocking depend on interleavings. A static diagram cannot show a producer blocked on a full buffer being woken by a consumer's \`signal()\`.
- **Deadlock.** The Banker's safety algorithm is a sequence of comparisons (Need ≤ Work). Students often memorize the final safe sequence without understanding how Work evolves.
- **Virtual memory.** Page-replacement behaviour, and counter-intuitive effects such as Belady's anomaly, only become clear when many reference strings and frame counts can be tried quickly.

Existing visualizers are typically single-topic, desktop-only or dated, and rarely connect the classic algorithms to features of modern kernels.

## 3. Project Objectives

1. **Interactive visualization.** Build step-through simulators (play, pause, step back, step forward, speed control) for CPU scheduling, synchronization, deadlock avoidance, memory management and disk scheduling.
2. **Zero-latency browser execution.** Run every algorithm client-side in plain JavaScript, with no server round trips, no build step and full offline support.
3. **Correctness first.** Verify each engine against published textbook answers with automated tests, and reject invalid input with clear messages instead of producing NaN, negative times or infinite loops.
4. **Modern kernel parity.** Explain how real Linux and Windows kernels implement each concept, and add a spotlight on io_uring submission/completion rings and eBPF tracing.
5. **Assessment.** Provide an adaptive exam-preparation quiz with an explanation for every answer option.
6. **Accessible, responsive design.** Support phones (360 px), tablets (768 px) and desktops (1440 px+), keyboard focus, reduced-motion preferences and measured colour contrast.

## 4. Proposed System Architecture

The system is a **modular client-side simulation engine** beneath a **spatial glassmorphic UI layer**.

- **Simulation engines** — one pure, DOM-free module per topic (scheduling, deadlock, memory, disk, io_uring model, quiz picker). Each takes plain data and returns a full trace of states, so the same code is used by the UI and by the Node.js test suite.
- **Shared core** — validation, a reusable step **Player**, spring-physics and FLIP animation helpers, Web Audio haptics, toasts and a module registry.
- **Renderers** — each module turns an engine trace into DOM and SVG (Gantt chart, process-token stage, semaphore panels, matrices, frame tables, seek graphs).
- **Shell** — navigation with hash routing, theme and background modes, Reset All and the document studio.

\`\`\`
User input ─▶ validation ─▶ engine (pure) ─▶ trace[] ─▶ Player(step i) ─▶ DOM / SVG renderer
                                                    └──▶ Node.js tests (same engine)
\`\`\`

## 5. Scope & Core OS Modules

| Module | Scope |
|---|---|
| CPU Scheduling | FCFS, SJF, SRTF, Priority (non-preemptive and preemptive), Round Robin; animated Gantt chart and process-token stage; CT/TAT/WT/RT; comparison of all six |
| Concurrency & io_uring | Bounded-buffer Producer–Consumer with mutex and counting semaphores; Dining Philosophers (naive deadlock vs resource hierarchy); blocking syscalls vs io_uring SQ/CQ rings with an eBPF latency probe |
| Banker's Deadlock Avoidance | Editable Allocation, Max and Available; Need matrix; animated safety stepper; resource-request algorithm |
| Virtual Memory / Paging | First, Best and Worst Fit with internal and external fragmentation; FIFO, LRU and Optimal page replacement; Belady's anomaly |
| Disk I/O | FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK with a seek-path graph and total head movement; NVMe context |
| Interactive Kernel Shell | Simulated commands (ps, top, kill, meminfo, neofetch, uname) bound to live simulator state |

Out of scope: executing real kernel code, multi-core scheduling and file-system simulation (see Future Work in the technical report).

## 6. 2026 UI/UX Design & Technology Stack

- **Design tokens.** Pantone 2026 *Cloud Dancer* (#F4F3EF) canvas with #EAE7DF cards, *Transformative Teal* (#0F5C6E / #197B88) for structure and active states, *Persimmon* (#FF5C34) for preemptions, page faults and deadlocks, *Electric Wasabi* (#D8E63C) for execution, hits and safe states, and *Plum Noir* (#2B1924) for typography and the terminal. A dark *Obsidian Silicon* mode reuses the same accents.
- **Imagery.** Three hardware backgrounds (silicon wafer, fiber-optic pathways, circuit traces) are bundled locally in \`assets/\` and sit under frosted-glass cards (\`backdrop-filter: blur(18px)\`). A Focus toggle switches to a plain Cloud Dancer canvas.
- **Motion.** Spring-physics navigation pill, staggered entrance animations, magnetic 3D tilt, FLIP-animated process tokens and packets; all motion respects \`prefers-reduced-motion\`.
- **Audio haptics.** Optional Web Audio API oscillator ticks for clock steps, page faults and deadlocks — no audio files.
- **Stack.** Semantic HTML5, Tailwind CSS 3.4 (pre-built utility file), vanilla ES6+ JavaScript, Font Awesome icons, Inter, Space Grotesk and JetBrains Mono. No framework or build step is required to run.

## 7. Development Milestones & Expected Outcomes

| Phase | Weeks | Deliverables |
|---|---|---|
| 1. Foundations | 1–3 | Requirements, design tokens, app shell, validation and Player core, CPU scheduling engine with tests |
| 2. Core simulators | 4–7 | Synchronization lab, Banker's algorithm, memory allocation and page replacement, disk scheduling |
| 3. Modern extensions | 8–11 | io_uring/eBPF visualizer, kernel shell, adaptive quiz, motion and audio layer, responsive pass |
| 4. Verification & report | 12–14 | Full test suite, accessibility and cross-device checks, technical report, live demo |

**Expected outcomes**

- A working, offline-capable platform covering six OS topic areas plus assessment.
- Every algorithm verified against textbook answers by an automated test suite.
- **Planned evaluation of educational impact:** a short pre-test and post-test built from the quiz bank, given to volunteer classmates before and after one session with the simulators, comparing mean scores per topic. This measures learning gain directly instead of relying on opinion surveys.
`;

  const REPORT = `# Design, Algorithmic Implementation, and Verification of the OS-Learning Web App v2

**Authors:** Mansour Fakhri & Usman Tariq
**Course:** Operating Systems — BSCS Semester 5
**Document:** Technical & Engineering Report (IEEE style)

---

## 1. Executive Summary

OS-Learning Web App v2 is a client-side platform of seven interactive Operating Systems simulators, a simulated kernel shell, an adaptive quiz and this document studio. Each algorithm lives in a pure engine that produces a complete state trace; renderers replay that trace one step at a time with animation. The engines are verified by **${TEST_COUNT} automated checks** run with Node.js, including randomized property tests, and all of them pass. The interface implements a 2026 editorial spatial design (Cloud Dancer, Transformative Teal, Persimmon, Electric Wasabi, Plum Noir) with measured WCAG contrast, works offline, and adapts from 360 px phones to 1440 px+ desktops.

## 2. System Architecture & Modular File Structure

The application is a single page with no server component. Scripts load in a fixed order; each module registers itself with the core registry, and \`app.js\` boots them.

\`\`\`
index.html            shell: spatial nav, boot splash, bento home, footer, modals
css/styles.css        design tokens (light/dark), glass surfaces, motion, print stylesheet
css/tailwind.css      pre-built Tailwind 3.4 utilities
assets/               hero-silicon.jpg, cpu-fiber.jpg, memory-circuit.jpg
js/core.js            validation, Player, spring physics, tilt, FLIP, packets, Web Audio
js/scheduling.js      ENGINE simulate() + CPU studio UI
js/sync.js            Producer–Consumer + Dining Philosophers UI
js/iouring.js         ENGINE ioModel() + io_uring / eBPF visualizer
js/deadlock.js        ENGINE safety(), request() + Banker UI
js/memory.js          ENGINE allocate/free/compact, pageReplace() + UI
js/disk.js            ENGINE diskSchedule() + seek-path UI
js/terminal.js        simulated shell bound to OS.state
js/quiz.js            question bank + ENGINE pickNext() (adaptive)
js/docs.js            this studio: Markdown sources + renderer
js/app.js             routing, theme, background cinema, boot, home
tests/engine.test.js  ${TEST_COUNT} automated checks
\`\`\`

**Data flow.** User input → validation (\`OS.toInt\`, \`OS.toIntList\`) → pure engine → trace array → \`Player\` (index *i*) → renderer draws state *i* into DOM/SVG. A small shared state store (\`OS.state\`) holds the current process table, memory map and paging statistics so that the kernel shell can read them; \`kill P2\` in the shell calls back into the CPU module and removes that process.

**Animation layer.** Process tokens are persistent DOM nodes. On every tick the renderer measures them, moves them to their new lane (Not arrived, Ready, CPU, Terminated) and plays a FLIP transform with a spring-like curve. Navigation uses a critically tuned spring integrated with \`requestAnimationFrame\`.

## 3. Algorithmic Design & Complexity Analysis

### 3.1 CPU scheduling

One tick-based simulator handles all six policies, so simultaneous arrivals and preemptions occur at exact integer ticks. At each tick it (1) admits arrivals, (2) checks preemption or quantum expiry, (3) dispatches, and (4) executes one time unit. Ties go to the earlier arrival, then the lower process number. Preemption happens only when the newcomer is *strictly* better. In Round Robin, processes arriving at the instant a quantum expires are queued before the preempted process. A hard guard (last arrival + Σ burst + 5 ticks) makes infinite loops impossible.

\`\`\`
TAT = CT − AT        WT = TAT − BT        RT = first dispatch − AT
CPU utilization = Σ BT / (last CT − first AT) × 100%
Throughput      = n / (last CT − first AT)
\`\`\`

### 3.2 Banker's algorithm

\`\`\`
Need[i][j] = Max[i][j] − Allocation[i][j]
Work = Available;  repeat: find i with Finish[i] = false and Need[i] ≤ Work
                   Work = Work + Allocation[i];  Finish[i] = true
safe ⇔ Finish[i] = true for every i
\`\`\`

The scan continues from the process after each grant and wraps around, which reproduces the textbook sequence ⟨P1, P3, P4, P0, P2⟩. The request algorithm checks Request ≤ Need (else error), Request ≤ Available (else wait), then tentatively allocates and runs the safety check.

### 3.3 Memory

\`\`\`
Internal fragmentation = Σ (allocated − requested)
External fragmentation = total free − largest hole
Hit ratio = hits / references
\`\`\`

FIFO evicts the earliest-loaded frame, LRU the least recently used page, and OPT the page whose next use is farthest away (never used = ∞). Ties go to the frame loaded earliest.

### 3.4 Disk

\`\`\`
Total head movement = Σ |cylinder(k) − cylinder(k−1)|
\`\`\`

SCAN and C-SCAN touch the disk edge; LOOK and C-LOOK turn at the last request. A setting controls whether the C-SCAN/C-LOOK return jump is counted, because textbooks differ.

### 3.5 Complexity summary

| Algorithm | Implementation here | Time | Space | Note |
|---|---|---|---|---|
| FCFS, Round Robin | FIFO queue, tick loop | O(T + n) | O(T + n) | T = makespan |
| SJF, SRTF, Priority | linear scan per decision | O(T · n) | O(T + n) | a binary min-heap would give O(T log n) |
| Banker's safety | repeated scan | O(m · n²) | O(m · n) | m resource types |
| Resource request | checks + safety | O(m · n²) | O(m · n) | |
| First / Best / Worst Fit | scan of h holes | O(h) | O(h) | free + merge O(h) |
| FIFO page replacement | per-frame load time | O(r · f) | O(f) | r references, f frames |
| LRU page replacement | per-page last-use map | O(r · f) | O(f + p) | O(r) with hash map + linked list |
| Optimal (OPT) | forward search per fault | O(r² · f) worst | O(f) | needs future references |
| SSTF | nearest-pending scan | O(n²) | O(n) | |
| SCAN / C-SCAN / LOOK / C-LOOK | sort + sweep | O(n log n) | O(n) | |
| Adaptive quiz pick | topic statistics | O(q) | O(t) | q questions, t topics |

The table states the complexity of *this* implementation. The tick-based design trades asymptotic speed for a complete, replayable trace, which is the purpose of a teaching tool; inputs are bounded (12 processes, burst ≤ 50, 40 references, 50 disk requests) so every run finishes in milliseconds.

## 4. 2026 Spatial UI/UX Design Rationale

Contrast ratios were computed with the WCAG 2.1 relative-luminance formula. AA requires 4.5:1 for normal text and 3:1 for large text and UI components.

| Foreground | Background | Ratio | Use |
|---|---|---|---|
| Plum Noir #2B1924 | Cloud Dancer #F4F3EF | 14.92 : 1 | body text (AAA) |
| Transformative Teal #0F5C6E | Cloud Dancer #F4F3EF | 6.81 : 1 | headings, links, active states |
| White #FFFFFF | Teal #0F5C6E | 7.56 : 1 | active navigation pill |
| Plum Noir #2B1924 | Electric Wasabi #D8E63C | 12.08 : 1 | safe-sequence chips, hit cells |
| Plum Noir #2B1924 | Persimmon #FF5C34 | 5.39 : 1 | deadlock and fault banners |
| Persimmon #FF5C34 | Cloud Dancer #F4F3EF | 2.77 : 1 | **not used for text** — fills and icons only |
| Electric Wasabi #D8E63C | Cloud Dancer #F4F3EF | 1.24 : 1 | **not used for text** — fills only |
| Persimmon ink #B83A1C | Cloud Dancer #F4F3EF | 5.17 : 1 | fault text in light mode |
| Wasabi ink #5E6E10 | Cloud Dancer #F4F3EF | 5.09 : 1 | success text in light mode |
| Electric Wasabi #D8E63C | Obsidian #16100F | 13.72 : 1 | success text in dark mode |

**Rule adopted:** the two kinetic accents carry meaning through *fills* with Plum Noir text, never as thin text on the light canvas; darker "ink" variants are used where coloured text is needed. Every process colour in the Gantt chart carries white text at 5.6:1 or better.

**Glass and imagery.** Cards use 74–88% opaque Cloud Dancer (or Obsidian) glass with an 18 px backdrop blur over an 80% scrim, so text contrast is governed by the card colour, not by the photograph beneath. The three backgrounds are bundled in \`assets/\` (about 0.7 MB in total), so the app renders identically offline and inside sandboxed previews that block remote images.

**Motion and accessibility.** All transitions are disabled under \`prefers-reduced-motion\`; tilt effects only run with a fine pointer; every control has a visible focus ring; primary controls are at least 40 px tall (compact secondary buttons 34 px); inputs use 16 px text to prevent zoom on iOS; audio haptics are off by default.

## 5. Automated Testing & Edge-Case Verification Matrix

The suite (\`node tests/engine.test.js\`) loads the same engine code the browser uses. Result: **${TEST_COUNT} / ${TEST_COUNT} passing**.

| Area | What is verified | Checks |
|---|---|---|
| CPU scheduling | FCFS convoy (avg WT 17), RR q=4 (17/3), SRTF (6.5), SJF (7 and 7.75), Priority NP (8.2) and its order | 7 |
| Preemption & arrivals | exact segment order for preemptive priority; RR order and CT values with **simultaneous arrivals** at quantum expiry; idle gaps and utilization | 4 |
| Robustness | 1,200 randomized runs: busy time = Σ BT, no negative WT/RT, no NaN or ∞ | 1 |
| New workloads | AI inference, convoy and desktop presets run under all six policies with burst conservation | 1 |
| Banker's | Need matrix, safe sequence ⟨P1, P3, P4, P0, P2⟩, **unsafe/circular-wait** preset, granted / wait / unsafe / error requests | 7 |
| Memory allocation | First, Best and Worst Fit on textbook holes; internal fragmentation; merge on free; compaction | 6 |
| Page replacement | Silberschatz string: FIFO 15, LRU 12, OPT 9; **Belady's anomaly** (9 → 10 faults with 3 → 4 frames) | 4 |
| Disk scheduling | six totals for head 50; three Silberschatz cases; 3,600 randomized runs serve each request exactly once | 10 |
| io_uring model | syscall and context-switch counts, SQPOLL, queue-depth waves, latency buckets | 4 |
| Adaptive quiz | question bank integrity; picker targets the weakest topic and terminates | 3 |
| Document studio | Markdown renderer output and escaping; both documents name the authors and all required sections; this report's test count matches the suite | 5 |

**Input guards (verified in the browser):** a zero or negative time quantum, negative or zero burst times, non-integers, empty reference strings, frames outside 1–7 and disk cylinders outside the disk are all rejected with an inline message and a red field, and the simulation does not run.

## 6. Limitations & Future Work

**Limitations.** Scheduling is single-core and ignores context-switch cost and I/O bursts. The io_uring view is an illustrative cost model, not a benchmark. Contiguous allocation does not simulate paging hardware (TLB, multi-level page tables). The shell simulates commands rather than running a real kernel.

**Future work.**

- **WebAssembly RISC-V mini-kernel.** Compile a teaching kernel (for example xv6-riscv) and a RISC-V emulator to WebAssembly so students can run real system calls and watch the scheduler in the same visual language.
- **Collaborative classroom mode.** A shared session in which the instructor steps a simulation and every student's view follows, with live polls built from the quiz bank.
- **Multi-core and MLFQ scheduling**, real-time EDF and Rate-Monotonic schedulability tests.
- **TLB and multi-level page-table simulator** with effective-access-time calculation.
- **File-system module** (inodes, contiguous/linked/indexed allocation, journaling and crash recovery).
`;

  const DOCS = {
    proposal: { title: 'Project Proposal', icon: 'fa-file-signature', md: PROPOSAL },
    report: { title: 'Technical Report (IEEE)', icon: 'fa-file-contract', md: REPORT },
  };

  /* ---------------- Minimal, safe Markdown renderer ----------------
     Supports: #–### headings, paragraphs, **bold**, *italic*, `code`,
     fenced code blocks, - and 1. lists, | tables |, > quotes, ---.
     All text is HTML-escaped before inline formatting is applied. */
  const escHTML = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slug = (t) => t.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const inline = (t) => escHTML(t)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');

  function renderMarkdown(md) {
    const lines = md.replace(/\r/g, '').split('\n');
    const out = [];
    let i = 0;
    const para = [];
    const flush = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para.length = 0; } };
    while (i < lines.length) {
      const line = lines[i];
      if (/^```/.test(line)) {
        flush();
        const buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        out.push(`<pre><code>${escHTML(buf.join('\n'))}</code></pre>`); i++; continue;
      }
      const h = line.match(/^(#{1,3})\s+(.*)$/);
      if (h) { flush(); const lv = h[1].length, txt = inline(h[2]); out.push(`<h${lv} id="${slug(h[2])}">${txt}</h${lv}>`); i++; continue; }
      if (/^---\s*$/.test(line)) { flush(); out.push('<hr>'); i++; continue; }
      if (/^\|/.test(line)) {
        flush();
        const rows = [];
        while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
        const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const body = rows.slice(2).map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('');
        out.push(`<div class="doc-table"><table><thead><tr>${cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`);
        continue;
      }
      if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
        flush();
        const ordered = /^\s*\d+\./.test(line);
        const items = [];
        while (i < lines.length && (ordered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/).test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''));
        out.push(`<${ordered ? 'ol' : 'ul'}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`);
        continue;
      }
      if (/^>\s?/.test(line)) { flush(); out.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`); i++; continue; }
      if (line.trim() === '') { flush(); i++; continue; }
      para.push(line); i++;
    }
    flush();
    return out.join('\n');
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { DOCS, renderMarkdown, TEST_COUNT }; return; }

  /* ---------------- UI ---------------- */
  const { $, $$, toast } = OS;
  let root, current = 'proposal';

  function today() {
    return new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function render() {
    const d = DOCS[current];
    $$('#docTabs button').forEach((b) => b.classList.toggle('on', b.dataset.doc === current));
    const html = renderMarkdown(d.md);
    const toc = [...d.md.matchAll(/^## (.+)$/gm)].map((m) => `<a href="#${slug(m[1])}" data-toc="${slug(m[1])}">${m[1].replace(/\*/g, '')}</a>`).join('');
    $('#docToc').innerHTML = toc;
    $('#docPrint').innerHTML = `<article class="doc-paper">
      <div class="doc-head"><span>OS-Learning Web App · ${d.title}</span><span>Mansour Fakhri &amp; Usman Tariq · ${today()}</span></div>
      ${html}
    </article>`;
  }

  async function copyMd() {
    const md = DOCS[current].md;
    try {
      await navigator.clipboard.writeText(md);
      toast(`${DOCS[current].title} copied as Markdown (${md.length.toLocaleString()} characters).`, 'ok');
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = md; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      toast(ok ? `${DOCS[current].title} copied as Markdown.` : 'Copy was blocked by the browser. Select the text in the document and copy it manually.', ok ? 'ok' : 'warn', 5000);
    }
  }

  function printDoc() {
    let opened = false;
    const mark = () => (opened = true);
    window.addEventListener('beforeprint', mark, { once: true });
    try { window.print(); } catch (e) { opened = false; }
    setTimeout(() => {
      window.removeEventListener('beforeprint', mark);
      if (!opened) toast('This preview blocks printing. Open index.html directly in Chrome or Edge, then press Export / Print to save the PDF.', 'warn', 7000);
    }, 900);
  }

  function shell() {
    root.innerHTML = `
      <span class="eyebrow"><i class="fa-solid fa-file-lines"></i> Project Docs &amp; Report</span>
      <h2 class="page-title mt-1">Project Proposal &amp; Technical Report Studio</h2>
      <p class="page-sub">The formal deliverables for this project, written for submission. Switch documents, copy either one as Markdown, or print a clean white A4 PDF with author headers and page numbers.</p>
      <div class="card mt-5" style="position:sticky;top:118px;z-index:5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="seg" id="docTabs" role="tablist">${Object.entries(DOCS).map(([k, d]) => `<button data-doc="${k}" role="tab"><i class="fa-solid ${d.icon}"></i> ${d.title}</button>`).join('')}</div>
          <div class="btn-row">
            <button class="btn btn-sm" id="docCopy"><i class="fa-brands fa-markdown"></i> Copy as Markdown</button>
            <button class="btn btn-sm btn-primary" id="docPrintBtn"><i class="fa-solid fa-print"></i> Export / Print Official PDF</button>
          </div>
        </div>
        <nav class="doc-toc scroll mt-3" id="docToc" aria-label="Sections"></nav>
      </div>
      <div class="mt-4" id="docPrint"></div>`;
    $('#docTabs').onclick = (e) => { const b = e.target.closest('[data-doc]'); if (b) { current = b.dataset.doc; render(); } };
    $('#docCopy').onclick = copyMd;
    $('#docPrintBtn').onclick = printDoc;
    $('#docToc').addEventListener('click', (e) => {
      const a = e.target.closest('[data-toc]');
      if (!a) return;
      e.preventDefault();
      const el = document.getElementById(a.dataset.toc);
      el && el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    render();
  }

  OS.register({
    id: 'docs', title: 'Project Docs & Report', icon: 'fa-file-lines',
    blurb: 'Formal project proposal and IEEE-style technical report — copy as Markdown or print to PDF.',
    init(el) { root = el; shell(); },
    reset() { current = 'proposal'; render(); },
  });
})();
