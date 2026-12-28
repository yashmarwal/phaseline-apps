import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { aiEnabled } from "@/lib/ai";
import { getAlerts } from "@/lib/alerts";
import { profitLast12 } from "@/lib/expenses";
import { istDate } from "@/lib/fees-logic";
import { inr } from "@/lib/format";
import Icon from "@/components/Icon";
import AskForm from "./AskForm";

export const metadata = { title: "Spotter AI" };

export default async function Ask({ searchParams }: { searchParams: Promise<{ focus?: string }> }) {
  const sp = await searchParams;
  const s = await requireOwner();
  if (!aiEnabled()) redirect("/gym/app");
  const today = istDate();
  const [a, months] = await Promise.all([getAlerts(s.gym.id, today), profitLast12(s.gym.id, today).then((r) => r.months)]);
  const now = months[months.length - 1];
  // the figures on the starter cards are real, read from the gym's own data, never made up
  const figures = {
    call: a.totals.overdue ? `${a.totals.overdue} overdue` : "Nobody overdue",
    month: now?.total ? `${inr(now.total)} collected so far` : "Nothing collected yet",
    birthdays: a.birthdays.length ? `${a.birthdays.length} coming up` : "None this week",
    methods: "UPI, cash and other",
  };
  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-5 flex items-start gap-3.5">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-accent-ink"><Icon name="ai" size={26} /></span>
        <div className="min-w-0">
          <h1 className="h1">Spotter AI</h1>
          <p className="muted">Ask about your members, fees and money. It answers only from your gym&apos;s own data, and it never changes anything.</p>
        </div>
      </header>
      <AskForm focus={sp.focus === "1"} figures={figures} today={today} />
      <p className="mt-6 text-sm text-mute">{s.gym.shareQuestions ? "Phaseline saves the questions you type here, with names, member numbers, phone numbers and emails removed, to make Spotter AI better. Answers and your gym's name are never saved or shared. You can switch this off in Settings." : "You have switched off sharing your questions with Phaseline. Nothing you type here is saved."}</p>
      <details className="mt-2 text-sm text-mute">
        <summary className="cursor-pointer underline-offset-4 hover:underline">What leaves the app when you ask</summary>
        <p className="mt-2">Your question and a summary of your gym&apos;s figures, including member names and fee dates but not phone numbers or photos, are sent to an AI service provider so it can answer. That provider may process them outside India. Nothing else leaves the app, except the masked question described above.</p>
      </details>
    </div>
  );
}
