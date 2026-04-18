import mongoose from "mongoose";

const dutyAssignmentSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, default: null, index: true } // inclusive end-of-day (UTC startOfDay stored)
  },
  { timestamps: true }
);

dutyAssignmentSchema.index({ groupId: 1, startDate: -1 });

export const DutyAssignment = mongoose.model("DutyAssignment", dutyAssignmentSchema);

