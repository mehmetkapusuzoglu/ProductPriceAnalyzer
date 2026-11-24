import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  canonicalizeProductUrl,
  parseTurkishMoney,
  titleFromProductUrl,
  tryMoney,
  type ExtractedProductPreview,
} from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { parseProductUrl, describeSupportedSources } from '../services/linking';
import {
  fetchProductPreview,
  mergePreview,
} from '../services/productPreview';
import { isWebViewAvailable } from '../services/webviewAvailability';
import { useAddProductMutation } from '../hooks/useWatchlist';
import { usePrefsStore } from '../store/prefsStore';
import type { RootStackParamList } from '../app/navigation.types';
import { radii } from '../theme/tokens';
import { SheetScaffold } from '../components/SheetScaffold';
import { AppDialog } from '../components/AppDialog';
import { ProductPageScraper } from '../components/ProductPageScraper';
import { SuccessBurst } from '../components/SuccessBurst';
import { hapticLight } from '../utils/haptics';
import type { TrackedProduct } from '@ppa/shared';

type Props = NativeStackScreenProps<RootStackParamList, 'AddProduct'>;

function formatPriceInput(amount: number): string {
  return Number.isInteger(amount)
    ? String(amount)
    : amount.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
}

export function AddProductScreen({ navigation, route }: Props): React.JSX.Element {
  const theme = useTheme();
  const [url, setUrl] = useState(route.params?.url ?? '');
  const [manualPrice, setManualPrice] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [detectedPrice, setDetectedPrice] = useState<number | null>(null);
  const [detectedTitle, setDetectedTitle] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState<{
    imageUrl?: string;
    sellerName?: string;
  }>({});
  const [previewing, setPreviewing] = useState(false);
  const [scrapeJob, setScrapeJob] = useState<{ url: string; seq: number } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [celebrate, setCelebrate] = useState<TrackedProduct | null>(null);
  const add = useAddProductMutation();
  const defaultInterval = usePrefsStore((s) => s.defaultInterval);
  const previewSeq = useRef(0);
  const activeUrlRef = useRef('');
  const titleEdited = useRef(false);
  const priceEdited = useRef(false);
  const fetchPreviewRef = useRef<ExtractedProductPreview | null>(null);
  const previewSettledRef = useRef(false);
  const hardStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetPreviewFields = useCallback((slugTitle?: string) => {
    setDetectedPrice(null);
    setDetectedTitle(slugTitle ?? null);
    setManualPrice('');
    setManualTitle(slugTitle ?? '');
    setPreviewMeta({});
    fetchPreviewRef.current = null;
  }, []);

  const applyPreview = useCallback(
    (preview: ExtractedProductPreview | null, seq: number, forUrl: string) => {
      // Ignore late responses from a previous URL / request.
      if (seq !== previewSeq.current) return;
      if (forUrl !== activeUrlRef.current) return;
      if (!preview) return;

      if (preview.price?.amount) {
        // Always replace auto price for this request (never keep a prior listing's amount).
        setDetectedPrice(preview.price.amount);
        if (!priceEdited.current) {
          setManualPrice(formatPriceInput(preview.price.amount));
        }
      } else if (!priceEdited.current) {
        // New page without price must not keep the previous product's price.
        setDetectedPrice(null);
        setManualPrice('');
      }

      if (preview.title) {
        setDetectedTitle(preview.title);
        if (!titleEdited.current) {
          setManualTitle(preview.title);
        }
      }

      setPreviewMeta({
        imageUrl: preview.imageUrl,
        sellerName: preview.sellerName,
      });
    },
    [],
  );

  const endPreviewing = useCallback((seq: number) => {
    if (seq !== previewSeq.current) return;
    previewSettledRef.current = true;
    if (hardStopRef.current) {
      clearTimeout(hardStopRef.current);
      hardStopRef.current = null;
    }
    setScrapeJob(null);
    setPreviewing(false);
  }, []);

  useEffect(() => {
    const parsed = parseProductUrl(url);
    // Bump generation immediately so in-flight work for the previous URL is ignored.
    const seq = ++previewSeq.current;
    previewSettledRef.current = false;
    titleEdited.current = false;
    priceEdited.current = false;

    if (hardStopRef.current) {
      clearTimeout(hardStopRef.current);
      hardStopRef.current = null;
    }
    setScrapeJob(null);

    if (!parsed) {
      activeUrlRef.current = '';
      resetPreviewFields();
      setPreviewing(false);
      return;
    }

    const productUrl = canonicalizeProductUrl(parsed.url);
    activeUrlRef.current = productUrl;
    // Title from original paste first — canonicalize used to strip the slug.
    const slugTitle =
      titleFromProductUrl(parsed.url) ?? titleFromProductUrl(productUrl);
    resetPreviewFields(slugTitle);
    setPreviewing(true);

    const host = parsed.host;
    const canUseWebView = isWebViewAvailable();
    const isAmazon = host.includes('amazon.');
    const isHepsiburada = host.includes('hepsiburada.com');
    const isTeknosa = host.includes('teknosa.com');
    const isZara = host.includes('zara.com');
    const isMango = host.includes('mango.com');
    const isHm = host.includes('hm.com');
    const needsWebViewFallback =
      isAmazon ||
      isHepsiburada ||
      isTeknosa ||
      isZara ||
      isMango ||
      isHm ||
      host.includes('trendyol.com') ||
      host.includes('n11.com');

    // H&M: native search-services (name+price) in parallel with WebView ofg/search
    // inject on the product URL (no homepage warm-up). Merge whichever fills gaps.
    const webViewFirst =
      canUseWebView &&
      (isAmazon || isHepsiburada || isTeknosa || isZara || isMango || isHm);
    // HB needs homepage warm-up + visible WebView; hard-stop must outlive scrape.
    const hardStopMs = isHepsiburada
      ? 55_000
      : isHm
        ? 36_000
        : isTeknosa || isZara || isMango
          ? 40_000
          : webViewFirst
            ? 32_000
            : needsWebViewFallback
              ? 18_000
              : 12_000;

    hardStopRef.current = setTimeout(() => {
      if (previewSettledRef.current || seq !== previewSeq.current) return;
      console.warn('[AddProduct] preview hard-stop');
      applyPreview(
        mergePreview(fetchPreviewRef.current, { title: slugTitle }, productUrl),
        seq,
        productUrl,
      );
      endPreviewing(seq);
    }, hardStopMs);

    if (webViewFirst) {
      setScrapeJob({ url: productUrl, seq });
    }

    const timer = setTimeout(() => {
      void (async () => {
        try {
          console.warn('[AddProduct] preview fetch start', host, productUrl.slice(0, 96));
          const preview = await fetchProductPreview(productUrl);
          if (seq !== previewSeq.current || activeUrlRef.current !== productUrl) {
            return;
          }
          fetchPreviewRef.current = preview;
          applyPreview(preview, seq, productUrl);
          console.warn('[AddProduct] preview fetch done', {
            title: preview?.title?.slice(0, 48),
            price: preview?.price?.amount,
          });

          if (webViewFirst) {
            // H&M: if native already has name+price, stop waiting on empty Akamai shell.
            if (
              isHm &&
              preview?.title &&
              preview?.price?.amount &&
              preview.price.amount > 0
            ) {
              endPreviewing(seq);
              return;
            }
            // Scraper owns completion; fetch only enriches title/image/price early.
            return;
          }

          const missingPrice = !preview?.price?.amount;
          if (missingPrice && canUseWebView && needsWebViewFallback) {
            setScrapeJob({ url: productUrl, seq });
            return;
          }
          endPreviewing(seq);
        } catch (e) {
          console.warn('[AddProduct] preview failed', e);
          if (seq !== previewSeq.current || activeUrlRef.current !== productUrl) {
            return;
          }
          applyPreview({ title: slugTitle }, seq, productUrl);
          if (webViewFirst) return;
          if (canUseWebView && needsWebViewFallback) {
            setScrapeJob({ url: productUrl, seq });
          } else {
            endPreviewing(seq);
          }
        }
      })();
    }, webViewFirst ? 0 : 300);

    return () => {
      clearTimeout(timer);
      if (hardStopRef.current) {
        clearTimeout(hardStopRef.current);
        hardStopRef.current = null;
      }
    };
  }, [url, applyPreview, endPreviewing, resetPreviewFields]);

  const onScraperResult = useCallback(
    (webviewPreview: ExtractedProductPreview | null, jobSeq: number, jobUrl: string) => {
      if (jobSeq !== previewSeq.current) return;
      if (jobUrl !== activeUrlRef.current) return;

      // Prefer live page price over fetch (fetch often returns captcha shells).
      const merged = mergePreview(
        webviewPreview,
        fetchPreviewRef.current,
        jobUrl,
      );
      applyPreview(merged, jobSeq, jobUrl);
      endPreviewing(jobSeq);
    },
    [applyPreview, endPreviewing],
  );

  const resolvePriceAmount = (): number | null => {
    if (manualPrice.trim()) {
      return parseTurkishMoney(manualPrice);
    }
    return detectedPrice;
  };

  const resolveTitle = (): string | undefined => {
    const typed = manualTitle.trim();
    if (typed) return typed;
    return detectedTitle ?? undefined;
  };

  const onSubmit = async () => {
    const parsed = parseProductUrl(url);
    if (!parsed) {
      setDialog({
        title: 'Geçersiz link',
        message:
          'Geçerli bir http(s) ürün URL’si girin.\n' + describeSupportedSources(),
      });
      return;
    }

    if (previewing) {
      setDialog({
        title: 'Bekleyin',
        message: 'Ürün bilgileri hâlâ okunuyor. Birkaç saniye sonra tekrar deneyin.',
      });
      return;
    }

    setBusy(true);
    try {
      let title = resolveTitle();
      let priceAmount = resolvePriceAmount();
      let imageUrl = previewMeta.imageUrl;
      let sellerName = previewMeta.sellerName;

      if (priceAmount == null || !title) {
        const preview = await fetchProductPreview(parsed.url);
        if (preview?.price?.amount) {
          priceAmount = priceAmount ?? preview.price.amount;
          setDetectedPrice(preview.price.amount);
          if (!priceEdited.current) {
            setManualPrice(formatPriceInput(preview.price.amount));
          }
        }
        if (preview?.title) {
          title = title ?? preview.title;
          setDetectedTitle(preview.title);
          if (!titleEdited.current) setManualTitle(preview.title);
        }
        imageUrl = imageUrl ?? preview?.imageUrl;
        sellerName = sellerName ?? preview?.sellerName;
      }

      title = title ?? titleFromProductUrl(parsed.url);

      if (!title) {
        setDialog({
          title: 'Ürün adı gerekli',
          message:
            'Ürün adı otomatik okunamadı. Aşağıya ürün adını yazıp tekrar ekleyin.',
        });
        return;
      }

      if (priceAmount == null || priceAmount <= 0) {
        setDialog({
          title: 'Fiyat gerekli',
          message:
            'Sayfadan fiyat otomatik okunamadı. Aşağıya güncel fiyatı TL olarak yazıp tekrar ekleyin. Örn: 21999 veya 21.999',
        });
        return;
      }

      hapticLight();
      add.mutate(
        {
          url: parsed.url,
          checkInterval: defaultInterval,
          initialPrice: tryMoney(priceAmount),
          title,
          imageUrl,
          sellerName,
        },
        {
          onSuccess: (product) => {
            setCelebrate(product);
          },
          onError: (err) => {
            console.warn('[AddProduct] mutate failed', err);
            setDialog({
              title: 'Hata',
              message: 'Ürün eklenemedi. Tekrar deneyin.',
            });
          },
        },
      );
    } finally {
      setBusy(false);
    }
  };

  const pending = busy || add.isPending;

  return (
    <>
      <SheetScaffold title="Ürün ekle" onClose={() => navigation.goBack()}>
        <Text style={{ color: theme.colors.text, ...theme.typography.title, marginBottom: 8 }}>
          Ürün URL’si
        </Text>
        <Text
          style={{
            color: theme.colors.textMuted,
            marginBottom: theme.space.lg,
            ...theme.typography.meta,
          }}
        >
          Linki yapıştırın. Ad ve fiyat otomatik okunmaya çalışılır; okunamazsa manuel girin.
        </Text>
        <TextInput
          value={url}
          onChangeText={(v) => {
            // İki link bitişik yapıştırıldıysa ilkini bırak (amazon…1https://hb…)
            const cut = v.search(/https?:\/\//i);
            if (cut >= 0) {
              const rest = v.slice(cut + 8);
              const second = rest.search(/https?:\/\//i);
              if (second >= 0) {
                setUrl(v.slice(0, cut + 8 + second).trim());
                return;
              }
            }
            setUrl(v);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          textContentType="URL"
          keyboardType="url"
          multiline
          placeholder="https://www.hepsiburada.com/…"
          placeholderTextColor={theme.colors.textMuted}
          style={{
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
            borderRadius: radii.md,
            padding: 14,
            color: theme.colors.text,
            marginBottom: theme.space.md,
            minHeight: 88,
            textAlignVertical: 'top',
          }}
        />

        {previewing ? (
          <View
            style={{
              backgroundColor: theme.colors.surface2,
              borderColor: theme.colors.border,
              borderWidth: 1,
              borderRadius: radii.lg,
              paddingVertical: 20,
              paddingHorizontal: 16,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: theme.space.lg,
              gap: 12,
            }}
          >
            <ActivityIndicator size="large" color={theme.colors.drop} />
            <Text
              style={{
                color: theme.colors.text,
                fontWeight: '700',
                fontSize: 16,
                textAlign: 'center',
              }}
            >
              Ürün bilgileri okunuyor…
            </Text>
            {manualTitle ? (
              <Text
                style={{
                  color: theme.colors.text,
                  textAlign: 'center',
                  ...theme.typography.body,
                }}
                numberOfLines={3}
              >
                {manualTitle}
              </Text>
            ) : null}
            <Text
              style={{
                color: theme.colors.textMuted,
                textAlign: 'center',
                ...theme.typography.meta,
              }}
            >
              {scrapeJob?.url.includes('hepsiburada.com')
                ? 'Hepsiburada sayfası açılıyor (çerez / bot duvarı geçilebilir)'
                : scrapeJob?.url.includes('teknosa.com')
                  ? 'Teknosa sayfası açılıyor (Cloudflare / çerez)'
                  : scrapeJob?.url.includes('zara.com')
                    ? 'Zara sayfası açılıyor (çerez / bot duvarı)'
                    : scrapeJob?.url.includes('mango.com')
                      ? 'Mango sayfası açılıyor (çerez / fiyat API)'
                      : /hm\.com/i.test(scrapeJob?.url ?? url)
                        ? 'H&M adı + fiyatı API’den okunuyor…'
                        : 'Sayfa açılıyor, fiyat çıkarılıyor'}
            </Text>
            {scrapeJob &&
            (/hepsiburada\.com|teknosa\.com|zara\.com|mango\.com|hm\.com/i.test(
              scrapeJob.url,
            )) ? (
              <View style={{ width: '100%', marginTop: 4 }}>
                <ProductPageScraper
                  key={`vis-${scrapeJob.seq}:${scrapeJob.url}`}
                  url={scrapeJob.url}
                  requestSeq={scrapeJob.seq}
                  timeoutMs={
                    /hepsiburada\.com|hm\.com/i.test(scrapeJob.url)
                      ? 48_000
                      : 36_000
                  }
                  visible
                  onResult={onScraperResult}
                />
              </View>
            ) : null}
          </View>
        ) : (
          <>
            <Text
              style={{
                color: theme.colors.textMuted,
                marginBottom: 6,
                ...theme.typography.meta,
              }}
            >
              Ürün adı
              {detectedTitle ? ' · otomatik' : ''}
            </Text>
            <TextInput
              value={manualTitle}
              onChangeText={(v) => {
                titleEdited.current = true;
                setManualTitle(v);
              }}
              placeholder="örn. Apple iPhone 16 128 GB"
              placeholderTextColor={theme.colors.textMuted}
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
                borderRadius: radii.md,
                padding: 14,
                color: theme.colors.text,
                marginBottom: theme.space.md,
                ...theme.typography.body,
              }}
            />

            <Text
              style={{
                color: theme.colors.textMuted,
                marginBottom: 6,
                ...theme.typography.meta,
              }}
            >
              Fiyat (TL)
              {detectedPrice != null
                ? ` · bulunan: ${detectedPrice.toLocaleString('tr-TR')}`
                : ' · otomatik okunamadıysa yazın'}
            </Text>
            <TextInput
              value={manualPrice}
              onChangeText={(v) => {
                priceEdited.current = true;
                setManualPrice(v);
              }}
              keyboardType="decimal-pad"
              placeholder={
                detectedPrice != null ? String(detectedPrice) : 'örn. 21999'
              }
              placeholderTextColor={theme.colors.textMuted}
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
                borderRadius: radii.md,
                padding: 14,
                color: theme.colors.text,
                marginBottom: theme.space.lg,
                ...theme.typography.price,
                fontSize: 22,
              }}
            />
          </>
        )}

        <Pressable
          onPress={() => void onSubmit()}
          disabled={pending || previewing}
          style={{
            backgroundColor: theme.colors.drop,
            padding: 14,
            borderRadius: radii.md,
            alignItems: 'center',
            opacity: pending || previewing ? 0.6 : 1,
            marginBottom: theme.space.xl,
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          {pending || previewing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : null}
          <Text style={{ color: '#fff', fontWeight: '700' }}>
            {pending ? 'Ekleniyor…' : previewing ? 'Okunuyor…' : 'Takibe ekle'}
          </Text>
        </Pressable>
      </SheetScaffold>

      {scrapeJob &&
      !/hepsiburada\.com|teknosa\.com|zara\.com|mango\.com|hm\.com/i.test(
        scrapeJob.url,
      ) ? (
        <ProductPageScraper
          key={`${scrapeJob.seq}:${scrapeJob.url}`}
          url={scrapeJob.url}
          requestSeq={scrapeJob.seq}
          timeoutMs={/amazon\./i.test(scrapeJob.url) ? 26_000 : 12_000}
          onResult={onScraperResult}
        />
      ) : null}

      <AppDialog
        visible={dialog != null}
        title={dialog?.title ?? ''}
        message={dialog?.message ?? ''}
        onRequestClose={() => setDialog(null)}
        actions={[
          {
            label: 'Tamam',
            variant: 'primary',
            onPress: () => setDialog(null),
          },
        ]}
      />

      <SuccessBurst
        visible={celebrate != null}
        title="Takibe alındı"
        message={
          celebrate
            ? `“${celebrate.title}” listene eklendi. Hedef koydukça seni uyarırız.`
            : ''
        }
        onDone={() => {
          const id = celebrate?.id;
          setCelebrate(null);
          if (id) navigation.replace('ProductDetail', { productId: id });
        }}
      />
    </>
  );
}
