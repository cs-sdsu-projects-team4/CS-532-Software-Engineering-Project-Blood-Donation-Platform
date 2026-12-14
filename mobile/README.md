# Donor mobile app

The React Native implementation targets Android and iOS from shared screens, authentication and API code. Android is the current physical-device test platform; iOS builds and device behavior have not been verified. The USB instructions below are an Android development setup, not a requirement for the deployed mobile app.

This directory contains the Expo/React Native donor app. It supports donor sign-in, secure session storage, session restoration and sign-out, registration, email-verification resend, password-reset email requests, and English/Georgian authentication forms. Donors complete screening before entering the app. Google sign-in has been verified on the Android test device. The donor workspace includes matched/open requests, booking, appointments and cancellation, donation records, profile editing and private foreground location capture. Device testing of populated booking and record flows is still pending; push notifications remain planned. Verification and password-reset links use the existing web pages.

## Local setup

Install a Node.js version supported by the chosen Expo SDK, then run `npm install` from this directory. Copy `.env.example` to `.env` and replace the example address with the development computer's LAN IP address. The API must be running and reachable from the Android phone on port 8090. The phone and computer normally need to be on the same network.

For Google sign-in, install the Android development build with `npm run android`, then start the development server with `npx expo start --dev-client`. Expo Go can display the basic forms but cannot handle this app's Google return scheme. Local Android development allows plain HTTP; production should use HTTPS.

Run `npm run typecheck` to check TypeScript. Never commit real environment values or Firebase credentials.

After changing `.env`, restart Expo with `npx expo start --clear`. Use the shared backend address supplied by the backend team, ending in `/api`. Registration requires the backend email-delivery configuration to be working. No demo credentials are bundled.

Run `npm run test:api` for mocked authentication/session checks. These do not replace testing against the shared backend.

## Google login

Google login uses the existing Go `/auth/oauth/google/login` and callback handlers. No Google client secret is bundled in the app. The system browser performs authentication and returns the backend token fragment through `blooddonation:///oauth/callback`. The app validates this return address, checks the account role with `/auth/me`, and stores the session in SecureStore. Google-created users still complete screening.

Use an installed development build (`npm run android`, or `npm run ios` on a Mac with Xcode), not Expo Go. The scheme and native browser dependencies require building/installing the app at least once. iOS authentication return behavior still needs device verification. `npm run test:google` validates callback parsing; `npm run test:api` covers session storage and role handling.

Local USB testing preserves the registered Google callback `http://localhost:8090/api/v1/auth/oauth/google/callback`. A separate instance of the unchanged API runs on laptop port 8091 with `APP_BASE_URL=blooddonation://`, the same database and JWT settings, and the same Google callback configuration. Forward phone port 8090 to laptop port 8091 with `adb reverse tcp:8090 tcp:8091`. `EXPO_PUBLIC_GOOGLE_LOGIN_URL` is `http://localhost:8090/api/v1/auth/oauth/google/login`; the regular API URL can continue pointing at the laptop's LAN address. The separate API instance keeps desktop web OAuth redirects unchanged. Its Compose override is local workspace configuration outside this repository.

For USB-only testing, also run `adb reverse tcp:8081 tcp:8081`, then start Metro with `EXPO_PUBLIC_API_BASE_URL=http://localhost:8090/api npx expo start --dev-client --localhost`. This avoids depending on the computer's current Wi-Fi address. Repeat both port-forwarding commands after reconnecting the phone.

This USB setup is for development. Production requires a phone-reachable HTTPS callback registered in Google Cloud and an API deployment configured to return to the app scheme. Google sign-in completed on the Android test device using this USB setup. Other deployment configurations and iOS still need end-to-end verification.

## Donor workspace

The shared React Native screens use the existing donor REST endpoints. Requests, appointments and records use pages of 10; booking availability uses the existing slots/recurring/anytime response. Booking is the acceptance action. UI hints disable additional booking for an active appointment or the project’s 56-day waiting period; the server validates eligibility and clinic hours. Date/time selection uses the native Android/iOS picker and sends RFC3339 timestamps. Clinic map links show only clinic coordinates. Donor coordinates are sent privately to the location endpoint and are never rendered.

Run `npm run test:donor` for booking bounds, waiting-period boundaries, request routing and active-appointment pagination checks. These checks use simulated responses and do not replace testing bookings against real clinic requests. iOS runtime behavior, populated appointment/record screens and real push delivery have not been verified.

## Staff and administrator accounts

Clinic employees and clinic admins can sign in to manage their clinic’s requests, appointments, availability and records. Clinic admins can approve requests. System admins can manage clinics and staff and view the activity log. Role permissions are enforced by the API. Clinic coordinates can be entered on the clinic form; map-based coordinate selection is not yet available in the mobile client.

## iOS development

The screens, secure storage, location permission and native date/time picker are shared across Android and iOS. For an iOS build, use a Mac with Xcode and an appropriately configured Apple development team and bundle identifier, then run `npm install` and `npm run ios`. Use a phone-accessible HTTPS API URL. The USB localhost forwarding setup described above is Android-specific; it does not connect an iPhone to the local API. iOS builds, safe-area layout, permissions, account flows and Google browser return must be verified on an iPhone or simulator before release. Hosted Google login needs a backend callback configuration that returns to the mobile scheme; coordinate that separately.

### Xcode 27 compatibility (experimental)

The SDK 53 native template predates the iOS 27 scene lifecycle. The local Expo config plugin `plugins/withXcode27.cjs` regenerates a scene-enabled Swift app delegate, raises older pod deployment targets to iOS 15.1, and applies an Xcode 27 workaround to the generated fmt pod. This is an experimental compatibility bridge, not an Expo SDK upgrade. It replaces the generated AppDelegate template; review it if adding other native plugins. Cold-start links, Google OAuth, release builds, and background behavior require further testing. Prefer a supported Expo upgrade with the team when practical.

On a Mac with Xcode, CocoaPods, Node and dependencies installed, run `npx expo prebuild --platform ios`, then build the `BloodDonation` scheme for an iOS simulator in Xcode or with `xcodebuild`. On Xcode 27, older Expo CLI versions may report that Simulator is missing because Apple replaced it with Device Hub; select the simulator in Xcode and build the generated workspace directly. A simulator `.app` cannot be installed on a physical iPhone: device distribution requires a signed iOS archive and suitable Apple developer credentials. Android APK builds require the Android SDK and compatible JDK; release APKs need the team's signing key. Never commit `.env`, signing keys, credentials, generated Pods or build artifacts.
