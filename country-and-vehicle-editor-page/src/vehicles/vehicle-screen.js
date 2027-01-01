// The part for vehicles: opens the game's folder or one package, lists the vehicles and shows the chosen one with its plates.
// Names from mods are only ever set as text (FR-004).

import workerSource from 'background-worker-source:vehicles/vehicle-worker.js';
import { embedded, unpackFiles } from '../embedded-data.js';
import { make } from '../countries/form-fields.js';
import { fillCountryChoice } from '../country-choice.js';
import { icon } from '../icons.js';
import { remember, remembered } from '../remembered.js';
import { texts } from '../texts-en.js';
import { sortVehicles } from '../vehicle-models/vehicle-list.js';
import { GAME_FOLDER, GameFolder, canOpenFolders, chooseFolder, dependenciesOf, readSinglePackage } from './game-folder.js';
import { EditablePosition } from './editable-position.js';
import { PlaceForm } from './form-place.js';
import { firstHit, spotOf } from './place-by-click.js';
import { PlatePictures } from './plate-picture.js';
import { PLATE_SIZES } from '../vehicle-models/plate-measuring.js';
import { checkPositions } from './position-checks.js';
import { PositionEntries } from './position-entries.js';
import { PositionHistory } from './position-history.js';
import { vehicleOfGame } from './vehicle-of-game.js';
import { VehicleWork } from './vehicle-background-work.js';
import { plateCorners, VehicleView3D } from './vehicle-view-3d.js';
import { entryOf, fileNameAt, PLAYER_FOLDER, sameEntryOf, writePositionFile } from './write-positions.js';

const SIDES = ['front', 'rear'];
const FILTERS = ['all', 'withPlates', 'withoutPlates', 'inYourFile'];
const PLATE_COUNTRY = 'cs2-rlp-plate-country';
const NARROW = matchMedia('(max-width: 900px)');   // as in the style
const $ = id => document.getElementById(id);

const positions = new PositionEntries(embedded.positions);
const countries = embedded.countries.map(({ folder, isFictional, files }) => ({ folder, isFictional, files: unpackFiles(files) }));
const pictures = new PlatePictures(embedded.schema);
const workerUrl = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
const work = new VehicleWork(() => new Worker(workerUrl));

/** What is on the screen. */
let folder = null;                   // GameFolder, or null for single packages
let vehicles = [];
let rows = new Map();                // vehicle: { button, state, words, group }
let groups = [];                     // one for each mod: { item, url }
let filter = 'all';
let shown = null;                    // { vehicle, model, edited, plates }
const history = new PositionHistory();
let fixed = new Map();               // by prefab: what the player fixed, which is not in the file
const writeFile = () => writePositionFile([...positions.file.values()]);
const looked = new Map();            // by prefab: { places, warnings } of vehicles whose model was here; places as text
let saved = writeFile();             // the file as it was last opened or downloaded
let stopping = null;                 // AbortController while the mods are read
let view = null;                     // made when the first vehicle is shown

const say = text => { $('vehicles-message').textContent = text; };

/** A failure is told and leaves the page as it was. */
const guarded = action => async (...given) => {
  try {
    say('');
    await action(...given);
  } catch (e) {
    say(e.message);
  }
};

// Opening

/** Where the vehicles come from stays readable, and the way to the folder can be shown again. */
function showSource(text) {
  $('folder-opened').textContent = text;
  $('about-folder').hidden = vehicles.length === 0;
  showSteps(vehicles.length === 0);
}

function showSteps(isOpen) {
  $('folder-steps').hidden = !isOpen;
  $('about-folder').setAttribute('aria-expanded', String(isOpen));
}

async function openFolder() {
  const chosen = await chooseFolder();
  if (!chosen) return;
  const opened = await GameFolder.open(chosen);
  stopping = new AbortController();
  const sourceBefore = $('vehicles-count').textContent;
  $('stop-reading').hidden = false;
  $('choose-folder').disabled = $('open-package').disabled = true;
  try {
    const found = await opened.list({ signal: stopping.signal, onProgress: (done, all) => { $('vehicles-count').textContent = texts.readingMods(done, all); } });
    folder = opened;
    const mods = new Set(found.vehicles.map(({ modId }) => modId)).size;
    $('vehicles-count').textContent = `${texts.folderName(chosen.name)}: ${texts.modsAndVehicles(mods, found.vehicles.length)}`;
    $('not-opened').textContent = [found.isStopped ? texts.readingStopped : '', found.notOpened > 0 ? texts.modsNotOpened(found.notOpened) : '', opened.hasList ? '' : texts.noModList].filter(Boolean).join(' ');
    showUnreadable(found.unreadable);
    showList(found.vehicles);
    showSource(texts.folderOpened(chosen.name));
  } catch (e) {
    $('vehicles-count').textContent = sourceBefore;
    throw e;
  } finally {
    stopping = null;
    $('stop-reading').hidden = true;
    $('choose-folder').disabled = !canOpenFolders();
    $('open-package').disabled = false;
  }
}

