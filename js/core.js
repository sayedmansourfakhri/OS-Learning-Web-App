/* ==========================================================================
   OS-Learning Web App — core.js
   Shared utilities: DOM helpers, validation, toasts, modals, module registry,
   a reusable step Player (play / pause / step / back / speed) and the
   "How It Works & Formulas" drawer builder.
   Engineered by Mansour Fakhri & Usman Tariq
   ========================================================================== */
(function () {
  'use strict';

  const OS = (window.OS = window.OS || {});

  /* ---------------- DOM helpers ---------------- */
  OS.$ = (sel, root = document) => root.querySelector(sel);
  OS.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /** Escape any value before it is placed inside an HTML string. */
  OS.esc = (v) =>
    String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  OS.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  OS.randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  OS.round = (x, d = 2) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : 0);
  OS.fmt = (x, d = 2) => (Number.isFinite(x) ? OS.round(x, d).toFixed(d) : '—');

  /** Distinct, readable colours for processes P1..Pn (white text on top). */
  // Process colours tuned to the 2026 palette; every one carries white text at ≥ 4.5:1.
  OS.PALETTE = ['#0F5C6E', '#B83A1C', '#5E6E10', '#6B3A5B', '#1D6F7C', '#8A5A00', '#3F4C8A', '#9F2D5E', '#2F6F4F', '#7A4E2D', '#4B5563', '#0E6170', '#7C5A10', '#5B3FA8', '#A12A45'];
  OS.color = (i) => OS.PALETTE[((i % OS.PALETTE.length) + OS.PALETTE.length) % OS.PALETTE.length];

  /* ---------------- Validation ---------------- */
  class ValidationError extends Error {}
  OS.ValidationError = ValidationError;

  /**
   * Parse a strict integer within [min, max]. Throws ValidationError with a
   * friendly message (never returns NaN / Infinity).
   */
  OS.toInt = (raw, { min = -Infinity, max = Infinity, name = 'Value' } = {}) => {
    const s = String(raw ?? '').trim();
    if (s === '') throw new ValidationError(`${name} is required.`);
    if (!/^-?\d+$/.test(s)) throw new ValidationError(`${name} must be a whole number (got "${s}").`);
    const n = Number(s);
    if (!Number.isSafeInteger(n)) throw new ValidationError(`${name} is too large.`);
    if (n < min) throw new ValidationError(`${name} must be ≥ ${min} (got ${n}).`);
    if (n > max) throw new ValidationError(`${name} must be ≤ ${max} (got ${n}).`);
    return n;
  };

  /** Parse "7, 0, 1 2" style lists into integers with bounds. */
  OS.toIntList = (raw, { min = 0, max = 9999, name = 'List', minLen = 1, maxLen = 100 } = {}) => {
    const parts = String(raw ?? '').split(/[\s,;]+/).filter(Boolean);
    if (parts.length < minLen) throw new ValidationError(`${name} cannot be empty.`);
    if (parts.length > maxLen) throw new ValidationError(`${name} can have at most ${maxLen} values.`);
    return parts.map((p, i) => OS.toInt(p, { min, max, name: `${name} item #${i + 1}` }));
  };

  /** Run fn; on ValidationError show a toast (and mark field) instead of crashing. */
  OS.guard = (fn, field) => {
    try {
      if (field) field.classList.remove('invalid');
      return fn();
    } catch (e) {
      if (e instanceof ValidationError) {
        OS.toast(e.message, 'error');
        if (field) field.classList.add('invalid');
        return undefined;
      }
      console.error(e);
      OS.toast('Unexpected error: ' + e.message, 'error');
      return undefined;
    }
  };

  /* ---------------- Toasts ---------------- */
  OS.toast = (msg, type = 'error', ms = 3800) => {
    const box = document.getElementById('toasts');
    if (!box) return;
    const icons = { error: 'fa-circle-exclamation', ok: 'fa-circle-check', info: 'fa-circle-info', warn: 'fa-triangle-exclamation' };
    const colors = { error: 'var(--fault)', ok: 'var(--run)', info: 'var(--primary)', warn: 'var(--wait)' };
    const el = document.createElement('div');
    el.className = 'toast ' + (type === 'error' ? '' : type);
    el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}" style="color:${colors[type] || colors.info}"></i><div></div>`;
    el.lastChild.textContent = msg;
    box.appendChild(el);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => el.remove(), ms);
  };

  /* ---------------- Modals ---------------- */
  OS.openModal = (id) => document.getElementById(id)?.classList.add('open');
  OS.closeModal = (id) => document.getElementById(id)?.classList.remove('open');
  OS.confirm = (title, text, onOk) => {
    OS.$('#confirmTitle').textContent = title;
    OS.$('#confirmText').textContent = text;
    const ok = OS.$('#confirmOk');
    const clone = ok.cloneNode(true); // drop old listeners
    ok.replaceWith(clone);
    clone.addEventListener('click', () => { OS.closeModal('confirmModal'); onOk(); });
    OS.openModal('confirmModal');
  };

  /* ---------------- Module registry ---------------- */
  OS.modules = [];
  /** register({id, title, icon, blurb, init(el), reset(), onShow?, onHide?}) */
  OS.register = (mod) => OS.modules.push(mod);
  OS.getModule = (id) => OS.modules.find((m) => m.id === id);

  /** Shared simulated-system state (read by the terminal module). */
  OS.state = { procs: [], memory: null, paging: null };

  /* ---------------- Drawer builder ---------------- */
  /**
   * sections: { concept, formulas, complexity, pros[], cons[], realWorld, extra }
   * All strings are trusted static teaching content written in this codebase.
   */
  OS.drawer = (title, s) => `
    <details class="drawer">
      <summary><i class="fa-solid fa-book-open"></i> How It Works &amp; Formulas — ${title}<i class="fa-solid fa-chevron-down chev"></i></summary>
      <div class="drawer-body">
        ${s.concept ? `<div><h4>Core concept</h4>${s.concept}</div>` : ''}
        ${s.formulas ? `<div><h4>Formulas</h4><div class="formula">${s.formulas}</div></div>` : ''}
        ${s.complexity ? `<div><h4>Time &amp; space complexity</h4>${s.complexity}</div>` : ''}
        ${s.pros || s.cons ? `<div class="pc">
          <div><b style="color:var(--run)"><i class="fa-solid fa-thumbs-up"></i> Pros</b><ul>${(s.pros || []).map((x) => `<li>${x}</li>`).join('')}</ul></div>
          <div><b style="color:var(--fault)"><i class="fa-solid fa-thumbs-down"></i> Cons</b><ul>${(s.cons || []).map((x) => `<li>${x}</li>`).join('')}</ul></div>
        </div>` : ''}
        ${s.realWorld ? `<div><h4>Real-world OS usage (Linux / Windows)</h4>${s.realWorld}</div>` : ''}
        ${s.extra || ''}
      </div>
    </details>`;

  /* ---------------- Step player ---------------- */
  /**
   * Generic timeline player used by every animated simulator.
   *   const p = new OS.Player({ max, onStep: (i) => render(i), baseMs: 700 });
   * Step index runs 0..max. Speed multiplier: 0.5, 1, 2.
   */
  class Player {
    constructor({ max = 0, onStep = () => {}, baseMs = 700, onState = () => {} }) {
      this.max = max; this.i = 0; this.onStep = onStep; this.onState = onState;
      this.baseMs = baseMs; this.speed = 1; this.timer = null;
    }
    get playing() { return this.timer !== null; }
    setMax(max) { this.pause(); this.max = Math.max(0, max | 0); this.go(0); }
    go(i) { this.i = Math.max(0, Math.min(this.max, i)); this.onStep(this.i); this.onState(this); }
    next() { if (this.i >= this.max) { this.pause(); return; } OS.sound && OS.sound.tick(); this.go(this.i + 1); }
    prev() { this.pause(); this.go(this.i - 1); }
    end() { this.pause(); this.go(this.max); }
    reset() { this.pause(); this.go(0); }
    play() {
      if (this.max === 0) return;
      if (this.i >= this.max) this.go(0);
      this.pause(false);
      const tick = () => {
        this.next();
        if (this.i >= this.max) { this.pause(); return; }
        this.timer = setTimeout(tick, this.baseMs / this.speed);
      };
      this.timer = setTimeout(tick, this.baseMs / this.speed);
      this.onState(this);
    }
    pause(notify = true) { if (this.timer) clearTimeout(this.timer); this.timer = null; if (notify) this.onState(this); }
    toggle() { this.playing ? this.pause() : this.play(); }
    setSpeed(s) { this.speed = s; if (this.playing) { this.pause(false); this.play(); } }
  }
  OS.Player = Player;

  /** Standard player control bar HTML; wire with OS.wirePlayer(prefix, player). */
  OS.playerBar = (prefix) => `
    <div class="btn-row">
      <button class="btn btn-sm btn-icon" id="${prefix}Reset" title="Back to start" aria-label="Back to start"><i class="fa-solid fa-backward-fast"></i></button>
      <button class="btn btn-sm btn-icon" id="${prefix}Back" title="Step backward" aria-label="Step backward"><i class="fa-solid fa-backward-step"></i></button>
      <button class="btn btn-sm btn-primary" id="${prefix}Play" style="min-width:92px"><i class="fa-solid fa-play"></i> Play</button>
      <button class="btn btn-sm btn-icon" id="${prefix}Fwd" title="Step forward" aria-label="Step forward"><i class="fa-solid fa-forward-step"></i></button>
      <button class="btn btn-sm btn-icon" id="${prefix}End" title="Jump to end" aria-label="Jump to end"><i class="fa-solid fa-forward-fast"></i></button>
      <div class="seg" id="${prefix}Speed" role="group" aria-label="Speed">
        <button data-s="0.5">0.5×</button><button data-s="1" class="on">1×</button><button data-s="2">2×</button>
      </div>
      <span class="pill info mono" id="${prefix}Pos">step 0 / 0</span>
    </div>`;

  OS.wirePlayer = (prefix, player, label = (i, max) => `step ${i} / ${max}`) => {
    const $ = (id) => document.getElementById(prefix + id);
    $('Reset').onclick = () => player.reset();
    $('Back').onclick = () => player.prev();
    $('Fwd').onclick = () => { player.pause(); player.next(); };
    $('End').onclick = () => player.end();
    $('Play').onclick = () => player.toggle();
    $('Speed').onclick = (e) => {
      const b = e.target.closest('button[data-s]');
      if (!b) return;
      OS.$$('button', $('Speed')).forEach((x) => x.classList.toggle('on', x === b));
      player.setSpeed(Number(b.dataset.s));
    };
    const prevState = player.onState;
    player.onState = (p) => {
      prevState(p);
      $('Play').innerHTML = p.playing ? '<i class="fa-solid fa-pause"></i> Pause' : '<i class="fa-solid fa-play"></i> Play';
      $('Pos').textContent = label(p.i, p.max);
    };
    player.onState(player);
  };

  /* ---------------- Motion: reduced-motion flag ---------------- */
  OS.reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- Spring physics ----------------
     Critically-tuned damped spring integrated with requestAnimationFrame.
       OS.spring({ from, to, stiffness, damping, mass, onUpdate, onDone })
     Returns a cancel() function. Falls back to an instant jump under reduced motion. */
  OS.spring = ({ from = 0, to = 1, stiffness = 170, damping = 18, mass = 1, velocity = 0, onUpdate, onDone }) => {
    if (OS.reduced() || typeof requestAnimationFrame === 'undefined') { onUpdate(to); onDone && onDone(); return () => {}; }
    let x = from, v = velocity, last = performance.now(), raf = 0, alive = true;
    const step = (now) => {
      if (!alive) return;
      const dt = Math.min(0.032, (now - last) / 1000); last = now;
      const a = (-stiffness * (x - to) - damping * v) / mass;
      v += a * dt; x += v * dt;
      if (Math.abs(v) < 0.01 && Math.abs(x - to) < 0.01) { onUpdate(to); onDone && onDone(); return; }
      onUpdate(x); raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { alive = false; cancelAnimationFrame(raf); };
  };

  /* ---------------- Magnetic 3D tilt (perspective 1000px) ---------------- */
  OS.tilt = (el, max = 7) => {
    if (!el || el.dataset.tiltBound || OS.reduced() || !matchMedia('(pointer: fine)').matches) return;
    el.dataset.tiltBound = '1';
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      el.classList.add('hovering');
      el.style.transform = `perspective(1000px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg) translate3d(${(px * 6).toFixed(1)}px, ${(py * 6).toFixed(1)}px, 0)`;
    });
    el.addEventListener('pointerleave', () => { el.classList.remove('hovering'); el.style.transform = ''; });
  };

  /* ---------------- FLIP: animate elements to their new layout position ----------------
     const flip = OS.flipStart(elements); ...move DOM...; flip();                          */
  OS.flipStart = (els) => {
    const first = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
    return () => {
      if (OS.reduced()) return;
      first.forEach((r, el) => {
        if (!el.isConnected) return;
        const n = el.getBoundingClientRect();
        const dx = r.left - n.left, dy = r.top - n.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(1.06)` }, { transform: 'none' }],
          { duration: 620, easing: 'cubic-bezier(.2,1.35,.35,1)' });
      });
    };
  };

  /* ---------------- Fly a data packet between two elements ---------------- */
  OS.flyPacket = (fromEl, toEl, label, { color, ink, ms = 650 } = {}) => new Promise((resolve) => {
    if (!fromEl || !toEl || OS.reduced()) return resolve();
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const p = document.createElement('div');
    p.className = 'packet';
    p.textContent = label;
    if (color) p.style.background = color;
    if (ink) p.style.color = ink;
    p.style.left = a.left + a.width / 2 - 20 + 'px';
    p.style.top = a.top + a.height / 2 - 15 + 'px';
    document.body.appendChild(p);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const anim = p.animate([
      { transform: 'translate(0,0) scale(.6)', opacity: 0 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(1.1)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(1)`, opacity: 1 },
    ], { duration: ms, easing: 'cubic-bezier(.3,.8,.3,1)' });
    anim.onfinish = () => { p.remove(); resolve(); };
    anim.oncancel = () => { p.remove(); resolve(); };
  });

  /* ---------------- Audio haptics (Web Audio API, no files) ---------------- */
  OS.sound = (() => {
    let ctx = null, on = false;
    try { on = localStorage.getItem('osl2-sound') === 'on'; } catch (e) { on = false; }
    const ensure = () => {
      if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    };
    const blip = (freq, dur = 0.05, type = 'sine', gain = 0.05, slide = 0) => {
      if (!on) return;
      const c = ensure(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    };
    return {
      get enabled() { return on; },
      set(v) { on = !!v; try { localStorage.setItem('osl2-sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ } if (on) { ensure(); blip(880, 0.06, 'sine', 0.05); } },
      tick() { blip(1320, 0.025, 'square', 0.018); },                 // CPU clock / step
      ok() { blip(660, 0.08, 'sine', 0.05); setTimeout(() => blip(990, 0.1, 'sine', 0.04), 70); },
      fault() { blip(300, 0.12, 'triangle', 0.06, -140); },           // page fault / preemption
      alarm() { [0, 160, 320].forEach((d) => setTimeout(() => blip(520, 0.12, 'sawtooth', 0.04, -200), d)); }, // deadlock
    };
  })();
})();
