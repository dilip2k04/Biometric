// server.js - FINAL: WITH OVERTIME IN/OUT + LAZY LOAD SMS
import dotenv from 'dotenv';

// LOAD .env FIRST - before any imports that use environment variables
dotenv.config({ path: 'C:/Users/gsmdd/OneDrive/Desktop/final/biometric (2)/biometric/.env' });

// Now import other modules
import express from 'express';
import connectDB from './config/db.js';
import http from 'http';
import User from './models/User.js';
import Attendance from './models/Attendance.js';

// Import SMS service after .env is loaded
import smsService from './utils/smsService.js';

const app = express();
connectDB();
app.use(express.json());

// Debug: Verify Twilio config is loaded
console.log('🔐 Twilio Config Check:');
console.log('SID:', process.env.TWILIO_ACCOUNT_SID ? 'SET' : 'MISSING');
console.log('Token:', process.env.TWILIO_AUTH_TOKEN ? 'SET' : 'MISSING');
console.log('Number:', process.env.TWILIO_PHONE_NUMBER);

// -------------------------------------------------
// Helper: Validate phone number format
// -------------------------------------------------
function looksLikePhone(str) {
  if (!str) return false;
  const cleaned = str.toString().replace(/[^\d+]/g, '');
  // Check if it's exactly 10 digits (Indian mobile number)
  return cleaned.length === 10 && /^[6-9]\d{9}$/.test(cleaned);
}

// -------------------------------------------------
// Helper: Extract phone and name from combined string
// -------------------------------------------------
function extractPhoneAndName(combinedString) {
  if (!combinedString || combinedString.length < 11) return null;
  
  // Check if string starts with 10 digits followed by letters
  const phoneMatch = combinedString.match(/^(\d{10})([a-zA-Z].*)$/);
  
  if (phoneMatch && looksLikePhone(phoneMatch[1])) {
    const phone = phoneMatch[1];
    const name = phoneMatch[2].charAt(0).toUpperCase() + phoneMatch[2].slice(1).toLowerCase();
    
    return { phone, name };
  }
  
  return null;
}

// -------------------------------------------------
// Health endpoint
// -------------------------------------------------
app.get('/health', (req, res) => res.json({ 
  status: 'Server running',
  features: ['Biometric Attendance', 'SMS Alerts', 'IN/OUT via Device Button', 'Phone+Name Extraction', 'Overtime IN/OUT'],
  sms: process.env.TWILIO_ACCOUNT_SID ? 'REAL SMS ENABLED' : 'TEST MODE',
  timestamp: new Date()
}));

