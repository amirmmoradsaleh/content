import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, FileText, Plus } from 'lucide-react';
import type { CalendarEntry, Channel } from '../types';
import {
  GREGORIAN_MONTHS,
  GREGORIAN_WEEKDAYS,
  buildMonthGrid,
} from '../lib/date';
import type { Language, Translations } from '../lib/i18n';

interface CalendarViewProps {
  channel: Channel;
  entries: CalendarEntry[];
  year: number;
  month: number; // 0-indexed
  lang: Language;
  t: Translations;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToday: () => void;
  onSelectDay: (dateKey: string) => void;
}

export default function CalendarView({
  channel,
  entries,
  year,
  month,
  lang,
  t,
  onPrevMonth,
  onNextMonth,
  onGoToday,
  onSelectDay,
}: CalendarViewProps) {
  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);

  const entryMap = useMemo(() => {
    const map = new Map<string, CalendarEntry>();
    for (const entry of entries) {
      map.set(entry.dateKey, entry);
    }
    return map;
  }, [entries]);

  const monthEntryCount = useMemo(() => {
    let count = 0;
    for (const cell of cells) {
      if (cell.isCurrentMonth && entryMap.has(cell.dateKey)) {
        count += 1;
      }
    }
    return count;
  }, [cells, entryMap]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5 dark:border-slate-800">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-neutral-200 bg-neutral-100 dark:border-slate-700 dark:bg-slate-800">
            {channel.logoDataUrl ? (
              <img
                src={channel.logoDataUrl}
                alt={channel.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-base font-semibold text-neutral-600 dark:text-slate-300">
                {channel.name.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div>
            <h1
              className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-slate-100"
              dir="auto"
            >
              {channel.name}
            </h1>
            <p className="mt-0.5 text-xs text-neutral-500 tabular-nums dark:text-slate-400">
              <span>{t.gregorianContentCalendar}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>
                {monthEntryCount > 0 ? t.monthContentCount(monthEntryCount) : t.noContentThisMonth}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2" dir="ltr">
          <button
            type="button"
            onClick={onPrevMonth}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label={t.prevMonth}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="font-latin min-w-[168px] text-center text-base font-semibold text-neutral-900 tabular-nums dark:text-slate-100">
            {GREGORIAN_MONTHS[month]} {year}
          </div>

          <button
            type="button"
            onClick={onNextMonth}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label={t.nextMonth}
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onGoToday}
            className="ms-1 inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            dir={lang === 'fa' ? 'rtl' : 'ltr'}
          >
            {t.today}
          </button>
        </div>
      </div>

      {/* Gregorian Calendar Grid (always LTR so Sunday..Saturday and dates align naturally) */}
      <div
        className="overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        dir="ltr"
      >
        <div className="grid grid-cols-7 border-b border-neutral-200 bg-neutral-50 dark:border-slate-800 dark:bg-slate-950/60">
          {GREGORIAN_WEEKDAYS.map((weekday) => (
            <div
              key={weekday}
              className="font-latin py-2.5 text-center text-xs font-medium text-neutral-500 dark:text-slate-400"
            >
              {weekday}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((cell, index) => {
            const entry = entryMap.get(cell.dateKey);
            const isLastCol = (index + 1) % 7 === 0;
            const totalRows = cells.length / 7;
            const rowIndex = Math.floor(index / 7);
            const isLastRow = rowIndex === totalRows - 1;
            const hasScript = Boolean(entry?.scriptFileName || entry?.scriptTextContent);

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => onSelectDay(cell.dateKey)}
                className={`group flex min-h-[118px] flex-col p-2.5 text-left transition-colors focus-visible:z-10 sm:min-h-[136px] ${
                  isLastCol ? '' : 'border-r border-neutral-200 dark:border-slate-800'
                } ${isLastRow ? '' : 'border-b border-neutral-200 dark:border-slate-800'} ${
                  cell.isCurrentMonth
                    ? 'bg-white hover:bg-neutral-50/90 dark:bg-slate-900 dark:hover:bg-slate-800/75'
                    : 'bg-neutral-50/60 hover:bg-neutral-100/70 dark:bg-slate-950/45 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`font-latin inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-xs font-semibold tabular-nums ${
                      cell.isToday
                        ? 'bg-red-600 text-white'
                        : cell.isCurrentMonth
                          ? 'text-neutral-900 dark:text-slate-100'
                          : 'text-neutral-400 dark:text-slate-600'
                    }`}
                  >
                    {cell.day}
                  </span>

                  {!entry && (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded text-neutral-400 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:text-slate-500">
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                {entry ? (
                  <div
                    className="mt-2 flex w-full flex-1 flex-col gap-1.5"
                    dir={lang === 'fa' ? 'rtl' : 'ltr'}
                  >
                    {entry.thumbnailDataUrl && (
                      <div className="aspect-video w-full overflow-hidden rounded-md border border-neutral-200 bg-neutral-100 dark:border-slate-700 dark:bg-slate-800">
                        <img
                          src={entry.thumbnailDataUrl}
                          alt={entry.title || cell.dateKey}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <p
                      className="line-clamp-2 text-start text-xs font-medium leading-5 text-neutral-900 dark:text-slate-100"
                      dir="auto"
                    >
                      {entry.title.trim() || t.untitled}
                    </p>
                    {hasScript && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-neutral-500 dark:text-slate-400">
                        <FileText className="h-3 w-3 shrink-0" />
                        {t.scriptAttached}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="mt-auto pt-2 text-start" dir={lang === 'fa' ? 'rtl' : 'ltr'}>
                    <span className="text-[11px] text-neutral-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-slate-500">
                      {t.addContent}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
