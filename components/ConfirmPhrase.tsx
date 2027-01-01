import Ionicons from '@expo/vector-icons/Ionicons';
import { ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

/** Only the words count: not capitals, spaces, or quotation marks typed along with them. */
const plain = (s: string) => s.toLowerCase().match(/[a-z]+/g)?.join(' ') ?? '';

/** A page for something that can't be undone. The button only works once the phrase has been typed. */
export function ConfirmPhrase({
  title,
  phrase,
  items,
  note,
  button,
  busy = false,
  error,
  onConfirm,
  children,
}: {
  title: string;
  /** What has to be typed, without the quotation marks it is shown in. */
  phrase: string;
  /** What will be gone. */
  items: string[];
  note?: string;
  button: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  const [typed, setTyped] = useState('');
  const matches = plain(typed) === plain(phrase);
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text role="heading" style={styles.title}>
          {title}
        </Text>
        {items.map((item) => (
          <View key={item} style={styles.item}>
            <Ionicons name="close-circle" size={18} color={colors.danger} />
            <Text style={styles.itemText}>{item}</Text>
          </View>
        ))}
        {!!note && <Text style={styles.muted}>{note}</Text>}
      </View>
      {children}
      <View style={styles.card}>
        <Text style={styles.muted}>
          To confirm, type <Text style={styles.phrase}>“{phrase}”</Text>
        </Text>
        <TextInput
          style={[styles.input, matches && { borderColor: colors.danger }]}
          aria-label={`Type ${phrase} to confirm`}
          placeholder={phrase}
          placeholderTextColor="rgba(182,194,234,0.45)"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          value={typed}
          onChangeText={setTyped}
        />
        {!!error && (
          <Text accessibilityLiveRegion="polite" style={[styles.muted, { color: colors.danger }]}>
            {error}
          </Text>
        )}
        <Button
          title={busy ? 'One moment…' : button}
          icon="trash-outline"
          onPress={() => matches && onConfirm()}
          disabled={!matches || busy}
          style={{ backgroundColor: colors.danger }}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, gap: 16 },
  card: { padding: 16, gap: 12, borderRadius: radius.lg, backgroundColor: colors.card },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  item: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  itemText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 20 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  phrase: { color: colors.text, fontWeight: '800' },
  input: {
    color: colors.text,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
});
