import { lookup, resolveMx } from "node:dns/promises";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";

const emailPattern = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

export function normalizeIndianPhone(phone) {
  const parsed = parsePhoneNumberFromString(String(phone || "").trim(), "IN");
  if (!parsed?.isValid() || parsed.country !== "IN" || parsed.getType() !== "MOBILE") return null;
  const digits = parsed.nationalNumber;
  if (!/^[6-9]\d{9}$/.test(digits)) return null;
  if (/(.)\1{6,}/.test(digits)) return null;
  if ([1, 2, 3].some((period) => digits.split("").every((digit, index) => digit === digits[index % period]))) {
    return null;
  }
  for (const step of [-1, 1]) {
    let sequenceLength = 1;
    for (let index = 1; index < digits.length; index += 1) {
      const expected = (Number(digits[index - 1]) + step + 10) % 10;
      sequenceLength = Number(digits[index]) === expected ? sequenceLength + 1 : 1;
      if (sequenceLength >= 7) return null;
    }
  }
  if (new Set(digits).size === 1) return null;
  return { nationalNumber: digits, e164: parsed.number };
}

export function isValidIndianPhone(phone) {
  return normalizeIndianPhone(phone) !== null;
}

export function isValidEmailSyntax(email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (normalized.length > 254 || !emailPattern.test(normalized) || normalized.includes("..")) return false;

  const [local, domain] = normalized.split("@");
  if (local.length > 64 || local.startsWith(".") || local.endsWith(".")) return false;
  return true;
}

export async function emailHasValidDomain(email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!isValidEmailSyntax(normalized)) return false;
  const [, domain] = normalized.split("@");
  try {
    const records = await resolveMx(domain);
    const mailExchanges = records.filter(({ exchange }) => exchange && exchange !== ".");
    if (mailExchanges.length > 0) return true;
    if (records.length > 0) return false;
  } catch (error) {
    if (error.code !== "ENOTFOUND" && error.code !== "ENODATA") throw error;
  }
  try {
    await lookup(domain);
    return true;
  } catch (error) {
    if (error.code === "ENOTFOUND" || error.code === "ENODATA") return false;
    throw error;
  }
}
