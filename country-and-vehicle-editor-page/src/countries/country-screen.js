// The part for countries: opens them, lets the author change them and shows what country-view.js says about them. Texts of a country are only ever set as text (FR-003).

import workerSource from 'background-worker-source:countries/country-background-worker.js';
import { BackgroundWork } from './country-background-work.js';
import { fileFinder } from './country-checks.js';
import { EditableCountry } from './editable-country.js';
import { codesForm } from './form-codes.js';
import { FormContext, make } from './form-fields.js';
import { filesForm, showFontCharacters } from './form-files.js';
import { generalForm } from './form-general.js';
import { numbersForm } from './form-numbers.js';
import { platesForm } from './form-plates.js';
import { findCountries } from './open-country.js';
import { drawPlate } from './plate-preview.js';
import { fillCountryChoice } from '../country-choice.js';
import { embedded, unpackFiles } from '../embedded-data.js';
import { texts } from '../texts-en.js';
import { readZip } from '../zip-reader.js';
import { writeZip } from '../zip-writer.js';

const MAX_SIZE = 64 * 1024 * 1024;
const PAUSE = 120;         // ms without a further key before the checks run again
const { schema, vehicles, countries, template } = embedded;

const workerUrl = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
const work = new BackgroundWork(() => new Worker(workerUrl));

const builtIn = countries.map(({ folder, isFictional, files }) => ({ folder, isFictional, isBuiltIn: true, isStart: true, files: unpackFiles(files) }));

const TABS = {
  general: { form: generalForm, fields: ['code', 'name', 'homeRegion', 'formatVersion', '$schema'] },
  numbers: { form: numbersForm, fields: ['numbers', 'letters', 'forbidden'] },
  codes: { form: codesForm, fields: ['codeLists'] },
  plates: { form: platesForm, fields: ['slots', 'designs'] },
  files: { form: filesForm, fields: ['fonts'] },
};

/** What is open: the country, what the author chose for the samples, and the browser's own copies of pictures and fonts. */
let open = null;

const $ = id => document.getElementById(id);

const nameOf = text => typeof text === 'string' ? text : text?.en ?? '';

// Opening

function openCountry(country) {
  if (open?.isChanged && !confirm(texts.leaveChanges)) { showChanged(); return; }
  if (open) {
    for (const { url } of open.pictures.values()) URL.revokeObjectURL(url);
    for (const font of open.fonts.values()) if (font.face) document.fonts.delete(font.face);
  }
  open = { country, edited: new EditableCountry(country.files, schema), tab: 'general', isChanged: false, findings: [], homeRegion: undefined, seed: newSeed(), chosen: {}, pictures: new Map(), fonts: new Map(), refusedFonts: new Set() };
  say('');
  $('choice').replaceChildren();
  showChanged();
  buildForm();
  refresh();
}

function openFiles(files, name) {
  if (files.size === 0) { say(texts.wasNotOpened(name, texts.nothingThere)); return; }
  const found = findCountries(files);
  if (found.length === 1) { openCountry(found[0]); return; }
  say('');
  $('choice').replaceChildren(make('span', { textContent: texts.severalCountries }),
    ...found.map(country => make('button', { type: 'button', textContent: country.folder ?? texts.folderUnknown, onclick: () => openCountry(country) })));
}

async function openFrom(input, read) {
  const chosen = [...input.files];
  input.value = '';                     // the same file can be chosen again
  if (chosen.length === 0) return;
  const name = chosen[0].webkitRelativePath.split('/')[0] || chosen[0].name;
  try {
    if (chosen.reduce((sum, file) => sum + file.size, 0) > MAX_SIZE) throw new Error(input.webkitdirectory ? texts.folderTooLarge : texts.zipTooLarge);
    openFiles(await read(chosen), name);
  } catch (e) {
    say(texts.wasNotOpened(name, e.message));
  }
}

const readChosenFolder = async files => new Map(await Promise.all(files.map(async file => [file.webkitRelativePath, new Uint8Array(await file.arrayBuffer())])));
const readChosenZip = async ([file]) => readZip(new Uint8Array(await file.arrayBuffer()));

function say(message) {
  $('message').textContent = message;
}

// Changing

let timer;

