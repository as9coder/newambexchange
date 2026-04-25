export type MarketStatus = 'Open' | 'Closed';

export function getMarketStatus(): MarketStatus {
  const now = new Date();
  const istString = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
  const istDate = new Date(istString);
  const hour = istDate.getHours();
  const minute = istDate.getMinutes();
  const timeVal = hour * 60 + minute;

  // Market open 09:00 IST to 22:00 IST
  const openTime = 9 * 60;
  const closeTime = 22 * 60;

  return timeVal >= openTime && timeVal < closeTime ? 'Open' : 'Closed';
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
