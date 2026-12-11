# Donor Android app

This directory contains the initial Expo/React Native app foundation. It currently supports donor sign-in, secure session storage, session restoration and sign-out. Registration, email-verification resend, password-reset email requests, and English/Georgian authentication forms are implemented. Screening, donor features and notifications are still to be implemented. Verification and password-reset links use the existing web pages; native link handling is not implemented.

## Local setup

Install a Node.js version supported by the chosen Expo SDK, then run `npm install` from this directory. Copy `.env.example` to `.env` and replace the example address with the development computer's LAN IP address. The API must be running and reachable from the Android phone on port 8090. The phone and computer normally need to be on the same network.

Start the development server with `npm start`, then open the project on the phone with a compatible Expo Go installation. For native features such as Firebase messaging, a custom development build will be necessary. Plain HTTP access for local development may require additional Android development-build configuration; production should use HTTPS.

Run `npm run typecheck` to check TypeScript. Never commit real environment values or Firebase credentials.

After changing `.env`, restart Expo with `npx expo start --clear`. Use the shared backend address supplied by the backend team, ending in `/api`. Registration requires the backend email-delivery configuration to be working. No demo credentials are bundled.

Run `npm run test:api` for mocked authentication/session checks. These do not replace testing against the shared backend.
