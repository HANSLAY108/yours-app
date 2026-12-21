'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ThemeMode, WallpaperPreset } from '@/types/database';

interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  wallpaper: WallpaperPreset;
  setTheme: (theme: ThemeMode) => void;
  setWallpaper: (wallpaper: WallpaperPreset) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'auto',
  resolvedTheme: 'light',
  wallpaper: 'blush',
  setTheme: () => {},
  setWallpaper: () => {},
});

const THEME_STORAGE_KEY = 'yours-theme';
const WALLPAPER_STORAGE_KEY = 'yours-wallpaper';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('auto');
  const [wallpaper, setWallpaperState] = useState<WallpaperPreset>('blush');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
    const savedWallpaper = localStorage.getItem(WALLPAPER_STORAGE_KEY) as WallpaperPreset | null;
    queueMicrotask(() => {
      if (savedTheme && ['light', 'dark', 'auto'].includes(savedTheme)) {
        setThemeState(savedTheme);
      }
      if (savedWallpaper && ['blush', 'cream', 'lavender', 'plum'].includes(savedWallpaper)) {
        setWallpaperState(savedWallpaper);
      }
    });
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const nextResolved: 'light' | 'dark' =
        theme === 'auto' ? (media.matches ? 'dark' : 'light') : theme;
      queueMicrotask(() => setResolvedTheme(nextResolved));
      const root = document.documentElement;
      root.classList.toggle('dark', nextResolved === 'dark');
      root.setAttribute('data-wallpaper', wallpaper);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [theme, wallpaper]);

  const setTheme = (next: ThemeMode) => {
    setThemeState(next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
  };

  const setWallpaper = (next: WallpaperPreset) => {
    setWallpaperState(next);
    localStorage.setItem(WALLPAPER_STORAGE_KEY, next);
  };

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, wallpaper, setTheme, setWallpaper }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
