'use strict';
/* External 3D model loader — ASSET PASS (see ASSET_PASS.md).
   Imon rejected the procedural primitive characters outright and
   ordered real free assets instead. This module now does exactly
   that: it loads CC0 .glb character models (KayKit + Quaternius,
   credits in assets/models/CREDITS.md) through Babylon's glTF loader
   (js/vendor/babylonjs.loaders.min.js — the pass-1 vendored core had
   no loader plugin; the loaders build is now vendored alongside it)
   and swaps them in for the procedural bodies:

     hero     → KayKit Rogue_Hooded          (assets/models/hero.glb)
     shambler → Quaternius Zombie_Male       (zombie-male.glb)
     runner   → Quaternius Zombie_Female     (zombie-female.glb)
     brute    → KayKit Skeleton_Warrior      (skeleton-warrior.glb)
     raincoat → KayKit Skeleton_Mage         (skeleton-mage.glb)
     stalker  → KayKit Skeleton_Rogue        (skeleton-rogue.glb)

   Every model is instanced from a cached AssetContainer, scaled so
   its feet sit exactly on the entity's ground origin (measured from
   the model's own bounding box — no floating, no sunk feet, no gaps),
   and its AnimationGroups are driven by the game's existing state
   (idle / walk / run / attack / death). Movement, colliders, variant
   physics and behaviour are untouched — only the visible body swaps.
   If a model fails to load, the procedural body stays visible as a
   fallback so the game never breaks. */
window.GAME = window.GAME || {};

