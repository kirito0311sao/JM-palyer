import type {
  FolderEntry,
  MediaItem,
  SeriesGroup,
  SortConfig,
  SortPreferencesMap,
} from '../types/media';

export const DEFAULT_SORT_PREFERENCES: SortPreferencesMap = {
  videos: { field: 'date', direction: 'desc' },
  folders: { field: 'name', direction: 'asc' },
  folderInside: { field: 'name', direction: 'asc' },
  seriesList: { field: 'name', direction: 'asc' },
  seriesEpisodes: { field: 'episode', direction: 'asc' },
  music: { field: 'name', direction: 'asc' },
  vault: { field: 'date', direction: 'desc' },
};

export interface ParsedSeriesInfo {
  seriesName: string | null;
  season: number;
  episode: number;
  hasExplicitEpisode: boolean;
}

const STRIP_BRACKETS_RE = /\[[^\]]*\]|\([^)]*\)/g;
const NOISE_TOKENS_RE =
  /\b(1080p|720p|480p|2160p|4k|uhd|hd|x264|x265|h264|h265|hevc|av1|10bit|8bit|web-dl|webrip|bluray|bdrip|hdrip|aac|flac|opus|dual audio|multi sub|subbed|dubbed)\b/gi;

export function parseSeriesInfo(filenameOrTitle: string): ParsedSeriesInfo {
  const withoutExt = filenameOrTitle.replace(/\.(mp4|mkv|webm|avi|mov|m4v|mp3|m4a|ogg|ts|m3u8)$/i, '');
  const cleanTokens = withoutExt
    .replace(STRIP_BRACKETS_RE, ' ')
    .replace(/[._]/g, ' ')
    .replace(NOISE_TOKENS_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Pattern 1: S01E02 or S1 E2
  const sxeMatch = cleanTokens.match(/^(.*?)\s*\bS(\d{1,2})\s*E(\d{1,4})\b(.*)$/i);
  if (sxeMatch) {
    const base = sxeMatch[1].replace(/[-–:|]+$/, '').trim();
    if (base.length >= 2) {
      return {
        seriesName: normalizeSeriesTitle(base),
        season: Number(sxeMatch[2]),
        episode: Number(sxeMatch[3]),
        hasExplicitEpisode: true,
      };
    }
  }

  // Pattern 2: Season 1 Episode 2 / Ep 03 / Episode 12 / E04
  const epWordMatch = cleanTokens.match(
    /^(.*?)\s*(?:Season\s*(\d{1,2})\s*)?(?:\b(?:Episode|Ep\.?|E)\s*0*(\d{1,4})\b)(.*)$/i
  );
  if (epWordMatch) {
    const base = epWordMatch[1].replace(/[-–:|]+$/, '').trim();
    if (base.length >= 2) {
      return {
        seriesName: normalizeSeriesTitle(base),
        season: epWordMatch[2] ? Number(epWordMatch[2]) : 1,
        episode: Number(epWordMatch[3]),
        hasExplicitEpisode: true,
      };
    }
  }

  // Pattern 3: Dash-separated episode number like "One Piece - 1071 - Title" or "Naruto - 04"
  const dashEpMatch = cleanTokens.match(/^(.{2,}?)\s+[-–]\s+(\d{1,4})(?:\s+[-–:].*)?$/);
  if (dashEpMatch) {
    const num = Number(dashEpMatch[2]);
    // Avoid mistaking years like 2024 or 2025 for episode numbers unless prefixed cleanly
    if (num > 0 && num < 1900) {
      return {
        seriesName: normalizeSeriesTitle(dashEpMatch[1]),
        season: 1,
        episode: num,
        hasExplicitEpisode: true,
      };
    }
  }

  return {
    seriesName: null,
    season: 0,
    episode: 0,
    hasExplicitEpisode: false,
  };
}

export function normalizeSeriesTitle(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/[-–:|]+$/g, '')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function sortMediaItems(items: MediaItem[], sort: SortConfig): MediaItem[] {
  const factor = sort.direction === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    switch (sort.field) {
      case 'name':
        return a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }) * factor;
      case 'date':
        return (a.addedAt - b.addedAt) * factor;
      case 'size':
        return (a.sizeBytes - b.sizeBytes) * factor;
      case 'duration':
        return (a.duration - b.duration) * factor;
      case 'progress': {
        const progA = a.duration > 0 ? a.lastPosition / a.duration : 0;
        const progB = b.duration > 0 ? b.lastPosition / b.duration : 0;
        return (progA - progB) * factor;
      }
      case 'episode': {
        const infoA = parseSeriesInfo(a.filename || a.title);
        const infoB = parseSeriesInfo(b.filename || b.title);
        const keyA = infoA.season * 10000 + infoA.episode;
        const keyB = infoB.season * 10000 + infoB.episode;
        if (keyA !== keyB) {
          return (keyA - keyB) * factor;
        }
        return a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }) * factor;
      }
      default:
        return 0;
    }
  });
}

