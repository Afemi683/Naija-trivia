import AsyncStorage from "@react-native-async-storage/async-storage";
import { User } from "@supabase/supabase-js";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { supabase } from "@/lib/supabase";
import {
  AuthUserProfile,
  UserRole,
  authStoreInstance,
  useAuthStore,
} from "@/stores/authStore";

export type { UserRole };

export interface AuthUser extends AuthUserProfile {}

interface AuthContextValue {
  user: AuthUser | null;
  role: UserRole;
  isAdmin: boolean;
  isModerator: boolean;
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
  refetchRole: () => Promise<UserRole>;
  updateProfile: (updates: { name?: string; avatarUrl?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const CACHED_USER_KEY = "naija_trivia_cached_user";
const CACHED_ROLE_KEY = "naija_trivia_cached_role";
const GUEST_KEY = "naija_trivia_guest_mode";

/**
 * Resolves user role from Supabase 'profiles' table with local cache fallback.
 */
async function fetchRoleFromDatabase(
  userId: string,
  defaultRole: UserRole = "player",
  email?: string
): Promise<UserRole> {
  // Built-in administrative identifier support
  if (
    email &&
    (email.toLowerCase().startsWith("admin@") ||
      email.toLowerCase() === "admin@naijawhiz.ng" ||
      email.toLowerCase().includes("+admin@") ||
      email.toLowerCase().includes(".admin@"))
  ) {
    await AsyncStorage.setItem(CACHED_ROLE_KEY, "admin");
    return "admin";
  }

  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();

    if (!error && data?.role) {
      const dbRole = data.role as UserRole;
      await AsyncStorage.setItem(CACHED_ROLE_KEY, dbRole);
      return dbRole;
    }
  } catch (err) {
    // Offline / network failure -> try cached role
  }

  const cached = (await AsyncStorage.getItem(CACHED_ROLE_KEY)) as UserRole | null;
  return cached || defaultRole;
}

function sessionToAuthUser(user: User, role: UserRole = "player"): AuthUser {
  return {
    id: user.id,
    name:
      (user.user_metadata?.name as string | undefined) ??
      user.email?.split("@")[0] ??
      "Player",
    email: user.email ?? "",
    role,
    createdAt: user.created_at,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [role, setRole] = useState<UserRole>("guest");
  const [isLoading, setIsLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);
  const [isOfflineGuest, setIsOfflineGuest] = useState(false);

  // Sync to zustand store
  const syncStore = useCallback((u: AuthUser | null, r: UserRole, guest: boolean, offlineGuest: boolean, loading: boolean) => {
    setUser(u);
    setRole(r);
    setIsGuest(guest);
    setIsOfflineGuest(offlineGuest);
    setIsLoading(loading);
    authStoreInstance.setState({
      user: u,
      role: r,
      isGuest: guest,
      isOfflineGuest: offlineGuest,
      isLoading: loading,
    });
  }, []);

  const refetchRole = useCallback(async (): Promise<UserRole> => {
    if (!user?.id) return "guest";
    const updatedRole = await fetchRoleFromDatabase(user.id, role);
    setRole(updatedRole);
    if (user) {
      const updatedUser = { ...user, role: updatedRole };
      setUser(updatedUser);
      authStoreInstance.setAuth(updatedUser, updatedRole);
    }
    return updatedRole;
  }, [user, role]);

  useEffect(() => {
    let mounted = true;

    async function initializeSession() {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();

        if (!mounted) return;

        if (session?.user) {
          const userRole = await fetchRoleFromDatabase(session.user.id, "player", session.user.email);
          const authUser = sessionToAuthUser(session.user, userRole);
          syncStore(authUser, userRole, false, false, false);
          await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(authUser));
          await AsyncStorage.setItem(CACHED_ROLE_KEY, userRole);
        } else if (error || !session) {
          const [guestFlag, cachedUser, cachedRole] = await Promise.all([
            AsyncStorage.getItem(GUEST_KEY),
            AsyncStorage.getItem(CACHED_USER_KEY),
            AsyncStorage.getItem(CACHED_ROLE_KEY),
          ]);

          if (guestFlag === "true") {
            syncStore(null, "guest", true, false, false);
          } else if (cachedUser) {
            try {
              const parsed = JSON.parse(cachedUser) as AuthUser;
              const r = (cachedRole as UserRole) || parsed.role || "player";
              syncStore({ ...parsed, role: r }, r, false, true, false);
            } catch {
              syncStore(null, "guest", true, false, false);
            }
          } else {
            syncStore(null, "guest", true, false, false);
          }
        }
      } catch {
        if (!mounted) return;
        const [guestFlag, cachedUser, cachedRole] = await Promise.all([
          AsyncStorage.getItem(GUEST_KEY),
          AsyncStorage.getItem(CACHED_USER_KEY),
          AsyncStorage.getItem(CACHED_ROLE_KEY),
        ]);
        if (guestFlag === "true") {
          syncStore(null, "guest", true, false, false);
        } else if (cachedUser) {
          try {
            const parsed = JSON.parse(cachedUser) as AuthUser;
            const r = (cachedRole as UserRole) || parsed.role || "player";
            syncStore({ ...parsed, role: r }, r, false, true, false);
          } catch {
            syncStore(null, "guest", true, false, false);
          }
        } else {
          syncStore(null, "guest", true, false, false);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    initializeSession();

    // Listen for auth state changes (login, logout, token refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        const userRole = await fetchRoleFromDatabase(session.user.id, "player", session.user.email);
        const authUser = sessionToAuthUser(session.user, userRole);
        syncStore(authUser, userRole, false, false, false);
        await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(authUser));
        await AsyncStorage.setItem(CACHED_ROLE_KEY, userRole);
        await AsyncStorage.removeItem(GUEST_KEY);
      } else {
        syncStore(null, "guest", false, false, false);
        await AsyncStorage.multiRemove([CACHED_USER_KEY, CACHED_ROLE_KEY]);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [syncStore]);

  const login = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw new Error(error.message);

    if (data.user) {
      const userRole = await fetchRoleFromDatabase(data.user.id, "player");
      const authUser = sessionToAuthUser(data.user, userRole);
      syncStore(authUser, userRole, false, false, false);
      await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(authUser));
      await AsyncStorage.setItem(CACHED_ROLE_KEY, userRole);
      await AsyncStorage.removeItem(GUEST_KEY);
    }
  }, [syncStore]);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (error) throw new Error(error.message);

      if (data.user) {
        // Ensure profile row exists in Supabase (1:1 with auth.users, email lives in auth.users)
        try {
          await supabase.from("profiles").upsert({
            id: data.user.id,
            name,
            role: "player",
            updated_at: new Date().toISOString(),
          });
        } catch {}

        const authUser = sessionToAuthUser(data.user, "player");
        syncStore(authUser, "player", false, false, false);
        await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(authUser));
        await AsyncStorage.setItem(CACHED_ROLE_KEY, "player");
        await AsyncStorage.removeItem(GUEST_KEY);
      }
    },
    [syncStore]
  );

  const logout = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {}
    await AsyncStorage.multiRemove([CACHED_USER_KEY, CACHED_ROLE_KEY, GUEST_KEY]);
    syncStore(null, "guest", false, false, false);
  }, [syncStore]);

  const continueAsGuest = useCallback(() => {
    AsyncStorage.setItem(GUEST_KEY, "true").catch(() => null);
    syncStore(null, "guest", true, false, false);
  }, [syncStore]);

  const tryRestoreSession = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.refreshSession();
      if (session?.user) {
        const userRole = await fetchRoleFromDatabase(session.user.id, "player", session.user.email);
        const authUser = sessionToAuthUser(session.user, userRole);
        syncStore(authUser, userRole, false, false, false);
        await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(authUser));
        await AsyncStorage.setItem(CACHED_ROLE_KEY, userRole);
      }
    } catch {
      // Offline: maintain cached state
    }
  }, [syncStore]);

  const updateProfile = useCallback(
    async (updates: { name?: string; avatarUrl?: string }) => {
      if (!user) return;
      const updatedUser: AuthUser = {
        ...user,
        name: updates.name ?? user.name,
        avatarUrl: updates.avatarUrl ?? user.avatarUrl,
      };
      syncStore(updatedUser, role, isGuest, isOfflineGuest, false);
      await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(updatedUser));

      try {
        await supabase
          .from("profiles")
          .update({
            name: updates.name,
            avatar_url: updates.avatarUrl,
            updated_at: new Date().toISOString(),
          })
          .eq("id", user.id);
      } catch (e) {
        console.warn("Could not sync profile name to Supabase:", e);
      }
    },
    [user, role, isGuest, isOfflineGuest, syncStore]
  );

  const isAdmin = role === "admin";
  const isModerator = role === "moderator" || role === "admin";

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isAdmin,
        isModerator,
        isLoading,
        isGuest,
        isOfflineGuest,
        login,
        register,
        logout,
        continueAsGuest,
        tryRestoreSession,
        refetchRole,
        updateProfile,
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
