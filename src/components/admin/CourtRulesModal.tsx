import React, { useState } from 'react';
import { addDays, format } from 'date-fns';
import { Gavel, X } from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { COURT_RULE_JURISDICTIONS, COURT_RULE_SERVICE_TYPES } from '../../constants/colors';
import { createId } from '../../services/calendarRepository';
import type { CalendarEntry } from '../../types/calendar';

export const CourtRulesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { db, createCourtRuleDocket, updateCourtRuleSettings } = useCalendar();
  const [tab, setTab] = useState<'generate' | 'defaults'>('generate');

  const [matterId, setMatterId] = useState(db.matters[0]?.id ?? '');
  const [jurisdiction, setJurisdiction] = useState(db.courtRuleSettings.defaultJurisdiction);
  const [serviceType, setServiceType] = useState(db.courtRuleSettings.defaultServiceType);
  const [triggerDesc, setTriggerDesc] = useState('Motion for Summary Judgment Served');
  const [triggerDate, setTriggerDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [calendarId, setCalendarId] = useState(db.courtRuleSettings.defaultCalendarId);

  // Defaults tab
  const [defJur, setDefJur] = useState(db.courtRuleSettings.defaultJurisdiction);
  const [defSvc, setDefSvc] = useState(db.courtRuleSettings.defaultServiceType);
  const [defCal, setDefCal] = useState(db.courtRuleSettings.defaultCalendarId);
  const [firmTime, setFirmTime] = useState(db.courtRuleSettings.firmDefaultStartTime);
  const [personalTime, setPersonalTime] = useState(db.courtRuleSettings.personalDefaultStartTime);

  const serviceExtraDays = serviceType.includes('Mail') ? 5 : serviceType.includes('Electronic') ? 2 : 0;

  const calculatedPreview = [
    { label: 'Opposition / Response Due', offsetDays: 14 + serviceExtraDays },
    { label: 'Reply Brief Due', offsetDays: 21 + serviceExtraDays },
    { label: 'Court Hearing Date', offsetDays: 28 + serviceExtraDays },
  ];

  const handleGenerateDocket = () => {
    const docketId = createId('docket');
    const matter = db.matters.find((m) => m.id === matterId);
    const docketName = `${matter ? matter.displayNumber : 'Matter'} — ${triggerDesc}`;
    const baseDate = new Date(`${triggerDate}T${personalTime}:00`);

    const entries: CalendarEntry[] = calculatedPreview.map((item) => {
      const start = addDays(baseDate, item.offsetDays);
      const end = new Date(start.getTime() + 30 * 60000);
      return {
        id: createId('entry'),
        etag: createId('etag'),
        summary: `${item.label} (${serviceType})`,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        allDay: false,
        startAtTimeZone: db.settings.userTimeZone,
        location: jurisdiction,
        description: `Calculated from trigger "${triggerDesc}" on ${triggerDate} (${serviceType}).`,
        recurrenceRule: null,
        exdates: [],
        visibility: 'public',
        permission: 'owner',
        calendarId,
        eventTypeId: db.eventTypes[0]?.id ?? null,
        matterId: matterId || null,
        matterDocketId: docketId,
        attendees: [],
        reminders: [],
        conferenceMeeting: null,
        courtRule: true,
        isKeyDate: true,
        keyDateCategory: 'deadline',
        timeEntriesCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    });

    createCourtRuleDocket(
      {
        id: docketId,
        name: docketName,
        jurisdictionName: jurisdiction,
        serviceType,
        triggerDescription: triggerDesc,
        triggerDate,
      },
      entries
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3.5">
          <div className="flex items-center gap-2">
            <Gavel className="h-4 w-4 text-rose-600" />
            <h2 className="text-base font-semibold text-slate-900">Court Rules & Deadlines</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 bg-slate-50 px-6 text-xs font-medium">
          <button
            type="button"
            onClick={() => setTab('generate')}
            className={`border-b-2 px-3 py-2.5 ${
              tab === 'generate' ? 'border-[#0070e0] text-[#0070e0]' : 'border-transparent text-slate-600'
            }`}
          >
            New Court Rule Trigger
          </button>
          <button
            type="button"
            onClick={() => setTab('defaults')}
            className={`border-b-2 px-3 py-2.5 ${
              tab === 'defaults' ? 'border-[#0070e0] text-[#0070e0]' : 'border-transparent text-slate-600'
            }`}
          >
            Default Settings
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
          {tab === 'generate' ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Matter</label>
                  <select
                    value={matterId}
                    onChange={(e) => setMatterId(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-2"
                  >
                    {db.matters.map((m) => (
                      <option key={m.id} value={m.id}>{m.displayNumber}: {m.description}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Save to Calendar</label>
                  <select
                    value={calendarId}
                    onChange={(e) => setCalendarId(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-2"
                  >
                    {db.calendars.filter((c) => !c.isVirtualTaskCalendar).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jurisdiction</label>
                  <select
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-2"
                  >
                    {COURT_RULE_JURISDICTIONS.map((j) => (
                      <option key={j} value={j}>{j}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Service Type</label>
                  <select
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-2"
                  >
                    {COURT_RULE_SERVICE_TYPES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Trigger Event</label>
                  <input
                    type="text"
                    value={triggerDesc}
                    onChange={(e) => setTriggerDesc(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Trigger Date</label>
                  <input
                    type="date"
                    value={triggerDate}
                    onChange={(e) => setTriggerDate(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-2"
                  />
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 font-semibold text-slate-800">
                  Calculated Deadlines Preview (+{serviceExtraDays}d service rule)
                </div>
                <ul className="space-y-1.5">
                  {calculatedPreview.map((p) => {
                    const dt = addDays(new Date(`${triggerDate}T12:00:00`), p.offsetDays);
                    return (
                      <li key={p.label} className="flex items-center justify-between rounded bg-white px-3 py-1.5 border border-slate-200">
                        <span className="font-medium text-slate-800">{p.label}</span>
                        <span className="text-slate-500">{format(dt, 'EEE, MMM d, yyyy')}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3.5 py-1.5">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleGenerateDocket}
                  className="rounded bg-[#0070e0] px-4 py-1.5 font-semibold text-white hover:bg-[#005bb5]"
                >
                  Create Court Rule Events
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Default Jurisdiction</label>
                  <select value={defJur} onChange={(e) => setDefJur(e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-2">
                    {COURT_RULE_JURISDICTIONS.map((j) => (
                      <option key={j} value={j}>{j}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Default Service Type</label>
                  <select value={defSvc} onChange={(e) => setDefSvc(e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-2">
                    {COURT_RULE_SERVICE_TYPES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Default Calendar</label>
                  <select value={defCal} onChange={(e) => setDefCal(e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-2">
                    {db.calendars.filter((c) => !c.isVirtualTaskCalendar).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Firm Default Start Time</label>
                  <input type="time" value={firmTime} onChange={(e) => setFirmTime(e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-2" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Personal Default Start Time</label>
                  <input type="time" value={personalTime} onChange={(e) => setPersonalTime(e.target.value)} className="w-full rounded border border-slate-300 px-2.5 py-2" />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3.5 py-1.5">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateCourtRuleSettings({
                      ...db.courtRuleSettings,
                      defaultJurisdiction: defJur,
                      defaultServiceType: defSvc,
                      defaultCalendarId: defCal,
                      firmDefaultStartTime: firmTime,
                      personalDefaultStartTime: personalTime,
                    });
                    onClose();
                  }}
                  className="rounded bg-[#0070e0] px-4 py-1.5 font-semibold text-white"
                >
                  Update Court Rules Settings
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
