import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  AlertCircle,
  Bell,
  Briefcase,
  Calendar as CalendarIcon,
  Copy,
  Flag,
  Lock,
  Mail,
  Plus,
  Repeat,
  Settings,
  Trash2,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import type {
  AttendeeNotificationChannel,
  CalendarAttendee,
  CalendarEntry,
  RecurrenceScope,
  ReminderItem,
  ReminderUnit,
} from '../../types/calendar';
import { createId } from '../../services/calendarRepository';
import { buildTimeStepOptions, fromProfileWallDateToIso, toProfileWallDate } from '../../utils/dateUtils';
import { getRecurrenceSummary } from '../../utils/recurrence';
import { RecurrenceModal } from './RecurrenceModal';
import { EventTypesModal } from './EventTypesModal';

export interface EventModalDraft {
  mode: 'create' | 'edit' | 'duplicate';
  entry?: CalendarEntry;
  recurrenceScope?: RecurrenceScope;
  occurrenceOriginalStart?: Date;
  prefillStart?: Date;
  prefillEnd?: Date;
  prefillCalendarId?: string;
}

interface EventModalProps {
  draft: EventModalDraft;
  onClose: () => void;
  onRequestDelete?: (entry: CalendarEntry) => void;
  onDuplicate?: (entry: CalendarEntry) => void;
}

const KEY_DATE_KEYWORDS: { pattern: RegExp; category: 'appearance' | 'deadline'; label: string }[] = [
  { pattern: /\b(hearing|trial|deposition|mediation|conference|arraignment)\b/i, category: 'appearance', label: 'Appearance' },
  { pattern: /\b(deadline|due|filing|statute|motion|discovery|response)\b/i, category: 'deadline', label: 'Deadline' },
];

