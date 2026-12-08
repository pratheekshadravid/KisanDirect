import { isValidEmailSyntax, normalizeIndianPhone } from "./validation.js";

export function recipientRestrictionError(kind, recipient) {
  if (String(process.env.RESTRICT_TO_ALLOWED_RECIPIENTS || "").trim().toLowerCase() !== "true") return null;

  const isEmail = kind === "email";
  const variables = isEmail ? ["ALLOWED_EMAIL_1", "ALLOWED_EMAIL_2"] : ["ALLOWED_PHONE_1", "ALLOWED_PHONE_2"];
  const allowed = variables.map((variable) => {
    const value = String(process.env[variable] || "").trim();
    if (!value) return null;
    if (isEmail) return isValidEmailSyntax(value) ? value.toLowerCase() : null;
    return normalizeIndianPhone(value)?.e164 || null;
  });
  if (allowed.some((value) => !value) || new Set(allowed).size !== 2) {
    return {
      status: 503,
      message: `RESTRICT_TO_ALLOWED_RECIPIENTS is enabled; configure two distinct valid ${isEmail ? "email addresses" : "Indian mobile numbers"} in ${variables.join(" and ")}.`,
    };
  }

  const normalizedRecipient = isEmail
    ? String(recipient || "").trim().toLowerCase()
    : normalizeIndianPhone(recipient)?.e164;
  if (!normalizedRecipient || !allowed.includes(normalizedRecipient)) {
    return { status: 403, message: "This recipient is not in the configured allowlist." };
  }
  return null;
}
