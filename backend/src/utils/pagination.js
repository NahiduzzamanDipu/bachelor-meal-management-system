export function parsePagination(query, { defaultLimit = 10, minLimit = 5, maxLimit = 50 } = {}) {
  const rawPage = Number.parseInt(String(query?.page ?? ""), 10);
  const rawLimit = Number.parseInt(String(query?.limit ?? ""), 10);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const baseLimit = Number.isFinite(rawLimit) ? rawLimit : defaultLimit;
  const limit = Math.min(maxLimit, Math.max(minLimit, baseLimit));
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}
