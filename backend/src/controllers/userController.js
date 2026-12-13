import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { User } from "../models/User.js";
import { Meal } from "../models/Meal.js";
import { Cost } from "../models/Cost.js";
import { ApiError } from "../utils/apiError.js";
import { parseYearMonth, startOfMonthUtc, endOfMonthUtc } from "../utils/dates.js";
import { round2 } from "../utils/calc.js";
import { serializeUser } from "../utils/serializeUser.js";

export async function me(req, res) {
  return res.json({ success: true, data: serializeUser(req.user) });
}

export const updateMeSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().min(6).max(30).optional()
  })
});

export async function updateMe(req, res) {
  const updates = {};
  if (req.body.name !== undefined) updates.name = req.body.name.trim();
  if (req.body.phone !== undefined) updates.phone = req.body.phone.trim();

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true
  }).select("-passwordHash");

  if (!user) throw new ApiError("User not found", StatusCodes.NOT_FOUND);
  return res.json({ success: true, data: serializeUser(user) });
}

export async function myStats(req, res) {
  if (!req.user.groupId) {
    return res.json({
      success: true,
      data: { totalMeals: 0, totalCost: 0, balance: 0, mealRate: 0 }
    });
  }

  const ym = parseYearMonth(req.query);
  const now = new Date();
  const year = ym?.year ?? now.getUTCFullYear();
  const monthIndex0 = ym?.monthIndex0 ?? now.getUTCMonth();

  const from = startOfMonthUtc(year, monthIndex0);
  const to = endOfMonthUtc(year, monthIndex0);

  const groupId = req.user.groupId;
  const userId = req.user._id;

  const [mealAgg] = await Meal.aggregate([
    { $match: { groupId, date: { $gte: from, $lte: to } } },
    { $group: { _id: null, totalMeals: { $sum: "$total" } } }
  ]);

  const [costAgg] = await Cost.aggregate([
    { $match: { groupId, date: { $gte: from, $lte: to } } },
    { $group: { _id: null, totalCost: { $sum: "$amount" } } }
  ]);

  const [myMealAgg] = await Meal.aggregate([
    { $match: { groupId, userId, date: { $gte: from, $lte: to } } },
    { $group: { _id: null, myMeals: { $sum: "$total" } } }
  ]);

  const [myPaidAgg] = await Cost.aggregate([
    { $match: { groupId, paidBy: userId, date: { $gte: from, $lte: to } } },
    { $group: { _id: null, myPaid: { $sum: "$amount" } } }
  ]);

  const totalMeals = mealAgg?.totalMeals ?? 0;
  const totalCost = costAgg?.totalCost ?? 0;
  const myMeals = myMealAgg?.myMeals ?? 0;
  const myPaid = myPaidAgg?.myPaid ?? 0;

  const mealRate = totalMeals > 0 ? totalCost / totalMeals : 0;
  const myCost = mealRate * myMeals;
  const balance = myPaid - myCost; // positive means receive, negative means owe

  return res.json({
    success: true,
    data: {
      totalMeals: round2(myMeals),
      totalCost: round2(myPaid),
      mealRate: round2(mealRate),
      balance: round2(balance)
    }
  });
}

