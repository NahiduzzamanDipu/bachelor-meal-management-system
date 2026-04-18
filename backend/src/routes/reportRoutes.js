import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { monthlyCsv } from "../controllers/reportController.js";

const router = Router();

router.get("/monthly.csv", requireAuth, asyncHandler(monthlyCsv));

export default router;

