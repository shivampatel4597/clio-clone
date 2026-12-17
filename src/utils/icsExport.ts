import { format } from 'date-fns';
import type { CalendarEntry, CalendarModel, MatterRef } from '../types/calendar';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsUtc(iso: string): string {
  const d = new Date(iso);
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function generateIcsFeed(
  calendarName: string,
  entries: CalendarEntry[],
  mattersMap: Map<string, MatterRef>
): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LegalHub Systems//Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const entry of entries) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${entry.id}@personal-calendar.local`);
    lines.push(`DTSTAMP:${formatIcsUtc(entry.updatedAt || entry.createdAt)}`);
    if (entry.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${entry.startAt.slice(0, 10).replace(/-/g, '')}`);
      const endPlusOne = new Date(entry.endAt);
      endPlusOne.setUTCDate(endPlusOne.getUTCDate() + 1);
      lines.push(`DTEND;VALUE=DATE:${endPlusOne.toISOString().slice(0, 10).replace(/-/g, '')}`);
    } else {
      lines.push(`DTSTART:${formatIcsUtc(entry.startAt)}`);
      lines.push(`DTEND:${formatIcsUtc(entry.endAt)}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(entry.summary)}`);
    if (entry.location) lines.push(`LOCATION:${escapeIcsText(entry.location)}`);
    const matter = entry.matterId ? mattersMap.get(entry.matterId) : undefined;
    const descParts = [
      entry.description,
      matter ? `Matter: ${matter.displayNumber} - ${matter.description}` : '',
    ].filter(Boolean);
    if (descParts.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    }
    if (entry.recurrenceRule) {
      lines.push(`RRULE:${entry.recurrenceRule.replace(/^RRULE:/i, '')}`);
    }
    if (entry.exdates.length > 0) {
      const exList = entry.exdates.map((d) => `${d.slice(0, 10).replace(/-/g, '')}T000000Z`).join(',');
      lines.push(`EXDATE:${exList}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function generateCalendarEntriesCsv(
  entries: CalendarEntry[],
  calendarsMap: Map<string, CalendarModel>,
  mattersMap: Map<string, MatterRef>,
  splitDateTimeColumns = true
): string {
  const headers = splitDateTimeColumns
    ? ['Title', 'Start Date', 'Start Time', 'End Date', 'End Time', 'All Day', 'Calendar', 'Matter', 'Location', 'Recurrence', 'Court Rule', 'Description']
    : ['Title', 'Start At', 'End At', 'All Day', 'Calendar', 'Matter', 'Location', 'Recurrence', 'Court Rule', 'Description'];

  const csvCell = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const rows = entries.map((e) => {
    const cal = calendarsMap.get(e.calendarId)?.name ?? '';
    const matter = e.matterId ? mattersMap.get(e.matterId) : undefined;
    const matterLabel = matter ? `${matter.displayNumber}: ${matter.description}` : '';
    const start = new Date(e.startAt);
    const end = new Date(e.endAt);
    if (splitDateTimeColumns) {
      return [
        e.summary,
        format(start, 'yyyy-MM-dd'),
        e.allDay ? 'All Day' : format(start, 'HH:mm'),
        format(end, 'yyyy-MM-dd'),
        e.allDay ? 'All Day' : format(end, 'HH:mm'),
        e.allDay ? 'true' : 'false',
        cal,
        matterLabel,
        e.location,
        e.recurrenceRule ?? '',
        e.courtRule ? 'true' : 'false',
        e.description,
      ].map(csvCell).join(',');
    }
    return [
      e.summary,
      e.startAt,
      e.endAt,
      e.allDay ? 'true' : 'false',
      cal,
      matterLabel,
      e.location,
      e.recurrenceRule ?? '',
      e.courtRule ? 'true' : 'false',
      e.description,
    ].map(csvCell).join(',');
  });

  return [headers.map(csvCell).join(','), ...rows].join('\r\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
