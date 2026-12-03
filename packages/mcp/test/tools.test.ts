import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { autopsyTool, driftTool, exhumeTool, explainTool } from '../src/tools.js';

const FIXTURE = resolve('../core/test/fixtures/simpleweather');

function corpse(): string {
  const dir = mkdtempSync(join(tmpdir(), 'necro-'));
  cpSync(FIXTURE, dir, { recursive: true });
  return dir;
}

describe('MCP tools on the simpleweather corpse', () => {
  it('autopsy names YQL as cause of death', async () => {
    const r = await autopsyTool({ target: FIXTURE });
    expect(r.isError).toBeFalsy();
    expect(r.content[0].text).toContain('Cause of death: Yahoo YQL');
    expect(JSON.parse(r.content[1].text).causeOfDeath.ruleId).toBe('dead-host:yql');
  });

  it('explain reports the plugin entry point and its cures', async () => {
    const r = await explainTool({ target: FIXTURE, file: 'jquery.simpleWeather.js' });
    const e = JSON.parse(r.content[1].text);
    expect(e.soulEntries[0].name).toBe('simpleWeather');
    expect(e.curePlan.map((p: { ruleId: string }) => p.ruleId)).toContain('dead-host:yql');
  });

  it('exhume writes the spec, then drift catches a broken contract', async () => {
    const dir = corpse();
    const ex = await exhumeTool({ target: dir });
    expect(ex.isError).toBeFalsy();
    expect(readFileSync(join(dir, '.kiro/specs/resurrection/tasks.md'), 'utf8')).toContain('- [ ] 1.');

    const second = await exhumeTool({ target: dir });
    expect(JSON.parse(second.content[1].text).written).toEqual([]);

    const before = JSON.parse((await driftTool({ target: dir })).content[1].text);
    expect(before.missing).toEqual([]);
    expect(before.status).toBe('relapsed'); // still calls YQL

    const plugin = join(dir, 'jquery.simpleWeather.js');
    writeFileSync(plugin, readFileSync(plugin, 'utf8').replace(/^\s*weather\.city = .*$/m, ''));
    const after = JSON.parse((await driftTool({ target: dir })).content[1].text);
    expect(after.missing).toContain('simpleWeather.payload.weather.city');
  });

  it('drift without a soul tells the agent to exhume first', async () => {
    const r = await driftTool({ target: FIXTURE });
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toContain('exhume');
  });
});

describe('Property 8 — invalid tool input never throws (Validates: 2.5, 2.6)', () => {
  it('returns isError for anything that is not a valid input', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.anything(),
          fc.record({ target: fc.oneof(fc.integer(), fc.constant(''), fc.constant(null)) }),
          fc.record({ target: fc.stringMatching(/^\/nope\/[a-z]{3,8}$/) }),
        ),
        async (input) => {
          for (const tool of [autopsyTool, exhumeTool, explainTool, driftTool]) {
            const r = await tool(input);
            expect(r.isError).toBe(true);
          }
        },
      ),
      { numRuns: 150 },
    );
  });
});
