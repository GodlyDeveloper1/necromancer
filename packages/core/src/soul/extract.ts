/**
 * Soul extraction — Requirements 3.1–3.4.
 *
 * Regex-and-brace-matching heuristics (no full parser, per the design):
 *  - entry points: jQuery plugins ($.extend({ name: function), $.fn.x =,
 *    module.exports, ES export, window globals)
 *  - options: default object literals inside the entry body
 *  - payloads: objects with >= 5 distinct top-level property assignments
 *    that are passed as a direct call argument (one level of nested keys)
 *  - DOM hints: class/id selectors referenced from the project's own JS
 *
 * Everything is deterministic: no clock, no randomness, sorted output.
 */

import type { Soul, SoulEntry, VirtualRepo } from '../types.js';
import { findBlock, topLevelPairs } from './braceScanner.js';

/* ------------------------------------------------------------------ */
/* File selection                                                      */
/* ------------------------------------------------------------------ */

const SCAN_RE = /\.(js|mjs|cjs|ts|tsx|html|htm)$/i;
const DOM_RE = /\.(js|mjs|cjs|ts|tsx)$/i;

/* ------------------------------------------------------------------ */
/* Literal serialisation (3.2 values are strings)                     */
/* ------------------------------------------------------------------ */

/** Serialise a raw JS literal to the string form stored in the soul. */
export function serialiseLiteral(raw: string): string {
  const v = raw.trim();
  const str = /^(['"])((?:\\.|[\s\S])*?)\1$/.exec(v);
  if (str) {
    return str[2].replace(/\\(['"\\nrt])/g, (_all, ch: string) => {
      switch (ch) {
        case 'n': return '\n';
        case 'r': return '\r';
        case 't': return '\t';
        default: return ch;
      }
    });
  }
  if (/^-?\d+(?:\.\d+)?$/.test(v)) return v;
  if (v === 'true' || v === 'false' || v === 'null' || v === 'undefined') return v;
  if (/^function[\s(]/.test(v)) return 'function';
  if (/^[\w$]*\s*=>/.test(v) || /^\([\s\S]*?\)\s*=>/.test(v)) return 'function';
  // Identifiers, arrays, expressions: keep the trimmed text (truncated).
  return v.slice(0, 160);
}

function sortObject(obj: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of Object.keys(obj).sort()) out[k] = obj[k];
  return out;
}

/* ------------------------------------------------------------------ */
/* Entry bodies                                                        */
/* ------------------------------------------------------------------ */

interface RawEntry {
  kind: SoulEntry['kind'];
  name: string;
  file: string;
  body: string;
}

/**
 * Given an index at/after a `function` keyword, find the parameter list,
 * then the function body block; return its inner text (fallback: rest).
 */
function functionBodyFrom(src: string, from: number): string {
  const open = src.indexOf('(', from);
  if (open === -1) return src.slice(from);
  let depth = 0;
  let i = open;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) break;
    }
    i++;
  }
  const brace = src.indexOf('{', i);
  if (brace === -1) return src.slice(from);
  const block = findBlock(src, brace);
  return block ? src.slice(block.start, block.end + 1) : src.slice(from);
}

