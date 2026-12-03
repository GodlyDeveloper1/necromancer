/**
 * fromGitHub(url) — the GitHub adapter for VirtualRepo.
 *
 * Downloads a public GitHub repo as a gzip tarball via codeload.github.com,
 * streams it in memory via tar, and builds a VirtualRepo without touching disk.
 *
 * Key design points:
 *  - Injectable `fetchImpl` for unit-testing (defaults to global `fetch`).
 *  - Fetches api.github.com/repos/<o>/<r> first to get the default_branch and
 *    repo metadata (stars, description, license, dates).
 *  - Enforces 25 MB total and 4,000 file limits before full extraction.
 *  - Applies the same text/minified/skip filters as fromDisk.
 */

import { entries as tarEntries } from 'tar';
import type { RepoMeta, VirtualRepo } from '../types.js';

// ──────────────────────────────────────────────────────────────────────────────
// Constants matching fromDisk conventions
// ──────────────────────────────────────────────────────────────────────────────

const SKIP_DIRS = new Set(['node_modules', 'bower_components', 'vendor', 'dist', '.git']);

const TEXT_EXTENSIONS = new Set([
  'js', 'mjs', 'cjs', 'ts', 'tsx', 'json',
  'html', 'htm', 'css', 'scss', 'less',
  'md', 'txt', 'xml', 'yml', 'yaml',
]);

const DOT_CONFIG_NAMES = new Set(['.jshintrc', '.editorconfig']);

const SIZE_CAP_BYTES = 300 * 1024;         // 300 KB per file
const BINARY_SNIFF_BYTES = 8 * 1024;       // NUL check on first 8 KB

const MAX_TARBALL_BYTES = 25 * 1024 * 1024; // 25 MB total
const MAX_FILE_COUNT = 4_000;               // 4,000 files

// ──────────────────────────────────────────────────────────────────────────────
// URL parsing
// ──────────────────────────────────────────────────────────────────────────────

export interface GitHubCoords {
  owner: string;
  repo: string;
  ref?: string;
}

/**
 * Parse a GitHub URL into { owner, repo, ref? }.
 *
 * Accepted shapes:
 *   https://github.com/<owner>/<repo>
 *   https://github.com/<owner>/<repo>.git
 *   https://github.com/<owner>/<repo>/tree/<ref>
 */
export function parseGitHubUrl(url: string): GitHubCoords {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Error(`fromGitHub: not a valid URL: ${url}`);
  }
  if (u.hostname !== 'github.com') {
    throw new Error(`fromGitHub: expected github.com, got ${u.hostname}`);
  }

  // pathname: /<owner>/<repo>[.git][/tree/<ref>[/...]]
  const parts = u.pathname.split('/').filter(Boolean);
  if (parts.length < 2) {
    throw new Error(`fromGitHub: URL must include <owner>/<repo>: ${url}`);
  }

  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/, '');

  let ref: string | undefined;
  if (parts[2] === 'tree' && parts.length >= 4) {
    // /tree/<ref> — could be multi-segment (branch names with /) but we join to ref
    ref = parts.slice(3).join('/');
  }

  if (!owner || !repo) {
    throw new Error(`fromGitHub: could not extract owner/repo from ${url}`);
  }

  return { owner, repo, ref };
}

// ──────────────────────────────────────────────────────────────────────────────
// File-admission helpers (mirror fromDisk)
// ──────────────────────────────────────────────────────────────────────────────

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return '';
  return name.slice(dot + 1).toLowerCase();
}

function isMinified(name: string): boolean {
  return /\.min\.(js|css)$/i.test(name);
}

function looksLikeTextBuffer(buf: Uint8Array): boolean {
  const slice = buf.subarray(0, BINARY_SNIFF_BYTES);
  for (let i = 0; i < slice.length; i++) {
    if (slice[i] === 0) return false;
  }
  return true;
}

// ──────────────────────────────────────────────────────────────────────────────
// GitHub API meta
// ──────────────────────────────────────────────────────────────────────────────

interface GhApiRepo {
  name: string;
  description?: string | null;
  stargazers_count?: number;
  default_branch?: string;
  created_at?: string;
  pushed_at?: string;
  license?: { spdx_id?: string; name?: string } | null;
}

