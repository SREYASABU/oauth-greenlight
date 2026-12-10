/** /g/<slug>: a guide's overview, its permanent, shareable page. */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideOverview, GuideShell } from "@/components/GuideView";
import { getGuide } from "@/lib/store/guides";
import { tierText, waitText } from "@/lib/export";

export async function generateMetadata({ params }: PageProps<"/g/[slug]">): Promise<Metadata> {
  const guide = await getGuide((await params).slug);
  if (!guide) return { title: "Guide not found" };
  return {
    title: `${guide.app.name} OAuth app guide`,
    description: `${tierText(guide)} · waiting on ${guide.app.provider}: ${waitText(guide)}. ${guide.summary}`,
  };
}

export default async function GuidePage({ params }: PageProps<"/g/[slug]">) {
  const guide = await getGuide((await params).slug);
  if (!guide) notFound();
  return (
    <GuideShell guide={guide} tab="overview">
      <GuideOverview guide={guide} />
    </GuideShell>
  );
}
