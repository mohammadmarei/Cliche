# Cliché mobile app

Expo (SDK 58) app for the Cliché store. It uses the same Firebase project and the same Firestore data as the website. Orders, order tracking and AI design go through the website's API (`EXPO_PUBLIC_API_URL`).

## Run in development

```bash
npm install
npx expo start            # then press "a" for an Android emulator, or scan the QR code with Expo Go
```

`mobile/.env` holds the public `EXPO_PUBLIC_*` settings (Firebase web config, admin emails, API URL).

## Build an installable APK (Windows)

The project path contains non-ASCII characters, which break the native build on Windows. A drive alias (`subst`) is not enough, because autolinking resolves the real path. Build from a copy at a plain ASCII path instead. The copy needs `mobile/` plus the two shared folders it imports:

```powershell
$src = "<path to>\Cliche"; $dst = "C:\cliche-build"
robocopy "$src\mobile"   "$dst\mobile"   /MIR /XD "$src\mobile\android" "$src\mobile\.expo" "$dst\mobile\android"
robocopy "$src\src\lib" "$dst\src\lib" /MIR
robocopy "$src\messages" "$dst\messages" /MIR
cd $dst\mobile
npx expo prebuild --platform android --clean   # creates android/ (ignored by git)
cd android
.\gradlew.bat assembleRelease "-PreactNativeArchitectures=arm64-v8a,x86_64"
```

Exclude `android` by full path only: `/XD android` would also skip the `android` folders inside `node_modules`.

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`. It is signed with the debug key, which is fine for demos and side-loading but not for the Play Store.

## Where things are

| Path | What |
| --- | --- |
| `src/app/` | Screens (expo-router): tabs, product, checkout, tracking, recycling, second-hand, studio (`design.tsx`), games (`play/`), admin (`admin/`), notifications |
| `src/lib/` | Auth, cart, catalogue, Firestore helpers, admin operations, notifications |
| `src/ui/` | UI kit, garment mockups, design editor, Arabic SVG text reshaping |
| `src/i18n/` | App strings in 6 languages; `web.ts` reuses the website's `messages/*.json` |
| `../src/lib/` | Shared with the website (`@shared/*`): loyalty rules, types, design art |

## Notifications

The app listens to Firestore while it runs. Each new document or status change becomes an entry in the in-app inbox (the bell icon) and a local device alert. Customers get updates on their orders, pickups and giveaways. The admin gets new orders, pickup requests and giveaways waiting for review. No push server is involved, so alerts arrive while the app is open or recently in the background, but not after Android has closed it.
