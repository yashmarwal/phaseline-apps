import Link from "next/link";
import PaymentRowActions from "./PaymentRowActions";
import { fmtDate, inr } from "@/lib/format";
import { planLabel, type Months } from "@/lib/fees-logic";
import type { PaymentRow } from "@/lib/payments";

const METHOD = { upi: "UPI", cash: "Cash", manual: "Other" } as const;

export default function PaymentList({ rows, owner, showMember = true }: { rows: PaymentRow[]; owner: boolean; showMember?: boolean }) {
  return (
    <>
      <ul className="space-y-2 lg:hidden">
        {rows.map((p) => (
          <li key={p.id} className="card flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              {showMember && <Link prefetch={false} href={`/gym/app/members/${p.member_id}`} className="block truncate py-2.5 font-medium">{p.member_name}</Link>}
              <p className="text-sm text-mute">{planLabel(p.months as Months)} · {METHOD[p.method]} · {fmtDate(p.paid_at)}</p>
            </div>
            <span className="font-semibold tabular-nums">{inr(p.amount)}</span>
            {owner && <PaymentRowActions p={p} />}
          </li>
        ))}
      </ul>

      <div className="card hidden overflow-hidden lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-canvas text-mute">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Date</th>
              {showMember && <th scope="col" className="px-4 py-3 font-medium">Member</th>}
              <th scope="col" className="px-4 py-3 font-medium">Covers</th>
              <th scope="col" className="px-4 py-3 font-medium">Paid by</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Amount</th>
              {owner && <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-2.5 text-mute">{fmtDate(p.paid_at)}</td>
                {showMember && <td className="px-4 py-2.5"><Link prefetch={false} href={`/gym/app/members/${p.member_id}`} className="font-medium">{p.member_name}</Link> <span className="text-mute">{p.member_number}</span></td>}
                <td className="px-4 py-2.5">{planLabel(p.months as Months)}</td>
                <td className="px-4 py-2.5">{METHOD[p.method]}</td>
                <td className="px-4 py-2.5 text-right font-medium tabular-nums">{inr(p.amount)}</td>
                {owner && <td className="px-4 py-2.5"><div className="flex justify-end"><PaymentRowActions p={p} /></div></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
