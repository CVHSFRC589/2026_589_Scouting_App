import React, { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Session, User } from '@supabase/supabase-js'
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';

interface AuthContextType {
  session: Session | null
  user: User | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error: any }>
signUp: (email: string, password: string, username: string, teamNumber: number | null) => Promise<{ error: any }>
  signOut: () => Promise<void>
}
export const registerPushToken = async (userId: string) => {
  // console.log('registerPushToken called, isDevice:', Device.isDevice);
  
  if (!Device.isDevice) return;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  // console.log('Permission status:', existingStatus);

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    // console.log('Permission denied');
    return;
  }

  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: process.env.EXPO_PUBLIC_PROJECT_ID!,
    });
    // console.log('Token generated:', tokenData.data);

    const { error } = await supabase.from('push_tokens').upsert({
      user_id: userId,
      username: (await supabase.from('profiles').select('username').eq('id', userId).single()).data?.username ?? 'unknown',
      token: tokenData.data,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });

    if (error) console.log('Supabase upsert error:', error);
    // else console.log('Token saved successfully');
  } catch (err) {
    //console.error('getExpoPushTokenAsync failed:', err);
  }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

 useEffect(() => {
      supabase.auth.getSession().then(({ data: { session } }) => {
        setSession(session)
        setUser(session?.user ?? null)
        setLoading(false)
      })

      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        (_event, session) => {
          setSession(session)
          setUser(session?.user ?? null)

          // console.log('Auth event:', _event, session?.user?.email);

          if (_event === 'SIGNED_IN' && session?.user) {
            // console.log('Registering push token for:', session.user.email);
            registerPushToken(session.user.id);
          }
        }
      )

      return () => {
        subscription.unsubscribe()
      }
    }, [])

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    return { error }
  }

  const signUp = async (email: string, password: string, username: string, teamNumber: number | null) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username,
          team_number: teamNumber,
        },
      },
    })
    return { error }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider value={{ session, user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

/**
 * @returns {AuthContextType}
 */
export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}