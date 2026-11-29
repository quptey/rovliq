import type { FileInfo, FileSource } from "./types.js";
/** Files larger than this are never read into memory. */
export declare const MAX_READ_BYTES: number;
/**
 * Reads files from a directory on disk.
 * Symbolic links are listed (so a link cannot hide a config file) but never followed
 * while walking; their targets are resolved by the surface collector inside the root only.
 */
export declare class WorkTreeSource implements FileSource {
    private readonly root;
    readonly label: string;
    constructor(root: string);
    listFiles(): string[];
    info(path: string): FileInfo | undefined;
    read(path: string): string | undefined;
}
/** Reads files from a git revision without checking it out. */
export declare class GitRefSource implements FileSource {
    private readonly repo;
    private readonly ref;
    readonly label: string;
    private entries?;
    constructor(repo: string, ref: string, label?: string);
    private tree;
    listFiles(): string[];
    info(path: string): FileInfo | undefined;
    private cache;
    /**
     * Loads many blobs with a single `git cat-file --batch` process instead of one process per file
     * (the difference is seconds on large monorepos, especially on Windows).
     */
    prefetch(paths: string[]): void;
    read(path: string): string | undefined;
}
export declare function git(cwd: string, args: string[]): string;
export declare function isSafeRef(ref: string): boolean;
/**
 * The working tree as git sees it: tracked and untracked files, minus ignored ones
 * (so a developer's personal, git-ignored settings.local.json is not reported as part of a PR).
 */
export declare class GitWorkTreeSource extends WorkTreeSource {
    private readonly repoRoot;
    constructor(repoRoot: string);
    listFiles(): string[];
}
