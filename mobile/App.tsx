import React, { useEffect, useState } from 'react';
import { Sun, Moon, Monitor, Globe, Droplet, RefreshCw } from 'lucide-react-native';
import en from './src/locales/en.json';
import ka from './src/locales/ka.json';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { themes, radii } from './src/theme';
import { Button } from './src/ui';
import { ScreeningScreen } from './src/ScreeningScreen';
import { AuthScreen } from './src/AuthScreen';
import { DonorWorkspace, DonorNavigation, type DonorTab } from './src/DonorWorkspace';
import { StaffWorkspace, StaffNavigation, type StaffTab } from './src/StaffWorkspace';
import { LocationNotice } from './src/location';
import { StatusBar } from 'expo-status-bar';
import { clearSession, currentUser, login, restoreTokens, setSessionExpiredHandler, type User } from './src/api';

export default function App() {
  const systemDark = useColorScheme() === 'dark';
  const [overrideDark, setOverrideDark] = useState<boolean | null>(null);
  const dark = overrideDark ?? systemDark;
  const [language, setLanguage] = useState<'en' | 'ka'>('en');
  const colors = dark ? themes.dark : themes.light;
  const t = language === 'ka' ? ka : en;
  const ThemeIcon = overrideDark === null ? Monitor : dark ? Moon : Sun;
  function chooseTheme() { Alert.alert(t.theme.label, undefined, [
    { text: t.theme.light, onPress: () => setOverrideDark(false) },
    { text: t.theme.dark, onPress: () => setOverrideDark(true) },
    { text: t.theme.system, onPress: () => setOverrideDark(null) },
    { text: t.common.cancel, style: 'cancel' },
  ]); }
  const [staffTab, setStaffTab] = useState<StaffTab>('requests');
  const [tab, setTab] = useState<DonorTab>('matches');
  const scroll = React.useRef<ScrollView>(null);
  const [locationRevision, setLocationRevision] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setSessionExpiredHandler(() => { if (active) setUser(null); });
    (async () => {
      try {
        if (await restoreTokens()) {
          const me = await currentUser();
          if (['donor', 'clinic_employee', 'clinic_admin', 'system_admin'].includes(me.role)) { if (active) setUser(me); }
          else await clearSession();
        }
      } catch (e) {
        if (active) Alert.alert('Could not restore session', e instanceof Error ? e.message : 'Please check your connection.');
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);
  async function signOut() { await clearSession(); setUser(null); setTab('matches'); setStaffTab('requests'); }
  const donor = user?.role === 'donor';
  const ready = !!user && (!donor || user.onboarding_complete);
  const visibleStaffTab = user?.role === 'system_admin' && !['clinics', 'activity', 'account'].includes(staffTab) ? 'clinics' : staffTab;
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [tab, staffTab]);
  useEffect(() => { if (user?.role === 'system_admin') setStaffTab('clinics'); else if (user && user.role !== 'donor') setStaffTab('requests'); }, [user?.id, user?.role]);
  return <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
    <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { backgroundColor: colors.muted, opacity: .4 }]} />
    <StatusBar style={dark ? 'light' : 'dark'} />
    <View style={[styles.toolbar, ready && { borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.card }]}>
      {ready && <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}><Droplet size={23} color={colors.primary} /><Text style={{ color: colors.foreground, fontSize: 15, fontWeight: '600', flexShrink: 1 }}>{t.mobile.appName}</Text></View>}
      {ready && <Pressable accessibilityRole="button" accessibilityLabel={t.mobile.refresh} style={styles.themeButton} onPress={() => setLocationRevision(v => v + 1)}><RefreshCw size={19} color={colors['muted-foreground']} /></Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel={t.theme.label} onPress={chooseTheme} style={styles.themeButton}>
        <ThemeIcon size={17} color={colors.foreground} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t.common.language} onPress={() => Alert.alert(t.common.language, undefined, [{ text: 'English', onPress: () => setLanguage('en') }, { text: 'ქართული', onPress: () => setLanguage('ka') }, { text: t.common.cancel, style: 'cancel' }])} style={styles.languageButton}>
        <Globe size={17} color={colors.foreground} /><Text style={{ color: colors.foreground, fontSize: 14.875 }}>{ready ? (language === 'en' ? 'EN' : 'KA') : language === 'en' ? 'English' : 'ქართული'}</Text>
      </Pressable>
    </View>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroll} contentContainerStyle={ready ? styles.donorContent : styles.content} keyboardShouldPersistTaps="handled">
        <View style={ready ? styles.donorBody : [styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {loading ? <ActivityIndicator color={colors.primary} /> : user ? <>
            {donor && <LocationNotice key={user.id} userId={user.id} colors={colors} language={language} onUpdated={() => setLocationRevision(v => v + 1)} />}
            {donor && !user.onboarding_complete ? <><ScreeningScreen colors={colors} language={language} user={user} onComplete={setUser} /><Button title={t.common.signOut} colors={colors} onPress={signOut} /></> : donor ? <DonorWorkspace tab={tab} onSignOut={signOut} locationRevision={locationRevision} colors={colors} language={language} user={user} onUser={setUser} /> : <StaffWorkspace tab={visibleStaffTab} colors={colors} language={language} user={user} onUser={setUser} onSignOut={signOut} revision={locationRevision} />}
          </> : <AuthScreen colors={colors} onLogin={setUser} language={language} />}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
    {ready && (donor ? <DonorNavigation colors={colors} language={language} tab={tab} onChange={setTab} /> : <StaffNavigation colors={colors} language={language} system={user?.role === 'system_admin'} tab={visibleStaffTab} onChange={setStaffTab} />)}
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  container: { flex: 1 }, toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 16, paddingBottom: 8, paddingTop: Platform.OS === 'android' ? 32 : 8 },
  themeButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  languageButton: { minHeight: 44, flexDirection: 'row', gap: 8.5, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  donorContent: { flexGrow: 1, alignItems: 'center', padding: 20, paddingBottom: 28 },
  donorBody: { width: '100%', maxWidth: 640, gap: 20 },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 17, paddingBottom: 68, paddingTop: 17 },
  card: { width: '100%', maxWidth: 408, borderWidth: 1, borderRadius: radii.xl, padding: 25.5, gap: 25.5, shadowColor: '#000000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: .05, shadowRadius: 3, elevation: 1 },
  header: { alignItems: 'center', gap: 6.375 }, title: { fontSize: 21.25, fontWeight: '600' },
  description: { fontSize: 14.875, textAlign: 'center', lineHeight: 21.25 }, form: { gap: 17 },
});
