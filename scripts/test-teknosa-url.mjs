// Mirror of apps/mobile/src/services/linking.ts buildResult / parseProductUrl (JS)

const SMART_QUOTES = /[\u201C\u201D\u2018\u2019\u00AB\u00BB"']/g;
const LOOSE_URL = /https?:\/\/[^\s<>"']+/i;
const HOST_PATH =
  /(?:www\.)?[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?:\/[^\s<>"']*)?/i;

function stripNoise(raw) {
  return raw
    .trim()
    .replace(/^[\u200B-\u200D\uFEFF]+|[\u200B-\u200D\uFEFF]+$/g, '')
    .replace(SMART_QUOTES, '');
}

function normalizeHttps(candidate) {
  const cleaned = candidate.replace(/[<>]+/g, '').replace(/[),.;!?]+$/g, '');
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  return `https://${cleaned}`;
}

function hostFromHref(href) {
  const m = href.match(/^https?:\/\/([^/?#]+)/i);
  return m?.[1]?.toLowerCase().replace(/^www\./, '') ?? null;
}

function buildResult(href) {
  const absolute = normalizeHttps(href.trim());
  try {
    const parsed = new URL(absolute);
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('.')) return null;
    parsed.protocol = 'https:';
    return { url: parsed.toString(), host: host.replace(/^www\./, '') };
  } catch {
    const host = hostFromHref(absolute);
    if (!host?.includes('.')) return null;
    return { url: absolute.replace(/^http:\/\//i, 'https://'), host };
  }
}

function parseProductUrl(raw) {
  const trimmed = stripNoise(raw);
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    const d = buildResult(trimmed);
    if (d) return d;
  }
  const embedded = trimmed.match(LOOSE_URL)?.[0];
  if (embedded) {
    const d = buildResult(embedded);
    if (d) return d;
  }
  const bare = trimmed.match(HOST_PATH)?.[0];
  if (bare) {
    const d = buildResult(bare);
    if (d) return d;
  }
  return buildResult(trimmed);
}

const samples = [
  'https://www.teknosa.com/braun-smart-ipl-skin-i-expert-pro-7-pl7253-400000-atimli-yeni-nesil-3-baslikli-kablolu-ipl-lazer-epilasyon-cihazi-p-120213495?shopId=2202',
  '"https://www.teknosa.com/braun-smart-ipl-skin-i-expert-pro-7-pl7253-400000-atimli-yeni-nesil-3-baslikli-kablolu-ipl-lazer-epilasyon-cihazi-p-120213495?shopId=2202"',
  'Link: https://www.teknosa.com/braun-smart-ipl-skin-i-expert-pro-7-pl7253-400000-atimli-yeni-nesil-3-baslikli-kablolu-ipl-lazer-epilasyon-cihazi-p-120213495?shopId=2202',
];

for (const s of samples) {
  const r = parseProductUrl(s);
  console.log(r ? `OK ${r.host} ${r.url.slice(0, 60)}...` : `FAIL ${s.slice(0, 40)}`);
}
