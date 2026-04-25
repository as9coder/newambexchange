import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Briefcase,
  Newspaper,
  LogOut,
  Sun,
  Moon,
  TrendingUp,
  Menu,
  X,
  Shield,
} from 'lucide-react';
import { themeStore } from '../store';
import { getMarketStatus, getIstTimeString } from '../utils/market';
import type { User, Theme } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  onNavigate: (page: string) => void;
  currentPage: string;
  user: User | null;
  onLogout: () => void;
}

export function Layout({ children, onNavigate, currentPage, user, onLogout }: LayoutProps) {
  const [theme, setTheme] = useState<Theme>(themeStore.getTheme());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [marketStatus, setMarketStatus] = useState<'Open' | 'Closed'>(getMarketStatus());
  const [istTime, setIstTime] = useState(getIstTimeString());

  useEffect(() => {
    themeStore.initTheme();
  }, []);

  useEffect(() => {
    const tick = () => {
      setMarketStatus(getMarketStatus());
      setIstTime(getIstTimeString());
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    themeStore.setTheme(newTheme);
  };

  const handleLogout = async () => {
    onLogout();
  };

  const navItems = user?.isAdmin
    ? [
        { id: 'admin', label: 'Admin', icon: Shield },
        { id: 'dashboard', label: 'Markets', icon: LayoutDashboard },
        { id: 'news', label: 'News', icon: Newspaper },
      ]
    : [
        { id: 'dashboard', label: 'Markets', icon: LayoutDashboard },
        { id: 'portfolio', label: 'Portfolio', icon: Briefcase },
        { id: 'news', label: 'News', icon: Newspaper },
      ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => onNavigate('dashboard')}>
              <div className="w-8 h-8 rounded-lg bg-foreground flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-background" />
              </div>
              <span className="text-lg font-semibold tracking-tight">NewAmb</span>
            </div>

            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    currentPage === item.id
                      ? 'bg-foreground text-background'
                      : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              {/* Market Status */}
              <div className="hidden lg:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-secondary text-xs">
                <span className={`w-1.5 h-1.5 rounded-full ${marketStatus === 'Open' ? 'bg-success animate-pulse' : 'bg-destructive'}`} />
                <span className="text-muted-foreground">{marketStatus}</span>
                <span className="text-muted-foreground/60 tabular-nums">{istTime}</span>
              </div>

              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg hover:bg-secondary transition-colors"
                aria-label="Toggle theme"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
              {user && (
                <>
                  <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-secondary text-sm">
                    <span className="text-muted-foreground">Demo balance</span>
                    <span className="font-semibold">${user.balance.toFixed(2)}</span>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium hover:bg-destructive/10 hover:text-destructive transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Exit
                  </button>
                </>
              )}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 rounded-lg hover:bg-secondary transition-colors"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="md:hidden border-b border-border bg-background"
          >
            <div className="px-4 py-3 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    onNavigate(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                    currentPage === item.id
                      ? 'bg-foreground text-background'
                      : 'hover:bg-secondary text-muted-foreground'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </button>
              ))}
              {user && (
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Exit Account
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
