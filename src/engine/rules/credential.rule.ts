import { mapTextToBoundingBox } from './bbox-mapper';
import type { DetectionRule, RawRuleMatch, RuleContext } from './types';
import { isLikelyPlaceholder, shannonEntropy } from './validators/entropy';

interface PrefixedKeyPattern {
  readonly ruleId: string;
  readonly label: string;
  readonly regex: RegExp;
  readonly confidence: number;
}

const PREFIXED_PATTERNS: readonly PrefixedKeyPattern[] = [
  {
    ruleId: 'cred-aws-key',
    label: 'AWS Access Key',
    regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
    confidence: 0.97,
  },
  {
    ruleId: 'cred-openai-key',
    label: 'OpenAI API Key',
    regex: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,}\b/g,
    confidence: 0.96,
  },
  {
    ruleId: 'cred-github-token',
    label: 'GitHub Token',
    regex: /\b(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})\b/g,
    confidence: 0.98,
  },
  {
    ruleId: 'cred-google-api',
    label: 'Google API Key',
    regex: /\bAIza[0-9A-Za-z_-]{35}\b/g,
    confidence: 0.97,
  },
  {
    ruleId: 'cred-stripe-live',
    label: 'Stripe Live Key',
    regex: /\bsk_live_[0-9A-Za-z]{16,}\b/g,
    confidence: 0.98,
  },
  {
    ruleId: 'cred-telegram-bot',
    label: 'Telegram Bot Token',
    regex: /\b\d{8,11}:[A-Za-z0-9_-]{35}\b/g,
    confidence: 0.95,
  },
  {
    ruleId: 'cred-midtrans-server',
    label: 'Midtrans Server Key',
    regex: /\b(?:SB-)?Mid-server-[A-Za-z0-9_-]{16,}\b/g,
    confidence: 0.97,
  },
  {
    ruleId: 'cred-xendit-prod',
    label: 'Xendit Production Key',
    regex: /\bxnd_production_[A-Za-z0-9_-]{20,}\b/g,
    confidence: 0.98,
  },
  {
    ruleId: 'cred-jwt',
    label: 'JSON Web Token (JWT)',
    regex: /eyJ[A-Za-z0-9_-]{8,}(?:\r?\n[A-Za-z0-9_-]+)*\.eyJ[A-Za-z0-9_-]{8,}(?:\r?\n[A-Za-z0-9_-]+)*\.[A-Za-z0-9_-]{8,}(?:\r?\n[A-Za-z0-9_-]+)*/g,
    confidence: 0.95,
  },
  {
    ruleId: 'cred-private-key',
    label: 'Private Key Header',
    regex: /-----BEGIN\s+(?:[A-Z0-9]+\s+)?PRIVATE\s+KEY-----/g,
    confidence: 0.99,
  },
  {
    ruleId: 'cred-db-uri',
    label: 'Database Connection String',
    regex: /\b(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|redis):\/\/[^\s"'`]+:[^\s"'`@]+@[^\s"'`]+/gi,
    confidence: 0.96,
  },
];

const ENV_SECRET_RE =
  /\b([A-Z0-9_]*(?:PASSWORD|SECRET|API_KEY|ACCESS_KEY|AUTH_TOKEN|PRIVATE_KEY|TOKEN))\s*=\s*["']?([^\s"'#\r\n]{8,})["']?/gi;

const JSON_SECRET_RE =
  /["']([a-zA-Z0-9_.-]*(?:access_token|refresh_token|id_token|api_key|apikey|client_secret|secret_key|private_key|password|passwd|auth_token|bearer_token|secret|token))["']\s*:\s*["']([^"'\r\n]{8,})["']/gi;

const AUTH_HEADER_RE =
  /\b(?:Authorization\s*:\s*)?(?:Bearer|Basic|Token|ApiKey)\s+([A-Za-z0-9._~+/=-]{12,})/gi;

export const credentialRule: DetectionRule = {
  category: 'credential',

  evaluate(ctx: RuleContext): readonly RawRuleMatch[] {
    const matches: RawRuleMatch[] = [];
    const seen = new Set<string>();
    const text = ctx.fullText;

    for (const pattern of PREFIXED_PATTERNS) {
      for (const m of text.matchAll(pattern.regex)) {
        const val = m[0];
        if (seen.has(val) || isLikelyPlaceholder(val)) continue;
        seen.add(val);
        const idx = m.index ?? 0;
        matches.push({
          ruleId: pattern.ruleId,
          category: 'credential',
          label: pattern.label,
          severity: 'high',
          rawValue: val,
          confidence: pattern.confidence,
          bbox: mapTextToBoundingBox(val, ctx.words, ctx.scaleX, ctx.scaleY),
          startIndex: idx,
          endIndex: idx + val.length,
        });
      }
    }

    for (const m of text.matchAll(ENV_SECRET_RE)) {
      const value = m[2] ?? '';
      if (!value || seen.has(value) || isLikelyPlaceholder(value)) continue;

      const entropy = shannonEntropy(value);
      if (entropy < 3.0) continue;

      seen.add(value);
      const fullIdx = m.index ?? 0;
      const valOffset = m[0].indexOf(value);
      const startIndex = valOffset >= 0 ? fullIdx + valOffset : fullIdx;
      matches.push({
        ruleId: 'cred-env-secret',
        category: 'credential',
        label: 'Secret Konfigurasi (.env)',
        severity: entropy >= 3.8 ? 'high' : 'medium',
        rawValue: value,
        confidence: entropy >= 3.8 ? 0.9 : 0.78,
        bbox: mapTextToBoundingBox(value, ctx.words, ctx.scaleX, ctx.scaleY),
        startIndex,
        endIndex: startIndex + value.length,
      });
    }

    for (const m of text.matchAll(JSON_SECRET_RE)) {
      const value = m[2] ?? '';
      if (!value || seen.has(value) || isLikelyPlaceholder(value)) continue;
      // Skip if value is already a Bearer header (handled by AUTH_HEADER_RE with tighter span)
      if (/^(?:Bearer|Basic|Token|ApiKey)\s+/i.test(value)) continue;

      const entropy = shannonEntropy(value);
      if (entropy < 2.8) continue;

      seen.add(value);
      const fullIdx = m.index ?? 0;
      const valOffset = m[0].lastIndexOf(value);
      const startIndex = valOffset >= 0 ? fullIdx + valOffset : fullIdx;
      matches.push({
        ruleId: 'cred-json-secret',
        category: 'credential',
        label: 'Secret / Token JSON',
        severity: entropy >= 3.6 ? 'high' : 'medium',
        rawValue: value,
        confidence: 0.92,
        bbox: mapTextToBoundingBox(value, ctx.words, ctx.scaleX, ctx.scaleY),
        startIndex,
        endIndex: startIndex + value.length,
      });
    }

    for (const m of text.matchAll(AUTH_HEADER_RE)) {
      const token = m[1] ?? '';
      if (!token || seen.has(token) || isLikelyPlaceholder(token)) continue;
      if (shannonEntropy(token) < 2.8) continue;

      seen.add(token);
      const fullIdx = m.index ?? 0;
      const tokOffset = m[0].lastIndexOf(token);
      const startIndex = tokOffset >= 0 ? fullIdx + tokOffset : fullIdx;
      matches.push({
        ruleId: 'cred-bearer-token',
        category: 'credential',
        label: 'Bearer / Auth Header Token',
        severity: 'high',
        rawValue: token,
        confidence: 0.94,
        bbox: mapTextToBoundingBox(token, ctx.words, ctx.scaleX, ctx.scaleY),
        startIndex,
        endIndex: startIndex + token.length,
      });
    }

    return matches;
  },
};
