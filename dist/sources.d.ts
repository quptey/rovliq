import type { FileSource } from "./types.js";
/** Reads files from a directory on disk (does not follow symlinks). */
export declare class WorkTreeSource implements FileSource {
    private readonly root;
    readonly label: string;
    constructor(root: string);
    listFiles(): string[];
    read(path: string): string | undefined;
}
/** Reads files from a git revision without checking it out. */
export declare class GitRefSource implements FileSource {
    private readonly repo;
    private readonly ref;
    readonly label: string;
    constructor(repo: string, ref: string, label?: string);
    listFiles(): string[];
    read(path: string): string | undefined;
}
export declare function git(cwd: string, args: string[]): string;
export declare function isSafeRef(ref: string): boolean;
