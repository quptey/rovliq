// Cross-platform replacement for `chmod +x dist/cli.js` (npm runs scripts in cmd.exe on Windows).
import { chmodSync } from "node:fs";
for (const f of ["dist/cli.js", "dist/action.js"]) {
  try {
    chmodSync(f, 0o755);
  } catch {
    // Windows: permissions are not used.
  }
}
