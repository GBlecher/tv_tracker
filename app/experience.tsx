import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { Row, RowGroup } from '@/components/Rows';
import { colors } from '@/constants/theme';
import { useNotForMe } from '@/store/notForMe';
import { useNotifications } from '@/store/notifications';
import { useServices } from '@/store/services';

/** What makes the app the user's own: where they watch, what they don't want to see, and when to hear from it. */
export default function ExperienceScreen() {
  const { mine } = useServices();
  const { rejected, muted } = useNotForMe();
  const { status, waiting } = useNotifications();
  const hidden = rejected.length + muted.length;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={styles.intro}>Make TV Tracker fit the way you watch.</Text>
      <RowGroup>
        <Row
          icon="play-circle-outline"
          label="My streaming services"
          detail={mine.length > 0 ? mine.join(', ') : 'Choose the ones you have'}
          onPress={() => router.push('/services')}
          opens
        />
        <Row
          icon="eye-off-outline"
          label="Hidden suggestions"
          detail={hidden === 0 ? 'Nothing hidden' : hidden === 1 ? '1 show' : `${hidden} shows`}
          onPress={() => router.push('/not-for-me')}
          opens
        />
        <Row
          icon="notifications-outline"
          label="Notifications"
          detail={
            status === 'enabled'
              ? 'On, at 10 AM and 8 PM'
              : status === 'unsupported'
                ? 'Not available in this browser'
                : waiting
                  ? 'Almost on'
                  : 'Off'
          }
          onPress={() => router.push('/notifications')}
          opens
        />
      </RowGroup>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.muted, fontSize: 14, lineHeight: 20, paddingHorizontal: 20, paddingTop: 16, marginBottom: -12 },
});
