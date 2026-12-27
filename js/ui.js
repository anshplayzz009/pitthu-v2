// Menus, HUD and every piece of DOM interface.
import { Save } from './save.js';
import { Audio3 } from './audio.js';
import { COLORS, OUTFITS, BALLS, MAPS, CHARACTERS, RIVALS, DEFAULT_RULES, RULE_OPTIONS, CHAOS_NAMES, xpForLevel } from './config.js';

const hex = n => '#' + n.toString(16).padStart(6, '0');
const $ = (s, el = document) => el.querySelector(s);
const cap = s => s[0].toUpperCase() + s.slice(1);

export const mapUnlocked = m => Save.level >= m.level || RIVALS.some(r => r.map === m.id && Save.data.beaten.includes(r.id));

export function rulesLine(r) {
  return `${r.teamSize} v ${r.teamSize} · first to ${r.pointsToWin} · ${r.attempts} throws · ${r.roundTime}s rounds · ${cap(r.difficulty)} · ${CHAOS_NAMES[r.chaos]}`;
}

const RULES_HTML = r => `<ul class="rules">
  <li><b>${r.teamSize} v ${r.teamSize}</b>. First team to <b>${r.pointsToWin}</b> points wins.</li>
  <li>Attackers get <b>${r.attempts} throws</b> to knock the stones down. A clean catch by a defender (before the ball bounces) costs one extra throw.</li>
  <li>Then rebuild all seven, biggest first, within <b>${r.roundTime}s</b> to score 1 point.</li>
  <li>A player hit by the ball is out until the next round. Whole team out = no point.</li>
  <li>The ball holder can only walk, so pass it. Defenders may not enter the circle round the stones.</li>
  <li>Teams swap sides after every round.${r.matchTime ? ` Match ends at ${r.matchTime} minutes (tie = sudden death).` : ''}</li>
  <li>Chaos: <b>${CHAOS_NAMES[r.chaos]}</b> · AI: <b>${cap(r.difficulty)}</b></li>
</ul>`;

const CHAOS_HTML = `<div class="cards small">
  <div><b>🐄 Gauri the cow</b><span>Strolls about. Blocks you and the ball. Cannot be hurried.</span></div>
  <div><b>🐕 Sheru the dog</b><span>Steals the ball. Defenders: run up and SHOO him.</span></div>
  <div><b>🐒 Bandar</b><span>Grabs your next stone. Attackers: chase him to get it back.</span></div>
  <div><b>🛺 Auto-rickshaw</b><span>Red stripe and honking. Get out of the stripe.</span></div>
  <div><b>🩴 Sharma Aunty</b><span>Break her matka, lose the ball or stand idle, and a chappal flies. Dodge late.</span></div>
  <div><b>🍌 Peels and puddles</b><span>Run over one and you fall. Walk and you are fine.</span></div>
  <div><b>☕ Cutting chai</b><span>Run through the glass for 7 seconds of turbo.</span></div>
  <div><b>💡 Power cut and Mummy</b><span>Lights go out. Players get called home for dinner.</span></div>
</div>`;

const CONTROLS_HTML = `<table class="keys">
  <tr><th>Action</th><th>PC</th><th>Phone</th></tr>
  <tr><td>Move</td><td>W A S D</td><td>Left joystick</td></tr>
  <tr><td>Camera</td><td>Mouse</td><td>Swipe right side</td></tr>
  <tr><td>Sprint</td><td>Shift</td><td>SPRINT (on/off)</td></tr>
  <tr><td>Aim</td><td>Right mouse</td><td>AIM, or drag THROW</td></tr>
  <tr><td>Throw</td><td>Hold and release left mouse (or F)</td><td>Hold and release THROW</td></tr>
  <tr><td>Interact / shoo</td><td>E</td><td>The context button</td></tr>
  <tr><td>Dodge</td><td>Space</td><td>DODGE</td></tr>
  <tr><td>Pass</td><td>Q</td><td>PASS (context button)</td></tr>
  <tr><td>Pause</td><td>Esc</td><td>❚❚</td></tr>
</table>
<p class="note">Player 2 (Custom match, keyboard): arrows move, Enter throw, Right Shift sprint, . interact, / dodge, , pass. A gamepad also works.</p>`;

