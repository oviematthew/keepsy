"use client";
import { useEffect, useRef, useState } from "react";

type Props = { text: string; canExpand: boolean; open: boolean; onToggle: () => void };

// A clip's text. Code and JSON that's cut off gets a button to show all of it.
export default function DemoText({ text, canExpand, open, onToggle }: Props) {
  const block = useRef<HTMLSpanElement>(null);
  const [cutOff, setCutOff] = useState(false);

  useEffect(() => {
    const el = block.current;
    if (!el || !canExpand || open) return;
    // Runs again when the width changes or the list comes back into view.
    const watcher = new ResizeObserver(() => {
      if (el.clientHeight) setCutOff(el.scrollHeight > el.clientHeight + 1);
    });
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [text, canExpand, open]);

  return (
    <span className="demo-body-text">
      <span ref={block} className="demo-text">{open ? text.trimEnd() : text.trim()}</span>
      {canExpand && (cutOff || open) && (
        <button
          type="button"
          className="demo-expand"
          aria-expanded={open}
          onClick={(e) => { e.stopPropagation(); onToggle(); }}
        >
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </span>
  );
}
