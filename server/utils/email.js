import nodemailer from "nodemailer";

function hasBrevoApiKey() {
  return Boolean(String(process.env.BREVO_API_KEY || "").trim());
}

export function getSmtpConfigError() {
  if (hasBrevoApiKey()) return "";

  const missing = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_FROM"]
    .filter((key) => !String(process.env[key] || "").trim());
  if (!String(process.env.SMTP_PASS || process.env.SMTP_PASSWORD || "").trim()) {
    missing.push("SMTP_PASS");
  }
  if (missing.length) return `Missing SMTP settings: ${missing.join(", ")}.`;

  const port = Number(process.env.SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return "SMTP_PORT must be a valid TCP port.";
  }
  const secure = String(process.env.SMTP_SECURE || "").trim().toLowerCase();
  if (secure && !["true", "false"].includes(secure)) {
    return "SMTP_SECURE must be true or false.";
  }
  return "";
}

export function isSmtpConfigured() {
  return !getSmtpConfigError();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  }[character]));
}

function createSmtpTransporter() {
  const configError = getSmtpConfigError();
  if (configError) throw new Error(configError);
  const secureValue = String(process.env.SMTP_SECURE || "").trim().toLowerCase();

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: secureValue ? secureValue === "true" : Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS || process.env.SMTP_PASSWORD,
    },
  });
}

async function sendViaBrevo({ to, subject, textContent, htmlContent }) {
  const senderEmail = String(process.env.SMTP_USER || "pratheekshadravid.06j@gmail.com").trim();

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "accept": "application/json",
      "api-key": String(process.env.BREVO_API_KEY).trim(),
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: "Kisan Direct",
        email: senderEmail,
      },
      to: [{ email: to }],
      subject,
      textContent,
      htmlContent,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errorText}`);
  }
}

export async function sendEmailOtp({ email, code }) {
  const safeCode = escapeHtml(code);
  const subject = "Your KisanDirect verification code";
  const text = `Your KisanDirect verification code is ${code}. It expires in 5 minutes. If you did not request this code, you can ignore this email.`;
  const html = `<p>Your KisanDirect verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:6px">${safeCode}</p><p>It expires in 5 minutes.</p>`;

  if (hasBrevoApiKey()) {
    await sendViaBrevo({ to: email, subject, textContent: text, htmlContent: html });
    return;
  }

  const transporter = createSmtpTransporter();
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject,
    text,
    html,
  });
}

export async function sendPasswordResetEmail({ email, fullName, resetUrl }) {
  const safeName = escapeHtml(fullName);
  const safeUrl = escapeHtml(resetUrl);
  const subject = "Reset your KisanDirect password";
  const text = `Hello ${fullName},\n\nUse this link to reset your KisanDirect password. It expires in 30 minutes:\n${resetUrl}`;
  const html = `<p>Hello ${safeName},</p><p>Use the link below to reset your KisanDirect password. It expires in 30 minutes.</p><p><a href="${safeUrl}">${safeUrl}</a></p>`;

  if (hasBrevoApiKey()) {
    await sendViaBrevo({ to: email, subject, textContent: text, htmlContent: html });
    return;
  }

  const transporter = createSmtpTransporter();
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject,
    text,
    html,
  });
}