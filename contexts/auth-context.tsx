"use client"

import type React from "react"

import { createContext, useContext, useEffect, useState } from "react"
import type { User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"

interface AuthContextType {
  user: User | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, username: string, fullname: string, country?: string | null, phone?: string | null) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [initialLoad, setInitialLoad] = useState(true) // Add this

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
      setInitialLoad(false) // Add this
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      setUser(session?.user ?? null)
      if (!initialLoad) {
        // Only set loading false after initial load
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) throw error
  }

  const signUp = async (
    email: string, 
    password: string, 
    username: string, 
    fullname: string, 
    country?: string | null, 
    phone?: string | null
  ) => {
    console.log("🔵 Starting signUp process...");
    
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    })
    
    if (error) {
      console.error("❌ Auth signUp error:", error);
      throw error;
    }

    console.log("✅ Auth user created:", data.user?.id);

    if (data.user) {
      // Wait a bit to ensure auth user is committed to database
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Create profile with all required fields
      // NOTE: Don't pass 'id' - the trigger will auto-generate XID
      // Pass 'auth_user_id' to link with auth.users table
      const profileData: any = {
        auth_user_id: data.user.id,
        username,
        email,
        fullname: fullname || null,
        country: country || null,
        phone: phone || null,
        avatar_url: null,
      };

      console.log("🔵 Creating profile with data:", profileData);

      // Retry logic for profile creation (max 3 attempts)
      let attempts = 0;
      let insertedProfile = null;
      let profileError = null;
      
      while (attempts < 3) {
        attempts++;
        console.log(`🔄 Profile creation attempt ${attempts}/3`);
        
        const result = await supabase
          .from("profiles")
          .insert(profileData)
          .select();
        
        insertedProfile = result.data;
        profileError = result.error;
        
        if (!profileError) {
          console.log("✅ Profile created successfully:", insertedProfile);
          break;
        }
        
        console.warn(`⚠️ Attempt ${attempts} failed:`, profileError);
        
        // Wait before retry (exponential backoff)
        if (attempts < 3) {
          await new Promise(resolve => setTimeout(resolve, 500 * attempts));
        }
      }
      
      if (profileError) {
        console.error("❌ Profile creation failed after 3 attempts:", profileError);
        throw new Error(`Failed to create profile: ${profileError.message || 'Unknown error'}`);
      }
    } else {
      console.error("❌ No user data returned from signUp");
      throw new Error("No user data returned from signUp");
    }
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error

    // Remove the force redirect - let the component handle navigation
    // window.location.href = "/"
  }

  return <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
