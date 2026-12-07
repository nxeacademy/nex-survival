# Nex Survival — Visual Fidelity Gap Analysis

Date: 2026-12-07. Trigger: the user compared `screenshots/ui-gameplay-third-person.png`
against the generated concept/design art (`assets/menu-background.webp`,
`assets/character-design-sheet.webp`) and rejected the match. He is right.
This document is the honest item-by-item comparison; the fixes listed at the
end of each item were applied in the same pass (see "Fix applied" lines).

Method: read the actual builders in `js/world/village.js`,
`js/entities/player.js`, `js/entities/zombie.js`, `js/world/vegetation.js`,
`js/world/chunks.js`, `js/world/terrain.js`, and compared them line by line
with what the design art promises.

---

## 1. House roofs render inverted (butterfly/valley instead of a gable)

- **Promise (menu background art):** classic pitched cabin roofs — two slabs
  meeting at a high central ridge, sloping down to the wall tops, with closed
  triangular gable ends.
- **Reality:** in the gameplay screenshot the roofs look like splayed-open
  wings: the outer (eave) edges are the HIGH points and the middle sags —
  an upside-down (valley) roof.
- **Cause — `js/world/village.js`, `buildHouse`, roof lines:**
  ```js
  var r1 = box(..., 0, 0.3 + H + 0.85, -(D / 4 + 0.1), 0, root); r1.rotation.x =  0.62;
  var r2 = box(..., 0, 0.3 + H + 0.85,  (D / 4 + 0.1), 0, root); r2.rotation.x = -0.62;
  ```
  Both slabs are centred at ridge height (`0.3 + H + 0.85` = 3.85 local) with
  centres offset only ±1.4 m in Z, and the rotation signs are backwards: for
  the +Z slab, `rotation.x = -0.62` lifts its outer edge ~0.99 m and drops its
  inner edge ~0.99 m (half-depth 1.7 m × sin 0.62). Result: eaves up, ridge
  down — the exact inversion seen in the screenshot. Additionally there are
  **no gable-end triangles at all**: the side walls stop at wall-top height
  (3.0 local) and the triangular space under the roof on both ±X ends is
  open air.
- **Fix applied:** roof rebuilt as a true gable — ridge line at 4.5 local,
  each slab positioned/rotated so its inner edge sits on the ridge and its
  outer edge lands just below wall top with a 0.55 m overhang, correct
  rotation signs (+0.507 for the +Z slab, −0.507 for the −Z slab), a ridge
  beam, and custom prism gable triangles closing both ends.

## 2. Houses have no windows, no door, no features

- **Promise:** the menu art shows cabins with visible windows, doors,
  porches, chimneys — houses that read as houses.
- **Reality:** `buildHouse` (`js/world/village.js`) builds exactly: a floor
  slab, 4 walls (front split for a 1.6 m doorway gap + lintel), the two roof
  slabs, and a chimney. There is **no window code, no door panel, no porch,
  and nothing inside the house anywhere in the file** — the doorway is a
  bare hole and the interior is an empty box, exactly as the user said
  ("বাড়ির মধ্যে দরজা জানালা কোন ফিচার কিচ্ছু নাই").
- **Fix applied:** framed windows with warm emissive panes on the back
  (×2), both side walls and the front segment; an ajar door panel hinged
  inside the doorway (no collider added — the ≥1.0 m walkable gap from
  COLLISION_QA §2.5 is preserved; actual gap is 1.6 m); a porch step
  (0.15 m, step-up collider) in front of the door; interior props — a table
  (solid collider), a crate (step-up top) and an emissive lantern on the
  table for a warm interior glow visible through the doorway.

## 3. The hero has no face

- **Promise:** `assets/character-design-sheet.webp` shows a character with a
  visible face under an open hood; the user explicitly asked for third
  person so he can see his character — including from the front.
- **Reality:** `js/entities/player.js`, `buildHero` (head/hood lines):
  ```js
  bx(0.4, 0.42, 0.4, skin, 0, 1.9, 0);          // head
  bx(0.54, 0.46, 0.54, hoodM, 0, 1.98, -0.05); // hood — a solid box
  ```
  The hood is a single solid box (0.54 × 0.46 × 0.54) that completely
  encloses the smaller head box (0.4) on every side. From the front you see
  only green hood — **there are no eyes and no visible face at all**. The
  torso is also one plain box (0.66 × 0.8 × 0.38) and the backpack is three
  flat boxes, versus the tapered, rounded shapes in the design sheet.
