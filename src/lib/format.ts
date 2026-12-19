/** Dates and money as people in India write them. */
const tag = (locale: string) => (locale === "hi" ? "hi-IN" : "en-IN");

export function formatRupees(paise: bigint, locale: string): string {
  return new Intl.NumberFormat(tag(locale), { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(
    Number(paise) / 100,
  );
}

/** For DATE columns, which hold midnight UTC. */
export function formatDate(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export function formatDateTime(instant: Date, locale: string): string {
  return new Intl.DateTimeFormat(tag(locale), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(instant);
}

/** The value a <input type="date"> expects. */
export function dateInput(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : "";
}
