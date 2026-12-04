import { Clapperboard, Film, Folder, Globe, Lock, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DiscoveredMediaCandidate } from '../server';
import { BrowserTab } from './components/BrowserTab';
import { CinemaPlayer } from './components/CinemaPlayer';
import { FoldersTab } from './components/FoldersTab';
import { SeriesTab } from './components/SeriesTab';
import { VaultTab } from './components/VaultTab';
import { VideosTab } from './components/VideosTab';
import type {
  BookmarkItem,
  DownloadTask,
  FolderViewMode,
  MainTab,
  MediaItem,
  SortConfig,
  SortPreferencesMap,
  SortScopeKey,
  SubtitleTrack,
} from './types/media';
import { BUILTIN_SAMPLE_LIBRARY } from './utils/sampleCatalog';
import {
  deleteMediaBlob,
  loadDownloadHistory,
  loadFolderViewMode,
  loadMediaBlobUrl,
  loadSavedLibrary,
  loadSortPreferences,
  loadVaultPin,
  loadViewLayout,
  saveDownloadHistory,
  saveFolderViewMode,
  saveLibrary,
  saveMediaBlob,
  saveSortPreferences,
  saveVaultPin,
  saveViewLayout,
} from './utils/storage';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('videos');
  const [library, setLibrary] = useState<MediaItem[]>(() => loadSavedLibrary(BUILTIN_SAMPLE_LIBRARY));
  const [sorts, setSorts] = useState<SortPreferencesMap>(() => loadSortPreferences());
  const [folderMode, setFolderMode] = useState<FolderViewMode>(() => loadFolderViewMode());
  const [layout, setLayout] = useState<'list' | 'grid'>(() => loadViewLayout());

  // Vault state
  const [vaultPin, setVaultPin] = useState<string | null>(() => loadVaultPin());
  const [vaultUnlocked, setVaultUnlocked] = useState(false);

  // Player state
  const [activeMediaId, setActiveMediaId] = useState<string | null>(null);
  const [ephemeralStreamMedia, setEphemeralStreamMedia] = useState<MediaItem | null>(null);
  const [playerMode, setPlayerMode] = useState<'full' | 'mini'>('full');

  // Downloads state
  const [downloads, setDownloads] = useState<DownloadTask[]>(() => loadDownloadHistory());

  const quickImportRef = useRef<HTMLInputElement>(null);

  // Rehydrate IndexedDB blob URLs for imported/downloaded offline media
  useEffect(() => {
    let active = true;
    async function rehydrate() {
      const updated = await Promise.all(
        library.map(async (item) => {
          if (item.dbBlobKey && (!item.src || item.src.startsWith('blob:'))) {
            const url = await loadMediaBlobUrl(item.dbBlobKey);
            if (url) return { ...item, src: url };
          }
          return item;
        })
      );
      if (active) {
        setLibrary(updated);
      }
    }
    void rehydrate();
    return () => {
      active = false;
    };
  }, []);

  // Persist library & downloads
  useEffect(() => {
    saveLibrary(library);
  }, [library]);

  useEffect(() => {
    saveDownloadHistory(downloads);
  }, [downloads]);

  function updateScopeSort(scope: SortScopeKey, next: SortConfig) {
    setSorts((prev) => {
      const updated = { ...prev, [scope]: next };
      saveSortPreferences(updated);
      return updated;
    });
  }

  function handleChangeFolderMode(next: FolderViewMode) {
    setFolderMode(next);
    saveFolderViewMode(next);
  }

  function handleChangeLayout(next: 'list' | 'grid') {
    setLayout(next);
    saveViewLayout(next);
  }

  const publicLibrary = useMemo(() => library.filter((i) => !i.isPrivate), [library]);
  const vaultLibrary = useMemo(() => library.filter((i) => i.isPrivate), [library]);

  const activeMedia = useMemo(() => {
    if (ephemeralStreamMedia && ephemeralStreamMedia.id === activeMediaId) {
      return ephemeralStreamMedia;
    }
    return library.find((i) => i.id === activeMediaId) || null;
  }, [library, activeMediaId, ephemeralStreamMedia]);

  function handlePlayItem(item: MediaItem) {
    setEphemeralStreamMedia(null);
    setActiveMediaId(item.id);
    setPlayerMode('full');
  }

  function handlePlayStreamUrl(url: string, title: string) {
    const streamItem: MediaItem = {
      id: `stream_${Date.now()}`,
      title: title || 'Web Stream',
      filename: `${title || 'stream'}.mp4`,
      folderPath: ['Streams'],
      duration: 0,
      sizeBytes: 0,
      addedAt: Date.now(),
      resolution: 'Web Stream',
      mimeType: url.includes('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp4',
      src: url,
      lastPosition: 0,
      isPrivate: false,
      bookmarks: [],
      subtitles: [],
      sourceOrigin: 'stream',
    };
    setEphemeralStreamMedia(streamItem);
    setActiveMediaId(streamItem.id);
    setPlayerMode('full');
  }

  async function handleImportFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const imported: MediaItem[] = [];

    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
        continue;
      }
      const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const blobKey = `blob_${id}`;
      await saveMediaBlob(blobKey, file);
      const blobUrl = URL.createObjectURL(file);

      const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
      const segments = relPath
        ? relPath.split('/').slice(0, -1).filter(Boolean)
        : ['Device Imports'];

      imported.push({
        id,
        title: file.name.replace(/\.[^.]+$/, ''),
        filename: file.name,
        folderPath: segments.length > 0 ? segments : ['Device Imports'],
        duration: 0,
        sizeBytes: file.size,
        addedAt: Date.now(),
        resolution: file.type.startsWith('audio/') ? 'Audio' : 'Local HD',
        mimeType: file.type || 'video/mp4',
        src: blobUrl,
        lastPosition: 0,
        isPrivate: false,
        bookmarks: [],
        subtitles: [],
        sourceOrigin: 'local',
        dbBlobKey: blobKey,
      });
    }

    if (imported.length > 0) {
      setLibrary((prev) => [...imported, ...prev]);
    }
  }

  async function executeDownloadTask(task: DownloadTask) {
    setDownloads((prev) =>
      prev.map((d) => (d.id === task.id ? { ...d, status: 'downloading', message: undefined } : d))
    );

    try {
      const isSameOrigin = task.mediaUrl.startsWith(window.location.origin);
      const fetchEndpoint = isSameOrigin
        ? task.mediaUrl
        : `/api/media/download?url=${encodeURIComponent(task.mediaUrl)}&filename=${encodeURIComponent(
            task.filename
          )}`;

      const response = await fetch(fetchEndpoint);
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(errText || `Download failed (${response.status})`);
      }

      const contentLength = Number(response.headers.get('content-length') || 0);
      const reader = response.body?.getReader();
      const chunks: BlobPart[] = [];
      let loaded = 0;

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          loaded += value.byteLength;
          setDownloads((prev) =>
            prev.map((d) =>
              d.id === task.id
                ? { ...d, loadedBytes: loaded, totalBytes: contentLength || d.totalBytes }
                : d
            )
          );
        }
      }

      const blob = new Blob(chunks, { type: task.mimeType || 'video/mp4' });
      const mediaId = `dl_media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const blobKey = `blob_${mediaId}`;
      await saveMediaBlob(blobKey, blob);
      const blobUrl = URL.createObjectURL(blob);

      const newMedia: MediaItem = {
        id: mediaId,
        title: task.title,
        filename: task.filename,
        folderPath: ['Downloads', 'Web Saved'],
        duration: 0,
        sizeBytes: blob.size,
        addedAt: Date.now(),
        resolution: task.format,
        mimeType: task.mimeType || 'video/mp4',
        src: blobUrl,
        lastPosition: 0,
        isPrivate: false,
        bookmarks: [],
        subtitles: [],
        sourceOrigin: 'downloaded',
        dbBlobKey: blobKey,
      };

      setLibrary((prev) => [newMedia, ...prev]);
      setDownloads((prev) =>
        prev.map((d) =>
          d.id === task.id
            ? {
                ...d,
                status: 'completed',
                loadedBytes: blob.size,
                totalBytes: blob.size,
                savedMediaId: mediaId,
              }
            : d
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Download error';
      setDownloads((prev) =>
        prev.map((d) => (d.id === task.id ? { ...d, status: 'error', message: msg } : d))
      );
    }
  }

  function handleStartDownload(candidate: DiscoveredMediaCandidate, pageUrl: string) {
    if (!candidate.downloadable) {
      // Save HLS manifest as a playable stream item inside Downloads/Streams
      const mediaId = `stream_saved_${Date.now()}`;
      const savedStream: MediaItem = {
        id: mediaId,
        title: candidate.title,
        filename: `${candidate.title}.m3u8`,
        folderPath: ['Downloads', 'Web Streams'],
        duration: 0,
        sizeBytes: 0,
        addedAt: Date.now(),
        resolution: 'HLS',
        mimeType: candidate.mimeType,
        src: candidate.url,
        lastPosition: 0,
        isPrivate: false,
        bookmarks: [],
        subtitles: [],
        sourceOrigin: 'stream',
      };
      setLibrary((prev) => [savedStream, ...prev]);
      setDownloads((prev) => [
        {
          id: `dl_${Date.now()}`,
          pageUrl,
          mediaUrl: candidate.url,
          title: candidate.title,
          filename: savedStream.filename,
          format: candidate.format,
          mimeType: candidate.mimeType,
          loadedBytes: 0,
          status: 'completed',
          savedMediaId: mediaId,
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      return;
    }

    const ext = candidate.format.toLowerCase() === 'webm' ? 'webm' : 'mp4';
    const filename = `${candidate.title.replace(/[^a-zA-Z0-9._ -]/g, '_')}.${ext}`;
    const task: DownloadTask = {
      id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      pageUrl,
      mediaUrl: candidate.url,
      title: candidate.title,
      filename,
      format: candidate.format,
      mimeType: candidate.mimeType,
      loadedBytes: 0,
      totalBytes: candidate.sizeBytes,
      status: 'queued',
      createdAt: Date.now(),
    };

    setDownloads((prev) => [task, ...prev]);
    void executeDownloadTask(task);
  }

  function handleToggleVault(item: MediaItem) {
    setLibrary((prev) =>
      prev.map((m) => (m.id === item.id ? { ...m, isPrivate: !m.isPrivate } : m))
    );
  }

  async function handleDeleteMedia(item: MediaItem) {
    if (item.dbBlobKey) {
      await deleteMediaBlob(item.dbBlobKey);
    }
    if (activeMediaId === item.id) {
      setActiveMediaId(null);
    }
    setLibrary((prev) => prev.filter((m) => m.id !== item.id));
  }

  const navTabs: { id: MainTab; label: string; icon: typeof Film }[] = [
    { id: 'videos', label: 'Videos', icon: Film },
    { id: 'folders', label: 'Folders', icon: Folder },
    { id: 'series', label: 'Series', icon: Clapperboard },
    { id: 'browser', label: 'Browser', icon: Globe },
    { id: 'vault', label: 'Vault', icon: Lock },
  ];

  return (
    <div className="min-h-screen bg-[#060807] text-[#ECFDF5] flex flex-col">
      <input
        ref={quickImportRef}
        type="file"
        multiple
        accept="video/*,audio/*"
        className="hidden"
        onChange={(e) => {
          void handleImportFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Compact Sticky Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-[#060807]/90 backdrop-blur-md border-b border-[#10B981]/15 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('videos');
          }}
          className="font-display text-lg font-bold tracking-tight text-[#ECFDF5] whitespace-nowrap shrink-0 flex items-center gap-2"
        >
          <span className="w-2.5 h-2.5 rounded-sm bg-gradient-to-br from-[#10B981] to-[#D4AF37]" aria-hidden="true" />
          <span>JM Player</span>
        </a>

        <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
          {navTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                activeTab === tab.id
                  ? 'text-[#10B981] border-[#10B981]'
                  : 'text-[#94A3B8] border-transparent hover:text-[#ECFDF5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => quickImportRef.current?.click()}
          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#10B981] text-[#060807] text-xs font-bold hover:bg-[#059669] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Import Media</span>
        </button>
      </header>

      {/* Main Content Area */}
      <main
        className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 ${
          activeMedia && playerMode === 'mini' ? 'pb-40 md:pb-24' : 'pb-24 md:pb-14'
        }`}
      >
        {activeTab === 'videos' && (
          <VideosTab
            items={publicLibrary}
            sort={sorts.videos}
            layout={layout}
            activeMediaId={activeMediaId || undefined}
            onChangeSort={(next) => updateScopeSort('videos', next)}
            onChangeLayout={handleChangeLayout}
            onPlay={handlePlayItem}
            onToggleVault={handleToggleVault}
            onDelete={(item) => void handleDeleteMedia(item)}
            onImportFiles={(files) => void handleImportFiles(files)}
          />
        )}

        {activeTab === 'folders' && (
          <FoldersTab
            items={publicLibrary}
            folderMode={folderMode}
            folderSort={sorts.folders}
            insideSort={sorts.folderInside}
            layout={layout}
            activeMediaId={activeMediaId || undefined}
            onChangeFolderMode={handleChangeFolderMode}
            onChangeFolderSort={(next) => updateScopeSort('folders', next)}
            onChangeInsideSort={(next) => updateScopeSort('folderInside', next)}
            onChangeLayout={handleChangeLayout}
            onPlay={handlePlayItem}
            onToggleVault={handleToggleVault}
            onDelete={(item) => void handleDeleteMedia(item)}
          />
        )}

        {activeTab === 'series' && (
          <SeriesTab
            items={publicLibrary}
            seriesListSort={sorts.seriesList}
            seriesEpisodesSort={sorts.seriesEpisodes}
            layout={layout}
            activeMediaId={activeMediaId || undefined}
            onChangeSeriesListSort={(next) => updateScopeSort('seriesList', next)}
            onChangeSeriesEpisodesSort={(next) => updateScopeSort('seriesEpisodes', next)}
            onChangeLayout={handleChangeLayout}
            onPlay={handlePlayItem}
            onToggleVault={handleToggleVault}
            onDelete={(item) => void handleDeleteMedia(item)}
          />
        )}

        {activeTab === 'browser' && (
          <BrowserTab
            downloads={downloads}
            libraryItems={publicLibrary}
            onStartDownload={handleStartDownload}
            onRetryDownload={(task) => void executeDownloadTask(task)}
            onRemoveDownload={(id) => setDownloads((prev) => prev.filter((d) => d.id !== id))}
            onPlayStreamUrl={handlePlayStreamUrl}
            onPlaySavedMediaId={(id) => {
              const found = library.find((m) => m.id === id);
              if (found) handlePlayItem(found);
            }}
          />
        )}

        {activeTab === 'vault' && (
          <VaultTab
            items={vaultLibrary}
            vaultPin={vaultPin}
            isUnlocked={vaultUnlocked}
            sort={sorts.vault}
            layout={layout}
            activeMediaId={activeMediaId || undefined}
            onSetPin={(pin) => {
              saveVaultPin(pin);
              setVaultPin(pin);
              setVaultUnlocked(true);
            }}
            onUnlock={(attempt) => {
              if (attempt === vaultPin) {
                setVaultUnlocked(true);
                return true;
              }
              return false;
            }}
            onLockVault={() => setVaultUnlocked(false)}
            onChangeSort={(next) => updateScopeSort('vault', next)}
            onChangeLayout={handleChangeLayout}
            onPlay={handlePlayItem}
            onToggleVault={handleToggleVault}
            onDelete={(item) => void handleDeleteMedia(item)}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Tab Bar (5 tabs, compact height) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#060807]/95 backdrop-blur-md border-t border-[#10B981]/15 grid grid-cols-5 h-16 pb-safe"
      >
        {navTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                active ? 'text-[#10B981]' : 'text-[#94A3B8]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[10px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Unified Cinema Player & Mini-Player */}
      <CinemaPlayer
        media={activeMedia}
        mode={playerMode}
        onChangeMode={setPlayerMode}
        onClose={() => {
          setActiveMediaId(null);
          setEphemeralStreamMedia(null);
        }}
        onNext={() => {
          if (!activeMedia) return;
          const pool = activeMedia.isPrivate ? vaultLibrary : publicLibrary;
          const idx = pool.findIndex((m) => m.id === activeMedia.id);
          if (idx >= 0 && idx + 1 < pool.length) {
            handlePlayItem(pool[idx + 1]);
          }
        }}
        onPrev={() => {
          if (!activeMedia) return;
          const pool = activeMedia.isPrivate ? vaultLibrary : publicLibrary;
          const idx = pool.findIndex((m) => m.id === activeMedia.id);
          if (idx > 0) {
            handlePlayItem(pool[idx - 1]);
          }
        }}
        onUpdateProgress={(mediaId, pos, dur) => {
          setLibrary((prev) =>
            prev.map((m) =>
              m.id === mediaId
                ? {
                    ...m,
                    lastPosition: pos,
                    duration: dur && dur > 0 ? dur : m.duration,
                  }
                : m
            )
          );
        }}
        onAddSubtitleTrack={(mediaId, track) => {
          setLibrary((prev) =>
            prev.map((m) =>
              m.id === mediaId ? { ...m, subtitles: [...m.subtitles, track] } : m
            )
          );
        }}
        onAddBookmark={(mediaId, bm) => {
          setLibrary((prev) =>
            prev.map((m) =>
              m.id === mediaId ? { ...m, bookmarks: [...m.bookmarks, bm] } : m
            )
          );
        }}
        onDeleteBookmark={(mediaId, bmId) => {
          setLibrary((prev) =>
            prev.map((m) =>
              m.id === mediaId
                ? { ...m, bookmarks: m.bookmarks.filter((b) => b.id !== bmId) }
                : m
            )
          );
        }}
      />
    </div>
  );
}
