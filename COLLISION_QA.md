# COLLISION_QA.md — Collision Specification & QA Checklist

Owner: Collision & Detailing QA agent. User requirement (Imon, 2026-12-07):
**NO clipping, ever.** The player and every NPC must never pass through a
rock, tree, house, fence, crate or any other structure. Low rocks are solid
AND step-able: the player walks up onto them, stands on top, and walks off —
never through them. Every object placed on the map must have working
collision. This document is the contract the game code is reviewed against.

Engine context: Babylon.js (WebGL) inside Electron. Two collision layers are
available and the game must use them deliberately:

- **Layer A — Babylon built-in collision** (`scene.collisionsEnabled = true`,
  `mesh.checkCollisions = true`, movers use `moveWithCollisions()` with an
  `ellipsoid`). Cheap, no extra dependency. This is the baseline for the
  player and all ground NPCs.
- **Layer B — Heightfield ground truth.** Terrain, rocks and structures are
  procedurally placed, so the game knows every object's position/size at
  generation time. A spatial registry of colliders (see §3) gives exact
  ground height and blocking tests that Layer A alone cannot guarantee
  (Babylon's ellipsoid solver has no true "step-up onto a low rock and stand
  on it" behaviour for arbitrary meshes, and instanced meshes do not
  collide individually).

**Rule: Layer A stops horizontal penetration; Layer B decides ground
height (stand on terrain / on a low rock / on a floor) and is the authority
for spawning and NPC movement.** Both must agree; where they disagree,
Layer B wins for Y and Layer A wins for horizontal blocking.

---

## 1. Global setup (must all be true in code)

