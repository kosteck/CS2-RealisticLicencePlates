// Names the vehicle of the game whose model a vehicle of a mod uses (FR-020, research R7).

/**
 * @param {string[][]} gameModels  from readVehicleModel: for each model that is not in the package, the ids by which the game may know it
 * @param {Record<string, string>} modelsOfGame  vehicle by id, from vanilla-vehicle-model-ids.json
 * @returns {string|null}  the prefab; null: no model of a vehicle, only loads and lamps for example, or one that is not known
 */
export function vehicleOfGame(gameModels, modelsOfGame) {
  for (const ids of gameModels) for (const id of ids) if (Object.hasOwn(modelsOfGame, id)) return modelsOfGame[id];
  return null;
}
