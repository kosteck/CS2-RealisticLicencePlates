// Turns country.json into plain values. Fields, types and choices come from the JSON Schema of the country format, so they exist
// only once. Tolerates what the mod's reader (Newtonsoft.Json 13.0.2) tolerates, see research R7 of specification 003.
// Limits such as "minimum" are left to country-checks.js, which checks them in the same stage as the mod.

import { texts } from '../texts-en.js';

/** Keywords this file follows, and those it leaves to country-checks.js or to the form. Any other one stops the page and its tests. */
const FOLLOWED = ['type', 'properties', 'additionalProperties', 'required', 'items', 'enum', 'anyOf', '$ref'];
const LEFT_TO_OTHERS = ['$schema', 'title', 'description', 'definitions', 'propertyNames', 'pattern', 'minLength', 'minimum', 'maximum', 'exclusiveMinimum', 'minItems', 'oneOf'];

/** In the mod these are dictionaries with fixed names: an empty value is a mistake there, not a missing field. */
const FIXED_NAMES = ['slots', 'numbers'];

const RESERVED = ['$id', '$ref', '$type', '$values'];

export function checkSchemaKeywords(schema, at = '#') {
  for (const [keyword, value] of Object.entries(schema)) {
    if (!FOLLOWED.includes(keyword) && !LEFT_TO_OTHERS.includes(keyword)) throw new Error(`${at}: unknown keyword ${keyword}`);
    if (['properties', 'definitions'].includes(keyword)) for (const [name, inner] of Object.entries(value)) checkSchemaKeywords(inner, `${at}/${keyword}/${name}`);
    if (keyword === 'items' || keyword === 'additionalProperties' && value !== false) checkSchemaKeywords(value, `${at}/${keyword}`);
    if (keyword === 'anyOf' && value.length !== 2) throw new Error(`${at}: anyOf is only known for texts`);
  }
}

/**
 * @param {object} schema  the JSON Schema of the country format
 * @param {object} node  from json-parser.js
 * @param {(kind: 'mistake'|'hint'|'unknown', reason: string, place: string) => void} find
 */
