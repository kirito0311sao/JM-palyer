import {
  ArrowLeft,
  ChevronRight,
  Folder,
  FolderPlus,
  HardDrive,
  Play,
  PlusCircle,
  Smartphone,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { MediaItem } from '../types/media';
import {
  buildLayeredFolderContents,
  formatBytes,
  formatDuration,
  formatSeasonEpisodeLabel,
} from '../utils/libraryEngine';

interface DeviceBrowseTabProps {
  libraryItems: MediaItem[];
  onImportFiles: (files: FileList | null) => Promise<MediaItem[]>;
  onPlay: (item: MediaItem) => void;
}

export function DeviceBrowseTab({
  libraryItems,
  onImportFiles,
  onPlay,
}: DeviceBrowseTabProps) {
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  const [currentPath, setCurrentPath] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [recentDeviceItems, setRecentDeviceItems] = useState<MediaItem[]>([]);

  const deviceLibraryItems = useMemo(
    () => libraryItems.filter((item) => item.sourceOrigin === 'local'),
    [libraryItems]
  );

  // Combine all items visible in device storage explorer (preferring local device files,
  // while also letting users browse the entire indexed storage hierarchy)
  const explorerItems = useMemo(
    () => (deviceLibraryItems.length > 0 ? libraryItems : libraryItems),
    [deviceLibraryItems.length, libraryItems]
  );

  const { folders, files } = useMemo(
    () =>
      buildLayeredFolderContents(
        explorerItems,
        currentPath,
        { field: 'name', direction: 'asc' },
        { field: 'name', direction: 'asc' }
      ),
    [explorerItems, currentPath]
  );

  async function handlePickedStorage(fileList: FileList | null, sourceLabel: string) {
    const added = await onImportFiles(fileList);
    if (added.length > 0) {
      setRecentDeviceItems(added);
      const firstPath = added[0].folderPath;
      if (firstPath.length > 0) {
        setCurrentPath(firstPath);
      }
      setStatusMsg(`Loaded ${added.length} media file(s) from ${sourceLabel} into Library.`);
    } else if (fileList && fileList.length > 0) {
      setStatusMsg('No supported video or audio files found in that selection.');
    }
  }

  return (
    <section className="space-y-4">
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          void handlePickedStorage(e.target.files, 'device folder');
          e.target.value = '';
        }}
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        accept="video/*,audio/*"
        className="hidden"
        onChange={(e) => {
          void handlePickedStorage(e.target.files, 'device storage');
          e.target.value = '';
        }}
      />

      {/* Device Storage Picker Header Card */}
      <div className="rounded-2xl bg-[#111916] border border-[#10B981]/25 p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#17221D] border border-[#D4AF37]/30 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5 text-[#10B981]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#ECFDF5]">Device Storage Browser</h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Open your phone or computer storage to browse folders, scan videos &amp; music, and save
              them directly into your JM Player library.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#10B981] text-[#060807] text-sm font-bold hover:bg-[#059669] flex items-center justify-center gap-2 transition-colors"
          >
            <FolderPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Open Storage Folder</span>
          </button>

          <button
            type="button"
            onClick={() => filesInputRef.current?.click()}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#17221D] border border-[#D4AF37]/35 text-[#ECFDF5] text-sm font-semibold hover:border-[#D4AF37] flex items-center justify-center gap-2 transition-colors"
          >
            <PlusCircle className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
            <span>Pick Video / Audio Files</span>
          </button>
        </div>

        {statusMsg && (
          <p className="text-xs font-medium text-[#10B981] bg-[#060807]/60 border border-[#10B981]/20 rounded-xl px-3 py-2">
            {statusMsg}
          </p>
        )}
      </div>

      {/* Recently Scanned From Device */}
      {recentDeviceItems.length > 0 && (
        <div className="rounded-2xl bg-[#111916] border border-[#D4AF37]/25 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
              Just Loaded From Device ({recentDeviceItems.length})
            </h3>
            <button
              type="button"
              onClick={() => setRecentDeviceItems([])}
              className="text-xs text-[#94A3B8] hover:text-[#ECFDF5]"
            >
              Clear
            </button>
          </div>
          <div className="space-y-2">
            {recentDeviceItems.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPlay(item)}
                className="w-full min-h-[48px] p-2.5 rounded-xl bg-[#0B100E] border border-[#10B981]/15 hover:border-[#10B981]/45 flex items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#ECFDF5] truncate">{item.title}</p>
                  <p className="text-xs text-[#94A3B8] truncate">
                    {item.folderPath.join(' / ')} <span aria-hidden="true">·</span>{' '}
                    {formatBytes(item.sizeBytes)}
                  </p>
                </div>
                <Play className="w-4 h-4 text-[#10B981] shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Storage Directory Explorer */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-[#10B981]/15">
          <div className="flex items-center gap-2 min-w-0">
            <HardDrive className="w-4 h-4 text-[#10B981] shrink-0" aria-hidden="true" />
            <div className="flex items-center gap-1 text-xs overflow-x-auto">
              <button
                type="button"
                onClick={() => setCurrentPath([])}
                className={`px-2 py-1 rounded-lg font-semibold whitespace-nowrap ${
                  currentPath.length === 0
                    ? 'bg-[#10B981]/15 text-[#10B981]'
                    : 'text-[#94A3B8] hover:text-[#ECFDF5]'
                }`}
              >
                Internal Storage
              </button>
              {currentPath.map((seg, idx) => {
                const target = currentPath.slice(0, idx + 1);
                const isLast = idx === currentPath.length - 1;
                return (
                  <div key={target.join('/')} className="flex items-center gap-1">
                    <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => setCurrentPath(target)}
                      className={`px-2 py-1 rounded-lg font-semibold whitespace-nowrap ${
                        isLast
                          ? 'bg-[#10B981]/15 text-[#10B981]'
                          : 'text-[#94A3B8] hover:text-[#ECFDF5]'
                      }`}
                    >
                      {seg}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {currentPath.length > 0 && (
            <button
              type="button"
              onClick={() => setCurrentPath((prev) => prev.slice(0, -1))}
              className="min-h-[36px] px-3 rounded-lg bg-[#111916] border border-[#10B981]/20 text-xs font-semibold text-[#ECFDF5] flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Up</span>
            </button>
          )}
        </div>

        {/* Subfolders */}
        {folders.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {folders.map((folder) => (
              <button
                key={folder.key}
                type="button"
                onClick={() => setCurrentPath(folder.path)}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/15 hover:border-[#10B981]/45 text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#17221D] border border-[#D4AF37]/25 flex items-center justify-center shrink-0">
                    <Folder className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#ECFDF5] truncate">{folder.name}</p>
                    <p className="text-xs text-[#94A3B8] tabular-nums truncate">
                      {folder.itemCount} items <span aria-hidden="true">·</span>{' '}
                      {formatBytes(folder.totalSizeBytes)}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        {/* Files at this path */}
        {files.length > 0 && (
          <div className="space-y-2">
            {files.map((item) => {
              const ep = formatSeasonEpisodeLabel(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPlay(item)}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#111916] border border-[#10B981]/15 hover:border-[#10B981]/45 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#ECFDF5] truncate">{item.title}</p>
                    <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums truncate">
                      {item.resolution} <span aria-hidden="true">·</span>{' '}
                      {formatBytes(item.sizeBytes)} <span aria-hidden="true">·</span>{' '}
                      {formatDuration(item.duration)}
                      {ep && (
                        <>
                          {' '}
                          <span aria-hidden="true">·</span>{' '}
                          <span className="text-[#D4AF37]">{ep}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <span className="min-h-[36px] px-3 rounded-xl bg-[#10B981]/15 text-[#10B981] text-xs font-semibold flex items-center gap-1 shrink-0">
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>Play</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {folders.length === 0 && files.length === 0 && (
          <div className="rounded-2xl bg-[#111916] border border-[#10B981]/15 p-8 text-center">
            <p className="text-sm font-medium text-[#ECFDF5]">Folder is empty</p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Tap &ldquo;Open Storage Folder&rdquo; above to load videos or music from your device.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
