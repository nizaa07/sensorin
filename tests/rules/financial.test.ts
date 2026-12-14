import { describe, expect, it } from 'vitest';
import { financialRule } from '@/src/engine/rules/financial.rule';
import { validateLuhn } from '@/src/engine/rules/validators/luhn';

function emptyCtx(fullText: string) {
  return { fullText, words: [], qrDetections: [], scaleX: 1, scaleY: 1 };
}

describe('Luhn validator', () => {
  it('accepts valid Visa test card and rejects invalid checksum', () => {
    expect(validateLuhn('4532 0151 1283 0366')).toBe(true);
    expect(validateLuhn('4532 0151 1283 0367')).toBe(false);
    expect(validateLuhn('0000 0000 0000 0000')).toBe(false);
  });
});

describe('financialRule', () => {
  it('detects Luhn card and contextual OTP (Indonesian & English)', () => {
    const text = 'Kartu: 4532015112830366. JANGAN BERIKAN kode OTP 482910 kepada siapa pun.';
    const findings = financialRule.evaluate(emptyCtx(text));
    const ids = findings.map((f) => f.ruleId);
    expect(ids).toContain('fin-card-luhn');
    expect(ids).toContain('fin-otp-pin');

    const englishOtp = 'To complete Yostar verification, please use the code: 915329';
    const enFindings = financialRule.evaluate(emptyCtx(englishOtp));
    expect(enFindings.some((f) => f.ruleId === 'fin-otp-pin')).toBe(true);
  });

  it('detects 12-word BIP-39 seed phrase and ignores normal prose', () => {
    const seed =
      'abandon ability able about above absent absorb abstract absurd abuse access accident';
    const findings = financialRule.evaluate(emptyCtx(`Recovery phrase: ${seed}`));
    expect(findings.some((f) => f.ruleId === 'fin-bip39-seed')).toBe(true);

    const normal =
      'Hari ini saya sedang mencoba membuat aplikasi ekstensi browser lokal untuk menjaga privasi data pengguna Indonesia.';
    const cleanFindings = financialRule.evaluate(emptyCtx(normal));
    expect(cleanFindings).toHaveLength(0);
  });

  it('detects physical debit/credit card with OCR noise and card context', () => {
    const text = 'DEBIT BRI mastercard 522l 8431 O979 5273 VALID THRU 02/26';
    const findings = financialRule.evaluate(emptyCtx(text));
    expect(findings.some((f) => f.category === 'financial')).toBe(true);

    const merged = 'Tabungan BRI BritAma 52218431 0979 5273';
    const mergedFindings = financialRule.evaluate(emptyCtx(merged));
    expect(mergedFindings.some((f) => f.ruleId === 'fin-card-luhn')).toBe(true);
  });
});
