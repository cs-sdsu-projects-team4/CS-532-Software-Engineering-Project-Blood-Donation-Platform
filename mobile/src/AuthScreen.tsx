import React, { useEffect, useState } from 'react';
import { Droplet, Eye, EyeOff } from 'lucide-react-native';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { ApiError, base, forgotPassword, login, registerDonor, resendVerification, request, type User } from './api';
import { signInWithGoogle } from './google-auth';
import { Button, Input } from './ui';
import type { ThemeColors } from './theme';
import en from './locales/en.json';
import ka from './locales/ka.json';

type Page = 'login' | 'register' | 'forgot';
export function AuthScreen({ colors, onLogin, language }: { colors: ThemeColors; onLogin: (user: User) => void; language: 'en' | 'ka' }) {
  const t = language === 'ka' ? ka : en;
  const [page, setPage] = useState<Page>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [radius, setRadius] = useState('10000');
  const [age, setAge] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [resent, setResent] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    request<{ google: boolean }>('/auth/oauth/providers', { auth: false })
      .then(result => { if (active) setGoogleAvailable(result.google); })
      .catch(() => { if (active) setGoogleAvailable(false); });
    return () => { active = false; };
  }, []);
  async function googleSignIn() {
    if (busy) return;
    setBusy(true); setError('');
    try { const user = await signInWithGoogle(); if (user) onLogin(user); }
    catch (e) { setError(e instanceof Error ? e.message : t.common.actionFailed); }
    finally { setBusy(false); }
  }
  function navigate(next: Page) {
    if (busy) return;
    setPage(next); setError(''); setDone(false); setNeedsVerify(false); setResent(false); setPassword(''); setShowPassword(false);
  }
  async function submit() {
    setError(''); setNeedsVerify(false);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError(language === 'ka' ? 'შეიყვანეთ სწორი ელფოსტა.' : 'Enter a valid email address.'); return; }
    if (page !== 'forgot' && !password) { setError(language === 'ka' ? 'შეიყვანეთ პაროლი.' : 'Enter your password.'); return; }
    if (page === 'register') {
      if (!age) { setError(t.register.errorAge); return; }
      if (!fullName.trim() || !phone.trim()) { setError(language === 'ka' ? 'შეავსეთ სახელი და ტელეფონი.' : 'Enter your full name and phone number.'); return; }
      if (password.length < 8) { setError(language === 'ka' ? 'პაროლი უნდა შეიცავდეს მინიმუმ 8 სიმბოლოს.' : 'Use a password with at least 8 characters.'); return; }
      if (!/^\d+$/.test(radius) || Number(radius) < 1 || Number(radius) > 100000) { setError(language === 'ka' ? 'რადიუსი უნდა იყოს 1–100000 მეტრი.' : 'Travel radius must be between 1 and 100,000 meters.'); return; }
    }
    setBusy(true);
    try {
      if (page === 'login') { const user = await login(email.trim(), password); setPassword(''); onLogin(user); }
      else if (page === 'register') {
        await registerDonor({ email: email.trim(), password, full_name: fullName.trim(), phone: phone.trim(), age_18_or_older: age, travel_radius_m: Number(radius) });
        setPassword(''); setDone(true);
      } else { await forgotPassword(email.trim()); setDone(true); }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'email_not_verified') setNeedsVerify(true);
      else setError(e instanceof Error ? e.message : t.common.actionFailed);
    } finally { setBusy(false); }
  }
  async function resend() {
    setBusy(true); setError('');
    try { await resendVerification(email.trim()); setResent(true); }
    catch (e) { setError(e instanceof Error ? e.message : t.common.actionFailed); }
    finally { setBusy(false); }
  }
  function link(title: string, action: () => void) {
    return <Pressable accessibilityRole="button" disabled={busy} onPress={action} style={styles.link}><Text style={[styles.text, { color: colors.primary, textAlign: 'center' }]}>{title}</Text></Pressable>;
  }
  const subtitle = page === 'login' ? (language === 'ka' ? 'შედით დონორის ანგარიშში.' : 'Sign in to your donor account.') : t[page].subtitle;
  return <View style={styles.form}>
    <View style={styles.header}>
      {page !== 'forgot' && <View style={styles.brand} accessible={false}>
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: colors.primary, opacity: .1, borderRadius: 26 }]} />
        <Droplet size={25.5} color={colors.primary} fill={colors.primary} strokeWidth={2} />
      </View>}
      <Text style={[styles.title, { color: colors.foreground }]}>{t[page].title}</Text>
      <Text style={[styles.text, { color: colors['muted-foreground'], textAlign: 'center' }]}>{subtitle}</Text>
    </View>
    {!base && <Text accessibilityRole="alert" style={[styles.notice, { color: colors['muted-foreground'], borderColor: colors.border }]}>{language === 'ka' ? 'სერვერთან კავშირი ჯერ არ არის კონფიგურირებული.' : 'Server connection is not configured yet. These forms will work once the shared backend address is configured.'}</Text>}
    {!!error && <Text accessibilityRole="alert" style={[styles.notice, { color: colors.destructive, borderColor: colors.destructive }]}>{error}</Text>}
    {done ? <>
      <Text accessibilityLiveRegion="polite" style={[styles.text, { color: colors.foreground }]}>{page === 'register' ? t.register.verifySentBody.replace('{{email}}', email.trim()) : t.forgot.sent}</Text>
      <Button title={t.forgot.backToLogin} colors={colors} onPress={() => navigate('login')} />
    </> : <>
      {page !== 'forgot' && googleAvailable && <>
        <Pressable accessibilityRole="button" disabled={busy} onPress={googleSignIn} style={[styles.googleButton, { borderColor: colors.border, opacity: busy ? .5 : 1 }]}>
          <Text style={[styles.text, { color: colors.foreground, fontWeight: '500' }]}>{t.oauth.google}</Text>
        </Pressable>
        <View style={styles.divider}><View style={[styles.rule, { backgroundColor: colors.border }]} /><Text style={{ color: colors['muted-foreground'], fontSize: 12.75 }}>{t.oauth.or}</Text><View style={[styles.rule, { backgroundColor: colors.border }]} /></View>
      </>}
      {page === 'register' && <Input label={t.register.fullName} colors={colors} value={fullName} onChangeText={setFullName} autoComplete="name" editable={!busy} />}
      <Input label={t.login.email} colors={colors} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" editable={!busy} />
      {page !== 'forgot' && <Input label={t.login.password} colors={colors} value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} autoComplete={page === 'register' ? 'new-password' : 'current-password'} editable={!busy}
        trailing={<Pressable accessibilityRole="button" accessibilityLabel={showPassword ? t.common.hidePassword : t.common.showPassword} disabled={busy} onPress={() => setShowPassword(!showPassword)} style={styles.passwordToggle}>
          {showPassword ? <EyeOff size={17} color={colors['muted-foreground']} /> : <Eye size={17} color={colors['muted-foreground']} />}
        </Pressable>} />}
      {page === 'register' && <>
        <Input label={t.register.phone} colors={colors} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" editable={!busy} />
        <Input label={t.register.radius} colors={colors} value={radius} onChangeText={setRadius} keyboardType="number-pad" editable={!busy} />
        <View style={styles.age}>
          <Switch accessibilityLabel={t.register.ageConfirm} value={age} onValueChange={setAge} disabled={busy} trackColor={{ true: colors.primary }} />
          <Text style={[styles.text, { color: colors.foreground, flex: 1 }]}>{t.register.ageConfirm}</Text>
        </View>
      </>}
      {needsVerify && <View style={[styles.notice, { borderColor: colors.border }]}>
        <Text style={[styles.text, { color: colors.foreground }]}>{t.login.verifyNeeded}</Text>
        {resent ? <Text accessibilityLiveRegion="polite" style={{ color: colors.foreground }}>{t.login.resent}</Text> : link(t.login.resend, resend)}
      </View>}
      <Button title={busy ? (page === 'forgot' ? t.forgot.sending : t[page].submitting) : t[page].submit} colors={colors} onPress={submit} busy={busy} />
      {page === 'login' ? <>
        {link(t.login.forgot, () => navigate('forgot'))}
        <View style={styles.registerLink}><Text style={[styles.text, { color: colors['muted-foreground'] }]}>{t.login.registerPrompt} </Text>{link(t.login.registerLink, () => navigate('register'))}</View>
      </> : link(t.forgot.backToLogin, () => navigate('login'))}
    </>}
  </View>;
}
const styles = StyleSheet.create({
  googleButton: { minHeight: 44, borderWidth: 1, borderRadius: 6.375, paddingHorizontal: 17, paddingVertical: 9, alignItems: 'center', justifyContent: 'center' },
  divider: { flexDirection: 'row', gap: 12, alignItems: 'center' }, rule: { height: 1, flex: 1 },
  brand: { width: 51, height: 51, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  passwordToggle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  registerLink: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  form: { gap: 17 }, header: { gap: 6.375, alignItems: 'center', marginBottom: 8.5 },
  title: { fontSize: 21.25, fontWeight: '600', textAlign: 'center' }, text: { fontSize: 14.875, lineHeight: 22 },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  notice: { padding: 12.75, borderRadius: 8.5, borderWidth: 1, fontSize: 14.875, lineHeight: 22, gap: 8 },
  age: { flexDirection: 'row', gap: 8.5, alignItems: 'center' },
});