export class UI {
  constructor(game) {
    this.game = game;
    this.root = $('#ui');
    this.hud = $('#hud');
    this.screen = null; this.back = 'main';
    this.custom = { ...DEFAULT_RULES, map: 'village', time: 'auto', homeColor: null, awayColor: null, rivalId: 'strikers', twoPlayer: null };
    this.practiceMap = 'village';
    this.msgTimer = 0; this.talkTimer = 0;
    this.buildHUD();
    const click = e => {
      const t = e.target.closest('[data-act]');
      if (!t || t.disabled) return;
      Audio3.unlock(); Audio3.play('click');
      this.act(t.dataset.act, t.dataset.arg, t);
    };
    this.root.addEventListener('click', click);
    this.hud.addEventListener('click', click);
    this.root.addEventListener('input', e => {
      const key = e.target.dataset.set;
      if (!key) return;
      Save.data.settings[key] = Number(e.target.value);
      Save.write(); game.applySettings();
    });
  }

  // ---------- menu screens ----------
  show(name) {
    this.screen = name;
    this.root.hidden = !name;
    this.root.className = name ? `screen-${name}` : '';
    this.hud.hidden = !!name || !this.game.match;
    if (!name) { this.root.innerHTML = ''; return; }
    this.root.innerHTML = this['view_' + name]();
    this.root.scrollTop = 0;
  }

  refresh() {
    const panel = $('.panel', this.root), y = panel?.scrollTop || 0;
    this.show(this.screen);
    const p = $('.panel', this.root);
    if (p) p.scrollTop = y;
  }

  panel(title, body, { back = true, wide = false } = {}) {
    return `<div class="panel${wide ? ' wide' : ''}"><header>${back ? '<button class="ghost" data-act="back">‹ Back</button>' : ''}<h2>${title}</h2></header>${body}</div>`;
  }

  view_main() {
    const d = Save.data, lv = Save.level, a = xpForLevel(lv), b = xpForLevel(lv + 1);
    const btn = (label, go, cls = '') => `<button class="menu ${cls}" data-act="${go === 'quick' ? 'quick' : 'go'}" data-arg="${go}">${label}</button>`;
    return `<div class="mainmenu">
      <div class="title"><h1>PITTHU</h1><h3>SEVEN STONES</h3><p>Gully Chaos Edition · cows, chappals and zero rules of mercy</p></div>
      <div class="buttons">
        ${btn('▶ Quick Match', 'quick', 'primary')}
        ${btn('🏆 Tournament', 'tournament')}
        ${btn('🎯 Practice', 'practice')}
        ${btn('🛠 Custom Match', 'custom')}
        ${btn('🧢 Character', 'character')}
        ${btn('⚙ Settings', 'settings')}
        ${btn('❓ How to Play', 'howto')}
        ${btn('🎮 Controls', 'controls')}
      </div>
      <div class="level">Level ${lv}<i><b style="width:${Math.round((d.xp - a) / (b - a) * 100)}%"></b></i>${d.xp} XP · ${d.stats.wins} wins</div>
    </div>`;
  }

  view_howto() {
    return this.panel('How to Play', `
      <ol class="steps">
        <li><b>Knock down.</b> Hold THROW. The power rises and falls; release when the aim marker sits on the stones.</li>
        <li><b>Rebuild.</b> Pick up stones and place them on the glowing outline, biggest first, while dodging.</li>
        <li><b>Defend.</b> Grab the ball, pass it around and hit the builders before the tower is done.</li>
      </ol>
      <h4>Rules</h4>${RULES_HTML(DEFAULT_RULES)}
      <h4>Gully Chaos</h4>${CHAOS_HTML}
      <h4>Controls</h4>${CONTROLS_HTML}`, { wide: true });
  }

  view_controls() { return this.panel('Controls', CONTROLS_HTML, { wide: true }); }

  view_tournament() {
    const beaten = Save.data.beaten;
    const open = Math.min(beaten.length, RIVALS.length - 1);
    const rows = RIVALS.map((r, i) => {
      const locked = i > open && !beaten.includes(r.id);
      return `<button class="rival" data-act="tour" data-arg="${r.id}" ${locked ? 'disabled' : ''}>
        <i style="background:${hex(r.color)}"></i>
        <span><b>${i + 1}. ${r.name}</b><small>${r.style} · ${MAPS.find(m => m.id === r.map).name} · ${cap(r.difficulty)} · ${CHAOS_NAMES[i > 2 ? 'tadka' : 'masala']}</small></span>
        <em>${beaten.includes(r.id) ? '✔ beaten' : locked ? '🔒' : 'Play ›'}</em></button>`;
    }).join('');
    return this.panel('Tournament', `<p class="note">Beat all five teams, one by one. First to 3 points.${beaten.length === RIVALS.length ? ' <b>You are the champion!</b>' : ''}</p>${rows}`, { wide: true });
  }

