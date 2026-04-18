import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  deleteMyMeal,
  deleteMealSchema,
  listDailyMeals,
  listMonthlyMeals,
  upsertMealForUser,
  upsertMealForUserSchema,
  upsertMyMeal,
  upsertMealSchema
} from "../controllers/mealController.js";

const router = Router();

router.post("/mine", requireAuth, validate(upsertMealSchema), asyncHandler(upsertMyMeal));
router.post("/for-user", requireAuth, validate(upsertMealForUserSchema), asyncHandler(upsertMealForUser));
router.get("/daily", requireAuth, asyncHandler(listDailyMeals));
router.get("/monthly", requireAuth, asyncHandler(listMonthlyMeals));
router.delete("/:mealId", requireAuth, validate(deleteMealSchema), asyncHandler(deleteMyMeal));

export default router;

