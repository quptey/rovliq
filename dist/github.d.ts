export interface CommentOptions {
    apiUrl: string;
    token: string;
    repo: string;
    pr: number;
    body: string;
    /** Login of the account that owns trustdiff comments (github-actions[bot] for GITHUB_TOKEN). */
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
export declare const MAX_COMMENT = 65000;
export declare function limitBody(body: string): string;
export declare function upsertComment(o: CommentOptions): Promise<CommentResult>;
