# 3D Model Assets

Every custom 3D model used by Shan Arena belongs in this folder:

```text
src/assets/models/
```

The game discovers GLB/GLTF files automatically at build time. Missing files
are fine: the procedural Three.js hero, minion, and shrine models are used as
fallbacks.

## Recommended Names

| File | Used for |
| --- | --- |
| `aik_zay.glb` | Aik Hkam, Highland Blade Warrior |
| `nang_kham.glb` | Nang Kham, Golden Gong Spirit |
| `sai_zay.glb` or `sai_mwe.glb` | Sai Mwe, Crossbow Ranger |
| `nang_seng.glb` | Nang Seng, Lantern Monk |
| `minion.glb` | Every lane minion |
| `shrine.glb` | Cores and keeper towers |

You can also use `warrior.glb`, `mage.glb`, `ranger.glb`, `support.glb`, or a
hero's full underscored name. The lookup order is defined in
`src/utils/modelRegistry.js` and per-hero candidates live in
`src/data/heroesData.js` (`modelFiles`).

## Model Tips

- GLB and GLTF are both accepted.
- Models are auto-fitted to a sensible height; feet should sit near Y=0.
- Y-up orientation is expected.
- Include an `Idle` / `Walk` animation clip when possible.
- If a model has no material, the game applies a Shan-themed tint
  automatically.
- Keep models small and prefer embedded textures.
- Restart the development server after adding a file so the asset registry can
  discover it.
