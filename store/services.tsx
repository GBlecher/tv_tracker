import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

// Kept apart from the tracker data so the choice stays on this device and never touches cloud sync.
const STORAGE_KEY = 'tvtracker:services:v1';

interface ServicesValue {
  /** Names of the streaming services the user has. */
  mine: string[];
  isMine: (service: string) => boolean;
  toggle: (service: string) => void;
  reset: () => void;
}

const ServicesContext = createContext<ServicesValue | null>(null);

export function ServicesProvider({ children }: { children: ReactNode }) {
  const [mine, setMine] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const saved: unknown = raw ? JSON.parse(raw) : null;
        if (Array.isArray(saved)) setMine(saved.filter((s): s is string => typeof s === 'string'));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(mine)).catch(() => {});
  }, [mine, ready]);

  const toggle = useCallback((service: string) => {
    setMine((list) => (list.includes(service) ? list.filter((s) => s !== service) : [...list, service]));
  }, []);

  const value = useMemo<ServicesValue>(() => ({ mine, isMine: (s) => mine.includes(s), toggle, reset: () => setMine([]) }), [mine, toggle]);

  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>;
}

export function useServices() {
  const ctx = useContext(ServicesContext);
  if (!ctx) throw new Error('useServices must be used inside ServicesProvider');
  return ctx;
}
