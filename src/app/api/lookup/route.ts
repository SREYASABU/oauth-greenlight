/**
 * GET /api/lookup?q=Gmail
 * Before starting a live run, checks for a reviewed library guide or an
 * earlier live run for the same app, so the visitor can choose.
 */
import { libraryGuides } from "@/data/library";
import { getGuide, latestLiveSlug } from "@/lib/store/guides";
import { parseUserInput, slugify } from "@/lib/research/urls";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (!q || q.length > 200) return Response.json({ library: null, live: null });
  const { query, domain } = parseUserInput(q);
  const base = slugify(query);
  const library = libraryGuides.find(
    (g) =>
      g.baseSlug === base ||
      slugify(g.app.name) === base ||
      (domain !== null && g.app.website !== null && g.app.website.includes(domain)),
  );
  const liveSlug = await latestLiveSlug(base);
  const found = liveSlug ? await getGuide(liveSlug) : null;
  // Never offer a raw-evidence page (the AI was over its free limit) as an earlier guide: a fresh run is better.
  const live = found && found.meta.mode !== "evidence_only" ? found : null;
  return Response.json({
    library: library ? { slug: library.slug, name: library.app.name, reviewedAt: library.meta.reviewed?.at ?? null } : null,
    live: live ? { slug: live.slug, name: live.app.name, generatedAt: live.meta.generatedAt } : null,
  });
}
