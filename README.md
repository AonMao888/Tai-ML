# Shan Arena: Heritage Clash

A complete, playable 3D mini-MOBA built with **React**, **Three.js**, and
**React Three Fiber**. Choose one of four Shan-inspired heroes, march a single
ancestral lane with minion waves, fight AI guardians, and break the enemy
Ancestor Shrine before yours falls.

No login, account, or backend is required. Hero preference, match history, and
audio/camera settings persist in `localStorage`.

## Tech Stack

- React 19
- Three.js
- `@react-three/fiber`
- `@react-three/drei` (`useGLTF`, `useAnimations`, `Billboard`)
- Plain CSS (no Tailwind or other utility framework)
- Web Audio API for all sound effects
- Create React App tooling

## Run It

```bash
npm install
npm start
```

Open <http://localhost:3000>.

If you are adding the 3D stack to a fresh React project:

```bash
npm install three @react-three/fiber @react-three/drei
```

Production build:

```bash
npm run build
```

## How to Play

| Input | Action |
| --- | --- |
| `WASD` / Arrow keys | Move |
| Click ground | Move to point (3D target ring appears) |
| Click enemy | Target hero, minion, or shrine |
| `J` / `Space` | Basic attack / confirm target |
| `1` / `Q` | Skill 1 |
| `2` / `F` | Skill 2 (W remains movement) |
| `3` / `E` | Skill 3 |
| `4` / `R` | Ultimate |
| `C` | Toggle tactical / close camera |
| Mouse wheel | Zoom within constrained range |
| `Esc` / `P` | Pause |

Target an enemy and your hero automatically uses basic attacks when in range.
Clicking the ground clears the current target. Skill buttons in the HUD are
clickable and show live cooldowns, mana costs, and hover range rings.

On phones, rotate to landscape. The HUD compacts into a single-row skill dock,
the minimap shrinks, and the hero picker exposes a quick arena-room selector.
Tap the ground to move and tap skill buttons to cast. The short-landscape layout
is covered by dedicated media queries for viewports such as 667×375 and 844×390.

Destroy the **Ember Ancestor Shrine** at the enemy base to win. Protect the
**Dawn Ancestor Shrine** behind you. Keeper shrines and lane minions contest the
path. Enemy and allied guardian bots will push, use abilities, and retreat home
when wounded or when their shrine is threatened.

## Arena Rooms

Choose a room in the left profile column before entering a match:

- **Ordinary Forest** - a quiet woodland clearing
- **Vast Forest** - dense, towering trees and drifting fireflies
- **Within the City** - lantern-lit stone streets and tiled roofs
- **Ancient Roman Site** - marble columns, arches, cypress trees, and ruins
- **Ancient Shan Court** - the original tiered-shrine heritage arena
- **Lake & Bridge Forest** - misty water, reeds, willows, and an arched bridge

Each room changes the environment, palette, lighting, fog, decorative set
dressing, and the curve of the lane toward the enemy shrine. Minions and guardian
bots follow that room's waypoint route. Shrine endpoints, collision bounds,
minion rules, and hero balance stay consistent. The selected room is remembered
in `localStorage`.

## Project Structure

```text
src/
  App.jsx                         top-level HERO_SELECT -> IN_MATCH -> MATCH_END flow
  data/
    heroesData.js                 hero stats, lore, colors, and four abilities each
    arenaConfig.js                lane, shrines, minion/bot/camera tuning, obstacles
    arenaThemes.js                six selectable room palettes and environment sets
  game/
    battleEngine.js               framework-free real-time simulation and AI
  components/
    three/
      ModelAsset.jsx              optional GLB loader + procedural 3D fallbacks
      ArenaEnvironment3D.jsx      Shan arena terrain, gates, banners, lighting, rings
      BattleSimulation3D.jsx      R3F canvas, useFrame loop, camera, FX pools
    ui/
      HeroSelectModal.jsx         no-login hero picker and 3D hero showcase
      MobaHud.jsx                 HP/mana, skills, minimap, floating combat text
      MatchEndModal.jsx           victory/defeat summary and replay actions
  styles/
    moba.css                      complete plain-CSS interface
  utils/
    storage.js                    localStorage persistence and reset
    soundEffects.js               custom audio loader + Web Audio fallback
    modelRegistry.js              discovers GLB/GLTF files in src/assets/models
  assets/
    models/                       custom GLB/GLTF hero, minion, and shrine art
public/
  assets/
    sound/                        replaceable WAV/MP3/OGG effects + manifest.json
scripts/
  generate-sfx.js                 regenerates the included synthesized WAVs
```

