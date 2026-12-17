import React, { useCallback, useState } from 'react';
import {
  CheckCircle2,
  Info,
  X,
  AlertTriangle,
  ArrowLeft,
  CheckSquare,
  Clock,
  Briefcase,
  LayoutDashboard,
  Contact,
  CalendarDays,
} from 'lucide-react';
import { CalendarProvider, useCalendar } from './context/CalendarContext';
import { TopHeader } from './components/layout/TopHeader';
import { LeftNavSidebar, type NavSectionId } from './components/layout/LeftNavSidebar';
import { CalendarToolbar, type AdminModalTarget } from './components/toolbar/CalendarToolbar';
import { CalendarSidebar } from './components/sidebar/CalendarSidebar';
import { AgendaView } from './components/scheduler/AgendaView';
import { TimeGridView } from './components/scheduler/TimeGridView';
import { MonthView } from './components/scheduler/MonthView';
import { EntryPopover } from './components/popovers/EntryPopover';
import { EventModal, type EventModalDraft } from './components/modals/EventModal';
import { RecurrenceScopeModal } from './components/modals/RecurrenceScopeModal';
import { EventTypesModal } from './components/modals/EventTypesModal';
import { EditTaskModal, TimeEntryModal } from './components/modals/TaskAndTimeModals';
import { CalendarAdminModal, type AdminTabId } from './components/admin/CalendarAdminModal';
import { CourtRulesModal } from './components/admin/CourtRulesModal';
import { CascadePreviewModal } from './components/admin/CascadePreviewModal';
import { PrintableCalendarView } from './components/print/PrintableCalendarView';
import { fromProfileWallDateToIso, toProfileWallDate } from './utils/dateUtils';
import type { CalendarEntry, ExpandedCalendarItem, TaskItem } from './types/calendar';

