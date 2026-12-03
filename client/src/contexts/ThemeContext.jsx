import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';

export const PALETTES = {
  lavender: {
    key: 'lavender',
    name: 'Lavender Grace',
    mood: 'Soft · Prayerful',
    dots: ['#7543A6', '#D6B36A', '#FBF9FE'],
    light: {
      '--primary': '#7543A6',
      '--primary-dark': '#35204F',
      '--primary-light': '#9466C4',
      '--primary-soft': '#EEE5F8',
      '--on-primary': '#FFFFFF',
      '--accent': '#D6B36A',
      '--accent-soft': '#F9F1DF',
      '--on-accent': '#292134',
      '--bg': '#FBF9FE',
      '--surface': '#FFFFFF',
      '--border': '#E5D8F4',
      '--text': '#292134',
      '--muted': '#655A70',
      '--hero-1': '#FBF9FE',
      '--hero-2': '#EEE5F8',
      '--hero-text': '#292134',
      '--shadow': 'rgba(53, 32, 79, 0.08)',
    },
    dark: {
      '--primary': '#B78BE6',
      '--primary-dark': '#241B30',
      '--primary-light': '#D2B5F2',
      '--primary-soft': '#2F2340',
      '--on-primary': '#17111F',
      '--accent': '#E0C07A',
      '--accent-soft': '#2E261B',
      '--on-accent': '#17111F',
      '--bg': '#17111F',
      '--surface': '#241B30',
      '--border': '#382B4A',
      '--text': '#FFFFFF',
      '--muted': '#D0C6DA',
      '--hero-1': '#17111F',
      '--hero-2': '#241B30',
      '--hero-text': '#FFFFFF',
      '--shadow': 'rgba(0, 0, 0, 0.35)',
    },
  },
  gold: {
    key: 'gold',
    name: 'Sacred Gold',
    mood: 'Warm · Classic',
    dots: ['#8C2B45', '#B8860B', '#FBF7F8'],
    light: {
      '--primary': '#8C2B45',
      '--primary-dark': '#5E1A2C',
      '--primary-light': '#AD415E',
      '--primary-soft': '#F7E6EA',
      '--on-primary': '#FFFFFF',
      '--accent': '#9A6F06',
      '--accent-soft': '#FAF0D7',
      '--on-accent': '#FFFFFF',
      '--bg': '#FBF7F8',
      '--surface': '#FFFFFF',
      '--border': '#EAD7DC',
      '--text': '#2D181E',
      '--muted': '#694B53',
      '--hero-1': '#FBF7F8',
      '--hero-2': '#F7E6EA',
      '--hero-text': '#2D181E',
      '--shadow': 'rgba(140, 43, 69, 0.08)',
    },
    dark: {
      '--primary': '#E5A9BC',
      '--primary-dark': '#26181C',
      '--primary-light': '#F0C4D2',
      '--primary-soft': '#332026',
      '--on-primary': '#181314',
      '--accent': '#E3B85F',
      '--accent-soft': '#2E2618',
      '--on-accent': '#181314',
      '--bg': '#181314',
      '--surface': '#221C1D',
      '--border': '#3A2E31',
      '--text': '#F6EFF1',
      '--muted': '#CFC0C5',
      '--hero-1': '#181314',
      '--hero-2': '#221C1D',
      '--hero-text': '#F6EFF1',
      '--shadow': 'rgba(0, 0, 0, 0.35)',
    },
  },
  navy: {
    key: 'navy',
    name: 'Midnight Faith',
    mood: 'Calm · Trusting',
    dots: ['#1F3A5F', '#C9A227', '#F3F6FB'],
    light: {
      '--primary': '#1F3A5F',
      '--primary-dark': '#13253E',
      '--primary-light': '#31568A',
      '--primary-soft': '#E3EBF6',
      '--on-primary': '#FFFFFF',
      '--accent': '#C9A227',
      '--accent-soft': '#FAF3DB',
      '--on-accent': '#13253E',
      '--bg': '#F3F6FB',
      '--surface': '#FFFFFF',
      '--border': '#D5DFEE',
      '--text': '#162235',
      '--muted': '#4F5F78',
      '--hero-1': '#F3F6FB',
      '--hero-2': '#E3EBF6',
      '--hero-text': '#162235',
      '--shadow': 'rgba(31, 58, 95, 0.08)',
    },
    dark: {
      '--primary': '#8FB4E8',
      '--primary-dark': '#151E2B',
      '--primary-light': '#B1CCF2',
      '--primary-soft': '#1F2C40',
      '--on-primary': '#0E141D',
      '--accent': '#E0BC4B',
      '--accent-soft': '#2C2719',
      '--on-accent': '#0E141D',
      '--bg': '#0E141D',
      '--surface': '#17202E',
      '--border': '#28364A',
      '--text': '#F0F4FA',
      '--muted': '#B5C2D6',
      '--hero-1': '#0E141D',
      '--hero-2': '#17202E',
      '--hero-text': '#F0F4FA',
      '--shadow': 'rgba(0, 0, 0, 0.38)',
    },
  },
  rose: {
    key: 'rose',
    name: 'Rose Covenant',
    mood: 'Romantic · Gentle',
    dots: ['#8E3B5A', '#C08A3E', '#FDF6F7'],
    light: {
      '--primary': '#8E3B5A',
      '--primary-dark': '#61243B',
      '--primary-light': '#AD5174',
      '--primary-soft': '#F8E7ED',
      '--on-primary': '#FFFFFF',
      '--accent': '#C08A3E',
      '--accent-soft': '#FAF1E2',
      '--on-accent': '#2C161E',
      '--bg': '#FDF6F7',
      '--surface': '#FFFFFF',
      '--border': '#EED8DF',
      '--text': '#2D1820',
      '--muted': '#6D4D58',
      '--hero-1': '#FDF6F7',
      '--hero-2': '#F8E7ED',
      '--hero-text': '#2D1820',
      '--shadow': 'rgba(142, 59, 90, 0.08)',
    },
    dark: {
      '--primary': '#E89EB8',
      '--primary-dark': '#28181F',
      '--primary-light': '#F2BDCE',
      '--primary-soft': '#38212B',
      '--on-primary': '#1A1115',
      '--accent': '#DEB06C',
      '--accent-soft': '#2E251A',
      '--on-accent': '#1A1115',
      '--bg': '#1A1115',
      '--surface': '#261A20',
      '--border': '#3F2B34',
      '--text': '#FAF0F3',
      '--muted': '#D4BFC6',
      '--hero-1': '#1A1115',
      '--hero-2': '#261A20',
      '--hero-text': '#FAF0F3',
      '--shadow': 'rgba(0, 0, 0, 0.35)',
    },
  },
  sage: {
    key: 'sage',
    name: 'Olive Peace',
    mood: 'Fresh · Serene',
    dots: ['#4A6B4F', '#B7C9A8', '#F7F8F4'],
    light: {
      '--primary': '#4A6B4F',
      '--primary-dark': '#2F4733',
      '--primary-light': '#64896A',
      '--primary-soft': '#E7EFE8',
      '--on-primary': '#FFFFFF',
      '--accent': '#B7C9A8',
      '--accent-soft': '#EEF3EA',
      '--on-accent': '#1D2B1F',
      '--bg': '#F7F8F4',
      '--surface': '#FFFFFF',
      '--border': '#DCE4D8',
      '--text': '#1F2B21',
      '--muted': '#526354',
      '--hero-1': '#F7F8F4',
      '--hero-2': '#E7EFE8',
      '--hero-text': '#1F2B21',
      '--shadow': 'rgba(74, 107, 79, 0.08)',
    },
    dark: {
      '--primary': '#9AC49F',
      '--primary-dark': '#19221A',
      '--primary-light': '#B7D9BB',
      '--primary-soft': '#243326',
      '--on-primary': '#121813',
      '--accent': '#C7D9B8',
      '--accent-soft': '#222B20',
      '--on-accent': '#121813',
      '--bg': '#121813',
      '--surface': '#1B241D',
      '--border': '#2D3C30',
      '--text': '#F1F6F1',
      '--muted': '#BCCBBF',
      '--hero-1': '#121813',
      '--hero-2': '#1B241D',
      '--hero-text': '#F1F6F1',
      '--shadow': 'rgba(0, 0, 0, 0.35)',
    },
  },
  ocean: {
    key: 'ocean',
    name: 'Ocean Prayer',
    mood: 'Cool · Peaceful',
    dots: ['#17607A', '#D4A24C', '#F5FAFB'],
    light: {
      '--primary': '#17607A',
      '--primary-dark': '#0E3F52',
      '--primary-light': '#267D9C',
      '--primary-soft': '#E0F0F5',
      '--on-primary': '#FFFFFF',
      '--accent': '#D4A24C',
      '--accent-soft': '#FBF3E3',
      '--on-accent': '#102A35',
      '--bg': '#F5FAFB',
      '--surface': '#FFFFFF',
      '--border': '#D3E6EC',
      '--text': '#102A35',
      '--muted': '#496672',
      '--hero-1': '#F5FAFB',
      '--hero-2': '#E0F0F5',
      '--hero-text': '#102A35',
      '--shadow': 'rgba(23, 96, 122, 0.08)',
    },
    dark: {
      '--primary': '#6CC2DF',
      '--primary-dark': '#142229',
      '--primary-light': '#93D4EB',
      '--primary-soft': '#1B313B',
      '--on-primary': '#0E171C',
      '--accent': '#E5B968',
      '--accent-soft': '#2B251B',
      '--on-accent': '#0E171C',
      '--bg': '#0E171C',
      '--surface': '#16242C',
      '--border': '#273D4A',
      '--text': '#EFF7FA',
      '--muted': '#B6CBD4',
      '--hero-1': '#0E171C',
      '--hero-2': '#16242C',
      '--hero-text': '#EFF7FA',
      '--shadow': 'rgba(0, 0, 0, 0.35)',
    },
  },
  sunset: {
    key: 'sunset',
    name: 'Sunset Vow',
    mood: 'Energetic · Joyful',
    dots: ['#A6432E', '#E0A458', '#FDF7F4'],
    light: {
      '--primary': '#A6432E',
      '--primary-dark': '#752B1B',
      '--primary-light': '#C45942',
      '--primary-soft': '#FBE8E3',
      '--on-primary': '#FFFFFF',
      '--accent': '#E0A458',
      '--accent-soft': '#FCF2E4',
      '--on-accent': '#2E1812',
      '--bg': '#FDF7F4',
      '--surface': '#FFFFFF',
      '--border': '#F0DCD5',
      '--text': '#2E1812',
      '--muted': '#6E4F46',
      '--hero-1': '#FDF7F4',
      '--hero-2': '#FBE8E3',
      '--hero-text': '#2E1812',
      '--shadow': 'rgba(166, 67, 46, 0.08)',
    },
    dark: {
      '--primary': '#EE947E',
      '--primary-dark': '#281A17',
      '--primary-light': '#F4B1A1',
      '--primary-soft': '#38231E',
      '--on-primary': '#1B1210',
      '--accent': '#EBB772',
      '--accent-soft': '#2E251A',
      '--on-accent': '#1B1210',
      '--bg': '#1B1210',
      '--surface': '#261A17',
      '--border': '#402B26',
      '--text': '#FCF3F0',
      '--muted': '#D6C0BA',
      '--hero-1': '#1B1210',
      '--hero-2': '#261A17',
      '--hero-text': '#FCF3F0',
      '--shadow': 'rgba(0, 0, 0, 0.35)',
    },
  },
  slate: {
    key: 'slate',
    name: 'Slate Dawn',
    mood: 'Bold · Crisp',
    dots: ['#334155', '#0D9488', '#F8FAFC'],
    light: {
      '--primary': '#334155',
      '--primary-dark': '#1E293B',
      '--primary-light': '#475569',
      '--primary-soft': '#E2E8F0',
      '--on-primary': '#FFFFFF',
      '--accent': '#0D9488',
      '--accent-soft': '#CCFBF1',
      '--on-accent': '#FFFFFF',
      '--bg': '#F8FAFC',
      '--surface': '#FFFFFF',
      '--border': '#CBD5E1',
      '--text': '#0F172A',
      '--muted': '#475569',
      '--hero-1': '#F8FAFC',
      '--hero-2': '#E2E8F0',
      '--hero-text': '#0F172A',
      '--shadow': 'rgba(15, 23, 42, 0.08)',
    },
    dark: {
      '--primary': '#E3B85F',
      '--primary-dark': '#1C212B',
      '--primary-light': '#EDD08C',
      '--primary-soft': '#2E2920',
      '--on-primary': '#12151B',
      '--accent': '#7FC8BC',
      '--accent-soft': '#1D2D2B',
      '--on-accent': '#12151B',
      '--bg': '#12151B',
      '--surface': '#1C212B',
      '--border': '#2C3342',
      '--text': '#F5F7FA',
      '--muted': '#B6C0D1',
      '--hero-1': '#12151B',
      '--hero-2': '#1C212B',
      '--hero-text': '#F5F7FA',
      '--shadow': 'rgba(0, 0, 0, 0.35)',
    },
  },
};

