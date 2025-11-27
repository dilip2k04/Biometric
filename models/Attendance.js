// models/Attendance.js - UPDATED WITH OVERTIME SUPPORT
import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema({
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  biometricId: { 
    type: Number, 
    required: true 
  },
  timestamp: { 
    type: Date, 
    required: true 
  },
  type: { 
    type: String, 
    enum: ['IN', 'OUT'], 
    required: true 
  },
  punchType: {
    type: String,
    enum: ['REGULAR', 'OVERTIME'],
    default: 'REGULAR'
  },
  deviceId: { 
    type: String 
  },
  source: {
    type: String,
    default: 'iCLOCK'
  },
  // SMS tracking fields
  smsSent: { 
    type: Boolean, 
    default: false 
  },
  smsSentAt: { 
    type: Date 
  },
  smsStatus: { 
    type: String, 
    enum: ['PENDING', 'SENT', 'FAILED', 'NO_PHONE'], 
    default: 'PENDING' 
  }
}, {
  timestamps: true
});

// Prevent duplicate records
attendanceSchema.index({ biometricId: 1, timestamp: 1 }, { unique: true });

export default mongoose.model('Attendance', attendanceSchema);