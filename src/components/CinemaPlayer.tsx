import Hls from 'hls.js';
import {
  BookmarkPlus,
  ChevronDown,
  Headphones,
  Lock,
  Maximize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sliders,
  Subtitles,
  Sun,
  Unlock,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BookmarkItem, MediaItem, SubtitleStyle, SubtitleTrack } from '../types/media';
import { EQ_PRESETS, VideoAudioDsp, extractVideoToWavDownload } from '../utils/audioDsp';
import { formatDuration } from '../utils/libraryEngine';
import { getActiveSubtitleCue, parseSubtitleText } from '../utils/subtitleParser';
import { clampPanOffset, clampZoom, type PanOffset } from '../utils/zoomPan';
import {
  PlayerToolSheets,
  type AspectMode,
  type PlayerSheetTab,
  type VideoFilterSettings,
} from './PlayerToolSheets';

interface CinemaPlayerProps {
  media: MediaItem | null;
  mode: 'full' | 'mini';
  initialAudioOnly?: boolean;
  onChangeMode: (mode: 'full' | 'mini') => void;
  onClose: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  onUpdateProgress: (mediaId: string, position: number, duration?: number) => void;
  onAddSubtitleTrack: (mediaId: string, track: SubtitleTrack) => void;
  onAddBookmark: (mediaId: string, bookmark: BookmarkItem) => void;
  onDeleteBookmark: (mediaId: string, bookmarkId: string) => void;
}

