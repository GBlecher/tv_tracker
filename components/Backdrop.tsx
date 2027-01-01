import { createContext, ReactNode, useContext, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { pageFill } from '@/constants/theme';

const SizeContext = createContext<{ width: number; height: number } | null>(null);

/** The gradient behind the whole app. It stays still while pages, which are see-through, scroll over it. */
export function Backdrop({ children }: { children: ReactNode }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  return (
    <SizeContext.Provider value={size}>
      <View style={[styles.fill, pageFill]} onLayout={(e) => setSize(e.nativeEvent.layout)}>
        {children}
      </View>
    </SizeContext.Provider>
  );
}

/**
 * The same gradient inside a bar that lists scroll under, in the exact place where the page shows it, so
 * the bar hides the list without being seen. `shift` is how far the bar itself has moved.
 */
export function BackdropPatch({ shift }: { shift: Animated.Value }) {
  const size = useContext(SizeContext);
  const { top } = useSafeAreaInsets();
  const [still] = useState(() => Animated.multiply(shift, -1));
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none">
      <Animated.View
        style={[styles.patch, pageFill, { top: -top, width: size?.width, height: size?.height, transform: [{ translateY: still }] }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clip: { overflow: 'hidden' },
  patch: { position: 'absolute', left: 0 },
});
