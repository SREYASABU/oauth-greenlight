/** /g/<slug>/references: every page the guide rests on, and every claim by how we know it. */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideReferences, GuideShell } from "@/components/GuideView";
import { getGuide } from "@/lib/store/guides";

export async function generateMetadata({ params }: PageProps<"/g/[slug]/references">): Promise<Metadata> {
  const guide = await getGuide((await params).slug);
  return { title: guide ? `${guide.app.name} OAuth app: references` : "Guide not found" };
}

export default async function GuideReferencesPage({ params }: PageProps<"/g/[slug]/references">) {
  const guide = await getGuide((await params).slug);
  if (!guide) notFound();
  return (
    <GuideShell guide={guide} tab="references">
      <GuideReferences guide={guide} />
    </GuideShell>
  );
}
