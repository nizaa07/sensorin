import type { DetectionCategory } from './types';

/**
 * Masks sensitive strings so raw secrets never appear in UI toasts,
 * modals, notifications, or dev logs.
 */
export function maskSensitiveValue(raw: string, category: DetectionCategory): string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return '****';

  if (category === 'qr_code') {
    const schemeIdx = trimmed.indexOf('://');
    if (schemeIdx > 0) {
      const scheme = trimmed.slice(0, schemeIdx + 3);
      return `${scheme}****`;
    }
    return trimmed.length > 8
      ? `${trimmed.slice(0, 4)}****${trimmed.slice(-2)}`
      : '****';
  }

  if (category === 'id_pii') {
    const digitsOnly = trimmed.replace(/\s+/g, '');
    if (digitsOnly.length >= 12) {
      return `${digitsOnly.slice(0, 4)}${'*'.repeat(Math.max(4, digitsOnly.length - 8))}${digitsOnly.slice(-4)}`;
    }
    return `${trimmed.slice(0, 3)}****${trimmed.slice(-2)}`;
  }

  if (category === 'financial') {
    const digitsOnly = trimmed.replace(/[\s-]+/g, '');
    if (/^\d{13,19}$/.test(digitsOnly)) {
      return `****-****-****-${digitsOnly.slice(-4)}`;
    }
    if (/^\d{4,8}$/.test(digitsOnly)) {
      return `${'*'.repeat(digitsOnly.length - 2)}${digitsOnly.slice(-2)}`;
    }
    const words = trimmed.split(/\s+/);
    if (words.length >= 12) {
      return `${words[0]} **** (${words.length} kata) **** ${words[words.length - 1]}`;
    }
  }

  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 2)}****`;
  }
  const headLen = Math.min(6, Math.max(3, Math.floor(trimmed.length * 0.2)));
  const tailLen = Math.min(4, Math.max(2, Math.floor(trimmed.length * 0.1)));
  return `${trimmed.slice(0, headLen)}****${trimmed.slice(-tailLen)}`;
}
