/* decode-assets.js — restores binary assets shipped as base64 text.
 *
 * Why: this repository is published through a text-only snapshot channel
 * that cannot carry binary files, so every binary asset (menu art,
 * recorded .ogg sounds, screenshots) is stored next to its target path
 * as `<path>.b64`. Running this script once (it also runs automatically
 * as part of `npm run dist`) decodes each `.b64` file back to the real
 * binary beside it. Idempotent: files that already exist with the right
 * size are left untouched.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
let decoded = 0, skipped = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.b64')) {
      const target = full.slice(0, -4);
      const data = Buffer.from(fs.readFileSync(full, 'utf8').replace(/\s+/g, ''), 'base64');
      if (fs.existsSync(target) && fs.statSync(target).size === data.length) { skipped++; continue; }
      fs.writeFileSync(target, data);
      decoded++;
      console.log('decoded', path.relative(root, target), data.length, 'bytes');
    }
  }
}

walk(root);
console.log(`decode-assets: ${decoded} decoded, ${skipped} already present`);
