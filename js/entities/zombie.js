'use strict';
/* Zombies — shared module for the FIVE variants
   (designs: assets/character-design-sheet.webp), each with its own
   physics (scale / radius / mass / health / damage), silhouette &
   colours, and behaviour profile ("soul"):

     shambler  grey torn clothes · slow · arms forward · 3 axe hits
     runner    red sportswear · fast sprint chase · low health
     brute     huge, brown overalls · 1.6× scale · very slow · high
               health/damage · its hits knock the player back, and its
               mass shrugs off axe knockback
     raincoat  yellow raincoat + hood · stooped · erratic zigzag approach
     stalker   black torn clothes + hood · glowing green eyes · spawns at
               night only · quiet · fast while the player isn't looking,
               creeps when watched · slips away at dawn

   Per-variant split: each variant lives in its own file under
   js/entities/zombies/ (shambler.js · runner.js · brute.js ·
   raincoat.js · stalker.js) and registers its config + a buildDetails()
   detail-mesh hook onto GAME.ZombieVariantDefs. Those files must load
   BEFORE this one. This module assembles GAME.ZombieVariants from the
   registry (config only — buildDetails stays in the registry), owns the
   shared box-character builder, the shared wander > chase > attack
   state machine, and GAME.ZombieVariants.pick.

   All variants move through GAME.Collision exactly like the player
   (COLLISION_QA rules). */
window.GAME = window.GAME || {};

/* Assemble the public variant table from the per-variant registry.
   GAME.ZombieVariants.<key> stays a plain config object (label, scale,
   radius, mass, hp, speeds, sight, damage fn, attackCd, attackRange,
   colours and detail flags) exactly as before the split; the
   buildDetails hooks are kept aside in variantBuilders. */
GAME.ZombieVariantDefs = GAME.ZombieVariantDefs || {};
GAME.ZombieVariants = {};
var variantBuilders = {};
Object.keys(GAME.ZombieVariantDefs).forEach(function (key) {
  var def = GAME.ZombieVariantDefs[key];
  var cfg = {};
  Object.keys(def).forEach(function (k) {
    if (k !== 'buildDetails') cfg[k] = def[k];
  });
  GAME.ZombieVariants[key] = cfg;
  if (typeof def.buildDetails === 'function') variantBuilders[key] = def.buildDetails;
});

/* Weighted variant roll for a spawn (stalkers are night-only; brutes
   appear from Day 2). Used by the spawner via GAME.Entities. */
GAME.ZombieVariants.pick = function (day, isNight) {
  var table = isNight
    ? [['shambler', 0.40], ['runner', 0.22], ['raincoat', 0.15], ['stalker', 0.15], ['brute', day >= 2 ? 0.08 : 0]]
    : [['shambler', 0.62], ['raincoat', 0.20], ['runner', 0.18], ['brute', day >= 2 ? 0.06 : 0]];
  var total = 0;
  table.forEach(function (row) { total += row[1]; });
  var roll = Math.random() * total;
  for (var i = 0; i < table.length; i++) { roll -= table[i][1]; if (roll <= 0) return table[i][0]; }
  return 'shambler';
};

