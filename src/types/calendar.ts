export type CalendarViewMode = 'agenda' | 'day' | 'week' | 'workWeek' | 'month';

export type CalendarPermission = 'owner' | 'editor' | 'viewer' | 'limited_viewer';

export type CalendarType = 'UserCalendar' | 'AccountCalendar' | 'TaskCalendar';

export type ColorStripSource = 'event_type' | 'calendar';

export type CalendarSortOrder = 'creation_date' | 'alphabetical';

export type ReminderUnit = 'minutes' | 'hours' | 'days' | 'weeks';

export type ReminderMethodType = 'Email' | 'Popup' | 'SMS' | 'ClioForClientsPush';

export type RecurrenceScope = 'single' | 'future' | 'all';

export type AttendeeNotificationChannel = 'email' | 'co_counsel' | 'sms';

export interface UserRef {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  defaultCalendarId: string;
  enabled: boolean;
  clioConnect?: boolean;
  initials: string;
}

export interface ContactRef {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  type: 'Person' | 'Company';
  primaryEmail: string;
  phoneNumber?: string;
  clioConnectEnabled?: boolean;
}

export interface MatterRef {
  id: string;
  displayNumber: string;
  description: string;
  clientName: string;
  status: 'open' | 'pending' | 'closed';
  billable: boolean;
  redacted?: boolean;
  statuteOfLimitationsDate?: string; // YYYY-MM-DD
}

export interface CalendarShare {
  id: string;
  principalType: 'user' | 'all_manage_users' | 'everyone_in_firm';
  principalId?: string;
  principalName: string;
  permission: CalendarPermission;
}

export interface CalendarModel {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  permission: CalendarPermission;
  type: CalendarType;
  isVirtualTaskCalendar?: boolean;
  virtualKind?: 'tasks' | 'statute_of_limitations';
  ownerId: string;
  ownerName: string;
  createdAt: string;
  shares: CalendarShare[];
  isDefaultPersonal?: boolean;
}

export interface CalendarEventType {
  id: string;
  name: string;
  color: string;
  etag: string;
}

export interface CalendarAttendee {
  id: string;
  type: 'Calendar' | 'Contact';
  name: string;
  email?: string;
  userId?: string;
  enabled: boolean;
  notifyVia: AttendeeNotificationChannel;
  smsNotify?: boolean;
}

export interface ReminderItem {
  id: string;
  subjectType: 'CalendarEntry' | 'Task';
  subjectId: string;
  recipientId: string;
  recipientLabel: string;
  methodType: ReminderMethodType;
  durationValue: number;
  durationUnit: ReminderUnit;
}

export interface ConferenceMeeting {
  id: string;
  type: 'zoom' | 'teams';
  joinUrl: string;
}

export interface MatterDocketRef {
  id: string;
  name: string;
  jurisdictionName: string;
  serviceType: string;
  triggerDescription: string;
  triggerDate: string; // YYYY-MM-DD
}

export interface CalendarEntry {
  id: string;
  parentCalendarEntryId?: string | null;
  etag: string;
  summary: string;
  startAt: string; // ISO UTC
  endAt: string;   // ISO UTC
  allDay: boolean;
  startAtTimeZone: string;
  location: string;
  description: string;
  recurrenceRule: string | null;
  exdates: string[]; // ISO dates excluded via single-instance delete/split
  visibility: 'public' | 'free_busy';
  permission: CalendarPermission;
  calendarId: string;
  eventTypeId: string | null;
  matterId: string | null;
  attendees: CalendarAttendee[];
  reminders: ReminderItem[];
  conferenceMeeting: ConferenceMeeting | null;
  courtRule: boolean;
  matterDocketId?: string | null;
  isKeyDate: boolean;
  keyDateCategory: 'appearance' | 'deadline' | null;
  timeEntriesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  name: string;
  status: 'pending' | 'in_progress' | 'complete';
  priority: 'low' | 'normal' | 'high';
  dueAt: string; // YYYY-MM-DD
  description: string;
  assigneeId: string;
  assigneeName: string;
  assigneeType: 'firm_member' | 'firm_group' | 'external';
  matterId: string | null;
  isPrivate: boolean;
  isKeyDate: boolean;
  taskType: string;
  timeEstimateMinutes?: number;
  statuteOfLimitations?: boolean;
  reminders: ReminderItem[];
}

export interface TimeEntryItem {
  id: string;
  calendarEntryId: string;
  matterId: string | null;
  userId: string;
  date: string; // YYYY-MM-DD
  quantityHours: number;
  ratePerHour: number;
  note: string;
  billable: boolean;
  createdAt: string;
}

export interface ExpandedCalendarItem {
  instanceId: string; // "{calendarId}|{sourceId}" or "{calendarId}|{sourceId}-{occIso}"
  sourceId: string;
  parentSourceId?: string | null;
  sourceKind: 'calendar-entry' | 'task' | 'statute-of-limitations';
  calendarId: string;
  calendarColor: string;
  calendarName: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  isRecurring: boolean;
  recurrenceRule: string | null;
  permission: CalendarPermission;
  visibility: 'public' | 'free_busy';
  isReadOnly: boolean;
  isBusyRedacted: boolean;
  eventType?: CalendarEventType | null;
  matter?: MatterRef | null;
  matterDocket?: MatterDocketRef | null;
  courtRule: boolean;
  entryRef?: CalendarEntry;
  taskRef?: TaskItem;
}

export interface CalendarSettings {
  defaultCalendarId: string;
  sortOrder: CalendarSortOrder;
  colorStripSource: ColorStripSource;
  userTimeZone: string;
  workDayStartHour: number; // default 6
  workDayEndHour: number;   // default 21
  showOnlyWorkHours: boolean;
  activityLockDate: string | null; // YYYY-MM-DD
}

export interface CourtRuleSettings {
  enabledJurisdictions: string[];
  defaultJurisdiction: string;
  defaultServiceType: string;
  defaultCalendarId: string;
  defaultAttendeeIds: string[];
  firmDefaultStartTime: string; // "09:00" or "all_day"
  personalDefaultStartTime: string;
}

export interface SyncIntegrationState {
  googleConnected: boolean;
  googleEmail?: string;
  googleLastSync?: string;
  microsoftConnected: boolean;
  microsoftEmail?: string;
  zoomConnected: boolean;
  teamsConnected: boolean;
}

export interface CalendarFeedConfig {
  feedTokenUuid: string;
}

export interface CalendarDatabase {
  currentUserId: string;
  users: UserRef[];
  contacts: ContactRef[];
  matters: MatterRef[];
  calendars: CalendarModel[];
  eventTypes: CalendarEventType[];
  dockets: MatterDocketRef[];
  entries: CalendarEntry[];
  tasks: TaskItem[];
  timeEntries: TimeEntryItem[];
  settings: CalendarSettings;
  courtRuleSettings: CourtRuleSettings;
  syncState: SyncIntegrationState;
  feedConfig: CalendarFeedConfig;
}