export function CinemaPlayer({
  media,
  mode,
  initialAudioOnly,
  onChangeMode,
  onClose,
  onNext,
  onPrev,
  onUpdateProgress,
  onAddSubtitleTrack,
  onAddBookmark,
  onDeleteBookmark,
}: CinemaPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dspRef = useRef<VideoAudioDsp | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [isAudioOnly, setIsAudioOnly] = useState(false);
  const [activeSheet, setActiveSheet] = useState<PlayerSheetTab>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // MX Gestures: Screen brightness & Volume boost
  const [screenBrightness, setScreenBrightness] = useState(100);
  const [volumeBoost, setVolumeBoost] = useState(100);
  const [gestureHud, setGestureHud] = useState<{ label: string; value: string } | null>(null);

  // PLAYit Zoom & Pan
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState<PanOffset>({ x: 0, y: 0 });
  const [aspectMode, setAspectMode] = useState<AspectMode>('fit');
  const [rotationDeg, setRotationDeg] = useState(0);
  const [mirrored, setMirrored] = useState(false);
  const [videoFilters, setVideoFilters] = useState<VideoFilterSettings>({
    brightness: 100,
    contrast: 100,
    saturation: 100,
  });

  // VLC / KMPlayer Tools
  const [eqGains, setEqGains] = useState<number[]>(EQ_PRESETS[0].gains);
  const [activeEqPreset, setActiveEqPreset] = useState('flat');
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
  const [extractingAudio, setExtractingAudio] = useState(false);

  // Subtitles
  const [activeSubtitleId, setActiveSubtitleId] = useState<string | null>(null);
  const [subtitleOffset, setSubtitleOffset] = useState(0);
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>({
    fontSizePx: 18,
    color: '#FFFFFF',
    bgOpacity: 0.72,
    bottomOffsetPx: 64,
  });

  // Pointer & touch gesture tracking refs
  const gestureRef = useRef<{
    type: 'none' | 'pan' | 'brightness' | 'volume' | 'seek' | 'pinch';
    startX: number;
    startY: number;
    startValue: number;
    startPan: PanOffset;
    startPinchDist: number;
    startZoom: number;
    moved: boolean;
  }>({
    type: 'none',
    startX: 0,
    startY: 0,
    startValue: 0,
    startPan: { x: 0, y: 0 },
    startPinchDist: 0,
    startZoom: 1,
    moved: false,
  });
  const lastTapRef = useRef<{ time: number; side: 'left' | 'center' | 'right' }>({
    time: 0,
    side: 'center',
  });

  function showToast(msg: string) {
    setStatusToast(msg);
    setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  }

  // Load media source & HLS + reset per-clip transient loops
  useEffect(() => {
    const video = videoRef.current;
    if (!media || !video) return;

    setLoopA(null);
    setLoopB(null);
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
    setIsAudioOnly(Boolean(initialAudioOnly || media.isAudioOnly || media.mimeType.startsWith('audio/')));
    setActiveSubtitleId(media.subtitles[0]?.id || null);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const src = media.src;
    if (src.toLowerCase().includes('.m3u8') && Hls.isSupported()) {
      const hls = new Hls();
      hls.loadSource(src);
      hls.attachMedia(video);
      hlsRef.current = hls;
    } else {
      video.src = src;
    }

    const handleLoaded = () => {
      const dur = Number.isFinite(video.duration) ? video.duration : media.duration;
      setDuration(dur);
      if (media.lastPosition > 0 && media.lastPosition < dur - 0.5) {
        video.currentTime = media.lastPosition;
      }
      if (!dspRef.current) {
        dspRef.current = new VideoAudioDsp();
      }
      dspRef.current.attach(video);
      dspRef.current.setBandGains(eqGains);
      dspRef.current.setBoostVolume(volumeBoost);
      video.playbackRate = playbackRate;
      void video.play().catch(() => {
        setIsPlaying(false);
      });
    };

    video.addEventListener('loadedmetadata', handleLoaded, { once: true });
    return () => {
      video.removeEventListener('loadedmetadata', handleLoaded);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [media?.id, media?.src]);

  // Keep playbackRate synced
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepMinutesLeft === null) return;
    const id = window.setInterval(() => {
      setSleepMinutesLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          videoRef.current?.pause();
          setIsPlaying(false);
          showToast('Sleep timer ended — playback paused');
          return null;
        }
        return prev - 1;
      });
    }, 60000);
    return () => window.clearInterval(id);
  }, [sleepMinutesLeft]);

  const activeTrack = useMemo(
    () => media?.subtitles.find((t) => t.id === activeSubtitleId) || null,
    [media?.subtitles, activeSubtitleId]
  );

  const activeCue = useMemo(
    () => (activeTrack ? getActiveSubtitleCue(activeTrack.cues, currentTime, subtitleOffset) : null),
    [activeTrack, currentTime, subtitleOffset]
  );

  if (!media) return null;

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    dspRef.current?.resume();
    if (video.paused) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  }

  function seekTo(target: number) {
    const video = videoRef.current;
    if (!video) return;
    const clamped = Math.max(0, Math.min(duration || media!.duration || 0, target));
    video.currentTime = clamped;
    setCurrentTime(clamped);
  }

  function handleChangeZoom(nextZoom: number) {
    const clamped = clampZoom(nextZoom);
    setZoom(clamped);
    const bounds = stageRef.current?.getBoundingClientRect() || { width: 390, height: 240 };
    setPan((prev) => clampPanOffset(prev, clamped, bounds));
  }

  function handleResetZoomPan() {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
  }

  function applyVolumeBoost(pct: number) {
    const clamped = Math.max(0, Math.min(200, pct));
    setVolumeBoost(clamped);
    if (videoRef.current) {
      videoRef.current.volume = Math.min(1, clamped / 100);
    }
    dspRef.current?.setBoostVolume(clamped);
  }

  async function handlePiP() {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) {
      onChangeMode('mini');
      return;
    }
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      onChangeMode('mini');
    }
  }

  function handleCaptureScreenshot() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      showToast('Video frame unavailable for snapshot');
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${media!.title.replace(/[^a-z0-9]+/gi, '_')}_${Math.floor(currentTime)}s.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('Snapshot saved as PNG');
    } catch {
      showToast('Cannot snapshot cross-origin stream without CORS');
    }
  }

  async function handleExtractAudio() {
    if (!media) return;
    setExtractingAudio(true);
    const ok = await extractVideoToWavDownload(media.src, media.title);
    setExtractingAudio(false);
    showToast(ok ? 'Audio track exported as WAV' : 'Audio export requires CORS-enabled or local media');
  }

  // Gesture & Zoom/Pan Pointer Handlers
  function handleStagePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (isLocked || mode !== 'full') return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;

    const relX = (e.clientX - rect.left) / rect.width;
    gestureRef.current = {
      type: zoom > 1.01 ? 'pan' : 'none',
      startX: e.clientX,
      startY: e.clientY,
      startValue: relX < 0.35 ? screenBrightness : relX > 0.65 ? volumeBoost : currentTime,
      startPan: pan,
      startPinchDist: 0,
      startZoom: zoom,
      moved: false,
    };
  }

  function handleStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (isLocked || mode !== 'full' || e.buttons === 0) return;
    const g = gestureRef.current;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (Math.hypot(dx, dy) < 10 && !g.moved) return;
    g.moved = true;

    if (zoom > 1.01 || g.type === 'pan') {
      g.type = 'pan';
      const nextPan = clampPanOffset(
        { x: g.startPan.x + dx, y: g.startPan.y + dy },
        zoom,
        rect
      );
      setPan(nextPan);
      setGestureHud({ label: 'Pan & Zoom', value: `${zoom.toFixed(2)}x` });
      return;
    }

    if (g.type === 'none') {
      const relX = (g.startX - rect.left) / rect.width;
      if (Math.abs(dx) > Math.abs(dy)) {
        g.type = 'seek';
      } else if (relX < 0.35) {
        g.type = 'brightness';
      } else if (relX > 0.65) {
        g.type = 'volume';
      } else {
        g.type = 'seek';
      }
    }

    if (g.type === 'brightness') {
      const deltaPct = (-dy / rect.height) * 100;
      const next = Math.max(25, Math.min(100, Math.round(g.startValue + deltaPct)));
      setScreenBrightness(next);
      setGestureHud({ label: 'Brightness', value: `${next}%` });
    } else if (g.type === 'volume') {
      const deltaPct = (-dy / rect.height) * 200;
      const next = Math.max(0, Math.min(200, Math.round(g.startValue + deltaPct)));
      applyVolumeBoost(next);
      setGestureHud({ label: 'Volume', value: `${next}%` });
    } else if (g.type === 'seek') {
      const deltaSec = (dx / rect.width) * Math.max(30, duration || 30);
      const target = Math.max(0, Math.min(duration || 10, g.startValue + deltaSec));
      const sign = deltaSec >= 0 ? '+' : '-';
      setGestureHud({
        label: `${sign}${Math.abs(Math.round(deltaSec))}s`,
        value: formatDuration(target),
      });
    }
  }

  function handleStagePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (mode !== 'full') return;
    const g = gestureRef.current;
    const rect = stageRef.current?.getBoundingClientRect();

    if (g.moved && g.type === 'seek' && rect) {
      const dx = e.clientX - g.startX;
      const deltaSec = (dx / rect.width) * Math.max(30, duration || 30);
      seekTo(g.startValue + deltaSec);
    } else if (!g.moved && rect) {
      if (isLocked) {
        setControlsVisible((v) => !v);
      } else {
        const relX = (e.clientX - rect.left) / rect.width;
        const side: 'left' | 'center' | 'right' =
          relX < 0.32 ? 'left' : relX > 0.68 ? 'right' : 'center';
        const now = Date.now();
        if (now - lastTapRef.current.time < 280 && lastTapRef.current.side === side) {
          if (side === 'left') {
            seekTo(currentTime - 10);
            setGestureHud({ label: 'Skip', value: '-10s' });
            setTimeout(() => setGestureHud(null), 700);
          } else if (side === 'right') {
            seekTo(currentTime + 10);
            setGestureHud({ label: 'Skip', value: '+10s' });
            setTimeout(() => setGestureHud(null), 700);
          } else {
            togglePlay();
          }
          lastTapRef.current.time = 0;
        } else {
          lastTapRef.current = { time: now, side };
          setControlsVisible((v) => !v);
        }
      }
    }

    g.type = 'none';
    g.moved = false;
    setTimeout(() => setGestureHud(null), 650);
  }

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (isLocked || mode !== 'full') return;
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      gestureRef.current.type = 'pinch';
      gestureRef.current.startPinchDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      gestureRef.current.startZoom = zoom;
    }
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (isLocked || mode !== 'full') return;
    if (e.touches.length === 2 && gestureRef.current.type === 'pinch') {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (gestureRef.current.startPinchDist > 10) {
        const ratio = dist / gestureRef.current.startPinchDist;
        const next = clampZoom(gestureRef.current.startZoom * ratio);
        handleChangeZoom(next);
        setGestureHud({ label: 'Pinch Zoom', value: `${next.toFixed(2)}x` });
      }
    }
  }

  const aspectClass =
    aspectMode === 'fill'
      ? 'w-full h-full object-cover'
      : aspectMode === 'fit'
      ? 'w-full h-full object-contain'
      : aspectMode === '16:9'
      ? 'w-full aspect-video object-fill'
      : aspectMode === '4:3'
      ? 'h-full aspect-[4/3] object-fill'
      : 'w-full aspect-[21/9] object-fill';

  return (
    <>
      {/* Full-Screen Cinema Overlay OR Persistent Floating Mini-Player */}
      <div
        data-testid="cinema-player-root"
        data-mode={mode}
        className={
          mode === 'full'
            ? 'fixed inset-0 z-50 bg-black flex flex-col select-none'
            : 'fixed bottom-[72px] left-3 right-3 sm:left-auto sm:right-5 sm:w-[380px] z-40 rounded-2xl bg-[#111916]/95 backdrop-blur-md border border-[#10B981]/35 shadow-2xl overflow-hidden'
        }
      >
        {mode === 'mini' ? (
          <div className="flex items-center gap-2.5 p-2">
            <button
              type="button"
              onClick={() => onChangeMode('full')}
              aria-label={`Expand mini player for ${media.title}`}
              className="relative w-24 aspect-video rounded-xl overflow-hidden bg-black shrink-0"
            >
              <video
                ref={videoRef}
                playsInline
                crossOrigin="anonymous"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(e) => {
                  const t = e.currentTarget.currentTime;
                  setCurrentTime(t);
                  onUpdateProgress(media.id, t, duration);
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  onNext?.();
                }}
                className="w-full h-full object-cover"
              />
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('full')}
              className="min-w-0 flex-1 text-left"
            >
              <p className="text-xs font-semibold text-[#ECFDF5] truncate">{media.title}</p>
              <p className="text-[11px] font-mono tabular-nums text-[#10B981]">
                {formatDuration(currentTime)} / {formatDuration(duration)}
              </p>
            </button>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause mini player' : 'Play mini player'}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#10B981] text-[#060807] flex items-center justify-center"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('full')}
                aria-label="Restore full player"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#17221D] text-[#ECFDF5] flex items-center justify-center"
              >
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close mini player"
                className="min-h-[40px] min-w-[40px] rounded-xl text-[#94A3B8] hover:text-rose-400 flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="relative flex-1 flex flex-col overflow-hidden bg-black">
            {/* Gesture & Video Stage */}
            <div
              ref={stageRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              className="relative flex-1 flex items-center justify-center overflow-hidden touch-none"
            >
              {/* Transformable Video Viewport (Zoom & Pan + Rotate + Mirror + Color Filters) */}
              <div
                data-testid="player-zoom-viewport"
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom}) rotate(${rotationDeg}deg) scaleX(${
                    mirrored ? -1 : 1
                  })`,
                  filter: `brightness(${(videoFilters.brightness * screenBrightness) / 100}%) contrast(${
                    videoFilters.contrast
                  }%) saturate(${videoFilters.saturation}%)`,
                }}
                className="w-full h-full flex items-center justify-center transition-transform duration-75 will-change-transform"
              >
                <video
                  ref={videoRef}
                  playsInline
                  crossOrigin="anonymous"
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={(e) => {
                    const t = e.currentTarget.currentTime;
                    if (loopA !== null && loopB !== null && loopB > loopA && t >= loopB) {
                      e.currentTarget.currentTime = loopA;
                      return;
                    }
                    setCurrentTime(t);
                    onUpdateProgress(media.id, t, duration);
                  }}
                  onEnded={() => {
                    setIsPlaying(false);
                    onNext?.();
                  }}
                  className={aspectClass}
                />
              </div>
            </div>

            {/* Audio-Only Background Mode Cover Overlay */}
            {isAudioOnly && (
              <div className="absolute inset-0 bg-[#060807] flex flex-col items-center justify-center p-6 text-center z-10">
                <div className="w-28 h-28 rounded-3xl bg-[#111916] border border-[#10B981]/35 flex items-center justify-center shadow-2xl mb-4">
                  <Headphones className="w-12 h-12 text-[#10B981]" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-bold text-[#ECFDF5] max-w-md">{media.title}</h3>
                <p className="mt-1 text-xs text-[#D4AF37]">Audio-Only Background Mode Active</p>
                <button
                  type="button"
                  onClick={() => setIsAudioOnly(false)}
                  className="mt-5 min-h-[42px] px-4 rounded-xl bg-[#10B981] text-[#060807] text-xs font-bold"
                >
                  Switch Back to Video
                </button>
              </div>
            )}

            {/* Live Subtitle Overlay */}
            {activeCue && !isAudioOnly && (
              <div
                style={{ bottom: `${controlsVisible ? 156 : subtitleStyle.bottomOffsetPx}px` }}
                className="absolute left-4 right-4 flex justify-center pointer-events-none z-20"
              >
                <p
                  style={{
                    fontSize: `${subtitleStyle.fontSizePx}px`,
                    color: subtitleStyle.color,
                    backgroundColor: `rgba(6, 8, 7, ${subtitleStyle.bgOpacity})`,
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-center font-medium leading-snug max-w-2xl whitespace-pre-line shadow-lg"
                >
                  {activeCue.text}
                </p>
              </div>
            )}

            {/* Zoom Indicator & 1-Tap Reset */}
            {zoom > 1.01 && !isLocked && (
              <div className="absolute top-20 right-4 z-30 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/75 border border-[#D4AF37]/40 backdrop-blur-md">
                <span className="text-xs font-mono tabular-nums text-[#D4AF37]">
                  {zoom.toFixed(2)}x
                </span>
                <button
                  type="button"
                  onClick={handleResetZoomPan}
                  className="text-xs font-semibold text-[#10B981] hover:underline flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Reset
                </button>
              </div>
            )}

            {/* MX Gesture HUD */}
            {gestureHud && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                <div className="px-5 py-3 rounded-2xl bg-black/80 border border-[#10B981]/40 text-center backdrop-blur-md">
                  <p className="text-xs text-[#94A3B8]">{gestureHud.label}</p>
                  <p className="text-lg font-mono font-bold tabular-nums text-[#10B981]">
                    {gestureHud.value}
                  </p>
                </div>
              </div>
            )}

            {/* Transient Toast */}
            {statusToast && (
              <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-[#111916]/95 border border-[#10B981]/40 text-xs font-medium text-[#ECFDF5] shadow-lg">
                {statusToast}
              </div>
            )}

            {/* Lock Screen Floating Unlock Button */}
            {isLocked && (
              <button
                type="button"
                onClick={() => {
                  setIsLocked(false);
                  setControlsVisible(true);
                }}
                aria-label="Unlock player gestures"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-30 min-h-[44px] px-3.5 rounded-xl bg-black/80 border border-[#D4AF37]/50 text-xs font-semibold text-[#D4AF37] flex items-center gap-2"
              >
                <Unlock className="w-4 h-4" aria-hidden="true" />
                <span>Unlock</span>
              </button>
            )}

            {/* Top Bar HUD */}
            {controlsVisible && !isLocked && (
              <div className="absolute top-0 left-0 right-0 z-20 p-3 sm:p-4 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => onChangeMode('mini')}
                    aria-label="Minimize to floating mini player"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-black/50 text-[#ECFDF5] hover:bg-[#111916] flex items-center justify-center shrink-0"
                  >
                    <ChevronDown className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-semibold text-[#ECFDF5] truncate">
                      {media.title}
                    </h2>
                    <p className="text-[11px] text-[#94A3B8] tabular-nums truncate">
                      {playbackRate}x <span aria-hidden="true">·</span> {zoom.toFixed(1)}x Zoom{' '}
                      <span aria-hidden="true">·</span> {aspectMode.toUpperCase()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsAudioOnly((v) => !v)}
                    aria-label="Toggle audio-only background mode"
                    className={`min-h-[42px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                      isAudioOnly ? 'bg-[#10B981] text-[#060807]' : 'bg-black/50 text-[#ECFDF5]'
                    }`}
                  >
                    <Headphones className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePiP}
                    aria-label="Picture in Picture"
                    className="min-h-[42px] min-w-[42px] rounded-xl bg-black/50 text-[#ECFDF5] flex items-center justify-center"
                  >
                    <PictureInPicture2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close player"
                    className="min-h-[42px] min-w-[42px] rounded-xl bg-black/50 text-[#ECFDF5] hover:text-rose-400 flex items-center justify-center"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Controls & Pro Tool Dock */}
            {controlsVisible && !isLocked && (
              <div className="absolute bottom-0 left-0 right-0 z-20 p-3 sm:p-5 pb-safe bg-gradient-to-t from-black/95 via-black/75 to-transparent space-y-3">
                {/* Seekbar */}
                <div className="flex items-center gap-2 sm:gap-3">
                  <span className="text-[11px] sm:text-xs font-mono tabular-nums text-[#ECFDF5] w-10 sm:w-12 text-right shrink-0">
                    {formatDuration(currentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0.1, duration || media.duration || 10)}
                    step={0.1}
                    aria-label="Video timeline seek"
                    value={currentTime}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    className="jm-range flex-1 min-w-0"
                  />
                  <span className="text-[11px] sm:text-xs font-mono tabular-nums text-[#94A3B8] w-10 sm:w-12 shrink-0">
                    {formatDuration(duration || media.duration)}
                  </span>
                </div>

                {/* Primary Transport Controls */}
                <div className="flex items-center justify-between gap-1 sm:gap-2">
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsLocked(true)}
                      aria-label="Lock player screen"
                      className="min-h-[44px] min-w-[40px] sm:min-w-[44px] rounded-xl bg-white/5 text-[#ECFDF5] hover:text-[#D4AF37] flex items-center justify-center"
                    >
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <div className="hidden sm:flex items-center gap-2 px-2 text-xs text-[#94A3B8]">
                      <Sun className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                      <span className="font-mono tabular-nums">{screenBrightness}%</span>
                      <Volume2 className="w-3.5 h-3.5 text-[#10B981] ml-1" aria-hidden="true" />
                      <span className="font-mono tabular-nums">{volumeBoost}%</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 sm:gap-3 shrink-0">
                    {onPrev && (
                      <button
                        type="button"
                        onClick={onPrev}
                        aria-label="Previous video"
                        className="min-h-[44px] min-w-[36px] sm:min-w-[44px] rounded-xl text-[#ECFDF5] hover:text-[#10B981] flex items-center justify-center"
                      >
                        <SkipBack className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => seekTo(currentTime - 10)}
                      aria-label="Rewind 10 seconds"
                      className="min-h-[44px] px-1.5 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-mono font-semibold text-[#ECFDF5] hover:text-[#10B981]"
                    >
                      -10s
                    </button>
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={isPlaying ? 'Pause video' : 'Play video'}
                      className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#10B981] text-[#060807] flex items-center justify-center shadow-lg hover:bg-[#059669] transition-colors"
                    >
                      {isPlaying ? (
                        <Pause className="w-5 h-5 sm:w-6 sm:h-6 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current ml-0.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => seekTo(currentTime + 10)}
                      aria-label="Forward 10 seconds"
                      className="min-h-[44px] px-1.5 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-mono font-semibold text-[#ECFDF5] hover:text-[#10B981]"
                    >
                      +10s
                    </button>
                    {onNext && (
                      <button
                        type="button"
                        onClick={onNext}
                        aria-label="Next video"
                        className="min-h-[44px] min-w-[36px] sm:min-w-[44px] rounded-xl text-[#ECFDF5] hover:text-[#10B981] flex items-center justify-center"
                      >
                        <SkipForward className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveSheet('video')}
                    aria-label="Open Zoom and Pan controls"
                    className="min-h-[44px] px-2.5 sm:px-3 rounded-xl bg-white/5 text-xs font-semibold text-[#ECFDF5] hover:text-[#10B981] flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <ZoomIn className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                    <span className="hidden sm:inline">Zoom</span>
                  </button>
                </div>

                {/* Quick Pro Tools Strip */}
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveSheet('eq')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#111916]/90 border border-[#10B981]/20 text-xs font-medium text-[#ECFDF5] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Sliders className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                    <span>EQ & Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSheet('speed')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#111916]/90 border border-[#10B981]/20 text-xs font-medium text-[#ECFDF5] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span className="font-mono text-[#D4AF37]">{playbackRate}x</span>
                    <span>Speed & A-B</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSheet('subtitles')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#111916]/90 border border-[#10B981]/20 text-xs font-medium text-[#ECFDF5] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Subtitles className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                    <span>Subtitles</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSheet('video')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#111916]/90 border border-[#10B981]/20 text-xs font-medium text-[#ECFDF5] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span>Zoom / Aspect / Color</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSheet('bookmarks')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#111916]/90 border border-[#10B981]/20 text-xs font-medium text-[#ECFDF5] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                    <span>Bookmarks ({media.bookmarks.length})</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <PlayerToolSheets
        activeSheet={activeSheet}
        onClose={() => setActiveSheet(null)}
        eqGains={eqGains}
        activeEqPreset={activeEqPreset}
        volumeBoost={volumeBoost}
        onChangeEqPreset={(presetId, gains) => {
          setActiveEqPreset(presetId);
          setEqGains([...gains]);
          dspRef.current?.setBandGains(gains);
        }}
        onChangeEqBand={(idx, gain) => {
          const next = [...eqGains];
          next[idx] = gain;
          setActiveEqPreset('custom');
          setEqGains(next);
          dspRef.current?.setBandGains(next);
        }}
        onChangeVolumeBoost={applyVolumeBoost}
        onExtractAudio={() => void handleExtractAudio()}
        extractingAudio={extractingAudio}
        playbackRate={playbackRate}
        onChangePlaybackRate={setPlaybackRate}
        loopA={loopA}
        loopB={loopB}
        onSetLoopA={() => {
          setLoopA(currentTime);
          showToast(`Point A set at ${formatDuration(currentTime)}`);
        }}
        onSetLoopB={() => {
          setLoopB(currentTime);
          showToast(`Looping A → B (${formatDuration(currentTime)})`);
        }}
        onClearLoopAB={() => {
          setLoopA(null);
          setLoopB(null);
        }}
        onFrameStep={(deltaFrames) => {
          if (videoRef.current && !videoRef.current.paused) {
            videoRef.current.pause();
          }
          seekTo(currentTime + deltaFrames * (1 / 24));
        }}
        sleepMinutesLeft={sleepMinutesLeft}
        onSetSleepTimer={(mins) => setSleepMinutesLeft(mins)}
        subtitles={media.subtitles}
        activeSubtitleId={activeSubtitleId}
        subtitleOffset={subtitleOffset}
        subtitleStyle={subtitleStyle}
        onSelectSubtitle={setActiveSubtitleId}
        onImportSubtitleFile={async (file) => {
          const text = await file.text();
          const cues = parseSubtitleText(text);
          if (cues.length === 0) {
            showToast('No subtitle cues found in file');
            return;
          }
          const track: SubtitleTrack = {
            id: `sub_${Date.now()}`,
            label: file.name.replace(/\.[^.]+$/, ''),
            language: 'Custom',
            cues,
          };
          onAddSubtitleTrack(media.id, track);
          setActiveSubtitleId(track.id);
          showToast(`Loaded ${cues.length} subtitle cues`);
        }}
        onChangeSubtitleOffset={setSubtitleOffset}
        onChangeSubtitleStyle={setSubtitleStyle}
        zoom={zoom}
        onChangeZoom={handleChangeZoom}
        onResetZoomPan={handleResetZoomPan}
        aspectMode={aspectMode}
        onChangeAspectMode={setAspectMode}
        rotationDeg={rotationDeg}
        onRotate90={() => setRotationDeg((d) => (d + 90) % 360)}
        mirrored={mirrored}
        onToggleMirror={() => setMirrored((m) => !m)}
        videoFilters={videoFilters}
        onChangeVideoFilters={setVideoFilters}
        onCaptureScreenshot={handleCaptureScreenshot}
        bookmarks={media.bookmarks}
        currentTime={currentTime}
        onAddBookmark={(label) => {
          onAddBookmark(media.id, {
            id: `bm_${Date.now()}`,
            timeSeconds: currentTime,
            label,
            createdAt: Date.now(),
          });
          showToast('Bookmark saved');
        }}
        onSeekTo={seekTo}
        onDeleteBookmark={(bmId) => onDeleteBookmark(media.id, bmId)}
      />
    </>
  );
}
