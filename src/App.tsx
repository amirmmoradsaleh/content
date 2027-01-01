import { useCallback, useEffect, useMemo, useState } from 'react';
import { Moon, Plus, Sun } from 'lucide-react';
import type { AppView, CalendarEntry, Channel } from './types';
import {
  createChannel,
  deleteChannelAndEntries,
  deleteEntry,
  getAllChannels,
  getEntriesForChannel,
  migrateLegacyIndexedDbIfNeeded,
  moveEntry,
  saveEntry,
  updateChannel,
} from './lib/storage';
import { parseDateKey } from './lib/date';
import { TRANSLATIONS, type Language } from './lib/i18n';
import ChannelHome from './components/ChannelHome';
import ChannelModal from './components/ChannelModal';
import CalendarView from './components/CalendarView';
import DayEditor from './components/DayEditor';

const LANG_STORAGE_KEY = 'yt_cal_lang';
const THEME_STORAGE_KEY = 'yt_cal_theme';

type Theme = 'light' | 'dark';

function readInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'fa') return saved;
  } catch {
    // Ignore storage access failures
  }
  return 'en';
}

function readInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access failures
  }
  return 'light';
}

export default function App() {
  const [lang, setLang] = useState<Language>(readInitialLanguage);
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const t = TRANSLATIONS[lang];

  const [channels, setChannels] = useState<Channel[]>([]);
  const [entryCounts, setEntryCounts] = useState<Record<string, number>>({});
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>({ kind: 'home' });

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  const [isChannelModalOpen, setIsChannelModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  // Sync <html lang dir> and document title with selected language
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.title = TRANSLATIONS[lang].appTitle;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage access failures
    }
  }, [lang]);

  // Sync .dark class on <html>
  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access failures
    }
  }, [theme]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2800);
  }, []);

  const refreshChannelsAndCounts = useCallback(async () => {
    const list = await getAllChannels();
    setChannels(list);

    const counts: Record<string, number> = {};
    for (const channel of list) {
      counts[channel.id] = channel.entryCount;
    }
    setEntryCounts(counts);
    return list;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await refreshChannelsAndCounts();
        const migrated = await migrateLegacyIndexedDbIfNeeded(list);
        if (migrated && active) {
          await refreshChannelsAndCounts();
        }
      } catch (err) {
        if (active) {
          const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
          setStorageError(`${TRANSLATIONS[readInitialLanguage()].storageAccessError}${detail}`);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshChannelsAndCounts]);

  const activeChannelId = view.kind === 'home' ? null : view.channelId;

  const activeChannel = useMemo(
    () => channels.find((item) => item.id === activeChannelId) ?? null,
    [channels, activeChannelId]
  );

  useEffect(() => {
    if (!activeChannelId) {
      setEntries([]);
      return;
    }
    let active = true;
    (async () => {
      try {
        const list = await getEntriesForChannel(activeChannelId);
        if (active) setEntries(list);
      } catch {
        if (active) {
          setStorageError(TRANSLATIONS[lang].calendarReadError);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [activeChannelId, lang]);

  const handleOpenCreateModal = () => {
    setEditingChannel(null);
    setIsChannelModalOpen(true);
  };

  const handleOpenEditModal = (channel: Channel) => {
    setEditingChannel(channel);
    setIsChannelModalOpen(true);
  };

  const handleSaveChannel = async (payload: {
    id?: string;
    name: string;
    logoDataUrl: string | null;
  }) => {
    const existing = payload.id ? channels.find((c) => c.id === payload.id) : null;
    if (existing) {
      await updateChannel(existing.id, {
        name: payload.name,
        logoDataUrl: payload.logoDataUrl,
      });
    } else {
      await createChannel({
        name: payload.name,
        logoDataUrl: payload.logoDataUrl,
      });
    }
    await refreshChannelsAndCounts();
    showToast(existing ? t.channelUpdatedToast : t.channelCreatedToast);
  };

  const handleDeleteChannel = async (channelId: string) => {
    await deleteChannelAndEntries(channelId);
    await refreshChannelsAndCounts();
    if (activeChannelId === channelId) {
      setView({ kind: 'home' });
    }
    showToast(t.channelDeletedToast);
  };

  const handleSelectChannel = (channelId: string) => {
    const today = new Date();
    setCalYear(today.getFullYear());
    setCalMonth(today.getMonth());
    setView({ kind: 'calendar', channelId });
  };

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const today = new Date();
    setCalYear(today.getFullYear());
    setCalMonth(today.getMonth());
  };

  const handleSaveEntry = async (
    entry: CalendarEntry,
    options?: { fromDateKey?: string; swap?: boolean }
  ) => {
    let swapped = false;
    if (options?.fromDateKey && options.fromDateKey !== entry.dateKey) {
      const fromExists = entries.some((item) => item.dateKey === options.fromDateKey);
      const targetExists = entries.some((item) => item.dateKey === entry.dateKey);
      if (fromExists) {
        const moveResult = await moveEntry(
          entry.channelId,
          options.fromDateKey,
          entry.dateKey,
          Boolean(options.swap)
        );
        swapped = moveResult.swapped;
      } else if (targetExists) {
        if (!options.swap) {
          throw new Error('Target date already has content.');
        }
        await moveEntry(entry.channelId, entry.dateKey, options.fromDateKey, false);
        swapped = true;
      }
    }

    await saveEntry(entry);
    const updatedList = await getEntriesForChannel(entry.channelId);
    setEntries(updatedList);
    setEntryCounts((prev) => ({ ...prev, [entry.channelId]: updatedList.length }));

    const target = parseDateKey(entry.dateKey);
    setCalYear(target.year);
    setCalMonth(target.month);
    setView({ kind: 'calendar', channelId: entry.channelId });

    if (options?.fromDateKey && options.fromDateKey !== entry.dateKey) {
      showToast(
        swapped
          ? t.entrySwappedToast(options.fromDateKey, entry.dateKey)
          : t.entryMovedToast(entry.dateKey)
      );
    } else {
      showToast(t.entrySavedToast);
    }
  };

  const handleMoveEntry = async (fromDateKey: string, targetDateKey: string) => {
    if (!activeChannelId || fromDateKey === targetDateKey) return;
    try {
      const result = await moveEntry(activeChannelId, fromDateKey, targetDateKey, true);
      const updatedList = await getEntriesForChannel(activeChannelId);
      setEntries(updatedList);
      setEntryCounts((prev) => ({ ...prev, [activeChannelId]: updatedList.length }));
      showToast(
        result.swapped
          ? t.entrySwappedToast(fromDateKey, targetDateKey)
          : t.entryMovedToast(targetDateKey)
      );
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      showToast(`${t.entryMoveFailedToast}${detail}`);
    }
  };

  const handleDeleteEntry = async (dateKey: string) => {
    if (!activeChannelId) return;
    await deleteEntry(activeChannelId, dateKey);
    const updatedList = await getEntriesForChannel(activeChannelId);
    setEntries(updatedList);
    setEntryCounts((prev) => ({ ...prev, [activeChannelId]: updatedList.length }));
    setView({ kind: 'calendar', channelId: activeChannelId });
    showToast(t.entryDeletedToast);
  };

  const editingEntry = useMemo(() => {
    if (view.kind !== 'editor') return null;
    return entries.find((item) => item.dateKey === view.dateKey) ?? null;
  }, [view, entries]);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-neutral-900 transition-colors dark:bg-[#0B0F17] dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-2 px-3 sm:gap-8 sm:px-6">
          <nav
            className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-sm"
            aria-label={t.breadcrumbAria}
          >
            <button
              type="button"
              onClick={() => setView({ kind: 'home' })}
              className="block min-w-0 max-w-full truncate whitespace-nowrap text-start text-sm font-bold tracking-tight text-neutral-900 transition-colors hover:text-red-600 dark:text-slate-100 dark:hover:text-red-400 sm:shrink-0 sm:text-base"
            >
              <span className="sm:hidden">MoBros</span>
              <span className="hidden sm:inline">{t.appTitle}</span>
            </button>

            {activeChannel && (
              <>
                <span className="hidden text-neutral-300 dark:text-slate-600 sm:inline" aria-hidden="true">
                  /
                </span>
                <button
                  type="button"
                  onClick={() => setView({ kind: 'calendar', channelId: activeChannel.id })}
                  className={`hidden truncate whitespace-nowrap text-sm font-medium transition-colors sm:inline ${
                    view.kind === 'calendar'
                      ? 'text-neutral-900 dark:text-slate-100'
                      : 'text-neutral-500 hover:text-neutral-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                  dir="auto"
                >
                  {activeChannel.name}
                </button>
              </>
            )}

            {view.kind === 'editor' && (
              <>
                <span className="hidden text-neutral-300 dark:text-slate-600 sm:inline" aria-hidden="true">
                  /
                </span>
                <span
                  className="font-latin hidden shrink-0 whitespace-nowrap text-sm font-medium text-neutral-900 tabular-nums dark:text-slate-100 sm:inline"
                  dir="ltr"
                >
                  {view.dateKey}
                </span>
              </>
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Language Switch */}
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'fa' : 'en'))}
              aria-label={lang === 'en' ? t.switchToPersian : t.switchToEnglish}
              className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:px-3"
            >
              {lang === 'en' ? 'فارسی' : 'EN'}
            </button>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? t.enableLightMode : t.enableDarkMode}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Primary Action */}
            {view.kind === 'home' ? (
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-red-600 px-3 text-xs font-medium text-white transition-colors hover:bg-red-700 sm:gap-2 sm:px-4 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                {t.newChannel}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setView({ kind: 'home' })}
                className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:px-4 sm:text-sm"
              >
                {t.allChannels}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
        {storageError && (
          <div
            className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
            role="alert"
          >
            {storageError}
          </div>
        )}

        {view.kind === 'home' && (
          <ChannelHome
            channels={channels}
            entryCounts={entryCounts}
            loading={loading}
            t={t}
            onSelectChannel={handleSelectChannel}
            onCreateChannel={handleOpenCreateModal}
            onEditChannel={handleOpenEditModal}
            onDeleteChannel={handleDeleteChannel}
          />
        )}

        {view.kind === 'calendar' && activeChannel && (
          <CalendarView
            channel={activeChannel}
            entries={entries}
            year={calYear}
            month={calMonth}
            lang={lang}
            t={t}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onGoToday={handleGoToday}
            onSelectDay={(dateKey) =>
              setView({ kind: 'editor', channelId: activeChannel.id, dateKey })
            }
            onMoveEntry={handleMoveEntry}
          />
        )}

        {view.kind === 'editor' && activeChannel && (
          <DayEditor
            channel={activeChannel}
            dateKey={view.dateKey}
            initialEntry={editingEntry}
            occupiedDateKeys={entries.map((item) => item.dateKey)}
            lang={lang}
            t={t}
            onBack={() => setView({ kind: 'calendar', channelId: activeChannel.id })}
            onSave={handleSaveEntry}
            onDelete={handleDeleteEntry}
            onNotify={showToast}
          />
        )}
      </main>

      <ChannelModal
        isOpen={isChannelModalOpen}
        editingChannel={editingChannel}
        t={t}
        onClose={() => setIsChannelModalOpen(false)}
        onSave={handleSaveChannel}
      />

      {toast && (
        <div
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg dark:bg-slate-100 dark:text-slate-900"
          role="status"
          aria-live="polite"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
