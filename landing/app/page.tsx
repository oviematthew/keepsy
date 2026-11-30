import Mark from "@/components/Mark";
import LiveDemo from "@/components/LiveDemo";
import Downloads from "@/components/Downloads";
import ThemeToggle from "@/components/ThemeToggle";
import CopyField from "@/components/CopyField";
import { GITHUB } from "@/lib/site";

const KINDS = [
  { swatch: "#C9A227", title: "Colors", body: "Hex codes show the actual color, so you can tell #C9A227 from #C92A27 at a glance." },
  { glyph: "link", title: "Links", body: "Links stay clickable. Hold ⌘ or Ctrl and click to open one in your browser." },
  { glyph: "code", title: "Code and JSON", body: "Snippets keep their line breaks in a monospace font. Expand long ones to read them in full." },
  { pin: true, title: "Pinned clips", body: "Pin the things you paste every week. They stay at the top and never get cleared." },
];

export default function Home() {
  return (
    <>
      <header className="nav wrap">
        <a className="brand" href="#top">
          <Mark size={30} /> Keepsy
        </a>
        <nav>
          <a href="#install">Install</a>
          <a href={GITHUB}>GitHub</a>
          <ThemeToggle />
        </nav>
      </header>

      <main id="top">
        <section className="hero wrap">
          <div className="hero-copy">
            <h1>Everything you copy, kept.</h1>
            <p className="lede">
              Keepsy saves your clipboard history to a file on your computer. Press{" "}
              <kbd>⌘</kbd><kbd>⇧</kbd><kbd>V</kbd> in any app to find something you copied
              last week and copy it again.
            </p>
            <Downloads />
          </div>
          <LiveDemo />
        </section>

        <section className="kinds wrap" aria-labelledby="kinds-h">
          <h2 id="kinds-h">It knows what you copied.</h2>
          <ul>
            {KINDS.map((k) => (
              <li key={k.title}>
                <span className="kind-mark" aria-hidden="true">
                  {k.swatch && <span className="kind-swatch" style={{ background: k.swatch }} />}
                  {k.glyph === "link" && (
                    <svg viewBox="0 0 16 16" width="18" height="18"><path d="M7 9a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.8.8M9 7a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.8-.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                  )}
                  {k.glyph === "code" && (
                    <svg viewBox="0 0 16 16" width="18" height="18"><path d="m5.5 4.5-3.5 3.5 3.5 3.5M10.5 4.5 14 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  )}
                  {k.pin && <span className="kind-pin" />}
                </span>
                <h3>{k.title}</h3>
                <p>{k.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="keyboard" aria-labelledby="kb-h">
          <div className="wrap keyboard-inner">
            <div className="bigkeys" aria-hidden="true">
              <span>⌘</span><span>⇧</span><span>V</span>
            </div>
            <div>
              <h2 id="kb-h">One shortcut, from any app.</h2>
              <p>
                Keepsy sits in your menu bar or system tray. The shortcut opens it on top of
                whatever you&rsquo;re doing. On Windows it&rsquo;s Ctrl+Shift+V.
              </p>
              <dl className="shortcuts">
                <div><dt><kbd>↑</kbd><kbd>↓</kbd></dt><dd>Move through clips</dd></div>
                <div><dt><kbd>↵</kbd></dt><dd>Copy the clip</dd></div>
                <div><dt><kbd>⌘</kbd><kbd>P</kbd></dt><dd>Pin or unpin</dd></div>
                <div><dt><kbd>⌘</kbd><kbd>⌫</kbd></dt><dd>Delete the clip</dd></div>
                <div><dt><kbd>⌘</kbd><kbd>E</kbd></dt><dd>Expand or collapse code</dd></div>
                <div><dt><kbd>tab</kbd></dt><dd>Switch filter</dd></div>
                <div><dt><kbd>⌘</kbd><kbd>,</kbd></dt><dd>Open settings</dd></div>
              </dl>
            </div>
          </div>
        </section>

        <section className="local wrap" aria-labelledby="local-h">
          <div className="local-copy">
            <h2 id="local-h">Your clips stay on your computer.</h2>
            <p>
              No account, no cloud, no tracking. Your history lives in one plain JSON file you
              can open, back up or delete. Keepsy only goes online to check GitHub for a newer version and download it when you ask. Your clips are never sent.
            </p>
            <div className="findfile">
              <h3>Find your clips.json</h3>
              <p>
                In Keepsy, click the folder button next to the search box, or choose{" "}
                <b>Show clips.json</b> from the menu bar or tray icon. You can also do it
                yourself:
              </p>
              <CopyField
                label="Mac: paste into Terminal and press Return to show the file in Finder"
                value={'open -R "$HOME/Library/Application Support/Keepsy/clips.json"'}
              />
              <CopyField
                label="Windows: paste into the File Explorer address bar and press Enter"
                value={"%APPDATA%\\Keepsy"}
              />
            </div>
          </div>
          <pre className="json" aria-label="Example clips.json">
{`{
  "version": 1,
  "clips": [
    {
      "id": "6f1c2e9a-…",
      "text": "Meeting moved to Thursday",
      "type": "text",
      "pinned": false,
      "createdAt": 1764340800000,
      "lastUsedAt": 1764341100000,
      "count": 2
    }
  ]
}`}
          </pre>
        </section>

        <section id="install" className="install wrap" aria-labelledby="install-h">
          <h2 id="install-h">Install in a minute.</h2>
          <p className="install-intro">
            Keepsy isn&rsquo;t signed by Apple or Microsoft yet, so your computer asks you to
            confirm the first time you open it.
          </p>
          <div className="install-cols">
            <div>
              <h3>Mac</h3>
              <ol>
                <li>Open <b>Keepsy-mac.dmg</b> and drag Keepsy into Applications.</li>
                <li>Open Keepsy from Applications. The first time, macOS blocks it.</li>
                <li>Allow it using the steps below.</li>
                <li>Look for the Keepsy icon in your menu bar. Press ⌘⇧V to open it.</li>
              </ol>
              <div className="notice">
                <p className="notice-msg">
                  &ldquo;Apple could not verify &ldquo;Keepsy&rdquo; is free of malware that may
                  harm your Mac or compromise your privacy.&rdquo;
                </p>
                <p>
                  You see this because Keepsy isn&rsquo;t signed by Apple yet. To open it:
                </p>
                <ol>
                  <li>Click <b>Done</b>. Don&rsquo;t choose Move to Trash.</li>
                  <li>Open <b>System Settings → Privacy &amp; Security</b> and scroll down to <b>Security</b>.</li>
                  <li>Next to the message about Keepsy, click <b>Open Anyway</b>.</li>
                  <li>Click <b>Open Anyway</b> again and enter your password or use Touch ID.</li>
                </ol>
                <p>
                  On macOS 14 or earlier, Control-click Keepsy in Applications, choose{" "}
                  <b>Open</b>, then <b>Open</b> again.
                </p>
                <p>No Open Anyway button? Run this in Terminal, then open Keepsy:</p>
                <code>xattr -dr com.apple.quarantine /Applications/Keepsy.app</code>
              </div>
            </div>
            <div>
              <h3>Windows</h3>
              <ol>
                <li>Run <b>Keepsy-Setup.exe</b>.</li>
                <li>If a blue SmartScreen window appears, choose <b>More info</b>, then <b>Run anyway</b>.</li>
                <li>Find the Keepsy icon in your system tray. Press Ctrl+Shift+V to open it.</li>
              </ol>
            </div>
          </div>
          <p className="install-update">
            <b>Updating:</b> open Settings in Keepsy, click <b>Check for updates</b>, then{" "}
            <b>Update and restart</b>. Keepsy downloads the new version, installs it and
            opens again. Your clips and settings stay.
          </p>
        </section>

        <section className="final wrap">
          <h2>Stop losing the thing you copied ten minutes ago.</h2>
          <Downloads tone="light" />
        </section>
      </main>

      <footer className="foot wrap">
        <span className="brand small"><Mark size={20} /> Keepsy</span>
        <span>Made by <a href="https://oviematthew.com">Ovie Matthew</a></span>
        <a href={GITHUB}>Source on GitHub</a>
      </footer>
    </>
  );
}
