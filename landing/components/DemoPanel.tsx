"use client";
import { useEffect, useRef, useState } from "react";

export type Panel = "settings" | "file";
type Theme = "system" | "light" | "dark";

const SHORTCUTS: [string, string[]][] = [
  ["Open or hide Keepsy", ["⌘", "⇧", "V"]],
  ["Move through clips", ["↑", "↓"]],
  ["Copy the clip and close", ["↵"]],
  ["Pin or unpin", ["⌘", "P"]],
  ["Delete the clip", ["⌘", "⌫"]],
  ["Switch filter", ["tab"]],
  ["Settings", ["⌘", ","]],
];

type Props = {
  panel: Panel;
  json: string;
  count: number;
  pinned: number;
  paused: boolean;
  onPause: (paused: boolean) => void;
  confirmDelete: boolean;
  onConfirmDelete: (on: boolean) => void;
  onClear: () => void;
  onFile: () => void;
  onClose: () => void;
};

// The demo's versions of the app's Settings view and its "show clips.json" button.
export default function DemoPanel({ panel, json, count, pinned, paused, onPause, confirmDelete, onConfirmDelete, onClear, onFile, onClose }: Props) {
  const [theme, setTheme] = useState<Theme>("system");
  const [checked, setChecked] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    back.current?.focus({ preventScroll: true });
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {}
  }, [panel]);

  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(timer);
  }, [confirming]);

  // Changes the whole page, the same way the sun and moon button does.
  function choose(next: Theme) {
    setTheme(next);
    const dark = next === "system" ? matchMedia("(prefers-color-scheme: dark)").matches : next === "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try {
      if (next === "system") localStorage.removeItem("theme");
      else localStorage.setItem("theme", next);
    } catch {}
  }

  return (
    <div className="demo-panel" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="demo-panel-head">
        <button ref={back} type="button" className="demo-icon" onClick={onClose} aria-label="Back to clips" title="Back (esc)">
          <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4 6 10l6 6" /></svg>
        </button>
        <h3>{panel === "settings" ? "Settings" : "clips.json"}</h3>
      </div>

      {panel === "file" ? (
        <>
          <p className="demo-hint">In the app, this button shows the file in Finder or File Explorer. Here are this demo&rsquo;s clips as they would be saved.</p>
          <pre>{json}</pre>
        </>
      ) : (
        <>
          <h4>Updates</h4>
          <div className="demo-card">
            <div className="demo-row">
              <span>Current version</span>
              <button type="button" className="demo-button" onClick={() => setChecked(true)}>Check for updates</button>
            </div>
            <p className="demo-row demo-hint" role="status">
              {checked ? "This is a demo. The app asks GitHub for a newer version." : "The app shows its version here."}
            </p>
          </div>

          <h4>General</h4>
          <div className="demo-card">
            <div className="demo-row">
              <span>Appearance</span>
              <span className="demo-segmented" role="group" aria-label="Appearance">
                {(["system", "light", "dark"] as const).map((t) => (
                  <button key={t} type="button" aria-pressed={theme === t} onClick={() => choose(t)}>
                    {t[0].toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </span>
            </div>
            <label className="demo-row">
              <span>Pause saving<span className="demo-hint">New copies aren&rsquo;t saved while this is on.</span></span>
              <input type="checkbox" checked={paused} onChange={(e) => onPause(e.target.checked)} />
            </label>
            <label className="demo-row">
              <span>Confirm before deleting<span className="demo-hint">Asks first when you delete a clip.</span></span>
              <input type="checkbox" checked={confirmDelete} onChange={(e) => onConfirmDelete(e.target.checked)} />
            </label>
          </div>

          <h4>Shortcuts</h4>
          <dl className="demo-card">
            {SHORTCUTS.map(([label, keys]) => (
              <div className="demo-row" key={label}>
                <dt>{label}</dt>
                <dd>{keys.map((k) => <kbd key={k}>{k}</kbd>)}</dd>
              </div>
            ))}
          </dl>

          <h4>History</h4>
          <div className="demo-card">
            <div className="demo-row">
              <span>clips.json<span className="demo-hint">{count} saved, {pinned} pinned</span></span>
              <button type="button" className="demo-button" onClick={onFile}>Show file</button>
            </div>
            <div className="demo-row">
              <span>Clear history<span className="demo-hint">Pinned clips are kept.</span></span>
              <button
                type="button"
                className={`demo-button${confirming ? " danger" : ""}`}
                onClick={() => { if (confirming) onClear(); setConfirming(!confirming); }}
              >
                {confirming ? "Click to confirm" : "Clear"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
