import "server-only";
import { q, one } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { emailOwners, sendEmail, type Attachment } from "@/lib/mail";
import { billingOn, rz } from "@/lib/razorpay";
import { hasAccess } from "@/lib/billing-logic";
import { addDays, istDate } from "@/lib/fees-logic";
import { fmtDate } from "@/lib/format";
import { LOG_MONTHS, JOB_RUN_MONTHS, accountEraseOn, dueWarnings, eraseOn, graceWarningsDue, monthsAgo, trialStage, viewOnlyFrom, type Warning } from "@/lib/lifecycle-logic";

export type LifeGym = { id: string; name: string; created_at: Date; rz_status: string; rz_current_end: Date | null; rz_ending: boolean; rz_subscription_id: string | null; deletion_requested_at: Date | null };

const IST = (col: string) => `to_char(${col} at time zone 'Asia/Kolkata', 'YYYY-MM-DD')`;
const appLink = (path: string) => (process.env.APP_URL ? `\n\n${process.env.APP_URL}${path}` : "");

// ---------- "download everything": the same files the app offers, as email attachments ----------

export async function dataFiles(gymId: string, label: string): Promise<Attachment[]> {
  const [members, payments, expenses, trials] = await Promise.all([
    q<any>("select number, name, phone, email, to_char(dob,'YYYY-MM-DD') dob, address, status, plan, last_amount, to_char(due_date,'YYYY-MM-DD') due, to_char(joined_at,'YYYY-MM-DD') joined, notes from members where gym_id = $1 order by number", [gymId]),
    q<any>(`select ${IST("p.paid_at")} paid, m.number, m.name, m.phone, p.amount, p.method, p.months from payments p join members m on m.id = p.member_id where p.gym_id = $1 order by p.paid_at`, [gymId]),
    q<any>("select to_char(spent_on,'YYYY-MM-DD') d, category, note, amount from expenses where gym_id = $1 order by spent_on", [gymId]),
    q<any>(`select ${IST("created_at")} asked, name, phone, email, shift, status from trials where gym_id = $1 order by created_at`, [gymId]),
  ]);
  const f = (name: string, csv: string): Attachment => ({ filename: `${name}-${label}.csv`, content: csv });
  return [
    f("members", toCsv(["Member number", "Name", "Phone", "Email", "Date of birth", "Address", "Status", "Plan", "Last amount (INR)", "Next due", "Joined", "Staff notes"], members.map((r) => [r.number, r.name, r.phone, r.email, r.dob, r.address, r.status, r.plan, r.last_amount, r.due, r.joined, r.notes]))),
    f("payments", toCsv(["Date", "Member number", "Name", "Phone", "Amount (INR)", "Method", "Months paid for"], payments.map((r) => [r.paid, r.number, r.name, r.phone, r.amount, r.method, r.months]))),
    f("expenses", toCsv(["Date", "Category", "Note", "Amount (INR)"], expenses.map((r) => [r.d, r.category, r.note, r.amount]))),
    f("free-trials", toCsv(["Asked on", "Name", "Phone", "Email", "Shift", "Status"], trials.map((r) => [r.asked, r.name, r.phone, r.email, r.shift, r.status]))),
  ];
}

// ---------- erasing ----------

/** Cancels the Razorpay subscription right now (not at the end of the period). Best effort: a gym already cancelled is fine. */
export async function cancelNow(subId: string | null): Promise<boolean> {
  if (!billingOn() || !subId) return true;
  try {
    await rz("POST", `/subscriptions/${encodeURIComponent(subId)}/cancel`, { cancel_at_cycle_end: 0 });
    return true;
  } catch (e) {
    console.error("[lifecycle] razorpay cancel failed", subId, e); // already cancelled or finished also lands here; the daily resync shows the real state
    return false;
  }
}

/** Removes the gym and everything that belongs to it (members, payments, photos, staff, logs). Billing events stay, without the gym. */
export async function eraseGym(gymId: string): Promise<void> {
  const g = await one<{ rz_subscription_id: string | null; rz_status: string }>("select rz_subscription_id, rz_status from gyms where id = $1", [gymId]);
  if (g && ["active", "authenticated", "pending", "paused", "halted"].includes(g.rz_status)) await cancelNow(g.rz_subscription_id);
  await q("delete from gyms where id = $1", [gymId]);
}

