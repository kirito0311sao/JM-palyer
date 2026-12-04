import { Disc3, Headphones, Music2, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MediaItem, SortConfig, SortField } from '../types/media';
import { formatDuration, sortMediaItems } from '../utils/libraryEngine';
import { MediaCard } from './MediaCard';
import { SortControlBar } from './SortControlBar';

interface MusicTabProps {
  items: MediaItem[];
  sort: SortConfig;
  layout: 'list' | 'grid';
  activeMediaId?: string;
  onChangeSort: (next: SortConfig) => void;
  onChangeLayout: (next: 'list' | 'grid') => void;
  onPlayAudio: (item: MediaItem) => void;
  onOpenOptions: (item: MediaItem) => void;
}

const MUSIC_SORT_FIELDS: { value: SortField; label: string }[] = [
  { value: 'name', label: 'Title' },
  { value: 'date', label: 'Date Added' },
  { value: 'size', label: 'File Size' },
  { value: 'duration', label: 'Duration' },
];

export function MusicTab({
  items,
  sort,
  layout,
  activeMediaId,
  onChangeSort,
  onChangeLayout,
  onPlayAudio,
  onOpenOptions,
}: MusicTabProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'musicOnly' | 'allAudioMode'>('musicOnly');

  const baseTracks = useMemo(() => {
    if (scope === 'allAudioMode') {
      return items;
    }
    return items.filter(
      (item) =>
        item.mimeType.startsWith('audio/') ||
        item.isAudioOnly ||
        item.folderPath.some((seg) => seg.toLowerCase() === 'music' || seg.toLowerCase() === 'audio')
    );
  }, [items, scope]);

  const filteredSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? baseTracks.filter(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            i.filename.toLowerCase().includes(q) ||
            i.folderPath.join('/').toLowerCase().includes(q)
        )
      : baseTracks;
    return sortMediaItems(filtered, sort);
  }, [baseTracks, query, sort]);

  const featuredTrack = filteredSorted[0] || null;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#ECFDF5]">Music & Audio Player</h2>
          <p className="text-xs text-[#94A3B8]">
            Play audio tracks or listen to any video with background Audio-Only mode &amp; 10-band EQ.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#111916] border border-[#10B981]/20 shrink-0">
          <button
            type="button"
            onClick={() => setScope('musicOnly')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              scope === 'musicOnly'
                ? 'bg-[#10B981] text-[#060807]'
                : 'text-[#94A3B8] hover:text-[#ECFDF5]'
            }`}
          >
            <Music2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Music Tracks</span>
          </button>
          <button
            type="button"
            onClick={() => setScope('allAudioMode')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              scope === 'allAudioMode'
                ? 'bg-[#10B981] text-[#060807]'
                : 'text-[#94A3B8] hover:text-[#ECFDF5]'
            }`}
          >
            <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
            <span>All as Audio</span>
          </button>
        </div>
      </div>

      {featuredTrack && (
        <div className="rounded-2xl bg-[#111916] border border-[#10B981]/25 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-[#17221D] border border-[#D4AF37]/30 flex items-center justify-center shrink-0">
              <Disc3 className="w-6 h-6 text-[#D4AF37]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#D4AF37]">Quick Audio Play</p>
              <h3 className="text-sm font-bold text-[#ECFDF5] truncate">{featuredTrack.title}</h3>
              <p className="text-xs text-[#94A3B8] tabular-nums truncate">
                {featuredTrack.folderPath.join(' / ')} <span aria-hidden="true">·</span>{' '}
                {formatDuration(featuredTrack.duration)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onPlayAudio(featuredTrack)}
            className="min-h-[44px] px-4 rounded-xl bg-[#10B981] text-[#060807] text-xs font-bold hover:bg-[#059669] transition-colors shrink-0 whitespace-nowrap"
          >
            Play Audio
          </button>
        </div>
      )}

      <div className="relative">
        <Search
          className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search music or audio tracks..."
          aria-label="Search music tracks"
          className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#111916] border border-[#10B981]/15 text-sm text-[#ECFDF5] placeholder:text-[#64748B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
        />
      </div>

      <SortControlBar
        label="Music Sort"
        sort={sort}
        fields={MUSIC_SORT_FIELDS}
        onChangeSort={onChangeSort}
        layout={layout}
        onChangeLayout={onChangeLayout}
        itemCountLabel={`${filteredSorted.length} tracks`}
      />

      {filteredSorted.length === 0 ? (
        <div className="rounded-2xl bg-[#111916] border border-[#10B981]/15 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#ECFDF5]">No music tracks in this filter</p>
          <p className="text-xs text-[#94A3B8]">
            Use Browse to pick audio files from your device storage or switch to &ldquo;All as Audio&rdquo;.
          </p>
        </div>
      ) : (
        <div
          className={
            layout === 'grid'
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
              : 'space-y-2.5'
          }
        >
          {filteredSorted.map((item) => (
            <MediaCard
              key={item.id}
              item={item}
              layout={layout}
              isActive={item.id === activeMediaId}
              onPlay={onPlayAudio}
              onOpenOptions={onOpenOptions}
            />
          ))}
        </div>
      )}
    </section>
  );
}
