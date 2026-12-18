/* ==========================================================================
   OS-Learning Web App v2 — app.js
   Boots every module; spatial tab bar with a spring-physics pill; hash
   routing with View Transitions; Cloud Dancer / Obsidian theme; background
   cinema vs focus mode with parallax; audio haptics toggle; kernel boot
   splash; bento home with magnetic tilt and a live system-call data bus.
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';
  const { $, $$, esc } = OS;

  const HOME = { id: 'home', title: 'Home', icon: 'fa-house' };
  const navItems = () => [HOME, ...OS.modules];
  let current = null;

  /* ---------------- Spatial tabs + spring pill ---------------- */
  const pill = { x: 0, w: 0, stopX: null, stopW: null };
  function movePill(instant = false) {
    const tab = $(`#tabs .tab[data-nav="${current}"]`);
    const el = $('#tabPill');
    if (!tab || !el) return;
    const toX = tab.offsetLeft, toW = tab.offsetWidth;
    if (instant || OS.reduced()) { pill.x = toX; pill.w = toW; el.style.transform = `translateX(${toX}px)`; el.style.width = toW + 'px'; return; }
    pill.stopX && pill.stopX(); pill.stopW && pill.stopW();
    pill.stopX = OS.spring({ from: pill.x, to: toX, stiffness: 260, damping: 24, onUpdate: (v) => { pill.x = v; el.style.transform = `translateX(${v}px)`; } });
    pill.stopW = OS.spring({ from: pill.w || toW, to: toW, stiffness: 260, damping: 24, onUpdate: (v) => { pill.w = v; el.style.width = v + 'px'; } });
  }

  function buildNav() {
    $('#tabs').insertAdjacentHTML('beforeend', navItems().map((m) => `<button class="tab" data-nav="${m.id}"><i class="fa-solid ${m.icon}"></i><span>${esc(m.title)}</span></button>`).join(''));
    $('#footLinks').innerHTML = navItems().map((m) => `<a href="#${m.id}">${esc(m.title)}</a>`).join('');
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-nav],[data-go]');
      if (!b) return;
      const id = b.dataset.nav || b.dataset.go;
      closeTeam();
      if (location.hash.slice(1) === id) show(id); else location.hash = id;
    });
    window.addEventListener('resize', () => movePill(true));
  }

  function swapView(id) {
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + id));
  }

  function show(id) {
    if (!navItems().some((m) => m.id === id)) id = 'home';
    if (current === id) return;
    const prev = OS.getModule(current);
    prev && prev.onHide && prev.onHide();
    const first = current === null;
    current = id;
    // View Transitions API where available (cross-fade), plain swap elsewhere
    if (!first && document.startViewTransition && !OS.reduced()) document.startViewTransition(() => swapView(id));
    else swapView(id);
    $$('#tabs .tab').forEach((b) => { b.classList.toggle('active', b.dataset.nav === id); b.setAttribute('aria-current', b.dataset.nav === id ? 'page' : 'false'); });
    const tab = $(`#tabs .tab[data-nav="${id}"]`);
    tab && tab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: first ? 'auto' : 'smooth' });
    movePill(first);
    setBackground($('#view-' + id).dataset.bg || 'hero');
    const mod = OS.getModule(id);
    mod && mod.onShow && mod.onShow();
    document.title = (id === 'home' ? '' : `${OS.getModule(id).title} · `) + 'OS-Learning Web App';
    window.scrollTo({ top: 0 });
  }

  /* ---------------- Theme / background cinema / sound ---------------- */
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    $('#btnTheme').innerHTML = `<i class="fa-solid ${t === 'dark' ? 'fa-sun' : 'fa-moon'}"></i>`;
    $('#btnTheme').title = t === 'dark' ? 'Switch to Cloud Dancer Daylight' : 'Switch to Obsidian Silicon dark mode';
    try { localStorage.setItem('osl2-theme', t); } catch (e) { /* storage unavailable */ }
  }
  function setCinema(on) {
    document.body.classList.toggle('minimal', !on);
    const b = $('#btnCinema');
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    b.innerHTML = `<i class="fa-solid ${on ? 'fa-image' : 'fa-feather'}"></i>`;
    b.title = on ? 'Background: photographic glass (click for focus mode)' : 'Background: minimal Cloud Dancer focus mode (click for photos)';
    try { localStorage.setItem('osl2-cinema', on ? 'on' : 'off'); } catch (e) { /* ignore */ }
  }
  function setSoundBtn() {
    const on = OS.sound.enabled, b = $('#btnSound');
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    b.innerHTML = `<i class="fa-solid ${on ? 'fa-volume-high' : 'fa-volume-xmark'}"></i>`;
    b.title = on ? 'Audio haptics on' : 'Audio haptics off';
  }
  function setBackground(key) {
    $$('.bg-layer').forEach((l) => l.classList.toggle('on', l.dataset.bg === key));
  }
  function parallax() {
    if (OS.reduced()) return;
    let ticking = false, mx = 0, my = 0;
    const apply = () => {
      ticking = false;
      const y = window.scrollY * -0.06;
      $$('.bg-layer.on').forEach((l) => (l.style.transform = `translate3d(${mx * -14}px, ${y + my * -10}px, 0) scale(1.04)`));
    };
    const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(apply); } };
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; req(); }, { passive: true });
  }

  /* ---------------- Team badge popover ---------------- */
  function closeTeam() { $('#teamPop').classList.remove('open'); $('#teamBadge').setAttribute('aria-expanded', 'false'); }
  function wireTeam() {
    $('#teamBadge').onclick = (e) => { e.stopPropagation(); const o = !$('#teamPop').classList.contains('open'); $('#teamPop').classList.toggle('open', o); $('#teamBadge').setAttribute('aria-expanded', String(o)); };
    $('#teamAbout').onclick = () => { closeTeam(); OS.openModal('aboutModal'); };
    document.addEventListener('click', (e) => { if (!e.target.closest('#teamPop')) closeTeam(); });
  }

  /* ---------------- Kernel boot splash ---------------- */
  function boot(done) {
    const box = $('#boot');
    let seen = false;
    try { seen = sessionStorage.getItem('osl2-booted') === '1'; } catch (e) { seen = false; }
    const finish = () => {
      if (box.classList.contains('out')) return;
      box.classList.add('out');
      try { sessionStorage.setItem('osl2-booted', '1'); } catch (e) { /* ignore */ }
      setTimeout(() => box.remove(), 650);
      done();
    };
    if (seen || OS.reduced()) { box.remove(); done(); return; }
    const lines = [
      ['[    0.000000]', 'Linux version 6.8.0-oslearn-v2 (OS-Learning Web App)'],
      ['[    0.000412]', 'Engineered by Mansour Fakhri & Usman Tariq'],
      ['[    0.021877]', 'CPU: scheduler classes FCFS SJF SRTF PRIO RR loaded'],
      ['[    0.043190]', 'sync: mutex, counting semaphores, io_uring rings ready'],
      ['[    0.071554]', "deadlock: Banker's safety & request algorithms online"],
      ['[    0.098302]', 'mm: first/best/worst fit · FIFO LRU OPT page replacement'],
      ['[    0.120445]', 'block: FCFS SSTF SCAN C-SCAN LOOK C-LOOK · NVMe none'],
      ['[    0.151020]', 'Starting OS-Learning shell…'],
    ];
    const log = $('#bootLog'), bar = $('#bootBar');
    let i = 0;
    const tick = () => {
      if (box.classList.contains('out')) return;
      if (i < lines.length) {
        const d = document.createElement('div');
        d.innerHTML = `<span style="color:#9C8C95">${lines[i][0]}</span> ${esc(lines[i][1])} <span class="ok">[ OK ]</span>`;
        log.appendChild(d);
        i++;
        bar.style.width = (i / lines.length) * 100 + '%';
        setTimeout(tick, 140);
      } else setTimeout(finish, 350);
    };
    box.addEventListener('click', finish);
    window.addEventListener('keydown', finish, { once: true });
    tick();
  }

  /* ---------------- Home: bento, data bus, architecture ---------------- */
  const ARCH = {
    user: { title: 'User Space', go: 'terminal', desc: 'Applications and the shell run in user mode with restricted privileges. They cannot touch hardware or other processes\' memory directly; every privileged action is requested from the kernel through a system call.', extra: ['Browser', 'Shell (bash)', 'Text editor', 'Compiler'] },
    sci: { title: 'System Call Interface', go: 'sync', desc: 'The gate between user mode and kernel mode. A library wrapper (e.g. glibc) places the call number in a register and executes a trap instruction (syscall). Modern Linux can also batch requests through io_uring rings to cross this gate far less often.', extra: ['open()', 'read() / write()', 'fork() / exec()', 'mmap() / brk()', 'io_uring_enter()'] },
    proc: { title: 'Process Manager', go: 'cpu', desc: 'Creates and destroys processes and threads, keeps a PCB for each one, schedules them on the CPU, and provides synchronization (semaphores, mutexes) and deadlock handling.', extra: ['CPU scheduler', 'PCB table', 'Semaphores', 'Deadlock handling'], also: ['sync', 'deadlock'] },
    mem: { title: 'Memory Manager', go: 'memory', desc: 'Allocates physical frames, maintains page tables, handles page faults and decides which page to evict when memory is full (page replacement).', extra: ['Page tables & TLB', 'Allocation (fit policies)', 'Page replacement', 'Swapping'] },
    file: { title: 'File Manager', go: 'terminal', desc: 'Implements file systems: directories, inodes, permissions and the mapping from file offsets to disk blocks. Caches hot blocks in the page cache.', extra: ['VFS', 'Inodes & directories', 'Page cache', 'Permissions'] },
    io: { title: 'I/O Manager', go: 'disk', desc: 'Device drivers, interrupt handling, buffering and I/O scheduling — including disk-arm scheduling (SCAN, LOOK…) to minimize seek time.', extra: ['Device drivers', 'Interrupts & DMA', 'Disk scheduling', 'Buffering'] },
    cpu: { title: 'CPU', go: 'cpu', desc: 'Executes instructions in user or kernel mode. A hardware timer interrupt lets the OS preempt a running process — the basis of Round Robin and every preemptive scheduler.', extra: ['Cores & registers', 'Timer interrupt', 'Mode bit'] },
    ram: { title: 'RAM', go: 'memory', desc: 'Physical memory divided into frames. The MMU translates every logical address to a physical one using the page table, caching translations in the TLB.', extra: ['Frames', 'MMU', 'TLB'] },
    disk: { title: 'Disk / NVMe', go: 'disk', desc: 'Persistent storage. On a hard disk the arm must seek to the right cylinder, so request order matters; NVMe SSDs have no seek and use deep hardware queues instead.', extra: ['Cylinders & tracks', 'Seek + rotation', 'NVMe queues'] },
    dev: { title: 'Devices', go: 'terminal', desc: 'Keyboards, network cards, GPUs and more. They signal completion with interrupts and move bulk data with DMA so the CPU is free meanwhile.', extra: ['NIC', 'GPU', 'Keyboard'] },
  };
  const TRACES = {
    read: { path: ['user', 'sci', 'file', 'io', 'disk', 'io', 'file', 'sci', 'user'], steps: ['App calls read(fd, buf, n)', 'Trap into kernel mode via the system-call interface', 'File manager maps the file offset to a disk block (page-cache miss)', 'I/O manager queues the request; the disk scheduler orders it', 'Disk seeks and transfers data via DMA, then raises an interrupt', 'Interrupt handler wakes the blocked process (Waiting → Ready)', 'Data copied into the page cache and the user buffer', 'Return from trap: back to user mode', 'read() returns the number of bytes read'] },
    fork: { path: ['user', 'sci', 'proc', 'mem', 'ram', 'proc', 'cpu', 'sci', 'user'], steps: ['Shell calls fork()', 'Trap into the kernel', 'Process manager allocates a new PCB and PID', 'Memory manager copies the page tables (copy-on-write)', 'Pages are shared and marked read-only until written', 'Child is placed in the ready queue', 'The CPU scheduler eventually dispatches the child', 'Return to user mode in both processes', 'fork() returns child PID to the parent, 0 to the child'] },
    malloc: { path: ['user', 'sci', 'mem', 'ram', 'mem', 'sci', 'user'], steps: ['App calls malloc(); the C library needs more heap', 'brk()/mmap() system call traps into the kernel', 'Memory manager reserves virtual pages (no frames yet)', 'On first touch a page fault allocates a physical frame', 'Page table entry updated; the TLB will cache it', 'Return to user mode', 'malloc() returns a pointer to the new block'] },
  };
  let traceTimer = null;

  function buildBus() {
    const svg = $('#busSvg');
    const box = (x, y, w, h, title, sub, fill, ink = 'var(--ink)') => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="var(--line-2)"/><text x="${x + w / 2}" y="${y + h / 2 - (sub ? 3 : -4)}" text-anchor="middle" style="fill:${ink}">${title}</text>${sub ? `<text class="sub" x="${x + w / 2}" y="${y + h / 2 + 13}" text-anchor="middle" style="fill:${ink};opacity:.75">${sub}</text>` : ''}</g>`;
    const paths = [
      'M70 56 C70 96, 210 96, 210 118', 'M210 56 L210 118', 'M350 56 C350 96, 210 96, 210 118',
      'M210 150 C210 172, 64 170, 64 192', 'M210 150 C210 172, 162 170, 162 192', 'M210 150 C210 172, 258 170, 258 192', 'M210 150 C210 172, 356 170, 356 192',
      'M64 226 L64 252', 'M162 226 L162 252', 'M258 226 L258 252', 'M356 226 L356 252',
    ];
    const colors = ['var(--teal-2)', 'var(--wasabi-deep)', 'var(--persimmon)'];
    let s = paths.map((d, i) => `<path id="bus${i}" d="${d}" fill="none" stroke="var(--line-2)" stroke-width="2" stroke-dasharray="4 4"/>`).join('');
    s += box(20, 20, 100, 36, 'App', 'user space', 'var(--card)') + box(160, 20, 100, 36, 'Shell', 'user space', 'var(--card)') + box(300, 20, 100, 36, 'Browser', 'user space', 'var(--card)');
    s += box(120, 118, 180, 32, 'System call gate', '', 'var(--wasabi)', 'var(--plum)');
    s += box(16, 192, 96, 34, 'Process', '', 'var(--teal)', '#fff') + box(114, 192, 96, 34, 'Memory', '', 'var(--teal)', '#fff') + box(210, 192, 96, 34, 'File', '', 'var(--teal)', '#fff') + box(308, 192, 96, 34, 'I/O', '', 'var(--teal)', '#fff');
    s += box(16, 252, 388, 34, 'Hardware · CPU · RAM · Disk / NVMe · Devices', '', 'var(--plum)', '#F4F3EF');
    if (!OS.reduced()) {
      const routes = [[0, 3], [1, 4], [2, 6], [0, 5], [1, 3], [2, 4]];
      routes.forEach(([a, b], k) => {
        // one continuous route: user process → system-call gate → kernel manager
        const d = `${paths[a]} L210 150 ${paths[b].replace('M210 150 ', '')}`;
        const col = colors[k % 3];
        s += `<circle r="4.5" fill="${col}"><animateMotion dur="2.6s" begin="${(k * 0.45).toFixed(2)}s" repeatCount="indefinite" path="${d}" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".4 0 .2 1"/></circle>`;
      });
      [7, 8, 9, 10].forEach((p, k) => (s += `<circle r="3.5" fill="var(--wasabi-deep)"><animateMotion dur="1.1s" begin="${(k * 0.3).toFixed(1)}s" repeatCount="indefinite"><mpath href="#bus${p}"/></animateMotion></circle>`));
    }
    svg.innerHTML = s;
  }

  function buildHome() {
    $('#launchGrid').innerHTML = OS.modules.map((m, i) => `
      <button class="card launch b-tile tilt ${m.id === 'docs' ? 'b-wide' : ''}" data-go="${m.id}" data-tilt style="animation:rise .6s ${0.05 * i}s var(--spring) both">
        <span class="ico"><i class="fa-solid ${m.icon}"></i></span>
        <b>${esc(m.title)}</b>
        <span class="small muted">${esc(m.blurb)}</span>
        <span class="small" style="color:var(--primary);margin-top:auto;font-weight:600">Open <i class="fa-solid fa-arrow-right"></i></span>
      </button>`).join('');
    $$('[data-tilt]').forEach((el) => OS.tilt(el));
    buildBus();
    const box = (k) => `<button class="arch-box" data-arch="${k}">${esc(ARCH[k].title)}</button>`;
    $('#arch').innerHTML = `
      <div class="arch-layer layer-user"><div class="lbl"><span>User space · user mode</span><span class="faint">ring 3</span></div><div class="arch-row">${box('user')}</div></div>
      <div class="arch-arrow"><i class="fa-solid fa-arrows-up-down"></i> trap / return</div>
      <div class="arch-layer layer-sci"><div class="lbl"><span>System call interface</span></div><div class="arch-row">${box('sci')}</div></div>
      <div class="arch-arrow"><i class="fa-solid fa-arrows-up-down"></i></div>
      <div class="arch-layer layer-kernel"><div class="lbl"><span>Kernel space · kernel mode</span><span class="faint">ring 0</span></div><div class="arch-row">${box('proc')}${box('mem')}${box('file')}${box('io')}</div></div>
      <div class="arch-arrow"><i class="fa-solid fa-arrows-up-down"></i> drivers · interrupts</div>
      <div class="arch-layer layer-hw"><div class="lbl"><span>Hardware</span></div><div class="arch-row">${box('cpu')}${box('ram')}${box('disk')}${box('dev')}</div></div>`;
    selectArch('user');
    $('#arch').addEventListener('click', (e) => { const b = e.target.closest('[data-arch]'); if (b) selectArch(b.dataset.arch); });
    $('#traceBtn').onclick = runTrace;
  }

  function selectArch(k) {
    const a = ARCH[k];
    $$('#arch .arch-box').forEach((b) => b.classList.toggle('sel', b.dataset.arch === k));
    $('#archTitle').textContent = a.title;
    $('#archDesc').textContent = a.desc;
    $('#archExtra').innerHTML = `<div class="flex flex-wrap gap-2">${a.extra.map((x) => `<span class="pill">${esc(x)}</span>`).join('')}</div>
      <div class="btn-row mt-3">${[a.go, ...(a.also || [])].map((g) => { const m = OS.getModule(g); return `<button class="btn btn-sm" data-go="${g}"><i class="fa-solid ${m.icon}"></i> ${esc(m.title)}</button>`; }).join('')}</div>`;
  }

  function runTrace() {
    if (traceTimer) clearInterval(traceTimer);
    const t = TRACES[$('#traceSel').value];
    let i = 0;
    $('#traceLog').innerHTML = '';
    const stepFn = () => {
      $$('#arch .arch-box').forEach((b) => b.classList.remove('lit'));
      if (i >= t.path.length) { clearInterval(traceTimer); traceTimer = null; OS.sound.ok(); return; }
      $(`#arch [data-arch="${t.path[i]}"]`).classList.add('lit');
      OS.sound.tick();
      const li = document.createElement('li');
      li.textContent = t.steps[i];
      $('#traceLog').appendChild(li);
      i++;
    };
    stepFn();
    traceTimer = setInterval(stepFn, 1000);
  }

  /* ---------------- Boot everything ---------------- */
  function start() {
    OS.modules.forEach((m) => {
      try { m.init(document.getElementById('view-' + m.id)); }
      catch (e) { console.error(e); document.getElementById('view-' + m.id).innerHTML = `<div class="card">Module failed to load: ${esc(e.message)}</div>`; }
    });
    buildNav();
    buildHome();
    wireTeam();
    setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
    let cinema = true;
    try { cinema = localStorage.getItem('osl2-cinema') !== 'off'; } catch (e) { cinema = true; }
    setCinema(cinema);
    setSoundBtn();
    parallax();
    $('#btnTheme').onclick = () => setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    $('#btnCinema').onclick = () => setCinema(document.body.classList.contains('minimal'));
    $('#btnSound').onclick = () => { OS.sound.set(!OS.sound.enabled); setSoundBtn(); OS.toast(OS.sound.enabled ? 'Audio haptics on — ticks for clock steps, page faults and deadlocks.' : 'Audio haptics off.', 'info'); };
    $('#btnResetAll').onclick = () => OS.confirm('Reset all simulations?', 'Every simulator returns to its default data. Theme, background and sound settings are kept.', () => {
      OS.modules.forEach((m) => { try { m.onHide && m.onHide(); m.reset && m.reset(); } catch (e) { console.error(e); } });
      const mod = OS.getModule(current); mod && mod.onShow && mod.onShow();
      OS.toast('All simulations have been reset.', 'ok');
    });
    $$('.modal-bg').forEach((bg) => bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-close]')) bg.classList.remove('open'); }));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { $$('.modal-bg.open').forEach((m) => m.classList.remove('open')); closeTeam(); } });
    window.addEventListener('hashchange', () => show(location.hash.slice(1)));
    show(location.hash.slice(1) || 'home');
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => movePill(true));
  }

  const go = () => boot(() => movePill(true));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { start(); go(); });
  else { start(); go(); }
})();
