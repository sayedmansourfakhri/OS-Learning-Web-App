/* ==========================================================================
   OS-Learning Web App — terminal.js
   Module 6a: Interactive simulated Linux shell.
   Commands are tied to the live simulator state (CPU table, memory map,
   page-replacement run): ps, top, kill, meminfo, ...
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const { $, esc } = OS;

  let root, out, input, history = [], hIdx = 0, cwd = '/home/student';
  const USER = 'student', HOST = 'os-lab';
  const booted = Date.now();

  // Fixed "system" processes; scheduler processes get PIDs 1001, 1002, ...
  const SYS = [
    { pid: 1, name: 'systemd', state: 'S', user: 'root', mem: 11.8 },
    { pid: 2, name: 'kthreadd', state: 'S', user: 'root', mem: 0 },
    { pid: 15, name: 'ksoftirqd/0', state: 'S', user: 'root', mem: 0 },
    { pid: 412, name: 'systemd-journald', state: 'S', user: 'root', mem: 24.1 },
    { pid: 655, name: 'sshd', state: 'S', user: 'root', mem: 7.5 },
    { pid: 980, name: 'bash', state: 'S', user: USER, mem: 5.2 },
  ];
  const killedSys = new Set();

  const FS = {
    '/home/student': ['README.txt', 'notes/', 'schedule.csv', 'banker.txt'],
    '/home/student/notes': ['paging.md', 'semaphores.md'],
  };
  const FILES = {
    'README.txt': 'Welcome to the OS-Learning Web App shell.\nType "help" to list commands. This shell is simulated in your browser;\nps, top, kill and meminfo read the live state of the simulators.',
    'schedule.csv': () => 'pid,at,bt,priority\n' + OS.state.procs.map((p) => `${p.pid},${p.at},${p.bt},${p.pr}`).join('\n'),
    'banker.txt': 'Need = Max - Allocation\nSafe if every process can finish in some order (a safe sequence).',
    'notes/paging.md': '# Paging\nLogical address = page number | offset\nPhysical address = frame number * page size + offset',
    'notes/semaphores.md': '# Semaphores\nwait(S): S--, block if S < 0\nsignal(S): S++, wake a waiter',
  };

  const procList = () => {
    const snap = OS.cpu ? OS.cpu.snapshot() : null;
    const user = OS.state.procs.map((p, i) => {
      const st = snap ? snap.status[p.pid] : 'NEW';
      const code = { RUNNING: 'R', READY: 'R', NEW: 'S', TERMINATED: 'Z' }[st] || 'S';
      return { pid: 1001 + i, name: p.pid, label: st, state: code, user: USER, mem: 2 + p.bt * 0.9, bt: p.bt, at: p.at, pr: p.pr, sched: true };
    });
    return [...SYS.filter((s) => !killedSys.has(s.pid)).map((s) => ({ ...s, label: s.state === 'S' ? 'SLEEPING' : 'RUNNING' })), ...user];
  };

  const pad = (s, n) => String(s).padEnd(n, ' ');
  const lpad = (s, n) => String(s).padStart(n, ' ');

  function print(text, cls = '') {
    const d = document.createElement('div');
    d.className = 'line ' + cls;
    d.textContent = text;
    out.appendChild(d);
  }
  function printHTML(html) {
    const d = document.createElement('div');
    d.className = 'line';
    d.innerHTML = html;
    out.appendChild(d);
  }

  const COMMANDS = {
    help: { d: 'list available commands', run() {
      print('Available commands:', 'hl');
      Object.entries(COMMANDS).forEach(([k, v]) => print('  ' + pad(k + (v.u ? ' ' + v.u : ''), 18) + v.d));
      print('Tips: ↑/↓ for history, Tab to complete, Ctrl+L to clear.', 'dim');
    } },
    ps: { d: 'list processes (incl. CPU-scheduler processes)', u: '[-a]', run() {
      const snap = OS.cpu && OS.cpu.snapshot();
      print(`${lpad('PID', 6)}  ${pad('USER', 8)} ${pad('STAT', 5)} ${pad('STATE', 11)} COMMAND`, 'hl');
      procList().forEach((p) => print(`${lpad(p.pid, 6)}  ${pad(p.user, 8)} ${pad(p.state, 5)} ${pad(p.label, 11)} ${p.sched ? `${p.name}  (AT=${p.at} BT=${p.bt} PR=${p.pr})` : p.name}`));
      print(snap ? `Scheduler: ${snap.algo}, simulation time t=${snap.t}. Run the CPU simulator and step it to change these states.` : 'Scheduler processes are NEW until you press "Run simulation" in the CPU module.', 'dim');
    } },
    top: { d: 'system summary + process table', run() {
      const up = Math.floor((Date.now() - booted) / 1000);
      const m = OS.state.memory;
      const list = procList();
      const snap = OS.cpu && OS.cpu.snapshot();
      const running = list.filter((p) => p.label === 'RUNNING' && p.sched).length;
      print(`top - up ${Math.floor(up / 60)}m ${up % 60}s,  1 user,  load average: ${(0.3 + OS.state.procs.length * 0.11).toFixed(2)}, ${(0.25 + OS.state.procs.length * 0.08).toFixed(2)}, 0.19`);
      print(`Tasks: ${list.length} total, ${running} running, ${list.filter((p) => p.state === 'S').length} sleeping, ${list.filter((p) => p.state === 'Z').length} zombie`);
      if (m) print(`KiB Mem: ${m.total} total, ${m.totalFree} free, ${m.used} used, largest hole ${m.largest}   (from Memory module, ${m.strategy})`);
      print('');
      print(`${lpad('PID', 6)} ${pad('USER', 8)} ${lpad('PR', 3)} ${pad('S', 2)} ${lpad('%CPU', 6)} ${lpad('MEM(KB)', 8)}  COMMAND`, 'hl');
      list.forEach((p) => {
        const cpu = p.sched && p.label === 'RUNNING' ? 100 : p.sched && p.label === 'READY' ? 0 : p.pid === 1 ? 0.3 : 0;
        print(`${lpad(p.pid, 6)} ${pad(p.user, 8)} ${lpad(p.pr || 20, 3)} ${pad(p.state, 2)} ${lpad(cpu.toFixed(1), 6)} ${lpad((p.mem * 100).toFixed(0), 8)}  ${p.name}`);
      });
      if (!snap) print('(Run the CPU scheduler to see a process RUNNING at 100% CPU.)', 'dim');
    } },
    kill: { d: 'terminate a process by PID or name', u: '<pid>', run(args) {
      if (!args[0]) return print('kill: usage: kill <pid>   e.g. kill 1002  or  kill P2', 'err');
      const target = /^-(9|15|KILL|TERM)$/i.test(args[0]) ? args[1] : args[0]; // accept "kill -9 <pid>"
      if (!target) return print('kill: usage: kill [-9] <pid>', 'err');
      const list = procList();
      const p = list.find((x) => String(x.pid) === target || x.name.toLowerCase() === target.toLowerCase());
      if (!p) return print(`kill: (${target}) - No such process`, 'err');
      if (p.pid === 1) return print('kill: (1) - Operation not permitted (init/systemd cannot be killed)', 'err');
      if (p.user === 'root') return print(`kill: (${p.pid}) - Operation not permitted (owned by root; you are ${USER})`, 'err');
      if (p.name === 'bash') return print('kill: refusing to kill the current shell', 'err');
      if (p.sched && OS.cpu.kill(p.name)) {
        print(`[${p.pid}] ${p.name} terminated (SIGTERM). Removed from the CPU scheduler's process table; remaining processes renumbered.`, 'hl');
      } else print(`kill: (${target}) - could not signal process`, 'err');
    } },
    meminfo: { d: 'memory map from the Memory module', run() {
      const m = OS.state.memory;
      if (!m) return print('meminfo: memory module not initialised', 'err');
      print(`MemTotal:        ${lpad(m.total, 6)} kB`);
      print(`MemUsed:         ${lpad(m.used, 6)} kB`);
      print(`MemFree:         ${lpad(m.totalFree, 6)} kB`);
      print(`LargestHole:     ${lpad(m.largest, 6)} kB`);
      print(`Holes:           ${lpad(m.holes, 6)}`);
      print(`InternalFrag:    ${lpad(m.internal, 6)} kB   (allocation unit ${m.unit} kB)`);
      print(`ExternalFrag:    ${lpad(m.external, 6)} kB   (free − largest hole)`);
      print(`Placement:       ${m.strategy}`);
      print('');
      print('Map:', 'hl');
      m.blocks.forEach((b) => print(`  ${lpad(b.start, 5)}–${pad(b.start + b.size - 1, 5)} ${pad(b.kind === 'os' ? 'OS' : b.kind === 'hole' ? 'FREE' : b.pid, 6)} ${lpad(b.size, 5)} kB`, b.kind === 'hole' ? 'dim' : ''));
      const pg = OS.state.paging;
      if (pg) { print(''); print(`Paging: ${pg.algo}, ${pg.frames} frames, ${pg.refs} refs → ${pg.faults} page faults, hit ratio ${((pg.hits / pg.refs) * 100).toFixed(1)}%`); }
    } },
    ls: { d: 'list directory', u: '[dir]', run(args) {
      const dir = args[0] ? (args[0].startsWith('/') ? args[0] : cwd + '/' + args[0]).replace(/\/$/, '') : cwd;
      const items = FS[dir];
      if (!items) return print(`ls: cannot access '${args[0]}': No such file or directory`, 'err');
      printHTML(items.map((f) => (f.endsWith('/') ? `<span style="color:#60A5FA;font-weight:700">${esc(f)}</span>` : esc(f))).join('   '));
    } },
    cd: { d: 'change directory', u: '<dir>', run(args) {
      const t = args[0];
      if (!t || t === '~') { cwd = '/home/student'; return; }
      if (t === '..') { if (cwd !== '/home/student') cwd = cwd.slice(0, cwd.lastIndexOf('/')); return; }
      const dir = (t.startsWith('/') ? t : cwd + '/' + t).replace(/\/$/, '');
      if (FS[dir]) cwd = dir; else print(`cd: ${t}: No such file or directory`, 'err');
    } },
    cat: { d: 'print a file', u: '<file>', run(args) {
      if (!args[0]) return print('cat: missing file operand', 'err');
      const rel = (cwd === '/home/student' ? '' : cwd.replace('/home/student/', '') + '/') + args[0];
      const f = FILES[rel] ?? FILES[args[0]];
      if (f === undefined) return print(`cat: ${args[0]}: No such file or directory`, 'err');
      print(typeof f === 'function' ? f() : f);
    } },
    echo: { d: 'print text', u: '<text>', run(args) { print(args.join(' ')); } },
    whoami: { d: 'current user', run() { print(USER); } },
    uname: { d: 'system information', u: '[-a|-r|-m]', run(args) {
      const a = args[0];
      if (a === '-a') print('Linux os-lab 6.8.0-oslearn-v2 #2 SMP PREEMPT_DYNAMIC OS-Learning v2 (Mansour Fakhri & Usman Tariq) x86_64 GNU/Linux (simulated)');
      else if (a === '-r') print('6.8.0-oslearn-v2');
      else if (a === '-m') print('x86_64');
      else print('Linux');
    } },
    neofetch: { d: 'system summary with logo', run() {
      const up = Math.floor((Date.now() - booted) / 1000);
      const m = OS.state.memory;
      const theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'Obsidian Silicon' : 'Cloud Dancer Daylight';
      const logo = [
        '   ____  _____     ',
        '  / __ \\/ ___/     ',
        ' / / / /\\__ \\      ',
        '/ /_/ /___/ /      ',
        '\\____//____/  v2   ',
        '  OS-Learning       ',
        '                    ',
        '  ■■■■■■            ',
      ];
      const info = [
        ['', `${USER}@${HOST}`],
        ['', '-'.repeat(USER.length + HOST.length + 1)],
        ['OS', 'OS-Learning v2 (simulated Linux)'],
        ['Kernel', '6.8.0-oslearn-v2'],
        ['Engineered by', 'Mansour Fakhri & Usman Tariq'],
        ['Uptime', `${Math.floor(up / 60)} mins, ${up % 60} secs`],
        ['Modules', `${OS.modules.length} (CPU, Concurrency, Banker, VM, Disk, Shell, Quiz, Docs)`],
        ['Shell', 'bash (simulated)'],
        ['Theme', `${theme} · Transformative Teal`],
        ['Resolution', `${window.innerWidth}x${window.innerHeight}`],
        ['CPU', `${navigator.hardwareConcurrency || 'unknown'} logical cores (host browser)`],
        ['Memory', m ? `${m.used} KiB / ${m.total} KiB (simulated RAM)` : 'n/a'],
        ['Scheduler procs', String(OS.state.procs.length)],
      ];
      const rows = Math.max(logo.length, info.length);
      for (let i = 0; i < rows; i++) {
        const l = logo[i] || ' '.repeat(20);
        const [k, v] = info[i] || ['', ''];
        const d = document.createElement('div');
        d.className = 'line';
        const a = document.createElement('span'); a.style.color = i === 7 ? '' : '#7FD0DB'; a.textContent = l;
        if (i === 7) a.innerHTML = '  <span style="color:#F4F3EF">■</span><span style="color:#0F5C6E">■</span><span style="color:#197B88">■</span><span style="color:#D8E63C">■</span><span style="color:#FF5C34">■</span><span style="color:#2B1924;background:#EDE7EA">■</span>            ';
        const b = document.createElement('span');
        if (k) { const kk = document.createElement('b'); kk.style.color = '#D8E63C'; kk.textContent = k + ': '; b.appendChild(kk); }
        b.appendChild(document.createTextNode(v));
        if (!k && v) b.style.color = i === 0 ? '#D8E63C' : '#9C8C95';
        d.append(a, b);
        out.appendChild(d);
      }
    } },
    date: { d: 'current date and time', run() { print(new Date().toString()); } },
    history: { d: 'command history', run() { history.forEach((h, i) => print(`${lpad(i + 1, 4)}  ${h}`)); } },
    about: { d: 'about this app', run() {
      print('OS-Learning Web App', 'hl');
      print('Engineered by Mansour Fakhri & Usman Tariq');
      print('Interactive simulators: CPU scheduling, synchronization, Banker\'s algorithm, memory, paging, disk scheduling.');
      print('Built with HTML5, Tailwind CSS and vanilla JavaScript. No server, no build step.', 'dim');
    } },
    clear: { d: 'clear the screen', run() { out.innerHTML = ''; } },
  };

  function prompt() {
    const short = cwd.replace('/home/student', '~');
    return `<span class="prompt">${USER}@${HOST}</span>:<span style="color:#A78BFA">${esc(short)}</span>$ `;
  }

  function exec(line) {
    printHTML(prompt() + esc(line));
    const trimmed = line.trim();
    if (!trimmed) return;
    history.push(trimmed); if (history.length > 100) history.shift(); hIdx = history.length;
    const [cmd, ...args] = trimmed.split(/\s+/);
    const c = COMMANDS[cmd.toLowerCase()];
    if (!c) print(`${cmd}: command not found. Type "help" for a list of commands.`, 'err');
    else {
      try { c.run(args); } catch (e) { print(`${cmd}: internal error: ${e.message}`, 'err'); }
    }
  }

  function render() {
    root.innerHTML = `
      <span class="eyebrow"><i class="fa-solid fa-terminal"></i> Module 6</span>
      <h2 class="page-title mt-1">Interactive Kernel Terminal</h2>
      <p class="page-sub">A simulated Linux shell wired to the other modules: <span class="mono">ps</span> and <span class="mono">top</span> show the processes from the CPU scheduler, <span class="mono">kill</span> removes one, and <span class="mono">meminfo</span> prints the live memory map.</p>
      <div class="mt-5">
        <div class="term-bar"><i style="background:#EF4444"></i><i style="background:#F59E0B"></i><i style="background:#10B981"></i><span class="mono small ml-3" style="color:#C9BFC4">${USER}@${HOST}: ~ — bash (simulated)</span></div>
        <div class="term" id="term">
          <div id="termOut"></div>
          <div class="flex items-center gap-0"><span id="termPrompt"></span><input id="termIn" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Terminal input"></div>
        </div>
        <div class="btn-row mt-3">${['neofetch', 'help', 'ps', 'top', 'meminfo', 'kill P2', 'uname -a', 'ls', 'about', 'clear'].map((c) => `<button class="btn btn-sm mono" data-cmd="${c}">${c}</button>`).join('')}</div>
      </div>
      <div class="mt-4">${OS.drawer('The shell & system calls', {
        concept: `<p>A <b>shell</b> is an ordinary user program. It reads a line, then uses system calls: <span class="mono">fork()</span> creates a child process, <span class="mono">exec()</span> replaces the child's program with the command, and <span class="mono">wait()</span> lets the shell sleep until the child exits. <span class="mono">kill</span> sends a <b>signal</b> (SIGTERM = 15 by default, SIGKILL = 9) through the <span class="mono">kill()</span> system call; the kernel checks that the sender owns the target (or is root).</p>
          <p class="mt-2"><span class="mono">ps</span> and <span class="mono">top</span> read the <span class="mono">/proc</span> pseudo-file-system, where the kernel exposes each process's PCB fields (state, priority, memory). State letters: <b>R</b> running/runnable, <b>S</b> sleeping, <b>D</b> uninterruptible I/O wait, <b>T</b> stopped, <b>Z</b> zombie (exited, parent has not called <span class="mono">wait()</span> yet).</p>`,
        formulas: `pid = fork();
if (pid == 0)      execvp(cmd, argv);   // child becomes the command
else if (pid > 0)  waitpid(pid, &status, 0);   // parent shell waits
kill(pid, SIGTERM);                       // what "kill <pid>" does`,
        realWorld: `<p><b>Linux</b>: bash/zsh, <span class="mono">/proc/&lt;pid&gt;/status</span>, <span class="mono">/proc/meminfo</span>. <b>Windows</b>: PowerShell/cmd use <span class="mono">CreateProcess</span> instead of fork+exec; <span class="mono">tasklist</span> and <span class="mono">taskkill</span> are the equivalents of ps and kill.</p>`,
      })}</div>`;
    out = $('#termOut'); input = $('#termIn');
    $('#termPrompt').innerHTML = prompt();
    print('OS-Learning v2 kernel shell — Engineered by Mansour Fakhri & Usman Tariq', 'hl');
    print('Type "help" to see commands. Try: neofetch, ps, top, kill P2, meminfo, uname -a', 'dim');
    $('#term').addEventListener('click', () => input.focus());
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { exec(input.value); input.value = ''; $('#termPrompt').innerHTML = prompt(); scroll(); }
      else if (e.key === 'ArrowUp') { if (hIdx > 0) { hIdx--; input.value = history[hIdx]; } e.preventDefault(); }
      else if (e.key === 'ArrowDown') { if (hIdx < history.length - 1) { hIdx++; input.value = history[hIdx]; } else { hIdx = history.length; input.value = ''; } e.preventDefault(); }
      else if (e.key === 'Tab') {
        e.preventDefault();
        const v = input.value;
        if (!v.includes(' ')) { const m = Object.keys(COMMANDS).filter((k) => k.startsWith(v)); if (m.length === 1) input.value = m[0] + ' '; else if (m.length > 1) { print(m.join('   '), 'dim'); scroll(); } }
        else { const [c, part] = v.split(/\s+/); const m = (FS[cwd] || []).filter((f) => f.startsWith(part || '')); if (m.length === 1) input.value = c + ' ' + m[0]; }
      } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
    });
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-cmd]'); if (b) { exec(b.dataset.cmd); $('#termPrompt').innerHTML = prompt(); scroll(); input.focus({ preventScroll: true }); } });
  }
  const scroll = () => { const t = $('#term'); t.scrollTop = t.scrollHeight; };

  OS.register({
    id: 'terminal', title: 'Kernel Terminal', icon: 'fa-terminal',
    blurb: 'A simulated Linux shell — neofetch, ps, top, kill, meminfo — wired to the live simulators.',
    init(el) { root = el; render(); },
    onShow() { setTimeout(() => input && window.matchMedia('(pointer: fine)').matches && input.focus({ preventScroll: true }), 50); },
    reset() { out.innerHTML = ''; history = []; hIdx = 0; cwd = '/home/student'; killedSys.clear(); $('#termPrompt').innerHTML = prompt(); print('Terminal reset. Type "help".', 'dim'); },
  });
})();
