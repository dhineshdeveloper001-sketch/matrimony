import { createContext, useContext, useEffect, useState } from 'react';

export const MOOD_PALETTES = [
  { key: 'lavender', name: 'Lavender Grace', mood: 'Soft · Prayerful', dots: ['#6A4C93', '#C9A227', '#FAF8FD'] },
  { key: 'gold', name: 'Sacred Gold', mood: 'Warm · Classic', dots: ['#8C2B45', '#B8860B', '#FBF7F8'] },
  { key: 'navy', name: 'Midnight Faith', mood: 'Calm · Trusting', dots: ['#1F3A5F', '#C9A227', '#F3F6FB'] },
  { key: 'rose', name: 'Rose Covenant', mood: 'Romantic · Gentle', dots: ['#8E3B5A', '#C08A3E', '#FDF6F7'] },
  { key: 'sage', name: 'Olive Peace', mood: 'Fresh · Serene', dots: ['#4A6B4F', '#B7C9A8', '#F7F8F4'] },
  { key: 'ocean', name: 'Ocean Prayer', mood: 'Cool · Peaceful', dots: ['#17607A', '#D4A24C', '#F5FAFB'] },
  { key: 'sunset', name: 'Sunset Vow', mood: 'Energetic · Joyful', dots: ['#A6432E', '#E0A458', '#FDF7F4'] },
  { key: 'slate', name: 'Slate Dawn', mood: 'Bold · Night Mode', dots: ['#E3B85F', '#7FC8BC', '#12151B'] },
];

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [palette, setPalette] = useState(() => {
    const saved = localStorage.getItem('sacredvows-theme');
    if (saved && MOOD_PALETTES.some((p) => p.key === saved)) return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'slate';
    }
    return 'lavender';
  });

  const theme = palette === 'slate' ? 'dark' : 'light';

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-palette', palette);
    if (palette === 'slate') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('sacredvows-theme', palette);
  }, [palette]);

  const toggleTheme = () => {
    setPalette((prev) => (prev === 'slate' ? 'lavender' : 'slate'));
  };

  return (
    <ThemeContext.Provider value={{ palette, setPalette, theme, toggleTheme, palettes: MOOD_PALETTES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
