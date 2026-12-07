'use strict';
/* Menus & settings: button wiring for every screen, the paired settings
   controls (menu + pause copies kept in sync), settings persistence, the
   mute toggle, and graphics application (resolution scale, fog, shadow
   generator) driven by those settings. */
window.GAME = window.GAME || {};

GAME.Menus = (function () {
  var $ = GAME.$;

  function refreshShadowCasters() {
    var S = GAME.S;
    if (!S.shadowGen) return;
    var list = S.shadowGen.getShadowMap().renderList;
    list.length = 0;
    S.scene.meshes.forEach(function (m) { if (m.castShadow === true) list.push(m); });
  }

  function applyGraphics() {
    var S = GAME.S;
    var gfx = GAME.GFX[S.settings.graphics];
    S.engine.setHardwareScalingLevel(gfx.hardwareScale);
    S.scene.fogDensity = gfx.fogDensity * (GAME.Sky.isNight(S.tod) ? 1.4 : 1);
    S.camera.maxZ = gfx.viewDist + 160;
    GAME.World.setDensity(gfx.propDensity);
    if (S.shadowGen) { S.shadowGen.dispose(); S.shadowGen = null; }
    if (gfx.shadow > 0) {
      S.shadowGen = new BABYLON.ShadowGenerator(gfx.shadowMap, GAME.Sky.getSun());
      S.shadowGen.useBlurExponentialShadowMap = true;
      S.shadowGen.blurKernel = 32;
      refreshShadowCasters();
    }
    GAME.Sky.getSun().shadowEnabled = gfx.shadow > 0;
    GAME.World.updateChunks(GAME.Player.data.x, GAME.Player.data.z, gfx.chunkRadius);
  }

  function syncSettingsUI() {
    var settings = GAME.S.settings;
    ['gfxSelect', 'gfxSelect2'].forEach(function (id) { $(id).value = settings.graphics; });
    [['volMaster', 'volMaster2', 'volMaster'], ['volMusic', 'volMusic2', 'volMusic'], ['volSfx', 'volSfx2', 'volSfx']].forEach(function (grp) {
      var key = grp[2];
      $(grp[0]).value = Math.round(settings[key] * 100);
      $(grp[1]).value = Math.round(settings[key] * 100);
    });
  }
  function persistSettings() {
    var save = GAME.S.save, settings = GAME.S.settings;
    save.settings = settings;
    GAME.storeSave(save);
    GAME.Audio.setSettings(settings);
    GAME.Audio.setMuted(settings.muted);
  }
  function bindSettingsPair(selA, selB, key, isGfx) {
    [selA, selB].forEach(function (id) {
      $(id).addEventListener('change', function (ev) {
        var settings = GAME.S.settings;
        if (isGfx) { settings.graphics = ev.target.value; applyGraphics(); }
        else settings[key] = ev.target.value / 100;
        syncSettingsUI(); persistSettings();
        GAME.Audio.play('uiClick');
      });
      $(id).addEventListener('input', function (ev) {
        if (!isGfx) { GAME.S.settings[key] = ev.target.value / 100; persistSettings(); }
      });
    });
  }
  function toggleMute() {
    var settings = GAME.S.settings;
    settings.muted = !settings.muted;
    persistSettings();
    GAME.HUD.toast(settings.muted ? '🔇 Muted' : '🔊 Sound on');
  }

  function bind() {
    var S = GAME.S;
    bindSettingsPair('gfxSelect', 'gfxSelect2', null, true);
    bindSettingsPair('volMaster', 'volMaster2', 'volMaster', false);
    bindSettingsPair('volMusic', 'volMusic2', 'volMusic', false);
    bindSettingsPair('volSfx', 'volSfx2', 'volSfx', false);
    $('playBtn').addEventListener('click', function () { GAME.Audio.init(S.settings); GAME.Audio.play('uiClick'); GAME.Screens.startRun(); });
    $('howBtn').addEventListener('click', function () { GAME.Audio.play('uiClick'); S.prevFlow = 'menu'; S.flow = 'howto'; GAME.Screens.show('howMenu'); });
    $('settingsBtn').addEventListener('click', function () { GAME.Audio.play('uiClick'); S.prevFlow = 'menu'; S.flow = 'settings'; GAME.Screens.show('settingsMenu'); });
    $('howBackBtn').addEventListener('click', function () { GAME.Audio.play('uiClick'); S.flow = 'menu'; GAME.Screens.show('startMenu'); });
    $('settingsBackBtn').addEventListener('click', function () { GAME.Audio.play('uiClick'); S.flow = 'menu'; GAME.Screens.show('startMenu'); });
    $('resumeBtn').addEventListener('click', function () { GAME.Audio.play('uiClick'); GAME.Screens.resumeGame(); });
    $('restartBtn').addEventListener('click', function () { GAME.Audio.play('uiClick'); GAME.Screens.resetRun(); GAME.Screens.resumeGame(); });
    $('quitBtn').addEventListener('click', function () { GAME.Audio.play('uiClick'); S.flow = 'menu'; GAME.Screens.show('startMenu'); });
    $('againBtn').addEventListener('click', function () { GAME.Audio.play('uiClick'); GAME.Screens.resetRun(); GAME.Screens.startRun(); });
    $('overMenuBtn').addEventListener('click', function () { GAME.Audio.play('uiClick'); S.flow = 'menu'; GAME.Screens.show('startMenu'); });
    $('invCloseBtn').addEventListener('click', function () { GAME.Audio.play('invClose'); GAME.Screens.closeInventory(); });
  }

  return {
    bind: bind,
    syncSettingsUI: syncSettingsUI,
    persistSettings: persistSettings,
    toggleMute: toggleMute,
    applyGraphics: applyGraphics,
    refreshShadowCasters: refreshShadowCasters
  };
})();