GAME.ModelLoader = (function () {
  var FILES = {
    hero: 'assets/models/hero.glb',
    shambler: 'assets/models/zombie-male.glb',
    runner: 'assets/models/zombie-female.glb',
    brute: 'assets/models/skeleton-warrior.glb',
    raincoat: 'assets/models/skeleton-mage.glb',
    stalker: 'assets/models/skeleton-rogue.glb',
    /* Animals (ASSET PASS 2): Quaternius deer/wolf + Kenney Cube
       Pets bunny/parrot — see assets/models/CREDITS.md. */
    deer: 'assets/models/animals/deer.glb',
    wolf: 'assets/models/animals/wolf.glb',
    rabbit: 'assets/models/animals/rabbit.glb',
    bird: 'assets/models/animals/bird.glb',
    /* Environment (ASSET PASS 2): Kenney Nature Kit trees + rocks. */
    pineA: 'assets/models/nature/tree-pine-a.glb',
    pineB: 'assets/models/nature/tree-pine-b.glb',
    pineTall: 'assets/models/nature/tree-pine-tall.glb',
    leafyA: 'assets/models/nature/tree-leafy-a.glb',
    leafyB: 'assets/models/nature/tree-leafy-b.glb',
    leafyC: 'assets/models/nature/tree-leafy-c.glb',
    rockLargeA: 'assets/models/nature/rock-large-a.glb',
    rockLargeC: 'assets/models/nature/rock-large-c.glb',
    rockTall: 'assets/models/nature/rock-tall.glb',
    rockSmall: 'assets/models/nature/rock-small.glb'
  };
  var TARGET_H = { hero: 1.88, zombie: 1.82, deer: 1.5, wolf: 0.95, rabbit: 0.55, bird: 0.5 }; // metres, before variant scale
  /* Accessory meshes hidden on the hero model (KayKit packs ship every
     class prop in the hand slots; a survivor with an axe chop reads
     best with just the knife). Skeleton/zombie props stay — undead
     warriors with weapons are the point. */
  var HIDE_FOR = { hero: /crossbow|throwable|offhand/i };
  /* Animation-name candidates per game state, in priority order —
     KayKit clips: Idle/Walking_A/Running_A/1H_Melee_Attack_Chop/
     Death_A/Hit_A/Jump_Idle · Quaternius clips: Idle/Walk/Run/
     Punch/Death/RecieveHit/Jump. */
  var ANIM = {
    idle: ['Idle', 'idle', 'Unarmed_Idle'],
    walk: ['Walking_A', 'Walk', 'walk', 'Walking_D_Skeletons'],
    run: ['Running_A', 'Run', 'run', 'Gallop'],
    attack: ['1H_Melee_Attack_Chop', 'Punch', 'Attack'],
    death: ['Death_A', 'Death'],
    hit: ['Hit_A', 'RecieveHit'],
    jump: ['Jump_Idle', 'Jump'],
    eat: ['Eating', 'eat']
  };
  var LOOPING = { idle: true, walk: true, run: true };
  /* Facing, measured in-game (ASSET_PASS.md): with the imported
     __root__ handedness conversion left intact, every model in the
     set faces +Z in entity space — exactly like the procedural
     bodies — so no per-file flip is applied. (An earlier build that
     overwrote the root's −1 Z scale mirrored the models and made
     them look turned around; the holder below exists to avoid ever
     touching that conversion again.) */

  var containers = {}; // key -> Promise<AssetContainer|null>
  var status = { mode: 'loading', reason: 'not probed yet' };

  function pluginReady() {
    try {
      return typeof BABYLON !== 'undefined' && !!BABYLON.SceneLoader &&
        typeof BABYLON.GLTFFileLoader !== 'undefined';
    } catch (e) { return false; }
  }

  function getContainer(scene, key) {
    if (!containers[key]) {
      var path = FILES[key];
      var slash = path.lastIndexOf('/');
      containers[key] = BABYLON.SceneLoader.LoadAssetContainerAsync(path.slice(0, slash + 1), path.slice(slash + 1), scene)
        .then(function (c) { return c; })
        .catch(function (err) {
          console.warn('[ModelLoader] load failed for ' + key + ':', err && err.message);
          status = { mode: 'procedural', reason: 'load failed for ' + key };
          return null;
        });
    }
    return containers[key];
  }

  function pickGroup(groups, state) {
    var names = ANIM[state] || [];
    for (var i = 0; i < names.length; i++) {
      for (var j = 0; j < groups.length; j++) {
        // instantiateModelsToScene prefixes group names with the
        // entity key ('hero_Idle', 'shambler_Walk', …) — match the
        // bare clip name or its prefixed form.
        if (groups[j].name === names[i] || groups[j].name.endsWith('_' + names[i]) || groups[j].name.endsWith('|' + names[i])) return groups[j];
      }
    }
    return null;
  }

  /* Attach the model for `key` under `parent` (the entity's visual
     root). onReady(handle) fires once the model is visible; the
     caller hides its procedural meshes there. Resolves null on any
     failure (procedural fallback stays). */
  /* Measure a freshly instantiated model. Mesh hierarchy bounds are
     right for most files, but some skinned models (the Quaternius
     wolf) author their geometry tiny and carry the real size in the
     skeleton — for those, the bone span is the truth. */
  function measure(inst, root) {
    /* World matrices first: a freshly instantiated clone's node
       matrices are stale until something renders, and stale matrices
       inflate the bounds of bone-nested meshes (the Quaternius wolf
       measured 2.57 m this way; its true posed height is ~0.9 m). */
    root.computeWorldMatrix(true);
    var v = root.getHierarchyBoundingVectors(true);
    var meshH = v.max.y - v.min.y;
    var meshW = Math.max(v.max.x - v.min.x, v.max.z - v.min.z);
    try {
      if (inst.skeletons && inst.skeletons.length) {
        var bMin = Infinity, bMax = -Infinity;
        inst.skeletons.forEach(function (sk) {
          sk.bones.forEach(function (bone) {
            var p = bone.getAbsolutePosition();
            if (p.y < bMin) bMin = p.y;
            if (p.y > bMax) bMax = p.y;
          });
        });
        var boneH = bMax - bMin;
        if (isFinite(boneH) && boneH > 0.05 &&
          (meshH < 0.25 || meshH > 3.2 || Math.abs(meshH - boneH) / boneH > 0.6)) {
          return { h: boneH, minY: bMin, w: meshW };
        }
      }
    } catch (e) { /* fall through to mesh bounds */ }
    return { h: Math.max(0.01, meshH), minY: v.min.y, w: meshW };
  }

  /* opts: { compensateParentScale, baseOffsetY } — for rocks, whose
     parent is the scaled procedural rock mesh itself: the holder then
     counter-scales so the model keeps true world proportions, and
     baseOffsetY (world units, relative to the parent origin) seats
     its base. */
  function attach(scene, key, parent, targetH, onReady, opts) {
    if (!pluginReady() || !FILES[key]) {
      status = { mode: 'procedural', reason: 'glTF loader plugin unavailable' };
      return Promise.resolve(null);
    }
    return getContainer(scene, key).then(function (container) {
      if (!container) return null;
      try {
        var inst = container.instantiateModelsToScene(function (n) { return key + '_' + n; }, false);
        var root = inst.rootNodes[0];
        if (!root) return null;
        // Measure the model in its own space. The imported __root__
        // carries Babylon's handedness conversion (a Y-180 quaternion
        // and a −1 Z scale) — never overwrite either, or the model
        // ends up mirrored. All our own transforms go on a holder:
        // uniform scale to the target height, a lift so the lowest
        // point is exactly the parent's origin (feet on the ground —
        // no floating, no gaps), and the per-file facing correction.
        var meas = measure(inst, root);
        /* opts.targetWidth scales by horizontal extent instead of
           height (rocks: width is what the collider promises); when
           targetH is also given it drives Y separately, so a rock can
           match its collider's width AND its step-up top at once. */
        var s = (opts && opts.targetWidth) ? opts.targetWidth / Math.max(0.01, meas.w) : targetH / meas.h;
        var sY = (opts && opts.targetWidth && targetH) ? targetH / meas.h : s;
        var ps = (opts && opts.compensateParentScale && parent.scaling) ? parent.scaling : { x: 1, y: 1, z: 1 };
        var holder = new BABYLON.TransformNode(key + '_holder', scene);
        holder.scaling.set(s / ps.x, sY / ps.y, s / ps.z);
        holder.position.set(0, (-meas.minY * s + (opts && opts.baseOffsetY ? opts.baseOffsetY : 0)) / ps.y, 0);
        holder.parent = parent;
        root.parent = holder;
        var hide = HIDE_FOR[key];
        root.getChildMeshes(false).forEach(function (m) {
          m.isPickable = false;
          m.castShadow = true;
          m.alwaysSelectAsActiveMesh = true; // skinned meshes: never frustum-cull on bind-pose bounds
          if (hide && hide.test(m.name)) m.isVisible = false;
        });
        var handle = makeHandle(inst.animationGroups || []);
        status = { mode: 'external', reason: 'CC0 glb models live' };
        if (onReady) onReady(handle);
        return handle;
      } catch (err) {
        console.warn('[ModelLoader] instantiate failed for ' + key + ':', err && err.message);
        return null;
      }
    });
  }

  function makeHandle(groups) {
    var handle = {
      groups: groups,
      state: null,
      current: null,
      /* Looping locomotion states; re-calling with the same state is
         a no-op, speed scales with the entity's real speed. */
      setState: function (state, speedRatio) {
        if (handle.oneshot) return; // a one-shot clip (attack/death) owns the rig until it ends
        if (handle.state === state && handle.current) {
          handle.current.speedRatio = speedRatio || 1;
          return;
        }
        var g = pickGroup(groups, state);
        if (!g) return;
        if (handle.current) handle.current.stop();
        g.start(!!LOOPING[state], speedRatio || 1, g.from, g.to, false);
        handle.current = g;
        handle.state = state;
      },
      /* One-shot clips (attack / death / hit). Death stops locomotion
         for good. Returns true if the clip exists. */
      playOnce: function (state, onDone) {
        var g = pickGroup(groups, state);
        if (!g) return false;
        if (handle.current && handle.current !== g) handle.current.stop();
        handle.current = g;
        handle.state = state;
        handle.oneshot = true;
        g.stop();
        g.start(false, 1, g.from, g.to, false);
        var obs = g.onAnimationGroupEndObservable.add(function () {
          g.onAnimationGroupEndObservable.remove(obs);
          handle.oneshot = false;
          if (state !== 'death') handle.state = null; // force locomotion to re-pick next frame
          if (onDone) onDone();
        });
        return true;
      },
      stopAll: function () {
        groups.forEach(function (g) { g.stop(); });
        handle.current = null; handle.state = null;
      }
    };
    handle.setState('idle', 1);
    return handle;
  }

  return {
    FILES: FILES,
    status: function () { return status; },
    pluginReady: pluginReady,
    /* Boot probe kept from pass 1 (main.js calls it): now it just
       reports whether the glTF plugin is registered; the actual
       model loads happen per-entity in attachHero/attachZombie. */
    init: function (scene) {
      status = pluginReady()
        ? { mode: 'external', reason: 'glTF loader registered — CC0 models load per entity' }
        : { mode: 'procedural', reason: 'glTF loader plugin unavailable' };
      return status;
    },
    attachHero: function (scene, heroRoot, onReady) {
      return attach(scene, 'hero', heroRoot, TARGET_H.hero, onReady);
    },
    attachZombie: function (scene, variantKey, entityRoot, onReady) {
      return attach(scene, variantKey, entityRoot, TARGET_H.zombie, onReady);
    },
    attachAnimal: function (scene, kind, entityRoot, onReady) {
      return attach(scene, kind, entityRoot, TARGET_H[kind] || 1, onReady);
    },
    /* Static world dressing (trees/rocks): same loading path, no
       animation handle needed by the caller. */
    attachStatic: function (scene, key, parent, targetH, opts, onReady) {
      return attach(scene, key, parent, targetH, onReady, opts);
    }
  };
})();
