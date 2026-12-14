import { wordlist } from '@scure/bip39/wordlists/english.js';

const BIP39_SET = new Set<string>(wordlist);

export function isBip39Word(word: string): boolean {
  return BIP39_SET.has(word.toLowerCase());
}

/**
 * Finds 12-word or 24-word consecutive BIP-39 English seed phrases in text.
 */
export function findBip39SeedPhrases(text: string): string[] {
  const tokens = text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((t) => t.length > 0);

  if (tokens.length < 12) return [];

  const matches: string[] = [];
  let i = 0;

  while (i < tokens.length) {
    let runLen = 0;
    while (i + runLen < tokens.length && isBip39Word(tokens[i + runLen] ?? '')) {
      runLen++;
    }

    if (runLen >= 24) {
      matches.push(tokens.slice(i, i + 24).join(' '));
      i += 24;
    } else if (runLen >= 12) {
      matches.push(tokens.slice(i, i + 12).join(' '));
      i += 12;
    } else {
      i += Math.max(1, runLen + 1);
    }
  }

  return matches;
}
