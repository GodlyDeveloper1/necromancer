/**
 * Vercel Node function: POST /api/autopsy { url }  or  GET /api/autopsy?url=...
 * Returns { autopsy, soul, files } for a public GitHub repo.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import { exhume, extractSoul, fromGitHub, runAutopsy } from '../../packages/core/src/index.js';
import { parseGitHubUrl } from '../src/url.js';

type Req = IncomingMessage & { body?: unknown; query?: Record<string, string | string[]> };

const cache = new Map<string, { at: number; body: string }>();
const TTL = 60 * 60 * 1000;

function send(res: ServerResponse, status: number, body: unknown, cacheable = false): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (cacheable) res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function inputUrl(req: Req): string {
  const q = req.query?.url ?? req.query?.repo;
  if (typeof q === 'string') return q;
  const b = req.body;
  if (b && typeof b === 'object' && typeof (b as { url?: unknown }).url === 'string') return (b as { url: string }).url;
  if (typeof b === 'string') {
    try {
      const parsed = JSON.parse(b) as { url?: unknown };
      if (typeof parsed.url === 'string') return parsed.url;
    } catch {
      /* not JSON */
    }
  }
  return '';
}

export default async function handler(req: Req, res: ServerResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return send(res, 204, '');
  }
  const ref = parseGitHubUrl(inputUrl(req));
  if (!ref) return send(res, 400, { error: 'Nothing buried here. Paste a public https://github.com/<owner>/<repo> URL.' });

  const key = ref.url.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return send(res, 200, hit.body, true);

  try {
    const repo = await fromGitHub(ref.url);
    const autopsy = runAutopsy(repo);
    const soul = extractSoul(repo);
    const files = Object.fromEntries(exhume(autopsy, soul, [...repo.files.keys()]));
    const body = JSON.stringify({ repo: ref, autopsy, soul, files });
    cache.set(key, { at: Date.now(), body });
    return send(res, 200, body, true);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/limit/i.test(msg)) return send(res, 413, { error: `Too big to dig up: ${msg}` });
    if (/40[34]|not found|rate/i.test(msg)) return send(res, 404, { error: 'Nothing buried here (repo not found, private, or GitHub is rate-limiting). Try again in a minute.' });
    return send(res, 502, { error: `The crypt is busy: ${msg}` });
  }
}
