"use client";
import { useEffect, useState } from "react";
import { DOWNLOADS } from "@/lib/site";

type OS = "mac" | "win";

function AppleGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">
      <path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.5-1-2.5-3.9zM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z" />
    </svg>
  );
}
function WindowsGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
      <path d="M3 5.1 10.4 4v7.2H3zm0 13.8 7.4 1.1v-7.1H3zm8.3 1.2L21 21.5v-8.6h-9.7zm0-16.2v7.3H21V2.5z" />
    </svg>
  );
}

export default function Downloads({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const [os, setOs] = useState<OS>("mac");
  useEffect(() => {
    if (/Win/i.test(navigator.userAgent)) setOs("win");
  }, []);

  const mac = (
    <a key="mac" className={`dl ${os === "mac" ? "dl-primary" : "dl-secondary"}`} href={DOWNLOADS.mac}>
      <AppleGlyph /> Download for Mac
    </a>
  );
  const win = (
    <a key="win" className={`dl ${os === "win" ? "dl-primary" : "dl-secondary"}`} href={DOWNLOADS.win}>
      <WindowsGlyph /> Download for Windows
    </a>
  );

  return (
    <div className={`downloads downloads-${tone}`}>
      <div className="dl-row">{os === "mac" ? [mac, win] : [win, mac]}</div>
      <p className="dl-note">Free. Works on macOS 12 or later and Windows 10 or later.</p>
    </div>
  );
}
