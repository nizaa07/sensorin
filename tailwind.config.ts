import type { Config } from 'tailwindcss';

export default {
  content: [
    './entrypoints/**/*.{html,ts,vue}',
    './src/**/*.{ts,vue}',
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: 'var(--color-paper)',
          2: 'var(--color-paper-2)',
          3: 'var(--color-paper-3)',
        },
        ink: {
          DEFAULT: 'var(--color-ink)',
          2: 'var(--color-ink-2)',
        },
        muted: 'var(--color-muted)',
        rule: {
          DEFAULT: 'var(--color-rule)',
          2: 'var(--color-rule-2)',
        },
        graphite: {
          DEFAULT: 'var(--color-graphite)',
          2: 'var(--color-graphite-2)',
          ink: 'var(--color-graphite-ink)',
          muted: 'var(--color-graphite-muted)',
        },
        accent: {
          DEFAULT: 'var(--color-accent)',
          2: 'var(--color-accent-2)',
          wash: 'var(--color-accent-wash)',
          ink: 'var(--color-accent-ink)',
          deep: 'var(--color-accent-deep)',
          edge: 'var(--color-accent-edge)',
        },
        danger: {
          DEFAULT: 'var(--color-danger)',
          wash: 'var(--color-danger-wash)',
          edge: 'var(--color-danger-edge)',
        },
        warning: {
          DEFAULT: 'var(--color-warning)',
          wash: 'var(--color-warning-wash)',
        },
        safe: {
          DEFAULT: 'var(--color-safe)',
          wash: 'var(--color-safe-wash)',
        },
      },
      fontFamily: {
        display: ['var(--font-display)'],
        body: ['var(--font-body)'],
        mono: ['var(--font-outlier)'],
      },
      borderRadius: {
        card: 'var(--radius-card)',
        input: 'var(--radius-input)',
        pill: 'var(--radius-pill)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        key: 'var(--shadow-key)',
        'key-accent': 'var(--shadow-key-accent)',
        'key-press': 'var(--shadow-key-press)',
      },
    },
  },
  plugins: [],
} satisfies Config;
