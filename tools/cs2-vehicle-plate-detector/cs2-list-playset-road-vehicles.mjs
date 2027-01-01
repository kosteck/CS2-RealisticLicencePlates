// Step 1. Lists road vehicle prefabs of a playset's enabled mods -> work/road-vehicles.csv (local paths, not in git).
//
//     node cs2-list-playset-road-vehicles.mjs [playset name]     (default: the active playset)

import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { listMod, MODS_CACHE, readJson, ROAD_VEHICLES, WORK, writeCsv } from './cs2-installed-vehicle-files.mjs';

const { items } = readJson(path.join(MODS_CACHE, 'pdx_mods_cache.json'));
const info = new Map(items.map(item => [item.id, item]));
// None of the other mods looked at held a road vehicle (2026-12-28).
const mayHaveVehicles = id => !info.get(id)?.tags?.length || info.get(id).tags.some(tag => tag.id === 'Vehicle');
const { playsets, activePlaysetId } = readJson(path.join(MODS_CACHE, 'playset_config.json'));
const wanted = process.argv[2];
const playset = playsets.find(one => wanted ? one.presentation.name === wanted : one.id === activePlaysetId);
if (!playset) {
  console.error(`No playset "${wanted}". Available: ${playsets.map(one => one.presentation.name).join(', ')}`);
  process.exit(2);
}
console.log('playset:', playset.presentation.name);

const rows = [];
for (const { sourceId: id } of playset.mods.filter(({ isEnabled, sourceId }) => isEnabled && mayHaveVehicles(sourceId))) {
  const { vehicles, unreadable } = await listMod(id);
  for (const one of unreadable) console.error('unreadable package:', one.package, one.reason);
  const { author = '', displayName = '' } = info.get(id) ?? {};
  for (const { prefab, type, roles, package: file, hasOwnLayout } of vehicles) rows.push({ author, mod: displayName, id, cok: file, type, prefab, roles: roles.join('+'), has_we: hasOwnLayout ? 'True' : 'False' });
}
mkdirSync(WORK, { recursive: true });
writeCsv(ROAD_VEHICLES, 'author mod id cok type prefab roles has_we'.split(' '), rows);
const types = Object.entries(Object.groupBy(rows, ({ type }) => type)).map(([type, all]) => `${all.length} ${type}`);
console.log(`${rows.length} prefabs in ${new Set(rows.map(({ id }) => id)).size} mods: ${types.join(', ')}`);
