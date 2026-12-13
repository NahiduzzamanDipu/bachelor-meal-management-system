import { StatusCodes } from "http-status-codes";
import { ApiError } from "./apiError.js";

export function startOfDayUtc(date) {
  if (date === null || date === undefined || date === "" || typeof date === "boolean") {
    throw new ApiError("Invalid date", StatusCodes.BAD_REQUEST);
  }
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) {
    throw new ApiError("Invalid date", StatusCodes.BAD_REQUEST);
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

export function addDaysUtc(date, days) {
  const offset = Number(days);
  if (!Number.isFinite(offset)) {
    throw new ApiError("Invalid day offset", StatusCodes.BAD_REQUEST);
  }
  const d = startOfDayUtc(date);
  d.setUTCDate(d.getUTCDate() + Math.trunc(offset));
  return d;
}

export function startOfMonthUtc(year, monthIndex0) {
  return new Date(Date.UTC(year, monthIndex0, 1, 0, 0, 0, 0));
}

export function endOfMonthUtc(year, monthIndex0) {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0, 23, 59, 59, 999));
}

export function parseYearMonth(query) {
  if (!query || query.year === undefined || query.month === undefined) {
    return null;
  }
  const rawYear = String(query.year).trim();
  const rawMonth = String(query.month).trim();
  if (!rawYear || !rawMonth) return null;

  const year = Number(rawYear);
  const month = Number(rawMonth); // 1-12
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    year < 1970 ||
    year > 2100 ||
    month < 1 ||
    month > 12
  ) {
    return null;
  }
  return { year, monthIndex0: month - 1 };
}

