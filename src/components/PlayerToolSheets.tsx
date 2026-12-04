import {
  BookmarkPlus,
  Camera,
  Clock,
  FlipHorizontal2,
  Music,
  Repeat,
  RotateCw,
  SkipBack,
  SkipForward,
  Sliders,
  Subtitles,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { BookmarkItem, SubtitleStyle, SubtitleTrack } from '../types/media';
import { EQ_BAND_LABELS, EQ_PRESETS } from '../utils/audioDsp';
import { formatDuration } from '../utils/libraryEngine';

export type PlayerSheetTab = 'eq' | 'speed' | 'subtitles' | 'video' | 'bookmarks' | null;
export type AspectMode = 'fit' | 'fill' | '16:9' | '4:3' | '21:9';

export interface VideoFilterSettings {
  brightness: number;
  contrast: number;
  saturation: number;
}

interface PlayerToolSheetsProps {
  activeSheet: PlayerSheetTab;
  onClose: () => void;
  // EQ & Audio
  eqGains: number[];
  activeEqPreset: string;
  volumeBoost: number;
  onChangeEqPreset: (presetId: string, gains: number[]) => void;
  onChangeEqBand: (idx: number, gain: number) => void;
  onChangeVolumeBoost: (pct: number) => void;
  onExtractAudio: () => void;
  extractingAudio: boolean;
  // Speed, A-B Loop, Frame Step, Sleep Timer
  playbackRate: number;
  onChangePlaybackRate: (rate: number) => void;
  loopA: number | null;
  loopB: number | null;
  onSetLoopA: () => void;
  onSetLoopB: () => void;
  onClearLoopAB: () => void;
  onFrameStep: (deltaFrames: number) => void;
  sleepMinutesLeft: number | null;
  onSetSleepTimer: (minutes: number | null) => void;
  // Subtitles
  subtitles: SubtitleTrack[];
  activeSubtitleId: string | null;
  subtitleOffset: number;
  subtitleStyle: SubtitleStyle;
  onSelectSubtitle: (id: string | null) => void;
  onImportSubtitleFile: (file: File) => void;
  onChangeSubtitleOffset: (offset: number) => void;
  onChangeSubtitleStyle: (style: SubtitleStyle) => void;
  // Video, Zoom/Pan, Aspect, Rotate, Screenshot
  zoom: number;
  onChangeZoom: (z: number) => void;
  onResetZoomPan: () => void;
  aspectMode: AspectMode;
  onChangeAspectMode: (mode: AspectMode) => void;
  rotationDeg: number;
  onRotate90: () => void;
  mirrored: boolean;
  onToggleMirror: () => void;
  videoFilters: VideoFilterSettings;
  onChangeVideoFilters: (next: VideoFilterSettings) => void;
  onCaptureScreenshot: () => void;
  // Bookmarks
  bookmarks: BookmarkItem[];
  currentTime: number;
  onAddBookmark: (label: string) => void;
  onSeekTo: (time: number) => void;
  onDeleteBookmark: (id: string) => void;
}

export function PlayerToolSheets(props: PlayerToolSheetsProps) {
  const { activeSheet, onClose } = props;
  const subInputRef = useRef<HTMLInputElement>(null);
  const [bookmarkLabel, setBookmarkLabel] = useState('');

  if (!activeSheet) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Player ${activeSheet} settings`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[78vh] overflow-y-auto rounded-t-3xl bg-[#0B100E] border-t border-x border-[#10B981]/25 p-5 pb-safe space-y-5 shadow-2xl"
      >
        <div className="w-10 h-1.5 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {activeSheet === 'eq' && <Sliders className="w-5 h-5 text-[#10B981]" aria-hidden="true" />}
            {activeSheet === 'speed' && <Repeat className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />}
            {activeSheet === 'subtitles' && <Subtitles className="w-5 h-5 text-[#10B981]" aria-hidden="true" />}
            {activeSheet === 'video' && <ZoomIn className="w-5 h-5 text-[#10B981]" aria-hidden="true" />}
            {activeSheet === 'bookmarks' && <BookmarkPlus className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />}
            <h3 className="text-base font-bold text-[#ECFDF5]">
              {activeSheet === 'eq' && '10-Band Audio Equalizer & Boost'}
              {activeSheet === 'speed' && 'Speed, A-B Loop & Frame Tools'}
              {activeSheet === 'subtitles' && 'Subtitle Tracks, Sync & Style'}
              {activeSheet === 'video' && 'Zoom & Pan, Aspect & Color'}
              {activeSheet === 'bookmarks' && 'Timestamped Bookmarks'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close player tool sheet"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#111916] text-[#94A3B8] hover:text-[#ECFDF5] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {activeSheet === 'eq' && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {EQ_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => props.onChangeEqPreset(preset.id, preset.gains)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    props.activeEqPreset === preset.id
                      ? 'bg-[#10B981] text-[#060807]'
                      : 'bg-[#111916] border border-[#10B981]/20 text-[#ECFDF5]'
                  }`}
                >
                  {preset.name}
                </button>
              ))}
            </div>

            <div className="p-3 rounded-2xl bg-[#111916] border border-[#10B981]/15">
              <div className="grid grid-cols-10 gap-1.5 items-end">
                {EQ_BAND_LABELS.map((freq, idx) => (
                  <div key={freq} className="flex flex-col items-center gap-2">
                    <span className="text-[10px] font-mono tabular-nums text-[#10B981]">
                      {props.eqGains[idx] > 0 ? `+${props.eqGains[idx]}` : props.eqGains[idx]}
                    </span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      aria-label={`Equalizer band ${freq} Hz`}
                      value={props.eqGains[idx]}
                      onChange={(e) => props.onChangeEqBand(idx, Number(e.target.value))}
                      className="jm-range h-24 w-6 [writing-mode:vertical-lr] [direction:rtl]"
                    />
                    <span className="text-[10px] font-mono text-[#94A3B8]">{freq}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/15 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#ECFDF5]">Software Volume Boost (VLC / MX)</span>
                <span className="font-mono tabular-nums text-[#D4AF37]">{props.volumeBoost}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                aria-label="Volume boost percentage"
                value={props.volumeBoost}
                onChange={(e) => props.onChangeVolumeBoost(Number(e.target.value))}
                className="jm-range w-full"
              />
            </div>

            <button
              type="button"
              disabled={props.extractingAudio}
              onClick={props.onExtractAudio}
              className="w-full min-h-[44px] rounded-xl bg-[#17221D] border border-[#D4AF37]/35 text-sm font-semibold text-[#D4AF37] hover:bg-[#1E2C25] flex items-center justify-center gap-2"
            >
              <Music className="w-4 h-4" aria-hidden="true" />
              <span>{props.extractingAudio ? 'Extracting WAV Audio...' : 'Extract Audio Track (WAV)'}</span>
            </button>
          </div>
        )}

        {activeSheet === 'speed' && (
          <div className="space-y-5">
            <div className="p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/15 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#ECFDF5]">Playback Speed</span>
                <span className="font-mono tabular-nums text-[#10B981]">
                  {props.playbackRate.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={4.0}
                step={0.05}
                aria-label="Playback speed"
                value={props.playbackRate}
                onChange={(e) => props.onChangePlaybackRate(Number(e.target.value))}
                className="jm-range w-full"
              />
              <div className="flex flex-wrap gap-2">
                {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => props.onChangePlaybackRate(rate)}
                    className={`min-h-[36px] px-3 rounded-xl font-mono text-xs font-semibold ${
                      Math.abs(props.playbackRate - rate) < 0.01
                        ? 'bg-[#10B981] text-[#060807]'
                        : 'bg-[#060807] border border-[#10B981]/20 text-[#ECFDF5]'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/15 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#ECFDF5]">A-B Repeat Loop (KMPlayer)</span>
                <span className="font-mono tabular-nums text-[#D4AF37]">
                  {props.loopA !== null ? formatDuration(props.loopA) : '--:--'} →{' '}
                  {props.loopB !== null ? formatDuration(props.loopB) : '--:--'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={props.onSetLoopA}
                  className="min-h-[42px] rounded-xl bg-[#17221D] border border-[#10B981]/25 text-xs font-semibold text-[#ECFDF5]"
                >
                  Set A
                </button>
                <button
                  type="button"
                  onClick={props.onSetLoopB}
                  className="min-h-[42px] rounded-xl bg-[#17221D] border border-[#10B981]/25 text-xs font-semibold text-[#ECFDF5]"
                >
                  Set B
                </button>
                <button
                  type="button"
                  onClick={props.onClearLoopAB}
                  className="min-h-[42px] rounded-xl bg-[#060807] border border-white/15 text-xs font-semibold text-[#94A3B8]"
                >
                  Clear A-B
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => props.onFrameStep(-1)}
                className="min-h-[44px] rounded-xl bg-[#111916] border border-[#10B981]/20 text-xs font-semibold text-[#ECFDF5] flex items-center justify-center gap-2"
              >
                <SkipBack className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                <span>-1 Frame</span>
              </button>
              <button
                type="button"
                onClick={() => props.onFrameStep(1)}
                className="min-h-[44px] rounded-xl bg-[#111916] border border-[#10B981]/20 text-xs font-semibold text-[#ECFDF5] flex items-center justify-center gap-2"
              >
                <span>+1 Frame</span>
                <SkipForward className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/15 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#ECFDF5] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                  Sleep Timer
                </span>
                <span className="font-mono tabular-nums text-[#D4AF37]">
                  {props.sleepMinutesLeft ? `${props.sleepMinutesLeft}m left` : 'Off'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {[null, 15, 30, 45, 60].map((mins) => (
                  <button
                    key={String(mins)}
                    type="button"
                    onClick={() => props.onSetSleepTimer(mins)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold ${
                      props.sleepMinutesLeft === mins
                        ? 'bg-[#D4AF37] text-[#060807]'
                        : 'bg-[#060807] border border-[#10B981]/20 text-[#ECFDF5]'
                    }`}
                  >
                    {mins === null ? 'Off' : `${mins} min`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeSheet === 'subtitles' && (
          <div className="space-y-4">
            <input
              ref={subInputRef}
              type="file"
              accept=".srt,.vtt,text/vtt,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) props.onImportSubtitleFile(file);
                e.target.value = '';
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => props.onSelectSubtitle(null)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold ${
                    props.activeSubtitleId === null
                      ? 'bg-[#10B981] text-[#060807]'
                      : 'bg-[#111916] border border-[#10B981]/20 text-[#ECFDF5]'
                  }`}
                >
                  Subtitles Off
                </button>
                {props.subtitles.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => props.onSelectSubtitle(track.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold ${
                      props.activeSubtitleId === track.id
                        ? 'bg-[#10B981] text-[#060807]'
                        : 'bg-[#111916] border border-[#10B981]/20 text-[#ECFDF5]'
                    }`}
                  >
                    {track.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => subInputRef.current?.click()}
                className="min-h-[36px] px-3 rounded-xl bg-[#17221D] border border-[#D4AF37]/30 text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Load .SRT / .VTT</span>
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/15 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#ECFDF5]">Subtitle Sync Offset</span>
                <span className="font-mono tabular-nums text-[#10B981]">
                  {props.subtitleOffset >= 0 ? `+${props.subtitleOffset.toFixed(1)}s` : `${props.subtitleOffset.toFixed(1)}s`}
                </span>
              </div>
              <input
                type="range"
                min={-5}
                max={5}
                step={0.1}
                aria-label="Subtitle sync offset seconds"
                value={props.subtitleOffset}
                onChange={(e) => props.onChangeSubtitleOffset(Number(e.target.value))}
                className="jm-range w-full"
              />
            </div>

            <div className="p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/15 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#ECFDF5]">Font Size</span>
                <span className="font-mono tabular-nums text-[#10B981]">{props.subtitleStyle.fontSizePx}px</span>
              </div>
              <input
                type="range"
                min={14}
                max={28}
                step={1}
                aria-label="Subtitle font size"
                value={props.subtitleStyle.fontSizePx}
                onChange={(e) =>
                  props.onChangeSubtitleStyle({
                    ...props.subtitleStyle,
                    fontSizePx: Number(e.target.value),
                  })
                }
                className="jm-range w-full"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-[#94A3B8]">Text Color</span>
                <div className="flex items-center gap-2">
                  {[
                    { name: 'White', hex: '#FFFFFF' },
                    { name: 'Gold', hex: '#FDE047' },
                    { name: 'Emerald', hex: '#6EE7B7' },
                  ].map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() =>
                        props.onChangeSubtitleStyle({ ...props.subtitleStyle, color: c.hex })
                      }
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold border ${
                        props.subtitleStyle.color === c.hex
                          ? 'border-[#10B981] bg-[#17221D] text-[#ECFDF5]'
                          : 'border-white/10 bg-[#060807] text-[#94A3B8]'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSheet === 'video' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/20 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#ECFDF5]">PLAYit Zoom & Pan</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums text-[#D4AF37]">{props.zoom.toFixed(2)}x</span>
                  <button
                    type="button"
                    onClick={props.onResetZoomPan}
                    className="px-2 py-1 rounded-lg bg-[#17221D] text-[11px] font-semibold text-[#10B981]"
                  >
                    Reset 1.0x
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={0.05}
                aria-label="Video zoom level"
                value={props.zoom}
                onChange={(e) => props.onChangeZoom(Number(e.target.value))}
                className="jm-range w-full"
              />
              <div className="flex flex-wrap gap-2">
                {[1.0, 1.5, 2.2, 3.0].map((presetZoom) => (
                  <button
                    key={presetZoom}
                    type="button"
                    onClick={() => props.onChangeZoom(presetZoom)}
                    className={`min-h-[34px] px-3 rounded-lg font-mono text-xs font-semibold ${
                      Math.abs(props.zoom - presetZoom) < 0.05
                        ? 'bg-[#10B981] text-[#060807]'
                        : 'bg-[#060807] border border-[#10B981]/20 text-[#ECFDF5]'
                    }`}
                  >
                    {presetZoom.toFixed(1)}x
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Pinch on mobile or use this slider, then drag anywhere on the video frame to pan around.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[#ECFDF5]">Aspect Ratio</p>
              <div className="flex flex-wrap gap-2">
                {(['fit', 'fill', '16:9', '4:3', '21:9'] as AspectMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => props.onChangeAspectMode(mode)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold uppercase ${
                      props.aspectMode === mode
                        ? 'bg-[#10B981] text-[#060807]'
                        : 'bg-[#111916] border border-[#10B981]/20 text-[#ECFDF5]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={props.onRotate90}
                className="min-h-[44px] rounded-xl bg-[#111916] border border-[#10B981]/20 text-xs font-semibold text-[#ECFDF5] flex items-center justify-center gap-1.5"
              >
                <RotateCw className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                <span>{props.rotationDeg}°</span>
              </button>
              <button
                type="button"
                onClick={props.onToggleMirror}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  props.mirrored
                    ? 'bg-[#10B981] text-[#060807] border-[#10B981]'
                    : 'bg-[#111916] border-[#10B981]/20 text-[#ECFDF5]'
                }`}
              >
                <FlipHorizontal2 className="w-4 h-4" aria-hidden="true" />
                <span>Mirror</span>
              </button>
              <button
                type="button"
                onClick={props.onCaptureScreenshot}
                className="min-h-[44px] rounded-xl bg-[#111916] border border-[#D4AF37]/30 text-xs font-semibold text-[#D4AF37] flex items-center justify-center gap-1.5"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Snapshot</span>
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#111916] border border-[#10B981]/15 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#ECFDF5]">Color Tuning (KMPlayer)</span>
                <button
                  type="button"
                  onClick={() =>
                    props.onChangeVideoFilters({ brightness: 100, contrast: 100, saturation: 100 })
                  }
                  className="text-[#10B981] font-semibold"
                >
                  Reset Colors
                </button>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#94A3B8]">
                  <span>Brightness</span>
                  <span className="font-mono tabular-nums">{props.videoFilters.brightness}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={160}
                  value={props.videoFilters.brightness}
                  aria-label="Video color brightness"
                  onChange={(e) =>
                    props.onChangeVideoFilters({
                      ...props.videoFilters,
                      brightness: Number(e.target.value),
                    })
                  }
                  className="jm-range w-full"
                />
                <div className="flex items-center justify-between text-[#94A3B8]">
                  <span>Contrast</span>
                  <span className="font-mono tabular-nums">{props.videoFilters.contrast}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={160}
                  value={props.videoFilters.contrast}
                  aria-label="Video contrast"
                  onChange={(e) =>
                    props.onChangeVideoFilters({
                      ...props.videoFilters,
                      contrast: Number(e.target.value),
                    })
                  }
                  className="jm-range w-full"
                />
                <div className="flex items-center justify-between text-[#94A3B8]">
                  <span>Saturation</span>
                  <span className="font-mono tabular-nums">{props.videoFilters.saturation}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  value={props.videoFilters.saturation}
                  aria-label="Video saturation"
                  onChange={(e) =>
                    props.onChangeVideoFilters({
                      ...props.videoFilters,
                      saturation: Number(e.target.value),
                    })
                  }
                  className="jm-range w-full"
                />
              </div>
            </div>
          </div>
        )}

        {activeSheet === 'bookmarks' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                props.onAddBookmark(
                  bookmarkLabel.trim() || `Moment at ${formatDuration(props.currentTime)}`
                );
                setBookmarkLabel('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={bookmarkLabel}
                onChange={(e) => setBookmarkLabel(e.target.value)}
                placeholder={`Label at ${formatDuration(props.currentTime)}...`}
                aria-label="Bookmark label"
                className="flex-1 h-11 px-3.5 rounded-xl bg-[#111916] border border-[#10B981]/20 text-sm text-[#ECFDF5] placeholder:text-[#64748B]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#D4AF37] text-[#060807] text-xs font-bold whitespace-nowrap"
              >
                Save Here
              </button>
            </form>

            {props.bookmarks.length === 0 ? (
              <p className="text-xs text-[#94A3B8] text-center py-4">
                No bookmarks saved on this video yet.
              </p>
            ) : (
              <div className="space-y-2">
                {props.bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#111916] border border-[#10B981]/15"
                  >
                    <button
                      type="button"
                      onClick={() => props.onSeekTo(bm.timeSeconds)}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="text-sm font-medium text-[#ECFDF5] truncate">{bm.label}</p>
                      <p className="text-xs font-mono tabular-nums text-[#10B981]">
                        Jump to {formatDuration(bm.timeSeconds)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onDeleteBookmark(bm.id)}
                      aria-label={`Delete bookmark ${bm.label}`}
                      className="min-h-[38px] min-w-[38px] rounded-lg text-[#94A3B8] hover:text-rose-400 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
