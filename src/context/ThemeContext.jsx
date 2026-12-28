import { createContext, useContext, useLayoutEffect, useState } from 'react';

const ThemeContext = createContext(null);

const getInitial = () => {
  if (typeof window === 'undefined') return 'light';
  let stored = null;
  try { stored = localStorage.getItem('theme'); } catch { /* storage blocked */ }
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

// Day and night: with the lights off the papers darken (blocks.css) and the sun over the blocks
// gives way to the moon and their own lamps (stage/director.js). The browser's own colour follows
// the page that is showing (site/Stage.jsx).
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getInitial);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem('theme', theme); } catch { /* storage blocked */ }
  }, [theme]);

  const toggleTheme = () => setTheme((current) => (current === 'dark' ? 'light' : 'dark'));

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