async function openPackage(file) {
  const found = await readSinglePackage(file);
  if (found.length === 0) throw new Error(texts.noVehicleInPackage(file.name));
  folder = null;
  $('vehicles-count').textContent = file.name;
  $('not-opened').textContent = '';
  showUnreadable([]);
  showList(found);
  showSource(texts.packageOpened(file.name));
  await showVehicle(found[0]);
}

/** A mod the game's tags do not call a road vehicle, by its ID. */
async function openModAnyway(id) {
  const found = await folder.readMod(id);
  showUnreadable(found.unreadable);
  if (found.vehicles.length === 0) throw new Error(texts.noVehicleInPackage(id));
  showList(sortVehicles([...vehicles, ...found.vehicles]), $('vehicle-search').value);
  await showVehicle(found.vehicles[0]);
}

function showUnreadable(unreadable) {
  $('unreadable').hidden = unreadable.length === 0;
  $('unreadable-title').textContent = texts.modsUnreadable(unreadable.length);
  $('unreadable-list').replaceChildren(...unreadable.map(({ modId, name, reason }) => make('li', { textContent: texts.unreadableMod(modId, name, reason) })));
}

// List

function showList(found, search = '') {
  vehicles = found;
  showRows();
  $('vehicle-search').value = search;
  shown = null;
  $('vehicle').hidden = true;
  $('no-vehicle').hidden = false;
  view?.show(null);
  filterList();
}

/** The vehicles that were found, then those that are only in the player's file. */
function showRows() {
  for (const { url } of groups) if (url) URL.revokeObjectURL(url);
  const known = new Set(vehicles.map(({ prefab }) => prefab));
  const missing = [...new Set([...positions.file.keys(), ...positions.opened.keys()])].filter(prefab => !known.has(prefab))
    .map(prefab => ({ prefab, modId: modIdOf(positions.file.get(prefab) ?? positions.opened.get(prefab)), isMissing: true }));
  const byMod = new Map();
  for (const vehicle of [...vehicles, ...missing]) {
    const key = vehicle.isMissing ? 'missing' : vehicle.modId;
    if (byMod.has(key)) byMod.get(key).push(vehicle); else byMod.set(key, [vehicle]);
  }
  rows = new Map();
  groups = [...byMod.values()].map(makeGroup);
  showStates();
  const { scrollTop } = $('vehicle-list');
  $('vehicle-list').replaceChildren(...groups.map(({ item }) => item));
  $('vehicle-list').scrollTop = scrollTop;
  $('vehicles').hidden = rows.size === 0;
  markShown();
}

/** One mod with its vehicles; a package opened by itself has no name to show. */
function makeGroup(ofMod) {
  const [first] = ofMod;
  const url = first.thumbnail ? URL.createObjectURL(first.thumbnail) : null;
  const item = make('li', { className: 'mod' });
  const list = make('ul', {}, ...ofMod.map(vehicle => {
    const state = make('span', { className: 'state' });
    const button = make('button', { type: 'button', onclick: guarded(() => showVehicle(vehicle, true)) }, make('span', { className: 'title', textContent: vehicle.prefab }), state);
    rows.set(vehicle, { button, state, group: item, words: `${vehicle.modName ?? ''} ${vehicle.prefab} ${vehicle.modId ?? ''} ${vehicle.modAuthor ?? ''}`.toLowerCase() });
    return make('li', { className: 'vehicle' }, button);
  }));
  const name = first.isMissing ? texts.onlyInFile : first.modName ?? first.modId;
  if (name) {
    const picture = url ? make('img', { src: url, alt: '', loading: 'lazy' }) : make('span', { className: 'no-thumbnail' });
    const about = first.isMissing ? '' : [first.modAuthor ? texts.byAuthor(first.modAuthor) : '', first.modId].filter(Boolean).join(' · ');
    item.append(make('div', { className: 'mod-heading' }, picture, make('span', { className: 'names' }, make('strong', { textContent: name }), make('small', { textContent: about }))));
    list.setAttribute('aria-label', name);
  }
  item.append(list);
  return { item, url };
}

