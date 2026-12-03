/**
 * Brace-depth scanning utilities for lightweight JS source parsing.
 *
 * These helpers back the soul extractor's regex-and-brace-matching heuristics
 * (design: "no full parser, keeps the bundle tiny"). They respect string
 * literals (single, double, backtick), template substitutions and comments,
 * so braces appearing inside those regions never affect depth counting.
 */

/**
 * If a region (string literal, template literal or comment) starts at `i`,
 * return the index just past its end; otherwise return `i + 1`.
 */
function skipRegion(src: string, i: number): number {
  const ch = src[i];
  if (ch === "'" || ch === '"') {
    let j = i + 1;
    while (j < src.length) {
      if (src[j] === '\\') {
        j += 2;
        continue;
      }
      if (src[j] === ch) return j + 1;
      j++;
    }
    return j;
  }
  if (ch === '`') {
    let j = i + 1;
    while (j < src.length) {
      if (src[j] === '\\') {
        j += 2;
        continue;
      }
      if (src[j] === '`') return j + 1;
      if (src[j] === '$' && src[j + 1] === '{') {
        // Template substitution: skip a balanced brace region, which may
        // itself contain strings.
        let depth = 1;
        j += 2;
        while (j < src.length && depth > 0) {
          const c = src[j];
          if (c === '\\') {
            j += 2;
            continue;
          }
          if (c === "'" || c === '"' || c === '`') {
            j = skipRegion(src, j);
            continue;
          }
          if (c === '{') depth++;
          else if (c === '}') depth--;
          j++;
        }
        continue;
      }
      j++;
    }
    return j;
  }
  if (ch === '/' && src[i + 1] === '/') {
    const nl = src.indexOf('\n', i);
    return nl === -1 ? src.length : nl + 1;
  }
  if (ch === '/' && src[i + 1] === '*') {
    const end = src.indexOf('*/', i + 2);
    return end === -1 ? src.length : end + 2;
  }
  return i + 1;
}

function isRegionStart(src: string, i: number): boolean {
  const ch = src[i];
  return (
    ch === "'" ||
    ch === '"' ||
    ch === '`' ||
    (ch === '/' && (src[i + 1] === '/' || src[i + 1] === '*'))
  );
}

/**
 * Given `src[openPos] === '{'`, find the matching closing brace.
 * String literals, template literals and comments are respected; a brace
 * inside them does not change depth. Returns null when never closed.
 */
export function findBlock(
  src: string,
  openPos: number
): { start: number; end: number } | null {
  if (src[openPos] !== '{') return null;
  let depth = 0;
  let i = openPos;
  while (i < src.length) {
    const ch = src[i];
    if (isRegionStart(src, i)) {
      i = skipRegion(src, i);
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return { start: openPos, end: i };
    }
    i++;
  }
  return null;
}

export interface Pair {
  key: string;
  value: string;
  rawValue: string;
}

function unquote(s: string): string {
  const t = s.trim();
  if (t.length >= 2) {
    const a = t[0];
    const b = t[t.length - 1];
    if ((a === "'" && b === "'") || (a === '"' && b === '"')) {
      return t.slice(1, -1);
    }
  }
  return t;
}

/**
 * Extract top-level `key: value` pairs from the *inner content* of an object
 * literal (the text between the outer braces). Pairs nested inside inner
 * `{}`, `[]` or `()` regions are not descended into; the whole slice up to
 * the next top-level comma (or end of block) is the value.
 * `rawValue` is the untrimmed slice; `value` is trimmed.
 */
export function topLevelPairs(block: string): Pair[] {
  const pairs: Pair[] = [];
  const stack: string[] = [];
  let keyStart = -1;
  let keyEnd = -1;
  let colonSeen = false;
  let valueStart = -1;

  const atTop = () => stack.length === 0;

  const flush = (end: number) => {
    if (keyStart !== -1 && colonSeen && valueStart !== -1) {
      const key = unquote(block.slice(keyStart, keyEnd));
      if (key !== '') {
        const raw = block.slice(valueStart, end);
        pairs.push({ key, value: raw.trim(), rawValue: raw });
      }
    }
    keyStart = -1;
    keyEnd = -1;
    colonSeen = false;
    valueStart = -1;
  };

  let i = 0;
  const n = block.length;
  while (i < n) {
    const ch = block[i];

    // Skip strings/comments at any depth so their contents cannot
    // look like structure. At top level while reading a key, a quoted
    // string is the key itself; comments are never keys.
    if (isRegionStart(block, i)) {
      const j = skipRegion(block, i);
      const isComment = block[i] === '/';
      if (atTop() && !colonSeen && !isComment) {
        if (keyStart === -1) keyStart = i;
        keyEnd = j;
      }
      i = j;
      continue;
    }

    // Openers always enter the nested stack (top-level openers are part of
    // the current raw value, e.g. `a: { x: 1 }` or `fn: function(w){}`).
    if (ch === '{' || ch === '[' || ch === '(') {
      if (atTop() && colonSeen && valueStart === -1) valueStart = i;
      stack.push(ch);
      i++;
      continue;
    }
    const closer = ch === '}' ? '{' : ch === ']' ? '[' : ch === ')' ? '(' : '';
    if (closer && !atTop() && stack[stack.length - 1] === closer) {
      stack.pop();
      i++;
      continue;
    }

    if (atTop()) {
      if (!colonSeen) {
        if (ch === ':') {
          colonSeen = true;
          valueStart = i + 1; // raw value starts immediately after the colon
        } else if (ch === ',') {
          keyStart = keyEnd = -1;
        } else if (!/\s/.test(ch)) {
          if (keyStart === -1) keyStart = i;
          keyEnd = i + 1;
        }
        i++;
        continue;
      }
      // Reading a value at top level.
      if (ch === ',') {
        flush(i);
      }
      i++;
      continue;
    }

    i++;
  }
  if (keyStart !== -1 && colonSeen && valueStart !== -1) {
    const key = unquote(block.slice(keyStart, keyEnd));
    if (key !== '') {
      const raw = block.slice(valueStart, n);
      pairs.push({ key, value: raw.trim(), rawValue: raw });
    }
  }
  return pairs;
}
