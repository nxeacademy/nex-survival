'use strict';
/* Shared collision system used by the player AND every NPC.
   (Moved verbatim from the old js/world.js — see COLLISION_QA.md.)

   COLLISION DESIGN
   - Every solid object registers a collider: {shape:'circle'|'box', x,z,
     r | hw,hd,rot, topY|null, tag}. topY = walkable top surface height.
   - GAME.Collision.move() resolves horizontal movement against all colliders
     whose top is more than STEP (0.62 m) above the mover's feet — those are
     walls. Colliders at/below step height are platforms: supportHeight()
     raises the mover onto them (low rocks, crates landed on from a jump,
     house floors).
   - GAME.Collision.supportHeight(x,z,feetY) = max(terrain, tops of platform
     colliders the mover is level with / falling onto).
   - All solid meshes also get Babylon checkCollisions = true and the scene
     has collisionsEnabled = true (native flag, e.g. for raycasts); gameplay
     movement uses the resolver above because Babylon's ellipsoid mover has
     no step-up behaviour for rocks.
   - Soft ground cover (grass tufts, flowers) is the ONLY non-solid decor —
     it is grass, not a structure. */
window.GAME = window.GAME || {};

GAME.Collision = (function () {
  var STEP = 0.62;
  var list = [];
  function add(c) { list.push(c); return c; }
  function removeByTag(tag) {
    for (var i = list.length - 1; i >= 0; i--) if (list[i].tag === tag) list.splice(i, 1);
  }
  function insideFootprint(c, x, z, pad) {
    if (c.shape === 'circle') return GAME.dist2d(x, z, c.x, c.z) <= c.r + pad;
    var dx = x - c.x, dz = z - c.z;
    var cos = Math.cos(-c.rot), sin = Math.sin(-c.rot);
    var lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
    return Math.abs(lx) <= c.hw + pad && Math.abs(lz) <= c.hd + pad;
  }
  function supportHeight(x, z, feetY) {
    var best = GAME.heightAt(x, z);
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.topY == null) continue;
      if (feetY >= c.topY - 0.45 && c.topY > best && insideFootprint(c, x, z, 0.12)) best = c.topY;
    }
    return best;
  }
  function isStepable(c, feetY) { return c.topY != null && (c.topY - feetY) <= STEP; }
  function resolveCircle(pos, radius, c) {
    var dx = pos.x - c.x, dz = pos.z - c.z;
    var d = Math.sqrt(dx * dx + dz * dz), min = c.r + radius;
    if (d >= min) return;
    if (d < 0.0001) { pos.x = c.x + min; return; }
    pos.x = c.x + dx / d * min; pos.z = c.z + dz / d * min;
  }
  function resolveBox(pos, radius, c) {
    var dx = pos.x - c.x, dz = pos.z - c.z;
    var cos = Math.cos(-c.rot), sin = Math.sin(-c.rot);
    var lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
    var qx = GAME.clamp(lx, -c.hw, c.hw), qz = GAME.clamp(lz, -c.hd, c.hd);
    var ddx = lx - qx, ddz = lz - qz;
    var d2 = ddx * ddx + ddz * ddz;
    var nlx = lx, nlz = lz;
    if (d2 > 0.000001) {
      var d = Math.sqrt(d2);
      if (d >= radius) return;
      nlx = qx + ddx / d * radius; nlz = qz + ddz / d * radius;
    } else {
      // centre inside the box: push out along the smallest penetration axis
      var px = c.hw + radius - Math.abs(lx), pz = c.hd + radius - Math.abs(lz);
      if (px < pz) nlx = (lx >= 0 ? 1 : -1) * (c.hw + radius); else nlz = (lz >= 0 ? 1 : -1) * (c.hd + radius);
    }
    var cos2 = Math.cos(c.rot), sin2 = Math.sin(c.rot);
    pos.x = c.x + nlx * cos2 - nlz * sin2;
    pos.z = c.z + nlx * sin2 + nlz * cos2;
  }
  return {
    STEP: STEP,
    add: add,
    remove: function (c) { var i = list.indexOf(c); if (i >= 0) list.splice(i, 1); },
    removeByTag: removeByTag,
    count: function () { return list.length; },
    supportHeight: supportHeight,
    /* True if a circle at x,z would overlap a non-steppable solid (spawn checks). */
    overlapsSolid: function (x, z, radius, feetY) {
      var p = { x: x, z: z };
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.overhead && feetY < c.topY - 1.2) continue; // high platform: no ground-level block
        if (isStepable(c, feetY)) continue;
        var before = { x: p.x, z: p.z };
        if (c.shape === 'circle') resolveCircle(p, radius, c); else resolveBox(p, radius, c);
        if (p.x !== before.x || p.z !== before.z) return true;
      }
      return false;
    },
    /* Move a circle (radius) by dx,dz at foot height feetY. Mutates pos {x,z}.
       Returns the support (ground) height at the final position. */
    move: function (pos, radius, feetY, dx, dz) {
      var start = { x: pos.x, z: pos.z };
      pos.x += dx; pos.z += dz;
      for (var pass = 0; pass < 2; pass++) {
        for (var i = 0; i < list.length; i++) {
          var c = list[i];
          if (c.overhead && feetY < c.topY - 1.2) continue; // e.g. watchtower platform: walking underneath must stay free
          if (isStepable(c, feetY)) continue;
          if (c.shape === 'circle') resolveCircle(pos, radius, c); else resolveBox(pos, radius, c);
        }
      }
      var support = supportHeight(pos.x, pos.z, feetY);
      if (support - feetY > STEP + 0.14) { // tried to enter something tall — cancel
        pos.x = start.x; pos.z = start.z;
        return supportHeight(pos.x, pos.z, feetY);
      }
      return support;
    }
  };
})();
