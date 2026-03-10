import twilio from "twilio";

class SMSService {
  constructor() {
    this.client = null;
    this.initialized = false;
  }

  initialize() {
    if (this.initialized) return;

    if (process.env.TWILIO_ACCOUNT_SID) {
      this.client = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );

      this.number = process.env.TWILIO_PHONE_NUMBER;

      this.initialized = true;

      console.log("✅ Twilio initialized");
    }
  }

  async sendSMS(phone, message) {
    this.initialize();

    if (!this.client) {
      console.log("TEST SMS:", phone, message);
      return;
    }

    const formatted = `+91${phone}`;

    await this.client.messages.create({
      body: message,
      from: this.number,
      to: formatted
    });
  }
}

export default new SMSService();