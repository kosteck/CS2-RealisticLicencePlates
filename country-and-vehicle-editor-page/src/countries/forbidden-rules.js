// Rules in "forbidden" are regular expressions of .NET. This page runs them in JavaScript, so it reads each rule first and
// vouches only for signs that mean the same on both sides (research R6 of specification 003).

const PLAIN_ESCAPE = /[.*+?^$|()[\]{}\\/\-#, ]/;

/**
 * @param {string} rule
 * @param {boolean} onlyAscii  the numbers have no characters beyond ASCII
 * @returns {{kind: 'usable', regex: RegExp} | {kind: 'broken'} | {kind: 'unknown', sign: string}}
 */
export function readRule(rule, onlyAscii) {
  let at = 0;
  let out = '';
  const unknown = sign => { throw { kind: 'unknown', sign }; };
  const broken = () => { throw { kind: 'broken' }; };

  function escape(inSet) {
    const sign = rule[++at];
    if (sign === undefined) broken();
    at++;
    if ('sS'.includes(sign)) return '\\' + sign;
    if ('dDwW'.includes(sign) || sign === 'b' && !inSet) return onlyAscii ? '\\' + sign : unknown('\\' + sign);
    if (PLAIN_ESCAPE.test(sign)) return /[ #,]/.test(sign) ? sign : '\\' + sign;
    return unknown('\\' + sign);
  }

  function set() {
    let text = rule[at++];
    if (rule[at] === '^') text += rule[at++];
    if (rule[at] === ']') unknown(rule.slice(at - text.length, at + 1));
    let from = null;       // the plain character a range could start with
    let isRange = false;
    for (;;) {
      const sign = rule[at];
      if (sign === undefined) broken();
      if (sign === ']') { at++; return text + ']'; }
      if (sign === '[') unknown('[');
      if (sign === '-' && from !== null && !isRange && rule[at + 1] !== ']' && rule[at + 1] !== undefined) {
        if (rule[at + 1] === '[') unknown('-[');
        isRange = true;
        text += '-';
        at++;
        continue;
      }
      let piece = sign;
      if (sign === '\\') piece = escape(true); else at++;
      const isClass = /^\\[sSdDwW]$/.test(piece);
      if (isRange) {
        if (isClass) unknown('-' + piece);
        if (from > piece.at(-1)) broken();
        isRange = false;
        from = null;
      } else from = isClass ? null : piece.at(-1);
      text += sign === '-' ? '\\-' : piece;
    }
  }

  function repetition() {
    const match = /^(?:[*+?]|\{(\d+)(,(\d*))?\})\??/.exec(rule.slice(at));
    if (!match) return '';
    if (match[3] && Number(match[3]) < Number(match[1])) broken();
    if (Number(match[1] ?? 0) > 1000 || Number(match[3] ?? 0) > 1000) unknown(match[0]);
    at += match[0].length;
    if (/^(?:[*+?]|\{\d+(?:,\d*)?\})/.test(rule.slice(at))) broken();   // nothing left to repeat
    return match[0];
  }

  /** Alternatives up to the end or a closing bracket. */
  function alternatives(isGroup) {
    let text = '';
    while (at < rule.length) {
      const sign = rule[at];
      if (sign === ')') { if (isGroup) return text; broken(); }
      if (sign === '|') { text += sign; at++; continue; }
      let atom;
      let repeats = true;
      if (sign === '(') {
        const start = /^\((?:\?(?:[:=!])?)?/.exec(rule.slice(at))[0];
        if (start === '(?') unknown(rule.slice(at, at + 4));
        at += start.length;
        atom = start + alternatives(true);
        if (rule[at] !== ')') broken();
        at++;
        atom += ')';
        repeats = start === '(' || start === '(?:';
      } else if (sign === '[') atom = set();
      else if (sign === '\\') { atom = escape(false); repeats = atom !== '\\b'; }
      else if (sign === '^') { atom = sign; at++; repeats = false; }
      else if (sign === '$') { atom = '(?=\\n?(?![\\s\\S]))'; at++; repeats = false; }   // .NET: also before a last line break
      else if (sign === '.') { atom = '[^\\n]'; at++; }
      else if (/[*+?]/.test(sign) || /^\{\d+(?:,\d*)?\}/.test(rule.slice(at))) broken();
      else { atom = /[{}\]]/.test(sign) ? '\\' + sign : sign; at++; }
      const times = repetition();
      if (times && !repeats) unknown(rule.slice(0, at));
      text += atom + times;
    }
    if (isGroup) broken();
    return text;
  }

  try {
    out = alternatives(false);
    return { kind: 'usable', regex: new RegExp(out) };
  } catch (e) {
    return e.kind ? e : { kind: 'unknown', sign: rule };
  }
}