  mapChips(selected, act) {
    return `<div class="chips">${MAPS.map(m => {
      const ok = mapUnlocked(m);
      return `<button class="chip${m.id === selected ? ' on' : ''}" data-act="${act}" data-arg="${m.id}" ${ok ? '' : 'disabled'}>${ok ? '' : '🔒 '}${m.name}${ok ? '' : ` (Lv ${m.level})`}</button>`;
    }).join('')}</div>`;
  }

  view_practice() {
    return this.panel('Practice', `<p class="note">No score, no clock. Aim, rebuild, and switch on the dodge drill or the chaos whenever you like.</p>
      ${this.mapChips(this.practiceMap, 'pmap')}<button class="menu primary" data-act="practice">Start practice</button>`);
  }

  view_custom() {
    const c = this.custom;
    const row = (label, key, value) => `<div class="row"><label>${label}</label><div class="stepper"><button data-act="step" data-arg="${key}:-1">‹</button><span>${value}</span><button data-act="step" data-arg="${key}:1">›</button></div></div>`;
    const colorName = id => id ? COLORS.find(k => k.id === id).name : 'Default';
    const pad = !matchMedia('(pointer: coarse)').matches || (navigator.getGamepads?.() || []).some?.(Boolean);
    return this.panel('Custom Match', `
      ${this.mapChips(c.map, 'cmap')}
      ${row('Team size', 'teamSize', c.teamSize)}
      ${row('Points to win', 'pointsToWin', c.pointsToWin)}
      ${row('Throws per turn', 'attempts', c.attempts)}
      ${row('Round time', 'roundTime', c.roundTime + 's')}
      ${row('Match time limit', 'matchTime', c.matchTime ? c.matchTime + ' min' : 'Off')}
      ${row('AI difficulty', 'difficulty', cap(c.difficulty))}
      ${row('Gully chaos', 'chaos', CHAOS_NAMES[c.chaos])}
      ${row('Time of day', 'time', cap(c.time))}
      ${row('Opponents', 'rivalId', RIVALS.find(r => r.id === c.rivalId).name)}
      ${row('Your colour', 'homeColor', colorName(c.homeColor))}
      ${row('Their colour', 'awayColor', colorName(c.awayColor))}
      ${pad ? row('Second player', 'twoPlayer', c.twoPlayer === 'same' ? 'Teammate' : c.twoPlayer === 'opp' ? 'Opponent' : 'Off') : ''}
      <button class="menu primary" data-act="rulescreen">Review rules ›</button>`, { wide: true });
  }

  view_rules() {
    const o = this.pending;
    return this.panel('Match rules', `<p class="note">${o.label}</p>${RULES_HTML(o.rules)}<button class="menu primary" data-act="begin">Play!</button>`, { wide: true });
  }

  view_character() {
    const c = Save.data.character, lv = Save.level;
    const chip = (act, id, label, on, need, style = '') => `<button class="chip${on ? ' on' : ''}" data-act="${act}" data-arg="${id}" ${lv >= need ? '' : 'disabled'} ${style}>${label}${lv >= need ? '' : ` 🔒${need}`}</button>`;
    return this.panel('Character', `
      <h4>Player</h4><div class="chips">${CHARACTERS.map(d => chip('char', d.id, d.name, d.id === c.id, 1)).join('')}</div>
      <h4>Outfit</h4><div class="chips">${OUTFITS.map(d => chip('outfit', d.id, d.name, d.id === c.outfit, d.level)).join('')}</div>
      <h4>Team colour</h4><div class="chips">${COLORS.map(d => chip('color', d.id, `<i style="background:${hex(d.hex)}"></i>${d.name}`, d.id === c.color, d.level)).join('')}</div>
      <h4>Ball</h4><div class="chips">${BALLS.map(d => chip('ball', d.id, `<i style="background:${hex(d.hex)}"></i>${d.name}`, d.id === c.ball, d.level)).join('')}</div>
      <p class="note">You are level ${lv}. Win, rebuild and hit targets to unlock more.</p>`);
  }

