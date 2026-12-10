/** /g/<slug>/steps: what to have ready, the steps in order, and what to do when stuck. */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideShell, GuideSteps } from "@/components/GuideView";
import { getGuide } from "@/lib/store/guides";

export async function generateMetadata({ params }: PageProps<"/g/[slug]/steps">): Promise<Metadata> {
  const guide = await getGuide((await params).slug);
  return { title: guide ? `${guide.app.name} OAuth app: steps` : "Guide not found" };
}

export default async function GuideStepsPage({ params }: PageProps<"/g/[slug]/steps">) {
  const guide = await getGuide((await params).slug);
  if (!guide) notFound();
  return (
    <GuideShell guide={guide} tab="steps">
      <GuideSteps guide={guide} />
    </GuideShell>
  );
}
