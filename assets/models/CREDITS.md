# Model credits — all CC0 (public domain)

All character models in this folder are **CC0 1.0** — free for personal
and commercial use, no attribution required. Credits are recorded here
anyway, per the game's asset policy. Downloaded 2026-12-07.

| File | Model | Creator | Source | License |
|---|---|---|---|---|
| `hero.glb` | Rogue_Hooded (KayKit Character Pack: Adventurers 1.0) | Kay Lousberg (KayKit) | https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 @ 672074b73ba276876a19e8816ecdc5241817ab47, `addons/kaykit_character_pack_adventures/Characters/gltf/Rogue_Hooded.glb` | CC0 1.0 — see `LICENSE-kaykit.txt` |
| `skeleton-warrior.glb` | Skeleton_Warrior (KayKit Character Pack: Skeletons 1.0) | Kay Lousberg (KayKit) | https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0 @ 15b62b9bad122f72926c10fb14d622c73819fa54, `addons/kaykit_character_pack_skeletons/Characters/gltf/Skeleton_Warrior.glb` | CC0 1.0 — see `LICENSE-kaykit-skeletons.txt` |
| `skeleton-mage.glb` | Skeleton_Mage (KayKit Character Pack: Skeletons 1.0) | Kay Lousberg (KayKit) | same repo/commit as above, `Skeleton_Mage.glb` | CC0 1.0 |
| `skeleton-rogue.glb` | Skeleton_Rogue (KayKit Character Pack: Skeletons 1.0) | Kay Lousberg (KayKit) | same repo/commit as above, `Skeleton_Rogue.glb` | CC0 1.0 |
| `zombie-male.glb` | Zombie_Male (Ultimate Animated Characters) | Quaternius | https://quaternius.com (pack page: Ultimate Animated Characters, License CC0); GLB mirror: https://cdn.cinevva.com/assets/packs/quaternius/ultimate-animated-characters/Zombie_Male.glb | CC0 1.0 |
| `zombie-female.glb` | Zombie_Female (Ultimate Animated Characters) | Quaternius | https://quaternius.com (same pack); GLB mirror: https://cdn.cinevva.com/assets/packs/quaternius/ultimate-animated-characters/Zombie_Female.glb | CC0 1.0 |

## Local modifications

The KayKit GLBs were trimmed with glTF-Transform (animation clips only):
each file keeps `Idle`, `Walking_A`, `Running_A`, `1H_Melee_Attack_Chop`,
`Death_A`, `Hit_A`, `Jump_Idle` (skeletons also keep
`Walking_D_Skeletons`); all other clips were removed to cut file size.
Geometry, skin, materials and textures are unchanged. CC0 permits
modification and redistribution.

The Quaternius zombie GLBs are unmodified.
