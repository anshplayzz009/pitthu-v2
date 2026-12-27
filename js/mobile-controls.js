// Multi-touch layer: floating joystick, camera swipe area and action buttons.
import { Save } from './save.js';

export class MobileControls {
  constructor(controls, hooks) {
    this.controls = controls;
    this.hooks = hooks;
    this.root = document.getElementById('touch');
    this.pointers = new Map();
    this.root.innerHTML = `
      <div class="stick"><div class="knob"></div></div>
      <button class="tb sprint" data-b="sprint">SPRINT</button>
      <button class="tb throw" data-b="throw">THROW</button>
      <button class="tb aim" data-b="aim">AIM</button>
      <button class="tb act" data-b="interact">—</button>
      <button class="tb dodge" data-b="dodge">DODGE</button>`;
    this.stick = this.root.querySelector('.stick');
    this.knob = this.root.querySelector('.knob');
    this.buttons = Object.fromEntries([...this.root.querySelectorAll('.tb')].map(b => [b.dataset.b, b]));
    this.root.addEventListener('pointerdown', e => this.down(e));
    this.root.addEventListener('pointermove', e => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.root.addEventListener(t, e => this.up(e));
    this.root.addEventListener('contextmenu', e => e.preventDefault());
    this.apply();
  }

  apply() {
    const s = Save.data.settings;
    this.root.style.setProperty('--joy', s.joystickSize);
    this.root.style.setProperty('--btn', s.buttonSize);
    this.root.style.setProperty('--op', s.opacity);
    this.root.classList.toggle('lefty', s.leftHanded);
  }

  show(on) {
    this.root.hidden = !on;
    if (!on) this.reset();
  }

  reset() {
    this.pointers.clear();
    const t = this.controls.touch;
    t.moveX = t.moveY = 0; t.throwHeld = false; t.sprintToggle = false; t.aimToggle = false;
    this.stick.classList.remove('on');
    this.stick.style.left = this.stick.style.top = '';
    this.knob.style.transform = '';
    Object.values(this.buttons).forEach(b => b.classList.remove('held'));
  }

  down(e) {
    e.preventDefault();
    if (this.hooks.skip()) return;
    const btn = e.target.closest('.tb')?.dataset.b;
    const t = this.controls.touch;
    let p = { type: btn || 'look', x: e.clientX, y: e.clientY };
    if (!btn) {
      const lefty = Save.data.settings.leftHanded;
      const stickSide = lefty ? e.clientX > innerWidth * 0.58 : e.clientX < innerWidth * 0.42;
      if (stickSide && ![...this.pointers.values()].some(q => q.type === 'stick')) {
        p.type = 'stick';
        this.stick.classList.add('on');
        this.stick.style.left = e.clientX + 'px'; this.stick.style.top = e.clientY + 'px';
      }
    } else {
      this.buttons[btn].classList.add('held');
      if (btn === 'sprint') { t.sprintToggle = !t.sprintToggle; }
      if (btn === 'aim') t.aimToggle = !t.aimToggle;
      if (btn === 'throw') t.throwHeld = true;
      if (btn === 'interact' || btn === 'dodge') this.controls.edges[0].add(btn);
      try { navigator.vibrate?.(12); } catch { /* optional */ }
    }
    this.pointers.set(e.pointerId, p);
    try { this.root.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  }

  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    if (p.type === 'stick') {
      const max = 56 * Save.data.settings.joystickSize;
      let dx = e.clientX - p.x, dy = e.clientY - p.y;
      const d = Math.hypot(dx, dy);
      if (d > max) { dx *= max / d; dy *= max / d; }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const dead = d < max * 0.16;
      this.controls.touch.moveX = dead ? 0 : dx / max;
      this.controls.touch.moveY = dead ? 0 : -dy / max;
    } else if (p.type === 'look' || p.type === 'throw') {
      // dragging the throw button steers the aim with the same thumb
      this.controls.lookDX += (e.clientX - p.x) * 1.35;
      this.controls.lookDY += (e.clientY - p.y) * 1.35;
      p.x = e.clientX; p.y = e.clientY;
    }
  }

  up(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    const t = this.controls.touch;
    if (p.type === 'stick') {
      t.moveX = t.moveY = 0;
      this.stick.classList.remove('on');
      this.stick.style.left = this.stick.style.top = '';
      this.knob.style.transform = '';
    } else if (this.buttons[p.type]) {
      this.buttons[p.type].classList.remove('held');
      if (p.type === 'throw') t.throwHeld = false;
    }
  }

  // called every frame with the current context
  refresh({ actLabel, canThrow, canDodge }) {
    const t = this.controls.touch;
    if (!canThrow) t.aimToggle = false;
    const act = this.buttons.interact;
    if (act.textContent !== (actLabel || '—')) act.textContent = actLabel || '—';
    act.classList.toggle('dim', !actLabel);
    this.buttons.throw.classList.toggle('dim', !canThrow);
    this.buttons.aim.classList.toggle('dim', !canThrow);
    this.buttons.aim.classList.toggle('lit', t.aimToggle);
    this.buttons.sprint.classList.toggle('lit', t.sprintToggle);
    this.buttons.dodge.classList.toggle('dim', !canDodge);
  }
}
