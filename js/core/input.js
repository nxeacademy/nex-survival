'use strict';
/* Keyboard / mouse input and pointer lock.
   Owns the held-keys map and the camera yaw/pitch. Game actions are
   delegated to hooks supplied by js/main.js (jump, interact, eat,
   inventory, mute, attack, pointer-lock-lost). */
window.GAME = window.GAME || {};

GAME.Input = (function () {
  var keys = {};
  var yaw = Math.PI, pitch = 0; // face the village from spawn
  var hooks = {};

  function forwardVec() {
    var cp = Math.cos(pitch);
    return { x: Math.sin(yaw) * cp, y: Math.sin(pitch), z: Math.cos(yaw) * cp };
  }
  function lockPointer() { GAME.$('gameCanvas').requestPointerLock(); }

  return {
    keys: keys,
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    forwardVec: forwardVec,
    lockPointer: lockPointer,
    bind: function (h) {
      hooks = h || {};
      document.addEventListener('keydown', function (ev) {
        keys[ev.code] = true;
        var flow = GAME.S.flow;
        if (flow === 'playing') {
          if (ev.code === 'Space') { ev.preventDefault(); if (hooks.onJump) hooks.onJump(); }
          if (ev.code === 'KeyE' && hooks.onInteract) hooks.onInteract();
          if (ev.code === 'KeyF' && hooks.onEat) hooks.onEat();
          if (ev.code === 'KeyI' || ev.code === 'Tab') { ev.preventDefault(); if (hooks.onOpenInventory) hooks.onOpenInventory(); }
          if (ev.code === 'KeyM' && hooks.onMute) hooks.onMute();
        } else if (flow === 'inv' && (ev.code === 'KeyI' || ev.code === 'Tab' || ev.code === 'Escape')) {
          ev.preventDefault(); if (hooks.onCloseInventory) hooks.onCloseInventory();
        }
      });
      document.addEventListener('keyup', function (ev) { keys[ev.code] = false; });
      document.addEventListener('mousemove', function (ev) {
        if (GAME.S.flow !== 'playing' || document.pointerLockElement !== GAME.$('gameCanvas')) return;
        yaw -= ev.movementX * 0.0024;
        pitch -= ev.movementY * 0.0024;
        pitch = GAME.clamp(pitch, -1.35, 1.35);
      });
      document.addEventListener('mousedown', function (ev) {
        if (GAME.S.flow === 'playing' && document.pointerLockElement === GAME.$('gameCanvas') && ev.button === 0 && hooks.onAttack) hooks.onAttack();
      });
      GAME.$('gameCanvas').addEventListener('click', function () {
        if (GAME.S.flow === 'playing' && document.pointerLockElement !== GAME.$('gameCanvas')) lockPointer();
      });
      document.addEventListener('pointerlockchange', function () {
        if (GAME.S.flow === 'playing' && document.pointerLockElement !== GAME.$('gameCanvas')) {
          if (hooks.onLockLost) hooks.onLockLost();
        }
      });
    }
  };
})();
