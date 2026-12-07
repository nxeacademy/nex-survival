# PLAN.md — Nex Survival: 3D Low-Poly Survival Game (PC .EXE)

## Goal
A 3D low-poly survival game for PC only, delivered as a Windows .EXE.
Built with Babylon.js + Electron, pushed to a new GitHub repo under the user's
account (nxeacademy), with the .EXE produced by a GitHub Actions Windows
build and attached to a GitHub Release for download.
Target visual style: as close as possible to the approved low-poly concept
images (push the limit; ~80% likeness is a target, not a measured guarantee).

## Tech & Delivery
- Engine/rendering: Babylon.js (WebGL) inside Electron (Chromium)
- Engine decision (v2, per user's "use each where it is best" request):
  Three.js and Babylon.js cannot run in the same scene — two renderers means
  two canvases, two cameras and two scene graphs, so a Babylon character
  cannot stand inside a Three.js world (depth, lighting and collision break).
  So the game uses ONE runtime engine, chosen where it matters most:
  - Babylon.js: animated zombies/animals (best animated-mesh performance),
    built-in physics (Havok) for collision, built-in GUI for the HUD/menus
  - The techniques where Three.js scored best are applied inside Babylon.js
    instead: chunk terrain generation, instanced meshes for trees/rocks
    (Babylon supports instancing too), distance LOD and fog to keep the
    static world fast
  - Asset pipeline (engine-independent): generated image textures, glTF
    models — the same files would work in either engine
- Language: JavaScript / HTML / CSS
- Repo: new GitHub repository, source + PLAN.md + README
- Build: electron-builder via GitHub Actions (windows-latest runner)
- Output: Windows .EXE installer + portable .EXE in GitHub Releases
- No APK, no mobile, no multiplayer in this scope

## World
- Chunk system: terrain generates ahead of the player, unloads behind,
  so the world feels large without loading everything at once
- Terrain: rolling green hills, high mountains with snow caps, a river and
  a lake, dirt roads
- Village: 5–6 wooden houses, fences, crates, a watchtower, campfires
- Nature: pine trees, leafy trees, bushes, rocks, grass tufts — dense near
  the player, lighter far away (LOD by distance)

## Detail (to approach the concept images)
- Generated images used as textures: grass, dirt, wood planks, stone, roof
- Generated sky image / skybox, warm sunlight, soft shadows, distance fog
- Day–night cycle: morning / noon / sunset / night lighting, moon at night
- Water with light shimmer; terrain colour by height (green > rock > snow)
- Colour grading matched to the concept images

## UI (clean, like the concept images — nothing extra on screen)
- Bottom-left: Health bar (red), Stamina bar (yellow), Hunger bar
- Bottom-right: inventory slots with icons — Wood, Stone, Food, Berries
- Top-right: small mini-map
- Top-left: Day counter, time, weather
- Centre: small crosshair only
- Everything else lives in menus (Esc / pause)

## Player & PC Controls (PC only)
- THIRD-PERSON (changed by Imon 2026-12-07): visible hero character
  (green hooded jacket, brown backpack, axe — see
  assets/character-design-sheet.webp), camera behind/above the character
  with collision so it doesn't clip through walls/trees
- WASD move, Mouse look, Shift run, Space jump
- E interact / pick up, Left Click attack / chop / mine
- I or Tab inventory, Esc pause menu with settings
- Collision with houses, trees, rocks; wading through shallow water

## Enemies & Animals
- Zombies: fewer by day, more at night; wander > chase on sight > attack in
  range (drains health); drop loot/score
  FIVE variants (Imon 2026-12-07, designs in
  assets/character-design-sheet.webp), each with its own physics
  (size/speed/mass/health/damage) and its own behaviour ("soul"):
  1. Shambler — grey torn clothes, slow, arms forward, 3 axe hits
  2. Runner — red sports clothes, fast sprint chase, less health
  3. Brute — huge overalls build, very slow, high health/damage, knockback
  4. Raincoat — yellow raincoat, stooped, erratic zigzag movement
  5. Night Stalker — black torn clothes, glowing eyes, night only,
     quiet/stealthy, fast when unseen
  All NPCs move autonomously (wander/idle/graze/flee/chase states) and
  use the same collision resolver as the player
- Deer: graze, flee from noise/proximity; hunting gives Raw Meat
- Wolves: in forest areas; attack if the player gets too close
- Rabbits and birds: ambient only (birds fly overhead)

## Survival Systems
- Stats: Health 100, Stamina 100, Hunger 100 at start
- Running drains stamina; hunger falls over time; hunger at 0 drains health
- Gathering: Wood from trees, Stone from rocks, Berries from bushes,
  Raw Meat from deer
- Cooking: Raw Meat at a campfire -> Cooked Meat (restores more)
- Objective: survive as many days as possible
- Game over screen: days survived, zombies killed, items gathered

## Audio (user requirement: every effect must work properly and sound realistic)
- Source: real recorded sounds from royalty-free libraries (e.g. Freesound /
  Pixabay Sound Effects, licence-checked and credited in README) — not
  synthetic beeps. Where a recording cannot be used, layered Web Audio
  synthesis is the fallback, marked as such.
- 3D spatial audio via Babylon.js sound: volume falls with distance,
  direction follows the source (a zombie groaning behind you sounds behind
  you), campfire crackle grows as you approach.
- Full effect list, each wired to its game event and tested:
  footsteps (different on grass, dirt road, wood floor, shallow water),
  running breath/stamina pant, axe swing + tree chop + tree fall,
  rock mining, berry picking, item pickup, eating/drinking, cooking sizzle,
  zombie groan/chase/attack/death, deer call + flee, wolf growl/how/attack,
  rabbit/bird ambience, river and lake water, wind, rain-free day ambience,
  night crickets, campfire crackle, UI clicks, inventory open/close,
  low-health heartbeat, game-over sting, menu music (soft, looped)
- Controls: Master / Music / Effects volume sliders in settings, mute key (M)
- No missing or silent events: an audio checklist is verified before release

## Graphics Settings (in pause/settings menu)
- Low: shadows off, short view distance, thicker fog
- Medium: basic shadows, medium view distance
- High: soft shadows, long view distance, more props/trees

## Save
- Best score (days/kills) and settings saved locally by the Electron app

## Build & Release Steps (after user approval)
1. Create the game source (Babylon.js scene, gameplay, UI, settings)
2. Generate and apply texture/sky images
3. Add Electron wrapper (main.js, package.json, electron-builder config)
4. Create GitHub repo and push source + this PLAN.md
5. GitHub Actions (windows-latest) builds the .EXE
6. Publish a GitHub Release with the .EXE attached; share the download link
7. Fix build errors from the Actions log and re-run until the release is live

## Out of Scope
- APK / mobile, multiplayer, photorealistic graphics, vehicles/guns,
  talking NPCs, a hand-made 8000x8000 m map (chunk generation instead)

## Approval
Approved by the user on 2026-12-07 ("হ্যাঁ শুরু করো"). Build in progress.
