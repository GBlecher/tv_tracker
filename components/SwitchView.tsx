import { ReactNode, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

const DURATION = 320;

interface Shown {
  id: string;
  leaving: { id: string; node: ReactNode } | null;
  /** 1 when the new page lies to the right of the old one, -1 when to the left. */
  side: 1 | -1;
}

/**
 * Slides from one page to the next, in the order the switch above it shows them. With `inline` the page
 * is part of something that scrolls: then only the new one moves in, because both can differ in height.
 */
export function SwitchView<T extends string>({
  id,
  order,
  inline = false,
  children,
}: {
  id: T;
  order: readonly T[];
  inline?: boolean;
  children: ReactNode;
}) {
  const still = useReducedMotion();
  const last = useRef<ReactNode>(children);
  const [shown, setShown] = useState<Shown>({ id, leaving: null, side: 1 });
  const [moved, setMoved] = useState(false);
  if (shown.id !== id) {
    setShown({
      id,
      leaving: still || inline ? null : { id: shown.id, node: last.current },
      side: order.indexOf(id) > order.indexOf(shown.id as T) ? 1 : -1,
    });
    setMoved(!still);
  }
  useEffect(() => {
    last.current = children;
  });
  const leavingId = shown.leaving?.id;
  useEffect(() => {
    if (!leavingId) return;
    const t = setTimeout(() => setShown((s) => ({ ...s, leaving: null })), DURATION);
    return () => clearTimeout(t);
  }, [leavingId, shown.id]);

  const { leaving, side } = shown;
  const enter = moved && {
    animationName: inline
      ? { from: { opacity: 0, transform: [{ translateX: side * 60 }] }, to: { opacity: 1, transform: [{ translateX: 0 }] } }
      : { from: { transform: [{ translateX: `${side * 100}%` as const }] }, to: { transform: [{ translateX: '0%' as const }] } },
    animationDuration: DURATION,
    animationTimingFunction: 'ease-out' as const,
  };
  if (inline)
    return (
      <Animated.View key={id} style={enter}>
        {children}
      </Animated.View>
    );
  return (
    <View style={styles.area}>
      {leaving && (
        <Animated.View
          key={leaving.id}
          aria-hidden
          style={[
            StyleSheet.absoluteFill,
            {
              pointerEvents: 'none',
              animationName: { from: { transform: [{ translateX: '0%' }] }, to: { transform: [{ translateX: `${side * -100}%` }] } },
              animationDuration: DURATION,
              animationTimingFunction: 'ease-out',
              animationFillMode: 'forwards',
            },
          ]}>
          {leaving.node}
        </Animated.View>
      )}
      <Animated.View key={id} style={[StyleSheet.absoluteFill, enter]}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ area: { flex: 1, overflow: 'hidden' } });
