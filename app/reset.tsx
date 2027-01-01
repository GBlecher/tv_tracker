import { router } from 'expo-router';

import { ConfirmPhrase } from '@/components/ConfirmPhrase';
import { Row, RowGroup } from '@/components/Rows';
import { isPreview } from '@/lib/preview';
import { useMovies } from '@/store/movies';
import { useNotForMe } from '@/store/notForMe';
import { useServices } from '@/store/services';
import { useSync } from '@/store/sync';
import { useTracker } from '@/store/tracker';

export default function ResetScreen() {
  const { stats, reset } = useTracker();
  const { movies, reset: resetMovies } = useMovies();
  const { reset: resetHidden } = useNotForMe();
  const { reset: resetServices } = useServices();
  const { session } = useSync();
  return (
    <ConfirmPhrase
      title="This erases"
      phrase="reset my TV tracker data"
      items={[
        `Your ${stats.shows} shows and ${stats.episodes} watched episodes`,
        `Your ${movies.length} movies`,
        'Your streaming services and hidden suggestions',
      ]}
      note={
        isPreview
          ? 'Only in this demo. Your real app keeps everything.'
          : session
            ? 'On this device, in your account and on your other devices. Your account itself stays. This cannot be undone.'
            : 'On this device. This cannot be undone.'
      }
      button="Reset data"
      onConfirm={() => {
        reset();
        resetMovies();
        resetHidden();
        resetServices();
        router.dismissTo('/profile');
      }}>
      <RowGroup style={{ marginHorizontal: 0, marginTop: 0 }}>
        <Row
          icon="download-outline"
          label="Save a backup first"
          detail="A file you can restore later"
          onPress={() => router.push('/backup')}
          opens
        />
      </RowGroup>
    </ConfirmPhrase>
  );
}
