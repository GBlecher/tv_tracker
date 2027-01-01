import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/constants/theme';

interface Collapse {
  /** Height of the bar: the room lists have to leave at the top. */
  height: number;
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** Brings the bar back, for when a new list starts at the top. */
  show: () => void;
}

const CollapseContext = createContext<Collapse | null>(null);

// Close to the real height, so nothing jumps when it has been measured.
const FIRST_GUESS = 213;

/**
 * A screen whose top bar moves away with the page when scrolling down, and comes back at the same pace
 * when scrolling up, wherever on the page that is. The lists inside use `useCollapse`.
 */
export function CollapsingBar({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(FIRST_GUESS);
  /** How much of the bar is out of sight. */
  const hidden = useRef(0);
  const lastY = useRef(0);
  const [shift] = useState(() => new Animated.Value(0));

  const moveTo = useCallback(
    (value: number) => {
      if (value === hidden.current) return;
      hidden.current = value;
      shift.setValue(-value);
    },
    [shift]
  );
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      // Ignore the bounce past either end.
      const y = Math.max(0, Math.min(contentOffset.y, contentSize.height - layoutMeasurement.height));
      const next = hidden.current + y - lastY.current;
      lastY.current = y;
      // Never hide more than has been scrolled, or there would be a gap at the top.
      moveTo(Math.max(0, Math.min(next, height, y)));
    },
    [height, moveTo]
  );
  const show = useCallback(() => {
    lastY.current = 0;
    moveTo(0);
  }, [moveTo]);

  const value = useMemo(() => ({ height, onScroll, show }), [height, onScroll, show]);
  return (
    <CollapseContext.Provider value={value}>
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.area}>
          {children}
          <Animated.View
            onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}
            style={[styles.bar, { transform: [{ translateY: shift }] }]}>
            {bar}
          </Animated.View>
        </View>
      </View>
    </CollapseContext.Provider>
  );
}

/** What a scrolling list needs to move the bar. The bar is shown whenever such a list appears. */
export function useCollapse() {
  const ctx = useContext(CollapseContext);
  if (!ctx) throw new Error('useCollapse must be used inside CollapsingBar');
  const { height, onScroll, show } = ctx;
  useEffect(() => {
    show();
    return show;
  }, [show]);
  return { height, show, scroll: { onScroll, scrollEventThrottle: Platform.OS === 'web' ? 1 : 16 } };
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  area: { flex: 1, overflow: 'hidden' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.bg },
});
