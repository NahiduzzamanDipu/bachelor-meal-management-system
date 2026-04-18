import mongoose from "mongoose";

const groupInviteSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true, index: true },
    phone: { type: String, required: true, trim: true, index: true },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["pending", "accepted", "revoked"], default: "pending" }
  },
  { timestamps: true }
);

groupInviteSchema.index({ groupId: 1, phone: 1 }, { unique: true });

export const GroupInvite = mongoose.model("GroupInvite", groupInviteSchema);

