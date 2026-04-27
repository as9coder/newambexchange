import {
  collection,
  doc,
  getDocs,
  addDoc,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  deleteField,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { User, Trade, NewsItem, StockRangeOverride, StockPriceRange, StockIpoSchedule } from '../types'

function formatMarketCapValue(price: number, shares: number): string {
  const mc = price * shares
  if (mc >= 1_000_000_000) return `$${(mc / 1_000_000_000).toFixed(2)}B`
  if (mc >= 1_000_000) return `$${(mc / 1_000_000).toFixed(1)}M`
  return `$${mc.toFixed(0)}`
}

export async function fetchTrades(userId: string): Promise<Trade[]> {
  const q = query(
    collection(db, 'trades'),
    where('userId', '==', userId),
    orderBy('timestamp', 'desc'),
    limit(50)
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      symbol: data.symbol,
      type: data.type,
      quantity: data.quantity,
      price: data.price,
      total: data.total,
      timestamp: data.timestamp,
    }
  })
}

export async function insertTrade(userId: string, trade: Trade) {
  await addDoc(collection(db, 'trades'), {
    userId,
    symbol: trade.symbol,
    type: trade.type,
    quantity: trade.quantity,
    price: trade.price,
    total: trade.total,
    timestamp: trade.timestamp,
    createdAt: serverTimestamp(),
  })
}

export async function updateProfile(userId: string, updates: Partial<User>) {
  await setDoc(doc(db, 'profiles', userId), {
    ...(updates.balance !== undefined && { balance: updates.balance }),
    ...(updates.holdings !== undefined && { holdings: updates.holdings }),
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function fetchNews() {
  const q = query(collection(db, 'news'), orderBy('publishedAt', 'desc'), limit(50))
  const snap = await getDocs(q)
  return snap.docs
    .filter((d) => !d.data().deleted)
    .map((d) => ({
      id: d.id,
      symbol: d.data().symbol || null,
      headline: d.data().headline,
      summary: d.data().summary,
      content: d.data().content || '',
      sentiment: d.data().sentiment,
      source: d.data().source,
      published_at: d.data().publishedAt?.toDate?.().toISOString() || new Date().toISOString(),
      autoDeleteAt: d.data().autoDeleteAt?.toDate?.().toISOString() || null,
      createdBy: d.data().createdBy || '',
    }))
}

export async function fetchStocks() {
  const snap = await getDocs(collection(db, 'stocks'))
  return snap.docs.map((d) => d.data())
}

export async function updateStockPrice(symbol: string, price: number, change: number, changePercent: number, marketCap: string, volume: string, prevDayClose: number, prevDayCloseDate: string | null) {
  await setDoc(doc(db, 'stocks', symbol), {
    currentPrice: price,
    change,
    changePercent,
    marketCap,
    volume,
    prevDayClose,
    prevDayCloseDate,
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function updateStockRangeOverride(symbol: string, override: StockRangeOverride) {
  await setDoc(doc(db, 'stocks', symbol), {
    priceRangeOverride: override,
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function clearStockRangeOverride(symbol: string) {
  await setDoc(doc(db, 'stocks', symbol), {
    priceRangeOverride: deleteField(),
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function updateStockPermanentRange(symbol: string, range: StockPriceRange) {
  await setDoc(doc(db, 'stocks', symbol), {
    priceRange: range,
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function scheduleStockIpo(symbol: string, schedule: StockIpoSchedule) {
  await setDoc(doc(db, 'stocks', symbol), {
    ipoSchedule: schedule,
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function clearStockIpoSchedule(symbol: string) {
  await setDoc(doc(db, 'stocks', symbol), {
    ipoSchedule: deleteField(),
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function activateStockIpo(symbol: string, schedule: StockIpoSchedule) {
  const price = parseFloat(schedule.initialPrice.toFixed(2))
  const range = {
    min: parseFloat(schedule.rangeMin.toFixed(2)),
    max: parseFloat(schedule.rangeMax.toFixed(2)),
  }
  await setDoc(doc(db, 'stocks', symbol), {
    ipoed: true,
    currentPrice: price,
    ipoPrice: price,
    prevDayClose: price,
    prevDayCloseDate: null,
    sharesOutstanding: schedule.sharesOutstanding,
    sharesFloat: schedule.sharesFloat,
    change: 0,
    changePercent: 0,
    marketCap: formatMarketCapValue(price, schedule.sharesOutstanding),
    volume: '0',
    priceRange: range,
    priceRangeOverride: deleteField(),
    ipoSchedule: deleteField(),
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

// Admin functions
export async function fetchAllUsers(): Promise<User[]> {
  const snap = await getDocs(collection(db, 'profiles'))
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      email: data.email || '',
      password: '',
      balance: data.balance ?? 100,
      holdings: (data.holdings as Record<string, number>) || {},
      createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
      isAdmin: data.isAdmin === true,
    }
  })
}

export async function updateUserAdmin(userId: string, updates: Partial<User>) {
  await setDoc(doc(db, 'profiles', userId), {
    ...(updates.balance !== undefined && { balance: updates.balance }),
    ...(updates.holdings !== undefined && { holdings: updates.holdings }),
    ...(updates.isAdmin !== undefined && { isAdmin: updates.isAdmin }),
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function createNews(news: Omit<NewsItem, 'id'>) {
  const docRef = await addDoc(collection(db, 'news'), {
    headline: news.headline,
    summary: news.summary,
    content: news.content,
    symbol: news.symbol,
    sentiment: news.sentiment,
    source: news.source,
    publishedAt: serverTimestamp(),
    autoDeleteAt: news.autoDeleteAt ? new Date(news.autoDeleteAt) : null,
    createdBy: news.createdBy,
    createdAt: serverTimestamp(),
  })
  return docRef.id
}

export async function deleteNews(newsId: string) {
  await setDoc(doc(db, 'news', newsId), { deleted: true, deletedAt: serverTimestamp() }, { merge: true })
}

export async function permanentlyDeleteNews(newsId: string) {
  // In a real app you'd use admin SDK or cloud function. For now we just mark as deleted.
  await setDoc(doc(db, 'news', newsId), { deleted: true, deletedAt: serverTimestamp() }, { merge: true })
}
