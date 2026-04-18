import mongoose from "mongoose";

const costSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true, index: true },
    date: { type: Date, required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    note: { type: String, default: "", trim: true, maxlength: 240 }
  },
  { timestamps: true }
);

export const Cost = mongoose.model("Cost", costSchema);

