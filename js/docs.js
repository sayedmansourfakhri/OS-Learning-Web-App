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

  const PROPOSAL = `# OS-Learning Web App: An Interactive Visual Simulation Platform for Operating Systems Concepts

**Project Proposal (Deliverable D1)** · Bahria University, Islamabad E-8 Campus · Department of Computer Science
**Course:** Operating Systems Lab (CSL 320) · BS (CS)-5 (B) Morning · Fall 2026
**Instructor:** Sabira Feroz · **Date:** December 2026

| Group member | Enrollment number |
| --- | --- |
| Mansour Fakhri | 01-134251-109 |
| Usman Tariq | 01-134242-162 |

## 1. Problem Statement

Operating Systems concepts such as preemptive scheduling, semaphores, deadlock avoidance and page replacement are usually learned from static textbook tables. Students can memorize a Gantt chart or a safe sequence without seeing why each decision was made, and they rarely see a producer block on a full buffer or a page fault evict a victim. We will build **OS-Learning Web App**, a browser-based platform where students enter their own input and step through every scheduling decision, semaphore operation, safety check, page fault and disk seek, tick by tick, with the governing formulas beside each view. It runs fully in the browser, works offline and needs no installation.

## 2. OS Concepts Covered

| Area | Concepts and algorithms |
| --- | --- |
| CPU scheduling | FCFS, SJF, SRTF, Priority (non-preemptive and preemptive), Round Robin; animated Gantt chart; CT, TAT, WT, RT; comparison of all algorithms |
| Process synchronization | Bounded-buffer producer–consumer with a mutex and counting semaphores; dining philosophers with deadlock and a resource-hierarchy fix |
| Deadlock | Banker's safety algorithm, resource-request algorithm, Need matrix, animated Work vector |
| Memory management | First, Best and Worst Fit; internal and external fragmentation; FIFO, LRU and Optimal page replacement; Belady's anomaly |
| Disk scheduling | FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK with seek-path graph and total head movement |
| Modern kernel I/O | Blocking read() vs Linux io_uring submission/completion rings, SQPOLL, eBPF latency probe |

## 3. Planned Features

- **Seven interactive simulators** with play, pause, step back, step forward and speed control.
- **Step-by-step visuals:** process tokens moving Ready → CPU → Terminated, buffer slots, Need ≤ Work checks, frame tables with hits and faults, and a self-drawing seek path.
- **Simulated kernel shell** (\`ps\`, \`top\`, \`kill\`, \`meminfo\`, \`uname\`) bound to live simulator state.
- **Adaptive exam-prep quiz** that picks the next question from the student's weakest topic.
- **Input validation** with clear messages for negative values, a zero quantum, empty lists and out-of-range cylinders.
- **Automated tests** of every engine against published textbook answers, run with \`node tests/engine.test.js\`.

## 4. Tools

| Item | Choice |
| --- | --- |
| Languages | HTML5, CSS3 (Tailwind CSS 3.4), vanilla JavaScript (ES6+) |
| Environment | Any modern browser (Chrome, Edge, Firefox, Safari); runs offline, no build step |
| Testing | Node.js test suite with textbook cases and randomized property tests |
| Design | 2026 palette: Cloud Dancer, Transformative Teal, Electric Wasabi, Persimmon; light and dark modes |
| Version control | Git and GitHub: https://github.com/sayedmansourfakhri/OS-Learning-Web-App |

## 5. Work Split

| Member | Responsibilities | Share |
| --- | --- | --- |
| Mansour Fakhri | CPU scheduling engine and UI, memory management, disk scheduling, app shell, design system and animations | 50% |
| Usman Tariq | Synchronization lab, io_uring visualizer, Banker's algorithm, kernel shell, quiz, test suite | 50% |
| Both | Technical report, presentation slides, demo video and viva preparation | — |
`;

  const REPORT = `# OS-Learning Web App: An Interactive Visual Simulation Platform for Operating Systems Concepts

**Technical Report (Deliverable D3)** · Operating Systems Lab (CSL 320) · Bahria University, Islamabad E-8 Campus
**Group:** Mansour Fakhri (01-134251-109) · Usman Tariq (01-134242-162) · **Submitted to:** Sabira Feroz · December 2026
**Source code:** https://github.com/sayedmansourfakhri/OS-Learning-Web-App
**Demo video:** https://github.com/sayedmansourfakhri/OS-Learning-Web-App/blob/main/media/OS_WebApp_Demo_video.mp4

## Abstract

Operating Systems concepts such as preemptive scheduling, semaphores, deadlock avoidance and page replacement describe behaviour over time, yet they are usually taught with static tables. This project presents **OS-Learning Web App**, a browser-based platform of seven interactive simulators (CPU scheduling, process synchronization, Linux io_uring, Banker's deadlock avoidance, memory management, disk scheduling and a simulated kernel shell) plus an adaptive exam-preparation quiz. Students enter their own processes, matrices, reference strings and request queues, then step through every decision tick by tick with the governing formulas beside each view. Each algorithm is implemented as a pure engine that returns a complete state trace, which an animated renderer replays. The engines are verified by ${TEST_COUNT} automated checks against published textbook answers and randomized property tests, all of which pass. The application runs entirely on the client, needs no installation, works offline and adapts from phones to desktops.

## 1. Introduction and Problem Statement

Textbook figures freeze dynamic processes into a single frame. A Gantt chart shows where a process ran but not why it was preempted at that instant; a producer–consumer diagram cannot show a producer blocking on a full buffer and being woken by a consumer's \`signal()\`; the Banker's safe sequence is memorized without seeing how the Work vector evolves; and Belady's anomaly only becomes convincing when many frame counts can be tried quickly. Existing visualizers are usually single-topic, desktop-only or dated, and rarely connect classic algorithms to modern kernels.

OS-Learning Web App addresses this by turning each topic into an interactive, step-by-step simulation that runs on the student's own input, in any modern browser, without installation.

### 1.1 Objectives

1. Build step-through simulators (play, pause, step back, step forward, speed control) for CPU scheduling, synchronization, deadlock avoidance, memory management and disk scheduling.
2. Run every algorithm client-side in plain JavaScript, with no server, no build step and full offline support.
3. Verify each engine against published textbook answers with automated tests, and reject invalid input with clear messages.
4. Connect theory to modern kernels with an io_uring and eBPF visualizer and a simulated kernel shell.
5. Support self-assessment with an adaptive quiz that explains every answer option.

## 2. Background

### 2.1 CPU scheduling

The short-term scheduler selects a process from the ready queue each time the CPU becomes free or a preemption occurs. **FCFS** serves processes in arrival order and suffers from the convoy effect. **SJF** picks the shortest burst and minimizes average waiting time; its preemptive form, **SRTF**, preempts when a shorter job arrives. **Priority** scheduling (preemptive or not) can starve low-priority work. **Round Robin** gives each process a time quantum, trading throughput for response time. The metrics used are completion time (CT), turnaround time (TAT = CT − AT), waiting time (WT = TAT − BT) and response time (RT).

### 2.2 Process synchronization

When processes share data, a race condition occurs if the result depends on the order of execution. The **bounded-buffer producer–consumer** problem is solved with a mutex for mutual exclusion and two counting semaphores, \`empty\` and \`full\`. The **dining philosophers** problem shows how naive lock acquisition leads to circular wait; imposing a global ordering on the forks (resource hierarchy) prevents deadlock.

### 2.3 Deadlock and the Banker's algorithm

Deadlock requires mutual exclusion, hold-and-wait, no preemption and circular wait. The **Banker's algorithm** avoids deadlock by granting a request only if the resulting state is safe: there must be a sequence in which every process's remaining Need can be met from the available Work, after which it releases its allocation.

### 2.4 Memory management

Contiguous allocation places processes in holes using **First Fit**, **Best Fit** or **Worst Fit**, causing external fragmentation that compaction can remove. With paging, a page-replacement policy chooses a victim frame on a fault: **FIFO**, **LRU** or **Optimal**. FIFO can show **Belady's anomaly**, where adding frames increases faults.

### 2.5 Disk scheduling

Seek time dominates disk access. **FCFS**, **SSTF**, **SCAN**, **C-SCAN**, **LOOK** and **C-LOOK** order the request queue to reduce total head movement, with different fairness. On NVMe SSDs there is no seek, and the bottleneck moves to the software I/O path, which is what Linux **io_uring** addresses with shared submission and completion rings.

## 3. System Design

### 3.1 Architecture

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


### 3.2 Data structures

| Structure | Fields | Used by |
|---|---|---|
| Process | \`pid\`, \`at\` (arrival), \`bt\` (burst), \`pr\` (priority), \`rem\` (remaining), \`ct\`, \`tat\`, \`wt\`, \`rt\` | CPU scheduling, kernel shell |
| Trace step | tick, ready queue, running process, Gantt segments, event log | every simulator via \`Player\` |
| Banker state | \`allocation[n][m]\`, \`max[n][m]\`, \`need[n][m]\`, \`available[m]\`, \`work[m]\`, \`finish[n]\` | Banker's algorithm |
| Memory map | ordered list of blocks \`{start, size, owner}\`; holes are blocks with no owner | allocation, compaction |
| Frame table | \`frames[k]\` plus per-algorithm metadata (FIFO queue, LRU timestamps, next-use distance) | page replacement |
| Request queue | cylinder list, head position, direction, disk size | disk scheduling |
| Semaphore | integer value plus FIFO wait queue of blocked threads | producer–consumer, dining philosophers |
| Shared state \`OS.state\` | current process table, memory map, paging statistics | kernel shell |

### 3.3 Flowcharts and state diagrams

*Figure 1. Process state model used by the CPU module (New → Ready → Running → Terminated, with preemption back to Ready). (figure in the PDF report)*

*Figure 2. Bounded-buffer producer–consumer with mutex and counting semaphores. (figure in the PDF report)*

*Figure 3. Banker's safety algorithm flowchart. (figure in the PDF report)*

### 3.4 Interface design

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

## 4. Implementation

### 4.1 Key modules and algorithms

### 4.1.1 CPU scheduling

One tick-based simulator handles all six policies, so simultaneous arrivals and preemptions occur at exact integer ticks. At each tick it (1) admits arrivals, (2) checks preemption or quantum expiry, (3) dispatches, and (4) executes one time unit. Ties go to the earlier arrival, then the lower process number. Preemption happens only when the newcomer is *strictly* better. In Round Robin, processes arriving at the instant a quantum expires are queued before the preempted process. A hard guard (last arrival + Σ burst + 5 ticks) makes infinite loops impossible.

\`\`\`
TAT = CT − AT        WT = TAT − BT        RT = first dispatch − AT
CPU utilization = Σ BT / (last CT − first AT) × 100%
Throughput      = n / (last CT − first AT)
\`\`\`

### 4.1.2 Banker's algorithm

\`\`\`
Need[i][j] = Max[i][j] − Allocation[i][j]
Work = Available;  repeat: find i with Finish[i] = false and Need[i] ≤ Work
                   Work = Work + Allocation[i];  Finish[i] = true
safe ⇔ Finish[i] = true for every i
\`\`\`

The scan continues from the process after each grant and wraps around, which reproduces the textbook sequence ⟨P1, P3, P4, P0, P2⟩. The request algorithm checks Request ≤ Need (else error), Request ≤ Available (else wait), then tentatively allocates and runs the safety check.

### 4.1.3 Memory

\`\`\`
Internal fragmentation = Σ (allocated − requested)
External fragmentation = total free − largest hole
Hit ratio = hits / references
\`\`\`

FIFO evicts the earliest-loaded frame, LRU the least recently used page, and OPT the page whose next use is farthest away (never used = ∞). Ties go to the frame loaded earliest.

### 4.1.4 Disk

\`\`\`
Total head movement = Σ |cylinder(k) − cylinder(k−1)|
\`\`\`

SCAN and C-SCAN touch the disk edge; LOOK and C-LOOK turn at the last request. A setting controls whether the C-SCAN/C-LOOK return jump is counted, because textbooks differ.

### 4.1.5 Complexity summary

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


### 4.2 Browser APIs used

The web platform plays the role that system calls play in a native program. The application uses:

| API | Purpose |
|---|---|
| DOM and SVG | drawing Gantt charts, process tokens, matrices, frame tables and seek graphs |
| \`requestAnimationFrame\` | spring-physics navigation and FLIP animation of process tokens |
| CSS \`backdrop-filter\`, custom properties | frosted-glass cards and light/dark design tokens |
| Web Audio API | optional oscillator ticks for clock steps, page faults and deadlocks |
| \`location.hash\` / \`hashchange\` | routing between the seven modules |
| \`matchMedia('(prefers-reduced-motion)')\` | turning motion off for accessibility |
| \`window.print()\` with a print stylesheet | exporting the proposal and report to PDF |
| Node.js \`require\` / \`assert\` | running the same engines in the automated test suite |

### 4.3 Synchronization approach

JavaScript in the browser is single-threaded, so the concurrency lab **models** threads and semaphores deterministically rather than running real threads. Each semaphore is an integer plus a FIFO wait queue. A \`wait()\` on a zero semaphore moves the calling thread into the wait queue and marks it *blocked*; a \`signal()\` increments the value or wakes the thread at the head of the queue. Producer and consumer actions are interleaved by a scheduler step, so students can force a full buffer, an empty buffer or a race-free interleaving and watch blocking and wake-up happen. For the dining philosophers, the naive mode lets every philosopher take the left fork first, which produces circular wait that the module detects and highlights; the fixed mode orders forks by number (resource hierarchy), which removes circular wait. Because the model is deterministic, every run can be replayed and tested.

## 5. Testing and Results

### 5.1 Test cases

The suite (\`node tests/engine.test.js\`) loads the same engine code the browser uses. Result: **52 / 52 passing**.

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

### 5.2 Screenshots

*Figure 4. CPU scheduling studio: Gantt chart, process-token stage and per-process metrics. (figure in the PDF report)*

*Figure 5. Concurrency lab: dining philosophers with naive (deadlock) and resource-hierarchy modes. (figure in the PDF report)*

*Figure 6. Banker's algorithm: animated safety check and resource-request simulator. (figure in the PDF report)*

*Figure 7. Virtual memory: page-replacement frame table with hits, faults and Belady's anomaly demo. (figure in the PDF report)*

*Figure 8. Disk & NVMe I/O scheduling: request queue and self-drawing head-movement path. (figure in the PDF report)*

*Figure 9. Interactive kernel terminal bound to live simulator state. (figure in the PDF report)*

*Figure 10. Exam Prep Arena: adaptive quiz with an explanation for every option. (figure in the PDF report)*

### 5.3 Performance comparison

The engines were run on standard textbook workloads. The results below match the published answers checked by the test suite.

*Figure 11. Average waiting and turnaround time of the scheduling algorithms on the same workload. (figure in the PDF report)*

*Figure 12. Round Robin Gantt chart (time quantum 4). (figure in the PDF report)*

*Figure 13. Page faults of FIFO, LRU and Optimal against the number of frames. (figure in the PDF report)*

*Figure 14. Belady's anomaly: FIFO faults rise from 9 to 10 when frames increase from 3 to 4. (figure in the PDF report)*

*Figure 15. Head-movement paths of the disk scheduling algorithms. (figure in the PDF report)*

**Observations.** SJF and SRTF give the lowest average waiting time but can starve long jobs; Round Robin gives the best response time. Optimal replacement is a lower bound on faults and LRU comes closest to it, while FIFO exhibits Belady's anomaly. SSTF and LOOK minimize head movement, while C-SCAN and C-LOOK give more uniform waiting times.

## 6. Challenges, Limitations and Future Work

**Challenges.** Getting tie-breaking exactly right (simultaneous arrivals at the instant a Round Robin quantum expires) required tick-level simulation and dedicated tests. Animating persistent process tokens smoothly needed the FLIP technique. Keeping coloured text readable on glass over photographs required measured contrast ratios and darker "ink" variants of the accent colours. Modelling concurrency in a single-threaded language required a deterministic semaphore model.

**Limitations.** Scheduling is single-core and ignores context-switch cost and I/O bursts. The io_uring view is an illustrative cost model, not a benchmark. Contiguous allocation does not simulate paging hardware (TLB, multi-level page tables). The shell simulates commands rather than running a real kernel.

**Future work.**

- **WebAssembly RISC-V mini-kernel.** Compile a teaching kernel (for example xv6-riscv) and a RISC-V emulator to WebAssembly so students can run real system calls and watch the scheduler in the same visual language.
- **Collaborative classroom mode.** A shared session in which the instructor steps a simulation and every student's view follows, with live polls built from the quiz bank.
- **Multi-core and MLFQ scheduling**, real-time EDF and Rate-Monotonic schedulability tests.
- **TLB and multi-level page-table simulator** with effective-access-time calculation.
- **File-system module** (inodes, contiguous/linked/indexed allocation, journaling and crash recovery).

## 7. Conclusion

OS-Learning Web App turns the core topics of an Operating Systems course into interactive, step-by-step simulations that run in any browser without installation. Separating pure engines from animated renderers made it possible to verify every algorithm against textbook answers with ${TEST_COUNT} automated checks while giving students a clear view of each decision. The io_uring visualizer and the kernel shell connect classic theory to how current kernels work, and the adaptive quiz supports exam preparation. The project met all of its objectives.

## References

[1] A. Silberschatz, P. B. Galvin and G. Gagne, *Operating System Concepts*, 10th ed. Hoboken, NJ: Wiley, 2018.

[2] A. S. Tanenbaum and H. Bos, *Modern Operating Systems*, 4th ed. Boston: Pearson, 2015.

[3] W. Stallings, *Operating Systems: Internals and Design Principles*, 9th ed. Pearson, 2018.

[4] J. Axboe, "Efficient IO with io_uring," kernel.dk, 2019.

[5] L. A. Belady, R. A. Nelson and G. S. Shedler, "An anomaly in space-time characteristics of certain programs running in a paging machine," *Communications of the ACM*, vol. 12, no. 6, 1969.

[6] W3C, *Web Content Accessibility Guidelines (WCAG) 2.2*, 2023.

## Appendix A: User Manual

1. **Open the app.** Double-click \`index.html\` (Chrome, Edge, Firefox or Safari). No installation or internet connection is needed.
2. **Choose a module** from the top navigation: CPU Scheduling, Concurrency Lab, Banker's Algorithm, Virtual Memory, Disk & NVMe I/O, Kernel Terminal or Exam Prep Arena.
3. **Enter input** or load a preset (for example "Convoy Effect Trap" or "Belady's Anomaly Demo"). Invalid values are highlighted in red with a message.
4. **Run and step.** Press Run, then use Play/Pause, Step Back, Step Forward and the speed control to follow each decision.
5. **Use the shell.** Type \`help\` in the Kernel Terminal; try \`ps\`, \`top\`, \`kill P2\`, \`meminfo\`, \`neofetch\`.
6. **Practise.** In Exam Prep Arena, choose Adaptive, In order or Shuffled mode.
7. **Theme.** Use the top-bar buttons to switch light/dark mode and photographic/focus backgrounds.
8. **Run the tests.** With Node.js installed: \`make test\` (or \`node tests/engine.test.js\`), 52 checks.
9. **Source code:** https://github.com/sayedmansourfakhri/OS-Learning-Web-App
10. **Demo video (6 minutes):** https://github.com/sayedmansourfakhri/OS-Learning-Web-App/blob/main/media/OS_WebApp_Demo_video.mp4

## Appendix B: Contribution Table

| Member | Enrollment | Contribution | Share |
|---|---|---|---|
| Mansour Fakhri | 01-134251-109 | CPU scheduling engine and UI, memory management, disk scheduling, app shell, design system and animations | 50% |
| Usman Tariq | 01-134242-162 | Concurrency lab, io_uring visualizer, Banker's algorithm, kernel shell, adaptive quiz, test suite | 50% |
| Both | — | Technical report, presentation slides, demo video and viva preparation | — |
`;

  const DOCS = {
    proposal: { title: 'Project Proposal', icon: 'fa-file-signature', md: PROPOSAL, pdf: 'docs/OS_WebApp_Proposal.pdf' },
    report: { title: 'Technical Report', icon: 'fa-file-contract', md: REPORT, pdf: 'docs/OS_WebApp_Report.pdf' },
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
  let root, current = 'proposal', mode = 'pdf';

  function today() {
    return new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function render() {
    const d = DOCS[current];
    $$('#docTabs button').forEach((b) => b.classList.toggle('on', b.dataset.doc === current));
    $$('#docMode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    const toc = $('#docToc');
    if (mode === 'pdf') {
      toc.innerHTML = '';
      toc.style.display = 'none';
      $('#docPrintBtn').innerHTML = '<i class="fa-solid fa-up-right-from-square"></i> Open Final PDF';
      $('#docPrint').innerHTML = `<div class="doc-paper" style="padding:0;overflow:hidden">
        <iframe src="${d.pdf}#view=FitH" title="${d.title} (final PDF)" style="width:100%;height:85vh;border:0;display:block"></iframe>
      </div>
      <p class="page-sub mt-2">Showing the final submitted ${d.title} (<a href="${d.pdf}" target="_blank" rel="noopener">${d.pdf}</a>). If it does not appear, open it with the button above.</p>`;
      return;
    }
    toc.style.display = '';
    $('#docPrintBtn').innerHTML = '<i class="fa-solid fa-print"></i> Export / Print Official PDF';
    const html = renderMarkdown(d.md);
    toc.innerHTML = [...d.md.matchAll(/^## (.+)$/gm)].map((m) => `<a href="#${slug(m[1])}" data-toc="${slug(m[1])}">${m[1].replace(/\*/g, '')}</a>`).join('');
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
            <div class="seg" id="docMode" role="tablist"><button data-mode="pdf" role="tab"><i class="fa-solid fa-file-pdf"></i> Final PDF</button><button data-mode="web" role="tab"><i class="fa-solid fa-align-left"></i> Web text</button></div>
            <button class="btn btn-sm" id="docCopy"><i class="fa-brands fa-markdown"></i> Copy as Markdown</button>
            <button class="btn btn-sm btn-primary" id="docPrintBtn"><i class="fa-solid fa-print"></i> Export / Print Official PDF</button>
          </div>
        </div>
        <nav class="doc-toc scroll mt-3" id="docToc" aria-label="Sections"></nav>
      </div>
      <div class="mt-4" id="docPrint"></div>`;
    $('#docTabs').onclick = (e) => { const b = e.target.closest('[data-doc]'); if (b) { current = b.dataset.doc; render(); } };
    $('#docCopy').onclick = copyMd;
    $('#docPrintBtn').onclick = () => (mode === 'pdf' ? window.open(DOCS[current].pdf, '_blank') : printDoc());
    $('#docMode').onclick = (e) => { const b = e.target.closest('[data-mode]'); if (b) { mode = b.dataset.mode; render(); } };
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
