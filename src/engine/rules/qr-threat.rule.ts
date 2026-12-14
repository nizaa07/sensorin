import { scaleBoundingBox } from './bbox-mapper';
import type { DetectionRule, RawRuleMatch, RuleContext } from './types';

interface QrThreatPattern {
  readonly ruleId: string;
  readonly label: string;
  readonly test: (text: string) => boolean;
}

const QR_THREAT_PATTERNS: readonly QrThreatPattern[] = [
  {
    ruleId: 'qr-otpauth',
    label: 'QR Autentikasi 2FA (otpauth)',
    test: (t) => /^otpauth(?:-migration)?:\/\//i.test(t.trim()),
  },
  {
    ruleId: 'qr-session-login',
    label: 'QR Login Sesi (WhatsApp/Discord/Telegram)',
    test: (t) =>
      /^(?:https?:\/\/(?:discord\.com\/ra\/|wa\.me\/)|tg:\/\/login\?token=)/i.test(t.trim()) ||
      /^\d+@[A-Za-z0-9+/=]{16,},[A-Za-z0-9+/=]{16,}/.test(t.trim()),
  },
  {
    ruleId: 'qr-boarding-pass',
    label: 'Barcode Boarding Pass (IATA BCBP)',
    test: (t) => /^M1[A-Z\s/]{18,}[A-Z0-9]{5,}/.test(t.trim()),
  },
];

export const qrThreatRule: DetectionRule = {
  category: 'qr_code',

  evaluate(ctx: RuleContext): readonly RawRuleMatch[] {
    const matches: RawRuleMatch[] = [];

    for (const qr of ctx.qrDetections) {
      const matchedPattern = QR_THREAT_PATTERNS.find((p) => p.test(qr.text));
      if (!matchedPattern) continue;

      matches.push({
        ruleId: matchedPattern.ruleId,
        category: 'qr_code',
        label: matchedPattern.label,
        severity: 'high',
        rawValue: qr.text,
        confidence: 0.98,
        bbox: qr.bbox
          ? scaleBoundingBox(qr.bbox, ctx.scaleX, ctx.scaleY)
          : undefined,
      });
    }

    return matches;
  },
};
