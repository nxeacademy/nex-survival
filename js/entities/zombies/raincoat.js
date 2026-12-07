'use strict';
/* Zombie variant: RAINCOAT — yellow raincoat + hood · stooped · erratic
   zigzag approach (design: assets/character-design-sheet.webp).

   This file only REGISTERS the variant's config + detail meshes onto
   GAME.ZombieVariantDefs. The shared builder / state machine lives in
   js/entities/zombie.js, which reads the registry — so this file must
   load BEFORE zombie.js. Config values are copied exactly from the
   original GAME.ZombieVariants.raincoat entry.

   Design-sheet read (5th figure): a stooped figure in a long torn
   YELLOW hooded raincoat reaching below the knees, hood up and peaked
   around a pale green face, front closure with drawstrings, arms
   hanging long with claw-like hands, dark trousers and bare feet
   below the coat hem. All detail below is visual-only: it is built
   from kit.box / kit.part meshes parented to e.root / e.parts, adds
   no colliders, and touches no physics or behaviour value. */
window.GAME = window.GAME || {};
GAME.ZombieVariantDefs = GAME.ZombieVariantDefs || {};

GAME.ZombieVariantDefs.raincoat = {
  label: 'Raincoat', scale: 0.95, radius: 0.43, mass: 0.9, hp: 3,
  speedDay: 3.4, speedNight: 3.8, sightDay: 24, sightNight: 32,
  damage: function (day) { return 7 + day * 0.6; }, attackCd: 1.05, attackRange: 1.9,
  shirt: [0.85, 0.65, 0.12], pants: [0.25, 0.25, 0.28], coat: true, hood: true, stoop: 0.22, zigzag: true,

  /* Extra meshes for this variant, called by the shared builder in
     zombie.js once the core body (legs/torso/arms/head) exists.
     kit = GAME.Entities.kit, e = the entity (e.root / e.parts are set),
     mats = shared zombie materials (skin/dark/glow + per-variant mats),
     helpers = { vm: this variant's materials, v: this variant's config }.

     Core-body geometry this hook builds on (from zombie.js):
       torso 0.72w x 1.15h x 0.40d, centre y 1.355, stoop-tilted —
         children of e.parts.torso use torso-local coords, front z +0.20.
       legs pivot at their top (root y 0.78); leg-local y 0 is the hip,
         the leg spans local y 0..-0.78, front z +0.15.
       arms pivot near their top (root y 1.55, z 0.30); arm-local y 0 is
         the shoulder pivot, the arm spans local y +0.03..-0.75.
       head 0.44 cube, centre y 1.86 — front face z +0.22. */
  buildDetails: function (kit, e, mats, helpers) {
    var vm = helpers.vm;
    var tFront = (helpers.v.overalls ? 0.52 : 0.4) / 2; // torso front z = 0.20

    /* ---- torn-clothes patches (kept from the previous pass) ---- */
    kit.box(e.parts.torso, vm.patch, 0.2, 0.24, 0.03, -0.16, 0.12, tFront + 0.005);
    kit.box(e.parts.torso, vm.patch, 0.15, 0.18, 0.03, 0.19, -0.16, tFront + 0.005);
    kit.box(e.parts.torso, vm.patch, 0.22, 0.2, 0.03, 0.04, 0.02, -tFront - 0.005);
    kit.box(e.parts.legL, vm.patch, 0.16, 0.22, 0.03, 0, -0.08, 0.155);

    /* ---- coat skirt: three stacked, widening tiers on e.root ----
       Replaces the old single 0.42-tall skirt box. The tiers overlap
       into one continuous flare from the waist (y 1.12) down to a hem
       at y 0.35 — below the knees (knee ≈ y 0.39) — so only dark
       trouser shins and the bare feet added below show under the coat,
       as in the design sheet. Depths grow with the flare (0.46 → 0.54
       → 0.62) so the swinging legs stay inside the skirt silhouette. */
    kit.box(e.root, vm.shirt, 0.78, 0.34, 0.46, 0, 0.95, 0); // tier 1: waist, y 0.78–1.12
    kit.box(e.root, vm.shirt, 0.86, 0.30, 0.54, 0, 0.72, 0); // tier 2: hips,  y 0.57–0.87
    kit.box(e.root, vm.shirt, 0.94, 0.28, 0.62, 0, 0.49, 0); // tier 3: hem,   y 0.35–0.63
    // slightly darker yellow shading bands at the tier junctions + hem
    // (vm.patch is the shared darker shade of the coat yellow)
    kit.box(e.root, vm.patch, 0.80, 0.07, 0.48, 0, 1.13, 0); // waist cinch band
    kit.box(e.root, vm.patch, 0.88, 0.07, 0.56, 0, 0.86, 0); // junction band 1
    kit.box(e.root, vm.patch, 0.96, 0.07, 0.64, 0, 0.60, 0); // junction band 2
    kit.box(e.root, vm.patch, 0.95, 0.06, 0.63, 0, 0.38, 0); // hem band
    // torn hem: patch scraps on the hem tier + dark tear notches cut
    // into the bottom edge (dark boxes read as missing chunks/shadow)
    kit.box(e.root, vm.patch, 0.18, 0.16, 0.03, -0.28, 0.42, 0.315);
    kit.box(e.root, vm.patch, 0.14, 0.20, 0.03, 0.30, 0.40, 0.315);
    kit.box(e.root, vm.patch, 0.03, 0.15, 0.20, -0.475, 0.44, 0.05);
    kit.box(e.root, vm.patch, 0.03, 0.13, 0.18, 0.475, 0.43, -0.04);
    kit.box(e.root, mats.dark, 0.05, 0.09, 0.02, -0.12, 0.365, 0.315);
    kit.box(e.root, mats.dark, 0.06, 0.10, 0.02, 0.18, 0.36, 0.315);
    kit.box(e.root, mats.dark, 0.02, 0.08, 0.05, 0.475, 0.37, 0.14);

    /* ---- front button placket ----
       A darker centre strip + dark buttons running down the torso
       (parented to the torso so they follow the stoop), continuing
       down the front of each skirt tier. */
    kit.box(e.parts.torso, vm.patch, 0.07, 0.98, 0.02, 0, -0.04, tFront + 0.005);
    [0.36, 0.12, -0.12, -0.36].forEach(function (by) {
      kit.box(e.parts.torso, mats.dark, 0.06, 0.06, 0.03, 0, by, tFront + 0.015);
    });
    kit.box(e.root, vm.patch, 0.07, 0.30, 0.015, 0, 0.95, 0.238); // skirt strips
    kit.box(e.root, vm.patch, 0.07, 0.26, 0.015, 0, 0.72, 0.278);
    kit.box(e.root, vm.patch, 0.07, 0.24, 0.015, 0, 0.49, 0.318);
    kit.box(e.root, mats.dark, 0.055, 0.055, 0.025, 0, 0.95, 0.25); // skirt buttons
    kit.box(e.root, mats.dark, 0.055, 0.055, 0.025, 0, 0.72, 0.29);
    kit.box(e.root, mats.dark, 0.055, 0.055, 0.025, 0, 0.50, 0.33);

    /* ---- coat collar + hood drawstrings (torso-parented) ----
       Raised collar around the neck: a tilted back panel and two
       angled front flaps, with a dark throat shadow in the V between
       them. Drawstrings hang down the chest like the design sheet's
       hood cords, with dark knot tips. */
    var colBack = kit.box(e.parts.torso, vm.shirt, 0.46, 0.24, 0.06, 0, 0.58, -0.17);
    colBack.rotation.x = -0.25;
    var colL = kit.box(e.parts.torso, vm.shirt, 0.16, 0.26, 0.05, -0.14, 0.56, 0.17);
    colL.rotation.set(-0.2, 0, 0.35);
    var colR = kit.box(e.parts.torso, vm.shirt, 0.16, 0.26, 0.05, 0.14, 0.56, 0.17);
    colR.rotation.set(-0.2, 0, -0.35);
    kit.box(e.parts.torso, mats.dark, 0.15, 0.20, 0.015, 0, 0.50, tFront + 0.002); // throat shadow
    kit.box(e.parts.torso, vm.pants, 0.03, 0.28, 0.02, -0.08, 0.38, tFront + 0.015); // drawstrings
    kit.box(e.parts.torso, vm.pants, 0.03, 0.28, 0.02, 0.08, 0.38, tFront + 0.015);
    kit.box(e.parts.torso, mats.dark, 0.05, 0.05, 0.03, -0.08, 0.22, tFront + 0.015); // knots
    kit.box(e.parts.torso, mats.dark, 0.05, 0.05, 0.03, 0.08, 0.22, tFront + 0.015);

    /* ---- long hanging arms: sleeve extensions + claw hands ----
       Parented to the arm pivots, so they inherit the shared forward-
       reach pose and walk swing. The core arm ends at arm-local
       y -0.75; the yellow sleeve continues to -0.96 with a darker cuff
       band, then a pale skin hand and three thin fingers reach to
       -1.29 — the long-armed read of the design sheet. */
    [e.parts.armL, e.parts.armR].forEach(function (arm) {
      kit.box(arm, vm.shirt, 0.24, 0.28, 0.26, 0, -0.82, 0);       // sleeve extension
      kit.box(arm, vm.patch, 0.26, 0.09, 0.28, 0, -0.93, 0);       // cuff band
      kit.box(arm, mats.skin, 0.19, 0.20, 0.22, 0, -1.06, 0);      // hand
      kit.box(arm, mats.skin, 0.04, 0.14, 0.05, -0.065, -1.22, 0.02); // fingers
      kit.box(arm, mats.skin, 0.04, 0.14, 0.05, 0, -1.23, 0.02);
      kit.box(arm, mats.skin, 0.04, 0.14, 0.05, 0.065, -1.22, 0.02);
    });

    /* ---- dark trousers end, bare feet below the hem ----
       A torn patch on the exposed right shin and a skin foot box at
       the bottom of each leg, toes protruding forward — the design
       sheet's bare feet under the dark trousers. Leg-local: hip y 0,
       ankle y ≈ -0.74. */
    kit.box(e.parts.legR, vm.patch, 0.15, 0.17, 0.03, 0, -0.62, 0.155);
    [e.parts.legL, e.parts.legR].forEach(function (leg) {
      kit.box(leg, mats.skin, 0.22, 0.09, 0.40, 0, -0.74, 0.07); // bare foot
    });

    /* ---- face: dark eyes, angled brows, mouth ----
       Kept clear of the hood shell below: eyes sit proud of the head's
       front face (z 0.235 vs face 0.22). Brows angle down toward the
       centre for the design sheet's snarling look. */
    kit.box(e.root, mats.dark, 0.09, 0.07, 0.03, -0.11, 1.9, 0.235);
    kit.box(e.root, mats.dark, 0.09, 0.07, 0.03, 0.11, 1.9, 0.235);
    var browL = kit.box(e.root, mats.dark, 0.12, 0.03, 0.02, -0.11, 1.99, 0.23);
    browL.rotation.z = -0.3;
    var browR = kit.box(e.root, mats.dark, 0.12, 0.03, 0.02, 0.11, 1.99, 0.23);
    browR.rotation.z = 0.3;
    kit.box(e.root, mats.dark, 0.14, 0.04, 0.02, 0, 1.78, 0.225); // mouth

    /* ---- hood: open-front shell, refined drape ----
       The old solid hood box ended at z +0.23 — exactly on the eyes,
       burying them. This shell (top + back + sides) leaves the face
       fully visible, and is refined for the design sheet's drape:
       side panels widened to x ±0.29 so their inner faces (0.225)
       clear the head (half-width 0.22) instead of intersecting it,
       panels lengthened toward the shoulders, a peaked cone top, a
       front brim lip above the eyes, two hanging front flaps framing
       the cheeks, and a shoulder cape where the hood falls onto the
       coat. Nothing hangs in front of the face plane. */
    kit.box(e.root, vm.shirt, 0.60, 0.14, 0.58, 0, 2.12, -0.04);       // top
    kit.box(e.root, vm.shirt, 0.58, 0.62, 0.14, 0, 1.85, -0.28);       // back
    kit.box(e.root, vm.shirt, 0.13, 0.56, 0.54, -0.29, 1.88, -0.03);   // sides
    kit.box(e.root, vm.shirt, 0.13, 0.56, 0.54, 0.29, 1.88, -0.03);
    var peak = kit.part(e.root, { t: 'cyl', dt: 0.03, db: 0.34, h: 0.24, rs: 4 }, vm.shirt, 0, 2.27, -0.05);
    peak.rotation.set(0.18, Math.PI / 4, 0);                            // pointed hood peak
    var brim = kit.box(e.root, vm.shirt, 0.54, 0.09, 0.14, 0, 2.05, 0.19);
    brim.rotation.x = -0.25;                                            // brim lip (clears eyes at y 1.9)
    var flapL = kit.box(e.root, vm.shirt, 0.11, 0.30, 0.12, -0.28, 1.72, 0.16);
    flapL.rotation.set(-0.12, 0, 0.10);                                 // front drape flaps
    var flapR = kit.box(e.root, vm.shirt, 0.11, 0.30, 0.12, 0.28, 1.72, 0.16);
    flapR.rotation.set(-0.12, 0, -0.10);
    kit.box(e.root, vm.shirt, 0.70, 0.12, 0.56, 0, 1.64, -0.03);       // shoulder cape

    /* ---- Horror pass 2: the figure in the yellow hood ----
       Its fingers were skin boxes; now each fingertip ends in a
       pale bone claw cone reaching past the skin fingers (arm-local
       fingers end ≈ −1.29, cones centred −1.38). A dark shadow
       panel behind the face makes the shared amber glow eyes burn
       out of the hood's gloom, and a dark-red tear is ripped in the
       coat skirt where the shared chest wound couldn't reach (the
       coat covers the chest). */
    [e.parts.armL, e.parts.armR].forEach(function (arm) {
      [-0.065, 0, 0.065].forEach(function (fx, i) {
        var claw = kit.part(arm, { t: 'cyl', dt: 0.006, db: 0.035, h: 0.13, rs: 5 }, mats.bone, fx, -1.38, 0.03);
        claw.rotation.z = (1 - i) * 0.14;
        claw.rotation.x = -0.2;
      });
    });
    kit.box(e.root, mats.dark, 0.36, 0.34, 0.02, 0, 1.88, 0.222); // hood shadow behind the face
    var tear = kit.box(e.root, mats.wound, 0.16, 0.2, 0.03, 0.22, 0.52, 0.315);
    tear.rotation.z = 0.25; // ripped, blood-dark tear in the coat skirt front
    kit.box(e.root, mats.wound, 0.05, 0.12, 0.03, 0.3, 0.38, 0.315); // drip below the tear
  }
};
