# Android native setup

Native project generated via React Native CLI `0.76.5` and renamed to `com.productpriceanalyzer`.

## Firebase / FCM

1. Copy `google-services.json` into `android/app/` (see `../google-services.json.example`).
2. Root `build.gradle` already includes `com.google.gms:google-services:4.4.2`.
3. App `build.gradle` applies `com.google.gms.google-services`. A placeholder `google-services.json` may be present for local wiring — replace with your Firebase project file before release.
4. Notifee channel `price-alerts` is created in JS (`src/features/notifications/messaging.ts`).
5. `minSdkVersion` is 24.

## Run

```bash
pnpm --filter @ppa/mobile android
```

Prefer FCM **data + notification** payloads so Notifee can render under Doze.
