import { q } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { fmtDate } from "@/lib/format";
import { AddStaff, ResetPassword } from "./StaffForms";
import { removeStaff } from "./actions";

export const metadata = { title: "Staff" };

export default async function Staff() {
  const s = await requireOwner({ view: true });
  const users = await q<{ id: string; name: string; email: string; role: string; created: string }>("select id, name, email, role, to_char(created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD') created from users where gym_id = $1 order by role desc, name", [s.gym.id]);
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="h1">Staff</h1>
        <p className="muted">Front desk staff can add members and record payments. They cannot see revenue or change settings, payments or staff. Everything they do is written to the activity log.</p>
      </div>
      <div data-write><AddStaff /></div>
      <ul className="card divide-y divide-line">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="font-medium [overflow-wrap:anywhere]">{u.name}{u.id === s.user.id && <span className="muted"> (you)</span>}</p>
              <p className="muted [overflow-wrap:anywhere]">{u.email} · {u.role === "owner" ? "Owner" : "Front desk"} · since {fmtDate(u.created)}</p>
            </div>
            {u.role === "front_desk" && (
              <form action={removeStaff} data-write><input type="hidden" name="id" value={u.id} /><button className="btn btn-sm" aria-label={`Remove ${u.name}`}>Remove</button></form>
            )}
            {u.role === "front_desk" && <span data-write><ResetPassword id={u.id} name={u.name} /></span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
