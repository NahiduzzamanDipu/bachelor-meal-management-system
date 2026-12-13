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

const mealCountSchema = z.number().finite().min(0).optional();

export const upsertMealSchema = z.object({
  body: z.object({
    date: z.string().trim().min(8),
    breakfast: mealCountSchema,
    lunch: mealCountSchema,
    dinner: mealCountSchema,
    total: mealCountSchema
  })
});

export const upsertMealForUserSchema = z.object({
  body: z.object({
    userId: z.string().trim().min(10),
    date: z.string().trim().min(8),
    breakfast: mealCountSchema,
    lunch: mealCountSchema,
    dinner: mealCountSchema,
    total: mealCountSchema
  })
});

async function upsertMealEntry({ groupId, userId, body }) {
  const date = startOfDayUtc(body.date);
  const breakfast = Number(body.breakfast ?? 0);
  const lunch = Number(body.lunch ?? 0);
  const dinner = Number(body.dinner ?? 0);
  const total = body.total !== undefined ? Number(body.total) : breakfast + lunch + dinner;

  return Meal.findOneAndUpdate(
    { groupId, userId, date },
    { $set: { date, breakfast, lunch, dinner, total } },
    { upsert: true, new: true, runValidators: true }
  );
}

export async function upsertMyMeal(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const meal = await upsertMealEntry({
    groupId: req.user.groupId,
    userId: req.user._id,
    body: req.body
  });
  return res.status(StatusCodes.CREATED).json({ success: true, data: meal });
}

export async function upsertMealForUser(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  await requireMealManager(req.user._id, groupId);

  const targetUserId = req.body.userId.trim();
  const membership = await Membership.findOne({ groupId, userId: targetUserId });
  if (!membership) throw new ApiError("Target user is not in your group", StatusCodes.NOT_FOUND);

  const meal = await upsertMealEntry({
    groupId,
    userId: targetUserId,
    body: req.body
  });
  return res.status(StatusCodes.CREATED).json({ success: true, data: meal });
}

export async function listDailyMeals(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  const rawDate =
    typeof req.query.date === "string" && req.query.date.trim()
      ? req.query.date.trim()
      : new Date().toISOString();
  const date = startOfDayUtc(rawDate);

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
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const meal = await Meal.findById(req.params.mealId);
  if (!meal) throw new ApiError("Meal not found", StatusCodes.NOT_FOUND);
  if (String(meal.groupId) !== String(req.user.groupId)) {
    throw new ApiError("Wrong group", StatusCodes.FORBIDDEN);
  }

  const isOwner = String(meal.userId) === String(req.user._id);
  if (!isOwner) {
    const group = await Group.findById(req.user.groupId).select("mealManagerId").lean();
    const isManager = group && String(group.mealManagerId) === String(req.user._id);
    if (!isManager) {
      throw new ApiError("You can only delete your own meal", StatusCodes.FORBIDDEN);
    }
  }

  await Meal.deleteOne({ _id: meal._id });
  return res.json({ success: true, message: "Meal deleted" });
}

