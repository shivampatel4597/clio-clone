import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { addDays, endOfDay, startOfDay } from 'date-fns';
import type {
  CalendarDatabase,
  CalendarEntry,
  CalendarEventType,
  CalendarModel,
  CalendarSettings,
  CalendarViewMode,
  CourtRuleSettings,
  ExpandedCalendarItem,
  MatterDocketRef,
  RecurrenceScope,
  SyncIntegrationState,
  TaskItem,
  TimeEntryItem,
} from '../types/calendar';
import {
  applyRecurringEntryDelete,
  applyRecurringEntrySave,
  createId,
  defaultCalendarRepository,
} from '../services/calendarRepository';
import { expandRecurrenceDates } from '../utils/recurrence';
import { getViewDateRange, toProfileWallDate } from '../utils/dateUtils';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  text: string;
}

interface CalendarContextValue {
  db: CalendarDatabase;
  currentDate: Date;
  currentView: CalendarViewMode;
  selectedEventTypeIds: string[]; // 'none' or eventTypeId
  toasts: ToastMessage[];
  setCurrentDate: (d: Date) => void;
  setCurrentView: (v: CalendarViewMode) => void;
  toggleEventTypeFilter: (id: string) => void;
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
  sortedCalendars: CalendarModel[];
  expandedItems: ExpandedCalendarItem[];
  todayAgendaItems: ExpandedCalendarItem[];
  updateCalendar: (cal: CalendarModel) => void;
  addCalendar: (cal: CalendarModel) => void;
  toggleAllCalendars: (visible: boolean) => void;
  saveEventTypesBulk: (types: CalendarEventType[]) => void;
  deleteEventType: (id: string) => void;
  saveEntry: (entry: CalendarEntry, scope?: RecurrenceScope, occurrenceOriginalStart?: Date) => void;
  deleteEntry: (entryId: string, scope?: RecurrenceScope, occurrenceStart?: Date) => void;
  updateTask: (task: TaskItem) => void;
  deleteTask: (taskId: string) => void;
  addTimeEntry: (te: TimeEntryItem) => void;
  updateSettings: (settings: CalendarSettings) => void;
  updateCourtRuleSettings: (settings: CourtRuleSettings) => void;
  createCourtRuleDocket: (docket: MatterDocketRef, entries: CalendarEntry[]) => void;
  applyCourtRuleCascade: (entryId: string, newStartIso: string, selectedRelatedIds: string[], deltaMs: number) => void;
  updateSyncState: (sync: SyncIntegrationState) => void;
  regenerateFeedToken: () => void;
  resetDemoData: () => void;
}

const CalendarContext = createContext<CalendarContextValue | null>(null);

