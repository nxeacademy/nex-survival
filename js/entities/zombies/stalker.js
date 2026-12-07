'use strict';
/* Zombie variant: NIGHT STALKER — black torn clothes + hood · glowing
   green eyes · spawns at night only · quiet · fast while the player
   isn't looking, creeps when watched · slips away at dawn
   (design: assets/character-design-sheet.webp).

   This file only REGISTERS the variant's config + detail meshes onto
   GAME.ZombieVariantDefs. The shared builder / state machine lives in
   js/entities/zombie.js, which reads the registry — so this file must
   load BEFORE zombie.js. Physics/behaviour values are copied exactly
   from the original GAME.ZombieVariants.stalker entry; only the two
   colour fields differ (shirt a faint blue-black, pants a shade darker,
   so the near-black palette separates torso from legs in moonlight
   instead of reading as one flat blob). */
window.GAME = window.GAME || {};
GAME.ZombieVariantDefs = GAME.ZombieVariantDefs || {};

GAME.ZombieVariantDefs.stalker = {
  label: 'Night Stalker', scale: 1.0, radius: 0.43, mass: 0.9, hp: 4,
  speedDay: 0, speedNight: 5.0, sightDay: 0, sightNight: 38,
  damage: function (day) { return 10 + day * 0.7; }, attackCd: 1.0, attackRange: 1.9,
  shirt: [0.075, 0.08, 0.105], pants: [0.05, 0.052, 0.068], hood: true, glowEyes: true, stoop: 0.3, quiet: true, unseenSpeed: 5.0, seenSpeed: 2.1,

  /* Extra meshes for this variant, called by the shared builder in
     zombie.js once the core body (legs/torso/arms/head) exists.
     kit = GAME.Entities.kit, e = the entity (e.root / e.parts are set),
     mats = shared zombie materials (skin/dark/glow + per-variant mats),
     helpers = { vm: this variant's materials, v: this variant's config }.
     The design-sheet Stalker is a crouched figure in a torn black hood
     and cloak: face lost in shadow except two glowing green eyes, a
     jagged tattered hem, and long claw-like fingers. All detail below
     is visual only — no colliders, no physics/behaviour changes. */
  buildDetails: function (kit, e, mats, helpers) {
    var vm = helpers.vm;
    // torn-clothes patches: darker scraps parented to the torso so they
    // follow the stoop/lean, plus one on the left leg
    var tFront = (helpers.v.overalls ? 0.52 : 0.4) / 2;
    kit.box(e.parts.torso, vm.patch, 0.2, 0.24, 0.03, -0.16, 0.12, tFront + 0.005);
    kit.box(e.parts.torso, vm.patch, 0.15, 0.18, 0.03, 0.19, -0.16, tFront + 0.005);
    kit.box(e.parts.torso, vm.patch, 0.22, 0.2, 0.03, 0.04, 0.02, -tFront - 0.005);
    kit.box(e.parts.legL, vm.patch, 0.16, 0.22, 0.03, 0, -0.08, 0.155);
    // a tear in the chest where green skin shows through the black cloth
    kit.box(e.parts.torso, mats.skin, 0.13, 0.16, 0.015, 0.03, -0.04, tFront + 0.008);

    /* ---- face: shadow panel + glowing eyes ----
       The design face is almost black in the hood's shadow, with only
       the green eyes lit. A thin dark panel sits on the head's front
       (head front face is z +0.22; the panel spans z 0.212–0.232, so
       nothing is coplanar) and the glow eyes sit proud of it at
       z 0.235–0.265 — clearly visible from the front, no z-fighting
       with the head, the panel, or the hood shell. */
    kit.box(e.root, mats.dark, 0.37, 0.36, 0.02, 0, 1.87, 0.222);
    kit.box(e.root, mats.glow, 0.1, 0.05, 0.03, -0.105, 1.9, 0.25);
    kit.box(e.root, mats.glow, 0.1, 0.05, 0.03, 0.105, 1.9, 0.25);
    // faint pale teeth strip low on the shadowed face
    kit.box(e.root, mats.skin, 0.11, 0.022, 0.012, 0, 1.755, 0.238);

    /* ---- hood: open-front shell (top + back + sides) ----
       The old solid hood box ended at z +0.23 — exactly on the eyes,
       burying the glow. The shell leaves the face (and the glowing
       eyes) fully visible. */
    kit.box(e.root, vm.shirt, 0.58, 0.14, 0.58, 0, 2.12, -0.04);
    kit.box(e.root, vm.shirt, 0.58, 0.52, 0.15, 0, 1.88, -0.26);
    kit.box(e.root, vm.shirt, 0.14, 0.46, 0.52, -0.27, 1.9, -0.03);
    kit.box(e.root, vm.shirt, 0.14, 0.46, 0.52, 0.27, 1.9, -0.03);
    // hood brow flap: a tilted brim hanging over the forehead, its lower
    // edge (y ≈ 1.95) staying clear of the eyes (top y 1.925) while
    // throwing the design's deep shadow line above them
    var brow = kit.box(e.root, vm.shirt, 0.52, 0.16, 0.05, 0, 2.02, 0.235);
    brow.rotation.x = 0.35;
    // cheek drapes: the hood cloth continues down beside the neck onto
    // the shoulders, in the darker patch shade for tonal variation
    kit.box(e.root, vm.patch, 0.1, 0.28, 0.3, -0.28, 1.6, -0.02);
    kit.box(e.root, vm.patch, 0.1, 0.28, 0.3, 0.28, 1.6, -0.02);
    // hood tail down the upper back, below the shell's back panel
    var tail = kit.box(e.root, vm.patch, 0.46, 0.3, 0.05, 0, 1.5, -0.28);
    tail.rotation.x = -0.08;

    /* ---- cloak yoke + shoulder points ----
       A cloth yoke across the shoulders (tilted to match the torso's
       stoop) with a ragged point hanging off each shoulder. */
    var yoke = kit.box(e.root, vm.shirt, 0.88, 0.12, 0.52, 0, 1.6, 0.02);
    yoke.rotation.x = 0.18;
    var shL = kit.box(e.root, vm.patch, 0.1, 0.3, 0.3, -0.47, 1.47, 0);
    shL.rotation.z = 0.16;
    var shR = kit.box(e.root, mats.dark, 0.1, 0.3, 0.3, 0.47, 1.47, 0);
    shR.rotation.z = -0.16;

    /* ---- tattered hem: jagged strips around the torso's bottom edge ----
       Parented to the torso so they follow the stoop. Lengths and tilts
       alternate irregularly (the design hem is torn into points), and
       the cloth cycles shirt / patch / dark so the near-black silhouette
       still catches moonlight unevenly instead of reading flat. Torso
       local space: bottom edge y −0.425, front z +0.2, back z −0.2. */
    var hemMats = [vm.shirt, vm.patch, mats.dark, vm.patch, vm.shirt];
    var hemF = [[-0.28, 0.3, 0.1], [-0.14, 0.2, -0.06], [0, 0.36, 0.05], [0.15, 0.24, -0.1], [0.29, 0.32, 0.08]];
    hemF.forEach(function (s, i) {
      var m = kit.box(e.parts.torso, hemMats[i % hemMats.length], 0.12, s[1], 0.025, s[0], -0.425 - s[1] / 2 + 0.04, 0.207);
      m.rotation.z = s[2]; m.rotation.x = 0.06;
    });
    var hemB = [[-0.27, 0.4, -0.08], [-0.09, 0.28, 0.06], [0.1, 0.44, -0.05], [0.28, 0.3, 0.1]];
    hemB.forEach(function (s, i) {
      var m = kit.box(e.parts.torso, hemMats[(i + 2) % hemMats.length], 0.12, s[1], 0.025, s[0], -0.425 - s[1] / 2 + 0.04, -0.207);
      m.rotation.z = s[2]; m.rotation.x = -0.06;
    });
    // side strips (cloth turned edge-on: thin in x, wide in z)
    var hemSL = kit.box(e.parts.torso, vm.patch, 0.025, 0.34, 0.12, -0.365, -0.425 - 0.13, 0.08);
    hemSL.rotation.z = 0.07;
    var hemSR = kit.box(e.parts.torso, vm.shirt, 0.025, 0.27, 0.12, 0.365, -0.425 - 0.095, -0.06);
    hemSR.rotation.z = -0.07;

    /* ---- long cloak tails down the back ----
       Root-parented so they hang straight to about knee height behind
       the legs, like the design's trailing cloak. */
    var tailL = kit.box(e.root, vm.shirt, 0.14, 0.55, 0.03, -0.16, 0.62, -0.3);
    tailL.rotation.x = -0.12;
    var tailC = kit.box(e.root, vm.patch, 0.16, 0.65, 0.03, 0, 0.58, -0.31);
    tailC.rotation.x = -0.1;
    var tailR = kit.box(e.root, mats.dark, 0.14, 0.48, 0.03, 0.17, 0.65, -0.3);
    tailR.rotation.x = -0.14;

    /* ---- torn sleeves + claw fingers ----
       Parented to the arms (like the Brute's fists) so they swing with
       the walk cycle. A shirt cuff and two cloth shreds end each sleeve;
       below them, three thin skin fingers per hand, fanned and slightly
       curled — the design's long claw-like hands. Arm local space: the
       arm box ends at y −0.39, so fingers centred at y −0.55 overlap it
       and reach to ≈ −0.67. */
    [e.parts.armL, e.parts.armR].forEach(function (arm) {
      kit.box(arm, vm.shirt, 0.27, 0.18, 0.29, 0, -0.3, 0);
      var shredF = kit.box(arm, vm.patch, 0.09, 0.18, 0.025, 0.06, -0.45, 0.11);
      shredF.rotation.x = 0.1;
      var shredB = kit.box(arm, vm.patch, 0.09, 0.15, 0.025, -0.07, -0.43, -0.11);
      shredB.rotation.x = -0.1;
      [-0.065, 0, 0.065].forEach(function (fx, i) {
        var f = kit.box(arm, mats.skin, 0.034, 0.24, 0.034, fx, -0.55, 0.01);
        f.rotation.z = (1 - i) * 0.16; // fan: outer fingers splay out
        f.rotation.x = -0.12;          // slight forward curl
      });
    });

    // dark pointed feet, flush with the legs' bottoms (leg local y −0.39)
    kit.box(e.parts.legL, mats.dark, 0.24, 0.09, 0.4, 0, -0.345, 0.055);
    kit.box(e.parts.legR, mats.dark, 0.24, 0.09, 0.4, 0, -0.345, 0.055);

    /* ---- Horror pass 2: longer claws, torn-open side ----
       Bone cone tips extend every claw finger (the skin fingers
       above end at arm-local y ≈ −0.67; cones centred −0.76 reach
       to ≈ −0.85, and the shared horror layer stretched this
       variant's arms the longest of the cast at 1.28×). A dark-red
       wound tear opens the torso under the existing skin tear, and
       the teeth strip gets two bone fang cones hanging from it —
       the thing in the dark now grins. All visual only. */
    [e.parts.armL, e.parts.armR].forEach(function (arm) {
      [-0.065, 0, 0.065].forEach(function (fx, i) {
        var tip = kit.part(arm, { t: 'cyl', dt: 0.006, db: 0.032, h: 0.14, rs: 5 }, mats.bone, fx, -0.76, 0.02);
        tip.rotation.z = (1 - i) * 0.16;
        tip.rotation.x = -0.12;
      });
    });
    var tear = kit.box(e.parts.torso, mats.wound, 0.15, 0.18, 0.015, -0.14, -0.22, tFront + 0.008);
    tear.rotation.z = 0.2; // wound tear low on the torso, below the skin tear
    // fangs: two small bone cones hanging below the teeth strip
    [-0.035, 0.035].forEach(function (fx) {
      var fang = kit.part(e.root, { t: 'cyl', dt: 0.028, db: 0.004, h: 0.07, rs: 4 }, mats.bone, fx, 1.715, 0.24);
      fang.rotation.x = 0.1;
    });
  }
};
