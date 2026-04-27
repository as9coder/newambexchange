import type { Candle, Stock, StockIpoSchedule, StockPriceRange, StockRangeOverride } from '../types'
import { activateStockIpo, clearStockRangeOverride, fetchStocks, updateStockPrice } from '../hooks/useFirestore'
import { getLastCompletedMarketDateKey, getMarketStatus } from '../utils/market'

function generateCandles(
  count: number,
  centerPrice: number,
  intervalMs: number
): Candle[] {
  const candles: Candle[] = []
  const now = Date.now()
  const roundedCenter = parseFloat(centerPrice.toFixed(2))
  const volatility = Math.max(centerPrice * 0.006, 0.02)
  const startingDrift = (Math.random() - 0.5) * Math.max(centerPrice * 0.08, 0.25)
  let previousClose = Math.max(0.01, centerPrice + startingDrift)

  for (let i = 0; i < count; i++) {
    // Seed a moving history so the initial chart doesn't appear flat
    const remaining = count - i
    const pullToCurrent = (centerPrice - previousClose) / remaining
    const open = previousClose
    const close = i === count - 1
      ? centerPrice
      : Math.max(0.01, previousClose + pullToCurrent + (Math.random() - 0.5) * volatility)
    const wick = Math.max(volatility * (0.35 + Math.random() * 0.9), 0.01)
    const high = Math.max(open, close) + Math.random() * wick
    const low = Math.max(0.01, Math.min(open, close) - Math.random() * wick)

    candles.push({
      time: now - (count - 1 - i) * intervalMs,
      open: parseFloat(open.toFixed(2)),
      high: parseFloat(high.toFixed(2)),
      low: parseFloat(low.toFixed(2)),
      close: parseFloat(close.toFixed(2)),
      volume: Math.floor(Math.random() * 300000) + 50000,
    })

    previousClose = close
  }

  // Force the last candle to close exactly at centerPrice so the chart connects to live price
  candles[candles.length - 1].close = roundedCenter
  candles[candles.length - 1].high = Math.max(candles[candles.length - 1].high, roundedCenter)
  candles[candles.length - 1].low = Math.min(candles[candles.length - 1].low, roundedCenter)

  return candles
}

function generatePreIpoCandles(count: number): Candle[] {
  const candles: Candle[] = []
  const now = Date.now()
  const interval = 60 * 60 * 1000
  for (let i = count - 1; i >= 0; i--) {
    const v = Math.random() * 2
    candles.unshift({
      time: now - i * interval,
      open: parseFloat(v.toFixed(2)),
      high: parseFloat((v + 0.5).toFixed(2)),
      low: parseFloat((v - 0.5).toFixed(2)),
      close: parseFloat((v + (Math.random() - 0.5)).toFixed(2)),
      volume: Math.floor(Math.random() * 500000),
    })
  }
  return candles
}

function formatMarketCap(price: number, shares: number): string {
  const mc = price * shares
  if (mc >= 1_000_000_000) return `$${(mc / 1_000_000_000).toFixed(2)}B`
  if (mc >= 1_000_000) return `$${(mc / 1_000_000).toFixed(1)}M`
  return `$${mc.toFixed(0)}`
}

function formatVolume(vol: number): string {
  if (vol >= 1_000_000) return `${(vol / 1_000_000).toFixed(2)}M`
  if (vol >= 1_000) return `${(vol / 1_000).toFixed(1)}K`
  return `${vol}`
}

let stocks: Stock[] = []
let initialized = false
let isSaving = false

const subscribers = new Set<(stocks: Stock[]) => void>()

function notify() {
  subscribers.forEach((cb) => cb(stocks))
}

