import { ArrowLeft, ChevronRight, Folder, FolderOpen, Layers, LayoutList } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FolderViewMode, LibrarySubTab, MediaItem, SortConfig, SortField } from '../types/media';
import {
  buildAllFlattenedFolders,
  buildFlattenedFolderVideos,
  buildLayeredFolderContents,
  formatBytes,
  formatDuration,
} from '../utils/libraryEngine';
import { MediaCard } from './MediaCard';
import { SortControlBar } from './SortControlBar';

interface FoldersTabProps {
  items: MediaItem[];
  folderMode: FolderViewMode;
  folderSort: SortConfig;
  insideSort: SortConfig;
  layout: 'list' | 'grid';
  activeMediaId?: string;
  librarySubTab: LibrarySubTab;
  onChangeLibrarySubTab: (next: LibrarySubTab) => void;
  onChangeFolderMode: (mode: FolderViewMode) => void;
  onChangeFolderSort: (next: SortConfig) => void;
  onChangeInsideSort: (next: SortConfig) => void;
  onChangeLayout: (next: 'list' | 'grid') => void;
  onPlay: (item: MediaItem) => void;
  onOpenOptions: (item: MediaItem) => void;
}

const FOLDER_SORT_FIELDS: { value: SortField; label: string }[] = [
  { value: 'name', label: 'Folder Name' },
  { value: 'date', label: 'Latest Added' },
  { value: 'size', label: 'Total Size' },
  { value: 'duration', label: 'Total Duration' },
  { value: 'progress', label: 'Video Count' },
];

const INSIDE_SORT_FIELDS: { value: SortField; label: string }[] = [
  { value: 'name', label: 'Name' },
  { value: 'date', label: 'Date Added' },
  { value: 'size', label: 'Size' },
  { value: 'duration', label: 'Duration' },
  { value: 'progress', label: 'Progress' },
];

