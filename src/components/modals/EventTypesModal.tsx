import React, { useState } from 'react';
import { ChevronDown, Info, PlusCircle, X } from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { CLIO_COLOR_SWATCHES } from '../../constants/colors';
import { createId } from '../../services/calendarRepository';
import type { CalendarEventType } from '../../types/calendar';

interface EventTypesModalProps {
  onClose: () => void;
}

export const EventTypesModal: React.FC<EventTypesModalProps> = ({ onClose }) => {
  const { db, saveEventTypesBulk, deleteEventType } = useCalendar();
  const [rows, setRows] = useState<CalendarEventType[]>(() =>
    db.eventTypes.map((et) => ({ ...et }))
  );
  const [openColorIdx, setOpenColorIdx] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      { id: '', name: '', color: '#616161', etag: createId('etag') },
    ]);
  };

  const handleSave = () => {
    const cleaned = rows.map((r) => ({ ...r, name: r.name.trim() }));
    if (cleaned.some((r) => !r.name)) {
      setErrorMsg('All event type names are required (max 50 characters).');
      return;
    }
    saveEventTypesBulk(cleaned);
    onClose();
  };

  if (confirmDeleteId) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="w-full max-w-sm overflow-hidden rounded-lg bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">Delete event type</h3>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="px-5 py-4 text-xs text-slate-600">
            Deleting this event type will remove it from all existing events across the firm. Continue?
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                deleteEventType(confirmDeleteId);
                setRows((prev) => prev.filter((r) => r.id !== confirmDeleteId));
                setConfirmDeleteId(null);
              }}
              className="rounded-md bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Event types</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 space-y-3 overflow-y-auto px-5 py-4 text-xs">
          {rows.length === 0 ? (
            <p className="py-4 text-center text-slate-500">
              There are no event types to display. Add a new event type to continue.
            </p>
          ) : (
            <>
              <div className="flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50 p-3 text-sky-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                <p>
                  Changes made to event types will impact existing events and will be visible in all
                  calendars across the firm.
                </p>
              </div>
              <div className="text-[11px] font-medium text-slate-500">All fields required</div>

              {errorMsg && (
                <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-2">
                {rows.map((row, idx) => (
                  <div key={row.id || `new-${idx}`} className="relative flex items-center gap-2">
                    {/* Color Swatch Picker */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenColorIdx(openColorIdx === idx ? null : idx)}
                        className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 hover:bg-slate-50"
                        aria-label="Change event type color"
                      >
                        <span
                          className="h-4 w-4 rounded-full"
                          style={{ backgroundColor: row.color }}
                        />
                        <ChevronDown className="h-3 w-3 text-slate-500" />
                      </button>

                      {openColorIdx === idx && (
                        <div className="absolute left-0 top-full z-30 mt-1 grid w-44 grid-cols-5 gap-1.5 rounded-lg border border-slate-200 bg-white p-2 shadow-xl">
                          {CLIO_COLOR_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => {
                                setRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, color: hex } : r))
                                );
                                setOpenColorIdx(null);
                              }}
                              className="h-6 w-6 rounded hover:scale-110"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    <input
                      type="text"
                      maxLength={50}
                      value={row.name}
                      onChange={(e) => {
                        setErrorMsg(null);
                        setRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))
                        );
                      }}
                      placeholder="Enter name"
                      className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        if (row.id) setConfirmDeleteId(row.id);
                        else setRows((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete event type"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={handleAddRow}
            className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-sky-700 hover:text-sky-900"
          >
            <PlusCircle className="h-4 w-4" />
            Add new
          </button>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleSave}
            className="rounded-md bg-[#0070e0] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5] disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};
