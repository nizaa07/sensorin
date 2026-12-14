import { describe, expect, it } from 'vitest';
import { idPiiRule } from '@/src/engine/rules/id-pii.rule';
import { computeMrzCheckDigit, validateTd3MrzLine2 } from '@/src/engine/rules/validators/mrz-check';
import { validateNik } from '@/src/engine/rules/validators/nik-date';

function emptyCtx(fullText: string) {
  return { fullText, words: [], qrDetections: [], scaleX: 1, scaleY: 1 };
}

describe('NIK validation', () => {
  it('accepts valid male NIK (DD 01-31)', () => {
    const res = validateNik('3273011508950002');
    expect(res.valid).toBe(true);
    expect(res.gender).toBe('Laki-laki');
  });

  it('accepts valid female NIK (DD 41-71)', () => {
    const res = validateNik('3174025504980001'); // DD=55 -> day 15, month 04
    expect(res.valid).toBe(true);
    expect(res.gender).toBe('Perempuan');
  });

  it('rejects invalid calendar dates (e.g., 31 Feb)', () => {
    expect(validateNik('3273013102950002').valid).toBe(false);
    expect(validateNik('3273017102950002').valid).toBe(false);
  });

  it('rejects random 16-digit numbers with invalid month or zero region', () => {
    expect(validateNik('3273011519950002').valid).toBe(false); // month 19
    expect(validateNik('0073011508950002').valid).toBe(false); // province 00
    expect(validateNik('3273011508950000').valid).toBe(false); // seq 0000
  });
});

describe('idPiiRule', () => {
  it('detects NIK, No. KK, and NPWP with context', () => {
    const text = `
      PROVINSI JAWA BARAT
      NIK : 3273011508950002
      KARTU KELUARGA No. KK 3273019918020004
      NPWP: 09.254.294.3-407.000
    `;
    const findings = idPiiRule.evaluate(emptyCtx(text));
    const ids = findings.map((f) => f.ruleId);
    expect(ids).toContain('id-nik-16');
    expect(ids).toContain('id-kk-16');
    expect(ids).toContain('id-npwp-15');
  });

  it('validates ICAO TD3 Passport MRZ check digits', () => {
    const doc = 'A12345678';
    const dob = '950815';
    const exp = '300101';
    const docC = computeMrzCheckDigit(doc);
    const dobC = computeMrzCheckDigit(dob);
    const expC = computeMrzCheckDigit(exp);
    const line1 = 'P<IDNDOE<<JOHN<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<';
    const line2 = `${doc}${docC}IDN${dob}${dobC}M${exp}${expC}<<<<<<<<<<<<<<<0`;
    expect(line1.length).toBe(44);
    expect(line2.length).toBe(44);
    expect(validateTd3MrzLine2(line2)).toBe(true);

    const findings = idPiiRule.evaluate(emptyCtx(`${line1}\n${line2}`));
    expect(findings.some((f) => f.ruleId === 'id-passport-mrz')).toBe(true);
  });
});
