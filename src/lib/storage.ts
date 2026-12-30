import type { CalendarEntry, Channel } from '../types';

const DB_NAME = 'yt_content_calendar_db';
const DB_VERSION = 1;
const CHANNELS_STORE = 'channels';
const ENTRIES_STORE = 'entries';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CHANNELS_STORE)) {
        db.createObjectStore(CHANNELS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(ENTRIES_STORE)) {
        const entryStore = db.createObjectStore(ENTRIES_STORE, { keyPath: 'id' });
        entryStore.createIndex('by_channel', 'channelId', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('خطا در باز کردن پایگاه داده محلی'));
  });
}

export function makeEntryId(channelId: string, dateKey: string): string {
  return `${channelId}__${dateKey}`;
}

export async function getAllChannels(): Promise<Channel[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CHANNELS_STORE, 'readonly');
    const store = tx.objectStore(CHANNELS_STORE);
    const req = store.getAll();
    req.onsuccess = () => {
      const list = (req.result as Channel[]).sort((a, b) => b.createdAt - a.createdAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error ?? new Error('خطا در خواندن لیست کانال‌ها'));
    tx.oncomplete = () => db.close();
  });
}

export async function saveChannel(channel: Channel): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CHANNELS_STORE, 'readwrite');
    tx.objectStore(CHANNELS_STORE).put(channel);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('خطا در ذخیره کانال'));
    };
  });
}

export async function deleteChannelAndEntries(channelId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([CHANNELS_STORE, ENTRIES_STORE], 'readwrite');
    tx.objectStore(CHANNELS_STORE).delete(channelId);

    const entryStore = tx.objectStore(ENTRIES_STORE);
    const index = entryStore.index('by_channel');
    const cursorReq = index.openCursor(IDBKeyRange.only(channelId));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('خطا در حذف کانال'));
    };
  });
}

export async function getEntriesForChannel(channelId: string): Promise<CalendarEntry[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ENTRIES_STORE, 'readonly');
    const index = tx.objectStore(ENTRIES_STORE).index('by_channel');
    const req = index.getAll(IDBKeyRange.only(channelId));
    req.onsuccess = () => resolve(req.result as CalendarEntry[]);
    req.onerror = () => reject(req.error ?? new Error('خطا در خواندن محتوای تقویم'));
    tx.oncomplete = () => db.close();
  });
}

export async function getEntry(channelId: string, dateKey: string): Promise<CalendarEntry | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ENTRIES_STORE, 'readonly');
    const req = tx.objectStore(ENTRIES_STORE).get(makeEntryId(channelId, dateKey));
    req.onsuccess = () => resolve((req.result as CalendarEntry | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('خطا در خواندن محتوای روز'));
    tx.oncomplete = () => db.close();
  });
}

export async function saveEntry(entry: CalendarEntry): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ENTRIES_STORE, 'readwrite');
    tx.objectStore(ENTRIES_STORE).put(entry);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('خطا در ذخیره محتوای روز'));
    };
  });
}

export async function deleteEntry(channelId: string, dateKey: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ENTRIES_STORE, 'readwrite');
    tx.objectStore(ENTRIES_STORE).delete(makeEntryId(channelId, dateKey));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('خطا در حذف محتوای روز'));
    };
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('خطا در خواندن فایل'));
    reader.readAsDataURL(file);
  });
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('خطا در خواندن متن فایل'));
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
