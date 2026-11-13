import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFonts } from 'expo-font';
import { supabase } from '@/lib/supabase';

// Dark enough to keep white initials readable across the palette.
const AVATAR_COLORS = ['#0071BC', '#6D3DB0', '#B23B52', '#23765B', '#A14F19', '#3D569E', '#986028', '#8C3674'];

interface Props {
  userId?: string;
  name?: string;
  fallbackName?: string;
  size?: number;
}

export default function UserAvatar({ userId, name, fallbackName = '', size = 34 }: Props) {
  useFonts({ InterBold: require('../assets/fonts/Inter_18pt-Bold.ttf') });
  const [profile, setProfile] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (!userId || name !== undefined) return;
    let active = true;
    void Promise.resolve(supabase.from('profiles').select('username').eq('id', userId).maybeSingle())
      .then(({ data, error }) => {
        if (active && !error) setProfile({ id: userId, name: data?.username ?? '' });
      }).catch(() => { /* Keep the auth-name fallback when offline. */ });
    return () => { active = false; };
  }, [userId, name]);

  const displayName = (name ?? (profile && profile.id === userId ? profile.name : '')).trim() || fallbackName.trim();
  const words = displayName.split('@')[0].split(/[\s._-]+/u).filter(Boolean);
  const initials = words.length > 1
    ? `${Array.from(words[0])[0]}${Array.from(words[words.length - 1])[0]}`.toUpperCase()
    : (Array.from(words[0] ?? '')[0] ?? '?').toUpperCase();
  // A stable user ID gives each account a color that survives relaunches and name changes.
  let hash = 0;
  for (const character of userId || displayName) hash = (Math.imul(hash, 31) + character.codePointAt(0)!) >>> 0;

  return (
    <View
      accessible={false}
      style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: AVATAR_COLORS[hash % AVATAR_COLORS.length] }]}
    >
      <Text accessible={false} maxFontSizeMultiplier={1.3} style={[styles.initials, { fontSize: size * (initials.length > 1 ? 0.36 : 0.43) }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initials: { fontFamily: 'InterBold', color: '#fff' },
});
