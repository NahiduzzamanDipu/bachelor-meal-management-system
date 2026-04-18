import mongoose from "mongoose";

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    mealManagerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    currency: { type: String, default: "BDT" },
    dutyOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    dutyIndex: { type: Number, default: 0 }
  },
  { timestamps: true }
);

export const Group = mongoose.model("Group", groupSchema);

