'use strict';
/* Wolf: builder (snout, ears, tail), pack-hunter chase/attack AI with
   night howls, and the tail-wag animator. Registers with GAME.Entities. */
window.GAME = window.GAME || {};

(function () {
  var K = GAME.Entities.kit;

  function buildWolf(x, z) {
    var mats = K.mats;
    var e = K.base('wolf', x, z, 0.45, 3);
    K.box(e.root, mats.wolf, 0.45, 0.5, 1.0, 0, 0.72, 0);
    [[-0.14, -0.32], [0.14, -0.32], [-0.14, 0.32], [0.14, 0.32]].forEach(function (o) {
      K.box(e.root, mats.wolfDark, 0.11, 0.5, 0.11, o[0], 0.25, o[1]);
    });
    K.box(e.root, mats.wolf, 0.34, 0.36, 0.4, 0, 0.95, 0.62);
    K.box(e.root, mats.wolfDark, 0.18, 0.18, 0.3, 0, 0.86, 0.92); // snout
    K.part(e.root, { t: 'cyl', dt: 0, db: 0.16, h: 0.24, rs: 4 }, mats.wolfDark, -0.11, 1.22, 0.55);
    K.part(e.root, { t: 'cyl', dt: 0, db: 0.16, h: 0.24, rs: 4 }, mats.wolfDark, 0.11, 1.22, 0.55);
    var tail = K.box(e.root, mats.wolfDark, 0.12, 0.12, 0.5, 0, 0.85, -0.68); tail.rotation.x = 0.6;
    e.parts = { tail: tail };
    /* ASSET PASS 2: real CC0 wolf model (Quaternius, assets/models/
       animals/wolf.glb) swaps in when loaded; procedural fallback
       only. Pack AI untouched. */
    var procMeshes = e.root.getChildMeshes(false);
    if (GAME.ModelLoader && GAME.ModelLoader.attachAnimal) {
      GAME.ModelLoader.attachAnimal(K.scene, 'wolf', e.root, function (handle) {
        procMeshes.forEach(function (m) { m.isVisible = false; });
        e.model = handle;
      });
    }
    return e;
  }

  function updateWolf(e, dt, ctx) {
    var d = GAME.dist2d(e.x, e.z, ctx.player.x, ctx.player.z);
    if (d < 11 && e.state !== 'chase') { e.state = 'chase'; GAME.Audio.play('wolfGrowl', { pos: e }); }
    if (e.state === 'chase') {
      if (d > 20) { e.state = 'wander'; }
      else {
        var dx = (ctx.player.x - e.x) / (d || 1), dz = (ctx.player.z - e.z) / (d || 1);
        if (d > 1.85) K.move(e, dx * 4.4 * dt, dz * 4.4 * dt, dt);
        else {
          e.root.rotation.y = Math.atan2(dx, dz);
          e.attackCd -= dt;
          if (e.attackCd <= 0) {
            e.attackCd = 1.3;
            if (e.model) e.model.playOnce('attack'); // ASSET PASS 2: bite clip
            GAME.Audio.play('wolfAttack', { pos: e });
            K.damagePlayer(11, 'wolf');
          }
        }
      }
    } else {
      K.wander(e, dt);
      K.move(e, e.dirX * 1.5 * dt, e.dirZ * 1.5 * dt, dt);
    }
    e.soundT -= dt;
    if (e.soundT <= 0) {
      e.soundT = 16 + Math.random() * 18;
      if (ctx.isNight && Math.random() < 0.4) GAME.Audio.play('wolfHowl', { pos: e });
      else if (Math.random() < 0.3) GAME.Audio.play('wolfGrowl', { pos: e });
    }
  }

  function animateWolf(e, dt, t) {
    /* ASSET PASS 2: model clips follow real speed (Gallop on the
       chase, Walk on the prowl). */
    if (e.model) {
      e.model.setState(e.speedNow > 3 ? 'run' : e.speedNow > 0.25 ? 'walk' : 'idle',
        GAME.clamp(0.7 + e.speedNow * 0.2, 0.7, 1.6));
    }
    if (e.parts.tail) e.parts.tail.rotation.y = Math.sin(t * 3 + e.id) * 0.25;
  }

  GAME.Entities.register('wolf', {
    build: buildWolf,
    update: updateWolf,
    animate: animateWolf,
    initMats: function (M, mats) {
      mats.wolf = M('wolf', new BABYLON.Color3(0.45, 0.46, 0.5));
      mats.wolfDark = M('wolfD', new BABYLON.Color3(0.3, 0.3, 0.34));
    }
  });
})();
