import React from 'react';
import { format } from 'date-fns';
import { ArrowLeft, Printer } from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { formatToolbarDateLabel, getDaysInRange, getViewDateRange, isItemOnDay } from '../../utils/dateUtils';

export const PrintableCalendarView: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { currentDate, currentView, expandedItems } = useCalendar();
  const { start, end } = getViewDateRange(currentDate, currentView);
  const days = getDaysInRange(start, end);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white p-8 text-slate-900">
      <div className="no-print mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Calendar
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center gap-1.5 rounded-md bg-[#0070e0] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5]"
        >
          <Printer className="h-3.5 w-3.5" />
          Print Calendar
        </button>
      </div>

      <div className="mx-auto max-w-4xl">
        <h1 className="text-xl font-bold text-slate-900">
          Print Calendar — {formatToolbarDateLabel(currentDate, currentView)}
        </h1>
        <p className="mb-6 text-xs text-slate-500">
          Generated {format(new Date(), 'EEEE, MMMM d, yyyy h:mm a')}
        </p>

        <table className="w-full border-collapse border border-slate-300 text-left text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="w-48 border border-slate-300 px-3 py-2 font-semibold">Date</th>
              <th className="w-40 border border-slate-300 px-3 py-2 font-semibold">Time</th>
              <th className="border border-slate-300 px-3 py-2 font-semibold">Event / Task</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => {
              const items = expandedItems.filter((item) => isItemOnDay(item, day));
              if (items.length === 0) return null;
              return items.map((item, idx) => (
                <tr key={`${format(day, 'yyyy-MM-dd')}-${item.instanceId}`}>
                  <td className="border border-slate-300 px-3 py-2 align-top font-medium">
                    {idx === 0 ? format(day, 'EEEE, MMM d, yyyy') : ''}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">
                    {item.allDay
                      ? 'All Day'
                      : `${format(item.start, 'h:mm a')} – ${format(item.end, 'h:mm a')}`}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">
                    <div className="font-semibold">{item.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {item.calendarName}
                      {item.matter && !item.isBusyRedacted ? ` · ${item.matter.displayNumber}` : ''}
                      {item.entryRef?.location && !item.isBusyRedacted ? ` · ${item.entryRef.location}` : ''}
                    </div>
                  </td>
                </tr>
              ));
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
