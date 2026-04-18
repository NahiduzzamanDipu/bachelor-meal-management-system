import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { me, myStats, updateMe, updateMeSchema } from "../controllers/userController.js";

const router = Router();

router.get("/me", requireAuth, asyncHandler(me));
router.patch("/me", requireAuth, validate(updateMeSchema), asyncHandler(updateMe));
router.get("/me/stats", requireAuth, asyncHandler(myStats));

export default router;

