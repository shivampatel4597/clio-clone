import { RRule, rrulestr, Weekday } from 'rrule';

export const WEEKDAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;
export type WeekdayCode = (typeof WEEKDAY_CODES)[number];

const RRULE_WEEKDAY_MAP: Record<WeekdayCode, Weekday> = {
  SU: RRule.SU,
  MO: RRule.MO,
  TU: RRule.TU,
  WE: RRule.WE,
  TH: RRule.TH,
  FR: RRule.FR,
  SA: RRule.SA,
};

export interface RecurrenceFormState {
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  interval: number;
  byWeekdays: WeekdayCode[];
  monthlyMode: 'day_of_month' | 'ordinal_weekday';
  monthDay: number;
  ordinalPos: number; // 1, 2, 3, 4, -1
  ordinalWeekday: WeekdayCode;
  endMode: 'never' | 'after' | 'on';
  count: number;
  untilDate: string; // YYYY-MM-DD
}

export function getWeekdayCodeFromDate(date: Date): WeekdayCode {
  return WEEKDAY_CODES[date.getDay()];
}

export function getOrdinalInMonth(date: Date): number {
  const dayOfMonth = date.getDate();
  return Math.ceil(dayOfMonth / 7);
}

export function buildDefaultRecurrenceForm(anchorDate: Date): RecurrenceFormState {
  const code = getWeekdayCodeFromDate(anchorDate);
  const until = new Date(anchorDate);
  until.setMonth(until.getMonth() + 3);
  return {
    frequency: 'WEEKLY',
    interval: 1,
    byWeekdays: [code],
    monthlyMode: 'day_of_month',
    monthDay: anchorDate.getDate(),
    ordinalPos: Math.min(4, getOrdinalInMonth(anchorDate)),
    ordinalWeekday: code,
    endMode: 'never',
    count: 10,
    untilDate: until.toISOString().slice(0, 10),
  };
}

export function parseRRuleToForm(ruleStr: string | null, anchorDate: Date): RecurrenceFormState {
  const fallback = buildDefaultRecurrenceForm(anchorDate);
  if (!ruleStr) return fallback;
  try {
    const rule = rrulestr(`RRULE:${ruleStr.replace(/^RRULE:/i, '')}`);
    const opts = rule.origOptions;
    let frequency: RecurrenceFormState['frequency'] = 'WEEKLY';
    if (opts.freq === RRule.DAILY) frequency = 'DAILY';
    else if (opts.freq === RRule.WEEKLY) frequency = 'WEEKLY';
    else if (opts.freq === RRule.MONTHLY) frequency = 'MONTHLY';
    else if (opts.freq === RRule.YEARLY) frequency = 'YEARLY';

    const interval = opts.interval ?? 1;
    let byWeekdays: WeekdayCode[] = fallback.byWeekdays;
    let monthlyMode: RecurrenceFormState['monthlyMode'] = 'day_of_month';
    let monthDay = anchorDate.getDate();
    let ordinalPos = fallback.ordinalPos;
    let ordinalWeekday = fallback.ordinalWeekday;

    if (Array.isArray(opts.byweekday) && opts.byweekday.length > 0) {
      const parsedDays = opts.byweekday.map((w) => {
        if (typeof w === 'number') return WEEKDAY_CODES[(w + 1) % 7];
        const idx = typeof w === 'object' && 'weekday' in w ? w.weekday : 0;
        // RRule: MO=0..SU=6
        return WEEKDAY_CODES[(idx + 1) % 7];
      });
      if (frequency === 'WEEKLY') {
        byWeekdays = parsedDays;
      } else if (frequency === 'MONTHLY') {
        monthlyMode = 'ordinal_weekday';
        const first = opts.byweekday[0];
        if (typeof first === 'object' && 'n' in first && typeof first.n === 'number') {
          ordinalPos = first.n;
        }
        ordinalWeekday = parsedDays[0];
      }
    } else if (opts.bymonthday) {
      const md = Array.isArray(opts.bymonthday) ? opts.bymonthday[0] : opts.bymonthday;
      if (typeof md === 'number') monthDay = md;
    }

    let endMode: RecurrenceFormState['endMode'] = 'never';
    let count = fallback.count;
    let untilDate = fallback.untilDate;
    if (typeof opts.count === 'number' && opts.count > 0) {
      endMode = 'after';
      count = opts.count;
    } else if (opts.until instanceof Date) {
      endMode = 'on';
      untilDate = opts.until.toISOString().slice(0, 10);
    }

    return {
      frequency,
      interval,
      byWeekdays,
      monthlyMode,
      monthDay,
      ordinalPos,
      ordinalWeekday,
      endMode,
      count,
      untilDate,
    };
  } catch {
    return fallback;
  }
}

