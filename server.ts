import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { createServer as createViteServer } from 'vite';
import {
  sanitizeDownloadFilename,
  validateExternalUrlFull,
  validateExternalUrlSyntax,
} from './src/utils/urlSecurity.ts';

const PORT = 3000;
const MAX_INSPECT_BYTES = 2 * 1024 * 1024; // 2MB HTML inspection cap
const MAX_DOWNLOAD_BYTES = 150 * 1024 * 1024; // 150MB proxy download cap

export interface DiscoveredMediaCandidate {
  id: string;
  title: string;
  url: string;
  format: string;
  mimeType: string;
  sizeBytes?: number;
  downloadable: boolean;
  sourceKind: 'direct' | 'html5-video' | 'open-graph' | 'hls-manifest' | 'link';
}

function inferFormatFromUrl(mediaUrl: string, mimeType = ''): string {
  const lowerUrl = mediaUrl.toLowerCase().split('?')[0];
  if (lowerUrl.endsWith('.mp4')) return 'MP4';
  if (lowerUrl.endsWith('.webm')) return 'WEBM';
  if (lowerUrl.endsWith('.mkv')) return 'MKV';
  if (lowerUrl.endsWith('.m3u8') || mimeType.includes('mpegurl')) return 'HLS (M3U8)';
  if (lowerUrl.endsWith('.mp3') || mimeType.includes('audio/mpeg')) return 'MP3';
  if (lowerUrl.endsWith('.m4a')) return 'M4A';
  if (lowerUrl.endsWith('.ogg') || lowerUrl.endsWith('.oga')) return 'OGG';
  if (mimeType.includes('video/mp4')) return 'MP4';
  if (mimeType.includes('video/webm')) return 'WEBM';
  if (mimeType.includes('audio/')) return 'AUDIO';
  return 'MEDIA';
}

