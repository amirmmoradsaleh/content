import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(process.cwd(), process.env.DATA_DIR || 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'database.sqlite');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// SQLite setup (single file database + uploads folder)
// ---------------------------------------------------------------------------
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS channels (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    logo_file TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS entries (
    id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL,
    date_key TEXT NOT NULL,
    script_file TEXT,
    script_file_name TEXT,
    script_file_type TEXT,
    script_file_size INTEGER,
    script_text_content TEXT,
    thumbnail_file TEXT,
    thumbnail_file_name TEXT,
    title TEXT NOT NULL DEFAULT '',
    titles_json TEXT NOT NULL DEFAULT '[]',
    description TEXT NOT NULL DEFAULT '',
    tags_json TEXT NOT NULL DEFAULT '[]',
    updated_at INTEGER NOT NULL,
    UNIQUE(channel_id, date_key),
    FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_entries_channel_id ON entries(channel_id);
`);

// Prepared statements (100% parameterized)
const stmtListChannels = db.prepare(`
  SELECT
    c.id,
    c.name,
    c.logo_file,
    c.created_at,
    c.updated_at,
    COUNT(e.id) AS entry_count
  FROM channels c
  LEFT JOIN entries e ON e.channel_id = c.id
  GROUP BY c.id
  ORDER BY c.created_at DESC
`);

const stmtGetChannel = db.prepare(`
  SELECT id, name, logo_file, created_at, updated_at
  FROM channels
  WHERE id = ?
`);

const stmtInsertChannel = db.prepare(`
  INSERT INTO channels (id, name, logo_file, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?)
`);

const stmtUpdateChannel = db.prepare(`
  UPDATE channels
  SET name = ?, logo_file = ?, updated_at = ?
  WHERE id = ?
`);

const stmtDeleteChannel = db.prepare(`
  DELETE FROM channels WHERE id = ?
`);

const stmtListEntriesByChannel = db.prepare(`
  SELECT
    id, channel_id, date_key,
    script_file, script_file_name, script_file_type, script_file_size, script_text_content,
    thumbnail_file, thumbnail_file_name,
    title, titles_json, description, tags_json, updated_at
  FROM entries
  WHERE channel_id = ?
  ORDER BY date_key ASC
`);

const stmtGetEntryFilesByChannel = db.prepare(`
  SELECT script_file, thumbnail_file
  FROM entries
  WHERE channel_id = ?
`);

const stmtGetEntry = db.prepare(`
  SELECT
    id, channel_id, date_key,
    script_file, script_file_name, script_file_type, script_file_size, script_text_content,
    thumbnail_file, thumbnail_file_name,
    title, titles_json, description, tags_json, updated_at
  FROM entries
  WHERE channel_id = ? AND date_key = ?
`);

const stmtUpsertEntry = db.prepare(`
  INSERT INTO entries (
    id, channel_id, date_key,
    script_file, script_file_name, script_file_type, script_file_size, script_text_content,
    thumbnail_file, thumbnail_file_name,
    title, titles_json, description, tags_json, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(channel_id, date_key) DO UPDATE SET
    script_file = excluded.script_file,
    script_file_name = excluded.script_file_name,
    script_file_type = excluded.script_file_type,
    script_file_size = excluded.script_file_size,
    script_text_content = excluded.script_text_content,
    thumbnail_file = excluded.thumbnail_file,
    thumbnail_file_name = excluded.thumbnail_file_name,
    title = excluded.title,
    titles_json = excluded.titles_json,
    description = excluded.description,
    tags_json = excluded.tags_json,
    updated_at = excluded.updated_at
`);

const stmtDeleteEntry = db.prepare(`
  DELETE FROM entries WHERE channel_id = ? AND date_key = ?
`);

const stmtMoveEntryDate = db.prepare(`
  UPDATE entries
  SET id = ?, date_key = ?, updated_at = ?
  WHERE id = ?
`);

// ---------------------------------------------------------------------------
// Validation & Safe File Handling Helpers
// ---------------------------------------------------------------------------
const ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_FILENAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

const MAX_LOGO_BYTES = 10 * 1024 * 1024;
const MAX_THUMBNAIL_BYTES = 10 * 1024 * 1024;
const MAX_SCRIPT_BYTES = 10 * 1024 * 1024;

const MAX_CHANNEL_NAME_LEN = 80;
const MAX_TITLE_LEN = 100;
const MAX_TITLES_COUNT = 20;
const MAX_DESCRIPTION_LEN = 5000;
const MAX_TAGS_COUNT = 60;
const MAX_TAG_LEN = 60;
const MAX_SCRIPT_TEXT_LEN = 500_000;

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/bmp': '.bmp',
};

const INLINE_IMAGE_EXTENSIONS = new Map<string, string>([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.avif', 'image/avif'],
  ['.bmp', 'image/bmp'],
]);

const ALLOWED_SCRIPT_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.markdown',
  '.srt',
  '.vtt',
  '.csv',
  '.json',
  '.doc',
  '.docx',
  '.pdf',
  '.rtf',
]);

interface ChannelRow {
  id: string;
  name: string;
  logo_file: string | null;
  created_at: number;
  updated_at: number;
  entry_count?: number;
}

interface EntryRow {
  id: string;
  channel_id: string;
  date_key: string;
  script_file: string | null;
  script_file_name: string | null;
  script_file_type: string | null;
  script_file_size: number | null;
  script_text_content: string | null;
  thumbnail_file: string | null;
  thumbnail_file_name: string | null;
  title: string;
  titles_json: string;
  description: string;
  tags_json: string;
  updated_at: number;
}

function safeUploadPath(filename: string | null | undefined): string | null {
  if (!filename || typeof filename !== 'string') return null;
  const base = path.basename(filename);
  if (base !== filename || !SAFE_FILENAME_PATTERN.test(base) || base.includes('..')) {
    return null;
  }
  const resolved = path.resolve(UPLOADS_DIR, base);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function deleteUploadFile(filename: string | null | undefined): void {
  const filePath = safeUploadPath(filename);
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Non-fatal cleanup error
  }
}

function sanitizeDisplayFileName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const base = path.basename(raw.trim()).replace(/[\r\n\0]/g, '');
  if (!base) return fallback;
  return base.slice(0, 160);
}

function parseDataUrl(dataUrl: string): { mime: string; buffer: Buffer } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  const mime = match[1].trim().toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0) return null;
  return { mime, buffer };
}

function saveImageDataUrl(
  dataUrl: string,
  maxBytes: number
): { filename: string } | { error: string } {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    return { error: 'Invalid image payload.' };
  }
  const ext = ALLOWED_IMAGE_MIMES[parsed.mime];
  if (!ext) {
    return { error: 'Unsupported image format. Allowed: PNG, JPG, WebP, GIF, AVIF.' };
  }
  if (parsed.buffer.length > maxBytes) {
    return { error: `Image exceeds size limit (${Math.round(maxBytes / (1024 * 1024))} MB).` };
  }
  const filename = `${crypto.randomUUID()}${ext}`;
  const targetPath = safeUploadPath(filename);
  if (!targetPath) {
    return { error: 'Could not resolve upload destination.' };
  }
  fs.writeFileSync(targetPath, parsed.buffer);
  return { filename };
}

function saveScriptDataUrl(
  dataUrl: string,
  originalName: string
): { filename: string; size: number; mime: string } | { error: string } {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    return { error: 'Invalid script file payload.' };
  }
  if (parsed.buffer.length > MAX_SCRIPT_BYTES) {
    return { error: `Script file exceeds size limit (${Math.round(MAX_SCRIPT_BYTES / (1024 * 1024))} MB).` };
  }
  const ext = path.extname(originalName).toLowerCase();
  const safeExt = ALLOWED_SCRIPT_EXTENSIONS.has(ext) ? ext : '.txt';
  const filename = `${crypto.randomUUID()}${safeExt}`;
  const targetPath = safeUploadPath(filename);
  if (!targetPath) {
    return { error: 'Could not resolve upload destination.' };
  }
  fs.writeFileSync(targetPath, parsed.buffer);
  return { filename, size: parsed.buffer.length, mime: parsed.mime };
}

function parseJsonStringArray(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

function isValidDateKey(dateKey: string): boolean {
  if (!DATE_KEY_PATTERN.test(dateKey)) return false;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function serializeChannel(row: ChannelRow) {
  return {
    id: row.id,
    name: row.name,
    logoDataUrl: row.logo_file ? `/api/uploads/${encodeURIComponent(row.logo_file)}` : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    entryCount: Number(row.entry_count ?? 0),
  };
}

function serializeEntry(row: EntryRow) {
  const titles = parseJsonStringArray(row.titles_json);
  const tags = parseJsonStringArray(row.tags_json);
  return {
    id: row.id,
    channelId: row.channel_id,
    dateKey: row.date_key,
    scriptFileName: row.script_file_name,
    scriptFileType: row.script_file_type,
    scriptFileSize: row.script_file_size,
    scriptTextContent: row.script_text_content,
    scriptDataUrl: row.script_file
      ? `/api/uploads/${encodeURIComponent(row.script_file)}?download=1&name=${encodeURIComponent(
          row.script_file_name || row.script_file
        )}`
      : null,
    thumbnailDataUrl: row.thumbnail_file
      ? `/api/uploads/${encodeURIComponent(row.thumbnail_file)}`
      : null,
    thumbnailFileName: row.thumbnail_file_name,
    title: row.title,
    titles: titles.length > 0 ? titles : row.title ? [row.title] : [],
    description: row.description,
    tags,
    updatedAt: row.updated_at,
  };
}

function normalizeStringArray(raw: unknown, maxCount: number, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, maxLen);
    if (!trimmed) continue;
    result.push(trimmed);
    if (result.length >= maxCount) break;
  }
  return result;
}

// ---------------------------------------------------------------------------
// Express App & API Routes
// ---------------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '30mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, database: 'sqlite' });
});

app.get('/api/uploads/:filename', (req: Request, res: Response) => {
  const filename = String(req.params.filename || '');
  const resolved = safeUploadPath(filename);
  if (!resolved || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  const forceDownload = req.query.download === '1';
  const inlineMime = INLINE_IMAGE_EXTENSIONS.get(ext);

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=86400');

  if (inlineMime && !forceDownload) {
    res.setHeader('Content-Type', inlineMime);
    res.setHeader('Content-Disposition', 'inline');
    res.sendFile(resolved);
    return;
  }

  const requestedName = sanitizeDisplayFileName(req.query.name, path.basename(resolved));
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(requestedName)}`
  );
  res.sendFile(resolved);
});

