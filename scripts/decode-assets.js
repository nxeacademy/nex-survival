/* decode-assets.js — restores binary assets shipped as base64 text.
 *
 * Why: this repository is published through a text-only snapshot channel
 * that cannot carry binary files, so every binary asset (menu art,
 * recorded .ogg sounds, screenshots) is stored next to its target path
 * as `<path>.b64`. Running this script once (it also runs automatically
 * as part of `npm run dist`) decodes each `.b64` file back to the real
 * binary beside it. Idempotent: files that already exist with the right
 * size are left untouched.
 *
 * Split files: the largest payloads exceed what the publishing channel
 * can carry in one file, so they are stored as numbered chunks
 * `<path>.part001`, `<path>.part002`, ... Step 1 below concatenates each
 * chunk sequence back into `<path>` (plain byte concatenation — this
 * also applies to plain-text payloads such as js/vendor/babylon.js) and
 * removes the chunks; step 2 then decodes any resulting `.b64` as usual.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
let decoded = 0, skipped = 0, assembled = 0;

function skipDir(name) {
  return name === 'node_modules' || name === '.git' || name === 'dist';
}

/* Step 1: reassemble any `<path>.partNNN` sequences, anywhere in the tree. */
function reassemble(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDir(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { reassemble(full); continue; }
    const m = entry.name.match(/\.part(\d+)$/);
    if (!m || m[1] !== '001') continue; // only the first chunk triggers assembly
    const base = full.slice(0, -m[0].length);
    const parts = [];
    for (let i = 1; ; i++) {
      const p = base + '.part' + String(i).padStart(3, '0');
      if (!fs.existsSync(p)) break;
      parts.push(p);
    }
    if (!parts.length) continue;
    const data = Buffer.concat(parts.map(p => fs.readFileSync(p)));
    const same = fs.existsSync(base) && fs.statSync(base).size === data.length &&
      fs.readFileSync(base).equals(data);
    if (!same) fs.writeFileSync(base, data);
    for (const p of parts) fs.unlinkSync(p);
    assembled++;
    console.log('assembled', path.relative(root, base), data.length, 'bytes from', parts.length, 'parts');
  }
}

/* Step 2: decode every `.b64` file to its binary target. */
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDir(entry.name)) continue;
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

reassemble(root);
walk(root);
console.log(`decode-assets: ${assembled} assembled, ${decoded} decoded, ${skipped} already present`);
