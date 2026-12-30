import "server-only";

/** The look of every email: a Spotter OS header, the message, and a small footer. Inline styles only, because email programs ignore stylesheets. */
const INK = "#1F2A3A";
const GOLD = "#D4B67A";
const GOLD_DEEP = "#624A1E";
const CREAM = "#FAF6EC";
const LINE = "#E4DCC9";

export const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The logo travels inside the email (content id below, attached by sendEmail). If the provider ever refuses that, sendEmail swaps in the public address on APP_URL. */
export const LOGO_CID = "spotter-logo";
const base = () => (process.env.APP_URL || "https://app.phaseline.in").replace(/\/+$/, "");

type Block = { text: string } | { button: { label: string; url: string } } | { code: string; note?: string } | { rows: [string, string][]; total?: [string, string] };

function renderBlock(b: Block): string {
  if ("rows" in b) {
    const cell = "padding:9px 0;border-bottom:1px solid " + LINE + ";font:14px/1.4 -apple-system,Segoe UI,Roboto,Arial,sans-serif;";
    const rows = b.rows.map(([k, v]) => `<tr><td style="${cell}color:#5C6068">${esc(k)}</td><td align="right" style="${cell}color:#2B2F36">${esc(v)}</td></tr>`).join("");
    const total = b.total ? `<tr><td style="padding:14px 0 4px;font:700 16px/1.3 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:${INK}">${esc(b.total[0])}</td><td align="right" style="padding:14px 0 4px;font:700 20px/1.3 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:${INK}">${esc(b.total[1])}</td></tr>` : "";
    return `<tr><td style="padding:8px 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}${total}</table></td></tr>`;
  }
  if ("code" in b)
    return `<tr><td style="padding:8px 32px 8px"><div style="text-align:center;background:${CREAM};border:1px solid ${LINE};border-radius:12px;padding:20px 12px">`
      + `<div style="font:700 36px/1.1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:10px;color:${INK};padding-left:10px">${esc(b.code)}</div>`
      + (b.note ? `<div style="font:14px/1.4 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#5C6068;margin-top:10px">${esc(b.note)}</div>` : "")
      + `</div></td></tr>`;
  if ("button" in b)
    return `<tr><td style="padding:8px 32px 8px"><a href="${esc(b.button.url)}" style="display:inline-block;background:${INK};color:#ffffff;text-decoration:none;font:600 16px/1 -apple-system,Segoe UI,Roboto,Arial,sans-serif;padding:14px 22px;border-radius:10px">${esc(b.button.label)}</a>`
      + `<div style="font:12px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#5C6068;margin-top:10px;word-break:break-all">If the button does not work, copy this address into your browser:<br>${esc(b.button.url)}</div></td></tr>`;
  return `<tr><td style="padding:6px 32px;font:16px/1.55 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#2B2F36">${esc(b.text).replace(/\n/g, "<br>")}</td></tr>`;
}

export function brandedEmail(opts: { preview?: string; heading?: string; blocks: Block[] }): string {
  const logo = `cid:${LOGO_CID}`;
  const rows = opts.blocks.map(renderBlock).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>`
    + `<body style="margin:0;padding:0;background:#EEF0F3">`
    + (opts.preview ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preview)}</div>` : "")
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF0F3"><tr><td align="center" style="padding:24px 12px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid ${LINE}">`
    + `<tr><td style="background:${INK};padding:22px 32px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>`
    + `<td style="vertical-align:middle"><img src="${esc(logo)}" width="48" height="27" alt="" style="display:block;border:0"></td>`
    + `<td style="vertical-align:middle;padding-left:12px;font:700 20px/1 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#ffffff;letter-spacing:-0.01em">Spotter OS</td>`
    + `</tr></table></td></tr>`
    + `<tr><td style="height:4px;background:${GOLD};font-size:0;line-height:0">&nbsp;</td></tr>`
    + (opts.heading ? `<tr><td style="padding:28px 32px 6px;font:700 22px/1.25 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:${INK}">${esc(opts.heading)}</td></tr>` : `<tr><td style="height:18px"></td></tr>`)
    + rows
    + `<tr><td style="padding:22px 32px 26px;font:12px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#5C6068;border-top:1px solid ${LINE}"><div style="margin-top:6px">Spotter OS, made by Phaseline Technologies.<br><a href="${esc(base())}/gym" style="color:${GOLD_DEEP}">${esc(base().replace(/^https?:\/\//, ""))}/gym</a></div></td></tr>`
    + `</table></td></tr></table></body></html>`;
}

