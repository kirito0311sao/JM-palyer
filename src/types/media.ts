export type SortField = 'name' | 'date' | 'size' | 'duration' | 'progress' | 'episode';
export type SortDirection = 'asc' | 'desc';

export interface SortConfig {
  field: SortField;
  direction: SortDirection;
}

export type SortScopeKey =
  | 'videos'
  | 'folders'
  | 'folderInside'
  | 'seriesList'
  | 'seriesEpisodes'
  | 'music'
  | 'vault';

export type SortPreferencesMap = Record<SortScopeKey, SortConfig>;

export type FolderViewMode = 'layered' | 'all';
export type LibrarySubTab = 'videos' | 'folders' | 'series';
export type MainTab = 'library' | 'music' | 'browse' | 'settings';

export interface BookmarkItem {
  id: string;
  timeSeconds: number;
  label: string;
  createdAt: number;
}

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  language: string;
  cues: SubtitleCue[];
}

export interface SubtitleStyle {
  fontSizePx: number;
  color: string;
  bgOpacity: number;
  bottomOffsetPx: number;
}

export interface MediaItem {
  id: string;
  title: string;
  filename: string;
  folderPath: string[];
  duration: number;
  sizeBytes: number;
  addedAt: number;
  resolution: string;
  mimeType: string;
  src: string;
  poster?: string;
  lastPosition: number;
  isPrivate: boolean;
  isAudioOnly?: boolean;
  customSeriesName?: string;
  bookmarks: BookmarkItem[];
  subtitles: SubtitleTrack[];
  sourceOrigin: 'builtin' | 'local' | 'stream';
  dbBlobKey?: string;
}

export interface FolderEntry {
  key: string;
  name: string;
  path: string[];
  displayPath: string;
  itemCount: number;
  subfolderCount: number;
  totalSizeBytes: number;
  latestAddedAt: number;
  totalDuration: number;
  previewPoster?: string;
}

export interface SeriesGroup {
  id: string;
  name: string;
  isOtherBucket: boolean;
  items: MediaItem[];
  totalDuration: number;
  totalSizeBytes: number;
  latestAddedAt: number;
  poster?: string;
}

export interface DownloadTask {
  id: string;
  pageUrl: string;
  mediaUrl: string;
  title: string;
  filename: string;
  format: string;
  mimeType: string;
  loadedBytes: number;
  totalBytes?: number;
  status: 'queued' | 'downloading' | 'completed' | 'blocked_drm' | 'error';
  message?: string;
  savedMediaId?: string;
  createdAt: number;
}