## Custom `.glb` Models

The game is fully playable with zero model files. It automatically renders
procedural animated meshes for heroes, minions, and shrines.

To use your own art, place GLB/GLTF files in `src/assets/models/`. Recommended
names:

```text
src/assets/models/
  aik_zay.glb        Aik Hkam
  nang_kham.glb      Nang Kham
  sai_zay.glb        Sai Mwe (sai_mwe.glb also works)
  nang_seng.glb      Nang Seng
  minion.glb         all lane minions
  shrine.glb         cores and keeper shrines
```

The loader:

- discovers bundled files through Webpack `require.context`,
- uses them in gameplay for heroes, minions, and shrines,
- uses `useGLTF` and `useAnimations`,
- clones the loaded scene for each instance,
- auto-fits the model to a sensible height and places its feet near Y=0,
- plays an `Idle` / `Walk` clip when one exists,
- falls back to the procedural model if no matching file exists or a model is malformed.

Restart the development server after adding a model. A detailed note also lives
at `src/assets/models/README.md`. Keep models small and prefer embedded textures
for a zero-config drop-in.

## Custom Sound Effects

The game loads replaceable audio from `public/assets/sound/` using
`manifest.json`. Drop in a WAV, MP3, OGG, or other browser-decodable file, point
the matching key at it, and refresh:

```json
{
  "hit": "my-metal-hit.wav",
  "victory": "my-victory-theme.ogg"
}
```

Manifest keys include `click`, `hit`, `skill`, `ultimate`, `shrineAlert`,
`shrineBreak`, `victory`, `defeat`, `levelUp`, and `waveHorn`. Missing entries
or files fall back to the built-in Web Audio synthesizer. See
`public/assets/sound/README.md` for details. The included WAVs can be regenerated
with `node scripts/generate-sfx.js`.

## Balance and Tuning

### Heroes

Edit `src/data/heroesData.js`:

- `base.maxHp`, `base.maxMana`, `base.hpRegen`, `base.manaRegen`
- `base.moveSpeed`, `base.attackRange`, `base.attackDamage`, `base.attackCooldown`
- `attackType` (`melee` or `projectile`) and `projectileSpeed`
- each skill's `cooldown`, `manaCost`, `damage`, `heal`, `radius`, `range`,
  `speed`, `shield`, `stun`, `root`, `slow`, and `duration`

Skill damage and healing also receive a small per-level scale in
`battleEngine.js` (`0.055` per level). Hero level gains add HP, mana, and attack
damage there as well.

### Arena, Minions, Bots, Camera

Edit `src/data/arenaConfig.js`:

- `STRUCTURES` for shrine HP, attack range/damage/cooldown, and positions
- `MINION_RULES` for wave interval, unit stats, siege cadence, and per-team cap
- `BOT_RULES` for aggro, retreat thresholds, defense range, and respawn time
- `HERO_RULES` for respawn timing, XP curve, and base regeneration
- `CAMERA_RULES` for zoom limits, camera offsets, and follow damping
- `LANE_WAYPOINTS` for the shared minion path
- `DECORATIONS` / `ARENA_OBSTACLES` for the Shan environment and collision cover

The engine clamps simulation cost by pooling projectiles/effects on the render
side, updating HUD/minimap snapshots at roughly 8 Hz, and keeping all per-frame
entity updates inside `useFrame` with mutable state rather than React
`setState`.

## Persistence and Reset

Saved under the `shanArena.v1.*` keys:

- selected hero and selected arena room
- audio muted / camera zoom / camera mode / hints
- match history, wins/losses, best kills, favorite hero

Use **Reset progress** on the hero-selection screen to clear match history and
hero preference. Audio and camera settings are preserved unless all storage is
removed manually.

## Tests

The simulation has a headless sanity test (several minutes of AI self-play and
every hero kit cast):

```bash
npm test -- --watchAll=false
```
