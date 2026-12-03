import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { create as tarCreate } from 'tar';
import { Readable } from 'node:stream';
import { fromGitHub, parseGitHubUrl } from '../src/index.js';

// ─── Helpers ────────────────────────────────────────────────────────────────

let scratchDir: string;

beforeAll(async () => {
  scratchDir = await mkdtemp(join(tmpdir(), 'necro-gh-'));
});

afterAll(async () => {
  await rm(scratchDir, { recursive: true, force: true });
});

/**
 * Build an in-memory gzip tarball from a { relativePath: content } record.
 * Every path is placed under the given top-level folder name, mirroring
 * GitHub codeload tarballs (`<repo>-<ref>/...`).
 */
async function makeTarball(
  topFolder: string,
  files: Record<string, string | Buffer>,
  opts: { noWrapper?: boolean } = {},
): Promise<Buffer> {
  const dir = await mkdtemp(join(scratchDir, 'tar-'));
  const root = join(dir, topFolder);
  for (const [rel, content] of Object.entries(files)) {
    const target = join(root, rel);
    await mkdir(join(target, '..'), { recursive: true });
    await writeFile(target, content);
  }
  const stream = await tarCreate(
    { gzip: true, cwd: dir, prefix: opts.noWrapper ? '' : undefined },
    [topFolder],
  );
  const chunks: Buffer[] = [];
  for await (const c of stream as unknown as AsyncIterable<Buffer>) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks);
}

const API_URL_RE = /^https:\/\/api\.github\.com\/repos\/([\w.-]+)\/([\w.-]+)$/;
const Codeload_URL_RE =
  /^https:\/\/codeload\.github\.com\/([\w.-]+)\/([\w.-]+)\/tar\.gz\/(.+)$/;

interface MockFetchOptions {
  apiStatus?: number;
  apiBody?: unknown;
  tarballStatus?: number;
}

/**
 * A mock fetch implementation — no network access. Responds to the GitHub
 * API URL and the codeload tarball URL, recording every requested URL.
 */
function makeMockFetch(tarball: Buffer, opts: MockFetchOptions = {}) {
  const requests: string[] = [];
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    const href = typeof url === 'string' ? url : url instanceof URL ? url.href : url.url;
    requests.push(href);

    const apiMatch = href.match(API_URL_RE);
    if (apiMatch) {
      const status = opts.apiStatus ?? 200;
      const body = opts.apiBody ?? {
        name: apiMatch[2],
        description: 'A dead plugin, for testing.',
        stargazers_count: 42,
        default_branch: 'main',
        created_at: '2013-05-01T00:00:00Z',
        pushed_at: '2019-01-03T00:00:00Z',
        license: { spdx_id: 'MIT', name: 'MIT License' },
      };
      return new Response(JSON.stringify(body), { status });
    }

    if (Codeload_URL_RE.test(href)) {
      const status = opts.tarballStatus ?? 200;
      if (status !== 200) return new Response('not found', { status });
      return new Response(new Uint8Array(tarball), { status: 200 });
    }

    return new Response('mock: unexpected URL', { status: 500 });
  }) as unknown as typeof fetch;

  return { fetchImpl, requests };
}

// ─── URL parsing ─────────────────────────────────────────────────────────────

describe('parseGitHubUrl', () => {
  it('parses owner/repo', () => {
    expect(parseGitHubUrl('https://github.com/monkeecreate/jquery.simpleWeather'))
      .toEqual({ owner: 'monkeecreate', repo: 'jquery.simpleWeather', ref: undefined });
  });

  it('parses owner/repo.git', () => {
    expect(parseGitHubUrl('https://github.com/monkeecreate/jquery.simpleWeather.git'))
      .toEqual({ owner: 'monkeecreate', repo: 'jquery.simpleWeather', ref: undefined });
  });

  it('parses owner/repo/tree/ref (incl. slashy branch names)', () => {
    expect(parseGitHubUrl('https://github.com/o/r/tree/v1.2.3'))
      .toEqual({ owner: 'o', repo: 'r', ref: 'v1.2.3' });
    expect(parseGitHubUrl('https://github.com/o/r/tree/feature/x'))
      .toEqual({ owner: 'o', repo: 'r', ref: 'feature/x' });
  });

  it('rejects non-github hosts and malformed URLs', () => {
    expect(() => parseGitHubUrl('https://gitlab.com/o/r')).toThrow(/github\.com/);
    expect(() => parseGitHubUrl('not a url')).toThrow();
    expect(() => parseGitHubUrl('https://github.com/onlyowner')).toThrow(/owner.*repo/i);
  });
});

