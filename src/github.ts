/**
 * Minimal GitHub REST client for the Action's single, updatable PR comment.
 * Uses the global fetch (Node >= 18). Only the token passed in is used; it is never logged.
 */
import { COMMENT_MARKER, LEGACY_COMMENT_MARKERS } from "./report.js";

export interface CommentOptions {
  apiUrl: string;
  token: string;
  repo: string; // owner/name
  pr: number;
  body: string;
  /** Login of the account that owns ROVLIQ comments (github-actions[bot] for GITHUB_TOKEN). */
  author?: string;
  /** Do not create a new comment when there is nothing to say (an existing one is still updated). */
  skipIfNew?: boolean;
  fetchImpl?: typeof fetch;
}

export interface CommentResult {
  action: "created" | "updated" | "skipped" | "failed";
  id?: number;
  reason?: string;
}

/** GitHub rejects comment bodies over 65,536 characters. */
export const MAX_COMMENT = 65_000;

interface ApiComment {
  id: number;
  body?: string;
  user?: { login?: string; type?: string };
}

export function limitBody(body: string): string {
  if (body.length <= MAX_COMMENT) return body;
  const note = "\n\n_Report truncated to fit GitHub's comment size limit. See the job summary or the SARIF/JSON artifacts for all findings._\n";
  let cut = body.slice(0, MAX_COMMENT - note.length);
  // Do not leave an unclosed <details> block.
  if ((cut.match(/<details>/g) ?? []).length > (cut.match(/<\/details>/g) ?? []).length) cut += "\n\n</details>";
  return cut + note;
}

export async function upsertComment(o: CommentOptions): Promise<CommentResult> {
  const f = o.fetchImpl ?? fetch;
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(o.repo)) return { action: "failed", reason: `invalid repository "${o.repo}"` };
  if (!Number.isInteger(o.pr) || o.pr <= 0) return { action: "failed", reason: `invalid pull request number "${o.pr}"` };
  const base = o.apiUrl.replace(/\/+$/, "");
  const headers = {
    authorization: `Bearer ${o.token}`,
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "content-type": "application/json",
    "user-agent": "rovliq-action",
  };
  const author = o.author ?? "github-actions[bot]";

  let existing: ApiComment | undefined;
  let url: string | undefined = `${base}/repos/${o.repo}/issues/${o.pr}/comments?per_page=100`;
  for (let page = 0; url && page < 50; page++) {
    const res: Response = await f(url, { headers });
    if (!res.ok) return { action: "failed", reason: explain(res.status, "list comments") };
    const list = (await res.json()) as ApiComment[];
    for (const c of list) {
      // Only our own comments: a contributor cannot plant a fake report for us to edit.
      if ([COMMENT_MARKER, ...LEGACY_COMMENT_MARKERS].some((m) => c.body?.startsWith(m)) && c.user?.login === author) existing = c;
    }
    url = nextLink(res.headers.get("link"));
  }

  const body = JSON.stringify({ body: limitBody(o.body) });
  if (existing) {
    if (existing.body === limitBody(o.body)) return { action: "skipped", id: existing.id, reason: "comment already up to date" };
    const res = await f(`${base}/repos/${o.repo}/issues/comments/${existing.id}`, { method: "PATCH", headers, body });
    if (!res.ok) return { action: "failed", reason: explain(res.status, "update comment") };
    return { action: "updated", id: existing.id };
  }
  if (o.skipIfNew) return { action: "skipped", reason: "no agent configuration changes and no previous ROVLIQ comment" };
  const res = await f(`${base}/repos/${o.repo}/issues/${o.pr}/comments`, { method: "POST", headers, body });
  if (!res.ok) return { action: "failed", reason: explain(res.status, "create comment") };
  const created = (await res.json()) as ApiComment;
  return { action: "created", id: created.id };
}

function nextLink(link: string | null): string | undefined {
  if (!link) return undefined;
  const m = /<([^>]+)>;\s*rel="next"/.exec(link);
  return m?.[1];
}

function explain(status: number, what: string): string {
  if (status === 401) return `${what}: HTTP 401, the token is invalid or expired`;
  if (status === 403 || status === 404)
    return `${what}: HTTP ${status}, the token cannot write PR comments. Add "permissions: pull-requests: write" to the workflow. Pull requests from forks get a read-only token by design; the report is in the job summary instead.`;
  if (status === 422) return `${what}: HTTP 422, GitHub rejected the comment body`;
  return `${what}: HTTP ${status}`;
}
