import type {
  CalendarDatabase,
  CalendarEntry,
  CalendarEventType,
  CalendarModel,
  CalendarSettings,
  CourtRuleSettings,
  MatterDocketRef,
  RecurrenceScope,
  SyncIntegrationState,
  TaskItem,
  TimeEntryItem,
} from '../types/calendar';
import { createInitialSeedDatabase } from './seedData';
import { truncateRRuleUntil } from '../utils/recurrence';

const STORAGE_KEY = 'legalhub_systems_calendar_db_v1';
const LEGACY_STORAGE_KEY = 'clio_personal_calendar_db_v1';

/**
 * Abstract repository contract so swapping localStorage for a real REST/GraphQL
 * database backend later only requires providing a new implementation.
 */
export interface CalendarRepository {
  loadDatabase(): CalendarDatabase;
  saveDatabase(db: CalendarDatabase): void;
  resetDatabase(): CalendarDatabase;
}

export class LocalStorageCalendarRepository implements CalendarRepository {
  loadDatabase(): CalendarDatabase {
    try {
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) {
        const seeded = createInitialSeedDatabase();
        this.saveDatabase(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw) as Partial<CalendarDatabase>;
      const fallback = createInitialSeedDatabase();
      return {
        ...fallback,
        ...parsed,
        settings: { ...fallback.settings, ...(parsed.settings ?? {}) },
        courtRuleSettings: { ...fallback.courtRuleSettings, ...(parsed.courtRuleSettings ?? {}) },
        syncState: { ...fallback.syncState, ...(parsed.syncState ?? {}) },
        feedConfig: { ...fallback.feedConfig, ...(parsed.feedConfig ?? {}) },
      };
    } catch {
      const seeded = createInitialSeedDatabase();
      this.saveDatabase(seeded);
      return seeded;
    }
  }

  saveDatabase(db: CalendarDatabase): void {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  resetDatabase(): CalendarDatabase {
    const seeded = createInitialSeedDatabase();
    this.saveDatabase(seeded);
    return seeded;
  }
}

export const defaultCalendarRepository: CalendarRepository = new LocalStorageCalendarRepository();

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function applyRecurringEntrySave(
  entries: CalendarEntry[],
  updated: CalendarEntry,
  scope: RecurrenceScope,
  occurrenceOriginalStart?: Date
): CalendarEntry[] {
  if (!updated.recurrenceRule && !updated.parentCalendarEntryId) {
    const exists = entries.some((e) => e.id === updated.id);
    return exists
      ? entries.map((e) => (e.id === updated.id ? { ...updated, updatedAt: new Date().toISOString() } : e))
      : [...entries, updated];
  }

  if (scope === 'all') {
    const targetId = updated.parentCalendarEntryId || updated.id;
    const exists = entries.some((e) => e.id === targetId);
    const nextEntry: CalendarEntry = {
      ...updated,
      id: targetId,
      parentCalendarEntryId: null,
      updatedAt: new Date().toISOString(),
    };
    return exists
      ? entries.map((e) => (e.id === targetId ? nextEntry : e))
      : [...entries, nextEntry];
  }

  const parentId = updated.parentCalendarEntryId || updated.id;
  const parent = entries.find((e) => e.id === parentId);
  if (!parent || !occurrenceOriginalStart) {
    return entries.map((e) => (e.id === updated.id ? updated : e));
  }

  const occDay = occurrenceOriginalStart.toISOString().slice(0, 10);

  if (scope === 'single') {
    const nextParent: CalendarEntry = {
      ...parent,
      exdates: Array.from(new Set([...parent.exdates, occDay])),
      updatedAt: new Date().toISOString(),
    };
    const detached: CalendarEntry = {
      ...updated,
      id: createId('entry'),
      parentCalendarEntryId: parent.id,
      recurrenceRule: null,
      exdates: [],
      updatedAt: new Date().toISOString(),
    };
    return [...entries.map((e) => (e.id === parent.id ? nextParent : e)), detached];
  }

  // scope === 'future'
  const parentStartDay = parent.startAt.slice(0, 10);
  if (parentStartDay >= occDay) {
    return entries.map((e) =>
      e.id === parent.id ? { ...updated, id: parent.id, updatedAt: new Date().toISOString() } : e
    );
  }
  const truncatedRule = parent.recurrenceRule
    ? truncateRRuleUntil(parent.recurrenceRule, occurrenceOriginalStart)
    : null;
  const nextParent: CalendarEntry = {
    ...parent,
    recurrenceRule: truncatedRule,
    updatedAt: new Date().toISOString(),
  };
  const newSeries: CalendarEntry = {
    ...updated,
    id: createId('entry'),
    parentCalendarEntryId: null,
    exdates: [],
    updatedAt: new Date().toISOString(),
  };
  return [...entries.map((e) => (e.id === parent.id ? nextParent : e)), newSeries];
}

export function applyRecurringEntryDelete(
  entries: CalendarEntry[],
  entryId: string,
  scope: RecurrenceScope,
  occurrenceStart?: Date
): CalendarEntry[] {
  const target = entries.find((e) => e.id === entryId);
  if (!target) return entries;

  if (scope === 'all' || !target.recurrenceRule || !occurrenceStart) {
    return entries.filter((e) => e.id !== entryId && e.parentCalendarEntryId !== entryId);
  }

  const occDay = occurrenceStart.toISOString().slice(0, 10);
  if (scope === 'single') {
    return entries.map((e) =>
      e.id === entryId
        ? { ...e, exdates: Array.from(new Set([...e.exdates, occDay])), updatedAt: new Date().toISOString() }
        : e
    );
  }

  // scope === 'future'
  const parentStartDay = target.startAt.slice(0, 10);
  if (parentStartDay >= occDay) {
    return entries.filter((e) => e.id !== entryId && e.parentCalendarEntryId !== entryId);
  }

  return entries.map((e) =>
    e.id === entryId
      ? {
          ...e,
          recurrenceRule: e.recurrenceRule ? truncateRRuleUntil(e.recurrenceRule, occurrenceStart) : null,
          updatedAt: new Date().toISOString(),
        }
      : e
  );
}

export type CalendarDatabaseMutations = {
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
};
