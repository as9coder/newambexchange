export interface User {
  id: string;
  email: string;
  password: string;
  balance: number;
  holdings: Record<string, number>;
  createdAt: string;
  isAdmin: boolean;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockRangeOverride {
  min: number;
  max: number;
  startsAt: number;
  endsAt: number;
}

export interface StockPriceRange {
  min: number;
  max: number;
}

export interface StockIpoSchedule {
  scheduledAt: number;
  initialPrice: number;
  sharesOutstanding: number;
  sharesFloat: number;
  rangeMin: number;
  rangeMax: number;
}

export interface Stock {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  marketCap: string;
  volume: string;
  history: Candle[];
  ipoed: boolean;
  sharesOutstanding: number;
  sharesFloat: number;
  ipoPrice: number;
  prevDayClose: number;
  prevDayCloseDate?: string | null;
  priceRangeOverride?: StockRangeOverride | null;
  priceRange?: StockPriceRange | null;
  ipoSchedule?: StockIpoSchedule | null;
}

export interface Trade {
  id: string;
  symbol: string;
  type: 'buy' | 'sell';
  quantity: number;
  price: number;
  total: number;
  timestamp: number;
}

export interface NewsItem {
  id: string;
  headline: string;
  summary: string;
  content: string;
  symbol: string | null;
  sentiment: string;
  source: string;
  publishedAt: string;
  autoDeleteAt: string | null;
  createdBy: string;
}

export type Theme = 'light' | 'dark';
