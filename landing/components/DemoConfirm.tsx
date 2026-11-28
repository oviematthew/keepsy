"use client";
import { useEffect, useRef } from "react";

type Props = { text: string; pinned: boolean; onAnswer: (yes: boolean) => void };

// The demo's version of the app's "Delete this clip?" question.
export default function DemoConfirm({ text, pinned, onAnswer }: Props) {
  const cancel = useRef<HTMLButtonElement>(null);
  const ok = useRef<HTMLButtonElement>(null);

  // The safe choice is selected first.
  useEffect(() => cancel.current?.focus({ preventScroll: true }), []);

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); onAnswer(false); }
    else if ((e.metaKey || e.ctrlKey) && e.key === "Backspace") { e.preventDefault(); onAnswer(true); }
    else if (e.key === "Tab") {
      e.preventDefault();
      (document.activeElement === cancel.current ? ok : cancel).current?.focus();
    }
  }

  return (
    <div className="demo-confirm" onKeyDown={onKey} onClick={(e) => { if (e.target === e.currentTarget) onAnswer(false); }}>
      <div role="alertdialog" aria-labelledby="demo-confirm-title">
        <h3 id="demo-confirm-title">{pinned ? "Delete this pinned clip?" : "Delete this clip?"}</h3>
        <p className="demo-confirm-text">{text.trim().slice(0, 200)}</p>
        <p className="demo-hint">You can turn this question off in Settings.</p>
        <div className="demo-confirm-actions">
          <button ref={cancel} type="button" className="demo-button" onClick={() => onAnswer(false)}>Cancel</button>
          <button ref={ok} type="button" className="demo-button danger" onClick={() => onAnswer(true)}>Delete</button>
        </div>
      </div>
    </div>
  );
}
