// models/User.js - UPDATED
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  biometricId: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  employeeId: { type: String, unique: true },
  phoneNumber: { type: String }, // Added phone number field
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model('User', userSchema);