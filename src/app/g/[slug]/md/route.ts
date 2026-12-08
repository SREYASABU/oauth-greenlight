/** GET /g/<slug>/md — the guide as Markdown, to paste into a doc, ticket or chat. */
import { getGuide } from "@/lib/store/guides";
import { guideToMarkdown } from "@/lib/export";

export async function GET(req: Request, ctx: RouteContext<"/g/[slug]/md">) {
  const { slug } = await ctx.params;
  const guide = await getGuide(slug);
  if (!guide) return new Response("Guide not found", { status: 404 });
  const pageUrl = new URL(`/g/${slug}`, req.url).toString();
  return new Response(guideToMarkdown(guide, pageUrl), {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=60" },
  });
}
