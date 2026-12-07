# DESIGN_QA.md — Professional Design Specification & QA Checklist

Companion to COLLISION_QA.md. Standard: the game must look *designed*, not
assembled from defaults — one art direction across the 3D world, every 2D
screen, and the HUD, matching the approved low-poly concept images
(warm sunlight, green hills, blue river/lake, wooden village, clean HUD
with bars bottom-left, inventory bottom-right, mini-map top-right).

## 1. One art direction (single source of truth)

- [ ] A single palette is defined once (CSS variables + a matching JS/world
      palette) and used everywhere — no screen or 3D material invents its
      own colours. Reference palette: deep forest green, moss, warm amber
      accent, parchment text, danger red, stamina gold, hunger orange.
- [ ] World colours echo the UI palette: foliage/roofs/water in the world
      and panels/buttons in the UI read as one game.
- [ ] Typography: exactly two roles — a chunky display style for the logo /
      screen titles, one clean UI sans for everything else. No screen uses
      a third font, default browser font, or unstyled system look.
- [ ] Every panel uses the same panel treatment (same translucent dark
      background, same border colour/width, same corner radius, same
      shadow) — menus, HUD panels, inventory slots, toasts, hints.
- [ ] Buttons have one primary style (gradient + border + shadow + hover
      state) and one secondary/ghost style; every screen uses them, no
      bare default `<button>` anywhere.

## 2. Screen flow (all five screens must exist and be designed)

Flow: **Loading → Main Menu → (How to Play) → Game → Pause/Settings →
Game Over → back to Menu/Restart.** No dead ends, no screen reachable only
by accident.

- [ ] **Loading screen:** game logo/title, progress bar in the accent
      colour with % text, a rotating tip line, same gradient background
      family as the menu. Never a blank/black page while Babylon loads.
- [ ] **Main menu:** designed logo lockup (badge + styled title, not a
      plain `<h1>`), tagline, large Play button, secondary buttons
      (How to Play, Settings or best-score line), controls summary or a
      link to it, best score shown if a save exists. Background is a
      gradient/scene treatment, not flat black.
- [ ] **How to Play:** panel with the full PC control list and the goal
      ("gather by day, survive by night"), readable line-height, a Back /
      Close button. Reachable from the main menu AND from pause.
- [ ] **Settings (in pause, and ideally menu):** graphics quality
      (Low/Medium/High), Master/Music/Effects sliders — labelled, aligned
      in one panel, controls styled (accent-coloured sliders/selects), not
      raw browser defaults on a bare background.
- [ ] **Pause:** title, settings panel, Resume + Restart buttons; game
      visibly frozen behind a dimmed overlay; Esc toggles.
- [ ] **Game Over:** distinct title treatment (danger tint), score block
      (days survived, zombie kills, items gathered, best score), Play
      Again + (menu if available). Not the pause menu with different text.
- [ ] **Transitions:** screens fade (opacity transition), pointer lock is
      requested on Play/Resume and released on pause/game-over — no jarring
      instant cuts or stuck mouse.
- [ ] All screens share the same background treatment (radial forest
      gradient family) and panel style from §1.

## 3. HUD (must match the concept images, not default boxes)

Concept reference: bottom-left stat bars with icons, bottom-right
inventory slots with icon + name + count badge, top-right rounded
mini-map, top-left Day/time, centre crosshair, nothing else on screen.

- [ ] Stat bars: three bars (Health red, Stamina gold, Hunger orange) in
      one panel, icon per bar, rounded bar tracks with borders, smooth
      width transition when values change; panel uses the shared panel
      style (§1) — not an unstyled div with plain rectangles.
- [ ] Inventory: four slots (Wood, Stone, Food, Berries), equal size,
      rounded, same panel treatment, icon + small name + count as a
      corner badge in the accent colour. Counts update live.
- [ ] Mini-map: rounded square, accent border, panel-style background;
      drawn content (terrain/water/player/enemies) uses the palette —
      not a raw canvas with default colours.
- [ ] Top-left Day/time block sits in the same panel treatment; Day in
      accent colour, time below in smaller text.
- [ ] Crosshair: small, subtle, centred; interact hint appears as a pill
      near centre only when an interaction is available; toasts/objective
      banners use the panel style and fade — no browser alerts, no plain
      white text dumped on screen.
- [ ] Spacing discipline: HUD elements anchor to consistent margins
      (≈16 px corners), nothing overlaps the mini-map or inventory at
      1280×720; HUD hidden on menu screens, shown only in game.

## 4. World & village composition (composed, not scattered)

- [ ] **Village is composed along the dirt road:** houses face the road on
      both sides with small setbacks, fences/crates aligned to plots, not
      random positions/rotations. A player standing on the road sees a
      street, not a jumble.
- [ ] **Centre landmark:** a central campfire (with seating/stones/crates)
      acts as the village heart and the player's home reference point;
      the watchtower is visible from the village centre and from spawn
      (landmark sightline) so the player can orient.
