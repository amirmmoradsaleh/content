import { useState } from 'react';
import { CalendarDays, Pencil, Plus, Trash2, Youtube } from 'lucide-react';
import type { Channel } from '../types';
import type { Translations } from '../lib/i18n';

interface ChannelHomeProps {
  channels: Channel[];
  entryCounts: Record<string, number>;
  loading: boolean;
  t: Translations;
  onSelectChannel: (channelId: string) => void;
  onCreateChannel: () => void;
  onEditChannel: (channel: Channel) => void;
  onDeleteChannel: (channelId: string) => Promise<void>;
}

export default function ChannelHome({
  channels,
  entryCounts,
  loading,
  t,
  onSelectChannel,
  onCreateChannel,
  onEditChannel,
  onDeleteChannel,
}: ChannelHomeProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleConfirmDelete = async (channelId: string) => {
    setDeletingId(channelId);
    try {
      await onDeleteChannel(channelId);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-36 animate-pulse rounded-xl border border-neutral-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          />
        ))}
      </div>
    );
  }

  if (channels.length === 0) {
    return (
      <section className="mx-auto flex min-h-[58vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-neutral-200 bg-white text-red-600 dark:border-slate-800 dark:bg-slate-900 dark:text-red-500">
          <Youtube className="h-8 w-8" strokeWidth={1.75} />
        </div>
        <h1
          className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-slate-100"
          style={{ textWrap: 'balance' }}
        >
          {t.emptyTitle}
        </h1>
        <p className="mt-2.5 max-w-sm text-sm leading-7 text-neutral-600 dark:text-slate-400">
          {t.emptyDescription}
        </p>
        <button
          type="button"
          onClick={onCreateChannel}
          className="mt-7 inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-red-600 px-6 text-sm font-medium text-white transition-colors hover:bg-red-700"
        >
          <Plus className="h-4 w-4" />
          {t.createFirstChannel}
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-slate-100">
            {t.myChannels}
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-slate-400">{t.homeSubtitle}</p>
        </div>
        <div className="text-sm text-neutral-500 tabular-nums dark:text-slate-400">
          {t.registeredChannelsCount(channels.length)}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {channels.map((channel) => {
          const count = entryCounts[channel.id] ?? 0;
          const isConfirming = confirmDeleteId === channel.id;

          return (
            <div
              key={channel.id}
              className="group flex flex-col justify-between rounded-xl border border-neutral-200 bg-white transition-colors hover:border-neutral-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              <button
                type="button"
                onClick={() => onSelectChannel(channel.id)}
                className="flex w-full flex-1 items-center gap-4 p-6 text-start"
              >
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-neutral-200 bg-neutral-100 dark:border-slate-700 dark:bg-slate-800">
                  {channel.logoDataUrl ? (
                    <img
                      src={channel.logoDataUrl}
                      alt={channel.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-lg font-semibold text-neutral-600 dark:text-slate-300">
                      {channel.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h2
                    className="truncate text-base font-semibold text-neutral-900 transition-colors group-hover:text-red-600 dark:text-slate-100 dark:group-hover:text-red-400"
                    dir="auto"
                  >
                    {channel.name}
                  </h2>
                  <p className="mt-1 text-xs text-neutral-500 tabular-nums dark:text-slate-400">
                    {count > 0 ? t.plannedVideosCount(count) : t.emptyCalendar}
                  </p>
                </div>
              </button>

              <div className="flex items-center justify-between border-t border-neutral-100 px-5 py-3 dark:border-slate-800">
                {isConfirming ? (
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-medium text-red-600 dark:text-red-400">
                      {t.deleteChannelConfirm}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 rounded-md px-2.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        {t.cancel}
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === channel.id}
                        onClick={() => void handleConfirmDelete(channel.id)}
                        className="h-8 rounded-md bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        {deletingId === channel.id ? t.deleting : t.confirmDelete}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectChannel(channel.id)}
                      className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-neutral-700 transition-colors hover:text-red-600 dark:text-slate-300 dark:hover:text-red-400"
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      {t.openCalendar}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditChannel(channel)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        aria-label={t.editLabel(channel.name)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(channel.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        aria-label={t.deleteLabel(channel.name)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
