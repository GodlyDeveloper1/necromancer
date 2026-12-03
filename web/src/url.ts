/** GitHub URL validation shared by the page and the API (Property 10). */

export const GITHUB_URL_RE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(\/tree\/[\w./-]+)?\/?$/;

export interface RepoRef {
  owner: string;
  repo: string;
  ref?: string;
  url: string;
}

/** Accepts exactly the URLs matching GITHUB_URL_RE; also accepts the `owner/repo` shorthand. */
export function parseGitHubUrl(input: string): RepoRef | null {
  let s = input.trim();
  if (/^[\w.-]+\/[\w.-]+$/.test(s)) s = `https://github.com/${s}`;
  if (!GITHUB_URL_RE.test(s)) return null;
  const m = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/tree\/([\w./-]+?))?\/?$/.exec(s);
  if (!m) return null;
  const [, owner, repo, ref] = m;
  return { owner, repo, ...(ref ? { ref } : {}), url: `https://github.com/${owner}/${repo}${ref ? `/tree/${ref}` : ''}` };
}
