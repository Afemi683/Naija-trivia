import AsyncStorage from "@react-native-async-storage/async-storage";
import { Session, User } from "@supabase/supabase-js";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { supabase } from "@/lib/supabase";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isGuest: boolean;
  /** True when operating in offline/cached mode (no live session). */
  isOfflineGuest: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  continueAsGuest: () => void;
  /** Attempt to refresh session (called on reconnect). */
  tryRestoreSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const CACHED_USER_KEY = "naija_trivia_cached_user";
const GUEST_KEY = "naija_trivia_guest_mode";

function sessionToAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    name:
      (user.user_metadata?.name as string | undefined) ??
      user.email?.split("@")[0] ??
      "Player",
    email: user.email ?? "",
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);
  const [isOfflineGuest, setIsOfflineGuest] = useState(false);

  useEffect(() => {
    let mounted = true;

    // 1. Try to get existing session (Supabase persists via AsyncStorage)
    supabase.auth
      .getSession()
      .then(async ({ data: { session }, error }) => {
        if (!mounted) return;

        if (session?.user) {
          const authUser = sessionToAuthUser(session.user);
          setUser(authUser);
          setIsGuest(false);
          setIsOfflineGuest(false);
          // Cache for offline use
          await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(authUser));
        } else if (error || !session) {
          // Network error or no session — check guest flag then local cache
          const [guestFlag, cachedUser] = await Promise.all([
            AsyncStorage.getItem(GUEST_KEY),
            AsyncStorage.getItem(CACHED_USER_KEY),
          ]);

          if (guestFlag === "true") {
            setIsGuest(true);
          } else if (cachedUser) {
            try {
              setUser(JSON.parse(cachedUser) as AuthUser);
              setIsOfflineGuest(true); // Online session failed but have cached user
            } catch {
              // Corrupt cache — ignore
            }
          }
        } else {
          // No session, check guest flag
          const guestFlag = await AsyncStorage.getItem(GUEST_KEY);
          if (guestFlag === "true") {
            setIsGuest(true);
          }
        }
      })
      .catch(async () => {
        if (!mounted) return;
        // Offline fallback
        const [guestFlag, cachedUser] = await Promise.all([
          AsyncStorage.getItem(GUEST_KEY),
          AsyncStorage.getItem(CACHED_USER_KEY),
        ]);
        if (guestFlag === "true") {
          setIsGuest(true);
        } else if (cachedUser) {
          try {
            setUser(JSON.parse(cachedUser) as AuthUser);
            setIsOfflineGuest(true);
          } catch {
            // ignore
          }
        }
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    // 2. Listen for auth state changes (login/logout/refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        const authUser = sessionToAuthUser(session.user);
        setUser(authUser);
        setIsGuest(false);
        setIsOfflineGuest(false);
        await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(authUser));
        await AsyncStorage.removeItem(GUEST_KEY);
      } else {
        // Signed out
        setUser(null);
        setIsOfflineGuest(false);
        await AsyncStorage.removeItem(CACHED_USER_KEY);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw new Error(error.message);
    await AsyncStorage.removeItem(GUEST_KEY);
    setIsGuest(false);
    setIsOfflineGuest(false);
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (error) throw new Error(error.message);
      await AsyncStorage.removeItem(GUEST_KEY);
      setIsGuest(false);
      setIsOfflineGuest(false);
    },
    []
  );

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    await AsyncStorage.multiRemove([CACHED_USER_KEY, GUEST_KEY]);
    setUser(null);
    setIsGuest(false);
    setIsOfflineGuest(false);
  }, []);

  const continueAsGuest = useCallback(() => {
    AsyncStorage.setItem(GUEST_KEY, "true").catch(() => null);
    setIsGuest(true);
    setIsOfflineGuest(false);
  }, []);

  const tryRestoreSession = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.refreshSession();
      if (session?.user) {
        const authUser = sessionToAuthUser(session.user);
        setUser(authUser);
        setIsGuest(false);
        setIsOfflineGuest(false);
        await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(authUser));
      }
    } catch {
      // Still offline — leave cached state as-is
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isGuest,
        isOfflineGuest,
        login,
        register,
        logout,
        continueAsGuest,
        tryRestoreSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