function changed() {
  open.isChanged = true;
  showChanged();
  clearTimeout(timer);
  timer = setTimeout(refresh, PAUSE);
}

/** A built-in country as the mod has it. After the first change it is a country of the author. */
const isOriginal = ({ country, isChanged }) => !!country.isBuiltIn && !isChanged;

function showChanged() {
  $('changed').hidden = !open.isChanged;
  $('built-in').value = isOriginal(open) ? open.country.folder : '';      // so the same one can be chosen again
}

function buildForm(focus) {
  const { edited, tab } = open;
  for (const node of $('tabs').children) node.setAttribute('aria-selected', String(node.dataset.tab === tab));
  $('form').setAttribute('aria-labelledby', `tab-${tab}`);
  $('cannot-edit').hidden = edited.root !== null;
  $('tabs').hidden = edited.root === null;
  $('loses').textContent = edited.beyondJson && !open.isChanged ? texts.losesComments(edited.beyondJson) : '';
  $('form').replaceChildren(...edited.root ? TABS[tab].form(new FormContext(edited, changed, buildForm, pictureUrl)) : []);
  if (open.fontFiles) showFontCharacters($('form'), open.fontFiles);
  markFields();
  if (focus) focusPlace(focus, false);
}

const tabOf = place => Object.keys(TABS).find(tab => TABS[tab].fields.includes(place.split(/[.[@]/)[0]));

/** The field of a place in the form, or the closest thing around it. */
function fieldOf(place) {
  const fields = new Map([...$('form').querySelectorAll('[data-place]')].map(node => [node.dataset.place, node]));
  for (let at = place; at; at = at.replace(/(?:@\d+|\[\d+\]|\.?[^.[\]@]+)$/, '')) if (fields.has(at)) return fields.get(at);
  return null;
}

function focusPlace(place, scroll = true) {
  const node = fieldOf(place);
  if (!node) return;
  const control = node.matches('input, select') ? node : node.querySelector('input:not([type=checkbox]), select, input, button');
  control?.focus({ preventScroll: true });
  (control ?? node).scrollIntoView({ block: scroll ? 'center' : 'nearest' });
}

function goTo(place) {
  open.tab = tabOf(place);
  buildForm();
  focusPlace(place);
}

function markFields() {
  for (const node of $('form').querySelectorAll('.at-fault')) { node.classList.remove('at-fault'); node.removeAttribute('aria-invalid'); }
  for (const { kind, place, reason } of open.findings) {
    if (kind !== 'mistake' || !place || tabOf(place) !== open.tab) continue;
    const node = fieldOf(place);
    node?.classList.add('at-fault');
    if (node?.matches('input, select')) { node.setAttribute('aria-invalid', 'true'); node.title = reason; }
  }
}

// Taking it into the game

/** In the player's folder the country lies in a folder named like its code, beside the built-in ones. */
async function askDownload() {
  const { edited, country } = open;
  const isAsBuiltIn = isOriginal(open);
  const { files } = edited;
  const code = String(edited.value(['code']) ?? '');
  const folder = /^[A-Z0-9_]{2,10}$/.test(code) ? code : country.folder ?? 'COUNTRY';
  let view;
  try {
    view = await work.run({ files, folder: null, schema, usedCodes: usedCodes(), vehicles });
  } catch (e) {
    say(e.message);
    return;
  }
  if (!view) return;
  const count = view.findings.filter(finding => finding.kind === 'mistake').length;
  $('download-verdict').dataset.verdict = isAsBuiltIn ? 'built-in' : view.verdict;
  $('download-verdict').replaceChildren(make('strong', { textContent: texts.verdicts[isAsBuiltIn ? 'built-in' : view.verdict] }),
    ...isAsBuiltIn ? [make('p', { textContent: texts.builtInCode(code) })] : view.verdict === 'left out' ? [make('ul', {}, ...view.findings.filter(finding => finding.kind === 'mistake').slice(0, 3).map(finding => make('li', { textContent: finding.reason })),
      ...count > 3 ? [make('li', { textContent: '…' })] : []), make('span', { textContent: texts.unfinished })] : []);
  $('download-sources').hidden = !country.isStart;
  $('download-new-files').hidden = !edited.hasNewFiles;
  const [first, ...rest] = texts.steps(folder);
  $('steps').replaceChildren(make('li', {}, first, make('code', { textContent: texts.playerFolder })), ...rest.map(step => make('li', { textContent: step })));
  $('download-now').onclick = () => {
    const shown = open;
    const zip = writeZip(new Map([...files].map(([path, bytes]) => [`${folder}/${path}`, bytes])));
    const url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
    make('a', { href: url, download: `${folder}.zip` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    shown.isChanged = false;
    showChanged();
  };
  $('download-dialog').showModal();
}

// Showing

const usedCodes = () => new Map(builtIn.map(({ folder }) => [folder.toUpperCase(), texts.builtInCountry]));

async function refresh() {
  clearTimeout(timer);
  const shown = open;
  const { country, edited, isChanged, homeRegion, seed, chosen } = shown;
  // A built-in country as it is may have its own code; everything else may not have one of theirs. Once something changed, the
  // folder does not count any more: the ZIP names it like the code.
  let view;
  try {
    view = await work.run({ files: edited.files, folder: isChanged ? null : country.folder, schema, usedCodes: isOriginal(shown) ? new Map() : usedCodes(), vehicles, homeRegion, seed, chosen });
    if (!view || shown !== open) return;
    await loadFonts(shown, view);
    if (shown !== open) return;
  } catch (e) {
    say(e.message);
    return;
  }
  say('');
  $('start').hidden = true;
  $('country').hidden = false;
  open.findings = view.findings;
  open.fontFiles = view.fontFiles;
  showFontCharacters($('form'), view.fontFiles);
  showVerdict(view);
  showFindings(view);
  showPlates(view);
  showNumbers(view);
  markFields();
}

/** Fonts and pictures are kept as long as their bytes stay the same. */
async function loadFonts(shown, view) {
  const { edited, fonts, refusedFonts } = shown;
  for (const id of refusedFonts) if (!(id in view.fontFiles)) refusedFonts.delete(id);
  await Promise.all(Object.entries(view.fontFiles).map(async ([id, { file, unitsPerEm }]) => {
    const bytes = edited.files.get(fileFinder(edited.files)(file));
    const old = fonts.get(id);
    if (!bytes || old?.bytes === bytes) return;
    const font = { bytes, family: `plate-font-${id}-${crypto.getRandomValues(new Uint32Array(1))[0]}`, unitsPerEm, face: null };
    refusedFonts.delete(id);
    try {
      font.face = await new FontFace(font.family, bytes).load();
      document.fonts.add(font.face);
    } catch {
      font.family = 'sans-serif';
      refusedFonts.add(id);
    }
    if (old?.face) document.fonts.delete(old.face);
    fonts.set(id, font);
  }));
}

function showVerdict(view) {
  $('name').textContent = nameOf(view.name) || open.country.folder || texts.untitled;
  $('code').textContent = view.code ?? '';
  const verdict = isOriginal(open) && view.verdict === 'usable' ? 'built-in' : view.verdict;
  $('verdict').dataset.verdict = verdict;
  $('verdict-text').textContent = texts.verdicts[verdict];
  $('verdict-detail').textContent = verdict === 'built-in' ? texts.builtInCode(view.code) : texts.verdictDetails[verdict];
}

function showFindings(view) {
  $('findings').replaceChildren(...['mistake', 'unknown', 'hint'].flatMap(kind => {
    const found = view.findings.filter(f => f.kind === kind);
    if (found.length === 0) return [];
    return [make('section', { className: `findings ${kind}` }, make('h3', { textContent: `${texts.kinds[kind]} (${found.length})` }),
      make('ul', {}, ...found.map(({ file, reason, place }) => {
      const canGo = open.edited.root && tabOf(place);
      return make('li', {}, make('code', { textContent: file }), ' ', canGo ? make('button', { type: 'button', className: 'link', title: texts.goTo, textContent: reason, onclick: () => goTo(place) }) : reason);
    })))];
  }));
}

function showPlates(view) {
  $('plates').replaceChildren(...view.plates.map(plate => {
    const place = texts.places[plate.slot];
    const caption = make('figcaption', {}, make('strong', { textContent: place }));
    const figure = make('figure', {});
    if (!plate.design) {
      figure.append(make('div', { className: 'no-plate', textContent: texts.noPlate }), caption);
      return figure;
    }
    const notes = [plate.design, texts.size(plate.width, plate.height)];
    if (!plate.picture) notes.push(texts.noPicture);
    const squeeze = Math.min(...plate.texts.map(text => text.squeeze), 1);
    if (squeeze < 0.995) notes.push(texts.squeezed(Math.round(squeeze * 100)));
    caption.append(' ', notes.join(' · '));
    figure.append(drawPlate(plate, pictureUrl, id => open.fonts.get(id), place), caption);
    return figure;
  }));
  $('font-note').textContent = open.refusedFonts.size > 0 ? texts.fontRefused([...open.refusedFonts]) : '';
}

function pictureUrl(path) {
  const bytes = open.edited.files.get(path);
  const old = open.pictures.get(path);
  if (old?.bytes === bytes) return old.url;
  if (old) URL.revokeObjectURL(old.url);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
  open.pictures.set(path, { bytes, url });
  return url;
}

function showNumbers(view) {
  const kinds = Object.keys(view.samples);
  $('no-numbers').hidden = kinds.length > 0;
  $('numbers-note').hidden = $('other-numbers').hidden = kinds.length === 0;
  $('home').hidden = !view.homeRegion;
  if (view.homeRegion) {
    const { label, names, selected } = view.homeRegion;
    $('home-label').textContent = nameOf(label) || texts.homeRegion;
    $('home-region').replaceChildren(...names.map(name => make('option', { value: name, textContent: name, selected: name === selected })));
  }
  $('samples').replaceChildren(...kinds.map(kind => make('section', {}, make('h3', { textContent: texts.kindNames[kind] }),
    make('ul', {}, ...view.samples[kind].map((sample, i) => {
      const button = make('button', { type: 'button', title: texts.sampleOf(sample.vehicle, sample.seed), onclick: () => choose(kind, i) },
        make('span', { className: 'number', textContent: sample.whole }), make('span', { className: 'pattern', textContent: sample.pattern }));
      button.setAttribute('aria-pressed', String((open.chosen[kind] ?? 0) === i));
      return make('li', {}, button);
    })))));
}

async function choose(kind, i) {
  open.chosen = { ...open.chosen, [kind]: i };
  await refresh();
  document.querySelector(`#samples section:nth-child(${[...$('samples').children].findIndex(s => s.querySelector('h3').textContent === texts.kindNames[kind]) + 1}) li:nth-child(${i + 1}) button`)?.focus();
}

const newSeed = () => crypto.getRandomValues(new Uint16Array(1))[0];

// Start

// A browser saves a page as it looks at that moment ("Save as"), with a country open but without its fields, pictures and
// fonts. Such a copy has to begin like the page itself.
$('start').hidden = false;
$('country').hidden = true;
$('download-dialog').removeAttribute('open');
$('choice').replaceChildren();
say('');

fillCountryChoice($('built-in'), builtIn, texts.chooseCountry);
$('built-in').onchange = () => openCountry(builtIn.find(({ folder }) => folder === $('built-in').value));
$('tabs').replaceChildren(...Object.keys(TABS).map(tab => {
  const node = make('button', { type: 'button', role: 'tab', id: `tab-${tab}`, textContent: texts.tabs[tab], onclick: () => { open.tab = tab; buildForm(); } });
  node.dataset.tab = tab;
  node.setAttribute('aria-controls', 'form');
  return node;
}));
$('new-country').onclick = () => openCountry({ folder: null, isStart: true, files: unpackFiles(template) });
$('download').onclick = askDownload;
$('download-close').onclick = () => $('download-dialog').close();
addEventListener('beforeunload', event => { if (open?.isChanged) event.preventDefault(); });
$('open-folder').onclick = () => $('folder-input').click();
$('open-zip').onclick = () => $('zip-input').click();
$('folder-input').onchange = event => openFrom(event.target, readChosenFolder);
$('zip-input').onchange = event => openFrom(event.target, readChosenZip);
$('home-region').onchange = event => { open.homeRegion = event.target.value; refresh(); };
$('other-numbers').onclick = () => { open.seed = newSeed(); refresh(); };