app.get('/api/channels', (_req: Request, res: Response) => {
  try {
    const rows = stmtListChannels.all() as ChannelRow[];
    res.json({ channels: rows.map(serializeChannel) });
  } catch (err) {
    console.error('GET /api/channels error:', err);
    res.status(500).json({ error: 'Failed to load channels.' });
  }
});

app.post('/api/channels', (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const rawName = typeof body.name === 'string' ? body.name.trim() : '';
    if (!rawName || rawName.length > MAX_CHANNEL_NAME_LEN) {
      res.status(400).json({ error: 'Valid channel name is required (max 80 characters).' });
      return;
    }

    const candidateId = typeof body.id === 'string' && ID_PATTERN.test(body.id) ? body.id : null;
    const id = candidateId ?? crypto.randomUUID();
    const existing = stmtGetChannel.get(id) as ChannelRow | undefined;
    if (existing) {
      res.status(409).json({ error: 'Channel ID already exists.' });
      return;
    }

    let logoFile: string | null = null;
    if (typeof body.logoDataUrl === 'string' && body.logoDataUrl.startsWith('data:')) {
      const saved = saveImageDataUrl(body.logoDataUrl, MAX_LOGO_BYTES);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      logoFile = saved.filename;
    }

    const now = Date.now();
    const createdAt =
      typeof body.createdAt === 'number' && Number.isFinite(body.createdAt) ? body.createdAt : now;
    const updatedAt =
      typeof body.updatedAt === 'number' && Number.isFinite(body.updatedAt) ? body.updatedAt : now;

    stmtInsertChannel.run(id, rawName, logoFile, createdAt, updatedAt);

    const row = stmtGetChannel.get(id) as ChannelRow;
    res.status(201).json({ channel: serializeChannel({ ...row, entry_count: 0 }) });
  } catch (err) {
    console.error('POST /api/channels error:', err);
    const code = (err as { code?: string })?.code;
    res.status(500).json({
      error: code ? `Failed to create channel (${code}).` : 'Failed to create channel.',
    });
  }
});

