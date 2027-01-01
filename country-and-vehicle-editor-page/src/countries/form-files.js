// Tab "Files": pictures, fonts and other files. The page never changes their content (FR-018); what does not fit is not taken.

import { fileFinder, inspectFont, inspectPicture } from './country-checks.js';
import { button, fileButton, group, label, make, note, placeOf, renameInput, textField } from './form-fields.js';
import { addPictures, removePicture, replacePicture } from './surface-pictures.js';
import { texts } from '../texts-en.js';

export function filesForm(context) { return [pictures(context), fonts(context), others(context)]; }

/** Tells for each font whether it has the characters of the numbers; known only after the checks. */
export function showFontCharacters(form, fontFiles) {
  for (const node of form.querySelectorAll('[data-characters-of]')) {
    const lacks = fontFiles[node.dataset.charactersOf]?.lacks;
    node.textContent = !lacks ? '' : lacks.length === 0 ? texts.hasAll : texts.fontLacks(lacks.map(c => c === ' ' ? texts.space : c));
  }
}

const sizeOf = bytes => `${Math.max(1, Math.round(bytes.length / 1024))} kB`;

function problemLine() {
  const node = make('p', { className: 'file-problem' });
  node.setAttribute('role', 'alert');
  return node;
}

/** Takes the files that fit. The others are named, after the form was built anew. take: gives a reason or null for each file. */
async function takeAll(context, files, take, place) {
  const problems = (await take(files)).filter(problem => problem);
  if (problems.length < files.length) context.restructure(() => {}, place);
  const line = document.querySelector(`[data-place="${place}"] .file-problem`);
  if (line) line.textContent = problems.join(' ');
}

const takeEach = (context, files, take, place) => takeAll(context, files, given => given.map(take), place);

function removeButton(users, onRemove) {
  const node = button(texts.removeFile, onRemove);
  if (users.length > 0) Object.assign(node, { disabled: true, title: texts.inUse(users) });
  return node;
}

function pictures(context) {
  const { country } = context;
  const section = group(texts.pictures, note(texts.picturesHelp), ...country.pictures().map(path => {
    const bytes = country.files.get(path);
    const { problems, size } = inspectPicture(path, bytes);
    const users = country.usersOfPicture(path);
    const about = [size && texts.pixels(size.width, size.height), sizeOf(bytes), texts.pictureUsedIn(users)].filter(text => text).join(' · ');
    return make('div', { className: 'file' }, make('img', { src: context.pictureUrl(path), alt: '' }),
      make('div', { className: 'about' }, make('span', { textContent: path }), make('small', { textContent: about }),
        ...problems.map(problem => make('small', { className: 'file-problem', textContent: problem }))),
      make('div', { className: 'buttons' },
        fileButton(texts.replace, '.png,image/png', files => takeAll(context, files, async ([file]) => [await replacePicture(country, path, file.bytes, file.name)], 'pictures')),
        removeButton(users, () => context.restructure(() => removePicture(country, path), 'pictures'))));
  }), problemLine(), make('div', { className: 'buttons' }, fileButton(texts.addPictures, '.png,image/png', files => takeAll(context, files, given => addPictures(country, given), 'pictures'), true)));
  section.dataset.place = 'pictures';
  return section;
}

function fonts(context) {
  const { country } = context;
  const ids = country.names(['fonts']);
  const section = group(texts.fontsTitle, note(texts.fontsHelp), ...ids.map(id => font(context, id, ids)), problemLine(),
    make('div', { className: 'buttons' }, fileButton(texts.addFont, '.ttf,font/ttf', files => takeEach(context, files, file => {
      const { problems, characters } = inspectFont(file.bytes);
      if (problems.length > 0) return texts.doesNotFit(file.name, problems);
      return country.addFont(file.name, file.bytes, characters.proposeCapitalToJ() ?? 1) === null ? texts.nameExists(file.name) : null;
    }, 'fonts'))));
  section.dataset.place = 'fonts';
  return section;
}

function font(context, id, ids) {
  const { country } = context;
  const path = ['fonts', id];
  const file = fileFinder(country.files)(String(country.value([...path, 'file']) ?? ''));
  const bytes = country.files.get(file);
  const users = country.usersOfFont(id);
  const { characters } = bytes ? inspectFont(bytes) : {};
  const measured = characters?.proposeCapitalToJ() ?? null;
  const ratio = textField(context, texts.capitalToJ, [...path, 'capitalToJ'], { isNumber: true, className: 'number-field' });
  const box = make('div', { className: 'font-box' },
    make('div', { className: 'file plain' },
      make('div', { className: 'about' }, make('span', { textContent: file ?? country.value([...path, 'file']) ?? '' }),
        make('small', { textContent: [bytes ? sizeOf(bytes) : texts.missing, texts.pictureUsedIn(users)].join(' · ') }), charactersOf(id)),
      make('div', { className: 'buttons' }, ...bytes ? [fileButton(texts.replace, '.ttf,font/ttf', files => takeEach(context, files, given => {
        const found = inspectFont(given.bytes);
        if (found.problems.length > 0) return texts.doesNotFit(given.name, found.problems);
        country.replaceFile(file, given.bytes);
        country.set([...path, 'capitalToJ'], found.characters.proposeCapitalToJ() ?? 1);      // the old value belongs to the old font
        return null;
      }, 'fonts'))] : [], removeButton(users, () => context.restructure(() => country.removeFont(id), 'fonts')))),
    label(texts.nameOfFont, renameInput(id, ids, name => context.restructure(() => country.renameFont(id, name), `fonts.${name}`),
      name => /^[A-Za-z0-9_]{1,12}$/.test(name) ? null : texts.fontNameRule)),
    ratio);
  if (measured !== null) box.append(make('div', { className: 'row' }, note(texts.measured(measured)),
    button(texts.useMeasured, () => context.restructure(() => country.set([...path, 'capitalToJ'], measured), `${placeOf(path)}.capitalToJ`))));
  box.dataset.place = placeOf(path);
  return box;
}

function charactersOf(id) {
  const node = make('small', {});
  node.dataset.charactersOf = id;
  return node;
}

function others(context) {
  const { country } = context;
  const section = group(texts.otherFiles, note(texts.otherHelp), ...country.otherFiles().map(path => make('div', { className: 'file plain' },
    make('div', { className: 'about' }, make('span', { textContent: path }), make('small', { textContent: sizeOf(country.files.get(path)) })),
    make('div', { className: 'buttons' },
      fileButton(texts.replace, '', files => takeEach(context, files, file => { country.replaceFile(path, file.bytes); return null; }, 'others')),
      button(texts.removeFile, () => context.restructure(() => country.files.delete(path), 'others'))))),
  problemLine(), make('div', { className: 'buttons' }, fileButton(texts.addOther, '', files => takeEach(context, files, file => {
    if (/\.(?:png|ttf)$/i.test(file.name)) return texts.belongsElsewhere(file.name);
    return country.addFile('', file.name, file.bytes) ? null : texts.nameExists(file.name);
  }, 'others'), true)));
  section.dataset.place = 'others';
  return section;
}
