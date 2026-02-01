import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Primary brand - Heat (Orange)
        'brand-heat': {
          DEFAULT: '#FA5D19',
          light: '#FF7A45',
          dark: '#E04D10',
        },
        // Neutrals - Graphite & Paper
        'graphite': {
          DEFAULT: '#262626',
          light: '#404040',
          dark: '#1a1a1a',
        },
        'paper': {
          DEFAULT: '#F9F9F9',
          dark: '#ECECEC',
        },
        // Legacy mappings for compatibility
        'brand-navy': {
          DEFAULT: '#FA5D19',
          light: '#FF7A45',
          dark: '#E04D10',
        },
        // Text colors
        'ink': '#262626',
        'muted': '#6B7280',
        'divider': '#E5E7EB',
        'success': '#10B981',
        // Professional grays
        'brand-gray': {
          dark: '#262626',
          medium: '#6b7280',
          light: '#9ca3af',
          muted: '#e5e7eb',
          bg: '#F9F9F9',
        },
        // Accent - Heat
        'brand-accent': {
          DEFAULT: '#FA5D19',
          light: '#FF7A45',
          muted: 'rgba(250, 93, 25, 0.1)',
        },
        // Status colors
        'brand-success': '#22c55e',
        'brand-warning': '#f59e0b',
        'brand-error': '#ef4444',
      },
      fontFamily: {
        mono: ['SF Mono', 'Monaco', 'Consolas', 'monospace'],
        sans: ['Inter', 'SF Pro Display', 'system-ui', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
};

export default config;
