import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  acceptInvite,
  acceptInviteSchema,
  advanceDuty,
  advanceDutySchema,
  setDutyRange,
  setDutyRangeSchema,
  createGroup,
  createGroupSchema,
  getDuty,
  inviteMember,
  inviteMemberSchema,
  listMembers,
  listMyInvites,
  myGroup,
  removeMember,
  removeMemberSchema,
  setAdmin,
  setAdminSchema,
  setMealManager,
  setMealManagerSchema
} from "../controllers/groupController.js";

const router = Router();

router.post("/", requireAuth, validate(createGroupSchema), asyncHandler(createGroup));
router.get("/me", requireAuth, asyncHandler(myGroup));
router.get("/members", requireAuth, asyncHandler(listMembers));
router.post("/invite", requireAuth, validate(inviteMemberSchema), asyncHandler(inviteMember));
router.get("/invites", requireAuth, asyncHandler(listMyInvites));
router.post("/invites/accept", requireAuth, validate(acceptInviteSchema), asyncHandler(acceptInvite));
router.delete("/members/:userId", requireAuth, validate(removeMemberSchema), asyncHandler(removeMember));
router.post("/meal-manager", requireAuth, validate(setMealManagerSchema), asyncHandler(setMealManager));
router.post("/admins", requireAuth, validate(setAdminSchema), asyncHandler(setAdmin));
router.get("/duty", requireAuth, asyncHandler(getDuty));
router.post("/duty/advance", requireAuth, validate(advanceDutySchema), asyncHandler(advanceDuty));
router.post("/duty/range", requireAuth, validate(setDutyRangeSchema), asyncHandler(setDutyRange));

export default router;