async function loadFromFirestore() {
  try {
    const dbStocks = await fetchStocks()
    console.log('[Firestore] Loaded stocks:', dbStocks.length)
    if (dbStocks && dbStocks.length > 0) {
      const mapped: Stock[] = []
      for (const s of dbStocks) {
        const startPrice = s.currentPrice || s.current_price || 0

        console.log(`[Firestore] ${s.symbol}: currentPrice=${startPrice}, ipoed=${s.ipoed}`)

        let history: Candle[] = []
        if (s.ipoed && startPrice > 0) {
          history = generateCandles(50, startPrice, 6000)
        } else {
          history = generatePreIpoCandles(50)
        }

        const price = startPrice
        const prev = s.prevDayClose || s.prev_day_close || 0
        const change = price - prev
        const changePercent = prev ? (change / prev) * 100 : 0

        mapped.push({
          symbol: s.symbol,
          name: s.name,
          price,
          change: parseFloat(change.toFixed(2)),
          changePercent: parseFloat(changePercent.toFixed(2)),
          marketCap: s.marketCap || s.market_cap || '—',
          volume: s.volume || '—',
          history,
          ipoed: s.ipoed,
          sharesOutstanding: s.sharesOutstanding || s.shares_outstanding || 0,
          sharesFloat: s.sharesFloat || s.shares_float || 0,
          ipoPrice: s.ipoPrice || s.ipo_price || 0,
          prevDayClose: s.prevDayClose || s.prev_day_close || 0,
          prevDayCloseDate: s.prevDayCloseDate || s.prev_day_close_date || null,
          priceRangeOverride: s.priceRangeOverride || null,
          priceRange: s.priceRange || null,
          ipoSchedule: s.ipoSchedule || null,
        })
      }
      stocks = mapped
      notify()
    }
  } catch (err) {
    console.error('[Firestore] Failed to load stocks:', err)
  }
}

async function saveToFirestore() {
  if (isSaving || stocks.length === 0) return
  isSaving = true
  try {
    for (const stock of stocks) {
      if (stock.ipoed) {
        try {
          await updateStockPrice(
            stock.symbol,
            stock.price,
            stock.change,
            stock.changePercent,
            stock.marketCap,
            stock.volume,
            stock.prevDayClose,
            stock.prevDayCloseDate || null
          )
          console.log(`[Firestore] Saved ${stock.symbol}: $${stock.price}`)
        } catch (err: any) {
          console.error(`[Firestore] Save failed for ${stock.symbol}:`, err?.message || err)
        }
      }
    }
  } finally {
    isSaving = false
  }
}

const CANDLE_INTERVAL = 6000 // 6 seconds per candle
const NORMAL_PRICE_RANGE = { min: 2.80, max: 4.20 }

function getBaseRange(stock: Stock) {
  return stock.priceRange || NORMAL_PRICE_RANGE
}

function getActiveRange(stock: Stock, now: number) {
  const override = stock.priceRangeOverride
  if (override && now >= override.startsAt && now <= override.endsAt) {
    return { min: override.min, max: override.max }
  }
  return getBaseRange(stock)
}

