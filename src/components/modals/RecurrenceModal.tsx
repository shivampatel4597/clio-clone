import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { X } from 'lucide-react';
import {
  buildRRuleFromForm,
  getRecurrenceSummary,
  getWeekdayCodeFromDate,
  parseRRuleToForm,
  type RecurrenceFormState,
  WEEKDAY_CODES,
  type WeekdayCode,
} from '../../utils/recurrence';

interface RecurrenceModalProps {
  initialRule: string | null;
  anchorDate: Date;
  onSave: (rule: string) => void;
  onCancel: () => void;
}

const WEEKDAY_LABELS: Record<WeekdayCode, string> = {
  SU: 'Su',
  MO: 'Mo',
  TU: 'Tu',
  WE: 'We',
  TH: 'Th',
  FR: 'Fr',
  SA: 'Sa',
};

const WEEKDAY_FULL_NAMES: Record<WeekdayCode, string> = {
  SU: 'Sunday',
  MO: 'Monday',
  TU: 'Tuesday',
  WE: 'Wednesday',
  TH: 'Thursday',
  FR: 'Friday',
  SA: 'Saturday',
};

export const RecurrenceModal: React.FC<RecurrenceModalProps> = ({
  initialRule,
  anchorDate,
  onSave,
  onCancel,
}) => {
  const anchorCode = getWeekdayCodeFromDate(anchorDate);
  const [form, setForm] = useState<RecurrenceFormState>(() =>
    parseRRuleToForm(initialRule, anchorDate)
  );

  const generatedRule = useMemo(() => buildRRuleFromForm(form), [form]);
  const summary = useMemo(() => getRecurrenceSummary(generatedRule), [generatedRule]);

  const unitLabel =
    form.frequency === 'DAILY'
      ? 'day(s)'
      : form.frequency === 'WEEKLY'
        ? 'week(s)'
        : form.frequency === 'MONTHLY'
          ? 'month(s)'
          : 'year(s)';

  const toggleWeekday = (code: WeekdayCode) => {
    if (code === anchorCode) return; // Lock start-date weekday checked
    setForm((prev) => {
      const exists = prev.byWeekdays.includes(code);
      const next = exists
        ? prev.byWeekdays.filter((c) => c !== code)
        : [...prev.byWeekdays, code];
      return { ...prev, byWeekdays: next };
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Repeat this event</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4 text-xs text-slate-700">
          {/* Frequency */}
          <div className="grid grid-cols-3 items-center gap-3">
            <label className="font-semibold text-slate-700">Repeat</label>
            <select
              value={form.frequency}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  frequency: e.target.value as RecurrenceFormState['frequency'],
                  byWeekdays: prev.byWeekdays.includes(anchorCode)
                    ? prev.byWeekdays
                    : [...prev.byWeekdays, anchorCode],
                }))
              }
              className="col-span-2 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
            >
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
              <option value="YEARLY">Yearly</option>
            </select>
          </div>

          {/* Interval */}
          <div className="grid grid-cols-3 items-center gap-3">
            <label className="font-semibold text-slate-700">Every</label>
            <div className="col-span-2 flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={99}
                value={form.interval}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, interval: Math.max(1, Number(e.target.value) || 1) }))
                }
                className="w-20 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
              />
              <span className="text-slate-600">{unitLabel}</span>
            </div>
          </div>

          {/* Weekly checkboxes */}
          {form.frequency === 'WEEKLY' && (
            <div className="grid grid-cols-3 items-start gap-3">
              <label className="pt-1.5 font-semibold text-slate-700">Repeat on</label>
              <div className="col-span-2 flex flex-wrap gap-1.5">
                {WEEKDAY_CODES.map((code) => {
                  const checked = form.byWeekdays.includes(code);
                  const isAnchor = code === anchorCode;
                  return (
                    <button
                      key={code}
                      type="button"
                      disabled={isAnchor}
                      onClick={() => toggleWeekday(code)}
                      className={`h-8 w-8 rounded-md border text-xs font-semibold transition ${
                        checked
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                      } ${isAnchor ? 'cursor-not-allowed opacity-85' : ''}`}
                      title={isAnchor ? 'Start date weekday is required' : WEEKDAY_FULL_NAMES[code]}
                    >
                      {WEEKDAY_LABELS[code]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Monthly modes */}
          {form.frequency === 'MONTHLY' && (
            <div className="grid grid-cols-3 items-start gap-3">
              <label className="pt-1 font-semibold text-slate-700">On</label>
              <div className="col-span-2 space-y-2">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    checked={form.monthlyMode === 'day_of_month'}
                    onChange={() => setForm((p) => ({ ...p, monthlyMode: 'day_of_month' }))}
                  />
                  <span>Day</span>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    disabled={form.monthlyMode !== 'day_of_month'}
                    value={form.monthDay}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        monthDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)),
                      }))
                    }
                    className="w-16 rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                  />
                </label>

                <label className="flex flex-wrap items-center gap-2">
                  <input
                    type="radio"
                    checked={form.monthlyMode === 'ordinal_weekday'}
                    onChange={() => setForm((p) => ({ ...p, monthlyMode: 'ordinal_weekday' }))}
                  />
                  <select
                    disabled={form.monthlyMode !== 'ordinal_weekday'}
                    value={form.ordinalPos}
                    onChange={(e) => setForm((p) => ({ ...p, ordinalPos: Number(e.target.value) }))}
                    className="rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                  >
                    <option value={1}>First</option>
                    <option value={2}>Second</option>
                    <option value={3}>Third</option>
                    <option value={4}>Fourth</option>
                    <option value={-1}>Last</option>
                  </select>
                  <select
                    disabled={form.monthlyMode !== 'ordinal_weekday'}
                    value={form.ordinalWeekday}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, ordinalWeekday: e.target.value as WeekdayCode }))
                    }
                    className="rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                  >
                    {WEEKDAY_CODES.map((c) => (
                      <option key={c} value={c}>{WEEKDAY_FULL_NAMES[c]}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* End Condition */}
          <div className="grid grid-cols-3 items-start gap-3">
            <label className="pt-1 font-semibold text-slate-700">End</label>
            <div className="col-span-2 space-y-2">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={form.endMode === 'never'}
                  onChange={() => setForm((p) => ({ ...p, endMode: 'never' }))}
                />
                <span>Never</span>
              </label>

              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={form.endMode === 'after'}
                  onChange={() => setForm((p) => ({ ...p, endMode: 'after' }))}
                />
                <span>After</span>
                <input
                  type="number"
                  min={1}
                  max={999}
                  disabled={form.endMode !== 'after'}
                  value={form.count}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, count: Math.max(1, Number(e.target.value) || 1) }))
                  }
                  className="w-16 rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                />
                <span>occurrence(s)</span>
              </label>

              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={form.endMode === 'on'}
                  onChange={() => setForm((p) => ({ ...p, endMode: 'on' }))}
                />
                <span>On</span>
                <input
                  type="date"
                  disabled={form.endMode !== 'on'}
                  value={form.untilDate}
                  min={format(anchorDate, 'yyyy-MM-dd')}
                  onChange={(e) => setForm((p) => ({ ...p, untilDate: e.target.value }))}
                  className="rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                />
              </label>
            </div>
          </div>

          {/* Summary */}
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Summary
            </div>
            <div className="mt-0.5 text-xs font-medium text-slate-800">Repeats {summary.toLowerCase()}</div>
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
            onClick={() => onSave(generatedRule)}
            className="rounded-md bg-[#0070e0] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5]"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};
