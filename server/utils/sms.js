function providerName() {
  return String(process.env.SMS_PROVIDER || "").trim().toLowerCase();
}

export function getSmsConfigError() {
  const provider = providerName();
  if (!provider) return "SMS_PROVIDER must be set to twilio or fast2sms.";
  if (provider === "twilio") {
    const missing = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_PHONE_NUMBER"]
      .filter((key) => !String(process.env[key] || "").trim());
    return missing.length ? `Missing Twilio settings: ${missing.join(", ")}.` : "";
  }
  if (provider === "fast2sms") {
    return String(process.env.FAST2SMS_API_KEY || "").trim() ? "" : "Missing Fast2SMS setting: FAST2SMS_API_KEY.";
  }
  return "SMS_PROVIDER must be set to twilio or fast2sms.";
}

async function sendWithTwilio({ phoneE164, message }) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
  const credentials = Buffer.from(`${accountSid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      To: phoneE164,
      From: process.env.TWILIO_PHONE_NUMBER,
      Body: message,
    }),
  });
  if (!response.ok) throw new Error(`Twilio returned HTTP ${response.status}.`);
  const result = await response.json();
  if (!result.sid) throw new Error("Twilio did not confirm the SMS request.");
}

async function sendWithFast2Sms({ phoneE164, message }) {
  const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
    method: "POST",
    headers: {
      Authorization: process.env.FAST2SMS_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      route: "q",
      message,
      numbers: phoneE164.replace(/^\+91/, ""),
      language: "english",
      flash: 0,
    }),
  });
  if (!response.ok) throw new Error(`Fast2SMS returned HTTP ${response.status}.`);
  const result = await response.json();
  if (result.return !== true) throw new Error("Fast2SMS did not accept the SMS request.");
}

export async function sendOtpSms({ phoneE164, code }) {
  const configError = getSmsConfigError();
  if (configError) throw new Error(configError);

  const message = `Your KisanDirect verification code is ${code}. It expires in 5 minutes.`;
  if (providerName() === "twilio") return sendWithTwilio({ phoneE164, message });
  return sendWithFast2Sms({ phoneE164, message });
}
