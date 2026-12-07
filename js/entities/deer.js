'use strict';
/* Deer: builder (neck-pivot head, optional antlers), flee/graze/wander AI
   and the graze animator. Registers itself with GAME.Entities. */
window.GAME = window.GAME || {};

(function () {
  var K = GAME.Entities.kit;

  function buildDeer(x, z) {
    var mats = K.mats;
    var e = K.base('deer', x, z, 0.5, 2);
    K.box(e.root, mats.deer, 0.55, 0.62, 1.15, 0, 0.95, 0);
    [[-0.18, -0.4], [0.18, -0.4], [-0.18, 0.4], [0.18, 0.4]].forEach(function (o) {
      K.box(e.root, mats.deerDark, 0.13, 0.7, 0.13, o[0], 0.35, o[1]);
    });
    var pivot = new BABYLON.TransformNode('neck', K.scene); pivot.parent = e.root; pivot.position.set(0, 1.15, 0.62);
    var head = K.box(pivot, mats.deer, 0.3, 0.34, 0.5, 0, 0.18, 0.18);
    K.box(pivot, mats.deerDark, 0.16, 0.16, 0.2, 0, 0.12, 0.46);
    if (Math.random() < 0.6) { // antlers
      K.box(pivot, mats.trunkBrown, 0.06, 0.4, 0.06, -0.14, 0.5, 0.05).rotation.z = 0.4;
      K.box(pivot, mats.trunkBrown, 0.06, 0.4, 0.06, 0.14, 0.5, 0.05).rotation.z = -0.4;
    }
    e.headPivot = pivot; e.parts = { head: head };
    /* ASSET PASS 2: real CC0 deer model (Quaternius, assets/models/
       animals/deer.glb) swaps in when loaded; procedural body is the
       fallback only. Behaviour/AI untouched. */
    var procMeshes = e.root.getChildMeshes(false);
    if (GAME.ModelLoader && GAME.ModelLoader.attachAnimal) {
      GAME.ModelLoader.attachAnimal(K.scene, 'deer', e.root, function (handle) {
        procMeshes.forEach(function (m) { m.isVisible = false; });
        e.model = handle;
      });
    }
    return e;
  }

  function updateDeer(e, dt, ctx) {
    var d = GAME.dist2d(e.x, e.z, ctx.player.x, ctx.player.z);
    if (d < 9) {
      if (e.state !== 'flee') { e.state = 'flee'; GAME.Audio.play('deerFlee', { pos: e }); }
      var dx = (e.x - ctx.player.x) / (d || 1), dz = (e.z - ctx.player.z) / (d || 1);
      K.move(e, dx * 5.3 * dt, dz * 5.3 * dt, dt);
    } else {
      if (e.state === 'flee' && d > 16) e.state = 'wander';
      if (e.state !== 'flee') {
        e.stateT -= dt;
        if (e.stateT <= 0) {
          e.stateT = 2.5 + Math.random() * 3;
          e.state = Math.random() < 0.45 ? 'graze' : 'wander';
          var a = Math.random() * Math.PI * 2; e.dirX = Math.cos(a); e.dirZ = Math.sin(a);
        }
        if (e.state === 'wander') K.move(e, e.dirX * 1.2 * dt, e.dirZ * 1.2 * dt, dt);
        else e.speedNow = 0;
      }
    }
    e.soundT -= dt;
    if (e.soundT <= 0) { e.soundT = 14 + Math.random() * 16; if (Math.random() < 0.5) GAME.Audio.play('deerCall', { pos: e }); }
  }

  function animateDeer(e) {
    /* ASSET PASS 2: the model's own clips follow the AI state —
       Eating while grazing, Gallop while fleeing, Walk wandering. */
    if (e.model) {
      if (e.state === 'graze') e.model.setState('eat', 1);
      else if (e.state === 'flee') e.model.setState('run', 1.1);
      else e.model.setState(e.speedNow > 0.25 ? 'walk' : 'idle', 1);
    }
    if (e.headPivot) e.headPivot.rotation.x = e.state === 'graze' ? 0.95 : 0.05;
  }

  GAME.Entities.register('deer', {
    build: buildDeer,
    update: updateDeer,
    animate: animateDeer,
    initMats: function (M, mats) {
      mats.deer = M('deer', new BABYLON.Color3(0.62, 0.45, 0.3));
      mats.deerDark = M('deerD', new BABYLON.Color3(0.45, 0.32, 0.22));
      mats.trunkBrown = M('tBrown', new BABYLON.Color3(0.4, 0.3, 0.2));
    }
  });
})();