export function buildRRuleFromForm(form: RecurrenceFormState): string {
  const freqMap = {
    DAILY: RRule.DAILY,
    WEEKLY: RRule.WEEKLY,
    MONTHLY: RRule.MONTHLY,
    YEARLY: RRule.YEARLY,
  } as const;

  const options: Partial<ConstructorParameters<typeof RRule>[0]> = {
    freq: freqMap[form.frequency],
    interval: Math.max(1, form.interval),
  };

  if (form.frequency === 'WEEKLY') {
    const days: WeekdayCode[] = form.byWeekdays.length > 0 ? form.byWeekdays : ['MO'];
    options.byweekday = days.map((d) => RRULE_WEEKDAY_MAP[d]);
  } else if (form.frequency === 'MONTHLY') {
    if (form.monthlyMode === 'day_of_month') {
      options.bymonthday = [Math.min(31, Math.max(1, form.monthDay))];
    } else {
      options.byweekday = [RRULE_WEEKDAY_MAP[form.ordinalWeekday].nth(form.ordinalPos)];
    }
  }

  if (form.endMode === 'after') {
    options.count = Math.max(1, form.count);
  } else if (form.endMode === 'on' && form.untilDate) {
    const [y, m, d] = form.untilDate.split('-').map(Number);
    options.until = new Date(Date.UTC(y, m - 1, d, 23, 59, 59));
  }

  const rule = new RRule(options);
  return rule.toString().replace(/^RRULE:/, '');
}

export function getRecurrenceSummary(ruleStr: string | null): string {
  if (!ruleStr) return '';
  try {
    const rule = rrulestr(`RRULE:${ruleStr.replace(/^RRULE:/i, '')}`);
    const text = rule.toText();
    return text.charAt(0).toUpperCase() + text.slice(1);
  } catch {
    return ruleStr;
  }
}

export function expandRecurrenceDates(
  ruleStr: string,
  dtStart: Date,
  rangeStart: Date,
  rangeEnd: Date,
  exdates: string[] = []
): Date[] {
  try {
    const clean = ruleStr.replace(/^RRULE:/i, '');
    const parsed = RRule.parseString(clean);
    const rule = new RRule({
      ...parsed,
      dtstart: dtStart,
    });
    const rawOccurrences = rule.between(rangeStart, rangeEnd, true);
    const excludedSet = new Set(exdates.map((d) => d.slice(0, 10)));
    return rawOccurrences.filter((occ) => !excludedSet.has(occ.toISOString().slice(0, 10)));
  } catch {
    return [dtStart];
  }
}

export function truncateRRuleUntil(ruleStr: string, untilExclusiveDate: Date): string {
  const clean = ruleStr.replace(/^RRULE:/i, '');
  const parsed = RRule.parseString(clean);
  const inclusiveEnd = new Date(untilExclusiveDate.getTime() - 1000);
  delete parsed.count;
  parsed.until = inclusiveEnd;
  return new RRule(parsed).toString().replace(/^RRULE:/, '');
}
