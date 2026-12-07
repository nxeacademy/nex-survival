# Audio Credits — Nex Survival

36 of the game's 37 sounds are **real recordings** bundled in this folder,
sourced only from licence-safe libraries that permit use in a shipped,
commercial game (CC0 / public domain, plus one CC-BY file credited below).
Every file was converted to Ogg Vorbis (44.1 kHz) and, where noted, trimmed
to a gameplay-length segment with ffmpeg. The remaining sound (`cook`)
stays synthesized — see the end of this file.

The engine (`js/systems/audio.js`) plays these files with distance
attenuation and stereo direction, under the Master / Music / SFX volume
controls. If a file ever fails to load, the engine falls back to its
built-in synthesized version of that sound, so no event is ever silent.

## Kenney (CC0 1.0) — https://kenney.nl

All Kenney packs are released under Creative Commons Zero (CC0 1.0);
credit is not required but is gladly given. Pack pages:
RPG Audio https://kenney.nl/assets/rpg-audio ·
Impact Sounds https://kenney.nl/assets/impact-sounds ·
Interface Sounds https://kenney.nl/assets/interface-sounds ·
Music Jingles https://kenney.nl/assets/music-jingles

| Game file | Source pack / original file |
|---|---|
| footstep_grass.ogg | Impact Sounds — footstep_grass_000.ogg |
| footstep_dirt.ogg | RPG Audio — footstep00.ogg |
| footstep_wood.ogg | Impact Sounds — footstep_wood_000.ogg |
| chop.ogg | RPG Audio — chop.ogg |
| mine.ogg | Impact Sounds — impactMining_000.ogg |
| rabbitHop.ogg | Impact Sounds — impactSoft_medium_001.ogg |
| berryPick.ogg | Interface Sounds — pluck_001.ogg |
| pickup.ogg | Interface Sounds — drop_002.ogg |
| uiClick.ogg | Interface Sounds — click_001.ogg |
| invOpen.ogg | RPG Audio — handleSmallLeather.ogg |
| invClose.ogg | RPG Audio — handleSmallLeather2.ogg |
| gameOver.ogg | Music Jingles — Hit jingles/jingles_HIT00.ogg |
| levelDay.ogg | Music Jingles — Pizzicato jingles/jingles_PIZZI00.ogg |

## OpenGameArt.org (CC0 unless noted)

| Game file | Work / author | Source |
|---|---|---|
| swing.ogg | "RPG Sound Pack" (battle/swing.wav) — artisticdude | https://opengameart.org/content/rpg-sound-pack |
| wolfAttack.ogg | "RPG Sound Pack" (NPC/beetle/bite-small.wav) — artisticdude | https://opengameart.org/content/rpg-sound-pack |
| zombieGroan.ogg | "Zombies Sound Pack" (zombie-1.wav) — artisticdude | https://opengameart.org/content/zombies-sound-pack |
| zombieChase.ogg | "Zombies Sound Pack" (zombie-21.wav) — artisticdude | https://opengameart.org/content/zombies-sound-pack |
| zombieAttack.ogg | "Zombies Sound Pack" (zombie-6.wav) — artisticdude | https://opengameart.org/content/zombies-sound-pack |
| zombieDeath.ogg | "Zombies Sound Pack" (zombie-17.wav) — artisticdude | https://opengameart.org/content/zombies-sound-pack |
| rockBreak.ogg | "75 CC0 breaking / falling / hit sfx" (bfh1_rock_breaking_01.ogg) — rubberduck | https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx |
| footstep_water.ogg | "40 CC0 water / splash / slime SFX" (splash_02.ogg) — rubberduck | https://opengameart.org/content/40-cc0-water-splash-slime-sfx |
| water.ogg | "40 CC0 water / splash / slime SFX" (loop_water_02.ogg) — rubberduck | https://opengameart.org/content/40-cc0-water-splash-slime-sfx |
| treeFall.ogg | "tree chop fall thud" (chop-tree-fall.ogg) — kheetor | https://opengameart.org/content/tree-chop-fall-thud |
| eat.ogg | "7 Eating Crunches" (crunch.1.ogg) — StarNinjas (recorded by Tito) | https://opengameart.org/content/7-eating-crunches |
| drink.ogg | "Skippy Fish Water Sound Collection" (bubbles.ogg — drinking through a straw) — jcpmcdonald | https://opengameart.org/content/skippy-fish-water-sound-collection |
| wolfGrowl.ogg | "Dog Snarl Grunt Grumble" (prev-dog) — qubodup | https://opengameart.org/content/dog-snarl-grunt-grumble |
| heartbeat.ogg | "Heartbeat sounds" (heartbeat_slow_0.wav) — bart | https://opengameart.org/content/heartbeat-sounds |
| birdChirp.ogg | "Ambient Bird Sounds" (birds-isaiah658.ogg, 5 s segment) — isaiah658 | https://opengameart.org/content/ambient-bird-sounds |
| music.ogg | "Heavenly Loop" — isaiah658 | https://opengameart.org/content/heavenly-loop |
| wind.ogg | "wind whoosh loop" (15 s segment) — SketchMan3 | https://opengameart.org/content/wind-whoosh-loop |
| crickets.ogg | "Crickets Ambient Noise - loopable" (crickets-oneloop.mp3) — Wolfgang_ (recording: Ted Kerr) | https://opengameart.org/content/crickets-ambient-noise-loopable |
| campfire.ogg | "Fireplace Sound loop" (fire.wav, 20 s segment) — PagDev | https://opengameart.org/content/fireplace-sound-loop |
| pant.ogg | "Goblin Breathing" — spookymodem — **CC-BY 3.0** (attribution required; this file is that attribution) | https://opengameart.org/content/goblin-breathing |

## Wikimedia Commons (public domain)

| Game file | Work / author | Source |
|---|---|---|
| wolfHowl.ogg | "Wolf howls" (first 12 s) — U.S. government / public domain | https://commons.wikimedia.org/wiki/File:Wolf_howls.ogg |
| deerCall.ogg | "American Elk Bugling" — Jim Pisarowicz (U.S. National Park Service), public domain. An elk is a member of the deer family; its bugle is used as the deer's call. | https://commons.wikimedia.org/wiki/File:American_Elk_Bugling.ogg |
| deerFlee.ogg | Same elk recording, short alarm segment (3.2–4.4 s) | https://commons.wikimedia.org/wiki/File:American_Elk_Bugling.ogg |

## Still synthesized (1 of 37)

| Sound | Why |
|---|---|
| cook (campfire sizzle) | No licence-safe sizzle/frying recording could be downloaded without an account: Freesound and Pixabay downloads require sign-in, and the one CC0 library with a sizzle file (sfxmint) requires an API key. The synthesized Web Audio sizzle in `js/systems/audio.js` is kept for this event only. If a CC0/PD sizzle recording becomes available, dropping it in as `assets/audio/cook.ogg` and adding `recorded: true, file: 'assets/audio/cook.ogg'` to its `GAME.SOUNDS` entry is all that is needed. |
