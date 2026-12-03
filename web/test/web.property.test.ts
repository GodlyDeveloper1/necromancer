import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import JSZip from 'jszip';
import { GITHUB_URL_RE, parseGitHubUrl } from '../src/url';
import { buildZip } from '../src/zip';

describe('Property 10 — URL validation (Validates: 1.2)', () => {
  it('accepts a full URL iff it matches the spec regex', () => {
    const seg = fc.stringMatching(/^[\w.-]{1,12}$/);
    const urlish = fc.oneof(
      fc.tuple(seg, seg).map(([o, r]) => `https://github.com/${o}/${r}`),
      fc.tuple(seg, seg, seg).map(([o, r, t]) => `https://github.com/${o}/${r}/tree/${t}`),
      fc.string().map((s) => `https://github.com/${s}`),
      fc.string(),
    );
    fc.assert(
      fc.property(urlish, (s) => {
        if (!s.startsWith('https://')) return; // shorthand handled separately
        expect(parseGitHubUrl(s) !== null).toBe(GITHUB_URL_RE.test(s.trim()));
      }),
      { numRuns: 1000 },
    );
  });

  it('rejects other hosts and non-https', () => {
    for (const bad of ['http://github.com/a/b', 'https://gitlab.com/a/b', 'https://github.com/a', 'github.com/a/b/c', '']) {
      expect(parseGitHubUrl(bad)).toBeNull();
    }
    expect(parseGitHubUrl('monkeecreate/jquery.simpleWeather')?.url).toBe('https://github.com/monkeecreate/jquery.simpleWeather');
  });
});

describe('Property 9 — zip completeness (Validates: 3.5)', () => {
  it('the zip holds exactly the same paths with identical contents', async () => {
    const path = fc.stringMatching(/^[a-z]{1,6}(\/[a-z]{1,6}){0,3}\.(md|json)$/);
    await fc.assert(
      fc.asyncProperty(fc.dictionary(path, fc.string({ maxLength: 200 }), { maxKeys: 12 }), async (files) => {
        const zip = await JSZip.loadAsync(await buildZip(files));
        const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir).sort();
        expect(names).toEqual(Object.keys(files).sort());
        for (const n of names) expect(await zip.file(n)!.async('string')).toBe(files[n]);
      }),
      { numRuns: 80 },
    );
  });
});
