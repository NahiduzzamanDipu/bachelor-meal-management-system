export function startOfDayUtc(date) {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

export function addDaysUtc(date, days) {
  const d = startOfDayUtc(date);
  d.setUTCDate(d.getUTCDate() + Number(days));
  return d;
}

export function startOfMonthUtc(year, monthIndex0) {
  return new Date(Date.UTC(year, monthIndex0, 1, 0, 0, 0, 0));
}

export function endOfMonthUtc(year, monthIndex0) {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0, 23, 59, 59, 999));
}

export function parseYearMonth(query) {
  const year = Number(query.year);
  const month = Number(query.month); // 1-12
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  return { year, monthIndex0: month - 1 };
}

