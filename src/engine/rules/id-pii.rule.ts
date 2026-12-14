import { mapTextToBoundingBox } from './bbox-mapper';
import type { DetectionRule, RawRuleMatch, RuleContext } from './types';
import { validateTd3MrzLine2 } from './validators/mrz-check';
import { validateNik } from './validators/nik-date';

const NIK_CONTEXT_RE = /\b(NIK|KTP|PROVINSI|KABUPATEN|KOTA|KECAMATAN|KELURAHAN)\b/i;
const KK_CONTEXT_RE = /\b(KARTU\s+KELUARGA|NO\.?\s*KK|NOMOR\s+KK|KEPALA\s+KELUARGA)\b/i;
const NPWP_CONTEXT_RE = /\b(NPWP|DJP|PAJAK|DIREKTORAT\s+JENDERAL\s+PAJAK)\b/i;

function hasNearbyContext(text: string, index: number, length: number, re: RegExp): boolean {
  const start = Math.max(0, index - 100);
  const end = Math.min(text.length, index + length + 100);
  return re.test(text.slice(start, end));
}

export const idPiiRule: DetectionRule = {
  category: 'id_pii',

  evaluate(ctx: RuleContext): readonly RawRuleMatch[] {
    const matches: RawRuleMatch[] = [];
    const seenValues = new Set<string>();
    const text = ctx.fullText;

    // 1. 16-digit sequences -> NIK or No. KK
    const sixteenDigitRe = /\b(?:\d[\s-]?){15}\d\b/g;
    for (const m of text.matchAll(sixteenDigitRe)) {
      const raw = m[0];
      const digits = raw.replace(/\D/g, '');
      if (digits.length !== 16 || seenValues.has(digits)) continue;
      const idx = m.index ?? 0;

      const isKkContext = hasNearbyContext(text, idx, raw.length, KK_CONTEXT_RE);
      const isNikContext = hasNearbyContext(text, idx, raw.length, NIK_CONTEXT_RE);
      const nikCheck = validateNik(digits);

      if (isKkContext && (!isNikContext || !nikCheck.valid)) {
        seenValues.add(digits);
        matches.push({
          ruleId: 'id-kk-16',
          category: 'id_pii',
          label: 'Nomor Kartu Keluarga (KK)',
          severity: 'high',
          rawValue: digits,
          confidence: 0.92,
          bbox: mapTextToBoundingBox(digits, ctx.words, ctx.scaleX, ctx.scaleY),
          startIndex: idx,
          endIndex: idx + raw.length,
        });
      } else if (nikCheck.valid) {
        seenValues.add(digits);
        matches.push({
          ruleId: 'id-nik-16',
          category: 'id_pii',
          label: 'Nomor Induk Kependudukan (NIK)',
          severity: 'high',
          rawValue: digits,
          confidence: isNikContext ? 0.97 : 0.84,
          bbox: mapTextToBoundingBox(digits, ctx.words, ctx.scaleX, ctx.scaleY),
          startIndex: idx,
          endIndex: idx + raw.length,
        });
      }
    }

    // 2. NPWP 15-digit formatted (XX.XXX.XXX.X-XXX.XXX)
    // NIST SP 800-122: standalone NPWP is 'medium'; escalates to 'high' if combined with NIK/KK
    const hasCombinedId = matches.some(
      (item) => item.ruleId === 'id-nik-16' || item.ruleId === 'id-kk-16',
    );
    const npwpSeverity = hasCombinedId ? 'high' : 'medium';

    const npwpFormattedRe = /\b\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}\b/g;
    for (const m of text.matchAll(npwpFormattedRe)) {
      const raw = m[0];
      if (seenValues.has(raw)) continue;
      seenValues.add(raw);
      const idx = m.index ?? 0;
      const hasCtx = hasNearbyContext(text, idx, raw.length, NPWP_CONTEXT_RE);
      matches.push({
        ruleId: 'id-npwp-15',
        category: 'id_pii',
        label: 'Nomor Pokok Wajib Pajak (NPWP)',
        severity: npwpSeverity,
        rawValue: raw,
        confidence: hasCtx ? 0.96 : 0.88,
        bbox: mapTextToBoundingBox(raw, ctx.words, ctx.scaleX, ctx.scaleY),
        startIndex: idx,
        endIndex: idx + raw.length,
      });
    }

    // 3. NPWP 16-digit with NPWP/DJP context
    const npwp16Re = /\b\d{16}\b/g;
    for (const m of text.matchAll(npwp16Re)) {
      const raw = m[0];
      if (seenValues.has(raw)) continue;
      const idx = m.index ?? 0;
      if (hasNearbyContext(text, idx, raw.length, NPWP_CONTEXT_RE)) {
        seenValues.add(raw);
        matches.push({
          ruleId: 'id-npwp-16',
          category: 'id_pii',
          label: 'NPWP (16 Digit)',
          severity: npwpSeverity,
          rawValue: raw,
          confidence: 0.9,
          bbox: mapTextToBoundingBox(raw, ctx.words, ctx.scaleX, ctx.scaleY),
          startIndex: idx,
          endIndex: idx + raw.length,
        });
      }
    }

    // 4. Passport MRZ (TD3 2-line 44 chars with <<< and check-digit verification)
    const lines = text.split(/\r?\n/).map((l) => l.trim().replace(/\s+/g, ''));
    for (let i = 0; i < lines.length - 1; i++) {
      const line1 = lines[i] ?? '';
      const line2 = lines[i + 1] ?? '';
      if (
        line1.length === 44 &&
        line2.length === 44 &&
        line1.startsWith('P<') &&
        line1.includes('<<') &&
        validateTd3MrzLine2(line2)
      ) {
        const combined = `${line1}\n${line2}`;
        if (seenValues.has(combined)) continue;
        seenValues.add(combined);
        matches.push({
          ruleId: 'id-passport-mrz',
          category: 'id_pii',
          label: 'Passport MRZ (ICAO)',
          severity: 'high',
          rawValue: line2,
          confidence: 0.98,
          bbox: mapTextToBoundingBox(line2, ctx.words, ctx.scaleX, ctx.scaleY),
        });
      }
    }

    return matches;
  },
};