function tick() {
  const now = Date.now()
  const marketStatus = getMarketStatus()
  const completedMarketDateKey = getLastCompletedMarketDateKey()
  stocks = stocks.map((stock) => {
    if (!stock.ipoed) {
      if (!stock.ipoSchedule || now < stock.ipoSchedule.scheduledAt) return stock

      const ipoPrice = parseFloat(stock.ipoSchedule.initialPrice.toFixed(2))
      const range = {
        min: parseFloat(stock.ipoSchedule.rangeMin.toFixed(2)),
        max: parseFloat(stock.ipoSchedule.rangeMax.toFixed(2)),
      }
      const activatedStock = {
        ...stock,
        ipoed: true,
        price: ipoPrice,
        change: 0,
        changePercent: 0,
        marketCap: formatMarketCap(ipoPrice, stock.ipoSchedule.sharesOutstanding),
        volume: '0',
        history: generateCandles(50, ipoPrice, CANDLE_INTERVAL),
        sharesOutstanding: stock.ipoSchedule.sharesOutstanding,
        sharesFloat: stock.ipoSchedule.sharesFloat,
        ipoPrice,
        prevDayClose: ipoPrice,
        prevDayCloseDate: null,
        priceRange: range,
        priceRangeOverride: null,
        ipoSchedule: null,
      }
      activateStockIpo(stock.symbol, stock.ipoSchedule).catch((err) => {
        console.error(`[Firestore] IPO activation failed for ${stock.symbol}:`, err?.message || err)
      })
      return activatedStock
    }

    if (stock.priceRangeOverride && now > stock.priceRangeOverride.endsAt) {
      clearStockRangeOverride(stock.symbol).catch((err) => {
        console.error(`[Firestore] Override clear failed for ${stock.symbol}:`, err?.message || err)
      })
      stock = { ...stock, priceRangeOverride: null }
    }

    let baselineClose = stock.prevDayClose
    let baselineCloseDate = stock.prevDayCloseDate || null
    if (completedMarketDateKey && baselineCloseDate !== completedMarketDateKey) {
      baselineClose = stock.price
      baselineCloseDate = completedMarketDateKey
    }

    if (marketStatus === 'Closed') {
      return {
        ...stock,
        change: parseFloat((stock.price - baselineClose).toFixed(2)),
        changePercent: baselineClose ? parseFloat((((stock.price - baselineClose) / baselineClose) * 100).toFixed(2)) : 0,
        prevDayClose: baselineClose,
        prevDayCloseDate: baselineCloseDate,
      }
    }

    const range = getActiveRange(stock, now)
    const targetMidpoint = (range.min + range.max) / 2
    const pullToRange = stock.price < range.min || stock.price > range.max
      ? (targetMidpoint - stock.price) * 0.25
      : 0
    const volatility = 0.03
    const change = (Math.random() - 0.5) * volatility
    const newPrice = Math.max(range.min, Math.min(range.max, stock.price + pullToRange + change))
    const fixedPrice = parseFloat(newPrice.toFixed(2))

    const lastCandle = stock.history[stock.history.length - 1]
    let newHistory = stock.history

    if (now - lastCandle.time >= CANDLE_INTERVAL) {
      // Start a new candle
      const newCandle: Candle = {
        time: now,
        open: lastCandle.close,
        high: Math.max(lastCandle.close, fixedPrice),
        low: Math.min(lastCandle.close, fixedPrice),
        close: fixedPrice,
        volume: Math.floor(Math.random() * 300000) + 50000,
      }
      newHistory = [...stock.history.slice(1), newCandle]
    } else {
      // Update the current candle's high, low, close
      const updated: Candle = {
        ...lastCandle,
        high: Math.max(lastCandle.high, fixedPrice),
        low: Math.min(lastCandle.low, fixedPrice),
        close: fixedPrice,
      }
      newHistory = [...stock.history.slice(0, -1), updated]
    }

    const totalChange = fixedPrice - baselineClose
    const totalChangePercent = baselineClose ? (totalChange / baselineClose) * 100 : 0

    return {
      ...stock,
      price: fixedPrice,
      change: parseFloat(totalChange.toFixed(2)),
      changePercent: parseFloat(totalChangePercent.toFixed(2)),
      marketCap: formatMarketCap(newPrice, stock.sharesOutstanding),
      volume: formatVolume(newHistory[newHistory.length - 1].volume),
      history: newHistory,
      prevDayClose: baselineClose,
      prevDayCloseDate: baselineCloseDate,
    }
  })

  notify()
}

export const stockEngine = {
  async init() {
    if (initialized) return
    initialized = true

    await loadFromFirestore()

    // Start tick after load
    setInterval(tick, 1000)

    // Save to Firestore every 2 seconds
    setInterval(() => {
      saveToFirestore()
    }, 2000)

    // Save immediately when tab becomes hidden (more reliable than beforeunload)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        saveToFirestore()
      }
    })
  },

  getStocks(): Stock[] {
    return stocks
  },

  getStock(symbol: string): Stock | undefined {
    return stocks.find((s) => s.symbol === symbol)
  },

  setRangeOverride(symbol: string, override: StockRangeOverride) {
    stocks = stocks.map((stock) => (
      stock.symbol === symbol ? { ...stock, priceRangeOverride: override } : stock
    ))
    notify()
  },

  clearRangeOverride(symbol: string) {
    stocks = stocks.map((stock) => (
      stock.symbol === symbol ? { ...stock, priceRangeOverride: null } : stock
    ))
    notify()
  },

  setPermanentRange(symbol: string, range: StockPriceRange) {
    stocks = stocks.map((stock) => (
      stock.symbol === symbol ? { ...stock, priceRange: range } : stock
    ))
    notify()
  },

  setIpoSchedule(symbol: string, schedule: StockIpoSchedule) {
    stocks = stocks.map((stock) => (
      stock.symbol === symbol ? { ...stock, ipoSchedule: schedule } : stock
    ))
    notify()
  },

  clearIpoSchedule(symbol: string) {
    stocks = stocks.map((stock) => (
      stock.symbol === symbol ? { ...stock, ipoSchedule: null } : stock
    ))
    notify()
  },

  subscribe(callback: (stocks: Stock[]) => void) {
    subscribers.add(callback)
    callback(stocks)
    return () => subscribers.delete(callback)
  },

  forceSave() {
    saveToFirestore()
  },
}
