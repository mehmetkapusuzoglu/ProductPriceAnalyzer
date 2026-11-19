# iOS native setup

Xcode project: `ProductPriceAnalyzer.xcodeproj` (RN CLI 0.76.5).

## Pods

```bash
cd apps/mobile/ios
bundle install   # optional, uses ../Gemfile
bundle exec pod install
# or: pod install
```

## Push checklist

1. Add `GoogleService-Info.plist` to the app target (see `../GoogleService-Info.plist.example`).
2. Signing & Capabilities → **Push Notifications**.
3. Background Modes → **Remote notifications** only. Do **not** enable Background Fetch for price polling.
4. Upload APNs Auth Key (.p8) to Firebase Cloud Messaging.
5. `@react-native-firebase/messaging` + `@notifee/react-native` autolink via CocoaPods.

## Run

```bash
pnpm --filter @ppa/mobile ios
```
