import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { Group } from "../models/Group.js";
import { Membership } from "../models/Membership.js";
import { User } from "../models/User.js";
import { GroupInvite } from "../models/GroupInvite.js";
import { DutyAssignment } from "../models/DutyAssignment.js";
import { ApiError } from "../utils/apiError.js";
import { addDaysUtc, startOfDayUtc } from "../utils/dates.js";
import { parsePagination } from "../utils/pagination.js";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function requireGroupRole({ userId, groupId, roles }) {
  const membership = await Membership.findOne({ userId, groupId });
  if (!membership) throw new ApiError("Not a group member", StatusCodes.FORBIDDEN);
  if (roles && !roles.includes(membership.role)) {
    throw new ApiError("Insufficient permissions", StatusCodes.FORBIDDEN);
  }
  return membership;
}

export const createGroupSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    currency: z.string().trim().min(1).max(10).optional()
  })
});

export async function createGroup(req, res) {
  if (req.user.groupId) throw new ApiError("You are already in a group", StatusCodes.CONFLICT);

  // Transactions require a replica set; keep this flow compatible with standalone MongoDB.
  const group = await Group.create({
    name: req.body.name.trim(),
    currency: (req.body.currency ?? "BDT").trim(),
    createdBy: req.user._id,
    mealManagerId: req.user._id,
    dutyOrder: [req.user._id],
    dutyIndex: 0
  });

  try {
    await Membership.create({ groupId: group._id, userId: req.user._id, role: "admin" });
    await User.findByIdAndUpdate(req.user._id, { groupId: group._id });
    await DutyAssignment.create({
      groupId: group._id,
      userId: req.user._id,
      startDate: startOfDayUtc(new Date()),
      endDate: null
    });
  } catch (e) {
    // Best-effort rollback for partial failures.
    await Membership.deleteOne({ groupId: group._id, userId: req.user._id }).catch(() => {});
    await DutyAssignment.deleteMany({ groupId: group._id }).catch(() => {});
    await Group.deleteOne({ _id: group._id }).catch(() => {});
    throw e;
  }

  return res.status(StatusCodes.CREATED).json({ success: true, data: group });
}

async function ensureDutyInitialized(group) {
  const groupId = group._id;
  const open = await DutyAssignment.findOne({ groupId, endDate: null }).sort({ startDate: -1 });
  if (open) return open;

  const order = group.dutyOrder ?? [];
  const idx = order.length > 0 ? (group.dutyIndex ?? 0) % order.length : 0;
  const userId = order[idx] ?? group.createdBy;
  return DutyAssignment.create({
    groupId,
    userId,
    startDate: startOfDayUtc(new Date()),
    endDate: null
  });
}

export async function myGroup(req, res) {
  if (!req.user.groupId) return res.json({ success: true, data: null });
  const group = await Group.findById(req.user.groupId);
  return res.json({ success: true, data: group });
}

export async function listMembers(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;

  const q = String(req.query.q ?? "").trim();
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10, minLimit: 5, maxLimit: 50 });

  const membershipFilter = { groupId };
  const memberships = await Membership.find(membershipFilter).lean();
  const userIds = memberships.map((m) => m.userId);

  const userFilter = {
    _id: { $in: userIds }
  };
  if (q) {
    const pattern = escapeRegex(q);
    userFilter.$or = [
      { name: { $regex: pattern, $options: "i" } },
      { email: { $regex: pattern, $options: "i" } },
      { phone: { $regex: pattern, $options: "i" } }
    ];
  }

  const [total, users] = await Promise.all([
    User.countDocuments(userFilter),
    User.find(userFilter).select("-passwordHash").sort({ createdAt: 1 }).skip(skip).limit(limit).lean()
  ]);

  const roleByUserId = new Map(memberships.map((m) => [String(m.userId), m.role]));
  const items = users.map((u) => ({
    ...u,
    role: roleByUserId.get(String(u._id)) ?? "member"
  }));

  return res.json({
    success: true,
    data: {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  });
}

export const inviteMemberSchema = z.object({
  body: z.object({
    phone: z.string().trim().min(6).max(30)
  })
});

