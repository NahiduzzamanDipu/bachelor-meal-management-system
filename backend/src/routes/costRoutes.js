import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  addCost,
  addCostSchema,
  deleteCost,
  deleteCostSchema,
  dutyReminder,
  listCosts,
  setPayer,
  setPayerSchema
} from "../controllers/costController.js";

const router = Router();

router.post("/", requireAuth, validate(addCostSchema), asyncHandler(addCost));
router.get("/", requireAuth, asyncHandler(listCosts));
router.delete("/:costId", requireAuth, validate(deleteCostSchema), asyncHandler(deleteCost));
router.patch("/:costId/payer", requireAuth, validate(setPayerSchema), asyncHandler(setPayer));
router.get("/duty/reminder", requireAuth, asyncHandler(dutyReminder));

export default router;

