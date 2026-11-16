import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";

export type UserRole = "guest" | "player" | "moderator" | "admin";

export interface AuthUserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt?: string;
}

export interface AuthStoreState {
  user: AuthUserProfile | null;
  role: UserRole;
  isLoading: boolean;
  isGuest: boolean;
  isOfflineGuest: boolean;
  setAuth: (user: AuthUserProfile | null, role: UserRole) => void;
  setRole: (role: UserRole) => void;
  setLoading: (loading: boolean) => void;
  setGuestMode: (isGuest: boolean) => void;
  fetchUserRole: (userId: string) => Promise<UserRole>;
  logout: () => Promise<void>;
  reset: () => void;
}

const STORAGE_KEYS = {
  CACHED_USER: "naija_trivia_cached_user_v2",
  CACHED_ROLE: "naija_trivia_cached_role_v2",
  GUEST_MODE: "naija_trivia_guest_mode_v2",
};

type Listener = () => void;

class AuthStore {
  private state: AuthStoreState;
  private listeners: Set<Listener> = new Set();

  constructor() {
    this.state = {
      user: null,
      role: "guest",
      isLoading: true,
      isGuest: false,
      isOfflineGuest: false,
      setAuth: this.setAuth.bind(this),
      setRole: this.setRole.bind(this),
      setLoading: this.setLoading.bind(this),
      setGuestMode: this.setGuestMode.bind(this),
      fetchUserRole: this.fetchUserRole.bind(this),
      logout: this.logout.bind(this),
      reset: this.reset.bind(this),
    };

    // Auto-restore cached authentication on store creation
    this.restorePersistedAuth();
  }

  public getState = (): AuthStoreState => {
    return this.state;
  };

  public setState = (partial: Partial<AuthStoreState>) => {
    this.state = { ...this.state, ...partial };
    this.listeners.forEach((listener) => listener());
  };

  public subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private async restorePersistedAuth() {
    try {
      const [cachedUserStr, cachedRole, isGuestFlag] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.CACHED_USER),
        AsyncStorage.getItem(STORAGE_KEYS.CACHED_ROLE),
        AsyncStorage.getItem(STORAGE_KEYS.GUEST_MODE),
      ]);

      if (isGuestFlag === "true") {
        this.setState({
          user: null,
          role: "guest",
          isGuest: true,
          isLoading: false,
        });
        return;
      }

      if (cachedUserStr) {
        const parsedUser = JSON.parse(cachedUserStr) as AuthUserProfile;
        const validRole = (cachedRole as UserRole) || parsedUser.role || "player";
        this.setState({
          user: { ...parsedUser, role: validRole },
          role: validRole,
          isGuest: false,
          isOfflineGuest: true,
          isLoading: false,
        });
      } else {
        this.setState({
          user: null,
          role: "guest",
          isGuest: true,
          isLoading: false,
        });
      }
    } catch {
      this.setState({ isLoading: false });
    }
  }

  public setAuth(user: AuthUserProfile | null, role: UserRole) {
    this.setState({
      user: user ? { ...user, role } : null,
      role,
      isGuest: role === "guest",
      isOfflineGuest: false,
      isLoading: false,
    });

    if (user) {
      AsyncStorage.setItem(STORAGE_KEYS.CACHED_USER, JSON.stringify({ ...user, role }));
      AsyncStorage.setItem(STORAGE_KEYS.CACHED_ROLE, role);
      AsyncStorage.removeItem(STORAGE_KEYS.GUEST_MODE);
    } else {
      AsyncStorage.removeItem(STORAGE_KEYS.CACHED_USER);
      AsyncStorage.removeItem(STORAGE_KEYS.CACHED_ROLE);
    }
  }

  public setRole(role: UserRole) {
    const updatedUser = this.state.user ? { ...this.state.user, role } : null;
    this.setState({ role, user: updatedUser });
    AsyncStorage.setItem(STORAGE_KEYS.CACHED_ROLE, role);
    if (updatedUser) {
      AsyncStorage.setItem(STORAGE_KEYS.CACHED_USER, JSON.stringify(updatedUser));
    }
  }

  public setLoading(isLoading: boolean) {
    this.setState({ isLoading });
  }

  public setGuestMode(isGuest: boolean) {
    this.setState({
      user: null,
      role: "guest",
      isGuest,
      isOfflineGuest: false,
      isLoading: false,
    });
    if (isGuest) {
      AsyncStorage.setItem(STORAGE_KEYS.GUEST_MODE, "true");
      AsyncStorage.removeItem(STORAGE_KEYS.CACHED_USER);
      AsyncStorage.removeItem(STORAGE_KEYS.CACHED_ROLE);
    } else {
      AsyncStorage.removeItem(STORAGE_KEYS.GUEST_MODE);
    }
  }

  /**
   * Queries the Supabase 'profiles' table for the user's canonical RBAC role.
   * Gracefully falls back to 'player' if record doesn't exist yet or connection fails.
   */
  public async fetchUserRole(userId: string): Promise<UserRole> {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .single();

      if (error || !data?.role) {
        // Fallback: check user metadata or cached role
        const cachedRole = (await AsyncStorage.getItem(STORAGE_KEYS.CACHED_ROLE)) as UserRole;
        return cachedRole || "player";
      }

      const verifiedRole = data.role as UserRole;
      this.setRole(verifiedRole);
      return verifiedRole;
    } catch {
      return this.state.role || "player";
    }
  }

  public async logout() {
    try {
      await supabase.auth.signOut();
    } catch {}
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.CACHED_USER,
      STORAGE_KEYS.CACHED_ROLE,
      STORAGE_KEYS.GUEST_MODE,
    ]);
    this.setState({
      user: null,
      role: "guest",
      isGuest: false,
      isOfflineGuest: false,
      isLoading: false,
    });
  }

  public reset() {
    this.setState({
      user: null,
      role: "guest",
      isLoading: false,
      isGuest: false,
      isOfflineGuest: false,
    });
  }
}

export const authStoreInstance = new AuthStore();

/**
 * Zustand-compatible hook with selector support for React Native & Expo SDK 58.
 * Usage:
 *   const role = useAuthStore((s) => s.role);
 *   const { user, role, logout } = useAuthStore();
 */
export function useAuthStore<T = AuthStoreState>(
  selector?: (state: AuthStoreState) => T
): T {
  const state = useSyncExternalStore(
    authStoreInstance.subscribe,
    authStoreInstance.getState,
    authStoreInstance.getState
  );

  return selector ? selector(state) : (state as unknown as T);
}