app.put('/api/channels/:id', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '');
    if (!ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'Invalid channel ID.' });
      return;
    }

    const existing = stmtGetChannel.get(id) as ChannelRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Channel not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const rawName = typeof body.name === 'string' ? body.name.trim() : '';
    if (!rawName || rawName.length > MAX_CHANNEL_NAME_LEN) {
      res.status(400).json({ error: 'Valid channel name is required (max 80 characters).' });
      return;
    }

    let nextLogoFile = existing.logo_file;
    let fileToDeleteAfterUpdate: string | null = null;

    if (body.logoDataUrl === null) {
      fileToDeleteAfterUpdate = existing.logo_file;
      nextLogoFile = null;
    } else if (typeof body.logoDataUrl === 'string' && body.logoDataUrl.startsWith('data:')) {
      const saved = saveImageDataUrl(body.logoDataUrl, MAX_LOGO_BYTES);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      fileToDeleteAfterUpdate = existing.logo_file;
      nextLogoFile = saved.filename;
    }

    const updatedAt = Date.now();
    stmtUpdateChannel.run(rawName, nextLogoFile, updatedAt, id);

    if (fileToDeleteAfterUpdate && fileToDeleteAfterUpdate !== nextLogoFile) {
      deleteUploadFile(fileToDeleteAfterUpdate);
    }

    const all = stmtListChannels.all() as ChannelRow[];
    const updatedRow = all.find((row) => row.id === id);
    res.json({
      channel: serializeChannel(
        updatedRow ?? { ...existing, name: rawName, logo_file: nextLogoFile, updated_at: updatedAt }
      ),
    });
  } catch (err) {
    console.error('PUT /api/channels/:id error:', err);
    res.status(500).json({ error: 'Failed to update channel.' });
  }
});

