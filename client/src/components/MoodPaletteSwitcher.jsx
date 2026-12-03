import { useEffect, useRef, useState } from 'react';
import { Palette, Sun, Moon, X } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export default function MoodPaletteSwitcher() {
  const { palette, setPalette, theme, setTheme, palettes } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="fixed bottom-5 right-5 z-50">
      {open && (
        <div
          id="mood-palette-panel"
          role="dialog"
          aria-label="Dual theme settings"
          className="mb-3 w-72 max-h-[75vh] overflow-y-auto rounded-2xl shadow-xl p-3.5 border"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <div
            className="flex items-center justify-between pb-2.5 mb-3 border-b"
            style={{ borderColor: 'var(--border)' }}
          >
            <span className="font-heading font-semibold text-sm">Theme &amp; Mood</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close theme panel"
              className="p-1 rounded-lg hover:opacity-75"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Independent Light / Dark Mode Switch */}
          <div
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl mb-3 border"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              aria-pressed={theme === 'light'}
              onClick={() => setTheme('light')}
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition hover:opacity-90"
              style={{
                backgroundColor: theme === 'light' ? 'var(--primary)' : 'transparent',
                color: theme === 'light' ? 'var(--on-primary)' : 'var(--text)',
              }}
            >
              <Sun className="w-3.5 h-3.5" /> Light
            </button>
            <button
              type="button"
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme('dark')}
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition hover:opacity-90"
              style={{
                backgroundColor: theme === 'dark' ? 'var(--primary)' : 'transparent',
                color: theme === 'dark' ? 'var(--on-primary)' : 'var(--text)',
              }}
            >
              <Moon className="w-3.5 h-3.5" /> Dark
            </button>
          </div>

          {/* 8 Color Palettes */}
          <div className="space-y-1.5">
            {palettes.map((item) => {
              const active = palette === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPalette(item.key)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition hover:opacity-90"
                  style={{
                    backgroundColor: active ? 'var(--primary-soft)' : 'transparent',
                    border: active ? '2px solid var(--primary)' : '1px solid transparent',
                  }}
                >
                  <div>
                    <p className="text-sm font-semibold leading-tight">{item.name}</p>
                    <p className="text-xs opacity-75">{item.mood}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {item.dots.map((dot) => (
                      <span
                        key={dot}
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: dot }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="mood-palette-panel"
        aria-label="Open theme and mood settings"
        title="Theme & Mood Settings"
        className="w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2"
        style={{
          backgroundColor: 'var(--primary)',
          color: 'var(--on-primary)',
        }}
      >
        <Palette className="w-5 h-5" />
      </button>
    </div>
  );
}
