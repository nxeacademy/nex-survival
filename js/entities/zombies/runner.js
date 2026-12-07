'use strict';
/* Zombie variant: RUNNER — red sportswear · fast sprint chase · low
   health (design: assets/character-design-sheet.webp).

   This file only REGISTERS the variant's config + detail meshes onto
   GAME.ZombieVariantDefs. The shared builder / state machine lives in
   js/entities/zombie.js, which reads the registry — so this file must
   load BEFORE zombie.js. Config values are copied exactly from the
   original GAME.ZombieVariants.runner entry. */
window.GAME = window.GAME || {};
GAME.ZombieVariantDefs = GAME.ZombieVariantDefs || {};

GAME.ZombieVariantDefs.runner = {
  label: 'Runner', scale: 0.95, radius: 0.42, mass: 0.8, hp: 2,
  speedDay: 5.2, speedNight: 5.6, sightDay: 26, sightNight: 34,
  damage: function (day) { return 6 + day * 0.5; }, attackCd: 0.85, attackRange: 1.85,
  shirt: [0.72, 0.16, 0.14], pants: [0.72, 0.16, 0.14], shorts: true, lean: 0.28,

  /* Extra meshes for this variant, called by the shared builder in
     zombie.js once the core body (legs/torso/arms/head) exists.
     kit = GAME.Entities.kit, e = the entity (e.root / e.parts are set),
     mats = shared zombie materials (skin/dark/glow + per-variant mats),
     helpers = { vm: this variant's materials, v: this variant's config }.
     Geometry notes (verified against the shared builder): the shorts
     leg boxes span root y 0.2–0.6 and rotate about their top; children
     of e.parts.legL/legR use leg-centre-local coords (leg box is
     0.26 × 0.4 × 0.3, centre at root y 0.4); children of the arms use
     arm-centre-local coords (arm box 0.2 × 0.78 × 0.22). */
  buildDetails: function (kit, e, mats, helpers) {
    var vm = helpers.vm;
    // White sportswear material (shoe soles / trim / laces), created
    // once and cached on this variant's material set — the shared
    // variant materials only carry shirt/pants/patch shades.
    if (!vm.white) vm.white = kit.M('zRunnerWhite', new BABYLON.Color3(0.93, 0.93, 0.91));

    // Leaner athletic silhouette — VISUAL ONLY: thinner arm/leg boxes.
    // Movement/collision in zombie.js + GAME.Collision are driven by
    // e.radius and the config values above, never by mesh scaling, so
    // physics/behaviour are untouched. Children parented below keep
    // their relative fit (their oversize ratios scale with the limb).
    e.parts.armL.scaling.x = 0.85; e.parts.armL.scaling.z = 0.85;
    e.parts.armR.scaling.x = 0.85; e.parts.armR.scaling.z = 0.85;
    e.parts.legL.scaling.x = 0.92; e.parts.legL.scaling.z = 0.92;
    e.parts.legR.scaling.x = 0.92; e.parts.legR.scaling.z = 0.92;

    // bare shins below the shorts, plus shoes (root-parented like the
    // shins, so the lower-leg unit stays together)
    kit.box(e.root, mats.skin, 0.22, 0.4, 0.26, -0.17, 0.2, 0);
    kit.box(e.root, mats.skin, 0.22, 0.4, 0.26, 0.17, 0.2, 0);
    // running shoes (design sheet: red trainers with white soles):
    // white sole + red upper + white toe bumper + two white lace bars
    [-0.17, 0.17].forEach(function (sx) {
      kit.box(e.root, vm.white, 0.28, 0.05, 0.42, sx, 0.025, 0.05);    // sole
      kit.box(e.root, vm.shirt, 0.26, 0.1, 0.38, sx, 0.1, 0.04);       // upper
      kit.box(e.root, vm.white, 0.26, 0.055, 0.07, sx, 0.052, 0.2);    // toe bumper
      kit.box(e.root, vm.white, 0.15, 0.025, 0.02, sx, 0.115, 0.235);  // lace bars
      kit.box(e.root, vm.white, 0.15, 0.025, 0.02, sx, 0.08, 0.235);
    });

    // white trim on the shorts, parented to the leg (shorts) boxes so
    // it swings with them: a hem band around each leg opening and a
    // stripe down the outer seam
    kit.box(e.parts.legL, vm.white, 0.28, 0.055, 0.32, 0, -0.165, 0);
    kit.box(e.parts.legR, vm.white, 0.28, 0.055, 0.32, 0, -0.165, 0);
    kit.box(e.parts.legL, vm.white, 0.025, 0.34, 0.09, -0.138, 0.01, 0);
    kit.box(e.parts.legR, vm.white, 0.025, 0.34, 0.09, 0.138, 0.01, 0);

    // sleeveless top: red shoulder-strap caps on both (skin) arms, a
    // skin scoop at the neckline, and a skin midriff strip under the
    // torn bottom hem — all parented so they follow lean/arm swing
    kit.box(e.parts.armL, vm.shirt, 0.24, 0.12, 0.26, 0, 0.3, 0);
    kit.box(e.parts.armR, vm.shirt, 0.24, 0.12, 0.26, 0, 0.3, 0);
    var tFront = (helpers.v.overalls ? 0.52 : 0.4) / 2;
    kit.box(e.parts.torso, mats.skin, 0.3, 0.11, 0.03, 0, 0.35, tFront + 0.005);
    kit.box(e.parts.torso, mats.skin, 0.4, 0.08, 0.03, -0.05, -0.4, tFront + 0.005);

    // black wristband + matching upper-arm sweatband on the right arm
    // (design sheet), parented to the arm so they pump while sprinting
    kit.box(e.parts.armR, mats.dark, 0.25, 0.12, 0.27, 0, -0.27, 0);
    kit.box(e.parts.armR, mats.dark, 0.25, 0.1, 0.27, 0, 0.18, 0);

    // torn-clothes patches: darker scraps parented to the torso so they
    // follow the stoop/lean, plus one on the left leg
    kit.box(e.parts.torso, vm.patch, 0.2, 0.24, 0.03, -0.16, 0.12, tFront + 0.005);
    kit.box(e.parts.torso, vm.patch, 0.15, 0.18, 0.03, 0.19, -0.16, tFront + 0.005);
    kit.box(e.parts.torso, vm.patch, 0.22, 0.2, 0.03, 0.04, 0.02, -tFront - 0.005);
    kit.box(e.parts.legL, vm.patch, 0.16, 0.22, 0.03, 0, -0.08, 0.155);
    // torn HOLES showing skin through the clothes: one ripped through
    // the front of the top, one through the right shorts leg (placed
    // clear of the dark patches above so the faces never z-fight)
    kit.box(e.parts.torso, mats.skin, 0.14, 0.12, 0.03, 0, -0.13, tFront + 0.005);
    kit.box(e.parts.legR, mats.skin, 0.13, 0.11, 0.03, 0.03, 0.04, 0.155);
    // eyes
    kit.box(e.root, mats.dark, 0.09, 0.07, 0.03, -0.11, 1.9, 0.23);
    kit.box(e.root, mats.dark, 0.09, 0.07, 0.03, 0.11, 1.9, 0.23);
    // runner's headband
    kit.box(e.root, mats.dark, 0.47, 0.1, 0.47, 0, 2.03, 0);

    /* ---- Horror pass 2: a sprinter that wants to tear, not jog ----
       The core arms ended in bare stumps; now each ends in a skin
       hand with three bone claw cones, mid-swipe. A dark-red wound
       slash crosses the chest (the shared horror gash sits beside
       it), and a snarling dark-red mouth + angled brow strip make
       the face read hostile at chase speed. The shared horror layer
       already gave it the forward-raked head nod and amber eyes. */
    [e.parts.armL, e.parts.armR].forEach(function (arm) {
      kit.box(arm, mats.skin, 0.2, 0.16, 0.21, 0, -0.45, 0); // hand (arm bottom is local y −0.39)
      [-0.06, 0, 0.06].forEach(function (fx, i) {
        var claw = kit.part(arm, { t: 'cyl', dt: 0.008, db: 0.04, h: 0.15, rs: 5 }, mats.bone, fx, -0.6, 0.03);
        claw.rotation.z = (1 - i) * 0.2;
        claw.rotation.x = -0.3;
      });
    });
    var slash = kit.box(e.root, mats.wound, 0.3, 0.055, 0.03, 0.1, 1.22, 0.2);
    slash.rotation.z = -0.35; // diagonal tear across the sportswear chest
    kit.box(e.root, mats.wound, 0.16, 0.045, 0.02, 0, 1.74, 0.235); // snarling mouth under the shared jaw
    var browS = kit.box(e.root, mats.dark, 0.3, 0.035, 0.02, 0, 1.99, 0.235);
    browS.rotation.z = 0.06; // hard brow line under the headband
  }
};
