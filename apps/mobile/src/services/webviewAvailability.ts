let cached: boolean | null = null;

/** True when react-native-webview native module is linked in this binary. */
export function isWebViewAvailable(): boolean {
  if (cached != null) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-webview');
    cached = Boolean(mod?.WebView);
  } catch {
    cached = false;
  }
  return cached;
}
