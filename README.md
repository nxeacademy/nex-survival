# 🏕️ Nex Survival

A 3D low-poly survival game for **PC only**, built with **Babylon.js** and
wrapped in **Electron** so it ships as a Windows **.EXE** (portable + installer)
via GitHub Actions. Gather by day — survive the zombies by night.

![style](https://img.shields.io/badge/style-low--poly-green) ![platform](https://img.shields.io/badge/platform-Windows%20PC-blue) ![engine](https://img.shields.io/badge/engine-Babylon.js-orange)

## Features

- **Third-person hero** — a visible low-poly survivor (green hooded jacket,
  brown backpack, blue jeans, boots, axe in hand — see
  `assets/character-design-sheet.webp`) with limb-swing walk/run animation,
  a jump pose and an axe-chop animation. The camera orbits behind/above the
  hero and pulls in automatically so it never clips through terrain, walls
  or trees.
- **Chunk-based procedural world** — terrain generates ahead of you and
  unloads behind: rolling hills, snow-capped mountains (plus a landmark peak),
  a winding river, a lake, and a dirt road through the village.
- **Designed village** — 6 wooden houses along the road (with enterable
  interiors and door gaps), a central campfire plaza at the spawn clearing,
  a watchtower, fences, crate stacks, and scattered campfires.
- **Solid collision for everything** — see *Collision* below.
- **Day–night cycle** with sunrise/sunset colours, fog, shadows, moonlight.
- **Survival systems** — Health / Stamina / Hunger, gathering (wood, stone,
  berries, meat), cooking at campfires, escalating nights: more and tougher
  zombies each day, faster hunger.
- **Five zombie variants** — each with its own size, speed, health, damage,
  mass and behaviour (see below). Plus deer (graze/flee, give Raw Meat),
  wolves (attack up close), rabbits and birds for ambience.
- **Clean HUD** in the concept-image layout — bottom-left stat bars,
  bottom-right inventory slots, top-right minimap, top-left day/time,
  centre crosshair only.
- **Menu artwork** — the loading screen and main menu show a generated
  low-poly village valley image (`assets/menu-background.webp`) under a dark
  gradient; the in-game HUD keeps the live 3D scene.
- **Graphics settings** — Low / Medium / High (shadow quality, view distance,
  fog, prop density) plus Master/Music/Effects volume sliders.
- **Local save** — best day/kills and your settings persist (localStorage).
- **No internet needed** — Babylon.js is **vendored locally**
  (`js/vendor/babylon.js`, official UMD build), so the game and the shipped
  .EXE run fully offline.
- **Full menu flow** — loading screen with tips → main menu → How to Play →
  Settings → intro objective → pause → game-over stats.

## Zombie variants

Designs: `assets/character-design-sheet.webp`. Definitions live in
`js/entities/zombie.js` (`GAME.ZombieVariants`); every variant moves through
the same collision resolver as the player.

| Variant | Look | Physics | Behaviour ("soul") |
|---|---|---|---|
| **Shambler** | grey torn clothes | 1.0× scale, 3 HP, slow | the classic: arms forward, wanders, chases on sight |
| **Runner** | red sportswear + shorts | 0.95×, 2 HP, light | sprint chase (5.2–5.6 m/s), fast weak hits |
| **Brute** | huge, brown overalls | 1.6× scale, radius 0.72, 10 HP, mass 4 | very slow, heavy damage; **its hits knock you back**, and its mass shrugs off axe knockback and shoving. Spawns from Day 2 |
| **Raincoat** | yellow raincoat + hood, stooped | 0.95×, 3 HP | **erratic zigzag approach** — hard to line up a swing |
| **Night Stalker** | black torn clothes + hood, **glowing green eyes** | 1.0×, 4 HP | **night only**, near-silent; sprints while you aren't looking, creeps when watched; slips away at dawn |

## Controls (PC, third-person)

| Input | Action |
|---|---|
| WASD | Move (camera-relative) |
| Mouse | Orbit the camera around your hero (pointer lock) |
| Shift | Run |
| Space | Jump |
| Left Click | Axe attack / chop / mine |
| E | Pick berries / cook at a campfire |
| F | Eat food (cooked first, then raw, then berries) |
| I / Tab | Inventory |
| M | Mute |
| Esc | Pause & settings |

## Collision — how it works

One shared resolver (`GAME.Collision` in `js/world/collision.js`) moves
**the player and every NPC**, so nothing walks through anything:

| Object | Collider | Behaviour |
|---|---|---|
| Trees | circle at trunk | solid wall |
| Rocks | circle with a top height | **step-able**: tops ≤ 0.62 m above your feet are walked up; taller rocks block; you can also jump and land on top |
| Berry bushes | circle | solid |
| House walls | thin boxes (door gap left open) | solid; interiors are enterable |
| House floors / watchtower platform / crates | box with top height | platforms you can step or land onto |
| Fences | thin boxes (0.17 m half-thickness) | solid, anti-tunnelling |
| Watchtower legs | circles; the platform collider is `overhead` so you can walk underneath | solid |
| Campfires | circle (stone ring) | solid |
| Terrain | analytic height function + platform tops | ground support everywhere |
| Zombies / deer / wolves / rabbits | same resolver + **mass-weighted** mutual separation | they collide with all of the above too, and refuse deep water |

The third-person camera uses the same registry (`overlapsSolid`) to pull in
before it would enter a wall, tree or hillside.

All solid meshes also carry Babylon `checkCollisions = true` with
`scene.collisionsEnabled = true`. Gameplay movement uses the custom resolver
because Babylon's ellipsoid mover has no step-up behaviour for rocks.
*Known limit:* soft ground cover (instanced grass tufts) is intentionally
non-solid — it is grass, not a structure. Roofs are overhead and carry no
ground collider (their walls do).

## Audio

Almost every sound is a **real, licence-checked recording** bundled under
`assets/audio/` (CC0 / public-domain sources — Kenney, OpenGameArt,
Wikimedia Commons; per-file credits in `assets/audio/CREDITS.md`). The
`GAME.SOUNDS` manifest in `js/systems/audio.js` marks them
`recorded: true` with their file paths; the Web Audio engine decodes and
plays them with the same spatial chain, and falls back to the original
layered synthesis if a file ever fails to load. The one exception is the
cooking sizzle (`cook`), which remains synthesized — no licence-safe
sizzle recording was reachable without an account. **No event is
silent** — every entry below is wired to its game event, with distance
attenuation and stereo direction for world sounds:

footsteps (grass / dirt / wood floor / water), panting, axe swing, chop,
tree fall, mining, rock break, berry pick, pickup, eat, drink, cooking
sizzle, zombie groan / chase snarl / attack / death, deer call / flee snort,
wolf growl / howl / attack, rabbit hops, bird chirps, wind loop, river/lake
water loop, night crickets, campfire crackle (proximity), low-health
heartbeat, UI clicks, inventory open/close, new-day chime, game-over sting,
and a soft pad music loop.

## Project layout

Component-based: one focused file per system, loaded by `index.html` in
dependency order over a shared `GAME` namespace (no bundler). Babylon.js is
vendored, so there are no external requests at runtime.

```
index.html                  markup only; loads every CSS/JS file in order
main.js                     Electron window (root)
package.json                electron-builder config (portable + NSIS .EXE;
                            files globs include assets/ so the menu art ships)
assets/
  menu-background.webp      loading-screen + main-menu background art
  character-design-sheet.webp  hero + zombie variant design reference
css/
  variables.css             palette + typography variables
  base.css                  reset, canvas, shared utilities
  menus.css                 screen shell, logo, buttons, panels, menu art
  screens.css               loading, settings forms, inventory, game over
  hud.css                   HUD panels, stat bars, toast, objective, hint
  inventory.css             HUD inventory slots
  minimap.css               minimap frame
js/
  vendor/babylon.js         Babylon.js UMD build, vendored (offline .EXE)
  core/
    config.js               SAVE_KEY, graphics presets, default settings
    utils.js                maths, deterministic noise/RNG, DOM helper
    state.js                localStorage save + shared session state GAME.S
    input.js                keyboard/mouse, pointer lock, yaw/pitch, hooks
  world/
    collision.js            GAME.Collision registry + resolver (step-up)
    terrain.js              geography constants, heightAt, chunk ground mesh
    textures.js             procedural canvas textures
    sky.js                  sky dome, sun/moon lights, day-night, time text
    water.js                following water sheet + sparkle scroll
    vegetation.js           trees, rocks, berry bushes, grass tufts
    village.js              houses, fences, crates, watchtower, campfires
    chunks.js               GAME.World facade: materials, chunk streaming
  entities/
    spawner.js              GAME.Entities facade: registry, movement,
                            mass-weighted separation, populations, damage
    zombie.js               GAME.ZombieVariants: Shambler / Runner / Brute /
                            Raincoat / Night Stalker — builders, AI, anim
    deer.js                 deer builder, graze/flee AI
    wolf.js                 wolf builder, chase/attack AI
    ambient.js              rabbits + birds
    player.js               third-person hero: model, animation, camera,
                            controller (same collision resolver)
  systems/
    audio.js                Web Audio engine + GAME.SOUNDS manifest
    survival.js             hunger/health rules + incoming damage/knockback
    inventory.js            eating + inventory panel content
    harvesting.js           axe targeting, chop/mine, berries, cooking, loot
  ui/
    hud.js                  stat bars, chips, day/time, toast, objective
    minimap.js              canvas mini-map (river, lake, fires, entities)
    menus.js                button wiring, settings pairs, applyGraphics
    screens.js              screen flow + run lifecycle (start/pause/over)
  main.js                   bootstrap: engine setup, loading, wiring, loop
.github/workflows/build.yml Windows build on GitHub Actions
PLAN.md                     the approved design plan
COLLISION_QA.md / DESIGN_QA.md  QA reports the code follows
```

## Run locally (browser)

Any static server works, e.g.:

```bash
npx serve .        # or: python -m http.server 8000
```

Then open the page. No internet connection is needed — Babylon.js and all
assets are local files.

## Build the .EXE

Locally (Windows, or via CI):

```bash
npm install
npm run dist       # writes portable + installer .EXE to dist/
npm start          # run in Electron without packaging
```

On GitHub: pushing to `main` runs `.github/workflows/build.yml` on a Windows
runner and uploads the .EXE as a build artifact; pushing a `v*` tag also
publishes it to a GitHub Release.

> **Binary assets as text:** this repo is published through a text-only
> channel, so binary assets (menu art, the recorded `.ogg` sounds,
> screenshots) are stored as `<path>.b64` base64 text files next to their
> targets. Run `npm run decode-assets` once after cloning to restore the
> real binaries — `npm run dist` does it automatically before packaging.

## Notes / deviations from PLAN.md

- HUD/menus are DOM/CSS (crisper, matches the concept layout exactly) rather
  than Babylon GUI; Babylon.js powers all 3D, physics-style collision and
  spatial-audio calculations.
- Audio: bundled real recordings for 36 of 37 sounds (see above and
  `assets/audio/CREDITS.md`); only the cooking sizzle is synthesized.
- Collidable props are individual meshes with shared materials (needed so
  individual trees/rocks can be harvested and removed); only soft grass
  tufts use instancing.
- Weather is fixed "Clear" (rain was out of scope); the HUD shows day phase.
