import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    biometricId: Number,
    timestamp: Date,
    type: String,
    punchType: String,
    deviceId: String,
    source: String,
    smsStatus: String
  },
  {
    timestamps: true
  }
);

export default mongoose.model("Attendance", attendanceSchema);