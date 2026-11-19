import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  extractProductPreviewFromHtml,
  type ExtractedProductPreview,
} from '@ppa/shared';

const EXTRACT_JS = `
(function() {
  function send() {
    try {
      var html = document.documentElement ? document.documentElement.outerHTML : '';
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          ok: true,
          finalUrl: location.href,
          title: document.title || '',
          html: html
        }));
      }
    } catch (e) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          ok: false,
          error: String(e)
        }));
      }
    }
  }
  if (document.readyState === 'complete') {
    setTimeout(send, 900);
  } else {
    window.addEventListener('load', function() { setTimeout(send, 900); });
    setTimeout(send, 2500);
  }
  true;
})();
`;

interface Props {
  url: string;
  onResult: (preview: ExtractedProductPreview | null) => void;
}

/**
 * Off-screen WebView scraper. Android often skips loading 1×1 / opacity-0 WebViews,
 * so we keep a real viewport parked far off-screen.
 */
export function ProductPageScraper({ url, onResult }: Props): React.JSX.Element {
  const webRef = useRef<WebView>(null);
  const done = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const injectRetryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const finish = useCallback((preview: ExtractedProductPreview | null) => {
    if (done.current) return;
    done.current = true;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (injectRetryRef.current) clearTimeout(injectRetryRef.current);
    onResultRef.current(preview);
  }, []);

  useEffect(() => {
    done.current = false;
    timeoutRef.current = setTimeout(() => {
      console.warn('[ProductPageScraper] timeout', url);
      finish(null);
    }, 12_000);
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (injectRetryRef.current) clearTimeout(injectRetryRef.current);
    };
  }, [url, finish]);

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as {
        ok?: boolean;
        html?: string;
        finalUrl?: string;
        title?: string;
      };
      if (!payload.ok || !payload.html) {
        finish(null);
        return;
      }
      const preview = extractProductPreviewFromHtml(
        payload.html,
        payload.finalUrl || url,
      );
      if (!preview.title && payload.title) {
        preview.title = payload.title.split('|')[0]?.trim();
      }
      if (!preview.price && !preview.title) {
        finish(null);
        return;
      }
      finish(preview);
    } catch (e) {
      console.warn('[ProductPageScraper] message parse failed', e);
      finish(null);
    }
  };

  const inject = () => {
    try {
      webRef.current?.injectJavaScript(EXTRACT_JS);
    } catch (e) {
      console.warn('[ProductPageScraper] inject failed', e);
    }
  };

  return (
    <View style={styles.host} pointerEvents="none" collapsable={false}>
      <WebView
        ref={webRef}
        source={{ uri: url }}
        style={styles.webview}
        onLoadEnd={() => {
          inject();
          injectRetryRef.current = setTimeout(inject, 2000);
        }}
        onError={() => finish(null)}
        onHttpError={() => finish(null)}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        thirdPartyCookiesEnabled
        sharedCookiesEnabled
        setSupportMultipleWindows={false}
        originWhitelist={['*']}
        cacheEnabled={false}
        userAgent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: -4000,
    top: 0,
    width: 390,
    height: 700,
    opacity: 0.01,
    overflow: 'hidden',
  },
  webview: {
    width: 390,
    height: 700,
    backgroundColor: 'transparent',
  },
});
