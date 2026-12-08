/** Ways to take a guide with you: link, Markdown, JSON, and a brief for a coding agent. */
import { CopyButton } from "./CopyButton";

export function ShareBar({ slug, brief }: { slug: string; brief: string }) {
  const link = "rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <CopyButton label="Copy link" />
      <a className={link} href={`/g/${slug}/md`} target="_blank" rel="noreferrer">
        Markdown
      </a>
      <a className={link} href={`/api/guides/${slug}`} target="_blank" rel="noreferrer">
        JSON
      </a>
      <CopyButton label="Copy brief for your agent" text={brief} />
    </div>
  );
}
