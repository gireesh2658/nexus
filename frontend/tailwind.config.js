/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        nexus: {
          bg: 'var(--surface-canvas)',
          surface: 'var(--surface-1)',
          surfaceHover: 'var(--surface-2)',
          surfaceElevated: 'var(--surface-2)',
          chatIncoming: 'var(--surface-1)',
          border: 'var(--border-hairline)',
          borderHighlight: 'var(--border-control)',
          borderHover: 'var(--border-control)',
          text: 'var(--ink-primary)',
          muted: 'var(--ink-muted)',
          success: 'var(--status-success)',
          warning: 'var(--status-warning)',
          danger: 'var(--status-danger)',
          primary: 'var(--accent-live)',
          cyan: 'var(--accent-live)',
        },
        surface: {
          canvas: 'var(--surface-canvas)',
          1: 'var(--surface-1)',
          2: 'var(--surface-2)',
          3: 'var(--surface-3)',
          overlay: 'var(--surface-overlay)',
        },
        ink: {
          primary: 'var(--ink-primary)',
          muted: 'var(--ink-muted)',
          placeholder: 'var(--ink-placeholder)',
        },
        cta: {
          bg: 'var(--cta-bg)',
          hover: 'var(--cta-bg-hover)',
          ink: 'var(--cta-ink)',
        },
        accent: {
          live: 'var(--accent-live)',
        }
      },
      boxShadow: {
        'matte': 'var(--shadow-sm)',
        'matte-lg': 'var(--shadow-lg)',
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        display: ['var(--font-sans)'],
        mono: ['var(--font-mono)'],
      },
      fontSize: {
        'body': ['var(--text-body)', { lineHeight: '1.58', fontWeight: '400' }],
        'label': ['var(--text-ui)', { lineHeight: '1.4', fontWeight: '500' }],
        'label-sm': ['var(--text-meta)', { lineHeight: '1.35', fontWeight: '500', letterSpacing: '0.02em' }],
      },
      borderRadius: {
        'xs': 'var(--radius-xs)',
        'sm': 'var(--radius-sm)',
        'md': 'var(--radius-md)',
        'lg': 'var(--radius-lg)',
        'card': 'var(--radius-md)',
        'panel': 'var(--radius-lg)',
        'pill': 'var(--radius-sm)',
      },
    },
  },
  plugins: [],
};
