import { Film, Lock, Play, Trash2, Unlock } from 'lucide-react';
import type { MediaItem } from '../types/media';
import { formatBytes, formatDuration } from '../utils/libraryEngine';

interface MediaCardProps {
  item: MediaItem;
  layout: 'list' | 'grid';
  isActive?: boolean;
  onPlay: (item: MediaItem) => void;
  onToggleVault: (item: MediaItem) => void;
  onDelete?: (item: MediaItem) => void;
}

export function MediaCard({
  item,
  layout,
  isActive,
  onPlay,
  onToggleVault,
  onDelete,
}: MediaCardProps) {
  const progressPct =
    item.duration > 0 ? Math.min(100, Math.round((item.lastPosition / item.duration) * 100)) : 0;

  if (layout === 'grid') {
    return (
      <div
        className={`group rounded-2xl bg-[#111916] border transition-colors overflow-hidden flex flex-col ${
          isActive ? 'border-[#10B981]' : 'border-[#10B981]/15 hover:border-[#10B981]/40'
        }`}
      >
        <button
          type="button"
          onClick={() => onPlay(item)}
          aria-label={`Play ${item.title}`}
          className="relative aspect-video w-full bg-[#060807] overflow-hidden text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
        >
          {item.poster ? (
            <img
              src={item.poster}
              alt={item.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0B1410] to-[#060807]">
              <Film className="w-8 h-8 text-[#10B981]/60" aria-hidden="true" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <span className="w-11 h-11 rounded-full bg-[#10B981] text-[#060807] flex items-center justify-center shadow-lg">
              <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
            </span>
          </div>
          <span className="absolute bottom-2 right-2 text-[11px] font-mono tabular-nums text-[#ECFDF5] bg-black/75 px-1.5 py-0.5 rounded">
            {formatDuration(item.duration)}
          </span>
          {progressPct > 0 && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/15">
              <div className="h-full bg-[#10B981]" style={{ width: `${progressPct}%` }} />
            </div>
          )}
        </button>

        <div className="p-3 flex items-start justify-between gap-2 flex-1">
          <button
            type="button"
            onClick={() => onPlay(item)}
            className="min-w-0 flex-1 text-left focus:outline-none"
          >
            <h3 className="text-sm font-semibold text-[#ECFDF5] line-clamp-2 leading-snug">
              {item.title}
            </h3>
            <p className="mt-1 text-xs text-[#94A3B8] tabular-nums truncate">
              {item.resolution} <span aria-hidden="true">·</span> {formatBytes(item.sizeBytes)}
            </p>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onToggleVault(item)}
              aria-label={
                item.isPrivate
                  ? `Move ${item.title} out of private vault`
                  : `Lock ${item.title} to private vault`
              }
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#94A3B8] hover:text-[#D4AF37] hover:bg-[#17221D] transition-colors"
            >
              {item.isPrivate ? (
                <Unlock className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            {onDelete && item.sourceOrigin !== 'builtin' && (
              <button
                type="button"
                onClick={() => onDelete(item)}
                aria-label={`Delete ${item.title}`}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#94A3B8] hover:text-rose-400 hover:bg-[#17221D] transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-3 p-2.5 rounded-2xl bg-[#111916] border transition-colors ${
        isActive ? 'border-[#10B981]' : 'border-[#10B981]/12 hover:border-[#10B981]/35'
      }`}
    >
      <button
        type="button"
        onClick={() => onPlay(item)}
        aria-label={`Play ${item.title}`}
        className="flex items-center gap-3 flex-1 min-w-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] rounded-xl"
      >
        <div className="relative w-28 sm:w-32 aspect-video rounded-xl overflow-hidden bg-[#060807] shrink-0">
          {item.poster ? (
            <img
              src={item.poster}
              alt={item.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0B1410] to-[#060807]">
              <Film className="w-6 h-6 text-[#10B981]/60" aria-hidden="true" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
          <span className="absolute bottom-1 right-1.5 text-[10px] font-mono tabular-nums text-[#ECFDF5] bg-black/75 px-1 rounded">
            {formatDuration(item.duration)}
          </span>
          {progressPct > 0 && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/15">
              <div className="h-full bg-[#10B981]" style={{ width: `${progressPct}%` }} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-[#ECFDF5] truncate">{item.title}</h3>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#94A3B8] tabular-nums truncate">
            <span>{item.resolution}</span>
            <span aria-hidden="true">·</span>
            <span>{formatBytes(item.sizeBytes)}</span>
            {progressPct > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#10B981]">{progressPct}% watched</span>
              </>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-[#64748B] truncate">
            {item.folderPath.join(' / ')}
          </p>
        </div>
      </button>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onToggleVault(item)}
          aria-label={
            item.isPrivate
              ? `Move ${item.title} out of private vault`
              : `Lock ${item.title} to private vault`
          }
          className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#94A3B8] hover:text-[#D4AF37] hover:bg-[#17221D] transition-colors"
        >
          {item.isPrivate ? (
            <Unlock className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
          ) : (
            <Lock className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
        {onDelete && item.sourceOrigin !== 'builtin' && (
          <button
            type="button"
            onClick={() => onDelete(item)}
            aria-label={`Delete ${item.title}`}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#94A3B8] hover:text-rose-400 hover:bg-[#17221D] transition-colors"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
