import { supabase } from '@/lib/supabase';
import { loadPushNotifications } from '@/lib/notifications';
import type { Session, User } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';

type AuthResult = Promise<{ error: Error | null }>;

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => AuthResult;
  signUp: (
    email: string,
    password: string,
    username: string,
    teamNumber: number | null,
  ) => AuthResult;
  signOut: () => Promise<void>;
}

export const registerPushToken = async (
  userId: string,
  fallbackUsername?: string,
): Promise<void> => {
  // The shared loader skips web and Expo Go before importing notifications.
  if (!userId || Platform.OS === 'web') return;

  try {
    const Notifications = await loadPushNotifications();
    if (!Notifications) return;
    const Device = await import('expo-device');

    if (!Device.isDevice) return;

    // Android 13 does not display the notification permission prompt until at
    // least one channel exists.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    const finalStatus = existingStatus === 'granted'
      ? existingStatus
      : (await Notifications.requestPermissionsAsync()).status;

    if (finalStatus !== 'granted') return;

    const configuredProjectId =
      Constants.easConfig?.projectId ??
      Constants.expoConfig?.extra?.eas?.projectId;
    const projectId = typeof configuredProjectId === 'string'
      ? configuredProjectId.trim()
      : '';

    if (!projectId) {
      console.warn('Push notifications are disabled: EAS projectId is missing.');
      return;
    }

    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId,
    });

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('username')
      .eq('id', userId)
      .maybeSingle();

    if (profileError) {
      console.warn('Could not load the username while registering push notifications:', profileError.message);
    }

    const profileUsername = typeof profile?.username === 'string'
      ? profile.username.trim()
      : '';
    const username = profileUsername || fallbackUsername?.trim() || 'unknown';

    const { error } = await supabase.from('push_tokens').upsert({
      user_id: userId,
      username,
      token: tokenData.data,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });

    if (error) {
      throw error;
    }
  } catch (error) {
    // Push registration should never prevent a user from signing in.
    console.warn(
      'Push notification registration failed:',
      error instanceof Error ? error.message : error,
    );
  }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let receivedAuthEvent = false;

    const applySession = (nextSession: Session | null) => {
      if (!active) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    };

    // Subscribe before reading the initial session so a sign-in or sign-out
    // cannot occur in the gap and then be overwritten by a stale read.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        receivedAuthEvent = true;
        applySession(nextSession);

        if (
          (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') &&
          nextSession?.user
        ) {
          const metadataUsername = typeof nextSession.user.user_metadata?.username === 'string'
            ? nextSession.user.user_metadata.username
            : nextSession.user.email?.split('@')[0];
          void registerPushToken(nextSession.user.id, metadataUsername);
        }
      },
    );

    void supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;

        if (error) {
          console.warn('Could not restore the saved session:', error.message);
        }

        if (!receivedAuthEvent) {
          applySession(data.session);
        } else {
          setLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.warn(
          'Could not restore the saved session:',
          error instanceof Error ? error.message : error,
        );
        setLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const updateAutoRefresh = (state: string) => {
      if (state === 'active') {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    };

    updateAutoRefresh(AppState.currentState ?? 'unknown');
    const appStateSubscription = AppState.addEventListener(
      'change',
      updateAutoRefresh,
    );

    return () => {
      appStateSubscription.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const normalizedEmail = email.trim();
    if (!normalizedEmail) return { error: new Error('Email is required.') };
    if (!password) return { error: new Error('Password is required.') };

    const { error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    return { error };
  }, []);

  const signUp = useCallback(async (
    email: string,
    password: string,
    username: string,
    teamNumber: number | null,
  ) => {
    const normalizedEmail = email.trim();
    const normalizedUsername = username.trim();

    if (!normalizedEmail) return { error: new Error('Email is required.') };
    if (!password) return { error: new Error('Password is required.') };
    if (!normalizedUsername) return { error: new Error('Username is required.') };
    if (
      teamNumber !== null &&
      (!Number.isInteger(teamNumber) || teamNumber <= 0)
    ) {
      return { error: new Error('Team number must be a positive whole number.') };
    }

    const { error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          username: normalizedUsername,
          team_number: teamNumber,
        },
      },
    });
    return { error };
  }, []);

  const signOut = useCallback(async () => {
    const userId = session?.user.id;

    if (userId) {
      const { error: tokenError } = await supabase
        .from('push_tokens')
        .delete()
        .eq('user_id', userId);

      if (tokenError) {
        // Continue signing out even if notification cleanup is unavailable.
        console.warn('Could not unregister push notifications:', tokenError.message);
      }
    }

    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, [session?.user.id]);

  const contextValue = useMemo<AuthContextType>(() => ({
    session,
    user,
    loading,
    signIn,
    signUp,
    signOut,
  }), [loading, session, signIn, signOut, signUp, user]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * @returns {AuthContextType}
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
