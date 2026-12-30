import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import type { Channel } from '../types';
import { readFileAsDataUrl } from '../lib/storage';
import type { Translations } from '../lib/i18n';

interface ChannelModalProps {
  isOpen: boolean;
  editingChannel: Channel | null;
  t: Translations;
  onClose: () => void;
  onSave: (payload: { id?: string; name: string; logoDataUrl: string | null }) => Promise<void>;
}

export default function ChannelModal({
  isOpen,
  editingChannel,
  t,
  onClose,
  onSave,
}: ChannelModalProps) {
  const [name, setName] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(editingChannel?.name ?? '');
      setLogoDataUrl(editingChannel?.logoDataUrl ?? null);
      setError(null);
      setSaving(false);
      requestAnimationFrame(() => nameInputRef.current?.focus());
    }
  }, [isOpen, editingChannel]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleLogoSelect = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(t.invalidLogoError);
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setLogoDataUrl(dataUrl);
      setError(null);
    } catch {
      setError(t.logoReadError);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t.channelNameRequired);
      nameInputRef.current?.focus();
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        id: editingChannel?.id,
        name: trimmed,
        logoDataUrl,
      });
      onClose();
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setError(`${t.channelSaveError}${detail}`);
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px] dark:bg-black/65"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="channel-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-neutral-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-neutral-200 px-6 py-4 dark:border-slate-800">
          <h2
            id="channel-modal-title"
            className="text-base font-semibold text-neutral-900 dark:text-slate-100"
          >
            {editingChannel ? t.editChannelTitle : t.createChannelTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label={t.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6">
          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-800 dark:text-slate-200">
              {t.channelLogo}
            </label>
            <div className="flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-neutral-200 bg-neutral-100 dark:border-slate-700 dark:bg-slate-800">
                {logoDataUrl ? (
                  <img
                    src={logoDataUrl}
                    alt={name || t.logoPreviewAlt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-neutral-400 dark:text-slate-500">
                    <ImagePlus className="h-6 w-6" />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    void handleLogoSelect(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <ImagePlus className="h-4 w-4" />
                  {logoDataUrl ? t.changeLogo : t.uploadLogo}
                </button>
                {logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoDataUrl(null)}
                    className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-neutral-600 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    aria-label={t.removeLogo}
                  >
                    <Trash2 className="h-4 w-4" />
                    {t.remove}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="channel-name-input"
              className="mb-2 block text-sm font-medium text-neutral-800 dark:text-slate-200"
            >
              {t.channelName}
            </label>
            <input
              ref={nameInputRef}
              id="channel-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t.channelNamePlaceholder}
              maxLength={80}
              dir="auto"
              className="h-11 w-full rounded-lg border border-neutral-300 bg-white px-3.5 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-red-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-red-500"
            />
          </div>

          {error && (
            <p className="text-sm font-medium text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-neutral-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg px-4 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg bg-red-600 px-5 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              {saving ? t.saving : editingChannel ? t.saveChanges : t.createChannel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
