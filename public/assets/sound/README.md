# Sound Assets

All replaceable sound effects live here. The game reads `manifest.json`, loads
the listed files with the Web Audio API, and falls back to its built-in
synthesized sound if a file is missing or cannot be decoded.

## Manifest Keys

| Key | Used for |
| --- | --- |
| `click` | UI selection |
| `hit` | Melee impacts and heavy hits |
| `skill` | Standard ability cast |
| `ultimate` | Ultimate cast |
| `shrineAlert` | Shrine under attack |
| `shrineBreak` | Shrine destroyed |
| `victory` | Victory chime |
| `defeat` | Defeat chime |
| `levelUp` | Hero level up |
| `waveHorn` | Minion wave horn |

## Use Your Own Sounds

1. Put audio files in this folder. WAV, MP3, OGG, and other browser-decodable
   formats work.
2. Edit `manifest.json` so each key points at your file, for example:

   ```json
   {
     "hit": "my-metal-hit.wav",
     "victory": "my-victory-theme.ogg"
   }
   ```

3. Refresh the game.

Keep effects short and punchy. If a key or file is absent, the procedural Web
Audio fallback in `src/utils/soundEffects.js` is used automatically.

The included WAVs are simple synthesized defaults. Regenerate them with:

```bash
node scripts/generate-sfx.js
```
