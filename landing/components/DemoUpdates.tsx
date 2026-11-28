"use client";
import { useEffect, useState } from "react";

type Step = "idle" | "checking" | "available" | "downloading" | "installing" | "done" | "latest";

// Example version numbers. The demo never contacts GitHub or downloads anything.
const CURRENT = "1.0.7";
const NEXT = "1.0.8";

const STATUS: Record<Step, string> = {
  idle: "This is a demo, so nothing is downloaded.",
  checking: "Looking for a newer version…",
  available: `Version ${NEXT} is available.`,
  downloading: `Downloading version ${NEXT}. Keepsy restarts when it's done.`,
  installing: `Installing version ${NEXT}. Keepsy restarts when it's done.`,
  done: `Keepsy is now on version ${NEXT}. This was a demo.`,
  latest: "You're up to date.",
};

// The Updates section of the app's Settings, acted out step by step.
export default function DemoUpdates() {
  const [step, setStep] = useState<Step>("idle");
  const [progress, setProgress] = useState(0);
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    if (step === "checking") {
      const timer = setTimeout(() => setStep(updated ? "latest" : "available"), 1200);
      return () => clearTimeout(timer);
    }
    if (step === "downloading") {
      const timer = setTimeout(() => {
        if (progress >= 100) setStep("installing");
        else setProgress(Math.min(100, progress + 4));
      }, 90);
      return () => clearTimeout(timer);
    }
    if (step === "installing") {
      const timer = setTimeout(() => { setUpdated(true); setStep("done"); }, 1400);
      return () => clearTimeout(timer);
    }
  }, [step, progress, updated]);

  const checking = step === "checking";
  const busy = step === "downloading" || step === "installing";

  return (
    <div className="demo-card">
      <div className="demo-row">
        <span>Current version<span className="demo-hint">Keepsy {updated ? NEXT : CURRENT}</span></span>
        <button
          type="button"
          className={`demo-button${checking ? " loading" : ""}`}
          disabled={checking || busy}
          onClick={() => setStep("checking")}
        >
          {checking ? "Checking…" : "Check for updates"}
        </button>
      </div>
      <div className="demo-row demo-update">
        <p className="demo-hint" role="status">{STATUS[step]}</p>
        {(step === "available" || busy) && (
          <button
            type="button"
            className={`demo-button primary${busy ? " loading" : ""}`}
            disabled={busy}
            onClick={() => { setProgress(0); setStep("downloading"); }}
          >
            {step === "downloading" ? `Downloading ${progress}%` : step === "installing" ? "Installing…" : "Update and restart"}
          </button>
        )}
        {busy && <progress max={100} value={step === "installing" ? undefined : progress} aria-label="Update progress" />}
      </div>
    </div>
  );
}
