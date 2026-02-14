import React, { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import * as Linking from 'expo-linking'

/**
 * @typedef {Object} AuthContextType
 * @property {any} session
 * @property {any} user
 * @property {boolean} loading
 * @property {(email: string, password: string) => Promise<{error: any}>} signIn
 * @property {(email: string, password: string, username: string, teamNumber: number) => Promise<{error: any}>} signUp
 * @property {() => Promise<void>} signOut
 */

/** @type {React.Context<AuthContextType | undefined>} */
const AuthContext = createContext(undefined)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Always sign out on app start to force re-login
    supabase.auth.signOut().then(() => {
      // After signing out, ensure session and user are cleared
      setSession(null)
      setUser(null)
      setLoading(false)
      
      // Now listen for auth state changes (for when user logs in)
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        (_event, session) => {
          setSession(session)
          setUser(session?.user ?? null)
        }
      )
      
      return () => {
        subscription.unsubscribe()
      }
    })
  }, [])

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    return { error }
  }

  const signUp = async (email, password, username, teamNumber) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username,
          team_number: teamNumber,
          role: 'viewer',
          // emailRedirectTo: Linking.createURL('/auth/callback'),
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