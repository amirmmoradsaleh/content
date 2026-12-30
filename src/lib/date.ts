export const GREGORIAN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const GREGORIAN_WEEKDAYS = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
] as const;

export interface CalendarCell {
  dateKey: string;
  year: number;
  month: number; // 0-indexed
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

export function getTodayKey(): string {
  const now = new Date();
  return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateKey.split('-').map(Number);
  return {
    year: y || new Date().getFullYear(),
    month: (m || 1) - 1,
    day: d || 1,
  };
}

export function formatGregorianLong(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  const date = new Date(year, month, day);
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function buildMonthGrid(year: number, month: number): CalendarCell[] {
  const todayKey = getTodayKey();
  const firstDayOfMonth = new Date(year, month, 1);
  const startWeekday = firstDayOfMonth.getDay(); // 0 (Sun) .. 6 (Sat)
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells: CalendarCell[] = [];

  // Leading days from previous month
  for (let i = startWeekday - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    const prevDate = new Date(year, month - 1, day);
    const key = toDateKey(prevDate.getFullYear(), prevDate.getMonth(), prevDate.getDate());
    cells.push({
      dateKey: key,
      year: prevDate.getFullYear(),
      month: prevDate.getMonth(),
      day: prevDate.getDate(),
      isCurrentMonth: false,
      isToday: key === todayKey,
    });
  }

  // Days in current month
  for (let day = 1; day <= daysInMonth; day++) {
    const key = toDateKey(year, month, day);
    cells.push({
      dateKey: key,
      year,
      month,
      day,
      isCurrentMonth: true,
      isToday: key === todayKey,
    });
  }

  // Trailing days to complete final week (35 or 42 cells)
  const totalCells = cells.length <= 35 ? 35 : 42;
  const remaining = totalCells - cells.length;
  for (let day = 1; day <= remaining; day++) {
    const nextDate = new Date(year, month + 1, day);
    const key = toDateKey(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate());
    cells.push({
      dateKey: key,
      year: nextDate.getFullYear(),
      month: nextDate.getMonth(),
      day: nextDate.getDate(),
      isCurrentMonth: false,
      isToday: key === todayKey,
    });
  }

  return cells;
}

export function formatFileSize(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