- [ ] **Sightlines:** from spawn, at least the village + one mountain +
      water are visible; the road visually leads somewhere (village →
      lake/river direction), trees frame rather than block key views.
- [ ] **Nature placement follows rules, not pure scatter:** trees cluster
      into woods and thin near the road/village, rocks favour slopes and
      the mountain foot, bushes/berries near trees and houses, grass
      everywhere on grassland only. Nothing spawns on the road, in the
      river/lake bed centre, inside houses, or floating on slopes
      (props sit ON the sampled ground height, aligned to it).
- [ ] **Consistent prop language:** houses share one construction kit
      (same wood, same roof colour/shape family, varied size/rotation
      slightly), fences share one style, crates/barrels repeat — variety
      through arrangement, not through clashing one-off models.
- [ ] Day-night lighting keeps the palette: warm day, orange sunset,
      blue night — no grey/default lighting at any hour; fog colour
      matches sky at all times.

## 5. Code & file structure (professional, modular)

- [ ] One responsibility per file, loaded in dependency order:
      `config.js` (settings/save), `utils.js` (noise/height/RNG),
      `textures.js` (procedural textures/sky), `audio.js` (sound system),
      `world.js` (terrain/chunks/village/props + colliders),
      `entities.js` (player/NPC logic), `game.js` (boot, HUD, menus,
      main loop). No thousand-line single file, no duplicated helpers.
- [ ] All tunable numbers (speeds, stats, spawn rates, palette, graphics
      presets) live in config/constants — not magic numbers scattered
      through logic files.
- [ ] `index.html` contains structure only (screens + HUD), `css/style.css`
      all presentation, JS all behaviour — no inline styles/scripts for
      game logic beyond script tags.
- [ ] Electron files (`main.js`, `package.json`) and the GitHub Actions
      workflow are separate from game code; game code must also run
      standalone in a browser for testing.
- [ ] README documents: controls, how to run, how to build the .EXE,
      file map, audio credits/placeholders.

## 6. Review method

Design review is done from the actual files (CSS values, HTML structure,
world-placement code) plus, when runnable, screenshots at 1280×720 of:
loading, menu, how-to-play, gameplay day, gameplay night, pause, game
over. Any item above that cannot be verified from code alone is listed in
the QA report as "parent must verify visually" — it is not assumed pass.


---

## 7. Code review results (QA agent, 2026-12-07)

**Verified PASS (from files)**
- Palette/typography: one `:root` palette in style.css (forest/moss/amber/
  parchment/red/gold/orange), display + UI font roles, shared `.panelBox`,
  `.bigBtn` primary and `.ghostBtn` secondary styles used on every screen.
- Screen flow complete: Loading (logo, animated bar, %, rotating tips) →
  Main Menu (logo lockup, Play, How to Play, Settings, best-score line) →
  How to Play panel → Settings from BOTH menu and Pause (synced controls)
  → Pause (Resume/Restart/Main Menu) → Inventory → Game Over (distinct
  danger title, score block, Play Again/Main Menu). Screens fade via
  `.screen` opacity transitions; pointer lock enter/exit is wired to
  Play/Resume and Pause/Game Over.
- HUD matches the concept layout: panelled stat bars bottom-left with
  icons and gradient fills, 4 inventory slots bottom-right with count
  badges, rounded accent-bordered mini-map top-right (drawn with palette
  colours: terrain, river, lake, campfires, entities, player arrow),
  Day/time panel top-left, subtle crosshair, pill interact hint, fading
  objective banner and toasts. Corner margins consistent (14–16 px).
- World composition (world.js `buildVillage`): 6 houses in plots facing
  the road on both sides, central campfire plaza at spawn, second campfire
  at the lake, watchtower at (27,−32) as a landmark, fences lining the
  road corridor, crates grouped by houses, village trees at set points.
  Chunk props follow density zones (village clearing, sparser river
  banks, forest belt, thin high slopes) and are excluded from the road,
  water and village radius — composed rules, not pure scatter.
- File structure matches §5 exactly: config / utils / textures / audio /
  world / entities / game, CSS-only presentation, HTML-only structure,
  Electron files separate, README present.

**Fix applied by QA (css/style.css)**
- HUD panel and inventory-slot borders used plain white (≈.22/.35 alpha)
  while every menu panel uses the amber `--panelBorder`. Unified both to
  `var(--panelBorder)` so HUD and menus share one panel treatment (§1/§3).

**Parent must verify visually (cannot be checked from code alone)**
- Screenshots at 1280×720 of loading, menu, how-to-play, day gameplay,
  night gameplay, pause, game over — check overlap, readability, and that
  night lighting keeps the palette (lighting code does warm day / orange
  dusk / blue moonlight, fog colour follows the sky gradient).
- Fence runs sit on the plateau edge: fence root Y is sampled at the run
  centre only, so posts at the ends of long runs on the plateau rim may
  float or sink slightly. Check the two southern fence runs in game.
- Menu backdrop orbit (game.js) frames the village from 30 m — confirm
  the watchtower/mountains sightline reads as intended (§4).