async function fetchApiMeta(
  owner: string,
  repo: string,
  fetchImpl: typeof fetch,
): Promise<{ data: GhApiRepo | null; warning: string | null; defaultBranch: string | null }> {
  const apiUrl = `https://api.github.com/repos/${owner}/${repo}`;
  try {
    const res = await fetchImpl(apiUrl, {
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    });
    if (res.status === 403) {
      return { data: null, warning: `GitHub API rate-limited (403) for ${owner}/${repo}`, defaultBranch: null };
    }
    if (res.status === 404) {
      return { data: null, warning: `GitHub repo not found (404): ${owner}/${repo}`, defaultBranch: null };
    }
    if (!res.ok) {
      return { data: null, warning: `GitHub API returned ${res.status} for ${owner}/${repo}`, defaultBranch: null };
    }
    const data: GhApiRepo = await res.json() as GhApiRepo;
    return { data, warning: null, defaultBranch: data.default_branch ?? null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { data: null, warning: `GitHub API fetch failed: ${msg}`, defaultBranch: null };
  }
}

function buildMeta(
  owner: string,
  repo: string,
  coords: GitHubCoords,
  apiData: GhApiRepo | null,
  warnings: string[],
): RepoMeta {
  const meta: RepoMeta = {
    name: apiData?.name ?? repo,
    url: `https://github.com/${owner}/${repo}`,
    warnings,
  };
  if (apiData) {
    if (apiData.description) meta.description = apiData.description;
    if (typeof apiData.stargazers_count === 'number') meta.stars = apiData.stargazers_count;
    if (apiData.created_at) meta.firstCommit = apiData.created_at;
    if (apiData.pushed_at) meta.lastCommit = apiData.pushed_at;
    if (apiData.license) {
      const lic = apiData.license;
      meta.license = lic.spdx_id ?? lic.name ?? undefined;
    }
  }
  return meta;
}

// ──────────────────────────────────────────────────────────────────────────────
// Tarball streaming
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Stream a gzip tarball (as a web ReadableStream) through `tar` in memory.
 *
 * - Strips the top-level `<repo>-<ref>/` or `<owner>-<repo>-<hash>/` prefix.
 * - Enforces MAX_TARBALL_BYTES and MAX_FILE_COUNT before full extraction.
 * - Applies text/minified/skip filters.
 * - Returns the files map and any new warnings accumulated.
 */
async function streamTarball(
  tarStream: ReadableStream<Uint8Array>,
  warnings: string[],
): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  let totalBytes = 0;
  let fileCount = 0;
  let topPrefix: string | null = null;  // discovered from first directory entry

  for await (const entry of tarEntries(tarStream)) {
    const rawPath = entry.path as string;

    // Detect the top-level directory prefix: the archive's root directory
    // entry (a path of exactly one segment ending in '/'), or, failing
    // that, the first segment of the first file entry. GitHub tarballs wrap
    // everything in `<repo>-<ref>/`.
    const normalized = rawPath.replace(/^\.\//, '');
    if (topPrefix === null && normalized !== '' && normalized.endsWith('/') && !normalized.slice(0, -1).includes('/')) {
      topPrefix = normalized;
    }
    if (topPrefix === null && entry.type === 'File' && normalized.includes('/')) {
      topPrefix = normalized.slice(0, normalized.indexOf('/') + 1);
    }
    const relPath = topPrefix && normalized.startsWith(topPrefix)
      ? normalized.slice(topPrefix.length)
      : normalized;

    // Skip directory entries and the stripped root itself
    if (entry.type !== 'File' || relPath === '') continue;

    // Enforce limits BEFORE reading content (count entries as they stream).
    fileCount++;
    if (fileCount > MAX_FILE_COUNT) {
      throw new Error(
        `fromGitHub: tarball exceeds ${MAX_FILE_COUNT} files limit — aborting extraction`,
      );
    }
    const size = entry.size ?? 0;
    totalBytes += size;
    if (totalBytes > MAX_TARBALL_BYTES) {
      throw new Error(
        `fromGitHub: tarball exceeds ${MAX_TARBALL_BYTES / (1024 * 1024)} MB size limit — aborting extraction`,
      );
    }

    // Path skip list: any parent segment in SKIP_DIRS.
    const segments = relPath.split('/');
    const name = segments[segments.length - 1];
    if (segments.slice(0, -1).some((s) => SKIP_DIRS.has(s))) continue;

    // Minified files: excluded with a recorded warning.
    if (isMinified(name)) {
      warnings.push(`skipped minified: ${relPath}`);
      continue;
    }

    // Oversized files: excluded with a recorded warning (declared size, not read).
    if (size > SIZE_CAP_BYTES) {
      warnings.push(`skipped oversized: ${relPath}`);
      continue;
    }

    const admitted = await entry.bytes();

    // Text filter: extension allowlist, dot-configs, or NUL-free first 8 KB.
    const ext = extensionOf(name);
    const isText =
      TEXT_EXTENSIONS.has(ext) ||
      DOT_CONFIG_NAMES.has(name) ||
      looksLikeTextBuffer(admitted);
    if (!isText) continue;

    files.set(relPath, new TextDecoder('utf-8', { fatal: false }).decode(admitted));
  }

  return files;
}

// ──────────────────────────────────────────────────────────────────────────────
// Options type
// ──────────────────────────────────────────────────────────────────────────────

export interface FromGitHubOptions {
  /**
   * Override the fetch implementation — primarily for unit tests.
   * Defaults to the global `fetch`.
   */
  fetchImpl?: typeof fetch;
}

// ──────────────────────────────────────────────────────────────────────────────
// Main export
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Build a VirtualRepo from a public GitHub repository.
 *
 * @param url  GitHub URL in one of:
 *   - `https://github.com/<owner>/<repo>`
 *   - `https://github.com/<owner>/<repo>.git`
 *   - `https://github.com/<owner>/<repo>/tree/<ref>`
 * @param opts  Optional settings; `fetchImpl` defaults to global `fetch`.
 */
export async function fromGitHub(url: string, opts: FromGitHubOptions = {}): Promise<VirtualRepo> {
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  const coords = parseGitHubUrl(url);
  const { owner, repo } = coords;
  const warnings: string[] = [];

  // ── 1. Resolve the ref ────────────────────────────────────────────────────
  let ref = coords.ref;

  let apiData: GhApiRepo | null = null;

  if (!ref) {
    // Need default_branch from the API
    const { data, warning, defaultBranch } = await fetchApiMeta(owner, repo, fetchImpl);
    if (warning) warnings.push(warning);
    apiData = data;

    if (defaultBranch) {
      ref = defaultBranch;
    } else {
      // API unavailable — fall back to 'master'
      ref = 'master';
      warnings.push(`fromGitHub: could not determine default branch, falling back to "master"`);
    }
  } else {
    // Ref is already known from the URL — still fetch meta (best-effort)
    const { data, warning } = await fetchApiMeta(owner, repo, fetchImpl);
    if (warning) warnings.push(warning);
    apiData = data;
  }

  // ── 2. Build meta from API data ───────────────────────────────────────────
  const meta = buildMeta(owner, repo, coords, apiData, warnings);

  // ── 3. Download and stream the tarball ───────────────────────────────────
  const tarballUrlFor = (r: string) =>
    `https://codeload.github.com/${owner}/${repo}/tar.gz/${encodeURIComponent(r)}`;

  // Candidate refs in order. When the ref was explicit we only try it.
  // When we fell back to 'master' (API unavailable), also try 'main'.
  const candidateRefs = coords.ref ? [coords.ref] : (apiData?.default_branch ? [ref!] : [ref!, 'main']);

  let tarResponse: Response | null = null;
  let lastStatus = 0;
  for (const candidate of candidateRefs) {
    const url = tarballUrlFor(candidate);
    let res: Response;
    try {
      res = await fetchImpl(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`fromGitHub: failed to fetch tarball from ${url}: ${msg}`);
    }
    if (res.ok) {
      tarResponse = res;
      break;
    }
    lastStatus = res.status;
  }

  if (!tarResponse) {
    const refDesc = candidateRefs.join('" then "');
    throw new Error(
      `fromGitHub: tarball request failed with status ${lastStatus} (tried "${refDesc}")`,
    );
  }

  if (!tarResponse.body) {
    throw new Error(`fromGitHub: tarball response body is null for ${tarballUrlFor(candidateRefs[0])}`);
  }

  // ── 4. Stream through tar (in memory, no disk writes) ────────────────────
  const files = await streamTarball(tarResponse.body, meta.warnings);
  // keep reference alive until after usage (the response body was consumed)

  return { files, meta };
}