const CalendarWorkspace: React.FC = () => {
  const {
    db,
    currentView,
    todayAgendaItems,
    toasts,
    dismissToast,
    saveEntry,
    deleteEntry,
    updateTask,
    applyCourtRuleCascade,
  } = useCalendar();

  const [activeNav, setActiveNav] = useState<NavSectionId>('calendar');

  const [popoverState, setPopoverState] = useState<{
    item: ExpandedCalendarItem;
    rect: DOMRect;
  } | null>(null);

  const [eventModalDraft, setEventModalDraft] = useState<EventModalDraft | null>(null);
  const [recurrencePrompt, setRecurrencePrompt] = useState<{
    mode: 'edit' | 'delete';
    item: ExpandedCalendarItem;
  } | null>(null);

  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [timeEntryTarget, setTimeEntryTarget] = useState<CalendarEntry | null>(null);
  const [eventTypesOpen, setEventTypesOpen] = useState(false);

  const [adminModal, setAdminModal] = useState<{
    tab: AdminTabId;
    calendarId?: string;
  } | null>(null);
  const [courtRulesOpen, setCourtRulesOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);

  const [cascadePrompt, setCascadePrompt] = useState<{
    movedEntry: CalendarEntry;
    newStart: Date;
    deltaMs: number;
    relatedEntries: CalendarEntry[];
  } | null>(null);

  const openNewEvent = useCallback((start?: Date, end?: Date, calendarId?: string) => {
    setPopoverState(null);
    setEventModalDraft({
      mode: 'create',
      prefillStart: start,
      prefillEnd: end,
      prefillCalendarId: calendarId,
    });
  }, []);

  const handleOpenEditFromItem = useCallback((item: ExpandedCalendarItem) => {
    if (!item.entryRef) return;
    if (item.entryRef.recurrenceRule) {
      setRecurrencePrompt({ mode: 'edit', item });
    } else {
      setEventModalDraft({
        mode: 'edit',
        entry: item.entryRef,
        recurrenceScope: 'all',
      });
    }
  }, []);

  const handleOpenDeleteFromItem = useCallback(
    (item: ExpandedCalendarItem) => {
      if (!item.entryRef) return;
      if (item.entryRef.recurrenceRule) {
        setRecurrencePrompt({ mode: 'delete', item });
      } else {
        deleteEntry(item.entryRef.id, 'all');
      }
    },
    [deleteEntry]
  );

  const handleMoveEntry = useCallback(
    (item: ExpandedCalendarItem, newStart: Date, newEnd: Date, targetCalendarId?: string) => {
      const entry = item.entryRef;
      if (!entry) return;
      const tz = db.settings.userTimeZone;
      const newStartIso = fromProfileWallDateToIso(newStart, tz, entry.allDay, false);
      const newEndIso = fromProfileWallDateToIso(newEnd, tz, entry.allDay, true);

      if (entry.courtRule && entry.matterDocketId) {
        const oldStart = toProfileWallDate(entry.startAt, tz, entry.allDay);
        const deltaMs = newStart.getTime() - oldStart.getTime();
        if (Math.abs(deltaMs) >= 60000) {
          const related = db.entries.filter(
            (e) => e.matterDocketId === entry.matterDocketId && e.id !== entry.id
          );
          if (related.length > 0) {
            setCascadePrompt({
              movedEntry: entry,
              newStart,
              deltaMs,
              relatedEntries: related,
            });
            return;
          }
        }
      }

      saveEntry(
        {
          ...entry,
          startAt: newStartIso,
          endAt: newEndIso,
          calendarId: targetCalendarId ?? entry.calendarId,
          updatedAt: new Date().toISOString(),
        },
        'single',
        item.start
      );
    },
    [db.entries, db.settings.userTimeZone, saveEntry]
  );

  const handleOpenAdmin = (target: AdminModalTarget) => {
    if (target === 'court-rules') {
      setCourtRulesOpen(true);
    } else {
      setAdminModal({ tab: target });
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#e8effc]">
      <TopHeader
        onNewEvent={() => openNewEvent()}
        onSelectSearchItem={(item) => {
          setActiveNav('calendar');
          setPopoverState({
            item,
            rect: new DOMRect(window.innerWidth / 2 - 180, 140, 200, 40),
          });
        }}
        onOpenSettings={() => setAdminModal({ tab: 'calendar-settings' })}
        onOpenTasksView={() => setActiveNav('tasks')}
        onOpenTimeView={() => setActiveNav('activities')}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LegalHub Systems Left Navigation Sidebar */}
        <LeftNavSidebar
          activeNav={activeNav}
          onSelectNav={setActiveNav}
          onOpenSettings={() => setAdminModal({ tab: 'calendar-settings' })}
        />

        {/* Soft Ice-Blue Framed Workspace Stage */}
        <div className="flex min-w-0 flex-1 p-2">
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#cfddf7] bg-white shadow-sm">
          {activeNav === 'calendar' && (
            <>
              <CalendarToolbar
                onNewEvent={() => openNewEvent()}
                onOpenAdmin={handleOpenAdmin}
                onOpenPrint={() => setPrintOpen(true)}
              />

              <main className="flex min-h-0 flex-1 overflow-hidden">
                <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                  {currentView === 'agenda' && (
                    <AgendaView
                      onSelectItem={(item, el) =>
                        setPopoverState({ item, rect: el.getBoundingClientRect() })
                      }
                    />
                  )}

                  {(currentView === 'day' || currentView === 'week' || currentView === 'workWeek') && (
                    <TimeGridView
                      onSelectItem={(item, el) =>
                        setPopoverState({ item, rect: el.getBoundingClientRect() })
                      }
                      onCreateFromSlot={(start, end, calId) => openNewEvent(start, end, calId)}
                      onMoveEntry={handleMoveEntry}
                    />
                  )}

                  {currentView === 'month' && (
                    <MonthView
                      onSelectItem={(item, el) =>
                        setPopoverState({ item, rect: el.getBoundingClientRect() })
                      }
                      onCreateFromSlot={(start, end) => openNewEvent(start, end)}
                    />
                  )}
                </div>

                <CalendarSidebar
                  onEditCalendar={(calId) =>
                    setAdminModal({ tab: 'calendar-sharing', calendarId: calId })
                  }
                  onManageEventTypes={() => setEventTypesOpen(true)}
                />
              </main>
            </>
          )}

          {activeNav === 'dashboard' && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <LayoutDashboard className="h-5 w-5 text-[#0e42b8]" />
                  <div>
                    <h1 className="text-base font-semibold text-slate-900">Practice Dashboard</h1>
                    <p className="text-xs text-slate-500">
                      Daily overview, KPIs &amp; Today&apos;s Agenda across LegalHub Systems
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNav('calendar')}
                  className="flex items-center gap-1.5 rounded-lg bg-[#0e42b8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0a3394]"
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  Open Calendar
                </button>
              </div>

              <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#dbe5f7] bg-[#f5f8ff] p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0e42b8]">
                    Today&apos;s Agenda
                  </div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{todayAgendaItems.length}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Scheduled items</div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                    Open Tasks
                  </div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">
                    {db.tasks.filter((t) => t.status !== 'complete').length}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Pending deadlines</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    Active Matters
                  </div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{db.matters.length}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Case hubs tracked</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                    Billable Hours
                  </div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">
                    {db.timeEntries.reduce((acc, te) => acc + te.quantityHours, 0).toFixed(2)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Logged via Calendar</div>
                </div>
              </div>

              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Today&apos;s Scheduled Events
              </h2>
              <div className="space-y-2">
                {todayAgendaItems.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                    No events scheduled for today.
                  </div>
                ) : (
                  todayAgendaItems.map((item) => (
                    <div
                      key={item.instanceId}
                      onClick={() => setActiveNav('calendar')}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-xs hover:bg-[#f5f8ff]"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: item.calendarColor }}
                        />
                        <div>
                          <div className="font-semibold text-slate-900">{item.title}</div>
                          <div className="text-slate-500">{item.calendarName}</div>
                        </div>
                      </div>
                      <span className="font-medium text-[#0e42b8]">View in Calendar →</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeNav === 'contacts' && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Contact className="h-5 w-5 text-[#0e42b8]" />
                  <h1 className="text-base font-semibold text-slate-900">Contacts Directory</h1>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNav('calendar')}
                  className="flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Calendar
                </button>
              </div>
              <div className="space-y-2">
                {db.contacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{c.name}</div>
                      <div className="text-slate-500">
                        {c.type}
                        {c.primaryEmail ? ` · ${c.primaryEmail}` : ''}
                        {c.phoneNumber ? ` · ${c.phoneNumber}` : ''}
                      </div>
                    </div>
                    {c.clioConnectEnabled && (
                      <span className="rounded bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                        LegalHub Connect
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeNav === 'tasks' && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-[#059669]" />
                  <h1 className="text-base font-semibold text-slate-900">Tasks &amp; Deadlines</h1>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNav('calendar')}
                  className="flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Calendar
                </button>
              </div>
              <div className="space-y-2">
                {db.tasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-xs hover:bg-slate-50"
                  >
                    <div>
                      <div className={`font-semibold text-slate-900 ${t.status === 'complete' ? 'line-through text-slate-400' : ''}`}>
                        {t.name}
                      </div>
                      <div className="text-slate-500">
                        Due: {t.dueAt} · Assignee: {t.assigneeName} · Priority: {t.priority}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {t.status !== 'complete' && (
                        <button
                          type="button"
                          onClick={() => updateTask({ ...t, status: 'complete' })}
                          className="rounded bg-[#0e42b8] px-2.5 py-1 font-semibold text-white hover:bg-[#0a3394]"
                        >
                          Complete
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditingTask(t)}
                        className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeNav === 'activities' && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-amber-700" />
                  <h1 className="text-base font-semibold text-slate-900">Activities — Billable Time &amp; Expenses</h1>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNav('calendar')}
                  className="flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Calendar
                </button>
              </div>
              <div className="space-y-2">
                {db.timeEntries.map((te) => (
                  <div
                    key={te.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{te.note}</div>
                      <div className="text-slate-500">
                        {te.date} · {te.billable ? 'Billable' : 'Non-billable'}
                      </div>
                    </div>
                    <div className="text-right font-semibold text-slate-900">
                      {te.quantityHours.toFixed(2)} hrs · ${(te.quantityHours * te.ratePerHour).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeNav === 'matters' && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-[#0e42b8]" />
                  <h1 className="text-base font-semibold text-slate-900">Matters</h1>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNav('calendar')}
                  className="flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Calendar
                </button>
              </div>
              <div className="space-y-2">
                {db.matters.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {m.displayNumber}: {m.description}
                      </div>
                      <div className="text-slate-500">
                        Client: {m.clientName} · Status: {m.status}
                        {m.statuteOfLimitationsDate ? ` · SOL: ${m.statuteOfLimitationsDate}` : ''}
                      </div>
                    </div>
                    <span className="rounded bg-[#eff6ff] px-2.5 py-1 font-medium text-[#0e42b8]">
                      {db.entries.filter((e) => e.matterId === m.id).length} events
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Entry / Task / Statute Popover */}
      {popoverState && (
        <EntryPopover
          item={popoverState.item}
          anchorRect={popoverState.rect}
          onClose={() => setPopoverState(null)}
          onEditEntry={handleOpenEditFromItem}
          onDuplicateEntry={(item) => {
            if (!item.entryRef) return;
            setEventModalDraft({
              mode: 'duplicate',
              entry: {
                ...item.entryRef,
                summary: `${item.entryRef.summary} (Copy)`,
                conferenceMeeting: null,
              },
            });
          }}
          onDeleteEntry={handleOpenDeleteFromItem}
          onEditTask={(item) => {
            if (item.taskRef) setEditingTask(item.taskRef);
          }}
          onOpenTimeEntry={(item) => {
            if (item.entryRef) setTimeEntryTarget(item.entryRef);
          }}
        />
      )}

      {/* New / Edit / Duplicate Event Modal */}
      {eventModalDraft && (
        <EventModal
          draft={eventModalDraft}
          onClose={() => setEventModalDraft(null)}
          onRequestDelete={(entry) => {
            if (entry.recurrenceRule) {
              setRecurrencePrompt({
                mode: 'delete',
                item: {
                  instanceId: `${entry.calendarId}|${entry.id}`,
                  sourceId: entry.id,
                  sourceKind: 'calendar-entry',
                  calendarId: entry.calendarId,
                  calendarColor: '#367B9C',
                  calendarName: '',
                  title: entry.summary,
                  start: eventModalDraft.occurrenceOriginalStart ?? new Date(entry.startAt),
                  end: new Date(entry.endAt),
                  allDay: entry.allDay,
                  isRecurring: true,
                  recurrenceRule: entry.recurrenceRule,
                  permission: entry.permission,
                  visibility: entry.visibility,
                  isReadOnly: false,
                  isBusyRedacted: false,
                  courtRule: entry.courtRule,
                  entryRef: entry,
                },
              });
            } else {
              deleteEntry(entry.id, 'all');
            }
          }}
          onDuplicate={(entry) =>
            setEventModalDraft({
              mode: 'duplicate',
              entry: {
                ...entry,
                summary: `${entry.summary} (Copy)`,
                conferenceMeeting: null,
              },
            })
          }
        />
      )}

      {/* Recurring Edit / Delete Scope Modal */}
      {recurrencePrompt && recurrencePrompt.item.entryRef && (
        <RecurrenceScopeModal
          mode={recurrencePrompt.mode}
          title={recurrencePrompt.item.title}
          onCancel={() => setRecurrencePrompt(null)}
          onConfirm={(scope) => {
            const target = recurrencePrompt;
            setRecurrencePrompt(null);
            if (target.mode === 'delete') {
              deleteEntry(target.item.entryRef!.id, scope, target.item.start);
            } else {
              setEventModalDraft({
                mode: 'edit',
                entry: target.item.entryRef,
                recurrenceScope: scope,
                occurrenceOriginalStart: target.item.start,
              });
            }
          }}
        />
      )}

      {editingTask && <EditTaskModal task={editingTask} onClose={() => setEditingTask(null)} />}

      {timeEntryTarget && (
        <TimeEntryModal entry={timeEntryTarget} onClose={() => setTimeEntryTarget(null)} />
      )}

      {eventTypesOpen && <EventTypesModal onClose={() => setEventTypesOpen(false)} />}

      {adminModal && (
        <CalendarAdminModal
          initialTab={adminModal.tab}
          initialCalendarId={adminModal.calendarId}
          onClose={() => setAdminModal(null)}
        />
      )}

      {courtRulesOpen && <CourtRulesModal onClose={() => setCourtRulesOpen(false)} />}

      {cascadePrompt && (
        <CascadePreviewModal
          movedEntry={cascadePrompt.movedEntry}
          newStart={cascadePrompt.newStart}
          deltaMs={cascadePrompt.deltaMs}
          relatedEntries={cascadePrompt.relatedEntries}
          onCancel={() => setCascadePrompt(null)}
          onApply={(selectedRelatedIds) => {
            const newIso = fromProfileWallDateToIso(
              cascadePrompt.newStart,
              db.settings.userTimeZone,
              cascadePrompt.movedEntry.allDay,
              false
            );
            applyCourtRuleCascade(
              cascadePrompt.movedEntry.id,
              newIso,
              selectedRelatedIds,
              cascadePrompt.deltaMs
            );
            setCascadePrompt(null);
          }}
        />
      )}

      {printOpen && <PrintableCalendarView onClose={() => setPrintOpen(false)} />}

      <div className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium shadow-lg ${
              t.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : t.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : t.type === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : 'border-sky-200 bg-sky-50 text-sky-900'
            }`}
          >
            {t.type === 'success' && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
            {t.type === 'warning' && <AlertTriangle className="h-4 w-4 text-amber-600" />}
            {(t.type === 'info' || t.type === 'error') && <Info className="h-4 w-4" />}
            <span>{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="ml-1 rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export function App() {
  return (
    <CalendarProvider>
      <CalendarWorkspace />
    </CalendarProvider>
  );
}

export default App;
