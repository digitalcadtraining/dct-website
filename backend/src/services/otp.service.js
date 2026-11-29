/**
 * OTP Service
 * WhatsApp OTP via AiSensy + safe development fallback.
 *
 * Required .env:
 * OTP_DEV_MODE=true
 * AISENSY_API_KEY=your_api_key
 * AISENSY_CAMPAIGN_NAME=dct_login_otp
 * AISENSY_API_URL=https://backend.aisensy.com/campaign/t1/api/v2
 */

const { prisma } = require("../config/db");
const { hashString } = require("../utils/helpers");
const { otpIdentity } = require("../utils/phoneIdentity");
const { randomInt } = require("node:crypto");
const {
  OTP_LENGTH,
  OTP_EXPIRES_MINUTES,
  OTP_MAX_ATTEMPTS,
} = require("../config/constants");

function isDevOtpMode() {
  return String(process.env.OTP_DEV_MODE || "").toLowerCase() === "true";
}

async function sendViaAiSensy(destination, otp) {
  const apiKey = process.env.AISENSY_API_KEY;
  const campaignName = process.env.AISENSY_CAMPAIGN_NAME;
  const apiUrl =
    process.env.AISENSY_API_URL ||
    "https://backend.aisensy.com/campaign/t1/api/v2";

  if (!apiKey) {
    throw new Error("AISENSY_API_KEY is missing in backend .env");
  }

  if (!campaignName) {
    throw new Error("AISENSY_CAMPAIGN_NAME is missing in backend .env");
  }

  const body = {
    apiKey,
    campaignName,
    destination,
    userName: "Digital CAD Training and Services",

    // Body OTP parameter
    templateParams: [String(otp)],

    source: process.env.AISENSY_SOURCE || "new-landing-page form",
    media: {},

    // AiSensy generated curl uses this button structure for Copy Code.
    // Keep sub_type as "url" because this is what AiSensy generated for your campaign.
    buttons: [
      {
        type: "button",
        sub_type: "url",
        index: 0,
        parameters: [
          {
            type: "text",
            text: String(otp),
          },
        ],
      },
    ],

    carouselCards: [],
    location: {},
    attributes: {},
    paramsFallbackValue: {
      FirstName: String(otp),
    },
  };

  console.log("AiSensy OTP request for campaign:", campaignName);

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let data = null;

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!response.ok) {
    throw new Error(
      `AiSensy OTP error (${response.status}): ${data?.message || data?.error || text || "Request failed"}`,
    );
  }

  const statusText = String(
    data?.status || data?.success || data?.message || "",
  ).toLowerCase();
  if (
    data?.success === false ||
    statusText.includes("failed") ||
    statusText.includes("error")
  ) {
    throw new Error(
      `AiSensy OTP failed: ${data?.message || data?.error || text}`,
    );
  }

  console.log("AiSensy OTP accepted");
  return data;
}

const sendOtp = async (phone, purpose) => {
  const normalizedPhone = otpIdentity(phone, purpose);
  const otp = String(randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000);

  await prisma.otpVerification.updateMany({
    where: { phone: normalizedPhone, purpose, is_used: false },
    data: { is_used: true },
  });

  await prisma.otpVerification.create({
    data: {
      phone: normalizedPhone,
      otp: hashString(otp),
      purpose,
      expires_at: expiresAt,
    },
  });

  if (isDevOtpMode()) {
    console.log(
      `\n📱 DCT OTP for ${normalizedPhone} [${purpose}]: \x1b[33m${otp}\x1b[0m (expires in ${OTP_EXPIRES_MINUTES} min)\n`,
    );
    return { success: true, otp };
  }

  await sendViaAiSensy(purpose === "PASSWORD_RESET" ? normalizedPhone : `91${normalizedPhone}`, otp);
  return { success: true };
};

const verifyOtp = async (phone, otp, purpose) => {
  const normalizedPhone = otpIdentity(phone, purpose);

  const record = await prisma.otpVerification.findFirst({
    where: {
      phone: normalizedPhone,
      purpose,
      is_used: false,
      expires_at: { gt: new Date() },
    },
    orderBy: { created_at: "desc" },
  });

  if (!record) {
    return {
      valid: false,
      message: "OTP expired or not found. Please request a new one.",
    };
  }

  if (Number(record.attempts || 0) >= OTP_MAX_ATTEMPTS) return { valid: false, message: "Too many wrong attempts. Please request a new OTP." };
  const attemptsAfterThisTry = Number(record.attempts || 0) + 1;
  const correct = record.otp === hashString(String(otp));
  const consumed = await prisma.otpVerification.updateMany({
    where: { id: record.id, is_used: false, expires_at: { gt: new Date() }, attempts: Number(record.attempts || 0) },
    data: { attempts: { increment: 1 }, is_used: correct || attemptsAfterThisTry >= OTP_MAX_ATTEMPTS },
  });
  if (!consumed.count) return { valid: false, message: "OTP expired or already used. Please request a new one." };

  if (record.otp !== hashString(String(otp))) {
    if (attemptsAfterThisTry >= OTP_MAX_ATTEMPTS) {
      return {
        valid: false,
        message: "Too many wrong attempts. Please request a new OTP.",
      };
    }

    const remaining = OTP_MAX_ATTEMPTS - attemptsAfterThisTry;
    return {
      valid: false,
      message: `Incorrect OTP. ${remaining} attempt(s) remaining.`,
    };
  }

  return { valid: true };
};

module.exports = { sendOtp, verifyOtp };
