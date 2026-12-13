import React, { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { request } from './api';
import type { ThemeColors } from './theme';
import en from './locales/en.json';
import ka from './locales/ka.json';

export function LocationNotice({ userId, colors, language, onUpdated }: { userId: number; colors: ThemeColors; language: 'en' | 'ka'; onUpdated: () => void }) {
  const [notice, setNotice] = useState<'denied' | 'failed' | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [settingsError, setSettingsError] = useState(false);
  const t = (language === 'ka' ? ka : en).location;
  useEffect(() => {
    let active = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    setNotice(null);
    (async () => {
      try {
        const Location = await import('expo-location');
        let permission = await Location.getForegroundPermissionsAsync();
        if (permission.status === 'undetermined') permission = await Location.requestForegroundPermissionsAsync();
        if (!active) return;
        if (!permission.granted) { setNotice('denied'); return; }
        const position = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('Location timeout')), 15000); }),
        ]);
        if (!active) return;
        // Coordinates go only to the API; never render, log or store them in UI state.
        await request('/donor/location', { method: 'PUT', body: { latitude: position.coords.latitude, longitude: position.coords.longitude } });
        if (active) onUpdated();
      } catch { if (active) setNotice('failed'); }
      finally { if (timeout) clearTimeout(timeout); }
    })();
    return () => { active = false; if (timeout) clearTimeout(timeout); };
  }, [userId, attempt]);
  if (!notice || dismissed) return null;
  const action = (label: string, onPress: () => void) => <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}><Text style={{ color: colors.primary }}>{label}</Text></Pressable>;
  return <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, gap: 8 }}>
    <Text style={{ color: colors.foreground }}>{notice === 'denied' ? t.denied : t.failed}</Text>
    {settingsError && <Text accessibilityRole="alert" style={{ color: colors.destructive }}>{t.settingsError}</Text>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {notice === 'denied' ? action(t.settings, () => { Linking.openSettings().catch(() => setSettingsError(true)); }) : action(t.retry, () => setAttempt(v => v + 1))}
      {action(t.dismiss, () => setDismissed(true))}
    </View>
  </View>;
}
