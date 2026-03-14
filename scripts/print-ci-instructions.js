/**
 * Print instructions to build the app in GitHub Actions (no local Windows errors).
 */
const path = require("path");
const fs = require("fs");

const readme = `
---------------------------------------------------------------------
  Build the Windows app with ZERO local errors (GitHub Actions)
---------------------------------------------------------------------

  1. Push this project to a GitHub repository (if not already).

  2. On GitHub: open your repo → Actions tab → select "Build Windows".

  3. Click "Run workflow" → "Run workflow".

  4. When the run finishes, open the run → Artifacts → download
     "windows-installer" (contains the .exe and .msi).

  Full details: src-tauri/WINDOWS_BUILD_FIX.md

---------------------------------------------------------------------
`;

console.log(readme);

// Try to open the fix doc in the default editor/viewer on Windows
if (process.platform === "win32") {
  const docPath = path.resolve(__dirname, "..", "src-tauri", "WINDOWS_BUILD_FIX.md");
  if (fs.existsSync(docPath)) {
    try {
      require("child_process").execSync(`start "" "${docPath}"`, { stdio: "ignore" });
    } catch (_) {}
  }
}
