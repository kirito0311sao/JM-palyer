import { Film, FolderSearch, Music2, Settings } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CinemaPlayer } from './components/CinemaPlayer';
import { DeviceBrowseTab } from './components/DeviceBrowseTab';
import { FoldersTab } from './components/FoldersTab';
import { MediaActionSheet } from './components/MediaActionSheet';
import { MusicTab } from './components/MusicTab';
import { SeriesTab } from './components/SeriesTab';
import { SettingsTab } from './components/SettingsTab';
import { VideosTab } from './components/VideosTab';
import type {
  FolderViewMode,
  LibrarySubTab,
  MainTab,
  MediaItem,
  SortConfig,
  SortPreferencesMap,
  SortScopeKey,
} from './types/media';
import { groupMediaIntoSeries } from './utils/libraryEngine';
import { BUILTIN_SAMPLE_LIBRARY } from './utils/sampleCatalog';
import {
  deleteMediaBlob,
  loadFolderViewMode,
  loadMediaBlobUrl,
  loadSavedLibrary,
  loadShowContinueWatching,
  loadSortPreferences,
  loadVaultPin,
  loadViewLayout,
  saveFolderViewMode,
  saveLibrary,
  saveMediaBlob,
  saveShowContinueWatching,
  saveSortPreferences,
  saveVaultPin,
  saveViewLayout,
} from './utils/storage';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('library');
  const [librarySubTab, setLibrarySubTab] = useState<LibrarySubTab>('videos');
  const [library, setLibrary] = useState<MediaItem[]>(() => loadSavedLibrary(BUILTIN_SAMPLE_LIBRARY));
  const [sorts, setSorts] = useState<SortPreferencesMap>(() => loadSortPreferences());
  const [folderMode, setFolderMode] = useState<FolderViewMode>(() => loadFolderViewMode());
  const [layout, setLayout] = useState<'list' | 'grid'>(() => loadViewLayout());
  const [showContinueWatching, setShowContinueWatching] = useState<boolean>(() =>
    loadShowContinueWatching()
  );

  // Vault state (accessible via Settings only)
  const [vaultPin, setVaultPin] = useState<string | null>(() => loadVaultPin());
  const [vaultUnlocked, setVaultUnlocked] = useState(false);

  // Player state
  const [activeMediaId, setActiveMediaId] = useState<string | null>(null);
  const [playerMode, setPlayerMode] = useState<'full' | 'mini'>('full');
  const [openAsAudioOnly, setOpenAsAudioOnly] = useState(false);

  // 3-dot Action Menu target
  const [actionTargetItem, setActionTargetItem] = useState<MediaItem | null>(null);

  // Rehydrate IndexedDB blob URLs for imported offline media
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

  // Persist library
  useEffect(() => {
    saveLibrary(library);
  }, [library]);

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

  function handleToggleContinueWatching(next: boolean) {
    setShowContinueWatching(next);
    saveShowContinueWatching(next);
  }

  const publicLibrary = useMemo(() => library.filter((i) => !i.isPrivate), [library]);
  const vaultLibrary = useMemo(() => library.filter((i) => i.isPrivate), [library]);

  const availableSeriesNames = useMemo(
    () =>
      groupMediaIntoSeries(publicLibrary, sorts.seriesList, sorts.seriesEpisodes)
        .filter((g) => !g.isOtherBucket)
        .map((g) => g.name),
    [publicLibrary, sorts.seriesList, sorts.seriesEpisodes]
  );

  const activeMedia = useMemo(
    () => library.find((i) => i.id === activeMediaId) || null,
    [library, activeMediaId]
  );

  function handlePlayItem(item: MediaItem, audioOnly = false) {
    setOpenAsAudioOnly(audioOnly);
    setActiveMediaId(item.id);
    setPlayerMode('full');
  }

  async function handleImportFiles(fileList: FileList | null): Promise<MediaItem[]> {
    if (!fileList || fileList.length === 0) return [];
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
        : [file.type.startsWith('audio/') ? 'Music' : 'Device Storage'];

      imported.push({
        id,
        title: file.name.replace(/\.[^.]+$/, ''),
        filename: file.name,
        folderPath: segments.length > 0 ? segments : ['Device Storage'],
        duration: 0,
        sizeBytes: file.size,
        addedAt: Date.now(),
        resolution: file.type.startsWith('audio/') ? 'Audio' : 'Local HD',
        mimeType: file.type || 'video/mp4',
        src: blobUrl,
        lastPosition: 0,
        isPrivate: false,
        isAudioOnly: file.type.startsWith('audio/'),
        bookmarks: [],
        subtitles: [],
        sourceOrigin: 'local',
        dbBlobKey: blobKey,
      });
    }

    if (imported.length > 0) {
      setLibrary((prev) => [...imported, ...prev]);
    }
    return imported;
  }

  function handleRenameMedia(item: MediaItem, newTitle: string) {
    setLibrary((prev) =>
      prev.map((m) => (m.id === item.id ? { ...m, title: newTitle } : m))
    );
  }

  function handleAssignSeries(item: MediaItem, seriesName: string) {
    setLibrary((prev) =>
      prev.map((m) => (m.id === item.id ? { ...m, customSeriesName: seriesName } : m))
    );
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
    { id: 'library', label: 'Library', icon: Film },
    { id: 'music', label: 'Music', icon: Music2 },
    { id: 'browse', label: 'Browse', icon: FolderSearch },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#060807] text-[#ECFDF5] flex flex-col">
      {/* Compact Sticky Top Bar (No Import Media button) */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-[#060807]/90 backdrop-blur-md border-b border-[#10B981]/15 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('library');
            setLibrarySubTab('videos');
          }}
          className="font-display text-lg font-bold tracking-tight text-[#ECFDF5] whitespace-nowrap shrink-0 flex items-center gap-2"
        >
          <span
            className="w-2.5 h-2.5 rounded-sm bg-gradient-to-br from-[#10B981] to-[#D4AF37]"
            aria-hidden="true"
          />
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
      </header>

      {/* Main Content Area */}
      <main
        className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 ${
          activeMedia && playerMode === 'mini' ? 'pb-40 md:pb-24' : 'pb-24 md:pb-14'
        }`}
      >
        {activeTab === 'library' && librarySubTab === 'videos' && (
          <VideosTab
            items={publicLibrary}
            sort={sorts.videos}
            layout={layout}
            showContinueWatching={showContinueWatching}
            activeMediaId={activeMediaId || undefined}
            librarySubTab={librarySubTab}
            onChangeLibrarySubTab={setLibrarySubTab}
            onChangeSort={(next) => updateScopeSort('videos', next)}
            onChangeLayout={handleChangeLayout}
            onPlay={(item) => handlePlayItem(item, false)}
            onOpenOptions={setActionTargetItem}
          />
        )}

        {activeTab === 'library' && librarySubTab === 'folders' && (
          <FoldersTab
            items={publicLibrary}
            folderMode={folderMode}
            folderSort={sorts.folders}
            insideSort={sorts.folderInside}
            layout={layout}
            activeMediaId={activeMediaId || undefined}
            librarySubTab={librarySubTab}
            onChangeLibrarySubTab={setLibrarySubTab}
            onChangeFolderMode={handleChangeFolderMode}
            onChangeFolderSort={(next) => updateScopeSort('folders', next)}
            onChangeInsideSort={(next) => updateScopeSort('folderInside', next)}
            onChangeLayout={handleChangeLayout}
            onPlay={(item) => handlePlayItem(item, false)}
            onOpenOptions={setActionTargetItem}
          />
        )}

        {activeTab === 'library' && librarySubTab === 'series' && (
          <SeriesTab
            items={publicLibrary}
            seriesListSort={sorts.seriesList}
            seriesEpisodesSort={sorts.seriesEpisodes}
            layout={layout}
            activeMediaId={activeMediaId || undefined}
            librarySubTab={librarySubTab}
            onChangeLibrarySubTab={setLibrarySubTab}
            onChangeSeriesListSort={(next) => updateScopeSort('seriesList', next)}
            onChangeSeriesEpisodesSort={(next) => updateScopeSort('seriesEpisodes', next)}
            onChangeLayout={handleChangeLayout}
            onPlay={(item) => handlePlayItem(item, false)}
            onOpenOptions={setActionTargetItem}
          />
        )}

        {activeTab === 'music' && (
          <MusicTab
            items={publicLibrary}
            sort={sorts.music}
            layout={layout}
            activeMediaId={activeMediaId || undefined}
            onChangeSort={(next) => updateScopeSort('music', next)}
            onChangeLayout={handleChangeLayout}
            onPlayAudio={(item) => handlePlayItem(item, true)}
            onOpenOptions={setActionTargetItem}
          />
        )}

        {activeTab === 'browse' && (
          <DeviceBrowseTab
            libraryItems={publicLibrary}
            onImportFiles={handleImportFiles}
            onPlay={(item) => handlePlayItem(item, item.mimeType.startsWith('audio/'))}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            showContinueWatching={showContinueWatching}
            onToggleContinueWatching={handleToggleContinueWatching}
            vaultItems={vaultLibrary}
            vaultPin={vaultPin}
            vaultUnlocked={vaultUnlocked}
            vaultSort={sorts.vault}
            layout={layout}
            activeMediaId={activeMediaId || undefined}
            onSetVaultPin={(pin) => {
              saveVaultPin(pin);
              setVaultPin(pin);
              setVaultUnlocked(true);
            }}
            onUnlockVault={(attempt) => {
              if (attempt === vaultPin) {
                setVaultUnlocked(true);
                return true;
              }
              return false;
            }}
            onLockVault={() => setVaultUnlocked(false)}
            onChangeVaultSort={(next) => updateScopeSort('vault', next)}
            onChangeLayout={handleChangeLayout}
            onPlay={(item) => handlePlayItem(item, false)}
            onOpenOptions={setActionTargetItem}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Tab Bar (4 tabs: Library, Music, Browse, Settings) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#060807]/95 backdrop-blur-md border-t border-[#10B981]/15 grid grid-cols-4 h-16 pb-safe"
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

      {/* 3-Dot Media Options Sheet */}
      {actionTargetItem && (
        <MediaActionSheet
          key={actionTargetItem.id}
          item={actionTargetItem}
          availableSeriesNames={availableSeriesNames}
          onClose={() => setActionTargetItem(null)}
          onPlay={(item) => handlePlayItem(item, Boolean(item.isAudioOnly))}
          onRename={handleRenameMedia}
          onAssignSeries={handleAssignSeries}
          onToggleVault={handleToggleVault}
          onDelete={(item) => void handleDeleteMedia(item)}
        />
      )}

      {/* Unified Cinema Player & Mini-Player */}
      <CinemaPlayer
        media={activeMedia}
        mode={playerMode}
        initialAudioOnly={openAsAudioOnly}
        onChangeMode={setPlayerMode}
        onClose={() => {
          setActiveMediaId(null);
          setOpenAsAudioOnly(false);
        }}
        onNext={() => {
          if (!activeMedia) return;
          const pool = activeMedia.isPrivate ? vaultLibrary : publicLibrary;
          const idx = pool.findIndex((m) => m.id === activeMedia.id);
          if (idx >= 0 && idx + 1 < pool.length) {
            handlePlayItem(pool[idx + 1], openAsAudioOnly);
          }
        }}
        onPrev={() => {
          if (!activeMedia) return;
          const pool = activeMedia.isPrivate ? vaultLibrary : publicLibrary;
          const idx = pool.findIndex((m) => m.id === activeMedia.id);
          if (idx > 0) {
            handlePlayItem(pool[idx - 1], openAsAudioOnly);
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