/** Any plain-text email, in the same look: paragraphs stay paragraphs and a line that is only a web address becomes a button. */
export function brandPlainText(subject: string, body: string): string {
  const blocks: Block[] = body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => (/^https?:\/\/\S+$/.test(p) ? { button: { label: "Open the link", url: p } } : { text: p }));
  return brandedEmail({ heading: subject, blocks });
}

/** The email that carries a 6-digit code: the code is large and alone in its own box. */
export function otpEmail(opts: { name: string; code: string; what: string }): { subject: string; text: string; html: string } {
  const subject = `${opts.code} is your Spotter OS code`;
  const text = `Hi ${opts.name},\n\nYour code ${opts.what} is ${opts.code}.\n\nIt works for 10 minutes. If you did not ask for it, ignore this email. ${opts.what.startsWith("to log in") ? "Nobody can log in without it." : "Nothing is created until the code is entered."}`;
  const html = brandedEmail({
    preview: `${opts.code} is your Spotter OS code`,
    heading: `Your code, ${opts.name.split(" ")[0]}`,
    blocks: [
      { text: `Enter this code ${opts.what}.` },
      { code: opts.code, note: "Works for 10 minutes. Do not share it with anyone." },
      { text: opts.what.startsWith("to log in") ? "If you did not try to log in, ignore this email. Nobody can get in without this code, and you may want to change your password." : "If you did not ask for this, ignore this email. Nothing is created until the code is entered." },
    ],
  });
  return { subject, text, html };
}

export type Receipt = { gym: string; amountRupees: number; paidOn: string; periodFrom: string; periodTo: string; reference: string; method: string; seller: { name: string; address: string; gstin?: string; email: string } };

/** The payment receipt for a monthly subscription charge. It is a receipt, not a GST tax invoice, and says so only through its title. */
export function receiptEmail(r: Receipt): { subject: string; text: string; html: string } {
  const amount = "₹" + r.amountRupees.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(r.amountRupees) ? 0 : 2 });
  const subject = `Payment receipt: ${amount} for ${r.gym}`;
  const rows: [string, string][] = [
    ["Billed to", r.gym],
    ["Plan", "Spotter OS, monthly"],
    ["Period", `${r.periodFrom} to ${r.periodTo}`],
    ["Paid on", r.paidOn],
    ["Paid by", r.method],
    ["Payment reference", r.reference],
    ["Issued by", r.seller.name],
    ["Address", r.seller.address],
    ...(r.seller.gstin ? [["GSTIN", r.seller.gstin] as [string, string]] : []),
  ];
  const text = `Payment receipt\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\nAmount paid: ${amount}\n\nThis is the automatic monthly charge for your subscription. Questions: ${r.seller.email}`;
  const html = brandedEmail({
    preview: `We received ${amount} for ${r.gym}`,
    heading: "Payment receipt",
    blocks: [
      { text: `Thank you. Your monthly subscription payment was received.` },
      { rows, total: ["Amount paid", amount] },
      { text: `Questions about this payment? Write to ${r.seller.email}. You can also see the status under Billing in the app.` },
    ],
  });
  return { subject, text, html };
}

/** The same email with the logo loaded from the live site instead of from inside the message (the fallback). */
export const withHostedLogo = (html: string) => html.replace(`cid:${LOGO_CID}`, `${base()}/brand/spotter-os-mark-white.png`);
