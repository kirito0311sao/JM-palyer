import { Clapperboard, Edit3, Lock, Play, Trash2, Unlock, X } from 'lucide-react';
import { useState } from 'react';
import type { MediaItem } from '../types/media';

interface MediaActionSheetProps {
  item: MediaItem | null;
  availableSeriesNames: string[];
  onClose: () => void;
  onPlay: (item: MediaItem) => void;
  onRename: (item: MediaItem, newTitle: string) => void;
  onAssignSeries: (item: MediaItem, seriesName: string) => void;
  onToggleVault: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
}

export function MediaActionSheet({
  item,
  availableSeriesNames,
  onClose,
  onPlay,
  onRename,
  onAssignSeries,
  onToggleVault,
  onDelete,
}: MediaActionSheetProps) {
  const [mode, setMode] = useState<'menu' | 'rename' | 'series'>('menu');
  const [titleInput, setTitleInput] = useState('');
  const [customSeries, setCustomSeries] = useState('');

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={() => {
        setMode('menu');
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Options for ${item.title}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0B100E] border border-[#10B981]/25 p-5 pb-safe space-y-4 shadow-2xl"
      >
        <div className="w-10 h-1.5 rounded-full bg-white/20 mx-auto sm:hidden -mt-1" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#ECFDF5] truncate">{item.title}</h3>
            <p className="mt-0.5 text-xs text-[#94A3B8] truncate">{item.folderPath.join(' / ')}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setMode('menu');
              onClose();
            }}
            aria-label="Close video options"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-[#111916] text-[#94A3B8] hover:text-[#ECFDF5] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {mode === 'menu' && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                onPlay(item);
                onClose();
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#111916] hover:bg-[#17221D] text-sm font-medium text-[#ECFDF5] flex items-center gap-3 text-left transition-colors"
            >
              <Play className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
              <span>Play Video</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTitleInput(item.title);
                setMode('rename');
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#111916] hover:bg-[#17221D] text-sm font-medium text-[#ECFDF5] flex items-center gap-3 text-left transition-colors"
            >
              <Edit3 className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
              <span>Rename</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCustomSeries('');
                setMode('series');
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#111916] hover:bg-[#17221D] text-sm font-medium text-[#ECFDF5] flex items-center gap-3 text-left transition-colors"
            >
              <Clapperboard className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
              <span>Add to Series Subfolder</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleVault(item);
                onClose();
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#111916] hover:bg-[#17221D] text-sm font-medium text-[#ECFDF5] flex items-center gap-3 text-left transition-colors"
            >
              {item.isPrivate ? (
                <>
                  <Unlock className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                  <span>Remove from Private Vault</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                  <span>Move to Private Vault</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onDelete(item);
                onClose();
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-rose-950/35 hover:bg-rose-950/60 text-sm font-medium text-rose-300 flex items-center gap-3 text-left transition-colors"
            >
              <Trash2 className="w-4 h-4 text-rose-400" aria-hidden="true" />
              <span>Delete Video</span>
            </button>
          </div>
        )}

        {mode === 'rename' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = titleInput.trim();
              if (!trimmed) return;
              onRename(item, trimmed);
              setMode('menu');
              onClose();
            }}
            className="space-y-3"
          >
            <label className="block text-xs font-medium text-[#94A3B8]" htmlFor="rename-video-input">
              New Video Title
            </label>
            <input
              id="rename-video-input"
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              autoFocus
              className="w-full h-11 px-3.5 rounded-xl bg-[#111916] border border-[#10B981]/30 text-sm text-[#ECFDF5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="min-h-[40px] px-4 rounded-xl bg-[#111916] text-xs font-semibold text-[#94A3B8]"
              >
                Back
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#10B981] text-[#060807] text-xs font-bold"
              >
                Save Name
              </button>
            </div>
          </form>
        )}

        {mode === 'series' && (
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#94A3B8]">
              Choose a Series Subfolder or create a new one:
            </p>
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
              {availableSeriesNames.map((seriesName) => (
                <button
                  key={seriesName}
                  type="button"
                  onClick={() => {
                    onAssignSeries(item, seriesName);
                    setMode('menu');
                    onClose();
                  }}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                    item.customSeriesName === seriesName
                      ? 'bg-[#10B981] text-[#060807] border-[#10B981]'
                      : 'bg-[#111916] border-[#10B981]/20 text-[#ECFDF5] hover:border-[#10B981]'
                  }`}
                >
                  {seriesName}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  onAssignSeries(item, '__other__');
                  setMode('menu');
                  onClose();
                }}
                className="min-h-[36px] px-3 rounded-xl text-xs font-semibold bg-[#111916] border border-[#D4AF37]/30 text-[#D4AF37]"
              >
                Other Videos
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = customSeries.trim();
                if (!trimmed) return;
                onAssignSeries(item, trimmed);
                setMode('menu');
                onClose();
              }}
              className="flex gap-2 pt-1"
            >
              <input
                type="text"
                value={customSeries}
                onChange={(e) => setCustomSeries(e.target.value)}
                placeholder="Or type new series name..."
                aria-label="New series subfolder name"
                className="flex-1 h-10 px-3 rounded-xl bg-[#111916] border border-[#10B981]/25 text-xs text-[#ECFDF5] placeholder:text-[#64748B]"
              />
              <button
                type="submit"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#D4AF37] text-[#060807] text-xs font-bold whitespace-nowrap"
              >
                Add
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