  view_settings() {
    const s = Save.data.settings;
    const range = (label, key, min, max) => `<div class="row"><label>${label}</label><input type="range" data-set="${key}" min="${min}" max="${max}" step="0.05" value="${s[key]}" aria-label="${label}"></div>`;
    const toggle = (label, key) => `<div class="row"><label>${label}</label><button class="chip${s[key] ? ' on' : ''}" data-act="toggle" data-arg="${key}">${s[key] ? 'On' : 'Off'}</button></div>`;
    return this.panel('Settings', `
      <div class="row"><label>Graphics</label><div class="chips">${['low', 'medium', 'high'].map(q => `<button class="chip${s.quality === q ? ' on' : ''}" data-act="quality" data-arg="${q}">${cap(q)}</button>`).join('')}</div></div>
      <p class="note">Low also caps the game at 30 FPS to keep phones cool.</p>
      ${range('Camera sensitivity', 'sensitivity', 0.4, 2)}
      ${range('Joystick size', 'joystickSize', 0.7, 1.4)}
      ${range('Button size', 'buttonSize', 0.7, 1.3)}
      ${range('Control opacity', 'opacity', 0.3, 1)}
      ${toggle('Left-handed layout', 'leftHanded')}
      ${toggle('Aim assist', 'aimAssist')}
      ${range('Music volume', 'music', 0, 1)}
      ${range('Sound effects', 'sfx', 0, 1)}
      ${toggle('Spoken commentator', 'voice')}
      <button class="menu" data-act="fullscreen">Toggle full screen</button>
      <button class="menu danger" data-act="reset">${this.confirmReset ? 'Tap again to erase progress' : 'Reset progress'}</button>`);
  }

  view_pause() {
    return `<div class="panel compact"><h2>Paused</h2>
      <p class="note">${this.game.match.practice ? 'Practice' : rulesLine(this.game.match.rules)}</p>
      <button class="menu primary" data-act="resume">Resume</button>
      <button class="menu" data-act="restart">Restart</button>
      <button class="menu" data-act="go" data-arg="settings">Settings</button>
      <button class="menu" data-act="go" data-arg="howto">How to Play</button>
      <button class="menu" data-act="quit">Main Menu</button></div>`;
  }

  view_end() {
    const { match: m, info } = this.result, s = m.stats;
    const mins = Math.floor(s.duration / 60), secs = String(Math.floor(s.duration % 60)).padStart(2, '0');
    const row = (label, a) => `<tr><td>${a[0]}</td><th>${label}</th><td>${a[1]}</td></tr>`;
    const tour = m.cfg.mode === 'tournament';
    const next = tour && info.won && RIVALS[RIVALS.findIndex(r => r.id === m.cfg.rivalId) + 1];
    return `<div class="panel wide end">
      <h2>${info.champion ? '🏆 Tournament champions!' : `${m.sides[m.winner].name} win!`}</h2>
      <div class="final"><span style="color:${hex(m.sides[0].color)}">${m.scores[0]}</span> – <span style="color:${hex(m.sides[1].color)}">${m.scores[1]}</span></div>
      <table class="stats"><tr><th>${m.sides[0].name}</th><th></th><th>${m.sides[1].name}</th></tr>
        ${row('Stones knocked down', s.stones)}${row('Successful rebuilds', s.rebuilds)}${row('Players tagged', s.tags)}${row('Successful throws', [`${s.hits[0]}/${s.throws[0]}`, `${s.hits[1]}/${s.throws[1]}`])}
      </table>
      <p class="note">Match time ${mins}:${secs} · +${info.xp} XP${info.levelUp ? ` · <b>Level ${info.levelUp} unlocked new things!</b>` : ''}</p>
      <div class="endbuttons">
        <button class="menu primary" data-act="restart">Play Again</button>
        ${next ? `<button class="menu primary" data-act="tour" data-arg="${next.id}">Next Match: ${next.name}</button>` : ''}
        <button class="menu" data-act="quit">Main Menu</button>
      </div></div>`;
  }

  showEnd(match, info) { this.result = { match, info }; this.endHUD(); this.show('end'); }

