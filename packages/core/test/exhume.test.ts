import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  EXHUME_PATHS,
  designProperties,
  exhume,
  extractSoul,
  fromDisk,
  parseSoul,
  planWrites,
  renderDesign,
  runAutopsy,
} from '../src/index.js';

const FIXTURE = 'test/fixtures/simpleweather';

async function exhumeFixture() {
  const repo = await fromDisk(FIXTURE);
  const autopsy = runAutopsy(repo);
  const soul = extractSoul(repo);
  return { repo, autopsy, soul, files: exhume(autopsy, soul, [...repo.files.keys()]) };
}

describe('exhume (simpleweather)', () => {
  it('writes every Kiro file plus the death certificate and soul', async () => {
    const { files } = await exhumeFixture();
    expect([...files.keys()].sort()).toEqual(Object.values(EXHUME_PATHS).sort());
  });

  it('requirements cover the cause of death, the soul, platform and tests', async () => {
    const { files } = await exhumeFixture();
    const req = files.get(EXHUME_PATHS.requirements)!;
    expect(req).toContain('`dead-host:yql`');
    expect(req).toContain('Preserve the soul');
    expect(req).toContain("Runs on today's platform");
    expect(req).toMatch(/THE SYSTEM SHALL/);
  });

  it('tasks are Kiro checkboxes, every task cites requirements, cures follow the soul tests', async () => {
    const { files } = await exhumeFixture();
    const tasks = files.get(EXHUME_PATHS.tasks)!;
    const top = tasks.split('\n').filter((l) => /^- \[ \] \d+\. /.test(l));
    expect(top.length).toBeGreaterThan(5);
    expect(top[0]).toMatch(/test harness/);
    expect(top[1]).toMatch(/soul/);
    expect(top[2]).toMatch(/Cure `/);
    const blocks = tasks.split(/\n(?=- \[ \] \d+\. )/).filter((b) => b.startsWith('- [ ]'));
    for (const b of blocks) expect(b).toMatch(/_Requirements: [^_]+_/);
  });

  it('every design property becomes a property-test task', async () => {
    const { autopsy, soul, files } = await exhumeFixture();
    const props = designProperties(renderDesign(autopsy, soul));
    expect(props.length).toBeGreaterThan(0);
    const tasks = files.get(EXHUME_PATHS.tasks)!;
    for (const p of props) expect(tasks).toContain(`Property test ${p.id}:`);
  });

  it('soul steering is always included and the soul file parses back', async () => {
    const { soul, files } = await exhumeFixture();
    expect(files.get(EXHUME_PATHS.soulSteering)!.startsWith('---\ninclusion: always\n---')).toBe(true);
    expect(parseSoul(files.get(EXHUME_PATHS.soul)!)).toEqual(soul);
  });

  it('the drift hook is valid Kiro hook JSON using the MCP drift tool', async () => {
    const { files } = await exhumeFixture();
    const hook = JSON.parse(files.get(EXHUME_PATHS.hook)!);
    expect(hook.version).toBe('v1');
    expect(hook.hooks[0].trigger).toBe('FileSave');
    expect(hook.hooks[0].action.type).toBe('agent');
    expect(hook.hooks[0].action.prompt).toContain('`drift`');
  });

  it('matches the snapshot', async () => {
    const { files } = await exhumeFixture();
    expect(Object.fromEntries(files)).toMatchSnapshot();
  });

  it('an exhumed repo does not count its own spec files as findings', async () => {
    const { repo, files } = await exhumeFixture();
    const merged = { ...repo, files: new Map([...repo.files, ...files]) };
    expect(runAutopsy(merged).findings).toEqual(runAutopsy(repo).findings);
  });
});

describe('Property 1 — exhume is byte-identical across runs (Validates: 4.7)', () => {
  it('same autopsy + soul → same FileMap, for any subset of the fixture', async () => {
    const repo = await fromDisk(FIXTURE);
    const paths = [...repo.files.keys()].sort();
    await fc.assert(
      fc.asyncProperty(fc.subarray(paths, { minLength: 1 }), async (subset) => {
        const r = { meta: repo.meta, files: new Map(subset.map((p) => [p, repo.files.get(p)!])) };
        const a = exhume(runAutopsy(r), extractSoul(r), subset);
        const b = exhume(runAutopsy(r), extractSoul(r), [...subset].reverse());
        expect([...a.entries()]).toEqual([...b.entries()]);
      }),
      { numRuns: 60 },
    );
  });
});

describe('Property 6 — planWrites never overwrites without force (Validates: 4.6)', () => {
  const pathArb = fc.stringMatching(/^[a-z]{1,6}(\/[a-z]{1,6}){0,2}\.md$/);
  it('existing paths are skipped; with force everything is written', () => {
    fc.assert(
      fc.property(fc.uniqueArray(pathArb, { maxLength: 12 }), fc.array(pathArb, { maxLength: 12 }), (paths, existing) => {
        const map = new Map(paths.map((p) => [p, 'x']));
        const safe = planWrites(map, existing);
        for (const p of safe.write) expect(existing).not.toContain(p);
        expect([...safe.write, ...safe.skip].sort()).toEqual([...paths].sort());
        const forced = planWrites(map, existing, { force: true });
        expect(forced.write.sort()).toEqual([...paths].sort());
        expect(forced.skip).toEqual([]);
      }),
      { numRuns: 300 },
    );
  });
});