// ─── fromGitHub (mocked fetch) ──────────────────────────────────────────────

describe('fromGitHub', () => {
  it('fetches the API first, uses default_branch, extracts, strips prefix, and fills meta', async () => {
    const tarball = await makeTarball('repo-main', {
      'README.md': '# demo\nA demo repo.\n',
      'src/main.js': 'console.log("hi");\n',
      'src/app.css': '.a { color: red }\n',
      '.editorconfig': 'root = true\n',
      'image.bin': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00]),
      'bundle.min.js': 'console.log(1);',
      'big.log': 'x'.repeat(301 * 1024),
      'node_modules/left-pad/index.js': 'module.exports = 1;\n',
    });
    const { fetchImpl, requests } = makeMockFetch(tarball);

    const repo = await fromGitHub('https://github.com/o/r', { fetchImpl });

    // API fetched before the tarball (design: API first).
    expect(requests[0]).toBe('https://api.github.com/repos/o/r');
    expect(requests[1]).toBe('https://codeload.github.com/o/r/tar.gz/main');

    // Prefix stripped; skip-list, binary, minified and oversized excluded.
    expect(repo.files.get('README.md')).toBe('# demo\nA demo repo.\n');
    expect(repo.files.get('src/main.js')).toContain('console.log');
    expect(repo.files.get('src/app.css')).toContain('color: red');
    expect(repo.files.get('.editorconfig')).toContain('root = true');
    const names = [...repo.files.keys()];
    expect(names).not.toContain('image.bin');
    expect(names).not.toContain('bundle.min.js');
    expect(names).not.toContain('big.log');
    expect(names.some((n) => n.startsWith('node_modules/'))).toBe(false);
    expect(names.some((n) => n.startsWith('repo-main/'))).toBe(false);

    // Warnings follow the fromDisk conventions.
    expect(repo.meta.warnings).toContain('skipped minified: bundle.min.js');
    expect(repo.meta.warnings).toContain('skipped oversized: big.log');

    // Meta from the API.
    expect(repo.meta.name).toBe('r');
    expect(repo.meta.url).toBe('https://github.com/o/r');
    expect(repo.meta.description).toBe('A dead plugin, for testing.');
    expect(repo.meta.stars).toBe(42);
    expect(repo.meta.license).toBe('MIT');
    expect(repo.meta.firstCommit).toBe('2013-05-01T00:00:00Z');
    expect(repo.meta.lastCommit).toBe('2019-01-03T00:00:00Z');
  });

  it('uses the explicit /tree/<ref> without consulting default_branch for the ref', async () => {
    const tarball = await makeTarball('repo-v1.0.0', {
      'package.json': '{"name":"r"}\n',
    });
    const { fetchImpl, requests } = makeMockFetch(tarball);

    const repo = await fromGitHub('https://github.com/o/r/tree/v1.0.0', { fetchImpl });
    expect(requests).toContain('https://codeload.github.com/o/r/tar.gz/v1.0.0');
    expect(repo.files.get('package.json')).toContain('r');
  });

  it('on API 403: continues with partial meta, a warning, and master/main tarball fallback', async () => {
    const tarball = await makeTarball('repo-master', { 'a.txt': 'A\n' });
    const { fetchImpl, requests } = makeMockFetch(tarball, { apiStatus: 403 });

    const repo = await fromGitHub('https://github.com/o/r', { fetchImpl });

    // API first, then master (fallback), tarball ok on the first candidate.
    expect(requests[0]).toBe('https://api.github.com/repos/o/r');
    expect(requests[1]).toBe('https://codeload.github.com/o/r/tar.gz/master');
    expect(repo.files.get('a.txt')).toBe('A\n');
    // Partial meta (no API fields), but never thrown.
    expect(repo.meta.stars).toBeUndefined();
    expect(repo.meta.warnings.some((w) => w.includes('403'))).toBe(true);
  });

  it('on API 404: continues with a warning and still extracts the tarball', async () => {
    const tarball = await makeTarball('repo-master', { 'a.txt': 'A\n' });
    const { fetchImpl } = makeMockFetch(tarball, { apiStatus: 404 });

    const repo = await fromGitHub('https://github.com/o/r', { fetchImpl });
    expect(repo.files.get('a.txt')).toBe('A\n');
    expect(repo.meta.warnings.some((w) => w.includes('404'))).toBe(true);
  });

  it('throws a clear error when the tarball cannot be fetched at all', async () => {
    const tarball = await makeTarball('repo-master', { 'a.txt': 'A\n' });
    const { fetchImpl } = makeMockFetch(tarball, { apiStatus: 403, tarballStatus: 404 });
    await expect(fromGitHub('https://github.com/o/r', { fetchImpl })).rejects.toThrow(
      /tarball request failed with status 404/,
    );
  });

  it('throws a clear error naming the 4,000-file limit before full extraction', async () => {
    const files: Record<string, string> = {};
    for (let i = 0; i < 4001; i++) files[`f${i}.txt`] = 'x';
    const tarball = await makeTarball('repo-main', files);
    const { fetchImpl } = makeMockFetch(tarball);

    await expect(fromGitHub('https://github.com/o/r', { fetchImpl })).rejects.toThrow(
      /4,?000 files limit/,
    );
  }, 30_000); // building a 4,001-file tarball is slow on older machines

  it('throws a clear error naming the 25 MB limit before full extraction', async () => {
    // 26 MB of incompressible-ish text declared as one entry (entry.size
    // is checked from the tar header, so the abort happens before reading).
    const tarball = await makeTarball('repo-main', {
      'huge.txt': Buffer.alloc(26 * 1024 * 1024, 0x78),
    });
    const { fetchImpl } = makeMockFetch(tarball);

    await expect(fromGitHub('https://github.com/o/r', { fetchImpl })).rejects.toThrow(
      /25 MB size limit/,
    );
  }, 30_000);

  it('is deterministic across two runs of the same mocked repo', async () => {
    const tarball = await makeTarball('repo-main', {
      'README.md': '# demo\n',
      'src/main.js': 'console.log(1);\n',
    });
    const a = await fromGitHub('https://github.com/o/r', {
      fetchImpl: makeMockFetch(tarball).fetchImpl,
    });
    const b = await fromGitHub('https://github.com/o/r', {
      fetchImpl: makeMockFetch(tarball).fetchImpl,
    });
    expect([...a.files.keys()]).toEqual([...b.files.keys()]);
    for (const [k, v] of a.files) expect(b.files.get(k)).toBe(v);
    expect(a.meta.warnings).toEqual(b.meta.warnings);
  });
});

