/**
 * Task 4.3 — dedicated fixture test: the simpleweather repo's soul
 * must capture the full legacy public contract.
 *
 * Validates: Requirements 3.1, 3.2, 3.3
 */

import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { extractSoul } from '../src/soul/extract.js';
import { fromDisk } from '../src/repo/fromDisk.js';
import type { Soul, VirtualRepo } from '../src/types.js';

const SIMPLEWEATHER_DIR = join(__dirname, 'fixtures', 'simpleweather');

let repo: VirtualRepo;
let soul: Soul;

beforeAll(async () => {
  repo = await fromDisk(SIMPLEWEATHER_DIR);
  soul = extractSoul(repo);
});

describe('simpleweather soul: entry point (3.1)', () => {
  it('detects exactly one simpleWeather jquery-plugin entry', () => {
    const plugins = soul.entries.filter(
      (e) => e.kind === 'jquery-plugin' && e.name === 'simpleWeather'
    );
    expect(plugins).toHaveLength(1);
    expect(plugins[0].file).toBe('jquery.simpleWeather.js');
  });
});

describe('simpleweather soul: options (3.2)', () => {
  it('captures the option names with their default literals', () => {
    const entry = soul.entries.find(
      (e) => e.kind === 'jquery-plugin' && e.name === 'simpleWeather'
    )!;
    expect(entry.options).toEqual({
      location: '',
      woeid: '',
      unit: 'f',
      success: 'function',
      error: 'function',
    });
  });
});

describe('simpleweather soul: payload shapes (3.3)', () => {
  const EXPECTED_WEATHER_KEYS = [
    'alt.high',
    'alt.low',
    'alt.temp',
    'alt.unit',
    'city',
    'country',
    'forecast',
    'heatindex',
    'high',
    'humidity',
    'image',
    'link',
    'low',
    'pressure',
    'region',
    'rising',
    'sunrise',
    'sunset',
    'temp',
    'text',
    'thumbnail',
    'title',
    'units.distance',
    'units.pressure',
    'units.speed',
    'units.temp',
    'updated',
    'wind.chill',
    'wind.direction',
    'wind.speed',
  ];

  it('captures the weather payload object passed to the success callback', () => {
    const entry = soul.entries.find(
      (e) => e.kind === 'jquery-plugin' && e.name === 'simpleWeather'
    )!;
    const weather = entry.payloads.weather;
    expect(weather).toBeDefined();
    for (const key of EXPECTED_WEATHER_KEYS) {
      expect(weather).toContain(key);
    }
  });

  it('stores weather payload keys sorted without duplicates', () => {
    const entry = soul.entries.find(
      (e) => e.kind === 'jquery-plugin' && e.name === 'simpleWeather'
    )!;
    const weather = entry.payloads.weather!;
    expect(weather).toEqual([...new Set(weather)].sort());
  });
});

describe('simpleweather soul: DOM hints (3.4, sanity)', () => {
  it('dom.classes and dom.ids are sorted arrays', () => {
    expect(Array.isArray(soul.dom.classes)).toBe(true);
    expect(Array.isArray(soul.dom.ids)).toBe(true);
    if (soul.dom.classes.length > 0) {
      expect(soul.dom.classes).toEqual([...soul.dom.classes].sort());
      expect(new Set(soul.dom.classes).size).toBe(soul.dom.classes.length);
    }
    if (soul.dom.ids.length > 0) {
      expect(soul.dom.ids).toEqual([...soul.dom.ids].sort());
      expect(new Set(soul.dom.ids).size).toBe(soul.dom.ids.length);
    }
  });
});
