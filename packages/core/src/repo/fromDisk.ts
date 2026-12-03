/**
 * fromDisk(path) — the disk adapter for VirtualRepo.
 *
 * This is one of the only two places in the core that performs I/O
 * (the other being fromGitHub). Everything downstream is pure.
 */

import { execFile } from 'node:child_process';
import { open } from 'node:fs/promises';
import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';
import type { RepoMeta, VirtualRepo } from '../types.js';

const execFileAsync = promisify(execFile);

/** Directories never entered, per requirement 1.1. */
const SKIP_DIRS = new Set(['node_modules', 'bower_components', 'vendor', 'dist', '.git']);

/** Text extensions always admitted (case-insensitive). */
const TEXT_EXTENSIONS = new Set([
  'js', 'mjs', 'cjs', 'ts', 'tsx', 'json',
  'html', 'htm', 'css', 'scss', 'less',
  'md', 'txt', 'xml', 'yml', 'yaml',
]);

/** Dot-config filenames admitted even though they have no extension. */
const DOT_CONFIG_NAMES = new Set(['.jshintrc', '.editorconfig']);

/** Size cap: files larger than this are excluded. */
const SIZE_CAP_BYTES = 300 * 1024;

/** How much of an unknown file to read when sniffing for binary content. */
const BINARY_SNIFF_BYTES = 8 * 1024;

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return '';
  return name.slice(dot + 1).toLowerCase();
}

function isMinified(name: string): boolean {
  return /\.min\.(js|css)$/i.test(name);
}

/** A file is text if its first 8 KB contains no NUL byte. */
async function looksLikeText(absPath: string): Promise<boolean> {
  const handle = await open(absPath, 'r');
  try {
    const { buffer, bytesRead } = await handle.read(
      Buffer.alloc(BINARY_SNIFF_BYTES),
      0,
      BINARY_SNIFF_BYTES,
      0,
    );
    return !buffer.subarray(0, bytesRead).includes(0);
  } finally {
    await handle.close();
  }
}

async function admits(absPath: string, relPath: string): Promise<{ include: boolean; warning?: string }> {
  const name = relPath.slice(relPath.lastIndexOf('/') + 1);
  if (isMinified(name)) {
    return { include: false, warning: `skipped minified: ${relPath}` };
  }
  let size: number;
  try {
    size = (await stat(absPath)).size;
  } catch {
    return { include: false };
  }
  if (size > SIZE_CAP_BYTES) {
    return { include: false, warning: `skipped oversized: ${relPath}` };
  }
  const ext = extensionOf(name);
  if (TEXT_EXTENSIONS.has(ext) || DOT_CONFIG_NAMES.has(name)) {
    return { include: true };
  }
  if (!(await looksLikeText(absPath))) {
    return { include: false };
  }
  return { include: true };
}

/** Recursively collect files, deterministically (entries sorted per directory). */
async function walk(dir: string, relDir: string, files: Map<string, string>, warnings: string[]): Promise<void> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const abs = join(dir, entry.name);
    const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name) || /^(build|coverage|\.vite|\.next|\.vercel)$|-dist$/.test(entry.name)) continue;
      await walk(abs, rel, files, warnings);
    } else if (entry.isFile()) {
      const { include, warning } = await admits(abs, rel);
      if (warning) warnings.push(warning);
      if (!include) continue;
      try {
        files.set(rel, await readFile(abs, 'utf8'));
      } catch {
        // Unreadable file: skip silently.
      }
    }
  }
}

async function runGit(repoPath: string, args: string[]): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync('git', args, {
      cwd: repoPath,
      encoding: 'utf8',
      timeout: 10_000,
    });
    const trimmed = stdout.trim();
    return trimmed === '' ? undefined : trimmed;
  } catch {
    return undefined;
  }
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * Build a VirtualRepo from a local directory.
 *
 * Skips `node_modules`, `bower_components`, `vendor`, `dist`, `.git`;
 * skips `*.min.js` / `*.min.css` with a recorded warning; includes text
 * files under 300 KB (extension allowlist, dot-configs, or a NUL-free
 * first 8 KB). When the directory contains `.git`, commit dates and the
 * origin URL fill `meta` — the adapter's only I/O allowance besides the
 * file walk itself.
 */
export async function fromDisk(path: string): Promise<VirtualRepo> {
  const meta: RepoMeta = {
    name: basename(path),
    warnings: [],
  };
  const files = new Map<string, string>();

  if (await pathExists(join(path, '.git'))) {
    const url = await runGit(path, ['config', '--get', 'remote.origin.url']);
    if (url) {
      meta.url = url;
      // Prefer the project's real name over whatever the local folder is called.
      const m = /[/:]([\w.-]+?)(?:\.git)?\/?$/.exec(url);
      if (m) meta.name = m[1];
    }
    const last = await runGit(path, ['log', '--format=%cI', '-1']);
    // `--reverse -1` would return the newest commit (git limits before reversing),
    // so take the first line of the full reversed list instead.
    const first = (await runGit(path, ['log', '--format=%cI', '--reverse']))?.split('\n')[0];
    if (last) meta.lastCommit = last;
    if (first) meta.firstCommit = first;
  }

  await walk(path, '', files, meta.warnings);

  return { files, meta };
}
