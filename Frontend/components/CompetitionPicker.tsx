import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCompetition } from '@/contexts/CompetitionContext';
import { EVENTS } from '@/data/season';
import { colors } from '@/styles/common';
import { useFonts } from 'expo-font';
import Feather from '@expo/vector-icons/Feather';

export default function CompetitionPicker() {
  useFonts({
    InterBold: require('../assets/fonts/Inter_18pt-Bold.ttf'),
  });
  const { regionalCode, switchCompetition } = useCompetition();
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const progress = useRef(new Animated.Value(0)).current;
  const [contentHeight, setContentHeight] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (active) setReduceMotion(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: reduceMotion ? 0 : visible ? 340 : 260,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [visible, reduceMotion, progress]);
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

  return <View style={styles.container}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Competition: ${current?.label ?? regionalCode}. Change competition`}
      accessibilityHint="Choose a competition without signing out"
      accessibilityState={{ expanded: visible, disabled: saving !== null }}
      disabled={saving !== null}
      onPress={() => { setError(null); setVisible(!visible); }}
      style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
    >
      <View style={styles.triggerLabel}>
        <Text style={styles.eyebrow}>Competition</Text>
        <Text style={styles.current}>{current?.label ?? regionalCode}</Text>
      </View>
      <Animated.View style={[styles.chevron, {
        transform: [{ rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }],
      }]}>
        <Feather name="chevron-down" size={20} color="#0071BC" />
      </Animated.View>
    </Pressable>
    <Animated.View
      style={{ height: Animated.multiply(progress, contentHeight), overflow: 'hidden' }}
      pointerEvents={visible && saving === null ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
    <Animated.View
      onLayout={event => setContentHeight(event.nativeEvent.layout.height)}
      style={[styles.dropdown, {
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }],
      }]}
    >
      <ScrollView style={styles.options} nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {EVENTS.map(event => <Pressable
          key={event.code}
          accessibilityRole="button"
          accessibilityLabel={event.label}
          accessibilityState={{ selected: event.code === regionalCode, disabled: saving !== null, busy: saving === event.code }}
          disabled={!visible || saving !== null}
          onPress={() => void select(event.code)}
          style={({ pressed }) => [styles.option, event.code === regionalCode && styles.selected, pressed && styles.pressed]}
        >
          <Text style={[styles.optionTitle, event.code === regionalCode && styles.selectedTitle]}>{event.label}</Text>
          {saving === event.code ? <ActivityIndicator color={colors.primary} /> : event.code === regionalCode ? <View style={styles.check}><Feather name="check" size={15} color="#fff" /></View> : <View style={styles.radio} />}
        </Pressable>)}
      </ScrollView>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {saving && <Text accessibilityLiveRegion="polite" style={styles.description}>Switching competition…</Text>}
    </Animated.View>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  container: {
    width: '100%', marginBottom: 24, backgroundColor: '#fff',
    borderRadius: 12, borderWidth: 1, borderColor: '#CBD7E0', overflow: 'hidden',
  },
  trigger: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, minHeight: 64 },
  triggerLabel: { flex: 1, gap: 3 },
  eyebrow: { color: '#687687', fontFamily: 'InterBold', fontSize: 12 },
  current: { color: '#1A2233', fontFamily: 'InterBold', fontSize: 15, lineHeight: 21 },
  chevron: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: '#F1F7FC' },
  dropdown: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 6, borderTopWidth: 1, borderTopColor: '#E6EDF2' },
  options: { flexGrow: 0, maxHeight: 300 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    borderRadius: 8, paddingVertical: 10, paddingHorizontal: 10, minHeight: 44,
    marginBottom: 2, borderWidth: 1, borderColor: 'transparent',
  },
  selected: { backgroundColor: '#EAF5FC', borderColor: '#C6E3F7' },
  optionTitle: { flex: 1, fontFamily: 'InterBold', fontSize: 14, lineHeight: 20, color: '#1A2233' },
  selectedTitle: { color: '#0071BC' },
  check: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#0071BC', alignItems: 'center', justifyContent: 'center' },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#CBD7E0' },
  error: { fontFamily: 'InterBold', color: colors.error, fontSize: 13, lineHeight: 20, padding: 8 },
  description: { fontFamily: 'InterBold', color: '#555', fontSize: 13, padding: 8 },
});