export const EventModal: React.FC<EventModalProps> = ({
  draft,
  onClose,
  onRequestDelete,
  onDuplicate,
}) => {
  const { db, saveEntry, pushToast } = useCalendar();
  const profileTz = db.settings.userTimeZone;
  const timeOptions = useMemo(() => buildTimeStepOptions(), []);
  const currentUser = db.users.find((u) => u.id === db.currentUserId) ?? db.users[0];
  const firmCalendar = db.calendars.find((c) => c.type === 'AccountCalendar');

  const editableCalendars = useMemo(
    () =>
      db.calendars.filter(
        (c) => !c.isVirtualTaskCalendar && (c.permission === 'owner' || c.permission === 'editor')
      ),
    [db.calendars]
  );

  const initialStart = useMemo(() => {
    if (draft.occurrenceOriginalStart) return draft.occurrenceOriginalStart;
    if (draft.entry) return toProfileWallDate(draft.entry.startAt, profileTz, draft.entry.allDay);
    if (draft.prefillStart) return draft.prefillStart;
    const d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 1);
    return d;
  }, [draft, profileTz]);

  const initialEnd = useMemo(() => {
    if (draft.entry && draft.occurrenceOriginalStart) {
      const origStart = toProfileWallDate(draft.entry.startAt, profileTz, draft.entry.allDay);
      const origEnd = toProfileWallDate(draft.entry.endAt, profileTz, draft.entry.allDay);
      const dur = Math.max(30 * 60000, origEnd.getTime() - origStart.getTime());
      return new Date(draft.occurrenceOriginalStart.getTime() + dur);
    }
    if (draft.entry) return toProfileWallDate(draft.entry.endAt, profileTz, draft.entry.allDay);
    if (draft.prefillEnd) return draft.prefillEnd;
    return new Date(initialStart.getTime() + 30 * 60000);
  }, [draft, initialStart, profileTz]);

  const [title, setTitle] = useState(draft.entry?.summary ?? '');
  const [startDateStr, setStartDateStr] = useState(format(initialStart, 'yyyy-MM-dd'));
  const [startTimeStr, setStartTimeStr] = useState(format(initialStart, 'HH:mm'));
  const [endDateStr, setEndDateStr] = useState(format(initialEnd, 'yyyy-MM-dd'));
  const [endTimeStr, setEndTimeStr] = useState(format(initialEnd, 'HH:mm'));
  const [allDay, setAllDay] = useState(draft.entry?.allDay ?? false);
  const [recurrenceRule, setRecurrenceRule] = useState<string | null>(
    draft.mode === 'duplicate' ? null : draft.entry?.recurrenceRule ?? null
  );
  const [location, setLocation] = useState(draft.entry?.location ?? '');
  const [matterId, setMatterId] = useState<string>(draft.entry?.matterId ?? '');
  const [matterSearch, setMatterSearch] = useState('');
  const [calendarId, setCalendarId] = useState<string>(
    draft.entry?.calendarId ??
      draft.prefillCalendarId ??
      (editableCalendars.find((c) => c.id === db.settings.defaultCalendarId)?.id ??
        editableCalendars[0]?.id ??
        'cal-personal')
  );
  const [addToFirmCalendar, setAddToFirmCalendar] = useState<boolean>(() =>
    Boolean(
      firmCalendar &&
        draft.entry?.attendees.some((a) => a.type === 'Calendar' && a.id === firmCalendar.id)
    )
  );
  const [eventTypeId, setEventTypeId] = useState<string>(draft.entry?.eventTypeId ?? '');
  const [isPrivate, setIsPrivate] = useState<boolean>(draft.entry?.visibility === 'free_busy');
  const [isKeyDate, setIsKeyDate] = useState<boolean>(draft.entry?.isKeyDate ?? false);
  const [keyDateCategory, setKeyDateCategory] = useState<'appearance' | 'deadline'>(
    draft.entry?.keyDateCategory ?? 'appearance'
  );
  const [keyDateTouched, setKeyDateTouched] = useState(false);
  const [keyDateSuggested, setKeyDateSuggested] = useState<string | null>(null);
  const [description, setDescription] = useState(draft.entry?.description ?? '');
  const [zoomEnabled, setZoomEnabled] = useState<boolean>(
    Boolean(draft.entry?.conferenceMeeting?.type === 'zoom')
  );
  const [reminders, setReminders] = useState<ReminderItem[]>(() =>
    draft.entry?.reminders ? draft.entry.reminders.map((r) => ({ ...r })) : []
  );
  const [attendees, setAttendees] = useState<CalendarAttendee[]>(() =>
    draft.entry?.attendees
      ? draft.entry.attendees.filter((a) => !firmCalendar || a.id !== firmCalendar.id)
      : []
  );
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [dirty, setDirty] = useState(false);

  // Nested dialogs
  const [recurrenceModalOpen, setRecurrenceModalOpen] = useState(false);
  const [eventTypesModalOpen, setEventTypesModalOpen] = useState(false);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [notifyPromptOpen, setNotifyPromptOpen] = useState<{
    pendingEntry: CalendarEntry;
    andAnother: boolean;
  } | null>(null);

  const canEditRecurrence =
    draft.recurrenceScope !== 'single' && !draft.entry?.parentCalendarEntryId;

  const reminderRecipientOptions = useMemo(() => {
    const opts: { id: string; label: string; methodType: ReminderItem['methodType'] }[] = [
      { id: `${currentUser.id}-email`, label: 'Me (via email)', methodType: 'Email' },
      { id: `${currentUser.id}-popup`, label: 'Me (via popup)', methodType: 'Popup' },
    ];
    for (const u of db.users) {
      if (u.id !== currentUser.id && u.enabled) {
        opts.push({ id: `${u.id}-email`, label: `${u.name} (via email)`, methodType: 'Email' });
      }
    }
    for (const c of db.contacts) {
      if (c.clioConnectEnabled) {
        opts.push({
          id: `${c.id}-connect`,
          label: `${c.name} (LegalHub Connect)`,
          methodType: 'ClioForClientsPush',
        });
      }
    }
    return opts;
  }, [currentUser.id, db.contacts, db.users]);

  const filteredMatters = useMemo(() => {
    const q = matterSearch.trim().toLowerCase();
    return db.matters.filter(
      (m) =>
        m.status !== 'closed' &&
        (!q ||
          m.displayNumber.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          m.clientName.toLowerCase().includes(q))
    );
  }, [db.matters, matterSearch]);

  const attendeePool = useMemo(() => {
    const userOptions = db.users
      .filter((u) => u.enabled && u.defaultCalendarId !== calendarId)
      .map((u) => ({
        id: u.defaultCalendarId,
        type: 'Calendar' as const,
        name: u.name,
        email: u.email,
        userId: u.id,
        subtitle: `Firm user · ${u.email}`,
      }));
    const contactOptions = db.contacts.map((c) => ({
      id: c.id,
      type: 'Contact' as const,
      name: c.name,
      email: c.primaryEmail,
      subtitle: `Contact · ${c.primaryEmail || 'No email'}`,
    }));
    const q = attendeeSearch.trim().toLowerCase();
    return [...userOptions, ...contactOptions].filter(
      (opt) =>
        !attendees.some((a) => a.id === opt.id && a.type === opt.type) &&
        (!q || opt.name.toLowerCase().includes(q) || (opt.email ?? '').toLowerCase().includes(q))
    );
  }, [attendeeSearch, attendees, calendarId, db.contacts, db.users]);

  const suggestedAttendees = useMemo(() => {
    if (!matterId) return [];
    const matter = db.matters.find((m) => m.id === matterId);
    if (!matter) return [];
    return db.contacts.filter(
      (c) =>
        c.name.toLowerCase() === matter.clientName.toLowerCase() &&
        !attendees.some((a) => a.type === 'Contact' && a.id === c.id)
    );
  }, [attendees, db.contacts, db.matters, matterId]);

  const handleTitleBlur = () => {
    if (keyDateTouched || recurrenceRule || !title.trim()) return;
    for (const rule of KEY_DATE_KEYWORDS) {
      if (rule.pattern.test(title)) {
        setIsKeyDate(true);
        setKeyDateCategory(rule.category);
        setKeyDateSuggested(rule.label);
        return;
      }
    }
    setKeyDateSuggested(null);
  };

  const handleAddReminder = () => {
    setDirty(true);
    setReminders((prev) => [
      ...prev,
      {
        id: createId('rem'),
        subjectType: 'CalendarEntry',
        subjectId: draft.entry?.id ?? '',
        recipientId: reminderRecipientOptions[0].id,
        recipientLabel: reminderRecipientOptions[0].label,
        methodType: reminderRecipientOptions[0].methodType,
        durationValue: 10,
        durationUnit: 'minutes',
      },
    ]);
  };

  const handleAddAttendee = (opt: (typeof attendeePool)[number]) => {
    setDirty(true);
    if (!opt.email) {
      pushToast('warning', `${opt.name} has no email address and will not receive email invites.`);
    }
    setAttendees((prev) => [
      ...prev,
      {
        id: opt.id,
        type: opt.type,
        name: opt.name,
        email: opt.email,
        userId: 'userId' in opt ? opt.userId : undefined,
        enabled: true,
        notifyVia: 'email',
      },
    ]);
    setAttendeeSearch('');
  };

  const buildEntryPayload = (): CalendarEntry | null => {
    if (!title.trim()) {
      pushToast('error', 'Title is required.');
      return null;
    }
    const [sy, sm, sd] = startDateStr.split('-').map(Number);
    const [sh, smin] = allDay ? [0, 0] : startTimeStr.split(':').map(Number);
    const [ey, em, ed] = endDateStr.split('-').map(Number);
    const [eh, emin] = allDay ? [23, 59] : endTimeStr.split(':').map(Number);

    const wallStart = new Date(sy, sm - 1, sd, sh, smin, 0);
    let wallEnd = new Date(ey, em - 1, ed, eh, emin, allDay ? 59 : 0);
    if (wallEnd < wallStart) {
      wallEnd = new Date(wallStart.getTime() + 30 * 60000);
    }

    const finalAttendees = [...attendees];
    if (addToFirmCalendar && firmCalendar && calendarId !== firmCalendar.id) {
      finalAttendees.push({
        id: firmCalendar.id,
        type: 'Calendar',
        name: firmCalendar.name,
        enabled: true,
        notifyVia: 'email',
      });
    }

    const existingId = draft.mode === 'edit' && draft.entry ? draft.entry.id : createId('entry');
    const selectedCal = db.calendars.find((c) => c.id === calendarId);

    return {
      id: existingId,
      parentCalendarEntryId: draft.mode === 'edit' ? draft.entry?.parentCalendarEntryId ?? null : null,
      etag: createId('etag'),
      summary: title.trim(),
      startAt: fromProfileWallDateToIso(wallStart, profileTz, allDay, false),
      endAt: fromProfileWallDateToIso(wallEnd, profileTz, allDay, true),
      allDay,
      startAtTimeZone: profileTz,
      location: location.trim(),
      description: description.trim(),
      recurrenceRule: isKeyDate ? null : recurrenceRule,
      exdates: draft.mode === 'edit' ? draft.entry?.exdates ?? [] : [],
      visibility: isPrivate ? 'free_busy' : 'public',
      permission: selectedCal?.permission ?? 'owner',
      calendarId,
      eventTypeId: eventTypeId || null,
      matterId: matterId || null,
      attendees: finalAttendees,
      reminders: reminders.map((r) => ({ ...r, subjectId: existingId })),
      conferenceMeeting: zoomEnabled
        ? draft.entry?.conferenceMeeting ?? {
            id: createId('zoom'),
            type: 'zoom',
            joinUrl: `https://zoom.us/j/${Math.floor(10000000000 + Math.random() * 89999999999)}`,
          }
        : null,
      courtRule: draft.mode === 'edit' ? Boolean(draft.entry?.courtRule) : false,
      matterDocketId: draft.mode === 'edit' ? draft.entry?.matterDocketId ?? null : null,
      isKeyDate: !recurrenceRule && isKeyDate,
      keyDateCategory: !recurrenceRule && isKeyDate ? keyDateCategory : null,
      timeEntriesCount: draft.mode === 'edit' ? draft.entry?.timeEntriesCount ?? 0 : 0,
      createdAt: draft.mode === 'edit' && draft.entry ? draft.entry.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  };

  const commitSave = (entry: CalendarEntry, andAnother: boolean, notified: boolean) => {
    saveEntry(entry, draft.recurrenceScope ?? 'all', draft.occurrenceOriginalStart);
    if (notified && entry.attendees.length > 0) {
      pushToast('info', `Calendar invitation sent to ${entry.attendees.length} attendee(s).`);
    }
    if (andAnother) {
      setTitle('');
      setLocation('');
      setDescription('');
      setAttendees([]);
      setReminders([]);
      setRecurrenceRule(null);
      setIsKeyDate(false);
      setZoomEnabled(false);
      setDirty(false);
    } else {
      onClose();
    }
  };

  const handleSaveClick = (andAnother: boolean) => {
    const entry = buildEntryPayload();
    if (!entry) return;
    if (entry.attendees.some((a) => a.type === 'Contact' || a.type === 'Calendar')) {
      setNotifyPromptOpen({ pendingEntry: entry, andAnother });
      return;
    }
    commitSave(entry, andAnother, false);
  };

  const handleRequestClose = () => {
    if (dirty) setDiscardConfirmOpen(true);
    else onClose();
  };

  const modalTitle =
    draft.mode === 'edit'
      ? 'Edit event'
      : draft.mode === 'duplicate'
        ? 'Duplicate event'
        : 'New event';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">{modalTitle}</h2>
            {draft.entry?.courtRule && (
              <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                Court Rule
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close Modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Two-Column Body */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-12">
          {/* Left Column: Event Details */}
          <div className="space-y-4 text-xs md:col-span-7">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Title <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setDirty(true);
                }}
                onBlur={handleTitleBlur}
                placeholder="Enter event title (e.g., Client Consultation, Motion Hearing)"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-sky-500 focus:outline-none"
                autoFocus
              />
              {keyDateSuggested && (
                <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-700">
                  <Flag className="h-3 w-3" />
                  Key Date auto-detected as <strong>{keyDateSuggested}</strong> from title.
                </p>
              )}
            </div>

            {/* Start / End Time */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Start time <span className="text-rose-600">*</span>
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="date"
                    value={startDateStr}
                    onChange={(e) => {
                      setStartDateStr(e.target.value);
                      if (e.target.value > endDateStr) setEndDateStr(e.target.value);
                      setDirty(true);
                    }}
                    className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                  />
                  {!allDay && (
                    <select
                      value={startTimeStr}
                      onChange={(e) => {
                        setStartTimeStr(e.target.value);
                        setDirty(true);
                      }}
                      className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                    >
                      {timeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  End time <span className="text-rose-600">*</span>
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="date"
                    value={endDateStr}
                    min={startDateStr}
                    onChange={(e) => {
                      setEndDateStr(e.target.value);
                      setDirty(true);
                    }}
                    className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                  />
                  {!allDay && (
                    <select
                      value={endTimeStr}
                      onChange={(e) => {
                        setEndTimeStr(e.target.value);
                        setDirty(true);
                      }}
                      className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                    >
                      {timeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>

            {/* All Day, Repeat, Key Date */}
            <div className="flex flex-wrap items-center gap-4 pt-0.5">
              <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => {
                    setAllDay(e.target.checked);
                    setDirty(true);
                  }}
                />
                All Day
              </label>

              {canEditRecurrence && (
                <label
                  className={`flex items-center gap-2 font-medium ${
                    isKeyDate ? 'cursor-not-allowed text-slate-400' : 'cursor-pointer text-slate-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={isKeyDate}
                    checked={Boolean(recurrenceRule)}
                    onChange={(e) => {
                      setDirty(true);
                      if (e.target.checked) {
                        setRecurrenceModalOpen(true);
                      } else {
                        setRecurrenceRule(null);
                      }
                    }}
                  />
                  <Repeat className="h-3.5 w-3.5 text-slate-500" />
                  Repeat
                </label>
              )}

              <label
                className={`flex items-center gap-2 font-medium ${
                  recurrenceRule ? 'cursor-not-allowed text-slate-400' : 'cursor-pointer text-slate-700'
                }`}
                title={recurrenceRule ? 'Recurring events cannot be pinned as a Key Date' : undefined}
              >
                <input
                  type="checkbox"
                  disabled={Boolean(recurrenceRule)}
                  checked={isKeyDate}
                  onChange={(e) => {
                    setKeyDateTouched(true);
                    setIsKeyDate(e.target.checked);
                    if (!e.target.checked) setKeyDateSuggested(null);
                    setDirty(true);
                  }}
                />
                <Flag className="h-3.5 w-3.5 text-amber-600" />
                Key Date
              </label>

              {isKeyDate && !recurrenceRule && (
                <select
                  value={keyDateCategory}
                  onChange={(e) => setKeyDateCategory(e.target.value as 'appearance' | 'deadline')}
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                >
                  <option value="appearance">Appearance</option>
                  <option value="deadline">Deadline</option>
                </select>
              )}
            </div>

            {recurrenceRule && (
              <div className="flex items-center justify-between rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                <span>
                  <strong>Repeats:</strong> {getRecurrenceSummary(recurrenceRule)}
                </span>
                {canEditRecurrence && (
                  <button
                    type="button"
                    onClick={() => setRecurrenceModalOpen(true)}
                    className="font-semibold text-sky-700 hover:underline"
                  >
                    Edit
                  </button>
                )}
              </div>
            )}

            {/* Location + Zoom */}
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setDirty(true);
                }}
                placeholder="Address, courtroom, or meeting link"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="mt-1.5 flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5">
                {db.syncState.zoomConnected ? (
                  <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={zoomEnabled}
                      onChange={(e) => {
                        setZoomEnabled(e.target.checked);
                        setDirty(true);
                      }}
                    />
                    <Video className="h-3.5 w-3.5 text-sky-600" />
                    <span>Make it a Zoom video meeting</span>
                  </label>
                ) : (
                  <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Video className="h-3.5 w-3.5 text-slate-400" />
                    Connect to Zoom in Calendar Sync settings to add video meetings.
                  </span>
                )}
              </div>
            </div>

            {/* Matter */}
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Matter</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Briefcase className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={matterId}
                    onChange={(e) => {
                      setMatterId(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full rounded-md border border-slate-300 py-2 pl-8 pr-2 text-xs"
                  >
                    <option value="">Find a matter by matter name or client...</option>
                    {filteredMatters.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayNumber}: {m.description} ({m.clientName})
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={matterSearch}
                  onChange={(e) => setMatterSearch(e.target.value)}
                  placeholder="Filter matters..."
                  className="w-32 rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                />
              </div>
            </div>

            {/* Reminders */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                  <Bell className="h-3.5 w-3.5 text-slate-500" />
                  Reminders
                </label>
                <button
                  type="button"
                  onClick={handleAddReminder}
                  className="flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add new reminder
                </button>
              </div>
              {reminders.length > 0 && (
                <div className="space-y-1.5">
                  {reminders.map((rem, idx) => (
                    <div key={rem.id} className="flex flex-wrap items-center gap-1.5 rounded border border-slate-200 bg-slate-50 p-1.5">
                      <select
                        value={rem.recipientId}
                        onChange={(e) => {
                          const opt = reminderRecipientOptions.find((o) => o.id === e.target.value);
                          if (!opt) return;
                          setReminders((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? {
                                    ...r,
                                    recipientId: opt.id,
                                    recipientLabel: opt.label,
                                    methodType: opt.methodType,
                                  }
                                : r
                            )
                          );
                          setDirty(true);
                        }}
                        className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        {reminderRecipientOptions.map((o) => (
                          <option key={o.id} value={o.id}>{o.label}</option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min={0}
                        max={365}
                        value={rem.durationValue}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          setReminders((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, durationValue: val } : r))
                          );
                          setDirty(true);
                        }}
                        className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />

                      <select
                        value={rem.durationUnit}
                        onChange={(e) => {
                          const unit = e.target.value as ReminderUnit;
                          setReminders((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, durationUnit: unit } : r))
                          );
                          setDirty(true);
                        }}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="minutes">Minutes</option>
                        <option value="hours">Hours</option>
                        <option value="days">Days</option>
                        <option value="weeks">Weeks</option>
                      </select>
                      <span className="text-[11px] text-slate-500">Before</span>
                      <button
                        type="button"
                        onClick={() => {
                          setReminders((prev) => prev.filter((_, i) => i !== idx));
                          setDirty(true);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Remove reminder"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Save to calendar + Firm calendar + Event Type */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Save to this calendar <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <CalendarIcon className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={calendarId}
                    onChange={(e) => {
                      setCalendarId(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full rounded-md border border-slate-300 py-2 pl-8 pr-2 text-xs"
                  >
                    {editableCalendars.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="font-semibold text-slate-700">Event type</label>
                  <button
                    type="button"
                    onClick={() => setEventTypesModalOpen(true)}
                    className="flex items-center gap-1 text-[11px] font-medium text-sky-700 hover:underline"
                  >
                    <Settings className="h-3 w-3" />
                    Configure
                  </button>
                </div>
                <select
                  value={eventTypeId}
                  onChange={(e) => {
                    setEventTypeId(e.target.value);
                    setDirty(true);
                  }}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option value="">No Event Type</option>
                  {db.eventTypes.map((et) => (
                    <option key={et.id} value={et.id}>{et.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {firmCalendar && calendarId !== firmCalendar.id && (
              <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={addToFirmCalendar}
                  onChange={(e) => {
                    setAddToFirmCalendar(e.target.checked);
                    setDirty(true);
                  }}
                />
                Add this event to the Firm calendar as well as the selected calendar
              </label>
            )}

            <label className="flex cursor-pointer items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => {
                  setIsPrivate(e.target.checked);
                  setDirty(true);
                }}
              />
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              Mark as Private (Free/Busy only to limited viewers)
            </label>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setDirty(true);
                }}
                placeholder="Add agenda, notes, or call-in details..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Right Column: Invite Attendees */}
          <div className="flex flex-col space-y-4 border-t border-slate-200 pt-4 text-xs md:col-span-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <div>
              <label className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
                <UserPlus className="h-3.5 w-3.5 text-slate-500" />
                Invite attendees
              </label>
              <input
                type="text"
                value={attendeeSearch}
                onChange={(e) => setAttendeeSearch(e.target.value)}
                placeholder="Find firm users or contacts to invite..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-sky-500 focus:outline-none"
              />

              {attendeeSearch.trim() && (
                <div className="mt-1 max-h-40 overflow-y-auto rounded-md border border-slate-200 bg-white shadow-md">
                  {attendeePool.length === 0 ? (
                    <div className="px-3 py-2 text-slate-400">No matching users or contacts.</div>
                  ) : (
                    attendeePool.map((opt) => (
                      <button
                        key={`${opt.type}-${opt.id}`}
                        type="button"
                        onClick={() => handleAddAttendee(opt)}
                        className="flex w-full flex-col border-b border-slate-100 px-3 py-2 text-left last:border-b-0 hover:bg-sky-50"
                      >
                        <span className="font-semibold text-slate-800">{opt.name}</span>
                        <span className="text-[11px] text-slate-500">{opt.subtitle}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Selected Attendees List */}
            {attendees.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Invited ({attendees.length})
                </div>
                {attendees.map((att, idx) => (
                  <div
                    key={`${att.type}-${att.id}`}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-slate-800">{att.name}</div>
                      <div className="truncate text-[11px] text-slate-500">
                        {att.email || 'No email on file'}
                      </div>
                    </div>

                    <select
                      value={att.notifyVia}
                      onChange={(e) => {
                        const ch = e.target.value as AttendeeNotificationChannel;
                        setAttendees((prev) =>
                          prev.map((a, i) => (i === idx ? { ...a, notifyVia: ch } : a))
                        );
                        setDirty(true);
                      }}
                      className="rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                    >
                      <option value="email">Email</option>
                      <option value="co_counsel">LegalHub Co-Counsel</option>
                      <option value="sms">SMS</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        setAttendees((prev) => prev.filter((_, i) => i !== idx));
                        setDirty(true);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove ${att.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Suggested Attendees */}
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Suggested attendees
              </div>
              {suggestedAttendees.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  {matterId
                    ? 'All matter contacts are already invited.'
                    : 'Select a Matter to see suggested client attendees.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {suggestedAttendees.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        handleAddAttendee({
                          id: c.id,
                          type: 'Contact',
                          name: c.name,
                          email: c.primaryEmail,
                          subtitle: c.primaryEmail,
                        })
                      }
                      className="flex w-full items-center justify-between rounded border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:border-sky-400 hover:bg-sky-50"
                    >
                      <div>
                        <div className="font-medium text-slate-800">{c.name}</div>
                        <div className="text-[10px] text-slate-500">{c.primaryEmail}</div>
                      </div>
                      <span className="text-[11px] font-semibold text-sky-700">+ Add</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <div className="flex items-center gap-2">
            {draft.mode === 'edit' && draft.entry && onRequestDelete && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestDelete(draft.entry!);
                }}
                className="flex items-center gap-1 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
            {draft.mode === 'edit' &&
              draft.entry &&
              !draft.entry.recurrenceRule &&
              !draft.entry.courtRule &&
              onDuplicate && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDuplicate(draft.entry!);
                  }}
                  className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </button>
              )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRequestClose}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            {draft.mode === 'create' && (
              <button
                type="button"
                disabled={!title.trim()}
                onClick={() => handleSaveClick(true)}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Save and create another
              </button>
            )}
            <button
              type="button"
              disabled={!title.trim()}
              onClick={() => handleSaveClick(false)}
              className="rounded-md bg-[#0070e0] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5] disabled:opacity-50"
            >
              Save event
            </button>
          </div>
        </div>
      </div>

      {/* Nested Recurrence Modal */}
      {recurrenceModalOpen && (
        <RecurrenceModal
          initialRule={recurrenceRule}
          anchorDate={new Date(`${startDateStr}T12:00:00`)}
          onSave={(rule) => {
            setRecurrenceRule(rule);
            setIsKeyDate(false);
            setRecurrenceModalOpen(false);
            setDirty(true);
          }}
          onCancel={() => setRecurrenceModalOpen(false)}
        />
      )}

      {/* Nested Event Types Modal */}
      {eventTypesModalOpen && (
        <EventTypesModal onClose={() => setEventTypesModalOpen(false)} />
      )}

      {/* Unsaved Changes Guard */}
      {discardConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-2xl">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              Discard unsaved changes?
            </div>
            <p className="mb-4 text-xs text-slate-600">
              You have unsaved edits on this event. Closing now will discard them.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDiscardConfirmOpen(false)}
                className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attendee Email/SMS Notification Confirmation Modal */}
      {notifyPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-2xl">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Mail className="h-4 w-4 text-sky-600" />
              Send invitation notifications?
            </div>
            <p className="mb-4 text-xs text-slate-600">
              Would you like to send email/SMS notifications to the{' '}
              <strong>{notifyPromptOpen.pendingEntry.attendees.length}</strong> invited attendee(s)?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const { pendingEntry, andAnother } = notifyPromptOpen;
                  setNotifyPromptOpen(null);
                  commitSave(pendingEntry, andAnother, false);
                }}
                className="rounded border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Save without notifying
              </button>
              <button
                type="button"
                onClick={() => {
                  const { pendingEntry, andAnother } = notifyPromptOpen;
                  setNotifyPromptOpen(null);
                  commitSave(pendingEntry, andAnother, true);
                }}
                className="rounded bg-[#0070e0] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#005bb5]"
              >
                Save & notify
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