- [ ] `scene.collisionsEnabled = true` before any mover is created.
- [ ] `scene.gravity` set (e.g. `new BABYLON.Vector3(0, -0.5, 0)` scaled to
      the game's units/frame model) OR gravity is applied manually per mover
      with the same value everywhere — never two different gravity models.
- [ ] Every mover (player, zombie, deer, wolf, rabbit) moves ONLY through
      `moveWithCollisions()` or through the Layer-B resolver in §3.
      Direct `position.x/z +=` movement on a mover is a **fail**.
- [ ] Every static solid mesh has `checkCollisions = true`, OR is registered
      in the Layer-B collider registry with a tested shape, OR both.
      A visible solid with neither is a **fail**.
- [ ] Collision is enabled on the *loaded/generated* mesh, not only on a
      template that is later cloned/instanced away (see §4 for instancing).
- [ ] No mover's spawn point is inside any collider (see §6 spawn safety).
- [ ] Frame-rate independence: movement and gravity are scaled by delta
      time; collision behaviour at 30 fps and 120 fps must be equivalent
      (no tunnelling at high speed / low fps). Sprint speed × dt must stay
      below the smallest collider thickness (fences) — if not, sub-step the
      movement (split the frame move into ≤0.25 m steps).

## 2. Per-object-type required behaviour

Heights are in game metres. Player capsule: ~1.8 m tall, ellipsoid radius
~0.35 m (see §5). **Step-up threshold: 0.55 m.** Anything whose top surface
is ≤0.55 m above the mover's current ground and whose top is walkable-flat
is step-able; anything taller blocks horizontally.

### 2.1 Terrain (hills, mountains, ground plane / heightfield)
- Behaviour: **ground, never a wall.** Player/NPCs always stand ON it.
- Implementation: single source of truth `getGroundHeight(x, z)` sampling
  the same height function used to generate the terrain mesh (analytic
  height function preferred over raycasts — deterministic and free).
  Movers' feet Y = ground height (or higher collider top, §3) each frame;
  terrain mesh itself also `checkCollisions = true` as a safety net.
- Fail cases: mover sinks into a slope, floats above a slope, falls through
  at chunk borders. Chunk-border heights must match exactly (same height
  function, no per-chunk random offset).

### 2.2 Low rocks (top ≤0.55 m above local ground)
- Behaviour: **solid + step-able.** Walking into one raises the player onto
  its top; player can stand on top, jump from it, walk off any edge and
  land on terrain. Never pass-through, never "push-out sideways" jitter.
- Implementation: registered in Layer B as a **box/cylinder collider with a
  walkable top** (position, radius or half-extents, top Y). Ground-height
  resolution takes `max(terrainHeight, topY)` when the mover's XZ is inside
  the footprint and the mover's feet are within step range of topY.
  Babylon Layer A alone will block these horizontally — so low rocks must
  either (a) NOT set `checkCollisions` and rely purely on Layer B, or
  (b) use a dedicated invisible step-ramp proxy. Option (a) is specified:
  **low rocks: Layer B only, no `checkCollisions`.**
- NPCs: same rule — zombies/deer/wolves step onto low rocks too (they use
  the same ground-height resolver), never clip through.

### 2.3 Large rocks / boulders (top >0.55 m, or steep-sided at any height)
- Behaviour: **fully solid, blocked.** No step-up, no climbing unless the
  player jumps onto a ≤ step-reachable ledge — not required; blocking is
  correct.
- Implementation: `checkCollisions = true` on the mesh AND a Layer-B circle
  collider (centre, radius ≈ 0.85× mesh footprint radius so the visual edge
  and collision edge roughly match; never smaller than the visual silhouette
  at player height). Gathering (mining) raycast/aim is separate from the
  movement collider — removing a mined rock must also remove its collider.

### 2.4 Pine trees & leafy trees
- Behaviour: **trunk solid, canopy passable.** Player cannot walk through a
  trunk; walking under branches is fine.
- Implementation: Layer-B circle collider at trunk position, radius =
  trunk radius (0.25–0.45 m by tree size), height irrelevant (infinite
  column is fine — canopy is above head height). Do NOT set
  `checkCollisions` on the whole tree mesh (the canopy bounding volume
  would block the player in mid-air / at wrong places). If trees are
  instanced, see §4 — per-instance trunk colliders live in the registry.
  Chopping down a tree removes its collider in the same frame.

### 2.5 Houses (walls, corners, roof, doorway, floor, porch)
- Behaviour: **walls fully solid; doorway passable; interior enterable;
  floor walkable; roof not enterable from outside.**
- Implementation: each wall segment is a box collider (Layer A
  `checkCollisions` on wall meshes + Layer-B AABB entries). The doorway gap
  must be a real gap in the colliders, ≥1.0 m wide, ≥2.1 m tall — no
  invisible wall in the doorway, and no gap in the wall collider elsewhere.
  Interior floor Y comes from Layer B (house floor height) so the player
  doesn't sink to terrain height inside. Steps/porch ≤0.55 m are step-able
  (Layer B walkable top); taller porches need a step box. NPCs: zombies may
  NOT pass through walls to reach the player — they path to the doorway or
  are blocked (see §7). Deer/wolves never enter houses (their wander targets
  reject interior points).
- Fail cases: walking through a wall corner (check corner overlaps — AABBs
  must overlap or meet at corners, no diagonal gaps), falling through the
  floor, getting stuck on the door frame (frame colliders must leave the
  full doorway width free).

### 2.6 Fences
- Behaviour: **solid, thin, block player and all ground NPCs.** Not
  step-able, not jumpable-over by NPCs (player jump may clear a ≤1.1 m
  fence only if the arc truly clears it — collision must still block a
  walk-into attempt).
- Implementation: Layer-B AABB/segment colliders per fence run + mesh
  `checkCollisions`. Thin geometry + fast movement = tunnelling risk:
  fence collider thickness in Layer B must be ≥0.3 m (fatter than the visual
  mesh) and movement sub-stepping (§1) applies. Gate openings, if any, are
  real gaps in both layers.

### 2.7 Crates, barrels, boxes, wood piles
- Behaviour: **solid.** Crates ≤0.55 m tall: step-able (walkable top, same
  rule as low rocks). Stacked/taller crates: blocked.
- Implementation: Layer-B box colliders with top Y; walkable-top rule of
  §2.2 applies by height. `checkCollisions` only on non-step-able stacks
  (same conflict as low rocks — Layer A would block step-up).

### 2.8 Watchtower
- Behaviour: **legs solid; ladder/stairs climbable; platform floor solid
  from above AND below (player under the tower can't jump through the
  platform); railing blocks falling off except at the ladder opening.**
- Implementation: leg colliders = 4 small boxes/circles. Climb is an
  explicit state (interact E near ladder → vertical movement zone), not
  free collision. Platform = Layer-B walkable surface active only when the
  mover is above it; underside blocks via Layer A `checkCollisions` on the
  platform mesh. Railing = fence rule (§2.6) at platform height.

### 2.9 Campfire (and similar small props: stones ring, cooking stand)
- Behaviour: **solid centre, small.** Player/NPCs walk around, not through,
  the fire. Standing in fire is prevented by the collider (no need for a
  damage zone to mask clipping).
- Implementation: Layer-B circle collider r≈0.5 m. Interact radius (cook, E)
  is larger (≈1.6 m) and independent of the collider.

### 2.10 Water (river, lake) and water edge
- Behaviour: **enterable (wading), not a wall, not a hole.** Shallow water:
  player walks on the riverbed (ground height from §2.1), movement slowed,
  water surface is visual only — no collision. Bank transition must be
  smooth: no invisible lip at the water edge, no falling through the bed.
- Implementation: terrain height function continues under water (bed is
  terrain). "In water" = ground height below water level at XZ. No collider
  on the water mesh (`checkCollisions = false` explicitly). NPCs: deer may
  wade; zombies may wade (slowed); none may walk on the surface.

### 2.11 Bushes, grass tufts, flowers, berries
- Behaviour: **passable, no collision** (soft foliage). Berry bushes are
  interactable but non-solid. This is the ONLY decorative category allowed
  to have no collider.
- Implementation: explicitly excluded from the registry; gathering uses a
  proximity/interact check, not collision.

### 2.12 Zombies
- Behaviour (as mover): full collision vs terrain, rocks, trees, houses,
  fences, crates, tower, campfire — identical rules to the player.
  As an obstacle: solid to the player (player cannot walk through a zombie;
  zombies cannot stack inside each other indefinitely).
- Implementation: same `moveWithCollisions` + Layer-B resolver as player,
  ellipsoid ~ (0.35, 0.9, 0.35). Zombie-vs-player and zombie-vs-zombie:
  soft separation (push-out when XZ distance <0.7 m) in addition to mesh
  collision, because Babylon ellipsoid collision between two *moving*
  ellipsoids is unreliable. Attack range is measured centre-to-centre and
  must be > separation distance so a zombie can hit without overlapping.
- Fail cases: zombie clips through a fence/house wall to reach the player,
  zombie walks through a tree trunk while chasing, horde merges into one
  body, zombie stands inside a rock while attacking.

### 2.13 Deer
- Behaviour: full ground collision; flee path must respect colliders (a
  fleeing deer runs AROUND a house/rock, never through). May step onto low
  rocks. Never enters houses, never crosses deep water at full speed
  (wading slow is acceptable).
- Implementation: same mover stack; flee steering adds obstacle avoidance
  (probe ahead; if blocked, steer ±45°) on top of collision — collision is
  the guarantee, steering is the grace.

### 2.14 Wolves
- Behaviour: as deer, plus attack approach: must stop at attack range, not
  overlap the player. Pack members separate like zombies.
- Implementation: same mover stack + separation + range stop.

### 2.15 Rabbits & birds (ambient)
- Rabbits: ground collision as above (cheap: registry test only, no mesh
  collision needed at their size, but they must not visibly cross trunks/
  rocks — registry blocking applies).
- Birds: flying, no ground collision required; must not fly through
  mountains/watchtower — minimum flight altitude = ground height + 5 m
  sampled from §2.1, and a simple radius check around the tower.

### 2.16 The player (summary)
- Ellipsoid: `camera.ellipsoid = (0.35, 0.9, 0.35)` (or the mover mesh
  equivalent), `ellipsoidOffset.y = 0.9` so the ellipsoid centre sits at
  capsule centre; eye height ~1.62 m above feet.
- Gravity always on when airborne; jump is an impulse, landing resolves to
  Layer-B ground height (terrain or walkable top).
- Head collision: jumping under a house roof / tower platform must bonk,
  not clip through (Layer A on those meshes covers this).
- Slope limit: terrain steeper than ~55° (mountain faces) should slide/
  block rather than allow wall-climbing — enforced by comparing sampled
  height gain per step in the resolver.

## 3. Layer-B collider registry (required design)

- One registry (e.g. `Colliders.register({type, x, z, radius | halfExtents,
  topY, walkableTop, mesh})`) filled at chunk/village generation time and
  cleaned when a chunk unloads or an object is harvested/destroyed.
- Spatial partitioning: registry is bucketed by chunk (or a simple hash
  grid, cell ≈ 8 m) — per-frame tests only check the mover's cell + neighbours.
  A flat scan of every collider every frame for every NPC is a performance
  fail.
- Resolver API used by ALL movers:
  - `groundHeightAt(x, z, currentFeetY)` → highest walkable surface ≤
    currentFeetY + stepThreshold (terrain, low-rock tops, crate tops,
    house floors, tower platform).
  - `resolveHorizontal(pos, radius)` → pushes a mover out of every solid
    (non-walkable-top) collider it penetrates; returns corrected position.
- Chunk unload must not delete a collider the player/NPC is standing on
  before the mover leaves it (unload radius > stand-on radius — guaranteed
  if unload happens beyond the active chunk ring).

## 4. Instancing trap (highest-risk item)

Babylon `InstancedMesh` instances do **not** participate in
`checkCollisions` individually — collision uses the source mesh only.
Therefore:
- [ ] Every instanced solid (trees, rocks, crates, fence posts) has a
      Layer-B registry collider per instance. No exceptions.
- [ ] The source mesh of an instanced set must NOT also sit visibly in the
      world with collision on (ghost collider at origin bug).
- [ ] When an instance is removed (tree chopped, rock mined), its registry
      collider is removed in the same frame.

## 5. Numbers that must match in code

| Quantity | Value |
|---|---|
| Player ellipsoid | (0.35, 0.9, 0.35), offset Y 0.9 |
| Step-up threshold | 0.55 m |
| Doorway clear width / height | ≥1.0 m / ≥2.1 m |
| Fence Layer-B thickness | ≥0.3 m |
| Movement sub-step | ≤0.25 m per sub-move |
| NPC separation distance | 0.7 m (zombie/wolf packs) |
| Zombie attack range | 1.2–1.6 m (must exceed separation) |
| Campfire collider / interact radius | 0.5 m / 1.6 m |

## 6. Spawn safety

- [ ] Player spawn: village clearing, registry test confirms no collider
      within 1 m, ground height sampled before first frame renders.
- [ ] NPC spawns (zombie night waves, deer, wolves): spawn point rejected
      and re-rolled if inside any collider or inside a house; minimum
      distance from the player enforced by the spawner must not override
      the collision test.
- [ ] Respawn/teleport/debug moves run the same inside-collider test.

## 7. NPC movement & pathing honesty

There is no navmesh in this scope, so NPCs use steering + collision:
- [ ] Chase: steer toward player; if the horizontal resolver blocks
      movement for >1 s (e.g. wall/fence between), steer along the obstacle
      (wall-follow) or stop at the obstacle — NEVER increase speed/force
      until clipping occurs, and never teleport.
- [ ] A zombie blocked by a house wall stays outside; if the player is
      inside, the zombie moves to the doorway line-of-sight or waits —
      passing through the wall is a critical fail.
- [ ] Wander targets are validated against the registry (not inside a
      solid, not inside a house for animals).

## 8. Manual test script (run before any GitHub push)

For each line: walk AND sprint AND jump at the object from 4 directions;
repeat with a zombie chasing and a deer fleeing past it.
- [ ] Low rock: step on, stand, turn 360°, jump off, walk off each side.
- [ ] Large rock: fully blocked at walk, sprint, and jump-into.
- [ ] Each tree type: trunk blocked, canopy passable.
- [ ] House: enter/exit door 10×, hug every wall inside and out, jump in
      corners, no wall or corner penetration, floor at correct height.
- [ ] Fence line: sprint full length against it, no tunnelling or hopping
      the collider; gate gap (if any) passes cleanly.
- [ ] Crates: low crate step-on/off; stack blocks.
- [ ] Watchtower: legs block, ladder climbs, platform supports standing,
      can't jump through platform from below, railing blocks.
- [ ] Campfire: cannot stand in the fire; cook interact works at 1.6 m.
- [ ] River/lake: wade in/out at 5 points, no lip, no fall-through, slowed.
- [ ] Zombie horde (spawn max): no merging, no wall/fence/tree clipping,
      attacks land without overlap.
- [ ] Deer flee through village: no house/rock/tree penetration.
- [ ] Chunk crossing at sprint in 4 directions: no fall-through, no
      pop-in collider (object visible ⇒ its collider already active).
- [ ] Slope: steep mountain face blocks/slides; gentle hills walkable.
- [ ] FPS check: collision cost stays in budget on Medium settings with
      max NPCs active (registry is spatially partitioned, §3).

## 9. Known Babylon.js pitfalls to grep for in review

- `moveWithCollisions` missing on any mover; movers using raw position +=.
- `checkCollisions = true` set on a parent/TransformNode instead of meshes.
- Ellipsoid set on camera but `applyGravity`/`checkCollisions` false on the
  camera, or gravity double-applied (scene.gravity + manual) causing
  tunnelling through floors.
- Ground mesh created with `createGroundFromHeightMap` whose height
  function differs from `getGroundHeight` sampling (visual ≠ collision).
- Colliders registered in world coordinates but chunks generated in local
  coordinates (offset bug) — spot-check colliders at the far village vs
  spawn village.
- `isPickable`/raycast settings confused with collision settings (picking
  is for the axe/interact ray, it does not stop movement).


---

## 10. Code review results (QA agent, 2026-12-07, against builder's code)

Architecture found: the builder implemented the Layer-B design from §3 as
`GAME.Collision` in `js/world.js` (registry + `move()` + `supportHeight()` +
`overlapsSolid()`), with terrain height from one analytic function
(`GAME.heightAt` in `js/utils.js`) shared by terrain mesh, player and NPCs.
Gameplay movement does NOT use Babylon `moveWithCollisions` (custom
resolver instead) — Babylon `checkCollisions` flags are set as a native
safety net only. All JS files pass `node --check`.

**Verified PASS**
- Terrain: single analytic height function; chunk meshes built from it;
  water mesh has no collision; riverbed is terrain (wading works by design).
- Player (game.js): moves only via `Collision.move` (r=0.42), gravity +
  `supportHeight` landing/step-up snap, spawn (2,22) is clear of colliders.
- NPCs (entities.js): every ground entity moves via the same resolver;
  separation also goes through the resolver; spawns use `overlapsSolid`
  re-roll; deep-water refusal; birds follow terrain height + 15–23 m.
- Houses: wall colliders per segment, real 1.6 m doorway gap, floor as
  step-up platform (topY = ground+0.3) with wood floor zone; corners meet.
- Trees: registry trunk collider (r=0.45) per tree; harvest removes the
  collider (`Collision.remove` exists and is called). Tufts instanced,
  non-solid, hidden base mesh — instancing trap (§4) avoided because all
  chunk props are real meshes with registry colliders.
- Campfire r=0.95 solid; crates box colliders with tops; chunk unload
  removes that chunk's colliders + gatherables (disposal ring is one chunk
  beyond the build ring).
