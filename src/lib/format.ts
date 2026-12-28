export const inr = (n: number | null | undefined): string => (n == null ? "-" : `₹${Number(n).toLocaleString("en-IN")}`);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmtDate(d: string | Date | null | undefined): string {
  if (!d) return "-";
  const s = typeof d === "string" ? d.slice(0, 10) : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
  const [y, m, day] = s.split("-").map(Number);
  return `${day} ${MONTHS[m - 1]} ${y}`;
}

export const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
