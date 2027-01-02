export type BackgroundPresetItem = {
  id: string
  label: string
  src: string
}

export type BackgroundPresetCategory = {
  id: string
  label: string
  items: BackgroundPresetItem[]
}

export const BACKGROUND_COLOR_PALETTE: string[] = [
  '#ffffff',
  '#f8fafc',
  '#f7f7f5',
  '#e2e8f0',
  '#94a3b8',
  '#475569',
  '#0f172a',
  '#000000',
  '#fef2f2',
  '#fecaca',
  '#ef4444',
  '#fb923c',
  '#fef3c7',
  '#facc15',
  '#ecfdf5',
  '#34d399',
  '#0d9488',
  '#e0f2fe',
  '#38bdf8',
  '#2563eb',
  '#f3e8ff',
  '#a855f7',
  '#fdf2f8',
  '#ec4899',
]

function svgUrl(markup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
}

export const BACKGROUND_PRESET_CATEGORIES: BackgroundPresetCategory[] = [
  {
    id: 'minimalist',
    label: 'Minimalist',
    items: [
      {
        id: 'min-warm-linen',
        label: 'Warm Linen',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#fbf7f0"/>
                <stop offset="50%" stop-color="#f2e8da"/>
                <stop offset="100%" stop-color="#e8dac8"/>
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#g)"/>
            <circle cx="680" cy="140" r="240" fill="#ffffff" fill-opacity="0.38"/>
            <circle cx="120" cy="700" r="260" fill="#d9c6b0" fill-opacity="0.22"/>
          </svg>`,
        ),
      },
      {
        id: 'min-soft-marble',
        label: 'Soft Marble',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#f8fafc"/>
                <stop offset="100%" stop-color="#e2e8f0"/>
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#bg)"/>
            <path d="M-40 210 Q180 120 340 260 T760 190 L840 260 L840 310 Q610 240 430 330 T-40 280 Z" fill="#cbd5e1" fill-opacity="0.45"/>
            <path d="M-20 530 Q220 420 440 560 T840 480" fill="none" stroke="#94a3b8" stroke-opacity="0.35" stroke-width="5"/>
            <path d="M-20 570 Q260 470 500 610 T840 520" fill="none" stroke="#ffffff" stroke-opacity="0.7" stroke-width="8"/>
            <path d="M120 -20 Q280 220 200 440 T380 840" fill="none" stroke="#94a3b8" stroke-opacity="0.22" stroke-width="3"/>
          </svg>`,
        ),
      },
      {
        id: 'min-blush-arch',
        label: 'Blush Studio',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#fdf2f4"/>
                <stop offset="100%" stop-color="#f4d8dc"/>
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#g)"/>
            <path d="M170 800 V340 A230 230 0 0 1 630 340 V800 Z" fill="#fff7f8" fill-opacity="0.55"/>
            <circle cx="650" cy="640" r="180" fill="#e9bcc3" fill-opacity="0.28"/>
          </svg>`,
        ),
      },
      {
        id: 'min-sage-calm',
        label: 'Sage Mist',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#edf5f1"/>
                <stop offset="55%" stop-color="#d2e4db"/>
                <stop offset="100%" stop-color="#b4cec2"/>
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#g)"/>
            <circle cx="140" cy="150" r="240" fill="#ffffff" fill-opacity="0.3"/>
            <ellipse cx="640" cy="680" rx="300" ry="210" fill="#8ebfae" fill-opacity="0.25"/>
          </svg>`,
        ),
      },
      {
        id: 'min-dots',
        label: 'Soft Dots',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse">
                <circle cx="10" cy="10" r="2.2" fill="#cbd5e1" fill-opacity="0.65"/>
              </pattern>
            </defs>
            <rect width="800" height="800" fill="#f8fafc"/>
            <rect width="800" height="800" fill="url(#p)"/>
          </svg>`,
        ),
      },
      {
        id: 'min-grid',
        label: 'Paper Grid',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <pattern id="g" width="44" height="44" patternUnits="userSpaceOnUse">
                <path d="M 44 0 L 0 0 0 44" fill="none" stroke="#d6cfc2" stroke-width="1"/>
              </pattern>
            </defs>
            <rect width="800" height="800" fill="#fbf9f4"/>
            <rect width="800" height="800" fill="url(#g)"/>
          </svg>`,
        ),
      },
    ],
  },
  {
    id: 'sky',
    label: 'Sky',
    items: [
      {
        id: 'sky-daylight',
        label: 'Blue Sky',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#1d74d6"/>
                <stop offset="55%" stop-color="#5ca9f5"/>
                <stop offset="100%" stop-color="#d6ecff"/>
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#sky)"/>
            <g fill="#ffffff" fill-opacity="0.82">
              <ellipse cx="180" cy="560" rx="190" ry="62"/>
              <ellipse cx="290" cy="525" rx="120" ry="52"/>
              <ellipse cx="590" cy="610" rx="220" ry="72"/>
              <ellipse cx="500" cy="565" rx="140" ry="58"/>
              <ellipse cx="640" cy="240" rx="135" ry="38" fill-opacity="0.55"/>
              <ellipse cx="190" cy="210" rx="115" ry="32" fill-opacity="0.45"/>
            </g>
          </svg>`,
        ),
      },
      {
        id: 'sky-pink-clouds',
        label: 'Pink Clouds',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#7c8be8"/>
                <stop offset="48%" stop-color="#e89bc6"/>
                <stop offset="100%" stop-color="#ffe0d6"/>
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#s)"/>
            <g fill="#ffffff" fill-opacity="0.52">
              <ellipse cx="160" cy="300" rx="180" ry="50"/>
              <ellipse cx="600" cy="380" rx="220" ry="58"/>
              <ellipse cx="320" cy="600" rx="280" ry="80"/>
              <ellipse cx="660" cy="640" rx="200" ry="68"/>
            </g>
          </svg>`,
        ),
      },
      {
        id: 'sky-starry-night',
        label: 'Starry Night',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="n" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#040b1d"/>
                <stop offset="55%" stop-color="#0b2447"/>
                <stop offset="100%" stop-color="#194473"/>
              </linearGradient>
              <radialGradient id="glow" cx="50%" cy="85%" r="55%">
                <stop offset="0%" stop-color="#7dd3fc" stop-opacity="0.45"/>
                <stop offset="100%" stop-color="#0b2447" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <rect width="800" height="800" fill="url(#n)"/>
            <rect width="800" height="800" fill="url(#glow)"/>
            <g fill="#ffffff">
              <circle cx="92" cy="110" r="2"/><circle cx="210" cy="70" r="1.5"/><circle cx="340" cy="145" r="2.2"/>
              <circle cx="480" cy="88" r="1.6"/><circle cx="620" cy="130" r="2.4"/><circle cx="715" cy="78" r="1.5"/>
              <circle cx="145" cy="240" r="1.8"/><circle cx="275" cy="290" r="1.2"/><circle cx="420" cy="230" r="2"/>
              <circle cx="555" cy="275" r="1.4"/><circle cx="690" cy="245" r="2.1"/><circle cx="80" cy="390" r="1.5"/>
              <circle cx="235" cy="420" r="2"/><circle cx="390" cy="380" r="1.3"/><circle cx="520" cy="415" r="1.8"/>
              <circle cx="670" cy="395" r="1.5"/><circle cx="740" cy="480" r="2"/><circle cx="150" cy="510" r="1.4"/>
            </g>
            <path d="M560 155 A52 52 0 1 0 622 225 A42 42 0 1 1 560 155 Z" fill="#fef9c3" fill-opacity="0.9"/>
            <ellipse cx="220" cy="720" rx="280" ry="70" fill="#bae6fd" fill-opacity="0.32"/>
            <ellipse cx="620" cy="735" rx="260" ry="64" fill="#e0f2fe" fill-opacity="0.28"/>
          </svg>`,
        ),
      },
      {
        id: 'sky-sunset',
        label: 'Golden Sunset',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#3b2f63"/>
                <stop offset="40%" stop-color="#c85c6b"/>
                <stop offset="72%" stop-color="#f59e6b"/>
                <stop offset="100%" stop-color="#fde68a"/>
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#g)"/>
            <circle cx="400" cy="560" r="130" fill="#fff7ed" fill-opacity="0.65"/>
            <ellipse cx="170" cy="460" rx="180" ry="26" fill="#fecdd3" fill-opacity="0.35"/>
            <ellipse cx="620" cy="410" rx="190" ry="28" fill="#fed7aa" fill-opacity="0.32"/>
          </svg>`,
        ),
      },
    ],
  },
  {
    id: 'gradients',
    label: 'Gradients',
    items: [
      {
        id: 'grad-aurora',
        label: 'Aurora',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="a" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#0f766e"/>
                <stop offset="50%" stop-color="#2563eb"/>
                <stop offset="100%" stop-color="#7c3aed"/>
              </linearGradient>
              <radialGradient id="b" cx="25%" cy="20%" r="55%">
                <stop offset="0%" stop-color="#5eead4" stop-opacity="0.6"/>
                <stop offset="100%" stop-color="#0f766e" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <rect width="800" height="800" fill="url(#a)"/>
            <rect width="800" height="800" fill="url(#b)"/>
          </svg>`,
        ),
      },
      {
        id: 'grad-peach',
        label: 'Peach Glow',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#ffedd5"/>
                <stop offset="50%" stop-color="#fbcfe8"/>
                <stop offset="100%" stop-color="#fda4af"/>
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#g)"/>
            <circle cx="650" cy="180" r="260" fill="#fef3c7" fill-opacity="0.5"/>
          </svg>`,
        ),
      },
      {
        id: 'grad-lavender',
        label: 'Lavender Dream',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="g" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stop-color="#e0e7ff"/>
                <stop offset="50%" stop-color="#ddd6fe"/>
                <stop offset="100%" stop-color="#fae8ff"/>
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#g)"/>
            <circle cx="160" cy="640" r="240" fill="#c4b5fd" fill-opacity="0.35"/>
            <circle cx="670" cy="200" r="220" fill="#f5d0fe" fill-opacity="0.45"/>
          </svg>`,
        ),
      },
      {
        id: 'grad-ocean',
        label: 'Ocean Breeze',
        src: svgUrl(
          `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
            <defs>
              <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#cffafe"/>
                <stop offset="50%" stop-color="#67e8f9"/>
                <stop offset="100%" stop-color="#0284c7"/>
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#g)"/>
            <circle cx="650" cy="650" r="260" fill="#e0f2fe" fill-opacity="0.3"/>
          </svg>`,
        ),
      },
    ],
  },
  {
    id: 'nature',
    label: 'Nature & Photos',
    items: [
      {
        id: 'photo-landscape',
        label: 'Landscape',
        src: '/images/sample-landscape.jpg',
      },
      {
        id: 'photo-flower',
        label: 'Flower',
        src: '/images/sample-flower.jpg',
      },
      {
        id: 'photo-hero-bg',
        label: 'Soft Bokeh',
        src: '/home-page/hero-bg.jpg',
      },
      {
        id: 'photo-footer-bg',
        label: 'Dark Glow',
        src: '/home-page/footer-bg.png',
      },
    ],
  },
]