  // ---------- actions ----------
  act(name, arg) {
    const g = this.game, c = Save.data.character;
    switch (name) {
      case 'go':
        if (this.screen === 'main' || this.screen === 'pause') this.back = this.screen;
        this.confirmReset = false;
        this.show(arg);
        if (arg === 'character') g.showPreview();
        break;
      case 'back':
        if (this.screen === 'character') g.hidePreview();
        if (this.screen === 'rules') return this.show('custom');
        this.show(this.back);
        break;
      case 'quick': g.start({ mode: 'quick', map: 'village', rivalId: 'tigers', rules: {} }); break;
      case 'tour': {
        const i = RIVALS.findIndex(r => r.id === arg), r = RIVALS[i];
        this.pending = { mode: 'tournament', rivalId: r.id, map: r.map, rules: { ...DEFAULT_RULES, pointsToWin: 3, difficulty: r.difficulty, chaos: i > 2 ? 'tadka' : 'masala' }, label: `Tournament match ${i + 1}: vs ${r.name} (${r.style})` };
        this.back = 'tournament';
        g.endMatch();
        g.start(this.pending);
        break;
      }
      case 'pmap': this.practiceMap = arg; this.refresh(); break;
      case 'practice': g.start({ mode: 'practice', map: this.practiceMap, rivalId: 'strikers', rules: {} }); break;
      case 'cmap': this.custom.map = arg; this.refresh(); break;
      case 'step': {
        const [key, dir] = arg.split(':');
        const lists = {
          ...RULE_OPTIONS, time: ['auto', 'morning', 'afternoon', 'evening', 'golden', 'night'], rivalId: RIVALS.map(r => r.id),
          homeColor: [null, ...COLORS.filter(k => Save.unlocked(k)).map(k => k.id)], awayColor: [null, ...COLORS.map(k => k.id)],
          twoPlayer: [null, 'same', 'opp']
        };
        const list = lists[key];
        this.custom[key] = list[(list.indexOf(this.custom[key]) + Number(dir) + list.length) % list.length];
        this.refresh();
        break;
      }
      case 'rulescreen': {
        const k = this.custom;
        const rules = Object.fromEntries(Object.keys(DEFAULT_RULES).map(key => [key, k[key]]));
        this.pending = { mode: 'custom', map: k.map, time: k.time, rivalId: k.rivalId, homeColor: k.homeColor, awayColor: k.awayColor, twoPlayer: k.twoPlayer, rules, label: `${MAPS.find(m => m.id === k.map).name} vs ${RIVALS.find(r => r.id === k.rivalId).name}` };
        this.show('rules');
        break;
      }
      case 'begin': g.start(this.pending); break;
      case 'char': case 'outfit': case 'color': case 'ball': {
        c[name === 'char' ? 'id' : name] = arg;
        Save.write(); this.refresh(); g.showPreview();
        break;
      }
      case 'quality': Save.data.settings.quality = arg; Save.write(); g.applySettings(); this.refresh(); break;
      case 'toggle': Save.data.settings[arg] = !Save.data.settings[arg]; Save.write(); g.applySettings(); this.refresh(); break;
      case 'fullscreen':
        if (document.fullscreenElement) document.exitFullscreen?.();
        else document.documentElement.requestFullscreen?.()?.catch?.(() => {});
        break;
      case 'reset':
        if (this.confirmReset) { Save.reset(); this.confirmReset = false; } else this.confirmReset = true;
        this.refresh();
        break;
      case 'resume': g.resume(); break;
      case 'restart': g.restart(); break;
      case 'quit': g.showMenu(); break;
      case 'pause': g.pause(); break;
      case 'skip': g.skipCine(); break;
      case 'portrait': g.portraitOk = true; g.checkRotate(); break;
      case 'p-reset': g.match.startRound(); break;
      case 'p-ball': if (!g.match.drill) { g.match.shotInAir = false; g.match.give(g.match.humans[0]); } break;
      case 'p-drill': {
        const on = g.match.toggleDrill();
        $('[data-act="p-drill"]', this.hud).textContent = `Dodge drill: ${on ? 'on' : 'off'}`;
        break;
      }
      case 'p-power': {
        const v = g.cyclePower();
        $('[data-act="p-power"]', this.hud).textContent = `Power: ${v == null ? 'manual' : Math.round(v * 100) + '%'}`;
        break;
      }
      case 'p-chaos': {
        const on = g.toggleChaos();
        $('[data-act="p-chaos"]', this.hud).textContent = `Chaos: ${on ? 'on' : 'off'}`;
        break;
      }
    }
  }

