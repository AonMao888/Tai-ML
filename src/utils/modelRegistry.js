/**
 * Discovers custom 3D models placed in src/assets/models at build time.
 *
 * Webpack's require.context lets the game accept any GLB/GLTF filename without
 * hard-coding an import for every file. Unit tests that render the 3D UI should
 * mock this module, while the simulation-only test suite does not need models.
 */

export const MODEL_DIRECTORY_LABEL = 'src/assets/models';

const modelUrls = new Map();
const modelContext = require.context('../assets/models', true, /\.(glb|gltf)$/i);

modelContext.keys().forEach((key) => {
  const url = modelContext(key);
  const relative = key.replace(/^\.\//, '').toLowerCase();
  const basename = relative.split('/').pop();
  modelUrls.set(relative, url);
  if (!modelUrls.has(basename)) modelUrls.set(basename, url);
});

function normalizeName(name) {
  return String(name || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .toLowerCase();
}

/** Resolve the first matching bundled model filename. */
export function getModelUrl(...names) {
  for (let i = 0; i < names.length; i += 1) {
    const key = normalizeName(names[i]);
    if (!key) continue;
    if (modelUrls.has(key)) return modelUrls.get(key);
    const basename = key.split('/').pop();
    if (modelUrls.has(basename)) return modelUrls.get(basename);
  }
  return null;
}

export function getHeroModelUrl(hero) {
  if (!hero) return null;
  const nameSlug = normalizeName(hero.name).replace(/[^a-z0-9]+/g, '_');
  return getModelUrl(
    ...(hero.modelFiles || []),
    `${hero.id}.glb`,
    `${nameSlug}.glb`,
    `hero_${hero.id}.glb`,
  );
}

export function getMinionModelUrl() {
  return getModelUrl('minion.glb', 'minions.glb');
}

export function getShrineModelUrl() {
  return getModelUrl('shrine.glb', 'tower.glb', 'structures.glb');
}

export function listBundledModels() {
  return Array.from(new Set(modelUrls.keys())).sort();
}