export const MOOD_PALETTES = Object.values(PALETTES);

function readStoredPalette() {
  try {
    const saved = localStorage.getItem('sacredvows-theme');
    return saved && PALETTES[saved] ? saved : 'lavender';
  } catch {
    return 'lavender';
  }
}

function readStoredTheme() {
  try {
    const savedMode = localStorage.getItem('sacredvows-mode');
    if (savedMode === 'light' || savedMode === 'dark') return savedMode;
  } catch {
    // Fall through to the OS preference.
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function applyThemeVariables(palette, theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const activeSet = (PALETTES[palette] || PALETTES.lavender)[theme];
  Object.entries(activeSet).forEach(([cssVar, val]) => {
    root.style.setProperty(cssVar, val);
  });
  root.setAttribute('data-palette', palette);
  root.setAttribute('data-mode', theme);
  root.classList.toggle('dark', theme === 'dark');
}

// Apply the stored theme before React renders to avoid a light-to-dark text/card flash.
const initialPalette = readStoredPalette();
const initialTheme = readStoredTheme();
applyThemeVariables(initialPalette, initialTheme);

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [palette, setPalette] = useState(initialPalette);
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    applyThemeVariables(palette, theme);
    try {
      localStorage.setItem('sacredvows-theme', palette);
      localStorage.setItem('sacredvows-mode', theme);
    } catch {
      // Storage may be unavailable in private browsing; the in-memory theme still works.
    }
  }, [palette, theme]);

  const toggleTheme = useCallback(
    () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
    []
  );

  const value = useMemo(
    () => ({ palette, setPalette, theme, setTheme, toggleTheme, palettes: MOOD_PALETTES }),
    [palette, theme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
