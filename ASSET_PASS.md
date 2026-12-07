# ASSET PASS — real downloaded character models (2026-12-07)

Imon's verdict on the procedural characters was final: box/rounded-
primitive heroes and zombies are over. This pass replaces them with
real, rigged, animated CC0 models downloaded from free sources. No
procedural body is visible for the hero or any zombie variant any
more (the procedural builders remain in code only as a load-failure
fallback, so the game can never break if a file goes missing).

## 1. Engine fix — glTF loading now works offline

Pass 1's blocker: the vendored `js/vendor/babylon.js` contained no
`GLTFFileLoader`, so no `.glb` could ever load.

- Downloaded from the official Babylon CDN (https://cdn.babylonjs.com):
  - `babylon.js` — verified **byte-identical** to the already-vendored
    core (Babylon **v9.38.1**, 8,963,369 bytes), so the core was kept.
  - `loaders/babylonjs.loaders.min.js` — **new**, 885,848 bytes, same
    version, now vendored at `js/vendor/babylonjs.loaders.min.js` and
    loaded in `index.html` right after the core.
- Verified in the running game: `BABYLON.GLTFFileLoader` is defined
  and `SceneLoader.LoadAssetContainerAsync` loads every model below.
  Everything is local — the Electron/.EXE build stays fully offline.

## 2. The models (all CC0 1.0 — details in `assets/models/CREDITS.md`)

| In game | File | Model / pack | Size |
|---|---|---|---|
| Hero | `assets/models/hero.glb` | KayKit **Rogue_Hooded** — hooded survivor with cape, belt and knife (Adventurers pack, Kay Lousberg) | 2,471,888 B |
| Shambler | `assets/models/zombie-male.glb` | Quaternius **Zombie_Male** (Ultimate Animated Characters) | 1,691,836 B |
| Runner | `assets/models/zombie-female.glb` | Quaternius **Zombie_Female** (same pack) | 1,986,996 B |
| Brute | `assets/models/skeleton-warrior.glb` | KayKit **Skeleton_Warrior** — armoured undead with horned helmet (Skeletons pack) | 3,456,416 B |
| Raincoat | `assets/models/skeleton-mage.glb` | KayKit **Skeleton_Mage** — hooded, robed undead (the closest free match to the raincoat silhouette) | 3,354,724 B |
| Stalker | `assets/models/skeleton-rogue.glb` | KayKit **Skeleton_Rogue** — hooded undead rogue | 3,420,124 B |

Sources: KayKit packs from the official KayKit GitHub repos (pinned
commits, license files vendored alongside as
`assets/models/LICENSE-kaykit.txt` /
`LICENSE-kaykit-skeletons.txt`); Quaternius GLBs via the Cinevva CDN
mirror of the CC0 packs (quaternius.com lists the pack as CC0).
**All five zombie variants are genuinely different models** — no
re-tints or scale-only copies. The KayKit files were trimmed with
glTF-Transform to the clips the game uses (Idle/Walk/Run/Attack/
Death/Hit/Jump), which cut ~1.2 MB per file; geometry, skin and
materials untouched (CC0 permits this).

Sources tried and skipped: Poly Pizza (no suitable rigged zombie/
survivor characters in its CC0 set), Quaternius' own site (downloads
route through Google Drive), Kenney's character packs (blocky
mini-figures — wrong style next to the KayKit/Quaternius set).

## 3. Integration (`js/entities/model-loader.js`, rewritten)

- Each model loads once into a cached `AssetContainer`; every hero/
  zombie instance is cloned from it via `instantiateModelsToScene`.
- The imported `__root__` carries Babylon's handedness conversion
  (Y-180° quaternion + −1 Z scale). An earlier attempt overwrote that
  scale and mirrored the models — now all game transforms live on a
  holder node and the conversion is never touched. Measured result:
  every model faces +Z in entity space, exactly like the old bodies,
  so movement, rotation, colliders, the spawner and all five variant
  behaviours/physics work unchanged.
- Grounding: each model is scaled to a target height (hero 1.88 m,
  zombies 1.82 m × the variant's own scale — the Brute towers as
  designed) and lifted by its measured bounding-box minimum, so feet
  sit exactly on the ground. No floating, no sunk feet, no gaps.
- Animations are driven by the game's real state each frame:
  idle / walk / run by actual speed, attack one-shots on the swing /
  bite moment (`1H_Melee_Attack_Chop`, `Punch`), jump for the hero,
  and the model's own Death clip on kill (the spawner's procedural
  fall-over is skipped for model zombies). One-shot clips lock out
  locomotion until they finish, so nothing blends into mush.
- KayKit ships every class prop in the hand slots; the hero's
  crossbows/throwable are hidden, the knife stays. Skeleton weapons
  stay — armed undead are the point.
- Hooks: `player.js` (hero swap + clip driving), `zombie.js` (per-
  variant swap, locomotion + attack clips), `spawner.js` (death
  clip), `main.js` (probe comment). If a load ever fails, that entity
  keeps its procedural body instead of vanishing.

## 4. Proof

Headless run (same CDP screenshot method as previous passes):

- `screenshots/asset-pass-hero.png` — the KayKit Rogue_Hooded in the
  village, face to camera, idle clip playing, knife in hand, feet on
  the path.
- `screenshots/asset-pass-zombies.png` — all five variants in a row,
  fronts to camera: Quaternius Zombie Male, Skeleton Mage, Skeleton
  Warrior brute (horned helmet, glowing eyes, sword up), Quaternius
  Zombie Female, Skeleton Rogue — hero visible behind them.
- Live behaviour checks in the same session: a chasing shambler
  reported `shambler_Walk playing=true` at speed 3; a killed shambler
  played `shambler_Death`. All 43 game JS files pass `node --check`.

## 5. Honest gaps

- The models are stylised low-poly (KayKit/Quaternius house style) —
  they are real modelled/rigged characters, not photoreal scans; no
  free CC0 source offers photoreal rigged zombies.
- "Raincoat" is a robed skeleton mage, not a literal yellow raincoat
  — it is the closest genuinely-free hooded/robed undead model found;
  its yellow-raincoat colour identity from the procedural version is
  gone. The variant's stats/behaviour (stooped speed, zigzag) are
  unchanged.
- Deer/wolves/rabbits/birds are still the procedural animals — this
  pass covered the hero and zombies, per the order.
- Model files add ~16.4 MB to the game folder. Before any future
  GitHub snapshot push they will need the same `.b64` treatment as
  the other binaries (the snapshot channel is text-only); pushing
  was out of scope here and nothing was pushed or committed.
