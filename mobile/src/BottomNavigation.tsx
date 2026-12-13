import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { ThemeColors } from './theme';

type TabItem<T extends string> = { key: T; label: string; icon: LucideIcon };

export function BottomNavigation<T extends string>({ colors, items, selected, onChange }: { colors: ThemeColors; items: readonly TabItem<T>[]; selected: T; onChange: (tab: T) => void }) {
  return <View accessibilityRole="tablist" style={[styles.tabs, { borderColor: colors.border, backgroundColor: colors.card }]}>
    {items.map(({ key, label, icon: Icon }) => <Pressable key={key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: selected === key }} onPress={() => onChange(key)} style={styles.tab}>
      <View style={{ paddingHorizontal: 18, paddingVertical: 4, backgroundColor: selected === key ? colors.accent : 'transparent' }}>
        <Icon size={21} color={selected === key ? colors.primary : colors['muted-foreground']} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ color: selected === key ? colors.primary : colors['muted-foreground'], textAlign: 'center', fontSize: 10.5, fontWeight: selected === key ? '600' : '400' }}>{label}</Text>
    </Pressable>)}
  </View>;
}
const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexShrink: 0, minHeight: 78, borderTopWidth: 1, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 10 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', minHeight: 56, paddingHorizontal: 2, gap: 4 },
});
