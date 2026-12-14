const WEIGHTS = [7, 3, 1] as const;

function charValue(ch: string): number {
  if (ch === '<') return 0;
  const code = ch.charCodeAt(0);
  if (code >= 48 && code <= 57) return code - 48; // 0-9
  if (code >= 65 && code <= 90) return code - 55; // A-Z -> 10-35
  return 0;
}

export function computeMrzCheckDigit(field: string): number {
  let sum = 0;
  for (let i = 0; i < field.length; i++) {
    const weight = WEIGHTS[i % 3] ?? 1;
    sum += charValue(field[i] ?? '<') * weight;
  }
  return sum % 10;
}

/**
 * Validates ICAO 9303 TD3 (2-line x 44-char) Passport MRZ line 2 check digits:
 * - Passport number (0..8) + check (9)
 * - Birth date (13..18) + check (19)
 * - Expiry date (21..26) + check (27)
 */
export function validateTd3MrzLine2(line2: string): boolean {
  const clean = line2.trim().toUpperCase();
  if (clean.length !== 44) return false;

  const docNum = clean.slice(0, 9);
  const docCheck = Number.parseInt(clean[9] ?? '', 10);
  const dob = clean.slice(13, 19);
  const dobCheck = Number.parseInt(clean[19] ?? '', 10);
  const exp = clean.slice(21, 27);
  const expCheck = Number.parseInt(clean[27] ?? '', 10);

  if (Number.isNaN(docCheck) || Number.isNaN(dobCheck) || Number.isNaN(expCheck)) {
    return false;
  }

  return (
    computeMrzCheckDigit(docNum) === docCheck &&
    computeMrzCheckDigit(dob) === dobCheck &&
    computeMrzCheckDigit(exp) === expCheck
  );
}
