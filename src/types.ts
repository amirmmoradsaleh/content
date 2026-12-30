export interface Channel {
  id: string;
  name: string;
  logoDataUrl: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface CalendarEntry {
  id: string; // `${channelId}__${dateKey}`
  channelId: string;
  dateKey: string; // YYYY-MM-DD (Gregorian)
  scriptFileName: string | null;
  scriptFileType: string | null;
  scriptFileSize: number | null;
  scriptTextContent: string | null;
  scriptDataUrl: string | null;
  thumbnailDataUrl: string | null;
  thumbnailFileName: string | null;
  title: string;
  titles?: string[];
  description: string;
  tags: string[];
  updatedAt: number;
}

export type AppView =
  | { kind: 'home' }
  | { kind: 'calendar'; channelId: string }
  | { kind: 'editor'; channelId: string; dateKey: string };