const modIdOf = ({ pdxModId }) => typeof pdxModId === 'number' ? String(pdxModId) : null;

function markShown() {
  for (const [{ prefab, modId }, { button }] of rows) {
    if (shown && prefab === shown.vehicle.prefab && modId === shown.vehicle.modId) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current');
  }
}

/** Also those of vehicles that take their places from a changed one. */
function showStates() {
  for (const [{ prefab }, { state }] of rows) {
    state.dataset.state = positions.stateOf(prefab);
    const warnings = warningsOf(prefab);
    state.replaceChildren(...warnings?.length > 0 ? [icon('warning'), make('span', { textContent: texts.lookAgain })] : [texts.vehicleStates[state.dataset.state]]);
    state.classList.toggle('warned', warnings?.length > 0);
  }
}

const placesText = prefab => JSON.stringify(positions.positionOf(prefab)?.places ?? null);

/** Warnings about places in the player's file; null: this vehicle was not shown with these places, so nothing is known. */
function warningsOf(prefab) {
  if (!positions.file.has(prefab)) return [];
  if (positions.stateOf(prefab) === 'noPlates') return [];
  const last = looked.get(prefab);
  return last?.places === placesText(prefab) ? last.warnings : null;
}

const isWanted = {
  all: () => true,
  withPlates: prefab => !isWanted.withoutPlates(prefab),
  withoutPlates: prefab => ['nothing', 'noPlates'].includes(positions.stateOf(prefab)),
  inYourFile: prefab => positions.file.has(prefab),
};

function filterList() {
  const wanted = $('vehicle-search').value.trim().toLowerCase();
  for (const button of $('vehicle-filter').children) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  let count = 0;
  const used = new Set();
  for (const [{ prefab }, { button, words, group }] of rows) {
    const fits = wanted.split(/\s+/).every(word => words.includes(word)) && isWanted[filter](prefab);
    button.parentElement.hidden = !fits;
    if (!fits) continue;
    count++;
    used.add(group);
  }
  for (const { item } of groups) item.hidden = !used.has(item);
  $('nothing-found').hidden = count > 0;
  const canOpen = count === 0 && folder?.found.mods.has(wanted);
  $('open-anyway').hidden = !canOpen;
  if (canOpen) $('open-anyway').textContent = texts.openModAnyway(wanted);
}

// One vehicle

/** @param {boolean} [isChosen]  by the player in the list: in a narrow window the list lies above, so go to the vehicle */
async function showVehicle(vehicle, isChosen = false) {
  // Its mod may be there without being in the list, because the game's tags do not call it a road vehicle.
  if (vehicle.isMissing && folder?.found.mods.has(vehicle.modId)) {
    const found = await folder.readMod(vehicle.modId);
    const wanted = found.vehicles.find(({ prefab }) => prefab === vehicle.prefab);
    if (wanted) {
      showList(sortVehicles([...vehicles, ...found.vehicles]), $('vehicle-search').value);
      await showVehicle(wanted, isChosen);
      return;
    }
  }
  history.end();
  shown = { vehicle, model: null, edited: null, plates: new Map() };
  const mine = shown;
  markShown();
  $('no-vehicle').hidden = true;
  $('vehicle').hidden = false;
  if (isChosen && NARROW.matches) $('other-vehicle').scrollIntoView();
  $('vehicle-name').textContent = vehicle.prefab;
  $('vehicle-mod').textContent = vehicle.modName ?? '';
  $('vehicle-id').textContent = vehicle.modId ?? '';
  $('vehicle-author').textContent = vehicle.modAuthor ? texts.byAuthor(vehicle.modAuthor) : '';
  showVerdict();
  $('click-note').textContent = '';
  $('place-form').hidden = true;
  $('vehicle-notes').replaceChildren(make('li', { textContent: texts.vehicleOpening }));
  view ??= makeView();
  view.show(null);
  $('model').hidden = vehicle.isMissing ?? false;
  if (vehicle.isMissing) {
    $('vehicle-notes').replaceChildren(make('li', { textContent: folder ? texts.notOnPage : texts.noFolderYet }));
    return;
  }
  try {
    const others = await dependenciesOf(vehicle.file, folder);
    if (shown !== mine) return;
    const model = await work.read({ file: vehicle.file, prefab: vehicle.prefab, others });
    if (shown !== mine || !model) return;
    mine.model = model;
    $('model').hidden = model.parts.length === 0;
    view.show(model.parts.length > 0 ? model : null);
    mine.ofGame = vehicleOfGame(model.gameModels, embedded.modelsOfGame);
    showNotes(model, mine.ofGame);
    showVerdict();
    if (model.parts.length > 0) {
      mine.edited = new EditablePosition(model.body, vehicle.type, positions.positionOf(vehicle.prefab), fixed.get(vehicle.prefab));
      $('place-form').hidden = false;
      showPlaces();
    }
    await showPlates();
  } catch (e) {
    if (shown !== mine) return;
    $('vehicle-notes').replaceChildren();
    throw e;
  }
}

