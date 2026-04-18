import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { Meal } from "../models/Meal.js";
import { Group } from "../models/Group.js";
import { Membership } from "../models/Membership.js";
import { ApiError } from "../utils/apiError.js";
import { parseYearMonth, startOfMonthUtc, endOfMonthUtc, startOfDayUtc } from "../utils/dates.js";

async function requireMealManager(userId, groupId) {
  const group = await Group.findById(groupId).select("mealManagerId");
  if (!group) throw new ApiError("Group not found", StatusCodes.NOT_FOUND);
  if (String(group.mealManagerId) !== String(userId)) {
    throw new ApiError("Only Meal Manager can perform this action", StatusCodes.FORBIDDEN);
  }
}

export const upsertMealSchema = z.object({
  body: z.object({
    date: z.string().min(8),
    breakfast: z.number().min(0).optional(),
    lunch: z.number().min(0).optional(),
    dinner: z.number().min(0).optional(),
    total: z.number().min(0).optional()
  })
});

export const upsertMealForUserSchema = z.object({
  body: z.object({
    userId: z.string().min(10),
    date: z.string().min(8),
    breakfast: z.number().min(0).optional(),
    lunch: z.number().min(0).optional(),
    dinner: z.number().min(0).optional(),
    total: z.number().min(0).optional()
  })
});

export async function upsertMyMeal(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  const userId = req.user._id;

  const d = startOfDayUtc(req.body.date);
  const breakfast = Number(req.body.breakfast ?? 0);
  const lunch = Number(req.body.lunch ?? 0);
  const dinner = Number(req.body.dinner ?? 0);

  const total =
    req.body.total !== undefined ? Number(req.body.total) : breakfast + lunch + dinner;

  const meal = await Meal.findOneAndUpdate(
    { groupId, userId, date: d },
    { $set: { date: d, breakfast, lunch, dinner, total } },
    { upsert: true, new: true, runValidators: true }
  );

  return res.status(StatusCodes.CREATED).json({ success: true, data: meal });
}

export async function upsertMealForUser(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  await requireMealManager(req.user._id, groupId);

  const targetUserId = req.body.userId;
  const membership = await Membership.findOne({ groupId, userId: targetUserId });
  if (!membership) throw new ApiError("Target user is not in your group", StatusCodes.NOT_FOUND);

  const d = startOfDayUtc(req.body.date);
  const breakfast = Number(req.body.breakfast ?? 0);
  const lunch = Number(req.body.lunch ?? 0);
  const dinner = Number(req.body.dinner ?? 0);
  const total = req.body.total !== undefined ? Number(req.body.total) : breakfast + lunch + dinner;

  const meal = await Meal.findOneAndUpdate(
    { groupId, userId: targetUserId, date: d },
    { $set: { date: d, breakfast, lunch, dinner, total } },
    { upsert: true, new: true, runValidators: true }
  );

  return res.status(StatusCodes.CREATED).json({ success: true, data: meal });
}

export async function listDailyMeals(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  const date = startOfDayUtc(req.query.date ?? new Date().toISOString());

  const meals = await Meal.find({ groupId, date }).populate("userId", "name phone");
  return res.json({ success: true, data: meals });
}

export async function listMonthlyMeals(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  const ym = parseYearMonth(req.query);
  const now = new Date();
  const year = ym?.year ?? now.getUTCFullYear();
  const monthIndex0 = ym?.monthIndex0 ?? now.getUTCMonth();

  const from = startOfMonthUtc(year, monthIndex0);
  const to = endOfMonthUtc(year, monthIndex0);

  const agg = await Meal.aggregate([
    { $match: { groupId, date: { $gte: from, $lte: to } } },
    { $group: { _id: "$userId", totalMeals: { $sum: "$total" } } },
    {
      $lookup: {
        from: "users",
        localField: "_id",
        foreignField: "_id",
        as: "user"
      }
    },
    { $unwind: "$user" },
    {
      $project: {
        _id: 1,
        totalMeals: 1,
        user: { _id: "$user._id", name: "$user.name", phone: "$user.phone", email: "$user.email" }
      }
    },
    { $sort: { totalMeals: -1 } }
  ]);

  return res.json({ success: true, data: agg });
}

export const deleteMealSchema = z.object({
  params: z.object({
    mealId: z.string().min(10)
  })
});

export async function deleteMyMeal(req, res) {
  const meal = await Meal.findById(req.params.mealId);
  if (!meal) throw new ApiError("Meal not found", StatusCodes.NOT_FOUND);

  const isOwner = String(meal.userId) === String(req.user._id);
  const isManager = req.user.groupId ? (await Group.findById(req.user.groupId).select("mealManagerId").lean()) : null;
  const managerOk = isManager && String(isManager.mealManagerId) === String(req.user._id);

  if (!isOwner && !managerOk) throw new ApiError("You can only delete your own meal", StatusCodes.FORBIDDEN);
  if (req.user.groupId && String(meal.groupId) !== String(req.user.groupId)) {
    throw new ApiError("Wrong group", StatusCodes.FORBIDDEN);
  }

  await Meal.deleteOne({ _id: meal._id });
  return res.json({ success: true, message: "Meal deleted" });
}