// ─── Global-fetch stub (no fetchImpl arg) ───────────────────────────────────

describe('fromGitHub — vi.stubGlobal fetch (no fetchImpl argument)', () => {
  it('uses globalThis.fetch by default and succeeds with stubbed network', async () => {
    // Build a minimal tarball the same way the other tests do.
    const tarball = await makeTarball('stubtest-main', {
      'hello.md': '# hello\nworld\n',
    });

    const mockFn = (async (url: string | URL | Request, _init?: RequestInit) => {
      const href = typeof url === 'string' ? url : url instanceof URL ? url.href : (url as Request).url;
      if (API_URL_RE.test(href)) {
        return new Response(
          JSON.stringify({
            name: 'stubtest',
            description: 'stub desc',
            stargazers_count: 7,
            default_branch: 'main',
            created_at: '2020-01-01T00:00:00Z',
            pushed_at: '2021-06-01T00:00:00Z',
            license: { spdx_id: 'ISC', name: 'ISC License' },
          }),
          { status: 200 },
        );
      }
      if (Codeload_URL_RE.test(href)) {
        return new Response(new Uint8Array(tarball), { status: 200 });
      }
      return new Response('stub: unexpected URL', { status: 500 });
    }) as unknown as typeof fetch;

    vi.stubGlobal('fetch', mockFn);
    try {
      // No fetchImpl passed — must fall through to globalThis.fetch.
      const repo = await fromGitHub('https://github.com/stub/stubtest');
      expect(repo.files.get('hello.md')).toBe('# hello\nworld\n');
      expect(repo.meta.name).toBe('stubtest');
      expect(repo.meta.stars).toBe(7);
      expect(repo.meta.license).toBe('ISC');
      expect(repo.meta.firstCommit).toBe('2020-01-01T00:00:00Z');
      expect(repo.meta.lastCommit).toBe('2021-06-01T00:00:00Z');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
