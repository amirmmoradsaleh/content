import type { CalendarEntry, Channel } from '../types';

export interface ChannelWithCount extends Channel {
  entryCount: number;
}

const MIGRATION_FLAG_KEY = 'yt_cal_migrated_to_sqlite';
const LEGACY_DB_NAME = 'yt_content_calendar_db';
const LEGACY_CHANNELS_STORE = 'channels';
const LEGACY_ENTRIES_STORE = 'entries';

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!response.ok) {
    if (response.status === 413) {
      throw new Error('Request payload too large (HTTP 413). Check Nginx client_max_body_size.');
    }
    if (isJson) {
      try {
        const data = (await response.json()) as { error?: string };
        if (data.error) throw new Error(data.error);
      } catch (err) {
        if (err instanceof Error && err.message && !err.message.startsWith('Unexpected token')) {
          throw err;
        }
      }
    }
    throw new Error(`Server error (HTTP ${response.status}). Make sure server.ts is running.`);
  }

  if (!isJson) {
    throw new Error(
      'API returned HTML instead of JSON. Start the backend server (npm start) and proxy /api to it.'
    );
  }

  return (await response.json()) as T;
}

export function makeEntryId(channelId: string, dateKey: string): string {
  return `${channelId}__${dateKey}`;
}

export async function getAllChannels(): Promise<ChannelWithCount[]> {
  const data = await apiRequest<{ channels: ChannelWithCount[] }>('/api/channels');
  return data.channels;
}

export async function createChannel(payload: {
  id?: string;
  name: string;
  logoDataUrl: string | null;
  createdAt?: number;
  updatedAt?: number;
}): Promise<ChannelWithCount> {
  const data = await apiRequest<{ channel: ChannelWithCount }>('/api/channels', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.channel;
}

export async function updateChannel(
  id: string,
  payload: {
    name: string;
    logoDataUrl: string | null;
  }
): Promise<ChannelWithCount> {
  const data = await apiRequest<{ channel: ChannelWithCount }>(
    `/api/channels/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
  return data.channel;
}

export async function deleteChannelAndEntries(channelId: string): Promise<void> {
  await apiRequest<{ ok: true }>(`/api/channels/${encodeURIComponent(channelId)}`, {
    method: 'DELETE',
  });
}

export async function getEntriesForChannel(channelId: string): Promise<CalendarEntry[]> {
  const data = await apiRequest<{ entries: CalendarEntry[] }>(
    `/api/channels/${encodeURIComponent(channelId)}/entries`
  );
  return data.entries;
}

export async function saveEntry(entry: CalendarEntry): Promise<CalendarEntry> {
  const data = await apiRequest<{ entry: CalendarEntry }>(
    `/api/channels/${encodeURIComponent(entry.channelId)}/entries/${encodeURIComponent(
      entry.dateKey
    )}`,
    {
      method: 'PUT',
      body: JSON.stringify(entry),
    }
  );
  return data.entry;
}

export async function deleteEntry(channelId: string, dateKey: string): Promise<void> {
  await apiRequest<{ ok: true }>(
    `/api/channels/${encodeURIComponent(channelId)}/entries/${encodeURIComponent(dateKey)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function moveEntry(
  channelId: string,
  fromDateKey: string,
  targetDateKey: string,
  swap: boolean
): Promise<{ ok: true; swapped: boolean; entry: CalendarEntry }> {
  return apiRequest<{ ok: true; swapped: boolean; entry: CalendarEntry }>(
    `/api/channels/${encodeURIComponent(channelId)}/entries/${encodeURIComponent(
      fromDateKey
    )}/move`,
    {
      method: 'POST',
      body: JSON.stringify({ targetDateKey, swap }),
    }
  );
}

// ---------------------------------------------------------------------------
// One-time read-only migration from legacy browser IndexedDB -> SQLite server
// ---------------------------------------------------------------------------
function readLegacyIndexedDb(): Promise<{ channels: Channel[]; entries: CalendarEntry[] } | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }

    const request = indexedDB.open(LEGACY_DB_NAME);
    let abortedForEmpty = false;

    request.onupgradeneeded = () => {
      // Legacy DB did not exist; abort creation so we don't leave an empty DB behind
      abortedForEmpty = true;
      request.transaction?.abort();
    };

    request.onerror = () => {
      resolve(null);
    };

    request.onsuccess = () => {
      if (abortedForEmpty) {
        resolve(null);
        return;
      }
      const db = request.result;
      if (
        !db.objectStoreNames.contains(LEGACY_CHANNELS_STORE) ||
        !db.objectStoreNames.contains(LEGACY_ENTRIES_STORE)
      ) {
        db.close();
        resolve(null);
        return;
      }

      const tx = db.transaction([LEGACY_CHANNELS_STORE, LEGACY_ENTRIES_STORE], 'readonly');
      const channelsReq = tx.objectStore(LEGACY_CHANNELS_STORE).getAll();
      const entriesReq = tx.objectStore(LEGACY_ENTRIES_STORE).getAll();

      tx.oncomplete = () => {
        db.close();
        resolve({
          channels: (channelsReq.result as Channel[]) ?? [],
          entries: (entriesReq.result as CalendarEntry[]) ?? [],
        });
      };

      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    };
  });
}

export async function migrateLegacyIndexedDbIfNeeded(
  existingServerChannels: ChannelWithCount[]
): Promise<boolean> {
  try {
    if (localStorage.getItem(MIGRATION_FLAG_KEY) === '1') {
      return false;
    }
  } catch {
    return false;
  }

  // Only auto-migrate when the server SQLite database is completely empty
  if (existingServerChannels.length > 0) {
    try {
      localStorage.setItem(MIGRATION_FLAG_KEY, '1');
    } catch {
      // Ignore storage failures
    }
    return false;
  }

  const legacy = await readLegacyIndexedDb();
  if (!legacy || legacy.channels.length === 0) {
    return false;
  }

  for (const channel of legacy.channels) {
    await createChannel({
      id: channel.id,
      name: channel.name,
      logoDataUrl: channel.logoDataUrl,
      createdAt: channel.createdAt,
      updatedAt: channel.updatedAt,
    });
  }

  for (const entry of legacy.entries) {
    await saveEntry(entry);
  }

  try {
    localStorage.setItem(MIGRATION_FLAG_KEY, '1');
  } catch {
    // Ignore storage failures
  }

  return true;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read text file'));
    reader.readAsText(file, 'UTF-8');
  });
}

export function isTextReadableFile(file: File): boolean {
  const name = file.name.toLowerCase();
  if (file.type.startsWith('text/')) return true;
  return ['.txt', '.md', '.markdown', '.srt', '.vtt', '.csv', '.json'].some((ext) =>
    name.endsWith(ext)
  );
}