app.delete('/api/channels/:id', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '');
    if (!ID_PATTERN.test(id)) {
      res.status(400).json({ error: 'Invalid channel ID.' });
      return;
    }

    const existing = stmtGetChannel.get(id) as ChannelRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Channel not found.' });
      return;
    }

    const entryFiles = stmtGetEntryFilesByChannel.all(id) as Array<{
      script_file: string | null;
      thumbnail_file: string | null;
    }>;

    stmtDeleteChannel.run(id);

    deleteUploadFile(existing.logo_file);
    for (const files of entryFiles) {
      deleteUploadFile(files.script_file);
      deleteUploadFile(files.thumbnail_file);
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/channels/:id error:', err);
    res.status(500).json({ error: 'Failed to delete channel.' });
  }
});

app.get('/api/channels/:channelId/entries', (req: Request, res: Response) => {
  try {
    const channelId = String(req.params.channelId || '');
    if (!ID_PATTERN.test(channelId)) {
      res.status(400).json({ error: 'Invalid channel ID.' });
      return;
    }
    const rows = stmtListEntriesByChannel.all(channelId) as EntryRow[];
    res.json({ entries: rows.map(serializeEntry) });
  } catch (err) {
    console.error('GET /api/channels/:channelId/entries error:', err);
    res.status(500).json({ error: 'Failed to load calendar entries.' });
  }
});

