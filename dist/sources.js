import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, lstatSync } from "node:fs";
import { join, relative, sep } from "node:path";
const WALK_SKIP = new Set(["node_modules", ".git", "dist", "build", "vendor", ".venv", "venv", "__pycache__", "target", ".next", "coverage"]);
const MAX_FILES = 200_000;
/** Reads files from a directory on disk (does not follow symlinks). */
export class WorkTreeSource {
    root;
    label;
    constructor(root) {
        this.root = root;
        this.label = "working tree";
    }
    listFiles() {
        const out = [];
        const walk = (dir) => {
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
                    continue;
                if (st.isDirectory()) {
                    if (!WALK_SKIP.has(name))
                        walk(full);
                }
                else if (st.isFile()) {
                    out.push(relative(this.root, full).split(sep).join("/"));
                }
            }
        };
        walk(this.root);
        return out;
    }
    read(path) {
        try {
            const full = join(this.root, path);
            if (!statSync(full).isFile())
                return undefined;
            return readFileSync(full, "utf8");
        }
        catch {
            return undefined;
        }
    }
}
/** Reads files from a git revision without checking it out. */
export class GitRefSource {
    repo;
    ref;
    label;
    constructor(repo, ref, label) {
        this.repo = repo;
        this.ref = ref;
        this.label = label ?? ref;
        // Validate the ref early to give a clear error.
        git(repo, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
    }
    listFiles() {
        const out = git(this.repo, ["ls-tree", "-r", "-z", "--name-only", this.ref]);
        return out.split("\0").filter(Boolean);
    }
    read(path) {
        try {
            return git(this.repo, ["show", `${this.ref}:${path}`]);
        }
        catch {
            return undefined;
        }
    }
}
export function git(cwd, args) {
    if (args.some((a) => a.startsWith("-") && a.includes("upload-pack")))
        throw new Error("refused git argument");
    return execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
    });
}
export function isSafeRef(ref) {
    // Disallow option injection and odd characters; allow typical ref syntax.
    return /^[A-Za-z0-9._\/~^@{}:-]+$/.test(ref) && !ref.startsWith("-");
}