function isSafeHttpMediaUrl(candidateUrl: string, baseUrl: string): string | null {
  try {
    const resolved = new URL(candidateUrl, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    const check = validateExternalUrlSyntax(resolved.toString());
    if (!check.valid) return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

function extractTitleFromHtml(html: string, fallbackUrl: string): string {
  const titleMatch = html.match(/<title[^>]*>([^<]{1,180})<\/title>/i);
  if (titleMatch && titleMatch[1]) {
    return titleMatch[1].replace(/\s+/g, ' ').trim();
  }
  try {
    return new URL(fallbackUrl).hostname;
  } catch {
    return 'Web Media Page';
  }
}

function extractCandidatesFromHtml(html: string, baseUrl: string, pageTitle: string): DiscoveredMediaCandidate[] {
  const seen = new Set<string>();
  const results: DiscoveredMediaCandidate[] = [];

  const pushCandidate = (
    rawUrl: string,
    sourceKind: DiscoveredMediaCandidate['sourceKind'],
    labelPrefix: string,
    mimeType = 'video/mp4'
  ) => {
    const safeUrl = isSafeHttpMediaUrl(rawUrl, baseUrl);
    if (!safeUrl || seen.has(safeUrl)) return;
    seen.add(safeUrl);

    const format = inferFormatFromUrl(safeUrl, mimeType);
    const urlName = safeUrl.split('?')[0].split('/').pop() || pageTitle;
    const cleanTitle = decodeURIComponent(urlName).replace(/\.[^.]+$/, '') || `${labelPrefix} Clip`;

    results.push({
      id: `cand_${results.length + 1}_${Buffer.from(safeUrl).toString('base64').slice(0, 8)}`,
      title: cleanTitle.slice(0, 90),
      url: safeUrl,
      format,
      mimeType,
      downloadable: !format.includes('HLS'),
      sourceKind,
    });
  };

  // 1. OpenGraph video tags
  const ogMatches = html.matchAll(/<meta[^>]+property=["']og:video(?::url|:secure_url)?["'][^>]+content=["']([^"']+)["']/gi);
  for (const m of ogMatches) {
    pushCandidate(m[1], 'open-graph', pageTitle, 'video/mp4');
  }

  // 2. <video src="..."> and <source src="...">
  const videoSrcMatches = html.matchAll(/<(?:video|source)[^>]+src=["']([^"']+)["'][^>]*>/gi);
  for (const m of videoSrcMatches) {
    const tag = m[0];
    const typeMatch = tag.match(/type=["']([^"']+)["']/i);
    pushCandidate(m[1], 'html5-video', pageTitle, typeMatch ? typeMatch[1] : 'video/mp4');
  }

  // 3. Direct media links inside HTML attributes or scripts
  const mediaRegex = /["'](https?:\/\/[^"'\\\s<>]+\.(?:mp4|webm|m3u8|mp3|m4a|ogg)(?:\?[^"'\\\s<>]*)?)["']/gi;
  for (const m of mediaRegex.test(html) ? html.matchAll(mediaRegex) : []) {
    const urlStr = m[1];
    const kind: DiscoveredMediaCandidate['sourceKind'] = urlStr.toLowerCase().includes('.m3u8')
      ? 'hls-manifest'
      : 'link';
    pushCandidate(urlStr, kind, pageTitle, kind === 'hls-manifest' ? 'application/vnd.apple.mpegurl' : 'video/mp4');
  }

  return results.slice(0, 20);
}

async function fetchWithSafeRedirects(targetUrl: string, method: 'GET' | 'HEAD' = 'GET', maxRedirects = 3) {
  let currentUrl = targetUrl;
  for (let i = 0; i <= maxRedirects; i++) {
    const validation = await validateExternalUrlFull(currentUrl);
    if (!validation.valid || !validation.normalizedUrl) {
      throw new Error(validation.reason || 'Blocked unsafe redirect URL.');
    }
    if (validation.isDrmProtected) {
      return { drmBlocked: true as const, platformName: validation.drmPlatformName || 'Protected OTT', finalUrl: validation.normalizedUrl };
    }

    const response = await fetch(validation.normalizedUrl, {
      method,
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
      headers: {
        'User-Agent': 'JMPlayer-MediaInspector/1.0 (+https://jmplayer.local)',
        Accept: 'text/html,application/xhtml+xml,video/*,audio/*,application/vnd.apple.mpegurl,*/*',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const loc = response.headers.get('location');
      if (!loc) {
        throw new Error('Redirect response missing location.');
      }
      currentUrl = new URL(loc, validation.normalizedUrl).toString();
      continue;
    }

    return { drmBlocked: false as const, response, finalUrl: validation.normalizedUrl };
  }
  throw new Error('Too many redirects.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', app: 'JM Player' });
  });

  // Safe local sample catalog HTML page so users/tests can also inspect a real HTML page inside the Browser tab
  app.get('/api/demo-portal', (req, res) => {
    const hostOrigin = `${req.protocol}://${req.get('host')}`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html>
  <head>
    <title>JM Open Cinema Feed — Public Sample Streams</title>
    <meta property="og:video" content="${hostOrigin}/samples/solo_leveling_ep01.mp4" />
  </head>
  <body>
    <h1>JM Open Cinema Feed</h1>
    <video src="${hostOrigin}/samples/solo_leveling_ep02.mp4" type="video/mp4"></video>
    <video src="${hostOrigin}/samples/aot_s04_ep01.mp4" type="video/mp4"></video>
    <a href="${hostOrigin}/samples/cyber_drift_showreel.mp4">Cyber Drift Showreel MP4</a>
  </body>
</html>`);
  });

  // Inspect a URL for playable/downloadable video or audio streams
  app.post('/api/media/inspect', async (req, res) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';

      // Support inspecting JM Player's built-in /api/demo-portal locally for instant testing
      if (rawUrl.trim() === '/api/demo-portal' || rawUrl.trim() === 'demo://open-cinema') {
        const origin = `${req.protocol}://${req.get('host')}`;
        return res.json({
          ok: true,
          url: `${origin}/api/demo-portal`,
          pageTitle: 'JM Open Cinema Feed — Public Sample Streams',
          drmProtected: false,
          candidates: [
            {
              id: 'demo_1',
              title: 'Solo Leveling S01E03 - Arise Protocol',
              url: `${origin}/samples/solo_leveling_ep03.mp4`,
              format: 'MP4',
              mimeType: 'video/mp4',
              sizeBytes: 420000,
              downloadable: true,
              sourceKind: 'html5-video',
            },
            {
              id: 'demo_2',
              title: 'Neon Tokyo Night Drive 4K Clip',
              url: `${origin}/samples/cyber_drift_showreel.mp4`,
              format: 'MP4',
              mimeType: 'video/mp4',
              sizeBytes: 380000,
              downloadable: true,
              sourceKind: 'direct',
            },
          ],
        });
      }

      const validation = await validateExternalUrlFull(rawUrl);
      if (!validation.valid || !validation.normalizedUrl) {
        return res.status(400).json({ ok: false, error: validation.reason || 'Invalid URL.' });
      }

      if (validation.isDrmProtected) {
        return res.json({
          ok: true,
          url: validation.normalizedUrl,
          pageTitle: `${validation.drmPlatformName} (DRM Protected)`,
          drmProtected: true,
          drmPlatformName: validation.drmPlatformName,
          message: `${validation.drmPlatformName} uses hardware/Widevine DRM encryption and anti-hotlink protection. JM Player cannot bypass DRM or download encrypted subscription streams—use official offline downloads inside the ${validation.drmPlatformName} app, or inspect open/unencrypted video pages and direct MP4/WebM/M3U8 URLs here.`,
          candidates: [],
        });
      }

      const fetched = await fetchWithSafeRedirects(validation.normalizedUrl, 'GET');
      if (fetched.drmBlocked) {
        return res.json({
          ok: true,
          url: fetched.finalUrl,
          pageTitle: `${fetched.platformName} (DRM Protected)`,
          drmProtected: true,
          drmPlatformName: fetched.platformName,
          message: `${fetched.platformName} uses DRM protection and cannot be extracted or downloaded.`,
          candidates: [],
        });
      }

      const { response, finalUrl } = fetched;
      if (!response.ok) {
        return res.status(502).json({
          ok: false,
          error: `Remote server returned HTTP ${response.status}.`,
        });
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const contentLengthHeader = response.headers.get('content-length');
      const sizeBytes = contentLengthHeader ? Number(contentLengthHeader) : undefined;

      // Direct video/audio or HLS playlist URL
      if (
        contentType.startsWith('video/') ||
        contentType.startsWith('audio/') ||
        contentType.includes('mpegurl') ||
        /\.(mp4|webm|mkv|m3u8|mp3|m4a|ogg)(\?|$)/i.test(finalUrl)
      ) {
        const format = inferFormatFromUrl(finalUrl, contentType);
        const filename = sanitizeDownloadFilename(finalUrl, 'stream_video.mp4');
        return res.json({
          ok: true,
          url: finalUrl,
          pageTitle: filename,
          drmProtected: false,
          candidates: [
            {
              id: 'direct_1',
              title: filename.replace(/\.[^.]+$/, ''),
              url: finalUrl,
              format,
              mimeType: contentType || 'video/mp4',
              sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : undefined,
              downloadable: !format.includes('HLS'),
              sourceKind: format.includes('HLS') ? 'hls-manifest' : 'direct',
            },
          ],
        });
      }

      // HTML page inspection (capped to MAX_INSPECT_BYTES)
      const reader = response.body?.getReader();
      let html = '';
      if (reader) {
        const decoder = new TextDecoder();
        let bytesRead = 0;
        while (bytesRead < MAX_INSPECT_BYTES) {
          const { done, value } = await reader.read();
          if (done) break;
          bytesRead += value.byteLength;
          html += decoder.decode(value, { stream: true });
        }
        await reader.cancel().catch(() => {});
      }

      const pageTitle = extractTitleFromHtml(html, finalUrl);
      const hasDrmHints = /widevine|fairplay|playready|eme|encrypted-media/i.test(html);
      const candidates = extractCandidatesFromHtml(html, finalUrl, pageTitle);

      return res.json({
        ok: true,
        url: finalUrl,
        pageTitle,
        drmProtected: hasDrmHints && candidates.length === 0,
        message:
          candidates.length === 0
            ? hasDrmHints
              ? 'This page references encrypted DRM media playback, so direct video files could not be extracted.'
              : 'No direct unencrypted video or audio streams were found on this page. Try pasting a direct .mp4, .webm, or .m3u8 stream link.'
            : undefined,
        candidates,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to inspect URL.';
      return res.status(400).json({ ok: false, error: msg });
    }
  });

  // Safe streaming download proxy for validated external non-DRM media URLs
  app.get('/api/media/download', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
      const rawFilename = typeof req.query.filename === 'string' ? req.query.filename : '';

      const validation = await validateExternalUrlFull(rawUrl);
      if (!validation.valid || !validation.normalizedUrl) {
        return res.status(400).json({ error: validation.reason || 'Invalid download URL.' });
      }
      if (validation.isDrmProtected) {
        return res.status(403).json({
          error: `${validation.drmPlatformName} streams are DRM-protected and cannot be downloaded.`,
        });
      }

      const fetched = await fetchWithSafeRedirects(validation.normalizedUrl, 'GET');
      if (fetched.drmBlocked) {
        return res.status(403).json({ error: 'DRM-protected target cannot be downloaded.' });
      }

      const { response, finalUrl } = fetched;
      if (!response.ok || !response.body) {
        return res.status(502).json({ error: `Remote server returned HTTP ${response.status}.` });
      }

      const contentLengthHeader = response.headers.get('content-length');
      const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;
      if (totalBytes > MAX_DOWNLOAD_BYTES) {
        return res.status(413).json({ error: 'File exceeds the 150 MB browser proxy download cap.' });
      }

      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      const safeName = sanitizeDownloadFilename(rawFilename || finalUrl);

      res.setHeader('Content-Type', contentType);
      if (totalBytes > 0) {
        res.setHeader('Content-Length', String(totalBytes));
      }
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);

      let transferred = 0;
      const nodeStream = Readable.fromWeb(response.body as unknown as import('node:stream/web').ReadableStream);
      nodeStream.on('data', (chunk: Buffer) => {
        transferred += chunk.length;
        if (transferred > MAX_DOWNLOAD_BYTES) {
          nodeStream.destroy(new Error('Download size limit exceeded.'));
        }
      });
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.end();
        }
      });
      nodeStream.pipe(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Download failed.';
      if (!res.headersSent) {
        res.status(400).json({ error: msg });
      }
    }
  });

  // Serve static public/samples files cleanly in both dev and prod
  const publicDir = path.resolve(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JM Player server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start JM Player server:', err);
  process.exit(1);
});
