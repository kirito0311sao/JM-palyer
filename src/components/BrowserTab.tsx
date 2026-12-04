import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Play,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { DiscoveredMediaCandidate } from '../../server';
import type { DownloadTask, MediaItem } from '../types/media';
import { formatBytes } from '../utils/libraryEngine';

interface BrowserTabProps {
  downloads: DownloadTask[];
  onStartDownload: (candidate: DiscoveredMediaCandidate, pageUrl: string) => void;
  onRetryDownload: (task: DownloadTask) => void;
  onRemoveDownload: (taskId: string) => void;
  onPlayStreamUrl: (url: string, title: string) => void;
  onPlaySavedMediaId: (mediaId: string) => void;
  libraryItems: MediaItem[];
}

interface InspectResponse {
  ok: boolean;
  url?: string;
  pageTitle?: string;
  drmProtected?: boolean;
  drmPlatformName?: string;
  message?: string;
  error?: string;
  candidates?: DiscoveredMediaCandidate[];
}

const QUICK_BOOKMARKS = [
  { label: 'Open Cinema Feed (Test)', url: '/api/demo-portal' },
  { label: 'JioHotstar (DRM Check)', url: 'https://www.hotstar.com' },
  { label: 'W3C Sample MP4', url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4' },
];

export function BrowserTab({
  downloads,
  onStartDownload,
  onRetryDownload,
  onRemoveDownload,
  onPlayStreamUrl,
  onPlaySavedMediaId,
}: BrowserTabProps) {
  const [urlInput, setUrlInput] = useState('/api/demo-portal');
  const [loading, setLoading] = useState(false);
  const [inspectResult, setInspectResult] = useState<InspectResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleInspect(targetUrl?: string) {
    const urlToCheck = (targetUrl ?? urlInput).trim();
    if (!urlToCheck) return;
    if (targetUrl) setUrlInput(targetUrl);

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/media/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlToCheck }),
      });
      const data = (await res.json()) as InspectResponse;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not inspect this URL.');
        setInspectResult(null);
      } else {
        setInspectResult(data);
      }
    } catch {
      setErrorMsg('Network error while contacting the media inspector.');
      setInspectResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-[#ECFDF5]">Web Browser & Media Downloader</h2>
        <p className="text-xs text-[#94A3B8]">
          Inspect public pages or paste direct video/stream links (.mp4, .webm, .m3u8) to play or save offline.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleInspect();
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <div className="relative flex-1">
          <Globe
            className="w-4 h-4 text-[#10B981] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Enter website URL or direct .mp4 / .m3u8 link..."
            aria-label="Website or media URL"
            className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#111916] border border-[#10B981]/20 text-sm text-[#ECFDF5] placeholder:text-[#64748B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[44px] px-5 py-2 rounded-xl bg-[#10B981] text-[#060807] text-sm font-semibold hover:bg-[#059669] disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
        >
          {loading ? 'Inspecting...' : 'Browse & Sniff'}
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        {QUICK_BOOKMARKS.map((bm) => (
          <button
            key={bm.url}
            type="button"
            onClick={() => void handleInspect(bm.url)}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#111916] border border-[#10B981]/15 hover:border-[#10B981]/45 text-xs font-medium text-[#ECFDF5] whitespace-nowrap shrink-0 transition-colors"
          >
            {bm.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-950/40 border border-rose-500/35 p-4 flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs text-rose-200 leading-relaxed">{errorMsg}</p>
        </div>
      )}

      {inspectResult && (
        <div className="rounded-2xl bg-[#111916] border border-[#10B981]/20 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#ECFDF5] truncate">
                {inspectResult.pageTitle || 'Inspected Page'}
              </h3>
              <p className="text-xs text-[#64748B] truncate">{inspectResult.url}</p>
            </div>
            {inspectResult.url && (
              <a
                href={inspectResult.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-2.5 rounded-lg bg-[#17221D] text-xs font-medium text-[#94A3B8] hover:text-[#ECFDF5] flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>Open</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {inspectResult.drmProtected && (
            <div className="rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/35 p-3.5 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#D4AF37]">
                  DRM-Protected Platform Detected ({inspectResult.drmPlatformName || 'Encrypted Stream'})
                </p>
                <p className="text-xs text-[#E2E8F0] leading-relaxed">
                  {inspectResult.message}
                </p>
              </div>
            </div>
          )}

          {!inspectResult.drmProtected &&
            inspectResult.message &&
            (!inspectResult.candidates || inspectResult.candidates.length === 0) && (
              <p className="text-xs text-[#94A3B8] leading-relaxed">{inspectResult.message}</p>
            )}

          {inspectResult.candidates && inspectResult.candidates.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#10B981]">
                Detected Media Streams ({inspectResult.candidates.length})
              </p>
              {inspectResult.candidates.map((cand) => (
                <div
                  key={cand.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-[#0B100E] border border-[#10B981]/15"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#ECFDF5] truncate">{cand.title}</p>
                    <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums truncate">
                      {cand.format} <span aria-hidden="true">·</span> {cand.sourceKind}
                      {cand.sizeBytes ? (
                        <>
                          {' '}
                          <span aria-hidden="true">·</span> {formatBytes(cand.sizeBytes)}
                        </>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPlayStreamUrl(cand.url, cand.title)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#17221D] border border-[#10B981]/25 text-xs font-semibold text-[#ECFDF5] hover:border-[#10B981] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 text-[#10B981] fill-current" aria-hidden="true" />
                      <span>Stream</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDownload(cand, inspectResult.url || urlInput)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#10B981] text-[#060807] text-xs font-semibold hover:bg-[#059669] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{cand.downloadable ? 'Download Offline' : 'Save Stream Link'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#ECFDF5]">Download Queue</h3>
          <span className="text-xs text-[#94A3B8] tabular-nums">{downloads.length} tasks</span>
        </div>

        {downloads.length === 0 ? (
          <div className="rounded-2xl bg-[#111916] border border-[#10B981]/12 p-6 text-center text-xs text-[#94A3B8]">
            No downloads yet. Sniff any open media page above and tap Download Offline.
          </div>
        ) : (
          <div className="space-y-2">
            {downloads.map((task) => {
              const pct =
                task.totalBytes && task.totalBytes > 0
                  ? Math.min(100, Math.round((task.loadedBytes / task.totalBytes) * 100))
                  : task.status === 'completed'
                  ? 100
                  : 0;

              return (
                <div
                  key={task.id}
                  className="p-3 rounded-2xl bg-[#111916] border border-[#10B981]/15 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#ECFDF5] truncate">{task.title}</p>
                      <p className="text-xs text-[#94A3B8] tabular-nums">
                        {task.format} <span aria-hidden="true">·</span>{' '}
                        {task.status === 'completed' ? (
                          <span className="text-[#10B981] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Saved to Offline Library
                          </span>
                        ) : task.status === 'downloading' ? (
                          <span>
                            Downloading {formatBytes(task.loadedBytes)}
                            {task.totalBytes ? ` / ${formatBytes(task.totalBytes)}` : ''} ({pct}%)
                          </span>
                        ) : (
                          <span className="text-rose-400">{task.message || task.status}</span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {task.status === 'completed' && task.savedMediaId && (
                        <button
                          type="button"
                          onClick={() => onPlaySavedMediaId(task.savedMediaId!)}
                          aria-label={`Play downloaded ${task.title}`}
                          className="min-h-[38px] px-3 rounded-xl bg-[#10B981] text-[#060807] text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          <span>Play</span>
                        </button>
                      )}
                      {task.status === 'error' && (
                        <button
                          type="button"
                          onClick={() => onRetryDownload(task)}
                          aria-label={`Retry download ${task.title}`}
                          className="min-h-[38px] min-w-[38px] rounded-xl bg-[#17221D] text-[#ECFDF5] flex items-center justify-center"
                        >
                          <RefreshCw className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveDownload(task.id)}
                        aria-label={`Remove ${task.title} from download queue`}
                        className="min-h-[38px] min-w-[38px] rounded-xl text-[#94A3B8] hover:text-rose-400 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {task.status === 'downloading' && (
                    <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#10B981] transition-all duration-150"
                        style={{ width: `${Math.max(8, pct)}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
