const PLACEHOLDER_PATTERNS = [
  /^(your|my|test|demo|sample|dummy|example|placeholder|changeme|replace_me|secret_here)/i,
  /^(xxxx+|0000+|1234+|abcd+|\*+)$/i,
  /^<[^>]+>$/,
  /^\$\{[^}]+\}$/,
];

/**
 * Computes Shannon entropy in bits per character.
 */
export function shannonEntropy(input: string): number {
  if (input.length === 0) return 0;

  const counts = new Map<string, number>();
  for (const ch of input) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }

  let entropy = 0;
  const len = input.length;
  for (const count of counts.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }

  return entropy;
}

export function isLikelyPlaceholder(value: string): boolean {
  const trimmed = value.trim().replace(/^["']|["']$/g, '');
  if (trimmed.length < 8) return true;
  return PLACEHOLDER_PATTERNS.some((re) => re.test(trimmed));
}