// ---------- once-only markers (job_runs) ----------

const markedAt = async (gymId: string, job: string, period: string) => (await one<{ ran_at: Date }>("select ran_at from job_runs where gym_id = $1 and job = $2 and period = $3", [gymId, job, period]))?.ran_at ?? null;
const mark = (gymId: string, job: string, period: string) => q("insert into job_runs (gym_id, job, period) values ($1,$2,$3) on conflict do nothing", [gymId, job, period]);

const LIFE = "lifecycle";

/** Emails the owners; the marker is only written when the provider accepted the email, so a failure is retried tomorrow. */
async function warn(g: LifeGym, key: string, subject: string, body: string, files?: Attachment[]): Promise<boolean> {
  if (await markedAt(g.id, LIFE, key)) return false;
  if (!(await emailOwners(g.id, subject, body, files))) return false;
  await mark(g.id, LIFE, key);
  return true;
}

const WARN_TEXT: Record<Warning, (g: string, since: string, erase: string) => { subject: string; lead: string }> = {
  "del-30": (g, since, erase) => ({ subject: `${g}: your gym data will be deleted on ${fmtDate(erase)}`, lead: `${g} has been view-only since ${fmtDate(since)} because the subscription is not paid. One month from now, on ${fmtDate(erase)}, all of the gym's data will be permanently deleted.` }),
  "del-7": (g, _s, erase) => ({ subject: `${g}: 7 days left before your gym data is deleted`, lead: `${g} is still view-only because the subscription is not paid. In 7 days, on ${fmtDate(erase)}, all of the gym's data will be permanently deleted.` }),
  "del-1": (g, _s, erase) => ({ subject: `${g}: your gym data will be deleted tomorrow`, lead: `${g} is still view-only because the subscription is not paid. Tomorrow, ${fmtDate(erase)}, all of the gym's data will be permanently deleted. This is the last email about it.` }),
};

// ---------- one gym ----------

/** Everything that depends on one gym's date. Returns what it did, for the log. `today` is an IST day (YYYY-MM-DD). */
export async function gymLifecycle(g: LifeGym, today: string, now = new Date()): Promise<string[]> {
  const did: string[] = [];

  // Owner asked to delete the account: switched off for 30 days, a last email with all the data the day before, then erased.
  if (g.deletion_requested_at) {
    const erase = accountEraseOn(istDate(g.deletion_requested_at));
    if (today >= addDays(erase, -1) && today < erase) {
      const files = (await markedAt(g.id, LIFE, `acct-final:${erase}`)) ? [] : await dataFiles(g.id, "all-data");
      if (await warn(g, `acct-final:${erase}`, `${g.name}: your gym data is deleted tomorrow`, `You asked us to delete the ${g.name} account. Everything is deleted on ${fmtDate(erase)}. Your data is attached one last time as CSV files, which open in Excel or Google Sheets. To keep the gym, log in before then and press Restore.${appLink("/gym/login")}`, files)) did.push("acct-final");
    }
    if (today >= erase) { await eraseGym(g.id); did.push("erased"); } // the emails are a courtesy: a failed one never stops the erase
    return did; // a switched-off gym gets nothing else
  }

  if (billingOn()) {
    const access = hasAccess(g.rz_status, g.rz_current_end, now, g.rz_ending);
    if (access) {
      // paid period over, grace days running: tell the owner on the first day and on the last
      if (g.rz_current_end && now >= g.rz_current_end) {
        const end = istDate(g.rz_current_end);
        const lock = addDays(end, 5);
        for (const w of graceWarningsDue(end, today)) {
          const last = w === "grace-2";
          if (await warn(g, `${w}:${end}`, last ? `${g.name}: last day before the app turns view-only` : `${g.name}: your subscription payment is due`,
            `The paid period for ${g.name} ended on ${fmtDate(end)} and the payment has not come through. The app keeps working until ${fmtDate(addDays(lock, -1))}${last ? ", which is today" : ""}. After that it is view-only: you can still see everything and download it, but you cannot add or change anything. Open Billing to fix the payment and nothing changes.${appLink("/gym/app/billing")}`)) did.push(w);
        }
      }
    } else {
      const since = viewOnlyFrom({ status: g.rz_status, end: g.rz_current_end, ending: g.rz_ending, createdAt: g.created_at });
      if (since) {
        const erase = eraseOn(since);
        const markerOf = (w: Warning) => `${w}:${erase}`;
        const due = today >= erase ? [] : dueWarnings(erase, today);
        const next = due.at(-1) ?? null;
        for (const w of due.slice(0, -1)) await mark(g.id, LIFE, markerOf(w)); // missed earlier ones (or just switched on): only the most urgent is sent
        if (next) {
          const t = WARN_TEXT[next](g.name, since, erase);
          const files = next === "del-1" ? await dataFiles(g.id, "all-data") : undefined;
          if (await warn(g, markerOf(next), t.subject, `${t.lead}\n\nTo keep everything and get full access back, subscribe again under Billing. Paying at any time before then restores the gym exactly as it was.${appLink("/gym/app/billing")}\n\nTo save a copy of your data first, open Settings and use Download your data.${files ? " The files are also attached to this email." : ""}${appLink("/gym/app/settings")}`, files)) did.push(next);
        } else if (today >= erase) {
          await eraseGym(g.id); // the warnings are a courtesy: whether or not they were delivered, the day has come
          did.push("erased");
          return did;
        }
      }
    }
  }

  did.push(...(await cleanTrials(g.id, today)));
  return did;
}

