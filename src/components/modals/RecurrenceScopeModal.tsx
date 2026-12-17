import React, { useState } from 'react';
import { Repeat, X } from 'lucide-react';
import type { RecurrenceScope } from '../../types/calendar';

interface RecurrenceScopeModalProps {
  mode: 'edit' | 'delete';
  title: string;
  onConfirm: (scope: RecurrenceScope) => void;
  onCancel: () => void;
}

export const RecurrenceScopeModal: React.FC<RecurrenceScopeModalProps> = ({
  mode,
  title,
  onConfirm,
  onCancel,
}) => {
  const [scope, setScope] = useState<RecurrenceScope>('single');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              {mode === 'edit' ? 'Edit recurring event' : 'Delete recurring event'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 px-5 py-4 text-xs text-slate-700">
          <p className="text-slate-600">
            <strong>"{title}"</strong> is a recurring event. Which occurrences would you like to{' '}
            {mode === 'edit' ? 'edit' : 'delete'}?
          </p>

          <div className="space-y-2 pt-1">
            <label className="flex cursor-pointer items-center gap-2.5 rounded border border-slate-200 p-2.5 hover:bg-slate-50">
              <input
                type="radio"
                name="rec-scope"
                checked={scope === 'single'}
                onChange={() => setScope('single')}
              />
              <div>
                <div className="font-semibold text-slate-900">This event only</div>
                <div className="text-[11px] text-slate-500">
                  Changes apply only to this occurrence.
                </div>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded border border-slate-200 p-2.5 hover:bg-slate-50">
              <input
                type="radio"
                name="rec-scope"
                checked={scope === 'future'}
                onChange={() => setScope('future')}
              />
              <div>
                <div className="font-semibold text-slate-900">This and following events</div>
                <div className="text-[11px] text-slate-500">
                  Splits the series starting at this date.
                </div>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded border border-slate-200 p-2.5 hover:bg-slate-50">
              <input
                type="radio"
                name="rec-scope"
                checked={scope === 'all'}
                onChange={() => setScope('all')}
              />
              <div>
                <div className="font-semibold text-slate-900">All events in the series</div>
                <div className="text-[11px] text-slate-500">
                  Updates or removes the entire recurring series.
                </div>
              </div>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(scope)}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold text-white ${
              mode === 'delete'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-[#0070e0] hover:bg-[#005bb5]'
            }`}
          >
            {mode === 'delete' ? 'Delete' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
};
