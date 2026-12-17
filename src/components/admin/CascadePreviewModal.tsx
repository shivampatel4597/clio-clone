import React, { useState } from 'react';
import { format } from 'date-fns';
import { Gavel, X } from 'lucide-react';
import type { CalendarEntry } from '../../types/calendar';

interface CascadePreviewModalProps {
  movedEntry: CalendarEntry;
  newStart: Date;
  deltaMs: number;
  relatedEntries: CalendarEntry[];
  onApply: (selectedRelatedIds: string[]) => void;
  onCancel: () => void;
}

export const CascadePreviewModal: React.FC<CascadePreviewModalProps> = ({
  movedEntry,
  newStart,
  deltaMs,
  relatedEntries,
  onApply,
  onCancel,
}) => {
  const [scope, setScope] = useState<'with_related' | 'only_this'>('with_related');
  const [selectedIds, setSelectedIds] = useState<string[]>(() => relatedEntries.map((r) => r.id));

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Gavel className="h-4 w-4 text-rose-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Recalculate Court Rule Deadlines
            </h3>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close modal" className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4 text-xs text-slate-700">
          <p>
            Moving <strong>{movedEntry.summary}</strong> to{' '}
            <strong>{format(newStart, 'EEE, MMM d, yyyy h:mm a')}</strong> can cascade to linked
            court-rule deadlines on the same docket.
          </p>

          <div className="space-y-2">
            <label className="flex items-center gap-2 font-medium">
              <input
                type="radio"
                checked={scope === 'only_this'}
                onChange={() => setScope('only_this')}
              />
              Move only this event
            </label>
            <label className="flex items-center gap-2 font-medium">
              <input
                type="radio"
                checked={scope === 'with_related'}
                onChange={() => setScope('with_related')}
              />
              Also shift selected related docket deadlines ({relatedEntries.length})
            </label>
          </div>

          {scope === 'with_related' && relatedEntries.length > 0 && (
            <div className="max-h-48 space-y-1.5 overflow-y-auto rounded border border-slate-200 bg-slate-50 p-2.5">
              {relatedEntries.map((rel) => {
                const oldD = new Date(rel.startAt);
                const newD = new Date(oldD.getTime() + deltaMs);
                return (
                  <label
                    key={rel.id}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(rel.id)}
                        onChange={() => toggleId(rel.id)}
                      />
                      <span className="font-medium text-slate-800">{rel.summary}</span>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-500">
                      {format(oldD, 'MMM d')} → <strong className="text-sky-700">{format(newD, 'MMM d')}</strong>
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700"
          >
            Cancel Move
          </button>
          <button
            type="button"
            onClick={() => onApply(scope === 'only_this' ? [] : selectedIds)}
            className="rounded-md bg-[#0070e0] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5]"
          >
            Apply Cascade
          </button>
        </div>
      </div>
    </div>
  );
};
