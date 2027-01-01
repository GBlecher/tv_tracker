import Ionicons from '@expo/vector-icons/Ionicons';
import { Children, Fragment, ReactNode } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { colors, radius } from '@/constants/theme';

/** Rows that belong together, in one card with a small title. */
export function RowGroup({ title, style, children }: { title?: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const rows = Children.toArray(children);
  if (rows.length === 0) return null;
  return (
    <View style={[styles.group, style]}>
      {title && (
        <Text role="heading" aria-level={2} style={styles.title}>
          {title}
        </Text>
      )}
      <View style={styles.card}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={styles.line} />}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

/** One choice: an icon, what it is, and how it stands now. With an arrow when it opens a page. */
export function Row({
  icon,
  label,
  detail,
  onPress,
  opens = false,
  danger = false,
  disabled = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail?: string;
  onPress: () => void;
  opens?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      role={opens ? 'link' : 'button'}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.cardAlt }, disabled && { opacity: 0.5 }]}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.label, danger && { color: colors.danger }]}>{label}</Text>
        {!!detail && (
          <Text style={styles.detail} numberOfLines={2}>
            {detail}
          </Text>
        )}
      </View>
      {opens && <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { marginHorizontal: 16, marginTop: 24, gap: 8 },
  title: { color: colors.muted, fontSize: 13, fontWeight: '700', paddingHorizontal: 4 },
  card: { borderRadius: radius.lg, backgroundColor: colors.card, overflow: 'hidden' },
  line: { height: StyleSheet.hairlineWidth, marginLeft: 62, backgroundColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 60 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardAlt,
  },
  label: { color: colors.text, fontSize: 16, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13, lineHeight: 18 },
});
