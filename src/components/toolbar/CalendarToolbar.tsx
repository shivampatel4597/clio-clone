import React, { useEffect, useRef, useState } from 'react';
import { addMonths, format, isSameDay, isSameMonth, subMonths } from 'date-fns';
import {
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Rss,
  Gavel,
  MoreHorizontal,
  Plus,
  Printer,
  RefreshCw,
  Settings,
  Share2,
} from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import type { CalendarViewMode } from '../../types/calendar';
import {
  buildMiniCalendarMatrix,
  formatToolbarDateLabel,
  stepDateByView,
} from '../../utils/dateUtils';
import { generateCalendarEntriesCsv, triggerFileDownload } from '../../utils/icsExport';

export type AdminModalTarget =
  | 'add-calendar'
  | 'calendar-settings'
  | 'calendar-sharing'
  | 'calendar-sync'
  | 'calendar-feeds'
  | 'court-rules';

interface CalendarToolbarProps {
  onNewEvent: () => void;
  onOpenAdmin: (target: AdminModalTarget) => void;
  onOpenPrint: () => void;
}

const VIEW_LABELS: { id: CalendarViewMode; label: string }[] = [
  { id: 'agenda', label: 'Agenda' },
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'workWeek', label: 'Work week' },
  { id: 'month', label: 'Month' },
];

