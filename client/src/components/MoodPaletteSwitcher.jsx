import { useEffect, useRef, useState } from 'react';
import { Palette, X } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export default function MoodPaletteSwitcher() {
  const { palette, setPalette, palettes } = useTheme();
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
          aria-label="Mood-based color theme switcher"
          className="mb-3 w-72 max-h-[70vh] overflow-y-auto rounded-2xl shadow-xl p-3 border"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b" style={{ borderColor: 'var(--border)' }}>
            <span className="font-heading font-semibold text-sm">Mood Color Palettes</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close theme panel"
              className="p-1 rounded-lg hover:opacity-75"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            {palettes.map((item) => {
              const active = palette === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setPalette(item.key);
                    setOpen(false);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition"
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
        aria-label="Open mood color palette switcher"
        title="Change mood color palette"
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