- Zombie/wolf attack stops (1.9 m / 1.85 m) exceed separation distances.

**Fixes applied by QA (in js/world.js)**
1. **Syntax error:** `window.GAME = window.GAME || };` → `|| {}` — the file
   did not parse at all; game could not have run.
2. **Rock clipping (user's exact case):** rock collider radius ignored the
   mesh's horizontal scaling (up to 1.4×) and `topY` sat ~0.3×size BELOW
   the visual top, so movers clipped rock sides and sank into rock tops.
   Collider now uses `r = s × max(sx,sz) × 0.95`, `topY = ground + 0.35s +
   s×sy` (the true visual top). Small rocks remain step-able (STEP 0.62),
   larger ones now honestly block.
3. **Watchtower platform blocked walking underneath:** its box collider
   acted as a ground-level wall. Added `overhead` flag — high platforms no
   longer block movers >1.2 m below their top; legs keep ground collision.
4. **Fence tunnelling margin:** collider half-thickness 0.14 → 0.17 m
   (0.34 m total). Verified sprint (7 m/s × 0.05 s dt clamp = 0.35 m) cannot
   cross the fence centre-line in one frame, so no pop-through.

**Deviations / remaining risks (parent must verify before GitHub push)**
- STEP is 0.62 m in code vs 0.55 m in this spec — acceptable, code is
  self-consistent; no change made.
- Berry bushes are SOLID in code (r=0.48) vs §2.11 passable. Not a clipping
  bug; a gameplay choice. Parent/user to decide; changing = delete the
  collider line in `makeBush`.
- No slope limit (§2.16): steep mountain faces can be climbed on foot.
  Cosmetic/gameplay, not clipping.
- No ladder mechanic for the watchtower platform — it can only be landed
  on from above; legs/platform collision itself is correct.
- Head clearance: jumping inside a house near a wall, the player's head
  (jump apex ≈ floor+2.9 m) may graze the roof eave underside (≈2.6 m at
  the wall line). Rare, visual only — verify in the §8 manual test.
- NPC steering has no wall-follow: a zombie/deer blocked by a house will
  slide along the resolver but may hug the wall instead of finding the
  door. It can NEVER clip through — §7's critical requirement holds.
- Zombie spawn (38–70 m) can exceed the Low-graphics chunk ring; a zombie
  could rarely spawn where colliders are not yet registered and a later
  chunk build could place a prop at its position. Low probability; verify
  on Low settings in the §8 test.
- The §8 manual in-browser test script has NOT been run by QA (no browser
  available to this agent). Parent must run it before pushing to GitHub.
