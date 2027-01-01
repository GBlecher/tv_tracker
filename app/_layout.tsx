import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { colors } from '@/constants/theme';
import { MovieMenuProvider } from '@/components/MovieMenu';
import { Backdrop } from '@/components/Backdrop';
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
    // See-through, over the gradient of Backdrop.
    background: 'transparent',
    card: 'transparent',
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
                        <Backdrop>
                          <Stack
                            screenOptions={{
                              headerStyle: { backgroundColor: 'transparent' },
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
                            <Stack.Screen name="account" options={{ title: 'Account & backup' }} />
                            <Stack.Screen name="services" options={{ title: 'My streaming services' }} />
                            <Stack.Screen name="not-for-me" options={{ title: 'Hidden suggestions' }} />
                          </Stack>
                        </Backdrop>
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