function showVerdict() {
  const { prefab } = shown.vehicle;
  const state = positions.stateOf(prefab);
  $('vehicle-state').textContent = texts.vehicleVerdicts[state];
  $('vehicle').dataset.state = state;
  const same = positions.positionOf(prefab)?.sameAs;
  $('vehicle-same').textContent = same ? texts.samePlacesAs(same) : '';
  const followers = positions.file.has(prefab) ? positions.followersOf(prefab) : [];
  $('vehicle-followers').textContent = followers.length > 0 ? texts.alsoFor(followers) : '';
  // Only where nothing is set: other places were chosen, by the mod or by the player.
  const { ofGame } = shown;
  $('places-of-game').hidden = !ofGame || state !== 'nothing' || positions.stateOf(ofGame) === 'nothing';
  if (ofGame) {
    $('places-of-game-text').textContent = texts.placesOfGame(ofGame);
    $('take-places-of-game').textContent = texts.takePlacesOfGame(ofGame);
  }
  $('give-places').disabled = state === 'nothing';
  $('back-to-mod').hidden = !positions.file.has(prefab);
  const reset = positions.inMod.has(prefab) ? 'backToMod' : 'takeOut';
  $('back-to-mod').textContent = texts[reset];
  $('back-to-mod').dataset.tip = reset;
}

function makeView() {
  const made = new VehicleView3D($('vehicle-view'), { onClick: placeByClick, onAim: guarded(showAim), onDrawn: showWarningsInView, onRestored: guarded(async () => {
    if (!shown?.model) return;
    made.show(shown.model.parts.length > 0 ? shown.model : null);
    await showPlates();
  }) });
  return made;
}

function showNotes({ parts, gameModels, missingMods, notes }, ofGame) {
  const found = [];
  if (!view.gl) found.push(texts.noWebGL);
  else if (!view.hasTextures) found.push(texts.noTextures);
  if (ofGame) found.push(parts.length > 0 ? texts.partsOfVehicle(ofGame) : texts.modelOfVehicle(ofGame));
  else if (gameModels.length > 0) found.push(...parts.length > 0 ? [texts.partsOfGame] : [texts.modelOfGame, texts.modelUnknown]);
  if (missingMods.length > 0) found.push(folder ? texts.missingMods(missingMods) : texts.needsFolder(missingMods));
  found.push(...new Set(notes));
  $('vehicle-notes').replaceChildren(...found.map(textContent => make('li', { textContent })));
}

/** The reason for the frame around a plate, right below it. The same words stand in full at the fields. */
function showWarningsInView() {
  for (const side of SIDES) {
    const node = $(`warning-${side}`);
    const box = shown?.warnings?.[side].length > 0 ? view.boxOf(side) : null;
    node.hidden = !box;
    if (!box) continue;
    const text = texts.shortWarnings[shown.warnings[side][0].warning];
    if (node.lastChild?.textContent !== text) node.replaceChildren(icon('warning'), make('span', { textContent: text }));
    const { offsetWidth: width, offsetHeight: height } = node;
    const isBelow = box.bottom + 12 + height <= view.canvas.clientHeight;
    node.style.left = `${Math.max(box.least + 6, Math.min(box.most - width - 6, (box.left + box.right - width) / 2))}px`;
    node.style.top = `${Math.max(6, isBelow ? box.bottom + 12 : box.top - 12 - height)}px`;
  }
}

let lastDrawing = 0;
const chosenCountry = () => countries.find(one => one.folder === $('plate-country').value);

/** A slider moves the same picture many times. */
function pictureOf(mine, country, side, kind) {
  const key = `${country.folder} ${side} ${kind}`;
  if (!mine.plates.has(key)) mine.plates.set(key, pictures.draw(country, side, kind, mine.vehicle.prefab));
  return mine.plates.get(key);
}