app.put('/api/channels/:channelId/entries/:dateKey', (req: Request, res: Response) => {
  try {
    const channelId = String(req.params.channelId || '');
    const dateKey = String(req.params.dateKey || '');

    if (!ID_PATTERN.test(channelId)) {
      res.status(400).json({ error: 'Invalid channel ID.' });
      return;
    }
    if (!isValidDateKey(dateKey)) {
      res.status(400).json({ error: 'Invalid date key. Expected YYYY-MM-DD.' });
      return;
    }

    const channel = stmtGetChannel.get(channelId) as ChannelRow | undefined;
    if (!channel) {
      res.status(404).json({ error: 'Channel not found.' });
      return;
    }

    const existing = stmtGetEntry.get(channelId, dateKey) as EntryRow | undefined;
    const body = req.body as Record<string, unknown>;

    const filesToDelete: Array<string | null> = [];

    // Script file handling
    let nextScriptFile = existing?.script_file ?? null;
    let nextScriptFileName = existing?.script_file_name ?? null;
    let nextScriptFileType = existing?.script_file_type ?? null;
    let nextScriptFileSize = existing?.script_file_size ?? null;
    let nextScriptTextContent =
      typeof body.scriptTextContent === 'string'
        ? body.scriptTextContent.slice(0, MAX_SCRIPT_TEXT_LEN)
        : body.scriptTextContent === null
          ? null
          : existing?.script_text_content ?? null;

    if (body.scriptDataUrl === null) {
      filesToDelete.push(existing?.script_file ?? null);
      nextScriptFile = null;
      nextScriptFileName = null;
      nextScriptFileType = null;
      nextScriptFileSize = null;
      nextScriptTextContent = null;
    } else if (typeof body.scriptDataUrl === 'string' && body.scriptDataUrl.startsWith('data:')) {
      const displayName = sanitizeDisplayFileName(body.scriptFileName, 'script.txt');
      const saved = saveScriptDataUrl(body.scriptDataUrl, displayName);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      filesToDelete.push(existing?.script_file ?? null);
      nextScriptFile = saved.filename;
      nextScriptFileName = displayName;
      nextScriptFileType =
        typeof body.scriptFileType === 'string' && body.scriptFileType.length <= 120
          ? body.scriptFileType
          : saved.mime;
      nextScriptFileSize = saved.size;
    }

    // Thumbnail file handling
    let nextThumbnailFile = existing?.thumbnail_file ?? null;
    let nextThumbnailFileName = existing?.thumbnail_file_name ?? null;

    if (body.thumbnailDataUrl === null) {
      filesToDelete.push(existing?.thumbnail_file ?? null);
      nextThumbnailFile = null;
      nextThumbnailFileName = null;
    } else if (
      typeof body.thumbnailDataUrl === 'string' &&
      body.thumbnailDataUrl.startsWith('data:')
    ) {
      const saved = saveImageDataUrl(body.thumbnailDataUrl, MAX_THUMBNAIL_BYTES);
      if ('error' in saved) {
        // Roll back newly written script file if thumbnail fails
        if (nextScriptFile && nextScriptFile !== existing?.script_file) {
          deleteUploadFile(nextScriptFile);
        }
        res.status(400).json({ error: saved.error });
        return;
      }
      filesToDelete.push(existing?.thumbnail_file ?? null);
      nextThumbnailFile = saved.filename;
      nextThumbnailFileName = sanitizeDisplayFileName(body.thumbnailFileName, 'thumbnail.png');
    }

    const titles = normalizeStringArray(body.titles, MAX_TITLES_COUNT, MAX_TITLE_LEN);
    const fallbackTitle =
      typeof body.title === 'string' ? body.title.trim().slice(0, MAX_TITLE_LEN) : '';
    const finalTitles = titles.length > 0 ? titles : fallbackTitle ? [fallbackTitle] : [];
    const primaryTitle = finalTitles[0] ?? '';

    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, MAX_DESCRIPTION_LEN) : '';
    const tags = normalizeStringArray(body.tags, MAX_TAGS_COUNT, MAX_TAG_LEN);

    const hasAnyContent =
      Boolean(nextScriptFile) ||
      Boolean(nextThumbnailFile) ||
      finalTitles.length > 0 ||
      Boolean(description) ||
      tags.length > 0;

    if (!hasAnyContent) {
      if (nextScriptFile && nextScriptFile !== existing?.script_file) deleteUploadFile(nextScriptFile);
      if (nextThumbnailFile && nextThumbnailFile !== existing?.thumbnail_file) {
        deleteUploadFile(nextThumbnailFile);
      }
      res.status(400).json({ error: 'Entry must contain at least one field.' });
      return;
    }

    const id = `${channelId}__${dateKey}`;
    const updatedAt =
      typeof body.updatedAt === 'number' && Number.isFinite(body.updatedAt)
        ? body.updatedAt
        : Date.now();

    stmtUpsertEntry.run(
      id,
      channelId,
      dateKey,
      nextScriptFile,
      nextScriptFileName,
      nextScriptFileType,
      nextScriptFileSize,
      nextScriptTextContent,
      nextThumbnailFile,
      nextThumbnailFileName,
      primaryTitle,
      JSON.stringify(finalTitles),
      description,
      JSON.stringify(tags),
      updatedAt
    );

    for (const file of filesToDelete) {
      if (file && file !== nextScriptFile && file !== nextThumbnailFile) {
        deleteUploadFile(file);
      }
    }

    const savedRow = stmtGetEntry.get(channelId, dateKey) as EntryRow;
    res.json({ entry: serializeEntry(savedRow) });
  } catch (err) {
    console.error('PUT /api/channels/:channelId/entries/:dateKey error:', err);
    res.status(500).json({ error: 'Failed to save entry.' });
  }
});

