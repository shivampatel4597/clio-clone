import React, { useState } from 'react';
import { format, isSameDay, isSameMonth, setHours, setMinutes } from 'date-fns';
import { X } from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { getDaysInRange, getViewDateRange, isItemOnDay } from '../../utils/dateUtils';
import type { ExpandedCalendarItem } from '../../types/calendar';
import { EventTile } from './EventTile';

interface MonthViewProps {
  onSelectItem: (item: ExpandedCalendarItem, anchorEl: HTMLElement) => void;
  onCreateFromSlot: (start: Date, end: Date) => void;
}

const MAX_VISIBLE_PILLS = 3;

export const MonthView: React.FC<MonthViewProps> = ({ onSelectItem, onCreateFromSlot }) => {
  const { currentDate, setCurrentDate, setCurrentView, expandedItems } = useCalendar();
  const [overflowDay, setOverflowDay] = useState<{ day: Date; items: ExpandedCalendarItem[] } | null>(
    null
  );

  const { start, end } = getViewDateRange(currentDate, 'month');
  const days = getDaysInRange(start, end);
  const today = new Date();

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-white">
      {/* Weekday Header */}
      <div className="font-display grid grid-cols-7 border-b border-[#dbe5f7] bg-[#f5f8ff] text-center text-[12.5px] font-bold text-slate-600">
        {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(
          (name) => (
            <div key={name} className="border-r border-slate-200 py-2 last:border-r-0">
              {name}
            </div>
          )
        )}
      </div>

      {/* 6-Week Grid */}
      <div className="grid flex-1 grid-cols-7 auto-rows-fr overflow-y-auto">
        {days.map((day) => {
          const inCurrentMonth = isSameMonth(day, currentDate);
          const isToday = isSameDay(day, today);
          const dayItems = expandedItems.filter((item) => isItemOnDay(item, day));
          const visible = dayItems.slice(0, MAX_VISIBLE_PILLS);
          const hiddenCount = Math.max(0, dayItems.length - MAX_VISIBLE_PILLS);

          return (
            <div
              key={day.toISOString()}
              onDoubleClick={() => {
                const s = setMinutes(setHours(day, 10), 0);
                const e = setMinutes(setHours(day, 10), 30);
                onCreateFromSlot(s, e);
              }}
              className={`flex min-h-24 flex-col border-b border-r border-slate-200 p-1.5 transition hover:bg-slate-50/70 ${
                inCurrentMonth ? 'bg-white' : 'bg-slate-50/60'
              }`}
            >
              <div className="mb-1 flex items-center justify-end">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentDate(day);
                    setCurrentView('day');
                  }}
                  title="Open Day view"
                  className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[12.5px] font-bold tabular-nums transition ${
                    isToday
                      ? 'bg-[#0e42b8] text-white'
                      : inCurrentMonth
                        ? 'text-slate-700 hover:bg-slate-200'
                        : 'text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  {format(day, 'd')}
                </button>
              </div>

              <div className="space-y-1">
                {visible.map((item) => (
                  <div key={`${day.toISOString()}-${item.instanceId}`} className="h-5">
                    <EventTile item={item} compact onClick={onSelectItem} />
                  </div>
                ))}
                {hiddenCount > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOverflowDay({ day, items: dayItems });
                    }}
                    className="w-full rounded px-1.5 py-0.5 text-left text-[11px] font-semibold text-sky-700 hover:bg-sky-50"
                  >
                    +{hiddenCount} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Overflow Day Modal/Popover */}
      {overflowDay && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/25 p-4"
          onClick={() => setOverflowDay(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-lg border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
              <span className="text-sm font-semibold text-slate-900">
                {format(overflowDay.day, 'EEEE, MMMM d, yyyy')}
              </span>
              <button
                type="button"
                onClick={() => setOverflowDay(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 space-y-1.5 overflow-y-auto p-3">
              {overflowDay.items.map((item) => (
                <div key={item.instanceId} className="h-6">
                  <EventTile
                    item={item}
                    compact
                    onClick={(clicked, el) => {
                      setOverflowDay(null);
                      onSelectItem(clicked, el);
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
