import { ArrowLeft, ChevronRight, Clapperboard, Film } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { LibrarySubTab, MediaItem, SortConfig, SortField } from '../types/media';
import { formatBytes, formatDuration, groupMediaIntoSeries } from '../utils/libraryEngine';
import { MediaCard } from './MediaCard';
import { SortControlBar } from './SortControlBar';

interface SeriesTabProps {
  items: MediaItem[];
  seriesListSort: SortConfig;
  seriesEpisodesSort: SortConfig;
  layout: 'list' | 'grid';
  activeMediaId?: string;
  librarySubTab: LibrarySubTab;
  onChangeLibrarySubTab: (next: LibrarySubTab) => void;
  onChangeSeriesListSort: (next: SortConfig) => void;
  onChangeSeriesEpisodesSort: (next: SortConfig) => void;
  onChangeLayout: (next: 'list' | 'grid') => void;
  onPlay: (item: MediaItem) => void;
  onOpenOptions: (item: MediaItem) => void;
}

const SERIES_LIST_SORT_FIELDS: { value: SortField; label: string }[] = [
  { value: 'name', label: 'Series Name' },
  { value: 'date', label: 'Latest Episode' },
  { value: 'size', label: 'Total Size' },
  { value: 'duration', label: 'Total Duration' },
  { value: 'progress', label: 'Episode Count' },
];

const SERIES_EPISODE_SORT_FIELDS: { value: SortField; label: string }[] = [
  { value: 'episode', label: 'Episode #' },
  { value: 'name', label: 'Title' },
  { value: 'date', label: 'Date Added' },
  { value: 'size', label: 'Size' },
  { value: 'duration', label: 'Duration' },
  { value: 'progress', label: 'Progress' },
];

export function SeriesTab({
  items,
  seriesListSort,
  seriesEpisodesSort,
  layout,
  activeMediaId,
  librarySubTab,
  onChangeLibrarySubTab,
  onChangeSeriesListSort,
  onChangeSeriesEpisodesSort,
  onChangeLayout,
  onPlay,
  onOpenOptions,
}: SeriesTabProps) {
  const [selectedSeriesId, setSelectedSeriesId] = useState<string | null>(null);

  const seriesGroups = useMemo(
    () => groupMediaIntoSeries(items, seriesListSort, seriesEpisodesSort),
    [items, seriesListSort, seriesEpisodesSort]
  );

  const activeGroup = useMemo(
    () => seriesGroups.find((g) => g.id === selectedSeriesId) || null,
    [seriesGroups, selectedSeriesId]
  );

  if (activeGroup) {
    return (
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedSeriesId(null)}
            aria-label="Back to all series"
            className="min-h-[40px] px-3 rounded-xl bg-[#111916] border border-[#10B981]/20 text-xs font-semibold text-[#ECFDF5] hover:border-[#10B981]/50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>All Series</span>
          </button>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#ECFDF5] truncate">{activeGroup.name}</h2>
            <p className="text-xs text-[#94A3B8] tabular-nums">
              {activeGroup.items.length} {activeGroup.isOtherBucket ? 'videos' : 'episodes'}{' '}
              <span aria-hidden="true">·</span> {formatDuration(activeGroup.totalDuration)}{' '}
              <span aria-hidden="true">·</span> {formatBytes(activeGroup.totalSizeBytes)}
            </p>
          </div>
        </div>

        <SortControlBar
          label="Episodes Sort"
          sort={seriesEpisodesSort}
          fields={SERIES_EPISODE_SORT_FIELDS}
          onChangeSort={onChangeSeriesEpisodesSort}
          layout={layout}
          onChangeLayout={onChangeLayout}
          itemCountLabel={`${activeGroup.items.length} items`}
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
          {activeGroup.items.map((item) => (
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
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-[#ECFDF5]">Auto-Grouped Series & Anime</h2>
        <p className="text-xs text-[#94A3B8]">
          Episodes with matching show titles are grouped automatically; standalone clips appear in Other Videos.
        </p>
      </div>

      <SortControlBar
        label="Series Sort"
        sort={seriesListSort}
        fields={SERIES_LIST_SORT_FIELDS}
        onChangeSort={onChangeSeriesListSort}
        layout={layout}
        onChangeLayout={onChangeLayout}
        itemCountLabel={`${seriesGroups.length} groups`}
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
        {seriesGroups.map((group) => (
          <button
            key={group.id}
            type="button"
            onClick={() => setSelectedSeriesId(group.id)}
            className={`group rounded-2xl bg-[#111916] border text-left transition-colors ${
              layout === 'grid'
                ? 'flex flex-col overflow-hidden'
                : 'w-full flex items-center gap-3 p-3'
            } ${
              group.isOtherBucket
                ? 'border-[#D4AF37]/25 hover:border-[#D4AF37]/60'
                : 'border-[#10B981]/20 hover:border-[#10B981]/50'
            }`}
          >
            <div
              className={`relative bg-[#060807] shrink-0 overflow-hidden ${
                layout === 'grid' ? 'w-full aspect-video' : 'w-24 aspect-video rounded-xl'
              }`}
            >
              {group.poster ? (
                <img
                  src={group.poster}
                  alt={group.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#17221D]">
                  {group.isOtherBucket ? (
                    <Film className="w-6 h-6 text-[#D4AF37]" aria-hidden="true" />
                  ) : (
                    <Clapperboard className="w-6 h-6 text-[#10B981]" aria-hidden="true" />
                  )}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <span
                className={`absolute bottom-1 right-1.5 text-[10px] font-mono tabular-nums px-1 rounded bg-black/80 ${
                  group.isOtherBucket ? 'text-[#D4AF37]' : 'text-[#10B981]'
                }`}
              >
                {group.items.length} {group.isOtherBucket ? 'vid' : 'ep'}
              </span>
            </div>

            <div className={layout === 'grid' ? 'p-3 min-w-0 w-full' : 'min-w-0 flex-1'}>
              <h3 className="text-sm font-semibold text-[#ECFDF5] truncate">{group.name}</h3>
              <p className="mt-1 text-xs text-[#94A3B8] tabular-nums truncate">
                {group.isOtherBucket ? 'Standalone & unmatched' : 'Auto-grouped series'}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B] tabular-nums truncate">
                {formatDuration(group.totalDuration)} <span aria-hidden="true">·</span>{' '}
                {formatBytes(group.totalSizeBytes)}
              </p>
            </div>
            {layout === 'list' && (
              <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
            )}
          </button>
        ))}
      </div>
    </section>
  );
}
