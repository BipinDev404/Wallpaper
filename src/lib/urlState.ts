import { DEFAULT_CONFIG, WallpaperConfig } from '../types/wallpaper';

const PARAM_KEY = 's';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Only serialize properties that differ from DEFAULT_CONFIG to keep share links compact.
 */
export function encodeConfigToUrlParam(config: WallpaperConfig): string {
  const diff: Record<string, unknown> = {};
  (Object.keys(DEFAULT_CONFIG) as (keyof WallpaperConfig)[]).forEach((key) => {
    if (config[key] !== DEFAULT_CONFIG[key]) {
      diff[key] = config[key];
    }
  });
  return toBase64Url(JSON.stringify(diff));
}

export function decodeConfigFromUrl(): WallpaperConfig | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get(PARAM_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(fromBase64Url(raw)) as Partial<WallpaperConfig>;
    if (!parsed || typeof parsed !== 'object') return null;

    const merged: WallpaperConfig = { ...DEFAULT_CONFIG };
    (Object.keys(DEFAULT_CONFIG) as (keyof WallpaperConfig)[]).forEach((key) => {
      const val = parsed[key];
      if (val !== undefined && typeof val === typeof DEFAULT_CONFIG[key]) {
        (merged as unknown as Record<string, unknown>)[key] = val;
      }
    });

    merged.width = Math.max(320, Math.min(8000, Math.round(merged.width)));
    merged.height = Math.max(320, Math.min(8000, Math.round(merged.height)));
    return merged;
  } catch {
    return null;
  }
}

export function syncUrlWithConfig(config: WallpaperConfig | null): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (config) {
    url.searchParams.set(PARAM_KEY, encodeConfigToUrlParam(config));
  } else {
    url.searchParams.delete(PARAM_KEY);
  }
  window.history.replaceState({}, '', url.pathname + url.search + url.hash);
}