app.delete('/api/channels/:channelId/entries/:dateKey', (req: Request, res: Response) => {
  try {
    const channelId = String(req.params.channelId || '');
    const dateKey = String(req.params.dateKey || '');

    if (!ID_PATTERN.test(channelId) || !isValidDateKey(dateKey)) {
      res.status(400).json({ error: 'Invalid channel ID or date key.' });
      return;
    }

    const existing = stmtGetEntry.get(channelId, dateKey) as EntryRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Entry not found.' });
      return;
    }

    stmtDeleteEntry.run(channelId, dateKey);
    deleteUploadFile(existing.script_file);
    deleteUploadFile(existing.thumbnail_file);

    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/channels/:channelId/entries/:dateKey error:', err);
    res.status(500).json({ error: 'Failed to delete entry.' });
  }
});

const moveOrSwapEntryTx = db.transaction(
  (channelId: string, fromDateKey: string, targetDateKey: string, swap: boolean) => {
    const source = stmtGetEntry.get(channelId, fromDateKey) as EntryRow | undefined;
    if (!source) {
      return { status: 404 as const, error: 'Source entry not found.' };
    }

    const target = stmtGetEntry.get(channelId, targetDateKey) as EntryRow | undefined;
    const now = Date.now();

    if (!target) {
      stmtMoveEntryDate.run(`${channelId}__${targetDateKey}`, targetDateKey, now, source.id);
      return { status: 200 as const, swapped: false };
    }

    if (!swap) {
      return { status: 409 as const, error: 'Target date already has content.' };
    }

    const tempToken = `__swap__${crypto.randomUUID()}`;
    stmtMoveEntryDate.run(tempToken, tempToken, now, source.id);
    stmtMoveEntryDate.run(`${channelId}__${fromDateKey}`, fromDateKey, now, target.id);
    stmtMoveEntryDate.run(`${channelId}__${targetDateKey}`, targetDateKey, now, tempToken);
    return { status: 200 as const, swapped: true };
  }
);

app.post('/api/channels/:channelId/entries/:dateKey/move', (req: Request, res: Response) => {
  try {
    const channelId = String(req.params.channelId || '');
    const fromDateKey = String(req.params.dateKey || '');
    const body = req.body as Record<string, unknown>;
    const targetDateKey = typeof body.targetDateKey === 'string' ? body.targetDateKey.trim() : '';
    const swap = Boolean(body.swap);

    if (!ID_PATTERN.test(channelId) || !isValidDateKey(fromDateKey) || !isValidDateKey(targetDateKey)) {
      res.status(400).json({ error: 'Invalid channel ID or date key.' });
      return;
    }

    if (fromDateKey === targetDateKey) {
      const existing = stmtGetEntry.get(channelId, fromDateKey) as EntryRow | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Source entry not found.' });
        return;
      }
      res.json({ ok: true, swapped: false, entry: serializeEntry(existing) });
      return;
    }

    const result = moveOrSwapEntryTx(channelId, fromDateKey, targetDateKey, swap);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const moved = stmtGetEntry.get(channelId, targetDateKey) as EntryRow;
    res.json({
      ok: true,
      swapped: result.swapped,
      entry: serializeEntry(moved),
    });
  } catch (err) {
    console.error('POST /api/channels/:channelId/entries/:dateKey/move error:', err);
    res.status(500).json({ error: 'Failed to move entry.' });
  }
});

// Unknown /api routes return JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

// JSON error handler (e.g. body too large or invalid JSON)
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (!req.path.startsWith('/api')) {
    next(err);
    return;
  }
  const typedErr = err as { type?: string; status?: number };
  if (typedErr?.type === 'entity.too.large' || typedErr?.status === 413) {
    res.status(413).json({ error: 'Uploaded data is too large (max 30 MB per request).' });
    return;
  }
  if (typedErr?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  console.error('API error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

async function startServer() {
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.resolve(distDir, 'index.html');
    if (!fs.existsSync(indexHtmlPath)) {
      console.error(`Production build missing at ${indexHtmlPath}. Run "npm run build" first.`);
    }
    app.use(
      '/assets',
      express.static(path.resolve(distDir, 'assets'), {
        immutable: true,
        maxAge: '1y',
      })
    );
    app.use('/assets', (_req: Request, res: Response) => {
      res.status(404).type('text/plain').send('Asset not found.');
    });
    app.use(
      express.static(distDir, {
        index: false,
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(indexHtmlPath);
    });
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`Server running on http://localhost:${PORT} (SQLite: ${DB_PATH})`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, closing database cleanly...`);
    server.close(() => {
      try {
        db.pragma('wal_checkpoint(TRUNCATE)');
        db.close();
      } catch {
        // Ignore close errors
      }
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
