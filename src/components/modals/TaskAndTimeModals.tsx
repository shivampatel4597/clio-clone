import React, { useState } from 'react';
import { format } from 'date-fns';
import { Lock, Timer, X } from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { createId } from '../../services/calendarRepository';
import type { CalendarEntry, TaskItem } from '../../types/calendar';

export const EditTaskModal: React.FC<{
  task: TaskItem;
  onClose: () => void;
}> = ({ task, onClose }) => {
  const { db, updateTask } = useCalendar();
  const [name, setName] = useState(task.name);
  const [priority, setPriority] = useState<TaskItem['priority']>(task.priority);
  const [dueAt, setDueAt] = useState(task.dueAt);
  const [matterId, setMatterId] = useState(task.matterId ?? '');
  const [assigneeId, setAssigneeId] = useState(task.assigneeId);
  const [status, setStatus] = useState<TaskItem['status']>(task.status);
  const [taskType, setTaskType] = useState(task.taskType);
  const [timeEstimateMinutes, setTimeEstimateMinutes] = useState(task.timeEstimateMinutes ?? 30);
  const [isPrivate, setIsPrivate] = useState(task.isPrivate);
  const [isKeyDate, setIsKeyDate] = useState(task.isKeyDate);
  const [description, setDescription] = useState(task.description);

  const handleSave = () => {
    if (!name.trim()) return;
    const assignee = db.users.find((u) => u.id === assigneeId);
    updateTask({
      ...task,
      name: name.trim(),
      priority,
      dueAt,
      matterId: matterId || null,
      assigneeId,
      assigneeName: assignee?.name ?? task.assigneeName,
      status,
      taskType,
      timeEstimateMinutes,
      isPrivate,
      isKeyDate,
      description,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">
            {task.statuteOfLimitations ? 'Edit Statute of Limitations' : 'Edit task'}
          </h3>
          <button type="button" onClick={onClose} aria-label="Close modal" className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-6 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Due date</label>
              <input
                type="date"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskItem['priority'])}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Task status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskItem['status'])}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="complete">Complete</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Matter</label>
              <select
                value={matterId}
                onChange={(e) => setMatterId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="">No Matter</option>
                {db.matters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayNumber}: {m.description}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Assign to</label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
              >
                {db.users.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Task type</label>
              <input
                type="text"
                value={taskType}
                onChange={(e) => setTaskType(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Time estimate (mins)</label>
              <input
                type="number"
                min={0}
                value={timeEstimateMinutes}
                onChange={(e) => setTimeEstimateMinutes(Number(e.target.value) || 0)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex gap-5">
            <label className="flex items-center gap-2 font-medium text-slate-700">
              <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
              Private task
            </label>
            <label className="flex items-center gap-2 font-medium text-slate-700">
              <input type="checkbox" checked={isKeyDate} onChange={(e) => setIsKeyDate(e.target.checked)} />
              Track as Key Date
            </label>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!name.trim()}
            onClick={handleSave}
            className="rounded-md bg-[#0070e0] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5] disabled:opacity-50"
          >
            Save task
          </button>
        </div>
      </div>
    </div>
  );
};

export const TimeEntryModal: React.FC<{
  entry: CalendarEntry;
  onClose: () => void;
}> = ({ entry, onClose }) => {
  const { db, addTimeEntry } = useCalendar();
  const existingEntries = db.timeEntries.filter((t) => t.calendarEntryId === entry.id);
  const defaultHours = Math.max(
    0.25,
    Math.round(((new Date(entry.endAt).getTime() - new Date(entry.startAt).getTime()) / 3600000) * 100) / 100
  );

  const eventDateYmd = entry.startAt.slice(0, 10);
  const isLocked = Boolean(
    db.settings.activityLockDate && eventDateYmd <= db.settings.activityLockDate
  );

  const [hours, setHours] = useState(defaultHours);
  const [rate, setRate] = useState(350);
  const [note, setNote] = useState(entry.summary);
  const [billable, setBillable] = useState(true);

  const handleSave = () => {
    if (isLocked || hours <= 0) return;
    addTimeEntry({
      id: createId('te'),
      calendarEntryId: entry.id,
      matterId: entry.matterId,
      userId: db.currentUserId,
      date: eventDateYmd,
      quantityHours: hours,
      ratePerHour: rate,
      note: note.trim() || entry.summary,
      billable,
      createdAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-semibold text-slate-900">Time entries — {entry.summary}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {existingEntries.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Recorded Time ({existingEntries.length})
              </div>
              {existingEntries.map((te) => (
                <div
                  key={te.id}
                  className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <div className="font-medium text-slate-800">{te.note}</div>
                    <div className="text-[11px] text-slate-500">
                      {te.date} · {te.billable ? 'Billable' : 'Non-billable'}
                    </div>
                  </div>
                  <div className="text-right font-semibold text-slate-900">
                    {te.quantityHours.toFixed(2)}h
                    <div className="text-[10px] font-normal text-slate-500">
                      ${(te.quantityHours * te.ratePerHour).toFixed(2)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {isLocked ? (
            <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                Time entries are locked on or before {db.settings.activityLockDate}.
              </span>
            </div>
          ) : (
            <div className="space-y-3 rounded-md border border-slate-200 p-3">
              <div className="font-semibold text-slate-800">Log new time entry</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-600">Duration (hours)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    value={hours}
                    onChange={(e) => setHours(Math.max(0.25, Number(e.target.value) || 0.25))}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-600">Rate ($/hr)</label>
                  <input
                    type="number"
                    min="0"
                    value={rate}
                    onChange={(e) => setRate(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">Description</label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-slate-700">
                  <input type="checkbox" checked={billable} onChange={(e) => setBillable(e.target.checked)} />
                  Billable ({format(new Date(entry.startAt), 'MMM d, yyyy')})
                </label>
                <button
                  type="button"
                  onClick={handleSave}
                  className="rounded-md bg-[#0070e0] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5]"
                >
                  Save time entry
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
