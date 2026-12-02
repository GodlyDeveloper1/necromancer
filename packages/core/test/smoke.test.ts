import { describe, expect, it } from 'vitest';
import { NECROMANCER_VERSION, packageName } from '../src/index.js';

describe('@necromancer/core scaffold', () => {
  it('exposes its package name and version', () => {
    expect(packageName()).toBe('@necromancer/core');
    expect(NECROMANCER_VERSION).toBe('0.1.0');
  });
});
