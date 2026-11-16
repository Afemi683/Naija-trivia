import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAdmin, CategoryMetadata } from "@/context/AdminContext";
import { useAuth } from "@/context/AuthContext";
import { CATEGORIES, Category, Difficulty, Question } from "@/data/questions";
import { useColors } from "@/hooks/useColors";
import {
  DifficultyMatrix,
  SyncStatus,
  syncService,
} from "@/services/SyncService";

type AdminModularTab = "questions" | "categories" | "sync" | "users";

export default function AdminScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, role, isAdmin, isLoading: authLoading } = useAuth();
  const {
    isAdminUnlocked,
    unlockAdmin,
    lockAdmin,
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

  // Navigation Guard: Strict RBAC check
  useEffect(() => {
    if (!authLoading && (!user || role !== "admin")) {
      Alert.alert(
        "Unauthorized",
        "Access denied. Admin privileges are required to access this portal."
      );
      router.replace("/(tabs)/profile");
    }
  }, [authLoading, user, role]);

  // Active Modular Tab
  const [activeTab, setActiveTab] = useState<AdminModularTab>("questions");

  // Secondary Security PIN
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);

  // Question Bank State
  const [questionSearch, setQuestionSearch] = useState("");
  const [selectedCatFilter, setSelectedCatFilter] = useState<Category | "all">("all");
  const [selectedDiffFilter, setSelectedDiffFilter] = useState<Difficulty | "all">("all");
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);

  // Question Form State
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

  // Bulk Import State
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkRawText, setBulkRawText] = useState("");
  const [bulkResultErrors, setBulkResultErrors] = useState<string[]>([]);
  const [bulkSuccessMsg, setBulkSuccessMsg] = useState<string | null>(null);

  // Category Edit Modal State
  const [editingCategory, setEditingCategory] = useState<CategoryMetadata | null>(null);
  const [catEditLabel, setCatEditLabel] = useState("");
  const [catEditDescription, setCatEditDescription] = useState("");
  const [catEditColor, setCatEditColor] = useState("");

  // Difficulty Matrix State
  const [diffMatrix, setDiffMatrix] = useState<DifficultyMatrix>(syncService.getDifficultyMatrix());

  // Live Sync & Engine State
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // User Management State
  const [userSearch, setUserSearch] = useState("");
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserRole, setNewUserRole] = useState<"admin" | "moderator" | "player">("player");

  // Load sync status when opening sync tab
  useEffect(() => {
    if (activeTab === "sync") {
      syncService.getSyncStatus().then(setSyncStatus);
    }
  }, [activeTab]);

  // Secondary PIN Keypad Handler
  const handlePinPress = (char: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPinError(false);
    if (char === "C") {
      setPinInput("");
      return;
    }
    if (char === "DEL") {
      setPinInput((prev) => prev.slice(0, -1));
      return;
    }
    if (pinInput.length < 4) {
      const nextPin = pinInput + char;
      setPinInput(nextPin);
      if (nextPin.length === 4) {
        const success = unlockAdmin(nextPin);
        if (success) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setPinInput("");
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          setPinError(true);
        }
      }
    }
  };

  const handleQuickUnlock = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    unlockAdmin(settings.adminPin);
  };

  // Open Question Modal
  const handleOpenAddQuestion = () => {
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
    setEditingQuestion(q);
    setQFormQuestion(q.question);
    setQFormCategory(q.category);
    setQFormDifficulty(q.difficulty);
    setQFormOptions([q.options[0], q.options[1], q.options[2], q.options[3]]);
    setQFormCorrectIndex(q.correctIndex);
    setQFormExplanation(q.explanation ?? "");
    setIsQuestionModalOpen(true);
  };

  const handleSaveQuestion = async () => {
    if (!qFormQuestion.trim()) {
      Alert.alert("Missing Question", "Please enter the question text.");
      return;
    }
    if (qFormOptions.some((opt) => !opt.trim())) {
      Alert.alert("Missing Options", "All 4 multiple choice options must be filled.");
      return;
    }

    try {
      if (editingQuestion) {
        await updateQuestion(editingQuestion.id, {
          question: qFormQuestion.trim(),
          category: qFormCategory,
          difficulty: qFormDifficulty,
          options: qFormOptions.map((o) => o.trim()) as [string, string, string, string],
          correctIndex: qFormCorrectIndex,
          explanation: qFormExplanation.trim() || undefined,
        });
        Alert.alert("Success", "Question updated in database and queued for sync.");
      } else {
        await addQuestion({
          question: qFormQuestion.trim(),
          category: qFormCategory,
          difficulty: qFormDifficulty,
          options: qFormOptions.map((o) => o.trim()) as [string, string, string, string],
          correctIndex: qFormCorrectIndex,
          explanation: qFormExplanation.trim() || undefined,
        });
        Alert.alert("Success", "New question added to bank.");
      }
      setIsQuestionModalOpen(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Failed to save question.");
    }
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

    // Ingest valid questions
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
      `Successfully imported ${result.validQuestions.length} questions into question bank and queued for local SQLite sync.`
    );
    if (result.errors.length > 0) {
      setBulkResultErrors(result.errors);
    } else {
      setBulkRawText("");
    }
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

  // Filtered Users
  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return users;
    const q = userSearch.toLowerCase();
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  // If user is not admin or auth is loading, guard is active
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

  // Secondary PIN Gate
  if (!isAdminUnlocked) {
    return (
      <View style={[styles.gateContainer, { backgroundColor: colors.background, paddingTop: insets.top + 20 }]}>
        <View style={styles.gateCard}>
          <LinearGradient
            colors={["#008751", "#059669"]}
            style={styles.gateIconBadge}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <MaterialCommunityIcons name="shield-lock" size={36} color="#FFFFFF" />
          </LinearGradient>

          <Text style={[styles.gateTitle, { color: colors.foreground }]}>Admin Security Gate</Text>
          <Text style={[styles.gateSubtitle, { color: colors.mutedForeground }]}>
            Administrator session verified ({user.email}). Confirm master PIN to enter the control system.
          </Text>

          {/* PIN Indicators */}
          <View style={styles.pinDotsRow}>
            {[0, 1, 2, 3].map((idx) => {
              const filled = pinInput.length > idx;
              return (
                <View
                  key={idx}
                  style={[
                    styles.pinDot,
                    {
                      backgroundColor: filled
                        ? pinError
                          ? "#EF4444"
                          : "#008751"
                        : "transparent",
                      borderColor: pinError ? "#EF4444" : filled ? "#008751" : colors.border,
                    },
                  ]}
                />
              );
            })}
          </View>

          {pinError && (
            <Text style={styles.pinErrorText}>Invalid security PIN. Please try again.</Text>
          )}

          {/* Keypad */}
          <View style={styles.keypadGrid}>
            {[
              ["1", "2", "3"],
              ["4", "5", "6"],
              ["7", "8", "9"],
              ["C", "0", "DEL"],
            ].map((row, rIdx) => (
              <View key={rIdx} style={styles.keypadRow}>
                {row.map((k) => (
                  <Pressable
                    key={k}
                    style={({ pressed }) => [
                      styles.keypadKey,
                      {
                        backgroundColor: pressed ? colors.primaryLight : colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => handlePinPress(k)}
                  >
                    {k === "DEL" ? (
                      <Feather name="delete" size={20} color={colors.foreground} />
                    ) : (
                      <Text style={[styles.keypadKeyText, { color: colors.foreground }]}>{k}</Text>
                    )}
                  </Pressable>
                ))}
              </View>
            ))}
          </View>

          <Pressable
            onPress={handleQuickUnlock}
            style={[styles.quickUnlockBtn, { backgroundColor: colors.primaryLight }]}
          >
            <MaterialCommunityIcons name="lightning-bolt" size={18} color="#008751" />
            <Text style={styles.quickUnlockText}>Quick Unlock (PIN: {settings.adminPin})</Text>
          </Pressable>

          <Pressable onPress={() => router.back()} style={styles.gateBackBtn}>
            <Feather name="arrow-left" size={16} color={colors.mutedForeground} />
            <Text style={[styles.gateBackText, { color: colors.mutedForeground }]}>
              Return to Profile
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // Admin Dashboard Main View (4 Modular Tabs)
  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => router.back()}
            style={[styles.iconButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Feather name="arrow-left" size={20} color={colors.foreground} />
          </Pressable>
          <View>
            <View style={styles.badgeRow}>
              <View style={styles.adminStatusDot} />
              <Text style={styles.adminStatusLabel}>ADMIN CONTROL SYSTEM</Text>
            </View>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>
              {user?.name || "System Admin"}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            lockAdmin();
            Alert.alert("Locked", "Admin dashboard locked.");
          }}
          style={[styles.lockBtn, { backgroundColor: "#EF444415", borderColor: "#EF444440" }]}
        >
          <Feather name="lock" size={15} color="#EF4444" />
          <Text style={styles.lockBtnText}>Lock</Text>
        </Pressable>
      </View>

      {/* 4 Modular Sub-Screen Tabs */}
      <View style={[styles.tabsScrollWrap, { borderBottomColor: colors.border }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {[
            { id: "questions", label: `1. Question Bank (${questions.length})`, icon: "help-circle" },
            { id: "categories", label: "2. Categories & Matrix", icon: "grid" },
            { id: "sync", label: "3. Live Sync & Engine", icon: "refresh-cw" },
            { id: "users", label: `4. User Roles (${users.length})`, icon: "users" },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  Haptics.selectionAsync();
                  setActiveTab(tab.id as AdminModularTab);
                }}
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
                  size={15}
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
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Tab Content */}
      <ScrollView
        contentContainerStyle={[styles.contentContainer, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ===================== TAB 1: QUESTION BANK MANAGER ===================== */}
        {activeTab === "questions" && (
          <View style={styles.sectionWrap}>
            {/* Action Bar */}
            <View style={styles.questionActionBar}>
              <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Feather name="search" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.searchInput, { color: colors.foreground }]}
                  placeholder="Search questions or keywords..."
                  placeholderTextColor={colors.mutedForeground}
                  value={questionSearch}
                  onChangeText={setQuestionSearch}
                />
                {questionSearch.length > 0 && (
                  <Pressable onPress={() => setQuestionSearch("")}>
                    <Feather name="x" size={16} color={colors.mutedForeground} />
                  </Pressable>
                )}
              </View>

              <Pressable
                onPress={() => setIsBulkModalOpen(true)}
                style={[styles.bulkBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <Feather name="upload-cloud" size={16} color={colors.primary} />
                <Text style={[styles.bulkBtnText, { color: colors.primary }]}>Import</Text>
              </Pressable>

              <Pressable
                onPress={handleOpenAddQuestion}
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
              >
                <Feather name="plus" size={16} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Add</Text>
              </Pressable>
            </View>

            {/* Category Filter Pills */}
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

            {/* Questions List */}
            <View style={styles.questionList}>
              {filteredQuestions.map((q, idx) => {
                const catMeta = categories.find((c) => c.id === q.category);
                return (
                  <View
                    key={q.id}
                    style={[styles.questionCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                  >
                    <View style={styles.qCardHeader}>
                      <View style={styles.qTags}>
                        <View style={[styles.catTag, { backgroundColor: (catMeta?.color ?? "#008751") + "20" }]}>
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
                          style={[styles.actionMiniBtn, { backgroundColor: colors.primaryLight }]}
                        >
                          <Feather name="edit-2" size={13} color={colors.primary} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            Alert.alert("Delete Question", "Remove this question permanently?", [
                              { text: "Cancel", style: "cancel" },
                              { text: "Delete", style: "destructive", onPress: () => deleteQuestion(q.id) },
                            ]);
                          }}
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
                                backgroundColor: isCorrect ? "#00875118" : colors.background,
                                borderColor: isCorrect ? "#008751" : colors.border,
                              },
                            ]}
                          >
                            <Text style={[styles.qOptionLabel, { color: isCorrect ? "#008751" : colors.mutedForeground }]}>
                              {["A", "B", "C", "D"][optIdx]}.
                            </Text>
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.qOptionText,
                                { color: isCorrect ? "#008751" : colors.foreground, fontWeight: isCorrect ? "700" : "400" },
                              ]}
                            >
                              {opt}
                            </Text>
                            {isCorrect && (
                              <Feather name="check" size={13} color="#008751" style={{ marginLeft: "auto" }} />
                            )}
                          </View>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ===================== TAB 2: CATEGORY & DIFFICULTY MATRIX ===================== */}
        {activeTab === "categories" && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
              Active Trivia Categories
            </Text>
            <Text style={[styles.sectionSubheading, { color: colors.mutedForeground }]}>
              Toggle active topics and configure metadata for client display.
            </Text>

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
                            onPress={() => toggleCategoryActive(c.id)}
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
                        <Text style={[styles.catCountInline, { color: colors.primary }]}>
                          {count} Questions available
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Difficulty Matrix Card */}
            <Text style={[styles.sectionHeading, { color: colors.foreground, marginTop: 16 }]}>
              Difficulty Matrix: Time Limits & Point Multipliers
            </Text>
            <View style={[styles.matrixCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {(["easy", "medium", "hard"] as const).map((diff) => {
                const cfg = diffMatrix[diff];
                return (
                  <View key={diff} style={styles.matrixRow}>
                    <View style={{ width: 80 }}>
                      <Text style={[styles.matrixDiffTitle, { color: colors.foreground, textTransform: "capitalize" }]}>
                        {diff}
                      </Text>
                      <Text style={[styles.matrixDiffSub, { color: colors.mutedForeground }]}>Tier</Text>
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
                            }}
                            style={[
                              styles.miniPill,
                              {
                                backgroundColor: cfg.timeLimitSeconds === s ? colors.primary : colors.background,
                                borderColor: cfg.timeLimitSeconds === s ? colors.primary : colors.border,
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 11, color: cfg.timeLimitSeconds === s ? "#FFF" : colors.mutedForeground }}>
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
                        {[1.0, 1.5, 2.0].map((m) => (
                          <Pressable
                            key={m}
                            onPress={async () => {
                              const updated = await syncService.updateDifficultyMatrix({
                                [diff]: { ...cfg, pointMultiplier: m },
                              });
                              setDiffMatrix(updated);
                            }}
                            style={[
                              styles.miniPill,
                              {
                                backgroundColor: cfg.pointMultiplier === m ? "#3B82F6" : colors.background,
                                borderColor: cfg.pointMultiplier === m ? "#3B82F6" : colors.border,
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 11, color: cfg.pointMultiplier === m ? "#FFF" : colors.mutedForeground }}>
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

        {/* ===================== TAB 3: LIVE SYNC & QUIZ ENGINE ===================== */}
        {activeTab === "sync" && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionHeading, { color: colors.foreground }]}>
              Live Sync & Engine Versioning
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
                  <MaterialCommunityIcons name="swap-horizontal" size={28} color={colors.primary} />
                </View>

                <View style={styles.versionBlock}>
                  <Text style={[styles.versionLabel, { color: colors.mutedForeground }]}>SUPABASE DATASET VERSION</Text>
                  <Text style={[styles.versionValue, { color: "#10B981" }]}>
                    v{syncStatus?.remoteVersion ?? 1}.0
                  </Text>
                </View>
              </View>

              <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 14 }]} />

              <Pressable
                onPress={async () => {
                  setIsSyncing(true);
                  const nextVer = await syncService.forceDatasetVersionBump();
                  const updated = await syncService.getSyncStatus();
                  setSyncStatus(updated);
                  setIsSyncing(false);
                  Alert.alert(
                    "Dataset Version Bumped",
                    `Supabase dataset bumped to v${nextVer}.0. All client apps will invalidate local SQLite question cache and pull fresh data on next startup.`
                  );
                }}
                disabled={isSyncing}
                style={[styles.syncActionBtn, { backgroundColor: colors.primary }]}
              >
                <Feather name="refresh-cw" size={16} color="#FFFFFF" />
                <Text style={styles.syncActionText}>
                  {isSyncing ? "Bumping Dataset..." : "Force Dataset Version Bump"}
                </Text>
              </Pressable>
            </View>

            {/* Feature Flags */}
            <Text style={[styles.sectionHeading, { color: colors.foreground, marginTop: 12 }]}>
              Global Feature Flags
            </Text>
            <View style={[styles.featureFlagsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.flagRow}>
                <View style={{ flex: 1 }}>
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
                  }}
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
                <View style={{ flex: 1 }}>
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
                  }}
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
          </View>
        )}

        {/* ===================== TAB 4: USER ROLE MANAGEMENT ===================== */}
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
                </View>
              </View>

              <Pressable
                onPress={() => setIsUserModalOpen(true)}
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
              >
                <Feather name="user-plus" size={16} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Add User</Text>
              </Pressable>
            </View>

            <View style={styles.userList}>
              {filteredUsers.map((u) => {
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
                              ? "#008751"
                              : isModRole
                              ? "#3B82F6"
                              : colors.primaryLight,
                          },
                        ]}
                      >
                        <Text style={styles.userAvatarText}>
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
                                  ? "#00875120"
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
                                    ? "#008751"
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
                            }}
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
                        onPress={() => toggleUserStatus(u.id)}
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
                          size={13}
                          color={isSuspended ? "#10B981" : "#EF4444"}
                        />
                        <Text style={[styles.statusToggleText, { color: isSuspended ? "#10B981" : "#EF4444" }]}>
                          {isSuspended ? "Unsuspend" : "Suspend"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* ===================== BULK IMPORT MODAL ===================== */}
      <Modal visible={isBulkModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>Bulk JSON/CSV Question Import</Text>
                <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>
                  Validates schema before writing to Supabase and queuing SQLite sync.
                </Text>
              </View>
              <Pressable onPress={() => setIsBulkModalOpen(false)}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalScroll}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>PASTE JSON ARRAY OR CSV DATA</Text>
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

              <Pressable
                onPress={handleRunBulkImport}
                style={[styles.modalSubmitBtn, { backgroundColor: colors.primary, marginTop: 14 }]}
              >
                <Text style={styles.modalSubmitText}>Validate & Import Questions</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ===================== QUESTION ADD / EDIT MODAL ===================== */}
      <Modal visible={isQuestionModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                {editingQuestion ? "Edit Trivia Question" : "Create New Question"}
              </Text>
              <Pressable onPress={() => setIsQuestionModalOpen(false)}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={styles.modalScroll}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>QUESTION</Text>
              <TextInput
                style={[styles.textArea, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="Enter question text..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={3}
                value={qFormQuestion}
                onChangeText={setQFormQuestion}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>CATEGORY</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modalPillScroll}>
                {categories.map((c) => {
                  const active = qFormCategory === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setQFormCategory(c.id)}
                      style={[
                        styles.catChoicePill,
                        {
                          backgroundColor: active ? colors.primary : colors.background,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.catChoiceText, { color: active ? "#FFF" : colors.mutedForeground }]}>
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>DIFFICULTY</Text>
              <View style={styles.diffModalRow}>
                {(["easy", "medium", "hard"] as const).map((d) => {
                  const active = qFormDifficulty === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => setQFormDifficulty(d)}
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
                          { color: active ? colors.primary : colors.mutedForeground, textTransform: "capitalize" },
                        ]}
                      >
                        {d}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>
                MULTIPLE CHOICE OPTIONS (Tap letter to designate correct answer)
              </Text>
              {[0, 1, 2, 3].map((optIdx) => {
                const isCorrect = qFormCorrectIndex === optIdx;
                const letter = ["A", "B", "C", "D"][optIdx];
                return (
                  <View key={optIdx} style={styles.optionInputRow}>
                    <Pressable
                      onPress={() => setQFormCorrectIndex(optIdx)}
                      style={[
                        styles.correctRadioBtn,
                        {
                          backgroundColor: isCorrect ? "#008751" : colors.background,
                          borderColor: isCorrect ? "#008751" : colors.border,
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
                          borderColor: isCorrect ? "#008751" : colors.border,
                          color: colors.foreground,
                        },
                      ]}
                      placeholder={`Option ${letter}`}
                      placeholderTextColor={colors.mutedForeground}
                      value={qFormOptions[optIdx]}
                      onChangeText={(val) => {
                        const next = [...qFormOptions] as [string, string, string, string];
                        next[optIdx] = val;
                        setQFormOptions(next);
                      }}
                    />
                  </View>
                );
              })}

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>TRIVIA EXPLANATION / FUN FACT</Text>
              <TextInput
                style={[styles.textArea, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="Trivia explanation..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={3}
                value={qFormExplanation}
                onChangeText={setQFormExplanation}
              />

              <Pressable
                onPress={handleSaveQuestion}
                style={[styles.modalSubmitBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={styles.modalSubmitText}>
                  {editingQuestion ? "Update Question" : "Save Question"}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ===================== USER ADD MODAL ===================== */}
      <Modal visible={isUserModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>Create Account</Text>
              <Pressable onPress={() => setIsUserModalOpen(false)}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>

            <View style={styles.modalBodyPadding}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>FULL NAME</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                placeholder="e.g. Babatunde Raji"
                placeholderTextColor={colors.mutedForeground}
                value={newUserName}
                onChangeText={setNewUserName}
              />

              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>EMAIL ADDRESS</Text>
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
                          { color: active ? colors.primary : colors.mutedForeground, textTransform: "capitalize" },
                        ]}
                      >
                        {r}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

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
                  Alert.alert("User Registered", "New account added.");
                }}
                style={[styles.modalSubmitBtn, { backgroundColor: colors.primary, marginTop: 24 }]}
              >
                <Text style={styles.modalSubmitText}>Register Account</Text>
              </Pressable>
            </View>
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
  gateCard: {
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
  },
  gateIconBadge: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  gateTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    marginBottom: 8,
    textAlign: "center",
  },
  gateSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 24,
    paddingHorizontal: 12,
  },
  pinDotsRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 16,
  },
  pinDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
  },
  pinErrorText: {
    color: "#EF4444",
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginBottom: 12,
  },
  keypadGrid: {
    width: "100%",
    maxWidth: 280,
    gap: 10,
    marginVertical: 14,
  },
  keypadRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  keypadKey: {
    flex: 1,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  keypadKeyText: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
  },
  quickUnlockBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 14,
    marginTop: 16,
  },
  quickUnlockText: {
    color: "#008751",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  gateBackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 20,
    padding: 8,
  },
  gateBackText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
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
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  adminStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#10B981",
  },
  adminStatusLabel: {
    color: "#10B981",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  lockBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  lockBtnText: {
    color: "#EF4444",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },

  tabsScrollWrap: { borderBottomWidth: 1 },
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

  contentContainer: { padding: 16 },
  sectionWrap: { gap: 16 },

  questionActionBar: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  searchBox: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  bulkBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  bulkBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  addBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  addBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },

  filterScroll: { marginVertical: 2 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    marginRight: 8,
  },
  filterPillText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  diffFilterRow: { flexDirection: "row", gap: 8 },
  diffFilterBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  diffFilterText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },

  questionList: { gap: 12, marginTop: 4 },
  questionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  qCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  qTags: { flexDirection: "row", gap: 6 },
  catTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  catTagText: { fontSize: 10, fontFamily: "Inter_700Bold" },
  diffTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  diffTagText: { fontSize: 10, fontFamily: "Inter_700Bold" },
  qActions: { flexDirection: "row", gap: 8 },
  actionMiniBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  qText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 20,
  },
  qOptionsGrid: { gap: 6 },
  qOptionPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  qOptionLabel: { fontSize: 12, fontFamily: "Inter_700Bold" },
  qOptionText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1 },

  sectionHeading: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  sectionSubheading: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: -8,
  },

  catGrid: { gap: 10 },
  categoryCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  catCardTop: { flexDirection: "row", alignItems: "center" },
  catColorBar: { width: 5, height: 44, borderRadius: 2.5 },
  catTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  catTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
  catStatusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  catStatusText: { fontSize: 10, fontFamily: "Inter_700Bold" },
  catDesc: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  catCountInline: { fontSize: 12, fontFamily: "Inter_600SemiBold", marginTop: 4 },

  matrixCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 16,
  },
  matrixRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  matrixDiffTitle: { fontSize: 14, fontFamily: "Inter_700Bold" },
  matrixDiffSub: { fontSize: 11, fontFamily: "Inter_500Medium" },
  matrixControlGroup: { alignItems: "center" },
  matrixControlLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", marginBottom: 4 },
  matrixPills: { flexDirection: "row", gap: 5 },
  miniPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },

  syncStatusCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  versionCompareRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  versionBlock: { alignItems: "center" },
  versionLabel: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  versionValue: { fontSize: 24, fontFamily: "Inter_700Bold", marginTop: 4 },
  syncArrowWrap: { paddingHorizontal: 12 },
  syncActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  syncActionText: { color: "#FFFFFF", fontSize: 14, fontFamily: "Inter_600SemiBold" },

  featureFlagsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  flagRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  flagTitle: { fontSize: 14, fontFamily: "Inter_700Bold" },
  flagDesc: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  toggleSwitch: {
    width: 44,
    height: 26,
    borderRadius: 13,
    justifyContent: "center",
  },
  toggleKnob: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
  },
  divider: { height: 1 },

  userTopBar: { flexDirection: "row", alignItems: "center" },
  userList: { gap: 12 },
  userCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  userCardTop: { flexDirection: "row", alignItems: "center" },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  userAvatarText: { color: "#FFFFFF", fontSize: 16, fontFamily: "Inter_700Bold" },
  userNameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  userName: { fontSize: 14, fontFamily: "Inter_700Bold" },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  roleBadgeText: { fontSize: 10, fontFamily: "Inter_700Bold" },
  userEmail: { fontSize: 12, fontFamily: "Inter_400Regular" },
  userActionsRow: { flexDirection: "row", gap: 6, alignItems: "center" },
  rolePillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  rolePillText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  statusToggleBtn: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusToggleText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    maxHeight: "88%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.06)",
  },
  modalTitle: { fontSize: 17, fontFamily: "Inter_700Bold" },
  modalSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  modalScroll: { padding: 20 },
  modalBodyPadding: { padding: 20 },
  inputLabel: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 14,
  },
  textInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  textArea: {
    minHeight: 70,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlignVertical: "top",
  },
  modalPillScroll: { flexDirection: "row" },
  catChoicePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    marginRight: 8,
  },
  catChoiceText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  diffModalRow: { flexDirection: "row", gap: 8 },
  diffChoiceBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  diffChoiceText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  optionInputRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    marginBottom: 8,
  },
  correctRadioBtn: {
    width: 36,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  correctRadioLetter: { fontSize: 13, fontFamily: "Inter_700Bold" },
  optionInput: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  modalSubmitBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    marginBottom: 24,
  },
  modalSubmitText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  roleChoiceRow: { flexDirection: "row", gap: 8 },
  roleChoiceBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  roleChoiceText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },

  bulkSuccessBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#10B98118",
    padding: 12,
    borderRadius: 10,
    marginTop: 12,
  },
  bulkSuccessText: { color: "#10B981", fontSize: 13, fontFamily: "Inter_600SemiBold", flex: 1 },
  bulkErrorBanner: {
    backgroundColor: "#EF444415",
    padding: 12,
    borderRadius: 10,
    marginTop: 12,
    gap: 4,
  },
  bulkErrorTitle: { color: "#EF4444", fontSize: 13, fontFamily: "Inter_700Bold" },
  bulkErrorLine: { color: "#EF4444", fontSize: 12, fontFamily: "Inter_400Regular" },
});
