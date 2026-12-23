# OS-Learning Web App v2

**Engineered by Mansour Fakhri & Usman Tariq** · Operating Systems · BSCS Semester 5

**Repository:** https://github.com/sayedmansourfakhri/OS-Learning-Web-App  
**Demo video (6 min):** [media/OS_WebApp_Demo_video.mp4](media/OS_WebApp_Demo_video.mp4)  
**Course:** Operating Systems Lab (CSL 320) · Bahria University Islamabad · Instructor: Sabira Feroz  
**Group:** Mansour Fakhri (01-134251-109) · Usman Tariq (01-134242-162)

A 2026 "editorial spatial" redesign of the OS-Learning Web App: seven interactive Operating Systems simulators, a kernel shell, an adaptive exam-prep quiz and a built-in Project Proposal & IEEE-style Technical Report studio.


## Screenshots

![OS-Learning Web App](media/screenshots/1_cover.jpg)

| CPU scheduling | Dining philosophers deadlock |
|---|---|
| ![CPU scheduling](media/screenshots/2_cpu_scheduling.jpg) | ![Deadlock](media/screenshots/4_dining_philosophers_deadlock.jpg) |
| **Banker's algorithm** | **Belady's anomaly** |
| ![Banker's algorithm](media/screenshots/5_bankers_algorithm.jpg) | ![Belady's anomaly](media/screenshots/6_beladys_anomaly.jpg) |

More in [`media/screenshots`](media/screenshots).

## Run it

Open `index.html` in Chrome, Edge, Firefox or Safari. No install or build step. Everything works offline, including the icons and background images (only the Google Fonts fall back to system fonts when offline).

To save the proposal or report as a PDF: open the **Project Docs & Report** tab, pick a document and press **Export / Print Official PDF**, then choose "Save as PDF". The print stylesheet gives white A4 pages with an author header and "Page X of Y" footers.

## What's new in v2

- **Design system:** Cloud Dancer #F4F3EF canvas, Transformative Teal #0F5C6E/#197B88, Persimmon #FF5C34, Electric Wasabi #D8E63C/#849B18 and Plum Noir #2B1924, with an Obsidian Silicon dark mode. Contrast ratios are measured and listed in the technical report.
- **Backgrounds:** three hardware backgrounds in `assets/` behind 18 px frosted-glass cards, with subtle parallax. The image button in the top bar switches between photographic glass and a plain Cloud Dancer focus mode.
- **Motion:** kernel boot splash, spring-physics tab pill, staggered entrances, magnetic 3D tilt on the bento home, a live system-call data bus, FLIP-animated process tokens (Not arrived → Ready → CPU → Terminated), packets flying into buffer slots, page-in and eviction animations, and a seek path that draws itself with a pulsing head. All motion turns off under "reduce motion".
- **Audio haptics:** optional Web Audio ticks for clock steps, page faults, preemptions and deadlocks. Off by default; no audio files.
- **CPU:** new presets (Real-Time AI Inference Workload, Convoy Effect Trap, Interactive Desktop Mix) and a grouped WT/TAT/RT benchmark chart for all six algorithms.
- **Concurrency:** a Linux io_uring vs blocking read() visualizer with live SQ/CQ rings, SQPOLL, queue depth, and an eBPF latency probe.
- **Banker's:** safe states in Electric Wasabi, unsafe/deadlock states in Persimmon; the Work vector flashes on every grant.
- **Memory:** Belady's Anomaly Demo button, page-in and eviction indicators.
- **Disk:** renamed Disk & NVMe I/O, with NVMe context.
- **Shell:** `neofetch` and `uname -a/-r/-m`.
- **Quiz:** adaptive mode picks the next question from your weakest topic; in-order and shuffled modes are still available.
- **Docs studio:** formal proposal and IEEE-style report, copy as Markdown, print to PDF.

## Structure

```
index.html            shell: spatial nav, team badge, boot splash, bento home, footer
css/styles.css        2026 tokens (light/dark), glass, motion, print stylesheet
css/tailwind.css      pre-built Tailwind 3.4 utilities
assets/               hero-silicon.jpg, cpu-fiber.jpg, memory-circuit.jpg
js/core.js            validation, Player, spring, tilt, FLIP, packets, Web Audio
js/scheduling.js      Module 1 (engine + UI)
js/sync.js            Module 2 Producer–Consumer + Dining Philosophers
js/iouring.js         Module 2 io_uring / eBPF (engine + UI)
js/deadlock.js        Module 3
js/memory.js          Module 4
js/disk.js            Module 5
js/terminal.js        Module 6 shell
js/quiz.js            Module 6 adaptive quiz (engine + UI)
js/docs.js            Proposal & report (Markdown sources + renderer)
js/app.js             routing, theme, cinema, boot, home
tests/engine.test.js  52 automated checks
vendor/fontawesome/   icons, bundled for offline use
```

## Tests

```
node tests/engine.test.js
```

All 52 pass: the original 40 (unchanged) plus 12 new ones covering the new CPU workloads, the io_uring model, the adaptive picker and the document studio. The last test checks that the test count stated in the technical report matches the suite.

## Replacing the background images

The `assets/` images are original renders made for this project. To use your own photos instead, save them with the same file names (`hero-silicon.jpg`, `cpu-fiber.jpg`, `memory-circuit.jpg`, about 1920×1080) in `assets/`. No code changes are needed.

## Make targets

```
make test   # run the 52 engine checks (needs Node.js)
make run    # open the app in the default browser
make zip    # package the project
```

## Submission deliverables

| # | Deliverable | Location |
|---|---|---|
| D1 | Project proposal (PDF, 2 pages) | `docs/OS_WebApp_Proposal.pdf` |
| D2 | Source code (this repository) | `index.html`, `css/`, `js/`, `tests/`, `Makefile`, `README.md` |
| D3 | Technical report (PDF, 17 pages) | `docs/OS_WebApp_Report.pdf` |
| D4 | Demo video (6 min) | `media/OS_WebApp_Demo_video.mp4` |
| D5 | Presentation slides (10 slides) | `docs/OS_WebApp_Presentation.pptx` |
| D6 | Individual contribution form | `docs/OS_WebApp_Contribution_Form.pdf` |