(function () {
  var K = GAME.Entities.kit;
  var mats = null; // per-variant materials, built in initMats

  function variantMats(M, v, key) {
    return {
      shirt: M('zShirt_' + key, new BABYLON.Color3(v.shirt[0], v.shirt[1], v.shirt[2])),
      pants: M('zPants_' + key, new BABYLON.Color3(v.pants[0], v.pants[1], v.pants[2])),
      patch: M('zPatch_' + key, new BABYLON.Color3(v.shirt[0] * 0.45, v.shirt[1] * 0.45, v.shirt[2] * 0.45)) // torn-cloth shade
    };
  }

  /* Horror pass 2 — VISUAL ONLY posture/proportion table, keyed by
     variant. Nothing here feeds GAME.Collision, speeds, damage or any
     config value: arm lengths are mesh scaling on the arm pivots,
     head tilt/nod are stored on the entity for animateZombie, and the
     arm-forward extra is added to the animation's arm base angle.
       armY   arm mesh length multiplier (longer, reaching arms)
       tiltZ  constant head roll (uneven, wrong-looking heads)
       nod    constant head pitch (hunched, head thrust forward/down)
       fwd    extra forward arm reach added in animateZombie
       eyeX   glowing-eye spacing (matches each variant's face layout)
       eyeMat which shared glow material the eyes use */
  var HORROR = {
    shambler: { armY: 1.18, tiltZ: 0.16, nod: 0.16, fwd: -0.18, eyeX: 0.09, eyeMat: 'glowRed' },
    runner: { armY: 1.06, tiltZ: -0.07, nod: 0.3, fwd: -0.1, eyeX: 0.1, eyeMat: 'glowAmber' },
    brute: { armY: 1.12, tiltZ: 0.05, nod: 0.22, fwd: -0.06, eyeX: 0.11, eyeMat: 'glowRed' },
    raincoat: { armY: 1.0, tiltZ: 0.1, nod: 0.26, fwd: -0.05, eyeX: 0.11, eyeMat: 'glowAmber' },
    stalker: { armY: 1.28, tiltZ: -0.17, nod: 0.24, fwd: -0.2, eyeX: 0.105, eyeMat: 'glow' }
  };

  /* Shared box-character builder: legs / torso / arms / head, pose
     (stoop/lean, arm reach) and root scaling — identical for every
     variant. Variant-specific extra meshes (torn patches, brute
     bib/straps/fists, raincoat skirt, hoods, eyes, runner headband…)
     are added by that variant's buildDetails() hook from its own file
     in js/entities/zombies/, called at the end with the finished core
     body available via e.parts. */
  function buildZombie(x, z, variantKey) {
    var v = GAME.ZombieVariants[variantKey] || GAME.ZombieVariants.shambler;
    var vm = mats[variantKey];
    var e = K.base('zombie', x, z, v.radius, v.hp, v.mass);
    e.variant = variantKey;
    e.label = v.label;
    e.cfg = v;
    e.zigPhase = Math.random() * 6;
    e.root.scaling.set(v.scale, v.scale, v.scale);
    var skin = mats.skin;
    var legH = v.shorts ? 0.4 : 0.78;
    /* Realism pass: the core body is no longer boxes. Legs/arms are
       tapered cylinders, the torso is a tapered cylinder squashed in Z
       (front face still ≈ the old box depth, so every variant's
       buildDetails patches — laid out against the old box faces — still
       sit on the body), and the head is a faceted sphere with a neck.
       Overall dimensions, pivots and pose angles are unchanged. */
    var legL = K.part(e.root, { t: 'cyl', dt: 0.21, db: 0.27, h: legH, rs: 7 }, vm.pants, -0.17, legH / 2, 0);
    var legR = K.part(e.root, { t: 'cyl', dt: 0.21, db: 0.27, h: legH, rs: 7 }, vm.pants, 0.17, legH / 2, 0);
    [legL, legR].forEach(function (l) { l.setPivotPoint(new BABYLON.Vector3(0, legH / 2, 0)); l.position.y = legH; });
    var torsoH = v.coat ? 1.15 : 0.85;
    var torso = K.part(e.root, { t: 'cyl', dt: v.overalls ? 0.82 : 0.62, db: v.overalls ? 0.98 : 0.54, h: torsoH, rs: 8 }, vm.shirt, 0, 0.78 + torsoH / 2, 0);
    torso.scaling.z = v.overalls ? 0.55 : 0.64;
    if (v.stoop || v.lean) torso.rotation.x = (v.stoop || v.lean) * 0.6;
    var armY = v.coat ? 1.55 : 1.32;
    var armL = K.part(e.root, { t: 'cyl', dt: 0.16, db: 0.2, h: 0.78, rs: 7 }, v.coat ? vm.shirt : skin, -0.48, armY, 0.3);
    var armR = K.part(e.root, { t: 'cyl', dt: 0.16, db: 0.2, h: 0.78, rs: 7 }, v.coat ? vm.shirt : skin, 0.48, armY, 0.3);
    [armL, armR].forEach(function (a) {
      a.setPivotPoint(new BABYLON.Vector3(0, 0.36, 0));
      a.rotation.x = v.armsForward || v.coat ? -1.35 : -0.9; // shambler/raincoat reach forward
    });
    K.part(e.root, { t: 'cyl', dt: 0.15, db: 0.18, h: 0.2, rs: 7 }, skin, 0, 1.68, 0); // neck
    var head = K.part(e.root, { t: 'sph', r: 0.25 }, skin, 0, 1.88, 0);
    e.parts = { legL: legL, legR: legR, armL: armL, armR: armR, head: head, torso: torso };

    /* ---- Horror pass 2: shared menace layer (visual only) --------
       Longer reaching arms, a hunched/tilted head, glowing eyes, a
       slack jaw and a chest wound — applied to every variant here so
       no variant is left looking tame, then each variant's own file
       adds its signature horror detail on top. Posture values come
       from the HORROR table above; animateZombie reads e.headTiltZ /
       e.headNod / e.armFwdExtra every frame. */
    var hz = HORROR[variantKey] || HORROR.shambler;
    e.headTiltZ = hz.tiltZ; e.headNod = hz.nod; e.armFwdExtra = hz.fwd;
    armL.scaling.y = hz.armY; armR.scaling.y = hz.armY;
    head.rotation.z = hz.tiltZ; head.rotation.x = hz.nod;
    // glowing eyes, parented to the head so they follow its tilt —
    // small emissive cores set in front of each variant's dark eye
    // details, spaced per variant. The Stalker keeps its own larger
    // green glow eyes (glowEyes flag) and skips this shared pair.
    if (!v.glowEyes) {
      var eyeM = mats[hz.eyeMat] || mats.glowRed;
      K.box(head, eyeM, 0.055, 0.03, 0.02, -hz.eyeX, 0.02, 0.235);
      K.box(head, eyeM, 0.055, 0.03, 0.02, hz.eyeX, 0.02, 0.235);
      // slack jaw: a dark open mouth under the face + a dropped chin
      // block (the Shambler already has its own jaw/chin in its file)
      if (variantKey !== 'shambler') {
        K.box(head, mats.dark, 0.15, 0.06, 0.03, 0.02, -0.165, 0.2);
        K.box(head, skin, 0.17, 0.06, 0.05, 0.02, -0.215, 0.19);
      }
    }
    // chest wound: dark-red gash across the upper chest (root space;
    // the Brute's sits higher, above its overalls bib, and the
    // Stalker's is a torn side wound — its file adds more on top)
    if (variantKey === 'brute') {
      var gash = K.box(e.root, mats.wound, 0.34, 0.07, 0.03, 0.05, 1.8, 0.235);
      gash.rotation.z = -0.18;
    } else if (variantKey === 'stalker') {
      var sideW = K.box(e.root, mats.wound, 0.03, 0.2, 0.16, -0.31, 1.25, 0.05);
      sideW.rotation.z = 0.1;
    } else if (variantKey !== 'raincoat') { // raincoat's wound is in its file (coat covers the chest)
      var gash2 = K.box(e.root, mats.wound, 0.26, 0.06, 0.03, -0.06, 1.38, 0.2);
      gash2.rotation.z = 0.22;
      K.box(e.root, mats.wound, 0.05, 0.16, 0.03, 0.08, 1.3, 0.2); // drip running down from the gash
    }
    // Variant detail meshes (eyes/hood/patches/gear) from the variant's
    // own file — see js/entities/zombies/<variant>.js.
    var buildDetails = variantBuilders[variantKey] || variantBuilders.shambler;
    if (buildDetails) buildDetails(K, e, mats, { vm: vm, v: v });
    /* ASSET PASS: swap in the real CC0 model for this variant (see
       GAME.ModelLoader.FILES — Quaternius zombies for shambler/runner,
       KayKit skeletons for brute/raincoat/stalker) as soon as it
       loads; the procedural body above stays only if the load fails.
       All movement/collision/behaviour stays on this entity either
       way — only the visible body changes. */
    var procMeshes = e.root.getChildMeshes(false);
    if (GAME.ModelLoader && GAME.ModelLoader.attachZombie) {
      GAME.ModelLoader.attachZombie(K.scene, variantKey, e.root, function (handle) {
        procMeshes.forEach(function (m) { m.isVisible = false; });
        e.model = handle;
      });
    }
    return e;
  }

  function updateZombie(e, dt, ctx) {
    var v = e.cfg;
    var d = GAME.dist2d(e.x, e.z, ctx.player.x, ctx.player.z);
    // Night Stalker slips away at dawn
    if (e.variant === 'stalker' && !ctx.isNight) {
      if (d < 30) {
        var ax = (e.x - ctx.player.x) / (d || 1), az = (e.z - ctx.player.z) / (d || 1);
        K.move(e, ax * 4.2 * dt, az * 4.2 * dt, dt);
      } else e.despawn = true;
      return;
    }
    var sight = ctx.isNight ? v.sightNight : v.sightDay;
    if (d < sight) {
      if (e.state !== 'chase') {
        e.state = 'chase';
        GAME.Audio.play('zombieChase', { pos: e, vol: v.quiet ? 0.3 : 1 });
      }
      e.state = 'chase';
    } else if (e.state === 'chase' && d > sight + 12) e.state = 'wander';
    if (e.state === 'chase') {
      var dx = (ctx.player.x - e.x) / (d || 1), dz = (ctx.player.z - e.z) / (d || 1);
      var speed = ctx.isNight ? v.speedNight : v.speedDay;
      if (e.variant === 'stalker') {
        // fast while unseen; creeps when the player is looking at it
        var f = GAME.Input.forwardVec();
        var seen = (dx * f.x + dz * f.z) < -0.15; // player facing the stalker
        speed = seen ? v.seenSpeed : v.unseenSpeed;
      }
      if (d > v.attackRange) {
        var mx = dx, mz = dz;
        if (v.zigzag) { // Raincoat: erratic zigzag approach
          e.zigPhase += dt * 5.2;
          var sway = Math.sin(e.zigPhase) * 0.85;
          mx = dx + -dz * sway; mz = dz + dx * sway;
          var ml = Math.sqrt(mx * mx + mz * mz) || 1; mx /= ml; mz /= ml;
        }
        K.move(e, mx * speed * dt, mz * speed * dt, dt);
      } else {
        e.root.rotation.y = Math.atan2(dx, dz);
        e.attackCd -= dt;
        if (e.attackCd <= 0) {
          e.attackCd = v.attackCd;
          if (e.model) e.model.playOnce('attack'); // ASSET PASS: Punch / melee-chop clip
          GAME.Audio.play('zombieAttack', { pos: e, vol: v.quiet ? 0.4 : 1 });
          var opts = null;
          if (v.playerKnockback) opts = { kb: { x: dx * v.playerKnockback, z: dz * v.playerKnockback } };
          K.damagePlayer(v.damage(ctx.day), 'zombie', opts);
        }
      }
    } else {
      K.wander(e, dt);
      K.move(e, e.dirX * 1.05 * dt, e.dirZ * 1.05 * dt, dt);
    }
    e.soundT -= dt;
    if (e.soundT <= 0) {
      e.soundT = (v.quiet ? 14 : 6) + Math.random() * 9;
      GAME.Audio.play('zombieGroan', { pos: e, vol: v.quiet ? 0.25 : 1 });
    }
  }

  function animateZombie(e, dt, t) {
    /* ASSET PASS: drive the imported model's locomotion clips from
       the entity's real speed (the procedural limb swings below keep
       running harmlessly on the hidden fallback body). */
    if (e.model) {
      e.model.setState(e.speedNow > 3.4 ? 'run' : e.speedNow > 0.2 ? 'walk' : 'idle',
        GAME.clamp(0.7 + e.speedNow * 0.25, 0.7, 1.8));
    }
    var v = e.cfg;
    var s = Math.sin(e.walkPhase), amp = GAME.clamp(e.speedNow * 0.16, 0, 0.55);
    if (e.variant === 'runner') amp = GAME.clamp(e.speedNow * 0.2, 0, 0.8);
    if (e.variant === 'brute') amp = GAME.clamp(e.speedNow * 0.1, 0, 0.3);
    e.parts.legL.rotation.x = s * amp;
    e.parts.legR.rotation.x = -s * amp;
    var armBase = (v.armsForward || v.coat) ? -1.35 : -0.9;
    armBase += e.armFwdExtra || 0; // horror pass: arms reach further forward
    e.parts.armL.rotation.x = armBase + s * amp * (e.variant === 'runner' ? 0.7 : 0.25);
    e.parts.armR.rotation.x = armBase - s * amp * (e.variant === 'runner' ? 0.7 : 0.25);
    e.root.position.y = e.feetY + Math.abs(Math.sin(e.walkPhase)) * 0.045 * (amp > 0.02 ? 1 : 0) * v.scale;
    // horror pass: the constant wrong-looking head tilt/nod from the
    // HORROR table, with the old gentle sway riding on top of it
    e.parts.head.rotation.z = (e.headTiltZ || 0) + Math.sin(t * 0.9 + e.id) * 0.09;
    e.parts.head.rotation.x = (e.headNod || 0) + Math.sin(t * 1.3 + e.id * 2.1) * 0.04;
    if (e.variant === 'shambler') {
      // lopsided shamble: the right leg drags (barely swings) and the
      // whole body rolls toward the weak side with every step
      e.parts.legR.rotation.x = -s * amp * 0.45;
      e.root.rotation.z = Math.sin(e.walkPhase) * 0.055;
    } else if (v.stoop) e.root.rotation.z = Math.sin(t * 1.7 + e.id) * 0.03; // raincoat/stalker sway
  }

  GAME.Entities.register('zombie', {
    build: function (x, z, spawnCtx) {
      var key = spawnCtx && spawnCtx.variant ? spawnCtx.variant
        : GAME.ZombieVariants.pick(spawnCtx ? spawnCtx.day : 1, spawnCtx ? spawnCtx.isNight : false);
      return buildZombie(x, z, key);
    },
    update: updateZombie,
    animate: animateZombie,
    initMats: function (M, shared) {
      mats = { skin: M('zSkin', new BABYLON.Color3(0.45, 0.58, 0.36)), dark: M('dark', new BABYLON.Color3(0.08, 0.08, 0.08)) };
      mats.glow = M('zGlow', new BABYLON.Color3(0.05, 0.1, 0.05), new BABYLON.Color3(0.2, 1.0, 0.35));
      // horror pass 2 shared materials: dark-red wound accent (stylized,
      // not gore), pale bone for ribs/claw tips/teeth, and two extra
      // eye-glow tones so each variant's eyes read differently at night
      mats.wound = M('zWound', new BABYLON.Color3(0.32, 0.05, 0.05), new BABYLON.Color3(0.1, 0.01, 0.01));
      mats.bone = M('zBone', new BABYLON.Color3(0.82, 0.78, 0.66));
      mats.glowRed = M('zGlowRed', new BABYLON.Color3(0.12, 0.02, 0.02), new BABYLON.Color3(1.0, 0.16, 0.08));
      mats.glowAmber = M('zGlowAmber', new BABYLON.Color3(0.12, 0.08, 0.02), new BABYLON.Color3(1.0, 0.62, 0.12));
      Object.keys(GAME.ZombieVariants).forEach(function (key) {
        if (key === 'pick') return; // 'pick' is the spawn-roll helper, not a variant
        mats[key] = variantMats(M, GAME.ZombieVariants[key], key);
      });
      shared.zombieSkin = mats.skin; shared.dark = mats.dark;
    }
  });
})();