async function showPlates() {
  const mine = shown;
  if (!mine?.model || mine.model.parts.length === 0) return;
  const drawing = ++lastDrawing;
  const country = chosenCountry();
  const drawn = await Promise.all(SIDES.map(async side => {
    const place = mine.edited.place(side);
    if (!place) return null;
    const plate = await pictureOf(mine, country, side, place.kind);
    return plate && { place, isWarned: mine.warnings[side].length > 0, ...plate };
  }));
  // Another vehicle or country may have been chosen meanwhile.
  if (shown !== mine || country.folder !== $('plate-country').value) return;
  if (drawing !== lastDrawing) return;
  SIDES.forEach((side, i) => view.setPlate(side, drawn[i]));
  view.draw();
}

// Placing

/** Places of the mod get no warnings: they were looked at one by one. */
function showPlaces() {
  const { edited, vehicle, model } = shown;
  const isOwn = positions.file.has(vehicle.prefab);
  shown.warnings = Object.fromEntries(SIDES.map(side => [side, isOwn ? edited.warnings(side) : []]));
  if (isOwn) looked.set(vehicle.prefab, { places: placesText(vehicle.prefab), warnings: SIDES.flatMap(side => shown.warnings[side].map(({ warning }) => ({ side, warning }))) });
  placeForm.show(edited, model, shown.warnings);
  showStates();
}

const state = () => ({ positions: positions.snapshot(), fixed: new Map(fixed), prefab: shown?.vehicle.prefab });

/** @param {(...given: any[]) => string} [fieldOf]  changes of one field in a row are one step back */
const change = (action, fieldOf) => guarded(async (...given) => {
  if (!shown?.edited) return;
  $('click-note').textContent = '';
  if (action(shown.edited, ...given) === false) return;
  history.add(state, fieldOf ? `${shown.vehicle.prefab} ${fieldOf(...given)}` : null);
  const { vehicle: { prefab, modId }, edited } = shown;
  // Without any plate left, a vehicle the mod does not know has nothing to say in the file.
  positions.set([prefab, edited.hasPlates || edited.isNone || positions.inMod.has(prefab) ? entryOf(prefab, modId, edited, positions.file.get(prefab)) : null]);
  fixed.set(prefab, edited.fixed);
  showChanged();
  showVerdict();
  showPlaces();
  await showPlates();
});

/** After changes that were not made in the form of the shown vehicle. */
async function showAll() {
  showChanged();
  showRows();
  filterList();
  if (!shown) return;
  showVerdict();
  if (!shown.edited) return;
  const { model, vehicle } = shown;
  shown.edited = new EditablePosition(model.body, vehicle.type, positions.positionOf(vehicle.prefab), fixed.get(vehicle.prefab));
  showPlaces();
  await showPlates();
}

const stepBack = guarded(async () => {
  const before = history.back();
  if (!before) return;
  $('click-note').textContent = '';
  $('opened-positions').hidden = true;
  positions.restore(before.positions);
  fixed = before.fixed;
  await showAll();
  // The step may belong to another vehicle: show what has changed.
  if (!before.prefab || before.prefab === shown?.vehicle.prefab) return;
  const vehicle = [...rows.keys()].find(({ prefab }) => prefab === before.prefab);
  if (vehicle) await showVehicle(vehicle);
});

const backToMod = guarded(async () => {
  const { prefab } = shown.vehicle;
  history.add(state);
  positions.set([prefab, null]);
  fixed.delete(prefab);
  await showAll();
});

const takePlacesOfGame = guarded(async () => {
  const { vehicle: { prefab, modId }, ofGame } = shown;
  history.add(state);
  positions.set([prefab, sameEntryOf(prefab, modId, ofGame, positions.file.get(prefab))]);
  await showAll();
});

// The same places for other vehicles

let givers = [];                     // { vehicle, box, words }

function openGive() {
  const { prefab, modId } = shown.vehicle;
  const others = [...new Map([...rows.keys()].map(vehicle => [vehicle.prefab, vehicle])).values()].filter(vehicle => vehicle.prefab !== prefab);
  const ofSameMod = vehicle => modId !== null && vehicle.modId === modId;
  givers = [...others.filter(ofSameMod), ...others.filter(vehicle => !ofSameMod(vehicle))].map(vehicle => {
    const can = positions.canGive(prefab, vehicle.prefab);
    const box = make('input', { type: 'checkbox', checked: can === 'given' || can === 'inMod', disabled: can === 'inMod' || can === 'circle' });
    const about = [vehicle.modName ?? '', vehicle.modId ?? '', { inMod: texts.givePlacesInMod, circle: texts.givePlacesCircle }[can] ?? texts.vehicleStates[positions.stateOf(vehicle.prefab)]].filter(Boolean).join(' · ');
    const row = make('li', {}, make('label', {}, box, make('span', { className: 'names' }, make('span', { className: 'title', textContent: vehicle.prefab }), make('small', { textContent: about }))));
    return { vehicle, box, row, words: rows.get(vehicle).words };
  });
  $('give-title').textContent = texts.givePlacesTitle(prefab);
  $('give-list').replaceChildren(...givers.map(({ row }) => row));
  $('give-search').value = '';
  $('give-dialog').showModal();
}

