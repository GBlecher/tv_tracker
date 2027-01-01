import { router } from 'expo-router';

import { Button, EmptyState, ErrorView } from '@/components/ui';
import { SignInNeeded } from '@/lib/movies';

/** An error, or the way to sign in when that is all that's missing. */
export function MovieError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  if (!(error instanceof SignInNeeded)) return <ErrorView error={error} onRetry={onRetry} />;
  return (
    <EmptyState
      icon="film-outline"
      title="Sign in for movies"
      message="Movies are looked up through your account. It's the same one that syncs your shows."
      action={<Button title="Sign in" icon="log-in-outline" onPress={() => router.push('/account')} />}
    />
  );
}
