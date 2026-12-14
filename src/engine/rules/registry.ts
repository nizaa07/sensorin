import { maskSensitiveValue } from '@/src/shared/mask';
import type { DetectionFinding, EnabledCategories } from '@/src/shared/types';
import { credentialRule } from './credential.rule';
import { financialRule } from './financial.rule';
import { idPiiRule } from './id-pii.rule';
import { qrThreatRule } from './qr-threat.rule';
import type { DetectionRule, RuleContext } from './types';

const DEFAULT_RULES: readonly DetectionRule[] = [
  idPiiRule,
  financialRule,
  credentialRule,
  qrThreatRule,
];

export function runDetectionRules(
  ctx: RuleContext,
  enabledCategories: EnabledCategories,
  rules: readonly DetectionRule[] = DEFAULT_RULES,
): DetectionFinding[] {
  const findings: DetectionFinding[] = [];

  for (const rule of rules) {
    if (!enabledCategories[rule.category]) {
      continue;
    }

    const rawMatches = rule.evaluate(ctx);
    for (const match of rawMatches) {
      findings.push({
        id: crypto.randomUUID(),
        ruleId: match.ruleId,
        category: match.category,
        label: match.label,
        severity: match.severity,
        maskedValue: maskSensitiveValue(match.rawValue, match.category),
        confidence: match.confidence,
        bbox: match.bbox,
        startIndex: match.startIndex,
        endIndex: match.endIndex,
      });
    }
  }

  return findings;
}
