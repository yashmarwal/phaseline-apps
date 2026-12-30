import { one } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import SettingsForm from "./SettingsForm";
import PushToggle from "./PushToggle";
import DangerZone from "./DangerZone";
import { aiEnabled } from "@/lib/ai";
import { setShareQuestions } from "./actions";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const s = await requireOwner({ view: true });
  const { welcome } = await searchParams;
  const g = await one<any>("select name, address, timings, gst_number, plan_months, plan_prices, theme, accent, member_prefix, slug, (logo is not null) has_logo, logo_v from gyms where id = $1", [s.gym.id]);
  return (
    <div>
      <h1 className="h1 mb-1">{welcome ? "Set up your gym" : "Settings"}</h1>
      {welcome && <p className="muted mb-6">Your account is ready. Fill in your gym&apos;s details and pick its colours. You can change all of this later except the member number prefix.</p>}
      {!welcome && <div className="mb-6" />}
      <div data-write><SettingsForm g={g} /></div>
      {!welcome && process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && <div className="mt-8 max-w-2xl"><PushToggle publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY} /></div>}
      {!welcome && (
        <div className="mt-8 max-w-2xl space-y-6">
          <section className="card p-4">
            <h2 className="mb-1 font-semibold">Download your data</h2>
            <p className="muted mb-3">Your data is yours. These files open in Excel or Google Sheets.</p>
            <div className="flex flex-wrap gap-2">
              {[["members", "Members"], ["payments", "Payments"], ["expenses", "Expenses"], ["free-trials", "Free trials"]].map(([k, l]) => <a key={k} href={`/gym/app/export/data/${k}`} className="btn btn-sm" download>{l}</a>)}
            </div>
          </section>
          {aiEnabled() && (
            <form action={setShareQuestions} className="card space-y-2 p-4">
              <h2 className="font-semibold">Spotter AI and your questions</h2>
              <p className="muted">Phaseline saves the questions you ask Spotter AI, with names, member numbers, phone numbers and emails removed, to make Spotter AI better. Answers and your gym&apos;s name are never saved or shared.</p>
              <label className="flex items-center gap-2"><input type="checkbox" name="share" defaultChecked={s.gym.shareQuestions} className="size-5" /> Let Phaseline use my masked questions</label>
              <button className="btn btn-sm">Save</button>
            </form>
          )}
          <DangerZone gymName={s.gym.name} />
        </div>
      )}
    </div>
  );
}