export const CalendarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<CalendarDatabase>(() => defaultCalendarRepository.loadDatabase());
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [currentView, setCurrentView] = useState<CalendarViewMode>('week');
  const [selectedEventTypeIds, setSelectedEventTypeIds] = useState<string[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const updateDb = useCallback((updater: (prev: CalendarDatabase) => CalendarDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      defaultCalendarRepository.saveDatabase(next);
      return next;
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastMessage['type'], text: string) => {
      const id = createId('toast');
      setToasts((prev) => [...prev, { id, type, text }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  // Sync URL query params on load (?date=YYYY-MM-DD&view=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const dateParam = params.get('date');
    const viewParam = params.get('view') as CalendarViewMode | null;
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const [y, m, d] = dateParam.split('-').map(Number);
      setCurrentDate(new Date(y, m - 1, d));
    }
    if (viewParam && ['agenda', 'day', 'week', 'workWeek', 'month'].includes(viewParam)) {
      setCurrentView(viewParam);
    }
  }, []);

  const sortedCalendars = useMemo(() => {
    const cals = [...db.calendars];
    if (db.settings.sortOrder === 'alphabetical') {
      return cals.sort((a, b) => a.name.localeCompare(b.name));
    }
    return cals.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [db.calendars, db.settings.sortOrder]);

  const toggleEventTypeFilter = useCallback((id: string) => {
    setSelectedEventTypeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const expandRangeItems = useCallback(
    (rangeStart: Date, rangeEnd: Date): ExpandedCalendarItem[] => {
      const visibleCals = new Map<string, CalendarModel>();
      for (const cal of db.calendars) {
        if (cal.visible) visibleCals.set(cal.id, cal);
      }

      const eventTypesMap = new Map(db.eventTypes.map((et) => [et.id, et]));
      const mattersMap = new Map(db.matters.map((m) => [m.id, m]));
      const docketsMap = new Map(db.dockets.map((d) => [d.id, d]));
      const profileTz = db.settings.userTimeZone;

      const items: ExpandedCalendarItem[] = [];

      // 1. Expand Calendar Entries (including recurring series + attendee calendars)
      for (const entry of db.entries) {
        // An entry appears on its owning calendar AND any visible attendee Calendar (e.g. Firm)
        const targetCalIds = new Set<string>([entry.calendarId]);
        for (const att of entry.attendees) {
          if (att.type === 'Calendar') targetCalIds.add(att.id);
        }

        const eventType = entry.eventTypeId ? eventTypesMap.get(entry.eventTypeId) ?? null : null;
        if (selectedEventTypeIds.length > 0) {
          const matchKey = eventType ? eventType.id : 'none';
          if (!selectedEventTypeIds.includes(matchKey)) continue;
        }

        const baseStart = toProfileWallDate(entry.startAt, profileTz, entry.allDay);
        const baseEnd = toProfileWallDate(entry.endAt, profileTz, entry.allDay);
        const durationMs = Math.max(entry.allDay ? 86399000 : 15 * 60000, baseEnd.getTime() - baseStart.getTime());

        const occurrenceStarts: Date[] = entry.recurrenceRule
          ? expandRecurrenceDates(
              entry.recurrenceRule,
              baseStart,
              addDays(rangeStart, -1),
              addDays(rangeEnd, 1),
              entry.exdates
            )
          : [baseStart];

        for (const occStart of occurrenceStarts) {
          const occEnd = new Date(occStart.getTime() + durationMs);
          if (occEnd < rangeStart || occStart > rangeEnd) continue;

          for (const calId of targetCalIds) {
            const cal = visibleCals.get(calId);
            if (!cal) continue;

            const effectivePerm = cal.permission;
            const isBusyRedacted =
              effectivePerm === 'limited_viewer' ||
              (entry.visibility === 'free_busy' && effectivePerm === 'viewer');
            const isReadOnly =
              effectivePerm === 'viewer' ||
              effectivePerm === 'limited_viewer' ||
              calId !== entry.calendarId;

            items.push({
              instanceId: entry.recurrenceRule
                ? `${calId}|${entry.id}-${occStart.toISOString().slice(0, 10)}`
                : `${calId}|${entry.id}`,
              sourceId: entry.id,
              parentSourceId: entry.parentCalendarEntryId ?? null,
              sourceKind: 'calendar-entry',
              calendarId: calId,
              calendarColor: cal.color,
              calendarName: cal.name,
              title: isBusyRedacted ? 'Busy' : entry.summary,
              start: occStart,
              end: occEnd,
              allDay: entry.allDay,
              isRecurring: Boolean(entry.recurrenceRule || entry.parentCalendarEntryId),
              recurrenceRule: entry.recurrenceRule,
              permission: effectivePerm,
              visibility: entry.visibility,
              isReadOnly,
              isBusyRedacted,
              eventType,
              matter: entry.matterId ? mattersMap.get(entry.matterId) ?? null : null,
              matterDocket: entry.matterDocketId ? docketsMap.get(entry.matterDocketId) ?? null : null,
              courtRule: entry.courtRule,
              entryRef: entry,
            });
          }
        }
      }

      // 2. Expand Tasks & Statute of Limitations virtual calendars (when no event-type filter hides them, or always unless filtered out)
      if (selectedEventTypeIds.length === 0 || selectedEventTypeIds.includes('none')) {
        for (const task of db.tasks) {
          const calId = task.statuteOfLimitations ? 'Statute of Limitations' : 'Tasks';
          const cal = visibleCals.get(calId);
          if (!cal) continue;

          const [y, m, d] = task.dueAt.split('-').map(Number);
          const tStart = new Date(y, m - 1, d, 0, 0, 0, 0);
          const tEnd = new Date(y, m - 1, d, 23, 59, 59, 0);
          if (tEnd < rangeStart || tStart > rangeEnd) continue;

          const matter = task.matterId ? mattersMap.get(task.matterId) ?? null : null;
          items.push({
            instanceId: `${calId}|${task.id}`,
            sourceId: task.id,
            sourceKind: task.statuteOfLimitations ? 'statute-of-limitations' : 'task',
            calendarId: calId,
            calendarColor: cal.color,
            calendarName: cal.name,
            title: task.statuteOfLimitations && matter ? matter.displayNumber : task.name,
            start: tStart,
            end: tEnd,
            allDay: true,
            isRecurring: false,
            recurrenceRule: null,
            permission: 'owner',
            visibility: 'public',
            isReadOnly: true,
            isBusyRedacted: false,
            matter,
            courtRule: false,
            taskRef: task,
          });
        }
      }

      return items.sort((a, b) => a.start.getTime() - b.start.getTime());
    },
    [db.calendars, db.dockets, db.entries, db.eventTypes, db.matters, db.settings.userTimeZone, db.tasks, selectedEventTypeIds]
  );

  const expandedItems = useMemo(() => {
    const { start, end } = getViewDateRange(currentDate, currentView);
    return expandRangeItems(start, end);
  }, [currentDate, currentView, expandRangeItems]);

  const todayAgendaItems = useMemo(() => {
    const now = new Date();
    return expandRangeItems(startOfDay(now), endOfDay(now)).filter(
      (i) => i.sourceKind === 'calendar-entry'
    );
  }, [expandRangeItems]);

  const updateCalendar = useCallback(
    (cal: CalendarModel) => {
      updateDb((prev) => ({
        ...prev,
        calendars: prev.calendars.map((c) => (c.id === cal.id ? cal : c)),
      }));
    },
    [updateDb]
  );

  const addCalendar = useCallback(
    (cal: CalendarModel) => {
      updateDb((prev) => ({
        ...prev,
        calendars: [...prev.calendars, cal],
      }));
      pushToast('success', `Calendar "${cal.name}" created.`);
    },
    [pushToast, updateDb]
  );

  const toggleAllCalendars = useCallback(
    (visible: boolean) => {
      updateDb((prev) => ({
        ...prev,
        calendars: prev.calendars.map((c) => ({ ...c, visible })),
      }));
    },
    [updateDb]
  );

  const saveEventTypesBulk = useCallback(
    (types: CalendarEventType[]) => {
      updateDb((prev) => ({
        ...prev,
        eventTypes: types.map((t) => ({
          ...t,
          id: t.id || createId('et'),
          etag: createId('etag'),
        })),
      }));
      pushToast('success', 'Event types updated.');
    },
    [pushToast, updateDb]
  );

  const deleteEventType = useCallback(
    (id: string) => {
      updateDb((prev) => ({
        ...prev,
        eventTypes: prev.eventTypes.filter((et) => et.id !== id),
        entries: prev.entries.map((e) => (e.eventTypeId === id ? { ...e, eventTypeId: null } : e)),
      }));
      setSelectedEventTypeIds((prev) => prev.filter((x) => x !== id));
      pushToast('success', 'Event type deleted.');
    },
    [pushToast, updateDb]
  );

  const saveEntry = useCallback(
    (entry: CalendarEntry, scope: RecurrenceScope = 'all', occurrenceOriginalStart?: Date) => {
      const isNew = !db.entries.some((e) => e.id === entry.id);
      updateDb((prev) => ({
        ...prev,
        entries: applyRecurringEntrySave(prev.entries, entry, scope, occurrenceOriginalStart),
      }));
      pushToast('success', isNew ? `Event "${entry.summary}" created.` : `Event "${entry.summary}" updated.`);
    },
    [db.entries, pushToast, updateDb]
  );

  const deleteEntry = useCallback(
    (entryId: string, scope: RecurrenceScope = 'all', occurrenceStart?: Date) => {
      const existing = db.entries.find((e) => e.id === entryId);
      updateDb((prev) => ({
        ...prev,
        entries: applyRecurringEntryDelete(prev.entries, entryId, scope, occurrenceStart),
      }));
      pushToast('success', existing ? `Event "${existing.summary}" deleted.` : 'Event deleted.');
    },
    [db.entries, pushToast, updateDb]
  );

  const updateTask = useCallback(
    (task: TaskItem) => {
      updateDb((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === task.id ? task : t)),
      }));
      pushToast('success', task.status === 'complete' ? `Task "${task.name}" marked complete.` : `Task "${task.name}" updated.`);
    },
    [pushToast, updateDb]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      const existing = db.tasks.find((t) => t.id === taskId);
      updateDb((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
      pushToast('success', existing ? `Task "${existing.name}" deleted.` : 'Task deleted.');
    },
    [db.tasks, pushToast, updateDb]
  );

  const addTimeEntry = useCallback(
    (te: TimeEntryItem) => {
      updateDb((prev) => ({
        ...prev,
        timeEntries: [te, ...prev.timeEntries],
        entries: prev.entries.map((e) =>
          e.id === te.calendarEntryId ? { ...e, timeEntriesCount: e.timeEntriesCount + 1 } : e
        ),
      }));
      pushToast('success', `Recorded ${te.quantityHours.toFixed(2)}h time entry.`);
    },
    [pushToast, updateDb]
  );

  const updateSettings = useCallback(
    (settings: CalendarSettings) => {
      updateDb((prev) => ({ ...prev, settings }));
    },
    [updateDb]
  );

  const updateCourtRuleSettings = useCallback(
    (courtRuleSettings: CourtRuleSettings) => {
      updateDb((prev) => ({ ...prev, courtRuleSettings }));
      pushToast('success', 'Court rule settings updated.');
    },
    [pushToast, updateDb]
  );

  const createCourtRuleDocket = useCallback(
    (docket: MatterDocketRef, entries: CalendarEntry[]) => {
      updateDb((prev) => ({
        ...prev,
        dockets: [...prev.dockets, docket],
        entries: [...prev.entries, ...entries],
      }));
      pushToast('success', `Created court rule docket with ${entries.length} calculated deadline(s).`);
    },
    [pushToast, updateDb]
  );

  const applyCourtRuleCascade = useCallback(
    (entryId: string, newStartIso: string, selectedRelatedIds: string[], deltaMs: number) => {
      updateDb((prev) => ({
        ...prev,
        entries: prev.entries.map((e) => {
          if (e.id === entryId) {
            const dur = new Date(e.endAt).getTime() - new Date(e.startAt).getTime();
            const newEndIso = new Date(new Date(newStartIso).getTime() + dur).toISOString();
            return { ...e, startAt: newStartIso, endAt: newEndIso, updatedAt: new Date().toISOString() };
          }
          if (selectedRelatedIds.includes(e.id)) {
            return {
              ...e,
              startAt: new Date(new Date(e.startAt).getTime() + deltaMs).toISOString(),
              endAt: new Date(new Date(e.endAt).getTime() + deltaMs).toISOString(),
              updatedAt: new Date().toISOString(),
            };
          }
          return e;
        }),
      }));
      pushToast('success', `Updated court rule event and ${selectedRelatedIds.length} dependent deadline(s).`);
    },
    [pushToast, updateDb]
  );

  const updateSyncState = useCallback(
    (syncState: SyncIntegrationState) => {
      updateDb((prev) => ({ ...prev, syncState }));
    },
    [updateDb]
  );

  const regenerateFeedToken = useCallback(() => {
    const newUuid =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    updateDb((prev) => ({ ...prev, feedConfig: { feedTokenUuid: newUuid } }));
    pushToast('success', 'Regenerated private calendar feed URLs.');
  }, [pushToast, updateDb]);

  const resetDemoData = useCallback(() => {
    const fresh = defaultCalendarRepository.resetDatabase();
    setDb(fresh);
    setSelectedEventTypeIds([]);
    pushToast('info', 'Calendar localStorage database reset to default demo data.');
  }, [pushToast]);

  const value: CalendarContextValue = {
    db,
    currentDate,
    currentView,
    selectedEventTypeIds,
    toasts,
    setCurrentDate,
    setCurrentView,
    toggleEventTypeFilter,
    pushToast,
    dismissToast,
    sortedCalendars,
    expandedItems,
    todayAgendaItems,
    updateCalendar,
    addCalendar,
    toggleAllCalendars,
    saveEventTypesBulk,
    deleteEventType,
    saveEntry,
    deleteEntry,
    updateTask,
    deleteTask,
    addTimeEntry,
    updateSettings,
    updateCourtRuleSettings,
    createCourtRuleDocket,
    applyCourtRuleCascade,
    updateSyncState,
    regenerateFeedToken,
    resetDemoData,
  };

  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>;
};

export function useCalendar(): CalendarContextValue {
  const ctx = useContext(CalendarContext);
  if (!ctx) throw new Error('useCalendar must be used inside CalendarProvider');
  return ctx;
}
