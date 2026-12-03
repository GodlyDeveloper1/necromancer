import { describe, expect, it } from 'vitest';
import { findBlock, topLevelPairs } from './braceScanner.js';

// ---------------------------------------------------------------------------
// findBlock
// ---------------------------------------------------------------------------
describe('findBlock', () => {
  it('returns the matching brace positions for a simple block', () => {
    const src = 'var x = { a: 1 };';
    const open = src.indexOf('{');
    const block = findBlock(src, open);
    expect(block).not.toBeNull();
    expect(block!.start).toBe(open);
    expect(src[block!.end]).toBe('}');
    expect(src.slice(block!.start, block!.end + 1)).toBe('{ a: 1 }');
  });

  it('tracks nested braces', () => {
    const src = '{ a: { b: { c: 1 } }, d: 2 }';
    const block = findBlock(src, 0);
    expect(block).toEqual({ start: 0, end: src.length - 1 });
  });

  it('ignores braces inside double-quoted strings', () => {
    const src = 'before { s: "a { fake } b" } after';
    const open = src.indexOf('{');
    const block = findBlock(src, open);
    expect(block).not.toBeNull();
    expect(src.slice(open, block!.end + 1)).toBe('{ s: "a { fake } b" }');
  });

  it('ignores braces inside single-quoted strings', () => {
    const src = "{ s: 'a { fake } b' }";
    const block = findBlock(src, 0);
    expect(block).not.toBeNull();
    expect(block!.end).toBe(src.length - 1);
  });

  it('ignores braces inside line comments', () => {
    const src = '{ // } this is a comment\n a: 1 }';
    const block = findBlock(src, 0);
    expect(block).not.toBeNull();
    expect(block!.end).toBe(src.length - 1);
  });

  it('ignores braces inside block comments', () => {
    const src = '{ /* } */ a: 1 }';
    const block = findBlock(src, 0);
    expect(block).not.toBeNull();
    expect(block!.end).toBe(src.length - 1);
  });

  it('ignores braces inside template literals and substitutions', () => {
    // `a ${ { y: 1 } } b` — the inner {} is inside the substitution
    const src = 'x = { t: `a ${ { y: 1 } } b` }';
    const open = src.indexOf('{');
    const block = findBlock(src, open);
    expect(block).not.toBeNull();
    // should end at the last character
    expect(src[block!.end]).toBe('}');
    expect(src[block!.end + 1]).toBeUndefined();
  });

  it('returns null for an unclosed brace', () => {
    expect(findBlock('{ a: 1', 0)).toBeNull();
  });

  it('returns null when the character at openPos is not a brace', () => {
    expect(findBlock('no braces here', 0)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// topLevelPairs
// ---------------------------------------------------------------------------
describe('topLevelPairs', () => {
  it('extracts two pairs from a simple object', () => {
    const pairs = topLevelPairs(' a: 1, b: 2 ');
    expect(pairs).toEqual([
      { key: 'a', value: '1', rawValue: ' 1' },
      { key: 'b', value: '2', rawValue: ' 2 ' },
    ]);
  });

  it('does not descend into a nested object value', () => {
    const pairs = topLevelPairs(' a: { x: 1 }, b: 2 ');
    expect(pairs).toHaveLength(2);
    expect(pairs[0]).toEqual({
      key: 'a',
      value: '{ x: 1 }',
      rawValue: ' { x: 1 }',
    });
    expect(pairs[1].key).toBe('b');
    expect(pairs[1].value).toBe('2');
  });

  it('ignores braces and commas inside string values', () => {
    const pairs = topLevelPairs(' a: "hello {world}, ok", b: 2 ');
    expect(pairs).toHaveLength(2);
    expect(pairs[0].value).toBe('"hello {world}, ok"');
    expect(pairs[1].value).toBe('2');
  });

  it('records a function expression value whole, without descending', () => {
    const pairs = topLevelPairs(' success: function(w){}, b: 2 ');
    expect(pairs).toHaveLength(2);
    expect(pairs[0]).toEqual({
      key: 'success',
      value: 'function(w){}',
      rawValue: ' function(w){}',
    });
    expect(pairs[1].key).toBe('b');
  });

  it('skips line and block comments between pairs', () => {
    const pairs = topLevelPairs(
      ' a: 1, // trailing comment, with comma\n /* block, comment */ b: 2 '
    );
    expect(pairs.map((p) => p.key)).toEqual(['a', 'b']);
  });

  it('supports quoted keys and quoted string values', () => {
    const pairs = topLevelPairs(` 'unit': 'f', "woeid": '' `);
    expect(pairs).toHaveLength(2);
    expect(pairs[0].key).toBe('unit');
    expect(pairs[0].value).toBe("'f'");
    expect(pairs[1].key).toBe('woeid');
    expect(pairs[1].value).toBe("''");
  });

  it('handles a single pair without a trailing comma', () => {
    const pairs = topLevelPairs(' location: "Los Angeles"');
    expect(pairs).toHaveLength(1);
    expect(pairs[0].key).toBe('location');
    expect(pairs[0].value).toBe('"Los Angeles"');
  });

  it('handles arrays and function-calls in values', () => {
    const pairs = topLevelPairs(' deps: [1, 2], run: f(a, b), z: 0 ');
    expect(pairs).toHaveLength(3);
    expect(pairs[0].value).toBe('[1, 2]');
    expect(pairs[1].value).toBe('f(a, b)');
    expect(pairs[2].value).toBe('0');
  });
});
