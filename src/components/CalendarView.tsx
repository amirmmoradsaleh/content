import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Film, Plus } from 'lucide-react';
import type { CalendarEntry, Channel } from '../types';
import {
  GREGORIAN_MONTHS,
  GREGORIAN_WEEKDAYS,
  buildMonthGrid,
  formatGregorianLong,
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
  onMoveEntry: (fromDateKey: string, targetDateKey: string) => Promise<void>;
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
  onMoveEntry,
}: CalendarViewProps) {
  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);
  const [draggedDateKey, setDraggedDateKey] = useState<string | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const didDragRef = useRef(false);
  const monthFlipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (monthFlipTimerRef.current !== null) {
        window.clearTimeout(monthFlipTimerRef.current);
      }
    };
  }, []);

  const clearMonthFlipTimer = () => {
    if (monthFlipTimerRef.current !== null) {
      window.clearTimeout(monthFlipTimerRef.current);
      monthFlipTimerRef.current = null;
    }
  };

  const scheduleMonthFlip = (direction: 'prev' | 'next') => {
    if (!draggedDateKey || monthFlipTimerRef.current !== null) return;
    monthFlipTimerRef.current = window.setTimeout(() => {
      monthFlipTimerRef.current = null;
      if (direction === 'prev') {
        onPrevMonth();
      } else {
        onNextMonth();
      }
    }, 650);
  };

  const handleDragStart = (e: React.DragEvent, dateKey: string) => {
    didDragRef.current = true;
    setDraggedDateKey(dateKey);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dateKey);
  };

  const handleDragEnd = () => {
    clearMonthFlipTimer();
    setDraggedDateKey(null);
    setDropTargetKey(null);
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 80);
  };

  const handleDragOverCell = (e: React.DragEvent, targetDateKey: string) => {
    if (!draggedDateKey && !e.dataTransfer.types.includes('text/plain')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dropTargetKey !== targetDateKey) {
      setDropTargetKey(targetDateKey);
    }
  };

  const handleDropOnCell = (e: React.DragEvent, targetDateKey: string) => {
    e.preventDefault();
    clearMonthFlipTimer();
    const fromDateKey = draggedDateKey || e.dataTransfer.getData('text/plain');
    setDraggedDateKey(null);
    setDropTargetKey(null);
    if (!fromDateKey || fromDateKey === targetDateKey) return;
    void onMoveEntry(fromDateKey, targetDateKey);
  };

  const entryMap = useMemo(() => {
    const map = new Map<string, CalendarEntry>();
    for (const entry of entries) {
      map.set(entry.dateKey, entry);
    }
    return map;
  }, [entries]);

  const monthEntries = useMemo(() => {
    const list: Array<{ dateKey: string; day: number; entry: CalendarEntry }> = [];
    for (const cell of cells) {
      if (!cell.isCurrentMonth) continue;
      const entry = entryMap.get(cell.dateKey);
      if (entry) {
        list.push({ dateKey: cell.dateKey, day: cell.day, entry });
      }
    }
    return list;
  }, [cells, entryMap]);

  const monthEntryCount = monthEntries.length;

  return (
    <section className="space-y-5 sm:space-y-6">
      {/* Header & Month Controls */}
      <div className="flex flex-col gap-4 border-b border-neutral-200 pb-4 dark:border-slate-800 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:pb-5">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-neutral-200 bg-neutral-100 dark:border-slate-700 dark:bg-slate-800 sm:h-12 sm:w-12">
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
          <div className="min-w-0">
            <h1
              className="truncate text-lg font-semibold tracking-tight text-neutral-900 dark:text-slate-100 sm:text-xl"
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

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start" dir="ltr">
          <button
            type="button"
            onClick={onPrevMonth}
            onDragOver={(e) => {
              if (!draggedDateKey) return;
              e.preventDefault();
              scheduleMonthFlip('prev');
            }}
            onDragLeave={clearMonthFlipTimer}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 sm:h-10 sm:w-10"
            aria-label={t.prevMonth}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="font-latin flex-1 text-center text-base font-semibold text-neutral-900 tabular-nums dark:text-slate-100 sm:min-w-[168px] sm:flex-none">
            {GREGORIAN_MONTHS[month]} {year}
          </div>

          <button
            type="button"
            onClick={onNextMonth}
            onDragOver={(e) => {
              if (!draggedDateKey) return;
              e.preventDefault();
              scheduleMonthFlip('next');
            }}
            onDragLeave={clearMonthFlipTimer}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 sm:h-10 sm:w-10"
            aria-label={t.nextMonth}
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onGoToday}
            className="ms-1 inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 sm:h-10 sm:px-4"
            dir={lang === 'fa' ? 'rtl' : 'ltr'}
          >
            {t.today}
          </button>
        </div>
      </div>

      {/* Gregorian Calendar Grid (supports drag-and-drop move/swap between any dates) */}
      <div
        className="overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        dir="ltr"
      >
        <div className="grid grid-cols-7 border-b border-neutral-200 bg-neutral-50 dark:border-slate-800 dark:bg-slate-950/60">
          {GREGORIAN_WEEKDAYS.map((weekday) => (
            <div
              key={weekday}
              className="font-latin py-2.5 text-center text-[11px] font-medium text-neutral-500 dark:text-slate-400 sm:text-xs"
            >
              <span className="sm:hidden">{weekday.slice(0, 2)}</span>
              <span className="hidden sm:inline">{weekday}</span>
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
            const isDragged = draggedDateKey === cell.dateKey;
            const isDropTarget =
              dropTargetKey === cell.dateKey && draggedDateKey !== cell.dateKey;

            return (
              <div
                key={cell.dateKey}
                role="button"
                tabIndex={0}
                draggable={Boolean(entry)}
                onDragStart={(e) => {
                  if (!entry) return;
                  handleDragStart(e, cell.dateKey);
                }}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => handleDragOverCell(e, cell.dateKey)}
                onDragLeave={() => {
                  if (dropTargetKey === cell.dateKey) setDropTargetKey(null);
                }}
                onDrop={(e) => handleDropOnCell(e, cell.dateKey)}
                onClick={() => {
                  if (didDragRef.current) return;
                  onSelectDay(cell.dateKey);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDay(cell.dateKey);
                  }
                }}
                className={`group flex min-h-[54px] flex-col items-center justify-center p-1.5 text-center transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-600 sm:min-h-[136px] sm:items-stretch sm:justify-start sm:p-2.5 sm:text-left ${
                  entry ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                } ${isDragged ? 'opacity-45' : ''} ${
                  isDropTarget
                    ? 'z-10 bg-red-50/80 ring-2 ring-inset ring-red-500 dark:bg-red-950/40 dark:ring-red-500'
                    : cell.isCurrentMonth
                      ? entry
                        ? 'bg-red-50/45 hover:bg-red-50/80 dark:bg-red-950/20 dark:hover:bg-red-950/35 sm:bg-white sm:hover:bg-neutral-50/90 sm:dark:bg-slate-900 sm:dark:hover:bg-slate-800/75'
                        : 'bg-white hover:bg-neutral-50/90 dark:bg-slate-900 dark:hover:bg-slate-800/75'
                      : 'bg-neutral-50/60 hover:bg-neutral-100/70 dark:bg-slate-950/45 dark:hover:bg-slate-800/50'
                } ${isLastCol ? '' : 'border-r border-neutral-200 dark:border-slate-800'} ${
                  isLastRow ? '' : 'border-b border-neutral-200 dark:border-slate-800'
                }`}
              >
                <div className="flex w-full items-center justify-center sm:justify-between">
                  <span
                    className={`font-latin inline-flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-xs font-semibold tabular-nums sm:h-7 sm:min-w-7 ${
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
                    <span className="hidden h-6 w-6 items-center justify-center rounded text-neutral-400 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:text-slate-500 sm:inline-flex">
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                {/* Mobile compact marker */}
                {entry && (
                  <span
                    className="mt-1 h-1.5 w-1.5 rounded-full bg-red-600 dark:bg-red-500 sm:hidden"
                    aria-hidden="true"
                  />
                )}

                {/* Desktop rich preview inside cell */}
                {entry ? (
                  <div
                    className="mt-2 hidden w-full flex-1 flex-col gap-1.5 sm:flex"
                    dir={lang === 'fa' ? 'rtl' : 'ltr'}
                  >
                    {entry.thumbnailDataUrl && (
                      <div className="aspect-video w-full overflow-hidden rounded-md border border-neutral-200 bg-neutral-100 dark:border-slate-700 dark:bg-slate-800">
                        <img
                          src={entry.thumbnailDataUrl}
                          alt={entry.title || cell.dateKey}
                          draggable={false}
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
                  <div
                    className="mt-auto hidden pt-2 text-start sm:block"
                    dir={lang === 'fa' ? 'rtl' : 'ltr'}
                  >
                    <span className="text-[11px] text-neutral-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-slate-500">
                      {t.addContent}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Agenda List */}
      <div className="space-y-3 sm:hidden">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-slate-100">
            {t.scheduledThisMonth}
          </h2>
          <span className="text-xs text-neutral-500 tabular-nums dark:text-slate-400">
            {monthEntryCount}
          </span>
        </div>

        {monthEntries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-neutral-300 bg-white px-4 py-6 text-center text-sm text-neutral-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
            {t.tapDayToAdd}
          </p>
        ) : (
          <div className="divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {monthEntries.map(({ dateKey, entry }) => {
              const hasScript = Boolean(entry.scriptFileName || entry.scriptTextContent);
              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => onSelectDay(dateKey)}
                  className="flex w-full items-center gap-3.5 p-3.5 text-start transition-colors hover:bg-neutral-50 dark:hover:bg-slate-800/70"
                >
                  <div className="aspect-video w-24 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100 dark:border-slate-700 dark:bg-slate-800">
                    {entry.thumbnailDataUrl ? (
                      <img
                        src={entry.thumbnailDataUrl}
                        alt={entry.title || dateKey}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-neutral-400 dark:text-slate-500">
                        <Film className="h-4 w-4" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p
                      className="font-latin text-xs font-medium text-neutral-500 tabular-nums dark:text-slate-400"
                      dir="ltr"
                    >
                      {formatGregorianLong(dateKey)}
                    </p>
                    <p
                      className="line-clamp-2 text-sm font-medium leading-5 text-neutral-900 dark:text-slate-100"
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
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
