/**
 * On Windows, run a quick Cargo build to detect "Application Control policy"
 * (error 4551). If detected, print one clear message so you don't see many
 * crate-by-crate errors. Exit with 1 so the caller can stop.
 * If not Windows or build succeeds or fails for another reason, exit with
 * the same code Cargo returned (so real errors still show).
 */
const { spawnSync } = require("child_process");
const path = require("path");
const isWindows = process.platform === "win32";

if (!isWindows) {
  process.exit(0);
}

const projectRoot = path.resolve(__dirname, "..");
const manifestPath = path.join(projectRoot, "src-tauri", "Cargo.toml");

const result = spawnSync(
  "cargo",
  ["build", "--manifest-path", manifestPath, "--no-default-features"],
  {
    cwd: projectRoot,
    encoding: "utf-8",
    stdio: ["inherit", "pipe", "pipe"],
  }
);

const combined = (result.stderr || "") + (result.stdout || "");
const exitCode = result.status != null ? result.status : 1;
const is4551 = exitCode !== 0 && (combined.includes("4551") || combined.includes("Application Control policy"));

if (is4551) {
  console.error(`
---------------------------------------------------------------------
  Windows has blocked this build (Application Control / error 4551).
  Every Rust crate with a build script will fail the same way.
---------------------------------------------------------------------

  To build with ZERO errors, use ONE of these:

  1) BUILD IN THE CLOUD (recommended, no Windows changes):
     - Push this project to GitHub.
     - Actions → "Build Windows" → Run workflow.
     - Download the installer from Artifacts when the run finishes.
     See: src-tauri/WINDOWS_BUILD_FIX.md

  2) TURN OFF SMART APP CONTROL (one-time, then local build works):
     - Settings → Privacy & security → Windows Security
     → App & browser control → Smart App Control settings → Off
     Then run: npm run tauri:build  or  yarn run tauri:dev

  3) BUILD FROM ANOTHER FOLDER (if your policy allows some paths):
     Copy the project to e.g. C:\\Dev\\task_tracking and build there.

---------------------------------------------------------------------
`);
  process.exit(1);
}

if (exitCode !== 0) {
  process.stdout.write(result.stdout || "");
  process.stderr.write(result.stderr || "");
}
process.exit(exitCode);
