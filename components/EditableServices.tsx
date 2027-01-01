import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ServiceBadge, badgeRow } from '@/components/services';
import { ignoreNextRelease, MenuItem, Sheet, useMessage } from '@/components/ShowMenu';
import { holdable } from '@/components/ui';
import { colors } from '@/constants/theme';
import { useServices } from '@/store/services';

/** Service badges with a menu to add the service to the user's own, or take it off again. */
export function EditableServices({ services }: { services: string[] }) {
  const { isMine, toggle } = useServices();
  const tell = useMessage();
  const [picked, setPicked] = useState<string | null>(null);
  const close = () => setPicked(null);
  const mine = !!picked && isMine(picked);

  return (
    <View style={badgeRow}>
      {services.map((s) => (
        <Pressable
          key={s}
          role="button"
          aria-label={`${s}, ${isMine(s) ? 'one of your services' : 'not one of your services'}. Change`}
          hitSlop={8}
          onPress={() => setPicked(s)}
          onLongPress={() => {
            ignoreNextRelease();
            setPicked(s);
          }}
          style={StyleSheet.flatten([styles.target, holdable])}>
          <ServiceBadge name={s} />
        </Pressable>
      ))}
      <Sheet visible={!!picked} onClose={close}>
        {picked && (
          <>
            <Text style={styles.title}>{picked}</Text>
            <Text style={styles.status}>
              {mine ? (
                <>
                  <Ionicons name="checkmark" size={13} color={colors.accent} /> One of your services
                </>
              ) : (
                'Not one of your services'
              )}
            </Text>
            <MenuItem
              icon={mine ? 'remove-circle-outline' : 'add-circle-outline'}
              label={mine ? 'Remove from my services' : 'Add to my services'}
              hint={mine ? undefined : 'Highlights it across the app and adds it to your filters'}
              onPress={() => {
                toggle(picked);
                tell({ text: mine ? `${picked} was removed from your services.` : `${picked} was added to your services.`, undo: () => toggle(picked) });
                close();
              }}
            />
            <MenuItem
              icon="options-outline"
              label="See all my services"
              onPress={() => {
                close();
                router.push('/services');
              }}
            />
          </>
        )}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  // Easier to hit than the badge alone, without moving anything.
  target: { paddingVertical: 6, marginVertical: -6, maxWidth: '100%' },
  title: { color: colors.text, fontSize: 17, fontWeight: '800', paddingHorizontal: 12, paddingTop: 10 },
  status: { color: colors.muted, fontSize: 13, paddingHorizontal: 12, paddingTop: 2, paddingBottom: 8 },
});