const givePlaces = guarded(async () => {
  $('give-dialog').close();
  const { prefab } = shown.vehicle;
  const changes = givers.filter(({ vehicle, box }) => !box.disabled && box.checked !== (positions.canGive(prefab, vehicle.prefab) === 'given'))
    .map(({ vehicle, box }) => [vehicle.prefab, box.checked ? sameEntryOf(vehicle.prefab, vehicle.modId, prefab, positions.file.get(vehicle.prefab)) : null]);
  if (changes.length === 0) return;
  history.add(state);
  positions.set(...changes);
  for (const [other] of changes) fixed.delete(other);
  await showAll();
});

// Files of the player

async function openPositions(file) {
  const text = await file.text();
  const before = state();
  const isClean = writeFile() === saved;
  const { taken, stayed, mistakes } = positions.open(file.name, text);
  const broken = mistakes.find(({ prefab }) => prefab === null);
  if (broken) throw new Error(texts.positionsNotRead(file.name, broken.reason));
  history.add(() => before);
  if (isClean && positions.names.length === 1 && mistakes.length === 0) saved = writeFile();
  $('opened-positions').hidden = false;
  $('opened-names').textContent = texts.positionsOpened(file.name, taken);
  $('opened-stayed').textContent = stayed.length > 0 ? texts.positionsStayed(stayed) : '';
  $('opened-mistakes').hidden = mistakes.length === 0;
  $('opened-mistakes-list').replaceChildren(...mistakes.map(({ prefab, reason }) => make('li', { textContent: texts.positionsMistake(prefab, reason) })));
  await showAll();
}

/** Instead of a cursor: the outline of the plate where a click would put it, in the size of the chosen country. */
let lastAim = 0;
async function showAim(ray) {
  const aim = ++lastAim;
  const mine = shown;
  let lines = '';
  const spot = ray && mine?.edited ? spotOf(mine.model.body, ray) : null;
  if (spot?.side && mine.edited.canHave(spot.side)) {
    const { side, x, y } = spot;
    const plate = await pictureOf(mine, chosenCountry(), side, mine.edited.kind);
    if (aim !== lastAim) return;
    const [width, height] = plate ? [plate.width, plate.height] : PLATE_SIZES[mine.edited.kind];
    const place = { side, x, y, z: firstHit(mine.model.body, ray).point[2], tilt: 0, turn: mine.edited.place(side)?.turn ?? 0 };
    const path = points => view.project(points, side).map(([across, down], i) => `${i ? 'L' : 'M'}${across.toFixed(1)} ${down.toFixed(1)}`).join('');
    const [topLeft, bottomLeft, topRight, bottomRight] = plateCorners(place, width, height);
    const between = (a, b) => a.map((value, i) => (value + b[i]) / 2);
    const [crossTopLeft, crossBottomLeft, crossTopRight, crossBottomRight] = plateCorners(place, height / 2, height / 2);
    const [left, right] = [between(crossTopLeft, crossBottomLeft), between(crossTopRight, crossBottomRight)];
    const [top, bottom] = [between(crossTopLeft, crossTopRight), between(crossBottomLeft, crossBottomRight)];
    lines = `${path([topLeft, topRight, bottomRight, bottomLeft])}Z${path([left, right])}${path([top, bottom])}`;
  }
  for (const line of $('plate-aim').children) line.setAttribute('d', lines);
  $('vehicle-view').classList.toggle('aiming', lines !== '');
}

const placeByClick = change((edited, ray) => {
  const spot = spotOf(shown.model.body, ray);
  if (spot.reason) { $('click-note').textContent = texts[spot.reason]; return false; }
  if (!edited.canHave(spot.side)) { $('click-note').textContent = texts.motorcycleFront; return false; }
  return edited.placeAt(spot.side, spot.x, spot.y);
});

