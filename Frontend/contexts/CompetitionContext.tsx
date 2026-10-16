import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import AppCache from '@/data/cache';
import { EVENTS } from '@/data/season';

interface CompetitionContextValue {
  regionalCode: string;
  switchCompetition: (code: string) => Promise<void>;
}

const CompetitionContext = createContext<CompetitionContextValue | undefined>(undefined);

export function CompetitionProvider({ children }: { children: React.ReactNode }) {
  const [regionalCode, setRegionalCode] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const switching = useRef(false);

  const restore = useCallback(async () => {
    setError(false);
    try {
      const cache = await AppCache.getData();
      const code = EVENTS.find(event => event.code === cache?.regional)?.code ?? 'Demo';
      if (cache?.regional !== code) await AppCache.updateRegional(code);
      setRegionalCode(code);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => { void restore(); }, [restore]);

  const switchCompetition = useCallback(async (code: string) => {
    if (!EVENTS.some(event => event.code === code)) {
      throw new Error('Please choose an available competition.');
    }
    if (switching.current) throw new Error('A competition switch is already in progress.');
    switching.current = true;
    try {
      // Publish only after saving so every newly mounted screen reads the same event.
      await AppCache.updateRegional(code);
      setRegionalCode(code);
    } finally {
      switching.current = false;
    }
  }, []);

  const value = useMemo(() => ({
    regionalCode: regionalCode ?? '', switchCompetition,
  }), [regionalCode, switchCompetition]);

  if (regionalCode === null) {
    return (
      <View style={styles.loading}>
        {error ? <>
          <Text style={styles.message}>Could not load your competition. Please try again.</Text>
          <Pressable accessibilityRole="button" onPress={() => void restore()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </> : <ActivityIndicator size="large" color="#0071BC" accessibilityLabel="Loading competition" />}
      </View>
    );
  }

  return <CompetitionContext.Provider value={value}>{children}</CompetitionContext.Provider>;
}

export function useCompetition() {
  const context = useContext(CompetitionContext);
  if (!context) throw new Error('useCompetition must be used within a CompetitionProvider');
  return context;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#fff', gap: 16 },
  message: { textAlign: 'center', color: '#333' },
  retry: { backgroundColor: '#0071BC', padding: 14, borderRadius: 10 },
  retryText: { color: '#fff', fontWeight: '700' },
});
