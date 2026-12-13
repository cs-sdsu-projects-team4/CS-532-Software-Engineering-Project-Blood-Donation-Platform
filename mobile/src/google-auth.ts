import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { base, loginWithTokens, type User } from './api';
import { mobileAppBaseURL, parseGoogleCallback } from './google-callback';

export async function signInWithGoogle(): Promise<User | null> {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    throw new Error('Google sign-in needs the installed Blood Donation development app. Please open that app instead of Expo Go.');
  }
  const loginURL = process.env.EXPO_PUBLIC_GOOGLE_LOGIN_URL;
  if (!base || !loginURL) {
    throw new Error('Google sign-in is not configured for this mobile build yet.');
  }
  // Use the system browser. Google does not allow authentication in an embedded WebView.
  const result = await WebBrowser.openAuthSessionAsync(loginURL, mobileAppBaseURL + '/');
  if (result.type !== 'success') return null;
  return loginWithTokens(parseGoogleCallback(result.url));
}
