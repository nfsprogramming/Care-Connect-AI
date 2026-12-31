// Calendar dates in the user's own timezone. toISOString() is UTC, which is the
// previous day in India between midnight and 05:30.
export function toISODate(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isPast(date: string, time: string, now: Date = new Date()): boolean {
  return new Date(`${date}T${time}`).getTime() <= now.getTime();
}

export function formatDate(date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  return new Date(`${date.slice(0, 10)}T00:00`).toLocaleDateString('en-IN', options);
}
