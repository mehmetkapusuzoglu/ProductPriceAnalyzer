# Product Price Analyzer (Fiyat Takip)

Türkiye e-ticaret fiyat takibi: **bare React Native CLI (TypeScript)** istemci + **NestJS + BullMQ** sunucu. Fiyat kazıma sunucuda; mobilde yalnızca push + ön plan yenileme.

## Monorepo

```
PruductPriceAnalyzer/
├─ apps/mobile     # Bare RN CLI — Expo YOK
├─ apps/api        # NestJS REST + workers
└─ packages/shared # SourceId, DTO, mock data
```

Paket yöneticisi: **pnpm** workspaces.

```bash
pnpm install
pnpm --filter @ppa/shared build
pnpm --filter @ppa/api start:dev
pnpm --filter @ppa/mobile start
```

API varsayılan: `http://localhost:3000/api`  
Android emülatör: `http://10.0.2.2:3000/api` (MMKV `api.baseUrl` veya `apiClient.ts`).

Redis yoksa workers **in-memory** kuyruk stub’u kullanır. Gerçek BullMQ için:

```bash
# apps/api
REDIS_URL=redis://127.0.0.1:6379
```

PostgreSQL yerine şu an `MemoryStore` (yapı gerçek modüllere hazır).

## Expo yasağı kontrol listesi

- [ ] `package.json` içinde `expo`, `expo-*`, `expo-router`, `eas-cli` **yok**
- [ ] `app.json` / `app.config.*` Expo şeması **yok**
- [ ] Giriş noktası `index.js` → `AppRegistry` (Expo Root **yok**)
- [ ] Native klasörler `android/` + `ios/` (managed workflow **yok**)

## Native kurulum (kritik)

`apps/mobile/android` ve `apps/mobile/ios` React Native CLI **0.76.5** ile üretildi (`com.productpriceanalyzer` / `ProductPriceAnalyzer`).

```bash
cd apps/mobile/ios && bundle exec pod install
```

### Android

1. Firebase → `google-services.json` → `android/app/`
2. Google Services Gradle plugin
3. Notifee kanalı: `price-alerts` (JS’de oluşturulur)
4. Detay: `apps/mobile/android/README.md`

**Android Studio / Gradle:** pnpm bağımlılıkları repo köküne hoist eder. `pnpm install` sonrası `postinstall` script’i `@react-native/gradle-plugin` için junction oluşturur; `settings.gradle` ise Android Studio’nun `Missing ExternalProject for :` hatasını önlemek için **gerçek (canonical) path** kullanır.

```bash
pnpm install
# veya
node apps/mobile/scripts/link-android-native-deps.mjs
```

Sonra Android Studio’da yalnızca `apps/mobile/android` klasörünü açın ve **File → Sync Project with Gradle Files**.

### iOS

1. `GoogleService-Info.plist` Xcode target’a
2. Push Notifications capability
3. Background Modes: **Remote notifications** only (Background Fetch açmayın)
4. APNs key → Firebase
5. `pod install`
6. Detay: `apps/mobile/ios/README.md`

### Linking allowlist

Yalnızca HTTPS hostlar: `trendyol.com`, `hepsiburada.com`, `amazon.com.tr`, `n11.com` (+ kısa link hostları shared pakette).

## Mimari özeti

| Katman | Teknoloji |
|---|---|
| Navigation | `@react-navigation/native` + native-stack + bottom-tabs |
| State | Zustand (tema/prefs/filtre) + TanStack Query (sunucu) |
| Storage | `react-native-mmkv` |
| Charts | `@shopify/react-native-skia` (`IntradayPriceChart`) |
| Push | `@react-native-firebase/messaging` + `@notifee/react-native` |
| Adapters | Trendyol (full stub), HB / Amazon TR / N11 stubs |
| Workers | BullMQ scrape + morning digest (Redis veya memory) |

## API uçları

- `POST /api/auth/device`
- `GET/POST/DELETE /api/watchlist`
- `GET /api/products/:id`
- `PATCH /api/products/:id/target|interval`
- `GET /api/prices/:productId`
- `GET/PATCH /api/notifications/prefs`
- `GET /api/health`