const PLUGIN_WRAPPER_RE =
  /\(\s*function\s*\(\s*\$\s*\)|\$\s*\(\s*(?:jQuery|\$)\s*\)/;
const PLUGIN_EXTEND_RE = /\$\s*\.\s*extend\s*\(\s*\{\s*(\w+)\s*:\s*function\s*\(/g;
const JQUERY_FN_RE = /\$\s*\.\s*fn\s*\.\s*(\w+)\s*=/g;
const CJS_RE = /module\s*\.\s*exports\s*=\s*([A-Za-z_$][\w$]*)?/g;
const ESM_RE = /^export\s+(?:async\s+)?function\s+(\w+)|^export\s+const\s+(\w+)|^export\s+default\s+(?:async\s+)?function\s*(\w*)/gm;
const GLOBAL_RE = /\bwindow\s*\.\s*(\w+)\s*=/g;

function findEntries(file: string, src: string): RawEntry[] {
  const entries: RawEntry[] = [];

  if (PLUGIN_WRAPPER_RE.test(src)) {
    let m: RegExpExecArray | null;
    PLUGIN_EXTEND_RE.lastIndex = 0;
    while ((m = PLUGIN_EXTEND_RE.exec(src)) !== null) {
      entries.push({
        kind: 'jquery-plugin',
        name: m[1],
        file,
        body: functionBodyFrom(src, m.index + m[0].length - 1),
      });
    }
  }

  let m: RegExpExecArray | null;
  JQUERY_FN_RE.lastIndex = 0;
  while ((m = JQUERY_FN_RE.exec(src)) !== null) {
    entries.push({
      kind: 'jquery-fn',
      name: m[1],
      file,
      body: functionBodyFrom(src, m.index + m[0].length),
    });
  }

  CJS_RE.lastIndex = 0;
  const cjsNames = new Set<string>();
  while ((m = CJS_RE.exec(src)) !== null) {
    const name = m[1] ?? 'module.exports';
    if (cjsNames.has(name)) continue;
    cjsNames.add(name);
    entries.push({ kind: 'cjs', name, file, body: src });
  }

  ESM_RE.lastIndex = 0;
  while ((m = ESM_RE.exec(src)) !== null) {
    const name = m[1] ?? m[2] ?? m[3] ?? 'default';
    entries.push({ kind: 'esm', name: name || 'default', file, body: src });
  }

  GLOBAL_RE.lastIndex = 0;
  while ((m = GLOBAL_RE.exec(src)) !== null) {
    entries.push({ kind: 'global', name: m[1], file, body: src });
  }

  return entries;
}



/* ------------------------------------------------------------------ */
/* Options (3.2)                                                       */
/* ------------------------------------------------------------------ */

const DEFAULTS_RE = /(?:\$|jQuery)\s*\.\s*extend\s*\(\s*\{|Object\s*\.\s*assign\s*\(\s*\{/;

function extractOptions(body: string): Record<string, string> {
  const m = DEFAULTS_RE.exec(body);
  if (!m) return {};
  const open = m.index + m[0].length - 1;
  const block = findBlock(body, open);
  if (!block) return {};
  const inner = body.slice(block.start + 1, block.end);
  const out: Record<string, string> = {};
  for (const pair of topLevelPairs(inner)) {
    out[pair.key] = serialiseLiteral(pair.rawValue);
  }
  return sortObject(out);
}

/* ------------------------------------------------------------------ */
/* Payloads (3.3)                                                      */
/* ------------------------------------------------------------------ */

const ASSIGN2_RE = /(\w+)\.(\w+)\s*=/g;
const ASSIGN3_RE = /(\w+)\.(\w+)\.(\w+)\s*=/g;

function notComparator(src: string, end: number): boolean {
  return src[end] !== '=';
}

function isCallArgument(body: string, name: string): boolean {
  const re = new RegExp(`\\(\\s*${name}\\s*[,)]`);
  return re.test(body);
}

function extractPayloads(body: string, mode: 'callback' | 'returned' = 'callback'): Record<string, string[]> {
  const keys = new Map<string, Set<string>>();
  const topProps = new Map<string, Set<string>>();

  /**
   * Record a key for `obj`. `isTop` marks a top-level property assignment
   * (counts towards the >= 5 qualification); `emit` controls whether the key
   * itself appears in the payload list (top-level keys of object-literal
   * assignments are counted but represented only by their nested keys).
   */
  const add = (obj: string, key: string, isTop: boolean, emit: boolean) => {
    if (emit) {
      if (!keys.has(obj)) keys.set(obj, new Set());
      keys.get(obj)!.add(key);
    }
    if (isTop) {
      if (!topProps.has(obj)) topProps.set(obj, new Set());
      topProps.get(obj)!.add(key);
    }
  };

  let m: RegExpExecArray | null;

  ASSIGN2_RE.lastIndex = 0;
  while ((m = ASSIGN2_RE.exec(body)) !== null) {
    const end = m.index + m[0].length;
    if (!notComparator(body, end)) continue;
    const [, obj, prop] = m;
    // Every dotted assignment counts towards the >= 5 top-level props.
    add(obj, prop, true, false);
    let i = end;
    while (i < body.length && /\s/.test(body[i])) i++;
    if (body[i] === '{') {
      const block = findBlock(body, i);
      if (block) {
        // Object literal: only the nested one-level keys are recorded
        // (e.g. weather.units = { temp, ... } -> units.temp, no bare units).
        const inner = body.slice(block.start + 1, block.end);
        for (const pair of topLevelPairs(inner)) add(obj, `${prop}.${pair.key}`, false, true);
      } else {
        add(obj, prop, true, true);
      }
    } else {
      // Non-object RHS (literal, array, expression): the bare key is the
      // contract (e.g. weather.forecast = []).
      add(obj, prop, true, true);
    }
  }

  ASSIGN3_RE.lastIndex = 0;
  while ((m = ASSIGN3_RE.exec(body)) !== null) {
    if (!notComparator(body, m.index + m[0].length)) continue;
    const [, obj, p2, p3] = m;
    add(obj, `${p2}.${p3}`, false, true);
  }

  const out: Record<string, string[]> = {};
  for (const [obj, set] of keys) {
    const top = topProps.get(obj) ?? new Set<string>();
    if (top.size < 5) continue;
    if (mode === 'callback' ? !isCallArgument(body, obj) : !new RegExp(`\\breturn\\s+${obj}\\s*;`).test(body)) continue;
    out[obj] = [...set].sort();
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* DOM hints (3.4)                                                     */
/* ------------------------------------------------------------------ */

const SELECTOR_RES: RegExp[] = [
  /\$\(\s*(['"])((?:(?!\1)[\s\S])*)\1/g,
  /querySelector(?:All)?\s*\(\s*(['"])((?:(?!\1)[\s\S])*)\1/g,
];
const CLASS_METHOD_RE = /(?:add|remove|toggle|has)Class\s*\(\s*(['"])((?:(?!\1)[\s\S])*)\1/g;

function collectSelectors(src: string): { classes: Set<string>; ids: Set<string> } {
  const classes = new Set<string>();
  const ids = new Set<string>();
  for (const re of SELECTOR_RES) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src)) !== null) {
      const selector = m[2];
      for (const token of selector.split(/[\s,>+~]+/)) {
        for (const id of token.match(/#([\w-]+)/g) ?? []) ids.add(id.slice(1));
        for (const cls of token.match(/\.([\w-]+)/g) ?? []) classes.add(cls.slice(1));
      }
    }
  }
  // class-list methods take bare class names, no leading dot.
  CLASS_METHOD_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = CLASS_METHOD_RE.exec(src)) !== null) {
    for (const cls of m[2].split(/[\s,]+/)) {
      if (cls) classes.add(cls.replace(/^\./, ''));
    }
  }
  return { classes, ids };
}

/* ------------------------------------------------------------------ */
/* extractSoul                                                          */
/* ------------------------------------------------------------------ */

/**
 * Extract the legacy public contract (soul) of a VirtualRepo.
 * Pure, synchronous, deterministic.
 */
/**
 * Payloads built inside the entry, plus payloads built by a same-file helper
 * whose result is passed straight to a callback, e.g.
 * `options.success(buildWeather(data))` with `function buildWeather(...) { ...; return weather; }`.
 * Refactoring the payload into a helper is therefore not drift.
 */
function payloadsWithHelpers(body: string, fileSrc: string): Record<string, string[]> {
  const out = extractPayloads(body);
  const helperCall = /\.\w+\(\s*(\w+)\(/g;
  let m: RegExpExecArray | null;
  const helpers = new Set<string>();
  while ((m = helperCall.exec(body)) !== null) helpers.add(m[1]);
  for (const name of [...helpers].sort()) {
    const decl = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{`).exec(fileSrc);
    if (!decl) continue;
    const block = findBlock(fileSrc, decl.index + decl[0].length - 1);
    if (!block) continue;
    const found = extractPayloads(fileSrc.slice(block.start + 1, block.end), 'returned');
    for (const [obj, keys] of Object.entries(found)) {
      out[obj] = [...new Set([...(out[obj] ?? []), ...keys])].sort();
    }
  }
  return out;
}

export function extractSoul(repo: VirtualRepo): Soul {
  const rawEntries: RawEntry[] = [];
  const classes = new Set<string>();
  const ids = new Set<string>();

  // Tests and fixtures are not part of the public contract.
  const isTestPath = (p: string) => /(^|\/)(test|tests|__tests__|spec|fixtures)\//.test(p) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(p);
  const files = [...repo.files.keys()].filter((p) => SCAN_RE.test(p) && !isTestPath(p)).sort();

  for (const file of files) {
    const src = repo.files.get(file)!;
    rawEntries.push(...findEntries(file, src));
    if (DOM_RE.test(file)) {
      const dom = collectSelectors(src);
      for (const c of dom.classes) classes.add(c);
      for (const i of dom.ids) ids.add(i);
    }
  }

  // Dedupe by (kind, name): first file in sorted order wins.
  const seen = new Set<string>();
  const entries: SoulEntry[] = [];
  for (const e of rawEntries) {
    const dedupeKey = `${e.kind}\u0000${e.name}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    entries.push({
      kind: e.kind,
      name: e.name,
      file: e.file,
      options: extractOptions(e.body),
      payloads: payloadsWithHelpers(e.body, repo.files.get(e.file) ?? ''),
    });
  }

  entries.sort(
    (a, b) =>
      a.kind.localeCompare(b.kind) ||
      a.name.localeCompare(b.name) ||
      a.file.localeCompare(b.file)
  );

  return {
    version: 1,
    entries,
    dom: {
      classes: [...classes].sort(),
      ids: [...ids].sort(),
    },
  };
}
