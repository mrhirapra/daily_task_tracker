# Fix: "Application Control policy has blocked this file" (Error 4551)

When building the Tauri/Rust app you may see:

```
An Application Control policy has blocked this file. (os error 4551)
```

This is **Windows blocking Cargo’s build scripts** (e.g. for `proc-macro2`, `icu_normalizer_data`, `erased-serde`, and others). Every crate that uses a build script will fail the same way until you use one of the options below.

**Quick commands (from project root):**
- **One clear error message instead of many:**  
  `npm run build:release` or `yarn build:release`  
  If your system blocks the build, you’ll see a single message with next steps.
- **Build in the cloud (no errors on your PC):**  
  `npm run build:ci` or `yarn build:ci`  
  Prints instructions and opens this guide. Then push to GitHub and run the “Build Windows” workflow.

---

## Option 0: Build in the cloud (no Windows policy change)

This repo includes a **GitHub Actions** workflow that builds the Windows app on Microsoft’s servers (where Application Control doesn’t block your build).

1. Push this project to a GitHub repository.
2. Open the repo on GitHub → **Actions** tab → select **“Build Windows”**.
3. Click **“Run workflow”** → **“Run workflow”**.
4. When the run finishes, open the run → scroll to **Artifacts** and download **windows-installer** (contains the `.exe` and `.msi`).

You can run the workflow on every push to `main`/`master`, or only when you click “Run workflow”. No need to change Smart App Control or build locally.

## Option 1: Turn off Smart App Control (Windows 11)

1. Press **Win + I** to open **Settings**.
2. Go to **Privacy & security** → **Windows Security** → **Open Windows Security**.
3. Click **App & browser control**.
4. Under **Smart App Control**, click **Smart App Control settings**.
5. Set Smart App Control to **Off**.

Then run the build again from the project root:

```powershell
cargo clean
cargo build --no-default-features
```

Or use `yarn run tauri:dev` / `npm run tauri dev`.

**Note:** On some Windows 11 versions you can only turn Smart App Control off once; turning it back on may require a reset. Newer builds (e.g. Insider) allow toggling it.

## Option 2: Build in an allowed location

If you can’t change the policy, try building from a path that might be trusted (e.g. `C:\Dev` or `C:\source\repos`):

1. Copy or clone the project to that folder.
2. Open a terminal there and run:
   ```powershell
   cd src-tauri
   cargo clean
   cargo build --no-default-features
   ```

## Option 3: Ask your IT admin

On managed PCs, **AppLocker** or **WDAC** may be blocking execution. An admin may need to:

- Add a path-based exception for your project or the `target` folder, or  
- Allow execution of build scripts for your dev environment.

## After the fix

From the **project root** (`E:\Projects\task_tracking`):

```powershell
yarn run tauri:dev
# or
npm run tauri dev
```
