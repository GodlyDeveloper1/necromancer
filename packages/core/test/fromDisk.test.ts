import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fromDisk } from '../src/index.js';

let root: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'necro-disk-'));
  const w = async (rel: string, content: string | Buffer) =>
    writeFile(join(root, rel), content);

  await mkdir(join(root, 'src'), { recursive: true });
  await w('README.md', '# demo\nA demo repo.\n');
  await w('src/main.js', 'console.log("hi");\n');
  await w('src/app.css', '.a { color: red }\n');
  await w('.editorconfig', 'root = true\n');
  // Unknown extension, but text — admitted via NUL sniff.
  await w('notes.text', 'plain text content\n');
  // Unknown extension, contains a NUL byte — binary, excluded.
  await w('image.bin', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01, 0x02]));
  // Minified — excluded with a warning.
  await w('bundle.min.js', 'console.log(1);');
  await w('style.min.css', 'a{}');
  // Oversized text file (> 300 KB) — excluded.
  await w('big.log', 'x'.repeat(301 * 1024));
  // Nested inside a skipped directory — never read.
  await mkdir(join(root, 'node_modules', 'left-pad'), { recursive: true });
  await w('node_modules/left-pad/index.js', 'module.exports = 1;\n');
  await mkdir(join(root, 'sub/deep'), { recursive: true });
  await w('sub/deep/nested.json', '{"a":1}\n');
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('fromDisk', () => {
  it('includes text files with allowed extensions, dot-configs, and NUL-free unknowns', async () => {
    const repo = await fromDisk(root);
    expect(repo.files.get('README.md')).toBe('# demo\nA demo repo.\n');
    expect(repo.files.get('src/main.js')).toContain('console.log');
    expect(repo.files.get('src/app.css')).toContain('color: red');
    expect(repo.files.get('.editorconfig')).toContain('root = true');
    expect(repo.files.get('notes.text')).toBe('plain text content\n');
    expect(repo.files.get('sub/deep/nested.json')).toBe('{"a":1}\n');
  });

  it('excludes binaries, minified files, oversized files, and skipped directories', async () => {
    const repo = await fromDisk(root);
    const names = [...repo.files.keys()];
    expect(names).not.toContain('image.bin');
    expect(names).not.toContain('bundle.min.js');
    expect(names).not.toContain('style.min.css');
    expect(names).not.toContain('big.log');
    expect(names.some((n) => n.startsWith('node_modules/'))).toBe(false);
  });

  it('records deterministic warnings for minified and oversized files', async () => {
    const repo = await fromDisk(root);
    expect(repo.meta.warnings).toContain('skipped minified: bundle.min.js');
    expect(repo.meta.warnings).toContain('skipped minified: style.min.css');
    expect(repo.meta.warnings).toContain('skipped oversized: big.log');
  });

  it('uses the basename as repo name and relative forward-slash paths', async () => {
    const repo = await fromDisk(root);
    expect(repo.meta.name).toBe(root.slice(root.lastIndexOf('/') + 1));
    for (const key of repo.files.keys()) {
      expect(key).not.toMatch(/\\/) as never;
      expect(key.startsWith('/')).toBe(false);
    }
  });

  it('produces the same VirtualRepo (minus meta.warnings) on a second walk (determinism)', async () => {
    const a = await fromDisk(root);
    const b = await fromDisk(root);
    expect([...a.files.keys()]).toEqual([...b.files.keys()]);
    for (const [k, v] of a.files) expect(b.files.get(k)).toBe(v);
    expect(a.meta.warnings).toEqual(b.meta.warnings);
  });
});
