import React, { useEffect, useMemo, useRef, useState } from 'react';
import { format, isSameDay, setHours, setMinutes } from 'date-fns';
import { ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import type { CalendarModel, ExpandedCalendarItem } from '../../types/calendar';
import {
  formatSlotTimeLabel,
  getDaysInRange,
  getViewDateRange,
  isItemOnDay,
  layoutDayTimedEvents,
} from '../../utils/dateUtils';
import { EventTile } from './EventTile';

interface TimeGridViewProps {
  onSelectItem: (item: ExpandedCalendarItem, anchorEl: HTMLElement) => void;
  onCreateFromSlot: (start: Date, end: Date, calendarId?: string) => void;
  onMoveEntry: (item: ExpandedCalendarItem, newStart: Date, newEnd: Date, targetCalendarId?: string) => void;
}

interface GridColumn {
  key: string;
  day: Date;
  calendar?: CalendarModel;
  label: string;
  subLabel?: string;
}

const SLOT_HEIGHT_PX = 24; // 30-min slot height => 48px per hour

export const TimeGridView: React.FC<TimeGridViewProps> = ({
  onSelectItem,
  onCreateFromSlot,
  onMoveEntry,
}) => {
  const { db, currentDate, currentView, sortedCalendars, expandedItems, updateSettings, pushToast } =
    useCalendar();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [allDayExpanded, setAllDayExpanded] = useState(false);
  const [selectedSlotKey, setSelectedSlotKey] = useState<string | null>(null);

  // Drag-to-select state (creates event on >10px drag across slots)
  const [dragSelect, setDragSelect] = useState<{
    colKey: string;
    startSlot: number;
    endSlot: number;
    startY: number;
    active: boolean;
  } | null>(null);

  // Drag-to-move existing event payload
  const [draggingItem, setDraggingItem] = useState<ExpandedCalendarItem | null>(null);

  // Resize existing event state
  const [resizingState, setResizingState] = useState<{
    item: ExpandedCalendarItem;
    startY: number;
    deltaSlots: number;
  } | null>(null);

  const showOnlyWorkHours = db.settings.showOnlyWorkHours;
  const startHour = showOnlyWorkHours ? db.settings.workDayStartHour : 0;
  const endHour = showOnlyWorkHours ? db.settings.workDayEndHour : 24;
  const totalSlots = (endHour - startHour) * 2;
  const totalGridHeight = totalSlots * SLOT_HEIGHT_PX;

  const visibleCalendars = useMemo(
    () => sortedCalendars.filter((c) => c.visible),
    [sortedCalendars]
  );

  const columns: GridColumn[] = useMemo(() => {
    if (currentView === 'day') {
      if (visibleCalendars.length === 0) {
        return [
          {
            key: 'empty-day',
            day: currentDate,
            label: format(currentDate, 'EEE M/d'),
            subLabel: 'No calendars selected',
          },
        ];
      }
      return visibleCalendars.map((cal) => ({
        key: cal.id,
        day: currentDate,
        calendar: cal,
        label: cal.name,
        subLabel: format(currentDate, 'EEE M/d'),
      }));
    }
    const { start, end } = getViewDateRange(currentDate, currentView);
    return getDaysInRange(start, end).map((day) => ({
      key: format(day, 'yyyy-MM-dd'),
      day,
      label: format(day, 'EEE M/d'),
    }));
  }, [currentDate, currentView, visibleCalendars]);

  // Initial smart scroll near current daytime hour (or 8 AM if late night)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nowHour = new Date().getHours();
    const anchorHour = nowHour < 7 ? 8 : nowHour - 1;
    const targetHour = Math.max(0, anchorHour - startHour);
    el.scrollTop = Math.max(0, targetHour * 2 * SLOT_HEIGHT_PX);
  }, [currentView, startHour]);

  // Handle pointer-based event resize
  useEffect(() => {
    if (!resizingState) return;
    const onMouseMove = (e: MouseEvent) => {
      const dy = e.clientY - resizingState.startY;
      const deltaSlots = Math.round(dy / SLOT_HEIGHT_PX);
      setResizingState((prev) => (prev ? { ...prev, deltaSlots } : null));
    };
    const onMouseUp = () => {
      if (resizingState && resizingState.deltaSlots !== 0) {
        const minDurationMs = 30 * 60000;
        const nextEnd = new Date(
          Math.max(
            resizingState.item.start.getTime() + minDurationMs,
            resizingState.item.end.getTime() + resizingState.deltaSlots * 30 * 60000
          )
        );
        onMoveEntry(resizingState.item, resizingState.item.start, nextEnd, resizingState.item.calendarId);
      }
      setResizingState(null);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [onMoveEntry, resizingState]);

  const slotIndexToDate = (day: Date, slotIndex: number): Date => {
    const totalMinutes = startHour * 60 + slotIndex * 30;
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return setMinutes(setHours(day, h), m);
  };

  const today = new Date();
  const nowMinutes = today.getHours() * 60 + today.getMinutes();
  const showNowMarker =
    nowMinutes >= startHour * 60 &&
    nowMinutes <= endHour * 60 &&
    columns.some((c) => isSameDay(c.day, today));
  const nowTopPercent = ((nowMinutes - startHour * 60) / ((endHour - startHour) * 60)) * 100;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      {/* Sticky Header Row + All-Day Row */}
      <div className="shrink-0 border-b border-[#dbe5f7] bg-[#f5f8ff]">
        {/* Column Headers */}
        <div className="flex border-b border-[#dbe5f7]">
          <div className="w-20 shrink-0 border-r border-[#dbe5f7] px-2 py-2 text-[11px] font-semibold text-slate-400">
            {db.settings.userTimeZone.split('/').pop()?.replace('_', ' ')}
          </div>
          <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(110px, 1fr))` }}>
            {columns.map((col) => {
              const isToday = isSameDay(col.day, today);
              return (
                <div
                  key={col.key}
                  className={`border-r border-[#dbe5f7] px-2 py-2 text-center last:border-r-0 ${
                    isToday ? 'bg-[#dbeafe]/80' : ''
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    {col.calendar && (
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: col.calendar.color }}
                      />
                    )}
                    <span
                      className={`font-display truncate text-[13px] font-bold ${
                        isToday ? 'text-[#0e42b8]' : 'text-slate-800'
                      }`}
                    >
                      {col.label}
                    </span>
                  </div>
                  {col.subLabel && (
                    <div className="text-[10px] text-slate-500">{col.subLabel}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* All-Day Row */}
        <div className="flex bg-white">
          <div className="flex w-20 shrink-0 items-center justify-between border-r border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-500">
            <span>All day</span>
            <button
              type="button"
              onClick={() => setAllDayExpanded((v) => !v)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title={allDayExpanded ? 'Collapse all-day row' : 'Expand all-day row'}
            >
              {allDayExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
          <div
            className={`grid flex-1 overflow-y-auto ${allDayExpanded ? 'max-h-40' : 'max-h-16'}`}
            style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(110px, 1fr))` }}
          >
            {columns.map((col) => {
              const allDayItems = expandedItems.filter((item) => {
                if (!item.allDay) return false;
                if (col.calendar && item.calendarId !== col.calendar.id) return false;
                return isItemOnDay(item, col.day);
              });

              return (
                <div
                  key={`allday-${col.key}`}
                  onDoubleClick={() => {
                    const start = setMinutes(setHours(col.day, 0), 0);
                    const end = setMinutes(setHours(col.day, 23), 59);
                    onCreateFromSlot(start, end, col.calendar?.id);
                  }}
                  className="min-h-8 space-y-1 border-r border-slate-200 p-1 last:border-r-0"
                >
                  {allDayItems.map((item) => (
                    <div key={item.instanceId} className="h-5">
                      <EventTile item={item} compact onClick={onSelectItem} />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Scrollable Hourly Grid */}
      <div ref={scrollRef} className="relative flex-1 overflow-y-auto">
        <div className="flex" style={{ height: `${totalGridHeight}px` }}>
          {/* Time Labels Gutter */}
          <div className="w-20 shrink-0 border-r border-slate-200 bg-slate-50/50 select-none">
            {Array.from({ length: endHour - startHour }, (_, idx) => {
              const hour = startHour + idx;
              return (
                <div
                  key={hour}
                  style={{ height: `${SLOT_HEIGHT_PX * 2}px` }}
                  className="relative border-b border-slate-200 pr-2 text-right text-[11px] font-semibold tabular-nums text-slate-500"
                >
                  <span className={`relative ${idx === 0 ? 'top-0.5' : '-top-2'}`}>
                    {formatSlotTimeLabel(hour, 0)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Day / Resource Columns */}
          <div
            className="relative grid flex-1"
            style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(110px, 1fr))` }}
          >
            {/* Current Time Red Line */}
            {showNowMarker && (
              <div
                className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                style={{ top: `${nowTopPercent}%` }}
              >
                <div className="h-2 w-2 -translate-x-1 rounded-full bg-rose-600" />
                <div className="h-0.5 flex-1 bg-rose-600" />
              </div>
            )}

            {columns.map((col) => {
              const isToday = isSameDay(col.day, today);
              const colTimedItems = expandedItems.filter((item) => {
                if (item.allDay) return false;
                if (col.calendar && item.calendarId !== col.calendar.id) return false;
                return isSameDay(item.start, col.day);
              });
              const positioned = layoutDayTimedEvents(colTimedItems, startHour, endHour);

              return (
                <div
                  key={`grid-${col.key}`}
                  onDragOver={(e) => {
                    if (draggingItem) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (!draggingItem) return;
                    if (col.calendar?.isVirtualTaskCalendar) {
                      pushToast('warning', 'Events cannot be moved onto Tasks or Statute of Limitations.');
                      setDraggingItem(null);
                      return;
                    }
                    const rect = e.currentTarget.getBoundingClientRect();
                    const y = Math.max(0, e.clientY - rect.top);
                    const slotIdx = Math.min(totalSlots - 1, Math.floor(y / SLOT_HEIGHT_PX));
                    const newStart = slotIndexToDate(col.day, slotIdx);
                    const durMs = draggingItem.end.getTime() - draggingItem.start.getTime();
                    const newEnd = new Date(newStart.getTime() + durMs);
                    onMoveEntry(draggingItem, newStart, newEnd, col.calendar?.id ?? draggingItem.calendarId);
                    setDraggingItem(null);
                  }}
                  className={`relative border-r border-slate-200 last:border-r-0 ${
                    isToday ? 'bg-[#f4f8ff]' : ''
                  }`}
                >
                  {/* 30-min interactive slots */}
                  {Array.from({ length: totalSlots }, (_, slotIdx) => {
                    const slotKey = `${col.key}:${slotIdx}`;
                    const isHalfHourBorder = slotIdx % 2 === 1;
                    const isSelected = selectedSlotKey === slotKey;
                    const inDragRange =
                      dragSelect &&
                      dragSelect.colKey === col.key &&
                      dragSelect.active &&
                      slotIdx >= Math.min(dragSelect.startSlot, dragSelect.endSlot) &&
                      slotIdx <= Math.max(dragSelect.startSlot, dragSelect.endSlot);

                    return (
                      <div
                        key={slotKey}
                        style={{ height: `${SLOT_HEIGHT_PX}px` }}
                        onMouseDown={(e) => {
                          if (e.button !== 0) return;
                          setSelectedSlotKey(slotKey);
                          setDragSelect({
                            colKey: col.key,
                            startSlot: slotIdx,
                            endSlot: slotIdx,
                            startY: e.clientY,
                            active: false,
                          });
                        }}
                        onMouseEnter={(e) => {
                          if (!dragSelect || dragSelect.colKey !== col.key) return;
                          const movedEnough = Math.abs(e.clientY - dragSelect.startY) > 10;
                          setDragSelect({
                            ...dragSelect,
                            endSlot: slotIdx,
                            active: dragSelect.active || movedEnough,
                          });
                        }}
                        onMouseUp={() => {
                          if (dragSelect && dragSelect.colKey === col.key && dragSelect.active) {
                            const minSlot = Math.min(dragSelect.startSlot, dragSelect.endSlot);
                            const maxSlot = Math.max(dragSelect.startSlot, dragSelect.endSlot) + 1;
                            onCreateFromSlot(
                              slotIndexToDate(col.day, minSlot),
                              slotIndexToDate(col.day, maxSlot),
                              col.calendar?.id
                            );
                          }
                          setDragSelect(null);
                        }}
                        onDoubleClick={() => {
                          onCreateFromSlot(
                            slotIndexToDate(col.day, slotIdx),
                            slotIndexToDate(col.day, slotIdx + 1),
                            col.calendar?.id
                          );
                        }}
                        className={`border-b transition-colors ${
                          isHalfHourBorder ? 'border-slate-200' : 'border-dashed border-slate-100'
                        } ${
                          inDragRange
                            ? 'bg-sky-200/60'
                            : isSelected
                              ? 'bg-sky-100/70'
                              : 'hover:bg-slate-50/70'
                        }`}
                      />
                    );
                  })}

                  {/* Positioned Timed Events */}
                  {positioned.map((pos) => {
                    const widthPct = 100 / pos.totalColumns;
                    const leftPct = pos.column * widthPct;
                    let heightPct = pos.heightPercent;
                    if (resizingState && resizingState.item.instanceId === pos.item.instanceId) {
                      const deltaPct = (resizingState.deltaSlots / totalSlots) * 100;
                      heightPct = Math.max(2.2, pos.heightPercent + deltaPct);
                    }
                    return (
                      <div
                        key={pos.item.instanceId}
                        style={{
                          top: `${pos.topPercent}%`,
                          height: `${heightPct}%`,
                          left: `calc(${leftPct}% + 2px)`,
                          width: `calc(${widthPct}% - 4px)`,
                        }}
                        className="absolute z-10"
                      >
                        <EventTile
                          item={pos.item}
                          onClick={onSelectItem}
                          onDragStartEntry={(_, item) => setDraggingItem(item)}
                          onResizeStartEntry={(e, item) =>
                            setResizingState({ item, startY: e.clientY, deltaSlots: 0 })
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Footer: Show business hours / Show full day toggle */}
      <div className="no-print flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
        <button
          type="button"
          onClick={() =>
            updateSettings({
              ...db.settings,
              showOnlyWorkHours: !showOnlyWorkHours,
            })
          }
          className="flex items-center gap-1.5 font-medium text-sky-700 hover:text-sky-900 hover:underline"
        >
          <Clock className="h-3.5 w-3.5" />
          {showOnlyWorkHours ? 'Show full day (24 hours)' : 'Show business hours (6:00 AM – 9:00 PM)'}
        </button>
        <span className="text-[11px] text-slate-400">
          Tip: Double-click or drag across slots to schedule · Drag events to reschedule
        </span>
      </div>
    </div>
  );
};
