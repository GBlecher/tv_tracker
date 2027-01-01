import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Platform, RefreshControl, ScrollView, StyleSheet, View, type ScrollViewProps, type ViewStyle } from 'react-native';

import { colors } from '@/constants/theme';

/** How far the page has to be pulled, and where it waits while refreshing. */
const TRIGGER = 64;
const REST = 56;
const MAX = 110;
// Long enough to see that something happened when the answer is instant.
const MIN_VISIBLE = 600;

type Props = ScrollViewProps & {
  refreshing: boolean;
  onRefresh: () => void;
  /** Height of a bar lying over the top of the list. */
  topInset?: number;
};

/** A ScrollView that refreshes when pulled down, on phones and in the web app. */
export function PullToRefresh(props: Props) {
  if (Platform.OS === 'web') return <WebPullToRefresh {...props} />;
  const { refreshing, onRefresh, topInset, ...rest } = props;
  return <ScrollView {...rest} refreshControl={<RefreshControl progressViewOffset={topInset} refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />} />;
}

/** react-native-web has no RefreshControl, and an installed web app has no reload button either. */
function WebPullToRefresh({ refreshing, onRefresh, topInset = 0, style, ...rest }: Props) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  /** Let go far enough: stay open until the refresh is done. */
  const [held, setHeld] = useState(false);
  const latest = useRef({ held, onRefresh });
  latest.current = { held, onRefresh };

  useEffect(() => {
    const node = scroller.current?.getScrollableNode() as unknown as HTMLElement | undefined;
    if (!node) return;
    let from: { x: number; y: number } | null = null;
    let pulling = false;
    let distance = 0;

    const start = (e: TouchEvent) => {
      pulling = false;
      distance = 0;
      const one = e.touches.length === 1 && node.scrollTop <= 0 && !latest.current.held;
      from = one ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      const dx = e.touches[0].clientX - from.x;
      const dy = e.touches[0].clientY - from.y;
      if (!pulling) {
        if (dx === 0 && dy === 0) return;
        // The first movement decides: sideways belongs to the rows of posters, up is scrolling.
        if (e.touches.length > 1 || dy <= Math.abs(dx) || !e.cancelable) {
          from = null;
          return;
        }
        pulling = true;
        setDragging(true);
      }
      if (e.cancelable) e.preventDefault();
      // Gets heavier the further it goes.
      distance = Math.min(MAX, Math.max(0, dy) * 0.5);
      setPull(distance);
    };
    const end = (e: TouchEvent) => {
      from = null;
      if (!pulling) return;
      pulling = false;
      setDragging(false);
      setPull(0);
      if (e.type === 'touchend' && distance >= TRIGGER) {
        setHeld(true);
        latest.current.onRefresh();
      }
    };

    node.addEventListener('touchstart', start, { passive: true });
    node.addEventListener('touchmove', move, { passive: false });
    node.addEventListener('touchend', end);
    node.addEventListener('touchcancel', end);
    return () => {
      node.removeEventListener('touchstart', start);
      node.removeEventListener('touchmove', move);
      node.removeEventListener('touchend', end);
      node.removeEventListener('touchcancel', end);
    };
  }, []);

  useEffect(() => {
    if (!held || refreshing) return;
    const t = setTimeout(() => setHeld(false), MIN_VISIBLE);
    return () => clearTimeout(t);
  }, [held, refreshing]);

  const offset = held ? REST : pull;
  return (
    <View style={styles.frame}>
      <View style={[styles.indicator, { top: topInset, opacity: Math.min(1, offset / REST) }]} aria-hidden={!held}>
        {held ? (
          <ActivityIndicator color={colors.accent} accessibilityLabel="Refreshing" />
        ) : (
          <Ionicons
            name="arrow-down"
            size={22}
            color={pull >= TRIGGER ? colors.accent : colors.muted}
            // Turns over once letting go will refresh.
            style={{ transform: [{ rotate: pull >= TRIGGER ? '180deg' : '0deg' }] }}
          />
        )}
      </View>
      <ScrollView
        {...rest}
        ref={scroller}
        style={[style, webScroller, !dragging && settle, offset > 0 && { transform: [{ translateY: offset }] }]}
      />
    </View>
  );
}

// Keeps the browser's own pull-to-reload from starting as well.
const webScroller = { overscrollBehaviorY: 'contain' } as unknown as ViewStyle;
const settle = { transitionProperty: 'transform', transitionDuration: '220ms' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  frame: { flex: 1, overflow: 'hidden' },
  indicator: { position: 'absolute', top: 0, left: 0, right: 0, height: REST, alignItems: 'center', justifyContent: 'center' },
});
