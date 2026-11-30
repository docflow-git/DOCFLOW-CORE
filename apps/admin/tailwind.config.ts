import type { Config } from 'tailwindcss';

const hsl = (v: string) => `hsl(var(--${v}))`;
const pair = (v: string) => ({ DEFAULT: hsl(v), foreground: hsl(`${v}-foreground`) });
const rgb = (v: string) => `rgb(var(--${v}) / <alpha-value>)`;

export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      colors: {
        border: hsl('border'), input: hsl('input'), ring: hsl('ring'),
        background: hsl('background'), foreground: hsl('foreground'),
        primary: pair('primary'), secondary: pair('secondary'), destructive: pair('destructive'),
        muted: pair('muted'), accent: pair('accent'), card: pair('card'),
        brand: { DEFAULT: rgb('brand'), soft: rgb('brand-soft'), from: '#999BFF', via: '#8765D7', to: '#DA9EF0' },
        ink: rgb('ink'),
        page: 'hsl(var(--page))',
        sidebar: {
          DEFAULT: rgb('sidebar'), hover: rgb('sidebar-hover'), card: rgb('sidebar-card'),
          text: rgb('sidebar-text'), muted: rgb('sidebar-muted'),
        },
      },
      backgroundImage: { 'brand-gradient': 'linear-gradient(110deg,#999BFF 0%,#8765D7 50%,#DA9EF0 100%)' },
      borderRadius: { lg: 'var(--radius)', md: 'calc(var(--radius) - 2px)', sm: 'calc(var(--radius) - 4px)' },
    },
  },
  plugins: [],
} satisfies Config;