export function sortFolderEntries(folders: FolderEntry[], sort: SortConfig): FolderEntry[] {
  const factor = sort.direction === 'asc' ? 1 : -1;
  return [...folders].sort((a, b) => {
    switch (sort.field) {
      case 'name':
      case 'episode':
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) * factor;
      case 'date':
        return (a.latestAddedAt - b.latestAddedAt) * factor;
      case 'size':
        return (a.totalSizeBytes - b.totalSizeBytes) * factor;
      case 'duration':
        return (a.totalDuration - b.totalDuration) * factor;
      case 'progress':
        return (a.itemCount - b.itemCount) * factor;
      default:
        return 0;
    }
  });
}

export function groupMediaIntoSeries(
  items: MediaItem[],
  seriesListSort: SortConfig,
  seriesEpisodesSort: SortConfig
): SeriesGroup[] {
  const buckets = new Map<string, { displayName: string; items: MediaItem[]; explicitCount: number }>();
  const otherItems: MediaItem[] = [];

  for (const item of items) {
    const manualSeries = item.customSeriesName?.trim();
    if (manualSeries === '__other__') {
      otherItems.push(item);
      continue;
    }
    if (manualSeries) {
      const normalizedManual = normalizeSeriesTitle(manualSeries);
      const key = normalizedManual.toLowerCase();
      const existing = buckets.get(key);
      if (existing) {
        existing.items.push(item);
        existing.explicitCount += 1;
      } else {
        buckets.set(key, {
          displayName: normalizedManual,
          items: [item],
          explicitCount: 1,
        });
      }
      continue;
    }

    const parsed = parseSeriesInfo(item.filename || item.title);
    if (parsed.seriesName && parsed.hasExplicitEpisode) {
      const key = parsed.seriesName.toLowerCase();
      const existing = buckets.get(key);
      if (existing) {
        existing.items.push(item);
        existing.explicitCount += 1;
      } else {
        buckets.set(key, {
          displayName: parsed.seriesName,
          items: [item],
          explicitCount: 1,
        });
      }
    } else {
      otherItems.push(item);
    }
  }

  // Also check if any remaining items share an identical clean prefix (e.g. "Movie Part 1", "Movie Part 2")
  const groups: SeriesGroup[] = [];
  for (const [key, bucket] of buckets.entries()) {
    const sortedItems = sortMediaItems(bucket.items, seriesEpisodesSort);
    groups.push({
      id: `series_${key.replace(/[^a-z0-9]+/g, '_')}`,
      name: bucket.displayName,
      isOtherBucket: false,
      items: sortedItems,
      totalDuration: sortedItems.reduce((sum, i) => sum + i.duration, 0),
      totalSizeBytes: sortedItems.reduce((sum, i) => sum + i.sizeBytes, 0),
      latestAddedAt: Math.max(...sortedItems.map((i) => i.addedAt), 0),
      poster: sortedItems.find((i) => i.poster)?.poster,
    });
  }

  const factor = seriesListSort.direction === 'asc' ? 1 : -1;
  groups.sort((a, b) => {
    switch (seriesListSort.field) {
      case 'name':
      case 'episode':
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) * factor;
      case 'date':
        return (a.latestAddedAt - b.latestAddedAt) * factor;
      case 'size':
        return (a.totalSizeBytes - b.totalSizeBytes) * factor;
      case 'duration':
        return (a.totalDuration - b.totalDuration) * factor;
      case 'progress':
        return (a.items.length - b.items.length) * factor;
      default:
        return 0;
    }
  });

  if (otherItems.length > 0) {
    const sortedOthers = sortMediaItems(otherItems, seriesEpisodesSort);
    groups.push({
      id: 'series_other_videos',
      name: 'Other Videos',
      isOtherBucket: true,
      items: sortedOthers,
      totalDuration: sortedOthers.reduce((sum, i) => sum + i.duration, 0),
      totalSizeBytes: sortedOthers.reduce((sum, i) => sum + i.sizeBytes, 0),
      latestAddedAt: Math.max(...sortedOthers.map((i) => i.addedAt), 0),
      poster: sortedOthers.find((i) => i.poster)?.poster,
    });
  }

  return groups;
}

