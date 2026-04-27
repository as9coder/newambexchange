import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Minus,
  Plus,
  ShoppingCart,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Clock,
  BarChart3,
  LineChart,
  PieChart,
  Landmark,
  Tag,
} from 'lucide-react';
import {
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  ReferenceLine,
} from 'recharts';
import { stockEngine } from '../data/stocks';
import { insertTrade } from '../hooks/useFirestore';
import { getMarketStatus } from '../utils/market';
import type { Stock, User } from '../types';

interface StockDetailProps {
  symbol: string;
  onBack: () => void;
  user: User;
  onUpdateUser: (user: User) => void;
}

function formatListingDate(timestamp: number) {
  return new Date(timestamp).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function CandlestickShape(
  yMin: number,
  yMax: number,
  chartHeight: number
) {
  return function Shape(props: any) {
    const { x, width, payload } = props;
    if (!payload || chartHeight <= 0) return null;

    const { open, close, high, low } = payload;
    const range = yMax - yMin || 1;
    const toY = (price: number) => chartHeight - ((price - yMin) / range) * chartHeight;

    const yOpen = toY(open);
    const yClose = toY(close);
    const yHigh = toY(high);
    const yLow = toY(low);

    const bodyTop = Math.min(yOpen, yClose);
    const bodyBottom = Math.max(yOpen, yClose);
    const rawHeight = bodyBottom - bodyTop;
    const bodyHeight = Math.max(rawHeight, 5);
    // Center the body if we padded it
    const bodyY = rawHeight < 5 ? bodyTop - (5 - rawHeight) / 2 : bodyTop;

    const centerX = x + width / 2;
    const isUp = close >= open;
    const color = isUp ? '#22c55e' : '#ef4444';
    const wickColor = isUp ? '#16a34a' : '#dc2626';

    return (
      <g>
        <line
          x1={centerX}
          y1={yHigh}
          x2={centerX}
          y2={yLow}
          stroke={wickColor}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <rect
          x={x + width * 0.15}
          y={bodyY}
          width={width * 0.70}
          height={bodyHeight}
          fill={color}
          rx={2}
        />
      </g>
    );
  };
}

function StockChartTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-foreground shadow-xl">
      <p className="mb-2 text-xs font-medium text-muted-foreground">
        {point.fullLabel}{point.isLatest ? ' • Live' : ''}
      </p>
      <div className="mb-2 flex items-center justify-between gap-6 text-sm">
        <span className="text-muted-foreground">Price</span>
        <span className="font-semibold tabular-nums text-foreground">
          ${Number(point.close).toFixed(2)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <span className="text-muted-foreground">Open</span>
        <span className="text-right tabular-nums text-foreground">${Number(point.open).toFixed(2)}</span>
        <span className="text-muted-foreground">High</span>
        <span className="text-right tabular-nums text-success">${Number(point.high).toFixed(2)}</span>
        <span className="text-muted-foreground">Low</span>
        <span className="text-right tabular-nums text-destructive">${Number(point.low).toFixed(2)}</span>
        <span className="text-muted-foreground">Close</span>
        <span className="text-right tabular-nums text-foreground">${Number(point.close).toFixed(2)}</span>
      </div>
    </div>
  );
}

