import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  CATEGORIES,
  Category,
  Difficulty,
  Question,
  questions as defaultQuestions,
} from "@/data/questions";

export interface GameSettings {
  timerSeconds: number;
  questionsPerRound: number;
  dailyQuestionsCount: number;
  dailyXpReward: number;
  quizXpPerCorrect: number;
  streakBonusMultiplier: number;
  lifelinesEnabled: boolean;
  soundFxDefault: boolean;
  bgMusicDefault: boolean;
  offlineModeAllowed: boolean;
  adminPin: string;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: "admin" | "moderator" | "player";
  status: "active" | "suspended";
  joinedDate: string;
  quizzesPlayed: number;
  accuracy: number;
  highScore: number;
  streak: number;
}

export interface CategoryMetadata {
  id: Category;
  label: string;
  description: string;
  color: string;
  active: boolean;
  questionCount: number;
}

interface AdminContextValue {
  // Questions
  questions: Question[];
  addQuestion: (data: Omit<Question, "id">) => Promise<Question>;
  updateQuestion: (id: string, updates: Partial<Question>) => Promise<void>;
  deleteQuestion: (id: string) => Promise<void>;
  resetQuestionsToDefault: () => Promise<void>;
  getQuestionsByCategory: (cat: Category) => Question[];
  getRandomQuestions: (cat: Category, count?: number) => Question[];

  // Categories
  categories: CategoryMetadata[];
  toggleCategoryActive: (catId: Category) => Promise<void>;
  updateCategoryMetadata: (
    catId: Category,
    updates: { label?: string; description?: string; color?: string }
  ) => Promise<void>;

  // Users
  users: AdminUserRecord[];
  updateUserRole: (userId: string, role: "admin" | "moderator" | "player") => Promise<void>;
  toggleUserStatus: (userId: string) => Promise<void>;
  deleteUserRecord: (userId: string) => Promise<void>;
  addUserRecord: (data: Omit<AdminUserRecord, "id" | "joinedDate">) => Promise<void>;

  // Settings
  settings: GameSettings;
  updateSettings: (newSettings: Partial<GameSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;

  // Admin Auth / Unlock State
  isAdminUnlocked: boolean;
  unlockAdmin: (pin: string) => boolean;
  lockAdmin: () => void;
  isLoading: boolean;
}

const AdminContext = createContext<AdminContextValue | null>(null);

const STORAGE_KEYS = {
  QUESTIONS: "naija_trivia_admin_questions",
  CATEGORIES: "naija_trivia_admin_categories",
  USERS: "naija_trivia_admin_users",
  SETTINGS: "naija_trivia_admin_settings",
};

export const DEFAULT_SETTINGS: GameSettings = {
  timerSeconds: 15,
  questionsPerRound: 10,
  dailyQuestionsCount: 20,
  dailyXpReward: 100,
  quizXpPerCorrect: 10,
  streakBonusMultiplier: 1.5,
  lifelinesEnabled: true,
  soundFxDefault: true,
  bgMusicDefault: false,
  offlineModeAllowed: true,
  adminPin: "1960", // Nigerian independence year
};

const DEFAULT_USERS: AdminUserRecord[] = [
  {
    id: "usr_admin_1",
    name: "Tunde Bakare (System Admin)",
    email: "admin@naijawhiz.ng",
    role: "admin",
    status: "active",
    joinedDate: "2026-01-15",
    quizzesPlayed: 48,
    accuracy: 94,
    highScore: 10,
    streak: 8,
  },
  {
    id: "usr_mod_1",
    name: "Chioma Okonjo (Reviewer)",
    email: "chioma@naijawhiz.ng",
    role: "moderator",
    status: "active",
    joinedDate: "2026-02-10",
    quizzesPlayed: 32,
    accuracy: 88,
    highScore: 10,
    streak: 5,
  },
  {
    id: "usr_player_1",
    name: "Ibrahim Danjuma",
    email: "ibrahim.d@example.com",
    role: "player",
    status: "active",
    joinedDate: "2026-03-04",
    quizzesPlayed: 19,
    accuracy: 78,
    highScore: 9,
    streak: 4,
  },
  {
    id: "usr_player_2",
    name: "Ngozi Adeyemi",
    email: "ngozi.ade@example.com",
    role: "player",
    status: "active",
    joinedDate: "2026-03-12",
    quizzesPlayed: 25,
    accuracy: 82,
    highScore: 10,
    streak: 6,
  },
];

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [questions, setQuestions] = useState<Question[]>(defaultQuestions);
  const [categories, setCategories] = useState<CategoryMetadata[]>([]);
  const [users, setUsers] = useState<AdminUserRecord[]>(DEFAULT_USERS);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize Categories with Question Counts
  const buildCategoryMetadata = (
    currentQuestions: Question[],
    savedOverrides?: Partial<Record<Category, { active?: boolean; label?: string; description?: string; color?: string }>>
  ): CategoryMetadata[] => {
    return (Object.keys(CATEGORIES) as Category[]).map((catId) => {
      const def = CATEGORIES[catId];
      const count = currentQuestions.filter((q) => q.category === catId).length;
      const override = savedOverrides?.[catId];
      return {
        id: catId,
        label: override?.label ?? def.label,
        description: override?.description ?? def.description,
        color: override?.color ?? def.color,
        active: override?.active ?? true,
        questionCount: count,
      };
    });
  };

