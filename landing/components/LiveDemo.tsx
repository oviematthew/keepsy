"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import ThemeToggle from "@/components/ThemeToggle";
import DemoPanel, { type Panel } from "@/components/DemoPanel";
import DemoConfirm from "@/components/DemoConfirm";
import DemoText from "@/components/DemoText";

type Kind = "text" | "link" | "color" | "code" | "json" | "email";
type Clip = { id: number; text: string; type: Kind; pinned?: boolean; at: number; fresh?: boolean };

function detect(text: string): Kind {
  const t = text.trim();
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(t)) return "color";
  if (/^https?:\/\/\S+$/i.test(t)) return "link";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return "email";
  if (/^[[{]/.test(t)) { try { JSON.parse(t); return "json"; } catch {} }
  if (t.includes("\n") && /[;{}]\s*$|^\s*(const|let|function|import|export|return)\b/m.test(t)) return "code";
  return "text";
}

// The same filters as the app.
const FILTERS = [
  { id: "all", label: "All" },
  { id: "pinned", label: "Pinned" },
  { id: "link", label: "Links" },
  { id: "code", label: "Code" },
  { id: "color", label: "Colors" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

const now = Date.now();
const SEED: Clip[] = [
  { id: 1, text: "#C9A227", type: "color", pinned: true, at: now - 86400e3 * 2 },
  { id: 2, text: "Meeting moved to Thursday at 2pm, same room.", type: "text", at: now - 60e3 * 3 },
  { id: 3, text: "https://github.com/oviematthew", type: "link", at: now - 60e3 * 14 },
  { id: 4, text: "const total = items.reduce(\n  (sum, item) => sum + item.price,\n  0,\n);\n\nreturn total;", type: "code", at: now - 60e3 * 52 },
  { id: 5, text: '{ "theme": "dark", "beta": true }', type: "json", at: now - 3600e3 * 3 },
  { id: 6, text: "hello@keepsy.app", type: "email", at: now - 3600e3 * 26 },
];

function ago(ts: number) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`;
}

function Glyph({ clip }: { clip: Clip }) {
  if (clip.type === "color") return <span className="jg jg-swatch" style={{ background: clip.text }} />;
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const icons: Record<string, React.ReactNode> = {
    text: <path d="M3 4h10M3 8h10M3 12h6" {...p} />,
    link: <><path d="M7 9a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.8.8" {...p} /><path d="M9 7a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.8-.8" {...p} /></>,
    email: <><rect x="2" y="3.5" width="12" height="9" rx="1.5" {...p} /><path d="m2.5 4.5 5.5 4 5.5-4" {...p} /></>,
    code: <path d="m5.5 4.5-3.5 3.5 3.5 3.5M10.5 4.5 14 8l-3.5 3.5" {...p} />,
  };
  if (clip.type === "json") return <span className="jg jg-json">{"{ }"}</span>;
  return (
    <span className="jg">
      <svg viewBox="0 0 16 16" width="14" height="14">{icons[clip.type]}</svg>
    </span>
  );
}

export default function LiveDemo() {
  const [clips, setClips] = useState<Clip[]>(SEED);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [copied, setCopied] = useState<number | null>(null);
  const idRef = useRef(100);
  const ownWrite = useRef("");
  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [confirmDelete, setConfirmDelete] = useState(true);
  const [pending, setPending] = useState<Clip | null>(null);
  pausedRef.current = paused;
  const [expanded, setExpanded] = useState<number[]>([]);
  const toggleExpanded = (id: number) =>
    setExpanded((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  useEffect(() => {
    const onCopy = () => {
      const text = window.getSelection()?.toString() ?? "";
      if (pausedRef.current || !text.trim() || text === ownWrite.current) return;
      setClips((prev) => {
        const pinned = prev.find((c) => c.text === text)?.pinned;
        const rest = prev.filter((c) => c.text !== text);
        return [{ id: idRef.current++, text, type: detect(text), pinned, at: Date.now(), fresh: true }, ...rest].slice(0, 30);
      });
      setSel(0);
      setQ("");
      setFilter("all");
    };
    document.addEventListener("copy", onCopy);
    return () => document.removeEventListener("copy", onCopy);
  }, []);

  const view = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = [...clips].sort((a, b) => (a.pinned === b.pinned ? b.at - a.at : a.pinned ? -1 : 1));
    return list.filter((c) => {
      if (filter === "pinned" && !c.pinned) return false;
      if (filter !== "all" && filter !== "pinned" && c.type !== filter) return false;
      return !s || c.text.toLowerCase().includes(s);
    });
  }, [clips, q, filter]);

  // Deleting or unpinning can shorten the list below the selected row.
  const selected = Math.min(sel, Math.max(0, view.length - 1));

  function move(step: number) {
    if (!view.length) return;
    const next = (selected + step + view.length) % view.length;
    setSel(next);
    listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
  }

  function onKey(e: React.KeyboardEvent) {
    const mod = e.metaKey || e.ctrlKey;
    const clip = view[selected];
    if (pending) return; // the question handles its own keys
    if (mod && e.key === ",") { e.preventDefault(); setPanel("settings"); }
    else if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter" && clip) copy(clip);
    else if (e.key === "Escape") { setQ(""); setSel(0); }
    else if (mod && e.key.toLowerCase() === "p" && clip) {
      e.preventDefault();
      setClips((prev) => prev.map((c) => (c.id === clip.id ? { ...c, pinned: !c.pinned } : c)));
    } else if (mod && e.key.toLowerCase() === "e" && clip) {
      e.preventDefault();
      // Only where the row has a "Show more" or "Show less" button.
      listRef.current?.children[selected]?.querySelector<HTMLButtonElement>(".demo-expand")?.click();
    } else if (mod && e.key === "Backspace" && clip) {
      e.preventDefault();
      requestDelete(clip);
    }
  }

  const remove = (id: number) => setClips((prev) => prev.filter((c) => c.id !== id));

  function requestDelete(clip: Clip) {
    if (confirmDelete) setPending(clip);
    else remove(clip.id);
  }

  function focusSearch() {
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }

  function answer(yes: boolean) {
    if (yes && pending) remove(pending.id);
    setPending(null);
    focusSearch();
  }

  function closePanel() {
    setPanel(null);
    // Wait for the search box to be visible again before focusing it.
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }

  // What the app would have written to clips.json.
  const json = () =>
    JSON.stringify(
      { version: 1, clips: clips.map((c) => ({ text: c.text, type: c.type, pinned: !!c.pinned, createdAt: Math.round(c.at) })) },
      null,
      2,
    );

  async function copy(c: Clip) {
    ownWrite.current = c.text;
    try { await navigator.clipboard.writeText(c.text); } catch {}
    setCopied(c.id);
    setTimeout(() => setCopied(null), 1200);
  }

  return (
    <figure className="livedemo">
      <div className="demo-window" role="application" aria-label="Keepsy demo">
        <div className="demo-titlebar">
          <span className="demo-lights" aria-hidden="true"><i /><i /><i /></span>
          Keepsy
        </div>
        <div className="demo-body">
          <div className={`demo-main${panel ? " is-hidden" : ""}`}>
            <div className="demo-search">
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => { setQ(e.target.value); setSel(0); }}
                onKeyDown={onKey}
                placeholder="Search your clips"
                aria-label="Search clips"
              />
              <button type="button" className="demo-icon" onClick={() => setPanel("file")} aria-label="Show clips.json" title="Show clips.json">
                <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M2.5 5A1.5 1.5 0 0 1 4 3.5h3.5l2 2H16A1.5 1.5 0 0 1 17.5 7v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 15z" /></svg>
              </button>
              <ThemeToggle />
              <button type="button" className="demo-icon" onClick={() => setPanel("settings")} aria-label="Settings" title="Settings">
                <svg viewBox="-1.75 -1.75 27.5 27.5" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.34" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
              </button>
            </div>
            <div className="demo-filters" role="group" aria-label="Filter clips">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => { setFilter(f.id); setSel(0); }}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <ol className="demo-list" ref={listRef}>
              {view.map((c, i) => (
                <li
                  key={c.id}
                  className={`demo-clip is-${c.type}${c.fresh ? " fresh" : ""}${expanded.includes(c.id) ? " expanded" : ""}`}
                  aria-selected={i === selected}
                  onMouseEnter={() => setSel(i)}
                  onClick={() => copy(c)}
                >
                  <Glyph clip={c} />
                  <DemoText
                    text={c.text}
                    canExpand={c.type === "code" || c.type === "json"}
                    open={expanded.includes(c.id)}
                    onToggle={() => toggleExpanded(c.id)}
                  />
                  <span className="demo-when">
                    {copied === c.id ? <b className="demo-copied">Copied</b> : (<>{c.pinned && <i className="pin" title="Pinned" />}{ago(c.at)}</>)}
                  </span>
                  <button
                    type="button"
                    className="demo-delete"
                    tabIndex={-1}
                    aria-label="Delete clip"
                    title="Delete"
                    onClick={(e) => { e.stopPropagation(); requestDelete(c); }}
                  >
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.7 9a1 1 0 0 0 1 .9h4.6a1 1 0 0 0 1-.9L12 4M6.5 6.5v4.5M9.5 6.5v4.5" /></svg>
                  </button>
                </li>
              ))}
              {view.length === 0 && <li className="demo-none">No matching clips</li>}
            </ol>
            <div className="demo-keys">
              <span><kbd>↵</kbd> Copy</span>
              <span><kbd>⌘</kbd><kbd>P</kbd> Pin</span>
              <span><kbd>⌘</kbd><kbd>⌫</kbd> Delete</span>
              <span className="push"><kbd>esc</kbd> Clear</span>
            </div>
          </div>
          {panel && (
            <DemoPanel
              panel={panel}
              json={json()}
              count={clips.length}
              pinned={clips.filter((c) => c.pinned).length}
              paused={paused}
              onPause={setPaused}
              confirmDelete={confirmDelete}
              onConfirmDelete={setConfirmDelete}
              onClear={() => setClips((prev) => prev.filter((c) => c.pinned))}
              onFile={() => setPanel("file")}
              onClose={closePanel}
            />
          )}
          {pending && <DemoConfirm text={pending.text} pinned={!!pending.pinned} onAnswer={answer} />}
        </div>
      </div>
      <figcaption>Try it. Select any text on this page and copy it.</figcaption>
    </figure>
  );
}
