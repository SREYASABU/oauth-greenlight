"use client";
/** A button that copies text (or, with no text, the current page address) and says "Copied". */
import { useState } from "react";

export function CopyButton({ text, label, className = "" }: { text?: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text ?? window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: nothing useful to do */
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className={`rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50 ${className}`}
    >
      {copied ? "Copied ✓" : label}
    </button>
  );
}
