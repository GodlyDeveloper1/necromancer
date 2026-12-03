/**
 * Task 3.4 — fixture autopsy: the simpleweather repo must produce the
 * full expected diagnosis (rules, counts, cause of death, vitality,
 * epitaph), and the alive-esm repo must be perfectly healthy.
 *
 * Validates: Requirements 2.2, 2.3
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runAutopsy } from '../src/autopsy/runAutopsy.js';
import { fromDisk } from '../src/repo/fromDisk.js';
import type { VirtualRepo } from '../src/types.js';

const SIMPLEWEATHER_DIR = join(__dirname, 'fixtures', 'simpleweather');
const ALIVE_ESM_DIR = join(__dirname, 'fixtures', 'alive-esm');

/** Build a VirtualRepo from every file in a flat fixture directory. */
function fixtureRepo(dir: string, meta: VirtualRepo['meta']): VirtualRepo {
  const files = new Map<string, string>();
  for (const name of readdirSync(dir).sort()) {
    files.set(name, readFileSync(join(dir, name), 'utf8'));
  }
  return { files, meta };
}

const simpleWeather = fixtureRepo(SIMPLEWEATHER_DIR, {
  name: 'simpleWeather',
  firstCommit: '2013-05-01T00:00:00Z',
  lastCommit: '2019-01-03T00:00:00Z',
  warnings: [],
});

function findingsFor(ruleId: string) {
  return autopsy.findings.filter((f) => f.ruleId === ruleId);
}

const autopsy = runAutopsy(simpleWeather);

describe('simpleweather fixture autopsy (2.2, 2.3)', () => {
  it('detects the fatal rules with the expected finding counts', () => {
    const yql = findingsFor('dead-host:yql');
    expect(yql).toHaveLength(1);
    expect(yql[0].file).toBe('jquery.simpleWeather.js');
    expect(yql[0].line).toBe(24);

    const yimg = findingsFor('dead-host:yimg-weather');
    expect(yimg).toHaveLength(5);
    expect(yimg.map((f) => f.line)).toEqual([51, 86, 87, 106, 107]);
    expect(yimg.every((f) => f.file === 'jquery.simpleWeather.js')).toBe(true);

    const gulp3 = findingsFor('build:gulp3-array-deps');
    expect(gulp3).toHaveLength(2);
    expect(gulp3.map((f) => f.line)).toEqual([20, 34]);
    expect(gulp3.every((f) => f.file === 'gulpfile.js')).toBe(true);
  });

  it('detects the grave rules with the expected finding counts', () => {
    expect(findingsFor('build:bower')).toHaveLength(1);
    expect(findingsFor('build:bower')[0].file).toBe('bower.json');

    const http = findingsFor('insecure:http-script');
    expect(http).toHaveLength(4);
    expect(http.map((f) => f.line)).toEqual([53, 68, 74, 75]);
    expect(http.every((f) => f.file === 'index.html')).toBe(true);

    const jsonp = findingsFor('net:jsonp');
    expect(jsonp).toHaveLength(1);
    expect(jsonp[0].file).toBe('jquery.simpleWeather.js');
    expect(jsonp[0].line).toBe(24);

    const latest = findingsFor('deps:latest-pin');
    expect(latest).toHaveLength(8);
    expect(latest.every((f) => f.file === 'package.json')).toBe(true);

    const engine = findingsFor('deps:old-node-engine');
    expect(engine).toHaveLength(1);
    expect(engine[0].file).toBe('package.json');
  });

  it('detects deps:old-jquery on the CDN link and both manifests (3 findings)', () => {
    const jq = findingsFor('deps:old-jquery');
    expect(jq).toHaveLength(3);
    expect(jq.find((f) => f.file === 'index.html')?.line).toBe(74);
    expect(jq.find((f) => f.file === 'bower.json')?.line).toBe(12);
    expect(jq.find((f) => f.file === 'simpleweather.jquery.json')?.line).toBe(31);
  });

  it('produces exactly the expected severity counts (8 fatal, 15 grave, 3 haunting)', () => {
    expect(autopsy.counts).toEqual({ fatal: 8, grave: 15, haunting: 3 });
    expect(autopsy.findings).toHaveLength(26);
  });

  it('names dead-host:yql as the cause of death', () => {
    expect(autopsy.causeOfDeath).not.toBeNull();
    expect(autopsy.causeOfDeath?.ruleId).toBe('dead-host:yql');
    expect(autopsy.causeOfDeath?.diedOn).toBe('2019-01-03');
    // The 2019-01-03 tie is broken by rule table order: yql before yimg-weather.
    expect(autopsy.causeOfDeath?.file).toBe('jquery.simpleWeather.js');
    expect(autopsy.causeOfDeath?.line).toBe(24);
  });

  it('drains vitality to 0 (3 fatal + 5 grave + 1 haunting distinct rules, floored)', () => {
    expect(autopsy.vitality).toBe(0);
  });

  it('renders the epitaph with years and the package description', () => {
    expect(autopsy.epitaph.startsWith('Here lies simpleWeather. 2013–2019.')).toBe(true);
    expect(autopsy.epitaph).toContain('A simple jQuery plugin');
  });
});

describe('alive-esm fixture autopsy (2.2)', () => {
  it('has vitality 100, zero findings, and no cause of death', async () => {
    const repo = await fromDisk(ALIVE_ESM_DIR);
    const result = runAutopsy(repo);
    expect(result.vitality).toBe(100);
    expect(result.findings).toHaveLength(0);
    expect(result.causeOfDeath).toBeNull();
    expect(result.counts).toEqual({ fatal: 0, grave: 0, haunting: 0 });
  });
});
