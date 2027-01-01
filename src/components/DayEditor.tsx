import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  FileText,
  ImagePlus,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CalendarEntry, Channel } from '../types';
import { formatFileSize, formatGregorianLong } from '../lib/date';
import {
  isTextReadableFile,
  makeEntryId,
  readFileAsDataUrl,
  readFileAsText,
} from '../lib/storage';
import { copyTextToClipboard, type Language, type Translations } from '../lib/i18n';

interface DayEditorProps {
  channel: Channel;
  dateKey: string;
  initialEntry: CalendarEntry | null;
  occupiedDateKeys: string[];
  lang: Language;
  t: Translations;
  onBack: () => void;
  onSave: (
    entry: CalendarEntry,
    options?: { fromDateKey?: string; swap?: boolean }
  ) => Promise<void>;
  onDelete: (dateKey: string) => Promise<void>;
  onNotify: (message: string) => void;
}

const MAX_TITLE_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 5000;

function getInitialTitles(entry: CalendarEntry | null): string[] {
  if (entry?.titles && entry.titles.length > 0) {
    return entry.titles;
  }
  return [entry?.title ?? ''];
}

export default function DayEditor({
  channel,
  dateKey,
  initialEntry,
  occupiedDateKeys,
  lang,
  t,
  onBack,
  onSave,
  onDelete,
  onNotify,
}: DayEditorProps) {
  const [selectedDateKey, setSelectedDateKey] = useState(dateKey);
  const [confirmSwap, setConfirmSwap] = useState(false);
  const [scriptFileName, setScriptFileName] = useState<string | null>(
    initialEntry?.scriptFileName ?? null
  );
  const [scriptFileType, setScriptFileType] = useState<string | null>(
    initialEntry?.scriptFileType ?? null
  );
  const [scriptFileSize, setScriptFileSize] = useState<number | null>(
    initialEntry?.scriptFileSize ?? null
  );
  const [scriptTextContent, setScriptTextContent] = useState<string | null>(
    initialEntry?.scriptTextContent ?? null
  );
  const [scriptDataUrl, setScriptDataUrl] = useState<string | null>(
    initialEntry?.scriptDataUrl ?? null
  );
  const [showScriptPreview, setShowScriptPreview] = useState(false);

  const [thumbnailDataUrl, setThumbnailDataUrl] = useState<string | null>(
    initialEntry?.thumbnailDataUrl ?? null
  );
  const [thumbnailFileName, setThumbnailFileName] = useState<string | null>(
    initialEntry?.thumbnailFileName ?? null
  );

  const [titles, setTitles] = useState<string[]>(() => getInitialTitles(initialEntry));
  const [description, setDescription] = useState(initialEntry?.description ?? '');
  const [tags, setTags] = useState<string[]>(initialEntry?.tags ?? []);
  const [tagInput, setTagInput] = useState('');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDraggingThumb, setIsDraggingThumb] = useState(false);

  const scriptInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSelectedDateKey(dateKey);
    setConfirmSwap(false);
    setScriptFileName(initialEntry?.scriptFileName ?? null);
    setScriptFileType(initialEntry?.scriptFileType ?? null);
    setScriptFileSize(initialEntry?.scriptFileSize ?? null);
    setScriptTextContent(initialEntry?.scriptTextContent ?? null);
    setScriptDataUrl(initialEntry?.scriptDataUrl ?? null);
    setThumbnailDataUrl(initialEntry?.thumbnailDataUrl ?? null);
    setThumbnailFileName(initialEntry?.thumbnailFileName ?? null);
    setTitles(getInitialTitles(initialEntry));
    setDescription(initialEntry?.description ?? '');
    setTags(initialEntry?.tags ?? []);
    setTagInput('');
    setConfirmDelete(false);
    setError(null);
    setShowScriptPreview(false);
  }, [initialEntry, dateKey]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const getMergedTagsText = (): string => {
    const merged = [...tags];
    if (tagInput.trim()) {
      const extras = tagInput
        .split(/[,،\n]+/)
        .map((item) => item.trim())
        .filter(Boolean);
      for (const item of extras) {
        if (!merged.some((existing) => existing.toLowerCase() === item.toLowerCase())) {
          merged.push(item);
        }
      }
    }
    return merged.join(', ');
  };

  const handleCopyText = async (key: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const ok = await copyTextToClipboard(trimmed);
    if (!ok) {
      onNotify(t.copyFailedToast);
      return;
    }

    setCopiedKey(key);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1800);
  };

  const handleAddTitle = () => {
    setTitles((prev) => [...prev, '']);
  };

  const handleUpdateTitle = (index: number, value: string) => {
    const clipped = value.slice(0, MAX_TITLE_LENGTH);
    setTitles((prev) => prev.map((item, idx) => (idx === index ? clipped : item)));
  };

  const handleRemoveTitle = (index: number) => {
    setTitles((prev) => (prev.length <= 1 ? [''] : prev.filter((_, idx) => idx !== index)));
  };

  const handleScriptUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const textContent = isTextReadableFile(file) ? await readFileAsText(file) : null;
      setScriptFileName(file.name);
      setScriptFileType(file.type || 'application/octet-stream');
      setScriptFileSize(file.size);
      setScriptDataUrl(dataUrl);
      setScriptTextContent(textContent);
      setShowScriptPreview(Boolean(textContent));
    } catch {
      setError(t.scriptReadError);
    }
  };

  const handleRemoveScript = () => {
    setScriptFileName(null);
    setScriptFileType(null);
    setScriptFileSize(null);
    setScriptDataUrl(null);
    setScriptTextContent(null);
    setShowScriptPreview(false);
  };

  const handleDownloadScript = () => {
    if (!scriptDataUrl || !scriptFileName) return;
    const link = document.createElement('a');
    link.href = scriptDataUrl;
    link.download = scriptFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleThumbnailUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(t.invalidThumbError);
      return;
    }
    setError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setThumbnailDataUrl(dataUrl);
      setThumbnailFileName(file.name);
    } catch {
      setError(t.thumbReadError);
    }
  };

  const addTagsFromString = (raw: string) => {
    const pieces = raw
      .split(/[,،\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (pieces.length === 0) return;

    setTags((prev) => {
      const next = [...prev];
      for (const piece of pieces) {
        if (!next.some((existing) => existing.toLowerCase() === piece.toLowerCase())) {
          next.push(piece);
        }
      }
      return next;
    });
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === '،') {
      e.preventDefault();
      if (tagInput.trim()) {
        addTagsFromString(tagInput);
        setTagInput('');
      }
    } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((item) => item !== tagToRemove));
  };

  const executeSave = async (swapConfirmed: boolean) => {
    setError(null);

    if (!selectedDateKey) {
      setError(t.entrySaveError);
      return;
    }

    const mergedTags = [...tags];
    if (tagInput.trim()) {
      const extras = tagInput
        .split(/[,،\n]+/)
        .map((item) => item.trim())
        .filter(Boolean);
      for (const item of extras) {
        if (!mergedTags.some((existing) => existing.toLowerCase() === item.toLowerCase())) {
          mergedTags.push(item);
        }
      }
      setTags(mergedTags);
      setTagInput('');
    }

    const cleanedTitles = titles.map((item) => item.trim()).filter(Boolean);
    const primaryTitle = cleanedTitles[0] ?? '';

    const hasAnyContent =
      Boolean(scriptFileName) ||
      Boolean(thumbnailDataUrl) ||
      cleanedTitles.length > 0 ||
      Boolean(description.trim()) ||
      mergedTags.length > 0;

    if (!hasAnyContent) {
      setError(t.emptyEntryError);
      return;
    }

    const isMovingDate = selectedDateKey !== dateKey;
    const targetOccupied = isMovingDate && occupiedDateKeys.includes(selectedDateKey);

    if (targetOccupied && !swapConfirmed) {
      setConfirmSwap(true);
      return;
    }

    setConfirmSwap(false);
    setSaving(true);
    try {
      await onSave(
        {
          id: makeEntryId(channel.id, selectedDateKey),
          channelId: channel.id,
          dateKey: selectedDateKey,
          scriptFileName,
          scriptFileType,
          scriptFileSize,
          scriptTextContent,
          scriptDataUrl,
          thumbnailDataUrl,
          thumbnailFileName,
          title: primaryTitle,
          titles: cleanedTitles,
          description: description.trim(),
          tags: mergedTags,
          updatedAt: Date.now(),
        },
        isMovingDate && (initialEntry || targetOccupied)
          ? { fromDateKey: dateKey, swap: swapConfirmed }
          : undefined
      );
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setError(`${t.entrySaveError}${detail}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await executeSave(false);
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await onDelete(dateKey);
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setError(`${t.entryDeleteError}${detail}`);
      setSaving(false);
    }
  };

  const BackIcon = lang === 'fa' ? ArrowRight : ArrowLeft;
  const hasTagsToCopy = tags.length > 0 || tagInput.trim().length > 0;

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-3xl space-y-8 pb-12">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <BackIcon className="h-4 w-4" />
            {t.backToCalendar}
          </button>
          <div>
            <h1
              className="font-latin text-lg font-semibold text-neutral-900 tabular-nums dark:text-slate-100"
              dir="ltr"
            >
              {formatGregorianLong(selectedDateKey)}
            </h1>
            <p className="text-xs text-neutral-500 dark:text-slate-400" dir="auto">
              {channel.name}
            </p>
          </div>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <input
            ref={scriptInputRef}
            type="file"
            accept=".txt,.md,.markdown,.srt,.vtt,.doc,.docx,.pdf,.rtf,.csv"
            className="hidden"
            onChange={(e) => {
              void handleScriptUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => scriptInputRef.current?.click()}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 sm:h-10 sm:flex-none"
          >
            <Upload className="h-4 w-4" />
            {t.uploadScript}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-red-600 px-5 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60 sm:h-10 sm:flex-none"
          >
            <Save className="h-4 w-4" />
            {saving ? t.saving : t.save}
          </button>
        </div>
      </div>

      {/* Editable Publish Date */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <label
          htmlFor="entry-date-input"
          className="text-sm font-medium text-neutral-900 dark:text-slate-100"
        >
          {t.dateLabel}
        </label>
        <input
          id="entry-date-input"
          type="date"
          value={selectedDateKey}
          onChange={(e) => {
            if (e.target.value) {
              setSelectedDateKey(e.target.value);
              setConfirmSwap(false);
            }
          }}
          dir="ltr"
          className="font-latin h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-900 tabular-nums transition-colors focus:border-red-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-red-500"
        />
      </div>

      {confirmSwap && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/40"
          role="alert"
        >
          <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
            {t.swapDateConfirm(selectedDateKey)}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmSwap(false);
                setSelectedDateKey(dateKey);
              }}
              className="h-9 rounded-lg px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void executeSave(true)}
              className="h-9 rounded-lg bg-red-600 px-3.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
            >
              {t.swapAndSave}
            </button>
          </div>
        </div>
      )}

      {/* Attached Script File Summary */}
      {scriptFileName && (
        <div className="rounded-xl border border-neutral-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700 dark:bg-slate-800 dark:text-slate-300">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p
                  className="truncate text-sm font-medium text-neutral-900 dark:text-slate-100"
                  dir="auto"
                >
                  {scriptFileName}
                </p>
                <p className="text-xs text-neutral-500 tabular-nums dark:text-slate-400">
                  {t.videoScript}
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  {formatFileSize(scriptFileSize)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {scriptTextContent !== null && (
                <>
                  <button
                    type="button"
                    disabled={!scriptTextContent.trim()}
                    onClick={() => void handleCopyText('script', scriptTextContent)}
                    aria-label={t.copyScriptLabel}
                    className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors disabled:opacity-40 ${
                      copiedKey === 'script'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {copiedKey === 'script' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === 'script' ? t.copied : t.copy}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowScriptPreview((prev) => !prev)}
                    className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {showScriptPreview ? t.hidePreview : t.previewText}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleDownloadScript}
                className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-neutral-200 px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                {t.download}
              </button>
              <button
                type="button"
                onClick={handleRemoveScript}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                aria-label={t.removeScriptLabel}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {showScriptPreview && scriptTextContent !== null && (
            <textarea
              value={scriptTextContent}
              onChange={(e) => setScriptTextContent(e.target.value)}
              rows={8}
              className="mt-4 w-full rounded-lg border border-neutral-200 bg-neutral-50 p-3.5 text-sm leading-7 text-neutral-800 focus:border-red-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-red-500 dark:focus:bg-slate-950"
              dir="auto"
            />
          )}
        </div>
      )}

      {/* Thumbnail Upload */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-neutral-900 dark:text-slate-100">
            {t.videoThumbnail}
          </label>
          {thumbnailFileName && (
            <span className="truncate text-xs text-neutral-500 dark:text-slate-400" dir="ltr">
              {thumbnailFileName}
            </span>
          )}
        </div>

        <input
          ref={thumbInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            void handleThumbnailUpload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {thumbnailDataUrl ? (
          <div className="space-y-3">
            <div className="aspect-video w-full overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 dark:border-slate-800 dark:bg-slate-800">
              <img
                src={thumbnailDataUrl}
                alt={titles.find((item) => item.trim()) || t.thumbnailPreviewAlt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => thumbInputRef.current?.click()}
                className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <ImagePlus className="h-4 w-4" />
                {t.changeThumbnail}
              </button>
              <button
                type="button"
                onClick={() => {
                  setThumbnailDataUrl(null);
                  setThumbnailFileName(null);
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-neutral-600 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
                {t.removeThumbnail}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => thumbInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingThumb(true);
            }}
            onDragLeave={() => setIsDraggingThumb(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingThumb(false);
              void handleThumbnailUpload(e.dataTransfer.files?.[0]);
            }}
            className={`flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-dashed transition-colors ${
              isDraggingThumb
                ? 'border-red-600 bg-red-50/50 dark:border-red-500 dark:bg-red-950/25'
                : 'border-neutral-300 bg-white hover:border-neutral-400 hover:bg-neutral-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'
            }`}
          >
            <ImagePlus
              className="h-8 w-8 text-neutral-400 dark:text-slate-500"
              strokeWidth={1.6}
            />
            <span className="mt-3 text-sm font-medium text-neutral-800 dark:text-slate-200">
              {t.uploadThumbnail}
            </span>
            <span className="mt-1 text-xs text-neutral-500 dark:text-slate-400">
              {t.uploadThumbnailHint}
            </span>
          </button>
        )}
      </div>

      {/* Titles (supports multiple alternatives via + button) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="video-title-input-0"
              className="text-sm font-medium text-neutral-900 dark:text-slate-100"
            >
              {t.titleLabel}
            </label>
            <button
              type="button"
              onClick={handleAddTitle}
              aria-label={t.addTitleLabel}
              title={t.addTitle}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-neutral-300 bg-white text-neutral-700 transition-colors hover:border-red-500 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-red-500 dark:hover:bg-red-950/40 dark:hover:text-red-400"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <span className="text-xs text-neutral-400 tabular-nums dark:text-slate-500">
            {titles.length > 1 ? `${titles.length}` : ''}
          </span>
        </div>

        <div className="space-y-3">
          {titles.map((titleValue, index) => {
            const copyKey = `title-${index}`;
            const isCopied = copiedKey === copyKey;
            return (
              <div key={index} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  {titles.length > 1 ? (
                    <label
                      htmlFor={`video-title-input-${index}`}
                      className="text-xs font-medium text-neutral-500 tabular-nums dark:text-slate-400"
                    >
                      {t.titleNumberLabel(index + 1)}
                    </label>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono text-xs text-neutral-400 tabular-nums dark:text-slate-500"
                      dir="ltr"
                    >
                      {titleValue.length}/{MAX_TITLE_LENGTH}
                    </span>
                    <button
                      type="button"
                      disabled={!titleValue.trim()}
                      onClick={() => void handleCopyText(copyKey, titleValue)}
                      aria-label={t.copyTitleLabel}
                      className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                        isCopied
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {isCopied ? t.copied : t.copy}
                    </button>
                    {titles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTitle(index)}
                        aria-label={t.removeTitleLabel}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <input
                  id={`video-title-input-${index}`}
                  type="text"
                  value={titleValue}
                  onChange={(e) => handleUpdateTitle(index, e.target.value)}
                  placeholder={t.titlePlaceholder}
                  dir="auto"
                  className="h-12 w-full rounded-lg border border-neutral-300 bg-white px-4 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-red-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-red-500"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="video-description-input"
            className="text-sm font-medium text-neutral-900 dark:text-slate-100"
          >
            {t.descriptionLabel}
          </label>
          <div className="flex items-center gap-3">
            <span
              className="font-mono text-xs text-neutral-400 tabular-nums dark:text-slate-500"
              dir="ltr"
            >
              {description.length}/{MAX_DESCRIPTION_LENGTH}
            </span>
            <button
              type="button"
              disabled={!description.trim()}
              onClick={() => void handleCopyText('description', description)}
              aria-label={t.copyDescriptionLabel}
              className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                copiedKey === 'description'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {copiedKey === 'description' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === 'description' ? t.copied : t.copy}
            </button>
          </div>
        </div>
        <textarea
          id="video-description-input"
          value={description}
          onChange={(e) => setDescription(e.target.value.slice(0, MAX_DESCRIPTION_LENGTH))}
          placeholder={t.descriptionPlaceholder}
          rows={7}
          dir="auto"
          className="w-full rounded-lg border border-neutral-300 bg-white p-4 text-sm leading-7 text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-red-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-red-500"
        />
      </div>

      {/* Tags */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="video-tags-input"
            className="text-sm font-medium text-neutral-900 dark:text-slate-100"
          >
            {t.tagsLabel}
          </label>
          <div className="flex items-center gap-3">
            <span className="text-xs text-neutral-400 dark:text-slate-500">{t.tagsHint}</span>
            <button
              type="button"
              disabled={!hasTagsToCopy}
              onClick={() => void handleCopyText('tags', getMergedTagsText())}
              aria-label={t.copyTagsLabel}
              className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                copiedKey === 'tags'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {copiedKey === 'tags' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === 'tags' ? t.copied : t.copy}
            </button>
          </div>
        </div>
        <div className="rounded-lg border border-neutral-300 bg-white p-3 transition-colors focus-within:border-red-600 dark:border-slate-700 dark:bg-slate-900 dark:focus-within:border-red-500">
          {tags.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-2">
              {tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-neutral-200 bg-neutral-50 px-2.5 text-xs font-medium text-neutral-800 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-red-800 dark:hover:bg-red-950/50 dark:hover:text-red-300"
                  title={t.removeTagTitle}
                >
                  <span dir="auto">{tag}</span>
                  <X className="h-3 w-3 shrink-0" />
                </button>
              ))}
            </div>
          )}
          <input
            id="video-tags-input"
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              if (pasted.includes(',') || pasted.includes('،') || pasted.includes('\n')) {
                e.preventDefault();
                addTagsFromString(pasted);
              }
            }}
            onBlur={() => {
              if (tagInput.trim()) {
                addTagsFromString(tagInput);
                setTagInput('');
              }
            }}
            placeholder={t.tagsPlaceholder}
            dir="auto"
            className="h-8 w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
      </div>

      {error && (
        <p className="text-sm font-medium text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      {/* Bottom Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-200 pt-6 dark:border-slate-800">
        <div>
          {initialEntry &&
            (confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-red-600 dark:text-red-400">
                  {t.deleteEntryConfirm}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-9 rounded-lg px-3 text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDelete()}
                  className="h-9 rounded-lg bg-red-600 px-3.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {t.confirmDelete}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-neutral-600 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
                {t.deleteEntryButton}
              </button>
            ))}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-lg px-4 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-red-600 px-6 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? t.saving : t.save}
          </button>
        </div>
      </div>
    </form>
  );
}
