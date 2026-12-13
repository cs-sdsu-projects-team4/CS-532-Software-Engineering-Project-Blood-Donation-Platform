export function isExpired(deadline: string | null, now = Date.now()) {
  return deadline !== null && new Date(deadline).getTime() <= now;
}
export function withinBookingWindow(date: Date, deadline: string | null, now = Date.now()) {
  const time = date.getTime();
  return Number.isFinite(time) && time > now && (!deadline || time <= new Date(deadline).getTime());
}
// Hints mirror the web; the backend remains authoritative for all eligibility rules.
export function inCooldown(last: string | null, now = Date.now()) {
  if (!last) return false;
  const end = new Date(last + 'T00:00:00Z');
  end.setUTCDate(end.getUTCDate() + 56);
  return end.getTime() > now;
}
