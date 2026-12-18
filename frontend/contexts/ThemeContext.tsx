'use client';

import { preferenceKeys } from '@/lib/preferences';
import { createContext, useContext, useEffect, useState } from 'react';

export const palettes = [
  ['#ffcc36', '奶油黄', 'Butter'],
  ['#80ace2', '雾霾蓝', 'Mist'],
  ['#58c69f', '薄荷绿', 'Mint'],
  ['#f29bb6', '樱花粉', 'Blossom'],
  ['#b4a0f3', '薰衣草紫', 'Lavender'],
  ['#a2a7ae', '极简灰', 'Slate'],
] as const;

const defaultColor: string = palettes[0][0];

type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  isDark: boolean;
  color: string;
  setColor: (color: string) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'light',
  color: defaultColor,
  setColor: () => {},
  setMode: () => {},
  isDark: false,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [isDark, setIsDark] = useState(false);

  const [color, setColorState] = useState(defaultColor);
  const setColor = (value: string) => {
    setColorState(value);
    try { localStorage.setItem(preferenceKeys.accentColor, value); } catch { /* Session only. */ }
  };

  useEffect(() => {
    const rgb = [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255);
    const [r, g, b] = rgb.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    const luminance = .2126 * r + .7152 * g + .0722 * b;
    const root = document.documentElement.style;
    root.setProperty('--accent', color);
    root.setProperty('--on-accent', luminance > .18 ? '#101010' : '#ffffff');
  }, [color]);

  // Load saved preference on mount
  useEffect(() => {
    try {
      const custom = localStorage.getItem(preferenceKeys.accentColor);
      if (custom && /^#[0-9a-f]{6}$/i.test(custom)) setColorState(custom);
      const saved = localStorage.getItem(preferenceKeys.themeMode);
      if (saved === 'light' || saved === 'dark' || saved === 'system') setModeState(saved);
    } catch { /* Keep the default theme. */ }
  }, []);

  // Apply dark class to <html> whenever mode or system preference changes
  useEffect(() => {
    const applyTheme = (m: ThemeMode) => {
      let dark: boolean;
      if (m === 'dark') {
        dark = true;
      } else if (m === 'light') {
        dark = false;
      } else {
        dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
      setIsDark(dark);
      document.documentElement.classList.toggle('dark', dark);
    };

    applyTheme(mode);

    if (mode === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => applyTheme('system');
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [mode]);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    try { localStorage.setItem(preferenceKeys.themeMode, m); } catch { /* Keep the current selection. */ }
  };

  return (
    <ThemeContext.Provider value={{ mode, setMode, isDark, color, setColor }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
