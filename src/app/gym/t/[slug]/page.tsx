import { notFound } from "next/navigation";
import { one } from "@/lib/db";
import { themeCss } from "@/lib/theme";
import { initials } from "@/lib/format";
import TrialForm from "./TrialForm";

type G = { slug: string; name: string; address: string | null; timings: string | null; theme: string; accent: string | null; has_logo: boolean; logo_v: number };
const load = (slug: string) => one<G>("select slug, name, address, timings, theme, accent, (logo is not null) has_logo, logo_v from gyms where slug = $1 and deletion_requested_at is null", [slug]);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const g = await load((await params).slug);
  if (!g) return { title: "Free trial" };
  const description = `Book a free trial at ${g.name}. Leave your name and number and the gym will call you.`;
  return { title: `Free trial at ${g.name}`, description, openGraph: { type: "website", title: `Free trial at ${g.name}`, description } };
}

export default async function TrialPage({ params }: { params: Promise<{ slug: string }> }) {
  const g = await load((await params).slug);
  if (!g) notFound();
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: themeCss(g.theme, g.accent) }} />
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
        <div className="mb-6 flex items-center gap-4">
          {g.has_logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/gym/logo/${g.slug}?v=${g.logo_v}`} alt="" className="size-14 rounded-xl object-cover" />
          ) : (
            <span className="grid size-14 place-items-center rounded-xl bg-accent text-lg font-bold text-accent-ink">{initials(g.name)}</span>
          )}
          <div><h1 className="text-2xl font-semibold tracking-tight">{g.name}</h1><p className="muted">Book a free trial</p></div>
        </div>
        <TrialForm slug={g.slug} gymName={g.name} />
        <p className="muted mt-5">Your name and number go to {g.name}, which will contact you about the trial. <a href="/gym/privacy" className="underline underline-offset-4">Privacy policy</a></p>
        {(g.address || g.timings) && (
          <p className="muted mt-5">{g.address}{g.address && g.timings ? " · " : ""}{g.timings}</p>
        )}
      </main>
    </>
  );
}
