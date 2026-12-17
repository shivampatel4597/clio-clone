import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import {
  Briefcase,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  FileText,
  Flag,
  Gavel,
  Lock,
  MapPin,
  Repeat,
  StickyNote,
  Timer,
  Trash2,
  User,
  Video,
  X,
} from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import type { ExpandedCalendarItem } from '../../types/calendar';
import { getRecurrenceSummary } from '../../utils/recurrence';

interface EntryPopoverProps {
  item: ExpandedCalendarItem;
  anchorRect: DOMRect;
  onClose: () => void;
  onEditEntry: (item: ExpandedCalendarItem) => void;
  onDuplicateEntry: (item: ExpandedCalendarItem) => void;
  onDeleteEntry: (item: ExpandedCalendarItem) => void;
  onEditTask: (item: ExpandedCalendarItem) => void;
  onOpenTimeEntry: (item: ExpandedCalendarItem) => void;
}

export const EntryPopover: React.FC<EntryPopoverProps> = ({
  item,
  anchorRect,
  onClose,
  onEditEntry,
  onDuplicateEntry,
  onDeleteEntry,
  onEditTask,
  onOpenTimeEntry,
}) => {
  const { db, updateTask, deleteTask } = useCalendar();
  const popRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: anchorRect.top,
    left: anchorRect.right + 8,
  });

  useLayoutEffect(() => {
    const el = popRef.current;
    if (!el) return;
    const w = el.offsetWidth || 360;
    const h = el.offsetHeight || 320;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = anchorRect.right + 10;
    if (left + w > vw - 12) {
      left = Math.max(12, anchorRect.left - w - 10);
    }
    let top = anchorRect.top;
    if (top + h > vh - 12) {
      top = Math.max(12, vh - h - 12);
    }
    setCoords({ top, left });
  }, [anchorRect]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onOutside = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [onClose]);

  const entry = item.entryRef;
  const task = item.taskRef;
  const isEntry = item.sourceKind === 'calendar-entry' && entry;
  const isTask = item.sourceKind === 'task' && task;
  const isSol = item.sourceKind === 'statute-of-limitations' && task;

  const canDeleteEntry =
    isEntry &&
    (item.permission === 'owner' || item.permission === 'editor') &&
    item.calendarId === entry.calendarId;

  const canDuplicate =
    isEntry &&
    !item.isBusyRedacted &&
    !entry.recurrenceRule &&
    !entry.courtRule &&
    item.permission !== 'limited_viewer';

  return (
    <div
      ref={popRef}
      style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
      className="no-print fixed z-50 w-90 max-w-[calc(100vw-24px)] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xl"
    >
      {/* Colored Header */}
      <div
        className="flex items-start justify-between gap-2 px-4 py-3 text-white"
        style={{ backgroundColor: item.calendarColor }}
      >
        <h3
          className={`font-display text-[15px] font-bold leading-snug drop-shadow-xs ${
            isTask && task.status === 'complete' ? 'line-through opacity-85' : ''
          }`}
        >
          {item.title}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-0.5 text-white/90 hover:bg-black/15"
          aria-label="Close popover"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="max-h-80 space-y-2.5 overflow-y-auto px-4 py-3 text-[13px] text-slate-700">
        {isTask && task.isKeyDate && (
          <div className="flex items-center gap-2 font-semibold text-amber-700">
            <Flag className="h-3.5 w-3.5 shrink-0" />
            <span>Tracked as Key Date</span>
          </div>
        )}

        {/* Date & Time Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <div className="font-medium text-slate-900">
                {isTask || isSol
                  ? `Due: ${format(item.start, 'EEE, MMM d, yyyy')}`
                  : format(item.start, 'EEEE, MMMM d, yyyy')}
              </div>
              {isEntry && !item.allDay && !item.courtRule && (
                <div className="text-slate-500">
                  {format(item.start, 'h:mm a')} – {format(item.end, 'h:mm a')}
                </div>
              )}
              {isEntry && item.allDay && <div className="text-slate-500">All Day</div>}
              {isEntry && entry.recurrenceRule && (
                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-sky-700">
                  <Repeat className="h-3 w-3" />
                  <span>Repeat {getRecurrenceSummary(entry.recurrenceRule)}</span>
                </div>
              )}
            </div>
          </div>

          {item.courtRule && (
            <span className="shrink-0 rounded bg-[#e41b28] px-2 py-0.5 text-[10px] font-semibold text-white">
              Court Rule
            </span>
          )}
          {isTask && task.priority === 'high' && (
            <span className="shrink-0 rounded bg-[#e41b28] px-2 py-0.5 text-[10px] font-semibold text-white">
              High
            </span>
          )}
          {isTask && task.priority === 'low' && (
            <span className="shrink-0 rounded bg-[#667881] px-2 py-0.5 text-[10px] font-semibold text-white">
              Low
            </span>
          )}
        </div>

        {/* Matter Docket (Court Rules) */}
        {isEntry && !item.isBusyRedacted && item.matterDocket && (
          <div className="flex items-start gap-2.5 rounded bg-rose-50/70 p-2">
            <Gavel className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="text-[11px]">
              <div className="font-semibold text-slate-900">{item.matterDocket.name}</div>
              <div className="text-slate-600">Trigger: {item.matterDocket.triggerDescription}</div>
              <div className="text-slate-500">Trigger date: {item.matterDocket.triggerDate}</div>
            </div>
          </div>
        )}

        {/* Location & Conference */}
        {isEntry && !item.isBusyRedacted && entry.location && (
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>{entry.location}</span>
          </div>
        )}

        {isEntry && !item.isBusyRedacted && entry.conferenceMeeting && (
          <div className="flex items-center gap-2.5">
            <Video className="h-4 w-4 shrink-0 text-sky-600" />
            <a
              href={entry.conferenceMeeting.joinUrl}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-sky-700 hover:underline"
            >
              Join {entry.conferenceMeeting.type === 'zoom' ? 'Zoom' : 'Teams'} Meeting
            </a>
          </div>
        )}

        {/* Matter */}
        {!item.isBusyRedacted && item.matter && (
          <div className="flex items-start gap-2.5">
            <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span className="font-medium text-sky-700">
              {item.matter.displayNumber}: {item.matter.description}
            </span>
          </div>
        )}

        {/* Event Type */}
        {isEntry && !item.isBusyRedacted && item.eventType && (
          <div className="flex items-center gap-2.5">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: item.eventType.color }}
            />
            <span>Event type: {item.eventType.name}</span>
          </div>
        )}

        {/* Attendees */}
        {isEntry && !item.isBusyRedacted && entry.attendees.length > 0 && (
          <div className="flex items-start gap-2.5">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div className="flex flex-wrap gap-1">
              {entry.attendees.map((a, idx) => (
                <span key={`${a.type}-${a.id}`} className="text-slate-700">
                  {a.name}
                  {idx < entry.attendees.length - 1 ? ',' : ''}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Task Assignee */}
        {isTask && (
          <div className="flex items-center gap-2.5">
            <User className="h-4 w-4 shrink-0 text-slate-400" />
            <span>Assignee: {task.assigneeName}</span>
          </div>
        )}

        {/* Statute statement */}
        {isSol && (
          <div className="flex items-start gap-2.5">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span className="text-slate-600">
              Statute of Limitations deadline linked to this matter.
            </span>
          </div>
        )}

        {/* Description */}
        {!item.isBusyRedacted && ((isEntry && entry.description) || (isTask && task.description)) && (
          <div className="flex items-start gap-2.5">
            <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <p className="whitespace-pre-wrap text-slate-600">
              {isEntry ? entry.description : task?.description}
            </p>
          </div>
        )}

        {/* Owning Calendar */}
        <div className="flex items-center gap-2.5">
          <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400" />
          <span>{item.calendarName}</span>
        </div>

        {/* Recorded time summary */}
        {isEntry && !item.isBusyRedacted && entry.timeEntriesCount > 0 && (
          <div className="rounded bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
            {entry.timeEntriesCount} time {entry.timeEntriesCount === 1 ? 'entry' : 'entries'} recorded
            {' '}({db.timeEntries.filter((t) => t.calendarEntryId === entry.id).reduce((s, t) => s + t.quantityHours, 0).toFixed(2)}h total)
          </div>
        )}
      </div>

      {/* Footer Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2.5">
        {isEntry && !item.isReadOnly && (
          <>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditEntry(item);
                }}
                className="flex items-center gap-1 rounded bg-[#0070e0] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit event
              </button>
              {canDuplicate && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDuplicateEntry(item);
                  }}
                  className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  title="Duplicate event"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              )}
              {canDeleteEntry && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDeleteEntry(item);
                  }}
                  className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTimeEntry(item);
              }}
              className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Timer className="h-3.5 w-3.5 text-sky-600" />
              {entry.timeEntriesCount > 0 ? `Time (${entry.timeEntriesCount})` : 'Add time'}
            </button>
          </>
        )}

        {isEntry && item.isReadOnly && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5" />
            <span>
              {item.isBusyRedacted
                ? 'Private / Free-Busy event details hidden.'
                : 'View-only calendar entry.'}
            </span>
          </div>
        )}

        {isTask && (
          <div className="flex items-center gap-2">
            {task.status !== 'complete' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    updateTask({ ...task, status: 'complete' });
                    onClose();
                  }}
                  className="flex items-center gap-1 rounded bg-[#0070e0] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Complete
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditTask(item);
                  }}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Edit
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                deleteTask(task.id);
                onClose();
              }}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
            >
              Delete
            </button>
          </div>
        )}

        {isSol && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onEditTask(item);
            }}
            className="rounded bg-[#0070e0] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5]"
          >
            Edit deadline
          </button>
        )}
      </div>
    </div>
  );
};
