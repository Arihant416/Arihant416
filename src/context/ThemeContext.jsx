import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext(null);

// Browser chrome colour per theme; must match --bg in index.css and the pre-paint
// script in index.html.
const THEME_COLOR = { light: '#f6f5f1', dark: '#0c0d10' };

// Both <meta name="theme-color"> tags (one per prefers-color-scheme) follow the
// active theme, so the chrome matches even when it differs from the OS setting.
const syncThemeColor = (theme) => {
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', THEME_COLOR[theme]);
  });
};

const getInitial = () => {
  if (typeof window === 'undefined') return 'dark';
  let stored = null;
  try { stored = localStorage.getItem('theme'); } catch { /* storage blocked */ }
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getInitial);
  const activeTransition = useRef(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
    }
    syncThemeColor(theme);
    try { localStorage.setItem('theme', theme); } catch { /* storage blocked */ }
  }, [theme]);

  const toggleTheme = () => {
    const update = () => setTheme(current => current === 'dark' ? 'light' : 'dark');
    const root = document.documentElement;
    const animate =
      typeof document.startViewTransition === 'function' &&
      !window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches &&
      !(navigator.deviceMemory <= 3) &&
      !(navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2);

    activeTransition.current?.skipTransition();
    if (!animate) {
      update();
      return;
    }

    root.classList.add('theme-crossfade');
    const transition = document.startViewTransition(() => flushSync(update));
    activeTransition.current = transition;
    // A rapid second toggle can skip the snapshot while the theme update still runs.
    transition.ready.catch(() => {});

    const finish = () => {
      if (activeTransition.current !== transition) return;
      root.classList.remove('theme-crossfade');
      activeTransition.current = null;
    };
    transition.finished.then(finish, finish);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, isDark: theme === 'dark' }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be inside ThemeProvider');
  return ctx;
};
