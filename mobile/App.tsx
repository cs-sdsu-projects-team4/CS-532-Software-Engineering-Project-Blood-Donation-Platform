import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { themes, radii } from './src/theme';
import { Button } from './src/ui';
import { AuthScreen } from './src/AuthScreen';
import { StatusBar } from 'expo-status-bar';
import { clearSession, currentUser, login, restoreTokens, setSessionExpiredHandler, type User } from './src/api';

export default function App() {
  const systemDark = useColorScheme() === 'dark';
  const [overrideDark, setOverrideDark] = useState<boolean | null>(null);
  const dark = overrideDark ?? systemDark;
  const [language, setLanguage] = useState<'en' | 'ka'>('en');
  const colors = dark ? themes.dark : themes.light;
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setSessionExpiredHandler(() => { if (active) setUser(null); });
    (async () => {
      try {
        if (await restoreTokens()) {
          const me = await currentUser();
          if (me.role === 'donor') { if (active) setUser(me); }
          else await clearSession();
        }
      } catch (e) {
        if (active) Alert.alert('Could not restore session', e instanceof Error ? e.message : 'Please check your connection.');
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);
  async function signOut() { await clearSession(); setUser(null); }
  return <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <View style={styles.toolbar}>
      <Pressable accessibilityRole="button" onPress={() => setOverrideDark(!dark)} style={styles.themeButton}>
        <Text style={{ color: colors.foreground }}>{dark ? 'Light theme' : 'Dark theme'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Change language" onPress={() => setLanguage(language === 'en' ? 'ka' : 'en')} style={styles.themeButton}><Text style={{ color: colors.foreground }}>{language === 'en' ? 'ქართული' : 'English'}</Text></Pressable>
    </View>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {loading ? <ActivityIndicator color={colors.primary} /> : user ? <>
            <Text style={{ color: colors['muted-foreground'] }}>{user.onboarding_complete ? 'Your donor account is connected.' : 'Your donor account still needs screening.'}</Text>
            <Button title="Sign out" colors={colors} onPress={signOut} />
          </> : <AuthScreen colors={colors} onLogin={setUser} language={language} />}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  container: { flex: 1 }, toolbar: { flexDirection: 'row', justifyContent: 'flex-end', padding: 17, paddingTop: Platform.OS === 'android' ? 34 : 17 },
  themeButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 17, paddingBottom: 68, paddingTop: 17 },
  card: { width: '100%', maxWidth: 408, borderWidth: 1, borderRadius: radii.xl, padding: 25.5, gap: 25.5 },
  header: { alignItems: 'center', gap: 6.375 }, title: { fontSize: 21.25, fontWeight: '600' },
  description: { fontSize: 14.875, textAlign: 'center', lineHeight: 21.25 }, form: { gap: 17 },
});
