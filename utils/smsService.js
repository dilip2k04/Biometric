// utils/smsService.js - LAZY LOAD FIX
import twilio from 'twilio';

class SMSService {
  constructor() {
    this.client = null;
    this.twilioNumber = null;
    this.initialized = false;
    // Don't initialize in constructor - wait for first SMS
  }

  async initialize() {
    if (this.initialized) return;
    
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      this.client = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );
      this.twilioNumber = process.env.TWILIO_PHONE_NUMBER;
      this.initialized = true;
      console.log('✅ Twilio client initialized');
    } else {
      console.log('⚠️  Twilio credentials not found - using test mode');
    }
  }

  async sendSMS(phoneNumber, message) {
    try {
      // Initialize on first use (after .env is loaded)
      await this.initialize();
      
      console.log(`📱 Sending SMS to ${phoneNumber}`);
      
      const formattedNumber = this.formatPhoneNumber(phoneNumber);
      
      if (!formattedNumber) {
        console.log('❌ Invalid phone number format');
        return { success: false, error: 'Invalid phone number format' };
      }

      // Test mode if no client
      if (!this.client) {
        console.log(`📱 TEST SMS: ${formattedNumber} - ${message}`);
        return { success: true, test: true, message: 'TEST MODE - SMS not actually sent' };
      }

      const response = await this.client.messages.create({
        body: message,
        from: this.twilioNumber,
        to: formattedNumber
      });

      console.log('✅ Twilio SMS sent:', response.sid);
      return { success: true, sid: response.sid, status: response.status };
      
    } catch (error) {
      console.log('❌ SMS sending failed:', error.message);
      return { success: false, error: error.message };
    }
  }

  formatPhoneNumber(phoneNumber) {
    // Remove spaces, dashes, parentheses
    let cleaned = phoneNumber.replace(/[\s\-\(\)]/g, '');
    
    // Indian numbers: 919876543210 -> +919876543210
    if (cleaned.startsWith('91') && cleaned.length === 12) {
      return `+${cleaned}`;
    }
    
    // Indian numbers: 9876543210 -> +919876543210
    if (cleaned.length === 10) {
      return `+91${cleaned}`;
    }
    
    // Already in E.164 format: +919876543210
    if (cleaned.startsWith('+') && cleaned.length === 13) {
      return cleaned;
    }
    
    console.log('❌ Unsupported phone number format:', phoneNumber);
    return null;
  }

  formatAttendanceMessage(userName, checkType, timestamp) {
    const time = timestamp.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour12: true,
      hour: '2-digit',
      minute: '2-digit'
    });
    
    const date = timestamp.toLocaleDateString('en-IN');
    
    const messages = {
      IN: `${userName} checked IN\nTime: ${time}\nDate: ${date}`,
      OUT: `${userName} checked OUT\nTime: ${time}\nDate: ${date}`
    };

    return messages[checkType];
  }
}

export default new SMSService();