  // ---------- in-game HUD ----------
  buildHUD() {
    this.hud.innerHTML = `
      <div class="board"><div class="side s0"><span class="nm"></span><b></b><div class="dots"></div></div>
        <div class="mid"><div class="clock"></div><div class="round"></div></div>
        <div class="side s1"><b></b><span class="nm"></span><div class="dots"></div></div></div>
      <div class="msg"></div>
      <div class="stones"><div class="pips">${'<i></i>'.repeat(7)}</div><span></span><small></small></div>
      <button class="pause" data-act="pause" aria-label="Pause">❚❚</button>
      <div class="practice"><button data-act="p-reset">↻ Restart</button><button data-act="p-ball">Get ball</button><button data-act="p-drill">Dodge drill: off</button><button data-act="p-power">Power: manual</button><button data-act="p-chaos">Chaos: off</button></div>
      <div class="talk"></div>
      <div class="prompt"></div>
      <div class="power"><i></i><span>POWER</span></div>
      <div class="cross"></div>
      <div class="count"></div>
      <div class="intro"></div>
      <button class="skip" data-act="skip">Skip ›</button>`;
    const q = s => $(s, this.hud);
    this.el = {
      s0: q('.s0'), s1: q('.s1'), clock: q('.clock'), round: q('.round'), msg: q('.msg'), stones: q('.stones'), pips: [...this.hud.querySelectorAll('.pips i')],
      placed: q('.stones span'), ball: q('.stones small'), practice: q('.practice'), talk: q('.talk'), prompt: q('.prompt'), power: q('.power'), powerFill: q('.power i'),
      cross: q('.cross'), count: q('.count'), intro: q('.intro'), skip: q('.skip')
    };
    this.cache = new Map();
  }

  set(el, value, prop = 'textContent') {
    const key = el, old = this.cache.get(key) || {};
    if (old[prop] !== value) { el[prop] = value; old[prop] = value; this.cache.set(key, old); }
  }

  startHUD(m) {
    this.cache.clear();
    this.hud.hidden = false;
    this.el.practice.hidden = !m.practice;
    this.hud.classList.toggle('is-practice', m.practice);
    for (const [i, el] of [[0, this.el.s0], [1, this.el.s1]]) {
      $('.nm', el).textContent = m.sides[i].name;
      el.style.setProperty('--team', hex(m.sides[i].color));
      $('b', el).textContent = '0';
    }
    const reset = { 'p-drill': 'Dodge drill: off', 'p-power': 'Power: manual', 'p-chaos': 'Chaos: off' };
    for (const [k, v] of Object.entries(reset)) $(`[data-act="${k}"]`, this.hud).textContent = v;
    this.el.msg.className = 'msg'; this.el.talk.className = 'talk'; this.el.count.textContent = ''; this.el.intro.innerHTML = '';
  }

  endHUD() {
    this.hud.hidden = true;
    this.powerCut(false);
    try { speechSynthesis?.cancel(); } catch { /* not available */ }
  }

