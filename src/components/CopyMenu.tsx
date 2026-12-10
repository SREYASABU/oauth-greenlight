"use client";
/**
 * "Copy page ▾": one small split button, placed and shaped the way Composio's,
 * Vercel's and Claude's docs do it. The main part copies the whole guide as
 * Markdown for an AI chat; the arrow opens the other ways to take it with you.
 */
import { useEffect, useRef, useState } from "react";

const ITEM = "block w-full rounded-lg px-3 py-2 text-left hover:bg-stone-50 focus:bg-stone-50 focus:outline-none";

function CopyIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 5.5v-2a1.5 1.5 0 0 0-1.5-1.5H4a1.5 1.5 0 0 0-1.5 1.5v5A1.5 1.5 0 0 0 4 10h1.5" />
    </svg>
  );
}

function MenuItem({ label, hint, onClick }: { label: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={ITEM}>
      <span className="block text-sm font-medium text-stone-900">{label}</span>
      <span className="block text-xs text-stone-500">{hint}</span>
    </button>
  );
}

/**
 * markdown is made on the server with urlToken where the page address goes,
 * because only the browser knows the site's address; it is swapped in on copy.
 */
export function CopyMenu({ slug, brief, markdown, urlToken }: { slug: string; brief: string; markdown: string; urlToken: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Close the menu on a click outside it or on Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const copy = async (text: string) => {
    setOpen(false);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: nothing useful to do */
    }
  };
  const pageMarkdown = () => markdown.replace(urlToken, `${window.location.origin}/g/${slug}`);
  const markdownUrl = () => `${window.location.origin}/g/${slug}/md`;
  const openTab = (url: string) => {
    setOpen(false);
    window.open(url, "_blank", "noopener,noreferrer");
  };
  const askAbout = (base: string) => openTab(`${base}${encodeURIComponent(`Read ${markdownUrl()} so I can ask questions about it.`)}`);

  return (
    <div ref={box} className="relative">
      <div className="flex items-stretch rounded-lg border border-stone-300 bg-white text-sm font-medium text-stone-700">
        <button
          type="button"
          onClick={() => copy(pageMarkdown())}
          title="Copy the whole guide as Markdown, ready to paste into an AI chat"
          className="flex items-center gap-1.5 rounded-l-lg px-3 py-1.5 hover:bg-stone-50"
        >
          <CopyIcon />
          {copied ? "Copied ✓" : "Copy page"}
        </button>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="More ways to copy or share this guide"
          className="rounded-r-lg border-l border-stone-300 px-2 hover:bg-stone-50"
        >
          <span aria-hidden className={`inline-block transition-transform ${open ? "rotate-180" : ""}`}>
            ▾
          </span>
        </button>
      </div>
      {open ? (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-72 rounded-xl border border-stone-200 bg-white p-1 shadow-lg">
          <MenuItem label="Copy for your agent" hint="Just the steps, as instructions your coding agent can follow" onClick={() => copy(brief)} />
          <MenuItem label="Copy link" hint="Share this guide with your team" onClick={() => copy(window.location.href)} />
          <MenuItem label="View as Markdown" hint="Open the guide as plain text in a new tab" onClick={() => openTab(markdownUrl())} />
          <MenuItem label="Open in Claude" hint="Ask questions about this guide" onClick={() => askAbout("https://claude.ai/new?q=")} />
          <MenuItem label="Open in ChatGPT" hint="Ask questions about this guide" onClick={() => askAbout("https://chatgpt.com/?q=")} />
        </div>
      ) : null}
    </div>
  );
}
