import React from 'react';
import { format } from 'date-fns';
import {
  AlertCircle,
  CheckSquare,
  Gavel,
  Lock,
  Repeat,
  Video,
} from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { getContrastingTextColor } from '../../constants/colors';
import type { ExpandedCalendarItem } from '../../types/calendar';

interface EventTileProps {
  item: ExpandedCalendarItem;
  compact?: boolean;
  onClick: (item: ExpandedCalendarItem, anchorEl: HTMLElement) => void;
  onDragStartEntry?: (e: React.DragEvent<HTMLDivElement>, item: ExpandedCalendarItem) => void;
  onResizeStartEntry?: (e: React.MouseEvent<HTMLDivElement>, item: ExpandedCalendarItem) => void;
}

export const EventTile: React.FC<EventTileProps> = ({
  item,
  compact = false,
  onClick,
  onDragStartEntry,
  onResizeStartEntry,
}) => {
  const { db, currentView } = useCalendar();

  // Primary background vs left strip color mapping
  const colorStripSource = db.settings.colorStripSource;
  let bgHex = item.calendarColor;
  let stripHex: string | null = item.eventType?.color ?? null;

  if (item.sourceKind === 'calendar-entry' && item.eventType && colorStripSource === 'calendar') {
    bgHex = item.eventType.color;
    stripHex = item.calendarColor;
  }

  const textHex = getContrastingTextColor(bgHex);
  const isCompletedTask = item.sourceKind === 'task' && item.taskRef?.status === 'complete';
  const isHighPriorityTask = item.sourceKind === 'task' && item.taskRef?.priority === 'high';
  const isRecurringInDay = currentView === 'day' && item.isRecurring;
  const canDrag =
    item.sourceKind === 'calendar-entry' &&
    !item.isReadOnly &&
    !isRecurringInDay;

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={canDrag}
      onDragStart={(e) => {
        if (!canDrag) {
          e.preventDefault();
          return;
        }
        onDragStartEntry?.(e, item);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick(item, e.currentTarget);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(item, e.currentTarget);
        }
      }}
      title={item.title}
      className={`group relative flex h-full w-full select-none flex-col overflow-hidden rounded border border-black/10 px-1.5 py-0.5 text-left shadow-xs transition hover:brightness-95 ${
        canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      }`}
      style={{
        backgroundColor: bgHex,
        color: textHex,
        borderLeftWidth: stripHex ? '4px' : undefined,
        borderLeftColor: stripHex ?? undefined,
      }}
    >
      <div className="flex items-center gap-1 truncate text-[12px] font-semibold leading-snug">
        {item.isBusyRedacted && <Lock className="h-3 w-3 shrink-0 opacity-80" />}
        {item.sourceKind === 'task' && (
          <>
            {isHighPriorityTask && <AlertCircle className="h-3 w-3 shrink-0 text-rose-700" />}
            <CheckSquare className="h-3 w-3 shrink-0 opacity-80" />
          </>
        )}
        {item.courtRule && <Gavel className="h-3 w-3 shrink-0 opacity-90" />}
        {item.isRecurring && <Repeat className="h-2.5 w-2.5 shrink-0 opacity-80" />}
        {item.entryRef?.conferenceMeeting && <Video className="h-3 w-3 shrink-0 opacity-85" />}

        <span className={`truncate ${isCompletedTask ? 'line-through opacity-70' : ''}`}>
          {item.title}
        </span>
      </div>

      {!compact && !item.allDay && (
        <div className="truncate text-[10.5px] font-medium tabular-nums opacity-90">
          {format(item.start, 'h:mm a')} – {format(item.end, 'h:mm a')}
        </div>
      )}

      {!compact && item.matter && !item.isBusyRedacted && (
        <div className="truncate text-[10.5px] font-medium opacity-85">
          {item.matter.displayNumber}
        </div>
      )}

      {/* Resize handle on bottom edge for timed editable events */}
      {!compact && !item.allDay && canDrag && onResizeStartEntry && (
        <div
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onResizeStartEntry(e, item);
          }}
          className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize bg-black/0 transition group-hover:bg-black/20"
          title="Drag to resize duration"
        />
      )}
    </div>
  );
};