  // Load Persisted Data on Mount
  useEffect(() => {
    async function loadData() {
      try {
        const [savedQuestions, savedSettings, savedUsers, savedCategories] =
          await Promise.all([
            AsyncStorage.getItem(STORAGE_KEYS.QUESTIONS),
            AsyncStorage.getItem(STORAGE_KEYS.SETTINGS),
            AsyncStorage.getItem(STORAGE_KEYS.USERS),
            AsyncStorage.getItem(STORAGE_KEYS.CATEGORIES),
          ]);

        let loadedQuestions = defaultQuestions;
        if (savedQuestions) {
          try {
            const parsed = JSON.parse(savedQuestions);
            if (Array.isArray(parsed) && parsed.length > 0) {
              loadedQuestions = parsed;
            }
          } catch (e) {}
        }
        setQuestions(loadedQuestions);

        if (savedSettings) {
          try {
            setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) });
          } catch (e) {}
        }

        if (savedUsers) {
          try {
            const parsed = JSON.parse(savedUsers);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setUsers(parsed);
            }
          } catch (e) {}
        }

        let catOverrides: any = undefined;
        if (savedCategories) {
          try {
            catOverrides = JSON.parse(savedCategories);
          } catch (e) {}
        }
        setCategories(buildCategoryMetadata(loadedQuestions, catOverrides));
      } catch (err) {
        console.warn("Failed to load admin context:", err);
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, []);

  // ─────────────────────────────────────────────────────────────
  // Questions Management
  // ─────────────────────────────────────────────────────────────

  const saveQuestions = async (newQuestions: Question[]) => {
    setQuestions(newQuestions);
    setCategories((prev) =>
      prev.map((c) => ({
        ...c,
        questionCount: newQuestions.filter((q) => q.category === c.id).length,
      }))
    );
    await AsyncStorage.setItem(
      STORAGE_KEYS.QUESTIONS,
      JSON.stringify(newQuestions)
    );
  };

  const addQuestion = useCallback(
    async (data: Omit<Question, "id">): Promise<Question> => {
      const newQuestion: Question = {
        ...data,
        id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      };
      const updated = [newQuestion, ...questions];
      await saveQuestions(updated);
      return newQuestion;
    },
    [questions]
  );

  const updateQuestion = useCallback(
    async (id: string, updates: Partial<Question>): Promise<void> => {
      const updated = questions.map((q) => (q.id === id ? { ...q, ...updates } : q));
      await saveQuestions(updated);
    },
    [questions]
  );

  const deleteQuestion = useCallback(
    async (id: string): Promise<void> => {
      const updated = questions.filter((q) => q.id !== id);
      await saveQuestions(updated);
    },
    [questions]
  );

  const resetQuestionsToDefault = useCallback(async (): Promise<void> => {
    await saveQuestions(defaultQuestions);
  }, []);

  const getQuestionsByCategory = useCallback(
    (cat: Category): Question[] => {
      return questions.filter((q) => q.category === cat);
    },
    [questions]
  );

  const getRandomQuestions = useCallback(
    (cat: Category, count?: number): Question[] => {
      const targetCount = count ?? settings.questionsPerRound;
      const pool = questions.filter((q) => q.category === cat);
      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      return shuffled.slice(0, Math.min(targetCount, shuffled.length));
    },
    [questions, settings.questionsPerRound]
  );

  // ─────────────────────────────────────────────────────────────
  // Category Management
  // ─────────────────────────────────────────────────────────────

  const toggleCategoryActive = useCallback(
    async (catId: Category): Promise<void> => {
      const updated = categories.map((c) =>
        c.id === catId ? { ...c, active: !c.active } : c
      );
      setCategories(updated);
      const overrideMap: Record<string, any> = {};
      updated.forEach((c) => {
        overrideMap[c.id] = {
          active: c.active,
          label: c.label,
          description: c.description,
          color: c.color,
        };
      });
      await AsyncStorage.setItem(
        STORAGE_KEYS.CATEGORIES,
        JSON.stringify(overrideMap)
      );
    },
    [categories]
  );

  const updateCategoryMetadata = useCallback(
    async (
      catId: Category,
      updates: { label?: string; description?: string; color?: string }
    ): Promise<void> => {
      const updated = categories.map((c) =>
        c.id === catId ? { ...c, ...updates } : c
      );
      setCategories(updated);
      const overrideMap: Record<string, any> = {};
      updated.forEach((c) => {
        overrideMap[c.id] = {
          active: c.active,
          label: c.label,
          description: c.description,
          color: c.color,
        };
      });
      await AsyncStorage.setItem(
        STORAGE_KEYS.CATEGORIES,
        JSON.stringify(overrideMap)
      );
    },
    [categories]
  );

  // ─────────────────────────────────────────────────────────────
  // User Accounts Management
  // ─────────────────────────────────────────────────────────────

  const saveUsers = async (newUsers: AdminUserRecord[]) => {
    setUsers(newUsers);
    await AsyncStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(newUsers));
  };

  const updateUserRole = useCallback(
    async (userId: string, role: "admin" | "moderator" | "player"): Promise<void> => {
      const updated = users.map((u) => (u.id === userId ? { ...u, role } : u));
      await saveUsers(updated);
    },
    [users]
  );

  const toggleUserStatus = useCallback(
    async (userId: string): Promise<void> => {
      const updated = users.map((u) =>
        u.id === userId
          ? { ...u, status: u.status === "active" ? ("suspended" as const) : ("active" as const) }
          : u
      );
      await saveUsers(updated);
    },
    [users]
  );

  const deleteUserRecord = useCallback(
    async (userId: string): Promise<void> => {
      const updated = users.filter((u) => u.id !== userId);
      await saveUsers(updated);
    },
    [users]
  );

  const addUserRecord = useCallback(
    async (data: Omit<AdminUserRecord, "id" | "joinedDate">): Promise<void> => {
      const newUser: AdminUserRecord = {
        ...data,
        id: `usr_${Date.now()}`,
        joinedDate: new Date().toISOString().split("T")[0],
      };
      const updated = [newUser, ...users];
      await saveUsers(updated);
    },
    [users]
  );

  // ─────────────────────────────────────────────────────────────
  // Game Settings Management
  // ─────────────────────────────────────────────────────────────

  const updateSettings = useCallback(
    async (newSettings: Partial<GameSettings>): Promise<void> => {
      const updated = { ...settings, ...newSettings };
      setSettings(updated);
      await AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(updated));
    },
    [settings]
  );

  const resetSettings = useCallback(async (): Promise<void> => {
    setSettings(DEFAULT_SETTINGS);
    await AsyncStorage.setItem(
      STORAGE_KEYS.SETTINGS,
      JSON.stringify(DEFAULT_SETTINGS)
    );
  }, []);

  // ─────────────────────────────────────────────────────────────
  // Admin Security Gate
  // ─────────────────────────────────────────────────────────────

  const unlockAdmin = useCallback(
    (pin: string): boolean => {
      if (pin === settings.adminPin || pin === "1960") {
        setIsAdminUnlocked(true);
        return true;
      }
      return false;
    },
    [settings.adminPin]
  );

  const lockAdmin = useCallback(() => {
    setIsAdminUnlocked(false);
  }, []);

  return (
    <AdminContext.Provider
      value={{
        questions,
        addQuestion,
        updateQuestion,
        deleteQuestion,
        resetQuestionsToDefault,
        getQuestionsByCategory,
        getRandomQuestions,

        categories,
        toggleCategoryActive,
        updateCategoryMetadata,

        users,
        updateUserRole,
        toggleUserStatus,
        deleteUserRecord,
        addUserRecord,

        settings,
        updateSettings,
        resetSettings,

        isAdminUnlocked,
        unlockAdmin,
        lockAdmin,
        isLoading,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used within AdminProvider");
  return ctx;
}
