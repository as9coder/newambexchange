import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  ArrowRight,
  BarChart3,
  Zap,
  Globe,
  Clock,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { stockEngine } from '../data/stocks';
import { getMarketStatus, getIstTimeString } from '../utils/market';
import type { Stock } from '../types';

interface DashboardProps {
  onSelectStock: (symbol: string) => void;
}

function formatListingDate(timestamp: number) {
  return new Date(timestamp).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const width = 120;
  const height = 40;
  const step = width / (data.length - 1);

  const points = data.map((val, i) => {
    const x = i * step;
    const y = height - ((val - min) / range) * height;
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width={width} height={height} className="overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      <circle cx={width} cy={height - ((data[data.length - 1] - min) / range) * height} r={3} fill={color} />
    </svg>
  );
}

function TickerStrip({ stocks }: { stocks: Stock[] }) {
  const active = stocks.filter((s) => s.ipoed);
  const items = [...active, ...active];

  return (
    <div className="w-full overflow-hidden border-y border-border bg-card/50 py-2.5">
      <div className="flex animate-marquee whitespace-nowrap gap-8">
        {items.map((stock, i) => (
          <div key={`${stock.symbol}-${i}`} className="flex items-center gap-2 text-sm">
            <span className="font-bold">${stock.symbol}</span>
            <span className="tabular-nums">{stock.price.toFixed(2)}</span>
            <span className={`tabular-nums ${stock.change >= 0 ? 'text-success' : 'text-destructive'}`}>
              {stock.change >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function IndexTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-foreground shadow-xl">
      <p className="mb-1 text-xs font-medium text-muted-foreground">
        {point.fullLabel}{point.isLatest ? ' • Live' : ''}
      </p>
      <div className="flex items-center gap-3 text-sm">
        <span className="text-muted-foreground">Index</span>
        <span className="font-semibold tabular-nums text-foreground">
          {Number(point.value).toFixed(2)}
        </span>
      </div>
    </div>
  );
}

export function Dashboard({ onSelectStock }: DashboardProps) {
  const [stocks, setStocks] = useState<Stock[]>(stockEngine.getStocks());
  const [marketStatus, setMarketStatus] = useState<'Open' | 'Closed'>(getMarketStatus());
  const [istTime, setIstTime] = useState(getIstTimeString());

  useEffect(() => {
    const unsub = stockEngine.subscribe((updated) => setStocks(updated));
    return () => { unsub(); };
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

  const activeStocks = stocks.filter((s) => s.ipoed);
  const preIpoStocks = stocks.filter((s) => !s.ipoed);
  const latestIndex = activeStocks.reduce((sum, s) => sum + s.price, 0);
  const prevCloseIndex = activeStocks.reduce((sum, s) => sum + s.prevDayClose, 0);
  const indexChange = latestIndex - prevCloseIndex;
  const indexChangePercent = prevCloseIndex ? (indexChange / prevCloseIndex) * 100 : 0;

  const indexData = useMemo(() => {
    if (activeStocks.length === 0) return [];
    const minLen = Math.min(...activeStocks.map((s) => s.history.length));
    return Array.from({ length: minLen }, (_, i) => {
      const isLatest = i === minLen - 1;
      const value = activeStocks.reduce((sum, s) => sum + (isLatest ? s.price : s.history[i].close), 0);
      const time = activeStocks[0].history[i].time;
      const label = new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const prevTime = i > 0 ? activeStocks[0].history[i - 1].time : null;
      const prevLabel = prevTime ? new Date(prevTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
      return {
        time,
        value: parseFloat(value.toFixed(2)),
        label: label === prevLabel ? '' : label,
        fullLabel: new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        isLatest,
      };
    });
  }, [activeStocks]);

  const gainers = [...activeStocks].sort((a, b) => b.changePercent - a.changePercent).slice(0, 3);
  const losers = [...activeStocks].sort((a, b) => a.changePercent - b.changePercent).slice(0, 3);

  const isOpen = marketStatus === 'Open';

  return (
    <div className="space-y-8">
      {/* Market Closed Banner */}
      {!isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-destructive/10 border border-destructive/30 rounded-2xl px-6 py-4 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-destructive" />
            <div>
              <p className="font-semibold text-destructive">Market Closed</p>
              <p className="text-sm text-destructive/70">Trading hours are 05:00 – 22:00 IST. Prices are frozen until the market reopens.</p>
            </div>
          </div>
          <span className="text-sm font-medium text-destructive tabular-nums">{istTime} IST</span>
        </motion.div>
      )}

      {/* Ticker Strip */}
      <TickerStrip stocks={stocks} />

      {/* Hero Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-2 bg-card border border-border rounded-2xl p-5 sm:p-6 relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-primary/5 to-transparent rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
          <div className="relative">
            <div className="flex items-start justify-between mb-6">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Globe className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">NewAmb Composite Index</span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="text-4xl sm:text-5xl font-bold tabular-nums tracking-tight">
                    {latestIndex.toFixed(2)}
                  </span>
                  <span className={`text-lg font-medium tabular-nums ${indexChange >= 0 ? 'text-success' : 'text-destructive'}`}>
                    {indexChange >= 0 ? '+' : ''}{indexChange.toFixed(2)} ({indexChangePercent >= 0 ? '+' : ''}{indexChangePercent.toFixed(2)}%)
                  </span>
                </div>
              </div>
              <div className="text-right hidden sm:block">
                <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
                  <Clock className="w-3.5 h-3.5" />
                  {istTime} IST
                </div>
                <div className="flex items-center justify-end gap-2 mt-1">
                  <span className={`w-2 h-2 rounded-full ${isOpen ? 'bg-success animate-pulse' : 'bg-destructive'}`} />
                  <span className="text-sm font-medium">{marketStatus}</span>
                </div>
              </div>
            </div>

            <div className="h-64 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={indexData}>
                  <defs>
                    <linearGradient id="indexGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={indexChange >= 0 ? '#22c55e' : '#ef4444'} stopOpacity={0.15} />
                      <stop offset="100%" stopColor={indexChange >= 0 ? '#22c55e' : '#ef4444'} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={40}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: number) => v.toFixed(1)}
                    width={50}
                  />
                  <Tooltip
                    content={<IndexTooltip />}
                    cursor={{ stroke: 'var(--muted-foreground)', strokeOpacity: 0.25 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={indexChange >= 0 ? '#22c55e' : '#ef4444'}
                    strokeWidth={2.5}
                    fill="url(#indexGradient)"
                    dot={false}
                    activeDot={{ r: 5, strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </motion.div>

        {/* Side Stats */}
        <div className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-gradient-to-br from-card to-secondary/30 border border-border rounded-2xl p-5"
          >
            <div className="flex items-center gap-2 mb-3">
              <Zap className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-medium text-muted-foreground">Top Gainers</span>
            </div>
            <div className="space-y-3">
              {gainers.map((stock) => (
                <button
                  key={stock.symbol}
                  onClick={() => onSelectStock(stock.symbol)}
                  className="w-full flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-success/10 flex items-center justify-center text-success font-bold text-xs">
                      {stock.symbol[0]}
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-semibold">${stock.symbol}</p>
                      <p className="text-xs text-muted-foreground">{stock.name}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-success tabular-nums">+{stock.changePercent.toFixed(2)}%</p>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-gradient-to-br from-card to-secondary/30 border border-border rounded-2xl p-5"
          >
            <div className="flex items-center gap-2 mb-3">
              <Activity className="w-4 h-4 text-destructive" />
              <span className="text-sm font-medium text-muted-foreground">Top Losers</span>
            </div>
            <div className="space-y-3">
              {losers.map((stock) => (
                <button
                  key={stock.symbol}
                  onClick={() => onSelectStock(stock.symbol)}
                  className="w-full flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-destructive/10 flex items-center justify-center text-destructive font-bold text-xs">
                      {stock.symbol[0]}
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-semibold">${stock.symbol}</p>
                      <p className="text-xs text-muted-foreground">{stock.name}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-destructive tabular-nums">{stock.changePercent.toFixed(2)}%</p>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Stock List */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-muted-foreground" />
            Market Overview
          </h2>
          <span className="text-sm text-muted-foreground">{activeStocks.length} Active</span>
        </div>

        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          {/* Table Header */}
          <div className="hidden sm:grid grid-cols-12 gap-4 px-5 py-3 border-b border-border bg-secondary/30 text-xs font-medium text-muted-foreground uppercase tracking-wider">
            <div className="col-span-3">Asset</div>
            <div className="col-span-3">Chart</div>
            <div className="col-span-2 text-right">Price</div>
            <div className="col-span-2 text-right">Change</div>
            <div className="col-span-2 text-right">Market Cap</div>
          </div>

          <div className="divide-y divide-border">
            {stocks.map((stock, i) => {
              const isUp = stock.change >= 0;
              const sparklineData = stock.history.slice(-20).map((c) => c.close);
              const sparkColor = isUp ? '#22c55e' : '#ef4444';

              return (
                <motion.button
                  key={stock.symbol}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  onClick={() => onSelectStock(stock.symbol)}
                  className="w-full group text-left hover:bg-secondary/20 transition-colors"
                >
                  <div className="flex sm:grid sm:grid-cols-12 gap-4 items-center px-5 py-4">
                    {/* Asset */}
                    <div className="sm:col-span-3 flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                        stock.ipoed
                          ? isUp ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
                          : 'bg-muted text-muted-foreground'
                      }`}>
                        {stock.symbol[0]}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold truncate">{stock.name}</p>
                          {!stock.ipoed && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-muted text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              Pre-IPO
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">${stock.symbol}</p>
                      </div>
                    </div>

                    {/* Chart */}
                    <div className="hidden sm:col-span-3 sm:flex items-center">
                      {stock.ipoed ? (
                        <Sparkline data={sparklineData} color={sparkColor} />
                      ) : (
                        <div className="h-10 flex items-center">
                          <span className="text-xs text-muted-foreground italic">Awaiting listing</span>
                        </div>
                      )}
                    </div>

                    {/* Price */}
                    <div className="sm:col-span-2 text-right ml-auto sm:ml-0">
                      <p className={`text-base font-bold tabular-nums ${stock.ipoed ? '' : 'text-muted-foreground'}`}>
                        ${stock.price.toFixed(2)}
                      </p>
                      <p className="text-xs text-muted-foreground sm:hidden">
                        {stock.ipoed ? `${isUp ? '+' : ''}${stock.changePercent.toFixed(2)}%` : 'Not listed'}
                      </p>
                    </div>

                    {/* Change */}
                    <div className="hidden sm:col-span-2 sm:flex flex-col items-end justify-center">
                      {stock.ipoed ? (
                        <>
                          <div className={`flex items-center gap-1 text-sm font-semibold tabular-nums ${isUp ? 'text-success' : 'text-destructive'}`}>
                            {isUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                            {isUp ? '+' : ''}{stock.change.toFixed(2)}
                          </div>
                          <p className={`text-xs font-medium tabular-nums ${isUp ? 'text-success' : 'text-destructive'}`}>
                            {isUp ? '+' : ''}{stock.changePercent.toFixed(2)}%
                          </p>
                        </>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </div>

                    {/* Market Cap */}
                    <div className="hidden sm:col-span-2 sm:flex flex-col items-end justify-center">
                      <p className="text-sm font-medium tabular-nums">{stock.marketCap}</p>
                      <p className="text-xs text-muted-foreground">{stock.volume} vol</p>
                    </div>

                    {/* Arrow */}
                    <div className="hidden sm:flex items-center justify-end">
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pre-IPO Pipeline */}
      {preIpoStocks.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-muted/50 to-card border border-border border-dashed rounded-2xl p-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-semibold">Upcoming Listings</h3>
            <span className="px-2 py-0.5 rounded-full bg-muted text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {preIpoStocks.length} Pending
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {preIpoStocks.map((stock) => (
              <button
                key={stock.symbol}
                onClick={() => onSelectStock(stock.symbol)}
                className="group flex items-center gap-3 p-4 rounded-xl border border-border bg-card hover:border-ring transition-all text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center font-bold text-sm text-muted-foreground">
                  {stock.symbol[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{stock.name}</p>
                  <p className="text-sm text-muted-foreground">${stock.symbol}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Pre-IPO</p>
                  {stock.ipoSchedule && (
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Lists {formatListingDate(stock.ipoSchedule.scheduledAt)}
                    </p>
                  )}
                  <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors mt-1 ml-auto" />
                </div>
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}