export function StockDetail({ symbol, onBack, user, onUpdateUser }: StockDetailProps) {
  const [stock, setStock] = useState<Stock | undefined>(stockEngine.getStock(symbol));
  const [quantity, setQuantity] = useState(1);
  const [tradeType, setTradeType] = useState<'buy' | 'sell'>('buy');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [chartType, setChartType] = useState<'candle' | 'line'>('candle');
  const [chartHeight, setChartHeight] = useState(384);
  const [marketStatus, setMarketStatus] = useState<'Open' | 'Closed'>(getMarketStatus());
  const chartWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = stockEngine.subscribe((stocks) => {
      const s = stocks.find((st) => st.symbol === symbol);
      if (s) setStock(s);
    });
    return () => { unsub(); };
  }, [symbol]);

  useEffect(() => {
    const tick = () => setMarketStatus(getMarketStatus());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  // Measure chart container height for accurate candlestick rendering
  useEffect(() => {
    const measure = () => {
      if (chartWrapRef.current) {
        setChartHeight(chartWrapRef.current.clientHeight);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    const id = setInterval(measure, 1000);
    return () => {
      window.removeEventListener('resize', measure);
      clearInterval(id);
    };
  }, []);

  const chartData = useMemo(() => {
    if (!stock) return [];
    return stock.history.map((c, i) => {
      const isLatest = i === stock.history.length - 1;
      const close = isLatest ? stock.price : c.close;
      const high = isLatest ? Math.max(c.high, close) : c.high;
      const low = isLatest ? Math.min(c.low, close) : c.low;
      const label = new Date(c.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const prevLabel = i > 0
        ? new Date(stock.history[i - 1].time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : null;
      return {
        ...c,
        high,
        low,
        close,
        index: i,
        timeLabel: label === prevLabel ? '' : label,
        fullLabel: new Date(c.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        isLatest,
      };
    });
  }, [stock?.history, stock?.price]);

  // Use only the last ~30 candles for y-axis domain so recent candles look bigger
  const priceDomain = useMemo(() => {
    if (!stock || stock.history.length === 0) return { min: 0, max: 10 };
    const recent = stock.history.slice(-30);
    const all = recent.flatMap((c) => [c.low, c.high]);
    const min = Math.min(...all);
    const max = Math.max(...all);
    const pad = Math.max((max - min) * 0.15, 0.05);
    return { min: min - pad, max: max + pad };
  }, [stock?.history]);

  const candleShape = useCallback(
    CandlestickShape(priceDomain.min, priceDomain.max, chartHeight),
    [priceDomain.min, priceDomain.max, chartHeight]
  );

  const holding = user.holdings[symbol] || 0;
  const totalValue = stock ? stock.price * quantity : 0;

  const handleTrade = () => {
    if (!stock || !stock.ipoed) return;

    if (tradeType === 'buy') {
      if (user.balance < totalValue) {
        setMessage({ type: 'error', text: 'Insufficient balance' });
        return;
      }
      const updatedUser: User = {
        ...user,
        balance: parseFloat((user.balance - totalValue).toFixed(2)),
        holdings: {
          ...user.holdings,
          [symbol]: (user.holdings[symbol] || 0) + quantity,
        },
      };
      insertTrade(user.id, {
        id: Math.random().toString(36).slice(2),
        symbol,
        type: 'buy',
        quantity,
        price: stock.price,
        total: totalValue,
        timestamp: Date.now(),
      });
      onUpdateUser(updatedUser);
      setMessage({ type: 'success', text: `Bought ${quantity} share${quantity > 1 ? 's' : ''} of $${symbol}` });
    } else {
      if (holding < quantity) {
        setMessage({ type: 'error', text: `You only own ${holding} share${holding !== 1 ? 's' : ''}` });
        return;
      }
      const updatedUser: User = {
        ...user,
        balance: parseFloat((user.balance + totalValue).toFixed(2)),
        holdings: {
          ...user.holdings,
          [symbol]: holding - quantity,
        },
      };
      if (updatedUser.holdings[symbol] === 0) delete updatedUser.holdings[symbol];
      insertTrade(user.id, {
        id: Math.random().toString(36).slice(2),
        symbol,
        type: 'sell',
        quantity,
        price: stock.price,
        total: totalValue,
        timestamp: Date.now(),
      });
      onUpdateUser(updatedUser);
      setMessage({ type: 'success', text: `Sold ${quantity} share${quantity > 1 ? 's' : ''} of $${symbol}` });
    }
  };

  if (!stock) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Stock not found</p>
        <button onClick={onBack} className="mt-4 text-sm font-medium hover:underline">Go back</button>
      </div>
    );
  }

  const priceColor = stock.change >= 0 ? 'text-success' : 'text-destructive';
  const isPositive = stock.change >= 0;
  const isPreIpo = !stock.ipoed;
  const chartColor = isPositive ? '#22c55e' : '#ef4444';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="p-2 rounded-lg hover:bg-secondary transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{stock.name}</h1>
            <span className="px-2.5 py-0.5 rounded-md bg-secondary text-sm font-medium text-muted-foreground">
              ${stock.symbol}
            </span>
            {isPreIpo && (
              <span className="px-2.5 py-0.5 rounded-md bg-muted text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pre-IPO
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Price Hero */}
      <div className="flex flex-col sm:flex-row sm:items-end gap-4">
        <div>
          <p className={`text-4xl sm:text-5xl font-bold tabular-nums tracking-tight ${isPreIpo ? 'text-muted-foreground' : ''}`}>
            ${stock.price.toFixed(2)}
          </p>
          {!isPreIpo && (
            <div className={`flex items-center gap-2 mt-1 ${priceColor}`}>
              {isPositive ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
              <span className="text-lg font-medium tabular-nums">
                {isPositive ? '+' : ''}{stock.change.toFixed(2)} ({isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%)
              </span>
              <span className="text-sm text-muted-foreground ml-1">vs previous close</span>
            </div>
          )}
          {isPreIpo && (
            <p className="text-sm text-muted-foreground mt-1">Awaiting initial public offering</p>
          )}
        </div>
        <div className="flex-1" />
        <div className="flex gap-6 text-sm">
          <div>
            <p className="text-muted-foreground">Market Cap</p>
            <p className="font-semibold">{stock.marketCap}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Volume</p>
            <p className="font-semibold">{stock.volume}</p>
          </div>
          {!isPreIpo && (
            <div>
              <p className="text-muted-foreground">Your Holdings</p>
              <p className="font-semibold">{holding} share{holding !== 1 ? 's' : ''}</p>
            </div>
          )}
        </div>
      </div>

      {/* Chart */}
      <div className="relative bg-card border border-border rounded-2xl p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-muted-foreground">
            {isPreIpo ? 'Projected Price Chart (Historical Simulation)' : 'Price Chart (1H)'}
          </h3>
          {!isPreIpo && (
            <div className="flex gap-1 p-1 bg-secondary rounded-lg">
              <button
                onClick={() => setChartType('candle')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  chartType === 'candle'
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Candle
              </button>
              <button
                onClick={() => setChartType('line')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  chartType === 'line'
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <LineChart className="w-3.5 h-3.5" />
                Line
              </button>
            </div>
          )}
        </div>

        <div
          ref={chartWrapRef}
          className={`h-80 sm:h-96 ${isPreIpo ? 'opacity-20 grayscale' : ''}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'candle' ? (
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="timeLabel"
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={40}
                />
                <YAxis
                  domain={[priceDomain.min, priceDomain.max]}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => `$${v.toFixed(2)}`}
                  width={55}
                />
                <Tooltip
                  content={<StockChartTooltip />}
                  cursor={{ stroke: 'var(--muted-foreground)', strokeOpacity: 0.25 }}
                />
                {stock.prevDayClose > 0 && (
                  <ReferenceLine
                    y={stock.prevDayClose}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="5 5"
                    strokeOpacity={0.5}
                    label={{
                      value: `Prev Close $${stock.prevDayClose.toFixed(2)}`,
                      position: 'insideTopRight',
                      fill: 'var(--muted-foreground)',
                      fontSize: 11,
                    }}
                  />
                )}
                <Bar dataKey="close" shape={candleShape} />
              </ComposedChart>
            ) : (
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="stockLineGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartColor} stopOpacity={0.15} />
                    <stop offset="100%" stopColor={chartColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="timeLabel"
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
                  tickFormatter={(v: number) => `$${v.toFixed(2)}`}
                  width={55}
                />
                <Tooltip
                  content={<StockChartTooltip />}
                  cursor={{ stroke: 'var(--muted-foreground)', strokeOpacity: 0.25 }}
                />
                {stock.prevDayClose > 0 && (
                  <ReferenceLine
                    y={stock.prevDayClose}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="5 5"
                    strokeOpacity={0.5}
                    label={{
                      value: `Prev Close $${stock.prevDayClose.toFixed(2)}`,
                      position: 'insideTopRight',
                      fill: 'var(--muted-foreground)',
                      fontSize: 11,
                    }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="close"
                  stroke={chartColor}
                  strokeWidth={2.5}
                  fill="url(#stockLineGradient)"
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 0 }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Pre-IPO Overlay */}
        {isPreIpo && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center"
            >
              <div className="bg-card/90 backdrop-blur-md border border-border rounded-2xl px-10 py-8 shadow-xl">
                <Clock className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
                <h2 className="text-3xl font-bold mb-2">Coming Soon</h2>
                <p className="text-muted-foreground max-w-xs">
                  {stock.name} (${stock.symbol}) has not IPO'd yet. Trading will be available once shares are publicly listed.
                </p>
                {stock.ipoSchedule && (
                  <p className="text-sm text-muted-foreground mt-3">
                    Scheduled listing: {formatListingDate(stock.ipoSchedule.scheduledAt)}
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </div>

      {/* Market Closed Banner */}
      {!isPreIpo && marketStatus === 'Closed' && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-destructive/10 border border-destructive/30 rounded-2xl px-6 py-4 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-destructive" />
            <div>
              <p className="font-semibold text-destructive">Market Closed</p>
              <p className="text-sm text-destructive/70">Trading is only available between 05:00 and 22:00 IST. Orders will resume when the market reopens.</p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Trading Panel */}
      {!isPreIpo && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-5">
            <h3 className="font-semibold flex items-center gap-2">
              <ShoppingCart className="w-4 h-4" />
              Trade {stock.symbol}
            </h3>

            <div className="flex gap-2 p-1 bg-secondary rounded-xl w-fit">
              <button
                onClick={() => setTradeType('buy')}
                className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                  tradeType === 'buy'
                    ? 'bg-success text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Buy
              </button>
              <button
                onClick={() => setTradeType('sell')}
                className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                  tradeType === 'sell'
                    ? 'bg-destructive text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Sell
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Quantity</label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="p-2.5 rounded-lg border border-border hover:bg-secondary transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="flex-1 max-w-[120px] text-center py-2.5 rounded-lg border border-input bg-background text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  className="p-2.5 rounded-lg border border-border hover:bg-secondary transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => setQuantity(Math.max(1, Math.floor(user.balance / stock.price)))}
                  className="px-3 py-1 rounded-md text-xs font-medium bg-success/10 text-success hover:bg-success/20 transition-colors"
                >
                  Max Buy
                </button>
                <button
                  onClick={() => setQuantity(Math.max(1, holding))}
                  className="px-3 py-1 rounded-md text-xs font-medium bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                >
                  Max Sell
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-secondary space-y-2">
              <p className="text-xs text-muted-foreground">Demo money simulator. No real funds are used.</p>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Price per share</span>
                <span className="font-medium">${stock.price.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Quantity</span>
                <span className="font-medium">{quantity}</span>
              </div>
              <div className="border-t border-border pt-2 flex justify-between">
                <span className="font-medium">Total</span>
                <span className="font-bold text-lg">${totalValue.toFixed(2)}</span>
              </div>
            </div>

            {message && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm ${
                  message.type === 'success'
                    ? 'bg-success/10 text-success'
                    : 'bg-destructive/10 text-destructive'
                }`}
              >
                {message.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                {message.text}
              </motion.div>
            )}

            <button
              onClick={handleTrade}
              disabled={marketStatus === 'Closed'}
              className={`w-full py-3 rounded-xl font-semibold text-sm transition-all ${
                marketStatus === 'Closed'
                  ? 'bg-muted text-muted-foreground cursor-not-allowed'
                  : tradeType === 'buy'
                    ? 'bg-success text-white hover:bg-success/90 active:scale-[0.98]'
                    : 'bg-destructive text-white hover:bg-destructive/90 active:scale-[0.98]'
              }`}
            >
              {marketStatus === 'Closed'
                ? 'Market Closed'
                : `${tradeType === 'buy' ? 'Buy' : 'Sell'} ${quantity} Share${quantity > 1 ? 's' : ''}`}
            </button>
          </div>

          {/* Side Panel: Stats + Fundamentals */}
          <div className="space-y-4">
            <div className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <DollarSign className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Your Balance</span>
              </div>
              <p className="text-3xl font-bold">${user.balance.toFixed(2)}</p>
            </div>

            <div className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <ShoppingCart className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Position Value</span>
              </div>
              <p className="text-3xl font-bold">${(holding * stock.price).toFixed(2)}</p>
              <p className="text-sm text-muted-foreground mt-1">{holding} share{holding !== 1 ? 's' : ''} @ ${stock.price.toFixed(2)}</p>
            </div>

            {/* Fundamentals */}
            <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium">Fundamentals</span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <PieChart className="w-3.5 h-3.5" />
                    Shares Outstanding
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {stock.sharesOutstanding >= 1_000_000
                      ? `${(stock.sharesOutstanding / 1_000_000).toFixed(0)}M`
                      : stock.sharesOutstanding}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Tag className="w-3.5 h-3.5" />
                    Public Float
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {stock.sharesFloat >= 1_000_000
                      ? `${(stock.sharesFloat / 1_000_000).toFixed(0)}M (${((stock.sharesFloat / stock.sharesOutstanding) * 100).toFixed(0)}%)`
                      : stock.sharesFloat}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Landmark className="w-3.5 h-3.5" />
                    IPO Price
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    ${stock.ipoPrice.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="w-3.5 h-3.5" />
                    Previous Close
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    ${stock.prevDayClose.toFixed(2)}
                  </span>
                </div>

                <div className="border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Return since IPO</span>
                    <span className="text-sm font-bold text-success tabular-nums">
                      +{(((stock.price - stock.ipoPrice) / stock.ipoPrice) * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
