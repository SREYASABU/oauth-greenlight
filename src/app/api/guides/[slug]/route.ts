/** GET /api/guides/<slug> — the full guide as JSON (for agents, scripts, or a dropped live connection). */
import { getGuide } from "@/lib/store/guides";

export async function GET(_req: Request, ctx: RouteContext<"/api/guides/[slug]">) {
  const { slug } = await ctx.params;
  const guide = await getGuide(slug);
  if (!guide) return Response.json({ error: "Guide not found" }, { status: 404 });
  return Response.json(guide, { headers: { "cache-control": "public, max-age=60" } });
}
