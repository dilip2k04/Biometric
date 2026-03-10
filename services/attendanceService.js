import Attendance from "../models/Attendance.js";
import User from "../models/User.js";
import smsService from "./smsService.js";

export async function saveAttendance(biometricId, timestamp, type, punchType) {
  try {

    let user = await User.findOne({ biometricId });

    if (!user) {
      user = await User.create({
        biometricId,
        name: `User ${biometricId}`
      });
    }

    const attendance = await Attendance.create({
      userId: user._id,
      biometricId,
      timestamp,
      type,
      punchType,
      deviceId: "ESSL",
      source: "DEVICE"
    });

    console.log(`✅ Attendance saved for ${biometricId}`);

    if (user.phoneNumber) {
      const msg = `Dear Parent, 
This is to inform you that ${user.name} has checked ${type} at ${timestamp.toLocaleTimeString("en-IN")} on ${timestamp.toLocaleDateString("en-IN")}.

Regards,
Sampath Academy of Physics`;

      await smsService.sendSMS(user.phoneNumber, msg);
    }

    return attendance;

  } catch (error) {

    // Handle duplicate attendance safely
    if (error.code === 11000) {
      console.log("⚠️ Duplicate attendance ignored");
      return null;
    }

    console.error("Attendance error:", error.message);
  }
}