export function buildLayeredFolderContents(
  items: MediaItem[],
  currentPath: string[],
  folderSort: SortConfig,
  fileSort: SortConfig
): { folders: FolderEntry[]; files: MediaItem[] } {
  const childFolderMap = new Map<
    string,
    { items: MediaItem[]; directSubfolders: Set<string> }
  >();
  const directFiles: MediaItem[] = [];

  for (const item of items) {
    const pathMatchesPrefix = currentPath.every((seg, idx) => item.folderPath[idx] === seg);
    if (!pathMatchesPrefix) continue;

    if (item.folderPath.length === currentPath.length) {
      directFiles.push(item);
    } else if (item.folderPath.length > currentPath.length) {
      const nextSegment = item.folderPath[currentPath.length];
      let bucket = childFolderMap.get(nextSegment);
      if (!bucket) {
        bucket = { items: [], directSubfolders: new Set() };
        childFolderMap.set(nextSegment, bucket);
      }
      bucket.items.push(item);
      if (item.folderPath.length > currentPath.length + 1) {
        bucket.directSubfolders.add(item.folderPath[currentPath.length + 1]);
      }
    }
  }

  const folders: FolderEntry[] = [];
  for (const [name, bucket] of childFolderMap.entries()) {
    const path = [...currentPath, name];
    folders.push({
      key: path.join('/'),
      name,
      path,
      displayPath: path.join(' / '),
      itemCount: bucket.items.length,
      subfolderCount: bucket.directSubfolders.size,
      totalSizeBytes: bucket.items.reduce((sum, i) => sum + i.sizeBytes, 0),
      latestAddedAt: Math.max(...bucket.items.map((i) => i.addedAt), 0),
      totalDuration: bucket.items.reduce((sum, i) => sum + i.duration, 0),
      previewPoster: bucket.items.find((i) => i.poster)?.poster,
    });
  }

  return {
    folders: sortFolderEntries(folders, folderSort),
    files: sortMediaItems(directFiles, fileSort),
  };
}

export function buildAllFlattenedFolders(
  items: MediaItem[],
  folderSort: SortConfig
): FolderEntry[] {
  const leafFolderMap = new Map<string, { path: string[]; items: MediaItem[] }>();

  for (const item of items) {
    const path = item.folderPath.length > 0 ? item.folderPath : ['Root'];
    const key = path.join('/');
    const existing = leafFolderMap.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      leafFolderMap.set(key, { path, items: [item] });
    }
  }

  const folders: FolderEntry[] = [];
  for (const [key, bucket] of leafFolderMap.entries()) {
    const name = bucket.path[bucket.path.length - 1] || 'Root';
    folders.push({
      key,
      name,
      path: bucket.path,
      displayPath: bucket.path.join(' / '),
      itemCount: bucket.items.length,
      subfolderCount: 0,
      totalSizeBytes: bucket.items.reduce((sum, i) => sum + i.sizeBytes, 0),
      latestAddedAt: Math.max(...bucket.items.map((i) => i.addedAt), 0),
      totalDuration: bucket.items.reduce((sum, i) => sum + i.duration, 0),
      previewPoster: bucket.items.find((i) => i.poster)?.poster,
    });
  }

  return sortFolderEntries(folders, folderSort);
}

export function buildFlattenedFolderVideos(
  items: MediaItem[],
  currentPath: string[],
  fileSort: SortConfig
): MediaItem[] {
  const filtered = items.filter((item) =>
    currentPath.every((seg, idx) => item.folderPath[idx] === seg)
  );
  return sortMediaItems(filtered, fileSort);
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatSeasonEpisodeLabel(item: MediaItem): string | null {
  const parsed = parseSeriesInfo(item.filename || item.title);
  if (parsed.hasExplicitEpisode && parsed.episode > 0) {
    const s = String(Math.max(1, parsed.season)).padStart(2, '0');
    const e = String(parsed.episode).padStart(2, '0');
    const name = item.customSeriesName && item.customSeriesName !== '__other__'
      ? item.customSeriesName
      : parsed.seriesName;
    return name ? `${name} · S${s}E${e}` : `S${s}E${e}`;
  }
  if (item.customSeriesName && item.customSeriesName !== '__other__') {
    return item.customSeriesName;
  }
  return null;
}
