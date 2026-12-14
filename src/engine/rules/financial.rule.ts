import { mapTextToBoundingBox } from './bbox-mapper';
import type { DetectionRule, RawRuleMatch, RuleContext } from './types';
import { findBip39SeedPhrases } from './validators/bip39-wordlist';
import { validateLuhn } from './validators/luhn';

const OTP_CONTEXT_RE =
  /\b(OTP|KODE\s+VERIFIKASI|KODE\s+OTP|JANGAN\s+BERIKAN|RAHASIA|PIN|VERIFICATION(?:\s+CODE)?|USE\s+(?:THE\s+)?CODE|SECURITY\s+CODE|PASSCODE|ONE-TIME|2FA|TOTP)\b/i;

const CARD_CONTEXT_RE =
  /\b(VISA|MASTERCARD|DEBIT|CREDIT|VALID\s*THRU|EXPIRES|GPN|CARD\s*NUMBER|BRITAMA|MANDIRI|BCA|BNI|BRI|CIMB|PERMATA|ELECTRONIC\s*USE)\b/i;

function normalizeOcrDigits(raw: string): string {
  return raw
    .replace(/[Oo]/g, '0')
    .replace(/[Il|]/g, '1')
    .replace(/Z/g, '2')
    .replace(/S/g, '5')
    .replace(/B/g, '8')
    .replace(/\D/g, '');
}

export const financialRule: DetectionRule = {
  category: 'financial',

  evaluate(ctx: RuleContext): readonly RawRuleMatch[] {
    const matches: RawRuleMatch[] = [];
    const seen = new Set<string>();
    const text = ctx.fullText;

    // 1. Credit / Debit Card (13-19 digits passing Luhn)
    const cardRe = /\b(?:\d[\s-]?){12,18}\d\b/g;
    for (const m of text.matchAll(cardRe)) {
      const raw = m[0];
      const digits = raw.replace(/\D/g, '');
      if (digits.length < 13 || digits.length > 19 || seen.has(digits)) continue;

      if (validateLuhn(digits)) {
        seen.add(digits);
        const idx = m.index ?? 0;
        matches.push({
          ruleId: 'fin-card-luhn',
          category: 'financial',
          label: 'Nomor Kartu Kredit/Debit',
          severity: 'high',
          rawValue: digits,
          confidence: 0.94,
          bbox: mapTextToBoundingBox(raw, ctx.words, ctx.scaleX, ctx.scaleY),
          startIndex: idx,
          endIndex: idx + raw.length,
        });
      }
    }

    // 1b. Physical card group fallback with OCR-digit normalization when card context exists
    if (CARD_CONTEXT_RE.test(text)) {
      const cardGroupRe =
        /\b[0-9OoIl|ZSB]{4}(?:[\s.-]*[0-9OoIl|ZSB]{4}){2,3}\b/g;
      for (const m of text.matchAll(cardGroupRe)) {
        const raw = m[0];
        const digits = normalizeOcrDigits(raw);
        if (digits.length < 13 || digits.length > 19 || seen.has(digits)) continue;

        seen.add(digits);
        const luhnOk = validateLuhn(digits);
        matches.push({
          ruleId: luhnOk ? 'fin-card-luhn' : 'fin-card-context',
          category: 'financial',
          label: 'Nomor Kartu Kredit/Debit',
          severity: luhnOk ? 'high' : 'medium',
          rawValue: digits,
          confidence: luhnOk ? 0.92 : 0.82,
          bbox: mapTextToBoundingBox(raw, ctx.words, ctx.scaleX, ctx.scaleY),
        });
      }
    }

    // 2. OTP / PIN (4-6 digits within proximity of OTP/PIN keywords)
    const otpRe = /\b\d{4,6}\b/g;
    for (const m of text.matchAll(otpRe)) {
      const code = m[0];
      const idx = m.index ?? 0;
      if (seen.has(`otp:${code}`)) continue;

      const windowStart = Math.max(0, idx - 80);
      const windowEnd = Math.min(text.length, idx + code.length + 80);
      if (OTP_CONTEXT_RE.test(text.slice(windowStart, windowEnd))) {
        seen.add(`otp:${code}`);
        matches.push({
          ruleId: 'fin-otp-pin',
          category: 'financial',
          label: 'Kode OTP / PIN',
          severity: 'high',
          rawValue: code,
          confidence: 0.88,
          bbox: mapTextToBoundingBox(code, ctx.words, ctx.scaleX, ctx.scaleY),
          startIndex: idx,
          endIndex: idx + code.length,
        });
      }
    }

    // 3. Crypto Seed Phrase (12 or 24 consecutive BIP-39 words)
    const phrases = findBip39SeedPhrases(text);
    for (const phrase of phrases) {
      if (seen.has(phrase)) continue;
      seen.add(phrase);
      matches.push({
        ruleId: 'fin-bip39-seed',
        category: 'financial',
        label: 'Crypto Seed Phrase (BIP-39)',
        severity: 'high',
        rawValue: phrase,
        confidence: 0.99,
        bbox: mapTextToBoundingBox(phrase, ctx.words, ctx.scaleX, ctx.scaleY),
      });
    }

    return matches;
  },
};
