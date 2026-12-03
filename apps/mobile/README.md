# AuraCare Mobile — Flutter

The Android-first client for AuraCare. Talks to the same REST API as the website and admin
panel, so identity, content and moderation state are shared.

**You deserve to be heard.**

## Stack

| Layer | Choice |
|---|---|
| Framework | Flutter 3.50 · Dart 3.14 |
| UI | Material 3 via `material_ui`, themed with AuraCare tokens |
| State | Riverpod 3 (server-state caching, invalidation, session state) |
| HTTP | `http` with typed models per endpoint |
| Tokens | `flutter_secure_storage` → Android Keystore / iOS Keychain |
| Fonts | Fraunces (display) + Manrope (interface), bundled |

## Structure

```
lib/
├── main.dart                     # ProviderScope bootstrap
├── app.dart                      # MaterialApp + session gate
├── core/
│   ├── api.dart                  # HTTP client, token store, typed models
│   ├── providers.dart            # Riverpod providers per resource
│   ├── theme.dart                # Design tokens and ThemeData
│   ├── support_mode.dart         # Support/report enums + safety copy
│   └── auth_constants.dart
├── widgets/aura_widgets.dart     # Shared cards, buttons, fields, states
└── features/
    ├── auth/                     # Welcome, login, register, forgot password
    ├── shell/                    # Bottom navigation
    ├── home/                     # Dashboard + notifications
    ├── circles/                  # Community browser and join/leave
    ├── feed/                     # Full feed
    ├── compose/                  # Create post with Support Mode
    ├── post/                     # Post detail, replies, report, block
    ├── wellbeing/                # AuraCheck
    ├── journal/                  # Private encrypted journal
    └── profile/                  # Profile, points, membership, safety
```

## Running

```bash
flutter pub get
flutter run                    # emulator reaches the host at 10.0.2.2 automatically
```

Physical device — pass your machine's LAN address:

```bash
flutter run --dart-define=API_URL="http://192.168.1.20:4000"
```

## Verifying

```bash
flutter analyze    # expect: No issues found!
flutter test       # 30 tests (widgets, API contracts, live checks)
```

The live suite in `test/live_api_test.dart` runs against a real API and skips automatically when
one is not reachable:

```bash
flutter test --dart-define=API_URL=http://localhost:4000
```

## Building

```bash
flutter build apk --release --dart-define=API_URL="https://api.auracare.app"
# → build/app/outputs/flutter-apk/app-release.apk

flutter build appbundle --release --dart-define=API_URL="https://api.auracare.app"
# → Play Store bundle
```

Release builds set `usesCleartextTraffic="false"`, so they only accept HTTPS. Debug builds allow
cleartext so they can reach a local API.

Signing: the generated Gradle config signs with the debug key. Replace it with your own upload
keystore before distributing — see `docs/DEPLOYMENT.md`.

## Safety notes encoded in this client

- **Support Mode is mandatory.** The compose screen cannot publish without a choice, and the API
  rejects it too. Every post shows the author's preference plus guidance for replies.
- **Age isolation is server-enforced.** The client never receives communities outside the member's
  age band, so there is nothing unsafe to reveal in the UI.
- **Journals are private.** Copy states plainly that moderators and administrators cannot read
  them; the encryption happens server-side.
- **Report and block are always available** on any post, on every plan.
- **Demonstration specialists are badged "Demo"** and cannot be booked.
- **No invented prices.** The membership label comes from the API ("Pricing to be announced").
- **Emergency disclaimer** appears on the home and profile screens.
