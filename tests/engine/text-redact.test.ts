import { describe, expect, it } from 'vitest';
import { runDetectionRules } from '@/src/engine/rules/registry';
import { redactTextContent } from '@/src/engine/text-redact';
import { DEFAULT_SETTINGS } from '@/src/shared/types';

describe('Text Paste DLP & redactTextContent', () => {
  it('detects and masks Bearer token and JSON access_token while keeping valid JSON', () => {
    const jsonInput = JSON.stringify(
      {
        service: 'sensorin-api',
        headers: {
          Authorization: 'Bearer yH3kT9mN5pQ2xR7jL4wV6sZ8aB1cD0eF',
        },
        auth: {
          access_token: 'tok_live_9f8e7d6c5b4a3f2e1d0c9b8a77',
          note: 'harmless-value',
        },
      },
      null,
      2,
    );

    const findings = runDetectionRules(
      { fullText: jsonInput, words: [], qrDetections: [], scaleX: 1, scaleY: 1 },
      DEFAULT_SETTINGS.enabledCategories,
    );

    expect(findings.length).toBeGreaterThanOrEqual(2);

    const redacted = redactTextContent(jsonInput, findings);
    expect(redacted).not.toContain('yH3kT9mN5pQ2xR7jL4wV6sZ8aB1cD0eF');
    expect(redacted).not.toContain('tok_live_9f8e7d6c5b4a3f2e1d0c9b8a77');
    expect(redacted).toContain('harmless-value');

    const parsed = JSON.parse(redacted) as {
      headers: { Authorization: string };
      auth: { note: string };
    };
    expect(parsed.headers.Authorization).toContain('Bearer ');
    expect(parsed.auth.note).toBe('harmless-value');
  });

  it('masks NIK inside pasted plain text', () => {
    const input = 'Tolong cek data berikut: NIK 3273011508950002 atas nama Budi.';
    const findings = runDetectionRules(
      { fullText: input, words: [], qrDetections: [], scaleX: 1, scaleY: 1 },
      DEFAULT_SETTINGS.enabledCategories,
    );
    expect(findings).toHaveLength(1);
    const redacted = redactTextContent(input, findings);
    expect(redacted).toBe('Tolong cek data berikut: NIK 3273********0002 atas nama Budi.');
  });
});
