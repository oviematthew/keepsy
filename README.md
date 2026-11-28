# Keepsy

Clipboard history for Mac and Windows. Everything you copy is saved to a local
`clips.json` file. Press **⌘⇧V** (Mac) or **Ctrl+Shift+V** (Windows) to search it
and copy something again.

```
keepsy/
├── app/                      Electron desktop app
│   ├── src/main.js           tray, global shortcut, clipboard watcher, IPC
│   ├── src/store.js          reads/writes clips.json, type detection
│   ├── src/preload.js        safe bridge to the window
│   ├── src/renderer/         the app window (HTML/CSS/JS)
│   ├── assets/               tray icons
│   └── build/icon.png        app icon (electron-builder makes .icns/.ico from it)
├── landing/                  Next.js landing page
└── .github/workflows/release.yml   builds Keepsy-mac.dmg + Keepsy-Setup.exe
```

## Run it locally

```bash
cd app
npm install
npm start
```

A Keepsy icon appears in your menu bar (Mac) or system tray (Windows). Copy something,
then press ⌘⇧V / Ctrl+Shift+V.

Landing page:

```bash
cd landing
npm install
npm run dev        # http://localhost:3000
```

## Deploy, step by step

### 1. Put it on GitHub

Create an empty **public** repo called `keepsy` on GitHub (public so the
download links work for everyone), then:

```bash
cd keepsy
git init
git add .
git commit -m "Keepsy 1.0.0"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/keepsy.git
git push -u origin main
```

### 2. Build the .dmg and .exe

Push a version tag. GitHub Actions builds the app on a Mac and a Windows
machine and attaches both installers to a GitHub Release.

```bash
git tag v1.0.0
git push origin v1.0.0
```

Watch it in the repo's **Actions** tab (takes about 5–10 minutes). When it's
green, open **Releases**: you'll see `Keepsy-mac.dmg` and `Keepsy-Setup.exe`.

These links always point at the newest release, which is what the landing page
uses:

```
https://github.com/YOUR-USERNAME/keepsy/releases/latest/download/Keepsy-mac.dmg
https://github.com/YOUR-USERNAME/keepsy/releases/latest/download/Keepsy-Setup.exe
```

If the Action can't create the release, go to **Settings → Actions → General →
Workflow permissions** and choose **Read and write permissions**.

### 3. Deploy the landing page to Vercel

1. Go to vercel.com → **Add New → Project** → import the `keepsy` repo.
2. Set **Root Directory** to `landing`. Framework is detected as Next.js.
3. Under **Environment Variables**, add
   `NEXT_PUBLIC_GITHUB_REPO` = `YOUR-USERNAME/keepsy`
4. Click **Deploy**.
5. Optional: add a custom domain in Project → Settings → Domains.

### 4. Ship an update later

1. Bump `"version"` in `app/package.json` (e.g. `1.0.1`).
2. Commit, then `git tag v1.0.1 && git push origin main v1.0.1`.

The landing page download buttons pick up the new release automatically.

Keepsy checks the latest GitHub Release at launch and every 6 hours. When
there's a newer one, **Settings** (the gear button, **Settings…** in the menu, or
⌘, / Ctrl+,) and the menu offer **Update and restart**. Keepsy downloads the
installer, checks it against the checksum GitHub publishes, installs it and
opens again. Nothing is installed until you click.

- Versions up to 1.0.6 can't do this, so install the first version that can by
  hand.
- A copy that can't replace itself (a development build, or a Mac app run from
  the .dmg) opens the download in your browser instead.
- The tag must match the version in `app/package.json`, or the update fails on
  Mac and the notice stays on Windows.
- If you fork the repo, change the address in `app/src/update.js` and
  `app/src/install.js`. On Mac, also keep `APP_ID` in `install.js` the same as
  `appId` in `app/package.json`.

## Building on your own machine (optional)

```bash
cd app
npm run dist:mac    # on a Mac → dist/Keepsy-mac.dmg
npm run dist:win    # on Windows → dist/Keepsy-Setup.exe
```

A `.dmg` can only be built on macOS, which is why the GitHub Action is the
easy path.

## Signing (later, when you want the warnings gone)

The builds are unsigned, so first launch shows a warning (the landing page
explains how to get past it).

- **Mac:** join the Apple Developer Program ($99/yr), export a "Developer ID
  Application" certificate, and add these repo secrets: `CSC_LINK` (base64 .p12),
  `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`.
  Add `"notarize": true` under `build.mac` and remove
  `CSC_IDENTITY_AUTO_DISCOVERY: false` from the workflow.
- **Windows:** buy a code-signing certificate (or use Azure Trusted Signing) and
  add `WIN_CSC_LINK` / `WIN_CSC_KEY_PASSWORD` secrets.

## Where data lives

- Mac: `~/Library/Application Support/Keepsy/clips.json`
- Windows: `%APPDATA%\Keepsy\clips.json`

Keeps the latest 500 unpinned clips (pinned ones are never removed). Clips over
100,000 characters are skipped. Use **Pause saving** in the tray menu before
copying anything sensitive.
