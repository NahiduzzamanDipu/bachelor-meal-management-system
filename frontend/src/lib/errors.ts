import { isAxiosError } from "axios";

export function getApiErrorMessage(err: unknown, fallback = "Something went wrong") {
  if (!isAxiosError(err)) return fallback;
  const data = err.response?.data;
  if (typeof data === "object" && data && "message" in data) {
    const msg = (data as { message?: unknown }).message;
    if (typeof msg === "string" && msg.trim().length > 0) return msg;
  }
  return fallback;
}