export const CalendarToolbar: React.FC<CalendarToolbarProps> = ({
  onNewEvent,
  onOpenAdmin,
  onOpenPrint,
}) => {
  const { db, currentDate, currentView, setCurrentDate, setCurrentView, pushToast } = useCalendar();
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState<Date>(() => currentDate);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [splitMenuOpen, setSplitMenuOpen] = useState(false);

  const datePickerRef = useRef<HTMLDivElement>(null);
  const viewMenuRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const splitMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPickerMonth(currentDate);
  }, [currentDate]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (datePickerRef.current && !datePickerRef.current.contains(target)) setDatePickerOpen(false);
      if (viewMenuRef.current && !viewMenuRef.current.contains(target)) setViewMenuOpen(false);
      if (moreMenuRef.current && !moreMenuRef.current.contains(target)) setMoreMenuOpen(false);
      if (splitMenuRef.current && !splitMenuRef.current.contains(target)) setSplitMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const activeViewLabel = VIEW_LABELS.find((v) => v.id === currentView)?.label ?? 'Week';
  const matrix = buildMiniCalendarMatrix(pickerMonth);
  const today = new Date();

  const handleExportCsv = () => {
    const calsMap = new Map(db.calendars.map((c) => [c.id, c]));
    const mattersMap = new Map(db.matters.map((m) => [m.id, m]));
    const csv = generateCalendarEntriesCsv(db.entries, calsMap, mattersMap, true);
    triggerFileDownload(`calendar-entries-${format(new Date(), 'yyyy-MM-dd')}.csv`, csv, 'text/csv;charset=utf-8');
    pushToast('success', 'Exported calendar entries to CSV.');
    setMoreMenuOpen(false);
  };

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#dbe5f7] bg-[#f5f8ff] px-4 py-2.5">
      {/* Left navigation: Today, Prev, Next, Date Range Picker */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCurrentDate(new Date())}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          Today
        </button>

        <div className="inline-flex overflow-hidden rounded-md border border-slate-300 bg-white shadow-xs">
          <button
            type="button"
            onClick={() => setCurrentDate(stepDateByView(currentDate, currentView, -1))}
            aria-label="Previous"
            className="border-r border-slate-200 px-2 py-1.5 text-slate-600 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCurrentDate(stepDateByView(currentDate, currentView, 1))}
            aria-label="Next"
            className="px-2 py-1.5 text-slate-600 hover:bg-slate-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Date range selector popup */}
        <div className="relative" ref={datePickerRef}>
          <button
            type="button"
            onClick={() => setDatePickerOpen((o) => !o)}
            className="font-display flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[17px] font-bold tracking-tight text-slate-900 hover:bg-slate-100"
          >
            <span>{formatToolbarDateLabel(currentDate, currentView)}</span>
            <ChevronDown className="h-4 w-4 text-slate-500" />
          </button>

          {datePickerOpen && (
            <div className="absolute left-0 top-full z-40 mt-1.5 w-64 rounded-lg border border-slate-200 bg-white p-3 shadow-xl">
              <div className="mb-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setPickerMonth(subMonths(pickerMonth, 1))}
                  className="rounded p-1 text-slate-500 hover:bg-slate-100"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-semibold text-slate-800">
                  {format(pickerMonth, 'MMMM yyyy')}
                </span>
                <button
                  type="button"
                  onClick={() => setPickerMonth(addMonths(pickerMonth, 1))}
                  className="rounded p-1 text-slate-500 hover:bg-slate-100"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-medium text-slate-400">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                  <div key={d} className="py-1">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
                {matrix.map((d) => {
                  const isCurMonth = isSameMonth(d, pickerMonth);
                  const isSelected = isSameDay(d, currentDate);
                  const isTod = isSameDay(d, today);
                  return (
                    <button
                      key={d.toISOString()}
                      type="button"
                      onClick={() => {
                        setCurrentDate(d);
                        setDatePickerOpen(false);
                      }}
                      className={`rounded py-1 text-xs transition ${
                        isSelected
                          ? 'bg-sky-600 font-semibold text-white'
                          : isTod
                            ? 'bg-sky-100 font-semibold text-sky-800'
                            : isCurMonth
                              ? 'text-slate-700 hover:bg-slate-100'
                              : 'text-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {format(d, 'd')}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 border-t border-slate-100 pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentDate(new Date());
                    setDatePickerOpen(false);
                  }}
                  className="text-xs font-medium text-sky-600 hover:underline"
                >
                  {format(today, 'EEEE, MMMM d, yyyy')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right controls: View Switcher, More dropdown, New Event split button */}
      <div className="flex flex-wrap items-center gap-2">
        {/* View Switcher */}
        <div className="relative" ref={viewMenuRef}>
          <button
            type="button"
            onClick={() => setViewMenuOpen((o) => !o)}
            className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <span>{activeViewLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
          </button>

          {viewMenuOpen && (
            <div className="absolute right-0 top-full z-40 mt-1 w-36 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-lg">
              {VIEW_LABELS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setCurrentView(v.id);
                    setViewMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs ${
                    currentView === v.id
                      ? 'bg-sky-50 font-semibold text-sky-700'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{v.label}</span>
                  {currentView === v.id && <span className="h-1.5 w-1.5 rounded-full bg-sky-600" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* More Menu */}
        <div className="relative" ref={moreMenuRef}>
          <button
            type="button"
            onClick={() => setMoreMenuOpen((o) => !o)}
            className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] font-medium text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <MoreHorizontal className="h-4 w-4 text-slate-500" />
            <span>More</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
          </button>

          {moreMenuOpen && (
            <div className="absolute right-0 top-full z-40 mt-1 w-52 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onOpenAdmin('add-calendar');
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-slate-500" />
                Add new calendar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onOpenAdmin('calendar-settings');
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
              >
                <Settings className="h-3.5 w-3.5 text-slate-500" />
                Calendar settings
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onOpenAdmin('calendar-sharing');
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
              >
                <Share2 className="h-3.5 w-3.5 text-slate-500" />
                Calendar sharing
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onOpenAdmin('calendar-sync');
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                Calendar sync
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onOpenAdmin('calendar-feeds');
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
              >
                <Rss className="h-3.5 w-3.5 text-slate-500" />
                Calendar feeds (.ics)
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                type="button"
                onClick={handleExportCsv}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onOpenPrint();
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5 text-slate-500" />
                Print
              </button>
            </div>
          )}
        </div>

        {/* New Event + More actions Split Button */}
        <div className="relative inline-flex" ref={splitMenuRef}>
        <button
          type="button"
          onClick={onNewEvent}
          className="flex items-center gap-1 rounded-l-lg bg-[#0e42b8] px-3.5 py-1.5 text-[13px] font-semibold text-white shadow-xs transition hover:bg-[#0a3394]"
        >
          <Plus className="h-3.5 w-3.5" />
          New event
        </button>
        <button
          type="button"
          onClick={() => setSplitMenuOpen((o) => !o)}
          aria-label="More actions"
          className="rounded-r-lg border-l border-white/25 bg-[#0e42b8] px-1.5 py-1.5 text-white shadow-xs transition hover:bg-[#0a3394]"
        >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {splitMenuOpen && (
            <div className="absolute right-0 top-full z-40 mt-1 w-48 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setSplitMenuOpen(false);
                  onOpenAdmin('court-rules');
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Gavel className="h-3.5 w-3.5 text-rose-600" />
                New court rule
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