- **Fix applied:** hood rebuilt as an open-front shell (top + back + two
  side panels) so the skin face shows from the front; dark eyes and brows
  added on the face; torso rebuilt as two stacked, tapered boxes with a
  belt; backpack rebuilt around a rounded (cylinder) body with a rounded
  flap. All limb pivots and animations untouched.

## 4. Zombie models are far plainer than the design sheet

- **Promise:** five visually distinct zombies — torn grey clothes on the
  Shambler, a huge overall-wearing Brute with straps and big hands, a yellow
  hooded raincoat figure, a black hooded Night Stalker with glowing eyes.
- **Reality:** `js/entities/zombie.js`, `buildZombie`. The variants differ
  mostly by flat colour and scale. Specific gaps:
  - No torn-clothes detail on any variant — torsos/legs are single flat
    colour boxes; the design sheet's torn patches don't exist.
  - Brute "overalls" are two full-depth slabs (`0.16 × 0.5 × 0.46` at
    z-centre 0) that read as side panels, not front straps; there is no bib
    panel and no enlarged hands — its arms are the same 0.2-wide skin boxes
    as every other variant.
  - The hood used by Raincoat/Stalker is one solid box
    (0.56 × 0.5 × 0.56 at z −0.05): its front face lands at z = +0.23,
    exactly coplanar with the eye boxes (z = 0.23), so the Stalker's
    glowing eyes are buried/z-fighting inside the hood.
  - Raincoat's "coat" is just a taller torso box — no skirt/flare over the
    legs; Runner has no distinguishing gear at all.
- **Fix applied (box-builder limits respected):** darker torn-patch boxes on
  torso front/back and one leg for all variants; Brute gets a proper front
  bib + two front straps and big fist boxes parented to its arms; the
  zombie hood rebuilt open-front (top/back/sides) so faces and the
  Stalker's glowing eyes are actually visible; Raincoat gets a coat skirt
  over the legs; Runner gets a dark headband. Physics/behaviour unchanged.

## 5. World detail density — flat green, sparse tiny trees

- **Promise:** the concept art shows dense forest, varied tree sizes, lush
  ground cover right up to the village.
- **Reality:**
  - `js/world/chunks.js` places only **9 trees, 4 rocks, 4 bushes per
    64 × 64 m chunk** (× propDensity 0.8 on Medium ≈ 7 trees), with a
    4.5 m minimum spacing — and `js/world/vegetation.js` `zoneDensity`
    cuts the village ring to 0.12. Trees are all one size (no scale
    variation in `makeTree`), so the view is mostly empty lawn with a few
    identical small trees, as the screenshot shows.
  - Grass detail is only **16 instanced tufts per chunk** (`makeTufts`) —
    ~1 tuft per 256 m² — and there is no other ground scatter.
  - Ground colour: `js/world/terrain.js` `groundColor` varies grass only by
    `hash2(floor(x*2), floor(z*2))` sampled at ground-mesh vertices 3.2 m
    apart (20 subdivisions over 64 m), so the per-vertex random values
    interpolate to a near-uniform green; combined with the repeating grass
    texture the ground reads as one flat colour.
- **Fix applied:** chunk placement raised (12 trees / 5 rocks / 6 bushes,
  spacing 4.0 m); trees get random scale variety (0.85–1.55×, taller
  variance); tufts raised to 34 per chunk plus a new instanced pebble
  scatter (14/chunk, non-solid decoration); extra bushes/rocks placed
  around the village outskirts in `Village.build`; grass vertex colour now
  blends two FBM patch scales (broad ~30 m patches + ~8 m mottling) with a
  stronger value/hue swing so the ground reads as patchy meadow, not a
  billiard table. All scatter reuses the existing instanced-mesh pattern;
  gatherables keep their colliders, decoration stays non-solid per
  COLLISION_QA.

## 6. Smaller mismatches noted (not fixed in this pass)

- Menu/loading art is a rich painted scene; the in-game menu backdrop is the
  real 3D world — by design, but it makes the density gap in item 5 more
  visible by contrast.
- The design-sheet hero/zombies are smooth-shaded sculpted models; the game
  builds characters from boxes by design (performance + no external model
  files). This pass closes the *readability* gap (silhouette, face, colours,
  signature props), not the modelling-fidelity gap — that would require
  importing real low-poly character models, a separate decision for the user.
- House interiors remain unfurnished beyond the new table/crate/lantern.

---

*Verification for this pass: `node --check` on all changed files, plus a
headless-Chrome screenshot from the spawn view (see the fix report /
`screenshots/`). GitHub push remains ON HOLD per the user's instruction.*