  updateHUD(m, dt) {
    const E = this.el, you = m.humans[0], st = this.game.stones;
    const clock = m.practice ? 'PRACTICE' : m.phase === 'rebuild' ? String(Math.ceil(m.clock)) : m.phase === 'throw' ? String(Math.ceil(Math.max(0, m.shotClock))) : '–';
    this.set(E.clock, clock);
    E.clock.classList.toggle('low', m.phase === 'rebuild' && !m.practice && m.clock < 10);
    const tm = m.rules.matchTime ? ` · ${Math.floor(m.matchClock / 60)}:${String(Math.floor(m.matchClock % 60)).padStart(2, '0')}` : '';
    this.set(E.round, m.practice ? '' : m.phase === 'throw' ? `Round ${m.round} · ${m.attemptsLeft} throw${m.attemptsLeft === 1 ? '' : 's'}${tm}` : `Round ${m.round}${tm}`);
    for (const [i, el] of [[0, E.s0], [1, E.s1]]) {
      this.set($('b', el), String(m.scores[i]));
      const team = m.team(i);
      this.set($('.dots', el), team.map(p => `<i class="${p.out ? 'out' : ''}"></i>`).join('') + `<em>${m.attacking === i ? 'ATTACK' : 'DEFEND'}</em>`, 'innerHTML');
    }
    const placed = st.placed;
    E.stones.hidden = false;
    E.pips.forEach((p, i) => p.classList.toggle('on', i < placed));
    this.set(E.placed, `${placed}/7 stones`);
    const b = m.ball;
    this.set(E.ball, b.stolen ? '🐕 Sheru has the ball!' : b.holder ? `● Ball: ${b.holder === you ? 'YOU' : b.holder.name}` : '○ Ball is loose');

    const act = m.getAction(you);
    const canThrow = m.canThrow(you) && !you.busy;
    let prompt = '';
    if (you.out && !m.practice) prompt = 'You are out. Watching your team…';
    else if (act) prompt = (this.game.touchOn ? '' : act.type === 'pass' ? 'Q · ' : 'E · ') + act.hint;
    else if (canThrow && !you.aiming) prompt = this.game.touchOn ? 'Hold THROW and release on target' : 'Hold left click, release on target';
    this.set(E.prompt, prompt);
    E.power.hidden = !you.aiming && !m.humans[1]?.aiming;
    const thrower = m.humans.find(h => h.aiming);
    if (thrower) E.powerFill.style.height = `${Math.round((thrower.charging ? thrower.power : m.lockedPower ?? 0.55) * 100)}%`;
    E.skip.hidden = !this.game.rig.cine?.consume;
    this.game.mobile.refresh({ actLabel: act?.label, canThrow, canDodge: you.dodgeCd <= 0 && !you.out });

    if (this.msgTimer > 0 && (this.msgTimer -= dt) <= 0) E.msg.className = 'msg';
    if (this.talkTimer > 0 && (this.talkTimer -= dt) <= 0) E.talk.className = 'talk';
    // warn about an incoming ball
    if (m.phase === 'rebuild' && m.isAttacker(you) && !you.out && b.live && this.msgTimer <= 0) {
      const dx = you.x - b.pos.x, dz = you.z - b.pos.z;
      if (dx * b.vel.x + dz * b.vel.z > 0 && Math.hypot(dx, dz) < 9) this.message('Ball approaching!');
    }
  }

  message(text, big) {
    const el = this.el.msg;
    el.textContent = text;
    el.className = 'msg show' + (big ? ' big' : '');
    this.msgTimer = big ? 2.6 : 1.9;
  }

  commentary(text) {
    const el = this.el.talk;
    el.textContent = '🎙 ' + text;
    el.className = 'talk show';
    this.talkTimer = 3.6;
    const s = Save.data.settings;
    if (!s.voice || s.sfx <= 0 || !window.speechSynthesis) return;
    try {
      if (speechSynthesis.speaking) return;
      const u = new SpeechSynthesisUtterance(text.replace(/["!]+/g, m => m[0] === '!' ? '!' : ''));
      u.lang = 'en-IN'; u.rate = 1.12; u.pitch = 1.1; u.volume = Math.min(1, s.sfx);
      speechSynthesis.speak(u);
    } catch { /* the caption is enough */ }
  }

  countdown(text) {
    const el = this.el.count;
    el.textContent = text;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }

  crosshair(p) {
    const el = this.el.cross;
    el.style.display = p ? 'block' : 'none';
    if (p) { el.style.transform = `translate(${p.x}px, ${p.y}px)`; el.classList.toggle('hot', p.hot); }
  }

  introCard(m) {
    this.el.intro.innerHTML = m ? `<div><h3>${m.sides[0].name} <span>vs</span> ${m.sides[1].name}</h3><p>${rulesLine(m.rules)}</p><p class="note">Hit the stones, rebuild all seven, survive the gully. Tap to skip.</p></div>` : '';
    this.el.skip.hidden = !m;
  }

  scored(team) {
    if (team < 0) return;
    const el = $('b', team ? this.el.s1 : this.el.s0);
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }

  fade() {
    const el = $('#fade');
    el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  }

  powerCut(on) { $('#dark').classList.toggle('on', on); }

  rotate(on) {
    const el = $('#rotate');
    el.hidden = !on;
    if (on && !el.dataset.ready) {
      el.dataset.ready = '1';
      el.querySelector('button').addEventListener('click', () => this.act('portrait'));
    }
  }
}
