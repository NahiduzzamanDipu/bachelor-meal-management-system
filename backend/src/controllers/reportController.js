import { StatusCodes } from "http-status-codes";
import { Meal } from "../models/Meal.js";
import { Cost } from "../models/Cost.js";
import { User } from "../models/User.js";
import { Membership } from "../models/Membership.js";
import { ApiError } from "../utils/apiError.js";
import { parseYearMonth, startOfMonthUtc, endOfMonthUtc } from "../utils/dates.js";
import { toCsv } from "../utils/csv.js";

export async function monthlyCsv(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;

  const ym = parseYearMonth(req.query);
  if (!ym) throw new ApiError("year and month are required (month 1-12)", StatusCodes.BAD_REQUEST);

  const from = startOfMonthUtc(ym.year, ym.monthIndex0);
  const to = endOfMonthUtc(ym.year, ym.monthIndex0);

  const members = await Membership.find({ groupId }).lean();
  const userIds = members.map((m) => m.userId);
  const users = await User.find({ _id: { $in: userIds } }).select("name phone email").lean();

  const mealAgg = await Meal.aggregate([
    { $match: { groupId, date: { $gte: from, $lte: to } } },
    { $group: { _id: "$userId", meals: { $sum: "$total" } } }
  ]);
  const costAgg = await Cost.aggregate([
    { $match: { groupId, date: { $gte: from, $lte: to } } },
    { $group: { _id: "$paidBy", paid: { $sum: "$amount" } } }
  ]);

  const mealsByUser = new Map(mealAgg.map((x) => [String(x._id), x.meals]));
  const paidByUser = new Map(costAgg.map((x) => [String(x._id), x.paid]));

  const headers = ["Name", "Phone", "Email", "Meals", "Paid"];
  const rows = users.map((u) => [
    u.name,
    u.phone,
    u.email,
    mealsByUser.get(String(u._id)) ?? 0,
    paidByUser.get(String(u._id)) ?? 0
  ]);

  const csv = toCsv({ headers, rows });
  const filename = `bachelor-mess-report-${ym.year}-${String(ym.monthIndex0 + 1).padStart(2, "0")}.csv`;

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  return res.status(StatusCodes.OK).send(csv);
}

