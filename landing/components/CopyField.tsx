"use client";
import { useState } from "react";

// A line of text with a Copy button. Selecting the text by hand also works.
export default function CopyField({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState("Copy");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Copied");
    } catch {
      setStatus("Select it");
    }
    setTimeout(() => setStatus("Copy"), 1600);
  }

  return (
    <div className="copyfield">
      <p>{label}</p>
      <div>
        <code>{value}</code>
        <button type="button" onClick={copy} aria-label={`Copy: ${label}`}>
          <span aria-live="polite">{status}</span>
        </button>
      </div>
    </div>
  );
}
