# Build From Source

For developers and contributors. End users should follow the [setup guide](setup.md) and install a prebuilt APK instead.

---

## Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | 20 or 22 LTS | 25.x works but is not officially supported by RN 0.83 |
| npm | bundled with Node | `pnpm` and `yarn` should also work |
| JDK | 21 (JBR) | Bundled with Android Studio; no separate install needed |
| Android Studio | Ladybug or newer | Includes the Android SDK and platform tools |
| Android SDK | Platform 36, build-tools 36.0.0 | Installed via Studio's SDK Manager |

---

## Clone and install

```sh
git clone https://github.com/franklioxygen/mytube-android.git
cd mytube-android
npm install
```

This pulls the JS dependencies. Android Gradle dependencies are resolved on the first build.

---

## Configure the backend URL for development

For local development, the app defaults to `http://10.0.2.2:5551/api` — the emulator's address for your host's `localhost`. If your MyTube backend runs somewhere else, edit:

```
.env.development    # API_BASE_URL and BACKEND_BASE_URL for dev builds
.env.production     # for release builds
```

Both files are gitignored and optional. `react-native-config` reads them at build time, so rebuild the app after a change. In `.env.production`, leave out `API_BASE_URL` (or the whole file) unless you want the setup screen prefilled with your address.

The user can still override the URL on first launch via the in-app setup screen.

---

## Configure the node binary for Android Studio (macOS only)

> **Skip this if you only build from the command line.** It's specifically for builds triggered from Android Studio's Build / Run buttons.

On macOS, Android Studio launched from the Dock or Finder gets a stripped `PATH` that doesn't include Homebrew (`/opt/homebrew/bin`). Gradle then can't find the `node` and `npx` executables that the React Native gradle plugin invokes for codegen and bundling, and the build fails with `Cannot run program 'node'`.

The repo includes hooks that read a `nodeBinary` Gradle property and pass an absolute path to the RN gradle plugin instead of relying on `PATH`. To enable, add to `~/.gradle/gradle.properties`:

```
nodeBinary=/opt/homebrew/bin/node
```

Adjust the path if your node lives elsewhere (`which node` from your shell will tell you). Without this property the build still works from the command line (where `PATH` is correct) — it only matters for Studio's stripped environment.

Two other follow-ups for the same Studio launch issue:

- After saving the property, kill any stale Gradle daemon Studio may have spawned earlier: `pkill -f GradleDaemon`. Then trigger Build again — Studio will spawn a new daemon that reads the updated property.
- You can also set `launchctl config user path "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"` and reboot, which fixes the underlying PATH issue for all GUI apps. But Studio may still strip its own PATH on launch, so the `nodeBinary` property is the more reliable fix.

---

## Run on an emulator or device

Start an emulator (Android Studio → Device Manager) or plug in a device with USB debugging enabled, then:

```sh
npm run android
```

This launches Metro (the JS bundler) and installs the debug APK on the connected device.

If you have multiple devices, pass `--deviceId` to `react-native run-android`.

---

## Build a release APK

```sh
cd android
./gradlew :app:assembleRelease
```

The APK lands in `android/app/build/outputs/apk/release/`. It contains ARM libraries only (`armeabi-v7a`, `arm64-v8a`), so use a debug build on x86 emulators.

Without a release key, the build prints a warning and signs with the debug key. That key is public, so don't distribute the result.

### Release signing

1. Generate a keystore once and keep it outside the repo. Back it up: if you lose it, users can't update without uninstalling.

   ```sh
   keytool -genkeypair -v -keystore ~/mytube-release.keystore -alias mytube \
     -keyalg RSA -keysize 4096 -validity 10000
   ```

   `keytool` creates a PKCS12 keystore, where the key password is the same as the store password.

2. For local release builds, add these to `~/.gradle/gradle.properties` (or set environment variables with the same names):

   ```
   MYTUBE_RELEASE_STORE_FILE=/absolute/path/to/mytube-release.keystore
   MYTUBE_RELEASE_STORE_PASSWORD=...
   MYTUBE_RELEASE_KEY_ALIAS=mytube
   MYTUBE_RELEASE_KEY_PASSWORD=...
   ```

3. For the **Release APK** workflow, add these repository secrets (GitHub → Settings → Secrets and variables → Actions). The workflow fails if any is missing.

   | Secret | Value |
   |--------|-------|
   | `MYTUBE_RELEASE_KEYSTORE_BASE64` | The keystore file, base64-encoded: `base64 < ~/mytube-release.keystore` |
   | `MYTUBE_RELEASE_STORE_PASSWORD` | Keystore password |
   | `MYTUBE_RELEASE_KEY_ALIAS` | Key alias, `mytube` in the example above |
   | `MYTUBE_RELEASE_KEY_PASSWORD` | Key password |

Android won't install an update signed with a different key. Releases up to 0.0.8 used the debug key, so existing installs must be uninstalled once when the signature changes.

### Tagged release

For a versioned release with automatic tagging:

```sh
./release.sh patch        # bump patch, tag, push
./release.sh 1.2.0        # set explicit version
```

`release.sh` requires a clean working tree on the `main` branch. The pushed tag starts the workflow, which checks that the tag matches the `package.json` version and runs lint, typecheck and tests before building.

---

## Project layout

```
src/
├── app/              # navigation, providers, theme, i18n, shared components
├── core/
│   ├── api/          # HTTP client, endpoints, error/unwrap helpers
│   ├── auth/         # AuthContext, passkey, role storage
│   ├── config/       # runtime config (backend URL storage)
│   ├── repositories/ # query-keyed wrappers over endpoint modules
│   ├── storage/      # MMKV-backed key-value storage
│   └── utils/        # env, duration, layout, polling, etc.
├── features/         # screens by feature (player, home, auth, settings, ...)
├── hooks/            # hooks shared by several screens
└── types/            # shared TypeScript model definitions
android/              # native Android project (Gradle, AGP, Kotlin)
documents/            # docs (you are here)
```

---

## Common scripts

```sh
npm run android       # run debug on connected device/emulator
npm run start         # start Metro by itself
npm run typecheck     # tsc --noEmit
npm run lint          # eslint .
npm test              # jest
npm test -- --coverage  # as in CI; fails below the thresholds in jest.config.js
```

---

## Troubleshooting

See [troubleshooting.md](troubleshooting.md) for known build issues — node-not-found errors, Gradle daemon caching, AGP / Kotlin version pitfalls.
