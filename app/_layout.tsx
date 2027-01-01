import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { colors } from '@/constants/theme';
import { MovieMenuProvider } from '@/components/MovieMenu';
import { InstallProvider } from '@/components/InstallInvite';
import { PreviewBanner } from '@/components/PreviewBanner';
import { ShowMenuProvider } from '@/components/ShowMenu';
import { WatchPromptProvider } from '@/components/WatchPrompt';
import { NotificationProvider } from '@/store/notifications';
import { MoviesProvider } from '@/store/movies';
import { NotForMeProvider } from '@/store/notForMe';
import { ServicesProvider } from '@/store/services';
import { SyncProvider } from '@/store/sync';
import { TrackerProvider } from '@/store/tracker';

// Catches errors from every screen, and reloads the web app when an update replaced its files.
export { AppErrorBoundary as ErrorBoundary } from '@/components/AppErrorBoundary';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.border,
  },
};

export default function RootLayout() {
  const [loaded, error] = useFonts(Ionicons.font);

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <TrackerProvider>
      <SyncProvider>
        <NotificationProvider>
          <ServicesProvider>
            <NotForMeProvider>
              <WatchPromptProvider>
                <ShowMenuProvider>
                  <MoviesProvider>
                    <MovieMenuProvider>
                      <ThemeProvider value={theme}>
                        <StatusBar style="light" />
                        <PreviewBanner />
                        <InstallProvider>
                          <Stack
                            screenOptions={{
                              headerStyle: { backgroundColor: colors.bg },
                              headerTintColor: colors.text,
                              headerShadowVisible: false,
                              headerBackButtonDisplayMode: 'minimal',
                            }}>
                            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
                            <Stack.Screen name="show/[id]" options={{ title: '' }} />
                            <Stack.Screen name="episode/[id]" options={{ title: '' }} />
                            <Stack.Screen name="person/[id]" options={{ title: '' }} />
                            <Stack.Screen name="movie/[id]" options={{ title: '' }} />
                            <Stack.Screen name="world/[key]" options={{ title: '' }} />
                            <Stack.Screen name="account" options={{ title: 'Account' }} />
                              <Stack.Screen name="experience" options={{ title: 'My experience' }} />
                              <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
                              <Stack.Screen name="backup" options={{ title: 'Backup' }} />
                              <Stack.Screen name="reset" options={{ title: 'Reset data' }} />
                              <Stack.Screen name="delete-account" options={{ title: 'Delete account' }} />
                            <Stack.Screen name="services" options={{ title: 'My streaming services' }} />
                            <Stack.Screen name="not-for-me" options={{ title: 'Hidden suggestions' }} />
                          </Stack>
                        </InstallProvider>
                      </ThemeProvider>
                    </MovieMenuProvider>
                  </MoviesProvider>
                </ShowMenuProvider>
              </WatchPromptProvider>
            </NotForMeProvider>
          </ServicesProvider>
        </NotificationProvider>
      </SyncProvider>
    </TrackerProvider>
  );
}
