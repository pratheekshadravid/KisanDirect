const namePattern = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u;
const allowedNameClusterTriples = new Set([
  "bhr", "chr", "dhv", "ght", "gny", "ksh", "lch", "lth", "mck", "mpt",
  "nce", "ndr", "ngh", "ngr", "nkr", "nrt", "nst", "nts", "prr", "rch",
  "rld", "rpr", "rst", "sch", "scr", "shr", "sph", "spl", "spr", "squ",
  "str", "tch", "thr",
]);
const keyboardRows = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890"];
const keyboardWalks = [
  ...keyboardRows.flatMap((row) => {
    const patterns = [];
    for (let index = 0; index <= row.length - 4; index += 1) {
      patterns.push(row.slice(index, index + 4));
    }
    return patterns;
  }),
  "1qaz", "2wsx", "3edc", "4rfv", "5tgb", "6yhn", "7ujm",
].flatMap((pattern) => [pattern, [...pattern].reverse().join("")]);
const commonWeakPatterns = ["password", "passw0rd", "welcome", "letmein", "admin", "iloveyou", "changeme"];
const upperChars = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const lowerChars = "abcdefghijkmnopqrstuvwxyz";
const digitChars = "23456789";
const specialChars = "!@#$%^&*";

export function normalizeSignupName(value) {
  return String(value || "").normalize("NFC").trim().replace(/ +/g, " ");
}

function hasKeyboardWalk(value) {
  return keyboardWalks.some((pattern) => value.includes(pattern));
}

export function validateSignupName(value) {
  const name = normalizeSignupName(value);
  if ([...name].length < 2) return "Name must be at least 2 characters long.";
  if ([...name].length > 120) return "Name must be 120 characters or fewer.";
  if (!namePattern.test(name)) return "Use letters, spaces, hyphens, or apostrophes only.";
  if (hasKeyboardWalk(name.toLowerCase().replace(/[^a-z]/g, ""))) {
    return "Keyboard patterns such as qwer or asdf are not valid names.";
  }

  for (const word of name.split(/[ '\u2019-]/)) {
    if (/(.)\1{2,}/iu.test(word)) return "Avoid three or more repeated characters in a name.";
    const latinWord = word.toLowerCase();
    if (!/^[a-z]+$/.test(latinWord)) continue;
    // These pronunciation checks catch obvious keyboard mashes while allowing common name clusters.
    if (/[bcdfghjklmnpqrstvwxz]{4,}/.test(latinWord)) {
      return "Each name word must avoid four or more consecutive consonants.";
    }
    if (latinWord.length >= 3 && !/[aeiouy]/.test(latinWord)) {
      return "Each name word with 3 or more letters must include a vowel (a, e, i, o, u, or y).";
    }
    if (hasKeyboardWalk(latinWord)) return "Keyboard patterns such as qwer or asdf are not valid names.";
    for (let index = 0; index <= latinWord.length - 3; index += 1) {
      const cluster = latinWord.slice(index, index + 3);
      if (/[bcdfghjklmnpqrstvwxz]{3}/.test(cluster) && !allowedNameClusterTriples.has(cluster)) {
        return "This name contains an unusual consonant pattern; please check the spelling.";
      }
    }
  }
  return "";
}

function hasSequentialRun(value) {
  const characters = [...value.toLowerCase()];
  let runLength = 1;
  let direction = 0;
  let previousType = "";
  for (let index = 1; index < characters.length; index += 1) {
    const previous = characters[index - 1].charCodeAt(0);
    const current = characters[index].charCodeAt(0);
    const previousTypeNow = /[a-z]/.test(characters[index - 1]) ? "letter" : /[0-9]/.test(characters[index - 1]) ? "digit" : "";
    const currentType = /[a-z]/.test(characters[index]) ? "letter" : /[0-9]/.test(characters[index]) ? "digit" : "";
    const difference = current - previous;
    if (previousTypeNow && previousTypeNow === currentType && Math.abs(difference) === 1) {
      runLength = previousType === previousTypeNow && direction === difference ? runLength + 1 : 2;
      direction = difference;
      previousType = currentType;
      if (runLength >= 4) return true;
    } else {
      runLength = 1;
      direction = 0;
      previousType = currentType;
    }
  }
  return false;
}

function identityFragment(value) {
  return String(value || "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function identityFragments(name, email) {
  const nameParts = normalizeSignupName(name).split(/[ '\u2019-]/);
  const emailUsername = String(email || "").split("@", 1)[0];
  return [
    ...nameParts,
    emailUsername,
    ...emailUsername.split(/[.+_-]/),
  ].map(identityFragment).filter(Boolean);
}

export function validateSignupPassword(value, name = "", email = "") {
  const password = String(value || "");
  const compact = password.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (password.length < 10) return "Password must be at least 10 characters long.";
  if (!/[A-Z]/.test(password)) return "Add at least one uppercase letter.";
  if (!/[a-z]/.test(password)) return "Add at least one lowercase letter.";
  if (!/[0-9]/.test(password)) return "Add at least one number.";
  if (!/[!@#$%^&*]/.test(password)) return "Add at least one special character: ! @ # $ % ^ & or *.";
  if (/(.)\1/i.test(compact) || /(.{2,4})\1/i.test(compact)) {
    return "Avoid repeated characters or repeated character pairs.";
  }
  if (hasSequentialRun(compact)) return "Avoid sequences of four or more letters or numbers.";
  if (hasKeyboardWalk(compact)) return "Avoid keyboard patterns such as qwerty, asdf, or 1qaz.";
  if (commonWeakPatterns.some((pattern) => compact.includes(pattern))) {
    return "Avoid common or predictable password words.";
  }
  // Compare compacted identity fragments so punctuation or spaces cannot bypass the personal-info check.
  if (identityFragments(name, email).some((fragment) => compact.includes(fragment))) {
    return "Password must not contain your name or email username.";
  }
  return "";
}

function secureIndex(cryptoProvider, limit) {
  const values = new Uint32Array(1);
  const ceiling = Math.floor(0x100000000 / limit) * limit;
  do {
    cryptoProvider.getRandomValues(values);
  } while (values[0] >= ceiling);
  return values[0] % limit;
}

function randomCharacter(cryptoProvider, characters) {
  return characters[secureIndex(cryptoProvider, characters.length)];
}

export function generateStrongSignupPassword(name = "", email = "", cryptoProvider = globalThis.crypto) {
  if (!cryptoProvider?.getRandomValues) throw new Error("A secure browser context is required to suggest a password.");
  // Seed each required character class, then use the same validator to reject patterns and identity matches.
  for (let attempt = 0; attempt < 10000; attempt += 1) {
    const length = 14 + secureIndex(cryptoProvider, 3);
    const characters = [
      randomCharacter(cryptoProvider, upperChars),
      randomCharacter(cryptoProvider, lowerChars),
      randomCharacter(cryptoProvider, digitChars),
      randomCharacter(cryptoProvider, specialChars),
    ];
    const allChars = upperChars + lowerChars + digitChars + specialChars;
    while (characters.length < length) characters.push(randomCharacter(cryptoProvider, allChars));
    for (let index = characters.length - 1; index > 0; index -= 1) {
      const swapIndex = secureIndex(cryptoProvider, index + 1);
      [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
    }
    const suggestion = characters.join("");
    if (!validateSignupPassword(suggestion, name, email)) return suggestion;
  }
  throw new Error("Could not create a password that avoids your name and email. Try again.");
}
