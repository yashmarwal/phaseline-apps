import "server-only";
import { q } from "@/lib/db";
import { brandPlainText, LOGO_CID, withHostedLogo } from "@/lib/mail-html";
import { MAIL_LOGO_BASE64 } from "@/lib/mail-logo";

export type Attachment = { filename: string; content: string };

/**
 * Email to gym owners only (the app never writes to members).
 * Every email is stored in email_log. With RESEND_API_KEY set it is also sent; without it, it is only logged,
 * which is how local development works. Returns true only when the provider accepted it.
 */
export async function sendEmail(gymId: string | null, to: string, subject: string, body: string, attachments: Attachment | Attachment[] = [], keepBody = true, html?: string): Promise<boolean> {
  const files = Array.isArray(attachments) ? attachments : [attachments];
  // keepBody false: the log keeps who and when, not the text (password-reset links must not sit in the database)
  const row = await q<{ id: number }>("insert into email_log (gym_id, to_email, subject, body) values ($1,$2,$3,$4) returning id", [gymId, to, subject, keepBody ? body : "(text not kept)"]);
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email not sent: no RESEND_API_KEY] to=${to} subject=${subject}`);
    return false;
  }
  try {
    const page = html ?? brandPlainText(subject, body); // every email is branded; the plain text stays for phones and filters that prefer it
    const send = (inlineLogo: boolean) => fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || "Phaseline Apps <onboarding@resend.dev>",
        to,
        subject,
        text: body,
        html: inlineLogo ? page : withHostedLogo(page),
        attachments: [
          ...(inlineLogo ? [{ filename: "spotter-os.png", content: MAIL_LOGO_BASE64, content_type: "image/png", content_id: LOGO_CID }] : []),
          ...files.map((a) => ({ filename: a.filename, content: Buffer.from(a.content, "utf8").toString("base64") })),
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });
    let r = await send(true);
    if (!r.ok && r.status >= 400 && r.status < 500 && r.status !== 429) { console.error("[email] provider refused the inline logo, sending with the hosted one", r.status, await r.text()); r = await send(false); }
    if (r.ok) await q("update email_log set sent = true where id = $1", [row[0].id]);
    else console.error("[email] provider said", r.status, await r.text());
    return r.ok;
  } catch (e) {
    console.error("[email] failed", e);
    return false;
  }
}

/** Sends to every owner of the gym. True if at least one owner's copy was accepted. */
export async function emailOwners(gymId: string, subject: string, body: string, attachments?: Attachment | Attachment[], html?: string): Promise<boolean> {
  const owners = await q<{ email: string }>("select email from users where gym_id = $1 and role = 'owner'", [gymId]);
  const results = await Promise.all(owners.map((o) => sendEmail(gymId, o.email, subject, body, attachments, true, html)));
  return results.some(Boolean);
}
