import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Wallet, ArrowUpRight, ArrowDownRight, Package, Clock, TrendingUp } from 'lucide-react';
import { stockEngine } from '../data/stocks';
import { fetchTrades } from '../hooks/useFirestore';
import type { Stock, User, Trade } from '../types';

interface PortfolioProps {
  user: User;
  onSelectStock: (symbol: string) => void;
}

export function Portfolio({ user, onSelectStock }: PortfolioProps) {
  const [stocks, setStocks] = useState<Stock[]>(stockEngine.getStocks());
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loadingTrades, setLoadingTrades] = useState(true);

  useEffect(() => {
    const unsub = stockEngine.subscribe((updated) => setStocks(updated));
    return () => { unsub(); };
  }, []);

  useEffect(() => {
    fetchTrades(user.id)
      .then((data) => setTrades(data))
      .catch(console.error)
      .finally(() => setLoadingTrades(false));
  }, [user.id]);

  const holdingsList = useMemo(() => {
    return Object.entries(user.holdings)
      .map(([symbol, quantity]) => {
        const stock = stocks.find((s) => s.symbol === symbol);
        if (!stock || !stock.ipoed) return null;
        const value = stock.price * quantity;
        return { symbol, quantity, stock, value };
      })
      .filter(Boolean) as { symbol: string; quantity: number; stock: Stock; value: number }[];
  }, [user.holdings, stocks]);

  const totalPortfolioValue = holdingsList.reduce((acc, h) => acc + h.value, 0);
  const totalEquity = user.balance + totalPortfolioValue;
  const totalReturn = totalEquity - 100;
  const totalReturnPercent = (totalReturn / 100) * 100;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Portfolio</h1>
        <p className="text-muted-foreground">Track your investments and performance</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card border border-border rounded-2xl p-5"
        >
          <div className="flex items-center gap-2 mb-2">
            <Wallet className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Cash Balance</span>
          </div>
          <p className="text-2xl font-bold tabular-nums">${user.balance.toFixed(2)}</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-card border border-border rounded-2xl p-5"
        >
          <div className="flex items-center gap-2 mb-2">
            <Package className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Holdings Value</span>
          </div>
          <p className="text-2xl font-bold tabular-nums">${totalPortfolioValue.toFixed(2)}</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-card border border-border rounded-2xl p-5"
        >
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Total Equity</span>
          </div>
          <p className="text-2xl font-bold tabular-nums">${totalEquity.toFixed(2)}</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-card border border-border rounded-2xl p-5"
        >
          <div className="flex items-center gap-2 mb-2">
            {totalReturn >= 0 ? (
              <ArrowUpRight className="w-4 h-4 text-success" />
            ) : (
              <ArrowDownRight className="w-4 h-4 text-destructive" />
            )}
            <span className="text-sm text-muted-foreground">Total Return</span>
          </div>
          <p className={`text-2xl font-bold tabular-nums ${totalReturn >= 0 ? 'text-success' : 'text-destructive'}`}>
            {totalReturn >= 0 ? '+' : ''}{totalReturn.toFixed(2)} ({totalReturnPercent >= 0 ? '+' : ''}{totalReturnPercent.toFixed(2)}%)
          </p>
        </motion.div>
      </div>

      {/* Holdings */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="font-semibold">Your Holdings</h2>
        </div>
        {holdingsList.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Package className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">You don't own any stocks yet.</p>
            <button
              onClick={() => onSelectStock('COAL')}
              className="mt-3 text-sm font-medium hover:underline"
            >
              Start trading
            </button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {holdingsList.map((holding) => (
              <button
                key={holding.symbol}
                onClick={() => onSelectStock(holding.symbol)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-secondary/50 transition-colors text-left"
              >
                <div className="flex items-center gap-4">
                  <div className="w-9 h-9 rounded-lg bg-secondary flex items-center justify-center font-bold text-xs">
                    {holding.symbol[0]}
                  </div>
                  <div>
                    <p className="font-medium">{holding.stock.name}</p>
                    <p className="text-sm text-muted-foreground">{holding.quantity} share{holding.quantity !== 1 ? 's' : ''}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">${holding.value.toFixed(2)}</p>
                  <p className="text-sm text-muted-foreground tabular-nums">@${holding.stock.price.toFixed(2)}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Recent Trades */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center gap-2">
          <Clock className="w-4 h-4 text-muted-foreground" />
          <h2 className="font-semibold">Recent Activity</h2>
        </div>
        {loadingTrades ? (
          <div className="px-5 py-8 text-center">
            <div className="w-5 h-5 border-2 border-foreground border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : trades.length === 0 ? (
          <div className="px-5 py-8 text-center text-muted-foreground text-sm">
            No trades yet.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {trades.slice(0, 10).map((trade) => (
              <div key={trade.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <div className="flex items-center gap-3">
                  <span className={`w-2 h-2 rounded-full ${trade.type === 'buy' ? 'bg-success' : 'bg-destructive'}`} />
                  <span className="font-medium uppercase">{trade.type}</span>
                  <span className="text-muted-foreground">{trade.quantity} ${trade.symbol}</span>
                </div>
                <div className="text-right">
                  <p className="font-medium tabular-nums">${trade.total.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(trade.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
