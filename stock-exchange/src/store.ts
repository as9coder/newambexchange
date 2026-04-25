const THEME_KEY = 'stock_exchange_theme';
export type Theme = 'light' | 'dark';

export const themeStore = {
  getTheme(): Theme {
    return (localStorage.getItem(THEME_KEY) as Theme) || 'dark';
  },
  setTheme(theme: Theme) {
    localStorage.setItem(THEME_KEY, theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  },
  initTheme() {
    const theme = this.getTheme();
    this.setTheme(theme);
  },
};
