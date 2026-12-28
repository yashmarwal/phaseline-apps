import { inr } from "@/lib/format";
import { deleteMember } from "@/app/gym/app/members/actions";

/** Permanent delete, behind a plain "are you sure" step that needs no JavaScript. Owner only (the action checks it too). */
export default function DeleteMember({ id, name, payments, back }: { id: string; name: string; payments?: { count: number; total: number }; back?: "alerts" }) {
  return (
    <details className="group">
      <summary className="btn btn-sm btn-danger list-none">Delete</summary>
      <form action={deleteMember} className="card mt-2 max-w-sm space-y-3 p-3">
        <input type="hidden" name="id" value={id} />
        {back && <input type="hidden" name="back" value={back} />}
        <p className="text-sm">
          Delete <b>{name}</b> for good?{" "}
          {payments ? (payments.count ? `Their ${payments.count} payment${payments.count === 1 ? "" : "s"} (${inr(payments.total)}) are deleted too, so your revenue totals go down by that amount.` : "They have no payments recorded.") : "Their payments are deleted too, so your revenue totals go down."}{" "}
          This cannot be undone.
        </p>
        <button className="btn btn-sm btn-primary w-full">Yes, delete {name}</button>
      </form>
    </details>
  );
}
