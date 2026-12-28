import "server-only";
import { one, q, tx } from "@/lib/db";
import { addDays, istDate, monthRange } from "@/lib/fees-logic";

export type MemberRow = {
  id: string; number: string; name: string; phone: string; email: string | null; dob: string | null; address: string | null;
  plan: string | null; last_amount: number | null; due_date: string | null; joined_at: string; status: "active" | "paused" | "left"; notes: string | null; photo_v: number;
};

export const MEMBER_COLS = "id, number, name, phone, email, dob, address, plan, last_amount, due_date, joined_at, status, notes, photo_v";

export const FILTERS = [
  { id: "all", label: "All" },
  { id: "fee", label: "Fee due" },
  { id: "unpaid", label: "Unpaid" },
  { id: "soon", label: "Due soon" },
  { id: "new", label: "New this month" },
  { id: "paused", label: "Paused" },
  { id: "left", label: "Left" },
] as const;
export type FilterId = (typeof FILTERS)[number]["id"];
export const isFilter = (s: string | undefined): s is FilterId => FILTERS.some((f) => f.id === s);

const like = (s: string) => `%${s.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

export async function listMembers(gymId: string, opts: { q?: string; filter?: FilterId }, limit = 200) {
  const today = istDate();
  const where: string[] = ["gym_id = $1"];
  const args: unknown[] = [gymId];
  const arg = (v: unknown) => (args.push(v), `$${args.length}`);

  const term = (opts.q ?? "").trim().slice(0, 60);
  switch (opts.filter ?? "all") {
    case "all": if (!term) where.push("status <> 'left'"); break; // a search also finds members who left, so a returning member can be found
    case "paused": where.push("status = 'paused'"); break;
    case "left": where.push("status = 'left'"); break;
    case "unpaid": where.push(`status = 'active' and (due_date is null or due_date < ${arg(today)})`); break;
    case "fee": where.push(`status = 'active' and due_date <= ${arg(addDays(today, 3))}`); break; // overdue, or due in the next 3 days: everyone to collect from
    case "soon": where.push(`status = 'active' and due_date between ${arg(today)} and ${arg(addDays(today, 3))}`); break;
    case "new": where.push(`status <> 'left' and joined_at >= ${arg(monthRange(today).start)}`); break;
  }

  if (term) {
    let digits = term.replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2); // "+91 97000 00005" finds 9700000005
    else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    const parts = [`name ilike ${arg(like(term))}`, `number ilike ${arg(like(term))}`];
    if (digits.length >= 3) parts.push(`phone like ${arg(like(digits))}`);
    where.push(`(${parts.join(" or ")})`);
  }

  const order = opts.filter === "unpaid" || opts.filter === "soon" || opts.filter === "fee" ? "due_date asc nulls first, lower(name)" : opts.filter === "new" ? "joined_at desc, lower(name)" : "lower(name), name";
  const rows = await q<MemberRow>(`select ${MEMBER_COLS} from members where ${where.join(" and ")} order by ${order} limit ${limit + 1}`, args);
  return { rows: rows.slice(0, limit), more: rows.length > limit };
}

export const getMember = (gymId: string, id: string) =>
  /^[0-9a-f-]{36}$/i.test(id) ? one<MemberRow>(`select ${MEMBER_COLS} from members where gym_id = $1 and id = $2`, [gymId, id]) : Promise.resolve(null);

/** The most members one gym can hold (every status counts; the owner can delete members who left to make room). Keeps one gym from growing without bound in the database. */
export const MAX_MEMBERS = 500;
export const MEMBER_LIMIT_MESSAGE = `This gym has reached the limit of ${MAX_MEMBERS} members. The owner can delete members who have left to make room.`;
export class MemberLimitError extends Error { constructor() { super(MEMBER_LIMIT_MESSAGE); } }
export const countMembers = async (gymId: string) => (await one<{ n: number }>("select count(*)::int n from members where gym_id = $1", [gymId]))?.n ?? 0;

/** Next number for this gym: prefix + per-gym counter. Retries if a hand-edited number already took the slot. */
export async function insertMember(gymId: string, f: Record<string, unknown>, photo: { buf: Buffer; type: string }, thumb: Buffer | null = null): Promise<string> {
  return tx(async (c) => {
    await c.query("select 1 from gyms where id = $1 for update", [gymId]); // one add at a time per gym, so two people adding together cannot both pass the check below
    const have = (await c.query("select count(*)::int n from members where gym_id = $1", [gymId])).rows[0].n;
    if (have >= MAX_MEMBERS) throw new MemberLimitError();
    for (let i = 0; i < 20; i++) {
      const g = await c.query("update gyms set member_counter = member_counter + 1 where id = $1 returning member_counter n, member_prefix p", [gymId]);
      const number = `${g.rows[0].p}-${g.rows[0].n}`;
      const taken = await c.query("select 1 from members where gym_id = $1 and number = $2", [gymId, number]);
      if (taken.rowCount) continue;
      const r = await c.query(
        `insert into members (gym_id, number, name, phone, email, dob, address, plan, last_amount, due_date, joined_at, notes, photo, photo_type, thumb)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,coalesce($11, (now() at time zone 'Asia/Kolkata')::date),$12,$13,$14,$15) returning id`,
        [gymId, number, f.name, f.phone, f.email, f.dob, f.address, f.plan, f.last_amount, f.due_date, f.joined_at, f.notes, photo.buf, photo.type, thumb],
      );
      return r.rows[0].id as string;
    }
    throw new Error("Could not allocate a member number");
  });
}