// -------------------------------------------------
// Register phone number for user (manual override)
// -------------------------------------------------
app.post('/users/:biometricId/phone', async (req, res) => {
  try {
    const { phoneNumber } = req.body;
    if (!phoneNumber) return res.status(400).json({ error: 'Phone number is required' });

    const user = await User.findOne({ biometricId: req.params.biometricId });
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.phoneNumber = phoneNumber;
    await user.save();

    res.json({
      success: true,
      message: `Phone number registered for ${user.name}`,
      user: { biometricId: user.biometricId, name: user.name, phoneNumber: user.phoneNumber }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// -------------------------------------------------
// Update user name endpoint
// -------------------------------------------------
app.put('/users/:biometricId/name', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });

    const user = await User.findOne({ biometricId: req.params.biometricId });
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.name = name;
    await user.save();

    res.json({
      success: true,
      message: `Name updated to ${user.name}`,
      user: { biometricId: user.biometricId, name: user.name, phoneNumber: user.phoneNumber }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// -------------------------------------------------
// Get all users
// -------------------------------------------------
app.get('/users', async (req, res) => {
  try {
    const users = await User.find().sort({ biometricId: 1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// -------------------------------------------------
// Test SMS endpoint
// -------------------------------------------------
app.post('/test-sms', async (req, res) => {
  try {
    const { userId, phoneNumber, type = 'IN', punchType = 'REGULAR' } = req.body;
    
    let user = await User.findOne({ biometricId: userId });
    if (!user) {
      user = await User.create({
        biometricId: userId,
        name: `Test User ${userId}`,
        employeeId: `TEST${userId}`,
        phoneNumber: phoneNumber
      });
    } else if (phoneNumber && !user.phoneNumber) {
      user.phoneNumber = phoneNumber;
      await user.save();
    }

    const timestamp = new Date();
    const attendance = await Attendance.create({
      userId: user._id,
      biometricId: userId,
      timestamp,
      type,
      punchType,
      deviceId: 'TEST',
      source: 'MANUAL'
    });

    let smsResult = { success: false };
    if (user.phoneNumber) {
      smsResult = await sendAttendanceSMS(user, type, timestamp, attendance._id, punchType);
    }

    res.json({ 
      success: true, 
      message: `Test ${type} recorded (${punchType})`,
      attendance,
      sms: smsResult,
      user
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// -------------------------------------------------
// iClock HTTP Server
// -------------------------------------------------
const iClockServer = http.createServer(async (req, res) => {
  console.log(`\niCLOCK REQUEST: ${req.method} ${req.url}`);
  
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
  res.setHeader('Content-Type', 'text/plain');

  try {
    if (req.url.startsWith('/iclock/cdata.aspx')) {
      await handleCDataRequest(req, res);
    } else if (req.url.startsWith('/iclock/getrequest.aspx')) {
      await handleGetRequest(req, res);
    } else {
      res.writeHead(404);
      res.end('Not Found');
    }
  } catch (error) {
    console.log('Request handling error:', error);
    res.writeHead(500);
    res.end('ERROR');
  }
});

async function handleCDataRequest(req, res) {
  let body = '';
  
  req.on('data', chunk => { body += chunk.toString(); });
  req.on('end', async () => {
    console.log(`REQUEST BODY (${body.length} chars):`);
    if (body.length > 0) {
      console.log(body.substring(0, 500) + (body.length > 500 ? '...' : ''));
    }

    const processed = await processIClockData(body);
    
    res.writeHead(200);
    res.end('OK\n');
    
    if (processed) {
      console.log('DATA PROCESSED');
    }
  });
}

async function handleGetRequest(req, res) {
  res.writeHead(200);
  res.end('OK\nC:0\n');
}

// -------------------------------------------------
// MAIN: Process iClock data (USER + ATTLOG)
// -------------------------------------------------
async function processIClockData(body) {
  const lines = body.split('\n');
  let processed = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('USER')) {
      console.log('USER REGISTRATION DATA DETECTED');
      if (await processUserRecord(trimmed)) processed = true;
    }
    else if (trimmed.includes('\t') && trimmed.match(/\d+\t\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/)) {
      console.log('ATTENDANCE LOG DATA DETECTED');
      if (await processAttendanceLog(trimmed)) processed = true;
    }
  }

  return processed;
}

// -------------------------------------------------
// Process USER record: USER PIN=100 Name=8124962203dilip ...
// -------------------------------------------------
async function processUserRecord(line) {
  try {
    const pinMatch = line.match(/PIN=(\d+)/);
    const nameMatch = line.match(/Name?=([^#\t\r\n]+)/i);  // Case-insensitive

    if (!pinMatch || !nameMatch) {
      console.log('Invalid USER format:', line);
      return false;
    }

    const biometricId = parseInt(pinMatch[1], 10);
    const nameFromDevice = nameMatch[1].trim();

    console.log(`USER RECORD: ID=${biometricId}, Name="${nameFromDevice}"`);

    let user = await User.findOne({ biometricId });
    let userCreated = false;
    
    if (!user) {
      user = await User.create({
        biometricId,
        name: `User ${biometricId}`,
        employeeId: `EMP${biometricId}`
      });
      userCreated = true;
      console.log(`NEW USER created: ${user.name}`);
    }

    // NEW FIXED LOGIC: Extract phone + name from format "8124962203dilip"
    const extractedData = extractPhoneAndName(nameFromDevice);
    
    if (extractedData) {
      // Always update both phone and name if extraction is successful
      let updated = false;
      
      if (!user.phoneNumber || user.phoneNumber !== extractedData.phone) {
        user.phoneNumber = extractedData.phone;
        updated = true;
      }
      
      // Update name if it's still default or different from extracted name
      if (user.name === `User ${biometricId}` || user.name !== extractedData.name) {
        user.name = extractedData.name;
        updated = true;
      }
      
      if (updated) {
        await user.save();
        console.log(`📱 PHONE+NAME EXTRACTED: ${user.phoneNumber} → ${user.name}`);
      } else {
        console.log(`ℹ️  User ${biometricId} already has phone and name set`);
      }
    } else if (looksLikePhone(nameFromDevice) && !user.phoneNumber) {
      // Fallback: If it's just a phone number
      user.phoneNumber = nameFromDevice;
      await user.save();
      console.log(`PHONE SAVED from USER record: ${user.phoneNumber}`);
    }

    return true;
  } catch (error) {
    console.log('USER record error:', error.message);
    return false;
  }
}

// -------------------------------------------------
// Process ATTLOG: COMPLETE BUTTON MAPPING FOR ALL 4 TYPES
// -------------------------------------------------
async function processAttendanceLog(line) {
  try {
    const parts = line.split('\t').map(p => p.trim());
    if (parts.length < 5) return false;

    const biometricId = parseInt(parts[0], 10);
    const timestampStr = parts[1];
    const checkButton = parseInt(parts[2], 10);

    if (!biometricId || !timestampStr) return false;

    // COMPLETE BUTTON MAPPING FOR ALL 4 TYPES
    let type;
    let punchType;
    
    switch(checkButton) {
      case 0:  // Regular Check IN
        type = 'IN';
        punchType = 'REGULAR';
        break;
      case 1:  // Regular Check OUT
        type = 'OUT';
        punchType = 'REGULAR';
        break;
      case 4:  // Overtime Check IN
        type = 'IN';
        punchType = 'OVERTIME';
        break;
      case 5:  // Overtime Check OUT
        type = 'OUT';
        punchType = 'OVERTIME';
        break;
      default:
        console.log(`⚠️  Unknown button value: ${checkButton}, defaulting to IN`);
        type = 'IN';
        punchType = 'REGULAR';
    }

    console.log(`ATTENDANCE: User ${biometricId} ${type} at ${timestampStr} (Button: ${checkButton} - ${punchType})`);

    await saveAttendanceWithSMS(biometricId, new Date(timestampStr), type, punchType);
    return true;
  } catch (error) {
    console.log('ATTLOG error:', error.message);
    return false;
  }
}

// -------------------------------------------------
// Save attendance + send SMS (UPDATED FOR OVERTIME)
// -------------------------------------------------
async function saveAttendanceWithSMS(userId, timestamp = new Date(), type = 'IN', punchType = 'REGULAR') {
  try {
    let user = await User.findOne({ biometricId: userId });
    if (!user) {
      user = await User.create({
        biometricId: userId,
        name: `User ${userId}`,
        employeeId: `EMP${userId}`
      });
      console.log(`NEW USER: ${user.name}`);
    }

    const attendance = await Attendance.create({
      userId: user._id,
      biometricId: userId,
      timestamp,
      type,
      punchType,  // Store whether it's REGULAR or OVERTIME
      deviceId: 'ESSL-K90',
      source: 'iCLOCK',
      smsStatus: 'PENDING'
    });

    console.log(`ATTENDANCE SAVED: ${user.name} - ${type} (${punchType})`);

    let smsResult = { success: false };
    if (user.phoneNumber) {
      smsResult = await sendAttendanceSMS(user, type, timestamp, attendance._id, punchType);
    } else {
      console.log(`No phone number for ${user.name}. Register at: POST /users/${userId}/phone`);
      attendance.smsStatus = 'NO_PHONE';
      await attendance.save();
    }

    process.stdout.write('\x07'); // Beep
    return attendance;
  } catch (error) {
    if (error.code === 11000) {
      console.log('Duplicate record skipped');
    } else {
      console.log('Error:', error.message);
    }
    throw error;
  }
}

// -------------------------------------------------
// Send SMS (UPDATED FOR OVERTIME + LAZY LOAD)
// -------------------------------------------------
async function sendAttendanceSMS(user, checkType, timestamp, attendanceId, punchType = 'REGULAR') {
  try {
    // Format message with overtime support
    const time = timestamp.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour12: true,
      hour: '2-digit',
      minute: '2-digit'
    });
    
    const date = timestamp.toLocaleDateString('en-IN');
    
    let message;
    if (punchType === 'OVERTIME') {
      message = `${user.name} checked ${checkType} (Overtime)\nTime: ${time}\nDate: ${date}`;
    } else {
      message = `${user.name} checked ${checkType}\nTime: ${time}\nDate: ${date}`;
    }

    // Send SMS using lazy load service
    const smsResult = await smsService.sendSMS(user.phoneNumber, message);

    await Attendance.findByIdAndUpdate(attendanceId, {
      smsSent: smsResult.success,
      smsSentAt: new Date(),
      smsStatus: smsResult.success ? 'SENT' : 'FAILED'
    });

    if (smsResult.success) {
      console.log(`✅ SMS sent to ${user.name} (${user.phoneNumber})`);
      if (smsResult.sid) {
        console.log(`📱 SMS ID: ${smsResult.sid}`);
      }
      if (smsResult.test) {
        console.log(`🧪 TEST MODE: SMS not actually sent`);
      }
    } else {
      console.log(`❌ SMS failed:`, smsResult.error);
    }

    return smsResult;
  } catch (error) {
    console.log('❌ SMS error:', error.message);
    await Attendance.findByIdAndUpdate(attendanceId, { smsStatus: 'FAILED' });
    return { success: false, error: error.message };
  }
}

// -------------------------------------------------
// Start Servers
// -------------------------------------------------
iClockServer.listen(4370, () => {
  console.log(`🌐 iCLOCK SERVER LISTENING ON PORT 4370`);
  console.log(`📱 SMS Alerts: ${process.env.TWILIO_ACCOUNT_SID ? 'REAL SMS ENABLED' : 'TEST MODE'}`);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 HTTP API RUNNING ON PORT ${PORT}`);
  console.log(`📊 Health: http://localhost:${PORT}/health`);
  console.log(`📞 Register phone: POST /users/{userId}/phone`);
  console.log(`✏️  Update name: PUT /users/{userId}/name`);
  console.log(`🧪 Test SMS: POST /test-sms`);
  console.log('📱 DEVICE REGISTRATION: Use format "8124962203dilip" in Name field');
  console.log('👆 4 PUNCH TYPES: IN, OUT, Overtime IN, Overtime OUT');
  console.log('📧 SMS FORMAT: "Dilip checked IN (Overtime)"');
});