/** Free-trial requests: converted ones go a month after they became members; old unanswered ones are deleted 2 weeks after the owner was asked. */
async function cleanTrials(gymId: string, today: string): Promise<string[]> {
  const rows = await q<{ id: string; status: string; kept: boolean; created: string; converted: string | null }>(
    `select id, status, kept, ${IST("created_at")} created, ${IST("converted_at")} converted from trials where gym_id = $1`, [gymId]);
  const ids = rows.filter((t) => trialStage(t, today) === "delete").map((t) => t.id);
  if (!ids.length) return [];
  await q("delete from trials where gym_id = $1 and id = any($2::uuid[])", [gymId, ids]);
  return [`trials:${ids.length}`];
}

// ---------- whole database ----------

/** Old log rows. The yearly-archive records stay: they prove a financial year was emailed, which the 18-month payment clean-up depends on. */
export async function cleanLogs(today: string): Promise<{ audit: number; email: number; jobs: number }> {
  const logs = monthsAgo(today, LOG_MONTHS), jobs = monthsAgo(today, JOB_RUN_MONTHS);
  const [a, e, j] = await Promise.all([
    q("delete from audit_log where created_at < $1::date returning id", [logs]),
    q("delete from email_log where created_at < $1::date returning id", [logs]),
    q("delete from job_runs where ran_at < $1::date and job <> 'yearly-csv' returning job", [jobs]),
  ]);
  return { audit: a.length, email: e.length, jobs: j.length };
}

/** Masked Spotter AI questions, emailed to Phaseline once a week and then deleted. Nothing in the rows says which gym asked. */
export async function sendTrainingQuestions(): Promise<number> {
  const to = process.env.TRAINING_EMAIL;
  if (!to) return 0;
  const rows = await q<{ id: string; question: string; d: string }>(`select id, question, ${IST("created_at")} d from spotter_questions order by id limit 5000`);
  if (!rows.length) return 0;
  const csv = toCsv(["Date", "Question"], rows.map((r) => [r.d, r.question]));
  const ok = await sendEmail(null, to, `Spotter AI questions, ${rows.length}`, `${rows.length} questions from this week. Names, member numbers, phone numbers and emails were masked before saving. No gym is named.`, { filename: "spotter-questions.csv", content: csv }, false);
  if (!ok) return 0; // keep them until a send goes through
  await q("delete from spotter_questions where id = any($1::bigint[])", [rows.map((r) => r.id)]);
  return rows.length;
}
