import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { radii, type ThemeColors } from './theme';

export function Button({ title, onPress, colors, busy = false, disabled = false }: { title: string; onPress: () => void; colors: ThemeColors; busy?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={busy || disabled} onPress={onPress} style={({ pressed }) => [styles.button, { backgroundColor: colors.primary, opacity: busy || disabled || pressed ? .6 : 1 }]}>
    {busy && <ActivityIndicator size="small" color={colors['primary-foreground']} />}
    <Text style={[styles.buttonText, { color: colors['primary-foreground'] }]}>{title}</Text>
  </Pressable>;
}
export function Input({ label, colors, trailing, ...props }: TextInputProps & { label: string; colors: ThemeColors; trailing?: React.ReactNode }) {
  const [focused, setFocused] = React.useState(false);
  return <View style={styles.field}>
    <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
    <View style={{ position: 'relative' }}>
    <TextInput {...props} accessibilityLabel={label} placeholderTextColor={colors['muted-foreground']} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[styles.input, { color: colors.foreground, borderColor: focused ? colors.ring : colors.input }, trailing ? { paddingRight: 48 } : undefined]} />
    {trailing && <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center' }}>{trailing}</View>}
    </View>
  </View>;
}
const styles = StyleSheet.create({
  button: { minHeight: 44, borderRadius: radii.sm, paddingHorizontal: 17, paddingVertical: 9, flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center' },
  buttonText: { fontSize: 14.875, fontWeight: '500' },
  field: { gap: 8.5 }, label: { fontSize: 14.875, fontWeight: '500' },
  input: { minHeight: 44, borderWidth: 1, borderRadius: radii.sm, paddingHorizontal: 12.75, paddingVertical: 8.5, fontSize: 17 },
});
