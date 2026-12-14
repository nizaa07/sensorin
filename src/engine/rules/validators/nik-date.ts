export interface NikValidationResult {
  readonly valid: boolean;
  readonly gender?: 'Laki-laki' | 'Perempuan';
}

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

/**
 * Validates 16-digit Indonesian NIK structure:
 * - Digits 1-6: Kode wilayah (province != 00, regency != 00, district != 00)
 * - Digits 7-12: DDMMYY (DD 01-31 for male, 41-71 for female; MM 01-12)
 * - Digits 13-16: Sequence number (cannot be 0000)
 */
export function validateNik(rawDigits: string): NikValidationResult {
  const digits = rawDigits.replace(/\D/g, '');
  if (!/^\d{16}$/.test(digits)) {
    return { valid: false };
  }

  const prov = digits.slice(0, 2);
  const regency = digits.slice(2, 4);
  const district = digits.slice(4, 6);
  if (prov === '00' || regency === '00' || district === '00') {
    return { valid: false };
  }

  const ddRaw = Number.parseInt(digits.slice(6, 8), 10);
  const mm = Number.parseInt(digits.slice(8, 10), 10);
  const yy = Number.parseInt(digits.slice(10, 12), 10);
  const seq = digits.slice(12, 16);

  if (seq === '0000') {
    return { valid: false };
  }

  if (mm < 1 || mm > 12) {
    return { valid: false };
  }

  let day = ddRaw;
  let gender: 'Laki-laki' | 'Perempuan' = 'Laki-laki';
  if (ddRaw > 40) {
    day = ddRaw - 40;
    gender = 'Perempuan';
  }

  const maxDay = DAYS_IN_MONTH[mm - 1] ?? 31;
  if (day < 1 || day > maxDay) {
    return { valid: false };
  }

  // Leap year check for Feb 29 (assume 1900+yy or 2000+yy: both 1900 wasn't leap, 2000 was)
  if (mm === 2 && day === 29 && yy % 4 !== 0) {
    return { valid: false };
  }

  return { valid: true, gender };
}
