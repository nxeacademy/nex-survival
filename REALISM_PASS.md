# Realism Pass — what was tried, what shipped

Imon's complaint (2026-12-07): characters look like boxes, a tree was a
single green cone, houses/village architecture don't look real.

## Route 1 — import real GLB character models: TRIED, did not ship
- Vendored offline engine audit: `js/vendor/babylon.js` (8.6 MB) contains
  **zero** occurrences of `GLTFFileLoader` — the shipped Babylon build has
  no glTF loader plugin, so a `.glb` file cannot be parsed by the game
  (or the .EXE) at all without vendoring a new large loader plugin.
- Reachable sample models checked by HTTP:
  - Khronos `CesiumMan.glb` — HTTP 200, but it is a spacesuit test
    character, **not CC0** (Cesium/Khronos sample licensing), and matches
    neither the design-sheet hero nor any zombie variant.
  - Babylon `Dude` demo model (`assets.babylonjs.com`) — HTTP 200, but a
    demo asset with unclear redistribution terms, and again not a
    hero/zombie match for this game's cast.
- Conclusion: no suitable, genuinely-free, design-matching GLB could be
  downloaded **and loaded** by the shipped engine. Importing a mismatched
  demo character would have made the cast *less* like the design sheet.
- Infrastructure left in place: `js/entities/model-loader.js` probes at
  boot for a glTF plugin + a configured model URL and falls back to the
  procedural bodies. If a licensed hero/zombie GLB is obtained later,
  vendor a glTF loader build, set `GAME.ModelLoader.MODELS`, done.

## Route 2 — detailed procedural models: SHIPPED
- **Hero** (`js/entities/player.js`): sphere head with sphere eyes/nose/
  ears, rounded hood dome, tapered-cylinder torso with shoulder cap,
  two-segment tapered arms (upper + elbow sphere + forearm, sphere
  hands), tapered cylinder legs with knee spheres. Backpack/axe kept.
- **Zombies** (`js/entities/zombie.js` shared builder): tapered-cylinder
  legs/arms/torso (front face kept at the old box depth so all five
  variants' torn-cloth/face detail meshes still sit correctly), neck
  cylinder, faceted-sphere head.
- **Pine trees** (`js/world/pines.js`): five tapered branch cylinders
  radiating from the trunk into the layered cone tiers (branches use the
  already-drawn flare rotation — the 17-draw RNG contract is unchanged).
- **Leafy trees** (`js/world/leafy.js`): two additional branches so the
  canopy sits on a branching trunk.
- **Grass tufts** (`js/world/scatter.js`): the lone green cone in Imon's
  screenshot was the tuft base mesh. It is now a merged cluster of 7
  thin tapered blades fanning outward per tuft (short/tall/dry variants),
  rooted at ground level. Placement, counts and RNG draws unchanged.
- **Houses** (`js/world/houses.js`): stone foundation slab wider than the
  walls + four corner foundation stones (with a matching step-up
  collider), and exposed rafter-tail beam ends under both eaves. Porch,
  beams, log walls, windows/doors already existed and were kept.

## Honest remaining gaps
- Characters are still procedural low-poly — rounded and jointed now,
  not sculpted/rigged like the painted design sheet. Only a licensed
  external model (Route 1, blocked above) closes that fully.
- Zombie heads are faceted icospheres (the shared entity kit's sphere),
  deliberately in the game's low-poly style.
- No new textures were generated; materials are the existing canvas
  textures + flat colours.

## Pass 2 — horror pass: REJECTED by Imon (2026-12-07), direction stopped

A second procedural pass pushed the same route further: layered hero
clothing (shirt under the jacket, belt, knee pads, cargo pockets,
rolled sleeves, backpack bedroll/canteen/glowing lantern, boot heel/
toe/laces, idle breathing), and a horror layer for the zombies
(shared glowing eyes, chest wounds, hunched/tilted heads, longer
arms in `js/entities/zombie.js`, plus per-variant claws, ribs,
cracked plates and spikes in the five variant files). Screenshots:
`screenshots/horror-pass-hero.png`, `horror-pass-zombies.png`,
`horror-pass-night.png`.

**Imon rejected the result completely** — the zombies still read as
useless to him, with visible gaps / detached empty spaces in the
characters. His verdict ends the procedural-tweaking direction: no
more passes that assemble characters from primitives.

State left behind, verified at hand-over:
- All pass-2 files pass `node --check` (player.js, zombie.js, and
  the five `js/entities/zombies/*.js` files).
- The game still runs — the horror-pass screenshots above were
  captured from a live headless run after the final edits.
- Nothing was committed or pushed.

**Next step (separate agent):** replace the procedural characters
with real downloaded free/licensed assets. That work must first
solve the Route-1 blocker from pass 1 — the vendored Babylon build
has no glTF loader — or use an asset format the shipped engine can
actually load.
