import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Newspaper, Clock, TrendingUp, X, ArrowRight } from 'lucide-react';
import { stockEngine } from '../data/stocks';
import { fetchNews } from '../hooks/useFirestore';
import type { Stock } from '../types';

interface NewsItem {
  id: string;
  symbol: string | null;
  headline: string;
  summary: string;
  content: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  source: string;
  published_at: string;
}

interface NewsProps {
  onSelectStock: (symbol: string) => void;
}

export function News({ onSelectStock }: NewsProps) {
  const [stocks, setStocks] = useState<Stock[]>(stockEngine.getStocks());
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedArticle, setSelectedArticle] = useState<NewsItem | null>(null);

  useEffect(() => {
    const unsub = stockEngine.subscribe((updated) => setStocks(updated));
    return () => { unsub(); };
  }, []);

  useEffect(() => {
    fetchNews()
      .then((data) => {
        setNews(
          (data || []).map((n) => ({
            id: n.id,
            symbol: n.symbol,
            headline: n.headline,
            summary: n.summary,
            content: n.content || n.summary,
            sentiment: n.sentiment as NewsItem['sentiment'],
            source: n.source,
            published_at: n.published_at,
          }))
        );
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const activeStocks = stocks.filter((s) => s.ipoed);

  const sentimentBadge = (sentiment: NewsItem['sentiment']) => {
    const styles = {
      positive: 'bg-success/10 text-success',
      negative: 'bg-destructive/10 text-destructive',
      neutral: 'bg-muted text-muted-foreground',
    };
    const labels = { positive: 'Bullish', negative: 'Bearish', neutral: 'Neutral' };
    return (
      <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider ${styles[sentiment]}`}>
        {labels[sentiment]}
      </span>
    );
  };

  return (
    <div className="space-y-6 relative">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Newspaper className="w-5 h-5 text-muted-foreground" />
          Market News
        </h1>
        <p className="text-muted-foreground">Latest headlines and market-moving stories</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* News Feed */}
        <div className="lg:col-span-2">
          {loading ? (
            <div className="bg-card border border-border rounded-2xl p-12 text-center">
              <div className="w-6 h-6 border-2 border-foreground border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : news.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card border border-border border-dashed rounded-2xl p-12 text-center"
            >
              <Newspaper className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No news yet</h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                Market news will appear here as the exchange grows. Stay tuned for earnings reports, analyst updates, and IPO announcements.
              </p>
            </motion.div>
          ) : (
            <div className="space-y-4">
              {news.map((item, i) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  onClick={() => setSelectedArticle(item)}
                  className="bg-card border border-border rounded-2xl p-5 hover:border-ring transition-colors cursor-pointer group"
                >
                  <div className="flex items-start justify-between gap-4 mb-2">
                    <div className="flex items-center gap-2">
                      {item.symbol && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectStock(item.symbol!);
                          }}
                          className="px-2 py-0.5 rounded-md bg-secondary text-xs font-bold hover:bg-ring transition-colors"
                        >
                          ${item.symbol}
                        </button>
                      )}
                      {sentimentBadge(item.sentiment)}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                      <Clock className="w-3 h-3" />
                      {new Date(item.published_at).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                  <h3 className="font-semibold mb-1 group-hover:text-ring transition-colors">{item.headline}</h3>
                  <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{item.summary}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{item.source}</span>
                    <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                      Read <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar: Movers */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-2xl p-5">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-muted-foreground" />
              Price Movers
            </h3>
            <div className="space-y-3">
              {activeStocks.map((stock) => (
                <button
                  key={stock.symbol}
                  onClick={() => onSelectStock(stock.symbol)}
                  className="w-full flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center font-bold text-xs">
                      {stock.symbol[0]}
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-semibold">${stock.symbol}</p>
                      <p className="text-xs text-muted-foreground">{stock.name}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums">${stock.price.toFixed(2)}</p>
                    <p className={`text-xs font-medium tabular-nums ${stock.change >= 0 ? 'text-success' : 'text-destructive'}`}>
                      {stock.change >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-muted/50 to-card border border-border border-dashed rounded-2xl p-5">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              Coming Soon
            </h3>
            <p className="text-sm text-muted-foreground">
              Earnings calendars, analyst ratings, and IPO roadshow coverage will be added here.
            </p>
          </div>
        </div>
      </div>

      {/* Article Detail Modal */}
      <AnimatePresence>
        {selectedArticle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
            onClick={() => setSelectedArticle(null)}
          >
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-card border border-border rounded-2xl shadow-2xl"
            >
              <div className="sticky top-0 bg-card/95 backdrop-blur-md border-b border-border px-6 py-4 flex items-center justify-between z-10">
                <div className="flex items-center gap-2">
                  {selectedArticle.symbol && (
                    <button
                      onClick={() => {
                        setSelectedArticle(null);
                        onSelectStock(selectedArticle.symbol!);
                      }}
                      className="px-2 py-0.5 rounded-md bg-secondary text-xs font-bold hover:bg-ring transition-colors"
                    >
                      ${selectedArticle.symbol}
                    </button>
                  )}
                  {sentimentBadge(selectedArticle.sentiment)}
                </div>
                <button
                  onClick={() => setSelectedArticle(null)}
                  className="p-2 rounded-lg hover:bg-secondary transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-6 py-6 space-y-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold leading-tight">{selectedArticle.headline}</h2>
                  <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(selectedArticle.published_at).toLocaleString([], {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span>·</span>
                    <span>{selectedArticle.source}</span>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-secondary/50 border border-border">
                  <p className="text-sm font-medium text-muted-foreground">{selectedArticle.summary}</p>
                </div>
                <div className="prose prose-sm max-w-none text-foreground">
                  {selectedArticle.content.split('\n').map((paragraph, i) => (
                    <p key={i} className="mb-4 last:mb-0 leading-relaxed">{paragraph}</p>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
