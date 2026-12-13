import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { currentUser, request, type User } from './api';
import type { ThemeColors } from './theme';
import { Button, Input } from './ui';
import en from './locales/en.json';
import ka from './locales/ka.json';

type Question = { id: string; prompt: string; flag_answer: boolean };
type Result = { has_flags: boolean; guidance: string; flagged_question_ids: string[] };
export function ScreeningScreen({ colors, language, user, onComplete }: { colors: ThemeColors; language: 'en' | 'ka'; user: User; onComplete: (user: User) => void }) {
  const t = language === 'ka' ? ka : en;
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [bloodType, setBloodType] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    request<{ questions: Question[] }>('/screening/questions').then(data => {
      if (active) { setQuestions(data.questions); setAnswers({}); }
    }).catch(e => { if (active) setError(e instanceof Error ? e.message : t.common.actionFailed); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);
  const complete = !!questions?.length && !!bloodType && (!!user.phone || !!phone.trim()) && questions.every(q => typeof answers[q.id] === 'boolean');
  async function submit() {
    if (!complete || busy) return;
    setBusy(true); setError('');
    try { setResult(await request<Result>('/screening', { method: 'POST', body: { answers, blood_type: bloodType, phone: user.phone ? '' : phone.trim() } })); }
    catch (e) { setError(e instanceof Error ? e.message : t.common.actionFailed); }
    finally { setBusy(false); }
  }
  async function finish() {
    setBusy(true); setError('');
    try { onComplete(await currentUser()); }
    catch (e) { setError(e instanceof Error ? e.message : t.common.actionFailed); }
    finally { setBusy(false); }
  }
  function choice(value: string, title: string, selected: boolean, onPress: () => void) {
    return <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: busy }} disabled={busy} onPress={onPress} style={[styles.choice, { backgroundColor: selected ? colors.primary : colors.background, borderColor: selected ? colors.primary : colors.border }]}>
      <Text style={{ color: selected ? colors['primary-foreground'] : colors.foreground }}>{title}</Text>
    </Pressable>;
  }
  return <View style={styles.form}>
    <Text style={[styles.title, { color: colors.foreground }]}>{t.screening.title}</Text>
    <Text style={[styles.body, { color: colors['muted-foreground'] }]}>{t.screening.subtitle}</Text>
    {!!error && <Text accessibilityRole="alert" style={[styles.body, { color: colors.destructive }]}>{error}</Text>}
    {loading ? <ActivityIndicator color={colors.primary} /> : result ? <>
      <Text accessibilityLiveRegion="polite" style={[styles.guidance, { color: colors.foreground, borderColor: colors.border }]}>{result.guidance}</Text>
      <Button title={t.screening.continue} colors={colors} onPress={finish} busy={busy} />
    </> : questions ? <>
      {!user.phone && <Input label={t.screening.phone} colors={colors} value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={!busy} />}
      <Text style={[styles.label, { color: colors.foreground }]}>{t.screening.bloodType}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={t.screening.bloodType} style={styles.choices}>
        {['unknown', 'O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'].map(value => choice(value, value === 'unknown' ? t.screening.bloodUnknown : value, bloodType === value, () => setBloodType(value)))}
      </View>
      {questions.map(q => <View key={q.id} style={[styles.question, { borderColor: colors.border }]}>
        <Text style={[styles.body, { color: colors.foreground }]}>{q.prompt}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={q.prompt} style={styles.choices}>
          {choice('yes', t.screening.yes, answers[q.id] === true, () => setAnswers(old => ({ ...old, [q.id]: true })))}
          {choice('no', t.screening.no, answers[q.id] === false, () => setAnswers(old => ({ ...old, [q.id]: false })))}
        </View>
      </View>)}
      <Text style={[styles.body, { color: colors['muted-foreground'] }]}>{t.screening.disclaimer}</Text>
      <Button title={busy ? t.screening.submitting : t.screening.submit} colors={colors} onPress={submit} busy={busy} disabled={!complete} />
    </> : <Button title={t.common.retry} colors={colors} onPress={() => setAttempt(old => old + 1)} />}
  </View>;
}
const styles = StyleSheet.create({ form: { gap: 17 }, title: { fontSize: 25.5, fontWeight: '600' }, body: { fontSize: 14.875, lineHeight: 22 }, label: { fontSize: 14.875, fontWeight: '500' }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8.5 }, choice: { minHeight: 44, paddingHorizontal: 13, paddingVertical: 10, borderWidth: 1, borderRadius: 6.375, justifyContent: 'center' }, question: { paddingVertical: 13, borderBottomWidth: 1, gap: 12 }, guidance: { borderWidth: 1, borderRadius: 8.5, padding: 13, fontSize: 15, lineHeight: 23 } });