/** Many changes in one frame become one: measuring a heavy model takes longer than a slider sends its values. */
let waiting = null;
const setSoon = (...given) => {
  if (!waiting) requestAnimationFrame(() => {
    const { mine, last } = waiting;
    waiting = null;
    if (mine === shown) setNow(...last);
  });
  waiting = { mine: shown, last: given };
};
const setNow = change((edited, side, field, value) => edited.set(side, field, value), (side, field) => `${side} ${field}`);

const placeForm = new PlaceForm($('place-form'), {
  onKind: change((edited, kind) => { if (kind === (edited.isNone ? 'none' : edited.kind)) return false; edited.setKind(kind); }),
  onSet: setSoon,
  onSettled: () => requestAnimationFrame(() => history.end()),      // after the last value, which waits for the frame too
  onFix: change((edited, side, what, isFixed) => edited.fix(side, what, isFixed)),
  onAdd: change((edited, side) => { if (!edited.add(side)) { $('click-note').textContent = texts.besideBody; return false; } }),
  onRemove: change((edited, side) => edited.remove(side)),
});

// Taking it into the game

function showChanged() {
  const count = positions.file.size;
  $('positions-changed').textContent = count > 0 ? texts.positionsChanged(count) : '';
  $('download-positions').disabled = count === 0;
  $('step-back').disabled = history.isEmpty;
}

/** The mod takes any place, so the page says which ones look wrong, and which it cannot judge. */
function showWarnedInDialog(prefabs) {
  const warned = prefabs.filter(prefab => warningsOf(prefab)?.length > 0);
  const unknown = prefabs.filter(prefab => warningsOf(prefab) === null);
  $('positions-warned').hidden = warned.length === 0;
  $('positions-warned-list').replaceChildren(...warned.map(prefab => {
    const reasons = SIDES.map(side => [side, warningsOf(prefab).filter(one => one.side === side)]).filter(([, ones]) => ones.length > 0)
      .map(([side, ones]) => `${texts.sides[side]}: ${ones.map(({ warning }) => texts.shortWarnings[warning]).join(', ')}`).join('. ');
    const go = make('button', { type: 'button', className: 'link', textContent: prefab, onclick: guarded(async () => {
      $('positions-dialog').close();
      const vehicle = [...rows.keys()].find(one => one.prefab === prefab);
      if (vehicle) await showVehicle(vehicle, true);
    }) });
    return make('li', {}, go, ` ${reasons}.`);
  }));
  $('positions-unknown').textContent = unknown.length > 0 ? texts.positionsNotLookedAt(unknown) : '';
}

let fileName = '';
const downloaded = new Set();        // names of files from this visit: a newer one replaces them too

function openDownload() {
  const { mistakes, entries } = checkPositions(embedded.positions, writeFile());
  const taken = [...entries.values()].filter(entry => entry.isOwn).length;
  $('positions-verdict').replaceChildren(make('p', { textContent: texts.positionsTaken(taken) }), ...mistakes.length === 0 ? [] : [
    make('p', { textContent: texts.positionsMistakes }), make('ul', {}, ...mistakes.map(({ prefab, reason }) => make('li', { textContent: texts.positionsMistake(prefab, reason) })))]);
  $('positions-verdict').dataset.verdict = mistakes.length > 0 ? 'left out' : 'usable';
  showWarnedInDialog([...entries.values()].filter(entry => entry.isOwn).map(({ prefab }) => prefab));
  fileName = fileNameAt(new Date());
  const older = [...new Set([...positions.names, ...downloaded])].filter(name => name !== fileName);
  $('positions-step-file').textContent = older.length > 0 ? texts.positionsStepReplace(fileName, older) : texts.positionsStepFile(fileName);
  $('player-folder-copied').textContent = '';
  $('positions-dialog').showModal();
}

