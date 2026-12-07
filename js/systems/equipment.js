'use strict';
/* Equipment system (FEATURES PASS): the player's sword as a real,
   persistent piece of gear with three states —
     stored   : in the inventory, not visible (unequipped)
     drawn    : equipped, in the hero's right hand — attacks use the
                sword's damage/range (see systems/harvesting.js)
     sheathed : kept on the hero's back — still equipped, one key
                press from drawn, but attacks fall back to the axe
   R toggles equip/unequip (stored <-> drawn), X toggles sheathe/draw,
   and clicking the sword HUD slot is the same as R. The state lives
   here for the whole run (it survives inventory/pause screens).
   The sword mesh itself is a small low-poly build (steel blade, brass
   guard, wrapped grip) that this module positions on the hero every
   frame from GAME.Player.data — it deliberately does NOT touch the
   hero model code (procedural or imported GLB), it rides whichever
   body is visible: hand when drawn, back when sheathed. */
window.GAME = window.GAME || {};

GAME.Equipment = (function () {
  var DAMAGE = 2;      // vs the axe's 1 (harvesting.js reads these)
  var RANGE = 3.6;     // vs the axe's 3.2
  var state = 'stored';
  var root = null;

  function player() { return GAME.Player.data; }
  function ensureInv() {
    var inv = player().inv;
    if (inv.sword === undefined) inv.sword = 1; // the hero owns one sword
    return inv;
  }

  function buildSword(scene) {
    root = new BABYLON.TransformNode('playerSword', scene);
    function M(name, r, g, b, spec) {
      var m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseColor = new BABYLON.Color3(r, g, b);
      m.specularColor = new BABYLON.Color3(spec, spec, spec);
      return m;
    }
    var steel = M('swordSteel', 0.68, 0.71, 0.76, 0.7);
    var edgeM = M('swordEdge', 0.85, 0.88, 0.92, 0.8);
    var brass = M('swordBrass', 0.72, 0.55, 0.22, 0.5);
    var gripM = M('swordGrip', 0.32, 0.2, 0.12, 0.05);
    function part(geo, mat, x, y, z) {
      var m = geo; m.material = mat; m.parent = root;
      m.position.set(x, y, z); m.castShadow = true; return m;
    }
    // blade: a flattened, tapered box stack — wide base, thin edge,
    // pointed tip (local +Y is the blade direction, origin at the grip)
    part(BABYLON.MeshBuilder.CreateBox('swBlade', { width: 0.075, height: 0.62, depth: 0.02 }, scene), steel, 0, 0.42, 0);
    part(BABYLON.MeshBuilder.CreateBox('swEdge', { width: 0.078, height: 0.6, depth: 0.008 }, scene), edgeM, 0, 0.42, 0.014);
    var tip = part(BABYLON.MeshBuilder.CreateCylinder('swTip', { diameterTop: 0.001, diameterBottom: 0.075, height: 0.14, radialSegments: 4 }, scene), steel, 0, 0.8, 0);
    tip.scaling.z = 0.27;
    part(BABYLON.MeshBuilder.CreateBox('swGuard', { width: 0.24, height: 0.045, depth: 0.06 }, scene), brass, 0, 0.1, 0);
    part(BABYLON.MeshBuilder.CreateCylinder('swGrip', { diameter: 0.05, height: 0.17, radialSegments: 7 }, scene), gripM, 0, 0, 0);
    part(BABYLON.MeshBuilder.CreateSphere('swPommel', { diameter: 0.075, segments: 8 }, scene), brass, 0, -0.11, 0);
    root.setEnabled(false);
  }

  function refreshSlot() {
    var slot = document.getElementById('slotSword');
    if (!slot) return;
    slot.classList.toggle('equipped', state === 'drawn');
    slot.classList.toggle('sheathed', state === 'sheathed');
  }
  function setState(next, silent) {
    state = next;
    ensureInv();
    refreshSlot();
    if (GAME.HUD) GAME.HUD.update();
    if (silent) return;
    if (next === 'drawn') { GAME.Audio.play('swing', { vol: 0.6 }); GAME.HUD.toast('⚔️ Sword equipped'); }
    else if (next === 'sheathed') { GAME.Audio.play('pickup', { vol: 0.7 }); GAME.HUD.toast('⚔️ Sword sheathed — kept on your back'); }
    else { GAME.Audio.play('pickup', { vol: 0.7 }); GAME.HUD.toast('⚔️ Sword stored in inventory'); }
  }
  function toggleEquip() { setState(state === 'stored' ? 'drawn' : 'stored'); }
  function toggleSheathe() { setState(state === 'drawn' ? 'sheathed' : (state === 'sheathed' ? 'drawn' : 'sheathed')); }

  function init() {
    ensureInv();
    document.addEventListener('keydown', function (ev) {
      if (GAME.S.flow !== 'playing') return;
      if (ev.code === 'KeyR') toggleEquip();
      else if (ev.code === 'KeyX') toggleSheathe();
    });
    var slot = document.getElementById('slotSword');
    if (slot) slot.addEventListener('click', function () {
      if (GAME.S.flow === 'playing' || GAME.S.flow === 'inv') toggleEquip();
    });
    refreshSlot();
  }

  /* Per-frame: build the mesh lazily, then ride the hero. */
  function update() {
    var scene = GAME.S.scene;
    if (!scene) return;
    if (!root) buildSword(scene);
    var p = player();
    if (state === 'stored') { root.setEnabled(false); return; }
    root.setEnabled(true);
    var a = p.facing;
    var fx = Math.sin(a), fz = Math.cos(a);   // hero forward (matches rotation.y facing)
    var rx = Math.cos(a), rz = -Math.sin(a);  // hero right
    if (state === 'drawn') {
      root.position.set(p.x + rx * 0.52 + fx * 0.2, p.feetY + 1.0, p.z + rz * 0.52 + fz * 0.2);
      root.rotation.set(0, 0, 0);
      root.rotation.y = a;
      if (p.swingT > 0) { // mirror the chop: blade sweeps down through the arc
        var pr = Math.sin((0.38 - p.swingT) / 0.38 * Math.PI);
        root.rotation.x = 0.7 - pr * 2.1;
      } else root.rotation.x = 0.7; // resting grip: blade angled forward-down
      root.rotation.z = -0.12;
    } else { // sheathed: flat across the back, blade pointing down-left
      root.position.set(p.x - fx * 0.3 - rx * 0.05, p.feetY + 1.42, p.z - fz * 0.3 - rz * 0.05);
      root.rotation.set(0, 0, 0);
      root.rotation.y = a;
      root.rotation.x = 2.75; // blade flipped to point down the back
      root.rotation.z = 0.65; // diagonal carry
    }
  }

  return {
    DAMAGE: DAMAGE, RANGE: RANGE,
    init: init, update: update,
    isDrawn: function () { return state === 'drawn'; },
    state: function () { return state; },
    stateLabel: function () { return state === 'drawn' ? 'In hand' : (state === 'sheathed' ? 'On back' : 'Kept'); },
    equip: function () { setState('drawn'); },
    sheathe: function () { setState('sheathed'); },
    store: function () { setState('stored'); },
    /* QA/screenshot hook: set state without toasts/sounds. */
    _setState: function (s) { setState(s, true); }
  };
})();
