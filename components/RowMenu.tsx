import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { MenuItem, Sheet, useMessage } from '@/components/ShowMenu';
import { colors } from '@/constants/theme';
import { useNotForMe } from '@/store/notForMe';

type Source = { id: number; name: string };

/** The button beside a "Because you watch" title: switch the row to another show, or do without it. */
export function RowMenu({ source, alternatives }: { source: Source; alternatives: Source[] }) {
  const { mute, unmute } = useNotForMe();
  const tell = useMessage();
  const [step, setStep] = useState<'closed' | 'menu' | 'switch'>('closed');
  const close = () => setStep('closed');

  const turnOff = (replacement?: Source) => {
    mute({ id: source.id, name: source.name, replacedBy: replacement?.id });
    tell({
      text: replacement ? `${source.name} was switched for ${replacement.name}.` : `No more suggestions from ${source.name}.`,
      undo: () => unmute(source.id),
    });
    close();
  };

  return (
    <>
      <Pressable role="button" aria-label={`Options for Because you watch ${source.name}`} hitSlop={12} onPress={() => setStep('menu')}>
        <Ionicons name="ellipsis-horizontal" size={22} color={colors.muted} />
      </Pressable>
      <Sheet visible={step !== 'closed'} onClose={close}>
        <Text style={styles.title}>{step === 'switch' ? `Instead of ${source.name}` : `Because you watch ${source.name}`}</Text>
        {step === 'switch' ? (
          <ScrollView>
            {alternatives.map((a) => (
              <MenuItem key={a.id} icon="tv-outline" label={a.name} onPress={() => turnOff(a)} />
            ))}
          </ScrollView>
        ) : (
          <>
            {alternatives.length > 0 && (
              <MenuItem
                icon="swap-horizontal"
                label="Switch to another show"
                hint="Choose which of your shows gets this row"
                onPress={() => setStep('switch')}
              />
            )}
            <MenuItem
              icon="eye-off-outline"
              label={`Stop suggestions from ${source.name}`}
              hint="It stays in your shows with all your progress"
              onPress={() => turnOff()}
            />
          </>
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 17, fontWeight: '800', paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8 },
});