export function FoldersTab({
  items,
  folderMode,
  folderSort,
  insideSort,
  layout,
  activeMediaId,
  librarySubTab,
  onChangeLibrarySubTab,
  onChangeFolderMode,
  onChangeFolderSort,
  onChangeInsideSort,
  onChangeLayout,
  onPlay,
  onOpenOptions,
}: FoldersTabProps) {
  const [currentPath, setCurrentPath] = useState<string[]>([]);

  const layeredData = useMemo(
    () => buildLayeredFolderContents(items, currentPath, folderSort, insideSort),
    [items, currentPath, folderSort, insideSort]
  );

  const allFlattenedFolders = useMemo(
    () => buildAllFlattenedFolders(items, folderSort),
    [items, folderSort]
  );

  const flattenedVideosHere = useMemo(
    () => buildFlattenedFolderVideos(items, currentPath, insideSort),
    [items, currentPath, insideSort]
  );

  const inSubfolder = currentPath.length > 0;
  const showTopSubTabsHere = !(folderMode === 'layered' && layeredData.folders.length === 0);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#ECFDF5]">
            {folderMode === 'layered'
              ? 'Layered Folders (Nested Tree)'
              : inSubfolder
              ? 'Unified Folder (All Nested Videos)'
              : 'All Folders (One Flat View)'}
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {folderMode === 'layered'
              ? 'Browse parent folders and subfolders layer by layer.'
              : inSubfolder
              ? 'Showing all videos from this folder and every subfolder combined.'
              : 'All nested folders flattened into one direct view.'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Folder view mode"
          className="flex items-center gap-1 p-1 rounded-xl bg-[#111916] border border-[#10B981]/20 shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeFolderMode('layered')}
            aria-pressed={folderMode === 'layered'}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              folderMode === 'layered'
                ? 'bg-[#10B981] text-[#060807]'
                : 'text-[#94A3B8] hover:text-[#ECFDF5]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Layered</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeFolderMode('all')}
            aria-pressed={folderMode === 'all'}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              folderMode === 'all'
                ? 'bg-[#10B981] text-[#060807]'
                : 'text-[#94A3B8] hover:text-[#ECFDF5]'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
            <span>All (Flat)</span>
          </button>
        </div>
      </div>

      {inSubfolder && (
        <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111916] border border-[#10B981]/15">
          <button
            type="button"
            onClick={() => setCurrentPath((prev) => prev.slice(0, -1))}
            aria-label="Go back one folder layer"
            className="min-h-[36px] px-2.5 rounded-lg bg-[#17221D] text-xs font-medium text-[#ECFDF5] hover:text-[#10B981] flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>
          <button
            type="button"
            onClick={() => setCurrentPath([])}
            className="min-h-[36px] px-2 rounded-lg text-xs font-medium text-[#94A3B8] hover:text-[#ECFDF5] whitespace-nowrap"
          >
            Root
          </button>
          {currentPath.map((seg, idx) => (
            <div key={`${seg}-${idx}`} className="flex items-center gap-1">
              <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setCurrentPath(currentPath.slice(0, idx + 1))}
                className={`min-h-[36px] px-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  idx === currentPath.length - 1
                    ? 'text-[#10B981]'
                    : 'text-[#94A3B8] hover:text-[#ECFDF5]'
                }`}
              >
                {seg}
              </button>
            </div>
          ))}
        </div>
      )}

      {folderMode === 'layered' ? (
        <>
          {layeredData.folders.length > 0 && (
            <>
              <SortControlBar
                label="Folders Sort"
                sort={folderSort}
                fields={FOLDER_SORT_FIELDS}
                onChangeSort={onChangeFolderSort}
                layout={layout}
                onChangeLayout={onChangeLayout}
                itemCountLabel={`${layeredData.folders.length} folders`}
                librarySubTab={librarySubTab}
                onChangeLibrarySubTab={onChangeLibrarySubTab}
              />
              <div
                className={
                  layout === 'grid'
                    ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3'
                    : 'space-y-2.5'
                }
              >
                {layeredData.folders.map((folder) => (
                  <button
                    key={folder.key}
                    type="button"
                    onClick={() => setCurrentPath(folder.path)}
                    className={
                      layout === 'grid'
                        ? 'flex flex-col items-start gap-2.5 p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/15 hover:border-[#10B981]/45 text-left transition-colors'
                        : 'w-full flex items-center gap-3 p-3 rounded-2xl bg-[#111916] border border-[#10B981]/15 hover:border-[#10B981]/45 text-left transition-colors'
                    }
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#17221D] border border-[#10B981]/20 flex items-center justify-center shrink-0">
                      {folder.subfolderCount > 0 ? (
                        <FolderOpen className="w-6 h-6 text-[#D4AF37]" aria-hidden="true" />
                      ) : (
                        <Folder className="w-6 h-6 text-[#10B981]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 w-full">
                      <h3 className="text-sm font-semibold text-[#ECFDF5] truncate">{folder.name}</h3>
                      <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums truncate">
                        {folder.itemCount} {folder.itemCount === 1 ? 'video' : 'videos'}
                        {folder.subfolderCount > 0 && (
                          <>
                            {' '}
                            <span aria-hidden="true">·</span> {folder.subfolderCount} subfolders
                          </>
                        )}{' '}
                        <span aria-hidden="true">·</span> {formatBytes(folder.totalSizeBytes)}
                      </p>
                    </div>
                    {layout === 'list' && (
                      <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            </>
          )}

          {layeredData.files.length > 0 && (
            <>
              <SortControlBar
                label="Inside Folder Sort"
                sort={insideSort}
                fields={INSIDE_SORT_FIELDS}
                onChangeSort={onChangeInsideSort}
                layout={layout}
                onChangeLayout={onChangeLayout}
                itemCountLabel={`${layeredData.files.length} files`}
                librarySubTab={!showTopSubTabsHere ? librarySubTab : undefined}
                onChangeLibrarySubTab={!showTopSubTabsHere ? onChangeLibrarySubTab : undefined}
              />
              <div
                className={
                  layout === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
                    : 'space-y-2.5'
                }
              >
                {layeredData.files.map((item) => (
                  <MediaCard
                    key={item.id}
                    item={item}
                    layout={layout}
                    isActive={item.id === activeMediaId}
                    onPlay={onPlay}
                    onOpenOptions={onOpenOptions}
                  />
                ))}
              </div>
            </>
          )}
        </>
      ) : inSubfolder ? (
        <>
          <SortControlBar
            label="Inside Folder Sort"
            sort={insideSort}
            fields={INSIDE_SORT_FIELDS}
            onChangeSort={onChangeInsideSort}
            layout={layout}
            onChangeLayout={onChangeLayout}
            itemCountLabel={`${flattenedVideosHere.length} combined videos`}
            librarySubTab={librarySubTab}
            onChangeLibrarySubTab={onChangeLibrarySubTab}
          />
          <div
            className={
              layout === 'grid'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
                : 'space-y-2.5'
            }
          >
            {flattenedVideosHere.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
                layout={layout}
                isActive={item.id === activeMediaId}
                onPlay={onPlay}
                onOpenOptions={onOpenOptions}
              />
            ))}
          </div>
        </>
      ) : (
        <>
          <SortControlBar
            label="Folders Sort"
            sort={folderSort}
            fields={FOLDER_SORT_FIELDS}
            onChangeSort={onChangeFolderSort}
            layout={layout}
            onChangeLayout={onChangeLayout}
            itemCountLabel={`${allFlattenedFolders.length} folders`}
            librarySubTab={librarySubTab}
            onChangeLibrarySubTab={onChangeLibrarySubTab}
          />
          <div
            className={
              layout === 'grid'
                ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3'
                : 'space-y-2.5'
            }
          >
            {allFlattenedFolders.map((folder) => (
              <button
                key={folder.key}
                type="button"
                onClick={() => setCurrentPath(folder.path)}
                className={
                  layout === 'grid'
                    ? 'flex flex-col items-start gap-2.5 p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/15 hover:border-[#10B981]/45 text-left transition-colors'
                    : 'w-full flex items-center gap-3 p-3 rounded-2xl bg-[#111916] border border-[#10B981]/15 hover:border-[#10B981]/45 text-left transition-colors'
                }
              >
                <div className="w-12 h-12 rounded-xl bg-[#17221D] border border-[#10B981]/20 flex items-center justify-center shrink-0">
                  <Folder className="w-6 h-6 text-[#10B981]" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 w-full">
                  <h3 className="text-sm font-semibold text-[#ECFDF5] truncate">{folder.name}</h3>
                  <p className="text-[11px] text-[#64748B] truncate">{folder.displayPath}</p>
                  <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums truncate">
                    {folder.itemCount} videos <span aria-hidden="true">·</span>{' '}
                    {formatDuration(folder.totalDuration)} <span aria-hidden="true">·</span>{' '}
                    {formatBytes(folder.totalSizeBytes)}
                  </p>
                </div>
                {layout === 'list' && (
                  <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
