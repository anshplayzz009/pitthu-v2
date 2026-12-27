# PITTHU: Seven Stones (Gully Chaos Edition)

A 3D Pitthu / Lagori / Satoliya game for phones and computers, built with HTML, CSS,
JavaScript and Three.js. Knock down seven stones, rebuild them under fire, and survive a
cow, a ball-stealing dog, a monkey, auto-rickshaws and Sharma Aunty's chappal.

No build step, no server, no accounts. All models, textures and sounds are generated in
code, so there is no `assets` folder. Progress is saved in the browser (localStorage).

## How to play
1. **Knock down:** hold THROW. Power rises and falls; release when the marker is on the stones.
2. **Rebuild:** pick up stones and place them biggest first on the glowing outline.
3. **Defend:** grab the ball, pass it, and hit the builders before they finish.

| Action | PC | Phone |
|---|---|---|
| Move | WASD | Left joystick |
| Camera | Mouse | Swipe right side |
| Sprint | Shift | SPRINT (on/off) |
| Aim | Right mouse | AIM, or drag THROW |
| Throw | Hold/release left mouse or F | Hold/release THROW |
| Interact / shoo | E | Context button |
| Dodge | Space | DODGE |
| Pass | Q | Context button |
| Pause | Esc | Pause button |

Two players (Custom Match, on a computer or with a gamepad): player 2 uses arrows, Enter,
Right Shift, `.`, `/` and `,`.

## Put it on GitHub Pages from an Android phone
1. Download the zip and extract it with your Files app.
2. In Chrome open github.com, sign in, then menu (⋮) > **Desktop site**.
3. **+** > **New repository**. Name it `pitthu-seven-stones`, choose **Public**, tick **Add a README**, create.
4. **Add file > Upload files**: choose `index.html`, `style.css`, `README.md`. **Commit changes**.
5. **Add file > Create new file**: type `js/keep.txt` as the name, type any letter, commit.
6. Open the `js` folder, then **Add file > Upload files**: select every `.js` file from the
   extracted `js` folder (22 files). Commit.
7. **Settings > Pages**: Source = *Deploy from a branch*, Branch = `main`, folder `/ (root)`, **Save**.
8. Wait a minute or two, then open `https://YOUR-USERNAME.github.io/pitthu-seven-stones/`.

The `.nojekyll` file is optional here. If your Files app hides it, create an empty file named
`.nojekyll` with **Create new file**.

## Test on a computer
The game must be served over http (opening `index.html` directly will not work):

    cd pitthu-seven-stones
    python3 -m http.server 8000

Open `http://localhost:8000`. An internet connection is needed the first time to fetch
Three.js 0.160.0 from jsDelivr (unpkg is the fallback).

## Project layout
| File | What it does |
|---|---|
| `js/main.js` | Starts the game |
| `js/game.js` | Renderer, frame loop, cameras moments, input to players |
| `js/match.js` | Rules, rounds, scoring, tagging |
| `js/config.js` | All numbers and content: rules, AI levels, teams, maps, characters, unlocks |
| `js/player.js` | Movement, dodge, throw charge |
| `js/ai.js` | Teammate and opponent behaviour |
| `js/chaos.js` | Cow, dog, monkey, auto, aunty, traps, power cuts |
| `js/quips.js` | Commentary lines |
| `js/ball.js`, `js/stones.js`, `js/physics.js` | Ball and stone physics |
| `js/characters.js`, `js/build.js` | Character models, animation, mesh building |
| `js/environments.js` | The five grounds |
| `js/camera.js`, `js/controls.js`, `js/mobile-controls.js` | Camera and input |
| `js/ui.js`, `style.css` | Menus and HUD |
| `js/audio.js`, `js/effects.js`, `js/save.js`, `js/lib.js` | Sound, particles, saving, Three.js loader |

## Add a map
1. In `js/environments.js`, add a function to `MAP_BUILDERS`, for example `rooftop(env) {...}`.
   Set `env.time`, create `env.ground = ground(...)`, then add props with `env.b.box(...)`,
   `house(...)`, `tree(...)`. Use `env.obstacle(x, z, radius, height)` for solid things.
2. Add `{ id: 'rooftop', name: 'Rooftop', desc: '...', level: 5 }` to `MAPS` in `js/config.js`.

The playing area is set by `FIELD` in `js/config.js`; keep scenery outside it.

## Add a character
Add an entry to `CHARACTERS` in `js/config.js`:

    { id: 'riya', name: 'Riya', skin: 0xc68a62, hair: 'braid', hairColor: 0x1b1210,
      legs: 0x26324a, shoe: 0xffffff, height: 0.98 }

Hair can be `short`, `spiky`, `ponytail`, `braid`, `patka` or `cap`. New hair or outfit styles
go in `js/characters.js`.

## Make it easier or harder
- In game: **Custom Match** > AI difficulty and Gully chaos (Classic, Masala, Full Tadka).
- In code: `DEFAULT_RULES` and `DIFFICULTY` in `js/config.js`; hazard timers in `resetTimers()` in `js/chaos.js`.
