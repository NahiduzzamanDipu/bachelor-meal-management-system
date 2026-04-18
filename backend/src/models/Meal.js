import mongoose from "mongoose";

const mealSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    date: { type: Date, required: true, index: true },
    breakfast: { type: Number, default: 0, min: 0 },
    lunch: { type: Number, default: 0, min: 0 },
    dinner: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 }
  },
  { timestamps: true }
);

mealSchema.index({ groupId: 1, userId: 1, date: 1 }, { unique: true });

export const Meal = mongoose.model("Meal", mealSchema);

