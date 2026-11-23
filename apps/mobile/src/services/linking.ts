import { Linking } from 'react-native';
import { detectSourceId, type SourceId } from '@ppa/shared';

export interface ParsedProductUrl {
  url: string;
  sourceId: SourceId;
  host: string;
}

const SMART_QUOTES = /[\u201C\u201D\u2018\u2019\u00AB\u00BB"']/g;

/** Very permissive: finds the first http(s) blob in pasted text. */
const LOOSE_URL = /https?:\/\/[^\s<>"']+/i;

const HOST_PATH =
  /(?:www\.)?[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?:\/[^\s<>"']*)?/i;

function stripNoise(raw: string): string {
  return raw
    .trim()
    .replace(/^[\u200B-\u200D\uFEFF]+|[\u200B-\u200D\uFEFF]+$/g, '')
    .replace(SMART_QUOTES, '');
}

/** If the user pasted two links with no space, keep only the first. */
function isolateFirstHttpUrl(candidate: string): string {
  const trimmed = candidate.trim();
  const second = trimmed.slice(8).search(/https?:\/\//i);
  if (/^https?:\/\//i.test(trimmed) && second >= 0) {
    return trimmed.slice(0, 8 + second);
  }
  return trimmed;
}

function normalizeHttps(candidate: string): string {
  const cleaned = isolateFirstHttpUrl(
    candidate.replace(/[<>]+/g, '').replace(/[),.;!?]+$/g, ''),
  );
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  return `https://${cleaned}`;
}

function hostFromHref(href: string): string | null {
  const m = href.match(/^https?:\/\/([^/?#]+)/i);
  if (!m?.[1]) return null;
  return m[1].toLowerCase().replace(/^www\./, '');
}

function buildResult(href: string): ParsedProductUrl | null {
  const absolute = normalizeHttps(href.trim());
  if (!/^https?:\/\//i.test(absolute)) return null;

  // Prefer WHATWG URL when available (Hermes / JSC).
  try {
    const parsed = new URL(absolute);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.')) return null;
    parsed.protocol = 'https:';
    let sourceId: SourceId = 'other';
    try {
      sourceId = detectSourceId(parsed.hostname);
    } catch {
      sourceId = 'other';
    }
    return {
      url: parsed.toString(),
      sourceId,
      host: host.replace(/^www\./, ''),
    };
  } catch {
    // Fallback for environments / edge URLs where URL() throws.
    const host = hostFromHref(absolute);
    if (!host || !host.includes('.')) return null;
    const url = absolute.replace(/^http:\/\//i, 'https://');
    let sourceId: SourceId = 'other';
    try {
      sourceId = detectSourceId(host);
    } catch {
      sourceId = 'other';
    }
    return { url, sourceId, host };
  }
}

/**
 * Accept any http(s) product URL (Teknosa, Trendyol, arbitrary shops, …).
 * Tolerates quotes, surrounding text, and RN URL constructor quirks.
 */
export function parseProductUrl(raw: string): ParsedProductUrl | null {
  const trimmed = stripNoise(raw);
  if (!trimmed) return null;

  // 1) Whole field is already a URL
  if (/^https?:\/\//i.test(trimmed)) {
    const direct = buildResult(trimmed);
    if (direct) return direct;
  }

  // 2) URL embedded in pasted text
  const embedded = trimmed.match(LOOSE_URL)?.[0];
  if (embedded) {
    const fromEmbedded = buildResult(embedded);
    if (fromEmbedded) return fromEmbedded;
  }

  // 3) Bare host/path (teknosa.com/...)
  const bare = trimmed.match(HOST_PATH)?.[0];
  if (bare) {
    const fromBare = buildResult(bare);
    if (fromBare) return fromBare;
  }

  // 4) Last resort: treat entire trimmed string as href
  return buildResult(trimmed);
}

/** @deprecated Use parseProductUrl */
export const parseAllowedProductUrl = parseProductUrl;

export async function openProductUrl(url: string): Promise<boolean> {
  const parsed = parseProductUrl(url);
  if (!parsed) {
    console.warn('[linking] invalid URL', url);
    return false;
  }
  try {
    await Linking.openURL(parsed.url);
    return true;
  } catch (e) {
    console.warn('[linking] open failed', e);
    return false;
  }
}

export function describeSupportedSources(): string {
  return 'Trendyol, Hepsiburada, Amazon, N11, Teknosa veya diğer HTTPS ürün linkleri.';
}

/** @deprecated */
export const describeAllowlist = describeSupportedSources;
