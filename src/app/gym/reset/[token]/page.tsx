import Link from "next/link";
import { one } from "@/lib/db";
import { createHash } from "node:crypto";
import { ResetForm } from "../../AuthForms";
import AuthShell from "../../AuthShell";

export const metadata = { title: "Set a new password", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ok = await one("select 1 from password_resets where token_hash = $1 and used_at is null and expires_at > now()", [createHash("sha256").update(token).digest("hex")]);
  return (
    <AuthShell title="Set a new password">
      {ok ? <ResetForm token={token} /> : (
        <div className="space-y-3"><p role="alert" className="card p-4">This link has already been used or has expired.</p><Link prefetch={false} href="/gym/forgot" className="btn btn-primary">Get a new link</Link></div>
      )}
    </AuthShell>
  );
}
