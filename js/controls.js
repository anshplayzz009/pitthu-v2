// Keyboard, mouse and gamepad. Touch input (mobile-controls.js) writes into the same state.
const blank = () => ({ moveX: 0, moveY: 0, sprint: false, throwHeld: false, aim: false, interact: false, dodge: false, pass: false });

export class Controls {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks;           // { isPlaying(), pause(), skip() }
    this.keys = new Set();
    this.mouse = { left: false, right: false };
    this.lookDX = 0; this.lookDY = 0;
    this.touch = { ...blank(), sprintToggle: false, aimToggle: false };
    this.edges = [new Set(), new Set()];
    this.padPrev = [];
    this.twoPlayer = false;

    addEventListener('keydown', e => {
      if (!hooks.isPlaying()) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Slash'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Escape') hooks.pause();
      if ((e.code === 'Space' || e.code === 'Enter') && hooks.skip()) return;
      if (e.code === 'KeyE') this.edges[0].add('interact');
      if (e.code === 'Space') this.edges[0].add('dodge');
      if (e.code === 'KeyQ') this.edges[0].add('pass');
      if (e.code === 'Period') this.edges[1].add('interact');
      if (e.code === 'Slash') this.edges[1].add('dodge');
      if (e.code === 'Comma') this.edges[1].add('pass');
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());

    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || !hooks.isPlaying()) return;
      if (hooks.skip()) return;
      if (document.pointerLockElement !== canvas && !this.twoPlayer) {
        try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* not allowed here */ }
      }
      if (e.button === 0) this.mouse.left = true;
      if (e.button === 2) this.mouse.right = true;
    });
    addEventListener('mousedown', e => {
      if (!hooks.isPlaying()) return;
      if (e.button === 2 && e.target === canvas) this.mouse.right = true;
      if (e.button === 0 && e.target === canvas) this.mouse.left = true;
    });
    addEventListener('mouseup', e => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    addEventListener('mousemove', e => {
      if (!hooks.isPlaying()) return;
      if (document.pointerLockElement === canvas || this.mouse.left || this.mouse.right) {
        this.lookDX += e.movementX || 0; this.lookDY += e.movementY || 0;
      }
    });
    let locked = false;
    document.addEventListener('pointerlockchange', () => {
      const now = document.pointerLockElement === canvas;
      if (locked && !now && hooks.isPlaying()) hooks.pause();
      locked = now;
    });
  }

  clear() {
    this.keys.clear(); this.mouse.left = this.mouse.right = false;
    Object.assign(this.touch, blank(), { sprintToggle: false, aimToggle: false });
    this.edges.forEach(e => e.clear());
    this.lookDX = this.lookDY = 0;
  }

  releasePointer() { if (document.pointerLockElement) document.exitPointerLock(); }

  _pad() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const p = pads[0];
    if (!p) return null;
    const dead = v => Math.abs(v) < 0.18 ? 0 : v;
    const down = i => !!p.buttons[i]?.pressed;
    const edge = i => down(i) && !this.padPrev[i];
    const out = {
      moveX: dead(p.axes[0] || 0), moveY: -dead(p.axes[1] || 0), lookX: dead(p.axes[2] || 0), lookY: dead(p.axes[3] || 0),
      sprint: down(5) || down(10), aim: down(6), throwHeld: down(7) || down(2),
      interact: edge(0), dodge: edge(1), pass: edge(4) || edge(3), pause: edge(9)
    };
    this.padPrev = p.buttons.map(b => b.pressed);
    return out;
  }

  // Returns the input for each human and clears one-shot presses.
  read(dt) {
    const k = c => this.keys.has(c) ? 1 : 0;
    const two = this.twoPlayer;
    const a = blank();
    a.moveX = k('KeyD') - k('KeyA') + (two ? 0 : k('ArrowRight') - k('ArrowLeft')) + this.touch.moveX;
    a.moveY = k('KeyW') - k('KeyS') + (two ? 0 : k('ArrowUp') - k('ArrowDown')) + this.touch.moveY;
    a.sprint = !!(k('ShiftLeft') || (!two && k('ShiftRight'))) || this.touch.sprintToggle;
    a.throwHeld = this.mouse.left || this.touch.throwHeld || !!k('KeyF');
    a.aim = this.mouse.right || this.touch.aimToggle || !!k('KeyR');
    for (const n of ['interact', 'dodge', 'pass']) a[n] = this.edges[0].has(n);

    const b = blank();
    if (two) {
      b.moveX = k('ArrowRight') - k('ArrowLeft'); b.moveY = k('ArrowUp') - k('ArrowDown');
      b.sprint = !!k('ShiftRight'); b.throwHeld = !!(k('Enter') || k('NumpadEnter'));
      for (const n of ['interact', 'dodge', 'pass']) b[n] = this.edges[1].has(n);
    }

    const pad = this._pad();
    if (pad) {
      const t = two ? b : a;
      t.moveX += pad.moveX; t.moveY += pad.moveY;
      for (const n of ['sprint', 'throwHeld', 'aim', 'interact', 'dodge', 'pass']) t[n] = t[n] || pad[n];
      if (!two) { this.lookDX += pad.lookX * 620 * dt; this.lookDY += pad.lookY * 420 * dt; }
      if (pad.pause) this.hooks.pause();
    }
    const look = { dx: this.lookDX, dy: this.lookDY };
    this.lookDX = this.lookDY = 0;
    this.edges.forEach(e => e.clear());
    return { p1: a, p2: b, look };
  }
}
