import {
  addDays,
  addMonths,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isSameYear,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns';
import { TZDate } from '@date-fns/tz';
import type { CalendarViewMode, ExpandedCalendarItem } from '../types/calendar';

export function getViewDateRange(anchorDate: Date, view: CalendarViewMode): { start: Date; end: Date } {
  switch (view) {
    case 'agenda': {
      const start = startOfDay(anchorDate);
      const end = endOfDay(addDays(start, 7));
      return { start, end };
    }
    case 'day': {
      return { start: startOfDay(anchorDate), end: endOfDay(anchorDate) };
    }
    case 'week': {
      const start = startOfWeek(anchorDate, { weekStartsOn: 0 });
      const end = endOfWeek(anchorDate, { weekStartsOn: 0 });
      return { start, end };
    }
    case 'workWeek': {
      const sunday = startOfWeek(anchorDate, { weekStartsOn: 0 });
      const monday = addDays(sunday, 1);
      const friday = endOfDay(addDays(sunday, 5));
      return { start: monday, end: friday };
    }
    case 'month': {
      const mStart = startOfMonth(anchorDate);
      const mEnd = endOfMonth(anchorDate);
      return {
        start: startOfWeek(mStart, { weekStartsOn: 0 }),
        end: endOfWeek(mEnd, { weekStartsOn: 0 }),
      };
    }
  }
}

export function stepDateByView(anchorDate: Date, view: CalendarViewMode, direction: 1 | -1): Date {
  switch (view) {
    case 'agenda':
      return addDays(anchorDate, direction * 7);
    case 'day':
      return addDays(anchorDate, direction);
    case 'week':
    case 'workWeek':
      return addDays(anchorDate, direction * 7);
    case 'month':
      return addMonths(anchorDate, direction);
  }
}

export function formatToolbarDateLabel(anchorDate: Date, view: CalendarViewMode): string {
  const { start, end } = getViewDateRange(anchorDate, view);
  if (view === 'day') {
    return format(anchorDate, 'EEE, MMM d, yyyy');
  }
  if (view === 'month') {
    return format(anchorDate, 'MMM yyyy');
  }
  if (isSameYear(start, end)) {
    if (isSameMonth(start, end)) {
      return `${format(start, 'MMM d')} - ${format(end, 'd, yyyy')}`;
    }
    return `${format(start, 'MMM d')} - ${format(end, 'MMM d, yyyy')}`;
  }
  return `${format(start, 'MMM d, yyyy')} - ${format(end, 'MMM d, yyyy')}`;
}

export function getDaysInRange(start: Date, end: Date): Date[] {
  const days: Date[] = [];
  let cursor = startOfDay(start);
  const limit = startOfDay(end);
  while (cursor <= limit) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function toProfileWallDate(isoUtc: string, profileTimeZone: string, allDay: boolean): Date {
  if (allDay) {
    // All-day events store YYYY-MM-DD semantics; snap cleanly to local wall-clock date
    const ymd = isoUtc.slice(0, 10);
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  try {
    const tzDate = new TZDate(new Date(isoUtc), profileTimeZone);
    return new Date(
      tzDate.getFullYear(),
      tzDate.getMonth(),
      tzDate.getDate(),
      tzDate.getHours(),
      tzDate.getMinutes(),
      tzDate.getSeconds(),
      0
    );
  } catch {
    return new Date(isoUtc);
  }
}

export function fromProfileWallDateToIso(wallDate: Date, profileTimeZone: string, allDay: boolean, isEnd = false): string {
  if (allDay) {
    const ymd = format(wallDate, 'yyyy-MM-dd');
    return isEnd ? `${ymd}T23:59:59.000Z` : `${ymd}T00:00:00.000Z`;
  }
  try {
    const tzDate = new TZDate(
      wallDate.getFullYear(),
      wallDate.getMonth(),
      wallDate.getDate(),
      wallDate.getHours(),
      wallDate.getMinutes(),
      wallDate.getSeconds(),
      profileTimeZone
    );
    return new Date(tzDate.getTime()).toISOString();
  } catch {
    return wallDate.toISOString();
  }
}

export function detectTimezoneMismatch(profileTimeZone: string): {
  mismatched: boolean;
  browserOffsetMinutes: number;
  profileOffsetMinutes: number;
} {
  const now = new Date();
  const browserOffsetMinutes = -now.getTimezoneOffset();
  try {
    const tzNow = new TZDate(now, profileTimeZone);
    const utcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours(), now.getUTCMinutes());
    const tzWallAsUtc = Date.UTC(tzNow.getFullYear(), tzNow.getMonth(), tzNow.getDate(), tzNow.getHours(), tzNow.getMinutes());
    const profileOffsetMinutes = Math.round((tzWallAsUtc - utcMidnight) / 60000);
    return {
      mismatched: Math.abs(browserOffsetMinutes - profileOffsetMinutes) > 1,
      browserOffsetMinutes,
      profileOffsetMinutes,
    };
  } catch {
    return { mismatched: false, browserOffsetMinutes, profileOffsetMinutes: browserOffsetMinutes };
  }
}

export interface PositionedEvent {
  item: ExpandedCalendarItem;
  column: number;
  totalColumns: number;
  topPercent: number;
  heightPercent: number;
}

/**
 * Interval-partitioning layout so concurrent events inside one day/calendar column
 * share horizontal width cleanly without overlapping text.
 */
export function layoutDayTimedEvents(
  items: ExpandedCalendarItem[],
  dayStartHour: number,
  dayEndHour: number
): PositionedEvent[] {
  const totalMinutes = (dayEndHour - dayStartHour) * 60;
  if (totalMinutes <= 0 || items.length === 0) return [];

  const normalized = items
    .map((item) => {
      const startMin = item.start.getHours() * 60 + item.start.getMinutes();
      const rawEndMin = item.end.getHours() * 60 + item.end.getMinutes();
      const endMin = isSameDay(item.start, item.end) ? Math.max(startMin + 15, rawEndMin) : 24 * 60;
      const clampedStart = Math.max(dayStartHour * 60, startMin);
      const clampedEnd = Math.min(dayEndHour * 60, endMin);
      return { item, startMin: clampedStart, endMin: Math.max(clampedStart + 15, clampedEnd) };
    })
    .filter((entry) => entry.endMin > dayStartHour * 60 && entry.startMin < dayEndHour * 60)
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const clusters: typeof normalized[] = [];
  let currentCluster: typeof normalized = [];
  let clusterMaxEnd = -1;

  for (const ev of normalized) {
    if (currentCluster.length === 0 || ev.startMin < clusterMaxEnd) {
      currentCluster.push(ev);
      clusterMaxEnd = Math.max(clusterMaxEnd, ev.endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [ev];
      clusterMaxEnd = ev.endMin;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const result: PositionedEvent[] = [];
  for (const cluster of clusters) {
    const colEndTimes: number[] = [];
    const assigned: { entry: (typeof normalized)[number]; col: number }[] = [];

    for (const entry of cluster) {
      let colIndex = colEndTimes.findIndex((endT) => endT <= entry.startMin);
      if (colIndex === -1) {
        colIndex = colEndTimes.length;
        colEndTimes.push(entry.endMin);
      } else {
        colEndTimes[colIndex] = entry.endMin;
      }
      assigned.push({ entry, col: colIndex });
    }

    const totalCols = Math.max(1, colEndTimes.length);
    for (const { entry, col } of assigned) {
      const topPercent = ((entry.startMin - dayStartHour * 60) / totalMinutes) * 100;
      const heightPercent = Math.max(2.2, ((entry.endMin - entry.startMin) / totalMinutes) * 100);
      result.push({
        item: entry.item,
        column: col,
        totalColumns: totalCols,
        topPercent,
        heightPercent: Math.min(100 - topPercent, heightPercent),
      });
    }
  }

  return result;
}

export function buildMiniCalendarMatrix(monthAnchor: Date): Date[] {
  const first = startOfWeek(startOfMonth(monthAnchor), { weekStartsOn: 0 });
  return Array.from({ length: 42 }, (_, idx) => addDays(first, idx));
}

export function formatSlotTimeLabel(hour: number, minute: number): string {
  const d = new Date(2026, 0, 1, hour, minute, 0);
  return format(d, 'h:mm a');
}

export function buildTimeStepOptions(): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  for (let h = 0; h < 24; h++) {
    for (const m of [0, 30]) {
      const hh = String(h).padStart(2, '0');
      const mm = String(m).padStart(2, '0');
      options.push({
        value: `${hh}:${mm}`,
        label: formatSlotTimeLabel(h, m),
      });
    }
  }
  return options;
}

export function isItemOnDay(item: ExpandedCalendarItem, day: Date): boolean {
  const dStart = startOfDay(day);
  const dEnd = endOfDay(day);
  // Adjust exclusive-like midnight boundary
  const effectiveEnd =
    !item.allDay &&
    item.end > item.start &&
    item.end.getHours() === 0 &&
    item.end.getMinutes() === 0 &&
    item.end.getSeconds() === 0
      ? subDays(endOfDay(item.end), 1)
      : item.end;
  return item.start <= dEnd && effectiveEnd >= dStart;
}
