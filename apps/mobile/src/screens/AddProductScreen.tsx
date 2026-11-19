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
import { useAddProductMutation } from '../hooks/useWatchlist';
import { usePrefsStore } from '../store/prefsStore';
import type { RootStackParamList } from '../app/navigation.types';
import { radii } from '../theme/tokens';
import { SheetScaffold } from '../components/SheetScaffold';
import { AppDialog } from '../components/AppDialog';
import { ProductPageScraper } from '../components/ProductPageScraper';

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
  const [scrapeUrl, setScrapeUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<{ title: string; message: string } | null>(
    null,
  );
  const add = useAddProductMutation();
  const defaultInterval = usePrefsStore((s) => s.defaultInterval);
  const previewSeq = useRef(0);
  const titleEdited = useRef(false);
  const priceEdited = useRef(false);
  const fetchPreviewRef = useRef<ExtractedProductPreview | null>(null);

  const applyPreview = useCallback((preview: ExtractedProductPreview | null) => {
    if (!preview) return;
    if (preview.price?.amount) {
      setDetectedPrice(preview.price.amount);
      if (!priceEdited.current) {
        setManualPrice(formatPriceInput(preview.price.amount));
      }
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
  }, []);

  const endPreviewing = useCallback((seq: number) => {
    if (seq !== previewSeq.current) return;
    setScrapeUrl(null);
    setPreviewing(false);
  }, []);

  useEffect(() => {
    const parsed = parseProductUrl(url);
    if (!parsed) {
      setDetectedPrice(null);
      setDetectedTitle(null);
      setPreviewMeta({});
      setScrapeUrl(null);
      setPreviewing(false);
      if (!titleEdited.current) setManualTitle('');
      if (!priceEdited.current) setManualPrice('');
      return;
    }

    const slugTitle = titleFromProductUrl(parsed.url);
    if (!titleEdited.current && slugTitle) {
      setDetectedTitle(slugTitle);
      setManualTitle(slugTitle);
    }

    const seq = ++previewSeq.current;
    fetchPreviewRef.current = null;
    setScrapeUrl(null);
    setPreviewing(true);
    if (!priceEdited.current) {
      setDetectedPrice(null);
      setManualPrice('');
    }

    // Never leave the UI stuck on "okunuyor"
    const hardStop = setTimeout(() => {
      console.warn('[AddProduct] preview hard-stop');
      endPreviewing(seq);
    }, 14_000);

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const preview = await fetchProductPreview(parsed.url);
          if (seq !== previewSeq.current) return;
          fetchPreviewRef.current = preview;
          applyPreview(preview);

          if (!preview?.price?.amount) {
            setScrapeUrl(parsed.url);
            return;
          }
          endPreviewing(seq);
        } catch (e) {
          console.warn('[AddProduct] preview failed', e);
          if (seq === previewSeq.current) {
            applyPreview({ title: slugTitle });
            setScrapeUrl(parsed.url);
          }
        }
      })();
    }, 300);

    return () => {
      clearTimeout(timer);
      clearTimeout(hardStop);
    };
  }, [url, applyPreview, endPreviewing]);

  const onScraperResult = useCallback(
    (webviewPreview: ExtractedProductPreview | null) => {
      const seq = previewSeq.current;
      const parsed = parseProductUrl(url);
      const merged = mergePreview(
        webviewPreview,
        fetchPreviewRef.current,
        parsed?.url,
      );
      applyPreview(merged);
      endPreviewing(seq);
    },
    [url, applyPreview, endPreviewing],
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
            navigation.replace('ProductDetail', { productId: product.id });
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
            titleEdited.current = false;
            priceEdited.current = false;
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
              paddingVertical: 28,
              paddingHorizontal: 20,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: theme.space.lg,
              gap: 14,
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
            <Text
              style={{
                color: theme.colors.textMuted,
                textAlign: 'center',
                ...theme.typography.meta,
              }}
            >
              Sayfa açılıyor, ad ve fiyat çıkarılıyor
            </Text>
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

      {scrapeUrl ? (
        <ProductPageScraper url={scrapeUrl} onResult={onScraperResult} />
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
    </>
  );
}
