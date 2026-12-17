import React, { useEffect, useState } from 'react';
import { addMonths, format, isSameDay, isSameMonth, subMonths } from 'date-fns';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lock,
  Settings,
} from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { CLIO_COLOR_SWATCHES } from '../../constants/colors';
import { buildMiniCalendarMatrix } from '../../utils/dateUtils';
import type { CalendarModel } from '../../types/calendar';

interface CalendarSidebarProps {
  onEditCalendar: (calendarId: string) => void;
  onManageEventTypes: () => void;
}

export const CalendarSidebar: React.FC<CalendarSidebarProps> = ({
  onEditCalendar,
  onManageEventTypes,
}) => {
  const {
    db,
    sortedCalendars,
    currentDate,
    setCurrentDate,
    selectedEventTypeIds,
    toggleEventTypeFilter,
    updateCalendar,
    toggleAllCalendars,
  } = useCalendar();

  const [miniMonth, setMiniMonth] = useState<Date>(currentDate);
  const [myCalsExpanded, setMyCalsExpanded] = useState(true);
  const [otherCalsExpanded, setOtherCalsExpanded] = useState(true);
  const [eventTypesExpanded, setEventTypesExpanded] = useState(true);
  const [activeCalMenuId, setActiveCalMenuId] = useState<string | null>(null);

  useEffect(() => {
    setMiniMonth(currentDate);
  }, [currentDate]);

  useEffect(() => {
    const close = () => setActiveCalMenuId(null);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const myCalendars = sortedCalendars.filter(
    (c) => c.ownerId === db.currentUserId || c.type === 'AccountCalendar' || c.isVirtualTaskCalendar
  );
  const otherCalendars = sortedCalendars.filter(
    (c) => c.ownerId !== db.currentUserId && c.type !== 'AccountCalendar' && !c.isVirtualTaskCalendar
  );

  const anyVisible = db.calendars.some((c) => c.visible);
  const matrix = buildMiniCalendarMatrix(miniMonth);
  const today = new Date();

  const renderCalendarRow = (cal: CalendarModel) => {
    const menuOpen = activeCalMenuId === cal.id;
    return (
      <div
        key={cal.id}
        className="group relative flex items-center justify-between rounded px-1.5 py-1 hover:bg-slate-100"
      >
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
          <button
            type="button"
            onClick={() => updateCalendar({ ...cal, visible: !cal.visible })}
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded border transition"
            style={{
              backgroundColor: cal.visible ? cal.color : 'transparent',
              borderColor: cal.color,
            }}
            aria-label={`Toggle ${cal.name}`}
          >
            {cal.visible && <Check className="h-3 w-3 text-white drop-shadow-xs" strokeWidth={3} />}
          </button>
          <span className="truncate text-[13px] font-medium text-slate-700">{cal.name}</span>
          {cal.permission === 'limited_viewer' && (
            <span title="Free/Busy view only">
              <Lock className="h-3 w-3 shrink-0 text-slate-400" />
            </span>
          )}
        </label>

        <button
          type="button"
          onMouseDown={(e) => {
            e.stopPropagation();
            setActiveCalMenuId(menuOpen ? null : cal.id);
          }}
          className="rounded p-0.5 text-slate-400 opacity-0 transition hover:bg-slate-200 hover:text-slate-700 group-hover:opacity-100"
          aria-label={`Options for ${cal.name}`}
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>

        {menuOpen && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="absolute right-0 top-full z-50 mt-1 w-48 rounded-lg border border-slate-200 bg-white p-2.5 shadow-xl"
          >
            {!cal.isVirtualTaskCalendar && (
              <button
                type="button"
                onClick={() => {
                  setActiveCalMenuId(null);
                  onEditCalendar(cal.id);
                }}
                className="mb-2 flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <Settings className="h-3.5 w-3.5 text-slate-500" />
                Edit calendar
              </button>
            )}
            <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Calendar color
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {CLIO_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    updateCalendar({ ...cal, color: hex });
                    setActiveCalMenuId(null);
                  }}
                  className={`flex h-6 w-6 items-center justify-center rounded transition hover:scale-110 ${
                    cal.color.toUpperCase() === hex.toUpperCase() ? 'ring-2 ring-slate-900 ring-offset-1' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Select color ${hex}`}
                >
                  {cal.color.toUpperCase() === hex.toUpperCase() && (
                    <Check className="h-3 w-3 text-white drop-shadow" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="no-print flex w-64 shrink-0 flex-col overflow-y-auto border-l border-[#dbe5f7] bg-[#f8faff] p-3">
      {/* Mini-Calendar */}
      <div className="mb-4 rounded-xl border border-[#dbe5f7] bg-white p-2.5 shadow-2xs">
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMiniMonth(subMonths(miniMonth, 1))}
            className="rounded p-1 text-slate-500 hover:bg-slate-200/70"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="font-display text-[13.5px] font-bold text-slate-800">
            {format(miniMonth, 'MMM yyyy')}
          </span>
          <button
            type="button"
            onClick={() => setMiniMonth(addMonths(miniMonth, 1))}
            className="rounded p-1 text-slate-500 hover:bg-slate-200/70"
            aria-label="Next month"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-7 text-center text-[10px] font-semibold text-slate-400">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
            <div key={day} className="py-0.5">{day}</div>
          ))}
        </div>

        <div className="mt-0.5 grid grid-cols-7 gap-0.5 text-center">
          {matrix.map((d) => {
            const isSelected = isSameDay(d, currentDate);
            const isToday = isSameDay(d, today);
            const inMonth = isSameMonth(d, miniMonth);
            return (
              <button
                key={d.toISOString()}
                type="button"
                onClick={() => setCurrentDate(d)}
                className={`rounded py-1 text-[11.5px] font-medium tabular-nums transition ${
                  isSelected
                    ? 'bg-[#0e42b8] font-semibold text-white'
                    : isToday
                      ? 'bg-[#d1fae5] font-semibold text-[#047857]'
                      : inMonth
                        ? 'text-slate-700 hover:bg-slate-200/70'
                        : 'text-slate-300 hover:bg-slate-100'
                }`}
              >
                {format(d, 'd')}
              </button>
            );
          })}
        </div>
      </div>

      {/* My Calendars */}
      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMyCalsExpanded((v) => !v)}
            className="font-display flex items-center gap-1 text-[13px] font-bold text-slate-800"
          >
            {myCalsExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
            )}
            <span>My calendars</span>
          </button>
          <button
            type="button"
            onClick={() => toggleAllCalendars(!anyVisible)}
            className="text-[12px] font-semibold text-[#0e42b8] hover:underline"
          >
            {anyVisible ? 'Deselect all' : 'Select all'}
          </button>
        </div>
        {myCalsExpanded && <div className="space-y-0.5 pl-1">{myCalendars.map(renderCalendarRow)}</div>}
      </div>

      {/* Other Calendars */}
      <div className="mb-3 border-t border-slate-100 pt-2.5">
        <button
          type="button"
          onClick={() => setOtherCalsExpanded((v) => !v)}
          className="font-display mb-1 flex items-center gap-1 text-[13px] font-bold text-slate-800"
        >
          {otherCalsExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
          )}
          <span>Other calendars</span>
        </button>
        {otherCalsExpanded && (
          <div className="space-y-0.5 pl-1">
            {otherCalendars.length === 0 ? (
              <p className="px-2 py-1 text-[11px] text-slate-400">No shared calendars</p>
            ) : (
              otherCalendars.map(renderCalendarRow)
            )}
          </div>
        )}
      </div>

      {/* Event Types Filter */}
      <div className="border-t border-slate-100 pt-2.5">
        <div className="mb-1 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setEventTypesExpanded((v) => !v)}
            className="font-display flex items-center gap-1 text-[13px] font-bold text-slate-800"
          >
            {eventTypesExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
            )}
            <span>Event types</span>
          </button>
          <button
            type="button"
            onClick={onManageEventTypes}
            className="text-[12px] font-semibold text-[#0e42b8] hover:underline"
          >
            Manage
          </button>
        </div>

        {eventTypesExpanded && (
          <div className="space-y-1 pl-1">
            <label className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[13px] font-medium text-slate-700 hover:bg-slate-100">
              <input
                type="checkbox"
                checked={selectedEventTypeIds.includes('none')}
                onChange={() => toggleEventTypeFilter('none')}
                className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
              />
              <span className="h-2.5 w-2.5 rounded-full border border-slate-300 bg-white" />
              <span className="truncate">No Event Type</span>
            </label>

            {db.eventTypes.map((et) => (
              <label
                key={et.id}
                className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[13px] font-medium text-slate-700 hover:bg-slate-100"
              >
                <input
                  type="checkbox"
                  checked={selectedEventTypeIds.includes(et.id)}
                  onChange={() => toggleEventTypeFilter(et.id)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                />
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: et.color }}
                />
                <span className="truncate">{et.name}</span>
              </label>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
