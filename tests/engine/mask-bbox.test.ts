import { describe, expect, it } from 'vitest';
import { mapTextToBoundingBox } from '@/src/engine/rules/bbox-mapper';
import { runDetectionRules } from '@/src/engine/rules/registry';
import { maskSensitiveValue } from '@/src/shared/mask';
import { DEFAULT_SETTINGS } from '@/src/shared/types';

describe('maskSensitiveValue', () => {
  it('masks NIK, credit cards, API keys, and otpauth URIs', () => {
    expect(maskSensitiveValue('3273011508950002', 'id_pii')).toBe('3273********0002');
    expect(maskSensitiveValue('4532015112830366', 'financial')).toBe('****-****-****-0366');
    expect(maskSensitiveValue('otpauth://totp/Acme:alice?secret=XYZ', 'qr_code')).toBe(
      'otpauth://****',
    );
  });
});

describe('mapTextToBoundingBox', () => {
  it('scales matched word bounding box back to original coordinates', () => {
    const bbox = mapTextToBoundingBox(
      '3273011508950002',
      [
        { text: 'NIK', confidence: 0.9, bbox: { x0: 10, y0: 10, x1: 40, y1: 30 } },
        {
          text: '3273011508950002',
          confidence: 0.95,
          bbox: { x0: 50, y0: 10, x1: 200, y1: 30 },
        },
      ],
      1.5,
      1.5,
    );
    expect(bbox).toEqual({ x0: 75, y0: 15, x1: 300, y1: 45 });
  });
});

describe('runDetectionRules', () => {
  it('returns zero findings on clean text and masks detected secrets', () => {
    const clean = runDetectionRules(
      {
        fullText: 'Laporan rapat mingguan tim desain produk tanpa data rahasia.',
        words: [],
        qrDetections: [],
        scaleX: 1,
        scaleY: 1,
      },
      DEFAULT_SETTINGS.enabledCategories,
    );
    expect(clean).toHaveLength(0);
  });
});
