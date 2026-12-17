import React from 'react';
import { format } from 'date-fns';
import { Calendar as CalendarIcon, CheckSquare, Gavel, Lock, Repeat, Video } from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { getDaysInRange, getViewDateRange, isItemOnDay } from '../../utils/dateUtils';
import type { ExpandedCalendarItem } from '../../types/calendar';

interface AgendaViewProps {
  onSelectItem: (item: ExpandedCalendarItem, anchorEl: HTMLElement) => void;
}

export const AgendaView: React.FC<AgendaViewProps> = ({ onSelectItem }) => {
  const { currentDate, expandedItems } = useCalendar();
  const { start, end } = getViewDateRange(currentDate, 'agenda');
  const days = getDaysInRange(start, end);

  const grouped = days
    .map((day) => ({
      day,
      items: expandedItems.filter((item) => isItemOnDay(item, day)),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="flex-1 overflow-y-auto bg-white">
      <table className="w-full border-collapse text-left text-[13px]">
        <thead className="sticky top-0 z-10 border-b border-[#dbe5f7] bg-[#f5f8ff] text-[11px] font-bold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="w-48 px-4 py-2.5">Date</th>
            <th className="w-40 px-4 py-2.5">Time</th>
            <th className="px-4 py-2.5">Event</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {grouped.length === 0 ? (
            <tr>
              <td colSpan={3} className="py-16 text-center text-slate-400">
                <CalendarIcon className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                No scheduled events or tasks in this 7-day range.
              </td>
            </tr>
          ) : (
            grouped.map(({ day, items }) =>
              items.map((item, idx) => {
                const isComplete = item.sourceKind === 'task' && item.taskRef?.status === 'complete';
                return (
                  <tr
                    key={`${format(day, 'yyyy-MM-dd')}-${item.instanceId}`}
                    onClick={(e) => onSelectItem(item, e.currentTarget)}
                    className="cursor-pointer transition hover:bg-sky-50/60"
                  >
                    <td className="px-4 py-3 align-top">
                      {idx === 0 && (
                        <div className="flex items-baseline gap-2.5">
                          <span className="font-display text-xl font-bold tabular-nums text-slate-800">{format(day, 'd')}</span>
                          <div className="leading-tight">
                            <div className="font-display text-[13.5px] font-semibold text-slate-800">{format(day, 'EEEE')}</div>
                            <div className="text-[11.5px] text-slate-500">{format(day, 'MMMM, yyyy')}</div>
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-middle text-[12.5px] font-medium tabular-nums text-slate-600">
                      {item.allDay
                        ? 'All Day'
                        : `${format(item.start, 'h:mm a')} - ${format(item.end, 'h:mm a')}`}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.eventType?.color ?? item.calendarColor }}
                        />
                        {item.isBusyRedacted && <Lock className="h-3.5 w-3.5 text-slate-400" />}
                        {item.sourceKind === 'task' && (
                          <CheckSquare className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                        {item.courtRule && <Gavel className="h-3.5 w-3.5 text-rose-600" />}
                        {item.isRecurring && <Repeat className="h-3.5 w-3.5 text-slate-400" />}
                        {item.entryRef?.conferenceMeeting && (
                          <Video className="h-3.5 w-3.5 text-sky-600" />
                        )}
                        <span
                          className={`font-medium text-slate-900 ${
                            isComplete ? 'line-through text-slate-400' : ''
                          }`}
                        >
                          {item.title}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: `${item.calendarColor}25`,
                            color: '#1e293b',
                          }}
                        >
                          {item.calendarName}
                        </span>
                        {item.matter && !item.isBusyRedacted && (
                          <span className="text-[11px] text-slate-500">
                            · {item.matter.displayNumber}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )
          )}
        </tbody>
      </table>
    </div>
  );
};
