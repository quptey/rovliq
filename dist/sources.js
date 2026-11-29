import { execFileSync } from "node:child_process";
import { closeSync, lstatSync, openSync, readdirSync, readFileSync, readlinkSync, readSync } from "node:fs";
import { join, relative, sep } from "node:path";
const WALK_SKIP = new Set(["node_modules", ".git", "dist", "build", "vendor", ".venv", "venv", "__pycache__", "target", ".next", "coverage"]);
const MAX_FILES = 200_000;
const MAX_DEPTH = 64;
/** Files larger than this are never read into memory. */
export const MAX_READ_BYTES = 4 * 1024 * 1024;
/**
 * Reads files from a directory on disk.
 * Symbolic links are listed (so a link cannot hide a config file) but never followed
 * while walking; their targets are resolved by the surface collector inside the root only.
 */
export class WorkTreeSource {
    root;
    label;
    constructor(root) {
        this.root = root;
        this.label = "working tree";
    }
    listFiles() {
        const out = [];
        const walk = (dir, depth) => {
            if (depth > MAX_DEPTH)
                return;
            let entries;
            try {
                entries = readdirSync(dir);
            }
            catch {
                return;
            }
            for (const name of entries) {
                if (out.length >= MAX_FILES)
                    return;
                const full = join(dir, name);
                let st;
                try {
                    st = lstatSync(full);
                }
                catch {
                    continue;
                }
                if (st.isSymbolicLink())
                    out.push(relative(this.root, full).split(sep).join("/"));
                else if (st.isDirectory()) {
                    if (!WALK_SKIP.has(name))
                        walk(full, depth + 1);
                }
                else if (st.isFile())
                    out.push(relative(this.root, full).split(sep).join("/"));
            }
        };
        walk(this.root, 0);
        return out;
    }
    info(path) {
        try {
            const full = join(this.root, path);
            const st = lstatSync(full);
            if (st.isSymbolicLink())
                return { symlinkTo: readlinkSync(full).split(sep).join("/") };
            return st.isFile() ? { size: st.size } : undefined;
        }
        catch {
            return undefined;
        }
    }
    read(path) {
        try {
            const full = join(this.root, path);
            const st = lstatSync(full);
            if (st.isSymbolicLink() || !st.isFile())
                return undefined;
            if (st.size > MAX_READ_BYTES)
                return readHead(full);
            return readFileSync(full, "utf8");
        }
        catch {
            return undefined;
        }
    }
}
function readHead(full) {
    const fd = openSync(full, "r");
    try {
        const buf = Buffer.alloc(64 * 1024);
        const n = readSync(fd, buf, 0, buf.length, 0);
        return buf.subarray(0, n).toString("utf8");
    }
    finally {
        closeSync(fd);
    }
}
/** Reads files from a git revision without checking it out. */
export class GitRefSource {
    repo;
    ref;
    label;
    entries;
    constructor(repo, ref, label) {
        this.repo = repo;
        this.ref = ref;
        this.label = label ?? ref;
        // Validate the ref early to give a clear error.
        git(repo, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
    }
    tree() {
        if (this.entries)
            return this.entries;
        const out = git(this.repo, ["ls-tree", "-r", "-l", "-z", "--full-tree", this.ref]);
        const m = new Map();
        for (const rec of out.split("\0")) {
            if (!rec)
                continue;
            const tab = rec.indexOf("\t");
            const [mode, type, oid, size] = rec.slice(0, tab).split(/\s+/);
            if (type !== "blob")
                continue; // submodules (commit) and trees are not files
            m.set(rec.slice(tab + 1), { mode, oid, size: Number(size) || 0 });
        }
        return (this.entries = m);
    }
    listFiles() {
        return [...this.tree().keys()];
    }
    info(path) {
        const e = this.tree().get(path);
        if (!e)
            return undefined;
        if (e.mode === "120000")
            return { symlinkTo: git(this.repo, ["cat-file", "blob", e.oid]) };
        return { size: e.size };
    }
    cache = new Map();
    /**
     * Loads many blobs with a single `git cat-file --batch` process instead of one process per file
     * (the difference is seconds on large monorepos, especially on Windows).
     */
    prefetch(paths) {
        const oids = [
            ...new Set(paths
                .map((p) => this.tree().get(p))
                .filter((e) => !!e && e.mode !== "120000" && e.size <= MAX_READ_BYTES && !this.cache.has(e.oid))
                .map((e) => e.oid)),
        ];
        if (!oids.length)
            return;
        let buf;
        try {
            buf = execFileSync("git", ["-c", "core.fsmonitor=false", "cat-file", "--batch"], {
                cwd: this.repo,
                input: oids.join("\n") + "\n",
                maxBuffer: 1024 * 1024 * 1024,
                timeout: 120_000,
                stdio: ["pipe", "pipe", "pipe"],
                env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0" },
            });
        }
        catch {
            return; // fall back to per-file reads
        }
        let pos = 0;
        while (pos < buf.length) {
            const nl = buf.indexOf(10, pos);
            if (nl < 0)
                break;
            const header = buf.subarray(pos, nl).toString("utf8").split(" ");
            pos = nl + 1;
            if (header[1] === "missing" || header.length < 3)
                continue;
            const size = Number(header[2]);
            this.cache.set(header[0], buf.subarray(pos, pos + size).toString("utf8"));
            pos += size + 1;
        }
    }
    read(path) {
        const e = this.tree().get(path);
        if (!e || e.mode === "120000")
            return undefined;
        if (e.size > MAX_READ_BYTES)
            return undefined;
        const hit = this.cache.get(e.oid);
        if (hit !== undefined)
            return hit;
        try {
            return git(this.repo, ["cat-file", "blob", e.oid]);
        }
        catch {
            return undefined;
        }
    }
}
export function git(cwd, args) {
    if (args.some((a) => a.startsWith("-") && a.includes("upload-pack")))
        throw new Error("refused git argument");
    // core.fsmonitor can name a program to run; never honour it from an untrusted checkout.
    return execFileSync("git", ["-c", "core.fsmonitor=false", ...args], {
        cwd,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        timeout: 120_000,
        stdio: ["ignore", "pipe", "pipe"],
        // Never let repository config or the environment run programs on our behalf.
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1", GIT_OPTIONAL_LOCKS: "0", GIT_EXTERNAL_DIFF: "", GIT_PAGER: "cat" },
    });
}
export function isSafeRef(ref) {
    // Disallow option injection and odd characters; allow typical ref syntax.
    return /^[A-Za-z0-9._\/~^@{}:-]+$/.test(ref) && !ref.startsWith("-") && !ref.includes("..") && ref.length < 256;
}
/**
 * The working tree as git sees it: tracked and untracked files, minus ignored ones
 * (so a developer's personal, git-ignored settings.local.json is not reported as part of a PR).
 */
export class GitWorkTreeSource extends WorkTreeSource {
    repoRoot;
    constructor(repoRoot) {
        super(repoRoot);
        this.repoRoot = repoRoot;
    }
    listFiles() {
        const out = git(this.repoRoot, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]);
        const seen = new Set();
        for (const p of out.split("\0")) {
            if (!p || seen.has(p))
                continue;
            // --cached lists files deleted from the working tree; skip those.
            if (this.info(p) === undefined)
                continue;
            seen.add(p);
        }
        return [...seen];
    }
}
