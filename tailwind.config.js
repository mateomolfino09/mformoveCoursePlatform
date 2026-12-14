/** @type {import('tailwindcss').Config} */
module.exports = {

  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/layout/**/*.{js,ts,jsx,tsx,mdx}',
    './src/common/**/*.{js,ts,jsx,tsx,mdx}',
    './src/constants/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
    './node_modules/@tremor/react/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    fontFamily: {
      boldFont: ["var(--font-boldfont)"],
      montserrat: ["var(--font-montserrat)"],
      lora: ["var(--font-lora)", "Georgia", "serif"],
      raleway: ["var(--font-raleway)", "sans-serif"]
    },
    transparent: 'transparent',
    current: 'currentColor',
    extend: {
      backgroundImage: {
        'custom-vertical': 'linear-gradient(180deg, rgba(179, 189, 208, 1) 0%, rgba(243, 244, 247, 1) 50%, rgba(243, 244, 247, 1) 100%)',
        'custom-dark-fade': 'linear-gradient(180deg, rgba(179, 189, 208, 1) 0%, rgba(136, 148, 189, 1) 50%, rgba(0, 0, 0, 1) 100%)',

        'gradient-to-b':
          'linear-gradient(to bottom,rgba(20,20,20,0) 0,rgba(20,20,20,.15) 15%,rgba(20,20,20,.35) 29%,rgba(20,20,20,.58) 44%,#141414 68%,#141414 100%);',
          'gradient-to-w':
          'linear-gradient(to bottom,rgba(255,255,255,0) 0,rgba(255,255,255,.15) 20%,rgba(255,255,255,.35) 40%,rgba(255,255,255,.58) 44%,#ffff 68%,#ffff 100%);',
          'custom-gradient': 'linear-gradient(108deg, #a6d3f7, #dffcf5)',
          'custom-stronger': 'linear-gradient(108deg, #4a4de7, #9fd8ff)',
          'custom-stronger-alt': 'linear-gradient(120deg, #3b9cf5, #021f3f)'


      },
      colors: {
        'light-cream': '#FFFDFD',
        'rich-black': '#0D0D0D',
        'chill-black': '#293132',
        'light-white': '#FFFDFD',
        'soft-error': '#AA6373',
        'soft-success': '#519872',
        'soft-black': '#141414',
        'secondary': '#687ca8',
        'secondary-darker': '#173067',
        'primary': '#F3F4F7',
        'tertiary': '#373436',
        'yellow': '#ffeb99',
        /* Paleta del sistema */
        palette: {
          ink: '#141411',
          sage: '#acae89',
          'sage-vivid': '#8fad3a',
          'sage-ring': '#c9db6b',
          'sage-mid': '#d2d3b4',
          'sage-soft': '#c5c6a6',
          /* Oliva casi crema — acento suave sobre ink (Manifiesto, etc.) */
          'sage-cream': '#e8e9d4',
          stone: '#787867',
          steel: '#8f9db3',
          skysteel: '#e0ecff',
          deepmoka: '#5F464B',
          granite: '#424B54',
          cloud: '#f5f7fa',
          'deep-teal': '#001b1c',
          teal: '#074647',
          olive: '#6b8e23',
          'olive-dark': '#5a7a1e',
          white: '#FAF8F4',
          cream: '#FAF8F4',
        },
        /* Escala para charts Tremor (colors={["sage"]}) — acento = sage-cream */
        sage: {
          50: '#f7f7ef',
          100: '#f1f2e4',
          200: '#e8e9d4',
          300: '#e8e9d4',
          400: '#e8e9d4',
          500: '#e8e9d4',
          600: '#d2d3b4',
          700: '#c5c6a6',
          800: '#acae89',
          900: '#141411',
          950: '#0a0a08',
        },
        /* Tremor UI tokens → palette (área CA oscura) */
        tremor: {
          brand: {
            faint: '#1a1a16',
            muted: '#2a2a24',
            subtle: '#e8e9d4',
            DEFAULT: '#e8e9d4',
            emphasis: '#d2d3b4',
            inverted: '#141411',
          },
          background: {
            muted: '#0e0e0c',
            subtle: '#1a1a16',
            DEFAULT: '#141411',
            emphasis: '#787867',
          },
          border: {
            DEFAULT: 'rgba(255,255,255,0.12)',
          },
          ring: {
            DEFAULT: '#e8e9d4',
          },
          content: {
            subtle: '#787867',
            DEFAULT: 'rgba(250,248,244,0.72)',
            emphasis: '#FAF8F4',
            strong: '#FFFFFF',
            inverted: '#141411',
          },
        },
        'dark-tremor': {
          brand: {
            faint: '#1a1a16',
            muted: '#2a2a24',
            subtle: '#e8e9d4',
            DEFAULT: '#e8e9d4',
            emphasis: '#d2d3b4',
            inverted: '#141411',
          },
          background: {
            muted: '#0e0e0c',
            subtle: '#1a1a16',
            DEFAULT: '#141411',
            emphasis: '#787867',
          },
          border: {
            DEFAULT: 'rgba(255,255,255,0.12)',
          },
          ring: {
            DEFAULT: '#e8e9d4',
          },
          content: {
            subtle: '#787867',
            DEFAULT: 'rgba(250,248,244,0.72)',
            emphasis: '#FAF8F4',
            strong: '#FFFFFF',
            inverted: '#141411',
          },
        },
      },
      boxShadow: {
        'tremor-input': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        'tremor-card': '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
        'tremor-dropdown': '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        'dark-tremor-input': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        'dark-tremor-card': '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
        'dark-tremor-dropdown': '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
      },
      borderRadius: {
        'tremor-small': '0.375rem',
        'tremor-default': '0.5rem',
        'tremor-full': '9999px',
      },
      fontSize: {
        'tremor-label': ['0.75rem', { lineHeight: '1rem' }],
        'tremor-default': ['0.875rem', { lineHeight: '1.25rem' }],
        'tremor-title': ['1.125rem', { lineHeight: '1.75rem' }],
        'tremor-metric': ['1.875rem', { lineHeight: '2.25rem' }],
      },
    }
  },
  safelist: [
    {
      pattern:
        /^(bg-(?:sage|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
      variants: ['hover', 'ui-selected'],
    },
    {
      pattern:
        /^(text-(?:sage|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
      variants: ['hover', 'ui-selected'],
    },
    {
      pattern:
        /^(border-(?:sage|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
      variants: ['hover', 'ui-selected'],
    },
    {
      pattern:
        /^(ring-(?:sage|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
    },
    {
      pattern:
        /^(stroke-(?:sage|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
    },
    {
      pattern:
        /^(fill-(?:sage|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
    },
  ],
  plugins: [
    require('@tailwindcss/forms'),
    require('tailwindcss-textshadow'),
    require('tailwind-scrollbar-hide'),
    require('tailwind-scrollbar')
  ]
};
