'use strict';
/* Ambient wildlife: rabbits (hop-and-pause, flee the player) and birds
   (circling flight, no ground collision). Registers with GAME.Entities. */
window.GAME = window.GAME || {};

(function () {
  var K = GAME.Entities.kit;

  /* ---------------- rabbit ---------------- */
  function buildRabbit(x, z) {
    var e = K.base('rabbit', x, z, 0.25, 1);
    var body = K.part(e.root, { t: 'sph', r: 0.24 }, K.mats.rabbit, 0, 0.26, 0); body.scaling.set(1, 0.85, 1.25);
    K.box(e.root, K.mats.rabbit, 0.07, 0.3, 0.04, -0.08, 0.62, 0.14);
    K.box(e.root, K.mats.rabbit, 0.07, 0.3, 0.04, 0.08, 0.62, 0.14);
    /* ASSET PASS 2: real CC0 bunny (Kenney Cube Pets, assets/models/
       animals/rabbit.glb) swaps in when loaded. Hop AI untouched. */
    var procMeshes = e.root.getChildMeshes(false);
    if (GAME.ModelLoader && GAME.ModelLoader.attachAnimal) {
      GAME.ModelLoader.attachAnimal(K.scene, 'rabbit', e.root, function (handle) {
        procMeshes.forEach(function (m) { m.isVisible = false; });
        e.model = handle;
      });
    }
    return e;
  }
  function updateRabbit(e, dt, ctx) {
    e.stateT -= dt;
    if (e.stateT <= 0) {
      e.stateT = 1 + Math.random() * 2.4;
      var a = Math.random() * Math.PI * 2; e.dirX = Math.cos(a); e.dirZ = Math.sin(a);
      if (Math.random() < 0.75) GAME.Audio.play('rabbitHop', { pos: e, vol: 0.5 });
    }
    if (e.stateT > 0.55) K.move(e, e.dirX * 2.0 * dt, e.dirZ * 2.0 * dt, dt); else e.speedNow = 0.4;
    var d = GAME.dist2d(e.x, e.z, ctx.player.x, ctx.player.z);
    if (d < 5) K.move(e, (e.x - ctx.player.x) / (d || 1) * 3.4 * dt, (e.z - ctx.player.z) / (d || 1) * 3.4 * dt, dt);
  }
  function animateRabbit(e) {
    /* ASSET PASS 2: bunny clips follow speed (its hop bob below is
       the root's, so the model rides it exactly like the old body). */
    if (e.model) e.model.setState(e.speedNow > 2.6 ? 'run' : e.speedNow > 0.5 ? 'walk' : 'idle', 1);
    e.root.position.y = e.feetY + Math.abs(Math.sin(e.walkPhase * 1.4)) * 0.16;
  }

  /* ---------------- bird ---------------- */
  function buildBird(x, z) {
    var e = K.base('bird', x, z, 0.3, 1);
    e.flyHeight = 15 + Math.random() * 8;
    e.circleR = 24 + Math.random() * 22;
    e.circleA = Math.random() * Math.PI * 2;
    e.centerX = x; e.centerZ = z;
    var body = K.part(e.root, { t: 'cyl', dt: 0.02, db: 0.16, h: 0.55, rs: 5 }, K.mats.bird, 0, 0, 0);
    body.rotation.x = Math.PI / 2;
    var wL = K.box(e.root, K.mats.bird, 0.85, 0.04, 0.3, -0.5, 0.05, 0);
    var wR = K.box(e.root, K.mats.bird, 0.85, 0.04, 0.3, 0.5, 0.05, 0);
    wL.setPivotPoint(new BABYLON.Vector3(0.42, 0, 0)); wR.setPivotPoint(new BABYLON.Vector3(-0.42, 0, 0));
    e.parts = { wL: wL, wR: wR };
    e.root.position.y = GAME.heightAt(x, z) + e.flyHeight;
    /* ASSET PASS 2: real CC0 parrot (Kenney Cube Pets, assets/models/
       animals/bird.glb) swaps in when loaded; it glides the same
       circle path (Cube Pets clips are perched-pet actions, so the
       flight itself stays code-driven, as with the old body). */
    var procMeshes = e.root.getChildMeshes(false);
    if (GAME.ModelLoader && GAME.ModelLoader.attachAnimal) {
      GAME.ModelLoader.attachAnimal(K.scene, 'bird', e.root, function (handle) {
        procMeshes.forEach(function (m) { m.isVisible = false; });
        e.model = handle;
      });
    }
    return e;
  }
  function updateBird(e, dt) {
    e.circleA += dt * 0.14;
    e.centerX += dt * 1.1; e.centerZ += dt * 0.4;
    var nx = e.centerX + Math.cos(e.circleA) * e.circleR;
    var nz = e.centerZ + Math.sin(e.circleA) * e.circleR;
    e.root.rotation.y = Math.atan2(nx - e.x, nz - e.z);
    e.x = nx; e.z = nz;
    e.root.position.set(e.x, GAME.heightAt(e.x, e.z) + e.flyHeight + Math.sin(e.circleA * 3) * 0.8, e.z);
  }
  function animateBird(e, dt, t) {
    if (e.model) e.model.setState('idle', 1); // ASSET PASS 2
    var flap = Math.sin(t * 9 + e.id * 2) * 0.75;
    e.parts.wL.rotation.z = flap; e.parts.wR.rotation.z = -flap;
  }

  GAME.Entities.register('rabbit', {
    build: buildRabbit, update: updateRabbit, animate: animateRabbit,
    initMats: function (M, mats) { mats.rabbit = M('rabbit', new BABYLON.Color3(0.8, 0.78, 0.75)); }
  });
  GAME.Entities.register('bird', {
    build: buildBird, update: updateBird, animate: animateBird,
    initMats: function (M, mats) { mats.bird = M('bird', new BABYLON.Color3(0.25, 0.35, 0.6)); }
  });
})();
