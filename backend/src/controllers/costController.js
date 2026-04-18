import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { Cost } from "../models/Cost.js";
import { Group } from "../models/Group.js";
import { Membership } from "../models/Membership.js";
import { ApiError } from "../utils/apiError.js";
import { parseYearMonth, startOfMonthUtc, endOfMonthUtc, startOfDayUtc } from "../utils/dates.js";
import { DutyAssignment } from "../models/DutyAssignment.js";

async function requireAdmin(userId, groupId) {
  const membership = await Membership.findOne({ userId, groupId });
  if (!membership) throw new ApiError("Not a group member", StatusCodes.FORBIDDEN);
  if (membership.role !== "admin") throw new ApiError("Insufficient permissions", StatusCodes.FORBIDDEN);
}

export const addCostSchema = z.object({
  body: z.object({
    date: z.string().min(8),
    amount: z.number().min(0),
    note: z.string().max(240).optional(),
    paidBy: z.string().min(10).optional()
  })
});

export async function addCost(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  const date = startOfDayUtc(req.body.date);

  const group = await Group.findById(groupId).select("mealManagerId");
  if (!group) throw new ApiError("Group not found", StatusCodes.NOT_FOUND);

  const duty =
    (await DutyAssignment.findOne({
      groupId,
      startDate: { $lte: date },
      $or: [{ endDate: null }, { endDate: { $gte: date } }]
    })
      .sort({ startDate: -1 })
      .select("userId")
      .lean()) ?? null;

  const isManager = String(group.mealManagerId) === String(req.user._id);
  const isDutyPerson = duty?.userId && String(duty.userId) === String(req.user._id);

  if (!isManager && !isDutyPerson) {
    throw new ApiError("Only Meal Manager or today's duty person can add cost entries", StatusCodes.FORBIDDEN);
  }

  let paidBy = req.user._id;
  if (req.body.paidBy) {
    if (!isManager) throw new ApiError("Only Meal Manager can set payer for a new cost entry", StatusCodes.FORBIDDEN);
    const member = await Membership.findOne({ groupId, userId: req.body.paidBy });
    if (!member) throw new ApiError("Payer must be a member of your group", StatusCodes.NOT_FOUND);
    paidBy = req.body.paidBy;
  }

  const cost = await Cost.create({
    groupId,
    date,
    amount: req.body.amount,
    note: req.body.note ?? "",
    paidBy
  });

  return res.status(StatusCodes.CREATED).json({ success: true, data: cost });
}

export async function listCosts(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  const ym = parseYearMonth(req.query);
  const now = new Date();
  const year = ym?.year ?? now.getUTCFullYear();
  const monthIndex0 = ym?.monthIndex0 ?? now.getUTCMonth();

  const from = startOfMonthUtc(year, monthIndex0);
  const to = endOfMonthUtc(year, monthIndex0);

  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(50, Math.max(5, Number(req.query.limit ?? 10)));
  const skip = (page - 1) * limit;

  const filter = { groupId, date: { $gte: from, $lte: to } };
  const [total, items] = await Promise.all([
    Cost.countDocuments(filter),
    Cost.find(filter).populate("paidBy", "name phone").sort({ date: -1 }).skip(skip).limit(limit)
  ]);

  return res.json({
    success: true,
    data: { items, page, limit, total, totalPages: Math.ceil(total / limit) }
  });
}

export const deleteCostSchema = z.object({
  params: z.object({
    costId: z.string().min(10)
  })
});

export async function deleteCost(req, res) {
  const cost = await Cost.findById(req.params.costId);
  if (!cost) throw new ApiError("Cost not found", StatusCodes.NOT_FOUND);
  if (String(cost.paidBy) !== String(req.user._id)) {
    throw new ApiError("You can only delete your own cost entries", StatusCodes.FORBIDDEN);
  }
  await Cost.deleteOne({ _id: cost._id });
  return res.json({ success: true, message: "Cost deleted" });
}

export const setPayerSchema = z.object({
  params: z.object({ costId: z.string().min(10) }),
  body: z.object({ paidBy: z.string().min(10) })
});

export async function setPayer(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  await requireAdmin(req.user._id, groupId);

  const cost = await Cost.findById(req.params.costId);
  if (!cost) throw new ApiError("Cost not found", StatusCodes.NOT_FOUND);
  if (String(cost.groupId) !== String(groupId)) throw new ApiError("Wrong group", StatusCodes.FORBIDDEN);

  cost.paidBy = req.body.paidBy;
  await cost.save();
  return res.json({ success: true, data: cost });
}

export async function dutyReminder(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const group = await Group.findById(req.user.groupId).populate("dutyOrder", "name phone");
  if (!group) throw new ApiError("Group not found", StatusCodes.NOT_FOUND);

  const today = startOfDayUtc(new Date());
  const open =
    (await DutyAssignment.findOne({
      groupId: group._id,
      startDate: { $lte: today },
      $or: [{ endDate: null }, { endDate: { $gte: today } }]
    })
      .sort({ startDate: -1 })
      .populate("userId", "name phone")
      .lean()) ?? null;

  return res.json({ success: true, data: { dutyUser: open?.userId ?? null } });
}

