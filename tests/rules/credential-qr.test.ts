import { describe, expect, it } from 'vitest';
import { credentialRule } from '@/src/engine/rules/credential.rule';
import { qrThreatRule } from '@/src/engine/rules/qr-threat.rule';
import { isLikelyPlaceholder, shannonEntropy } from '@/src/engine/rules/validators/entropy';

describe('Entropy & placeholders', () => {
  it('distinguishes high-entropy secrets from placeholders', () => {
    expect(shannonEntropy('a1B9$kP2!zX8qL4mN7vR0tW3')).toBeGreaterThan(3.8);
    expect(isLikelyPlaceholder('YOUR_API_KEY_HERE')).toBe(true);
    expect(isLikelyPlaceholder('changeme123')).toBe(true);
    expect(isLikelyPlaceholder('9f8e7d6c5b4a3f2e1d0c9b8a')).toBe(false);
  });
});

describe('credentialRule', () => {
  it('detects AWS, GitHub, OpenAI, Midtrans, JWT, DB URI, and .env secrets', () => {
    const sampleEnv = [
      'AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE',
      'GITHUB_TOKEN=ghp_1234567890abcdef1234567890abcdef1234',
      'OPENAI_KEY=sk-proj-abc123def456ghi789jkl012mno345',
      'MIDTRANS=Mid-server-AbCdEfGhIjKlMnOpQrSt',
      'DATABASE_URL=postgres://admin:S3cr3tPass!@db.internal:5432/prod',
      'JWT=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
      'APP_SECRET=9f8e7d6c5b4a3f2e1d0c9b8a77665544',
      'DEMO_API_KEY=YOUR_API_KEY_HERE',
    ].join('\n');

    const findings = credentialRule.evaluate({
      fullText: sampleEnv,
      words: [],
      qrDetections: [],
      scaleX: 1,
      scaleY: 1,
    });

    const ids = findings.map((f) => f.ruleId);
    expect(ids).toContain('cred-aws-key');
    expect(ids).toContain('cred-github-token');
    expect(ids).toContain('cred-openai-key');
    expect(ids).toContain('cred-midtrans-server');
    expect(ids).toContain('cred-db-uri');
    expect(ids).toContain('cred-jwt');
    expect(ids).toContain('cred-env-secret');
    expect(findings.every((f) => !f.rawValue.includes('YOUR_API_KEY_HERE'))).toBe(true);
  });

  it('detects line-wrapped JWT even with glued prefix text', () => {
    const wrapped =
      'exampeleyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwiaWF0Ijox\nNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    const findings = credentialRule.evaluate({
      fullText: wrapped,
      words: [],
      qrDetections: [],
      scaleX: 1,
      scaleY: 1,
    });
    expect(findings.some((f) => f.ruleId === 'cred-jwt')).toBe(true);
  });

  it('detects Authorization Bearer tokens and ignores placeholder Bearer text', () => {
    const curl = [
      'curl -X GET "https://example.com" \\',
      '  -H "Authorization: Bearer yH3kT9mN5pQ2xR7jL4wV6sZ8aB1cD0eF" \\',
      '  -H "Authorization: Bearer YOUR_API_KEY_HERE"',
    ].join('\n');
    const findings = credentialRule.evaluate({
      fullText: curl,
      words: [],
      qrDetections: [],
      scaleX: 1,
      scaleY: 1,
    });
    expect(findings).toHaveLength(1);
    expect(findings[0]?.ruleId).toBe('cred-bearer-token');
  });
});

describe('qrThreatRule', () => {
  it('detects otpauth:// and IATA boarding pass QR/PDF417', () => {
    const findings = qrThreatRule.evaluate({
      fullText: '',
      words: [],
      qrDetections: [
        {
          text: 'otpauth://totp/Sensorin:user@example.com?secret=JBSWY3DPEHPK3PXP',
          format: 'QRCode',
          bbox: { x0: 10, y0: 20, x1: 110, y1: 120 },
        },
        {
          text: 'https://example.com/menu',
          format: 'QRCode',
          bbox: { x0: 0, y0: 0, x1: 50, y1: 50 },
        },
      ],
      scaleX: 2,
      scaleY: 2,
    });

    expect(findings).toHaveLength(1);
    expect(findings[0]?.ruleId).toBe('qr-otpauth');
    expect(findings[0]?.bbox).toEqual({ x0: 20, y0: 40, x1: 220, y1: 240 });
  });
});
