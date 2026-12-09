import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import {
  generateStrongSignupPassword,
  validateSignupName,
  validateSignupPassword,
} from "./signupValidation.js";

test("rejects gibberish and keyboard-mash names", () => {
  for (const name of ["hdjhshj", "biuswg", "asdfgh", "qwerty", "aaaa"]) {
    assert.notEqual(validateSignupName(name), "", `${name} should be rejected`);
  }
});

test("accepts names with supported punctuation and regional letters", () => {
  assert.equal(validateSignupName("Mary-Jane O'Connor"), "");
  assert.equal(validateSignupName("ಕಾವ್ಯ ರಾವ್"), "");
  assert.notEqual(validateSignupName("Asha2 Rao"), "");
});

test("enforces strong password composition and pattern checks", () => {
  assert.equal(validateSignupPassword("Lime!Trail7@Mango"), "");
  for (const password of [
    "11223344",
    "12345678",
    "98765",
    "qwerasdf",
    "password",
    "abcd1234",
    "Strong!Aa11Bcd",
  ]) {
    assert.notEqual(validateSignupPassword(password), "", `${password} should be rejected`);
  }
});

test("rejects passwords containing name or email username fragments", () => {
  assert.match(validateSignupPassword("Asha!River7@Cloud", "Asha Rao", "buyer@example.org"), /name or email username/i);
  assert.match(validateSignupPassword("Buyer!Xilo7@Cloud", "Asha Rao", "buyer@example.org"), /name or email username/i);
});

test("suggests a secure 14–16 character password accepted by the validator", () => {
  const suggestion = generateStrongSignupPassword("Asha Rao", "buyer@example.org", webcrypto);
  assert.ok(suggestion.length >= 14 && suggestion.length <= 16);
  assert.equal(validateSignupPassword(suggestion, "Asha Rao", "buyer@example.org"), "");
});