export function readDescription(schema, node, find) {
  const mistake = (reason, place) => { find('mistake', reason, place); return undefined; };
  const resolve = part => part.$ref ? schema.definitions[part.$ref.replace('#/definitions/', '')] : part;
  const join = (place, name) => place ? `${place}.${name}` : name;

  function read(part, given, place) {
    part = resolve(part);
    if (part.anyOf) return readText(given, place);
    if (part.type === 'object') return given.type === 'object' ? readObject(part, given, place) : wrong('object', given, place);
    if (part.type === 'array') {
      if (given.type !== 'array') return wrong('list', given, place);
      return given.items.map((item, i) => item.type === 'null' && resolve(part.items).type !== 'integer' ? null : read(part.items, item, `${place}[${i}]`));
    }
    if (part.enum && typeof part.enum[0] === 'string') return readChoice(part.enum, given, place);
    if (part.type === 'boolean' || part.enum?.[0] === true) return readBoolean(given, place);
    if (part.type === 'integer' || part.enum) return readWhole(given, place);
    return part.type === 'number' ? readNumber(given, place) : readString(given, place);
  }

  /** An empty text instead of a list or an object is nothing for the mod's reader, with different effects. */
  function wrong(expected, given, place) {
    if (given.type === 'string' && given.value === '') find('unknown', texts.wrongType(place, texts.types[expected]), place);
    else mistake(texts.wrongType(place, texts.types[expected]), place);
    return undefined;
  }

  function readObject(part, given, place) {
    const result = Object.create(null);   // names come from the author, e.g. "constructor"
    const isFixed = FIXED_NAMES.includes(place);
    const names = part.properties ? Object.keys(part.properties) : null;
    for (const { key, node: value } of given.entries) {
      if (RESERVED.includes(key)) { find('unknown', texts.fieldReserved(key), place); continue; }
      let name = key;
      if (names && !names.includes(key)) {
        const wanted = (isFixed ? key.trim() : key).toLowerCase();
        name = names.find(n => n.toLowerCase() === wanted);
        if (name === undefined) {
          if (isFixed && /^\s*[-+\d]|,/.test(key)) find('unknown', texts.fieldUnknown(join(place, key)), place);
          else mistake(texts.fieldUnknown(join(place, key)), place);
          continue;
        }
        find('hint', texts.fieldCase(join(place, key), name), join(place, name));
      }
      const inner = join(place, name);
      if (name in result) {
        const isContainer = value => typeof value === 'object' && value !== null;
        if (names && !isFixed && isContainer(result[name])) find('unknown', texts.fieldTwice(inner), inner);
        else find('hint', texts.fieldTwice(inner), inner);
      }
      if (value.type === 'null') {
        if (names && !isFixed) { if (part.required?.includes(name)) mistake(texts.fieldNull(inner), inner); }
        else result[name] = null;
        continue;
      }
      const read_ = read(names ? part.properties[name] : part.additionalProperties, value, inner);
      if (read_ !== undefined) result[name] = read_;
      else if (value.type === 'string' && value.value === '' && part.required?.includes(name) && !resolve(part.properties[name]).anyOf) mistake(texts.fieldNull(inner), inner);
    }
    const given_ = given.entries.map(e => e.key.toLowerCase());
    for (const name of part.required ?? []) if (!given_.includes(name.toLowerCase())) mistake(texts.fieldMissing(join(place, name)), join(place, name));
    return result;
  }

  function readText(given, place) {
    const isObject = given.type === 'object';
    if (!isObject && given.type !== 'string') return mistake(texts.textWrong(place), place);
    const result = isObject ? Object.create(null) : given.value;
    if (isObject) for (const { key, node: value } of given.entries) result[key] = value.type === 'null' ? '' : readString(value, join(place, key));
    if (!/\S/.test((isObject ? result.en : result) ?? '')) return mistake(texts.textNoEnglish(place), place);
    return result;
  }

  function readChoice(choices, given, place) {
    if (given.type === 'number') { find('unknown', texts.choiceUnknown(place, given.raw, choices), place); return undefined; }
    if (given.type !== 'string') return wrong('string', given, place);
    const found = choices.find(c => c.toLowerCase() === given.value.trim().toLowerCase());
    if (found === undefined) {
      if (/^\s*[-+\d]|,/.test(given.value)) { find('unknown', texts.choiceUnknown(place, given.value, choices), place); return undefined; }
      return mistake(texts.choiceUnknown(place, given.value, choices), place);
    }
    if (found !== given.value) find('hint', texts.fieldCase(given.value, found), place);
    return found;
  }

  function readBoolean(given, place) {
    if (given.type === 'boolean') return given.value || undefined;   // false is the same as no field
    const text = given.type === 'string' ? given.value.trim().toLowerCase() : null;
    if (text === '') return undefined;
    const value = given.type === 'number' ? given.value !== 0 : text === 'true' ? true : text === 'false' ? false : null;
    if (value === null) return wrong('boolean', given, place);
    find('hint', texts.wrongTypeTolerated(place, texts.types.boolean), place);
    return value || undefined;
  }

  function readWhole(given, place) {
    const text = given.type === 'number' ? given.raw : given.type === 'string' ? given.value.trim() : null;
    if (text === '') return undefined;
    if (text === null || !/^[-+]?\d+$/.test(text) || Math.abs(Number(text)) > 0x7FFFFFFF) return mistake(texts.wrongType(place, texts.types.integer), place);
    if (given.type === 'string') find('hint', texts.wrongTypeTolerated(place, texts.types.integer), place);
    return Number(text);
  }

  function readNumber(given, place) {
    if (given.type === 'number') return given.value;
    if (given.type !== 'string') return wrong('number', given, place);
    const text = given.value.trim();
    if (text === '') return undefined;
    if (!/^[-+]?(?:\d[\d,]*\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(text)) return mistake(texts.wrongTypeText(place, texts.types.number, given.value), place);
    find('hint', texts.wrongTypeTolerated(place, texts.types.number), place);
    return Number(text.replaceAll(',', ''));
  }

  function readString(given, place) {
    if (given.type === 'string') return given.value;
    if (given.type !== 'number' && given.type !== 'boolean') return mistake(texts.wrongType(place, texts.types.string), place);
    find('hint', texts.wrongTypeTolerated(place, texts.types.string), place);
    return given.raw ?? String(given.value);
  }

  if (node.type !== 'object') return mistake(texts.noObject, '');
  return readObject(schema, node, '');
}
