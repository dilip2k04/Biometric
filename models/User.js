import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    biometricId: {
      type: Number,
      required: true,
      unique: true
    },
    name: String,
    employeeId: String,
    phoneNumber: String
  },
  {
    timestamps: true
  }
);

export default mongoose.model("User", userSchema);