/**
 * Reads a web page into plain text, trying three ways in order:
 *   1. text the search API already returned with the result;
 *   2. fetching the page ourselves (and a ".md" version, which many docs sites serve);
 *   3. Jina Reader, which renders JavaScript-heavy pages for us.
 * A read only counts if it returns enough real text.
 */
import { isSafePublicUrl } from "./urls";

const MIN_TEXT = 600;
const MAX_BYTES = 2_000_000;
const UA = "Mozilla/5.0 (compatible; oauth-greenlight/1.0; +https://github.com)";

export interface PageRead {
  url: string;
  title: string;
  text: string;
  via: "search" | "direct" | "reader";
  ok: boolean;
  error?: string;
}

/** Very small HTML-to-text converter: keeps headings, list items and paragraphs. */
export function htmlToText(html: string): { title: string; text: string } {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim();
  const text = html
    .replace(/<(script|style|noscript|svg|nav|footer|header|form)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<h([1-6])[^>]*>/gi, (_m, n) => `\n\n${"#".repeat(Number(n))} `)
    .replace(/<\/h[1-6]>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/section|\/article|\/table)[^>]*>/gi, "\n")
    .replace(/<td[^>]*>|<th[^>]*>/gi, " | ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_m, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&") // last, so "&amp;lt;" stays "&lt;"
    .replace(/^[ \t]*-[ \t]*$/gm, "") // empty list items left by icon-only links
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
  return { title, text };
}

/** True if the text is real content rather than a "please enable JavaScript" shell. */
export function looksReadable(text: string): boolean {
  if (text.length < MIN_TEXT) return false;
  const lower = text.slice(0, 2000).toLowerCase();
  if (/enable javascript|javascript is (disabled|required)|you need to enable javascript/.test(lower) && text.length < 3000) {
    return false;
  }
  return true;
}

async function fetchText(url: string, timeoutMs: number): Promise<{ status: number; type: string; body: string; finalUrl: string }> {
  const res = await fetch(url, {
    headers: { "user-agent": UA, accept: "text/html,text/markdown,text/plain;q=0.9,*/*;q=0.5" },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!isSafePublicUrl(res.url)) throw new Error("redirected to an address we do not fetch");
  const reader = res.body?.getReader();
  let received = 0;
  const chunks: Uint8Array[] = [];
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.length;
      if (received > MAX_BYTES) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
  }
  const body = new TextDecoder().decode(Buffer.concat(chunks));
  return { status: res.status, type: res.headers.get("content-type") ?? "", body, finalUrl: res.url };
}

async function readDirect(url: string, timeoutMs: number): Promise<PageRead | null> {
  try {
    const r = await fetchText(url, timeoutMs);
    if (r.status >= 400) return null;
    if (/html/i.test(r.type) || /^\s*<(!doctype|html)/i.test(r.body)) {
      const { title, text } = htmlToText(r.body);
      return { url, title: title || url, text, via: "direct", ok: looksReadable(text) };
    }
    if (/text|markdown|json/i.test(r.type)) {
      const title = r.body.match(/^#\s+(.+)$/m)?.[1] ?? url;
      return { url, title, text: r.body, via: "direct", ok: looksReadable(r.body) };
    }
    return null;
  } catch {
    return null;
  }
}

async function readWithJina(url: string, timeoutMs: number): Promise<PageRead | null> {
  try {
    const headers: Record<string, string> = { accept: "text/plain", "x-return-format": "markdown" };
    if (process.env.JINA_API_KEY) headers.authorization = `Bearer ${process.env.JINA_API_KEY}`;
    const res = await fetch(`https://r.jina.ai/${url}`, { headers, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const body = await res.text();
    const title = body.match(/^Title:\s*(.+)$/m)?.[1] ?? url;
    const text = body.replace(/^(Title|URL Source|Published Time):.*$/gm, "").replace(/^Markdown Content:\s*/m, "").trim();
    return { url, title, text, via: "reader", ok: looksReadable(text) };
  } catch {
    return null;
  }
}

/**
 * Reads one page. `searchText` is the page text the search API already gave
 * us, if any; when it is long enough we skip fetching entirely.
 */
export async function readPage(url: string, opts: { searchText?: string; searchTitle?: string; timeoutMs?: number } = {}): Promise<PageRead> {
  const timeoutMs = opts.timeoutMs ?? 10_000;
  if (!isSafePublicUrl(url)) return { url, title: url, text: "", via: "direct", ok: false, error: "unsafe address" };
  if (opts.searchText && looksReadable(opts.searchText)) {
    return { url, title: opts.searchTitle ?? url, text: opts.searchText, via: "search", ok: true };
  }
  const direct = await readDirect(url, timeoutMs);
  if (direct?.ok) return direct;
  if (!/\.(md|txt)$/i.test(new URL(url).pathname)) {
    const md = await readDirect(`${url.replace(/\/$/, "")}.md`, timeoutMs);
    if (md?.ok) return { ...md, url };
  }
  const jina = await readWithJina(url, timeoutMs + 5_000);
  if (jina?.ok) return jina;
  const best = direct ?? jina;
  return {
    url,
    title: best?.title ?? opts.searchTitle ?? url,
    text: best?.text ?? opts.searchText ?? "",
    via: best?.via ?? "direct",
    ok: false,
    error: "page could not be read (too little text, or it needs JavaScript)",
  };
}
