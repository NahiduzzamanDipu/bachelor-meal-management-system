import { StatusCodes } from "http-status-codes";
import { Meal } from "../models/Meal.js";
import { Cost } from "../models/Cost.js";
import { Membership } from "../models/Membership.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/apiError.js";
import { parseYearMonth, startOfMonthUtc, endOfMonthUtc, startOfDayUtc } from "../utils/dates.js";
import { round2 } from "../utils/calc.js";

export async function dashboard(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;

  const ym = parseYearMonth(req.query);
  const now = new Date();
  const year = ym?.year ?? now.getUTCFullYear();
  const monthIndex0 = ym?.monthIndex0 ?? now.getUTCMonth();
  const from = startOfMonthUtc(year, monthIndex0);
  const to = endOfMonthUtc(year, monthIndex0);

  const today = startOfDayUtc(now);

  const members = await Membership.find({ groupId }).lean();
  const userIds = members.map((m) => m.userId);
  const users = await User.find({ _id: { $in: userIds } }).select("name phone email").lean();

  const [mealTotals, costTotals, todayMealsAgg, todayCostsAgg, myTodayMeal] = await Promise.all([
    Meal.aggregate([
      { $match: { groupId, date: { $gte: from, $lte: to } } },
      { $group: { _id: "$userId", meals: { $sum: "$total" } } }
    ]),
    Cost.aggregate([
      { $match: { groupId, date: { $gte: from, $lte: to } } },
      { $group: { _id: "$paidBy", paid: { $sum: "$amount" } } }
    ]),
    Meal.aggregate([
      { $match: { groupId, date: today } },
      { $group: { _id: null, totalMealsToday: { $sum: "$total" } } }
    ]),
    Cost.aggregate([
      { $match: { groupId, date: today } },
      { $group: { _id: null, totalCostToday: { $sum: "$amount" } } }
    ]),
    Meal.findOne({ groupId, userId: req.user._id, date: today }).lean()
  ]);

  const totalMeals = mealTotals.reduce((s, x) => s + (x.meals ?? 0), 0);
  const totalCost = costTotals.reduce((s, x) => s + (x.paid ?? 0), 0);
  const mealRate = totalMeals > 0 ? totalCost / totalMeals : 0;

  const mealsByUser = new Map(mealTotals.map((x) => [String(x._id), x.meals]));
  const paidByUser = new Map(costTotals.map((x) => [String(x._id), x.paid]));

  const balances = users.map((u) => {
    const meals = mealsByUser.get(String(u._id)) ?? 0;
    const paid = paidByUser.get(String(u._id)) ?? 0;
    const cost = meals * mealRate;
    const balance = paid - cost;
    return {
      userId: u._id,
      name: u.name,
      phone: u.phone,
      meals: round2(meals),
      paid: round2(paid),
      cost: round2(cost),
      balance: round2(balance)
    };
  });

  balances.sort((a, b) => b.balance - a.balance);

  const totalMealsToday = todayMealsAgg?.[0]?.totalMealsToday ?? 0;
  const totalCostToday = todayCostsAgg?.[0]?.totalCostToday ?? 0;

  return res.json({
    success: true,
    data: {
      period: { year, month: monthIndex0 + 1 },
      totals: {
        totalMeals: round2(totalMeals),
        totalCost: round2(totalCost),
        mealRate: round2(mealRate),
        totalMealsToday: round2(totalMealsToday),
        totalCostToday: round2(totalCostToday)
      },
      balances,
      notifications: {
        mealNotAddedToday: !myTodayMeal
      }
    }
  });
}

