import dns from 'node:dns/promises';
import net from 'node:net';

const DRM_PROTECTED_HOSTS = [
  'hotstar.com',
  'jiohotstar.com',
  'jiocinema.com',
  'netflix.com',
  'primevideo.com',
  'amazon.com',
  'disneyplus.com',
  'sonyliv.com',
  'zee5.com',
  'hulu.com',
  'max.com',
  'hbomax.com',
  'appletv.apple.com',
  'tv.apple.com',
  'crunchyroll.com',
];

export interface UrlValidationResult {
  valid: boolean;
  normalizedUrl?: string;
  hostname?: string;
  isDrmProtected?: boolean;
  drmPlatformName?: string;
  reason?: string;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.toLowerCase().replace(/^\[|\]$/g, '');

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  const v4MappedMatch = cleaned.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4MappedMatch) {
    return isPrivateOrReservedIp(v4MappedMatch[1]);
  }

  if (net.isIPv4(cleaned)) {
    const parts = cleaned.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 192 && b === 0 && parts[2] === 0) return true;
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(cleaned)) {
    if (cleaned === '::' || cleaned === '::1') return true;
    if (cleaned.startsWith('fe80:') || cleaned.startsWith('fe9') || cleaned.startsWith('fea') || cleaned.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    if (cleaned.startsWith('fc') || cleaned.startsWith('fd')) {
      return true; // Unique local fc00::/7
    }
    if (cleaned.startsWith('ff')) {
      return true; // Multicast
    }
    return false;
  }

  return true;
}

export function detectDrmPlatform(hostname: string): { isDrmProtected: boolean; platformName?: string } {
  const lower = hostname.toLowerCase();
  for (const domain of DRM_PROTECTED_HOSTS) {
    if (lower === domain || lower.endsWith(`.${domain}`)) {
      const label = domain.split('.')[0];
      const pretty =
        label === 'jiohotstar' || label === 'hotstar'
          ? 'JioHotstar'
          : label === 'primevideo'
          ? 'Prime Video'
          : label === 'disneyplus'
          ? 'Disney+'
          : label === 'jiocinema'
          ? 'JioCinema'
          : label.charAt(0).toUpperCase() + label.slice(1);
      return { isDrmProtected: true, platformName: pretty };
    }
  }
  return { isDrmProtected: false };
}

export function validateExternalUrlSyntax(rawUrl: string): UrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'Please enter a valid URL.' };
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
      return { valid: false, reason: 'Only http:// and https:// URLs are supported.' };
    }
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only http:// and https:// URLs are supported.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    return { valid: false, reason: 'Local and internal network addresses are blocked for security.' };
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    return { valid: false, reason: 'Private or loopback IP addresses are blocked.' };
  }

  const drm = detectDrmPlatform(hostname);
  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    hostname,
    isDrmProtected: drm.isDrmProtected,
    drmPlatformName: drm.platformName,
  };
}

export async function validateExternalUrlFull(rawUrl: string): Promise<UrlValidationResult> {
  const syntax = validateExternalUrlSyntax(rawUrl);
  if (!syntax.valid || !syntax.hostname) {
    return syntax;
  }

  if (syntax.isDrmProtected) {
    return syntax;
  }

  if (!net.isIP(syntax.hostname)) {
    try {
      const addresses = await dns.lookup(syntax.hostname, { all: true });
      if (!addresses.length) {
        return { valid: false, reason: 'Hostname could not be resolved.' };
      }
      for (const entry of addresses) {
        if (isPrivateOrReservedIp(entry.address)) {
          return { valid: false, reason: 'Resolved host points to a private or restricted IP address.' };
        }
      }
    } catch {
      return { valid: false, reason: 'Could not resolve hostname. Check the URL and try again.' };
    }
  }

  return syntax;
}

export function sanitizeDownloadFilename(name: string, fallback = 'jm_media.mp4'): string {
  const base = name.split('?')[0].split('#')[0].split('/').pop() || fallback;
  const cleaned = base.replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
  return cleaned || fallback;
}
