import React, { useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  Rss,
  Plus,
  RefreshCw,
  Settings,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { useCalendar } from '../../context/CalendarContext';
import { CLIO_COLOR_SWATCHES } from '../../constants/colors';
import { createId } from '../../services/calendarRepository';
import type {
  CalendarPermission,
  CalendarShare,
  CalendarSortOrder,
  ColorStripSource,
} from '../../types/calendar';
import { generateIcsFeed, triggerFileDownload } from '../../utils/icsExport';

export type AdminTabId =
  | 'add-calendar'
  | 'calendar-settings'
  | 'calendar-sharing'
  | 'calendar-sync'
  | 'calendar-feeds';

interface CalendarAdminModalProps {
  initialTab: AdminTabId;
  initialCalendarId?: string;
  onClose: () => void;
}

const TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'UTC',
];

export const CalendarAdminModal: React.FC<CalendarAdminModalProps> = ({
  initialTab,
  initialCalendarId,
  onClose,
}) => {
  const {
    db,
    addCalendar,
    updateCalendar,
    updateSettings,
    updateSyncState,
    regenerateFeedToken,
    pushToast,
  } = useCalendar();

  const [tab, setTab] = useState<AdminTabId>(initialTab);
  const currentUser = db.users.find((u) => u.id === db.currentUserId) ?? db.users[0];
  const nonVirtualCals = db.calendars.filter((c) => !c.isVirtualTaskCalendar);

  // Add Calendar State
  const [newCalName, setNewCalName] = useState('');
  const [newCalColor, setNewCalColor] = useState<string>(CLIO_COLOR_SWATCHES[7]);
  const [newCalShares, setNewCalShares] = useState<CalendarShare[]>([]);

  // Settings State
  const [sortOrder, setSortOrder] = useState<CalendarSortOrder>(db.settings.sortOrder);
  const [colorStripSource, setColorStripSource] = useState<ColorStripSource>(
    db.settings.colorStripSource
  );
  const [defaultCalId, setDefaultCalId] = useState(db.settings.defaultCalendarId);
  const [userTimeZone, setUserTimeZone] = useState(db.settings.userTimeZone);
  const [workStart, setWorkStart] = useState(db.settings.workDayStartHour);
  const [workEnd, setWorkEnd] = useState(db.settings.workDayEndHour);
  const [lockDate, setLockDate] = useState(db.settings.activityLockDate ?? '');

  // Sharing State
  const [selectedShareCalId, setSelectedShareCalId] = useState(
    initialCalendarId && nonVirtualCals.some((c) => c.id === initialCalendarId)
      ? initialCalendarId
      : nonVirtualCals[0]?.id ?? 'cal-personal'
  );
  const editingCal = nonVirtualCals.find((c) => c.id === selectedShareCalId) ?? nonVirtualCals[0];
  const [editingCalName, setEditingCalName] = useState(editingCal?.name ?? '');
  const [editingShares, setEditingShares] = useState<CalendarShare[]>(editingCal?.shares ?? []);

  const selectSharingCalendar = (id: string) => {
    setSelectedShareCalId(id);
    const found = nonVirtualCals.find((c) => c.id === id);
    if (found) {
      setEditingCalName(found.name);
      setEditingShares(found.shares.map((s) => ({ ...s })));
    }
  };

  const handleSaveNewCalendar = () => {
    if (!newCalName.trim()) {
      pushToast('error', 'Calendar name is required.');
      return;
    }
    addCalendar({
      id: createId('cal'),
      name: newCalName.trim(),
      color: newCalColor,
      visible: true,
      permission: 'owner',
      type: 'UserCalendar',
      ownerId: currentUser.id,
      ownerName: currentUser.name,
      createdAt: new Date().toISOString(),
      shares: [
        {
          id: createId('share'),
          principalType: 'user',
          principalId: currentUser.id,
          principalName: currentUser.name,
          permission: 'owner',
        },
        ...newCalShares,
      ],
    });
    onClose();
  };

  const handleSaveSettings = () => {
    updateSettings({
      ...db.settings,
      sortOrder,
      colorStripSource,
      defaultCalendarId: defaultCalId,
      userTimeZone,
      workDayStartHour: workStart,
      workDayEndHour: Math.max(workStart + 1, workEnd),
      activityLockDate: lockDate || null,
    });
    pushToast('success', 'Calendar settings saved.');
    onClose();
  };

  const handleSaveSharing = () => {
    if (!editingCal) return;
    updateCalendar({
      ...editingCal,
      name: editingCal.isDefaultPersonal ? editingCal.name : editingCalName.trim() || editingCal.name,
      shares: editingShares,
    });
    pushToast('success', `Updated sharing settings for "${editingCal.name}".`);
    onClose();
  };

  const handleDownloadIcs = (calendarId: string | 'all', calName: string) => {
    const mattersMap = new Map(db.matters.map((m) => [m.id, m]));
    const visibleIds = new Set(db.calendars.filter((c) => c.visible).map((c) => c.id));
    const entries =
      calendarId === 'all'
        ? db.entries.filter((e) => visibleIds.has(e.calendarId))
        : db.entries.filter((e) => e.calendarId === calendarId);
    const ics = generateIcsFeed(calName, entries, mattersMap);
    triggerFileDownload(
      `${calName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`,
      ics,
      'text/calendar;charset=utf-8'
    );
    pushToast('success', `Downloaded ${calName}.ics`);
  };

  const copyFeedUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      pushToast('success', 'Feed URL copied to clipboard.');
    } catch {
      pushToast('info', url);
    }
  };

  const renderShareRows = (
    list: CalendarShare[],
    setList: React.Dispatch<React.SetStateAction<CalendarShare[]>>
  ) => (
    <div className="space-y-2">
      {list.map((share, idx) => (
        <div key={share.id} className="flex flex-wrap items-center gap-2 rounded border border-slate-200 bg-slate-50 p-2">
          <select
            disabled={share.permission === 'owner'}
            value={
              share.principalType === 'user'
                ? `user:${share.principalId}`
                : share.principalType
            }
            onChange={(e) => {
              const v = e.target.value;
              setList((prev) =>
                prev.map((s, i) => {
                  if (i !== idx) return s;
                  if (v === 'all_manage_users') {
                    return { ...s, principalType: 'all_manage_users', principalId: undefined, principalName: 'All Manage Users' };
                  }
                  if (v === 'everyone_in_firm') {
                    return { ...s, principalType: 'everyone_in_firm', principalId: undefined, principalName: 'Everyone in the firm' };
                  }
                  const uid = v.replace('user:', '');
                  const u = db.users.find((x) => x.id === uid);
                  return { ...s, principalType: 'user', principalId: uid, principalName: u?.name ?? 'User' };
                })
              );
            }}
            className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs disabled:bg-slate-100"
          >
            <option value="all_manage_users">All Manage Users</option>
            <option value="everyone_in_firm">Everyone in the firm</option>
            {db.users.map((u) => (
              <option key={u.id} value={`user:${u.id}`}>{u.name}</option>
            ))}
          </select>

          {share.permission === 'owner' ? (
            <span className="rounded bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
              Owner
            </span>
          ) : (
            <select
              value={share.permission}
              onChange={(e) =>
                setList((prev) =>
                  prev.map((s, i) =>
                    i === idx ? { ...s, permission: e.target.value as CalendarPermission } : s
                  )
                )
              }
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
              <option value="limited_viewer">Private (Free/Busy)</option>
            </select>
          )}

          {share.permission !== 'owner' && (
            <button
              type="button"
              onClick={() => setList((prev) => prev.filter((_, i) => i !== idx))}
              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              aria-label="Remove Permission"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ))}

      <button
        type="button"
        onClick={() =>
          setList((prev) => [
            ...prev,
            {
              id: createId('share'),
              principalType: 'everyone_in_firm',
              principalName: 'Everyone in the firm',
              permission: 'viewer',
            },
          ])
        }
        className="flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
      >
        <Plus className="h-3.5 w-3.5" />
        Add Calendar Share
      </button>
    </div>
  );

  const tabs: { id: AdminTabId; label: string; icon: React.ReactNode }[] = [
    { id: 'add-calendar', label: 'New Calendar', icon: <CalendarPlus className="h-3.5 w-3.5" /> },
    { id: 'calendar-settings', label: 'Settings', icon: <Settings className="h-3.5 w-3.5" /> },
    { id: 'calendar-sharing', label: 'Sharing', icon: <Share2 className="h-3.5 w-3.5" /> },
    { id: 'calendar-sync', label: 'Sync', icon: <RefreshCw className="h-3.5 w-3.5" /> },
    { id: 'calendar-feeds', label: 'Feeds (.ics)', icon: <Rss className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3.5">
          <h2 className="text-base font-semibold text-slate-900">Calendar Administration</h2>
          <button type="button" onClick={onClose} aria-label="Close modal" className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub-navigation tabs */}
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50 px-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
                tab === t.id
                  ? 'border-[#0070e0] text-[#0070e0]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
          {tab === 'add-calendar' && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Calendar Name *</label>
                <input
                  type="text"
                  value={newCalName}
                  onChange={(e) => setNewCalName(e.target.value)}
                  placeholder="e.g., Courtroom Schedule, Paralegal Team"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-semibold text-slate-700">Calendar Color</label>
                <div className="flex flex-wrap gap-1.5">
                  {CLIO_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewCalColor(hex)}
                      className={`flex h-6 w-6 items-center justify-center rounded ${
                        newCalColor === hex ? 'ring-2 ring-slate-900 ring-offset-1' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {newCalColor === hex && <Check className="h-3 w-3 text-white" />}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1.5 block font-semibold text-slate-700">Sharing Permissions</label>
                {renderShareRows(newCalShares, setNewCalShares)}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3.5 py-1.5">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveNewCalendar}
                  className="rounded bg-[#0070e0] px-4 py-1.5 font-semibold text-white hover:bg-[#005bb5]"
                >
                  Save New Calendar
                </button>
              </div>
            </div>
          )}

          {tab === 'calendar-settings' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Calendar Sort Order</label>
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as CalendarSortOrder)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    <option value="creation_date">Sort by calendar creation date</option>
                    <option value="alphabetical">Sort alphabetically</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Primary Event Color / Strip Source</label>
                  <select
                    value={colorStripSource}
                    onChange={(e) => setColorStripSource(e.target.value as ColorStripSource)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    <option value="event_type">Event type color (left strip)</option>
                    <option value="calendar">Calendar color (left strip)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Default Calendar</label>
                  <select
                    value={defaultCalId}
                    onChange={(e) => setDefaultCalId(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    {nonVirtualCals.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Profile Timezone</label>
                  <select
                    value={userTimeZone}
                    onChange={(e) => setUserTimeZone(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    {Array.from(new Set([userTimeZone, ...TIMEZONES])).map((tz) => (
                      <option key={tz} value={tz}>{tz}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Business Hours Range</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={22}
                      value={workStart}
                      onChange={(e) => setWorkStart(Number(e.target.value))}
                      className="w-20 rounded border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <span>to</span>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={workEnd}
                      onChange={(e) => setWorkEnd(Number(e.target.value))}
                      className="w-20 rounded border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Billing Lock Date (Optional)</label>
                  <input
                    type="date"
                    value={lockDate}
                    onChange={(e) => setLockDate(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3.5 py-1.5">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  className="rounded bg-[#0070e0] px-4 py-1.5 font-semibold text-white hover:bg-[#005bb5]"
                >
                  Update Calendar Settings
                </button>
              </div>
            </div>
          )}

          {tab === 'calendar-sharing' && editingCal && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Calendar</label>
                  <select
                    value={selectedShareCalId}
                    onChange={(e) => selectSharingCalendar(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    {nonVirtualCals.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Name</label>
                  <input
                    type="text"
                    disabled={Boolean(editingCal.isDefaultPersonal)}
                    value={editingCalName}
                    onChange={(e) => setEditingCalName(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-semibold text-slate-700">Sharing Permissions</label>
                {renderShareRows(editingShares, setEditingShares)}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3.5 py-1.5">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveSharing}
                  className="rounded bg-[#0070e0] px-4 py-1.5 font-semibold text-white hover:bg-[#005bb5]"
                >
                  Update Calendar
                </button>
              </div>
            </div>
          )}

          {tab === 'calendar-sync' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-4">
                <div>
                  <div className="font-semibold text-slate-900">Google Contacts & Calendars</div>
                  <div className="text-[11px] text-slate-500">
                    Two-way OAuth2 sync ({db.syncState.googleConnected ? `Connected as ${db.syncState.googleEmail}` : 'Not connected'})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSyncState({
                      ...db.syncState,
                      googleConnected: !db.syncState.googleConnected,
                      googleEmail: !db.syncState.googleConnected ? currentUser.email : undefined,
                      googleLastSync: new Date().toISOString(),
                    })
                  }
                  className={`rounded-md px-3 py-1.5 font-semibold ${
                    db.syncState.googleConnected
                      ? 'border border-rose-200 bg-rose-50 text-rose-700'
                      : 'bg-[#0070e0] text-white'
                  }`}
                >
                  {db.syncState.googleConnected ? 'Disconnect' : 'Sign in with Google'}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-4">
                <div>
                  <div className="font-semibold text-slate-900">Microsoft 365 Contacts & Calendars</div>
                  <div className="text-[11px] text-slate-500">
                    Microsoft Graph two-way sync ({db.syncState.microsoftConnected ? `Connected as ${db.syncState.microsoftEmail}` : 'Not connected'})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSyncState({
                      ...db.syncState,
                      microsoftConnected: !db.syncState.microsoftConnected,
                      microsoftEmail: !db.syncState.microsoftConnected ? currentUser.email : undefined,
                    })
                  }
                  className={`rounded-md px-3 py-1.5 font-semibold ${
                    db.syncState.microsoftConnected
                      ? 'border border-rose-200 bg-rose-50 text-rose-700'
                      : 'bg-[#0070e0] text-white'
                  }`}
                >
                  {db.syncState.microsoftConnected ? 'Disconnect' : 'Set up sync'}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-4">
                <div>
                  <div className="font-semibold text-slate-900">Zoom Calendar Integration</div>
                  <div className="text-[11px] text-slate-500">
                    Automatically generate Zoom meeting links from New Event.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSyncState({
                      ...db.syncState,
                      zoomConnected: !db.syncState.zoomConnected,
                    })
                  }
                  className={`rounded-md px-3 py-1.5 font-semibold ${
                    db.syncState.zoomConnected
                      ? 'border border-rose-200 bg-rose-50 text-rose-700'
                      : 'bg-[#0070e0] text-white'
                  }`}
                >
                  {db.syncState.zoomConnected ? 'Disconnect Zoom' : 'Sign in to Zoom'}
                </button>
              </div>
            </div>
          )}

          {tab === 'calendar-feeds' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-slate-600">
                  Subscribe via <code>webcal://</code> in Outlook/Apple Calendar or download live <code>.ics</code> files.
                </p>
                <button
                  type="button"
                  onClick={regenerateFeedToken}
                  className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  Regenerate token
                </button>
              </div>

              {[
                ...nonVirtualCals.map((c) => ({ id: c.id, label: c.name })),
                { id: 'all' as const, label: 'All visible calendars' },
              ].map((feed) => {
                const webcalUrl = `webcal://localhost/calendars/ical.ics?id=${db.feedConfig.feedTokenUuid}&view=${feed.id}`;
                return (
                  <div
                    key={feed.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-800">{feed.label}</div>
                      <div className="truncate font-mono text-[10px] text-slate-500">{webcalUrl}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyFeedUrl(webcalUrl)}
                        className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100"
                      >
                        <Copy className="h-3 w-3" />
                        Copy webcal
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadIcs(feed.id, feed.label)}
                        className="flex items-center gap-1 rounded bg-[#0070e0] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#005bb5]"
                      >
                        <Download className="h-3 w-3" />
                        Download .ics
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
