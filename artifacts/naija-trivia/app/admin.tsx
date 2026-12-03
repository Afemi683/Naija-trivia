import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAdmin, CategoryMetadata } from "@/context/AdminContext";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { CATEGORIES, Category, Difficulty, Question } from "@/data/questions";
import { useColors } from "@/hooks/useColors";
import { supabase } from "@/lib/supabase";
import {
  DifficultyMatrix,
  SyncStatus,
  syncService,
} from "@/services/SyncService";

type AdminModularTab = "overview" | "questions" | "categories" | "sync" | "users";
const QUESTION_PAGE_SIZE = 40;

interface FeedbackNotice {
  type: "success" | "info" | "warning";
  text: string;
}

export default function AdminScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { user, role, isAdmin, isLoading: authLoading } = useAuth();
  const {
    questions,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    resetQuestionsToDefault,
    categories,
    toggleCategoryActive,
    updateCategoryMetadata,
    users,
    addUserRecord,
    updateUserRole,
    toggleUserStatus,
    deleteUserRecord,
    settings,
    updateSettings,
    resetSettings,
  } = useAdmin();

  // Navigation Guard: Strict RBAC check (HCI Principle: Error Prevention & Access Control)
  useEffect(() => {
    if (!authLoading && (!user || role !== "admin")) {
      Alert.alert(
        "Unauthorized Access",
        "Administrative privileges are required to view this portal."
      );
      router.replace("/(tabs)/profile");
    }
  }, [authLoading, user, role]);

  // Active Tab & Section
  const [activeTab, setActiveTab] = useState<AdminModularTab>("overview");

  // Non-intrusive Live Feedback Banner (HCI Principle: Visibility of System Status)
  const [feedbackNotice, setFeedbackNotice] = useState<FeedbackNotice | null>(null);

  const showNotice = (type: "success" | "info" | "warning", text: string) => {
    setFeedbackNotice({ type, text });
  };

  useEffect(() => {
    if (feedbackNotice) {
      const timer = setTimeout(() => setFeedbackNotice(null), 3800);
      return () => clearTimeout(timer);
    }
  }, [feedbackNotice]);

  // Help & Documentation Modal State (HCI Principle: Help & Documentation)
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);

  // Question Bank State
  const [questionSearch, setQuestionSearch] = useState("");
  const [selectedCatFilter, setSelectedCatFilter] = useState<Category | "all">("all");
  const [selectedDiffFilter, setSelectedDiffFilter] = useState<Difficulty | "all">("all");
  const [visibleQuestionCount, setVisibleQuestionCount] = useState(QUESTION_PAGE_SIZE);

  useEffect(() => {
    setVisibleQuestionCount(QUESTION_PAGE_SIZE);
  }, [activeTab, questionSearch, selectedCatFilter, selectedDiffFilter]);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);

  // Question Form State (HCI Principle: Error Prevention with live field validation)
  const [qFormQuestion, setQFormQuestion] = useState("");
  const [qFormCategory, setQFormCategory] = useState<Category>("history");
  const [qFormDifficulty, setQFormDifficulty] = useState<Difficulty>("medium");
  const [qFormOptions, setQFormOptions] = useState<[string, string, string, string]>([
    "",
    "",
    "",
    "",
  ]);
  const [qFormCorrectIndex, setQFormCorrectIndex] = useState(0);
  const [qFormExplanation, setQFormExplanation] = useState("");
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);

  // Bulk Import State
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkRawText, setBulkRawText] = useState("");
  const [bulkResultErrors, setBulkResultErrors] = useState<string[]>([]);
  const [bulkSuccessMsg, setBulkSuccessMsg] = useState<string | null>(null);

  // Category Edit Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryMetadata | null>(null);
  const [catEditLabel, setCatEditLabel] = useState("");
  const [catEditDescription, setCatEditDescription] = useState("");
  const [catEditColor, setCatEditColor] = useState("#145C3A");

  // Difficulty Matrix State
  const [diffMatrix, setDiffMatrix] = useState<DifficultyMatrix>(syncService.getDifficultyMatrix());

  // Live Sync & Engine State
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pingLatency, setPingLatency] = useState<number | null>(null);
  const [isPinging, setIsPinging] = useState(false);

  // User Management State
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"all" | "admin" | "moderator" | "player">("all");
  const [userStatusFilter, setUserStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserRole, setNewUserRole] = useState<"admin" | "moderator" | "player">("player");

  // Load sync status
  useEffect(() => {
    syncService.getSyncStatus().then(setSyncStatus);
  }, [activeTab]);

  // Open Question Modal
  const handleOpenAddQuestion = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setEditingQuestion(null);
    setQFormQuestion("");
    setQFormCategory("history");
    setQFormDifficulty("medium");
    setQFormOptions(["", "", "", ""]);
    setQFormCorrectIndex(0);
    setQFormExplanation("");
    setIsQuestionModalOpen(true);
  };

  const handleOpenEditQuestion = (q: Question) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setEditingQuestion(q);
    setQFormQuestion(q.question);
    setQFormCategory(q.category);
    setQFormDifficulty(q.difficulty);
    setQFormOptions([q.options[0], q.options[1], q.options[2], q.options[3]]);
    setQFormCorrectIndex(q.correctIndex);
    setQFormExplanation(q.explanation ?? "");
    setIsQuestionModalOpen(true);
  };

  // Inline Validation (HCI Principle: Error Prevention)
  const isQuestionFormValid = useMemo(() => {
    return (
      qFormQuestion.trim().length >= 5 &&
      qFormOptions.every((opt) => opt.trim().length > 0) &&
      qFormCorrectIndex >= 0 &&
      qFormCorrectIndex <= 3
    );
  }, [qFormQuestion, qFormOptions, qFormCorrectIndex]);

  const handleSaveQuestion = async () => {
    if (!qFormQuestion.trim()) {
      Alert.alert("Missing Question Text", "Please enter the trivia question statement.");
      return;
    }
    const emptyOptIdx = qFormOptions.findIndex((opt) => !opt.trim());
    if (emptyOptIdx !== -1) {
      const letter = ["A", "B", "C", "D"][emptyOptIdx];
      Alert.alert("Incomplete Options", `Option ${letter} cannot be blank.`);
      return;
    }

    try {
      setIsSavingQuestion(true);
      if (editingQuestion) {
        await updateQuestion(editingQuestion.id, {
          question: qFormQuestion.trim(),
          category: qFormCategory,
          difficulty: qFormDifficulty,
          options: qFormOptions.map((o) => o.trim()) as [string, string, string, string],
          correctIndex: qFormCorrectIndex,
          explanation: qFormExplanation.trim() || undefined,
        });
        showNotice("success", "Question updated and queued for synchronization.");
      } else {
        await addQuestion({
          question: qFormQuestion.trim(),
          category: qFormCategory,
          difficulty: qFormDifficulty,
          options: qFormOptions.map((o) => o.trim()) as [string, string, string, string],
          correctIndex: qFormCorrectIndex,
          explanation: qFormExplanation.trim() || undefined,
        });
        showNotice("success", "New trivia question saved to question bank.");
      }
      setIsSavingQuestion(false);
      setIsQuestionModalOpen(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      setIsSavingQuestion(false);
      Alert.alert("Operation Failed", e?.message || "Failed to save question.");
    }
  };

  // Sample JSON Template Loader (HCI Principle: Recognition rather than Recall)
  const handleLoadSampleTemplate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const sample = [
      {
        question: "Which Nigerian city is renowned as the Coal City?",
        category: "geography",
        difficulty: "easy",
        options: ["Enugu", "Ibadan", "Calabar", "Kaduna"],
        correctIndex: 0,
        explanation: "Enugu was nicknamed the Coal City after coal was discovered at Udi Ridge in 1909.",
      },
      {
        question: "In what year was the first military coup d'état staged in Nigeria?",
        category: "history",
        difficulty: "medium",
        options: ["1960", "1966", "1975", "1979"],
        correctIndex: 1,
        explanation: "The January 15, 1966 coup led by Major Chukwuma Nzeogwu ended Nigeria's First Republic.",
      },
    ];
    setBulkRawText(JSON.stringify(sample, null, 2));
    setBulkResultErrors([]);
    setBulkSuccessMsg(null);
  };

  // Process Bulk Import
  const handleRunBulkImport = async () => {
    setBulkResultErrors([]);
    setBulkSuccessMsg(null);

    const result = syncService.parseAndValidateBulk(bulkRawText);
    if (result.errors.length > 0 && result.validQuestions.length === 0) {
      setBulkResultErrors(result.errors);
      return;
    }

    for (const q of result.validQuestions) {
      await addQuestion({
        question: q.question,
        category: q.category,
        difficulty: q.difficulty,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      });
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setBulkSuccessMsg(
      `Import complete: ${result.validQuestions.length} questions validated and saved.`
    );
    showNotice("success", `Imported ${result.validQuestions.length} questions.`);
    if (result.errors.length > 0) {
      setBulkResultErrors(result.errors);
    } else {
      setBulkRawText("");
    }
  };

  // Open Category Edit Modal
  const handleOpenEditCategory = (cat: CategoryMetadata) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setEditingCategory(cat);
    setCatEditLabel(cat.label);
    setCatEditDescription(cat.description);
    setCatEditColor(cat.color || "#145C3A");
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = async () => {
    if (!editingCategory) return;
    if (!catEditLabel.trim()) {
      Alert.alert("Missing Title", "Please provide a valid topic title.");
      return;
    }

    await updateCategoryMetadata(editingCategory.id, {
      label: catEditLabel.trim(),
      description: catEditDescription.trim(),
      color: catEditColor,
    });
    setIsCategoryModalOpen(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    showNotice("success", `Topic "${catEditLabel}" updated successfully.`);
  };

  // Export Questions to JSON
  const handleExportQuestions = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const payload = JSON.stringify(questions, null, 2);
      await Share.share({
        title: "Naija Trivia Question Bank Export",
        message: payload,
      });
      showNotice("info", "Export dialogue completed.");
    } catch (err) {
      Alert.alert("Export Error", "Could not complete sharing.");
    }
  };

  // Test Supabase Connection & Latency (HCI Principle: Visibility of System Status)
  const handleTestConnection = async () => {
    try {
      setIsPinging(true);
      const start = Date.now();
      const { error } = await supabase.from("app_settings").select("key").limit(1);
      const elapsed = Date.now() - start;
      setIsPinging(false);
      if (error) {
        setPingLatency(null);
        showNotice("warning", `Ping error: ${error.message} (${elapsed}ms)`);
      } else {
        setPingLatency(elapsed);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showNotice("success", `Supabase online. Latency: ${elapsed}ms.`);
      }
    } catch (err: any) {
      setIsPinging(false);
      setPingLatency(null);
      showNotice("warning", "Failed to reach remote server.");
    }
  };

  // Quick Accelerator: Filter by Category from Overview (HCI Principle: Flexibility & Efficiency)
  const handleJumpToCategory = (catId: Category) => {
    Haptics.selectionAsync();
    setSelectedCatFilter(catId);
    setSelectedDiffFilter("all");
    setQuestionSearch("");
    setActiveTab("questions");
  };

  // Filtered Questions
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (selectedCatFilter !== "all" && q.category !== selectedCatFilter) return false;
      if (selectedDiffFilter !== "all" && q.difficulty !== selectedDiffFilter) return false;
      if (questionSearch.trim()) {
        const query = questionSearch.toLowerCase();
        const mQ = q.question.toLowerCase().includes(query);
        const mExp = q.explanation?.toLowerCase().includes(query);
        const mOpt = q.options.some((o) => o.toLowerCase().includes(query));
        if (!mQ && !mExp && !mOpt) return false;
      }
      return true;
    });
  }, [questions, selectedCatFilter, selectedDiffFilter, questionSearch]);

  const visibleQuestions = useMemo(
    () => filteredQuestions.slice(0, visibleQuestionCount),
    [filteredQuestions, visibleQuestionCount]
  );

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (userRoleFilter !== "all" && u.role !== userRoleFilter) return false;
      if (userStatusFilter !== "all" && u.status !== userStatusFilter) return false;
      if (userSearch.trim()) {
        const q = userSearch.toLowerCase();
        return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      }
      return true;
    });
  }, [users, userSearch, userRoleFilter, userStatusFilter]);

  // Statistics Breakdown for Overview
  const stats = useMemo(() => {
    const totalQ = questions.length;
    const easyQ = questions.filter((q) => q.difficulty === "easy").length;
    const medQ = questions.filter((q) => q.difficulty === "medium").length;
    const hardQ = questions.filter((q) => q.difficulty === "hard").length;
    const activeCats = categories.filter((c) => c.active).length;
    const adminCount = users.filter((u) => u.role === "admin").length;
    const modCount = users.filter((u) => u.role === "moderator").length;
    const playerCount = users.filter((u) => u.role === "player").length;

    const catCounts: Record<Category, number> = {
      history: questions.filter((q) => q.category === "history").length,
      geography: questions.filter((q) => q.category === "geography").length,
      "current-affairs": questions.filter((q) => q.category === "current-affairs").length,
    };

    return {
      totalQ,
      easyQ,
      medQ,
      hardQ,
      activeCats,
      adminCount,
      modCount,
      playerCount,
      catCounts,
    };
  }, [questions, categories, users]);

  const isSyncCurrent = syncStatus && syncStatus.localVersion === syncStatus.remoteVersion;

  if (authLoading || !user || role !== "admin") {
    return (
      <View style={[styles.gateContainer, { backgroundColor: colors.background }]}>
        <Feather name="shield" size={48} color={colors.mutedForeground} />
        <Text style={[styles.gateTitle, { color: colors.foreground, marginTop: 16 }]}>
          Verifying Permissions...
        </Text>
      </View>
    );
  }

  const topPad = 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: topPad }]}>
      {/* Top Header with Accessible Controls */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Return to previous screen"
            style={[styles.iconButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="arrow-left" size={18} color={colors.foreground} />
          </Pressable>
          <View>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.adminStatusDot,
                  { backgroundColor: isSyncCurrent ? "#10B981" : "#F59E0B" },
                ]}
              />
              <Text
                style={[
                  styles.adminStatusLabel,
                  { color: isSyncCurrent ? "#10B981" : "#F59E0B" },
                ]}
              >
                {isSyncCurrent ? "ENGINE IN SYNC" : "UPDATE PENDING"}
              </Text>
            </View>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>
              {user?.name || "System Admin"}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {/* Help & Guide Shortcut (HCI Principle: Help & Documentation) */}
          <Pressable
            onPress={() => setIsHelpModalOpen(true)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Admin user guide and HCI tips"
            style={[styles.helpIconButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="help-circle" size={16} color={colors.primary} />
          </Pressable>

          {/* Exit Portal */}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Exit admin portal"
            style={[styles.exitBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="log-out" size={14} color={colors.foreground} />
            <Text style={[styles.exitBtnText, { color: colors.foreground }]}>Exit</Text>
          </Pressable>
        </View>
      </View>

      {/* Floating System Status Toast (HCI Principle: Visibility of System Status) */}
      {feedbackNotice && (
        <View
          style={[
            styles.feedbackBanner,
            {
              backgroundColor:
                feedbackNotice.type === "success"
                  ? "#10B981"
                  : feedbackNotice.type === "warning"
                  ? "#F59E0B"
                  : colors.primary,
            },
          ]}
        >
          <Feather
            name={
              feedbackNotice.type === "success"
                ? "check-circle"
                : feedbackNotice.type === "warning"
                ? "alert-circle"
                : "info"
            }
            size={15}
            color="#FFFFFF"
          />
          <Text style={styles.feedbackBannerText}>{feedbackNotice.text}</Text>
          <Pressable onPress={() => setFeedbackNotice(null)} hitSlop={8}>
            <Feather name="x" size={14} color="#FFFFFF" />
          </Pressable>
        </View>
      )}

      {/* 5 Modular Navigation Tabs (HCI Principle: Consistency & Standards) */}
      <View style={[styles.tabsScrollWrap, { borderBottomColor: colors.border }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {[
            { id: "overview", label: "Overview", icon: "bar-chart-2", count: null },
            { id: "questions", label: "Questions", icon: "help-circle", count: questions.length },
            { id: "categories", label: "Categories", icon: "grid", count: categories.length },
            { id: "sync", label: "Live Sync", icon: "refresh-cw", count: null },
            { id: "users", label: "Users", icon: "users", count: users.length },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  Haptics.selectionAsync();
                  setActiveTab(tab.id as AdminModularTab);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Feather
                  name={tab.icon as any}
                  size={14}
                  color={active ? "#FFFFFF" : colors.mutedForeground}
                />
                <Text
                  style={[
                    styles.tabPillText,
                    { color: active ? "#FFFFFF" : colors.mutedForeground },
                  ]}
                >
                  {tab.label}
                </Text>
                {tab.count !== null && (
                  <View
                    style={[
                      styles.tabCountPill,
                      {
                        backgroundColor: active
                          ? "rgba(255,255,255,0.25)"
                          : colors.primaryLight,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabCountText,
                        { color: active ? "#FFFFFF" : colors.primary },
                      ]}
                    >
                      {tab.count}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Tab Content */}
      <ScrollView
        contentContainerStyle={[styles.contentContainer, { paddingBottom: insets.bottom + 48 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ===================== TAB 1: EXECUTIVE OVERVIEW ===================== */}
        {activeTab === "overview" && (
          <View style={styles.sectionWrap}>
            {/* Executive Hero Banner */}
            <LinearGradient
              colors={["#145C3A", "#0B3828"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.overviewHero}
            >
              <View style={styles.overviewHeroTop}>
                <View style={styles.heroShieldWrap}>
                  <MaterialCommunityIcons name="shield-crown" size={24} color="#FDE68A" />
                </View>
                <View style={styles.heroEnginePill}>
                  <View
                    style={[
                      styles.heroEngineDot,
                      { backgroundColor: isSyncCurrent ? "#10B981" : "#F59E0B" },
                    ]}
                  />
                  <Text style={styles.heroEngineText}>
                    {isSyncCurrent ? "Engine v" + (syncStatus?.localVersion ?? 1) + ".0 Synced" : "Engine v" + (syncStatus?.localVersion ?? 1) + ".0 Pending"}
                  </Text>
                </View>
              </View>

              <Text style={styles.heroTitle}>Naija Trivia Administration</Text>
              <Text style={styles.heroSubtitle}>
                Live curriculum analytics, real-time Supabase dataset synchronization, and scholar management.
              </Text>

              {/* Quick Action Shortcuts (HCI Principle: Flexibility & Efficiency of Use) */}
              <View style={styles.heroActionsRow}>
                <Pressable
                  onPress={handleOpenAddQuestion}
                  hitSlop={6}
                  style={styles.heroActionBtn}
                >
                  <Feather name="plus-circle" size={14} color="#FFFFFF" />
                  <Text style={styles.heroActionBtnText}>Add Question</Text>
                </Pressable>
                <Pressable
                  onPress={() => setIsBulkModalOpen(true)}
                  hitSlop={6}
                  style={[styles.heroActionBtn, { backgroundColor: "rgba(255,255,255,0.18)" }]}
                >
                  <Feather name="upload-cloud" size={14} color="#FFFFFF" />
                  <Text style={styles.heroActionBtnText}>Import JSON</Text>
                </Pressable>
                <Pressable
                  onPress={handleExportQuestions}
                  hitSlop={6}
                  style={[styles.heroActionBtn, { backgroundColor: "rgba(255,255,255,0.18)" }]}
                >
                  <Feather name="download" size={14} color="#FFFFFF" />
                  <Text style={styles.heroActionBtnText}>Export Bank</Text>
                </Pressable>
              </View>
            </LinearGradient>

            {/* Interactive 4-KPI Grid (HCI Principle: Direct Manipulation & Shortcuts) */}
            <View style={styles.kpiGrid}>
              {/* Card 1: Question Bank */}
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync();
                  setActiveTab("questions");
                }}
                style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={styles.kpiTopRow}>
                  <View style={[styles.kpiIconWrap, { backgroundColor: "#145C3A18" }]}>
                    <Feather name="help-circle" size={18} color="#145C3A" />
                  </View>
                  <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
                </View>
                <Text style={[styles.kpiNumber, { color: colors.foreground }]}>{stats.totalQ}</Text>
                <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Total Questions</Text>
                <View style={styles.kpiSubRow}>
                  <Text style={{ fontSize: 10, color: "#10B981", fontWeight: "700" }}>{stats.easyQ} Easy</Text>
                  <Text style={{ fontSize: 10, color: colors.mutedForeground }}>·</Text>
                  <Text style={{ fontSize: 10, color: "#F59E0B", fontWeight: "700" }}>{stats.medQ} Med</Text>
                  <Text style={{ fontSize: 10, color: colors.mutedForeground }}>·</Text>
                  <Text style={{ fontSize: 10, color: "#EF4444", fontWeight: "700" }}>{stats.hardQ} Hard</Text>
                </View>
              </Pressable>

              {/* Card 2: Active Categories */}
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync();
                  setActiveTab("categories");
                }}
                style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={styles.kpiTopRow}>
                  <View style={[styles.kpiIconWrap, { backgroundColor: "#3B82F618" }]}>
                    <Feather name="grid" size={18} color="#3B82F6" />
                  </View>
                  <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
                </View>
                <Text style={[styles.kpiNumber, { color: colors.foreground }]}>{stats.activeCats}</Text>
                <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Active Topics</Text>
                <Text style={[styles.kpiFooterText, { color: colors.primary }]}>
                  {categories.length} Topics configured
                </Text>
              </Pressable>

              {/* Card 3: Scholars & Admins */}
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync();
                  setActiveTab("users");
                }}
                style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={styles.kpiTopRow}>
                  <View style={[styles.kpiIconWrap, { backgroundColor: "#8B5CF618" }]}>
                    <Feather name="users" size={18} color="#8B5CF6" />
                  </View>
                  <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
                </View>
                <Text style={[styles.kpiNumber, { color: colors.foreground }]}>{users.length}</Text>
                <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Total Accounts</Text>
                <Text style={[styles.kpiFooterText, { color: "#8B5CF6" }]}>
                  {stats.adminCount} Admins · {stats.playerCount} Players
                </Text>
              </Pressable>

              {/* Card 4: Engine Status */}
              <Pressable
                onPress={handleTestConnection}
                style={[styles.kpiCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={styles.kpiTopRow}>
                  <View
                    style={[
                      styles.kpiIconWrap,
                      { backgroundColor: isSyncCurrent ? "#10B98118" : "#F59E0B18" },
                    ]}
                  >
                    <Feather
                      name="activity"
                      size={18}
                      color={isSyncCurrent ? "#10B981" : "#F59E0B"}
                    />
                  </View>
                  <Feather name="refresh-cw" size={12} color={colors.primary} />
                </View>
                <Text
                  style={[
                    styles.kpiNumber,
                    { color: isSyncCurrent ? "#10B981" : "#F59E0B" },
                  ]}
                >
                  {isPinging ? "Pinging..." : pingLatency ? `${pingLatency}ms` : isSyncCurrent ? "Online" : "Pending"}
                </Text>
                <Text style={[styles.kpiLabel, { color: colors.mutedForeground }]}>Cloud Engine</Text>
                <Text style={[styles.kpiFooterLink, { color: colors.primary }]}>
                  {isPinging ? "Checking..." : "Tap to test latency"}
                </Text>
              </Pressable>
            </View>

            {/* Curriculum Distribution with Direct Navigation (HCI Principle: Direct Manipulation) */}
            <View style={[styles.cardContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={[styles.cardTitle, { color: colors.foreground }]}>Curriculum Distribution</Text>
                  <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
                    Tap any topic to inspect its questions
                  </Text>
                </View>
                <View style={[styles.statusTag, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.statusTagText, { color: colors.primary }]}>INTERACTIVE</Text>
                </View>
              </View>

              {categories.map((c) => {
                const count = stats.catCounts[c.id] ?? 0;
                const pct = stats.totalQ > 0 ? Math.round((count / stats.totalQ) * 100) : 0;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => handleJumpToCategory(c.id)}
                    style={styles.distRow}
                  >
                    <View style={styles.distLabelRow}>
                      <View style={[styles.distColorDot, { backgroundColor: c.color }]} />
                      <Text style={[styles.distName, { color: colors.foreground }]}>{c.label}</Text>
                      <Text style={[styles.distCount, { color: colors.mutedForeground }]}>
                        {count} questions ({pct}%) →
                      </Text>
                    </View>
                    <View style={[styles.distTrack, { backgroundColor: colors.muted }]}>
                      <View style={[styles.distFill, { width: `${pct}%`, backgroundColor: c.color }]} />
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* System Diagnostics Card */}
            <View style={[styles.cardContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTitle, { color: colors.foreground }]}>System Environment</Text>
                <View
                  style={[
                    styles.statusTag,
                    { backgroundColor: isSyncCurrent ? "#10B98120" : "#F59E0B20" },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusTagText,
                      { color: isSyncCurrent ? "#10B981" : "#F59E0B" },
                    ]}
                  >
                    {isSyncCurrent ? "DATASET SYNCED" : "DATASET DIVERGED"}
                  </Text>
                </View>
              </View>

              <View style={styles.diagnosticRow}>
                <Text style={[styles.diagLabel, { color: colors.mutedForeground }]}>SQLite Local Dataset:</Text>
                <Text style={[styles.diagValue, { color: colors.foreground }]}>v{syncStatus?.localVersion ?? 1}.0</Text>
              </View>
              <View style={styles.diagnosticRow}>
                <Text style={[styles.diagLabel, { color: colors.mutedForeground }]}>Supabase Remote Version:</Text>
                <Text style={[styles.diagValue, { color: isSyncCurrent ? "#10B981" : "#F59E0B" }]}>
                  v{syncStatus?.remoteVersion ?? 1}.0
                </Text>
              </View>
              <View style={styles.diagnosticRow}>
                <Text style={[styles.diagLabel, { color: colors.mutedForeground }]}>Maintenance Mode:</Text>
                <Text style={[styles.diagValue, { color: syncStatus?.maintenanceMode ? "#EF4444" : "#10B981" }]}>
                  {syncStatus?.maintenanceMode ? "ACTIVE (PAUSED)" : "DISABLED (NORMAL)"}
                </Text>
              </View>
              <View style={styles.diagnosticRow}>
                <Text style={[styles.diagLabel, { color: colors.mutedForeground }]}>Daily Quest System:</Text>
                <Text style={[styles.diagValue, { color: syncStatus?.dailyQuestActive !== false ? "#10B981" : "#EF4444" }]}>
                  {syncStatus?.dailyQuestActive !== false ? "ENABLED" : "DISABLED"}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* ===================== TAB 2: QUESTION BANK MANAGER ===================== */}
        {activeTab === "questions" && (
          <View style={styles.sectionWrap}>
            {/* Action Bar (HCI Principle: Fitts's Law touch targets & clear signifiers) */}
            <View style={styles.questionActionBar}>
              <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Feather name="search" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.searchInput, { color: colors.foreground }]}
                  placeholder="Search questions, options, explanations..."
                  placeholderTextColor={colors.mutedForeground}
                  value={questionSearch}
                  onChangeText={setQuestionSearch}
                />
                {questionSearch.length > 0 && (
                  <Pressable onPress={() => setQuestionSearch("")} hitSlop={10}>
                    <Feather name="x" size={16} color={colors.mutedForeground} />
                  </Pressable>
                )}
              </View>

              <Pressable
                onPress={() => setIsBulkModalOpen(true)}
                hitSlop={8}
                style={[styles.bulkBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <Feather name="upload-cloud" size={15} color={colors.primary} />
                <Text style={[styles.bulkBtnText, { color: colors.primary }]}>Import</Text>
              </Pressable>

              <Pressable
                onPress={handleOpenAddQuestion}
                hitSlop={8}
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
              >
                <Feather name="plus" size={16} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Add</Text>
              </Pressable>
            </View>

            {/* Category Filter Pills (HCI Principle: Recognition rather than Recall) */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
              <Pressable
                onPress={() => setSelectedCatFilter("all")}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: selectedCatFilter === "all" ? colors.primary : colors.card,
                    borderColor: selectedCatFilter === "all" ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.filterPillText, { color: selectedCatFilter === "all" ? "#FFF" : colors.mutedForeground }]}>
                  All ({questions.length})
                </Text>
              </Pressable>
              {categories.map((c) => {
                const count = questions.filter((q) => q.category === c.id).length;
                const active = selectedCatFilter === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelectedCatFilter(c.id)}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: active ? colors.primary : colors.card,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.filterPillText, { color: active ? "#FFF" : colors.mutedForeground }]}>
                      {c.label} ({count})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Difficulty Filter */}
            <View style={styles.diffFilterRow}>
              {(["all", "easy", "medium", "hard"] as const).map((diff) => {
                const active = selectedDiffFilter === diff;
                return (
                  <Pressable
                    key={diff}
                    onPress={() => setSelectedDiffFilter(diff)}
                    style={[
                      styles.diffFilterBtn,
                      {
                        backgroundColor: active ? colors.primaryLight : "transparent",
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.diffFilterText,
                        { color: active ? colors.primary : colors.mutedForeground, textTransform: "capitalize" },
                      ]}
                    >
                      {diff}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Summary Counter Bar (HCI Principle: Feedback & Direct Undo) */}
            <View style={styles.resultsSummaryRow}>
              <Text style={[styles.resultsSummaryText, { color: colors.mutedForeground }]}>
                Showing <Text style={{ color: colors.foreground, fontFamily: "Inter_700Bold" }}>{visibleQuestions.length}</Text> of {filteredQuestions.length} matching questions
              </Text>
              {(selectedCatFilter !== "all" || selectedDiffFilter !== "all" || questionSearch.length > 0) && (
                <Pressable
                  onPress={() => {
                    setSelectedCatFilter("all");
                    setSelectedDiffFilter("all");
                    setQuestionSearch("");
                  }}
                  hitSlop={8}
                >
                  <Text style={[styles.resetFilterText, { color: colors.primary }]}>Clear All Filters</Text>
                </Pressable>
              )}
            </View>

            {/* Questions List */}
            <View style={styles.questionList}>
              {filteredQuestions.length === 0 ? (
                <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Feather name="search" size={32} color={colors.mutedForeground} />
                  <Text style={[styles.emptyBoxTitle, { color: colors.foreground }]}>No Questions Found</Text>
                  <Text style={[styles.emptyBoxSub, { color: colors.mutedForeground }]}>
                    No trivia items match your active search or filters. Tap "Clear All Filters" to reset.
                  </Text>
                  <Pressable
                    onPress={() => {
                      setSelectedCatFilter("all");
                      setSelectedDiffFilter("all");
                      setQuestionSearch("");
                    }}
                    style={[styles.emptyResetBtn, { backgroundColor: colors.primary }]}
                  >
                    <Text style={styles.emptyResetBtnText}>Reset Filters</Text>
                  </Pressable>
                </View>
              ) : (
                visibleQuestions.map((q, idx) => {
                  const catMeta = categories.find((c) => c.id === q.category);
                  return (
                    <View
                      key={q.id}
                      style={[styles.questionCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                      <View style={styles.qCardHeader}>
                        <View style={styles.qTags}>
                          <View style={[styles.catTag, { backgroundColor: (catMeta?.color ?? "#145C3A") + "20" }]}>
                            <Text style={[styles.catTagText, { color: catMeta?.color ?? colors.primary }]}>
                              {catMeta?.label ?? q.category}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.diffTag,
                              {
                                backgroundColor:
                                  q.difficulty === "easy"
                                    ? "#10B98120"
                                    : q.difficulty === "hard"
                                    ? "#EF444420"
                                    : "#F59E0B20",
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.diffTagText,
                                {
                                  color:
                                    q.difficulty === "easy"
                                      ? "#10B981"
                                      : q.difficulty === "hard"
                                      ? "#EF4444"
                                      : "#F59E0B",
                                },
                              ]}
                            >
                              {q.difficulty.toUpperCase()}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.qActions}>
                          <Pressable
                            onPress={() => handleOpenEditQuestion(q)}
                            hitSlop={8}
                            accessibilityLabel={`Edit question ${idx + 1}`}
                            style={[styles.actionMiniBtn, { backgroundColor: colors.primaryLight }]}
                          >
                            <Feather name="edit-2" size={13} color={colors.primary} />
                          </Pressable>
                          <Pressable
                            onPress={() => {
                              Alert.alert(
                                "Delete Trivia Question",
                                "Are you sure you want to delete this question? This action will remove it permanently.",
                                [
                                  { text: "Cancel", style: "cancel" },
                                  {
                                    text: "Delete Permanently",
                                    style: "destructive",
                                    onPress: async () => {
                                      await deleteQuestion(q.id);
                                      showNotice("info", "Question deleted from bank.");
                                    },
                                  },
                                ]
                              );
                            }}
                            hitSlop={8}
                            accessibilityLabel={`Delete question ${idx + 1}`}
                            style={[styles.actionMiniBtn, { backgroundColor: "#EF444418" }]}
                          >
                            <Feather name="trash-2" size={13} color="#EF4444" />
                          </Pressable>
                        </View>
                      </View>

                      <Text style={[styles.qText, { color: colors.foreground }]}>
                        {idx + 1}. {q.question}
                      </Text>

                      <View style={styles.qOptionsGrid}>
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = optIdx === q.correctIndex;
                          return (
                            <View
                              key={optIdx}
                              style={[
                                styles.qOptionPill,
                                {
                                  backgroundColor: isCorrect ? "#145C3A18" : colors.background,
                                  borderColor: isCorrect ? "#145C3A" : colors.border,
                                },
                              ]}
                            >
                              <Text style={[styles.qOptionLabel, { color: isCorrect ? "#145C3A" : colors.mutedForeground }]}>
                                {["A", "B", "C", "D"][optIdx]}.
                              </Text>
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.qOptionText,
                                  { color: isCorrect ? "#145C3A" : colors.foreground, fontWeight: isCorrect ? "700" : "400" },
                                ]}
                              >
                                {opt}
                              </Text>
                              {isCorrect && (
                                <View style={styles.correctIndicatorRow}>
                                  <Text style={styles.correctBadgeLabel}>CORRECT</Text>
                                  <Feather name="check" size={13} color="#145C3A" />
                                </View>
                              )}
                            </View>
                          );
                        })}
                      </View>

                      {q.explanation && (
                        <View style={[styles.qExplanationBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                          <Feather name="info" size={13} color={colors.primary} style={{ marginTop: 2 }} />
                          <Text style={[styles.qExplanationText, { color: colors.mutedForeground }]}>
                            {q.explanation}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
              {visibleQuestions.length < filteredQuestions.length && (
                <Pressable
                  onPress={() =>
                    setVisibleQuestionCount((count) =>
                      Math.min(count + QUESTION_PAGE_SIZE, filteredQuestions.length)
                    )
                  }
                  style={[styles.loadMoreQuestionsButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <Text style={[styles.loadMoreQuestionsText, { color: colors.primary }]}>
                    Load {Math.min(QUESTION_PAGE_SIZE, filteredQuestions.length - visibleQuestions.length)} more questions
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        )}

        {/* ===================== TAB 3: CATEGORY & DIFFICULTY MATRIX ===================== */}
        {activeTab === "categories" && (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
                  Curriculum Topics
                </Text>
                <Text style={[styles.sectionSubheading, { color: colors.mutedForeground }]}>
                  Configure active topics, colors, and student metadata.
                </Text>
              </View>
            </View>

            <View style={styles.catGrid}>
              {categories.map((c) => {
                const count = questions.filter((q) => q.category === c.id).length;
                return (
                  <View
                    key={c.id}
                    style={[
                      styles.categoryCard,
                      { backgroundColor: colors.card, borderColor: c.active ? colors.border : "#EF444440" },
                    ]}
                  >
                    <View style={styles.catCardTop}>
                      <View style={[styles.catColorBar, { backgroundColor: c.color }]} />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <View style={styles.catTitleRow}>
                          <Text style={[styles.catTitle, { color: colors.foreground }]}>{c.label}</Text>
                          <Pressable
                            onPress={() => {
                              toggleCategoryActive(c.id);
                              showNotice("info", `${c.label} status changed.`);
                            }}
                            hitSlop={8}
                            style={[
                              styles.catStatusBadge,
                              { backgroundColor: c.active ? "#10B98120" : "#EF444420" },
                            ]}
                          >
                            <Text style={[styles.catStatusText, { color: c.active ? "#10B981" : "#EF4444" }]}>
                              {c.active ? "ACTIVE" : "DISABLED"}
                            </Text>
                          </Pressable>
                        </View>
                        <Text style={[styles.catDesc, { color: colors.mutedForeground }]}>
                          {c.description}
                        </Text>
                        <View style={styles.catFooterRow}>
                          <Text style={[styles.catCountInline, { color: colors.primary }]}>
                            {count} Questions available
                          </Text>
                          <Pressable
                            onPress={() => handleOpenEditCategory(c)}
                            hitSlop={8}
                            style={[styles.editCatBtn, { backgroundColor: colors.primaryLight }]}
                          >
                            <Feather name="settings" size={12} color={colors.primary} />
                            <Text style={[styles.editCatBtnText, { color: colors.primary }]}>Edit</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Difficulty Matrix Card */}
            <Text style={[styles.sectionHeading, { color: colors.foreground, marginTop: 20 }]}>
              Difficulty Matrix: Time Limits & Multipliers
            </Text>
            <Text style={[styles.sectionSubheading, { color: colors.mutedForeground }]}>
              Adjust gameplay constraints for each question tier. Changes apply instantly.
            </Text>

            <View style={[styles.matrixCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {(["easy", "medium", "hard"] as const).map((diff) => {
                const cfg = diffMatrix[diff];
                return (
                  <View key={diff} style={styles.matrixRow}>
                    <View style={{ width: 85 }}>
                      <Text style={[styles.matrixDiffTitle, { color: colors.foreground, textTransform: "capitalize" }]}>
                        {diff}
                      </Text>
                      <Text style={[styles.matrixDiffSub, { color: colors.mutedForeground }]}>Tier Config</Text>
                    </View>

                    {/* Time limit selector */}
                    <View style={styles.matrixControlGroup}>
                      <Text style={[styles.matrixControlLabel, { color: colors.mutedForeground }]}>Time Limit</Text>
                      <View style={styles.matrixPills}>
                        {[10, 15, 20, 30].map((s) => (
                          <Pressable
                            key={s}
                            onPress={async () => {
                              const updated = await syncService.updateDifficultyMatrix({
                                [diff]: { ...cfg, timeLimitSeconds: s },
                              });
                              setDiffMatrix(updated);
                              showNotice("success", `${diff} time limit set to ${s}s.`);
                            }}
                            hitSlop={4}
                            style={[
                              styles.miniPill,
                              {
                                backgroundColor: cfg.timeLimitSeconds === s ? colors.primary : colors.background,
                                borderColor: cfg.timeLimitSeconds === s ? colors.primary : colors.border,
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 11, color: cfg.timeLimitSeconds === s ? "#FFF" : colors.mutedForeground, fontWeight: "600" }}>
                              {s}s
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>

                    {/* Point Multiplier */}
                    <View style={styles.matrixControlGroup}>
                      <Text style={[styles.matrixControlLabel, { color: colors.mutedForeground }]}>Multiplier</Text>
                      <View style={styles.matrixPills}>
                        {[1.0, 1.5, 2.0, 2.5].map((m) => (
                          <Pressable
                            key={m}
                            onPress={async () => {
                              const updated = await syncService.updateDifficultyMatrix({
                                [diff]: { ...cfg, pointMultiplier: m },
                              });
                              setDiffMatrix(updated);
                              showNotice("success", `${diff} XP multiplier set to ${m}x.`);
                            }}
                            hitSlop={4}
                            style={[
                              styles.miniPill,
                              {
                                backgroundColor: cfg.pointMultiplier === m ? "#3B82F6" : colors.background,
                                borderColor: cfg.pointMultiplier === m ? "#3B82F6" : colors.border,
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 11, color: cfg.pointMultiplier === m ? "#FFF" : colors.mutedForeground, fontWeight: "600" }}>
                              {m}x
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ===================== TAB 4: LIVE SYNC & ENGINE VERSIONING ===================== */}
        {activeTab === "sync" && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
              Live Cloud Synchronization
            </Text>
            <Text style={[styles.sectionSubheading, { color: colors.mutedForeground }]}>
              Monitor remote Supabase vs. local SQLite dataset versions and trigger client synchronization.
            </Text>

            {/* Version Status Card */}
            <View style={[styles.syncStatusCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.versionCompareRow}>
                <View style={styles.versionBlock}>
                  <Text style={[styles.versionLabel, { color: colors.mutedForeground }]}>LOCAL SQLITE VERSION</Text>
                  <Text style={[styles.versionValue, { color: colors.foreground }]}>
                    v{syncStatus?.localVersion ?? 1}.0
                  </Text>
                </View>

                <View style={styles.syncArrowWrap}>
                  <MaterialCommunityIcons
                    name={isSyncCurrent ? "check-circle" : "swap-horizontal"}
                    size={28}
                    color={isSyncCurrent ? "#10B981" : colors.primary}
                  />
                </View>

                <View style={styles.versionBlock}>
                  <Text style={[styles.versionLabel, { color: colors.mutedForeground }]}>SUPABASE DATASET VERSION</Text>
                  <Text style={[styles.versionValue, { color: isSyncCurrent ? "#10B981" : "#F59E0B" }]}>
                    v{syncStatus?.remoteVersion ?? 1}.0
                  </Text>
                </View>
              </View>

              <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 14 }]} />

              <View style={styles.syncActionsGrid}>
                <Pressable
                  onPress={async () => {
                    setIsSyncing(true);
                    const nextVer = await syncService.forceDatasetVersionBump();
                    const updated = await syncService.getSyncStatus();
                    setSyncStatus(updated);
                    setIsSyncing(false);
                    showNotice("success", `Dataset bumped to v${nextVer}.0. All apps will pull fresh data.`);
                  }}
                  disabled={isSyncing}
                  style={[styles.syncActionBtn, { backgroundColor: colors.primary }]}
                >
                  <Feather name="refresh-cw" size={15} color="#FFFFFF" />
                  <Text style={styles.syncActionText}>
                    {isSyncing ? "Bumping Dataset..." : "Force Dataset Version Bump"}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleTestConnection}
                  disabled={isPinging}
                  style={[styles.syncActionBtnSecondary, { backgroundColor: colors.background, borderColor: colors.border }]}
                >
                  <Feather name="activity" size={15} color={colors.primary} />
                  <Text style={[styles.syncActionSecondaryText, { color: colors.primary }]}>
                    {isPinging ? "Testing Ping..." : pingLatency ? `Ping: ${pingLatency}ms (Healthy)` : "Test Supabase Ping"}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Feature Flags */}
            <Text style={[styles.sectionHeading, { color: colors.foreground, marginTop: 16 }]}>
              Global Feature Flags
            </Text>
            <View style={[styles.featureFlagsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.flagRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={[styles.flagTitle, { color: colors.foreground }]}>Maintenance Mode</Text>
                  <Text style={[styles.flagDesc, { color: colors.mutedForeground }]}>
                    Temporarily pause public game matching while performing administrative updates.
                  </Text>
                </View>
                <Pressable
                  onPress={async () => {
                    const next = !(syncStatus?.maintenanceMode ?? false);
                    await syncService.updateFeatureFlags({ maintenanceMode: next });
                    const st = await syncService.getSyncStatus();
                    setSyncStatus(st);
                    showNotice("info", `Maintenance mode ${next ? "enabled" : "disabled"}.`);
                  }}
                  hitSlop={8}
                  style={[
                    styles.toggleSwitch,
                    { backgroundColor: syncStatus?.maintenanceMode ? "#EF4444" : colors.muted },
                  ]}
                >
                  <View
                    style={[
                      styles.toggleKnob,
                      { transform: [{ translateX: syncStatus?.maintenanceMode ? 18 : 2 }] },
                    ]}
                  />
                </Pressable>
              </View>

              <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 12 }]} />

              <View style={styles.flagRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={[styles.flagTitle, { color: colors.foreground }]}>Daily Quest Active</Text>
                  <Text style={[styles.flagDesc, { color: colors.mutedForeground }]}>
                    Enable or disable the daily challenge quest streak system.
                  </Text>
                </View>
                <Pressable
                  onPress={async () => {
                    const next = !(syncStatus?.dailyQuestActive ?? true);
                    await syncService.updateFeatureFlags({ dailyQuestActive: next });
                    const st = await syncService.getSyncStatus();
                    setSyncStatus(st);
                    showNotice("info", `Daily quest system ${next ? "activated" : "deactivated"}.`);
                  }}
                  hitSlop={8}
                  style={[
                    styles.toggleSwitch,
                    { backgroundColor: syncStatus?.dailyQuestActive !== false ? colors.primary : colors.muted },
                  ]}
                >
                  <View
                    style={[
                      styles.toggleKnob,
                      { transform: [{ translateX: syncStatus?.dailyQuestActive !== false ? 18 : 2 }] },
                    ]}
                  />
                </Pressable>
              </View>
            </View>

            {/* Danger Zone: Database Seed Reset (HCI Principle: Error Prevention & Distinct Signaling) */}
            <Text style={[styles.sectionHeading, { color: "#EF4444", marginTop: 16 }]}>
              Danger Zone
            </Text>
            <View style={[styles.dangerCard, { backgroundColor: colors.card, borderColor: "#EF444450" }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.dangerTitle, { color: colors.foreground }]}>Reset Question Bank to Seed</Text>
                <Text style={[styles.dangerDesc, { color: colors.mutedForeground }]}>
                  Replaces custom questions with original Nigerian trivia seed database.
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  Alert.alert(
                    "Confirm Question Bank Reset",
                    "This will restore original Nigerian trivia questions and overwrite all custom additions. Continue?",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Reset to Default",
                        style: "destructive",
                        onPress: async () => {
                          await resetQuestionsToDefault();
                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                          showNotice("success", "Question bank restored to default seed.");
                        },
                      },
                    ]
                  );
                }}
                hitSlop={6}
                style={styles.dangerBtn}
              >
                <Feather name="alert-triangle" size={14} color="#FFFFFF" />
                <Text style={styles.dangerBtnText}>Reset</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* ===================== TAB 5: USER ROLE MANAGEMENT ===================== */}
        {activeTab === "users" && (
          <View style={styles.sectionWrap}>
            <View style={styles.userTopBar}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Feather name="search" size={16} color={colors.mutedForeground} />
                  <TextInput
                    style={[styles.searchInput, { color: colors.foreground }]}
                    placeholder="Search by username or email..."
                    placeholderTextColor={colors.mutedForeground}
                    value={userSearch}
                    onChangeText={setUserSearch}
                  />
                  {userSearch.length > 0 && (
                    <Pressable onPress={() => setUserSearch("")} hitSlop={8}>
                      <Feather name="x" size={16} color={colors.mutedForeground} />
                    </Pressable>
                  )}
                </View>
              </View>

              <Pressable
                onPress={() => setIsUserModalOpen(true)}
                hitSlop={8}
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
              >
                <Feather name="user-plus" size={15} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Add User</Text>
              </Pressable>
            </View>

            {/* Role Filter Pills */}
            <View style={styles.userFilterRow}>
              {(["all", "admin", "moderator", "player"] as const).map((r) => {
                const active = userRoleFilter === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => setUserRoleFilter(r)}
                    style={[
                      styles.userFilterPill,
                      {
                        backgroundColor: active ? colors.primary : colors.card,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.userFilterPillText,
                        { color: active ? "#FFF" : colors.mutedForeground, textTransform: "capitalize" },
                      ]}
                    >
                      {r}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.userList}>
              {filteredUsers.length === 0 ? (
                <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Feather name="users" size={32} color={colors.mutedForeground} />
                  <Text style={[styles.emptyBoxTitle, { color: colors.foreground }]}>No Users Found</Text>
                  <Text style={[styles.emptyBoxSub, { color: colors.mutedForeground }]}>
                    No scholar accounts match your active search or role criteria.
                  </Text>
                </View>
              ) : (
                filteredUsers.map((u) => {
                  const isAdminRole = u.role === "admin";
                  const isModRole = u.role === "moderator";
                  const isSuspended = u.status === "suspended";

                  return (
                    <View
                      key={u.id}
                      style={[
                        styles.userCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: isSuspended ? "#EF444460" : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.userCardTop}>
                        <View
                          style={[
                            styles.userAvatar,
                            {
                              backgroundColor: isAdminRole
                                ? "#145C3A"
                                : isModRole
                                ? "#3B82F6"
                                : colors.primaryLight,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.userAvatarText,
                              { color: isAdminRole || isModRole ? "#FFFFFF" : colors.primary },
                            ]}
                          >
                            {u.name.slice(0, 2).toUpperCase()}
                          </Text>
                        </View>

                        <View style={{ flex: 1, marginLeft: 12 }}>
                          <View style={styles.userNameRow}>
                            <Text style={[styles.userName, { color: colors.foreground }]}>{u.name}</Text>
                            <View
                              style={[
                                styles.roleBadge,
                                {
                                  backgroundColor: isAdminRole
                                    ? "#145C3A20"
                                    : isModRole
                                    ? "#3B82F620"
                                    : colors.border,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.roleBadgeText,
                                  {
                                    color: isAdminRole
                                      ? "#145C3A"
                                      : isModRole
                                      ? "#3B82F6"
                                      : colors.mutedForeground,
                                  },
                                ]}
                              >
                                {u.role.toUpperCase()}
                              </Text>
                            </View>
                          </View>
                          <Text style={[styles.userEmail, { color: colors.mutedForeground }]}>{u.email}</Text>
                        </View>

                        {/* Delete User Button with Confirmation */}
                        <Pressable
                          onPress={() => {
                            Alert.alert("Delete User Account", `Are you sure you want to permanently delete ${u.name}?`, [
                              { text: "Cancel", style: "cancel" },
                              {
                                text: "Delete Account",
                                style: "destructive",
                                onPress: async () => {
                                  await deleteUserRecord(u.id);
                                  showNotice("info", `Account ${u.name} deleted.`);
                                },
                              },
                            ]);
                          }}
                          hitSlop={8}
                          accessibilityLabel={`Delete user ${u.name}`}
                          style={[styles.actionMiniBtn, { backgroundColor: "#EF444418" }]}
                        >
                          <Feather name="trash-2" size={13} color="#EF4444" />
                        </Pressable>
                      </View>

                      {/* Performance Mini Stats */}
                      <View style={[styles.userStatsRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
                        <Text style={[styles.userStatItem, { color: colors.mutedForeground }]}>
                          🎮 {u.quizzesPlayed} Games
                        </Text>
                        <Text style={[styles.userStatItem, { color: colors.mutedForeground }]}>
                          🎯 {u.accuracy}% Acc
                        </Text>
                        <Text style={[styles.userStatItem, { color: colors.mutedForeground }]}>
                          🔥 {u.streak}d Streak
                        </Text>
                      </View>

                      {/* Role Promotion / Demotion Controls */}
                      <View style={styles.userActionsRow}>
                        {(["player", "moderator", "admin"] as const).map((r) => {
                          const isCurrent = u.role === r;
                          return (
                            <Pressable
                              key={r}
                              onPress={() => {
                                updateUserRole(u.id, r);
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                showNotice("success", `Updated ${u.name} to ${r}.`);
                              }}
                              hitSlop={4}
                              style={[
                                styles.rolePillBtn,
                                {
                                  backgroundColor: isCurrent ? colors.primary : colors.background,
                                  borderColor: isCurrent ? colors.primary : colors.border,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.rolePillText,
                                  { color: isCurrent ? "#FFFFFF" : colors.mutedForeground, textTransform: "capitalize" },
                                ]}
                              >
                                {r}
                              </Text>
                            </Pressable>
                          );
                        })}

                        <Pressable
                          onPress={() => {
                            toggleUserStatus(u.id);
                            showNotice("info", `User ${isSuspended ? "activated" : "suspended"}.`);
                          }}
                          hitSlop={4}
                          style={[
                            styles.statusToggleBtn,
                            {
                              backgroundColor: isSuspended ? "#10B98115" : "#EF444415",
                              borderColor: isSuspended ? "#10B98140" : "#EF444440",
                            },
                          ]}
                        >
                          <Feather
                            name={isSuspended ? "check-circle" : "slash"}
                            size={12}
                            color={isSuspended ? "#10B981" : "#EF4444"}
                          />
                          <Text style={[styles.statusToggleText, { color: isSuspended ? "#10B981" : "#EF4444" }]}>
                            {isSuspended ? "Unsuspend" : "Suspend"}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {/* ===================== BULK IMPORT MODAL ===================== */}
      <Modal visible={isBulkModalOpen} animationType="slide" transparent statusBarTranslucent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>Bulk Question Import</Text>
                <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>
                  Validates JSON format before saving into question bank.
                </Text>
              </View>
              <Pressable onPress={() => setIsBulkModalOpen(false)} hitSlop={10}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalScroll}>
              <View style={styles.modalActionButtonsRow}>
                <Pressable
                  onPress={handleLoadSampleTemplate}
                  hitSlop={6}
                  style={[styles.sampleTemplateBtn, { backgroundColor: colors.primaryLight }]}
                >
                  <Feather name="file-text" size={13} color={colors.primary} />
                  <Text style={[styles.sampleTemplateBtnText, { color: colors.primary }]}>Load Example Template</Text>
                </Pressable>
                {bulkRawText.length > 0 && (
                  <Pressable
                    onPress={() => setBulkRawText("")}
                    hitSlop={6}
                    style={styles.clearTemplateBtn}
                  >
                    <Text style={[styles.clearTemplateBtnText, { color: colors.mutedForeground }]}>Clear Input</Text>
                  </Pressable>
                )}
              </View>

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>PASTE JSON ARRAY</Text>
              <TextInput
                style={[
                  styles.textArea,
                  { minHeight: 140, backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground },
                ]}
                placeholder={`JSON Example:\n[\n  {\n    "question": "What is the capital of Osun State?",\n    "category": "geography",\n    "difficulty": "easy",\n    "options": ["Osogbo", "Ife", "Ilesa", "Ede"],\n    "correctIndex": 0,\n    "explanation": "Osogbo is the capital and largest city."\n  }\n]`}
                placeholderTextColor={colors.mutedForeground}
                multiline
                value={bulkRawText}
                onChangeText={setBulkRawText}
              />

              {bulkSuccessMsg && (
                <View style={styles.bulkSuccessBanner}>
                  <Feather name="check-circle" size={16} color="#10B981" />
                  <Text style={styles.bulkSuccessText}>{bulkSuccessMsg}</Text>
                </View>
              )}

              {bulkResultErrors.length > 0 && (
                <View style={styles.bulkErrorBanner}>
                  <Text style={styles.bulkErrorTitle}>Validation Issues Found ({bulkResultErrors.length}):</Text>
                  {bulkResultErrors.slice(0, 5).map((err, i) => (
                    <Text key={i} style={styles.bulkErrorLine}>• {err}</Text>
                  ))}
                  {bulkResultErrors.length > 5 && (
                    <Text style={styles.bulkErrorLine}>...and {bulkResultErrors.length - 5} more</Text>
                  )}
                </View>
              )}

              <View style={styles.modalFooterActions}>
                <Pressable
                  onPress={() => setIsBulkModalOpen(false)}
                  style={[styles.modalCancelBtn, { borderColor: colors.border }]}
                >
                  <Text style={[styles.modalCancelText, { color: colors.foreground }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleRunBulkImport}
                  style={[styles.modalConfirmBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.modalConfirmText}>Validate & Import</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ===================== QUESTION ADD / EDIT MODAL ===================== */}
      <Modal visible={isQuestionModalOpen} animationType="slide" transparent statusBarTranslucent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                  {editingQuestion ? "Edit Trivia Question" : "Create New Trivia Question"}
                </Text>
                <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>
                  {isQuestionFormValid ? "Ready to save" : "Please fill required question & 4 options"}
                </Text>
              </View>
              <Pressable onPress={() => setIsQuestionModalOpen(false)} hitSlop={10}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={styles.modalScroll}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>QUESTION STATEMENT *</Text>
              <TextInput
                style={[
                  styles.textArea,
                  {
                    backgroundColor: colors.background,
                    borderColor: qFormQuestion.trim().length > 0 ? colors.border : "#EF444470",
                    color: colors.foreground,
                  },
                ]}
                placeholder="e.g. Which ancient kingdom was famous for its brass and bronze sculptures?"
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={3}
                value={qFormQuestion}
                onChangeText={setQFormQuestion}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>CURRICULUM TOPIC *</Text>
              <View style={styles.catChoiceRow}>
                {categories.map((c) => {
                  const active = qFormCategory === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setQFormCategory(c.id)}
                      hitSlop={4}
                      style={[
                        styles.catChoiceBtn,
                        {
                          backgroundColor: active ? colors.primaryLight : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.catChoiceText,
                          { color: active ? colors.primary : colors.mutedForeground, fontWeight: active ? "700" : "500" },
                        ]}
                      >
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>DIFFICULTY TIER (Time & Multiplier) *</Text>
              <View style={styles.diffChoiceRow}>
                {(["easy", "medium", "hard"] as const).map((d) => {
                  const active = qFormDifficulty === d;
                  const cfg = diffMatrix[d];
                  return (
                    <Pressable
                      key={d}
                      onPress={() => setQFormDifficulty(d)}
                      hitSlop={4}
                      style={[
                        styles.diffChoiceBtn,
                        {
                          backgroundColor: active ? colors.primaryLight : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.diffChoiceText,
                          { color: active ? colors.primary : colors.mutedForeground, textTransform: "capitalize", fontWeight: active ? "700" : "500" },
                        ]}
                      >
                        {d}
                      </Text>
                      <Text style={{ fontSize: 10, color: active ? colors.primary : colors.mutedForeground }}>
                        {cfg.timeLimitSeconds}s · {cfg.pointMultiplier}x
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>
                MULTIPLE CHOICE OPTIONS (Tap circular letter to designate correct answer) *
              </Text>
              {[0, 1, 2, 3].map((optIdx) => {
                const isCorrect = qFormCorrectIndex === optIdx;
                const letter = ["A", "B", "C", "D"][optIdx];
                const isEmpty = !qFormOptions[optIdx].trim();
                return (
                  <View key={optIdx} style={styles.optionInputRow}>
                    <Pressable
                      onPress={() => setQFormCorrectIndex(optIdx)}
                      hitSlop={6}
                      accessibilityLabel={`Designate option ${letter} as correct answer`}
                      style={[
                        styles.correctRadioBtn,
                        {
                          backgroundColor: isCorrect ? "#145C3A" : colors.background,
                          borderColor: isCorrect ? "#145C3A" : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.correctRadioLetter, { color: isCorrect ? "#FFFFFF" : colors.mutedForeground }]}>
                        {letter}
                      </Text>
                    </Pressable>
                    <TextInput
                      style={[
                        styles.optionInput,
                        {
                          backgroundColor: colors.background,
                          borderColor: isCorrect ? "#145C3A" : isEmpty ? "#EF444450" : colors.border,
                          color: colors.foreground,
                        },
                      ]}
                      placeholder={`Option ${letter} text`}
                      placeholderTextColor={colors.mutedForeground}
                      value={qFormOptions[optIdx]}
                      onChangeText={(val) => {
                        const next = [...qFormOptions] as [string, string, string, string];
                        next[optIdx] = val;
                        setQFormOptions(next);
                      }}
                    />
                    {isCorrect && (
                      <View style={styles.optionCorrectIndicator}>
                        <Feather name="check-circle" size={16} color="#145C3A" />
                      </View>
                    )}
                  </View>
                );
              })}

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>TRIVIA EXPLANATION / FUN FACT (Optional)</Text>
              <TextInput
                style={[styles.textArea, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="Give students educational context after answering..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={3}
                value={qFormExplanation}
                onChangeText={setQFormExplanation}
              />

              <View style={styles.modalFooterActions}>
                <Pressable
                  onPress={() => setIsQuestionModalOpen(false)}
                  style={[styles.modalCancelBtn, { borderColor: colors.border }]}
                >
                  <Text style={[styles.modalCancelText, { color: colors.foreground }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveQuestion}
                  disabled={isSavingQuestion}
                  style={[
                    styles.modalConfirmBtn,
                    { backgroundColor: isQuestionFormValid ? colors.primary : colors.muted },
                  ]}
                >
                  {isSavingQuestion ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.modalConfirmText}>
                      {editingQuestion ? "Update Question" : "Save Question"}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ===================== CATEGORY EDIT MODAL ===================== */}
      <Modal visible={isCategoryModalOpen} animationType="slide" transparent statusBarTranslucent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>Edit Topic Metadata</Text>
              <Pressable onPress={() => setIsCategoryModalOpen(false)} hitSlop={10}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <View style={styles.modalBodyPadding}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>TOPIC TITLE *</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="Category Title"
                placeholderTextColor={colors.mutedForeground}
                value={catEditLabel}
                onChangeText={setCatEditLabel}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>DESCRIPTION</Text>
              <TextInput
                style={[styles.textArea, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground, minHeight: 80 }]}
                placeholder="Short description of this topic"
                placeholderTextColor={colors.mutedForeground}
                multiline
                value={catEditDescription}
                onChangeText={setCatEditDescription}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>THEME ACCENT COLOR</Text>
              <View style={styles.colorPaletteRow}>
                {["#145C3A", "#3B82F6", "#F59E0B", "#8B5CF6", "#EC4899", "#10B981"].map((c) => {
                  const active = catEditColor === c;
                  return (
                    <Pressable
                      key={c}
                      onPress={() => setCatEditColor(c)}
                      hitSlop={6}
                      style={[
                        styles.colorSwatch,
                        { backgroundColor: c, borderColor: active ? colors.foreground : "transparent" },
                      ]}
                    >
                      {active && <Feather name="check" size={14} color="#FFFFFF" />}
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.modalFooterActions}>
                <Pressable
                  onPress={() => setIsCategoryModalOpen(false)}
                  style={[styles.modalCancelBtn, { borderColor: colors.border }]}
                >
                  <Text style={[styles.modalCancelText, { color: colors.foreground }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveCategory}
                  style={[styles.modalConfirmBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.modalConfirmText}>Save Settings</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================== USER ADD MODAL ===================== */}
      <Modal visible={isUserModalOpen} animationType="slide" transparent statusBarTranslucent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>Create Account</Text>
              <Pressable onPress={() => setIsUserModalOpen(false)} hitSlop={10}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <View style={styles.modalBodyPadding}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>FULL NAME *</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="e.g. Babatunde Raji"
                placeholderTextColor={colors.mutedForeground}
                value={newUserName}
                onChangeText={setNewUserName}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>EMAIL ADDRESS *</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="babatunde@example.com"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="email-address"
                autoCapitalize="none"
                value={newUserEmail}
                onChangeText={setNewUserEmail}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>ASSIGN ROLE</Text>
              <View style={styles.roleChoiceRow}>
                {(["player", "moderator", "admin"] as const).map((r) => {
                  const active = newUserRole === r;
                  return (
                    <Pressable
                      key={r}
                      onPress={() => setNewUserRole(r)}
                      hitSlop={4}
                      style={[
                        styles.roleChoiceBtn,
                        {
                          backgroundColor: active ? colors.primaryLight : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.roleChoiceText,
                          { color: active ? colors.primary : colors.mutedForeground, textTransform: "capitalize", fontWeight: active ? "700" : "500" },
                        ]}
                      >
                        {r}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.modalFooterActions}>
                <Pressable
                  onPress={() => setIsUserModalOpen(false)}
                  style={[styles.modalCancelBtn, { borderColor: colors.border }]}
                >
                  <Text style={[styles.modalCancelText, { color: colors.foreground }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                    if (!newUserName.trim() || !newUserEmail.trim()) {
                      Alert.alert("Required Fields", "Please provide a name and email.");
                      return;
                    }
                    await addUserRecord({
                      name: newUserName.trim(),
                      email: newUserEmail.trim(),
                      role: newUserRole,
                      status: "active",
                      quizzesPlayed: 0,
                      accuracy: 0,
                      highScore: 0,
                      streak: 0,
                    });
                    setNewUserName("");
                    setNewUserEmail("");
                    setIsUserModalOpen(false);
                    showNotice("success", `Registered user ${newUserName.trim()}.`);
                  }}
                  style={[styles.modalConfirmBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.modalConfirmText}>Register</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================== HCI HELP & TIPS MODAL ===================== */}
      <Modal visible={isHelpModalOpen} animationType="slide" transparent statusBarTranslucent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>Admin Portal Guide</Text>
                <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>
                  HCI principles & best practice guidelines
                </Text>
              </View>
              <Pressable onPress={() => setIsHelpModalOpen(false)} hitSlop={10}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalScroll}>
              <View style={styles.helpSection}>
                <View style={styles.helpHeaderRow}>
                  <Feather name="help-circle" size={16} color={colors.primary} />
                  <Text style={[styles.helpSectionTitle, { color: colors.foreground }]}>
                    Question Authoring Standards
                  </Text>
                </View>
                <Text style={[styles.helpSectionBody, { color: colors.mutedForeground }]}>
                  • Ensure questions have clear, unambiguous phrasing.
                  {"\n"}• Provide 4 distinct answer options with exactly one correct answer.
                  {"\n"}• Add educational explanations or trivia fun facts to reinforce learning.
                </Text>
              </View>

              <View style={styles.helpSection}>
                <View style={styles.helpHeaderRow}>
                  <Feather name="refresh-cw" size={16} color="#3B82F6" />
                  <Text style={[styles.helpSectionTitle, { color: colors.foreground }]}>
                    Cloud Sync & Engine Versions
                  </Text>
                </View>
                <Text style={[styles.helpSectionBody, { color: colors.mutedForeground }]}>
                  • Mobile students cache questions locally in SQLite for offline trivia.
                  {"\n"}• When you edit or add questions, tap "Force Dataset Bump" so student devices know to invalidate their local cache and fetch fresh questions.
                </Text>
              </View>

              <View style={styles.helpSection}>
                <View style={styles.helpHeaderRow}>
                  <Feather name="shield" size={16} color="#8B5CF6" />
                  <Text style={[styles.helpSectionTitle, { color: colors.foreground }]}>
                    Role Permissions (RBAC)
                  </Text>
                </View>
                <Text style={[styles.helpSectionBody, { color: colors.mutedForeground }]}>
                  • <Text style={{ fontWeight: "700" }}>Admin:</Text> Full access to questions, curriculum, engine sync, and user roles.
                  {"\n"}• <Text style={{ fontWeight: "700" }}>Moderator:</Text> Review questions and leaderboard reports.
                  {"\n"}• <Text style={{ fontWeight: "700" }}>Player:</Text> Standard student participant.
                </Text>
              </View>

              <Pressable
                onPress={() => setIsHelpModalOpen(false)}
                style={[styles.modalSubmitBtn, { backgroundColor: colors.primary, marginTop: 14 }]}
              >
                <Text style={styles.modalSubmitText}>Got It, Return to Portal</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  gateContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  gateTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    marginBottom: 8,
    textAlign: "center",
  },

  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  helpIconButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 2,
  },
  adminStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  adminStatusLabel: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.6,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  exitBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  exitBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },

  /* Feedback Banner (HCI: Visibility of System Status) */
  feedbackBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  feedbackBannerText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },

  tabsScrollWrap: {
    borderBottomWidth: 1,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  tabPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  tabPillText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  tabCountPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  tabCountText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },

  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  sectionWrap: {
    gap: 14,
  },

  /* Overview Tab Styles */
  overviewHero: {
    borderRadius: 18,
    padding: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  overviewHeroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  heroShieldWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroEnginePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  heroEngineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  heroEngineText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  heroSubtitle: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 17,
    marginBottom: 14,
  },
  heroActionsRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  heroActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#238451",
  },
  heroActionBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },

  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  kpiCard: {
    width: "48%",
    flexGrow: 1,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  kpiTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  kpiIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  kpiNumber: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    marginBottom: 2,
  },
  kpiLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    marginBottom: 6,
  },
  kpiSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  kpiFooterText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  kpiFooterLink: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },

  cardContainer: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  cardSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusTagText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },

  distRow: {
    marginBottom: 12,
    paddingVertical: 4,
  },
  distLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  distColorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  distName: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  distCount: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  distTrack: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  distFill: {
    height: 6,
    borderRadius: 3,
  },

  diagnosticRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(150,150,150,0.15)",
  },
  diagLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  diagValue: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },

  /* Question Tab Styles */
  questionActionBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  bulkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  bulkBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 12,
  },
  addBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },

  filterScroll: {
    marginVertical: 4,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    marginRight: 8,
  },
  filterPillText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },

  diffFilterRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },
  diffFilterBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  diffFilterText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },

  resultsSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  resultsSummaryText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  resetFilterText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },

  questionList: {
    gap: 12,
    marginTop: 6,
  },
  loadMoreQuestionsButton: {
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
  },
  loadMoreQuestionsText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  questionCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  qCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  qTags: {
    flexDirection: "row",
    gap: 6,
  },
  catTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  catTagText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  diffTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  diffTagText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  qActions: {
    flexDirection: "row",
    gap: 6,
  },
  actionMiniBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  qText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 20,
    marginBottom: 10,
  },
  qOptionsGrid: {
    gap: 6,
  },
  qOptionPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  qOptionLabel: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  qOptionText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  correctIndicatorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginLeft: "auto",
  },
  correctBadgeLabel: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    color: "#145C3A",
  },
  qExplanationBox: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  qExplanationText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    flex: 1,
    lineHeight: 15,
  },

  emptyBox: {
    padding: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  emptyBoxTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  emptyBoxSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  emptyResetBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 6,
  },
  emptyResetBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },

  /* Categories Tab Styles */
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionHeading: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  sectionSubheading: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
    marginBottom: 10,
  },
  catGrid: {
    gap: 10,
  },
  categoryCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  catCardTop: {
    flexDirection: "row",
  },
  catColorBar: {
    width: 6,
    borderRadius: 3,
  },
  catTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  catTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  catStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  catStatusText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  catDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
    marginBottom: 8,
  },
  catFooterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  catCountInline: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  editCatBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  editCatBtnText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },

  matrixCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  matrixRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  matrixDiffTitle: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  matrixDiffSub: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
  },
  matrixControlGroup: {
    alignItems: "center",
  },
  matrixControlLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    marginBottom: 4,
  },
  matrixPills: {
    flexDirection: "row",
    gap: 4,
  },
  miniPill: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },

  /* Sync Tab Styles */
  syncStatusCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  versionCompareRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  versionBlock: {
    flex: 1,
    alignItems: "center",
  },
  versionLabel: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
    textAlign: "center",
  },
  versionValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
  },
  syncArrowWrap: {
    paddingHorizontal: 10,
  },
  divider: {
    height: 1,
  },
  syncActionsGrid: {
    gap: 8,
  },
  syncActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  syncActionText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  syncActionBtnSecondary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  syncActionSecondaryText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },

  featureFlagsCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  flagRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  flagTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  flagDesc: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    lineHeight: 15,
  },
  toggleSwitch: {
    width: 44,
    height: 26,
    borderRadius: 13,
    padding: 2,
    justifyContent: "center",
  },
  toggleKnob: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
  },

  dangerCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  dangerTitle: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    marginBottom: 2,
  },
  dangerDesc: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    paddingRight: 10,
  },
  dangerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#EF4444",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  dangerBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },

  /* User Tab Styles */
  userTopBar: {
    flexDirection: "row",
    alignItems: "center",
  },
  userFilterRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
  },
  userFilterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  userFilterPillText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  userList: {
    gap: 10,
    marginTop: 8,
  },
  userCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  userCardTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  userAvatarText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  userNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  userName: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  roleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roleBadgeText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
  },
  userEmail: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  userStatsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginVertical: 10,
  },
  userStatItem: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  userActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  rolePillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  rolePillText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  statusToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginLeft: "auto",
  },
  statusToggleText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },

  /* Modals Shared */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    maxHeight: "90%",
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(150,150,150,0.2)",
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  modalSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  modalScroll: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  modalBodyPadding: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  modalActionButtonsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  sampleTemplateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  sampleTemplateBtnText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  clearTemplateBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  clearTemplateBtnText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  inputLabel: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    marginTop: 10,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  textInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  textArea: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlignVertical: "top",
  },
  modalFooterActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
    marginBottom: 8,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modalConfirmText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  modalSubmitBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 14,
  },
  modalSubmitText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  catChoiceRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  catChoiceBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  catChoiceText: {
    fontSize: 12,
  },
  diffChoiceRow: {
    flexDirection: "row",
    gap: 8,
  },
  diffChoiceBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  diffChoiceText: {
    fontSize: 12,
  },
  optionInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  correctRadioBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  correctRadioLetter: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  optionInput: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  optionCorrectIndicator: {
    paddingHorizontal: 4,
  },
  bulkSuccessBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#10B98115",
    padding: 12,
    borderRadius: 10,
    marginTop: 10,
  },
  bulkSuccessText: {
    color: "#10B981",
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  bulkErrorBanner: {
    backgroundColor: "#EF444415",
    padding: 12,
    borderRadius: 10,
    marginTop: 10,
  },
  bulkErrorTitle: {
    color: "#EF4444",
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  bulkErrorLine: {
    color: "#EF4444",
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    marginBottom: 2,
  },
  colorPaletteRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  colorSwatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  roleChoiceRow: {
    flexDirection: "row",
    gap: 8,
  },
  roleChoiceBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  roleChoiceText: {
    fontSize: 13,
  },

  /* Help Section */
  helpSection: {
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(150,150,150,0.2)",
  },
  helpHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  helpSectionTitle: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  helpSectionBody: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
});
