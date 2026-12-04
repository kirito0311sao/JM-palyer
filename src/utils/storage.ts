import type {
  DownloadTask,
  FolderViewMode,
  MediaItem,
  SortConfig,
  SortPreferencesMap,
  SortScopeKey,
} from '../types/media';
import { DEFAULT_SORT_PREFERENCES } from './libraryEngine';

const KEYS = {
  LIBRARY: 'jm_player_library_v1',
  SORTS: 'jm_player_sorts_v1',
  FOLDER_MODE: 'jm_player_folder_mode_v1',
  VAULT_PIN: 'jm_player_vault_pin_v1',
  DOWNLOADS: 'jm_player_downloads_v1',
  VIEW_LAYOUT: 'jm_player_view_layout_v1',
};

const DB_NAME = 'jm_player_blobs';
const STORE_NAME = 'media_blobs';

function openBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaBlob(key: string, blob: Blob): Promise<void> {
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback safely if IndexedDB is unavailable
  }
}

export async function loadMediaBlobUrl(key: string): Promise<string | null> {
  try {
    const db = await openBlobDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    if (blob instanceof Blob) {
      return URL.createObjectURL(blob);
    }
    return null;
  } catch {
    return null;
  }
}

export async function deleteMediaBlob(key: string): Promise<void> {
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage cleanup errors
  }
}

export function loadSortPreferences(): SortPreferencesMap {
  try {
    const raw = localStorage.getItem(KEYS.SORTS);
    if (!raw) return { ...DEFAULT_SORT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<Record<SortScopeKey, SortConfig>>;
    return {
      videos: parsed.videos || DEFAULT_SORT_PREFERENCES.videos,
      folders: parsed.folders || DEFAULT_SORT_PREFERENCES.folders,
      folderInside: parsed.folderInside || DEFAULT_SORT_PREFERENCES.folderInside,
      seriesList: parsed.seriesList || DEFAULT_SORT_PREFERENCES.seriesList,
      seriesEpisodes: parsed.seriesEpisodes || DEFAULT_SORT_PREFERENCES.seriesEpisodes,
      vault: parsed.vault || DEFAULT_SORT_PREFERENCES.vault,
    };
  } catch {
    return { ...DEFAULT_SORT_PREFERENCES };
  }
}

export function saveSortPreferences(sorts: SortPreferencesMap): void {
  try {
    localStorage.setItem(KEYS.SORTS, JSON.stringify(sorts));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadFolderViewMode(): FolderViewMode {
  try {
    const val = localStorage.getItem(KEYS.FOLDER_MODE);
    return val === 'all' ? 'all' : 'layered';
  } catch {
    return 'layered';
  }
}

export function saveFolderViewMode(mode: FolderViewMode): void {
  try {
    localStorage.setItem(KEYS.FOLDER_MODE, mode);
  } catch {
    // Ignore
  }
}

export function loadSavedLibrary(fallback: MediaItem[]): MediaItem[] {
  try {
    const raw = localStorage.getItem(KEYS.LIBRARY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as MediaItem[];
    if (!Array.isArray(parsed) || parsed.length === 0) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

export function saveLibrary(items: MediaItem[]): void {
  try {
    // Avoid persisting volatile blob: URLs; dbBlobKey rehydrates them on boot
    const serializable = items.map((item) => ({
      ...item,
      src: item.src.startsWith('blob:') ? '' : item.src,
    }));
    localStorage.setItem(KEYS.LIBRARY, JSON.stringify(serializable));
  } catch {
    // Ignore
  }
}

export function loadVaultPin(): string | null {
  try {
    return localStorage.getItem(KEYS.VAULT_PIN);
  } catch {
    return null;
  }
}

export function saveVaultPin(pin: string): void {
  try {
    localStorage.setItem(KEYS.VAULT_PIN, pin);
  } catch {
    // Ignore
  }
}

export function loadDownloadHistory(): DownloadTask[] {
  try {
    const raw = localStorage.getItem(KEYS.DOWNLOADS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DownloadTask[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDownloadHistory(tasks: DownloadTask[]): void {
  try {
    localStorage.setItem(KEYS.DOWNLOADS, JSON.stringify(tasks));
  } catch {
    // Ignore
  }
}

export function loadViewLayout(): 'list' | 'grid' {
  try {
    return localStorage.getItem(KEYS.VIEW_LAYOUT) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
}

export function saveViewLayout(layout: 'list' | 'grid'): void {
  try {
    localStorage.setItem(KEYS.VIEW_LAYOUT, layout);
  } catch {
    // Ignore
  }
}
