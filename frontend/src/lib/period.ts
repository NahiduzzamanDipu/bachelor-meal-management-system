export function currentUtcYearMonth() {
  const now = new Date();
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
}

export function toMonthLabel(year: number, month: number) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || year < 1970 || month < 1 || month > 12) {
    return "Invalid period";
  }
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleString(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  });
}
