import React, { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCompetition } from '@/contexts/CompetitionContext';
import { EVENTS } from '@/data/season';
import { colors } from '@/styles/common';
import { useFonts } from 'expo-font';

export default function CompetitionPicker() {
  useFonts({
    Koulen: require('../assets/fonts/Koulen-Regular.ttf'),
    InterBold: require('../assets/fonts/Inter_18pt-Bold.ttf'),
  });
  const { regionalCode, switchCompetition } = useCompetition();
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const current = EVENTS.find(event => event.code === regionalCode);

  const close = () => { if (!busy.current) setVisible(false); };
  const select = async (code: string) => {
    if (busy.current) return;
    if (code === regionalCode) { close(); return; }
    busy.current = true;
    setSaving(code);
    setError(null);
    try {
      await switchCompetition(code);
      setVisible(false);
      // Switching from Home remounts the keyed competition layout and its forms.
      // No back-stack action is needed, even when Home is the only route.
    } catch {
      setError('Could not switch competitions. Your current competition is unchanged. Please try again.');
    } finally {
      setSaving(null);
      busy.current = false;
    }
  };

  return <>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Competition: ${current?.label ?? regionalCode}. Change competition`}
      accessibilityHint="Choose a competition without signing out"
      onPress={() => { setError(null); setVisible(true); }}
      style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
    >
      <View style={styles.triggerLabel}>
        <Text style={styles.eyebrow}>COMPETITION</Text>
        <Text style={styles.current}>{current?.label ?? regionalCode}</Text>
      </View>
      <Text style={styles.change}>Change  ▾</Text>
    </Pressable>
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close competition picker" accessibilityRole="button" disabled={saving !== null} />
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">Switch competition</Text>
          <ScrollView style={styles.options}>
            {EVENTS.map(event => <Pressable
              key={event.code}
              accessibilityRole="button"
              accessibilityState={{ selected: event.code === regionalCode, disabled: saving !== null, busy: saving === event.code }}
              disabled={saving !== null}
              onPress={() => void select(event.code)}
              style={({ pressed }) => [styles.option, event.code === regionalCode && styles.selected, pressed && styles.pressed]}
            >
              <View style={styles.triggerLabel}>
                <Text style={styles.optionTitle}>{event.label}</Text>
              </View>
              {saving === event.code ? <ActivityIndicator color={colors.primary} /> : event.code === regionalCode ? <Text style={styles.change}>Current ✓</Text> : <Text style={styles.change}>Switch →</Text>}
            </Pressable>)}
          </ScrollView>
          {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {saving && <Text accessibilityLiveRegion="polite" style={styles.description}>Switching competition…</Text>}
          <Pressable accessibilityRole="button" disabled={saving !== null} onPress={close} style={styles.cancel}>
            <Text style={[styles.cancelText, saving !== null && styles.dimmed]}>Cancel</Text>
          </Pressable>
        </View>
        </View>
      </SafeAreaView>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
    marginTop: 12, marginBottom: 10, backgroundColor: colors.background,
    borderRadius: 10, borderWidth: 2, borderColor: colors.border,
  },
  triggerLabel: { flex: 1 },
  eyebrow: { color: colors.primary, fontFamily: 'Koulen', fontSize: 16, marginBottom: 2 },
  current: { color: colors.text, fontFamily: 'InterBold', fontSize: 16 },
  change: { color: colors.primary, fontFamily: 'InterBold', fontSize: 13 },
  pressed: { opacity: 0.7 },
  safeArea: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  sheet: {
    width: '100%', maxWidth: 480, maxHeight: '90%', borderRadius: 16,
    padding: 24, backgroundColor: colors.background,
  },
  title: { fontFamily: 'InterBold', fontSize: 22, color: colors.primary, marginBottom: 12 },
  description: { fontFamily: 'InterBold', color: '#555', fontSize: 13, lineHeight: 20, marginBottom: 8 },
  options: { flexGrow: 0 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1,
    borderColor: colors.border, borderRadius: 10, padding: 14,
    marginBottom: 8, minHeight: 68, backgroundColor: colors.background,
  },
  selected: { borderColor: colors.primary, borderWidth: 2 },
  optionTitle: { fontFamily: 'InterBold', fontSize: 14, color: colors.text },
  error: { fontFamily: 'InterBold', color: colors.error, fontSize: 13, lineHeight: 20, marginTop: 8 },
  cancel: {
    minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 12,
    backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 16,
  },
  cancelText: { fontFamily: 'InterBold', fontSize: 14, color: colors.background },
  dimmed: { opacity: 0.5 },
});
