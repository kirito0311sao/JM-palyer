import { FolderPlus, Play, Plus, Search } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { MediaItem, SortConfig, SortField } from '../types/media';
import { formatDuration, sortMediaItems } from '../utils/libraryEngine';
import { MediaCard } from './MediaCard';
import { SortControlBar } from './SortControlBar';

interface VideosTabProps {
  items: MediaItem[];
  sort: SortConfig;
  layout: 'list' | 'grid';
  activeMediaId?: string;
  onChangeSort: (next: SortConfig) => void;
  onChangeLayout: (next: 'list' | 'grid') => void;
  onPlay: (item: MediaItem) => void;
  onToggleVault: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
  onImportFiles: (files: FileList | null) => void;
}

const VIDEO_SORT_FIELDS: { value: SortField; label: string }[] = [
  { value: 'date', label: 'Date Added' },
  { value: 'name', label: 'Name' },
  { value: 'size', label: 'File Size' },
  { value: 'duration', label: 'Duration' },
  { value: 'progress', label: 'Progress' },
];

export function VideosTab({
  items,
  sort,
  layout,
  activeMediaId,
  onChangeSort,
  onChangeLayout,
  onPlay,
  onToggleVault,
  onDelete,
  onImportFiles,
}: VideosTabProps) {
  const [query, setQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const resumeCandidate = useMemo(() => {
    const inProgress = items.filter((i) => i.lastPosition > 0 && i.lastPosition < i.duration - 0.5);
    if (inProgress.length > 0) {
      return [...inProgress].sort((a, b) => b.addedAt - a.addedAt)[0];
    }
    return items[0] || null;
  }, [items]);

  const filteredSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? items.filter(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            i.filename.toLowerCase().includes(q) ||
            i.folderPath.join('/').toLowerCase().includes(q)
        )
      : items;
    return sortMediaItems(filtered, sort);
  }, [items, query, sort]);

  return (
    <section className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,audio/*"
        className="hidden"
        onChange={(e) => {
          onImportFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          onImportFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {resumeCandidate && (
        <div className="relative rounded-2xl overflow-hidden bg-[#111916] border border-[#10B981]/25">
          <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-5 relative aspect-video md:aspect-auto md:min-h-[160px] bg-[#060807]">
              {resumeCandidate.poster && (
                <img
                  src={resumeCandidate.poster}
                  alt={resumeCandidate.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-[#060807]/90 via-[#060807]/35 to-transparent" />
            </div>
            <div className="md:col-span-7 p-4 flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#D4AF37]">
                  {resumeCandidate.lastPosition > 0 ? 'Continue Watching' : 'Ready to Watch'}
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#ECFDF5] leading-snug line-clamp-2">
                  {resumeCandidate.title}
                </h2>
                <p className="mt-1 text-xs text-[#94A3B8] tabular-nums">
                  {resumeCandidate.folderPath.join(' / ')} <span aria-hidden="true">·</span>{' '}
                  {formatDuration(resumeCandidate.lastPosition)} / {formatDuration(resumeCandidate.duration)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPlay(resumeCandidate)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10B981] text-[#060807] font-semibold text-sm flex items-center gap-2 hover:bg-[#059669] transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>{resumeCandidate.lastPosition > 0 ? 'Resume Playback' : 'Play Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#17221D] border border-[#10B981]/25 text-[#ECFDF5] text-sm font-medium flex items-center gap-1.5 hover:border-[#10B981]/50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                  <span>Add Files</span>
                </button>
                <button
                  type="button"
                  onClick={() => folderInputRef.current?.click()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#17221D] border border-[#10B981]/25 text-[#ECFDF5] text-sm font-medium flex items-center gap-1.5 hover:border-[#10B981]/50 transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderPlus className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                  <span>Add Folder</span>
                </button>
              </div>
            </div>
          </div>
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
          placeholder="Search videos, filenames, or folders..."
          aria-label="Search videos"
          className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#111916] border border-[#10B981]/15 text-sm text-[#ECFDF5] placeholder:text-[#64748B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
        />
      </div>

      <SortControlBar
        label="Videos Sort"
        sort={sort}
        fields={VIDEO_SORT_FIELDS}
        onChangeSort={onChangeSort}
        layout={layout}
        onChangeLayout={onChangeLayout}
        itemCountLabel={`${filteredSorted.length} videos`}
      />

      {filteredSorted.length === 0 ? (
        <div className="rounded-2xl bg-[#111916] border border-[#10B981]/15 p-8 text-center">
          <p className="text-sm font-medium text-[#ECFDF5]">No matching videos found</p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Import local videos or download streams from the Browser tab.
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
              onPlay={onPlay}
              onToggleVault={onToggleVault}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}
