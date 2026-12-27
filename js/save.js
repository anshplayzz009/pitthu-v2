// localStorage persistence. Works (without saving) if storage is blocked.
import { levelForXp } from './config.js';

const KEY = 'pitthu-seven-stones-v1';
const isTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const DEFAULTS = {
  settings: {
    quality: isTouch ? 'medium' : 'high', sensitivity: 1, joystickSize: 1, buttonSize: 1,
    opacity: 0.7, leftHanded: false, voice: true, music: 0.35, sfx: 0.8, aimAssist: true
  },
  character: { id: 'arjun', outfit: 'jersey', color: 'saffron', ball: 'red' },
  xp: 0,
  beaten: [],
  stats: { matches: 0, wins: 0, rebuilds: 0, tags: 0, knockdowns: 0, tournaments: 0 }
};

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      settings: { ...DEFAULTS.settings, ...raw.settings },
      character: { ...DEFAULTS.character, ...raw.character },
      xp: Number(raw.xp) || 0,
      beaten: Array.isArray(raw.beaten) ? raw.beaten : [],
      stats: { ...DEFAULTS.stats, ...raw.stats }
    };
  } catch {
    return JSON.parse(JSON.stringify(DEFAULTS));
  }
}

export const Save = {
  data: load(),
  write() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* private mode */ }
  },
  get level() { return levelForXp(this.data.xp); },
  unlocked(item) { return this.level >= item.level; },
  reset() {
    const settings = this.data.settings;
    this.data = JSON.parse(JSON.stringify(DEFAULTS));
    this.data.settings = settings;
    this.write();
  }
};
