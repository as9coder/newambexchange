import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Shield,
  Plus,
  Trash2,
  Users,
  Newspaper,
  DollarSign,
  Package,
  Search,
  Clock,
  SlidersHorizontal,
} from 'lucide-react';
import {
  fetchAllUsers,
  createNews,
  deleteNews,
  updateUserAdmin,
  fetchNews,
  updateStockRangeOverride,
  clearStockRangeOverride,
  updateStockPermanentRange,
  scheduleStockIpo,
  clearStockIpoSchedule,
} from '../hooks/useFirestore';
import { stockEngine } from '../data/stocks';
import type { User, NewsItem, Stock, StockIpoSchedule, StockPriceRange, StockRangeOverride } from '../types';

function formatDateTime(timestamp: number) {
  return new Date(timestamp).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getOverrideStatus(override: StockRangeOverride | null | undefined) {
  if (!override) return 'None';
  const now = Date.now();
  if (now < override.startsAt) return `Scheduled ${formatDateTime(override.startsAt)}`;
  if (now <= override.endsAt) return `Active until ${formatDateTime(override.endsAt)}`;
  return `Expired ${formatDateTime(override.endsAt)}`;
}

function getScheduleStatus(schedule: StockIpoSchedule | null | undefined) {
  if (!schedule) return 'Not scheduled';
  const now = Date.now();
  return now < schedule.scheduledAt
    ? `Scheduled ${formatDateTime(schedule.scheduledAt)}`
    : 'Ready to list';
}

export function AdminDashboard() {
  const [users, setUsers] = useState<User[]>([]);
  const [newsList, setNewsList] = useState<NewsItem[]>([]);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'news' | 'ranges'>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [rangeForm, setRangeForm] = useState({
    symbol: '',
    min: '3.50',
    max: '3.80',
    hours: '0',
    minutes: '30',
    seconds: '0',
    startsAt: '',
  });
  const [permanentRangeForm, setPermanentRangeForm] = useState({
    symbol: '',
    min: '2.80',
    max: '4.20',
  });
  const [ipoForm, setIpoForm] = useState({
    symbol: '',
    scheduledAt: '',
    initialPrice: '3.50',
    sharesOutstanding: '100000000',
    sharesFloat: '20000000',
    rangeMin: '2.80',
    rangeMax: '4.20',
  });

  // News form state
  const [newsForm, setNewsForm] = useState({
    headline: '',
    summary: '',
    content: '',
    symbol: '',
    sentiment: 'neutral',
    source: 'NewAmb Exchange',
    autoDeleteAt: '',
  });

  // User edit state
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [editBalance, setEditBalance] = useState('');
  const [editSharesSymbol, setEditSharesSymbol] = useState('');
  const [editSharesQty, setEditSharesQty] = useState('');

  useEffect(() => {
    loadData();
    const unsub = stockEngine.subscribe((s) => setStocks(s));
    return () => { unsub(); };
  }, []);

  async function loadData() {
    try {
      const [u, n] = await Promise.all([fetchAllUsers(), fetchNews()]);
      setUsers(u);
      setNewsList(
        n.map((item) => ({
          id: item.id,
          headline: item.headline,
          summary: item.summary,
          content: item.content,
          symbol: item.symbol,
          sentiment: item.sentiment,
          source: item.source,
          publishedAt: item.published_at,
          autoDeleteAt: item.autoDeleteAt,
          createdBy: item.createdBy,
        }))
      );
    } catch (err) {
      console.error('Admin load error:', err);
    }
  }

  function showMessage(text: string, type: 'success' | 'error' = 'success') {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3000);
  }

  async function handleCreateNews(e: React.FormEvent) {
    e.preventDefault();
    if (!newsForm.headline || !newsForm.content) {
      showMessage('Headline and content are required', 'error');
      return;
    }
    try {
      await createNews({
        headline: newsForm.headline,
        summary: newsForm.summary || newsForm.headline,
        content: newsForm.content,
        symbol: newsForm.symbol || null,
        sentiment: newsForm.sentiment,
        source: newsForm.source,
        publishedAt: new Date().toISOString(),
        autoDeleteAt: newsForm.autoDeleteAt || null,
        createdBy: 'admin',
      });
      showMessage('Article published successfully');
      setNewsForm({ headline: '', summary: '', content: '', symbol: '', sentiment: 'neutral', source: 'NewAmb Exchange', autoDeleteAt: '' });
      loadData();
    } catch (err) {
      showMessage('Failed to publish article', 'error');
    }
  }

  async function handleDeleteNews(id: string) {
    if (!confirm('Delete this article?')) return;
    try {
      await deleteNews(id);
      showMessage('Article deleted');
      loadData();
    } catch (err) {
      showMessage('Failed to delete article', 'error');
    }
  }

  async function handleUpdateBalance(userId: string) {
    const balance = parseFloat(editBalance);
    if (isNaN(balance) || balance < 0) {
      showMessage('Invalid balance', 'error');
      return;
    }
    try {
      await updateUserAdmin(userId, { balance });
      showMessage('Balance updated');
      setEditingUser(null);
      loadData();
    } catch (err) {
      showMessage('Failed to update balance', 'error');
    }
  }

  async function handleGiveShares(userId: string) {
    const qty = parseInt(editSharesQty);
    if (isNaN(qty) || qty < 1 || !editSharesSymbol) {
      showMessage('Invalid shares input', 'error');
      return;
    }
    const user = users.find((u) => u.id === userId);
    if (!user) return;
    const newHoldings = { ...user.holdings, [editSharesSymbol]: (user.holdings[editSharesSymbol] || 0) + qty };
    try {
      await updateUserAdmin(userId, { holdings: newHoldings });
      showMessage(`Gave ${qty} ${editSharesSymbol} shares`);
      setEditSharesSymbol('');
      setEditSharesQty('');
      loadData();
    } catch (err) {
      showMessage('Failed to give shares', 'error');
    }
  }

  async function handleSetRangeOverride(e: React.FormEvent) {
    e.preventDefault();
    const min = parseFloat(rangeForm.min);
    const max = parseFloat(rangeForm.max);
    const hours = parseInt(rangeForm.hours) || 0;
    const minutes = parseInt(rangeForm.minutes) || 0;
    const seconds = parseInt(rangeForm.seconds) || 0;
    const durationMs = ((hours * 60 * 60) + (minutes * 60) + seconds) * 1000;
    const startsAt = rangeForm.startsAt ? new Date(rangeForm.startsAt).getTime() : Date.now();

    if (!rangeForm.symbol) {
      showMessage('Select a stock first', 'error');
      return;
    }
    if (isNaN(min) || isNaN(max) || min <= 0 || max <= 0 || min >= max) {
      showMessage('Enter a valid min and max range', 'error');
      return;
    }
    if (!durationMs || durationMs < 1000) {
      showMessage('Duration must be at least 1 second', 'error');
      return;
    }
    if (Number.isNaN(startsAt)) {
      showMessage('Schedule start time is invalid', 'error');
      return;
    }

    const override: StockRangeOverride = {
      min: parseFloat(min.toFixed(2)),
      max: parseFloat(max.toFixed(2)),
      startsAt,
      endsAt: startsAt + durationMs,
    };

    try {
      await updateStockRangeOverride(rangeForm.symbol, override);
      stockEngine.setRangeOverride(rangeForm.symbol, override);
      showMessage(`Range set for ${rangeForm.symbol}`);
    } catch (err) {
      showMessage('Failed to set stock range', 'error');
    }
  }

  async function handleClearRangeOverride(symbol: string) {
    try {
      await clearStockRangeOverride(symbol);
      stockEngine.clearRangeOverride(symbol);
      showMessage(`Range cleared for ${symbol}`);
    } catch (err) {
      showMessage('Failed to clear stock range', 'error');
    }
  }

  async function handleSetPermanentRange(e: React.FormEvent) {
    e.preventDefault();
    const min = parseFloat(permanentRangeForm.min);
    const max = parseFloat(permanentRangeForm.max);

    if (!permanentRangeForm.symbol) {
      showMessage('Select a stock first', 'error');
      return;
    }
    if (isNaN(min) || isNaN(max) || min <= 0 || max <= 0 || min >= max) {
      showMessage('Enter a valid permanent range', 'error');
      return;
    }

    const range: StockPriceRange = {
      min: parseFloat(min.toFixed(2)),
      max: parseFloat(max.toFixed(2)),
    };

    try {
      await updateStockPermanentRange(permanentRangeForm.symbol, range);
      stockEngine.setPermanentRange(permanentRangeForm.symbol, range);
      showMessage(`Permanent range updated for ${permanentRangeForm.symbol}`);
    } catch (err) {
      showMessage('Failed to update permanent range', 'error');
    }
  }

  async function handleScheduleIpo(e: React.FormEvent) {
    e.preventDefault();
    const scheduledAt = ipoForm.scheduledAt ? new Date(ipoForm.scheduledAt).getTime() : NaN;
    const initialPrice = parseFloat(ipoForm.initialPrice);
    const sharesOutstanding = parseInt(ipoForm.sharesOutstanding);
    const sharesFloat = parseInt(ipoForm.sharesFloat);
    const rangeMin = parseFloat(ipoForm.rangeMin);
    const rangeMax = parseFloat(ipoForm.rangeMax);

    if (!ipoForm.symbol) {
      showMessage('Select a pre-IPO stock first', 'error');
      return;
    }
    if (Number.isNaN(scheduledAt)) {
      showMessage('Schedule date/time is required', 'error');
      return;
    }
    if (isNaN(initialPrice) || initialPrice <= 0) {
      showMessage('Enter a valid initial price', 'error');
      return;
    }
    if (isNaN(sharesOutstanding) || sharesOutstanding <= 0 || isNaN(sharesFloat) || sharesFloat <= 0) {
      showMessage('Enter valid share counts', 'error');
      return;
    }
    if (sharesFloat > sharesOutstanding) {
      showMessage('Float cannot exceed shares outstanding', 'error');
      return;
    }
    if (isNaN(rangeMin) || isNaN(rangeMax) || rangeMin <= 0 || rangeMax <= 0 || rangeMin >= rangeMax) {
      showMessage('Enter a valid IPO range', 'error');
      return;
    }

    const schedule: StockIpoSchedule = {
      scheduledAt,
      initialPrice: parseFloat(initialPrice.toFixed(2)),
      sharesOutstanding,
      sharesFloat,
      rangeMin: parseFloat(rangeMin.toFixed(2)),
      rangeMax: parseFloat(rangeMax.toFixed(2)),
    };

    try {
      await scheduleStockIpo(ipoForm.symbol, schedule);
      stockEngine.setIpoSchedule(ipoForm.symbol, schedule);
      showMessage(`IPO scheduled for ${ipoForm.symbol}`);
    } catch (err) {
      showMessage('Failed to schedule IPO', 'error');
    }
  }

  async function handleClearIpoSchedule(symbol: string) {
    try {
      await clearStockIpoSchedule(symbol);
      stockEngine.clearIpoSchedule(symbol);
      showMessage(`IPO schedule cleared for ${symbol}`);
    } catch (err) {
      showMessage('Failed to clear IPO schedule', 'error');
    }
  }

  const filteredUsers = users.filter((u) =>
    u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const ipoedStocks = stocks.filter((s) => s.ipoed);
  const preIpoStocks = stocks.filter((s) => !s.ipoed);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Shield className="w-6 h-6 text-foreground" />
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
      </div>

      {message && (
        <motion.div
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className={`px-4 py-3 rounded-xl text-sm font-medium ${
            message.type === 'success' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
          }`}
        >
          {message.text}
        </motion.div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 p-1 bg-secondary rounded-xl w-fit">
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'users' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="w-4 h-4" />
          Users
        </button>
        <button
          onClick={() => setActiveTab('news')}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'news' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Newspaper className="w-4 h-4" />
          News
        </button>
        <button
          onClick={() => setActiveTab('ranges')}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'ranges' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          Stock Controls
        </button>
      </div>

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search users by email or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-secondary/50">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Email</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Balance</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Holdings</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="border-b border-border last:border-0 hover:bg-secondary/30">
                      <td className="px-4 py-3">
                        <div className="font-medium">{user.email}</div>
                        <div className="text-xs text-muted-foreground font-mono">{user.id.slice(0, 12)}...</div>
                      </td>
                      <td className="px-4 py-3 tabular-nums font-semibold">${user.balance.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        {Object.keys(user.holdings).length === 0 ? (
                          <span className="text-muted-foreground text-xs">None</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(user.holdings).map(([sym, qty]) => (
                              <span key={sym} className="px-2 py-0.5 rounded-md bg-secondary text-xs font-medium">
                                {sym}: {qty}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editingUser === user.id ? (
                          <div className="space-y-2 min-w-[280px]">
                            <div className="flex items-center gap-2">
                              <DollarSign className="w-3.5 h-3.5 text-muted-foreground" />
                              <input
                                type="number"
                                value={editBalance}
                                onChange={(e) => setEditBalance(e.target.value)}
                                placeholder="New balance"
                                className="flex-1 px-2 py-1 rounded-md border border-border bg-background text-xs"
                              />
                              <button
                                onClick={() => handleUpdateBalance(user.id)}
                                className="px-2 py-1 rounded-md bg-success text-white text-xs font-medium"
                              >
                                Set
                              </button>
                            </div>
                            <div className="flex items-center gap-2">
                              <Package className="w-3.5 h-3.5 text-muted-foreground" />
                              <select
                                value={editSharesSymbol}
                                onChange={(e) => setEditSharesSymbol(e.target.value)}
                                className="px-2 py-1 rounded-md border border-border bg-background text-xs"
                              >
                                <option value="">Select stock</option>
                                {ipoedStocks.map((s) => (
                                  <option key={s.symbol} value={s.symbol}>{s.name} (${s.symbol})</option>
                                ))}
                              </select>
                              <input
                                type="number"
                                value={editSharesQty}
                                onChange={(e) => setEditSharesQty(e.target.value)}
                                placeholder="Qty"
                                className="w-16 px-2 py-1 rounded-md border border-border bg-background text-xs"
                              />
                              <button
                                onClick={() => handleGiveShares(user.id)}
                                className="px-2 py-1 rounded-md bg-primary text-primary-foreground text-xs font-medium"
                              >
                                Give
                              </button>
                            </div>
                            <button
                              onClick={() => setEditingUser(null)}
                              className="text-xs text-muted-foreground hover:text-foreground"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setEditingUser(user.id);
                              setEditBalance(user.balance.toString());
                            }}
                            className="px-3 py-1.5 rounded-lg bg-secondary text-xs font-medium hover:bg-secondary/80 transition-colors"
                          >
                            Manage
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredUsers.length === 0 && (
              <div className="text-center py-10 text-muted-foreground text-sm">No users found</div>
            )}
          </div>
        </div>
      )}

      {/* News Tab */}
      {activeTab === 'news' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create News Form */}
          <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4">
            <h3 className="font-semibold flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Publish Article
            </h3>
            <form onSubmit={handleCreateNews} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Headline</label>
                <input
                  type="text"
                  value={newsForm.headline}
                  onChange={(e) => setNewsForm({ ...newsForm, headline: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="e.g. Coalie Industries Reports Record Q3 Earnings"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Summary (preview)</label>
                <input
                  type="text"
                  value={newsForm.summary}
                  onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Short preview text..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Full Article</label>
                <textarea
                  value={newsForm.content}
                  onChange={(e) => setNewsForm({ ...newsForm, content: e.target.value })}
                  rows={6}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  placeholder="Write the full article here..."
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Related Symbol</label>
                  <select
                    value={newsForm.symbol}
                    onChange={(e) => setNewsForm({ ...newsForm, symbol: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">None</option>
                    {stocks.map((s) => (
                      <option key={s.symbol} value={s.symbol}>${s.symbol}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Sentiment</label>
                  <select
                    value={newsForm.sentiment}
                    onChange={(e) => setNewsForm({ ...newsForm, sentiment: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="positive">Positive</option>
                    <option value="neutral">Neutral</option>
                    <option value="negative">Negative</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Source</label>
                <input
                  type="text"
                  value={newsForm.source}
                  onChange={(e) => setNewsForm({ ...newsForm, source: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Auto-delete at (optional)
                </label>
                <input
                  type="datetime-local"
                  value={newsForm.autoDeleteAt}
                  onChange={(e) => setNewsForm({ ...newsForm, autoDeleteAt: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-foreground text-background font-medium text-sm hover:bg-foreground/90 transition-colors"
              >
                Publish Article
              </button>
            </form>
          </div>

          {/* News List */}
          <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4">
            <h3 className="font-semibold flex items-center gap-2">
              <Newspaper className="w-4 h-4" />
              Published Articles ({newsList.length})
            </h3>
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {newsList.map((news) => (
                <div key={news.id} className="p-3 rounded-xl border border-border bg-secondary/30 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{news.headline}</p>
                      <p className="text-xs text-muted-foreground line-clamp-2">{news.summary}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteNews(news.id)}
                      className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {news.symbol && <span className="px-1.5 py-0.5 rounded bg-secondary font-medium">${news.symbol}</span>}
                    <span className="capitalize">{news.sentiment}</span>
                    <span>·</span>
                    <span>{news.source}</span>
                    {news.autoDeleteAt && (
                      <>
                        <span>·</span>
                        <span className="flex items-center gap-0.5 text-destructive">
                          <Clock className="w-3 h-3" />
                          Deletes {new Date(news.autoDeleteAt).toLocaleString()}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {newsList.length === 0 && (
                <div className="text-center py-10 text-muted-foreground text-sm">No articles published yet</div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'ranges' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4">
              <h3 className="font-semibold flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4" />
                Temporary Price Range
              </h3>
              <form onSubmit={handleSetRangeOverride} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Stock</label>
                  <select
                    value={rangeForm.symbol}
                    onChange={(e) => setRangeForm({ ...rangeForm, symbol: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Select stock</option>
                    {ipoedStocks.map((stock) => (
                      <option key={stock.symbol} value={stock.symbol}>
                        {stock.name} (${stock.symbol}) — ${stock.price.toFixed(2)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Min price</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={rangeForm.min}
                      onChange={(e) => setRangeForm({ ...rangeForm, min: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Max price</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={rangeForm.max}
                      onChange={(e) => setRangeForm({ ...rangeForm, max: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Duration</label>
                  <div className="grid grid-cols-3 gap-3">
                    <input
                      type="number"
                      min="0"
                      value={rangeForm.hours}
                      onChange={(e) => setRangeForm({ ...rangeForm, hours: e.target.value })}
                      placeholder="Hours"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <input
                      type="number"
                      min="0"
                      value={rangeForm.minutes}
                      onChange={(e) => setRangeForm({ ...rangeForm, minutes: e.target.value })}
                      placeholder="Minutes"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <input
                      type="number"
                      min="0"
                      value={rangeForm.seconds}
                      onChange={(e) => setRangeForm({ ...rangeForm, seconds: e.target.value })}
                      placeholder="Seconds"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Schedule start (optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={rangeForm.startsAt}
                    onChange={(e) => setRangeForm({ ...rangeForm, startsAt: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">Uses your device timezone. Leave blank to start immediately.</p>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-foreground text-background font-medium text-sm hover:bg-foreground/90 transition-colors"
                >
                  Save Temporary Range
                </button>
              </form>
            </div>

            <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Package className="w-4 h-4" />
                Permanent Price Range
              </h3>
              <form onSubmit={handleSetPermanentRange} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Stock</label>
                  <select
                    value={permanentRangeForm.symbol}
                    onChange={(e) => {
                      const selected = stocks.find((stock) => stock.symbol === e.target.value);
                      const currentRange = selected?.priceRange || { min: 2.8, max: 4.2 };
                      setPermanentRangeForm({
                        symbol: e.target.value,
                        min: currentRange.min.toFixed(2),
                        max: currentRange.max.toFixed(2),
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Select stock</option>
                    {stocks.map((stock) => (
                      <option key={stock.symbol} value={stock.symbol}>
                        {stock.name} (${stock.symbol})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Min price</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={permanentRangeForm.min}
                      onChange={(e) => setPermanentRangeForm({ ...permanentRangeForm, min: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Max price</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={permanentRangeForm.max}
                      onChange={(e) => setPermanentRangeForm({ ...permanentRangeForm, max: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-foreground text-background font-medium text-sm hover:bg-foreground/90 transition-colors"
                >
                  Save Permanent Range
                </button>
              </form>
            </div>

            <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Schedule IPO
              </h3>
              <form onSubmit={handleScheduleIpo} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Pre-IPO Stock</label>
                  <select
                    value={ipoForm.symbol}
                    onChange={(e) => {
                      const selected = preIpoStocks.find((stock) => stock.symbol === e.target.value);
                      setIpoForm({
                        symbol: e.target.value,
                        scheduledAt: ipoForm.scheduledAt,
                        initialPrice: selected?.ipoSchedule?.initialPrice?.toFixed(2) || selected?.ipoPrice?.toFixed(2) || ipoForm.initialPrice,
                        sharesOutstanding: String(selected?.ipoSchedule?.sharesOutstanding || selected?.sharesOutstanding || ipoForm.sharesOutstanding),
                        sharesFloat: String(selected?.ipoSchedule?.sharesFloat || selected?.sharesFloat || ipoForm.sharesFloat),
                        rangeMin: selected?.ipoSchedule?.rangeMin?.toFixed(2) || selected?.priceRange?.min?.toFixed(2) || ipoForm.rangeMin,
                        rangeMax: selected?.ipoSchedule?.rangeMax?.toFixed(2) || selected?.priceRange?.max?.toFixed(2) || ipoForm.rangeMax,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Select stock</option>
                    {preIpoStocks.map((stock) => (
                      <option key={stock.symbol} value={stock.symbol}>
                        {stock.name} (${stock.symbol})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Listing date/time</label>
                  <input
                    type="datetime-local"
                    value={ipoForm.scheduledAt}
                    onChange={(e) => setIpoForm({ ...ipoForm, scheduledAt: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">Uses your device timezone.</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Initial price</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={ipoForm.initialPrice}
                      onChange={(e) => setIpoForm({ ...ipoForm, initialPrice: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Shares float</label>
                    <input
                      type="number"
                      min="1"
                      value={ipoForm.sharesFloat}
                      onChange={(e) => setIpoForm({ ...ipoForm, sharesFloat: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Shares outstanding</label>
                  <input
                    type="number"
                    min="1"
                    value={ipoForm.sharesOutstanding}
                    onChange={(e) => setIpoForm({ ...ipoForm, sharesOutstanding: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Range min</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={ipoForm.rangeMin}
                      onChange={(e) => setIpoForm({ ...ipoForm, rangeMin: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Range max</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={ipoForm.rangeMax}
                      onChange={(e) => setIpoForm({ ...ipoForm, rangeMax: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-foreground text-background font-medium text-sm hover:bg-foreground/90 transition-colors"
                >
                  Schedule IPO
                </button>
              </form>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Package className="w-4 h-4" />
                Active Stock Ranges
              </h3>
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {ipoedStocks.map((stock) => {
                  const permanentRange = stock.priceRange || { min: 2.8, max: 4.2 };
                  return (
                    <div key={stock.symbol} className="p-3 rounded-xl border border-border bg-secondary/30 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">{stock.name} (${stock.symbol})</p>
                          <p className="text-xs text-muted-foreground">Current ${stock.price.toFixed(2)}</p>
                        </div>
                        {stock.priceRangeOverride && (
                          <button
                            onClick={() => handleClearRangeOverride(stock.symbol)}
                            className="px-2 py-1 rounded-md bg-destructive/10 text-destructive text-xs font-medium hover:bg-destructive/20 transition-colors"
                          >
                            Clear Temp
                          </button>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground space-y-1">
                        <p>Permanent ${permanentRange.min.toFixed(2)} – ${permanentRange.max.toFixed(2)}</p>
                        {stock.priceRangeOverride ? (
                          <>
                            <p>Temporary ${stock.priceRangeOverride.min.toFixed(2)} – ${stock.priceRangeOverride.max.toFixed(2)}</p>
                            <p>{getOverrideStatus(stock.priceRangeOverride)}</p>
                          </>
                        ) : (
                          <p>No temporary override</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Clock className="w-4 h-4" />
                IPO Queue
              </h3>
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {preIpoStocks.map((stock) => (
                  <div key={stock.symbol} className="p-3 rounded-xl border border-border bg-secondary/30 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">{stock.name} (${stock.symbol})</p>
                        <p className="text-xs text-muted-foreground">{getScheduleStatus(stock.ipoSchedule)}</p>
                      </div>
                      {stock.ipoSchedule && (
                        <button
                          onClick={() => handleClearIpoSchedule(stock.symbol)}
                          className="px-2 py-1 rounded-md bg-destructive/10 text-destructive text-xs font-medium hover:bg-destructive/20 transition-colors"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    {stock.ipoSchedule ? (
                      <div className="text-xs text-muted-foreground space-y-1">
                        <p>Initial ${stock.ipoSchedule.initialPrice.toFixed(2)}</p>
                        <p>Range ${stock.ipoSchedule.rangeMin.toFixed(2)} – ${stock.ipoSchedule.rangeMax.toFixed(2)}</p>
                        <p>Float {stock.ipoSchedule.sharesFloat.toLocaleString()} / {stock.ipoSchedule.sharesOutstanding.toLocaleString()}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">No IPO scheduled</p>
                    )}
                  </div>
                ))}
                {preIpoStocks.length === 0 && (
                  <div className="text-center py-10 text-muted-foreground text-sm">No pre-IPO stocks</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
