/**
 * Validates a numeric string (13-19 digits) using the Luhn checksum algorithm.
 * Rejects trivial all-same-digit sequences.
 */
export function validateLuhn(raw: string): boolean {
  const digits = raw.replace(/[\s-]+/g, '');
  if (!/^\d{13,19}$/.test(digits)) {
    return false;
  }

  if (/^(\d)\1+$/.test(digits)) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number.parseInt(digits[i] ?? '0', 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}
