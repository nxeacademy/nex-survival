'use strict';
/* Nex Survival — bootstrap only: engine/scene setup, the loading
   sequence, wiring the systems together (input hooks, entity hooks), the
   day-night clock, the audio environment feed, and the main loop.
   Everything else lives in its own module:
     core/ (config, utils, state, input) · world/ (terrain, chunks, water,
     sky, vegetation, village, collision, textures) · entities/ (spawner,
     player, zombie, deer, wolf, ambient) · systems/ (survival, inventory,
     harvesting, audio) · ui/ (hud, minimap, menus, screens). */
window.GAME = window.GAME || {};

(function () {
  var $ = GAME.$;
  var S = GAME.S;
  S.save = GAME.loadSave();
  S.settings = S.save.settings;

  var TIPS = [
    'Tip: Zombies are faster and more numerous at night.',
    'Tip: Low rocks can be stepped onto — use high ground to escape.',
    'Tip: Cook Raw Meat at a campfire — it restores far more hunger.',
    'Tip: Deer flee when you get close. Crouch-walk? No — just sprint and swing.',
    'Tip: Walls, fences and trees block zombies too. Use the village.',
    'Tip: Press M to mute, Esc for settings, I for your inventory.'
  ];
  function setLoad(pct, tip) {
    $('loadBar').style.width = pct + '%';
    $('loadPct').textContent = Math.round(pct) + '%';
    if (tip) $('loadTip').textContent = tip;
  }
  function nextFrame() { return new Promise(function (r) { requestAnimationFrame(function () { r(); }); }); }

  async function boot() {
    var tipIdx = 0;
    var tipTimer = setInterval(function () { tipIdx = (tipIdx + 1) % TIPS.length; $('loadTip').textContent = TIPS[tipIdx]; }, 2600);
    try {
      setLoad(6, TIPS[0]);
      if (typeof BABYLON === 'undefined') throw new Error('Babylon.js failed to load (js/vendor/babylon.js).');
      var canvas = $('gameCanvas');
      S.engine = new BABYLON.Engine(canvas, true, { stencil: true });
      S.scene = new BABYLON.Scene(S.engine);
      S.scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
      var player = GAME.Player.data;
      S.camera = new BABYLON.FreeCamera('cam', new BABYLON.Vector3(player.x, player.feetY + GAME.Player.EYE, player.z), S.scene);
      S.camera.minZ = 0.1; S.camera.maxZ = 400;
      await nextFrame(); setLoad(20);
      S.textures = GAME.buildTextures(S.scene);
      GAME.Sky.init(S.scene, S.tod);
      await nextFrame(); setLoad(38);
      GAME.World.init(S.scene, S.textures, GAME.GFX[S.settings.graphics].propDensity);
      GAME.Entities.init(S.scene);
      GAME.Entities.setHooks({ onDamagePlayer: GAME.Survival.damagePlayer, onDeath: GAME.Harvest.onEntityDeath });
      await nextFrame(); setLoad(58);
      GAME.World.updateChunks(player.x, player.z, GAME.GFX[S.settings.graphics].chunkRadius);
      await nextFrame(); setLoad(76);
      GAME.Player.buildHero(S.scene, S.textures);
      if (GAME.ModelLoader) GAME.ModelLoader.init(S.scene); // ASSET PASS: CC0 GLB hero/zombie models load per entity (ASSET_PASS.md); procedural bodies are the fallback
      // FEATURES PASS: sword equipment, hand planting, fieldcraft (drink / placeable campfire) — systems/*.js, see FEATURES_PASS.md
      if (GAME.Equipment) GAME.Equipment.init();
      if (GAME.Planting) GAME.Planting.init();
      if (GAME.Fieldcraft) GAME.Fieldcraft.init();
      GAME.Menus.applyGraphics();
      GAME.Menus.bind();
      GAME.Menus.syncSettingsUI();
      GAME.Input.bind({
        onJump: GAME.Player.tryJump,
        onInteract: GAME.Harvest.interact,
        onEat: GAME.Inventory.eat,
        onOpenInventory: GAME.Screens.openInventory,
        onCloseInventory: GAME.Screens.closeInventory,
        onMute: GAME.Menus.toggleMute,
        onAttack: GAME.Harvest.attack,
        onLockLost: GAME.Screens.pauseGame
      });
      GAME.Audio.init(S.settings);
      await nextFrame(); setLoad(92);
      GAME.HUD.update();
      $('startBest').textContent = S.save.bestDays > 0 ? ('🏆 Best: survived to Day ' + S.save.bestDays + ' · ' + S.save.bestKills + ' zombie kills') : '';
      $('bestLabel').textContent = S.save.bestDays > 0 ? ('Best: Day ' + S.save.bestDays) : '';
      await nextFrame(); setLoad(100);
      clearInterval(tipTimer);
      S.flow = 'menu';
      GAME.Screens.show('startMenu');
      S.engine.runRenderLoop(loop);
      window.addEventListener('resize', function () { S.engine.resize(); });
    } catch (err) {
      clearInterval(tipTimer);
      $('loadTip').textContent = '⚠ ' + err.message;
      $('loadPct').textContent = 'Error';
      console.error(err);
    }
  }

  function updateTime(dt) {
    S.lastTod = S.tod;
    S.tod += dt / GAME.DAY_LEN;
    if (S.tod >= 1) {
      S.tod -= 1; S.day++;
      S.dayObjectiveShown = false; S.nightWarned = false;
      S.save.bestDays = Math.max(S.save.bestDays, S.day - 1); GAME.storeSave(S.save);
    }
    var h = GAME.Sky.hours(S.tod);
    if (!S.dayObjectiveShown && h >= 6 && h < 12) {
      S.dayObjectiveShown = true;
      GAME.HUD.objective('🌅 Day ' + S.day + ' — Gather, build up food. Tonight will be harder.', 6000);
      GAME.Audio.play('levelDay');
    }
    if (!S.nightWarned && h >= 18.6 && h < 19.4) {
      S.nightWarned = true;
      GAME.HUD.objective('🌙 Night is coming — stay near campfire light and keep your axe ready.', 6000);
    }
  }

  function audioEnv() {
    var player = GAME.Player.data;
    var riverD = Math.abs(player.x - GAME.riverX(player.z));
    var lakeD = GAME.dist2d(player.x, player.z, GAME.LAKE.x, GAME.LAKE.z) - GAME.LAKE.r;
    var waterLevel = GAME.clamp(1 - Math.min(riverD, Math.max(lakeD, 0)) / 26, 0, 1);
    return {
      isNight: GAME.Sky.isNight(S.tod),
      waterLevel: waterLevel,
      fireLevel: GAME.World.fireProximity(player.x, player.z),
      windLevel: GAME.clamp((player.feetY - 3) / 22, 0, 1),
      lowHealth: player.hp < 25 && S.flow === 'playing'
    };
  }

  var menuAngle = 0;
  function loop() {
    var engine = S.engine, scene = S.scene, camera = S.camera;
    var player = GAME.Player.data;
    var dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
    S.elapsed += dt;
    var flow = S.flow;
    var inGame = flow === 'playing' || flow === 'paused' || flow === 'inv' || flow === 'over';
    if (flow === 'playing') {
      updateTime(dt);
      GAME.Player.update(dt);
      GAME.Survival.update(dt);
      if (GAME.Equipment) GAME.Equipment.update(dt); // FEATURES PASS
      if (GAME.Planting) GAME.Planting.update(dt);
      if (GAME.Fieldcraft) GAME.Fieldcraft.update(dt);
      S.spawnTimer -= dt;
      if (S.spawnTimer <= 0) {
        S.spawnTimer = 2.5;
        GAME.Entities.ensurePopulations({ player: player, isNight: GAME.Sky.isNight(S.tod), day: S.day });
      }
      GAME.Entities.update(dt, { player: player, isNight: GAME.Sky.isNight(S.tod), day: S.day }, S.elapsed);
    } else if (!inGame) {
      // menu backdrop: slow orbit around the village
      menuAngle += dt * 0.045;
      var cx = Math.cos(menuAngle) * 30, cz = Math.sin(menuAngle) * 30;
      camera.position.set(cx, GAME.heightAt(cx, cz) + 11, cz);
      camera.setTarget(new BABYLON.Vector3(0, GAME.heightAt(0, 0) + 3.5, 0));
      S.tod = 0.42 + Math.sin(S.elapsed * 0.01) * 0.04; // pleasant late-morning light in menus
    }
    if (inGame || !inGame) {
      GAME.World.update(dt, S.elapsed, camera.position);
      S.chunkTimer -= dt;
      if (S.chunkTimer <= 0 && flow !== 'loading') {
        S.chunkTimer = 0.6;
        var built = GAME.World.updateChunks(player.x, player.z, GAME.GFX[S.settings.graphics].chunkRadius);
        if (built > 0) GAME.Menus.refreshShadowCasters();
      }
      S.shadowTimer -= dt;
      if (S.shadowTimer <= 0) { S.shadowTimer = 2.5; GAME.Menus.refreshShadowCasters(); }
      GAME.Sky.update(S.tod, { x: player.x, z: player.z, fogDensity: GAME.GFX[S.settings.graphics].fogDensity, isNight: GAME.Sky.isNight(S.tod) });
      if (flow === 'playing' || flow === 'paused' || flow === 'inv') {
        S.minimapTimer -= dt;
        if (S.minimapTimer <= 0) { S.minimapTimer = 0.12; GAME.Minimap.draw(); }
      }
      var f = GAME.Input.forwardVec();
      GAME.Audio.setListener(player.x, player.z, Math.atan2(f.x, f.z));
      GAME.Audio.update(dt, audioEnv());
    }
    scene.render();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