export async function inviteMember(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  await requireGroupRole({ userId: req.user._id, groupId, roles: ["admin"] });

  const phone = req.body.phone.trim();
  const invite = await GroupInvite.findOneAndUpdate(
    { groupId, phone },
    { $set: { status: "pending", invitedBy: req.user._id } },
    { upsert: true, new: true, runValidators: true }
  );

  return res.status(StatusCodes.CREATED).json({ success: true, data: invite });
}

export async function listMyInvites(req, res) {
  const phone = req.user.phone;
  const invites = await GroupInvite.find({ phone, status: "pending" }).populate("groupId", "name currency");
  return res.json({ success: true, data: invites });
}

export const acceptInviteSchema = z.object({
  body: z.object({
    inviteId: z.string().min(10)
  })
});

export async function acceptInvite(req, res) {
  if (req.user.groupId) throw new ApiError("You are already in a group", StatusCodes.CONFLICT);

  const invite = await GroupInvite.findById(req.body.inviteId);
  if (!invite || invite.status !== "pending") throw new ApiError("Invite not found", StatusCodes.NOT_FOUND);
  if (invite.phone !== req.user.phone) throw new ApiError("Invite does not match your phone", StatusCodes.FORBIDDEN);

  // Transactions require a replica set; keep this flow compatible with standalone MongoDB.
  try {
    await Membership.create({ groupId: invite.groupId, userId: req.user._id, role: "member" });
    await User.findByIdAndUpdate(req.user._id, { groupId: invite.groupId });
    await Group.findByIdAndUpdate(invite.groupId, { $addToSet: { dutyOrder: req.user._id } });
    invite.status = "accepted";
    await invite.save();
  } catch (e) {
    // Best-effort rollback
    await Membership.deleteOne({ groupId: invite.groupId, userId: req.user._id }).catch(() => {});
    await User.findByIdAndUpdate(req.user._id, { groupId: null }).catch(() => {});
    await Group.findByIdAndUpdate(invite.groupId, { $pull: { dutyOrder: req.user._id } }).catch(() => {});
    throw e;
  }

  return res.json({ success: true, message: "Joined group successfully" });
}

export const removeMemberSchema = z.object({
  params: z.object({
    userId: z.string().min(10)
  })
});

export async function removeMember(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  await requireGroupRole({ userId: req.user._id, groupId, roles: ["admin"] });

  const userId = req.params.userId;
  if (String(userId) === String(req.user._id)) {
    throw new ApiError("Admin cannot remove themselves", StatusCodes.BAD_REQUEST);
  }

  const membership = await Membership.findOne({ groupId, userId });
  if (!membership) throw new ApiError("User is not a member", StatusCodes.NOT_FOUND);

  const group = await Group.findById(groupId);
  if (!group) throw new ApiError("Group not found", StatusCodes.NOT_FOUND);
  if (String(group.mealManagerId) === String(userId)) {
    throw new ApiError("Change Meal Manager before removing", StatusCodes.BAD_REQUEST);
  }

  // Transactions require a replica set; keep this flow compatible with standalone MongoDB.
  await Membership.deleteOne({ groupId, userId });
  await User.findByIdAndUpdate(userId, { groupId: null });
  await Group.findByIdAndUpdate(groupId, { $pull: { dutyOrder: userId } });
  await DutyAssignment.updateMany(
    { groupId, userId, endDate: null },
    { $set: { endDate: startOfDayUtc(new Date()) } }
  );

  return res.json({ success: true, message: "Member removed" });
}

export const setMealManagerSchema = z.object({
  body: z.object({
    userId: z.string().min(10)
  })
});

export async function setMealManager(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  await requireGroupRole({ userId: req.user._id, groupId, roles: ["admin"] });

  const targetMembership = await Membership.findOne({ groupId, userId: req.body.userId });
  if (!targetMembership) throw new ApiError("Target user is not in group", StatusCodes.NOT_FOUND);

  const group = await Group.findByIdAndUpdate(
    groupId,
    { mealManagerId: req.body.userId },
    { new: true }
  );
  return res.json({ success: true, data: group });
}

export const setAdminSchema = z.object({
  body: z.object({
    userId: z.string().min(10)
  })
});

