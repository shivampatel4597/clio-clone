import React, { useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  Clock,
  Play,
  Plus,
  RotateCcw,
  Search,
  Square,
  X,
} from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { detectTimezoneMismatch } from '../../utils/dateUtils';
import type { ExpandedCalendarItem } from '../../types/calendar';

interface TopHeaderProps {
  onNewEvent: () => void;
  onSelectSearchItem: (item: ExpandedCalendarItem) => void;
  onOpenSettings: () => void;
  onOpenTasksView: () => void;
  onOpenTimeView: () => void;
}

const TZ_DISMISS_KEY = 'calendarTimezoneWarningDismissed';

export const TopHeader: React.FC<TopHeaderProps> = ({
  onNewEvent,
  onSelectSearchItem,
  onOpenSettings,
  onOpenTasksView,
  onOpenTimeView,
}) => {
  const { db, todayAgendaItems, setCurrentDate, setCurrentView, resetDemoData, pushToast } =
    useCalendar();
  const [agendaOpen, setAgendaOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);

  const [tzDismissed, setTzDismissed] = useState<boolean>(() => {
    try {
      const raw = window.localStorage.getItem(TZ_DISMISS_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as { dismissedAt: number; timezone: string };
      const fourteenDays = 14 * 24 * 60 * 60 * 1000;
      return parsed.timezone === db.settings.userTimeZone && Date.now() - parsed.dismissedAt < fourteenDays;
    } catch {
      return false;
    }
  });

  const searchInputRef = useRef<HTMLInputElement>(null);
  const agendaRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const currentUser = db.users.find((u) => u.id === db.currentUserId) ?? db.users[0];
  const tzMismatch = useMemo(
    () => detectTimezoneMismatch(db.settings.userTimeZone),
    [db.settings.userTimeZone]
  );

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (agendaRef.current && !agendaRef.current.contains(e.target as Node)) setAgendaOpen(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return db.entries
      .filter(
        (e) =>
          e.summary.toLowerCase().includes(q) ||
          e.location.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q)
      )
      .slice(0, 6)
      .map((e) => {
        const cal = db.calendars.find((c) => c.id === e.calendarId);
        return {
          instanceId: `${e.calendarId}|${e.id}`,
          sourceId: e.id,
          sourceKind: 'calendar-entry' as const,
          calendarId: e.calendarId,
          calendarColor: cal?.color ?? '#367B9C',
          calendarName: cal?.name ?? 'Calendar',
          title: e.summary,
          start: new Date(e.startAt),
          end: new Date(e.endAt),
          allDay: e.allDay,
          isRecurring: Boolean(e.recurrenceRule),
          recurrenceRule: e.recurrenceRule,
          permission: cal?.permission ?? 'owner',
          visibility: e.visibility,
          isReadOnly: false,
          isBusyRedacted: false,
          courtRule: e.courtRule,
          entryRef: e,
        };
      });
  }, [db.calendars, db.entries, searchQuery]);

  const dismissTzBanner = () => {
    setTzDismissed(true);
    window.localStorage.setItem(
      TZ_DISMISS_KEY,
      JSON.stringify({ dismissedAt: Date.now(), timezone: db.settings.userTimeZone })
    );
  };

  const formatTimer = (secs: number) => {
    const h = String(Math.floor(secs / 3600)).padStart(2, '0');
    const m = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  return (
    <header className="no-print shrink-0 border-b border-[#163269] bg-[#07193d] text-white">
      <div className="flex h-14 items-center justify-between px-3.5">
        {/* Left: LegalHub Systems Brand + Search */}
        <div className="flex items-center gap-3">
          <div className="flex w-52 items-center gap-2.5 pl-0.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#10b981] to-[#1550db] text-xs font-extrabold tracking-tight text-white shadow-sm">
              LH
            </div>
            <div className="leading-tight">
              <div className="font-display whitespace-nowrap text-[15px] font-bold tracking-tight text-white">
                LegalHub Systems
              </div>
              <div className="text-[11px] font-medium text-sky-200/85">Practice Management</div>
            </div>
          </div>

          <div className="relative hidden md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-blue-200/75" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search LegalHub Systems (Ctrl+K)"
              className="w-80 rounded-lg border border-[#244382] bg-[#10285a] py-1.5 pl-8 pr-7 text-[13px] text-white placeholder:text-blue-200/70 focus:border-[#3b82f6] focus:bg-white focus:text-slate-900 focus:placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-blue-200 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            {searchFocused && searchQuery.trim() && (
              <div className="absolute left-0 top-full z-50 mt-1.5 w-80 overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-900 shadow-xl">
                {searchResults.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-500">No matching events found.</div>
                ) : (
                  <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                    {searchResults.map((item) => (
                      <li key={item.instanceId}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setCurrentDate(item.start);
                            setCurrentView('day');
                            onSelectSearchItem(item);
                            setSearchQuery('');
                          }}
                          className="flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-[#eff6ff]"
                        >
                          <span
                            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.calendarColor }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium text-[#151515]">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[#626262]">
                              {format(item.start, 'MMM d, yyyy · h:mm a')} · {item.calendarName}
                            </div>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Timer, Activities, Agenda, Tasks, Create (+), Notifications, Avatar */}
        <div className="flex items-center gap-1.5">
          {/* Timer Pill */}
          <div className="hidden items-center overflow-hidden rounded-lg border border-[#244382] bg-[#10285a] sm:inline-flex">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              title={timerRunning ? 'Pause timer' : 'Start timer'}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition ${
                timerRunning
                  ? 'bg-[#059669] text-white hover:bg-[#047857]'
                  : 'text-slate-100 hover:bg-[#193a7d]'
              }`}
            >
              {timerRunning ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3" />}
              <span className="font-mono text-[12px] font-medium">{formatTimer(timerSeconds)}</span>
            </button>
            <button
              type="button"
              onClick={onOpenTimeView}
              title="Activities (Time & Expenses)"
              className="border-l border-[#244382] px-2.5 py-1.5 text-[12.5px] font-medium text-blue-100 hover:bg-[#193a7d] hover:text-white"
            >
              Activities
            </button>
          </div>

          {/* Today's Agenda Quick-Drawer */}
          <div className="relative" ref={agendaRef}>
            <button
              type="button"
              onClick={() => setAgendaOpen((o) => !o)}
              title="Open today's agenda"
              className="flex items-center gap-1.5 rounded-lg border border-[#244382] bg-[#10285a] px-2.5 py-1.5 text-[12.5px] font-medium text-slate-100 transition hover:bg-[#193a7d]"
            >
              <CalendarDays className="h-3.5 w-3.5 text-emerald-300" />
              <span className="hidden md:inline">Agenda</span>
              {todayAgendaItems.length > 0 && (
                <span className="rounded-full bg-[#059669] px-1.5 text-[10.5px] font-semibold text-white">
                  {todayAgendaItems.length}
                </span>
              )}
            </button>

            {agendaOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-[#cfddf7] bg-white text-slate-900 shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 bg-[#f4f7fe] px-4 py-2.5">
                  <span className="text-sm font-semibold text-slate-900">Today&apos;s Agenda</span>
                  <span className="rounded bg-[#d1fae5] px-2 py-0.5 text-xs font-semibold text-[#047857]">
                    {format(new Date(), 'd MMM')}
                  </span>
                </div>
                <div className="max-h-72 overflow-y-auto p-3">
                  {todayAgendaItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-6 text-center">
                      <CalendarDays className="mb-2 h-8 w-8 text-slate-300" />
                      <p className="text-xs font-medium text-slate-500">Nothing scheduled today</p>
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {todayAgendaItems.map((item) => (
                        <li
                          key={item.instanceId}
                          onClick={() => {
                            setAgendaOpen(false);
                            onSelectSearchItem(item);
                          }}
                          className="flex cursor-pointer items-start gap-2.5 rounded-md border border-slate-100 p-2 hover:bg-[#eff6ff]"
                        >
                          <span
                            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.calendarColor }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-slate-900">{item.title}</p>
                            <p className="flex items-center gap-1 text-[11px] text-slate-500">
                              <Clock className="h-3 w-3" />
                              {item.allDay
                                ? 'All Day'
                                : `${format(item.start, 'h:mm a')} - ${format(item.end, 'h:mm a')}`}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="border-t border-slate-100 bg-[#f4f7fe] px-4 py-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentDate(new Date());
                      setCurrentView('agenda');
                      setAgendaOpen(false);
                    }}
                    className="flex w-full items-center justify-center gap-1 text-xs font-semibold text-[#0e42b8] hover:underline"
                  >
                    View full calendar
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenTasksView}
            title="Tasks"
            aria-label="Tasks"
            className="hidden rounded-lg border border-[#244382] bg-[#10285a] p-1.5 text-slate-100 hover:bg-[#193a7d] sm:inline-flex"
          >
            <CheckSquare className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onNewEvent}
            className="flex items-center gap-1 rounded-lg bg-[#059669] px-3 py-1.5 text-[12.5px] font-semibold text-white shadow-xs transition hover:bg-[#047857]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Create</span>
          </button>

          <button
            type="button"
            onClick={() => pushToast('info', 'No unread notifications.')}
            title="Notifications"
            aria-label="Notifications"
            className="rounded-lg border border-[#244382] bg-[#10285a] p-1.5 text-slate-100 hover:bg-[#193a7d]"
          >
            <Bell className="h-3.5 w-3.5" />
          </button>

          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((o) => !o)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-[#1550db] text-xs font-bold text-white shadow-xs hover:bg-[#1044c9]"
              title={currentUser.name}
            >
              {currentUser.initials}
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-lg border border-[#d8d8d8] bg-white py-1 text-[#151515] shadow-xl">
                <div className="border-b border-slate-100 px-3 py-2">
                  <p className="text-xs font-semibold text-[#151515]">{currentUser.name}</p>
                  <p className="truncate text-[11px] text-[#626262]">{currentUser.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#262626] hover:bg-[#eff6ff]"
                >
                  Calendar Settings & Timezone
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    resetDemoData();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-amber-700 hover:bg-amber-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Demo Data
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {tzMismatch.mismatched && !tzDismissed && (
        <div className="flex items-center justify-between border-y border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Your browser timezone differs from your profile timezone (
              <strong>{db.settings.userTimeZone}</strong>). Calendar times are shown in your profile timezone.
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="font-semibold underline hover:text-amber-950"
            >
              Update timezone settings
            </button>
          </div>
          <button
            type="button"
            onClick={dismissTzBanner}
            className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
            aria-label="Dismiss timezone warning"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </header>
  );
};
