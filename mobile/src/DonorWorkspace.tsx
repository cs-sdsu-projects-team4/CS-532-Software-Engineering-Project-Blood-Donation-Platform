import React, { createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { CalendarDays, Heart, History, UserRound } from 'lucide-react-native';
import { themes, type ThemeColors } from './theme';
import { Button, Input } from './ui';
import { type User } from './api';
import { ScreeningScreen } from './ScreeningScreen';
import * as api from './donor-api';
import { inCooldown, isExpired, withinBookingWindow } from './booking-rules';
import en from './locales/en.json';
import ka from './locales/ka.json';

type Context = { colors: ThemeColors; t: typeof en; language: 'en' | 'ka'; revision: number; refresh: () => void };
const WorkspaceContext = createContext<Context>(null!);
const useWorkspace = () => useContext(WorkspaceContext);
function useResource<T>(load: () => Promise<T>, key: string | number = '') {
  const { revision } = useWorkspace();
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  useEffect(() => {
    let active = true;
    setState({ loading: true });
    load().then(data => { if (active) setState({ data, loading: false }); }).catch(e => {
      if (active) setState({ error: e instanceof Error ? e.message : 'Unable to load.', loading: false });
    });
    return () => { active = false; };
  }, [revision, key]);
  return state;
}
function Copy({ children, muted = false, title = false }: { children: React.ReactNode; muted?: boolean; title?: boolean }) {
  const { colors } = useWorkspace();
  return <Text style={{ color: muted ? colors['muted-foreground'] : colors.foreground, fontSize: title ? 20 : 14.875, lineHeight: title ? 28 : 23, fontWeight: title ? '600' : '400' }}>{children}</Text>;
}
function Card({ children }: { children: React.ReactNode }) {
  const { colors } = useWorkspace();
  return <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.card }]}>{children}</View>;
}
function LinkButton({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useWorkspace();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.outline, { borderColor: colors.border, opacity: disabled ? .5 : 1 }]}><Text style={{ color: colors.foreground, fontSize: 14.875, textAlign: 'center' }}>{title}</Text></Pressable>;
}
function State({ loading, error }: { loading: boolean; error?: string }) {
  const { colors, t, refresh } = useWorkspace();
  if (loading) return <ActivityIndicator accessibilityLabel={t.common.loading} color={colors.primary} />;
  if (error) return <View style={styles.stack}><Text accessibilityRole="alert" style={{ color: colors.destructive }}>{error}</Text><LinkButton title={t.common.retry} onPress={refresh} /></View>;
  return null;
}
function Status({ status }: { status: string }) {
  const { t, colors } = useWorkspace();
  const label = ({ ...t.matchStatus, ...t.appointmentStatus, accepted: t.donorMatches.booked } as Record<string, string>)[status] ?? status;
  const dark = colors.background === themes.dark.background;
  const color = status === 'accepted' || status === 'completed' ? (dark ? '#4ade80' : '#15803d') : status === 'notified' || status === 'scheduled' ? (dark ? '#fbbf24' : '#a16207') : status === 'declined' || status === 'cancelled' ? colors.destructive : colors['muted-foreground'];
  return <Text style={{ color, fontWeight: '600', fontSize: 13 }}>{label}</Text>;
}
function useDateFormat() {
  const { language } = useWorkspace();
  return (value: string | null | undefined) => value ? new Date(value).toLocaleString(language === 'ka' ? 'ka-GE' : 'en-GB') : '—';
}
function ClinicMap({ lat, lng }: { lat?: number | null; lng?: number | null }) {
  const { t } = useWorkspace();
  const [error, setError] = useState('');
  if (lat == null || lng == null) return null;
  return <><LinkButton title={t.mobile.clinicMap} onPress={() => {
    Linking.openURL(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`).catch(e => setError(e.message));
  }} />{!!error && <Copy>{error}</Copy>}</>;
}
function Paging({ page, full, onPage }: { page: number; full: boolean; onPage: (value: number) => void }) {
  const { t } = useWorkspace();
  if (!page && !full) return null;
  return <View style={styles.row}><LinkButton title={t.mobile.previous} disabled={!page} onPress={() => onPage(page - 1)} /><Copy>{page + 1}</Copy><LinkButton title={t.mobile.next} disabled={!full} onPress={() => onPage(page + 1)} /></View>;
}

export type DonorTab = 'matches' | 'appointments' | 'records' | 'profile';
export function DonorNavigation({ colors, language, tab, onChange }: { colors: ThemeColors; language: 'en' | 'ka'; tab: DonorTab; onChange: (tab: DonorTab) => void }) {
  const t = language === 'ka' ? ka : en;
  const tabs = [['matches', t.nav.myRequests, Heart], ['appointments', t.nav.appointments, CalendarDays], ['records', t.mobile.donations, History], ['profile', t.mobile.profile, UserRound]] as const;
  return <View accessibilityRole="tablist" style={[styles.tabs, { borderColor: colors.border, backgroundColor: colors.card }]}>{tabs.map(([key, label, Icon]) => <Pressable key={key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: tab === key }} onPress={() => onChange(key)} style={styles.tab}>
    <View style={{ paddingHorizontal: 18, paddingVertical: 4, borderRadius: 16, backgroundColor: tab === key ? colors.accent : 'transparent' }}><Icon size={21} color={tab === key ? colors.primary : colors['muted-foreground']} /></View>
    <Text style={{ color: tab === key ? colors.primary : colors['muted-foreground'], textAlign: 'center', fontSize: 10.5, fontWeight: tab === key ? '600' : '400' }}>{label}</Text>
  </Pressable>)}</View>;
}
export function DonorWorkspace({ colors, language, user, onUser, locationRevision, tab, onSignOut }: { tab: DonorTab; onSignOut: () => void; locationRevision: number; colors: ThemeColors; language: 'en' | 'ka'; user: User; onUser: (u: User) => void }) {
  const [revision, setRevision] = useState(0);
  useEffect(() => { setRevision(v => v + 1); }, [locationRevision]);
  const t = language === 'ka' ? ka : en;
  return <WorkspaceContext.Provider value={{ colors, t, language, revision, refresh: () => setRevision(v => v + 1) }}>
    {tab === 'matches' ? <Matches /> : tab === 'appointments' ? <Visits key="appointments" kind="appointments" /> : tab === 'records' ? <Visits key="donations" kind="donations" /> : <><Profile user={user} onUser={onUser} /><LinkButton title={t.common.signOut} onPress={() => Alert.alert(t.common.signOut, undefined, [{ text: t.common.cancel, style: 'cancel' }, { text: t.common.signOut, onPress: onSignOut }])} /></>}
  </WorkspaceContext.Provider>;
}
function Matches() {
  const { t, colors, revision, refresh } = useWorkspace();
  const format = useDateFormat();
  const [booking, setBooking] = useState<api.Opportunity | null>(null);
  const [matchPage, setMatchPage] = useState(0);
  const [openPage, setOpenPage] = useState(0);
  const state = useResource(async () => {
    const [matches, open, active, profile] = await Promise.all([api.matches(matchPage * api.pageSize), api.openRequests(openPage * api.pageSize), api.activeAppointments(), api.getProfile()]);
    return { matches, open, active, profile };
  }, `${matchPage}-${openPage}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setError(''); }, [revision]);
  if (booking) return <Booking item={booking} onClose={() => { setBooking(null); refresh(); }} />;
  const data = state.data;
  const cooldown = data && inCooldown(data.profile.last_donation_date);
  const blocked = !!data?.active.length || cooldown || busy;
  const change = async (action: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await action(); refresh(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  function renderItem(item: api.Opportunity, open: boolean) {
    const appointment = data?.active.find(a => a.request_id === item.request_id);
    return <Card key={`${open ? 'open' : 'match'}-${item.request_id}`}>
      <Copy title>{item.clinic_name}</Copy>
      {item.status && <Status status={appointment ? 'accepted' : item.status} />}
      <Copy>{t.donorMatches.needs.replace('{{type}}', item.blood_type).replace('{{urgency}}', (t.urgency as Record<string, string>)[item.urgency] ?? item.urgency)}</Copy>
      {item.distance_m != null && <Copy muted>{(item.distance_m / 1000).toFixed(1)} km</Copy>}
      <Copy muted>{t.donorMatches.neededBy}: {format(item.needed_by)}</Copy>
      {!!item.notes && <Copy>{t.donorMatches.clinicComment}: {item.notes}</Copy>}
      <ClinicMap lat={item.clinic_latitude} lng={item.clinic_longitude} />
      {appointment ? <><Copy>{format(appointment.scheduled_at)}</Copy><LinkButton title={t.donorMatches.cancelBooking} disabled={busy} onPress={() => Alert.alert(t.donorMatches.cancelTitle, t.donorMatches.cancelBody, [{ text: t.common.back, style: 'cancel' }, { text: t.donorMatches.cancelBooking, style: 'destructive', onPress: () => change(() => api.cancelAppointment(appointment.id)) }])} /></> : <>
        <Button title={t.donorMatches.book} colors={colors} disabled={blocked} onPress={() => setBooking(item)} />
        {(open || item.status === 'notified') && <LinkButton title={t.donorMatches.decline} disabled={busy} onPress={() => change(() => api.decline(item))} />}
      </>}
    </Card>;
  }
  const matches = data?.matches.filter(m => (m.status === 'notified' || m.status === 'accepted') && (!isExpired(m.needed_by) || data.active.some(a => a.request_id === m.request_id)));
  const open = data?.open.filter(m => !isExpired(m.needed_by));
  return <View style={styles.stack}>
    <Copy title>{t.donorMatches.title}</Copy><Copy muted>{t.donorMatches.subtitle}</Copy>
    <State {...state} />
    {!!error && <Text accessibilityRole="alert" style={{ color: colors.destructive }}>{error}</Text>}
    {!!data?.active.length && <Copy muted>{t.donorMatches.notEligibleBooking}</Copy>}
    {!!cooldown && <Copy muted>{t.donorMatches.notEligibleCooldown}</Copy>}
    {data && <>{matches?.length ? matches.map(m => renderItem(m, false)) : <Card><Copy muted>{t.donorMatches.empty}</Copy></Card>}
      <Paging page={matchPage} full={data.matches.length === api.pageSize} onPage={setMatchPage} />
      <Copy title>{t.donorMatches.openTitle}</Copy>
      {open?.length ? open.map(m => renderItem(m, true)) : <Card><Copy muted>{t.donorMatches.openEmpty}</Copy></Card>}
      <Paging page={openPage} full={data.open.length === api.pageSize} onPage={setOpenPage} />
    </>}
  </View>;
}
function Booking({ item, onClose }: { item: api.Opportunity; onClose: () => void }) {
  const { t, colors } = useWorkspace();
  const format = useDateFormat();
  const state = useResource(() => api.bookingOptions(item), item.id ?? item.request_id);
  const [slot, setSlot] = useState<number | null>(null);
  const [when, setWhen] = useState<Date | null>(null);
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const options = state.data?.options;
  const slots = options?.slots.filter(s => !s.booked && withinBookingWindow(new Date(s.starts_at), item.needed_by)) ?? [];
  async function confirm() {
    if (!state.data || busy) return;
    const chosen = slots.find(s => s.id === slot);
    if (options?.mode === 'slots' ? !chosen || !withinBookingWindow(new Date(chosen.starts_at), item.needed_by) : !when || !withinBookingWindow(when, item.needed_by)) { setError(t.mobile.invalidTime); return; }
    setBusy(true); setError('');
    try {
      await api.book(state.data.id, chosen ? { slot_id: chosen.id } : { scheduled_at: when!.toISOString() });
      Alert.alert(t.mobile.bookingSuccess); onClose();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <View style={styles.stack}><LinkButton title={t.common.back} onPress={onClose} disabled={busy} /><Copy title>{t.donorMatches.bookTitle}</Copy><Copy>{item.clinic_name}</Copy><Copy muted>{t.donorMatches.neededBy}: {format(item.needed_by)}</Copy>
    <State {...state} />
    {!!error && <Text accessibilityRole="alert" style={{ color: colors.destructive }}>{error}</Text>}
    {options?.mode === 'slots' ? slots.length ? slots.map(s => <Pressable accessibilityRole="radio" accessibilityState={{ checked: slot === s.id }} key={s.id} onPress={() => setSlot(s.id)} style={[styles.outline, { borderColor: slot === s.id ? colors.primary : colors.border }]}><Copy>{format(s.starts_at)}</Copy></Pressable>) : <Copy muted>{t.donorMatches.noSlots}</Copy> : options && <>
      <Copy>{format(when?.toISOString())}</Copy>
      <View style={styles.row}><LinkButton title={t.mobile.chooseDate} onPress={() => setPicker('date')} /><LinkButton title={t.mobile.chooseTime} onPress={() => setPicker('time')} /></View>
      {picker && <><DateTimePicker value={when ?? new Date(Date.now() + 3600000)} mode={picker} minimumDate={picker === 'date' ? new Date() : undefined} maximumDate={picker === 'date' && item.needed_by ? new Date(item.needed_by) : undefined} onChange={(event, date) => { if (Platform.OS === 'android') setPicker(null); if (event.type !== 'dismissed' && date) setWhen(date); }} />{Platform.OS === 'ios' && <LinkButton title={t.mobile.done} onPress={() => setPicker(null)} />}</>}
      {options.mode === 'recurring' && <><Copy muted>{t.donorMatches.openHours}</Copy>{options.hours.map((h, i) => <Copy key={i} muted>{t.mobile.days[h.weekday]} {String(Math.floor(h.opens_minute / 60)).padStart(2, '0')}:{String(h.opens_minute % 60).padStart(2, '0')}–{String(Math.floor(h.closes_minute / 60)).padStart(2, '0')}:{String(h.closes_minute % 60).padStart(2, '0')}</Copy>)}</>}
    </>}
    <Button title={t.donorMatches.book} colors={colors} busy={busy} disabled={!options || (options.mode === 'slots' ? !slot : !when || !withinBookingWindow(when, item.needed_by))} onPress={confirm} />
  </View>;
}
function Visits({ kind }: { kind: 'appointments' | 'donations' }) {
  const { t } = useWorkspace();
  const format = useDateFormat();
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const state = useResource<(api.Appointment | api.RecordSummary)[]>(() => kind === 'appointments' ? api.appointments(page * api.pageSize) : api.records(page * api.pageSize), `${kind}-${page}`);
  if (selected !== null) return <Visit kind={kind} id={selected} onBack={() => setSelected(null)} />;
  return <View style={styles.stack}><Copy title>{kind === 'appointments' ? t.donorAppointments.title : t.nav.records}</Copy><State {...state} />
    {state.data && <>{state.data.length ? state.data.map(item => <Card key={item.id}>
      {'clinic_name' in item && <Copy title>{item.clinic_name}</Copy>}
      <Copy>{t.mobile.scheduled}: {format(item.scheduled_at)}</Copy>
      {'status' in item && <Status status={item.status} />}
      {'completed_at' in item && <Copy>{t.mobile.completed}: {format(item.completed_at)}</Copy>}
      <LinkButton title={t.mobile.details} onPress={() => setSelected(item.id)} />
    </Card>) : <Card><Copy muted>{kind === 'appointments' ? t.donorAppointments.empty : t.mobile.recordsEmpty}</Copy></Card>}
    <Paging page={page} full={state.data.length === api.pageSize} onPage={setPage} /></>}
  </View>;
}
function Visit({ kind, id, onBack }: { kind: 'appointments' | 'donations'; id: number; onBack: () => void }) {
  const { t, colors, refresh } = useWorkspace();
  const format = useDateFormat();
  const state = useResource(() => api.detail(kind, id), `${kind}-${id}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const item = state.data;
  async function cancel() {
    setBusy(true); setError('');
    try { await api.cancelAppointment(id); refresh(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <View style={styles.stack}><LinkButton title={t.common.back} onPress={onBack} disabled={busy} /><State {...state} />
    {!!error && <Text accessibilityRole="alert" style={{ color: colors.destructive }}>{error}</Text>}
    {item && <Card><Copy title>{item.clinic_name}</Copy>{item.clinic_address && <Copy muted>{item.clinic_address}</Copy>}
      {item.status && <Status status={item.status} />}
      <Copy>{t.mobile.scheduled}: {format(item.scheduled_at)}</Copy><Copy>{t.mobile.completed}: {format(item.completed_at)}</Copy>
      {!!item.request_notes && <Copy>{t.donorMatches.clinicComment}: {item.request_notes}</Copy>}
      <ClinicMap lat={item.clinic_latitude} lng={item.clinic_longitude} />
      {kind === 'appointments' && item.status === 'scheduled' && <LinkButton title={t.donorMatches.cancelBooking} disabled={busy} onPress={() => Alert.alert(t.donorAppointments.cancelTitle, t.donorAppointments.cancelBody, [{ text: t.common.back, style: 'cancel' }, { text: t.common.cancel, style: 'destructive', onPress: cancel }])} />}
    </Card>}
  </View>;
}
function Profile({ user, onUser }: { user: User; onUser: (u: User) => void }) {
  const { t, colors, language, refresh } = useWorkspace();
  const [screening, setScreening] = useState(false);
  const state = useResource(api.getProfile);
  return <View style={styles.stack}>{screening ? <><LinkButton title={t.common.back} onPress={() => setScreening(false)} /><ScreeningScreen colors={colors} language={language} user={user} onComplete={u => { onUser(u); setScreening(false); refresh(); }} /></> : <>
    <Copy title>{t.donorProfile.title}</Copy><Copy muted>{user.full_name}</Copy><State {...state} />
    {state.data && <ProfileForm key={JSON.stringify(state.data)} profile={state.data} />}
    <LinkButton title={t.donorProfile.updateScreening} onPress={() => setScreening(true)} />
  </>}</View>;
}
function ProfileForm({ profile }: { profile: api.Profile }) {
  const { t, colors } = useWorkspace();
  const [blood, setBlood] = useState(profile.blood_type);
  const [available, setAvailable] = useState(profile.is_available);
  const [radius, setRadius] = useState(String(profile.travel_radius_m));
  const [last, setLast] = useState(profile.last_donation_date ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function save() {
    setMessage(''); setError('');
    const date = last ? new Date(last + 'T00:00:00Z') : null;
    const today = new Date().toISOString().slice(0, 10);
    if (!Number.isSafeInteger(Number(radius)) || Number(radius) < 1 || Number(radius) > 2147483647 || (last && (!/^\d{4}-\d{2}-\d{2}$/.test(last) || !Number.isFinite(date!.getTime()) || date!.toISOString().slice(0, 10) !== last || last > today)) || (profile.last_donation_date && last < profile.last_donation_date)) { setError(t.mobile.invalidProfile); return; }
    setBusy(true);
    try {
      await api.updateProfile({ blood_type: blood, is_available: available, travel_radius_m: Number(radius), ...(last ? { last_donation_date: last } : {}) });
      setMessage(t.donorProfile.saved);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <Card>
    {!!message && <Text accessibilityLiveRegion="polite" style={{ color: colors.foreground }}>{message}</Text>}
    {!!error && <Text accessibilityRole="alert" style={{ color: colors.destructive }}>{error}</Text>}
    <Copy>{t.donorProfile.available}</Copy><Switch accessibilityLabel={t.donorProfile.available} value={available} onValueChange={setAvailable} disabled={busy} trackColor={{ true: colors.primary }} />
    <Copy>{t.donorProfile.bloodType}</Copy><View accessibilityRole="radiogroup" style={styles.wrap}>{['unknown','O-','O+','A-','A+','B-','B+','AB-','AB+'].map(value => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: blood === value, disabled: busy }} disabled={busy} onPress={() => setBlood(value)} style={[styles.outline, { borderColor: blood === value ? colors.primary : colors.border, backgroundColor: blood === value ? colors.secondary : 'transparent' }]}><Copy>{value === 'unknown' ? t.register.bloodUnknown : value}</Copy></Pressable>)}</View>
    <Input label={t.donorProfile.radius} colors={colors} value={radius} onChangeText={setRadius} keyboardType="number-pad" editable={!busy} />
    <Input label={`${t.donorProfile.lastDonation} (${t.mobile.dateFormat})`} colors={colors} value={last} onChangeText={setLast} autoCapitalize="none" placeholder="2026-12-13" editable={!busy} />
    <Copy muted>{t.mobile.profileHint}</Copy>
    <Button title={t.donorProfile.save} colors={colors} busy={busy} onPress={save} />
  </Card>;
}
const styles = StyleSheet.create({
  stack: { gap: 17 }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { borderWidth: 1, borderRadius: 9, padding: 14, gap: 12 }, outline: { borderWidth: 1, borderRadius: 6.375, minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, justifyContent: 'center' },
  tabs: { flexDirection: 'row', borderTopWidth: 1, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 10 }, tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', minHeight: 56, paddingHorizontal: 2, gap: 4 },
});