export async function setAdmin(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  await requireGroupRole({ userId: req.user._id, groupId, roles: ["admin"] });

  const target = await Membership.findOne({ groupId, userId: req.body.userId });
  if (!target) throw new ApiError("Target user is not in group", StatusCodes.NOT_FOUND);

  target.role = "admin";
  await target.save();
  return res.json({ success: true, message: "Role updated" });
}

export async function getDuty(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const group = await Group.findById(req.user.groupId).populate("dutyOrder", "name phone");
  if (!group) throw new ApiError("Group not found", StatusCodes.NOT_FOUND);

  const open = await ensureDutyInitialized(group);
  const order = group.dutyOrder ?? [];
  const currentUser = await User.findById(open.userId).select("name phone").lean();

  const routine = await DutyAssignment.find({ groupId: group._id })
    .sort({ startDate: -1 })
    .limit(30)
    .populate("userId", "name phone")
    .lean();
  return res.json({
    success: true,
    data: {
      dutyIndex: group.dutyIndex ?? 0,
      dutyUser: currentUser ? { _id: open.userId, name: currentUser.name, phone: currentUser.phone } : null,
      order,
      routine: routine.map((r) => ({
        _id: r._id,
        user: r.userId,
        startDate: r.startDate,
        endDate: r.endDate
      }))
    }
  });
}

export const advanceDutySchema = z.object({
  body: z.object({}).optional()
});

export const setDutyRangeSchema = z.object({
  body: z.object({
    userId: z.string().min(10),
    startDate: z.string().min(8),
    endDate: z.string().min(8)
  })
});

export async function advanceDuty(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  await requireGroupRole({ userId: req.user._id, groupId, roles: ["admin"] });

  const group = await Group.findById(groupId);
  if (!group) throw new ApiError("Group not found", StatusCodes.NOT_FOUND);
  const len = group.dutyOrder?.length ?? 0;
  if (len === 0) throw new ApiError("Duty order is empty", StatusCodes.BAD_REQUEST);

  const today = startOfDayUtc(new Date());
  const open = await ensureDutyInitialized(group);

  if (open.startDate > today) {
    throw new ApiError("Cannot advance duty before it starts (use date-wise routine instead)", StatusCodes.BAD_REQUEST);
  }

  open.endDate = today;
  await open.save();

  group.dutyIndex = ((group.dutyIndex ?? 0) + 1) % len;
  await group.save();

  const order = group.dutyOrder ?? [];
  const nextUserId = order[group.dutyIndex] ?? order[0];
  await DutyAssignment.create({
    groupId,
    userId: nextUserId,
    startDate: addDaysUtc(today, 1),
    endDate: null
  });

  return res.json({ success: true, data: { dutyIndex: group.dutyIndex } });
}

export async function setDutyRange(req, res) {
  if (!req.user.groupId) throw new ApiError("Not in a group", StatusCodes.CONFLICT);
  const groupId = req.user.groupId;
  await requireGroupRole({ userId: req.user._id, groupId, roles: ["admin"] });

  const group = await Group.findById(groupId);
  if (!group) throw new ApiError("Group not found", StatusCodes.NOT_FOUND);

  const start = startOfDayUtc(req.body.startDate);
  const end = startOfDayUtc(req.body.endDate);
  if (end < start) throw new ApiError("End date must be after start date", StatusCodes.BAD_REQUEST);

  const targetMembership = await Membership.findOne({ groupId, userId: req.body.userId });
  if (!targetMembership) throw new ApiError("Target user is not in group", StatusCodes.NOT_FOUND);

  const overlap = await DutyAssignment.findOne({
    groupId,
    $or: [
      { startDate: { $lte: end }, endDate: null },
      { startDate: { $lte: end }, endDate: { $gte: start } }
    ]
  });
  if (overlap) {
    throw new ApiError("Duty routine overlaps with an existing range. Delete/adjust existing first.", StatusCodes.CONFLICT);
  }

  await DutyAssignment.create({
    groupId,
    userId: req.body.userId,
    startDate: start,
    endDate: end
  });

  return res.status(StatusCodes.CREATED).json({ success: true, message: "Duty routine saved" });
}

