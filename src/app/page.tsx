/** Home: type any app and get its guide. */
import { Investigator } from "@/components/Investigator";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const autoRun = typeof sp.run === "string" ? sp.run.slice(0, 200) : undefined;

  return (
    <section className="pt-10">
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight">Will your OAuth app take an hour, or weeks?</h1>
      <p className="mt-3 max-w-2xl text-lg text-stone-600">
        Type in any app to see how to set up its OAuth app and get it approved: how long it takes, what you need, and what an agent can do for you.
      </p>
      <div className="mt-6 max-w-3xl">
        <Investigator autoRun={autoRun} />
      </div>
    </section>
  );
}