function download() {
  saved = writeFile();
  downloaded.add(fileName);
  const url = URL.createObjectURL(new Blob([saved], { type: 'application/json' }));
  make('a', { href: url, download: fileName }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  $('positions-dialog').close();
}

function setFree(isFree) {
  view.setFree(isFree);
  $('view-help').textContent = isFree ? texts.viewHelpFree : texts.viewHelpStraight;
  $('view-straight').setAttribute('aria-pressed', String(!isFree));
  $('view-free').setAttribute('aria-pressed', String(isFree));
}

// Start. A copy saved by the browser has to begin like the page itself.

showSource('');
$('vehicles').hidden = true;
for (const side of SIDES) $(`warning-${side}`).hidden = true;
$('vehicle').hidden = true;
$('stop-reading').hidden = true;
for (const id of ['positions-dialog', 'give-dialog']) $(id).removeAttribute('open');
$('opened-positions').hidden = true;
showChanged();
for (const id of ['vehicles-count', 'vehicles-message', 'not-opened']) $(id).textContent = '';
$('game-folder').textContent = GAME_FOLDER;
$('view-help').textContent = texts.viewHelpStraight;
$('no-folders').hidden = canOpenFolders();
$('choose-folder').disabled = !canOpenFolders();
$('vehicle-view').setAttribute('aria-label', texts.vehicleViewLabel);

fillCountryChoice($('plate-country'), countries);
const lastCountry = remembered(PLATE_COUNTRY);
if (countries.some(({ folder }) => folder === lastCountry)) $('plate-country').value = lastCountry;
$('vehicle-filter').replaceChildren(...FILTERS.map(name => {
  const button = make('button', { type: 'button', textContent: texts.vehicleFilters[name], onclick: () => { filter = name; filterList(); $('vehicle-list').scrollTop = 0; } });
  button.dataset.filter = name;
  button.dataset.tip = `filter-${name}`;
  return button;
}));

// The bar with the actions stays at the top; what stays below it has to know how high it is.
new ResizeObserver(([{ target }]) => document.documentElement.style.setProperty('--bar', `${target.offsetHeight}px`)).observe(document.querySelector('#part-vehicles .actions'));

$('choose-folder').onclick = guarded(openFolder);
$('stop-reading').onclick = () => stopping?.abort();
$('open-package').onclick = () => $('package-input').click();
$('package-input').onchange = guarded(async () => {
  const [file] = $('package-input').files;
  $('package-input').value = '';     // the same file can be chosen again
  if (file) await openPackage(file);
});
$('copy-path').onclick = guarded(async () => {
  await navigator.clipboard.writeText(GAME_FOLDER);
  $('copied').textContent = texts.pathCopied;
});
$('vehicle-search').oninput = filterList;
$('open-anyway').onclick = guarded(() => openModAnyway($('vehicle-search').value.trim()));
$('plate-country').onchange = guarded(async () => { remember(PLATE_COUNTRY, $('plate-country').value); await showPlates(); });
$('about-folder').onclick = () => { showSteps($('folder-steps').hidden); if (!$('folder-steps').hidden) scrollTo({ top: 0 }); };
$('other-vehicle').onclick = () => { $('vehicles').scrollIntoView(); $('vehicle-search').focus({ preventScroll: true }); };
$('view-straight').onclick = () => setFree(false);
$('view-free').onclick = () => setFree(true);
$('zoom-in').onclick = () => view.zoomBy(1.4);
$('zoom-out').onclick = () => view.zoomBy(1 / 1.4);

$('player-folder').textContent = PLAYER_FOLDER;
$('download-positions').onclick = openDownload;
$('positions-close').onclick = () => $('positions-dialog').close();
$('positions-now').onclick = download;
$('copy-player-folder').onclick = guarded(async () => {
  await navigator.clipboard.writeText(PLAYER_FOLDER);
  $('player-folder-copied').textContent = texts.pathCopied;
});
addEventListener('beforeunload', event => { if (positions.file.size > 0 && writeFile() !== saved) event.preventDefault(); });
$('open-positions').onclick = () => $('positions-input').click();
$('positions-input').onchange = guarded(async () => {
  const [file] = $('positions-input').files;
  $('positions-input').value = '';
  if (file) await openPositions(file);
});
$('step-back').onclick = stepBack;
$('back-to-mod').onclick = backToMod;
$('take-places-of-game').onclick = takePlacesOfGame;
$('give-places').onclick = openGive;
$('give-close').onclick = () => $('give-dialog').close();
$('give-now').onclick = givePlaces;
$('give-search').oninput = () => {
  const wanted = $('give-search').value.trim().toLowerCase().split(/\s+/);
  for (const { row, words } of givers) row.hidden = !wanted.every(word => words.includes(word));
};
document.addEventListener('keydown', event => {
  if (event.key.toLowerCase() !== 'z' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
  // In a field for text, the browser takes back what was written there.
  if (!isShown() || document.querySelector('dialog[open]') || event.target.matches('input[type="text"]')) return;
  event.preventDefault();
  stepBack();
});

const isShown = () => !$('part-vehicles').hidden;
document.addEventListener('dragover', event => { if (isShown()) event.preventDefault(); });
document.addEventListener('drop', guarded(async event => {
  if (!isShown()) return;
  event.preventDefault();
  const [file] = event.dataTransfer.files;
  if (!file || stopping) return;
  if (/\.json$/i.test(file.name)) await openPositions(file); else await openPackage(file);
}));
