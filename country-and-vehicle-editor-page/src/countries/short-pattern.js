// Short form of a pattern, e.g. "{districts} 99LL". Same as ShortPattern.cs.

const PART = /(9{1,9})|(L{1,9})|( )|\{([^{}. ]+)(?:\.([^{}. ]+))?\}/y;

/** @returns {{parts: object[], rest: string|null}} rest is what is not understood, "" for an empty pattern */
export function readShortPattern(text) {
  const parts = [];
  if (text.length === 0) return { parts, rest: '' };
  for (let at = 0; at < text.length;) {
    PART.lastIndex = at;
    const match = PART.exec(text);
    if (!match) return { parts, rest: text.slice(at) };
    if (match[1]) parts.push({ digits: match[1].length });
    else if (match[2]) parts.push({ letters: match[2].length });
    else if (match[3]) parts.push({ gap: true });
    else parts.push(match[5] === undefined ? { code: match[4] } : { code: match[4], value: match[5] });
    at += match[0].length;
  }
  return { parts, rest: null };
}
