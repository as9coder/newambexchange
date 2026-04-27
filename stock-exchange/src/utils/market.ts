export type MarketStatus = 'Open' | 'Closed';

const MARKET_OPEN_TIME = 5 * 60;
const MARKET_CLOSE_TIME = 22 * 60;

function getIstDate(now = new Date()): Date {
  const istString = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
  return new Date(istString);
}

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMarketStatus(): MarketStatus {
  const istDate = getIstDate();
  const hour = istDate.getHours();
  const minute = istDate.getMinutes();
  const timeVal = hour * 60 + minute;

  return timeVal >= MARKET_OPEN_TIME && timeVal < MARKET_CLOSE_TIME ? 'Open' : 'Closed';
}

export function getIstTimeString(): string {
  const now = new Date();
  return now.toLocaleTimeString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function getIstDateString(): string {
  const now = new Date();
  return now.toLocaleDateString('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function getLastCompletedMarketDateKey(now = new Date()): string | null {
  const istDate = getIstDate(now);
  const hour = istDate.getHours();
  const minute = istDate.getMinutes();
  const timeVal = hour * 60 + minute;

  if (timeVal >= MARKET_CLOSE_TIME) return formatDateKey(istDate);
  istDate.setDate(istDate.getDate() - 1);
  return formatDateKey(istDate);
}
