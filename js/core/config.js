'use strict';
/* Global config: graphics presets and default settings.
   Save/load lives in core/state.js. */
window.GAME = window.GAME || {};

GAME.SAVE_KEY = 'lowpoly-survival-save-v1';

GAME.GFX = {
  low:    { label: 'Low',    chunkRadius: 1, shadow: 0,    shadowMap: 0,    fogDensity: 0.012, viewDist: 110, propDensity: 0.55, hardwareScale: 1.5 },
  medium: { label: 'Medium', chunkRadius: 2, shadow: 1024, shadowMap: 1024, fogDensity: 0.007, viewDist: 175, propDensity: 0.8,  hardwareScale: 1.0 },
  high:   { label: 'High',   chunkRadius: 2, shadow: 2048, shadowMap: 2048, fogDensity: 0.005, viewDist: 230, propDensity: 1.0,  hardwareScale: 1.0 }
};

GAME.DEFAULT_SETTINGS = { graphics: 'medium', volMaster: 0.8, volMusic: 0.5, volSfx: 0.9, muted: false };
